# PWA

`vite-plugin-pwa` produit le manifeste, le service worker et le précache des ressources statiques. Le manifeste précise le français, la couleur de thème, le mode standalone et l’icône SamaPhone. Les routes `/api/*` et `/sanctum/*` ne sont pas des cibles de navigation hors ligne et aucune règle de cache runtime ne porte sur les API.

Une nouvelle version demande confirmation avant rechargement pour éviter de perdre un formulaire. Les transactions financières doivent rester confirmées par le serveur.

Le composant `PwaStatus` affiche le message de disponibilité hors ligne et demande une action explicite pour recharger une version mise à jour. Il ne lit ni n’enregistre de données de session.

Le build Vite/PWA a été généré localement. L’installation, la mise à jour et l’usage hors ligne sur Android/iOS réels restent à vérifier sur appareils; aucun brouillon offline n’est encore implémenté.
