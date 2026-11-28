# Cadrage — og71-grille-trace (Tracé sur grille, C1, avec l'étiquette de C3)

Cadrage autonome (porte humaine levée par le brief OG71). Base : `origin/main` @ `cde5ae45`. Numéros de ligne lus le
28/11 sur cette base. Graphe : `~/.cache/graphes/roomboard/graphify-out/graph.json` daté du 28/11 07:12, donc d'avant la
PR 87 ; il a servi à l'orientation, la recherche texte (`git grep`) et la lecture directe ont tranché.

## 1. Demande et gabarit

Jérôme dessine au doigt (puis au clavier) une ligne continue qui suit la grille, nœud après nœud, et obtient une vraie
forme : une ligne ouverte, ou une ligne fermée (`line` + `polygon: true`) remplissable et modifiable. Pendant le tracé,
une étiquette donne la longueur du segment en cours en cases. À la fermeture, elle donne l'aire et le périmètre en cases.

Demande d'origine (mot pour mot) : « Par exemple dans les formes la possibilité de tracés des ligne continue en suivant la
grille afin de créer des formes complexes. » Go (28/11) : « Très belle analyse pour la grille. Je suis tes
recommandations et ajoute les améliorations et outils connexes ».

Gabarit : **chantier** (40 questions au plus ; 34 consommées).

## 2. Décisions

Les sources de rang 1 sont le brief OG71 (`~/.cache/tmp/og71-brief.md`, décisions et règle de Jérôme) et le coffre. Celles
de rang 2 sont les cadrages et les PR. Le rang 3 est le code.

| # | point | décision | source | réversible ? |
|---|---|---|---|---|
| D1 | Objet produit | Aucun type neuf. Une forme fermée est une `line` avec `polygon: true` (fermeture implicite, départ jamais répété). Une forme ouverte est une `line` à points intérieurs. | brief, contrainte 1 ; `core/shapes.ts:52-71` (`LineGeom.closed`, `isClosedShape`, `isFillable`) ; `core/api.ts:255-259` | oui |
| D2 | Stockage | Le cœur range la forme ainsi : translation = premier sommet, `w, h` = dernier sommet relatif, `points` = sommets intérieurs relatifs à plat. L'outil ne fournit que des points **monde** : `AddShape.points` (`api.ts:92`) et `SetLinePoints.points` (`api.ts:97`, « tous les points (monde) »). Il ne calcule jamais lui-même les coordonnées relatives. | `shapes.ts:16-21` (`linePath`) ; `commands.rs:1396-1398` (`line_writes`, DA-1) | oui |
| D3 | Forme ouverte : une étape | Un seul `ctx.run(AddShape { shape: "line", x0, y0, x1, y1, points: intérieurs monde, fill: null })`, donc une étape. Une ligne ouverte à plusieurs points existe déjà (OG12). Deux sommets donnent un segment simple, un sommet seul n'écrit rien. | `api.ts:80-96` ; `linear.rs:44-50` (`LineInit`) ; coffre 0327 (une transaction = une étape) | oui |
| D4 | Forme fermée : une étape sans Rust | Aucune commande du cœur ne crée une ligne fermée : `AddShape` n'a pas de `polygon` (`linear.rs:44-50`) et `ShapeToPolygon` refuse ligne et flèche (`commands.rs:1424`). Le chemin est celui de `engine.duplicate` (`engine.ts:1261-1275`). On prend un extrait vide `frag = doc.extract(page, [])` et sa page `frag.pageIds()[0]`. Dans l'extrait (aucune étape du document) : `AddShape rect` sur la boîte des sommets (style, fond, aspect), puis `ShapeToPolygon` sur l'id rendu, puis `SetLinePoints(id, sommets monde, null, null)`. On insère ensuite l'extrait par `doc.insertFragment(frag, page, 0, 0)`, une seule transaction (`copy.rs:304-339`), et on libère l'extrait (`finally`). `runAll` (`engine.ts:840`) est écarté : ses commandes sont fixées d'avance alors que l'id ne se connaît qu'après `AddShape`, et son lot n'existe que dans le moteur (`engine.ts:808-812`). Voir DA-1. | `engine.ts:1261-1275` ; `copy.rs:241`, `:306` ; `commands.rs:1329-1336` (ligne fermée : 3 sommets au moins, aucune liaison) ; `history.rs:21` (`capture_timeout_millis: 0` : chaque transaction est une étape) | oui (repli Rust écrit en DA-1) |
| D5 | Insertion sans changer d'outil | `engine.insertFragment` passe à Sélection et choisit les objets insérés (`engine.ts:1302-1312`) ; le Tracé doit rester actif. Nouveau membre facultatif `ToolContext.insert?(src: CoreDocument): Change \| null`, qui fait `commit(() => doc.insertFragment(src, pageId, 0, 0), false)` (`engine.ts:771`) puis `requestScene` et `emit`, sans `setTool` ni sélection. | `tool.ts:12-35` ; `engine.ts:771-803`, `:906-919` | oui |
| D6 | Forme dégénérée | Fermer exige au moins 3 sommets distincts et une aire non nulle (lacet ≠ 0). Sinon le retour au premier sommet ne ferme pas : la forme se termine ouverte, ce qui évite aussi une boîte de côté nul, que `ShapeToPolygon` refuse (`commands.rs:1412-1414`). Au-delà de 514 sommets (`MAX_INNER_POINTS` + 2), un point de plus est refusé et l'étiquette dit « Limite de points atteinte ». | `shapes.ts:8` ; `commands.rs:1311-1316` | oui |
| D7 | Style | C'est le style courant des formes (`ItemStyle`), comme `createShapeTool` (`shape.ts:109-127`). Le fond d'une forme fermée est `st.background` : aucun par défaut, comme le rectangle. Une ligne ouverte n'a jamais de fond. L'aspect est forcé à `roundness: "sharp"`, car une ligne ouverte « round » serait dessinée en courbe (`shapes.ts:54-60`) ; `ShapeToPolygon` retire `roundness` de toute façon. La graine est tirée au premier sommet (déc. 12). | brief (« remplissage courant des formes ») ; `shape.ts:109-127` ; `shapes.ts:56-60` | oui |
| D8 | Liaisons | Le Tracé ne lie aucun bout à un objet (`start`, `end` absents). Une ligne fermée n'en accepte pas (`commands.rs:1330`). Les lier à l'ouverture viendra plus tard. | `commands.rs:1328-1332` | oui |
| D9 | Lecture de l'aimant | Aimant allumé = `magnetOn(ctx)`. Nœud visé = `magnetPoint(ctx, page, x, y)`. L'outil ne lit jamais `snapPoint` en direct. Alt tenue coupe l'aimant (G8). | brief, contrainte 1 ; coffre 0337 ; `magnet.ts:14-21` | oui |
| D10 | Réseau de la grille | Le nouveau module pur `grid-walk.ts` lit le `GridView` de la page. Il garde le niveau aimanté, de type connu, au pas le plus fin, et le décrit sous l'une de trois formes, calquées sur ce que le cœur accroche (`grid.rs:300-307`). (1) `nodes-ortho { sx, sy, stepY }`, où les deux axes accrochent : carreaux et points (`stepY = sy`), Seyès (`stepY = sy/4`, interligne). (2) `nodes-iso { s }` (`spacingX`). (3) `rows { oy, period, offsets }`, où **seul y accroche** et x reste libre : lignes (`period = sy`, `offsets = [0]`) et portée (`period = 10·sy`, `offsets = [0, sy, 2sy, 3sy, 4sy]`, `grid.rs:229-247`). Il sert au découpage, au pas du clavier et au compte des cases. La position d'un point accroché vient toujours du cœur (D9). | `api.ts:650-680` (`GridLevel`, `GridView`) ; `grid.rs:229-247`, `:256-290`, `:295-311` | oui |
| D11 | Glisser le long des lignes | À chaque échantillon, N = `magnetPoint` du doigt ; rien ne se passe si N est égal à la tête. Sinon, le vecteur tête → N est découpé selon les directions de la grille, et on prolonge d'abord la direction en cours, sinon l'axe dominant du doigt. En `nodes-ortho` : horizontale et verticale ; le coin (N.x, tête.y) ou (tête.x, N.y) est un nœud, car ses deux coordonnées sont sur le réseau. En `nodes-iso` : trois directions, b1 = (s·√3/2, s/2), b2 = (0, s), b1 − b2, avec un découpage en coordonnées du réseau (a, b) ; le coin est un nœud. En `rows` : un trajet horizontal suit le doigt en x le long de la ligne de la tête ; un changement de ligne est un trajet vertical à x constant. Le coin est un point de ligne, pas un nœud, puisque x est libre sur ces types (`grid.rs:301`, `:306`). Les sommets alignés fusionnent : un point aligné avec les deux derniers sommets retire le dernier avant d'être ajouté, si bien qu'un retour en arrière efface. Le point égal au dernier sommet est ignoré. Un sommet ne naît donc qu'au changement de direction. | brief, recette C1 « Pendant » ; `grid.rs:256-290` (base iso), `:301`, `:306` | oui |
| D12 | Diagonales | Le glisser reste sur les lignes de la grille (aucune diagonale en carreaux, les trois directions en isométrique). Une diagonale ou un segment oblique quelconque naît d'un **toucher** : poser puis lever le doigt sur un nœud relie le dernier sommet à ce nœud en ligne droite. C'est notre lecture de « si on lève le doigt sur un nœud en diagonale ». | brief, recette C1 | oui (H-6) |
| D13 | Toucher ou glisser | Un toucher est un geste dont le mouvement maximal, en pixels d'écran, reste sous 8 px au doigt (`HOLD_SLOP`, `table.ts:141`) ou sous 4 px à la souris et au stylet (`MIN_SHAPE_PX`, `shape.ts:19`). Ce seuil vaut sur toutes les grilles, `rows` compris, où x libre change le point à chaque échantillon. Sur `nodes-ortho` et `nodes-iso`, un geste qui se lève sur le nœud de son contact compte aussi comme toucher. Tout le reste est un glisser. Un toucher ajoute un sommet ; un segment élastique suit ensuite le pointeur (au survol, souris et stylet). | brief ; `shape.ts:19`, `:86-90` | oui |
| D14 | Reprendre | Tant que le tracé n'est pas terminé, un nouveau contact le poursuit depuis le dernier sommet. Un contact sur un autre nœud relie d'abord le dernier sommet à ce nœud en ligne droite (comme un toucher), puis le glisser suit la grille. Pour commencer une autre forme, il faut terminer celle-ci. | brief (« le tracé continue depuis le dernier sommet ») | oui |
| D15 | Fermer | La tête sur le premier sommet (avec D6 satisfait) allume le halo vert. Le relâché à cet endroit, ou Entrée avec le curseur-nœud sur le premier sommet, ferme et écrit (D4). Si un glisser passe sur le premier sommet sans s'y lever, rien ne se ferme. | brief (« halo vert à l'approche ») | oui |
| D16 | Terminer ouvert | Le bouton flottant « Terminer », le double toucher, Échap, le changement d'outil et le changement de page terminent la forme ouverte (D3). Pour l'outil et la page, `leave("tool" \| "page")` est appelé par `leaveAll` (`engine.ts:1235-1242`) et écrit sur la page d'ouverture, gardée dans le brouillon. Le double toucher (`isDoubleTap`, 300 ms, 35 px) ne termine que si le second toucher tombe sur le **dernier sommet**, à moins de 35 px d'écran. Ailleurs, les deux touchers sont deux touchers ordinaires (D13), qui ajoutent chacun un sommet. | brief ; `engine/input/double-tap.ts:3-7` ; `tool.ts:56-57` ; coffre 0328 | oui |
| D17 | Annuler pendant le tracé | Le bouton flottant « Retirer le dernier point » et Retour arrière retirent le dernier sommet. **Ctrl+Z et le bouton Annuler**, tracé ouvert, retirent aussi le dernier sommet, sans toucher au document. Avec un seul sommet, ils abandonnent le tracé. Ctrl+Y et le bouton Rétablir, tracé ouvert, sont pris sans effet : rien ne se rétablit tant que le tracé n'est pas terminé, et la pile de rétablissement du document reste intacte. Une fois la forme terminée, une seule étape d'annulation (D3, D4). | brief, contrainte 3 ; `engine.ts:882-904` (`history`) | oui (H-2) |
| D18 | Touche 9 | La touche 9 est libre : `TOOL_KEYS` va de `1` à `8` puis `0` (`keys.ts:270-273`), et aucune PR ouverte ne la prend (diff de `keys.ts` et `shortcuts.ts` sur les PR 82, 84, 85, 86). Le Tracé prend `9`, sans lettre : les lettres libres sont proches d'autres raccourcis (G, S réservées, `keys.ts:268`). | brief, contrainte 2 ; `keys.ts:268-278` | oui |
| D19 | Identifiant | Outil `trace`, libellé « Tracé sur grille ». `DrawTool` (`gesture.ts:6`), `ToolKeyChoice` (`keys.ts:268`), `TOOL_TABLE` (`toolbar.ts:100`) et `TOOL_ICONS` (`icons.ts:213`) le reçoivent. L'identifiant est lu dans les profils enregistrés : voir DA-3. | `toolbar.ts:99-113` (outil inconnu gardé et masqué, U13) | difficile une fois dans des profils (DA-3) |
| D20 | Place dans la barre | L'outil **n'entre pas** dans la rangée du haut du profil par défaut : un bouton de plus fait passer l'îlot d'outils sous la rangée du haut à 1 280 px (commit `f97bbae0`, Losange sorti pour cette raison ; même constat au G4 d'OG69, `toolbar-profiles.ts:78-79`). On l'atteint par une **rangée contextuelle « Lignes »** (Ligne · Tracé sur grille) qui s'ouvre quand Ligne ou Tracé est actif. Elle se place sous la barre, à côté de l'Aimant, sur le patron de la rangée « Formes » de la PR 85 (choix 1). On l'atteint aussi par la touche 9 et par l'éditeur de profils. Décision de l'orchestrateur : la tâche « barre » se joue **en dernier**, et deux branches sont possibles à ce moment. (a) La PR 85 est fusionnée dans `origin/main` : on ajoute une famille `["line", "trace"]` aux données de sa `ShapeRow`, et rien d'autre dans `Toolbar.tsx` que la donnée et l'ajout de `trace` à l'ensemble de l'Aimant. (b) Elle ne l'est pas : on ajoute une `LineRow` copiée sur `MagnetRow` (`Toolbar.tsx:313-328`), avec le moins de lignes possible dans `Toolbar.tsx` (un composant et une ligne de montage) ; la fusion de la PR 85 la ramènera à une famille de `ShapeRow`. Constat : la PR 85 n'est pas fusionnée à 14:39. | `toolbar-profiles.ts:144-157` ; `f97bbae0` ; PR 85 (brouillon), choix 1 ; `Toolbar.tsx:308-328` | oui (H-1) |
| D21 | Icône | Lucide `waypoints` (ISC) au commit `7981a0798a`, lue par `gh api` : quatre cercles de rayon 2 et trois traits, trait 1,5, calage `ICON_VIEWBOX`. | brief ; coffre 0290 ; `icons.ts:3-12` | oui |
| D22 | Anneau, halo, aperçu | Ils vivent dans le calque d'édition du canevas, nouveau champ facultatif `EditOverlay.trace?: TraceOverlay` (sommets, tête, anneau, halo, segment élastique, forme en cours). La forme en cours passe par `shapes` (`ShapePreview`, `polygon` déjà prévu). La peinture vit dans un nouveau fichier `render/trace-paint.ts`, appelé en une ligne par `canvas2d.ts`. Anneau violet `--rf-violet-600` `#6044EB`, halo vert `--rf-success` `#27AE60`. | `overlay.ts:11-26`, `:37-79` ; `canvas2d.ts:883-895` ; `docs/design/charte.md:18`, `:32` | oui |
| D23 | Anneau au doigt | Souris et stylet : un anneau de rayon 12 px d'écran sur le nœud visé. Au doigt : un anneau de rayon 28 px (il dépasse du doigt), plus une **pastille témoin** dessinée 72 px au-dessus du contact, qui montre le nœud visé tant que le doigt est posé. C'est notre lecture de « décalé au-dessus du doigt ». À juger à la porte visuelle. | brief ; design existant (`canvas2d.ts:883-895`) | oui (H-3) |
| D24 | Boutons flottants et étiquette | Ils sont en **DOM**, dans un nouveau module `ui/trace-hud.ts` construit sur le patron de `ui/cell-menu.ts`. Il est créé dans `app/board-session.ts` (comme `createCellMenu`, `board-session.ts:354`) et passé à la fabrique de l'outil. Les boutons font 48 × 48 px et sont des icônes seules (`aria-label` et infobulle, coffre 0294) ; « Terminer » et « Retirer le dernier point » sont posés près du dernier sommet, hors du doigt. L'étiquette porte `aria-live="polite"`. La position est bornée au conteneur par `placeCellMenu`. Quand la caméra change (déplacement, zoom, ascenseur), l'outil compare à chaque `frame()` la caméra à celle de la dernière pose : si elle a changé, il replace le HUD (seuls `left` et `top` changent), et il le cache tant qu'un pincement est en cours. Les icônes des boutons passent par le constructeur SVG de `cell-menu.ts:73-90`, **extrait** dans `ui/icons.ts` (`iconElement(doc, name)`) et réutilisé par le menu de case, au lieu d'être recopié. Le canevas n'écrit aucun texte (netteté, § 10). | brief, contrainte 3 ; `cell-menu.ts:35-47`, `:51`, `:73-90` ; `board-session.ts:354-357`, `:383-393` ; `design-cadrage.md` § 10 | oui |
| D25 | Cases | L'étiquette ne s'affiche que là où **les deux axes accrochent**, `nodes-ortho` et `nodes-iso`. Sur `rows` (lignes, portée), où x est libre (`grid.rs:301`, `:306`), il n'y a ni étiquette, ni aire, ni périmètre : un compte en x n'aurait pas de sens, et l'écart entre deux portées serait compté comme des cases. Une case est la maille du niveau retenu en D10, de côtés `sx` et `sy` (en Seyès, le grand carreau ; l'interligne vaut 0,25). En `nodes-ortho`, la longueur vaut `hypot(dx/sx, dy/sy)`, ce qui couvre le pas X ≠ Y ; en `nodes-iso`, elle vaut la longueur divisée par `s`. Le résultat est arrondi au centième, sans zéro final, écrit à la française : « 1 case », « 3 cases », « 0,25 case », « 2,83 cases ». Sans grille, il n'y a pas d'étiquette. | brief, contrainte 5 ; `grid.rs:300-307` | oui (H-4) |
| D26 | Aire et périmètre | Formule du lacet sur les sommets normalisés (`x/sx, y/sy`), valeur absolue, aire en cases. En isométrique, l'aire se compte en **triangles** de côté `s` (aire / (√3/4·s²)) : « Aire : 12 triangles ». Le périmètre est la somme des longueurs, segment de fermeture compris. Une forme qui **se croise** (nœud papillon) est détectée par un test des côtés deux à deux (O(n²), n ≤ 514). Elle est posée quand même, mais l'étiquette ne donne que le périmètre, car le lacet y soustrait les lobes. À la fermeture, l'étiquette devient « Aire : N cases · Périmètre : M cases », au centre de la boîte de la forme. Elle reste jusqu'au prochain contact ou au changement d'outil. | brief, contrainte 5 | oui (H-4) |
| D27 | Hors grille, aimant coupé | Sans grille aimantée (`magnetOn` faux, Alt tenue ou aimant coupé, G5) : sommets libres. Un toucher pose un sommet au point brut, un glisser trace un segment droit élastique dont le sommet naît au relâché. Maj, ou le doigt tardif (coffre 0328), contraint à 15° depuis le dernier sommet avec `constrainEnd("line", …)`. | brief ; `shape.ts:20-35` ; coffre 0328 | oui |
| D28 | Maj sur la grille | Sur la grille, Maj ne change rien : le glisser suit déjà les lignes et le toucher vise un nœud. | défaut raisonnable | oui (H-7) |
| D29 | Hors du cadre de la page | En mode Page, l'accroche du cœur est **bornée au cadre** : la tête reste sur les nœuds du bord et le tracé ne casse pas. En Infini, il n'y a pas de borne. **Écart à la recette** (« la grille continue sans être peinte ») : le suivre demanderait de recalculer le nœud le plus proche en TS (copie de `snap_level`) ou de changer le Rust. | `grid.rs:293-294`, `:1546` (T7) ; brief, contrainte 8 | oui (H-5) |
| D30 | Curseur-nœud au clavier | Le curseur-nœud apparaît quand l'outil est choisi par 9, ou à la première flèche avec le Tracé. Il disparaît au premier geste de pointeur. Une flèche le déplace d'un pas (Maj : 5) : cible = curseur + pas (D10), puis `magnetPoint`. En `nodes-ortho`, le pas vaut `sx` en horizontal et `stepY` en vertical (Seyès : l'interligne). En `nodes-iso`, ↑ et ↓ suivent b2, ← et → changent de colonne en visant la rangée de départ (zigzag horizontal). En `rows`, ↑ et ↓ sautent à la ligne voisine calculée par `rows` (`offsets`, puis la portée suivante par `period`) : le curseur ne reste jamais bloqué sur la dernière ligne d'une portée. ← et → déplacent x de `sy`. Sans grille, le pas est de 10 unités (Maj : 50). Espace pose un sommet, Retour arrière retire le dernier, Entrée termine (fermée si le curseur est sur le premier sommet, D15), Échap termine ouvert. | brief, recette « Clavier » ; `keys.ts:255-265` (patron 1 et 5 de `nudgeKey`) | oui |
| D31 | Priorité des touches | Les touches du Tracé sont prises dans `engine.key` **avant** l'espace de déplacement (`engine.ts:1335`). Comme `engine.key` passe en premier (`main.ts:439-446`), elles passent aussi avant l'ascenseur, les flèches de déplacement et Suppr. Espace n'est pris que si le curseur-nœud est montré ; sinon espace + glisser déplace la vue comme avant. | `keys.ts:50-52` ; `engine.ts:1335-1338` ; `main.ts:438-446` | oui (H-8) |
| D32 | Retoucher : poignée « + » | Elle vit dans « Modifier les points », pas dans Sélection, qui ne montre que le cadre d'une forme fermée (`select.ts:81-90`). Les poignées de milieu y existent déjà (`pointHandles`, `pickHandle` avec `mids`, `dragLine` qui insère et aimante, `line-points.ts:35-67`, `:118-139`). Elles sont dessinées en « + » au lieu du disque pâle (`canvas2d.ts:888-893`), dans le style du « + » des copies liées (disque de 28 px, signe de 12 px au trait de 1,5, `canvas2d.ts:845-847`). Un **toucher** sur un « + » insère un sommet, alors qu'aujourd'hui il faut glisser (`line-edit.ts:84`). Le point inséré est le milieu aimanté (`dragLine`, `line-points.ts:122-126`), sauf s'il retombe sur un bout du côté, comme pour un côté d'une seule case : on insère alors le **milieu brut**, non aimanté, que l'on peut ensuite glisser. Un glisser (de « + » ou de sommet) dont le point aimanté se confond avec un voisin n'écrit rien : aucun sommet en double. Au doigt, la portée passe à 24 px, soit 48 px de cible. | brief, contrainte 4 ; coffre 0326 ; `line-edit.ts:60`, `:79-88` ; `line-points.ts:122-126` | oui |
| D33 | Retoucher : appui long | Dans « Modifier les points », un appui de 500 ms sur un sommet le retire. Le chemin est celui de `removeSelected` (`line-edit.ts:118-135`). Les constantes viennent de `table.ts:140-141` (`HOLD_MS`, `HOLD_SLOP`), qu'on exporte. Seuils alignés : au doigt et au stylet, un sommet ne commence à glisser qu'au-delà de `HOLD_SLOP` (8 px d'écran) ; aujourd'hui `moved` part de `DRAG_THRESHOLD_PX` = 2 px (`line-edit.ts:45`, `select.ts:41`). L'appui long s'annule dès que le glisser commence, et la souris garde 2 px. L'appui long est **refusé** (sans effet, rien n'est écrit) s'il laisserait moins de 3 sommets à une forme fermée ou moins de 3 points à une ligne ouverte. Sur une ligne de deux points, `removeSelected` la supprimerait (`line-edit.ts:126-129`), et un appui long ne doit pas effacer un objet. Suppr garde son rôle. | brief ; coffre 0294, 0328 ; `table.ts:139-141` ; `line-edit.ts:45`, `:118-135` | oui |
| D34 | Rust, CLI, format | Aucun changement au Rust, au Wasm, au format ni aux commandes, donc aucune mise à jour de la CLI (D15 du profil) ni de `FORMAT_LOTS`. Le module Wasm ne bouge pas. | brief, contrainte 8 ; profil § CLI | oui |

## 3. Carte d'impact

### Moteur (TS)

| endroit (chemin:ligne) | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/engine/tools/trace.ts` (neuf) | oui | outil Tracé : gestes, clavier, brouillon, écriture (D3-D17, D27-D30) | V (absent) |
| `apps/web/src/engine/tools/grid-walk.ts` (neuf) | oui | maille, découpage, fusion, cases, aire (D10, D11, D25, D26) | V (absent) |
| `apps/web/src/engine/tools/tool.ts:12-35` | oui | `ToolContext.insert?` (D5) ; interface `TraceTool` | V |
| `apps/web/src/engine/input/gesture.ts:6` | oui | `DrawTool` reçoit `"trace"` | V |
| `apps/web/src/engine/engine.ts:101-113` | oui | `ToolFactories.trace?` | V |
| `apps/web/src/engine/engine.ts:906-919` | oui | `ctx.insert` (D5) | V |
| `apps/web/src/engine/engine.ts:929-942` | oui | `tools.trace` | V |
| `apps/web/src/engine/engine.ts:1235-1242` | non | `setTool` → `leaveAll("tool")` termine déjà le tracé (D16) | V |
| `apps/web/src/engine/engine.ts:1320-1340` | oui | touches du Tracé avant `isPanKey` (D31), Ctrl+Z pendant le tracé (D17) | V |
| `apps/web/src/engine/engine.ts:882-904` (`history`), `undo`/`redo` | oui | Annuler, tracé ouvert, retire le dernier point (D17) | V |
| `apps/web/src/engine/engine.ts:1261-1275` (`duplicate`) | non | patron repris pour D4 | V |
| `apps/web/src/engine/engine.ts:1302-1312` (`insertFragment`) | non | gardé tel quel (Sélection), D5 l'évite | V |
| `apps/web/src/engine/input/keys.ts:268-278` | oui | `ToolKeyChoice`, `TOOL_KEYS["9"]` | V |
| `apps/web/src/engine/input/keys.ts:50`, `:143-156`, `:171` | non | lus par le Tracé (Espace, Retour arrière, Entrée, Échap, flèches) | V |
| `apps/web/src/engine/input/router.ts:92` | oui | `SWITCHABLE` reçoit `"trace"` (aucun effet au `begin` sur le document ; un `abort` retire les sommets du geste) | V |
| `apps/web/src/engine/input/router.ts:117-121` | non | doigt tardif = Maj, déjà valable pour tout outil hors stylo et gomme | V |
| `apps/web/src/engine/tools/magnet.ts:14-21` | non | réutilisé (D9) | V |
| `apps/web/src/engine/tools/shape.ts:19-35` | non | `MIN_SHAPE_PX`, `constrainEnd` réutilisés | V |
| `apps/web/src/engine/tools/line-edit.ts:45`, `:49-88`, `:118-135` | oui | toucher sur « + », milieu brut si l'aimant retombe sur un bout, refus du doublon, appui long, seuil de 8 px au doigt (D32, D33) | V |
| `apps/web/src/engine/tools/line-points.ts:16` | oui | `POINT_REACH_TOUCH_PX` 22 → 24 (D32) | V |
| `apps/web/src/engine/tools/line-points.ts:35-67`, `:118-139` | non | réutilisés | V |
| `apps/web/src/engine/tools/table.ts:140-141` | oui | `export` de `HOLD_MS`, `HOLD_SLOP` (D33) | V |
| `apps/web/src/engine/tools/select.ts:81-90` | non | une forme fermée y garde le cadre (pas de sommets), inchangé | V |
| `apps/web/src/engine/input/double-tap.ts:3-7` | non | `isDoubleTap` réutilisé | V |

### Rendu

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/engine/render/overlay.ts:37-86` | oui | `trace?: TraceOverlay` ; `mergeOverlays`, `isEmptyOverlay` le portent | V |
| `apps/web/src/engine/render/trace-paint.ts` (neuf) | oui | anneau, pastille témoin, halo, segment élastique (D22, D23) | V (absent) |
| `apps/web/src/engine/render/canvas2d.ts:883-895` | oui | « + » des poignées de milieu (D32) ; appel de `paintTrace` | V |
| `apps/web/src/engine/render/canvas2d.ts:767-768` | non | aperçu de `ShapePreview` (points, `polygon`) réutilisé | V |
| `apps/web/src/engine/render/webgl2.ts` | non | le calque d'édition passe par le canevas 2D (non vérifié en détail) | S |

### Interface

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/ui/trace-hud.ts` (neuf) | oui | boutons de 48 px, étiquette (D24) | V (absent) |
| `apps/web/src/app/board-session.ts:354-357`, `:383-393` | oui | création du HUD, fabrique `trace` | V |
| `apps/web/src/ui/Toolbar.tsx:308-328` | oui | rangée « Lignes » (D20) ; `SHAPE_TOOLS` de l'Aimant reçoit `trace` | V |
| `apps/web/src/toolbar.ts:100-113` | oui | `TOOL_TABLE.trace` | V |
| `apps/web/src/toolbar-profiles.ts:149-157` | non | profil par défaut inchangé (D20) | V |
| `apps/web/src/ui/icons.ts:14-90`, `:213-226` | oui | icône `waypoints`, icônes des deux boutons (Lucide `check`, `undo-2`, à lire au même commit), `iconElement(doc, name)` extrait de `cell-menu.ts` | V / S (icônes des boutons non lues) |
| `apps/web/src/ui/cell-menu.ts:73-90` | oui | appelle `iconElement` au lieu de son constructeur local (comportement inchangé) | V |
| `apps/web/src/ui/shortcuts.ts:5-8`, `:85` | oui | ligne « Tracé sur grille — 9 » (hors `TOOL_ROWS`, qui exige une lettre) | V |
| `apps/web/src/ui/rb.css` | oui | `.rb-trace-hud`, `.rb-trace-label` (jetons `--rf-*`) | S |
| `apps/web/src/ui/ProfileEditor.tsx` | non | liste `TOOL_TABLE`, le Tracé y apparaît seul (non vérifié) | S |
| `apps/web/src/ui/item-state.ts` | non | état « enfoncé » générique par outil (non vérifié) | S |

### Cœur (TS et Rust), format, CLI

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/core/api.ts:64-103`, `:469-526` | non | `AddShape`, `SetLinePoints`, `ShapeToPolygon`, `extract`, `insertFragment` réutilisés | V |
| `apps/web/src/core/shapes.ts` | non | `MAX_INNER_POINTS`, `isClosedShape` lus | V |
| `apps/web/src/core/fake-core.ts:1360`, `:1394`, `:2747`, `:2758` | non | le faux cœur sait déjà tout (tests du moteur) | V |
| `crates/roomboard-core/**`, `crates/roomboard-wasm/**` | non | zéro Rust (D34) | V |
| `apps/cli/**`, `scripts/essais/cli-essai.mjs` | non | aucune commande ni aucun format neuf (D34) | V |

### Tests et essais

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `engine/tools/grid-walk.test.ts`, `trace.test.ts`, `render/trace-paint.test.ts`, `ui/trace-hud.test.ts` (neufs) | oui | unités du chantier | V (absents) |
| `engine/engine.test.ts` | oui | insertion sans changer d'outil, Ctrl+Z pendant le tracé, touche 9, Espace | V |
| `engine/input/keys.test.ts` | oui | `TOOL_KEYS` | V |
| `engine/tools/line-edit.test.ts` | oui | toucher sur « + », appui long | V |
| `engine/tools/line-points.test.ts` | oui | portée de 24 px au doigt | V |
| `engine/render/overlay.test.ts`, `canvas2d.test.ts` | oui | champ `trace`, « + » | V |
| `ui/Toolbar.test.tsx`, `ui/icons.test.ts`, `ui/shortcuts.test.ts`, `toolbar.test.ts` | oui | rangée « Lignes », icône, raccourci, table | V |
| `engine/zone-s6-banc.test.ts:108` (`S6_EMPREINTE_AFC2D8B`) | non | à garder vert ; empreinte relevée si elle bouge (contrainte 9) | V |
| `engine/tools/select.test.ts`, `shape.test.ts`, `router.test.ts`, `core/wasm-core.contract.test.ts`, `toolbar-profiles.test.ts`, `profile-edit.test.ts`, `ui/App.test.tsx` | non | à garder verts | V |
| `scripts/essais/grille-trace-navigateur.mjs` (neuf) | oui | essai de la contrainte 6, sur le modèle de `grille-createur-navigateur.mjs` | V (absent) |
| `scripts/verifier.sh:125` | oui | une ligne `--e2e` de plus | V |
| `scripts/essais/grille-createur-navigateur.mjs`, `outils-excalidraw-navigateur.mjs`, `c4-bibliotheque-navigateur.mjs` | non | à garder verts (barre à 1 280 px inchangée) | V |
| `docs/design/captures/grille-trace/` (neuf) | oui | captures 2x, desktop et iPad 820 px (contrainte 7) | V (absent) |

### Effets de bord sur l'existant

- Ctrl+Z et le bouton Annuler, avec le Tracé actif et un tracé ouvert, retirent un point au lieu d'annuler le document.
  Test : `engine.test.ts` « Annuler pendant le tracé ».
- Espace avec le Tracé et le curseur-nœud montré pose un sommet au lieu d'armer le déplacement de vue. Sans curseur,
  rien ne change. Test : `engine.test.ts` « espace et curseur-nœud ».
- La portée des poignées de points au doigt passe de 22 à 24 px, en Sélection (bouts de ligne) comme dans « Modifier les
  points ». Test : `line-points.test.ts`.
- Dans « Modifier les points », un toucher sans glisser sur un milieu insère un sommet ; avant, il ne faisait rien.
  Test : `line-edit.test.ts`.
- Dans « Modifier les points », un appui long sur un sommet le retire, sauf s'il laisserait moins de 3 points. Test :
  `line-edit.test.ts`.
- Dans « Modifier les points », au doigt et au stylet, un sommet ne glisse qu'au-delà de 8 px d'écran (2 px avant).
  Test : `line-edit.test.ts`.
- Dans « Modifier les points », un glisser qui pose un sommet sur son voisin n'écrit plus rien. Test : `line-edit.test.ts`.
- Le menu de case construit ses icônes par `iconElement` : même DOM qu'avant. Test : `cell-menu.test.ts` (non vérifié
  qu'il existe ; sinon `table.test.ts`).
- Les poignées de milieu sont dessinées en « + ». Test : `canvas2d.test.ts`.
- L'Aimant s'affiche aussi avec le Tracé actif. Test : `Toolbar.test.tsx`.
- Ligne active : la rangée « Lignes » apparaît sous la barre, ce qui fait descendre d'autant ce qui suit dans l'îlot
  contextuel. Tests : `Toolbar.test.tsx`, essais à 1 280 px rejoués (`verifier.sh --e2e`).

### Chantiers en cours

`git worktree list` ne montre que ce clone. Les worktrees de l'autre machine n'ont pas été fournis par l'orchestrateur :
non vérifiés. PR ouvertes de `jejeasterix/roomboard` qui touchent les mêmes fichiers :

- **PR 85** `feat/personnalisation-2-outils-lot2b` (brouillon) touche `engine.ts`, `tool.ts`, `keys.ts`, `overlay.ts`,
  `canvas2d.ts`, `select.ts`, `handles.ts`, `shortcuts.ts`, `Toolbar.tsx` et `verifier.sh`. Dans `Toolbar.tsx`, elle
  renomme `SHAPE_TOOLS` et ajoute `ShapeRow`, d'où un conflit certain avec D20. Elle fait monter le Wasm à
  1 447 887 o (la marge du brief est périmée après sa fusion).
- **PR 86** `feat/gomme-et-barre-objet` (brouillon) touche `engine.ts`, `tool.ts`, `table.ts`, `toolbar.ts`,
  `toolbar-profiles.ts`, `icons.ts` et `verifier.sh`.
- **PR 84** `feat/personnalisation-3-tableau-lot-c` (brouillon) touche `engine.ts`, `keys.ts`, `select.ts`, `table.ts`,
  `icons.ts`, `rb.css` et `shortcuts.ts`.
- **PR 82** `fix/og45-profile-depth` touche `toolbar.ts`.

### Termes cherchés

- Graphe : `graphify query "line tool polygon points creation in engine tools" --budget 1500 --graph ~/.cache/graphes/roomboard/graphify-out/graph.json`
  (graphe d'avant la PR 87, peu utile ; le relais a été pris par la recherche texte).
- `git grep -n` : `AddShape|ShapeToPolygon|SetLinePoints|polygon` (api.ts, commands.rs, linear.rs, lib.rs) ;
  `insertFragment|extract(` (engine.ts, fake-core.ts, contract) ; `capture_timeout` (crates) ; `spacingX` ;
  `snapPoint(` ; `"9"|Digit9` ; `TOOL_KEYS|TOOL_ROWS|ToolKeyChoice|TOOL_TABLE` ; `"line"` (toolbar.ts,
  toolbar-profiles.ts, Toolbar.tsx, icons.ts) ; `longpress|appui long|HOLD_MS|= 500` ; `SWITCHABLE` ;
  `isPanKey|spaceHeld` ; `scrollShortcut|pageShortcut|engine.key` ; `1280|seconde ligne` (scripts/essais) ;
  `cadre|T7` (grid.rs) ; `EngineState|FORMAT_LOTS` (apps/cli).
- Diff des PR ouvertes : `git diff --name-only origin/main...origin/<branche>` ; recherche de `TOOL_KEYS|"9"` dans
  leurs diffs.
- Coffre : `chercher.js` sur « roomboard grille tracé polygone », « outil ligne polygone poignées », « aimant
  magnétisme grille », « tactile appui long », « annulation undo opération », « taille wasm marge », « actcraft stylet
  pièges » (pas de `RECHERCHE DEGRADEE`) ; puis `grep -ril roomboard 02_Decisions 04_Pieges`. Notes lues : 0261,
  0290, 0294, 0322, 0326, 0327, 0328, 0329, 0334, 0337, piège `roomboard-svg-trace-deborde-cible-pointeur`.

### Modules à réutiliser ou à étendre

| besoin du chantier | module existant (chemin:ligne) | interface appelée ou étendue | décision |
|---|---|---|---|
| savoir si l'aimant est allumé | `engine/tools/magnet.ts:14` | `magnetOn(ctx)` | réutiliser |
| nœud visé | `engine/tools/magnet.ts:19` | `magnetPoint(ctx, page, x, y)` | réutiliser |
| forme ouverte en une étape | `core/api.ts:80-96` | `ctx.run({ type: "AddShape", shape: "line", …, points })` | réutiliser |
| forme fermée en une étape | `engine/engine.ts:1261-1275` (patron), `core/api.ts:524-526` | `doc.extract(page, [])`, `frag.apply(AddShape rect / ShapeToPolygon / SetLinePoints)`, `frag.free()` | réutiliser |
| insérer sans changer d'outil | `engine/tools/tool.ts:12-35`, `engine/engine.ts:771` | étendre `ToolContext` : `insert?(src: CoreDocument): Change \| null` = `commit(() => doc.insertFragment(src, pageId, 0, 0), false)` | étendre |
| style courant de la forme | `engine/tools/shape.ts:109-127`, `core/look.ts` | `lookFrom({...st, roundness: "sharp"}, seed)`, `newSeed()`, `DEFAULT_ITEM_STYLE` | réutiliser |
| contrainte à 15° | `engine/tools/shape.ts:23` | `constrainEnd("line", x0, y0, x1, y1)` | réutiliser |
| seuil du toucher libre | `engine/tools/shape.ts:19` | `MIN_SHAPE_PX` | réutiliser |
| double toucher | `engine/input/double-tap.ts:3-7` | `isDoubleTap(prev, cur)` | réutiliser |
| aperçu de la forme en cours | `engine/render/overlay.ts:11-26` | `ShapePreview` (`points`, `polygon: true`) dans `overlay.shapes` | réutiliser |
| anneau, halo, segment élastique | `engine/render/overlay.ts:37` | étendre `EditOverlay` : `trace?: TraceOverlay` ; `TraceOverlay = { ring: { x, y, r }, witness: { x, y } \| null, halo: { x, y } \| null, elastic: [x0, y0, x1, y1] \| null }` ; `mergeOverlays`, `isEmptyOverlay` le portent | étendre |
| peinture de l'anneau | `engine/render/canvas2d.ts:883-895` (calque) | nouveau module `render/trace-paint.ts` : `paintTrace(ctx: CanvasRenderingContext2D, t: TraceOverlay, zoom: number): void` ; aucun peintre d'anneau n'existe (`ring|halo|anneau` : rien) | nouveau module |
| icônes SVG en DOM | `ui/cell-menu.ts:73-90` (constructeur local) | étendre : extrait dans `ui/icons.ts` en `iconElement(doc: Document, name: string): SVGElement \| null`, appelé par le menu de case et par le HUD | étendre |
| boutons et étiquette flottants | `ui/cell-menu.ts:35-47`, `:51` | patron repris ; `placeCellMenu(x, y, box, host)` réutilisé pour borner ; `iconElement` réutilisé | nouveau module `ui/trace-hud.ts` : `createTraceHud(host: HTMLElement): TraceHudHost`, avec `TraceHud { show(s: TraceHudState): void; hide(): void }`, `TraceHudState = { at: [x, y], canFinish: boolean, canRemove: boolean, label: { text: string, at: [x, y] } \| null }`, `TraceHudHost extends TraceHud { element; destroy(); }` et des rappels `onFinish`, `onRemove` passés à la création. Raison : le menu de case est un menu en liste (rôle `menu`, 44 px) et non une paire de boutons avec étiquette vive. |
| maille, découpage, cases, aire | aucun (`spacingX` n'est lu qu'à la validation des niveaux, `fake-core.ts:3253`, `wasm-core.ts:391`, `grid-edit.ts`) ; le cœur ne donne que le nœud le plus proche (`grid.rs:316`) | nouveau module pur `engine/tools/grid-walk.ts` : `type Lattice = { kind: "nodes-ortho"; sx: number; sy: number; stepY: number } \| { kind: "nodes-iso"; s: number } \| { kind: "rows"; oy: number; period: number; offsets: readonly number[] }` ; `latticeOf(grid: GridView \| null): Lattice \| null` ; `step(p: Pt, dir: "up" \| "down" \| "left" \| "right", l: Lattice \| null, n: number): Pt` (cible du clavier, avant `magnetPoint`) ; `walk(head: Pt, target: Pt, l: Lattice, dir: Pt \| null): Pt[]` ; `pushVertex(pts: Pt[], p: Pt): Pt[]` (fusion des alignés) ; `casesOf(a: Pt, b: Pt, l: Lattice \| null): number \| null` (null sur `rows` et sans grille) ; `areaOf(pts: readonly Pt[], l: Lattice): number \| null` (null sur `rows` ou si la forme se croise) ; `caseLabel(n: number, unit: "case" \| "triangle"): string` | nouveau module |
| poignées de sommets et de milieu | `engine/tools/line-points.ts:35`, `:55`, `:118` | `pickHandle`, `pointHandles`, `dragLine` | réutiliser |
| retirer un sommet | `engine/tools/line-edit.ts:118` | `removeSelected()` (appelée par l'appui long) | réutiliser |
| durée et tolérance de l'appui long | `engine/tools/table.ts:139-141` | étendre : `export const HOLD_MS`, `export const HOLD_SLOP` | étendre |
| outil dans la barre et ses touches | `toolbar.ts:100`, `ui/icons.ts:213`, `engine/input/keys.ts:270`, `ui/shortcuts.ts:9-88` | une entrée par table | étendre |
| rangée contextuelle « Lignes » | `ui/Toolbar.tsx:313` (`MagnetRow`), `ShapeRow` de la PR 85 (non fusionnée à 14:39) | tâche jouée en dernier. (a) PR 85 fusionnée : étendre les données de `ShapeRow` d'une famille `["line", "trace"]`. (b) Sinon : `LineRow(props: { view; host })`, copiée sur `MagnetRow`, avec le moins de lignes possible dans `Toolbar.tsx` (D20) | étendre (a) / nouveau composant minimal (b) |
| touches au clavier | `engine/input/keys.ts:50`, `:143`, `:152` | `isPanKey`, `editAction`, `enterAction` lus par `TraceTool.key(e)` | réutiliser |

## 4. Hypothèses à revoir

### Niveau 1 : difficiles à défaire ou visibles des utilisateurs

- **H-1 (D20)** : le Tracé n'est pas dans la rangée du haut, on l'atteint par la rangée « Lignes » sous la barre quand
  Ligne est active. L'écart avec le brief (« à côté de Ligne ») a deux raisons : la largeur à 1 280 px (`f97bbae0`) et
  le précédent de la PR 85 (choix 1). Autre option : le mettre dans la barre et retirer un autre outil.
- **H-2 (D17)** : Ctrl+Z, tracé ouvert, retire le dernier point au lieu d'annuler le document. Autre option : Ctrl+Z
  abandonne le tracé puis annule.
- **H-3 (D23)** : au doigt, une pastille témoin 72 px au-dessus du contact. Elle passe à la porte visuelle de fin de lot.
- **H-4 (D25, D26)** : longueur au centième, aire en cases, et en triangles pour l'isométrique ; le Seyès compte en
  grands carreaux (`sx`, `sy`), l'interligne valant 0,25 ; aucune étiquette sur lignes et portée (x libre) ; aire tue
  pour une forme qui se croise.
- **H-5 (D29)** : hors du cadre en mode Page, le tracé suit le bord : écart avec la recette. Le lever demande soit un
  `snapPoint` non borné dans le cœur (Rust), soit une copie TS de `snap_level`.
- **H-6 (D12)** : une diagonale ne vient que d'un toucher, jamais du glisser en carreaux.

### Niveau 2

- **H-7 (D28)** : Maj sans effet sur la grille.
- **H-8 (D30, D31)** : le curseur-nœud apparaît par 9 ou par une flèche ; Espace n'est pris que si le curseur est
  montré ; en isométrique, ← et → changent de colonne en visant la rangée de départ ; sans grille, le pas est de 10 unités.
- **H-9 (D10)** : avec plusieurs niveaux aimantés, le découpage et les cases suivent le niveau au pas le plus fin. Un
  nœud N qui n'est pas sur ce réseau donne un segment droit, sans découpage. Les familles sautées au zoom
  (`GridLines.skipped`) ne changent rien : l'anneau rend le nœud visible.
- **H-10** : `"trace"` entre dans `SWITCHABLE` (`router.ts:92`). Un `abort` (paume, second doigt) retire les sommets du
  geste en cours et garde le tracé ouvert ; un `cancel` garde les sommets reçus (D39).
- **H-11 (D6)** : limite de 514 sommets avec un message dans l'étiquette.
- **H-12 (D4)** : `AddShape rect` sur la page d'un extrait vide (`extract(page, [])`) n'a pas été essayé ; le contrat
  n'essaie que l'insertion d'un extrait vide (`wasm-core.contract.test.ts:3156`). Non vérifié : à prouver dans la
  première tâche par un test sur les deux cœurs.
- **H-13 (D16)** : `leave("page")` arrive avant ou après le changement de page ; non vérifié. Le brouillon garde son
  `page` pour écrire au bon endroit dans les deux cas.
- **H-14 (D20)** : l'ordre de fusion avec la PR 85 est inconnu. La tâche « barre » se joue en dernier, avec les deux
  branches (a) et (b) écrites en D20.
- **H-15 (D13, D33)** : seuil du toucher et du glisser d'un sommet fixé à 8 px au doigt, 4 px (Tracé) et 2 px
  (Modifier les points) à la souris.
- **H-16 (D32)** : un « + » dont le milieu aimanté retombe sur un bout insère le milieu brut.

## 5. Décisions d'architecture

**DA-1 — Forme fermée par extrait et insertion (zéro Rust).**
Contexte : `AddShape` ne porte pas `polygon` et `ShapeToPolygon` refuse les lignes. Trois commandes feraient trois étapes (`history.rs:21`).
Décision : l'outil compose la forme dans `frag = doc.extract(page, [])`, sur sa page `frag.pageIds()[0]` (rectangle, conversion, points). Il l'insère ensuite par `insertFragment(frag, page, 0, 0)`, une seule transaction (`copy.rs:306`), puis libère `frag` dans un `finally`. C'est le patron de `engine.duplicate`. `runAll` est écarté : ses commandes sont fixées d'avance et son lot ne vit que dans le moteur.
Conséquences : une étape dans le cœur (CLI et annulation comprises), aucun octet Wasm, aucune commande à porter dans la CLI. Coût : un document temporaire par forme fermée, libéré tout de suite.
Repli : un champ `polygon: bool` dans `LineInit` (`linear.rs:44`), avec la CLI, `FORMAT_LOTS` et `cli-essai.mjs` (D15 du profil), si l'extrait pose un problème mesuré.

**DA-2 — Le suivi de la grille vit en TS, le nœud vient du cœur.**
Contexte : le cœur donne le nœud le plus proche, borné au cadre, mais rien sur les directions ni sur la maille.
Décision : `grid-walk.ts`, pur, lit le `GridView` pour la maille (`nodes-ortho`, `nodes-iso`, ou `rows` quand seul y accroche). Il découpe tête → nœud le long des directions et compte les cases, mais il ne calcule jamais le nœud le plus proche (`magnetPoint` reste le seul accès).
Conséquences : il n'y a pas de copie de `snap_level`, le cadre de la page est respecté et tout se teste sans navigateur. Un type de grille neuf du cœur demande une ligne dans `latticeOf`.

**DA-3 — Identifiant `trace` dans les profils.**
Contexte : un outil de barre est nommé par son `id` dans les profils enregistrés ; un outil inconnu y est gardé et masqué (`toolbar.ts:99`).
Décision : l'id est `trace`, sans lettre, touche 9.
Conséquences : un profil qui l'ajoute garde l'id. Le renommer plus tard demanderait une lecture tolérante de l'ancien nom. Les profils livrés n'ont rien à changer (D20).

**DA-4 — HUD du Tracé en DOM, hors de Solid.**
Contexte : boutons de 48 px focalisables et étiquette lisible, posés près d'un point de la scène.
Décision : `ui/trace-hud.ts`, sur le patron de `cell-menu.ts`. Il est créé par `board-session.ts` et passé à la fabrique de l'outil, qui le pilote (`show`, `hide`) aux changements de nœud. Il n'est jamais mis à jour à chaque image.
Conséquences : `App.tsx` n'est pas touché, le texte est net et accessible. Les événements du HUD ne passent pas par l'échantillonneur de la scène (comme le menu de case).

## 6. Scénarios d'acceptation

- **S1 — Un L au doigt.** Page à carreaux, aimant allumé, touche 9 (ou Ligne puis « Tracé sur grille » dans la rangée
  « Lignes »). Poser le doigt près d'un nœud : l'anneau violet et la pastille témoin le montrent. Glisser 3 cases à
  droite (l'étiquette dit « 3 cases »), puis 2 cases vers le bas, lever, toucher « Terminer ». Une ligne de 3 sommets
  est posée. Ctrl+Z la retire d'un coup, Ctrl+Y la rend.
- **S2 — Un escalier fermé et rempli.** Fond courant réglé sur une couleur. Glisser en escalier 1 case à droite,
  1 case en bas, trois fois, puis revenir le long du bord jusqu'au premier sommet : le halo vert s'allume. Lever : une
  ligne fermée remplie de la couleur courante est posée, et l'étiquette dit « Aire : N cases · Périmètre : M cases ».
  Les nœuds alignés n'ont pas fait de sommet (un sommet par coin). Le Pot la remplit ensuite d'une autre couleur.
- **S3 — Toucher nœud après nœud, avec reprise.** Toucher quatre nœuds, dont un en diagonale du précédent : un segment
  élastique suit, la diagonale est droite. Lever, déplacer la vue, toucher un cinquième nœud : le tracé continue.
  Toucher « Retirer le dernier point » : le cinquième disparaît. Changer d'outil : la forme est posée ouverte.
- **S4 — Au clavier.** Touche 9 : le curseur-nœud apparaît. Flèches (Maj+→ : 5 cases), Espace pose les sommets,
  Retour arrière en retire un, le curseur revient sur le premier sommet, Entrée : une forme fermée est posée, en une
  étape d'annulation.
- **S5 — Retoucher.** Choisir la forme de S2, double toucher : « Modifier les points ». Toucher le « + » au milieu d'un
  côté de deux cases : un sommet aimanté apparaît au nœud du milieu, en une étape. Sur un côté d'une case, il apparaît
  au milieu brut, sans doublon. Appui long de 500 ms sur un sommet : il est retiré, en une étape. Sur une forme de
  3 sommets, l'appui long ne fait rien.
- **S6 — Isométrique.** Page à grille isométrique. Glisser le long des trois directions (dont la diagonale b1 − b2)
  pour fermer un losange de 2 côtés par 2 : chaque coin est un nœud, et l'étiquette dit « Aire : 8 triangles ·
  Périmètre : 8 cases ».
- **S7 — Double toucher et Échap.** Tracer trois sommets en touchant, puis un double toucher sur le dernier sommet : la
  forme est posée ouverte. Recommencer : un double toucher ailleurs ajoute un sommet et ne termine pas. Échap termine
  ouvert. Une ligne de deux points se pose bien.
- **S8 — Aimant coupé et sans grille.** Couper l'Aimant (bouton ou Alt+G), puis tracer : les sommets sont libres, il
  n'y a pas d'étiquette, et Maj (ou un second doigt tardif) contraint le segment à 15°. Même chose sur une page sans
  grille. Alt tenue sur une grille aimantée donne aussi des sommets libres le temps de l'appui.

Notes d'essai (`scripts/essais/grille-trace-navigateur.mjs`). Le glisser au doigt demande des `touchStart`,
`touchMove` et `touchEnd` envoyés par CDP (`Input.dispatchTouchEvent`), car le geste souris de Playwright ne donne pas
`pointerType: "touch"`. Le document se vérifie par les éléments du cœur (genre, `polygon`, nombre de points, fond) et
par `canUndo`. L'anneau, la pastille témoin, le halo et la place du HUD se **jugent sur capture** (2x, desktop et iPad
820 px), et non par une assertion de pixels : ils vont à la porte visuelle de fin de lot.

## 7. Hors périmètre

- Centimètres (G7), bouton « Mesures », mesure d'une forme existante (C3 complet) : plus tard.
- Toute modification du Rust, du Wasm, du format, des commandes et de la CLI (DA-1 garde un repli écrit).
- Tracé non borné hors du cadre de la page (H-5).
- Poignées de sommets dans l'outil Sélection pour une forme fermée : « Modifier les points » les porte déjà (coffre 0326).
- Liaison des bouts d'un tracé ouvert à des objets.
- Colorier des cases au Pot (C2), repère (C4), règle et compas (C5), symétrie (C7).
- Les fichiers des PR 84, 85 et 86 au-delà des lignes nommées en section 3.
- Captures et essais sur Windows, macOS ou Android : en dehors des essais de la VM (profil).

## 8. Portes immédiates

Aucune.
