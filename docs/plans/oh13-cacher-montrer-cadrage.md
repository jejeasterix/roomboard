# Cadrage — oh13-cacher-montrer (RoomBoard, chapitre 5, lot B : Rideau, Projecteur, Loupe)

## 1. Demande et gabarit

Donner au professeur un rideau, un projecteur et une loupe jouables au doigt puis au clavier ; le rideau et le projecteur
sont enregistrés avec la page (décision 0342) et lus depuis les fichiers ActivInspire et .iwb quand la page les décrit.

Gabarit : `chantier` (40 questions au plus ; 36 tranchées). Estimation : **12 tâches** (liste en fin de section 5).

## 2. Décisions

| # | point | décision | source | réversible ? |
|---|---|---|---|---|
| 1 | Où vivent rideau et projecteur | Dans le document, par page, enregistrés avec elle ; rouvrir le fichier les remet où ils étaient. La loupe reste un outil de la séance. | coffre `02_Decisions/0342` (« Enregistrer avec la page comme activ inspire ») ; brief | non (format) |
| 2 | Où et sous quelle forme, le rideau | **Hors du tableau `pages`** : une racine neuve du document Yrs, `covers` (`Y.Map`), clé = id de la page, valeur `Y.Map` `{ curtain?, spotlight? }` ; `curtain` = `Y.Map` `top`, `bottom`, `left`, `right` (unités de page). Un bord absent = le bord de l'écran ; clé absente = pas de rideau. Zone couverte = le rectangle entre les quatre bords. Rideau lancé : aucun bord, toute la vue couverte quel que soit le zoom. Hors de la portée de l'historique (`pages`, `meta`, `assets`) : aucune commande suivie (`MovePage`, `RemovePage`, `DuplicatePage`, annuler, rétablir) ne peut le ramener à un ancien état (DA-2). Toujours enregistré avec le fichier (`document.ybin` = état Yrs complet), retrouvé par l'id de la page, stable (DA2 de `MovePage`). | ActCraft `features/include/actcraft/features/curtain.h` (quatre bords mobiles) ; OpenBoard `ub:curtain` = un rectangle (#13) ; `history.rs:28-30` (portée) ; `commands.rs:1905-1912` (`MovePage` : retrait puis réinsertion suivis, `reinsert_kept`) ; `grid.rs:1` (Y.Map, lecture tolérante) | non (format) |
| 3 | Forme du projecteur | Même entrée `covers[page]`, clé `spotlight`, `Y.Map` : `shape` (`"round"` ou `"rect"`), `x`, `y`, `w`, `h` (unités de page, coin haut gauche), `shade` (0,3 à 1, défaut 0,75). Rond = cercle (`w = h`). Valeur inconnue de `shape` : lue rond et gardée. | brief (O6) ; ActCraft `core/include/actcraft/core/model.h:591` (rond, carré) ; U3 de 0304 (valeur inconnue gardée) | non (format) |
| 4 | Version du format | `formatVersion` 1 et `schema` 1 inchangés ; champs facultatifs : un fichier ancien s'ouvre sans erreur (sans rideau) ; une version ancienne garde les clés inconnues (état Yrs complet). Test d'aller-retour obligatoire : écrire, enregistrer, rouvrir, relire ; ouvrir un fichier sans les champs. | `crates/roomboard-core/src/format/mod.rs:17`, `element.rs:14` ; précédent `02_Decisions/0304` (champ `mode`) | oui |
| 5 | Commandes du cœur | `SetCurtain { page, curtain: Option<Curtain> }` et `SetSpotlight { page, spotlight: Option<Spotlight> }` ; `None` retire ; même valeur : aucune écriture (D38) ; valeur non finie, `w`/`h` ≤ 0, `shade` hors [0,3 ; 1] : `CommandError::BadCover`. | patron `SetPageMode` (`commands.rs:46`, `:1847`) et `SetGrid` (`commands.rs:154`) | oui |
| 6 | Annulation (`Ctrl+Z`) | Rideau et projecteur n'entrent **jamais** dans l'annulation : ni pose, ni retrait, ni déplacement, ni par ricochet d'une commande de page. Double garde : racine `covers` hors de la portée de l'historique (#2) et transaction sans origine (`transact_untracked`) ; version incrémentée. Tests Rust : (a) poser un rideau, `MovePage`, tirer le rideau, annuler : la page revient à son rang, le rideau garde la position tirée ; (b) `RemovePage` puis annuler : la page revient avec son rideau ; (c) trait, rideau tiré, annuler : le trait part, le rideau reste. Voir DA-2. | `history.rs:1-5`, `:28-30` ; `document.rs:619` ; `commands.rs:1905-1912` ; précédent laser `02_Decisions/0354` | oui |
| 7 | Onglet modifié | Écrire le rideau ou le projecteur marque l'onglet modifié (la version monte) : fermer sans enregistrer le demande. | conséquence de #1 et #6 | oui — à revoir H1-3 |
| 8 | Quand écrire | Pendant un glisser, la position vit dans la couche (TS) ; une seule écriture au relâché. Au clavier : une écriture par appui. | règle « un geste = une étape » (`history.rs:3`) transposée | oui |
| 9 | Vue de page | `PageView` gagne `curtain: CurtainView \| null` et `spotlight: SpotlightView \| null` (Rust et TS) ; champ illisible : `null`, jamais une page illisible. | `element.rs:88`, `apps/web/src/core/api.ts:475` ; U3, G4 | oui |
| 10 | Copier, retirer une page | `DuplicatePage` recopie l'entrée `covers` sous l'id neuf, dans sa commande (écriture hors historique : annuler la copie laisse une entrée orpheline). Une entrée dont la page n'existe plus est ignorée à la lecture et gardée (annuler `RemovePage` la retrouve). | conséquence de #2 ; `commands.rs:55` | oui — à revoir H2-1 |
| 11 | Flux BoardList (lecteurs → page) | Deux codes neufs juste après `OP_PAGE` : `OP_CURTAIN = 15` (`15, masque des bords présents, top, bottom, left, right`) et `OP_SPOTLIGHT = 16` (`16, forme, x, y, w, h, ombre×1000`) ; 1 à 14 sont pris. `board::Page` gagne `curtain` et `spotlight` ; la page les pose par `SetCurtain`/`SetSpotlight` à l'import. | `crates/roomboard-formats/src/board.rs:17-48` (codes 1 à 14), `board.rs:284` (`Page`) | oui |
| 12 | Ce qu'on lit d'ActivInspire | Rideau lu seulement si la propriété 27 (outils de la page) vaut 1 ; projecteur seulement si elle vaut 2. Rideau : bord du haut = propriété 13 × échelle de la page, autres bords absents ; la propriété 12 n'est pas lue. Projecteur : cadre = propriété 18 × échelle ; 16 = 1 rond, 16 = 2 rectangle ; toute autre valeur (3, 4…) : rond, avec l'avis « projecteur non lu » (formes « pleines » hors périmètre) ; ombre par défaut. Propriété 27 à 0, 3 ou absente : rien et **plus d'avis**, sauf si la propriété 13 ≠ 0 (distance mémorisée, perdue) : l'avis « rideau non lu » reste (1 page sur 121 dans les fichiers réels). 27 d'une autre valeur : avis « rideau non lu » gardé. Voir DA-3. | sonde jetable sur les 5 `.flipchart` de `~/telechargements-roomboard` (121 pages) ; ActCraft `formats/src/flipchartids.h:90-97` et H7-16 ; `PageToolsMode` de `model.h:575` | oui — à revoir H1-1 |
| 13 | Ce qu'on lit d'un .iwb / .ubz | `ub:curtain` : `x`, `y` = **centre**, `width`, `height`, `transform` = matrice de scène → rectangle couvert ; un bord à moins de 2 unités du bord de page devient « bord de l'écran » (aide `covers`). Un rideau par page ; un second, ou un rideau tourné : avis « rideau non lu » gardé. « Révélateur » (`board/read.rs:98`) inchangé. | OpenBoard `src/adaptors/UBSvgSubsetAdaptor.cpp:3003-3059` (lu le 29/11 ; fait du format seulement, aucun code repris, GPL) ; `board/read.rs:1124` (`ignored`), `:1262` (`covers`) | oui |
| 14 | Miniatures, export PDF, export .iwb / .ubz | Montrent la page **sans** rideau ni projecteur : la miniature (`renderPageThumb`) et l'export ne peignent que le contenu ; l'export .iwb / .ubz n'écrit pas le rideau (hors périmètre). Tests négatifs : export PDF d'une page à rideau = même contenu que sans (`pdf-export.test.ts`) ; flux écrit par `board-io.ts` sans code 15 ni 16 (`board-io.test.ts`). | ActivInspire n'imprime pas le rideau (supposé) ; `apps/web/src/app/workspace.ts:825`, `app/pdf-export.ts:160`, `apps/cli/src/exporter.ts`, `app/board-io.ts:454` | oui — à revoir H2-10 |
| 15 | Couche commune | Une seule couche `CoverLayer` dans `.rb-stages`, au-dessus des deux canvas de `#stage`, sous la couche des instruments (`.rb-instruments`, z 1, insérée après), la barre de l'élément (z 3) et l'anneau de gomme (z 2). Montée à la main, comme `InstrumentLayer`. Ordre interne : loupe, ombre du projecteur, rideau, puis les commandes (poignées, pastille, anneau). Aucune en annotation du bureau. | brief (« une seule couche ») ; `apps/web/src/ui/InstrumentLayer.tsx:1-10` ; `rb.css:309`, `:621`, `:759` ; `App.tsx:886` | oui |
| 16 | Ce qui reste caché | La loupe passe sous le rideau et l'ombre : ce qui est caché le reste, même grossi. | règle du lot (« cacher ») ; conséquence de #15 | oui |
| 17 | Appuis sur la zone couverte | La zone couverte du rideau et l'ombre du projecteur refusent seulement l'**écriture** : un appui d'un doigt, d'un stylet ou de la souris avec un outil qui dessine, efface ou pose ne fait rien. Elles relaient au moteur, comme `InstrumentLayer.tsx:220-225` : la molette (`engine.wheel`), le pincement et le glisser à deux doigts (zoom et déplacement de la vue, `router.ts:274`), le glisser de l'outil Main et `Espace` + glisser (page Infini avec un projecteur : la vue se déplace). La zone découverte reste à la page (on écrit sous le rideau découvert). Glisser **dans** la zone éclairée ou dans la loupe les déplace. | brief ; planche 2 d'OH7 (« Glisser dedans : déplacer ») ; ActCraft `curtainBlocksTheStylus` ; `InstrumentLayer.tsx:220-225` | oui — à revoir H1-4 |
| 18 | Pointeur laser | Outil laser actif : zone couverte et ombre laissent passer l'appui ; la traînée reste dessous (cachée par le rideau, assombrie par l'ombre). Changer d'outil ne retire rien. | brief (« ne gêne pas le laser ») ; `PresentLayer.tsx:35` (laser, stylo) | oui — à revoir H2-2 |
| 19 | Mode « Présenter » | Poignées, zone éclairée, loupe et leurs barres passent au-dessus de la couche de balayage (`.rb-present-swipe`, z 30) ; le reste du rideau et de l'ombre laisse passer le balayage (page suivante). Un outil de la couche qui a le focus prend flèches et Échap avant `presenter.key` : premier Échap = ranger l'outil, second = quitter. Page suivante : on voit le rideau de cette page. | `rb.css:749-751` ; `App.tsx:676` ; `02_Decisions/0353` | oui |
| 20 | Touche du rideau | `Alt+R` (⌥R sous macOS, lu par `e.code`) partout ; `Ctrl+Maj+R` en plus, **dans l'application seulement** (⌘+Maj+R sous macOS, Ctrl ou ⌘ comme `orderKey`, `keys.ts:181`) : dans le navigateur elle recharge la page et reste au navigateur (même choix qu'OH12 pour F5). | brief ; `02_Decisions/0353` ; `keys.ts:181` | oui |
| 21 | Touches du projecteur et de la loupe | `Alt+P` projecteur, `Alt+L` loupe, partout. Lettres lues par `e.code` (Option+lettre donne un signe sous macOS), refus hors champ, en composition, avec Ctrl ou Maj. Raison : `Ctrl+Maj+O` (projecteur d'ActivInspire) ouvre déjà la boîte ; les lettres seules libres (F, W, X, Y, Z) n'ont pas de sens ; M et B sont réservées, N est prise par OH46 ; `Alt+R`, `Alt+P`, `Alt+L` sont libres dans `shortcuts.ts` et `keys.ts`. | `apps/web/src/ui/shortcuts.ts:20-125` ; `engine/input/keys.ts:268` (patron OG23), `:314` ; diff de `feat/oh46-maths` (N) | oui |
| 22 | Touches du rideau focalisé | Au lancement, le focus va sur la poignée du haut. Ordre du `Tab` : haut, droite, bas, gauche ; `Maj+Tab` à rebours ; après le dernier bord, le focus sort de la couche comme `focusNext` (`InstrumentLayer.tsx:263-270`), sans boucler. Flèches de l'axe du bord focalisé : 20 px d'écran, `Maj` : 100 px ; `Maj+F10` ou `Menu` : sa barre ; `Échap` : retirer. | brief (« les flèches déplacent son bord par pas ») ; patron `INSTRUMENT_GESTURES` (`shortcuts.ts:137`) ; `objectMenuKey` (`keys.ts:106`) | oui — à revoir H2-3 |
| 23 | Touches du projecteur focalisé | Flèches : déplacer (Maj : grand pas) ; `+`/`−` (et `=`, `-`) : taille ×1,1 ou ÷1,1 ; `Ctrl+flèches` : largeur, hauteur (rectangle) ; `F` : forme ; `Échap` : retirer ; `Maj+F10` ou `Menu` (`objectMenuKey`, `keys.ts:106`) : sa barre (curseur « Ombre » aux flèches), Échap y rend le focus au projecteur. Touches prises seulement quand il a le focus. | brief (flèches, + et −, une touche de forme, Échap) ; `INSTRUMENT_KEYS` (`InstrumentLayer.tsx:48`) ; `keys.ts:106` | oui |
| 24 | Touches de la loupe focalisée | Flèches : déplacer ; `+`/`−` : ×2, ×3, ×4 ; `Ctrl+↑`/`Ctrl+↓` : taille (équivalent du bord tiré) ; `Échap` : retirer. | brief ; règle « chaque geste a son équivalent clavier » | oui — à revoir H2-4 |
| 25 | Gestes du rideau | Quatre poignées violettes, cible de 48 × 48 px chacune, une par bord. Place : sur le bord, au milieu de sa partie visible, puis glissée le long du bord jusqu'au premier endroit libre des obstacles (îlots, barres de média, panneaux ; en Présenter, bande basse de 64 px et petite barre, `rb.css:751-752`) ; un bord à l'écran garde sa poignée à 8 px en dedans de la zone libre (en Présenter, la poignée du bas monte au-dessus de la bande). Un appui à moins de 24 px du bord, n'importe où le long de lui, le prend aussi. Il reste là où on le lâche. Petite barre « Ranger le rideau » placée par `placeObjectBar` (#37). | brief ; ActCraft `curtain.h` (`kGrabMargin = 24`) ; planche 2 d'OH7 (poignée violette) ; `rb.css:113` (îlots z 2), `:751-752` | oui |
| 26 | Gestes du projecteur | Glisser dedans : déplacer ; poignée du bord (rond : point à 45° en bas à droite ; rectangle : coin bas droit ; cible 48 px, déplacée au coin libre suivant si un obstacle la couvre) : agrandir ; barre collée par `placeObjectBar` (#37) : pastille de forme (rond / rectangle, 48 px), curseur « Ombre » (30 % à 100 %, 48 px de haut), « Ranger » (48 px). | brief ; planche 2 d'OH7 | oui |
| 27 | Gestes de la loupe | Glisser dedans : déplacer ; pincer à deux doigts dedans : ×2, ×3, ×4 par paliers ; poignée du bord (48 px) : rayon de 60 à 300 px d'écran (défaut 120) ; bouton « Fermer » (48 px) sur l'anneau. Position en px d'écran ; elle reste au changement de page et suit le zoom (elle grossit ce qui est dessous). | brief (O7) ; `02_Decisions/0368` (outil de séance en mémoire, par onglet) | oui |
| 28 | Rendu de la loupe | Repeint par le peintre de contenu (`paintContent`, même dessin que l'écran) dans un canvas rond, au zoom × grossissement : net. Repli si un pas dépasse 16 ms au banc : copie agrandie du canvas de scène. | `apps/web/src/app/thumbnail.ts:1-5` ; netteté § 10 de `docs/plans/design-cadrage.md` | oui — à revoir H2-5 |
| 29 | Rideau et projecteur sur une même page | Permis ensemble ; le rideau passe au-dessus. | aucune source ; défaut le plus simple | oui — à revoir H2-6 |
| 30 | Page « Infini » | Mêmes règles : bords absents = bords de l'écran ; le projecteur suit le contenu. | #2 | oui |
| 31 | Boîte « Outils de classe » | Trois lignes de `CLASS_TOOLS` (onglet « Classe ») : actions `curtain`, `spotlight`, `magnifier` dans `ACTION_TABLE`, gestionnaires `ACTIONS`, icônes. La planche n'est pas touchée. La vignette est appuyée (`aria-pressed`) quand l'outil est posé ; un second toucher le retire. Libellés : « Rideau », « Projecteur », « Loupe ». | `02_Decisions/0352` ; `apps/web/src/class-tools.ts:19` ; `02_Decisions/0340` (vocabulaire) | oui |
| 32 | Icônes | Lucide trait 1,5 : `blinds` (rideau), `flashlight` (projecteur), `zoom-in` (loupe), lues à la révision de Lucide déjà citée (`7981a0798a`). | `apps/web/src/ui/icons.ts:228` ; `02_Decisions/0290` | oui — à revoir H2-7 (noms à vérifier) |
| 33 | Éditeur de profil | Les trois actions y apparaissent par les tables, sans capacité requise ; aucun profil livré ne change. | `02_Decisions/0352` (« la planche et l'éditeur lisent les mêmes tables ») | oui |
| 34 | Aide (`?`) | Trois lignes dans `SHORTCUTS` (groupe « Outils ») et une table `COVER_GESTURES` (forme `GridGesture`, doigt puis clavier) montrée sous « Rideau, projecteur et loupe ». Ajouter, ne rien réécrire. | `shortcuts.ts:9`, `:137` ; brief (« écrit dans la PR et dans l'Aide ») | oui |
| 35 | Couleurs | Rideau : bleu nuit de la charte `#182946`, opaque ; poignées et anneau violets `#6044EB` ; ombre noire à l'opacité réglée ; barres au style de `rb-instrument-bar`. Signalé pour la porte visuelle. | `docs/design/charte.md` ; § 7 d'OH7 ; `rb.css:757` | oui |
| 36 | Défaut E5 (barre de l'élément qui recouvre ce qu'on découvre) | Non corrigé ; la couche reste sous la barre de l'élément : pas aggravé. | brief | oui |
| 37 | Barres du rideau et du projecteur | Posées par `placeObjectBar` (`apps/web/src/ui/island-place.ts:215`), comme `ObjectBar.tsx:147` et `InstrumentBar.tsx:155` (patron `InstrumentBar`), contre les mêmes obstacles ; `CoverLayer` reçoit une prop `obstacles`, passée par `App.tsx` comme aux deux barres (`[...islands(), ...popoverRects()]`, plus la bande et la petite barre en Présenter). | `island-place.ts:215` ; `App.tsx:884`, `:906` | oui |

Budget de questions : 37 sur 40.

## 3. Carte d'impact

Graphe interrogé (`graphify query`, réponse pauvre sur ce sujet), puis `git grep` sur les noms écrits en texte.

### Cœur Rust (`crates/roomboard-core`)

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `src/commands.rs:37` (`Command`), `:894` (aiguillage), `:433` (`Change`), `:443` (`CommandError`) | oui | `SetCurtain`, `SetSpotlight`, `BadCover` | V |
| `src/document.rs:280-295` (`page()`) | oui | lit `covers[id]` dans la vue | V |
| `src/document.rs` (`assemble`, racines `pages`, `meta`, `assets`, `:600-611`) | oui | racine neuve `covers` ; un fichier ancien sans elle s'ouvre (racine créée vide) | S |
| `src/document.rs:619` (`transact_untracked`) | lu, réutilisé | écriture hors historique | V |
| `src/element.rs:88` (`PageView`) | oui | deux champs | V |
| `src/history.rs:28-30` (portée) | non | `covers` reste **hors** portée (DA-2) ; test : la portée n'est pas élargie | V |
| `src/commands.rs:1905-1912` (`MovePage`, `reinsert_kept`) | non | id de page gardé : l'entrée `covers` suit ; test (a) de #6 | V |
| `src/format/mod.rs:17` (`FORMAT_VERSION`), `element.rs:14` (`SCHEMA`) | non | versions inchangées (#4) | V |
| `src/copy.rs:946`, `:1002` (`DuplicatePage`) | à vérifier | recopie de la page (#10) | S |
| `src/grid.rs` | non (patron) | lecture tolérante d'un `Y.Map` de page | V |
| `src/cover.rs` (neuf) | oui | modèle, lecture, écriture | — |

### Formats et lecteurs (`crates/roomboard-formats`)

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `src/board.rs:17-48` (codes), `:284` (`Page`), lecture du flux `:950` | oui | `OP_CURTAIN` 15, `OP_SPOTLIGHT` 16 | V |
| `src/flipchart/read.rs:29-31` (clés 13, 18, 29), `:108-109` (`Sort::Curtain`, `Spotlight`), `:149-150` (libellés), `:580-600` (lecture de page) | oui | règle #12 ; ajout des clés 16 et 27 | V |
| `src/flipchart/read.rs:2634-2652` (test N12), `:2704` | oui | avis attendus changent (27 absent → plus d'avis) | V |
| `src/board/read.rs:53`, `:107` (`Curtain`), `:1124-1140` (`ignored`), `:1262` (`covers`) | oui | lecture de `ub:curtain` (#13) | V |
| `src/board/read.rs:48`, `:98` (« révélateur ») | non | inchangé, à garder vert | V |
| `src/board/write.rs` | non | export inchangé (#14) | V |

### Pont Wasm et cœur de la page

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `crates/roomboard-wasm/src/lib.rs:827` (`page`), `:2209` (patron `SetGrid`), `:2670` (`SetPageMode`) | oui | deux exports | V |
| `apps/web/src/core/api.ts:71`, `:181` (union `Command`), `:475` (`PageView`) | oui | types | V |
| `apps/web/src/core/wasm-core.ts`, `fake-core.ts`, `wasm-core.contract.test.ts` | oui | traduction, faux cœur, contrat | V |
| Taille du module principal (`scripts/verifier.sh:83`, plafond 1 572 864 o) | oui | relever avant/après ; arrêt si marge < 40 Ko | V |
| Module formats (plafond 3 145 728 o) | oui | lecteurs ; relever | V |

### Web : couche, boîte, raccourcis, Aide, profils, présenter

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/ui/CoverLayer.tsx` (neuf), `apps/web/src/covers/*.ts` (neuf) | oui | couche commune, logique pure | — |
| `apps/web/src/ui/App.tsx:886-911` (montage des couches), `:638-676` (touches) | oui | montage, `coverKey`, priorité sur `presenter.key` | V |
| `apps/web/src/class-tools.ts:19` | oui | trois lignes | V |
| `apps/web/src/ui/ClassToolsSheet.tsx` | non | planche inchangée (0352) ; à garder vert | V |
| `apps/web/src/toolbar.ts:169` (`ACTION_TABLE`) et `ACTIONS` | oui | trois actions | V |
| `apps/web/src/ui/icons.ts:228-292` | oui | trois icônes | V |
| `apps/web/src/ui/shortcuts.ts:20`, `:137` | oui | trois lignes + `COVER_GESTURES` | V |
| `apps/web/src/engine/input/keys.ts:228-320` | oui | `coverKey` | V |
| `apps/web/src/ui/HelpPanel.tsx` | oui | section des gestes | V |
| `apps/web/src/profile-edit.ts` | non (lit les tables) | à garder vert : `profile-edit.test.ts` | V |
| `apps/web/src/app/present.ts`, `ui/PresentLayer.tsx:35-40`, `rb.css:749-755` | oui | priorité de l'outil focalisé, commandes au-dessus du balayage | V |
| `apps/web/src/engine/fading-ink.ts` (laser) | non | traînée dessous ; à garder vert | V |
| `apps/web/src/ui/InstrumentLayer.tsx`, `ObjectBar` | non | ordre des couches gardé | V |
| `apps/web/src/platform/board-list.ts:17` (décodeur), `:356` (code inconnu refusé), `apps/web/src/app/board-convert.ts:91` (pose à l'import) | oui | codes 15, 16 → `SetCurtain`, `SetSpotlight` | V (lignes citées par la contre-relecture) |
| `apps/web/src/app/board-io.ts:454` (écriture .iwb / .ubz) | non | n'écrit ni 15 ni 16 (#14) ; test négatif | V |
| `apps/web/src/app/workspace.ts:825` (`renderPageThumb`), `apps/web/src/app/pdf-export.ts:160`, `apps/cli/src/exporter.ts` | non | miniature et export sans rideau ni projecteur (#14) ; test négatif d'export PDF | V |
| `apps/web/src/ui/island-place.ts:215` (`placeObjectBar`), `engine/input/keys.ts:106` (`objectMenuKey`) | lu, réutilisé | barres du rideau et du projecteur (#37) | V |
| `apps/web/src/engine/input/router.ts:274` (deux doigts), `InstrumentLayer.tsx:220-225` (relais) | lu, réutilisé | relais molette, pincement, glisser de la vue (#17) | V |
| `apps/web/src/main.ts:211` (`.rb-stages`) | non | montage par App | V |
| `apps/web/src/ui/rb.css` | oui | styles de la couche | V |

### CLI (`apps/cli`, D15)

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/cli/src/ops.ts:13-15` (`COMMAND_TYPES`) | oui | `SetCurtain`, `SetSpotlight` | V |
| `apps/cli/src/state.ts:20` (page = `PageView`) | oui (par le type) | `state` rend `curtain`, `spotlight` | V |
| `apps/cli/src/formats.ts` (`FORMAT_LOTS`, ligne `.roomboard`, notes `.flipchart` et `.iwb`) | oui | champs facultatifs, versions inchangées | V |
| `apps/cli/src/ops.test.ts:77`, `session.test.ts:43` | oui | tests des deux commandes | V |
| `scripts/essais/cli-essai.mjs:207` (`cours.flipchart`) | oui | `run` + `--save` + `state` relu ; `convert` d'un `.flipchart` fabriqué à rideau | V |

### Tests et essais

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `scripts/essais/fabriques/flipchart.mjs:387` (`makeFlipchart`) | oui | propriétés de page 12, 13, 16, 18, 27 | V |
| `scripts/essais/oh13-cacher-montrer-navigateur.mjs` (neuf), `scripts/verifier.sh:127-184` (liste `--e2e`) | oui | essai doigt puis clavier, captures 2x | V |
| `scripts/essais/gestes.mjs`, `commun.mjs` | lu, réutilisé | gestes au doigt (`timestamp` du protocole) | V |
| `scripts/essais/barre-objet-navigateur.mjs:285-350` (E5) | non | à garder vert (#36) | V |
| `scripts/essais/oh12-outils-classe-navigateur.mjs`, `instruments-navigateur.mjs` | non | à garder verts (boîte, laser, présenter, instruments) | V |
| `scripts/essais/og70-flipchart-grille-navigateur.mjs`, `c13-tableaux-navigateur.mjs` | non | fabrique sans propriétés de rideau : avis inchangés ; à garder verts | V |
| `apps/web/src/engine/zone-s6-banc.test.ts` | non | couche vide = coût nul ; si l'empreinte bouge : relever et documenter comme PR 53 | S |
| `scripts/tests/avis.test.mjs:15-25` | non | chaînes fabriquées ; à garder vert | V |
| `apps/web/src/platform/fabrique-flipchart.test.ts`, `flipchart-chaine.test.ts` | oui | page à rideau fabriquée jusqu'à l'onglet | V |
| `apps/web/src/ui/shortcuts.test.ts`, `class-tools.test.ts`, `HelpPanel.test.tsx`, `ClassToolsSheet.test.tsx`, `present-keys.test.ts` | oui | lignes neuves, priorité des touches | V |
| `docs/essais/taille-wasm.md` | oui | relevé avant/après | V |

### Effets de bord sur l'existant

- Ouvrir un `.flipchart` réel ne dit plus « rideau non lu » ni « projecteur non lu » sur chaque page (121 pages sur 121 aujourd'hui) quand la propriété 27 vaut 0 ou 3 : test `presentation_settings_are_warned` réécrit (`flipchart/read.rs:2634`) et test neuf sur page à 27 = 0.
- Un `.iwb` à `ub:curtain` s'ouvre avec un rideau qui cache une partie de la page : test neuf dans `board/read.rs` et essai `c13-tableaux-navigateur.mjs` vert.
- Déplacer le rideau marque l'onglet modifié : test de session (`board-session.test.ts`) « écrire le rideau : modifié, `canUndo` inchangé ».
- `Ctrl+Z` après un trait puis un déplacement du rideau défait le trait, pas le rideau : test du moteur (`engine.test.ts`, à côté des étapes d'instrument de 0369).
- En Présenter, Échap avec le projecteur focalisé le range au lieu de quitter : `present-keys.test.ts`.
- `Alt+R`, `Alt+P`, `Alt+L` étaient sans effet ; ils lancent désormais un outil : `shortcuts.test.ts` (aucun doublon dans la table).
- Le décodage BoardList connaît deux codes de plus : test de parité du flux témoin (`board-io.test.ts`).

### Chantiers en cours

- **OH46 maths** (`feat/oh46-maths`, PR #128 brouillon ; `feat/oh46-formule`) : `class-tools.ts`, `shortcuts.ts` (prend N), `HelpPanel.tsx`, `App.tsx`, `main.ts`, `toolbar.ts`, `profile-edit.ts`, `commands.rs`, `roomboard-wasm/src/lib.rs`, `apps/cli/src/formats.ts` (même ligne `.roomboard` de `FORMAT_LOTS`), `cli-essai.mjs`, `verifier.sh`, `scripts/tests/verifier-e2e.test.sh`. Ajouter, ne rien réécrire ; il prend aussi de la marge du module principal (`expr.rs`).
- **OG92 classeurs** (`origin/feat/og92-classeurs-fideles`) : `commands.rs`, `roomboard-wasm/src/lib.rs`, `core/api.ts`, `fake-core.ts`, `wasm-core.ts`, `wasm-core.contract.test.ts`.
- **OH74 faux cœur** (PR #129) : `fake-core.ts`.
- **OH73 texte PDF** (PR #127) : `main.ts`, `rb.css`, `verifier.sh`, `scripts/essais/commun.mjs`.
- **OH14 le temps** (worktree `oh14-le-temps`, cadrage pas encore écrit) : touchera sans doute `class-tools.ts`, `shortcuts.ts`, `HelpPanel.tsx` (S).
- **OH67 tableaux PDF** (PR #124 brouillon) : branche absente ici, fichiers non lus (S).

### Termes cherchés

- Graphe : `graphify query "page fields serialization format version mode grid optional field document" --budget 1500 --graph ~/.cache/graphes/roomboard/graphify-out/graph.json`.
- `git grep` : `Curtain\|Spotlight\|rideau\|projecteur\|Revealer\|révélateur` ; `PAGE_CURTAIN\|PAGE_SPOT\|PAGE_ORIGIN` ; `SetPageMode\|formatVersion\|FORMAT_VERSION\|"mode"` ; `transact_untracked` ; `pushSideStep` ; `LiveStrokeView\|rb-stages` ; `InstrumentLayer\|PresentLayer\|ClassToolsSheet\|HelpPanel\|instrumentKey` ; `rb-present\|rb-instr\|z-index` (rb.css) ; `(e\.key|key|k) === "[a-z]"` et `"Key[A-Z]"` (lettres prises) ; `FORMAT_LOTS` ; `SetGrid` (CLI) ; `export interface PageView`, `pub struct PageView`.
- Diffs des chantiers : `git diff --name-only b8c6d6ae...<branche>` pour `feat/oh14-le-temps`, `feat/oh46-maths`, `feat/oh46-formule`, `origin/oh73-texte-pdf-largeur`, `origin/oh74-faux-coeur-geometrie`, `origin/feat/og92-classeurs-fideles`.
- ActCraft (`~/projets/actcraft`) : `PagePresentation\|CurtainMode\|curtain` ; `kPageCurtain` ; `H7-16`.
- OpenBoard : `UBSvgSubsetAdaptor.cpp` et `UBGraphicsCurtainItem.cpp` (branche `master`), mot `curtain`.
- Sonde jetable (hors dépôt, `/tmp/oh13-sonde`) : propriétés 12, 13, 16, 18, 27, 29, 30 des pages des 5 `.flipchart` téléchargés. Relevé : 13 = 0 sur 120 pages (500,27 sur une) ; 12 = 4 sur 118, 0 sur 3 ; 16 = 0 partout ; 18 = (0, 0, 200, 200) partout ; 27 = 0 sur 114, 3 sur 7. Aucune page n'a 27 = 1 ou 2.
- CLI (`state`) sur les 5 `.flipchart` et les 55 `.iwb` : « rideau non lu » et « projecteur non lu » sur chaque page des `.flipchart` ; aucun `.iwb` à rideau.
- Coffre : « rideau projecteur enregistrés avec la page », « décision 0342 », « roomboard version du format document champ facultatif », « roomboard raccourcis clavier touche conflit », « roomboard couche au-dessus de la page laser présenter », « roomboard annulation pile historique état de page », « roomboard flipchart lecteur iwb import avis non lu ».

### Modules à réutiliser ou à étendre

| besoin du chantier | module existant (chemin:ligne) | interface appelée ou étendue | décision |
|---|---|---|---|
| Ranger un outil dans la boîte | `apps/web/src/class-tools.ts:19` (`CLASS_TOOLS`) | `{ item: action("curtain") }`, `action("spotlight")`, `action("magnifier")` | étendre |
| Action, libellé, gestionnaire | `apps/web/src/toolbar.ts:169` (`ACTION_TABLE`), `ACTIONS` | `curtain: { label: "Rideau" }`, `spotlight: { label: "Projecteur" }`, `magnifier: { label: "Loupe" }` | étendre |
| Icônes | `apps/web/src/ui/icons.ts:228` | entrées `blinds`, `flashlight`, `zoom-in` ; `curtain: "blinds"`… | étendre |
| Raccourcis et Aide | `apps/web/src/ui/shortcuts.ts:20` (`SHORTCUTS`), `:9` (`GridGesture`), `:137` (`INSTRUMENT_GESTURES`) | `s("curtain", "Outils", "Rideau", "Alt+R, Ctrl+Maj+R dans l'application")`, `s("spotlight", "Outils", "Projecteur", "Alt+P")`, `s("magnifier", "Outils", "Loupe", "Alt+L")` ; `export const COVER_GESTURES: readonly GridGesture[]` | étendre |
| Lire les touches d'ouverture | `apps/web/src/engine/input/keys.ts:228` (`appShortcut`), `:268` (lettre par `e.code`) | `export type CoverShortcut = "curtain" \| "spotlight" \| "magnifier"; export function coverKey(e: KeyLike, app: boolean): CoverShortcut \| null` | étendre |
| Gestes au pointeur | `apps/web/src/ui/pointer-gesture.ts` (`startPointerGesture`) | appelé tel quel | réutiliser |
| Placer les barres collées au rideau et au projecteur | `apps/web/src/ui/island-place.ts:215` (`placeObjectBar`, déjà par `ObjectBar.tsx:147` et `InstrumentBar.tsx:155`) | `placeObjectBar(…)` appelé tel quel sur la boîte de la poignée ou du projecteur, avec `obstacles` | réutiliser |
| Ouvrir la barre au clavier | `apps/web/src/engine/input/keys.ts:106` (`objectMenuKey`) | `objectMenuKey(e)` : `Maj+F10`, `Menu` | réutiliser |
| Relayer molette et deux doigts au moteur | `apps/web/src/ui/InstrumentLayer.tsx:220-225`, `engine.wheel`, `router.ts:274` | même relais | réutiliser le patron |
| Écran ↔ page | `apps/web/src/engine/camera.ts` (`screenToWorld`, `worldToScreen`) | appelés tels quels | réutiliser |
| Montage d'une couche dans `.rb-stages` | `apps/web/src/ui/InstrumentLayer.tsx:1-50` (patron, écouteurs natifs, `INSTRUMENT_KEYS`) | même forme de props : `engine`, `doc`, `stage`, `mount` | réutiliser le patron |
| Loupe par onglet | `apps/web/src/app/instrument-host.ts:20` (`WeakMap` par session) | `createLoupeHost(): { of(b: BoardLike): LoupeStore }` | réutiliser le patron |
| Peindre la loupe | `apps/web/src/app/thumbnail.ts:1-30` (`ContentPainter` de `pdf-overlay.ts`) | `painter(ctx, doc, images)` sur un rectangle du monde | réutiliser |
| Présenter | `apps/web/src/app/present.ts` (`key`), `ui/PresentLayer.tsx` | `presenter.key(e)` consulte `covers.hasFocus()` avant d'agir | étendre |
| Écrire hors historique | `crates/roomboard-core/src/document.rs:619` (`transact_untracked`), `commands.rs:1783` (`done`) | appelés tels quels | réutiliser |
| Champ facultatif de page | `crates/roomboard-core/src/grid.rs` (lecture tolérante), `commands.rs:1847` (`cmd_set_page_mode`) | patron | réutiliser |
| Flux lecteurs → page | `crates/roomboard-formats/src/board.rs:17-48`, `:284` | `OP_CURTAIN = 15.0`, `OP_SPOTLIGHT = 16.0` ; `Page { curtain: Option<[Option<f32>; 4]>, spotlight: Option<SpotOut> }` | étendre |
| Lecture ActivInspire | `crates/roomboard-formats/src/flipchart/read.rs:559` (`page`) | clés `PAGE_SPOT_MODE = 16`, `PAGE_TOOLS = 27` | étendre |
| Lecture OpenBoard | `crates/roomboard-formats/src/board/read.rs:1124` (`ignored`), `:1262` (`covers`) | `curtain` sort d'`ignored` vers une lecture de rectangle | étendre |
| Fabriquer un `.flipchart` d'essai | `scripts/essais/fabriques/flipchart.mjs:387` (`makeFlipchart`) | `page.presentation?: { tools?: number; curtain?: number; spotMode?: number; spot?: [x, y, w, h]; curtainMode?: number }` | étendre |
| Fabriquer un flux Rust d'essai | `crates/roomboard-formats/src/flipchart.rs:11` (`writer`, tests seuls) | `Obj::integer`, `.real`, `.float_rect` | réutiliser |
| Gestes d'essai | `scripts/essais/gestes.mjs`, `commun.mjs` | `doubleTouch`, toucher par le protocole avec `timestamp` | réutiliser |
| Commandes de la CLI | `apps/cli/src/ops.ts:13` (`COMMAND_TYPES`) | deux noms ajoutés | étendre |
| Modèle et validation du rideau et du projecteur (Rust) | aucun (cherché : `curtain`, `spot`, `cover`, `mask` dans `crates/roomboard-core`) | **nouveau module** `crates/roomboard-core/src/cover.rs` : `pub struct Curtain { pub top: Option<f64>, pub bottom: Option<f64>, pub left: Option<f64>, pub right: Option<f64> }` ; `pub enum SpotShape { Round, Rect }` ; `pub struct Spotlight { pub shape: SpotShape, pub x: f64, pub y: f64, pub w: f64, pub h: f64, pub shade: f64 }` ; `pub(crate) fn read_curtain(txn: &impl ReadTxn, covers: &MapRef, page: &str) -> Option<Curtain>` ; `pub(crate) fn read_spotlight(txn, covers, page) -> Option<Spotlight>` ; `pub(crate) fn write_curtain(txn, covers, page, Option<&Curtain>)`, `write_spotlight(…)` ; `pub(crate) fn copy_entry(txn, covers, from: &str, to: &str)` (DA-1, DA-2) | nouveau module |
| Géométrie et gestes des trois outils (TS pur) | aucun (cherché : `curtain`, `spotlight`, `loupe`, `magnif` dans `apps/web/src`) ; `instruments/model.ts` est propre aux instruments | **nouveau module** `apps/web/src/covers/` : `curtain.ts` — `type Edge = "top" \| "bottom" \| "left" \| "right"`, `coveredRect(c: CurtainView, view: Bounds): Bounds \| null`, `edgeAt(c, cam, x, y): Edge \| null`, `dragEdge(c, edge, world: number): CurtainView`, `stepEdge(c, edge, px: number, cam): CurtainView` ; `spotlight.ts` — `zoneAt(s, cam, x, y): "inside" \| "edge" \| null`, `moveBy`, `resizeTo`, `scale(s, f)`, `toggleShape(s)` ; `loupe.ts` — `interface Loupe { x: number; y: number; r: number; zoom: 2 \| 3 \| 4 }`, `zoomStep(z, dir)`, `pinchZoom(z0, ratio)`, `resize(l, r)` (DA-1) | nouveau module |
| Couche commune | aucun (cherché : `overlay`, `Layer.tsx`) ; `engine/render/overlay.ts` peint l'habillage d'édition dans le canvas | **nouveau module** `apps/web/src/ui/CoverLayer.tsx` : `CoverLayer(props: { engine; doc; stage; mount: HTMLElement; loupe: Accessor<LoupeStore>; presenting: Accessor<boolean>; tool: Accessor<string>; obstacles: Accessor<readonly DOMRect[]> }): JSX.Element` (`obstacles` passée par `App.tsx` comme à `ObjectBar` et `InstrumentBar`) ; expose `covers.hasFocus(): boolean` (DA-1) | nouveau module |

## 4. Hypothèses à revoir

**Niveau 1 — difficiles à défaire ou visibles des utilisateurs**

- **H1-1** Lecture ActivInspire : 27 = 1 → rideau, 27 = 2 → projecteur (ordre de `PageToolsMode` d'ActCraft, jamais établi par une source indépendante, H7-16) ; 12 non lu. Sur les 121 pages réelles, aucune n'a 27 = 1 ou 2 : aucun fichier réel ne reçoit de rideau, sans risque de couvrir des pages. À vérifier sur un vrai ActivInspire (PC ou Mac) : une page à « Rideau » mémorisé, relevé des propriétés 12, 13, 16, 18, 27.
- **H1-2** Aucune annulation pour rideau et projecteur (#6). Si Jérôme veut défaire un retrait par `Ctrl+Z`, il faut tout passer dans l'historique (DA-2, repli écrit).
- **H1-3** Déplacer le rideau marque l'onglet modifié (#7).
- **H1-4** Glisser dans la zone éclairée déplace le projecteur : on ne peut pas y écrire tant qu'il est posé (#17).
- **H1-5** Touches `Alt+R`, `Alt+P`, `Alt+L` ; `Ctrl+Maj+R` seulement dans l'application (#20, #21). Non joué : `Alt+lettre` face aux menus d'un navigateur sous Windows, `Ctrl+Maj+R` en WebView2 (essais de plateforme, comme F5 d'OH12).
- **H1-6** Rideau bleu nuit opaque, non réglable (#35).

**Niveau 2 — les autres**

- **H2-1** `DuplicatePage` recopie rideau et projecteur (#10), à vérifier dans `copy.rs`.
- **H2-2** Laser : traînée sous les caches (#18).
- **H2-3** Pas du clavier du rideau : 20 px d'écran, Maj 100 px ; focus initial sur le bord du haut (#22).
- **H2-4** Taille de la loupe par `Ctrl+↑`/`Ctrl+↓` (#24).
- **H2-5** Loupe repeinte par le peintre de contenu ; repli copie du canvas si > 16 ms (#28).
- **H2-6** Rideau et projecteur ensemble sur une page (#29).
- **H2-7** Noms d'icônes Lucide (#32).
- **H2-8** Ombre par défaut 75 %, bornes 30 à 100 % ; rayon de loupe 60 à 300 px, défaut 120 ; projecteur lancé : rond de 400 unités au centre de la vue.
- **H2-9** Rotation d'un `ub:curtain` : avis gardé, pas de lecture (#13).
- **H2-10** Miniature et exports sans rideau ni projecteur (#14).
- **H2-11** Poignée du rideau glissée le long du bord hors des obstacles (#25) ; entrées `covers` orphelines gardées (#10).

## 5. Décisions d'architecture

**DA-1 · Trois nouveaux modules, une couche.**
Contexte : rien dans le code ne cache ni ne grossit ; les instruments ont leur propre modèle et leur couche SVG.
Décision : `crates/roomboard-core/src/cover.rs` (modèle et validation), `apps/web/src/covers/` (géométrie pure, testée seule), `apps/web/src/ui/CoverLayer.tsx` (une seule couche pour les trois outils), interfaces de la section 3.
Conséquences : un seul montage dans `App.tsx`, un seul ordre des couches, la logique testée sans DOM ; les tables (boîte, raccourcis, Aide) sont étendues, pas dupliquées.
Repli : aucun ; c'est le découpage le plus petit qui garde la logique hors du composant.

**DA-2 · Rideau et projecteur hors de l'annulation.**
Contexte : avec yrs, une pose suivie puis des déplacements non suivis rendent l'annulation de la pose sans effet ; et un champ rangé dans la page reviendrait à un ancien état quand on annule `MovePage` ou `RemovePage`, qui retirent et réinsèrent la page par une transaction suivie (`commands.rs:1905-1912`).
Décision : rideau et projecteur vivent dans une racine `covers` hors de la portée de l'historique, par id de page ; toute écriture passe par `transact_untracked`, version incrémentée ; jamais d'étape, ni dans `history.rs`, ni dans la pile TS (`pushSideStep`). Trois tests Rust le prouvent (#6 a, b, c).
Conséquences : `Ctrl+Z` défait toujours le dernier trait, devant la classe ; un retrait par erreur ne se défait pas (relancer l'outil) ; l'onglet devient modifié.
Repli : ranger `covers` dans la portée et passer les écritures en « local » (une étape par geste) ; le test (a) de #6 devient alors le cas à corriger.

**DA-3 · ActivInspire : lire seulement ce que la page ouvre.**
Contexte : la sonde montre les propriétés 13 et 18 sur **toutes** les pages réelles, avec des valeurs par défaut ; la prémisse « les lire quand le fichier les décrit » couvrirait 121 pages sur 121.
Décision : la propriété 27 décide (1 rideau, 2 projecteur, 0 et 3 rien), 13, 16 et 18 donnent la place ; les avis disparaissent pour 0 et 3.
Conséquences : aucun fichier réel connu ne change d'affichage ; le fichier d'essai fabriqué porte 27 = 1 ; H1-1 à vérifier sur un vrai ActivInspire.
Repli : changer la table de valeurs dans `flipchart/read.rs` (une fonction), sans toucher au format.

**DA-4 · Flux BoardList : deux codes neufs.**
Contexte : les lecteurs ne parlent que le flux plat (DAU1, D6) ; les codes 1 à 14 sont pris.
Décision : `OP_CURTAIN = 15`, `OP_SPOTLIGHT = 16`, au plus un de chaque par page, après `OP_PAGE` ; la page les traduit en `SetCurtain`/`SetSpotlight`.
Conséquences : flux témoin et test de parité étendus ; le décodeur (`platform/board-list.ts:17`) refuse un code inconnu (`:356`) : page et module formats vont donc ensemble dans la même version, comme pour les codes 9 à 14 ; la pose se fait dans `app/board-convert.ts:91`.
Repli : retirer les deux codes ; les lecteurs reviennent aux avis.

**DA-5 · Ordre des couches et priorité des touches.**
Contexte : `.rb-stages` empile `#stage`, les instruments, la barre de l'élément ; Présenter pose une couche de balayage fixe en z 30 et écoute ses touches avant tout.
Décision : `CoverLayer` sous les instruments et la barre de l'élément ; en Présenter, seules ses commandes passent au-dessus du balayage ; un outil focalisé de la couche passe avant `presenter.key`.
Conséquences : E5 n'est pas aggravé ; les instruments restent saisissables sur le rideau ; deux Échap pour quitter la présentation quand un outil a le focus.
Repli : retirer la priorité (Échap quitte toujours), un test à inverser.

**Estimation : 12 tâches.**
T1 cœur Rust (`cover.rs`, commandes, vue, aller-retour, fichier ancien) · T2 pont Wasm, `api.ts`, `wasm-core.ts`, faux cœur, contrat, taille relevée · T3 flux BoardList (Rust et TS) et pose à l'import · T4 lecteur ActivInspire et fabrique étendue · T5 lecteur `.iwb`/`.ubz` · T6 logique pure `covers/` · T7 rideau dans `CoverLayer` (doigt, clavier, écriture au relâché) · T8 projecteur et sa barre · T9 loupe et son rendu (banc) · T10 boîte, actions, icônes, touches, Aide, Présenter · T11 CLI (`ops.ts`, `FORMAT_LOTS`, tests, `cli-essai.mjs`) · T12 essai navigateur, `verifier.sh --e2e`, captures 2x.

## 6. Scénarios d'acceptation

Joués dans `scripts/essais/oh13-cacher-montrer-navigateur.mjs` (Chromium sans tête, `deviceScaleFactor` 2, doigt par le protocole avec `timestamp`), d'abord au doigt puis au clavier.

- **S1 · Rideau tiré au doigt, retrouvé à la réouverture.** Écrire « Réponse : 42 » en bas de page ; Outils de classe → « Rideau » : la page est couverte. Tirer la poignée du haut jusqu'au milieu : le haut se découvre, la réponse reste cachée, le rideau reste là où on le lâche. Écrire un trait dans la zone découverte : il est posé. `Ctrl+Z` : le trait part, le rideau ne bouge pas. Enregistrer, fermer, rouvrir : le rideau est au même endroit.
- **S2 · Rideau au clavier.** `Alt+R` : la page est couverte, focus sur la poignée du haut ; `↓` cinq fois : le bord descend de 5 pas ; `Tab` puis `←` : le bord droit recule ; `Échap` : le rideau est retiré. `Alt+R` dans un champ de texte : rien.
- **S3 · Projecteur au doigt puis au clavier.** Toucher « Projecteur » : tout s'assombrit sauf un rond ; glisser dedans : il suit ; tirer sa poignée : il grandit ; toucher la pastille : rectangle ; curseur « Ombre » à 100 % : le reste est noir. Puis `Alt+P` (relancé), flèches, `+` deux fois, `F`, `Échap` : retiré. Enregistrer avec un projecteur posé, rouvrir : il est là, même forme, même ombre.
- **S4 · Loupe au doigt puis au clavier.** Toucher « Loupe » : un rond grossit ×2 ce qui est dessous ; la glisser ; pincer dedans : ×3 puis ×4 ; tirer son bord : elle grandit ; la passer sous le rideau : rien de caché n'apparaît. `Alt+L`, flèches, `+`/`−`, `Ctrl+↑`, `Échap`. Enregistrer et rouvrir : pas de loupe.
- **S5 · Fichier ActivInspire à rideau.** Déposer un `.flipchart` fabriqué (page 1 : propriété 27 = 1, 13 = 300 ; page 2 : 27 = 0) : page 1 s'ouvre avec son rideau, bord du haut à 300 × échelle ; page 2 sans rideau ; aucun avis « rideau non lu ». CLI : `convert` du même fichier puis `state` montre `curtain` sur la page 1.
- **S6 · Présenter et laser.** Rideau posé, `Ctrl+Maj+Entrée` : la poignée reste saisissable au doigt ; balayer sur la zone couverte : page suivante, avec son propre rideau ; projecteur focalisé, `Échap` : il est rangé, la présentation continue ; second `Échap` : elle s'arrête. Outil laser : la traînée se voit dans la zone découverte.

## 7. Hors périmètre

- Écrire rideau et projecteur dans un `.iwb` ou un `.ubz` exporté ; les montrer dans une miniature ou un export PDF (#14).
- Lire l'outil « Cache » d'OpenBoard (zone masquée ; non vérifié) : son élément garde son traitement actuel.
- Couleur, image ou vitesse du rideau (ActivInspire, myViewBoard) ; zone cachée inverse du projecteur.
- Lot G (gratter pour découvrir, zone de tri, « révélateur ») ; « révélateur » de `board/read.rs:98`.
- Corriger E5 (barre de l'élément qui recouvre ce qu'on découvre, reste d'OG41).
- Fichiers des autres chantiers (OH46, OG92, OH73, OH74, OH14) au-delà des lignes ajoutées.
- Essais de plateforme (Windows, macOS, WebView2 : `Ctrl+Maj+R`, `Alt+lettre`), et H1-1 sur un vrai ActivInspire : après la fusion, file du PC.

## 8. Portes immédiates

Aucune.

> Note (fusion avec main) : codes renumérotés 16 (rideau) et 17 (projecteur) après OH67, qui a pris le code 15 pour le tableau ; les « 15 » et « 16 » du texte ci-dessus se lisent 16 et 17.
