# SamaPhone Pro Web

Application Vue 3 / TypeScript mobile-first pour les vendeurs de téléphones au Sénégal. Elle utilise Vue Router, Pinia, Axios avec session Sanctum, Tailwind CSS 4, Vitest, Playwright et `vite-plugin-pwa`.

## État

Le frontend propose l’inscription du propriétaire avec son entreprise et sa première boutique, la création d’autres boutiques, puis se connecte à l’API Laravel avec la session Sanctum. Il affiche le dashboard, le stock, les clients, fournisseurs, catalogue, créances, l’historique de transactions et les reçus PDF. Les achats multi-appareils, ventes au détail et en gros, échanges et règlements sont disponibles. La consultation équipe/paramètres est présente; l’invitation d’employés, l’édition des paramètres et les brouillons hors ligne attendent leurs API/fonctions dédiées; voir [docs/PROGRESS.md](docs/PROGRESS.md).

## Développement local

Prérequis : Node 24.12+ et npm 11+.

```bash
npm ci
npm run dev
```

Le proxy Vite transmet `/api` et `/sanctum` à `http://127.0.0.1:8000`. Définir `API_PROXY_TARGET` si le backend écoute ailleurs. L’API attendue est le projet frère `samaphone-api`.

## Qualité

```bash
npm ci
npm run lint
npm run type-check
npm run test:unit -- --run
npm run build
npm run test:e2e
npm audit
```

Les confirmations d’opérations financières exigent le serveur. Seuls des brouillons non sensibles pourront être conservés hors ligne ; les jetons et réponses API sensibles ne sont pas mis en cache.
