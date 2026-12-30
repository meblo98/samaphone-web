<script setup lang="ts">
import { reactive, ref, watch } from 'vue'
import { api, errorMessage } from '@/lib/api'
import { useWorkspaceStore } from '@/stores/workspace'

interface Customer {
  id: string
  name: string
  type: 'individual' | 'reseller'
  phone: string | null
  email: string | null
  is_active: boolean
}

interface Collection<T> {
  data: T[]
}

const workspace = useWorkspaceStore()
const customers = ref<Customer[]>([])
const query = ref('')
const loading = ref(false)
const saving = ref(false)
const showCreate = ref(false)
const error = ref('')
const success = ref('')
const customerForm = reactive({
  name: '',
  type: 'individual' as Customer['type'],
  phone: '',
  email: '',
})

async function loadCustomers() {
  const shopId = workspace.shopId
  if (!shopId) {
    customers.value = []
    return
  }
  loading.value = true
  error.value = ''
  try {
    const { data } = await api.get<Collection<Customer>>(`/shops/${shopId}/customers`, {
      params: { q: query.value.trim() || undefined, per_page: 100 },
    })
    customers.value = data.data
  } catch (cause) {
    error.value = errorMessage(cause, 'Impossible de charger les clients.')
  } finally {
    loading.value = false
  }
}

async function createCustomer() {
  const shopId = workspace.shopId
  if (!shopId) return
  saving.value = true
  error.value = ''
  success.value = ''
  try {
    await api.post(`/shops/${shopId}/customers`, {
      name: customerForm.name.trim(),
      type: customerForm.type,
      phone: customerForm.phone.trim() || null,
      email: customerForm.email.trim() || null,
    })
    customerForm.name = ''
    customerForm.phone = ''
    customerForm.email = ''
    showCreate.value = false
    success.value = 'La fiche a été créée.'
    await loadCustomers()
  } catch (cause) {
    error.value = errorMessage(cause, 'Impossible de créer cette fiche.')
  } finally {
    saving.value = false
  }
}

watch(() => workspace.shopId, loadCustomers, { immediate: true })
</script>

<template>
  <div class="page-heading">
    <div>
      <p class="eyebrow">ESPACE BOUTIQUE</p>
      <h1>Clients & revendeurs</h1>
      <p class="page-subtitle">Retrouvez les contacts de l’entreprise active.</p>
    </div>
    <button class="primary-button" type="button" @click="showCreate = !showCreate">
      {{ showCreate ? 'Fermer' : '+ Nouveau client' }}
    </button>
  </div>

  <div v-if="!workspace.activeShop" class="notice error-notice" role="status">
    <span>!</span>Sélectionnez une boutique active pour consulter ces données.
  </div>
  <div v-if="error" class="notice error-notice" role="alert"><span>!</span>{{ error }}</div>
  <div v-if="success" class="notice success-notice" role="status"><span>✓</span>{{ success }}</div>

  <form v-if="showCreate" class="content-panel customer-form" @submit.prevent="createCustomer">
    <h2>Nouvelle fiche client</h2>
    <div class="customer-form-grid">
      <label
        >Nom<input
          v-model="customerForm.name"
          minlength="2"
          maxlength="160"
          required
          autocomplete="name"
      /></label>
      <label
        >Type<select v-model="customerForm.type">
          <option value="individual">Particulier</option>
          <option value="reseller">Revendeur</option>
        </select></label
      >
      <label
        >Téléphone<input v-model="customerForm.phone" type="tel" maxlength="32" autocomplete="tel"
      /></label>
      <label
        >E-mail<input
          v-model="customerForm.email"
          type="email"
          maxlength="254"
          autocomplete="email"
      /></label>
    </div>
    <button class="primary-button" type="submit" :disabled="saving">
      {{ saving ? 'Enregistrement…' : 'Enregistrer la fiche' }}
    </button>
  </form>

  <section class="content-panel">
    <div class="inventory-toolbar">
      <form class="search-box" @submit.prevent="loadCustomers">
        <span aria-hidden="true">⌕</span>
        <input
          v-model="query"
          placeholder="Nom, téléphone ou e-mail"
          aria-label="Rechercher un client"
        />
        <button type="submit">Rechercher</button>
      </form>
    </div>
    <div v-if="loading" class="loading-line"><i></i> Chargement des clients…</div>
    <div v-else-if="customers.length" class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>NOM</th>
            <th>TYPE</th>
            <th>TÉLÉPHONE</th>
            <th>E-MAIL</th>
            <th>STATUT</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="customer in customers" :key="customer.id">
            <td class="reference-cell">{{ customer.name }}</td>
            <td>{{ customer.type === 'reseller' ? 'Revendeur' : 'Particulier' }}</td>
            <td>{{ customer.phone || '—' }}</td>
            <td>{{ customer.email || '—' }}</td>
            <td>
              <span
                class="status-badge"
                :class="customer.is_active ? 'status-in_stock' : 'status-removed'"
                >{{ customer.is_active ? 'Actif' : 'Inactif' }}</span
              >
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <div v-else-if="!loading" class="empty-state">
      <span class="empty-icon">♙</span><strong>Aucune fiche client</strong>
      <p>Créez une fiche pour suivre les ventes et créances par client.</p>
      <button class="secondary-button" type="button" @click="showCreate = true">
        Ajouter un client <span>→</span>
      </button>
    </div>
  </section>
</template>
