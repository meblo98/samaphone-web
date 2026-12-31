<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { errorMessage } from '@/lib/api'
import { invitationTokenFromFragment } from '@/lib/invitations'
import { useAuthStore } from '@/stores/auth'

function invitationTokenFromUrl() {
  const fragment = window.location.hash
  const token = invitationTokenFromFragment(fragment)
  if (fragment && token)
    window.history.replaceState(null, '', window.location.pathname + window.location.search)
  return token
}

const router = useRouter()
const auth = useAuthStore()
const token = ref(invitationTokenFromUrl())
const name = ref('')
const password = ref('')
const passwordConfirmation = ref('')
const loading = ref(false)
const error = ref('')
const invalidToken = computed(() => !token.value)

async function acceptInvitation() {
  error.value = ''
  if (password.value && name.value.trim().length < 2) {
    error.value = 'Saisissez votre nom pour créer le compte invité.'
    return
  }
  if (password.value !== passwordConfirmation.value) {
    error.value = 'Les deux mots de passe ne correspondent pas.'
    return
  }
  loading.value = true
  try {
    await auth.acceptInvitation(token.value, name.value, password.value, passwordConfirmation.value)
    await router.replace('/')
  } catch (cause) {
    error.value = errorMessage(cause, 'Impossible d’accepter cette invitation.')
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="login-card">
    <RouterLink class="brand login-brand" to="/connexion">
      <span class="brand-mark">S</span>
      <span><strong>SamaPhone</strong><small>PRO</small></span>
    </RouterLink>
    <div class="login-intro">
      <span class="eyebrow">ACCÈS BOUTIQUE</span>
      <h1>Rejoignez<br />l’équipe.</h1>
      <p>Acceptez l’invitation reçue par e-mail pour ouvrir votre espace collaborateur.</p>
    </div>
    <form v-if="!invalidToken" class="login-form" @submit.prevent="acceptInvitation">
      <label for="invited-name">Nom complet <small>(pour un nouveau compte)</small></label>
      <input
        id="invited-name"
        v-model="name"
        type="text"
        autocomplete="name"
        minlength="2"
        maxlength="160"
        :disabled="loading"
      />
      <label for="invited-password">Créer un mot de passe <small>(nouveau compte)</small></label>
      <input
        id="invited-password"
        v-model="password"
        type="password"
        autocomplete="new-password"
        minlength="12"
        pattern="(?=.*[A-Za-z])(?=.*[0-9]).{12,}"
        title="12 caractères minimum, avec au moins une lettre et un chiffre."
        :disabled="loading"
      />
      <label for="invited-password-confirmation">Confirmer le mot de passe</label>
      <input
        id="invited-password-confirmation"
        v-model="passwordConfirmation"
        type="password"
        autocomplete="new-password"
        :required="Boolean(password)"
        :disabled="loading"
      />
      <p class="form-hint">
        Si vous avez déjà un compte SamaPhone Pro, laissez les champs de création vides.
      </p>
      <div v-if="error" class="form-error" role="alert">{{ error }}</div>
      <button class="primary-button login-submit" type="submit" :disabled="loading">
        {{ loading ? 'Acceptation…' : 'Accepter l’invitation' }} <span>→</span>
      </button>
    </form>
    <div v-else class="form-error" role="alert">
      Ce lien ne contient pas de code d’invitation. Ouvrez à nouveau le lien reçu par e-mail.
    </div>
  </div>
  <aside class="login-aside">
    <div class="aside-orbit orbit-one"></div>
    <div class="aside-orbit orbit-two"></div>
    <div class="aside-content">
      <span class="aside-kicker"><i></i> PENSÉ POUR LES COMMERÇANTS</span>
      <h2>Tout votre commerce.<br /><em>À portée de main.</em></h2>
      <p>Stock, ventes et paiements réunis dans un espace simple, conçu pour votre quotidien.</p>
      <div class="aside-foot">
        <span>Fait au Sénégal</span><span>·</span><span>FCFA · Africa/Dakar</span>
      </div>
    </div>
    <div class="aside-pattern">S</div>
  </aside>
</template>
