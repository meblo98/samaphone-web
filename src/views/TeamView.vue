<script setup lang="ts">
import { reactive, ref, watch } from 'vue'
import { api, errorMessage } from '@/lib/api'
import { useWorkspaceStore } from '@/stores/workspace'

interface InvitationShop {
  id: string
  name: string
}

interface Invitation {
  id: string
  email: string
  role: string
  status: 'pending' | 'accepted' | 'revoked' | 'expired'
  shops: InvitationShop[]
  expires_at: string
  sent_at: string | null
  accepted_at: string | null
  revoked_at: string | null
}

const workspace = useWorkspaceStore()
const invitations = ref<Invitation[]>([])
const loading = ref(false)
const saving = ref(false)
const actionId = ref<string | null>(null)
const showCreate = ref(false)
const error = ref('')
const success = ref('')
let requestId = 0

const roles = [
  { value: 'manager', label: 'Gestionnaire' },
  { value: 'seller', label: 'Vendeur' },
  { value: 'cashier', label: 'Caissier' },
  { value: 'inventory-manager', label: 'Responsable du stock' },
]

const form = reactive({
  email: '',
  role: 'seller',
  shopIds: [] as string[],
})

function roleLabel(role: string) {
  return roles.find((option) => option.value === role)?.label ?? role
}

function statusLabel(status: Invitation['status']) {
  return {
    pending: 'En attente',
    accepted: 'Acceptée',
    revoked: 'Révoquée',
    expired: 'Expirée',
  }[status]
}

function dateLabel(value: string | null) {
  if (!value) return '—'
  return new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Africa/Dakar',
  }).format(new Date(value))
}

async function loadInvitations() {
  const shopId = workspace.shopId
  const currentRequestId = ++requestId
  if (!shopId) {
    invitations.value = []
    loading.value = false
    return
  }
  loading.value = true
  error.value = ''
  try {
    const { data } = await api.get<{ data: Invitation[] }>(
      `/shops/${shopId}/employee-invitations`,
      { params: { per_page: 100 } },
    )
    if (currentRequestId === requestId) invitations.value = data.data
  } catch (cause) {
    if (currentRequestId === requestId)
      error.value = errorMessage(cause, 'Impossible de charger les invitations.')
  } finally {
    if (currentRequestId === requestId) loading.value = false
  }
}

watch(
  () => workspace.shopId,
  (shopId) => {
    form.shopIds = shopId ? [shopId] : []
    success.value = ''
    void loadInvitations()
  },
  { immediate: true },
)

async function createInvitation() {
  const shopId = workspace.shopId
  if (!shopId) return
  saving.value = true
  error.value = ''
  success.value = ''
  try {
    await api.post(`/shops/${shopId}/employee-invitations`, {
      email: form.email.trim().toLowerCase(),
      role: form.role,
      shop_ids: form.shopIds,
    })
    form.email = ''
    form.role = 'seller'
    form.shopIds = [shopId]
    showCreate.value = false
    success.value = 'L’invitation a été envoyée par e-mail.'
    await loadInvitations()
  } catch (cause) {
    error.value = errorMessage(cause, 'Impossible de créer l’invitation.')
  } finally {
    saving.value = false
  }
}

async function resendInvitation(invitation: Invitation) {
  const shopId = workspace.shopId
  if (!shopId || !window.confirm(`Renvoyer l’invitation à ${invitation.email} ?`)) return
  actionId.value = invitation.id
  error.value = ''
  success.value = ''
  try {
    await api.post(`/shops/${shopId}/employee-invitations/${invitation.id}/resend`)
    success.value = `Une nouvelle invitation a été envoyée à ${invitation.email}.`
    await loadInvitations()
  } catch (cause) {
    error.value = errorMessage(cause, 'Impossible de renvoyer cette invitation.')
  } finally {
    actionId.value = null
  }
}

async function revokeInvitation(invitation: Invitation) {
  const shopId = workspace.shopId
  if (!shopId || !window.confirm(`Révoquer l’invitation de ${invitation.email} ?`)) return
  actionId.value = invitation.id
  error.value = ''
  success.value = ''
  try {
    await api.delete(`/shops/${shopId}/employee-invitations/${invitation.id}`)
    success.value = `L’invitation de ${invitation.email} a été révoquée.`
    await loadInvitations()
  } catch (cause) {
    error.value = errorMessage(cause, 'Impossible de révoquer cette invitation.')
  } finally {
    actionId.value = null
  }
}
</script>

<template>
  <div class="page-heading">
    <div>
      <p class="eyebrow">BOUTIQUE ACTIVE</p>
      <h1>Équipe</h1>
      <p class="page-subtitle">Invitez des collaborateurs et suivez leurs accès aux boutiques.</p>
    </div>
    <button
      class="primary-button"
      type="button"
      :disabled="!workspace.activeShop"
      @click="showCreate = !showCreate"
    >
      {{ showCreate ? 'Fermer' : '+ Inviter un collaborateur' }}
    </button>
  </div>

  <div v-if="!workspace.activeShop" class="notice error-notice" role="status">
    <span>!</span>Sélectionnez une boutique active pour consulter les invitations.
  </div>
  <div v-if="error" class="notice error-notice" role="alert"><span>!</span>{{ error }}</div>
  <div v-if="success" class="notice success-notice" role="status"><span>✓</span>{{ success }}</div>

  <form
    v-if="showCreate && workspace.activeShop"
    class="content-panel customer-form"
    @submit.prevent="createInvitation"
  >
    <div class="purchase-section-heading">
      <div>
        <h2>Nouvelle invitation</h2>
        <p>Le lien envoyé expire après sept jours.</p>
      </div>
    </div>
    <div class="purchase-field-grid">
      <label class="purchase-field">
        <span>Adresse e-mail</span>
        <input v-model="form.email" type="email" autocomplete="email" maxlength="254" required />
      </label>
      <label class="purchase-field">
        <span>Rôle boutique</span>
        <select v-model="form.role">
          <option v-for="role in roles" :key="role.value" :value="role.value">
            {{ role.label }}
          </option>
        </select>
      </label>
    </div>
    <fieldset class="team-shop-options">
      <legend>Boutiques concernées</legend>
      <label v-for="shop in workspace.shops" :key="shop.id">
        <input v-model="form.shopIds" type="checkbox" :value="shop.id" />
        {{ shop.name }}
      </label>
      <small>Le serveur vérifie que vous êtes membre de chaque boutique sélectionnée.</small>
    </fieldset>
    <button class="primary-button" type="submit" :disabled="saving || !form.shopIds.length">
      {{ saving ? 'Envoi…' : 'Envoyer l’invitation' }}
    </button>
  </form>

  <section class="content-panel team-invitations-panel">
    <header class="panel-heading">
      <div>
        <h2>Invitations</h2>
        <p>{{ workspace.activeShop?.name || 'Boutique active' }}</p>
      </div>
    </header>
    <div v-if="loading" class="loading-line"><i></i> Chargement des invitations…</div>
    <div v-else-if="invitations.length" class="team-invitation-list">
      <article v-for="invitation in invitations" :key="invitation.id" class="team-invitation-card">
        <div class="team-invitation-copy">
          <strong>{{ invitation.email }}</strong>
          <span>{{ roleLabel(invitation.role) }} · {{ statusLabel(invitation.status) }}</span>
          <small>Boutiques : {{ invitation.shops.map((shop) => shop.name).join(', ') }}</small>
          <small>Expire le {{ dateLabel(invitation.expires_at) }}</small>
        </div>
        <div class="team-invitation-actions">
          <button
            v-if="invitation.status === 'pending' || invitation.status === 'expired'"
            class="secondary-button"
            type="button"
            :disabled="actionId === invitation.id"
            @click="resendInvitation(invitation)"
          >
            {{ actionId === invitation.id ? 'Envoi…' : 'Renvoyer' }}
          </button>
          <button
            v-if="invitation.status === 'pending' || invitation.status === 'expired'"
            class="text-button danger-text-button"
            type="button"
            :disabled="actionId === invitation.id"
            @click="revokeInvitation(invitation)"
          >
            Révoquer
          </button>
        </div>
      </article>
    </div>
    <div v-else-if="!loading" class="empty-state">
      <span class="empty-icon">♧</span>
      <strong>Aucune invitation pour cette boutique</strong>
      <p>Invitez un collaborateur pour lui attribuer un rôle de boutique.</p>
    </div>
  </section>
</template>
