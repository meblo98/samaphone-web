# Stratégie hors ligne

Le MVP peut précacher les bundles, styles, icônes et pages shell. Il ne met pas en cache les réponses API, les jetons, données personnelles, reçus ou pièces d’identité. L’état en ligne est visible dans le shell.

Les brouillons hors ligne autorisés doivent être non sensibles, explicitement marqués comme brouillons et stockés localement avec une durée de vie définie. Une opération financière nécessite le serveur ; aucune transaction n’est synchronisée automatiquement sans idempotence et nouvelle validation serveur.

IndexedDB et les tests de reconnexion restent à implémenter.
