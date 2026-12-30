<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { errorMessage } from '@/lib/api'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()
const router = useRouter()
const route = useRoute()
const email = ref('')
const password = ref('')
const loading = ref(false)
const error = ref('')

async function submit() {
  loading.value = true
  error.value = ''
  try {
    await auth.login(email.value.trim(), password.value)
    await router.replace(typeof route.query.next === 'string' ? route.query.next : '/')
  } catch (cause) {
    error.value = errorMessage(cause, 'Vérifiez votre connexion et vos identifiants.')
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="login-card">
    <RouterLink class="brand login-brand" to="/connexion"
      ><span class="brand-mark">S</span
      ><span><strong>SamaPhone</strong><small>PRO</small></span></RouterLink
    >
    <div class="login-intro">
      <span class="eyebrow">VOTRE BOUTIQUE, EN UN COUP D’ŒIL</span>
      <h1>Ravi de vous<br />revoir.</h1>
      <p>Connectez-vous à votre espace professionnel SamaPhone.</p>
    </div>
    <form class="login-form" @submit.prevent="submit">
      <label for="email">Adresse e-mail</label>
      <input
        id="email"
        v-model="email"
        type="email"
        autocomplete="username"
        placeholder="vous@exemple.sn"
        required
        :disabled="loading"
      />
      <label for="password">Mot de passe</label>
      <input
        id="password"
        v-model="password"
        type="password"
        autocomplete="current-password"
        placeholder="Votre mot de passe"
        required
        :disabled="loading"
      />
      <div v-if="error" class="form-error" role="alert">{{ error }}</div>
      <button class="primary-button login-submit" type="submit" :disabled="loading">
        {{ loading ? 'Connexion…' : 'Se connecter' }} <span>→</span>
      </button>
    </form>
    <p class="login-footnote">
      En vous connectant, vous acceptez nos <a href="#conditions">conditions d’utilisation</a>.
    </p>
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
