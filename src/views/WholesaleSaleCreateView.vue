<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { api, errorMessage } from '@/lib/api'
import { calculateWholesaleTotals } from '@/lib/wholesale'
import { useWorkspaceStore } from '@/stores/workspace'

interface Customer {
  id: string
  name: string
  type: string
}

interface Variant {
  id: string
  wholesale_price: number | null
}

interface Device {
  id: string
  condition: string
  product_variant: {
    id: string
    name: string
    storage_gb: number | null
    color: string | null
    product_model: { id: string; name: string; brand: { name: string } }
  }
  imeis: Array<{ type: string; value: string; released_at: string | null }>
}

interface CartLine {
  device: Device
  sellingPrice: string
  discountAmount: string
  suggestedPrice: number | null
  priceEdited: boolean
  loadingPrice: boolean
}

interface Collection<T> {
  data: T[]
  meta?: { current_page: number; last_page: number; total: number }
}

interface ProductDetail {
  id: string
  variants: Variant[]
}

const workspace = useWorkspaceStore()
const router = useRouter()
const customers = ref<Customer[]>([])
const devices = ref<Device[]>([])
const cart = ref<CartLine[]>([])
const query = ref('')
const customerId = ref('')
const dueAt = ref('')
const notes = ref('')
const loadingDevices = ref(false)
const loadingCustomers = ref(false)
const saving = ref(false)
const error = ref('')
const page = ref(1)
const lastPage = ref(1)
const totalDevices = ref(0)
const requestFingerprint = ref('')
const requestIdempotencyKey = ref('')
const productVariantRequests = new Map<string, Promise<Variant[]>>()
const cartTotal = computed(() => calculateWholesaleTotals(cart.value).total)
const xof = (value: number) =>
  new Intl.NumberFormat('fr-SN', {
    style: 'currency',
    currency: 'XOF',
    maximumFractionDigits: 0,
  }).format(value)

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

function isSelected(deviceId: string) {
  return cart.value.some((line) => line.device.id === deviceId)
}

async function getVariantPrices(productId: string) {
  const shopId = workspace.shopId
  if (!shopId) return []
  let request = productVariantRequests.get(productId)
  if (!request) {
    request = api
      .get<{ data: ProductDetail }>(`/shops/${shopId}/products/${productId}`)
      .then(({ data }) => data.data.variants)
    productVariantRequests.set(productId, request)
  }
  return request
}

async function toggleDevice(device: Device) {
  const existingIndex = cart.value.findIndex((line) => line.device.id === device.id)
  if (existingIndex !== -1) {
    cart.value.splice(existingIndex, 1)
    return
  }
  if (cart.value.length >= 100) {
    error.value = 'Le panier ne peut pas dépasser 100 appareils.'
    return
  }
  const line: CartLine = {
    device,
    sellingPrice: '',
    discountAmount: '0',
    suggestedPrice: null,
    priceEdited: false,
    loadingPrice: true,
  }
  cart.value.push(line)
  try {
    const variants = await getVariantPrices(device.product_variant.product_model.id)
    line.suggestedPrice =
      variants.find((variant) => variant.id === device.product_variant.id)?.wholesale_price ?? null
    if (!line.priceEdited && line.sellingPrice === '' && line.suggestedPrice !== null) {
      line.sellingPrice = String(line.suggestedPrice)
    }
  } catch {
    error.value = 'Le prix indicatif n’a pas pu être chargé; vous pouvez le saisir manuellement.'
  } finally {
    line.loadingPrice = false
  }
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
    error.value = errorMessage(cause, 'Impossible de rechercher les appareils disponibles.')
  } finally {
    loadingDevices.value = false
  }
}

async function loadCustomers() {
  const shopId = workspace.shopId
  if (!shopId) {
    customers.value = []
    customerId.value = ''
    return
  }
  loadingCustomers.value = true
  error.value = ''
  try {
    const { data } = await api.get<Collection<Customer>>(`/shops/${shopId}/customers`, {
      params: { type: 'reseller', is_active: true, per_page: 100 },
    })
    customers.value = data.data
    customerId.value = ''
  } catch (cause) {
    error.value = errorMessage(cause, 'Impossible de charger la liste des revendeurs.')
  } finally {
    loadingCustomers.value = false
  }
}

function makeIdempotencyKey() {
  return globalThis.crypto.randomUUID()
}

async function submitSale() {
  const shopId = workspace.shopId
  if (!shopId || saving.value) return
  error.value = ''
  if (!customerId.value) {
    error.value = 'Sélectionnez un revendeur actif.'
    return
  }
  if (!cart.value.length) {
    error.value = 'Sélectionnez au moins un appareil dans le panier.'
    return
  }
  const items = []
  for (const [index, line] of cart.value.entries()) {
    const sellingPrice = Number(line.sellingPrice)
    const discountAmount = Number(line.discountAmount || 0)
    if (!Number.isSafeInteger(sellingPrice) || sellingPrice < 0) {
      error.value = `Saisissez un prix de gros entier pour l’appareil ${index + 1}.`
      return
    }
    if (
      !Number.isSafeInteger(discountAmount) ||
      discountAmount < 0 ||
      discountAmount > sellingPrice
    ) {
      error.value = `La remise de l’appareil ${index + 1} doit être comprise entre zéro et son prix.`
      return
    }
    items.push({
      device_id: line.device.id,
      selling_price: sellingPrice,
      ...(discountAmount ? { discount_amount: discountAmount } : {}),
    })
  }
  const payload = {
    customer_id: customerId.value,
    ...(dueAt.value ? { due_at: dueAt.value } : {}),
    ...(notes.value.trim() ? { notes: notes.value.trim() } : {}),
    items,
  }
  const fingerprint = JSON.stringify(payload)
  if (fingerprint !== requestFingerprint.value || !requestIdempotencyKey.value) {
    requestFingerprint.value = fingerprint
    requestIdempotencyKey.value = makeIdempotencyKey()
  }
  if (!window.confirm(`Confirmer cette vente en gros de ${xof(cartTotal.value)} ?`)) return

  saving.value = true
  try {
    await api.post(`/shops/${shopId}/sales/wholesale`, payload, {
      headers: { 'Idempotency-Key': requestIdempotencyKey.value },
    })
    requestFingerprint.value = ''
    requestIdempotencyKey.value = ''
    await router.push({ name: 'transactions', query: { type: 'wholesale_sale' } })
  } catch (cause) {
    error.value = errorMessage(
      cause,
      'Impossible de confirmer cette vente. Vos saisies sont conservées.',
    )
  } finally {
    saving.value = false
  }
}

watch(
  () => workspace.shopId,
  async () => {
    cart.value = []
    productVariantRequests.clear()
    await Promise.all([searchDevices(1), loadCustomers()])
  },
  { immediate: true },
)
</script>

<template>
  <div class="page-heading">
    <div>
      <p class="eyebrow">VENTE MULTI-APPAREILS</p>
      <h1>Nouvelle vente en gros</h1>
      <p class="page-subtitle">Composez un panier d’appareils identifiés par IMEI.</p>
    </div>
    <RouterLink
      class="secondary-button"
      :to="{ name: 'transactions', query: { type: 'wholesale_sale' } }"
    >
      Historique des ventes <span>→</span>
    </RouterLink>
  </div>

  <div v-if="!workspace.activeShop" class="notice error-notice" role="status">
    <span>!</span>Sélectionnez une boutique active pour enregistrer une vente.
  </div>
  <div v-if="error" class="notice error-notice" role="alert"><span>!</span>{{ error }}</div>

  <form class="sale-form" @submit.prevent="submitSale">
    <section class="content-panel purchase-context">
      <label class="purchase-field">
        <span>Revendeur</span>
        <select v-model="customerId" required :disabled="loadingCustomers">
          <option value="">{{ loadingCustomers ? 'Chargement…' : 'Choisir un revendeur' }}</option>
          <option v-for="customer in customers" :key="customer.id" :value="customer.id">
            {{ customer.name }}
          </option>
        </select>
      </label>
      <p v-if="!loadingCustomers && !customers.length" class="form-hint">
        Aucune fiche revendeur active. Ajoutez-en une depuis la rubrique Clients.
      </p>
    </section>

    <section class="content-panel purchase-items-panel">
      <header class="purchase-section-heading">
        <div>
          <h2>Appareils en stock</h2>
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
          <input :checked="isSelected(device.id)" type="checkbox" @change="toggleDevice(device)" />
          <span class="sale-device-copy">
            <strong>{{ deviceLabel(device) }}</strong>
            <small
              >IMEI {{ deviceImeis(device).join(' · ') || '—' }} · {{ device.condition }}</small
            >
          </span>
          <span class="sale-device-state">En stock</span>
        </label>
      </div>
      <div v-else-if="!loadingDevices" class="empty-state">
        <span class="empty-icon">▦</span><strong>Aucun appareil disponible</strong>
        <p>Modifiez la recherche ou enregistrez un achat avant de vendre.</p>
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
    </section>

    <section class="content-panel purchase-items-panel">
      <header class="purchase-section-heading">
        <div>
          <h2>Panier</h2>
          <p>Prix négocié par appareil; prix grossiste indicatif prérempli lorsque disponible.</p>
        </div>
      </header>
      <div v-if="cart.length" class="wholesale-cart">
        <article v-for="line in cart" :key="line.device.id" class="wholesale-cart-line">
          <div class="wholesale-cart-device">
            <strong>{{ deviceLabel(line.device) }}</strong>
            <small>IMEI {{ deviceImeis(line.device).join(' · ') || '—' }}</small>
          </div>
          <p v-if="line.loadingPrice" class="form-hint">Chargement du prix indicatif…</p>
          <p v-else-if="line.suggestedPrice !== null" class="form-hint">
            Prix grossiste indicatif : {{ xof(line.suggestedPrice) }}
          </p>
          <div class="purchase-field-grid">
            <label class="purchase-field">
              <span>Prix négocié (XOF)</span>
              <input
                v-model="line.sellingPrice"
                type="number"
                min="0"
                max="100000000000"
                step="1"
                required
                @input="line.priceEdited = true"
              />
            </label>
            <label class="purchase-field">
              <span>Remise (XOF) <small>(facultatif)</small></span>
              <input
                v-model="line.discountAmount"
                type="number"
                min="0"
                :max="line.sellingPrice || 0"
                step="1"
              />
            </label>
          </div>
          <button class="remove-line-button" type="button" @click="toggleDevice(line.device)">
            Retirer du panier
          </button>
        </article>
      </div>
      <div v-else class="empty-state">
        <span class="empty-icon">＋</span><strong>Le panier est vide</strong>
        <p>Sélectionnez les appareils en stock à vendre à ce revendeur.</p>
      </div>
    </section>

    <section class="content-panel purchase-context">
      <div class="purchase-field-grid">
        <label class="purchase-field">
          <span>Échéance <small>(facultatif)</small></span>
          <input v-model="dueAt" type="date" />
        </label>
        <label class="purchase-field">
          <span>Notes <small>(facultatif)</small></span>
          <textarea v-model="notes" rows="2" maxlength="2000" />
        </label>
      </div>
    </section>

    <footer class="purchase-submit-bar">
      <div>
        <span>Total du panier</span>
        <strong>{{ xof(cartTotal) }}</strong>
        <small>Le règlement est saisi séparément dans les créances.</small>
      </div>
      <button
        class="primary-button"
        type="submit"
        :disabled="saving || !workspace.activeShop || !cart.length"
      >
        {{ saving ? 'Confirmation…' : 'Confirmer la vente en gros' }}
      </button>
    </footer>
  </form>
</template>
