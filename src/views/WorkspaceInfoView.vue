<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useWorkspaceStore } from '@/stores/workspace'

const route = useRoute()
const workspace = useWorkspaceStore()
const section = computed(() => String(route.meta.section || 'settings'))
const isTeam = computed(() => section.value === 'team')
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
            : 'Informations de la boutique active.'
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
    <span class="section-state">API d’invitation à construire</span>
  </section>

  <section v-else-if="workspace.activeShop" class="content-panel settings-summary">
    <header class="panel-heading">
      <div>
        <h2>Informations de la boutique</h2>
        <p>Valeurs actuellement renvoyées par l’API.</p>
      </div>
    </header>
    <dl class="settings-list">
      <div>
        <dt>Nom</dt>
        <dd>{{ workspace.activeShop.name }}</dd>
      </div>
      <div>
        <dt>Adresse</dt>
        <dd>{{ workspace.activeShop.address || 'Non renseignée' }}</dd>
      </div>
      <div>
        <dt>Devise</dt>
        <dd>{{ workspace.activeShop.currency }}</dd>
      </div>
      <div>
        <dt>Fuseau horaire</dt>
        <dd>{{ workspace.activeShop.timezone }}</dd>
      </div>
      <div>
        <dt>Statut</dt>
        <dd>{{ workspace.activeShop.is_active ? 'Active' : 'Inactive' }}</dd>
      </div>
    </dl>
    <p class="settings-note">
      La modification du nom, de l’adresse et des préférences de boutique n’est pas encore exposée
      par l’API.
    </p>
  </section>
</template>
