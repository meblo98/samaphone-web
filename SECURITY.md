# Sécurité frontend

- Authentification SPA Sanctum par cookies ; initier `/sanctum/csrf-cookie` avant connexion et utiliser `withCredentials`/`withXSRFToken`.
- Ne pas mettre de token, donnée d’identité, réponse d’API sensible ou reçu dans le cache PWA ou IndexedDB.
- Le frontend ne décide jamais seul qu’un utilisateur a une permission. L’API applique tenant, boutique et policy.
- Éviter `v-html`; valider côté serveur toute donnée même si le formulaire l’a déjà contrôlée.
- Les paiements sont déclarés par le commerçant ; pas d’intégration opérateur dans le MVP.
- Avant production : HTTPS, origines autorisées exactes, audit `npm audit`, revue CSP et test de cache service worker.
