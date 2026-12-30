<script setup lang="ts">
import { ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { api, errorMessage } from '@/lib/api'
import { useWorkspaceStore } from '@/stores/workspace'

interface Device {
  id: string
  condition: string
  status: string
  created_at: string
  product_variant: {
    name: string
    storage_gb: number | null
    color: string | null
    product_model: { name: string; brand: { name: string } }
  }
  imeis: Array<{ type: string; value: string; released_at: string | null }>
}
interface DeviceResponse {
  data: Device[]
  meta?: { current_page: number; last_page: number; total: number }
}
const devices = ref<Device[]>([])
const query = ref('')
const status = ref('')
const loading = ref(false)
const error = ref('')
const total = ref(0)
const page = ref(1)
const lastPage = ref(1)
const workspace = useWorkspaceStore()
const statusLabel: Record<string, string> = {
  in_stock: 'En stock',
  inspection: 'En inspection',
  reserved: 'Réservé',
  sold: 'Vendu',
  returned: 'Retourné',
  removed: 'Retiré',
}
const conditionLabel: Record<string, string> = {
  excellent: 'Excellent état',
  good: 'Bon état',
  fair: 'État correct',
  damaged: 'Endommagé',
}
const dateLabel = (value: string) =>
  new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Africa/Dakar',
  }).format(new Date(value))

async function search(nextPage = 1) {
  const shopId = workspace.shopId
  if (!shopId) {
    devices.value = []
    total.value = 0
    return
  }
  loading.value = true
  error.value = ''
  try {
    const searchTerm = query.value.trim()
    const params: Record<string, string | number> = { per_page: 20, page: nextPage }
    if (searchTerm) params[/^\d{15}$/.test(searchTerm) ? 'imei' : 'q'] = searchTerm
    if (status.value) params.status = status.value
    const { data } = await api.get<DeviceResponse>(`/shops/${shopId}/devices`, { params })
    devices.value = data.data
    total.value = data.meta?.total ?? data.data.length
    page.value = data.meta?.current_page ?? nextPage
    lastPage.value = data.meta?.last_page ?? 1
  } catch (cause) {
    error.value = errorMessage(cause, 'Impossible de charger l’inventaire.')
  } finally {
    loading.value = false
  }
}

watch(
  () => workspace.shopId,
  () => search(1),
  { immediate: true },
)
</script>

<template>
  <div class="page-heading inventory-heading">
    <div>
      <p class="eyebrow">VOTRE CATALOGUE PHYSIQUE</p>
      <h1>
        Stock <span class="heading-count">{{ total }}</span>
      </h1>
      <p class="page-subtitle">Chaque appareil suivi individuellement grâce à son IMEI.</p>
    </div>
    <RouterLink class="primary-button" :to="{ name: 'transactions', query: { type: 'purchase' } }">
      Voir les achats <span class="plus">→</span>
    </RouterLink>
  </div>
  <section class="content-panel inventory-panel">
    <div v-if="!workspace.activeShop" class="notice error-notice" role="status">
      <span>!</span>Sélectionnez une boutique active pour consulter son inventaire.
    </div>
    <div class="inventory-toolbar">
      <form class="search-box" @submit.prevent="search(1)">
        <span>⌕</span
        ><input
          v-model="query"
          placeholder="Rechercher modèle ou IMEI"
          aria-label="Rechercher modèle ou IMEI"
        /><button type="submit">Rechercher</button>
      </form>
      <label class="filter-select"
        ><span>Statut</span
        ><select v-model="status" @change="search(1)">
          <option value="">Tous les statuts</option>
          <option value="in_stock">En stock</option>
          <option value="inspection">En inspection</option>
          <option value="reserved">Réservé</option>
          <option value="sold">Vendu</option>
          <option value="returned">Retourné</option>
          <option value="removed">Retiré</option></select
        ><span class="select-chevron">⌄</span></label
      >
    </div>
    <div v-if="error" class="notice error-notice" role="alert"><span>!</span>{{ error }}</div>
    <div v-if="loading" class="loading-line"><i></i> Mise à jour de l’inventaire…</div>
    <div v-else-if="devices.length" class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>APPAREIL</th>
            <th>IMEI</th>
            <th>ÉTAT</th>
            <th>STATUT</th>
            <th>AJOUTÉ</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="device in devices" :key="device.id">
            <td>
              <div class="device-cell">
                <span class="device-thumb">▯</span
                ><span
                  ><strong
                    >{{ device.product_variant.product_model.brand.name }}
                    {{ device.product_variant.product_model.name }}</strong
                  ><small>{{
                    [
                      device.product_variant.name,
                      device.product_variant.color,
                      device.product_variant.storage_gb
                        ? `${device.product_variant.storage_gb} Go`
                        : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')
                  }}</small></span
                >
              </div>
            </td>
            <td class="imei-cell">
              {{
                device.imeis
                  .filter((identifier) => identifier.type === 'imei' && !identifier.released_at)
                  .map((identifier) => identifier.value)
                  .join(' · ') || '—'
              }}
            </td>
            <td>
              <span class="condition-dot"></span>
              {{ conditionLabel[device.condition] || device.condition }}
            </td>
            <td>
              <span class="status-badge" :class="`status-${device.status}`">{{
                statusLabel[device.status] || device.status
              }}</span>
            </td>
            <td class="muted-cell">{{ dateLabel(device.created_at) }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <div v-else class="empty-state">
      <span class="empty-icon">▦</span
      ><strong>{{ query || status ? 'Aucun appareil trouvé' : 'Votre stock est vide' }}</strong>
      <p>
        {{
          query || status
            ? 'Essayez un autre terme ou retirez les filtres.'
            : 'Enregistrez un téléphone pour commencer à suivre votre inventaire par IMEI.'
        }}
      </p>
      <RouterLink
        v-if="!query && !status"
        class="secondary-button"
        :to="{ name: 'transactions', query: { type: 'purchase' } }"
        >Voir les achats <span>→</span></RouterLink
      >
    </div>
    <footer class="table-footer">
      <span>{{ total }} appareil{{ total === 1 ? '' : 's' }}</span>
      <div>
        <button
          :disabled="page <= 1 || loading"
          aria-label="Page précédente"
          @click="search(page - 1)"
        >
          ←</button
        ><span class="page-number">{{ page }}</span
        ><button
          :disabled="page >= lastPage || loading"
          aria-label="Page suivante"
          @click="search(page + 1)"
        >
          →
        </button>
      </div>
    </footer>
  </section>
</template>
