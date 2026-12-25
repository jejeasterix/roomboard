# Cadrage — oh12-outils-classe (chapitre 5, lot A : O1 à O4)

## 1. Demande et gabarit

**Demande** : donner à l'enseignant une boîte « Outils de classe » extensible (O1), un pointeur laser (O2), un stylo
éphémère (O3) et un mode « Présenter » plein écran (O4), jouables au doigt d'abord, au clavier ensuite.

**Gabarit** : chantier (40 questions au plus ; 38 posées). Cadrage autonome, sans question à Jérôme. Base :
`origin/main` @ `0f7cc393`. Étude source : rapport OH7 (`~/.cache/tmp/oh12-annexe/rapport-oh7.txt`, § 1, 4, 5, 7) et
captures `e1-accueil.png`, `e2-aide-clavier.png`. Graphe `~/.cache/graphes/roomboard/graphify-out/graph.json` présent,
interrogé (section 3, « Termes cherchés »), complété par `git grep`.

Réponses de Jérôme au lot (citées) : « 1. On garde tout sauf "G" / 2. Enregistrer avec la page comme activ inspire /
3. Je suis ta recommandation ».

## 2. Décisions

V : lu dans le code ou une source ; H1 / H2 : hypothèse « à revoir » (section 4) ; DA : décision d'architecture (section 5).

| # | point | décision | source | réversible ? |
|---|---|---|---|---|
| 1 | Périmètre | O1 à O4 seuls. Lots B à F plus tard dans la boîte ; lot G (O8, O20) abandonné. | Jérôme, réponse 1 ; étude § 5 l. 840-855 | oui |
| 2 | Réponse 2 de Jérôme | Elle vise le rideau et le projecteur (lot B) : ils seront enregistrés avec la page. Le lot A n'écrit rien dans le document. Le registre n'impose aucune forme d'enregistrement : chaque outil futur garde la sienne. | Jérôme, réponse 2 ; étude l. 855 | oui |
| 3 | Registre et lanceurs | Un registre `CLASS_TOOLS` (`apps/web/src/class-tools.ts`) liste des `ToolItem` qui renvoient aux tables existantes. Pointeur laser : outil `laser` de `TOOL_TABLE`. Stylo éphémère : action `ephemeral-pen`. Présenter : action `present`. Boîte : action `class-tools`. La boîte et l'éditeur de profil lisent les mêmes tables. Un outil des lots B à F = une entrée de table, un gestionnaire `ACTIONS`, une icône et une ligne du registre. | brief O1 ; `toolbar.ts:3` (« chaîne ouverte, connue par `TOOL_TABLE` »), `toolbar.ts:100`, `:116` ; `profile-edit.ts:189` (catalogue tiré des deux tables) | DA-1 |
| 4 | Laser = outil | `DrawTool` reçoit `"laser"`, `TOOL_KEYS` reçoit `k: "laser"`, sans chiffre (le 9 est pris par la PR 94, `trace`). Le bouton montre l'état enfoncé comme les autres outils. | étude O2 (Excalidraw : outil, touche K) ; `gesture.ts:6`, `keys.ts:273`, `item-state.ts:110` | oui |
| 5 | Stylo éphémère = réglage du stylo | Champ `inkFade: "off" \| "3" \| "10" \| "30" \| "next"` du style courant (`ItemStyle`), lu au début du trait comme la couleur. L'action `ephemeral-pen` choisit le Stylo et pose `inkFade` (dernier délai, sinon `"10"`). | brief O3 ; étude O3 (« réglage du stylo (P) ») ; `item-style.ts:1-30` ; `pen.ts:88-90` | oui |
| 6 | Vocabulaire | À l'écran : « Outils de classe », « Pointeur laser », « Stylo éphémère » (sous-texte « l'encre qui s'efface seule »), « Présenter », « Quitter la présentation », « Page précédente », « Page suivante ». Aucun terme technique. | brief, règle de Jérôme sur le vocabulaire | oui |
| 7 | Place du bouton « Outils de classe » | Profils livrés `defaut` et `annotation` : îlot « Annuler et vue » (`historique`, en bas à gauche), après un séparateur. Profil `simple` : fin du groupe `vue`. Jamais la rangée du haut : à 1 280 px, elle forcerait la barre d'outils à se compacter sous 48 px. | `toolbar-profiles.ts:74-81`, `:149`, `:195` ; commentaire OG19 `toolbar-profiles.ts:144-148` ; coffre 0314 ; règle « cibles ≥ 48 px » ; capture e1 (47 px libres entre outils et panneaux) | H1 |
| 8 | Profils déjà enregistrés | Pas de reprise en mémoire (≠ `withPageNav`). Ctrl+Maj+O, l'éditeur de profil ou « Remettre à zéro ce profil » donnent la boîte. | `toolbar.ts:610` (reprise d'OG4 : rien n'y avait disparu, ici rien ne disparaît) | H1 |
| 9 | Planche : forme | Popover ancré au bouton par `placeMenu` (sous lui, au-dessus s'il manque la place). Sans bouton visible : sous la rangée du haut, centré. Grille de 3 colonnes, vignettes de 120 × 120 px, écart 8, marge 16. Icône 48 px (2 × la grille de 24 : bords en pixels pleins à dpr 1 et 2). Libellé 16 px, sous-texte 14 px en `--rf-text-muted-aa`. Îlot blanc, rayon 12, ombre modale, filet `#E0E0E8`. Choix actif : fond `#EDE8FD`. **Renversé (OT58, 25/12/2026)** : six colonnes, groupes « Montrer », « Animer », « Ajouter à la page » et champ de recherche (`ot58-outils-cadrage.md`, D1 à D5). | brief (120 px) ; `MenuBar.tsx:28` ; charte (couleurs, ombres, rayons, typo) ; `design-cadrage.md` D-DS4 et § 10 | H1 (porte visuelle) |
| 10 | Planche : gestes et clavier | Tap sur le bouton : ouvre ou ferme. Tap sur une vignette : lance et ferme. Tap hors : ferme. Ctrl+Maj+O : ouvre ou ferme, focus sur la 1re vignette. Flèches : en 2D. Début, Fin. Entrée ou Espace : lancer (bouton natif). Échap : ferme et rend le focus. Tab : ferme sans rendre le focus. La planche est un panneau de l'App (`Panel` + `"class-tools"`), ouvert par `HostTargets.toggle`. | brief O1 ; patron `MenuBar.tsx:13-16`, `:110-127` ; `App.tsx:92` ; `toolbar-host.ts:46` | oui |
| 11 | Touches libres | K, Ctrl+Maj+O, Ctrl+Maj+Entrée et F5 : absentes de `shortcuts.ts` (V), de `keys.ts` (V, `objectKey` ne prend que Ctrl+K), de la coque (V : `main.rs` sans raccourci ni menu, `tauri.conf.json` sans accélérateur) et des PR ouvertes 85, 90, 92, 93, 94 (V, diffs lus). Dans le navigateur, Ctrl+Maj+O ouvre les favoris de Chrome et de Firefox : `preventDefault` le prend, non vérifié. | `shortcuts.ts:9-90` ; `keys.ts:82-95`, `:211-217`, `:273` | H2 (navigateurs) |
| 12 | Laser : aspect | Rouge `#dc2626` (préréglage rouge du profil, « hors charte : contenu de la page »), halo du même rouge à 25 %. Rayon 4 px d'écran (fixe au zoom). Chaque point s'amincit de 1 à 0 en 1 000 ms. Rien dans le document ni dans l'historique (`data-version` inchangé). | étude O2 (Excalidraw 1 000 ms) ; charte, § Couleurs (« hors charte ») ; brief | H2 (rayon, halo) |
| 13 | Laser : code | Adaptation maison sous mention MIT de `@excalidraw/laser-pointer` (contour à rayon par point) et d'`animatedTrail.ts`, plutôt que le paquet npm. | DA-2 ; précédents `THIRD_PARTY_NOTICES.md:301-340` | DA-2 |
| 14 | Laser et paume | Le laser n'entre pas dans `SWITCHABLE` : une paume posée pendant qu'on montre n'efface rien. `router.ts` n'est pas modifié. Le rôle `edit` du laser ne déclenche pas la traînée `navigator.ink`. | `router.ts:92`, `:386` ; `trail-style.ts` | H2 |
| 15 | Laser en annotation du bureau | Non proposé : le catalogue d'une barre de rôle `annotation` écarte l'outil `laser`. La fenêtre `annotate` ne reçoit pas de fabrique laser (outil inerte). | `profile-edit.ts:174-200` ; `engine.ts:102` (fabriques facultatives) | H2 |
| 16 | Module partagé d'effacement | Un module `engine/fading-ink.ts` tient l'horloge, le fondu et le dessin de tout ce qui s'efface seul. Il sert le laser (traînée) et le stylo éphémère (encre tenue). Il rend des `LiveStrokeView` en `rgba` : les deux rendus les savent déjà peindre (`webgl2.ts:24-44`, alpha prémultiplié `:184`). `renderer.ts`, `canvas2d.ts` et `webgl2.ts` ne sont pas modifiés. | brief O3 (« un seul module partagé ») | DA-3 |
| 17 | Encre éphémère : géométrie | Même contour que l'encre (le `StrokeBuilder` du cœur, aucun code Wasm neuf). Au relâché, le contour fini passe au module d'effacement ; jamais de `CommitStroke`. | `pen.ts:88-126` ; profil (chemin de l'encre dans la page) | oui |
| 18 | Enregistrement pendant un trait éphémère | Rien à trancher dans le format. Seul `close()` du stylo écrit, et en mode éphémère il n'écrit jamais. Un Ctrl+S pendant le trait, avant le fondu ou après ne met donc rien dans le fichier. L'annulation reste inchangée. Prouvé par S3. | `pen.ts:114-126` ; brief (« ne s'enregistre pas ») | oui |
| 19 | Encre éphémère : effacement | L'encre reste N s (3, 10 ou 30), puis s'efface par un fondu de 1 s : même horloge et même durée que le laser. | brief O3 ; étude O3 | H2 |
| 20 | « Au trait suivant » | Le fondu part au début du geste suivant sur la page, quel que soit l'outil (`sink.begin`). | étude O3 | H2 |
| 21 | Page ou onglet changé | Le laser et l'encre éphémère disparaissent aussitôt (`leave("page")`, onglet désactivé). Un changement d'outil ne les efface pas. | `tool.ts:46` (`LeaveReason`) | H2 |
| 22 | Mémoire du réglage | `inkFade` est gardé sur l'appareil avec le style courant. Quand il est actif, le bouton Stylo prend le nom « Stylo éphémère » et l'icône `pen-fade` (règle d'outil d'`itemState`, `ToolbarView.inkFade`). | coffre déc. 23 d'OG11 (`item-style.ts:1`) ; `item-state.ts:110-116` | H1 |
| 23 | Annotation du bureau | L'encre y dure toujours : dépendance de moteur `ephemeralInk` (absente = faux), posée à vrai seulement par `board-session.ts`. `annotate-start.ts` n'est pas modifié. | `board-session.ts:361-398` ; `engine.ts:102` | H2 |
| 24 | Panneau du stylo | Nouvelle section « Encre » (`OptionKey "ink"`), seulement pour l'outil Stylo, jamais pour un trait sélectionné (`BY_KIND.stroke` l'écarte). Rangée 1 : « Reste » / « S'efface seule ». Rangée 2, montrée si l'encre s'efface : « 3 s » / « 10 s » / « 30 s » / « Au trait suivant ». Segments `RadioChoices` : Tab puis flèches, Entrée ou Espace. Section ouverte par défaut. | brief O3 (panneau du stylo, Tab puis Entrée) ; `tool-options.ts:14-25`, `:45-60` | H1 |
| 25 | Présenter : interface | `data-mode="present"` sur `.rb-layout`. Sont cachés : barres ancrées et flottantes, onglets, panneaux, panneau d'options, barre latérale, barre de l'objet. Restent : la scène, la couche de présentation (#30) et les avis. | brief O4 ; patron annotation `App.tsx:566-571`, `:681` ; `tool-options.ts:143` | oui |
| 26 | Plein écran | Un port `FullscreenPort`. Navigateur : API Fullscreen sur `documentElement`. Coque : `setFullscreen` de la fenêtre Tauri (port `TauriWindow` étendu, permission `core:window:allow-set-fullscreen`). Si le plein écran est refusé (iPhone, refus du navigateur), le mode Présenter reste actif sans plein écran. | brief O4 ; `host-tauri.ts:53-56`, `:308-347` ; `capabilities/default.json` | DA-4 |
| 27 | F5 | Dans l'application (coque Tauri) : F5 lance la présentation, `preventDefault`. Dans le navigateur, F5 reste au navigateur (rechargement). Partout : Ctrl+Maj+Entrée (⌘+Maj+Entrée sous macOS). | brief (« tranche ») | DA-5 |
| 28 | Touches en présentation | Écoute en capture, avant le moteur. → ↓ Espace Pg suiv : page suivante (jamais de page ajoutée : `nextPage`, pas `nextOrAdd`). ← ↑ Pg préc : page précédente. Échap : quitter. Tab : fait revenir la petite barre et la focalise. K, P et Ctrl+Z restent au moteur. Espace ne déplace pas la vue. | brief O4 ; `main.ts:438-447` (le moteur et `pageShortcut` passent avant) ; `keys.ts:188-201` ; `engine.ts:1500-1501` | oui |
| 29 | Échap avec le plein écran du navigateur | Le navigateur prend Échap pour quitter le plein écran : la sortie du plein écran (`fullscreenchange`, et redimensionnement dans la coque) fait quitter la présentation. Comportement du navigateur non vérifié. | brief (« Échap la quitte ») | oui |
| 30 | Balayage | Couche transparente au-dessus de la scène, active quand l'outil n'est ni le laser ni le stylo. Glisser par `startPointerGesture`. Balayage : \|dx\| ≥ 80 px, \|dx\| ≥ 2 \|dy\|, en moins de 700 ms. Vers la gauche : page suivante ; vers la droite : précédente. Pas de pincement ni de déplacement de vue. | brief O4 ; coffre 0299 (`ui/pointer-gesture.ts:19`) | H2 (seuils) |
| 31 | Outil en présentation | À l'entrée : outil Main (la couche balaye), outil et `inkFade` d'avant gardés. Choisir le laser ou le stylo éphémère rend la scène au doigt ; un 2e tap sur l'outil actif revient au balayage. À la sortie : outil et `inkFade` d'avant rendus. | déduit de #30 | H2 |
| 32 | Petite barre | Îlot centré en bas : Page précédente, Pointeur laser, Stylo éphémère, Page suivante, Quitter la présentation. Boutons `IconButton`, côté ≥ 48 px. Elle apparaît d'un tap dans la bande basse de 64 px, au survol de cette bande (souris ou stylet) ou par Tab. Elle se cache 4 s après le dernier geste hors d'elle, et pendant un trait. | brief O4 (laser, stylo éphémère, quitter) ; règle « tactile first » | H1 |
| 33 | Vue en présentation | Page ajustée (`fitPage`) à l'entrée, après le passage en plein écran, à chaque page et à la sortie. Les îlots cachés ne réservent plus le haut (`fitTop`). | `engine.ts:270` ; `board-session.ts:366-376` | H2 |
| 34 | Présenter et autres modes | Grisé pendant l'annotation (`offInAnnotation`). Les touches sont ignorées pendant l'annotation. Un brouillon de profil est quitté par `leaveEditor` avant d'entrer. | `item-state.ts:122-128` ; `App.tsx:111-115`, `:519` | oui |
| 35 | Aide | Lignes ajoutées à la table unique `SHORTCUTS`. « Outils de classe » : Ctrl+Maj+O. « Pointeur laser » (`tool-laser`, groupe Outils) : K. Groupe « Présenter » : « Présenter » (Ctrl+Maj+Entrée, F5 dans l'application) ; « Page suivante » (→, ↓, Espace, Pg suiv) ; « Page précédente » (←, ↑, Pg préc) ; « Petite barre » (Tab) ; « Quitter la présentation » (Échap). « Stylo éphémère » : « P, puis Tab vers le panneau ». Échap partagé avec « Désélectionner » : exemption ajoutée au test des doublons (seul cas, comme `front`/`back`). | `shortcuts.ts:1` (DA-6 d'OG11) ; `shortcuts.test.ts:119-127` ; règle « chaque geste a son équivalent clavier, écrit dans l'Aide » | oui |
| 36 | Icônes | `toolbox` (Outils de classe), `wand-sparkles` (Pointeur laser, comme l'icône d'Excalidraw), `presentation` (Présenter) : Lucide @`7981a0798a`, existence vérifiée par `gh api`. `pen-fade` dessinée pour RoomBoard (tracé `pen` de Lucide et trois tirets décroissants, grille 24, trait 1,5, calage `-0.25`). Petite barre : `prev`, `next`, `close` existantes. | charte § Icônes ; `icons.ts:1-14` | H1 (porte visuelle) |
| 37 | Wasm et CLI | Aucun code Rust du cœur, aucun module Wasm touché : plafonds et marge (≥ 40 Ko) inchangés, mesurés avant et après. La CLI n'est pas touchée : aucune commande, aucun format ni champ d'état (`inkFade` est un réglage de l'appareil, les nouveaux ids vivent dans les profils, que la CLI ne lit pas : `git grep` vide dans `apps/cli/src`). | profil (CLI, D15) ; brief | oui |
| 38 | Essai navigateur | `scripts/essais/oh12-outils-classe-navigateur.mjs` : doigt (`touch` par le protocole du navigateur) puis clavier. Il réutilise `gestes.mjs` et `commun.mjs` sans copie et s'ajoute à la liste `--e2e` de `scripts/verifier.sh`. | profil ; brief ; constat `scripts/essais/gestes.mjs:1` | oui |

## 3. Carte d'impact

Le profil n'a pas de ligne « Surfaces d'impact ». Rubriques déduites du graphe et de la recherche texte : affichage,
saisie, moteur et rendu, persistance, coque, autres dépôts, CLI, tests, mentions.

### 3.1 Affichage (interface)

| endroit (chemin:ligne) | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/ui/App.tsx:92` (`Panel`), `:516-541` (`onShortcut`), `:566-571` (barres montrées), `:681` (`data-mode`) | oui | panneau `class-tools` ; Ctrl+Maj+O, Ctrl+Maj+Entrée, F5 ; présentation : barres vides, `data-mode="present"`, montage de `PresentLayer` et de la planche | V |
| `apps/web/src/ui/ClassToolsSheet.tsx` (nouveau) | oui | planche des vignettes | — |
| `apps/web/src/ui/PresentLayer.tsx` (nouveau) | oui | couche de balayage, bande basse, petite barre | — |
| `apps/web/src/ui/item-state.ts:19` (`ToolbarView`), `:65` (`ACTION_STATE`), `:110` (règle d'outil) | oui | `inkFade` ; état de `present` et `ephemeral-pen` ; nom et icône « Stylo éphémère » du bouton Stylo | V |
| `apps/web/src/ui/icons.ts:14`, `:211` (`TOOL_ICONS`), `:227` (`ACTION_ICONS`) | oui | 4 icônes, entrées de table | V |
| `apps/web/src/ui/tool-options.ts:14`, `:25`, `:45`, `:56` | oui | section `ink`, ouverte par défaut, stylo seul | V |
| `apps/web/src/ui/OptionsPanel.tsx` | oui | rendu de la section « Encre » (deux `RadioChoices`) ; panneau caché en présentation | S (ligne non relue) |
| `apps/web/src/ui/rb.css` | oui | planche, vignettes, petite barre, `[data-mode="present"]` ; employer `--rb-btn-m`, jamais `48px` en dur (constat `rb.css:203`) | V |
| `apps/web/src/ui/MenuBar.tsx:28` (`placeMenu`) | non | réutilisé tel quel | V |
| `apps/web/src/ui/Toolbar.tsx` | non | les nouveaux boutons passent par `itemState` et `iconFor` | V (`:4`, `:65`) |
| `apps/web/src/ui/HelpPanel.tsx` | non | lit `SHORTCUTS` | V |
| `apps/web/src/ui/ProfileEditor.tsx` | non | catalogue par `profile-edit.ts` | V (`:301`) |
| `apps/web/src/ui/SideBar.tsx`, `TabsBar.tsx`, `Island.tsx`, `island-place.ts`, `SelectionRow.tsx` | non | cachés par App en présentation | V |
| `apps/web/src/ui/RadioChoices.tsx`, `IconButton.tsx`, `pointer-gesture.ts:19` | non | réutilisés | V |

### 3.2 Saisie (clavier, gestes)

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/engine/input/keys.ts:205-217` (`AppShortcut`, `appShortcut`), `:268-281` (`ToolKeyChoice`, `TOOL_KEYS`) | oui | `class-tools` (Ctrl+Maj+O), `present` (Ctrl+Maj+Entrée) ; `k: "laser"` | V |
| `apps/web/src/ui/shortcuts.ts:9-90` | oui | lignes de l'Aide (#35) | V |
| `apps/web/src/engine/input/gesture.ts:6` | oui | `DrawTool` + `"laser"` | V |
| `apps/web/src/app/present.ts` (nouveau) | oui | touches de présentation en capture, F5 seulement si `f5` | — |
| `apps/web/src/main.ts:438-447` | non | l'ordre reste ; la présentation écoute en capture, avant | V |
| `apps/web/src/main.ts` (montage de l'App, ports Tauri) | oui | passe `present: { fullscreen, f5: ipc !== null }` | S (ligne non relue) |
| `apps/web/src/engine/input/router.ts:92`, `:386` | non | laser hors de `SWITCHABLE`, rôle `edit` | V |
| `apps/web/src/annotate-start.ts:71` | non | ni laser ni encre éphémère en annotation | V |

### 3.3 Moteur et rendu

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/engine/engine.ts:102` (`ToolFactories`), `:931-945` (outils), `:956-996` (image), `:1105` (`sink`), `:1237` (`setTool`) | oui | fabrique `laser?` facultative ; module d'effacement peint dans `frame`, boucle tenue tant qu'il vit ; « trait suivant » au `begin` ; effacement au changement de page ; dépendance `ephemeralInk?` | V |
| `apps/web/src/engine/fading-ink.ts` (nouveau) | oui | DA-3 | — |
| `apps/web/src/engine/tools/laser.ts` (nouveau) | oui | outil qui nourrit la traînée | — |
| `apps/web/src/engine/tools/pen.ts:88-126` | oui | branche éphémère au `close` (contour au module, pas de `CommitStroke`) | V |
| `apps/web/src/engine/tools/tool.ts:12-41` (`ToolContext`) | oui | `fading?` facultatif (les contextes des tests restent valides) | V |
| `apps/web/src/engine/item-style.ts:6-60` | oui | champ `inkFade`, défaut `"off"`, lecture tolérante (champ absent : défaut) | V |
| `apps/web/src/app/board-session.ts:361-398` | oui | `tools.laser`, `ephemeralInk: true` | V |
| `apps/web/src/engine/render/renderer.ts:33-47`, `canvas2d.ts:918`, `webgl2.ts:341` | non | `rgba` déjà peint (alpha prémultiplié, `webgl2.ts:184`) | V |
| `apps/web/src/engine/render/ink-trail.ts`, `trail-style.ts` | non | traînée `navigator.ink` seulement pour le rôle `ink` | V |
| `crates/roomboard-core`, `crates/roomboard-wasm` | non | aucun code Rust | V |

### 3.4 Persistance

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/toolbar.ts:100`, `:116` | oui | `laser` ; `class-tools`, `ephemeral-pen`, `present` ; schéma et `PROFILE_MINOR` inchangés | V |
| `apps/web/src/toolbar-profiles.ts:74-81`, `:149`, `:195` | oui | bouton « Outils de classe » dans les profils livrés | V |
| `apps/web/src/profile-edit.ts:189-206` | oui | catalogue : laser écarté des barres `annotation` | V |
| `apps/web/src/toolbar.ts:718` (`ACTION_REQUIRES`) | non | nouvelles actions sans capacité (constat ouvert `toolbar.ts:634` non aggravé) | V |
| `apps/web/src/device-settings.ts` | non | garde le JSON du style tel quel | V |
| format `.roomboard` (`crates/roomboard-core/src/format`), `app/board-io.ts`, `container-io.ts` | non | rien n'entre dans le document | V |

### 3.5 Coque (Tauri)

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/desktop/src-tauri/capabilities/default.json` | oui | `core:window:allow-set-fullscreen` (la lecture `is_fullscreen` est supposée dans `core:default`) | V / S |
| `apps/web/src/platform/host-tauri.ts:53-56`, `:308-347` | oui | `TauriWindow` : `setFullscreen`, `isFullscreen`, `onResized` | V |
| `apps/web/src/platform/fullscreen.ts` (nouveau) | oui | port et version navigateur | — |
| `apps/desktop/src-tauri/src/main.rs:610-632` | non | aucune commande neuve | V |
| `apps/desktop/src-tauri/tauri.conf.json` | non | — | V |
| `crates/roomboard-shell/src/lib.rs:402`, `tests/coque_c16.rs:53` | non (à garder verts) | ne filtrent que `fs:` et `opener:` | V |
| `scripts/controle-hors-ligne.mjs:177` | non (à garder vert) | `checkOpener` seulement | V |

### 3.6 Autres dépôts

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| roomflow2, roomflow2-web, roomflow-site | non | aucune surface commune | S |

### 3.7 CLI

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/cli/src` | non | ne lit ni profils ni tables d'outils (`git grep` vide) | V |
| `scripts/essais/cli-essai.mjs` | non (à garder vert) | — | V |

### 3.8 Tests et essais (une entrée non touchée = test à garder vert)

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/toolbar.test.ts:185` | oui (donnée) | liste exacte de `TOOL_TABLE` + `laser` | V |
| `apps/web/src/toolbar-profiles.test.ts:241`, `:246` | oui (donnée) | îlot `historique` et barre `simple` + bouton | V |
| `apps/web/src/profile-edit.test.ts:101` | oui (donnée) | catalogue de `outils` + `laser`, `class-tools`, `ephemeral-pen`, `present` | V |
| `apps/web/src/profile-edit.test.ts:289` | non | le laser est écarté de la barre d'annotation : reste vert | V |
| `apps/web/src/ui/shortcuts.test.ts:119-130` | oui (donnée) | `EXPECT` + nouveaux ids ; exemption `escape ↔ present-exit` | V |
| `apps/web/src/ui/icons.test.ts:127-128`, `app/toolbar-host.test.ts:90` | non | verts dès que tables, icônes et gestionnaires suivent | V |
| `apps/web/src/engine/zone-s6-banc.test.ts` | non | empreinte S6 : module d'effacement vide = aucun travail par image | V |
| `apps/web/src/engine/engine.test.ts`, `tools/pen.test.ts`, `ui/App.test.tsx:680-718`, `:1392` | non | fabriques et contextes facultatifs, barres inchangées | V |
| `scripts/essais/design-l2-navigateur.mjs:39-55`, `:545` | non | îlot historique plus large ; vérifier `apart` et `clashes` | V |
| `scripts/essais/c1-profils-navigateur.mjs` (profil simple) | non | — | V |
| `scripts/essais/oh12-outils-classe-navigateur.mjs` (nouveau), `scripts/verifier.sh:119-140` | oui | S1 à S6 | V |
| nouveaux tests unitaires : `class-tools.test.ts`, `fading-ink.test.ts`, `tools/laser.test.ts`, `app/present.test.ts`, `platform/fullscreen.test.ts`, `ClassToolsSheet.test.tsx`, `PresentLayer.test.tsx` | oui | — | — |

### 3.9 Mentions et documents

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `THIRD_PARTY_NOTICES.md:301-346` | oui | section « Code adapté d'Excalidraw (OH12, laser) » ; icônes Lucide `toolbox`, `wand-sparkles`, `presentation` | V |
| `docs/essais/taille-wasm.md` | non | mesure avant et après au rapport seulement | S |

### Effets de bord sur l'existant

- L'îlot « Annuler et vue » gagne un séparateur et un bouton (defaut, annotation) ; la barre gauche du profil simple, un bouton. Couvert par `toolbar-profiles.test.ts:241`, `:246` et S1.
- Le catalogue de l'éditeur propose 4 entrées de plus. Couvert par `profile-edit.test.ts:101` et S1.
- Le bouton Stylo change de nom et d'icône quand l'encre s'efface. Couvert par `item-state.test.ts` (nouveau cas) et S3.
- La section « Encre » s'ajoute au panneau du stylo. Elle est absente pour un trait sélectionné : `tool-options.test.ts` (nouveau cas, `sectionsFor` d'un `stroke`).
- K, Ctrl+Maj+O, Ctrl+Maj+Entrée et F5 (application seulement) sont pris. Couvert par `keys.test.ts`, `shortcuts.test.ts` et S5.
- Échap sert aussi à quitter la présentation (exemption du test des doublons). Couvert par `shortcuts.test.ts`.
- La boucle d'images reste allumée tant qu'une trace s'efface, puis s'arrête. Couvert par `engine.test.ts` (nouveau cas : la boucle s'arrête après le fondu) et l'empreinte S6.
- La coque gagne la permission `allow-set-fullscreen`. Couvert par `coque_c16.rs` et `lib.rs:402` (verts), puis un essai de plateforme sur le PC et le Mac.

### Chantiers en cours

- PR 94 (OG71, outil Tracé) : `gesture.ts`, `router.ts`, `keys.ts` (`TOOL_KEYS["9"]`), `toolbar.ts` (`TOOL_TABLE`), `shortcuts.ts`, `icons.ts`, `tool-options.ts`, `engine.ts`, `board-session.ts`, `canvas2d.ts`, `Toolbar.tsx`, `rb.css`, `THIRD_PARTY_NOTICES.md`. Elle ajoute un outil par les mêmes coutures : conflits attendus, simples, sur les mêmes lignes.
- PR 93 et worktree `feat/grille-ecole` (OG72) : `App.tsx`, `icons.ts`, `rb.css`, `THIRD_PARTY_NOTICES.md`, `scripts/verifier.sh`.
- PR 92 (OG90, imports lot 5) : `engine.ts`, `keys.ts`, `shortcuts.ts` (`text-edit` : Entrée seule, sans conflit de touche).
- PR 90 (OG41 lot 2, barre de l'objet) : `toolbar-host.ts`, `engine.ts`, `keys.ts`, `App.tsx`, `MenuBar.tsx`, `OptionsPanel.tsx`, `Toolbar.tsx`, `icons.ts`, `rb.css`, `shortcuts.ts`, `THIRD_PARTY_NOTICES.md`.
- PR 85 et worktree `personnalisation-2-outils-lot2b` (OG33 lot 2b) : `engine.ts`, `keys.ts`, `canvas2d.ts`, `Toolbar.tsx`, `shortcuts.ts`.
- Worktree `personnalisation-2-outils-m4` : `engine.ts`, `keys.ts`, `OptionsPanel.tsx`, `Toolbar.tsx`, `icons.ts`, `rb.css`, `shortcuts.ts`, `scripts/verifier.sh`.
- PR 82 et worktree `og45-integ` (OG45) : `toolbar.ts` (lecture des profils ; ce lot n'y touche que les tables).
- PR 88 et worktree `og70-wt` (OG70) : `scripts/verifier.sh` seulement.
- Worktrees `og89-boardlist`, `--T5`, `--T6` (OG89) : aucun fichier commun.
- Autre machine : aucun worktree donné par l'orchestrateur.

### Termes cherchés

- Graphe : `graphify query "where are toolbar tools, actions and keyboard shortcuts registered" --budget 800` ; `graphify affected "TOOL_TABLE"` ; `graphify affected "createPenTool"` ; `graphify query "fullscreen presentation mode page navigation keys" --budget 500` (rien de pertinent : aucun plein écran dans le code).
- Texte : `git grep -n -E '"F5"|F5|"k"|KeyK|KeyO|fullscreen|Fullscreen|requestFullscreen|set_fullscreen|setFullscreen|laser|éphém|ephemeral|Présenter|present' -- apps/web/src apps/desktop/src-tauri crates/roomboard-shell` (aucun laser ni plein écran ; seulement Ctrl+K, Alt+O du tableau et `navigator.ink`) ; `git grep -n 'addEventListener("keydown"|onKeyDown|keydown'` ; `grep -n 'shortcut|accelerator|global|fullscreen|F5|menu'` sur `main.rs`, `tauri.conf.json` et les capacités (vide) ; `git grep -n 'F11|f11'` ; `git grep -n 'allow-set-title|allow-destroy'` ; `git grep -n 'default.json|capabilities/'` ; `git grep -n -E 'parseProfile|TOOL_TABLE|ACTION_TABLE|profile' -- apps/cli/src` (vide) ; `grep -rn 'dataset\["tool"\]'` ; `grep -n 'catalog'` ; `grep -n 'beforeunload'` ; `npm view @excalidraw/laser-pointer` (1.3.2, MIT, sans dépendance) ; `gh api repos/lucide-icons/lucide/contents/icons/<nom>.svg?ref=7981a0798a` pour 32 noms (`laser-pointer` absent).
- Coffre : `chercher.js` sur « outils de classe pointeur laser stylo éphémère présenter », « raccourcis clavier », « plein écran Tauri », « stylo encre rendu canevas », « éditeur de profil registre », « Aide clavier gestes », « licence Excalidraw MIT ». Notes lues : 0273, 0294, 0298, 0299, 0305, 0312, 0314, 0324, 0328.

### Modules à réutiliser ou à étendre

| besoin du chantier | module existant (chemin:ligne) | interface appelée ou étendue | décision |
|---|---|---|---|
| connaître outils et actions, catalogue de l'éditeur | `apps/web/src/toolbar.ts:100`, `:116` ; `apps/web/src/profile-edit.ts:189` | `TOOL_TABLE.laser = { label: "Pointeur laser", choice: "laser" }` ; `ACTION_TABLE["class-tools" \| "ephemeral-pen" \| "present"]` ; `catalog(p, barId)` filtré par `BOARD_ONLY_TOOLS` pour les barres `annotation` | étendre |
| lancer un outil ou une action | `apps/web/src/app/toolbar-host.ts:13-14`, `:74` | `ToolbarHost.setTool(tool)`, `runAction(id)` ; `ACTIONS["class-tools"] = (t) => t.toggle("class-tools")`, `ACTIONS["present"] = (t) => t.present?.()`, `ACTIONS["ephemeral-pen"] = (t) => t.ephemeralPen?.()` ; `HostTargets.toggle` + `"class-tools"`, `present?()`, `ephemeralPen?()` | étendre |
| état, nom et icône d'un bouton | `apps/web/src/ui/item-state.ts:130`, `apps/web/src/ui/icons.ts` | `itemState(item, view)`, `iconFor(item, st.icon)` ; `ACTION_STATE.present`, `ACTION_STATE["ephemeral-pen"]`, règle d'outil sur `view.inkFade` | étendre |
| placer la planche | `apps/web/src/ui/MenuBar.tsx:28` | `placeMenu(anchor, list, view)` | réutiliser |
| ouvrir un panneau | `apps/web/src/ui/App.tsx:92`, `:472` | `Panel` + `"class-tools"` ; `toggle(p)` par `leaveEditor` | étendre |
| touches d'outil et d'application | `apps/web/src/engine/input/keys.ts:211`, `:273`, `:27` | `TOOL_KEYS.k = "laser"` ; `appShortcut` rend `"class-tools"` (Ctrl/⌘+Maj+O) et `"present"` (Ctrl/⌘+Maj+Entrée) ; `inEditable(target)` | étendre |
| lignes de l'Aide et infobulles | `apps/web/src/ui/shortcuts.ts:9`, `:118` | `SHORTCUTS` (+ lignes #35) ; `buttonShortcut(action)` | étendre |
| contour de l'encre éphémère | `apps/web/src/engine/tools/pen.ts:88-126` (`ctx.doc.newStrokeBuilder`) | `close()` : si `style().inkFade !== "off"` et `ctx.fading`, alors `ctx.fading.keep(outline, color, fade, now)` au lieu de `CommitStroke` | étendre |
| peindre ce qui s'efface | `apps/web/src/engine/render/renderer.ts:33-47` | `LiveStrokeView { outline, color: "rgba(…)" }` dans `drawLive` | réutiliser |
| boucle d'images | `apps/web/src/engine/engine.ts:999` | `loop.start()` ; arrêt seulement si `!fading.active(now)` | réutiliser |
| style courant gardé sur l'appareil | `apps/web/src/engine/item-style.ts:6`, `:29`, `:58` | `ItemStyle.inkFade`, `DEFAULT_ITEM_STYLE.inkFade = "off"`, `mergeItemStyle` | étendre |
| section du panneau | `apps/web/src/ui/tool-options.ts:45`, `:56`, `:25` ; `ui/RadioChoices.tsx` | `BY_TOOL.pen` + `"ink"` ; `BY_KIND.stroke` sans `"ink"` ; `OPEN_BY_DEFAULT` + `"ink"` ; `RadioChoices` | étendre, réutiliser |
| changer de page sans en ajouter, ajuster | `apps/web/src/engine/engine.ts:268`, `:365`, `:270` | `nextPage()`, `prevPage()`, `fitPage()` (jamais `nextOrAdd`) | réutiliser |
| glisser au pointeur (balayage) | `apps/web/src/ui/pointer-gesture.ts:19` | `startPointerGesture(e, { accept, move, finish })` | réutiliser |
| bouton à icône et infobulle | `apps/web/src/ui/IconButton.tsx` | `IconButton` | réutiliser |
| fenêtre Tauri | `apps/web/src/platform/host-tauri.ts:53`, `:308` | `TauriWindow` + `setFullscreen(on: boolean): Promise<void>`, `isFullscreen(): Promise<boolean>`, `onResized(cb): Promise<() => void>` ; `loadTauriPorts` les branche sur `getCurrentWindow()` | étendre |
| plein écran du navigateur | aucun (`fullscreen` absent du code) | `platform/fullscreen.ts`, DA-4 | nouveau module |
| effacement partagé laser et encre | aucun (`laser`, `fade`, `éphém` absents ; `ink-trail.ts` = pointe système, autre chose) | `engine/fading-ink.ts`, DA-3 | nouveau module |
| outil laser | aucun | `engine/tools/laser.ts` : `createLaserTool(ctx): GestureTool` (`begin`/`extend` → `ctx.fading.trail(id, x, y, now)`, `close` → `endTrail(id)`, `live()` → `NO_LIVE`, `active()` → faux) | nouveau module |
| registre et planche | aucun (« outils de classe » absent) | `class-tools.ts`, `ui/ClassToolsSheet.tsx`, DA-1 | nouveau module |
| présentation | aucun (`present`, `Présenter` absents) | `app/present.ts`, `ui/PresentLayer.tsx`, DA-6 | nouveau module |
| essai | `scripts/essais/gestes.mjs:46` (`touchDrag`), `:76` (`tapAt`), `:110` (`pixelAt`), `:125` (`saved`), `:132` (`readState`) ; `commun.mjs:103` (`item`), `:140` (`islandBoxes`) ; `nettete.mjs` | import, jamais de copie | réutiliser |

Constats ouverts des zones touchées : `toolbar.ts:634` (non aggravé : aucune capacité) ; `rb.css:203` (ne pas
ajouter de `48px` en dur) ; `annotation-page.ts:35` (non concerné : `inkFade` n'est pas publié en annotation) ;
`gestes.mjs:1` (l'essai importe, ne copie pas).

## 4. Hypothèses à revoir

### Niveau 1 — visibles des utilisateurs ou difficiles à défaire

- **H1-1 (#7)** Bouton « Outils de classe » en bas à gauche, dans l'îlot « Annuler et vue », pas dans la barre du haut. Autre choix : la barre d'outils, au prix d'une compaction sous 48 px à 1 280 px.
- **H1-2 (#8)** Pas de reprise des profils enregistrés : un profil personnalisé d'avant ce lot n'a pas le bouton (Ctrl+Maj+O, l'éditeur ou « Remettre à zéro » le donnent).
- **H1-3 (#9, #36)** Planche, vignettes et icônes : icône 48 px (trait 3 px à l'écran, proportionnel) ; `wand-sparkles` pour le laser ; `pen-fade` dessinée. Porte visuelle de fin de lot, avec la netteté § 10.
- **H1-4 (#22)** `inkFade` est gardé sur l'appareil : le stylo éphémère reste choisi d'une séance à l'autre, signalé par le nom et l'icône du bouton Stylo.
- **H1-5 (#24)** Section « Encre » : mots « Reste », « S'efface seule », « 3 s », « 10 s », « 30 s », « Au trait suivant », ouverte par défaut.
- **H1-6 (#32)** Petite barre à 5 boutons (Page précédente et Page suivante en plus du brief), qui se cache après 4 s.

### Niveau 2 — les autres

- **H2-1 (#11)** Ctrl+Maj+O est pris à Chrome et Firefox (favoris) par `preventDefault` : à vérifier sur le PC, dans les deux navigateurs.
- **H2-2 (#12)** Laser : rayon 4 px d'écran, halo à 25 %.
- **H2-3 (#14)** Paume sans effet avec le laser.
- **H2-4 (#15, #23)** Ni laser ni encre éphémère en annotation du bureau.
- **H2-5 (#19)** Fondu d'opacité de 1 s pour l'encre éphémère (plutôt qu'un amincissement comme le laser).
- **H2-6 (#20)** « Au trait suivant » = le prochain geste, quel que soit l'outil.
- **H2-7 (#21)** Effacement au changement de page ou d'onglet, pas au changement d'outil.
- **H2-8 (#30)** Seuils du balayage : 80 px, rapport 2, 700 ms.
- **H2-9 (#31)** Outil Main à l'entrée en présentation ; outil et encre d'avant rendus à la sortie.
- **H2-10 (#33)** Page ajustée à chaque entrée, page et sortie ; la vue d'avant n'est pas rendue.
- **H2-11 (#26)** WebView2 (Windows) : `preventDefault` sur F5 empêche le rechargement ; `core:default` couvre `is_fullscreen`. Non vérifié, essai de plateforme sur le PC et le Mac.

## 5. Décisions d'architecture

**DA-1 — Registre des outils de classe.**
Contexte : la boîte doit accueillir les lots B à F sans être refaite, et l'éditeur de profil doit proposer les mêmes outils.
Décision : `class-tools.ts` exporte `CLASS_TOOLS: readonly ClassTool[]`, avec `ClassTool = { readonly item: ToolItem; readonly hint?: string }` (`item.kind` vaut `"tool"` ou `"action"`, l'id renvoie à `TOOL_TABLE` ou `ACTION_TABLE`), et `classToolItems(): readonly ToolItem[]`. `ClassToolsSheet` (props `{ view: Accessor<ToolbarView>; host: Pick<ToolbarHost, "setTool" | "runAction">; anchor(): HTMLElement | null; close(refocus: boolean): void }`) rend ces éléments par `itemState` et `iconFor`.
Conséquences : un test lie chaque entrée à une table, une icône et un gestionnaire. Un outil neuf = 4 lignes, sans toucher la planche.

**DA-2 — Laser par adaptation MIT, pas de paquet npm.**
Contexte : `@excalidraw/laser-pointer` 1.3.2 (MIT, sans dépendance) donne le contour à rayon décroissant ; le dépôt adapte d'habitude le code d'Excalidraw.
Décision : copier et adapter le calcul du contour (rayon par point, 1 000 ms) dans `fading-ink.ts`, avec la mention MIT en tête et dans `THIRD_PARTY_NOTICES.md`. Aucune dépendance ajoutée.
Conséquences : une copie à tenir soi-même, aucune ligne de lockfile. Revenir au paquet ne change que ce fichier.

**DA-3 — Module partagé `engine/fading-ink.ts`.**
Contexte : le laser et le stylo éphémère s'effacent seuls, hors du document et de l'historique, avec le même dessin.
Décision : `createFadingInk(): FadingInk`, avec `trail(id: number, x: number, y: number, now: number): void`, `endTrail(id: number): void`, `keep(outline: Float32Array, color: string, fade: "3" | "10" | "30" | "next", now: number): void`, `nextStroke(now: number): void`, `clear(): void`, `live(now: number, zoom: number): readonly LiveStrokeView[]`, `active(now: number): boolean`. Il est tenu par le moteur et passé aux outils par `ToolContext.fading?`.
Conséquences : aucun changement de rendu ni de Wasm. Coût nul quand il est vide (empreinte S6).

**DA-4 — Port de plein écran.**
Contexte : le plein écran se demande différemment dans le navigateur et dans la coque. Dans la coque, l'API du navigateur ne remplit que la fenêtre (non vérifié).
Décision : `platform/fullscreen.ts` : `FullscreenPort { enter(): Promise<boolean>; exit(): Promise<void>; onLeave(cb: () => void): () => void }`, `webFullscreen(doc: Document)` et `tauriFullscreen(win: Pick<TauriWindow, "setFullscreen" | "isFullscreen" | "onResized">)`. Permission `core:window:allow-set-fullscreen` ajoutée.
Conséquences : `false` rendu = présentation sans plein écran. Une permission de fenêtre de plus pour la page (moindre que tout `core:window`).

**DA-5 — F5 seulement dans l'application, Ctrl+Maj+Entrée partout.**
Contexte : dans le navigateur, F5 recharge la page. PowerPoint en ligne et Google Slides évitent F5 seul (non vérifié). Sous macOS, F5 demande Fn.
Décision : la présentation prend F5 seulement si `present.f5` est vrai (coque, `ipc !== null` dans `main.ts`). Ctrl+Maj+Entrée (⌘+Maj+Entrée, comme « Lire à partir du début » de PowerPoint Mac) marche partout. L'Aide écrit « F5 dans l'application ».
Conséquences : aucun rechargement détourné dans le navigateur ; deux touches à apprendre. On peut ajouter F5 au navigateur plus tard sans rien retirer.

**DA-6 — Contrôleur de présentation.**
Contexte : la présentation mêle l'interface (cacher, petite barre), le plein écran, les touches et l'outil.
Décision : `app/present.ts` : `createPresenter(deps: { screen: FullscreenPort; engine: () => Pick<Engine, "tool" | "setTool" | "nextPage" | "prevPage" | "fitPage" | "itemStyle" | "adoptItemStyle">; f5: boolean }): Presenter`, avec `Presenter { active(): boolean; enter(): void; exit(): void; key(e: KeyboardEvent): boolean; swipe(dir: "next" | "prev"): void; onChange(cb: (on: boolean) => void): () => void }`. `ui/PresentLayer.tsx` porte la couche de balayage, la bande basse et la petite barre. App pose `data-mode="present"`.
Conséquences : la logique se teste sans DOM. App reste le seul lieu qui décide ce qui est montré, comme pour l'annotation.

## 6. Scénarios d'acceptation

Joués dans Chromium par `scripts/essais/oh12-outils-classe-navigateur.mjs`, fenêtre 1 280 × 900 : au doigt (`touch`) d'abord, au clavier ensuite. La couche vive se lit par capture (`pixelAt`), pas sur `#scene`.

- **S1 — La boîte.** Au doigt : taper « Outils de classe » en bas à gauche. La planche montre 3 vignettes de 120 px (Pointeur laser, Stylo éphémère avec « l'encre qui s'efface seule », Présenter). Taper hors d'elle : fermée. Rouvrir, taper « Pointeur laser » : planche fermée, `#stage[data-tool="laser"]`. Au clavier : Ctrl+Maj+O ouvre, focus sur la 1re vignette. →, → : focus sur Présenter. ← puis Entrée : le stylo éphémère est choisi. Ctrl+Maj+O, puis Échap : fermée, focus rendu. Éditeur de profil : ajouter « Pointeur laser » à la barre d'outils, enregistrer, recharger : le bouton est là. Sa barre d'annotation ne le propose pas. La barre d'outils tient sur une ligne, boutons de 48 px, aucun îlot ne se chevauche (`clashes`).
- **S2 — Le pointeur laser.** Au clavier, K : `data-tool="laser"`. Au doigt, glisser sur la page : du rouge sous le trait aussitôt, plus aucun 1,5 s après. `data-version` inchangé, « Annuler » grisé. Enregistrer (`saved`), relire par la CLI (`readState`) : aucun élément.
- **S3 — Le stylo éphémère.** P, puis Tab jusqu'à la section « Encre », « S'efface seule », puis « 3 s ». Le bouton Stylo s'appelle « Stylo éphémère ». Au doigt, écrire un trait : visible à 1 s, effacé à 4,5 s. Choisir « Au trait suivant », écrire le trait A : encore là à 5 s. Écrire le trait B : A disparu 1,2 s après, B reste. Doigt posé (trait en cours), Ctrl+S, puis relâcher : le fichier relu n'a aucun trait, `data-version` n'a pas bougé. Changer de page : plus rien d'éphémère. Choisir « Reste » : un trait reste et s'enregistre (1 élément).
- **S4 — Présenter, au doigt.** Document de 3 pages. Taper « Outils de classe », puis « Présenter » : `.rb-layout[data-mode="present"]`, aucun îlot (`islandBoxes` vide), `document.fullscreenElement` non nul (repli noté s'il est refusé). Balayer de droite à gauche : page 2 ; de gauche à droite : page 1. Taper la bande basse : petite barre de 5 boutons ≥ 48 px. Taper « Pointeur laser », glisser : du rouge, toujours page 1. Retaper le laser : le balayage revient. Taper « Quitter la présentation » : îlots revenus, outil d'avant rendu.
- **S5 — Présenter, au clavier.** Ctrl+Maj+Entrée : présentation. →, Espace, Pg suiv : pages 2 puis 3. → sur la dernière : toujours 3 pages (`pageCount` inchangé). ←, ↑, Pg préc : retour. Tab : la petite barre a le focus. K : laser. Échap : sortie, barres revenues. F5 n'est pas joué dans le navigateur (DA-5) ; la ligne de l'Aide dit « F5 dans l'application ».
- **S6 — Aide et netteté.** ? ouvre l'Aide avec « Outils de classe — Ctrl+Maj+O », « Pointeur laser — K », le groupe « Présenter » et « Stylo éphémère ». Captures à dpr 2 : planche, petite barre, section « Encre ». Netteté § 10 sur l'icône d'une vignette et sur `toolbox` dans l'îlot : bords en pixels pleins. Tailles Wasm avant et après, identiques.

## 7. Hors périmètre

- Lots B à F (rideau, projecteur, loupe, minuteur, dés, tirage, note collante, formes reconnues, photo d'une zone, enregistrement vidéo) ; lot G abandonné (Jérôme, réponse 1).
- Laser et stylo éphémère dans la fenêtre d'annotation du bureau ; F5 dans le navigateur.
- Reprise en mémoire des profils enregistrés ; entrées du menu ☰.
- Couleur et taille du laser réglables ; diapositives par cadres (chapitre 7) ; import du rideau et du projecteur ActivInspire (chapitre 10).
- Essais de plateforme (WebView2 sous Windows, WKWebView sous macOS, iPad) : hors des tests de la VM, à mener sur le PC et le Mac (H2-1, H2-11).
- Résoudre les conflits des PR 85, 90, 92, 93 et 94 : chacune garde sa zone ; ce lot se rebase sur `main` au moment de fusionner.
- Autres dépôts : aucun.

## 8. Portes immédiates

Aucune.
