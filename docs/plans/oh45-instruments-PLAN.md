# Plan d'exécution — oh45-instruments (règle, équerre, rapporteur, compas)

> Exécution : étage 3 de nouvelle-feature — l'orchestrateur lit la table, une tâche = sa section.

**But :** poser au-dessus de la page une règle, une équerre, un rapporteur et un compas, jouables au doigt puis au
clavier, rangés dans l'onglet « Maths » de la boîte « Outils de classe », chacun ajoutable à une barre par l'éditeur de
profil.

**Architecture :** modèle pur en TS dans `apps/web/src/instruments/` (une sorte par fichier, registre `kinds.ts`,
magasin par onglet et par page, points des tracés) ; couche SVG `ui/InstrumentLayer.tsx` dans `.rb-stages`, au-dessus de
`#stage` ; trois entrées neuves du moteur (`pushSideStep`, `setStrokeGuide`, `commitTrace`). Aucun changement du cœur
Rust, du format, de la CLI ni du Wasm.

**Pile :** TypeScript 5, Solid 1.9, Vitest 4 (happy-dom pour les composants), Playwright (essai navigateur).

**Spec :** `docs/plans/oh45-instruments-cadrage.md` (34 décisions, DA-1 à DA-6, scénarios S1 à S5).

## Table des tâches

| id | titre | dépend de | fichiers touchés | worktree | subagent | preuve | scénario | section |
|----|-------|-----------|------------------|----------|----------|--------|----------|---------|
| T1 | Modèle, unités et registre des sortes | — | `apps/web/src/instruments/model.ts`, `instruments/units.ts`, `instruments/kinds.ts`, `instruments/ruler.ts`, `instruments/set-square.ts`, `instruments/protractor.ts`, `instruments/compass.ts`, `instruments/model.test.ts`, `instruments/units.test.ts`, `instruments/kinds.test.ts`, `apps/web/src/engine/tools/grid-walk.ts`, `engine/tools/grid-walk.test.ts` | (partagé) | implementeur-tdd | vitest `src/instruments src/engine/tools/grid-walk` ≥ 15 tests neufs verts, `snapAngle` et `caseLabel accepte cm` présents, 0 FAIL ; tsc 0 erreur | S1 | #tache-t1 |
| T2 | Moteur : étapes hors document dans la pile | T1 | `apps/web/src/engine/engine.ts`, `apps/web/src/engine/engine.test.ts` | (partagé) | concepteur-critique | vitest `engine.test.ts` ≥ 5 tests `OH45 (DA-2)` verts, suite web entière verte | S1 | #tache-t2 |
| T3 | Moteur : trait guidé et tracé dédié | T2 | `apps/web/src/engine/engine.ts`, `apps/web/src/engine/engine.test.ts` | (partagé) | concepteur-critique | vitest `engine.test.ts` ≥ 6 tests `OH45 (DA-3, DA-4)` verts, `zone-s6-banc` vert | S1 | #tache-t3 |
| T4 | Touches d'ouverture, Aide et présentation | T1 | `apps/web/src/engine/input/keys.ts`, `engine/input/keys.test.ts`, `apps/web/src/ui/shortcuts.ts`, `ui/shortcuts.test.ts`, `ui/HelpPanel.tsx`, `ui/HelpPanel.test.tsx`, `apps/web/src/app/present.ts`, `app/present.test.ts`, `ui/PresentLayer.tsx`, `ui/PresentLayer.test.tsx` | (partagé) | implementeur-tdd | vitest des 5 fichiers de test ≥ 7 tests `OH45` verts, `chaque raccourci a son reconnaisseur` vert | S4 | #tache-t4 |
| T5 | Magasin, points des tracés, réglages du poste | T2, T3 | `apps/web/src/instruments/store.ts`, `instruments/store.test.ts`, `instruments/trace.ts`, `instruments/trace.test.ts`, `apps/web/src/device-settings.ts`, `apps/web/src/device-settings.test.ts` | (partagé) | implementeur-tdd | vitest `src/instruments src/device-settings` : 13 tests neufs `OH45 (DA-6)` et des tracés verts, `INSTRUMENTS_KEY` présent | S5 | #tache-t5 |
| T6 | Règle | T5 | `apps/web/src/instruments/ruler.ts`, `instruments/ruler.test.ts` | (partagé) | implementeur-tdd | vitest `ruler.test.ts` ≥ 10 tests verts | S1 | #tache-t6 |
| T7 | Équerre | T5 | `apps/web/src/instruments/set-square.ts`, `instruments/set-square.test.ts` | (partagé) | implementeur-tdd | vitest `set-square.test.ts` ≥ 7 tests verts | S2 | #tache-t7 |
| T8 | Rapporteur | T5 | `apps/web/src/instruments/protractor.ts`, `instruments/protractor.test.ts` | (partagé) | implementeur-tdd | vitest `protractor.test.ts` ≥ 8 tests verts | S3 | #tache-t8 |
| T9 | Compas | T5 | `apps/web/src/instruments/compass.ts`, `instruments/compass.test.ts` | (partagé) | implementeur-tdd | vitest `compass.test.ts` ≥ 8 tests verts | S3 | #tache-t9 |
| T10 | Couche des instruments : dessin, gestes, clavier, guide | T4, T6, T7, T8, T9 | `apps/web/src/ui/InstrumentLayer.tsx`, `ui/InstrumentLayer.test.tsx`, `apps/web/src/ui/pointer-gesture.ts`, `ui/pointer-gesture.test.ts` | (partagé) | concepteur-critique | vitest `InstrumentLayer.test.tsx` ≥ 15 tests `OH45` et `pointer-gesture.test.ts` `deux pointeurs` verts ; `src/ui src/app` verts ; tsc 0 erreur | S2, S4 | #tache-t10 |
| T11 | Barre de l'instrument | T10 | `apps/web/src/ui/InstrumentBar.tsx`, `ui/InstrumentBar.test.tsx` | (partagé) | implementeur-tdd | vitest `InstrumentBar.test.tsx` ≥ 8 tests `OH45` verts, `vocabulaire.test.ts` vert | S3, S5 | #tache-t11 |
| T12 | Onglet « Maths », quatre actions, icônes | T1 | `apps/web/src/class-tools.ts`, `class-tools.test.ts`, `apps/web/src/ui/ClassToolsSheet.tsx`, `ui/ClassToolsSheet.test.tsx`, `apps/web/src/toolbar.ts`, `toolbar.test.ts`, `apps/web/src/app/toolbar-host.ts`, `apps/web/src/ui/icons.ts`, `ui/icons.test.ts`, `apps/web/src/profile-edit.test.ts`, `apps/web/src/ui/rb.css`, `THIRD_PARTY_NOTICES.md` | (partagé) | implementeur-tdd | vitest des 5 fichiers ≥ 9 tests `OH45` verts, `trois vignettes` vert, `rb-css.test.ts` et `vocabulaire.test.ts` verts | S1, S5 | #tache-t12 |
| T13 | Montage dans l'App et la session | T10, T11, T12 | `apps/web/src/app/instrument-host.ts`, `app/instrument-host.test.ts`, `apps/web/src/ui/App.tsx`, `apps/web/src/app/board-session.ts`, `app/board-session.test.ts`, `apps/web/src/ui/rb.css` | (partagé) | implementeur-tdd | vitest `instrument-host board-session` ≥ 4 tests `OH45` verts ; suite web entière verte ; `vite build` OK | S1, S5 | #tache-t13 |
| T14 | Essai navigateur S1 à S5 et captures 2x | T13 | `scripts/essais/instruments-navigateur.mjs`, `scripts/verifier.sh`, `scripts/tests/verifier-e2e.test.sh`, `docs/design/captures/instruments/*.png` | (partagé) | implementeur-tdd | `instruments-navigateur : OK`, ≥ 60 lignes `ok —`, ≥ 12 captures dans `docs/design/captures/instruments/` ; `verifier-e2e.test.sh` code 0 | S1, S2, S3, S4, S5 | #tache-t14 |

Ordre d'exécution (une tâche à la fois, Mac de 8 Go) : T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14.

## Global Constraints

Chaque ligne ci-dessous est recopiée dans les contraintes des sections qu'elle concerne (toutes, sauf mention).

- **GC1 — Une tâche à la fois** : le Mac n'a que 8 Go ; un seul sous-agent à la fois, dans la copie d'édition
  `/Users/jeromedenis/.cache/tmp/oh45-mac`. Rien ne compile ni ne teste sur le Mac.
- **GC2 — Tests et builds sur la VM seulement**, par `~/.cache/tmp/oh45-vm.sh "<commande>"` : le script copie la copie
  d'édition vers `vm-bureau:~/.cache/tmp/oh45-wt` (sans propager les suppressions) puis lance la commande dans ce
  worktree (PATH cargo, `CARGO_BUILD_JOBS=2`, `nice -n 19`). Le module Wasm existe déjà (`apps/web/src/wasm`) : aucun
  rebuild Rust. Un build Rust hors `verifier.sh`, s'il fallait : `flock ~/.cache/tmp/roomboard-build-1.lock cargo … -j 2`
  (sans `-w`) ; jamais `CARGO_TARGET_DIR`.
- **GC3 — Commandes bornées** : tests `~/.cache/tmp/oh45-vm.sh "cd apps/web && npx vitest run <chemins> 2>&1 | tail -25"` ;
  typage `~/.cache/tmp/oh45-vm.sh "cd apps/web && npx tsc --noEmit -p . 2>&1 | tail -20"` (c'est la première moitié du
  script `build` de `apps/web/package.json` : `tsc --noEmit && vite build`) ; suite web entière
  `~/.cache/tmp/oh45-vm.sh "cd apps/web && npx vitest run 2>&1 | tail -15"`. Motif d'échec : `FAIL `, `error TS`, code
  de sortie non nul. Motif de réussite : `Tests  N passed` avec N ≥ le minimum de la preuve, nom attendu présent.
- **GC4 — Commits sur la VM, par la tâche** : `~/.cache/tmp/oh45-vm.sh "git add <fichier1> <fichier2> … && git commit -m '<message en anglais>' -m 'Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>'"`
  (auteur déjà configuré `jejeasterix <jejeasterix@users.noreply.github.com>`). Fichiers nommés un par un ; jamais
  `git add -A`, `git add .`, `git commit -a`. Aucun push (l'orchestrateur pousse).
- **GC5 — TDD** : test rouge d'abord, montré rouge (sortie collée au rapport), puis vert. Aucun test désactivé, sauté
  (`.skip`, `.todo`), ni délai ou seuil relevé.
- **GC6 — Vocabulaire** : aucun mot de `apps/web/vocabulaire-interdit.json` à l'écran (dont « objet », « pixel »,
  « rendu », « instance », « vecteur ») ; rien ajouté à `apps/web/vocabulaire-dette.json`.
- **GC7 — Tactile d'abord** : cibles ≥ 48 px d'écran, événements de pointeur (`startPointerGesture`), jamais le glisser
  HTML5 ; chaque geste a sa touche.
- **GC8 — Icônes** : Lucide, trait 1,5, grille 24 calée `ICON_VIEWBOX` ; le rapporteur est dessiné dans la même grille.
- **GC9 — Périmètre** : aucun plafond Wasm touché ; `crates/` ne bouge pas (le cadrage n'en a pas besoin) ; aucune
  dépendance nouvelle (encore moins GPL, LGPL, AGPL) ; aucun service distant ; ni format, ni CLI, ni historique Rust.
- **GC10 — Rapport** : la tâche rend la sortie rouge puis verte des tests, la sortie du typage, le hash du commit, et une
  ligne `Réutilisation : appelé <module>` ou `Réutilisation : écart — <pourquoi>` par ligne `Réutilise :` de sa section.
- **GC11 — Hors tâches** : `verifier.sh --e2e`, la relecture et la livraison sont lancés par l'orchestrateur.

## Review Focus

Cinq entrées que le cadrage implique et qu'un utilisateur rencontrera ; chacune a son test dans la tâche qui possède le code.

1. **Écriture du document hors `commit` (chargement, écriture distante) entre deux étapes d'instrument** : la pile est
   jetée sans erreur, Ctrl+Z retombe sur le cœur, aucune étape d'instrument périmée ne rejoue. Test
   `OH45 (DA-2) : une écriture hors commit jette les étapes d'instrument` (T2 ; cadrage H2-10, effet de bord « Annuler
   et Rétablir »).
2. **Second doigt posé sur la page pendant qu'un doigt tient un instrument** : la page le reçoit (trait ou pincement),
   l'instrument ne tourne pas. Test `OH45 : un second doigt hors de l'instrument ne le fait pas tourner` (T10 ; cadrage
   #13, S2).
3. **Lettres J, Q, U, C tapées dans un champ de saisie ou une zone de texte en cours d'écriture** : aucun instrument ne se
   pose. Test `OH45 : instrumentKey ignore les champs, la composition et les modificateurs` (T4 ; cadrage #29, effet de
   bord « Lettres J, Q, U, C »).
4. **Onglets de la boîte et onglets de la page** : les essais existants cherchent les onglets de page par
   `[role="tab"][data-tab]` (`scripts/essais/commun.mjs:234`) ; les onglets « Classe » et « Maths » ne portent jamais
   `data-tab`. Test `OH45 : les onglets de la boîte ne portent pas data-tab` (T12 ; effet de bord « Boîte Outils de
   classe », essai `oh12-outils-classe-navigateur.mjs` S1 à garder vert).
5. **Trait commencé près d'une règle avec un autre outil que le Stylo (gomme, forme, Main), ou loin de toute bande** :
   jamais guidé, points identiques à l'octet. Tests `OH45 (DA-3) : la gomme près d'un bord n'est pas guidée` (T3) et
   `OH45 : un appui à 40 px du bord ne rend aucun guide` (T10) (cadrage #10, effet de bord « Stylo près d'un
   instrument »).

## Carte des fichiers

| fichier | rôle | tâche |
|---|---|---|
| `apps/web/src/instruments/model.ts` | types communs, géométrie pure (repère, bords, zones, projection, calage, deux doigts, netteté) | T1 |
| `apps/web/src/instruments/units.ts` | unité de la page (cm ou cases), graduations, textes de mesure | T1 |
| `apps/web/src/instruments/kinds.ts` | registre `INSTRUMENT_KINDS` des quatre sortes | T1 |
| `apps/web/src/instruments/ruler.ts` | Règle (amorce T1, contenu T6) | T1, T6 |
| `apps/web/src/instruments/set-square.ts` | Équerre (amorce T1, contenu T7) | T1, T7 |
| `apps/web/src/instruments/protractor.ts` | Rapporteur (amorce T1, contenu T8) | T1, T8 |
| `apps/web/src/instruments/compass.ts` | Compas (amorce T1, contenu T9) | T1, T9 |
| `apps/web/src/instruments/store.ts` | magasin d'un onglet, par page, étapes hors document | T5 |
| `apps/web/src/instruments/trace.ts` | points d'arc, de secteur, d'arc fermé, de cercle, de segment ; `traceTo` | T5 |
| `apps/web/src/engine/tools/grid-walk.ts` | `caseLabel` accepte l'unité `"cm"` | T1 |
| `apps/web/src/engine/engine.ts` | `pushSideStep`, Rétablir masqué ; `setStrokeGuide`, `guided`, `commitTrace`, `traceStyle`, `traceBlocked` | T2, T3 |
| `apps/web/src/engine/input/keys.ts` | `instrumentKey` (J Q U C) | T4 |
| `apps/web/src/ui/shortcuts.ts` | 4 lignes d'ouverture, `INSTRUMENT_GESTURES`, `macKeys` | T4 |
| `apps/web/src/ui/HelpPanel.tsx` | section « Instruments » de l'Aide | T4 |
| `apps/web/src/app/present.ts`, `ui/PresentLayer.tsx` | touches d'un instrument choisi laissées à l'instrument | T4 |
| `apps/web/src/device-settings.ts` | `INSTRUMENTS_KEY`, `parseInstrumentPrefs`, `readInstrumentPrefs`, `writeInstrumentPrefs`, `DeviceSettings.instruments` | T5 |
| `apps/web/src/ui/InstrumentLayer.tsx` | couche SVG : dessin, gestes, deux doigts, molette, paume, clavier, guide | T10 |
| `apps/web/src/ui/InstrumentBar.tsx` | barre de l'instrument choisi : Ranger, Tracer, réglages | T11 |
| `apps/web/src/class-tools.ts`, `ui/ClassToolsSheet.tsx` | champ `tab`, onglets « Classe » et « Maths » | T12 |
| `apps/web/src/toolbar.ts`, `app/toolbar-host.ts`, `ui/icons.ts` | 4 actions, `HostTargets.instrument`, 4 icônes | T12 |
| `apps/web/src/app/instrument-host.ts` | magasin par session, pose au centre de la vue (24 px de décalage) | T13 |
| `apps/web/src/ui/App.tsx`, `app/board-session.ts` | montage de la couche et de la barre, touches J Q U C, traînée coupée pour un trait guidé | T13 |
| `apps/web/src/ui/rb.css` | styles des onglets (T12), des instruments et de leur barre (T13) | T12, T13 |
| `scripts/essais/instruments-navigateur.mjs`, `scripts/verifier.sh`, `scripts/tests/verifier-e2e.test.sh` | essai S1 à S5, branché dans `--e2e` | T14 |

## Types partagés (référence ; chaque section recopie ce qu'elle consomme)

```ts
// apps/web/src/instruments/model.ts (T1)
export type InstrumentKind = "ruler" | "set-square" | "protractor" | "compass";
export type Pt = readonly [number, number];
export type SquareShape = "45" | "30-60";
export type TraceShape = "arc" | "sector" | "closed-arc";
export type MeasureUnit = "cm" | "cases";
export interface Instrument {
  readonly id: string; readonly kind: InstrumentKind; readonly page: string;
  readonly x: number; readonly y: number;   // point d'accroche, unités de la page
  readonly angle: number;                   // degrés, sens des maths, [0, 360)
  readonly size: number;                    // mesure principale, unités de la page
  readonly edge: number;                    // bord marqué (Entrée), index dans edges()
  readonly square: SquareShape; readonly half: boolean; readonly mark: number; readonly shape: TraceShape;
  readonly unit: MeasureUnit | null;        // null : unité de la page
}
export interface InstrumentPrefs { readonly snap: boolean; readonly square: SquareShape; readonly half: boolean; readonly shape: TraceShape; readonly unit: MeasureUnit | null }
export interface InstrumentScale { readonly unit: MeasureUnit; readonly perMm: number; readonly cell: number | null }
export interface Geo { readonly zoom: number; readonly scale: InstrumentScale }
export type Edge =
  | { readonly kind: "segment"; readonly id: string; readonly a: Pt; readonly b: Pt; readonly n: Pt }
  | { readonly kind: "arc"; readonly id: string; readonly c: Pt; readonly r: number; readonly from: number; readonly to: number };
export type Zone = "body" | "rotate" | "end-a" | "end-b" | "mark" | "hinge" | "pencil" | "head" | "point";
export type HitShape =
  | { readonly zone: Zone; readonly kind: "poly"; readonly pts: readonly Pt[] }
  | { readonly zone: Zone; readonly kind: "disc"; readonly c: Pt; readonly r: number };
export interface DragCtx extends Geo { readonly snap: boolean; magnet(x: number, y: number): Pt | null }
export interface PaintView extends Geo { readonly camera: Camera; readonly dpr: number; readonly chosen: boolean; readonly guidedEdge: string | null }
export type PaintClass = "body" | "tick" | "label" | "handle" | "edge-guided" | "outline" | "mark";
export type PaintPart =
  | { readonly tag: "path"; readonly d: string; readonly cls: PaintClass }
  | { readonly tag: "text"; readonly x: number; readonly y: number; readonly text: string; readonly rotate: number; readonly cls: PaintClass };
export interface PoseBase { readonly id: string; readonly page: string; readonly at: Pt }
export interface KindDef {
  readonly kind: InstrumentKind;
  readonly label: string;
  create(b: PoseBase, scale: InstrumentScale, prefs: InstrumentPrefs): Instrument;
  edges(i: Instrument, geo: Geo): readonly Edge[];
  hitShapes(i: Instrument, geo: Geo): readonly HitShape[];
  measure(i: Instrument, scale: InstrumentScale, zone: Zone | null): string;
  adjust(i: Instrument, dir: 1 | -1, scale: InstrumentScale): Instrument;
  drag?(i0: Instrument, zone: Zone, from: Pt, to: Pt, ctx: DragCtx): Instrument;
  trace(i: Instrument, geo: Geo): readonly number[] | null;
  paint(i: Instrument, view: PaintView): readonly PaintPart[];
}
// apps/web/src/engine/engine.ts (T2, T3)
export interface SideStep { readonly page: string; undo(): void; redo(): void }
export interface StrokeGuide { project(s: InputSample): InputSample; done?(): void }
export type StrokeGuideSource = (pointerId: number, at: InputSample, pointerType: string) => StrokeGuide | null;
// Engine : pushSideStep(step: SideStep): void ; setStrokeGuide(fn: StrokeGuideSource | null): void ;
// guided(pointerId: number): boolean ; commitTrace(points: readonly number[]): Change | null ;
// traceStyle(): { readonly color: string; readonly width: number } ; traceBlocked(): boolean
// apps/web/src/instruments/store.ts (T5) : voir la section T5.
```

---

<a id="tache-t1"></a>
### Tâche T1 — Modèle, unités et registre des sortes

**Objectif :** poser les types communs et la géométrie pure des instruments (repère, bords de tracé, zones de prise,
projection bornée, calage de 15°, rotation à deux doigts, netteté), l'unité des graduations et les textes de mesure, et
le registre des quatre sortes avec une amorce par fichier (remplie par T6 à T9). Cadrage #1, #4, #5, #10, #13, #14, #18,
#19, #24 ; DA-1, DA-5.

**Fichiers :**
- Créer : `apps/web/src/instruments/model.ts`, `apps/web/src/instruments/units.ts`, `apps/web/src/instruments/kinds.ts`,
  `apps/web/src/instruments/ruler.ts`, `apps/web/src/instruments/set-square.ts`, `apps/web/src/instruments/protractor.ts`,
  `apps/web/src/instruments/compass.ts`
- Créer (tests) : `apps/web/src/instruments/model.test.ts`, `apps/web/src/instruments/units.test.ts`,
  `apps/web/src/instruments/kinds.test.ts`
- Modifier : `apps/web/src/engine/tools/grid-walk.ts:230-234` (`caseLabel`)
- Modifier (test) : `apps/web/src/engine/tools/grid-walk.test.ts` (ajout d'un `it`)

**Interfaces :**
- Consomme : rien d'une autre tâche.
- Réutilise : `apps/web/src/engine/tools/handles.ts:84`, `:88` — `ROTATE_STEP_DEG` (15), `rotateAngle(cx, cy, x0, y0, x, y, false): number` (degrés, sens horaire à l'écran).
- Réutilise : `apps/web/src/grid-edit.ts:303` — `gridScaleOf(page: PageView | null): GridScale` (`unit: "mm" | "cases"`, `perMm`).
- Réutilise : `apps/web/src/engine/render/grid-paint.ts:7`, `:31`, `:34` — `MIN_GRID_PX` (4), `lineWidthPx(dpr)`, `alignLine(v, width)`.
- Réutilise : `apps/web/src/engine/camera.ts:20` — `worldToScreen(c, wx, wy)`.
- Réutilise (étendu) : `apps/web/src/engine/tools/grid-walk.ts:231` — `caseLabel(n, unit: "case" | "triangle" | "cm"): string` (même arrondi au centième, virgule ; pas de pluriel pour `"cm"`).
- Produit (`model.ts`) : tous les types du bloc « Types partagés » de l'en-tête (recopiés dans le code ci-dessous), et
  `INSTRUMENT_KIND_LIST`, `DEFAULT_PREFS`, `GUIDE_REACH_IN_PX = 16`, `GUIDE_REACH_OUT_PX = 24`, `TARGET_PX = 48`,
  `SNAP_TOLERANCE_DEG = 3`, `ZONE_PRIORITY`, `normDeg(a)`, `dirOf(deg): Pt`, `normalOf(deg): Pt`, `angleOf(dx, dy): number`,
  `toWorld(i, lu, lv): Pt`, `toLocal(i, x, y): Pt`, `localRect(i, u0, v0, u1, v1): Pt[]`, `arcWorld(c, r, from, to, stepDeg?): Pt[]`,
  `baseInstrument(kind, b, size, prefs): Instrument`, `snapAngle(deg, on): number`, `edgeOffset(e, x, y)`,
  `projectOn(e, x, y): Pt`, `nearestEdge(list, x, y, reachIn, reachOut): EdgeHit | null`, `insidePoly(pts, x, y)`,
  `zoneAt(shapes, x, y): Zone | null`, `dragInstrument(def, i0, zone, from, to, ctx): Instrument`,
  `twoFinger(i0, a0, b0, a1, b1, snap): Instrument`, `crisp(v, dpr)`, `squareAngle(deg)`, `screenPath(cam, pts, closed, sharp, dpr): string`,
  `interface EdgeHit { readonly instrument: string; readonly edge: Edge; readonly distance: number }`.
- Produit (`units.ts`) : `cellOf(grid: GridView | null): number | null`, `scaleFrom(g: GridScale, grid: GridView | null, prefer: MeasureUnit | null): InstrumentScale`,
  `scaleOf(page: PageView | null, prefer: MeasureUnit | null): InstrumentScale`, `interface Tick { at; level: 0 | 1 | 2; label: string | null }`,
  `ticksOf(length, scale, zoom): readonly Tick[]`, `mmToWorld(scale, mm): number`, `lengthLabel(world, scale): string`, `angleLabel(deg): string`.
- Produit (`kinds.ts`) : `INSTRUMENT_KINDS: Readonly<Record<InstrumentKind, KindDef>>`, `defOf(kind): KindDef`.
- Produit (amorces) : `RULER`, `SET_SQUARE`, `PROTRACTOR`, `COMPASS: KindDef` et `RULER_DEFAULT_MM = 150`,
  `SQUARE_45_MM = 100`, `SQUARE_30_60_MM = 80`, `PROTRACTOR_MM = 60`, `COMPASS_DEFAULT_MM = 40` ; T6 à T9 gardent ces
  noms et ces valeurs.
- Écart au cadrage : `zoneAt(shapes, x, y)` prend les zones déjà calculées (`def.hitShapes(i, geo)`) au lieu de
  `(i, x, y, zoom, pointerType)` : le modèle n'importe pas le registre (pas de cycle) et les cibles font 48 px pour
  tout pointeur (#5).

**Test et commande bornée :**
`~/.cache/tmp/oh45-vm.sh "cd apps/web && npx vitest run src/instruments src/engine/tools/grid-walk 2>&1 | tail -25"` —
preuve : `Tests  N passed` avec au moins 15 tests neufs (8 du modèle, 4 des unités, 2 du registre, 1 de `caseLabel`), noms `snapAngle` et `caseLabel accepte cm` présents, aucun `FAIL `. Puis
`~/.cache/tmp/oh45-vm.sh "cd apps/web && npx tsc --noEmit -p . 2>&1 | tail -20"` : aucune ligne `error TS`.

**Contraintes (recopiées de Global Constraints) :**
- GC1 — Une tâche à la fois : un seul sous-agent, copie d'édition `/Users/jeromedenis/.cache/tmp/oh45-mac` ; rien ne compile ni ne teste sur le Mac.
- GC2 — Tests et builds sur la VM seulement, par `~/.cache/tmp/oh45-vm.sh "<commande>"` (copie vers `vm-bureau:~/.cache/tmp/oh45-wt` sans propager les suppressions) ; le module Wasm existe déjà, aucun rebuild Rust ; jamais `CARGO_TARGET_DIR`.
- GC3 — Commandes bornées (`| tail -25`, `| tail -20`) ; échec : `FAIL `, `error TS`, code non nul.
- GC4 — Commit sur la VM par la tâche, fichiers un par un, message en anglais, ligne `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; jamais `git add -A`, `.`, `commit -a` ; aucun push.
- GC5 — TDD : rouge montré, puis vert ; aucun test désactivé ni sauté, aucun délai ni seuil relevé.
- GC6 — Aucun mot de `apps/web/vocabulaire-interdit.json` dans un texte montré (libellés « Règle », « Équerre », « Rapporteur », « Compas ») ; rien ajouté à `vocabulaire-dette.json`.
- GC9 — `crates/` intact, aucune dépendance nouvelle, aucun service distant.
- GC10 — Rapport : sorties rouge et verte, typage, hash du commit, lignes `Réutilisation :`.

**Interdits :** aucun DOM, aucun import de `engine/engine.ts` ni de `ui/` dans `instruments/` ; ne pas toucher
`handles.ts`, `grid-edit.ts`, `grid-paint.ts`, `magnet.ts` ; aucun appel de `snapPoint` (coffre 0337 : l'aimant passe par
`magnet.ts`, injecté par `DragCtx.magnet`).

**Terminé quand :** les trois fichiers de test et l'ajout de `grid-walk.test.ts` passent, le typage est propre, le
commit est fait, et `INSTRUMENT_KINDS` a quatre entrées dont `kind` égale la clé.

**Étapes :**

- [ ] **Étape 1 : écrire le test rouge de `caseLabel` en cm** — ajouter dans `apps/web/src/engine/tools/grid-walk.test.ts`
  (dans le `describe` qui teste déjà `caseLabel`, ou un nouveau `describe("caseLabel (OH45)")`) :

```ts
it("caseLabel accepte cm : virgule, arrondi au centième, jamais de pluriel", () => {
  expect(caseLabel(3.5, "cm")).toBe("3,5 cm");
  expect(caseLabel(20, "cm")).toBe("20 cm");
  expect(caseLabel(0.5, "cm")).toBe("0,5 cm");
  expect(caseLabel(2, "case")).toBe("2 cases");
});
```

- [ ] **Étape 2 : le voir rouge** — `~/.cache/tmp/oh45-vm.sh "cd apps/web && npx tsc --noEmit -p . 2>&1 | grep grid-walk | head -5"` :
  attendu `error TS2345` (`"cm"` n'est pas un `"case" | "triangle"`).

- [ ] **Étape 3 : étendre `caseLabel`** (`apps/web/src/engine/tools/grid-walk.ts:230-234`) :

```ts
/** D25 : arrondi au centième, sans zéro final, virgule française ; pluriel à partir de 2 (« 1,5 case », « 2 cases ») ;
 *  OH45 (#4) : « cm » ne prend jamais de « s » (« 3,5 cm », « 20 cm »). */
export function caseLabel(n: number, unit: "case" | "triangle" | "cm"): string {
  const r = Math.round(n * 100) / 100;
  return `${String(r).replace(".", ",")} ${unit}${unit !== "cm" && Math.abs(r) >= 2 ? "s" : ""}`;
}
```

- [ ] **Étape 4 : écrire les tests rouges du modèle** — `apps/web/src/instruments/model.test.ts` :

```ts
import { describe, expect, it } from "vitest";
import {
  DEFAULT_PREFS, baseInstrument, crisp, dragInstrument, nearestEdge, normDeg, projectOn, snapAngle, toLocal, toWorld,
  twoFinger, zoneAt, type DragCtx, type Edge, type HitShape, type Instrument,
} from "./model";

const inst = (o: Partial<Instrument> = {}): Instrument => ({ ...baseInstrument("ruler", { id: "a", page: "p1", at: [0, 0] }, 100, DEFAULT_PREFS), ...o });
const ctx = (o: Partial<DragCtx> = {}): DragCtx => ({ zoom: 1, scale: { unit: "cm", perMm: 1, cell: null }, snap: false, magnet: () => null, ...o });

describe("modèle des instruments (OH45, DA-1)", () => {
  it("toWorld et toLocal sont inverses ; angle 0 : axes de la page ; 90° : u vers le haut", () => {
    const i = inst({ x: 10, y: 20, angle: 37 });
    const [x, y] = toWorld(i, 30, -12);
    const [lu, lv] = toLocal(i, x, y);
    expect(lu).toBeCloseTo(30, 9);
    expect(lv).toBeCloseTo(-12, 9);
    expect(toWorld(inst(), 5, 3)).toEqual([5, 3]);
    const up = toWorld(inst({ angle: 90 }), 10, 0);
    expect(up[0]).toBeCloseTo(0, 9);
    expect(up[1]).toBeCloseTo(-10, 9);
  });
  it("snapAngle : aimanté à moins de 3° d'un multiple de 15°, coupé : brut, toujours dans [0, 360)", () => {
    expect(snapAngle(31, true)).toBe(30);
    expect(snapAngle(34, true)).toBe(34);
    expect(snapAngle(359, true)).toBe(0);
    expect(snapAngle(31, false)).toBe(31);
    expect(snapAngle(-15, false)).toBe(345);
    expect(normDeg(725)).toBe(5);
  });
  it("projectOn : segment borné à sa longueur ; arc borné à son étendue, extrémité la plus proche", () => {
    const seg: Edge = { kind: "segment", id: "s", a: [0, 0], b: [100, 0], n: [0, -1] };
    expect(projectOn(seg, 50, 7)).toEqual([50, 0]);
    expect(projectOn(seg, 150, 3)).toEqual([100, 0]);
    const arc: Edge = { kind: "arc", id: "r", c: [0, 0], r: 10, from: 0, to: 180 };
    const top = projectOn(arc, 0, -20);
    expect(top[0]).toBeCloseTo(0, 9);
    expect(top[1]).toBeCloseTo(-10, 9);
    const end = projectOn(arc, 5, 5);
    expect(end[0]).toBeCloseTo(10, 9);
    expect(end[1]).toBeCloseTo(0, 9);
  });
  it("nearestEdge : 16 dedans, 24 dehors, hors étendue refusé ; à égalité, l'instrument du dessus gagne", () => {
    const e1: Edge = { kind: "segment", id: "a:top", a: [0, 0], b: [100, 0], n: [0, -1] };
    const e2: Edge = { kind: "segment", id: "b:top", a: [0, 0], b: [100, 0], n: [0, -1] };
    expect(nearestEdge([{ id: "a", edges: [e1] }], 50, 10, 16, 24)?.distance).toBe(10);
    expect(nearestEdge([{ id: "a", edges: [e1] }], 50, -20, 16, 24)?.distance).toBe(20);
    expect(nearestEdge([{ id: "a", edges: [e1] }], 50, -30, 16, 24)).toBeNull();
    expect(nearestEdge([{ id: "a", edges: [e1] }], 50, 20, 16, 24)).toBeNull();
    expect(nearestEdge([{ id: "a", edges: [e1] }], 130, 0, 16, 24)).toBeNull();
    expect(nearestEdge([{ id: "a", edges: [e1] }, { id: "b", edges: [e2] }], 50, 4, 16, 24)?.instrument).toBe("b");
  });
  it("zoneAt : poignée avant bout avant corps ; hors de toute zone : null", () => {
    const shapes: HitShape[] = [
      { zone: "body", kind: "poly", pts: [[0, 0], [100, 0], [100, 50], [0, 50]] },
      { zone: "end-b", kind: "poly", pts: [[80, 0], [110, 0], [110, 50], [80, 50]] },
      { zone: "rotate", kind: "disc", c: [85, 25], r: 10 },
    ];
    expect(zoneAt(shapes, 20, 25)).toBe("body");
    expect(zoneAt(shapes, 105, 25)).toBe("end-b");
    expect(zoneAt(shapes, 85, 25)).toBe("rotate");
    expect(zoneAt(shapes, 200, 25)).toBeNull();
  });
  it("dragInstrument : corps aimanté par ctx.magnet ; poignée : angle dans le sens des maths, calé si demandé", () => {
    const moved = dragInstrument({}, inst(), "body", [0, 0], [7, 3], ctx({ magnet: () => [100, 100] }));
    expect([moved.x, moved.y]).toEqual([100, 100]);
    const free = dragInstrument({}, inst(), "body", [0, 0], [7, 3], ctx());
    expect([free.x, free.y]).toEqual([7, 3]);
    const turned = dragInstrument({}, inst(), "rotate", [10, 0], [0, -10], ctx());
    expect(turned.angle).toBeCloseTo(90, 9);
    const snapped = dragInstrument({}, inst(), "rotate", [10, 0], [10, -5.6], ctx({ snap: true }));
    expect(snapped.angle).toBe(30);
    const other = dragInstrument({ drag: (i) => ({ ...i, size: 42 }) }, inst(), "end-b", [0, 0], [1, 1], ctx());
    expect(other.size).toBe(42);
  });
  it("twoFinger : pivot au milieu des doigts, rotation sans agrandissement", () => {
    const i = twoFinger(inst({ x: 5, y: 20 }), [0, 0], [10, 0], [5, -5], [5, 5], false);
    expect(i.angle).toBeCloseTo(270, 9);
    expect(i.x).toBeCloseTo(-15, 9);
    expect(i.y).toBeCloseTo(0, 9);
    expect(i.size).toBe(100);
  });
  it("crisp : à dpr 2, un trait de 2 px tombe sur un demi-px CSS entier ; à dpr 1, au milieu d'un px", () => {
    expect((crisp(10.3, 2) * 2) % 1).toBe(0);
    expect(crisp(10.3, 1)).toBe(10.5);
  });
});
```

  `apps/web/src/instruments/units.test.ts` :

```ts
import { describe, expect, it } from "vitest";
import type { GridView } from "../core/api";
import { angleLabel, cellOf, lengthLabel, scaleFrom, ticksOf } from "./units";

const level = (o: Partial<GridView["levels"][number]> = {}) => ({ kind: "squares", spacingX: 50, spacingY: 50, originX: 0, originY: 0, color: "#000", line: "solid", lineWidth: 1, snap: true, visible: true, ...o });
const grid = (o: Partial<GridView> = {}, l = level()): GridView => ({ visible: true, snap: true, above: false, levels: [l], ...o });
const A4 = { unit: "mm" as const, perMm: 6.5, width: 1920, height: 1358 };
const FREE = { unit: "cases" as const, perMm: 1920 / 297, width: 1920, height: 1080 };

describe("unités des instruments (OH45, #4)", () => {
  it("cellOf : grille affichée à pas égaux ; cachée ou pas inégaux : null", () => {
    expect(cellOf(grid())).toBe(50);
    expect(cellOf(grid({ visible: false }))).toBeNull();
    expect(cellOf(grid({}, level({ spacingY: 30 })))).toBeNull();
    expect(cellOf(null)).toBeNull();
  });
  it("scaleFrom : A4 en cm ; page à grille en cases (cm au choix) ; sans grille, cm de la règle de l'export", () => {
    expect(scaleFrom(A4, null, null)).toEqual({ unit: "cm", perMm: 6.5, cell: null });
    expect(scaleFrom(FREE, grid(), null)).toEqual({ unit: "cases", perMm: FREE.perMm, cell: 50 });
    expect(scaleFrom(FREE, grid(), "cm").unit).toBe("cm");
    expect(scaleFrom(FREE, null, "cases").unit).toBe("cm");
    expect(scaleFrom(FREE, null, null)).toEqual({ unit: "cm", perMm: FREE.perMm, cell: null });
  });
  it("ticksOf : mm si deux traits sont à 4 px au moins, sinon demi-cm, sinon cm ; chiffres aux cm", () => {
    const s = { unit: "cm" as const, perMm: 6.5, cell: null };
    const fine = ticksOf(150 * 6.5, s, 1);
    expect(fine).toHaveLength(151);
    expect(fine.filter((t) => t.label !== null).map((t) => t.label)).toEqual(Array.from({ length: 16 }, (_, k) => String(k)));
    expect(ticksOf(150 * 6.5, s, 0.5)).toHaveLength(31);
    expect(ticksOf(150 * 6.5, s, 0.1)).toHaveLength(16);
    const cases = ticksOf(200, { unit: "cases", perMm: 6.5, cell: 50 }, 1);
    expect(cases.map((t) => t.label)).toEqual(["0", "1", "2", "3", "4"]);
  });
  it("lengthLabel : « 3,5 cm » au mm près, « 4 cases » ; angleLabel : degrés entiers", () => {
    expect(lengthLabel(35 * 6.5, { unit: "cm", perMm: 6.5, cell: null })).toBe("3,5 cm");
    expect(lengthLabel(200.2 * 6.5, { unit: "cm", perMm: 6.5, cell: null })).toBe("20 cm");
    expect(lengthLabel(200, { unit: "cases", perMm: 6.5, cell: 50 })).toBe("4 cases");
    expect(angleLabel(29.6)).toBe("30°");
  });
});
```

  `apps/web/src/instruments/kinds.test.ts` :

```ts
import { describe, expect, it } from "vitest";
import { INSTRUMENT_KINDS } from "./kinds";
import { DEFAULT_PREFS, INSTRUMENT_KIND_LIST } from "./model";

const scale = { unit: "cm" as const, perMm: 2, cell: null };
describe("registre des sortes (OH45, DA-5)", () => {
  it("quatre sortes, libellés français, clé = kind", () => {
    expect(Object.keys(INSTRUMENT_KINDS)).toEqual([...INSTRUMENT_KIND_LIST]);
    expect(INSTRUMENT_KIND_LIST.map((k) => INSTRUMENT_KINDS[k].label)).toEqual(["Règle", "Équerre", "Rapporteur", "Compas"]);
    for (const k of INSTRUMENT_KIND_LIST) expect(INSTRUMENT_KINDS[k].kind).toBe(k);
  });
  it("tailles par défaut : règle 15 cm, équerre 10 cm (45°) ou 8 cm (30° et 60°), rapporteur 6 cm, compas 4 cm", () => {
    const b = { id: "x", page: "p", at: [1, 2] as const };
    expect(INSTRUMENT_KINDS.ruler.create(b, scale, DEFAULT_PREFS).size).toBe(300);
    expect(INSTRUMENT_KINDS["set-square"].create(b, scale, DEFAULT_PREFS).size).toBe(200);
    expect(INSTRUMENT_KINDS["set-square"].create(b, scale, { ...DEFAULT_PREFS, square: "30-60" }).size).toBe(160);
    expect(INSTRUMENT_KINDS.protractor.create(b, scale, DEFAULT_PREFS).size).toBe(120);
    const c = INSTRUMENT_KINDS.compass.create(b, scale, DEFAULT_PREFS);
    expect([c.size, c.x, c.y, c.angle, c.page]).toEqual([80, 1, 2, 0, "p"]);
  });
});
```

- [ ] **Étape 5 : les voir rouges** — `~/.cache/tmp/oh45-vm.sh "cd apps/web && npx vitest run src/instruments src/engine/tools/grid-walk 2>&1 | tail -25"` :
  attendu `FAIL ` sur les trois fichiers (`Failed to resolve import "./model"`), `caseLabel accepte cm` vert.

- [ ] **Étape 6 : écrire `apps/web/src/instruments/model.ts`** :

```ts
// OH45 (DA-1 ; cadrage #1, #5, #10, #13, #14, #18) : modèle pur des instruments. Ni DOM ni moteur : géométrie en
// unités de la page, angles en degrés dans le sens des maths (inverse des aiguilles à l'écran, y vers le bas).
// Repère local d'un instrument : origine au point d'accroche (x, y), u = dirOf(angle), v = u tourné d'un quart de tour
// vers le bas de l'écran ; à 0°, u et v sont les axes de la page.
import { worldToScreen, type Camera } from "../engine/camera";
import { alignLine, lineWidthPx } from "../engine/render/grid-paint";
import { ROTATE_STEP_DEG, rotateAngle } from "../engine/tools/handles";

export type InstrumentKind = "ruler" | "set-square" | "protractor" | "compass";
export const INSTRUMENT_KIND_LIST: readonly InstrumentKind[] = Object.freeze(["ruler", "set-square", "protractor", "compass"]);
export type Pt = readonly [number, number];
export type SquareShape = "45" | "30-60";
export type TraceShape = "arc" | "sector" | "closed-arc";
export type MeasureUnit = "cm" | "cases";

export interface Instrument {
  readonly id: string;
  readonly kind: InstrumentKind;
  readonly page: string;
  /** Point d'accroche (pivot), unités de la page : zéro de la règle, sommet de l'angle droit, centre, pointe sèche. */
  readonly x: number;
  readonly y: number;
  /** Degrés, sens des maths, [0, 360). */
  readonly angle: number;
  /** Mesure principale, unités de la page : longueur, petit côté, rayon. */
  readonly size: number;
  /** Bord marqué (Entrée), index dans `edges()`. */
  readonly edge: number;
  readonly square: SquareShape;
  readonly half: boolean;
  /** Rapporteur : marque en degrés entiers. */
  readonly mark: number;
  readonly shape: TraceShape;
  /** null : l'unité de la page. */
  readonly unit: MeasureUnit | null;
}
export interface InstrumentPrefs {
  readonly snap: boolean;
  readonly square: SquareShape;
  readonly half: boolean;
  readonly shape: TraceShape;
  readonly unit: MeasureUnit | null;
}
export const DEFAULT_PREFS: InstrumentPrefs = Object.freeze({ snap: true, square: "45", half: true, shape: "arc", unit: null });
export interface InstrumentScale { readonly unit: MeasureUnit; readonly perMm: number; readonly cell: number | null }
export interface Geo { readonly zoom: number; readonly scale: InstrumentScale }
export type Edge =
  | { readonly kind: "segment"; readonly id: string; readonly a: Pt; readonly b: Pt; readonly n: Pt }
  | { readonly kind: "arc"; readonly id: string; readonly c: Pt; readonly r: number; readonly from: number; readonly to: number };
export interface EdgeHit { readonly instrument: string; readonly edge: Edge; readonly distance: number }
export type Zone = "body" | "rotate" | "end-a" | "end-b" | "mark" | "hinge" | "pencil" | "head" | "point";
export type HitShape =
  | { readonly zone: Zone; readonly kind: "poly"; readonly pts: readonly Pt[] }
  | { readonly zone: Zone; readonly kind: "disc"; readonly c: Pt; readonly r: number };
export interface DragCtx extends Geo {
  readonly snap: boolean;
  /** Aimant de la grille (`magnet.ts`) ; null : rien n'accroche. */
  magnet(x: number, y: number): Pt | null;
}
export interface PaintView extends Geo {
  readonly camera: Camera;
  readonly dpr: number;
  readonly chosen: boolean;
  /** Id du bord éclairé (trait guidé en cours), ou null. */
  readonly guidedEdge: string | null;
}
export type PaintClass = "body" | "tick" | "label" | "handle" | "edge-guided" | "outline" | "mark";
export type PaintPart =
  | { readonly tag: "path"; readonly d: string; readonly cls: PaintClass }
  | { readonly tag: "text"; readonly x: number; readonly y: number; readonly text: string; readonly rotate: number; readonly cls: PaintClass };
export interface PoseBase { readonly id: string; readonly page: string; readonly at: Pt }
export interface KindDef {
  readonly kind: InstrumentKind;
  readonly label: string;
  create(b: PoseBase, scale: InstrumentScale, prefs: InstrumentPrefs): Instrument;
  /** Bords qui guident le Stylo (#10) ; id `${instrument.id}:<nom>`. */
  edges(i: Instrument, geo: Geo): readonly Edge[];
  hitShapes(i: Instrument, geo: Geo): readonly HitShape[];
  /** Texte de la bulle (#19) ; `zone` : la zone du geste en cours, null au repos ou au clavier. */
  measure(i: Instrument, scale: InstrumentScale, zone: Zone | null): string;
  /** + et − (#30). */
  adjust(i: Instrument, dir: 1 | -1, scale: InstrumentScale): Instrument;
  /** Zones propres à la sorte ; corps, pointe et poignées de rotation sont communs (`dragInstrument`). */
  drag?(i0: Instrument, zone: Zone, from: Pt, to: Pt, ctx: DragCtx): Instrument;
  /** Entrée : points monde x, y, p ; null : rien à tracer. */
  trace(i: Instrument, geo: Geo): readonly number[] | null;
  paint(i: Instrument, view: PaintView): readonly PaintPart[];
}

/** Bande de capture d'un bord (#10), px d'écran : 16 dedans, 24 dehors. */
export const GUIDE_REACH_IN_PX = 16;
export const GUIDE_REACH_OUT_PX = 24;
/** Cible minimale d'une zone de prise (#5). */
export const TARGET_PX = 48;
/** Calage (#18) : à moins de 3° d'un multiple de 15°. */
export const SNAP_TOLERANCE_DEG = 3;
/** Priorité d'un appui (#5) : poignée ou pastille, puis bout, puis corps (la bande de tracé est laissée à la page). */
export const ZONE_PRIORITY: Readonly<Record<Zone, number>> = Object.freeze({ rotate: 0, mark: 0, hinge: 0, pencil: 0, head: 0, point: 0, "end-a": 1, "end-b": 1, body: 2 });

const RAD = Math.PI / 180;
export const normDeg = (a: number): number => ((a % 360) + 360) % 360;
export const dirOf = (deg: number): Pt => [Math.cos(deg * RAD), -Math.sin(deg * RAD)];
export const normalOf = (deg: number): Pt => {
  const [ux, uy] = dirOf(deg);
  return [-uy, ux];
};
/** Angle (sens des maths) de la direction (dx, dy) de la page. */
export const angleOf = (dx: number, dy: number): number => normDeg((Math.atan2(-dy, dx) * 180) / Math.PI);

export function toWorld(i: Pick<Instrument, "x" | "y" | "angle">, lu: number, lv: number): Pt {
  const [ux, uy] = dirOf(i.angle);
  return [i.x + lu * ux - lv * uy, i.y + lu * uy + lv * ux];
}
export function toLocal(i: Pick<Instrument, "x" | "y" | "angle">, x: number, y: number): Pt {
  const [ux, uy] = dirOf(i.angle);
  const dx = x - i.x;
  const dy = y - i.y;
  return [dx * ux + dy * uy, -dx * uy + dy * ux];
}
export function localRect(i: Pick<Instrument, "x" | "y" | "angle">, u0: number, v0: number, u1: number, v1: number): Pt[] {
  return [toWorld(i, u0, v0), toWorld(i, u1, v0), toWorld(i, u1, v1), toWorld(i, u0, v1)];
}
/** Points d'un arc de centre `c` (monde), de `from` à `to` degrés (sens des maths), un point tous les `stepDeg`. */
export function arcWorld(c: Pt, r: number, from: number, to: number, stepDeg = 2): Pt[] {
  const n = Math.max(1, Math.ceil(Math.abs(to - from) / stepDeg));
  const out: Pt[] = [];
  for (let k = 0; k <= n; k++) {
    const [dx, dy] = dirOf(from + ((to - from) * k) / n);
    out.push([c[0] + r * dx, c[1] + r * dy]);
  }
  return out;
}

export function baseInstrument(kind: InstrumentKind, b: PoseBase, size: number, prefs: InstrumentPrefs): Instrument {
  return { id: b.id, kind, page: b.page, x: b.at[0], y: b.at[1], angle: 0, size, edge: 0, square: prefs.square, half: prefs.half, mark: 0, shape: prefs.shape, unit: prefs.unit };
}

export function snapAngle(deg: number, on: boolean): number {
  const a = normDeg(deg);
  if (!on) return a;
  const k = Math.round(a / ROTATE_STEP_DEG) * ROTATE_STEP_DEG;
  return Math.abs(a - k) <= SNAP_TOLERANCE_DEG ? normDeg(k) : a;
}

/** Écart signé au bord (positif dehors) et vrai si le point tombe dans l'étendue du bord. */
export function edgeOffset(e: Edge, x: number, y: number): { readonly d: number; readonly within: boolean } {
  if (e.kind === "segment") {
    const bx = e.b[0] - e.a[0];
    const by = e.b[1] - e.a[1];
    const len2 = bx * bx + by * by;
    const t = len2 === 0 ? 0 : ((x - e.a[0]) * bx + (y - e.a[1]) * by) / len2;
    return { d: (x - e.a[0]) * e.n[0] + (y - e.a[1]) * e.n[1], within: t >= 0 && t <= 1 };
  }
  const rel = normDeg(angleOf(x - e.c[0], y - e.c[1]) - e.from);
  return { d: Math.hypot(x - e.c[0], y - e.c[1]) - e.r, within: rel <= e.to - e.from + 1e-9 };
}

/** Projection bornée à la longueur du bord (#10). */
export function projectOn(e: Edge, x: number, y: number): Pt {
  if (e.kind === "segment") {
    const bx = e.b[0] - e.a[0];
    const by = e.b[1] - e.a[1];
    const len2 = bx * bx + by * by;
    const t = len2 === 0 ? 0 : Math.min(1, Math.max(0, ((x - e.a[0]) * bx + (y - e.a[1]) * by) / len2));
    return [e.a[0] + t * bx, e.a[1] + t * by];
  }
  const span = e.to - e.from;
  let rel = normDeg(angleOf(x - e.c[0], y - e.c[1]) - e.from);
  if (rel > span) rel = rel - span < 360 - rel ? span : 0;
  const [dx, dy] = dirOf(e.from + rel);
  return [e.c[0] + e.r * dx, e.c[1] + e.r * dy];
}

/** Bord le plus proche dans sa bande ; à égalité, le dernier de la liste (l'instrument du dessus). */
export function nearestEdge(list: readonly { readonly id: string; readonly edges: readonly Edge[] }[], x: number, y: number, reachIn: number, reachOut: number): EdgeHit | null {
  let best: EdgeHit | null = null;
  for (const it of list) {
    for (const edge of it.edges) {
      const { d, within } = edgeOffset(edge, x, y);
      if (!within || d < -reachIn || d > reachOut) continue;
      const distance = Math.abs(d);
      if (best === null || distance <= best.distance) best = { instrument: it.id, edge, distance };
    }
  }
  return best;
}

export function insidePoly(pts: readonly Pt[], x: number, y: number): boolean {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i]!;
    const [xj, yj] = pts[j]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export function zoneAt(shapes: readonly HitShape[], x: number, y: number): Zone | null {
  let best: Zone | null = null;
  for (const s of shapes) {
    const hit = s.kind === "disc" ? Math.hypot(x - s.c[0], y - s.c[1]) <= s.r : insidePoly(s.pts, x, y);
    if (hit && (best === null || ZONE_PRIORITY[s.zone] < ZONE_PRIORITY[best])) best = s.zone;
  }
  return best;
}

/** Geste d'une zone, toujours depuis l'état de départ `i0` : corps et pointe déplacent (aimantés), poignée, tête et
 *  crayon tournent autour du point d'accroche (calés si `ctx.snap`) ; les autres zones vont à la sorte. */
export function dragInstrument(def: Pick<KindDef, "drag">, i0: Instrument, zone: Zone, from: Pt, to: Pt, ctx: DragCtx): Instrument {
  if (zone === "body" || zone === "point") {
    const nx = i0.x + to[0] - from[0];
    const ny = i0.y + to[1] - from[1];
    const [mx, my] = ctx.magnet(nx, ny) ?? [nx, ny];
    return { ...i0, x: mx, y: my };
  }
  if (zone === "rotate" || zone === "head" || zone === "pencil") {
    const turn = rotateAngle(i0.x, i0.y, from[0], from[1], to[0], to[1], false);
    return { ...i0, angle: snapAngle(i0.angle - turn, ctx.snap) };
  }
  return def.drag?.(i0, zone, from, to, ctx) ?? i0;
}

/** Deux doigts sur le même instrument (#13) : pivot au milieu des doigts, rotation et déplacement, aucun agrandissement. */
export function twoFinger(i0: Instrument, a0: Pt, b0: Pt, a1: Pt, b1: Pt, snap: boolean): Instrument {
  const m0: Pt = [(a0[0] + b0[0]) / 2, (a0[1] + b0[1]) / 2];
  const m1: Pt = [(a1[0] + b1[0]) / 2, (a1[1] + b1[1]) / 2];
  const turn = ((Math.atan2(b1[1] - a1[1], b1[0] - a1[0]) - Math.atan2(b0[1] - a0[1], b0[0] - a0[0])) * 180) / Math.PI;
  const angle = snapAngle(i0.angle - turn, snap);
  const t = (i0.angle - angle) * RAD;
  const dx = i0.x - m0[0];
  const dy = i0.y - m0[1];
  return { ...i0, angle, x: m1[0] + dx * Math.cos(t) - dy * Math.sin(t), y: m1[1] + dx * Math.sin(t) + dy * Math.cos(t) };
}

/** Netteté (design § 10) : coordonnée CSS d'un trait de `lineWidthPx(dpr)` px physiques posée sur la grille des pixels. */
export const crisp = (v: number, dpr: number): number => alignLine(v * dpr, lineWidthPx(dpr)) / dpr;
export const squareAngle = (deg: number): boolean => Math.abs(normDeg(deg) % 90) < 1e-9;

/** Chemin SVG en px d'écran de points monde ; `sharp` (angle multiple de 90°) : coordonnées posées par `crisp`. */
export function screenPath(cam: Camera, pts: readonly Pt[], closed: boolean, sharp: boolean, dpr: number): string {
  const parts = pts.map(([x, y], k) => {
    const [sx, sy] = worldToScreen(cam, x, y);
    const px = sharp ? crisp(sx, dpr) : sx;
    const py = sharp ? crisp(sy, dpr) : sy;
    return `${k === 0 ? "M" : "L"}${px.toFixed(2)} ${py.toFixed(2)}`;
  });
  return parts.join(" ") + (closed ? " Z" : "");
}
```

- [ ] **Étape 7 : écrire `apps/web/src/instruments/units.ts`** :

```ts
// OH45 (#4, #5, #19) : unité des graduations, graduations, textes de mesure. Convention du panneau de grille : A4 en
// cm et mm ; page à grille affichée (pas X = pas Y) en cases, cm au choix ; sans grille, cm de la règle de l'export.
import type { GridView, PageView } from "../core/api";
import { MIN_GRID_PX } from "../engine/render/grid-paint";
import { caseLabel } from "../engine/tools/grid-walk";
import { gridScaleOf, type GridScale } from "../grid-edit";
import type { InstrumentScale, MeasureUnit } from "./model";

export function cellOf(grid: GridView | null): number | null {
  if (grid === null || !grid.visible) return null;
  const l = grid.levels.find((v) => v.visible && v.spacingX > 0 && v.spacingX === v.spacingY);
  return l === undefined ? null : l.spacingX;
}

export function scaleFrom(g: GridScale, grid: GridView | null, prefer: MeasureUnit | null): InstrumentScale {
  const cell = cellOf(grid);
  const wanted: MeasureUnit = g.unit === "mm" ? (prefer ?? "cm") : (prefer ?? (cell !== null ? "cases" : "cm"));
  return { unit: wanted === "cases" && cell !== null ? "cases" : "cm", perMm: g.perMm, cell };
}

export function scaleOf(page: PageView | null, prefer: MeasureUnit | null): InstrumentScale {
  return scaleFrom(gridScaleOf(page), page?.grid ?? null, prefer);
}

export interface Tick {
  /** Abscisse le long du bord gradué, unités de la page. */
  readonly at: number;
  /** 0 : cm ou case (long, chiffré) ; 1 : demi-cm ; 2 : mm. */
  readonly level: 0 | 1 | 2;
  readonly label: string | null;
}

export function ticksOf(length: number, scale: InstrumentScale, zoom: number): readonly Tick[] {
  const out: Tick[] = [];
  if (scale.unit === "cases" && scale.cell !== null) {
    for (let k = 0; k * scale.cell <= length + 1e-9; k++) out.push({ at: k * scale.cell, level: 0, label: String(k) });
    return out;
  }
  const mm = scale.perMm;
  const showMm = mm * zoom >= MIN_GRID_PX;
  const showHalf = 5 * mm * zoom >= MIN_GRID_PX;
  for (let n = 0; n * mm <= length + 1e-9; n++) {
    if (n % 10 === 0) out.push({ at: n * mm, level: 0, label: String(n / 10) });
    else if (n % 5 === 0 && showHalf) out.push({ at: n * mm, level: 1, label: null });
    else if (showMm) out.push({ at: n * mm, level: 2, label: null });
  }
  return out;
}

export const mmToWorld = (scale: InstrumentScale, mm: number): number => mm * scale.perMm;

/** « 3,5 cm » (au mm près) ou « 4 cases » (au centième). */
export function lengthLabel(world: number, scale: InstrumentScale): string {
  if (scale.unit === "cases" && scale.cell !== null) return caseLabel(world / scale.cell, "case");
  return caseLabel(Math.round(world / scale.perMm) / 10, "cm");
}
export const angleLabel = (deg: number): string => `${Math.round(deg)}°`;
```

- [ ] **Étape 8 : écrire les quatre amorces et le registre.**
  `apps/web/src/instruments/ruler.ts` :

```ts
// OH45 (#20) : Règle. Amorce de T1 (création, mesure) ; T6 la remplit (bords, zones, allongement, dessin).
import { baseInstrument, type KindDef } from "./model";
import { lengthLabel, mmToWorld } from "./units";

export const RULER_DEFAULT_MM = 150;
export const RULER: KindDef = {
  kind: "ruler",
  label: "Règle",
  create: (b, scale, prefs) => baseInstrument("ruler", b, mmToWorld(scale, RULER_DEFAULT_MM), prefs),
  edges: () => [],
  hitShapes: () => [],
  measure: (i, scale) => lengthLabel(i.size, scale),
  adjust: (i) => i,
  trace: () => null,
  paint: () => [],
};
```

  `apps/web/src/instruments/set-square.ts` :

```ts
// OH45 (#21) : Équerre. Amorce de T1 ; T7 la remplit.
import { baseInstrument, normDeg, type KindDef } from "./model";
import { angleLabel, mmToWorld } from "./units";

export const SQUARE_45_MM = 100;
export const SQUARE_30_60_MM = 80;
export const SET_SQUARE: KindDef = {
  kind: "set-square",
  label: "Équerre",
  create: (b, scale, prefs) => baseInstrument("set-square", b, mmToWorld(scale, prefs.square === "45" ? SQUARE_45_MM : SQUARE_30_60_MM), prefs),
  edges: () => [],
  hitShapes: () => [],
  measure: (i) => angleLabel(normDeg(i.angle)),
  adjust: (i) => i,
  trace: () => null,
  paint: () => [],
};
```

  `apps/web/src/instruments/protractor.ts` :

```ts
// OH45 (#22) : Rapporteur. Amorce de T1 ; T8 le remplit.
import { baseInstrument, type KindDef } from "./model";
import { angleLabel, mmToWorld } from "./units";

export const PROTRACTOR_MM = 60;
export const PROTRACTOR: KindDef = {
  kind: "protractor",
  label: "Rapporteur",
  create: (b, scale, prefs) => baseInstrument("protractor", b, mmToWorld(scale, PROTRACTOR_MM), prefs),
  edges: () => [],
  hitShapes: () => [],
  measure: (i) => angleLabel(i.mark),
  adjust: (i) => i,
  trace: () => null,
  paint: () => [],
};
```

  `apps/web/src/instruments/compass.ts` :

```ts
// OH45 (#23) : Compas. Amorce de T1 ; T9 le remplit.
import { baseInstrument, type KindDef } from "./model";
import { lengthLabel, mmToWorld } from "./units";

export const COMPASS_DEFAULT_MM = 40;
export const COMPASS: KindDef = {
  kind: "compass",
  label: "Compas",
  create: (b, scale, prefs) => baseInstrument("compass", b, mmToWorld(scale, COMPASS_DEFAULT_MM), prefs),
  edges: () => [],
  hitShapes: () => [],
  measure: (i, scale) => lengthLabel(i.size, scale),
  adjust: (i) => i,
  trace: () => null,
  paint: () => [],
};
```

  `apps/web/src/instruments/kinds.ts` :

```ts
// OH45 (DA-5) : registre des sortes ; un instrument neuf = un fichier et une ligne ici.
import { COMPASS } from "./compass";
import type { InstrumentKind, KindDef } from "./model";
import { PROTRACTOR } from "./protractor";
import { RULER } from "./ruler";
import { SET_SQUARE } from "./set-square";

export const INSTRUMENT_KINDS: Readonly<Record<InstrumentKind, KindDef>> = Object.freeze({
  ruler: RULER,
  "set-square": SET_SQUARE,
  protractor: PROTRACTOR,
  compass: COMPASS,
});
export const defOf = (kind: InstrumentKind): KindDef => INSTRUMENT_KINDS[kind];
```

- [ ] **Étape 9 : les voir verts** — `~/.cache/tmp/oh45-vm.sh "cd apps/web && npx vitest run src/instruments src/engine/tools/grid-walk 2>&1 | tail -25"` :
  attendu `Tests  N passed` (au moins 15 tests neufs), aucun `FAIL `. Puis le typage (commande de la section) : aucune ligne `error TS`.

- [ ] **Étape 10 : commit** —
  `~/.cache/tmp/oh45-vm.sh "git add apps/web/src/instruments/model.ts apps/web/src/instruments/units.ts apps/web/src/instruments/kinds.ts apps/web/src/instruments/ruler.ts apps/web/src/instruments/set-square.ts apps/web/src/instruments/protractor.ts apps/web/src/instruments/compass.ts apps/web/src/instruments/model.test.ts apps/web/src/instruments/units.test.ts apps/web/src/instruments/kinds.test.ts apps/web/src/engine/tools/grid-walk.ts apps/web/src/engine/tools/grid-walk.test.ts && git commit -m 'feat(instruments): add pure model, units and kind registry' -m 'Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>'"`.

<a id="tache-t2"></a>
### Tâche T2 — Moteur : étapes hors document dans la pile

**Objectif :** Ctrl+Z et Ctrl+Y défont et refont la pose, le déplacement, la rotation d'un instrument dans l'ordre réel,
entre deux traits du cœur, sans toucher `history.rs` : une étape hors document s'empile dans la pile TS des lots du
moteur ; une étape d'instrument masque Rétablir du cœur jusqu'à la prochaine écriture du cœur ; Annuler une étape
d'une autre page montre d'abord cette page. Cadrage #7, #8, #9 ; DA-2 ; H2-2, H2-10.

**Fichiers :**
- Modifier : `apps/web/src/engine/engine.ts` — interface `Engine` (`:221-390`), `state()` (`:648-660`, `canUndo`,
  `canRedo`), lots et `trackSteps` (`:870-889`), `history` (`:944-978`), objet rendu (près de `undo: () => history("undo")`, `:1468`).
- Modifier (test) : `apps/web/src/engine/engine.test.ts` (nouveau `describe` en fin de fichier).

**Interfaces :**
- Consomme : rien d'une autre tâche (T1 n'est pas importé par le moteur).
- Réutilise (étendu) : `apps/web/src/engine/engine.ts:876` (`undoLots`, `redoLots`, `interface Lot`), `:944` (`history`), `:880` (`trackSteps`), `:815` (`followPages` / `switchTo`) — même continuité par `doc.version()`.
- Produit : `export interface SideStep { readonly page: string; undo(): void; redo(): void }` ;
  `Engine.pushSideStep(step: SideStep): void` (émet l'état) ; `EngineState.canUndo` vrai si une étape hors document
  est au sommet ; `EngineState.canRedo` faux tant que Rétablir du cœur est masqué.

**Patron à ne pas reprendre :** une deuxième pile à côté de celle du moteur, ou un « vider le rétablir » ajouté à
`crates/roomboard-core/src/history.rs` (le cœur ne bouge pas, GC9) ; et appeler `doc.redo()` quand la pile des lots est
vide alors qu'une étape d'instrument a été empilée depuis (le trait annulé reviendrait après un déplacement de règle).
**Chemin de référence :** `apps/web/src/engine/engine.ts:870-942` (`Lot`, `trackSteps`, `lotWidthFor`, `moveLot`) et
`:944-978` (`history`) : la nouvelle sorte de lot suit la même continuité (`at` = version du document qu'elle laisse).

**Test et commande bornée :**
`~/.cache/tmp/oh45-vm.sh "cd apps/web && npx vitest run src/engine/engine.test.ts -t 'OH45' 2>&1 | tail -25"` —
preuve : `Tests  N passed` avec N ≥ 5 (noms `OH45 (DA-2)` présents), aucun `FAIL `. Puis la suite web entière
`~/.cache/tmp/oh45-vm.sh "cd apps/web && npx vitest run 2>&1 | tail -15"` : aucun `FAIL ` (tests à garder verts :
`engine.test.ts`, `zone-s6-banc.test.ts`, `router.test.ts`, `pen.test.ts`, `fading-ink.test.ts`). Typage : commande GC3,
aucune ligne `error TS`.

**Contraintes (recopiées de Global Constraints) :**
- GC1 — Une tâche à la fois : un seul sous-agent, copie d'édition `/Users/jeromedenis/.cache/tmp/oh45-mac` ; rien ne compile ni ne teste sur le Mac.
- GC2 — Tests et builds sur la VM seulement, par `~/.cache/tmp/oh45-vm.sh "<commande>"` ; module Wasm déjà là, aucun rebuild Rust ; jamais `CARGO_TARGET_DIR`.
- GC3 — Commandes bornées (`| tail -25`, `| tail -15`) ; échec : `FAIL `, `error TS`, code non nul.
- GC4 — Commit sur la VM par la tâche, fichiers un par un, message en anglais, `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; jamais `git add -A`, `.`, `commit -a` ; aucun push.
- GC5 — TDD : rouge montré, puis vert ; aucun test désactivé ni sauté, aucun délai ni seuil relevé.
- GC9 — `crates/` intact (`history.rs` non touché), aucune dépendance nouvelle, aucun service distant.
- GC10 — Rapport : sorties rouge et verte, typage, hash du commit, ligne `Réutilisation :`.

**Interdits :** ne toucher ni `history.rs`, ni `api.ts`, ni le Wasm ; aucun changement de comportement quand
`pushSideStep` n'est jamais appelé (DA-2, repli) ; ne pas modifier les tests existants.

**Terminé quand :** les cinq tests `OH45 (DA-2)` passent, la suite web entière est verte, le commit est fait.

**Étapes :**

- [ ] **Étape 1 : écrire les tests rouges** — à la fin de `apps/web/src/engine/engine.test.ts` :

```ts
describe("moteur — OH45 (DA-2) : étapes hors document", () => {
  const side = (log: string[], name: string, page: string) => ({ page, undo: () => void log.push(`${name}.undo`), redo: () => void log.push(`${name}.redo`) });
  const stroke = (engine: ReturnType<typeof setup>["engine"]): void => {
    engine.sink.begin(1, "pen", [sample]);
    engine.sink.close(1, "end");
  };
  it("OH45 (DA-2) : pose, trait, déplacement : Ctrl+Z trois fois dans l'ordre réel, Ctrl+Y trois fois", () => {
    const { engine } = setup();
    const log: string[] = [];
    const page = engine.state().page;
    engine.pushSideStep(side(log, "pose", page));
    stroke(engine);
    engine.pushSideStep(side(log, "move", page));
    expect(engine.state()).toMatchObject({ elementCount: 1, canUndo: true, canRedo: false });
    engine.undo();
    expect(log).toEqual(["move.undo"]);
    expect(engine.state().elementCount).toBe(1);
    engine.undo();
    expect(engine.state().elementCount).toBe(0);
    expect(log).toEqual(["move.undo"]);
    engine.undo();
    expect(log).toEqual(["move.undo", "pose.undo"]);
    expect(engine.state().canUndo).toBe(false);
    engine.redo();
    expect(log.at(-1)).toBe("pose.redo");
    engine.redo();
    expect(engine.state().elementCount).toBe(1);
    engine.redo();
    expect(log.at(-1)).toBe("move.redo");
    expect(engine.state().canRedo).toBe(false);
  });
  it("OH45 (DA-2) : une étape d'instrument masque Rétablir du cœur jusqu'à la prochaine écriture", () => {
    const { engine } = setup();
    const log: string[] = [];
    const page = engine.state().page;
    stroke(engine);
    engine.undo();
    expect(engine.state()).toMatchObject({ elementCount: 0, canRedo: true });
    engine.pushSideStep(side(log, "move", page));
    expect(engine.state().canRedo).toBe(false);
    engine.redo();
    expect(engine.state().elementCount).toBe(0);
    expect(log).toEqual([]);
    engine.undo();
    expect(log).toEqual(["move.undo"]);
    expect(engine.state().canRedo).toBe(true);
    engine.redo();
    expect(log).toEqual(["move.undo", "move.redo"]);
    expect(engine.state().canRedo).toBe(false);
    engine.redo();
    expect(engine.state().elementCount).toBe(0);
    stroke(engine);
    expect(engine.state().elementCount).toBe(1);
  });
  it("OH45 (DA-2, #9) : Annuler une étape d'une autre page montre d'abord cette page", () => {
    const { engine, doc } = setup();
    const log: string[] = [];
    const first = engine.state().page;
    engine.addPage();
    const second = doc.pageIds()[1]!;
    while (engine.state().pageIndex > 0) engine.prevPage();
    engine.pushSideStep(side(log, "pose", first));
    engine.nextPage();
    expect(engine.state().page).toBe(second);
    engine.undo();
    expect(log).toEqual(["pose.undo"]);
    expect(engine.state().page).toBe(first);
  });
  it("OH45 (DA-2) : une écriture hors commit jette les étapes d'instrument", () => {
    const { engine, doc } = setup();
    const log: string[] = [];
    engine.pushSideStep(side(log, "pose", engine.state().page));
    doc.apply({ type: "CommitStroke", page: engine.state().page, points: new Float32Array([0, 0, 0.5, 9, 9, 0.5]), style: PEN });
    expect(() => engine.undo()).not.toThrow();
    expect(() => engine.redo()).not.toThrow();
    expect(log).toEqual([]);
  });
  it("OH45 (DA-2) : sur un document vide, une seule étape d'instrument rend Annuler actif et émet l'état", () => {
    const { engine } = setup();
    const seen: boolean[] = [];
    engine.onState((s) => void seen.push(s.canUndo));
    expect(engine.state().canUndo).toBe(false);
    engine.pushSideStep(side([], "pose", engine.state().page));
    expect(engine.state().canUndo).toBe(true);
    expect(seen.at(-1)).toBe(true);
  });
});
```

- [ ] **Étape 2 : les voir rouges** — commande de la section : attendu `FAIL ` (`engine.pushSideStep is not a function`).

- [ ] **Étape 3 : interface** — dans `export interface Engine` (`engine.ts:221`), après `redo(): void;` :

```ts
  /** OH45 (DA-2) : empile une étape hors document (instrument) à la version courante ; Ctrl+Z la défait dans l'ordre
   *  réel, mêlée aux lots du cœur ; elle masque Rétablir du cœur jusqu'à la prochaine écriture. */
  pushSideStep(step: SideStep): void;
```

  et, au niveau du module (près de `export interface WheelInput`, `:97`) :

```ts
/** OH45 (DA-2) : étape hors document (pose, déplacement, réglage d'un instrument) ; `page` : la page où elle a lieu. */
export interface SideStep {
  readonly page: string;
  undo(): void;
  redo(): void;
}
```

- [ ] **Étape 4 : lots et suivi** — remplacer la déclaration des lots et `trackSteps` (`engine.ts:874-889`) :

```ts
  interface Lot { at: number; width: number; side?: SideStep }
  const undoLots: Lot[] = [];
  const redoLots: Lot[] = [];
  let lotWidth = 1;
  /** OH45 (DA-2) : une étape d'instrument a été empilée depuis la dernière écriture du cœur ; le cœur garde alors une
   *  pile de rétablir que le moteur ne doit plus rejouer (history.rs n'a que `clear()`). */
  let coreRedoMasked = false;

  function trackSteps(v0: number): void {
    const width = lotWidth;
    lotWidth = 1;
    const v = doc.version();
    if (v === v0) return;
    coreRedoMasked = false;
    // Continuité : le sommet doit finir à `v0`, sinon une écriture hors `commit` s'est glissée entre les deux.
    const top = undoLots[undoLots.length - 1];
    if (top !== undefined && top.at !== v0) undoLots.length = 0;
    undoLots.push({ at: v, width });
    redoLots.length = 0;
  }

  function pushSideStep(step: SideStep): void {
    const v = doc.version();
    const top = undoLots[undoLots.length - 1];
    if (top !== undefined && top.at !== v) undoLots.length = 0;
    undoLots.push({ at: v, width: 0, side: step });
    redoLots.length = 0;
    coreRedoMasked = true;
    emit();
  }

  /** OH45 : étape hors document au sommet de la pile `which`, encore en continuité avec le document. */
  function sideOnTop(which: "undo" | "redo"): Lot | null {
    const mine = which === "undo" ? undoLots : redoLots;
    const top = mine[mine.length - 1];
    return top?.side !== undefined && top.at === doc.version() ? top : null;
  }
```

- [ ] **Étape 5 : `history`** — dans `function history(which)` (`engine.ts:944`), juste après le bloc du tracé ouvert
  (`if (tool === "trace" && traceTool.drafting()) { … return; }`) :

```ts
    // OH45 (DA-2) : étape d'instrument au sommet : elle seule est défaite ou refaite ; sa page est montrée d'abord (#9).
    const sideLot = sideOnTop(which);
    if (sideLot !== null) {
      const step = sideLot.side!;
      lastDeleted = null;
      if (step.page !== pageId && doc.pageIds().includes(step.page)) switchTo(step.page);
      (which === "undo" ? undoLots : redoLots).pop();
      (which === "undo" ? redoLots : undoLots).push(sideLot);
      if (which === "undo") step.undo();
      else step.redo();
      requestScene();
      emit();
      return;
    }
    // OH45 : Rétablir du cœur masqué (aucun lot à refaire, une étape d'instrument depuis la dernière écriture).
    if (which === "redo" && coreRedoMasked && redoLots.length === 0) return;
```

- [ ] **Étape 6 : `state()`** — remplacer les deux lignes `canUndo` et `canRedo` (`engine.ts:656-657`) :

```ts
      // OG71 (D17) : tracé ouvert, le bouton Annuler retire le dernier point : il reste actif sur un document vide.
      // OH45 (DA-2) : une étape d'instrument au sommet compte ; Rétablir du cœur masqué ne compte pas.
      canUndo: doc.canUndo() || sideOnTop("undo") !== null || (tool === "trace" && traceTool.drafting()),
      canRedo: sideOnTop("redo") !== null || (redoLots.length > 0 || !coreRedoMasked ? doc.canRedo() : false),
```

- [ ] **Étape 7 : objet rendu** — à côté de `undo: () => history("undo"),` (`engine.ts:1468`), ajouter `pushSideStep,`.
  Si `switchTo` est déclarée après `history` sous un autre nom, appeler la fonction que `followPages` (`:815-829`)
  utilise pour montrer une page ; aucune autre.

- [ ] **Étape 8 : les voir verts** — commande de la section (`-t 'OH45'`), puis la suite web entière et le typage :
  aucun `FAIL `, aucune ligne `error TS`.

- [ ] **Étape 9 : commit** —
  `~/.cache/tmp/oh45-vm.sh "git add apps/web/src/engine/engine.ts apps/web/src/engine/engine.test.ts && git commit -m 'feat(engine): interleave off-document steps with core undo lots' -m 'Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>'"`.

<a id="tache-t3"></a>
### Tâche T3 — Moteur : trait guidé et tracé dédié

**Objectif :** (a) un trait du Stylo commencé dans la bande d'un bord d'instrument suit ce bord : une source posée
par la couche rend, au début du geste, un guide qui projette chaque point et chaque point prédit ; sans source, le
chemin du trait est identique à l'octet ; (b) une entrée dédiée écrit l'arc, le cercle ou le secteur d'un instrument
en encre ordinaire (une CommitStroke, une étape), refusée tant que la pipette, le rognage ou l'orbite sont ouverts.
Cadrage #10, #11, #12, #8 ; DA-3, DA-4 ; H2-11.

**Fichiers :**
- Modifier : `apps/web/src/engine/engine.ts` — import de `lookFrom` (`:19`), interface `Engine`, puits des gestes
  `sink.begin` (`:1233-1275`), nouvelles fonctions près des décorateurs (`:1150-1229`), objet rendu.
- Modifier (test) : `apps/web/src/engine/engine.test.ts` (nouveau `describe` ; ajouter `screenToWorld` à l'import de `./camera`, `:6`).

**Interfaces :**
- Consomme (T2) : rien de T2 dans le code ; même fichier, tâche suivante.
- Réutilise (étendu) : `apps/web/src/engine/engine.ts:1150` (`missedOrbit`), `:1203` (`linkTap`) — patron d'enveloppe d'outil ; `:1233` (`sink.begin`).
- Réutilise (étendu) : `apps/web/src/engine/engine.ts:867` (`run`), `:461` (style courant `item`) ; `crates/roomboard-core/src/commands.rs:67` (`CommitStroke`, lu, non modifié).
- Réutilise : `apps/web/src/core/look.ts:129` — `lookFrom({ strokeStyle: "solid", roughness: 0, roundness: "sharp", opacity, variability }, null)` (même aspect que `pen.ts:97`).
- Produit :
  - `export interface StrokeGuide { project(s: InputSample): InputSample; done?(): void }`
  - `export type StrokeGuideSource = (pointerId: number, at: InputSample, pointerType: string) => StrokeGuide | null`
  - `Engine.setStrokeGuide(fn: StrokeGuideSource | null): void` ; `Engine.guided(pointerId: number): boolean`
  - `Engine.commitTrace(points: readonly number[]): Change | null` (points monde `x, y, p` ; null si moins de 2 points ou `traceBlocked()`)
  - `Engine.traceStyle(): { readonly color: string; readonly width: number }` ; `Engine.traceBlocked(): boolean`

**Patron à ne pas reprendre :** tracer l'arc du compas en rejouant un geste synthétique par `engine.sink` : il serait
pris par la pipette armée (`engine.ts:1240-1246`), l'orbite ou le rognage (`:1257-1273`), logé dans une case de tableau
(`cellOfStroke`, `pen.ts:133`) ou effacé en encre éphémère (`pen.ts:120-129`). Et guider le trait dans `pen.ts` ou dans le
routeur : ni l'un ni l'autre ne change (cadrage § 3).
**Chemin de référence :** `apps/web/src/engine/engine.ts:1150-1229` (décorateurs `missedOrbit`, `linkTap` : un
`GestureTool` qui enveloppe l'outil courant) et `apps/web/src/engine/tools/pen.ts:90-139` (forme de la CommitStroke).

**Test et commande bornée :**
`~/.cache/tmp/oh45-vm.sh "cd apps/web && npx vitest run src/engine/engine.test.ts -t 'OH45' 2>&1 | tail -25"` —
preuve : `Tests  N passed` avec N ≥ 11 (5 de T2, ≥ 6 `OH45 (DA-3, DA-4)`), aucun `FAIL `. Puis
`~/.cache/tmp/oh45-vm.sh "cd apps/web && npx vitest run src/engine 2>&1 | tail -15"` : `zone-s6-banc.test.ts`,
`router.test.ts`, `pen.test.ts`, `fading-ink.test.ts` verts (empreinte S6 inchangée). Typage : commande GC3.

**Contraintes (recopiées de Global Constraints) :**
- GC1 — Une tâche à la fois : un seul sous-agent, copie d'édition `/Users/jeromedenis/.cache/tmp/oh45-mac` ; rien ne compile ni ne teste sur le Mac.
- GC2 — Tests et builds sur la VM seulement, par `~/.cache/tmp/oh45-vm.sh "<commande>"` ; module Wasm déjà là, aucun rebuild Rust ; jamais `CARGO_TARGET_DIR`.
- GC3 — Commandes bornées ; échec : `FAIL `, `error TS`, code non nul.
- GC4 — Commit sur la VM par la tâche, fichiers un par un, message en anglais, `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; jamais `git add -A`, `.`, `commit -a` ; aucun push.
- GC5 — TDD : rouge montré, puis vert ; aucun test désactivé ni sauté, aucun délai ni seuil relevé.
- GC9 — `crates/` intact, aucune commande neuve du cœur, aucune dépendance nouvelle.
- GC10 — Rapport : sorties rouge et verte, typage, hash du commit, lignes `Réutilisation :`.

**Interdits :** ne pas toucher `pen.ts`, `router.ts`, `sampler.ts`, `fading-ink.ts`, `ink-trail.ts` ; aucun coût sur le
chemin du trait quand aucune source n'est posée (une comparaison à `null`, rien d'autre) ; aucune modification des
tests existants.

**Terminé quand :** les tests `OH45 (DA-3, DA-4)` passent, les tests du dossier `src/engine` sont verts, commit fait.

**Étapes :**

- [ ] **Étape 1 : écrire les tests rouges** — à la fin de `apps/web/src/engine/engine.test.ts` (et `screenToWorld`
  ajouté à `import { fitFor, fitWidth, worldToScreen, type Camera } from "./camera";`) :

```ts
describe("moteur — OH45 (DA-3, DA-4) : trait guidé et tracé dédié", () => {
  const at = (x: number, y: number): InputSample => ({ x, y, pressure: 0.5, tiltX: 0, tiltY: 0, t: 0 });
  type Stroke = Extract<Command, { type: "CommitStroke" }>;
  function realPen(inkFade: InkFade = "off", ephemeralInk?: boolean) {
    const frames = new Frames();
    const renderer = new FakeRenderer();
    const doc = fakeCore.blank();
    const engine = createEngine({
      doc,
      renderer,
      frames,
      itemStyle: { ...DEFAULT_ITEM_STYLE, inkFade },
      ...(ephemeralInk === undefined ? {} : { ephemeralInk }),
      tools: { pen: createPenTool, eraser: (ctx) => createEraserTool(ctx) },
    });
    engine.resize(1280, 720, 1);
    frames.tick();
    const apply = vi.spyOn(doc, "apply");
    const strokes = (): Stroke[] => apply.mock.calls.map(([c]) => c).filter((c): c is Stroke => c.type === "CommitStroke");
    const wavy = (id = 1, tool: "pen" | "eraser" = "pen"): void => {
      engine.sink.begin(id, tool, [at(100, 110)], "touch");
      engine.sink.extend(id, [at(140, 96), at(180, 112), at(220, 94), at(260, 108)], [at(280, 90)]);
      engine.sink.close(id, "end");
    };
    return { doc, engine, strokes, wavy };
  }
  it("OH45 (DA-3) : sans source, ou source qui rend null : mêmes points, à l'octet", () => {
    const a = realPen();
    a.wavy();
    const b = realPen();
    b.engine.setStrokeGuide(() => null);
    b.wavy();
    expect(a.strokes()).toHaveLength(1);
    expect([...b.strokes()[0]!.points]).toEqual([...a.strokes()[0]!.points]);
  });
  it("OH45 (DA-3) : source posée : chaque point projeté, guide demandé une fois, done une fois", () => {
    const { engine, strokes } = realPen();
    const done = vi.fn();
    const seen: string[] = [];
    engine.setStrokeGuide((id, s, type) => {
      seen.push(`${id}:${type}:${s.x},${s.y}`);
      return { project: (p) => ({ ...p, y: 100 }), done };
    });
    engine.sink.begin(1, "pen", [at(100, 110)], "touch");
    expect(engine.guided(1)).toBe(true);
    engine.sink.extend(1, [at(140, 96), at(180, 112)], [at(200, 90)]);
    engine.sink.close(1, "end");
    expect(engine.guided(1)).toBe(false);
    expect(done).toHaveBeenCalledTimes(1);
    expect(seen).toEqual(["1:touch:100,110"]);
    const pts = strokes()[0]!.points;
    const y = screenToWorld(engine.camera(), 0, 100)[1];
    for (let k = 1; k < pts.length; k += 3) expect(pts[k]).toBeCloseTo(y, 3);
  });
  it("OH45 (DA-3) : trait guidé abandonné (second doigt) : done appelé, rien d'écrit", () => {
    const { engine, strokes } = realPen();
    const done = vi.fn();
    engine.setStrokeGuide(() => ({ project: (p) => p, done }));
    engine.sink.begin(1, "pen", [at(100, 110)], "touch");
    engine.sink.close(1, "abort");
    expect(done).toHaveBeenCalledTimes(1);
    expect(engine.guided(1)).toBe(false);
    expect(strokes()).toHaveLength(0);
  });
  it("OH45 (DA-3) : la gomme près d'un bord n'est pas guidée", () => {
    const { engine, wavy } = realPen();
    const source = vi.fn(() => ({ project: (p: InputSample) => p }));
    engine.setStrokeGuide(source);
    wavy(1, "eraser");
    expect(source).not.toHaveBeenCalled();
    expect(engine.guided(1)).toBe(false);
  });
  it("OH45 (DA-4) : commitTrace : une CommitStroke au style du Stylo, une étape, encre ordinaire même en éphémère", () => {
    const { engine, strokes, doc } = realPen("3", true);
    engine.setItemStyle({ color: "#1d4ed8", width: 6 });
    const v = doc.version();
    expect(engine.commitTrace([0, 0, 0.5, 10, 0, 0.5, 20, 0, 0.5])).not.toBeNull();
    expect(doc.version()).not.toBe(v);
    expect(strokes()).toHaveLength(1);
    expect(strokes()[0]).toMatchObject({ page: engine.state().page, style: { color: "#1d4ed8", width: 6 } });
    expect(strokes()[0]).not.toHaveProperty("cell");
    expect([...strokes()[0]!.points]).toEqual([0, 0, 0.5, 10, 0, 0.5, 20, 0, 0.5]);
    expect(engine.traceStyle()).toEqual({ color: "#1d4ed8", width: 6 });
    expect(engine.state().canUndo).toBe(true);
    engine.undo();
    expect(engine.state().elementCount).toBe(0);
  });
  it("OH45 (DA-4, #12) : pipette armée : traceBlocked vrai, commitTrace refusé ; un seul point : refusé", () => {
    const { engine, strokes } = realPen();
    void engine.pickColor();
    expect(engine.traceBlocked()).toBe(true);
    expect(engine.commitTrace([0, 0, 0.5, 10, 0, 0.5])).toBeNull();
    engine.cancelPick();
    expect(engine.traceBlocked()).toBe(false);
    expect(engine.commitTrace([0, 0, 0.5])).toBeNull();
    expect(strokes()).toHaveLength(0);
    expect(engine.commitTrace([0, 0, 0.5, 10, 0, 0.5])).not.toBeNull();
  });
});
```

- [ ] **Étape 2 : les voir rouges** — commande de la section : attendu `FAIL ` (`engine.setStrokeGuide is not a function`).

- [ ] **Étape 3 : types et interface** — au niveau du module, sous `SideStep` :

```ts
/** OH45 (DA-3) : guide d'un trait du Stylo ; `project` reçoit et rend des points en px de la scène. */
export interface StrokeGuide {
  project(s: InputSample): InputSample;
  /** Fin du trait guidé (relâché, abandon, outil quitté) : le bord s'éteint. */
  done?(): void;
}
/** OH45 (DA-3) : lue au début de chaque geste du Stylo ; null : trait libre. */
export type StrokeGuideSource = (pointerId: number, at: InputSample, pointerType: string) => StrokeGuide | null;
```

  dans `export interface Engine`, après `pushSideStep` :

```ts
  /** OH45 (DA-3) : source du trait guidé, posée par la couche des instruments ; null la retire (trait inchangé). */
  setStrokeGuide(fn: StrokeGuideSource | null): void;
  /** OH45 (#11) : vrai pendant un trait guidé du pointeur `pointerId` (la traînée déléguée ne dessine rien). */
  guided(pointerId: number): boolean;
  /** OH45 (DA-4) : trait d'encre ordinaire (une CommitStroke, une étape) sur la page montrée, au style du Stylo, ni case
   *  ni fondu ; points monde x, y, p ; null si moins de 2 points ou si la pipette, le rognage ou l'orbite sont ouverts. */
  commitTrace(points: readonly number[]): Change | null;
  /** OH45 (#12) : couleur et épaisseur du Stylo, pour l'aperçu d'un arc dans la couche. */
  traceStyle(): { readonly color: string; readonly width: number };
  /** OH45 (#12) : vrai tant que la pipette, le rognage ou l'orbite prennent les gestes. */
  traceBlocked(): boolean;
```

  import : `import { elbowedOf, lookFrom, type LookPatch } from "../core/look";` (`engine.ts:19`).

- [ ] **Étape 4 : enveloppe et tracé** — juste avant `const sink: GestureSink = {` (`engine.ts:1233`) :

```ts
  /** OH45 (DA-3) : source du trait guidé (null : trait libre, chemin inchangé) et pointeurs guidés en cours. */
  let strokeGuide: StrokeGuideSource | null = null;
  const guidedPointers = new Set<number>();
  /** OH45 (DA-3) : enveloppe d'outil (patron `missedOrbit`) : chaque point, prédits compris, passe par `guide.project`. */
  const guidedTool = (g: GestureTool, pointerId: number, guide: StrokeGuide): GestureTool => {
    guidedPointers.add(pointerId);
    const end = (): void => {
      if (guidedPointers.delete(pointerId)) guide.done?.();
    };
    return {
      begin(id, samples) {
        g.begin(id, samples.map((s) => guide.project(s)));
      },
      extend(id, samples, predicted) {
        g.extend(id, samples.map((s) => guide.project(s)), predicted.map((s) => guide.project(s)));
      },
      frame: () => g.frame(),
      close(id, how) {
        g.close(id, how);
        end();
      },
      live: () => g.live(),
      active: () => g.active(),
      ...(g.resize !== undefined ? { resize: (id: number, r: number) => g.resize!(id, r) } : {}),
      ...(g.leave !== undefined ? { leave: (r: LeaveReason) => { g.leave!(r); end(); } } : {}),
      ...(g.hover !== undefined ? { hover: (x: number, y: number) => g.hover!(x, y) } : {}),
    };
  };
  function traceBlocked(): boolean {
    return pickDone !== null || orbit !== null || (imageEdit !== null && imageEdit.mode() !== "idle");
  }
  function commitTrace(points: readonly number[]): Change | null {
    if (points.length < 6 || traceBlocked()) return null;
    const style: StrokeStyle = { color: item.color, width: item.width };
    const look = lookFrom({ strokeStyle: "solid", roughness: 0, roundness: "sharp", opacity: item.opacity ?? 100, variability: item.variability }, null);
    return run({ type: "CommitStroke", page: pageId, points: new Float32Array(points), style, ...(look ? { look } : {}) });
  }
```

- [ ] **Étape 5 : branchement dans `sink.begin`** — remplacer les deux dernières lignes avant `loop.start();` du
  `begin` (`owner.set(pointerId, g);` et `emitIfSelectionChanged(() => g.begin(pointerId, samples), g);`) par :

```ts
      // OH45 (DA-3) : un geste du Stylo (pas le rognage, l'orbite ni « Modifier les points ») demande un guide à la couche.
      const head = samples[0];
      const guide = strokeGuide !== null && t === "pen" && g === tools.pen && head !== undefined ? strokeGuide(pointerId, head, pointerType ?? "mouse") : null;
      const h = guide === null ? g : guidedTool(g, pointerId, guide);
      owner.set(pointerId, h);
      emitIfSelectionChanged(() => h.begin(pointerId, samples), h);
```

- [ ] **Étape 6 : objet rendu** — à côté de `pushSideStep,` :

```ts
    setStrokeGuide(fn) {
      strokeGuide = fn;
    },
    guided: (pointerId) => guidedPointers.has(pointerId),
    commitTrace,
    traceStyle: () => ({ color: item.color, width: item.width }),
    traceBlocked,
```

- [ ] **Étape 7 : les voir verts** — commande de la section, puis `src/engine` entier et le typage.

- [ ] **Étape 8 : commit** —
  `~/.cache/tmp/oh45-vm.sh "git add apps/web/src/engine/engine.ts apps/web/src/engine/engine.test.ts && git commit -m 'feat(engine): add guided pen strokes and dedicated instrument trace' -m 'Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>'"`.

<a id="tache-t4"></a>
### Tâche T4 — Touches d'ouverture, Aide et présentation

**Objectif :** J, Q, U, C (lettres seules, hors champ) posent la Règle, l'Équerre, le Rapporteur, le Compas ; la table
des raccourcis les porte (ids = ids des actions, pour l'infobulle des boutons) ; l'Aide (`?`) gagne une section
« Instruments » (une ligne par geste, doigt puis clavier) ; en présentation, les touches d'un instrument qui a le focus
lui restent (flèches, Espace, Entrée, Échap, Suppr) et Tab ne montre pas la petite barre. Cadrage #29, #30, #31, #33 ;
H1-8, H2-7, H2-8.

**Fichiers :**
- Modifier : `apps/web/src/engine/input/keys.ts` (après `toolKey`, `:303-307`)
- Modifier : `apps/web/src/ui/shortcuts.ts` (`SHORTCUTS` après `tool-laser`, `:97` ; `MAC`, `shortcutText`, `:109-114`)
- Modifier : `apps/web/src/ui/HelpPanel.tsx` (après la boucle des groupes, `:34-48`)
- Modifier : `apps/web/src/app/present.ts` (`presentKey`, `:36-48`)
- Modifier : `apps/web/src/ui/PresentLayer.tsx` (`onKey`, `:72-79`)
- Modifier (tests) : `apps/web/src/engine/input/keys.test.ts`, `apps/web/src/ui/shortcuts.test.ts` (`EXPECT`, `:7-30`, et le reconnaisseur, `:51-86`),
  `apps/web/src/ui/HelpPanel.test.tsx`, `apps/web/src/app/present.test.ts`, `apps/web/src/ui/PresentLayer.test.tsx`

**Interfaces :**
- Consomme (T1) : `import type { InstrumentKind } from "../../instruments/model";` (`"ruler" | "set-square" | "protractor" | "compass"`).
- Réutilise (étendu) : `apps/web/src/engine/input/keys.ts:304` — patron `toolKey(e: KeyLike)` (sans Ctrl, Cmd, Alt ni Maj ; hors IME, hors champ par `inEditable`).
- Réutilise (étendu) : `apps/web/src/ui/shortcuts.ts:9` (`SHORTCUTS`, `s(id, group, label, keys)`) ; `apps/web/src/ui/HelpPanel.tsx:16` (`HelpPanel`).
- Réutilise (étendu) : `apps/web/src/app/present.ts:34` (`presentKey`) ; `apps/web/src/ui/PresentLayer.tsx:72-79` (Tab capté).
- Produit :
  - `export const INSTRUMENT_OPEN_KEYS: Readonly<Record<string, InstrumentKind>>` = `{ j: "ruler", q: "set-square", u: "protractor", c: "compass" }`
  - `export function instrumentKey(e: KeyLike): InstrumentKind | null`
  - 4 lignes `SHORTCUTS` : ids `ruler`, `set-square`, `protractor`, `compass` (groupe « Outils »), touches `J`, `Q`, `U`, `C`
  - `export interface Gesture { readonly id: string; readonly label: string; readonly touch: string; readonly keys: string }`
  - `export const INSTRUMENT_GESTURES: readonly Gesture[]` (11 lignes, ids ci-dessous) ; `export function macKeys(keys: string, mac: boolean): string`
  - Aide : `<div class="rb-help-group" data-group="Instruments">`, une `<li data-gesture-id>` par geste
  - `presentKey` rend null quand `target.closest("[data-instrument]")` ; `PresentLayer` laisse Tab quand le focus est dans `[data-instrument]`
- Écart au cadrage : ids des 4 lignes = ids des actions (`ruler`…), et non `instrument-ruler`, pour que `buttonShortcut(action)` (`shortcuts.ts:126`) montre la lettre dans l'infobulle du bouton ajouté par l'éditeur de profil. La PR 111 (`GRID_GESTURES`) n'est pas fusionnée (relevé du cadrage) : `INSTRUMENT_GESTURES` a la même forme `{ id, label, touch, keys }`, la fusion les réunira (H2-7).

**Test et commande bornée :**
`~/.cache/tmp/oh45-vm.sh "cd apps/web && npx vitest run src/engine/input/keys.test.ts src/ui/shortcuts.test.ts src/ui/HelpPanel.test.tsx src/app/present.test.ts src/ui/PresentLayer.test.tsx 2>&1 | tail -25"` —
preuve : `Tests  N passed`, au moins 7 noms commençant par `OH45` présents, `chaque raccourci a son reconnaisseur` et
`aucune touche ne sert deux actions de la table` verts, aucun `FAIL `. Typage : commande GC3. Tests à garder verts :
`vocabulaire.test.ts` (`~/.cache/tmp/oh45-vm.sh "cd apps/web && npx vitest run src/vocabulaire.test.ts 2>&1 | tail -8"`).

**Contraintes (recopiées de Global Constraints) :**
- GC1 — Une tâche à la fois : un seul sous-agent, copie d'édition `/Users/jeromedenis/.cache/tmp/oh45-mac` ; rien ne compile ni ne teste sur le Mac.
- GC2 — Tests et builds sur la VM seulement, par `~/.cache/tmp/oh45-vm.sh "<commande>"` ; module Wasm déjà là, aucun rebuild Rust.
- GC3 — Commandes bornées ; échec : `FAIL `, `error TS`, code non nul.
- GC4 — Commit sur la VM par la tâche, fichiers un par un, message en anglais, `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; jamais `git add -A`, `.`, `commit -a` ; aucun push.
- GC5 — TDD : rouge montré, puis vert ; aucun test désactivé ni sauté, aucun délai ni seuil relevé.
- GC6 — Aucun mot de `apps/web/vocabulaire-interdit.json` dans les textes de l'Aide (ni « objet », ni « pixel ») ; rien ajouté à `vocabulaire-dette.json`.
- GC7 — Chaque geste a sa touche : chaque ligne de `INSTRUMENT_GESTURES` a un `touch` et un `keys` non vides.
- GC10 — Rapport : sorties rouge et verte, typage, hash du commit, lignes `Réutilisation :`.

**Interdits :** `TOOL_KEYS` inchangé ; aucune lettre M ni B (réservées, OH20) ; aucune ligne de geste dans `SHORTCUTS`
(la liste des doublons de `shortcuts.test.ts:134` ne change pas) ; aucun écouteur clavier ajouté dans `App.tsx` (T13).

**Terminé quand :** les tests listés passent, le typage est propre, commit fait.

**Étapes :**

- [ ] **Étape 1 : tests rouges de `instrumentKey`** — dans `apps/web/src/engine/input/keys.test.ts` (ajouter
  `instrumentKey` à l'import existant de `./keys`) :

```ts
describe("instrumentKey (OH45, #29)", () => {
  const k = (key: string, o: Partial<KeyLike> = {}): KeyLike => ({ key, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, isComposing: false, target: null, ...o });
  it("OH45 : J Q U C posent règle, équerre, rapporteur, compas ; majuscule (verrouillage) lue en minuscule", () => {
    expect(["j", "q", "u", "c", "J"].map((l) => instrumentKey(k(l)))).toEqual(["ruler", "set-square", "protractor", "compass", "ruler"]);
  });
  it("OH45 : instrumentKey ignore les champs, la composition et les modificateurs", () => {
    expect(instrumentKey(k("j", { target: { tagName: "INPUT", type: "text" } }))).toBeNull();
    expect(instrumentKey(k("j", { target: { tagName: "TEXTAREA" } }))).toBeNull();
    expect(instrumentKey(k("j", { target: { tagName: "DIV", isContentEditable: true } }))).toBeNull();
    expect(instrumentKey(k("j", { isComposing: true }))).toBeNull();
    for (const m of ["ctrlKey", "metaKey", "altKey", "shiftKey"] as const) expect(instrumentKey(k("c", { [m]: true }))).toBeNull();
    expect(instrumentKey(k("m"))).toBeNull();
    expect(instrumentKey(k("b"))).toBeNull();
  });
  it("OH45 : aucune lettre d'instrument n'est une lettre d'outil", () => {
    for (const l of ["j", "q", "u", "c"]) expect(toolKey(k(l))).toBeNull();
  });
});
```

- [ ] **Étape 2 : tests rouges des raccourcis et de l'Aide.** Dans `apps/web/src/ui/shortcuts.test.ts` : ajouter
  `instrumentKey` à l'import de `../engine/input/keys` et `INSTRUMENT_GESTURES, macKeys` à l'import de `./shortcuts` ;
  ajouter à `EXPECT` la ligne

```ts
  ruler: ["instrument", "ruler"], "set-square": ["instrument", "set-square"], protractor: ["instrument", "protractor"], compass: ["instrument", "compass"],
```

  ajouter au reconnaisseur, juste avant `else if (by === "objectMenu")` :

```ts
      else if (by === "instrument") expect(instrumentKey(e), s.id).toBe(value);
```

  et, dans le `describe("shortcuts")` :

```ts
  it("OH45 (#31) : table des gestes des instruments : chaque geste a son doigt et sa touche", () => {
    expect(INSTRUMENT_GESTURES.map((g) => g.label)).toEqual(["Poser", "Déplacer", "Tourner", "Rallonger", "Rayon", "Marque", "Tracer", "Bord suivant", "Ranger", "Passer au suivant", "Barre de l'instrument"]);
    expect(new Set(INSTRUMENT_GESTURES.map((g) => g.id)).size).toBe(INSTRUMENT_GESTURES.length);
    for (const g of INSTRUMENT_GESTURES) {
      expect(g.touch.length, g.id).toBeGreaterThan(0);
      expect(g.keys.length, g.id).toBeGreaterThan(0);
    }
    expect(macKeys("Ctrl+← →", true)).toBe("⌘← →");
    expect(macKeys("Ctrl+← →", false)).toBe("Ctrl+← →");
    expect(shortcutText("compass", false)).toBe("C");
  });
```

  Dans `apps/web/src/ui/HelpPanel.test.tsx` (reprendre les imports et le rendu du fichier ; ajouter
  `INSTRUMENT_GESTURES` importé de `./shortcuts`) :

```tsx
  it("OH45 (#31) : section « Instruments » : une ligne par geste, doigt puis clavier ; « Règle — J » dans Outils", () => {
    render(() => <HelpPanel close={() => undefined} />);
    const rows = document.querySelectorAll("[data-group='Instruments'] [data-gesture-id]");
    expect(rows).toHaveLength(INSTRUMENT_GESTURES.length);
    const stretch = document.querySelector("[data-gesture-id='stretch']")!;
    expect(stretch.textContent).toContain("Rallonger");
    expect(stretch.textContent).toContain("Glisser un bout de la règle");
    expect(document.querySelector("[data-gesture-id='next-edge']")!.textContent).toContain("Maj+Entrée");
    for (const [id, label, letter] of [["ruler", "Règle", "J"], ["set-square", "Équerre", "Q"], ["protractor", "Rapporteur", "U"], ["compass", "Compas", "C"]]) {
      const li = document.querySelector(`[data-shortcut-id='${id}']`)!;
      expect(li.textContent).toContain(label);
      expect(li.querySelector("kbd")!.textContent).toBe(letter);
    }
  });
```

- [ ] **Étape 3 : tests rouges de la présentation.** Dans `apps/web/src/app/present.test.ts`, dans le `describe` existant :

```ts
  it("OH45 (#33) : focus sur un instrument : flèches, Espace, Entrée, Échap lui restent, la page ne tourne pas", () => {
    const { eng } = fakeEngine();
    const p = createPresenter({ screen: fakeScreen().screen, engine: () => eng, f5: false });
    p.enter();
    const target = { closest: (sel: string) => (sel === "[data-instrument]" ? {} : null) };
    for (const k of ["ArrowRight", "ArrowLeft", " ", "Enter", "Escape", "Delete"]) {
      const e = key(k, { target } as unknown as Partial<KeyboardEvent>);
      expect(p.key(e), k).toBe(false);
      expect(e.preventDefault, k).not.toHaveBeenCalled();
    }
    expect(p.active()).toBe(true);
  });
```

  Dans `apps/web/src/ui/PresentLayer.test.tsx`, dans le `describe` existant :

```tsx
  it("OH45 (#33) : Tab avec le focus sur un instrument : la petite barre ne s'ouvre pas", () => {
    setup();
    const g = document.createElement("div");
    g.setAttribute("data-instrument", "r1");
    g.tabIndex = 0;
    document.body.appendChild(g);
    g.focus();
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true }));
    expect(document.querySelector<HTMLElement>("[data-present-bar]")!.dataset["shown"]).toBe("0");
    g.remove();
  });
```

- [ ] **Étape 4 : les voir rouges** — commande de la section : attendu `FAIL ` dans les cinq fichiers
  (`instrumentKey is not a function`, `ligne EXPECT` ou section absente, page tournée, barre montrée).

- [ ] **Étape 5 : `instrumentKey`** — dans `apps/web/src/engine/input/keys.ts`, import en tête
  `import type { InstrumentKind } from "../../instruments/model";`, et après `toolKey` :

```ts
/** OH45 (#29, H1-8) : lettres d'ouverture des instruments, seules (ni Ctrl, Cmd, Alt ni Maj), hors IME et hors champ ;
 *  libres dans TOOL_KEYS, les écoutes de la page et la coque ; M (mesure, C3) et B (M8) restent réservées. */
export const INSTRUMENT_OPEN_KEYS: Readonly<Record<string, InstrumentKind>> = Object.freeze({ j: "ruler", q: "set-square", u: "protractor", c: "compass" });
export function instrumentKey(e: KeyLike): InstrumentKind | null {
  if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || inEditable(e.target)) return null;
  const k = e.key.toLowerCase();
  return Object.hasOwn(INSTRUMENT_OPEN_KEYS, k) ? INSTRUMENT_OPEN_KEYS[k]! : null;
}
```

- [ ] **Étape 6 : table des raccourcis et des gestes** — dans `apps/web/src/ui/shortcuts.ts`, après
  `s("tool-laser", "Outils", "Pointeur laser", "K"),` :

```ts
  // OH45 (#29) : instruments, lettres seules hors champ (`instrumentKey`) ; id = action de la barre (`buttonShortcut`).
  s("ruler", "Outils", "Règle", "J"),
  s("set-square", "Outils", "Équerre", "Q"),
  s("protractor", "Outils", "Rapporteur", "U"),
  s("compass", "Outils", "Compas", "C"),
```

  remplacer `shortcutText` (et garder `MAC` tel quel) par :

```ts
/** OH45 : touches d'une ligne écrites pour macOS (Ctrl → ⌘, Maj → ⇧, Alt → ⌥). */
export function macKeys(keys: string, mac: boolean): string {
  return mac ? MAC.reduce((t, [a, b]) => t.split(a).join(b), keys) : keys;
}
export function shortcutText(id: string, mac: boolean): string | null {
  const hit = SHORTCUTS.find((x) => x.id === id);
  return hit === undefined ? null : macKeys(hit.keys, mac);
}
```

  et, après `isMac` :

```ts
/** OH45 (#31) : gestes des instruments, doigt puis clavier ; même forme que `GRID_GESTURES` (PR 111), à réunir à la
 *  fusion. Hors de `SHORTCUTS` : ces touches n'agissent que sur un instrument qui a le focus (doublons voulus). */
export interface Gesture { readonly id: string; readonly label: string; readonly touch: string; readonly keys: string }
export const INSTRUMENT_GESTURES: readonly Gesture[] = Object.freeze([
  { id: "pose", label: "Poser", touch: "Outils de classe, onglet Maths", keys: "J, Q, U, C" },
  { id: "move", label: "Déplacer", touch: "Glisser le corps (compas : la pointe)", keys: "↑ ↓ ← →, Maj : 1 cm" },
  { id: "turn", label: "Tourner", touch: "Glisser la poignée, ou deux doigts posés dessus", keys: "Ctrl+← →" },
  { id: "stretch", label: "Rallonger", touch: "Glisser un bout de la règle", keys: "+ −" },
  { id: "radius", label: "Rayon", touch: "Glisser la charnière du compas", keys: "+ −" },
  { id: "mark", label: "Marque", touch: "Glisser la pastille du rapporteur", keys: "+ −" },
  { id: "trace", label: "Tracer", touch: "Stylo le long d'un bord, « Tracer », ou tourner le crayon du compas", keys: "Entrée ; compas : Ctrl+Maj+← →" },
  { id: "next-edge", label: "Bord suivant", touch: "« Bord suivant » dans sa barre", keys: "Maj+Entrée" },
  { id: "put-away", label: "Ranger", touch: "« Ranger » dans sa barre", keys: "Échap, Suppr" },
  { id: "next", label: "Passer au suivant", touch: "Toucher l'instrument", keys: "Tab, Maj+Tab" },
  { id: "bar", label: "Barre de l'instrument", touch: "Toucher l'instrument", keys: "Maj+F10, Menu" },
]);
```

- [ ] **Étape 7 : section de l'Aide** — dans `apps/web/src/ui/HelpPanel.tsx`, import
  `import { INSTRUMENT_GESTURES, isMac, macKeys, SHORTCUTS, shortcutText, type Shortcut } from "./shortcuts";`, et
  après la `</For>` des groupes, avant `</section>` :

```tsx
      <div class="rb-help-group" data-group="Instruments">
        <h3>Instruments</h3>
        <ul>
          <For each={INSTRUMENT_GESTURES}>
            {(g) => (
              <li data-gesture-id={g.id}>
                <span>{g.label}</span>
                <span class="rb-help-touch">{g.touch}</span>
                <kbd>{macKeys(g.keys, isMac())}</kbd>
              </li>
            )}
          </For>
        </ul>
      </div>
```

- [ ] **Étape 8 : présentation** — dans `apps/web/src/app/present.ts`, après `onControl` :

```ts
/** OH45 (#33) : focus sur un instrument posé : ses touches lui restent (flèches, Espace, Entrée, Échap, Suppr). */
function onInstrument(t: unknown): boolean {
  const closest = (t as { closest?: unknown } | null)?.closest;
  return typeof closest === "function" && closest.call(t, "[data-instrument]") !== null;
}
```

  et dans `presentKey`, juste après `if (!on) return null;` : `if (onInstrument(e.target)) return null;`.
  Dans `apps/web/src/ui/PresentLayer.tsx`, `onKey`, juste après la ligne `if (e.key !== "Tab" || …) return;` :

```ts
      // OH45 (#33) : Tab passe d'un instrument posé à l'autre ; la petite barre ne s'ouvre pas.
      if ((doc.activeElement as Element | null)?.closest?.("[data-instrument]") != null) return;
```

- [ ] **Étape 9 : les voir verts** — commande de la section, `vocabulaire.test.ts`, puis le typage.

- [ ] **Étape 10 : commit** —
  `~/.cache/tmp/oh45-vm.sh "git add apps/web/src/engine/input/keys.ts apps/web/src/engine/input/keys.test.ts apps/web/src/ui/shortcuts.ts apps/web/src/ui/shortcuts.test.ts apps/web/src/ui/HelpPanel.tsx apps/web/src/ui/HelpPanel.test.tsx apps/web/src/app/present.ts apps/web/src/app/present.test.ts apps/web/src/ui/PresentLayer.tsx apps/web/src/ui/PresentLayer.test.tsx && git commit -m 'feat(instruments): add opening keys, help gestures and presentation passthrough' -m 'Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>'"`.

<a id="tache-t5"></a>
### Tâche T5 — Magasin, points des tracés, réglages du poste

**Objectif :** le magasin des instruments d'un onglet (par page, ordre de pose, instrument choisi), dont chaque geste
fini, pose et « Ranger » sont une étape hors document du moteur ; les points des tracés (arc, secteur, arc fermé,
cercle, segment) et leur écriture par `commitTrace` ; les réglages retenus sur le poste sous `roomboard.instruments`.
Cadrage #2, #3, #8, #12, #22, #23 ; DA-4, DA-6 ; H1-1, H2-1.

**Fichiers :**
- Créer : `apps/web/src/instruments/store.ts`, `apps/web/src/instruments/trace.ts`
- Créer (tests) : `apps/web/src/instruments/store.test.ts`, `apps/web/src/instruments/trace.test.ts`
- Modifier : `apps/web/src/device-settings.ts` (constante et fonctions près de `ITEM_STYLE_KEY`, `:17` ; interface
  `DeviceSettings`, `:110-132` ; `createDeviceSettings`, `:155`)
- Modifier (test) : `apps/web/src/device-settings.test.ts` (nouveau `describe`)

**Interfaces :**
- Consomme (T1) : `Instrument`, `InstrumentKind`, `InstrumentPrefs`, `InstrumentScale`, `Pt`, `DEFAULT_PREFS`, `dirOf(deg): Pt` de `./model` ; `defOf(kind): KindDef` de `./kinds`.
- Consomme (T2) : `Engine.pushSideStep(step: SideStep): void`, `interface SideStep { page; undo(); redo() }` de `../engine/engine`.
- Consomme (T3) : `Engine.commitTrace(points: readonly number[]): Change | null`, `Engine.traceBlocked(): boolean`.
- Réutilise (étendu) : `apps/web/src/device-settings.ts:16` — patron `ITEM_STYLE_KEY` (`kv` injecté, JSON, illisible : défaut).
- Produit (`store.ts`) :

```ts
export interface InstrumentStore {
  all(): readonly Instrument[];
  onPage(page: string): readonly Instrument[];
  get(id: string): Instrument | null;
  /** Une étape ; l'instrument posé est choisi et devient `lastPosed()`. */
  pose(kind: InstrumentKind, page: string, at: Pt, scale: InstrumentScale): Instrument;
  /** Pendant un geste : sans étape. */
  update(id: string, next: Instrument): void;
  /** Fin d'un geste : une étape de `before` à l'état courant, aucune s'il n'a pas changé. */
  settle(id: string, before: Instrument): void;
  /** Un appui de touche ou un réglage : `update` puis `settle`. */
  apply(id: string, next: Instrument): void;
  /** « Ranger » : une étape ; Annuler le remet à son rang. */
  remove(id: string): void;
  chosen(): string | null;
  choose(id: string | null): void;
  lastPosed(): string | null;
  prefs(): InstrumentPrefs;
  setPrefs(p: Partial<InstrumentPrefs>): void;
  subscribe(cb: () => void): () => void;
}
export interface InstrumentStoreDeps {
  readonly engine: Pick<Engine, "pushSideStep">;
  readonly prefs: InstrumentPrefs;
  savePrefs(p: InstrumentPrefs): void;
  newId?(): string;
}
export function createInstrumentStore(deps: InstrumentStoreDeps): InstrumentStore;
```

- Produit (`trace.ts`) : `TRACE_PRESSURE = 0.5`, `ARC_STEP_DEG = 2`, `ARC_MAX_PX = 4`,
  `TRACE_BLOCKED_TEXT = "Fermez d'abord la pipette, le rognage ou l'orbite"`,
  `arcPoints(c: Pt, r: number, a0: number, a1: number, zoom: number): number[]`, `segmentPoints(a: Pt, b: Pt, zoom: number): number[]`,
  `sectorPoints(c, r, a0, a1, zoom): number[]`, `closedArcPoints(c, r, a0, a1, zoom): number[]`, `circlePoints(c, r, zoom): number[]`,
  `traceTo(engine: Pick<Engine, "commitTrace" | "traceBlocked">, pts: readonly number[] | null): boolean`.
- Produit (`device-settings.ts`) : `INSTRUMENTS_KEY = "roomboard.instruments"`, `parseInstrumentPrefs(raw: string | null): InstrumentPrefs`,
  `readInstrumentPrefs(kv: KeyValue | null): InstrumentPrefs`, `writeInstrumentPrefs(kv: KeyValue | null, p: InstrumentPrefs): boolean`,
  `DeviceSettings.instruments(): InstrumentPrefs`, `DeviceSettings.setInstruments(p: InstrumentPrefs): boolean`.
- Écart au cadrage : `createInstrumentStore` prend `{ engine: Pick<Engine, "pushSideStep">; prefs; savePrefs }` (l'état du moteur n'y sert pas) ; `traceTo` lit `traceBlocked()` (T3) plutôt que `state()`.

**Test et commande bornée :**
`~/.cache/tmp/oh45-vm.sh "cd apps/web && npx vitest run src/instruments src/device-settings.test.ts 2>&1 | tail -25"` —
preuve : `Tests  N passed` avec au moins 13 tests neufs (5 du magasin, 5 des tracés, 3 des réglages) en plus de ceux de T1, noms `OH45 (DA-6)` et `arcPoints` présents, aucun `FAIL `.
Typage : commande GC3.

**Contraintes (recopiées de Global Constraints) :**
- GC1 — Une tâche à la fois : un seul sous-agent, copie d'édition `/Users/jeromedenis/.cache/tmp/oh45-mac` ; rien ne compile ni ne teste sur le Mac.
- GC2 — Tests et builds sur la VM seulement, par `~/.cache/tmp/oh45-vm.sh "<commande>"` ; module Wasm déjà là, aucun rebuild Rust.
- GC3 — Commandes bornées ; échec : `FAIL `, `error TS`, code non nul.
- GC4 — Commit sur la VM par la tâche, fichiers un par un, message en anglais, `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; jamais `git add -A`, `.`, `commit -a` ; aucun push.
- GC5 — TDD : rouge montré, puis vert ; aucun test désactivé ni sauté, aucun délai ni seuil relevé.
- GC9 — Aucun format ni CLI touchés : la pose ne s'écrit nulle part (ni `.roomboard`, ni export, ni profil) ; `crates/` intact.
- GC10 — Rapport : sorties rouge et verte, typage, hash du commit, lignes `Réutilisation :`.

**Interdits :** aucun bouton « Garder avec le document » (chapitre 10, H1-1) ; aucune écriture du magasin dans le
stockage (seuls les réglages y vont) ; aucun DOM dans `store.ts` et `trace.ts`.

**Terminé quand :** les tests listés passent, le typage est propre, commit fait.

**Étapes :**

- [ ] **Étape 1 : tests rouges du magasin** — `apps/web/src/instruments/store.test.ts` :

```ts
import { describe, expect, it, vi } from "vitest";
import type { SideStep } from "../engine/engine";
import { DEFAULT_PREFS } from "./model";
import { createInstrumentStore } from "./store";

const scale = { unit: "cm" as const, perMm: 2, cell: null };
function setup() {
  const done: SideStep[] = [];
  const undone: SideStep[] = [];
  const savePrefs = vi.fn();
  let n = 0;
  const store = createInstrumentStore({ engine: { pushSideStep: (s) => void done.push(s) }, prefs: DEFAULT_PREFS, savePrefs, newId: () => `i${++n}` });
  const undo = (): void => { const s = done.pop()!; s.undo(); undone.push(s); };
  const redo = (): void => { const s = undone.pop()!; s.redo(); done.push(s); };
  return { store, done, undo, redo, savePrefs };
}

describe("magasin des instruments (OH45, DA-6)", () => {
  it("OH45 (DA-6) : poser : une étape, l'instrument est choisi ; Annuler le retire, Rétablir le remet", () => {
    const { store, done, undo, redo } = setup();
    const r = store.pose("ruler", "p1", [10, 20], scale);
    expect(done).toHaveLength(1);
    expect(done[0]!.page).toBe("p1");
    expect([r.id, r.x, r.y, store.chosen(), store.lastPosed()]).toEqual(["i1", 10, 20, "i1", "i1"]);
    undo();
    expect(store.all()).toHaveLength(0);
    expect(store.chosen()).toBeNull();
    redo();
    expect(store.get("i1")).toEqual(r);
  });
  it("OH45 (DA-6, #3) : par page : onPage ne rend que les instruments de la page, dans l'ordre de pose", () => {
    const { store } = setup();
    store.pose("ruler", "p1", [0, 0], scale);
    store.pose("compass", "p2", [0, 0], scale);
    store.pose("protractor", "p1", [0, 0], scale);
    expect(store.onPage("p1").map((i) => i.kind)).toEqual(["ruler", "protractor"]);
    expect(store.onPage("p2").map((i) => i.kind)).toEqual(["compass"]);
  });
  it("OH45 (DA-6, #8) : geste : update sans étape, settle une étape ; geste sans effet : aucune", () => {
    const { store, done, undo } = setup();
    const r = store.pose("ruler", "p1", [0, 0], scale);
    store.update(r.id, { ...r, x: 5 });
    store.update(r.id, { ...r, x: 9 });
    expect(done).toHaveLength(1);
    store.settle(r.id, r);
    expect(done).toHaveLength(2);
    store.settle(r.id, store.get(r.id)!);
    expect(done).toHaveLength(2);
    undo();
    expect(store.get(r.id)!.x).toBe(0);
  });
  it("OH45 (DA-6) : apply : une étape par appui ; remove : une étape, Annuler remet au même rang", () => {
    const { store, done, undo } = setup();
    store.pose("ruler", "p1", [0, 0], scale);
    const b = store.pose("set-square", "p1", [0, 0], scale);
    store.pose("compass", "p1", [0, 0], scale);
    store.apply(b.id, { ...b, angle: 15 });
    expect(done).toHaveLength(4);
    store.remove(b.id);
    expect(store.onPage("p1").map((i) => i.kind)).toEqual(["ruler", "compass"]);
    undo();
    expect(store.onPage("p1").map((i) => i.kind)).toEqual(["ruler", "set-square", "compass"]);
    expect(store.get(b.id)!.angle).toBe(15);
  });
  it("OH45 (DA-6) : choose et subscribe ; setPrefs fusionne et garde sur le poste ; la pose suit les réglages", () => {
    const { store, savePrefs } = setup();
    const seen = vi.fn();
    const stop = store.subscribe(seen);
    store.choose(null);
    store.setPrefs({ square: "30-60", snap: false });
    expect(savePrefs).toHaveBeenLastCalledWith({ ...DEFAULT_PREFS, square: "30-60", snap: false });
    expect(store.prefs().snap).toBe(false);
    const sq = store.pose("set-square", "p1", [0, 0], scale);
    expect(sq.square).toBe("30-60");
    expect(seen).toHaveBeenCalled();
    stop();
  });
});
```

- [ ] **Étape 2 : tests rouges des tracés** — `apps/web/src/instruments/trace.test.ts` :

```ts
import { describe, expect, it, vi } from "vitest";
import { arcPoints, circlePoints, closedArcPoints, sectorPoints, segmentPoints, traceTo } from "./trace";

const pts = (a: readonly number[]): [number, number, number][] => Array.from({ length: a.length / 3 }, (_, k) => [a[3 * k]!, a[3 * k + 1]!, a[3 * k + 2]!]);
describe("points des tracés (OH45, DA-4)", () => {
  it("arcPoints : un point tous les 2° au plus, pression constante 0,5, tous sur le cercle, sens des maths", () => {
    const a = pts(arcPoints([0, 0], 100, 0, 60, 1));
    expect(a).toHaveLength(31);
    for (const [x, y, p] of a) {
      expect(Math.hypot(x, y)).toBeCloseTo(100, 6);
      expect(p).toBe(0.5);
    }
    expect(a.at(-1)![1]).toBeLessThan(0);
  });
  it("arcPoints : deux points voisins à 4 px d'écran au plus", () => {
    const a = pts(arcPoints([0, 0], 1000, 0, 90, 2));
    for (let k = 1; k < a.length; k++) expect(Math.hypot(a[k]![0] - a[k - 1]![0], a[k]![1] - a[k - 1]![1]) * 2).toBeLessThanOrEqual(4 + 1e-9);
  });
  it("circlePoints ferme le cercle ; secteur : du centre au centre ; arc fermé : revient au premier point", () => {
    const c = pts(circlePoints([5, 5], 50, 1));
    expect(c[0]![0]).toBeCloseTo(c.at(-1)![0], 6);
    expect(c[0]![1]).toBeCloseTo(c.at(-1)![1], 6);
    const s = pts(sectorPoints([5, 5], 50, 0, 90, 1));
    expect([s[0]![0], s[0]![1]]).toEqual([5, 5]);
    expect(s.at(-1)![0]).toBeCloseTo(5, 6);
    expect(s.at(-1)![1]).toBeCloseTo(5, 6);
    const f = pts(closedArcPoints([5, 5], 50, 0, 90, 1));
    expect(f.at(-1)![0]).toBeCloseTo(f[0]![0], 6);
    expect(f.at(-1)![1]).toBeCloseTo(f[0]![1], 6);
  });
  it("segmentPoints : de a à b, 4 px d'écran au plus entre deux points", () => {
    const s = pts(segmentPoints([0, 0], [100, 0], 1));
    expect(s).toHaveLength(26);
    expect(s.at(-1)!.slice(0, 2)).toEqual([100, 0]);
  });
  it("traceTo : refusé (pipette, rognage, orbite) ou rien à tracer : faux, aucune écriture", () => {
    const commitTrace = vi.fn(() => ({ pages: [], ids: [], removed: [], full: false, version: 1 }));
    expect(traceTo({ commitTrace, traceBlocked: () => true }, [0, 0, 0.5, 1, 1, 0.5])).toBe(false);
    expect(traceTo({ commitTrace, traceBlocked: () => false }, null)).toBe(false);
    expect(commitTrace).not.toHaveBeenCalled();
    expect(traceTo({ commitTrace, traceBlocked: () => false }, [0, 0, 0.5, 1, 1, 0.5])).toBe(true);
    expect(commitTrace).toHaveBeenCalledTimes(1);
  });
});
```

- [ ] **Étape 3 : tests rouges des réglages du poste** — à la fin de `apps/web/src/device-settings.test.ts` (ajouter
  les noms à l'import existant de `./device-settings`, et `DEFAULT_PREFS` de `./instruments/model`) :

```ts
describe("réglages des instruments (OH45, DA-6)", () => {
  const memory = () => {
    const m = new Map<string, string>();
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), m };
  };
  it("OH45 (DA-6) : parseInstrumentPrefs : rien ou illisible : défauts ; champs inconnus ou faux : défaut du champ", () => {
    expect(parseInstrumentPrefs(null)).toEqual(DEFAULT_PREFS);
    expect(parseInstrumentPrefs("{")).toEqual(DEFAULT_PREFS);
    expect(parseInstrumentPrefs("[1]")).toEqual(DEFAULT_PREFS);
    expect(parseInstrumentPrefs(JSON.stringify({ snap: false, square: "30-60", half: "non", shape: "sector", unit: "cases" }))).toEqual({ snap: false, square: "30-60", half: true, shape: "sector", unit: "cases" });
    expect(parseInstrumentPrefs(JSON.stringify({ square: "60", unit: "mm" }))).toEqual(DEFAULT_PREFS);
  });
  it("OH45 (DA-6) : écrits sous roomboard.instruments, relus ; stockage refusé : défauts, faux", () => {
    const kv = memory();
    const p = { ...DEFAULT_PREFS, snap: false, square: "30-60" as const };
    expect(writeInstrumentPrefs(kv, p)).toBe(true);
    expect(kv.m.has(INSTRUMENTS_KEY)).toBe(true);
    expect(INSTRUMENTS_KEY).toBe("roomboard.instruments");
    expect(readInstrumentPrefs(kv)).toEqual(p);
    const broken = { getItem: () => { throw new Error("refus"); }, setItem: () => { throw new Error("refus"); }, removeItem: () => undefined };
    expect(readInstrumentPrefs(broken)).toEqual(DEFAULT_PREFS);
    expect(writeInstrumentPrefs(broken, p)).toBe(false);
    expect(writeInstrumentPrefs(null, p)).toBe(false);
  });
  it("OH45 (DA-6) : DeviceSettings.instruments : gardé en mémoire même sans stockage, relu après rechargement", () => {
    const none = createDeviceSettings(null);
    expect(none.setInstruments({ ...DEFAULT_PREFS, half: false })).toBe(false);
    expect(none.instruments().half).toBe(false);
    const kv = memory();
    createDeviceSettings(kv).setInstruments({ ...DEFAULT_PREFS, shape: "closed-arc" });
    expect(createDeviceSettings(kv).instruments().shape).toBe("closed-arc");
  });
});
```

- [ ] **Étape 4 : les voir rouges** — commande de la section : attendu `FAIL ` (`Failed to resolve import "./store"`,
  `parseInstrumentPrefs is not a function`).

- [ ] **Étape 5 : écrire `apps/web/src/instruments/store.ts`** :

```ts
// OH45 (DA-6 ; cadrage #2, #3, #8) : magasin des instruments d'un onglet. La pose vit en mémoire, par page, jusqu'à la
// fermeture de l'onglet ou « Ranger » ; elle ne s'écrit nulle part. Chaque geste fini, pose et « Ranger » sont une
// étape hors document du moteur (DA-2) ; les réglages vont au poste (`savePrefs`).
import type { Engine } from "../engine/engine";
import { defOf } from "./kinds";
import type { Instrument, InstrumentKind, InstrumentPrefs, InstrumentScale, Pt } from "./model";

export interface InstrumentStore {
  all(): readonly Instrument[];
  onPage(page: string): readonly Instrument[];
  get(id: string): Instrument | null;
  pose(kind: InstrumentKind, page: string, at: Pt, scale: InstrumentScale): Instrument;
  update(id: string, next: Instrument): void;
  settle(id: string, before: Instrument): void;
  apply(id: string, next: Instrument): void;
  remove(id: string): void;
  chosen(): string | null;
  choose(id: string | null): void;
  lastPosed(): string | null;
  prefs(): InstrumentPrefs;
  setPrefs(p: Partial<InstrumentPrefs>): void;
  subscribe(cb: () => void): () => void;
}
export interface InstrumentStoreDeps {
  readonly engine: Pick<Engine, "pushSideStep">;
  readonly prefs: InstrumentPrefs;
  savePrefs(p: InstrumentPrefs): void;
  newId?(): string;
}

const same = (a: Instrument, b: Instrument): boolean => JSON.stringify(a) === JSON.stringify(b);

export function createInstrumentStore(deps: InstrumentStoreDeps): InstrumentStore {
  const list: Instrument[] = [];
  let chosen: string | null = null;
  let posed: string | null = null;
  let prefs = deps.prefs;
  let seq = 0;
  const newId = deps.newId ?? ((): string => `instrument-${++seq}`);
  const subs = new Set<() => void>();
  const tell = (): void => {
    for (const cb of [...subs]) cb();
  };
  const indexOf = (id: string): number => list.findIndex((i) => i.id === id);
  const put = (i: Instrument): void => {
    const k = indexOf(i.id);
    if (k < 0) return;
    list[k] = i;
    tell();
  };
  const insert = (k: number, i: Instrument): void => {
    list.splice(Math.min(k, list.length), 0, i);
    tell();
  };
  const drop = (id: string): void => {
    const k = indexOf(id);
    if (k < 0) return;
    list.splice(k, 1);
    if (chosen === id) chosen = null;
    tell();
  };
  const store: InstrumentStore = {
    all: () => list,
    onPage: (page) => list.filter((i) => i.page === page),
    get: (id) => list.find((i) => i.id === id) ?? null,
    pose(kind, page, at, scale) {
      const i = defOf(kind).create({ id: newId(), page, at }, scale, prefs);
      const k = list.length;
      list.push(i);
      chosen = i.id;
      posed = i.id;
      deps.engine.pushSideStep({ page, undo: () => drop(i.id), redo: () => insert(k, i) });
      tell();
      return i;
    },
    update(id, next) {
      if (indexOf(id) >= 0) put(next);
    },
    settle(id, before) {
      const cur = store.get(id);
      if (cur === null || same(cur, before)) return;
      deps.engine.pushSideStep({ page: cur.page, undo: () => put(before), redo: () => put(cur) });
    },
    apply(id, next) {
      const before = store.get(id);
      if (before === null) return;
      put(next);
      store.settle(id, before);
    },
    remove(id) {
      const k = indexOf(id);
      if (k < 0) return;
      const i = list[k]!;
      drop(id);
      deps.engine.pushSideStep({ page: i.page, undo: () => insert(k, i), redo: () => drop(id) });
    },
    chosen: () => chosen,
    choose(id) {
      if (chosen === id) return;
      chosen = id;
      tell();
    },
    lastPosed: () => posed,
    prefs: () => prefs,
    setPrefs(p) {
      prefs = { ...prefs, ...p };
      deps.savePrefs(prefs);
      tell();
    },
    subscribe(cb) {
      subs.add(cb);
      return () => void subs.delete(cb);
    },
  };
  return store;
}
```

- [ ] **Étape 6 : écrire `apps/web/src/instruments/trace.ts`** :

```ts
// OH45 (DA-4 ; cadrage #12, #20 à #23) : points monde (x, y, p) des tracés d'instrument, pression constante, un point
// tous les 2° et 4 px d'écran au plus ; écrits en encre ordinaire par `Engine.commitTrace` (une CommitStroke).
import type { Engine } from "../engine/engine";
import { dirOf, type Pt } from "./model";

export const TRACE_PRESSURE = 0.5;
export const ARC_STEP_DEG = 2;
export const ARC_MAX_PX = 4;
export const TRACE_BLOCKED_TEXT = "Fermez d'abord la pipette, le rognage ou l'orbite";

const push = (out: number[], x: number, y: number): void => void out.push(x, y, TRACE_PRESSURE);

export function arcPoints(c: Pt, r: number, a0: number, a1: number, zoom: number): number[] {
  const sweep = Math.abs(a1 - a0);
  const n = Math.max(1, Math.ceil(Math.max(sweep / ARC_STEP_DEG, (sweep * Math.PI * r * zoom) / 180 / ARC_MAX_PX)));
  const out: number[] = [];
  for (let k = 0; k <= n; k++) {
    const [dx, dy] = dirOf(a0 + ((a1 - a0) * k) / n);
    push(out, c[0] + r * dx, c[1] + r * dy);
  }
  return out;
}

export function segmentPoints(a: Pt, b: Pt, zoom: number): number[] {
  const n = Math.max(1, Math.ceil((Math.hypot(b[0] - a[0], b[1] - a[1]) * zoom) / ARC_MAX_PX));
  const out: number[] = [];
  for (let k = 0; k <= n; k++) push(out, a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n);
  return out;
}

const firstOf = (p: readonly number[]): Pt => [p[0]!, p[1]!];
const lastOf = (p: readonly number[]): Pt => [p[p.length - 3]!, p[p.length - 2]!];

/** Secteur : du centre au début de l'arc, l'arc, puis retour au centre (un seul trait). */
export function sectorPoints(c: Pt, r: number, a0: number, a1: number, zoom: number): number[] {
  const arc = arcPoints(c, r, a0, a1, zoom);
  return [...segmentPoints(c, firstOf(arc), zoom), ...arc.slice(3), ...segmentPoints(lastOf(arc), c, zoom).slice(3)];
}

/** Arc fermé : l'arc et sa corde (un seul trait). */
export function closedArcPoints(c: Pt, r: number, a0: number, a1: number, zoom: number): number[] {
  const arc = arcPoints(c, r, a0, a1, zoom);
  return [...arc, ...segmentPoints(lastOf(arc), firstOf(arc), zoom).slice(3)];
}

export const circlePoints = (c: Pt, r: number, zoom: number): number[] => arcPoints(c, r, 0, 360, zoom);

/** Écrit `pts` ; faux si rien à tracer ou si la pipette, le rognage ou l'orbite sont ouverts (#12). */
export function traceTo(engine: Pick<Engine, "commitTrace" | "traceBlocked">, pts: readonly number[] | null): boolean {
  if (pts === null || pts.length < 6 || engine.traceBlocked()) return false;
  return engine.commitTrace(pts) !== null;
}
```

- [ ] **Étape 7 : réglages du poste** — dans `apps/web/src/device-settings.ts`, import
  `import { DEFAULT_PREFS, type InstrumentPrefs } from "./instruments/model";`, et après `ITEM_STYLE_KEY` :

```ts
/** OH45 (DA-6, #2) : réglages des instruments (calage, équerre, rapporteur, forme tracée, unité), JSON ; rien ou
 *  illisible : défauts ; champ faux : défaut du champ. La pose des instruments n'est jamais écrite. */
export const INSTRUMENTS_KEY = "roomboard.instruments";
export function parseInstrumentPrefs(raw: string | null): InstrumentPrefs {
  if (raw === null) return DEFAULT_PREFS;
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    return DEFAULT_PREFS;
  }
  if (typeof v !== "object" || v === null || Array.isArray(v)) return DEFAULT_PREFS;
  const o = v as Record<string, unknown>;
  const square = o["square"];
  const shape = o["shape"];
  const unit = o["unit"];
  return {
    snap: typeof o["snap"] === "boolean" ? o["snap"] : DEFAULT_PREFS.snap,
    square: square === "45" || square === "30-60" ? square : DEFAULT_PREFS.square,
    half: typeof o["half"] === "boolean" ? o["half"] : DEFAULT_PREFS.half,
    shape: shape === "arc" || shape === "sector" || shape === "closed-arc" ? shape : DEFAULT_PREFS.shape,
    unit: unit === "cm" || unit === "cases" ? unit : null,
  };
}
export function readInstrumentPrefs(kv: KeyValue | null): InstrumentPrefs {
  try {
    return parseInstrumentPrefs(kv?.getItem(INSTRUMENTS_KEY) ?? null);
  } catch {
    return DEFAULT_PREFS;
  }
}
export function writeInstrumentPrefs(kv: KeyValue | null, p: InstrumentPrefs): boolean {
  if (kv === null) return false;
  try {
    kv.setItem(INSTRUMENTS_KEY, JSON.stringify(p));
    return true;
  } catch {
    return false;
  }
}
```

  dans `export interface DeviceSettings`, avant `onChange` :

```ts
  /** OH45 (DA-6) : réglages des instruments ; rien ou illisible : défauts. */
  instruments(): InstrumentPrefs;
  /** Gardé en mémoire, puis sur le poste s'il le permet ; vrai si gardé sur le poste. Ne déclenche pas `onChange`. */
  setInstruments(p: InstrumentPrefs): boolean;
```

  dans `createDeviceSettings`, à côté des autres états (`let palmEraser = …`) :
  `let instruments: InstrumentPrefs | undefined;`, et dans l'objet rendu :

```ts
    instruments() {
      return instruments ?? readInstrumentPrefs(kv);
    },
    setInstruments(p) {
      instruments = p;
      return writeInstrumentPrefs(kv, p);
    },
```

- [ ] **Étape 8 : les voir verts** — commande de la section, puis le typage.

- [ ] **Étape 9 : commit** —
  `~/.cache/tmp/oh45-vm.sh "git add apps/web/src/instruments/store.ts apps/web/src/instruments/store.test.ts apps/web/src/instruments/trace.ts apps/web/src/instruments/trace.test.ts apps/web/src/device-settings.ts apps/web/src/device-settings.test.ts && git commit -m 'feat(instruments): add per-tab store, trace points and device prefs' -m 'Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>'"`.

<a id="tache-t6"></a>
### Tâche T6 — Règle

**Objectif :** remplir `ruler.ts` : bords gradué et lisse (tous deux guident le Stylo), zones (corps, deux bouts,
poignée de rotation au bout droit côté lisse), allongement aux deux bouts (borné de 3 à 60 cm, au mm près, aimanté),
mesure (angle de 0 à 179°, longueur pendant l'allongement), + et −, tracé le long du bord marqué, dessin net à 0° et 90°.
Cadrage #5, #14, #19, #20, #24, #30, #32 ; S1, S4.

**Fichiers :**
- Modifier (remplacer l'amorce) : `apps/web/src/instruments/ruler.ts`
- Créer (test) : `apps/web/src/instruments/ruler.test.ts`

**Interfaces :**
- Consomme (T1) : `KindDef`, `Instrument`, `Geo`, `Edge`, `HitShape`, `PaintPart`, `PaintView`, `InstrumentScale`, `Pt`, `DragCtx`,
  `baseInstrument`, `toWorld`, `localRect`, `normalOf`, `dirOf`, `normDeg`, `arcWorld`, `screenPath`, `squareAngle`,
  `TARGET_PX`, `GUIDE_REACH_IN_PX`, `DEFAULT_PREFS`, `zoneAt`, `dragInstrument` (`./model`) ; `ticksOf`, `lengthLabel`,
  `angleLabel`, `mmToWorld` (`./units`) ; garder `RULER_DEFAULT_MM = 150` et l'export `RULER`.
- Consomme (T5) : `segmentPoints(a: Pt, b: Pt, zoom: number): number[]` (`./trace`).
- Réutilise : `apps/web/src/engine/camera.ts:20` — `worldToScreen(cam, wx, wy)` ; `apps/web/src/engine/render/grid-paint.ts:31`, `:34` (par `crisp` de T1) pour la netteté.
- Produit : `RULER: KindDef` complet ; `RULER_MIN_MM = 30`, `RULER_MAX_MM = 600`, `RULER_THICK_MM = 20`, `RULER_THICK_MIN_PX = 80` ;
  `thickness(scale, zoom): number` ; `clampLength(len, scale): number` ; `handleOf(i, geo): Pt` ; ids de bords
  `${i.id}:graduated` (index 0) et `${i.id}:smooth` (index 1).

**Test et commande bornée :**
`~/.cache/tmp/oh45-vm.sh "cd apps/web && npx vitest run src/instruments 2>&1 | tail -25"` — preuve : `ruler.test.ts`
présent, `Tests  N passed` avec ≥ 10 tests de la Règle, aucun `FAIL ` (les tests de T1 et T5 restent verts). Typage :
commande GC3.

**Contraintes (recopiées de Global Constraints) :**
- GC1 — Une tâche à la fois : un seul sous-agent, copie d'édition `/Users/jeromedenis/.cache/tmp/oh45-mac` ; rien ne compile ni ne teste sur le Mac.
- GC2 — Tests sur la VM seulement, par `~/.cache/tmp/oh45-vm.sh "<commande>"` ; aucun rebuild Rust.
- GC3 — Commandes bornées ; échec : `FAIL `, `error TS`, code non nul.
- GC4 — Commit sur la VM par la tâche, fichiers un par un, message en anglais, `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; jamais `git add -A`, `.`, `commit -a` ; aucun push.
- GC5 — TDD : rouge montré, puis vert ; aucun test désactivé ni sauté.
- GC7 — Cibles ≥ 48 px d'écran (poignée de 48 px, bouts de 48 px dont 12 hors du corps, corps ≥ 48 px entre les bandes de 16 px).
- GC10 — Rapport : sorties rouge et verte, typage, hash du commit, lignes `Réutilisation :`.

**Interdits :** aucun DOM ; aucun appel de `snapPoint` (l'aimant arrive par `ctx.magnet`) ; ne toucher aucun autre
fichier d'`instruments/`.

**Terminé quand :** `ruler.test.ts` passe, les autres tests du dossier restent verts, commit fait.

**Étapes :**

- [ ] **Étape 1 : test rouge** — `apps/web/src/instruments/ruler.test.ts` :

```ts
import { describe, expect, it } from "vitest";
import { IDENTITY } from "../engine/camera";
import { DEFAULT_PREFS, dragInstrument, toWorld, zoneAt, type DragCtx, type Geo, type Instrument, type PaintView } from "./model";
import { RULER, clampLength, handleOf, thickness } from "./ruler";

const scale = { unit: "cm" as const, perMm: 6.5, cell: null };
const geo: Geo = { zoom: 1, scale };
const ctx = (o: Partial<DragCtx> = {}): DragCtx => ({ ...geo, snap: true, magnet: () => null, ...o });
const ruler = (o: Partial<Instrument> = {}): Instrument => ({ ...RULER.create({ id: "r", page: "p", at: [100, 200] }, scale, DEFAULT_PREFS), ...o });
const view = (o: Partial<PaintView> = {}): PaintView => ({ ...geo, camera: IDENTITY, dpr: 2, chosen: false, guidedEdge: null, ...o });
const zone = (i: Instrument, x: number, y: number) => zoneAt(RULER.hitShapes(i, geo), x, y);

describe("Règle (OH45, #20)", () => {
  it("15 cm, bords gradué (y du zéro) et lisse ; épaisseur max(2 cm, 80 px d'écran)", () => {
    const r = ruler();
    expect(r.size).toBe(975);
    const [g, s] = RULER.edges(r, geo);
    expect([g!.id, s!.id]).toEqual(["r:graduated", "r:smooth"]);
    expect(g).toMatchObject({ a: [100, 200], b: [1075, 200] });
    expect(s!.kind === "segment" && s!.a[1]).toBe(330);
    expect(thickness(scale, 1)).toBe(130);
    expect(thickness(scale, 0.25)).toBe(320);
  });
  it("zones : corps, bouts, poignée ; la bande de 16 px du bord est laissée à la page", () => {
    const r = ruler();
    expect(zone(r, 587, 265)).toBe("body");
    expect(zone(r, 1070, 265)).toBe("end-b");
    expect(zone(r, 105, 265)).toBe("end-a");
    const [hx, hy] = handleOf(r, geo);
    expect(zone(r, hx, hy)).toBe("rotate");
    expect(zone(r, 500, 208)).toBeNull();
    expect(zone(r, 500, 190)).toBeNull();
  });
  it("bout droit tiré de 5 cm : « 20 cm », le zéro ne bouge pas", () => {
    const r = dragInstrument(RULER, ruler(), "end-b", [1075, 265], [1400, 265], ctx());
    expect(r.size).toBe(1300);
    expect([r.x, r.y]).toEqual([100, 200]);
    expect(RULER.measure(r, scale, "end-b")).toBe("20 cm");
  });
  it("bout gauche tiré : le zéro bouge, le bout droit reste", () => {
    const r = dragInstrument(RULER, ruler(), "end-a", [105, 265], [170, 265], ctx());
    expect(r.size).toBe(910);
    expect(r.x).toBe(165);
    expect(r.x + r.size).toBe(1075);
  });
  it("bornes 3 cm et 60 cm ; longueur au mm près", () => {
    expect(dragInstrument(RULER, ruler(), "end-b", [1075, 265], [-3000, 265], ctx()).size).toBe(195);
    expect(dragInstrument(RULER, ruler(), "end-b", [1075, 265], [9000, 265], ctx()).size).toBe(3900);
    expect(clampLength(1000, scale)).toBe(1001);
  });
  it("aimant : le bout tiré va au nœud, la longueur suit sa projection", () => {
    const r = dragInstrument(RULER, ruler(), "end-b", [1075, 265], [1290, 270], ctx({ magnet: () => [1300, 260] }));
    expect(r.size).toBeCloseTo(1202.5, 6);
  });
  it("mesure : angle de 0 à 179°, sens des maths", () => {
    expect(RULER.measure(ruler({ angle: 30 }), scale, "rotate")).toBe("30°");
    expect(RULER.measure(ruler({ angle: 200 }), scale, null)).toBe("20°");
    expect(RULER.measure(ruler({ angle: 359.7 }), scale, null)).toBe("0°");
  });
  it("Entrée : le long du bord marqué ; bord 1 : le bord lisse", () => {
    const a = RULER.trace(ruler(), geo)!;
    for (let k = 1; k < a.length; k += 3) expect(a[k]).toBe(200);
    expect([a[0], a[a.length - 3]]).toEqual([100, 1075]);
    const b = RULER.trace(ruler({ edge: 1 }), geo)!;
    for (let k = 1; k < b.length; k += 3) expect(b[k]).toBe(330);
  });
  it("+ : un cm de plus ; page à grille en cases : une case", () => {
    expect(RULER.adjust(ruler(), 1, scale).size).toBe(1040);
    expect(RULER.adjust(ruler(), -1, scale).size).toBe(910);
    expect(RULER.adjust(ruler(), 1, { unit: "cases", perMm: 6.5, cell: 50 }).size).toBe(1025);
  });
  it("graduations : 151 traits au mm à zoom 1, 31 à zoom 0,5 ; chiffres de 0 à 15", () => {
    const parts = RULER.paint(ruler(), view());
    expect(parts.filter((p) => p.cls === "tick")).toHaveLength(151);
    expect(parts.filter((p) => p.tag === "text").map((p) => p.tag === "text" && p.text)).toEqual(Array.from({ length: 16 }, (_, k) => String(k)));
    const half = RULER.paint(ruler(), view({ zoom: 0.5, camera: { zoom: 0.5, tx: 0, ty: 0 } }));
    expect(half.filter((p) => p.cls === "tick")).toHaveLength(31);
  });
  it("netteté : à 0° et 90°, dpr 2, chaque trait tombe sur un demi-px CSS ; bord guidé éclairé ; contour si choisie", () => {
    for (const angle of [0, 90]) {
      for (const p of RULER.paint(ruler({ angle }), view()).filter((q) => q.cls === "tick")) {
        const nums = (p.tag === "path" ? p.d : "").match(/-?\d+\.\d+/g)!.map(Number);
        for (const n of nums) expect((n * 2) % 1).toBe(0);
      }
    }
    const lit = RULER.paint(ruler(), view({ guidedEdge: "r:graduated", chosen: true }));
    expect(lit.some((p) => p.cls === "edge-guided")).toBe(true);
    expect(lit.some((p) => p.cls === "outline")).toBe(true);
    expect(toWorld(ruler(), 0, 0)).toEqual([100, 200]);
  });
});
```

- [ ] **Étape 2 : le voir rouge** — commande de la section : attendu `FAIL ` (`clampLength` absent, bords vides).

- [ ] **Étape 3 : écrire `apps/web/src/instruments/ruler.ts`** :

```ts
// OH45 (#5, #14, #19, #20, #24) : Règle. Point d'accroche : le zéro, au bout gauche du bord gradué. Repère local : u le
// long de la règle, v vers le bord lisse ; épaisseur max(2 cm, 80 px d'écran) : ≥ 48 px de corps entre les deux bandes
// de 16 px laissées au Stylo. Bords : gradué (v = 0, index 0) et lisse (v = T, index 1), tous deux guident le Stylo.
import { worldToScreen } from "../engine/camera";
import {
  GUIDE_REACH_IN_PX, TARGET_PX, arcWorld, baseInstrument, dirOf, localRect, normDeg, normalOf, screenPath, squareAngle, toWorld,
  type Edge, type Geo, type HitShape, type Instrument, type InstrumentScale, type KindDef, type PaintPart, type PaintView, type Pt,
} from "./model";
import { segmentPoints } from "./trace";
import { angleLabel, lengthLabel, mmToWorld, ticksOf } from "./units";

export const RULER_DEFAULT_MM = 150;
export const RULER_MIN_MM = 30;
export const RULER_MAX_MM = 600;
export const RULER_THICK_MM = 20;
export const RULER_THICK_MIN_PX = 80;
const END_IN_PX = 36;
const END_OUT_PX = 12;
const HANDLE_R_PX = TARGET_PX / 2;
const HANDLE_DRAW_PX = 10;
const LABEL_PX = 28;
const TICK_PX: Readonly<Record<0 | 1 | 2, number>> = { 0: 16, 1: 11, 2: 7 };

export const thickness = (scale: InstrumentScale, zoom: number): number => Math.max(mmToWorld(scale, RULER_THICK_MM), RULER_THICK_MIN_PX / zoom);

/** Longueur bornée de 3 à 60 cm ; en cm, au mm près ; en cases, telle quelle (un pas = une case). */
export function clampLength(len: number, scale: InstrumentScale): number {
  const lo = mmToWorld(scale, RULER_MIN_MM);
  const hi = mmToWorld(scale, RULER_MAX_MM);
  const r = scale.unit === "cases" ? len : Math.round(len / scale.perMm) * scale.perMm;
  return Math.min(hi, Math.max(lo, r));
}

/** Poignée de rotation : au bout droit, côté lisse, hors du bout et des bandes. */
export function handleOf(i: Instrument, geo: Geo): Pt {
  const z = geo.zoom;
  return toWorld(i, i.size - (END_IN_PX + HANDLE_R_PX + 12) / z, thickness(geo.scale, z) - 40 / z);
}

const neg = ([x, y]: Pt): Pt => [-x, -y];

function edges(i: Instrument, geo: Geo): Edge[] {
  const T = thickness(geo.scale, geo.zoom);
  const n = normalOf(i.angle);
  return [
    { kind: "segment", id: `${i.id}:graduated`, a: toWorld(i, 0, 0), b: toWorld(i, i.size, 0), n: neg(n) },
    { kind: "segment", id: `${i.id}:smooth`, a: toWorld(i, 0, T), b: toWorld(i, i.size, T), n },
  ];
}

function hitShapes(i: Instrument, geo: Geo): HitShape[] {
  const z = geo.zoom;
  const T = thickness(geo.scale, z);
  const band = GUIDE_REACH_IN_PX / z;
  const L = i.size;
  return [
    { zone: "body", kind: "poly", pts: localRect(i, 0, band, L, T - band) },
    { zone: "end-a", kind: "poly", pts: localRect(i, -END_OUT_PX / z, band, END_IN_PX / z, T - band) },
    { zone: "end-b", kind: "poly", pts: localRect(i, L - END_IN_PX / z, band, L + END_OUT_PX / z, T - band) },
    { zone: "rotate", kind: "disc", c: handleOf(i, geo), r: HANDLE_R_PX / z },
  ];
}

function paint(i: Instrument, view: PaintView): PaintPart[] {
  const { camera: cam, dpr, zoom } = view;
  const sharp = squareAngle(i.angle);
  const T = thickness(view.scale, zoom);
  const L = i.size;
  const out: PaintPart[] = [{ tag: "path", d: screenPath(cam, localRect(i, 0, 0, L, T), true, sharp, dpr), cls: "body" }];
  for (const t of ticksOf(L, view.scale, zoom)) {
    out.push({ tag: "path", d: screenPath(cam, [toWorld(i, t.at, 0), toWorld(i, t.at, TICK_PX[t.level] / zoom)], false, sharp, dpr), cls: "tick" });
    if (t.label === null) continue;
    const [wx, wy] = toWorld(i, t.at, LABEL_PX / zoom);
    const [x, y] = worldToScreen(cam, wx, wy);
    out.push({ tag: "text", x, y, text: t.label, rotate: -i.angle, cls: "label" });
  }
  for (const e of edges(i, view)) {
    if (e.kind === "segment" && e.id === view.guidedEdge) out.push({ tag: "path", d: screenPath(cam, [e.a, e.b], false, false, dpr), cls: "edge-guided" });
  }
  out.push({ tag: "path", d: screenPath(cam, arcWorld(handleOf(i, view), HANDLE_DRAW_PX / zoom, 0, 360, 15), true, false, dpr), cls: "handle" });
  if (view.chosen) out.push({ tag: "path", d: screenPath(cam, localRect(i, 0, 0, L, T), true, sharp, dpr), cls: "outline" });
  return out;
}

export const RULER: KindDef = {
  kind: "ruler",
  label: "Règle",
  create: (b, scale, prefs) => baseInstrument("ruler", b, mmToWorld(scale, RULER_DEFAULT_MM), prefs),
  edges,
  hitShapes,
  measure: (i, scale, zone) => (zone === "end-a" || zone === "end-b" ? lengthLabel(i.size, scale) : angleLabel(Math.round(normDeg(i.angle)) % 180)),
  adjust(i, dir, scale) {
    const step = scale.unit === "cases" && scale.cell !== null ? scale.cell : mmToWorld(scale, 10);
    return { ...i, size: clampLength(i.size + dir * step, scale) };
  },
  drag(i0, zone, from, to, ctx) {
    const [ux, uy] = dirOf(i0.angle);
    const dx = to[0] - from[0];
    const dy = to[1] - from[1];
    if (zone === "end-b") {
      const ex = i0.x + i0.size * ux + dx;
      const ey = i0.y + i0.size * uy + dy;
      const [mx, my] = ctx.magnet(ex, ey) ?? [ex, ey];
      return { ...i0, size: clampLength((mx - i0.x) * ux + (my - i0.y) * uy, ctx.scale) };
    }
    if (zone === "end-a") {
      const sx = i0.x + dx;
      const sy = i0.y + dy;
      const [mx, my] = ctx.magnet(sx, sy) ?? [sx, sy];
      const size = clampLength(i0.size - ((mx - i0.x) * ux + (my - i0.y) * uy), ctx.scale);
      const shift = i0.size - size;
      return { ...i0, x: i0.x + shift * ux, y: i0.y + shift * uy, size };
    }
    return i0;
  },
  trace(i, geo) {
    const e = edges(i, geo)[i.edge % 2]!;
    return e.kind === "segment" ? segmentPoints(e.a, e.b, geo.zoom) : null;
  },
  paint,
};
```

- [ ] **Étape 4 : le voir vert** — commande de la section, puis le typage. Si `expect(r.x).toBe(165)` échoue d'un
  epsilon de flottant (`dirOf(0)` rend `-0`), passer cette seule assertion à `toBeCloseTo(165, 9)` et le dire au rapport.

- [ ] **Étape 5 : commit** —
  `~/.cache/tmp/oh45-vm.sh "git add apps/web/src/instruments/ruler.ts apps/web/src/instruments/ruler.test.ts && git commit -m 'feat(instruments): add the ruler' -m 'Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>'"`.

<a id="tache-t7"></a>
### Tâche T7 — Équerre

**Objectif :** remplir `set-square.ts` : équerre 45° (côtés de l'angle droit de 10 cm) ou 30° et 60° (8 cm et 13,9 cm),
basculée par + et − ou la barre ; côté de l'angle droit le long de u gradué ; les trois côtés guident le Stylo ; corps,
poignée près du sommet aigu ; angle d'orientation de 0 à 359°. Cadrage #5, #14, #19, #21, #30 ; S2.

**Fichiers :**
- Modifier (remplacer l'amorce) : `apps/web/src/instruments/set-square.ts`
- Créer (test) : `apps/web/src/instruments/set-square.test.ts`

**Interfaces :**
- Consomme (T1) : `KindDef`, `Instrument`, `Geo`, `Edge`, `HitShape`, `PaintPart`, `PaintView`, `Pt`, `baseInstrument`,
  `toWorld`, `dirOf`, `normalOf`, `normDeg`, `arcWorld`, `screenPath`, `squareAngle`, `TARGET_PX`, `GUIDE_REACH_IN_PX`,
  `DEFAULT_PREFS`, `zoneAt`, `nearestEdge` (`./model`) ; `ticksOf`, `angleLabel`, `mmToWorld` (`./units`) ; garder
  `SQUARE_45_MM = 100`, `SQUARE_30_60_MM = 80`, `SET_SQUARE`.
- Consomme (T5) : `segmentPoints` (`./trace`).
- Réutilise : `apps/web/src/engine/camera.ts:20` — `worldToScreen`.
- Produit : `SET_SQUARE: KindDef` complet ; `legsOf(i): readonly [number, number]` (côté le long de u, côté vers −v) ;
  `squareHandleOf(i, geo): Pt` ; ids de bords `${i.id}:leg-a` (0, gradué), `${i.id}:leg-b` (1), `${i.id}:hyp` (2).

**Test et commande bornée :**
`~/.cache/tmp/oh45-vm.sh "cd apps/web && npx vitest run src/instruments 2>&1 | tail -25"` — preuve : `set-square.test.ts`
présent, ≥ 7 tests de l'Équerre verts, aucun `FAIL `. Typage : commande GC3.

**Contraintes (recopiées de Global Constraints) :**
- GC1 — Une tâche à la fois : un seul sous-agent, copie d'édition `/Users/jeromedenis/.cache/tmp/oh45-mac` ; rien ne compile ni ne teste sur le Mac.
- GC2 — Tests sur la VM seulement, par `~/.cache/tmp/oh45-vm.sh "<commande>"` ; aucun rebuild Rust.
- GC3 — Commandes bornées ; échec : `FAIL `, `error TS`, code non nul.
- GC4 — Commit sur la VM par la tâche, fichiers un par un, message en anglais, `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; jamais `git add -A`, `.`, `commit -a` ; aucun push.
- GC5 — TDD : rouge montré, puis vert ; aucun test désactivé ni sauté.
- GC7 — Cibles ≥ 48 px d'écran (poignée de 48 px).
- GC10 — Rapport : sorties rouge et verte, typage, hash du commit, lignes `Réutilisation :`.

**Interdits :** aucun DOM ; aucun autre fichier d'`instruments/` touché.

**Terminé quand :** `set-square.test.ts` passe, le dossier reste vert, commit fait.

**Étapes :**

- [ ] **Étape 1 : test rouge** — `apps/web/src/instruments/set-square.test.ts` :

```ts
import { describe, expect, it } from "vitest";
import { IDENTITY } from "../engine/camera";
import { DEFAULT_PREFS, nearestEdge, toLocal, toWorld, zoneAt, type Geo, type Instrument } from "./model";
import { SET_SQUARE, legsOf, squareHandleOf } from "./set-square";

const scale = { unit: "cm" as const, perMm: 6.5, cell: null };
const geo: Geo = { zoom: 1, scale };
const sq = (o: Partial<Instrument> = {}, square: "45" | "30-60" = "45"): Instrument => ({ ...SET_SQUARE.create({ id: "s", page: "p", at: [0, 0] }, scale, { ...DEFAULT_PREFS, square }), ...o });
const len = (e: { a: readonly [number, number]; b: readonly [number, number] }) => Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1]);

describe("Équerre (OH45, #21)", () => {
  it("45° : côtés de l'angle droit de 10 cm ; trois bords qui guident", () => {
    const e = SET_SQUARE.edges(sq(), geo);
    expect(e.map((x) => x.id)).toEqual(["s:leg-a", "s:leg-b", "s:hyp"]);
    const [a, b] = e;
    expect(a!.kind === "segment" && len(a!)).toBeCloseTo(650, 6);
    expect(b!.kind === "segment" && len(b!)).toBeCloseTo(650, 6);
  });
  it("30° et 60° : 8 cm et 13,9 cm, hypoténuse 16 cm", () => {
    const i = sq({}, "30-60");
    expect(legsOf(i)[1]).toBeCloseTo(520, 6);
    expect(legsOf(i)[0]).toBeCloseTo(900.67, 1);
    const hyp = SET_SQUARE.edges(i, geo)[2]!;
    expect(hyp.kind === "segment" && len(hyp)).toBeCloseTo(1040, 6);
  });
  it("+ et − basculent 45° ↔ 30° et 60°, à la taille par défaut de chacune", () => {
    const a = SET_SQUARE.adjust(sq(), 1, scale);
    expect([a.square, a.size]).toEqual(["30-60", 520]);
    const b = SET_SQUARE.adjust(a, -1, scale);
    expect([b.square, b.size]).toEqual(["45", 650]);
  });
  it("zones : corps au centre du cercle inscrit, poignée près du sommet aigu ; bande du côté laissée à la page", () => {
    const i = sq();
    const r = (650 + 650 - Math.hypot(650, 650)) / 2;
    expect(zoneAt(SET_SQUARE.hitShapes(i, geo), r, -r)).toBe("body");
    const [hx, hy] = squareHandleOf(i, geo);
    expect(zoneAt(SET_SQUARE.hitShapes(i, geo), hx, hy)).toBe("rotate");
    expect(zoneAt(SET_SQUARE.hitShapes(i, geo), 325, -8)).toBeNull();
  });
  it("un appui à 10 px dehors de l'hypoténuse la trouve ; sa normale pointe dehors", () => {
    const i = sq();
    const hit = nearestEdge([{ id: "s", edges: SET_SQUARE.edges(i, geo) }], 325 + 7.07, -325 - 7.07, 16, 24);
    expect(hit?.edge.id).toBe("s:hyp");
  });
  it("mesure : angle de 0 à 359°", () => {
    expect(SET_SQUARE.measure(sq({ angle: 200 }), scale, null)).toBe("200°");
    expect(SET_SQUARE.measure(sq({ angle: 30 }), scale, "rotate")).toBe("30°");
  });
  it("Entrée sur le bord 2 : points sur l'hypoténuse ; dessin : un corps, graduations sur le côté a", () => {
    const i = sq({ x: 10, y: 20, angle: 30, edge: 2 });
    const t = SET_SQUARE.trace(i, geo)!;
    for (let k = 0; k < t.length; k += 3) {
      const [lu, lv] = toLocal(i, t[k]!, t[k + 1]!);
      expect(lu - lv).toBeCloseTo(650, 6);
    }
    const parts = SET_SQUARE.paint(sq(), { ...geo, camera: IDENTITY, dpr: 2, chosen: true, guidedEdge: null });
    expect(parts.filter((p) => p.cls === "body")).toHaveLength(1);
    expect(parts.filter((p) => p.cls === "tick").length).toBeGreaterThan(90);
    expect(toWorld(sq(), 0, 0)).toEqual([0, 0]);
  });
});
```

- [ ] **Étape 2 : le voir rouge** — commande de la section : attendu `FAIL ` (`legsOf` absent).

- [ ] **Étape 3 : écrire `apps/web/src/instruments/set-square.ts`** :

```ts
// OH45 (#5, #14, #19, #21) : Équerre. Point d'accroche : le sommet de l'angle droit. Repère local : côté a (gradué) le
// long de u, côté b vers −v (au-dessus du côté a à 0°). 45° : côtés de `size` ; 30° et 60° : `size·√3` et `size`.
import { worldToScreen } from "../engine/camera";
import {
  GUIDE_REACH_IN_PX, TARGET_PX, arcWorld, baseInstrument, dirOf, normDeg, normalOf, screenPath, squareAngle, toWorld,
  type Edge, type Geo, type HitShape, type Instrument, type KindDef, type PaintPart, type PaintView, type Pt,
} from "./model";
import { segmentPoints } from "./trace";
import { angleLabel, mmToWorld, ticksOf } from "./units";

export const SQUARE_45_MM = 100;
export const SQUARE_30_60_MM = 80;
const HANDLE_R_PX = TARGET_PX / 2;
const HANDLE_DRAW_PX = 10;
const LABEL_PX = 28;
const TICK_PX: Readonly<Record<0 | 1 | 2, number>> = { 0: 16, 1: 11, 2: 7 };

export const legsOf = (i: Instrument): readonly [number, number] => (i.square === "45" ? [i.size, i.size] : [i.size * Math.sqrt(3), i.size]);

/** Cercle inscrit, repère local : centre (r, −r). */
function incircle(i: Instrument): { readonly r: number; readonly c: Pt } {
  const [A, B] = legsOf(i);
  const r = (A + B - Math.hypot(A, B)) / 2;
  return { r, c: [r, -r] };
}

/** Poignée de rotation : sur la droite du centre inscrit au sommet aigu du côté a, aux 6/10. */
export function squareHandleOf(i: Instrument, _geo: Geo): Pt {
  const [A] = legsOf(i);
  const { c } = incircle(i);
  return toWorld(i, c[0] + 0.6 * (A - c[0]), c[1] + 0.6 * (0 - c[1]));
}

function edges(i: Instrument, _geo: Geo): Edge[] {
  const [A, B] = legsOf(i);
  const o = toWorld(i, 0, 0);
  const a = toWorld(i, A, 0);
  const b = toWorld(i, 0, -B);
  const [ux, uy] = dirOf(i.angle);
  const [vx, vy] = normalOf(i.angle);
  // Normale de l'hypoténuse, dehors : (B·u − A·v) / H dans le repère local (côté opposé au sommet de l'angle droit).
  const H = Math.hypot(A, B);
  const hn: Pt = [(B * ux - A * vx) / H, (B * uy - A * vy) / H];
  return [
    { kind: "segment", id: `${i.id}:leg-a`, a: o, b: a, n: [vx, vy] },
    { kind: "segment", id: `${i.id}:leg-b`, a: o, b, n: [-ux, -uy] },
    { kind: "segment", id: `${i.id}:hyp`, a, b, n: hn },
  ];
}

function hitShapes(i: Instrument, geo: Geo): HitShape[] {
  const [A, B] = legsOf(i);
  const { r, c } = incircle(i);
  const k = Math.max(0, (r - GUIDE_REACH_IN_PX / geo.zoom) / r);
  const inset = ([lu, lv]: Pt): Pt => toWorld(i, c[0] + k * (lu - c[0]), c[1] + k * (lv - c[1]));
  return [
    { zone: "body", kind: "poly", pts: [inset([0, 0]), inset([A, 0]), inset([0, -B])] },
    { zone: "rotate", kind: "disc", c: squareHandleOf(i, geo), r: HANDLE_R_PX / geo.zoom },
  ];
}

function paint(i: Instrument, view: PaintView): PaintPart[] {
  const { camera: cam, dpr, zoom } = view;
  const sharp = squareAngle(i.angle);
  const [A, B] = legsOf(i);
  const tri = [toWorld(i, 0, 0), toWorld(i, A, 0), toWorld(i, 0, -B)];
  const out: PaintPart[] = [{ tag: "path", d: screenPath(cam, tri, true, sharp, dpr), cls: "body" }];
  for (const t of ticksOf(A, view.scale, zoom)) {
    out.push({ tag: "path", d: screenPath(cam, [toWorld(i, t.at, 0), toWorld(i, t.at, -TICK_PX[t.level] / zoom)], false, sharp, dpr), cls: "tick" });
    if (t.label === null) continue;
    const [wx, wy] = toWorld(i, t.at, -LABEL_PX / zoom);
    const [x, y] = worldToScreen(cam, wx, wy);
    out.push({ tag: "text", x, y, text: t.label, rotate: -i.angle, cls: "label" });
  }
  for (const e of edges(i, view)) {
    if (e.kind === "segment" && e.id === view.guidedEdge) out.push({ tag: "path", d: screenPath(cam, [e.a, e.b], false, false, dpr), cls: "edge-guided" });
  }
  out.push({ tag: "path", d: screenPath(cam, arcWorld(squareHandleOf(i, view), HANDLE_DRAW_PX / zoom, 0, 360, 15), true, false, dpr), cls: "handle" });
  if (view.chosen) out.push({ tag: "path", d: screenPath(cam, tri, true, sharp, dpr), cls: "outline" });
  return out;
}

export const SET_SQUARE: KindDef = {
  kind: "set-square",
  label: "Équerre",
  create: (b, scale, prefs) => baseInstrument("set-square", b, mmToWorld(scale, prefs.square === "45" ? SQUARE_45_MM : SQUARE_30_60_MM), prefs),
  edges,
  hitShapes,
  measure: (i) => angleLabel(Math.round(normDeg(i.angle)) % 360),
  adjust(i, _dir, scale) {
    const square = i.square === "45" ? "30-60" : "45";
    return { ...i, square, size: mmToWorld(scale, square === "45" ? SQUARE_45_MM : SQUARE_30_60_MM) };
  },
  trace(i, geo) {
    const e = edges(i, geo)[i.edge % 3]!;
    return e.kind === "segment" ? segmentPoints(e.a, e.b, geo.zoom) : null;
  },
  paint,
};
```

- [ ] **Étape 4 : le voir vert** — commande de la section, puis le typage.

- [ ] **Étape 5 : commit** —
  `~/.cache/tmp/oh45-vm.sh "git add apps/web/src/instruments/set-square.ts apps/web/src/instruments/set-square.test.ts && git commit -m 'feat(instruments): add the set square' -m 'Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>'"`.

<a id="tache-t8"></a>
### Tâche T8 — Rapporteur

**Objectif :** remplir `protractor.ts` : demi-cercle par défaut ou cercle entier, rayon 6 cm ; graduations 1°, 5°, 10°
(chiffres tous les 10°, deux sens) ; une marque glissée de 0 au repère, au degré entier ; « Tracer » dessine la forme
choisie : Arc (de 0 à la marque), Secteur (arc et deux rayons), Arc fermé (arc et corde) ; l'arc et la base guident le
Stylo ; intérieur → déplacer, bande de l'arc → tourner, pastille → marque. Cadrage #14, #19, #22, #30 ; S3 ; H1-6.

**Fichiers :**
- Modifier (remplacer l'amorce) : `apps/web/src/instruments/protractor.ts`
- Créer (test) : `apps/web/src/instruments/protractor.test.ts`

**Interfaces :**
- Consomme (T1) : `KindDef`, `Instrument`, `Geo`, `Edge`, `HitShape`, `PaintPart`, `PaintView`, `Pt`, `baseInstrument`,
  `toWorld`, `dirOf`, `normalOf`, `normDeg`, `angleOf`, `arcWorld`, `screenPath`, `TARGET_PX`, `GUIDE_REACH_IN_PX`,
  `DEFAULT_PREFS`, `zoneAt`, `dragInstrument` (`./model`) ; `angleLabel`, `mmToWorld` (`./units`) ; garder
  `PROTRACTOR_MM = 60` et `PROTRACTOR`.
- Consomme (T5) : `arcPoints`, `sectorPoints`, `closedArcPoints` (`./trace`).
- Réutilise : `apps/web/src/engine/render/grid-paint.ts:7` — `MIN_GRID_PX` (seuil des traits de 1°) ; `apps/web/src/engine/camera.ts:20` — `worldToScreen`.
- Produit : `PROTRACTOR: KindDef` complet ; `markOf(i): Pt` (centre de la pastille, monde) ; `MARK_RADIUS = 0.72` ;
  ids de bords `${i.id}:arc` (0) et, en demi-cercle, `${i.id}:base` (1).

**Test et commande bornée :**
`~/.cache/tmp/oh45-vm.sh "cd apps/web && npx vitest run src/instruments 2>&1 | tail -25"` — preuve : `protractor.test.ts`
présent, ≥ 8 tests du Rapporteur verts, aucun `FAIL `. Typage : commande GC3.

**Contraintes (recopiées de Global Constraints) :**
- GC1 — Une tâche à la fois : un seul sous-agent, copie d'édition `/Users/jeromedenis/.cache/tmp/oh45-mac` ; rien ne compile ni ne teste sur le Mac.
- GC2 — Tests sur la VM seulement, par `~/.cache/tmp/oh45-vm.sh "<commande>"` ; aucun rebuild Rust.
- GC3 — Commandes bornées ; échec : `FAIL `, `error TS`, code non nul.
- GC4 — Commit sur la VM par la tâche, fichiers un par un, message en anglais, `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; jamais `git add -A`, `.`, `commit -a` ; aucun push.
- GC5 — TDD : rouge montré, puis vert ; aucun test désactivé ni sauté.
- GC7 — Cibles ≥ 48 px d'écran (pastille de 48 px, bande de l'arc de 32 px hors de la bande de 16 px du Stylo).
- GC10 — Rapport : sorties rouge et verte, typage, hash du commit, lignes `Réutilisation :`.

**Interdits :** aucun DOM ; aucun autre fichier d'`instruments/` touché.

**Terminé quand :** `protractor.test.ts` passe, le dossier reste vert, commit fait.

**Étapes :**

- [ ] **Étape 1 : test rouge** — `apps/web/src/instruments/protractor.test.ts` :

```ts
import { describe, expect, it } from "vitest";
import { IDENTITY } from "../engine/camera";
import { DEFAULT_PREFS, dirOf, dragInstrument, zoneAt, type DragCtx, type Geo, type Instrument } from "./model";
import { PROTRACTOR, markOf } from "./protractor";

const scale = { unit: "cm" as const, perMm: 6.5, cell: null };
const geo: Geo = { zoom: 1, scale };
const ctx: DragCtx = { ...geo, snap: true, magnet: () => null };
const pro = (o: Partial<Instrument> = {}): Instrument => ({ ...PROTRACTOR.create({ id: "p", page: "pg", at: [0, 0] }, scale, DEFAULT_PREFS), ...o });
const R = 390;
const onCircle = (deg: number, r: number): [number, number] => { const [x, y] = dirOf(deg); return [x * r, y * r]; };
const pts = (a: readonly number[]) => Array.from({ length: a.length / 3 }, (_, k) => [a[3 * k]!, a[3 * k + 1]!] as const);

describe("Rapporteur (OH45, #22)", () => {
  it("demi-cercle de 6 cm : arc de 0 à 180° et base ; cercle entier : un seul arc", () => {
    expect(pro().size).toBe(R);
    expect(PROTRACTOR.edges(pro(), geo)).toMatchObject([{ kind: "arc", id: "p:arc", r: R, from: 0, to: 180 }, { kind: "segment", id: "p:base" }]);
    expect(PROTRACTOR.edges(pro({ half: false }), geo)).toMatchObject([{ kind: "arc", from: 0, to: 360 }]);
  });
  it("glisser la pastille à 60° : marque 60, « 60° »", () => {
    const i = dragInstrument(PROTRACTOR, pro(), "mark", markOf(pro()), onCircle(60, 200), ctx);
    expect(i.mark).toBe(60);
    expect(PROTRACTOR.measure(i, scale, "mark")).toBe("60°");
  });
  it("demi-cercle : la marque reste de 0 à 180 ; cercle entier : de 0 à 359", () => {
    expect(dragInstrument(PROTRACTOR, pro(), "mark", [0, 0], onCircle(250, 200), ctx).mark).toBe(180);
    expect(dragInstrument(PROTRACTOR, pro(), "mark", [0, 0], onCircle(300, 200), ctx).mark).toBe(0);
    expect(dragInstrument(PROTRACTOR, pro({ half: false }), "mark", [0, 0], onCircle(300, 200), ctx).mark).toBe(300);
  });
  it("+ et − : un degré, bornés en demi-cercle, en boucle en cercle entier", () => {
    expect(PROTRACTOR.adjust(pro({ mark: 60 }), 1, scale).mark).toBe(61);
    expect(PROTRACTOR.adjust(pro({ mark: 180 }), 1, scale).mark).toBe(180);
    expect(PROTRACTOR.adjust(pro({ mark: 359, half: false }), 1, scale).mark).toBe(0);
    expect(PROTRACTOR.adjust(pro({ mark: 0 }), -1, scale).mark).toBe(0);
  });
  it("Tracer : Arc de 0 à la marque ; Secteur du centre au centre ; Arc fermé revient au premier point ; marque 0 : rien", () => {
    const arc = pts(PROTRACTOR.trace(pro({ mark: 90 }), geo)!);
    expect(arc[0]![0]).toBeCloseTo(R, 6);
    expect(arc.at(-1)![1]).toBeCloseTo(-R, 6);
    const sector = pts(PROTRACTOR.trace(pro({ mark: 90, shape: "sector" }), geo)!);
    expect(sector[0]).toEqual([0, 0]);
    expect(sector.at(-1)![0]).toBeCloseTo(0, 6);
    expect(sector.at(-1)![1]).toBeCloseTo(0, 6);
    const closed = pts(PROTRACTOR.trace(pro({ mark: 90, shape: "closed-arc" }), geo)!);
    expect(closed.at(-1)![0]).toBeCloseTo(closed[0]![0], 6);
    expect(closed.at(-1)![1]).toBeCloseTo(closed[0]![1], 6);
    expect(PROTRACTOR.trace(pro({ mark: 0 }), geo)).toBeNull();
  });
  it("zones : pastille, bande de l'arc, intérieur ; les 16 px intérieurs de l'arc laissés au Stylo", () => {
    const i = pro({ mark: 60 });
    const z = (p: readonly [number, number]) => zoneAt(PROTRACTOR.hitShapes(i, geo), p[0], p[1]);
    expect(z(markOf(i))).toBe("mark");
    expect(z(onCircle(120, R - 30))).toBe("rotate");
    expect(z(onCircle(90, 100))).toBe("body");
    expect(z(onCircle(90, R - 8))).toBeNull();
    expect(zoneAt(PROTRACTOR.hitShapes(pro({ half: false }), geo), ...onCircle(270, R - 30))).toBe("rotate");
  });
  it("dessin : 181 traits de 1° à zoom 1, chiffres tous les 10° dans les deux sens", () => {
    const parts = PROTRACTOR.paint(pro(), { ...geo, camera: IDENTITY, dpr: 2, chosen: false, guidedEdge: null });
    expect(parts.filter((p) => p.cls === "tick")).toHaveLength(181);
    const labels = parts.filter((p) => p.tag === "text").map((p) => (p.tag === "text" ? p.text : ""));
    expect(labels).toHaveLength(38);
    expect(labels.slice(0, 2)).toEqual(["0", "180"]);
  });
  it("mesure en rotation : l'angle du rapporteur", () => {
    expect(PROTRACTOR.measure(pro({ angle: 45, mark: 10 }), scale, "rotate")).toBe("45°");
    expect(PROTRACTOR.measure(pro({ angle: 45, mark: 10 }), scale, null)).toBe("10°");
  });
});
```

- [ ] **Étape 2 : le voir rouge** — commande de la section : attendu `FAIL ` (`markOf` absent).

- [ ] **Étape 3 : écrire `apps/web/src/instruments/protractor.ts`** :

```ts
// OH45 (#14, #19, #22) : Rapporteur. Point d'accroche : le centre. Demi-cercle au-dessus de la base (angles de `angle`
// à `angle + 180`, sens des maths) ou cercle entier. Marque : degrés entiers depuis `angle`. Bords : l'arc et la base.
import { worldToScreen } from "../engine/camera";
import { MIN_GRID_PX } from "../engine/render/grid-paint";
import {
  GUIDE_REACH_IN_PX, TARGET_PX, angleOf, arcWorld, baseInstrument, dirOf, normDeg, normalOf, screenPath, toWorld,
  type Edge, type Geo, type HitShape, type Instrument, type KindDef, type PaintPart, type PaintView, type Pt,
} from "./model";
import { arcPoints, closedArcPoints, sectorPoints } from "./trace";
import { angleLabel, mmToWorld } from "./units";

export const PROTRACTOR_MM = 60;
export const MARK_RADIUS = 0.72;
const RING_PX = 32;
const HANDLE_R_PX = TARGET_PX / 2;
const HANDLE_DRAW_PX = 10;
const TICK_PX = { 1: 7, 5: 11, 10: 16 } as const;
const RAD = Math.PI / 180;

const spanOf = (i: Instrument): number => (i.half ? 180 : 360);
const centerOf = (i: Instrument): Pt => [i.x, i.y];
const at = (i: Instrument, deg: number, r: number): Pt => {
  const [dx, dy] = dirOf(i.angle + deg);
  return [i.x + r * dx, i.y + r * dy];
};
export const markOf = (i: Instrument): Pt => at(i, i.mark, MARK_RADIUS * i.size);

function edges(i: Instrument, _geo: Geo): Edge[] {
  const from = normDeg(i.angle);
  const arc: Edge = { kind: "arc", id: `${i.id}:arc`, c: centerOf(i), r: i.size, from, to: from + spanOf(i) };
  if (!i.half) return [arc];
  return [arc, { kind: "segment", id: `${i.id}:base`, a: toWorld(i, -i.size, 0), b: toWorld(i, i.size, 0), n: normalOf(i.angle) }];
}

function hitShapes(i: Instrument, geo: Geo): HitShape[] {
  const z = geo.zoom;
  const band = GUIDE_REACH_IN_PX / z;
  const outer = i.size - band;
  const inner = Math.max(0, outer - RING_PX / z);
  const a0 = i.angle;
  const span = spanOf(i);
  const ring = [...arcWorld(centerOf(i), outer, a0, a0 + span), ...arcWorld(centerOf(i), inner, a0, a0 + span).reverse()];
  const d = i.half && inner > 0 ? Math.asin(Math.min(1, band / inner)) / RAD : 0;
  const body = arcWorld(centerOf(i), inner, a0 + d, a0 + span - d);
  return [
    { zone: "mark", kind: "disc", c: markOf(i), r: HANDLE_R_PX / z },
    { zone: "rotate", kind: "poly", pts: ring },
    { zone: "body", kind: "poly", pts: body },
  ];
}

function paint(i: Instrument, view: PaintView): PaintPart[] {
  const { camera: cam, dpr, zoom } = view;
  const span = spanOf(i);
  const R = i.size;
  const outline = arcWorld(centerOf(i), R, i.angle, i.angle + span);
  const out: PaintPart[] = [{ tag: "path", d: screenPath(cam, outline, true, false, dpr), cls: "body" }];
  const step = R * zoom * RAD >= MIN_GRID_PX ? 1 : 5 * R * zoom * RAD >= MIN_GRID_PX ? 5 : 10;
  const last = i.half ? 180 : 359;
  for (let deg = 0; deg <= last; deg += step) {
    const len = deg % 10 === 0 ? TICK_PX[10] : deg % 5 === 0 ? TICK_PX[5] : TICK_PX[1];
    out.push({ tag: "path", d: screenPath(cam, [at(i, deg, R), at(i, deg, R - len / zoom)], false, false, dpr), cls: "tick" });
    if (deg % 10 !== 0) continue;
    for (const [value, r] of [[deg, R - 30 / zoom], [(span - deg) % 360, R - 46 / zoom]] as const) {
      const [wx, wy] = at(i, deg, r);
      const [x, y] = worldToScreen(cam, wx, wy);
      out.push({ tag: "text", x, y, text: String(value), rotate: 90 - (i.angle + deg), cls: "label" });
    }
  }
  out.push({ tag: "path", d: screenPath(cam, [centerOf(i), at(i, i.mark, R)], false, false, dpr), cls: "mark" });
  out.push({ tag: "path", d: screenPath(cam, arcWorld(markOf(i), HANDLE_DRAW_PX / zoom, 0, 360, 15), true, false, dpr), cls: "handle" });
  for (const e of edges(i, view)) {
    if (e.id !== view.guidedEdge) continue;
    const line = e.kind === "segment" ? [e.a, e.b] : arcWorld(e.c, e.r, e.from, e.to);
    out.push({ tag: "path", d: screenPath(cam, line, false, false, dpr), cls: "edge-guided" });
  }
  if (view.chosen) out.push({ tag: "path", d: screenPath(cam, outline, true, false, dpr), cls: "outline" });
  return out;
}

export const PROTRACTOR: KindDef = {
  kind: "protractor",
  label: "Rapporteur",
  create: (b, scale, prefs) => baseInstrument("protractor", b, mmToWorld(scale, PROTRACTOR_MM), prefs),
  edges,
  hitShapes,
  measure: (i, _scale, zone) => (zone === "rotate" ? angleLabel(Math.round(normDeg(i.angle)) % 360) : angleLabel(i.mark)),
  adjust(i, dir) {
    return { ...i, mark: i.half ? Math.min(180, Math.max(0, i.mark + dir)) : normDeg(i.mark + dir) };
  },
  drag(i0, zone, _from, to) {
    if (zone !== "mark") return i0;
    const rel = normDeg(angleOf(to[0] - i0.x, to[1] - i0.y) - i0.angle);
    const mark = i0.half ? (rel <= 180 ? rel : rel > 270 ? 0 : 180) : rel;
    return { ...i0, mark: Math.round(mark) % 360 };
  },
  trace(i, geo) {
    if (i.mark === 0) return null;
    const a0 = i.angle;
    const a1 = i.angle + i.mark;
    const c = centerOf(i);
    if (i.shape === "sector") return sectorPoints(c, i.size, a0, a1, geo.zoom);
    if (i.shape === "closed-arc") return closedArcPoints(c, i.size, a0, a1, geo.zoom);
    return arcPoints(c, i.size, a0, a1, geo.zoom);
  },
  paint,
};
```

- [ ] **Étape 4 : le voir vert** — commande de la section, puis le typage.

- [ ] **Étape 5 : commit** —
  `~/.cache/tmp/oh45-vm.sh "git add apps/web/src/instruments/protractor.ts apps/web/src/instruments/protractor.test.ts && git commit -m 'feat(instruments): add the protractor' -m 'Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>'"`.

<a id="tache-t9"></a>
### Tâche T9 — Compas

**Objectif :** remplir `compass.ts` : rayon 4 cm par défaut, de 0,5 à 40 cm ; pointe sèche → déplacer ; charnière →
rayon (la mine aimantée aux nœuds) ; crayon → tourner en traçant ; tête → tourner sans tracer ; Entrée trace le cercle ;
un tour complet du crayon ferme le cercle (un seul trait) ; aucun bord ne guide le Stylo. Cadrage #14, #19, #23, #24, #30 ; S3, S4.

**Fichiers :**
- Modifier (remplacer l'amorce) : `apps/web/src/instruments/compass.ts`
- Créer (test) : `apps/web/src/instruments/compass.test.ts`

**Interfaces :**
- Consomme (T1) : `KindDef`, `Instrument`, `Geo`, `HitShape`, `PaintPart`, `PaintView`, `InstrumentScale`, `Pt`,
  `baseInstrument`, `toWorld`, `dirOf`, `angleOf`, `normDeg`, `arcWorld`, `screenPath`, `TARGET_PX`, `DEFAULT_PREFS`,
  `zoneAt`, `dragInstrument` (`./model`) ; `lengthLabel`, `mmToWorld` (`./units`) ; garder `COMPASS_DEFAULT_MM = 40` et `COMPASS`.
- Consomme (T5) : `arcPoints`, `circlePoints` (`./trace`).
- Produit : `COMPASS: KindDef` complet ; `COMPASS_MIN_MM = 5`, `COMPASS_MAX_MM = 400` ; `clampRadius(r, scale): number` ;
  `pencilOf(i): Pt`, `hingeOf(i, geo): Pt`, `headOf(i, geo): Pt` ; `sweepStep(prev: number, next: number): number`
  (écart d'angle signé dans ]−180, 180]) ; `arcOfSweep(i0: Instrument, sweep: number, zoom: number): number[] | null`
  (null sous 1° ; un tour ou plus : cercle fermé depuis l'angle de départ).

**Test et commande bornée :**
`~/.cache/tmp/oh45-vm.sh "cd apps/web && npx vitest run src/instruments 2>&1 | tail -25"` — preuve : `compass.test.ts`
présent, ≥ 8 tests du Compas verts, aucun `FAIL `. Typage : commande GC3.

**Contraintes (recopiées de Global Constraints) :**
- GC1 — Une tâche à la fois : un seul sous-agent, copie d'édition `/Users/jeromedenis/.cache/tmp/oh45-mac` ; rien ne compile ni ne teste sur le Mac.
- GC2 — Tests sur la VM seulement, par `~/.cache/tmp/oh45-vm.sh "<commande>"` ; aucun rebuild Rust.
- GC3 — Commandes bornées ; échec : `FAIL `, `error TS`, code non nul.
- GC4 — Commit sur la VM par la tâche, fichiers un par un, message en anglais, `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; jamais `git add -A`, `.`, `commit -a` ; aucun push.
- GC5 — TDD : rouge montré, puis vert ; aucun test désactivé ni sauté.
- GC7 — Cibles ≥ 48 px d'écran (pointe, charnière, crayon, tête : disques de 48 px).
- GC10 — Rapport : sorties rouge et verte, typage, hash du commit, lignes `Réutilisation :`.

**Interdits :** aucun DOM ; aucun autre fichier d'`instruments/` touché ; aucun appel de `snapPoint`.

**Terminé quand :** `compass.test.ts` passe, le dossier reste vert, commit fait.

**Étapes :**

- [ ] **Étape 1 : test rouge** — `apps/web/src/instruments/compass.test.ts` :

```ts
import { describe, expect, it } from "vitest";
import { COMPASS, arcOfSweep, headOf, hingeOf, pencilOf, sweepStep } from "./compass";
import { DEFAULT_PREFS, dragInstrument, zoneAt, type DragCtx, type Geo, type Instrument } from "./model";

const scale = { unit: "cm" as const, perMm: 6.5, cell: null };
const geo: Geo = { zoom: 1, scale };
const ctx = (o: Partial<DragCtx> = {}): DragCtx => ({ ...geo, snap: false, magnet: () => null, ...o });
const cmp = (o: Partial<Instrument> = {}): Instrument => ({ ...COMPASS.create({ id: "c", page: "pg", at: [100, 100] }, scale, DEFAULT_PREFS), ...o });
const pts = (a: readonly number[]) => Array.from({ length: a.length / 3 }, (_, k) => [a[3 * k]!, a[3 * k + 1]!] as const);

describe("Compas (OH45, #23)", () => {
  it("rayon 4 cm ; aucun bord ne guide le Stylo ; « 4 cm »", () => {
    expect(cmp().size).toBe(260);
    expect(COMPASS.edges(cmp(), geo)).toEqual([]);
    expect(COMPASS.measure(cmp(), scale, null)).toBe("4 cm");
  });
  it("zones : pointe, crayon, charnière, tête", () => {
    const i = cmp();
    const z = (p: readonly [number, number]) => zoneAt(COMPASS.hitShapes(i, geo), p[0], p[1]);
    expect(z([100, 100])).toBe("point");
    expect(z(pencilOf(i))).toBe("pencil");
    expect(z(hingeOf(i, geo))).toBe("hinge");
    expect(z(headOf(i, geo))).toBe("head");
  });
  it("charnière tirée de 1 cm vers la mine : rayon + 2 cm, « 6 cm » ; bornes 0,5 et 40 cm", () => {
    const h = hingeOf(cmp(), geo);
    const i = dragInstrument(COMPASS, cmp(), "hinge", h, [h[0] + 65, h[1]], ctx());
    expect(COMPASS.measure(i, scale, "hinge")).toBe("6 cm");
    expect(dragInstrument(COMPASS, cmp(), "hinge", h, [h[0] - 5000, h[1]], ctx()).size).toBe(32.5);
    expect(dragInstrument(COMPASS, cmp(), "hinge", h, [h[0] + 5000, h[1]], ctx()).size).toBe(2600);
  });
  it("aimant : la mine va au nœud ; rayon et angle suivent", () => {
    const h = hingeOf(cmp(), geo);
    const i = dragInstrument(COMPASS, cmp(), "hinge", h, [h[0] + 10, h[1]], ctx({ magnet: () => [400, -300] }));
    expect(i.size).toBeCloseTo(500, 6);
    expect(i.angle).toBeCloseTo(53.13, 2);
  });
  it("crayon tourné d'un quart de tour : angle 90 (tourner est commun) ; tête : idem, sans tracé", () => {
    expect(dragInstrument(COMPASS, cmp(), "pencil", pencilOf(cmp()), [100, -160], ctx()).angle).toBeCloseTo(90, 6);
    expect(dragInstrument(COMPASS, cmp(), "head", [360, 100], [100, -160], ctx()).angle).toBeCloseTo(90, 6);
  });
  it("Entrée : un cercle fermé autour de la pointe", () => {
    const c = pts(COMPASS.trace(cmp(), geo)!);
    for (const [x, y] of c) expect(Math.hypot(x - 100, y - 100)).toBeCloseTo(260, 6);
    expect(c[0]![0]).toBeCloseTo(c.at(-1)![0], 6);
    expect(c[0]![1]).toBeCloseTo(c.at(-1)![1], 6);
  });
  it("arcOfSweep : quart de tour depuis l'angle de départ ; un tour ou plus : cercle fermé ; sous 1° : rien ; sweepStep signé", () => {
    const q = pts(arcOfSweep(cmp(), 90, 1)!);
    expect(q[0]![0]).toBeCloseTo(360, 6);
    expect(q.at(-1)![1]).toBeCloseTo(-160, 6);
    const full = pts(arcOfSweep(cmp(), 400, 1)!);
    expect(full[0]![0]).toBeCloseTo(full.at(-1)![0], 6);
    expect(arcOfSweep(cmp(), 0.5, 1)).toBeNull();
    expect(sweepStep(350, 10)).toBeCloseTo(20, 9);
    expect(sweepStep(10, 350)).toBeCloseTo(-20, 9);
  });
  it("+ et − : 5 mm ; page à grille en cases : une case", () => {
    expect(COMPASS.adjust(cmp(), 1, scale).size).toBe(292.5);
    expect(COMPASS.adjust(cmp(), 1, { unit: "cases", perMm: 6.5, cell: 50 }).size).toBe(310);
  });
});
```

- [ ] **Étape 2 : le voir rouge** — commande de la section : attendu `FAIL ` (`pencilOf` absent).

- [ ] **Étape 3 : écrire `apps/web/src/instruments/compass.ts`** :

```ts
// OH45 (#14, #19, #23, #24) : Compas. Point d'accroche : la pointe sèche. La mine est à `size` le long de u ; la
// charnière au-dessus du milieu des branches ; la tête au-dessus de la charnière. Aucun bord ne guide le Stylo : le
// compas trace par son crayon (la couche accumule l'angle, `arcOfSweep`) ou par Entrée (le cercle).
import {
  TARGET_PX, arcWorld, baseInstrument, dirOf, normDeg, screenPath, toWorld,
  type Geo, type HitShape, type Instrument, type InstrumentScale, type KindDef, type PaintPart, type PaintView, type Pt,
} from "./model";
import { arcPoints, circlePoints } from "./trace";
import { lengthLabel, mmToWorld } from "./units";

export const COMPASS_DEFAULT_MM = 40;
export const COMPASS_MIN_MM = 5;
export const COMPASS_MAX_MM = 400;
const HINGE_MIN_PX = 64;
const R_PX = TARGET_PX / 2;
const DRAW_PX = 8;

export const clampRadius = (r: number, scale: InstrumentScale): number => Math.min(mmToWorld(scale, COMPASS_MAX_MM), Math.max(mmToWorld(scale, COMPASS_MIN_MM), r));
export const pencilOf = (i: Instrument): Pt => toWorld(i, i.size, 0);
const rise = (i: Instrument, geo: Geo): number => Math.max(i.size * 0.5, HINGE_MIN_PX / geo.zoom);
export const hingeOf = (i: Instrument, geo: Geo): Pt => toWorld(i, i.size / 2, -rise(i, geo));
export const headOf = (i: Instrument, geo: Geo): Pt => toWorld(i, i.size / 2, -rise(i, geo) - TARGET_PX / geo.zoom);

/** Écart d'angle signé de `prev` à `next`, dans ]−180, 180] : la couche l'ajoute à chaque mouvement du crayon. */
export const sweepStep = (prev: number, next: number): number => {
  const d = normDeg(next - prev + 180) - 180;
  return d === -180 ? 180 : d;
};

/** Arc tracé par le crayon depuis l'angle de départ de `i0` ; un tour ou plus : le cercle, fermé, en un seul trait. */
export function arcOfSweep(i0: Instrument, sweep: number, zoom: number): number[] | null {
  if (Math.abs(sweep) < 1) return null;
  const s = Math.max(-360, Math.min(360, sweep));
  return arcPoints([i0.x, i0.y], i0.size, i0.angle, i0.angle + s, zoom);
}

function hitShapes(i: Instrument, geo: Geo): HitShape[] {
  const r = R_PX / geo.zoom;
  return [
    { zone: "point", kind: "disc", c: [i.x, i.y], r },
    { zone: "pencil", kind: "disc", c: pencilOf(i), r },
    { zone: "hinge", kind: "disc", c: hingeOf(i, geo), r },
    { zone: "head", kind: "disc", c: headOf(i, geo), r },
  ];
}

function paint(i: Instrument, view: PaintView): PaintPart[] {
  const { camera: cam, dpr, zoom } = view;
  const p: Pt = [i.x, i.y];
  const h = hingeOf(i, view);
  const disc = (c: Pt): string => screenPath(cam, arcWorld(c, DRAW_PX / zoom, 0, 360, 15), true, false, dpr);
  const out: PaintPart[] = [
    { tag: "path", d: screenPath(cam, [p, h, pencilOf(i)], false, false, dpr), cls: "mark" },
    { tag: "path", d: screenPath(cam, [h, headOf(i, view)], false, false, dpr), cls: "mark" },
    { tag: "path", d: disc(p), cls: "handle" },
    { tag: "path", d: disc(h), cls: "handle" },
    { tag: "path", d: disc(headOf(i, view)), cls: "handle" },
    { tag: "path", d: disc(pencilOf(i)), cls: "handle" },
  ];
  if (view.chosen) out.push({ tag: "path", d: screenPath(cam, [p, pencilOf(i)], false, false, dpr), cls: "outline" });
  return out;
}

export const COMPASS: KindDef = {
  kind: "compass",
  label: "Compas",
  create: (b, scale, prefs) => baseInstrument("compass", b, mmToWorld(scale, COMPASS_DEFAULT_MM), prefs),
  edges: () => [],
  hitShapes,
  measure: (i, scale) => lengthLabel(i.size, scale),
  adjust(i, dir, scale) {
    const step = scale.unit === "cases" && scale.cell !== null ? scale.cell : mmToWorld(scale, 5);
    return { ...i, size: clampRadius(i.size + dir * step, scale) };
  },
  drag(i0, zone, from, to, ctx) {
    if (zone !== "hinge") return i0;
    const [ux, uy] = dirOf(i0.angle);
    const r = clampRadius(i0.size + 2 * ((to[0] - from[0]) * ux + (to[1] - from[1]) * uy), ctx.scale);
    const m = ctx.magnet(i0.x + r * ux, i0.y + r * uy);
    if (m === null) return { ...i0, size: r };
    const dx = m[0] - i0.x;
    const dy = m[1] - i0.y;
    return { ...i0, size: clampRadius(Math.hypot(dx, dy), ctx.scale), angle: normDeg((Math.atan2(-dy, dx) * 180) / Math.PI) };
  },
  trace: (i, geo) => circlePoints([i.x, i.y], i.size, geo.zoom),
  paint,
};
```

- [ ] **Étape 4 : le voir vert** — commande de la section, puis le typage.

- [ ] **Étape 5 : commit** —
  `~/.cache/tmp/oh45-vm.sh "git add apps/web/src/instruments/compass.ts apps/web/src/instruments/compass.test.ts && git commit -m 'feat(instruments): add the compass' -m 'Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>'"`.

<a id="tache-t10"></a>
### Tâche T10 — Couche des instruments : dessin, gestes, clavier, guide

**Objectif :** la vue des instruments : une couche SVG ajoutée à la main dans `.rb-stages`, au-dessus de `#stage`,
alignée sur la scène et redessinée à chaque caméra ; un groupe focalisable `[data-instrument]` par instrument de la
page montrée, ses zones de prise en chemins transparents ; gestes au doigt (un `startPointerGesture` par pointeur,
deux doigts sur le même instrument = rotation et déplacement, second doigt sur la page laissé à la page, paume :
un doigt tient l'instrument sans le bouger pendant qu'un stylet trace, molette rendue au moteur, clic droit et appui
long sans menu natif) ; table clavier de #30 ; bulle de mesure et zone `aria-live` ; source du trait guidé posée sur
le moteur ; crayon du compas qui trace (étape de rotation avant le tracé). Cadrage #5, #6, #10 à #19, #24, #30 ; DA-1,
DA-3 ; S1, S2, S3, S4 ; H1-3, H1-4, H2-4, H2-6.

**Fichiers :**
- Créer : `apps/web/src/ui/InstrumentLayer.tsx`
- Créer (test) : `apps/web/src/ui/InstrumentLayer.test.tsx`
- Modifier : `apps/web/src/ui/pointer-gesture.ts:40-66` (filtrer les événements par `pointerId`)
- Modifier (test) : `apps/web/src/ui/pointer-gesture.test.ts` (ajout ; le créer, en happy-dom, s'il n'existe pas)

**Interfaces :**
- Consomme (T1) : `defOf` (`../instruments/kinds`) ; `GUIDE_REACH_IN_PX`, `GUIDE_REACH_OUT_PX`, `arcWorld`, `dragInstrument`,
  `nearestEdge`, `normDeg`, `projectOn`, `screenPath`, `twoFinger`, `zoneAt`, types `DragCtx`, `Geo`, `HitShape`, `Instrument`,
  `MeasureUnit`, `PaintPart`, `PaintView`, `Pt`, `Zone` (`../instruments/model`) ; `scaleOf(page, prefer)` (`../instruments/units`).
- Consomme (T3) : `Engine.setStrokeGuide`, `Engine.commitTrace`, `Engine.traceStyle`, `Engine.traceBlocked`, types `StrokeGuide`, `StrokeGuideSource`.
- Consomme (T5) : `InstrumentStore` (`get`, `onPage`, `update`, `settle`, `apply`, `remove`, `choose`, `chosen`, `lastPosed`, `prefs`, `subscribe`) ;
  `traceTo`, `TRACE_BLOCKED_TEXT` (`../instruments/trace`).
- Consomme (T9) : `arcOfSweep(i0, sweep, zoom)`, `sweepStep(prev, next)` (`../instruments/compass`).
- Réutilise (étendu) : `apps/web/src/ui/pointer-gesture.ts:19` — `startPointerGesture(e, { accept, move, finish })` : un appel par pointeur ; les événements d'un autre `pointerId` sont ignorés (sans `pointerId`, comme avant).
- Réutilise : `apps/web/src/engine/camera.ts:16`, `:20` — `screenToWorld`, `worldToScreen` ; `apps/web/src/engine/engine.ts:373` — `Engine.onCamera(cb)`, `Engine.camera()` ; `:382` — `Engine.onState(cb)`.
- Réutilise : `apps/web/src/engine/engine.ts:375` — `Engine.wheel(e: WheelInput)` (molette au-dessus d'un instrument).
- Réutilise : `apps/web/src/engine/tools/magnet.ts:14`, `:19` — `magnetOn({ doc, page, alt })`, `magnetPoint(ctx, page, x, y)` (un seul état `grid.snap`, Alt le coupe).
- Réutilise : `apps/web/src/engine/tools/grid-walk.ts:49`, `:151` — `latticeOf(grid)`, `step(p, dir, lattice, n)` (pas de la grille aimantée au clavier ; toutes les sortes de grille ont déjà un pas : rien à étendre).
- Réutilise (étendu) : `apps/web/src/app/table-picker.ts:41` — `ENGINE_KEYS`, étendu dans ce fichier en `INSTRUMENT_KEYS` (Entrée, +, =, −, Tab) ; `table-picker.ts` n'est pas modifié.
- Réutilise : `apps/web/src/engine/input/keys.ts:103` — `objectMenuKey(e)` (Maj+F10, Menu).
- Produit :

```ts
export type InstrumentEngine = Pick<Engine, "camera" | "onCamera" | "state" | "onState" | "wheel" | "setStrokeGuide" | "commitTrace" | "traceStyle" | "traceBlocked">;
export interface InstrumentLayerProps {
  readonly engine: Accessor<InstrumentEngine>;
  readonly doc: Accessor<ToolContext["doc"]>;
  readonly stage: Accessor<HTMLElement>;
  /** Conteneur des scènes (`.rb-stages`, position relative) : racine de la couche, ajoutée à la main. */
  readonly mount: HTMLElement;
  readonly store: Accessor<InstrumentStore>;
  /** Un stylet trace sur la page (`BoardSession.sampler.penInContact()`). */
  penInContact(): boolean;
  /** Avis montré à l'utilisateur (« Fermez d'abord la pipette, le rognage ou l'orbite »). */
  notify?(text: string): void;
}
export const INSTRUMENT_KEYS: ReadonlySet<string>;
export function instrumentGeo(cam: Camera, doc: ToolContext["doc"], i: Instrument, prefer: MeasureUnit | null): Geo;
export function InstrumentLayer(props: InstrumentLayerProps): JSX.Element;
```

  DOM produit (lu par T11, T13, T14) : racine `div.rb-instruments[data-instruments]` ; un `g[data-instrument="<id>"][data-kind]`
  (tabindex 0, `role="group"`, `aria-label="Règle, 30°"`) par instrument ; zones `path.rb-instrument-hit` ; parties
  `.rb-instrument-<cls>` (`body`, `tick`, `label`, `handle`, `edge-guided`, `outline`, `mark`) ; bulle
  `text[data-instrument-bubble]` ; aperçu d'arc `path.rb-instrument-preview` ; zone polie `div.rb-sr[data-instrument-live]`.

**Patron à ne pas reprendre :** faire passer les appuis sur un instrument par le routeur ou l'échantillonneur
(`apps/web/src/engine/input/router.ts:207-279`, `sampler.ts:175-190`), ou dessiner les instruments dans le calque
d'édition (`engine/render/overlay.ts`) : le moteur, son empreinte S6 et le chemin de l'encre ne doivent pas bouger
(DA-1). Et un seul geste pour deux doigts : `startPointerGesture` ne suit qu'un pointeur ; les deux appels se combinent
dans l'état du geste de l'instrument.
**Chemin de référence :** `apps/web/src/ui/ObjectBar.tsx:1-40` (racine ajoutée à la main dans `.rb-stages`, hors de
`#stage`, replacée à chaque caméra) et `apps/web/src/ui/PresentLayer.tsx:40-50` (appui confié à `startPointerGesture`).

**Test et commande bornée :**
`~/.cache/tmp/oh45-vm.sh "cd apps/web && npx vitest run src/ui/InstrumentLayer.test.tsx src/ui/pointer-gesture.test.ts 2>&1 | tail -25"` —
preuve : `Tests  N passed` avec ≥ 15 tests `OH45` de la couche et le test `deux pointeurs` du geste, aucun `FAIL `.
Puis les utilisateurs de `startPointerGesture` à garder verts :
`~/.cache/tmp/oh45-vm.sh "cd apps/web && npx vitest run src/ui src/app 2>&1 | tail -15"` (aucun `FAIL `). Typage : commande GC3.

**Contraintes (recopiées de Global Constraints) :**
- GC1 — Une tâche à la fois : un seul sous-agent, copie d'édition `/Users/jeromedenis/.cache/tmp/oh45-mac` ; rien ne compile ni ne teste sur le Mac.
- GC2 — Tests sur la VM seulement, par `~/.cache/tmp/oh45-vm.sh "<commande>"` ; aucun rebuild Rust.
- GC3 — Commandes bornées ; échec : `FAIL `, `error TS`, code non nul.
- GC4 — Commit sur la VM par la tâche, fichiers un par un, message en anglais, `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; jamais `git add -A`, `.`, `commit -a` ; aucun push.
- GC5 — TDD : rouge montré, puis vert ; aucun test désactivé ni sauté, aucun délai ni seuil relevé.
- GC6 — Aucun mot de `apps/web/vocabulaire-interdit.json` dans les noms accessibles, la bulle et la zone polie.
- GC7 — Tactile d'abord : événements de pointeur seulement, jamais le glisser HTML5 ; `touch-action: none` sur les zones ; chaque geste a sa touche (table #30).
- GC9 — Aucun fichier du moteur, du routeur ni du cœur touché ; aucune dépendance nouvelle.
- GC10 — Rapport : sorties rouge et verte, typage, hash du commit, lignes `Réutilisation :`.

**Interdits :** ne pas modifier `engine/`, `router.ts`, `sampler.ts`, `overlay.ts`, `table-picker.ts` ; aucun
`draggable`, aucun `dragstart` ; aucune écriture de la pose dans le stockage.

**Terminé quand :** les tests listés passent, `src/ui` et `src/app` restent verts, le typage est propre, commit fait.

**Étapes :**

- [ ] **Étape 1 : test rouge du geste à deux pointeurs** — dans `apps/web/src/ui/pointer-gesture.test.ts` :

```ts
// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import { startPointerGesture } from "./pointer-gesture";

describe("startPointerGesture — deux pointeurs (OH45)", () => {
  const ev = (type: string, id: number, x: number) => new PointerEvent(type, { pointerId: id, clientX: x, clientY: 0, button: 0, bubbles: true });
  it("OH45 : deux pointeurs sur la même source : chacun ne suit que le sien, deux pointeurs, deux fins", () => {
    const el = document.createElement("div");
    document.body.appendChild(el);
    const moves: number[][] = [[], []];
    const done = [vi.fn(), vi.fn()];
    for (const id of [1, 2]) {
      el.addEventListener("pointerdown", (e) => {
        if ((e as PointerEvent).pointerId !== id) return;
        startPointerGesture(e as PointerEvent, { move: (m) => void moves[id - 1]!.push(m.clientX), finish: done[id - 1]! });
      }, { once: true });
    }
    el.dispatchEvent(ev("pointerdown", 1, 0));
    el.dispatchEvent(ev("pointerdown", 2, 100));
    el.dispatchEvent(ev("pointermove", 1, 20));
    el.dispatchEvent(ev("pointermove", 2, 150));
    el.dispatchEvent(ev("pointerup", 2, 150));
    expect(done[1]).toHaveBeenCalledTimes(1);
    expect(done[0]).not.toHaveBeenCalled();
    el.dispatchEvent(ev("pointermove", 1, 40));
    el.dispatchEvent(ev("pointerup", 1, 40));
    expect(moves).toEqual([[20, 40], [150]]);
    expect(done[0]).toHaveBeenCalledTimes(1);
    el.remove();
  });
});
```

  Note : `startPointerGesture` lit `e.currentTarget` ; un écouteur posé par `addEventListener` sur `el` le donne.

- [ ] **Étape 2 : tests rouges de la couche** — `apps/web/src/ui/InstrumentLayer.test.tsx` :

```tsx
// @vitest-environment happy-dom
import { cleanup, render } from "@solidjs/testing-library";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Camera } from "../engine/camera";
import type { SideStep, StrokeGuideSource } from "../engine/engine";
import type { ToolContext } from "../engine/tools/tool";
import { DEFAULT_PREFS } from "../instruments/model";
import { createInstrumentStore } from "../instruments/store";
import { TRACE_BLOCKED_TEXT } from "../instruments/trace";
import { scaleOf } from "../instruments/units";
import { INSTRUMENT_KEYS, InstrumentLayer, type InstrumentEngine } from "./InstrumentLayer";

const scale = scaleOf(null, null);
const mm = scale.perMm;
function setup(o: { pen?: boolean; blocked?: boolean } = {}) {
  const log: string[] = [];
  let source: StrokeGuideSource | null = null;
  const cam: Camera = { zoom: 1, tx: 0, ty: 0 };
  const commitTrace = vi.fn((_pts: readonly number[]) => {
    log.push("trace");
    return { pages: [], ids: [], removed: [], full: false, version: 2 };
  });
  const wheel = vi.fn();
  const engine = {
    camera: () => cam,
    onCamera: () => () => undefined,
    state: () => ({ page: "p1" }),
    onState: () => () => undefined,
    wheel,
    setStrokeGuide: (fn: StrokeGuideSource | null) => void (source = fn),
    commitTrace,
    traceStyle: () => ({ color: "#000000", width: 4 }),
    traceBlocked: () => o.blocked === true,
  } as unknown as InstrumentEngine;
  const doc = { page: () => null, snapPoint: () => null } as unknown as ToolContext["doc"];
  const mount = document.createElement("main");
  document.body.appendChild(mount);
  const stage = document.createElement("div");
  mount.appendChild(stage);
  const steps: SideStep[] = [];
  const store = createInstrumentStore({ engine: { pushSideStep: (s) => { steps.push(s); log.push("side"); } }, prefs: DEFAULT_PREFS, savePrefs: () => undefined });
  const notify = vi.fn();
  render(() => <InstrumentLayer engine={() => engine} doc={() => doc} stage={() => stage} mount={mount} store={() => store} penInContact={() => o.pen === true} notify={notify} />);
  return { store, steps, log, stage, mount, notify, commitTrace, wheel, source: () => source! };
}
const pointer = (type: string, x: number, y: number, id = 1) =>
  new PointerEvent(type, { clientX: x, clientY: y, pointerId: id, pointerType: "touch", bubbles: true, cancelable: true, isPrimary: id === 1, button: 0, buttons: type === "pointerup" ? 0 : 1 });
const hitOf = (id: string): Element => document.querySelector(`[data-instrument="${id}"] .rb-instrument-hit`)!;
const gOf = (id: string): Element => document.querySelector(`[data-instrument="${id}"]`)!;
const press = (el: Element, key: string, o: KeyboardEventInit = {}): KeyboardEvent => {
  const e = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...o });
  el.dispatchEvent(e);
  return e;
};
const sample = (x: number, y: number) => ({ x, y, pressure: 0.5, tiltX: 0, tiltY: 0, t: 0 });
afterEach(() => {
  cleanup();
  document.body.innerHTML = "";
});

describe("couche des instruments (OH45, DA-1)", () => {
  it("OH45 : une règle posée : un groupe focalisable data-instrument, nom accessible, zones transparentes", () => {
    const { store } = setup();
    const r = store.pose("ruler", "p1", [200, 300], scale);
    const g = gOf(r.id);
    expect(g.getAttribute("data-kind")).toBe("ruler");
    expect(g.getAttribute("tabindex")).toBe("0");
    expect(g.getAttribute("aria-label")).toBe("Règle, 0°");
    expect(g.querySelectorAll(".rb-instrument-hit").length).toBeGreaterThanOrEqual(4);
    expect(g.querySelectorAll(".rb-instrument-tick").length).toBe(151);
    expect(document.querySelector("[data-instruments]")!.parentElement).toBe(document.querySelector("main"));
  });
  it("OH45 : glisser le corps : la règle suit le doigt ; une seule étape au relâché", () => {
    const { store, steps } = setup();
    const r = store.pose("ruler", "p1", [200, 300], scale);
    const hit = hitOf(r.id);
    hit.dispatchEvent(pointer("pointerdown", 600, 360));
    hit.dispatchEvent(pointer("pointermove", 625, 360));
    hit.dispatchEvent(pointer("pointermove", 650, 380));
    expect(steps).toHaveLength(1);
    hit.dispatchEvent(pointer("pointerup", 650, 380));
    expect([store.get(r.id)!.x, store.get(r.id)!.y]).toEqual([250, 320]);
    expect(steps).toHaveLength(2);
    expect(store.chosen()).toBe(r.id);
  });
  it("OH45 : Échap pendant le geste : la règle revient, aucune étape", () => {
    const { store, steps } = setup();
    const r = store.pose("ruler", "p1", [200, 300], scale);
    const hit = hitOf(r.id);
    hit.dispatchEvent(pointer("pointerdown", 600, 360));
    hit.dispatchEvent(pointer("pointermove", 650, 360));
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    expect(store.get(r.id)!.x).toBe(200);
    expect(steps).toHaveLength(1);
  });
  it("OH45 (#13) : deux doigts sur la même règle : rotation autour du milieu, calée, une étape", () => {
    const { store, steps } = setup();
    const r = store.pose("ruler", "p1", [200, 300], scale);
    const hit = hitOf(r.id);
    hit.dispatchEvent(pointer("pointerdown", 300, 360, 1));
    hit.dispatchEvent(pointer("pointerdown", 500, 360, 2));
    hit.dispatchEvent(pointer("pointermove", 400, 260, 1));
    hit.dispatchEvent(pointer("pointermove", 400, 460, 2));
    hit.dispatchEvent(pointer("pointerup", 400, 460, 2));
    hit.dispatchEvent(pointer("pointerup", 400, 260, 1));
    expect(store.get(r.id)!.angle).toBe(270);
    expect(steps).toHaveLength(2);
  });
  it("OH45 : un second doigt hors de l'instrument ne le fait pas tourner", () => {
    const { store, stage } = setup();
    const r = store.pose("ruler", "p1", [200, 300], scale);
    const hit = hitOf(r.id);
    hit.dispatchEvent(pointer("pointerdown", 600, 360, 1));
    stage.dispatchEvent(pointer("pointerdown", 600, 700, 2));
    stage.dispatchEvent(pointer("pointermove", 700, 800, 2));
    hit.dispatchEvent(pointer("pointermove", 630, 360, 1));
    hit.dispatchEvent(pointer("pointerup", 630, 360, 1));
    expect(store.get(r.id)!.angle).toBe(0);
    expect(store.get(r.id)!.x).toBe(230);
  });
  it("OH45 (#17) : un stylet trace : un doigt sur la règle la tient sans la bouger, et la choisit", () => {
    const { store, steps } = setup({ pen: true });
    const r = store.pose("ruler", "p1", [200, 300], scale);
    store.choose(null);
    const hit = hitOf(r.id);
    hit.dispatchEvent(pointer("pointerdown", 600, 360));
    hit.dispatchEvent(pointer("pointermove", 650, 360));
    hit.dispatchEvent(pointer("pointerup", 650, 360));
    expect(store.get(r.id)!.x).toBe(200);
    expect(store.chosen()).toBe(r.id);
    expect(steps).toHaveLength(1);
  });
  it("OH45 (#17) : molette au-dessus d'une règle : rendue au moteur", () => {
    const { store, wheel } = setup();
    const r = store.pose("ruler", "p1", [200, 300], scale);
    hitOf(r.id).dispatchEvent(new WheelEvent("wheel", { deltaY: 100, clientX: 300, clientY: 350, ctrlKey: true, bubbles: true, cancelable: true }));
    expect(wheel).toHaveBeenCalledWith(expect.objectContaining({ x: 300, y: 350, deltaY: 100, ctrlKey: true }));
  });
  it("OH45 (#16) : clic droit : choisie, aucun menu natif", () => {
    const { store } = setup();
    const r = store.pose("ruler", "p1", [200, 300], scale);
    store.choose(null);
    const e = new MouseEvent("contextmenu", { bubbles: true, cancelable: true });
    hitOf(r.id).dispatchEvent(e);
    expect(e.defaultPrevented).toBe(true);
    expect(store.chosen()).toBe(r.id);
  });
  it("OH45 (#30) : flèches 1 mm, Maj 1 cm, Ctrl+→ 15°, + un cm, une étape par appui, annoncé", () => {
    const { store, steps } = setup();
    const r = store.pose("ruler", "p1", [200, 300], scale);
    const g = gOf(r.id);
    for (let k = 0; k < 3; k++) press(g, "ArrowRight");
    expect(store.get(r.id)!.x).toBeCloseTo(200 + 3 * mm, 9);
    press(g, "ArrowRight", { shiftKey: true });
    expect(store.get(r.id)!.x).toBeCloseTo(200 + 13 * mm, 9);
    const turn = press(g, "ArrowRight", { ctrlKey: true });
    expect(store.get(r.id)!.angle).toBe(15);
    expect(turn.defaultPrevented).toBe(true);
    press(g, "+");
    expect(store.get(r.id)!.size).toBeCloseTo(160 * mm, 9);
    expect(steps).toHaveLength(7);
    expect(document.querySelector("[data-instrument-live]")!.textContent).toContain("Règle");
    expect(INSTRUMENT_KEYS.has("Enter") && INSTRUMENT_KEYS.has("Tab") && INSTRUMENT_KEYS.has("ArrowLeft")).toBe(true);
  });
  it("OH45 (#30) : Entrée trace le bord gradué ; Maj+Entrée puis Entrée : l'autre bord ; Suppr range", () => {
    const { store, commitTrace } = setup();
    const r = store.pose("ruler", "p1", [200, 300], scale);
    const g = gOf(r.id);
    press(g, "Enter");
    const a = commitTrace.mock.calls[0]![0];
    for (let k = 1; k < a.length; k += 3) expect(a[k]).toBeCloseTo(300, 9);
    press(g, "Enter", { shiftKey: true });
    press(g, "Enter");
    const b = commitTrace.mock.calls[1]![0];
    expect(b[1]).toBeGreaterThan(300 + 100);
    press(g, "Delete");
    expect(store.all()).toHaveLength(0);
  });
  it("OH45 (#30) : Tab passe à l'instrument suivant ; après le dernier, Tab sort", () => {
    const { store } = setup();
    const a = store.pose("ruler", "p1", [200, 300], scale);
    const b = store.pose("compass", "p1", [600, 500], scale);
    store.choose(a.id);
    const first = press(gOf(a.id), "Tab");
    expect(first.defaultPrevented).toBe(true);
    expect(store.chosen()).toBe(b.id);
    expect(press(gOf(b.id), "Tab").defaultPrevented).toBe(false);
  });
  it("OH45 (DA-3) : un appui à 10 px dedans du bord gradué rend un guide qui projette sur le bord", () => {
    const { store, source } = setup();
    store.pose("ruler", "p1", [200, 300], scale);
    const guide = source()(1, sample(400, 310), "touch");
    expect(guide).not.toBeNull();
    expect(guide!.project(sample(450, 322)).y).toBeCloseTo(300, 9);
    expect(guide!.project(sample(5000, 322)).x).toBeCloseTo(200 + 150 * mm, 6);
    expect(document.querySelector(".rb-instrument-edge-guided")).not.toBeNull();
    guide!.done?.();
    expect(document.querySelector(".rb-instrument-edge-guided")).toBeNull();
  });
  it("OH45 : un appui à 40 px du bord ne rend aucun guide ; sans instrument, aucun guide", () => {
    const { store, source } = setup();
    expect(source()(1, sample(400, 290), "touch")).toBeNull();
    store.pose("ruler", "p1", [200, 300], scale);
    expect(source()(1, sample(400, 260), "touch")).toBeNull();
  });
  it("OH45 (#12) : pipette ouverte : Entrée ne trace pas, l'avis le dit", () => {
    const { store, commitTrace, notify } = setup({ blocked: true });
    const r = store.pose("ruler", "p1", [200, 300], scale);
    press(gOf(r.id), "Enter");
    expect(commitTrace).not.toHaveBeenCalled();
    expect(notify).toHaveBeenCalledWith(TRACE_BLOCKED_TEXT);
  });
  it("OH45 (#8, #23) : crayon du compas tourné d'un tour : un cercle fermé, étape de rotation avant le tracé", () => {
    const { store, log, commitTrace } = setup();
    const c = store.pose("compass", "p1", [500, 400], scale);
    const r = c.size;
    const at = (deg: number): [number, number] => [500 + r * Math.cos((deg * Math.PI) / 180), 400 - r * Math.sin((deg * Math.PI) / 180)];
    const hit = document.querySelectorAll(`[data-instrument="${c.id}"] .rb-instrument-hit`)[1]!;
    hit.dispatchEvent(pointer("pointerdown", ...at(0)));
    for (let d = 30; d <= 390; d += 30) hit.dispatchEvent(pointer("pointermove", ...at(d)));
    expect(document.querySelector(".rb-instrument-preview")).not.toBeNull();
    hit.dispatchEvent(pointer("pointerup", ...at(390)));
    expect(log).toEqual(["side", "side", "trace"]);
    const pts = commitTrace.mock.calls[0]![0];
    expect(pts[0]).toBeCloseTo(pts[pts.length - 3]!, 6);
    expect(pts[1]).toBeCloseTo(pts[pts.length - 2]!, 6);
    expect(document.querySelector(".rb-instrument-preview")).toBeNull();
  });
});
```

  Le deuxième chemin de zone du compas est le crayon : l'ordre des zones est celui de `COMPASS.hitShapes` (pointe,
  crayon, charnière, tête, T9), et la couche dessine les zones dans cet ordre.

- [ ] **Étape 3 : les voir rouges** — commande de la section : attendu `FAIL ` (`Failed to resolve import
  "./InstrumentLayer"` ; dans `pointer-gesture.test.ts`, `done[0]` appelé par le `pointerup` du pointeur 2).

- [ ] **Étape 4 : filtrer par pointeur** — dans `apps/web/src/ui/pointer-gesture.ts`, `startPointerGesture`, après
  `let done = false;` :

```ts
  /** OH45 : deux doigts sur la même source (rotation d'un instrument) : chaque geste ne suit que son pointeur ; un
   *  événement sans `pointerId` (doublure de test) reste le sien, comme avant. */
  const mine = (ev: PointerEvent): boolean => ev.pointerId === undefined || ev.pointerId === e.pointerId;
```

  et en tête de `move(m)` : `if (!mine(m)) return;` ; `function up(u: PointerEvent): void { if (mine(u)) end(u); }` ;
  `function cancel(c: Event): void { if (!(c instanceof PointerEvent) || mine(c)) end(null); }`.

- [ ] **Étape 5 : écrire `apps/web/src/ui/InstrumentLayer.tsx`** :

```tsx
/**
 * OH45 (DA-1 ; cadrage #5, #6, #10, #13 à #19, #30) : couche des instruments. SVG dans le conteneur des scènes
 * (`.rb-stages`), au-dessus de `#stage`, ajouté à la main (patron `ObjectBar`) : ses appuis ne vont pas à
 * l'échantillonneur. Dessin recalculé en px d'écran à chaque caméra. Un groupe focalisable `[data-instrument]` par
 * instrument de la page montrée ; ses zones de prise sont des chemins transparents, seuls à recevoir les appuis (la
 * bande de 16 px des bords reste à la page). Un `startPointerGesture` par pointeur ; deux doigts sur le même
 * instrument le tournent et le déplacent ; un doigt pendant qu'un stylet trace le tient sans le bouger.
 */
import { For, Index, Show, createEffect, createSignal, onCleanup, onMount, type Accessor, type JSX } from "solid-js";
import { ENGINE_KEYS } from "../app/table-picker";
import { screenToWorld, worldToScreen, type Camera } from "../engine/camera";
import type { Engine, StrokeGuide } from "../engine/engine";
import { objectMenuKey } from "../engine/input/keys";
import type { InputSample } from "../engine/input/sampler";
import { latticeOf, step as gridStep, type Dir } from "../engine/tools/grid-walk";
import { magnetOn, magnetPoint } from "../engine/tools/magnet";
import type { ToolContext } from "../engine/tools/tool";
import { arcOfSweep, sweepStep } from "../instruments/compass";
import { defOf } from "../instruments/kinds";
import {
  GUIDE_REACH_IN_PX, GUIDE_REACH_OUT_PX, arcWorld, dragInstrument, nearestEdge, normDeg, projectOn, screenPath, twoFinger, zoneAt,
  type DragCtx, type Geo, type HitShape, type Instrument, type MeasureUnit, type PaintPart, type PaintView, type Pt, type Zone,
} from "../instruments/model";
import type { InstrumentStore } from "../instruments/store";
import { TRACE_BLOCKED_TEXT, traceTo } from "../instruments/trace";
import { scaleOf } from "../instruments/units";
import { startPointerGesture } from "./pointer-gesture";

export type InstrumentEngine = Pick<Engine, "camera" | "onCamera" | "state" | "onState" | "wheel" | "setStrokeGuide" | "commitTrace" | "traceStyle" | "traceBlocked">;
export interface InstrumentLayerProps {
  readonly engine: Accessor<InstrumentEngine>;
  readonly doc: Accessor<ToolContext["doc"]>;
  readonly stage: Accessor<HTMLElement>;
  readonly mount: HTMLElement;
  readonly store: Accessor<InstrumentStore>;
  penInContact(): boolean;
  notify?(text: string): void;
}
/** Touches gardées par un instrument qui a le focus (ENGINE_KEYS étendu, #30) : elles n'atteignent pas le moteur. */
export const INSTRUMENT_KEYS: ReadonlySet<string> = new Set([...ENGINE_KEYS, "Enter", "+", "=", "-", "−", "Tab"]);

const ARROWS: Readonly<Record<string, Dir>> = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down" };
const DIR_VEC: Readonly<Record<Dir, Pt>> = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };

interface Touch { readonly pointerId: number; start: Pt; now: Pt }
interface Hold {
  readonly id: string;
  /** État au début du geste : l'étape va de lui à l'état final. */
  readonly origin: Instrument;
  /** Base du calcul à un doigt (reprise après la levée d'un des deux doigts). */
  base: Instrument;
  zone: Zone;
  touches: Touch[];
  two: { readonly i0: Instrument; readonly a0: Pt; readonly b0: Pt } | null;
  sweep: number;
  last: number;
  readonly held: boolean;
}

export function instrumentGeo(cam: Camera, doc: ToolContext["doc"], i: Instrument, prefer: MeasureUnit | null): Geo {
  return { zoom: cam.zoom, scale: scaleOf(doc.page(i.page), i.unit ?? prefer) };
}
const flat = (p: readonly number[]): Pt[] => Array.from({ length: p.length / 3 }, (_, k) => [p[3 * k]!, p[3 * k + 1]!] as const);
const hitPath = (cam: Camera, h: HitShape): string =>
  h.kind === "poly" ? screenPath(cam, h.pts, true, false, 1) : screenPath(cam, arcWorld(h.c, h.r, 0, 360, 15), true, false, 1);

export function InstrumentLayer(props: InstrumentLayerProps): JSX.Element {
  const [tick, bump] = createSignal(undefined, { equals: false });
  const [guidedEdge, setGuidedEdge] = createSignal<string | null>(null);
  const [preview, setPreview] = createSignal<string | null>(null);
  const [said, say] = createSignal("");
  const holds = new Map<string, Hold>();
  let arc: { readonly id: string; readonly origin: Instrument; sweep: number } | null = null;
  let alt = false;
  let focused: string | null = null;

  const cam = (): Camera => props.engine().camera();
  const page = (): string => props.engine().state().page;
  const geoOf = (i: Instrument): Geo => instrumentGeo(cam(), props.doc(), i, props.store().prefs().unit);
  const world = (e: { readonly clientX: number; readonly clientY: number }): Pt => {
    const r = props.stage().getBoundingClientRect();
    return screenToWorld(cam(), e.clientX - r.left, e.clientY - r.top);
  };
  const magnetCtx = (i: Instrument) => ({ doc: props.doc(), page: () => i.page, alt: () => alt });
  const dragCtx = (i: Instrument, snap: boolean): DragCtx => {
    const m = magnetCtx(i);
    const on = magnetOn(m);
    return { ...geoOf(i), snap, magnet: (x, y) => (on ? magnetPoint(m, i.page, x, y) : null) };
  };
  const arcPath = (origin: Instrument, sweep: number): string | null => {
    const pts = arcOfSweep(origin, sweep, cam().zoom);
    return pts === null ? null : screenPath(cam(), flat(pts), false, false, 1);
  };
  const announce = (id: string): void => {
    const i = props.store().get(id);
    if (i === null) return;
    const def = defOf(i.kind);
    say(`${def.label} : ${def.measure(i, geoOf(i).scale, null)}`);
  };
  const writeTrace = (pts: readonly number[] | null): void => {
    if (pts === null) return;
    const e = props.engine();
    if (e.traceBlocked()) {
      props.notify?.(TRACE_BLOCKED_TEXT);
      say(TRACE_BLOCKED_TEXT);
      return;
    }
    traceTo(e, pts);
  };

  // --- Gestes au doigt -------------------------------------------------------------------------------------------
  const live = (h: Hold): void => {
    const s = props.store();
    if (s.get(h.id) === null) return;
    const [a, b] = h.touches;
    let next: Instrument;
    if (a !== undefined && b !== undefined && h.two !== null) next = twoFinger(h.two.i0, h.two.a0, h.two.b0, a.now, b.now, s.prefs().snap);
    else if (a !== undefined) next = dragInstrument(defOf(h.base.kind), h.base, h.zone, a.start, a.now, dragCtx(h.base, h.zone === "pencil" ? false : s.prefs().snap));
    else return;
    if (h.zone === "pencil" && h.two === null) {
      h.sweep += sweepStep(h.last, next.angle);
      h.last = next.angle;
      setPreview(arcPath(h.origin, h.sweep));
    }
    s.update(h.id, next);
  };
  const end = (h: Hold, t: Touch, cancelled: boolean): void => {
    const s = props.store();
    h.touches = h.touches.filter((x) => x !== t);
    const rest = h.touches[0];
    if (rest !== undefined) {
      h.base = s.get(h.id) ?? h.base;
      rest.start = rest.now;
      h.two = null;
      h.zone = "body";
      return;
    }
    holds.delete(h.id);
    setPreview(null);
    if (cancelled) {
      s.update(h.id, h.origin);
      return;
    }
    // Étape de l'instrument d'abord : Ctrl+Z retire le cercle seul, le compas reste (S3).
    s.settle(h.id, h.origin);
    if (h.zone === "pencil") writeTrace(arcOfSweep(h.origin, h.sweep, cam().zoom));
    announce(h.id);
  };
  const onDown = (id: string, e: PointerEvent): void => {
    if (e.button > 0) return;
    const s = props.store();
    const i = s.get(id);
    if (i === null) return;
    e.stopPropagation();
    alt = e.altKey;
    s.choose(id);
    (e.currentTarget as Element | null)?.closest<SVGGElement>("[data-instrument]")?.focus?.();
    const w = world(e);
    let h = holds.get(id);
    if (h === undefined) {
      const zone = zoneAt(defOf(i.kind).hitShapes(i, geoOf(i)), w[0], w[1]) ?? "body";
      h = { id, origin: i, base: i, zone, touches: [], two: null, sweep: 0, last: i.angle, held: props.penInContact() };
      holds.set(id, h);
    } else if (h.touches.length >= 2) return;
    const t: Touch = { pointerId: e.pointerId, start: w, now: w };
    h.touches.push(t);
    if (h.touches.length === 2) h.two = { i0: s.get(id) ?? i, a0: h.touches[0]!.now, b0: t.now };
    const hold = h;
    startPointerGesture(e, {
      accept: () => !hold.held,
      move(m) {
        alt = m.altKey;
        t.now = world(m);
        live(hold);
      },
      finish(u) {
        end(hold, t, u === null);
      },
    });
  };
  const onWheel = (e: WheelEvent): void => {
    e.preventDefault();
    const r = props.stage().getBoundingClientRect();
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? r.height : 1;
    props.engine().wheel({ x: e.clientX - r.left, y: e.clientY - r.top, deltaX: e.deltaX * unit, deltaY: e.deltaY * unit, ctrlKey: e.ctrlKey || e.metaKey });
  };
  const onContext = (e: MouseEvent): void => {
    e.preventDefault();
    const g = (e.target as Element | null)?.closest("[data-instrument]");
    const id = g?.getAttribute("data-instrument");
    if (id) props.store().choose(id);
  };

  // --- Clavier (#30) ----------------------------------------------------------------------------------------------
  const nudge = (i: Instrument, dir: Dir, big: boolean): Instrument => {
    const m = magnetCtx(i);
    if (magnetOn(m)) {
      const p = gridStep([i.x, i.y], dir, latticeOf(props.doc().page(i.page)?.grid ?? null), big ? 5 : 1);
      const [x, y] = magnetPoint(m, i.page, p[0], p[1]);
      return { ...i, x, y };
    }
    const d = geoOf(i).scale.perMm * (big ? 10 : 1);
    const [dx, dy] = DIR_VEC[dir];
    return { ...i, x: i.x + dx * d, y: i.y + dy * d };
  };
  const finishArc = (): void => {
    const a = arc;
    arc = null;
    if (a === null) return;
    setPreview(null);
    props.store().settle(a.id, a.origin);
    writeTrace(arcOfSweep(a.origin, a.sweep, cam().zoom));
  };
  const arcKey = (i: Instrument, dir: 1 | -1): void => {
    if (arc === null || arc.id !== i.id) arc = { id: i.id, origin: i, sweep: 0 };
    const d = (props.store().prefs().snap ? 15 : 1) * dir;
    arc.sweep += d;
    props.store().update(i.id, { ...i, angle: normDeg(i.angle + d) });
    setPreview(arcPath(arc.origin, arc.sweep));
  };
  const focusOf = (id: string): void => {
    root.querySelector<SVGGElement>(`[data-instrument="${id}"]`)?.focus?.();
  };
  const focusNext = (id: string, back: boolean): boolean => {
    const list = props.store().onPage(page());
    const k = list.findIndex((i) => i.id === id);
    const next = list[back ? k - 1 : k + 1];
    if (next === undefined) return false;
    props.store().choose(next.id);
    focusOf(next.id);
    return true;
  };
  const onKey = (id: string, e: KeyboardEvent): void => {
    const s = props.store();
    const i = s.get(id);
    if (i === null) return;
    const def = defOf(i.kind);
    const geo = geoOf(i);
    const ctrl = e.ctrlKey || e.metaKey;
    const side = e.key === "ArrowLeft" || e.key === "ArrowRight";
    if (arc !== null && !(ctrl && e.shiftKey && side && arc.id === id)) finishArc();
    let handled = true;
    if (objectMenuKey(e)) root.ownerDocument.querySelector<HTMLElement>("[data-instrument-bar] button")?.focus();
    else if (!ctrl && (e.key === "Escape" || e.key === "Delete" || e.key === "Backspace")) {
      s.remove(id);
      props.stage().focus();
    } else if (!ctrl && e.key === "Tab") handled = focusNext(id, e.shiftKey);
    else if (!ctrl && e.key === "Enter" && e.shiftKey) {
      const n = def.edges(i, geo).length;
      if (n > 1) s.apply(id, { ...i, edge: (i.edge + 1) % n });
    } else if (!ctrl && e.key === "Enter") writeTrace(def.trace(i, geo));
    else if (!ctrl && (e.key === "+" || e.key === "=")) s.apply(id, def.adjust(i, 1, geo.scale));
    else if (!ctrl && (e.key === "-" || e.key === "−")) s.apply(id, def.adjust(i, -1, geo.scale));
    else if (ctrl && e.shiftKey && side && i.kind === "compass") arcKey(i, e.key === "ArrowRight" ? 1 : -1);
    else if (ctrl && !e.shiftKey && side) s.apply(id, { ...i, angle: normDeg(i.angle + (s.prefs().snap ? 15 : 1) * (e.key === "ArrowRight" ? 1 : -1)) });
    else if (!ctrl && !e.altKey && ARROWS[e.key] !== undefined) s.apply(id, nudge(i, ARROWS[e.key]!, e.shiftKey));
    else handled = false;
    if (!handled) {
      // Touches du moteur sans effet ici (Espace, Retour arrière…) : elles s'arrêtent quand même à l'instrument.
      if (!ctrl && e.key !== "Tab" && INSTRUMENT_KEYS.has(e.key)) e.stopPropagation();
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    announce(id);
  };

  // --- Guide du Stylo (#10, DA-3) ---------------------------------------------------------------------------------
  const source = (_pointerId: number, at: InputSample, _pointerType: string): StrokeGuide | null => {
    const c = cam();
    const list = props.store().onPage(page()).map((i) => ({ id: i.id, edges: defOf(i.kind).edges(i, geoOf(i)) }));
    if (list.length === 0) return null;
    const [wx, wy] = screenToWorld(c, at.x, at.y);
    const hit = nearestEdge(list, wx, wy, GUIDE_REACH_IN_PX / c.zoom, GUIDE_REACH_OUT_PX / c.zoom);
    if (hit === null) return null;
    setGuidedEdge(hit.edge.id);
    return {
      project(s) {
        const now = cam();
        const [x, y] = screenToWorld(now, s.x, s.y);
        const [px, py] = projectOn(hit.edge, x, y);
        const [sx, sy] = worldToScreen(now, px, py);
        return { ...s, x: sx, y: sy };
      },
      done() {
        setGuidedEdge(null);
      },
    };
  };

  const focusPosed = (s: InstrumentStore): void => {
    const p = s.lastPosed();
    if (p === null || p === focused) return;
    focused = p;
    queueMicrotask(() => focusOf(p));
  };
  createEffect(() => {
    const e = props.engine();
    const s = props.store();
    const offCam = e.onCamera(() => bump());
    const offState = e.onState(() => bump());
    const offStore = s.subscribe(() => {
      bump();
      focusPosed(s);
    });
    e.setStrokeGuide(source);
    bump();
    onCleanup(() => {
      offCam();
      offState();
      offStore();
      e.setStrokeGuide(null);
    });
  });

  const box = () => {
    tick();
    const s = props.stage().getBoundingClientRect();
    const m = props.mount.getBoundingClientRect();
    return { x: s.left - m.left, y: s.top - m.top, w: s.width, h: s.height };
  };
  const ids = (): string[] => {
    tick();
    return props.store().onPage(page()).map((i) => i.id);
  };
  const root = (
    <div
      class="rb-instruments"
      data-instruments
      style={{ position: "absolute", left: `${box().x}px`, top: `${box().y}px`, width: `${box().w}px`, height: `${box().h}px`, "pointer-events": "none" }}
    >
      <svg width="100%" height="100%" pointer-events="none" onWheel={onWheel} onContextMenu={onContext}>
        <For each={ids()}>
          {(id) => {
            const inst = (): Instrument | null => {
              tick();
              return props.store().get(id);
            };
            const view = (i: Instrument): PaintView => ({ ...geoOf(i), camera: cam(), dpr: window.devicePixelRatio || 1, chosen: props.store().chosen() === id, guidedEdge: guidedEdge() });
            const parts = (): readonly PaintPart[] => {
              const i = inst();
              return i === null ? [] : defOf(i.kind).paint(i, view(i));
            };
            const paths = () => parts().filter((p): p is Extract<PaintPart, { tag: "path" }> => p.tag === "path");
            const texts = () => parts().filter((p): p is Extract<PaintPart, { tag: "text" }> => p.tag === "text");
            const hits = (): string[] => {
              const i = inst();
              return i === null ? [] : defOf(i.kind).hitShapes(i, geoOf(i)).map((h) => hitPath(cam(), h));
            };
            const label = (): string => {
              const i = inst();
              if (i === null) return "";
              const d = defOf(i.kind);
              return `${d.label}, ${d.measure(i, geoOf(i).scale, null)}`;
            };
            const bubble = () => {
              const i = inst();
              if (i === null || props.store().chosen() !== id) return null;
              const [x, y] = worldToScreen(cam(), i.x, i.y);
              return { x: x + 16, y: y - 24, text: defOf(i.kind).measure(i, geoOf(i).scale, holds.get(id)?.zone ?? null) };
            };
            return (
              <g data-instrument={id} data-kind={inst()?.kind ?? ""} tabindex="0" role="group" aria-label={label()} onKeyDown={(e) => onKey(id, e)} onFocusOut={() => finishArc()}>
                <Index each={paths()}>{(p) => <path class={`rb-instrument-${p().cls}`} d={p().d} pointer-events="none" />}</Index>
                <Index each={texts()}>
                  {(t) => (
                    <text class={`rb-instrument-${t().cls}`} x={t().x} y={t().y} transform={`rotate(${t().rotate} ${t().x} ${t().y})`} pointer-events="none">
                      {t().text}
                    </text>
                  )}
                </Index>
                <Index each={hits()}>
                  {(d) => <path class="rb-instrument-hit" d={d()} fill="transparent" pointer-events="all" style={{ "touch-action": "none" }} onPointerDown={(e) => onDown(id, e)} />}
                </Index>
                <Show when={bubble()}>
                  {(b) => (
                    <text class="rb-instrument-bubble" data-instrument-bubble x={b().x} y={b().y} pointer-events="none">
                      {b().text}
                    </text>
                  )}
                </Show>
              </g>
            );
          }}
        </For>
        <Show when={preview()}>
          {(d) => <path class="rb-instrument-preview" d={d()} fill="none" stroke={props.engine().traceStyle().color} stroke-width={props.engine().traceStyle().width * cam().zoom} pointer-events="none" />}
        </Show>
      </svg>
      <div class="rb-sr" aria-live="polite" data-instrument-live>
        {said()}
      </div>
    </div>
  ) as HTMLDivElement;
  onMount(() => props.mount.appendChild(root));
  onCleanup(() => root.remove());
  return null;
}
```

  Si le typage refuse `stroke-width` ou `pointer-events` sur un élément SVG de Solid, écrire l'attribut avec le préfixe
  `attr:` (`attr:pointer-events="none"`), sans changer sa valeur.

- [ ] **Étape 6 : les voir verts** — commande de la section, puis `src/ui src/app` et le typage.

- [ ] **Étape 7 : commit** —
  `~/.cache/tmp/oh45-vm.sh "git add apps/web/src/ui/InstrumentLayer.tsx apps/web/src/ui/InstrumentLayer.test.tsx apps/web/src/ui/pointer-gesture.ts apps/web/src/ui/pointer-gesture.test.ts && git commit -m 'feat(instruments): add the instrument layer with touch, keyboard and pen guide' -m 'Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>'"`.

<a id="tache-t11"></a>
### Tâche T11 — Barre de l'instrument

**Objectif :** la barre de l'instrument choisi, sur le patron de la barre d'objet : « Ranger », « Tracer » (grisé tant
que la pipette, le rognage ou l'orbite sont ouverts), « Bord suivant », les réglages de la sorte (unité cm ou cases sur
une page à grille ; 45° ou 30° et 60° ; Demi-cercle ou Cercle entier ; Arc, Secteur ou Arc fermé) et « Tourner de 15°
en 15° » ; chaque réglage est une étape et reste sur le poste ; placée par `placeObjectBar` ; clavier ← → Début Fin,
Échap rend le focus à l'instrument. Cadrage #2, #4, #8, #12, #18, #20 à #23, #32 ; S3, S5 ; H1-2, H1-5, H1-6, H2-11.

**Fichiers :**
- Créer : `apps/web/src/ui/InstrumentBar.tsx`
- Créer (test) : `apps/web/src/ui/InstrumentBar.test.tsx`

**Interfaces :**
- Consomme (T1) : `defOf` (`../instruments/kinds`) ; types `Instrument`, `InstrumentPrefs` (`../instruments/model`).
- Consomme (T5) : `InstrumentStore` (`get`, `chosen`, `apply`, `remove`, `prefs`, `setPrefs`, `subscribe`) ; `traceTo`, `TRACE_BLOCKED_TEXT`.
- Consomme (T10) : `instrumentGeo(cam, doc, i, prefer): Geo`, `type InstrumentEngine` (`./InstrumentLayer`) ; DOM `[data-instrument="<id>"]` (focus rendu par Échap).
- Réutilise : `apps/web/src/ui/island-place.ts:213` — `placeObjectBar(frame: Rect, bar: Box, area: Box, keepOut: readonly Rect[], obstacles: readonly Rect[]): ObjectBarPlace` (`{ left, top, side }`).
- Réutilise : `apps/web/src/ui/IconButton.tsx:110` — `IconButton({ icon, label, pressed, disabled, onPress })` (48 px au doigt, infobulle, `aria-label`).
- Réutilise : `apps/web/src/app/table-picker.ts:41` — `ENGINE_KEYS` (les touches du moteur pressées dans la barre ne l'atteignent pas).
- Réutilise : `apps/web/src/engine/camera.ts:20` — `worldToScreen`.
- Produit :

```ts
export const INSTRUMENT_BAR_LABEL = "Réglages de l'instrument";
export interface BarItem { readonly id: string; readonly label: string; readonly icon: string | null; readonly pressed: boolean | null; readonly disabled: boolean; run(): void }
export interface BarContext { readonly store: InstrumentStore; readonly engine: InstrumentEngine; readonly doc: ToolContext["doc"]; readonly notify?: ((text: string) => void) | undefined }
export function barItems(i: Instrument, ctx: BarContext): BarItem[];
export interface InstrumentBarProps {
  readonly engine: Accessor<InstrumentEngine>;
  readonly doc: Accessor<ToolContext["doc"]>;
  readonly store: Accessor<InstrumentStore>;
  readonly stage: Accessor<HTMLElement>;
  readonly mount: HTMLElement;
  /** Obstacles de l'interface, px de la fenêtre (`getBoundingClientRect`). */
  readonly obstacles: Accessor<readonly Rect[]>;
  notify?(text: string): void;
}
export function InstrumentBar(props: InstrumentBarProps): JSX.Element;
```

  DOM produit : `div.rb-instrument-bar.rb-bar[role="toolbar"][data-instrument-bar][data-shown]`, un bouton par `BarItem`
  (nom accessible = `label`). Libellés exacts : « Tracer », « Tracer le cercle », « Bord suivant », « cm », « cases »,
  « 45° », « 30° et 60° », « Demi-cercle », « Cercle entier », « Arc », « Secteur », « Arc fermé »,
  « Tourner de 15° en 15° », « Ranger ».

**Test et commande bornée :**
`~/.cache/tmp/oh45-vm.sh "cd apps/web && npx vitest run src/ui/InstrumentBar.test.tsx 2>&1 | tail -25"` — preuve :
`Tests  N passed` avec N ≥ 8 (noms `OH45`), aucun `FAIL `. Puis `src/vocabulaire.test.ts` vert et le typage (GC3).

**Contraintes (recopiées de Global Constraints) :**
- GC1 — Une tâche à la fois : un seul sous-agent, copie d'édition `/Users/jeromedenis/.cache/tmp/oh45-mac` ; rien ne compile ni ne teste sur le Mac.
- GC2 — Tests sur la VM seulement, par `~/.cache/tmp/oh45-vm.sh "<commande>"` ; aucun rebuild Rust.
- GC3 — Commandes bornées ; échec : `FAIL `, `error TS`, code non nul.
- GC4 — Commit sur la VM par la tâche, fichiers un par un, message en anglais, `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; jamais `git add -A`, `.`, `commit -a` ; aucun push.
- GC5 — TDD : rouge montré, puis vert ; aucun test désactivé ni sauté.
- GC6 — Aucun mot de `apps/web/vocabulaire-interdit.json` dans les libellés ; rien ajouté à `vocabulaire-dette.json`.
- GC7 — Boutons de 48 px au doigt (`IconButton`) ; chaque bouton se joue au clavier (Maj+F10 depuis l'instrument, ← → Début Fin, Entrée).
- GC8 — Icônes Lucide existantes de `ICONS` (`pen-line`, `next`, `rotate-ccw`, `close`) ; les réglages à texte n'ont pas d'icône.
- GC10 — Rapport : sorties rouge et verte, typage, hash du commit, lignes `Réutilisation :`.

**Interdits :** aucun bouton « Garder avec le document » (H1-1) ; ne pas toucher `ObjectBar.tsx` ni `island-place.ts` ;
aucune icône neuve dans cette tâche (les icônes des instruments viennent en T12).

**Terminé quand :** les tests listés passent, le typage est propre, commit fait.

**Étapes :**

- [ ] **Étape 1 : test rouge** — `apps/web/src/ui/InstrumentBar.test.tsx` :

```tsx
// @vitest-environment happy-dom
import { cleanup, fireEvent, render } from "@solidjs/testing-library";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SideStep } from "../engine/engine";
import type { ToolContext } from "../engine/tools/tool";
import { DEFAULT_PREFS } from "../instruments/model";
import { createInstrumentStore } from "../instruments/store";
import { scaleOf } from "../instruments/units";
import { InstrumentBar, INSTRUMENT_BAR_LABEL } from "./InstrumentBar";
import type { InstrumentEngine } from "./InstrumentLayer";

const scale = scaleOf(null, null);
function setup(o: { blocked?: boolean } = {}) {
  const steps: SideStep[] = [];
  const savePrefs = vi.fn();
  const commitTrace = vi.fn((_p: readonly number[]) => ({ pages: [], ids: [], removed: [], full: false, version: 2 }));
  const engine = {
    camera: () => ({ zoom: 1, tx: 0, ty: 0 }),
    onCamera: () => () => undefined,
    state: () => ({ page: "p1" }),
    onState: () => () => undefined,
    wheel: () => undefined,
    setStrokeGuide: () => undefined,
    commitTrace,
    traceStyle: () => ({ color: "#000000", width: 4 }),
    traceBlocked: () => o.blocked === true,
  } as unknown as InstrumentEngine;
  const doc = { page: () => null, snapPoint: () => null } as unknown as ToolContext["doc"];
  const mount = document.createElement("main");
  document.body.appendChild(mount);
  const stage = document.createElement("div");
  mount.appendChild(stage);
  const store = createInstrumentStore({ engine: { pushSideStep: (s) => void steps.push(s) }, prefs: DEFAULT_PREFS, savePrefs });
  const notify = vi.fn();
  render(() => <InstrumentBar engine={() => engine} doc={() => doc} store={() => store} stage={() => stage} mount={mount} obstacles={() => []} notify={notify} />);
  const bar = (): HTMLElement => document.querySelector<HTMLElement>("[data-instrument-bar]")!;
  const labels = (): string[] => [...bar().querySelectorAll("button")].map((b) => b.getAttribute("aria-label") ?? "");
  const button = (label: string): HTMLButtonElement => bar().querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!;
  return { store, steps, savePrefs, commitTrace, notify, mount, bar, labels, button };
}
afterEach(() => {
  cleanup();
  document.body.innerHTML = "";
});

describe("barre de l'instrument (OH45)", () => {
  it("OH45 : rien de choisi : barre vide et cachée ; nom de la barre", () => {
    const { bar, labels } = setup();
    expect(bar().dataset["shown"]).toBe("0");
    expect(labels()).toEqual([]);
    expect(bar().getAttribute("aria-label")).toBe(INSTRUMENT_BAR_LABEL);
  });
  it("OH45 : règle choisie : Tracer, Bord suivant, calage, Ranger ; pas de cm ni cases sans grille", () => {
    const { store, labels, bar } = setup();
    store.pose("ruler", "p1", [100, 100], scale);
    expect(bar().dataset["shown"]).toBe("1");
    expect(labels()).toEqual(["Tracer", "Bord suivant", "Tourner de 15° en 15°", "Ranger"]);
  });
  it("OH45 (#21) : équerre : « 30° et 60° » bascule, une étape, réglage gardé sur le poste", () => {
    const { store, steps, savePrefs, button } = setup();
    const sq = store.pose("set-square", "p1", [100, 100], scale);
    fireEvent.click(button("30° et 60°"));
    expect(store.get(sq.id)!.square).toBe("30-60");
    expect(steps).toHaveLength(2);
    expect(savePrefs).toHaveBeenLastCalledWith(expect.objectContaining({ square: "30-60" }));
    expect(button("30° et 60°").getAttribute("aria-pressed")).toBe("true");
  });
  it("OH45 (#22) : rapporteur : Cercle entier, Secteur, puis Tracer : un secteur depuis le centre", () => {
    const { store, button, commitTrace } = setup();
    const p = store.pose("protractor", "p1", [300, 300], scale);
    store.apply(p.id, { ...store.get(p.id)!, mark: 90 });
    fireEvent.click(button("Cercle entier"));
    fireEvent.click(button("Secteur"));
    expect(store.get(p.id)).toMatchObject({ half: false, shape: "sector" });
    fireEvent.click(button("Tracer"));
    const pts = commitTrace.mock.calls[0]![0];
    expect([pts[0], pts[1]]).toEqual([300, 300]);
  });
  it("OH45 (#12) : pipette ouverte : « Tracer » grisé, aucune écriture", () => {
    const { store, button, commitTrace } = setup({ blocked: true });
    store.pose("compass", "p1", [300, 300], scale);
    expect(button("Tracer le cercle").disabled).toBe(true);
    fireEvent.click(button("Tracer le cercle"));
    expect(commitTrace).not.toHaveBeenCalled();
  });
  it("OH45 : « Ranger » : l'instrument part, une étape", () => {
    const { store, steps, button, bar } = setup();
    store.pose("ruler", "p1", [100, 100], scale);
    fireEvent.click(button("Ranger"));
    expect(store.all()).toHaveLength(0);
    expect(steps).toHaveLength(2);
    expect(bar().dataset["shown"]).toBe("0");
  });
  it("OH45 (#18) : « Tourner de 15° en 15° » : coupé, gardé sur le poste", () => {
    const { store, button, savePrefs } = setup();
    store.pose("ruler", "p1", [100, 100], scale);
    expect(button("Tourner de 15° en 15°").getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(button("Tourner de 15° en 15°"));
    expect(store.prefs().snap).toBe(false);
    expect(savePrefs).toHaveBeenLastCalledWith(expect.objectContaining({ snap: false }));
    expect(button("Tourner de 15° en 15°").getAttribute("aria-pressed")).toBe("false");
  });
  it("OH45 : clavier : → passe au bouton suivant, Échap rend le focus à l'instrument", () => {
    const { store, button, mount } = setup();
    const r = store.pose("ruler", "p1", [100, 100], scale);
    const g = document.createElement("div");
    g.setAttribute("data-instrument", r.id);
    g.tabIndex = 0;
    mount.appendChild(g);
    button("Tracer").focus();
    fireEvent.keyDown(button("Tracer"), { key: "ArrowRight" });
    expect(document.activeElement).toBe(button("Bord suivant"));
    fireEvent.keyDown(button("Bord suivant"), { key: "Escape" });
    expect(document.activeElement).toBe(g);
  });
});
```

- [ ] **Étape 2 : le voir rouge** — commande de la section : attendu `FAIL ` (`Failed to resolve import "./InstrumentBar"`).

- [ ] **Étape 3 : écrire `apps/web/src/ui/InstrumentBar.tsx`** :

```tsx
/**
 * OH45 (#2, #12, #18, #20 à #23, #32) : barre de l'instrument choisi, sur le patron de la barre d'objet (OG41) : posée
 * par `placeObjectBar` dans `.rb-stages`, racine ajoutée à la main. « Tracer » grisé tant que la pipette, le rognage ou
 * l'orbite sont ouverts ; chaque réglage est une étape (`store.apply`) et reste sur le poste (`store.setPrefs`).
 * Clavier : ← → Début Fin, Entrée ; Échap rend le focus à l'instrument ; les touches du moteur s'arrêtent à la barre.
 */
import { For, createEffect, createSignal, onCleanup, onMount, type Accessor, type JSX } from "solid-js";
import { ENGINE_KEYS } from "../app/table-picker";
import { worldToScreen } from "../engine/camera";
import type { ToolContext } from "../engine/tools/tool";
import { defOf } from "../instruments/kinds";
import type { Instrument, InstrumentPrefs } from "../instruments/model";
import type { InstrumentStore } from "../instruments/store";
import { TRACE_BLOCKED_TEXT, traceTo } from "../instruments/trace";
import { IconButton } from "./IconButton";
import { instrumentGeo, type InstrumentEngine } from "./InstrumentLayer";
import { placeObjectBar, type Rect } from "./island-place";

export const INSTRUMENT_BAR_LABEL = "Réglages de l'instrument";
export interface BarItem {
  readonly id: string;
  readonly label: string;
  readonly icon: string | null;
  readonly pressed: boolean | null;
  readonly disabled: boolean;
  run(): void;
}
export interface BarContext {
  readonly store: InstrumentStore;
  readonly engine: InstrumentEngine;
  readonly doc: ToolContext["doc"];
  readonly notify?: ((text: string) => void) | undefined;
}

export function barItems(i: Instrument, ctx: BarContext): BarItem[] {
  const { store, engine, doc } = ctx;
  const def = defOf(i.kind);
  const geo = instrumentGeo(engine.camera(), doc, i, store.prefs().unit);
  const item = (id: string, label: string, icon: string | null, pressed: boolean | null, run: () => void, disabled = false): BarItem => ({ id, label, icon, pressed, disabled, run });
  const setting = (patch: Partial<Instrument>, pref: Partial<InstrumentPrefs>) => (): void => {
    store.apply(i.id, { ...i, ...patch });
    store.setPrefs(pref);
  };
  const trace = (label: string): BarItem =>
    item("trace", label, "pen-line", null, () => {
      if (engine.traceBlocked()) return void ctx.notify?.(TRACE_BLOCKED_TEXT);
      traceTo(engine, def.trace(i, geo));
    }, engine.traceBlocked());
  const out: BarItem[] = [];
  if (i.kind === "ruler" || i.kind === "set-square") {
    out.push(trace("Tracer"), item("next-edge", "Bord suivant", "next", null, () => store.apply(i.id, { ...i, edge: (i.edge + 1) % def.edges(i, geo).length })));
  }
  if (i.kind === "ruler" && geo.scale.cell !== null) {
    out.push(item("unit-cm", "cm", null, geo.scale.unit === "cm", setting({ unit: "cm" }, { unit: "cm" })), item("unit-cases", "cases", null, geo.scale.unit === "cases", setting({ unit: "cases" }, { unit: "cases" })));
  }
  if (i.kind === "set-square") {
    const toggle = (want: "45" | "30-60") => (): void => {
      if (i.square === want) return;
      store.apply(i.id, def.adjust(i, 1, geo.scale));
      store.setPrefs({ square: want });
    };
    out.push(item("square-45", "45°", null, i.square === "45", toggle("45")), item("square-30-60", "30° et 60°", null, i.square === "30-60", toggle("30-60")));
  }
  if (i.kind === "protractor") {
    out.push(
      item("half", "Demi-cercle", null, i.half, setting({ half: true, mark: Math.min(180, i.mark) }, { half: true })),
      item("full", "Cercle entier", null, !i.half, setting({ half: false }, { half: false })),
      item("shape-arc", "Arc", null, i.shape === "arc", setting({ shape: "arc" }, { shape: "arc" })),
      item("shape-sector", "Secteur", null, i.shape === "sector", setting({ shape: "sector" }, { shape: "sector" })),
      item("shape-closed-arc", "Arc fermé", null, i.shape === "closed-arc", setting({ shape: "closed-arc" }, { shape: "closed-arc" })),
      trace("Tracer"),
    );
  }
  if (i.kind === "compass") out.push(trace("Tracer le cercle"));
  out.push(item("snap", "Tourner de 15° en 15°", "rotate-ccw", store.prefs().snap, () => store.setPrefs({ snap: !store.prefs().snap })));
  out.push(item("put-away", "Ranger", "close", null, () => store.remove(i.id)));
  return out;
}

export interface InstrumentBarProps {
  readonly engine: Accessor<InstrumentEngine>;
  readonly doc: Accessor<ToolContext["doc"]>;
  readonly store: Accessor<InstrumentStore>;
  readonly stage: Accessor<HTMLElement>;
  readonly mount: HTMLElement;
  readonly obstacles: Accessor<readonly Rect[]>;
  notify?(text: string): void;
}

export function InstrumentBar(props: InstrumentBarProps): JSX.Element {
  const [tick, bump] = createSignal(undefined, { equals: false });
  createEffect(() => {
    const e = props.engine();
    const s = props.store();
    const offCam = e.onCamera(() => bump());
    const offState = e.onState(() => bump());
    const offStore = s.subscribe(() => bump());
    bump();
    onCleanup(() => {
      offCam();
      offState();
      offStore();
    });
  });
  const chosen = (): Instrument | null => {
    tick();
    const s = props.store();
    const id = s.chosen();
    const i = id === null ? null : s.get(id);
    return i !== null && i.page === props.engine().state().page ? i : null;
  };
  const items = (): BarItem[] => {
    const i = chosen();
    return i === null ? [] : barItems(i, { store: props.store(), engine: props.engine(), doc: props.doc(), notify: props.notify });
  };
  const ids = (): string[] => items().map((it) => it.id);
  const itemOf = (id: string): BarItem | undefined => items().find((it) => it.id === id);

  const onKey = (e: KeyboardEvent): void => {
    const buttons = [...root.querySelectorAll<HTMLButtonElement>("button:not(:disabled)")];
    const k = buttons.indexOf(e.target as HTMLButtonElement);
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      props.mount.querySelector<HTMLElement>(`[data-instrument="${props.store().chosen() ?? ""}"]`)?.focus?.();
      return;
    }
    const next = e.key === "ArrowRight" ? k + 1 : e.key === "ArrowLeft" ? k - 1 : e.key === "Home" ? 0 : e.key === "End" ? buttons.length - 1 : null;
    if (next !== null && buttons.length > 0) {
      e.preventDefault();
      buttons[Math.max(0, Math.min(buttons.length - 1, next))]!.focus();
    }
    if (!e.ctrlKey && !e.metaKey && ENGINE_KEYS.has(e.key)) e.stopPropagation();
  };

  const place = (): void => {
    const i = chosen();
    if (i === null) return;
    const cam = props.engine().camera();
    const shapes = defOf(i.kind).hitShapes(i, instrumentGeo(cam, props.doc(), i, props.store().prefs().unit));
    const corners = shapes.flatMap((h) => (h.kind === "poly" ? [...h.pts] : [[h.c[0] - h.r, h.c[1] - h.r] as const, [h.c[0] + h.r, h.c[1] + h.r] as const]));
    if (corners.length === 0) return;
    const s = props.stage().getBoundingClientRect();
    const m = props.mount.getBoundingClientRect();
    const pts = corners.map(([x, y]) => worldToScreen(cam, x, y)).map(([x, y]) => [x + s.left - m.left, y + s.top - m.top] as const);
    const xs = pts.map((p) => p[0]);
    const ys = pts.map((p) => p[1]);
    const frame: Rect = { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
    const r = root.getBoundingClientRect();
    const obstacles = props.obstacles().map((o) => ({ x: o.x - m.left, y: o.y - m.top, w: o.w, h: o.h }));
    const at = placeObjectBar(frame, { w: r.width, h: r.height }, { w: m.width, h: m.height }, [], obstacles);
    root.style.left = `${at.left}px`;
    root.style.top = `${at.top}px`;
  };
  createEffect(() => {
    tick();
    ids();
    queueMicrotask(place);
  });

  const root = (
    <div
      class="rb-instrument-bar rb-bar"
      role="toolbar"
      aria-label={INSTRUMENT_BAR_LABEL}
      data-instrument-bar
      data-shown={ids().length > 0 ? "1" : "0"}
      onKeyDown={onKey}
      onContextMenu={(e) => e.preventDefault()}
    >
      <For each={ids()}>
        {(id) => (
          <IconButton
            icon={itemOf(id)?.icon ?? null}
            label={itemOf(id)?.label ?? ""}
            pressed={itemOf(id)?.pressed ?? null}
            disabled={itemOf(id)?.disabled ?? false}
            onPress={() => itemOf(id)?.run()}
          />
        )}
      </For>
    </div>
  ) as HTMLDivElement;
  onMount(() => props.mount.appendChild(root));
  onCleanup(() => root.remove());
  return null;
}
```

  Si `IconButton` ne pose pas `aria-pressed` quand `pressed` vaut un booléen, ou rend un bouton grisé sans l'attribut
  `disabled`, le dire au rapport et lire l'état par l'attribut qu'il pose (`IconButton.tsx:16-60`), sans toucher `IconButton`.

- [ ] **Étape 4 : le voir vert** — commande de la section, `vocabulaire.test.ts`, puis le typage.

- [ ] **Étape 5 : commit** —
  `~/.cache/tmp/oh45-vm.sh "git add apps/web/src/ui/InstrumentBar.tsx apps/web/src/ui/InstrumentBar.test.tsx && git commit -m 'feat(instruments): add the instrument bar' -m 'Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>'"`.

<a id="tache-t12"></a>
### Tâche T12 — Onglet « Maths », quatre actions, icônes

**Objectif :** le registre `CLASS_TOOLS` reçoit un champ `tab` (défaut « classe ») et quatre lignes `maths` ; la planche
montre une rangée d'onglets « Classe » et « Maths » (48 px, rôle `tablist`, sans `data-tab`) puis les seules vignettes
de l'onglet montré, se replace à chaque changement d'onglet, et ouvre sur l'onglet que l'App lui donne ; clavier des
onglets ; quatre actions `ruler`, `set-square`, `protractor`, `compass` (`ACTION_TABLE`, `ACTIONS` →
`HostTargets.instrument`) ; quatre icônes (trois Lucide, une dessinée) ; le catalogue de l'éditeur de profil les offre
à une barre du tableau, jamais à une barre de rôle `annotation`. Cadrage #25 à #28, #32 ; DA-5 ; S1, S5 ; H1-7, H1-9.

**Fichiers :**
- Modifier : `apps/web/src/class-tools.ts` (tout le fichier, `:1-21`)
- Modifier : `apps/web/src/ui/ClassToolsSheet.tsx` (tout le fichier, `:1-89`)
- Modifier : `apps/web/src/toolbar.ts:163-167` (`ACTION_TABLE`, après `present`)
- Modifier : `apps/web/src/app/toolbar-host.ts:32-60` (`HostTargets`), `:104-108` (`ACTIONS`)
- Modifier : `apps/web/src/ui/icons.ts:219-226` (`ICONS`), `:273-275` (`ACTION_ICONS`)
- Modifier : `THIRD_PARTY_NOTICES.md:660-670` (section Lucide : noms des icônes recopiées)
- Modifier : `apps/web/src/ui/rb.css:686-697` (styles des onglets, après `.rb-class-tool-hint`)
- Modifier (tests) : `apps/web/src/class-tools.test.ts`, `apps/web/src/ui/ClassToolsSheet.test.tsx`, `apps/web/src/toolbar.test.ts`,
  `apps/web/src/ui/icons.test.ts` (ajout ; et le compte `toHaveLength(160)` de `:98` passe à 164, quatre icônes de plus),
  `apps/web/src/profile-edit.test.ts`

**Interfaces :**
- Consomme (T1) : `import type { InstrumentKind } from "../instruments/model";` (dans `toolbar-host.ts`).
- Consomme (T4) : rien (les lignes `SHORTCUTS` `ruler`… donnent déjà l'infobulle « J » aux boutons par `buttonShortcut`).
- Réutilise (étendu) : `apps/web/src/class-tools.ts:12` — `ClassTool` gagne `readonly tab?: ClassTab` (absent = `"classe"`) ; `type ClassTab = "classe" | "maths"` ; `CLASS_TABS` ; `classToolsOf(tab)` ; `classToolItems(tab: ClassTab = "classe"): readonly ToolItem[]`.
- Réutilise (étendu) : `apps/web/src/ui/ClassToolsSheet.tsx:28` (`ClassToolsSheet`), `:18` (`gridMove` inchangé) ; même `ClassToolsSheetProps`, plus `initialTab?: ClassTab` et `onTab?(tab: ClassTab): void`.
- Réutilise (étendu) : `apps/web/src/toolbar.ts:120` — `ACTION_TABLE` : 4 entrées `ruler`, `set-square`, `protractor`, `compass` (« Règle », « Équerre », « Rapporteur », « Compas ») ; aucune ligne dans `ACTION_REQUIRES` (`toolbar.ts:634`).
- Réutilise (étendu) : `apps/web/src/app/toolbar-host.ts:78` (`ACTIONS`), `:32` (`HostTargets`) — `instrument?(kind: InstrumentKind): void` ; `ACTIONS.ruler = (t) => t.instrument?.("ruler")` (×4).
- Réutilise (étendu) : `apps/web/src/ui/icons.ts:219-275` — icônes `ruler`, `triangle-right`, `drafting-compass` (Lucide @7981a0798a), `protractor` (dessinée) ; `ACTION_ICONS` : `ruler → ruler`, `set-square → triangle-right`, `protractor → protractor`, `compass → drafting-compass`.
- Réutilise : `apps/web/src/profile-edit.ts:192` — `catalog(p, barId)` lu tel quel (rien à écrire, #28).
- Produit : DOM de la planche : `[role="tablist"].rb-class-tabs` puis `button[role="tab"][data-class-tab="classe|maths"][aria-selected]`, vignettes `[data-class-tool="<id>"]` de l'onglet montré.

**Test et commande bornée :**
`~/.cache/tmp/oh45-vm.sh "cd apps/web && npx vitest run src/class-tools.test.ts src/ui/ClassToolsSheet.test.tsx src/toolbar.test.ts src/ui/icons.test.ts src/profile-edit.test.ts src/ui/rb-css.test.ts src/vocabulaire.test.ts 2>&1 | tail -25"` —
preuve : `Tests  N passed`, au moins 9 noms `OH45` présents, `trois vignettes, libellés et sous-texte` et
`trois outils, dans l'ordre de la planche` verts (à garder verts), `rb-css.test.ts` et `vocabulaire.test.ts` verts,
aucun `FAIL `. Typage : commande GC3.

**Contraintes (recopiées de Global Constraints) :**
- GC1 — Une tâche à la fois : un seul sous-agent, copie d'édition `/Users/jeromedenis/.cache/tmp/oh45-mac` ; rien ne compile ni ne teste sur le Mac.
- GC2 — Tests sur la VM seulement, par `~/.cache/tmp/oh45-vm.sh "<commande>"` ; aucun rebuild Rust.
- GC3 — Commandes bornées ; échec : `FAIL `, `error TS`, code non nul.
- GC4 — Commit sur la VM par la tâche, fichiers un par un, message en anglais, `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; jamais `git add -A`, `.`, `commit -a` ; aucun push.
- GC5 — TDD : rouge montré, puis vert ; aucun test désactivé ni sauté (le compte d'icônes suit la table, ce n'est pas un seuil relevé).
- GC6 — Aucun mot de `apps/web/vocabulaire-interdit.json` à l'écran ; rien ajouté à `vocabulaire-dette.json`.
- GC7 — Onglets de 48 px au doigt (`--rb-btn-m`, jamais le littéral `48px`, constat `rb.css:203`) ; chaque onglet se joue au clavier.
- GC8 — Icônes Lucide, trait 1,5, grille 24 ; le Rapporteur est dessiné dans la même grille.
- GC9 — Aucune dépendance nouvelle ; aucun profil livré changé (`toolbar-profiles.ts` intact).
- GC10 — Rapport : sorties rouge et verte, typage, hash du commit, lignes `Réutilisation :`.

**Interdits :** aucun attribut `data-tab` sur les onglets de la boîte (`scripts/essais/commun.mjs:234` cherche les
onglets de page par `[role="tab"][data-tab]`) ; aucun bouton d'instrument dans les profils livrés ; ne pas toucher
`profile-edit.ts`, `item-state.ts`, `toolbar-profiles.ts`.

**Terminé quand :** les tests listés passent, le typage est propre, commit fait.

**Étapes :**

- [ ] **Étape 1 : tests rouges du registre et des actions** — dans `apps/web/src/class-tools.test.ts` (ajouter
  `CLASS_TABS, classToolsOf` à l'import de `./class-tools`, `vi` à l'import de `vitest`, `type HostTargets` à l'import de
  `./app/toolbar-host`) :

```ts
  it("OH45 (DA-5) : onglet « Maths » : Règle, Équerre, Rapporteur, Compas ; « Classe » par défaut inchangé", () => {
    expect(CLASS_TABS.map((t) => [t.id, t.label])).toEqual([["classe", "Classe"], ["maths", "Maths"]]);
    expect(classToolItems("maths").map((i) => [i.id, i.label])).toEqual([["ruler", "Règle"], ["set-square", "Équerre"], ["protractor", "Rapporteur"], ["compass", "Compas"]]);
    expect(classToolItems("classe")).toEqual(classToolItems());
    expect(classToolsOf("maths").every((c) => c.tab === "maths")).toBe(true);
  });
  it("OH45 (#27) : les quatre actions appellent HostTargets.instrument ; hôte partiel : sans effet", () => {
    const instrument = vi.fn();
    for (const k of ["ruler", "set-square", "protractor", "compass"]) ACTIONS[k]!({ instrument } as unknown as HostTargets);
    expect(instrument.mock.calls.map((c) => c[0])).toEqual(["ruler", "set-square", "protractor", "compass"]);
    expect(() => ACTIONS["ruler"]!({} as unknown as HostTargets)).not.toThrow();
  });
```

  Dans `apps/web/src/toolbar.test.ts` (importer `ACTION_TABLE` de `./toolbar` s'il ne l'est pas) :

```ts
it("OH45 (#27) : quatre actions d'instrument, libellés français", () => {
  expect(["ruler", "set-square", "protractor", "compass"].map((id) => ACTION_TABLE[id]?.label)).toEqual(["Règle", "Équerre", "Rapporteur", "Compas"]);
});
```

  Dans `apps/web/src/ui/icons.test.ts`, passer `expect(Object.keys(ICONS)).toHaveLength(160);` à `164` et ajouter :

```ts
  it("OH45 (#32) : ruler, triangle-right, drafting-compass recopiées de Lucide (7981a0798a), rapporteur dessiné, nommées dans la notice", () => {
    expect([ACTION_ICONS["ruler"], ACTION_ICONS["set-square"], ACTION_ICONS["protractor"], ACTION_ICONS["compass"]]).toEqual(["ruler", "triangle-right", "protractor", "drafting-compass"]);
    for (const n of ["ruler", "triangle-right", "drafting-compass", "protractor"]) expect(Object.hasOwn(ICONS, n), n).toBe(true);
    for (const n of ["ruler", "triangle-right", "drafting-compass"]) expect(NOTICE).toContain(`\`${n}\``);
  });
```

  Dans `apps/web/src/profile-edit.test.ts` : reprendre le profil et la barre d'outils du tableau que le fichier
  utilise déjà pour `catalog(` (rechercher `catalog(` dans le fichier), et une barre de rôle `annotation` du même
  fichier ; écrire :

```ts
it("OH45 (#28) : les quatre instruments sont offerts à une barre du tableau, jamais à une barre de rôle annotation", () => {
  const four = ["ruler", "set-square", "protractor", "compass"];
  const board = catalog(PROFILE_UNDER_TEST, BOARD_BAR_ID).filter((e) => e.kind === "action").map((e) => e.ref);
  expect(board).toEqual(expect.arrayContaining(four));
  const annotation = catalog(PROFILE_UNDER_TEST, ANNOTATION_BAR_ID).map((e) => e.ref);
  for (const id of four) expect(annotation).not.toContain(id);
});
```

  où `PROFILE_UNDER_TEST`, `BOARD_BAR_ID`, `ANNOTATION_BAR_ID` sont remplacés par le profil et les ids de barres déjà
  présents dans le fichier (aucun profil neuf n'est écrit).

- [ ] **Étape 2 : tests rouges de la planche** — à la fin de `apps/web/src/ui/ClassToolsSheet.test.tsx` :

```tsx
describe("planche « Outils de classe » : onglets (OH45, DA-5)", () => {
  function setupTabs(initialTab?: "classe" | "maths") {
    const host = { setTool: vi.fn(), runAction: vi.fn() };
    const close = vi.fn();
    const onTab = vi.fn();
    render(() => <ClassToolsSheet view={view} host={host} anchor={() => null} close={close} onTab={onTab} {...(initialTab ? { initialTab } : {})} />);
    const tabs = () => [...document.querySelectorAll<HTMLButtonElement>("[role='tab'][data-class-tab]")];
    const tiles = () => [...document.querySelectorAll<HTMLButtonElement>("[data-class-tool]")];
    return { host, close, onTab, tabs, tiles };
  }
  it("OH45 : onglets « Classe » et « Maths », ouverture sur Classe, trois vignettes", () => {
    const { tabs, tiles } = setupTabs();
    expect(tabs().map((t) => [t.textContent, t.getAttribute("aria-selected")])).toEqual([["Classe", "true"], ["Maths", "false"]]);
    expect(document.querySelector("[role='tablist']")).not.toBeNull();
    expect(tiles()).toHaveLength(3);
  });
  it("OH45 : toucher « Maths » : quatre vignettes Règle, Équerre, Rapporteur, Compas ; toucher Règle pose la règle", () => {
    const { tabs, tiles, onTab, host, close } = setupTabs();
    fireEvent.click(tabs()[1]!);
    expect(onTab).toHaveBeenCalledWith("maths");
    expect(tiles().map((t) => t.dataset["classTool"])).toEqual(["ruler", "set-square", "protractor", "compass"]);
    expect(tiles().map((t) => t.querySelector(".rb-class-tool-label")!.textContent)).toEqual(["Règle", "Équerre", "Rapporteur", "Compas"]);
    fireEvent.click(tiles()[0]!);
    expect(close).toHaveBeenCalledWith(false);
    expect(host.runAction).toHaveBeenCalledWith("ruler");
  });
  it("OH45 (#26) : ↑ depuis la première rangée : focus sur l'onglet montré ; → change d'onglet ; ↓ revient aux vignettes", () => {
    const { tabs, tiles } = setupTabs();
    fireEvent.keyDown(tiles()[1]!, { key: "ArrowUp" });
    expect(document.activeElement).toBe(tabs()[0]);
    fireEvent.keyDown(tabs()[0]!, { key: "ArrowRight" });
    expect(tabs()[1]!.getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(tabs()[1]);
    fireEvent.keyDown(tabs()[1]!, { key: "ArrowDown" });
    expect(document.activeElement).toBe(tiles()[0]);
    expect(tiles()[0]!.dataset["classTool"]).toBe("ruler");
  });
  it("OH45 : les onglets de la boîte ne portent pas data-tab", () => {
    setupTabs();
    expect(document.querySelectorAll("[role='tab'][data-tab]")).toHaveLength(0);
  });
  it("OH45 (#25) : l'App rend le dernier onglet de la séance : ouverture sur Maths", () => {
    const { tabs, tiles } = setupTabs("maths");
    expect(tabs()[1]!.getAttribute("aria-selected")).toBe("true");
    expect(tiles()).toHaveLength(4);
  });
});
```

- [ ] **Étape 3 : les voir rouges** — commande de la section : attendu `FAIL ` (`CLASS_TABS` absent, `ACTION_TABLE.ruler`
  absent, compte d'icônes 160, aucun onglet).

- [ ] **Étape 4 : actions et hôte** — dans `apps/web/src/toolbar.ts`, `ACTION_TABLE`, après `present: { label: "Présenter" },` :

```ts
  // OH45 (#27, #28) : instruments, onglet « Maths » de la boîte ou barre par l'éditeur de profil (tableau seul).
  ruler: { label: "Règle" },
  "set-square": { label: "Équerre" },
  protractor: { label: "Rapporteur" },
  compass: { label: "Compas" },
```

  dans `apps/web/src/app/toolbar-host.ts`, import `import type { InstrumentKind } from "../instruments/model";`, dans
  `HostTargets` après `ephemeralPen?(): void;` :

```ts
  /** OH45 (#27) : pose un instrument au centre de la vue, choisi, avec le focus ; absent (hôte partiel) : sans effet. */
  instrument?(kind: InstrumentKind): void;
```

  et dans `ACTIONS`, après `"ephemeral-pen": (t) => t.ephemeralPen?.(),` :

```ts
  // OH45 (#27) : instruments.
  ruler: (t) => t.instrument?.("ruler"),
  "set-square": (t) => t.instrument?.("set-square"),
  protractor: (t) => t.instrument?.("protractor"),
  compass: (t) => t.instrument?.("compass"),
```

- [ ] **Étape 5 : icônes** — lire les trois tracés Lucide au commit de la table :
  `~/.cache/tmp/oh45-vm.sh "for n in ruler triangle-right drafting-compass; do gh api repos/lucide-icons/lucide/contents/icons/\$n.svg?ref=7981a0798a -H 'Accept: application/vnd.github.raw'; done 2>&1 | tail -30"`.
  Attendu (tracés connus de Lucide ; si la lecture diffère, la lecture gagne et le rapport le dit) :

```ts
  // OH45 (#32) : instruments. Lucide (7981a0798a) : ruler, triangle-right, drafting-compass ; protractor dessinée pour
  // RoomBoard dans la même grille (demi-disque, trois graduations).
  "ruler": [["path", { d: "M21.3 15.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6a2.4 2.4 0 0 1-3.4 0L2.7 8.7a2.41 2.41 0 0 1 0-3.4l2.6-2.6a2.41 2.41 0 0 1 3.4 0Z" }], ["path", { d: "m14.5 12.5 2-2" }], ["path", { d: "m11.5 9.5 2-2" }], ["path", { d: "m8.5 6.5 2-2" }], ["path", { d: "m17.5 15.5 2-2" }]],
  "triangle-right": [["path", { d: "M22 18a2 2 0 0 1-2 2H3c-1.1 0-1.3-.6-.4-1.3L20.4 4.3c.9-.7 1.6-.4 1.6.7Z" }]],
  "drafting-compass": [["path", { d: "m12.99 6.74 1.93 3.44" }], ["path", { d: "M19.136 12a10 10 0 0 1-14.271 0" }], ["path", { d: "m21 21-2.16-3.84" }], ["path", { d: "m3 21 8.02-14.26" }], ["circle", { cx: "12", cy: "5", r: "2" }]],
  "protractor": [["path", { d: "M3 17a9 9 0 0 1 18 0Z" }], ["path", { d: "M12 8v3" }], ["path", { d: "m5.6 10.6 2.1 2.1" }], ["path", { d: "m18.4 10.6-2.1 2.1" }]],
```

  à placer dans `ICONS` après `"pen-fade"` ; dans `ACTION_ICONS`, après `present: "presentation",` :

```ts
  ruler: "ruler",
  "set-square": "triangle-right",
  protractor: "protractor",
  compass: "drafting-compass",
```

  Dans `THIRD_PARTY_NOTICES.md`, section Lucide, à la suite de la liste qui finit par `` `rotate-ccw`. `` (`:663`),
  ajouter la phrase : `OH45 : \`ruler\` (Règle), \`triangle-right\` (Équerre), \`drafting-compass\` (Compas), lues au même commit ; le Rapporteur est dessiné pour RoomBoard dans la même grille.`

- [ ] **Étape 6 : registre** — remplacer `apps/web/src/class-tools.ts` par :

```ts
// OH12 (DA-1) : registre de la boîte « Outils de classe ». Chaque entrée renvoie à TOOL_TABLE ou ACTION_TABLE ; un outil
// des lots B à F = une entrée de table, un gestionnaire ACTIONS, une icône et une ligne ici, sans toucher la planche.
// OH45 (DA-5, #25) : un onglet par ligne (`tab`, absent : « Classe ») ; les lots A à E du chapitre 6 ajoutent une ligne
// `tab: "maths"`.
import type { FadeDelay } from "./engine/fading-ink";
import type { InkFade } from "./engine/item-style";
import { ACTION_TABLE, TOOL_TABLE, type ToolItem } from "./toolbar";

export type ClassTab = "classe" | "maths";
export const CLASS_TABS: readonly { readonly id: ClassTab; readonly label: string }[] = Object.freeze([
  { id: "classe", label: "Classe" },
  { id: "maths", label: "Maths" },
]);
export interface ClassTool { readonly item: ToolItem; readonly hint?: string; readonly tab?: ClassTab }

const tool = (id: string): ToolItem => Object.freeze({ id, kind: "tool", tool: id, label: TOOL_TABLE[id]!.label, requires: [], rest: {} });
const action = (id: string): ToolItem => Object.freeze({ id, kind: "action", action: id, label: ACTION_TABLE[id]!.label, requires: [], rest: {} });

export const CLASS_TOOLS: readonly ClassTool[] = Object.freeze([
  { item: tool("laser") },
  { item: action("ephemeral-pen"), hint: "l'encre qui s'efface seule" },
  { item: action("present") },
  // OH45 : instruments (chapitre 6, lot 0).
  { item: action("ruler"), tab: "maths" },
  { item: action("set-square"), tab: "maths" },
  { item: action("protractor"), tab: "maths" },
  { item: action("compass"), tab: "maths" },
]);

export function classToolsOf(tab: ClassTab): readonly ClassTool[] {
  return CLASS_TOOLS.filter((c) => (c.tab ?? "classe") === tab);
}

export function classToolItems(tab: ClassTab = "classe"): readonly ToolItem[] {
  return classToolsOf(tab).map((c) => c.item);
}

/** Délai que pose « Stylo éphémère » : le réglage en cours s'il s'efface, sinon le dernier choisi, sinon « 10 ». */
export function ephemeralFade(current: InkFade, last: FadeDelay | null): FadeDelay {
  return current !== "off" ? current : last ?? "10";
}
```

- [ ] **Étape 7 : planche** — remplacer `apps/web/src/ui/ClassToolsSheet.tsx` par :

```tsx
// OH12 (O1, DA-1, cadrage #9 et #10) : planche « Outils de classe ». Lit le registre ; un outil neuf n'y change rien.
// OH45 (DA-5, #25, #26) : rangée d'onglets « Classe » et « Maths » (rôle tablist, jamais `data-tab`, réservé aux onglets
// de page), puis les seules vignettes de l'onglet montré ; la planche est replacée à chaque changement d'onglet.
import { For, createSignal, onCleanup, onMount, type Accessor, type JSX } from "solid-js";
import type { ToolbarHost } from "../app/toolbar-host";
import { CLASS_TABS, classToolsOf, type ClassTab } from "../class-tools";
import { Icon } from "./IconButton";
import { iconFor } from "./icons";
import { itemState, type ToolbarView } from "./item-state";
import { placeMenu } from "./MenuBar";

export const SHEET_COLS = 3;
export interface ClassToolsSheetProps {
  readonly view: Accessor<ToolbarView>;
  readonly host: Pick<ToolbarHost, "setTool" | "runAction">;
  anchor(): HTMLElement | null;
  close(refocus: boolean): void;
  /** OH45 (#25) : onglet montré à l'ouverture (le dernier de la séance, tenu par l'App) ; absent : « Classe ». */
  readonly initialTab?: ClassTab;
  onTab?(tab: ClassTab): void;
}

export function gridMove(i: number, key: string, n: number, cols = SHEET_COLS): number | null {
  if (key === "Home") return 0;
  if (key === "End") return n - 1;
  const d = key === "ArrowRight" ? 1 : key === "ArrowLeft" ? -1 : key === "ArrowDown" ? cols : key === "ArrowUp" ? -cols : null;
  if (d === null) return null;
  const j = i + d;
  return j < 0 || j >= n ? i : j;
}

export function ClassToolsSheet(props: ClassToolsSheetProps): JSX.Element {
  let root: HTMLDivElement | undefined;
  const [tab, setTab] = createSignal<ClassTab>(props.initialTab ?? "classe");
  const tools = () => classToolsOf(tab());
  const tiles = (): HTMLButtonElement[] => [...(root?.querySelectorAll<HTMLButtonElement>("[data-class-tool]") ?? [])];
  const tabButtons = (): HTMLButtonElement[] => [...(root?.querySelectorAll<HTMLButtonElement>("[data-class-tab]") ?? [])];
  const launch = (i: number): void => {
    const item = tools()[i]!.item;
    props.close(false);
    if (item.kind === "tool" && item.tool !== undefined) props.host.setTool(item.tool);
    else if (item.action !== undefined) props.host.runAction(item.action);
  };
  const place = (): void => {
    const win = root!.ownerDocument.defaultView!;
    const r = root!.getBoundingClientRect();
    const a = props.anchor();
    const pos = a !== null
      ? placeMenu(a.getBoundingClientRect(), { width: r.width, height: r.height }, { width: win.innerWidth, height: win.innerHeight })
      : { left: Math.round(Math.max(0, (win.innerWidth - r.width) / 2)), top: -1 };
    root!.style.left = `${pos.left}px`;
    if (pos.top >= 0) root!.style.top = `${pos.top}px`;
  };
  const show = (t: ClassTab): void => {
    if (t === tab()) return;
    setTab(t);
    props.onTab?.(t);
    place();
  };
  const focusTab = (): void => tabButtons().find((b) => b.dataset["classTab"] === tab())?.focus();
  const onKey = (i: number, e: KeyboardEvent): void => {
    if (e.key === "Escape") { e.preventDefault(); props.close(true); return; }
    if (e.key === "Tab") { props.close(false); return; }
    if (e.key === "ArrowUp" && i < SHEET_COLS) { e.preventDefault(); focusTab(); return; }
    const list = tiles();
    const j = gridMove(i, e.key, list.length);
    if (j === null) return;
    e.preventDefault();
    list[j]?.focus();
  };
  const onTabKey = (k: number, e: KeyboardEvent): void => {
    if (e.key === "Escape") { e.preventDefault(); props.close(true); return; }
    if (e.key === "Tab") { props.close(false); return; }
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      const n = CLASS_TABS.length;
      show(CLASS_TABS[(k + (e.key === "ArrowRight" ? 1 : n - 1)) % n]!.id);
      focusTab();
      return;
    }
    if (e.key === "ArrowDown") { e.preventDefault(); tiles()[0]?.focus(); }
  };
  onMount(() => {
    const doc = root!.ownerDocument;
    place();
    tiles()[0]?.focus();
    const outside = (e: Event): void => {
      const t = e.target as Node | null;
      if (t !== null && (root!.contains(t) || props.anchor()?.contains(t) === true)) return;
      props.close(false);
    };
    doc.addEventListener("pointerdown", outside, true);
    onCleanup(() => doc.removeEventListener("pointerdown", outside, true));
  });
  return (
    <div ref={root} class="rb-class-tools" role="dialog" aria-label="Outils de classe" data-class-tools>
      <div class="rb-class-tabs" role="tablist" aria-label="Onglets de la boîte">
        <For each={CLASS_TABS}>
          {(t, k) => (
            <button
              type="button"
              role="tab"
              class="rb-class-tab"
              data-class-tab={t.id}
              aria-selected={tab() === t.id ? "true" : "false"}
              tabindex={tab() === t.id ? 0 : -1}
              onClick={() => show(t.id)}
              onKeyDown={(e) => onTabKey(k(), e)}
            >
              {t.label}
            </button>
          )}
        </For>
      </div>
      <For each={tools()}>
        {(c, i) => {
          const st = () => itemState(c.item, props.view());
          const icon = () => iconFor(c.item, st().icon);
          return (
            <button
              type="button"
              class="rb-class-tool"
              data-class-tool={c.item.id}
              aria-pressed={st().pressed === null ? undefined : st().pressed ? "true" : "false"}
              disabled={st().disabled}
              onClick={() => launch(i())}
              onKeyDown={(e) => onKey(i(), e)}
            >
              <span class="rb-class-tool-icon" aria-hidden="true"><Icon name={icon() ?? ""} /></span>
              <span class="rb-class-tool-label">{st().label}</span>
              {c.hint !== undefined ? <span class="rb-class-tool-hint">{c.hint}</span> : null}
            </button>
          );
        }}
      </For>
    </div>
  );
}
```

- [ ] **Étape 8 : styles des onglets** — dans `apps/web/src/ui/rb.css`, après la ligne `.rb-class-tool-hint { … }` :

```css
/* OH45 (DA-5, #25) : onglets « Classe » et « Maths » sur toute la largeur de la planche ; 48 px au doigt (56 px de plus avec l'écart). */
.rb-class-tabs { grid-column: 1 / -1; display: flex; gap: 8px; }
.rb-class-tab { min-block-size: var(--rb-btn-m); padding: 0 16px; border: 0; border-radius: 8px; background: transparent; color: var(--rf-gray-800); font: inherit; font-size: 16px; cursor: pointer; touch-action: manipulation; }
.rb-class-tab:not([aria-selected="true"]):hover { background: var(--rf-gray-50); }
.rb-class-tab[aria-selected="true"] { background: var(--rf-violet-100); color: var(--rf-violet-700); }
.rb-class-tab:focus-visible { outline: 2px solid var(--rf-violet-600); outline-offset: 2px; }
```

- [ ] **Étape 9 : les voir verts** — commande de la section, puis le typage.

- [ ] **Étape 10 : commit** —
  `~/.cache/tmp/oh45-vm.sh "git add apps/web/src/class-tools.ts apps/web/src/class-tools.test.ts apps/web/src/ui/ClassToolsSheet.tsx apps/web/src/ui/ClassToolsSheet.test.tsx apps/web/src/toolbar.ts apps/web/src/toolbar.test.ts apps/web/src/app/toolbar-host.ts apps/web/src/ui/icons.ts apps/web/src/ui/icons.test.ts apps/web/src/profile-edit.test.ts apps/web/src/ui/rb.css THIRD_PARTY_NOTICES.md && git commit -m 'feat(instruments): add the Maths tab, four actions and icons' -m 'Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>'"`.

<a id="tache-t13"></a>
### Tâche T13 — Montage dans l'App et la session

**Objectif :** un magasin d'instruments par session de tableau (par onglet) ; `HostTargets.instrument` pose au centre
de la vue (24 px de décalage par instrument déjà posé sur la page) ; J, Q, U, C posent un instrument ; la couche et la
barre sont montées dans `.rb-stages` à côté de la barre d'objet (cachées en annotation) ; la planche ouvre sur le dernier
onglet de la séance ; la traînée déléguée ne dessine rien pour un trait guidé ; styles des instruments et de leur barre.
Cadrage #6, #11, #25, #27, #29, #32, #33 ; S1, S4, S5.

**Fichiers :**
- Créer : `apps/web/src/app/instrument-host.ts`
- Créer (test) : `apps/web/src/app/instrument-host.test.ts`
- Modifier : `apps/web/src/ui/App.tsx` — imports, `optionSettings` (`:268`), cibles de l'hôte (`:525-541`),
  `onShortcut` (`:582-617`), montage près d'`ObjectBar` (`:821-829`), `ClassToolsSheet` (`:836-840`)
- Modifier : `apps/web/src/app/board-session.ts:484-497` (`styleFor` de la traînée)
- Modifier (test) : `apps/web/src/app/board-session.test.ts` (ajout près de `traînée : style courant`, `:1406`)
- Modifier : `apps/web/src/ui/rb.css` (styles des instruments, de leur barre, de la colonne « doigt » de l'Aide ; après le bloc OH45 de T12)

**Interfaces :**
- Consomme (T2, T3) : `Engine.pushSideStep`, `Engine.guided(pointerId)`, `Engine.setStrokeGuide`.
- Consomme (T4) : `instrumentKey(e: KeyLike): InstrumentKind | null` (`../engine/input/keys`).
- Consomme (T5) : `createInstrumentStore(deps)`, `InstrumentStore` ; `DeviceSettings.instruments()`, `DeviceSettings.setInstruments(p)`.
- Consomme (T10) : `InstrumentLayer(props)` (`engine`, `doc`, `stage`, `mount`, `store`, `penInContact`, `notify`).
- Consomme (T11) : `InstrumentBar(props)` (`engine`, `doc`, `store`, `stage`, `mount`, `obstacles`, `notify`).
- Consomme (T12) : `HostTargets.instrument?(kind)`, `type ClassTab`, props `initialTab` et `onTab` de `ClassToolsSheet`.
- Réutilise (étendu) : `apps/web/src/app/board-session.ts:510` — `BoardSession.sampler.penInContact()` déjà exposé par la session (rien à ajouter : la couche le lit).
- Réutilise (étendu) : `apps/web/src/app/board-session.ts:484-490` — `trailStyleFor(roleOf, pen, zoom)` (`engine/render/trail-style.ts:6`) reçoit un `roleOf` qui rend null pour un trait guidé ; `ink-trail.ts` intact.
- Réutilise : `apps/web/src/engine/camera.ts:16` — `screenToWorld` ; `apps/web/src/instruments/units.ts` — `scaleOf`.
- Produit :

```ts
export const POSE_OFFSET_PX = 24;
export interface InstrumentBoard {
  readonly engine: Pick<Engine, "camera" | "state" | "pushSideStep">;
  readonly doc: ToolContext["doc"];
  readonly stage: { readonly clientWidth: number; readonly clientHeight: number };
}
export interface InstrumentHost {
  storeOf(b: InstrumentBoard): InstrumentStore;
  pose(b: InstrumentBoard, kind: InstrumentKind): void;
}
export function createInstrumentHost(deps: { prefs(): InstrumentPrefs; savePrefs(p: InstrumentPrefs): void }): InstrumentHost;
```

**Test et commande bornée :**
`~/.cache/tmp/oh45-vm.sh "cd apps/web && npx vitest run src/app/instrument-host.test.ts src/app/board-session.test.ts 2>&1 | tail -25"` —
preuve : `Tests  N passed`, ≥ 4 noms `OH45` présents, `traînée : style courant` vert, aucun `FAIL `. Puis la suite web
entière `~/.cache/tmp/oh45-vm.sh "cd apps/web && npx vitest run 2>&1 | tail -15"` (aucun `FAIL ` ; à garder verts :
`rb-css.test.ts`, `vocabulaire.test.ts`, `zone-s6-banc.test.ts`, `class-tools.test.ts`), le typage (GC3), et le build
`~/.cache/tmp/oh45-vm.sh "cd apps/web && npx vite build 2>&1 | tail -6"` (ligne `built in`, aucun `error`).

**Contraintes (recopiées de Global Constraints) :**
- GC1 — Une tâche à la fois : un seul sous-agent, copie d'édition `/Users/jeromedenis/.cache/tmp/oh45-mac` ; rien ne compile ni ne teste sur le Mac.
- GC2 — Tests et build sur la VM seulement, par `~/.cache/tmp/oh45-vm.sh "<commande>"` ; module Wasm déjà là, aucun rebuild Rust.
- GC3 — Commandes bornées ; échec : `FAIL `, `error TS`, code non nul.
- GC4 — Commit sur la VM par la tâche, fichiers un par un, message en anglais, `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; jamais `git add -A`, `.`, `commit -a` ; aucun push.
- GC5 — TDD : rouge montré, puis vert ; aucun test désactivé ni sauté.
- GC6 — Aucun mot de `apps/web/vocabulaire-interdit.json` à l'écran ; rien ajouté à `vocabulaire-dette.json`.
- GC7 — Styles : cibles de 48 px par `--rb-btn-m` (jamais le littéral `48px`) ; `-webkit-touch-callout: none` sur les instruments (appui long sans menu natif).
- GC8 — Couleurs de la charte seules (`--rf-*`), Inter, chiffres tabulaires.
- GC9 — Aucun plafond Wasm touché ; aucune dépendance nouvelle ; aucun profil livré changé.
- GC10 — Rapport : sorties rouge et verte, typage, build, hash du commit, lignes `Réutilisation :`.

**Interdits :** aucun instrument dans la fenêtre d'annotation du bureau (montage sous `!annotating()`) ; ne pas
toucher `ink-trail.ts`, `trail-style.ts`, `main.ts` ; aucun écouteur clavier ajouté hors d'`onShortcut`.

**Terminé quand :** les tests listés et la suite entière passent, le typage et le build sont propres, commit fait.

**Étapes :**

- [ ] **Étape 1 : tests rouges de l'hôte** — `apps/web/src/app/instrument-host.test.ts` :

```ts
import { describe, expect, it, vi } from "vitest";
import type { SideStep } from "../engine/engine";
import type { ToolContext } from "../engine/tools/tool";
import { DEFAULT_PREFS } from "../instruments/model";
import { createInstrumentHost, POSE_OFFSET_PX, type InstrumentBoard } from "./instrument-host";

const board = (): InstrumentBoard & { steps: SideStep[] } => {
  const steps: SideStep[] = [];
  return {
    steps,
    engine: { camera: () => ({ zoom: 2, tx: 100, ty: 50 }), state: () => ({ page: "p1" }) as never, pushSideStep: (s) => void steps.push(s) },
    doc: { page: () => null } as unknown as ToolContext["doc"],
    stage: { clientWidth: 1000, clientHeight: 600 },
  };
};
describe("hôte des instruments (OH45, #27)", () => {
  it("OH45 : un magasin par session ; deux sessions, deux magasins", () => {
    const host = createInstrumentHost({ prefs: () => DEFAULT_PREFS, savePrefs: () => undefined });
    const a = board();
    const b = board();
    expect(host.storeOf(a)).toBe(host.storeOf(a));
    expect(host.storeOf(a)).not.toBe(host.storeOf(b));
  });
  it("OH45 (#27) : pose au centre de la vue, 24 px de plus par instrument déjà posé, une étape chacun", () => {
    const host = createInstrumentHost({ prefs: () => DEFAULT_PREFS, savePrefs: () => undefined });
    const b = board();
    host.pose(b, "ruler");
    host.pose(b, "compass");
    const [r, c] = host.storeOf(b).onPage("p1");
    expect([r!.x, r!.y]).toEqual([(500 - 100) / 2, (300 - 50) / 2]);
    expect([c!.x, c!.y]).toEqual([(500 + POSE_OFFSET_PX - 100) / 2, (300 + POSE_OFFSET_PX - 50) / 2]);
    expect(b.steps).toHaveLength(2);
    expect(host.storeOf(b).chosen()).toBe(c!.id);
  });
  it("OH45 (DA-6) : réglages du poste lus à la création du magasin, gardés à chaque changement", () => {
    const savePrefs = vi.fn();
    const host = createInstrumentHost({ prefs: () => ({ ...DEFAULT_PREFS, square: "30-60" }), savePrefs });
    const b = board();
    host.pose(b, "set-square");
    expect(host.storeOf(b).onPage("p1")[0]!.square).toBe("30-60");
    host.storeOf(b).setPrefs({ snap: false });
    expect(savePrefs).toHaveBeenCalledWith(expect.objectContaining({ snap: false, square: "30-60" }));
  });
});
```

  Dans `apps/web/src/app/board-session.test.ts`, après le test `traînée : style courant` :

```ts
  it("OH45 (#11) : traînée : un trait guidé n'a pas le rôle « ink » ; un trait libre le garde", async () => {
    const trail = await import("../engine/render/trail-style");
    const spy = vi.spyOn(trail, "trailStyleFor");
    const s = await createBoardSession(fakeCore.blank(), { ...shared });
    const roleOf = spy.mock.calls[0]![0];
    s.engine.setTool("pen");
    s.engine.setStrokeGuide(() => ({ project: (p) => p }));
    s.engine.sink.begin(7, "pen", [{ x: 10, y: 10, pressure: 0.5, tiltX: 0, tiltY: 0, t: 0 }], "touch");
    expect(s.engine.guided(7)).toBe(true);
    expect(roleOf(7)).toBeNull();
    s.engine.sink.close(7, "abort");
    spy.mockRestore();
    s.dispose();
  });
```

- [ ] **Étape 2 : les voir rouges** — commande de la section : attendu `FAIL ` (`Failed to resolve import "./instrument-host"` ;
  `roleOf(7)` rend la valeur du routeur, pas null).

- [ ] **Étape 3 : écrire `apps/web/src/app/instrument-host.ts`** :

```ts
// OH45 (#27, DA-6) : un magasin d'instruments par session de tableau (un onglet) ; un instrument se pose au centre de la
// vue, décalé de 24 px d'écran par instrument déjà posé sur la page ; les réglages viennent du poste et y retournent.
import { screenToWorld } from "../engine/camera";
import type { Engine } from "../engine/engine";
import type { ToolContext } from "../engine/tools/tool";
import type { InstrumentKind, InstrumentPrefs } from "../instruments/model";
import { createInstrumentStore, type InstrumentStore } from "../instruments/store";
import { scaleOf } from "../instruments/units";

export const POSE_OFFSET_PX = 24;
export interface InstrumentBoard {
  readonly engine: Pick<Engine, "camera" | "state" | "pushSideStep">;
  readonly doc: ToolContext["doc"];
  readonly stage: { readonly clientWidth: number; readonly clientHeight: number };
}
export interface InstrumentHost {
  storeOf(b: InstrumentBoard): InstrumentStore;
  pose(b: InstrumentBoard, kind: InstrumentKind): void;
}

export function createInstrumentHost(deps: { prefs(): InstrumentPrefs; savePrefs(p: InstrumentPrefs): void }): InstrumentHost {
  const stores = new WeakMap<InstrumentBoard, InstrumentStore>();
  const storeOf = (b: InstrumentBoard): InstrumentStore => {
    let s = stores.get(b);
    if (s === undefined) {
      s = createInstrumentStore({ engine: b.engine, prefs: deps.prefs(), savePrefs: (p) => deps.savePrefs(p) });
      stores.set(b, s);
    }
    return s;
  };
  return {
    storeOf,
    pose(b, kind) {
      const s = storeOf(b);
      const page = b.engine.state().page;
      const off = POSE_OFFSET_PX * s.onPage(page).length;
      const [x, y] = screenToWorld(b.engine.camera(), b.stage.clientWidth / 2 + off, b.stage.clientHeight / 2 + off);
      s.pose(kind, page, [x, y], scaleOf(b.doc.page(page), s.prefs().unit));
    },
  };
}
```

- [ ] **Étape 4 : traînée** — dans `apps/web/src/app/board-session.ts`, remplacer `router.roleOf,` (premier argument de
  `trailStyleFor`, `:490`) par :

```ts
      // OH45 (#11) : un trait guidé par un instrument ne laisse aucune traînée déléguée (ses points sont projetés).
      (pointerId) => (engine.guided(pointerId) ? null : router.roleOf(pointerId)),
```

- [ ] **Étape 5 : App** — dans `apps/web/src/ui/App.tsx` :
  imports : `import { InstrumentBar } from "./InstrumentBar";`, `import { InstrumentLayer } from "./InstrumentLayer";`,
  `import { createInstrumentHost } from "../app/instrument-host";`, `instrumentKey` ajouté à l'import existant de
  `../engine/input/keys` (celui qui donne `appShortcut` et `gridKey`), `type ClassTab` importé de `../class-tools`.
  Juste après `const optionSettings = props.device ?? createDeviceSettings(null);` (`:268`) :

```ts
  // OH45 (DA-6) : instruments d'un onglet, réglages sur le poste ; dernier onglet de la boîte pendant la séance (#25).
  const instruments = createInstrumentHost({ prefs: () => optionSettings.instruments(), savePrefs: (p) => void optionSettings.setInstruments(p) });
  const [classTab, setClassTab] = createSignal<ClassTab>("classe");
```

  dans les cibles de l'hôte, après `ephemeralPen: () => { … },` :

```ts
      instrument: (kind) => {
        if (!annotating()) leaveEditor(() => instruments.pose(ws.active().board, kind));
      },
```

  dans `onShortcut`, juste avant `const action = annotating() ? null : appShortcut(key);` :

```ts
      // OH45 (#29) : J, Q, U, C posent un instrument (lettres seules, hors champ, hors annotation).
      const inst = annotating() ? null : instrumentKey(key);
      if (inst !== null) {
        e.preventDefault();
        if (!e.repeat) host.runAction(inst);
        return;
      }
```

  juste après la balise `<ObjectBar … />` (`:822-829`) :

```tsx
          {/* OH45 (DA-1) : couche des instruments et barre de l'instrument choisi, dans .rb-stages, au-dessus de #stage ; aucune en annotation. */}
          <Show when={!annotating()}>
            <InstrumentLayer
              engine={() => board().engine}
              doc={() => board().doc}
              stage={() => board().stage}
              mount={props.stages}
              store={() => instruments.storeOf(board())}
              penInContact={() => board().sampler.penInContact()}
              notify={(text) => showToast({ text })}
            />
            <InstrumentBar
              engine={() => board().engine}
              doc={() => board().doc}
              store={() => instruments.storeOf(board())}
              stage={() => board().stage}
              mount={props.stages}
              obstacles={() => [...islands(), ...popoverRects()]}
              notify={(text) => showToast({ text })}
            />
          </Show>
```

  et sur `<ClassToolsSheet` (`:837`), ajouter `initialTab={classTab()}` et `onTab={setClassTab}`.

- [ ] **Étape 6 : styles** — dans `apps/web/src/ui/rb.css`, après le bloc des onglets de T12 :

```css
/* OH45 (#32) : instruments, au-dessus de #stage et sous les îlots (z-index 2) et la barre d'objet (3). Corps blanc à 85 %,
   filet gris 300 ; graduations et chiffres navy 500 (Inter 12, chiffres tabulaires) ; choisi : contour violet 600 de 1,5 px ;
   bord guidé violet 600 ; poignées blanches cerclées de violet 600 ; bulle Inter 13. */
.rb-instruments { z-index: 1; }
.rb-instruments svg { display: block; overflow: visible; }
.rb-instruments [data-instrument] { outline: none; -webkit-touch-callout: none; -webkit-user-select: none; user-select: none; }
.rb-instruments [data-instrument]:focus-visible .rb-instrument-outline { stroke-width: 3px; }
.rb-instrument-body { fill: rgb(255 255 255 / 0.85); stroke: var(--rf-gray-300); stroke-width: 1px; }
.rb-instrument-tick, .rb-instrument-mark { fill: none; stroke: var(--rf-navy-500); stroke-width: 1px; }
.rb-instrument-label { fill: var(--rf-navy-500); font-family: Inter, sans-serif; font-size: 12px; font-variant-numeric: tabular-nums; text-anchor: middle; dominant-baseline: middle; }
.rb-instrument-handle { fill: var(--rf-white); stroke: var(--rf-violet-600); stroke-width: 1.5px; }
.rb-instrument-outline { fill: none; stroke: var(--rf-violet-600); stroke-width: 1.5px; }
.rb-instrument-edge-guided { fill: none; stroke: var(--rf-violet-600); stroke-width: 2px; }
.rb-instrument-bubble { fill: var(--rf-navy-500); font-family: Inter, sans-serif; font-size: 13px; font-variant-numeric: tabular-nums; paint-order: stroke; stroke: var(--rf-white); stroke-width: 4px; stroke-linejoin: round; }
.rb-instrument-preview { stroke-linecap: round; stroke-linejoin: round; opacity: 0.6; }
.rb-instrument-bar { position: absolute; z-index: 3; display: none; align-items: center; gap: 8px; }
.rb-instrument-bar[data-shown="1"] { display: flex; }
.rb-help-touch { color: var(--rf-text-muted-aa); }
```

- [ ] **Étape 7 : les voir verts** — commande de la section, la suite entière, le typage, puis le build.

- [ ] **Étape 8 : commit** —
  `~/.cache/tmp/oh45-vm.sh "git add apps/web/src/app/instrument-host.ts apps/web/src/app/instrument-host.test.ts apps/web/src/ui/App.tsx apps/web/src/app/board-session.ts apps/web/src/app/board-session.test.ts apps/web/src/ui/rb.css && git commit -m 'feat(instruments): mount the instrument layer and bar in the app' -m 'Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>'"`.

<a id="tache-t14"></a>
### Tâche T14 — Essai navigateur S1 à S5 et captures 2x

**Objectif :** un essai `scripts/essais/instruments-navigateur.mjs`, sur le modèle des `scripts/essais/*-navigateur.mjs`
(Chromium sans fenêtre, `deviceScaleFactor` 2, toucher par `Input.dispatchTouchEvent`, deux contacts pour la rotation,
puis tout au clavier), qui joue S1 à S5 et produit des captures 2x au bureau (1 280 × 800) et sur iPad (820 × 1 180)
dans `docs/design/captures/instruments/` ; branché dans `verifier.sh --e2e` comme les autres. Les lectures
(`lu — …`, `ok — …`) priment sur les images. Cadrage § 6 (S1 à S5), #31, #32 (netteté § 10, porte visuelle).

**Découverte par `verifier.sh --e2e` (vérifiée) :** aucune découverte automatique. Le bloc `if [ "$E2E" = 1 ]` de
`scripts/verifier.sh` (`:120-200`) lance chaque essai par une ligne `node scripts/essais/<nom>.mjs`, sans option de
capture (« un verifier.sh --e2e ne réécrit jamais une capture commitée », `:125`) ; le dernier est
`node scripts/essais/oh12-outils-classe-navigateur.mjs`. `scripts/tests/verifier-e2e.test.sh` (joué par `verifier.sh`,
`:44`) vérifie par `grep -q` que chaque essai y figure. On branche donc l'essai par une ligne après celle d'OH12, et une
ligne de garde dans `verifier-e2e.test.sh`. Écart au cadrage : le nom est `instruments-navigateur.mjs` (consigne de
l'orchestrateur) et non `oh45-instruments-navigateur.mjs`.

**Fichiers :**
- Créer : `scripts/essais/instruments-navigateur.mjs`
- Modifier : `scripts/verifier.sh` (après la ligne `node scripts/essais/oh12-outils-classe-navigateur.mjs`)
- Modifier : `scripts/tests/verifier-e2e.test.sh` (une ligne de garde, à la suite des autres)
- Créer (produits de l'essai, sur la VM) : `docs/design/captures/instruments/*.png`

**Interfaces :**
- Consomme (T10, T11, T12, T13) : DOM `[data-item="class-tools"]` (bouton de la boîte, `item()` de `commun.mjs`),
  `[data-class-tools]`, `[data-class-tab="maths|classe"]`, `[data-class-tool="<id>"]`, `[data-instrument][data-kind]`
  (`aria-label` « Règle, 30° »), `.rb-instrument-body` (chemin `M x y L …` : sommets de l'instrument en px de la scène ;
  règle : zéro, bout du bord gradué, coin lisse, coin du zéro côté lisse ; équerre : angle droit, sommet du côté a,
  sommet du côté b), `.rb-instrument-handle` (règle : poignée ; rapporteur : pastille ; compas : pointe, charnière,
  tête, crayon dans cet ordre), `.rb-instrument-mark` (rapporteur : premier point = centre), `.rb-instrument-label`,
  `[data-instrument-bubble]`, `[data-instrument-bar]` (`button[aria-label="…"]`), `[data-present-bar]`, l'Aide
  `[aria-label="Aide — raccourcis"]` et `[data-group="Instruments"]` ; `#stage[data-elements]` (nombre d'éléments).
- Réutilise : `scripts/essais/gestes.mjs:13`, `:36`, `:46`, `:76`, `:85`, `:125` — `newPage(browser, base, { scale, size })`, `waitAttr`, `tapAt`, `press`, `saved(page, tmp, name)` (et `touchDragWithLateFinger`, `:142`, comme modèle des deux contacts).
- Réutilise : `scripts/essais/commun.mjs:13`, `:14`, `:26`, `:28`, `:41`, `:70`, `:112`, `:133`, `:168`, `:334` — `ROOT`, `DIST`, `Echec`, `loadPlaywright`, `serve`, `frames`, `item`, `clickItem`, `stageBox`, `gridFine`.
- Réutilise : `scripts/essais/nettete.mjs:6`, `:63` — `pixelsOf(page, clip)`, `fringes(px, bg, ink, tol)` (netteté § 10 des graduations).
- Réutilise : pose de la grille de `scripts/essais/c9-grille-navigateur.mjs:39-42`, `:72`, `:107-108` (panneau `#grille`, `[data-grille="kind"] [data-choice]`, `snap`, `apply`) ; pipette de `scripts/essais/personnalisation-2-retours-navigateur.mjs:163`, `:404` (`[data-more-colors="strokeColor"]`, `[data-color-picker] [data-color-pipette]`) ; éditeur de profil : la suite de gestes de `scripts/essais/c1-profils-navigateur.mjs` qui ajoute une action à une barre (même sélecteurs).
- Produit : sortie `instruments-navigateur : OK` (code 0) ou `instruments-navigateur : ÉCHEC` (code 1), 2 si Playwright manque ; captures nommées ci-dessous.

**Test et commande bornée :**
1. Garde (rouge puis vert) : `~/.cache/tmp/oh45-vm.sh "bash scripts/tests/verifier-e2e.test.sh; echo code=\$?"` — rouge :
   `ECHEC : instruments-navigateur absent de verifier.sh`, `code=1` ; vert : aucune ligne `ECHEC`, `code=0`.
2. Essai avec captures : `~/.cache/tmp/oh45-vm.sh "cd apps/web && npx vite build 2>&1 | tail -3; cd ../.. && test -f apps/cli/dist/roomboard.mjs || pnpm --filter @roomboard/cli build 2>&1 | tail -3; node scripts/essais/instruments-navigateur.mjs --captures docs/design/captures/instruments 2>&1 | tail -90"` —
   preuve : dernière ligne `instruments-navigateur : OK`, au moins 60 lignes `ok — `, aucune ligne `échec — `, les
   lignes `lu — ` citées au rapport, `ls docs/design/captures/instruments | wc -l` ≥ 12.
3. Essai comme `verifier.sh --e2e` le lance (sans capture) : `~/.cache/tmp/oh45-vm.sh "node scripts/essais/instruments-navigateur.mjs 2>&1 | tail -5"` → `instruments-navigateur : OK`.
   Essais à garder verts (zone touchée) : `~/.cache/tmp/oh45-vm.sh "node scripts/essais/oh12-outils-classe-navigateur.mjs 2>&1 | tail -3"` → `oh12-outils-classe : OK` (S1 « trois vignettes »).

**Preuve visuelle :** lectures d'abord (dans la sortie) : `lu — règle (px)=…`, `lu — écarts du trait au bord (px)=…`
(cinq valeurs, toutes |x| ≤ 1), `lu — planche bureau=…`, `lu — planche ipad=…`, `lu — graduations franges 0°/100 %=…`,
`lu — wasm …=…`. Puis captures à décrire au rapport, une phrase chacune : `boite-maths-bureau`, `boite-maths-ipad`,
`regle-posee`, `regle-30`, `regle-20cm`, `trait-guide`, `equerre-deux-doigts`, `equerre-trait`, `grille-aimant`,
`rapporteur-secteur`, `compas-cercle`, `clavier-regle`, `presentation-instrument`, `aide-instruments`,
`nette-0-zoom100`, `nette-90-zoom200`.

**Contraintes (recopiées de Global Constraints) :**
- GC1 — Une tâche à la fois : un seul sous-agent, copie d'édition `/Users/jeromedenis/.cache/tmp/oh45-mac` ; rien ne compile ni ne teste sur le Mac.
- GC2 — Build, essai et captures sur la VM seulement, par `~/.cache/tmp/oh45-vm.sh "<commande>"` ; aucun rebuild Rust (le module Wasm existe).
- GC3 — Commandes bornées (`| tail -90`, `| tail -5`) ; échec : `échec — `, `ÉCHEC`, code non nul.
- GC4 — Commit sur la VM par la tâche (les captures n'existent que sur la VM), fichiers nommés, message en anglais, `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; jamais `git add -A`, `.`, `commit -a` ; aucun push.
- GC5 — Aucun délai ni seuil relevé dans les essais existants ; aucun essai existant désactivé.
- GC6 — L'essai vérifie qu'aucun mot de `apps/web/vocabulaire-interdit.json` n'est à l'écran.
- GC7 — Au doigt d'abord (CDP touch, deux contacts), puis tout au clavier ; aucun glisser HTML5.
- GC9 — L'essai lit les tailles des modules Wasm (`lu — wasm …`) : identiques à la référence (module principal 1 465 002 o, module formats 2 809 539 o, fichier d'état).
- GC10 — Rapport : sorties des trois commandes, lignes `lu — `, description des captures, hash du commit, lignes `Réutilisation :`.
- GC11 — `verifier.sh --e2e` entier, la relecture et la livraison restent à l'orchestrateur.

**Interdits :** ne pas modifier `gestes.mjs`, `commun.mjs`, `nettete.mjs` (l'essai `og339` modifie `gestes.mjs` sans le
valider : on l'importe tel quel) ; ne pas réécrire une capture d'un autre chantier ; aucune option `--captures` dans la
ligne de `verifier.sh`.

**Terminé quand :** la garde est verte, l'essai rend `instruments-navigateur : OK` avec et sans captures, OH12 reste
OK, les captures sont commitées.

**Étapes :**

- [ ] **Étape 1 : garde rouge** — dans `scripts/tests/verifier-e2e.test.sh`, à la suite des lignes `grep -q … || ko …` :

```bash
# OH45 (instruments) : ligne à part, comme OH12.
grep -q "scripts/essais/instruments-navigateur.mjs" scripts/verifier.sh || ko "instruments-navigateur absent de verifier.sh"
```

  Lancer la commande 1 : attendu `ECHEC : instruments-navigateur absent de verifier.sh`, `code=1`.

- [ ] **Étape 2 : brancher l'essai** — dans `scripts/verifier.sh`, juste après `  node scripts/essais/oh12-outils-classe-navigateur.mjs` :

```bash
  node scripts/essais/instruments-navigateur.mjs
```

  Relancer la commande 1 : aucune ligne `ECHEC`, `code=0`.

- [ ] **Étape 3 : écrire `scripts/essais/instruments-navigateur.mjs`** :

```js
#!/usr/bin/env node
// OH45 : instruments (cadrage docs/plans/oh45-instruments-cadrage.md, § 6, S1 à S5). Application construite servie en
// local, Chromium sans tête, `deviceScaleFactor` 2 ; au doigt (CDP touch, deux contacts pour la rotation) d'abord, au
// clavier ensuite. Géométrie lue dans le DOM de la couche (`.rb-instrument-body`, px de la scène) ; trait guidé lu dans
// les pixels, la couche des instruments masquée le temps d'une capture. `--captures <dossier>` : captures 2x au bureau
// (1 280 × 800) et sur iPad (820 × 1 180). Code de sortie : 0 réussi, 1 échec, 2 outil absent.
// Usage : node scripts/essais/instruments-navigateur.mjs [--dist <build>] [--captures <dossier>]
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DIST, Echec, ROOT, clickItem, frames, gridFine, item, loadPlaywright, serve, stageBox } from "./commun.mjs";
import { newPage, press, saved, tapAt, waitAttr } from "./gestes.mjs";
import { fringes, pixelsOf } from "./nettete.mjs";

const argv = process.argv.slice(2);
const flag = (name) => { const i = argv.indexOf(name); return i < 0 ? undefined : argv[i + 1]; };
const dist = flag("--dist");
const captures = flag("--captures");
const pw = await loadPlaywright();
if (!pw) { console.error("Playwright absent (cache npx)"); process.exit(2); }
if (captures) mkdirSync(captures, { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), "oh45-"));
const server = await serve(dist ? { dist } : {});
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await pw.chromium.launch({ args: ["--no-sandbox", "--disable-lcd-text", "--force-color-profile=srgb"] });
const DESK = { width: 1280, height: 800 };
const IPAD = { width: 820, height: 1180 };
const FORBIDDEN = JSON.parse(readFileSync(join(ROOT, "apps", "web", "vocabulaire-interdit.json"), "utf8")).map((w) => new RegExp(`(^|[^\\p{L}])(${w.forme})($|[^\\p{L}])`, "iu"));
let failed = false;
const check = (cond, msg) => { if (!cond) throw new Echec(`échec — ${msg}`); console.log(`ok — ${msg}`); };
const lire = (label, v) => console.log(`lu — ${label}=${v}`);
const shot = async (page, name) => {
  if (!captures) return;
  const path = join(captures, `${name}.png`);
  await page.screenshot({ path, animations: "disabled", caret: "hide" });
  console.log(`capture : ${path}`);
};
const sleep = (page, ms) => page.waitForTimeout(ms);
const near = (a, b, tol) => Math.abs(a - b) <= tol;
const dist2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const add = (a, v, s = 1) => [a[0] + v[0] * s, a[1] + v[1] * s];
const unit = (a, b) => { const l = dist2(a, b); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
/** Rotation à l'écran autour de `c`, sens des maths (inverse des aiguilles), `deg` degrés. */
const turn = (p, c, deg) => {
  const t = (deg * Math.PI) / 180;
  const dx = p[0] - c[0];
  const dy = p[1] - c[1];
  return [c[0] + dx * Math.cos(t) + dy * Math.sin(t), c[1] - dx * Math.sin(t) + dy * Math.cos(t)];
};
/** Normale unitaire du segment a→b qui s'éloigne de `o`. */
const outward = (a, b, o) => {
  const u = unit(a, b);
  const n = [-u[1], u[0]];
  const m = lerp(a, b, 0.5);
  return (m[0] - o[0]) * n[0] + (m[1] - o[1]) * n[1] >= 0 ? n : [-n[0], -n[1]];
};
const line = (a, b, n = 12) => Array.from({ length: n + 1 }, (_, k) => lerp(a, b, k / n));
const tp = ([x, y], id = 1) => ({ x: Math.round(x), y: Math.round(y), id });

/** Un contact (px de la page) le long de `pts` ; `hold` : rend la main avant le relâché, l'appelant appelle `end()`. */
async function touchPath(page, cdp, pts, { hold = false } = {}) {
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [tp(pts[0])] });
  for (const p of pts.slice(1)) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [tp(p)] });
  const end = async () => {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await sleep(page, 400); // un tap qui suit tout de suite un contact du protocole est perdu
    await frames(page);
  };
  if (hold) { await frames(page); return end; }
  await end();
  return end;
}
/** Deux contacts posés sur le même instrument, de (a0, b0) à (a1, b1). */
async function twoFingers(page, cdp, a0, b0, a1, b1, steps = 12) {
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [tp(a0, 1)] });
  await sleep(page, 60);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [tp(a0, 1), tp(b0, 2)] });
  for (let k = 1; k <= steps; k++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [tp(lerp(a0, a1, k / steps), 1), tp(lerp(b0, b1, k / steps), 2)] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await sleep(page, 400);
  await frames(page);
}
/** Un doigt tient (`holdAt`, sur l'instrument), un second trace sur la page de `from` à `to`. */
async function holdAndDraw(page, cdp, holdAt, from, to, steps = 12) {
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [tp(holdAt, 1)] });
  await sleep(page, 200);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [tp(holdAt, 1), tp(from, 2)] });
  for (let k = 1; k <= steps; k++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [tp(holdAt, 1), tp(lerp(from, to, k / steps), 2)] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await sleep(page, 400);
  await frames(page);
}
const tap = async (page, sel) => {
  const b = await page.locator(sel).first().boundingBox();
  if (!b) throw new Echec(`${sel} absent`);
  await tapAt(page, b.x + b.width / 2, b.y + b.height / 2);
};
const centerOf = async (page, sel) => { const b = await page.locator(sel).first().boundingBox(); if (!b) throw new Echec(`${sel} absent`); return [b.x + b.width / 2, b.y + b.height / 2]; };
const ofKind = (kind) => `[data-instrument][data-kind="${kind}"]`;
const labelOf = (page, kind) => page.getAttribute(ofKind(kind), "aria-label");
const bubble = (page) => page.textContent("[data-instrument-bubble]");
const barButton = (label) => `[data-instrument-bar] button[aria-label="${label}"]`;
const count = (page) => page.locator("[data-instrument]").count();
const elements = async (page) => Number(await page.getAttribute("#stage", "data-elements"));
/** Points (px de la page) d'un chemin `M x y L x y …` d'une partie de l'instrument. */
async function pathOf(page, kind, cls, nth = 0) {
  const d = await page.locator(`${ofKind(kind)} .rb-instrument-${cls}`).nth(nth).getAttribute("d");
  if (d === null) throw new Echec(`${kind} .rb-instrument-${cls} absent`);
  const b = await stageBox(page, 0);
  const nums = d.match(/-?\d+(\.\d+)?/g).map(Number);
  const pts = [];
  for (let k = 0; k + 1 < nums.length; k += 2) pts.push([b.x + nums[k], b.y + nums[k + 1]]);
  return pts;
}
const bodyOf = (page, kind) => pathOf(page, kind, "body");
const discCenter = async (page, kind, nth) => { const p = await pathOf(page, kind, "handle", nth); const xs = p.map((q) => q[0]); const ys = p.map((q) => q[1]); return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2]; };
/** Écart moyen (px, le long de `normal`) de l'encre au segment a→b, aux fractions `ts` ; null : aucune encre. La couche
 *  des instruments est masquée le temps de la capture (aucune étape d'annulation). */
async function inkOffsets(page, a, b, normal, ts) {
  const style = await page.addStyleTag({ content: ".rb-instruments { visibility: hidden !important; }" });
  await frames(page);
  const xs = [a[0], b[0]];
  const ys = [a[1], b[1]];
  const clip = { x: Math.floor(Math.min(...xs) - 40), y: Math.floor(Math.min(...ys) - 40), width: Math.ceil(Math.abs(b[0] - a[0]) + 80), height: Math.ceil(Math.abs(b[1] - a[1]) + 80) };
  const png = await page.screenshot({ clip, animations: "disabled", caret: "hide" });
  await style.evaluate((n) => n.remove());
  await frames(page);
  const probes = ts.flatMap((t) => { const p = lerp(a, b, t); const out = []; for (let o = -20; o <= 30; o += 0.5) out.push([t, o, p[0] + normal[0] * o - clip.x, p[1] + normal[1] * o - clip.y]); return out; });
  const dark = await page.evaluate(async ({ b64, w, probes }) => {
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const bmp = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
    const c = document.createElement("canvas");
    c.width = bmp.width;
    c.height = bmp.height;
    const g = c.getContext("2d");
    g.drawImage(bmp, 0, 0);
    const s = bmp.width / w;
    const data = g.getImageData(0, 0, bmp.width, bmp.height).data;
    return probes.map(([, , x, y]) => { const X = Math.round(x * s); const Y = Math.round(y * s); if (X < 0 || Y < 0 || X >= bmp.width || Y >= bmp.height) return false; const k = 4 * (Y * bmp.width + X); return data[k] + data[k + 1] + data[k + 2] < 300; });
  }, { b64: png.toString("base64"), w: clip.width, probes });
  return ts.map((t) => { const hits = probes.filter((p, k) => p[0] === t && dark[k]).map((p) => p[1]); return hits.length === 0 ? null : hits.reduce((x, y) => x + y, 0) / hits.length; });
}
async function openBox(page, tab) {
  await tap(page, item("class-tools"));
  await page.waitForSelector("[data-class-tools]");
  if (tab) { await tap(page, `[data-class-tab="${tab}"]`); await frames(page); }
}
async function poseByBox(page, kind) {
  await openBox(page, "maths");
  await tap(page, `[data-class-tool="${kind}"]`);
  await page.waitForSelector(ofKind(kind));
  await frames(page);
}
/** Grille « Carreaux » ou « Seyès » aimantée, par le panneau (patron de c9-grille-navigateur.mjs). */
async function setGrid(page, kind) {
  await clickItem(page, "grid");
  await page.waitForSelector("#grille", { state: "visible", timeout: 15000 });
  await gridFine(page);
  await page.click(`#grille [data-grille="kind"] [data-choice="${kind}"]`);
  if ((await page.getAttribute('#grille [data-grille="snap"]', "aria-checked")) !== "true") await page.click('#grille [data-grille="snap"]');
  await page.click('#grille [data-grille="apply"]');
  await frames(page);
}
const keys = async (page, ...list) => { for (const k of list) { await page.keyboard.press(k); await frames(page); } };

async function scenario(name, run, size = DESK) {
  const s = await newPage(browser, base, { scale: 2, size });
  try {
    await run(s);
    check(s.errors.length === 0, `${name} : aucune erreur dans la page${s.errors.length ? ` (${s.errors.join(" | ")})` : ""}`);
  } finally {
    await s.ctx.close();
  }
}

try {
  for (const [size, tag] of [[DESK, "bureau"], [IPAD, "ipad"]]) {
    await scenario(`S1 boîte (${tag})`, async ({ page }) => {
      await openBox(page, "maths");
      const tiles = await page.$$eval("[data-class-tool]", (els) => els.map((e) => [e.getAttribute("data-class-tool"), e.querySelector(".rb-class-tool-label")?.textContent, Math.round(e.getBoundingClientRect().width)]));
      check(JSON.stringify(tiles.map((t) => t[1])) === JSON.stringify(["Règle", "Équerre", "Rapporteur", "Compas"]), `S1 (${tag}) : onglet Maths : Règle, Équerre, Rapporteur, Compas`);
      check(tiles.every((t) => t[2] === 120), `S1 (${tag}) : vignettes de 120 px`);
      const b = await page.locator("[data-class-tools]").boundingBox();
      lire(`planche ${tag}`, `${Math.round(b.x)},${Math.round(b.y)} ${Math.round(b.width)}×${Math.round(b.height)}`);
      check(b.x >= 0 && b.y >= 0 && b.x + b.width <= size.width && b.y + b.height <= size.height, `S1 (${tag}) : la planche entière reste dans la fenêtre`);
      await shot(page, `boite-maths-${tag}`);
    }, size);
  }

  await scenario("S1", async ({ page, cdp }) => {
    await poseByBox(page, "ruler");
    check((await page.locator("[data-class-tools]").count()) === 0, "S1 : toucher « Règle » ferme la boîte");
    check((await labelOf(page, "ruler")) === "Règle, 0°", "S1 : une règle posée au centre, à 0°");
    check((await page.getAttribute("[data-instrument-bar]", "data-shown")) === "1", "S1 : elle est choisie, sa barre apparaît");
    const nums = await page.locator(`${ofKind("ruler")} .rb-instrument-label`).allTextContents();
    check(nums[0] === "0" && nums.at(-1) === "15", "S1 : graduée en cm, de 0 à 15");
    await shot(page, "regle-posee");
    const [p0, p1, p2, p3] = await bodyOf(page, "ruler");
    const L = dist2(p0, p1);
    const T = dist2(p0, p3);
    lire("règle (px)", `${L.toFixed(1)} × ${T.toFixed(1)}`);
    const c = lerp(p0, p2, 0.5);
    await touchPath(page, cdp, line(c, add(c, [120, 80])));
    const [q0] = await bodyOf(page, "ruler");
    check(near(q0[0] - p0[0], 120, 1.5) && near(q0[1] - p0[1], 80, 1.5), "S1 : glissée par son corps, elle suit le doigt");
    const H = await discCenter(page, "ruler", 0);
    const end = await touchPath(page, cdp, Array.from({ length: 13 }, (_, k) => turn(H, q0, (32 * k) / 12)), { hold: true });
    check((await bubble(page)) === "30°", "S1 : tournée par sa poignée, la bulle dit « 30° » en direct");
    await end();
    check((await labelOf(page, "ruler")) === "Règle, 30°", "S1 : l'angle s'arrête net à 30° (doigt à 32°)");
    await shot(page, "regle-30");
    const [r0, r1, , r3] = await bodyOf(page, "ruler");
    const u = unit(r0, r1);
    const v = unit(r0, r3);
    const endB = add(add(r0, u, L - 12), v, T / 2);
    const end2 = await touchPath(page, cdp, line(endB, add(endB, u, (5 * L) / 15)), { hold: true });
    check((await bubble(page)) === "20 cm", "S1 : bout droit tiré : « 20 cm »");
    await end2();
    await shot(page, "regle-20cm");
    await keys(page, "p");
    const [s0, s1] = await bodyOf(page, "ruler");
    const L2 = dist2(s0, s1);
    await touchPath(page, cdp, Array.from({ length: 25 }, (_, k) => add(add(s0, u, L2 * (0.3 + 0.016 * k)), v, 10 + 6 * Math.sin(k))));
    const offs = await inkOffsets(page, s0, s1, v, [0.4, 0.45, 0.5, 0.55, 0.6]);
    lire("écarts du trait au bord (px)", offs.map((o) => (o === null ? "—" : o.toFixed(2))).join(" "));
    check(offs.every((o) => o !== null && Math.abs(o) <= 1), "S1 : trait parti à 10 px du bord gradué et ondulé : enregistré droit, à moins d'1 px du bord");
    await shot(page, "trait-guide");
    const inkAt = async () => (await inkOffsets(page, s0, s1, v, [0.5]))[0] !== null;
    await keys(page, "ControlOrMeta+z");
    check(!(await inkAt()) && (await labelOf(page, "ruler")) === "Règle, 30°", "S1 : Ctrl+Z 1 : le trait disparaît");
    await keys(page, "ControlOrMeta+z");
    let [z0, z1] = await bodyOf(page, "ruler");
    check(near(dist2(z0, z1), L, 1.5), "S1 : Ctrl+Z 2 : l'allongement disparaît");
    await keys(page, "ControlOrMeta+z");
    check((await labelOf(page, "ruler")) === "Règle, 0°", "S1 : Ctrl+Z 3 : la rotation disparaît");
    await keys(page, "ControlOrMeta+z");
    [z0] = await bodyOf(page, "ruler");
    check(near(z0[0], p0[0], 1.5) && near(z0[1], p0[1], 1.5), "S1 : Ctrl+Z 4 : le déplacement disparaît");
    await keys(page, "ControlOrMeta+z");
    check((await count(page)) === 0, "S1 : Ctrl+Z 5 : la pose disparaît");
    for (let k = 0; k < 5; k++) await keys(page, "ControlOrMeta+y");
    [z0, z1] = await bodyOf(page, "ruler");
    check((await labelOf(page, "ruler")) === "Règle, 30°" && near(dist2(z0, z1), L2, 1.5) && (await inkAt()), "S1 : Ctrl+Y cinq fois : tout revient dans l'ordre");
    const st = await saved(page, tmp, "s1.roomboard");
    lire("S1 éléments enregistrés", st.elements.length);
    check(st.elements.length === 1, "S1 : enregistré, relu par la CLI : un seul trait, aucune règle");
  });

  await scenario("S2", async ({ page, cdp }) => {
    await poseByBox(page, "ruler");
    const [a0, , a2] = await bodyOf(page, "ruler");
    const rc = lerp(a0, a2, 0.5);
    await touchPath(page, cdp, line(rc, add(rc, [0, 260])));
    await poseByBox(page, "set-square");
    await tap(page, barButton("30° et 60°"));
    check((await page.getAttribute(barButton("30° et 60°"), "aria-pressed")) === "true", "S2 : équerre réglée « 30° et 60° »");
    let [o, a, b] = await bodyOf(page, "set-square");
    let g = [(o[0] + a[0] + b[0]) / 3, (o[1] + a[1] + b[1]) / 3];
    await twoFingers(page, cdp, add(g, [-25, 0]), add(g, [25, 0]), turn(add(g, [-25, 0]), g, 45), turn(add(g, [25, 0]), g, 45));
    check((await labelOf(page, "set-square")) === "Équerre, 45°", "S2 : tournée à deux doigts posés sur elle, l'angle affiché suit (45°)");
    await shot(page, "equerre-deux-doigts");
    [o, a, b] = await bodyOf(page, "set-square");
    g = [(o[0] + a[0] + b[0]) / 3, (o[1] + a[1] + b[1]) / 3];
    const n = outward(a, b, o);
    await keys(page, "p");
    const before = await bodyOf(page, "set-square");
    const n0 = await elements(page);
    await holdAndDraw(page, cdp, g, add(lerp(a, b, 0.3), n, 10), add(lerp(a, b, 0.7), n, 14));
    await waitAttr(page, "data-elements", String(n0 + 1));
    const after = await bodyOf(page, "set-square");
    check(after.every((p, k) => near(p[0], before[k][0], 1) && near(p[1], before[k][1], 1)), "S2 : tenue d'un doigt, l'équerre n'a pas bougé");
    const offs = await inkOffsets(page, a, b, n, [0.4, 0.5, 0.6]);
    lire("écarts au grand côté (px)", offs.map((x) => (x === null ? "—" : x.toFixed(2))).join(" "));
    check(offs.every((x) => x !== null && Math.abs(x) <= 1), "S2 : tracé d'un second doigt : un trait droit sur son grand côté");
    await shot(page, "equerre-trait");
    await setGrid(page, "squares");
    const sq = ofKind("set-square");
    await page.focus(sq);
    const [k0] = await bodyOf(page, "set-square");
    await keys(page, "ArrowRight");
    const [k1] = await bodyOf(page, "set-square");
    const step = k1[0] - k0[0];
    lire("pas de la grille (px)", step.toFixed(2));
    [o, a, b] = await bodyOf(page, "set-square");
    g = [(o[0] + a[0] + b[0]) / 3, (o[1] + a[1] + b[1]) / 3];
    await touchPath(page, cdp, line(g, add(g, [step * 1.4, step * 2.3])));
    const [m0] = await bodyOf(page, "set-square");
    const qx = (m0[0] - k1[0]) / step;
    const qy = (m0[1] - k1[1]) / step;
    check(step > 4 && near(qx, Math.round(qx), 0.05) && near(qy, Math.round(qy), 0.05), "S2 : grille « Carreaux » aimantée : le sommet de l'angle droit tombe sur un nœud");
    await shot(page, "grille-aimant");
    const [w0, w1] = await bodyOf(page, "ruler");
    const box = await stageBox(page, 0);
    const pa = [box.x + box.width * 0.15, box.y + box.height * 0.85];
    const pb = [box.x + box.width * 0.25, box.y + box.height * 0.85];
    await twoFingers(page, cdp, pa, pb, add(pa, [-60, 0]), add(pb, [60, 0]));
    const [y0, y1] = await bodyOf(page, "ruler");
    lire("règle avant / après le pincement (px)", `${dist2(w0, w1).toFixed(1)} / ${dist2(y0, y1).toFixed(1)}`);
    check(dist2(y0, y1) > dist2(w0, w1) * 1.2, "S2 : pincer la page hors des instruments : la vue zoome, la règle grandit avec elle");
    await page.evaluate(() => { window.__menus = 0; window.addEventListener("contextmenu", (e) => { if (!e.defaultPrevented) window.__menus++; }); });
    const [h0, , h2] = await bodyOf(page, "ruler");
    const hc = lerp(h0, h2, 0.5);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [tp(hc)] });
    await sleep(page, 600);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await sleep(page, 400);
    await frames(page);
    check((await page.getAttribute("[data-instrument-bar]", "data-shown")) === "1" && (await page.locator(barButton("Bord suivant")).count()) === 1 && (await page.evaluate(() => window.__menus)) === 0, "S2 : appui long de 600 ms sur la règle : choisie, sa barre apparaît, aucun menu natif");
  });

  await scenario("S3", async ({ page, cdp }) => {
    await poseByBox(page, "protractor");
    await tap(page, barButton("Cercle entier"));
    const [center] = await pathOf(page, "protractor", "mark");
    const M = await discCenter(page, "protractor", 0);
    const end = await touchPath(page, cdp, Array.from({ length: 13 }, (_, k) => turn(M, center, (60 * k) / 12)), { hold: true });
    check((await bubble(page)) === "60°", "S3 : marque glissée : « 60° » en direct");
    await end();
    await tap(page, barButton("Secteur"));
    const e0 = await elements(page);
    await tap(page, barButton("Tracer"));
    await waitAttr(page, "data-elements", String(e0 + 1));
    check(true, "S3 : « Secteur », « Tracer » : un seul trait (arc et deux rayons)");
    await shot(page, "rapporteur-secteur");
    await keys(page, "Escape");
    await poseByBox(page, "compass");
    const P = await discCenter(page, "compass", 0);
    const hinge = await discCenter(page, "compass", 1);
    const pencil0 = await discCenter(page, "compass", 3);
    const cm = dist2(P, pencil0) / 4;
    const u = unit(P, pencil0);
    const end2 = await touchPath(page, cdp, line(hinge, add(hinge, u, cm / 2)), { hold: true });
    check((await bubble(page)) === "5 cm", "S3 : charnière tirée : « 5 cm » en direct");
    await end2();
    const pencil = await discCenter(page, "compass", 3);
    const r = dist2(P, pencil);
    const e1 = await elements(page);
    await touchPath(page, cdp, Array.from({ length: 38 }, (_, k) => turn(pencil, P, 10 * k)));
    await waitAttr(page, "data-elements", String(e1 + 1));
    const probes = [0, 90, 180, 270].map((d) => turn(pencil, P, d + 45));
    const onCircle = [];
    for (const q of probes) onCircle.push((await inkOffsets(page, add(q, unit(P, q), -1), add(q, unit(P, q), 1), unit(P, q), [0.5]))[0]);
    lire("compas : rayon (px), écarts au cercle", `${r.toFixed(1)} ; ${onCircle.map((x) => (x === null ? "—" : x.toFixed(2))).join(" ")}`);
    check(onCircle.every((x) => x !== null && Math.abs(x) <= 2), "S3 : crayon tourné d'un tour : un seul trait, un cercle de 5 cm autour de la pointe");
    await shot(page, "compas-cercle");
    await keys(page, "ControlOrMeta+z");
    await waitAttr(page, "data-elements", String(e1));
    check((await page.locator(ofKind("compass")).count()) === 1, "S3 : Ctrl+Z : le cercle seul disparaît, le compas reste");
    await openBox(page, "classe");
    await tap(page, '[data-class-tool="ephemeral-pen"]');
    await tap(page, `${ofKind("compass")} .rb-instrument-hit >> nth=0`);
    await tap(page, barButton("Tracer le cercle"));
    await waitAttr(page, "data-elements", String(e1 + 1));
    const st = await saved(page, tmp, "s3.roomboard");
    check(st.elements.length === e1 + 1, "S3 : stylo éphémère choisi, « Tracer » : le trait reste (encre ordinaire, enregistrée)");
    await press(page, "doigt", '[data-options] [data-more-colors="strokeColor"]');
    await press(page, "doigt", "[data-color-picker] [data-color-pipette]");
    check(await page.locator(barButton("Tracer le cercle")).isDisabled(), "S3 : pipette armée : « Tracer » est grisé");
    await keys(page, "Escape");
  });

  await scenario("S4", async ({ page }) => {
    await page.locator("#stage").focus();
    await keys(page, "j");
    check((await page.evaluate(() => document.activeElement?.getAttribute("data-kind"))) === "ruler", "S4 : J hors champ : une règle posée, focus sur elle");
    const [p0, p1] = await bodyOf(page, "ruler");
    const mm = dist2(p0, p1) / 150;
    await keys(page, "ArrowRight", "ArrowRight", "ArrowRight");
    const [q0] = await bodyOf(page, "ruler");
    check(near(q0[0] - p0[0], 3 * mm, 0.6), "S4 : → trois fois : déplacée de 3 mm");
    await keys(page, "Shift+ArrowRight");
    const [r0] = await bodyOf(page, "ruler");
    check(near(r0[0] - q0[0], 10 * mm, 0.6), "S4 : Maj+→ : 1 cm");
    await keys(page, "ControlOrMeta+ArrowRight");
    check((await labelOf(page, "ruler")) === "Règle, 15°", "S4 : Ctrl+→ : 15°");
    await keys(page, "+");
    const [t0, t1] = await bodyOf(page, "ruler");
    check(near(dist2(t0, t1), 160 * mm, 0.8), "S4 : + : un pas (1 cm) plus longue");
    const e0 = await elements(page);
    await keys(page, "Enter");
    await waitAttr(page, "data-elements", String(e0 + 1));
    check(true, "S4 : Entrée : un trait le long du bord gradué");
    await keys(page, "Shift+Enter", "Enter");
    await waitAttr(page, "data-elements", String(e0 + 2));
    check(true, "S4 : Maj+Entrée puis Entrée : un trait sur l'autre bord");
    await keys(page, "c");
    check((await page.evaluate(() => document.activeElement?.getAttribute("data-kind"))) === "compass", "S4 : C : un compas, focus sur lui");
    await keys(page, "Enter");
    await waitAttr(page, "data-elements", String(e0 + 3));
    check(true, "S4 : Entrée : un cercle");
    await keys(page, "Shift+Tab");
    check((await page.evaluate(() => document.activeElement?.getAttribute("data-kind"))) === "ruler", "S4 : Maj+Tab : focus revenu à la règle (Tab après le dernier sort, #30)");
    await keys(page, "Shift+F10");
    check(await page.evaluate(() => document.activeElement?.closest("[data-instrument-bar]") !== null), "S4 : Maj+F10 : focus dans sa barre");
    await keys(page, "Escape");
    check((await page.evaluate(() => document.activeElement?.getAttribute("data-kind"))) === "ruler", "S4 : Échap : barre quittée, focus rendu à la règle");
    await shot(page, "clavier-regle");
    await keys(page, "Escape");
    check((await page.locator(ofKind("ruler")).count()) === 0, "S4 : Échap : règle rangée");
    await keys(page, "ControlOrMeta+z");
    check((await page.locator(ofKind("ruler")).count()) === 1, "S4 : Ctrl+Z : la règle revient");
    for (const kind of ["squares", "seyes"]) {
      await setGrid(page, kind);
      await page.focus(ofKind("ruler"));
      await keys(page, "ArrowRight");
      const [g1] = await bodyOf(page, "ruler");
      await keys(page, "ArrowRight");
      const [g2] = await bodyOf(page, "ruler");
      await keys(page, "ArrowRight");
      const [g3] = await bodyOf(page, "ruler");
      const d2 = g2[0] - g1[0];
      const d3 = g3[0] - g2[0];
      lire(`pas au clavier, ${kind} (px)`, `${d2.toFixed(2)} ${d3.toFixed(2)} (1 mm = ${mm.toFixed(2)})`);
      check(d2 > 1.5 * mm && near(d3, d2, 0.6), `S4 : grille aimantée (${kind}) : → déplace d'un pas de la grille (le premier appui pose sur un nœud)`);
    }
    await keys(page, "ControlOrMeta+Shift+Enter");
    await page.focus(ofKind("ruler"));
    await keys(page, "Tab");
    check((await page.evaluate(() => document.activeElement?.getAttribute("data-kind"))) === "compass" && (await page.getAttribute("[data-present-bar]", "data-shown")) === "0", "S4 : Tab en présentation : focus sur l'instrument suivant, la petite barre ne s'ouvre pas");
    await keys(page, "Delete");
    check((await page.locator(ofKind("compass")).count()) === 0, "S4 : Suppr : instrument rangé");
    await shot(page, "presentation-instrument");
    await page.locator("#stage").focus();
    await keys(page, "Escape");
    await keys(page, "?");
    await page.waitForSelector('[aria-label="Aide — raccourcis"]');
    const help = (await page.locator('[aria-label="Aide — raccourcis"]').textContent()) ?? "";
    for (const [label, k] of [["Règle", "J"], ["Équerre", "Q"], ["Rapporteur", "U"], ["Compas", "C"]]) {
      const row = (await page.locator(`[data-shortcut-id="${label === "Règle" ? "ruler" : label === "Équerre" ? "set-square" : label === "Rapporteur" ? "protractor" : "compass"}"]`).textContent()) ?? "";
      check(row.includes(label) && row.includes(k), `S4 : l'Aide montre « ${label} — ${k} »`);
    }
    check(help.includes("Instruments") && (await page.locator('[data-group="Instruments"] [data-gesture-id]').count()) >= 10, "S4 : l'Aide montre la section « Instruments » (doigt et clavier)");
    await shot(page, "aide-instruments");
    await page.click("[data-help-close]");
    const [w0, w1] = await bodyOf(page, "ruler");
    const mid = lerp(w0, w1, 0.5);
    await page.mouse.move(mid[0], mid[1] + 30);
    await page.keyboard.down("Control");
    await page.mouse.wheel(0, -300);
    await page.keyboard.up("Control");
    await frames(page);
    const [x0, x1] = await bodyOf(page, "ruler");
    check(dist2(x0, x1) > dist2(w0, w1) * 1.05, "S4 : la molette au-dessus de la règle zoome");
  });

  await scenario("S5", async ({ page }) => {
    // Éditeur de profil : ajouter « Compas » à la barre d'outils, enregistrer (suite de gestes de c1-profils-navigateur.mjs).
    await addActionToToolbar(page, "Compas");
    await page.reload();
    await page.waitForSelector('#stage[data-ready="1"]', { timeout: 30000 });
    await frames(page);
    check((await page.locator(item("compass")).count()) === 1, "S5 : rechargé : le bouton « Compas » est dans la barre");
    await tap(page, item("compass"));
    check((await page.locator(ofKind("compass")).count()) === 1, "S5 : le bouton pose un compas");
    await poseByBox(page, "set-square");
    await tap(page, barButton("30° et 60°"));
    await tap(page, barButton("Tourner de 15° en 15°"));
    await page.reload();
    await page.waitForSelector('#stage[data-ready="1"]', { timeout: 30000 });
    await frames(page);
    check((await count(page)) === 0, "S5 : rechargé : aucun instrument posé");
    await poseByBox(page, "set-square");
    check((await page.getAttribute(barButton("30° et 60°"), "aria-pressed")) === "true" && (await page.getAttribute(barButton("Tourner de 15° en 15°"), "aria-pressed")) === "false", "S5 : réglages retrouvés (30° et 60°, calage coupé)");
    await keys(page, "Escape");
    await page.locator("#stage").focus();
    await keys(page, "j");
    for (const [angle, zoomIn, name] of [[0, false, "nette-0-zoom100"], [90, true, "nette-90-zoom200"]]) {
      if (angle === 90) {
        await page.focus(ofKind("ruler"));
        for (let k = 0; k < 6; k++) await keys(page, "ControlOrMeta+ArrowRight");
      }
      if (zoomIn) {
        const [z0] = await bodyOf(page, "ruler");
        await page.mouse.move(z0[0] + 40, z0[1] + 40);
        await page.keyboard.down("Control");
        await page.mouse.wheel(0, -600);
        await page.keyboard.up("Control");
        await frames(page);
      }
      const tick = await page.locator(`${ofKind("ruler")} .rb-instrument-tick`).nth(10).boundingBox();
      const clip = { x: Math.floor(tick.x - 3), y: Math.floor(tick.y - 3), width: Math.ceil(tick.width + 6), height: Math.ceil(tick.height + 6) };
      const px = await pixelsOf(page, clip);
      let f;
      try {
        f = JSON.stringify(fringes(px, [255, 255, 255], [0x1e, 0x3a, 0x8a]));
      } catch (e) {
        f = `mesure impossible (${e instanceof Error ? e.message : e}) : lire nettete.mjs et passer les arguments qu'il attend`;
      }
      lire(`graduations franges ${angle}°/${zoomIn ? 200 : 100} %`, f);
      await shot(page, name);
    }
    const text = await page.evaluate(() => document.body.innerText);
    check(!FORBIDDEN.some((re) => re.test(text)), "S5 : aucun mot de vocabulaire-interdit.json à l'écran");
    const assets = join(dist ?? DIST, "assets");
    const wasm = readdirSync(assets, { recursive: true }).filter((f) => String(f).endsWith(".wasm")).map((f) => statSync(join(assets, String(f))).size).sort((x, y) => x - y);
    for (const s of wasm) lire("wasm (octets)", s);
    check(wasm.includes(1465002), "S5 : taille du module Wasm principal identique à la référence (1 465 002 o) ; les autres sont lues ci-dessus");
  });
} catch (e) {
  failed = true;
  console.error(e instanceof Echec ? e.message : e);
} finally {
  await browser.close();
  server.close();
  rmSync(tmp, { recursive: true, force: true });
}
console.log(failed ? "instruments-navigateur : ÉCHEC" : "instruments-navigateur : OK");
process.exit(failed ? 1 : 0);
```

- [ ] **Étape 4 : écrire `addActionToToolbar(page, label)`** — fonction de l'essai, placée avant `scenario`, recopiée
  de la suite de gestes par laquelle `scripts/essais/c1-profils-navigateur.mjs` ajoute une action du catalogue à la barre
  d'outils puis enregistre le profil (lire ce fichier : ouvrir l'éditeur, choisir la barre d'outils, entrée du catalogue
  de libellé `label`, « Enregistrer ») ; mêmes sélecteurs, aucun sélecteur inventé. Le rapport cite les lignes de
  `c1-profils-navigateur.mjs` reprises. La contrainte « une barre de rôle annotation ne le propose pas » est prouvée par
  le test `OH45 (#28)` de `profile-edit.test.ts` (T12), cité au rapport.

- [ ] **Étape 5 : jouer l'essai** — commande 2 de la section. Pour un `échec — `, corriger le code de la tâche qui le
  possède seulement si l'écart est un défaut de cet essai (sélecteur, géométrie lue) ; un défaut du produit est rendu
  au rapport avec la ligne `échec — ` et la capture, sans toucher les tâches précédentes. Les valeurs de `fringes`
  sont lues et citées (porte visuelle de fin de lot, H1-9) ; la netteté est jugée par la relecture.

- [ ] **Étape 6 : rejouer sans capture et OH12** — commande 3 : `instruments-navigateur : OK` et `oh12-outils-classe : OK`.

- [ ] **Étape 7 : commit** —
  `~/.cache/tmp/oh45-vm.sh "git add scripts/essais/instruments-navigateur.mjs scripts/verifier.sh scripts/tests/verifier-e2e.test.sh docs/design/captures/instruments/*.png && git commit -m 'test(instruments): add browser trial S1-S5 with 2x captures' -m 'Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>'"`.

---

## Relecture du plan par lui-même

- **Couverture du cadrage :** #1 (T1, T10) · #2 (T5, T13) · #3 (T5, T10) · #4 (T1, T6, T11) · #5 (T1, T6 à T9) · #6
  (T10, T13) · #7 et #8 (T2, T5, T10) · #9 (T2) · #10 et #11 (T3, T10, T13) · #12 (T3, T5, T10, T11) · #13 à #17 (T10) ·
  #18 (T1, T10, T11) · #19 (T6 à T10) · #20 (T6) · #21 (T7) · #22 (T8, T11) · #23 (T9, T10) · #24 (T10) · #25 et #26
  (T12, T13) · #27 et #28 (T12, T13) · #29 (T4, T13) · #30 (T10) · #31 (T4) · #32 (T6 à T9, T12, T13, T14) · #33 (T4, T13)
  · #34 (ce plan : 14 tâches, une à la fois).
- **Carte d'impact, entrées « touché » :** `class-tools.ts`, `ClassToolsSheet.tsx`, `rb.css`, `toolbar.ts`, `icons.ts`
  (T12) · `App.tsx`, `board-session.ts` (T13) · `HelpPanel.tsx`, `shortcuts.ts`, `PresentLayer.tsx`, `keys.ts`,
  `present.ts` (T4) · `InstrumentLayer.tsx` (T10), `InstrumentBar.tsx` (T11) · `engine.ts` (T2, T3) ·
  `device-settings.ts` (T5) · tests listés « oui » (dans leurs tâches) · `instruments-navigateur.mjs` (T14).
  Ajouts hors carte, écrits : `pointer-gesture.ts` (T10, filtrage par pointeur, sans quoi deux doigts se volent leurs
  événements), `grid-walk.ts` (T1, `caseLabel` en cm, ligne « étendre » de la liste), `toolbar-host.ts` (T12, ligne
  « étendre » de la liste), `THIRD_PARTY_NOTICES.md` (T12, exigé par `icons.test.ts`), `app/instrument-host.ts` (T13).
- **Effets de bord et leurs tests :** boîte (T12 `ClassToolsSheet.test.tsx`, T14 OH12) · Annuler et Rétablir (T2) ·
  Stylo près d'un instrument (T3, T10 ; `zone-s6-banc.test.ts` vert en T3) · traînée déléguée (T13
  `board-session.test.ts`) · présentation (T4 `present.test.ts`, `PresentLayer.test.tsx`) · lettres J Q U C (T4
  `keys.test.ts`, `shortcuts.test.ts`) · molette (T10 test, T14 S4).
- **Tests à garder verts, cités dans les preuves :** `class-tools.test.ts`, `ClassToolsSheet.test.tsx` (T12) ;
  `shortcuts.test.ts` (T4) ; `rb-css.test.ts` (T12, T13) ; `vocabulaire.test.ts` (T4, T11, T12, T13) ;
  `zone-s6-banc.test.ts`, `router.test.ts`, `pen.test.ts`, `fading-ink.test.ts` (T2, T3) ; `oh12-outils-classe-navigateur.mjs` (T14).
- **Lignes « Modules à réutiliser ou à étendre » (29) :** chacune est une ligne `Réutilise :` d'une section (T1 : handles,
  gridScaleOf, grid-paint, caseLabel ; T2 : undoLots/history ; T3 : sink, run/item, CommitStroke ; T4 : toolKey,
  shortcuts/HelpPanel, present ; T5 : device-settings ; T10 : pointer-gesture, camera/onCamera, wheel, magnet,
  grid-walk step, ENGINE_KEYS ; T11 : placeObjectBar, IconButton ; T12 : CLASS_TOOLS, ClassToolsSheet, ACTION_TABLE,
  ACTIONS/HostTargets, catalog, icons ; T13 : penInContact ; T14 : gestes.mjs, commun.mjs, nettete.mjs) ; les six
  « nouveau module » sont créés une fois (T1 `model.ts`, `kinds.ts` ; T5 `store.ts`, `trace.ts` ; T10, T11).
- **Noms d'une tâche à l'autre :** `pushSideStep`, `SideStep`, `setStrokeGuide`, `guided`, `commitTrace`, `traceStyle`,
  `traceBlocked` (T2, T3 → T5, T10, T11, T13) ; `InstrumentStore` et ses méthodes (T5 → T10, T11, T13) ;
  `instrumentGeo`, `InstrumentEngine` (T10 → T11) ; `arcOfSweep`, `sweepStep` (T9 → T10) ; ids d'actions = sortes
  (`ruler`, `set-square`, `protractor`, `compass`) dans `INSTRUMENT_OPEN_KEYS`, `SHORTCUTS`, `ACTION_TABLE`, `ACTIONS`,
  `CLASS_TOOLS`, `data-kind`.
