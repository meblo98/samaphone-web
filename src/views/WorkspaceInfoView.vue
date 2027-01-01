<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { api, errorMessage } from '@/lib/api'
import { useWorkspaceStore } from '@/stores/workspace'

type PaymentMethod = 'cash' | 'wave' | 'orange_money' | 'bank_transfer' | 'other'

interface ShopSettings {
  id: string
  name: string
  logo_url: string | null
  address: string | null
  contact_phone: string | null
  whatsapp: string | null
  email: string | null
  ninea: string | null
  rccm: string | null
  invoice_prefix: string
  default_warranty_months: number
  payment_methods: PaymentMethod[]
  receipt_footer: string | null
  receipt_show_contact: boolean
  updated_at: string | null
}

const route = useRoute()
const workspace = useWorkspaceStore()
const section = computed(() => String(route.meta.section || 'settings'))
const isTeam = computed(() => section.value === 'team')
const settingsLoading = ref(false)
const settingsLoaded = ref(false)
const saving = ref(false)
const logoSaving = ref(false)
const error = ref('')
const success = ref('')
const logoUrl = ref<string | null>(null)
const logoPreview = ref('')
const selectedLogo = ref<File | null>(null)
const logoInput = ref<HTMLInputElement | null>(null)
let logoObjectUrl = ''
let settingsRequest = 0

const form = reactive({
  name: '',
  address: '',
  contact_phone: '',
  whatsapp: '',
  email: '',
  ninea: '',
  rccm: '',
  invoice_prefix: 'SMP',
  default_warranty_months: 0,
  payment_methods: ['cash'] as PaymentMethod[],
  receipt_footer: '',
  receipt_show_contact: true,
})

const paymentOptions: { value: PaymentMethod; label: string }[] = [
  { value: 'cash', label: 'Espèces' },
  { value: 'wave', label: 'Wave' },
  { value: 'orange_money', label: 'Orange Money' },
  { value: 'bank_transfer', label: 'Virement bancaire' },
  { value: 'other', label: 'Autre' },
]

function revokeLogoObjectUrl() {
  if (logoObjectUrl) URL.revokeObjectURL(logoObjectUrl)
  logoObjectUrl = ''
}

function clearLogoPreview() {
  revokeLogoObjectUrl()
  logoPreview.value = ''
}

async function showSavedLogo(shopId: string, url: string | null, requestId: number) {
  logoUrl.value = url
  selectedLogo.value = null
  if (logoInput.value) logoInput.value.value = ''
  clearLogoPreview()
  if (!url) return

  try {
    const { data } = await api.get<Blob>(`/shops/${shopId}/settings/logo`, {
      responseType: 'blob',
    })
    if (requestId !== settingsRequest) return
    logoObjectUrl = URL.createObjectURL(data)
    logoPreview.value = logoObjectUrl
  } catch {
    if (requestId === settingsRequest)
      error.value = 'Le logo de la boutique n’a pas pu être chargé.'
  }
}

function applySettings(settings: ShopSettings) {
  form.name = settings.name
  form.address = settings.address ?? ''
  form.contact_phone = settings.contact_phone ?? ''
  form.whatsapp = settings.whatsapp ?? ''
  form.email = settings.email ?? ''
  form.ninea = settings.ninea ?? ''
  form.rccm = settings.rccm ?? ''
  form.invoice_prefix = settings.invoice_prefix
  form.default_warranty_months = settings.default_warranty_months
  form.payment_methods = [...settings.payment_methods]
  form.receipt_footer = settings.receipt_footer ?? ''
  form.receipt_show_contact = settings.receipt_show_contact

  const shop = workspace.shops.find((item) => item.id === settings.id)
  if (shop) {
    shop.name = settings.name
    shop.address = settings.address
  }
}

async function loadSettings(shopId: string) {
  const requestId = ++settingsRequest
  settingsLoading.value = true
  settingsLoaded.value = false
  error.value = ''
  success.value = ''
  selectedLogo.value = null
  clearLogoPreview()
  try {
    const { data } = await api.get<{ data: ShopSettings }>(`/shops/${shopId}/settings`)
    if (requestId !== settingsRequest) return
    applySettings(data.data)
    settingsLoaded.value = true
    await showSavedLogo(data.data.id, data.data.logo_url, requestId)
  } catch (loadError) {
    if (requestId === settingsRequest)
      error.value = errorMessage(loadError, 'Impossible de charger les paramètres de la boutique.')
  } finally {
    if (requestId === settingsRequest) settingsLoading.value = false
  }
}

watch(
  () => workspace.activeShop?.id,
  (shopId) => {
    if (shopId) void loadSettings(shopId)
    else {
      settingsRequest += 1
      settingsLoading.value = false
      settingsLoaded.value = false
      clearLogoPreview()
    }
  },
  { immediate: true },
)

async function saveSettings() {
  const shopId = workspace.activeShop?.id
  if (!shopId) return
  const requestId = settingsRequest
  saving.value = true
  error.value = ''
  success.value = ''
  try {
    const { data } = await api.patch<{ data: ShopSettings }>(`/shops/${shopId}/settings`, {
      name: form.name.trim(),
      address: form.address.trim() || null,
      contact_phone: form.contact_phone.trim() || null,
      whatsapp: form.whatsapp.trim() || null,
      email: form.email.trim() || null,
      ninea: form.ninea.trim() || null,
      rccm: form.rccm.trim() || null,
      invoice_prefix: form.invoice_prefix.trim().toUpperCase(),
      default_warranty_months: Number(form.default_warranty_months),
      payment_methods: form.payment_methods,
      receipt_footer: form.receipt_footer.trim() || null,
      receipt_show_contact: form.receipt_show_contact,
    })
    if (workspace.activeShop?.id === shopId && requestId === settingsRequest) {
      applySettings(data.data)
      success.value = 'Les paramètres de la boutique ont été enregistrés.'
    }
  } catch (saveError) {
    if (workspace.activeShop?.id === shopId && requestId === settingsRequest)
      error.value = errorMessage(saveError, 'Impossible d’enregistrer les paramètres.')
  } finally {
    saving.value = false
  }
}

function chooseLogo(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0] ?? null
  error.value = ''
  success.value = ''
  if (!file) return
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    error.value = 'Choisissez une image JPEG, PNG ou WebP.'
    input.value = ''
    return
  }
  if (file.size > 2 * 1024 * 1024) {
    error.value = 'Le logo doit peser 2 Mo maximum.'
    input.value = ''
    return
  }
  revokeLogoObjectUrl()
  selectedLogo.value = file
  logoObjectUrl = URL.createObjectURL(file)
  logoPreview.value = logoObjectUrl
}

async function uploadLogo() {
  const shopId = workspace.activeShop?.id
  if (!shopId || !selectedLogo.value) return
  const requestId = settingsRequest
  logoSaving.value = true
  error.value = ''
  success.value = ''
  try {
    const body = new FormData()
    body.append('logo', selectedLogo.value)
    const { data } = await api.post<{ data: ShopSettings }>(`/shops/${shopId}/settings/logo`, body)
    if (workspace.activeShop?.id === shopId && requestId === settingsRequest) {
      applySettings(data.data)
      await showSavedLogo(data.data.id, data.data.logo_url, requestId)
      success.value = 'Le logo de la boutique a été mis à jour.'
    }
  } catch (uploadError) {
    if (workspace.activeShop?.id === shopId && requestId === settingsRequest)
      error.value = errorMessage(uploadError, 'Impossible d’enregistrer le logo.')
  } finally {
    logoSaving.value = false
  }
}

async function removeLogo() {
  const shopId = workspace.activeShop?.id
  if (!shopId || !logoUrl.value || !window.confirm('Supprimer le logo de cette boutique ?')) return
  const requestId = settingsRequest
  logoSaving.value = true
  error.value = ''
  success.value = ''
  try {
    const { data } = await api.delete<{ data: ShopSettings }>(`/shops/${shopId}/settings/logo`)
    if (workspace.activeShop?.id === shopId && requestId === settingsRequest) {
      applySettings(data.data)
      await showSavedLogo(data.data.id, data.data.logo_url, requestId)
      success.value = 'Le logo de la boutique a été supprimé.'
    }
  } catch (removeError) {
    if (workspace.activeShop?.id === shopId && requestId === settingsRequest)
      error.value = errorMessage(removeError, 'Impossible de supprimer le logo.')
  } finally {
    logoSaving.value = false
  }
}

onBeforeUnmount(clearLogoPreview)
</script>

<template>
  <div class="page-heading">
    <div>
      <p class="eyebrow">BOUTIQUE ACTIVE</p>
      <h1>{{ isTeam ? 'Équipe' : 'Paramètres' }}</h1>
      <p class="page-subtitle">
        {{
          isTeam
            ? 'Accès et collaborateurs de votre espace.'
            : 'Coordonnées, reçus et logo de la boutique.'
        }}
      </p>
    </div>
  </div>

  <div v-if="!workspace.activeShop" class="notice error-notice" role="status">
    <span>!</span>Sélectionnez une boutique active pour consulter ces informations.
  </div>

  <section v-if="isTeam" class="content-panel section-panel">
    <div class="section-illustration">♧</div>
    <h2>Gestion des collaborateurs</h2>
    <p>
      L’API actuelle ne propose pas encore de liste d’employés, d’invitations ou de modification de
      rôles. Les permissions des opérations restent vérifiées par Laravel.
    </p>
    <span class="section-state">Interface d’invitation en cours</span>
  </section>

  <template v-else-if="workspace.activeShop">
    <div v-if="error" class="notice error-notice" role="alert"><span>!</span>{{ error }}</div>
    <div v-if="success" class="notice success-notice" role="status">
      <span>✓</span>{{ success }}
    </div>
    <section v-if="settingsLoading" class="content-panel settings-loading" role="status">
      Chargement des paramètres de la boutique…
    </section>
    <form
      v-else-if="settingsLoaded"
      class="content-panel shop-settings-form"
      @submit.prevent="saveSettings"
    >
      <header class="panel-heading">
        <div>
          <h2>Informations de la boutique</h2>
          <p>Ces informations peuvent apparaître sur les reçus de vente.</p>
        </div>
      </header>

      <div class="shop-settings-grid">
        <label class="purchase-field">
          Nom de la boutique
          <input
            v-model="form.name"
            required
            minlength="2"
            maxlength="160"
            autocomplete="organization"
          />
        </label>
        <label class="purchase-field">
          Adresse
          <input v-model="form.address" maxlength="255" autocomplete="street-address" />
        </label>
        <label class="purchase-field">
          Téléphone
          <input v-model="form.contact_phone" maxlength="32" type="tel" autocomplete="tel" />
        </label>
        <label class="purchase-field">
          WhatsApp
          <input v-model="form.whatsapp" maxlength="32" type="tel" />
        </label>
        <label class="purchase-field">
          E-mail
          <input v-model="form.email" maxlength="254" type="email" autocomplete="email" />
        </label>
        <label class="purchase-field">
          NINEA
          <input v-model="form.ninea" maxlength="40" />
        </label>
        <label class="purchase-field">
          RCCM
          <input v-model="form.rccm" maxlength="40" />
        </label>
        <label class="purchase-field">
          Préfixe des reçus
          <input
            v-model="form.invoice_prefix"
            required
            minlength="1"
            maxlength="16"
            pattern="[A-Za-z0-9-]+"
          />
        </label>
        <label class="purchase-field">
          Garantie par défaut (mois)
          <input v-model.number="form.default_warranty_months" type="number" min="0" max="36" />
        </label>
      </div>

      <fieldset class="settings-payment-methods">
        <legend>Moyens de paiement acceptés</legend>
        <div class="settings-payment-options">
          <label v-for="option in paymentOptions" :key="option.value">
            <input
              v-model="form.payment_methods"
              type="checkbox"
              :value="option.value"
              :disabled="
                form.payment_methods.length === 1 && form.payment_methods.includes(option.value)
              "
            />
            {{ option.label }}
          </label>
        </div>
        <small>Gardez au moins un moyen de paiement sélectionné.</small>
      </fieldset>

      <label class="purchase-field">
        Texte de bas de reçu
        <textarea v-model="form.receipt_footer" maxlength="500" rows="3" />
      </label>
      <label class="settings-contact-toggle">
        <input v-model="form.receipt_show_contact" type="checkbox" />
        Afficher les coordonnées de la boutique sur les reçus
      </label>

      <div class="settings-logo-block">
        <div>
          <h3>Logo</h3>
          <p>Image JPEG, PNG ou WebP, jusqu’à 2 Mo.</p>
        </div>
        <div class="settings-logo-controls">
          <img
            v-if="logoPreview"
            class="settings-logo-preview"
            :src="logoPreview"
            alt="Aperçu du logo de la boutique"
          />
          <span v-else class="settings-logo-empty">Aucun logo</span>
          <input
            ref="logoInput"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            @change="chooseLogo"
          />
          <div class="settings-logo-actions">
            <button
              class="secondary-button"
              type="button"
              :disabled="!selectedLogo || logoSaving"
              @click="uploadLogo"
            >
              {{ logoSaving ? 'Enregistrement…' : 'Enregistrer le logo' }}
            </button>
            <button
              v-if="logoUrl"
              class="text-button danger-text-button"
              type="button"
              :disabled="logoSaving"
              @click="removeLogo"
            >
              Supprimer le logo
            </button>
          </div>
        </div>
      </div>

      <footer class="settings-form-footer">
        <span
          >Le logo est privé et accessible uniquement aux membres autorisés de la boutique.</span
        >
        <button class="primary-button" type="submit" :disabled="saving || logoSaving">
          {{ saving ? 'Enregistrement…' : 'Enregistrer les paramètres' }}
        </button>
      </footer>
    </form>
  </template>
</template>
