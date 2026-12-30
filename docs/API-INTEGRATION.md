# Intégration API

`src/lib/api.ts` utilise la base `VITE_API_BASE_URL` (défaut `/api/v1`), `withCredentials` et `withXSRFToken`. En développement Vite proxy `/api` et `/sanctum` vers l’API. Les identifiants publics tenant/boutique sélectionnés sont conservés pour restaurer le contexte; aucun cookie ou token n’est lu dans JavaScript.

Après `GET /auth/me`, l’interface choisit un tenant depuis `data.tenants`; `GET /shops` charge ses boutiques avec l’en-tête `X-Tenant-ID`. Chaque requête tenant-scoped ajoute ce même en-tête. Les appels métier incluent `GET /shops/{shop}/dashboard`, `GET /shops/{shop}/devices` (`q`, `imei`, `status`, `per_page`, `page`), `/customers`, `/receivables`, `/purchases`, `/sales/retail`, `/sales/wholesale`, `/exchanges` et `/transactions/{transaction}/receipt`. Les routes utilisent des UUID publics et les réponses JSON paginées Laravel ont leur enveloppe `data`/`meta`.

L’inscription initialise d’abord le cookie CSRF Sanctum, puis appelle `POST /auth/register` pour créer le propriétaire, le tenant et la boutique initiale de façon atomique; la réponse authentifiée alimente le store utilisateur en mémoire.

Le frontend propose la lecture de l’historique et le téléchargement PDF. Le formulaire d’achat envoie les appareils physiques, variantes et IMEI à `POST /shops/{shop}/purchases`; les ventes au détail et en gros utilisent respectivement `POST /shops/{shop}/sales/retail` et `POST /shops/{shop}/sales/wholesale`; les échanges utilisent `POST /shops/{shop}/exchanges`; les règlements utilisent `POST /shops/{shop}/transactions/{transaction}/payments`. La vue transactions lit les paiements déjà enregistrés pour afficher le reste avant confirmation. Ces opérations incluent une clé `Idempotency-Key`; aucun achat, vente, échange ou paiement n’est confirmé hors ligne. L’API garde les contrôles de tenant, boutique et permission.

L’historique assemble au maximum les 100 premiers achats, ventes détail, ventes en gros et échanges de chaque endpoint spécialisé. Il n’existe pas encore de route API générique paginée pour l’historique complet.
