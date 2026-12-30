# Règles permanentes — SamaPhone Pro Web

## Architecture

- Vue 3 Composition API et TypeScript strict ; Vue Router pour les routes et Pinia pour les états partagés.
- Les appels API passent par `src/lib/api.ts`, en session Sanctum stateful avec credentials et CSRF. Ne stocker aucun jeton d’accès persistant dans `localStorage`.
- Respecter les contrats versionnés `/api/v1`; les permissions affichées à l’écran ne remplacent jamais les contrôles backend.
- Interface en français, mobile-first, montants XOF entiers affichés avec un formatage local, dates métier Africa/Dakar.

## Sécurité et hors ligne

- Ne mettre en cache ni API sensible, ni session, ni jeton, ni pièce d’identité.
- Ne confirmer aucune vente, achat, créance ou paiement sans validation serveur en ligne.
- Garder les brouillons hors ligne non sensibles explicitement identifiés ; aucune synchronisation financière automatique.
- Afficher les erreurs réseau sans effacer les saisies. La mise à jour PWA demande confirmation avant rechargement.

## Git et qualité

- Une branche `feature/*`, `fix/*` ou `security/*` par sujet, créée depuis `develop`; commits Conventional Commits.
- Avant intégration, exécuter ESLint/Oxlint, Prettier check, TypeScript, Vitest, build et les tests Playwright pertinents.
- Ne pas modifier les fichiers générés ou les dépendances sans expliquer le besoin et mettre à jour le lockfile.
- Mettre à jour `docs/PROGRESS.md` avec les résultats réellement observés. Ne jamais ajouter `.env`, secrets ou `node_modules` à Git.
