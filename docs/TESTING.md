# Tests frontend

Vitest exécute les tests unitaires du projet; Playwright vérifie actuellement la redirection non authentifiée vers la connexion française. Les formulaires financiers, l’affichage des erreurs de validation, le panier, les échanges et l’état hors ligne restent à couvrir.

Commandes : `npm ci`, `npm run lint`, `npm run format`, `npm run type-check`, `npm run test:unit -- --run`, `npm run build`, `CI=1 npm run test:e2e -- --project=chromium` et `npm audit`. TypeScript, lint, format, build, 1 test unitaire et 1 test E2E Chromium passent. L’audit a relevé 0 vulnérabilité après correction; sa dernière relance a été bloquée par `ENOTFOUND registry.npmjs.org`. Firefox/WebKit et les parcours avec API de test restent à exécuter.
