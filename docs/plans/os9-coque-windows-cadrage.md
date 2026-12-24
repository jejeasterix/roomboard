# Cadrage — OS9, coque Windows

Demande (Jérôme, 23/12/2026) : « Lance toutes les corrections, amélioration et suggestions que tu as proposées. Travail en
autonomie total je regarde quand tu auras fini. » But : un document reçu ne peut ni commander la coque ni joindre un serveur
sans geste. Source : revue OR90 (H10, H11, R8-5, R8-6), essais OS7 sur la 0.1.3, reste de la PR 224. Gabarit : courte, 6 tâches.

## Décisions (prises par l'agent)

| # | point | décision | source |
|---|---|---|---|
| D1 | H11 | Sous Windows, `relink_media` juge le texte du chemin avant tout accès (`media_path::access`). Ouvert sans question : disque local, partage du document, partage d'une vidéo liée déjà ouverte dans la séance. Chemin déguisé (`..`, `\\.\`, `//?/`) : jamais ouvert. Autre partage : la page demande « S'y connecter ? » en nommant le serveur, une fois par serveur et par ouverture ; elle n'a aucun bouton « Rechercher », un refus sec aurait perdu les vidéos des autres partages | brief ; `apps/web/src/platform/media-link.ts` (M30) |
| D2 | H11 | Une lettre de lecteur réseau (`Z:`) compte comme un réseau : reliée sans question seulement si le document est sur ce lecteur | brief : « sous la racine du document ou un lecteur local » |
| D3 | H10, cause | Les commandes ne s'exécutaient pas. Deux blocages : la CSP du bloc (`connect-src 'none'`) coupe `fetch` vers `ipc.localhost`, **voulu** (OI69) ; le repli `chrome.webview.postMessage` n'est livré à wry que pour le document principal (référence WebView2, `add_WebMessageReceived` : « the top-level document ») et wry n'écoute pas les cadres, **non voulu par le projet**. En plus, l'origine opaque du cadre (`Origin: null`) est refusée par `parse_invoke_request` | `wry-0.57.2/src/webview2/mod.rs:968-1003` ; `tauri-2.12.5/src/ipc/protocol.rs` ; `bloc.rs` |
| D4 | H10, correction | Sous Windows, la page hôte est servie sous `http://rbbloc.cadre.localhost` : wry la sert (filtre `http://rbbloc.*`), Tauri ne la tient plus pour locale (`is_local_url` : `rbbloc.cadre` n'est pas un schéma enregistré), donc toute commande, plugins compris, est refusée si un message arrivait un jour. Les blocs restent utilisables | `tauri-2.12.5/src/webview/mod.rs`, `is_local_url` et `on_message` |
| D5 | R8-5 | Avant Microsoft Office : toute relation externe d'un OOXML et toute adresse externe d'un ODF, sauf un lien hypertexte, vise un fichier absent dans la **copie** convertie ; partie de relations illisible : conversion refusée. Word : `UpdateLinksAtOpen`, `UpdateLinksAtPrint`, `UpdateFieldsAtPrint` à faux le temps de la conversion . **Reste** : `.doc` et `.rtf` n'ont que ces réglages ; leur modèle attaché distant n'est pas coupé. Une coupure des `.rtf` a été écrite puis retirée : la relecture l'a contournée deux fois (noms coupés, codés ou cachés dans un groupe). Voie sûre à décider : réserver ces deux formats à LibreOffice | brief : « aucun lien externe suivi » ; essai OS7 |
| D6 | R8-5, LibreOffice | `Link` = 0 pour Writer et `BlockUntrustedRefererLinks`. Mesuré : 26.2.7 ne suivait déjà aucun lien (six formats, témoin positif) ; garde pour les versions plus anciennes | `docs/essais/os9-coque-pc.md` |
| D7 | R8-6 | `tauri-plugin-single-instance` 2 sous Windows et Linux ; ses arguments suivent le chemin des fichiers ouverts par le Finder ; `relaunch_compat` rend le verrou avant de relancer | brief ; source du plugin 2.5.5 |
| D8 | Reste OS4 | `writeFile` de la page passe par `save_document` ; la portée = celle des boîtes, plus `Documents/RoomBoard/{Ressources,Fonds}` comme la capacité ; `fs:allow-write-file` retirée de la page | PR 224 ; `capabilities/default.json` |

## Carte d'impact

Touché : `crates/roomboard-shell` (`lib.rs`, `media_path.rs`, `office.rs`, `office/liens.rs`, `office/com.rs`, `save.rs`) ;
`apps/desktop/src-tauri` (`main.rs`, `Cargo.toml`, `tauri.conf.json`, `capabilities/default.json`) ; `apps/web/src`
(`platform/host-tauri.ts`, `app/workspace.ts`, `main.ts`, `app/web-frames.ts`) ; essais et contrôles qui citent
`rbbloc.localhost`. CLI : `roomboard-office` convertit par le même code (aucune option neuve).
Effets de bord : une image liée (non intégrée) d'un document Office devient un cadre vide dans le PDF
(`liens::tests`) ; une vidéo d'un autre partage pose une question à chaque ouverture (`media_path::tests`).
Chantiers en cours : PR 133 (`feat/oh46-formule`), non touchée.
Modules réutilisés : `save::save_document`, `grant_and_emit`, `launch_paths`, `guarded` (com.rs), `resolveLink`.
Nouveaux modules : `media_path` (aucune analyse de racine Windows en Rust ; celle de `media-link.ts` est en TypeScript) ;
`office/liens` (aucune réécriture d'OOXML dans la coque).

## Hypothèses à revoir

- H1 : D1 et D2 coûtent une question par ouverture à qui garde ses vidéos sur un lecteur réseau et ses tableaux ailleurs.
- H2 : D5 coupe aussi les images liées à un fichier local (rare, l'image est le plus souvent intégrée).

## Scénarios

S1 un tableau dont une vidéo vise `\\serveur\partage` s'ouvre sans connexion, la vidéo est dite introuvable. S2 un bloc de
code tourne, et aucune commande de la coque ne lui répond. S3 un `.docx` à image distante se convertit sans requête. S4 un
second double-clic ouvre le fichier dans la fenêtre existante. S5 un export PDF et un élément de bibliothèque s'écrivent par
temporaire puis renommage.

## Hors périmètre

`frame-src 'self'` et le manifeste ACL des commandes (suggestions R8). `altChunk` HTML dans un `.docx`.
