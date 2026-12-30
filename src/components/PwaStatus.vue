<script setup lang="ts">
import { useRegisterSW } from 'virtual:pwa-register/vue'

const { offlineReady, needRefresh, updateServiceWorker } = useRegisterSW()

function close() {
  offlineReady.value = false
  needRefresh.value = false
}
</script>

<template>
  <aside v-if="offlineReady || needRefresh" class="pwa-notice" role="status" aria-live="polite">
    <div>
      <strong>{{
        needRefresh ? 'Une mise à jour est prête' : 'SamaPhone est prêt hors ligne'
      }}</strong>
      <p>
        {{
          needRefresh
            ? 'Enregistrez votre travail puis rechargez pour appliquer la nouvelle version.'
            : 'Les ressources de l’application sont disponibles sans réseau.'
        }}
      </p>
    </div>
    <button v-if="needRefresh" class="primary-button" type="button" @click="updateServiceWorker()">
      Mettre à jour
    </button>
    <button class="pwa-dismiss" type="button" @click="close">
      {{ needRefresh ? 'Plus tard' : 'Compris' }}
    </button>
  </aside>
</template>
