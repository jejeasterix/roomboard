# Cadrage — og73-grille-classe (outils de classe sur la grille : C2, C6, C7, C4)

Cadrage autonome (aucune question à Jérôme, brief OG73). Base : `origin/main` @ `5652cfcf`. Numéros de ligne lus le 28/11
sur cette base ; ceux de la galerie G6 sont lus sur `origin/feat/grille-ecole` (PR 93, OG72, non fusionnée) et notés
« branche OG72 ». Graphe `~/.cache/graphes/roomboard/graphify-out/graph.json` du 28/11 23:24 : il a servi à l'orientation
(`affected`) ; la recherche texte (`git grep`) et la lecture directe ont tranché, car les noms en jeu sont surtout des
chaînes (`kind`, clés Yjs, libellés). Le profil n'a pas de ligne « Surfaces d'impact » : les rubriques sont déduites
(cœur Rust, cœur TS, moteur, rendu, interface, galerie, format et CLI, essais et tests).

## 1. Demande et gabarit

Livrer dans `main` (`verifier.sh --e2e : OK`) quatre outils de classe sur la grille, chacun jouable au doigt puis au
clavier dans `scripts/essais/grille-classe-navigateur.mjs`, captures 2x : **C2** colorier des cases au Pot, **C6** copier
en glissant (appui long, copie aimantée ; `Ctrl+D` puis flèches), **C7** symétrique d'une sélection par rapport à une
ligne de la grille (copie masquable), **C4** Repère (niveau de grille « axes », modèle de la galerie, origine
déplaçable, outil Point « A (2 ; 3) »). Règle de Jérôme, mot pour mot : « L'ensemble de nos actions doit toujours prendre
en compte l'utlisation tactile first et clavier second ».

Gabarit : **chantier** (40 questions au plus ; **40 consommées**).

Révision 1 (contre-relecture 1/2, 28/11) : D2, D3, D11, D13, D14, D20, D22-D26, D30, D32-D38 corrigées ; D40 ajoutée
(retour du focus à la scène) ; H1-8 à H1-10 et H2-10 à H2-12 ajoutées.

Ordre des lots (D1) : L1 = C2, L2 = C6, L3 = C7, L4 = C4. L4 est séparable et ne démarre qu'une fois OG72 (PR 93) dans
`main` ; L1 à L3 n'en dépendent pas.

## 2. Décisions

Rang 1 : brief OG73 (`~/.cache/tmp/og73-brief.md`) et coffre `02_Decisions`. Rang 2 : cadrages et PR (OG71, C8, OG23,
OG72). Rang 3 : le code.

| # | point | décision | source | réversible ? |
|---|---|---|---|---|
| D1 | Lots | L1 C2, L2 C6, L3 C7, L4 C4. L4 ne démarre que si la PR 93 est dans `main` ; sinon C4 reste au rapport comme reste moyen. C7 lit les axes de C4 par un point d'extension que L4 remplit (D29). | brief, « Prérequis » | oui |
| D2 | Où vit le code | Deux lots touchent le Rust, chacun au plus petit. L1 (C2) : une cible d'écriture des anneaux d'un `fill`, le champ `cells` et l'ordre de collision (D4, D5, D13). L3 (C7) : l'opacité admise sur un `fill` (D26). C6 et C4 sont en TS seul. Le calcul des cases, du miroir, des axes et des coordonnées vit en TS. | brief (« ce qui peut vivre côté TS y vit » ; copie « masquable » exigée) ; `grid.rs:13` (type inconnu gardé, ignoré) ; `arrange.ts:93-100` (retournement en TS) ; `engine.ts:1305-1318` (copie par extrait) ; `style.rs:161-163` (opacité refusée au `fill`) | oui |
| D3 | C2 : représentation | Un ensemble de cases = **un élément `fill`** (celui des zones du pot, C8) par page et par couleur, marqué `cells: true`, avec **un anneau par case** : 4 sommets pour un carré, 3 pour un triangle, en monde à l'écriture, ramenés en local par `fill_prelim`. Le rendu pair-impair des anneaux disjoints peint chaque case. Dans Calques, il s'appelle « Cases coloriées » (et non « Zone remplie ») ; la marque `data-zones` des essais C8 ne le compte pas. | brief (« un seul ensemble, pour rester légères ») ; `fill_element.rs:1-3`, `:76-133` ; `canvas2d.ts:699-702` (`fill(path, "evenodd")`) ; `query.rs:126-131` ; `app/layer-list.ts:31-38` ; `app/zone-marks.ts:63` | difficile (format) : DA-1 |
| D4 | C2 : écriture (Rust) | Nouvelle cible du pot `FillTarget::Cells { id: Option<String>, rings: Vec<Vec<f64>> }` dans `Command::Fill` (TS : `{ kind: "cells", id: string \| null, rings }`). `id` absent : `fill` neuf inséré **au rang 0** de la page, `cells: true`. `id` présent : `transform`, `w`, `h`, `contours`, `color` réécrits sur place (même rang, même id). `color` absente, anneau illisible, `id` qui n'est pas un `fill`, plus de `MAX_CELLS` anneaux : `BadFill`. Même géométrie et même couleur : aucune étape (D38 du socle). Vider un ensemble : `Delete`. Export Wasm `fill_cells(page, id, rings à plat [n, x0, y0, …], color)`, sur le patron de `fill_zone`. | `fill.rs:62-80` ; `commands.rs:317-321` ; `fill_element.rs:136-150` (`insert_fill`) ; `crates/roomboard-wasm/src/lib.rs:1745-1756` (`fill_zone`) ; `fill.rs:18-35` (`set_or_remove`) | oui (DA-2) |
| D5 | C2 : vue | `FillData` gagne `cells?: true` (lu par `read_fill`, rendu par la vue, le pont et le faux cœur). Tout autre `fill` reste sans le champ. | `api.ts:442-445` ; `fill_element.rs:38-73` ; `document.rs:423` | oui |
| D6 | C2 : quand le Pot colorie une case | Le Pot colorie une case si **(a)** l'aimant est allumé (`magnetOn`, Alt relâchée), **(b)** la page a un réseau de cases (D7), **(c)** au point d'appui, `hitTest` ne rend rien ou rend un `fill` `cells`. Sinon, rien ne change : forme, ligne fermée, texte, tableau, image, zone C8 et fond suivent `fillCommand`. Une forme posée sur les cases garde donc la priorité. Le bouton Aimant entre dans la rangée du Pot (`MAGNET_TOOLS` reçoit `fill`), pour voir et basculer l'état. | coffre 0337 (l'aimant est le seul état qui fait suivre la grille aux outils, « aucun réglage caché à côté ») ; `fill-target.ts:93-117` ; `magnet.ts:14-16` ; `Toolbar.tsx:309-327` | oui (H1-1) |
| D7 | C2 : quelle case | Réseau de cases = niveau **aimanté** le plus fin de type `squares`, `dots` ou `isometric` (règle du pas de `latticeOf`). Carreaux et pointé : rectangle `[ox + i·sx, oy + j·sy]` de côtés `sx`, `sy` (pointé : le carré entre quatre points). Isométrique : triangle de la maille (b1 = (s·√3/2, s/2), b2 = (0, s)), coupée par la diagonale b1 − b2, qui est une ligne de la grille. Seyès, lignes, portée : aucune case, le Pot fait comme avant. En mode Page, une case dont le centre sort du cadre est refusée. | brief (« carreaux, pointé, isométrique (triangles) ») ; `grid-walk.ts:11-16`, `:30-61` ; `grid.rs:299-308` ; OG71 D10-D11 | oui (H2-1) |
| D8 | C2 : toucher | Case vide : couleur courante. Case de même couleur : vidée. Case d'une autre couleur : retirée de son ensemble, ajoutée à celui de la couleur courante. « Aucune » : vidée. | brief (« toucher une case pleine de même couleur la vide ») ; `fill-target.ts:96` (« Aucune » sur un `fill` = `Delete`) | oui |
| D9 | C2 : glisser | Chaque case traversée prend la couleur courante. Les segments entre échantillons sont découpés au tiers du plus petit côté de case. Le glisser ne vide jamais, sauf avec « Aucune ». Seuil toucher/glisser : 8 px d'écran au doigt (`HOLD_SLOP`), 4 px à la souris et au stylet (`MIN_SHAPE_PX`). Pendant le geste, les cases visées sont montrées dans le calque d'édition. Annulé (paume, second doigt, `cancel`) : rien n'est écrit. | brief ; `fill.ts:41-46` (`cancel` et `abort` n'écrivent rien) ; OG71 D13 ; `table.ts:141-143` | oui |
| D10 | C2 : une étape par geste | Le geste rend une liste de commandes, une par ensemble touché : `Fill cells` ou `Delete`. Elles passent par `ctx.runAll`, donc une seule étape. Elles passent par la file du pot, qui garde l'ordre des clics (B13). `FillRequest` gagne `{ commands }`, joué par `runAll`. | `engine.ts:859-875` ; `tool.ts:18-20` ; `fill.ts:22-27`, `:47-53` ; `board-session.ts:402` | oui |
| D11 | C2 : retrouver l'ensemble | L'ensemble d'une couleur = le premier `fill` `cells` de la page (ordre de pile) de cette couleur, comparée en minuscules. Une case s'y reconnaît à son anneau : sommets égaux à 1e-3 pas près, après la `transform`. Plusieurs ensembles de même couleur (copie, symétrique, coller) : on ajoute au premier, on retire de celui qui contient la case. Avec la Sélection, toucher une case coloriée choisit **tout l'ensemble** de cette couleur : le glisser, Suppr, l'appui long de C6, « Symétrique » et « Cacher » visent tout l'ensemble. | défaut raisonnable ; `query.rs:283-299` (`hit_test` rend l'élément entier) ; `fill_element.rs:38-73` (anneaux en f64, lus en f32 par `fill_rings`) | oui (H2-2, H1-8) |
| D12 | C2 : plafond | 16 384 cases par ensemble (`MAX_CELLS`, Rust et TS ; au-delà, `BadFill`). L'outil ne l'envoie pas et dit « Trop de cases de cette couleur sur cette page ». | défaut prudent (anneaux réécrits en entier à chaque geste) | oui (H2-3) |
| D13 | C2 : dessin | Un `fill` `cells` se peint **avant les lignes de la grille**, comme une feuille coloriée : les lignes restent visibles. Les deux passes (écran et export) font de même. **La collision suit le dessin, quel que soit le rang** : `hit_test` essaie les `fill` `cells` après tous les autres éléments (deux tours sur `geoms`, Rust, L1). Sans cela, une copie (`duplicate`, `insertFragment`), un collage ou « Premier plan » poserait l'ensemble au-dessus des formes pour la collision, mais dessous pour l'œil. Le rang 0 de la création ne garde que l'ordre de Calques. Une ancienne version, qui ignore `cells`, le peint et le touche comme un `fill` ordinaire. | défaut de design (papier quadrillé colorié) ; `canvas2d.ts:556-571`, `:676-684` ; `query.rs:261`, `:283-299` ; `engine.ts:1305-1318` | oui (H1-2) |
| D14 | C2 : clavier | Avec le Pot, une flèche montre un **curseur de case** (à `CURSOR_HOME_PX`, ou à la dernière case). Les flèches avancent d'une case (Maj : 5), Espace joue le toucher (D8, une étape), Échap cache le curseur. Il disparaît au premier geste de pointeur. Espace n'est pris que curseur montré (Espace + glisser garde la vue). Touches lues dans `engine.key` avant l'espace de déplacement, comme le Tracé. Sans réseau de cases, le Pot ne prend aucune touche. Le focus vient à la scène quand on choisit le Pot (D40). | brief (« curseur-nœud d'OG71, `Espace` remplit ») ; OG71 D30-D31 ; `trace.ts:41`, `:349-380` ; `engine.ts:1380` | oui |
| D15 | C2 : gomme | Inchangée : elle ne vide pas les cases (elle coupe les traits ; un `fill` n'est jamais effacé entier). Vider : Pot « Aucune », ou même couleur. | coffre 0343 | oui (H2-4) |
| D16 | C6 : geste | Outil Sélection, doigt ou stylet. Un appui sur un dessin, gardé **500 ms** (`HOLD_MS`) à moins de **8 px** (`HOLD_SLOP`), arme la copie : le drag passe en mode `copy`. L'original reste peint ; un fantôme suit, aimanté par `moveDelta` (`snapDelta`, Alt brute). Le relâché pose la copie par `ctx.duplicate(ids, dx, dy, true)` : une étape, la copie est choisie. Un relâché sans mouvement après l'armement ne pose rien. L'unité copiée est celle du déplacement (groupe entier). | brief ; `table.ts:141-143` ; `select.ts:204-208`, `:337-341`, `:423-427` ; `engine.ts:1305-1318` | oui |
| D17 | C6 : seuil face à l'appui long existant | Aucun appui long n'existe dans Sélection sur un dessin (`select.ts:272-345`). Les appuis longs existants sont ailleurs : menu de case (outil Tableau, `table.ts:633`), retrait d'un sommet (Modifier les points, `line-edit.ts:136-152`), infobulle (boutons, `tooltip.ts:8`). Le menu de l'appareil est déjà empêché sur la scène (`sampler.ts:257-259`). On garde le même seuil, 500 ms et 8 px. Exclus : poignées, poignée « Déplacer » d'OG23, cellule ombrée (`tap-shade`), rectangle de sélection. La souris n'a pas d'appui long (patron de `line-edit.ts:136`) : `Ctrl+D` et flèches, ou « Glisser une copie » d'OG23. | code lu ; coffre 0323, 0294 | oui |
| D18 | C6 : retour visuel | À 500 ms, sans attendre le mouvement, un fantôme de la copie se pose sur l'original avec le badge « copie » d'OG23. `requestFrame`, sans vibration. | défaut ; `canvas2d.ts:594` (`paintCopyBadges`) ; `tool.ts:24` | oui (H2-5), porte visuelle |
| D19 | C6 : `Ctrl+D` aimanté | Aimant allumé : la copie est décalée d'**une case en diagonale** (pas du réseau de D20), puis aimantée par `snapDelta`. Aimant coupé : (10, 10) comme avant. | brief ; `engine.ts:1302-1304` ; `keys.ts:96` | oui (H1-3) |
| D20 | C6 : flèches aimantées | Aimant allumé et sélection présente : une flèche déplace d'**une case** (Maj : 5). Le pas brut est `step(ancre, dir, latticeOf(grid), n, row) − ancre` (`grid-walk.ts`), et non un pas fixe : en isométrique, un pas (s·√3/2, 0) tomberait à égale distance de deux nœuds, et l'arrondi de `snap_lattice` (`grid.rs:283`) choisirait au bruit des calculs. `ancre` = coin haut gauche de la boîte d'accroche de la sélection, posé par `magnetPoint` ; `row` = son y au premier appui, gardé tant que la sélection ne change pas (zigzag de `step`). En rangées : 1 px en x, la ligne voisine en y. Le pas est ensuite aimanté par `snapDelta` : une `Transform`, une étape. Aimant coupé : 1 px, Maj 5 px, comme avant. Cela vaut pour toute sélection, pas seulement après `Ctrl+D` : c'est l'aimant. | brief (« une case par appui ») ; `engine.ts:619-624` ; `keys.ts:273-282` ; `grid-walk.ts:151-170` ; `grid.rs:283` | oui (H1-3) |
| D21 | C7 : ce qui se retourne | Toute la sélection, dans le plan du retournement d'OG23. Trait, forme (rectangle, losange, ellipse, ligne, ligne fermée, flèche) et image : matrice de réflexion entière. Texte, tableau, média, 3D : seule la place suit (le texte n'est pas inversé). `fill` (zones et cases) : matrice entière. | `arrange.ts:1-4`, `:93-129`, `:155-158` | oui |
| D22 | C7 : écriture | Une étape, sans Rust. `doc.extract(page, ids)`, puis, dans l'extrait, une `Transform` par élément, calculée sur les vues de l'extrait par `mirrorPlan` (D21, DA-8). Puis `engine.insertFragment(extrait, 0, 0)`, qui pose la copie et la choisit, et `free()`. Les ids de l'extrait sont neufs, dans l'ordre de pile. | `engine.ts:1305-1318` ; coffre 0348 ; `copy.rs:241-243`, test `:508` ; `api.ts:534-537` | oui (DA-5) |
| D23 | C7 : choix de l'axe au doigt | « Symétrique » ouvre le **mode Axe**. La ligne la plus proche du doigt, verticale ou horizontale, s'allume (à moins de 24 px au doigt, 12 px à la souris et au stylet). Le fantôme miroir la suit. Relâcher sur une ligne écrit la copie (D22). Loin de toute ligne, rien ne s'écrit et le mode reste. Un toucher qui tombe sur la sélection vise quand même la ligne la plus proche : un axe peut traverser la figure. Sortie sans rien : Échap, le bouton « Annuler » du HUD, un changement d'outil ou de page. Un message dit « Touchez une ligne de la grille » (étiquette du HUD d'OG71). Le focus vient à la scène à l'ouverture du mode (D40). | brief ; OG71 D23 (portées doigt et souris) ; `ui/trace-hud.ts:12-23` | oui |
| D24 | C7 : lignes candidates | Elles viennent du niveau **visible** le plus fin d'un type connu, aimanté ou non. Carreaux, pointé, Seyès : verticales au pas `sx`, horizontales au pas `stepY`. Isométrique : verticales seules (colonnes au pas s·√3/2). Lignes et portée : horizontales seules. Plus les deux axes du Repère quand ils existent (point d'extension rempli en L4). Une grille invisible (`grid.visible` faux) ou un niveau invisible ne donne aucune ligne. Sans ligne candidate, « Symétrique » est grisé. Les diagonales restent hors périmètre. | brief (« une ligne de la grille (ou un axe de C4) ») ; `grid-walk.ts:30-46` | oui (H1-6) |
| D25 | C7 : clavier | « Symétrique » est un bouton de la rangée Sélection (Tab, Entrée) ; Entrée ouvre le mode Axe et met le focus sur la scène (D40). En mode Axe, ← et → choisissent un axe vertical, ligne par ligne, à partir de la ligne la plus proche du bord droit de la sélection. ↑ et ↓ choisissent un axe horizontal, à partir du bord bas. Maj : 5 lignes. Entrée écrit, Échap sort. | brief (« menu de la sélection, flèches pour choisir l'axe ») ; `SelectionRow.tsx:8-14`, `:42-51` | oui |
| D26 | C7 : masquable | Un bouton de la rangée Sélection bascule « Cacher » / « Montrer ». « Cacher » écrit `SetStyle { opacity: 0 }` (une étape) sur la sélection. « Montrer » écrit `opacity: 100`, qui retire le champ ; il s'affiche quand tout ce qui est choisi est caché. Il vaut pour toute sélection, pas seulement pour une symétrique. Aujourd'hui, l'opacité n'est écrite que sur trait, forme, texte et image, et la vue d'un `fill` n'a pas d'aspect : « Cacher » serait sans effet sur la symétrique d'un ensemble de cases ou d'une zone. **L3 étend donc l'opacité au `fill`** : `writes_for` admet `fill` (`style.rs:161-163`), la vue d'un `fill` porte `look` (`look_view`, `document.rs:500-508`), le faux cœur suit (`fake-core.ts:354`). Le dessin l'applique déjà (`applyOpacity`, `canvas2d.ts:388-391`, `:695`). Tableau, média et objet 3D n'ont pas d'opacité : « Cacher » est grisé si la sélection en contient un. | brief (« masquable pour la correction ») ; `style.rs:20`, `:161-163` (0 à 100, 100 retire) ; `look.ts:15` ; `element.rs:651-653` ; coffre 0306 (masquer dans les calques reporté) | oui (DA-6, H1-4, H1-9) |
| D27 | C7 : place | Sur `main`, « Symétrique » et « Cacher » / « Montrer » s'ajoutent à `SELECTION_ACTIONS` (`SelectionAction`). Icônes : `flip-horizontal`, déjà dans la table, et Lucide `eye-off` / `eye`, à lire au même commit qu'OG71. Si la PR 90 (barre d'objet) est fusionnée avant L3, chacun devient une ligne d'`OBJECT_ACTIONS`, `SHOWN` et `PLAY`. | `SelectionRow.tsx:8-14` ; `toolbar-host.ts:9` ; `icons.ts:180` ; rapport PR 90 | oui |
| D28 | C4 : niveau « axes » | Un niveau ordinaire `kind: "axes"` : `originX`, `originY` = origine ; `spacingX`, `spacingY` = une graduation ; `color` (encre de la charte), `lineWidth: 2`, `line: "solid"`, `snap: false`, `visible: true`. Le Rust ne le connaît pas : il le garde, l'écrit et l'ignore au dessin et à l'accroche. Aucun changement Rust ni Wasm. Constante TS `AXES_KIND` séparée de `GRID_KINDS`, qui reste le miroir du Rust. Le niveau va **après** le niveau de tête et sa sous-division. | brief (« un niveau de grille "axes" en plus des six types ») ; `grid.rs:13`, `:89-91`, `:192-210` (`validate` accepte tout `kind` non vide), `:299-309`, `:597-599` ; `api.ts:660-662` | difficile (format) : DA-3 |
| D29 | C4 : format | Aucun champ neuf : une valeur neuve de `kind`. Un ancien fichier s'ouvre sans axes. Un fichier neuf dans une ancienne version garde le niveau sans le montrer (U31, C4). Test d'aller-retour sur les deux cœurs : `SetGrid` avec axes, enregistrer, rouvrir, niveau identique. Le point d'extension de C7 (D24) reçoit `x = originX` et `y = originY`. | `grid.rs:106-113` (lecture tolérante), `:157-158` ; brief (« champ facultatif, un fichier ancien s'ouvre sans erreur, test d'aller-retour ») | oui |
| D30 | C4 : dessin des axes | En TS, `render/axes-paint.ts`, appelé juste après les lignes de la grille dans les deux passes (écran, export), en respectant `above`. Deux droites bornées au cadre (Page) ou à la vue (Infini), une flèche au bout positif, une graduation de 8 px d'écran à chaque pas. Un nombre tous les 1, 2, 5 ou 10 pas, pour garder 24 px d'écran entre deux nombres. « 0 » à l'origine, « x » et « y » au bout des flèches. Traits nets (§ 10 du design), police de la charte. Dessinés seulement si `grid.visible` et le niveau sont visibles. L'export PDF passe par `RecordingContext`, qui lève sur une méthode absente : `axes-paint.ts` n'emploie que `moveTo`, `lineTo`, `closePath`, `fill`, `stroke`, `fillText`, `measureText`, `save`, `restore`, `setTransform`, `transform`, jamais `arc`, `translate`, `rotate`, `strokeText` ni `textAlign` (centrage par `measureText`). Test `record-ctx.test.ts` : `paintContent` d'une page avec axes et cases (patron de `:132`). | design-cadrage, charte ; `canvas2d.ts:556-572`, `:676-684` ; `grid.rs:1-3` (le cœur seul sait quelles lignes existent : les axes ne sont pas des lignes de grille) ; `record-ctx.ts:1-5`, `:178-250` ; `pdf-overlay.ts:88` | oui, porte visuelle |
| D31 | C4 : modèle « Repère » | `GridTemplate` (branche OG72) gagne deux champs facultatifs : `axes?: true` et `hint?: string`. `hint` est affiché sous le libellé de la tuile. Modèle : `{ id: "repere", label: "Repère", hint: "Deux axes gradués pour placer des points", kind: "squares", mm: 10, sub: 1, color: NEW_GRID_COLOR, axes: true }`, vignette `ART.repere` (deux axes fléchés). `withTemplate` pose `axes` au brouillon ; tout autre modèle le retire. `toGrid` ajoute le niveau axes en dernier, ou le garde, ou le retire. Origine par défaut : centre du cadre de la page posé sur un nœud du niveau de tête. `templateOf` teste `axes` d'abord : le Repère a les mêmes valeurs que « Grands carreaux », et `find` rendrait le premier. | branche OG72 : `grid-edit.ts:347-375`, `:238-262` ; `GridPanel.tsx:139-160`, `:174-207` | oui |
| D32 | C4 : outil Point | Outil `point`, libellé « Point », dans la famille `["line", "trace", "point"]` (rangée « Lignes »), sans touche seule. Un toucher pose le point au nœud visé (`magnetPoint`) : un disque plein de 10 unités (ellipse, couleur du trait courant, sans fond à part) et un texte au-dessus à droite (taille du texte courant), **groupés**, en une étape (`runAll` : `AddShape`, `AddText`, `Group`). Avec un repère, le texte est « A (2 ; 3) » : x = (px − ox)/sx, y = (oy − py)/sy, arrondis au centième, virgule décimale, signe « − » (U+2212). Sans repère : « A » seul. Anneau et pastille témoin d'OG71 au doigt. Le texte d'une forme (`label`, `label.rs`) est écarté : il s'écrit dans la boîte de la forme, illisible dans un disque de 10 unités. Le focus vient à la scène quand on choisit le Point (D40). | brief ; `magnet.ts:19-21` ; `Toolbar.tsx:372-375` ; `trace-paint.ts:9-17` ; `overlay.ts:41-46` ; `crates/roomboard-core/src/label.rs:1-25` ; OG71 D20, D23 | oui (H2-6) |
| D33 | C4 : noms | Le nom est la première lettre de A à Z qu'aucun texte de la page n'utilise déjà, au début, suivie d'une fin, ou d'espaces puis « ( » (expression `^([A-Z]\d*)(\s*\(|$)`). Ainsi « A (2 ; 3) » prend A, et le point suivant s'appelle B. Après Z : A1 à Z1, puis A2, etc. | brief (« son nom suit (A, B, C…) ») | oui (H2-7) |
| D34 | C4 : origine déplaçable | Avec l'outil Point, une poignée de 48 px sur l'origine. La glisser la déplace de nœud en nœud (`magnetPoint` du niveau de tête). Au relâché : un `SetGrid`, une étape, où seul le niveau axes change. Un toucher sans glisser sur la poignée ne fait rien (aucun point posé à l'origine par erreur ; au clavier, Entrée l'y pose). Les points déjà posés gardent leur place et leur texte. | brief (« origine déplaçable au doigt ») ; coffre 0337 (`SetGrid`, une étape) | oui (H1-5, H2-10) |
| D35 | C4 : clavier | Avec l'outil Point : le **même curseur-nœud que le Tracé**, sorti de `trace.ts` dans `node-cursor.ts` (montré au survol, à `CURSOR_HOME_PX` ou au dernier point ; flèches, Maj 5, `step` de `grid-walk`, zigzag par `row` ; posé par `magnetPoint`) ; le Tracé l'appelle sans changer de comportement (`trace.test.ts` vert). Entrée pose le point, Maj+Entrée pose l'origine au curseur, Échap cache le curseur. Touches lues dans `engine.key` avant l'espace de déplacement, comme le Tracé. | brief ; OG71 D30-D31 ; `grid-walk.ts:146-170` ; `trace.ts:109-134`, `:314-332` | oui |
| D36 | Vocabulaire et Aide | Textes visibles : « Colorier des cases », « Copier en glissant », « Symétrique », « Cacher », « Montrer », « Repère », « Deux axes gradués pour placer des points », « Point », « Touchez une ligne de la grille », « Trop de cases de cette couleur sur cette page ». Aucun mot de `vocabulaire-interdit.json`, et jamais « orthonormé » seul. L'Aide reçoit une table neuve `GRID_GESTURES` (`ui/shortcuts.ts`) : une ligne par outil, avec le geste au doigt et les touches (« Colorier des cases » : Pot sur la grille, aimant allumé · flèches, puis Espace). `HelpPanel.tsx` la montre sous le titre « Outils de la grille ». Elle reste hors de `SHORTCUTS`. `shortcuts.test.ts` exige en effet une ligne `EXPECT` par raccourci, joué par un reconnaisseur (`:6-25`), et refuse deux lignes de même touche (`:124-134`). Or Espace, Entrée et les flèches y sont déjà pris, et ne valent ici que dans un outil ou un mode. Ce test n'est pas touché ; un test neuf vérifie que chaque outil du chantier a sa ligne, doigt et clavier. | coffre 0340 ; `apps/web/vocabulaire-interdit.json` ; `vocabulaire.test.ts:1-5` ; `shortcuts.ts:1-8` ; `shortcuts.test.ts:6-25`, `:124-134` ; `HelpPanel.tsx:2-9` | oui |
| D37 | CLI (D15 du profil) | L1 change une commande et un format (cible `cells`, champ `cells`). L4 change un format (`kind: "axes"`). Chacun, comme L3 plus bas, met à jour la note de `.roomboard` dans `FORMAT_LOTS`, `formats.test.ts` et `scripts/essais/cli-essai.mjs`. L1 : `run` d'un `Fill` `cells`, enregistrer, relire, un `fill` `cells: true`, puis `export` en `.pdf` (la CLI peint par `paintContent` sur `RecordingContext`). L4 : `SetGrid` avec axes, enregistrer, relire, niveau gardé, puis `export` en `.pdf`. L3 change un champ (`opacity` admise sur un `fill`, D26) : note de `.roomboard`, et dans `cli-essai.mjs` un `SetStyle { opacity: 0 }` sur un `fill` relu caché. L2 ne change ni commande ni format : pas de CLI. `ops.ts` liste déjà `Fill`. | profil § CLI ; `formats.ts:61` ; `apps/cli/src/ops.ts:17` ; `wasm-core.ts:807-815` (la CLI passe par l'adaptateur) ; `apps/cli/src/pdf-node.ts:135`, `exporter.ts:72` | oui |
| D38 | Taille Wasm, S6 | Relever les deux modules avant et après L1 et avant et après L3, les deux lots Rust. Arrêt si la marge du module principal passe sous 40 Ko. Profil `s` et `-Oz` inchangés, jamais `opt-level = "z"`. L1 ne touche pas `zone.rs` ; l'ordre de collision (D13) ne change rien pour une page sans `fill` `cells` : l'empreinte S6 ne doit pas bouger. Si elle bouge, on relève le hash et on le documente comme la PR 53. | brief ; coffre 0329, 0325 ; `scripts/verifier.sh:81` ; `zone-s6-banc.test.ts:108` | oui |
| D39 | Essai navigateur | `scripts/essais/grille-classe-navigateur.mjs`, sur le patron de `grille-trace-navigateur.mjs` (événements tactiles du protocole, puis clavier). Deux tailles : 1 280 × 900 et iPad 820 × 1 180. Joué par `verifier.sh --e2e`. L1 le crée, L2 à L4 l'étendent. Captures 2x par `--captures` dans `docs/design/captures/grille-outils-de-classe/`. L'appui long au doigt passe par une aide neuve `touchHoldDrag` de `gestes.mjs`. Cibles d'au moins 48 px vérifiées (poignée d'origine, boutons des rangées). **L'essai n'a pas droit à `blur()`** (celui d'OG71 l'emploie, `grille-trace-navigateur.mjs:88`) : le chemin clavier se joue par Tab, Entrée, puis les touches de l'outil, et le focus arrive à la scène par D40. | brief ; `grille-trace-navigateur.mjs:1-13` ; `gestes.mjs:44-66` | oui |
| D40 | Retour du focus à la scène | `nudgeKey`, `enterAction` et `isPanKey` refusent une touche dont la cible est un contrôle : un bouton, ou un rôle radio ou menu (`inControl`, `keys.ts:37-47`, `:161-163`, `:274`). Or le Pot et le Point n'ont pas de touche seule, et « Symétrique » est un bouton : choisi au clavier, le focus resterait sur le bouton, les flèches seraient refusées et la seconde Entrée réactiverait le bouton. Décision : choisir le Pot ou le Point dans la barre, ou ouvrir le mode Axe, **met le focus sur la scène** (le conteneur des scènes, `tabIndex = -1`, patron d'`App.tsx:233`), au doigt, à la souris comme au clavier. De même, un contact de pointeur sur la scène alors que le focus est hors des scènes (bouton d'une barre) met le focus sur la scène : `Ctrl+D` puis flèches marchent après avoir choisi la forme au doigt (S3). Une saisie de texte, qui est dans les scènes, n'est pas touchée. Tab et Maj+Tab ramènent à la barre ; Échap en mode Axe rend le focus au bouton « Symétrique ». Les reconnaisseurs de `keys.ts` restent inchangés. | `keys.ts:37-47`, `:161-163`, `:274` ; `App.tsx:225-236` ; `IconButton.tsx:100-135` (`keepFocus`) ; `grille-trace-navigateur.mjs:88` | oui (H1-10) |

## 3. Carte d'impact

### Cœur Rust et Wasm

| endroit (chemin:ligne) | touché ? | pourquoi | V/S |
|---|---|---|---|
| `crates/roomboard-core/src/fill.rs:62-80` (`FillTarget`) | oui (L1) | variante `Cells { id, rings }` (D4) | V |
| `crates/roomboard-core/src/fill.rs` (`cmd_fill`, aiguillage de la cible) | oui (L1) | branche `Cells` : création au rang 0, réécriture sur place | S (ligne non relue) |
| `crates/roomboard-core/src/fill_element.rs:76-133` (`fill_prelim`) | oui (L1) | champ `cells`, réutilisé pour la réécriture | V |
| `crates/roomboard-core/src/fill_element.rs:136-150` (`insert_fill`) | oui (L1) | rang 0 pour une case (paramètre) ; la zone garde `push_back` | V |
| `crates/roomboard-core/src/fill_element.rs:38-73` (`read_fill`, `FillFields`) | oui (L1) | lit `cells` ; `MAX_CELLS` | V |
| `crates/roomboard-core/src/document.rs:423` (`read_fill` de la vue) | oui (L1) | lecture de `cells` | V (constat : lecture coûteuse, ne pas l'aggraver) |
| `crates/roomboard-core/src/commands.rs:317-321`, `:449`, `:511` | non | `Command::Fill` et `BadFill` réutilisés tels quels | V |
| `crates/roomboard-core/src/zone.rs` | non | zone C8 inchangée (S6) | V |
| `crates/roomboard-core/src/query.rs:126-131` (`fill_hit`) | non | pair-impair sur tous les anneaux : vaut pour des cases | V |
| `crates/roomboard-core/src/query.rs:48`, `:261`, `:283-299` (`Geom`, `geoms`, `hit_test`) | oui (L1) | les `fill` `cells` touchés après tout le reste (D13) ; `Geom` porte `cells` | V |
| `crates/roomboard-core/src/style.rs:161-163` (`writes_for`) | oui (L3) | `opacity` admise sur `fill` (D26) | V |
| `crates/roomboard-core/src/document.rs:500-508` (vue d'un `fill`) | oui (L1, L3) | `cells` (L1), `look` par `look_view` (L3) | V |
| `crates/roomboard-core/src/label.rs` | non | texte de forme, écarté pour le Point (D32) | V |
| `crates/roomboard-core/src/grid.rs` | non | `axes` gardé comme type inconnu (D28) | V |
| `crates/roomboard-core/src/arrange.rs` | non | le miroir est calculé en TS (D22) | V |
| `crates/roomboard-core/src/element.rs:651-653` (`look_view`) | non | réutilisé pour la vue d'un `fill` (L3) | V |
| `crates/roomboard-wasm/src/lib.rs:1745-1756`, `:2474-2492` | oui (L1) | export `fill_cells` et `fill_cells_inner` | V |
| `crates/roomboard-wasm/src/lib.rs:1709-1711` (`fill_rings`) | non | réutilisé | V |

### Cœur TS (contrat, adaptateur, faux cœur)

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/core/api.ts:52-56` (`FillTarget`) | oui (L1) | `{ kind: "cells"; id: string \| null; rings }` | V |
| `apps/web/src/core/api.ts:442-445` (`FillData`) | oui (L1) | `cells?: true` | V |
| `apps/web/src/core/api.ts:660-687` (`GRID_KINDS`, `GridLevel`) | oui (L4) | `AXES_KIND = "axes"` à côté, `GRID_KINDS` inchangé | V |
| `apps/web/src/core/wasm-core.ts:807-815` | oui (L1) | aiguillage `cells` → `fill_cells` ; garde de forme des anneaux (coffre 0334) | V |
| `apps/web/src/core/fake-core.ts:2488-2500`, `:2680` | oui (L1) | cible `cells`, vue `cells`, `fillRings`, ordre de collision des `cells` | V |
| `apps/web/src/core/fake-core.ts:354` (`aspect`) | oui (L3) | `fill` admet `opacity` ; vue `look` du `fill` | V |
| `apps/web/src/core/arrange.ts:93-129` (`applyFull`, privé) | oui (L3) | `mirrorPlan` exporté qui réutilise `applyFull` | V |
| `apps/web/src/core/arrange.ts:155-158` (`reachOfKind`) | non | réutilisé ; `fill` traité à part par `mirrorPlan` (matrice entière) | V |
| `apps/web/src/core/look.ts:15`, `opacityOf` | non | réutilisés (D26) | V |
| `apps/web/src/core/shapes.ts` | non | lu (`isClosedShape`) | V |

### Moteur

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/engine/tools/fill.ts:29-56` | oui (L1) | mode cases : `begin`, `extend`, `close`, `live`, `key` (D6-D14) | V |
| `apps/web/src/engine/fill-target.ts:93-117` | non | `fillCommand` inchangé hors mode cases | V |
| `apps/web/src/engine/tools/grid-cells.ts` (neuf) | oui (L1) | géométrie des cases (DA-7) | V (absent) |
| `apps/web/src/engine/cell-sets.ts` (neuf) | oui (L1) | lecture des ensembles, plan des commandes (DA-7) | V (absent) |
| `apps/web/src/engine/tools/grid-walk.ts:30-61` | oui (L1) | `finestLevel(grid, keep)` exporté ; `latticeOf` réécrit dessus, sans changement de comportement | V |
| `apps/web/src/engine/tools/magnet.ts:14-21` | non | `magnetOn`, `magnetPoint` réutilisés | V |
| `apps/web/src/engine/tools/select.ts:225-345`, `:347-361`, `:423-427`, `:456-500` | oui (L2) | appui long qui arme la copie, fantôme à l'armement | V |
| `apps/web/src/engine/tools/select.ts` (mode Axe) | oui (L3) | « Symétrique » : candidat, fantôme miroir, écriture | S (place exacte au plan) |
| `apps/web/src/engine/tools/mirror.ts` (neuf) | oui (L3) | lignes candidates, ligne la plus proche, pas du clavier (DA-8) | V (absent) |
| `apps/web/src/engine/tools/point.ts` (neuf) | oui (L4) | outil Point, origine (D32-D35) | V (absent) |
| `apps/web/src/engine/repere.ts` (neuf) | oui (L4) | axes d'une grille, coordonnées, texte, nom suivant | V (absent) |
| `apps/web/src/engine/tools/table.ts:141-143` | non | `HOLD_MS`, `HOLD_SLOP` réutilisés | V |
| `apps/web/src/engine/tools/trace.ts:109-134`, `:314-332` (curseur-nœud interne) | oui (L4) | sorti dans `node-cursor.ts`, rappelé par le Tracé et le Point, comportement inchangé (D35) | V |
| `apps/web/src/engine/tools/node-cursor.ts` (neuf) | oui (L4) | curseur-nœud commun | V (absent) |
| `apps/web/src/engine/tools/tool.ts:12-45` | oui (L1, L3) | `runAll` déjà là ; `mirror?(axis)` ou membre équivalent si le mode Axe en a besoin | V / S |
| `apps/web/src/engine/engine.ts:619-624` (`nudge`) | oui (L2) | pas d'une case si l'aimant est allumé (D20) | V |
| `apps/web/src/engine/engine.ts:1302-1304` (`duplicateSelection`) | oui (L2) | décalage d'une case (D19) | V |
| `apps/web/src/engine/engine.ts:1305-1318` (`duplicate`), `:859-875` (`runAll`) | non | réutilisés | V |
| `apps/web/src/engine/engine.ts:1380` (touches avant l'espace) | oui (L1, L3, L4) | touches du Pot, du mode Axe, du Point | V |
| `apps/web/src/engine/engine.ts:104-117`, `:988` (`ToolFactories`) | oui (L4) | `point?` | V |
| `apps/web/src/engine/input/gesture.ts:6` (`DrawTool`) | oui (L4) | `"point"` | V |
| `apps/web/src/engine/input/keys.ts:96`, `:273-282` | non | `objectKey`, `nudgeKey` lus tels quels | V |
| `apps/web/src/engine/input/keys.ts:37-47`, `:161-163` (`inControl`, `enterAction`) | non | inchangés ; le focus vient à la scène (D40) | V |
| `apps/web/src/engine/input/keys.ts:284-289` (`ToolKeyChoice`, `TOOL_KEYS`) | non | aucune touche neuve (D32) | V |
| `apps/web/src/engine/input/router.ts:92` (`SWITCHABLE`) | oui (L4) | `"point"` | S |
| `apps/web/src/engine/input/sampler.ts:257-259` | non | menu de l'appareil déjà empêché (D17) | V |
| `apps/web/src/engine/tools/line-edit.ts:136-152` | non | appui long de Modifier les points, distinct (D17) | V |
| `apps/web/src/engine/tools/eraser.ts` | non | gomme inchangée (D15) | V |

### Rendu

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/engine/render/canvas2d.ts:556-572` (`drawScene`) | oui (L1, L4) | `fill` `cells` peints avant la grille ; axes après la grille | V |
| `apps/web/src/engine/render/canvas2d.ts:676-684` (`paintContent`, export) | oui (L1, L4) | même ordre à l'export | V |
| `apps/web/src/engine/render/canvas2d.ts:1054-1074` (`pathOf`), `:982-994` (`invalidate`) | non | chemin par id, oublié à chaque changement de l'id : la réécriture est vue | V |
| `apps/web/src/engine/render/canvas2d.ts:594` (`paintCopyBadges`) | oui (L2) | badge à l'armement (D18) | V |
| `apps/web/src/engine/render/overlay.ts:37-86` | oui (L1, L3) | `cells?` (aperçu et curseur de case), `axis?` (ligne du mode Axe) ; `mergeOverlays`, `isEmptyOverlay` | V |
| `apps/web/src/engine/render/overlay.ts:5-10` (`GhostView`) | non | fantômes miroir (matrice de réflexion) | V |
| `apps/web/src/engine/render/trace-paint.ts:9-17` | non | anneau et pastille réutilisés par le Point | V |
| `apps/web/src/engine/render/axes-paint.ts` (neuf) | oui (L4) | D30 | V (absent) |
| `apps/web/src/engine/render/grid-paint.ts` | non | lignes du cœur seules | V |
| `apps/web/src/engine/render/webgl2.ts` | non | le calque d'édition et les `fill` passent par le canevas 2D (non relu en détail) | S |
| `apps/web/src/engine/render/record-ctx.ts:1-5`, `:178-250` | non | méthodes permises à `axes-paint.ts` (D30) ; aucune ajoutée | V |
| `apps/web/src/engine/render/record-ctx.test.ts:132` | oui (L1, L4) | `paintContent` d'une page avec cases, puis axes | V |
| `apps/web/src/app/pdf-overlay.ts:88`, `thumbnail.ts:47` | non | passent par `paintContent` : cases et axes y suivent | V |

### Interface et application

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/ui/Toolbar.tsx:309-327` (`MAGNET_TOOLS`, `MagnetRow`) | oui (L1, L4) | Aimant pour le Pot et le Point | V |
| `apps/web/src/ui/Toolbar.tsx:372-375` (`SHAPE_FAMILIES`) | oui (L4) | `["line", "trace", "point"]` | V |
| `apps/web/src/ui/Toolbar.tsx:262-306` (`PresetRow` du Pot) | non | couleurs, « Aucune », tolérance inchangées | V |
| `apps/web/src/ui/SelectionRow.tsx:8-14`, `:42-61` | oui (L3) | « Symétrique », « Cacher » / « Montrer » | V |
| `apps/web/src/app/toolbar-host.ts:9` (`SelectionAction`) | oui (L3) | deux actions | V |
| `apps/web/src/app/image-fill.ts` (`FillToolQueue`) | oui (L1) | `{ commands }` joué par `runAll` (D10) | S (ligne au plan) |
| `apps/web/src/app/board-session.ts:402-403` | oui (L1, L4) | fabrique du Pot (file), fabrique `point` | V |
| `apps/web/src/ui/trace-hud.ts:12-23` | non | étiquette réutilisée par le mode Axe | V |
| `apps/web/src/ui/App.tsx:225-236` (focus rendu à `props.stages`) | oui (L1, L3, L4) | patron réutilisé : focus sur la scène au choix du Pot, du Point, du mode Axe, et au contact de la scène quand le focus est sur un bouton (D40) | V |
| `apps/web/src/app/layer-list.ts:31-38` (`KIND_LABELS`) | oui (L1) | « Cases coloriées » pour un `fill` `cells` | V |
| `apps/web/src/app/zone-marks.ts:63` | oui (L1) | le compte des zones exclut les `cells` | V |
| `apps/web/src/ui/HelpPanel.tsx:2-9` | oui (L1-L4) | section « Outils de la grille » (`GRID_GESTURES`, D36) | V |
| `apps/web/src/toolbar.ts:100-115` (`TOOL_TABLE`) | oui (L4) | `point` | V |
| `apps/web/src/toolbar-profiles.ts` | non | profil par défaut inchangé (rangée du haut pleine, OG71 D20) | V |
| `apps/web/src/ui/icons.ts:180` | oui (L3, L4) | `eye`, `eye-off`, icône du Point (Lucide, au même commit) | V / S |
| `apps/web/src/ui/shortcuts.ts:5-40` | oui (L1-L4) | table `GRID_GESTURES` à côté de `SHORTCUTS`, qui ne change pas (D36) | V |
| `apps/web/src/ui/rb.css` | oui (L3, L4) | poignée d'origine, `hint` des tuiles | S |
| `apps/web/src/ui/OptionsPanel.tsx:476-501` | non | Transparence et « Glisser une copie » inchangés | V |
| `apps/web/src/backgrounds/svg.ts:214` (fond « Repère orthonormé ») | non | fond SVG existant, autre que le modèle de grille ; hors périmètre (§ 7) | V |

### Galerie de la grille (branche OG72, L4 seulement)

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/grid-edit.ts:347-368` (`GridTemplate`, `GRID_TEMPLATES`) | oui (L4) | `axes?`, `hint?`, modèle `repere` | V (branche) |
| `apps/web/src/grid-edit.ts:370-385` (`withTemplate`, `templateOf`) | oui (L4) | `axes` posé, reconnu | V (branche) |
| `apps/web/src/grid-edit.ts:238-262` (`toGrid`) | oui (L4) | niveau axes ajouté en dernier, gardé ou retiré | V (branche) |
| `apps/web/src/ui/GridPanel.tsx:139-160`, `:174-207` | oui (L4) | `ART.repere`, `hint` sous le libellé | V (branche) |
| `apps/web/src/App.tsx:354-373` (`SetGrid`, `ApplyGrid`) | non | réutilisés tels quels | V (branche) |

### Format et CLI

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/cli/src/formats.ts:61` (ligne `.roomboard`) | oui (L1, L3, L4) | notes `cells`, `opacity` du `fill`, `axes` | V |
| `apps/cli/src/formats.test.ts` | oui (L1, L4) | notes présentes | V |
| `scripts/essais/cli-essai.mjs` | oui (L1, L3, L4) | `Fill` `cells`, aller-retour, export `.pdf` ; `opacity` d'un `fill` ; `SetGrid` avec axes, aller-retour, export `.pdf` | V |
| `apps/cli/src/pdf-node.ts:135`, `apps/cli/src/exporter.ts:72` | non | export PDF par `paintContent` : cases et axes y passent (D37) | V |
| `apps/cli/src/ops.ts:17` (`COMMAND_TYPES`) | non | `Fill` déjà listé | V |
| `apps/cli/src/state.ts:33` (`stateOf`) | non | la vue porte `cells` sans code neuf | S |
| `crates/roomboard-core/src/format/*` | non | conteneur inchangé (Yjs) | V |

### Tests et essais

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `engine/tools/grid-cells.test.ts`, `engine/cell-sets.test.ts`, `engine/tools/mirror.test.ts`, `engine/tools/point.test.ts`, `engine/repere.test.ts`, `render/axes-paint.test.ts` (neufs) | oui | unités du chantier | V (absents) |
| `apps/web/src/engine/tools/fill.test.ts` | oui (L1) | mode cases, toucher, glisser, une étape, aimant coupé = avant | V |
| `apps/web/src/app/image-fill.test.ts` | oui (L1) | file : `{ commands }` dans l'ordre | V |
| `apps/web/src/core/wasm-core.contract.test.ts` | oui (L1, L4) | `Fill cells` sur les deux cœurs ; aller-retour de `axes` | V |
| tests Rust de `fill_element.rs`, `fill.rs`, `crates/roomboard-wasm/src/lib.rs:4669` | oui (L1) | cible `Cells`, rang 0, réécriture, `BadFill`, aucune étape | V |
| `apps/web/src/engine/tools/select.test.ts` | oui (L2, L3) | appui long, souris sans appui long, mode Axe | V |
| `apps/web/src/engine/engine.test.ts` | oui (L2-L4) | `Ctrl+D` et flèches aimantés ; touches du Pot et du Point | V |
| `apps/web/src/core/arrange.test.ts` | oui (L3) | `mirrorPlan` ; retournements d'avant verts | V |
| `apps/web/src/engine/render/canvas2d.test.ts`, `overlay.test.ts` | oui (L1, L3, L4) | ordre de dessin, champs du calque, axes | V |
| `apps/web/src/ui/Toolbar.test.tsx`, `SelectionRow.test.tsx`, `shortcuts.test.ts` | oui | Aimant du Pot, rangée Lignes, actions, Aide | V |
| `apps/web/src/grid-edit.test.ts`, `ui/GridPanel.test.tsx` | oui (L4) | Repère | V (branche) |
| `scripts/essais/grille-classe-navigateur.mjs` (neuf) | oui | S1 à S5 | V (absent) |
| `scripts/essais/gestes.mjs:44-66` | oui (L2) | `touchHoldDrag` | V |
| `scripts/verifier.sh` (bloc `--e2e`) | oui (L1) | une ligne pour l'essai | V |
| `scripts/essais/grille-ecole-navigateur.mjs:107` (branche OG72 : « 2 rangées de 4 ») | oui (L4) | 9 tuiles : le compte de rangées change (forme, pas fond) | V (branche) |
| `apps/web/src/engine/zone-s6-banc.test.ts:108` | non | à garder vert (D38) | V |
| `apps/web/src/vocabulaire.test.ts` | non | à garder vert (D36) | V |
| `apps/web/src/ui/shortcuts.test.ts:6-25`, `:124-134` | non | à garder vert sans réécriture : `SHORTCUTS` ne change pas (D36) ; un test neuf vérifie `GRID_GESTURES` | V |
| tests de `app/layer-list.ts` et `app/zone-marks.ts` | oui (L1) | libellé « Cases coloriées », compte des zones sans les cases | S (noms des fichiers de test) |
| `apps/web/src/engine/tools/grid-walk.test.ts`, `trace.test.ts` | non | à garder verts (`latticeOf` réécrit sur `finestLevel`, curseur sorti dans `node-cursor.ts`) | V |
| `scripts/essais/c6a-pot-navigateur.mjs`, `c8-pot-zones-navigateur.mjs`, `c6b-pot-image-navigateur.mjs` | non | à garder verts (pages sans grille aimantée) | V |
| `scripts/essais/grille-trace-navigateur.mjs`, `grille-createur-navigateur.mjs`, `c9-grille-navigateur.mjs` | non | à garder verts (flèches du Créateur dans un panneau, hors `nudgeKey`) | V |
| `scripts/essais/personnalisation-2-retours-navigateur.mjs` (« Glisser une copie » d'OG23) | non | à garder vert | S |

### Effets de bord sur l'existant

1. Sur une page à grille de cases aimantée, le Pot posé sur le vide colorie une case au lieu de remplir la zone ou le
   fond. Couvert par `fill.test.ts` (cas « aimant allumé : case » et « aimant coupé : zone, comme avant ») et par S2.
2. Sur une page aimantée, une flèche déplace la sélection d'une case au lieu de 1 px. Couvert par `engine.test.ts`
   (« flèche aimantée : une case ; aimant coupé : 1 px »).
3. Sur une page aimantée, `Ctrl+D` décale d'une case au lieu de (10, 10). Couvert par `engine.test.ts`.
4. En Sélection, au doigt ou au stylet, un appui tenu 500 ms sur un dessin avant de glisser copie au lieu de déplacer.
   Couvert par `select.test.ts` (« appui 499 ms : déplace ; 500 ms : copie ; souris : déplace ») et par S3.
5. La rangée Sélection gagne deux boutons. Couvert par `SelectionRow.test.tsx` et par la mesure de l'îlot dans l'essai
   (`islandBoxes` et `clashes` de `commun.mjs`, à 820 px).
6. La rangée du Pot montre l'Aimant quand la page a une grille. Couvert par `Toolbar.test.tsx`.
7. Un `fill` `cells` se peint sous la grille, quel que soit son rang. Couvert par `canvas2d.test.ts` (ordre des appels).
8. La vue d'un `fill` peut porter `cells`. Couvert par `wasm-core.contract.test.ts` ; la vue des autres `fill` est
   inchangée.
9. La galerie passe de 8 à 9 tuiles. Couvert par `GridPanel.test.tsx` et par `grille-ecole-navigateur.mjs`, ajusté en L4.
10. La rangée « Lignes » gagne Point. Couvert par `Toolbar.test.tsx` et par l'essai du Tracé (îlot d'outils sur la ligne
    du haut).
11. Le module principal grossit en L1 et en L3. Couvert par `verifier.sh` (plafond) et par le relevé avant et après (D38).
12. Choisir le Pot dans la barre met désormais le focus sur la scène (D40) ; avant, il restait sur le bouton. Un contact
    sur la scène y ramène aussi le focus resté sur un bouton. Couvert par `Toolbar.test.tsx` (« Pot choisi : focus sur la
    scène »), par un test d'`App.test.tsx` (contact sur la scène, focus d'un bouton) et par S1 et S3 joués au clavier
    sans `blur()`.
13. `hit_test` essaie les `fill` `cells` en dernier (D13) ; pour une page sans cases, l'ordre est inchangé. Couvert par un
    test Rust de `query.rs` (forme au-dessus d'une copie de cases : la forme est touchée) et par le contrat des deux cœurs.
14. Un `fill` admet l'opacité (L3) ; la vue d'un `fill` peut porter `look`. Couvert par `wasm-core.contract.test.ts` et
    par les tests de `style.rs`.
15. Dans Calques, un ensemble de cases s'appelle « Cases coloriées » ; la marque `data-zones` ne le compte pas.
    Couvert par les tests de `layer-list.ts` et `zone-marks.ts` ; les essais C8 (sans cases) restent verts.

### Chantiers en cours

Base commune : `origin/main` @ `5652cfcf`.

- **PR 93** `feat/grille-ecole` (OG72, brouillon ; worktree `~/.cache/tmp/og72-wt`, propre). Recoupement **fort**, et
  prérequis de L4 :
  - `api.ts`, `fake-core.ts`, `wasm-core.ts`, `commands.rs`, `document.rs`, `roomboard-wasm/src/lib.rs` : `ApplyGrid` ;
  - `grid-edit.ts`, `GridPanel.tsx`, `App.tsx`, `icons.ts`, `rb.css` ;
  - `scripts/essais/commun.mjs`, les essais de grille, `verifier.sh` (l. 138) ;
  - `apps/cli/src/ops.ts`.
  L1 touche aussi `wasm-core.ts`, `fake-core.ts`, `lib.rs` (Fill) : conflits de texte probables, à rebaser.
- **PR 102** `feat/oh12-outils-classe` (worktree `oh12-wt`, propre). Recoupement moyen :
  - `keys.ts` (K, `class-tools`, `present`), `tool.ts` (`fading?`, `now?`), `gesture.ts` (`"laser"`) ;
  - `engine.ts` (`ToolFactories.laser`, boucle d'images), `board-session.ts` ;
  - `toolbar.ts`, `toolbar-profiles.ts`, `shortcuts.ts`, `icons.ts`, `rb.css`.
  L4 ajoute aussi un outil à `DrawTool`, `ToolFactories`, `TOOL_TABLE` : conflits de liste.
- **PR 90** `feat/gomme-et-barre-objet--T9` (barre d'objet, à jour sur `main`). Recoupement fort avec L3 :
  - `SelectionRow.tsx` ne garde que « Coller » ; les actions vont dans `OBJECT_ACTIONS` (D27) ;
  - `engine.ts` (`selectionKeepOut`), `overlay.ts` (`overlayKeepOut` : le calque `axis` de L3 devra y entrer) ;
  - `keys.ts` (Maj+F10), `icons.ts`, `rb.css`, `Toolbar.tsx`.
- **PR 92** `og90-imports-lot5`. Recoupement faible :
  - `keys.ts:38`, `:156` (Entrée déjà traitée) : à relire pour l'Entrée du Point et du mode Axe ;
  - `select.ts:378` (double-clic sur un texte), `engine.ts` (`enterTextEdit`) ;
  - `shortcuts.ts:24` ; note de `apps/cli/src/formats.ts`.
- **PR 100** `og40-geometrie-coeur`. Recoupement avec L1 :
  - `fill_element.rs` (`fill_prelim`, 19 lignes), `fill.rs` (1 ligne) ;
  - `query.rs`, `zone.rs`, `linear.rs` (`geometry.rs` neuf ; aucune fonction `pub` renommée).
  L1 touche aussi `query.rs` (`hit_test`, `Geom`), que la PR 100 refond. Si elle est fusionnée avant L1, la branche
  `Cells` et l'ordre de collision se posent sur `geometry.rs`.
- **PR 99** `oh22-vocabulaire` et **PR 103** `oh21-vocabulaire-rust`. Recoupement par les libellés (PR 99 : aussi
  `layer-list.ts` si elle renomme « Objet 3D », à relire au rebase) :
  - PR 99 : `shortcuts.ts`, `canvas2d.ts` (`UNKNOWN_LABEL`), `toolbar.ts` ;
  - PR 103 : commentaires de `commands.rs` et `document.rs`, et le contrôle des textes du Rust. Le texte de `BadFill`
    reste celui d'avant ; aucun libellé Rust neuf.
- **PR 88** `feat/flipchart-grille` (worktree `og70-wt`) : `verifier.sh` seulement.
- **Worktree `oh38`** (`oh38-vitest-charge`, non commité) : `scripts/verifier.sh` (+1 ligne), conflit de texte.
- **Worktrees `og93-wt`, `og99-wt` et `og72-tailles/*`** : aucun fichier commun.

### Termes cherchés

- Graphe (`--graph ~/.cache/graphes/roomboard/graphify-out/graph.json`) :
  - `affected` sur `fillCommand`, `magnetOn`, `insert_fill`, `planArrange`, `duplicate`, `nudge` ;
  - `query "qui dessine la grille de la page et dans quel ordre par rapport aux éléments"`, sans réponse utile.
  Les méthodes d'objet (`duplicate`, `nudge`, `.insert_fill`) n'y sont pas résolues : la recherche texte a pris le relais.
- `git grep` dans `apps crates scripts` (texte ou expression) :
  - grille : `GRID_KINDS`, `"isometric"`, `grid\|grille` (`apps/cli/src`), `snap: true` ;
  - pot : `FillZone\|"fill"`, `kind: "zone"\|FillTarget`, `fillRings`, `contours`, `"Fill"` ;
  - appui long : `contextmenu\|appui long\|long-press\|longpress\|HOLD_MS`, `hold\|Hold\|menu` (`select.ts`) ;
  - copie : `dragCopy\|drag-copy`, `nudge\|Nudge\|duplicate` ;
  - miroir et repère : `flip\|miroir\|symétri\|reflect`, `repère\|axes\|origine\|graduation\|coordonnées` (aussi sur
    `origin/feat/grille-ecole`) ;
  - divers : `runAll`, `valid_matrix`, `opacity`, `evenodd`, `paths.delete`, `FORMAT_LOTS`, `vocabulaire`, `MOTS`,
    `SelectionAction`, `SHAPE_FAMILIES`, `TIP_HOLD_MS`, `ArrowRight` (essais de grille).
- Révision 1 : `inControl`, `enterAction`, `blur()` (essais), `tabIndex`, `keepFocus` ; `opacity` dans `style.rs`, la vue
  d'un `fill` (`FILL_KIND` dans `document.rs`) et `fake-core.ts` ; `hit_test`, `geoms` ; méthodes de `record-ctx.ts`,
  `vectorPainter` (CLI) ; `EXPECT`, `byKeys` (`shortcuts.test.ts`) ; `KIND_LABELS` ; `elementIdsOfKind` (`zone-marks.ts`) ;
  `label.rs` ; `cursor`, `aimOf`, `row` (`trace.ts`) ; `casesOf`, `areaOf` (`grid-walk.ts`) ; `templateOf`.
- Coffre (`chercher.js`) :
  - « roomboard grille outils de classe colorier cases symétrie repère » ;
  - « roomboard appui long menu contextuel » ;
  - « roomboard format fichier champ facultatif grille niveaux » ;
  - « appui long tactile seuil glisser copie stylet » ;
  - « symétrie axe quadrillage repère point coordonnées ».
- Branche OG72 : `git diff origin/main...origin/feat/grille-ecole --stat`, puis `git show` de `grid-edit.ts`,
  `GridPanel.tsx`, `grid.rs`, `api.ts`.

### Modules à réutiliser ou à étendre

| besoin du chantier | module existant (chemin:ligne) | interface appelée ou étendue | décision |
|---|---|---|---|
| Savoir si l'aimant est allumé, viser un nœud | `apps/web/src/engine/tools/magnet.ts:14-21` | `magnetOn(ctx)`, `magnetPoint(ctx, page, x, y)` | réutiliser |
| Niveau aimanté ou visible le plus fin | `apps/web/src/engine/tools/grid-walk.ts:30-61` (`pitchOf` privé, `latticeOf`) | `export function finestLevel(grid: GridView \| null \| undefined, keep: (l: GridLevel) => boolean): GridLevel \| null` ; `latticeOf` réécrit dessus | étendre |
| Réseau et pas d'une case au clavier (Point, flèches) | `grid-walk.ts:13-16`, `:151-170` | `latticeOf(grid)`, `step(p, dir, l, n, row)`, `Dir` (flèches aimantées : D20) | réutiliser |
| Curseur-nœud (Tracé, Point) | `engine/tools/trace.ts:109-134`, `:314-332` (interne, sans interface publique) | `node-cursor.ts` : `createNodeCursor(ctx: Pick<ToolContext, "doc" \| "page" \| "alt" \| "camera">, changed: () => void): NodeCursor` ; `NodeCursor = { at(): Pt \| null; lattice(): Lattice \| null; show(from: Pt \| null): void; move(dir: Dir, n: number): void; hide(): void }` | étendre (sortir de `trace.ts`) |
| Opacité d'un `fill` | `crates/roomboard-core/src/style.rs:161-163` ; `element.rs:651-653` ; `fake-core.ts:354` | `writes_for` admet `fill` ; vue `look_view` | étendre |
| Ordre de collision des cases | `crates/roomboard-core/src/query.rs:283-299` | `hit_test` : deux tours (autres éléments, puis `fill` `cells`) | étendre |
| Focus rendu à la scène | `ui/App.tsx:225-236` | `stages.tabIndex = -1 ; stages.focus()` (patron) | réutiliser |
| Libellé dans Calques, compte des zones | `app/layer-list.ts:31-38` ; `app/zone-marks.ts:63` | `KIND_LABELS` / `labelOf` ; filtre `cells` | étendre |
| Test du PDF | `engine/render/record-ctx.test.ts:132` | `paintContent` sur `RecordingContext` | étendre |
| Géométrie des cases | aucun module : la recherche de `cell\|case\|triangle` dans `engine/` ne trouve que les cellules de tableau (`table-geom.ts`) ; `casesOf`, `areaOf` de `grid-walk.ts:172-228` mesurent une longueur ou une aire en cases sans situer une case (pas de recoupement ; `near` et √3/2 repris de `grid-walk.ts`) | `grid-cells.ts` : `cellLatticeOf(grid): CellLattice \| null` ; `cellAt(l, x, y): Cell` ; `cellsAlong(l, a: Pt, b: Pt): Cell[]` ; `cellStep(l, c: Cell, dir: Dir, n: number): Cell` ; `cellOfRing(l, ring: readonly number[]): Cell \| null` ; `Cell = { key: string; ring: readonly number[] }` (DA-7) | nouveau module |
| Ensembles de cases et commandes d'un geste | aucun module (termes : `cells`, `ensemble`, `Fill`) | `cell-sets.ts` : `readCellSets(doc, page): CellSet[]` ; `planCells(sets, page, cells: readonly Cell[], color: string \| null, how: "tap" \| "paint"): Command[]` (DA-7) | nouveau module |
| Commande du pot hors cases | `apps/web/src/engine/fill-target.ts:93-117` | `fillCommand(...)` | réutiliser |
| Outil Pot | `apps/web/src/engine/tools/fill.ts:29-56` | `createFillTool(ctx, color, measure, queue?)` : mode cases, `key(e)` | étendre |
| File du pot (ordre des clics) | `apps/web/src/app/image-fill.ts`, type `FillRequest` (`fill-target.ts:35`) | `FillRequest` gagne `{ readonly commands: readonly Command[] }`, joué par `runAll` | étendre |
| Une étape pour plusieurs commandes | `apps/web/src/engine/engine.ts:859-875`, `tool.ts:18-20` | `ctx.runAll(cmds)` | réutiliser |
| Écrire les anneaux d'un `fill` | `crates/roomboard-core/src/fill.rs:62-80`, `fill_element.rs:76-150` | `FillTarget::Cells { id, rings }` ; `fill_prelim(id, rings, color)` gagne `cells` ; `insert_fill` gagne le rang | étendre |
| Export Wasm | `crates/roomboard-wasm/src/lib.rs:1745-1756` (`fill_zone`) | `fill_cells(page, id: Option<String>, rings: Vec<f64>, color: String)` sur ce patron | étendre |
| Adaptateurs | `core/wasm-core.ts:807-815`, `core/fake-core.ts:2488-2500` | branche `cells` du `case "Fill"` | étendre |
| Dessin d'un `fill` | `render/canvas2d.ts:1054-1074` (`pathOf`, `traceRings`) | réutilisé ; la passe sous la grille appelle `paintElement` pour les `fill` `cells` | réutiliser |
| Aperçu et curseur | `render/overlay.ts:37-86` | `EditOverlay.cells?: { color: string \| null; rings: readonly (readonly number[])[]; cursor: readonly number[] \| null }`, `axis?: readonly [number, number, number, number]` | étendre |
| Anneau et pastille du Point | `render/trace-paint.ts:17`, `overlay.ts:41-46` | `paintTrace`, `TraceOverlay` (ring, witness) | réutiliser |
| Noms du Point | `crates/roomboard-core/src/label.rs` (texte de forme, OG33) ; aucun nommage A, B, C en TS (`fromCharCode`) | `label.rs` ne convient pas (D32) ; `nextPointName` dans `repere.ts` | nouveau (dans `repere.ts`) |
| Seuil d'appui long | `engine/tools/table.ts:141-143` | `HOLD_MS`, `HOLD_SLOP` | réutiliser |
| Copie aimantée au glisser | `engine/tools/select.ts:204-208`, `:423-427` ; `engine.ts:1305-1318` | mode `copy`, `moveDelta`, `ctx.duplicate(ids, dx, dy, true)` | étendre (armement) |
| Décalage d'une case | `engine.ts:619-624`, `:1302-1304` ; cœur `snapDelta` (`api.ts:528`) | `nudge`, `duplicateSelection` ; `doc.snapDelta(page, ids, dx, dy)` | étendre |
| Miroir d'une sélection | `core/arrange.ts:93-129` (`applyFull` privé), `:155-158` | `export function mirrorPlan(units: readonly ArrangeUnit[], axis: { readonly dir: "v"; readonly x: number } \| { readonly dir: "h"; readonly y: number }): Array<readonly [string, Matrix]>` | étendre |
| Copie en une étape | `core/api.ts:534-537` ; `engine.ts:1305-1318` | `doc.extract`, `fragment.apply(Transform)`, `engine.insertFragment(frag, 0, 0)` | réutiliser |
| Lignes candidates et pas du mode Axe | aucun module (termes : `axis`, `mirror`, `symétri`) | `mirror.ts` : `axisLinesOf(grid, view): AxisLines` ; `nearestAxis(lines, x, y, reach): Axis \| null` ; `stepAxis(lines, from: Axis \| null, box: Bounds, dir: Dir, n: number): Axis \| null` (DA-8) | nouveau module |
| Masquer | `crates/roomboard-core/src/style.rs:20`, `core/look.ts:15` | `SetStyle { opacity: 0 \| 100 }`, `opacityOf` | réutiliser |
| Actions de la sélection | `ui/SelectionRow.tsx:8-14` ; `app/toolbar-host.ts:9` | `SELECTION_ACTIONS`, `SelectionAction` | étendre |
| Message du mode Axe | `ui/trace-hud.ts:12-23` | `TraceHud.show({ at: null, canFinish: false, canRemove: false, label })` | réutiliser |
| Grille écrite | `api.ts` `SetGrid` ; coffre 0337 | `ctx.run({ type: "SetGrid", page, grid })` | réutiliser |
| Galerie (L4) | branche OG72 `grid-edit.ts:347-385`, `GridPanel.tsx:139-207` | `GridTemplate` (+ `axes?`, `hint?`), `withTemplate`, `templateOf`, `toGrid`, `ART` | étendre |
| Axes, coordonnées, noms | aucun module (termes : `repère`, `axes`, `coordonnées` : seul le fond SVG `backgrounds/svg.ts:131-140`, dessin sans données) | `repere.ts` : `axesOf(grid): GridLevel \| null` ; `coordsOf(axes, x, y): readonly [number, number]` ; `pointLabel(name, xy \| null): string` ; `nextPointName(texts: readonly string[]): string` | nouveau module |
| Dessin des axes | aucun (`grid-paint.ts` ne dessine que les lignes du cœur) | `axes-paint.ts` : `paintAxes(ctx, level: GridLevel, camera: Camera, rect: Bounds, scale: number): void` (DA-3) | nouveau module |
| Outil Point | aucun (termes : `point`, `Point`) | `point.ts` : `createPointTool(ctx: ToolContext, style: () => ItemStyle): PointTool` ; `PointTool = GestureTool & { key(e: KeyLike): boolean; showCursor(): void }` (DA-4) | nouveau module |
| Pose d'un texte et d'une forme groupés | `api.ts` `AddShape`, `AddText`, `Group` ; `ctx.runAll` | commandes existantes | réutiliser |
| Barre : familles et Aimant | `ui/Toolbar.tsx:309-311`, `:372-375` ; `toolbar.ts:100-115` | `MAGNET_TOOLS`, `SHAPE_FAMILIES`, `TOOL_TABLE` | étendre |
| Aide | `ui/shortcuts.ts:5-40` ; `ui/HelpPanel.tsx:2-9` | table neuve `GRID_GESTURES: readonly { id: string; label: string; touch: string; keys: string }[]` à côté de `SHORTCUTS` ; `HelpPanel` la montre | étendre |
| Vocabulaire | `apps/web/src/vocabulaire.test.ts`, `vocabulaire-interdit.json` | essai tel quel | réutiliser |
| Gestes d'essai | `scripts/essais/gestes.mjs:44-66` (`touchDrag`) | `touchHoldDrag(page, cdp, from, to, { holdMs = 650, steps = 10 })` | étendre |
| Format dans la CLI | `apps/cli/src/formats.ts:61`, `scripts/essais/cli-essai.mjs` | notes de `.roomboard`, deux essais | étendre |

## 4. Hypothèses à revoir

### Niveau 1 — difficiles à défaire ou visibles des utilisateurs

- **H1-1 (D6)** Le Pot ne colorie une case que **si l'aimant est allumé**. Sur une page de carreaux neuve, l'aimant est
  allumé d'office (`grid-edit.ts:66`). Le Pot sur le vide y colorie donc une case au lieu du fond ou de la zone C8 ;
  pour l'ancien geste, il faut couper l'Aimant (bouton dans la rangée du Pot). Autre choix : un interrupteur « Colorier
  des cases » propre au Pot. Il est écarté, car 0337 refuse un réglage caché à côté de l'aimant.
- **H1-2 (D13)** Les cases coloriées se peignent **sous les lignes de la grille**, quel que soit leur rang dans les
  calques : on peut encore compter les cases. Les monter dans les calques ne les fait pas passer devant la grille.
- **H1-3 (D19, D20)** Page aimantée : les flèches et `Ctrl+D` avancent d'**une case** pour toute sélection, pas seulement
  après une copie. Le déplacement au pixel demande de couper l'aimant.
- **H1-4 (D26)** « Cacher » met l'opacité à 0. Un dessin caché reste touchable : la Sélection le prend, et le Pot, la
  gomme et le mode cases le voient au toucher (une case sous une forme cachée n'est pas coloriée). « Montrer » rend
  100 % : une transparence choisie avant est perdue. Autre choix : un champ `hidden` du cœur, ignoré par la collision
  (Rust, format), écarté pour la taille du module et parce que « masquer » des calques est reporté (0306).
- **H1-5 (D34)** Déplacer l'origine ne change ni la place ni le texte des points déjà posés : « A (2 ; 3) » reste écrit.
- **H1-6 (D24)** Symétrie : axes verticaux et horizontaux seulement ; en isométrique, verticaux seulement ; jamais de
  diagonale.
- **H1-7 (D31)** La galerie passe à 9 tuiles (3 rangées) ; le Repère se règle par la galerie seulement, pas par un
  interrupteur des « Réglages fins ».
- **H1-8 (D11)** Avec la Sélection, toucher une case coloriée choisit **toutes** les cases de cette couleur sur la page :
  le glisser les déplace toutes, Suppr les efface toutes, l'appui long les copie toutes. Pour une seule case : le Pot.
  Autre choix : un ensemble jamais choisi au toucher (seulement par Calques), écarté car on ne pourrait plus déplacer
  ni copier un dessin en cases.
- **H1-9 (D26)** « Cacher » est grisé si la sélection contient un tableau, un média ou un objet 3D (genres sans
  opacité) ; L3 ajoute l'opacité au `fill` dans le cœur (petit Rust, taille relevée).
- **H1-10 (D40)** Choisir le Pot ou le Point dans la barre, ouvrir le mode Axe, ou toucher la scène met le focus sur la
  scène, même au doigt ou à la souris ; on revient à la barre par Tab. Autre choix : des reconnaisseurs qui acceptent un bouton de la
  rangée, écarté car Entrée sur un bouton est son activation (`keys.ts:161-163`).

### Niveau 2 — les autres

- **H2-1 (D7)** Seyès, lignes et portée n'ont pas de cases ; le millimétré colorie la maille aimantée (1 mm).
- **H2-2 (D11)** Plusieurs ensembles d'une même couleur peuvent coexister (copie, symétrique, coller) ; le Pot ajoute
  au premier dans l'ordre des calques.
- **H2-3 (D12)** 16 384 cases au plus par ensemble. Chaque geste réécrit tous les anneaux de l'ensemble touché : environ
  100 Ko pour une page entière de cases de 1 cm, gardés dans l'historique tant qu'on peut annuler. Si c'est trop lourd,
  le repli est de fusionner les cases en contours, sans changer le format.
- **H2-4 (D15)** La gomme ne vide pas les cases.
- **H2-5 (D18)** Retour visuel de l'armement : fantôme et badge « copie », sans vibration (porte visuelle).
- **H2-6 (D32)** Le Point n'a pas de touche seule (les chiffres et les lettres d'Excalidraw sont pris, K va au laser de la
  PR 102). On l'atteint par la rangée « Lignes » et par Tab. Disque de 10 unités ; signe « − » typographique.
- **H2-7 (D33)** Après Z : A1…Z1, puis A2…, et non A′ (réservé à l'image d'un point par une symétrie).
- **H2-8 (D16)** La souris n'a pas d'appui long pour copier.
- **H2-9 (D24)** Les lignes candidates de la symétrie viennent du niveau visible le plus fin, aimanté ou non.
- **H2-10 (D34)** Un toucher sans glisser sur la poignée d'origine ne fait rien.
- **H2-11 (D36)** Les gestes de la grille sont dans une table à part de l'Aide (`GRID_GESTURES`), pas dans la liste des
  raccourcis du menu ☰.
- **H2-12 (D24, D30)** Axes et lignes candidates suivent `grid.visible` ; les cases coloriées restent peintes sous une
  grille cachée, et le Pot colorie encore avec une grille cachée mais aimantée (HG3 : un niveau invisible accroche).

## 5. Décisions d'architecture

**DA-1 — Les cases coloriées sont un `fill` par page et par couleur.**
Contexte : le brief veut un seul ensemble par couleur ; le `fill` de C8 porte déjà une couleur et plusieurs anneaux,
peints et touchés en pair-impair, et passe par l'export et la CLI.
Décision : un `fill` marqué `cells: true`, un anneau par case, au rang 0, peint sous la grille. Aucun genre neuf.
Conséquences : une ancienne version le lit et le peint (sans `cells`, au-dessus de la grille) ; la case se reconnaît à
son anneau, quelle que soit la grille d'aujourd'hui ; le poids croît avec le nombre de cases (H2-3) ; la collision
suit le dessin (D13). Aucune collaboration en temps réel n'existe (`personnalisation-2-cadrage.md:64`) : le jour où elle
viendra, deux gestes simultanés sur un même ensemble ne fusionneront pas (`contours` réécrit en entier, dernier écrivain).

**DA-2 — Une cible `Cells` de la commande `Fill`, seule écriture Rust du chantier.**
Contexte : aucune commande n'écrit les anneaux d'un `fill` (`Fill zone` les calcule) ; le TS ne peut pas créer un `fill`.
Décision : `FillTarget::Cells { id: Option<String>, rings }` : création au rang 0, ou réécriture sur place ; le TS
calcule tout le reste. Une étape par geste vient de `runAll`.
Conséquences : un export Wasm de plus, du même patron que `fill_zone` ; `hit_test` essaie les cases en dernier ;
contrat sur les deux cœurs ; conflit probable avec la PR 100 (`fill_prelim`, `query.rs`), à rebaser ; taille relevée (D38).

**DA-3 — Le niveau « axes » reste inconnu du Rust et se dessine en TS.**
Contexte : le Rust garde, écrit et ignore tout `kind` inconnu (U31, C4) ; le module Wasm n'a pas de marge à dépenser.
Décision : `kind: "axes"` dans un niveau ordinaire, `AXES_KIND` en TS, `axes-paint.ts` dans les deux passes ; l'accroche
reste celle du niveau de carreaux.
Conséquences : zéro Rust, aucun champ neuf, aller-retour sans perte ; une ancienne version garde le niveau sans le montrer ;
les axes ne figurent pas dans `gridLines` du cœur (l'export passe par le même dessin TS).

**DA-4 — Un point est un disque et un texte groupés.**
Contexte : un genre « point » demanderait du Rust, un format et une vue neufs ; le texte de forme (`label.rs`) s'écrit
dans la boîte, illisible dans un disque.
Décision : `AddShape` (ellipse pleine) + `AddText` + `Group` en une étape ; les coordonnées sont écrites dans le texte.
Conséquences : le point se déplace, se copie, s'efface comme tout dessin ; il ne suit pas l'origine (H1-5) ; un genre
dédié pourra lire ces groupes plus tard.

**DA-5 — La symétrique est une copie par extrait, en une étape, sans Rust.**
Contexte : `engine.duplicate` et le Tracé (0348) composent déjà dans un extrait, puis insèrent en une transaction.
Décision : extrait, `Transform` de réflexion par élément (plan de `mirrorPlan`, comme le retournement), `insertFragment`.
Conséquences : textes non inversés (place seule) ; copie choisie après coup ; aucun lien gardé entre l'original et sa
symétrique.

**DA-6 — « Cacher » est une opacité nulle.**
Contexte : aucun réglage de masquage n'existe (0306) ; l'opacité est un champ facultatif d'OG11, de 0 à 100.
Décision : « Cacher » / « Montrer » écrivent `opacity` 0 / 100 par `SetStyle`, une étape ; L3 étend l'opacité au `fill`
(cœur, vue, faux cœur) pour que la symétrique d'un ensemble de cases ou d'une zone se cache aussi ; grisé pour un
tableau, un média, un objet 3D.
Conséquences : un champ existant admis sur un genre de plus (CLI : D37) ; un dessin caché reste touchable (H1-4) ; un
vrai « masquer » des calques pourra remplacer ce bouton.

**DA-7 — Deux modules neufs pour C2 : `grid-cells.ts` (géométrie) et `cell-sets.ts` (ensembles, commandes).**
Contexte : rien dans le moteur ne calcule une case de grille ; `grid-walk.ts` ne parle que de nœuds.
Décision : `grid-cells.ts` pur (cinq fonctions, interface en § 3) ; `cell-sets.ts` lit les `fill` `cells` d'une page et
rend les commandes d'un geste ; `fill.ts` ne fait qu'enchaîner.
Conséquences : testables seuls ; `finestLevel` partagé avec `grid-walk.ts` ; le triangle isométrique y est la seule
géométrie neuve.

**DA-8 — `mirror.ts` choisit l'axe ; `arrange.ts` donne les matrices.**
Contexte : le retournement d'OG23 calcule déjà la réflexion par unité (`applyFull`), mais autour du centre de la
sélection.
Décision : `mirrorPlan(units, axis)` exporté d'`arrange.ts` ; `mirror.ts` (trois fonctions) rend les lignes candidates
de la grille et des axes, la ligne la plus proche et le pas au clavier.
Conséquences : une seule règle de réflexion (même portée texte, tableau, média) ; L4 ajoute les axes du Repère aux
candidates par le point d'extension de `axisLinesOf`.

## 6. Scénarios d'acceptation

Chacun se joue au doigt (événements tactiles du protocole), puis au clavier, dans
`scripts/essais/grille-classe-navigateur.mjs`, en 1 280 × 900 et en 820 × 1 180.

- **S1 — Colorier des cases (L1).** Page « Grands carreaux », aimant allumé, Pot rouge. Toucher une case : elle devient
  rouge. Glisser sur quatre cases : elles deviennent rouges. Toucher une case rouge : elle redevient vide. Annuler : le
  dernier geste revient en entier. Enregistrer, rouvrir : la page a **un seul** `fill` `cells` rouge, avec les mêmes
  cases, sous les lignes de la grille. Au clavier, sans `blur()` : Tab jusqu'au Pot, Entrée (le focus passe à la scène), une
  flèche montre le curseur de case, → → avance de deux cases, Espace colorie, Espace revide.
- **S2 — Triangles, pointé et aimant coupé (L1).** Page isométrique, Pot bleu : un toucher colorie un triangle, un
  glisser une bande de triangles. Page « Pointé » : la case entre quatre points se colorie. Couper l'Aimant dans la
  rangée du Pot, puis toucher le vide : le fond se remplit, comme avant le chantier. Au clavier : flèches puis Espace en
  isométrique.
- **S3 — Copier en glissant (L2).** Une forme fermée posée par le Tracé sur grille. Appui de 650 ms sur la forme, puis
  glisser de trois cases : une copie tombe sur les nœuds, l'original reste en place, et une seule étape d'annulation
  retire la copie. Un glisser sans appui long déplace la forme, comme avant. Au clavier, sans `blur()` (le focus est sur la scène
  depuis le toucher, D40) : `Ctrl+D` pose la copie une
  case en diagonale, → → la déplace de deux cases, et ses coins restent sur les nœuds.
- **S4 — Symétrique (L3).** La forme choisie, toucher « Symétrique », puis une ligne verticale de la grille : la copie
  miroir apparaît, choisie. « Cacher » la rend invisible ; « Montrer » la fait revenir. Annuler trois fois défait
  Montrer, Cacher, puis la symétrique. Une copie de cases posée sous la figure ne la cache pas au toucher : le Pot sur la
  figure la remplit, elle. Au clavier, sans `blur()` : Tab jusqu'à « Symétrique », Entrée (focus sur la scène), ← ←
  (axe vertical, deux lignes à gauche), Entrée.
- **S5 — Repère et points (L4, après OG72).** Galerie, modèle « Repère », Appliquer : axes gradués, origine au centre.
  Outil Point, toucher le nœud (2 ; 3) : « A (2 ; 3) » apparaît, puis le nœud (−1 ; 0) : « B (−1 ; 0) ». Glisser
  l'origine d'une case vers la droite : une étape. Enregistrer, rouvrir : le niveau `axes` est intact. « Symétrique »
  par rapport à l'axe des ordonnées donne la copie miroir. Exporter en PDF : axes et cases y sont. Au clavier, sans `blur()` : Tab jusqu'au
  Point, Entrée, flèches puis Entrée posent « C », Maj+Entrée pose l'origine au curseur.

## 7. Hors périmètre

- Symétrie par rapport à une diagonale, symétrie centrale, rotation sur quadrillage ; lien gardé entre une figure et sa
  symétrique.
- Cases du Seyès, des lignes et de la portée ; gomme de cases ; fusion des cases en contours (repli de H2-3).
- Coordonnées des points recalculées quand l'origine bouge ; genre « point » dans le cœur ; noms A′, B′.
- Un vrai « masquer » des calques (0306), ignoré par la collision.
- Le fond SVG « Repère orthonormé » de `backgrounds/svg.ts:214` (autre fonction, libellé à revoir par l'essai du
  vocabulaire, chantier OH22).
- Centimètres (G7) et bouton « Mesures » d'OG71 ; diagonales de l'isométrique.
- Barre d'objet de la PR 90 : L3 s'y raccorde seulement si elle est déjà fusionnée (D27).
- Autres dépôts : aucun endroit touché.
- Builds Tauri et Android ; essais de plateforme (Windows, macOS, écran interactif) : ENI avec Jérôme.

## 8. Portes immédiates

Aucune.
