# Plan — oh49-espace (M13, solides en relief)

> Exécution : étage 3 de nouvelle-feature — l'orchestrateur lit la table, une tâche = sa section.

**Spec :** `docs/plans/oh49-espace-cadrage.md` (décisions arrêtées, #1 à #16, DA-1, S1 à S5). Gabarit : **courte**, 5 tâches, 1 lot.
**Budget :** T1 25 min → T2 50 min → T3 ‖ T4 40 min → T5 (dans l'heure et quart de fin : essai e2e et relecture).
**Sections courtes (demande de l'orchestrateur) :** interfaces exactes, tests nommés, pièges ; pas de corps de fonction.

| id | titre | dépend de | fichiers touchés | worktree | subagent | modèle | preuve | scénario | section |
|----|-------|-----------|------------------|----------|----------|--------|--------|----------|---------|
| T1 | Module pur des solides, écrivain GLB, test CLI | — | apps/web/src/engine/maths/solids.ts, apps/web/src/engine/maths/solids.test.ts, apps/web/src/engine/maths/glb.ts, apps/web/src/engine/maths/glb.test.ts, apps/web/src/platform/model3d-fixtures.ts, apps/cli/src/export.test.ts | isolé | implementeur-tdd | sonnet | vitest `solids.test.ts` + `glb.test.ts` ≥ 12 tests, `export.test.ts` ≥ 1 test `OH49 M13` ; tsc 0 erreur | S5 | #tache-t1 |
| T2 | Affichage three, pose, index `solidOf`, interrupteurs, branchement moteur | T1 | apps/web/src/platform/model-view-three.ts, apps/web/src/platform/model-view-three.test.ts, apps/web/src/platform/model-view.ts, apps/web/src/platform/model-view.test.ts, apps/web/src/platform/model3d-handlers.ts, apps/web/src/platform/model3d-handlers.test.ts, apps/web/src/app/board-session.ts, apps/web/src/app/board-session.test.ts, apps/web/src/engine/engine.ts, apps/web/src/engine/engine.test.ts, apps/web/src/engine/tools/tool.ts, apps/web/src/engine/input/gesture.ts | isolé | concepteur-critique | opus | vitest 5 fichiers ≥ 1 test `OH49` chacun ; `model3d-handlers.test.ts`, `model-view-three.test.ts`, `model-orbit.test.ts` verts ; tsc 0 erreur | S1, S4, S5 | #tache-t2 |
| T3 | Outil Solides, vignettes, SolidBar, vocabulaire, Aide | T2 | apps/web/src/engine/tools/solids.ts, apps/web/src/engine/tools/solids.test.ts, apps/web/src/app/board-session.ts, apps/web/src/toolbar.ts, apps/web/src/class-tools.ts, apps/web/src/class-tools.test.ts, apps/web/src/ui/icons.ts, apps/web/src/ui/tool-options.ts, apps/web/src/ui/OptionsPanel.tsx, apps/web/src/ui/SolidBar.tsx, apps/web/src/ui/SolidBar.test.tsx, apps/web/src/ui/App.tsx, apps/web/src/ui/shortcuts.ts, apps/web/src/ui/shortcuts.test.ts | isolé | implementeur-tdd | sonnet | vitest `solids.test.ts` (outil), `SolidBar.test.tsx`, `class-tools.test.ts`, `shortcuts.test.ts`, `vocabulaire.test.ts` verts, ≥ 1 test `OH49` par fichier neuf ; tsc 0 erreur | S1, S3, S4 | #tache-t3 |
| T4 | Gestes et clavier sur un solide choisi | T2 | apps/web/src/engine/engine.ts, apps/web/src/engine/engine.test.ts, apps/web/src/engine/tools/select.ts, apps/web/src/engine/tools/select.test.ts, apps/web/src/engine/tools/handles.ts, apps/web/src/engine/tools/handles.test.ts, apps/web/src/engine/input/router.ts, apps/web/src/engine/input/router.test.ts, apps/web/src/engine/render/overlay.ts, apps/web/src/engine/render/overlay.test.ts | isolé | concepteur-critique | opus | vitest `engine.test.ts`, `select.test.ts`, `router.test.ts`, `overlay.test.ts`, `model-orbit.test.ts`, `zone-s6-banc.test.ts` verts, ≥ 1 test `OH49` dans les quatre premiers ; tsc 0 erreur | S2, S3 | #tache-t4 |
| T5 | Essai navigateur au doigt puis au clavier, captures 2x | T3, T4 | scripts/essais/solides-navigateur.mjs, scripts/verifier.sh, scripts/tests/verifier-e2e.test.sh, docs/design/captures/espace/ | isolé | implementeur-tdd | sonnet | `node scripts/essais/solides-navigateur.mjs --captures docs/design/captures/espace` code 0, ligne `Solides : OK` ; `bash scripts/tests/verifier-e2e.test.sh` code 0 ; ≥ 6 PNG | S1, S2, S3, S4, S5 | #tache-t5 |

T3 et T4 ne se recoupent pas : T2 pose tout le branchement de `engine.ts`, `tool.ts` et `gesture.ts` ; T3 ne touche plus
`engine.ts`, T4 ne touche ni `board-session.ts` ni l'interface.

---

## Global Constraints (recopiées dans chaque section)

- GC1 Aucun changement dans `crates/` ; aucun champ, commande ni format neufs dans le cœur ou la CLI (DA-1, D15 non déclenché).
- GC2 Relief importé (glb, obj, stl, « Tourner », « Vue initiale ») : comportement inchangé.
- GC3 Vocabulaire : à l'écran pour un solide, jamais « Modèle 3D », « 3D », « objet », « rendu », « caméra », « géométrie », « pixel » ; rien ajouté à `apps/web/vocabulaire-dette.json`.
- GC4 Chaque pose, rotation finie, changement de taille, interrupteur : **une** étape d'annulation.
- GC5 three reste chargé à la demande : seul `platform/model-view-three.ts` importe `three` et ses addons.
- GC6 Cibles tactiles ≥ 48 px ; icônes Lucide trait 1,5 ; navy `#182946`, violet 100 `#EDE8FD`.
- GC7 Commandes depuis `/home/adminjd/.cache/tmp/oh49-espace` ; `git add` fichier par fichier, jamais `-A` ni `.`, pas de `commit -a`.
- GC8 Preuve vitest : `cd /home/adminjd/.cache/tmp/oh49-espace/apps/web && npx vitest run <fichiers> 2>&1 | tail -25` ; motif d'échec `FAIL `, code non nul. tsc : `cd /home/adminjd/.cache/tmp/oh49-espace/apps/web && npx tsc --noEmit -p . 2>&1 | tail -20` (aucune ligne `error TS`).
- GC9 Rapport en français, avec la ligne `Réutilisation : appelé <module>` ou `Réutilisation : écart — <pourquoi>` pour chaque module listé dans « Réutilise ».

---

<a id="tache-t1"></a>
### Tâche T1 — Module pur des solides, écrivain GLB, test CLI

**Objectif.** Tout ce qui se calcule sans DOM : forme, arêtes, contour, comptes, fichier GLB porteur des réglages, lecture.
Cadrage #2, #3, #9, #11, H2-3.

**Fichiers.** Neufs : `apps/web/src/engine/maths/solids.ts`, `solids.test.ts`, `glb.ts`, `glb.test.ts`.
Modifiés : `apps/web/src/platform/model3d-fixtures.ts` (importe `glb` de `engine/maths/glb`, ne le redéfinit plus),
`apps/cli/src/export.test.ts` (un test).

**Interfaces.**
- Produit (`glb.ts`) : `export function glb(json: object, bin?: Uint8Array): Uint8Array` — corps déplacé tel quel de `model3d-fixtures.ts:5`.
- Produit (`solids.ts`) :
  - `export type SolidKind = "cube" | "cuboid" | "prism" | "pyramid" | "cylinder" | "cone" | "sphere"`
  - `export const SOLID_KINDS: readonly SolidKind[]` (ordre ci-dessus)
  - `export interface SolidSpec { readonly v: 1; readonly kind: SolidKind; readonly size: readonly [number, number, number]; readonly colored: boolean; readonly hidden: boolean }`
  - `export const SOLID_LABELS: Readonly<Record<SolidKind, string>>` (« Cube », « Pavé », « Prisme », « Pyramide », « Cylindre », « Cône », « Sphère »)
  - `export const SOLID_BOX = { w: 480, h: 480 } as const` ; `export const SOLID_SNAPSHOT_LONG_SIDE = 2048` ; `export const SOLID_EDGE = "#182946"` ; `export const SOLID_FACE = "#EDE8FD"`
  - `export const SOLID_NO_WEBGL = "Ce poste ne peut pas afficher les solides"`
  - `export function defaultSolid(kind: SolidKind): SolidSpec` (`colored: false`, `hidden: true`, tailles H2-3)
  - `export function countLine(kind: SolidKind): string | null`
  - `export function solidMesh(s: SolidSpec): { positions: Float32Array; indices: Uint16Array; faceColors: Float32Array; edges: Float32Array }`
  - `export function solidSilhouette(s: SolidSpec, cam: ModelCamera): Float32Array` (`ModelCamera` de `engine/render/model-frames`)
  - `export function solidGlb(s: SolidSpec): Uint8Array`
  - `export function readSolid(bytes: Uint8Array): SolidSpec | null`
  - `export function solidOutline(kind: SolidKind): { lines: [number, number, number, number][]; dashed: [number, number, number, number][] }` (vignette, carré 0..1)
- Réutilise : `apps/web/src/platform/model3d-fixtures.ts:5` — `glb(json, bin)` (déplacé, étendu).
- Réutilise : `apps/web/src/platform/model3d-import.ts:163` — `glbJsonText(bytes): string | null` (dans `readSolid`). Piège : `engine/maths` ne doit pas tirer du DOM ; si l'import de `platform/model3d-import` en tire, extraire `glbJsonText` dans `glb.ts` et le réexporter depuis `model3d-import.ts` (écart à écrire au rapport).

**Tests (rouges d'abord), `solids.test.ts` et `glb.test.ts`, noms préfixés `OH49` :**
1. `glb` : en-tête `glTF`, version 2, longueur totale multiple de 4 ; `glbJsonText(glb({a:1}))` rend `{"a":1}` (espaces en fin tolérés).
2. Comptes : `countLine("cube")` = `"6 faces · 12 arêtes · 8 sommets"`, `cuboid` idem, `prism` = `"5 faces · 9 arêtes · 6 sommets"`, `pyramid` = `"5 faces · 8 arêtes · 5 sommets"` ; `cylinder`, `cone`, `sphere` → `null` (#11).
3. Euler sur `solidMesh` des quatre polyèdres : arêtes = `edges.length / 6`, sommets distincts, F − A + S = 2.
4. `solidMesh(sphere)` : 64 côtés (H2-3), `indices` < 65 536 sommets.
5. Aller-retour : pour les sept sortes, `readSolid(solidGlb(s))` égal à `s` (deux réglages variés).
6. Lecture tolérante : GLB sans `extras`, `v: 2`, `kind` inconnu, `size` négatif, octets tronqués → `null`.
7. `solidGlb` : le JSON du GLB a `asset.extras.roomboardSolid`, un maillage, un attribut `COLOR_0` ; three n'est pas importé (`expect(src).not.toMatch(/from "three/)`).
8. `solidSilhouette(cylinder, {yaw: 0, pitch: 0})` : deux génératrices (12 nombres) ; `sphere` : un cercle ; `cube` : tableau vide.
9. `solidOutline` : les sept sortes ont au moins une ligne ; `cube.dashed` non vide (arêtes cachées de la vignette).
- `model3d-handlers.test.ts`, `model3d-import.test.ts`, `model-view-three.test.ts` restent verts (fixtures).

**Test CLI (`apps/cli/src/export.test.ts`, patron « OH48 M11 » l. 112) :** `it("OH49 M13 — document d'un cube : enregistré, relu, PDF lisible (1 page)")` : asset GLB = `solidGlb(defaultSolid("cube"))`, instantané PNG de test, `AddModel3d` boîte 480 × 480 ; `r.same` vrai, `pdf.pages` = 1, code 0.
Prérequis : modules Wasm dans `apps/web/src/wasm/` et `wasm-formats/` ; absents dans un worktree neuf, les construire par les lignes 40-69 de `scripts/verifier.sh` (sous la règle de charge du profil).

**Preuve.**
- `cd /home/adminjd/.cache/tmp/oh49-espace/apps/web && npx vitest run src/engine/maths/solids.test.ts src/engine/maths/glb.test.ts src/platform/model3d-handlers.test.ts src/platform/model3d-import.test.ts 2>&1 | tail -25` → `Tests  N passed`, N ≥ 12, aucun `FAIL `.
- `cd /home/adminjd/.cache/tmp/oh49-espace/apps/cli && npx vitest run src/export.test.ts -t "OH49" 2>&1 | tail -15` → `1 passed`.
- tsc (GC8).

**Contraintes.** GC1, GC3 (libellés), GC5 (aucun import de three ici : la CLI importe ce module), GC7, GC8, GC9.
**Interdits.** Toucher `crates/`, la CLI hors du test, `model-view-three.ts`.
**Terminé.** Les deux commandes vertes, tsc propre, commit `feat(oh49): pure solids module and shared GLB writer`.

**Étapes.** (1) test 1 rouge → déplacer `glb` dans `glb.ts`, fixtures l'importent → vert. (2) tests 2-4 rouges → `defaultSolid`, `solidMesh`, `countLine`. (3) tests 5-7 → `solidGlb` (positions, indices, `COLOR_0` par face, `extras`), `readSolid`. (4) tests 8-9 → `solidSilhouette`, `solidOutline`. (5) test CLI. (6) tsc, commit.

---

<a id="tache-t2"></a>
### Tâche T2 — Affichage three, pose, index `solidOf`, interrupteurs, branchement moteur

**Objectif.** Un GLB solide s'affiche avec ses faces, ses arêtes pleines et pointillées et son contour ; il se pose en une
étape ; un index synchrone dit si un élément est un solide ; les interrupteurs remplacent le fichier en une étape ; le
moteur reçoit les crochets dont T3 et T4 ont besoin. Cadrage #3, #4, #9, #10, #12, #13 ; DA-1.

**Fichiers.** `platform/model-view-three.ts` (+test), `platform/model-view.ts` (+test), `platform/model3d-handlers.ts` (+test),
`app/board-session.ts` (+test), `engine/engine.ts` (+test), `engine/tools/tool.ts`, `engine/input/gesture.ts`.

**Interfaces.**
- Consomme (T1) : `SolidSpec`, `SolidKind`, `readSolid`, `solidMesh`, `solidSilhouette`, `solidGlb`, `defaultSolid`, `SOLID_LABELS`, `SOLID_BOX`, `SOLID_SNAPSHOT_LONG_SIDE`, `SOLID_EDGE`, `SOLID_FACE`, `SOLID_NO_WEBGL`.
- Réutilise : `platform/model-view.ts:53` — étendu en `snapshotSize(w: number, h: number, longSide = SNAPSHOT_LONG_SIDE): PixelSize`.
- Réutilise : `platform/model3d-handlers.ts:73` — `insertModel` appelle la pose extraite `export async function poseModel3d(deps: Model3dDeps, target: ImportTarget, p: { main: Blob; name: string; format: "glb"; at: Pt; box: { w: number; h: number }; longSide?: number }): Promise<string | null>` (id posé ; `null` si refus, onglet fermé ou sans WebGL).
- Réutilise : `platform/model-view-three.ts:271` — `load()` : si `readSolid(bytes)` ≠ null, faces `faceColors` (ou `SOLID_FACE` si `colored` faux), `LineSegments2`/`LineMaterial` (`three/examples/jsm/lines/…`), passe pleine `depthFunc` normal, passe pointillée `depthFunc: GreaterDepth` si `hidden`, contour `solidSilhouette` recalculé dans `draw` et `snapshot` ; largeur 2 px à l'instantané.
- Réutilise : `board-session.ts:696` — `commitView(id, v)` avec `snapshotSize(w, h, solidOf(id) ? SOLID_SNAPSHOT_LONG_SIDE : undefined)`.
- Réutilise : `Engine.runAll` (`tool.ts:23-25`), `Restack` (`api.ts:115`), `Delete` (`api.ts:126`). **Piège** : `runAll` prend une liste figée, or `Restack` veut l'id que `AddModel3d` crée. Produit donc dans `engine.ts` : `replaceElement(id: string, add: Command): string | null` — un lot (`commit`, largeur comme `runAll`) : rang lu avant, `Delete`, `AddModel3d` (id neuf lu dans `Change.ids`), `Restack { ids: [neuf], to: rang }` ; `null` et rien d'écrit si le cœur refuse.
- Produit (`gesture.ts`) : `DrawTool` gagne `"solids"`.
- Produit (`tool.ts`) : `export interface SolidsTool extends GestureTool { key(e: KeyLike): boolean }` ; `ToolContext` gagne `solidOf?(id: string): SolidSpec | null` et `poseSolid?(at: readonly [number, number]): void`.
- Produit (`engine.ts`) :
  - `EngineDeps.solids?: SolidHooks` avec `export interface SolidHooks { of(id: string): SolidSpec | null; pose(kind: SolidKind, at: readonly [number, number]): void; view(id: string, v: ModelCamera): void; orbit(id: string, first: readonly InputSample[]): void }` (`orbit` sert T4).
  - `ToolFactories.solids?: (ctx: ToolContext) => SolidsTool` ; `tools.solids = deps.tools.solids?.(ctx) ?? inertSolids()` ; routage `if (tool === "solids" && solidsTool.key(e)) return true;` au rang du Polygone (avant l'espace de déplacement).
  - `Engine.setSolidKind(k: SolidKind): void`, `Engine.solidKind(): SolidKind` (défaut `"cube"`, publié dans l'état comme `maths`).
  - `ctx.solidOf = (id) => deps.solids?.of(id) ?? null` ; `ctx.poseSolid = (at) => deps.solids?.pose(solidKind, at)`.
- Produit (`BoardSession`) :
  - `solidOf(id: string): SolidSpec | null` — index `Map<assetId, SolidSpec | null>` : rempli à la pose sans attente ; à l'ouverture et au changement de document, lecture du `Blob` de chaque `model3d` `glb` (asynchrone, puis `requestFrame`/tic d'état) ; **piège** « instantané lu avant décodage » : jusqu'à la lecture, `solidOf` rend `null`, jamais une valeur périmée.
  - `selectedSolid(): { id: string; spec: SolidSpec } | null` (seul élément choisi et solide).
  - `poseSolid(kind: SolidKind, at: readonly [number, number]): Promise<string | null>` — `solidGlb(defaultSolid(kind))`, nom `${SOLID_LABELS[kind]}.glb`, boîte `SOLID_BOX`, `longSide` 2 048, puis `engine.setTool("select")` et `engine.select([id])` ; sans WebGL : rien posé, `notice(SOLID_NO_WEBGL)`.
  - `setSolidOption(key: "hidden" | "colored", on: boolean): Promise<void>` — fichier neuf, instantané à la vue courante, `engine.replaceElement` (même matrice, `w`, `h`, `yaw`, `pitch`), choisit le nouvel id.
  - `solidFront(): void` — `commitView(id, { yaw: 0, pitch: 0 })`.
  - `orbitSolid(id: string, first: readonly InputSample[]): Promise<void>` — charge la vue (`createModelViewLoader`), ouvre `engine.orbitModel` sur `id` ; branché en `deps.solids.orbit`.
  - `createEngine({ …, solids: { of: solidOf, pose: (k, at) => void poseSolid(k, at), view: commitView, orbit: (id, s) => void orbitSolid(id, s) } })`.

**Tests (rouges d'abord), noms préfixés `OH49` :**
- `model-view.test.ts` : `snapshotSize(480, 480, 2048)` = 2048 × 2048 ; `snapshotSize(640, 480)` inchangé (1 024 × 768) — effet de bord « `snapshotSize` prend un long côté ».
- `model-view-three.test.ts` : un GLB solide chargé a des `LineSegments2` ; `hidden: true` → deux passes, la seconde `depthFunc === GreaterDepth` et `dashed` ; `hidden: false` → une passe ; cylindre : le contour change entre deux vues ; GLB importé (fixture) → aucune ligne (GC2).
- `model3d-handlers.test.ts` : `poseModel3d` rend l'id, une étape, instantané au long côté donné ; tous les tests existants inchangés et verts — effet de bord « `insertModel` passe par la pose partagée ».
- `engine.test.ts` : `replaceElement` garde le rang (élément au milieu de trois), la matrice et la vue, une seule étape (un `undo` rend l'ancien id) ; refus du cœur → `null`, version inchangée ; Entrée avec l'outil `solids` appelle `deps.solids.pose(kind, centre de vue)`.
- `board-session.test.ts` : `poseSolid("pyramid", …)` → un `model3d` choisi, outil `select`, `solidOf(id).kind === "pyramid"` aussitôt ; document rouvert → `solidOf` `null` puis la sorte après lecture ; `setSolidOption("hidden", false)` → une étape, même rang, `solidOf(nouvel id).hidden === false` ; sans WebGL → aucun élément, avis `SOLID_NO_WEBGL`.
- À garder verts : `model-orbit.test.ts`, `model3d-import.test.ts`, `engine.test.ts:856-861`.

**Preuve.**
- `cd /home/adminjd/.cache/tmp/oh49-espace/apps/web && npx vitest run src/platform/model-view.test.ts src/platform/model-view-three.test.ts src/platform/model3d-handlers.test.ts src/app/board-session.test.ts src/engine/engine.test.ts src/engine/tools/model-orbit.test.ts 2>&1 | tail -25` → aucun `FAIL ` ; `npx vitest run <mêmes> -t OH49 2>&1 | tail -5` → N ≥ 8.
- Paquet de départ : `cd apps/web && npx vite build 2>&1 | tail -15`, puis `grep -l "LineSegments2\|three" dist/assets/index-*.js` → aucun fichier (GC5, #13).
- tsc (GC8).

**Contraintes.** GC1, GC2, GC4, GC5 (`three/examples/jsm/lines/*` importés seulement dans `model-view-three.ts`), GC7, GC8, GC9. Empreinte S6 (`apps/web/src/engine/zone-s6-banc.test.ts`) : si elle bouge, relever le hash et l'écrire au rapport.
**Patron à ne pas reprendre.** `Engine.runAll([Delete, AddModel3d, Restack])` tel que l'écrit le cadrage (#10) : l'id du `Restack` n'existe pas encore (`engine.ts:1211-1227`). Chemin de référence du lot : `engine.ts:1211-1227` (`runAll`, largeur du lot) et `board-session.ts:690-711` (`commitView`, attente des écritures).
**Interdits.** Toucher l'outil `solids` (fichier T3), `select.ts`, `router.ts`, l'interface (`ui/`).
**Terminé.** Preuves vertes, `three` absent du paquet de départ, commit `feat(oh49): solid display, pose, index and engine hooks`.

**Étapes.** (1) `snapshotSize` (test, code). (2) `poseModel3d` extrait, `insertModel` l'appelle. (3) `model-view-three` : faces, lignes, pointillés, contour. (4) `replaceElement`, `DrawTool`, `ToolContext`, `SolidHooks`, `setSolidKind`, routage d'Entrée. (5) index `solidOf`, `poseSolid`, `setSolidOption`, `solidFront`, `orbitSolid`, branchement `createEngine`. (6) build, grep, tsc, commit.

---

<a id="tache-t3"></a>
### Tâche T3 — Outil Solides, vignettes, SolidBar, vocabulaire, Aide

**Objectif.** L'outil se choisit dans l'onglet Maths, montre sept vignettes, pose au toucher ou par Entrée ; un solide
choisi montre la section « Solide » (comptage, trois boutons). Cadrage #1, #4, #8, #10, #11, #14, #15.

**Fichiers.** Neufs : `engine/tools/solids.ts` (+test), `ui/SolidBar.tsx` (+test). Modifiés : `app/board-session.ts`
(une ligne `solids: createSolidsTool` dans `tools:`, l. 404), `toolbar.ts` (`TOOL_TABLE`), `class-tools.ts` (après `money`),
`ui/icons.ts`, `ui/tool-options.ts`, `ui/OptionsPanel.tsx`, `ui/App.tsx`, `ui/shortcuts.ts`, tests associés.

**Interfaces.**
- Consomme (T1) : `SOLID_KINDS`, `SOLID_LABELS`, `solidOutline`, `countLine`, `SolidSpec`. (T2) : `SolidsTool`, `ctx.poseSolid`, `ctx.viewCenter`, `Engine.setSolidKind`/`solidKind`, `BoardSession.selectedSolid`, `setSolidOption`, `solidFront`.
- Produit : `export function createSolidsTool(ctx: ToolContext): SolidsTool` — toucher (relâché sous le seuil) : `ctx.poseSolid(point monde)` ; `key(e)` : Entrée (`enterAction`, sans répétition) → `ctx.poseSolid(ctx.viewCenter?.() ?? écran→monde de CURSOR_HOME_PX)` ; glisser : rien. **Renversé (25/12/2026, OT36, C28)** : un glisser pose au milieu du geste.
- Produit : `TOOL_TABLE.solids = { label: "Solides", choice: "solids" }` ; `CLASS_TOOLS` : `{ item: tool("solids"), tab: "maths" }` après `money`.
- Produit : `OptionKey` gagne `"solids"` (vignettes, section de l'outil) et `"solid"` (section « Solide » d'un solide choisi, à la place de `model3d`) ; titres `solids: "Solides"`, `solid: "Solide"`.
- Produit : `export interface SolidControls { toggleHidden(): void; toggleColored(): void; front(): void }` ; `export function SolidBar(props: { spec: SolidSpec; controls: SolidControls }): JSX.Element`.
- Réutilise : `ui/Model3dBar.tsx` — patron `LabelButton look="toggle"` et `panelKeyDown` (aucune lettre neuve : #8).
- Réutilise : `class-tools.ts:24` (ligne `CLASS_TOOLS`), `ui/shortcuts.ts:176` (`MATHS_GESTURES`).
- Réutilise : `engine/tools/polygon.ts`/`maths.ts` — patron d'Entrée (`enterAction`, `viewCenter`) ; ne pas recopier `MathsTool`.

**Pièges.**
- Vignettes : `<button>` ≥ 48 × 48, SVG au trait navy tiré de `solidOutline` (pointillés `stroke-dasharray`), `aria-pressed` sur la sorte choisie, `aria-label` = `SOLID_LABELS[k]` ; un appui appelle `engine.setSolidKind(k)` sans poser.
- `App.tsx` : pour un `model3d` dont `selectedSolid()` ≠ null, rendre `SolidBar` dans la section `solid` et **ne pas** rendre `Model3dBar` (pas de « Modèle 3D » ni de nom de fichier, GC3) ; relief importé : inchangé (GC2).
- `SolidBar` : ligne `countLine(kind)` seulement si ≠ null ; « Arêtes cachées » et « Couleur des faces » `aria-pressed` = `spec.hidden`/`spec.colored` ; « Revenir de face ». Icônes Lucide (`box`, `palette`, `rotate-ccw` ou celles du dépôt), trait 1,5.
- Aide : lignes `MATHS_GESTURES` exactement celles de #15 (Solides ; Tourner ; Déplacer ; Agrandir ; Revenir de face ; Arêtes cachées et Couleur des faces).

**Tests (rouges d'abord), noms préfixés `OH49` :**
- `engine/tools/solids.test.ts` : toucher → `poseSolid` appelé une fois au point ; glisser au-delà du seuil → rien ; Entrée → centre de vue ; Entrée répétée (`repeat`) → rien de plus.
- `SolidBar.test.tsx` : cube → texte `6 faces · 12 arêtes · 8 sommets` ; sphère → aucune ligne chiffrée ; trois boutons, `aria-pressed` suivant `spec`, chaque clic appelle son contrôle ; hauteur ≥ 48 (classe ou style).
- `class-tools.test.ts` : `solids` dans l'onglet `maths`, juste après `money`.
- `shortcuts.test.ts` : `MATHS_GESTURES` contient « Solides », « Revenir de face », « Arêtes cachées ».
- `vocabulaire.test.ts` vert sans toucher `vocabulaire-dette.json` (GC3).

**Preuve.** `cd /home/adminjd/.cache/tmp/oh49-espace/apps/web && npx vitest run src/engine/tools/solids.test.ts src/ui/SolidBar.test.tsx src/class-tools.test.ts src/ui/shortcuts.test.ts src/vocabulaire.test.ts src/toolbar.test.ts src/ui/OptionsPanel.test.tsx 2>&1 | tail -25` → aucun `FAIL ` ; `-t OH49` → N ≥ 8 ; tsc (GC8) ; `git -C /home/adminjd/.cache/tmp/oh49-espace diff --stat -- apps/web/vocabulaire-dette.json` vide.

**Contraintes.** GC2, GC3, GC4, GC5 (l'outil n'importe pas `platform/`), GC6, GC7, GC8, GC9.
**Interdits.** Toucher `engine/engine.ts`, `tool.ts`, `gesture.ts`, `select.ts`, `router.ts` (T2, T4) ; ajouter une lettre à `keys.ts`.
**Terminé.** Preuves vertes, commit `feat(oh49): Solids tool, thumbnails and solid panel`.

**Étapes.** (1) outil `solids` (test, code), branché dans `board-session.ts`. (2) `TOOL_TABLE`, `CLASS_TOOLS`, icône. (3) `OptionKey` `solids`/`solid`, vignettes dans `OptionsPanel`. (4) `SolidBar` (test, code), `App.tsx`. (5) Aide. (6) vocabulaire, tsc, commit.

---

<a id="tache-t4"></a>
### Tâche T4 — Gestes et clavier sur un solide choisi

**Objectif.** Sur un solide : un doigt tourne, deux doigts posés sur lui changent sa taille, la poignée « Déplacer »
déplace ; au clavier : flèches tournent, Maj+flèches déplacent, + − taille, 0 de face. Ailleurs : tout inchangé.
Cadrage #5, #6, #7 ; H1-3.

**Fichiers.** `engine/engine.ts` (+test), `engine/tools/select.ts` (+test), `engine/tools/handles.ts` (+test),
`engine/input/router.ts` (+test), `engine/render/overlay.ts` (+test).

**Interfaces.**
- Consomme (T2) : `deps.solids: SolidHooks` (`of`, `view`, `orbit`), `ctx.solidOf`, `orbitModel`, `PITCH_LIMIT` (`render/model-frames`).
- Produit : `soloSolid(): string | null` interne au moteur (seul élément choisi, outil `select`, `solidOf` ≠ null).
- Réutilise : `engine/tools/model-orbit.ts` — `createModelOrbit` (séance, une étape au relâché) via `deps.solids.orbit(id, first)`.
- Réutilise : `engine/tools/handles.ts:53-60`, `select.ts:571` — condition `selectionState().dragCopy || soloSolid` pour `hitMoveHandle` et le dessin de la poignée.
- Réutilise : `engine/input/router.ts:270-281` — rôle `pinch` : si les deux appuis sont dans la boîte du solide choisi seul (`deps.onSolid?(x, y): boolean`), l'échelle va au solide : aperçu, puis une `Transform` au relâché.
- Réutilise : `engine/tools/polygon.ts:77-82` — `polygonSidesKey(e): 1 | -1 | null` pour + et −.
- Réutilise : `nudgeKey` (`keys.ts:290-298`) pour Maj+flèches (pas de 5).

**Clavier (dans `engine.ts`, avant `nudgeKey` et `toolKey`, seulement si `soloSolid()` ≠ null) :**
→ `yaw + 15`, ← `yaw − 15`, ramené dans ]−180, 180] ; ↑ `pitch − 15`, ↓ `pitch + 15`, borné à ±`PITCH_LIMIT` (85) → `deps.solids.view(id, v)` ;
Maj+flèches → déplacement existant (5) ; + → × 1,25, − → ÷ 1,25 autour du centre, grand côté borné à [160, 1 600] (au bord : rien, aucune étape) ;
`0` → `view(id, { yaw: 0, pitch: 0 })`, la Gomme n'est pas choisie. Sans solide choisi seul : rien ne change.

**Pièges.**
- **Appui avant que three soit prêt** (S5 : three non chargé avant la première rotation) : un appui sur un solide le choisit ; au-delà du seuil, `deps.solids.orbit(id, échantillons)` ; la séance s'ouvre de façon asynchrone. Les points reçus avant son ouverture sont gardés et rejoués ; relâché avant l'ouverture : rien d'écrit, le solide est choisi. Un simple toucher ne charge pas three.
- Multi-sélection : le glisser déplace le tout (inchangé). Relief importé : le doigt le déplace toujours (GC2).
- Pincement hors du solide, ou un appui dedans et l'autre dehors : zoom de la page (inchangé).
- `0` et + − ne doivent pas fuir vers `toolKey` (`"0": "eraser"`) ni vers le Polygone quand un solide est choisi seul.

**Tests (rouges d'abord), noms préfixés `OH49` (chaque effet de bord du cadrage § 3) :**
- `engine.test.ts` : solide choisi seul : → → → `view` `yaw` +30 en deux appels ; ↑ → `pitch` −15 ; ↓ ×7 depuis 20 → borné à 85 ; ← depuis −170 → 175 ; + → `Transform` × 1,25, une étape ; + au plafond → aucune étape ; `0` → `view(0, 0)` et outil toujours `select` ; Maj+→ → déplacé de 5. Sans solide : `0` choisit la Gomme, → déplace de 1 (`engine.test.ts:856-861` inchangé).
- `select.test.ts` : appui + glisser sur un solide → `orbit` appelé, aucune `Transform` ; toucher seul → choisi, `orbit` non appelé ; relief importé → déplacé (aucun `orbit`) ; poignée « Déplacer » touchée sur un solide seul → déplacement.
- `handles.test.ts` / `overlay.test.ts` : poignée « Déplacer » montrée pour un solide choisi seul sans `dragCopy` ; absente pour un relief importé sans `dragCopy`.
- `router.test.ts` : deux appuis dans la boîte du solide → échelle au solide, zoom non appelé ; un appui hors de la boîte → zoom de la page.
- À garder verts : `model-orbit.test.ts`, `zone-s6-banc.test.ts` (si l'empreinte bouge : relever le hash, l'écrire au rapport).

**Preuve.** `cd /home/adminjd/.cache/tmp/oh49-espace/apps/web && npx vitest run src/engine/engine.test.ts src/engine/tools/select.test.ts src/engine/tools/handles.test.ts src/engine/input/router.test.ts src/engine/render/overlay.test.ts src/engine/tools/model-orbit.test.ts src/engine/zone-s6-banc.test.ts 2>&1 | tail -25` → aucun `FAIL ` ; `-t OH49` → N ≥ 12 ; tsc (GC8).

**Contraintes.** GC1, GC2, GC4 (rotation finie, taille, déplacement : une étape chacun), GC7, GC8, GC9.
**Patron à ne pas reprendre.** Ouvrir l'orbite par « Tourner » (`board-session.ts:712-730`, `toggleOrbit`) ni la garder ouverte dès la sélection (chargerait three sans rotation, contredit S5). Chemins de référence : `engine.ts:1611-1630` (`missedOrbit`, décision au seuil) et `engine.ts:1755-1770` (routage des appuis vers l'orbite).
**Interdits.** Toucher `board-session.ts`, `ui/`, l'outil `solids`, `keys.ts` (aucune lettre).
**Terminé.** Preuves vertes, commit `feat(oh49): turn, resize and move a solid by finger and keyboard`.

**Étapes.** (1) clavier : tests puis code dans `engine.ts`. (2) poignée « Déplacer » (`handles`, `select`, `overlay`). (3) appui → orbite, points gardés. (4) pincement sur le solide (`router`). (5) tsc, S6, commit.

---

<a id="tache-t5"></a>
### Tâche T5 — Essai navigateur au doigt puis au clavier, captures 2x

**Objectif.** Prouver S1 à S5 dans Chromium sans tête, au doigt (CDP touch) puis au clavier ; captures 2x.

**Fichiers.** Neuf : `scripts/essais/solides-navigateur.mjs`. Modifiés : `scripts/verifier.sh` (une ligne
`node scripts/essais/solides-navigateur.mjs` dans le bloc `--e2e`, après `nombres-navigateur.mjs`, l. 251),
`scripts/tests/verifier-e2e.test.sh` (contrôle `grep -q` comme l. 124). Captures : `docs/design/captures/espace/`.

**Interfaces.**
- Réutilise : `scripts/essais/commun.mjs` — `serve`, `loadPlaywright`, `Echec`, `item`, `VIEWPORT`, `frames`, `gitSha`.
- Réutilise : `scripts/essais/gestes.mjs` — `newPage(browser, base, { scale: 2, size })`, `touchDrag`, `attr`, `waitAttr`, `OPT`, `BIN` (constat `docs/architecture-constats.md` l. 56 : importer, ne pas recopier).
- Patron : `scripts/essais/nombres-navigateur.mjs` (options `--dist`, `--captures`, `--seulement`) ; `c15-3d-navigateur.mjs:20` (`LAZY = /\/assets\/three-[^/]*\.js/`) pour « three non chargé ».

**Déroulé (lectures d'abord, captures ensuite).**
- S1 doigt : boîte des Outils de classe, onglet Maths, Solides, vignette Cube, toucher la page ; lire : aucun `three-` avant le geste, un `model3d`, texte `6 faces · 12 arêtes · 8 sommets`, Ctrl+Z → 0 élément.
- S2 doigt : `touchDrag` sur le cube → `yaw` changé (lu par `roomboard run … --ops -` sur le fichier enregistré ou `#stage[data-*]`), Ctrl+Z rend la vue ; deux doigts écartés sur lui → boîte plus grande, une étape ; deux doigts hors de lui → zoom de la page ; poignée « Déplacer » → matrice changée ; un relief importé (GLB fabriqué) se déplace d'un doigt.
- S3 clavier : Tab jusqu'à Solides, Pyramide, Entrée → `5 faces · 8 arêtes · 5 sommets` ; → ×2 `yaw` +30 ; ↑ `pitch` −15 ; + ; 0 ; Maj+→ ; sans solide : 0 → Gomme.
- S4 : « Arêtes cachées », « Couleur des faces », « Revenir de face » (doigt puis Tab+Entrée), même rang et même vue ; Cylindre : aucune ligne chiffrée.
- S5 : sept solides, enregistrer, rouvrir : mêmes réglages au panneau, three non chargé avant la première rotation ; export PDF : sept images 2 048 (lire la taille des PNG du fichier) ; fichier `crates/roomboard-core/tests/fixtures/image-c2.roomboard` rouvert inchangé.
- Captures 2x, bureau 1 280 × 800 et iPad 820 × 1 180 : `planche-sept-solides`, `cube-aretes-cachees`, `solide-tourne`, chacune `-bureau.png` et `-ipad.png` ; `--avant` sur `main` si le temps le permet (sinon l'écrire au rapport).
- Sortie : `Solides : OK` et code 0 ; 1 échec ; 2 outil absent.

**Preuve.** Build d'abord (`cd apps/web && npx vite build`, Wasm présents) puis
`cd /home/adminjd/.cache/tmp/oh49-espace && timeout 900 node scripts/essais/solides-navigateur.mjs --captures docs/design/captures/espace 2>&1 | tail -30` → `Solides : OK`, code 0 ;
`ls docs/design/captures/espace/*.png | wc -l` ≥ 6 ; `bash scripts/tests/verifier-e2e.test.sh 2>&1 | tail -5` code 0 ;
`timeout 600 node scripts/essais/c15-3d-navigateur.mjs 2>&1 | tail -5` code 0 (relief importé, GC2).
Preuve visuelle : décrire chaque capture au rapport (pointillés visibles derrière, comptage lisible, boutons ≥ 48 px).

**Contraintes.** GC2, GC3 (textes lus à l'écran), GC6, GC7, GC9. L'e2e attend seul sa place (règle de charge du profil).
**Interdits.** Recopier des gestes de `gestes.mjs` ; écrire hors de fichiers temporaires avec la CLI ; toucher le code de l'app (un échec revient à la tâche qui possède la zone).
**Terminé.** Les quatre commandes vertes, captures décrites, commit `test(oh49): solids browser trial and 2x captures`.

**Étapes.** (1) squelette (serve, page 2x, `--seulement`). (2) S1 et S3 (lectures). (3) S2 et S4. (4) S5 et relief importé. (5) captures, `verifier.sh`, `verifier-e2e.test.sh`, commit.

---

## Relecture du plan (faite)

- Couverture : #1 T3 · #2 T1/T2 · #3 T1/T2 · #4 T2/T3 · #5 T4 · #6 T4 · #7 T4 · #8 T3 · #9 T1/T2 · #10 T2/T3 · #11 T1/T3 · #12 T2 · #13 T2/T5 · #14 T3 · #15 T3 · #16 T1/T5. S1 à S5 : T5, plus les tâches de la table.
- Carte d'impact : toutes les entrées « oui » sont dans une colonne « fichiers touchés » ; `class-tools.ts`, `toolbar.ts`, `OptionsPanel.tsx`, `tool-options.ts` → T3 ; `model3d-fixtures.ts`, `export.test.ts` → T1. Effets de bord : six tests nommés (T2, T4).
- Écart au cadrage : `replaceElement` dans `engine.ts` au lieu de `runAll([Delete, AddModel3d, Restack])` (id neuf inconnu avant l'ajout).
- Review Focus : parité relief importé ↔ solide (GC2) ; une étape par geste ; three hors du paquet de départ ; index `solidOf` jamais périmé.
