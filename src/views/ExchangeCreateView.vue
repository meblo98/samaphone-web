<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { api, errorMessage } from '@/lib/api'
import { calculateExchangeBalance } from '@/lib/exchange'
import { isValidImei, normalizeImei } from '@/lib/imei'
import { useWorkspaceStore } from '@/stores/workspace'

type Condition = 'new' | 'excellent' | 'good' | 'fair' | 'damaged'

interface Customer {
  id: string
  name: string
  type: string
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

interface Device {
  id: string
  condition: string
  product_variant: {
    name: string
    storage_gb: number | null
    color: string | null
    product_model: { name: string; brand: { name: string } }
  }
  imeis: Array<{ type: string; value: string; released_at: string | null }>
}

interface IncomingLine {
  productId: string
  variantId: string
  condition: Condition
  acquisitionValue: string
  imeiPrimary: string
  imeiSecondary: string
  variants: Variant[]
  loadingVariants: boolean
}

interface OutgoingLine {
  device: Device
  sellingPrice: string
}

interface Collection<T> {
  data: T[]
  meta?: { current_page: number; last_page: number; total: number }
}

const workspace = useWorkspaceStore()
const router = useRouter()
const customers = ref<Customer[]>([])
const products = ref<Product[]>([])
const devices = ref<Device[]>([])
const incomingLines = ref<IncomingLine[]>([])
const outgoingLines = ref<OutgoingLine[]>([])
const query = ref('')
const customerId = ref('')
const dueAt = ref('')
const notes = ref('')
const loadingDevices = ref(false)
const loadingCustomers = ref(false)
const loadingProducts = ref(false)
const saving = ref(false)
const error = ref('')
const page = ref(1)
const lastPage = ref(1)
const totalDevices = ref(0)
const requestFingerprint = ref('')
const requestIdempotencyKey = ref('')
const balance = computed(() =>
  calculateExchangeBalance(
    incomingLines.value.map((line) => Number(line.acquisitionValue) || 0),
    outgoingLines.value.map((line) => Number(line.sellingPrice) || 0),
  ),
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

function createIncomingLine(): IncomingLine {
  return {
    productId: '',
    variantId: '',
    condition: 'good',
    acquisitionValue: '',
    imeiPrimary: '',
    imeiSecondary: '',
    variants: [],
    loadingVariants: false,
  }
}

function addIncomingLine() {
  if (incomingLines.value.length >= 100) {
    error.value = 'Un échange ne peut pas reprendre plus de 100 appareils.'
    return
  }
  incomingLines.value.push(createIncomingLine())
}

function deviceLabel(device: Device) {
  return [
    `${device.product_variant.product_model.brand.name} ${device.product_variant.product_model.name}`,
    device.product_variant.name,
    device.product_variant.color,
    device.product_variant.storage_gb ? `${device.product_variant.storage_gb} Go` : null,
  ]
    .filter(Boolean)
    .join(' · ')
}

function deviceImeis(device: Device) {
  return device.imeis
    .filter((identifier) => identifier.type === 'imei' && !identifier.released_at)
    .map((identifier) => identifier.value)
}

function isOutgoingSelected(deviceId: string) {
  return outgoingLines.value.some((line) => line.device.id === deviceId)
}

function toggleOutgoingDevice(device: Device) {
  const existingIndex = outgoingLines.value.findIndex((line) => line.device.id === device.id)
  if (existingIndex !== -1) {
    outgoingLines.value.splice(existingIndex, 1)
    return
  }
  if (outgoingLines.value.length >= 100) {
    error.value = 'Un échange ne peut pas remettre plus de 100 appareils au client.'
    return
  }
  outgoingLines.value.push({ device, sellingPrice: '' })
}

async function loadVariants(line: IncomingLine) {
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
    error.value = errorMessage(cause, 'Impossible de charger les variantes du téléphone repris.')
  } finally {
    line.loadingVariants = false
  }
}

function variantLabel(variant: Variant) {
  return [variant.name, variant.color, variant.storage_gb ? `${variant.storage_gb} Go` : null]
    .filter(Boolean)
    .join(' · ')
}

async function searchDevices(nextPage = 1) {
  const shopId = workspace.shopId
  if (!shopId) {
    devices.value = []
    totalDevices.value = 0
    return
  }
  loadingDevices.value = true
  error.value = ''
  try {
    const term = query.value.trim()
    const params: Record<string, string | number> = {
      status: 'in_stock',
      per_page: 20,
      page: nextPage,
    }
    if (term) {
      const imei = term.replace(/[\s-]/g, '')
      params[/^\d{15}$/.test(imei) ? 'imei' : 'q'] = imei
    }
    const { data } = await api.get<Collection<Device>>(`/shops/${shopId}/devices`, { params })
    devices.value = data.data
    page.value = data.meta?.current_page ?? nextPage
    lastPage.value = data.meta?.last_page ?? 1
    totalDevices.value = data.meta?.total ?? data.data.length
  } catch (cause) {
    error.value = errorMessage(cause, 'Impossible de rechercher les appareils à remettre.')
  } finally {
    loadingDevices.value = false
  }
}

async function loadOptions() {
  const shopId = workspace.shopId
  if (!shopId) {
    customers.value = []
    products.value = []
    incomingLines.value = []
    outgoingLines.value = []
    return
  }
  loadingCustomers.value = true
  loadingProducts.value = true
  error.value = ''
  try {
    const [customerResponse, productResponse] = await Promise.all([
      api.get<Collection<Customer>>(`/shops/${shopId}/customers`, {
        params: { is_active: true, per_page: 100 },
      }),
      api.get<Collection<Product>>(`/shops/${shopId}/products`, {
        params: { is_active: true, per_page: 100 },
      }),
    ])
    customers.value = customerResponse.data.data
    products.value = productResponse.data.data
    customerId.value = ''
    incomingLines.value = [createIncomingLine()]
    outgoingLines.value = []
  } catch (cause) {
    error.value = errorMessage(cause, 'Impossible de charger les clients et le catalogue.')
  } finally {
    loadingCustomers.value = false
    loadingProducts.value = false
  }
  await searchDevices(1)
}

function makeIdempotencyKey() {
  return globalThis.crypto.randomUUID()
}

function balanceDescription() {
  if (balance.value.direction === 'customer_owes')
    return `${xof(balance.value.amount)} à encaisser auprès du client`
  if (balance.value.direction === 'shop_owes')
    return `${xof(balance.value.amount)} à décaisser au client`
  return 'Équilibre · aucun complément financier'
}

async function submitExchange() {
  const shopId = workspace.shopId
  if (!shopId || saving.value) return
  error.value = ''
  if (!customerId.value) {
    error.value = 'Sélectionnez le client concerné par cet échange.'
    return
  }
  if (incomingLines.value.length === 0 && outgoingLines.value.length === 0) {
    error.value = 'Ajoutez au moins un téléphone repris ou remis au client.'
    return
  }

  const incomingItems = []
  for (const [index, line] of incomingLines.value.entries()) {
    const firstImei = normalizeImei(line.imeiPrimary)
    const secondImei = line.imeiSecondary.trim() ? normalizeImei(line.imeiSecondary) : null
    const acquisitionValue = Number(line.acquisitionValue)
    if (!line.variantId) {
      error.value = `Sélectionnez une variante pour le téléphone repris ${index + 1}.`
      return
    }
    if (!Number.isSafeInteger(acquisitionValue) || acquisitionValue < 0) {
      error.value = `Saisissez une valeur de reprise entière pour le téléphone ${index + 1}.`
      return
    }
    if (!firstImei || !isValidImei(firstImei)) {
      error.value = `L’IMEI principal du téléphone repris ${index + 1} doit contenir 15 chiffres valides.`
      return
    }
    if (line.imeiSecondary.trim() && (!secondImei || !isValidImei(secondImei))) {
      error.value = `Le second IMEI du téléphone repris ${index + 1} doit contenir 15 chiffres valides.`
      return
    }
    if (firstImei === secondImei) {
      error.value = `Les deux IMEI du téléphone repris ${index + 1} doivent être différents.`
      return
    }
    incomingItems.push({
      product_variant_id: line.variantId,
      condition: line.condition,
      acquisition_value: acquisitionValue,
      imeis: secondImei ? [firstImei, secondImei] : [firstImei],
    })
  }
  const allImeis = incomingItems.flatMap((item) => item.imeis)
  if (new Set(allImeis).size !== allImeis.length) {
    error.value = 'Un même IMEI ne peut pas être repris sur plusieurs appareils.'
    return
  }

  const outgoingItems = []
  for (const [index, line] of outgoingLines.value.entries()) {
    const sellingPrice = Number(line.sellingPrice)
    if (!Number.isSafeInteger(sellingPrice) || sellingPrice < 0) {
      error.value = `Saisissez un prix de cession entier pour l’appareil remis ${index + 1}.`
      return
    }
    outgoingItems.push({ device_id: line.device.id, selling_price: sellingPrice })
  }

  const payload = {
    customer_id: customerId.value,
    ...(incomingItems.length ? { incoming_items: incomingItems } : {}),
    ...(outgoingItems.length ? { outgoing_items: outgoingItems } : {}),
    ...(dueAt.value ? { due_at: dueAt.value } : {}),
    ...(notes.value.trim() ? { notes: notes.value.trim() } : {}),
  }
  const fingerprint = JSON.stringify(payload)
  if (fingerprint !== requestFingerprint.value || !requestIdempotencyKey.value) {
    requestFingerprint.value = fingerprint
    requestIdempotencyKey.value = makeIdempotencyKey()
  }
  if (!window.confirm(`Confirmer cet échange ?\n${balanceDescription()}`)) return

  saving.value = true
  try {
    await api.post(`/shops/${shopId}/exchanges`, payload, {
      headers: { 'Idempotency-Key': requestIdempotencyKey.value },
    })
    requestFingerprint.value = ''
    requestIdempotencyKey.value = ''
    await router.push({ name: 'transactions', query: { type: 'exchange' } })
  } catch (cause) {
    error.value = errorMessage(
      cause,
      'Impossible de confirmer cet échange. Vos saisies sont conservées.',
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
      <p class="eyebrow">REPRISE ET CESSION</p>
      <h1>Nouvel échange</h1>
      <p class="page-subtitle">Suivez chaque appareil entrant et sortant par IMEI.</p>
    </div>
    <RouterLink
      class="secondary-button"
      :to="{ name: 'transactions', query: { type: 'exchange' } }"
    >
      Historique des échanges <span>→</span>
    </RouterLink>
  </div>

  <div v-if="!workspace.activeShop" class="notice error-notice" role="status">
    <span>!</span>Sélectionnez une boutique active pour enregistrer un échange.
  </div>
  <div v-if="error" class="notice error-notice" role="alert"><span>!</span>{{ error }}</div>

  <form class="exchange-form" @submit.prevent="submitExchange">
    <section class="content-panel purchase-context">
      <label class="purchase-field">
        <span>Client</span>
        <select v-model="customerId" required :disabled="loadingCustomers">
          <option value="">{{ loadingCustomers ? 'Chargement…' : 'Choisir un client' }}</option>
          <option v-for="customer in customers" :key="customer.id" :value="customer.id">
            {{ customer.name }}
          </option>
        </select>
      </label>
    </section>

    <section class="content-panel purchase-items-panel">
      <header class="purchase-section-heading">
        <div>
          <h2>Téléphones repris</h2>
          <p>Ils entrent en stock ou en inspection selon leur état.</p>
        </div>
        <button class="secondary-button" type="button" @click="addIncomingLine">
          + Ajouter un téléphone repris
        </button>
      </header>
      <div v-if="loadingProducts" class="loading-line"><i></i> Chargement du catalogue…</div>
      <fieldset v-for="(line, index) in incomingLines" :key="index" class="purchase-line">
        <legend>Reprise {{ index + 1 }}</legend>
        <button
          class="remove-line-button"
          type="button"
          :aria-label="`Retirer la reprise ${index + 1}`"
          @click="incomingLines.splice(index, 1)"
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
            <span>Valeur de reprise (XOF)</span>
            <input
              v-model="line.acquisitionValue"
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
      <p v-if="!products.length && !loadingProducts" class="form-hint">
        Le catalogue ne contient pas de modèle actif. Ajoutez un modèle et une variante avant la
        reprise.
      </p>
    </section>

    <section class="content-panel purchase-items-panel">
      <header class="purchase-section-heading">
        <div>
          <h2>Téléphones remis au client</h2>
          <p>
            {{ totalDevices }} appareil{{ totalDevices === 1 ? '' : 's' }} disponible{{
              totalDevices === 1 ? '' : 's'
            }}
          </p>
        </div>
      </header>
      <div class="search-box sale-search">
        <span aria-hidden="true">⌕</span>
        <input
          v-model="query"
          aria-label="Rechercher par modèle ou IMEI"
          placeholder="Modèle ou IMEI exact"
          @keydown.enter.prevent="searchDevices(1)"
        />
        <button type="button" @click="searchDevices(1)">Rechercher</button>
      </div>
      <div v-if="loadingDevices" class="loading-line"><i></i> Recherche des appareils…</div>
      <div v-else-if="devices.length" class="sale-device-results">
        <label v-for="device in devices" :key="device.id" class="sale-device-choice">
          <input
            :checked="isOutgoingSelected(device.id)"
            type="checkbox"
            @change="toggleOutgoingDevice(device)"
          />
          <span class="sale-device-copy">
            <strong>{{ deviceLabel(device) }}</strong>
            <small>IMEI {{ deviceImeis(device).join(' · ') || '—' }}</small>
          </span>
          <span class="sale-device-state">En stock</span>
        </label>
      </div>
      <div v-else-if="!loadingDevices" class="empty-state">
        <strong>Aucun appareil disponible à remettre</strong>
        <p>
          Vous pouvez tout de même enregistrer une reprise si le client ne repart pas avec un
          téléphone.
        </p>
      </div>
      <footer v-if="lastPage > 1" class="table-footer">
        <span>Page {{ page }} sur {{ lastPage }}</span>
        <div>
          <button
            type="button"
            :disabled="page <= 1 || loadingDevices"
            @click="searchDevices(page - 1)"
          >
            ←
          </button>
          <button
            type="button"
            :disabled="page >= lastPage || loadingDevices"
            @click="searchDevices(page + 1)"
          >
            →
          </button>
        </div>
      </footer>

      <div v-if="outgoingLines.length" class="wholesale-cart exchange-outgoing-cart">
        <article v-for="line in outgoingLines" :key="line.device.id" class="wholesale-cart-line">
          <div class="wholesale-cart-device">
            <strong>{{ deviceLabel(line.device) }}</strong>
            <small>IMEI {{ deviceImeis(line.device).join(' · ') || '—' }}</small>
          </div>
          <div class="purchase-field-grid">
            <label class="purchase-field">
              <span>Valeur remise (XOF)</span>
              <input
                v-model="line.sellingPrice"
                type="number"
                min="0"
                max="100000000000"
                step="1"
                required
              />
            </label>
          </div>
          <button
            class="remove-line-button"
            type="button"
            @click="toggleOutgoingDevice(line.device)"
          >
            Retirer
          </button>
        </article>
      </div>
    </section>

    <section class="content-panel purchase-context">
      <div class="purchase-field-grid">
        <label class="purchase-field">
          <span>Échéance si le client doit un complément <small>(facultatif)</small></span>
          <input v-model="dueAt" type="date" />
        </label>
        <label class="purchase-field">
          <span>Notes <small>(facultatif)</small></span>
          <textarea v-model="notes" rows="2" maxlength="2000" />
        </label>
      </div>
    </section>

    <section class="exchange-balance-panel" aria-live="polite">
      <div>
        <span>Valeur des téléphones reçus</span>
        <strong>{{ xof(balance.incomingAmount) }}</strong>
      </div>
      <div>
        <span>Valeur des téléphones remis</span>
        <strong>{{ xof(balance.outgoingAmount) }}</strong>
      </div>
      <div class="exchange-balance-total">
        <span>Complément financier</span>
        <strong>{{ balanceDescription() }}</strong>
      </div>
    </section>

    <footer class="purchase-submit-bar">
      <div>
        <span>Solde calculé par l’interface</span>
        <strong>{{ balanceDescription() }}</strong>
        <small
          >Le serveur recalcule les valeurs et confirme le mouvement de stock atomiquement.</small
        >
      </div>
      <button class="primary-button" type="submit" :disabled="saving || !workspace.activeShop">
        {{ saving ? 'Confirmation…' : 'Confirmer l’échange' }}
      </button>
    </footer>
  </form>
</template>
