<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { api, errorMessage } from '@/lib/api'
import { isValidImei, normalizeImei } from '@/lib/imei'
import { useWorkspaceStore } from '@/stores/workspace'

type Condition = 'new' | 'excellent' | 'good' | 'fair' | 'damaged'

interface Supplier {
  id: string
  name: string
}

interface Product {
  id: string
  name: string
  brand: { name: string }
}

interface Variant {
  id: string
  name: string
  storage_gb: number | null
  color: string | null
}

interface PurchaseLine {
  productId: string
  variantId: string
  condition: Condition
  purchaseCost: string
  imeiPrimary: string
  imeiSecondary: string
  variants: Variant[]
  loadingVariants: boolean
}

interface Collection<T> {
  data: T[]
}

const workspace = useWorkspaceStore()
const router = useRouter()
const suppliers = ref<Supplier[]>([])
const products = ref<Product[]>([])
const lines = ref<PurchaseLine[]>([])
const supplierId = ref('')
const counterpartyName = ref('')
const notes = ref('')
const loadingOptions = ref(false)
const saving = ref(false)
const error = ref('')
const success = ref('')
const requestFingerprint = ref('')
const requestIdempotencyKey = ref('')
const totalAmount = computed(() =>
  lines.value.reduce((sum, line) => sum + (Number(line.purchaseCost) || 0), 0),
)
const xof = (value: number) =>
  new Intl.NumberFormat('fr-SN', {
    style: 'currency',
    currency: 'XOF',
    maximumFractionDigits: 0,
  }).format(value)
const conditionLabels: Record<Condition, string> = {
  new: 'Neuf',
  excellent: 'Excellent état',
  good: 'Bon état',
  fair: 'État correct',
  damaged: 'Endommagé',
}

function createLine(): PurchaseLine {
  return {
    productId: '',
    variantId: '',
    condition: 'new',
    purchaseCost: '',
    imeiPrimary: '',
    imeiSecondary: '',
    variants: [],
    loadingVariants: false,
  }
}

function addLine() {
  lines.value.push(createLine())
}

async function loadOptions() {
  const shopId = workspace.shopId
  error.value = ''
  if (!shopId) {
    suppliers.value = []
    products.value = []
    lines.value = []
    supplierId.value = ''
    return
  }
  loadingOptions.value = true
  try {
    const [supplierResponse, productResponse] = await Promise.all([
      api.get<Collection<Supplier>>(`/shops/${shopId}/suppliers`, {
        params: { is_active: true, per_page: 100 },
      }),
      api.get<Collection<Product>>(`/shops/${shopId}/products`, {
        params: { is_active: true, per_page: 100 },
      }),
    ])
    suppliers.value = supplierResponse.data.data
    products.value = productResponse.data.data
    supplierId.value = ''
    lines.value = [createLine()]
  } catch (cause) {
    error.value = errorMessage(cause, 'Impossible de charger les fournisseurs et le catalogue.')
  } finally {
    loadingOptions.value = false
  }
}

async function loadVariants(line: PurchaseLine) {
  line.variantId = ''
  line.variants = []
  const shopId = workspace.shopId
  if (!shopId || !line.productId) return
  line.loadingVariants = true
  error.value = ''
  try {
    const { data } = await api.get<Collection<Variant>>(
      `/shops/${shopId}/products/${line.productId}/variants`,
      { params: { is_active: true, per_page: 100 } },
    )
    line.variants = data.data
  } catch (cause) {
    error.value = errorMessage(cause, 'Impossible de charger les variantes de ce modèle.')
  } finally {
    line.loadingVariants = false
  }
}

function variantLabel(variant: Variant) {
  return [variant.name, variant.color, variant.storage_gb ? `${variant.storage_gb} Go` : null]
    .filter(Boolean)
    .join(' · ')
}

function makeIdempotencyKey() {
  return globalThis.crypto.randomUUID()
}

async function submitPurchase() {
  const shopId = workspace.shopId
  if (!shopId || saving.value) return
  error.value = ''
  success.value = ''
  if (lines.value.length === 0) {
    error.value = 'Ajoutez au moins un appareil à cet achat.'
    return
  }
  if (!supplierId.value && counterpartyName.value.trim().length < 2) {
    error.value = 'Indiquez un fournisseur ou le nom du vendeur particulier.'
    return
  }

  const items = []
  for (const [index, line] of lines.value.entries()) {
    const firstImei = normalizeImei(line.imeiPrimary)
    const secondImei = line.imeiSecondary.trim() ? normalizeImei(line.imeiSecondary) : null
    if (!line.variantId) {
      error.value = `Sélectionnez une variante pour l’appareil ${index + 1}.`
      return
    }
    if (!Number.isSafeInteger(Number(line.purchaseCost)) || Number(line.purchaseCost) < 0) {
      error.value = `Saisissez un coût d’achat entier valide pour l’appareil ${index + 1}.`
      return
    }
    if (!firstImei || !isValidImei(firstImei)) {
      error.value = `L’IMEI principal de l’appareil ${index + 1} doit contenir 15 chiffres valides.`
      return
    }
    if (line.imeiSecondary.trim() && (!secondImei || !isValidImei(secondImei))) {
      error.value = `Le second IMEI de l’appareil ${index + 1} doit contenir 15 chiffres valides.`
      return
    }
    if (firstImei === secondImei) {
      error.value = `Les deux IMEI de l’appareil ${index + 1} doivent être différents.`
      return
    }
    items.push({
      product_variant_id: line.variantId,
      condition: line.condition,
      purchase_cost: Number(line.purchaseCost),
      imeis: secondImei ? [firstImei, secondImei] : [firstImei],
    })
  }
  const normalizedImeis = items.flatMap((item) => item.imeis)
  if (new Set(normalizedImeis).size !== normalizedImeis.length) {
    error.value = 'Un même IMEI ne peut pas apparaître sur plusieurs appareils de cet achat.'
    return
  }

  const payload = {
    ...(supplierId.value ? { supplier_id: supplierId.value } : {}),
    ...(!supplierId.value ? { counterparty_name: counterpartyName.value.trim() } : {}),
    ...(notes.value.trim() ? { notes: notes.value.trim() } : {}),
    items,
  }
  const fingerprint = JSON.stringify(payload)
  if (fingerprint !== requestFingerprint.value || !requestIdempotencyKey.value) {
    requestFingerprint.value = fingerprint
    requestIdempotencyKey.value = makeIdempotencyKey()
  }
  if (!window.confirm(`Confirmer cet achat de ${xof(totalAmount.value)} ?`)) return

  saving.value = true
  try {
    await api.post(`/shops/${shopId}/purchases`, payload, {
      headers: { 'Idempotency-Key': requestIdempotencyKey.value },
    })
    success.value = 'Achat confirmé. Le paiement peut être enregistré séparément.'
    requestFingerprint.value = ''
    requestIdempotencyKey.value = ''
    await router.push({ name: 'transactions', query: { type: 'purchase' } })
  } catch (cause) {
    error.value = errorMessage(
      cause,
      'Impossible de confirmer cet achat. Vos saisies sont conservées.',
    )
  } finally {
    saving.value = false
  }
}

watch(() => workspace.shopId, loadOptions, { immediate: true })
</script>

<template>
  <div class="page-heading">
    <div>
      <p class="eyebrow">ENTRÉE DE STOCK</p>
      <h1>Nouvel achat</h1>
      <p class="page-subtitle">
        Enregistrez chaque appareil avec sa variante, son coût et ses IMEI.
      </p>
    </div>
    <RouterLink
      class="secondary-button"
      :to="{ name: 'transactions', query: { type: 'purchase' } }"
    >
      Historique des achats <span>→</span>
    </RouterLink>
  </div>

  <div v-if="!workspace.activeShop" class="notice error-notice" role="status">
    <span>!</span>Sélectionnez une boutique active pour enregistrer un achat.
  </div>
  <div v-if="error" class="notice error-notice" role="alert"><span>!</span>{{ error }}</div>
  <div v-if="success" class="notice success-notice" role="status"><span>✓</span>{{ success }}</div>
  <div v-if="loadingOptions" class="loading-line"><i></i> Chargement du catalogue…</div>

  <form v-else class="purchase-form" @submit.prevent="submitPurchase">
    <section class="content-panel purchase-context">
      <div class="purchase-section-heading">
        <div>
          <h2>Vendeur</h2>
          <p>Choisissez un fournisseur ou saisissez un particulier.</p>
        </div>
      </div>
      <label class="purchase-field">
        <span>Fournisseur</span>
        <select v-model="supplierId">
          <option value="">Vendeur particulier ou non enregistré</option>
          <option v-for="supplier in suppliers" :key="supplier.id" :value="supplier.id">
            {{ supplier.name }}
          </option>
        </select>
      </label>
      <label v-if="!supplierId" class="purchase-field">
        <span>Nom du vendeur particulier</span>
        <input v-model="counterpartyName" minlength="2" maxlength="160" required />
      </label>
      <label class="purchase-field">
        <span>Notes <small>(facultatif)</small></span>
        <textarea v-model="notes" rows="2" maxlength="2000" />
      </label>
    </section>

    <section class="content-panel purchase-items-panel">
      <header class="purchase-section-heading">
        <div>
          <h2>Appareils achetés</h2>
          <p>Une ligne représente un téléphone physique.</p>
        </div>
        <button class="secondary-button" type="button" @click="addLine">
          + Ajouter un appareil
        </button>
      </header>
      <div v-if="!products.length" class="notice error-notice" role="status">
        <span>!</span>Le catalogue ne contient pas de modèle actif. Ajoutez d’abord un modèle et une
        variante.
      </div>
      <fieldset v-for="(line, index) in lines" :key="index" class="purchase-line">
        <legend>Appareil {{ index + 1 }}</legend>
        <button
          v-if="lines.length > 1"
          class="remove-line-button"
          type="button"
          :aria-label="`Retirer l’appareil ${index + 1}`"
          @click="lines.splice(index, 1)"
        >
          Retirer
        </button>
        <div class="purchase-field-grid">
          <label class="purchase-field">
            <span>Modèle</span>
            <select v-model="line.productId" required @change="loadVariants(line)">
              <option value="">Choisir un modèle</option>
              <option v-for="product in products" :key="product.id" :value="product.id">
                {{ product.brand.name }} {{ product.name }}
              </option>
            </select>
          </label>
          <label class="purchase-field">
            <span>Variante</span>
            <select
              v-model="line.variantId"
              required
              :disabled="!line.variants.length || line.loadingVariants"
            >
              <option value="">
                {{ line.loadingVariants ? 'Chargement…' : 'Choisir une variante' }}
              </option>
              <option v-for="variant in line.variants" :key="variant.id" :value="variant.id">
                {{ variantLabel(variant) }}
              </option>
            </select>
          </label>
          <label class="purchase-field">
            <span>État</span>
            <select v-model="line.condition">
              <option v-for="(label, value) in conditionLabels" :key="value" :value="value">
                {{ label }}
              </option>
            </select>
          </label>
          <label class="purchase-field">
            <span>Coût d’achat (XOF)</span>
            <input
              v-model="line.purchaseCost"
              type="number"
              min="0"
              max="100000000000"
              step="1"
              required
            />
          </label>
          <label class="purchase-field">
            <span>IMEI principal</span>
            <input
              v-model="line.imeiPrimary"
              inputmode="numeric"
              autocomplete="off"
              maxlength="17"
              required
            />
          </label>
          <label class="purchase-field">
            <span>Second IMEI <small>(facultatif)</small></span>
            <input
              v-model="line.imeiSecondary"
              inputmode="numeric"
              autocomplete="off"
              maxlength="17"
            />
          </label>
        </div>
      </fieldset>
      <div v-if="!lines.length" class="empty-state">
        <strong>Aucun appareil dans cet achat</strong>
        <button class="secondary-button" type="button" @click="addLine">Ajouter un appareil</button>
      </div>
    </section>

    <footer class="purchase-submit-bar">
      <div>
        <span>Total achat</span><strong>{{ xof(totalAmount) }}</strong
        ><small>Le règlement sera saisi séparément.</small>
      </div>
      <button
        class="primary-button"
        type="submit"
        :disabled="saving || !workspace.activeShop || !products.length"
      >
        {{ saving ? 'Confirmation…' : 'Confirmer l’achat' }}
      </button>
    </footer>
  </form>
</template>
