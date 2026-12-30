<script setup lang="ts">
import { reactive, ref } from 'vue'
import { api, errorMessage } from '@/lib/api'
import { useAuthStore } from '@/stores/auth'
import { useWorkspaceStore, type Shop } from '@/stores/workspace'

const auth = useAuthStore()
const workspace = useWorkspaceStore()
const loading = ref(false)
const error = ref('')
const success = ref('')
const showCreate = ref(false)
const form = reactive({ name: '', address: '' })
const dateLabel = (value: string) =>
  new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Africa/Dakar',
  }).format(new Date(value))

async function createShop() {
  if (!workspace.tenantId) return
  loading.value = true
  error.value = ''
  success.value = ''
  try {
    const { data } = await api.post<{ data: Shop }>('/shops', {
      name: form.name.trim(),
      address: form.address.trim() || null,
      timezone: 'Africa/Dakar',
    })
    workspace.shops.push(data.data)
    workspace.selectShop(data.data.id)
    Object.assign(form, { name: '', address: '' })
    showCreate.value = false
    success.value = 'La boutique a été créée et sélectionnée.'
  } catch (cause) {
    error.value = errorMessage(cause, 'Impossible de créer cette boutique.')
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="page-heading">
    <div>
      <p class="eyebrow">ENTREPRISE ACTIVE</p>
      <h1>Boutiques</h1>
      <p class="page-subtitle">
        {{ auth.user?.tenants.find((tenant) => tenant.id === workspace.tenantId)?.name }}
      </p>
    </div>
    <button class="primary-button" type="button" @click="showCreate = !showCreate">
      {{ showCreate ? 'Fermer' : '+ Nouvelle boutique' }}
    </button>
  </div>

  <div v-if="error" class="notice error-notice" role="alert"><span>!</span>{{ error }}</div>
  <div v-if="success" class="notice success-notice" role="status"><span>✓</span>{{ success }}</div>

  <form v-if="showCreate" class="content-panel customer-form" @submit.prevent="createShop">
    <h2>Nouvelle boutique</h2>
    <div class="purchase-field-grid">
      <label class="purchase-field">
        <span>Nom de la boutique</span>
        <input v-model="form.name" minlength="2" maxlength="160" required />
      </label>
      <label class="purchase-field">
        <span>Adresse <small>(facultatif)</small></span>
        <input v-model="form.address" maxlength="255" autocomplete="street-address" />
      </label>
    </div>
    <p class="form-hint">Fuseau horaire métier : Africa/Dakar · Devise : XOF.</p>
    <button class="primary-button" type="submit" :disabled="loading || !workspace.tenantId">
      {{ loading ? 'Création…' : 'Créer la boutique' }}
    </button>
  </form>

  <section class="shop-list">
    <article v-for="shop in workspace.shops" :key="shop.id" class="shop-card">
      <div class="shop-avatar large-shop-avatar">{{ shop.name.slice(0, 1).toUpperCase() }}</div>
      <div class="shop-card-copy">
        <strong>{{ shop.name }}</strong>
        <small>{{ shop.address || 'Adresse non renseignée' }}</small>
        <small
          >{{ shop.currency }} · {{ shop.timezone }} · Ajoutée le
          {{ dateLabel(shop.created_at) }}</small
        >
      </div>
      <span v-if="shop.id === workspace.shopId" class="status-badge status-in_stock">Active</span>
      <button v-else class="secondary-button" type="button" @click="workspace.selectShop(shop.id)">
        Sélectionner
      </button>
    </article>
    <div v-if="!workspace.shops.length" class="empty-state">
      <span class="empty-icon">▣</span><strong>Aucune boutique disponible</strong>
      <p>Créez une boutique pour commencer à gérer votre stock.</p>
    </div>
  </section>
</template>
