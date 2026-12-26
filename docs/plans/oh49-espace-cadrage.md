# Cadrage — oh49-espace (chapitre 6, lot D : M13 solides en relief)

## 1. Demande et gabarit

Poser au doigt puis au clavier sept solides (Cube, Pavé, Prisme, Pyramide, Cylindre, Cône, Sphère) fabriqués par le
code, les tourner pour compter faces, arêtes et sommets, arêtes cachées en pointillés au choix ; chaque solide
s'enregistre, se rouvre à l'identique et s'exporte en PDF. M14 (patrons) : lot suivant, branche `feat/oh49-patrons`,
hors de ce cadrage. Gabarit : **courte** (10 questions au plus ; 10 consommées).

Sources : brief OH49 `~/.cache/tmp/oh49-notes/brief.md` (choix 1 à 5 = décisions de Jérôme) ; étude OH20
`~/.cache/tmp/oh49-annexe/rapport-oh20.txt` (M13 l. 233-244, planche l. 312-343) ; cadrage du lot C
`docs/plans/oh48-nombres-cadrage.md` ; coffre `02_Decisions/0260-roomboard-model3d-rendu-unique-a-la-demande.md`,
`04_Pieges/roomboard-instantane-3d-lu-avant-decodage.md`, journal `2026-11-21-roomboard-usage-c15-3d-clos.md`.
Graphe présent (`~/.cache/graphes/roomboard/graphify-out/graph.json`) ; requête en phrase bruitée, la recherche texte
(`git grep`) a fait le reste. Aucune source du profil absente.

## 2. Décisions

| # | Point | Décision | Source | Réversible ? |
|---|---|---|---|---|
| 1 | Place | Un **outil** `solids` (« Solides ») : entrée `TOOL_TABLE`, une ligne `{ item: tool("solids"), tab: "maths" }` de `CLASS_TOOLS` après `money` ; dans la barre par l'éditeur de profil (catalogue tiré des tables). Pas de deuxième boîte. | choix 1 ; `class-tools.ts:44-51` ; oh48 #1 | oui |
| 2 | Modèle de données | Un solide posé est un **élément `model3d` existant**, format `glb`, dont le fichier est **fabriqué par le code** ; ses réglages (`kind`, `size`, `colored`, `hidden`, `v: 1`) vivent dans `asset.extras.roomboardSolid` du JSON du GLB (champ libre de la norme glTF). Aucun champ, commande ni format neufs : module Wasm inchangé, D15 non déclenché, fichiers d'avant le lot intacts (DA-1). | choix 2, 3 ; `model3d.rs:1-3`, `:22-28`, `:62-71` ; `model3d-import.ts:163` (`glbJsonText`) ; oh48 #3 (le cœur n'offre aucun champ libre sur un élément) | oui tant qu'aucun fichier n'est enregistré ; ensuite, lecture tolérante à garder (H1-2) |
| 3 | Reconnaître un solide | `readSolid(bytes)` lit les extras (absents ou mal formés : relief ordinaire). Un index `solidOf(elementId)` (cache par id de fichier, immuable car adressé par empreinte) est rempli à la pose sans attente, et à la lecture du fichier du relief à l'ouverture ou à la sélection ; le moteur, le panneau et le clavier le lisent sans attendre. | `asset-store.ts:20` (`get` synchrone, lecture du `Blob` asynchrone) ; piège « instantané lu avant décodage » | oui |
| 4 | Pose | Outil choisi : la section « Solides » du panneau montre les sept vignettes (48 px au moins, dessins plats tirés du module des solides) ; **toucher la page pose** le solide choisi centré au doigt ; **Entrée** le pose au centre de la vue (`ctx.viewCenter`). Puis l'outil passe à la **Sélection, le solide choisi** (un doigt le tourne aussitôt, ses boutons sont là). Une étape (`AddModel3d` seul, fichiers rangés avant). Boîte 480 × 480, vue de départ 30° / 20° (défauts du cœur : trois faces visibles). | choix 4, 5 ; oh48 #9, #25 ; `model3d.rs:17-18` ; `model3d-handlers.ts:73` | oui (H1-4, H2-6) |
| 5 | Un doigt | Sélection, appui sur un solide (choisi ou non) : il devient le solide choisi ; un glisser au-delà du seuil **tourne** (séance d'orbite existante ouverte à l'appui, relâché = `SetModel3dView` avec instantané, une étape) ; un simple toucher le choisit seulement. **Déplacer** : poignée « Déplacer » (OG23), montrée aussi sur un solide choisi seul ; dans une sélection de plusieurs éléments, le glisser déplace le tout (inchangé). Relief importé : inchangé (bouton « Tourner »). | brief (piste) ; `model-orbit.ts:1-5` ; `board-session.ts:696-711` ; `handles.ts:47-60` ; `select.ts:571` | oui (H1-3) |
| 6 | Deux doigts | Un pincement dont les **deux appuis commencent dans la boîte du solide choisi seul** change sa taille (aperçu, une étape au relâché, `Transform`) ; tout autre pincement reste le zoom de la page. Les poignées de taille gardent leur rôle. **Renversée en partie le 25/12/2026 (OT57, Jérôme : « Étendre le geste à deux doigts partout »)** : le solide n'a plus à être choisi, les deux doigts le déplacent aussi, et le second peut tomber juste à côté (`ot57-deux-doigts-cadrage.md`). | demande ; `router.ts:270-281` (aujourd'hui tout pincement = zoom) | oui |
| 7 | Clavier | Solide choisi seul, Sélection : **← →** tournent de 15° (`yaw`, retour dans ]−180°, 180°]), **↑ ↓** de 15° (`pitch`, borné à ±85°) ; **Maj+flèches** déplacent de 5 (pas Maj existant) ; **+ / −** taille × 1,25 / ÷ 1,25 (bornes : grand côté 160 à 1 600) ; **0** « Revenir de face » (`yaw` 0, `pitch` 0). Chaque appui : une étape. Sans solide choisi seul : flèches, Maj+flèches, 0 (Gomme) et + − inchangés. | choix 5 ; `keys.ts:290-298` (flèches = déplacer 1/5), `:306` (`"0": "eraser"`), `polygon.ts:77-82` (− + = −) ; `model3d.rs:19` (`PITCH_LIMIT`) | oui (H1-3) |
| 8 | Lettres | **Aucune lettre** pour Solides : D (Losange), 0 (Gomme), S, W (Cadre, PR 155) sont prises, les lettres libres (I, Y, Z) ne disent rien. Accès : onglet « Maths » (Ctrl+Maj+O). M14 : D seulement dans le panneau du solide (`panelKeyDown`), à trancher au lot suivant. | choix 5 ; `keys.ts:303-307`, `:316`, `:324` ; PR 155 (`w: "frame"`) | oui |
| 9 | Arêtes | Arêtes tirées de la forme (polyèdres) et, pour les ronds, cercles de bord plus **contour vu** (deux génératrices du cylindre et du cône, cercle de la sphère, recalculés à chaque vue) ; dessinées par three en traits épais (`LineSegments2` / `LineMaterial` des addons de three, 2 px à l'instantané) : une passe pleine devant, une passe **en pointillés derrière les faces** (test de profondeur inversé) si « Arêtes cachées ». Couleur navy `#182946`. **OT89, 26/12/2026** : largeur en proportion de la boîte (4 px pour 480, 3 px pour les cachées), plus en px de l'image. | brief (piste) ; charte (navy) ; `model-view-three.ts:1-5` (seul fichier qui importe three) | oui |
| 10 | Boutons du solide | Section « Solide » du panneau d'options (à la place de « Modèle 3D » pour un solide) : ligne de comptage, « **Arêtes cachées** » (interrupteur, allumé à la pose), « **Couleur des faces** » (interrupteur : éteint = toutes les faces violet 100 `#EDE8FD` ; allumé = chaque face sa couleur, pour compter), « **Revenir de face** ». Interrupteur = nouveau fichier du solide, écrit par `runAll([Delete, AddModel3d, Restack])` : une étape, même place, même ordre, même vue (H1-5). Boutons de 48 px, icônes Lucide trait 1,5. **OT89, 26/12/2026** : éteint = violet clair `#8B6FEF`, plus `#EDE8FD`. | planche OH20 l. 312-343 ; `api.ts:115`, `:126` ; `tool.ts:23-25` (`runAll`) ; `Model3dBar.tsx` (patron `LabelButton look="toggle"`) | oui |
| 11 | Comptage | Polyèdres seulement : Cube et Pavé « 6 faces · 12 arêtes · 8 sommets », Prisme (à base triangulaire) « 5 faces · 9 arêtes · 6 sommets », Pyramide (à base carrée) « 5 faces · 8 arêtes · 5 sommets ». Cylindre, Cône, Sphère : aucune ligne chiffrée. | brief (piste, cycle 3) ; OH20 M13 « Pour qui : cycle 3, collège » ; relation d'Euler F − A + S = 2 vérifiée pour les quatre | oui (H1-7) |
| 12 | Export PDF | Le PDF prend l'**instantané** du solide, comme pour un relief importé (`paintModel3d`), mais à **2 048 px** sur le grand côté (relief importé : 1 024 inchangé) ; arêtes de 2 px dans l'image, nettes à 2x. Pas de traits dessinés à part dans le PDF (H1-1). **OT89, 26/12/2026** : 2 048 px ombre comprise, arêtes en proportion de la boîte. | `canvas2d.ts:262-271` ; `model-view.ts:49-57` ; `board-session.ts:701` ; brief (« sinon image 2x au moins ») | oui |
| 13 | three à la demande | Pose et rotation chargent three (`createModelViewLoader`) ; un fichier rouvert montre les instantanés **sans** charger three (comme S4 de C15) ; le paquet de départ n'importe ni three ni le module d'affichage. Sans WebGL : la pose ne fait rien et dit « Ce poste ne peut pas afficher les solides » ; rouvert, le solide garde son image. | choix 2 ; `main.ts:231` ; `c15-3d-navigateur.mjs:20`, `:201`, `:209` | oui (H2-5) |
| 14 | Vocabulaire | À l'écran pour un solide : jamais « Modèle 3D », « 3D », « objet », « rendu » ; nom du fichier fabriqué = nom du solide (« Cube.glb ») ; titre de section « Solide » ; messages propres aux solides. Rien ajouté à `vocabulaire-dette.json`. | brief (règles) ; `vocabulaire-interdit.json` ; `OptionsPanel.tsx:106`, `canvas2d.ts:258`, `model3d-import.ts:45` | oui |
| 15 | Aide `?` | Lignes de `MATHS_GESTURES` : Solides (Outils de classe, Maths ; Entrée), Tourner (un doigt ; ← → ↑ ↓), Déplacer (poignée Déplacer ; Maj+flèches), Agrandir (deux doigts, poignées ; + −), Revenir de face (bouton ; 0), Arêtes cachées et Couleur des faces (boutons ; Tab puis Entrée). Mêmes lignes dans la PR. | brief (règles) ; `shortcuts.ts:176` ; oh48 #38 | oui |
| 16 | CLI et cœur | Rien dans `crates/` ; marge Wasm inchangée attendue (relevée). CLI : aucune commande, aucun format, aucun champ neufs (D15 non déclenché) ; un test de la CLI exporte en PDF un document fait d'un solide (fichier fabriqué par le module pur, instantané de test) ; `cli-essai.mjs` à garder vert. | choix 3, 4 ; profil § CLI ; oh48 l. 150-152 | oui |

## 3. Carte d'impact

Rubriques déduites (le profil n'a pas de ligne « Surfaces d'impact ») : moteur et gestes, interface, affichage et
persistance, CLI, tests et essais. Gabarit `courte` : endroits touchés seulement.

### Moteur et gestes
| Endroit | Touché ? | Pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/engine/engine.ts:2085-2105`, `:2180-2192` | oui | touches du solide choisi (flèches, Maj+flèches, + −, 0) avant `nudgeKey` et `toolKey` ; outil `solids` (Entrée) | V |
| `apps/web/src/engine/tools/select.ts:571` | oui | poignée « Déplacer » aussi sur un solide choisi seul ; appui sur un solide = orbite | V |
| `apps/web/src/engine/input/router.ts:270-281` | oui | pincement commencé dans la boîte du solide choisi = taille | V |
| `apps/web/src/engine/tools/model-orbit.ts` | non (réutilisé) | séance d'orbite, une étape au relâché | V |
| `apps/web/src/engine/maths/solids.ts`, `engine/maths/glb.ts` | oui (nouveaux) | module pur des solides ; écrivain GLB sorti des fixtures | S |
| `apps/web/src/engine/tools/solids.ts` | oui (nouveau) | outil de pose (toucher, Entrée, puis Sélection) | S |

### Interface
| Endroit | Touché ? | Pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/class-tools.ts:51`, `apps/web/src/toolbar.ts` (`TOOL_TABLE`) | oui | ligne `solids` onglet Maths ; entrée d'outil | V |
| `apps/web/src/ui/OptionsPanel.tsx:69`, `:106`, `:825` ; `ui/tool-options.ts` | oui | section « Solides » (vignettes) de l'outil ; section « Solide » à la place de « Modèle 3D » pour un solide | V |
| `apps/web/src/ui/SolidBar.tsx` | oui (nouveau) | comptage, trois boutons (patron `Model3dBar.tsx`) | S |
| `apps/web/src/ui/shortcuts.ts:176` | oui | lignes de l'Aide, groupe Maths | V |

### Affichage, persistance, export
| Endroit | Touché ? | Pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/platform/model-view-three.ts:271` | oui | GLB solide : faces colorées, arêtes pleines et pointillées, contours des ronds | V |
| `apps/web/src/platform/model-view.ts:49-57` | oui | long côté de l'instantané en paramètre (2 048 pour un solide) | V |
| `apps/web/src/platform/model3d-handlers.ts:73` | oui | pose partagée (fichier rangé, instantané, `AddModel3d`) sortie d'`insertModel` | V |
| `apps/web/src/app/board-session.ts:696-711` | oui | instantané 2 048 et index `solidOf` ; écriture de la vue inchangée | V |
| `apps/web/src/engine/render/canvas2d.ts:262`, `apps/web/src/app/pdf-export.ts` | non | l'instantané suffit, déjà exporté | V |
| `crates/roomboard-core/src/model3d.rs` | non | aucun champ neuf (DA-1) | V |

### CLI, tests et essais
| Endroit | Touché ? | Pourquoi | V/S |
|---|---|---|---|
| `apps/cli/src/export.test.ts` (ou `pdf.test.ts`) | oui | document d'un solide → PDF lisible | S |
| `apps/web/src/platform/model3d-fixtures.ts:5` | oui | importe `glb()` du module partagé | V |
| `scripts/essais/solides-navigateur.mjs`, `docs/design/captures/espace/` | oui (nouveaux) | essai au doigt puis au clavier, captures 2x bureau et iPad 820 px | S |
| `scripts/essais/c15-3d-navigateur.mjs`, `model-view-three.test.ts`, `model-orbit.test.ts`, `engine.test.ts:856-861` | non | à garder verts (relief importé, flèches sans solide) | V |

**Effets de bord sur l'existant**
- Flèches, Maj+flèches, + −, 0 changent de sens quand un **solide** est choisi seul : couvert par `engine.test.ts` (cas neufs) et `engine.test.ts:856-861` (inchangé sans solide).
- Appui d'un doigt sur un solide = rotation au lieu de déplacer : `select.test.ts` (neuf : relief importé se déplace encore).
- Pincement commencé sur un solide choisi = taille au lieu du zoom : `router.test.ts` (neuf : pincement ailleurs = zoom).
- Poignée « Déplacer » montrée hors de « Copier en glissant » pour un solide : `select.test.ts`, `overlay.test.ts`.
- `snapshotSize` prend un long côté : `model-view.test.ts` (1 024 inchangé par défaut).
- `insertModel` passe par la pose partagée : `model3d-handlers.test.ts` inchangé, vert.

**Chantiers en cours**
- PR 155 (OI68 Cadres, brouillon) : `class-tools.ts`, `toolbar.ts`, `keys.ts` (prend **W**), `engine.ts`, `select.ts`, `canvas2d.ts`, `pdf-export.ts`, `OptionsPanel.tsx`, `tool-options.ts`, `shortcuts.ts`, `model3d.rs`, `App.tsx`, `main.ts`.
- PR 154 (OI77 reconnaître le texte) : `keys.ts` (Alt+Maj+L), `toolbar.ts`, `shortcuts.ts`, `App.tsx`, `main.ts`.
- PR 133 (OH46 formule, brouillon, n'y touche pas) : `class-tools.ts`, `toolbar.ts`, `engine.ts`, `select.ts`, `shortcuts.ts`, `App.tsx`, `main.ts`, `apps/cli/src/main.ts`.
- Worktrees de la VM : `oh49-clone` (main, lecture), `oh49-espace` (ce chantier). Aucun autre donné par l'orchestrateur.

**Termes cherchés**
- `graphify query "model3d orbit snapshot insertModel" --budget 800 --graph ~/.cache/graphes/roomboard/graphify-out/graph.json`
- `git grep -n -i "model3d\|snapshot"` sur `apps/web/src/app/pdf-*.ts` ; `git grep -l -i model3d -- apps/web/src crates`
- `grep -n "TOOL_KEYS\|INSTRUMENT_OPEN_KEYS\|CALCULATOR_KEY\|polygonSidesKey\|nudgeKey\|rotateKey" apps/web/src/engine/input/keys.ts apps/web/src/engine/engine.ts`
- `grep -n "\"+\"\|\"-\"\|\"−\"\|\"=\"" keys.ts polygon.ts` ; `git grep "hitMoveHandle\|moveHandlePoint"` ; `git grep -i "pinch\|pincement" -- apps/web/src/engine`
- `grep -n "type: \"(Restack|Delete|Set…Asset…)\"" apps/web/src/core/api.ts` ; `grep "Set…Model3d…\|Asset" crates/roomboard-core/src/commands.rs`
- `grep -n "MATHS_GESTURES" ui/shortcuts.ts` ; `grep -n -i "model3d" ui/OptionsPanel.tsx` ; `grep -i three scripts/essais/c15-3d-navigateur.mjs`
- `gh pr list`, `gh pr view <155|154|133> --json files`, `gh pr diff 155|154` (keys.ts, model3d.rs)
- coffre : `chercher.js "solides relief roomboard model3d" 8`

**Modules à réutiliser ou à étendre**

| Besoin du chantier | Module existant | Interface appelée ou étendue | Décision |
|---|---|---|---|
| Écrire un GLB | `apps/web/src/platform/model3d-fixtures.ts:5` (`glb`, tests seulement) | déplacé en `engine/maths/glb.ts` : `export function glb(json: object, bin?: Uint8Array): Uint8Array` ; les fixtures l'importent | étendre (sinon duplication nette) |
| Lire les réglages d'un GLB | `apps/web/src/platform/model3d-import.ts:163` | `glbJsonText(bytes): string \| null` | réutiliser |
| Solides : forme, arêtes, comptes, fichier | aucun (termes : `solid`, `cube`, `prism`, `edges`, `EdgesGeometry` : rien) | `engine/maths/solids.ts` : `type SolidKind = "cube"\|"cuboid"\|"prism"\|"pyramid"\|"cylinder"\|"cone"\|"sphere"` ; `interface SolidSpec { v: 1; kind: SolidKind; size: readonly [number, number, number]; colored: boolean; hidden: boolean }` ; `SOLID_LABELS: Record<SolidKind, string>` ; `defaultSolid(kind): SolidSpec` ; `countLine(kind): string \| null` ; `solidMesh(s): { positions: Float32Array; indices: Uint16Array; faceColors: Float32Array; edges: Float32Array }` ; `solidSilhouette(s, cam: ModelCamera): Float32Array` ; `solidGlb(s): Uint8Array` ; `readSolid(bytes: Uint8Array): SolidSpec \| null` ; `solidOutline(kind): { lines: [number, number, number, number][]; dashed: [number, number, number, number][] }` (vignettes) | nouveau module (pur, sans DOM : la CLI l'importe) |
| Poser un relief (fichier, instantané, `AddModel3d`) | `apps/web/src/platform/model3d-handlers.ts:73` (`insertModel`) | sortie en `poseModel3d(deps, { main: Blob; name: string; format: "glb"; at: Pt; box: { w: number; h: number }; longSide?: number }): Promise<string \| null>` (id posé) ; `insertModel` l'appelle | étendre |
| Remplacer le fichier d'un solide (interrupteurs) | `Engine.runAll` (`tool.ts:23-25`), `Restack` (`api.ts:115`), `Delete` (`:126`) | `runAll([{ type: "Delete" }, { type: "AddModel3d", … même matrice, yaw, pitch }, { type: "Restack", ids, to }])` | réutiliser |
| Tourner au doigt et écrire la vue | `engine/tools/model-orbit.ts` (`createModelOrbit`), `board-session.ts:696` (`commitView`) | séance ouverte à l'appui d'un solide ; `commitView(id, v)` | réutiliser |
| Instantané plus grand | `apps/web/src/platform/model-view.ts:53` | `snapshotSize(w, h, longSide = SNAPSHOT_LONG_SIDE)` ; `SOLID_SNAPSHOT_LONG_SIDE = 2048` | étendre |
| Arêtes et couleurs dans three | `apps/web/src/platform/model-view-three.ts:271` | `load()` : un GLB lu par `readSolid` reçoit faces colorées (`faceColors`), `LineSegments2` pleins et pointillés, contour recalculé dans `draw`/`snapshot` | étendre |
| Déplacer un solide | `engine/tools/handles.ts:53-60`, `select.ts:571` | condition `dragCopy \|\| soloSolid` | étendre |
| Taille à deux doigts | `engine/input/router.ts:270-281` | rôle « pinch » : si `onSolid(a) && onSolid(b)`, l'échelle va au solide | étendre |
| − et + | `engine/tools/polygon.ts:77-82` | `polygonSidesKey(e): 1 \| -1 \| null` | réutiliser |
| Pose au centre, choisir après pose | `ctx.viewCenter`, `ctx.selectPosed(ids)` (oh48 #9) | appelés par l'outil `solids` | réutiliser |
| Boutons, touches du panneau | `ui/Model3dBar.tsx`, `IconButton.LabelButton`, `panel-keys.panelKeyDown` | `SolidBar(props: { spec: SolidSpec; controls: { toggleHidden(): void; toggleColored(): void; front(): void } })` | réutiliser (patron) ; `SolidBar` nouveau composant fin |
| Registre et Aide | `class-tools.ts:24`, `shortcuts.ts:176` | une ligne `CLASS_TOOLS`, lignes `MATHS_GESTURES` | réutiliser |

Constats d'architecture ouverts des zones touchées : `scripts/essais/gestes.mjs:1` (gestes au doigt recopiés,
`docs/architecture-constats.md` l. 56) — l'essai neuf importe les gestes de `gestes.mjs`/`commun.mjs`, il n'en recopie
pas. Aucun constat ouvert sur le relief ni sur `engine/maths`.

## 4. Hypothèses à revoir

Niveau 1 (difficiles à défaire ou visibles des utilisateurs)
- **H1-1** PDF : image de 2 048 px avec arêtes de 2 px, pas de traits dessinés à part (le brief les préférait) ; reprise
  possible plus tard en peignant `solidOutline` projeté dans `paintModel3d`.
- **H1-2** Réglages dans les extras du GLB (DA-1) : une fois des fichiers enregistrés, tout changement garde la lecture
  de `v: 1` ; un GLB étranger porteur de `roomboardSolid` serait pris pour un solide.
- **H1-3** Flèches, + −, 0 et un doigt changent de sens **seulement** sur un solide choisi seul ; 0 n'y choisit plus la
  Gomme ; le relief importé garde « Tourner ».
- **H1-4** Pose par toucher sur la page après le choix d'une vignette, pas de glisser depuis la vignette.
- **H1-5** « Arêtes cachées » et « Couleur des faces » remplacent l'élément (nouvel id) : un solide dans un groupe en sort,
  un lien posé dessus se perd.
- **H1-6** La vue tourne autour du solide (`yaw` libre, `pitch` borné à ±85°) : on ne le retourne pas tête en bas.
- **H1-7** Aucun comptage pour Cylindre, Cône, Sphère ; programme cycle 3 (Éduscol) cité de mémoire, non relu en ligne.

Niveau 2
- **H2-1** « Couleur des faces » est un interrupteur (une couleur / une couleur par face) ; teintes `OPEN_COLOR` 200.
- **H2-2** Taille : × 1,25 par appui, grand côté de 160 à 1 600.
- **H2-3** Proportions : cube 1 ; pavé 1,6 × 1 × 0,8 ; prisme droit à base triangle équilatéral, hauteur 1,4 ;
  pyramide à base carrée, hauteur 1,2 ; cylindre et cône rayon 0,5, hauteur 1,2 ; sphère rayon 0,6. Ronds : 64 côtés.
- **H2-4** Bouton « Déplier » absent en M13 (arrive avec M14).
- **H2-5** Sans WebGL : pas de pose, avis ; rouvert : l'image reste, rotation refusée avec avis.
- **H2-6** Après la pose, l'outil passe à la Sélection, le solide choisi.
- **H2-7** Vignettes : dessins plats au trait (navy) tirés de `solidOutline`, pas d'images de three.

## 5. Décisions d'architecture

**DA-1 · Un solide est un relief dont le fichier porte ses réglages.**
Contexte : le cœur n'offre aucun champ libre sur un élément (oh48 #3) ; un solide doit se rouvrir réglable.
Décision : élément `model3d` existant, GLB fabriqué par `solidGlb`, réglages dans `asset.extras.roomboardSolid`.
Conséquences : zéro octet de Wasm, zéro champ de CLI ; enregistrement, rotation, instantané, PDF déjà là ; changer un
réglage = remplacer le fichier (une étape) ; un champ du cœur reste possible plus tard sans casser ces fichiers.

## 6. Scénarios d'acceptation

- **S1 · Poser au doigt.** Outils de classe, onglet Maths, Solides ; toucher la vignette Cube, toucher la page : un cube
  apparaît, arêtes cachées en pointillés, panneau « 6 faces · 12 arêtes · 8 sommets » ; Ctrl+Z l'enlève en une fois.
  Avant ce geste, aucun morceau `three-` chargé au démarrage.
- **S2 · Tourner, agrandir, déplacer au doigt.** Un doigt glisse sur le cube : il tourne, relâché, Ctrl+Z rend la vue
  d'avant en une fois ; deux doigts posés sur lui s'écartent : il grandit (une étape) ; deux doigts hors de lui : la page
  zoome ; la poignée « Déplacer » le déplace. Un relief importé se déplace toujours d'un doigt.
- **S3 · Clavier.** Solides choisi par Tab dans l'onglet Maths, Pyramide, Entrée : pyramide au centre, choisie,
  « 5 faces · 8 arêtes · 5 sommets » ; → deux fois : `yaw` +30° ; ↑ : `pitch` −15° ; + : plus grande ; 0 : de face ;
  Maj+→ : déplacée de 5 ; chaque appui une étape. Sans solide choisi : 0 choisit la Gomme, → déplace la sélection.
- **S4 · Boutons.** « Arêtes cachées » éteint : plus de pointillés ; « Couleur des faces » : chaque face sa couleur ;
  « Revenir de face » ; chacun une étape, le solide garde sa place, son ordre et sa vue ; Cylindre : contour et
  cercles, aucune ligne chiffrée.
- **S5 · Enregistrer, rouvrir, exporter.** Les sept solides posés, réglages variés, enregistrer, rouvrir : mêmes
  images, mêmes réglages au panneau, three non chargé avant la première rotation ; export PDF : sept solides nets
  (instantané 2 048) ; un fichier d'avant le lot avec un relief importé s'ouvre et tourne comme avant ; la CLI exporte
  un document d'un solide en PDF lisible.

Découpage recommandé (plan) : **T1** module pur `solids.ts` + `glb.ts` (tests vitest, test CLI) ; **T2** affichage et
pose (`model-view-three`, `snapshotSize`, `poseModel3d`, index `solidOf`, interrupteurs par `runAll`) ; **T3** outil
Solides et panneau (`TOOL_TABLE`, `CLASS_TOOLS`, vignettes, `SolidBar`, vocabulaire, Aide) ; **T4** gestes et clavier
sur un solide (sélection, poignée, routeur, touches) ; **T5** preuves (essai navigateur, captures, `verifier.sh`).
T1 avant T2 ; T3 et T4 après T2, en parallèle (ils partagent `engine.ts` : T4 seul l'écrit, T3 passe par l'outil).

## 7. Hors périmètre

M14 (patrons, « Déplier », D, impression à l'échelle : branche `feat/oh49-patrons`) ; cône tronqué, demi-sphère ;
traits dessinés à part dans le PDF (H1-1) ; glisser depuis une vignette (H1-4) ; diagramme, traceur (lot E), formule
(PR 133), restes du lot C, barres flottantes (OI61), cadres (OI68), reconnaissance de texte (OI77), HTML (OI69),
exercices corrigés ; tout changement du relief importé (glb, obj, stl, « Tourner »).

## 8. Portes immédiates

Aucune.
