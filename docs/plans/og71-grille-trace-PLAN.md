# Plan d'exécution — og71-grille-trace (Tracé sur grille, C1 avec l'étiquette de C3)

> Exécution : étage 3 de nouvelle-feature — l'orchestrateur lit la table, une tâche = sa section.

**Objectif :** Jérôme trace au doigt, puis au clavier, une ligne continue qui suit la grille nœud après nœud et obtient
une vraie forme : une ligne ouverte, ou une ligne fermée remplissable et modifiable. Une étiquette donne la mesure en cases.

**Architecture :** un outil de moteur neuf, `trace`, écrit une ligne ouverte par une seule `AddShape`. Il écrit une ligne
fermée en la composant dans un extrait vide, qu'il insère ensuite par `ctx.insert`, en une seule transaction et sans
Rust (DA-1). Le suivi de la grille est un module TS pur, `grid-walk.ts`, et le nœud vient toujours du cœur par
`magnetPoint` (DA-2). L'anneau, le halo et l'élastique vivent dans le calque d'édition (`render/trace-paint.ts`). Les
boutons de 48 px et l'étiquette sont en DOM (`ui/trace-hud.ts`, DA-4). « Modifier les points » gagne le toucher sur
« + » et l'appui long.

**Pile :** TypeScript (`apps/web` : Solid, Vitest, happy-dom), cœur Rust en Wasm inchangé, essais Playwright
(`scripts/essais`).

**Spec :** `docs/plans/og71-grille-trace-cadrage.md`

## Table des tâches

| id | titre | dépend de | fichiers touchés | worktree | subagent | preuve | scénario | section |
|----|-------|-----------|------------------|----------|----------|--------|----------|---------|
| T1 | Maille, découpage, cases et aire (`grid-walk.ts`) | — | apps/web/src/engine/tools/grid-walk.ts, apps/web/src/engine/tools/grid-walk.test.ts | isolé | implementeur-tdd | `grid-walk.test.ts` ≥ 17 tests, nom « S2 : escalier de trois marches » présent ; tsc sans sortie | S2, S6 | #tache-t1 |
| T2 | Calque du Tracé et « + » des milieux (rendu) | — | apps/web/src/engine/render/overlay.ts, apps/web/src/engine/render/overlay.test.ts, apps/web/src/engine/render/trace-paint.ts, apps/web/src/engine/render/trace-paint.test.ts, apps/web/src/engine/render/canvas2d.ts, apps/web/src/engine/render/canvas2d.test.ts | isolé | implementeur-tdd | `trace-paint.test.ts` 3 tests ; `canvas2d.test.ts` nom « OG71 (D32) » présent ; tsc sans sortie | S1, S5 | #tache-t2 |
| T3 | Icônes en DOM (`iconElement`) et HUD du Tracé | — | apps/web/src/ui/icons.ts, apps/web/src/ui/icons.test.ts, apps/web/src/ui/cell-menu.ts, apps/web/src/ui/cell-menu.test.ts, apps/web/src/ui/trace-hud.ts, apps/web/src/ui/trace-hud.test.ts, apps/web/src/ui/rb.css, THIRD_PARTY_NOTICES.md | isolé | implementeur-tdd | `trace-hud.test.ts` 4 tests ; `icons.test.ts` nom « 147 icônes » présent ; `rb-css.test.ts` vert ; tsc sans sortie | S3 | #tache-t3 |
| T4 | Moteur : outil `trace`, touche 9, Annuler pendant le tracé, `ctx.insert` | — | apps/web/src/engine/input/gesture.ts, apps/web/src/engine/tools/tool.ts, apps/web/src/engine/engine.ts, apps/web/src/engine/engine.test.ts, apps/web/src/engine/input/keys.ts, apps/web/src/engine/input/keys.test.ts, apps/web/src/engine/input/router.ts, apps/web/src/engine/input/router.test.ts | isolé | implementeur-tdd | `engine.test.ts` 6 tests « OG71 » ; `zone-s6-banc.test.ts` vert, non sauté ; tsc sans sortie | S4, S1 | #tache-t4 |
| T5 | Outil Tracé : gestes et écriture en une étape | T1, T2, T4, T8 | apps/web/src/engine/tools/trace.ts, apps/web/src/engine/tools/trace.test.ts | isolé | concepteur-critique | `trace.test.ts` ≥ 18 tests, « vrai cœur » joué (non sauté) ; tsc sans sortie | S1, S2, S3, S6, S7, S8 | #tache-t5 |
| T6 | Outil Tracé : clavier (curseur-nœud) | T5 | apps/web/src/engine/tools/trace.ts, apps/web/src/engine/tools/trace.test.ts | isolé | implementeur-tdd | `trace.test.ts` 5 tests « clavier (OG71 T6) » en plus de ceux de T5 ; tsc sans sortie | S4 | #tache-t6 |
| T7 | HUD : boutons, étiquettes, branchement de la session | T6, T3 | apps/web/src/engine/tools/trace.ts, apps/web/src/engine/tools/trace.test.ts, apps/web/src/app/board-session.ts | isolé | implementeur-tdd | `trace.test.ts` 7 tests « boutons flottants et étiquette (OG71 T7) » ; tsc sans sortie | S2, S3, S6 | #tache-t7 |
| T8 | « Modifier les points » : toucher sur « + », appui long, seuil de 8 px | — | apps/web/src/engine/tools/line-edit.ts, apps/web/src/engine/tools/line-edit.test.ts, apps/web/src/engine/tools/line-points.ts, apps/web/src/engine/tools/line-points.test.ts, apps/web/src/engine/tools/table.ts | isolé | implementeur-tdd | `line-edit.test.ts` 6 tests « OG71 T8 » ; `select.test.ts` et `table.test.ts` verts ; tsc sans sortie | S5 | #tache-t8 |
| T9 | Table des outils, icône, raccourci 9, panneau d'options | T3, T4 | apps/web/src/toolbar.ts, apps/web/src/toolbar.test.ts, apps/web/src/ui/icons.ts, apps/web/src/ui/icons.test.ts, apps/web/src/ui/shortcuts.ts, apps/web/src/ui/shortcuts.test.ts, apps/web/src/ui/tool-options.ts, apps/web/src/ui/tool-options.test.ts, apps/web/src/profile-edit.test.ts | isolé | implementeur-tdd | 10 fichiers verts dont `toolbar.test.ts`, `icons.test.ts`, `shortcuts.test.ts`, `tool-options.test.ts`, `profile-edit.test.ts` ; noms « TOOL_TABLE.trace », « OG71 (D18) », « OG71 : sectionsFor trace » présents ; tsc sans sortie | S4 | #tache-t9 |
| T10 | Barre : rangée « Lignes » (D20, deux branches selon la PR 85) | T7, T8, T9 | apps/web/src/ui/Toolbar.tsx, apps/web/src/ui/Toolbar.test.tsx | isolé | concepteur-critique | `Toolbar.test.tsx` 3 tests « OG71 (D20) » ; `App.test.tsx` vert ; tsc sans sortie | S1 | #tache-t10 |
| T11 | Essai navigateur et option de captures | T10 | scripts/essais/grille-trace-navigateur.mjs, scripts/verifier.sh, scripts/tests/verifier-e2e.test.sh, docs/design/captures/grille-trace/ | isolé | implementeur-tdd | Mac : `verifier-e2e.test.sh : OK` et `node --check` sans sortie ; VM (orchestrateur) : `grille Tracé OG71 : OK` dans `verifier.sh --e2e` | S1, S2, S3, S4, S5, S7 | #tache-t11 |

### Vagues proposées

| vague | tâches | pourquoi en parallèle |
|---|---|---|
| V1 | T1, T2, T3, T4, T8 | cinq ensembles de fichiers disjoints, aucune dépendance |
| V2 | T5, T9 | `trace.ts` d'un côté, tables de l'interface de l'autre ; aucun fichier commun |
| V3 | T6 | même fichier que T5 |
| V4 | T7 | même fichier que T6 ; consomme le HUD de T3 |
| V5 | T10 | la barre se joue en dernier des tâches de code (D20, décision de l'orchestrateur) |
| V6 | T11 | l'essai suppose toute la chaîne, rangée « Lignes » comprise |

## Global Constraints

- GC-1 — Machine : le Mac pour l'écriture et les tests unitaires. Tests : `cd <worktree>/apps/web && ROOMBOARD_WASM_REQUIRED=1 nice -n 19 npx vitest run <fichiers> 2>&1 | tail -20`. Typecheck : `cd <worktree>/apps/web && npx tsc --noEmit 2>&1 | tail -20` (aucune sortie, code 0).
- GC-2 — Worktree de la tâche : `/Users/jeromedenis/.cache/tmp/og71-wt-T<n>`, branche `feat/og71-grille-trace--T<n>`. Les modules Wasm ne sont pas suivis par git : on les copie depuis `/Users/jeromedenis/projets/roomboard-og71/apps/web/src/wasm` et `.../wasm-formats`, puis on lance `pnpm install --frozen-lockfile` à la racine du worktree.
- GC-3 — Aucun changement au Rust, au Wasm, au format, aux commandes du cœur ni à la CLI (D34). Aucun fichier touché sous `crates/` ni `apps/cli/`, et `scripts/essais/cli-essai.mjs` reste tel quel.
- GC-4 — Commits : auteur `jejeasterix <jejeasterix@users.noreply.github.com>`, message en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Les fichiers s'ajoutent un par un (jamais `git add -A`, `git add .` ni `git commit -a`). Aucun `--force`, aucun tag, aucune release.
- GC-5 — Le tactile d'abord : cibles d'au moins 48 px, appui long au lieu du clic droit, événements de pointeur (jamais le glisser HTML5). Chaque geste a son équivalent au clavier. Icônes Lucide fines (trait 1,5, `ICON_VIEWBOX`) ; couleurs et rayons par les jetons `--rf-*` de `docs/design/charte.md`.
- GC-6 — Aucun seuil changé, aucun test désactivé ni sauté. Une assertion existante ne change que là où la section le dit (effet voulu par une décision du cadrage), et le rapport la cite.
- GC-7 — Le comportement ne change pas hors de la zone. L'empreinte S6 (`src/engine/zone-s6-banc.test.ts`, `S6_EMPREINTE_AFC2D8B`) reste verte ; si elle bouge, la relever et le dire au rapport.
- GC-8 — D'autres chantiers touchent les mêmes fichiers (PR 82, 84, 85, 86) : ne toucher que les lignes nommées par la section, sans aucun reformatage.
- GC-9 — Commentaires du code en français, identifiants en anglais, comme le reste du dépôt. Chaque bloc neuf cite sa décision (`OG71 (Dn)`).
- GC-10 — L'essai navigateur s'écrit sur le Mac et l'orchestrateur le joue sur la VM par `scripts/verifier.sh --e2e`. Les captures 2x ne se font que par l'option `--captures` de l'essai, jamais par `verifier.sh --e2e` (`verifier.sh:112`).
- GC-11 — Rapport de la tâche : une ligne `Réutilisation : appelé <module>` ou `Réutilisation : écart — <pourquoi>` pour chaque ligne `Réutilise :` de la section.
- GC-12 — La tâche « barre » (D20) se joue en dernier des tâches de code, avec deux branches selon la PR 85.

## Review Focus

1. Le tracé reprend après un déplacement ou un zoom de la vue, entre deux touchers : le sommet suivant tombe sur le bon
   nœud et le HUD se replace (D14, D24). Tests : T5 « S3 … reprise après un déplacement de vue », T7 « D24 : la vue
   bouge ».
2. Une paume ou un second doigt arrivent pendant un glisser (`abort`) : les sommets du geste partent et le tracé reste
   ouvert. Un `cancel` garde les sommets reçus (H-10). Tests : T5 « H-10 », T4 « OG71 (H-10) » du routeur.
3. On change de page ou d'outil au milieu d'un tracé : la forme est écrite ouverte, sur la page d'ouverture, en une
   étape (D16, H-13). Tests : T5 « D16 : changer de page », T4 « changer d'outil quitte le Tracé ».
4. Ctrl+Z ou le bouton Annuler, pendant un tracé ouvert sur un document vide, retirent un point. Le bouton reste actif
   et la pile de rétablissement du document est intacte (D17, effet de bord 1). Tests : T4 « Annuler pendant le
   tracé », « bouton Annuler actif ».
5. Alt tenue, ou l'aimant coupé entre deux contacts d'un même tracé : les sommets de ce geste sont libres, ceux des
   autres restent aimantés (D9, D27, S8). Test : T5 « S8 : aimant coupé (Alt tenue) ».

## Carte des fichiers

| fichier | rôle | tâche |
|---|---|---|
| `apps/web/src/engine/tools/grid-walk.ts` (neuf) | maille `Lattice`, `walk`, `pushVertex`, `step`, `casesOf`, `areaOf`, `perimeterOf`, `selfCrossing`, `caseLabel`, `closedLabel` | T1 |
| `apps/web/src/engine/render/overlay.ts` | `TraceOverlay`, champ `EditOverlay.trace`, fusion | T2 |
| `apps/web/src/engine/render/trace-paint.ts` (neuf) | `paintTrace` : anneau, pastille témoin, halo, élastique | T2 |
| `apps/web/src/engine/render/canvas2d.ts` | appel de `paintTrace` ; milieux en « + » | T2 |
| `apps/web/src/ui/icons.ts` | `waypoints`, `iconElement` (T3) ; `TOOL_ICONS.trace` (T9) | T3, T9 |
| `apps/web/src/ui/cell-menu.ts` | icônes par `iconElement` | T3 |
| `apps/web/src/ui/trace-hud.ts` (neuf) | boutons de 48 px et étiquette vive | T3 |
| `apps/web/src/ui/rb.css` | `.rb-trace-*` | T3 |
| `THIRD_PARTY_NOTICES.md` | Lucide `waypoints` | T3 |
| `apps/web/src/engine/input/gesture.ts` | `DrawTool` reçoit `"trace"` | T4 |
| `apps/web/src/engine/tools/tool.ts` | `ToolContext.insert?`, interface `TraceTool` | T4 |
| `apps/web/src/engine/engine.ts` | fabrique `trace`, `ctx.insert`, touches avant l'espace, Annuler pendant le tracé | T4 |
| `apps/web/src/engine/input/keys.ts` | `TOOL_KEYS["9"] = "trace"` | T4 |
| `apps/web/src/engine/input/router.ts` | `SWITCHABLE` reçoit `"trace"` | T4 |
| `apps/web/src/engine/tools/trace.ts` (neuf) | outil Tracé : gestes (T5), clavier (T6), HUD (T7) | T5, T6, T7 |
| `apps/web/src/app/board-session.ts` | création du HUD, fabrique `trace` | T7 |
| `apps/web/src/engine/tools/line-edit.ts` | toucher sur « + », appui long, seuil de 8 px, pas de doublon | T8 |
| `apps/web/src/engine/tools/line-points.ts` | `POINT_REACH_TOUCH_PX` 22 → 24 | T8 |
| `apps/web/src/engine/tools/table.ts` | `export` de `HOLD_MS`, `HOLD_SLOP` | T8 |
| `apps/web/src/toolbar.ts` | `TOOL_TABLE.trace` | T9 |
| `apps/web/src/ui/shortcuts.ts` | « Tracé sur grille (chiffre) — 9 » | T9 |
| `apps/web/src/ui/tool-options.ts` | panneau d'options du Tracé (ajout à la carte d'impact, voir T9) | T9 |
| `apps/web/src/ui/Toolbar.tsx` | rangée « Lignes » ; Aimant avec le Tracé | T10 |
| `scripts/essais/grille-trace-navigateur.mjs` (neuf), `scripts/verifier.sh`, `scripts/tests/verifier-e2e.test.sh` | essai de la contrainte 6, ligne `--e2e`, contrôle | T11 |

## Scénarios et tâches

| scénario | tâches |
|---|---|
| S1 — Un L au doigt | T5 (geste, une étape), T2 (anneau), T4 (Ctrl+Z, Ctrl+Y), T10 (rangée « Lignes »), T11 |
| S2 — Escalier fermé et rempli | T1 (aire, périmètre), T5 (fermeture, fond), T7 (étiquette), T11 |
| S3 — Toucher nœud après nœud, reprise | T5, T3 (bouton « Retirer le dernier point »), T7, T11 |
| S4 — Au clavier | T6, T4 (touche 9), T9 (raccourci), T11 |
| S5 — Retoucher | T8, T2 (« + »), T11 |
| S6 — Isométrique | T1, T5 (vrai cœur), T7 (étiquette en triangles) |
| S7 — Double toucher et Échap | T5, T6 (Échap), T11 |
| S8 — Aimant coupé, sans grille | T5 |

---

<a id="tache-t1"></a>
### Tâche T1 — Maille, découpage, cases et aire (`grid-walk.ts`)

**Objectif :** un module pur qui lit la grille de la page et rend ce que l'outil Tracé ne peut pas demander au cœur :
la maille au pas le plus fin, le découpage d'un pas le long des lignes de la grille, la fusion des sommets alignés, le
pas du curseur-nœud, les cases, l'aire et le périmètre (D10, D11, D25, D26, D30, DA-2).

**Fichiers :**
- Créer : `apps/web/src/engine/tools/grid-walk.ts`
- Créer : `apps/web/src/engine/tools/grid-walk.test.ts`

**Interfaces :**
- Consomme : `GridView`, `GridLevel` (`apps/web/src/core/api.ts:660-680`).
- Produit (signatures exactes, reprises par T5, T6 et T7) :
  - `export type Pt = readonly [number, number];`
  - `export type Dir = "up" | "down" | "left" | "right";`
  - `export type Lattice = { kind: "nodes-ortho"; sx: number; sy: number; stepY: number } | { kind: "nodes-iso"; s: number } | { kind: "rows"; oy: number; period: number; offsets: readonly number[] };` (champs `readonly`)
  - `export const FREE_STEP = 10;`
  - `export const samePt: (a: Pt, b: Pt) => boolean;`
  - `export function latticeOf(grid: GridView | null | undefined): Lattice | null;`
  - `export function walk(head: Pt, target: Pt, l: Lattice, dir: Pt | null): Pt[];`
  - `export function pushVertex(pts: readonly Pt[], p: Pt): Pt[];`
  - `export function step(p: Pt, dir: Dir, l: Lattice | null, n: number, row?: number): Pt;`. Écart écrit : `row`, qui n'est pas dans le cadrage, est facultatif et vaut `p[1]` par défaut ; c'est la rangée de départ du zigzag isométrique (D30).
  - `export function casesOf(a: Pt, b: Pt, l: Lattice | null): number | null;`
  - `export function areaOf(pts: readonly Pt[], l: Lattice | null): number | null;`
  - `export function perimeterOf(pts: readonly Pt[], l: Lattice | null): number | null;`
  - `export function selfCrossing(pts: readonly Pt[]): boolean;`
  - `export function caseLabel(n: number, unit: "case" | "triangle"): string;`
  - `export function closedLabel(pts: readonly Pt[], l: Lattice | null): string | null;`
- Réutilise : `apps/web/src/core/api.ts:650-680` — types `GridLevel`, `GridView` lus tels quels. Le module `engine/tools/grid-walk.ts` est neuf, comme le dit la ligne « maille, découpage, cases, aire » des modules du cadrage : aucun module ne fait déjà ce travail (`spacingX` n'est lu qu'à la validation des niveaux).

**Test et commande bornée :**
`cd /Users/jeromedenis/.cache/tmp/og71-wt-T1/apps/web && ROOMBOARD_WASM_REQUIRED=1 nice -n 19 npx vitest run src/engine/tools/grid-walk.test.ts 2>&1 | tail -20`
Preuve : `Test Files  1 passed (1)`, `Tests  N passed (N)` avec N ≥ 17, et le nom « S2 : escalier de trois marches »
dans la sortie avec `--reporter=verbose`. Typecheck : `cd /Users/jeromedenis/.cache/tmp/og71-wt-T1/apps/web && npx tsc --noEmit 2>&1 | tail -20`, aucune sortie.

**Contraintes (recopiées de Global Constraints) :**
- GC-1 — Machine : le Mac pour l'écriture et les tests unitaires. Tests : `cd <worktree>/apps/web && ROOMBOARD_WASM_REQUIRED=1 nice -n 19 npx vitest run <fichiers> 2>&1 | tail -20`. Typecheck : `cd <worktree>/apps/web && npx tsc --noEmit 2>&1 | tail -20` (aucune sortie, code 0).
- GC-2 — Worktree de la tâche : `/Users/jeromedenis/.cache/tmp/og71-wt-T<n>`, branche `feat/og71-grille-trace--T<n>`. Les modules Wasm ne sont pas suivis par git : on les copie depuis `/Users/jeromedenis/projets/roomboard-og71/apps/web/src/wasm` et `.../wasm-formats`, puis on lance `pnpm install --frozen-lockfile` à la racine du worktree.
- GC-3 — Aucun changement au Rust, au Wasm, au format, aux commandes du cœur ni à la CLI (D34). Aucun fichier touché sous `crates/` ni `apps/cli/`, et `scripts/essais/cli-essai.mjs` reste tel quel.
- GC-4 — Commits : auteur `jejeasterix <jejeasterix@users.noreply.github.com>`, message en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Les fichiers s'ajoutent un par un (jamais `git add -A`, `git add .` ni `git commit -a`). Aucun `--force`, aucun tag, aucune release.
- GC-6 — Aucun seuil changé, aucun test désactivé ni sauté. Une assertion existante ne change que là où la section le dit (effet voulu par une décision du cadrage), et le rapport la cite.
- GC-9 — Commentaires du code en français, identifiants en anglais, comme le reste du dépôt. Chaque bloc neuf cite sa décision (`OG71 (Dn)`).
- GC-11 — Rapport de la tâche : une ligne `Réutilisation : appelé <module>` ou `Réutilisation : écart — <pourquoi>` pour chaque ligne `Réutilise :` de la section.

**Interdits :** calculer le nœud le plus proche (pas de copie de `snap_level`, DA-2) ; lire le document ; importer
quoi que ce soit du moteur ou de l'interface (module pur) ; toucher un autre fichier.

**Terminé quand :** les 17 tests passent, tsc est vide, le commit est fait, et le rapport porte la ligne
`Réutilisation`.

**Étapes :**

- [ ] **Étape 0 : worktree (si l'orchestrateur ne l'a pas créé)**

```bash
git -C /Users/jeromedenis/projets/roomboard-og71 worktree add /Users/jeromedenis/.cache/tmp/og71-wt-T1 -b feat/og71-grille-trace--T1 feat/og71-grille-trace
cp -R /Users/jeromedenis/projets/roomboard-og71/apps/web/src/wasm /Users/jeromedenis/projets/roomboard-og71/apps/web/src/wasm-formats /Users/jeromedenis/.cache/tmp/og71-wt-T1/apps/web/src/
cd /Users/jeromedenis/.cache/tmp/og71-wt-T1 && pnpm install --frozen-lockfile 2>&1 | tail -3
```

- [ ] **Étape 1 : écrire le test qui échoue** — `apps/web/src/engine/tools/grid-walk.test.ts`

```ts
import { describe, expect, it } from "vitest";
import type { GridLevel, GridView } from "../../core/api";
import { areaOf, caseLabel, casesOf, closedLabel, FREE_STEP, latticeOf, perimeterOf, pushVertex, selfCrossing, step, walk, type Lattice, type Pt } from "./grid-walk";

const level = (kind: string, sx: number, sy = sx, o: Partial<GridLevel> = {}): GridLevel => ({
  kind, spacingX: sx, spacingY: sy, originX: 0, originY: 0, color: "#cccccc", line: "solid", lineWidth: 1, snap: true, visible: true, ...o,
});
const grid = (levels: GridLevel[], snap = true): GridView => ({ visible: true, snap, above: false, levels });
const ORTHO: Lattice = { kind: "nodes-ortho", sx: 40, sy: 40, stepY: 40 };
const S = 40;
const H = (S * Math.sqrt(3)) / 2;
const ISO: Lattice = { kind: "nodes-iso", s: S };
const ROWS: Lattice = { kind: "rows", oy: 0, period: 30, offsets: [0] };
const STAFF: Lattice = { kind: "rows", oy: 0, period: 100, offsets: [0, 10, 20, 30, 40] };
const closeTo = (a: readonly Pt[], b: readonly Pt[]): void => {
  expect(a).toHaveLength(b.length);
  a.forEach((p, i) => {
    expect(p[0]).toBeCloseTo(b[i]![0], 6);
    expect(p[1]).toBeCloseTo(b[i]![1], 6);
  });
};
const STAIRS: Pt[] = [[40, 40], [80, 40], [80, 80], [120, 80], [120, 120], [160, 120], [160, 160], [40, 160]];

describe("grid-walk : maille (D10)", () => {
  it("latticeOf : carreaux et points, Seyès à l'interligne, isométrique, lignes, portée", () => {
    expect(latticeOf(grid([level("squares", 40, 30)]))).toEqual({ kind: "nodes-ortho", sx: 40, sy: 30, stepY: 30 });
    expect(latticeOf(grid([level("dots", 20)]))).toEqual({ kind: "nodes-ortho", sx: 20, sy: 20, stepY: 20 });
    expect(latticeOf(grid([level("seyes", 32, 32)]))).toEqual({ kind: "nodes-ortho", sx: 32, sy: 32, stepY: 8 });
    expect(latticeOf(grid([level("isometric", 40)]))).toEqual({ kind: "nodes-iso", s: 40 });
    expect(latticeOf(grid([level("lines", 0, 30, { originY: 5 })]))).toEqual({ kind: "rows", oy: 5, period: 30, offsets: [0] });
    expect(latticeOf(grid([level("music", 0, 10)]))).toEqual({ kind: "rows", oy: 0, period: 100, offsets: [0, 10, 20, 30, 40] });
  });
  it("latticeOf : null sans grille, sans aimant, niveaux sans aimant ou inconnus ; le pas le plus fin l'emporte, le premier à égalité (H-9)", () => {
    expect(latticeOf(null)).toBeNull();
    expect(latticeOf(grid([level("squares", 40)], false))).toBeNull();
    expect(latticeOf(grid([level("squares", 40, 40, { snap: false })]))).toBeNull();
    expect(latticeOf(grid([level("hexagones", 40)]))).toBeNull();
    expect(latticeOf(grid([level("squares", 80), level("squares", 20)]))).toMatchObject({ sx: 20 });
    expect(latticeOf(grid([level("squares", 20), level("isometric", 20)]))).toMatchObject({ kind: "nodes-ortho" });
  });
});

describe("grid-walk : découpage et fusion (D11)", () => {
  it("walk : carreaux, coin sur un nœud ; direction en cours d'abord, sinon la jambe la plus longue", () => {
    expect(walk([0, 0], [120, 40], ORTHO, null)).toEqual([[120, 0], [120, 40]]);
    expect(walk([0, 0], [40, 120], ORTHO, null)).toEqual([[0, 120], [40, 120]]);
    expect(walk([0, 0], [40, 120], ORTHO, [1, 0])).toEqual([[40, 0], [40, 120]]);
    expect(walk([0, 0], [120, 0], ORTHO, [0, 1])).toEqual([[120, 0]]);
    expect(walk([0, 0], [0, 0], ORTHO, null)).toEqual([]);
  });
  it("walk : cible hors du réseau retenu : segment droit (H-9)", () => {
    expect(walk([0, 0], [60, 20], ORTHO, null)).toEqual([[60, 20]]);
  });
  it("walk : isométrique, b1 − b2 en une jambe ; b1 puis b2 ; jambes de sens opposés : la diagonale et le reste", () => {
    closeTo(walk([0, 0], [2 * H, -S], ISO, null), [[2 * H, -S]]);
    closeTo(walk([0, 0], [H, 1.5 * S], ISO, null), [[H, S / 2], [H, 1.5 * S]]);
    closeTo(walk([0, 0], [H, 1.5 * S], ISO, [0, 1]), [[0, S], [H, 1.5 * S]]);
    closeTo(walk([0, 0], [H, -2.5 * S], ISO, null), [[0, -2 * S], [H, -2.5 * S]]);
  });
  it("walk : lignes et portée : le long de la ligne, puis vertical à x constant (x libre)", () => {
    expect(walk([10, 0], [77, 0], ROWS, null)).toEqual([[77, 0]]);
    expect(walk([10, 0], [77, 30], ROWS, [1, 0])).toEqual([[77, 0], [77, 30]]);
  });
  it("pushVertex : un sommet au changement de direction ; aligné : le dernier remplacé ; retour en arrière : effacé ; doublon ignoré", () => {
    let pts: Pt[] = [[0, 0]];
    for (const p of [[40, 0], [80, 0], [120, 0]] as Pt[]) pts = pushVertex(pts, p);
    expect(pts).toEqual([[0, 0], [120, 0]]);
    pts = pushVertex(pts, [120, 40]);
    expect(pts).toEqual([[0, 0], [120, 0], [120, 40]]);
    expect(pushVertex(pts, [120, 40])).toHaveLength(3);
    pts = pushVertex(pts, [120, 0]);
    expect(pts).toEqual([[0, 0], [120, 0]]);
    pts = pushVertex(pts, [80, 0]);
    expect(pts).toEqual([[0, 0], [80, 0]]);
    expect(pushVertex(pts, [0, 0])).toEqual([[0, 0]]);
  });
});

describe("grid-walk : pas du curseur-nœud (D30)", () => {
  it("carreaux : sx en horizontal, stepY en vertical (Seyès : l'interligne) ; n pas", () => {
    expect(step([0, 0], "right", ORTHO, 1)).toEqual([40, 0]);
    expect(step([0, 0], "left", ORTHO, 5)).toEqual([-200, 0]);
    expect(step([0, 0], "down", { kind: "nodes-ortho", sx: 32, sy: 32, stepY: 8 }, 1)).toEqual([0, 8]);
  });
  it("sans grille : 10 unités, Maj : 50", () => {
    expect(step([3, 4], "up", null, 1)).toEqual([3, 4 - FREE_STEP]);
    expect(step([3, 4], "right", null, 5)).toEqual([53, 4]);
  });
  it("isométrique : ↑ ↓ suivent b2 ; ← → changent de colonne en zigzag autour de la rangée de départ", () => {
    expect(step([0, 0], "up", ISO, 1)).toEqual([0, -S]);
    const p1 = step([0, 0], "right", ISO, 1, 0);
    closeTo([p1], [[H, S / 2]]);
    closeTo([step(p1, "right", ISO, 1, 0)], [[2 * H, 0]]);
    closeTo([step([0, 0], "left", ISO, 3, 0)], [[-3 * H, S / 2]]);
  });
  it("lignes et portée : ↑ ↓ à la ligne voisine, jamais bloqués sur la dernière ligne d'une portée ; ← → de l'interligne", () => {
    expect(step([0, 40], "down", STAFF, 1)).toEqual([0, 100]);
    expect(step([0, 100], "up", STAFF, 1)).toEqual([0, 40]);
    expect(step([0, 10], "down", STAFF, 2)).toEqual([0, 30]);
    expect(step([0, 10], "right", STAFF, 1)).toEqual([10, 10]);
    expect(step([0, 30], "down", ROWS, 1)).toEqual([0, 60]);
  });
});

describe("grid-walk : cases, aire, périmètre (D25, D26)", () => {
  it("casesOf : carreaux (pas X ≠ Y), Seyès en grands carreaux, isométrique ; null sur lignes, portée, sans grille", () => {
    expect(casesOf([0, 0], [120, 0], ORTHO)).toBe(3);
    expect(casesOf([0, 0], [80, 60], { kind: "nodes-ortho", sx: 40, sy: 30, stepY: 30 })).toBeCloseTo(2 * Math.SQRT2, 9);
    expect(casesOf([0, 0], [0, 8], { kind: "nodes-ortho", sx: 32, sy: 32, stepY: 8 })).toBe(0.25);
    expect(casesOf([0, 0], [2 * H, -S], ISO)).toBeCloseTo(2, 9);
    expect(casesOf([0, 0], [10, 0], ROWS)).toBeNull();
    expect(casesOf([0, 0], [10, 0], null)).toBeNull();
  });
  it("caseLabel : au centième, sans zéro final, virgule ; singulier sous 2", () => {
    expect(caseLabel(1, "case")).toBe("1 case");
    expect(caseLabel(3, "case")).toBe("3 cases");
    expect(caseLabel(0.25, "case")).toBe("0,25 case");
    expect(caseLabel(2 * Math.SQRT2, "case")).toBe("2,83 cases");
    expect(caseLabel(1.5, "case")).toBe("1,5 case");
    expect(caseLabel(2.999999, "case")).toBe("3 cases");
    expect(caseLabel(12, "triangle")).toBe("12 triangles");
  });
  it("S2 : escalier de trois marches : aire 6 cases, périmètre 12 cases", () => {
    expect(areaOf(STAIRS, ORTHO)).toBeCloseTo(6, 9);
    expect(perimeterOf(STAIRS, ORTHO)).toBeCloseTo(12, 9);
    expect(closedLabel(STAIRS, ORTHO)).toBe("Aire : 6 cases · Périmètre : 12 cases");
  });
  it("S6 : losange isométrique 2 × 2 (b2 et b1 − b2) : 8 triangles, périmètre 8 cases", () => {
    const R: Pt[] = [[4 * H, 160], [4 * H, 240], [6 * H, 200], [6 * H, 120]];
    expect(areaOf(R, ISO)).toBeCloseTo(8, 6);
    expect(closedLabel(R, ISO)).toBe("Aire : 8 triangles · Périmètre : 8 cases");
  });
  it("D26 : nœud papillon : aire tue, périmètre seul", () => {
    const BOW: Pt[] = [[40, 40], [120, 40], [40, 120], [120, 120]];
    expect(selfCrossing(BOW)).toBe(true);
    expect(selfCrossing(STAIRS)).toBe(false);
    expect(areaOf(BOW, ORTHO)).toBeNull();
    expect(closedLabel(BOW, ORTHO)).toBe("Périmètre : 9,66 cases");
  });
  it("D25 : lignes et portée, ou sans grille : aucune étiquette", () => {
    expect(closedLabel(STAIRS, ROWS)).toBeNull();
    expect(closedLabel(STAIRS, null)).toBeNull();
    expect(perimeterOf(STAIRS, null)).toBeNull();
  });
});
```

- [ ] **Étape 2 : lancer le test, constater l'échec**

Commande : `cd /Users/jeromedenis/.cache/tmp/og71-wt-T1/apps/web && ROOMBOARD_WASM_REQUIRED=1 nice -n 19 npx vitest run src/engine/tools/grid-walk.test.ts 2>&1 | tail -20`
Attendu : `FAIL`, avec « Failed to resolve import "./grid-walk" ».

- [ ] **Étape 3 : écrire le module** — `apps/web/src/engine/tools/grid-walk.ts`

```ts
/**
 * Tracé sur grille (OG71, D10, D11, D25, D26, D30, DA-2) : maille du niveau aimanté au pas le plus fin, découpage d'un
 * pas le long des lignes de la grille, fusion des sommets alignés, pas du curseur-nœud, cases, aire et périmètre. Module
 * pur : le nœud visé vient toujours du cœur (`magnetPoint`) ; ce module ne calcule jamais le nœud le plus proche.
 */
import type { GridLevel, GridView } from "../../core/api";

export type Pt = readonly [number, number];
export type Dir = "up" | "down" | "left" | "right";
/** Réseau d'accroche (D10), calqué sur `snap_level` (`crates/roomboard-core/src/grid.rs:295-311`) : nœuds à deux axes
 *  (carreaux, points, Seyès), nœuds isométriques, ou rangées où seul y accroche (lignes, portée). */
export type Lattice =
  | { readonly kind: "nodes-ortho"; readonly sx: number; readonly sy: number; readonly stepY: number }
  | { readonly kind: "nodes-iso"; readonly s: number }
  | { readonly kind: "rows"; readonly oy: number; readonly period: number; readonly offsets: readonly number[] };
type Rows = Extract<Lattice, { kind: "rows" }>;

/** D30 : sans grille, pas du curseur-nœud en unités de page (Maj : 5 pas). */
export const FREE_STEP = 10;
const EPS = 1e-6;
const ISO_H = Math.sqrt(3) / 2;

const near = (u: number, v: number): boolean => Math.abs(u - v) <= EPS * Math.max(1, Math.abs(u), Math.abs(v));
export const samePt = (a: Pt, b: Pt): boolean => near(a[0], b[0]) && near(a[1], b[1]);
const isInt = (v: number): boolean => Math.abs(v - Math.round(v)) <= EPS;
const len = (v: Pt): number => Math.hypot(v[0], v[1]);
const positive = (v: number): boolean => Number.isFinite(v) && v > 0;

/** Pas le plus fin d'un niveau aimanté, ou null s'il n'accroche rien (type inconnu, pas invalide). */
function pitchOf(l: GridLevel): number | null {
  const { kind, spacingX: sx, spacingY: sy } = l;
  if (kind === "squares" || kind === "dots") return positive(sx) && positive(sy) ? Math.min(sx, sy) : null;
  if (kind === "seyes") return positive(sx) && positive(sy) ? Math.min(sx, sy / 4) : null;
  if (kind === "isometric") return positive(sx) ? sx : null;
  if (kind === "lines" || kind === "music") return positive(sy) ? sy : null;
  return null;
}

function latticeOfLevel(l: GridLevel): Lattice {
  const { kind, spacingX: sx, spacingY: sy, originY: oy } = l;
  if (kind === "isometric") return { kind: "nodes-iso", s: sx };
  if (kind === "lines") return { kind: "rows", oy, period: sy, offsets: [0] };
  if (kind === "music") return { kind: "rows", oy, period: 10 * sy, offsets: [0, sy, 2 * sy, 3 * sy, 4 * sy] };
  return { kind: "nodes-ortho", sx, sy, stepY: kind === "seyes" ? sy / 4 : sy };
}

/** D10, H-9 : grille aimantée, niveaux aimantés d'un type connu, le pas le plus fin (le premier à égalité) ; sinon null. */
export function latticeOf(grid: GridView | null | undefined): Lattice | null {
  if (!grid || !grid.snap) return null;
  let best: GridLevel | null = null;
  let bestPitch = Number.POSITIVE_INFINITY;
  for (const l of grid.levels) {
    if (!l.snap) continue;
    const p = pitchOf(l);
    if (p !== null && p < bestPitch) {
      best = l;
      bestPitch = p;
    }
  }
  return best === null ? null : latticeOfLevel(best);
}

/** Jambes du vecteur `v` le long des directions de la maille, ou null si `v` sort du réseau (H-9). */
function legsOf(v: Pt, l: Lattice): Pt[] | null {
  const [dx, dy] = v;
  if (l.kind === "nodes-ortho") {
    if (!isInt(dx / l.sx) || !isInt(dy / l.stepY)) return null;
    return near(dx, 0) || near(dy, 0) ? [v] : [[dx, 0], [0, dy]];
  }
  if (l.kind === "nodes-iso") {
    // Base du cœur (`grid.rs:256-290`) : b1 = (s·√3/2, s/2), b2 = (0, s) ; troisième direction b1 − b2.
    const h = l.s * ISO_H;
    const a0 = dx / h;
    const b0 = (dy - (a0 * l.s) / 2) / l.s;
    if (!isInt(a0) || !isInt(b0)) return null;
    const a = Math.round(a0);
    const b = Math.round(b0);
    const d1 = (k: number): Pt => [k * h, (k * l.s) / 2];
    const d2 = (k: number): Pt => [0, k * l.s];
    if (a === 0 || b === 0 || a * b > 0) return [d1(a), d2(b)].filter((u) => !samePt(u, [0, 0]));
    const m = Math.sign(a) * Math.min(Math.abs(a), Math.abs(b));
    const diag: Pt = [m * h, (-m * l.s) / 2];
    const ra = a - m;
    const rb = b + m;
    return ra !== 0 ? [diag, d1(ra)] : rb !== 0 ? [diag, d2(rb)] : [diag];
  }
  // Rangées : x libre le long de la ligne, changement de ligne à x constant (`grid.rs:301`, `:306`).
  return near(dx, 0) || near(dy, 0) ? [v] : [[dx, 0], [0, dy]];
}

/** `u` va dans le sens de `d` (même direction, même sens). */
const along = (u: Pt, d: Pt): boolean => Math.abs(u[0] * d[1] - u[1] * d[0]) <= EPS * len(u) * len(d) && u[0] * d[0] + u[1] * d[1] > 0;

/**
 * D11 : trajet tête → cible le long des lignes de la grille, coin compris : `[coin, cible]`, `[cible]` (une jambe, ou
 * cible hors du réseau retenu, H-9), ou `[]` (cible = tête). La direction en cours (`dir`, sens du dernier côté) est
 * prolongée d'abord ; sinon la jambe la plus longue part la première (la première à égalité).
 */
export function walk(head: Pt, target: Pt, l: Lattice, dir: Pt | null): Pt[] {
  if (samePt(head, target)) return [];
  const legs = legsOf([target[0] - head[0], target[1] - head[1]], l);
  if (legs === null || legs.length < 2) return [target];
  const a = legs[0]!;
  const b = legs[1]!;
  const first = dir !== null && along(a, dir) ? a : dir !== null && along(b, dir) ? b : len(b) > len(a) ? b : a;
  return [[head[0] + first[0], head[1] + first[1]], target];
}

const collinear = (a: Pt, b: Pt, c: Pt): boolean => {
  const u: Pt = [b[0] - a[0], b[1] - a[1]];
  const v: Pt = [c[0] - b[0], c[1] - b[1]];
  return Math.abs(u[0] * v[1] - u[1] * v[0]) <= EPS * len(u) * len(v);
};

/** D11 : ajoute `p` ; égal au dernier : ignoré ; aligné avec les deux derniers : le dernier est retiré d'abord (un retour en
 *  arrière efface, jusqu'à l'avant-dernier). Rend un tableau neuf. */
export function pushVertex(pts: readonly Pt[], p: Pt): Pt[] {
  const out = [...pts];
  const tail = out[out.length - 1];
  if (tail !== undefined && samePt(tail, p)) return out;
  const prev = out[out.length - 2];
  if (prev !== undefined && tail !== undefined && collinear(prev, tail, p)) {
    out.pop();
    if (samePt(prev, p)) return out;
  }
  out.push(p);
  return out;
}

const rowStepX = (l: Rows): number => (l.offsets.length > 1 ? l.offsets[1]! - l.offsets[0]! : l.period);

/** Ligne voisine de `y` dans le sens `sgn` (portées comprises : on passe de la dernière ligne à la portée suivante). */
function nextRow(l: Rows, y: number, sgn: number): number {
  const tol = EPS * Math.max(1, Math.abs(y));
  const k = Math.floor((y - l.oy) / l.period);
  let best: number | null = null;
  for (const kk of [k - 1, k, k + 1]) {
    for (const o of l.offsets) {
      const c = l.oy + kk * l.period + o;
      if (sgn > 0 ? c > y + tol && (best === null || c < best) : c < y - tol && (best === null || c > best)) best = c;
    }
  }
  return best ?? y;
}

/**
 * D30 : cible du curseur-nœud, avant `magnetPoint` : `n` pas dans la direction `dir`. Carreaux : `sx` et `stepY`
 * (Seyès : l'interligne). Isométrique : ↑ ↓ suivent b2, ← → changent de colonne en zigzag entre la rangée de départ
 * `row` et `row + s/2`. Rangées : ↑ ↓ à la ligne voisine, ← → de l'interligne. Sans grille : `FREE_STEP` unités.
 */
export function step(p: Pt, dir: Dir, l: Lattice | null, n: number, row: number = p[1]): Pt {
  const sgn = dir === "left" || dir === "up" ? -1 : 1;
  const horizontal = dir === "left" || dir === "right";
  if (l === null) return horizontal ? [p[0] + sgn * FREE_STEP * n, p[1]] : [p[0], p[1] + sgn * FREE_STEP * n];
  if (l.kind === "nodes-ortho") return horizontal ? [p[0] + sgn * l.sx * n, p[1]] : [p[0], p[1] + sgn * l.stepY * n];
  if (l.kind === "nodes-iso") {
    if (!horizontal) return [p[0], p[1] + sgn * l.s * n];
    let x = p[0];
    let y = p[1];
    for (let i = 0; i < n; i++) {
      x += sgn * l.s * ISO_H;
      y = near(y, row) ? row + l.s / 2 : row;
    }
    return [x, y];
  }
  if (horizontal) return [p[0] + sgn * rowStepX(l) * n, p[1]];
  let y = p[1];
  for (let i = 0; i < n; i++) y = nextRow(l, y, sgn);
  return [p[0], y];
}

/** D25 : longueur en cases ; null sur lignes et portée (x libre) et sans grille. */
export function casesOf(a: Pt, b: Pt, l: Lattice | null): number | null {
  if (l === null || l.kind === "rows") return null;
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  return l.kind === "nodes-ortho" ? Math.hypot(dx / l.sx, dy / l.sy) : Math.hypot(dx, dy) / l.s;
}

/** D26 : deux côtés non voisins se croisent strictement (nœud papillon) ; O(n²), n ≤ 514. */
export function selfCrossing(pts: readonly Pt[]): boolean {
  const n = pts.length;
  if (n < 4) return false;
  const scale = Math.max(1, ...pts.map((p) => Math.max(Math.abs(p[0]), Math.abs(p[1]))));
  const tol = EPS * scale * scale;
  const side = (a: Pt, b: Pt, c: Pt): number => {
    const o = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    return Math.abs(o) <= tol ? 0 : Math.sign(o);
  };
  for (let i = 0; i < n; i++) {
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      const a = pts[i]!;
      const b = pts[(i + 1) % n]!;
      const c = pts[j]!;
      const d = pts[(j + 1) % n]!;
      if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) return true;
    }
  }
  return false;
}

/** D26 : aire (lacet, valeur absolue) en cases, en triangles de côté `s` en isométrique ; null sur rangées, sans
 *  grille, sous 3 sommets ou si la forme se croise (le lacet y soustrait les lobes). */
export function areaOf(pts: readonly Pt[], l: Lattice | null): number | null {
  if (l === null || l.kind === "rows" || pts.length < 3 || selfCrossing(pts)) return null;
  let twice = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i]!;
    const q = pts[(i + 1) % pts.length]!;
    twice += p[0] * q[1] - q[0] * p[1];
  }
  const raw = Math.abs(twice) / 2;
  return l.kind === "nodes-ortho" ? raw / (l.sx * l.sy) : raw / ((Math.sqrt(3) / 4) * l.s * l.s);
}

/** D26 : périmètre en cases, côté de fermeture compris ; null sur rangées et sans grille. */
export function perimeterOf(pts: readonly Pt[], l: Lattice | null): number | null {
  if (l === null || l.kind === "rows" || pts.length < 2) return null;
  let total = 0;
  for (let i = 0; i < pts.length; i++) total += casesOf(pts[i]!, pts[(i + 1) % pts.length]!, l) ?? 0;
  return total;
}

/** D25 : arrondi au centième, sans zéro final, virgule française ; pluriel à partir de 2 (« 1,5 case », « 2 cases »). */
export function caseLabel(n: number, unit: "case" | "triangle"): string {
  const r = Math.round(n * 100) / 100;
  return `${String(r).replace(".", ",")} ${unit}${Math.abs(r) >= 2 ? "s" : ""}`;
}

/** D26 : « Aire : N cases · Périmètre : M cases » (triangles en isométrique) ; périmètre seul si la forme se croise ;
 *  null sur lignes, portée et sans grille. */
export function closedLabel(pts: readonly Pt[], l: Lattice | null): string | null {
  const per = perimeterOf(pts, l);
  if (per === null || l === null) return null;
  const perimeter = `Périmètre : ${caseLabel(per, "case")}`;
  const area = areaOf(pts, l);
  return area === null ? perimeter : `Aire : ${caseLabel(area, l.kind === "nodes-iso" ? "triangle" : "case")} · ${perimeter}`;
}
```

- [ ] **Étape 4 : relancer le test, constater le succès**

Commande : `cd /Users/jeromedenis/.cache/tmp/og71-wt-T1/apps/web && ROOMBOARD_WASM_REQUIRED=1 nice -n 19 npx vitest run src/engine/tools/grid-walk.test.ts 2>&1 | tail -20`
Attendu : `Test Files  1 passed (1)`, `Tests  17 passed (17)`. Puis le typecheck : `cd /Users/jeromedenis/.cache/tmp/og71-wt-T1/apps/web && npx tsc --noEmit 2>&1 | tail -20`, sans sortie.

- [ ] **Étape 5 : commit**

```bash
git -C /Users/jeromedenis/.cache/tmp/og71-wt-T1 add apps/web/src/engine/tools/grid-walk.ts
git -C /Users/jeromedenis/.cache/tmp/og71-wt-T1 add apps/web/src/engine/tools/grid-walk.test.ts
git -C /Users/jeromedenis/.cache/tmp/og71-wt-T1 commit --author="jejeasterix <jejeasterix@users.noreply.github.com>" -m "feat(trace): grid lattice, walk, merge, cases and area for the grid trace tool (OG71)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

<a id="tache-t2"></a>
### Tâche T2 — Calque du Tracé et « + » des milieux (rendu)

**Objectif :** le calque d'édition porte l'habillage du Tracé (`EditOverlay.trace`), peint par un module neuf,
`render/trace-paint.ts`. Il comprend l'anneau violet sur le nœud visé, la pastille témoin 72 px au-dessus du doigt, le
halo vert sur le premier sommet et le segment élastique (D22, D23). Les poignées de milieu de « Modifier les points »
sont dessinées en « + » (D32).

**Fichiers :**
- Modifier : `apps/web/src/engine/render/overlay.ts` (interface `EditOverlay`, `mergeOverlays`, `isEmptyOverlay`, lignes 37-86)
- Créer : `apps/web/src/engine/render/trace-paint.ts`
- Modifier : `apps/web/src/engine/render/canvas2d.ts` (import ligne 22 ; dernière ligne de `paintOverlayChrome`, vers la ligne 842 ; boucle des poignées de `paintLineChrome`, lignes 883-895)
- Créer : `apps/web/src/engine/render/trace-paint.test.ts`
- Modifier : `apps/web/src/engine/render/canvas2d.test.ts` (le test « calque : poignées de points, surlignage avec 4 ancres, quatre « + » », lignes 1843-1858 ; deux tests neufs)
- Modifier : `apps/web/src/engine/render/overlay.test.ts` (un test neuf)

**Interfaces :**
- Produit :
  - `export interface TraceOverlay { readonly ring: { readonly x: number; readonly y: number; readonly r: number }; readonly witness: { readonly x: number; readonly y: number } | null; readonly halo: { readonly x: number; readonly y: number } | null; readonly elastic: readonly [number, number, number, number] | null }`. Les coordonnées sont en monde ; `r` est en px d'écran ; `witness` est le point du doigt, et la pastille est peinte 72 px d'écran au-dessus.
  - `EditOverlay.trace?: TraceOverlay`
  - `export function paintTrace(ctx: CanvasRenderingContext2D, t: TraceOverlay, zoom: number): void`
  - constantes `TRACE_RING_COLOR = "#6044EB"`, `TRACE_HALO_COLOR = "#27AE60"`, `TRACE_HALO_FILL`, `WITNESS_OFFSET_PX = 72`, `WITNESS_RADIUS_PX = 10`, `HALO_RADIUS_PX = 18`
- Consommé par : T5 (`TraceOverlay`, `EditOverlay.trace`).
- Réutilise : `apps/web/src/engine/render/overlay.ts:37` — étendre `EditOverlay` d'un champ `trace?: TraceOverlay`, porté par `mergeOverlays` et `isEmptyOverlay`.
- Réutilise : `apps/web/src/engine/render/canvas2d.ts:883-895` (calque d'édition) — `paintTrace(ctx: CanvasRenderingContext2D, t: TraceOverlay, zoom: number): void` dans le module neuf `render/trace-paint.ts`, appelé en une ligne. Aucun peintre d'anneau n'existe : la recherche de `ring|halo|anneau` ne trouve rien.

**Test et commande bornée :**
`cd /Users/jeromedenis/.cache/tmp/og71-wt-T2/apps/web && ROOMBOARD_WASM_REQUIRED=1 nice -n 19 npx vitest run src/engine/render/trace-paint.test.ts src/engine/render/canvas2d.test.ts src/engine/render/overlay.test.ts src/engine/render/webgl2.test.ts 2>&1 | tail -20`
Preuve : `Test Files  4 passed (4)`, et les noms « paintTrace (OG71, D22, D23) », « OG71 (D32) » et « OG71 : trace porté »
présents avec `--reporter=verbose`. Typecheck sans sortie.

**Contraintes (recopiées de Global Constraints) :**
- GC-1 — Machine : le Mac pour l'écriture et les tests unitaires. Tests : `cd <worktree>/apps/web && ROOMBOARD_WASM_REQUIRED=1 nice -n 19 npx vitest run <fichiers> 2>&1 | tail -20`. Typecheck : `cd <worktree>/apps/web && npx tsc --noEmit 2>&1 | tail -20` (aucune sortie, code 0).
- GC-2 — Worktree de la tâche : `/Users/jeromedenis/.cache/tmp/og71-wt-T<n>`, branche `feat/og71-grille-trace--T<n>`. Les modules Wasm ne sont pas suivis par git : on les copie depuis `/Users/jeromedenis/projets/roomboard-og71/apps/web/src/wasm` et `.../wasm-formats`, puis on lance `pnpm install --frozen-lockfile` à la racine du worktree.
- GC-3 — Aucun changement au Rust, au Wasm, au format, aux commandes du cœur ni à la CLI (D34). Aucun fichier touché sous `crates/` ni `apps/cli/`, et `scripts/essais/cli-essai.mjs` reste tel quel.
- GC-4 — Commits : auteur `jejeasterix <jejeasterix@users.noreply.github.com>`, message en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Les fichiers s'ajoutent un par un (jamais `git add -A`, `git add .` ni `git commit -a`). Aucun `--force`, aucun tag, aucune release.
- GC-5 — Le tactile d'abord : cibles d'au moins 48 px, appui long au lieu du clic droit, événements de pointeur (jamais le glisser HTML5). Chaque geste a son équivalent au clavier. Icônes Lucide fines (trait 1,5, `ICON_VIEWBOX`) ; couleurs et rayons par les jetons `--rf-*` de `docs/design/charte.md`.
- GC-6 — Aucun seuil changé, aucun test désactivé ni sauté. Une assertion existante ne change que là où la section le dit (effet voulu par une décision du cadrage), et le rapport la cite.
- GC-7 — Le comportement ne change pas hors de la zone. L'empreinte S6 (`src/engine/zone-s6-banc.test.ts`, `S6_EMPREINTE_AFC2D8B`) reste verte ; si elle bouge, la relever et le dire au rapport.
- GC-8 — D'autres chantiers touchent les mêmes fichiers (PR 82, 84, 85, 86) : ne toucher que les lignes nommées par la section, sans aucun reformatage.
- GC-9 — Commentaires du code en français, identifiants en anglais, comme le reste du dépôt. Chaque bloc neuf cite sa décision (`OG71 (Dn)`).
- GC-11 — Rapport de la tâche : une ligne `Réutilisation : appelé <module>` ou `Réutilisation : écart — <pourquoi>` pour chaque ligne `Réutilise :` de la section.

**Interdits :** écrire du texte sur le canevas (netteté, § 10 ; l'étiquette est en DOM, T3) ; toucher `webgl2.ts` ;
changer le dessin des poignées de sommet, des ancres ou des « + » de copie liée.

**Effet de bord voulu (GC-6) :** dans `canvas2d.test.ts`, le test « calque : poignées de points, surlignage avec 4
ancres, quatre « + » » change deux assertions, parce que la poignée de milieu passe d'un disque de 8 px à un « + » de
28 px (D32, effet de bord « Les poignées de milieu sont dessinées en « + » »). Le rapport cite ce changement.

**Terminé quand :** les quatre fichiers de test passent, tsc est vide, le commit est fait, et les deux lignes
`Réutilisation` figurent au rapport.

**Étapes :**

- [ ] **Étape 0 : worktree (si l'orchestrateur ne l'a pas créé)**

```bash
git -C /Users/jeromedenis/projets/roomboard-og71 worktree add /Users/jeromedenis/.cache/tmp/og71-wt-T2 -b feat/og71-grille-trace--T2 feat/og71-grille-trace
cp -R /Users/jeromedenis/projets/roomboard-og71/apps/web/src/wasm /Users/jeromedenis/projets/roomboard-og71/apps/web/src/wasm-formats /Users/jeromedenis/.cache/tmp/og71-wt-T2/apps/web/src/
cd /Users/jeromedenis/.cache/tmp/og71-wt-T2 && pnpm install --frozen-lockfile 2>&1 | tail -3
```

- [ ] **Étape 1 : écrire les tests qui échouent**

`apps/web/src/engine/render/trace-paint.test.ts` :

```ts
import { describe, expect, it } from "vitest";
import { asCtx, FakeCtx } from "./fake-ctx";
import { HALO_RADIUS_PX, paintTrace, TRACE_HALO_COLOR, TRACE_RING_COLOR, WITNESS_OFFSET_PX, WITNESS_RADIUS_PX } from "./trace-paint";

/** Faux contexte qui garde les arcs (centre, rayon). */
class ArcCtx extends FakeCtx {
  readonly arcs: [number, number, number][] = [];
  arc(x: number, y: number, r: number): void {
    this.arcs.push([x, y, r]);
    this.log.push(`arc ${x},${y},${r}`);
  }
}

describe("paintTrace (OG71, D22, D23)", () => {
  it("anneau violet sur le nœud visé, rayon en px d'écran (zoom 2)", () => {
    const c = new ArcCtx();
    paintTrace(asCtx(c), { ring: { x: 40, y: 80, r: 12 }, witness: null, halo: null, elastic: null }, 2);
    expect(c.arcs).toEqual([[40, 80, 6]]);
    expect(c.log).toContain(`stroke ${TRACE_RING_COLOR} 1`);
  });
  it("au doigt : pastille témoin 72 px d'écran au-dessus du contact, reliée à l'anneau", () => {
    const c = new ArcCtx();
    paintTrace(asCtx(c), { ring: { x: 40, y: 80, r: 28 }, witness: { x: 50, y: 90 }, halo: null, elastic: null }, 1);
    expect(c.arcs).toContainEqual([50, 90 - WITNESS_OFFSET_PX, WITNESS_RADIUS_PX]);
    expect(c.arcs).toContainEqual([50, 90 - WITNESS_OFFSET_PX, 3]);
    expect(c.path).toContainEqual(["M", 50, 90 - WITNESS_OFFSET_PX + WITNESS_RADIUS_PX]);
    expect(c.path).toContainEqual(["L", 40, 80 - 28]);
  });
  it("halo vert sur le premier sommet ; segment élastique en tirets", () => {
    const c = new ArcCtx();
    paintTrace(asCtx(c), { ring: { x: 0, y: 0, r: 12 }, witness: null, halo: { x: 0, y: 0 }, elastic: [0, 0, 120, 40] }, 1);
    expect(c.arcs).toContainEqual([0, 0, HALO_RADIUS_PX]);
    expect(c.log).toContain(`stroke ${TRACE_HALO_COLOR} 2`);
    expect(c.log).toContain("setLineDash 6,4");
    expect(c.path).toEqual(expect.arrayContaining([["M", 0, 0], ["L", 120, 40]]));
  });
});
```

Dans `apps/web/src/engine/render/canvas2d.test.ts`, test « calque : poignées de points, surlignage avec 4 ancres,
quatre « + » », remplacer :

```ts
    // 3 poignées + 4 ancres + 4 « + » = 11 disques.
    expect(c.arcs).toHaveLength(11);
    expect(c.arcs.filter((a) => a[2] === 5)).toHaveLength(2);
    expect(c.arcs.filter((a) => a[2] === 4)).toHaveLength(1 + 4);
    expect(c.arcs.filter((a) => a[2] === 14)).toHaveLength(4);
```

par :

```ts
    // 3 poignées + 4 ancres + 4 « + » = 11 disques ; OG71 (D32) : le milieu est un « + » de 28 px, comme les copies liées.
    expect(c.arcs).toHaveLength(11);
    expect(c.arcs.filter((a) => a[2] === 5)).toHaveLength(2);
    expect(c.arcs.filter((a) => a[2] === 4)).toHaveLength(4);
    expect(c.arcs.filter((a) => a[2] === 14)).toHaveLength(1 + 4);
```

puis ajouter, dans le même `describe`, juste après ce test :

```ts
  it("OG71 (D32) : poignée de milieu dessinée en « + » : disque de 28 px, signe de 12 px", () => {
    const c = new PathCtx();
    const src = { element: () => null, outline: () => null } as unknown as SceneSource;
    const r = new Canvas2DRenderer(asCtx(c), asCtx(new FakeCtx()), src, { makePath: () => new FakePath() as unknown as Path2D });
    r.drawScene({ id: "p", elementIds: [] }, IDENTITY, new Set(), { ...EMPTY_OVERLAY, points: [{ x: 25, y: 0, kind: "mid", selected: false }] });
    expect(c.arcs).toEqual([[25, 0, 14]]);
    expect(c.calls).toEqual(expect.arrayContaining(["move 19,0", "line 31,0", "move 25,-6", "line 25,6"]));
  });
  it("OG71 (D22) : le calque du Tracé est peint par paintTrace, au-dessus du chrome", () => {
    const c = new PathCtx();
    const src = { element: () => null, outline: () => null } as unknown as SceneSource;
    const r = new Canvas2DRenderer(asCtx(c), asCtx(new FakeCtx()), src, { makePath: () => new FakePath() as unknown as Path2D });
    r.drawScene({ id: "p", elementIds: [] }, IDENTITY, new Set(), { ...EMPTY_OVERLAY, trace: { ring: { x: 10, y: 20, r: 12 }, witness: null, halo: null, elastic: null } });
    expect(c.arcs).toContainEqual([10, 20, 12]);
  });
```

Dans `apps/web/src/engine/render/overlay.test.ts`, ajouter (en important `EMPTY_OVERLAY`, `isEmptyOverlay` et
`mergeOverlays` depuis `./overlay` s'ils ne le sont pas déjà) :

```ts
describe("OG71 : calque du Tracé", () => {
  it("OG71 : trace porté par mergeOverlays ; un calque au seul trace n'est pas vide", () => {
    const t = { ring: { x: 1, y: 2, r: 12 }, witness: null, halo: null, elastic: null };
    expect(mergeOverlays([{ ...EMPTY_OVERLAY, trace: t }, { ...EMPTY_OVERLAY, frame: { x0: 0, y0: 0, x1: 1, y1: 1 } }]).trace).toEqual(t);
    expect(isEmptyOverlay({ ...EMPTY_OVERLAY, trace: t })).toBe(false);
    expect(isEmptyOverlay(EMPTY_OVERLAY)).toBe(true);
  });
});
```

- [ ] **Étape 2 : lancer les tests, constater l'échec**

Commande : `cd /Users/jeromedenis/.cache/tmp/og71-wt-T2/apps/web && ROOMBOARD_WASM_REQUIRED=1 nice -n 19 npx vitest run src/engine/render/trace-paint.test.ts src/engine/render/canvas2d.test.ts src/engine/render/overlay.test.ts 2>&1 | tail -20`
Attendu : `FAIL`. `trace-paint` est introuvable ; dans `canvas2d.test.ts`, « attendu 4, reçu 5 » sur les disques de
rayon 4.

- [ ] **Étape 3 : `overlay.ts`**

Après l'interface `LinkHandle` (ligne 35), ajouter :

```ts
/** OG71 (D22, D23) : habillage du Tracé sur grille, en monde ; rayon de l'anneau en px d'écran. `witness` : point du
 *  doigt, la pastille témoin est peinte 72 px d'écran au-dessus ; `halo` : premier sommet quand la forme peut se fermer. */
export interface TraceOverlay {
  readonly ring: { readonly x: number; readonly y: number; readonly r: number };
  readonly witness: { readonly x: number; readonly y: number } | null;
  readonly halo: { readonly x: number; readonly y: number } | null;
  readonly elastic: readonly [number, number, number, number] | null;
}
```

Dans `EditOverlay`, après `readonly links?: readonly LinkHandle[];`, ajouter :

```ts
  /** OG71 : anneau, pastille témoin, halo et segment élastique du Tracé sur grille. */
  readonly trace?: TraceOverlay;
```

Dans `mergeOverlays`, après `const links = present.flatMap((p) => p.links ?? []);`, ajouter
`const trace = present.find((p) => p.trace)?.trace;`. Après `...(links.length > 0 ? { links } : {}),`, ajouter
`...(trace ? { trace } : {}),`.

Dans `isEmptyOverlay`, remplacer `(o.points?.length ?? 0) === 0 && !o.bind && (o.links?.length ?? 0) === 0;` par
`(o.points?.length ?? 0) === 0 && !o.bind && (o.links?.length ?? 0) === 0 && !o.trace;`.

- [ ] **Étape 4 : créer `apps/web/src/engine/render/trace-paint.ts`**

```ts
/**
 * Habillage du Tracé sur grille (OG71, D22, D23) : anneau violet sur le nœud visé, pastille témoin 72 px au-dessus du
 * doigt reliée au nœud par un filet, halo vert sur le premier sommet, segment élastique en tirets. Coordonnées monde,
 * tailles en px d'écran (`zoom`). Couleurs de la charte (`docs/design/charte.md:18`, `:32`) : `--rf-violet-600`,
 * `--rf-success`. Aucun texte sur le canevas (netteté, § 10) : l'étiquette est en DOM (`ui/trace-hud.ts`).
 */
import type { TraceOverlay } from "./overlay";

export const TRACE_RING_COLOR = "#6044EB";
export const TRACE_HALO_COLOR = "#27AE60";
export const TRACE_HALO_FILL = "rgba(39, 174, 96, 0.2)";
export const WITNESS_OFFSET_PX = 72;
export const WITNESS_RADIUS_PX = 10;
export const HALO_RADIUS_PX = 18;
const WITNESS_FILL = "#ffffff";

export function paintTrace(ctx: CanvasRenderingContext2D, t: TraceOverlay, zoom: number): void {
  const px = 1 / zoom;
  const disc = (x: number, y: number, r: number): void => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
  };
  ctx.save();
  ctx.setLineDash([]);
  if (t.elastic) {
    const [x0, y0, x1, y1] = t.elastic;
    ctx.strokeStyle = TRACE_RING_COLOR;
    ctx.lineWidth = 1.5 * px;
    ctx.setLineDash([6 * px, 4 * px]);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (t.halo) {
    ctx.fillStyle = TRACE_HALO_FILL;
    ctx.strokeStyle = TRACE_HALO_COLOR;
    ctx.lineWidth = 2 * px;
    disc(t.halo.x, t.halo.y, HALO_RADIUS_PX * px);
    ctx.fill();
    ctx.stroke();
  }
  ctx.strokeStyle = TRACE_RING_COLOR;
  ctx.lineWidth = 2 * px;
  disc(t.ring.x, t.ring.y, t.ring.r * px);
  ctx.stroke();
  if (t.witness) {
    // D23 : pastille au-dessus du doigt, qui reste visible ; un filet la relie au haut de l'anneau.
    const wy = t.witness.y - WITNESS_OFFSET_PX * px;
    ctx.lineWidth = px;
    ctx.beginPath();
    ctx.moveTo(t.witness.x, wy + WITNESS_RADIUS_PX * px);
    ctx.lineTo(t.ring.x, t.ring.y - t.ring.r * px);
    ctx.stroke();
    ctx.fillStyle = WITNESS_FILL;
    ctx.lineWidth = 2 * px;
    disc(t.witness.x, wy, WITNESS_RADIUS_PX * px);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = TRACE_RING_COLOR;
    disc(t.witness.x, wy, 3 * px);
    ctx.fill();
  }
  ctx.restore();
}
```

- [ ] **Étape 5 : `canvas2d.ts`**

Ajouter l'import après la ligne 22 (`import { EMPTY_OVERLAY, type EditOverlay } from "./overlay";`) :
`import { paintTrace } from "./trace-paint";`.

Dans `paintOverlayChrome`, remplacer la dernière ligne `this.paintLineChrome(ctx, o, px);` par :

```ts
    this.paintLineChrome(ctx, o, px);
    // OG71 (D22) : anneau, pastille témoin, halo et élastique du Tracé, au-dessus du chrome des lignes.
    if (o.trace) paintTrace(ctx, o.trace, zoom);
```

Dans `paintLineChrome`, remplacer la boucle des poignées :

```ts
      for (const p of o.points) {
        const mid = p.kind === "mid";
        ctx.globalAlpha = mid ? 0.5 : 1;
        ctx.fillStyle = p.selected ? SELECTION_COLOR : HANDLE_FILL;
        disc(p.x, p.y, mid ? 8 : 10);
        ctx.fill();
        ctx.stroke();
      }
```

par :

```ts
      for (const p of o.points) {
        ctx.globalAlpha = 1;
        if (p.kind === "mid") {
          // OG71 (D32) : milieu en « + », dans le style du « + » des copies liées (disque de 28 px, signe de 12 px à 1,5 px).
          ctx.fillStyle = HANDLE_FILL;
          ctx.lineWidth = px;
          disc(p.x, p.y, 28);
          ctx.fill();
          ctx.stroke();
          ctx.lineWidth = 1.5 * px;
          ctx.beginPath();
          ctx.moveTo(p.x - 6 * px, p.y);
          ctx.lineTo(p.x + 6 * px, p.y);
          ctx.moveTo(p.x, p.y - 6 * px);
          ctx.lineTo(p.x, p.y + 6 * px);
          ctx.stroke();
          ctx.lineWidth = px;
          continue;
        }
        ctx.fillStyle = p.selected ? SELECTION_COLOR : HANDLE_FILL;
        disc(p.x, p.y, 10);
        ctx.fill();
        ctx.stroke();
      }
```

Mettre à jour le commentaire de `paintLineChrome` (« milieu de 8 px à demi-opacité ») en « milieu en « + » de 28 px
(OG71, D32) ».

- [ ] **Étape 6 : relancer les tests, constater le succès**

Commande : `cd /Users/jeromedenis/.cache/tmp/og71-wt-T2/apps/web && ROOMBOARD_WASM_REQUIRED=1 nice -n 19 npx vitest run src/engine/render/trace-paint.test.ts src/engine/render/canvas2d.test.ts src/engine/render/overlay.test.ts src/engine/render/webgl2.test.ts 2>&1 | tail -20`
Attendu : `Test Files  4 passed (4)`. Puis le typecheck : `cd /Users/jeromedenis/.cache/tmp/og71-wt-T2/apps/web && npx tsc --noEmit 2>&1 | tail -20`, sans sortie.

- [ ] **Étape 7 : commit**

```bash
git -C /Users/jeromedenis/.cache/tmp/og71-wt-T2 add apps/web/src/engine/render/overlay.ts
git -C /Users/jeromedenis/.cache/tmp/og71-wt-T2 add apps/web/src/engine/render/trace-paint.ts
git -C /Users/jeromedenis/.cache/tmp/og71-wt-T2 add apps/web/src/engine/render/canvas2d.ts
git -C /Users/jeromedenis/.cache/tmp/og71-wt-T2 add apps/web/src/engine/render/trace-paint.test.ts
git -C /Users/jeromedenis/.cache/tmp/og71-wt-T2 add apps/web/src/engine/render/canvas2d.test.ts
git -C /Users/jeromedenis/.cache/tmp/og71-wt-T2 add apps/web/src/engine/render/overlay.test.ts
git -C /Users/jeromedenis/.cache/tmp/og71-wt-T2 commit --author="jejeasterix <jejeasterix@users.noreply.github.com>" -m "feat(trace): trace overlay painter and plus-shaped mid handles (OG71)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

<a id="tache-t3"></a>
### Tâche T3 — Icônes en DOM (`iconElement`) et HUD du Tracé

**Objectif :** extraire de `cell-menu.ts` le constructeur d'icône SVG en DOM pour en faire `iconElement` dans
`ui/icons.ts`, ajouter l'icône Lucide `waypoints` (D21), puis construire le HUD du Tracé. Le HUD compte deux boutons
flottants de 48 px, icônes seules (« Retirer le dernier point », « Terminer »), et une étiquette vive en
`aria-live="polite"`, posée et bornée au conteneur par `placeCellMenu` (D24, DA-4).

**Fichiers :**
- Modifier : `apps/web/src/ui/icons.ts` (entrée `waypoints` après `magnet`, ligne 83 ; `iconElement` en fin de fichier)
- Modifier : `apps/web/src/ui/cell-menu.ts` (import ligne 8 ; `SVG_NS` ligne 52 ; constructeur local `icon`, lignes 73-90)
- Créer : `apps/web/src/ui/trace-hud.ts`
- Modifier : `apps/web/src/ui/rb.css` (règles `.rb-trace-*` après `.rb-cell-menu button:focus-visible`, ligne 291)
- Modifier : `THIRD_PARTY_NOTICES.md` (après la puce de l'Aimant, ligne 655)
- Modifier : `apps/web/src/ui/icons.test.ts` (compte 146 → 147, liste `OG71_ICONS`, un test neuf)
- Modifier : `apps/web/src/ui/cell-menu.test.ts` (un test neuf)
- Créer : `apps/web/src/ui/trace-hud.test.ts`

**Interfaces :**
- Produit :
  - `export function iconElement(doc: Document, name: string): SVGElement | null` (dans `ui/icons.ts`)
  - `ICONS["waypoints"]` (Lucide `waypoints` au commit `7981a0798a`, recopié tel quel)
  - dans `ui/trace-hud.ts` :
    - `export interface TraceHudState { readonly at: readonly [number, number] | null; readonly canFinish: boolean; readonly canRemove: boolean; readonly label: { readonly text: string; readonly at: readonly [number, number] } | null }`. Les points sont en px CSS du conteneur. Écart écrit au cadrage : `at` peut valoir null, ce qui cache les boutons quand seule l'étiquette de fermeture reste (D26).
    - `export interface TraceHud { show(s: TraceHudState): void; hide(): void }`
    - `export interface TraceHudEvents { onFinish(): void; onRemove(): void }`
    - `export interface TraceHudHost extends TraceHud { readonly element: HTMLElement; destroy(): void }`
    - `export function createTraceHud(host: HTMLElement, events: TraceHudEvents): TraceHudHost`
    - constantes `TRACE_BUTTON_PX = 48`, `TRACE_HUD_GAP_PX = 24`, `FINISH_LABEL = "Terminer"`, `REMOVE_LABEL = "Retirer le dernier point"`
- Consommé par : T7 (`TraceHud`, `TraceHudState`, `createTraceHud`), T9 (`ICONS["waypoints"]`).
- Réutilise : `apps/web/src/ui/cell-menu.ts:73-90` (constructeur local) — étendre : extrait dans `ui/icons.ts` sous la forme `iconElement(doc: Document, name: string): SVGElement | null`, appelé par le menu de case et par le HUD.
- Réutilise : `apps/web/src/ui/cell-menu.ts:35-47`, `:51` — patron de `createCellMenu`. `placeCellMenu(x, y, box, host)` borne la position et `iconElement` construit les icônes ; le module neuf `ui/trace-hud.ts` expose `createTraceHud(host, events): TraceHudHost`. Il ne réutilise pas `createCellMenu` lui-même, qui est un menu en liste (rôle `menu`, 44 px) : le HUD est une paire de boutons avec une étiquette vive.

**Test et commande bornée :**
`cd /Users/jeromedenis/.cache/tmp/og71-wt-T3/apps/web && ROOMBOARD_WASM_REQUIRED=1 nice -n 19 npx vitest run src/ui/trace-hud.test.ts src/ui/cell-menu.test.ts src/ui/icons.test.ts src/ui/rb-css.test.ts src/engine/tools/table.test.ts 2>&1 | tail -20`
Preuve : `Test Files  5 passed (5)`. Avec `--reporter=verbose`, on voit « HUD du Tracé (OG71, D24) » (4 tests),
« OG71 (D24) : icônes par iconElement » et « ICONS : 147 icônes ». Typecheck sans sortie.

**Contraintes (recopiées de Global Constraints) :**
- GC-1 — Machine : le Mac pour l'écriture et les tests unitaires. Tests : `cd <worktree>/apps/web && ROOMBOARD_WASM_REQUIRED=1 nice -n 19 npx vitest run <fichiers> 2>&1 | tail -20`. Typecheck : `cd <worktree>/apps/web && npx tsc --noEmit 2>&1 | tail -20` (aucune sortie, code 0).
- GC-2 — Worktree de la tâche : `/Users/jeromedenis/.cache/tmp/og71-wt-T<n>`, branche `feat/og71-grille-trace--T<n>`. Les modules Wasm ne sont pas suivis par git : on les copie depuis `/Users/jeromedenis/projets/roomboard-og71/apps/web/src/wasm` et `.../wasm-formats`, puis on lance `pnpm install --frozen-lockfile` à la racine du worktree.
- GC-3 — Aucun changement au Rust, au Wasm, au format, aux commandes du cœur ni à la CLI (D34). Aucun fichier touché sous `crates/` ni `apps/cli/`, et `scripts/essais/cli-essai.mjs` reste tel quel.
- GC-4 — Commits : auteur `jejeasterix <jejeasterix@users.noreply.github.com>`, message en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Les fichiers s'ajoutent un par un (jamais `git add -A`, `git add .` ni `git commit -a`). Aucun `--force`, aucun tag, aucune release.
- GC-5 — Le tactile d'abord : cibles d'au moins 48 px, appui long au lieu du clic droit, événements de pointeur (jamais le glisser HTML5). Chaque geste a son équivalent au clavier. Icônes Lucide fines (trait 1,5, `ICON_VIEWBOX`) ; couleurs et rayons par les jetons `--rf-*` de `docs/design/charte.md`.
- GC-6 — Aucun seuil changé, aucun test désactivé ni sauté. Une assertion existante ne change que là où la section le dit (effet voulu par une décision du cadrage), et le rapport la cite.
- GC-7 — Le comportement ne change pas hors de la zone. L'empreinte S6 (`src/engine/zone-s6-banc.test.ts`, `S6_EMPREINTE_AFC2D8B`) reste verte ; si elle bouge, la relever et le dire au rapport.
- GC-8 — D'autres chantiers touchent les mêmes fichiers (PR 82, 84, 85, 86) : ne toucher que les lignes nommées par la section, sans aucun reformatage.
- GC-9 — Commentaires du code en français, identifiants en anglais, comme le reste du dépôt. Chaque bloc neuf cite sa décision (`OG71 (Dn)`).
- GC-11 — Rapport de la tâche : une ligne `Réutilisation : appelé <module>` ou `Réutilisation : écart — <pourquoi>` pour chaque ligne `Réutilise :` de la section.

**Interdits :** toucher `TOOL_ICONS`, qui revient à T9 avec `TOOL_TABLE` (`icons.test.ts` exige que les deux tables aient
les mêmes clés). Recopier le constructeur SVG au lieu de l'extraire. Changer le DOM produit pour le menu de case. Ajouter
une icône pour « Retirer le dernier point » : Lucide `undo-2`, demandée par le cadrage, a exactement les mêmes chemins
que l'icône `undo` déjà présente (lu par `gh api` au commit `7981a0798a`), donc le HUD prend `undo`.

**Effet de bord voulu (GC-6) :** dans `icons.test.ts`, le compte d'icônes passe de 146 à 147, `waypoints` étant ajoutée
(D21). Le rapport le cite.

**Terminé quand :** les cinq fichiers de test passent, tsc est vide, le commit est fait, et les deux lignes
`Réutilisation` figurent au rapport.

**Étapes :**

- [ ] **Étape 0 : worktree (si l'orchestrateur ne l'a pas créé)**

```bash
git -C /Users/jeromedenis/projets/roomboard-og71 worktree add /Users/jeromedenis/.cache/tmp/og71-wt-T3 -b feat/og71-grille-trace--T3 feat/og71-grille-trace
cp -R /Users/jeromedenis/projets/roomboard-og71/apps/web/src/wasm /Users/jeromedenis/projets/roomboard-og71/apps/web/src/wasm-formats /Users/jeromedenis/.cache/tmp/og71-wt-T3/apps/web/src/
cd /Users/jeromedenis/.cache/tmp/og71-wt-T3 && pnpm install --frozen-lockfile 2>&1 | tail -3
```

- [ ] **Étape 1 : écrire les tests qui échouent**

`apps/web/src/ui/trace-hud.test.ts` :

```ts
// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { ICON_VIEWBOX } from "./icons";
import { createTraceHud, FINISH_LABEL, REMOVE_LABEL, TRACE_BUTTON_PX, type TraceHudState } from "./trace-hud";

afterEach(() => {
  document.body.replaceChildren();
});

const STATE: TraceHudState = { at: [100, 200], canFinish: true, canRemove: true, label: { text: "3 cases", at: [150, 200] } };
const events = () => ({ onFinish: vi.fn(), onRemove: vi.fn() });

describe("HUD du Tracé (OG71, D24)", () => {
  it("deux boutons de 48 px, icônes seules nommées, dans l'ordre Retirer puis Terminer", () => {
    const hud = createTraceHud(document.body, events());
    hud.show(STATE);
    const bs = [...hud.element.querySelectorAll<HTMLButtonElement>("button[data-trace-action]")];
    expect(bs.map((b) => b.dataset["traceAction"])).toEqual(["remove", "finish"]);
    expect(bs.map((b) => b.getAttribute("aria-label"))).toEqual([REMOVE_LABEL, FINISH_LABEL]);
    for (const b of bs) {
      expect(b.style.minWidth).toBe(`${TRACE_BUTTON_PX}px`);
      expect(b.style.minHeight).toBe("48px");
      expect(b.querySelector("svg")?.getAttribute("viewBox")).toBe(ICON_VIEWBOX);
      expect(b.textContent).toBe("");
    }
  });
  it("Terminer et Retirer appellent leurs rappels ; l'appui sur le HUD ne remonte pas à la scène", () => {
    const ev = events();
    const hud = createTraceHud(document.body, ev);
    hud.show(STATE);
    const seen = vi.fn();
    document.body.addEventListener("pointerdown", seen);
    const finish = hud.element.querySelector<HTMLButtonElement>('[data-trace-action="finish"]')!;
    finish.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    finish.click();
    hud.element.querySelector<HTMLButtonElement>('[data-trace-action="remove"]')!.click();
    expect(ev.onFinish).toHaveBeenCalledTimes(1);
    expect(ev.onRemove).toHaveBeenCalledTimes(1);
    expect(seen).not.toHaveBeenCalled();
  });
  it("boutons inactifs selon l'état ; at null : boutons cachés, étiquette de fermeture seule", () => {
    const hud = createTraceHud(document.body, events());
    hud.show({ ...STATE, canFinish: false });
    expect(hud.element.querySelector<HTMLButtonElement>('[data-trace-action="finish"]')!.disabled).toBe(true);
    expect(hud.element.querySelector<HTMLButtonElement>('[data-trace-action="remove"]')!.disabled).toBe(false);
    hud.show({ at: null, canFinish: false, canRemove: false, label: { text: "Aire : 6 cases · Périmètre : 12 cases", at: [10, 10] } });
    expect(hud.element.querySelector<HTMLElement>(".rb-trace-actions")!.hidden).toBe(true);
    expect(hud.element.querySelector("[data-trace-label]")!.textContent).toBe("Aire : 6 cases · Périmètre : 12 cases");
  });
  it("étiquette vive (aria-live polite) ; label null : cachée ; hide ; destroy retire la racine", () => {
    const host = document.createElement("div");
    document.body.append(host);
    const hud = createTraceHud(host, events());
    expect(hud.element.hidden).toBe(true);
    hud.show(STATE);
    const label = hud.element.querySelector<HTMLElement>("[data-trace-label]")!;
    expect(label.getAttribute("aria-live")).toBe("polite");
    expect(label.textContent).toBe("3 cases");
    expect(label.hidden).toBe(false);
    hud.show({ ...STATE, label: null });
    expect(label.hidden).toBe(true);
    hud.hide();
    expect(hud.element.hidden).toBe(true);
    hud.destroy();
    expect(host.querySelector(".rb-trace-hud")).toBeNull();
  });
});
```

Dans `apps/web/src/ui/cell-menu.test.ts`, ajouter `import { ICONS, ICON_VIEWBOX } from "./icons";` et, dans le
`describe` existant :

```ts
  it("OG71 (D24) : icônes par iconElement : SVG de 24 px, trait 1,5, calage, mêmes nœuds que la table", () => {
    const menu = createCellMenu(document.body);
    menu.open(0, 0, [{ id: "fit", label: "Rétrécir", run: () => undefined }]);
    const svg = menu.element.querySelector<SVGElement>("button svg")!;
    expect(["viewBox", "width", "height", "stroke-width", "aria-hidden"].map((a) => svg.getAttribute(a))).toEqual([ICON_VIEWBOX, "24", "24", "1.5", "true"]);
    expect([...svg.children].map((n) => n.tagName.toLowerCase())).toEqual(ICONS["fit"]!.map(([t]) => t));
    menu.destroy();
  });
```

Dans `apps/web/src/ui/icons.test.ts` :
- après `const OG69_ICONS = ["magnet"];`, ajouter `/** OG71 (D21) : outil Tracé sur grille (Lucide waypoints). */` puis `const OG71_ICONS = ["waypoints"];` ;
- dans le premier test, ajouter `...OG71_ICONS` à l'ensemble `used`, changer `toHaveLength(146)` en `toHaveLength(147)`, et dans le titre « 146 icônes » en « 147 icônes » et « OG69 (aimant) » en « OG69 (aimant), OG71 (tracé) » ;
- ajouter le test :

```ts
  it("OG71 (D21) : waypoints recopiée de Lucide (7981a0798a), nommée dans la notice", () => {
    expect(ICONS["waypoints"]).toEqual([
      ["path", { d: "m10.586 5.414-5.172 5.172" }], ["path", { d: "m18.586 13.414-5.172 5.172" }], ["path", { d: "M6 12h12" }],
      ["circle", { cx: "12", cy: "20", r: "2" }], ["circle", { cx: "12", cy: "4", r: "2" }], ["circle", { cx: "20", cy: "12", r: "2" }], ["circle", { cx: "4", cy: "12", r: "2" }],
    ]);
    expect(NOTICE).toContain("`waypoints`");
  });
```

- [ ] **Étape 2 : lancer les tests, constater l'échec**

Commande : `cd /Users/jeromedenis/.cache/tmp/og71-wt-T3/apps/web && ROOMBOARD_WASM_REQUIRED=1 nice -n 19 npx vitest run src/ui/trace-hud.test.ts src/ui/cell-menu.test.ts src/ui/icons.test.ts 2>&1 | tail -20`
Attendu : `FAIL`. `./trace-hud` est introuvable, `waypoints` absente et le compte est de 146.

- [ ] **Étape 3 : `ui/icons.ts`**

Après l'entrée `"magnet"` (ligne 83), ajouter :

```ts
  // Lucide waypoints (ISC) @7981a0798a, lu par gh api : outil Tracé sur grille (OG71, D21).
  "waypoints": [["path", { d: "m10.586 5.414-5.172 5.172" }], ["path", { d: "m18.586 13.414-5.172 5.172" }], ["path", { d: "M6 12h12" }], ["circle", { cx: "12", cy: "20", r: "2" }], ["circle", { cx: "12", cy: "4", r: "2" }], ["circle", { cx: "20", cy: "12", r: "2" }], ["circle", { cx: "4", cy: "12", r: "2" }]],
```

En fin de fichier, après `iconFor`, ajouter :

```ts
const SVG_NS = "http://www.w3.org/2000/svg";

/** OG71 (D24) : icône en DOM, hors de Solid (menu de case, HUD du Tracé) : SVG de 24 px, trait 1,5, calage
 *  `ICON_VIEWBOX`, masqué aux lecteurs d'écran ; null si `name` n'est pas une clé propre d'`ICONS`. Extrait de
 *  `cell-menu.ts` sans changement du DOM produit. */
export function iconElement(doc: Document, name: string): SVGElement | null {
  if (!known(name)) return null;
  const svg = doc.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", ICON_VIEWBOX);
  svg.setAttribute("width", "24");
  svg.setAttribute("height", "24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.5");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  for (const [tag, attrs] of ICONS[name]!) {
    const n = doc.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    svg.append(n);
  }
  return svg;
}
```

- [ ] **Étape 4 : `ui/cell-menu.ts`**

Remplacer `import { ICONS, ICON_VIEWBOX } from "./icons";` par `import { iconElement } from "./icons";`. Supprimer la
ligne `const SVG_NS = "http://www.w3.org/2000/svg";`. Remplacer tout le corps de la fonction locale `icon`, lignes 73-90,
c'est-à-dire de `const icon = (id: CellMenuItem["id"]): SVGElement | null => {` jusqu'à son `};`, par :

```ts
  // OG71 (D24) : constructeur partagé avec le HUD du Tracé, même DOM qu'avant.
  const icon = (id: CellMenuItem["id"]): SVGElement | null => iconElement(doc, ICON_OF[id]);
```

- [ ] **Étape 5 : créer `apps/web/src/ui/trace-hud.ts`**

```ts
/**
 * HUD du Tracé sur grille (OG71, D24, DA-4) : deux boutons flottants de 48 px, icônes seules (« Retirer le dernier
 * point », « Terminer »), posés en haut à droite du dernier sommet, hors du doigt ; une étiquette de mesure vive
 * (`aria-live="polite"`). DOM hors de Solid, sur le patron de `cell-menu.ts` : ses événements ne passent pas par
 * l'échantillonneur de la scène. Positions bornées au conteneur par `placeCellMenu`. Styles : `.rb-trace-*` (`rb.css`).
 * L'outil (`engine/tools/trace.ts`) le pilote aux changements de nœud et de caméra, jamais à chaque image.
 */
import { placeCellMenu } from "./cell-menu";
import { iconElement } from "./icons";

export interface TraceHudState {
  /** Dernier sommet, px CSS du conteneur ; null : boutons cachés (étiquette de fermeture seule, D26). */
  readonly at: readonly [number, number] | null;
  readonly canFinish: boolean;
  readonly canRemove: boolean;
  /** Texte et point d'appui (px CSS du conteneur), ou null : étiquette cachée. */
  readonly label: { readonly text: string; readonly at: readonly [number, number] } | null;
}
export interface TraceHud {
  show(s: TraceHudState): void;
  hide(): void;
}
export interface TraceHudEvents {
  onFinish(): void;
  onRemove(): void;
}
/** HUD avec sa racine DOM, retirée à la fermeture de la scène. */
export interface TraceHudHost extends TraceHud {
  readonly element: HTMLElement;
  destroy(): void;
}

/** Cible tactile (brief OG71 : 48 px). */
export const TRACE_BUTTON_PX = 48;
/** Écart, px CSS, entre le dernier sommet et les boutons : en haut à droite, hors du doigt. */
export const TRACE_HUD_GAP_PX = 24;
export const FINISH_LABEL = "Terminer";
export const REMOVE_LABEL = "Retirer le dernier point";
/** Écart, px CSS, entre l'étiquette et son point d'appui (au-dessus). */
const LABEL_GAP_PX = 8;

export function createTraceHud(host: HTMLElement, events: TraceHudEvents): TraceHudHost {
  const doc = host.ownerDocument;
  const root = doc.createElement("div");
  root.className = "rb-trace-hud";
  root.hidden = true;
  const actions = doc.createElement("div");
  actions.className = "rb-trace-actions";
  actions.setAttribute("role", "toolbar");
  actions.setAttribute("aria-label", "Tracé sur grille");
  const button = (id: "finish" | "remove", label: string, icon: string, run: () => void): HTMLButtonElement => {
    const b = doc.createElement("button");
    b.type = "button";
    b.dataset["traceAction"] = id;
    b.setAttribute("aria-label", label);
    b.title = label;
    b.style.minWidth = `${TRACE_BUTTON_PX}px`;
    b.style.minHeight = `${TRACE_BUTTON_PX}px`;
    const g = iconElement(doc, icon);
    if (g !== null) b.append(g);
    b.addEventListener("click", () => run());
    return b;
  };
  // Lucide `undo-2` = `undo` de la table (mêmes chemins) ; `check` déjà présente.
  const remove = button("remove", REMOVE_LABEL, "undo", () => events.onRemove());
  const finish = button("finish", FINISH_LABEL, "check", () => events.onFinish());
  actions.append(remove, finish);
  const label = doc.createElement("div");
  label.className = "rb-trace-label";
  label.dataset["traceLabel"] = "";
  label.setAttribute("role", "status");
  label.setAttribute("aria-live", "polite");
  label.hidden = true;
  root.append(actions, label);
  host.append(root);
  // L'appui sur le HUD ne remonte pas à la scène (comme le menu de case).
  root.addEventListener("pointerdown", (e) => e.stopPropagation());
  const box = (): { width: number; height: number } => ({ width: host.clientWidth, height: host.clientHeight });

  return {
    show(s) {
      root.hidden = false;
      actions.hidden = s.at === null;
      remove.disabled = !s.canRemove;
      finish.disabled = !s.canFinish;
      if (s.at !== null) {
        const size = { width: actions.offsetWidth, height: actions.offsetHeight };
        const p = placeCellMenu(s.at[0] + TRACE_HUD_GAP_PX, s.at[1] - TRACE_HUD_GAP_PX - size.height, size, box());
        actions.style.left = `${p.left}px`;
        actions.style.top = `${p.top}px`;
      }
      if (s.label === null) {
        label.hidden = true;
        label.textContent = "";
        return;
      }
      if (label.textContent !== s.label.text) label.textContent = s.label.text;
      label.hidden = false;
      const size = { width: label.offsetWidth, height: label.offsetHeight };
      const p = placeCellMenu(s.label.at[0] - size.width / 2, s.label.at[1] - size.height - LABEL_GAP_PX, size, box());
      label.style.left = `${p.left}px`;
      label.style.top = `${p.top}px`;
    },
    hide() {
      root.hidden = true;
    },
    element: root,
    destroy() {
      root.remove();
    },
  };
}
```

- [ ] **Étape 6 : `ui/rb.css`**

Après la ligne `.rb-cell-menu button:focus-visible { … }` (ligne 291), ajouter :

```css
/* OG71 (D24) : HUD du Tracé sur grille : deux boutons de 48 px (icônes seules) en îlot, étiquette de mesure ; jetons de la charte. */
.rb-trace-hud { position: absolute; inset: 0; z-index: 4; pointer-events: none; }
.rb-trace-hud[hidden], .rb-trace-actions[hidden], .rb-trace-label[hidden] { display: none; }
.rb-trace-actions { position: absolute; display: flex; gap: 4px; padding: 4px; background: var(--rf-white); border-radius: var(--rf-radius-xl); box-shadow: 0 0 0 1px var(--rf-gray-300), var(--rf-shadow-hover); pointer-events: auto; }
.rb-trace-actions button { display: grid; place-items: center; inline-size: 48px; block-size: 48px; padding: 0; border: 0; border-radius: var(--rf-radius-lg); background: transparent; color: var(--rf-navy-500); cursor: pointer; touch-action: manipulation; }
.rb-trace-actions button:not(:disabled):hover { background: var(--rf-gray-50); }
.rb-trace-actions button:disabled { color: var(--rf-text-muted-aa); cursor: default; }
.rb-trace-actions button:focus-visible { outline: 2px solid var(--rf-violet-600); outline-offset: -2px; }
.rb-trace-label { position: absolute; padding: 4px 10px; background: var(--rf-navy-500); color: var(--rf-white); font-size: 14px; font-weight: 500; line-height: 20px; border-radius: var(--rf-radius-md); white-space: nowrap; box-shadow: var(--rf-shadow-card); pointer-events: none; }
```

- [ ] **Étape 7 : `THIRD_PARTY_NOTICES.md`**

Après la puce « Bouton Aimant de la ligne de contexte des formes (OG69, G5) … `magnet`. » (lignes 654-655), ajouter :

```markdown
- Outil Tracé sur grille (OG71, D21), lu au même commit `7981a0798a` par `gh api`, recopié tel quel, nom RoomBoard
  identique au nom Lucide : `waypoints`. Ses boutons flottants reprennent `check` et `undo` (chemins de Lucide `undo-2`), déjà listés.
```

- [ ] **Étape 8 : relancer les tests, constater le succès**

Commande : `cd /Users/jeromedenis/.cache/tmp/og71-wt-T3/apps/web && ROOMBOARD_WASM_REQUIRED=1 nice -n 19 npx vitest run src/ui/trace-hud.test.ts src/ui/cell-menu.test.ts src/ui/icons.test.ts src/ui/rb-css.test.ts src/engine/tools/table.test.ts 2>&1 | tail -20`
Attendu : `Test Files  5 passed (5)`. Puis le typecheck : `cd /Users/jeromedenis/.cache/tmp/og71-wt-T3/apps/web && npx tsc --noEmit 2>&1 | tail -20`, sans sortie.

- [ ] **Étape 9 : commit**

```bash
git -C /Users/jeromedenis/.cache/tmp/og71-wt-T3 add apps/web/src/ui/icons.ts
git -C /Users/jeromedenis/.cache/tmp/og71-wt-T3 add apps/web/src/ui/cell-menu.ts
git -C /Users/jeromedenis/.cache/tmp/og71-wt-T3 add apps/web/src/ui/trace-hud.ts
git -C /Users/jeromedenis/.cache/tmp/og71-wt-T3 add apps/web/src/ui/rb.css
git -C /Users/jeromedenis/.cache/tmp/og71-wt-T3 add THIRD_PARTY_NOTICES.md
git -C /Users/jeromedenis/.cache/tmp/og71-wt-T3 add apps/web/src/ui/icons.test.ts
git -C /Users/jeromedenis/.cache/tmp/og71-wt-T3 add apps/web/src/ui/cell-menu.test.ts
git -C /Users/jeromedenis/.cache/tmp/og71-wt-T3 add apps/web/src/ui/trace-hud.test.ts
git -C /Users/jeromedenis/.cache/tmp/og71-wt-T3 commit --author="jejeasterix <jejeasterix@users.noreply.github.com>" -m "feat(trace): floating trace HUD and shared DOM icon builder (OG71)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

<a id="tache-t4"></a>
### Tâche T4 — Moteur : outil `trace`, touche 9, Annuler pendant le tracé, `ctx.insert`

**Objectif :** préparer le moteur pour l'outil Tracé :
- le choix `"trace"` (D19) et la fabrique facultative `ToolFactories.trace`, avec un outil inerte quand elle manque ;
- `ctx.insert`, qui insère un extrait en une étape sans changer d'outil ni de sélection (D5) ;
- les touches du Tracé, prises avant l'espace de déplacement (D31) ;
- la touche 9 (D18), qui montre le curseur-nœud (D30) ;
- Ctrl+Z et le bouton Annuler qui, tracé ouvert, retirent le dernier point ; Rétablir est pris sans effet (D17) ;
- le bouton Annuler, actif pendant un tracé ouvert ;
- `"trace"` parmi les outils qui basculent à la paume (H-10).

**Fichiers :**
- Modifier : `apps/web/src/engine/input/gesture.ts:6` (`DrawTool`)
- Modifier : `apps/web/src/engine/tools/tool.ts:12-35` (`ToolContext.insert?`) ; interface `TraceTool` après `TableTool`
- Modifier : `apps/web/src/engine/engine.ts` : import ligne 35 ; `ToolFactories` lignes 101-113 ; `inertTool` lignes 391-397 ; `state()` ligne 624 ; `history()` ligne 882 ; `ctx` lignes 906-919 ; `tools` lignes 928-942 ; `key()` lignes 1335 et 1446-1449
- Modifier : `apps/web/src/engine/input/keys.ts:268-273` (`ToolKeyChoice`, `TOOL_KEYS`)
- Modifier : `apps/web/src/engine/input/router.ts:92` (`SWITCHABLE`)
- Modifier : `apps/web/src/engine/engine.test.ts` (un `describe` neuf de 6 tests)
- Modifier : `apps/web/src/engine/input/keys.test.ts` (ligne 460 ; un test neuf)
- Modifier : `apps/web/src/engine/input/router.test.ts` (un test neuf dans le `describe` de `palmSetup`)

**Interfaces :**
- Produit (dans `tools/tool.ts`, repris tels quels par T5, T6 et T7) :

```ts
  /** OG71 (D5) : insère l'extrait `src` sur la page montrée, une étape, sans changer d'outil ni de sélection ; null si le
   *  cœur refuse (message dans l'état du moteur) ; absent : sans effet. */
  insert?(src: CoreDocument): Change | null;
```

```ts
/** OG71 : outil Tracé sur grille. Le moteur lui donne ses touches avant l'espace de déplacement (D31) et, tracé ouvert,
 *  Annuler retire son dernier sommet (D17). */
export interface TraceTool extends GestureTool {
  /** Touche du Tracé (flèches du curseur-nœud, Espace, Retour arrière, Entrée, Échap) ; vrai si prise. */
  key(e: KeyLike): boolean;
  /** Un tracé est ouvert : au moins un sommet posé, rien encore d'écrit. */
  drafting(): boolean;
  /** Retire le dernier sommet ; un seul : abandonne le tracé ; faux sans tracé. */
  removeLast(): boolean;
  /** Termine le tracé ouvert (Terminer, Échap) ; sans tracé : sans effet. */
  finish(): void;
  /** Montre le curseur-nœud (outil choisi par la touche 9, D30). */
  showCursor(): void;
}
```

  - `ToolFactories.trace?(ctx: ToolContext, style: () => ItemStyle): TraceTool;`
  - `DrawTool` reçoit `"trace"` ; `ToolKeyChoice` reçoit `"trace"` ; `TOOL_KEYS["9"] === "trace"`.
- Consommé par : T5 (`TraceTool`, `ctx.insert`), T7 (`ToolFactories.trace` dans `board-session.ts`), T9 (`DrawTool` pour `TOOL_TABLE.trace`).
- Réutilise : `apps/web/src/engine/tools/tool.ts:12-35`, `apps/web/src/engine/engine.ts:771` — étendre `ToolContext` d'un `insert?(src: CoreDocument): Change | null`, qui vaut `commit(() => doc.insertFragment(src, pageId, 0, 0), false)`. `commit` fait déjà `requestScene` et `emit`, sans `setTool` ni sélection.
- Réutilise : `apps/web/src/engine/input/keys.ts:270` — étendre `TOOL_KEYS` d'une entrée `"9": "trace"`, la table restant le seul endroit des touches d'outil. La ligne de `shortcuts.ts` et celle de `TOOL_TABLE` reviennent à T9.

**Test et commande bornée :**
`cd /Users/jeromedenis/.cache/tmp/og71-wt-T4/apps/web && ROOMBOARD_WASM_REQUIRED=1 nice -n 19 npx vitest run src/engine/engine.test.ts src/engine/input/keys.test.ts src/engine/input/router.test.ts src/engine/zone-s6-banc.test.ts src/engine/tools/select.test.ts src/engine/tools/shape.test.ts 2>&1 | tail -20`
Preuve : `Test Files  6 passed (6)`. Avec `--reporter=verbose`, on voit les 6 tests de « OG71 : moteur et Tracé sur
grille », « OG71 (D18) : 9 choisit le Tracé » et « OG71 (H-10) », et le banc S6 joue, sans `skipped`. Typecheck sans
sortie.

**Contraintes (recopiées de Global Constraints) :**
- GC-1 — Machine : le Mac pour l'écriture et les tests unitaires. Tests : `cd <worktree>/apps/web && ROOMBOARD_WASM_REQUIRED=1 nice -n 19 npx vitest run <fichiers> 2>&1 | tail -20`. Typecheck : `cd <worktree>/apps/web && npx tsc --noEmit 2>&1 | tail -20` (aucune sortie, code 0).
- GC-2 — Worktree de la tâche : `/Users/jeromedenis/.cache/tmp/og71-wt-T<n>`, branche `feat/og71-grille-trace--T<n>`. Les modules Wasm ne sont pas suivis par git : on les copie depuis `/Users/jeromedenis/projets/roomboard-og71/apps/web/src/wasm` et `.../wasm-formats`, puis on lance `pnpm install --frozen-lockfile` à la racine du worktree.
- GC-3 — Aucun changement au Rust, au Wasm, au format, aux commandes du cœur ni à la CLI (D34). Aucun fichier touché sous `crates/` ni `apps/cli/`, et `scripts/essais/cli-essai.mjs` reste tel quel.
- GC-4 — Commits : auteur `jejeasterix <jejeasterix@users.noreply.github.com>`, message en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Les fichiers s'ajoutent un par un (jamais `git add -A`, `git add .` ni `git commit -a`). Aucun `--force`, aucun tag, aucune release.
- GC-5 — Le tactile d'abord : cibles d'au moins 48 px, appui long au lieu du clic droit, événements de pointeur (jamais le glisser HTML5). Chaque geste a son équivalent au clavier. Icônes Lucide fines (trait 1,5, `ICON_VIEWBOX`) ; couleurs et rayons par les jetons `--rf-*` de `docs/design/charte.md`.
- GC-6 — Aucun seuil changé, aucun test désactivé ni sauté. Une assertion existante ne change que là où la section le dit (effet voulu par une décision du cadrage), et le rapport la cite.
- GC-7 — Le comportement ne change pas hors de la zone. L'empreinte S6 (`src/engine/zone-s6-banc.test.ts`, `S6_EMPREINTE_AFC2D8B`) reste verte ; si elle bouge, la relever et le dire au rapport.
- GC-8 — D'autres chantiers touchent les mêmes fichiers (PR 82, 84, 85, 86) : ne toucher que les lignes nommées par la section, sans aucun reformatage.
- GC-9 — Commentaires du code en français, identifiants en anglais, comme le reste du dépôt. Chaque bloc neuf cite sa décision (`OG71 (Dn)`).
- GC-11 — Rapport de la tâche : une ligne `Réutilisation : appelé <module>` ou `Réutilisation : écart — <pourquoi>` pour chaque ligne `Réutilise :` de la section.

**Interdits :**
- toucher `engine.insertFragment`, qui doit rester tel quel et passer à Sélection, `engine.duplicate` ou `runAll` ;
- écrire l'outil Tracé lui-même (T5) ;
- toucher `toolbar.ts`, `icons.ts` ou `shortcuts.ts` (T9) ;
- changer l'ordre des autres touches de `key()`.

**Effet de bord voulu (GC-6) :** dans `keys.test.ts`, le test « toolKey : S et G restent aux sélecteurs de couleur … »
perd sa ligne `expect(toolKey(k("9"))).toBeNull();`, puisque la touche 9 choisit désormais le Tracé (D18). Le nouveau
test « OG71 (D18) » la remplace. Les deux autres effets de bord du cadrage portent leur test ici : « Annuler pendant le
tracé » et « espace et curseur-nœud ». Le rapport les cite.

**Terminé quand :** les six fichiers de test passent, `zone-s6-banc` joue sans être sauté, tsc est vide, le commit est
fait, et les deux lignes `Réutilisation` figurent au rapport.

**Étapes :**

- [ ] **Étape 0 : worktree (si l'orchestrateur ne l'a pas créé)**

```bash
git -C /Users/jeromedenis/projets/roomboard-og71 worktree add /Users/jeromedenis/.cache/tmp/og71-wt-T4 -b feat/og71-grille-trace--T4 feat/og71-grille-trace
cp -R /Users/jeromedenis/projets/roomboard-og71/apps/web/src/wasm /Users/jeromedenis/projets/roomboard-og71/apps/web/src/wasm-formats /Users/jeromedenis/.cache/tmp/og71-wt-T4/apps/web/src/
cd /Users/jeromedenis/.cache/tmp/og71-wt-T4 && pnpm install --frozen-lockfile 2>&1 | tail -3
```

- [ ] **Étape 1 : écrire les tests qui échouent**

À la fin de `apps/web/src/engine/engine.test.ts` (les aides `fakeTool`, `FakeRenderer`, `Frames`, `key`, `PEN` et
`NO_LIVE` y sont déjà) :

```ts
describe("OG71 : moteur et Tracé sur grille", () => {
  function traceSetup() {
    const doc = fakeCore.blank();
    const page = doc.pageIds()[0]!;
    const log: string[] = [];
    const flags = { drafting: false, cursor: false };
    let traceCtx: ToolContext | null = null;
    const tools: ToolFactories = {
      pen: (ctx) => fakeTool("pen", log, ctx),
      eraser: (ctx) => fakeTool("eraser", log, ctx),
      trace: (ctx) => {
        traceCtx = ctx;
        return {
          begin() {},
          extend() {},
          frame() {},
          close() {},
          live: () => NO_LIVE,
          active: () => false,
          leave: (r) => {
            log.push(`trace.leave ${r}`);
          },
          key: (e) => {
            log.push(`trace.key ${e.key}`);
            return e.key === " " && flags.cursor;
          },
          drafting: () => flags.drafting,
          removeLast: () => {
            log.push("trace.removeLast");
            return true;
          },
          finish: () => {
            log.push("trace.finish");
          },
          showCursor: () => {
            log.push("trace.showCursor");
          },
        };
      },
    };
    const engine = createEngine({ doc, renderer: new FakeRenderer(), frames: new Frames(), tools });
    const stroke = (): void => {
      engine.run({ type: "CommitStroke", page, points: new Float32Array([10, 10, 0.5, 20, 20, 0.5]), style: PEN });
    };
    return { doc, page, engine, log, flags, stroke, ctx: (): ToolContext => traceCtx! };
  }

  it("touche 9 : outil trace, curseur-nœud montré (D18, D30)", () => {
    const { engine, log } = traceSetup();
    expect(engine.key(key("9"))).toBe(true);
    expect(engine.state().tool).toBe("trace");
    expect(log).toContain("trace.showCursor");
  });

  it("espace et curseur-nœud (D31) : pris par le Tracé avant l'espace de déplacement ; sans curseur, la vue se déplace comme avant ; hors Tracé, jamais offert", () => {
    const { engine, flags, log } = traceSetup();
    engine.setTool("trace");
    expect(engine.key(key(" "))).toBe(true);
    expect(engine.panHeld()).toBe(true);
    engine.keyUp(key(" "));
    flags.cursor = true;
    expect(engine.key(key(" "))).toBe(true);
    expect(engine.panHeld()).toBe(false);
    engine.setTool("pen");
    log.length = 0;
    engine.key(key(" "));
    expect(log.filter((l) => l.startsWith("trace.key"))).toEqual([]);
  });

  it("Annuler pendant le tracé (D17, revue 4) : Ctrl+Z et le bouton retirent un point, le document ne bouge pas ; Rétablir pris sans effet, sa pile intacte", () => {
    const { doc, page, engine, flags, log, stroke } = traceSetup();
    stroke();
    stroke();
    engine.undo();
    expect(doc.elementIds(page)).toHaveLength(1);
    expect(engine.state().canRedo).toBe(true);
    engine.setTool("trace");
    flags.drafting = true;
    engine.undo();
    expect(engine.key(key("z", { ctrlKey: true }))).toBe(true);
    expect(log.filter((l) => l === "trace.removeLast")).toHaveLength(2);
    expect(doc.elementIds(page)).toHaveLength(1);
    engine.redo();
    expect(engine.key(key("y", { ctrlKey: true }))).toBe(true);
    expect(doc.elementIds(page)).toHaveLength(1);
    expect(engine.state().canRedo).toBe(true);
    flags.drafting = false;
    engine.redo();
    expect(doc.elementIds(page)).toHaveLength(2);
  });

  it("bouton Annuler actif pendant un tracé ouvert, même sur un document vide (D17)", () => {
    const { engine, flags } = traceSetup();
    engine.setTool("trace");
    expect(engine.state().canUndo).toBe(false);
    flags.drafting = true;
    expect(engine.state().canUndo).toBe(true);
  });

  it("ctx.insert (D5) : l'extrait entre en une étape, l'outil Tracé reste actif, aucune sélection", () => {
    const { doc, page, engine, ctx } = traceSetup();
    engine.setTool("trace");
    const frag = doc.extract(page, []);
    try {
      frag.apply({ type: "AddShape", page: frag.pageIds()[0]!, shape: "rect", x0: 0, y0: 0, x1: 40, y1: 40, style: PEN, fill: null });
      expect(ctx().insert?.(frag)?.ids).toHaveLength(1);
    } finally {
      frag.free();
    }
    expect(engine.state().tool).toBe("trace");
    expect(engine.state().selection).toEqual([]);
    expect(doc.elementIds(page)).toHaveLength(1);
    engine.undo();
    expect(doc.elementIds(page)).toHaveLength(0);
  });

  it("changer d'outil quitte le Tracé (D16 : leave « tool »)", () => {
    const { engine, log } = traceSetup();
    engine.setTool("trace");
    engine.setTool("pen");
    expect(log).toContain("trace.leave tool");
  });
});
```

Dans `apps/web/src/engine/input/keys.test.ts`, test « toolKey : S et G restent aux sélecteurs de couleur ; rien avec
modificateur, IME ou champ » : supprimer la ligne `expect(toolKey(k("9"))).toBeNull();`. Ajouter, dans le
`describe("lettres des outils")`, ce test (et `TOOL_KEYS` à l'import depuis `./keys` s'il n'y est pas) :

```ts
  it("OG71 (D18) : 9 choisit le Tracé sur grille ; jamais avec un modificateur", () => {
    expect(TOOL_KEYS["9"]).toBe("trace");
    expect(toolKey(k("9"))).toBe("trace");
    expect(toolKey(k("9", { ctrlKey: true }))).toBeNull();
  });
```

Dans `apps/web/src/engine/input/router.test.ts`, dans le `describe` qui définit `palmSetup` et `touch`, après le test
« OG25 S2 : un trait avorté à la bascule … » :

```ts
  it("OG71 (H-10, revue 2) : un tracé sur grille au doigt bascule à la paume comme une forme : abort, puis la gomme", () => {
    const { router, log } = palmSetup({ tool: "trace" });
    router.handle(touch("start", 5, 100, 100, 0, 30));
    router.handle(touch("move", 5, 100, 110, 40, 140, 120));
    router.handle(touch("end", 5, 0, 0, 0));
    expect(log.slice(0, 3)).toEqual(["begin 5 trace 1", "close 5 abort", "begin -1 eraser 1"]);
  });
```

- [ ] **Étape 2 : lancer les tests, constater l'échec**

Commande : `cd /Users/jeromedenis/.cache/tmp/og71-wt-T4/apps/web && ROOMBOARD_WASM_REQUIRED=1 nice -n 19 npx vitest run src/engine/engine.test.ts src/engine/input/keys.test.ts src/engine/input/router.test.ts 2>&1 | tail -20`
Attendu : `FAIL`. Ce qui échoue : `trace` n'est pas une clé de `ToolFactories` (erreur de type, ou outil absent), et
`toolKey("9")` vaut null.

- [ ] **Étape 3 : `gesture.ts`, `keys.ts`, `router.ts`**

`gesture.ts:6` :

```ts
/** Outil d'un geste de tracé ; le bouton gomme du stylet impose "eraser" (D12). OG71 : "trace", Tracé sur grille. */
export type DrawTool = "pen" | "eraser" | "select" | ShapeKind | "text" | "table" | "fill" | "trace";
```

`keys.ts:268-273` :

```ts
export type ToolKeyChoice = "select" | "rect" | "diamond" | "ellipse" | "arrow" | "line" | "pen" | "text" | "eraser" | "hand" | "trace";
/** Lot 2a (n° 35) : lettres et chiffres d'outil d'Excalidraw (Tools.tsx, MIT) non déjà pris : S et G (sélecteurs de
 *  couleur) restent à OptionsPanel. OG71 (D18) : 9, libre, choisit le Tracé sur grille (sans lettre). Touche seule : ni
 *  Ctrl, Cmd, Alt ni Maj ; hors IME et hors champ. */
export const TOOL_KEYS: Readonly<Record<string, ToolKeyChoice>> = {
  v: "select", r: "rect", d: "diamond", o: "ellipse", a: "arrow", l: "line", p: "pen", t: "text", e: "eraser", h: "hand",
  "1": "select", "2": "rect", "3": "diamond", "4": "ellipse", "5": "arrow", "6": "line", "7": "pen", "8": "text", "9": "trace", "0": "eraser",
};
```

`router.ts:92` :

```ts
/** OG25 (déc. 33) : outils sans effet au `begin`, seuls à pouvoir basculer ; OG71 (H-10) : le Tracé sur grille aussi. */
const SWITCHABLE: ReadonlySet<ToolChoice> = new Set<ToolChoice>(["pen", "eraser", "rect", "diamond", "ellipse", "line", "arrow", "fill", "trace"]);
```

- [ ] **Étape 4 : `tools/tool.ts`**

Ajouter à l'en-tête : `import type { KeyLike } from "../input/keys";`. Dans `ToolContext`, après `editPoints?(id: string): void;`,
ajouter le membre `insert?` donné dans le bloc Interfaces. Après l'interface `TableTool`, ajouter l'interface
`TraceTool` donnée dans le bloc Interfaces.

- [ ] **Étape 5 : `engine.ts`**

1. Ligne 35 : ajouter `type TraceTool` à l'import de `./tools/tool`.
2. Dans `ToolFactories`, après `fill?(…)` :

```ts
  /** OG71 : outil Tracé sur grille (style courant des formes, D7) ; absent : outil inerte. */
  trace?(ctx: ToolContext, style: () => ItemStyle): TraceTool;
```

3. Après `function inertSelection(): SelectionTool { … }` :

```ts
function inertTrace(): TraceTool {
  return { ...inertTool(), key: () => false, drafting: () => false, removeLast: () => false, finish() {}, showCursor() {} };
}
```

4. Dans `state()`, remplacer `canUndo: doc.canUndo(),` par :

```ts
      // OG71 (D17) : tracé ouvert, le bouton Annuler retire le dernier point : il reste actif sur un document vide.
      canUndo: doc.canUndo() || (tool === "trace" && traceTool.drafting()),
```

5. Au début du corps de `function history(which: "undo" | "redo"): void {` :

```ts
    // OG71 (D17) : tracé ouvert, Annuler retire le dernier sommet et Rétablir est pris sans effet ; le document et ses
    // piles ne bougent pas.
    if (tool === "trace" && traceTool.drafting()) {
      if (which === "undo") traceTool.removeLast();
      requestScene();
      emit();
      return;
    }
```

6. Dans l'objet `ctx`, après `editPoints: (id) => void enterLineEdit(id),` :

```ts
    // OG71 (D5) : une transaction (une étape), sans setTool ni sélection, à la différence d'`engine.insertFragment`.
    insert: (src) => commit(() => doc.insertFragment(src, pageId, 0, 0), false),
```

7. Juste après `const selectTool: SelectionTool = deps.tools.select?.(ctx) ?? inertSelection();` (avant les fabriques du
   Tableau et du Texte, pour que `state()` ne lise jamais `traceTool` avant son initialisation) :

```ts
  const traceTool: TraceTool = deps.tools.trace?.(ctx, () => item) ?? inertTrace();
```

   et, dans `const tools: Record<DrawTool, GestureTool> = { … }`, après `fill: …,` : `trace: traceTool,`.

8. Dans `key(e)`, juste avant `if (isPanKey(e)) {` (ligne 1335) :

```ts
      // OG71 (D31) : touches du Tracé avant l'espace de déplacement, l'ascenseur, les flèches et Suppr.
      if (tool === "trace" && traceTool.key(e)) return true;
```

9. Dans `key(e)`, remplacer :

```ts
        engine.setTool(picked);
        return true;
```

   par :

```ts
        engine.setTool(picked);
        // OG71 (D30) : choisi au clavier, le Tracé montre son curseur-nœud.
        if (picked === "trace") traceTool.showCursor();
        return true;
```

- [ ] **Étape 6 : relancer les tests, constater le succès**

Commande : `cd /Users/jeromedenis/.cache/tmp/og71-wt-T4/apps/web && ROOMBOARD_WASM_REQUIRED=1 nice -n 19 npx vitest run src/engine/engine.test.ts src/engine/input/keys.test.ts src/engine/input/router.test.ts src/engine/zone-s6-banc.test.ts src/engine/tools/select.test.ts src/engine/tools/shape.test.ts 2>&1 | tail -20`
Attendu : `Test Files  6 passed (6)`. Puis le typecheck : `cd /Users/jeromedenis/.cache/tmp/og71-wt-T4/apps/web && npx tsc --noEmit 2>&1 | tail -20`,
sans sortie. Si tsc signale une autre table exhaustive sur `DrawTool` ou `ToolChoice`, la compléter pour `"trace"`
de la façon la plus étroite et la citer au rapport.

- [ ] **Étape 7 : commit**

```bash
git -C /Users/jeromedenis/.cache/tmp/og71-wt-T4 add apps/web/src/engine/input/gesture.ts
git -C /Users/jeromedenis/.cache/tmp/og71-wt-T4 add apps/web/src/engine/tools/tool.ts
git -C /Users/jeromedenis/.cache/tmp/og71-wt-T4 add apps/web/src/engine/engine.ts
git -C /Users/jeromedenis/.cache/tmp/og71-wt-T4 add apps/web/src/engine/input/keys.ts
git -C /Users/jeromedenis/.cache/tmp/og71-wt-T4 add apps/web/src/engine/input/router.ts
git -C /Users/jeromedenis/.cache/tmp/og71-wt-T4 add apps/web/src/engine/engine.test.ts
git -C /Users/jeromedenis/.cache/tmp/og71-wt-T4 add apps/web/src/engine/input/keys.test.ts
git -C /Users/jeromedenis/.cache/tmp/og71-wt-T4 add apps/web/src/engine/input/router.test.ts
git -C /Users/jeromedenis/.cache/tmp/og71-wt-T4 commit --author="jejeasterix <jejeasterix@users.noreply.github.com>" -m "feat(trace): engine wiring for the grid trace tool, key 9, undo while drafting (OG71)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

<a id="tache-t5"></a>
### Tâche T5 — Outil Tracé : gestes et écriture en une étape

**Objectif :** l'outil de moteur `createTraceTool` pour le pointeur :
- glisser le long des lignes de la grille (D11) ; toucher nœud après nœud avec un segment élastique (D12, D13) ;
- reprise depuis le dernier sommet (D14) ; fermeture sur le premier sommet (D6, D15) ; fins ouvertes (D16) ;
  Retirer (D17) ;
- sommets libres hors grille ou aimant coupé, Maj à 15° (D27) ;
- calque d'édition : forme en cours, anneau, pastille, halo, élastique (D22, D23) ;
- écriture en une étape : la ligne ouverte par une `AddShape` (D3), la ligne fermée par un extrait vide puis
  `ctx.insert` (D4, DA-1), au style courant (D7).

T6 (clavier) puis T7 (HUD) étendent ce même fichier : le code ci-dessous en est la base exacte.

**Fichiers :**
- Créer : `apps/web/src/engine/tools/trace.ts`
- Créer : `apps/web/src/engine/tools/trace.test.ts`

**Interfaces :**
- Consomme :
  - T1 : `latticeOf`, `pushVertex`, `samePt`, `walk`, `Lattice`, `Pt`, `closedLabel` (T7)
  - T2 : `TraceOverlay`, `EditOverlay.trace`
  - T4 : `TraceTool`, `ToolContext.insert?(src: CoreDocument): Change | null`
  - T8 : `HOLD_SLOP` exporté de `./table`
- Produit :
  - `export function createTraceTool(ctx: ToolContext, style: () => ItemStyle): TraceTool` (T7 ajoute un troisième paramètre `hud?: TraceHud`)
  - `export const MAX_TRACE_VERTICES = MAX_INNER_POINTS + 2;` (514), `LIMIT_MESSAGE = "Limite de points atteinte"`, `RING_PX = 12`, `RING_TOUCH_PX = 28`, `CLOSE_REACH_PX = 12`, `CLOSE_REACH_TOUCH_PX = 24`
  - méthodes de `TraceTool` : `key` (renvoie `false` jusqu'à T6), `drafting`, `removeLast`, `finish`, `showCursor` (sans effet jusqu'à T6)
- Réutilise : `apps/web/src/engine/tools/magnet.ts:14` — `magnetOn(ctx)` (aimant allumé, Alt relâchée).
- Réutilise : `apps/web/src/engine/tools/magnet.ts:19` — `magnetPoint(ctx, page, x, y)` (nœud visé, seul accès au nœud, D9).
- Réutilise : `apps/web/src/core/api.ts:80-96` — `ctx.run({ type: "AddShape", shape: "line", …, points })` (forme ouverte, une étape).
- Réutilise : `apps/web/src/engine/engine.ts:1261-1275` (patron de `duplicate`), `apps/web/src/core/api.ts:524-526` — `doc.extract(page, [])`, puis `frag.apply(AddShape rect / ShapeToPolygon / SetLinePoints)` et `frag.free()` dans un `finally` (forme fermée, une étape).
- Réutilise : `apps/web/src/engine/tools/tool.ts` (T4) — `ctx.insert(frag)` (insertion sans changer d'outil).
- Réutilise : `apps/web/src/engine/tools/shape.ts:109-127`, `apps/web/src/core/look.ts` — `lookFrom({...st, roundness: "sharp"}, seed)`, `newSeed()`, `DEFAULT_ITEM_STYLE` (style courant).
- Réutilise : `apps/web/src/engine/tools/shape.ts:23` — `constrainEnd("line", x0, y0, x1, y1)` (15°).
- Réutilise : `apps/web/src/engine/tools/shape.ts:19` — `MIN_SHAPE_PX` (seuil du toucher à la souris et au stylet).
- Réutilise : `apps/web/src/engine/input/double-tap.ts:3-7` — `isDoubleTap(prev, cur)`, `DOUBLE_TAP_PX`.
- Réutilise : `apps/web/src/engine/render/overlay.ts:11-26` — `ShapePreview` (`points`, `polygon: true`) dans `overlay.shapes`.
- Réutilise : `apps/web/src/engine/tools/table.ts:140-141` (exporté par T8) — `HOLD_SLOP` (seuil du toucher au doigt, D13).

**Patron à ne pas reprendre (concepteur-critique) :**
- Trois `ctx.run` (`AddShape`, `ShapeToPolygon`, `SetLinePoints`) sur le document : chaque transaction est une étape
  (`crates/roomboard-core/src/history.rs:21`, `capture_timeout_millis: 0`), donc trois étapes d'annulation au lieu d'une.
- `runAll` (`apps/web/src/engine/engine.ts:840-857`) : ses commandes sont fixées d'avance, alors que l'id de la forme ne
  se connaît qu'après `AddShape`, et son lot n'existe que dans le moteur.
- `engine.insertFragment` (`apps/web/src/engine/engine.ts:1302-1312`) : il passe à l'outil Sélection et choisit les
  objets insérés. Le Tracé doit rester actif (D5) : on passe par `ctx.insert`.
- Recalculer le nœud le plus proche en TS (copie de `snap_level`) : interdit par DA-2, `magnetPoint` reste le seul accès.
- Chemin de référence : `apps/web/src/engine/engine.ts:1261-1275` (`duplicate` : extrait, écriture dans l'extrait,
  insertion, `free` dans un `finally`).

**Test et commande bornée :**
`cd /Users/jeromedenis/.cache/tmp/og71-wt-T5/apps/web && ROOMBOARD_WASM_REQUIRED=1 nice -n 19 npx vitest run src/engine/tools/trace.test.ts src/engine/tools/shape.test.ts src/core/wasm-core.contract.test.ts 2>&1 | tail -20`
Preuve : `Test Files  3 passed (3)` ; dans `trace.test.ts`, `Tests  N passed (N)` avec N ≥ 18 et **0 skipped**. Le nom
« le module wasm est présent quand il est exigé » passe, et les tests « vrai cœur » (S2, S6) sont joués. Typecheck
sans sortie.

**Contraintes (recopiées de Global Constraints) :**
- GC-1 — Machine : le Mac pour l'écriture et les tests unitaires. Tests : `cd <worktree>/apps/web && ROOMBOARD_WASM_REQUIRED=1 nice -n 19 npx vitest run <fichiers> 2>&1 | tail -20`. Typecheck : `cd <worktree>/apps/web && npx tsc --noEmit 2>&1 | tail -20` (aucune sortie, code 0).
- GC-2 — Worktree de la tâche : `/Users/jeromedenis/.cache/tmp/og71-wt-T<n>`, branche `feat/og71-grille-trace--T<n>`. Les modules Wasm ne sont pas suivis par git : on les copie depuis `/Users/jeromedenis/projets/roomboard-og71/apps/web/src/wasm` et `.../wasm-formats`, puis on lance `pnpm install --frozen-lockfile` à la racine du worktree.
- GC-3 — Aucun changement au Rust, au Wasm, au format, aux commandes du cœur ni à la CLI (D34). Aucun fichier touché sous `crates/` ni `apps/cli/`, et `scripts/essais/cli-essai.mjs` reste tel quel.
- GC-4 — Commits : auteur `jejeasterix <jejeasterix@users.noreply.github.com>`, message en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Les fichiers s'ajoutent un par un (jamais `git add -A`, `git add .` ni `git commit -a`). Aucun `--force`, aucun tag, aucune release.
- GC-5 — Le tactile d'abord : cibles d'au moins 48 px, appui long au lieu du clic droit, événements de pointeur (jamais le glisser HTML5). Chaque geste a son équivalent au clavier. Icônes Lucide fines (trait 1,5, `ICON_VIEWBOX`) ; couleurs et rayons par les jetons `--rf-*` de `docs/design/charte.md`.
- GC-6 — Aucun seuil changé, aucun test désactivé ni sauté. Une assertion existante ne change que là où la section le dit (effet voulu par une décision du cadrage), et le rapport la cite.
- GC-7 — Le comportement ne change pas hors de la zone. L'empreinte S6 (`src/engine/zone-s6-banc.test.ts`, `S6_EMPREINTE_AFC2D8B`) reste verte ; si elle bouge, la relever et le dire au rapport.
- GC-9 — Commentaires du code en français, identifiants en anglais, comme le reste du dépôt. Chaque bloc neuf cite sa décision (`OG71 (Dn)`).
- GC-11 — Rapport de la tâche : une ligne `Réutilisation : appelé <module>` ou `Réutilisation : écart — <pourquoi>` pour chaque ligne `Réutilise :` de la section.

**Interdits :**
- toucher un autre fichier que les deux de la section ;
- lier un bout à un objet (D8) ;
- lire la grille à chaque image dans `live()` : la maille se lit au contact et au survol ;
- écrire au relâché d'un `abort` ou d'un `cancel`.

**Terminé quand :** les tests passent, le vrai cœur est joué (H-12 prouvé : `AddShape rect` sur la page d'un extrait vide
marche sur les deux cœurs), tsc est vide, le commit est fait, et les onze lignes `Réutilisation` figurent au rapport.

**Étapes :**

- [ ] **Étape 0 : worktree (si l'orchestrateur ne l'a pas créé)** — la base doit contenir T1, T2, T4 et T8 (vérifier :
  `git -C /Users/jeromedenis/.cache/tmp/og71-wt-T5 log --oneline -8` montre leurs quatre commits).

```bash
git -C /Users/jeromedenis/projets/roomboard-og71 worktree add /Users/jeromedenis/.cache/tmp/og71-wt-T5 -b feat/og71-grille-trace--T5 feat/og71-grille-trace
cp -R /Users/jeromedenis/projets/roomboard-og71/apps/web/src/wasm /Users/jeromedenis/projets/roomboard-og71/apps/web/src/wasm-formats /Users/jeromedenis/.cache/tmp/og71-wt-T5/apps/web/src/
cd /Users/jeromedenis/.cache/tmp/og71-wt-T5 && pnpm install --frozen-lockfile 2>&1 | tail -3
```

- [ ] **Étape 1 : écrire le test qui échoue** — `apps/web/src/engine/tools/trace.test.ts`

```ts
import { describe, expect, it } from "vitest";
import type { Command, CoreDocument, CoreFactory, GridView, ShapeElement } from "../../core/api";
import { fakeCore } from "../../core/fake-core";
import { createWasmCore } from "../../core/wasm-core";
import type { Camera } from "../camera";
import type { CloseReason } from "../input/gesture";
import type { InputSample } from "../input/sampler";
import { DEFAULT_ITEM_STYLE, type ItemStyle } from "../item-style";
import { worldPoints } from "./line-points";
import type { ToolContext, TraceTool } from "./tool";
import { createTraceTool, MAX_TRACE_VERTICES, RING_PX, RING_TOUCH_PX } from "./trace";

// Vrai module Wasm, patron de `render/grid-cache.test.ts` : chargé en Node par `initSync` ; sous
// `ROOMBOARD_WASM_REQUIRED=1`, un `.wasm` absent fait échouer ce fichier au lieu de sauter le vrai cœur (H-12, S6).
interface NodeFs { existsSync(p: URL): boolean; readFileSync(p: URL): Uint8Array }
const fs = (await import(/* @vite-ignore */ `node:${"fs"}`)) as NodeFs;
const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
const wasmFile = new URL("../../wasm/roomboard_wasm_bg.wasm", import.meta.url);
const present = fs.existsSync(wasmFile);
type WasmJs = typeof import("../../wasm/roomboard_wasm");
async function loadWasm(): Promise<CoreFactory> {
  const href = new URL("../../wasm/roomboard_wasm.js", import.meta.url).href;
  const mod = (await import(/* @vite-ignore */ href)) as WasmJs;
  mod.initSync({ module: fs.readFileSync(wasmFile) });
  return createWasmCore(mod);
}
const wasmCore: CoreFactory | null = present ? await loadWasm() : null;

it("le module wasm est présent quand il est exigé (fermeture et isométrique sur le vrai cœur)", () => {
  if (env["ROOMBOARD_WASM_REQUIRED"] === "1") expect(present).toBe(true);
});

const level = (kind: string, s: number) => ({ kind, spacingX: s, spacingY: s, originX: 0, originY: 0, color: "#cccccc", line: "solid", lineWidth: 1, snap: true, visible: true });
const squares = (s = 40): GridView => ({ visible: true, snap: true, above: false, levels: [level("squares", s)] });
const iso = (s = 40): GridView => ({ visible: true, snap: true, above: false, levels: [level("isometric", s)] });
const rowsGrid = (s = 40): GridView => ({ visible: true, snap: true, above: false, levels: [level("lines", s)] });

interface Opts { readonly core?: CoreFactory; readonly grid?: GridView | null; readonly touch?: boolean; readonly style?: Partial<ItemStyle> }

function setup(o: Opts = {}) {
  const doc: CoreDocument = (o.core ?? fakeCore).blank();
  const page = doc.pageIds()[0]!;
  if (o.grid !== null) doc.apply({ type: "SetGrid", page, grid: o.grid ?? squares() });
  let shown = page;
  let cam: Camera = { zoom: 1, tx: 0, ty: 0 };
  const mods = { shift: false, alt: false };
  const runs: Command[] = [];
  let inserts = 0;
  let states = 0;
  const ctx: ToolContext = {
    doc,
    page: () => shown,
    camera: () => cam,
    run: (cmd) => {
      runs.push(cmd);
      try {
        return doc.apply(cmd);
      } catch {
        return null;
      }
    },
    insert: (src) => {
      inserts++;
      return doc.insertFragment(src, shown, 0, 0);
    },
    shift: () => mods.shift,
    alt: () => mods.alt,
    pointerType: () => (o.touch === true ? "touch" : "mouse"),
    requestFrame: () => undefined,
    stateChanged: () => {
      states++;
    },
  };
  const tool = createTraceTool(ctx, () => ({ ...DEFAULT_ITEM_STYLE, ...o.style }));
  const lines = (): ShapeElement[] =>
    doc.elementIds(page).map((id) => doc.element(id)).filter((e): e is ShapeElement => e?.kind === "shape" && e.shape.shape === "line");
  return {
    doc, page, tool, runs, mods, lines,
    inserts: () => inserts,
    states: () => states,
    setCamera: (c: Camera) => {
      cam = c;
    },
    setPage: (p: string) => {
      shown = p;
    },
  };
}

let clock = 0;
const at = (x: number, y: number, t = clock): InputSample => ({ x, y, pressure: 0.5, tiltX: 0, tiltY: 0, t });
/** Glisser le long de `path` (px d'écran ; monde au zoom 1), 10 échantillons par jambe ; `how` null : doigt resté posé. */
function glide(tool: TraceTool, id: number, path: readonly (readonly [number, number])[], how: CloseReason | null = "end"): void {
  clock += 1000;
  tool.begin(id, [at(path[0]![0], path[0]![1])]);
  for (let k = 1; k < path.length; k++) {
    const [ax, ay] = path[k - 1]!;
    const [bx, by] = path[k]!;
    for (let i = 1; i <= 10; i++) tool.extend(id, [at(ax + ((bx - ax) * i) / 10, ay + ((by - ay) * i) / 10)], []);
  }
  if (how !== null) tool.close(id, how);
}
/** Toucher en (x, y), `dt` ms après le précédent. */
function tap(tool: TraceTool, id: number, x: number, y: number, dt = 1000): void {
  clock += dt;
  tool.begin(id, [at(x, y)]);
  tool.close(id, "end");
}
const verts = (e: ShapeElement | undefined): [number, number][] => (e ? worldPoints(e) : []);
type AddShape = Extract<Command, { type: "AddShape" }>;
const STAIRS_PATH: [number, number][] = [[40, 40], [80, 40], [80, 80], [120, 80], [120, 120], [160, 120], [160, 160], [40, 160], [40, 40]];
const STAIRS: [number, number][] = STAIRS_PATH.slice(0, -1);
const ISO_H = 20 * Math.sqrt(3);
const RHOMBUS_PATH: [number, number][] = [[4 * ISO_H, 160], [4 * ISO_H, 240], [6 * ISO_H, 200], [6 * ISO_H, 120], [4 * ISO_H, 160]];

describe("Tracé sur grille : gestes et écriture (OG71 T5)", () => {
  it("S1 : un L au doigt, puis Terminer : une ligne ouverte de 3 sommets, une étape (D3, D11)", () => {
    const s = setup({ touch: true });
    glide(s.tool, 1, [[40, 40], [160, 40], [160, 120]]);
    expect(s.runs).toEqual([]);
    s.tool.finish();
    expect(s.runs.map((r) => r.type)).toEqual(["AddShape"]);
    expect(s.runs[0]).toMatchObject({ shape: "line", x0: 40, y0: 40, x1: 160, y1: 120, points: [160, 40], fill: null });
    expect(verts(s.lines()[0])).toEqual([[40, 40], [160, 40], [160, 120]]);
    s.doc.undo();
    expect(s.lines()).toHaveLength(0);
  });

  it("D11 : nœuds alignés fusionnés ; un retour en arrière efface", () => {
    const s = setup({ touch: true });
    glide(s.tool, 1, [[40, 40], [200, 40], [120, 40]]);
    s.tool.finish();
    expect(s.runs[0]).toMatchObject({ x0: 40, y0: 40, x1: 120, y1: 40 });
    expect((s.runs[0] as AddShape).points).toBeUndefined();
  });

  it("D11 : un pas diagonal entre deux échantillons est découpé au coin, la direction en cours prolongée", () => {
    const s = setup({ touch: true });
    s.tool.begin(1, [at(40, 40)]);
    s.tool.extend(1, [at(120, 40)], []);
    s.tool.extend(1, [at(200, 120)], []);
    s.tool.close(1, "end");
    s.tool.finish();
    expect(s.runs[0]).toMatchObject({ x0: 40, y0: 40, x1: 200, y1: 120, points: [200, 40] });
  });

  for (const [name, core] of [["faux cœur", fakeCore], ["vrai cœur", wasmCore]] as const) {
    it.skipIf(core === null)(`S2 (${name}, H-12) : escalier revenu au premier sommet : ligne fermée remplie du fond courant, un sommet par coin, une étape (D4, D7, D15)`, () => {
      const s = setup({ core: core!, touch: true, style: { background: "#ff0000" } });
      glide(s.tool, 1, STAIRS_PATH);
      expect(s.runs).toEqual([]);
      expect(s.inserts()).toBe(1);
      const [l] = s.lines();
      expect(l?.shape.polygon).toBe(true);
      expect(l?.shape.fill).toBe("#ff0000");
      expect(verts(l)).toEqual(STAIRS);
      expect(s.tool.drafting()).toBe(false);
      s.doc.undo();
      expect(s.lines()).toHaveLength(0);
    });
  }

  it("S3 : toucher nœud après nœud ; diagonale droite ; reprise après un déplacement de vue (revue 1) ; Retirer ; changer d'outil pose la forme ouverte (D12, D14, D16, D17)", () => {
    const s = setup({ touch: true });
    tap(s.tool, 1, 40, 40);
    tap(s.tool, 2, 120, 40);
    tap(s.tool, 3, 160, 80);
    tap(s.tool, 4, 160, 160);
    s.setCamera({ zoom: 2, tx: -100, ty: 0 });
    tap(s.tool, 5, 2 * 240 - 100, 2 * 160);
    expect(s.tool.live().overlay?.shapes[0]?.x1).toBe(240);
    expect(s.tool.removeLast()).toBe(true);
    s.tool.leave?.("tool");
    expect(s.runs).toHaveLength(1);
    expect(s.runs[0]).toMatchObject({ x0: 40, y0: 40, x1: 160, y1: 160, points: [120, 40, 160, 80] });
  });

  it("D13 : sans grille, au doigt un geste sous 8 px est un toucher (sommet au contact) ; à la souris, 5 px font un glisser (sommet au relâché)", () => {
    const t = setup({ grid: null, touch: true });
    tap(t.tool, 1, 40, 40);
    t.tool.begin(2, [at(100, 50)]);
    t.tool.extend(2, [at(106, 54)], []);
    t.tool.close(2, "end");
    t.tool.finish();
    expect(t.runs[0]).toMatchObject({ x0: 40, y0: 40, x1: 100, y1: 50 });
    const m = setup({ grid: null });
    tap(m.tool, 1, 40, 40);
    m.tool.begin(2, [at(100, 50)]);
    m.tool.extend(2, [at(104, 53)], []);
    m.tool.close(2, "end");
    m.tool.finish();
    expect(m.runs[0]).toMatchObject({ x0: 40, y0: 40, x1: 104, y1: 53 });
  });

  it("S7 : double toucher sur le dernier sommet : fin ouverte ; ailleurs : un sommet, pas de fin (D16) ; un geste levé sur son nœud reste un toucher (D13)", () => {
    const s = setup({ touch: true });
    tap(s.tool, 1, 40, 40);
    tap(s.tool, 2, 120, 40);
    tap(s.tool, 3, 120, 120);
    tap(s.tool, 4, 200, 200);
    tap(s.tool, 5, 200, 200, 120);
    expect(s.runs).toEqual([]);
    expect(s.tool.drafting()).toBe(true);
    clock += 1000;
    s.tool.begin(6, [at(200, 200)]);
    s.tool.extend(6, [at(210, 205)], []);
    s.tool.close(6, "end");
    tap(s.tool, 7, 203, 198, 120);
    expect(s.runs.map((r) => r.type)).toEqual(["AddShape"]);
    expect(verts(s.lines()[0])).toEqual([[40, 40], [120, 40], [120, 120], [200, 200]]);
  });

  it("S7 : une ligne de deux points se pose ; un sommet seul n'écrit rien (D3)", () => {
    const s = setup({ touch: true });
    tap(s.tool, 1, 40, 40);
    s.tool.finish();
    expect(s.runs).toEqual([]);
    tap(s.tool, 2, 40, 40);
    tap(s.tool, 3, 160, 40);
    s.tool.finish();
    expect(s.runs).toEqual([expect.objectContaining({ type: "AddShape", x0: 40, y0: 40, x1: 160, y1: 40 })]);
    expect("points" in s.runs[0]!).toBe(false);
  });

  it("D6 : un aller-retour sur une même ligne ne ferme pas et n'écrit rien", () => {
    const s = setup({ touch: true });
    glide(s.tool, 1, [[40, 40], [120, 40], [40, 40]]);
    expect(s.inserts()).toBe(0);
    expect(s.runs).toEqual([]);
    expect(s.tool.drafting()).toBe(true);
  });

  it("D15 : un glisser qui passe sur le premier sommet sans s'y lever ne ferme pas", () => {
    const s = setup({ touch: true });
    glide(s.tool, 1, [[40, 40], [120, 40], [120, 120], [40, 120], [40, 40], [40, 0]]);
    expect(s.inserts()).toBe(0);
    s.tool.finish();
    expect(verts(s.lines()[0])).toEqual([[40, 40], [120, 40], [120, 120], [40, 120], [40, 0]]);
  });

  it("D7 : style courant ; forme ouverte sans fond, aspect « sharp » même si Angles est « round »", () => {
    const s = setup({ touch: true, style: { background: "#00ff00", roundness: "round", color: "#123456", width: 8 } });
    glide(s.tool, 1, [[40, 40], [160, 40], [160, 120]]);
    s.tool.finish();
    expect(s.runs[0]).toMatchObject({ style: { color: "#123456", width: 8 }, fill: null });
    expect((s.runs[0] as AddShape).look?.roundness).not.toBe("round");
  });

  it("D6, H-11 : au-delà de 514 sommets, le point de plus est refusé", () => {
    const s = setup({ grid: null });
    for (let i = 0; i < MAX_TRACE_VERTICES + 3; i++) tap(s.tool, i + 1, 20 * i, (i % 2) * 20);
    s.tool.finish();
    expect((s.runs[0] as AddShape).points).toHaveLength((MAX_TRACE_VERTICES - 2) * 2);
  });

  it("H-10 (revue 2) : un abort (paume, second doigt) retire les sommets du geste et garde le tracé ouvert ; un cancel garde les sommets reçus", () => {
    const s = setup({ touch: true });
    glide(s.tool, 1, [[40, 40], [120, 40]]);
    glide(s.tool, 2, [[120, 40], [120, 160]], "abort");
    expect(s.tool.drafting()).toBe(true);
    glide(s.tool, 3, [[120, 40], [200, 40], [200, 80]], "cancel");
    s.tool.finish();
    expect(verts(s.lines()[0])).toEqual([[40, 40], [200, 40], [200, 80]]);
    const t = setup({ touch: true });
    glide(t.tool, 1, [[40, 40], [120, 40]], "abort");
    expect(t.tool.drafting()).toBe(false);
  });

  it("D16, H-13 (revue 3) : changer de page termine la forme ouverte sur la page d'ouverture", () => {
    const s = setup({ touch: true });
    glide(s.tool, 1, [[40, 40], [160, 40]]);
    const other = s.doc.apply({ type: "AddPage", after: s.page }).pages[0]!;
    s.setPage(other);
    s.tool.leave?.("page");
    expect(s.runs.find((r) => r.type === "AddShape")).toMatchObject({ page: s.page });
    expect(s.tool.drafting()).toBe(false);
  });

  it("S8 (revue 5) : aimant coupé le temps d'Alt : sommets libres, segment droit au relâché, Maj à 15° (D27)", () => {
    const s = setup({ touch: true });
    s.mods.alt = true;
    glide(s.tool, 1, [[43, 47], [143, 97]]);
    s.mods.shift = true;
    glide(s.tool, 2, [[143, 97], [243, 120]]);
    s.mods.alt = false;
    s.mods.shift = false;
    glide(s.tool, 3, [[243, 120], [283, 160]]);
    s.tool.finish();
    const v = verts(s.lines()[0]);
    expect(v.slice(0, 2)).toEqual([[43, 47], [143, 97]]);
    const deg = (Math.atan2(v[2]![1] - 97, v[2]![0] - 143) * 180) / Math.PI;
    expect(Math.abs(deg / 15 - Math.round(deg / 15))).toBeLessThan(1e-6);
    expect(v[v.length - 1]).toEqual([280, 160]);
  });

  it("S8 : page sans grille : un toucher pose un sommet au point brut", () => {
    const s = setup({ grid: null, touch: true });
    tap(s.tool, 1, 41, 43);
    tap(s.tool, 2, 97, 101);
    s.tool.finish();
    expect(s.runs[0]).toMatchObject({ x0: 41, y0: 43, x1: 97, y1: 101 });
  });

  it("D22, D23 : calque : anneau de 12 px au survol, 28 px au doigt avec pastille témoin ; élastique ; halo sur le premier sommet", () => {
    const m = setup();
    m.tool.hover?.(43, 38);
    expect(m.tool.live().overlay?.trace).toEqual({ ring: { x: 40, y: 40, r: RING_PX }, witness: null, halo: null, elastic: null });
    tap(m.tool, 1, 40, 40);
    tap(m.tool, 2, 120, 40);
    tap(m.tool, 3, 120, 120);
    m.tool.hover?.(42, 41);
    expect(m.tool.live().overlay?.trace).toMatchObject({ halo: { x: 40, y: 40 }, elastic: [120, 120, 40, 40] });
    const t = setup({ touch: true });
    t.tool.begin(1, [at(45, 35)]);
    expect(t.tool.live().overlay?.trace).toEqual({ ring: { x: 40, y: 40, r: RING_TOUCH_PX }, witness: { x: 45, y: 35 }, halo: null, elastic: null });
  });

  it("D17 : Retirer avec un seul sommet abandonne le tracé ; état publié au premier sommet et à l'abandon", () => {
    const s = setup({ touch: true });
    tap(s.tool, 1, 40, 40);
    expect(s.states()).toBe(1);
    expect(s.tool.removeLast()).toBe(true);
    expect(s.tool.drafting()).toBe(false);
    expect(s.states()).toBe(2);
    expect(s.tool.removeLast()).toBe(false);
  });

  it("D25 (lignes, x libre) : le glisser suit la ligne sans découper ; l'écriture reste une étape", () => {
    const s = setup({ grid: rowsGrid(), touch: true });
    glide(s.tool, 1, [[40, 40], [160, 40]]);
    s.tool.finish();
    expect(s.runs.map((r) => r.type)).toEqual(["AddShape"]);
  });

  describe.skipIf(wasmCore === null)("S6 : isométrique sur le vrai cœur", () => {
    it("losange 2 × 2 le long de b2 et de b1 − b2 : 4 sommets, chacun sur un nœud, forme fermée (D11)", () => {
      const s = setup({ core: wasmCore!, grid: iso(40), touch: true });
      glide(s.tool, 1, RHOMBUS_PATH);
      const [l] = s.lines();
      expect(l?.shape.polygon).toBe(true);
      const v = verts(l);
      expect(v).toHaveLength(4);
      RHOMBUS_PATH.slice(0, -1).forEach(([x, y], i) => {
        expect(v[i]![0]).toBeCloseTo(x, 6);
        expect(v[i]![1]).toBeCloseTo(y, 6);
      });
    });
  });
});
```

- [ ] **Étape 2 : lancer le test, constater l'échec**

Commande : `cd /Users/jeromedenis/.cache/tmp/og71-wt-T5/apps/web && ROOMBOARD_WASM_REQUIRED=1 nice -n 19 npx vitest run src/engine/tools/trace.test.ts 2>&1 | tail -20`
Attendu : `FAIL`, avec « Failed to resolve import "./trace" ».

- [ ] **Étape 3 : écrire l'outil** — `apps/web/src/engine/tools/trace.ts`

```ts
/**
 * Outil Tracé sur grille (OG71, C1 avec l'étiquette de C3) : une ligne continue qui suit la grille, nœud après nœud,
 * écrite en une étape. Ligne ouverte : une `AddShape line` (D3). Ligne fermée et remplissable : composée dans un extrait
 * vide (rectangle, `ShapeToPolygon`, `SetLinePoints`) puis insérée par `ctx.insert`, une transaction (D4, DA-1), sans
 * changer d'outil (D5). Glisser : le trait suit les lignes de la grille (D11) ; toucher : un sommet par nœud, segment
 * élastique (D12, D13) ; reprise depuis le dernier sommet (D14) ; fermeture sur le premier sommet (D15) ; fin ouverte
 * (D16). Aimant : `magnet.ts` seul (D9) ; maille et découpage : `grid-walk.ts` (D10, DA-2). Aimant coupé ou page sans
 * grille : sommets libres, Maj (ou le doigt tardif) à 15° (D27). Aucune liaison des bouts (D8).
 */
import type { StrokeStyle } from "../../core/api";
import { lookFrom, type Look } from "../../core/look";
import { MAX_INNER_POINTS } from "../../core/shapes";
import { screenToWorld, worldToScreen } from "../camera";
import { DOUBLE_TAP_PX, isDoubleTap, type Tap } from "../input/double-tap";
import type { CloseReason } from "../input/gesture";
import { DEFAULT_ITEM_STYLE, type ItemStyle } from "../item-style";
import { EMPTY_OVERLAY, type ShapePreview, type TraceOverlay } from "../render/overlay";
import { newSeed } from "../render/sketch";
import { latticeOf, pushVertex, samePt, walk, type Lattice, type Pt } from "./grid-walk";
import { magnetOn, magnetPoint } from "./magnet";
import { constrainEnd, MIN_SHAPE_PX } from "./shape";
import { HOLD_SLOP } from "./table";
import { NO_LIVE, type LivePart, type ToolContext, type TraceTool } from "./tool";

/** D6 : `MAX_INNER_POINTS` + 2 sommets au plus ; au-delà, le point est refusé. */
export const MAX_TRACE_VERTICES = MAX_INNER_POINTS + 2;
export const LIMIT_MESSAGE = "Limite de points atteinte";
/** D23 : rayon de l'anneau du nœud visé, px d'écran : souris et stylet, doigt. */
export const RING_PX = 12;
export const RING_TOUCH_PX = 28;
/** D15, D27 : portée du premier sommet quand les sommets sont libres, px d'écran : souris et stylet, doigt. */
export const CLOSE_REACH_PX = 12;
export const CLOSE_REACH_TOUCH_PX = 24;

interface Draft {
  readonly page: string;
  readonly style: StrokeStyle;
  /** D7 : fond courant, posé seulement sur une forme fermée. */
  readonly fill: string | null;
  /** D7 : aspects figés au premier sommet, graine comprise (déc. 12) : ligne ouverte (sans fond), forme fermée. */
  readonly openLook: Look | undefined;
  readonly closedLook: Look | undefined;
  readonly seed: number | null;
  pts: Pt[];
  /** D6 : un sommet a été refusé (limite atteinte). */
  full: boolean;
}

interface Contact {
  readonly pointerId: number;
  readonly touch: boolean;
  /** D13 : seuil du toucher, px d'écran : `HOLD_SLOP` au doigt, `MIN_SHAPE_PX` à la souris et au stylet. */
  readonly slop: number;
  readonly sx0: number;
  readonly sy0: number;
  readonly t0: number;
  /** Plus grand écart au contact, px d'écran. */
  moved: number;
  /** Nœud du contact, ou point brut sans maille. */
  readonly node0: Pt;
  /** Sommets d'avant le geste : un `abort` les rend (H-10). */
  readonly before: readonly Pt[];
  /** Maille lue au contact (aimant et Alt compris), gardée pour tout le geste. */
  readonly lattice: Lattice | null;
  /** Point visé (monde) et point du doigt (monde, pastille témoin). */
  aim: Pt;
  at: Pt;
}

/** Point visé hors d'un contact (survol souris ou stylet ; curseur-nœud, T6) et sa maille. */
interface Aim {
  readonly at: Pt;
  readonly lattice: Lattice | null;
}

interface TapMark extends Tap {
  /** Le toucher tombe à moins de `DOUBLE_TAP_PX` du dernier sommet d'avant lui (D16). */
  readonly onLast: boolean;
}

const NONE: ReadonlySet<string> = new Set<string>();

/** D6 : trois sommets distincts au moins et une aire non nulle (lacet ≠ 0). */
function closable(ring: readonly Pt[]): boolean {
  if (new Set(ring.map(([x, y]) => `${x},${y}`)).size < 3) return false;
  let twice = 0;
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i]!;
    const q = ring[(i + 1) % ring.length]!;
    twice += p[0] * q[1] - q[0] * p[1];
  }
  return Math.abs(twice) > 1e-6;
}
/** Sommets, sans le dernier quand il répète le premier. */
const ringPart = (pts: readonly Pt[]): readonly Pt[] => (pts.length > 1 && samePt(pts[0]!, pts[pts.length - 1]!) ? pts.slice(0, -1) : pts);
/** D15 : forme revenue sur son premier sommet, D6 satisfait : son anneau (premier sommet non répété) ; sinon null. */
const closedRing = (pts: readonly Pt[]): readonly Pt[] | null =>
  pts.length >= 4 && samePt(pts[0]!, pts[pts.length - 1]!) && closable(pts.slice(0, -1)) ? pts.slice(0, -1) : null;

export function createTraceTool(ctx: ToolContext, style: () => ItemStyle): TraceTool {
  let draft: Draft | null = null;
  let contact: Contact | null = null;
  let hover: Aim | null = null;
  let lastTap: TapMark | null = null;

  const changed = (): void => {
    ctx.requestFrame?.();
  };
  /** Maille de la page montrée si l'aimant est allumé (Alt relâchée, D9) ; null : sommets libres (D27). */
  const snapOn = (): Lattice | null => (magnetOn(ctx) ? latticeOf(ctx.doc.page(ctx.page())?.grid ?? null) : null);
  /** Nœud visé : celui du cœur (`magnetPoint`) si une maille accroche, sinon le point brut. */
  const aimOf = (l: Lattice | null, p: Pt): Pt => (l !== null ? magnetPoint(ctx, ctx.page(), p[0], p[1]) : p);
  const last = (d: Draft): Pt => d.pts[d.pts.length - 1]!;
  /** D27 : sommets libres ; Maj (ou le doigt tardif) contraint à 15° depuis le dernier sommet. */
  const free = (p: Pt): Pt => {
    if (draft === null || ctx.shift?.() !== true) return p;
    const [x0, y0] = last(draft);
    return constrainEnd("line", x0, y0, p[0], p[1]);
  };
  /** Ajoute un sommet (fusion des alignés, D11) ; au-delà de la limite, le refuse (D6). */
  const add = (d: Draft, p: Pt): void => {
    const next = pushVertex(d.pts, p);
    if (next.length > MAX_TRACE_VERTICES) {
      d.full = true;
      return;
    }
    d.pts = next;
  };
  /** D11 : la tête suit le nœud visé le long des lignes de la grille, direction en cours prolongée d'abord. */
  const follow = (d: Draft, l: Lattice, n: Pt): void => {
    const head = last(d);
    if (samePt(head, n)) return;
    const prev = d.pts[d.pts.length - 2];
    const dir: Pt | null = prev === undefined ? null : [head[0] - prev[0], head[1] - prev[1]];
    for (const p of walk(head, n, l, dir)) add(d, p);
  };
  /** Premier sommet : style courant, aspect « sharp », graine tirée ici (D7). */
  const open = (p: Pt): Draft => {
    const st: ItemStyle = { ...DEFAULT_ITEM_STYLE, ...style() };
    const seed = st.roughness > 0 ? newSeed() : null;
    const base = {
      ...st,
      roundness: "sharp" as const,
      elbowed: false,
      startArrowhead: DEFAULT_ITEM_STYLE.startArrowhead,
      endArrowhead: DEFAULT_ITEM_STYLE.endArrowhead,
      textAlign: "left" as const,
    };
    const d: Draft = {
      page: ctx.page(),
      style: { color: st.color, width: st.width },
      fill: st.background,
      openLook: lookFrom({ ...base, fillStyle: "solid" }, seed),
      closedLook: lookFrom({ ...base, fillStyle: st.background === null ? "solid" : st.fillStyle }, seed),
      seed,
      pts: [p],
      full: false,
    };
    draft = d;
    ctx.stateChanged?.();
    return d;
  };
  /** D3 : ligne ouverte, une `AddShape` ; un sommet seul n'écrit rien. */
  const writeOpen = (d: Draft): void => {
    if (d.pts.length < 2) return;
    const [x0, y0] = d.pts[0]!;
    const [x1, y1] = last(d);
    const inner = d.pts.slice(1, -1).flat();
    ctx.run({
      type: "AddShape", page: d.page, shape: "line", x0, y0, x1, y1, style: d.style, fill: null,
      ...(inner.length > 0 ? { points: inner } : {}),
      ...(d.openLook ? { look: d.openLook } : {}),
    });
  };
  /** D4, DA-1 : forme fermée composée dans un extrait vide (aucune étape du document), insérée en une transaction ;
   *  faux si le cœur refuse. Patron de `engine.duplicate` ; l'extrait est libéré dans tous les cas. */
  const writeClosed = (d: Draft, ring: readonly Pt[]): boolean => {
    if (ctx.insert === undefined) return false;
    const frag = ctx.doc.extract(d.page, []);
    try {
      const page = frag.pageIds()[0];
      if (page === undefined) return false;
      const xs = ring.map((p) => p[0]);
      const ys = ring.map((p) => p[1]);
      const id = frag.apply({
        type: "AddShape", page, shape: "rect", x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys),
        style: d.style, fill: d.fill, ...(d.closedLook ? { look: d.closedLook } : {}),
      }).ids[0];
      if (id === undefined) return false;
      frag.apply({ type: "ShapeToPolygon", id });
      frag.apply({ type: "SetLinePoints", id, points: ring.flat(), start: null, end: null });
      return ctx.insert(frag) !== null;
    } catch {
      return false;
    } finally {
      frag.free();
    }
  };
  /** Fin du tracé : forme fermée si `ring` ; sinon, ou si le cœur la refuse, ligne ouverte. */
  const settle = (ring: readonly Pt[] | null): void => {
    const d = draft;
    if (d === null) return;
    draft = null;
    lastTap = null;
    if (ring === null || !writeClosed(d, ring)) writeOpen(d);
    ctx.stateChanged?.();
    changed();
  };
  /** D17 : retire le dernier sommet ; un seul : abandonne le tracé ; faux sans tracé. */
  const removeLast = (): boolean => {
    const d = draft;
    if (d === null) return false;
    d.full = false;
    if (d.pts.length <= 1) {
      draft = null;
      lastTap = null;
      ctx.stateChanged?.();
    } else d.pts = d.pts.slice(0, -1);
    changed();
    return true;
  };
  /** D16 : termine ouvert (Terminer, Échap, double toucher, changement d'outil ou de page). */
  const finish = (): void => {
    if (draft !== null) settle(null);
  };
  /** Le toucher en (sx, sy) écran tombe à moins de `DOUBLE_TAP_PX` du dernier sommet de `before`. */
  const onLast = (before: readonly Pt[], sx: number, sy: number): boolean => {
    const p = before[before.length - 1];
    if (p === undefined) return false;
    const [x, y] = worldToScreen(ctx.camera(), p[0], p[1]);
    return Math.hypot(sx - x, sy - y) <= DOUBLE_TAP_PX;
  };
  /** D15 : halo sur le premier sommet quand le point visé y est et que la forme peut se fermer. */
  const haloOf = (d: Draft | null, aim: Aim, touch: boolean): TraceOverlay["halo"] => {
    if (d === null) return null;
    const first = d.pts[0]!;
    const reach = (touch ? CLOSE_REACH_TOUCH_PX : CLOSE_REACH_PX) / ctx.camera().zoom;
    const near = aim.lattice !== null ? samePt(aim.at, first) : Math.hypot(aim.at[0] - first[0], aim.at[1] - first[1]) <= reach;
    return near && closable(ringPart(d.pts)) ? { x: first[0], y: first[1] } : null;
  };
  /** Point visé du calque : le contact, sinon le survol. */
  const aimNow = (): Aim | null => (contact !== null ? { at: contact.aim, lattice: contact.lattice } : hover);

  return {
    begin(pointerId, samples) {
      const s = samples[0];
      if (!s || contact !== null) return;
      const l = snapOn();
      const raw = screenToWorld(ctx.camera(), s.x, s.y);
      const node0 = aimOf(l, raw);
      const before: readonly Pt[] = draft?.pts ?? [];
      if (draft === null) open(node0);
      // D14 : reprise, segment droit du dernier sommet au nœud du contact (sur la grille ; libre : au relâché).
      else if (l !== null) add(draft, node0);
      const touch = ctx.pointerType?.() === "touch";
      contact = { pointerId, touch, slop: touch ? HOLD_SLOP : MIN_SHAPE_PX, sx0: s.x, sy0: s.y, t0: s.t, moved: 0, node0, before, lattice: l, aim: node0, at: raw };
      hover = null;
      changed();
    },
    extend(pointerId, samples) {
      const c = contact;
      const d = draft;
      if (c === null || c.pointerId !== pointerId || d === null || samples.length === 0) return;
      for (const s of samples) {
        c.moved = Math.max(c.moved, Math.hypot(s.x - c.sx0, s.y - c.sy0));
        c.at = screenToWorld(ctx.camera(), s.x, s.y);
        c.aim = c.lattice !== null ? aimOf(c.lattice, c.at) : free(c.at);
        if (c.lattice !== null && c.moved >= c.slop) follow(d, c.lattice, c.aim);
      }
      changed();
    },
    frame() {
      // aperçu calculé dans live()
    },
    close(pointerId: number, how: CloseReason) {
      const c = contact;
      if (c === null || c.pointerId !== pointerId) return;
      contact = null;
      const d = draft;
      if (d === null) return;
      if (how === "abort") {
        // H-10 : paume ou second doigt : les sommets du geste partent, le tracé reste ouvert.
        if (c.before.length === 0) {
          draft = null;
          ctx.stateChanged?.();
        } else d.pts = [...c.before];
        changed();
        return;
      }
      if (how === "cancel") {
        changed(); // D39 : les sommets reçus restent
        return;
      }
      const l = c.lattice;
      // D13 : sous le seuil, ou levé sur le nœud de son contact (nœuds seulement), c'est un toucher.
      const tap = c.moved < c.slop || (l !== null && l.kind !== "rows" && samePt(c.aim, c.node0));
      const mark: TapMark = { t: c.t0, x: c.sx0, y: c.sy0, onLast: onLast(c.before, c.sx0, c.sy0) };
      if (tap && lastTap !== null && lastTap.onLast && mark.onLast && isDoubleTap(lastTap, mark)) {
        settle(null); // D16 : double toucher sur le dernier sommet
        return;
      }
      if (l !== null) {
        if (tap) add(d, c.aim);
        const ring = closedRing(d.pts);
        if (ring !== null) {
          settle(ring);
          return;
        }
      } else {
        // D27 : toucher : sommet au contact (déjà posé pour un premier sommet) ; glisser : sommet au relâché.
        const p = tap ? (c.before.length === 0 ? null : free(c.node0)) : c.aim;
        if (p !== null) {
          const first = d.pts[0]!;
          const reach = (c.touch ? CLOSE_REACH_TOUCH_PX : CLOSE_REACH_PX) / ctx.camera().zoom;
          if (Math.hypot(p[0] - first[0], p[1] - first[1]) <= reach && closable(d.pts)) {
            settle(d.pts);
            return;
          }
          add(d, p);
        }
      }
      lastTap = tap ? mark : null;
      changed();
    },
    live(): LivePart {
      const d = draft;
      const aim = aimNow();
      if (d === null && aim === null) return NO_LIVE;
      const shapes: ShapePreview[] = [];
      if (d !== null && d.pts.length >= 2) {
        const ring = closedRing(d.pts);
        const pts = ring ?? d.pts;
        const look = ring !== null ? d.closedLook : d.openLook;
        const [x0, y0] = pts[0]!;
        const [x1, y1] = pts[pts.length - 1]!;
        shapes.push({
          shape: "line", x0, y0, x1, y1, points: pts.slice(1, -1).flat(), style: d.style, fill: ring !== null ? d.fill : null,
          ...(look ? { look } : {}),
          ...(d.seed !== null ? { seed: d.seed } : {}),
          ...(ring !== null ? { polygon: true as const } : {}),
        });
      }
      let trace: TraceOverlay | undefined;
      if (aim !== null) {
        const touch = contact?.touch === true;
        const gliding = contact !== null && contact.lattice !== null && contact.moved >= contact.slop;
        const tail = d === null ? null : last(d);
        trace = {
          ring: { x: aim.at[0], y: aim.at[1], r: touch ? RING_TOUCH_PX : RING_PX },
          witness: touch && contact !== null ? { x: contact.at[0], y: contact.at[1] } : null,
          halo: haloOf(d, aim, touch),
          elastic: tail !== null && !gliding && !samePt(tail, aim.at) ? [tail[0], tail[1], aim.at[0], aim.at[1]] : null,
        };
      }
      return { strokes: [], erasers: [], hidden: NONE, overlay: { ...EMPTY_OVERLAY, shapes, ...(trace ? { trace } : {}) } };
    },
    active: () => contact !== null,
    hover(sx, sy) {
      if (contact !== null) return;
      const l = snapOn();
      const raw = screenToWorld(ctx.camera(), sx, sy);
      const at = l !== null ? aimOf(l, raw) : free(raw);
      if (hover !== null && (hover.lattice === null) === (l === null) && samePt(hover.at, at)) return;
      hover = { at, lattice: l };
      changed();
    },
    leave() {
      contact = null;
      hover = null;
      lastTap = null;
      finish();
    },
    key: () => false,
    drafting: () => draft !== null,
    removeLast,
    finish,
    showCursor() {},
  };
}
```

- [ ] **Étape 4 : relancer les tests, constater le succès**

Commande : `cd /Users/jeromedenis/.cache/tmp/og71-wt-T5/apps/web && ROOMBOARD_WASM_REQUIRED=1 nice -n 19 npx vitest run src/engine/tools/trace.test.ts src/engine/tools/shape.test.ts src/core/wasm-core.contract.test.ts 2>&1 | tail -20`
Attendu : `Test Files  3 passed (3)`, et aucun `skipped` dans `trace.test.ts`. Puis le typecheck :
`cd /Users/jeromedenis/.cache/tmp/og71-wt-T5/apps/web && npx tsc --noEmit 2>&1 | tail -20`, sans sortie.

Si le test « S2 (vrai cœur) » échoue sur l'extrait (H-12 réfuté), ne pas toucher au Rust. Écrire au rapport le message
du cœur, puis s'arrêter : le repli de DA-1 (`polygon` dans `LineInit`, avec CLI et `FORMAT_LOTS`) demande un nouveau
cadrage.

- [ ] **Étape 5 : commit**

```bash
git -C /Users/jeromedenis/.cache/tmp/og71-wt-T5 add apps/web/src/engine/tools/trace.ts
git -C /Users/jeromedenis/.cache/tmp/og71-wt-T5 add apps/web/src/engine/tools/trace.test.ts
git -C /Users/jeromedenis/.cache/tmp/og71-wt-T5 commit --author="jejeasterix <jejeasterix@users.noreply.github.com>" -m "feat(trace): grid trace tool gestures, open and closed shapes in one step (OG71)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

<a id="tache-t6"></a>
### Tâche T6 — Outil Tracé : clavier (curseur-nœud)

**Objectif :** le Tracé au clavier (D30, D31). Le curseur-nœud apparaît par `showCursor()` (touche 9, câblée par T4)
ou à la première flèche ; une flèche le déplace d'un pas (Maj : 5) le long de la maille de `grid-walk.step`, puis le
pose sur un nœud par `magnetPoint`. Espace pose un sommet, Retour arrière retire le dernier, Entrée termine (fermée si le
curseur est sur le premier sommet), Échap termine ouvert. Sans tracé, Échap cache le curseur ; celui-ci disparaît aussi
au premier geste de pointeur.

**Fichiers :**
- Modifier : `apps/web/src/engine/tools/trace.ts` (le fichier de T5 : imports, état, `aimNow`, `begin`, `leave`, et les membres `key` et `showCursor` de l'objet rendu)
- Modifier : `apps/web/src/engine/tools/trace.test.ts` (un `describe` neuf de 5 tests)

**Interfaces :**
- Consomme : `step`, `Dir` (T1) ; `TraceTool.key`, `TraceTool.showCursor` (T4) ; dans `trace.ts` (T5) : `snapOn`, `aimOf`, `open`, `add`, `last`, `settle`, `removeLast`, `finish`, `changed`, `closable`, `ringPart`, `samePt`, `Aim`.
- Produit : `export const CURSOR_HOME_PX: readonly [number, number] = [320, 240];`. C'est le point d'écran de la scène où naît le curseur-nœud sans tracé ni survol, sous les îlots du haut ; c'est notre lecture du cadrage, qui ne fixe pas ce point. Le comportement de `key(e: KeyLike): boolean` et de `showCursor(): void` est celui de D30.
- Réutilise : `apps/web/src/engine/input/keys.ts:50`, `:143`, `:152`, `:255` — `isPanKey(e)` (Espace), `editAction(e)` (Retour arrière, Échap), `enterAction(e)` (Entrée), `nudgeKey(e)` (flèches, Maj : 5, rien dans un contrôle). `TraceTool.key(e)` les lit tous, sans réécrire leurs conditions (modificateurs, IME, champ de saisie, contrôle).

**Test et commande bornée :**
`cd /Users/jeromedenis/.cache/tmp/og71-wt-T6/apps/web && ROOMBOARD_WASM_REQUIRED=1 nice -n 19 npx vitest run src/engine/tools/trace.test.ts src/engine/input/keys.test.ts 2>&1 | tail -20`
Preuve : `Test Files  2 passed (2)`. Avec `--reporter=verbose`, les 5 tests de « clavier (OG71 T6) » passent, ainsi que
tous ceux de T5, sans `skipped`. Typecheck sans sortie.

**Contraintes (recopiées de Global Constraints) :**
- GC-1 — Machine : le Mac pour l'écriture et les tests unitaires. Tests : `cd <worktree>/apps/web && ROOMBOARD_WASM_REQUIRED=1 nice -n 19 npx vitest run <fichiers> 2>&1 | tail -20`. Typecheck : `cd <worktree>/apps/web && npx tsc --noEmit 2>&1 | tail -20` (aucune sortie, code 0).
- GC-2 — Worktree de la tâche : `/Users/jeromedenis/.cache/tmp/og71-wt-T<n>`, branche `feat/og71-grille-trace--T<n>`. Les modules Wasm ne sont pas suivis par git : on les copie depuis `/Users/jeromedenis/projets/roomboard-og71/apps/web/src/wasm` et `.../wasm-formats`, puis on lance `pnpm install --frozen-lockfile` à la racine du worktree.
- GC-3 — Aucun changement au Rust, au Wasm, au format, aux commandes du cœur ni à la CLI (D34). Aucun fichier touché sous `crates/` ni `apps/cli/`, et `scripts/essais/cli-essai.mjs` reste tel quel.
- GC-4 — Commits : auteur `jejeasterix <jejeasterix@users.noreply.github.com>`, message en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Les fichiers s'ajoutent un par un (jamais `git add -A`, `git add .` ni `git commit -a`). Aucun `--force`, aucun tag, aucune release.
- GC-5 — Le tactile d'abord : cibles d'au moins 48 px, appui long au lieu du clic droit, événements de pointeur (jamais le glisser HTML5). Chaque geste a son équivalent au clavier. Icônes Lucide fines (trait 1,5, `ICON_VIEWBOX`) ; couleurs et rayons par les jetons `--rf-*` de `docs/design/charte.md`.
- GC-6 — Aucun seuil changé, aucun test désactivé ni sauté. Une assertion existante ne change que là où la section le dit (effet voulu par une décision du cadrage), et le rapport la cite.
- GC-9 — Commentaires du code en français, identifiants en anglais, comme le reste du dépôt. Chaque bloc neuf cite sa décision (`OG71 (Dn)`).
- GC-11 — Rapport de la tâche : une ligne `Réutilisation : appelé <module>` ou `Réutilisation : écart — <pourquoi>` pour chaque ligne `Réutilise :` de la section.

**Interdits :** toucher `engine.ts` (la priorité des touches est faite par T4) ; réécrire les conditions des touches au
lieu de lire `keys.ts` ; changer le comportement au pointeur de T5, sauf le curseur caché au premier geste.

**Terminé quand :** les tests passent (ceux de T5 compris), tsc est vide, le commit est fait, et la ligne
`Réutilisation` figure au rapport.

**Étapes :**

- [ ] **Étape 0 : worktree (si l'orchestrateur ne l'a pas créé)** — la base doit contenir T5.

```bash
git -C /Users/jeromedenis/projets/roomboard-og71 worktree add /Users/jeromedenis/.cache/tmp/og71-wt-T6 -b feat/og71-grille-trace--T6 feat/og71-grille-trace
cp -R /Users/jeromedenis/projets/roomboard-og71/apps/web/src/wasm /Users/jeromedenis/projets/roomboard-og71/apps/web/src/wasm-formats /Users/jeromedenis/.cache/tmp/og71-wt-T6/apps/web/src/
cd /Users/jeromedenis/.cache/tmp/og71-wt-T6 && pnpm install --frozen-lockfile 2>&1 | tail -3
```

- [ ] **Étape 1 : écrire les tests qui échouent** — à la fin de `apps/web/src/engine/tools/trace.test.ts`, en ajoutant
  `import type { KeyLike } from "../input/keys";` aux imports :

```ts
describe("Tracé sur grille : clavier (OG71 T6)", () => {
  const k = (key: string, o: Partial<KeyLike> = {}): KeyLike => ({ key, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, isComposing: false, target: null, ...o });

  it("S4 : curseur-nœud, flèches (Maj : 5 cases), Espace, Retour arrière, retour au premier sommet, Entrée : forme fermée en une étape (D30)", () => {
    const s = setup();
    s.tool.showCursor();
    expect(s.tool.live().overlay?.trace?.ring).toEqual({ x: 320, y: 240, r: RING_PX });
    expect(s.tool.key(k(" "))).toBe(true);
    expect(s.tool.key(k("ArrowRight", { shiftKey: true }))).toBe(true);
    s.tool.key(k(" "));
    s.tool.key(k("ArrowDown"));
    s.tool.key(k(" "));
    expect(s.tool.key(k("Backspace"))).toBe(true);
    s.tool.key(k("ArrowDown"));
    s.tool.key(k(" "));
    s.tool.key(k("ArrowLeft", { shiftKey: true }));
    s.tool.key(k(" "));
    s.tool.key(k("ArrowUp"));
    s.tool.key(k("ArrowUp"));
    expect(s.tool.key(k("Enter"))).toBe(true);
    expect(s.runs).toEqual([]);
    expect(s.inserts()).toBe(1);
    expect(verts(s.lines()[0])).toEqual([[320, 240], [520, 240], [520, 320], [320, 320]]);
    s.doc.undo();
    expect(s.lines()).toHaveLength(0);
  });

  it("D30 : sans grille, pas de 10 unités (Maj : 50) ; la première flèche montre le curseur sans le déplacer", () => {
    const s = setup({ grid: null });
    expect(s.tool.key(k("ArrowRight"))).toBe(true);
    expect(s.tool.live().overlay?.trace?.ring).toMatchObject({ x: 320, y: 240 });
    s.tool.key(k("ArrowRight"));
    s.tool.key(k("ArrowDown", { shiftKey: true }));
    expect(s.tool.live().overlay?.trace?.ring).toMatchObject({ x: 330, y: 290 });
  });

  it("D31 : Espace sans curseur n'est pas pris ; rien dans un champ ni avec Ctrl ; Entrée et Retour arrière sans tracé : non pris", () => {
    const s = setup();
    expect(s.tool.key(k(" "))).toBe(false);
    expect(s.tool.key(k("ArrowLeft", { target: { tagName: "INPUT", type: "text" } }))).toBe(false);
    expect(s.tool.key(k("ArrowLeft", { ctrlKey: true }))).toBe(false);
    expect(s.tool.key(k("Enter"))).toBe(false);
    expect(s.tool.key(k("Backspace"))).toBe(false);
  });

  it("S7, D30 : Échap termine ouvert ; sans tracé, Échap cache le curseur, puis n'est plus pris", () => {
    const s = setup();
    s.tool.showCursor();
    s.tool.key(k(" "));
    s.tool.key(k("ArrowRight"));
    s.tool.key(k(" "));
    expect(s.tool.key(k("Escape"))).toBe(true);
    expect(s.runs[0]).toMatchObject({ type: "AddShape", x0: 320, y0: 240, x1: 360, y1: 240 });
    expect(s.tool.key(k("Escape"))).toBe(true);
    expect(s.tool.live().overlay).toBeUndefined();
    expect(s.tool.key(k("Escape"))).toBe(false);
  });

  it("D30 : Entrée hors du premier sommet termine ouvert ; le curseur disparaît au premier geste de pointeur", () => {
    const s = setup();
    s.tool.showCursor();
    s.tool.key(k(" "));
    s.tool.key(k("ArrowRight"));
    s.tool.key(k(" "));
    expect(s.tool.key(k("Enter"))).toBe(true);
    expect(s.runs).toHaveLength(1);
    expect(s.inserts()).toBe(0);
    tap(s.tool, 9, 40, 40);
    expect(s.tool.key(k(" "))).toBe(false);
  });
});
```

- [ ] **Étape 2 : lancer les tests, constater l'échec**

Commande : `cd /Users/jeromedenis/.cache/tmp/og71-wt-T6/apps/web && ROOMBOARD_WASM_REQUIRED=1 nice -n 19 npx vitest run src/engine/tools/trace.test.ts 2>&1 | tail -20`
Attendu : `FAIL` sur les 5 tests « clavier » (`key` rend toujours `false`, aucun anneau après `showCursor`).

- [ ] **Étape 3 : modifier `trace.ts`**

1. Imports : remplacer `import { latticeOf, pushVertex, samePt, walk, type Lattice, type Pt } from "./grid-walk";` par
   `import { latticeOf, pushVertex, samePt, step, walk, type Dir, type Lattice, type Pt } from "./grid-walk";`, et
   ajouter `import { editAction, enterAction, inControl, isPanKey, nudgeKey, type KeyLike } from "../input/keys";`.
2. Après `export const CLOSE_REACH_TOUCH_PX = 24;`, ajouter :

```ts
/** D30 : sans tracé ni survol, le curseur-nœud naît ici (px d'écran de la scène, sous les îlots du haut). */
export const CURSOR_HOME_PX: readonly [number, number] = [320, 240];
```

3. Après `let lastTap: TapMark | null = null;`, ajouter :

```ts
  /** D30 : curseur-nœud du clavier (et sa maille), ou null s'il est caché ; `row` : rangée de départ du zigzag isométrique. */
  let cursor: Aim | null = null;
  let row = 0;
```

4. Remplacer `const aimNow = (): Aim | null => (contact !== null ? { at: contact.aim, lattice: contact.lattice } : hover);`
   par :

```ts
  const aimNow = (): Aim | null => (contact !== null ? { at: contact.aim, lattice: contact.lattice } : (hover ?? cursor));
  /** D30 : montre le curseur-nœud au dernier sommet, sinon au survol, sinon à `CURSOR_HOME_PX`, posé sur un nœud. */
  const showCursor = (): void => {
    const l = snapOn();
    const from: Pt = draft !== null ? last(draft) : (hover?.at ?? screenToWorld(ctx.camera(), CURSOR_HOME_PX[0], CURSOR_HOME_PX[1]));
    const at = aimOf(l, from);
    cursor = { at, lattice: l };
    row = at[1];
    changed();
  };
  /** D30 : un pas de maille (`grid-walk.step`), puis le nœud du cœur ; l'aimant est relu à chaque flèche. */
  const moveCursor = (dir: Dir, n: number): void => {
    if (cursor === null) return;
    const l = snapOn();
    const at = aimOf(l, step(cursor.at, dir, l, n, row));
    if (dir === "up" || dir === "down" || l?.kind !== "nodes-iso") row = at[1];
    cursor = { at, lattice: l };
    changed();
  };
  /** D30 : Espace pose un sommet au curseur (le premier ouvre le tracé). */
  const placeCursor = (): void => {
    if (cursor === null) return;
    if (draft === null) open(cursor.at);
    else add(draft, cursor.at);
    changed();
  };
  /** D30, D15 : Entrée termine ; fermée si le curseur est sur le premier sommet et D6 satisfait ; faux sans tracé. */
  const enter = (): boolean => {
    const d = draft;
    if (d === null) return false;
    const ring = ringPart(d.pts);
    if (cursor !== null && samePt(cursor.at, d.pts[0]!) && closable(ring)) settle(ring);
    else settle(null);
    return true;
  };
  /** D30, D31 : touches du Tracé, lues par les reconnaisseurs de `keys.ts` (modificateurs, IME, champ, contrôle). */
  const key = (e: KeyLike): boolean => {
    const nudge = nudgeKey(e);
    if (nudge !== null) {
      if (cursor === null) showCursor();
      else moveCursor(nudge.dx < 0 ? "left" : nudge.dx > 0 ? "right" : nudge.dy < 0 ? "up" : "down", Math.abs(nudge.dx) + Math.abs(nudge.dy));
      return true;
    }
    if (isPanKey(e)) {
      // D31 : Espace n'est pris que curseur montré ; sinon espace + glisser déplace la vue comme avant.
      if (cursor === null || inControl(e.target)) return false;
      placeCursor();
      return true;
    }
    if (enterAction(e)) return enter();
    const edit = editAction(e);
    if (edit === "delete") return e.key === "Backspace" && removeLast();
    if (edit === "escape") {
      if (draft !== null) {
        finish();
        return true;
      }
      if (cursor === null) return false;
      cursor = null;
      changed();
      return true;
    }
    return false;
  };
```

5. Dans `begin`, remplacer `      hover = null;` par :

```ts
      hover = null;
      cursor = null; // D30 : le curseur-nœud disparaît au premier geste de pointeur
```

6. Dans `leave()`, après `lastTap = null;`, ajouter `cursor = null;`.
7. Dans l'objet rendu, remplacer `key: () => false,` par `key,` et `showCursor() {},` par `showCursor,`.

- [ ] **Étape 4 : relancer les tests, constater le succès**

Commande : `cd /Users/jeromedenis/.cache/tmp/og71-wt-T6/apps/web && ROOMBOARD_WASM_REQUIRED=1 nice -n 19 npx vitest run src/engine/tools/trace.test.ts src/engine/input/keys.test.ts 2>&1 | tail -20`
Attendu : `Test Files  2 passed (2)`, sans `skipped`. Puis le typecheck : `cd /Users/jeromedenis/.cache/tmp/og71-wt-T6/apps/web && npx tsc --noEmit 2>&1 | tail -20`, sans sortie.

- [ ] **Étape 5 : commit**

```bash
git -C /Users/jeromedenis/.cache/tmp/og71-wt-T6 add apps/web/src/engine/tools/trace.ts
git -C /Users/jeromedenis/.cache/tmp/og71-wt-T6 add apps/web/src/engine/tools/trace.test.ts
git -C /Users/jeromedenis/.cache/tmp/og71-wt-T6 commit --author="jejeasterix <jejeasterix@users.noreply.github.com>" -m "feat(trace): keyboard node cursor for the grid trace tool (OG71)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

<a id="tache-t7"></a>
### Tâche T7 — HUD : boutons, étiquettes, branchement de la session

**Objectif :** l'outil Tracé pilote le HUD de T3.
- Boutons posés au dernier sommet : « Terminer » dès deux sommets, « Retirer le dernier point » dès un (D24).
- Étiquette « N cases » sur le segment en cours, seulement sur `nodes-ortho` et `nodes-iso` (D25).
- À la fermeture, « Aire : … · Périmètre : … » au centre de la boîte, sans boutons, jusqu'au prochain contact ou au
  changement d'outil (D26) ; « Limite de points atteinte » (D6).
- La vue bouge : le HUD est caché, puis replacé quand elle s'arrête (D24).
- `board-session.ts` crée le HUD et la fabrique `trace` (DA-4).

**Fichiers :**
- Modifier : `apps/web/src/engine/tools/trace.ts` (signature, état, `changed`, `settle`, `begin`, `frame`, `leave`, appel de `settle` dans `close` et dans `enter`)
- Modifier : `apps/web/src/engine/tools/trace.test.ts` (option `hud` du `setup`, un `describe` neuf de 7 tests)
- Modifier : `apps/web/src/app/board-session.ts` (imports lignes 40-55 ; après `const cellMenu = createCellMenu(container);` ligne 354 ; fabriques lignes 383-395 ; `destroy` ligne 920)

**Interfaces :**
- Consomme :
  - T3 : `TraceHud`, `TraceHudState`, `createTraceHud(host, { onFinish, onRemove })`
  - T1 : `casesOf`, `caseLabel`, `closedLabel`
  - T4 : `ToolFactories.trace`
- Produit :
  - `export function createTraceTool(ctx: ToolContext, style: () => ItemStyle, hud?: TraceHud): TraceTool`
  - dans `board-session.ts`, la fabrique `trace: (ctx, style) => (traceTool = createTraceTool(ctx, style, traceHud))`
- Réutilise : `apps/web/src/ui/trace-hud.ts` (T3), patron de `apps/web/src/app/board-session.ts:354-357` — `createTraceHud(container, { onFinish, onRemove })`, créé comme `createCellMenu(container)` et libéré par `undo.push(() => …destroy())` et dans `destroy()`.

**Écart écrit (D24) :** le HUD est caché pendant **tout** mouvement de la vue (déplacement, zoom, pincement), pas
seulement pendant un pincement. L'outil ne voit pas le pincement, il ne voit que la caméra changer d'une image à
l'autre. Le HUD revient à la première image où la caméra n'a pas bougé.

**Test et commande bornée :**
`cd /Users/jeromedenis/.cache/tmp/og71-wt-T7/apps/web && ROOMBOARD_WASM_REQUIRED=1 nice -n 19 npx vitest run src/engine/tools/trace.test.ts src/ui/trace-hud.test.ts src/ui/App.test.tsx 2>&1 | tail -20`
Preuve : `Test Files  3 passed (3)`. Avec `--reporter=verbose`, les 7 tests de « boutons flottants et étiquette (OG71
T7) » passent, ainsi que ceux de T5 et T6, sans `skipped`. Typecheck sans sortie.

**Contraintes (recopiées de Global Constraints) :**
- GC-1 — Machine : le Mac pour l'écriture et les tests unitaires. Tests : `cd <worktree>/apps/web && ROOMBOARD_WASM_REQUIRED=1 nice -n 19 npx vitest run <fichiers> 2>&1 | tail -20`. Typecheck : `cd <worktree>/apps/web && npx tsc --noEmit 2>&1 | tail -20` (aucune sortie, code 0).
- GC-2 — Worktree de la tâche : `/Users/jeromedenis/.cache/tmp/og71-wt-T<n>`, branche `feat/og71-grille-trace--T<n>`. Les modules Wasm ne sont pas suivis par git : on les copie depuis `/Users/jeromedenis/projets/roomboard-og71/apps/web/src/wasm` et `.../wasm-formats`, puis on lance `pnpm install --frozen-lockfile` à la racine du worktree.
- GC-3 — Aucun changement au Rust, au Wasm, au format, aux commandes du cœur ni à la CLI (D34). Aucun fichier touché sous `crates/` ni `apps/cli/`, et `scripts/essais/cli-essai.mjs` reste tel quel.
- GC-4 — Commits : auteur `jejeasterix <jejeasterix@users.noreply.github.com>`, message en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Les fichiers s'ajoutent un par un (jamais `git add -A`, `git add .` ni `git commit -a`). Aucun `--force`, aucun tag, aucune release.
- GC-5 — Le tactile d'abord : cibles d'au moins 48 px, appui long au lieu du clic droit, événements de pointeur (jamais le glisser HTML5). Chaque geste a son équivalent au clavier. Icônes Lucide fines (trait 1,5, `ICON_VIEWBOX`) ; couleurs et rayons par les jetons `--rf-*` de `docs/design/charte.md`.
- GC-6 — Aucun seuil changé, aucun test désactivé ni sauté. Une assertion existante ne change que là où la section le dit (effet voulu par une décision du cadrage), et le rapport la cite.
- GC-7 — Le comportement ne change pas hors de la zone. L'empreinte S6 (`src/engine/zone-s6-banc.test.ts`, `S6_EMPREINTE_AFC2D8B`) reste verte ; si elle bouge, la relever et le dire au rapport.
- GC-8 — D'autres chantiers touchent les mêmes fichiers (PR 82, 84, 85, 86) : ne toucher que les lignes nommées par la section, sans aucun reformatage.
- GC-9 — Commentaires du code en français, identifiants en anglais, comme le reste du dépôt. Chaque bloc neuf cite sa décision (`OG71 (Dn)`).
- GC-11 — Rapport de la tâche : une ligne `Réutilisation : appelé <module>` ou `Réutilisation : écart — <pourquoi>` pour chaque ligne `Réutilise :` de la section.

**Interdits :** mettre le HUD à jour à chaque image (DA-4 : seulement quand ce qu'il montre change) ; toucher
`App.tsx` ; écrire du texte sur le canevas ; dans `board-session.ts`, toucher autre chose que les quatre endroits nommés.

**Terminé quand :** les tests passent, tsc est vide, le commit est fait, et la ligne `Réutilisation` figure au rapport.

**Étapes :**

- [ ] **Étape 0 : worktree (si l'orchestrateur ne l'a pas créé)** — la base doit contenir T3 et T6.

```bash
git -C /Users/jeromedenis/projets/roomboard-og71 worktree add /Users/jeromedenis/.cache/tmp/og71-wt-T7 -b feat/og71-grille-trace--T7 feat/og71-grille-trace
cp -R /Users/jeromedenis/projets/roomboard-og71/apps/web/src/wasm /Users/jeromedenis/projets/roomboard-og71/apps/web/src/wasm-formats /Users/jeromedenis/.cache/tmp/og71-wt-T7/apps/web/src/
cd /Users/jeromedenis/.cache/tmp/og71-wt-T7 && pnpm install --frozen-lockfile 2>&1 | tail -3
```

- [ ] **Étape 1 : écrire les tests qui échouent** — dans `apps/web/src/engine/tools/trace.test.ts` :

1. Ajouter aux imports `import type { TraceHud, TraceHudState } from "../../ui/trace-hud";`, et `LIMIT_MESSAGE` à
   l'import de `./trace`.
2. Dans `interface Opts`, ajouter `readonly hud?: TraceHud;`. Dans `setup`, remplacer
   `const tool = createTraceTool(ctx, () => ({ ...DEFAULT_ITEM_STYLE, ...o.style }));` par
   `const tool = createTraceTool(ctx, () => ({ ...DEFAULT_ITEM_STYLE, ...o.style }), o.hud);`.
3. À la fin du fichier :

```ts
/** Faux HUD : garde chaque état montré (null : caché). */
function fakeHud() {
  const log: (TraceHudState | null)[] = [];
  const hud: TraceHud = {
    show: (s) => {
      log.push(s);
    },
    hide: () => {
      log.push(null);
    },
  };
  return { hud, log, last: (): TraceHudState | null | undefined => log[log.length - 1] };
}

describe("Tracé sur grille : boutons flottants et étiquette (OG71 T7)", () => {
  it("D24 : HUD au dernier sommet ; Terminer dès deux sommets, Retirer dès un", () => {
    const h = fakeHud();
    const s = setup({ touch: true, hud: h.hud });
    tap(s.tool, 1, 40, 40);
    expect(h.last()).toEqual({ at: [40, 40], canFinish: false, canRemove: true, label: null });
    tap(s.tool, 2, 120, 40);
    expect(h.last()).toMatchObject({ at: [120, 40], canFinish: true, canRemove: true });
  });

  it("D25 : « 3 cases » sur le segment en cours pendant le glisser ; « 2,83 cases » sur l'élastique diagonal", () => {
    const h = fakeHud();
    const s = setup({ touch: true, hud: h.hud });
    glide(s.tool, 1, [[40, 40], [160, 40]], null);
    expect(h.last()?.label).toEqual({ text: "3 cases", at: [100, 40] });
    s.tool.close(1, "end");
    const m = setup({ hud: h.hud });
    tap(m.tool, 1, 40, 40);
    m.tool.hover?.(120, 120);
    expect(h.last()?.label).toEqual({ text: "2,83 cases", at: [80, 80] });
  });

  it("S2, D26 : fermeture : « Aire : 6 cases · Périmètre : 12 cases » au centre de la boîte, sans boutons, jusqu'au prochain contact ; changer d'outil cache le HUD", () => {
    const h = fakeHud();
    const s = setup({ touch: true, hud: h.hud });
    glide(s.tool, 1, STAIRS_PATH);
    expect(h.last()).toEqual({ at: null, canFinish: false, canRemove: false, label: { text: "Aire : 6 cases · Périmètre : 12 cases", at: [100, 100] } });
    tap(s.tool, 2, 400, 400);
    expect(h.last()).toMatchObject({ at: [400, 400], label: null });
    s.tool.leave?.("tool");
    expect(h.last()).toBeNull();
  });

  it("D25 : lignes (x libre) : aucune étiquette ; D26 : forme qui se croise : périmètre seul", () => {
    const h = fakeHud();
    const r = setup({ grid: rowsGrid(), hud: h.hud });
    tap(r.tool, 1, 40, 40);
    r.tool.hover?.(160, 40);
    expect(h.last()?.label).toBeNull();
    const b = setup({ touch: true, hud: h.hud });
    for (const [i, [x, y]] of ([[40, 40], [160, 40], [40, 120], [120, 120], [40, 40]] as const).entries()) tap(b.tool, i + 1, x, y);
    expect(h.last()?.label?.text).toBe("Périmètre : 11,43 cases");
  });

  it("D24 (revue 1) : la vue bouge : HUD caché, replacé à l'arrêt", () => {
    const h = fakeHud();
    const s = setup({ touch: true, hud: h.hud });
    tap(s.tool, 1, 40, 40);
    s.setCamera({ zoom: 1, tx: 30, ty: 0 });
    s.tool.frame();
    expect(h.last()).toBeNull();
    s.tool.frame();
    expect(h.last()).toMatchObject({ at: [70, 40] });
  });

  it("D6 : « Limite de points atteinte »", () => {
    const h = fakeHud();
    const s = setup({ grid: null, hud: h.hud });
    for (let i = 0; i < MAX_TRACE_VERTICES + 1; i++) tap(s.tool, i + 1, 20 * i, (i % 2) * 20);
    expect(h.last()?.label?.text).toBe(LIMIT_MESSAGE);
  });

  describe.skipIf(wasmCore === null)("S6 : étiquette isométrique (vrai cœur)", () => {
    it("« Aire : 8 triangles · Périmètre : 8 cases »", () => {
      const h = fakeHud();
      const s = setup({ core: wasmCore!, grid: iso(40), touch: true, hud: h.hud });
      glide(s.tool, 1, RHOMBUS_PATH);
      expect(h.last()?.label?.text).toBe("Aire : 8 triangles · Périmètre : 8 cases");
    });
  });
});
```

- [ ] **Étape 2 : lancer le test, constater l'échec**

Commande : `cd /Users/jeromedenis/.cache/tmp/og71-wt-T7/apps/web && ROOMBOARD_WASM_REQUIRED=1 nice -n 19 npx vitest run src/engine/tools/trace.test.ts 2>&1 | tail -20`
Attendu : `FAIL` sur les 7 tests « boutons flottants » (aucun état montré : `h.last()` vaut `undefined`).

- [ ] **Étape 3 : modifier `trace.ts`**

1. Imports : ajouter `casesOf, caseLabel, closedLabel` à l'import de `./grid-walk`, `type Camera` à l'import de
   `../camera`, et `import type { TraceHud, TraceHudState } from "../../ui/trace-hud";`.
2. Signature : remplacer `export function createTraceTool(ctx: ToolContext, style: () => ItemStyle): TraceTool {` par
   `export function createTraceTool(ctx: ToolContext, style: () => ItemStyle, hud?: TraceHud): TraceTool {`.
3. Après `let row = 0;` (ajouté par T6), ajouter :

```ts
  /** D26 : étiquette de fermeture (texte, centre de la boîte en monde), jusqu'au prochain contact ou au changement d'outil. */
  let closing: { readonly text: string; readonly at: Pt } | null = null;
  /** D24 : caméra de la dernière pose, état montré (sa signature), vue en mouvement. */
  let shownCam: Camera | null = null;
  let shownSig = "";
  let moving = false;
```

4. Remplacer :

```ts
  const changed = (): void => {
    ctx.requestFrame?.();
  };
```

   par :

```ts
  const changed = (): void => {
    ctx.requestFrame?.();
    syncHud();
  };
```

5. Remplacer la fonction `settle` par :

```ts
  /** Fin du tracé : forme fermée si `ring` ; sinon, ou si le cœur la refuse, ligne ouverte. D26 : une forme fermée
   *  garde son étiquette (aire et périmètre de la maille `l`) au centre de sa boîte. */
  const settle = (ring: readonly Pt[] | null, l: Lattice | null = null): void => {
    const d = draft;
    if (d === null) return;
    draft = null;
    lastTap = null;
    closing = null;
    if (ring !== null && writeClosed(d, ring)) {
      const text = closedLabel(ring, l);
      const xs = ring.map((p) => p[0]);
      const ys = ring.map((p) => p[1]);
      if (text !== null) closing = { text, at: [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2] };
    } else writeOpen(d);
    ctx.stateChanged?.();
    changed();
  };
```

6. Dans `close`, remplacer le premier `settle(ring);` (branche `if (l !== null)`) par `settle(ring, l);`. Dans `enter`
   (T6), remplacer `if (cursor !== null && samePt(cursor.at, d.pts[0]!) && closable(ring)) settle(ring);` par
   `if (cursor !== null && samePt(cursor.at, d.pts[0]!) && closable(ring)) settle(ring, cursor.lattice);`.
7. Après la fonction `key` (T6), ajouter :

```ts
  /** D25 : longueur en cases du segment en cours (dernier côté pendant un glisser sur la grille, sinon l'élastique) ;
   *  D6 : message de limite ; null sur lignes, portée et sans grille. */
  const segmentLabel = (d: Draft, scr: (p: Pt) => readonly [number, number]): TraceHudState["label"] => {
    if (d.full) return { text: LIMIT_MESSAGE, at: scr(last(d)) };
    const a = aimNow();
    const gliding = contact !== null && contact.lattice !== null && contact.moved >= contact.slop;
    const tail = last(d);
    const seg: readonly [Pt, Pt] | null = gliding
      ? d.pts.length >= 2 ? [d.pts[d.pts.length - 2]!, tail] : null
      : a !== null && !samePt(a.at, tail) ? [tail, a.at] : null;
    if (seg === null) return null;
    const n = casesOf(seg[0], seg[1], a?.lattice ?? null);
    return n === null ? null : { text: caseLabel(n, "case"), at: scr([(seg[0][0] + seg[1][0]) / 2, (seg[0][1] + seg[1][1]) / 2]) };
  };
  /** D24 à D26 : boutons et étiquette, posés seulement quand ce qu'ils montrent change (jamais à chaque image) ; rien
   *  tant que la vue bouge. */
  const syncHud = (): void => {
    if (hud === undefined || moving) return;
    const cam = ctx.camera();
    shownCam = cam;
    const scr = (p: Pt): readonly [number, number] => worldToScreen(cam, p[0], p[1]);
    const d = draft;
    const state: TraceHudState | null =
      d !== null
        ? { at: scr(last(d)), canFinish: d.pts.length >= 2, canRemove: true, label: segmentLabel(d, scr) }
        : closing !== null
          ? { at: null, canFinish: false, canRemove: false, label: { text: closing.text, at: scr(closing.at) } }
          : null;
    const sig = JSON.stringify(state);
    if (sig === shownSig) return;
    shownSig = sig;
    if (state === null) hud.hide();
    else hud.show(state);
  };
```

8. Dans `begin`, juste après `if (!s || contact !== null) return;`, ajouter `closing = null; // D26 : l'étiquette de fermeture part au prochain contact`.
9. Remplacer :

```ts
    frame() {
      // aperçu calculé dans live()
    },
```

   par :

```ts
    frame() {
      // Aperçu calculé dans live() ; ici, seulement la place du HUD quand la caméra change (D24).
      if (hud === undefined || shownCam === null || (draft === null && closing === null)) return;
      const cam = ctx.camera();
      if (cam.zoom === shownCam.zoom && cam.tx === shownCam.tx && cam.ty === shownCam.ty) {
        if (!moving) return;
        moving = false;
        shownSig = "";
        syncHud();
        return;
      }
      // D24 : la vue bouge (déplacement, zoom, pincement) : HUD caché, replacé à la première image immobile.
      if (!moving) {
        moving = true;
        shownSig = "";
        hud.hide();
      }
      shownCam = cam;
      ctx.requestFrame?.();
    },
```

10. Remplacer le corps de `leave()` par :

```ts
    leave() {
      contact = null;
      hover = null;
      lastTap = null;
      cursor = null;
      closing = null;
      finish();
      moving = false;
      shownSig = "";
      hud?.hide();
    },
```

- [ ] **Étape 4 : brancher la session** — `apps/web/src/app/board-session.ts`

1. Imports, à côté de `import { createTableTool } from "../engine/tools/table";` :

```ts
import { createTraceTool } from "../engine/tools/trace";
import { createTraceHud } from "../ui/trace-hud";
```

   et remplacer `import type { TableTool } from "../engine/tools/tool";` par
   `import type { TableTool, TraceTool } from "../engine/tools/tool";`.
2. Après `undo.push(() => cellMenu.destroy());` :

```ts
  // OG71 (D24, DA-4) : HUD du Tracé sur grille, créé ici comme le menu de case, piloté par l'outil.
  let traceTool: TraceTool | null = null;
  const traceHud = createTraceHud(container, { onFinish: () => traceTool?.finish(), onRemove: () => void traceTool?.removeLast() });
  undo.push(() => traceHud.destroy());
```

3. Dans `tools: { … }`, après la ligne `fill: (ctx, color, tolerance) => createFillTool(…),` :

```ts
      trace: (ctx, style) => (traceTool = createTraceTool(ctx, style, traceHud)),
```

4. Dans `destroy()`, après `cellMenu.destroy();` : `traceHud.destroy();`.

- [ ] **Étape 5 : relancer les tests, constater le succès**

Commande : `cd /Users/jeromedenis/.cache/tmp/og71-wt-T7/apps/web && ROOMBOARD_WASM_REQUIRED=1 nice -n 19 npx vitest run src/engine/tools/trace.test.ts src/ui/trace-hud.test.ts src/ui/App.test.tsx 2>&1 | tail -20`
Attendu : `Test Files  3 passed (3)`, sans `skipped` dans `trace.test.ts`. Puis le typecheck :
`cd /Users/jeromedenis/.cache/tmp/og71-wt-T7/apps/web && npx tsc --noEmit 2>&1 | tail -20`, sans sortie.

- [ ] **Étape 6 : commit**

```bash
git -C /Users/jeromedenis/.cache/tmp/og71-wt-T7 add apps/web/src/engine/tools/trace.ts
git -C /Users/jeromedenis/.cache/tmp/og71-wt-T7 add apps/web/src/engine/tools/trace.test.ts
git -C /Users/jeromedenis/.cache/tmp/og71-wt-T7 add apps/web/src/app/board-session.ts
git -C /Users/jeromedenis/.cache/tmp/og71-wt-T7 commit --author="jejeasterix <jejeasterix@users.noreply.github.com>" -m "feat(trace): trace HUD labels and board session wiring (OG71)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

<a id="tache-t8"></a>
### Tâche T8 — « Modifier les points » : toucher sur « + », appui long, seuil de 8 px

**Objectif :** retoucher une forme après coup (S5).
- Toucher sur un « + » : insère un sommet au milieu aimanté, ou au milieu brut si l'aimant retombe sur un bout du côté
  (D32).
- Glisser qui pose un sommet sur son voisin : rien n'est écrit (D32).
- Appui de 500 ms sur un sommet : le retire, sauf s'il laisserait moins de 3 points ; un appui long ne supprime jamais
  l'objet (D33).
- Au doigt et au stylet, un sommet ne glisse qu'au-delà de 8 px d'écran ; la souris garde 2 px (D33).
- Portée des poignées au doigt : 24 px, soit 48 px de cible (D32).
- `table.ts` exporte `HOLD_MS` et `HOLD_SLOP`.

**Fichiers :**
- Modifier : `apps/web/src/engine/tools/table.ts:140-141` (deux `export`)
- Modifier : `apps/web/src/engine/tools/line-points.ts:16` (`POINT_REACH_TOUCH_PX`)
- Modifier : `apps/web/src/engine/tools/line-edit.ts` (fichier entier, donné ci-dessous)
- Modifier : `apps/web/src/engine/tools/line-edit.test.ts` (test « au doigt : portée 22 px », ligne 142 ; un `describe` neuf de 6 tests)
- Modifier : `apps/web/src/engine/tools/line-points.test.ts` (test « pickHandle : … portée 22 px au doigt », ligne 21)

**Interfaces :**
- Produit : `export const HOLD_MS = 500;` et `export const HOLD_SLOP = 8;` dans `table.ts`, consommés par T5 ; `POINT_REACH_TOUCH_PX = 24`. Le comportement de `createLineEditor(ctx, id, exit): LineEditor` est inchangé dans sa signature.
- Réutilise : `apps/web/src/engine/tools/line-points.ts:35`, `:55`, `:118` — `pickHandle`, `pointHandles`, `dragLine(ctx, v, hit, x, y, zoom, touch)`, appelés pour le milieu (toucher) comme pour le glisser.
- Réutilise : `apps/web/src/engine/tools/line-edit.ts:118` — `removeSelected()`, appelé par l'appui long après la règle des 3 points.
- Réutilise : `apps/web/src/engine/tools/table.ts:139-141` — étendre : `export const HOLD_MS`, `export const HOLD_SLOP`.

**Test et commande bornée :**
`cd /Users/jeromedenis/.cache/tmp/og71-wt-T8/apps/web && ROOMBOARD_WASM_REQUIRED=1 nice -n 19 npx vitest run src/engine/tools/line-edit.test.ts src/engine/tools/line-points.test.ts src/engine/tools/select.test.ts src/engine/tools/table.test.ts src/engine/tools/handles.test.ts src/engine/engine.test.ts 2>&1 | tail -20`
Preuve : `Test Files  6 passed (6)`. Avec `--reporter=verbose`, les 6 tests de « retouche du Tracé (OG71 T8) » passent.
Typecheck sans sortie.

**Contraintes (recopiées de Global Constraints) :**
- GC-1 — Machine : le Mac pour l'écriture et les tests unitaires. Tests : `cd <worktree>/apps/web && ROOMBOARD_WASM_REQUIRED=1 nice -n 19 npx vitest run <fichiers> 2>&1 | tail -20`. Typecheck : `cd <worktree>/apps/web && npx tsc --noEmit 2>&1 | tail -20` (aucune sortie, code 0).
- GC-2 — Worktree de la tâche : `/Users/jeromedenis/.cache/tmp/og71-wt-T<n>`, branche `feat/og71-grille-trace--T<n>`. Les modules Wasm ne sont pas suivis par git : on les copie depuis `/Users/jeromedenis/projets/roomboard-og71/apps/web/src/wasm` et `.../wasm-formats`, puis on lance `pnpm install --frozen-lockfile` à la racine du worktree.
- GC-3 — Aucun changement au Rust, au Wasm, au format, aux commandes du cœur ni à la CLI (D34). Aucun fichier touché sous `crates/` ni `apps/cli/`, et `scripts/essais/cli-essai.mjs` reste tel quel.
- GC-4 — Commits : auteur `jejeasterix <jejeasterix@users.noreply.github.com>`, message en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Les fichiers s'ajoutent un par un (jamais `git add -A`, `git add .` ni `git commit -a`). Aucun `--force`, aucun tag, aucune release.
- GC-5 — Le tactile d'abord : cibles d'au moins 48 px, appui long au lieu du clic droit, événements de pointeur (jamais le glisser HTML5). Chaque geste a son équivalent au clavier. Icônes Lucide fines (trait 1,5, `ICON_VIEWBOX`) ; couleurs et rayons par les jetons `--rf-*` de `docs/design/charte.md`.
- GC-6 — Aucun seuil changé, aucun test désactivé ni sauté. Une assertion existante ne change que là où la section le dit (effet voulu par une décision du cadrage), et le rapport la cite.
- GC-7 — Le comportement ne change pas hors de la zone. L'empreinte S6 (`src/engine/zone-s6-banc.test.ts`, `S6_EMPREINTE_AFC2D8B`) reste verte ; si elle bouge, la relever et le dire au rapport.
- GC-8 — D'autres chantiers touchent les mêmes fichiers (PR 82, 84, 85, 86) : ne toucher que les lignes nommées par la section, sans aucun reformatage.
- GC-9 — Commentaires du code en français, identifiants en anglais, comme le reste du dépôt. Chaque bloc neuf cite sa décision (`OG71 (Dn)`).
- GC-11 — Rapport de la tâche : une ligne `Réutilisation : appelé <module>` ou `Réutilisation : écart — <pourquoi>` pour chaque ligne `Réutilise :` de la section.

**Note sur GC-6 :** `POINT_REACH_TOUCH_PX` (22 → 24) et le seuil de glisser d'un sommet au doigt et au stylet (2 → 8 px)
sont des décisions du cadrage (D32, D33, effets de bord « portée des poignées » et « 8 px »). Ce sont les seuls seuils
qui changent dans tout le chantier. Les titres des deux tests de portée passent de 22 à 24 px, et une assertion à 23 px
s'y ajoute. Le rapport cite ces trois changements.

**Interdits :**
- toucher `select.ts`, `handles.ts`, `canvas2d.ts` (le dessin du « + » revient à T2) ou `engine.ts` ;
- changer Suppr, qui garde son rôle, ou la sortie par un toucher hors de l'objet ;
- supprimer l'objet par un appui long.

**Terminé quand :** les six fichiers de test passent, tsc est vide, le commit est fait, et les trois lignes
`Réutilisation` figurent au rapport.

**Étapes :**

- [ ] **Étape 0 : worktree (si l'orchestrateur ne l'a pas créé)**

```bash
git -C /Users/jeromedenis/projets/roomboard-og71 worktree add /Users/jeromedenis/.cache/tmp/og71-wt-T8 -b feat/og71-grille-trace--T8 feat/og71-grille-trace
cp -R /Users/jeromedenis/projets/roomboard-og71/apps/web/src/wasm /Users/jeromedenis/projets/roomboard-og71/apps/web/src/wasm-formats /Users/jeromedenis/.cache/tmp/og71-wt-T8/apps/web/src/
cd /Users/jeromedenis/.cache/tmp/og71-wt-T8 && pnpm install --frozen-lockfile 2>&1 | tail -3
```

- [ ] **Étape 1 : écrire les tests qui échouent**

Dans `apps/web/src/engine/tools/line-points.test.ts`, test « pickHandle : points d'abord, milieux sous 40 px écran
masqués, portée 22 px au doigt » : remplacer « portée 22 px au doigt » par « portée 24 px au doigt (OG71, D32) » dans le
titre, et ajouter avant la dernière assertion :

```ts
    expect(pickHandle(pts, 23, 0, 1, true, false)).toEqual({ kind: "point", index: 0 });
    expect(pickHandle(pts, 23, 0, 1, false, false)).toBeNull();
```

Dans `apps/web/src/engine/tools/line-edit.test.ts`, test « au doigt : portée 22 px » : renommer en « au doigt : portée
24 px (OG71, D32) » et ajouter à la fin :

```ts
    const u = setup({ touch: true });
    u.editor.begin(1, [at(23, 0)]);
    u.editor.close(1, "end");
    expect(u.editor.selectedPoints()).toEqual([0]);
```

À la fin de `apps/web/src/engine/tools/line-edit.test.ts` :

```ts
describe("Modifier les points : retouche du Tracé (OG71 T8)", () => {
  const grid = (s: number) => ({
    visible: true, snap: true, above: false,
    levels: [{ kind: "squares", spacingX: s, spacingY: s, originX: 0, originY: 0, color: "#cccccc", line: "solid", lineWidth: 1, snap: true, visible: true }],
  });
  const withGrid = <T extends ReturnType<typeof setup>>(t: T, s: number): T => {
    t.doc.apply({ type: "SetGrid", page: t.doc.pageIds()[0]!, grid: grid(s) });
    return t;
  };

  it("S5, D32 : un toucher sur un « + » insère le milieu aimanté, une SetLinePoints ; le sommet inséré est choisi", () => {
    const t = withGrid(setup({ touch: true }), 40);
    t.editor.begin(1, [at(100, 0)]);
    t.editor.close(1, "end");
    expect(t.runs).toEqual([{ type: "SetLinePoints", id: t.id, points: [0, 0, 120, 0, 200, 0], start: null, end: null }]);
    expect(t.editor.selectedPoints()).toEqual([1]);
  });

  it("S5, D32, H-16 : côté d'une case : le milieu aimanté retomberait sur un bout, le milieu brut est inséré", () => {
    const t = withGrid(setup({ touch: true }), 200);
    t.editor.begin(1, [at(100, 0)]);
    t.editor.close(1, "end");
    expect(t.runs).toEqual([{ type: "SetLinePoints", id: t.id, points: [0, 0, 100, 0, 200, 0], start: null, end: null }]);
  });

  it("D32 : un glisser qui pose un sommet sur son voisin n'écrit rien", () => {
    const t = withGrid(setup({ inner: [100, 0] }), 50);
    t.editor.begin(1, [at(100, 0)]);
    t.editor.extend(1, [at(190, 0)], []);
    t.editor.close(1, "end");
    expect(t.runs).toEqual([]);
  });

  it("S5, D33 : appui long de 500 ms sur un sommet : retiré, une SetLinePoints ; le relâché n'écrit rien de plus", () => {
    vi.useFakeTimers();
    try {
      const t = setup({ inner: [50, 0, 100, 0], touch: true });
      t.editor.begin(1, [at(50, 0)]);
      vi.advanceTimersByTime(499);
      expect(t.runs).toEqual([]);
      vi.advanceTimersByTime(1);
      expect(t.runs).toEqual([{ type: "SetLinePoints", id: t.id, points: [0, 0, 100, 0, 200, 0], start: null, end: null }]);
      t.editor.close(1, "end");
      expect(t.runs).toHaveLength(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("S5, D33 : appui long refusé à 3 points (ligne ouverte) et à 3 sommets (ligne fermée) : rien d'écrit, l'objet reste", () => {
    vi.useFakeTimers();
    try {
      const a = setup({ inner: [100, 80], touch: true });
      a.editor.begin(1, [at(100, 80)]);
      vi.advanceTimersByTime(600);
      a.editor.close(1, "end");
      expect(a.runs).toEqual([]);
      const b = setup({ closed: [[0, 0], [100, 0], [100, 50]], touch: true });
      b.editor.begin(1, [at(100, 0)]);
      vi.advanceTimersByTime(600);
      b.editor.close(1, "end");
      expect(b.runs).toEqual([]);
      expect(b.exit).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it("D33 : au doigt, un sommet ne glisse qu'au-delà de 8 px d'écran et le glisser annule l'appui long ; à la souris, 2 px suffisent", () => {
    vi.useFakeTimers();
    try {
      const a = setup({ inner: [50, 0, 100, 0], touch: true });
      a.editor.begin(1, [at(50, 0)]);
      a.editor.extend(1, [at(55, 0)], []);
      a.editor.close(1, "end");
      expect(a.runs).toEqual([]);
      a.editor.begin(2, [at(50, 0)]);
      a.editor.extend(2, [at(50, 30)], []);
      vi.advanceTimersByTime(600);
      a.editor.close(2, "end");
      expect(a.runs).toEqual([{ type: "SetLinePoints", id: a.id, points: [0, 0, 50, 30, 100, 0, 200, 0], start: null, end: null }]);
      const m = setup({ inner: [50, 0, 100, 0] });
      m.editor.begin(1, [at(50, 0)]);
      m.editor.extend(1, [at(50, 3)], []);
      m.editor.close(1, "end");
      expect(m.runs).toEqual([{ type: "SetLinePoints", id: m.id, points: [0, 0, 50, 3, 100, 0, 200, 0], start: null, end: null }]);
    } finally {
      vi.useRealTimers();
    }
  });
});
```

- [ ] **Étape 2 : lancer les tests, constater l'échec**

Commande : `cd /Users/jeromedenis/.cache/tmp/og71-wt-T8/apps/web && ROOMBOARD_WASM_REQUIRED=1 nice -n 19 npx vitest run src/engine/tools/line-edit.test.ts src/engine/tools/line-points.test.ts 2>&1 | tail -20`
Attendu : `FAIL` sur les assertions à 23 px et sur les 6 tests OG71 (toucher sur « + » sans écriture, aucun appui long,
glisser au doigt dès 2 px).

- [ ] **Étape 3 : `table.ts` et `line-points.ts`**

`table.ts:139-141` :

```ts
/** Appui long (G8) : durée et mouvement toléré en px écran ; OG71 (D13, D33) : repris par le Tracé et « Modifier les points ». */
export const HOLD_MS = 500;
export const HOLD_SLOP = 8;
```

`line-points.ts:16` :

```ts
/** OG71 (D32) : 24 px au doigt, soit 48 px de cible (22 avant). */
export const POINT_REACH_TOUCH_PX = 24;
```

Corriger le commentaire de `pickHandle` : « (12 px, 22 au doigt) » devient « (12 px, 24 au doigt) ».

- [ ] **Étape 4 : `line-edit.ts`** — remplacer le fichier entier par :

```ts
/**
 * « Modifier les points » (OG12, n° 20 à 23, DA-7) : édition des points d'une ligne ou d'une flèche non coudée, adaptée de
 * `LinearElementEditor` d'Excalidraw (packages/element/src/linearElementEditor.ts, MIT). Une SetLinePoints au relâché
 * (une étape par glisser) ; aperçu dans le calque d'édition, élément masqué pendant le glisser.
 * Ligne fermée (lot 2a) : milieu du segment de fermeture, aucune liaison, trois sommets au moins ; comportement adapté de
 * `linearElementEditor.ts` (Excalidraw, MIT).
 * OG71 (D32, D33) : un toucher sur un « + » insère un sommet (milieu aimanté, ou brut s'il retombe sur un bout) ; un glisser
 * qui pose un sommet sur son voisin n'écrit rien ; un appui de `HOLD_MS` sur un sommet le retire (refusé sous 3 points) ;
 * au doigt et au stylet, un sommet ne glisse qu'au-delà de `HOLD_SLOP` px d'écran (la souris garde 2 px).
 * Licence : le comportement reprend Excalidraw (MIT, © Excalidraw contributors), voir THIRD_PARTY_NOTICES.md.
 */
import type { ShapeElement } from "../../core/api";
import { elbowedOf } from "../../core/look";
import { isClosedShape, isSegment } from "../../core/shapes";
import { screenToWorld } from "../camera";
import type { CloseReason } from "../input/gesture";
import { EMPTY_OVERLAY } from "../render/overlay";
import { dragLine, pickHandle, pointHandles, worldPoints, type DraggedLine, type PointHit } from "./line-points";
import { DRAG_THRESHOLD_PX, SELECT_TOL_PX } from "./select";
import { HOLD_MS, HOLD_SLOP } from "./table";
import type { GestureTool, LivePart, ToolContext } from "./tool";

export interface LineEditor extends GestureTool {
  readonly id: string;
  selectedPoints(): readonly number[];
  removeSelected(): boolean;
}

interface Drag {
  readonly pointerId: number;
  readonly hit: PointHit;
  readonly x0: number;
  readonly y0: number;
  x: number;
  y: number;
  readonly zoom: number;
  readonly touch: boolean;
  /** OG71 (D33) : seuil du glisser, px d'écran : `HOLD_SLOP` au doigt et au stylet, `DRAG_THRESHOLD_PX` à la souris. */
  readonly slop: number;
  /** OG71 (D33) : appui long armé sur un sommet, ou null. */
  hold: ReturnType<typeof setTimeout> | null;
}

const NONE: ReadonlySet<string> = new Set<string>();

/** OG71 (D32) : le sommet `i` se confond avec un voisin (côté de fermeture compris). */
function doubled(pts: readonly (readonly [number, number])[], i: number, closed: boolean): boolean {
  const n = pts.length;
  const p = pts[i]!;
  const prev = i > 0 ? pts[i - 1] : closed ? pts[n - 1] : undefined;
  const next = i < n - 1 ? pts[i + 1] : closed ? pts[0] : undefined;
  const same = (q: readonly [number, number] | undefined): boolean => q !== undefined && q[0] === p[0] && q[1] === p[1];
  return same(prev) || same(next);
}

export function createLineEditor(ctx: ToolContext, id: string, exit: () => void): LineEditor {
  let selected: number[] = [];
  let drag: Drag | null = null;
  const view = (): ShapeElement | null => {
    const v = ctx.doc.element(id);
    return v?.kind === "shape" && isSegment(v.shape.shape) && !elbowedOf(v.look) ? v : null;
  };
  const moved = (d: Drag): boolean => Math.hypot(d.x - d.x0, d.y - d.y0) * d.zoom >= d.slop;
  const dragged = (v: ShapeElement, d: Drag): DraggedLine => dragLine(ctx, v, d.hit, d.x, d.y, d.zoom, d.touch);
  const stopHold = (d: Drag | null): void => {
    if (d !== null && d.hold !== null) {
      clearTimeout(d.hold);
      d.hold = null;
    }
  };
  function removeSelected(): boolean {
    const v = view();
    if (v === null || selected.length === 0) return false;
    const pts = worldPoints(v);
    if (isClosedShape(v.shape) && pts.length - selected.length < 3) return false;
    const gone = new Set(selected);
    const keep = pts.filter((_, i) => !gone.has(i));
    selected = [];
    if (keep.length < 2) {
      ctx.run({ type: "Delete", ids: [id] });
      exit();
      return true;
    }
    const start = gone.has(0) ? null : (v.shape.start ?? null);
    const end = gone.has(pts.length - 1) ? null : (v.shape.end ?? null);
    ctx.run({ type: "SetLinePoints", id, points: keep.flat(), start, end });
    return true;
  }
  /** OG71 (D33) : appui long sur le sommet `i` : retiré, refusé s'il laisserait moins de 3 points (jamais l'objet). */
  const holdRemove = (i: number): void => {
    const v = view();
    if (v === null || worldPoints(v).length - 1 < 3) return;
    selected = [i];
    removeSelected();
    ctx.requestFrame?.();
  };
  /** OG71 (D32) : toucher sur un « + » : milieu aimanté du côté ; s'il retombe sur un bout, le milieu brut. */
  const insertAt = (v: ShapeElement, d: Drag): void => {
    const all = worldPoints(v);
    const a = all[d.hit.index]!;
    const b = all[(d.hit.index + 1) % all.length]!;
    const m: [number, number] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const r = dragLine(ctx, v, d.hit, m[0], m[1], d.zoom, d.touch);
    const pts = r.pts.map((p): [number, number] => [p[0], p[1]]);
    if (doubled(pts, r.index, isClosedShape(v.shape))) pts[r.index] = m;
    ctx.run({ type: "SetLinePoints", id, points: pts.flat(), start: r.start, end: r.end });
    selected = [r.index];
  };
  return {
    id,
    begin(pointerId, samples) {
      const s = samples[0];
      if (!s || drag !== null) return;
      const v = view();
      if (v === null) {
        exit();
        return;
      }
      const cam = ctx.camera();
      const [x, y] = screenToWorld(cam, s.x, s.y);
      const pointer = ctx.pointerType?.();
      const touch = pointer === "touch";
      const hit = pickHandle(worldPoints(v), x, y, cam.zoom, touch, true, isClosedShape(v.shape));
      if (hit === null) {
        if (ctx.doc.hitTest(ctx.page(), x, y, SELECT_TOL_PX / cam.zoom) !== id) exit(); // n° 22 : toucher hors de l'objet
        return;
      }
      if (hit.kind === "point") {
        const i = hit.index;
        selected = ctx.shift?.() === true ? (selected.includes(i) ? selected.filter((k) => k !== i) : [...selected, i]) : [i];
      }
      const d: Drag = { pointerId, hit, x0: x, y0: y, x, y, zoom: cam.zoom, touch, slop: touch || pointer === "pen" ? HOLD_SLOP : DRAG_THRESHOLD_PX, hold: null };
      if (hit.kind === "point") {
        const i = hit.index;
        d.hold = setTimeout(() => {
          d.hold = null;
          if (drag !== d || moved(d)) return;
          drag = null; // le relâché n'écrit plus rien
          holdRemove(i);
        }, HOLD_MS);
      }
      drag = d;
    },
    extend(pointerId, samples) {
      const s = samples[samples.length - 1];
      if (!drag || drag.pointerId !== pointerId || !s) return;
      [drag.x, drag.y] = screenToWorld(ctx.camera(), s.x, s.y);
      if (moved(drag)) stopHold(drag); // D33 : l'appui long s'annule dès que le glisser commence
    },
    frame() {
      // aperçu calculé dans live()
    },
    close(pointerId: number, how: CloseReason) {
      const d = drag;
      if (!d || d.pointerId !== pointerId) return;
      drag = null;
      stopHold(d);
      const v = view();
      if (how !== "end" || v === null) return;
      if (!moved(d)) {
        if (d.hit.kind === "mid") insertAt(v, d);
        return;
      }
      const { pts, index, start, end } = dragged(v, d);
      if (doubled(pts, index, isClosedShape(v.shape))) return; // D32 : aucun sommet en double
      ctx.run({ type: "SetLinePoints", id, points: pts.flat(), start, end });
      selected = [index];
    },
    live(): LivePart {
      const v = view();
      if (v === null) return { strokes: [], erasers: [], hidden: NONE };
      const zoom = ctx.camera().zoom;
      const d = drag;
      if (d && moved(d)) {
        const { pts, index, hint } = dragged(v, d);
        const first = pts[0]!;
        const last = pts[pts.length - 1]!;
        return {
          strokes: [],
          erasers: [],
          hidden: new Set([id]),
          overlay: {
            ...EMPTY_OVERLAY,
            shapes: [{ shape: v.shape.shape, x0: first[0], y0: first[1], x1: last[0], y1: last[1], points: pts.slice(1, -1).flat(), style: v.style, fill: isClosedShape(v.shape) ? v.shape.fill : null, ...(v.look ? { look: v.look } : {}), ...(isClosedShape(v.shape) ? { polygon: true as const } : {}) }],
            points: pointHandles(pts, [index], zoom, false, isClosedShape(v.shape)),
            bind: hint,
          },
        };
      }
      return { strokes: [], erasers: [], hidden: NONE, overlay: { ...EMPTY_OVERLAY, points: pointHandles(worldPoints(v), selected, zoom, true, isClosedShape(v.shape)) } };
    },
    active: () => drag !== null,
    leave() {
      stopHold(drag);
      drag = null;
      selected = [];
    },
    selectedPoints: () => selected,
    removeSelected,
  };
}
```

- [ ] **Étape 5 : relancer les tests, constater le succès**

Commande : `cd /Users/jeromedenis/.cache/tmp/og71-wt-T8/apps/web && ROOMBOARD_WASM_REQUIRED=1 nice -n 19 npx vitest run src/engine/tools/line-edit.test.ts src/engine/tools/line-points.test.ts src/engine/tools/select.test.ts src/engine/tools/table.test.ts src/engine/tools/handles.test.ts src/engine/engine.test.ts 2>&1 | tail -20`
Attendu : `Test Files  6 passed (6)`. Si un test existant de `select.test.ts` suppose 22 px au doigt pour un bout de
ligne, le passer à 24 px, comme le veut l'effet de bord du cadrage (« en Sélection … comme dans « Modifier les points »
»), et le citer au rapport ; ne rien changer d'autre. Puis le typecheck :
`cd /Users/jeromedenis/.cache/tmp/og71-wt-T8/apps/web && npx tsc --noEmit 2>&1 | tail -20`, sans sortie.

- [ ] **Étape 6 : commit**

```bash
git -C /Users/jeromedenis/.cache/tmp/og71-wt-T8 add apps/web/src/engine/tools/table.ts
git -C /Users/jeromedenis/.cache/tmp/og71-wt-T8 add apps/web/src/engine/tools/line-points.ts
git -C /Users/jeromedenis/.cache/tmp/og71-wt-T8 add apps/web/src/engine/tools/line-edit.ts
git -C /Users/jeromedenis/.cache/tmp/og71-wt-T8 add apps/web/src/engine/tools/line-edit.test.ts
git -C /Users/jeromedenis/.cache/tmp/og71-wt-T8 add apps/web/src/engine/tools/line-points.test.ts
git -C /Users/jeromedenis/.cache/tmp/og71-wt-T8 commit --author="jejeasterix <jejeasterix@users.noreply.github.com>" -m "feat(line-edit): tap to insert a vertex, long press to remove one (OG71)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

<a id="tache-t9"></a>
### Tâche T9 — Table des outils, icône, raccourci 9, panneau d'options

**Objectif :** l'outil `trace`, libellé « Tracé sur grille », entre dans les tables de l'interface :
- `TOOL_TABLE` (D19) : il apparaît dans l'éditeur de profils et reste hors du profil par défaut (D20) ;
- `TOOL_ICONS` (Lucide `waypoints`, D21) ;
- la table des raccourcis (« Tracé sur grille (chiffre) — 9 », D18), que montrent l'Aide et l'infobulle ;
- le panneau d'options : avec le Tracé actif, on règle le style courant, fond compris, ce qu'il faut pour S2 (D7).

**Ajout à la carte d'impact :** `apps/web/src/ui/tool-options.ts` n'y figurait pas. Sans lui, le panneau d'options ne
s'ouvre pas avec le Tracé actif (`DRAW`, ligne 142), et on ne peut pas régler le fond de S2 depuis le Tracé. Les sections
reprennent celles d'une ligne fermée (`POLYGON`, ligne 55) : sans Angles, l'aspect étant forcé à « sharp » (D7).

**Fichiers :**
- Modifier : `apps/web/src/toolbar.ts:100-113` (`TOOL_TABLE.trace`, après `line`)
- Modifier : `apps/web/src/ui/icons.ts:209-222` (`TOOL_ICONS.trace`)
- Modifier : `apps/web/src/ui/shortcuts.ts:84-86` (une ligne et son commentaire)
- Modifier : `apps/web/src/ui/tool-options.ts:44-53` (`BY_TOOL.trace`) et `:142` (`DRAW`)
- Modifier : `apps/web/src/toolbar.test.ts:185`, `apps/web/src/ui/icons.test.ts:115-121`, `apps/web/src/ui/shortcuts.test.ts:21` (`EXPECT`), `apps/web/src/profile-edit.test.ts:101-103`, `apps/web/src/ui/tool-options.test.ts` (un test neuf)

**Interfaces :**
- Consomme : `DrawTool` avec `"trace"` et `TOOL_KEYS["9"]` (T4) ; `ICONS["waypoints"]` (T3).
- Produit : `TOOL_TABLE.trace = { label: "Tracé sur grille", choice: "trace" }` ; `TOOL_ICONS.trace = "waypoints"` ; la ligne `SHORTCUTS` d'id `tool-trace-num` (« Outils », « Tracé sur grille (chiffre) », « 9 ») ; `BY_TOOL.trace`.
- Consommé par : T10 (`TOOL_TABLE["trace"]`, `buttonShortcut("tool-trace-num")`), T11.
- Réutilise : `apps/web/src/toolbar.ts:100`, `apps/web/src/ui/icons.ts:213`, `apps/web/src/ui/shortcuts.ts:9-88` — une entrée par table. La touche (`keys.ts:270`) est déjà faite par T4.

**Test et commande bornée :**
`cd /Users/jeromedenis/.cache/tmp/og71-wt-T9/apps/web && ROOMBOARD_WASM_REQUIRED=1 nice -n 19 npx vitest run src/toolbar.test.ts src/ui/icons.test.ts src/ui/shortcuts.test.ts src/ui/tool-options.test.ts src/profile-edit.test.ts src/toolbar-profiles.test.ts src/ui/ProfileEditor.test.tsx src/ui/HelpPanel.test.tsx src/ui/OptionsPanel.test.tsx src/ui/App.test.tsx 2>&1 | tail -20`
Preuve : `Test Files  10 passed (10)`. Avec `--reporter=verbose`, on voit « TOOL_TABLE.trace », « OG71 : sectionsFor
trace » et « chaque outil et chaque action connus ont une icône de la table (13 + 44) ». Typecheck sans sortie.

**Contraintes (recopiées de Global Constraints) :**
- GC-1 — Machine : le Mac pour l'écriture et les tests unitaires. Tests : `cd <worktree>/apps/web && ROOMBOARD_WASM_REQUIRED=1 nice -n 19 npx vitest run <fichiers> 2>&1 | tail -20`. Typecheck : `cd <worktree>/apps/web && npx tsc --noEmit 2>&1 | tail -20` (aucune sortie, code 0).
- GC-2 — Worktree de la tâche : `/Users/jeromedenis/.cache/tmp/og71-wt-T<n>`, branche `feat/og71-grille-trace--T<n>`. Les modules Wasm ne sont pas suivis par git : on les copie depuis `/Users/jeromedenis/projets/roomboard-og71/apps/web/src/wasm` et `.../wasm-formats`, puis on lance `pnpm install --frozen-lockfile` à la racine du worktree.
- GC-3 — Aucun changement au Rust, au Wasm, au format, aux commandes du cœur ni à la CLI (D34). Aucun fichier touché sous `crates/` ni `apps/cli/`, et `scripts/essais/cli-essai.mjs` reste tel quel.
- GC-4 — Commits : auteur `jejeasterix <jejeasterix@users.noreply.github.com>`, message en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Les fichiers s'ajoutent un par un (jamais `git add -A`, `git add .` ni `git commit -a`). Aucun `--force`, aucun tag, aucune release.
- GC-5 — Le tactile d'abord : cibles d'au moins 48 px, appui long au lieu du clic droit, événements de pointeur (jamais le glisser HTML5). Chaque geste a son équivalent au clavier. Icônes Lucide fines (trait 1,5, `ICON_VIEWBOX`) ; couleurs et rayons par les jetons `--rf-*` de `docs/design/charte.md`.
- GC-6 — Aucun seuil changé, aucun test désactivé ni sauté. Une assertion existante ne change que là où la section le dit (effet voulu par une décision du cadrage), et le rapport la cite.
- GC-7 — Le comportement ne change pas hors de la zone. L'empreinte S6 (`src/engine/zone-s6-banc.test.ts`, `S6_EMPREINTE_AFC2D8B`) reste verte ; si elle bouge, la relever et le dire au rapport.
- GC-8 — D'autres chantiers touchent les mêmes fichiers (PR 82, 84, 85, 86) : ne toucher que les lignes nommées par la section, sans aucun reformatage.
- GC-9 — Commentaires du code en français, identifiants en anglais, comme le reste du dépôt. Chaque bloc neuf cite sa décision (`OG71 (Dn)`).
- GC-11 — Rapport de la tâche : une ligne `Réutilisation : appelé <module>` ou `Réutilisation : écart — <pourquoi>` pour chaque ligne `Réutilise :` de la section.

**Interdits :** ajouter le Tracé à un profil livré (`toolbar-profiles.ts`, D20, DA-3) ; lui donner une lettre (D18) ;
toucher `Toolbar.tsx` (T10).

**Effets de bord voulus (GC-6) :** ce sont des listes ou des comptes qui énumèrent les outils ou les raccourcis.
- `toolbar.test.ts:185` reçoit `"trace"` dans la liste des clés.
- Dans `icons.test.ts`, « 12 + 44 » devient « 13 + 44 » et `toHaveLength(12)` devient `toHaveLength(13)`.
- `shortcuts.test.ts` gagne la ligne `EXPECT` `"tool-trace-num"`.
- Dans `profile-edit.test.ts:101`, le catalogue du profil par défaut commence par `"diamond", "trace"`, et ligne 103 la
  liste des outils du profil simple reçoit `"trace"` après `"line"`.

Si un autre test de la commande énumère les outils (`ProfileEditor`, `HelpPanel`, `App`), y ajouter `trace` à sa
place dans l'ordre de `TOOL_TABLE`, et le citer au rapport ; rien d'autre.

**Terminé quand :** les dix fichiers de test passent, tsc est vide, le commit est fait, et la ligne `Réutilisation`
figure au rapport.

**Étapes :**

- [ ] **Étape 0 : worktree (si l'orchestrateur ne l'a pas créé)** — la base doit contenir T3 et T4.

```bash
git -C /Users/jeromedenis/projets/roomboard-og71 worktree add /Users/jeromedenis/.cache/tmp/og71-wt-T9 -b feat/og71-grille-trace--T9 feat/og71-grille-trace
cp -R /Users/jeromedenis/projets/roomboard-og71/apps/web/src/wasm /Users/jeromedenis/projets/roomboard-og71/apps/web/src/wasm-formats /Users/jeromedenis/.cache/tmp/og71-wt-T9/apps/web/src/
cd /Users/jeromedenis/.cache/tmp/og71-wt-T9 && pnpm install --frozen-lockfile 2>&1 | tail -3
```

- [ ] **Étape 1 : écrire les tests qui échouent**

`apps/web/src/toolbar.test.ts:185` : remplacer la liste par
`["arrow", "diamond", "ellipse", "eraser", "fill", "hand", "line", "pen", "rect", "select", "table", "text", "trace"]`,
puis ajouter, à côté du test « TOOL_TABLE.table » :

```ts
  it("TOOL_TABLE.trace : « Tracé sur grille », choix trace (OG71, D19)", () => {
    expect(TOOL_TABLE["trace"]).toEqual({ label: "Tracé sur grille", choice: "trace" });
  });
```

`apps/web/src/ui/icons.test.ts`, test « chaque outil et chaque action connus ont une icône de la table (12 + 44) » :
le titre passe à « (13 + 44) » et `expect(Object.keys(TOOL_ICONS)).toHaveLength(12);` devient
`expect(Object.keys(TOOL_ICONS)).toHaveLength(13);`. Ajouter :

```ts
  it("OG71 (D21) : le Tracé sur grille prend waypoints", () => {
    expect(TOOL_ICONS["trace" as keyof typeof TOOL_ICONS]).toBe("waypoints");
  });
```

`apps/web/src/ui/shortcuts.test.ts` : dans `EXPECT`, après la ligne `...Object.fromEntries(["select", …])),`, ajouter
`"tool-trace-num": ["tool", "trace"],`. Dans le `describe("lettres des outils")`, ajouter :

```ts
  it("OG71 (D18) : « Tracé sur grille (chiffre) » — 9, sans lettre", () => {
    expect(shortcutText("tool-trace-num", false)).toBe("9");
    expect(ariaShortcut("tool-trace-num", false)).toBe("9");
    expect(SHORTCUTS.some((x) => x.id === "tool-trace")).toBe(false);
  });
```

`apps/web/src/profile-edit.test.ts:101` : le tableau attendu commence par `["diamond", "trace", "undo", …` (le reste
est inchangé). Ligne 103 : `["select", "rect", "diamond", "ellipse", "line", "trace", "arrow", "text", "table", "fill"]`.

`apps/web/src/ui/tool-options.test.ts`, dans le `describe("tool-options")` :

```ts
  it("OG71 : sectionsFor trace : les sections d'une ligne fermée, sans Angles ; le panneau s'ouvre avec le Tracé", () => {
    expect(sectionsFor("trace" as never, [], false)).toEqual(["strokeColor", "background", "strokeWidth", "strokeStyle", "roughness", "opacity"]);
    expect(sectionsFor("trace" as never, [], false, "#ff0000")).toContain("fillStyle");
    expect(showsPanel("trace" as never, 0, false)).toBe(true);
  });
```

- [ ] **Étape 2 : lancer les tests, constater l'échec**

Commande : `cd /Users/jeromedenis/.cache/tmp/og71-wt-T9/apps/web && ROOMBOARD_WASM_REQUIRED=1 nice -n 19 npx vitest run src/toolbar.test.ts src/ui/icons.test.ts src/ui/shortcuts.test.ts src/ui/tool-options.test.ts src/profile-edit.test.ts 2>&1 | tail -20`
Attendu : `FAIL` (`TOOL_TABLE.trace` absent, ligne `tool-trace-num` absente, `sectionsFor("trace")` vide).

- [ ] **Étape 3 : les quatre tables**

`toolbar.ts`, dans `TOOL_TABLE`, après `line: { label: "Ligne", choice: "line" },` :

```ts
  // OG71 (D19, DA-3) : Tracé sur grille ; hors de la rangée du haut du profil par défaut (D20), atteint par la rangée « Lignes », la touche 9 et l'éditeur de profils.
  trace: { label: "Tracé sur grille", choice: "trace" },
```

`ui/icons.ts`, dans `TOOL_ICONS`, après `line: "line",` : `trace: "waypoints",`.

`ui/shortcuts.ts` : remplacer le commentaire
`// Lot 2a (n° 35) : lettres et chiffres d'outil d'Excalidraw ; S et G (sélecteurs de couleur) restent pris, 9 sans outil.`
par `// Lot 2a (n° 35) : lettres et chiffres d'outil d'Excalidraw ; S et G (sélecteurs de couleur) restent pris ; OG71 (D18) : 9 choisit le Tracé sur grille, sans lettre.`.
Après la ligne `...TOOL_ROWS.flatMap(…),`, ajouter :

```ts
  s("tool-trace-num", "Outils", "Tracé sur grille (chiffre)", "9"),
```

`ui/tool-options.ts`, dans `BY_TOOL`, après la ligne `line: …,` :

```ts
  // OG71 (D7) : le Tracé pose une ligne ouverte ou fermée, au style courant, fond compris ; aspect forcé « sharp » : pas d'Angles.
  trace: ["strokeColor", "background", "fillStyle", "strokeWidth", "strokeStyle", "roughness", "opacity"],
```

et, ligne 142, `const DRAW = new Set(["pen", "rect", "ellipse", "diamond", "line", "arrow", "text", "table"]);` devient
`const DRAW = new Set(["pen", "rect", "ellipse", "diamond", "line", "trace", "arrow", "text", "table"]);`.

- [ ] **Étape 4 : relancer les tests, constater le succès**

Commande : `cd /Users/jeromedenis/.cache/tmp/og71-wt-T9/apps/web && ROOMBOARD_WASM_REQUIRED=1 nice -n 19 npx vitest run src/toolbar.test.ts src/ui/icons.test.ts src/ui/shortcuts.test.ts src/ui/tool-options.test.ts src/profile-edit.test.ts src/toolbar-profiles.test.ts src/ui/ProfileEditor.test.tsx src/ui/HelpPanel.test.tsx src/ui/OptionsPanel.test.tsx src/ui/App.test.tsx 2>&1 | tail -20`
Attendu : `Test Files  10 passed (10)`. Puis le typecheck : `cd /Users/jeromedenis/.cache/tmp/og71-wt-T9/apps/web && npx tsc --noEmit 2>&1 | tail -20`, sans sortie.

- [ ] **Étape 5 : commit**

```bash
git -C /Users/jeromedenis/.cache/tmp/og71-wt-T9 add apps/web/src/toolbar.ts
git -C /Users/jeromedenis/.cache/tmp/og71-wt-T9 add apps/web/src/ui/icons.ts
git -C /Users/jeromedenis/.cache/tmp/og71-wt-T9 add apps/web/src/ui/shortcuts.ts
git -C /Users/jeromedenis/.cache/tmp/og71-wt-T9 add apps/web/src/ui/tool-options.ts
git -C /Users/jeromedenis/.cache/tmp/og71-wt-T9 add apps/web/src/toolbar.test.ts
git -C /Users/jeromedenis/.cache/tmp/og71-wt-T9 add apps/web/src/ui/icons.test.ts
git -C /Users/jeromedenis/.cache/tmp/og71-wt-T9 add apps/web/src/ui/shortcuts.test.ts
git -C /Users/jeromedenis/.cache/tmp/og71-wt-T9 add apps/web/src/ui/tool-options.test.ts
git -C /Users/jeromedenis/.cache/tmp/og71-wt-T9 add apps/web/src/profile-edit.test.ts
git -C /Users/jeromedenis/.cache/tmp/og71-wt-T9 commit --author="jejeasterix <jejeasterix@users.noreply.github.com>" -m "feat(trace): trace tool in the tool table, icon, shortcut and options (OG71)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

<a id="tache-t10"></a>
### Tâche T10 — Barre : rangée « Lignes » (D20, deux branches selon la PR 85)

**Objectif :** le Tracé n'entre pas dans la rangée du haut. On l'atteint par une rangée contextuelle « Lignes »
(Ligne · Tracé sur grille), qui s'ouvre sous la barre quand Ligne ou Tracé est actif, à côté de l'Aimant. L'Aimant
s'affiche aussi avec le Tracé actif (G5). Deux branches, choisies au moment de jouer la tâche (D20, H-1, H-14) :
- **(a)** la `ShapeRow` de la PR 85 est présente dans `Toolbar.tsx` : on ajoute la famille `["line", "trace"]` à ses
  données, et rien d'autre que cette donnée et `trace` dans l'ensemble de l'Aimant ;
- **(b)** elle est absente : `LineRow`, copiée sur `MagnetRow`, avec un composant et une ligne de montage. La fusion de la
  PR 85 la ramènera à une famille de `ShapeRow`.

**Fichiers :**
- Modifier : `apps/web/src/ui/Toolbar.tsx` (branche b : après `MagnetRow`, lignes 308-328, et dans `rows()`, lignes 365-374 ; branche a : la donnée de `ShapeRow` et l'ensemble de l'Aimant)
- Modifier : `apps/web/src/ui/Toolbar.test.tsx` (un `describe` neuf de 3 tests)

**Interfaces :**
- Consomme : `TOOL_TABLE["trace"]`, la ligne `tool-trace-num` de `SHORTCUTS` (T9) ; `ToolbarHost.setTool(tool)` ; `itemState`, `iconFor`, `IconButton`, `buttonShortcut`.
- Produit :
  - (b) `const LINE_TOOLS: readonly ToolId[] = ["line", "trace"];`, `function LineRow(props: { items: Accessor<readonly ToolItem[]>; view: Accessor<ToolbarView>; host: ToolbarHost }): JSX.Element`, avec les boutons `[data-line-choice="line"]` et `[data-line-choice="trace"]`, séparateur `[data-lines-sep]` ;
  - (a) `export const SHAPE_FAMILIES: readonly (readonly ToolId[])[] = [["rect", "diamond", "ellipse"], ["line", "trace"]];`, avec les boutons `[data-shape-choice="line"]` et `[data-shape-choice="trace"]`.
  - L'essai T11 accepte les deux sélecteurs : `[data-line-choice="trace"], [data-shape-choice="trace"]`.
- Réutilise : `apps/web/src/ui/Toolbar.tsx:313` (`MagnetRow`) et la `ShapeRow` de la PR 85 (non fusionnée à 14:39) — (a) étendre les données de `ShapeRow` d'une famille `["line", "trace"]` ; (b) `LineRow(props: { items; view; host })` copiée sur `MagnetRow`, avec le moins de lignes possible dans `Toolbar.tsx`.

**Patron à ne pas reprendre (concepteur-critique) :**
- Mettre le Tracé dans la rangée du haut du profil par défaut (`apps/web/src/toolbar-profiles.ts:149-157`) : un bouton
  de plus fait passer l'îlot d'outils sous la ligne du haut à 1 280 px (`f97bbae0`, Losange sorti pour cette raison).
- En branche (a), écrire une seconde rangée à côté de `ShapeRow` : la PR 85 fait de cette rangée l'unique rangée des
  familles de formes, et la doubler laisserait deux patrons concurrents.
- En branche (b), généraliser `MagnetRow`, ou écrire un mécanisme de familles anticipé : la fusion de la PR 85 apporte le
  sien.
- Chemins de référence : `apps/web/src/ui/Toolbar.tsx:308-328` (`MagnetRow`, `SHAPE_TOOLS`) ; la `ShapeRow` de la PR 85
  (`gh pr diff 85`, autour du bloc `function ShapeRow`).

**Test et commande bornée :**
`cd /Users/jeromedenis/.cache/tmp/og71-wt-T10/apps/web && ROOMBOARD_WASM_REQUIRED=1 nice -n 19 npx vitest run src/ui/Toolbar.test.tsx src/ui/App.test.tsx src/ui/Island.test.tsx src/ui/item-state.test.ts 2>&1 | tail -20`
Preuve : `Test Files  4 passed (4)`. Avec `--reporter=verbose`, les 3 tests « OG71 (D20) » passent. Typecheck sans sortie.

**Contraintes (recopiées de Global Constraints) :**
- GC-1 — Machine : le Mac pour l'écriture et les tests unitaires. Tests : `cd <worktree>/apps/web && ROOMBOARD_WASM_REQUIRED=1 nice -n 19 npx vitest run <fichiers> 2>&1 | tail -20`. Typecheck : `cd <worktree>/apps/web && npx tsc --noEmit 2>&1 | tail -20` (aucune sortie, code 0).
- GC-2 — Worktree de la tâche : `/Users/jeromedenis/.cache/tmp/og71-wt-T<n>`, branche `feat/og71-grille-trace--T<n>`. Les modules Wasm ne sont pas suivis par git : on les copie depuis `/Users/jeromedenis/projets/roomboard-og71/apps/web/src/wasm` et `.../wasm-formats`, puis on lance `pnpm install --frozen-lockfile` à la racine du worktree.
- GC-3 — Aucun changement au Rust, au Wasm, au format, aux commandes du cœur ni à la CLI (D34). Aucun fichier touché sous `crates/` ni `apps/cli/`, et `scripts/essais/cli-essai.mjs` reste tel quel.
- GC-4 — Commits : auteur `jejeasterix <jejeasterix@users.noreply.github.com>`, message en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Les fichiers s'ajoutent un par un (jamais `git add -A`, `git add .` ni `git commit -a`). Aucun `--force`, aucun tag, aucune release.
- GC-5 — Le tactile d'abord : cibles d'au moins 48 px, appui long au lieu du clic droit, événements de pointeur (jamais le glisser HTML5). Chaque geste a son équivalent au clavier. Icônes Lucide fines (trait 1,5, `ICON_VIEWBOX`) ; couleurs et rayons par les jetons `--rf-*` de `docs/design/charte.md`.
- GC-6 — Aucun seuil changé, aucun test désactivé ni sauté. Une assertion existante ne change que là où la section le dit (effet voulu par une décision du cadrage), et le rapport la cite.
- GC-7 — Le comportement ne change pas hors de la zone. L'empreinte S6 (`src/engine/zone-s6-banc.test.ts`, `S6_EMPREINTE_AFC2D8B`) reste verte ; si elle bouge, la relever et le dire au rapport.
- GC-8 — D'autres chantiers touchent les mêmes fichiers (PR 82, 84, 85, 86) : ne toucher que les lignes nommées par la section, sans aucun reformatage.
- GC-9 — Commentaires du code en français, identifiants en anglais, comme le reste du dépôt. Chaque bloc neuf cite sa décision (`OG71 (Dn)`).
- GC-11 — Rapport de la tâche : une ligne `Réutilisation : appelé <module>` ou `Réutilisation : écart — <pourquoi>` pour chaque ligne `Réutilise :` de la section.
- GC-12 — La tâche « barre » (D20) se joue en dernier des tâches de code, avec deux branches selon la PR 85.

**Interdits :** toucher `toolbar-profiles.ts` ; toucher dans `Toolbar.tsx` autre chose que la rangée, sa ligne de
montage et l'ensemble de l'Aimant ; résoudre un conflit avec la PR 85 en réécrivant sa `ShapeRow` au-delà des données ;
fusionner `origin/main` soi-même (l'orchestrateur intègre).

**Terminé quand :**
- la branche choisie est écrite au rapport, avec sa preuve (sortie de `grep -c "function ShapeRow"`) ;
- les quatre fichiers de test passent et tsc est vide ;
- le commit est fait, et la ligne `Réutilisation` figure au rapport.

**Étapes :**

- [ ] **Étape 0 : worktree (si l'orchestrateur ne l'a pas créé)** — la base doit contenir T7, T8 et T9.

```bash
git -C /Users/jeromedenis/projets/roomboard-og71 worktree add /Users/jeromedenis/.cache/tmp/og71-wt-T10 -b feat/og71-grille-trace--T10 feat/og71-grille-trace
cp -R /Users/jeromedenis/projets/roomboard-og71/apps/web/src/wasm /Users/jeromedenis/projets/roomboard-og71/apps/web/src/wasm-formats /Users/jeromedenis/.cache/tmp/og71-wt-T10/apps/web/src/
cd /Users/jeromedenis/.cache/tmp/og71-wt-T10 && pnpm install --frozen-lockfile 2>&1 | tail -3
```

- [ ] **Étape 1 : choisir la branche**

```bash
grep -c "function ShapeRow" /Users/jeromedenis/.cache/tmp/og71-wt-T10/apps/web/src/ui/Toolbar.tsx
gh pr view 85 --repo jejeasterix/roomboard --json state,mergedAt
```

`0` : branche (b). `1` : branche (a). Si la PR 85 est fusionnée dans `origin/main` mais absente de la branche du chantier
(`0`), prendre (b) et écrire au rapport : « PR 85 fusionnée mais absente de la branche : l'orchestrateur intègre
`origin/main` ; à la fusion, `LineRow` devient la famille `["line", "trace"]` de `ShapeRow` ».

- [ ] **Étape 2 : écrire les tests qui échouent** — à la fin de `apps/web/src/ui/Toolbar.test.tsx`. En branche (a),
  remplacer `data-line-choice` par `data-shape-choice` dans les sélecteurs, et rien d'autre.

```tsx
describe("OG71 (D20) : rangée « Lignes »", () => {
  it("OG71 (D20) : Ligne active : la rangée montre Ligne et Tracé sur grille ; un toucher sur Tracé choisit trace", () => {
    const { container, setV, host } = setup();
    expect(container.querySelector("[data-line-choice]")).toBeNull();
    setV({ ...VIEW, tool: "line" });
    const ids = [...container.querySelectorAll("[data-line-choice]")].map((b) => b.getAttribute("data-line-choice"));
    expect(ids).toEqual(["line", "trace"]);
    expect(container.querySelector('[data-line-choice="line"]')?.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(container.querySelector('[data-line-choice="trace"]')!);
    expect(host.setTool).toHaveBeenCalledWith("trace");
  });
  it("OG71 (D20) : Tracé actif : la rangée reste, Tracé enfoncé ; Rectangle actif : pas de rangée « Lignes » ; le profil par défaut n'a pas le Tracé dans sa barre", () => {
    const { container, setV } = setup();
    setV({ ...VIEW, tool: "trace" });
    expect(container.querySelector('[data-line-choice="trace"]')?.getAttribute("aria-pressed")).toBe("true");
    setV({ ...VIEW, tool: "rect" });
    expect(container.querySelector("[data-line-choice]")).toBeNull();
    expect(container.querySelector('[data-item="trace"]')).toBeNull();
  });
  it("OG71 (D20, G5) : l'Aimant s'affiche aussi avec le Tracé actif sur une page à grille", () => {
    const { container, setV } = setup();
    setV({ ...VIEW, tool: "trace", magnet: true });
    expect(container.querySelector("button[data-magnet]")).not.toBeNull();
  });
});
```

Commande : `cd /Users/jeromedenis/.cache/tmp/og71-wt-T10/apps/web && ROOMBOARD_WASM_REQUIRED=1 nice -n 19 npx vitest run src/ui/Toolbar.test.tsx 2>&1 | tail -20`
Attendu : `FAIL` sur les 3 tests (aucun `[data-line-choice]`, pas d'Aimant avec `trace`).

- [ ] **Étape 3 (b) : `LineRow`** — dans `apps/web/src/ui/Toolbar.tsx`.

Remplacer la ligne de `SHAPE_TOOLS` (309) par :

```tsx
/** OG69 (G5) : outils de forme, qui portent le bouton Aimant dans leur ligne de contexte ; OG71 (D20) : le Tracé aussi. */
const SHAPE_TOOLS: ReadonlySet<string> = new Set(["rect", "diamond", "ellipse", "line", "arrow", "trace"].map((t) => TOOL_TABLE[t]?.choice ?? t));
```

Après la fin de `function MagnetRow(…) { … }` (ligne 328), ajouter :

```tsx
/** OG71 (D20) : famille des lignes ; le Tracé sur grille n'est pas dans la rangée du haut du profil par défaut (f97bbae0). */
const LINE_TOOLS: readonly ToolId[] = ["line", "trace"];
const LINE_KEYS: Readonly<Record<string, string>> = { line: "tool-line", trace: "tool-trace-num" };

/** OG71 (D20, branche b) : rangée « Lignes » (Ligne · Tracé sur grille) quand l'un des deux est actif et que l'un des deux
 *  manque à la barre ; copiée sur `MagnetRow`. La fusion de la PR 85 la ramène à une famille de `ShapeRow`. */
function LineRow(props: { items: Accessor<readonly ToolItem[]>; view: Accessor<ToolbarView>; host: ToolbarHost }): JSX.Element {
  const shown = createMemo(() => {
    if (!LINE_TOOLS.some((t) => TOOL_TABLE[t]?.choice === props.view().tool)) return false;
    const inBar = new Set(props.items().filter((i) => i.kind === "tool").map((i) => i.tool));
    return LINE_TOOLS.some((t) => !inBar.has(t));
  });
  return (
    <Show when={shown()}>
      <span class="rb-sep" role="separator" data-lines-sep />
      <For each={LINE_TOOLS}>
        {(t) => {
          const item: ToolItem = { id: `line-${t}`, kind: "tool", tool: t, label: TOOL_TABLE[t]?.label ?? t, requires: [], rest: {} };
          const st = createMemo(() => itemState(item, props.view()));
          return (
            <IconButton
              icon={iconFor(item, st().icon)}
              label={st().label}
              pressed={st().pressed}
              shortcut={buttonShortcut(LINE_KEYS[t])}
              attrs={{ "data-line-choice": t }}
              onPress={() => props.host.setTool(t)}
            />
          );
        }}
      </For>
    </Show>
  );
}
```

Dans `rows()`, juste avant `<MagnetRow view={props.view} host={props.host} />`, ajouter :
`<LineRow items={items} view={props.view} host={props.host} />`.

- [ ] **Étape 3 (a) : la famille de `ShapeRow`** — seulement si l'étape 1 a rendu `1`.

Dans `apps/web/src/ui/Toolbar.tsx`, la PR 85 définit `export const SHAPE_TOOLS: readonly ToolId[] = ["rect", "diamond", "ellipse"];`,
lu par `ShapeRow`. Si `ShapeRow` lit déjà une table de familles, ajouter seulement la famille `["line", "trace"]`. Sinon,
faire le plus petit changement qui lui donne une table de familles :

```tsx
/** OG33 (lot 2b, choix 1) ; OG71 (D20) : familles de la rangée contextuelle, dans l'ordre d'Excalidraw ; la famille des
 *  lignes porte le Tracé sur grille, absent de la rangée du haut du profil par défaut. */
export const SHAPE_FAMILIES: readonly (readonly ToolId[])[] = [["rect", "diamond", "ellipse"], ["line", "trace"]];
export const SHAPE_TOOLS: readonly ToolId[] = SHAPE_FAMILIES[0]!;
```

Dans `ShapeRow`, la famille montrée devient celle de l'outil actif. Remplacer
`if (active === null || !SHAPE_TOOLS.includes(active)) return false;` et la suite du `createMemo` par la recherche de
`SHAPE_FAMILIES.find((f) => f.includes(active))`, puis `<For each={SHAPE_TOOLS}>` par `<For each={family()}>` (un
`createMemo` de la famille trouvée, `[]` sinon). Le raccourci de `trace` est `toolShortcut("trace")` s'il le rend ; à
défaut, `buttonShortcut("tool-trace-num")`. Ajouter `"trace"` à l'ensemble de l'Aimant, quel que soit son nom après la
PR 85. Écrire au rapport le diff exact de `Toolbar.tsx`.

- [ ] **Étape 4 : relancer les tests, constater le succès**

Commande : `cd /Users/jeromedenis/.cache/tmp/og71-wt-T10/apps/web && ROOMBOARD_WASM_REQUIRED=1 nice -n 19 npx vitest run src/ui/Toolbar.test.tsx src/ui/App.test.tsx src/ui/Island.test.tsx src/ui/item-state.test.ts 2>&1 | tail -20`
Attendu : `Test Files  4 passed (4)`. Puis le typecheck : `cd /Users/jeromedenis/.cache/tmp/og71-wt-T10/apps/web && npx tsc --noEmit 2>&1 | tail -20`, sans sortie.

- [ ] **Étape 5 : commit**

```bash
git -C /Users/jeromedenis/.cache/tmp/og71-wt-T10 add apps/web/src/ui/Toolbar.tsx
git -C /Users/jeromedenis/.cache/tmp/og71-wt-T10 add apps/web/src/ui/Toolbar.test.tsx
git -C /Users/jeromedenis/.cache/tmp/og71-wt-T10 commit --author="jejeasterix <jejeasterix@users.noreply.github.com>" -m "feat(toolbar): Lines context row with the grid trace tool (OG71)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

<a id="tache-t11"></a>
### Tâche T11 — Essai navigateur et option de captures

**Objectif :** l'essai de la contrainte 6 du brief, `scripts/essais/grille-trace-navigateur.mjs`, joué par
`scripts/verifier.sh --e2e`. Il fait au doigt un L et un escalier, pose une forme fermée remplie, trace au clavier, fait
une annulation unique, ajoute puis retire un sommet. Il fait aussi le double toucher, et contrôle que l'îlot d'outils
reste sur la ligne du haut à 1 280 px avec la rangée « Lignes ». Son option `--captures` écrit les captures 2x dans
`docs/design/captures/grille-trace/` (desktop 1 280 × 900 et iPad 820 × 1 180, contrainte 7).

**Fichiers :**
- Créer : `scripts/essais/grille-trace-navigateur.mjs`
- Modifier : `scripts/verifier.sh` (bloc `--e2e`, après `echo "grille Créateur OG69 : OK"`, ligne 125)
- Modifier : `scripts/tests/verifier-e2e.test.sh` (une ligne de contrôle, avant le contrôle `--captures`)
- Créer (par l'orchestrateur sur la VM, avec `--captures`) : `docs/design/captures/grille-trace/*.png`

**Interfaces :**
- Consomme :
  - le DOM et les attributs posés par T3, T7, T9 et T10 : `[data-trace-label]`, `[data-trace-action="finish"]`, `[data-line-choice="trace"]` ou `[data-shape-choice="trace"]`, `#stage[data-tool|data-elements|data-camera|data-selection|data-line-edit]` ;
  - l'état du document par `roomboard state` (`gestes.mjs`, `saved`).
- Produit : la ligne `grille Tracé (OG71) : OK` (code 0), et dans `verifier.sh` l'écho `grille Tracé OG71 : OK`.
- Réutilise : `scripts/essais/gestes.mjs` et `scripts/essais/commun.mjs` — `newPage`, `saved`, `waitAttr`, `attr`, `press`, `useTool`, `doubleTouch`, `serve`, `coqueCsp`, `loadPlaywright`, `stageBox`, `frames`, `Echec`, `gitSha`. C'est le modèle `scripts/essais/grille-createur-navigateur.mjs` (brief, contrainte 1).

**Test et commande bornée :**
- Mac : `cd /Users/jeromedenis/.cache/tmp/og71-wt-T11 && node --check scripts/essais/grille-trace-navigateur.mjs && bash scripts/tests/verifier-e2e.test.sh 2>&1 | tail -5`. Preuve : aucune sortie de `node --check`, puis la ligne `verifier-e2e.test.sh : OK`.
- VM, joué par l'orchestrateur : `scripts/verifier.sh --e2e 2>&1 | tail -40`. Preuve : la ligne `grille Tracé OG71 : OK`, sans `ÉCHEC` ; restent verts `grille Créateur OG69 : OK`, `outils-excalidraw : OK` et `C4 bibliothèque : OK`.

**Preuve visuelle (orchestrateur, VM) :** `node scripts/essais/grille-trace-navigateur.mjs --captures 2>&1 | tail -40`.

Lectures attendues d'abord :
- `Lire : S1.desktop.label=3 cases`
- `Lire : S1.desktop.vertices=3`
- `Lire : S2.desktop.label=Aire : 6 cases · Périmètre : 12 cases`
- `Lire : S2.desktop.vertices=8`
- `Lire : S7.desktop.vertices=3`
- `Lire : S4.desktop.vertices=4`
- `Lire : S5.desktop.plus=9`
- `Lire : S5.desktop.hold=8`
- les mêmes lignes en `.ipad-820.`

Captures ensuite, à décrire :
- `docs/design/captures/grille-trace/{desktop,ipad-820}-trace-en-cours.png` : anneau violet sur le nœud visé, pastille témoin 72 px au-dessus du doigt, étiquette « 3 cases » ;
- `…-halo.png` : halo vert sur le premier sommet de l'escalier ;
- `…-forme-fermee.png` : escalier rempli et « Aire : 6 cases · Périmètre : 12 cases » ;
- `…-boutons.png` : deux boutons de 48 px près du dernier sommet, hors du doigt.

**Contraintes (recopiées de Global Constraints) :**
- GC-1 — Machine : le Mac pour l'écriture et les tests unitaires. Tests : `cd <worktree>/apps/web && ROOMBOARD_WASM_REQUIRED=1 nice -n 19 npx vitest run <fichiers> 2>&1 | tail -20`. Typecheck : `cd <worktree>/apps/web && npx tsc --noEmit 2>&1 | tail -20` (aucune sortie, code 0).
- GC-2 — Worktree de la tâche : `/Users/jeromedenis/.cache/tmp/og71-wt-T<n>`, branche `feat/og71-grille-trace--T<n>`. Les modules Wasm ne sont pas suivis par git : on les copie depuis `/Users/jeromedenis/projets/roomboard-og71/apps/web/src/wasm` et `.../wasm-formats`, puis on lance `pnpm install --frozen-lockfile` à la racine du worktree.
- GC-3 — Aucun changement au Rust, au Wasm, au format, aux commandes du cœur ni à la CLI (D34). Aucun fichier touché sous `crates/` ni `apps/cli/`, et `scripts/essais/cli-essai.mjs` reste tel quel.
- GC-4 — Commits : auteur `jejeasterix <jejeasterix@users.noreply.github.com>`, message en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Les fichiers s'ajoutent un par un (jamais `git add -A`, `git add .` ni `git commit -a`). Aucun `--force`, aucun tag, aucune release.
- GC-5 — Le tactile d'abord : cibles d'au moins 48 px, appui long au lieu du clic droit, événements de pointeur (jamais le glisser HTML5). Chaque geste a son équivalent au clavier. Icônes Lucide fines (trait 1,5, `ICON_VIEWBOX`) ; couleurs et rayons par les jetons `--rf-*` de `docs/design/charte.md`.
- GC-6 — Aucun seuil changé, aucun test désactivé ni sauté. Une assertion existante ne change que là où la section le dit (effet voulu par une décision du cadrage), et le rapport la cite.
- GC-8 — D'autres chantiers touchent les mêmes fichiers (PR 82, 84, 85, 86) : ne toucher que les lignes nommées par la section, sans aucun reformatage.
- GC-9 — Commentaires du code en français, identifiants en anglais, comme le reste du dépôt. Chaque bloc neuf cite sa décision (`OG71 (Dn)`).
- GC-10 — L'essai navigateur s'écrit sur le Mac et l'orchestrateur le joue sur la VM par `scripts/verifier.sh --e2e`. Les captures 2x ne se font que par l'option `--captures` de l'essai, jamais par `verifier.sh --e2e` (`verifier.sh:112`).
- GC-11 — Rapport de la tâche : une ligne `Réutilisation : appelé <module>` ou `Réutilisation : écart — <pourquoi>` pour chaque ligne `Réutilise :` de la section.

**Interdits :**
- passer une option de capture dans `verifier.sh`, ce que `verifier-e2e.test.sh` refuse ;
- juger l'anneau ou la pastille par une assertion de pixels : ils se jugent sur capture (cadrage, notes d'essai) ;
- toucher un essai existant ;
- jouer l'essai sur le Mac en le présentant comme la preuve de la VM ; si on le joue sur le Mac, le dire comme tel.

**Terminé quand :** sur le Mac, `node --check` est vide et `verifier-e2e.test.sh : OK` s'affiche ; le commit est fait
et la ligne `Réutilisation` figure au rapport. L'orchestrateur joue ensuite `verifier.sh --e2e` sur la VM, avec le motif
`grille Tracé OG71 : OK`, puis les captures.

**Étapes :**

- [ ] **Étape 0 : worktree (si l'orchestrateur ne l'a pas créé)** — la base doit contenir T1 à T10.

```bash
git -C /Users/jeromedenis/projets/roomboard-og71 worktree add /Users/jeromedenis/.cache/tmp/og71-wt-T11 -b feat/og71-grille-trace--T11 feat/og71-grille-trace
cp -R /Users/jeromedenis/projets/roomboard-og71/apps/web/src/wasm /Users/jeromedenis/projets/roomboard-og71/apps/web/src/wasm-formats /Users/jeromedenis/.cache/tmp/og71-wt-T11/apps/web/src/
cd /Users/jeromedenis/.cache/tmp/og71-wt-T11 && pnpm install --frozen-lockfile 2>&1 | tail -3
```

- [ ] **Étape 1 : le contrôle qui échoue** — `scripts/tests/verifier-e2e.test.sh`, avant la ligne
  `if grep -E 'essais/.*-navigateur\.mjs.*--captures?' scripts/verifier.sh >/dev/null; then …` :

```bash
# OG71 (Tracé sur grille) : ligne à part, comme OG34.
grep -q "scripts/essais/grille-trace-navigateur.mjs" scripts/verifier.sh || ko "grille-trace-navigateur absent de verifier.sh"
```

Commande : `cd /Users/jeromedenis/.cache/tmp/og71-wt-T11 && bash scripts/tests/verifier-e2e.test.sh 2>&1 | tail -5`
Attendu : `ECHEC : grille-trace-navigateur absent de verifier.sh`.

- [ ] **Étape 2 : la ligne de `verifier.sh`** — dans le bloc `if [ "$E2E" = 1 ]; then`, après
  `  echo "grille Créateur OG69 : OK"` :

```bash
  node scripts/essais/grille-trace-navigateur.mjs
  echo "grille Tracé OG71 : OK"
```

- [ ] **Étape 3 : écrire l'essai** — `scripts/essais/grille-trace-navigateur.mjs`

```js
#!/usr/bin/env node
// Essai OG71 « Tracé sur grille » (C1 avec l'étiquette de C3) au navigateur, contrainte 6 du brief : un L et un escalier
// au doigt (événements tactiles du protocole, pointerType « touch »), une forme fermée remplie, un tracé au clavier, une
// annulation unique, un sommet ajouté puis retiré ; double toucher ; barre à 1280 px avec la rangée « Lignes » (D20).
// Application construite (apps/web/dist) servie en local avec la CSP de la coque, Chromium headless, mode repli. L'état du
// document est lu dans le fichier enregistré (Ctrl+S) par `roomboard state` ; l'anneau, la pastille témoin, le halo et
// la place du HUD se jugent sur capture (cadrage, notes d'essai), jamais par une assertion de pixels.
// Lancé par scripts/verifier.sh --e2e, sans option de capture.
// Usage : node scripts/essais/grille-trace-navigateur.mjs [--captures]
//   --captures : captures 2x dans docs/design/captures/grille-trace/ (desktop 1280 × 900, iPad 820 × 1180).
// Code de sortie : 0 réussi, 1 échec, 2 outil absent.
import { existsSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { coqueCsp, DIST, Echec, frames, gitSha, loadPlaywright, ROOT, serve, stageBox } from "./commun.mjs";
import { attr, doubleTouch, newPage, OPT, press, saved, useTool, waitAttr } from "./gestes.mjs";

const LABEL = "grille Tracé (OG71)";
const OUT = join(ROOT, "docs", "design", "captures", "grille-trace");
const DESKTOP = { width: 1280, height: 900 };
const IPAD = { width: 820, height: 1180 };
const CELL = 40; // grille neuve du bouton Grille : carreaux de 40, aimantés (App.tsx, OG69 G4)
const LINE_CHOICE = '[data-line-choice="trace"], [data-shape-choice="trace"]';
const FINISH = '[data-trace-action="finish"]';
const TRACE_LABEL = "[data-trace-label]";
const captures = process.argv.includes("--captures");

const check = (cond, msg) => {
  if (!cond) throw new Echec(msg);
  console.log(`ok — ${msg}`);
};
/** Ligne de lecture imprimée (preuve) : `Lire : <clé>=<valeur>`. */
const lire = (key, value) => console.log(`Lire : ${key}=${value}`);
const lines = (els) => els.filter((e) => e.shape?.shape === "line");
/** Sommets d'une ligne : départ, points intérieurs, arrivée (une ligne fermée ne répète pas son départ). */
const vertices = (e) => (e ? 2 + (e.shape.points?.length ?? 0) / 2 : 0);
/** Sommets monde d'une ligne de l'état (`transform` = translation du départ). */
const worldVerts = (e) => {
  const [, , , , x, y] = e.transform;
  const inner = e.shape.points ?? [];
  const out = [[x, y]];
  for (let i = 0; i + 1 < inner.length; i += 2) out.push([x + inner[i], y + inner[i + 1]]);
  out.push([x + e.shape.w, y + e.shape.h]);
  return out;
};
/** L'escalier de S2 : la seule ligne fermée d'au moins 8 sommets (celle du clavier en a 4) ; l'id n'est pas lu. */
const stairOf = (els) => lines(els).filter((e) => e.shape.polygon === true).find((e) => vertices(e) >= 8);
const elements = async (page) => Number(await attr(page, "data-elements"));
const camera = async (page) => (await attr(page, "data-camera")).split(",").map(Number);

/** Nœud (i, j) de la grille, en px de la scène, à partir du nœud le plus proche de (x, y). */
async function lattice(page, x, y) {
  const [zoom, tx, ty] = await camera(page);
  const bx = Math.round((x - tx) / zoom / CELL) * CELL;
  const by = Math.round((y - ty) / zoom / CELL) * CELL;
  return (i, j) => [(bx + i * CELL) * zoom + tx, (by + j * CELL) * zoom + ty];
}
/** Un doigt posé en `p` (px de la scène) : `to(q)` le mène par `steps` mouvements, `end()` le lève. */
async function finger(page, cdp, p) {
  const box = await stageBox(page);
  const at = ([x, y]) => ({ x: Math.round(box.x + x), y: Math.round(box.y + y) });
  let cur = p;
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [at(p)] });
  return {
    async to(q, steps = 8) {
      for (let i = 1; i <= steps; i++) {
        await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [at([cur[0] + ((q[0] - cur[0]) * i) / steps, cur[1] + ((q[1] - cur[1]) * i) / steps])] });
      }
      cur = q;
      await frames(page);
    },
    async end() {
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await page.waitForTimeout(400); // un toucher qui suit tout de suite un contact du protocole est perdu
      await frames(page);
    },
  };
}
/** Toucher au point `p` (px de la scène) ; `holdMs` : appui tenu. */
async function tapAt(page, cdp, p, holdMs = 0) {
  const f = await finger(page, cdp, p);
  if (holdMs > 0) await page.waitForTimeout(holdMs);
  await f.end();
}
const labelText = async (page) => ((await page.locator(TRACE_LABEL).isVisible()) ? ((await page.textContent(TRACE_LABEL)) ?? "") : "");
async function shot(page, name) {
  mkdirSync(OUT, { recursive: true });
  const path = join(OUT, name);
  await page.screenshot({ path });
  console.log(`capture : ${path}`);
}

async function scenario(browser, base, tmp, size, tag) {
  const { ctx, page, cdp, errors } = await newPage(browser, base, { scale: captures ? 2 : 1, size });
  await useTool(page, "doigt", "grid-toggle");
  await frames(page);
  const n = await lattice(page, Math.max(440, size.width * 0.4), 220);

  // S1, D20 : Ligne, puis « Tracé sur grille » dans la rangée « Lignes » ; l'îlot d'outils reste sur la ligne du haut.
  await page.waitForTimeout(600);
  await useTool(page, "doigt", "line");
  await waitAttr(page, "data-tool", "line");
  const bar = await page.locator('[data-toolbar="outils"]').boundingBox();
  check(bar !== null && bar.y < 40, `D20 (${tag}) : Ligne active, rangée « Lignes » ouverte, l'îlot d'outils reste sur la ligne du haut (y = ${bar?.y})`);
  await press(page, "doigt", LINE_CHOICE);
  await waitAttr(page, "data-tool", "trace");
  const e0 = await elements(page);
  const f = await finger(page, cdp, n(0, 0));
  await f.to(n(3, 0));
  const l3 = await labelText(page);
  lire(`S1.${tag}.label`, l3);
  check(l3 === "3 cases", `S1 (${tag}) : pendant le glisser, l'étiquette dit « 3 cases »`);
  if (captures) await shot(page, `${tag}-trace-en-cours.png`);
  await f.to(n(3, 2));
  await f.end();
  if (captures) await shot(page, `${tag}-boutons.png`);
  await page.waitForTimeout(600);
  await press(page, "doigt", FINISH);
  await waitAttr(page, "data-elements", String(e0 + 1));
  let s = await saved(page, tmp, `s1-${tag}.roomboard`);
  const l = lines(s.elements).at(-1);
  lire(`S1.${tag}.vertices`, vertices(l));
  check(vertices(l) === 3 && l.shape.polygon !== true, `S1 (${tag}) : « Terminer » pose une ligne ouverte de 3 sommets`);
  await page.keyboard.press("Control+z");
  await waitAttr(page, "data-elements", String(e0));
  await page.keyboard.press("Control+y");
  await waitAttr(page, "data-elements", String(e0 + 1));
  check(true, `S1 (${tag}) : Ctrl+Z retire la forme d'un coup, Ctrl+Y la rend`);

  // S2 : fond courant, escalier glissé au doigt, retour au premier sommet (halo), forme fermée remplie, une étape.
  await press(page, "doigt", `${OPT} [data-option="background"] [data-option-value]:not([data-option-value="transparent"])`);
  const stairs = [n(5, 0), n(6, 0), n(6, 1), n(7, 1), n(7, 2), n(8, 2), n(8, 3), n(5, 3), n(5, 0)];
  const g = await finger(page, cdp, stairs[0]);
  for (const q of stairs.slice(1)) await g.to(q);
  if (captures) await shot(page, `${tag}-halo.png`);
  await g.end();
  const area = await labelText(page);
  lire(`S2.${tag}.label`, area);
  check(area === "Aire : 6 cases · Périmètre : 12 cases", `S2 (${tag}) : à la fermeture, « Aire : 6 cases · Périmètre : 12 cases »`);
  if (captures) await shot(page, `${tag}-forme-fermee.png`);
  await waitAttr(page, "data-elements", String(e0 + 2));
  s = await saved(page, tmp, `s2-${tag}.roomboard`);
  const poly = lines(s.elements).find((e) => e.shape.polygon === true);
  lire(`S2.${tag}.vertices`, vertices(poly));
  lire(`S2.${tag}.fill`, poly?.shape.fill ?? "null");
  check(poly !== undefined && vertices(poly) === 8 && typeof poly.shape.fill === "string", `S2 (${tag}) : ligne fermée remplie du fond courant, un sommet par coin (8)`);
  await page.keyboard.press("Control+z");
  await waitAttr(page, "data-elements", String(e0 + 1));
  await page.keyboard.press("Control+y");
  await waitAttr(page, "data-elements", String(e0 + 2));
  check(true, `S2 (${tag}) : une seule étape d'annulation pour la forme fermée`);

  // S7 : trois sommets au toucher, puis un double toucher sur le dernier : la forme est posée ouverte.
  await tapAt(page, cdp, n(0, 5));
  await tapAt(page, cdp, n(2, 5));
  await tapAt(page, cdp, n(2, 7));
  await doubleTouch(page, cdp, n(2, 7));
  await waitAttr(page, "data-elements", String(e0 + 3));
  s = await saved(page, tmp, `s7-${tag}.roomboard`);
  lire(`S7.${tag}.vertices`, vertices(lines(s.elements).at(-1)));
  check(vertices(lines(s.elements).at(-1)) === 3, `S7 (${tag}) : double toucher sur le dernier sommet : ligne ouverte de 3 sommets`);

  // S4 : au clavier ; touche 9, flèches, Espace, Retour arrière, retour au premier sommet, Entrée : forme fermée, une étape.
  await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
  await page.keyboard.press("9");
  await waitAttr(page, "data-tool", "trace");
  for (const k of ["Space", "Shift+ArrowRight", "Space", "ArrowDown", "Space", "Backspace", "ArrowDown", "Space", "Shift+ArrowLeft", "Space", "ArrowUp", "ArrowUp", "Enter"]) {
    await page.keyboard.press(k);
  }
  await waitAttr(page, "data-elements", String(e0 + 4));
  s = await saved(page, tmp, `s4-${tag}.roomboard`);
  const kb = lines(s.elements).filter((e) => e.shape.polygon === true).at(-1);
  lire(`S4.${tag}.vertices`, vertices(kb));
  check(vertices(kb) === 4, `S4 (${tag}) : au clavier, une forme fermée de 4 sommets`);
  await page.keyboard.press("Control+z");
  await waitAttr(page, "data-elements", String(e0 + 3));
  await page.keyboard.press("Control+y");
  await waitAttr(page, "data-elements", String(e0 + 4));
  check(true, `S4 (${tag}) : une seule étape d'annulation pour la forme tracée au clavier`);

  // S5 : choisir l'escalier, double toucher : « Modifier les points » ; « + » du côté de 3 cases ; appui long sur le sommet inséré.
  await page.waitForTimeout(600);
  await useTool(page, "doigt", "select");
  await waitAttr(page, "data-tool", "select");
  await tapAt(page, cdp, n(6.5, 2.5));
  await waitAttr(page, "data-selection", "1");
  await doubleTouch(page, cdp, n(6.5, 2.5));
  await page.waitForFunction(() => (document.querySelector("#stage")?.getAttribute("data-line-edit") ?? "") !== "", null, { timeout: 15000 });
  await tapAt(page, cdp, n(6.5, 3));
  s = await saved(page, tmp, `s5-plus-${tag}.roomboard`);
  const plus = stairOf(s.elements);
  lire(`S5.${tag}.plus`, vertices(plus));
  check(vertices(plus) === 9, `S5 (${tag}) : un toucher sur le « + » du côté de 3 cases insère un sommet (9)`);
  const before = new Set(worldVerts(poly).map(([x, y]) => `${x},${y}`));
  const added = worldVerts(plus).find(([x, y]) => !before.has(`${x},${y}`));
  check(added !== undefined, `S5 (${tag}) : le sommet inséré est trouvé dans l'état`);
  const [zoom, tx, ty] = await camera(page);
  await tapAt(page, cdp, [added[0] * zoom + tx, added[1] * zoom + ty], 1000);
  s = await saved(page, tmp, `s5-hold-${tag}.roomboard`);
  const held = stairOf(s.elements);
  lire(`S5.${tag}.hold`, vertices(held));
  check(vertices(held) === 8, `S5 (${tag}) : un appui long sur le sommet inséré le retire (8)`);

  check(errors.length === 0, `${tag} : aucune erreur dans la page (${errors.join(" | ")})`);
  await ctx.close();
}

async function main() {
  console.log(`sha ${gitSha()}`);
  if (!existsSync(join(DIST, "index.html"))) {
    console.error(`${LABEL} : ÉCHEC — ${DIST}/index.html absent : lancer d'abord scripts/verifier.sh`);
    return 1;
  }
  const pw = await loadPlaywright();
  if (!pw) {
    console.error(`${LABEL} : outil absent — Playwright introuvable`);
    return 2;
  }
  const server = await serve({ headers: { "Content-Security-Policy": coqueCsp() } });
  const base = `http://127.0.0.1:${server.address().port}`;
  const tmp = mkdtempSync(join(tmpdir(), "og71-trace-"));
  let browser = null;
  try {
    try {
      browser = await pw.chromium.launch({ args: ["--no-sandbox", "--disable-lcd-text", "--force-color-profile=srgb"] });
    } catch (e) {
      console.error(`${LABEL} : outil absent — Chromium : ${e instanceof Error ? e.message.split("\n")[0] : e}`);
      return 2;
    }
    await scenario(browser, base, tmp, DESKTOP, "desktop");
    if (captures) await scenario(browser, base, tmp, IPAD, "ipad-820");
    console.log(`${LABEL} : OK`);
    return 0;
  } catch (e) {
    console.error(`${LABEL} : ÉCHEC — ${e instanceof Echec ? e.message : e instanceof Error ? e.stack : e}`);
    return 1;
  } finally {
    await browser?.close();
    server.close();
    rmSync(tmp, { recursive: true, force: true });
  }
}

process.exitCode = await main();
```

- [ ] **Étape 4 : contrôles sur le Mac**

Commande : `cd /Users/jeromedenis/.cache/tmp/og71-wt-T11 && node --check scripts/essais/grille-trace-navigateur.mjs && bash scripts/tests/verifier-e2e.test.sh 2>&1 | tail -5`
Attendu : aucune sortie de `node --check`, puis `verifier-e2e.test.sh : OK`. Facultatif, à dire comme joué sur le Mac,
si `apps/web/dist` et `apps/cli/dist` existent dans le worktree :
`node scripts/essais/grille-trace-navigateur.mjs 2>&1 | tail -30`. Motif : `grille Tracé (OG71) : OK`.

- [ ] **Étape 5 : commit** (sans capture ; les captures viennent de la VM, par l'orchestrateur)

```bash
git -C /Users/jeromedenis/.cache/tmp/og71-wt-T11 add scripts/essais/grille-trace-navigateur.mjs
git -C /Users/jeromedenis/.cache/tmp/og71-wt-T11 add scripts/verifier.sh
git -C /Users/jeromedenis/.cache/tmp/og71-wt-T11 add scripts/tests/verifier-e2e.test.sh
git -C /Users/jeromedenis/.cache/tmp/og71-wt-T11 commit --author="jejeasterix <jejeasterix@users.noreply.github.com>" -m "test(e2e): grid trace browser trial and captures option (OG71)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

## Relecture du plan par lui-même

- **Couverture du cadrage :**
  - D1 à D7 : T5 (D5 aussi en T4) ; D8 : T5 (interdit) ; D9 : T5 ; D10 et D11 : T1 et T5 ; D12 à D16 : T5 ;
    D17 : T4 et T5 ; D18 : T4 et T9 ; D19 : T4 et T9 ; D20 : T10 ; D21 : T3 et T9 ; D22 et D23 : T2 et T5 ;
    D24 : T3 et T7 ; D25 et D26 : T1 et T7 ; D27 et D28 : T5 ; D29 : cœur inchangé, écart du cadrage gardé ;
    D30 : T1 et T6 ; D31 : T4 et T6 ; D32 et D33 : T2 et T8 ; D34 : GC-3.
  - Les 11 effets de bord ont leur test : T4 (Annuler, Espace), T8 (portée, toucher sur « + », appui long, 8 px,
    doublon), T3 (menu de case), T2 (« + »), T10 (Aimant, rangée « Lignes »), T11 (1 280 px).
  - Les 21 lignes « Modules à réutiliser » sont reprises en lignes `Réutilise :`.
- **Noms d'une tâche à l'autre :**
  - `Lattice`, `Pt`, `Dir`, `samePt`, `walk`, `pushVertex`, `step`, `casesOf`, `caseLabel`, `closedLabel` : T1, repris
    par T5, T6 et T7 ;
  - `TraceOverlay` : T2, repris par T5 ;
  - `TraceTool`, `ctx.insert` : T4, repris par T5 et T7 ;
  - `TraceHud`, `TraceHudState`, `createTraceHud` : T3, repris par T7 ;
  - `HOLD_SLOP` : T8, repris par T5 ;
  - `TOOL_TABLE.trace`, `tool-trace-num` : T9, repris par T10 et T11 ;
  - `data-line-choice` ou `data-shape-choice`, `data-trace-label`, `data-trace-action` : T3 et T10, repris par T11.
- **Review Focus :** chaque ligne a son test dans la tâche qui possède le code (T5, T7, T4), cité par « revue N ».
