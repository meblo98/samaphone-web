<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { api, errorMessage } from '@/lib/api'
import { refundableAmount } from '@/lib/refunds'
import { useWorkspaceStore } from '@/stores/workspace'

interface Transaction {
  id: string
  type: string
  status?: string
  payment_status: string
  balance_direction: string | null
  counterparty_name: string | null
  customer: { id: string; name: string } | null
  supplier: { id: string; name: string } | null
  total_amount: number
  occurred_at: string
}

interface Payment {
  id: string
  direction: 'in' | 'out'
  amount: number
  kind?: string
}

interface Collection<T> {
  data: T[]
  meta?: { last_page: number }
}

const route = useRoute()
const workspace = useWorkspaceStore()
const transactions = ref<Transaction[]>([])
const typeFilter = ref(typeof route.query.type === 'string' ? route.query.type : '')
const loading = ref(false)
const receiptLoadingId = ref<string | null>(null)
const selectedPaymentTransaction = ref<Transaction | null>(null)
const paymentRemaining = ref(0)
const paymentAmount = ref('')
const paymentMethod = ref('cash')
const paymentReference = ref('')
const loadingPayments = ref(false)
const savingPayment = ref(false)
const selectedRefundTransaction = ref<Transaction | null>(null)
const refundRemaining = ref(0)
const refundAmount = ref('')
const refundMethod = ref('cash')
const refundReason = ref('')
const refundReference = ref('')
const loadingRefunds = ref(false)
const savingRefund = ref(false)
const refundFingerprint = ref('')
const refundIdempotencyKey = ref('')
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
const dateLabel = (value: string) =>
  new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Africa/Dakar',
  }).format(new Date(value))
const visibleTransactions = computed(() =>
  typeFilter.value
    ? transactions.value.filter((transaction) => transaction.type === typeFilter.value)
    : transactions.value,
)

function getCounterparty(transaction: Transaction) {
  return (
    transaction.customer?.name ||
    transaction.supplier?.name ||
    transaction.counterparty_name ||
    'Client comptoir'
  )
}

function getAmountLabel(transaction: Transaction) {
  if (transaction.type !== 'exchange') return xof(transaction.total_amount)
  if (transaction.balance_direction === 'customer_owes') {
    return `${xof(transaction.total_amount)} à encaisser`
  }
  if (transaction.balance_direction === 'shop_owes') {
    return `${xof(transaction.total_amount)} à décaisser`
  }
  return 'Sans complément'
}

function paymentDirection(transaction: Transaction): 'in' | 'out' {
  return transaction.type === 'purchase' ||
    (transaction.type === 'exchange' && transaction.balance_direction === 'shop_owes')
    ? 'out'
    : 'in'
}

async function startPayment(transaction: Transaction) {
  const shopId = workspace.shopId
  if (!shopId) return
  selectedPaymentTransaction.value = transaction
  paymentRemaining.value = 0
  paymentAmount.value = ''
  paymentMethod.value = 'cash'
  paymentReference.value = ''
  paymentFingerprint.value = ''
  paymentIdempotencyKey.value = ''
  loadingPayments.value = true
  error.value = ''
  success.value = ''
  try {
    const direction = paymentDirection(transaction)
    const path = `/shops/${shopId}/transactions/${transaction.id}/payments`
    const first = await api.get<Collection<Payment>>(path, {
      params: { direction, per_page: 100 },
    })
    const lastPage = first.data.meta?.last_page ?? 1
    const remainingPages = await Promise.all(
      Array.from({ length: Math.max(0, lastPage - 1) }, (_, index) =>
        api.get<Collection<Payment>>(path, {
          params: { direction, per_page: 100, page: index + 2 },
        }),
      ),
    )
    const paidAmount = [first, ...remainingPages]
      .flatMap((response) => response.data.data)
      .reduce((sum, payment) => sum + payment.amount, 0)
    paymentRemaining.value = Math.max(0, transaction.total_amount - paidAmount)
    paymentAmount.value = String(paymentRemaining.value)
    if (paymentRemaining.value === 0) {
      selectedPaymentTransaction.value = null
      await loadTransactions()
    }
  } catch (cause) {
    selectedPaymentTransaction.value = null
    error.value = errorMessage(cause, 'Impossible de lire le solde des règlements.')
  } finally {
    loadingPayments.value = false
  }
}

async function submitPayment() {
  const shopId = workspace.shopId
  const transaction = selectedPaymentTransaction.value
  const amount = Number(paymentAmount.value)
  if (!shopId || !transaction || savingPayment.value) return
  error.value = ''
  if (!Number.isSafeInteger(amount) || amount < 1 || amount > paymentRemaining.value) {
    error.value = `Le règlement doit être compris entre 1 et ${xof(paymentRemaining.value)}.`
    return
  }
  const payload = {
    amount,
    method: paymentMethod.value,
    ...(paymentReference.value.trim() ? { external_reference: paymentReference.value.trim() } : {}),
  }
  const fingerprint = JSON.stringify([transaction.id, payload])
  if (fingerprint !== paymentFingerprint.value || !paymentIdempotencyKey.value) {
    paymentFingerprint.value = fingerprint
    paymentIdempotencyKey.value = globalThis.crypto.randomUUID()
  }
  const movement = paymentDirection(transaction) === 'in' ? 'encaissement' : 'décaissement'
  if (!window.confirm(`Confirmer cet ${movement} de ${xof(amount)} ?`)) return

  savingPayment.value = true
  try {
    await api.post(`/shops/${shopId}/transactions/${transaction.id}/payments`, payload, {
      headers: { 'Idempotency-Key': paymentIdempotencyKey.value },
    })
    selectedPaymentTransaction.value = null
    paymentFingerprint.value = ''
    paymentIdempotencyKey.value = ''
    success.value = 'Règlement enregistré.'
    await loadTransactions()
  } catch (cause) {
    error.value = errorMessage(
      cause,
      'Impossible d’enregistrer le règlement. Vos saisies sont conservées.',
    )
  } finally {
    savingPayment.value = false
  }
}

function canRefund(transaction: Transaction) {
  return (
    ['retail_sale', 'wholesale_sale'].includes(transaction.type) &&
    transaction.status === 'confirmed' &&
    transaction.payment_status !== 'unpaid'
  )
}

async function startRefund(transaction: Transaction) {
  const shopId = workspace.shopId
  if (!shopId || !canRefund(transaction)) return
  selectedPaymentTransaction.value = null
  selectedRefundTransaction.value = transaction
  refundRemaining.value = 0
  refundAmount.value = ''
  refundMethod.value = 'cash'
  refundReason.value = ''
  refundReference.value = ''
  refundFingerprint.value = ''
  refundIdempotencyKey.value = ''
  loadingRefunds.value = true
  error.value = ''
  success.value = ''
  try {
    const path = `/shops/${shopId}/transactions/${transaction.id}/payments`
    const first = await api.get<Collection<Payment>>(path, { params: { per_page: 100 } })
    const lastPage = first.data.meta?.last_page ?? 1
    const remainingPages = await Promise.all(
      Array.from({ length: Math.max(0, lastPage - 1) }, (_, index) =>
        api.get<Collection<Payment>>(path, { params: { per_page: 100, page: index + 2 } }),
      ),
    )
    const payments = [first, ...remainingPages].flatMap((response) => response.data.data)
    refundRemaining.value = refundableAmount(payments)
    if (refundRemaining.value === 0) {
      selectedRefundTransaction.value = null
      error.value = 'Aucun montant net encaissé ne peut être remboursé pour cette vente.'
      return
    }
    refundAmount.value = String(refundRemaining.value)
  } catch (cause) {
    selectedRefundTransaction.value = null
    error.value = errorMessage(cause, 'Impossible de calculer le montant remboursable.')
  } finally {
    loadingRefunds.value = false
  }
}

async function submitRefund() {
  const shopId = workspace.shopId
  const transaction = selectedRefundTransaction.value
  const amount = Number(refundAmount.value)
  const reason = refundReason.value.trim()
  if (!shopId || !transaction || savingRefund.value) return
  error.value = ''
  if (!Number.isSafeInteger(amount) || amount < 1 || amount > refundRemaining.value) {
    error.value = `Le remboursement doit être compris entre 1 et ${xof(refundRemaining.value)}.`
    return
  }
  if (reason.length < 3) {
    error.value = 'Précisez le motif du remboursement (3 caractères minimum).'
    return
  }
  const payload = {
    amount,
    method: refundMethod.value,
    reason,
    ...(refundReference.value.trim() ? { external_reference: refundReference.value.trim() } : {}),
  }
  const fingerprint = JSON.stringify([transaction.id, payload])
  if (fingerprint !== refundFingerprint.value || !refundIdempotencyKey.value) {
    refundFingerprint.value = fingerprint
    refundIdempotencyKey.value = globalThis.crypto.randomUUID()
  }
  if (!window.confirm(`Confirmer le remboursement de ${xof(amount)} ?`)) return

  savingRefund.value = true
  try {
    await api.post(`/shops/${shopId}/transactions/${transaction.id}/refunds`, payload, {
      headers: { 'Idempotency-Key': refundIdempotencyKey.value },
    })
    selectedRefundTransaction.value = null
    refundFingerprint.value = ''
    refundIdempotencyKey.value = ''
    success.value = `Remboursement de ${xof(amount)} enregistré.`
    await loadTransactions()
  } catch (cause) {
    error.value = errorMessage(
      cause,
      'Impossible d’enregistrer le remboursement. Vos saisies sont conservées.',
    )
  } finally {
    savingRefund.value = false
  }
}

async function loadTransactions() {
  const shopId = workspace.shopId
  if (!shopId) {
    transactions.value = []
    return
  }
  loading.value = true
  error.value = ''
  try {
    const paths = ['purchases', 'sales/retail', 'sales/wholesale', 'exchanges']
    const responses = await Promise.all(
      paths.map((path) =>
        api.get<Collection<Transaction>>(`/shops/${shopId}/${path}`, {
          params: { per_page: 100 },
        }),
      ),
    )
    transactions.value = responses
      .flatMap((response) => response.data.data)
      .sort(
        (left, right) =>
          new Date(right.occurred_at).getTime() - new Date(left.occurred_at).getTime(),
      )
  } catch (cause) {
    error.value = errorMessage(cause, 'Impossible de charger l’historique des transactions.')
  } finally {
    loading.value = false
  }
}

async function downloadReceipt(transaction: Transaction) {
  const shopId = workspace.shopId
  if (!shopId) return
  receiptLoadingId.value = transaction.id
  error.value = ''
  try {
    const { data } = await api.get<Blob>(
      `/shops/${shopId}/transactions/${transaction.id}/receipt`,
      { responseType: 'blob' },
    )
    const url = URL.createObjectURL(data)
    const link = document.createElement('a')
    link.href = url
    link.download = `samaphone-${transaction.id.slice(0, 8)}.pdf`
    document.body.append(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
  } catch (cause) {
    error.value = errorMessage(cause, 'Impossible de télécharger le reçu.')
  } finally {
    receiptLoadingId.value = null
  }
}

watch(
  () => route.query.type,
  (value) => {
    typeFilter.value = typeof value === 'string' ? value : ''
  },
)
watch(() => workspace.shopId, loadTransactions, { immediate: true })
</script>

<template>
  <div class="page-heading">
    <div>
      <p class="eyebrow">ESPACE BOUTIQUE</p>
      <h1>Transactions</h1>
      <p class="page-subtitle">Consultez les achats, ventes, échanges et reçus.</p>
    </div>
    <div class="transaction-actions">
      <RouterLink class="secondary-button" :to="{ name: 'purchase-create' }">
        Nouvel achat <span>＋</span>
      </RouterLink>
      <RouterLink class="secondary-button" :to="{ name: 'wholesale-sale-create' }">
        Vente en gros <span>＋</span>
      </RouterLink>
      <RouterLink class="secondary-button" :to="{ name: 'exchange-create' }">
        Nouvel échange <span>＋</span>
      </RouterLink>
      <RouterLink class="primary-button" :to="{ name: 'retail-sale-create' }">
        Nouvelle vente <span class="plus">＋</span>
      </RouterLink>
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
        <span>Opération</span>
        <select v-model="typeFilter">
          <option value="">Toutes</option>
          <option value="purchase">Achats</option>
          <option value="retail_sale">Ventes détail</option>
          <option value="wholesale_sale">Ventes en gros</option>
          <option value="exchange">Échanges</option>
        </select>
        <span class="select-chevron" aria-hidden="true">⌄</span>
      </label>
    </div>
    <div v-if="loading" class="loading-line"><i></i> Chargement de l’historique…</div>
    <div v-else-if="visibleTransactions.length" class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>RÉFÉRENCE</th>
            <th>OPÉRATION</th>
            <th>CLIENT / FOURNISSEUR</th>
            <th>DATE</th>
            <th>PAIEMENT</th>
            <th>REMBOURSEMENT</th>
            <th class="align-right">MONTANT</th>
            <th>REÇU</th>
            <th>RÈGLEMENT</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="transaction in visibleTransactions" :key="transaction.id">
            <td class="reference-cell">{{ transaction.id.slice(0, 8).toUpperCase() }}</td>
            <td>
              <span class="type-pill">{{
                transactionLabel[transaction.type] || transaction.type
              }}</span>
            </td>
            <td>{{ getCounterparty(transaction) }}</td>
            <td class="muted-cell">{{ dateLabel(transaction.occurred_at) }}</td>
            <td>
              {{
                transaction.payment_status === 'paid'
                  ? 'Réglé'
                  : transaction.payment_status === 'partial'
                    ? 'Partiel'
                    : 'À régler'
              }}
            </td>
            <td>
              <button
                v-if="canRefund(transaction)"
                class="secondary-button"
                type="button"
                :disabled="loadingRefunds || savingRefund"
                @click="startRefund(transaction)"
              >
                Rembourser
              </button>
              <span v-else class="muted-cell">—</span>
            </td>
            <td class="align-right amount-cell">{{ getAmountLabel(transaction) }}</td>
            <td>
              <button
                class="secondary-button"
                type="button"
                :disabled="receiptLoadingId === transaction.id"
                @click="downloadReceipt(transaction)"
              >
                {{ receiptLoadingId === transaction.id ? 'Préparation…' : 'PDF ↓' }}
              </button>
            </td>
            <td>
              <button
                v-if="transaction.payment_status !== 'paid' && transaction.total_amount > 0"
                class="secondary-button"
                type="button"
                :disabled="loadingPayments"
                @click="startPayment(transaction)"
              >
                Régler
              </button>
              <span v-else class="muted-cell">—</span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <div v-else-if="!loading" class="empty-state">
      <span class="empty-icon">↗</span><strong>Aucune transaction pour le moment</strong>
      <p>Vos achats, ventes et échanges apparaîtront ici après confirmation.</p>
    </div>
  </section>

  <form
    v-if="selectedPaymentTransaction"
    class="content-panel purchase-context payment-form"
    @submit.prevent="submitPayment"
  >
    <div class="purchase-section-heading">
      <div>
        <h2>
          {{
            paymentDirection(selectedPaymentTransaction) === 'in'
              ? 'Encaisser un paiement'
              : 'Enregistrer un décaissement'
          }}
        </h2>
        <p>
          Transaction {{ selectedPaymentTransaction.id.slice(0, 8).toUpperCase() }} · Solde restant
          {{ xof(paymentRemaining) }}
        </p>
      </div>
      <button class="secondary-button" type="button" @click="selectedPaymentTransaction = null">
        Fermer
      </button>
    </div>
    <div v-if="loadingPayments" class="loading-line"><i></i> Calcul du solde…</div>
    <div v-else class="purchase-field-grid">
      <label class="purchase-field">
        <span>Montant (XOF)</span>
        <input
          v-model="paymentAmount"
          type="number"
          min="1"
          :max="paymentRemaining"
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
        <input v-model="paymentReference" maxlength="160" />
      </label>
    </div>
    <button
      v-if="!loadingPayments"
      class="primary-button"
      type="submit"
      :disabled="savingPayment || paymentRemaining === 0"
    >
      {{ savingPayment ? 'Enregistrement…' : 'Confirmer le règlement' }}
    </button>
  </form>

  <form
    v-if="selectedRefundTransaction"
    class="content-panel purchase-context payment-form"
    @submit.prevent="submitRefund"
  >
    <div class="purchase-section-heading">
      <div>
        <h2>Rembourser une vente</h2>
        <p>
          Transaction {{ selectedRefundTransaction.id.slice(0, 8).toUpperCase() }} · Montant net
          encaissé {{ xof(refundRemaining) }}
        </p>
      </div>
      <button class="secondary-button" type="button" @click="selectedRefundTransaction = null">
        Fermer
      </button>
    </div>
    <div v-if="loadingRefunds" class="loading-line"><i></i> Calcul du montant encaissé…</div>
    <template v-else>
      <div class="purchase-field-grid">
        <label class="purchase-field">
          <span>Montant à rembourser (XOF)</span>
          <input
            v-model="refundAmount"
            type="number"
            min="1"
            :max="refundRemaining"
            step="1"
            required
          />
        </label>
        <label class="purchase-field">
          <span>Mode de remboursement</span>
          <select v-model="refundMethod">
            <option v-for="(label, method) in paymentMethods" :key="method" :value="method">
              {{ label }}
            </option>
          </select>
        </label>
        <label class="purchase-field">
          <span>Référence externe <small>(facultatif)</small></span>
          <input v-model="refundReference" maxlength="160" />
        </label>
        <label class="purchase-field">
          <span>Motif du remboursement</span>
          <textarea v-model="refundReason" minlength="3" maxlength="500" required rows="3" />
        </label>
      </div>
      <button
        class="primary-button"
        type="submit"
        :disabled="savingRefund || refundRemaining === 0"
      >
        {{ savingRefund ? 'Enregistrement…' : 'Confirmer le remboursement' }}
      </button>
    </template>
  </form>
</template>
