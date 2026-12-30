# Architecture frontend

Vue 3 Composition API et TypeScript. `src/router` définit les routes, `src/stores/auth.ts` conserve l’utilisateur en mémoire, et `src/lib/api.ts` centralise Axios, CSRF et les erreurs. Les vues consomment les ressources JSON `/api/v1`.

La session repose sur les cookies Sanctum same-site et les requêtes credentialed. Il n’existe pas de jeton durable en navigateur. Les erreurs de permission ou d’isolation restent décidées par le serveur.

Le shell, le dashboard et le stock sont les premiers écrans. Les formulaires métier et permissions restent à intégrer avec leurs endpoints.
