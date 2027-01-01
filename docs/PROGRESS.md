# Progression frontend

## Phase 0 / fondations (terminée localement)

- Réalisé : `npm create vue@latest` avec TypeScript, Vue Router, Pinia, Vitest, Playwright, ESLint, Prettier ; dépôt indépendant avec `main`, `develop` et `feature/project-configuration`.
- Réalisé dans le code : shell responsive français, sélection du tenant et de la boutique, connexion Sanctum, dashboard, inventaire filtrable, liste/création de clients, créances, historique récent et téléchargement des reçus; manifeste/service worker et prompt d’update.
- `npm install --no-audit --no-fund --fetch-retries=0 --fetch-timeout=30000` a réussi avec l’accès réseau; `package-lock.json` est versionné et `node_modules` reste ignoré.
- Audit initial : 7 avis modérés provenaient de `glob`/`minimatch` dans les outils de test/build. L’outil de test inutilisé a été retiré et Workbox utilise un override `glob` 14.0.9 limité à son sous-arbre; `npm audit --audit-level=moderate` signale maintenant 0 vulnérabilité.
- Vérifications : `npm run type-check`, `npm run lint`, `npm run format`, `npm run test:unit -- --run` (1 test), `npm run build` et Playwright Chromium (1 test) passent.
- L’E2E nécessite l’accès réseau local pour Vite; après installation du binaire Chromium 1260, le parcours de redirection vers la connexion passe avec `CI=1`.
- L’E2E ne démarre pas de backend Laravel; les parcours de session Sanctum réels restent à vérifier avec l’API en fonctionnement.
- À faire : formulaires d’achat/vente/échange/paiement, historique complet et détail, gestion d’équipe/paramètres, tests métier et brouillons IndexedDB.

## Commandes réelles

- `npm create vue@latest ... -- --ts --router --pinia --vitest --playwright --eslint --prettier` : réussi.
- Première tentative avec `--e2e playwright` : rejetée par create-vue ; aide consultée et option corrigée.
- `npm install --offline --no-audit --no-fund` : échec initial `ENOTCACHED` pour `@playwright/test`; l’installation en ligne a ensuite réussi.
- `npm run lint`, `npm run type-check`, `npm run format`, `npm run test:unit -- --run`, `npm run build` : réussite.
- `CI=1 npm run test:e2e -- --project=chromium --reporter=line` : 1 test E2E passé.
- `npm audit --audit-level=moderate` : 0 vulnérabilité après l’override de dépendance vérifié par le build PWA; une nouvelle exécution après `npm ci` a échoué sur `ENOTFOUND registry.npmjs.org`.

## Authentification

- Réalisé sur `feature/authentication` : client Axios same-origin avec cookies et XSRF, initialisation de session Sanctum, connexion/déconnexion, garde de navigation, sélection initiale du tenant et de la boutique autorisés par `/auth/me` et `/shops`; aucun token d’accès ne persiste dans `localStorage`.
- E2E Chromium : la visite non authentifiée redirige vers l’écran de connexion français (1 test passé). Le login contre Laravel reste à valider avec une API active.
- TypeScript, ESLint/Oxlint, Prettier, Vitest (1 test) et build passent.
- Réalisé sur `feature/tenant-registration` : inscription du propriétaire, de l’entreprise et de la première boutique en une seule requête Laravel; la session Sanctum est créée immédiatement après inscription.
- Le mot de passe est confirmé côté interface et reste vérifié par les règles backend; aucun jeton n’est conservé côté navigateur.

## Shell applicatif

- Réalisé sur `feature/app-layout` : navigation boutique, sélecteurs entreprise/boutique, menu mobile, état de connexion, profil et déconnexion; la liste de boutiques reste limitée à la membership du tenant renvoyée par Laravel.
- Le shell inclut le statut PWA et les écrans de connexion séparés de l’espace authentifié.

## Tableau de bord

- Réalisé sur `feature/dashboard` : consommation des indicateurs XOF et des huit opérations récentes du endpoint shop-scoped, avec changement de boutique réactif, états de chargement et d’erreur en français.
- Les ventes du jour, appareils en stock, créances et historique utilisent les valeurs calculées par Laravel.
- Les échanges présentent leur complément financier avec le sens de règlement, séparé de la valeur des appareils.

## Stock

- Réalisé sur `feature/inventory-management` : liste paginée shop-scoped, recherche modèle/IMEI, filtre de statut, IMEI actifs et libellés français des états; le coût d’acquisition n’est pas affiché dans cette vue.
- Le formulaire d’achat et l’ajout direct d’appareil ne sont pas encore disponibles dans l’interface.

## Clients et revendeurs

- Réalisé sur `feature/customer-management` : recherche, liste et création de fiches de particuliers/revendeurs par la route shop-scoped Laravel, avec états réseau et validation de formulaire.
- Les filtres et la permission finale restent validés par l’API; aucune donnée d’identité supplémentaire n’est demandée.

## Créances

- Réalisé sur `feature/receivables` : liste shop-scoped filtrée par état, montants entiers XOF, client associé et échéance affichée en `Africa/Dakar`.
- Les paiements ne sont pas encore saisissables depuis l’interface; le serveur reste seul responsable de recalculer le solde et l’état.

## Historique des transactions

- Réalisé sur `feature/transaction-history` : agrégation chronologique des achats, ventes détail, ventes en gros et échanges, filtre de type, état de paiement et téléchargement du reçu PDF protégé par l’API.
- Un échange affiche le complément financier et le sens de règlement; la valeur des appareils ne remplace pas ce solde.
- Limite backend/API actuelle : jusqu’aux 100 premiers résultats de chacun des quatre endpoints spécialisés; pagination globale et écran de détail restent à implémenter.

## Achats

- Réalisé sur `feature/purchase-management` : achat confirmé à plusieurs appareils physiques, fournisseur ou particulier, catalogue/variante, état, coût XOF, un ou deux IMEI et notes.
- Le formulaire normalise les séparateurs d’IMEI, vérifie le Luhn et envoie une clé `Idempotency-Key` stable lorsqu’un payload identique est retenté. Le serveur contrôle toujours l’unicité, le tenant et les permissions.
- Chaque achat demande une confirmation en ligne; le paiement s’enregistre séparément. Les erreurs conservent la saisie.
- Vitest couvre la normalisation et le checksum IMEI; Playwright couvre la protection de la route achat sans session. L’envoi réel reste à valider avec l’API active.

## Vente au détail

- Réalisé sur `feature/retail-sales` : recherche paginée des appareils `in_stock` par modèle ou IMEI, choix du client facultatif, prix, remise, échéance et confirmation en ligne avec idempotence.
- Le backend verrouille et sort l’appareil atomiquement, calcule la marge depuis le coût figé et crée la créance. L’encaissement reste une action séparée depuis la créance.
- TypeScript, lint, format, Vitest et build sont vérifiés; Playwright vérifie que la route de vente est protégée sans session. Le parcours authentifié reste à valider avec Laravel actif.

## Paiements et créances

- Réalisé sur `feature/payment-management` : depuis une créance, saisie d’un règlement partiel ou total, mode (espèces, Wave, Orange Money, virement ou autre) et référence externe facultative.
- Chaque règlement utilise une clé `Idempotency-Key` conservée lors d’un retry identique; le serveur empêche les doublons et les dépassements et recalcule le reste dû.
- Le formulaire exige une session en ligne et une confirmation explicite. L’intégration avec une passerelle d’opérateur n’est pas prévue dans ce MVP.
- L’historique des transactions permet aussi d’enregistrer un encaissement ou un décaissement pour les achats fournisseurs et les échanges où la boutique doit payer; il calcule le solde depuis les règlements déjà enregistrés.

## Remboursements

- Réalisé localement sur `feature/refund-management` : l’historique expose le remboursement des ventes confirmées, calcule le net encaissé depuis les paiements et remboursements, et garde la saisie après une erreur.
- Le formulaire exige un motif et une confirmation, accepte un remboursement partiel, reprend le solde de paiement actualisé et envoie une clé `Idempotency-Key` stable pour un retry identique.
- La permission et la limite financière restent imposées par Laravel. Cette interface dépend de l’endpoint de la branche API `feature/refund-management`; le parcours intégré reste à vérifier.
- Un test unitaire couvre le calcul du montant remboursable. TypeScript, lint, format, build et Vitest passent sur la branche (5 fichiers, 9 tests au total).
- Playwright Chromium passe hors sandbox (13 tests) avec `CI=1 npm run test:e2e -- --project=chromium --reporter=line`.

## Vente en gros

- Réalisé sur `feature/wholesale-sales` : sélection multi-appareils paginée par IMEI/modèle, revendeur obligatoire, prix négocié et remise par appareil, échéance et notes.
- Le prix grossiste indicatif du catalogue est prérempli quand l’API le fournit; l’utilisateur peut le négocier. Le serveur valide les droits de remise et confirme l’ensemble du panier atomiquement.
- Vitest couvre le calcul XOF du panier; Playwright vérifie la protection de route sans session. Le test d’envoi authentifié attend un backend actif.

## Échanges

- Réalisé sur `feature/phone-exchange` : valeurs de reprise et de cession par appareil, plusieurs téléphones de chaque côté, client, IMEI, état, notes et échéance éventuelle.
- Le solde dynamique suit `sorties - reprises`; l’écran indique si le client doit payer, si la boutique doit payer, ou si aucun complément n’est dû.
- Les IMEI repris sont normalisés et contrôlés par Luhn côté frontend, puis le serveur protège l’historique et confirme tous les mouvements de stock dans une transaction atomique.
- Vitest couvre les trois sens du solde; Playwright couvre la garde de route. Les parcours authentifiés restent à vérifier avec API active.

## Fournisseurs

- Réalisé sur `feature/supplier-management` : recherche, liste et création de fournisseurs partagés dans l’entreprise avec contact, téléphone, e-mail et adresse facultative.
- Les validations et permissions viennent du endpoint Laravel; aucun champ d’identité supplémentaire n’est collecté.

## Catalogue produits

- Réalisé sur `feature/product-catalog` : liste/recherche, création de marques et modèles, puis création de variantes avec stockage, couleur, SKU et prix de gros indicatif.
- Les variantes se chargent à la demande par modèle. Les formulaires d’achat, de vente en gros et d’échange peuvent ainsi sélectionner le catalogue sans exposer les coûts d’acquisition.
- La désactivation/modification du catalogue n’a pas encore d’écran dédié.

## Boutiques

- Réalisé sur `feature/shop-management` : consultation des boutiques du tenant actif et création d’une nouvelle boutique avec adresse facultative, fuseau `Africa/Dakar` et XOF.
- Après création, la boutique devient le contexte actif; toute la liste reste renvoyée et filtrée par Laravel pour la membership du tenant.

## Équipe et paramètres

- Les routes `Équipe` et `Paramètres` indiquent explicitement les limites API actuelles. La page paramètres affiche les valeurs réelles de la boutique active en lecture seule.
- L’API ne possède pas encore d’opérations d’invitation/employé ni de modification des paramètres; ces écrans ne prétendent donc pas gérer ces actions.

## Intégration continue

- Réalisé sur `feature/ci-cd` : workflow GitHub Actions frontend pour installation reproductible, audit npm, lint, TypeScript, format, tests unitaires, build et tests E2E Chromium.
- Le workflow est déclenché sur push, pull request ou demande manuelle; il utilise les permissions de dépôt en lecture seule et annule les exécutions obsolètes de la même branche.
