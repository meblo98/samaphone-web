<script setup lang="ts">
import { ref, watch } from 'vue'
import { api, errorMessage } from '@/lib/api'
import { useWorkspaceStore } from '@/stores/workspace'

interface Receivable {
  id: string
  customer: { id: string; name: string } | null
  transaction: { id: string; type: string; payment_status: string }
  original_amount: number
  outstanding_amount: number
  status: 'open' | 'paid'
  due_at: string | null
}

interface Collection<T> {
  data: T[]
}

const workspace = useWorkspaceStore()
const receivables = ref<Receivable[]>([])
const statusFilter = ref('open')
const selectedReceivableId = ref('')
const paymentAmount = ref('')
const paymentMethod = ref('cash')
const externalReference = ref('')
const loading = ref(false)
const savingPayment = ref(false)
const error = ref('')
const success = ref('')
const paymentFingerprint = ref('')
const paymentIdempotencyKey = ref('')
const paymentMethods: Record<string, string> = {
  cash: 'Espèces',
  wave: 'Wave',
  orange_money: 'Orange Money',
  bank_transfer: 'Virement bancaire',
  other: 'Autre',
}
const transactionLabel: Record<string, string> = {
  purchase: 'Achat',
  retail_sale: 'Vente détail',
  wholesale_sale: 'Vente en gros',
  exchange: 'Échange',
}
const xof = (value: number) =>
  new Intl.NumberFormat('fr-SN', {
    style: 'currency',
    currency: 'XOF',
    maximumFractionDigits: 0,
  }).format(value)
const dateLabel = (value: string | null) =>
  value
    ? new Intl.DateTimeFormat('fr-FR', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'Africa/Dakar',
      }).format(new Date(value))
    : 'Sans échéance'

async function loadReceivables() {
  const shopId = workspace.shopId
  if (!shopId) {
    receivables.value = []
    return
  }
  loading.value = true
  error.value = ''
  try {
    const { data } = await api.get<Collection<Receivable>>(`/shops/${shopId}/receivables`, {
      params: { status: statusFilter.value || undefined, per_page: 100 },
    })
    receivables.value = data.data
    if (!data.data.some((item) => item.id === selectedReceivableId.value)) {
      selectedReceivableId.value = ''
    }
  } catch (cause) {
    error.value = errorMessage(cause, 'Impossible de charger les créances.')
  } finally {
    loading.value = false
  }
}

function startPayment(item: Receivable) {
  selectedReceivableId.value = item.id
  paymentAmount.value = String(item.outstanding_amount)
  paymentMethod.value = 'cash'
  externalReference.value = ''
  paymentFingerprint.value = ''
  paymentIdempotencyKey.value = ''
  error.value = ''
  success.value = ''
}

function makeIdempotencyKey() {
  return globalThis.crypto.randomUUID()
}

async function submitPayment() {
  const shopId = workspace.shopId
  const item = receivables.value.find((receivable) => receivable.id === selectedReceivableId.value)
  const amount = Number(paymentAmount.value)
  if (!shopId || !item || savingPayment.value) return
  error.value = ''
  success.value = ''
  if (!Number.isSafeInteger(amount) || amount < 1 || amount > item.outstanding_amount) {
    error.value = 'Le règlement doit être un montant entier compris entre 1 et le reste dû.'
    return
  }

  const payload = {
    amount,
    method: paymentMethod.value,
    ...(externalReference.value.trim()
      ? { external_reference: externalReference.value.trim() }
      : {}),
  }
  const fingerprint = JSON.stringify([item.transaction.id, payload])
  if (fingerprint !== paymentFingerprint.value || !paymentIdempotencyKey.value) {
    paymentFingerprint.value = fingerprint
    paymentIdempotencyKey.value = makeIdempotencyKey()
  }
  if (!window.confirm(`Enregistrer le règlement de ${xof(amount)} ?`)) return

  savingPayment.value = true
  try {
    await api.post(`/shops/${shopId}/transactions/${item.transaction.id}/payments`, payload, {
      headers: { 'Idempotency-Key': paymentIdempotencyKey.value },
    })
    selectedReceivableId.value = ''
    paymentFingerprint.value = ''
    paymentIdempotencyKey.value = ''
    success.value = 'Règlement enregistré.'
    await loadReceivables()
  } catch (cause) {
    error.value = errorMessage(
      cause,
      'Impossible d’enregistrer le règlement. Vos saisies sont conservées.',
    )
  } finally {
    savingPayment.value = false
  }
}

watch([() => workspace.shopId, statusFilter], loadReceivables, { immediate: true })
</script>

<template>
  <div class="page-heading">
    <div>
      <p class="eyebrow">ESPACE BOUTIQUE</p>
      <h1>Créances</h1>
      <p class="page-subtitle">Suivez les montants restant dus et leurs échéances.</p>
    </div>
  </div>

  <div v-if="!workspace.activeShop" class="notice error-notice" role="status">
    <span>!</span>Sélectionnez une boutique active pour consulter ces données.
  </div>
  <div v-if="error" class="notice error-notice" role="alert"><span>!</span>{{ error }}</div>
  <div v-if="success" class="notice success-notice" role="status"><span>✓</span>{{ success }}</div>

  <section class="content-panel">
    <div class="inventory-toolbar">
      <label class="filter-select">
        <span>État</span>
        <select v-model="statusFilter">
          <option value="open">À régler</option>
          <option value="paid">Réglées</option>
          <option value="">Tous</option>
        </select>
        <span class="select-chevron" aria-hidden="true">⌄</span>
      </label>
    </div>
    <div v-if="loading" class="loading-line"><i></i> Chargement des créances…</div>
    <div v-else-if="receivables.length" class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>CLIENT</th>
            <th>TRANSACTION</th>
            <th>MONTANT INITIAL</th>
            <th>RESTE DÛ</th>
            <th>ÉCHÉANCE</th>
            <th>STATUT</th>
            <th>RÈGLEMENT</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="item in receivables" :key="item.id">
            <td class="reference-cell">{{ item.customer?.name || 'Client comptoir' }}</td>
            <td>
              <span class="type-pill">{{
                transactionLabel[item.transaction.type] || item.transaction.type
              }}</span>
            </td>
            <td>{{ xof(item.original_amount) }}</td>
            <td class="amount-cell">{{ xof(item.outstanding_amount) }}</td>
            <td class="muted-cell">{{ dateLabel(item.due_at) }}</td>
            <td>
              <span
                class="status-badge"
                :class="item.status === 'open' ? 'status-reserved' : 'status-in_stock'"
                >{{ item.status === 'open' ? 'À régler' : 'Réglée' }}</span
              >
            </td>
            <td>
              <button
                v-if="item.status === 'open'"
                class="secondary-button"
                type="button"
                @click="startPayment(item)"
              >
                Ajouter un règlement
              </button>
              <span v-else class="muted-cell">Complet</span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <div v-else-if="!loading" class="empty-state">
      <span class="empty-icon">◷</span><strong>Aucune créance</strong>
      <p>Les montants dus après une vente apparaîtront ici.</p>
    </div>
  </section>

  <form
    v-if="selectedReceivableId"
    class="content-panel purchase-context payment-form"
    @submit.prevent="submitPayment"
  >
    <div class="purchase-section-heading">
      <div>
        <h2>Enregistrer un règlement</h2>
        <p>
          {{
            receivables.find((item) => item.id === selectedReceivableId)?.customer?.name ||
            'Client comptoir'
          }}
        </p>
      </div>
      <button class="secondary-button" type="button" @click="selectedReceivableId = ''">
        Fermer
      </button>
    </div>
    <div class="purchase-field-grid">
      <label class="purchase-field">
        <span>Montant reçu (XOF)</span>
        <input
          v-model="paymentAmount"
          type="number"
          min="1"
          :max="
            receivables.find((item) => item.id === selectedReceivableId)?.outstanding_amount || 0
          "
          step="1"
          required
        />
      </label>
      <label class="purchase-field">
        <span>Mode de paiement</span>
        <select v-model="paymentMethod">
          <option v-for="(label, method) in paymentMethods" :key="method" :value="method">
            {{ label }}
          </option>
        </select>
      </label>
      <label class="purchase-field">
        <span>Référence externe <small>(facultatif)</small></span>
        <input v-model="externalReference" maxlength="160" />
      </label>
    </div>
    <button class="primary-button" type="submit" :disabled="savingPayment">
      {{ savingPayment ? 'Enregistrement…' : 'Enregistrer le règlement' }}
    </button>
  </form>
</template>
