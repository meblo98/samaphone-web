<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useWorkspaceStore } from '@/stores/workspace'
import PwaStatus from '@/components/PwaStatus.vue'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const workspace = useWorkspaceStore()
const isLogin = computed(
  () => route.name === 'login' || route.name === 'register' || route.name === 'invitation-accept',
)
const online = ref(navigator.onLine)
const setOnline = () => {
  online.value = navigator.onLine
}
onMounted(() => {
  window.addEventListener('online', setOnline)
  window.addEventListener('offline', setOnline)
})
onUnmounted(() => {
  window.removeEventListener('online', setOnline)
  window.removeEventListener('offline', setOnline)
})

async function signOut() {
  await auth.logout()
  workspace.reset()
  await router.push('/connexion')
}

async function changeTenant(event: Event) {
  const nextTenantId = (event.target as HTMLSelectElement).value
  if (auth.user && nextTenantId) await workspace.selectTenant(nextTenantId, auth.user.tenants)
}

function changeShop(event: Event) {
  workspace.selectShop((event.target as HTMLSelectElement).value)
}
</script>

<template>
  <main v-if="isLogin" class="auth-shell">
    <RouterView />
  </main>
  <div v-else class="app-shell">
    <aside class="sidebar">
      <RouterLink class="brand" to="/">
        <span class="brand-mark">S</span>
        <span><strong>SamaPhone</strong><small>PRO</small></span>
      </RouterLink>
      <div class="workspace-context">
        <label v-if="auth.user && auth.user.tenants.length > 1" class="context-picker">
          <span>ENTREPRISE</span>
          <select
            :value="workspace.tenantId || ''"
            aria-label="Entreprise active"
            @change="changeTenant"
          >
            <option v-for="tenant in auth.user.tenants" :key="tenant.id" :value="tenant.id">
              {{ tenant.name }}
            </option>
          </select>
        </label>
        <label class="shop-switcher">
          <span class="shop-avatar">{{
            workspace.activeShop?.name.slice(0, 1).toUpperCase() || 'S'
          }}</span>
          <span class="shop-copy"
            ><small>BOUTIQUE ACTIVE</small>
            <select
              :value="workspace.shopId || ''"
              aria-label="Boutique active"
              :disabled="!workspace.shops.length"
              @change="changeShop"
            >
              <option v-if="!workspace.shops.length" value="">Aucune boutique</option>
              <option v-for="shop in workspace.shops" :key="shop.id" :value="shop.id">
                {{ shop.name }}
              </option>
            </select>
          </span>
          <span class="chevron">⌄</span>
        </label>
        <p v-if="workspace.error" class="context-error" role="alert">{{ workspace.error }}</p>
      </div>
      <p class="nav-label">GESTION</p>
      <nav class="main-nav" aria-label="Navigation principale">
        <RouterLink to="/" class="nav-link"
          ><span class="nav-icon">◫</span> Vue d’ensemble</RouterLink
        >
        <RouterLink to="/stock" class="nav-link"
          ><span class="nav-icon">▦</span> Stock <span class="nav-tag">IMEI</span></RouterLink
        >
        <RouterLink to="/clients" class="nav-link"
          ><span class="nav-icon">♙</span> Clients & revendeurs</RouterLink
        >
        <RouterLink to="/fournisseurs" class="nav-link"
          ><span class="nav-icon">▣</span> Fournisseurs</RouterLink
        >
        <RouterLink to="/catalogue" class="nav-link"
          ><span class="nav-icon">▤</span> Catalogue produits</RouterLink
        >
        <RouterLink to="/transactions" class="nav-link"
          ><span class="nav-icon">↗</span> Transactions</RouterLink
        >
        <RouterLink to="/creances" class="nav-link"
          ><span class="nav-icon">◷</span> Créances</RouterLink
        >
      </nav>
      <p class="nav-label nav-label-lower">BOUTIQUE</p>
      <nav class="main-nav" aria-label="Outils boutique">
        <RouterLink to="/boutiques" class="nav-link"
          ><span class="nav-icon">▣</span> Boutiques</RouterLink
        >
        <RouterLink to="/equipe" class="nav-link"
          ><span class="nav-icon">♧</span> Équipe</RouterLink
        >
        <RouterLink to="/parametres" class="nav-link"
          ><span class="nav-icon">⚙</span> Paramètres</RouterLink
        >
      </nav>
      <div class="sidebar-footer">
        <div class="help-card">
          <span class="help-icon">?</span><strong>Besoin d’aide ?</strong
          ><small>Notre équipe est là pour vous.</small
          ><a href="mailto:assistance@samaphone.sn">Contacter le support <span>↗</span></a>
        </div>
        <button class="profile-button" type="button" @click="signOut">
          <span class="profile-avatar">{{
            auth.user?.name?.slice(0, 1).toUpperCase() || 'S'
          }}</span>
          <span class="profile-copy"
            ><strong>{{ auth.user?.name || 'Votre compte' }}</strong
            ><small>{{ auth.user?.email || 'Connectez-vous' }}</small></span
          >
          <span class="profile-more">···</span>
        </button>
      </div>
    </aside>

    <section class="workspace">
      <header class="topbar">
        <div class="breadcrumb">
          <span>Mon espace</span><span class="breadcrumb-slash">/</span
          ><strong>{{ route.meta.title || 'Vue d’ensemble' }}</strong>
        </div>
        <div class="top-actions">
          <label v-if="auth.user && auth.user.tenants.length > 1" class="mobile-context-select"
            ><span class="sr-only">Entreprise active</span
            ><select
              :value="workspace.tenantId || ''"
              aria-label="Entreprise active"
              @change="changeTenant"
            >
              <option v-for="tenant in auth.user.tenants" :key="tenant.id" :value="tenant.id">
                {{ tenant.name }}
              </option>
            </select></label
          >
          <label class="mobile-context-select"
            ><span class="sr-only">Boutique active</span
            ><select
              :value="workspace.shopId || ''"
              aria-label="Boutique active"
              :disabled="!workspace.shops.length"
              @change="changeShop"
            >
              <option v-for="shop in workspace.shops" :key="shop.id" :value="shop.id">
                {{ shop.name }}
              </option>
            </select></label
          >
          <span class="connection-pill" :class="{ 'is-offline': !online }"
            ><i></i> {{ online ? 'Connecté' : 'Hors connexion' }}</span
          ><button class="icon-button" aria-label="Notifications">♧<b></b></button
          ><span class="top-divider"></span
          ><span class="today-label"
            >Aujourd’hui,
            {{
              new Date().toLocaleDateString('fr-FR', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
                timeZone: 'Africa/Dakar',
              })
            }}</span
          >
        </div>
      </header>
      <div class="page-content"><RouterView /></div>
    </section>
  </div>
  <PwaStatus />
</template>
