<script setup lang="ts">
import { reactive, ref, watch } from 'vue'
import { api, errorMessage } from '@/lib/api'
import { useWorkspaceStore } from '@/stores/workspace'

interface Supplier {
  id: string
  name: string
  contact_name: string | null
  phone: string | null
  email: string | null
  address: string | null
  is_active: boolean
}

interface Collection<T> {
  data: T[]
}

const workspace = useWorkspaceStore()
const suppliers = ref<Supplier[]>([])
const query = ref('')
const loading = ref(false)
const saving = ref(false)
const showCreate = ref(false)
const error = ref('')
const success = ref('')
const supplierForm = reactive({ name: '', contactName: '', phone: '', email: '', address: '' })

async function loadSuppliers() {
  const shopId = workspace.shopId
  if (!shopId) {
    suppliers.value = []
    return
  }
  loading.value = true
  error.value = ''
  try {
    const { data } = await api.get<Collection<Supplier>>(`/shops/${shopId}/suppliers`, {
      params: { q: query.value.trim() || undefined, per_page: 100 },
    })
    suppliers.value = data.data
  } catch (cause) {
    error.value = errorMessage(cause, 'Impossible de charger les fournisseurs.')
  } finally {
    loading.value = false
  }
}

async function createSupplier() {
  const shopId = workspace.shopId
  if (!shopId) return
  saving.value = true
  error.value = ''
  success.value = ''
  try {
    await api.post(`/shops/${shopId}/suppliers`, {
      name: supplierForm.name.trim(),
      contact_name: supplierForm.contactName.trim() || null,
      phone: supplierForm.phone.trim() || null,
      email: supplierForm.email.trim() || null,
      address: supplierForm.address.trim() || null,
    })
    Object.assign(supplierForm, { name: '', contactName: '', phone: '', email: '', address: '' })
    showCreate.value = false
    success.value = 'Le fournisseur a été créé.'
    await loadSuppliers()
  } catch (cause) {
    error.value = errorMessage(cause, 'Impossible de créer ce fournisseur.')
  } finally {
    saving.value = false
  }
}

watch(() => workspace.shopId, loadSuppliers, { immediate: true })
</script>

<template>
  <div class="page-heading">
    <div>
      <p class="eyebrow">RÉSEAU FOURNISSEURS</p>
      <h1>Fournisseurs</h1>
      <p class="page-subtitle">
        Gérez les contacts des fournisseurs partagés dans l’entreprise active.
      </p>
    </div>
    <button class="primary-button" type="button" @click="showCreate = !showCreate">
      {{ showCreate ? 'Fermer' : '+ Nouveau fournisseur' }}
    </button>
  </div>

  <div v-if="!workspace.activeShop" class="notice error-notice" role="status">
    <span>!</span>Sélectionnez une boutique active pour consulter ces données.
  </div>
  <div v-if="error" class="notice error-notice" role="alert"><span>!</span>{{ error }}</div>
  <div v-if="success" class="notice success-notice" role="status"><span>✓</span>{{ success }}</div>

  <form v-if="showCreate" class="content-panel customer-form" @submit.prevent="createSupplier">
    <h2>Nouveau fournisseur</h2>
    <div class="customer-form-grid">
      <label>
        Nom ou raison sociale
        <input
          v-model="supplierForm.name"
          minlength="2"
          maxlength="160"
          autocomplete="organization"
          required
        />
      </label>
      <label>
        Personne à contacter
        <input v-model="supplierForm.contactName" maxlength="120" autocomplete="name" />
      </label>
      <label>
        Téléphone
        <input v-model="supplierForm.phone" type="tel" maxlength="32" autocomplete="tel" />
      </label>
      <label>
        E-mail
        <input v-model="supplierForm.email" type="email" maxlength="254" autocomplete="email" />
      </label>
      <label>
        Adresse <small>(facultatif)</small>
        <input v-model="supplierForm.address" maxlength="255" autocomplete="street-address" />
      </label>
    </div>
    <button class="primary-button" type="submit" :disabled="saving">
      {{ saving ? 'Enregistrement…' : 'Enregistrer le fournisseur' }}
    </button>
  </form>

  <section class="content-panel">
    <div class="inventory-toolbar">
      <div class="search-box">
        <span aria-hidden="true">⌕</span>
        <input
          v-model="query"
          aria-label="Rechercher un fournisseur"
          placeholder="Nom, contact, téléphone ou e-mail"
          @keydown.enter.prevent="loadSuppliers"
        />
        <button type="button" @click="loadSuppliers">Rechercher</button>
      </div>
    </div>
    <div v-if="loading" class="loading-line"><i></i> Chargement des fournisseurs…</div>
    <div v-else-if="suppliers.length" class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>FOURNISSEUR</th>
            <th>CONTACT</th>
            <th>TÉLÉPHONE</th>
            <th>E-MAIL</th>
            <th>STATUT</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="supplier in suppliers" :key="supplier.id">
            <td class="reference-cell">{{ supplier.name }}</td>
            <td>{{ supplier.contact_name || '—' }}</td>
            <td>{{ supplier.phone || '—' }}</td>
            <td>{{ supplier.email || '—' }}</td>
            <td>
              <span
                class="status-badge"
                :class="supplier.is_active ? 'status-in_stock' : 'status-removed'"
                >{{ supplier.is_active ? 'Actif' : 'Inactif' }}</span
              >
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <div v-else-if="!loading" class="empty-state">
      <span class="empty-icon">♙</span><strong>Aucun fournisseur</strong>
      <p>Ajoutez un contact pour le sélectionner lors de vos prochains achats.</p>
      <button class="secondary-button" type="button" @click="showCreate = true">
        Ajouter un fournisseur <span>→</span>
      </button>
    </div>
  </section>
</template>
