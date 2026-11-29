# Plan — oh12-outils-classe (chapitre 5, lot A : O1 à O4)

> Exécution : étage 3 de nouvelle-feature — l'orchestrateur lit la table, une tâche = sa section.

**Spec** : `docs/plans/oh12-outils-classe-cadrage.md` (source unique, déjà tranchée). Profil : `.claude/chantier.md`.
**But** : boîte « Outils de classe » extensible (O1), pointeur laser (O2), stylo éphémère (O3), mode « Présenter » (O4),
au doigt d'abord, au clavier ensuite.
**Architecture** : registre `CLASS_TOOLS` posé sur les tables existantes (DA-1) ; un module partagé d'effacement
`engine/fading-ink.ts` (DA-2, DA-3) ; un port de plein écran (DA-4) ; un contrôleur de présentation sans DOM (DA-6) ;
App reste le seul lieu qui décide ce qui est montré.
**Pile** : TypeScript, Solid, Vitest, `@solidjs/testing-library`, Playwright (essais). Aucun Rust, aucun Wasm.

## Table des tâches

| id | titre | dépend de | fichiers touchés | worktree | subagent | preuve | scénario | section |
|----|-------|-----------|------------------|----------|----------|--------|----------|---------|
| T1 | Module d'effacement et réglage `inkFade` | — | apps/web/src/engine/fading-ink.ts, apps/web/src/engine/fading-ink.test.ts, apps/web/src/engine/item-style.ts, apps/web/src/engine/item-style.test.ts, THIRD_PARTY_NOTICES.md | isolé | concepteur-critique | vitest `fading-ink.test.ts` + `item-style.test.ts` : ≥ 10 tests, 0 échec, nom `vide : aucun travail` présent | S2, S3 | #tache-t1 |
| T2 | Plein écran et contrôleur de présentation | — | apps/web/src/platform/fullscreen.ts, apps/web/src/platform/fullscreen.test.ts, apps/web/src/platform/host-tauri.ts, apps/web/src/platform/host-tauri.test.ts, apps/desktop/src-tauri/capabilities/default.json, apps/web/src/app/present.ts, apps/web/src/app/present.test.ts | isolé | implementeur-tdd | vitest `fullscreen.test.ts` + `present.test.ts` : ≥ 14 tests, 0 échec, nom `jamais de page ajoutée` présent | S4, S5 | #tache-t2 |
| T3 | Saisie : outil laser, touches et Aide | — | apps/web/src/engine/input/gesture.ts, apps/web/src/engine/input/keys.ts, apps/web/src/engine/input/keys.test.ts, apps/web/src/ui/shortcuts.ts, apps/web/src/ui/shortcuts.test.ts, apps/web/src/engine/engine.ts | isolé | implementeur-tdd | vitest `keys.test.ts` + `shortcuts.test.ts` + `engine.test.ts` : 0 échec, noms `K choisit le pointeur laser` et `escape ↔ present-exit` présents | S1, S5, S6 | #tache-t3 |
| T4 | Tables, registre, icônes et état des boutons | T1, T3 | apps/web/src/toolbar.ts, apps/web/src/toolbar.test.ts, apps/web/src/toolbar-profiles.ts, apps/web/src/toolbar-profiles.test.ts, apps/web/src/profile-edit.ts, apps/web/src/profile-edit.test.ts, apps/web/src/class-tools.ts, apps/web/src/class-tools.test.ts, apps/web/src/ui/icons.ts, apps/web/src/ui/item-state.ts, apps/web/src/ui/item-state.test.ts, apps/web/src/app/toolbar-host.ts | isolé | implementeur-tdd | vitest des 7 fichiers de test (dont `icons.test.ts`, `toolbar-host.test.ts`) : 0 échec, nom `chaque outil de classe a sa table, son icône et son gestionnaire` présent | S1, S3, S6 | #tache-t4 |
| T5 | Moteur : pointeur laser et encre éphémère | T1, T3 | apps/web/src/engine/tools/laser.ts, apps/web/src/engine/tools/laser.test.ts, apps/web/src/engine/tools/pen.ts, apps/web/src/engine/tools/pen.test.ts, apps/web/src/engine/tools/tool.ts, apps/web/src/engine/engine.ts, apps/web/src/engine/engine.test.ts, apps/web/src/app/board-session.ts | isolé | concepteur-critique | vitest `laser.test.ts` + `pen.test.ts` + `engine.test.ts` + `zone-s6-banc.test.ts` : 0 échec, nom `la boucle s'arrête après le fondu` présent | S2, S3 | #tache-t5 |
| T6 | Petite barre de présentation et section « Encre » | T1, T2 | apps/web/src/ui/PresentLayer.tsx, apps/web/src/ui/PresentLayer.test.tsx, apps/web/src/ui/tool-options.ts, apps/web/src/ui/tool-options.test.ts, apps/web/src/ui/OptionsPanel.tsx | isolé | implementeur-tdd | vitest `PresentLayer.test.tsx` + `tool-options.test.ts` + `OptionsPanel.test.tsx` : 0 échec, nom `balayage vers la gauche : page suivante` présent | S3, S4 | #tache-t6 |
| T7 | Coutures : planche, App, montage et styles | T2, T4, T5, T6 | apps/web/src/ui/ClassToolsSheet.tsx, apps/web/src/ui/ClassToolsSheet.test.tsx, apps/web/src/ui/App.tsx, apps/web/src/ui/App.test.tsx, apps/web/src/main.ts, apps/web/src/ui/rb.css | isolé | implementeur-tdd | vitest `ClassToolsSheet.test.tsx` + `App.test.tsx` puis `pnpm -r test` : 0 échec ; `tsc --noEmit` sans `error TS` | S1, S3, S4, S5 | #tache-t7 |
| T8 | Essai navigateur S1 à S6, `--e2e` et captures | T7 | scripts/essais/oh12-outils-classe-navigateur.mjs, scripts/verifier.sh, docs/design/captures/outils-de-classe/ | isolé | implementeur-tdd | `node scripts/essais/oh12-outils-classe-navigateur.mjs` : dernière ligne `oh12-outils-classe : OK`, ≥ 30 lignes `ok —` | S1, S2, S3, S4, S5, S6 | #tache-t8 |

### Vagues

| vague | tâches | propriétaires des points chauds |
|---|---|---|
| 1 | T1, T2, T3 (en parallèle) | `engine.ts`, `keys.ts`, `shortcuts.ts` : T3 · `THIRD_PARTY_NOTICES.md` : T1 |
| 2 | T4, T5, T6 (en parallèle) | `toolbar.ts`, `icons.ts`, `item-state.ts` : T4 · `engine.ts` : T5 |
| 3 | T7 | `App.tsx`, `rb.css`, `main.ts` : T7 |
| 4 | T8 | `scripts/verifier.sh` : T8 |

Aucune paire d'une même vague ne partage un fichier (vérifié colonne par colonne). `engine.ts` a un propriétaire en
vague 1 (T3 : une case `laser` inerte) et un en vague 2 (T5 : branchement du module d'effacement).

## Carte des fichiers

| fichier | rôle | tâche |
|---|---|---|
| `apps/web/src/engine/fading-ink.ts` (nouveau) | horloge, fondu, contour de la traînée, `LiveStrokeView` en `rgba` | T1 |
| `apps/web/src/engine/item-style.ts` | `InkFade`, champ `inkFade` (défaut `"off"`), lecture tolérante | T1 |
| `THIRD_PARTY_NOTICES.md` | mention MIT d'Excalidraw (laser) ; icônes Lucide `toolbox`, `wand-sparkles`, `presentation` | T1 |
| `apps/web/src/platform/fullscreen.ts` (nouveau) | `FullscreenPort`, `webFullscreen`, `tauriFullscreen` | T2 |
| `apps/web/src/platform/host-tauri.ts` | `TauriWindow` + `setFullscreen`, `isFullscreen`, `onResized` | T2 |
| `apps/desktop/src-tauri/capabilities/default.json` | `core:window:allow-set-fullscreen` | T2 |
| `apps/web/src/app/present.ts` (nouveau) | `createPresenter`, `presentKey`, `swipeDir` | T2 |
| `apps/web/src/engine/input/gesture.ts` | `DrawTool` + `"laser"` | T3 |
| `apps/web/src/engine/input/keys.ts` | `TOOL_KEYS.k`, `appShortcut` → `class-tools`, `present` | T3 |
| `apps/web/src/ui/shortcuts.ts` | lignes de l'Aide (#35) | T3 |
| `apps/web/src/engine/engine.ts` | T3 : `ToolFactories.laser?`, case `laser` ; T5 : module d'effacement, `ephemeralInk`, `now` | T3, T5 |
| `apps/web/src/toolbar.ts`, `toolbar-profiles.ts`, `profile-edit.ts` | tables, bouton des profils livrés, catalogue | T4 |
| `apps/web/src/class-tools.ts` (nouveau) | `CLASS_TOOLS`, `classToolItems`, `ephemeralFade` | T4 |
| `apps/web/src/ui/icons.ts`, `ui/item-state.ts`, `app/toolbar-host.ts` | icônes, état, gestionnaires `ACTIONS` | T4 |
| `apps/web/src/engine/tools/laser.ts` (nouveau), `tools/pen.ts`, `tools/tool.ts`, `app/board-session.ts` | outil laser, branche éphémère, `ToolContext.fading?`/`now?` | T5 |
| `apps/web/src/ui/PresentLayer.tsx` (nouveau), `ui/tool-options.ts`, `ui/OptionsPanel.tsx` | couche de balayage et petite barre ; section « Encre » | T6 |
| `apps/web/src/ui/ClassToolsSheet.tsx` (nouveau), `ui/App.tsx`, `main.ts`, `ui/rb.css` | planche ; montage ; `data-mode="present"` ; styles | T7 |
| `scripts/essais/oh12-outils-classe-navigateur.mjs` (nouveau), `scripts/verifier.sh`, `docs/design/captures/outils-de-classe/` | essai S1 à S6, captures 2x | T8 |

## Contraintes globales

Chaque section recopie celles qui la concernent.

- G1 Tactile d'abord : cibles ≥ 48 px par `var(--rb-btn-m)`, jamais `48px` en dur (constat `rb.css:203`) ; glisser aux
  événements de pointeur (`startPointerGesture`, `ui/pointer-gesture.ts:19`). Clavier ensuite : chaque geste a sa touche,
  écrite dans l'Aide.
- G2 Vocabulaire sans terme technique, mots exacts du cadrage #6 et #24 : « Outils de classe », « Pointeur laser »,
  « Stylo éphémère » (« l'encre qui s'efface seule »), « Présenter », « Quitter la présentation », « Page précédente »,
  « Page suivante », « Encre », « Reste », « S'efface seule », « 3 s », « 10 s », « 30 s », « Au trait suivant ».
- G3 Icônes Lucide @`7981a0798a`, trait 1,5, grille 24, calage `ICON_VIEWBOX` ; tracés copiés tels quels.
- G4 Aucun code Rust ni Wasm touché (`crates/`, modules Wasm) ; plafonds Wasm inchangés.
- G5 Aucun test existant désactivé ni réécrit sur le fond : seules bougent les données de liste attendues de la carte
  d'impact 3.8 (`toolbar.test.ts:185`, `toolbar-profiles.test.ts:241`, `:246`, `profile-edit.test.ts:101`,
  `shortcuts.test.ts:119-130`).
- G6 Empreinte S6 : le module d'effacement vide ne fait aucun travail par image (`zone-s6-banc.test.ts` vert).
- G7 Aucune dépendance npm neuve (pas de `@excalidraw/laser-pointer`), lockfile inchangé.
- G8 Mention MIT d'Excalidraw dans `THIRD_PARTY_NOTICES.md` et en tête de `fading-ink.ts`.
- G9 Commits en anglais, auteur `jejeasterix <jejeasterix@users.noreply.github.com>`, dernière ligne
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; `git add <fichier>` un par un, jamais `git add -A`,
  `git add .`, `git commit -a` ; jamais de push forcé, de tag ni de release.
- G10 Rien n'entre dans le document ni dans l'historique (laser, encre éphémère) ; la CLI n'est pas touchée.
- G11 Commandes de preuve bornées (`| tail -N`) ; toutes depuis le worktree de la tâche :
  `cd <worktree> && pnpm --filter @roomboard/web exec vitest run <fichiers> 2>&1 | tail -15`.
- G12 Chaque rapport de tâche porte une ligne `Réutilisation : appelé <module>` ou `Réutilisation : écart — <pourquoi>`
  par ligne `Réutilise :` de sa section.

## Scénarios couverts

| scénario | tâches |
|---|---|
| S1 La boîte | T3, T4, T7, T8 |
| S2 Le pointeur laser | T1, T5, T8 |
| S3 Le stylo éphémère | T1, T4, T5, T6, T7, T8 |
| S4 Présenter, au doigt | T2, T6, T7, T8 |
| S5 Présenter, au clavier | T2, T3, T7, T8 |
| S6 Aide et netteté | T3, T4, T8 |

---

### Tâche T1 — Module d'effacement et réglage `inkFade`
<a id="tache-t1"></a>

**Objectif.** Un module pur `engine/fading-ink.ts` qui tient tout ce qui s'efface seul (traînée du laser, encre
éphémère) et rend des `LiveStrokeView` en `rgba` ; le champ `inkFade` du style courant.

**Fichiers.** Créer `apps/web/src/engine/fading-ink.ts`, `apps/web/src/engine/fading-ink.test.ts`. Modifier
`apps/web/src/engine/item-style.ts`, `THIRD_PARTY_NOTICES.md`. Créer ou compléter `apps/web/src/engine/item-style.test.ts`.

**Interfaces.**
- Consomme : `LiveStrokeView` (`apps/web/src/engine/render/renderer.ts:33-36`, `{ outline: Float32Array; color: string }`,
  polygones x, y monde séparés par `NaN, NaN`).
- Produit (signatures exactes, reprises par T5 et T6) :
```ts
// item-style.ts
export type InkFade = "off" | "3" | "10" | "30" | "next";
// ItemStyle reçoit : readonly inkFade: InkFade;   DEFAULT_ITEM_STYLE.inkFade = "off"
// fading-ink.ts
export type FadeDelay = Exclude<InkFade, "off">;
export const LASER_COLOR = "#dc2626";
export const LASER_LIFE_MS = 1000;
export const FADE_MS = 1000;
export const LASER_RADIUS_PX = 4;
export const LASER_HALO = 0.25;
export interface FadingInk {
  trail(id: number, x: number, y: number, now: number): void;
  endTrail(id: number): void;
  keep(outline: Float32Array, color: string, fade: FadeDelay, now: number): void;
  nextStroke(now: number): void;
  clear(): void;
  live(now: number, zoom: number): readonly LiveStrokeView[];
  active(now: number): boolean;
}
export function createFadingInk(): FadingInk;
export function rgbOf(color: string): readonly [number, number, number] | null;
export function rgba(rgb: readonly [number, number, number], a: number): string;
```
- Réutilise : `apps/web/src/engine/render/renderer.ts:33-47` — `LiveStrokeView { outline, color: "rgba(…)" }` peint par `drawLive` (aucun changement de `renderer.ts`, `canvas2d.ts`, `webgl2.ts`).
- Réutilise : `apps/web/src/engine/item-style.ts:6`, `:29`, `:58` — `ItemStyle.inkFade`, `DEFAULT_ITEM_STYLE.inkFade = "off"`, `parseItemStyle` / `mergeItemStyle` (à étendre : table `ok` + champ).
- Réutilise : (nouveau module, aucun existant) effacement partagé laser et encre — `engine/fading-ink.ts`, DA-3.

**Contraintes (recopiées).** G4 aucun Rust ni Wasm · G5 aucun test existant réécrit sur le fond · G6 module vide = aucun
travail (rendre une constante gelée, aucune allocation) · G7 aucune dépendance npm (adaptation, pas le paquet) · G8
mention MIT en tête du fichier et dans `THIRD_PARTY_NOTICES.md` · G9 commits · G10 rien dans le document · G11 preuve
bornée · G12 ligne `Réutilisation :`.

**Patron à ne pas reprendre (concepteur-critique).** Ne pas copier `apps/web/src/engine/render/ink-trail.ts` ni
`trail-style.ts` (traînée `navigator.ink` de la pointe système, rôle `ink` seulement : autre chose, cadrage #14). Ne pas
faire de l'encre éphémère un élément du document marqué « temporaire » (`CommitStroke` puis suppression) : cela
toucherait `data-version` et l'historique (cadrage #17, #18). Ne pas tenir de `setTimeout` : tout part du `now` reçu.
Chemin de référence du contour à rayon : `apps/web/src/engine/tools/pen.ts:88-126` (contour monde du `StrokeBuilder`).

**Invariants à tenir.** (a) vide ⇒ `live()` rend la même référence gelée `NONE` et `active()` faux ; (b) une encre « au
trait suivant » non déclenchée ne tient pas la boucle (`active` faux) ; (c) le rayon de la traînée est fixe à l'écran
(`LASER_RADIUS_PX / zoom` en monde) ; (d) le halo est peint avant le cœur (ordre des vues).

**Tests à écrire d'abord** (`apps/web/src/engine/fading-ink.test.ts`, code complet) :
```ts
import { describe, expect, it } from "vitest";
import { FADE_MS, LASER_LIFE_MS, createFadingInk, rgbOf } from "./fading-ink";

const alpha = (color: string): number => Number(/rgba\(\d+, \d+, \d+, ([\d.]+)\)/.exec(color)?.[1] ?? "NaN");
const square = new Float32Array([0, 0, 10, 0, 10, 10, 0, 10]);
const spanX = (o: Float32Array): number => {
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < o.length; i += 2) if (!Number.isNaN(o[i]!)) { lo = Math.min(lo, o[i]!); hi = Math.max(hi, o[i]!); }
  return hi - lo;
};

describe("fading-ink (OH12, DA-3)", () => {
  it("vide : aucun travail (même tableau gelé, inactif)", () => {
    const f = createFadingInk();
    const a = f.live(0, 1);
    expect(a).toHaveLength(0);
    expect(f.live(16, 1)).toBe(a);
    expect(Object.isFrozen(a)).toBe(true);
    expect(f.active(0)).toBe(false);
  });
  it("laser : rouge sous le trait aussitôt, halo à 25 % peint avant le cœur", () => {
    const f = createFadingInk();
    f.trail(1, 0, 0, 0);
    f.trail(1, 20, 0, 16);
    const v = f.live(20, 1);
    expect(v).toHaveLength(2);
    expect(v[0]!.color).toBe("rgba(220, 38, 38, 0.25)");
    expect(v[1]!.color).toBe("rgba(220, 38, 38, 1)");
    expect(f.active(20)).toBe(true);
  });
  it("laser : plus rien 1 000 ms après le dernier point, une fois le doigt levé", () => {
    const f = createFadingInk();
    f.trail(1, 0, 0, 0);
    f.trail(1, 20, 0, 16);
    f.endTrail(1);
    expect(f.active(16 + LASER_LIFE_MS - 1)).toBe(true);
    expect(f.live(16 + LASER_LIFE_MS + 1, 1)).toHaveLength(0);
    expect(f.active(16 + LASER_LIFE_MS + 1)).toBe(false);
  });
  it("laser : rayon fixe à l'écran (zoom 2 : moitié moins large en monde)", () => {
    const f = createFadingInk();
    f.trail(1, 0, 0, 0);
    const w1 = spanX(f.live(0, 1)[1]!.outline);
    const w2 = spanX(f.live(0, 2)[1]!.outline);
    expect(w1).toBeCloseTo(8, 0);
    expect(w2).toBeCloseTo(w1 / 2, 1);
  });
  it("laser : un nouvel appui du même doigt ouvre une nouvelle traînée", () => {
    const f = createFadingInk();
    f.trail(1, 0, 0, 0);
    f.endTrail(1);
    f.trail(1, 50, 50, 100);
    expect(f.live(100, 1)).toHaveLength(4);
  });
  it("encre 3 s : opaque à 1 s, à moitié à 3,5 s, partie après 4 s", () => {
    const f = createFadingInk();
    f.keep(square, "#1e40af", "3", 0);
    expect(alpha(f.live(1000, 1)[0]!.color)).toBe(1);
    expect(alpha(f.live(3000 + FADE_MS / 2, 1)[0]!.color)).toBeCloseTo(0.5, 2);
    expect(f.live(3000 + FADE_MS + 1, 1)).toHaveLength(0);
    expect(f.active(3000 + FADE_MS + 1)).toBe(false);
  });
  it("encre au trait suivant : reste sans tenir la boucle, puis fondu de 1 s au geste suivant", () => {
    const f = createFadingInk();
    f.keep(square, "#000000", "next", 0);
    expect(f.live(60000, 1)).toHaveLength(1);
    expect(f.active(60000)).toBe(false);
    f.nextStroke(60000);
    expect(f.active(60000)).toBe(true);
    expect(alpha(f.live(60500, 1)[0]!.color)).toBeCloseTo(0.5, 2);
    expect(f.live(61001, 1)).toHaveLength(0);
  });
  it("nextStroke ne touche pas une encre à durée ; une encre posée après reste", () => {
    const f = createFadingInk();
    f.keep(square, "#000000", "10", 0);
    f.nextStroke(100);
    expect(alpha(f.live(5000, 1)[0]!.color)).toBe(1);
    f.keep(square, "#000000", "next", 200);
    expect(f.live(5000, 1)).toHaveLength(2);
  });
  it("clear : plus rien d'éphémère (page ou onglet changé)", () => {
    const f = createFadingInk();
    f.trail(1, 0, 0, 0);
    f.keep(square, "#000000", "next", 0);
    f.clear();
    expect(f.live(1, 1)).toHaveLength(0);
    expect(f.active(1)).toBe(false);
  });
  it("rgbOf : #rgb et #rrggbb, sinon null", () => {
    expect(rgbOf("#dc2626")).toEqual([220, 38, 38]);
    expect(rgbOf("#fff")).toEqual([255, 255, 255]);
    expect(rgbOf("red")).toBeNull();
  });
});
```
Dans `item-style.test.ts` (ajouter un `describe("inkFade (OH12)")`) :
```ts
import { DEFAULT_ITEM_STYLE, parseItemStyle } from "./item-style";
it("inkFade : défaut « off », champ absent toléré, valeur inconnue refusée", () => {
  expect(DEFAULT_ITEM_STYLE.inkFade).toBe("off");
  expect(parseItemStyle(JSON.stringify({ color: "#000000" }))?.inkFade).toBe("off");
  expect(parseItemStyle(JSON.stringify({ inkFade: "10" }))?.inkFade).toBe("10");
  expect(parseItemStyle(JSON.stringify({ inkFade: "next" }))?.inkFade).toBe("next");
  expect(parseItemStyle(JSON.stringify({ inkFade: "5" }))).toBeNull();
});
```

**Étapes.**
1. Écrire les deux fichiers de test ci-dessus. Lancer la preuve : échec attendu (`Cannot find module './fading-ink'`, `inkFade` indéfini).
2. `item-style.ts` : après l'import, ajouter `export type InkFade = "off" | "3" | "10" | "30" | "next";` ; dans
   `ItemStyle`, après `arrowBinding`, ajouter :
   ```ts
   /** OH12 (#5, #22) : stylo éphémère ; « off » : l'encre reste. Gardé sur l'appareil avec le style courant. */
   readonly inkFade: InkFade;
   ```
   dans `DEFAULT_ITEM_STYLE`, ajouter `inkFade: "off"` ; dans la table `ok`, ajouter
   `inkFade: (v) => v === "off" || v === "3" || v === "10" || v === "30" || v === "next",`.
3. Écrire `fading-ink.ts` :
```ts
// OH12 (DA-2, DA-3) : tout ce qui s'efface seul — traînée du pointeur laser, encre du stylo éphémère —, hors du
// document et de l'historique. Le contour à rayon par point et la durée de vie de 1 000 ms adaptent
// `@excalidraw/laser-pointer` 1.3.2 (src/index.ts) et `packages/excalidraw/animated-trail.ts` d'Excalidraw,
// Copyright (c) 2020 Excalidraw, licence MIT (THIRD_PARTY_NOTICES.md). Aucun minuteur : tout part du `now` reçu.
import type { InkFade } from "./item-style";
import type { LiveStrokeView } from "./render/renderer";

export type FadeDelay = Exclude<InkFade, "off">;
export const LASER_COLOR = "#dc2626";
export const LASER_LIFE_MS = 1000;
export const FADE_MS = 1000;
export const LASER_RADIUS_PX = 4;
export const LASER_HALO = 0.25;
const HALO_SCALE = 2.5;
const CAP_SIDES = 12;
const HOLD_MS: Readonly<Record<Exclude<FadeDelay, "next">, number>> = { "3": 3000, "10": 10000, "30": 30000 };

export interface FadingInk {
  /** Ajoute un point (monde) à la traînée ouverte du doigt `id` ; en ouvre une s'il n'y en a pas. */
  trail(id: number, x: number, y: number, now: number): void;
  /** Doigt levé : la traînée s'éteint d'elle-même. */
  endTrail(id: number): void;
  /** Encre éphémère finie (contour monde du stylo). */
  keep(outline: Float32Array, color: string, fade: FadeDelay, now: number): void;
  /** Début d'un geste sur la page : les encres « au trait suivant » commencent leur fondu. */
  nextStroke(now: number): void;
  /** Page ou onglet changé : plus rien. */
  clear(): void;
  live(now: number, zoom: number): readonly LiveStrokeView[];
  /** Vrai tant qu'une image de plus change ce qui est peint. */
  active(now: number): boolean;
}

interface Dot { readonly x: number; readonly y: number; readonly t: number }
interface Trail { readonly dots: Dot[]; ended: boolean }
interface Kept {
  readonly outline: Float32Array;
  readonly rgb: readonly [number, number, number] | null;
  readonly color: string;
  /** Début du fondu ; null : « au trait suivant » pas encore déclenché. */
  fadeFrom: number | null;
}

const NONE: readonly LiveStrokeView[] = Object.freeze([]);
const RED: readonly [number, number, number] = [220, 38, 38];

export function rgbOf(color: string): readonly [number, number, number] | null {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color);
  if (m === null) return null;
  const h = m[1]!.length === 3 ? [...m[1]!].map((c) => c + c).join("") : m[1]!;
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
export const rgba = ([r, g, b]: readonly [number, number, number], a: number): string =>
  `rgba(${r}, ${g}, ${b}, ${Math.round(Math.min(1, Math.max(0, a)) * 1000) / 1000})`;

/** Contour fermé d'une traînée : côté gauche aller, côté droit retour ; un point seul : un disque. */
function trailOutline(dots: readonly Dot[], radius: (i: number) => number): Float32Array {
  const n = dots.length;
  if (n === 1) {
    const r = radius(0);
    const out = new Float32Array(CAP_SIDES * 2);
    for (let k = 0; k < CAP_SIDES; k++) {
      const a = (2 * Math.PI * k) / CAP_SIDES;
      out[2 * k] = dots[0]!.x + r * Math.cos(a);
      out[2 * k + 1] = dots[0]!.y + r * Math.sin(a);
    }
    return out;
  }
  const out = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const a = dots[Math.max(0, i - 1)]!;
    const b = dots[Math.min(n - 1, i + 1)]!;
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const nx = -(b.y - a.y) / len;
    const ny = (b.x - a.x) / len;
    const r = radius(i);
    const p = dots[i]!;
    out[2 * i] = p.x + nx * r;
    out[2 * i + 1] = p.y + ny * r;
    const j = 2 * (2 * n - 1 - i);
    out[j] = p.x - nx * r;
    out[j + 1] = p.y - ny * r;
  }
  return out;
}

export function createFadingInk(): FadingInk {
  const open = new Map<number, Trail>();
  let trails: Trail[] = [];
  let kept: Kept[] = [];
  const empty = (): boolean => trails.length === 0 && kept.length === 0;

  function prune(now: number): void {
    for (const tr of trails) {
      let k = 0;
      while (k < tr.dots.length && now - tr.dots[k]!.t >= LASER_LIFE_MS) k++;
      if (k > 0) tr.dots.splice(0, k);
    }
    trails = trails.filter((tr) => !tr.ended || tr.dots.length > 0);
    kept = kept.filter((k) => k.fadeFrom === null || now < k.fadeFrom + FADE_MS);
  }

  return {
    trail(id, x, y, now) {
      let tr = open.get(id);
      if (tr === undefined) {
        tr = { dots: [], ended: false };
        open.set(id, tr);
        trails.push(tr);
      }
      tr.dots.push({ x, y, t: now });
    },
    endTrail(id) {
      const tr = open.get(id);
      if (tr === undefined) return;
      tr.ended = true;
      open.delete(id);
    },
    keep(outline, color, fade, now) {
      kept.push({ outline, rgb: rgbOf(color), color, fadeFrom: fade === "next" ? null : now + HOLD_MS[fade] });
    },
    nextStroke(now) {
      for (const k of kept) if (k.fadeFrom === null) k.fadeFrom = now;
    },
    clear() {
      open.clear();
      trails = [];
      kept = [];
    },
    live(now, zoom) {
      if (empty()) return NONE;
      prune(now);
      const out: LiveStrokeView[] = [];
      const r = LASER_RADIUS_PX / (zoom > 0 ? zoom : 1);
      for (const tr of trails) {
        if (tr.dots.length === 0) continue;
        const life = (i: number): number => Math.max(0, 1 - (now - tr.dots[i]!.t) / LASER_LIFE_MS);
        out.push({ outline: trailOutline(tr.dots, (i) => r * HALO_SCALE * life(i)), color: rgba(RED, LASER_HALO) });
        out.push({ outline: trailOutline(tr.dots, (i) => r * life(i)), color: rgba(RED, 1) });
      }
      for (const k of kept) {
        const a = k.fadeFrom === null || now <= k.fadeFrom ? 1 : 1 - (now - k.fadeFrom) / FADE_MS;
        out.push({ outline: k.outline, color: k.rgb === null ? k.color : rgba(k.rgb, a) });
      }
      return out.length === 0 ? NONE : out;
    },
    active(now) {
      if (empty()) return false;
      prune(now);
      return trails.length > 0 || kept.some((k) => k.fadeFrom !== null);
    },
  };
}
```
   Note : le test « rayon fixe » attend une largeur ≈ 8 (disque de rayon 4 à zoom 1) : un point seul passe par le disque.
4. `THIRD_PARTY_NOTICES.md` : après la dernière section « Code adapté d'Excalidraw » (`:301-340`), ajouter une section
   « Code adapté d'Excalidraw (OH12, pointeur laser) » sur le modèle des précédentes : fichiers sources
   (`@excalidraw/laser-pointer` 1.3.2 `src/index.ts`, `packages/excalidraw/animated-trail.ts`), fichier adapté
   `apps/web/src/engine/fading-ink.ts`, texte MIT complet « Copyright (c) 2020 Excalidraw » (le recopier de la section
   précédente, à l'identique). Dans la liste des icônes Lucide de ce fichier (`:301-346`), ajouter `toolbox`,
   `wand-sparkles`, `presentation` (commit `7981a0798a`).
5. Preuve :
   `cd <worktree> && pnpm --filter @roomboard/web exec vitest run src/engine/fading-ink.test.ts src/engine/item-style.test.ts 2>&1 | tail -15`
   Attendu : `Test Files  2 passed`, ≥ 11 tests passés, 0 `FAIL`, nom `vide : aucun travail` présent si on ajoute
   `--reporter=verbose`.
6. Garder verts : `pnpm --filter @roomboard/web exec vitest run src/engine src/device-settings.test.ts 2>&1 | tail -15`
   (0 `FAIL`). Si un test compare le style par défaut à une liste exacte de clés, ajouter `inkFade` à la donnée attendue
   seulement (G5) et le dire au rapport.
7. Commit : `git add apps/web/src/engine/fading-ink.ts apps/web/src/engine/fading-ink.test.ts apps/web/src/engine/item-style.ts apps/web/src/engine/item-style.test.ts THIRD_PARTY_NOTICES.md` puis
   `git commit --author="jejeasterix <jejeasterix@users.noreply.github.com>" -m "feat(engine): shared fading ink module and inkFade style field" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`.

**Interdits.** Toucher `renderer.ts`, `canvas2d.ts`, `webgl2.ts`, `ink-trail.ts`, `engine.ts`, `crates/` ; ajouter un
paquet npm ; `setTimeout`/`setInterval` dans le module.

**Terminé quand** la preuve affiche 0 échec, la suite `src/engine` reste verte, `THIRD_PARTY_NOTICES.md` porte la section
et les 3 icônes, et le rapport donne les lignes `Réutilisation :` (renderer, item-style, nouveau module).

---

### Tâche T2 — Plein écran et contrôleur de présentation
<a id="tache-t2"></a>

**Objectif.** Le port `FullscreenPort` (navigateur et coque) et le contrôleur `createPresenter`, testables sans DOM réel.

**Fichiers.** Créer `apps/web/src/platform/fullscreen.ts`, `apps/web/src/platform/fullscreen.test.ts`,
`apps/web/src/app/present.ts`, `apps/web/src/app/present.test.ts`. Modifier `apps/web/src/platform/host-tauri.ts`
(`:53-56`, `:308-347`), `apps/desktop/src-tauri/capabilities/default.json`, et `apps/web/src/platform/host-tauri.test.ts`
seulement si ses fausses fenêtres doivent gagner les trois méthodes pour le typage.

**Interfaces.**
```ts
// platform/host-tauri.ts — TauriWindow étendu
export interface TauriWindow {
  onCloseRequested(h: (e: CloseEventLike) => Promise<void>): Promise<() => void>;
  setTitle(title: string): Promise<void>;
  /** OH12 (DA-4) : plein écran de la fenêtre (permission core:window:allow-set-fullscreen). */
  setFullscreen(on: boolean): Promise<void>;
  isFullscreen(): Promise<boolean>;
  onResized(cb: () => void): Promise<() => void>;
}
// platform/fullscreen.ts
export interface FullscreenPort {
  /** Vrai si le plein écran est pris ; faux (refus, iPhone) : la présentation continue sans lui. */
  enter(): Promise<boolean>;
  exit(): Promise<void>;
  /** Le plein écran a été quitté hors de nous (Échap du navigateur, fenêtre rendue) ; rend le désabonnement. */
  onLeave(cb: () => void): () => void;
}
export function webFullscreen(doc: Document): FullscreenPort;
export function tauriFullscreen(win: Pick<TauriWindow, "setFullscreen" | "isFullscreen" | "onResized">): FullscreenPort;
// app/present.ts
import type { Engine } from "../engine/engine";
import type { KeyLike } from "../engine/input/keys";
export type PresentEngine = Pick<Engine, "tool" | "setTool" | "nextPage" | "prevPage" | "fitPage" | "itemStyle" | "adoptItemStyle">;
export interface PresenterDeps { readonly screen: FullscreenPort; readonly engine: () => PresentEngine; readonly f5: boolean }
export interface Presenter {
  active(): boolean;
  enter(): void;
  exit(): void;
  /** Écouteur `keydown` en capture : vrai (et `preventDefault`) si la touche est prise. */
  key(e: KeyboardEvent): boolean;
  swipe(dir: "next" | "prev"): void;
  onChange(cb: (on: boolean) => void): () => void;
}
export type PresentKey = "enter" | "next" | "prev" | "exit";
export function presentKey(e: KeyLike, on: boolean, f5: boolean): PresentKey | null;
export const SWIPE: { readonly minDx: 80; readonly ratio: 2; readonly maxMs: 700 };
export function swipeDir(dx: number, dy: number, ms: number): "next" | "prev" | null;
export function createPresenter(deps: PresenterDeps): Presenter;
```
- Réutilise : `apps/web/src/platform/host-tauri.ts:53`, `:308` — `TauriWindow` + `setFullscreen(on: boolean): Promise<void>`, `isFullscreen(): Promise<boolean>`, `onResized(cb): Promise<() => void>` ; `loadTauriPorts` les branche sur `getCurrentWindow()` (à étendre).
- Réutilise : (nouveau module, aucun existant) plein écran du navigateur — `platform/fullscreen.ts`, DA-4.
- Réutilise : (nouveau module) présentation — `app/present.ts`, DA-6.
- Réutilise : `apps/web/src/engine/engine.ts:268`, `:365`, `:270` — `nextPage()`, `prevPage()`, `fitPage()` (jamais `nextOrAdd`).
- Réutilise : `apps/web/src/engine/input/keys.ts:27` — `inEditable(target)` (touches ignorées dans un champ).
- Réutilise : `apps/web/src/engine/engine.ts:303`, `:305` — `itemStyle()`, `adoptItemStyle(s)` (rendre `inkFade` à la sortie).

**Contraintes (recopiées).** G1 clavier : F5 seulement si `f5` (coque), Ctrl/⌘+Maj+Entrée partout · G4 aucun Rust
(seule la capacité JSON change) · G5 · G9 · G10 · G11 · G12.

**Tests à écrire d'abord.** `apps/web/src/app/present.test.ts` (code complet) :
```ts
import { describe, expect, it, vi } from "vitest";
import type { FullscreenPort } from "../platform/fullscreen";
import { DEFAULT_ITEM_STYLE, type ItemStyle } from "../engine/item-style";
import { createPresenter, presentKey, swipeDir, type PresentEngine } from "./present";

function fakeEngine(tool = "pen", inkFade: ItemStyle["inkFade"] = "off") {
  let t = tool;
  let style: ItemStyle = { ...DEFAULT_ITEM_STYLE, inkFade };
  let page = 0;
  const eng = {
    tool: () => t,
    setTool: vi.fn((x: string) => { t = x; }),
    nextPage: vi.fn(() => (page < 2 ? (page++, true) : false)),
    prevPage: vi.fn(() => (page > 0 ? (page--, true) : false)),
    fitPage: vi.fn(),
    itemStyle: () => style,
    adoptItemStyle: vi.fn((s: ItemStyle) => { style = s; }),
  };
  return { eng: eng as unknown as PresentEngine & typeof eng, page: () => page, style: () => style };
}
function fakeScreen(ok = true) {
  let leave: (() => void) | null = null;
  const screen: FullscreenPort = {
    enter: vi.fn(async () => ok),
    exit: vi.fn(async () => {}),
    onLeave: (cb) => { leave = cb; return () => { leave = null; }; },
  };
  return { screen, leave: () => leave?.() };
}
const key = (k: string, mods: Partial<KeyboardEvent> = {}) =>
  ({ key: k, code: "", ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, isComposing: false, repeat: false, target: null, preventDefault: vi.fn(), ...mods }) as unknown as KeyboardEvent;

describe("présentation (OH12, DA-6)", () => {
  it("entrer : outil Main, page ajustée, signalé", () => {
    const { eng } = fakeEngine("pen");
    const p = createPresenter({ screen: fakeScreen().screen, engine: () => eng, f5: false });
    const seen: boolean[] = [];
    p.onChange((on) => seen.push(on));
    p.enter();
    expect(p.active()).toBe(true);
    expect(eng.setTool).toHaveBeenLastCalledWith("hand");
    expect(eng.fitPage).toHaveBeenCalled();
    expect(seen).toEqual([true]);
  });
  it("plein écran refusé : la présentation reste active", async () => {
    const { eng } = fakeEngine();
    const p = createPresenter({ screen: fakeScreen(false).screen, engine: () => eng, f5: false });
    p.enter();
    await Promise.resolve();
    expect(p.active()).toBe(true);
  });
  it("→ ↓ Espace Pg suiv : page suivante, jamais de page ajoutée", () => {
    const { eng, page } = fakeEngine();
    const p = createPresenter({ screen: fakeScreen().screen, engine: () => eng, f5: false });
    p.enter();
    for (const k of ["ArrowRight", "ArrowDown", " ", "PageDown"]) {
      const e = key(k);
      expect(p.key(e)).toBe(true);
      expect(e.preventDefault).toHaveBeenCalled();
    }
    expect(page()).toBe(2);
    expect(eng.nextPage).toHaveBeenCalledTimes(4);
    expect("nextOrAdd" in eng).toBe(false);
  });
  it("← ↑ Pg préc : page précédente ; page ajustée à chaque page", () => {
    const { eng, page } = fakeEngine();
    const p = createPresenter({ screen: fakeScreen().screen, engine: () => eng, f5: false });
    p.enter();
    p.key(key("ArrowRight"));
    const fits = eng.fitPage.mock.calls.length;
    for (const k of ["ArrowLeft", "ArrowUp", "PageUp"]) p.key(key(k));
    expect(page()).toBe(0);
    expect(eng.fitPage.mock.calls.length).toBeGreaterThan(fits);
  });
  it("Échap : sortie, outil et encre d'avant rendus", () => {
    const { eng, style } = fakeEngine("pen", "3");
    const p = createPresenter({ screen: fakeScreen().screen, engine: () => eng, f5: false });
    p.enter();
    eng.adoptItemStyle({ ...style(), inkFade: "next" });
    expect(p.key(key("Escape"))).toBe(true);
    expect(p.active()).toBe(false);
    expect(eng.setTool).toHaveBeenLastCalledWith("pen");
    expect(style().inkFade).toBe("3");
  });
  it("sortie du plein écran par le navigateur : la présentation se quitte", () => {
    const { eng } = fakeEngine();
    const s = fakeScreen();
    const p = createPresenter({ screen: s.screen, engine: () => eng, f5: false });
    p.enter();
    s.leave();
    expect(p.active()).toBe(false);
  });
  it("K, P et Ctrl+Z restent au moteur", () => {
    const { eng } = fakeEngine();
    const p = createPresenter({ screen: fakeScreen().screen, engine: () => eng, f5: false });
    p.enter();
    expect(p.key(key("k"))).toBe(false);
    expect(p.key(key("p"))).toBe(false);
    expect(p.key(key("z", { ctrlKey: true }))).toBe(false);
  });
  it("F5 : présentation dans l'application seulement", () => {
    const { eng } = fakeEngine();
    const web = createPresenter({ screen: fakeScreen().screen, engine: () => eng, f5: false });
    expect(web.key(key("F5"))).toBe(false);
    expect(web.active()).toBe(false);
    const app = createPresenter({ screen: fakeScreen().screen, engine: () => eng, f5: true });
    expect(app.key(key("F5"))).toBe(true);
    expect(app.active()).toBe(true);
  });
  it("hors présentation, les flèches ne sont pas prises", () => {
    const { eng } = fakeEngine();
    const p = createPresenter({ screen: fakeScreen().screen, engine: () => eng, f5: true });
    expect(p.key(key("ArrowRight"))).toBe(false);
    expect(eng.nextPage).not.toHaveBeenCalled();
  });
  it("presentKey : dans un champ, rien", () => {
    expect(presentKey({ key: "ArrowRight", code: "", ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, isComposing: false, target: { tagName: "INPUT", type: "text" } } as never, true, true)).toBeNull();
  });
  it("balayage : 80 px, rapport 2, 700 ms", () => {
    expect(swipeDir(-100, 10, 300)).toBe("next");
    expect(swipeDir(100, 10, 300)).toBe("prev");
    expect(swipeDir(-60, 0, 100)).toBeNull();
    expect(swipeDir(-100, 60, 300)).toBeNull();
    expect(swipeDir(-100, 0, 800)).toBeNull();
  });
  it("swipe : jamais de page ajoutée sur la dernière", () => {
    const { eng, page } = fakeEngine();
    const p = createPresenter({ screen: fakeScreen().screen, engine: () => eng, f5: false });
    p.enter();
    p.swipe("next"); p.swipe("next"); p.swipe("next");
    expect(page()).toBe(2);
  });
});
```
Note : `presentKey` lit Ctrl/⌘+Maj+Entrée comme `"enter"` seulement si `on` est faux ; mais l'entrée par
Ctrl+Maj+Entrée passe par `appShortcut` → `runAction("present")` (T3, T7) ; `presentKey` ne rend `"enter"` que pour F5.

`apps/web/src/platform/fullscreen.test.ts` (code complet) :
```ts
import { describe, expect, it, vi } from "vitest";
import { tauriFullscreen, webFullscreen } from "./fullscreen";

function fakeDoc(enabled = true, refuse = false) {
  const listeners = new Set<() => void>();
  const doc = {
    fullscreenEnabled: enabled,
    fullscreenElement: null as unknown,
    documentElement: {
      requestFullscreen: vi.fn(async () => {
        if (refuse) throw new Error("refus");
        doc.fullscreenElement = doc.documentElement;
        listeners.forEach((l) => l());
      }),
    },
    exitFullscreen: vi.fn(async () => { doc.fullscreenElement = null; listeners.forEach((l) => l()); }),
    addEventListener: (_: string, l: () => void) => listeners.add(l),
    removeEventListener: (_: string, l: () => void) => listeners.delete(l),
  };
  return doc;
}

describe("plein écran (OH12, DA-4)", () => {
  it("navigateur : pris", async () => {
    const d = fakeDoc();
    expect(await webFullscreen(d as unknown as Document).enter()).toBe(true);
  });
  it("navigateur : refusé ou absent → faux, sans lever", async () => {
    expect(await webFullscreen(fakeDoc(true, true) as unknown as Document).enter()).toBe(false);
    expect(await webFullscreen(fakeDoc(false) as unknown as Document).enter()).toBe(false);
  });
  it("navigateur : Échap du navigateur → onLeave ; notre propre sortie ne le rappelle pas", async () => {
    const d = fakeDoc();
    const port = webFullscreen(d as unknown as Document);
    const cb = vi.fn();
    port.onLeave(cb);
    await port.enter();
    d.fullscreenElement = null;
    await d.exitFullscreen.getMockImplementation()!();
    expect(cb).toHaveBeenCalledTimes(1);
    await port.enter();
    await port.exit();
    expect(cb).toHaveBeenCalledTimes(1);
  });
  it("coque : setFullscreen(true), puis sortie de la fenêtre → onLeave", async () => {
    let resized: (() => void) | null = null;
    let full = false;
    const win = {
      setFullscreen: vi.fn(async (on: boolean) => { full = on; }),
      isFullscreen: vi.fn(async () => full),
      onResized: vi.fn(async (cb: () => void) => { resized = cb; return () => {}; }),
    };
    const port = tauriFullscreen(win);
    const cb = vi.fn();
    port.onLeave(cb);
    expect(await port.enter()).toBe(true);
    expect(win.setFullscreen).toHaveBeenCalledWith(true);
    full = false;
    resized!();
    await new Promise((r) => setTimeout(r, 0));
    expect(cb).toHaveBeenCalledTimes(1);
  });
  it("coque : setFullscreen refusé → faux", async () => {
    const win = { setFullscreen: vi.fn(async () => { throw new Error("permission"); }), isFullscreen: async () => false, onResized: async () => () => {} };
    expect(await tauriFullscreen(win).enter()).toBe(false);
  });
});
```

**Étapes.**
1. Écrire les deux fichiers de test ; preuve : échec attendu (modules absents).
2. `host-tauri.ts` : étendre `TauriWindow` (bloc Interfaces) ; dans `loadTauriPorts` (`:308-347`), là où
   `const current = w.getCurrentWindow();` construit `win`, ajouter :
   ```ts
   setFullscreen: (on) => current.setFullscreen(on),
   isFullscreen: () => current.isFullscreen(),
   onResized: (cb) => current.onResized(() => cb()),
   ```
3. `capabilities/default.json` : ajouter `"core:window:allow-set-fullscreen"` après `"core:window:allow-set-title"` ; au
   champ `description`, ajouter la phrase « Présenter (OH12) : plein écran de la fenêtre principale
   (core:window:allow-set-fullscreen). »
4. Écrire `fullscreen.ts` :
```ts
// OH12 (DA-4) : plein écran du mode Présenter. Navigateur : API Fullscreen sur documentElement ; coque : fenêtre Tauri.
// Un refus rend faux : la présentation continue sans plein écran (iPhone, navigateur qui refuse).
import type { TauriWindow } from "./host-tauri";

export interface FullscreenPort {
  enter(): Promise<boolean>;
  exit(): Promise<void>;
  onLeave(cb: () => void): () => void;
}

export function webFullscreen(doc: Document): FullscreenPort {
  let ours = false;
  const leaves = new Set<() => void>();
  const onChange = (): void => {
    if (doc.fullscreenElement !== null || !ours) return;
    ours = false;
    for (const cb of [...leaves]) cb();
  };
  doc.addEventListener("fullscreenchange", onChange);
  return {
    async enter() {
      const el = doc.documentElement as HTMLElement & { requestFullscreen?: () => Promise<void> };
      if (doc.fullscreenEnabled !== true || typeof el.requestFullscreen !== "function") return false;
      try {
        await el.requestFullscreen();
        ours = true;
        return true;
      } catch {
        return false;
      }
    },
    async exit() {
      const was = ours;
      ours = false;
      if (was && doc.fullscreenElement !== null) await doc.exitFullscreen().catch(() => undefined);
    },
    onLeave(cb) {
      leaves.add(cb);
      return () => leaves.delete(cb);
    },
  };
}

export function tauriFullscreen(win: Pick<TauriWindow, "setFullscreen" | "isFullscreen" | "onResized">): FullscreenPort {
  let ours = false;
  const leaves = new Set<() => void>();
  void win
    .onResized(() => {
      if (!ours) return;
      void win.isFullscreen().then((full) => {
        if (full || !ours) return;
        ours = false;
        for (const cb of [...leaves]) cb();
      });
    })
    .catch(() => undefined);
  return {
    async enter() {
      try {
        await win.setFullscreen(true);
        ours = true;
        return true;
      } catch {
        return false;
      }
    },
    async exit() {
      if (!ours) return;
      ours = false;
      await win.setFullscreen(false).catch(() => undefined);
    },
    onLeave(cb) {
      leaves.add(cb);
      return () => leaves.delete(cb);
    },
  };
}
```
   Le test « Échap du navigateur » simule une sortie qui ne passe pas par `exit()` : `ours` reste vrai, `onChange`
   rappelle. Si l'ordre des appels du faux document l'empêche, corriger le faux, pas la règle.
5. Écrire `present.ts` :
```ts
// OH12 (DA-6, cadrage #25 à #34) : contrôleur du mode Présenter, sans DOM. App décide ce qui est montré.
import type { Engine } from "../engine/engine";
import type { ItemStyle } from "../engine/item-style";
import { inEditable, type KeyLike } from "../engine/input/keys";
import type { FullscreenPort } from "../platform/fullscreen";

export type PresentEngine = Pick<Engine, "tool" | "setTool" | "nextPage" | "prevPage" | "fitPage" | "itemStyle" | "adoptItemStyle">;
export interface PresenterDeps { readonly screen: FullscreenPort; readonly engine: () => PresentEngine; readonly f5: boolean }
export interface Presenter {
  active(): boolean;
  enter(): void;
  exit(): void;
  key(e: KeyboardEvent): boolean;
  swipe(dir: "next" | "prev"): void;
  onChange(cb: (on: boolean) => void): () => void;
}
export type PresentKey = "enter" | "next" | "prev" | "exit";
export const SWIPE = { minDx: 80, ratio: 2, maxMs: 700 } as const;

const NEXT = new Set(["ArrowRight", "ArrowDown", " ", "Spacebar", "PageDown"]);
const PREV = new Set(["ArrowLeft", "ArrowUp", "PageUp"]);

export function presentKey(e: KeyLike, on: boolean, f5: boolean): PresentKey | null {
  if (e.isComposing || inEditable(e.target)) return null;
  if (!on) return f5 && e.key === "F5" && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey ? "enter" : null;
  if (e.ctrlKey || e.metaKey || e.altKey) return null;
  if (e.key === "Escape") return "exit";
  if (NEXT.has(e.key)) return "next";
  if (PREV.has(e.key)) return "prev";
  return null;
}

export function swipeDir(dx: number, dy: number, ms: number): "next" | "prev" | null {
  if (ms > SWIPE.maxMs || Math.abs(dx) < SWIPE.minDx || Math.abs(dx) < SWIPE.ratio * Math.abs(dy)) return null;
  return dx < 0 ? "next" : "prev";
}

export function createPresenter(deps: PresenterDeps): Presenter {
  let on = false;
  let before: { tool: string; inkFade: ItemStyle["inkFade"] } | null = null;
  const subs = new Set<(on: boolean) => void>();
  const tell = (): void => { for (const cb of [...subs]) cb(on); };
  const go = (dir: "next" | "prev"): void => {
    const e = deps.engine();
    if (dir === "next" ? e.nextPage() : e.prevPage()) e.fitPage();
  };
  deps.screen.onLeave(() => { if (on) p.exit(); });
  const p: Presenter = {
    active: () => on,
    enter() {
      if (on) return;
      const e = deps.engine();
      before = { tool: e.tool(), inkFade: e.itemStyle().inkFade };
      on = true;
      e.setTool("hand");
      e.fitPage();
      tell();
      void deps.screen.enter().then(() => { if (on) deps.engine().fitPage(); });
    },
    exit() {
      if (!on) return;
      on = false;
      const e = deps.engine();
      if (before !== null) {
        e.setTool(before.tool as Parameters<PresentEngine["setTool"]>[0]);
        e.adoptItemStyle({ ...e.itemStyle(), inkFade: before.inkFade });
      }
      before = null;
      void deps.screen.exit();
      e.fitPage();
      tell();
    },
    key(ev) {
      const k = presentKey(ev, on, deps.f5);
      if (k === null) return false;
      ev.preventDefault();
      if (ev.repeat === true && k === "enter") return true;
      if (k === "enter") p.enter();
      else if (k === "exit") p.exit();
      else go(k);
      return true;
    },
    swipe: (dir) => { if (on) go(dir); },
    onChange(cb) {
      subs.add(cb);
      return () => subs.delete(cb);
    },
  };
  return p;
}
```
   F5 pendant la présentation n'a pas d'effet (`presentKey` rend null). Si `KeyLike` n'a pas `isComposing`/`target` sous ces noms, lire sa définition en
   tête de `keys.ts` et adapter les champs, pas la règle.
6. Preuve :
   `cd <worktree> && pnpm --filter @roomboard/web exec vitest run src/platform/fullscreen.test.ts src/app/present.test.ts src/platform/host-tauri.test.ts 2>&1 | tail -15`
   Attendu : 3 fichiers passés, ≥ 17 tests, 0 `FAIL` ; avec `--reporter=verbose`, nom `jamais de page ajoutée` présent.
7. Garder verts (lus, non modifiés) : `cargo test -p roomboard-shell 2>&1 | tail -5` (`lib.rs:402`, `coque_c16.rs:53` ne
   filtrent que `fs:` et `opener:`) et `node scripts/controle-hors-ligne.mjs 2>&1 | tail -5`. Code de sortie 0.
8. Typage : `cd <worktree>/apps/web && pnpm exec tsc --noEmit 2>&1 | grep -c "error TS"` → `0` (sinon compléter les fausses
   fenêtres de `host-tauri.test.ts` par les trois méthodes, et seulement elles).
9. Commit : `git add` des fichiers de la tâche un par un, message
   `feat(present): fullscreen port and presentation controller` + ligne `Co-Authored-By`, auteur `jejeasterix`.

**Interdits.** Toucher `main.rs`, `tauri.conf.json`, `App.tsx`, `engine.ts` ; appeler `nextOrAdd` ; écouter le clavier
dans `present.ts` (App branche `key` en T7).

**Terminé quand** la preuve affiche 0 échec, `tsc` 0 erreur, les deux contrôles de la coque restent verts, et le rapport
donne les lignes `Réutilisation :` (host-tauri, engine pages, keys `inEditable`, engine style, nouveaux modules).

---

### Tâche T3 — Saisie : outil laser, touches et Aide
<a id="tache-t3"></a>

**Objectif.** `laser` devient un outil connu du moteur (case inerte tant que T5 n'a pas branché la fabrique), K le
choisit, Ctrl/⌘+Maj+O et Ctrl/⌘+Maj+Entrée sont des raccourcis de l'application, l'Aide liste les nouvelles lignes.

**Fichiers.** Modifier `apps/web/src/engine/input/gesture.ts` (`:6`), `apps/web/src/engine/input/keys.ts` (`:205-217`,
`:268-281`), `apps/web/src/engine/input/keys.test.ts`, `apps/web/src/ui/shortcuts.ts` (`:9-90`),
`apps/web/src/ui/shortcuts.test.ts` (`:119-130`, donnée seulement), `apps/web/src/engine/engine.ts` (`:102-119`, `:931-945`).

**Interfaces.**
```ts
// gesture.ts
export type DrawTool = "pen" | "eraser" | "select" | ShapeKind | "text" | "table" | "fill" | "laser";
// keys.ts
export type AppShortcut = "backgrounds" | "palm-eraser" | "class-tools" | "present";
export type ToolKeyChoice = "select" | "rect" | "diamond" | "ellipse" | "arrow" | "line" | "pen" | "text" | "eraser" | "hand" | "laser";
// TOOL_KEYS reçoit k: "laser" (aucun chiffre : le 9 est pris par la PR 94)
// engine.ts — ToolFactories reçoit :
/** OH12 : pointeur laser ; absent (annotation du bureau, tests) : outil inerte. */
laser?(ctx: ToolContext): GestureTool;
// et la table des outils : laser: deps.tools.laser?.(ctx) ?? inertTool(),
```
- Réutilise : `apps/web/src/engine/input/keys.ts:211`, `:273`, `:27` — `TOOL_KEYS.k = "laser"` ; `appShortcut` rend `"class-tools"` (Ctrl/⌘+Maj+O) et `"present"` (Ctrl/⌘+Maj+Entrée) ; `inEditable(target)` (à étendre).
- Réutilise : `apps/web/src/ui/shortcuts.ts:9`, `:118` — `SHORTCUTS` (+ lignes #35) ; `buttonShortcut(action)` lit les nouvelles lignes sans changement (à étendre).
- Réutilise : `apps/web/src/engine/engine.ts:102` — `ToolFactories` (fabrique facultative, comme `fill?`).

**Contraintes (recopiées).** G1 clavier, chaque geste écrit dans l'Aide · G2 vocabulaire exact · G5 seules les données
`EXPECT` et la liste des doublons changent dans `shortcuts.test.ts` (exemption `escape ↔ present-exit`, seule ajoutée) ·
G9 · G11 · G12.

**Tests à écrire d'abord.**
`keys.test.ts` (ajouter, code complet ; reprendre la fabrique de `KeyLike` du fichier si elle existe, sinon celle-ci) :
```ts
const kl = (key: string, m: { ctrl?: boolean; meta?: boolean; shift?: boolean; alt?: boolean } = {}) => ({
  key, code: "", ctrlKey: m.ctrl ?? false, metaKey: m.meta ?? false, shiftKey: m.shift ?? false, altKey: m.alt ?? false, isComposing: false, target: null,
});
describe("OH12 : touches des outils de classe", () => {
  it("K choisit le pointeur laser", () => {
    expect(toolKey(kl("k"))).toBe("laser");
    expect(toolKey(kl("K"))).toBe("laser");
    expect(toolKey(kl("k", { ctrl: true }))).toBeNull();
  });
  it("Ctrl+Maj+O et Cmd+Maj+O : Outils de classe", () => {
    expect(appShortcut(kl("O", { ctrl: true, shift: true }))).toBe("class-tools");
    expect(appShortcut(kl("o", { meta: true, shift: true }))).toBe("class-tools");
    expect(appShortcut(kl("o", { ctrl: true }))).toBeNull();
  });
  it("Ctrl+Maj+Entrée et Cmd+Maj+Entrée : Présenter", () => {
    expect(appShortcut(kl("Enter", { ctrl: true, shift: true }))).toBe("present");
    expect(appShortcut(kl("Enter", { meta: true, shift: true }))).toBe("present");
    expect(appShortcut(kl("Enter", { ctrl: true }))).toBeNull();
  });
  it("jamais dans un champ", () => {
    expect(appShortcut({ ...kl("o", { ctrl: true, shift: true }), target: { tagName: "INPUT", type: "text" } } as never)).toBeNull();
  });
});
```
`shortcuts.test.ts` : (a) ajouter à `EXPECT` les huit ids ci-dessous avec leurs touches ; (b) le test « aucune touche ne
sert deux actions » attend désormais
`["back ↔ table-row-down", "escape ↔ present-exit", "front ↔ table-row-up"]`, avec, au-dessus, le commentaire
« OH12 (#35) : Échap désélectionne hors présentation et quitte la présentation ; seul autre couple admis. » ; (c) ajouter :
```ts
it("OH12 : l'Aide dit Outils de classe, Pointeur laser, Présenter et Stylo éphémère", () => {
  const by = (id: string) => SHORTCUTS.find((s) => s.id === id);
  expect(by("class-tools")).toMatchObject({ group: "Outils", label: "Outils de classe", keys: "Ctrl+Maj+O" });
  expect(by("tool-laser")).toMatchObject({ group: "Outils", label: "Pointeur laser", keys: "K" });
  expect(by("ephemeral-pen")?.keys).toBe("P, puis Tab vers le panneau");
  expect(by("present")?.keys).toBe("Ctrl+Maj+Entrée, F5 dans l'application");
  expect(SHORTCUTS.filter((s) => s.group === "Présenter").map((s) => s.id)).toEqual(["present", "present-next", "present-prev", "present-bar", "present-exit"]);
  expect(shortcutText("class-tools", true)).toBe("⌘⇧O");
});
```

**Étapes.**
1. Écrire les tests ; preuve : échec attendu (`laser` absent, `class-tools` null, ids absents).
2. `gesture.ts:6` : ajouter `| "laser"` à `DrawTool`.
3. `keys.ts` : `ToolKeyChoice` + `"laser"` ; `TOOL_KEYS` : ajouter `k: "laser",` après `h: "hand",` et compléter le
   commentaire : « OH12 : K, le pointeur laser (Excalidraw : K), sans chiffre. » ; `AppShortcut` + `"class-tools" | "present"` ;
   dans `appShortcut`, remplacer la dernière ligne par :
   ```ts
   if (key === "f") return "backgrounds";
   if (key === "h") return "palm-eraser";
   // OH12 (#10, #27) : Ctrl/⌘+Maj+O ouvre la boîte « Outils de classe » ; Ctrl/⌘+Maj+Entrée lance la présentation.
   if (key === "o") return "class-tools";
   if (key === "enter") return "present";
   return null;
   ```
   et compléter le commentaire de tête de la fonction.
4. `shortcuts.ts` : dans `SHORTCUTS`, après `s("tool-hand", …)`, ajouter :
   ```ts
   // OH12 (#35) : outils de classe, pointeur laser, stylo éphémère ; groupe « Présenter » (touches de present.ts).
   s("class-tools", "Outils", "Outils de classe", "Ctrl+Maj+O"),
   s("tool-laser", "Outils", "Pointeur laser", "K"),
   s("ephemeral-pen", "Outils", "Stylo éphémère", "P, puis Tab vers le panneau"),
   s("present", "Présenter", "Présenter", "Ctrl+Maj+Entrée, F5 dans l'application"),
   s("present-next", "Présenter", "Page suivante", "→, ↓, Espace, Pg suiv"),
   s("present-prev", "Présenter", "Page précédente", "←, ↑, Pg préc"),
   s("present-bar", "Présenter", "Petite barre", "Tab"),
   s("present-exit", "Présenter", "Quitter la présentation", "Échap"),
   ```
5. `engine.ts` : ajouter `laser?` à `ToolFactories` (bloc Interfaces) et, dans `const tools: Record<DrawTool, GestureTool>`
   (`:931`), après `fill: …`, la ligne `laser: deps.tools.laser?.(ctx) ?? inertTool(),`. Rien d'autre dans ce fichier.
6. Preuve :
   `cd <worktree> && pnpm --filter @roomboard/web exec vitest run src/engine/input/keys.test.ts src/ui/shortcuts.test.ts src/engine/engine.test.ts src/ui/HelpPanel.test.tsx 2>&1 | tail -15`
   Attendu : 0 `FAIL` ; avec `--reporter=verbose`, noms `K choisit le pointeur laser` et le test des doublons présents.
   (`HelpPanel.test.tsx` : seulement s'il existe ; à garder vert.)
7. Typage : `cd <worktree>/apps/web && pnpm exec tsc --noEmit 2>&1 | grep "error TS" | head -10`. Une erreur sur
   `TOOL_TABLE` ou un `Record<ToolChoice…>` hors de cette tâche est attendue seulement si un tel `Record` existe ailleurs
   (`git grep` vide au plan) : alors la noter au rapport, ne pas toucher le fichier d'une autre tâche.
8. Commit : fichiers un par un, message `feat(input): laser tool slot, class tools and present shortcuts` + `Co-Authored-By`.

**Interdits.** Toucher `router.ts` (laser hors de `SWITCHABLE`, cadrage #14), `main.ts`, `App.tsx` ; donner un chiffre au
laser ; écrire `SHORTCUTS` ailleurs que dans cette table unique.

**Terminé quand** la preuve affiche 0 échec, la case `laser` existe dans le moteur, l'Aide a les huit lignes, et le
rapport donne les lignes `Réutilisation :` (keys, shortcuts, ToolFactories).

---

### Tâche T4 — Tables, registre, icônes et état des boutons
<a id="tache-t4"></a>

**Objectif.** Le registre `CLASS_TOOLS` posé sur `TOOL_TABLE` et `ACTION_TABLE` ; le bouton « Outils de classe » dans
les profils livrés ; les icônes ; l'état et le nom « Stylo éphémère » du bouton Stylo ; les gestionnaires `ACTIONS`.

**Fichiers.** Créer `apps/web/src/class-tools.ts`, `apps/web/src/class-tools.test.ts`. Modifier
`apps/web/src/toolbar.ts` (`:100`, `:116`), `apps/web/src/toolbar.test.ts` (`:185`, donnée),
`apps/web/src/toolbar-profiles.ts` (`:74-81`, `:149`, `:195`), `apps/web/src/toolbar-profiles.test.ts` (`:241`, `:246`,
donnée), `apps/web/src/profile-edit.ts` (`:174-206`), `apps/web/src/profile-edit.test.ts` (`:101`, donnée + un cas),
`apps/web/src/ui/icons.ts` (`:14`, `:211`, `:227`), `apps/web/src/ui/item-state.ts` (`:19`, `:65`, `:110`),
`apps/web/src/ui/item-state.test.ts`, `apps/web/src/app/toolbar-host.ts` (`:13-14`, `:46`, `:74`).

**Interfaces.**
```ts
// class-tools.ts
import type { FadeDelay } from "./engine/fading-ink";
import type { InkFade } from "./engine/item-style";
import type { ToolItem } from "./toolbar";
export interface ClassTool { readonly item: ToolItem; readonly hint?: string }
export const CLASS_TOOLS: readonly ClassTool[];
export function classToolItems(): readonly ToolItem[];
/** Délai que pose « Stylo éphémère » : le réglage en cours s'il s'efface, sinon le dernier choisi, sinon « 10 ». */
export function ephemeralFade(current: InkFade, last: FadeDelay | null): FadeDelay;
// toolbar.ts
// TOOL_TABLE.laser = { label: "Pointeur laser", choice: "laser" }
// ACTION_TABLE["class-tools"] = { label: "Outils de classe" }, ["ephemeral-pen"] = { label: "Stylo éphémère" }, ["present"] = { label: "Présenter" }
// item-state.ts — ToolbarView reçoit :
readonly inkFade?: "off" | "3" | "10" | "30" | "next";
readonly presenting?: boolean;
// toolbar-host.ts — HostTargets reçoit :
toggle(panel: "settings" | "profiles" | "grid" | "image" | "library" | "backgrounds" | "help" | "class-tools"): void;
/** OH12 (O4) : lance la présentation ; absent (hôte partiel) : sans effet. */
present?(): void;
/** OH12 (O3) : choisit le Stylo et pose l'encre qui s'efface ; absent : sans effet. */
ephemeralPen?(): void;
// ACTIONS["class-tools"] = (t) => t.toggle("class-tools"); ACTIONS.present = (t) => t.present?.(); ACTIONS["ephemeral-pen"] = (t) => t.ephemeralPen?.()
```
- Réutilise : `apps/web/src/toolbar.ts:100`, `:116` ; `apps/web/src/profile-edit.ts:189` — `TOOL_TABLE.laser = { label: "Pointeur laser", choice: "laser" }` ; `ACTION_TABLE["class-tools" | "ephemeral-pen" | "present"]` ; `catalog(p, barId)` filtré par `BOARD_ONLY_TOOLS` pour les barres `annotation` (à étendre).
- Réutilise : `apps/web/src/app/toolbar-host.ts:13-14`, `:74` — `ToolbarHost.setTool(tool)`, `runAction(id)` ; `ACTIONS["class-tools"]`, `ACTIONS.present`, `ACTIONS["ephemeral-pen"]` ; `HostTargets.toggle` + `"class-tools"`, `present?()`, `ephemeralPen?()` (à étendre).
- Réutilise : `apps/web/src/ui/item-state.ts:130`, `apps/web/src/ui/icons.ts` — `itemState(item, view)`, `iconFor(item, st.icon)` ; `ACTION_STATE.present`, `ACTION_STATE["ephemeral-pen"]`, règle d'outil sur `view.inkFade` (à étendre).
- Réutilise : (nouveau module) registre et planche — `class-tools.ts`, DA-1 (la planche elle-même : T7).

**Contraintes (recopiées).** G2 vocabulaire exact · G3 icônes Lucide @`7981a0798a`, tracés copiés tels quels, `pen-fade`
dessinée sur la grille 24, trait 1,5 · G5 seules les listes attendues de `toolbar.test.ts:185`,
`toolbar-profiles.test.ts:241`, `:246`, `profile-edit.test.ts:101` changent ; `profile-edit.test.ts:289`,
`icons.test.ts:127-128`, `toolbar-host.test.ts:90` restent verts sans modification · G9 · G11 · G12. Bouton « Outils de
classe » jamais dans la rangée du haut (cadrage #7, compaction sous 48 px à 1 280 px). Schéma et `PROFILE_MINOR`
inchangés ; aucune reprise des profils enregistrés (#8). `ACTION_REQUIRES` inchangé (#3.4).

**Tests à écrire d'abord.** `class-tools.test.ts` (code complet) :
```ts
import { describe, expect, it } from "vitest";
import { ACTIONS } from "./app/toolbar-host";
import { CLASS_TOOLS, classToolItems, ephemeralFade } from "./class-tools";
import { ACTION_TABLE, TOOL_TABLE } from "./toolbar";
import { ACTION_ICONS, ICONS, TOOL_ICONS } from "./ui/icons";

describe("registre des outils de classe (OH12, DA-1)", () => {
  it("trois outils, dans l'ordre de la planche", () => {
    expect(classToolItems().map((i) => i.id)).toEqual(["laser", "ephemeral-pen", "present"]);
    expect(classToolItems().map((i) => i.label)).toEqual(["Pointeur laser", "Stylo éphémère", "Présenter"]);
    expect(CLASS_TOOLS.find((c) => c.item.id === "ephemeral-pen")?.hint).toBe("l'encre qui s'efface seule");
  });
  it("chaque outil de classe a sa table, son icône et son gestionnaire", () => {
    for (const { item } of CLASS_TOOLS) {
      if (item.kind === "tool") {
        expect(Object.hasOwn(TOOL_TABLE, item.tool!), item.id).toBe(true);
        expect(Object.hasOwn(ICONS, TOOL_ICONS[item.tool!]!), item.id).toBe(true);
      } else {
        expect(item.kind).toBe("action");
        expect(Object.hasOwn(ACTION_TABLE, item.action!), item.id).toBe(true);
        expect(Object.hasOwn(ICONS, ACTION_ICONS[item.action!]!), item.id).toBe(true);
        expect(typeof ACTIONS[item.action!], item.id).toBe("function");
      }
      expect(item.requires).toEqual([]);
    }
  });
  it("le bouton de la boîte a sa table, son icône et son gestionnaire", () => {
    expect(ACTION_TABLE["class-tools"]?.label).toBe("Outils de classe");
    expect(ACTION_ICONS["class-tools"]).toBe("toolbox");
    expect(typeof ACTIONS["class-tools"]).toBe("function");
  });
  it("ephemeralFade : réglage en cours, sinon dernier délai, sinon 10 s", () => {
    expect(ephemeralFade("3", null)).toBe("3");
    expect(ephemeralFade("off", "30")).toBe("30");
    expect(ephemeralFade("off", null)).toBe("10");
  });
});
```
`item-state.test.ts` (ajouter) :
```ts
it("OH12 : le bouton Stylo devient « Stylo éphémère » quand l'encre s'efface", () => {
  const pen = { id: "pen", kind: "tool", tool: "pen", label: "Stylo", requires: [] } as const;
  const base = { tool: "pen", canUndo: false, canRedo: false, pageIndex: 0, pageCount: 1 };
  expect(itemState(pen, { ...base, inkFade: "off" })).toMatchObject({ label: "Stylo", pressed: true });
  expect(itemState(pen, { ...base, inkFade: "10" })).toMatchObject({ label: "Stylo éphémère", icon: "pen-fade", pressed: true });
});
it("OH12 : Présenter enfoncé en présentation, grisé en annotation ; Stylo éphémère enfoncé si choisi", () => {
  const act = (action: string) => ({ id: action, kind: "action", action, label: action, requires: [] }) as const;
  const base = { tool: "pen", canUndo: false, canRedo: false, pageIndex: 0, pageCount: 1 };
  expect(itemState(act("present"), { ...base, presenting: true }).pressed).toBe(true);
  expect(itemState(act("present"), { ...base, annotation: { active: true } as never }).disabled).toBe(true);
  expect(itemState(act("ephemeral-pen"), { ...base, inkFade: "3" }).pressed).toBe(true);
  expect(itemState(act("ephemeral-pen"), { ...base, tool: "hand", inkFade: "3" }).pressed).toBe(false);
});
```
`profile-edit.test.ts` (ajouter un cas, et mettre à jour la donnée `:101`) :
```ts
it("OH12 : le pointeur laser est proposé aux barres du tableau, jamais à une barre d'annotation", () => {
  expect(catalog(DEFAUT, "outils").map((e) => e.ref)).toContain("laser");
  const ann = DEFAUT.toolbars.find((b) => b.role === "annotation")!;
  expect(catalog(DEFAUT, ann.id).map((e) => e.ref)).not.toContain("laser");
});
```
Données (G5) : `toolbar.test.ts:185` reçoit `"laser"` dans la liste triée ; `toolbar-profiles.test.ts:241` attend
`["undo", "redo", "fit-page", "grid-toggle", "sep-classe", "class-tools"]` ; `:246` attend
`[…, "desktop-annotation", "class-tools", "page-prev", "page-number", "page-next"]` ; `profile-edit.test.ts:101` reçoit
`"laser"` après `"diamond"` et les trois actions là où `ACTION_TABLE` les range (fin de table, filtre `offered`) ; la
liste des outils du profil simple reçoit `"laser"` en dernier. Lire la sortie du test pour l'ordre exact, puis écrire la
donnée.

**Étapes.**
1. Écrire les tests ; preuve : échec attendu.
2. `toolbar.ts` : `TOOL_TABLE` + `laser: { label: "Pointeur laser", choice: "laser" },` (après `fill`) ; `ACTION_TABLE`
   + en fin de table, avec le commentaire « OH12 : boîte « Outils de classe », stylo éphémère, Présenter. » :
   `"class-tools": { label: "Outils de classe" }, "ephemeral-pen": { label: "Stylo éphémère" }, present: { label: "Présenter" },`.
3. `toolbar-profiles.ts` : `historyBar` : groupe `historique`, ajouter à la fin `sep("sep-classe"), action("class-tools", "Outils de classe")`
   avec le commentaire « OH12 (#7, H1-1) : la boîte en bas à gauche ; dans la rangée du haut, elle forcerait la barre
   d'outils sous 48 px à 1 280 px. » ; profil `simple`, groupe `vue` (`:195`) : ajouter `action("class-tools", "Outils de classe")`
   après `annotationEntry()`.
4. `profile-edit.ts` : au-dessus de `catalog`, ajouter
   ```ts
   /** OH12 (#15) : outils du tableau seul, jamais proposés à une barre de rôle `annotation` (fenêtre `annotate` sans fabrique laser). */
   const BOARD_ONLY_TOOLS: ReadonlySet<string> = new Set(["laser"]);
   ```
   et, dans `toolEntries`, filtrer : `.filter(([id]) => !tools.has(id) && !(catalogKind(p, bar) === "annotation" && BOARD_ONLY_TOOLS.has(id)))`.
5. `class-tools.ts` :
```ts
// OH12 (DA-1) : registre de la boîte « Outils de classe ». Chaque entrée renvoie à TOOL_TABLE ou ACTION_TABLE ; un outil
// des lots B à F = une entrée de table, un gestionnaire ACTIONS, une icône et une ligne ici, sans toucher la planche.
import type { FadeDelay } from "./engine/fading-ink";
import type { InkFade } from "./engine/item-style";
import { ACTION_TABLE, TOOL_TABLE, type ToolItem } from "./toolbar";

export interface ClassTool { readonly item: ToolItem; readonly hint?: string }

const tool = (id: string): ToolItem => Object.freeze({ id, kind: "tool", tool: id, label: TOOL_TABLE[id]!.label, requires: [] });
const action = (id: string): ToolItem => Object.freeze({ id, kind: "action", action: id, label: ACTION_TABLE[id]!.label, requires: [] });

export const CLASS_TOOLS: readonly ClassTool[] = Object.freeze([
  { item: tool("laser") },
  { item: action("ephemeral-pen"), hint: "l'encre qui s'efface seule" },
  { item: action("present") },
]);

export function classToolItems(): readonly ToolItem[] {
  return CLASS_TOOLS.map((c) => c.item);
}

export function ephemeralFade(current: InkFade, last: FadeDelay | null): FadeDelay {
  return current !== "off" ? current : last ?? "10";
}
```
   Si `ToolItem` exige d'autres champs obligatoires (lire `toolbar.ts:49-62`), les poser à leur neutre.
6. `icons.ts` : dans `ICONS`, ajouter sous un commentaire « OH12 (Lucide @7981a0798a, lus par gh api) » les tracés
   exacts de `toolbox`, `wand-sparkles`, `presentation`, obtenus par
   `gh api "repos/lucide-icons/lucide/contents/icons/<nom>.svg?ref=7981a0798a" --jq .content | base64 -d`
   (recopier chaque `<path>`/`<rect>`/`<circle>` en `["path", { d: "…" }]`, etc., sans retouche). Puis la dessinée :
   ```ts
   // OH12 (#36) : dessinée pour RoomBoard — tracé `pen` de Lucide et trois tirets décroissants (l'encre qui s'efface).
   "pen-fade": [["path", { d: "M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z" }], ["path", { d: "m15 5 4 4" }], ["path", { d: "M12 21h4" }], ["path", { d: "M18 21h2" }], ["path", { d: "M21.5 21h.5" }]],
   ```
   `TOOL_ICONS` + `laser: "wand-sparkles",` ; `ACTION_ICONS` + `"class-tools": "toolbox", "ephemeral-pen": "pen-fade", present: "presentation",`.
7. `item-state.ts` : `ToolbarView` + `inkFade?`, `presenting?` (bloc Interfaces) ; `ACTION_STATE` + :
   ```ts
   // OH12 : Présenter enfoncé pendant la présentation (grisé en annotation par offInAnnotation, #34).
   present: (v) => ({ pressed: v.presenting === true }),
   "ephemeral-pen": (v) => ({ pressed: v.tool === "pen" && v.inkFade !== undefined && v.inkFade !== "off" }),
   ```
   `BY_KIND.tool` devient :
   ```ts
   tool: (item, v) => {
     const entry = item.tool !== undefined && Object.hasOwn(TOOL_TABLE, item.tool) ? TOOL_TABLE[item.tool] : undefined;
     const pressed = entry !== undefined && v.tool === entry.choice;
     // OH12 (#22) : l'encre qui s'efface se voit sur le bouton Stylo (nom et icône).
     const fading = item.tool === "pen" && v.inkFade !== undefined && v.inkFade !== "off";
     return fading ? { pressed, label: "Stylo éphémère", icon: "pen-fade" } : { pressed };
   },
   ```
8. `toolbar-host.ts` : `HostTargets` (bloc Interfaces) ; dans `ACTIONS`, ajouter :
   ```ts
   // OH12 : boîte « Outils de classe » (panneau de l'App), Présenter, Stylo éphémère.
   "class-tools": (t) => t.toggle("class-tools"),
   present: (t) => t.present?.(),
   "ephemeral-pen": (t) => t.ephemeralPen?.(),
   ```
9. Preuve :
   `cd <worktree> && pnpm --filter @roomboard/web exec vitest run src/class-tools.test.ts src/toolbar.test.ts src/toolbar-profiles.test.ts src/profile-edit.test.ts src/ui/item-state.test.ts src/ui/icons.test.ts src/app/toolbar-host.test.ts 2>&1 | tail -15`
   Attendu : 7 fichiers passés, 0 `FAIL` ; avec `--reporter=verbose`, nom `chaque outil de classe a sa table, son icône et son gestionnaire` présent.
10. Garder verts : `pnpm --filter @roomboard/web exec vitest run src/ui/App.test.tsx src/ui/Toolbar.test.tsx 2>&1 | tail -8`.
11. Commit : fichiers un par un, message `feat(toolbar): class tools registry, icons and button state` + `Co-Authored-By`.

**Interdits.** Toucher `PROFILE_MINOR`, le schéma, `ACTION_REQUIRES`, `Toolbar.tsx`, `ProfileEditor.tsx`, `HelpPanel.tsx` ;
mettre le bouton dans la rangée du haut ; inventer un tracé Lucide.

**Terminé quand** la preuve affiche 0 échec, les tracés Lucide viennent du `gh api` cité, et le rapport donne les lignes
`Réutilisation :` (toolbar et profile-edit, toolbar-host, item-state et icons, nouveau module).

---

### Tâche T5 — Moteur : pointeur laser et encre éphémère
<a id="tache-t5"></a>

**Objectif.** L'outil laser nourrit la traînée ; le stylo, en mode éphémère, passe son contour au module d'effacement au
lieu d'écrire ; le moteur peint le module, tient la boucle tant qu'il s'efface, déclenche « au trait suivant » et vide
tout au changement de page.

**Fichiers.** Créer `apps/web/src/engine/tools/laser.ts`, `apps/web/src/engine/tools/laser.test.ts`. Modifier
`apps/web/src/engine/tools/pen.ts` (`:88-126`), `apps/web/src/engine/tools/pen.test.ts`,
`apps/web/src/engine/tools/tool.ts` (`:12-41`), `apps/web/src/engine/engine.ts` (`:116`, `:441`, `:729`, `:931-997`,
`:1105`, `:1520`), `apps/web/src/engine/engine.test.ts`, `apps/web/src/app/board-session.ts` (`:361-398`).

**Interfaces.**
```ts
// tool.ts — ToolContext reçoit :
/** OH12 (DA-3) : ce qui s'efface seul ; absent : le laser est inerte et le stylo écrit toujours. */
fading?: FadingInk;
/** OH12 : horloge des images (même base que `frame(now)`) ; absente : performance.now(). */
now?(): number;
// engine.ts — EngineDeps reçoit :
/** OH12 (#23) : le stylo peut s'effacer seul ; absent = faux (annotation du bureau : l'encre dure toujours). */
readonly ephemeralInk?: boolean;
// laser.ts
export function createLaserTool(ctx: ToolContext): GestureTool;
```
- Consomme (T1) : `createFadingInk(): FadingInk`, `FadingInk`, `ItemStyle.inkFade`. (T3) : `ToolFactories.laser?`,
  `DrawTool` + `"laser"`.
- Réutilise : `apps/web/src/engine/tools/pen.ts:88-126` (`ctx.doc.newStrokeBuilder`) — `close()` : si `style().inkFade !== "off"` et `ctx.fading`, alors `ctx.fading.keep(outline, color, fade, now)` au lieu de `CommitStroke` (à étendre).
- Réutilise : `apps/web/src/engine/engine.ts:999` — `loop.start()` ; arrêt seulement si `!fading.active(now)`.
- Réutilise : (nouveau module) outil laser — `engine/tools/laser.ts` : `createLaserTool(ctx): GestureTool` (`begin`/`extend` → `ctx.fading.trail(id, x, y, now)`, `close` → `endTrail(id)`, `live()` → `NO_LIVE`, `active()` → faux).
- Réutilise : `apps/web/src/engine/render/renderer.ts:33-47` — `drawLive` reçoit les vues du module à la suite de celles des outils.

**Contraintes (recopiées).** G4 aucun code Wasm neuf (même `StrokeBuilder`) · G5 `engine.test.ts`, `pen.test.ts`
existants inchangés (contextes facultatifs) · G6 module vide = aucun travail par image : n'appeler `fading.live` qu'une
fois par image et ne rien concaténer s'il rend un tableau vide ; `zone-s6-banc.test.ts` vert · G10 jamais de
`CommitStroke` en mode éphémère, `data-version` et l'historique inchangés · G9 · G11 · G12. `router.ts`, `renderer.ts`,
`canvas2d.ts`, `webgl2.ts`, `annotate-start.ts` non modifiés.

**Patron à ne pas reprendre (concepteur-critique).** Ne pas faire de l'encre éphémère un trait commité puis supprimé
(chemin `pen.ts:118-125` `CommitStroke`) : il bougerait `data-version` et ouvrirait une étape d'annulation. Ne pas
donner `active() = true` au laser pour tenir la boucle (cadrage DA-3 : c'est `fading.active(now)` qui la tient), ni
mettre le laser dans `SWITCHABLE` (`router.ts:92`). Ne pas donner le module au stylo de l'annotation du bureau : seul
`board-session.ts` pose `ephemeralInk: true`. Chemin de référence pour le passage du contexte facultatif :
`engine.ts:931-945` (fabriques facultatives `?.() ?? inertTool()`).

**Tests à écrire d'abord.** `laser.test.ts` (code complet ; contexte minimal, la caméra identité) :
```ts
import { describe, expect, it, vi } from "vitest";
import { IDENTITY } from "../camera";
import { createFadingInk } from "../fading-ink";
import { NO_LIVE, type ToolContext } from "./tool";
import { createLaserTool } from "./laser";

const s = (x: number, y: number) => ({ x, y, pressure: 0.5, tiltX: 0, tiltY: 0, t: 0 });
function ctxWith(fading = createFadingInk(), t = { now: 0 }) {
  const run = vi.fn(() => null);
  const ctx = { doc: {} as never, page: () => "p1", camera: () => IDENTITY, run, fading, now: () => t.now } as unknown as ToolContext;
  return { ctx, run, fading, t };
}
describe("pointeur laser (OH12, O2)", () => {
  it("un glisser nourrit la traînée, n'écrit rien", () => {
    const { ctx, run, fading } = ctxWith();
    const tool = createLaserTool(ctx);
    tool.begin(1, [s(10, 10)]);
    tool.extend(1, [s(30, 10)], []);
    tool.close(1, "end");
    expect(run).not.toHaveBeenCalled();
    expect(fading.live(0, 1).length).toBeGreaterThan(0);
    expect(tool.live()).toBe(NO_LIVE);
    expect(tool.active()).toBe(false);
  });
  it("relâché : la traînée s'éteint en 1 s", () => {
    const { ctx, fading, t } = ctxWith();
    const tool = createLaserTool(ctx);
    tool.begin(1, [s(10, 10)]);
    tool.close(1, "end");
    t.now = 1001;
    expect(fading.active(1001)).toBe(false);
  });
  it("sans module (annotation du bureau) : inerte", () => {
    const run = vi.fn(() => null);
    const tool = createLaserTool({ doc: {} as never, page: () => "p1", camera: () => IDENTITY, run } as unknown as ToolContext);
    expect(() => { tool.begin(1, [s(0, 0)]); tool.close(1, "end"); }).not.toThrow();
    expect(run).not.toHaveBeenCalled();
  });
});
```
`pen.test.ts` (ajouter, en reprenant le contexte et le faux `newStrokeBuilder` des cas existants du fichier) :
- `"OH12 : stylo éphémère : aucun CommitStroke, le contour passe au module"` — style `{ ...DEFAULT_ITEM_STYLE, inkFade: "3" }`,
  contexte avec `fading: createFadingInk()` et `now: () => 0` ; `begin`/`extend` de 5 échantillons, `close(1, "end")` ;
  attendre `run` jamais appelé et `fading.live(0, 1)` de longueur 1, couleur `rgba(0, 0, 0, 1)`.
- `"OH12 : inkFade sans module : le trait s'écrit (annotation du bureau)"` — même style, contexte sans `fading` ; attendre
  un appel de `run` avec `type: "CommitStroke"`.
- `"OH12 : inkFade « off » : inchangé"` — `run` appelé une fois avec `CommitStroke`.

`engine.test.ts` (ajouter, code complet ; `Frames`, `FakeRenderer`, `fakeCore`, `fakeTool`, `createEraserTool` sont
déjà dans le fichier, `:30-60`, `:193`) :
```ts
describe("OH12 : ce qui s'efface seul", () => {
  const sample = (x: number, y: number) => ({ x, y, pressure: 0.5, tiltX: 0, tiltY: 0, t: 0 });
  function laserEngine() {
    const frames = new Frames();
    const renderer = new FakeRenderer();
    const doc = fakeCore.blank();
    const engine = createEngine({ doc, renderer, frames, tools: { pen: (ctx) => fakeTool("pen", [], ctx), eraser: (ctx) => createEraserTool(ctx), laser: (ctx) => createLaserTool(ctx) } });
    engine.resize(1280, 720, 1);
    frames.tick();
    return { frames, renderer, doc, engine };
  }
  it("la boucle s'arrête après le fondu", () => {
    const { frames, renderer, doc, engine } = laserEngine();
    const version = doc.version();
    engine.setTool("laser");
    engine.sink.begin(1, "laser", [sample(100, 100)]);
    engine.sink.extend(1, [sample(200, 100)], []);
    engine.sink.close(1, "end");
    frames.tick();
    expect(renderer.lives.at(-1)!.strokes.length).toBeGreaterThan(0);
    for (let i = 0; i < 80 && frames.pending() > 0; i++) frames.tick();
    expect(frames.pending()).toBe(0);
    expect(renderer.lives.at(-1)!.strokes).toHaveLength(0);
    expect(doc.version()).toBe(version);
    expect(engine.state().canUndo).toBe(false);
  });
  it("changer de page efface aussitôt le laser", () => {
    const { frames, renderer, engine } = laserEngine();
    void engine.addPage();
    void engine.prevPage();
    frames.tick();
    engine.setTool("laser");
    engine.sink.begin(1, "laser", [sample(100, 100)]);
    frames.tick();
    void engine.nextPage();
    frames.tick();
    expect(renderer.lives.at(-1)!.strokes).toHaveLength(0);
  });
});
```
Importer `createLaserTool` en tête du fichier. Si `sink.extend` ou `engine.addPage` ont une autre signature, lire leur
usage dans le même fichier et suivre le fichier.

**Étapes.**
1. Écrire les tests ; preuve : échec attendu (`laser.ts` absent, `fading` ignoré).
2. `tool.ts` : `import type { FadingInk } from "../fading-ink";` et les deux champs du bloc Interfaces dans `ToolContext`.
3. `laser.ts` :
```ts
// OH12 (O2, cadrage #12 à #15) : pointeur laser. Nourrit la traînée du module d'effacement ; n'écrit jamais dans le
// document ni dans l'historique. Hors de SWITCHABLE (router.ts:92) : une paume posée pendant qu'on montre n'efface rien.
import { screenToWorld } from "../camera";
import type { InputSample } from "../input/sampler";
import { NO_LIVE, type GestureTool, type ToolContext } from "./tool";

export function createLaserTool(ctx: ToolContext): GestureTool {
  const clock = (): number => ctx.now?.() ?? performance.now();
  const add = (id: number, samples: readonly InputSample[]): void => {
    const f = ctx.fading;
    if (f === undefined) return;
    const cam = ctx.camera();
    const now = clock();
    for (const s of samples) {
      if (!Number.isFinite(s.x) || !Number.isFinite(s.y)) continue;
      const [x, y] = screenToWorld(cam, s.x, s.y);
      f.trail(id, x, y, now);
    }
  };
  return {
    begin: (id, samples) => add(id, samples),
    extend: (id, samples) => add(id, samples),
    frame() {},
    close: (id) => ctx.fading?.endTrail(id),
    live: () => NO_LIVE,
    active: () => false,
  };
}
```
4. `pen.ts` `close` : remplacer le début (de `const l = strokes.get(pointerId)` à `if (how === "abort" || l.all.length < 3) return;`) par :
```ts
      const l = strokes.get(pointerId);
      if (!l) return;
      strokes.delete(pointerId);
      const fade = style().inkFade;
      // OH12 (#17, #18) : stylo éphémère : même contour que l'encre, passé au module d'effacement ; jamais de CommitStroke.
      if (fade !== "off" && ctx.fading !== undefined) {
        if (how !== "abort" && l.all.length >= 3) {
          flush(l);
          ctx.fading.keep(l.outline, l.style.color, fade, ctx.now?.() ?? performance.now());
        }
        l.builder.free();
        return;
      }
      l.builder.free();
      if (how === "abort" || l.all.length < 3) return;
```
   `flush(l)` met `l.outline` à jour (même appel que `frame()`) ; si `l.outline` contient les points prédits (`ahead`),
   vider `l.ahead` avant `flush`. `style()` est le paramètre de `createPenTool(ctx, style)` ; si `inkFade` est absent d'un
   style de test, `undefined !== "off"` ferait passer la branche : écrire `const fade = style().inkFade ?? "off";`.
5. `engine.ts` :
   - `EngineDeps` + `ephemeralInk?` ; `import { createFadingInk } from "./fading-ink";` et
     `import type { ... }` inchangés ;
   - à la construction du contexte (`ctx`), ajouter `now: () => deps.frames.now?.() ?? performance.now(),` si
     `FrameLoopDeps` a `now()` (le faux `Frames` l'a) ; sinon `now: () => performance.now()` ;
   - avant `const tools`, ajouter `const fading = createFadingInk();` et
     `const fadingCtx: ToolContext = { ...ctx, fading };` puis
     `const penCtx: ToolContext = deps.ephemeralInk === true ? fadingCtx : ctx;` ;
   - `pen: deps.tools.pen(penCtx, () => item),` et `laser: deps.tools.laser?.(fadingCtx) ?? inertTool(),` (remplace la
     ligne de T3) ;
   - dans `frame(now)`, remplacer l'appel `renderer.drawLive(...)` par :
     ```ts
     const fadingViews = fading.live(now, camera.zoom);
     const live = parts.flatMap((p) => p.strokes);
     renderer.drawLive(
       { strokes: fadingViews.length === 0 ? live : [...live, ...fadingViews], erasers: parts.flatMap((p) => p.erasers), ...(opacity !== undefined ? { opacity } : {}) },
       camera,
     );
     ```
     et la condition d'arrêt : ajouter `&& !fading.active(now)` avant `) loop.stop();` ;
   - `sink.begin` : en première ligne, `fading.nextStroke(ctx.now!());` (#20 : quel que soit l'outil), puis
     `loop.start();` si le module est actif ;
   - aux deux `leaveAll("page")` (`:729`, `:1520`), ajouter juste après `fading.clear();` (#21). Si le moteur a un point
     d'entrée « onglet désactivé » (chercher `deactivate`, `suspend`, `hide` dans `engine.ts`), y ajouter aussi
     `fading.clear()` ; sinon le dire au rapport (écart : chaque onglet a son moteur, les encres à durée y sont échues).
   - Si `ctx` n'est pas un littéral simple (getters), construire `fadingCtx` par `Object.assign(Object.create(ctx), { fading })`
     plutôt que par décomposition.
6. `board-session.ts` (`:361-398`) : dans `tools`, ajouter `laser: createLaserTool,` (import depuis
   `../engine/tools/laser`) ; dans les dépendances de `createEngine`, ajouter `ephemeralInk: true,`.
7. Preuve :
   `cd <worktree> && pnpm --filter @roomboard/web exec vitest run src/engine/tools/laser.test.ts src/engine/tools/pen.test.ts src/engine/engine.test.ts src/engine/zone-s6-banc.test.ts src/engine/fading-ink.test.ts 2>&1 | tail -15`
   Attendu : 5 fichiers passés, 0 `FAIL` ; avec `--reporter=verbose`, nom `la boucle s'arrête après le fondu` présent.
8. Garder verts : `pnpm --filter @roomboard/web exec vitest run src/engine src/app 2>&1 | tail -8` (0 `FAIL`) ; typage
   `cd <worktree>/apps/web && pnpm exec tsc --noEmit 2>&1 | grep -c "error TS"` → `0`.
9. Commit : fichiers un par un, message `feat(engine): laser pointer and ephemeral ink through fading module` + `Co-Authored-By`.

**Interdits.** Toucher `router.ts`, `renderer.ts`, `canvas2d.ts`, `webgl2.ts`, `annotate-start.ts`, `crates/` ; écrire
dans le document en mode éphémère ; un minuteur.

**Terminé quand** la preuve affiche 0 échec, `zone-s6-banc.test.ts` reste vert, `tsc` 0 erreur, et le rapport donne les
lignes `Réutilisation :` (pen, boucle, renderer, nouveau module laser).

---

### Tâche T6 — Petite barre de présentation et section « Encre »
<a id="tache-t6"></a>

**Objectif.** Le composant `PresentLayer` (couche de balayage, bande basse, petite barre de 5 boutons) et la section
« Encre » du panneau du stylo.

**Fichiers.** Créer `apps/web/src/ui/PresentLayer.tsx`, `apps/web/src/ui/PresentLayer.test.tsx`. Modifier
`apps/web/src/ui/tool-options.ts` (`:14`, `:25`, `:45-60`), `apps/web/src/ui/tool-options.test.ts`,
`apps/web/src/ui/OptionsPanel.tsx` (`:60`, `:225-256`, `:586-600`) et `apps/web/src/ui/OptionsPanel.test.tsx` (un cas).

**Interfaces.**
```ts
// PresentLayer.tsx
import type { Accessor, JSX } from "solid-js";
import type { Presenter } from "../app/present";
import type { ToolbarHost } from "../app/toolbar-host";
import type { ToolbarView } from "./item-state";
export const BAND_PX = 64;
export const BAR_HIDE_MS = 4000;
export interface PresentLayerProps {
  readonly presenter: Pick<Presenter, "swipe" | "exit">;
  readonly view: Accessor<ToolbarView>;
  readonly host: Pick<ToolbarHost, "setTool" | "runAction">;
}
export function PresentLayer(props: PresentLayerProps): JSX.Element;
// tool-options.ts
// OptionKey reçoit "ink" ; OPTION_ORDER : "ink" juste après "pressure" ; OPEN_BY_DEFAULT + "ink" ;
// BY_TOOL.pen + "ink" ; BY_KIND.stroke → PEN_ELEMENT (sections du stylo sans "ink")
```
- Consomme (T2) : `Presenter`, `swipeDir(dx, dy, ms)`. (T1) : `InkFade`, `FadeDelay`. Les icônes `prev`, `next`, `close`
  existent ; `wand-sparkles`, `pen-fade` arrivent par T4 (même vague) : les tests ne lisent que les noms accessibles.
- Réutilise : `apps/web/src/ui/pointer-gesture.ts:19` — `startPointerGesture(e, { accept, move, finish })` (balayage).
- Réutilise : `apps/web/src/ui/IconButton.tsx` — `IconButton` (boutons de la petite barre, infobulle).
- Réutilise : `apps/web/src/ui/tool-options.ts:45`, `:56`, `:25` ; `ui/RadioChoices.tsx` — `BY_TOOL.pen` + `"ink"` ; `BY_KIND.stroke` sans `"ink"` ; `OPEN_BY_DEFAULT` + `"ink"` ; `RadioChoices` (à étendre, réutiliser).
- Réutilise : `apps/web/src/engine/item-style.ts:6` — `ItemStyle.inkFade` écrit par `props.engine().setItemStyle({ inkFade })` (`OptionsPanel.tsx:225`, `write`).

**Contraintes (recopiées).** G1 tactile d'abord : boutons de la petite barre par `IconButton` (côté ≥ 48 px par
`--rb-btn-m`, aucun `48px` en dur) ; balayage par `startPointerGesture` ; Tab puis flèches dans les segments · G2 mots
exacts (« Encre », « Reste », « S'efface seule », « 3 s », « 10 s », « 30 s », « Au trait suivant », « Page précédente »,
« Pointeur laser », « Stylo éphémère », « Page suivante », « Quitter la présentation ») · G5 tests existants de
`tool-options.test.ts` et `OptionsPanel.test.tsx` inchangés · G9 · G11 · G12. Les styles (`rb.css`) sont posés par T7 :
ici, seulement des classes `rb-present`, `rb-present-swipe`, `rb-present-band`, `rb-present-bar`.

**Tests à écrire d'abord.** `PresentLayer.test.tsx` (code complet) :
```tsx
import { cleanup, fireEvent, render } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ToolbarView } from "./item-state";
import { PresentLayer } from "./PresentLayer";

const base: ToolbarView = { tool: "hand", canUndo: false, canRedo: false, pageIndex: 0, pageCount: 3, inkFade: "off" };
function setup(v: Partial<ToolbarView> = {}) {
  const [view, setView] = createSignal<ToolbarView>({ ...base, ...v });
  const presenter = { swipe: vi.fn(), exit: vi.fn() };
  const host = { setTool: vi.fn(), runAction: vi.fn() };
  const r = render(() => <PresentLayer presenter={presenter} view={view} host={host} />);
  return { ...r, presenter, host, setView };
}
const pointer = (type: string, x: number, y: number, pointerType = "touch") =>
  new PointerEvent(type, { clientX: x, clientY: y, pointerId: 7, pointerType, bubbles: true, isPrimary: true, button: 0, buttons: type === "pointerup" ? 0 : 1 });

afterEach(cleanup);
describe("PresentLayer (OH12, O4)", () => {
  it("petite barre : cinq boutons, dans l'ordre, nommés sans terme technique", () => {
    const { getAllByRole } = setup();
    const bar = document.querySelector("[data-present-bar]")!;
    expect(bar.getAttribute("role")).toBe("toolbar");
    const names = getAllByRole("button").filter((b) => bar.contains(b)).map((b) => b.getAttribute("aria-label"));
    expect(names).toEqual(["Page précédente", "Pointeur laser", "Stylo éphémère", "Page suivante", "Quitter la présentation"]);
  });
  it("balayage vers la gauche : page suivante ; vers la droite : précédente", () => {
    const { presenter } = setup();
    const layer = document.querySelector<HTMLElement>("[data-present-swipe]")!;
    layer.dispatchEvent(pointer("pointerdown", 600, 400));
    window.dispatchEvent(pointer("pointermove", 450, 405));
    window.dispatchEvent(pointer("pointerup", 450, 405));
    expect(presenter.swipe).toHaveBeenLastCalledWith("next");
    layer.dispatchEvent(pointer("pointerdown", 400, 400));
    window.dispatchEvent(pointer("pointermove", 560, 400));
    window.dispatchEvent(pointer("pointerup", 560, 400));
    expect(presenter.swipe).toHaveBeenLastCalledWith("prev");
  });
  it("laser ou stylo choisi : la couche de balayage laisse passer le doigt", () => {
    const { setView } = setup();
    const layer = document.querySelector<HTMLElement>("[data-present-swipe]")!;
    expect(layer.dataset["on"]).toBe("1");
    setView({ ...base, tool: "laser" });
    expect(layer.dataset["on"]).toBe("0");
  });
  it("Pointeur laser : choisit le laser ; un 2e tap revient au balayage (Main)", () => {
    const { host, setView } = setup();
    const laser = document.querySelector<HTMLElement>('[data-present-item="laser"]')!;
    fireEvent.click(laser);
    expect(host.setTool).toHaveBeenLastCalledWith("laser");
    setView({ ...base, tool: "laser" });
    fireEvent.click(laser);
    expect(host.setTool).toHaveBeenLastCalledWith("hand");
  });
  it("Stylo éphémère : lance l'action ; Quitter : sort ; Page suivante : swipe next", () => {
    const { host, presenter } = setup();
    fireEvent.click(document.querySelector<HTMLElement>('[data-present-item="ephemeral-pen"]')!);
    expect(host.runAction).toHaveBeenLastCalledWith("ephemeral-pen");
    fireEvent.click(document.querySelector<HTMLElement>('[data-present-item="next"]')!);
    expect(presenter.swipe).toHaveBeenLastCalledWith("next");
    fireEvent.click(document.querySelector<HTMLElement>('[data-present-item="exit"]')!);
    expect(presenter.exit).toHaveBeenCalled();
  });
  it("Tab : la petite barre apparaît et prend le focus", () => {
    setup();
    const bar = document.querySelector<HTMLElement>("[data-present-bar]")!;
    expect(bar.dataset["shown"]).toBe("0");
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true }));
    expect(bar.dataset["shown"]).toBe("1");
    expect(bar.contains(document.activeElement)).toBe(true);
  });
  it("se cache 4 s après le dernier geste hors d'elle", () => {
    vi.useFakeTimers();
    try {
      setup();
      const band = document.querySelector<HTMLElement>("[data-present-band]")!;
      band.dispatchEvent(pointer("pointerdown", 600, 880));
      const bar = document.querySelector<HTMLElement>("[data-present-bar]")!;
      expect(bar.dataset["shown"]).toBe("1");
      vi.advanceTimersByTime(4001);
      expect(bar.dataset["shown"]).toBe("0");
    } finally {
      vi.useRealTimers();
    }
  });
});
```
Si jsdom n'a pas `PointerEvent`, reprendre le polyfill ou l'aide qu'utilisent les tests de `pointer-gesture` (chercher
`PointerEvent` dans `src/ui/*.test.tsx`). Si `startPointerGesture` écoute la cible (capture du pointeur) plutôt que `window`, envoyer `pointermove` et
`pointerup` à la couche ; adapter l'envoi, jamais l'assertion.

`tool-options.test.ts` (ajouter ; réutiliser la fabrique d'`ElementView` de trait du fichier) :
```ts
it("OH12 : section « Encre » pour l'outil Stylo, ouverte par défaut, jamais pour un trait sélectionné", () => {
  expect(sectionsFor("pen", [], false)).toContain("ink");
  expect(sectionOpen("ink", {})).toBe(true);
  expect(sectionsFor("select", [strokeView], false)).not.toContain("ink");
  expect(appliesTo("ink", strokeView)).toBe(false);
  expect(OPTION_ORDER.indexOf("ink")).toBe(OPTION_ORDER.indexOf("pressure") + 1);
});
```
`OptionsPanel.test.tsx` (ajouter un cas sur le modèle des cas de section existants) : outil Stylo, style
`inkFade: "off"` : la section `[data-option="ink"]` montre « Reste » enfoncé et pas de rangée de durée ; choisir
« S'efface seule » appelle `setItemStyle({ inkFade: "10" })` ; avec `inkFade: "3"`, la rangée montre « 3 s » enfoncé et
choisir « Au trait suivant » appelle `setItemStyle({ inkFade: "next" })`.

**Étapes.**
1. Écrire les tests ; preuve : échec attendu.
2. `tool-options.ts` : `OptionKey` + `| "ink"` ; `OPTION_ORDER` : `"ink"` après `"pressure"` ; `OPEN_BY_DEFAULT` + `"ink"` ;
   ```ts
   /** OH12 (#24) : l'encre qui s'efface, réglage de l'outil Stylo seul ; un trait posé n'a pas de section « Encre ». */
   const PEN_ELEMENT: readonly OptionKey[] = ["strokeColor", "strokeWidth", "pressure", "opacity"];
   ```
   `BY_TOOL.pen: [...PEN_ELEMENT.slice(0, 3), "ink", "opacity"]` ; `BY_KIND.stroke: () => PEN_ELEMENT`.
3. `OptionsPanel.tsx` : `LABEL.ink = "Encre"` ; au-dessus du composant :
   ```ts
   type InkKeep = "keep" | "fade";
   const INK_KEEP: readonly RadioOption<InkKeep>[] = [{ value: "keep", label: "Reste" }, { value: "fade", label: "S'efface seule" }];
   const INK_FADES: readonly RadioOption<FadeDelay>[] = [
     { value: "3", label: "3 s" }, { value: "10", label: "10 s" }, { value: "30", label: "30 s" }, { value: "next", label: "Au trait suivant" },
   ];
   ```
   et dans la table des rendus de section, à côté de `pressure` :
   ```tsx
   // OH12 (#24) : rangée 1 « Reste » / « S'efface seule » ; rangée 2, si l'encre s'efface, la durée.
   ink: () => (
     <>
       <RadioChoices keepFocus name="inkKeep" label={LABEL.ink} look="segment" options={INK_KEEP} valueAttr="data-option-value"
         value={cur().inkFade === "off" ? "keep" : "fade"} choose={(v) => write({ inkFade: v === "keep" ? "off" : "10" })} />
       <Show when={cur().inkFade !== "off"}>
         <RadioChoices keepFocus name="inkFade" label="Durée de l'encre" look="segment" options={INK_FADES} valueAttr="data-option-value"
           value={cur().inkFade === "off" ? null : (cur().inkFade as FadeDelay)} choose={(v) => write({ inkFade: v })} />
       </Show>
     </>
   ),
   ```
   Si `readers`/`value()` exigent une entrée pour chaque clé lue, ajouter `ink: (s) => s.inkFade` du côté du style
   courant seulement. `cur()` est le style courant déjà lu par la section Opacité.
4. `PresentLayer.tsx` :
```tsx
// OH12 (O4, cadrage #30 à #32) : couche de balayage, bande basse de 64 px et petite barre du mode Présenter.
import { createSignal, onCleanup, onMount, type Accessor, type JSX } from "solid-js";
import type { Presenter } from "../app/present";
import { swipeDir } from "../app/present";
import type { ToolbarHost } from "../app/toolbar-host";
import { IconButton } from "./IconButton";
import type { ToolbarView } from "./item-state";
import { startPointerGesture } from "./pointer-gesture";

export const BAND_PX = 64;
export const BAR_HIDE_MS = 4000;
export interface PresentLayerProps {
  readonly presenter: Pick<Presenter, "swipe" | "exit">;
  readonly view: Accessor<ToolbarView>;
  readonly host: Pick<ToolbarHost, "setTool" | "runAction">;
}

export function PresentLayer(props: PresentLayerProps): JSX.Element {
  let bar: HTMLDivElement | undefined;
  const [shown, setShown] = createSignal(false);
  let timer: ReturnType<typeof setTimeout> | null = null;
  const arm = (): void => {
    if (timer !== null) clearTimeout(timer);
    timer = setTimeout(() => {
      if (bar === undefined || !bar.contains(document.activeElement)) setShown(false);
    }, BAR_HIDE_MS);
  };
  const show = (): void => { setShown(true); arm(); };
  const laserOn = (): boolean => props.view().tool === "laser";
  const penOn = (): boolean => props.view().tool === "pen";
  const swiping = (): boolean => !laserOn() && !penOn();

  const onSwipeDown = (e: PointerEvent): void => {
    if (e.button !== 0) return;
    const x0 = e.clientX, y0 = e.clientY, t0 = performance.now();
    startPointerGesture(e, {
      move() {},
      finish(u, dragged) {
        if (u === null || !dragged) return;
        const dir = swipeDir(u.clientX - x0, u.clientY - y0, performance.now() - t0);
        if (dir !== null) props.presenter.swipe(dir);
      },
    });
  };
  onMount(() => {
    const doc = bar!.ownerDocument;
    const win = doc.defaultView!;
    // #32 : un geste hors de la barre et de la bande (un trait) la cache.
    const onDown = (e: PointerEvent): void => {
      const t = e.target as Node | null;
      if (t !== null && bar!.contains(t)) return arm();
      if (t instanceof Element && t.closest("[data-present-band]") !== null) return;
      setShown(false);
    };
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== "Tab" || e.ctrlKey || e.metaKey || e.altKey) return;
      if (bar!.contains(doc.activeElement)) return arm();
      e.preventDefault();
      show();
      bar!.querySelector<HTMLElement>("button")?.focus();
    };
    doc.addEventListener("pointerdown", onDown, true);
    win.addEventListener("keydown", onKey, true);
    onCleanup(() => {
      doc.removeEventListener("pointerdown", onDown, true);
      win.removeEventListener("keydown", onKey, true);
      if (timer !== null) clearTimeout(timer);
    });
  });

  return (
    <div class="rb-present" data-present>
      <div class="rb-present-swipe" data-present-swipe data-on={swiping() ? "1" : "0"} onPointerDown={onSwipeDown} />
      <div
        class="rb-present-band"
        data-present-band
        onPointerDown={show}
        onPointerMove={(e) => { if (e.pointerType !== "touch") show(); }}
      />
      <div ref={bar} class="rb-present-bar" role="toolbar" aria-label="Présentation" data-present-bar data-shown={shown() ? "1" : "0"}>
        <IconButton icon="prev" label="Page précédente" attrs={{ "data-present-item": "prev" }} onPress={() => props.presenter.swipe("prev")} />
        <IconButton icon="wand-sparkles" label="Pointeur laser" pressed={laserOn()} attrs={{ "data-present-item": "laser" }}
          onPress={() => props.host.setTool(laserOn() ? "hand" : "laser")} />
        <IconButton icon="pen-fade" label="Stylo éphémère" pressed={penOn()} attrs={{ "data-present-item": "ephemeral-pen" }}
          onPress={() => (penOn() ? props.host.setTool("hand") : props.host.runAction("ephemeral-pen"))} />
        <IconButton icon="next" label="Page suivante" attrs={{ "data-present-item": "next" }} onPress={() => props.presenter.swipe("next")} />
        <IconButton icon="close" label="Quitter la présentation" attrs={{ "data-present-item": "exit" }} onPress={() => props.presenter.exit()} />
      </div>
    </div>
  );
}
```
   `IconButtonProps.onPress` (`IconButton.tsx:105`) est le gestionnaire ; `aria-label` vaut le libellé (le test le lit ;
   si `fireEvent.click` ne déclenche pas `onPress`, lire `IconButton.test.tsx` et déclencher comme lui).
5. Preuve :
   `cd <worktree> && pnpm --filter @roomboard/web exec vitest run src/ui/PresentLayer.test.tsx src/ui/tool-options.test.ts src/ui/OptionsPanel.test.tsx 2>&1 | tail -15`
   Attendu : 3 fichiers passés, 0 `FAIL` ; avec `--reporter=verbose`, nom `balayage vers la gauche : page suivante` présent.
6. Commit : fichiers un par un, message `feat(ui): presentation bar and ink section of the pen panel` + `Co-Authored-By`.

**Interdits.** Toucher `App.tsx`, `rb.css`, `RadioChoices.tsx`, `IconButton.tsx`, `pointer-gesture.ts` ; un pincement
ou un déplacement de vue sur la couche ; `48px` en dur.

**Terminé quand** la preuve affiche 0 échec, la section « Encre » est absente d'un trait sélectionné, et le rapport donne
les lignes `Réutilisation :` (pointer-gesture, IconButton, tool-options et RadioChoices, item-style).

---

### Tâche T7 — Coutures : planche, App, montage et styles
<a id="tache-t7"></a>

**Objectif.** La planche `ClassToolsSheet` ; App la monte comme panneau `class-tools`, branche Ctrl+Maj+O,
Ctrl+Maj+Entrée, la présentation (`data-mode="present"`, barres cachées, `PresentLayer`), l'action « Stylo éphémère » et
la vue (`inkFade`, `presenting`) ; `main.ts` passe le port de plein écran ; `rb.css` habille le tout.

**Fichiers.** Créer `apps/web/src/ui/ClassToolsSheet.tsx`, `apps/web/src/ui/ClassToolsSheet.test.tsx`. Modifier
`apps/web/src/ui/App.tsx` (`:66-92`, `:465-480`, `:516-541`, `:566-575`, `:681`, et `view()`),
`apps/web/src/ui/App.test.tsx` (cas ajoutés seulement), `apps/web/src/main.ts` (`:523`, `mountApp`),
`apps/web/src/ui/rb.css`.

**Interfaces.**
```ts
// ClassToolsSheet.tsx
export const SHEET_COLS = 3;
export interface ClassToolsSheetProps {
  readonly view: Accessor<ToolbarView>;
  readonly host: Pick<ToolbarHost, "setTool" | "runAction">;
  anchor(): HTMLElement | null;
  close(refocus: boolean): void;
}
/** Index visé par une touche dans une grille de `n` vignettes (flèches en 2D, Début, Fin) ; null : touche non prise. */
export function gridMove(i: number, key: string, n: number, cols?: number): number | null;
export function ClassToolsSheet(props: ClassToolsSheetProps): JSX.Element;
// App.tsx
type Panel = "settings" | "profiles" | "editor" | "grid" | "image" | "library" | "backgrounds" | "help" | "class-tools";
// AppProps reçoit :
/** OH12 (DA-4, DA-5) : plein écran et F5 (coque seulement) ; absent : plein écran du navigateur, sans F5. */
readonly present?: { readonly fullscreen: FullscreenPort; readonly f5: boolean };
```
- Consomme : `CLASS_TOOLS`, `classToolItems`, `ephemeralFade` (T4) ; `itemState`, `iconFor` (T4) ; `createPresenter`
  (T2) ; `webFullscreen`, `tauriFullscreen` (T2) ; `PresentLayer` (T6) ; `appShortcut` → `"class-tools"`, `"present"` (T3).
- Réutilise : `apps/web/src/ui/MenuBar.tsx:28` — `placeMenu(anchor, list, view)` (placement de la planche sous le bouton, au-dessus s'il manque la place).
- Réutilise : `apps/web/src/ui/App.tsx:92`, `:472` — `Panel` + `"class-tools"` ; `toggle(p)` par `leaveEditor` (à étendre).
- Réutilise : `apps/web/src/ui/item-state.ts:130`, `apps/web/src/ui/icons.ts` — `itemState(item, view)`, `iconFor(item, st.icon)` (vignettes).
- Réutilise : `apps/web/src/engine/input/keys.ts:211` — `appShortcut(key)` lu dans `onShortcut` (`App.tsx:516-541`).
- Réutilise : `apps/web/src/app/toolbar-host.ts:13-14` — `host.setTool(tool)`, `host.runAction(id)` (lancement depuis la planche).
- Réutilise : `apps/web/src/engine/engine.ts:268`, `:365`, `:270` — via `createPresenter` (T2), `fitPage()` à l'entrée et à la sortie.

**Contraintes (recopiées).** G1 tactile d'abord : vignettes 120 × 120, cibles de la petite barre par `var(--rb-btn-m)`,
jamais `48px` en dur (icône de vignette : `calc(24px * 2)`) ; clavier : Ctrl+Maj+O, flèches, Début, Fin, Entrée,
Espace, Échap, Tab · G2 mots exacts · G5 `App.test.tsx:680-718`, `:1392` inchangés et verts · G9 · G11 · G12. Charte
(#9) : îlot blanc, rayon 12, ombre modale de la charte, filet `#E0E0E8`, choix actif `#EDE8FD`, libellé 16 px, sous-texte
14 px en `var(--rf-text-muted-aa)`, écart 8, marge 16. Présentation (#25) : cachés = barres ancrées et flottantes,
onglets, panneaux, panneau d'options, barre latérale, barre de l'objet ; restent la scène, `PresentLayer`, les avis.
Présenter grisé et ses touches ignorées pendant l'annotation ; un brouillon de profil est quitté par `leaveEditor`
avant d'entrer (#34).

**Tests à écrire d'abord.** `ClassToolsSheet.test.tsx` (code complet) :
```tsx
import { cleanup, fireEvent, render } from "@solidjs/testing-library";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ClassToolsSheet, gridMove } from "./ClassToolsSheet";

const view = () => ({ tool: "pen", canUndo: false, canRedo: false, pageIndex: 0, pageCount: 1, inkFade: "off" as const });
function setup() {
  const host = { setTool: vi.fn(), runAction: vi.fn() };
  const close = vi.fn();
  render(() => <ClassToolsSheet view={view} host={host} anchor={() => null} close={close} />);
  const tiles = [...document.querySelectorAll<HTMLButtonElement>("[data-class-tool]")];
  return { host, close, tiles };
}
afterEach(cleanup);
describe("planche « Outils de classe » (OH12, O1)", () => {
  it("trois vignettes, libellés et sous-texte, focus sur la première", () => {
    const { tiles } = setup();
    expect(tiles.map((t) => t.dataset["classTool"])).toEqual(["laser", "ephemeral-pen", "present"]);
    expect(tiles[1]!.textContent).toContain("Stylo éphémère");
    expect(tiles[1]!.textContent).toContain("l'encre qui s'efface seule");
    expect(document.activeElement).toBe(tiles[0]);
    expect(document.querySelector("[data-class-tools]")!.getAttribute("aria-label")).toBe("Outils de classe");
  });
  it("tap sur une vignette : lance et ferme", () => {
    const { host, close, tiles } = setup();
    fireEvent.click(tiles[0]!);
    expect(host.setTool).toHaveBeenCalledWith("laser");
    expect(close).toHaveBeenCalledWith(false);
    fireEvent.click(tiles[2]!);
    expect(host.runAction).toHaveBeenCalledWith("present");
  });
  it("flèches, Début, Fin : focus en 2D", () => {
    const { tiles } = setup();
    fireEvent.keyDown(tiles[0]!, { key: "ArrowRight" });
    fireEvent.keyDown(document.activeElement!, { key: "ArrowRight" });
    expect(document.activeElement).toBe(tiles[2]);
    fireEvent.keyDown(document.activeElement!, { key: "Home" });
    expect(document.activeElement).toBe(tiles[0]);
    fireEvent.keyDown(document.activeElement!, { key: "End" });
    expect(document.activeElement).toBe(tiles[2]);
  });
  it("Échap : ferme et rend le focus ; Tab : ferme sans le rendre", () => {
    const { close, tiles } = setup();
    fireEvent.keyDown(tiles[0]!, { key: "Escape" });
    expect(close).toHaveBeenLastCalledWith(true);
    fireEvent.keyDown(tiles[0]!, { key: "Tab" });
    expect(close).toHaveBeenLastCalledWith(false);
  });
  it("tap hors de la planche : ferme", () => {
    const { close } = setup();
    document.body.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    expect(close).toHaveBeenCalledWith(false);
  });
  it("gridMove : grille de 3 colonnes", () => {
    expect(gridMove(0, "ArrowRight", 3)).toBe(1);
    expect(gridMove(2, "ArrowRight", 3)).toBe(2);
    expect(gridMove(0, "ArrowDown", 6)).toBe(3);
    expect(gridMove(4, "ArrowUp", 6)).toBe(1);
    expect(gridMove(1, "Home", 3)).toBe(0);
    expect(gridMove(0, "End", 5)).toBe(4);
    expect(gridMove(0, "a", 3)).toBeNull();
  });
});
```
`App.test.tsx` (ajouter deux cas, en reprenant le montage de l'App des cas existants `:680-718`) :
- `"OH12 : Ctrl+Maj+O ouvre et ferme la planche ; Échap la ferme"` — `keydown` Ctrl+Maj+O sur `window` : un
  `[data-class-tools]` existe ; second Ctrl+Maj+O : il n'existe plus.
- `"OH12 : Présenter cache les barres et pose data-mode=present ; Échap rend les barres"` — `present` passé en props avec
  un faux port `{ enter: async () => false, exit: async () => {}, onLeave: () => () => {} }` ; `host.runAction("present")`
  par Ctrl+Maj+Entrée : `.rb-layout[data-mode="present"]`, aucun `.rb-slot`, `[data-present-bar]` présent ; `keydown`
  Échap : `data-mode="board"`, les `.rb-slot` reviennent.

**Étapes.**
1. Écrire les tests ; preuve : échec attendu.
2. `ClassToolsSheet.tsx` :
```tsx
// OH12 (O1, DA-1, cadrage #9 et #10) : planche « Outils de classe ». Lit le registre ; un outil neuf n'y change rien.
import { For, onCleanup, onMount, type Accessor, type JSX } from "solid-js";
import type { ToolbarHost } from "../app/toolbar-host";
import { CLASS_TOOLS } from "../class-tools";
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
  const tiles: HTMLButtonElement[] = [];
  const launch = (i: number): void => {
    const item = CLASS_TOOLS[i]!.item;
    props.close(false);
    if (item.kind === "tool" && item.tool !== undefined) props.host.setTool(item.tool);
    else if (item.action !== undefined) props.host.runAction(item.action);
  };
  const onKey = (i: number, e: KeyboardEvent): void => {
    if (e.key === "Escape") { e.preventDefault(); props.close(true); return; }
    if (e.key === "Tab") { props.close(false); return; }
    const j = gridMove(i, e.key, tiles.length);
    if (j === null) return;
    e.preventDefault();
    tiles[j]?.focus();
  };
  onMount(() => {
    const doc = root!.ownerDocument;
    const win = doc.defaultView!;
    const r = root!.getBoundingClientRect();
    const a = props.anchor();
    const pos = a !== null
      ? placeMenu(a.getBoundingClientRect(), { width: r.width, height: r.height }, { width: win.innerWidth, height: win.innerHeight })
      : { left: Math.round(Math.max(0, (win.innerWidth - r.width) / 2)), top: -1 };
    root!.style.left = `${pos.left}px`;
    if (pos.top >= 0) root!.style.top = `${pos.top}px`;
    tiles[0]?.focus();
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
      <For each={CLASS_TOOLS}>
        {(c, i) => {
          const st = () => itemState(c.item, props.view());
          const icon = () => iconFor(c.item, st().icon);
          return (
            <button
              ref={(el) => (tiles[i()] = el)}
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
   L'icône passe par le composant existant `Icon(props: { name: string })` (`IconButton.tsx:20`), sans copie ;
   `iconFor(item, stateIcon?): string | null` (`icons.ts:286`). Le CSS fixe la taille du `svg` dans
   `.rb-class-tool-icon`. Sans bouton visible (`anchor()` null), la
   planche se pose sous la rangée du haut par `top: var(--rb-pop-top)` (CSS) et se centre.
3. `App.tsx` :
   - `Panel` + `"class-tools"` ; `AppProps` + `present?` ; importer `ClassToolsSheet`, `PresentLayer`, `createPresenter`,
     `webFullscreen`, `ephemeralFade`, `FadeDelay` ;
   - au début d'`App`, après `ws` :
     ```ts
     // OH12 (DA-6) : contrôleur de présentation ; App seule décide ce qui est montré.
     const presenter = createPresenter({
       screen: props.present?.fullscreen ?? webFullscreen(props.stages.ownerDocument),
       engine: () => ws.active().board.engine,
       f5: props.present?.f5 ?? false,
     });
     const [presenting, setPresenting] = createSignal(false);
     presenter.onChange((on) => { setPresenting(on); if (on) setPanel(null); });
     let lastFade: FadeDelay | null = null;
     ```
   - dans les cibles de l'hôte (`:465-480`), à côté de `toggle` :
     ```ts
     present: () => { if (!annotating()) leaveEditor(() => presenter.enter()); },
     ephemeralPen: () => {
       const e = ws.active().board.engine;
       const fade = ephemeralFade(e.itemStyle().inkFade, lastFade);
       lastFade = fade;
       e.setTool("pen");
       e.setItemStyle({ inkFade: fade });
     },
     ```
     et un effet qui retient le dernier délai choisi au panneau : dans `view()` (ou un `createEffect` sur `state()`),
     `const f = engine.itemStyle().inkFade; if (f !== "off") lastFade = f;` ;
   - `onShortcut` (`:516-541`), avant la ligne `if (props.backgrounds === undefined …)` :
     ```ts
     if (action === "class-tools") {
       e.preventDefault();
       if (!e.repeat && !presenting()) leaveEditor(() => setPanel((cur) => (cur === "class-tools" ? null : "class-tools")));
       return;
     }
     if (action === "present") {
       e.preventDefault();
       if (!e.repeat) host.runAction("present");
       return;
     }
     ```
     et, dans le même `onMount`, un second écouteur en capture :
     ```ts
     // OH12 (#28) : touches de présentation en capture, avant le moteur et `pageShortcut` (main.ts:438-447).
     const onPresentKey = (e: KeyboardEvent): void => { if (!annotating()) presenter.key(e); };
     window.addEventListener("keydown", onPresentKey, { capture: true });
     onCleanup(() => window.removeEventListener("keydown", onPresentKey, { capture: true }));
     ```
   - `shownDocked` et `shownFloating` rendent `[]` si `presenting()` ; le panneau d'options, la barre latérale, les
     onglets et la barre de l'objet sont cachés par `[data-mode="present"]` (CSS) ;
   - `data-mode={annotating() ? "annotation" : presenting() ? "present" : "board"}` ;
   - dans le rendu, à la suite des autres panneaux :
     ```tsx
     <Show when={panel() === "class-tools"}>
       <ClassToolsSheet view={view} host={host}
         anchor={() => props.stages.ownerDocument.querySelector<HTMLElement>('button[data-item="class-tools"]')}
         close={(refocus) => { const a = props.stages.ownerDocument.querySelector<HTMLElement>('button[data-item="class-tools"]'); setPanel(null); if (refocus) a?.focus(); }} />
     </Show>
     <Show when={presenting()}>
       <PresentLayer presenter={presenter} view={view} host={host} />
     </Show>
     ```
   - `view()` reçoit `inkFade: ws.active().board.engine.itemStyle().inkFade` et `presenting: presenting()`.
4. `main.ts` (`mountApp`, `:523`) : importer `tauriFullscreen`, `webFullscreen` et ajouter
   `present: { fullscreen: ports === null ? webFullscreen(document) : tauriFullscreen(ports.win), f5: ipc !== null },`
   (`ports.win` : champ de `TauriPorts`, `host-tauri.ts:311`).
5. `rb.css` (à la fin, bloc commenté « OH12 : outils de classe et Présenter ») :
```css
.rb-class-tools { position: fixed; top: var(--rb-pop-top); z-index: 40; display: grid; grid-template-columns: repeat(3, 120px); gap: 8px; padding: 16px; background: #fff; border: 1px solid #E0E0E8; border-radius: 12px; box-shadow: var(--rb-shadow-modal); }
.rb-class-tool { width: 120px; height: 120px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; border: 0; border-radius: 8px; background: transparent; color: inherit; font: inherit; cursor: pointer; touch-action: manipulation; }
.rb-class-tool[aria-pressed="true"] { background: #EDE8FD; }
.rb-class-tool:focus-visible { outline: 2px solid var(--rb-focus); outline-offset: 2px; }
.rb-class-tool-icon, .rb-class-tool-icon svg { width: calc(24px * 2); height: calc(24px * 2); }
.rb-class-tool-label { font-size: 16px; line-height: 20px; }
.rb-class-tool-hint { font-size: 14px; line-height: 18px; color: var(--rf-text-muted-aa); text-align: center; }
.rb-layout[data-mode="present"] .rb-slot,
.rb-layout[data-mode="present"] [data-island],
.rb-layout[data-mode="present"] [data-options],
.rb-layout[data-mode="present"] [role="tablist"] { display: none; }
.rb-present-swipe { position: fixed; inset: 0; z-index: 30; touch-action: none; }
.rb-present-swipe[data-on="0"] { pointer-events: none; }
.rb-present-band { position: fixed; left: 0; right: 0; bottom: 0; height: 64px; z-index: 31; }
.rb-present-bar { position: fixed; left: 50%; bottom: 16px; z-index: 32; display: flex; gap: 8px; padding: 8px; transform: translateX(-50%); background: #fff; border: 1px solid #E0E0E8; border-radius: 12px; box-shadow: var(--rb-shadow-modal); transition: opacity 150ms; }
.rb-present-bar[data-shown="0"] { opacity: 0; pointer-events: none; }
.rb-present-bar button { min-width: var(--rb-btn-m); min-height: var(--rb-btn-m); }
```
   Remplacer `--rb-shadow-modal` et `--rb-focus` par les noms réels des variables de la charte présents dans `rb.css`
   (`grep -n "shadow\|focus" apps/web/src/ui/rb.css | head`) ; remplacer les sélecteurs cachés par ceux de la barre
   latérale, des onglets, du panneau d'options et de la barre de l'objet tels qu'ils existent (`SideBar.tsx`,
   `TabsBar.tsx`, `OptionsPanel.tsx`, `SelectionRow.tsx` : lire leur classe racine). Ne pas cacher les avis.
6. Preuve :
   `cd <worktree> && pnpm --filter @roomboard/web exec vitest run src/ui/ClassToolsSheet.test.tsx src/ui/App.test.tsx 2>&1 | tail -15`
   (0 `FAIL`, nouveaux noms présents en `--reporter=verbose`), puis la suite entière
   `cd <worktree> && pnpm -r test 2>&1 | tail -20` (0 `FAIL`), puis
   `cd <worktree>/apps/web && pnpm exec tsc --noEmit 2>&1 | grep -c "error TS"` → `0`, puis
   `cd <worktree> && grep -n "48px" apps/web/src/ui/rb.css | wc -l` égal au nombre d'avant la tâche.
7. Commit : fichiers un par un, message `feat(ui): class tools sheet, presentation mode wiring and styles` + `Co-Authored-By`.

**Interdits.** Toucher `Toolbar.tsx`, `MenuBar.tsx`, `HelpPanel.tsx`, `ProfileEditor.tsx`, `SideBar.tsx`, `TabsBar.tsx`,
`Island.tsx`, `island-place.ts`, `SelectionRow.tsx`, `main.ts:438-447` (ordre des écouteurs) ; `48px` en dur ; cacher
les avis en présentation.

**Terminé quand** la suite entière est verte, `tsc` 0 erreur, aucun `48px` ajouté, et le rapport donne les lignes
`Réutilisation :` (MenuBar `placeMenu`, App `Panel`, item-state et icons, keys `appShortcut`, toolbar-host, pages du
moteur).

---

### Tâche T8 — Essai navigateur S1 à S6, `--e2e` et captures
<a id="tache-t8"></a>

**Objectif.** Jouer S1 à S6 dans Chromium (1 280 × 900, `deviceScaleFactor` 2), au doigt (`touch` par le protocole du
navigateur) puis au clavier ; ajouter l'essai à la liste `--e2e` ; écrire les captures 2x.

**Fichiers.** Créer `scripts/essais/oh12-outils-classe-navigateur.mjs` et les captures
`docs/design/captures/outils-de-classe/{planche,petite-barre,encre}.png`. Modifier `scripts/verifier.sh` (`:119-190`,
liste `--e2e`).

**Interfaces.**
- Réutilise : `scripts/essais/gestes.mjs:46` (`touchDrag`), `:76` (`tapAt`), `:110` (`pixelAt`), `:125` (`saved`), `:132` (`readState`) ; `commun.mjs:103` (`item`), `:140` (`islandBoxes`) ; `nettete.mjs` — import, jamais de copie (et aussi `newPage`, `attr`, `waitAttr`, `opt` de `gestes.mjs` ; `Echec`, `loadPlaywright`, `serve`, `frames`, `clashes`, `stageBox` de `commun.mjs` ; `pixelsOf`, `edgeRow` de `nettete.mjs`).
- Lit : `#stage[data-tool]`, `#stage[data-version]`, `#stage[data-page]` (« n/N »), `#stage[data-elements]`,
  `button[data-item="…"]`, `[data-class-tools]`, `[data-class-tool="…"]`, `[data-option="ink"] [data-option-value="…"]`,
  `.rb-layout[data-mode]`, `[data-present-bar]`, `[data-present-item="…"]`, `[data-present-band]`.

**Contraintes (recopiées).** G1 doigt d'abord (`Input.dispatchTouchEvent`), clavier ensuite · G4 tailles Wasm avant et
après identiques (mesure au rapport) · G5 les autres essais de la liste `--e2e` inchangés ; `design-l2-navigateur.mjs`
(`apart`, `clashes`) et `c1-profils-navigateur.mjs` à garder verts · G9 · G11 · G12. Aucune option de capture dans la
ligne de `verifier.sh` (un `--e2e` ne réécrit jamais une capture commitée). La couche vive se lit par capture
(`pixelAt`), pas sur `#scene`.

**Squelette à écrire** (structure de `scripts/essais/gomme-objets-navigateur.mjs:1-60` et sa fin) :
```js
#!/usr/bin/env node
// OH12 : outils de classe (cadrage docs/plans/oh12-outils-classe-cadrage.md, § 6, S1 à S6). Application construite
// servie en local, Chromium sans tête, 1 280 × 900, `deviceScaleFactor` 2 ; au doigt (CDP touch) d'abord, au clavier
// ensuite. Éléments lus par `roomboard state` (gestes.mjs, `saved`). `--captures <dossier>` : captures 2x.
// Code de sortie : 0 réussi, 1 échec, 2 outil absent.
// Usage : node scripts/essais/oh12-outils-classe-navigateur.mjs [--dist <build>] [--captures <dossier>]
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Echec, clashes, frames, islandBoxes, item, loadPlaywright, serve, stageBox } from "./commun.mjs";
import { attr, newPage, opt, pixelAt, saved, tapAt, touchDrag, waitAttr } from "./gestes.mjs";
import { edgeRow, pixelsOf } from "./nettete.mjs";

const argv = process.argv.slice(2);
const flag = (name) => { const i = argv.indexOf(name); return i < 0 ? undefined : argv[i + 1]; };
const dist = flag("--dist");
const captures = flag("--captures");
const pw = await loadPlaywright();
if (!pw) { console.error("Playwright absent (cache npx)"); process.exit(2); }
if (captures) mkdirSync(captures, { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), "oh12-"));
const server = await serve(dist ? { dist } : {});
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await pw.chromium.launch({ args: ["--no-sandbox", "--disable-lcd-text", "--force-color-profile=srgb"] });
let failed = false;
const check = (cond, msg) => { if (!cond) throw new Echec(`échec — ${msg}`); console.log(`ok — ${msg}`); };
const lire = (label, v) => console.log(`lu — ${label}=${v}`);
const center = async (page, sel) => { const b = await page.locator(sel).first().boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
const tap = async (page, sel) => tapAt(page, ...(await center(page, sel)));
const red = ([r, g, b]) => r > 180 && g < 120 && b < 120;
const shot = async (page, sel, name) => { if (captures) await page.locator(sel).screenshot({ path: join(captures, `${name}.png`) }); };

async function scenario(name, run) {
  const s = await newPage(browser, base, { scale: 2 });
  try {
    await run(s);
    check(s.errors.length === 0, `${name} : aucune erreur dans la page${s.errors.length ? ` (${s.errors.join(" | ")})` : ""}`);
  } finally {
    await s.ctx.close();
  }
}

try {
  await scenario("S1", async ({ page }) => {
    await tap(page, item("class-tools"));
    check(await page.locator("[data-class-tools]").count() === 1, "S1 : la planche s'ouvre au doigt");
    const tiles = page.locator("[data-class-tool]");
    check((await tiles.count()) === 3, "S1 : trois vignettes");
    const box = await tiles.first().boundingBox();
    lire("vignette", `${box.width}x${box.height}`);
    check(Math.round(box.width) === 120 && Math.round(box.height) === 120, "S1 : vignettes de 120 px");
    check((await tiles.nth(1).textContent()).includes("l'encre qui s'efface seule"), "S1 : sous-texte du stylo éphémère");
    await shot(page, "[data-class-tools]", "planche");
    await tapAt(page, 1100, 450);
    check(await page.locator("[data-class-tools]").count() === 0, "S1 : tap hors : fermée");
    await tap(page, item("class-tools"));
    await tap(page, '[data-class-tool="laser"]');
    await waitAttr(page, "data-tool", "laser");
    check(await page.locator("[data-class-tools]").count() === 0, "S1 : Pointeur laser choisi, planche fermée");
    await page.keyboard.press("Control+Shift+O");
    check(await page.evaluate(() => document.activeElement?.getAttribute("data-class-tool")) === "laser", "S1 : Ctrl+Maj+O, focus sur la 1re vignette");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    check(await page.evaluate(() => document.activeElement?.getAttribute("data-class-tool")) === "present", "S1 : →, → : Présenter");
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("Enter");
    await waitAttr(page, "data-tool", "pen");
    check((await page.getAttribute(item("pen"), "aria-label")) === "Stylo éphémère", "S1 : ← puis Entrée : stylo éphémère choisi");
    await page.keyboard.press("Control+Shift+O");
    await page.keyboard.press("Escape");
    check(await page.locator("[data-class-tools]").count() === 0, "S1 : Échap : fermée");
    check(await page.evaluate(() => document.activeElement?.getAttribute("data-item")) === "class-tools", "S1 : focus rendu au bouton");
    const boxes = await islandBoxes(page);
    check(clashes(boxes).length === 0, "S1 : aucun îlot ne se chevauche");
    // Éditeur de profil : suivre le parcours de c1-profils-navigateur.mjs (ajouter « Pointeur laser » à la barre
    // `outils`, enregistrer, recharger : button[data-item="laser"] présent ; la barre d'annotation ne le propose pas).
  });

  await scenario("S2", async ({ page, cdp }) => {
    const version = await attr(page, "data-version");
    await page.keyboard.press("k");
    await waitAttr(page, "data-tool", "laser");
    await touchDrag(page, cdp, [300, 400], [600, 400], { hold: true }).then(async (end) => {
      check(red(await pixelAt(page, 450, 400)), "S2 : du rouge sous le trait aussitôt");
      await end?.();
    });
    await page.waitForTimeout(1500);
    check(!red(await pixelAt(page, 450, 400)), "S2 : plus aucun rouge 1,5 s après");
    check((await attr(page, "data-version")) === version, "S2 : data-version inchangé");
    check(await page.locator(`${item("undo")}[disabled], ${item("undo")}[aria-disabled="true"]`).count() > 0, "S2 : Annuler grisé");
    const { elements } = await saved(page, tmp, "s2.roomboard");
    check(elements.length === 0, "S2 : fichier relu : aucun élément");
  });

  // S3 à S6 : même forme, une ligne `check` par phrase du cadrage § 6 (S3 : P, Tab jusqu'à [data-option="ink"],
  // opt("ink", "fade"), opt("ink", "3"), nom « Stylo éphémère », trait visible à 1 s et effacé à 4,5 s, « Au trait
  // suivant » avec traits A et B, doigt tenu + Ctrl+S + relâché → 0 trait et data-version inchangé, changement de
  // page → plus rien, « Reste » → 1 élément ; S4 : Ctrl+M deux fois pour 3 pages, retour page 1, planche → Présenter,
  // data-mode=present, islandBoxes vide, document.fullscreenElement non nul (sinon `lu — repli=sans plein écran`),
  // balayages (touchDrag [900,450]→[500,450] puis l'inverse, lus sur data-page), tap dans la bande basse, 5 boutons
  // ≥ 48 px (lus par boundingBox), laser au doigt, retour au balayage, Quitter ; S5 : Ctrl+Shift+Enter, →, Espace,
  // PageDown, → sur la dernière (data-page « 3/3 »), ←, ↑, PageUp, Tab (focus dans [data-present-bar]), K, Échap ;
  // S6 : « ? » ouvre l'Aide, textes « Outils de classe », « Ctrl+Maj+O », « Pointeur laser », « K », groupe
  // « Présenter », « Stylo éphémère », « F5 dans l'application » ; captures petite-barre et encre ; netteté § 10 par
  // pixelsOf + edgeRow sur l'icône d'une vignette et sur `toolbox` dans l'îlot).
} catch (e) {
  failed = true;
  console.error(e instanceof Echec ? e.message : e);
} finally {
  await browser.close();
  server.close();
  rmSync(tmp, { recursive: true, force: true });
}
console.log(failed ? "oh12-outils-classe : ÉCHEC" : "oh12-outils-classe : OK");
process.exit(failed ? 1 : 0);
```
Le bloc S3 à S6 n'est pas un « à compléter » : chaque phrase de S3 à S6 (cadrage § 6, l. 300-303) devient une ligne
`check(…, "S<n> : <phrase>")` avec les sélecteurs listés ci-dessus. Avant d'écrire, lire les signatures exactes de
`tapAt`, `touchDrag` (`hold` rend-il une fonction `end` ?), `pixelAt` (coordonnées de la page ou de la scène ?) dans
`gestes.mjs:46-125`, et le parcours de l'éditeur de profil dans `c1-profils-navigateur.mjs` ; adapter les appels, pas
les contrôles.

**Étapes.**
1. Construire l'app : `cd <worktree> && pnpm --filter @roomboard/web build 2>&1 | tail -5` (aucun `error`).
2. Mesurer les tailles Wasm avant (sur la base) et après :
   `cd <worktree> && find apps/web/dist -name "*.wasm" -exec stat -c '%s %n' {} + | sort -k2` ; la référence « avant »
   est la dernière mesure de `docs/essais/taille-wasm.md` (base `0f7cc393`, aucun code Rust touché depuis :
   `git -C <worktree> diff --stat 0f7cc393 -- crates/` vide) ; noter les deux colonnes au rapport (identiques attendues).
3. Écrire l'essai ; le jouer seul (commande bornée) :
   `cd <worktree> && timeout 900 node scripts/essais/oh12-outils-classe-navigateur.mjs --captures docs/design/captures/outils-de-classe 2>&1 | tail -60`
   Attendu : dernière ligne `oh12-outils-classe : OK`, ≥ 30 lignes `ok —`, aucune `échec —`, code de sortie 0
   (`echo $?` → `0`), trois fichiers PNG dans `docs/design/captures/outils-de-classe/`.
4. Rejouer sans captures (forme de `verifier.sh`) : même commande sans `--captures` ; même attendu.
5. `scripts/verifier.sh` : dans le bloc `if [ "$E2E" = 1 ]`, après `node scripts/essais/restes-og23-navigateur.mjs`
   (`:184`), ajouter :
   ```sh
     node scripts/essais/oh12-outils-classe-navigateur.mjs
     echo "OH12 outils de classe : OK"
   ```
6. Garder verts (essais voisins de la zone touchée) :
   `cd <worktree> && timeout 900 node scripts/essais/design-l2-navigateur.mjs 2>&1 | tail -5` et
   `timeout 900 node scripts/essais/c1-profils-navigateur.mjs 2>&1 | tail -5` : dernière ligne `… : OK`.
7. Preuve visuelle : lectures d'abord (lignes `lu — vignette=120x120`, tailles des 5 boutons, `data-mode=present`),
   puis décrire au rapport les trois captures (planche : 3 vignettes, icônes nettes ; petite barre : 5 boutons ;
   section « Encre » : deux rangées).
8. Commit : `git add scripts/essais/oh12-outils-classe-navigateur.mjs scripts/verifier.sh docs/design/captures/outils-de-classe/planche.png docs/design/captures/outils-de-classe/petite-barre.png docs/design/captures/outils-de-classe/encre.png`,
   message `test(e2e): class tools browser trial S1-S6 with 2x captures` + `Co-Authored-By`, auteur `jejeasterix`.

**Interdits.** Copier une fonction de `gestes.mjs`, `commun.mjs` ou `nettete.mjs` ; une option de capture dans
`verifier.sh` ; jouer F5 dans le navigateur (DA-5) ; modifier un autre essai.

**Terminé quand** l'essai seul affiche `oh12-outils-classe : OK` (code 0), la ligne est dans la liste `--e2e`, les trois
captures existent, les deux essais voisins restent verts, et le rapport donne les tailles Wasm avant et après et la
ligne `Réutilisation : appelé gestes.mjs, commun.mjs, nettete.mjs`.

---

## Relecture du plan (par l'auteur)

- Couverture du cadrage : décisions #1 à #38 portées (#3, #7, #8, #15, #35, #36 : T3, T4 ; #4, #12 à #23 : T1, T5 ;
  #5, #22, #24 : T1, T4, T6, T7 ; #9, #10 : T7 ; #25 à #34 : T2, T6, T7 ; #37 : G4 ; #38 : T8).
- Carte d'impact « touché » : chaque entrée est dans les fichiers touchés d'une tâche (`OptionsPanel.tsx` : T6 ;
  `capabilities/default.json` : T2 ; `THIRD_PARTY_NOTICES.md` : T1 ; `main.ts` : T7).
- Effets de bord : îlot et profil simple (T4, `toolbar-profiles.test.ts`) ; catalogue (T4, `profile-edit.test.ts`) ; nom
  et icône du Stylo (T4, `item-state.test.ts`) ; section « Encre » absente d'un trait (T6, `tool-options.test.ts`) ;
  touches (T3, `keys.test.ts`, `shortcuts.test.ts`) ; Échap partagé (T3) ; boucle qui s'arrête (T5, `engine.test.ts`,
  `zone-s6-banc.test.ts`) ; permission de la coque (T2, `coque_c16.rs`, `lib.rs:402`).
- Modules à réutiliser : les 22 lignes de la liste du cadrage (§ 3, « Modules à réutiliser ou à étendre ») apparaissent
  en 31 lignes `Réutilise :` (T1 : 3, T2 : 6, T3 : 3, T4 : 4, T5 : 4, T6 : 4, T7 : 6, T8 : 1 ; certaines servent deux
  tâches : `toolbar-host`, `item-state`/`icons`, `keys`, `renderer`, `item-style`, pages du moteur).
- Noms cohérents : `FadingInk`, `FadeDelay`, `InkFade`, `FullscreenPort`, `Presenter`, `PresentEngine`, `CLASS_TOOLS`,
  `ephemeralFade`, `ClassToolsSheetProps`, `PresentLayerProps`, ids `laser`, `class-tools`, `ephemeral-pen`, `present`,
  `sep-classe`, `tool-laser`, `present-next|prev|bar|exit`.
- Hors du plan, essais de plateforme (H2-1, H2-11) : PC et Mac, hors des tests de la VM.
