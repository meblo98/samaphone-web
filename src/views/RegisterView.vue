<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { errorMessage } from '@/lib/api'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()
const router = useRouter()
const form = reactive({
  name: '',
  email: '',
  password: '',
  passwordConfirmation: '',
  tenantName: '',
  shopName: '',
  shopAddress: '',
})
const loading = ref(false)
const error = ref('')

async function submit() {
  error.value = ''
  if (form.password.length < 12 || !/[A-Za-z]/.test(form.password) || !/\d/.test(form.password)) {
    error.value =
      'Le mot de passe doit contenir au moins 12 caractères, avec des lettres et des chiffres.'
    return
  }
  if (form.password !== form.passwordConfirmation) {
    error.value = 'Les deux mots de passe ne correspondent pas.'
    return
  }

  loading.value = true
  try {
    await auth.register({
      name: form.name.trim(),
      email: form.email.trim().toLowerCase(),
      password: form.password,
      password_confirmation: form.passwordConfirmation,
      tenant_name: form.tenantName.trim(),
      shop_name: form.shopName.trim(),
      shop_address: form.shopAddress.trim() || null,
    })
    await router.replace('/')
  } catch (cause) {
    error.value = errorMessage(
      cause,
      'Impossible de créer votre espace. Vos saisies sont conservées.',
    )
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="login-card register-card">
    <RouterLink class="brand login-brand" to="/connexion">
      <span class="brand-mark">S</span><span><strong>SamaPhone</strong><small>PRO</small></span>
    </RouterLink>
    <div class="login-intro">
      <span class="eyebrow">COMMENCEZ À GÉRER VOTRE ACTIVITÉ</span>
      <h1>Votre espace<br />professionnel.</h1>
      <p>Créez votre entreprise et votre première boutique.</p>
    </div>
    <form class="login-form register-form" @submit.prevent="submit">
      <label for="register-name">Votre nom</label>
      <input
        id="register-name"
        v-model="form.name"
        autocomplete="name"
        maxlength="120"
        required
        :disabled="loading"
      />
      <label for="register-email">Adresse e-mail</label>
      <input
        id="register-email"
        v-model="form.email"
        type="email"
        autocomplete="email"
        maxlength="254"
        required
        :disabled="loading"
      />
      <label for="tenant-name">Nom de l’entreprise</label>
      <input
        id="tenant-name"
        v-model="form.tenantName"
        maxlength="160"
        required
        :disabled="loading"
      />
      <label for="shop-name">Nom de la première boutique</label>
      <input id="shop-name" v-model="form.shopName" maxlength="160" required :disabled="loading" />
      <label for="shop-address">Adresse de la boutique <small>(facultatif)</small></label>
      <input
        id="shop-address"
        v-model="form.shopAddress"
        autocomplete="street-address"
        maxlength="255"
        :disabled="loading"
      />
      <label for="register-password">Mot de passe</label>
      <input
        id="register-password"
        v-model="form.password"
        type="password"
        autocomplete="new-password"
        minlength="12"
        required
        :disabled="loading"
      />
      <label for="register-password-confirmation">Confirmer le mot de passe</label>
      <input
        id="register-password-confirmation"
        v-model="form.passwordConfirmation"
        type="password"
        autocomplete="new-password"
        minlength="12"
        required
        :disabled="loading"
      />
      <div v-if="error" class="form-error" role="alert">{{ error }}</div>
      <button class="primary-button login-submit" type="submit" :disabled="loading">
        {{ loading ? 'Création…' : 'Créer mon espace' }} <span>→</span>
      </button>
    </form>
    <p class="login-footnote">
      Déjà inscrit ? <RouterLink to="/connexion">Se connecter</RouterLink>
    </p>
  </div>
  <aside class="login-aside">
    <div class="aside-orbit orbit-one"></div>
    <div class="aside-orbit orbit-two"></div>
    <div class="aside-content">
      <span class="aside-kicker"><i></i> VOTRE ACTIVITÉ AU MÊME ENDROIT</span>
      <h2>Une boutique prête<br /><em>à grandir avec vous.</em></h2>
      <p>Stock par IMEI, achats, ventes et règlements dans un espace sécurisé pour votre équipe.</p>
      <div class="aside-foot">
        <span>Fait au Sénégal</span><span>·</span><span>FCFA · Africa/Dakar</span>
      </div>
    </div>
    <div class="aside-pattern">S</div>
  </aside>
</template>
