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
const loading = ref(false)
const error = ref('')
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
  } catch (cause) {
    error.value = errorMessage(cause, 'Impossible de charger les créances.')
  } finally {
    loading.value = false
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
          </tr>
        </tbody>
      </table>
    </div>
    <div v-else-if="!loading" class="empty-state">
      <span class="empty-icon">◷</span><strong>Aucune créance</strong>
      <p>Les montants dus après une vente apparaîtront ici.</p>
    </div>
  </section>
</template>
