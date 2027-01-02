# OU4 — plan

| id | tâche | dépend | fichiers |
|---|---|---|---|
| T1 | crate `roomboard-google` : PKCE, retour local, jetons, coffre, Drive ; faux serveur Google en test | — | crates/roomboard-google/ |
| T2 | moteur de synchronisation et session (connexion, mise de côté, déconnexion), faux Drive ; deux postes, coupure, conflit, suppression | — | apps/web/src/cloud/, environment/inventory.ts |
| T3 | commandes de la coque, capacités, contrôle hors ligne à exception nommée | T1 | src-tauri/, scripts/controle-hors-ligne.mjs |
| T4 | port Tauri, boîte « Google Drive », état discret, tableaux et exports, Aide, recherche, branchement | T2, T3 | ui/, main.ts, app/ |
| T5 | guide de Jérôme, textes légaux, avis de licences, captures | T4 | docs/, THIRD_PARTY_NOTICES.md |
