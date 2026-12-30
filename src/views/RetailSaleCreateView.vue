<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { api, errorMessage } from '@/lib/api'
import { useWorkspaceStore } from '@/stores/workspace'

interface Customer {
  id: string
  name: string
  type: string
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

interface Collection<T> {
  data: T[]
  meta?: { current_page: number; last_page: number; total: number }
}

const workspace = useWorkspaceStore()
const router = useRouter()
const customers = ref<Customer[]>([])
const devices = ref<Device[]>([])
const query = ref('')
const selectedDeviceId = ref('')
const customerId = ref('')
const sellingPrice = ref('')
const discountAmount = ref('0')
const dueAt = ref('')
const notes = ref('')
const loadingDevices = ref(false)
const loadingCustomers = ref(false)
const saving = ref(false)
const error = ref('')
const page = ref(1)
const lastPage = ref(1)
const total = ref(0)
const requestFingerprint = ref('')
const requestIdempotencyKey = ref('')
const finalAmount = computed(() =>
  Math.max(0, (Number(sellingPrice.value) || 0) - (Number(discountAmount.value) || 0)),
)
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

async function searchDevices(nextPage = 1) {
  const shopId = workspace.shopId
  if (!shopId) {
    devices.value = []
    total.value = 0
    selectedDeviceId.value = ''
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
    total.value = data.meta?.total ?? data.data.length
    if (!data.data.some((device) => device.id === selectedDeviceId.value)) {
      selectedDeviceId.value = ''
    }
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
    return
  }
  loadingCustomers.value = true
  try {
    const { data } = await api.get<Collection<Customer>>(`/shops/${shopId}/customers`, {
      params: { is_active: true, per_page: 100 },
    })
    customers.value = data.data
  } catch (cause) {
    error.value = errorMessage(cause, 'Impossible de charger la liste des clients.')
  } finally {
    loadingCustomers.value = false
  }
}

function makeIdempotencyKey() {
  return globalThis.crypto.randomUUID()
}

async function submitSale() {
  const shopId = workspace.shopId
  const numericPrice = Number(sellingPrice.value)
  const numericDiscount = Number(discountAmount.value || 0)
  if (!shopId || saving.value) return
  error.value = ''
  if (!selectedDeviceId.value) {
    error.value = 'Sélectionnez un appareil en stock.'
    return
  }
  if (!Number.isSafeInteger(numericPrice) || numericPrice < 0) {
    error.value = 'Saisissez un prix de vente entier en XOF.'
    return
  }
  if (
    !Number.isSafeInteger(numericDiscount) ||
    numericDiscount < 0 ||
    numericDiscount > numericPrice
  ) {
    error.value = 'La remise doit être un montant entier compris entre zéro et le prix affiché.'
    return
  }

  const payload = {
    device_id: selectedDeviceId.value,
    ...(customerId.value ? { customer_id: customerId.value } : {}),
    selling_price: numericPrice,
    ...(numericDiscount ? { discount_amount: numericDiscount } : {}),
    ...(dueAt.value ? { due_at: dueAt.value } : {}),
    ...(notes.value.trim() ? { notes: notes.value.trim() } : {}),
  }
  const fingerprint = JSON.stringify(payload)
  if (fingerprint !== requestFingerprint.value || !requestIdempotencyKey.value) {
    requestFingerprint.value = fingerprint
    requestIdempotencyKey.value = makeIdempotencyKey()
  }
  if (!window.confirm(`Confirmer cette vente de ${xof(finalAmount.value)} ?`)) return

  saving.value = true
  try {
    await api.post(`/shops/${shopId}/sales/retail`, payload, {
      headers: { 'Idempotency-Key': requestIdempotencyKey.value },
    })
    requestFingerprint.value = ''
    requestIdempotencyKey.value = ''
    await router.push({ name: 'transactions', query: { type: 'retail_sale' } })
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
    await Promise.all([searchDevices(1), loadCustomers()])
  },
  { immediate: true },
)
</script>

<template>
  <div class="page-heading">
    <div>
      <p class="eyebrow">VENTE À L’UNITÉ</p>
      <h1>Nouvelle vente au détail</h1>
      <p class="page-subtitle">Choisissez l’appareil par IMEI et confirmez son prix.</p>
    </div>
    <RouterLink
      class="secondary-button"
      :to="{ name: 'transactions', query: { type: 'retail_sale' } }"
    >
      Historique des ventes <span>→</span>
    </RouterLink>
  </div>

  <div v-if="!workspace.activeShop" class="notice error-notice" role="status">
    <span>!</span>Sélectionnez une boutique active pour enregistrer une vente.
  </div>
  <div v-if="error" class="notice error-notice" role="alert"><span>!</span>{{ error }}</div>

  <form class="sale-form" @submit.prevent="submitSale">
    <section class="content-panel purchase-items-panel">
      <header class="purchase-section-heading">
        <div>
          <h2>Appareil disponible</h2>
          <p>{{ total }} appareil{{ total === 1 ? '' : 's' }} en stock</p>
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
          <input v-model="selectedDeviceId" type="radio" name="device" :value="device.id" />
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

    <section class="content-panel purchase-context">
      <div class="purchase-section-heading">
        <div>
          <h2>Client et prix</h2>
          <p>Le règlement éventuel se saisit dans les créances après confirmation.</p>
        </div>
      </div>
      <label class="purchase-field">
        <span>Client <small>(facultatif)</small></span>
        <select v-model="customerId" :disabled="loadingCustomers">
          <option value="">Client comptoir</option>
          <option v-for="customer in customers" :key="customer.id" :value="customer.id">
            {{ customer.name }}{{ customer.type === 'reseller' ? ' · Revendeur' : '' }}
          </option>
        </select>
      </label>
      <div class="purchase-field-grid">
        <label class="purchase-field">
          <span>Prix affiché (XOF)</span>
          <input
            v-model="sellingPrice"
            type="number"
            min="0"
            max="100000000000"
            step="1"
            required
          />
        </label>
        <label class="purchase-field">
          <span>Remise (XOF) <small>(facultatif)</small></span>
          <input v-model="discountAmount" type="number" min="0" :max="sellingPrice || 0" step="1" />
        </label>
        <label class="purchase-field">
          <span>Échéance <small>(facultatif)</small></span>
          <input v-model="dueAt" type="date" />
        </label>
      </div>
      <label class="purchase-field">
        <span>Notes <small>(facultatif)</small></span>
        <textarea v-model="notes" rows="2" maxlength="2000" />
      </label>
    </section>

    <footer class="purchase-submit-bar">
      <div>
        <span>Total de la vente</span><strong>{{ xof(finalAmount) }}</strong
        ><small>Transaction et stock seront confirmés par l’API.</small>
      </div>
      <button class="primary-button" type="submit" :disabled="saving || !workspace.activeShop">
        {{ saving ? 'Confirmation…' : 'Confirmer la vente' }}
      </button>
    </footer>
  </form>
</template>
