# oh16-ecrire-plus-vite — Plan d'exécution (Note, Redresser les formes, Convertir en forme)

> Exécution : étage 3 de nouvelle-feature — l'orchestrateur lit la table, une tâche = sa section.

**But** : une Note (rectangle coloré dont le texte se réduit pour tenir) posée au doigt ou par Maj+N, et « Redresser les
formes » / « Convertir en forme » qui changent un rond, un rectangle, un triangle ou une flèche tracés au stylo en vraie
forme, `Ctrl+Z` rendant le trait.

**Architecture** : reconnaissance TypeScript pure (`engine/straighten.ts`, DA-1) ; remplacement en une étape `runAll`
(DA-4) ; la Note est un `rect` à `label` (DA-2), reconnue par son couple fond / trait (`isNote`, DA-3) ; aucune ligne Rust.

**Spec** : `docs/plans/oh16-ecrire-plus-vite-cadrage.md`

Dépôt : `/home/adminjd/.cache/tmp/oh16-roomboard` (worktree partagé, branche `feat/oh16-ecrire-plus-vite`).
Toutes les commandes : `cd /home/adminjd/.cache/tmp/oh16-roomboard && …`.

| id | titre | dépend de | fichiers touchés | worktree | subagent | preuve | scénario | section |
|----|-------|-----------|------------------|----------|----------|--------|----------|---------|
| T1 | Reconnaissance et jeu de 29 traits | — | apps/web/src/engine/straighten.ts (neuf), apps/web/src/engine/straighten-traits.ts (neuf), apps/web/src/engine/straighten.test.ts (neuf), apps/web/src/engine/tools/compose.ts, apps/web/src/engine/tools/compose.test.ts | (partagé) | implementeur-tdd | `straighten.test.ts` ≥ 60 tests dont `T01 au relâché`, `T29 par Convertir` ; `compose.test.ts`, `closed-ring.test.ts`, `polygon.test.ts`, `angles.test.ts` verts | S5 | #tache-t1 |
| T2 | Redresser au relâché (Stylo) | T1, T4 | apps/web/src/engine/item-style.ts, apps/web/src/engine/item-style.test.ts, apps/web/src/engine/tools/pen.ts, apps/web/src/engine/tools/pen.test.ts, apps/web/src/engine/tools/tool.ts, apps/web/src/engine/engine.ts, apps/web/src/engine/engine.test.ts | (partagé) | concepteur-critique | `pen.test.ts` ≥ 1 test `OH16 redresser` ; `engine.test.ts` ≥ 1 test `OH16 S3` ; `item-style.test.ts` ≥ 1 test `OH16` ; `eraser.test.ts` vert | S3 | #tache-t2 |
| T3 | Convertir en forme (moteur, Alt+Maj+F, barre de l'élément) | T1, T2 | apps/web/src/engine/engine.ts, apps/web/src/engine/engine.test.ts, apps/web/src/engine/input/keys.ts, apps/web/src/engine/input/keys.test.ts, apps/web/src/ui/object-bar.ts, apps/web/src/ui/object-bar.test.ts, apps/web/src/ui/item-state.ts, apps/web/src/app/toolbar-host.ts, apps/web/src/app/workspace.ts, apps/web/src/ui/App.tsx, apps/web/src/ui/icons.ts, apps/web/src/ui/icons.test.ts, THIRD_PARTY_NOTICES.md, apps/web/src/ui/shortcuts.ts, apps/web/src/ui/shortcuts.test.ts | (partagé) | concepteur-critique | `engine.test.ts` ≥ 1 test `OH16 S4` ; `keys.test.ts` ≥ 1 test `toShapeKey` ; `object-bar.test.ts` ≥ 1 test `OH16` ; `icons.test.ts`, `shortcuts.test.ts` verts | S4 | #tache-t3 |
| T4 | Note : `isNote`, `noteLabelSize`, écran et export | — | apps/web/src/core/shape-label.ts, apps/web/src/core/shape-label.test.ts, apps/web/src/engine/render/canvas2d.ts, apps/web/src/engine/render/canvas2d.test.ts, apps/web/src/app/board-io.ts, apps/web/src/app/board-io.test.ts | (partagé) | implementeur-tdd | `shape-label.test.ts` ≥ 1 test `isNote` ; `canvas2d.test.ts` ≥ 1 test `note : texte réduit` ; `board-io.test.ts` ≥ 1 test `note : texte réduit exporté` ; `texte de forme exporté` vert | S2 | #tache-t4 |
| T5 | Écriture d'une note à sa taille réduite (`fit`) | T4 | apps/web/src/engine/tools/text.ts, apps/web/src/engine/tools/text.test.ts, apps/web/src/app/text-editor.ts, apps/web/src/app/text-editor.test.ts, apps/web/src/app/board-session.ts | (partagé) | implementeur-tdd | `text.test.ts` ≥ 1 test `OH16 fit` ; `text-editor.test.ts` ≥ 1 test `OH16 fit` | S2 | #tache-t5 |
| T6 | Outil Note (tap, glisser, Maj+N, Entrée, Échap) | T2, T3, T5 | apps/web/src/engine/input/gesture.ts, apps/web/src/engine/tools/shape.ts, apps/web/src/engine/tools/shape.test.ts, apps/web/src/engine/tools/tool.ts, apps/web/src/engine/engine.ts, apps/web/src/engine/engine.test.ts, apps/web/src/engine/input/keys.ts, apps/web/src/engine/input/keys.test.ts, apps/web/src/app/board-session.ts | (partagé) | implementeur-tdd | `shape.test.ts` ≥ 1 test `OH16 note` ; `engine.test.ts` ≥ 1 test `OH16 S2 clavier` ; `keys.test.ts` ≥ 1 test `noteKey` | S1, S2 | #tache-t6 |
| T7 | Panneau d'options : « Redresser les formes » et couleur de note | T2 | apps/web/src/ui/tool-options.ts, apps/web/src/ui/OptionsPanel.tsx, apps/web/src/ui/OptionsPanel.test.tsx, apps/web/src/ui/rb.css, apps/web/src/ui/tool-options.test.ts | (partagé) | implementeur-tdd | `OptionsPanel.test.tsx` ≥ 2 tests `OH16` | S1, S3 | #tache-t7 |
| T8 | Registre, icône, raccourcis, Aide | T3, T6 | apps/web/src/toolbar.ts, apps/web/src/toolbar.test.ts, apps/web/src/class-tools.ts, apps/web/src/class-tools.test.ts, apps/web/src/ui/ClassToolsSheet.test.tsx, apps/web/src/ui/icons.ts, apps/web/src/ui/icons.test.ts, THIRD_PARTY_NOTICES.md, apps/web/src/ui/shortcuts.ts, apps/web/src/ui/shortcuts.test.ts, apps/web/src/ui/HelpPanel.tsx, apps/web/src/ui/HelpPanel.test.tsx, scripts/essais/oh12-outils-classe-navigateur.mjs, scripts/essais/oh14-le-temps-navigateur.mjs, scripts/essais/oh15-le-hasard-navigateur.mjs | (partagé) | implementeur-tdd | `class-tools.test.ts` ≥ 1 test `OH16` ; `HelpPanel.test.tsx` ≥ 1 test `OH16` ; `shortcuts.test.ts`, `ClassToolsSheet.test.tsx`, `icons.test.ts`, `vocabulaire.test.ts` verts | S1 | #tache-t8 |
| T9 | Essai navigateur, branchement e2e, captures 2x | T1, T2, T3, T4, T5, T6, T7, T8 | scripts/essais/oh16-ecrire-plus-vite-navigateur.mjs (neuf), scripts/verifier.sh, docs/design/captures/outils-de-classe/ecrire-plus-vite/ (neuf) | (partagé) | implementeur-tdd | `node scripts/essais/oh16-ecrire-plus-vite-navigateur.mjs` → `oh16-ecrire-plus-vite : OK`, ≥ 6 lignes `ok — S5` ; `git diff --stat origin/main -- crates/` vide | S1, S2, S3, S4, S5 | #tache-t9 |

**Ordre d'exécution retenu (relecture du plan, tour 1)** : en série dans le worktree partagé — T1, T4, T2, T5, T3, T7, T6, T8, T9 — car deux agents ne travaillent jamais dans le même dossier et le test rouge d'une tâche fausserait le `tsc` de l'autre. Inventaires ajoutés (allongement mécanique, G1) : `tool-options.test.ts:17,164,167` (T7), `toolbar.test.ts:189` (T8), `item-style.test.ts:20` (T2). Ancienne proposition de vagues : V1 = T1 ∥ T4 ; V2 = T2 ∥ T5 ; V3 = T3 ∥ T7 ; V4 = T6 ;
V5 = T8 ; V6 = T9.

## Global Constraints

- G1 TDD : test rouge d'abord. Aucun test désactivé, sauté, ni seuil changé. Les essais existants restent verts sans être
  réécrits sur le fond ; seuls les inventaires s'allongent (`class-tools.test.ts:58`, `ClassToolsSheet.test.tsx:40`, et
  ceux que ce plan nomme dans la tâche qui les touche, faute de quoi la suite rougit).
- G2 Zéro ligne sous `crates/` (preuve : `git diff --stat origin/main -- crates/` vide).
- G3 Vocabulaire à l'écran sans terme technique ; noms « Note », « Redresser les formes », « Convertir en forme »,
  message « Aucune forme reconnue : le trait reste un trait. ». Tactile d'abord (cibles ≥ 48 px, pointeur, jamais de
  glisser HTML5), clavier ensuite ; chaque geste a sa touche, écrite dans l'Aide (`?`).
- G4 Design : jetons de `docs/design/charte.md`, icônes Lucide trait 1,5 (`ICON_VIEWBOX`).
- G5 Commits : auteur `jejeasterix <jejeasterix@users.noreply.github.com>`, messages en anglais terminés par
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; fichiers ajoutés un par un (jamais `git add -A`/`.`,
  jamais `commit -a`).
- G6 Tests bornés : un fichier `cd apps/web && npx vitest run <fichier> 2>&1 | tail -20` ; suite complète seulement par
  `node ~/.claude/scripts/vm/suite-vm.cjs -- <commande>` ; types `npx tsc --noEmit -p apps/web 2>&1 | tail -20`. Builds
  lourds en `nice -n 19`, `CARGO_BUILD_JOBS=2`. Jamais `tauri build`.
- G7 Pas de nouvelle dépendance.
- G8 CLI : rien à changer (D23) ; `node scripts/essais/cli-essai.mjs` doit rester `CLI : OK`.

## Review Focus

1. Trait choisi dans un groupe, logé dans une case, ou porteur d'un lien : « Convertir en forme » le laisse tel quel
   (sinon le groupe se coupe, la case ou le lien se perdent) → test `OH16 convert : groupe, case, lien gardés` (T3).
2. Trait tracé le long d'un instrument (règle, compas) avec la case cochée : jamais redressé (un cercle au compas
   resterait un trait) → test `OH16 redresser : trait guidé jamais redressé` (T2, découle de D17).
3. Refus du cœur au milieu du remplacement : rien n'est perdu (ajout avant suppression) → test `OH16 refus : le trait
   reste` (T1, découle de D16/DA-4).
4. Rectangle ordinaire coloré au hasard, Monnaie : texte toujours à 24 (effet de bord 1 de la carte d'impact) → tests
   `Monnaie et rectangle ordinaire : texte à 24` (T4) et `rectangle ordinaire : 24` (T4).
5. Note vide, puis note dont on efface tout le texte : taille 24, aucune erreur (`noteLabelSize("")`) → test
   `noteLabelSize : vide → 24` (T4).

## Décisions prises par ce plan (écart écrit au cadrage)

- P1 (D16, DA-4) : l'ordre du lot devient **[AddShape…, Delete, Restack]** (et non Delete d'abord) : `commit` ne défait
  pas un lot refusé au milieu (`engine.ts:1428-1430`) ; ajout d'abord, un refus n'écrit rien (précédent `replaceElement`,
  `engine.ts:1555-1558`). `Delete` rend `ids: []` (`crates/roomboard-core/src/commands.rs:2317-2322`) : la fonction de
  `Restack` lit l'id de la forme. Même rang final.
- P2 (§ 6 bis) : seuils d'ellipse resserrés à **moyenne ≤ 0,07, maximum ≤ 0,20** (pentagone T23 mesuré 0,093 / 0,22) ;
  « fermé » = plus court écart entre premier et dernier quart (T02 qui dépasse mesurait 0,217 en début-fin) ; un
  polygone à côtés droits refusé (losange, pentagone, étoile, penché) reste un trait sans essai d'ellipse ; inclinaison
  moyenne par angles quadruplés (le losange T27 donnait +44°/−44° → 0°). Prototype : 58/58 sur le jeu ; sous bruit
  ajouté, les seuls écarts vont vers « trait » (jamais une fausse forme) ; 0,13 ms par trait.
- P3 : le redressement au relâché ne vaut que pour un geste `end` (pas `cancel`), ni pour un trait guidé (Review Focus 2).
- P4 : l'action de la barre passe par `app/workspace.ts` (`selection`, `:1237`), pas `App.tsx` (relais générique, aucune
  ligne attendue).

---

### Tâche T1 — Reconnaissance et jeu de 29 traits
<a id="tache-t1"></a>

**Objectif** : module pur `engine/straighten.ts` (`recognizeStroke`, `straightenCommands`) et jeu de 29 traits à graine
fixe ; `closedRingCommands` sorti de `addClosedRing`. Scénario S5.

**Fichiers** : créer `apps/web/src/engine/straighten.ts`, `apps/web/src/engine/straighten-traits.ts`,
`apps/web/src/engine/straighten.test.ts` ; modifier `apps/web/src/engine/tools/compose.ts:43-50` et
`apps/web/src/engine/tools/compose.test.ts` (un test ajouté).

**Prototype vérifié** (hors dépôt, 58/58 au jeu, vitest) : `/home/adminjd/.cache/tmp/oh16-proto-reconnaissance/`
(`straighten.ts`, `straighten-traits.ts`, `straighten.test.ts`, `robust.test.ts`). Le code ci-dessous en est la copie
exacte ; seuls les imports réels (`../core/api`, `../core/look`, `./tools/angles`, `./tools/compose`) remplacent les
bouchons du prototype. **À revoir** : non joué dans le dépôt (types stricts de `Command`, `opacityLook` réel,
`vertexAngles` réel) ; la première exécution de `tsc` le dira.

**Interfaces**
- Produit : `recognizeStroke(points: readonly number[], opts: RecognizeOpts): Straightened | null` ;
  `straightenCommands(stroke: StrokeToReplace, s: Straightened): RunItem[]` ;
  `type RunItem = Command | ((created: readonly string[]) => Command)` ;
  `interface StrokeToReplace { id: string; page: string; style: StrokeStyle; look?: Look; rank: number }` ;
  constantes `AUTO_MIN_PX = 80`, `AUTO_MIN_SIDE_PX = 24` ; `TRAITS: readonly Trait[]`, `seeded(seed)`,
  `type TraitOutcome`.
- Produit (compose.ts) : `closedRingCommands(page: string, ring: readonly Pt[], style: StrokeStyle, fill: string | null, look?: Look): [Command, (created: readonly string[]) => Command, (created: readonly string[]) => Command]`.
- Réutilise : `apps/web/src/engine/tools/angles.ts:54` — `vertexAngles(pts: readonly Pt[]): VertexAngle[]`.
- Réutilise : `apps/web/src/engine/tools/compose.ts:43` — `closedRingCommands(...)`, `addClosedRing` réécrit dessus.
- Réutilise : `core/api.ts` `Restack` — `{ type: "Restack", ids, to }` (rang lu par l'appelant).
- Module nouveau (aucun existant, cadrage § 3) : `engine/straighten.ts`.
- Le rapport de la tâche porte : `Réutilisation : appelé vertexAngles, closedRingCommands` ou `Réutilisation : écart — <pourquoi>`.

**Contraintes** (recopiées) : G1, G2, G5, G6, G7 ; module sans DOM ni cœur (DA-1).

**Interdits** : aucun fichier sous `crates/` ; aucune bibliothèque de reconnaissance ; ne pas changer un attendu du jeu
pour faire passer un test (on ajuste un seuil, et on l'écrit dans le commentaire de la constante, seulement si les 29
restent corrects).

**Terminé quand** : les 60 tests au moins de `straighten.test.ts` passent, `compose.test.ts`, `closed-ring.test.ts`,
`polygon.test.ts`, `angles.test.ts` restent verts, `tsc` propre.

**Étapes**

- [ ] **0. Captures « avant »** (le build de `main` est encore dans `apps/web/dist`, construit le 05/12 à 07:54) :
  `test -d /home/adminjd/.cache/tmp/oh16-dist-main || cp -a /home/adminjd/.cache/tmp/oh16-roomboard/apps/web/dist /home/adminjd/.cache/tmp/oh16-dist-main`
  (T9 s'en sert pour `--phase avant`). Ne rien commiter.
- [ ] **1. Test rouge** : écrire `apps/web/src/engine/straighten.test.ts` :

```ts
import { describe, expect, it } from "vitest";
import { realCore } from "../test-support/real-core";
import { recognizeStroke, straightenCommands, type RunItem, type Straightened } from "./straighten";
import { TRAITS, type TraitOutcome } from "./straighten-traits";

function outcome(s: Straightened | null): TraitOutcome {
  if (s === null) return "trait";
  if (s.kind === "triangle") return "triangle";
  if (s.kind === "arrow") return "fleche";
  const even = Math.abs(s.box.x1 - s.box.x0 - (s.box.y1 - s.box.y0)) < 1e-9;
  if (s.kind === "ellipse") return even ? "ellipse-ronde" : "ellipse";
  return even ? "rectangle-carre" : "rectangle";
}

/** Joue un lot comme `Engine.runAll` : une commande refusée arrête la suite. */
function play(doc: ReturnType<typeof realCore.blank>, items: readonly RunItem[]): void {
  let created: readonly string[] = [];
  for (const it of items) {
    const c = doc.apply(typeof it === "function" ? it(created) : it);
    if (c.ids.length > 0) created = c.ids;
  }
}

describe("OH16 (S5) : jeu de 29 traits, § 6 bis", () => {
  it("29 traits, T01 à T29", () => {
    expect(TRAITS.map((t) => t.id)).toEqual(Array.from({ length: 29 }, (_, i) => `T${String(i + 1).padStart(2, "0")}`));
  });
  it.each(TRAITS.map((t) => [t.id, t] as const))("%s au relâché", (_id, t) => {
    expect(outcome(recognizeStroke(t.points, { minPx: 80, zoom: 1 }))).toBe(t.auto);
  });
  it.each(TRAITS.map((t) => [t.id, t] as const))("%s par Convertir", (_id, t) => {
    expect(outcome(recognizeStroke(t.points, { minPx: 0, zoom: 1 }))).toBe(t.convert);
  });
  it("T01 au zoom 0,25 (50 px d'écran) : reste un trait au relâché ; au zoom 0,5 : rond", () => {
    expect(recognizeStroke(TRAITS[0]!.points, { minPx: 80, zoom: 0.25 })).toBeNull();
    expect(outcome(recognizeStroke(TRAITS[0]!.points, { minPx: 80, zoom: 0.5 }))).toBe("ellipse-ronde");
  });
  it("trait trop court, point non fini : null", () => {
    expect(recognizeStroke([0, 0, 0.5, 1, 1, 0.5], { minPx: 0, zoom: 1 })).toBeNull();
    expect(recognizeStroke([0, 0, 0.5, NaN, 1, 0.5, 2, 2, 0.5, 3, 3, 0.5, 4, 4, 0.5, 5, 5, 0.5], { minPx: 0, zoom: 1 })).toBeNull();
  });
});

describe("OH16 (DA-4, P1) : commandes de remplacement", () => {
  it("rectangle : AddShape, Delete, Restack au rang du trait ; trait remplacé, rang gardé", () => {
    const doc = realCore.blank();
    const page = doc.pageIds()[0]!;
    const below = doc.apply({ type: "AddShape", page, shape: "rect", x0: 0, y0: 0, x1: 10, y1: 10, style: { color: "#000000", width: 2 }, fill: null }).ids[0]!;
    const t = TRAITS.find((x) => x.id === "T06")!;
    const id = doc.apply({ type: "CommitStroke", page, points: new Float32Array(t.points), style: { color: "#1e40af", width: 4 } }).ids[0]!;
    const above = doc.apply({ type: "AddShape", page, shape: "ellipse", x0: 0, y0: 0, x1: 10, y1: 10, style: { color: "#000000", width: 2 }, fill: null }).ids[0]!;
    const s = recognizeStroke(t.points, { minPx: 0, zoom: 1 })!;
    const items = straightenCommands({ id, page, style: { color: "#1e40af", width: 4 }, rank: 1 }, s);
    expect(items.map((x) => (typeof x === "function" ? "fn" : x.type))).toEqual(["AddShape", "Delete", "fn"]);
    play(doc, items);
    const ids = doc.elementIds(page);
    expect(ids).toHaveLength(3);
    expect([ids[0], ids[2]]).toEqual([below, above]);
    const made = doc.element(ids[1]!);
    expect(made?.kind === "shape" && made.shape.shape).toBe("rect");
    expect(made?.kind === "shape" && made.shape.fill).toBeNull();
    expect(made?.style).toEqual({ color: "#1e40af", width: 4 });
  });
  it("triangle : ligne fermée de 3 sommets (AddShape, ShapeToPolygon, SetLinePoints, Delete, Restack)", () => {
    const doc = realCore.blank();
    const page = doc.pageIds()[0]!;
    const t = TRAITS.find((x) => x.id === "T09")!;
    const id = doc.apply({ type: "CommitStroke", page, points: new Float32Array(t.points), style: { color: "#000000", width: 4 } }).ids[0]!;
    play(doc, straightenCommands({ id, page, style: { color: "#000000", width: 4 }, rank: 0 }, recognizeStroke(t.points, { minPx: 0, zoom: 1 })!));
    const v = doc.element(doc.elementIds(page)[0]!);
    expect(v?.kind === "shape" && v.shape.polygon).toBe(true);
    expect(v?.kind === "shape" && (v.shape.points?.length ?? 0) / 2).toBe(3);
  });
  it("flèche : AddShape arrow de la queue à la pointe ; opacité du trait gardée", () => {
    const t = TRAITS.find((x) => x.id === "T12")!;
    const s = recognizeStroke(t.points, { minPx: 0, zoom: 1 })!;
    const items = straightenCommands({ id: "s", page: "p", style: { color: "#000000", width: 4 }, look: { opacity: 50 }, rank: 0 }, s);
    const add = items[0] as Extract<RunItem, { type: "AddShape" }>;
    expect(add).toMatchObject({ type: "AddShape", shape: "arrow", fill: null, look: { opacity: 50 } });
    expect(add.x0).toBeLessThan(add.x1);
  });
  it("OH16 refus : le trait reste (ajout refusé avant toute suppression)", () => {
    const doc = realCore.blank();
    const page = doc.pageIds()[0]!;
    const t = TRAITS.find((x) => x.id === "T06")!;
    const id = doc.apply({ type: "CommitStroke", page, points: new Float32Array(t.points), style: { color: "#000000", width: 4 } }).ids[0]!;
    const bad: Straightened = { kind: "rect", box: { x0: NaN, y0: 0, x1: 10, y1: 10 } };
    expect(() => play(doc, straightenCommands({ id, page, style: { color: "#000000", width: 4 }, rank: 0 }, bad))).toThrow();
    expect(doc.elementIds(page)).toEqual([id]);
  });
});
```

- [ ] **2. Rouge** : `cd apps/web && npx vitest run src/engine/straighten.test.ts 2>&1 | tail -20` → échec « Failed to
  resolve import "./straighten" ».
- [ ] **3. `compose.ts`** : remplacer `addClosedRing` (`compose.ts:304-312` du fichier lu, `:43-50` du cadrage) par :

```ts
/** OH16 (DA-4) : les trois commandes d'une ligne fermée (`AddShape rect` sur la boîte, `ShapeToPolygon`,
 *  `SetLinePoints`), les deux dernières fonctions de l'id créé : un extrait (`addClosedRing`) ou un lot `runAll`. */
export function closedRingCommands(page: string, ring: readonly Pt[], style: StrokeStyle, fill: string | null, look?: Look): [Command, (created: readonly string[]) => Command, (created: readonly string[]) => Command] {
  const [x0, y0, x1, y1] = ringBox(ring);
  return [
    { type: "AddShape", page, shape: "rect", x0, y0, x1, y1, style, fill, ...(look ? { look } : {}) },
    (c) => ({ type: "ShapeToPolygon", id: c[0] ?? "" }),
    (c) => ({ type: "SetLinePoints", id: c[0] ?? "", points: ring.flat(), start: null, end: null }),
  ];
}

/** Ligne fermée dans l'extrait ; id ou null. */
export function addClosedRing(add: Add, fp: string, ring: readonly Pt[], style: StrokeStyle, fill: string | null, look?: Look): string | null {
  const [first, toPolygon, setPoints] = closedRingCommands(fp, ring, style, fill, look);
  const id = add(first).ids[0];
  if (id === undefined) return null;
  add(toPolygon([id]));
  add(setPoints([id]));
  return id;
}
```
  Ajouter à `compose.test.ts` : `it("OH16 closedRingCommands : AddShape rect sur la boîte, puis ShapeToPolygon et SetLinePoints de l'id créé", …)`
  qui vérifie `closedRingCommands("p", [[0,0],[10,0],[0,10]], {color:"#000000",width:2}, null)[0]` égal à
  `{ type: "AddShape", page: "p", shape: "rect", x0: 0, y0: 0, x1: 10, y1: 10, style, fill: null }` et
  `[1](["X"])` égal à `{ type: "ShapeToPolygon", id: "X" }`.
- [ ] **4. `straighten-traits.ts`** : copier tel quel :

```ts
/**
 * OH16 (cadrage § 6 bis, S5) : jeu de 29 traits d'essai de « Redresser les formes », générés à graine fixe (mêmes points
 * à chaque essai). Triplets x, y, pression en unités de page, comme `l.all` du Stylo au relâché. Lu par
 * `straighten.test.ts` (attendus au relâché et par « Convertir en forme ») et par l'essai navigateur (6 traits rejoués).
 */
import type { Pt } from "../core/shapes";

/** Résultat lisible d'une reconnaissance : forme et variante, ou « trait » (rien de reconnu). */
export type TraitOutcome = "ellipse-ronde" | "ellipse" | "rectangle-carre" | "rectangle" | "triangle" | "fleche" | "trait";

export interface Trait {
  readonly id: string;
  readonly label: string;
  /** Triplets x, y, pression (0,5), unités de page. */
  readonly points: readonly number[];
  /** Au relâché (Stylo, case cochée, zoom 1). */
  readonly auto: TraitOutcome;
  /** Par « Convertir en forme » (aucune taille minimale). */
  readonly convert: TraitOutcome;
}

/** mulberry32 : pseudo-aléatoire à graine fixe. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const STEP = 4;
const JITTER = 1.5;

/** Points denses le long d'une ligne brisée (pas de 4 unités), bougé de ±1,5 unité : la main ne trace jamais droit. */
function trace(path: readonly Pt[], seed: number, jitter = JITTER): number[] {
  const rnd = seeded(seed);
  const out: number[] = [];
  const push = (x: number, y: number): void => {
    out.push(x + (rnd() * 2 - 1) * jitter, y + (rnd() * 2 - 1) * jitter, 0.5);
  };
  for (let i = 0; i + 1 < path.length; i++) {
    const [ax, ay] = path[i]!;
    const [bx, by] = path[i + 1]!;
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / STEP));
    for (let k = 0; k < n; k++) push(ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n);
  }
  const last = path[path.length - 1]!;
  push(last[0], last[1]);
  return out;
}

/** Arc d'ellipse (centre, demi-axes, départ, balayage signé en radians), en ligne brisée fine ; `wobble` : bruit radial. */
function arc(cx: number, cy: number, rx: number, ry: number, start: number, sweep: number, wobble?: (t: number) => number): Pt[] {
  const n = Math.max(8, Math.ceil((Math.abs(sweep) * Math.max(rx, ry)) / STEP));
  const out: Pt[] = [];
  for (let k = 0; k <= n; k++) {
    const t = start + (sweep * k) / n;
    const f = 1 + (wobble?.(t) ?? 0);
    out.push([cx + rx * f * Math.cos(t), cy + ry * f * Math.sin(t)]);
  }
  return out;
}

const rotate = (pts: readonly Pt[], deg: number, c: Pt): Pt[] => {
  const a = (deg * Math.PI) / 180;
  const [cos, sin] = [Math.cos(a), Math.sin(a)];
  return pts.map(([x, y]) => [c[0] + (x - c[0]) * cos - (y - c[1]) * sin, c[1] + (x - c[0]) * sin + (y - c[1]) * cos]);
};

/** Bruit lisse : trois sinusoïdes de phases tirées, amplitude totale `amp`. */
function smoothNoise(seed: number, amp: number): (t: number) => number {
  const rnd = seeded(seed);
  const ph = [rnd(), rnd(), rnd()].map((p) => p * 2 * Math.PI);
  return (t) => (amp / 3) * (Math.sin(3 * t + ph[0]!) + Math.sin(5 * t + ph[1]!) + Math.sin(7 * t + ph[2]!));
}

/** Rectangle de coin (x, y), parcouru depuis `from` (0 : coin haut gauche ; 0,5 : milieu du côté haut), sens horaire ou non. */
function rectPath(x: number, y: number, w: number, h: number, from: number, clockwise: boolean): Pt[] {
  const c: Pt[] = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
  const ring = clockwise ? c : [c[0]!, c[3]!, c[2]!, c[1]!];
  if (from === 0) return [...ring, ring[0]!];
  const a = ring[0]!;
  const b = ring[1]!;
  const mid: Pt = [a[0] + (b[0] - a[0]) * from, a[1] + (b[1] - a[1]) * from];
  return [mid, b, ring[2]!, ring[3]!, a, mid];
}

/** Carré à coins arrondis (rayon `r`), départ au milieu du côté haut, sens horaire. */
function roundedSquare(x: number, y: number, s: number, r: number): Pt[] {
  const q = Math.PI / 2;
  return [
    [x + s / 2, y],
    ...arc(x + s - r, y + r, r, r, -q, q),
    ...arc(x + s - r, y + s - r, r, r, 0, q),
    ...arc(x + r, y + s - r, r, r, q, q),
    ...arc(x + r, y + r, r, r, 2 * q, q),
    [x + s / 2, y],
  ];
}

/** Polygone régulier fermé (ou étoile : `inner` > 0), départ en haut. */
function regular(cx: number, cy: number, r: number, n: number, inner = 0): Pt[] {
  const out: Pt[] = [];
  const k = inner > 0 ? 2 * n : n;
  for (let i = 0; i <= k; i++) {
    const t = -Math.PI / 2 + (2 * Math.PI * i) / k;
    const rr = inner > 0 && i % 2 === 1 ? inner : r;
    out.push([cx + rr * Math.cos(t), cy + rr * Math.sin(t)]);
  }
  return out;
}

/** Flèche A→B, barbes de 25 % de la hampe à ±35° ; `closed` : pointe fermée A→B→C→D→B ; sinon A→B→C→B→D. */
function arrowPath(a: Pt, b: Pt, closed: boolean): Pt[] {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const back = Math.atan2(a[1] - b[1], a[0] - b[0]);
  const barb = (deg: number): Pt => {
    const t = back + (deg * Math.PI) / 180;
    return [b[0] + 0.25 * len * Math.cos(t), b[1] + 0.25 * len * Math.sin(t)];
  };
  const c = barb(35);
  const d = barb(-35);
  return closed ? [a, b, c, d, b] : [a, b, c, b, d];
}

const Q = Math.PI / 2;

function heart(cx: number, cy: number, k: number): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i <= 160; i++) {
    const t = (2 * Math.PI * i) / 160;
    const x = 16 * Math.sin(t) ** 3;
    const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    out.push([cx + k * x, cy - k * y]);
  }
  return out;
}

function spiral(cx: number, cy: number): Pt[] {
  const out: Pt[] = [];
  for (let t = 0; t <= 6 * Math.PI; t += 0.05) out.push([cx + (8 + 9 * t) * Math.cos(t), cy + (8 + 9 * t) * Math.sin(t)]);
  return out;
}

/** Boucles d'un « e » cursif répété (trochoïde) : trait ouvert qui se recoupe. */
function loops(x: number, y: number): Pt[] {
  const out: Pt[] = [];
  for (let t = 0; t <= 6 * Math.PI; t += 0.05) out.push([x + 22 * t - 40 * Math.sin(t), y + 40 * Math.cos(t)]);
  return out;
}

function sCurve(cx: number, cy: number, r: number): Pt[] {
  return [...arc(cx, cy - r, r, r, -0.2, -(3 * Q) - 0.4), ...arc(cx, cy + r, r, r, -Q, 3 * Q + 0.2)];
}

const T = (id: string, label: string, path: readonly Pt[], seed: number, auto: TraitOutcome, convert: TraitOutcome = auto, jitter = JITTER): Trait =>
  Object.freeze({ id, label, points: Object.freeze(trace(path, seed, jitter)), auto, convert });

/** Les 29 traits du cadrage (§ 6 bis) ; T01-T14 deviennent une forme, T15-T29 restent un trait (T25 : convertible). */
export const TRAITS: readonly Trait[] = Object.freeze([
  T("T01", "cercle propre Ø 200, départ en haut, sens horaire", arc(300, 300, 100, 100, -Q, 2 * Math.PI), 1, "ellipse-ronde"),
  T("T02", "cercle tremblé (bruit 4 %), fermeture qui dépasse de 10 %", arc(300, 300, 100, 100, 0.3, 2.2 * Math.PI, smoothNoise(2, 0.04)), 2, "ellipse-ronde"),
  T("T03", "ellipse 300 × 150", arc(300, 300, 150, 75, 0, 2 * Math.PI), 3, "ellipse"),
  T("T04", "cercle ouvert, écart 12 % du diamètre", arc(300, 300, 100, 100, -Q, 2 * Math.PI - 2 * Math.asin(0.12)), 4, "ellipse-ronde"),
  T("T05", "carré 200, coins arrondis (rayon 15 % du côté)", roundedSquare(200, 200, 200, 30), 5, "rectangle-carre"),
  T("T06", "rectangle 320 × 160", rectPath(100, 100, 320, 160, 0, true), 6, "rectangle"),
  T("T07", "rectangle sens inverse, départ au milieu d'un côté", rectPath(100, 100, 300, 180, 0.5, false), 7, "rectangle"),
  T("T08", "rectangle penché de 8°", rotate(rectPath(100, 100, 300, 170, 0, true), 8, [250, 185]), 8, "rectangle"),
  T("T09", "triangle équilatéral", regular(300, 300, 130, 3), 9, "triangle"),
  T("T10", "triangle rectangle", [[100, 100], [100, 320], [260, 320], [100, 100]], 10, "triangle"),
  T("T11", "triangle quelconque, départ qui dépasse", [[88, 318], [100, 300], [320, 280], [180, 120], [100, 300], [112, 298]], 11, "triangle"),
  T("T12", "flèche vers la droite, pointe A→B→C→B→D", arrowPath([100, 300], [360, 300], false), 12, "fleche"),
  T("T13", "flèche oblique vers le haut à gauche", arrowPath([380, 380], [160, 160], false), 13, "fleche"),
  T("T14", "flèche à pointe fermée (A→B→C→D→B)", arrowPath([100, 200], [360, 260], true), 14, "fleche"),
  T("T15", "ligne droite", [[100, 100], [350, 140]], 15, "trait"),
  T("T16", "zigzag à 5 pointes", [[100, 300], [125, 240], [150, 300], [175, 240], [200, 300], [225, 240], [250, 300], [275, 240], [300, 300], [325, 240], [350, 300]], 16, "trait"),
  T("T17", "spirale", spiral(300, 300), 17, "trait"),
  T("T18", "gribouillis en boucles (« e » cursif)", loops(100, 300), 18, "trait"),
  T("T19", "« S »", sCurve(300, 300, 60), 19, "trait"),
  T("T20", "arc en C de 270°", arc(300, 300, 100, 100, Q / 2, 3 * Q), 20, "trait"),
  T("T21", "coche", [[100, 260], [150, 310], [280, 150]], 21, "trait"),
  T("T22", "étoile à 5 branches", regular(300, 300, 130, 5, 52), 22, "trait"),
  T("T23", "pentagone", regular(300, 300, 130, 5), 23, "trait"),
  T("T24", "rectangle penché de 30°", rotate(rectPath(100, 100, 300, 150, 0, true), 30, [250, 175]), 24, "trait"),
  T("T25", "rond de 30 (un « o » écrit)", arc(300, 300, 15, 15, -Q, 2 * Math.PI), 25, "trait", "ellipse-ronde", 0.4),
  T("T26", "cœur", heart(300, 300, 9), 26, "trait"),
  T("T27", "losange (carré tourné de 45°)", rotate(rectPath(200, 200, 200, 200, 0, true), 45, [300, 300]), 27, "trait"),
  T("T28", "parallélogramme à angles de 70° et 110°", [[100, 300], [340, 300], [340 + 140 * Math.cos((70 * Math.PI) / 180), 300 - 140 * Math.sin((70 * Math.PI) / 180)], [100 + 140 * Math.cos((70 * Math.PI) / 180), 300 - 140 * Math.sin((70 * Math.PI) / 180)], [100, 300]], 28, "trait"),
  T("T29", "trapèze isocèle à angles de base de 70°", [[100, 300], [360, 300], [360 - 140 / Math.tan((70 * Math.PI) / 180), 160], [100 + 140 / Math.tan((70 * Math.PI) / 180), 160], [100, 300]], 29, "trait"),
]);
```

- [ ] **5. `straighten.ts`** : copier tel quel, imports réels en tête (`import type { Command, Look, StrokeStyle } from "../core/api";`
  `import { opacityLook } from "../core/look";` `import type { Pt } from "../core/shapes";`
  `import { vertexAngles } from "./tools/angles";` `import { closedRingCommands } from "./tools/compose";`) :

```ts
/**
 * OH16 (DA-1, D21) : « Redresser les formes ». Reconnaissance pure (sans DOM ni cœur) d'un trait du Stylo : rond, ellipse,
 * carré, rectangle, triangle, flèche ; tout cas douteux rend null (« mieux vaut ne pas redresser »). Géométrie à nous :
 * rééchantillonnage, coins par ShortStraw (Wolin, Eoff et Hammond, 2008), côtés droits, angles (`vertexAngles`), ellipse
 * aux axes de la boîte, flèche = hampe + deux barbes. Ordre : polygone d'abord, ellipse seulement si aucun polygone
 * propre n'a été trouvé, flèche pour un trait ouvert. `straightenCommands` : remplacement en une étape (DA-4).
 */
import type { Command, Look, StrokeStyle } from "../core/api";
import { opacityLook } from "../core/look";
import type { Pt } from "../core/shapes";
import { vertexAngles } from "./tools/angles";
import { closedRingCommands } from "./tools/compose";

/** Rend le calcul indépendant de la vitesse et de la densité des points. */
export const RESAMPLE_POINTS = 64;
/** Fermé : plus court écart entre le premier et le dernier quart du trait ≤ 20 % de la diagonale de la boîte (un rond
 *  tracé vite ne se ferme jamais tout à fait, T04, ou dépasse, T02 ; un C reste ouvert, T20). */
export const CLOSED_GAP = 0.2;
/** ShortStraw : fenêtre de ± 3 points ; coin aux minima sous 0,95 × la médiane des pailles. */
export const STRAW_WINDOW = 3;
export const STRAW_CORNER = 0.95;
/** Deux coins à moins de 4 % de la longueur du trait : fusionnés (sous la plus petite barbe permise, 5 % du trait). */
export const CORNER_MERGE = 0.04;
/** Côté droit : corde / longueur d'arc ≥ 0,95 (refuse les côtés bombés, cœur T26 ; un quart de cercle fait 0,90). */
export const STRAIGHT_SIDE = 0.95;
/** Rectangle : chaque angle à 90° ± 12° et côtés opposés parallèles à ± 12° (refuse T28, T29) ; inclinaison ≤ 15° (T24, T27). */
export const RIGHT_ANGLE_TOL = 12;
export const MAX_TILT = 15;
/** Ellipse : écart radial moyen ≤ 0,10 et maximal ≤ 0,30 (rayon normalisé aux demi-axes ; un carré fait ≈ 0,15 de moyenne). */
export const ELLIPSE_MEAN = 0.07;
export const ELLIPSE_MAX = 0.2;
/** Rond ou carré : rapport des côtés ≥ 0,88. */
export const ROUND_RATIO = 0.88;
/** Flèche : hampe ≥ 50 % du trait ; barbes de 10 à 40 % de la hampe, à 15°-60° du retour de la hampe, de part et d'autre. */
export const SHAFT_MIN = 0.5;
export const BARB_MIN = 0.1;
export const BARB_MAX = 0.4;
export const BARB_ANGLE_MIN = 15;
export const BARB_ANGLE_MAX = 60;
/** Au relâché : plus grand côté ≥ 80 px d'écran, plus petit ≥ 24 px ; hampe ≥ 80 px (une lettre écrite ne se redresse pas). */
export const AUTO_MIN_PX = 80;
export const AUTO_MIN_SIDE_PX = 24;

export interface Box { readonly x0: number; readonly y0: number; readonly x1: number; readonly y1: number }
/** Forme reconnue, en unités de page ; ellipse et rectangle aux axes. */
export type Straightened =
  | { readonly kind: "ellipse"; readonly box: Box }
  | { readonly kind: "rect"; readonly box: Box }
  | { readonly kind: "triangle"; readonly ring: readonly [Pt, Pt, Pt] }
  | { readonly kind: "arrow"; readonly from: Pt; readonly to: Pt };

/** `minPx` : taille minimale en px d'écran (0 : aucune, « Convertir en forme ») ; `zoom` : px d'écran par unité de page. */
export interface RecognizeOpts { readonly minPx: number; readonly zoom: number }

const dist = (a: Pt, b: Pt): number => Math.hypot(a[0] - b[0], a[1] - b[1]);

function pathLength(pts: readonly Pt[]): number {
  let len = 0;
  for (let i = 1; i < pts.length; i++) len += dist(pts[i - 1]!, pts[i]!);
  return len;
}

/** `n` points équidistants le long de la ligne brisée (le premier et le dernier compris). */
function resample(pts: readonly Pt[], n: number): Pt[] {
  const total = pathLength(pts);
  if (!(total > 0)) return [];
  const step = total / (n - 1);
  const out: Pt[] = [pts[0]!];
  let acc = 0;
  let prev = pts[0]!;
  for (let i = 1; i < pts.length && out.length < n; i++) {
    let cur = pts[i]!;
    let d = dist(prev, cur);
    while (acc + d >= step && out.length < n) {
      const t = (step - acc) / d;
      const q: Pt = [prev[0] + (cur[0] - prev[0]) * t, prev[1] + (cur[1] - prev[1]) * t];
      out.push(q);
      prev = q;
      d = dist(prev, cur);
      acc = 0;
    }
    acc += d;
    prev = cur;
  }
  while (out.length < n) out.push(pts[pts.length - 1]!);
  return out;
}

function boxOf(pts: readonly Pt[]): Box {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of pts) {
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  return { x0, y0, x1, y1 };
}

const median = (v: readonly number[]): number => {
  const s = [...v].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 === 1 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};

/** Corde / longueur du chemin de `pts[i]` à `pts[j]` (cyclique si `j < i`). */
function straightness(pts: readonly Pt[], i: number, j: number): number {
  const n = pts.length;
  let arcLen = 0;
  for (let k = i; k !== j; k = (k + 1) % n) arcLen += dist(pts[k]!, pts[(k + 1) % n]!);
  return arcLen > 0 ? dist(pts[i]!, pts[j]!) / arcLen : 1;
}

/** Coins ShortStraw : minima des pailles sous `STRAW_CORNER` × médiane, par plage contiguë ; `cyclic` : anneau fermé. */
function strawCorners(pts: readonly Pt[], cyclic: boolean): number[] {
  const n = pts.length;
  const w = STRAW_WINDOW;
  const straw = new Array<number>(n).fill(Infinity);
  for (let i = 0; i < n; i++) {
    if (cyclic) straw[i] = dist(pts[(i - w + n) % n]!, pts[(i + w) % n]!);
    else if (i >= w && i < n - w) straw[i] = dist(pts[i - w]!, pts[i + w]!);
  }
  const limit = STRAW_CORNER * median(straw.filter(Number.isFinite));
  const below = straw.map((s) => s < limit);
  const corners: number[] = [];
  // Plages contiguës sous le seuil ; un anneau commence après une valeur au-dessus (aucune plage coupée en deux).
  const start = cyclic ? below.findIndex((b) => !b) : 0;
  if (start < 0) return [];
  let best = -1;
  for (let k = 0; k <= n; k++) {
    const i = (start + k) % n;
    if (k < n && below[i]) {
      if (best < 0 || straw[i]! < straw[best]!) best = i;
    } else if (best >= 0) {
      corners.push(best);
      best = -1;
    }
  }
  corners.sort((a, b) => a - b);
  return corners;
}

/** Retire les coins d'un côté droit (corde / chemin entre les voisins ≥ `STRAIGHT_SIDE`), puis fusionne les coins à
 *  moins de `CORNER_MERGE` du trait (garde la paille la plus courte : le plus aigu). */
function cleanCorners(pts: readonly Pt[], corners: number[], cyclic: boolean, length: number): number[] {
  let out = [...corners];
  let changed = true;
  while (changed && out.length > (cyclic ? 3 : 2)) {
    changed = false;
    for (let k = cyclic ? 0 : 1; k < (cyclic ? out.length : out.length - 1); k++) {
      const prev = out[(k - 1 + out.length) % out.length]!;
      const next = out[(k + 1) % out.length]!;
      if (straightness(pts, prev, next) >= STRAIGHT_SIDE) {
        out.splice(k, 1);
        changed = true;
        break;
      }
    }
  }
  const step = length / (pts.length - (cyclic ? 0 : 1));
  const gap = Math.max(1, Math.round((CORNER_MERGE * length) / step));
  const merged: number[] = [];
  for (const c of out) {
    const last = merged[merged.length - 1];
    if (last !== undefined && c - last <= gap) continue;
    merged.push(c);
  }
  if (cyclic && merged.length > 1 && merged[0]! + pts.length - merged[merged.length - 1]! <= gap) merged.pop();
  return merged;
}

/** Plus court écart entre un point du premier quart du trait et un point du dernier quart : un rond qui dépasse sa
 *  fermeture (T02) ou qui ne la rejoint pas (T04) se referme là. */
function closure(open: readonly Pt[]): { readonly i: number; readonly j: number; readonly gap: number } {
  const n = open.length;
  const q = Math.floor(n / 4);
  let best = { i: 0, j: n - 1, gap: Infinity };
  for (let i = 0; i < q; i++) {
    for (let j = n - q; j < n; j++) {
      const gap = dist(open[i]!, open[j]!);
      if (gap < best.gap) best = { i, j, gap };
    }
  }
  return best;
}

/** Anneau d'un trait fermé : de `i` à `j` (dépassement coupé), refermé, rééchantillonné. */
function ringOf(open: readonly Pt[], i: number, j: number): Pt[] {
  const loop = open.slice(i, j + 1);
  loop.push(loop[0]!);
  const ring = resample(loop, RESAMPLE_POINTS + 1);
  ring.pop();
  return ring;
}

/** Inclinaison moyenne (degrés, ]-45, 45]) des côtés par rapport aux axes : moyenne des angles quadruplés (un côté à
 *  +44° et un à -44°, presque d'équerre, ne se compensent pas). */
function meanTilt(v: readonly Pt[]): number {
  let [sx, sy] = [0, 0];
  for (let k = 0; k < v.length; k++) {
    const [a, b] = [v[k]!, v[(k + 1) % v.length]!];
    const t = 4 * Math.atan2(b[1] - a[1], b[0] - a[0]);
    sx += Math.cos(t);
    sy += Math.sin(t);
  }
  return (Math.atan2(sy, sx) * 180) / Math.PI / 4;
}

const angleBetween = (u: Pt, v: Pt): number => {
  const c = (u[0] * v[0] + u[1] * v[1]) / (Math.hypot(u[0], u[1]) * Math.hypot(v[0], v[1]));
  return (Math.acos(Math.max(-1, Math.min(1, c))) * 180) / Math.PI;
};

type PolygonVerdict = { readonly shape: Straightened } | { readonly clean: boolean };

/** Polygone de l'anneau : triangle, ou rectangle presque aux axes ; `clean` : un polygone à côtés droits a été vu mais
 *  refusé (losange, pentagone, étoile, rectangle penché…) : il reste un trait, l'ellipse n'est pas essayée. */
function polygonOf(ring: readonly Pt[]): PolygonVerdict {
  const length = pathLength([...ring, ring[0]!]);
  const corners = cleanCorners(ring, strawCorners(ring, true), true, length);
  if (corners.length < 3) return { clean: false };
  for (let k = 0; k < corners.length; k++) {
    if (straightness(ring, corners[k]!, corners[(k + 1) % corners.length]!) < STRAIGHT_SIDE) return { clean: false };
  }
  const v = corners.map((i) => ring[i]!);
  if (v.length === 3) return { shape: { kind: "triangle", ring: [v[0]!, v[1]!, v[2]!] } };
  if (v.length !== 4) return { clean: true };
  const angles = vertexAngles(v);
  if (angles.length !== 4 || angles.some((a) => Math.abs(a.deg - 90) > RIGHT_ANGLE_TOL)) return { clean: true };
  const side = (k: number): Pt => [v[(k + 1) % 4]![0] - v[k]![0], v[(k + 1) % 4]![1] - v[k]![1]];
  for (const k of [0, 1]) {
    const a = angleBetween(side(k), side(k + 2));
    if (Math.abs(180 - a) > RIGHT_ANGLE_TOL) return { clean: true };
  }
  const mean = meanTilt(v);
  if (Math.abs(mean) > MAX_TILT) return { clean: true };
  // Remis aux axes : anneau tourné de -inclinaison autour de son centre, boîte, puis centre retourné (taille gardée).
  const a = (-mean * Math.PI) / 180;
  const [cos, sin] = [Math.cos(a), Math.sin(a)];
  const c = ring.reduce<[number, number]>((s, p) => [s[0] + p[0] / ring.length, s[1] + p[1] / ring.length], [0, 0]);
  const turned = ring.map(([x, y]): Pt => [c[0] + (x - c[0]) * cos - (y - c[1]) * sin, c[1] + (x - c[0]) * sin + (y - c[1]) * cos]);
  const b = boxOf(turned);
  const [mx, my] = [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2];
  const [cx, cy] = [c[0] + (mx - c[0]) * cos + (my - c[1]) * sin, c[1] - (mx - c[0]) * sin + (my - c[1]) * cos];
  return { shape: { kind: "rect", box: squared(cx, cy, b.x1 - b.x0, b.y1 - b.y0) } };
}

/** Boîte centrée en (cx, cy) ; côtés de rapport ≥ `ROUND_RATIO` : carré (moyenne des côtés). */
function squared(cx: number, cy: number, w: number, h: number): Box {
  const even = Math.min(w, h) / Math.max(w, h) >= ROUND_RATIO;
  const [hw, hh] = even ? [(w + h) / 4, (w + h) / 4] : [w / 2, h / 2];
  return { x0: cx - hw, y0: cy - hh, x1: cx + hw, y1: cy + hh };
}

/** Ellipse aux axes de la boîte de l'anneau, si l'écart radial normalisé tient sous les seuils. */
function ellipseOf(ring: readonly Pt[]): Straightened | null {
  const b = boxOf(ring);
  const [cx, cy, rx, ry] = [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.x1 - b.x0) / 2, (b.y1 - b.y0) / 2];
  if (!(rx > 0 && ry > 0)) return null;
  let sum = 0;
  let max = 0;
  for (const [x, y] of ring) {
    const e = Math.abs(Math.hypot((x - cx) / rx, (y - cy) / ry) - 1);
    sum += e;
    max = Math.max(max, e);
  }
  if (sum / ring.length > ELLIPSE_MEAN || max > ELLIPSE_MAX) return null;
  return { kind: "ellipse", box: squared(cx, cy, 2 * rx, 2 * ry) };
}

/** Flèche dont la hampe est le premier segment de `pts` (de la queue à la pointe) ; null sinon. */
function arrowFrom(pts: readonly Pt[], length: number): Straightened | null {
  const corners = cleanCorners(pts, [0, ...strawCorners(pts, false), pts.length - 1], false, length);
  if (corners.length < 3) return null;
  const tip = corners[1]!;
  const from = pts[0]!;
  const to = pts[tip]!;
  const shaft = dist(from, to);
  if (shaft < SHAFT_MIN * length || straightness(pts, 0, tip) < STRAIGHT_SIDE) return null;
  const back: Pt = [from[0] - to[0], from[1] - to[1]];
  let left = false;
  let right = false;
  for (const i of corners.slice(2)) {
    const p = pts[i]!;
    const d = dist(p, to);
    if (d < BARB_MIN * shaft || d > BARB_MAX * shaft) continue;
    const u: Pt = [p[0] - to[0], p[1] - to[1]];
    const a = angleBetween(back, u);
    if (a < BARB_ANGLE_MIN || a > BARB_ANGLE_MAX) continue;
    if (back[0] * u[1] - back[1] * u[0] > 0) left = true;
    else right = true;
  }
  // Tout le reste du trait reste près de la pointe : rien d'autre n'est dessiné après la tête.
  for (let i = tip; i < pts.length; i++) if (dist(pts[i]!, to) > BARB_MAX * shaft * 1.15) return null;
  return left && right ? { kind: "arrow", from, to } : null;
}

/** Triplets x, y, pression (unités de page) → forme reconnue, ou null : le trait reste un trait. */
export function recognizeStroke(points: readonly number[], opts: RecognizeOpts): Straightened | null {
  const raw: Pt[] = [];
  for (let i = 0; i + 1 < points.length; i += 3) {
    const p: Pt = [points[i]!, points[i + 1]!];
    if (!Number.isFinite(p[0]) || !Number.isFinite(p[1])) return null;
    if (raw.length === 0 || dist(raw[raw.length - 1]!, p) > 0) raw.push(p);
  }
  if (raw.length < 5) return null;
  const box = boxOf(raw);
  const [w, h] = [box.x1 - box.x0, box.y1 - box.y0];
  const diag = Math.hypot(w, h);
  if (!(diag > 0)) return null;
  const open = resample(raw, RESAMPLE_POINTS);
  const length = pathLength(open);
  const close = closure(open);
  const closed = close.gap <= CLOSED_GAP * diag;
  const small = (big: number, little: number): boolean => opts.minPx > 0 && (big * opts.zoom < opts.minPx || little * opts.zoom < AUTO_MIN_SIDE_PX);
  if (closed) {
    if (small(Math.max(w, h), Math.min(w, h))) return null;
    const ring = ringOf(open, close.i, close.j);
    const poly = polygonOf(ring);
    if ("shape" in poly) return poly.shape;
    return poly.clean ? null : ellipseOf(ring);
  }
  const arrow = arrowFrom(open, length) ?? arrowFrom([...open].reverse(), length);
  if (arrow === null || arrow.kind !== "arrow") return null;
  if (opts.minPx > 0 && dist(arrow.from, arrow.to) * opts.zoom < opts.minPx) return null;
  return arrow;
}

/** Une commande, ou une commande des ids que la commande d'avant vient de créer (`Engine.runAll`). */
export type RunItem = Command | ((created: readonly string[]) => Command);

/** Trait à remplacer : id, page, style et aspect du trait, rang dans la pile lu avant toute commande. */
export interface StrokeToReplace {
  readonly id: string;
  readonly page: string;
  readonly style: StrokeStyle;
  readonly look?: Look;
  readonly rank: number;
}

/** DA-4 : [AddShape…, Delete du trait, Restack de la forme au rang du trait] (ajout d'abord : un refus du cœur n'écrit
 *  rien, `engine.ts` replaceElement ; `Delete` ne rend aucun id, la fonction de `Restack` lit donc l'id de la forme) ; style : couleur, épaisseur et opacité du
 *  trait, plein, sans fond, angles droits ; flèche à pointe de fin (le défaut, jamais écrit) ; triangle = ligne fermée. */
export function straightenCommands(stroke: StrokeToReplace, s: Straightened): RunItem[] {
  const look = opacityLook(stroke.look?.opacity ?? 100);
  const withLook = look ? { look } : {};
  const restack = (c: readonly string[]): Command => ({ type: "Restack", ids: [c[0] ?? ""], to: stroke.rank });
  const del: Command = { type: "Delete", ids: [stroke.id] };
  if (s.kind === "triangle") return [...closedRingCommands(stroke.page, s.ring, stroke.style, null, look), del, restack];
  const [x0, y0, x1, y1] = s.kind === "arrow" ? [s.from[0], s.from[1], s.to[0], s.to[1]] : [s.box.x0, s.box.y0, s.box.x1, s.box.y1];
  const add: Command = { type: "AddShape", page: stroke.page, shape: s.kind, x0, y0, x1, y1, style: stroke.style, fill: null, ...withLook };
  return [add, del, restack];
}
```

- [ ] **6. Vert** : `cd apps/web && npx vitest run src/engine/straighten.test.ts 2>&1 | tail -20` → `Tests  N passed`,
  N ≥ 63, noms `T01 au relâché` et `T29 par Convertir` présents (`--reporter=verbose | grep -c "par Convertir"` = 29).
  Puis `npx vitest run src/engine/tools/compose.test.ts src/engine/tools/closed-ring.test.ts src/engine/tools/polygon.test.ts src/engine/tools/angles.test.ts 2>&1 | tail -20`
  (tous verts) et `npx tsc --noEmit -p apps/web 2>&1 | tail -20` (aucune erreur).
- [ ] **7. Commit** : `git add apps/web/src/engine/straighten.ts`, puis chaque fichier un par un ;
  `git commit --author="jejeasterix <jejeasterix@users.noreply.github.com>" -m "feat(web): recognize hand-drawn shapes (OH16)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`.

### Tâche T2 — Redresser au relâché (Stylo)
<a id="tache-t2"></a>

**Objectif** : case « Redresser les formes » cochée, un trait reconnu devient sa forme au relâché, en **deux étapes**
(`CommitStroke`, puis le remplacement en un lot) : `Ctrl+Z` rend le trait, un second `Ctrl+Z` le retire. Scénario S3.

**Fichiers** : `apps/web/src/engine/item-style.ts` (champs `straighten`, `noteColor`), `item-style.test.ts`,
`apps/web/src/engine/tools/pen.ts:133-233` (`createPenTool`, `close`), `pen.test.ts`, `apps/web/src/engine/tools/tool.ts:25-27`
(`runAll` élargi, `guided`), `apps/web/src/engine/engine.ts` (contexte `ctx`, `:1795-1845` : `guided`), `engine.test.ts`.

**Interfaces**
- Consomme (T1) : `recognizeStroke`, `straightenCommands`, `AUTO_MIN_PX`, `type RunItem` ; (T4) `type NoteColorId`.
- Produit : `ItemStyle.straighten: boolean` (défaut `false`) et `ItemStyle.noteColor: NoteColorId` (défaut `"jaune"`,
  `NoteColorId` importé en type de `core/shape-label.ts`, livré par T4) ;
  `ToolContext.runAll?(cmds: readonly RunItem[]): Change | null` ; `ToolContext.guided?(pointerId: number): boolean`.
- Réutilise : `apps/web/src/engine/item-style.ts:6` — `ItemStyle`, `mergeItemStyle`, `parseItemStyle` (étendus).
- Réutilise : `apps/web/src/engine/engine.ts:1603` — `runAll(cmds: readonly (Command | ((created) => Command))[])`,
  `ToolContext.runAll` élargi au même type (la gomme et `cell-sets` ne passent que des `Command` : inchangées).
- Réutilise : `apps/web/src/core/api.ts:608` — non utilisé ici (les points sont `l.all`, déjà en monde).
- Le rapport porte `Réutilisation : appelé runAll, mergeItemStyle` ou `Réutilisation : écart — …`.

**Contrat de `close`** (`pen.ts`) : `straighten` lu au `begin` (comme `fade`, champ `straighten: boolean` de
`LiveStroke`). Après `ctx.run(base)` réussi (trait libre seulement : jamais le chemin `cell`), si `how === "end"`,
`l.straighten`, `l.fade === "off"` et `ctx.guided?.(pointerId) !== true` :
`s = recognizeStroke(l.all, { minPx: AUTO_MIN_PX, zoom: ctx.camera().zoom })` ; si `s !== null` et `ctx.runAll` existe :
`rank = ctx.doc.elementIds(l.page).indexOf(id)` puis `ctx.runAll(straightenCommands({ id, page: l.page, style: l.style, ...(l.look ? { look: l.look } : {}), rank }, s))`.
Le style de `createPenTool` s'élargit à `Partial<Pick<ItemStyle, "opacity" | "variability" | "inkFade" | "straighten">>`.
Moteur : `guided: (id) => guides.has(id)` dans `ctx` (`guides` est lu à l'appel ; `guidedTool.close` appelle `g.close`
avant `endGuide`, `engine.ts:2187-2190`).

**Patron à ne pas reprendre** (concepteur-critique) : (a) le remplacement dans le même lot que `CommitStroke` (une seule
étape : `Ctrl+Z` retirerait tout) ; (b) des `ctx.run` séparés (trois étapes) ; (c) `Delete` d'abord (P1). Chemin de
référence : `apps/web/src/engine/engine.ts:1603-1623` (`runAll`), `apps/web/src/web/web-place.ts:52`,
`apps/web/src/engine/engine.ts:1555-1590` (`replaceElement`, ajout d'abord).

**Contraintes** (recopiées) : G1, G2, G5, G6, G7. D17 : encre éphémère jamais redressée, y compris sans module
d'effacement (`l.fade !== "off"`). Case décochée (défaut) : rien ne change.

**Interdits** : aucun changement du chemin de l'encre pendant le tracé (`add`, `flush`, `frame`) ; aucune lecture de
`ctx.fading` pour décider du redressement.

**Tests rouges** (noms exacts)
- `item-style.test.ts` : `OH16 : straighten faux et noteColor jaune par défaut ; un style gardé ancien se relit ; valeur invalide refusée`
  (`parseItemStyle(JSON.stringify({ color: "#000000" }))` → `straighten === false`, `noteColor === "jaune"` ;
  `parseItemStyle('{"noteColor":"violet"}')` → `null` ; `mergeItemStyle(DEFAULT_ITEM_STYLE, { straighten: true }).straighten === true`).
- `pen.test.ts`, describe `OH16 redresser`, montage propre au describe (ctx avec `runAll` qui résout les fonctions
  comme `play` de T1 et note chaque lot ; caméra zoom 1 : écran = monde ; tracer T06 de `TRAITS`) :
  `OH16 redresser : case cochée, rectangle → une CommitStroke puis un lot (AddShape, Delete, fn)` ;
  `OH16 redresser : case décochée : une CommitStroke, aucun lot` ;
  `OH16 redresser : encre éphémère sans module d'effacement (inkFade "10") : trait gardé, aucun lot` ;
  `OH16 redresser : zigzag T16 : aucun lot` ; `OH16 redresser : abort et cancel : aucun lot` ;
  `OH16 redresser : trait guidé jamais redressé` (`guided: () => true`) ;
  `OH16 redresser : trait dans une case (refuse "cell" accepté) : aucun lot` ;
  `OH16 redresser : rond T25 de 30 px au zoom 1 : aucun lot`.
- `engine.test.ts` : `OH16 S3 : Stylo réel, case cochée, rectangle tracé : rectangle ; Ctrl+Z : le trait revient ; Ctrl+Y : le rectangle ; second Ctrl+Z : rien`
  (montage du test `OG41 gomme` : `tools: { pen: createPenTool, eraser: (ctx) => createEraserTool(ctx) }`,
  `engine.setItemStyle({ straighten: true })`, points de T06 passés par `worldToScreen` au `sink`).

**Preuve bornée**
- `cd apps/web && npx vitest run src/engine/tools/pen.test.ts 2>&1 | tail -20` → `Tests  N passed`, N ≥ 8 de plus
  qu'avant, `--reporter=verbose` montre `OH16 redresser`.
- `npx vitest run src/engine/item-style.test.ts src/engine/tools/eraser.test.ts 2>&1 | tail -20` verts ;
  `npx vitest run src/engine/engine.test.ts -t "OH16 S3" 2>&1 | tail -20` → 1 passed ; puis le fichier entier vert ;
  `npx tsc --noEmit -p apps/web 2>&1 | tail -20` propre.

**Terminé quand** : les tests ci-dessus passent, les tests existants de `pen.test.ts` sont verts sans retouche.

**Étapes** : 1 tests `item-style` rouges → 2 champs + validateurs (`straighten: (v) => typeof v === "boolean"`,
`noteColor: (v) => v === "jaune" || v === "rose" || v === "vert" || v === "bleu"`) → vert → 3 tests `pen` rouges →
4 `tool.ts` (`runAll` élargi, `guided`), `pen.ts` → vert → 5 test moteur rouge → 6 `guided` dans `ctx` → vert →
7 commit `feat(web): straighten pen strokes on release (OH16)` (fichiers un par un, G5).

### Tâche T3 — Convertir en forme (moteur, Alt+Maj+F, barre de l'élément)
<a id="tache-t3"></a>

**Objectif** : traits choisis reconnus remplacés en **une** étape, rangs gardés ; bouton `to-shape` montré seulement
si la sélection n'a que des traits et qu'au moins un est reconnu ; Alt+Maj+F ; message si rien. Scénario S4.

**Fichiers** : `apps/web/src/engine/engine.ts` (`Engine` `:330-370`, `EngineState` `:125-160`, état `:1120-1160`,
touches `:2578-2800`), `engine.test.ts`, `apps/web/src/engine/input/keys.ts:304-355`, `keys.test.ts`,
`apps/web/src/ui/object-bar.ts:7,19-98,124-155`, `object-bar.test.ts`, `apps/web/src/ui/item-state.ts:52-70`
(`ToolbarView.toShape`), `apps/web/src/app/toolbar-host.ts:13`, `apps/web/src/app/workspace.ts:1237-1262`,
`apps/web/src/ui/App.tsx` (relais `selection`, `:986` : aucune ligne attendue, P4), `apps/web/src/ui/icons.ts`
(icône `shapes`), `icons.test.ts`, `THIRD_PARTY_NOTICES.md`, `apps/web/src/ui/shortcuts.ts` (ligne `to-shape`),
`shortcuts.test.ts`.

**Interfaces**
- Consomme (T1) : `recognizeStroke`, `straightenCommands`, `RunItem` ; (T2) `runAll` du moteur.
- Produit : `Engine.convertToShapes(): number` (formes posées ; 0 : rien) ; `EngineState.toShape?: boolean` ;
  `ToolbarView.toShape?: boolean` ; `SelectionAction` + `"to-shape"` ; `toShapeKey(e: KeyLike): boolean` (Alt+Maj, `code === "KeyF"`,
  ni Ctrl ni Cmd, hors composition, hors champ) ; `NO_SHAPE_MESSAGE = "Aucune forme reconnue : le trait reste un trait."`
  (exporté par `engine.ts`) ; `MAX_CONVERT = 50`.
- Réutilise : `apps/web/src/core/api.ts:608` — `doc.points(id)` (triplets locaux) + `applyMatrix` (`core/shapes.ts:100`) pour les points en page.
- Réutilise : `apps/web/src/engine/engine.ts:1603` — `runAll([...])` ; rangs lus par `doc.elementIds(page)` avant toute commande.
- Réutilise : `core/api.ts` `Restack` — via `straightenCommands` (rang d'origine).
- Réutilise : `apps/web/src/ui/object-bar.ts:19`, `:57` — ligne `a("to-shape", "Convertir en forme", "shapes", "to-shape")` + `SHOWN["to-shape"] = (v) => some(v) && v.toShape === true` + `PLAY["to-shape"] = (h) => h.selection("to-shape")`.
- Réutilise : `apps/web/src/ui/shortcuts.ts:20` — `s("to-shape", "Édition", "Convertir en forme", "Alt+Maj+F")`.
- Réutilise : `apps/web/src/engine/tools/tool.ts:61` — même canal que `notice` (`error = NO_SHAPE_MESSAGE ; emit()`).
- Le rapport porte `Réutilisation : appelé runAll, doc.points, Restack, OBJECT_ACTIONS, SHORTCUTS` ou `… écart — …`.

**Contrat**
- `conversionsOf(sel)` : `[]` si `sel` est vide, dépasse 50, ou contient un élément qui n'est pas un trait ; sinon, pour
  chaque trait **sans** `group`, sans `cell`, sans `look.link` (Review Focus 1), points en page
  (`applyMatrix(v.transform, x, y)` sur `doc.points(id)`), `recognizeStroke(pts, { minPx: 0, zoom: camera.zoom })` ;
  garder `{ id, s, rank }` des reconnus.
- `toShape` : `conversionsOf(sel).length > 0`, mis en cache par la clé `${doc.version()}|${sel.join(",")}`.
- `convertToShapes()` : liste vide → si `sel.length > 0`, `error = NO_SHAPE_MESSAGE`, `emit()` ; rendre 0. Sinon trier
  par rang décroissant, `runAll(list.flatMap((c) => straightenCommands({ id, page: pageId, style, look, rank }, c.s)))` ;
  sélection = ids de `change.ids` présents sur la page (`selectTool.setSelection`) ; rendre leur nombre.
- Touche (dans `key`, avant `orderKey`) : `if (toShapeKey(e) && lineEditor === null && !imageBusy && textTool.editing() === null) { if (selectTool.selection().length === 0) return false; convertToShapes(); return true; }`.
- `workspace.ts` : `"to-shape": () => void engine.convertToShapes()`.

**Patron à ne pas reprendre** (concepteur-critique) : un `runAll` par trait (n étapes) ; rangs relus entre deux
remplacements ; `Restack` vers `doc.elementIds().length - 1`. Chemin de référence : `apps/web/src/engine/engine.ts:1603-1623`,
`apps/web/src/engine/engine.ts:1555-1590`.

**Contraintes** (recopiées) : G1, G2, G3 (libellé « Convertir en forme », message exact), G4 (icône Lucide `shapes` au
commit `7981a0798a` : `[["path", { d: "M8.3 10a.7.7 0 0 1-.626-1.079L11.4 3a.7.7 0 0 1 1.198-.043L16.3 8.9a.7.7 0 0 1-.572 1.1Z" }], ["rect", { x: "3", y: "14", width: "7", height: "7", rx: "1" }], ["circle", { cx: "17.5", cy: "17.5", r: "3.5" }]]`,
ligne de notice « Convertir en forme (OH16) : `shapes`, lue au même commit `7981a0798a` par `gh api`, recopiée telle quelle. »),
G5, G6, G7.

**Inventaires qui s'allongent** (G1) : `object-bar.test.ts:11` (`"to-shape"` dans la liste des actions principales,
à la place choisie dans `OBJECT_ACTIONS`, après `"keep-original"`) ; `icons.test.ts:143-146` (205 → 206, `"shapes"`
ajoutée à `OBJECT_BAR_ICONS`) ; `shortcuts.test.ts` table `EXPECT` (`"to-shape": ["toShape", "true"]` et sa branche
`else if (by === "toShape") expect(String(toShapeKey(e)), s.id).toBe(value)`).

**Tests rouges** (noms exacts)
- `engine.test.ts` : `OH16 S4 : deux traits (rond T01, triangle T09) et un texte entre eux, choisis ensemble : une étape, ellipse et ligne fermée aux rangs des traits, texte à sa place ; un Ctrl+Z rend les deux traits` ;
  `OH16 S4 : spirale T17 choisie : Alt+Maj+F garde le trait, message « Aucune forme reconnue : le trait reste un trait. », toShape faux` ;
  `OH16 S4 : carré tracé choisi : Alt+Maj+F : rectangle carré au même rang, sélection = la forme` ;
  `OH16 convert : groupe, case, lien gardés` ; `OH16 toShape : faux avec un rectangle dans la sélection`.
- `keys.test.ts` : `OH16 toShapeKey : Alt+Maj+F par code (Option+Maj+F macOS) ; jamais sans Alt ou sans Maj, avec Ctrl ou Cmd, en composition, dans un champ`.
- `object-bar.test.ts` : `OH16 : « Convertir en forme » montré seulement si toShape ; icône shapes ; joue selection("to-shape")`.
- `icons.test.ts` : `OH16 : shapes recopiée de Lucide (7981a0798a), nommée dans la notice`.

**Preuve bornée** : `cd apps/web && npx vitest run src/engine/engine.test.ts -t "OH16" 2>&1 | tail -20` → ≥ 5 passed ;
`npx vitest run src/engine/engine.test.ts src/engine/input/keys.test.ts src/ui/object-bar.test.ts src/ui/icons.test.ts src/ui/shortcuts.test.ts 2>&1 | tail -20`
→ tous verts ; `npx tsc --noEmit -p apps/web 2>&1 | tail -20` propre.

**Terminé quand** : ces tests passent ; `vocabulaire.test.ts` vert (`npx vitest run src/vocabulaire.test.ts`).

**Étapes** : 1 `keys` rouge → `toShapeKey` → vert → 2 tests moteur rouges → `conversionsOf`, `convertToShapes`,
`toShape`, touche → vert → 3 barre, icône, notice, raccourci, `workspace.ts`, `toolbar-host.ts`, `item-state.ts` →
tests UI verts → 4 commit `feat(web): convert selected strokes to shapes (OH16)`.

### Tâche T4 — Note : `isNote`, `noteLabelSize`, écran et export
<a id="tache-t4"></a>

**Objectif** : une note (rect, fond et trait d'une paire de `NOTE_COLORS`) réduit son texte de 24 à 12 pour tenir, à
l'écran et à l'export ; tout autre texte de forme reste à 24. Scénario S2.

**Fichiers** : `apps/web/src/core/shape-label.ts` (ajouts seuls ; `labelBox`, `labelPlacement` inchangés),
`shape-label.test.ts`, `apps/web/src/engine/render/canvas2d.ts:1020-1033` et `:1437-1445` (`labelLinesOf`),
`canvas2d.test.ts`, `apps/web/src/app/board-io.ts:733-741`, `board-io.test.ts`.

**Interfaces**
- Produit (`core/shape-label.ts`) :
  `type NoteColorId = "jaune" | "rose" | "vert" | "bleu"` ;
  `NOTE_COLORS: readonly { readonly id: NoteColorId; readonly fill: string; readonly ink: string }[]`
  = jaune `#fef08a`/`#713f12`, rose `#fecdd3`/`#881337`, vert `#bbf7d0`/`#14532d`, bleu `#bfdbfe`/`#1e3a8a` ;
  `NOTE_LABEL_MIN = 12` ; `isNote(el: Pick<ShapeElement, "style" | "shape">): boolean` (`shape.shape === "rect"` et une
  paire égale, casse ignorée, `fill` = `shape.fill`, `ink` = `style.color`) ;
  `noteInner(box: LabelBox): { readonly w: number; readonly h: number }` = `{ w: box.w, h: 2 * box.cy - 2 * LABEL_PAD }` (D5) ;
  `noteLabelSize(label: string, box: { readonly w: number; readonly h: number }, measure: Measure): number` : de
  `LABEL_SIZE` à `NOTE_LABEL_MIN + 1` par pas de 1, première taille dont `richBoxHeight(layoutRich(plainSpans(label), { size }, box.w, measure)) <= box.h`, sinon 12.
- Réutilise : `apps/web/src/core/shape-label.ts:25` — `labelPlacement`, `labelMatrix` (étendu, D4).
- Réutilise : `apps/web/src/engine/text-layout.ts:309`, `:407`, `:63` — `layoutRich`, `richBoxHeight`, `measureOrFallback(null)` (export).
- Réutilise : `apps/web/src/toolbar.ts:233` — `TABLE_FILLS` (test : les fonds de `NOTE_COLORS` en sont).
- Le rapport porte `Réutilisation : appelé labelPlacement, layoutRich, measureOrFallback, TABLE_FILLS` ou `… écart — …`.

**Contrat écran** : `labelLinesOf(ctx, id, label, w, size)` ; clé `${fontEpoch}|${w}|${size}|${label}` ; à l'appel,
`size = isNote(el) ? noteLabelSize(el.shape.label, noteInner(place.box), this.measureOf(ctx)) : LABEL_SIZE`.
**Export** : même calcul avec `measureOrFallback(null)`, `size` écrit dans l'objet `text` ; commentaire D30 (la taille
des autres formats peut différer de l'écran). Note : `core/shape-label.ts` importe pour la première fois
`../engine/text-layout` (à revoir si une garde de couches existe ; aucune trouvée).

**Contraintes** (recopiées) : G1, G2, G5, G6, G7 ; effet de bord 1 : aucun texte de forme existant ne change de taille.

**Tests rouges** (noms exacts)
- `shape-label.test.ts` : `isNote : les quatre paires vraies ; fond seul, trait seul, ellipse : faux` ;
  `isNote : couple exact seulement (casse ignorée)` ; `NOTE_COLORS : fonds de TABLE_FILLS` ;
  `noteLabelSize : vide → 24` ; `noteLabelSize : 8 lignes dans 190 × 190 (10 unités par caractère) → 19 ; 12 lignes → 12`
  (`(s) => s.length * 10`) ; `Monnaie et rectangle ordinaire : texte à 24` (un billet de `maths/money.ts` et un
  rectangle `#fef08a` à trait `#000000` : `isNote` faux).
- `canvas2d.test.ts` : `note : texte réduit` (vue `rect` 200 × 200, fond `#fef08a`, trait `#713f12`, label
  `"1\n2\n3\n4\n5\n6\n7\n8"` : `scene.texts` du « 1 » a `font` qui commence par `19px`) ;
  `rectangle ordinaire : 24` (même label, trait `#000000` : `24px`).
- `board-io.test.ts` : `note : texte réduit exporté` (`realCore`, rect 200 × 200 jaune, label de 8 lignes :
  objet `text` `size === 19`, `boxHeight ≤ 190`) ; `texte de forme exporté avec la matrice (OG33)` reste vert (24).

**Preuve bornée** : `cd apps/web && npx vitest run src/core/shape-label.test.ts src/engine/render/canvas2d.test.ts src/app/board-io.test.ts 2>&1 | tail -20`
→ verts, `-t "note"` → ≥ 3 passed ; `npx vitest run src/engine/maths 2>&1 | tail -20` vert ; `tsc` propre.

**Étapes** : tests `shape-label` rouges → ajouts → vert → `canvas2d` rouge → `labelLinesOf` → vert → `board-io` rouge →
export → vert → commit `feat(web): shrink note text to fit (OH16)`.

### Tâche T5 — Écriture d'une note à sa taille réduite (`fit`)
<a id="tache-t5"></a>

**Objectif** : la zone d'écriture d'une note s'ouvre à sa taille réduite et suit la frappe (D26) ; tout autre texte de
forme s'ouvre comme avant. Scénario S2.

**Fichiers** : `apps/web/src/engine/tools/text.ts:38-79` (`TextEditSession.fit`), `:243-258` (`openLabel`),
`text.test.ts`, `apps/web/src/app/text-editor.ts` (`createTextEditor`, `open`, `redraw`, `sync`, `insert`),
`text-editor.test.ts`, `apps/web/src/app/board-session.ts:463` (`createTextEditor(container, events, measure)`).

**Interfaces**
- Consomme (T4) : `isNote`, `noteInner`, `noteLabelSize`, `NOTE_LABEL_MIN`.
- Produit : `TextEditSession.fit?: { readonly w: number; readonly h: number; readonly min: number }` ;
  `createTextEditor(parent: HTMLElement, events: () => TextEditorEvents | null, measure?: Measure): TextEditor`.
- Réutilise : `apps/web/src/engine/tools/text.ts:38`, `app/text-editor.ts:366` — champ `fit`, relu à chaque saisie (étendre).
- Le rapport porte `Réutilisation : appelé noteLabelSize, openLabel` ou `… écart — …`.

**Contrat** : `openLabel` : si `isNote(el)`, `inner = noteInner(place.box)`, `size = noteLabelSize(label, inner, measure)`,
séance `size` et `fit: { w: inner.w, h: inner.h, min: NOTE_LABEL_MIN }` ; hauteur `layoutRich(spans, { size }, …)`.
Hôte : `let shown = session.size` à l'ouverture ; `refit()` après `sync`, `insert`, `history` : si `current.fit` et
`measure` : `next = Math.max(fit.min, noteLabelSize(model.text(), fit, measure))` ; s'il change : `s.font`,
`s.minHeight` et `renderSpans(zone, spans, { size: next })` à `next`, `redraw(true)`. `redraw` lit `shown`. Sans `fit` :
rien ne change. À la validation, rien de neuf (la taille n'est jamais écrite).

**Contraintes** (recopiées) : G1, G2, G5, G6, G7 ; effet de bord 3 (zone d'un texte de forme non-note : sans `fit`).

**Tests rouges**
- `text.test.ts` : `OH16 fit : note jaune 200 × 200 : séance à fit { w: 190, h: 190, min: 12 } et taille réduite pour un texte long ; rectangle ordinaire : pas de fit, taille 24`.
- `text-editor.test.ts` : `OH16 fit : séance de note, 8 lignes insérées : fontSize 19px ; sans fit : 48px gardé`
  (montage local `createTextEditor(parent, () => null, (s) => s.length * 10)`, `editor.insertText("1\n2\n3\n4\n5\n6\n7\n8")`).

**Preuve bornée** : `cd apps/web && npx vitest run src/engine/tools/text.test.ts src/app/text-editor.test.ts 2>&1 | tail -20`
→ verts, `-t "OH16 fit"` → 2 passed ; `npx vitest run src/engine/engine.test.ts 2>&1 | tail -20` vert (faux hôte qui
ignore `fit`) ; `tsc` propre.

**Étapes** : tests rouges → `text.ts` → `text-editor.ts` → `board-session.ts` → verts → commit
`feat(web): note text editor follows the shrunk size (OH16)`.

### Tâche T6 — Outil Note (tap, glisser, Maj+N, Entrée, Échap)
<a id="tache-t6"></a>

**Objectif** : outil `sticky-note` : un tap pose une note 200 × 200 centrée, un glisser choisit la boîte (Maj : carré,
côté ≥ 60), l'écriture s'ouvre ; Maj+N choisit l'outil ; Entrée pose au centre de la vue ; Échap valide et choisit la
note (comportement existant, D9). Scénarios S1, S2.

**Fichiers** : `apps/web/src/engine/input/gesture.ts:27` (`DrawTool` + `"sticky-note"`),
`apps/web/src/engine/tools/shape.ts:292-431`, `shape.test.ts`, `apps/web/src/engine/tools/tool.ts` (`NoteTool`),
`apps/web/src/engine/engine.ts` (`ToolFactories.note`, `tools["sticky-note"]`, touches), `engine.test.ts`,
`apps/web/src/engine/input/keys.ts` (`noteKey`), `keys.test.ts`, `apps/web/src/app/board-session.ts:504-526`.

**Interfaces**
- Consomme : (T2) `ItemStyle.noteColor` ; (T4) `NOTE_COLORS` ; (T5) écriture `fit` (via `ctx.editText`).
- Produit : `interface NoteTool extends GestureTool { key(e: KeyLike): boolean }` (tool.ts) ;
  `createShapeTool(ctx, kind, style, opts?: { readonly tap?: number; readonly after?: (id: string) => void }): GestureTool & { key(e: KeyLike): boolean }` ;
  `NOTE_TAP = 200`, `NOTE_MIN_SIDE = 60`, `noteStyle(color: NoteColorId): StrokeStyle & Partial<ItemStyle>`
  (`{ color: ink, width: 2, background: fill, fillStyle: "solid", strokeStyle: "solid", roughness: 0, roundness: "sharp", opacity: 100 }`),
  `createNoteTool(ctx: ToolContext, style: () => Pick<ItemStyle, "noteColor">): NoteTool` (shape.ts) ;
  `ToolFactories.note?(ctx: ToolContext, style: () => ItemStyle): NoteTool` ; `noteKey(e: KeyLike): boolean`
  (Maj seule + `n`/`N`, ni Ctrl, Cmd, Alt, hors composition et champ).
- Réutilise : `apps/web/src/engine/tools/shape.ts:23` — `createShapeTool(ctx, "rect", style, opts)` (étendre).
- Réutilise : `apps/web/src/core/api.ts:129`, `:156` — `AddShape { shape: "rect", fill, style }` puis `SetShapeLabel` (par l'écriture existante).
- Réutilise : `apps/web/src/engine/tools/tool.ts:57` (`engine.ts:1831`) — `ctx.editText(id)` comme `after`.
- Réutilise : `apps/web/src/engine/engine.ts:1836` — `labelDone(id)` (inchangé).
- Réutilise : `apps/web/src/toolbar.ts:233` — couleurs par `NOTE_COLORS` (déjà vérifiées contre `TABLE_FILLS` en T4).
- Le rapport porte `Réutilisation : appelé createShapeTool, editText, labelDone` ou `… écart — …`.

**Contrat** : avec `tap` : `close("end")` d'un geste trop petit (`drawn` null) → `AddShape` de `tap × tap` centré sur
`(d.x0, d.y0)` ; geste dessiné → côtés portés à `NOTE_MIN_SIDE` au moins (signe du glisser gardé) ; puis
`opts.after?.(id)`. `key(e)` : `false` sans `tap` ; `enterAction(e)` → centre `ctx.viewCenter?.()` (absent : `false`),
note posée, `after(id)`, `true`. Moteur : `if (tool === "sticky-note" && noteTool.key(e)) return true;` à côté du
Polygone ; `noteKey` traité près de `toolKey` (`engine.setTool("sticky-note")`, hors « Modifier les points » et rognage).
`board-session.ts` : `note: (ctx, style) => createNoteTool(ctx, style)`.

**Contraintes** (recopiées) : G1, G2, G3 (Maj+N ; N reste la Calculatrice), G5, G6, G7. Formes sans option : inchangées.

**Tests rouges**
- `shape.test.ts` : `OH16 note : tap : une note 200 × 200 centrée, fond et trait jaunes, after appelé avec l'id` ;
  `OH16 note : glisser 300 × 120 : boîte du glisser ; 20 × 20 de glisser : côté porté à 60` ;
  `OH16 note : Entrée : note au centre de la vue ; sans tap, key rend faux` ; `OH16 note : Formes sans option : tap n'écrit rien (inchangé)`.
- `keys.test.ts` : `OH16 noteKey : Maj+N seulement ; N seule reste à calculatorKey ; Ctrl+Maj+N, Alt+Maj+N : faux`.
- `engine.test.ts` : `OH16 S2 clavier : Maj+N choisit la Note ; Entrée : une note au centre, outil Texte ouvert sur elle ; Échap : outil Sélection, note choisie ; Ctrl+Z retire le texte puis la note`
  (fausse fabrique de texte `fakeTextTool` du fichier, ou l'outil réel avec `FakeHost`).

**Preuve bornée** : `cd apps/web && npx vitest run src/engine/tools/shape.test.ts src/engine/input/keys.test.ts 2>&1 | tail -20`
verts, `-t "OH16"` ≥ 5 passed ; `npx vitest run src/engine/engine.test.ts -t "OH16 S2" 2>&1 | tail -20` → 1 passed,
puis le fichier entier vert ; `tsc` propre.

**Étapes** : tests rouges → `gesture.ts`, `tool.ts`, `shape.ts` → verts → `keys.ts` → moteur, `board-session.ts` →
verts → commit `feat(web): sticky note tool (OH16)`.

### Tâche T7 — Panneau d'options : « Redresser les formes » et couleur de note
<a id="tache-t7"></a>

**Objectif** : case « Redresser les formes » dans le panneau du Stylo (P, Tab jusqu'au panneau, Espace) ; quatre
pastilles de couleur de note (Jaune, Rose, Vert, Bleu ; Tab puis flèches) pour l'outil `sticky-note`. Scénarios S1, S3.

**Fichiers** : `apps/web/src/ui/tool-options.ts:13-75` (`OptionKey` `"straighten"`, `"noteColor"`, `OPTION_ORDER`,
`OPEN_BY_DEFAULT`, `BY_TOOL.pen` + `"straighten"` après `"ink"`, `BY_TOOL["sticky-note"] = ["noteColor"]`),
`apps/web/src/ui/OptionsPanel.tsx` (`LABEL` : `straighten: "Formes"`, `noteColor: "Couleur de la note"` ; sections à
côté de `ink`, `:822-830`), `OptionsPanel.test.tsx`, `apps/web/src/ui/rb.css`.

**Interfaces**
- Consomme (T2) : `ItemStyle.straighten`, `ItemStyle.noteColor`, `setItemStyle`.
- Réutilise : `apps/web/src/engine/item-style.ts:6` — `ItemStyle` (`write({ straighten })`, `write({ noteColor })`).
- Réutilise : `apps/web/src/ui/RadioChoices.tsx` — `RadioChoices` (`name="noteColor"`, `look="segment"`, `valueAttr="data-option-value"`, options `jaune|rose|vert|bleu`, libellés `Jaune|Rose|Vert|Bleu`).
- Le rapport porte `Réutilisation : appelé RadioChoices, setItemStyle` ou `… écart — …`.

**Contrat** : section `straighten` : `<label class="rb-check"><input type="checkbox" data-option-value="straighten" checked={cur().straighten} onChange={(e) => write({ straighten: e.currentTarget.checked })} /> Redresser les formes</label>` ;
`rb.css` : `.rb-check` comme `.rb-draw-unique` (`chance.css:29-31` : `min-block-size: var(--rb-btn-m)`, case 28 px,
`accent-color: var(--rf-violet-600)`) ; pastilles : `[data-edit="noteColor"] [data-option-value]` à
`min-block-size: var(--rb-btn-m)`, point de couleur en `::before` (teintes de `NOTE_COLORS`, bord `var(--rf-gray-300)`).

**Contraintes** (recopiées) : G1, G3 (cibles ≥ 48 px, aucun terme technique), G4, G5, G6, G7.

**Inventaire qui s'allonge** : tout test d'`OptionsPanel.test.tsx` qui compare la liste exacte des sections du Stylo
(ajouter `"straighten"` après `"ink"`) ; le nommer dans le rapport.

**Tests rouges** : `OptionsPanel.test.tsx` : `OH16 : Stylo : case « Redresser les formes », Espace la coche (setItemStyle straighten vrai)` ;
`OH16 : outil Note : quatre pastilles Jaune, Rose, Vert, Bleu ; flèche droite choisit Rose (noteColor rose)`.

**Preuve bornée** : `cd apps/web && npx vitest run src/ui/OptionsPanel.test.tsx 2>&1 | tail -20` → vert, `-t "OH16"` →
2 passed ; `npx vitest run src/vocabulaire.test.ts 2>&1 | tail -20` vert ; `tsc` propre.

**Étapes** : tests rouges → `tool-options.ts`, `OptionsPanel.tsx`, `rb.css` → verts → commit
`feat(web): straighten checkbox and note colors in options (OH16)`.

### Tâche T8 — Registre, icône, raccourcis, Aide
<a id="tache-t8"></a>

**Objectif** : vignette « Note » juste avant le Cadre (onglet Classe), entrée `TOOL_TABLE`, icône Lucide
`sticky-note`, ligne Maj+N, section d'Aide « Note et formes » (doigt puis clavier). Scénario S1.

**Fichiers** : `apps/web/src/toolbar.ts:104-134` (`"sticky-note": { label: "Note", choice: "sticky-note" }`),
`apps/web/src/class-tools.ts:38-41` (`{ item: tool("sticky-note") }` juste avant `tool("frame")`), `class-tools.test.ts`,
`apps/web/src/ui/ClassToolsSheet.test.tsx`, `apps/web/src/ui/icons.ts` (`"sticky-note"` dans `ICONS` et `TOOL_ICONS`),
`icons.test.ts`, `THIRD_PARTY_NOTICES.md`, `apps/web/src/ui/shortcuts.ts` (`s("tool-sticky-note", "Outils", "Note", "Maj+N")`,
`WRITE_GESTURES`), `shortcuts.test.ts`, `apps/web/src/ui/HelpPanel.tsx:2`, `:70-80`, `HelpPanel.test.tsx`,
`scripts/essais/oh12-outils-classe-navigateur.mjs:86`, `scripts/essais/oh14-le-temps-navigateur.mjs:175`,
`scripts/essais/oh15-le-hasard-navigateur.mjs:99`.

**Interfaces**
- Consomme (T6) : outil `sticky-note` ; (T3) ligne `to-shape`, icône `shapes`.
- Produit : `WRITE_GESTURES: readonly GridGesture[]` (ids `note-tap`, `note-drag`, `note-key`, `note-color`,
  `straighten`, `to-shape`) ; section `<GestureSection title="Note et formes" rows={WRITE_GESTURES} attrs={{ "data-write-gestures": "" }} />`
  insérée avant « Cadres » (sans `data-group` : la liste `HelpPanel.test.tsx:26` ne bouge pas).
- Réutilise : `apps/web/src/class-tools.ts:19` — `{ item: tool("sticky-note") }`.
- Réutilise : `apps/web/src/ui/shortcuts.ts:20`, `HelpPanel.tsx:70` — `SHORTCUTS`, `GridGesture[]` + `GestureSection`.
- Le rapport porte `Réutilisation : appelé CLASS_TOOLS, TOOL_TABLE, SHORTCUTS, GestureSection` ou `… écart — …`.

**Textes des gestes** (vocabulaire G3) : Note — « Outils de classe, onglet Classe, Note, puis toucher la page » / « Maj+N,
puis Entrée » ; Note à la taille voulue — « Glisser un cadre » / « Maj+N, Entrée, puis Échap » ; Couleur de la note —
« Panneau de l'outil, une pastille » / « Tab jusqu'au panneau, puis flèches » ; Redresser les formes — « Stylo, cocher
« Redresser les formes », puis tracer » / « P, Tab jusqu'au panneau, Espace » ; Convertir en forme — « Choisir le
trait, « Convertir en forme » dans la barre de l'élément » / « Alt+Maj+F ».

**Contraintes** (recopiées) : G1, G3, G4 (Lucide `sticky-note` au commit `7981a0798a` :
`[["path", { d: "M21 9a2.4 2.4 0 0 0-.706-1.706l-3.588-3.588A2.4 2.4 0 0 0 15 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2z" }], ["path", { d: "M15 3v5a1 1 0 0 0 1 1h5" }]]`,
ligne de notice « Note (OH16) : `sticky-note`, lue au même commit `7981a0798a` par `gh api`, recopiée telle quelle. »),
G5, G6, G7. D25 : aucune ligne existante réécrite hors inventaires.

**Inventaires qui s'allongent** (G1) : `class-tools.test.ts:58` (`"sticky-note"` après `"code-block"`) ;
`ClassToolsSheet.test.tsx:40` (`tiles[13]` → `tiles[14]`, commentaire « quinze vignettes ») ; `icons.test.ts` (206 → 207) ;
`HelpPanel.test.tsx:97` (`+ WRITE_GESTURES.length`) ; `shortcuts.test.ts` `EXPECT` (`"tool-sticky-note": ["note", "true"]`
et sa branche `noteKey`) ; essais e2e : `oh12…:86` et `oh15…:99` (14 → 15, libellé « quinze vignettes … Note avant le
Cadre ») et `oh14…:175` (`…,code-block,sticky-note,frame`). Aucune autre attente de ces essais ne change (↓ depuis la
première vignette = Minuteur ; dix → = Tirage au sort ; Fin = Cadre).

**Tests rouges** : `class-tools.test.ts` : `OH16 : Note juste avant le Cadre, quinze vignettes, aucune vignette d'avant ne bouge` ;
`HelpPanel.test.tsx` : `OH16 : section « Note et formes » : une ligne par geste, doigt puis clavier, Maj+N et Alt+Maj+F écrits` ;
`icons.test.ts` : `OH16 : sticky-note recopiée de Lucide (7981a0798a), nommée dans la notice ; Note → sticky-note`.

**Preuve bornée** : `cd apps/web && npx vitest run src/class-tools.test.ts src/ui/ClassToolsSheet.test.tsx src/ui/icons.test.ts src/ui/shortcuts.test.ts src/ui/HelpPanel.test.tsx src/vocabulaire.test.ts 2>&1 | tail -20`
→ tous verts, `-t "OH16"` ≥ 3 passed ; `npx tsc --noEmit -p apps/web 2>&1 | tail -20` propre.

**Étapes** : tests rouges → registre, table, icône, notice, raccourci, gestes, Aide → verts → inventaires des trois
essais → commit `feat(web): Note in class tools, shortcuts and help (OH16)`.

### Tâche T9 — Essai navigateur, branchement e2e, captures 2x
<a id="tache-t9"></a>

**Objectif** : `scripts/essais/oh16-ecrire-plus-vite-navigateur.mjs` (patron `oh15-le-hasard-navigateur.mjs` :
Chromium sans tête, 1 280 × 900, `deviceScaleFactor` 2, doigt par CDP `Input.dispatchTouchEvent` puis clavier),
branché dans `scripts/verifier.sh --e2e` après `oh15` (`:330-331`), captures 2x avant et après. Scénarios S1 à S5.

**Fichiers** : créer `scripts/essais/oh16-ecrire-plus-vite-navigateur.mjs` et
`docs/design/captures/outils-de-classe/ecrire-plus-vite/` ; modifier `scripts/verifier.sh` (deux lignes :
`essai scripts/essais/oh16-ecrire-plus-vite-navigateur.mjs` puis `essai_ok "OH16 écrire plus vite"`).

**Interfaces**
- Consomme : tout ce que livrent T1 à T8 ; sélecteurs `[data-class-tool="sticky-note"]`, `button[data-item="…"]`,
  `#texte-edition`, `[data-options] [data-option-value="straighten"]`, `[data-edit="noteColor"]`,
  action de barre `to-shape`.
- Réutilise : `scripts/essais/commun.mjs`, `gestes.mjs` — `loadPlaywright`, `serve`, `frames`, `item`, `newPage`,
  `tapAt`, `touchDrag`, `saved`, `readState`.
- Traits : `apps/web/src/engine/straighten-traits.ts` chargé par `transformWithEsbuild` de vite
  (`await import(pathToFileURL(join(ROOT, "apps/web/node_modules/vite/dist/node/index.js")).href)`, `loader: "ts"`,
  écrit dans un `.mjs` temporaire puis importé : vérifié, node 22 de la VM n'a pas le retrait des types).
- Le rapport porte `Réutilisation : appelé newPage, touchDrag, saved, transformWithEsbuild` ou `… écart — …`.

**Contrat de l'essai** : helper local `touchPath(page, cdp, pts)` (touchStart au premier point, touchMove un point sur
deux, touchEnd, 400 ms) ; les traits sont tracés en px d'écran à 100 px du bord de la scène (taille d'écran = unités
du jeu). Lectures d'abord (`lu — Id=valeur`), captures ensuite :
- S1 doigt : planche → `lu — vignettes=15`, `[data-class-tool="sticky-note"]` touché, tap sur la page → `#texte-edition`
  visible ; taper « Exercice 3 : en binôme » ; toucher dehors ; `saved` → `lu — S1.note=rect,#fef08a,"Exercice 3 : en binôme"` ;
  glisser la note → texte suit (label sur le même élément) ; « Rose » puis glisser 300 × 120 → `lu — S1.rose=#fecdd3,300x120`.
- S2 clavier : `Shift+N`, `Enter`, 12 lignes tapées → `lu — S2.fontSize=<n>` avec n < 24 ; `Escape` → note choisie ;
  `Control+z` ×2 → éléments −1 puis −1 ; rectangle ordinaire au même texte : la zone s'ouvre à 24 px.
- S3 doigt : Stylo, case cochée au doigt, T01, T06, T09, T12, T16 rejoués → `lu — S3.formes=ellipse,rect,line+polygon,arrow,stroke` ;
  `Control+z` → le rectangle redevient trait ; `Control+y` → rectangle.
- S4 clavier : `p`, Tab jusqu'à la case, Espace (décoche) ; carré tracé → trait ; `v`, clic, `Alt+Shift+F` → rectangle au
  même rang ; spirale T17 → message « Aucune forme reconnue : le trait reste un trait. » et bouton absent ; rond + texte +
  triangle choisis, « Convertir en forme » au doigt → un `Control+z` rend les deux traits.
- S5 : T01, T06, T09, T12, T16, T25 rejoués au doigt, case cochée → six lignes `ok — S5 Txx`.
- Netteté § 10 de `design-cadrage.md` sur l'icône `sticky-note` (patron `sharp` de l'essai OH15).
- `--captures <dossier>` et `--phase avant|apres` : `avant` ne fait que les captures (planche, panneau du Stylo, barre
  d'un trait choisi), sur `--dist /home/adminjd/.cache/tmp/oh16-dist-main` (copie de T1, étape 0) ; `apres` toutes.

**Preuve visuelle** : lectures ci-dessus d'abord (`lu — vignettes=15`, `lu — S2.fontSize=…`, `lu — S3.formes=…`) ; puis
`node scripts/essais/oh16-ecrire-plus-vite-navigateur.mjs --phase avant --dist /home/adminjd/.cache/tmp/oh16-dist-main --captures docs/design/captures/outils-de-classe/ecrire-plus-vite`
et `… --phase apres --captures docs/design/captures/outils-de-classe/ecrire-plus-vite` (build de la branche :
`nice -n 19 pnpm --filter @roomboard/web build`) ; décrire au rapport chaque capture `apres-*.png` (planche avec la
Note avant le Cadre, note jaune au texte réduit, case cochée, rectangle redressé).

**Contraintes** (recopiées) : G1, G2, G3 (doigt d'abord, clavier ensuite ; aucun glisser HTML5), G4, G5, G6 (l'e2e
attend seul sa place ; jamais `tauri build`), G7, G8.

**Preuve bornée** : `cd /home/adminjd/.cache/tmp/oh16-roomboard && node scripts/essais/oh16-ecrire-plus-vite-navigateur.mjs 2>&1 | tail -30`
→ dernière ligne `oh16-ecrire-plus-vite : OK`, ≥ 6 lignes `ok — S5` ; `git diff --stat origin/main -- crates/` vide ;
`node scripts/essais/cli-essai.mjs 2>&1 | tail -3` → `CLI : OK`. La suite complète `verifier.sh --e2e` est jouée par
l'orchestrateur à la clôture.

**Étapes** : écrire l'essai (rouge tant que la page n'est pas construite) → build web → vert → captures avant et après
→ ligne dans `verifier.sh` → commit `test(e2e): OH16 browser test and 2x captures` (chaque fichier et chaque capture
ajoutés un par un).
