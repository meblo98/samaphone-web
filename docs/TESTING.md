# Tests frontend

Vitest couvre les utilitaires de validation et de calcul. Playwright couvre l’inscription, les gardes de routes privées et les vues protégées sans session. Les parcours de soumission authentifiés attendent une API Laravel active.

Commandes locales : `npm ci`, `npm run lint`, `npm run format`, `npm run type-check`, `npm run test:unit -- --run`, `npm run build`, `CI=1 npm run test:e2e -- --project=chromium --reporter=line` et `npm audit --audit-level=moderate`.

Le workflow `.github/workflows/frontend.yml` exécute ces contrôles sur les pushes et pull requests, installe Chromium pour Playwright et bloque sur toute vulnérabilité modérée ou supérieure. Firefox/WebKit et les parcours avec API de test restent à exécuter.

Validation locale après `npm ci` : TypeScript, lint, format, build, 4 fichiers Vitest (6 tests), 13 tests Playwright Chromium et `npm audit --audit-level=moderate` passent; l’audit signale 0 vulnérabilité.

L’override de `glob` sous `workbox-build` est `^15.0.5`; l’installation propre résout `glob@15.0.20`, et `workbox-build@7.4.1` continue d’utiliser `globSync`.
