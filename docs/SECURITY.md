# Sécurité frontend

Session Sanctum par cookie, CSRF et API même origine via proxy. Aucun token n’est stocké dans localStorage; seuls les UUID publics du tenant et de la boutique choisis sont conservés pour restaurer le contexte. Le service worker ne précache que des assets statiques; pas de stratégie runtime sur API. Les opérations sensibles nécessitent la réponse serveur et doivent présenter les erreurs de session expirée.

L’API garde la responsabilité des contrôles BOLA/IDOR, tenant, boutique et permissions. Avant production, vérifier CSP, TLS, CORS, dépôts npm, dépendances et comportement des caches. Aucune identité supplémentaire ne doit être collectée sans justification légale.
