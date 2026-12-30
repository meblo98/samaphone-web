<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { api, errorMessage } from '@/lib/api'
import { useAuthStore } from '@/stores/auth'
import { useWorkspaceStore } from '@/stores/workspace'

interface Snapshot {
  data: {
    today: {
      sales_xof: number
      sales_count: number
      devices_in_stock: number
      receivables_xof: number
    }
    recent_transactions: Array<{
      id: string
      reference: string
      type: string
      status: string
      payment_status: string
      counterparty_name: string | null
      total_amount: number
      incoming_amount: number
      outgoing_amount: number
      balance_direction: string
      occurred_at: string
    }>
  }
}
const snapshot = ref<Snapshot['data'] | null>(null)
const loading = ref(false)
const error = ref('')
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
    timeZone: 'Africa/Dakar',
  }).format(new Date(value))
const auth = useAuthStore()
const workspace = useWorkspaceStore()
const firstName = computed(() => auth.user?.name.split(' ')[0] || 'bienvenue')
const dayLabel = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', timeZone: 'Africa/Dakar' })
  .format(new Date())
  .toLocaleUpperCase('fr-FR')
const transactionLabel: Record<string, string> = {
  purchase: 'Achat',
  retail_sale: 'Vente détail',
  wholesale_sale: 'Vente en gros',
  exchange: 'Échange',
}

function transactionAmountLabel(transaction: Snapshot['data']['recent_transactions'][number]) {
  if (transaction.type !== 'exchange') return xof(transaction.total_amount)
  if (transaction.balance_direction === 'customer_owes') {
    return `${xof(transaction.total_amount)} à encaisser`
  }
  if (transaction.balance_direction === 'shop_owes') {
    return `${xof(transaction.total_amount)} à décaisser`
  }
  return 'Sans complément'
}

async function loadDashboard() {
  const shopId = workspace.shopId
  snapshot.value = null
  error.value = ''
  if (!shopId) return
  loading.value = true
  try {
    const { data } = await api.get<Snapshot>(`/shops/${shopId}/dashboard`)
    snapshot.value = data.data
  } catch (cause) {
    error.value = errorMessage(cause, 'Le tableau de bord est momentanément indisponible.')
  } finally {
    loading.value = false
  }
}

watch(() => workspace.shopId, loadDashboard, { immediate: true })
</script>

<template>
  <div class="page-heading">
    <div>
      <p class="eyebrow">{{ dayLabel }} · DAKAR</p>
      <h1>Bonjour, {{ firstName }} <span>✳</span></h1>
      <p class="page-subtitle">Voici ce qui se passe dans votre boutique aujourd’hui.</p>
    </div>
    <RouterLink class="primary-button" to="/transactions"
      >Historique des ventes <span class="plus">→</span></RouterLink
    >
  </div>

  <div v-if="!workspace.activeShop && !workspace.loading" class="notice error-notice" role="status">
    <span>!</span>Sélectionnez une boutique active pour consulter son activité.
  </div>
  <div v-if="error" class="notice error-notice" role="alert"><span>!</span>{{ error }}</div>
  <div v-if="loading" class="loading-line"><i></i> Chargement de votre activité…</div>
  <div v-else-if="snapshot" class="metric-grid">
    <article class="metric-card">
      <div class="metric-top">
        <span class="metric-label">Ventes du jour</span
        ><span class="metric-icon sales-icon">↗</span>
      </div>
      <strong class="metric-value">{{ xof(snapshot?.today.sales_xof || 0) }}</strong>
      <div class="metric-bottom">
        <span class="metric-note"
          >{{ snapshot?.today.sales_count || 0 }} transaction{{
            (snapshot?.today.sales_count || 0) > 1 ? 's' : ''
          }}</span
        ><span class="trend-chip">Aujourd’hui</span>
      </div>
    </article>
    <article class="metric-card">
      <div class="metric-top">
        <span class="metric-label">Appareils en stock</span
        ><span class="metric-icon stock-icon">▦</span>
      </div>
      <strong class="metric-value">{{ snapshot?.today.devices_in_stock || 0 }}</strong>
      <div class="metric-bottom">
        <RouterLink class="metric-link" to="/stock">Voir l’inventaire <span>→</span></RouterLink
        ><span class="metric-dot"></span>
      </div>
    </article>
    <article class="metric-card">
      <div class="metric-top">
        <span class="metric-label">Créances en cours</span
        ><span class="metric-icon debt-icon">◷</span>
      </div>
      <strong class="metric-value">{{ xof(snapshot?.today.receivables_xof || 0) }}</strong>
      <div class="metric-bottom">
        <RouterLink class="metric-link" to="/creances"
          >Suivre les règlements <span>→</span></RouterLink
        >
      </div>
    </article>
  </div>

  <section class="content-panel transactions-panel">
    <header class="panel-heading">
      <div>
        <h2>Activité récente</h2>
        <p>Les dernières opérations enregistrées dans votre boutique.</p>
      </div>
      <RouterLink class="text-link" to="/transactions">Tout voir <span>→</span></RouterLink>
    </header>
    <div v-if="snapshot?.recent_transactions.length" class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>RÉFÉRENCE</th>
            <th>OPÉRATION</th>
            <th>CLIENT / TIERS</th>
            <th>DATE</th>
            <th class="align-right">MONTANT</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="item in snapshot.recent_transactions" :key="item.id">
            <td class="reference-cell">{{ item.reference }}</td>
            <td>
              <span class="type-pill">{{ transactionLabel[item.type] || item.type }}</span>
            </td>
            <td>{{ item.counterparty_name || 'Client comptoir' }}</td>
            <td class="muted-cell">{{ dateLabel(item.occurred_at) }}</td>
            <td class="align-right amount-cell">
              {{ transactionAmountLabel(item) }}
            </td>
            <td>
              <RouterLink
                class="row-more"
                :to="{ name: 'transactions', query: { type: item.type } }"
                :aria-label="`Ouvrir ${item.reference}`"
                >···</RouterLink
              >
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <div v-else class="empty-state">
      <span class="empty-icon">↗</span><strong>Aucune transaction pour le moment</strong>
      <p>Vos ventes et achats apparaîtront ici dès qu’ils seront enregistrés.</p>
      <RouterLink class="secondary-button" to="/transactions"
        >Consulter l’historique <span>→</span></RouterLink
      >
    </div>
  </section>

  <section class="quick-actions">
    <div>
      <p class="eyebrow">ACCÈS RAPIDE</p>
      <h2>Qu’allez-vous faire ?</h2>
    </div>
    <div class="quick-grid">
      <RouterLink class="quick-card" :to="{ name: 'retail-sale-create' }"
        ><span class="quick-symbol quick-sale">↗</span
        ><span
          ><strong>Nouvelle vente au détail</strong
          ><small>Choisir un appareil par IMEI</small></span
        ><span class="quick-arrow">→</span></RouterLink
      ><RouterLink class="quick-card" to="/stock"
        ><span class="quick-symbol quick-stock">＋</span
        ><span><strong>Consulter l’inventaire</strong><small>Appareils et IMEI</small></span
        ><span class="quick-arrow">→</span></RouterLink
      ><RouterLink class="quick-card" to="/clients"
        ><span class="quick-symbol quick-customer">♙</span
        ><span><strong>Nouveau client</strong><small>Particulier ou revendeur</small></span
        ><span class="quick-arrow">→</span></RouterLink
      ><RouterLink class="quick-card" to="/transactions"
        ><span class="quick-symbol quick-sale">≡</span
        ><span><strong>Historique</strong><small>Achats, ventes et échanges</small></span
        ><span class="quick-arrow">→</span></RouterLink
      >
    </div>
  </section>
</template>
