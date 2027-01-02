# OU4 — connexion Google facultative et environnement retrouvé : cadrage

> OV10 (28/12/2026) : la synchronisation est réduite aux réglages, profils et dés personnalisés ; la mise de côté des fichiers, le seuil de disparition groupée et la question « Garder ou supprimer ? » sont retirés. Les lignes ci-dessous décrivent la première version.

> OV82 (02/01/2027) : réglages, un fichier par poste. Chaque connexion tire un identifiant au hasard ; un poste n'écrit et ne remplace que son fichier, et lit les autres. La valeur montrée est, clé par clé, la plus récente (`cloud/settings.ts`). Poste abandonné : son fichier part à la corbeille quand un autre poste en a un plus récent de sept jours qui contient déjà tout ; sinon il reste. Déconnexion : poste remis, dés, derniers fichiers, Google, quatre étapes indépendantes, chacune reprise au lancement suivant.

Demande : un enseignant qui se connecte à Google retrouve son environnement sur chaque poste ; sans connexion, rien ne change. Gabarit : chantier.
Source de rang 1 : brief OU4 (Jérôme, 26/12, « "Go" dans un premier temps… je ne veux aucun frais pour moi »).

## Décisions

| # | Point | Décision | Source | Réversible |
|---|---|---|---|---|
| 1 | Réseau | crate neuve `roomboard-google` (seule à connaître les adresses Google) ; commandes Tauri `google_*` ; CSP inchangée | brief 1 | oui |
| 2 | Jeton | Windows, macOS : coffre du système ; ailleurs : mémoire seulement | brief 2 | oui |
| 3 | Identifiant | `option_env!` `ROOMBOARD_GOOGLE_CLIENT_ID` (et `_SECRET`) ; absent : aucun bouton ; `release.yml` non modifié | brief 9 | oui |
| 4 | Forme dans le Drive | un fichier par élément (conteneur `.rbbackup` d'un seul élément, relu et contrôlé par OU3), dossier visible `RoomBoard/{Environnement,Tableaux,Exports}` | brief 3 | à revoir |
| 5 | Écriture sans course | jamais de réécriture : nouveau fichier, puis corbeille du SEUL fichier qu'il remplace ; deux fichiers vivants d'une même clé = conflit, les deux gardés | brief 5 | oui |
| 6 | Conflit | élément : la version d'ailleurs arrive sous « Nom (autre poste) » ; réglages : fusion clé par clé, ce poste l'emporte, la version d'ailleurs reste dans le Drive | brief 5 | oui |
| 7 | Suppression | marque de suppression ; l'autre poste demande « Supprimer ici aussi » ou « Garder » | brief 5 | oui |
| 8 | Connexion | accord explicite, puis « ce sont les miens » (envoyés) ou « poste partagé » (mis de côté) ; dans les deux cas l'environnement d'avant est copié sur le poste | brief 6, 7 | oui |
| 9 | Déconnexion | envoi tenté, non envoyés nommés, copies de reprise et derniers fichiers retirés, environnement d'avant remis, jeton révoqué, page rechargée | brief 6 | — |
| 10 | Envoi | toutes les 2 min, à la connexion, au départ, à la perte de focus ; attend 5 s sans toucher | brief 4 | oui |

## Carte d'impact

- Données : `environment/inventory.ts` (clé `roomboard.nuage`, base `roomboard-avant-connexion`, propres au poste), `inventory.test.ts`.
- Interface : `ui/SettingsPanel.tsx` (section Sauvegarde), `ui/App.tsx`, `toolbar.ts`, `ui/icons.ts`, `ui/tool-search.ts`, `app/toolbar-host.ts`, `class-tools.ts`, `ui/shortcuts.ts`, `ui/help/pictures.ts`, `main.ts`, `app/workspace.ts`.
- Coque : `src-tauri/src/main.rs`, `build.rs`, `capabilities/default.json`, `Cargo.toml`.
- Contrôles : `scripts/controle-hors-ligne.mjs`, `scripts/controle-licences.mjs` (lu), `THIRD_PARTY_NOTICES.md`.
- Effets de bord : ordre du catalogue d'actions (`profile-edit.test.ts`), tests de l'Aide (`pictures.test.ts`), inventaire.
- Chantiers en cours : PR 282 (OU3, base de cette branche) ; PR 133 et worktree `oh46-formule` : interdits de toucher.
- CLI (D15) : aucune commande, aucun format de document neuf : rien à changer.
- Modules à réutiliser : lieu et contrôle → `environment/place.ts`, `device-place.ts`, `content.ts` ; transport d'un élément → `backup-file.ts` (`writeBackup`, `openBackup`) ; IndexedDB → `platform/idb.ts` ; ouvrir le navigateur → crate `open`. Nouveau module `cloud/` (synchronisation, session) : aucun existant (« sync », « nuage », « drive »).

## Hypothèses à revoir
1. (visible) Sous Linux le jeton n'est pas gardé : reconnexion à chaque lancement.
2. (visible) Un fichier de plus de 100 Mo n'est pas envoyé ; il est nommé.
3. Google exige-t-il `client_secret` avec PKCE ? La doc le dit facultatif : le code l'envoie s'il est configuré.

## Scénarios
S1 sans clic : aucune requête. S2 poste A se connecte, envoie ; poste B se connecte, retrouve. S3 même profil changé des deux côtés : les deux restent.
S4 envoi coupé : rien de perdu, reprise sans doublon. S5 poste partagé : déconnexion, l'environnement d'avant revient, rien d'autre.

## Hors périmètre
Application web ; compte RoomBoard ; accès payant ; version publiée ; essai avec un vrai compte Google.
