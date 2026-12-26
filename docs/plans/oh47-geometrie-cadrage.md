# Cadrage — oh47-geometrie (chapitre 6, lot B : M5, M6, M7, M17)

> **OT73, 26/12/2026** : au doigt, un appui dans le vide ne vide plus la sélection au contact, mais au premier mouvement ou au lever (`ot73-deux-doigts-selection-cadrage.md`, D10). Stylet et souris : inchangé.

## 1. Demande et gabarit

Livrer le lot B du chapitre 6 « Outils mathématiques » : polygones réguliers et triangles (M5), angles affichés (M6),
rotation autour d'un point choisi avec « Garder la figure de départ » (M7), géoplan (M17), jouables au doigt puis au
clavier, sans changer le cœur Rust ni le format. Gabarit : **chantier** (40 questions au plus ; 38 consommées).

Sources : brief `~/.cache/tmp/oh47-annexe/brief-oh47.md` (choix 1 à 10, go de Jérôme du 29/11 : « Go chapitre 6, suis
tes recommandations de ton étude. ») ; étude OH20 `rapport-oh20.txt` (§ 1 l. 16-40, M5 l. 230-245, M6 l. 247-262,
M7 l. 264-279, M17 l. 432-446, § 6 l. 449-458, § 8 l. 469-477) ; coffre 0346 (rotation par Arrange), 0349 (rangée
Lignes), 0368 (instruments jamais dans le document), 0370 (touches J Q U C, M réservée), 0378 (calculatrice N).
Graphe : `~/.cache/graphes/roomboard/graphify-out/graph.json` (présent) ; `writeClosed` n'y a pas de nœud unique
(fermeture interne), la recherche texte l'a remplacé.

## 2. Décisions

| # | Point | Décision | Source | Réversible ? |
|---|---|---|---|---|
| 1 | Place des outils | « Polygone » (outil, `tool("polygon")`) et « Géoplan » (action) entrent dans `CLASS_TOOLS` avec `tab: "maths"`, après la calculatrice ; atteignables dans la barre par l'éditeur de profil (catalogue tiré de `TOOL_TABLE` / `ACTION_TABLE`). Pas de deuxième boîte. | brief choix 1 ; `class-tools.ts:20-37` ; `profile-edit.ts:192-204` ; OH20 § 8 l. 476 | oui |
| 2 | « Angles », « Centre de rotation », « Garder la figure de départ » | Trois entrées de `OBJECT_ACTIONS` (barre de l'élément), après « Symétrique » et « Cacher », avec prédicats `SHOWN`, `LOOK` (pressé) et `PLAY` ; jamais grisées, montrées seulement si utiles. | brief choix 1 ; `object-bar.ts:18-84` | oui |
| 3 | Modèle de données du polygone | Ligne fermée ordinaire (`shape "line"`, `polygon: true`), écrite en une étape par le patron de `writeClosed` (extrait vide → `AddShape rect` → `ShapeToPolygon` → `SetLinePoints` → `ctx.insert`). Aucune sorte nouvelle, aucun schéma. Conséquence écrite dans l'Aide : une fois posé, il se modifie comme toute ligne fermée ; une poignée de côté ne garde pas les côtés égaux. | brief choix 2 ; `trace.ts:198-219` ; `shapes.ts:67` | oui |
| 4 | Partage de `writeClosed` | `writeClosed` est une fermeture interne de `createTraceTool` : elle sort dans un module partagé `engine/tools/closed-ring.ts` (`writeClosedRing`), appelée par le Tracé et le Polygone. | `trace.ts:198` (non exportée) ; référence anti-refactorisation (duplication nette sinon) | oui |
| 5 | Geste : polygones réguliers (équilatéral, carré, 5 à 12) | Le glisser trace **le premier côté** : appui = sommet A, doigt = sommet B ; la figure se construit sur la gauche visuelle de A→B (glisser de gauche à droite : la figure est au-dessus), comme l'outil « Polygone régulier » de GeoGebra. Côtés égaux pendant tout le tracé ; Maj (ou doigt tardif) : direction de A→B calée sur 15° (`constrainEnd` de la ligne). | brief choix 3 (« côtés égaux pendant le tracé, Maj : orientation calée sur 15° ») ; `shape.ts:20-34` ; convention générale | oui (H1-2) |
| 6 | Geste : triangles isocèle et rectangle | Glisser un cadre, comme le Rectangle : isocèle = base sur le bord de l'appui, sommet au milieu du bord du doigt ; rectangle = angle droit au coin de l'appui, côtés le long du cadre. Maj : cadre carré (`constrainEnd`). | brief choix 3 ; `shape.ts:23-34` | oui (H1-3) |
| 7 | Aimant | Aimant allumé : A et B (ou les coins du cadre) passent par `magnetPoint` ; les autres sommets se calculent ; jamais un calcul de nœud maison. | brief choix 3 ; `magnet.ts:19` ; règle de `grid-walk.ts:1-8` | oui |
| 8 | Panneau de l'outil | Nouvelle section `polygonSides` du panneau d'options (`OptionKey`, `OPTION_ORDER`, `BY_TOOL.polygon`) : « Nombre de côtés » en − et + (3 à 12, boutons de 48 px) ; à 3 côtés, trois choix « Triangle équilatéral », « Triangle isocèle », « Triangle rectangle » ; à 4, « Carré ». Couleur, épaisseur, fond : sections ordinaires du Rectangle. | brief choix 3 ; `tool-options.ts:10-24`, `:76`, `:147` | oui |
| 9 | Réglage du polygone | État de session du moteur (`polygon: { sides, triangle }`), non enregistré ; départ : 3 côtés, équilatéral. | défaut (la liste du brief commence par l'équilatéral) | oui (H2-1) |
| 10 | Lettre du Polygone | **F** (« Figure »), seule, hors champ, hors IME. Libre : `TOOL_KEYS` prend v r d o a l p t e h k et 0-9 (`keys.ts:303-306`), instruments j q u c (`:315`), calculatrice n (`:323`), s et g aux sélecteurs (`:96-97`), m et b réservées (0370, OH20 l. 160) ; F n'existe qu'avec Alt (`cellKey`, `:119`) ou Ctrl+Maj (`appShortcut`, `:233`) ; aucune écoute de lettre seule F dans `ui/`, `app/`, la coque (recherche vide) ; la PR 137 ne prend que Alt+R, Alt+P, Alt+L. | `keys.ts:96-97`, `:113-121`, `:230-238`, `:303-326` ; `gh pr diff 137` | oui (H1-1) |
| 11 | Clavier du Polygone | F choisit l'outil ; − et + changent le nombre de côtés ; Entrée pose la forme au centre de la vue, puis l'outil Sélection la choisit (patron `labelDone`) et les flèches la déplacent (`nudge`). Entrée tenue ne répète pas (patron du Point). Centre de la vue : `ToolContext` n'a que `camera()` (`tool.ts:18`) et la taille de la vue vit dans le moteur (`viewW`, `viewH`, `engine.ts:560-561`) : `ToolContext` gagne `viewCenter?(): Pt` (`screenToWorld(camera, viewW / 2, viewH / 2)`), absent dans les faux des tests : repli sur `CURSOR_HOME_PX` (`node-cursor.ts:12`). | brief choix 4 ; `engine.ts:560-561`, `:694-700`, `:1195-1199` ; `tool.ts:15-18` ; `point.ts:127-129` | oui |
| 12 | Taille par défaut (Entrée) | Côté = 4 pas de grille quand l'aimant accroche (A et B sur des nœuds ; le carré tombe sur 4 nœuds), sinon 200 unités de page (≈ 31 mm à l'export A4) ; triangles isocèle et rectangle : cadre de même côté. | défaut ; `grid-walk.ts` (`step`) ; `page.ts:4-5` ; `grid-edit.ts:311` | oui (H2-2) |
| 13 | Après une pose au doigt | Comme le Rectangle aujourd'hui (l'outil reste choisi). | `shape.ts:62` (comportement existant) | oui |
| 14 | Bulle d'angle : valeur | Angle **total** de l'élément sous le doigt : `matrixAngle(transform)` + angle du glisser, ramené à 0-359°, arrondi au degré (« 30° »). Le brief cite `rotationOf`, qui rend la matrice de la sélection, pas l'angle : `matrixAngle` est le bon module. | brief choix 5 ; `handles.ts:88-99` ; `select.ts:399` ; `arrange.ts:137` | oui |
| 15 | Bulle d'angle : style et place | Même style que la bulle des instruments : texte SVG de classe `rb-instrument-bubble` (navy, 13 px, chiffres tabulaires, halo blanc). Place : au-dessus du doigt (48 px au doigt, 16 px à la souris), bornée à la zone, portée par le HUD que la Sélection reçoit déjà (`TraceHud`), étendu d'un champ `bubble`. La bulle des instruments se pose à côté de l'instrument (`bubbleSpot`), jamais au-dessus d'un doigt : on reprend son style, pas sa règle de place. | brief choix 5 ; `rb.css:831` ; `InstrumentLayer.tsx:412-462` ; `model.ts:272-285` ; `select.ts:157`, `:178` ; `trace-hud.ts:13-20` | oui |
| 16 | Bulle d'angle : déclencheurs | Poignée de rotation (disparaît au lâcher) ; Alt+T, Alt+Maj+T (`rotateKey` → `rotateSelection`, `engine.ts:1856`), Maj+R, Alt+Maj+R (`arrangeKey` → `arrange(how)` → commande `Arrange` `rotate-cw` / `rotate-ccw`, `engine.ts:1850-1853`, `:679-684`) : au-dessus du cadre, disparaît 1,5 s après la dernière touche. Les deux chemins appellent la bulle après l'écriture. | brief choix 5 ; `keys.ts:263-287` ; `engine.ts:679-684`, `:1850-1856` | oui |
| 17 | Angles aux sommets : formes | Bouton « Angles » pour ligne fermée, rectangle, losange ; jamais l'ellipse ni une ligne ouverte. Une ligne fermée n'est jamais courbe (`lineGeomOf` : `curve` exige `!closed`, `shapes.ts:56-61`) : aucune exclusion de plus. Angle intérieur de chaque sommet, arrondi au degré, calculé en coordonnées de page (transformation appliquée) ; orientation par le signe de l'aire (`twiceArea`). | brief choix 6 ; `shapes.ts:16`, `:150`, `:202` ; `grid-walk.ts:212` | oui |
| 18 | Angles aux sommets : affichage | Calque SVG `ui/AngleLayer.tsx` au-dessus de la page (patron `InstrumentLayer`), textes `rb-instrument-bubble` posés à 24 px à l'intérieur de chaque sommet, sur la bissectrice. Jamais dans le canevas : rien à l'export. | brief choix 6 ; `InstrumentLayer.tsx:86`, `:382-386` ; coffre 0368 | oui |
| 19 | Angles : état | Ensemble d'identifiants, état de session du moteur (par onglet), non enregistré, non exporté, non annulable ; un élément supprimé en sort (`prune`) ; bouton pressé quand la sélection a ses angles montrés. Clavier : Maj+F10, flèches jusqu'à « Angles », Entrée. | brief choix 6 ; `keys.ts:106-109` ; `object-bar.ts:60-66` | oui |
| 20 | Centre de rotation : état | `{ page, x, y } | null` dans l'outil Sélection (comme l'axe du Symétrique), lu par la poignée, le clavier et le calque ; retiré au changement de page, à Échap en mode centre, par « Retirer le centre ». Non enregistré, non annulable. | brief choix 7 ; `select.ts:157-202` (mode miroir) ; coffre 0368 | oui (H2-4) |
| 21 | Centre : appui long | Outil Sélection, doigt ou stylet (jamais la souris), appui de `HOLD_MS` (500 ms) sans bouger (`HOLD_SLOP`) sur une partie vide de la page : menu « Centre de rotation » posé au point (aimanté par `magnetPoint`), par le menu de case (`createCellMenu`, `CellMenuItem.id` étendu) ; appui long sur la marque : « Retirer le centre ». **Sélection** : le contact sur une partie vide la vide aujourd'hui (`select.ts:441`) ; ce vidage n'est pas différé (le moins risqué : la bande, le toucher et leurs essais restent identiques) ; l'outil garde la sélection d'avant le contact et la **rend** à l'ouverture du menu ; un glisser au-delà de `HOLD_SLOP` annule le minuteur et laisse la bande d'aujourd'hui. **Doigt après stylet** : avec `fingerPansAfterPen` allumé, le doigt fait défiler et n'atteint pas la Sélection (`router.ts:287`) : l'appui long passe alors par le stylet, ou par le bouton de la barre (#22). | brief choix 7 ; `table.ts:145` ; `select.ts:428-442` ; `router.ts:287` ; `cell-menu.ts:10-24` | oui (H1-4) |
| 22 | Centre : bouton et clavier | Bouton « Centre de rotation » de la barre (pressé tant que le mode centre dure, patron `mirroring`) : entre en mode centre, marque au centre de la sélection (ou à sa dernière place), focus rendu à la scène (patron du Symétrique, `App.tsx:704`) ; flèches = curseur-nœud partagé (`createNodeCursor` : une case sur grille aimantée, `FREE_STEP` = 10 sans), Entrée pose et sort du mode, Échap retire le centre et sort. **Sortie au doigt** : retoucher le bouton pressé sort du mode et garde le centre ; « Retirer le centre » : appui long sur la marque (menu), ou dans le menu « … » de la barre quand un centre est posé. | brief choix 7 ; `node-cursor.ts:35-60` ; `grid-walk.ts:20` ; `App.tsx:670`, `:704` ; `object-bar.ts:30-31` (« … »), `:60-62` (pressé) | oui (H2-9) |
| 23 | Centre : marque | Champ `center` du calque d'édition, peint par le peintre de la poignée d'origine du Repère (anneau de 24 px, cible 48 px), avec une croix ; glissable au doigt à tout moment avec l'outil Sélection, mode centre ou non (aimanté). Jamais à l'export. | `overlay.ts:77` ; `canvas2d.ts:30`, `:988-1000` | oui |
| 24 | Rotation autour du centre : calcul | `planRotateAbout(units, deg, cx, cy)` ajouté à `core/arrange.ts` (= `applyFull` de `rotationMatrix(cx, cy, deg)`) ; aperçu et écriture font le même calcul. | brief choix 8 ; `arrange.ts:110-151` | oui |
| 25 | Rotation autour du centre : écriture | Membres « matrice » (trait, forme, **image**) : une seule `Transform` avec la matrice pleine ; membres « place » (texte, tableau, média, modèle 3D) : une `Transform` de translation chacun ; le tout par `runAll`, un lot, **une étape**. Aucune commande nouvelle du cœur. **À vérifier par test** (tâche de rotation) : un tableau emporte ses éléments liés et un élément lié qui sort de sa case la quitte, dans chaque `Transform` (`with_linked`, `leaving_cells`, `commands.rs:1527-1528`) ; avec une `Transform` par membre « place », un tableau et un élément lié choisis ensemble ne doivent ni bouger deux fois ni se délier. | brief choix 8 ; `arrange.ts:155-158` (`reachOfKind`) ; `engine.ts:1042-1060`, `:1139-1166` (T21) ; `commands.rs:1527-1536` | oui |
| 26 | Rotation : gestes avec centre | Avec un centre posé sur la page montrée : poignée de rotation et Alt+T / Alt+Maj+T (±15°, `rotateSelection`, `engine.ts:687`) passent par `rotateAbout` ; Maj+R / Alt+Maj+R (±90°) suivent un autre chemin, `arrangeKey` → `arrange(how)` → `Arrange` (`engine.ts:679-684`, `:1850-1853`) : `arrange` intercepte `rotate-cw` / `rotate-ccw` et appelle `rotateAbout(±90)`. Les autres `how` (aligner, répartir, retourner) ne changent pas. Sans centre : comportement d'aujourd'hui (`Rotate` et `Arrange` du cœur, pivot = boîte). | brief choix 8 ; coffre 0346 ; `engine.ts:679-692`, `:1850-1856` ; `keys.ts:263-279` | oui |
| 27 | « Garder la figure de départ » | Interrupteur de la barre, montré seulement quand un centre est posé ; allumé, la rotation (les quatre touches et la poignée) pose une copie tournée et laisse l'original : `reflect` généralisé en `copyTransformed(ids, plan)` (extrait, `Transform`, `insertFragment`), une étape. **Aperçu** : l'original reste peint (`hidden` vide) et les fantômes montrent la copie, comme le glisser d'une copie (`select.ts:607` aujourd'hui masque les membres tournés : la branche « garder » ne les masque pas). État de session du moteur, éteint au départ. | brief choix 8 ; `engine.ts:1146-1166` ; `select.ts:594-607`, `:625-627` | oui (H2-5) |
| 28 | Géoplan : planche | Modèle « Géoplan » de `GRID_TEMPLATES`, après « Repère » : sorte `dots` (suffit, aucune sorte nouvelle, aucun schéma), pas **20 mm** (≈ 129 unités), clous de `lineWidth` 4 (carré de 8 px CSS, 16 px en 2x, coin sur un pixel entier), couleur `#182946` (`--rf-navy-500`, celle des axes du Repère). `GridTemplate` gagne un champ facultatif `lineWidth` lu par `withTemplate`. | brief choix 9 ; `grid-edit.ts:92`, `:369-400` ; `grid-paint.ts:6`, `:41` ; charte l. 24 | oui |
| 29 | Géoplan : pourquoi 20 mm | Écart entre deux clous ≥ 48 px à la page ajustée sur iPad 820 px (820/1920 × 129 ≈ 55 px) ; 15 mm donnerait 41 px. Environ 15 × 8 clous sur une page 1920 × 1080. | règle des 48 px (brief, règles transverses) ; `page.ts:4-5` ; `grid-edit.ts:311-312` | oui (H1-5) |
| 30 | Entrée « Géoplan » | Action `geoboard` (`ACTION_TABLE` « Géoplan », `ACTIONS`, `HostTargets.geoboard?`) jouée par l'App : `draftOf` → `withTemplate(Géoplan)` → `withSnap(true)` → `toGrid` → un `SetGrid` (une étape ; même grille : aucune, D38), puis outil Tracé, aspect Élastique allumé. Remplace la grille de la page (Repère compris), comme un modèle de la galerie. | brief choix 9, 10 ; `App.tsx:409-438` ; `grid-edit.ts:232`, `:248`, `:319` ; `toolbar-host.ts:121-126` | oui |
| 31 | Élastique : outil | Le Tracé sur grille d'OG71, sans outil nouveau : fermeture au premier clou (`settle`), étiquette d'aire et de périmètre gardée (D26). L'aspect vient d'un style passé au Tracé par le moteur (`() => traceStyleOf(item, elastic)`) ; `trace.ts` ne change que par l'extraction de `writeClosed` (#4), jamais pour l'élastique. | brief choix 10 ; `trace.ts:198-237` ; `engine.ts` fabrique `deps.tools.trace?.(ctx, () => item)` | oui |
| 31b | Élastique : geste sur les clous | **On touche les clous un par un** : chaque toucher ajoute un sommet et le segment élastique du Tracé est droit, oblique compris (`if (tap) add(d, c.aim)`, `trace.ts:485`, D12) ; toucher le premier clou ferme. Le **glisser** garde la règle D11 d'aujourd'hui : il suit les lignes de la grille de points, en équerre (`walk`, `grid-walk.ts:103-112` ; `follow`, `trace.ts:428`) ; il n'est pas changé pour l'élastique (moins risqué : `grille-trace-navigateur.mjs` et `trace.test.ts` restent vrais, et le lot ne touche pas `trace.ts` au-delà de l'extraction). L'Aide le dit : « Élastique : toucher les clous un par un ; toucher le premier clou ferme. » | `trace.ts:424-432`, `:480-490` ; `grid-walk.ts:103-112` ; OG71 D11, D12 | oui (H1-8) |
| 32 | Élastique : aspect | Épaisseur 8 (l'« épais » des options), sans fond, tracé net (rugosité 0), trait plein. | `tool-options.ts:110-112` | oui |
| 33 | Élastique : 6 couleurs | Couleurs de contenu (hors charte, charte l. 40), prises dans la palette de page `OPEN_COLOR`, nuance 800 : Rouge `#e03131`, Orange `#e8590c`, Jaune `#f08c00`, Vert `#2f9e44`, Bleu `#1971c2`, Violet `#9c36b5`. Le violet de l'accent `#6044EB` (contour de l'élément choisi) est écarté pour ne pas se confondre avec la sélection. | `docs/design/charte.md:18`, `:40` ; `ui/open-color.ts:8-24` | oui (H1-6) |
| 34 | Élastique : choix | Section `elastic` du panneau du Tracé : « Élastique » avec « Sans » et les 6 pastilles (nommées), rendues par la fonction `swatch` du panneau (`OptionsPanel.tsx:349`, sa clé `k` étendue à `"elastic"`), cibles de 48 px ; allumé, les sections Trait, Largeur et Arrière-plan du Tracé se cachent. État de session, éteint au départ, allumé par « Géoplan ». | `tool-options.ts:76-87` ; `OptionsPanel.tsx:349-352` ; brief choix 10 | oui (H2-6) |
| 35 | Élastique au clavier | Ctrl+Maj+O, onglet Maths, « Géoplan », Entrée ; puis le curseur-nœud du Tracé (flèches, une case), Entrée accroche (segment droit, comme le toucher), Entrée sur le premier clou ferme. | brief choix 10 ; `engine.ts:1933` (D30) ; `keys.ts:236` | oui |
| 35b | Cibles de 48 px | Contrôles neufs hors de la barre de l'élément : 48 px (− et + du nombre de côtés, choix des triangles, pastilles, marque du centre, menu du centre). Le menu de case garde ses 44 px pour le tableau ; le menu du centre s'ouvre avec un attribut `data-size="48"` qui porte ses boutons à 48 px (`.rb-cell-menu[data-size="48"] button`). La **barre de l'élément** garde son format (boutons de 36 px, cible de 44 px par pseudo-élément, pas de 44 px, `rb.css:311-316`) pour ses trois boutons neufs : une cible de 48 px dans un pas de 44 px chevaucherait les voisins (gap 8 px), et la porter à 48 px pour toute la barre change OG41 hors zone. Écart au brief écrit ici et dans la PR. | brief (règles transverses) ; `rb.css:311-316` ; `cell-menu.ts:1-4` ; OG41 D18, D26 | oui (H1-7) |
| 36 | Aide | Nouvelles lignes de `MATHS_GESTURES` (groupe « Maths » d'OH46) : Polygone, Nombre de côtés, Angle en tournant, Angles, Centre de rotation, Garder la figure de départ, Géoplan, Élastique (« toucher les clous un par un ; toucher le premier clou ferme »), et la conséquence de #3 (une poignée de côté ne garde pas les côtés égaux) ; la ligne `F` entre dans `SHORTCUTS` avec `toolKey`. Même table dans la PR. | brief (règles transverses) ; `shortcuts.ts:5-8`, `:168-179` ; `HelpPanel.tsx:72` | oui |
| 37 | Vocabulaire | Seuls les noms du brief ; aucun mot de `vocabulaire-interdit.json` (dont « objet », « pixel », « rendu ») ni « pivot » ; rien ajouté à `vocabulaire-dette.json`. | brief ; `apps/web/vocabulaire-interdit.json` | oui |
| 38 | Essai et captures | Nouvel essai `scripts/essais/geometrie-navigateur.mjs` (patron `instruments-navigateur.mjs` : CDP touch, `deviceScaleFactor` 2, bureau 1 280 × 800 et iPad 820 × 1 180), joué par `verifier.sh --e2e` à côté d'`instruments-navigateur.mjs` ; captures avant/après dans `docs/design/captures/geometrie/`. | brief ; `instruments-navigateur.mjs:3-6`, `:27`, `:53-71` ; `verifier.sh:226`, `:235-236` | oui |

Questions consommées : 40 / 40 (#31b et #35b ajoutées par la contre-relecture).

## 3. Carte d'impact

Rubriques déduites (le profil n'a pas de ligne « Surfaces d'impact ») : registre et barre, clavier et Aide, outils du
moteur, sélection et rotation, calque et affichage, grille, persistance et export, CLI, coque, tests et essais.

### Registre, barre, profils

| Endroit | Touché ? | Pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/toolbar.ts:101-119` (`TOOL_TABLE`) | oui | entrée `polygon: { label: "Polygone", choice: "polygon" }` | V |
| `apps/web/src/toolbar.ts:122` (`ACTION_TABLE`) | oui | entrée `geoboard: { label: "Géoplan" }` | V |
| `apps/web/src/class-tools.ts:20-37` (`CLASS_TOOLS`) | oui | deux lignes `tab: "maths"` | V |
| `apps/web/src/app/toolbar-host.ts:35-77`, `:84-127` | oui | `HostTargets.geoboard?()`, `ACTIONS.geoboard` ; `SelectionAction` + `angles`, `rotation-center`, `keep-original` | V |
| `apps/web/src/profile-edit.ts:192-204` | non | catalogue tiré des tables : Polygone et Géoplan y apparaissent seuls | V |
| `apps/web/src/toolbar-profiles.ts` | non | profils livrés inchangés (hors de la rangée du haut) | V |
| `apps/web/src/toolbar.ts:634` (`ACTION_REQUIRES`, constat ouvert) | non | aucune capacité requise : constat non aggravé | V |
| `apps/web/src/ui/icons.ts:266-309` | oui | icônes Lucide trait 1,5 : polygon, geoboard, angles, rotation-center, keep-original (noms Lucide exacts à vérifier au commit épinglé) | S |
| `apps/web/src/ui/Toolbar.tsx:309` (`MAGNET_TOOLS`) | oui | `polygon` montre la rangée Aimant | V |
| `apps/web/src/ui/Toolbar.tsx:375` (`SHAPE_FAMILIES`) | non | Polygone hors de la rangée Formes (brief choix 1 : onglet Maths) | V |

### Clavier et Aide

| Endroit | Touché ? | Pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/engine/input/keys.ts:300-310` (`ToolKeyChoice`, `TOOL_KEYS`, `toolKey`) | oui | `f: "polygon"` | V |
| `apps/web/src/engine/input/keys.ts:263-287` (`arrangeKey`, `rotateKey`) | non | lus tels quels ; le moteur décide du centre | V |
| `apps/web/src/engine/input/keys.ts:315-326` | non | J Q U C N gardées | V |
| `apps/web/src/ui/shortcuts.ts:5-8`, `:168-179` | oui | ligne F ; lignes de `MATHS_GESTURES` | V |
| `apps/web/src/ui/HelpPanel.tsx:72` | non | lit `MATHS_GESTURES` sans changement | V |
| `apps/web/src/engine/input/router.ts:92` (`SWITCHABLE`) | oui | `polygon` commutable comme les formes | V |
| `apps/web/src/engine/input/gesture.ts:6`, `:29` (`DrawTool`) | oui | `"polygon"` | V |
| `apps/web/src/ui/stage-focus.ts:4` | oui | `polygon` garde le focus de la scène (− + Entrée) | S |

### Outils du moteur

| Endroit | Touché ? | Pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/engine/tools/trace.ts:198-219` | oui | `writeClosed` remplacé par l'appel à `writeClosedRing` | V |
| `apps/web/src/engine/tools/trace.ts:221-237` (`settle`) | non | inchangé, sert l'Élastique | V |
| `apps/web/src/engine/tools/closed-ring.ts` | oui (nouveau) | `writeClosedRing` partagé | — |
| `apps/web/src/engine/tools/polygon.ts` | oui (nouveau) | outil Polygone et géométrie des anneaux | — |
| `apps/web/src/engine/tools/shape.ts:20-34` | non | `constrainEnd`, `ANGLE_STEP_DEG` réutilisés | V |
| `apps/web/src/engine/tools/magnet.ts:19` | non | `magnetPoint` réutilisé | V |
| `apps/web/src/engine/tools/node-cursor.ts:35` | non | réutilisé par le centre | V |
| `apps/web/src/engine/tools/tool.ts:15-151` | oui | `PolygonTool` ; hooks `ctx.rotateAbout` ; méthodes centre de `SelectionTool` | V |
| `apps/web/src/engine/engine.ts:1212-1240` (fabriques, `tools`) | oui | fabrique `polygon` ; style de Tracé avec Élastique | V |
| `apps/web/src/engine/engine.ts:47-110` (`EngineState`) | oui | `polygon`, `elastic`, `anglesShown`, `angleable`, `centerPosed`, `centering`, `keepOriginal`, marques d'angle | V |
| `apps/web/src/app/board-session.ts:369-414` | oui | fabrique `polygon` ; menu passé à la Sélection | V |

### Sélection et rotation

| Endroit | Touché ? | Pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/core/arrange.ts:110-151` | oui | `planRotateAbout` exporté | V |
| `apps/web/src/core/fake-core.ts:1826` | non | `Rotate` du faux cœur inchangé | V |
| `apps/web/src/engine/engine.ts:687-692` (`rotateSelection`) | oui | centre posé : `rotateAbout` | V |
| `apps/web/src/engine/engine.ts:679-684` (`arrange`), `:1850-1853` | oui | centre posé : `rotate-cw` / `rotate-ccw` vers `rotateAbout(±90)` ; bulle après Maj+R | V |
| `apps/web/src/engine/engine.ts:560-561` (`viewW`, `viewH`) | oui | `ctx.viewCenter` pour Entrée du Polygone | V |
| `apps/web/src/engine/input/router.ts:287` (`fingerPansAfterPen`) | non | lu : le doigt défile après le stylet, l'appui long au doigt n'a alors pas lieu | V |
| `apps/web/src/engine/engine.ts:1139-1166` (`reflect`) | oui | généralisé en `copyTransformed` ; `reflect` l'appelle | V |
| `apps/web/src/engine/engine.ts:1856` | oui | rotation clavier : bulle, centre | V |
| `apps/web/src/engine/tools/select.ts:268-274`, `:393-401`, `:526-528`, `:594-607` | oui | pivot = centre ; aperçu `planRotateAbout` ; écriture par `ctx.rotateAbout` ; bulle | V |
| `apps/web/src/engine/tools/select.ts:428-442` (appui long L2, vidage au contact) | oui | appui long sur la page vide : menu du centre ; sélection d'avant gardée puis rendue ; vidage de la ligne 441 inchangé | V |
| `apps/web/src/engine/tools/select.ts:594-607` (aperçu de rotation) | oui | branche « garder » : original peint, fantômes de la copie | V |
| `apps/web/src/engine/tools/trace.ts:424-432`, `:480-490` | non | glisser en équerre et toucher droit gardés pour l'élastique (#31b) | V |
| `apps/web/src/ui/OptionsPanel.tsx:349` (`swatch`) | oui | clé `"elastic"` | V |
| `apps/web/src/ui/rb.css:311-316` (barre de l'élément, 44 px) | non | format gardé (#35b) | V |
| `apps/web/src/engine/tools/handles.ts:84-99` | non | `rotateAngle`, `matrixAngle` réutilisés | V |
| `apps/web/src/engine/tools/mirror.ts` | non | patron seulement | V |

### Barre de l'élément et calques

| Endroit | Touché ? | Pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/ui/object-bar.ts:18-84` | oui | 3 actions, prédicats, apparence, jeu | V |
| `apps/web/src/ui/ObjectBar.tsx` | non (S) | rend la table ; largeur iPad à vérifier par l'essai | S |
| `apps/web/src/ui/item-state.ts:48-51` (`ToolbarView`) | oui | champs des trois boutons | V |
| `apps/web/src/ui/App.tsx:670`, `:704` | oui | focus rendu à la scène après « Centre de rotation » | V |
| `apps/web/src/ui/App.tsx:409-438` | oui | action Géoplan (grille + outil) | V |
| `apps/web/src/ui/trace-hud.ts:13-20`, `:43` | oui | champ `bubble` (texte SVG `rb-instrument-bubble`) | V |
| `apps/web/src/ui/cell-menu.ts:10-14` | oui | `id` + `"rotation-center"`, `"remove-center"` | V |
| `apps/web/src/ui/AngleLayer.tsx` | oui (nouveau) | calque des angles | — |
| `apps/web/src/ui/rb.css:831` | non | `.rb-instrument-bubble` réutilisée telle quelle | V |
| `apps/web/src/ui/InstrumentLayer.tsx` | non | patron seulement | V |
| `apps/web/src/engine/render/overlay.ts:52-127` | oui | champ `center` (fusion, clé, vide) | V |
| `apps/web/src/engine/render/canvas2d.ts:988-1000` | oui | peintre de l'anneau partagé origine/centre | V |
| `apps/web/src/ui/tool-options.ts:10-24`, `:76-87`, `:147` | oui | sections `polygonSides`, `elastic` ; `polygon` dans `DRAW` | V |
| `apps/web/src/ui/OptionsPanel.tsx` | oui | corps des deux sections | V |

### Grille

| Endroit | Touché ? | Pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/grid-edit.ts:369-400` | oui | `GridTemplate.lineWidth?`, modèle « Géoplan », `withTemplate` | V |
| `apps/web/src/grid-edit.ts:403-412` (`templateOf`) | non | le Géoplan se distingue par le pas et la couleur | V |
| `apps/web/src/ui/GridPanel.tsx` | non (S) | galerie : une tuile de plus, lue de `GRID_TEMPLATES` | S |
| `apps/web/src/engine/render/grid-paint.ts:41` | non | `dotSizePx` porte des clous de 8 px | V |
| `crates/roomboard-core/src/grid.rs` | non | sorte `dots` existante | V |

### Persistance, export, CLI, coque

| Endroit | Touché ? | Pourquoi | V/S |
|---|---|---|---|
| `crates/roomboard-core/src/shape.rs`, `commands.rs` | non | aucune commande ni champ ; marge Wasm inchangée | V |
| `apps/web/src/app/pdf-export.ts` | non | lignes fermées ordinaires : essai seulement | S |
| `apps/cli/src/` | non | aucun format ni commande ; essai d'export d'un fichier à polygone et élastique | S |
| `apps/desktop/src-tauri` | non | aucun accélérateur (recherche vide) | V |
| Format `.roomboard` | non | aller-retour d'un fichier d'avant le lot : identique | S |

### Tests et essais

| Endroit | Touché ? | Pourquoi | V/S |
|---|---|---|---|
| `scripts/essais/geometrie-navigateur.mjs` | oui (nouveau) | S1 à S5 au doigt puis au clavier, captures 2x | — |
| `scripts/verifier.sh:235-236` | oui | ligne de l'essai neuf dans le bloc e2e | V |
| `scripts/tests/verifier-e2e.test.sh` | oui (S) | liste des essais e2e | S |
| `apps/web/src/engine/tools/trace.test.ts` | non | à garder vert (extraction sans changement) | V |
| `apps/web/src/engine/tools/select.test.ts` | non | à garder vert : rotation sans centre | V |
| `apps/web/src/engine/engine.test.ts` (`reflect`, OG73) | non | à garder vert : Symétrique | V |
| `apps/web/src/ui/shortcuts.test.ts` | non | doublons refusés : F ne doit pas doubler | V |
| `apps/web/src/vocabulaire.test.ts` | non | à garder vert | V |
| `apps/web/src/engine/zone-s6-banc.test.ts` | non | empreinte S6 à garder (non lu : rien du rendu des éléments ne change) | S |
| `apps/web/src/grid-edit.test.ts`, `GridPanel.test.tsx` | non | galerie : nombre de modèles peut être figé (à vérifier) | S |
| `scripts/essais/instruments-navigateur.mjs`, `barre-objet-navigateur.mjs`, `grille-trace-navigateur.mjs` | non | à garder verts | V |
| `scripts/essais/cli-essai.mjs` | non | à garder vert | V |

### Effets de bord sur l'existant

- `writeClosed` sort de `trace.ts` : le Tracé écrit la même suite de commandes. Test : `trace.test.ts` (inchangé) + test de `closed-ring.test.ts`.
- `reflect` passe par `copyTransformed` : Symétrique identique. Test : tests OG73 de `engine.test.ts` et `mirror.test.ts`.
- Poignée de rotation et Alt+T / Maj+R : changent **seulement** quand un centre est posé sur la page montrée. Test : `select.test.ts` (sans centre, `Rotate` écrit comme avant) + nouveau cas avec centre.
- Appui long sur une partie vide de la page avec la Sélection : ouvrait une bande vide, ouvre maintenant le menu du centre (doigt et stylet) et rend la sélection vidée au contact. Tests : `select.test.ts` (appui long : menu et sélection rendue ; glisser au-delà de `HOLD_SLOP` : bande d'aujourd'hui ; toucher bref : sélection vidée comme aujourd'hui) ; essai S4.
- Maj+R / Alt+Maj+R : avec un centre posé, ils tournent autour de lui au lieu d'`Arrange`. Test : `engine.test.ts` (sans centre : `Arrange rotate-cw` écrit comme avant ; avec centre : un lot, une étape).
- Barre de l'élément : 1 à 3 boutons de plus selon la sélection. Test : `object-bar.test.ts` ; largeur iPad : essai S4.
- Galerie de la grille : une tuile « Géoplan » de plus. Test : `grid-edit.test.ts`, `GridPanel.test.tsx`.
- Lettre F : sans effet jusqu'ici, choisit maintenant le Polygone. Test : `keys.test.ts`, `shortcuts.test.ts`.

### Chantiers en cours

- Worktrees : `/home/adminjd/.cache/tmp/oh47-clone` (main, propre), ce worktree. Aucun autre.
- PR 137 (OH13 Rideau, Projecteur, Loupe, brouillon) : mêmes fichiers `class-tools.ts`, `toolbar.ts`, `toolbar-host.ts`, `engine.ts`, `keys.ts`, `canvas2d.ts`, `App.tsx`, `board-session.ts`, `HelpPanel.tsx`, `icons.ts`, `item-state.ts`, `shortcuts.ts`, `rb.css`, `verifier.sh` : conflits de voisinage probables ; touches Alt+R, Alt+P, Alt+L sans collision avec F.
- PR 133 (OH46 M4 formule, à ne pas toucher) : `class-tools.ts`, `toolbar.ts`, `engine.ts`, `select.ts`, `App.tsx`, `board-session.ts`, `icons.ts`, `shortcuts.ts`, `rb.css`, `verifier.sh` : même risque, celui qui fusionne en second rebase.
- PR 135 (OH68 PDF) : aucun fichier commun.

### Termes cherchés

- Graphe : `affected "writeClosed"` (aucun nœud unique), `affected "reflect"` (createEngine, board-session, tests), `affected "withTemplate"` (GridPanel, App.tsx:425, tests).
- Texte (`git grep`, `grep -rn`) : `planRotate|rotationOf|rotationMatrix|mirrorPlan` ; `"Rotate"|mode === "rotate"|pivot` ; `rotateKey|arrangeKey` ; `INSTRUMENT_OPEN_KEYS|CALCULATOR_KEY` ; `key(\.toLowerCase\(\))? === "[a-zA-Z]"|code === "Key[A-Z]"` ; `"Key[FIWXYZ]"` ; `accelerator|global_shortcut` (coque, vide) ; `"\+"|Equal|Minus|NumpadAdd` ; `curseur-nœud|createNodeCursor|FREE_STEP` ; `writeClosed|settle` ; `appui long|HOLD_MS|contextmenu` ; `bulle|bubble|rb-instrument-bubble` ; `GRID_TEMPLATES|withTemplate|dots|lineWidth` ; `SetGrid` (ui, app) ; `"point"` (endroits d'un outil neuf) ; `swatch|OPEN_COLOR` ; `WIDTH_OPTIONS` ; `isLine|isClosedShape|worldPoints|twiceArea|applyMatrix|normDeg` ; `.origin` (rendu) ; `MATHS_GESTURES` ; `gh pr diff 137 | 133 | 135 --name-only`.

### Modules à réutiliser ou à étendre

| Besoin du chantier | Module existant (chemin:ligne) | Interface appelée ou étendue | Décision |
|---|---|---|---|
| Écrire une ligne fermée en une étape | `engine/tools/trace.ts:198` (`writeClosed`, interne) | sort en `engine/tools/closed-ring.ts` : `writeClosedRing(ctx: Pick<ToolContext, "doc" \| "insert">, page: string, ring: readonly Pt[], style: StrokeStyle, fill: string \| null, look?: Look): boolean` ; le Tracé et le Polygone l'appellent | étendre (extraction) |
| Fin du tracé élastique, fermeture au premier clou | `engine/tools/trace.ts:221` (`settle`) | inchangé | réutiliser |
| Sommets aimantés | `engine/tools/magnet.ts:19` (`magnetPoint`) | `magnetPoint(ctx, page, x, y)` | réutiliser |
| Côté calé sur 15°, cadre carré | `engine/tools/shape.ts:23` (`constrainEnd`), `:20` | `constrainEnd("line" \| "rect", x0, y0, x1, y1)` | réutiliser |
| Anneaux des polygones | aucun (`regular|polygon|isoscel` : rien hors import) | nouveau `engine/tools/polygon.ts` : `regularRing(a: Pt, b: Pt, n: number): Pt[]`, `isoscelesRing(a: Pt, c: Pt): Pt[]`, `rightRing(a: Pt, c: Pt): Pt[]`, `createPolygonTool(ctx, style, opts: () => PolygonOpts): PolygonTool` | nouveau module |
| Curseur clavier du centre | `engine/tools/node-cursor.ts:35` (`createNodeCursor`) | `show(from)`, `move(dir, n)`, `at()`, `hide()` | réutiliser |
| Pas sans grille | `engine/tools/grid-walk.ts:20` (`FREE_STEP`) | via `node-cursor` | réutiliser |
| Matrice de rotation autour d'un point | `core/arrange.ts:127` (`rotationMatrix`), `:110` (`applyFull`, interne) | ajout `planRotateAbout(units, deg, cx, cy): Array<readonly [string, Matrix]>` | étendre |
| Membres et portée | `core/arrange.ts:155` (`reachOfKind`) ; `engine/tools/select.ts:257` (`rotateMembers`) | tels quels | réutiliser |
| Rotation sans centre | `engine/engine.ts:687` (`rotateSelection`, `Rotate`) ; `:679` (`arrange`, `Arrange`) | inchangés hors centre ; `arrange` intercepte `rotate-cw` / `rotate-ccw` quand un centre est posé | réutiliser / étendre |
| Centre de la vue pour Entrée | `engine/engine.ts:560-561` (`viewW`, `viewH`) ; `engine/camera.ts` (`screenToWorld`) | `ToolContext.viewCenter?(): Pt` | étendre |
| Pastilles de couleur du panneau | `ui/OptionsPanel.tsx:349` (`swatch`) | clé `k` + `"elastic"` | étendre |
| Taille du menu du centre | `ui/cell-menu.ts:2` (44 px) | `open(x, y, items, { size: 48 })` → `data-size="48"` sur la racine | étendre |
| Rotation en place autour du centre | `engine/engine.ts:1042` (`runAll`), `:1146` (`reflect`, règle T21) | nouveau `rotateAbout(ids, deg, c, keep)` du moteur, exposé à l'outil par `ctx.rotateAbout` | étendre |
| Copie tournée | `engine/engine.ts:1146` (`reflect`) | généralisé : `copyTransformed(ids, plan: (members) => Array<readonly [string, Matrix]>): boolean` ; `reflect` = `copyTransformed(ids, (m) => mirrorPlan([{ members: m }], axis))` | étendre |
| Angle de la poignée | `engine/tools/handles.ts:88` (`rotateAngle`), `:99` (`matrixAngle`) | tels quels | réutiliser |
| Angle 0-359 | `instruments/model.ts:101` (`normDeg`) | `normDeg(a)` | réutiliser |
| Bulle : style | `ui/rb.css:831` (`.rb-instrument-bubble`), `ui/InstrumentLayer.tsx:32-33` (`BUBBLE_H_PX`) | même classe | réutiliser |
| Bulle : place et DOM | `ui/trace-hud.ts:13-20` (`TraceHudState`), `select.ts:178` | `TraceHudState.bubble?: { text: string; at: readonly [number, number]; gap: number } \| null` | étendre |
| Menu de l'appui long | `ui/cell-menu.ts:10-17` (`CellMenu.open`) | `open(x, y, items)` ; `CellMenuItem.id` + `"rotation-center" \| "remove-center"` | étendre |
| Durée de l'appui long | `engine/tools/table.ts:145` (`HOLD_MS`, `HOLD_SLOP`) | tels quels | réutiliser |
| Marque du centre | `engine/render/canvas2d.ts:988-1000` (poignée d'origine), `overlay.ts:77` | peintre extrait `paintRingHandle(ctx, x, y, active, cross)` ; champ `center?: { x; y; active }` | étendre |
| Sommets d'une forme | `core/shapes.ts:16` (`linePath`), `:150` (`boxPolygon`), `:202` (`applyMatrix`) ; `engine/tools/line-points.ts:24` (`worldPoints`) | tels quels | réutiliser |
| Orientation d'un anneau | `engine/tools/grid-walk.ts:212` (`twiceArea`) | `twiceArea(pts)` | réutiliser |
| Angles aux sommets | aucun (`vertexAngle|angleAt|interior` : rien) | nouveau `engine/tools/angles.ts` : `cornersOf(v: ElementView): Pt[] \| null` (null : ellipse, ligne ouverte, ligne courbe) ; `vertexAngles(pts: readonly Pt[]): { at: Pt; inward: Pt; deg: number }[]` | nouveau module |
| Calque SVG au-dessus de la page | `ui/InstrumentLayer.tsx:86`, `:382-386` | patron (caméra, `pointer-events="none"`) : `AngleLayer(props: { engine; marks: Accessor<readonly AngleMark[]> })` | nouveau module (patron réutilisé) |
| Boutons de la barre de l'élément | `ui/object-bar.ts:18-84` (`OBJECT_ACTIONS`, `SHOWN`, `LOOK`, `PLAY`) | 3 lignes par table | étendre |
| Focus rendu après un bouton à mode | `ui/App.tsx:704` | condition élargie à `rotation-center` | étendre |
| Outil dans l'onglet Maths | `class-tools.ts:15-37` (`tool()`, `action()`, `CLASS_TOOLS`) | 2 lignes | étendre |
| Action de la boîte | `app/toolbar-host.ts:84-127` (`ACTIONS`) | `geoboard: (t) => t.geoboard?.()` | étendre |
| Modèle de grille | `grid-edit.ts:381` (`GRID_TEMPLATES`), `:393` (`withTemplate`) | `GridTemplate.lineWidth?: number` ; ligne `geoplan` | étendre |
| Grille posée en un `SetGrid` | `grid-edit.ts:102`, `:232`, `:248`, `:319` ; `ui/App.tsx:431-438` | `toGrid(withSnap(withTemplate(draftOf(cur), GEOPLAN, gridScaleOf(page)), true))` puis `engine.run(SetGrid)` | réutiliser |
| Couleurs de l'élastique | `ui/open-color.ts:8-24` (`OPEN_COLOR`) | `ELASTIC_COLORS = [OPEN_COLOR[2][4], …]` (6 nuances 800) | réutiliser |
| Épaisseur épaisse | `ui/tool-options.ts:110` (`WIDTH_OPTIONS`, 8) | valeur 8 | réutiliser |
| Sections du panneau | `ui/tool-options.ts:10-24`, `:76` (`OptionKey`, `OPTION_ORDER`, `sectionsFor`) | `polygonSides`, `elastic` | étendre |
| Lettre d'outil | `engine/input/keys.ts:300-310` (`TOOL_KEYS`, `toolKey`) | `f: "polygon"` | étendre |
| Ouvrir la barre au clavier | `engine/input/keys.ts:106` (`objectMenuKey`) | tel quel | réutiliser |
| Table des gestes de l'Aide | `ui/shortcuts.ts:168` (`MATHS_GESTURES`) | lignes ajoutées | étendre |
| Essai navigateur | `scripts/essais/instruments-navigateur.mjs:27`, `:53-71` (`IPAD`, `touch`, `drag`) | recopie des gestes (constat ouvert `scripts/essais/gestes.mjs:1` : pas d'export commun, non aggravé si l'essai importe `gestes.mjs`) | réutiliser |

Constats d'architecture des zones touchées (`docs/architecture-constats.md`) : `annotation-page.ts:35` (projection
champ par champ) n'est pas aggravé (les champs neufs sont de la sélection, absente de la vue d'annotation) ;
`scripts/essais/gestes.mjs:1` (gestes recopiés) : l'essai neuf importe `gestes.mjs` plutôt que d'en recopier ;
`rb.css:203` (48px littéral) : les nouvelles règles emploient `--rb-btn-m`. Aucun constat à fermer.

## 4. Hypothèses à revoir

Niveau 1 (difficiles à défaire ou visibles des utilisateurs) :

- **H1-1** (#10) Lettre **F** pour le Polygone (aucun lien avec « polygone » ; « Figure »). Autres lettres libres : I, W, X, Y, Z.
- **H1-2** (#5) Polygone régulier tracé par son premier côté, figure à gauche du sens du glisser (convention GeoGebra) ; l'autre choix (du centre vers un sommet) se ferait dans `polygon.ts` seul.
- **H1-3** (#6) Triangles isocèle et rectangle tracés par un cadre (sommet au bord du doigt ; angle droit au coin de l'appui).
- **H1-4** (#21) Appui long sur la page vide (outil Sélection) : il ouvre le menu du centre au lieu d'une bande vide ; doigt et stylet seulement.
- **H1-5** (#28, #29) Géoplan : pas de 20 mm, clous carrés de 8 px navy ; un clou rond demanderait une sorte de grille nouvelle (schéma).
- **H1-6** (#33) Six couleurs d'élastique prises dans `OPEN_COLOR` (nuance 800), le violet de l'accent écarté ; la charte ne donne pas de couleurs de contenu.
- **H1-7** (#35b) Les trois boutons neufs de la barre de l'élément gardent la cible de 44 px de la barre (OG41), en écart au 48 px du brief ; les autres contrôles neufs ont 48 px.
- **H1-8** (#31b) Élastique : on touche les clous un par un (segment droit) ; un glisser reste en équerre le long des points, comme le Tracé d'aujourd'hui.

Niveau 2 :

- **H2-1** (#9) Réglage du polygone en session, 3 côtés équilatéral au départ, non gardé sur le poste.
- **H2-2** (#12) Taille par défaut : 4 pas de grille, sinon 200 unités.
- **H2-3** (#15) Bulle à 48 px au-dessus du doigt, 16 px à la souris ; au clavier au-dessus du cadre, 1,5 s.
- **H2-4** (#20) Centre ni enregistré ni annulable (une étape d'instrument d'OH45 l'est : non repris ici).
- **H2-5** (#27) « Garder la figure de départ » montré seulement quand un centre est posé, éteint au départ.
- **H2-6** (#34) Élastique : sections Trait, Largeur, Arrière-plan cachées quand il est allumé ; état gardé tant que la session dure, même hors Géoplan.
- **H2-7** (#18) Angles posés à 24 px à l'intérieur du sommet.
- **H2-9** (#22) Sortie du mode centre au doigt : retoucher le bouton pressé ; « Retirer le centre » par l'appui long sur la marque ou le menu « … ».
- **H2-8** (carte) Noms d'icônes Lucide (`pentagon`, `grip`, `locate-fixed`, …) à vérifier au commit épinglé.

## 5. Décisions d'architecture

**DA-1 — `writeClosedRing` partagé.** Contexte : le Polygone doit écrire une ligne fermée comme le Tracé, dont
l'écrivain est une fermeture interne (`trace.ts:198`). Décision : le module `engine/tools/closed-ring.ts` exporte
`writeClosedRing(ctx, page, ring, style, fill, look?)` ; le Tracé et le Polygone l'appellent. Conséquences : une seule
suite de commandes (extrait, `AddShape rect`, `ShapeToPolygon`, `SetLinePoints`, `insert`) ; `trace.test.ts` garde
la preuve que le Tracé n'a pas changé.

**DA-2 — Outil Polygone (`engine/tools/polygon.ts`).** Contexte : aucun module ne calcule de polygone régulier.
Décision : interface courte `createPolygonTool(ctx, style, opts): PolygonTool` (`GestureTool` + `key(e)` pour − + Entrée)
et trois fonctions pures `regularRing`, `isoscelesRing`, `rightRing`. Aperçu par `ShapePreview` (`polygon: true`,
`points`) du calque. Conséquences : l'outil n'écrit que par `writeClosedRing` ; aucune sorte du cœur ; testable seul.

**DA-3 — Rotation autour d'un point sans commande du cœur.** Contexte : `Rotate` tourne autour du centre des boîtes
(coffre 0346) ; le lot interdit toute commande nouvelle. Décision : `planRotateAbout` dans `core/arrange.ts`, écrit par
`rotateAbout` du moteur en `runAll` (une `Transform` partagée pour les membres « matrice », une par membre « place »,
règle T21), une étape ; copie par `copyTransformed`, généralisation de `reflect` ; deux entrées, `rotateSelection`
(Alt+T) et `arrange` (Maj+R). Conséquences : aperçu et écrit font le même calcul ; sans centre, rien ne change ; le
suivi des éléments liés d'un tableau (`with_linked`, `commands.rs:1527`) sous une `Transform` par membre est à prouver
par un test avant l'écriture.

**DA-4 — État de session de la géométrie.** Contexte : angles montrés, centre, « Garder la figure de départ »,
réglage du polygone et élastique ne vont jamais dans le document (coffre 0368). Décision : le centre vit dans l'outil
Sélection (comme l'axe du Symétrique) ; les autres dans le moteur, exposés par `EngineState` ; un moteur par onglet ;
rien sur le poste. Conséquences : aucun format ne change ; tout se perd à la fermeture de l'onglet ; le chapitre 10 pourra
les garder par page.

**DA-5 — Calque des angles (`ui/AngleLayer.tsx`).** Contexte : les angles doivent se lire sans entrer dans l'export.
Décision : calque SVG au-dessus de la page, patron `InstrumentLayer`, classe `rb-instrument-bubble` ; données par
`vertexAngles(cornersOf(view))` du module pur `engine/tools/angles.ts`. Conséquences : jamais dans le canevas, le PDF
ou la CLI ; suit la caméra ; même style que la bulle d'angle.

**DA-6 — Géoplan = modèle de grille + Élastique.** Contexte : le brief veut le géoplan sans outil nouveau. Décision :
modèle `dots` de `GRID_TEMPLATES` (`lineWidth` facultatif ajouté à `GridTemplate`) et style de Tracé substitué par le
moteur (`traceStyleOf(item, elastic)`) ; `trace.ts` ne connaît pas l'élastique. Conséquences : un élastique fermé est
une ligne fermée ordinaire (export, CLI, aller-retour) ; ses couleurs restent des couleurs de contenu.

## 6. Scénarios d'acceptation

Joués par `scripts/essais/geometrie-navigateur.mjs` (pointeur `touch` par CDP, puis clavier), bureau 1 280 × 800 et
iPad 820 × 1 180, `deviceScaleFactor` 2, captures dans `docs/design/captures/geometrie/`.

- **S1 — Poser un hexagone et un triangle rectangle au doigt, puis au clavier.** Ouvrir « Outils de classe », onglet
  Maths, toucher « Polygone » ; toucher + jusqu'à « 6 » ; glisser sur la page : l'aperçu garde six côtés égaux ;
  lâcher : un hexagone fermé ; Ctrl+Z le retire d'un coup. Revenir à 3 côtés, « Triangle rectangle », glisser un
  cadre : angle droit au coin de l'appui. Au clavier : F, + deux fois, Entrée : un pentagone au centre de la vue, choisi ;
  flèche droite le déplace d'un pas. Avec la grille aimantée, les deux premiers sommets tombent sur des nœuds.
- **S2 — Lire l'angle total en tournant.** Poser un pentagone neuf (angle 0°), le choisir, glisser la poignée de
  rotation avec Maj (pas de 15°) jusqu'à « 30° » : la bulle suit, au-dessus du doigt ; lâcher : elle disparaît, une
  étape. Au clavier : Alt+T trois fois : la bulle montre « 45° », « 60° », puis « 75° » (angle total, 30° + 3 × 15°),
  au-dessus du cadre, partie 1,5 s après ; Maj+R : « 165° » ; Alt+Maj+R : « 75° » ; Alt+Maj+T : « 60° ».
- **S3 — Montrer les angles d'un triangle.** Choisir un triangle équilatéral, toucher « Angles » : « 60° » à chaque
  sommet ; toucher encore : masqués. Un rectangle : quatre « 90° » ; une ellipse : pas de bouton. Au clavier : Maj+F10,
  flèches jusqu'à « Angles », Entrée. Exporter en PDF : aucun angle dans le fichier.
- **S4 — Tourner autour d'un point en gardant la figure.** Choisir le triangle, puis appui long sur une partie vide
  de la page : le menu « Centre de rotation » s'ouvre (boutons de 48 px) et le triangle **reste choisi** ; toucher
  l'entrée : la marque se pose sur le nœud voisin. Un toucher bref sur la page vide défait encore la sélection, un
  glisser y trace encore la bande. Rechoisir le triangle, allumer « Garder la figure de départ », glisser la poignée
  d'un quart de tour (Maj) : pendant le geste l'original reste peint et la copie suit ; au lâcher, une copie tournée
  autour du centre ; Ctrl+Z la retire d'un coup. Éteindre l'interrupteur ; Maj+R : le triangle tourne de 90° autour du
  centre (pas autour de lui-même), une étape ; Alt+T : 15° autour du centre. Au clavier : Maj+F10, « Centre de
  rotation », Entrée, flèches (une case), Entrée ; au doigt, retoucher le bouton pressé sort du mode ; appui long sur la
  marque : « Retirer le centre » ; changer de page : la marque disparaît. Capture iPad : la barre de l'élément tient sur
  une ligne.
- **S5 — Tendre des élastiques sur le géoplan, enregistrer, rouvrir.** Onglet Maths, « Géoplan » : la page prend la
  planche de clous (une étape), le Tracé s'allume en Élastique ; choisir « Vert » ; toucher quatre clous puis le
  premier : un carré vert épais, fermé, avec son aire ; Ctrl+Z le retire. Choisir « Rouge », toucher les clous (0, 0),
  (3, 0), (0, 2) puis le premier : un triangle rectangle dont le troisième côté est **oblique** (segment droit de clou à
  clou). Au clavier : Ctrl+Maj+O, Maths, « Géoplan », Entrée, flèches, Entrée à chaque clou, même triangle oblique. Enregistrer, rouvrir : la planche et l'élastique sont là ; un fichier
  enregistré avant le lot s'ouvre à l'identique ; l'export PDF et `node apps/cli/dist/roomboard.mjs export` dessinent
  polygones et élastiques.

## 7. Hors périmètre

- Mesure des longueurs et des aires (C3, touche M), droite graduée, fractions, monnaie, solides, traceur (lots C à E).
- Éditeur de formule (PR 133) : aucun fichier de la PR touché par ce lot au-delà des conflits de voisinage.
- Repère XY d'ActivInspire, lecture de l'origine importée ; reconnaissance de forme au stylo ; deuxième boîte ou onglet.
- Polygone dans la rangée « Formes » (proposé par OH20 M5, écarté par le brief choix 1).
- Toute commande, tout champ ou sorte nouvelle du cœur Rust, toute dépendance nouvelle.
- Polygone qui garde ses côtés égaux après une poignée de taille.

## 8. Portes immédiates

Aucune.
