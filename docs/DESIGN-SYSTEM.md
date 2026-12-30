# Système visuel

L’interface est en français, mobile-first et conçue pour une consultation rapide en boutique. Le vert profond `#087b4e` marque les actions principales; un fond gris vert clair sépare le contenu des panneaux. Les titres, métadonnées, montants XOF, statuts et erreurs suivent une hiérarchie typographique compacte.

Les classes partagées du shell et des vues se trouvent dans `src/assets/main.css`. Réutiliser les boutons, champs, panneaux, badges et tableaux existants avant d’ajouter une variante. Les boutons de soumission affichent un état désactivé, les erreurs utilisent `role="alert"` et les éléments décoratifs ne remplacent pas un nom accessible.

Sur petit écran, les tables restent défilables horizontalement et les actions principales passent au-dessus du contenu. Les montants utilisent les unités entières de l’API, formatées en XOF sans décimales.
