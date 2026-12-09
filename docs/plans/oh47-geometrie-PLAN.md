# OH47 · Géométrie — chapitre 6, lot B (M5, M6, M7, M17) — plan d'exécution

> Exécution : étage 3 de nouvelle-feature — l'orchestrateur lit la table, une tâche = sa section.

**Spec** : `docs/plans/oh47-geometrie-cadrage.md` (décisions 1 à 38, DA-1 à DA-6, S1 à S5).
**But** : poser polygones réguliers et triangles en un geste (M5), lire les angles (bulle en tournant, angles aux
sommets, M6), tourner autour d'un point choisi en gardant ou non la figure de départ (M7), tendre des élastiques sur
un géoplan (M17), au doigt puis au clavier, sans toucher au cœur Rust ni au format.
**Architecture** : tout vit côté TS. Un polygone et un élastique sont des lignes fermées ordinaires, écrites par un
écrivain partagé (`closed-ring.ts`, sorti du Tracé). La rotation autour d'un point est un calcul TS (`planRotateAbout`)
écrit en `Transform` par lot (une étape). Angles, centre, réglages : état de session du moteur et de l'outil Sélection,
jamais enregistré ; les angles s'affichent dans un calque SVG hors canevas. Le géoplan est un modèle de grille
(`dots`) plus un style « Élastique » passé au Tracé par le moteur.
**Pile** : TypeScript + Solid, Vitest (happy-dom), Playwright (Chromium sans tête). Aucune ligne Rust.

**Choix de rédaction** : code complet pour les fonctions pures (anneaux, angles intérieurs, rotation autour d'un point,
modèle Géoplan, style élastique), l'outil Polygone, l'écriture de la rotation et pour tous les tests ; pour le câblage
d'interface (moteur, barres, panneau, App, essai), un contrat précis (fichier, symbole, signature, comportement, test),
le code complet alourdirait le plan sans rien décider de plus.

| id | titre | dépend de | fichiers touchés | worktree | subagent | preuve | scénario | section |
|----|-------|-----------|------------------|----------|----------|--------|----------|---------|
| T1 | Contrats des outils et écrivain de ligne fermée partagé | — | apps/web/src/engine/tools/tool.ts, apps/web/src/engine/tools/closed-ring.ts, apps/web/src/engine/tools/closed-ring.test.ts, apps/web/src/engine/tools/trace.ts | isolé | implementeur-tdd | vitest closed-ring ≥ 3 tests `OH47` ; trace.test vert ; tsc code 0 | S1, S5 | #tache-t1 |
| T2 | Fonctions pures : anneaux, angles, rotation autour d'un point, Géoplan, élastique | — | apps/web/src/engine/tools/polygon.ts, apps/web/src/engine/tools/polygon.test.ts, apps/web/src/engine/tools/angles.ts, apps/web/src/engine/tools/angles.test.ts, apps/web/src/core/arrange.ts, apps/web/src/core/arrange.test.ts, apps/web/src/grid-edit.ts, apps/web/src/grid-edit.test.ts, apps/web/src/ui/GridPanel.test.tsx, apps/web/src/engine/elastic.ts, apps/web/src/engine/elastic.test.ts | isolé | implementeur-tdd | vitest polygon ≥ 9, angles ≥ 8, arrange ≥ 3, grid-edit ≥ 2, elastic ≥ 3 tests `OH47` ; GridPanel vert | S1, S3, S4, S5 | #tache-t2 |
| T3 | Bulle d'angle, menu de 48 px, marque du centre | — | apps/web/src/ui/trace-hud.ts, apps/web/src/ui/trace-hud.test.ts, apps/web/src/ui/cell-menu.ts, apps/web/src/ui/cell-menu.test.ts, apps/web/src/engine/render/overlay.ts, apps/web/src/engine/render/overlay.test.ts, apps/web/src/engine/render/canvas2d.ts, apps/web/src/engine/render/canvas2d.test.ts, apps/web/src/ui/rb.css | isolé | implementeur-tdd | vitest trace-hud ≥ 2, cell-menu ≥ 2, overlay ≥ 1, canvas2d ≥ 1 tests `OH47` ; test OG73 de l'origine vert | S2, S4 | #tache-t3 |
| T4 | Outil Polygone (geste et Entrée) | T1, T2 | apps/web/src/engine/tools/polygon.ts, apps/web/src/engine/tools/polygon.test.ts | isolé | implementeur-tdd | vitest polygon ≥ 9 tests `OH47 outil` en plus de ceux de T2 | S1 | #tache-t4 |
| T5 | Sélection : centre de rotation, mode centre, appui long | T1, T3 | apps/web/src/engine/tools/select.ts, apps/web/src/engine/tools/select.test.ts | isolé | concepteur-critique | vitest select ≥ 8 tests `OH47 centre` ; tests existants de select verts | S4 | #tache-t5 |
| T6 | Moteur et registre : Polygone, Élastique, Géoplan, lettre F | T2, T4 | apps/web/src/engine/input/gesture.ts, apps/web/src/engine/engine.ts, apps/web/src/engine/engine.test.ts, apps/web/src/app/board-session.ts, apps/web/src/engine/input/keys.ts, apps/web/src/engine/input/keys.test.ts, apps/web/src/engine/input/router.ts, apps/web/src/ui/stage-focus.ts, apps/web/src/toolbar.ts, apps/web/src/ui/Toolbar.tsx, apps/web/src/class-tools.ts, apps/web/src/class-tools.test.ts, apps/web/src/ui/ClassToolsSheet.test.tsx, apps/web/src/profile-edit.test.ts, apps/web/src/ui/icons.ts, apps/web/src/ui/icons.test.ts, THIRD_PARTY_NOTICES.md, apps/web/src/app/toolbar-host.ts, apps/web/src/app/toolbar-host.test.ts, apps/web/src/ui/App.tsx | isolé | implementeur-tdd | vitest engine ≥ 5, keys ≥ 1, icons ≥ 1, toolbar-host ≥ 1 tests `OH47` ; class-tools, ClassToolsSheet, profile-edit verts ; tsc code 0 | S1, S5 | #tache-t6 |
| T7 | Sélection : tourner autour du centre, garder la figure, bulle | T2, T3, T5 | apps/web/src/engine/tools/select.ts, apps/web/src/engine/tools/select.test.ts | isolé | concepteur-critique | vitest select ≥ 6 tests `OH47 rotation` ; tests OG33 de rotation verts | S2, S4 | #tache-t7 |
| T8 | Moteur : rotation autour du centre, copie tournée, angles montrés | T6, T7 | apps/web/src/engine/engine.ts, apps/web/src/engine/engine.test.ts, apps/web/src/app/board-session.ts | isolé | concepteur-critique | vitest engine ≥ 10 tests `OH47` ; tests OG73/OH71 de `reflect` et mirror.test verts | S2, S3, S4 | #tache-t8 |
| T9 | Panneau d'options : nombre de côtés, triangles, élastique | T6 | apps/web/src/ui/tool-options.ts, apps/web/src/ui/tool-options.test.ts, apps/web/src/ui/OptionsPanel.tsx, apps/web/src/ui/OptionsPanel.test.tsx, apps/web/src/ui/rb.css | isolé | implementeur-tdd | vitest tool-options ≥ 3, OptionsPanel ≥ 4 tests `OH47` | S1, S5 | #tache-t9 |
| T10 | Aide : lettre F et gestes de la géométrie | T6 | apps/web/src/ui/shortcuts.ts, apps/web/src/ui/shortcuts.test.ts, apps/web/src/ui/HelpPanel.test.tsx | isolé | implementeur-tdd | vitest shortcuts ≥ 2, HelpPanel ≥ 1 tests `OH47` ; vocabulaire.test vert | S1, S2, S3, S4, S5 | #tache-t10 |
| T11 | Barre de l'élément et calque des angles | T8 | apps/web/src/ui/object-bar.ts, apps/web/src/ui/object-bar.test.ts, apps/web/src/ui/item-state.ts, apps/web/src/app/toolbar-host.ts, apps/web/src/app/workspace.ts, apps/web/src/ui/App.tsx, apps/web/src/ui/AngleLayer.tsx, apps/web/src/ui/AngleLayer.test.tsx, apps/web/src/ui/icons.ts, apps/web/src/ui/icons.test.ts, THIRD_PARTY_NOTICES.md | isolé | implementeur-tdd | vitest object-bar ≥ 4, AngleLayer ≥ 2, icons ≥ 1 tests `OH47` ; tsc code 0 | S3, S4 | #tache-t11 |
| T12 | Essai navigateur, captures, table des gestes | T9, T10, T11 | scripts/essais/geometrie-navigateur.mjs, scripts/verifier.sh, scripts/tests/verifier-e2e.test.sh, docs/design/captures/geometrie/*.png, docs/essais/geometrie.md | isolé | implementeur-tdd | `geometrie-navigateur : OK` (≥ 50 lignes `ok —`, S1 à S5 doigt puis clavier) ; `geometrie-navigateur (avant) : OK` ; ≥ 12 captures ; `verifier-e2e.test.sh` OK | S1, S2, S3, S4, S5 | #tache-t12 |

**Vagues** (aucune paire d'une même vague ne partage un fichier) :
- V1 : T1, T2, T3 (parallèles).
- V2 : T4, T5 (parallèles).
- V3 : T6, T7 (parallèles).
- V4 : T8, T9, T10 (parallèles).
- V5 : T11.
- V6 : T12.

Chemin critique : T1 → T4 → T6 → T8 → T11 → T12 (et T3 → T5 → T7 → T8).

## Global Constraints

- **GC1 TDD** : test rouge d'abord, lancé et vu rouge (sortie gardée pour le rapport), puis le code, puis vert.
- **GC2 Cœur et format** : aucun changement sous `crates/`, aucune commande, aucun champ ni sorte nouvelle, aucun schéma ; un fichier d'avant le lot s'ouvre à l'identique.
- **GC3 Dépendances** : aucune ; `package.json`, `pnpm-lock.yaml`, `Cargo.toml` intouchés.
- **GC4 Vocabulaire** : aucun mot de `apps/web/vocabulaire-interdit.json` à l'écran (dont « objet », « vectoriel », « métrique », « asset », « pixel », « rendu ») ni « pivot » ; rien ajouté à `apps/web/vocabulaire-dette.json`. Noms retenus : « Polygone », « Nombre de côtés », « Triangle équilatéral », « Triangle isocèle », « Triangle rectangle », « Carré », « Angles », « Centre de rotation », « Retirer le centre », « Garder la figure de départ », « Géoplan », « Élastique », « Sans ».
- **GC5 Annulation** : chaque pose (polygone, élastique, Géoplan) et chaque rotation (en place ou copie) = une seule étape d'annulation.
- **GC6 Tactile d'abord, clavier ensuite** : cibles de 48 px (sauf les trois boutons de la barre de l'élément, format OG41 gardé, #35b) ; événements de pointeur, jamais le glisser HTML5 ; chaque geste a sa touche.
- **GC7 Tests** : aucun seuil ni délai de test relevé ; aucun test sauté, désactivé ou isolé (`.skip`, `.only`, `.todo`) ; une liste figée qui change (galerie, onglet Maths, catalogue) est mise à jour, jamais supprimée.
- **GC8 Commits** : message en anglais ; `git -C <worktree> add <fichier>` un par un (jamais `git add -A`, `git add .`, `git commit -a`) ; `git -C <worktree> commit --author="jejeasterix <jejeasterix@users.noreply.github.com>" -m "<message>" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"` ; ne pas toucher la PR 133 ni sa branche ; aucun push.
- **GC9 Preuves bornées** : `npx vitest run <fichiers>` dans `apps/web` (fichiers de la tâche seulement), `npx tsc --noEmit -p apps/web` ; jamais la suite complète, ni `scripts/verifier.sh`, ni `cargo`, ni `tauri build` (l'orchestrateur joue la suite complète et l'e2e à la fin).
- **GC10 Hors zone** : sans centre posé, la rotation (poignée, Alt+T, Maj+R) écrit exactement comme aujourd'hui ; le Symétrique et le Tracé écrivent les mêmes commandes qu'avant.
- **GC11 Préparation d'un worktree de tâche** (bloc P, avant tout test) :
  ```bash
  cd <worktree>
  [ -d node_modules ] || pnpm install --frozen-lockfile 2>&1 | tail -3
  for d in wasm wasm-formats; do [ -d apps/web/src/$d ] || cp -r /home/adminjd/.cache/tmp/oh47-wt/apps/web/src/$d apps/web/src/$d; done
  ```
  (modules Wasm du départ, construits à 08:20 par `verifier.sh` sur `9416d170` ; jamais reconstruits : le lot ne touche pas au Rust).

**Commandes de preuve** (formes bornées, `<wt>` = worktree de la tâche) :
- **V (vitest)** : `cd <wt>/apps/web && npx vitest run <fichiers> --reporter=verbose 2>&1 | grep -E "OH47|Test Files|Tests |FAIL|×" | tail -60` — réussite : `Tests  N passed`, aucune ligne `FAIL` ni `×`, et les noms attendus présents ; échec : `FAIL `, `×`, code non nul.
- **T (types)** : `cd <wt> && npx tsc --noEmit -p apps/web 2>&1 | tail -15; echo "code tsc : ${PIPESTATUS[0]}"` — réussite : aucune ligne `error TS`, `code tsc : 0`.

## Review Focus

1. **Centre posé sur une autre page** (cadrage #20, S4 « changer de page : la marque disparaît ») : un centre d'une autre page n'est jamais utilisé par la rotation ; changer de page le retire, changer d'outil le garde → T5 `OH47 centre : autre page ignorée, leave("page") retire, leave("tool") garde`.
2. **Sommets en double ou alignés d'une ligne fermée** (#17, effet de bord : lignes fermées du Tracé et polygones modifiés à la main) : aucun `NaN`, un sommet plat vaut 180°, un doublon est sauté → T2 `OH47 vertexAngles : doublon sauté, sommet plat à 180°, direction vers l'intérieur`.
3. **Angle total négatif ou au-delà d'un tour** (#14, S2) : la bulle dit « 330° », jamais « −30° » ni « 360° » → T7 `OH47 rotation : bulle ramenée à 0-359°`.
4. **Touche « + » en AZERTY (avec Maj), pavé numérique, Ctrl+= de l'indice** (#11, OH46) : « + » avec Maj compte, Ctrl+= reste au texte → T2 `OH47 polygonSidesKey`.
5. **Élément supprimé ou annulé pendant que ses angles sont montrés** (#19, « un élément supprimé en sort ») : plus aucune marque, aucun plantage, « Angles » de nouveau non pressé → T8 `OH47 angles : élément supprimé puis annulation`.

---

### Tâche T1 — Contrats des outils et écrivain de ligne fermée partagé

**Objectif** : poser en une fois les contrats que les tâches suivantes consomment (`ToolContext`, `SelectionTool`,
`PolygonTool`, `RotationCenter`) et sortir `writeClosed` du Tracé dans `engine/tools/closed-ring.ts` (DA-1, #4), sans
changer d'un octet ce que le Tracé écrit. Préparer aussi la construction « avant » des captures.

**Fichiers** : `apps/web/src/engine/tools/tool.ts:15-151` ; neufs `apps/web/src/engine/tools/closed-ring.ts`,
`apps/web/src/engine/tools/closed-ring.test.ts` ; `apps/web/src/engine/tools/trace.ts:92-97` (`boxOf`), `:196-219`
(`writeClosed`), `:229` (`boxOf` dans `settle`).

**Interfaces**
- Consomme : `CoreDocument.extract`, `insertFragment` (`core/api.ts:585`) ; `ToolContext.insert` (`tool.ts:47`).
- Produit :
  - `export interface RotationCenter { readonly page: string; readonly x: number; readonly y: number }` (tool.ts).
  - `ToolContext.viewCenter?(): readonly [number, number]` ; `ToolContext.rotateAbout?(ids: readonly string[], deg: number, c: readonly [number, number], keep: boolean): boolean` ; `ToolContext.keepOriginal?(): boolean`.
  - `SelectionTool.center?(): RotationCenter | null` ; `setCenter?(c: RotationCenter | null): void` ; `centerMode?(on: boolean): boolean` ; `centering?(): boolean` ; `centerKey?(e: KeyLike): boolean` ; `showAngle?(): void`.
  - `export interface PolygonTool extends GestureTool { key(e: KeyLike): boolean }`.
  - `closed-ring.ts` : `export function ringBox(ring: readonly Pt[]): readonly [number, number, number, number]` ; `export function writeClosedRing(ctx: Pick<ToolContext, "doc" | "insert">, page: string, ring: readonly Pt[], style: StrokeStyle, fill: string | null, look?: Look): Change | null`.
- Réutilise : `apps/web/src/engine/tools/trace.ts:198` — `writeClosed` (fermeture interne) sort en `writeClosedRing` ; le Tracé l'appelle (étendre, extraction).
- Réutilise : `apps/web/src/engine/tools/trace.ts:221` — `settle` inchangé (réutiliser ; il appelle `writeClosed`, devenu un appel à `writeClosedRing`).

**Test et commande bornée**
- V sur `src/engine/tools/closed-ring.test.ts src/engine/tools/trace.test.ts` — attendu : ≥ 3 tests `OH47` passés (noms ci-dessous), tous les tests de `trace.test.ts` passés sans modification de ce fichier.
- T — `code tsc : 0`.

**Contraintes** (recopiées) : GC1 TDD ; GC2 aucun changement du cœur ni du schéma ; GC3 aucune dépendance ; GC7 aucun seuil relevé, aucun test sauté ; GC8 commits (anglais, auteur, `Co-Authored-By`, fichiers un par un, PR 133 intouchée) ; GC9 preuves bornées ; GC10 le Tracé écrit les mêmes commandes ; GC11 bloc P.

**Interdits** : modifier `trace.test.ts` ; changer la suite de commandes (extrait vide, `AddShape rect`, `ShapeToPolygon`, `SetLinePoints`, `insert`) ; ajouter une implémentation des nouveaux membres d'interface (ils restent optionnels et vides ici).

**Critère « terminé »** : tests `OH47` verts, `trace.test.ts` vert inchangé, tsc 0, `/home/adminjd/.cache/tmp/oh47-avant/dist/index.html` présent ; rapport avec la ligne `Réutilisation : appelé engine/tools/trace.ts (writeClosed → writeClosedRing)` ou `Réutilisation : écart — <pourquoi>`.

**Étapes**
- [ ] 0. Bloc P (GC11). Puis, une seule fois pour le chantier (construction de `main` 9416d170 faite par `verifier.sh` à 08:20, gardée pour les captures « avant » de T12) :
  ```bash
  [ -d /home/adminjd/.cache/tmp/oh47-avant/dist ] || { mkdir -p /home/adminjd/.cache/tmp/oh47-avant && cp -r /home/adminjd/.cache/tmp/oh47-wt/apps/web/dist /home/adminjd/.cache/tmp/oh47-avant/dist; }
  ls /home/adminjd/.cache/tmp/oh47-avant/dist/index.html
  ```
- [ ] 1. Écrire `apps/web/src/engine/tools/closed-ring.test.ts` :
  ```ts
  import { describe, expect, it } from "vitest";
  import { fakeCore } from "../../core/fake-core";
  import type { ShapeElement } from "../../core/api";
  import type { Pt } from "../../core/shapes";
  import { worldPoints } from "./line-points";
  import { ringBox, writeClosedRing } from "./closed-ring";

  const PEN = { color: "#000000", width: 4 };

  function setup() {
    const doc = fakeCore.blank();
    const page = doc.pageIds()[0]!;
    let inserts = 0;
    const ctx = {
      doc,
      insert: (src: typeof doc) => {
        inserts++;
        return doc.insertFragment(src, page, 0, 0);
      },
    };
    return { doc, page, ctx, inserts: () => inserts };
  }

  describe("OH47 closed-ring (DA-1)", () => {
    it("OH47 writeClosedRing : une ligne fermée aux sommets donnés, insérée en une transaction, une étape", () => {
      const { doc, page, ctx, inserts } = setup();
      const ring: Pt[] = [[0, 0], [100, 0], [50, -80]];
      const ch = writeClosedRing(ctx, page, ring, PEN, "#ffec99");
      expect(ch).not.toBeNull();
      expect(inserts()).toBe(1);
      const id = ch!.ids[0]!;
      const v = doc.element(id) as ShapeElement;
      expect(v.kind).toBe("shape");
      expect(v.shape.shape).toBe("line");
      expect(v.shape.polygon).toBe(true);
      expect(v.shape.fill).toBe("#ffec99");
      const pts = worldPoints(v);
      expect(pts).toHaveLength(3);
      pts.forEach((p, k) => {
        expect(p[0]).toBeCloseTo(ring[k]![0], 6);
        expect(p[1]).toBeCloseTo(ring[k]![1], 6);
      });
      doc.undo();
      expect(doc.element(id)).toBeNull();
      expect(doc.elementIds(page)).toEqual([]);
    });
    it("OH47 writeClosedRing : sans insert, null et rien d'écrit ; refus du cœur (2 sommets), null et rien d'écrit", () => {
      const { doc, page, ctx } = setup();
      expect(writeClosedRing({ doc }, page, [[0, 0], [10, 0], [0, 10]], PEN, null)).toBeNull();
      expect(writeClosedRing(ctx, page, [[0, 0], [10, 10]], PEN, null)).toBeNull();
      expect(doc.elementIds(page)).toEqual([]);
    });
    it("OH47 ringBox : boîte des sommets", () => {
      expect(ringBox([[3, 4], [-1, 9], [5, 0]])).toEqual([-1, 0, 5, 9]);
    });
  });
  ```
- [ ] 2. V sur `src/engine/tools/closed-ring.test.ts` — attendu : `FAIL` (module `./closed-ring` introuvable).
- [ ] 3. Écrire `apps/web/src/engine/tools/closed-ring.ts` :
  ```ts
  /**
   * OH47 (DA-1, #4) : ligne fermée écrite en une étape, sortie de `writeClosed` du Tracé (OG71 D4, DA-1) : forme composée
   * dans un extrait vide (`AddShape rect` sur la boîte des sommets, `ShapeToPolygon`, `SetLinePoints`), insérée par
   * `ctx.insert` en une transaction. Patron de `engine.duplicate` ; l'extrait est libéré dans tous les cas. Appelée par le
   * Tracé (et l'Élastique) et par le Polygone.
   */
  import type { Change, StrokeStyle } from "../../core/api";
  import type { Look } from "../../core/look";
  import type { Pt } from "../../core/shapes";
  import type { ToolContext } from "./tool";

  /** Boîte `[x0, y0, x1, y1]` des sommets. */
  export function ringBox(ring: readonly Pt[]): readonly [number, number, number, number] {
    const xs = ring.map((p) => p[0]);
    const ys = ring.map((p) => p[1]);
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  }

  /** Change de l'insertion (ids : la forme posée), ou null : pas d'`insert`, ou refus du cœur (rien d'écrit). */
  export function writeClosedRing(
    ctx: Pick<ToolContext, "doc" | "insert">,
    page: string,
    ring: readonly Pt[],
    style: StrokeStyle,
    fill: string | null,
    look?: Look,
  ): Change | null {
    if (ctx.insert === undefined) return null;
    const frag = ctx.doc.extract(page, []);
    try {
      const p = frag.pageIds()[0];
      if (p === undefined) return null;
      const [x0, y0, x1, y1] = ringBox(ring);
      const id = frag.apply({ type: "AddShape", page: p, shape: "rect", x0, y0, x1, y1, style, fill, ...(look ? { look } : {}) }).ids[0];
      if (id === undefined) return null;
      frag.apply({ type: "ShapeToPolygon", id });
      frag.apply({ type: "SetLinePoints", id, points: ring.flat(), start: null, end: null });
      return ctx.insert(frag);
    } catch {
      return null;
    } finally {
      frag.free();
    }
  }
  ```
- [ ] 4. Dans `trace.ts` : supprimer `function boxOf` (`:92-97`), importer `import { ringBox, writeClosedRing } from "./closed-ring";`, remplacer `boxOf(` par `ringBox(` (dans `settle`, `:229`), et remplacer le corps de `writeClosed` (`:196-219`) par :
  ```ts
  /** D4, DA-1 ; OH47 (DA-1) : écrivain partagé avec le Polygone (`closed-ring.ts`). */
  const writeClosed = (d: Draft, ring: readonly Pt[]): boolean =>
    writeClosedRing(ctx, d.page, ring, d.style, d.fill, d.closedLook) !== null;
  ```
- [ ] 5. Dans `tool.ts`, ajouter (types seulement) :
  ```ts
  /** OH47 (#20, DA-4) : centre de rotation posé par l'enseignant (unités de page), avec sa page ; jamais enregistré. */
  export interface RotationCenter { readonly page: string; readonly x: number; readonly y: number }
  ```
  dans `ToolContext` (après `reflect?`) :
  ```ts
  /** OH47 (#11) : centre de la vue montrée, unités de page ; absent (faux des tests) : l'outil se replie sur `CURSOR_HOME_PX`. */
  viewCenter?(): readonly [number, number];
  /** OH47 (#24, #25, #27, DA-3) : tourne `ids` de `deg` degrés (sens horaire à l'écran) autour de `c`, une étape ; `keep` :
   *  pose une copie tournée et laisse l'original. Faux si rien n'est écrit ; absent : sans effet. */
  rotateAbout?(ids: readonly string[], deg: number, c: readonly [number, number], keep: boolean): boolean;
  /** OH47 (#27) : interrupteur « Garder la figure de départ » ; absent : éteint. */
  keepOriginal?(): boolean;
  ```
  dans `SelectionTool` (après `mirrorKey?`) :
  ```ts
  /** OH47 (#20) : centre posé sur la page montrée, ou null. */
  center?(): RotationCenter | null;
  /** OH47 : pose ou retire le centre (menu de l'appui long, « Retirer le centre », moteur). */
  setCenter?(c: RotationCenter | null): void;
  /** OH47 (#22) : ouvre (vrai) ou ferme le mode centre ; ouvrir est faux sans sélection ; fermer est faux s'il est fermé. */
  centerMode?(on: boolean): boolean;
  /** OH47 : le mode centre est ouvert. */
  centering?(): boolean;
  /** OH47 (#22) : touche du mode centre (flèches, Entrée, Échap) ; vrai si prise. */
  centerKey?(e: KeyLike): boolean;
  /** OH47 (#16) : bulle de l'angle total au-dessus du cadre, cachée 1,5 s après le dernier appel. */
  showAngle?(): void;
  ```
  et après `PointTool` :
  ```ts
  /** OH47 (DA-2) : outil Polygone. Entrée pose la figure au centre de la vue (− et + : moteur, `polygonSidesKey`). */
  export interface PolygonTool extends GestureTool {
    /** Entrée (pose au centre de la vue, sans répétition) ; vrai si prise. */
    key(e: KeyLike): boolean;
  }
  ```
- [ ] 6. V sur `src/engine/tools/closed-ring.test.ts src/engine/tools/trace.test.ts` puis T — attendu : 3 tests `OH47` verts, `trace.test.ts` vert, `code tsc : 0`.
- [ ] 7. Commit (GC8) : fichiers `apps/web/src/engine/tools/closed-ring.ts`, `closed-ring.test.ts`, `trace.ts`, `tool.ts` ; message `refactor(oh47): share the closed-ring writer and declare geometry tool contracts`.

---

### Tâche T2 — Fonctions pures : anneaux, angles, rotation autour d'un point, Géoplan, élastique

**Objectif** : toutes les fonctions pures du lot, testées seules : anneaux des polygones (#5, #6) et réglage de
l'outil (#8, #9, #11), angles intérieurs aux sommets (#17), rotation autour d'un point et membres logés dans un tableau
(#24, #25), modèle de grille « Géoplan » (#28 à #30), style « Élastique » et ses six couleurs (#31 à #33).

**Fichiers** : neufs `apps/web/src/engine/tools/polygon.ts`, `polygon.test.ts`, `apps/web/src/engine/tools/angles.ts`,
`angles.test.ts`, `apps/web/src/engine/elastic.ts`, `apps/web/src/engine/elastic.test.ts` ;
`apps/web/src/core/arrange.ts:126-151` (après `planRotate`) ; `apps/web/src/core/arrange.test.ts` (fin) ;
`apps/web/src/grid-edit.ts:369-400` ; `apps/web/src/grid-edit.test.ts:268-270`, `:298` et fin ;
`apps/web/src/ui/GridPanel.test.tsx:250-277`.

**Interfaces**
- Consomme : `Pt` (`core/shapes.ts:14`), `applyMatrix`, `boxPolygon`, `isClosedShape` (`core/shapes.ts`) ; `worldPoints` (`engine/tools/line-points.ts:24`) ; `twiceArea` (`engine/tools/grid-walk.ts:212`) ; `inEditable`, `KeyLike` (`engine/input/keys.ts`) ; `rotationMatrix`, `applyFull` (interne), `ArrangeMember`, `ArrangeUnit` (`core/arrange.ts`) ; `draftOf`, `withSnap`, `withTemplate`, `toGrid`, `GridScale` (`grid-edit.ts`) ; `ItemStyle` (`engine/item-style.ts`).
- Produit :
  - `polygon.ts` : `MIN_SIDES = 3`, `MAX_SIDES = 12`, `type TriangleKind = "equilateral" | "isosceles" | "right"`, `interface PolygonOpts { readonly sides: number; readonly triangle: TriangleKind }`, `DEFAULT_POLYGON: PolygonOpts` (3, équilatéral), `clampSides(n: number): number`, `stepSides(o: PolygonOpts, d: number): PolygonOpts`, `framed(o: PolygonOpts): boolean`, `regularRing(a: Pt, b: Pt, n: number): Pt[]`, `isoscelesRing(a: Pt, c: Pt): Pt[]`, `rightRing(a: Pt, c: Pt): Pt[]`, `ringOf(o: PolygonOpts, a: Pt, b: Pt): Pt[]`, `polygonSidesKey(e: KeyLike): -1 | 1 | null`.
  - `angles.ts` : `interface VertexAngle { readonly at: Pt; readonly inward: Pt; readonly deg: number }`, `interface AngleMark extends VertexAngle { readonly id: string }`, `cornersOf(v: ElementView): Pt[] | null`, `vertexAngles(pts: readonly Pt[]): VertexAngle[]`.
  - `arrange.ts` : `planRotateAbout(units: readonly ArrangeUnit[], deg: number, cx: number, cy: number): Array<readonly [string, Matrix]>` ; `splitCellGuests(members: readonly ArrangeMember[], tableOf: (id: string) => string | null): { readonly members: ArrangeMember[]; readonly guests: Array<readonly [string, string]> }`.
  - `grid-edit.ts` : `GridTemplate.lineWidth?: number` ; `GEOPLAN_COLOR = "#182946"` ; `GEOPLAN: GridTemplate` (id `geoplan`) ; `geoplanGrid(cur: GridView | null, s: GridScale): GridView | null`.
  - `elastic.ts` : `ELASTIC_WIDTH = 8`, `ELASTIC_COLORS: readonly { readonly color: string; readonly label: string }[]`, `DEFAULT_ELASTIC: string`, `traceStyleOf(item: ItemStyle, elastic: string | null): ItemStyle`.
- Réutilise : aucun module pour les anneaux (`regular|polygon|isoscel` : rien hors import) — nouveau module `engine/tools/polygon.ts` (liste du cadrage, « nouveau module »).
- Réutilise : `apps/web/src/core/arrange.ts:127` — `rotationMatrix(cx, cy, deg)` et `:110` `applyFull` (interne) ; ajout `planRotateAbout` (étendre).
- Réutilise : `apps/web/src/core/shapes.ts:16`, `:150`, `:202` — `linePath`, `boxPolygon`, `applyMatrix` ; `apps/web/src/engine/tools/line-points.ts:24` — `worldPoints(v)` (réutiliser).
- Réutilise : `apps/web/src/engine/tools/grid-walk.ts:212` — `twiceArea(pts)` (réutiliser).
- Réutilise : aucun module pour les angles (`vertexAngle|angleAt|interior` : rien) — nouveau module `engine/tools/angles.ts` (liste du cadrage).
- Réutilise : `apps/web/src/grid-edit.ts:381`, `:393` — `GRID_TEMPLATES`, `withTemplate` ; `GridTemplate.lineWidth?` lu par `withTemplate` (étendre).
- Réutilise : `apps/web/src/grid-edit.ts:102`, `:232`, `:248`, `:319` — `draftOf`, `withSnap`, `toGrid`, `gridScaleOf` : `geoplanGrid` = `toGrid(withSnap(withTemplate(draftOf(cur), GEOPLAN, s), true))` (réutiliser).
- Réutilise : `apps/web/src/ui/open-color.ts:8-24` — `OPEN_COLOR`, nuance 800 : valeurs recopiées dans `ELASTIC_COLORS` (le moteur n'importe aucune valeur de `ui/`), égalité vérifiée par test (réutiliser).
- Réutilise : `apps/web/src/ui/tool-options.ts:110` — `WIDTHS` « Épais » = 8 : `ELASTIC_WIDTH` (réutiliser la valeur).

**Test et commande bornée**
- V sur `src/engine/tools/polygon.test.ts src/engine/tools/angles.test.ts src/core/arrange.test.ts src/grid-edit.test.ts src/ui/GridPanel.test.tsx src/engine/elastic.test.ts` — attendu : `Tests  N passed`, ≥ 9 tests `OH47` dans polygon, ≥ 8 dans angles, ≥ 3 dans arrange, ≥ 2 dans grid-edit, ≥ 3 dans elastic, dont `OH47 polygonSidesKey` (Review Focus 4, cadrage #11) et `OH47 vertexAngles : doublon sauté, sommet plat à 180°, direction vers l'intérieur` (Review Focus 2, cadrage #17).
- T — `code tsc : 0`.

**Contraintes** (recopiées) : GC1 TDD ; GC2 aucun changement du cœur ni du schéma (sorte `dots` existante, aucun champ de grille nouveau) ; GC3 aucune dépendance ; GC4 vocabulaire (libellés « Géoplan », couleurs « Rouge » … « Violet ») ; GC7 aucun seuil relevé, aucun test sauté ; listes figées de la galerie mises à jour, jamais retirées ; GC8 commits ; GC9 preuves bornées ; GC11 bloc P.

**Interdits** : importer une valeur de `ui/` depuis `engine/` (types seuls) ; une sorte de grille nouvelle ; un calcul de nœud maison (les sommets aimantés passent par `magnetPoint`, en T4).

**Critère « terminé »** : tous les tests nommés verts, tsc 0 ; rapport avec les lignes `Réutilisation : appelé core/arrange.ts (rotationMatrix, applyFull)`, `… grid-edit.ts (withTemplate, draftOf, withSnap, toGrid)`, `… line-points.ts (worldPoints)`, `… grid-walk.ts (twiceArea)` ou `Réutilisation : écart — <pourquoi>`.

**Étapes**
- [ ] 0. Bloc P (GC11).
- [ ] 1. Écrire `apps/web/src/engine/tools/polygon.test.ts` :
  ```ts
  import { describe, expect, it } from "vitest";
  import type { Pt } from "../../core/shapes";
  import type { KeyLike } from "../input/keys";
  import { DEFAULT_POLYGON, MAX_SIDES, MIN_SIDES, framed, isoscelesRing, polygonSidesKey, regularRing, rightRing, ringOf, stepSides, type PolygonOpts } from "./polygon";

  const close = (got: readonly Pt[], want: readonly Pt[]): void => {
    expect(got).toHaveLength(want.length);
    got.forEach((p, k) => {
      expect(p[0]).toBeCloseTo(want[k]![0], 6);
      expect(p[1]).toBeCloseTo(want[k]![1], 6);
    });
  };
  const side = (r: readonly Pt[], k: number): number => {
    const p = r[k]!;
    const q = r[(k + 1) % r.length]!;
    return Math.hypot(q[0] - p[0], q[1] - p[1]);
  };
  const key = (k: string, mods: Partial<KeyLike> = {}): KeyLike => ({ key: k, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, isComposing: false, target: null, ...mods });

  describe("OH47 polygone : anneaux et réglage (M5, #5, #6, #8, #11)", () => {
    it("OH47 regularRing : carré sur (0, 0)→(100, 0), figure au-dessus du côté", () => {
      close(regularRing([0, 0], [100, 0], 4), [[0, 0], [100, 0], [100, -100], [0, -100]]);
    });
    it("OH47 regularRing : triangle équilatéral, troisième sommet en (50, −86,6)", () => {
      close(regularRing([0, 0], [100, 0], 3), [[0, 0], [100, 0], [50, -50 * Math.sqrt(3)]]);
    });
    it("OH47 regularRing : glissé de droite à gauche, la figure passe dessous (gauche visuelle du glisser)", () => {
      close(regularRing([100, 0], [0, 0], 4), [[100, 0], [0, 0], [0, 100], [100, 100]]);
    });
    it("OH47 regularRing : 5, 6, 8 et 12 côtés égaux au premier, premier côté oblique", () => {
      for (const n of [5, 6, 8, 12]) {
        const r = regularRing([10, 20], [70, 100], n);
        expect(r).toHaveLength(n);
        for (let k = 0; k < n; k++) expect(side(r, k)).toBeCloseTo(100, 6);
      }
    });
    it("OH47 regularRing : nombre de côtés borné à 3-12", () => {
      expect(regularRing([0, 0], [10, 0], 2)).toHaveLength(MIN_SIDES);
      expect(regularRing([0, 0], [10, 0], 40)).toHaveLength(MAX_SIDES);
    });
    it("OH47 isoscelesRing et rightRing : dans le cadre de l'appui au doigt", () => {
      close(isoscelesRing([0, 0], [100, -80]), [[0, 0], [100, 0], [50, -80]]);
      close(rightRing([0, 0], [100, -80]), [[0, 0], [100, 0], [0, -80]]);
    });
    it("OH47 ringOf et framed : triangle d'après le réglage ; à 4 côtés, carré régulier", () => {
      close(ringOf({ sides: 3, triangle: "right" }, [0, 0], [100, -80]), rightRing([0, 0], [100, -80]));
      close(ringOf({ sides: 3, triangle: "isosceles" }, [0, 0], [100, -80]), isoscelesRing([0, 0], [100, -80]));
      close(ringOf({ sides: 4, triangle: "right" }, [0, 0], [100, 0]), regularRing([0, 0], [100, 0], 4));
      expect(framed({ sides: 3, triangle: "isosceles" })).toBe(true);
      expect(framed({ sides: 4, triangle: "isosceles" })).toBe(false);
      expect(framed(DEFAULT_POLYGON)).toBe(false);
      expect(DEFAULT_POLYGON).toEqual({ sides: 3, triangle: "equilateral" });
    });
    it("OH47 stepSides : 3 à 12, même objet aux bornes", () => {
      const three: PolygonOpts = { sides: 3, triangle: "equilateral" };
      expect(stepSides(three, -1)).toBe(three);
      expect(stepSides(three, 1)).toEqual({ sides: 4, triangle: "equilateral" });
      const twelve: PolygonOpts = { sides: 12, triangle: "right" };
      expect(stepSides(twelve, 1)).toBe(twelve);
    });
    // Review Focus 4 (cadrage #11, OH46) : AZERTY (« + » avec Maj), « = » du QWERTY, Ctrl+= de l'indice laissé au texte.
    it("OH47 polygonSidesKey : + avec ou sans Maj, =, -, − ; jamais avec Ctrl, Alt, Cmd, en composition, en champ, déjà prise", () => {
      expect(polygonSidesKey(key("+"))).toBe(1);
      expect(polygonSidesKey(key("+", { shiftKey: true }))).toBe(1);
      expect(polygonSidesKey(key("="))).toBe(1);
      expect(polygonSidesKey(key("-"))).toBe(-1);
      expect(polygonSidesKey(key("−"))).toBe(-1);
      expect(polygonSidesKey(key("=", { ctrlKey: true }))).toBeNull();
      expect(polygonSidesKey(key("+", { altKey: true }))).toBeNull();
      expect(polygonSidesKey(key("+", { metaKey: true }))).toBeNull();
      expect(polygonSidesKey(key("+", { isComposing: true }))).toBeNull();
      expect(polygonSidesKey(key("+", { defaultPrevented: true }))).toBeNull();
      expect(polygonSidesKey(key("+", { target: { tagName: "INPUT" } }))).toBeNull();
      expect(polygonSidesKey(key("f"))).toBeNull();
    });
  });
  ```
- [ ] 2. Écrire `apps/web/src/engine/tools/angles.test.ts` :
  ```ts
  import { describe, expect, it } from "vitest";
  import { fakeCore } from "../../core/fake-core";
  import type { Pt } from "../../core/shapes";
  import { cornersOf, vertexAngles } from "./angles";
  import { regularRing } from "./polygon";

  const PEN = { color: "#000000", width: 4 };
  const degs = (pts: readonly Pt[]): number[] => vertexAngles(pts).map((a) => a.deg);
  const shape = (cmd: Record<string, unknown>) => {
    const doc = fakeCore.blank();
    const page = doc.pageIds()[0]!;
    const id = doc.apply({ type: "AddShape", page, style: PEN, fill: null, ...cmd } as never).ids[0]!;
    return { doc, id };
  };

  describe("OH47 angles aux sommets (M6, #17)", () => {
    it("OH47 vertexAngles : triangle équilatéral, trois fois 60°", () => {
      expect(degs(regularRing([0, 0], [100, 0], 3))).toEqual([60, 60, 60]);
    });
    it("OH47 vertexAngles : carré, quatre fois 90°, quel que soit le sens de parcours", () => {
      expect(degs([[0, 0], [100, 0], [100, 100], [0, 100]])).toEqual([90, 90, 90, 90]);
      expect(degs([[0, 100], [100, 100], [100, 0], [0, 0]])).toEqual([90, 90, 90, 90]);
    });
    it("OH47 vertexAngles : triangle rectangle 90°, 45°, 45°", () => {
      expect(degs([[0, 0], [100, 0], [0, 100]])).toEqual([90, 45, 45]);
    });
    it("OH47 vertexAngles : forme en L, un angle rentrant de 270°", () => {
      expect(degs([[0, 0], [200, 0], [200, 100], [100, 100], [100, 200], [0, 200]])).toEqual([90, 90, 90, 270, 90, 90]);
    });
    it("OH47 vertexAngles : direction vers l'intérieur sur la bissectrice", () => {
      const a = vertexAngles([[0, 0], [100, 0], [100, 100], [0, 100]])[0]!;
      expect(a.at).toEqual([0, 0]);
      expect(a.inward[0]).toBeCloseTo(Math.SQRT1_2, 6);
      expect(a.inward[1]).toBeCloseTo(Math.SQRT1_2, 6);
      const l = vertexAngles([[0, 0], [200, 0], [200, 100], [100, 100], [100, 200], [0, 200]])[3]!;
      expect(l.inward[0]).toBeCloseTo(-Math.SQRT1_2, 6);
      expect(l.inward[1]).toBeCloseTo(-Math.SQRT1_2, 6);
    });
    // Review Focus 2 (cadrage #17) : lignes fermées du Tracé ou modifiées à la main.
    it("OH47 vertexAngles : doublon sauté, sommet plat à 180°, direction vers l'intérieur", () => {
      const got = vertexAngles([[0, 0], [50, 0], [100, 0], [100, 0], [100, 100], [0, 100], [0, 0]]);
      expect(got.map((a) => a.deg)).toEqual([90, 180, 90, 90, 90]);
      const flat = got[1]!;
      expect(flat.inward[0]).toBeCloseTo(0, 6);
      expect(flat.inward[1]).toBeCloseTo(1, 6);
      expect(got.every((a) => Number.isFinite(a.deg) && Number.isFinite(a.inward[0]) && Number.isFinite(a.inward[1]))).toBe(true);
      expect(vertexAngles([[0, 0], [50, 0], [100, 0]])).toEqual([]);
      expect(vertexAngles([[0, 0], [10, 10]])).toEqual([]);
    });
    it("OH47 cornersOf : rectangle (4 coins, tourné compris), losange (4 pointes)", () => {
      const r = shape({ shape: "rect", x0: 0, y0: 0, x1: 100, y1: 50 });
      const pts = cornersOf(r.doc.element(r.id)!)!;
      expect(pts).toHaveLength(4);
      expect(degs(pts)).toEqual([90, 90, 90, 90]);
      r.doc.apply({ type: "Rotate", ids: [r.id], angle: 30 });
      expect(degs(cornersOf(r.doc.element(r.id)!)!)).toEqual([90, 90, 90, 90]);
      const d = shape({ shape: "diamond", x0: 0, y0: 0, x1: 100, y1: 60 });
      const dp = cornersOf(d.doc.element(d.id)!)!;
      expect(dp.map(([x, y]) => [Math.round(x), Math.round(y)])).toEqual([[50, 0], [100, 30], [50, 60], [0, 30]]);
    });
    it("OH47 cornersOf : ligne fermée (tous ses sommets) ; ellipse, ligne ouverte, flèche : null", () => {
      const c = shape({ shape: "rect", x0: 0, y0: 0, x1: 100, y1: 100 });
      c.doc.apply({ type: "ShapeToPolygon", id: c.id });
      c.doc.apply({ type: "SetLinePoints", id: c.id, points: [0, 0, 100, 0, 0, 100], start: null, end: null });
      expect(degs(cornersOf(c.doc.element(c.id)!)!)).toEqual([90, 45, 45]);
      for (const k of ["ellipse", "line", "arrow"]) {
        const s = shape({ shape: k, x0: 0, y0: 0, x1: 100, y1: 60 });
        expect(cornersOf(s.doc.element(s.id)!)).toBeNull();
      }
    });
  });
  ```
- [ ] 3. Ajouter à `apps/web/src/core/arrange.test.ts` (importer `planRotateAbout`, `splitCellGuests` dans la ligne d'import `:5`) :
  ```ts
  describe("OH47 rotation autour d'un point (DA-3, #24, #25)", () => {
    it("OH47 planRotateAbout : 90° autour de (200, 0) : matrice pleine aux membres matrix, translation du centre aux membres place", () => {
      const units: ArrangeUnit[] = [one("a", box(0, 0, 100, 50)), one("t", box(0, 0, 20, 20), "place")];
      const plan = planRotateAbout(units, 90, 200, 0);
      expect(plan).toEqual([["a", [0, 1, -1, 0, 200, -200]], ["t", [1, 0, 0, 1, 180, -200]]]);
      expect(plan[0]![1]).toEqual(rotationMatrix(200, 0, 90));
    });
    it("OH47 planRotateAbout : angle nul modulo 360 : rien ; un membre place centré sur le point ne bouge pas", () => {
      expect(planRotateAbout([one("a", box(0, 0, 10, 10))], 0, 5, 5)).toEqual([]);
      expect(planRotateAbout([one("a", box(0, 0, 10, 10))], -360, 5, 5)).toEqual([]);
      expect(planRotateAbout([one("t", box(0, 0, 10, 10), "place")], 90, 5, 5)).toEqual([]);
    });
    it("OH47 splitCellGuests : l'élément logé dans un tableau choisi avec lui en sort ; logé ailleurs ou seul, il reste", () => {
      const t = { id: "t", reach: "place" as const, bounds: box(0, 0, 100, 100) };
      const r = { id: "r", reach: "matrix" as const, bounds: box(10, 10, 20, 20) };
      const s = { id: "s", reach: "matrix" as const, bounds: box(30, 30, 40, 40) };
      const tableOf = (id: string): string | null => (id === "r" ? "t" : id === "s" ? "autre" : null);
      expect(splitCellGuests([t, r, s], tableOf)).toEqual({ members: [t, s], guests: [["r", "t"]] });
      expect(splitCellGuests([r], tableOf)).toEqual({ members: [r], guests: [] });
    });
  });
  ```
- [ ] 4. Dans `apps/web/src/grid-edit.test.ts` : la liste des libellés (`:268-270`) finit par `"Repère", "Géoplan"` ; `expect(GRID_TEMPLATES.at(-1)?.id).toBe("repere")` (`:298`) devient `expect(GRID_TEMPLATES.at(-2)?.id).toBe("repere")` ; le nom du test « neuf modèles » devient « dix modèles ». Ajouter en fin (importer `GEOPLAN`, `geoplanGrid`, `DEFAULT_SCALE`, `templateOf`, `draftOf` s'ils manquent ; `axesOf` est déjà importé) :
  ```ts
  describe("OH47 : modèle « Géoplan » (#28, #29, #30)", () => {
    it("OH47 Géoplan : après le Repère, points de 20 mm, clous de lineWidth 4, navy, aimant allumé", () => {
      expect(GRID_TEMPLATES.at(-1)).toBe(GEOPLAN);
      expect(GEOPLAN).toMatchObject({ id: "geoplan", label: "Géoplan", kind: "dots", mm: 20, sub: 1, color: "#182946", lineWidth: 4 });
      const g = geoplanGrid(null, DEFAULT_SCALE)!;
      expect(g.snap).toBe(true);
      expect(g.levels).toHaveLength(1);
      expect(g.levels[0]).toMatchObject({ kind: "dots", lineWidth: 4, color: "#182946" });
      expect(g.levels[0]!.spacingX).toBeCloseTo(20 * DEFAULT_SCALE.perMm, 6);
      // Écart des clous ≥ 48 px à la page ajustée sur iPad 820 px (#29).
      expect((820 / 1920) * g.levels[0]!.spacingX).toBeGreaterThanOrEqual(48);
      expect(templateOf(draftOf(g), DEFAULT_SCALE)?.id).toBe("geoplan");
    });
    it("OH47 Géoplan : remplace un Repère (plus d'axes) ; un autre modèle garde l'épaisseur par défaut", () => {
      const repere = GRID_TEMPLATES.find((t) => t.id === "repere")!;
      const withAxes = toGrid(withTemplate(draftOf(null), repere, DEFAULT_SCALE))!;
      expect(axesOf(withAxes)).not.toBeNull();
      expect(axesOf(geoplanGrid(withAxes, DEFAULT_SCALE))).toBeNull();
      const pointe = GRID_TEMPLATES.find((t) => t.id === "pointe")!;
      expect(toGrid(withTemplate(draftOf(null), pointe, DEFAULT_SCALE))!.levels[0]!.lineWidth).toBe(1);
    });
  });
  ```
  (si `DEFAULT_GRID_LINE_WIDTH` ne vaut pas 1, remplacer le `1` par `DEFAULT_GRID_LINE_WIDTH` importé : le test dit « inchangé », pas une valeur.)
- [ ] 5. Dans `apps/web/src/ui/GridPanel.test.tsx` : la liste `data-choice` (`:253`) finit par `"repere", "geoplan"` ; le test « 9 tuiles » (`:272-277`) attend `toHaveLength(10)` et lit « Repère » par `tiles.at(-2)!` ; nom : « OG73 : 10 tuiles, l'avant-dernière « Repère » avec son sous-texte » ; titre du test G6 « galerie de dix modèles ».
- [ ] 6. Écrire `apps/web/src/engine/elastic.test.ts` :
  ```ts
  import { describe, expect, it } from "vitest";
  import { OPEN_COLOR } from "../ui/open-color";
  import { DEFAULT_ITEM_STYLE } from "./item-style";
  import { DEFAULT_ELASTIC, ELASTIC_COLORS, ELASTIC_WIDTH, traceStyleOf } from "./elastic";

  describe("OH47 élastique (M17, #31 à #33)", () => {
    it("OH47 ELASTIC_COLORS : six couleurs nommées, nuance 800 d'open-color, sans le violet de l'accent", () => {
      expect(ELASTIC_COLORS.map((c) => c.label)).toEqual(["Rouge", "Orange", "Jaune", "Vert", "Bleu", "Violet"]);
      expect(ELASTIC_COLORS.map((c) => c.color)).toEqual([OPEN_COLOR[2]![4], OPEN_COLOR[13]![4], OPEN_COLOR[12]![4], OPEN_COLOR[10]![4], OPEN_COLOR[7]![4], OPEN_COLOR[4]![4]]);
      expect(ELASTIC_COLORS.map((c) => c.color.toLowerCase())).not.toContain("#6044eb");
      expect(DEFAULT_ELASTIC).toBe("#e03131");
    });
    it("OH47 traceStyleOf : sans élastique, le style courant tel quel", () => {
      const item = { ...DEFAULT_ITEM_STYLE, color: "#123456", width: 2, background: "#ffec99" };
      expect(traceStyleOf(item, null)).toBe(item);
    });
    it("OH47 traceStyleOf : élastique : sa couleur, épais (8), sans fond, net, trait plein ; le reste gardé", () => {
      const item = { ...DEFAULT_ITEM_STYLE, color: "#123456", width: 2, background: "#ffec99", roughness: 1 as const, strokeStyle: "dashed" as const, opacity: 60 };
      expect(traceStyleOf(item, "#2f9e44")).toEqual({ ...item, color: "#2f9e44", width: ELASTIC_WIDTH, background: null, roughness: 0, strokeStyle: "solid" });
      expect(ELASTIC_WIDTH).toBe(8);
    });
  });
  ```
  (si `roughness: 1` n'est pas une valeur de `Roughness`, prendre la première valeur non nulle de ce type.)
- [ ] 7. V sur les six fichiers — attendu : `FAIL` (modules `./polygon`, `./angles`, `./elastic` introuvables ; `planRotateAbout`, `splitCellGuests`, `GEOPLAN`, `geoplanGrid` absents ; galerie à 9).
- [ ] 8. Écrire `apps/web/src/engine/tools/polygon.ts` (partie pure ; T4 y ajoute l'outil) :
  ```ts
  /**
   * OH47 (M5, DA-2) : outil Polygone. Ici, la géométrie des anneaux et le réglage de l'outil ; `createPolygonTool` (T4)
   * vient à la suite. Un polygone est une ligne fermée ordinaire du cœur, écrite par `writeClosedRing` (DA-1) ; aucune
   * sorte nouvelle. Polygone régulier : le glisser trace le premier côté A→B, la figure se construit sur la gauche
   * visuelle du sens du glisser (de gauche à droite : au-dessus), comme « Polygone régulier » de GeoGebra (#5).
   * Triangles isocèle et rectangle : un cadre de l'appui au doigt (#6).
   */
  import type { Pt } from "../../core/shapes";
  import { inEditable, type KeyLike } from "../input/keys";

  export const MIN_SIDES = 3;
  export const MAX_SIDES = 12;
  export type TriangleKind = "equilateral" | "isosceles" | "right";
  /** OH47 (#9) : réglage de session de l'outil ; `triangle` ne compte qu'à 3 côtés. */
  export interface PolygonOpts { readonly sides: number; readonly triangle: TriangleKind }
  export const DEFAULT_POLYGON: PolygonOpts = Object.freeze({ sides: 3, triangle: "equilateral" });

  /** Nombre de côtés entier, borné à 3-12. */
  export const clampSides = (n: number): number => Math.min(MAX_SIDES, Math.max(MIN_SIDES, Math.round(n)));
  /** − et + (#8, #11) : `d` côtés de plus, bornés ; le même objet si rien ne change. */
  export function stepSides(o: PolygonOpts, d: number): PolygonOpts {
    const sides = clampSides(o.sides + d);
    return sides === o.sides ? o : { ...o, sides };
  }
  /** Triangle tracé par un cadre (isocèle, rectangle) plutôt que par son premier côté. */
  export const framed = (o: PolygonOpts): boolean => o.sides === 3 && o.triangle !== "equilateral";

  /** Polygone régulier de `n` côtés (borné 3-12) dont A→B est le premier côté, sur la gauche visuelle de A→B : y vers le
   *  bas, chaque côté suivant tourne de 360°/n dans le sens inverse des aiguilles à l'écran. Sommets dans l'ordre, A d'abord. */
  export function regularRing(a: Pt, b: Pt, n: number): Pt[] {
    const k = clampSides(n);
    const t = (2 * Math.PI) / k;
    const c = Math.cos(t);
    const s = Math.sin(t);
    const out: Pt[] = [a, b];
    let dx = b[0] - a[0];
    let dy = b[1] - a[1];
    let p: Pt = b;
    for (let i = 2; i < k; i++) {
      [dx, dy] = [dx * c + dy * s, -dx * s + dy * c];
      p = [p[0] + dx, p[1] + dy];
      out.push(p);
    }
    return out;
  }
  /** Triangle isocèle dans le cadre A (appui) – C (doigt) : base sur le bord horizontal de l'appui, sommet au milieu du
   *  bord du doigt. */
  export function isoscelesRing(a: Pt, c: Pt): Pt[] {
    return [[a[0], a[1]], [c[0], a[1]], [(a[0] + c[0]) / 2, c[1]]];
  }
  /** Triangle rectangle dans le cadre A – C : angle droit au coin de l'appui, côtés le long du cadre. */
  export function rightRing(a: Pt, c: Pt): Pt[] {
    return [[a[0], a[1]], [c[0], a[1]], [a[0], c[1]]];
  }
  /** Anneau du réglage `o` pour l'appui A et le doigt B. */
  export function ringOf(o: PolygonOpts, a: Pt, b: Pt): Pt[] {
    if (o.sides === 3 && o.triangle === "isosceles") return isoscelesRing(a, b);
    if (o.sides === 3 && o.triangle === "right") return rightRing(a, b);
    return regularRing(a, b, o.sides);
  }
  /** − et + de l'outil (#11) : +1 pour « + » (Maj permise : AZERTY, pavé numérique) et « = » (même touche en QWERTY) ;
   *  −1 pour « - » et « − ». Ni Ctrl, Cmd ni Alt (Ctrl+= reste l'indice du texte, OH46), hors IME, hors champ, touche
   *  non déjà prise. */
  export function polygonSidesKey(e: KeyLike): -1 | 1 | null {
    if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented === true || inEditable(e.target)) return null;
    if (e.key === "+" || e.key === "=") return 1;
    if (e.key === "-" || e.key === "−") return -1;
    return null;
  }
  ```
- [ ] 9. Écrire `apps/web/src/engine/tools/angles.ts` :
  ```ts
  /**
   * OH47 (M6, #17, DA-5) : angles aux sommets d'une forme, en coordonnées de page (transformation appliquée). Lignes
   * fermées, rectangles et losanges ; jamais l'ellipse ni une ligne ouverte (une ligne fermée n'est jamais courbe :
   * `lineGeomOf`, core/shapes.ts:56-61). Angle intérieur arrondi au degré ; l'orientation de l'anneau vient du signe de
   * l'aire (`twiceArea`). Données du calque `ui/AngleLayer.tsx`, jamais du canevas.
   */
  import type { ElementView } from "../../core/api";
  import { applyMatrix, boxPolygon, isClosedShape, type Pt } from "../../core/shapes";
  import { twiceArea } from "./grid-walk";
  import { worldPoints } from "./line-points";

  export interface VertexAngle {
    /** Sommet, unités de page. */
    readonly at: Pt;
    /** Direction unitaire vers l'intérieur, sur la bissectrice. */
    readonly inward: Pt;
    /** Angle intérieur arrondi au degré. */
    readonly deg: number;
  }
  /** Marque d'angle d'un élément (calque des angles). */
  export interface AngleMark extends VertexAngle { readonly id: string }

  const EPS = 1e-9;
  const far = (p: Pt, q: Pt): boolean => Math.hypot(p[0] - q[0], p[1] - q[1]) > EPS;

  /** Sommets en page : ligne fermée (tous ses points), rectangle (4 coins), losange (4 pointes) ; null sinon. */
  export function cornersOf(v: ElementView): Pt[] | null {
    if (v.kind !== "shape") return null;
    const s = v.shape;
    if (isClosedShape(s)) return worldPoints(v);
    if (s.shape === "rect") {
      const b = boxPolygon(s.w, s.h);
      return [0, 2, 4, 6].map((k) => applyMatrix(v.transform, b[k]!, b[k + 1]!));
    }
    if (s.shape === "diamond") {
      const local: Pt[] = [[s.w / 2, 0], [s.w, s.h / 2], [s.w / 2, s.h], [0, s.h / 2]];
      return local.map(([x, y]) => applyMatrix(v.transform, x, y));
    }
    return null;
  }

  /** Sommets sans doublon consécutif, fermeture comprise (le dernier ne répète pas le premier). */
  function distinct(pts: readonly Pt[]): Pt[] {
    const out: Pt[] = [];
    for (const p of pts) {
      const q = out[out.length - 1];
      if (q === undefined || far(p, q)) out.push(p);
    }
    while (out.length > 1 && !far(out[0]!, out[out.length - 1]!)) out.pop();
    return out;
  }

  /** Angle intérieur de chaque sommet distinct ; moins de 3 sommets ou aire nulle : aucun. */
  export function vertexAngles(pts: readonly Pt[]): VertexAngle[] {
    const ring = distinct(pts);
    const area = twiceArea(ring);
    if (ring.length < 3 || Math.abs(area) <= EPS) return [];
    const sign = Math.sign(area);
    return ring.map((p, i) => {
      const prev = ring[(i - 1 + ring.length) % ring.length]!;
      const next = ring[(i + 1) % ring.length]!;
      const lu = Math.hypot(prev[0] - p[0], prev[1] - p[1]);
      const lv = Math.hypot(next[0] - p[0], next[1] - p[1]);
      const u: Pt = [(prev[0] - p[0]) / lu, (prev[1] - p[1]) / lu];
      const w: Pt = [(next[0] - p[0]) / lv, (next[1] - p[1]) / lv];
      const theta = (Math.acos(Math.max(-1, Math.min(1, u[0] * w[0] + u[1] * w[1]))) * 180) / Math.PI;
      // Tournant de (p − prev) vers (next − p) du signe de l'aire : sommet saillant ; sinon rentrant.
      const turn = (p[0] - prev[0]) * (next[1] - p[1]) - (p[1] - prev[1]) * (next[0] - p[0]);
      const convex = turn * sign >= 0;
      const bx = u[0] + w[0];
      const by = u[1] + w[1];
      const lb = Math.hypot(bx, by);
      // Côtés alignés (180°) : normale de (p − prev) du côté de l'intérieur (gauche si l'aire est positive).
      const inward: Pt = lb > 1e-6
        ? (convex ? [bx / lb, by / lb] : [-bx / lb, -by / lb])
        : [(-(p[1] - prev[1]) / lu) * sign, ((p[0] - prev[0]) / lu) * sign];
      return { at: p, inward, deg: Math.round(convex ? theta : 360 - theta) };
    });
  }
  ```
- [ ] 10. Dans `apps/web/src/core/arrange.ts`, après `planRotate` (`:146-151`) :
  ```ts
  /** OH47 (DA-3, #24) : rotation de `deg` degrés (sens horaire à l'écran) autour de (cx, cy), le point choisi par
   *  l'enseignant ; même règle que `planRotate` (membres matrix : matrice pleine ; place : translation de leur centre,
   *  résidu de moins de 1e-9 omis) ; angle nul modulo 360 : rien. L'aperçu (outil Sélection) et l'écrit (moteur) font ce
   *  même calcul. */
  export function planRotateAbout(units: readonly ArrangeUnit[], deg: number, cx: number, cy: number): Array<readonly [string, Matrix]> {
    const r = deg % 360;
    const out: Array<readonly [string, Matrix]> = [];
    if ((r < 0 ? r + 360 : r) === 0) return out;
    applyFull(units, rotationMatrix(cx, cy, deg), out);
    return out;
  }

  /** OH47 (#25, T21) : un élément logé dans la case d'un tableau choisi avec lui suit son tableau (emport D6 du cœur, dans la
   *  `Transform` du tableau) : il sort des membres tournés (sinon il bougerait deux fois ou quitterait sa case) ; `guests` :
   *  [élément, tableau], pour l'aperçu. `tableOf` : tableau de la case de l'élément (`cell[0]`), ou null. */
  export function splitCellGuests(
    members: readonly ArrangeMember[],
    tableOf: (id: string) => string | null,
  ): { readonly members: ArrangeMember[]; readonly guests: Array<readonly [string, string]> } {
    const ids = new Set(members.map((m) => m.id));
    const kept: ArrangeMember[] = [];
    const guests: Array<readonly [string, string]> = [];
    for (const m of members) {
      const t = tableOf(m.id);
      if (t !== null && t !== m.id && ids.has(t)) guests.push([m.id, t]);
      else kept.push(m);
    }
    return { members: kept, guests };
  }
  ```
- [ ] 11. Dans `apps/web/src/grid-edit.ts` : ajouter à `GridTemplate` (`:369-380`) `/** OH47 (#28) : épaisseur des traits ou taille des points (px CSS, lineWidth) ; absent : DEFAULT_GRID_LINE_WIDTH. */ readonly lineWidth?: number;` ; avant `GRID_TEMPLATES` :
  ```ts
  /** OH47 (#28, #29) : planche de clous du géoplan : points tous les 20 mm (≥ 48 px à la page ajustée sur iPad 820 px),
   *  clous de 8 px CSS (`lineWidth` 4 : `dotSizePx`, carré de 16 px en 2x), navy des axes du Repère (`--rf-navy-500`). */
  export const GEOPLAN_COLOR = "#182946";
  export const GEOPLAN: GridTemplate = Object.freeze({ id: "geoplan", label: "Géoplan", hint: "Des clous pour tendre des élastiques", kind: "dots", mm: 20, sub: 1, color: GEOPLAN_COLOR, lineWidth: 4 });
  ```
  ajouter `GEOPLAN` en dernier élément de `GRID_TEMPLATES` (après `repere`) ; dans `withTemplate`, `lineWidth: DEFAULT_GRID_LINE_WIDTH` devient `lineWidth: t.lineWidth ?? DEFAULT_GRID_LINE_WIDTH` ; puis après `templateOf` :
  ```ts
  /** OH47 (#30) : grille du Géoplan pour une page d'échelle `s`, aimant allumé ; remplace la grille posée (Repère compris),
   *  comme un modèle de la galerie. Posée par un seul `SetGrid` (une étape ; même grille : aucune, D38). */
  export function geoplanGrid(cur: GridView | null, s: GridScale): GridView | null {
    return toGrid(withSnap(withTemplate(draftOf(cur), GEOPLAN, s), true));
  }
  ```
- [ ] 12. Écrire `apps/web/src/engine/elastic.ts` :
  ```ts
  /**
   * OH47 (M17, DA-6, #31 à #33) : aspect « Élastique » du Tracé sur grille, passé au Tracé par le moteur
   * (`traceStyleOf(item, elastic)`) : `trace.ts` ne connaît pas l'élastique. Un élastique fermé est une ligne fermée
   * ordinaire (export, CLI, aller-retour).
   */
  import type { ItemStyle } from "./item-style";

  /** #32 : l'« Épais » des options (`WIDTHS`, ui/tool-options.ts). */
  export const ELASTIC_WIDTH = 8;
  /** #33 : couleurs de contenu, nuance 800 d'open-color (`OPEN_COLOR`, ui/open-color.ts, recopiées : le moteur n'importe
   *  aucune valeur de l'interface), dans l'ordre du panneau ; le violet de l'accent (#6044EB) est écarté. */
  export const ELASTIC_COLORS: readonly { readonly color: string; readonly label: string }[] = Object.freeze([
    { color: "#e03131", label: "Rouge" },
    { color: "#e8590c", label: "Orange" },
    { color: "#f08c00", label: "Jaune" },
    { color: "#2f9e44", label: "Vert" },
    { color: "#1971c2", label: "Bleu" },
    { color: "#9c36b5", label: "Violet" },
  ]);
  /** Couleur que pose « Géoplan » quand aucun élastique n'est choisi (hypothèse du plan : la première). */
  export const DEFAULT_ELASTIC = "#e03131";
  /** Style du Tracé : le style courant, ou l'élastique `elastic` (épais, sans fond, net, trait plein). */
  export function traceStyleOf(item: ItemStyle, elastic: string | null): ItemStyle {
    return elastic === null ? item : { ...item, color: elastic, width: ELASTIC_WIDTH, background: null, roughness: 0, strokeStyle: "solid" };
  }
  ```
- [ ] 13. V sur les six fichiers puis T — attendu : tous les tests verts, noms `OH47` présents (≥ 25), `code tsc : 0`.
- [ ] 14. Commits (GC8), un par sujet : polygon.ts + polygon.test.ts (`feat(oh47): regular polygon and triangle rings`) ; angles.ts + angles.test.ts (`feat(oh47): interior vertex angles`) ; arrange.ts + arrange.test.ts (`feat(oh47): rotation about a chosen point`) ; grid-edit.ts + grid-edit.test.ts + GridPanel.test.tsx (`feat(oh47): geoboard grid template`) ; elastic.ts + elastic.test.ts (`feat(oh47): elastic trace style`).

---

### Tâche T3 — Bulle d'angle, menu de 48 px, marque du centre

**Objectif** : les trois primitives d'affichage que la Sélection pilote : bulle « 30° » dans le HUD du Tracé (style de
la bulle des instruments, #15), menu de case ouvert en 48 px avec deux entrées neuves (#21, #35b), marque du centre de
rotation dans le calque d'édition, peinte par le peintre de la poignée d'origine du Repère, avec une croix (#23).

**Fichiers** : `apps/web/src/ui/trace-hud.ts:12-20`, `:42-110` ; `apps/web/src/ui/trace-hud.test.ts` (fin) ;
`apps/web/src/ui/cell-menu.ts:10-17`, `:47-49`, `:96-125` ; `apps/web/src/ui/cell-menu.test.ts` (fin) ;
`apps/web/src/engine/render/overlay.ts:76-78`, `:87-120`, `:125-127` ; `apps/web/src/engine/render/overlay.test.ts`
(fin) ; `apps/web/src/engine/render/canvas2d.ts:29-31`, `:988-1001` ; `apps/web/src/engine/render/canvas2d.test.ts`
(après `:2094`) ; `apps/web/src/ui/rb.css:323-330`.

**Interfaces**
- Consomme : `placeCellMenu` (`cell-menu.ts:35`) ; classe `.rb-instrument-bubble` (`rb.css:831`) ; `ORIGIN_RING_PX`, `ORIGIN_FILL`, `ORIGIN_ACTIVE_FILL`, `TRACE_RING_COLOR` (`canvas2d.ts`).
- Produit :
  - `TraceHudState.bubble?: { readonly text: string; readonly at: readonly [number, number]; readonly gap: number } | null` ; `export const BUBBLE_GAP_TOUCH_PX = 48` ; `export const BUBBLE_GAP_PX = 16` ; DOM : `svg.rb-trace-bubble[data-trace-bubble]` contenant `text.rb-instrument-bubble`.
  - `CellMenuItem.id` + `"rotation-center" | "remove-center"` ; `CellMenu.open(x: number, y: number, items: readonly CellMenuItem[], opts?: { readonly size?: number }): void` ; `export const CENTER_MENU_PX = 48` ; racine `data-size="48"` quand `size` vaut 48.
  - `EditOverlay.center?: { readonly x: number; readonly y: number; readonly active: boolean }` (monde) ; fusion, clé et vide le connaissent.
  - `canvas2d.ts` : `function paintRingHandle(ctx: CanvasRenderingContext2D, x: number, y: number, active: boolean, cross: boolean, px: number): void` (interne), appelée pour `origin` (sans croix) et `center` (avec croix).
- Réutilise : `apps/web/src/ui/trace-hud.ts:13-20` — `TraceHudState` étendu d'un champ `bubble` (étendre).
- Réutilise : `apps/web/src/ui/rb.css:831` — `.rb-instrument-bubble` ; `apps/web/src/ui/InstrumentLayer.tsx:32-33` — largeur d'un chiffre `BUBBLE_CHAR_PX` (8) et hauteur `BUBBLE_H_PX` (16), mêmes valeurs (réutiliser).
- Réutilise : `apps/web/src/ui/cell-menu.ts:10-17` — `CellMenu.open(x, y, items)` étendu de `opts.size` et de deux `id` (étendre).
- Réutilise : `apps/web/src/engine/render/canvas2d.ts:988-1000` — peintre de la poignée d'origine extrait en `paintRingHandle` ; `apps/web/src/engine/render/overlay.ts:77` — champ `center` à côté d'`origin` (étendre).

**Test et commande bornée**
- V sur `src/ui/trace-hud.test.ts src/ui/cell-menu.test.ts src/engine/render/overlay.test.ts src/engine/render/canvas2d.test.ts src/engine/zone-s6-banc.test.ts` — attendu : `Tests  N passed`, ≥ 6 tests `OH47`, le test `OG73 Point : poignée d'origine du Repère` vert sans modification, l'empreinte S6 de `zone-s6-banc.test.ts` inchangée (si elle bouge : arrêt, la relever et la documenter comme la PR 53, au rapport).
- T — `code tsc : 0`.

**Contraintes** (recopiées) : GC1 TDD ; GC2 aucun changement du cœur ; GC3 aucune dépendance ; GC4 vocabulaire ; GC6 cibles de 48 px (menu du centre, marque) ; GC7 aucun seuil relevé, aucun test sauté ; GC8 commits ; GC9 preuves bornées ; GC10 le menu de case du tableau garde ses 44 px ; GC11 bloc P.

**Interdits** : changer la taille du menu de case du tableau (44 px) ; peindre la marque hors du calque d'édition ; un nouveau style de bulle (reprendre `.rb-instrument-bubble`).

**Critère « terminé »** : tests verts, tsc 0 ; rapport avec `Réutilisation : appelé ui/trace-hud.ts, ui/cell-menu.ts, canvas2d.ts (peintre de l'origine)` ou `Réutilisation : écart — <pourquoi>`.

**Étapes**
- [ ] 0. Bloc P (GC11).
- [ ] 1. Ajouter à `trace-hud.test.ts` (importer `BUBBLE_GAP_TOUCH_PX`) :
  ```ts
  describe("OH47 bulle d'angle (#15)", () => {
    it("OH47 bulle : texte « 30° » de classe rb-instrument-bubble, centrée au-dessus du point à l'écart donné ; boutons et étiquette cachés", () => {
      const hud = createTraceHud(document.body, events());
      hud.show({ at: null, canFinish: false, canRemove: false, label: null, bubble: { text: "30°", at: [200, 300], gap: BUBBLE_GAP_TOUCH_PX } });
      const svg = hud.element.querySelector<SVGSVGElement>("[data-trace-bubble]")!;
      expect(svg.style.display).not.toBe("none");
      const t = svg.querySelector("text")!;
      expect(t.getAttribute("class")).toBe("rb-instrument-bubble");
      expect(t.textContent).toBe("30°");
      // Largeur 3 × 8 + 8 = 32, hauteur 16 : centre en (200, 300 − 48).
      expect(svg.style.left).toBe("184px");
      expect(svg.style.top).toBe("244px");
      expect(hud.element.querySelector<HTMLElement>(".rb-trace-actions")!.hidden).toBe(true);
      expect(hud.element.querySelector<HTMLElement>("[data-trace-label]")!.hidden).toBe(true);
    });
    it("OH47 bulle : absente ou null : cachée ; un état du Tracé sans bulle la cache", () => {
      const hud = createTraceHud(document.body, events());
      hud.show({ at: null, canFinish: false, canRemove: false, label: null, bubble: { text: "45°", at: [200, 300], gap: 16 } });
      hud.show(STATE);
      expect(hud.element.querySelector<SVGSVGElement>("[data-trace-bubble]")!.style.display).toBe("none");
    });
  });
  ```
  (`placeCellMenu` borne au conteneur : `document.body` de happy-dom a `clientWidth`/`clientHeight` 0 ; si la borne ramène la position à 0, poser `Object.defineProperty(document.body, "clientWidth", { value: 1000, configurable: true })` et `clientHeight` 800 dans le test, comme les tests existants du fichier s'ils le font déjà.)
- [ ] 2. Ajouter à `cell-menu.test.ts` :
  ```ts
  it("OH47 menu du centre : size 48 : boutons de 48 px, data-size=\"48\" ; sans size : 44 px comme avant", () => {
    const m = createCellMenu(document.body);
    const run = vi.fn();
    m.open(10, 20, [{ id: "rotation-center", label: "Centre de rotation", run }], { size: CENTER_MENU_PX });
    const b = m.element.querySelector<HTMLButtonElement>('[data-menu-item="rotation-center"]')!;
    expect(m.element.dataset["size"]).toBe("48");
    expect(b.style.minHeight).toBe("48px");
    expect(b.style.minWidth).toBe("48px");
    expect(b.textContent).toBe("Centre de rotation");
    b.click();
    expect(run).toHaveBeenCalledTimes(1);
    m.open(10, 20, [{ id: "fit", label: "Ajuster", run: () => {} }]);
    expect(m.element.dataset["size"]).toBeUndefined();
    expect(m.element.querySelector<HTMLButtonElement>("button")!.style.minHeight).toBe("44px");
    m.destroy();
  });
  it("OH47 menu du centre : « Retirer le centre »", () => {
    const m = createCellMenu(document.body);
    m.open(0, 0, [{ id: "remove-center", label: "Retirer le centre", run: () => {} }], { size: CENTER_MENU_PX });
    expect(m.element.querySelector('[data-menu-item="remove-center"]')?.textContent).toBe("Retirer le centre");
    m.destroy();
  });
  ```
- [ ] 3. Ajouter à `overlay.test.ts` : `it("OH47 calque : center fusionné, dans la clé, non vide", …)` — `mergeOverlays([{ ...EMPTY_OVERLAY, center: { x: 1, y: 2, active: false } }, { ...EMPTY_OVERLAY, frame: { x0: 0, y0: 0, x1: 1, y1: 1 } }]).center` égal `{ x: 1, y: 2, active: false }` ; `isEmptyOverlay({ ...EMPTY_OVERLAY, center: { x: 1, y: 2, active: false } })` faux ; `overlayKey` diffère avec et sans `center`.
- [ ] 4. Ajouter à `canvas2d.test.ts` après le test de l'origine (`:2086-2094`), même montage :
  ```ts
  it("OH47 centre de rotation : anneau de la poignée d'origine (12 px écran), puis sa croix ; sans center, aucun anneau", () => {
    const c = new PathCtx();
    const src = { element: () => null, outline: () => null } as unknown as SceneSource;
    const r = new Canvas2DRenderer(asCtx(c), asCtx(new FakeCtx()), src, { makePath: () => new FakePath() as unknown as Path2D });
    r.drawScene({ id: "p", elementIds: [] }, { ...IDENTITY, zoom: 2 }, new Set(), { ...EMPTY_OVERLAY, center: { x: 400, y: 300, active: true } });
    const i = c.calls.indexOf("arc 400,300,6");
    expect(i).toBeGreaterThanOrEqual(0);
    expect(c.calls.slice(i, i + 3)).toEqual(["arc 400,300,6", "fill", "stroke"]);
    const after = c.calls.slice(i + 3);
    expect(after.filter((k) => k.startsWith("moveTo")).length).toBeGreaterThanOrEqual(2);
    expect(after.filter((k) => k.startsWith("lineTo")).length).toBeGreaterThanOrEqual(2);
    const none = new PathCtx();
    new Canvas2DRenderer(asCtx(none), asCtx(new FakeCtx()), src, { makePath: () => new FakePath() as unknown as Path2D })
      .drawScene({ id: "p", elementIds: [] }, { ...IDENTITY, zoom: 2 }, new Set(), EMPTY_OVERLAY);
    expect(none.calls).not.toContain("arc 400,300,6");
  });
  ```
  (si `PathCtx` n'enregistre pas `moveTo`/`lineTo`, lui ajouter l'enregistrement au format `"moveTo x,y"` dans ce fichier de test.)
- [ ] 5. V sur les quatre fichiers — attendu : `FAIL` (champ `bubble`, `CENTER_MENU_PX`, `center` absents).
- [ ] 6. `trace-hud.ts` : champ `bubble` dans `TraceHudState` (doc : « OH47 (#15) : bulle d'angle au-dessus de `at` (px CSS du conteneur), à `gap` px ; absente ou null : cachée ») ; constantes :
  ```ts
  /** OH47 (#15, H2-3) : écart de la bulle d'angle au-dessus du doigt, et de la souris, du stylet ou du cadre (px CSS). */
  export const BUBBLE_GAP_TOUCH_PX = 48;
  export const BUBBLE_GAP_PX = 16;
  /** Mesures de la bulle des instruments (`InstrumentLayer.tsx:32-33`) : largeur d'un caractère, hauteur. */
  const BUBBLE_CHAR_PX = 8;
  const BUBBLE_H_PX = 16;
  ```
  dans `createTraceHud`, après le `label` :
  ```ts
  const SVG = "http://www.w3.org/2000/svg";
  const bubble = doc.createElementNS(SVG, "svg");
  bubble.setAttribute("class", "rb-trace-bubble");
  bubble.setAttribute("data-trace-bubble", "");
  bubble.setAttribute("aria-hidden", "true");
  bubble.style.display = "none";
  const bubbleText = doc.createElementNS(SVG, "text");
  bubbleText.setAttribute("class", "rb-instrument-bubble");
  bubbleText.setAttribute("text-anchor", "middle");
  bubbleText.setAttribute("dominant-baseline", "central");
  bubble.append(bubbleText);
  ```
  `root.append(actions, label, bubble)` ; dans `show(s)`, en tête (avant la ligne `if (s.label === null)` qui sort) :
  ```ts
  const b = s.bubble ?? null;
  if (b === null) bubble.style.display = "none";
  else {
    const w = b.text.length * BUBBLE_CHAR_PX + BUBBLE_CHAR_PX;
    const p = placeCellMenu(b.at[0] - w / 2, b.at[1] - b.gap - BUBBLE_H_PX / 2, { width: w, height: BUBBLE_H_PX }, box());
    bubble.style.display = "";
    bubble.style.left = `${p.left}px`;
    bubble.style.top = `${p.top}px`;
    bubble.setAttribute("width", String(w));
    bubble.setAttribute("height", String(BUBBLE_H_PX));
    bubbleText.setAttribute("x", String(w / 2));
    bubbleText.setAttribute("y", String(BUBBLE_H_PX / 2));
    if (bubbleText.textContent !== b.text) bubbleText.textContent = b.text;
  }
  ```
  `rb.css`, à côté des règles `.rb-trace-label` (`:323-330`) : `.rb-trace-bubble { position: absolute; overflow: visible; pointer-events: none; }`.
- [ ] 7. `cell-menu.ts` : `id` étendu ; `export const CENTER_MENU_PX = 48;` ; `ICON_OF` : `"rotation-center": "locate-fixed", "remove-center": "close"` (l'icône `locate-fixed` arrive en T11 ; d'ici là `iconElement` rend null et le bouton n'a que son texte) ; `open(x, y, items, opts)` : `const size = Math.max(MENU_BUTTON_PX, opts?.size ?? MENU_BUTTON_PX);` ; `if (size !== MENU_BUTTON_PX) root.dataset["size"] = String(size); else delete root.dataset["size"];` ; `b.style.minHeight = `${size}px`` et `minWidth` idem ; doc de l'interface `CellMenu.open` : « OH47 (#35b) : `size` porte les boutons à 48 px (menu du centre) ; absent : 44 px ».
- [ ] 8. `overlay.ts` : champ `center` (doc « OH47 (#23) : marque du centre de rotation (monde), outil Sélection ; `active` : mode centre ou glissée ; jamais à l'export ») ; dans `mergeOverlays` : `const center = present.find((p) => p.center)?.center;` et `...(center ? { center } : {})` ; dans `isEmptyOverlay` : `&& !o.center`.
- [ ] 9. `canvas2d.ts` : fonction de module (après les constantes `:29-31`) :
  ```ts
  /** OG73 (D34) ; OH47 (#23) : anneau de `ORIGIN_RING_PX` px écran (cible de 48 px), plein pendant le glisser ; `cross` :
   *  croix du centre de rotation, demi-longueur la moitié du rayon. `px` : un pixel d'écran en unités de scène. */
  function paintRingHandle(ctx: CanvasRenderingContext2D, x: number, y: number, active: boolean, cross: boolean, px: number): void {
    ctx.save();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(x, y, ORIGIN_RING_PX * px, 0, Math.PI * 2);
    ctx.fillStyle = active ? ORIGIN_ACTIVE_FILL : ORIGIN_FILL;
    ctx.fill();
    ctx.strokeStyle = TRACE_RING_COLOR;
    ctx.lineWidth = 2 * px;
    ctx.stroke();
    if (cross) {
      const r = (ORIGIN_RING_PX / 2) * px;
      ctx.beginPath();
      ctx.moveTo(x - r, y);
      ctx.lineTo(x + r, y);
      ctx.moveTo(x, y - r);
      ctx.lineTo(x, y + r);
      ctx.stroke();
    }
    ctx.restore();
  }
  ```
  et le bloc `if (o.origin) { … }` (`:988-1000`) devient :
  ```ts
  if (o.origin) paintRingHandle(ctx, o.origin.x, o.origin.y, o.origin.active, false, px);
  if (o.center) paintRingHandle(ctx, o.center.x, o.center.y, o.center.active, true, px);
  ```
  (garder le nom de variable du contexte et de `px` du bloc d'origine ; s'ils diffèrent, adapter l'appel, pas le peintre.)
- [ ] 10. V sur les quatre fichiers puis T — attendu : verts, `code tsc : 0`.
- [ ] 11. Commits (GC8) : trace-hud.ts + trace-hud.test.ts + rb.css (`feat(oh47): angle bubble in the trace HUD`) ; cell-menu.ts + cell-menu.test.ts (`feat(oh47): 48 px rotation centre menu entries`) ; overlay.ts + overlay.test.ts + canvas2d.ts + canvas2d.test.ts (`feat(oh47): rotation centre mark in the edit overlay`).

---

### Tâche T4 — Outil Polygone (geste et Entrée)

**Objectif** : `createPolygonTool` (DA-2) : le glisser trace le premier côté (polygones réguliers) ou un cadre
(triangles isocèle et rectangle), aperçu à côtés égaux, Maj calée sur 15° ou cadre carré, sommets glissés aimantés par
`magnetPoint` ; une ligne fermée écrite en une étape au relâché ; Entrée pose la figure au centre de la vue (4 pas de
grille aimantée, sinon 200 unités) puis la fait choisir par la Sélection (#5 à #7, #11 à #13).

**Fichiers** : `apps/web/src/engine/tools/polygon.ts` (à la suite de la partie pure de T2) ;
`apps/web/src/engine/tools/polygon.test.ts` (nouveau `describe`).

**Interfaces**
- Consomme : T1 `writeClosedRing(ctx, page, ring, style, fill, look?) : Change | null`, `PolygonTool`, `ToolContext.viewCenter?()`, `ToolContext.labelDone?(id)` ; T2 `PolygonOpts`, `framed`, `ringOf` ; `magnetPoint(ctx, page, x, y)` (`magnet.ts:19`) ; `constrainEnd(kind, x0, y0, x1, y1)`, `MIN_SHAPE_PX` (`shape.ts:20-34`) ; `snapOn(ctx): Lattice | null`, `CURSOR_HOME_PX` (`node-cursor.ts:12`, `:29`) ; `twiceArea` ; `enterAction` (`keys.ts:170`) ; `lookFrom` (`core/look`) ; `newSeed` (`render/sketch`) ; `EMPTY_OVERLAY`, `ShapePreview` (`render/overlay.ts:17-31`) ; `NO_LIVE` (`tool.ts`).
- Produit : `export function createPolygonTool(ctx: ToolContext, style: () => ItemStyle, opts: () => PolygonOpts): PolygonTool` ; `export const DEFAULT_SIDE = 200` ; `export const SIDE_STEPS = 4`.
- Réutilise : `apps/web/src/engine/tools/magnet.ts:19` — `magnetPoint(ctx, page, x, y)` pour A et B (et les coins du cadre), jamais un calcul de nœud maison (réutiliser).
- Réutilise : `apps/web/src/engine/tools/shape.ts:23`, `:20` — `constrainEnd("line" | "rect", x0, y0, x1, y1)`, `MIN_SHAPE_PX` (réutiliser).
- Réutilise : `apps/web/src/engine/tools/closed-ring.ts` (T1) — `writeClosedRing` (réutiliser, DA-1).

**Test et commande bornée**
- V sur `src/engine/tools/polygon.test.ts` — attendu : `Tests  N passed`, ≥ 9 tests `OH47 outil` en plus des tests de T2.
- T — `code tsc : 0`.

**Contraintes** (recopiées) : GC1 TDD ; GC2 aucune sorte du cœur, ligne fermée ordinaire ; GC3 aucune dépendance ; GC5 une étape par pose ; GC6 tactile d'abord (glisser), clavier ensuite (Entrée) ; GC7 aucun seuil relevé, aucun test sauté ; GC8 commits ; GC9 preuves bornées ; GC11 bloc P.

**Interdits** : écrire autrement que par `writeClosedRing` ; calculer un nœud de grille à la main (seulement `magnetPoint`, et le pas lu par `snapOn` pour la taille par défaut) ; changer d'outil après une pose au doigt (#13) ; toucher `shape.ts`.

**Critère « terminé »** : tests verts, tsc 0 ; rapport avec `Réutilisation : appelé magnet.ts (magnetPoint), shape.ts (constrainEnd), closed-ring.ts (writeClosedRing)` ou `Réutilisation : écart — <pourquoi>`.

**Étapes**
- [ ] 0. Bloc P (GC11).
- [ ] 1. Ajouter à `polygon.test.ts` (imports en tête : `fakeCore`, `CoreDocument`, `GridView`, `ShapeElement` de `core/api`, `InputSample` de `../input/sampler`, `DEFAULT_ITEM_STYLE`, `ToolContext`, `worldPoints`, `createPolygonTool`, `DEFAULT_SIDE`) :
  ```ts
  const level = (s: number) => ({ kind: "squares", spacingX: s, spacingY: s, originX: 0, originY: 0, color: "#cccccc", line: "solid", lineWidth: 1, snap: true, visible: true });
  const squares = (s = 40): GridView => ({ visible: true, snap: true, above: false, levels: [level(s)] }) as GridView;
  let clock = 0;
  const at = (x: number, y: number): InputSample => ({ x, y, pressure: 0.5, tiltX: 0, tiltY: 0, t: (clock += 16) });

  function setupTool(o: { grid?: GridView | null; view?: readonly [number, number] | null } = {}) {
    const doc: CoreDocument = fakeCore.blank();
    const page = doc.pageIds()[0]!;
    if (o.grid) doc.apply({ type: "SetGrid", page, grid: o.grid });
    const mods = { shift: false, alt: false };
    let opts: PolygonOpts = DEFAULT_POLYGON;
    const chosen: string[] = [];
    const ctx: ToolContext = {
      doc,
      page: () => page,
      camera: () => ({ zoom: 1, tx: 0, ty: 0 }),
      run: (cmd) => { try { return doc.apply(cmd); } catch { return null; } },
      insert: (src) => doc.insertFragment(src, page, 0, 0),
      shift: () => mods.shift,
      alt: () => mods.alt,
      labelDone: (id) => { chosen.push(id); },
      ...(o.view === null ? {} : { viewCenter: () => o.view ?? ([500, 400] as const) }),
    };
    const tool = createPolygonTool(ctx, () => DEFAULT_ITEM_STYLE, () => opts);
    const lines = (): ShapeElement[] => doc.elementIds(page).map((id) => doc.element(id)).filter((e): e is ShapeElement => e?.kind === "shape" && e.shape.polygon === true);
    const drag = (from: readonly [number, number], to: readonly [number, number], how: "end" | "cancel" = "end"): void => {
      tool.begin(1, [at(from[0], from[1])]);
      for (let i = 1; i <= 10; i++) tool.extend(1, [at(from[0] + ((to[0] - from[0]) * i) / 10, from[1] + ((to[1] - from[1]) * i) / 10)], []);
      tool.close(1, how);
    };
    const enter = (repeat = false): boolean => tool.key({ key: "Enter", ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, isComposing: false, target: null, repeat });
    return { doc, page, tool, mods, lines, drag, enter, chosen, setOpts: (v: PolygonOpts) => { opts = v; } };
  }

  describe("OH47 outil Polygone (DA-2, #5 à #13)", () => {
    it("OH47 outil : glisser (100, 300)→(200, 300), 4 côtés : un carré au-dessus, une étape ; l'outil ne choisit rien", () => {
      const s = setupTool();
      s.setOpts({ sides: 4, triangle: "equilateral" });
      s.drag([100, 300], [200, 300]);
      expect(s.lines()).toHaveLength(1);
      close(worldPoints(s.lines()[0]!), [[100, 300], [200, 300], [200, 200], [100, 200]]);
      expect(s.chosen).toEqual([]);
      s.doc.undo();
      expect(s.lines()).toHaveLength(0);
    });
    it("OH47 outil : aperçu à six côtés égaux pendant le glisser, ligne fermée (polygon), rien d'écrit avant le relâché", () => {
      const s = setupTool();
      s.setOpts({ sides: 6, triangle: "equilateral" });
      s.tool.begin(1, [at(100, 300)]);
      s.tool.extend(1, [at(160, 380)], []);
      const sh = s.tool.live().overlay!.shapes[0]!;
      expect(sh.polygon).toBe(true);
      expect(sh.shape).toBe("line");
      const ring: Pt[] = [[sh.x0, sh.y0]];
      for (let k = 0; k < (sh.points ?? []).length; k += 2) ring.push([sh.points![k]!, sh.points![k + 1]!]);
      ring.push([sh.x1, sh.y1]);
      expect(ring).toHaveLength(6);
      for (let k = 0; k < 6; k++) expect(side(ring, k)).toBeCloseTo(100, 6);
      expect(s.lines()).toHaveLength(0);
      s.tool.close(1, "end");
      expect(s.lines()).toHaveLength(1);
    });
    it("OH47 outil : triangle rectangle : angle droit au coin de l'appui, côtés le long du cadre", () => {
      const s = setupTool();
      s.setOpts({ sides: 3, triangle: "right" });
      s.drag([100, 300], [200, 200]);
      close(worldPoints(s.lines()[0]!), [[100, 300], [200, 300], [100, 200]]);
    });
    it("OH47 outil : Maj : premier côté calé sur 15° (longueur gardée) ; triangle isocèle : cadre carré", () => {
      const s = setupTool();
      s.mods.shift = true;
      s.setOpts({ sides: 4, triangle: "equilateral" });
      s.drag([0, 0], [100, 8]);
      const p = worldPoints(s.lines()[0]!);
      expect(p[1]![1]).toBeCloseTo(0, 6);
      expect(p[1]![0]).toBeCloseTo(Math.hypot(100, 8), 6);
      s.setOpts({ sides: 3, triangle: "isosceles" });
      s.drag([300, 300], [400, 260]);
      close(worldPoints(s.lines()[1]!), [[300, 300], [400, 300], [350, 200]]);
    });
    it("OH47 outil : aimant allumé : A et B sur des nœuds (grille de 40)", () => {
      const s = setupTool({ grid: squares(40) });
      s.setOpts({ sides: 4, triangle: "equilateral" });
      s.drag([103, 297], [198, 305]);
      const p = worldPoints(s.lines()[0]!);
      close(p.slice(0, 2), [[120, 280], [200, 320]]);
    });
    it("OH47 outil : geste sous MIN_SHAPE_PX, ou annulé : rien d'écrit", () => {
      const s = setupTool();
      s.drag([100, 100], [102, 101]);
      s.drag([100, 100], [200, 100], "cancel");
      expect(s.lines()).toHaveLength(0);
    });
    it("OH47 outil : Entrée : triangle équilatéral de côté 200 au centre de la vue, choisi (labelDone), une étape ; Entrée tenue ne pose rien", () => {
      const s = setupTool();
      expect(s.enter()).toBe(true);
      expect(s.lines()).toHaveLength(1);
      close(worldPoints(s.lines()[0]!), regularRing([400, 500], [400 + DEFAULT_SIDE, 500], 3));
      expect(s.chosen).toEqual([s.lines()[0]!.id]);
      expect(s.enter(true)).toBe(true);
      expect(s.lines()).toHaveLength(1);
      s.doc.undo();
      expect(s.lines()).toHaveLength(0);
    });
    it("OH47 outil : Entrée, grille aimantée de 40, 4 côtés : carré de 4 pas, sommets sur 4 nœuds", () => {
      const s = setupTool({ grid: squares(40), view: [510, 390] });
      s.setOpts({ sides: 4, triangle: "equilateral" });
      s.enter();
      close(worldPoints(s.lines()[0]!), [[440, 480], [600, 480], [600, 320], [440, 320]]);
    });
    it("OH47 outil : Entrée sans viewCenter : repli sur CURSOR_HOME_PX ; autre touche : non prise", () => {
      const s = setupTool({ view: null });
      s.enter();
      close(worldPoints(s.lines()[0]!).slice(0, 2), [[220, 340], [420, 340]]);
      expect(s.tool.key({ key: "a", ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, isComposing: false, target: null })).toBe(false);
    });
  });
  ```
- [ ] 2. V sur `src/engine/tools/polygon.test.ts` — attendu : `FAIL` (`createPolygonTool` absent).
- [ ] 3. Ajouter à `polygon.ts` (imports à fusionner en tête du fichier) :
  ```ts
  import type { StrokeStyle } from "../../core/api";
  import { lookFrom, type Look } from "../../core/look";
  import { screenToWorld } from "../camera";
  import type { CloseReason } from "../input/gesture";
  import { enterAction } from "../input/keys";
  import { DEFAULT_ITEM_STYLE, type ItemStyle } from "../item-style";
  import { EMPTY_OVERLAY, type ShapePreview } from "../render/overlay";
  import { newSeed } from "../render/sketch";
  import { writeClosedRing } from "./closed-ring";
  import { twiceArea } from "./grid-walk";
  import { magnetPoint } from "./magnet";
  import { CURSOR_HOME_PX, snapOn } from "./node-cursor";
  import { constrainEnd, MIN_SHAPE_PX } from "./shape";
  import { NO_LIVE, type LivePart, type PolygonTool, type ToolContext } from "./tool";

  /** OH47 (#12, H2-2) : côté posé par Entrée sans grille aimantée, unités de page (≈ 31 mm à l'export A4). */
  export const DEFAULT_SIDE = 200;
  /** OH47 (#12) : côté posé par Entrée, en pas de grille, quand l'aimant accroche (le carré tombe sur 4 nœuds). */
  export const SIDE_STEPS = 4;

  interface Look3 { readonly style: StrokeStyle; readonly fill: string | null; readonly look: Look | undefined; readonly seed: number | null }
  interface Draft extends Look3 {
    readonly page: string;
    readonly x0: number;
    readonly y0: number;
    x1: number;
    y1: number;
    readonly zoom: number;
    start: Pt;
    startAlt: boolean;
  }
  const NONE: ReadonlySet<string> = new Set<string>();

  /** Aspect figé au début du geste, graine comprise, comme la forme fermée du Tracé (`trace.ts:160-177`) : angles nets. */
  function lookOf(st: ItemStyle): Look3 {
    const seed = st.roughness > 0 ? newSeed() : null;
    const base = {
      ...st,
      roundness: "sharp" as const,
      elbowed: false,
      startArrowhead: DEFAULT_ITEM_STYLE.startArrowhead,
      endArrowhead: DEFAULT_ITEM_STYLE.endArrowhead,
      textAlign: "left" as const,
    };
    return { style: { color: st.color, width: st.width }, fill: st.background, look: lookFrom({ ...base, fillStyle: st.background === null ? "solid" : st.fillStyle }, seed), seed };
  }

  export function createPolygonTool(ctx: ToolContext, style: () => ItemStyle, opts: () => PolygonOpts): PolygonTool {
    const drafts = new Map<number, Draft>();
    /** Départ aimanté du geste : un seul `snapPoint` tant qu'Alt ne change pas (patron de `shape.ts`). */
    const start = (d: Draft): Pt => {
      const alt = ctx.alt?.() === true;
      if (alt !== d.startAlt) {
        d.start = magnetPoint(ctx, d.page, d.x0, d.y0);
        d.startAlt = alt;
      }
      return d.start;
    };
    /** Anneau montré et écrit, ou null : geste sous `MIN_SHAPE_PX` sur les deux axes (points bruts), aire nulle. */
    const ringFor = (d: Draft): Pt[] | null => {
      if (Math.abs(d.x1 - d.x0) * d.zoom < MIN_SHAPE_PX && Math.abs(d.y1 - d.y0) * d.zoom < MIN_SHAPE_PX) return null;
      const o = opts();
      const a = start(d);
      const [bx, by] = magnetPoint(ctx, d.page, d.x1, d.y1);
      const b: Pt = ctx.shift?.() === true ? constrainEnd(framed(o) ? "rect" : "line", a[0], a[1], bx, by) : [bx, by];
      const ring = ringOf(o, a, b);
      return Math.abs(twiceArea(ring)) > 1e-6 ? ring : null;
    };
    const preview = (d: Draft, ring: readonly Pt[]): ShapePreview => ({
      shape: "line",
      x0: ring[0]![0],
      y0: ring[0]![1],
      x1: ring[ring.length - 1]![0],
      y1: ring[ring.length - 1]![1],
      style: d.style,
      fill: d.fill,
      ...(d.look ? { look: d.look } : {}),
      ...(d.seed !== null ? { seed: d.seed } : {}),
      points: ring.slice(1, -1).flat(),
      polygon: true,
    });
    return {
      begin(pointerId, samples) {
        const s = samples[0];
        if (!s) return;
        const cam = ctx.camera();
        const [x, y] = screenToWorld(cam, s.x, s.y);
        const page = ctx.page();
        drafts.set(pointerId, {
          page, ...lookOf({ ...DEFAULT_ITEM_STYLE, ...style() }), x0: x, y0: y, x1: x, y1: y, zoom: cam.zoom,
          start: magnetPoint(ctx, page, x, y), startAlt: ctx.alt?.() === true,
        });
      },
      extend(pointerId, samples) {
        const d = drafts.get(pointerId);
        const s = samples[samples.length - 1];
        if (!d || !s) return;
        const [x, y] = screenToWorld(ctx.camera(), s.x, s.y);
        d.x1 = x;
        d.y1 = y;
      },
      frame() {},
      close(pointerId, how: CloseReason) {
        const d = drafts.get(pointerId);
        drafts.delete(pointerId);
        if (!d || how !== "end") return;
        const ring = ringFor(d);
        // #13 : l'outil reste choisi, comme le Rectangle.
        if (ring !== null) writeClosedRing(ctx, d.page, ring, d.style, d.fill, d.look);
      },
      live(): LivePart {
        const shapes: ShapePreview[] = [];
        for (const d of drafts.values()) {
          const r = ringFor(d);
          if (r !== null) shapes.push(preview(d, r));
        }
        return shapes.length === 0 ? NO_LIVE : { strokes: [], erasers: [], hidden: NONE, overlay: { ...EMPTY_OVERLAY, shapes } };
      },
      active: () => drafts.size > 0,
      /** #11, #12 : Entrée pose la figure au centre de la vue, côté de 4 pas de grille aimantée (sinon 200), puis la
       *  Sélection la choisit (`labelDone`) ; les flèches la déplacent ensuite (moteur). Entrée tenue : rien (patron du Point). */
      key(e) {
        if (!enterAction(e)) return false;
        if (e.repeat === true) return true;
        const page = ctx.page();
        const c = ctx.viewCenter?.() ?? screenToWorld(ctx.camera(), CURSOR_HOME_PX[0], CURSOR_HOME_PX[1]);
        const l = snapOn(ctx);
        const side = l?.kind === "nodes-ortho" ? SIDE_STEPS * l.sx : l?.kind === "nodes-iso" ? SIDE_STEPS * l.s : DEFAULT_SIDE;
        const a = magnetPoint(ctx, page, c[0] - side / 2, c[1] + side / 2);
        const o = opts();
        const b: Pt = framed(o) ? [a[0] + side, a[1] - side] : [a[0] + side, a[1]];
        const st = lookOf({ ...DEFAULT_ITEM_STYLE, ...style() });
        const id = writeClosedRing(ctx, page, ringOf(o, a, b), st.style, st.fill, st.look)?.ids[0];
        if (id !== undefined) ctx.labelDone?.(id);
        return true;
      },
    };
  }
  ```
  (si `lookFrom` refuse un champ du `base`, reprendre exactement le `base` de `trace.ts:162-170`.)
- [ ] 4. V sur `src/engine/tools/polygon.test.ts` puis T — attendu : tous verts, `code tsc : 0`.
- [ ] 5. Commit (GC8) : polygon.ts + polygon.test.ts ; message `feat(oh47): polygon tool (drag the first side, Enter posts at the view centre)`.

---

### Tâche T5 — Sélection : centre de rotation, mode centre, appui long

**Objectif** : l'outil Sélection tient le centre de rotation (#20) : appui long au doigt ou au stylet sur une partie
vide de la page → menu « Centre de rotation » (48 px) au point, sélection d'avant rendue (#21) ; mode centre ouvert par
le moteur (bouton de la barre) avec le curseur-nœud partagé, flèches, Entrée, Échap (#22) ; marque peinte dans le
calque d'édition, glissable au doigt, appui long sur elle → « Retirer le centre » (#23) ; retirée au changement de page.

**Fichiers** : `apps/web/src/engine/tools/select.ts:13-60` (imports, constantes), `:62` (`Mode`), `:65-100` (`Drag`),
`:157-170` (création, mode miroir), `:385-445` (`begin`), `:446-470` (`extend`), `:500-540` (`close`), `:594-650`
(`live`, `setSelection`, `prune`), `:674-679` (`leave`) ; `apps/web/src/engine/tools/select.test.ts` (fin).

**Interfaces**
- Consomme : T1 `RotationCenter`, membres `SelectionTool.center/setCenter/centerMode/centering/centerKey` ; T3 `CellMenu.open(x, y, items, { size })`, `CENTER_MENU_PX`, `CellMenuItem` ids `"rotation-center"`, `"remove-center"`, `EditOverlay.center` ; `createNodeCursor(ctx, changed): NodeCursor` (`node-cursor.ts:35` : `show(from)`, `move(dir, n)`, `at()`, `hide()`) ; `magnetPoint` ; `HOLD_MS`, `HOLD_SLOP` (`table.ts:145-146`) ; `nudgeKey`, `enterAction` (`keys.ts`).
- Produit : `createSelectTool(ctx: ToolContext, cellDrop?: CellDrop, hud?: TraceHud, menu?: CellMenu): SelectionTool` (4e paramètre facultatif) ; implémentation de `center()`, `setCenter(c)`, `centerMode(on)`, `centering()`, `centerKey(e)` ; `leave(reason)` : `"page"` retire le centre, `"tool"` le garde ; constantes exportées `CENTER_LABEL = "Centre de rotation"`, `REMOVE_CENTER_LABEL = "Retirer le centre"`, `CENTER_GRAB_PX = 24`.
- Réutilise : `apps/web/src/engine/tools/node-cursor.ts:35` — `createNodeCursor` : `show(from)`, `move(dir, n)`, `at()`, `hide()` (réutiliser).
- Réutilise : `apps/web/src/engine/tools/grid-walk.ts:20` — `FREE_STEP` (10) par `node-cursor`, sans grille (réutiliser).
- Réutilise : `apps/web/src/engine/tools/table.ts:145` — `HOLD_MS` (500), `HOLD_SLOP` (8), tels quels (réutiliser).
- Réutilise : `apps/web/src/ui/cell-menu.ts:10-17` — `CellMenu.open(x, y, items, { size: 48 })` (réutiliser, étendu en T3).
- Réutilise : `apps/web/src/engine/tools/magnet.ts:19` — `magnetPoint` pour le point du menu et la marque glissée (réutiliser).

**Patron à ne pas reprendre** (`concepteur-critique`) : différer le vidage de la sélection au contact sur une partie
vide (`select.ts:441`) jusqu'à la fin de l'appui long : la bande, le toucher bref et leurs essais changeraient. Le
vidage reste immédiat ; l'outil garde la sélection d'avant le contact et la **rend** à l'ouverture du menu. Autre
piège : faire du centre un état du moteur ou du document (il vit dans l'outil, comme l'axe du Symétrique, DA-4).
Chemin de référence : l'appui long qui arme la copie, `select.ts:427-438` (minuteur `d.hold`, `stopHold` au-delà de
`HOLD_SLOP` dans `extend`, `:453`), et le mode Axe, `select.ts:157-210` (`openMirror`, `exitMirror`, `mirrorKey`).

**Test et commande bornée**
- V sur `src/engine/tools/select.test.ts` — attendu : `Tests  N passed`, ≥ 8 tests `OH47 centre`, dont `OH47 centre : autre page ignorée, leave("page") retire, leave("tool") garde` (Review Focus 1, cadrage #20 et S4) ; tous les tests existants du fichier verts (effet de bord « appui long sur une partie vide »).
- T — `code tsc : 0`.

**Contraintes** (recopiées) : GC1 TDD ; GC2 centre jamais enregistré ni annulable (DA-4, H2-4) ; GC3 aucune dépendance ; GC4 vocabulaire (« Centre de rotation », « Retirer le centre ») ; GC6 tactile d'abord (appui long au doigt ou au stylet, jamais à la souris ; cibles de 48 px), clavier ensuite ; GC7 aucun seuil (`HOLD_MS`, `HOLD_SLOP`) ni délai relevé, aucun test sauté ; GC8 commits ; GC9 preuves bornées ; GC10 bande, toucher bref et appui long sur un dessin inchangés ; GC11 bloc P.

**Interdits** : toucher à la rotation (c'est T7) ; différer le vidage de la ligne 441 ; un minuteur d'appui long à la souris ; un calcul de nœud maison.

**Critère « terminé »** : tests verts, tests existants verts, tsc 0 ; rapport avec `Réutilisation : appelé node-cursor.ts (createNodeCursor), table.ts (HOLD_MS, HOLD_SLOP), cell-menu.ts (open)` ou `Réutilisation : écart — <pourquoi>`.

**Étapes**
- [ ] 0. Bloc P (GC11).
- [ ] 1. Ajouter à `select.test.ts` (imports : `vi`, `CellMenu`, `CellMenuItem` de `../../ui/cell-menu`, `TraceHud`, `TraceHudState` de `../../ui/trace-hud`, `HOLD_MS` de `./table`, `KeyLike`) :
  ```ts
  /** OH47 : Sélection avec centre, menu, HUD et rotation autour du centre espionnés. */
  function setupCenter(pointer: "touch" | "mouse" | "pen" = "touch", grid = false) {
    const doc = fakeCore.blank();
    const page = doc.pageIds()[0]!;
    if (grid) doc.apply({ type: "SetGrid", page, grid: { visible: true, snap: true, above: false, levels: [{ kind: "squares", spacingX: 40, spacingY: 40, originX: 0, originY: 0, color: "#000000", line: "solid", lineWidth: 1, snap: true, visible: true }] } as never });
    let shift = false;
    let keep = false;
    const runs: Command[] = [];
    const turns: Array<[string[], number, [number, number], boolean]> = [];
    const menus: Array<{ x: number; y: number; ids: string[]; size: number | undefined; items: readonly CellMenuItem[] }> = [];
    const huds: TraceHudState[] = [];
    let hides = 0;
    const ctx: ToolContext = {
      doc,
      page: () => page,
      camera: () => ({ zoom: 1, tx: 0, ty: 0 }),
      run: (cmd) => { runs.push(cmd); try { return doc.apply(cmd); } catch { return null; } },
      shift: () => shift,
      pointerType: () => pointer,
      requestFrame: () => {},
      stateChanged: () => {},
      keepOriginal: () => keep,
      rotateAbout: (ids, deg, c, k) => { turns.push([[...ids], deg, [c[0], c[1]], k]); return true; },
    };
    const menu: CellMenu = { open: (x, y, items, o) => { menus.push({ x, y, ids: items.map((i) => i.id), size: o?.size, items }); }, close: () => {} };
    const hud: TraceHud = { show: (s) => { huds.push(s); }, hide: () => { hides++; } };
    const tool = createSelectTool(ctx, undefined, hud, menu);
    const rect = (x0: number, y0: number, x1: number, y1: number): string =>
      doc.apply({ type: "AddShape", page, shape: "rect", x0, y0, x1, y1, style: { color: "#000000", width: 4 }, fill: null }).ids[0] ?? "";
    return { doc, page, tool, runs, turns, menus, huds, rect, hides: () => hides, setShift: (v: boolean) => { shift = v; }, setKeep: (v: boolean) => { keep = v; } };
  }
  const k = (key: string, mods: Partial<KeyLike> = {}): KeyLike => ({ key, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, isComposing: false, target: null, ...mods });

  describe("OH47 centre de rotation (#20 à #23)", () => {
    afterEach(() => { vi.useRealTimers(); });
    it("OH47 centre : appui long au doigt sur la page vide : menu de 48 px au point, sélection d'avant rendue ; l'entrée pose le centre aimanté", () => {
      vi.useFakeTimers();
      const s = setupCenter("touch", true);
      const a = s.rect(100, 100, 200, 200);
      s.tool.setSelection([a]);
      s.tool.begin(1, [at(415, 305)]);
      expect(s.tool.selection()).toEqual([]);
      vi.advanceTimersByTime(HOLD_MS);
      expect(s.menus).toHaveLength(1);
      expect(s.menus[0]).toMatchObject({ x: 415, y: 305, ids: ["rotation-center"], size: 48 });
      expect(s.menus[0]!.items[0]!.label).toBe("Centre de rotation");
      expect(s.tool.selection()).toEqual([a]);
      s.tool.close(1, "end");
      expect(s.tool.selection()).toEqual([a]);
      s.menus[0]!.items[0]!.run();
      expect(s.tool.center?.()).toEqual({ page: s.page, x: 400, y: 320 });
      expect(s.runs).toEqual([]);
    });
    it("OH47 centre : stylet : même menu ; souris : aucun menu, bande d'aujourd'hui", () => {
      vi.useFakeTimers();
      const pen = setupCenter("pen");
      pen.tool.begin(1, [at(415, 305)]);
      vi.advanceTimersByTime(HOLD_MS);
      expect(pen.menus).toHaveLength(1);
      const mouse = setupCenter("mouse");
      mouse.tool.begin(1, [at(415, 305)]);
      vi.advanceTimersByTime(HOLD_MS);
      expect(mouse.menus).toHaveLength(0);
    });
    it("OH47 centre : glisser au-delà de HOLD_SLOP : bande d'aujourd'hui, aucun menu ; toucher bref : sélection vidée, aucun menu", () => {
      vi.useFakeTimers();
      const s = setupCenter("touch");
      const a = s.rect(100, 100, 200, 200);
      s.tool.setSelection([a]);
      s.tool.begin(1, [at(80, 80)]);
      s.tool.extend(1, [at(250, 250)], []);
      vi.advanceTimersByTime(HOLD_MS);
      s.tool.close(1, "end");
      expect(s.menus).toHaveLength(0);
      expect(s.tool.selection()).toEqual([a]);
      s.tool.begin(2, [at(415, 305)]);
      s.tool.close(2, "end");
      vi.advanceTimersByTime(HOLD_MS);
      expect(s.menus).toHaveLength(0);
      expect(s.tool.selection()).toEqual([]);
    });
    it("OH47 centre : centerMode : faux sans sélection ; ouvert au centre de la sélection (nœud voisin) ; flèche : une case ; Entrée pose et ferme", () => {
      const s = setupCenter("touch", true);
      expect(s.tool.centerMode?.(true)).toBe(false);
      const a = s.rect(100, 100, 200, 200);
      s.tool.setSelection([a]);
      expect(s.tool.centerMode?.(true)).toBe(true);
      expect(s.tool.centering?.()).toBe(true);
      expect(s.tool.center?.()).toEqual({ page: s.page, x: 160, y: 160 });
      expect(s.tool.centerKey?.(k("ArrowRight"))).toBe(true);
      expect(s.tool.center?.()).toEqual({ page: s.page, x: 200, y: 160 });
      expect(s.tool.centerKey?.(k("Enter"))).toBe(true);
      expect(s.tool.centering?.()).toBe(false);
      expect(s.tool.center?.()).toEqual({ page: s.page, x: 200, y: 160 });
      expect(s.tool.centerKey?.(k("ArrowRight"))).toBe(false);
    });
    it("OH47 centre : rouvert, il repart du centre posé ; Échap retire le centre et ferme ; centerMode(false) ferme et garde", () => {
      const s = setupCenter("touch", true);
      const a = s.rect(100, 100, 200, 200);
      s.tool.setSelection([a]);
      s.tool.setCenter?.({ page: s.page, x: 400, y: 320 });
      s.tool.centerMode?.(true);
      expect(s.tool.center?.()).toEqual({ page: s.page, x: 400, y: 320 });
      expect(s.tool.centerMode?.(false)).toBe(true);
      expect(s.tool.center?.()).toEqual({ page: s.page, x: 400, y: 320 });
      expect(s.tool.centerMode?.(false)).toBe(false);
      s.tool.centerMode?.(true);
      expect(s.tool.centerKey?.(k("Escape"))).toBe(true);
      expect(s.tool.center?.()).toBeNull();
      expect(s.tool.centering?.()).toBe(false);
    });
    it("OH47 centre : sans grille, une flèche avance de FREE_STEP (10)", () => {
      const s = setupCenter("touch");
      const a = s.rect(100, 100, 200, 200);
      s.tool.setSelection([a]);
      s.tool.centerMode?.(true);
      const c0 = s.tool.center?.()!;
      s.tool.centerKey?.(k("ArrowDown"));
      expect(s.tool.center?.()).toEqual({ page: s.page, x: c0.x, y: c0.y + 10 });
    });
    it("OH47 centre : la marque se glisse au doigt (aimantée), sans rien écrire ; appui long sur elle : « Retirer le centre »", () => {
      vi.useFakeTimers();
      const s = setupCenter("touch", true);
      s.tool.setCenter?.({ page: s.page, x: 400, y: 320 });
      s.tool.begin(1, [at(405, 318)]);
      s.tool.extend(1, [at(482, 318)], []);
      s.tool.close(1, "end");
      expect(s.tool.center?.()).toEqual({ page: s.page, x: 480, y: 320 });
      expect(s.runs).toEqual([]);
      s.tool.begin(2, [at(482, 322)]);
      vi.advanceTimersByTime(HOLD_MS);
      expect(s.menus.at(-1)).toMatchObject({ ids: ["remove-center"], size: 48 });
      expect(s.menus.at(-1)!.items[0]!.label).toBe("Retirer le centre");
      s.tool.close(2, "end");
      s.menus.at(-1)!.items[0]!.run();
      expect(s.tool.center?.()).toBeNull();
    });
    it("OH47 centre : calque : center sur la page montrée, active en mode centre", () => {
      const s = setupCenter("touch", true);
      const a = s.rect(100, 100, 200, 200);
      s.tool.setSelection([a]);
      s.tool.setCenter?.({ page: s.page, x: 400, y: 320 });
      expect(s.tool.live().overlay?.center).toEqual({ x: 400, y: 320, active: false });
      s.tool.centerMode?.(true);
      expect(s.tool.live().overlay?.center).toEqual({ x: 400, y: 320, active: true });
    });
    // Review Focus 1 (cadrage #20, S4 « changer de page : la marque disparaît »).
    it("OH47 centre : autre page ignorée, leave(\"page\") retire, leave(\"tool\") garde", () => {
      const s = setupCenter("touch");
      s.tool.setCenter?.({ page: "autre-page", x: 10, y: 10 });
      expect(s.tool.center?.()).toBeNull();
      expect(s.tool.live().overlay?.center).toBeUndefined();
      s.tool.setCenter?.({ page: s.page, x: 10, y: 10 });
      s.tool.leave?.("tool");
      expect(s.tool.center?.()).toEqual({ page: s.page, x: 10, y: 10 });
      s.tool.leave?.("page");
      expect(s.tool.center?.()).toBeNull();
    });
  });
  ```
  (`at`, `fakeCore`, `Command`, `ToolContext`, `createSelectTool` sont déjà importés par ce fichier ; `afterEach` à importer de `vitest` s'il manque.)
- [ ] 2. V sur `src/engine/tools/select.test.ts` — attendu : `FAIL` sur les tests `OH47 centre` (4e paramètre ignoré, méthodes absentes), les autres verts.
- [ ] 3. Implémenter dans `select.ts`, au contrat suivant :
  - Constantes exportées `CENTER_LABEL`, `REMOVE_CENTER_LABEL`, `CENTER_GRAB_PX = 24` (doc « OH47 (#23) : portée de la marque, px d'écran (cible de 48 px) ») ; import de `CENTER_MENU_PX`, `type CellMenu` (`../../ui/cell-menu`, type pour `CellMenu`), `createNodeCursor`, `type NodeCursor` (`./node-cursor`), `magnetPoint` (`./magnet`), `type RotationCenter`.
  - `Mode` gagne `"center"` (glisser de la marque).
  - État : `let center: RotationCenter | null = null;` `let cursor: NodeCursor | null = null;` ; `const shownCenter = (): RotationCenter | null => (center !== null && center.page === ctx.page() ? center : null);` ; `exitCenter()` : `cursor?.hide(); cursor = null; ctx.requestFrame?.();` ; `openMirror` appelle `exitCenter()` (modes exclusifs) et `centerMode(true)` appelle `exitMirror()`.
  - `centerMode(on)` : fermer → faux si `cursor === null`, sinon `exitCenter()`, vrai. Ouvrir → vrai si déjà ouvert ; faux sans sélection ; sinon `from` = le centre montré, à défaut le centre de `ctx.doc.bounds(selection)` ; `cursor = createNodeCursor(ctx, () => ctx.requestFrame?.())`, `cursor.show(from)`, `center = { page: ctx.page(), x, y }` lu de `cursor.at()` ; vrai.
  - `centerKey(e)` : faux si `cursor === null` ; `Escape` → `center = null`, `exitCenter()`, vrai ; `enterAction(e)` → `e.repeat` : vrai sans rien ; sinon `exitCenter()` (centre gardé), vrai ; `nudgeKey(e)` → `cursor.move(dir, |dx| + |dy|)` (même table que `point.ts:121-123`), centre = `cursor.at()`, `ctx.requestFrame?.()`, vrai ; sinon faux.
  - `begin` : (a) après les poignées (taille, rotation, Déplacer) et **avant** `hitTest` (`:408`) : si `shownCenter()` est à moins de `CENTER_GRAB_PX` px d'écran du point → `startDrag(pointerId, "center", x, y)` ; si le pointeur n'est pas la souris et qu'un `menu` existe, minuteur `HOLD_MS` (patron `:427-438`) qui, si le glisser est encore `"center"` et a bougé de moins de `HOLD_SLOP`, passe le mode à `"none"` et ouvre `menu.open(d.sx, d.sy, [{ id: "remove-center", label: REMOVE_CENTER_LABEL, run: () => { center = null; exitCenter(); ctx.stateChanged?.(); ctx.requestFrame?.(); } }], { size: CENTER_MENU_PX })`. (b) Branche « partie vide » (`:440-442`) : garder `const before = [...selection]` **avant** la ligne `if (!shift) selection = [];` (inchangée), puis `startDrag(…, "band", …)` ; si pas Maj, pointeur autre que la souris et `menu` présent : minuteur `HOLD_MS` qui, si le glisser est encore `"band"` et a bougé de moins de `HOLD_SLOP`, passe le mode à `"none"`, rend `selection = before`, calcule `p = magnetPoint(ctx, ctx.page(), d.x0, d.y0)` et ouvre `menu.open(d.sx, d.sy, [{ id: "rotation-center", label: CENTER_LABEL, run: () => { center = { page: ctx.page(), x: p[0], y: p[1] }; ctx.stateChanged?.(); ctx.requestFrame?.(); } }], { size: CENTER_MENU_PX })`, puis `ctx.stateChanged?.()`.
  - `extend` : mode `"center"` → `center = { page: ctx.page(), …magnetPoint(ctx, ctx.page(), x, y) }`, `ctx.requestFrame?.()` (après le `stopHold` existant, qui coupe le minuteur au-delà de `HOLD_SLOP`).
  - `close` : mode `"center"` → rien d'écrit, `ctx.stateChanged?.()` ; mode `"none"` : comportement existant (rien d'écrit).
  - `live` : l'actuel `live` devient `liveBase()` ; `live()` ajoute `center: { x, y, active: cursor !== null || drag?.mode === "center" }` au calque (`{ ...(part.overlay ?? EMPTY_OVERLAY), center }`) quand `shownCenter()` n'est pas null.
  - `setSelection(ids)` et `prune()` : sélection devenue vide → `exitCenter()` (le centre reste).
  - `leave(reason)` : `exitCenter()` ; `reason === "page"` → `center = null` ; le reste inchangé.
  - Méthodes `center: shownCenter`, `setCenter(c) { center = c; ctx.requestFrame?.(); }`, `centering: () => cursor !== null`.
- [ ] 4. V sur `src/engine/tools/select.test.ts` puis T — attendu : tous verts (anciens et `OH47 centre`), `code tsc : 0`.
- [ ] 5. Commit (GC8) : select.ts + select.test.ts ; message `feat(oh47): rotation centre in the selection tool (long press, centre mode, mark)`.

---

### Tâche T6 — Moteur et registre : Polygone, Élastique, Géoplan, lettre F

**Objectif** : brancher l'outil Polygone (choix `"polygon"`, lettre F, − et +, centre de la vue), l'état de session
du polygone et de l'élastique (#9, #34), le style élastique passé au Tracé (DA-6), et l'entrée « Géoplan » de l'onglet
Maths (#30) ; « Polygone » et « Géoplan » dans `CLASS_TOOLS`, `TOOL_TABLE`, `ACTION_TABLE`, avec leurs icônes (#1).

**Fichiers** : `apps/web/src/engine/input/gesture.ts:6` ; `apps/web/src/engine/engine.ts:47-110` (`EngineState`),
`:145-160` (`ToolFactories`), `:255-440` (`Engine`), `:460-472` (outils inertes), `:560-561`, `:1170-1200` (`ctx`),
`:1205-1240` (outils), `:1760-1790` (touches), `:2120-2135` (réglages) ; `apps/web/src/engine/engine.test.ts` (fin) ;
`apps/web/src/app/board-session.ts:400-414` ; `apps/web/src/engine/input/keys.ts:300-310` ;
`apps/web/src/engine/input/keys.test.ts` ; `apps/web/src/engine/input/router.ts:92` ;
`apps/web/src/ui/stage-focus.ts:4` ; `apps/web/src/toolbar.ts:101-119`, `:177` ; `apps/web/src/ui/Toolbar.tsx:309` ;
`apps/web/src/class-tools.ts:20-37` ; `apps/web/src/class-tools.test.ts:55` ; `apps/web/src/ui/ClassToolsSheet.test.tsx:85` ;
`apps/web/src/profile-edit.test.ts:101` ; `apps/web/src/ui/icons.ts` (ICONS, `TOOL_ICONS:257-274`,
`ACTION_ICONS:276-…`) ; `apps/web/src/ui/icons.test.ts` (fin) ; `THIRD_PARTY_NOTICES.md` (liste des icônes Lucide) ;
`apps/web/src/app/toolbar-host.ts:35-77`, `:84-127` ; `apps/web/src/app/toolbar-host.test.ts` ;
`apps/web/src/ui/App.tsx:409-438`, `:650-660`.

**Interfaces**
- Consomme : T2 `PolygonOpts`, `DEFAULT_POLYGON`, `clampSides`, `stepSides`, `polygonSidesKey`, `GEOPLAN`, `geoplanGrid(cur, s)`, `traceStyleOf(item, elastic)`, `DEFAULT_ELASTIC` ; T4 `createPolygonTool(ctx, style, opts)` ; T1 `PolygonTool`, `ToolContext.viewCenter` ; `screenToWorld(camera, x, y)` (`engine/camera.ts`) ; `CURSOR_HOME_PX` ; `gridScaleOf(page)` (`grid-edit.ts:319`).
- Produit :
  - `DrawTool` + `"polygon"` ; `ToolKeyChoice` + `"polygon"` ; `TOOL_KEYS.f = "polygon"`.
  - `ToolFactories.polygon?(ctx: ToolContext, style: () => ItemStyle, opts: () => PolygonOpts): PolygonTool`.
  - `EngineState.polygon?: PolygonOpts` ; `EngineState.elastic?: string | null`.
  - `Engine.setPolygon(o: PolygonOpts): void` (côtés bornés par `clampSides`, `emit`) ; `Engine.setElastic(color: string | null): void` (`emit`).
  - `ctx.viewCenter = () => (viewW > 0 && viewH > 0 ? screenToWorld(camera, viewW / 2, viewH / 2) : screenToWorld(camera, CURSOR_HOME_PX[0], CURSOR_HOME_PX[1]))`.
  - `TOOL_TABLE.polygon = { label: "Polygone", choice: "polygon" }` (après `point`) ; `ACTION_TABLE.geoboard = { label: "Géoplan" }` (après `calculator`) ; `CLASS_TOOLS` : `{ item: tool("polygon"), tab: "maths" }`, `{ item: action("geoboard"), tab: "maths" }` après la calculatrice.
  - `HostTargets.geoboard?(): void` ; `ACTIONS.geoboard = (t) => t.geoboard?.()`.
  - `ICONS.pentagon`, `ICONS.grip` (Lucide 7981a0798a) ; `TOOL_ICONS.polygon = "pentagon"` ; `ACTION_ICONS.geoboard = "grip"`.
- Réutilise : `apps/web/src/engine/engine.ts:560-561` (`viewW`, `viewH`) et `apps/web/src/engine/camera.ts` (`screenToWorld`) — `ToolContext.viewCenter?(): Pt` (étendre).
- Réutilise : `apps/web/src/engine/input/keys.ts:300-310` — `TOOL_KEYS`, `toolKey` : `f: "polygon"` (étendre).
- Réutilise : `apps/web/src/class-tools.ts:15-37` — `tool()`, `action()`, `CLASS_TOOLS` : 2 lignes `tab: "maths"` (étendre).
- Réutilise : `apps/web/src/app/toolbar-host.ts:84-127` — `ACTIONS` : `geoboard: (t) => t.geoboard?.()` (étendre).
- Réutilise : `apps/web/src/grid-edit.ts:102`, `:232`, `:248`, `:319` et `apps/web/src/ui/App.tsx:431-438` — grille posée en un `SetGrid` par `geoplanGrid` (T2) puis `engine.run(SetGrid)` (réutiliser).
- Réutilise : `apps/web/src/engine/tools/trace.ts:221` (`settle`, fermeture au premier clou) — le Tracé reçoit `() => traceStyleOf(item, elastic)` ; `trace.ts` ne change pas (réutiliser).

**Test et commande bornée**
- V sur `src/engine/engine.test.ts src/engine/input/keys.test.ts src/class-tools.test.ts src/ui/ClassToolsSheet.test.tsx src/profile-edit.test.ts src/ui/icons.test.ts src/app/toolbar-host.test.ts src/ui/shortcuts.test.ts` — attendu : `Tests  N passed`, ≥ 5 tests `OH47` dans engine, ≥ 1 dans keys, icons, toolbar-host ; `shortcuts.test.ts` vert (aucun doublon de touche, effet de bord « lettre F »).
- T — `code tsc : 0`.

**Contraintes** (recopiées) : GC1 TDD ; GC2 aucun changement du cœur ; GC3 aucune dépendance ; GC4 vocabulaire (« Polygone », « Géoplan ») ; GC5 Géoplan = un `SetGrid`, une étape ; GC6 tactile d'abord (tuiles de la boîte), clavier ensuite (F, − +, Entrée, Ctrl+Maj+O) ; GC7 listes figées mises à jour (onglet Maths, catalogue), aucun test sauté ; GC8 commits ; GC9 preuves bornées ; GC10 le Tracé sans élastique reçoit le style courant tel quel ; GC11 bloc P.

**Interdits** : toucher `trace.ts`, `shortcuts.ts` (T10), `select.ts` ; ajouter Polygone à `SHAPE_FAMILIES` (rangée « Formes », hors périmètre) ou aux profils livrés ; une lettre autre que F ; une icône dessinée à la main (recopie Lucide, nommée dans la notice).

**Critère « terminé »** : tests verts, tsc 0 ; rapport avec `Réutilisation : appelé keys.ts (TOOL_KEYS), class-tools.ts, toolbar-host.ts (ACTIONS), grid-edit.ts (geoplanGrid), engine.ts (viewW, viewH)` ou `Réutilisation : écart — <pourquoi>`.

**Étapes**
- [ ] 0. Bloc P (GC11).
- [ ] 1. Tests rouges :
  - `engine.test.ts`, nouveau `describe("OH47 polygone et élastique (moteur)")`, montage de `setup()`/`styleSetup()` du fichier avec une fabrique `polygon` espion qui garde `ctx`, `style`, `opts` reçus, et une fabrique `trace` espion qui garde `style` :
    - `OH47 moteur : F choisit le Polygone ; + et − changent le nombre de côtés (3 à 12) ; Ctrl+= non pris` — `engine.key(F)` → `state().tool === "polygon"` ; `key("+")` deux fois → `opts().sides === 5` et `state().polygon?.sides === 5` ; `key("-")` dix fois → 3 ; `key("=", ctrl)` → faux et côtés inchangés.
    - `OH47 moteur : setPolygon borne les côtés et publie l'état` — `setPolygon({ sides: 40, triangle: "right" })` → `state().polygon` = `{ sides: 12, triangle: "right" }`.
    - `OH47 moteur : Entrée avec le Polygone va à l'outil (key), avant le déplacement de la vue` — l'espion `key` reçoit l'Entrée.
    - `OH47 moteur : viewCenter = centre de la vue en unités de page` — après `engine.resize(800, 600)` (ou le nom réel de la mise à la taille du moteur, celui qui pose `viewW`/`viewH`) et une caméra de zoom 2 décalée : `ctx.viewCenter?.()` = `screenToWorld(camera, 400, 300)`.
    - `OH47 moteur : élastique : le Tracé reçoit traceStyleOf ; setElastic(null) rend le style courant` — `setElastic("#2f9e44")` → `style()` du Tracé a `color "#2f9e44"`, `width 8`, `background null` ; `state().elastic === "#2f9e44"` ; `setElastic(null)` → `style()` égal au style courant.
  - `keys.test.ts` : `OH47 toolKey : F (et f) → polygon, seule ; J Q U C N inchangées` — `toolKey(F)` `"polygon"`, `toolKey(F, shift)` null, `toolKey(F, alt)` null, `instrumentKey(J)` `"ruler"`, `calculatorKey(N)` vrai.
  - `icons.test.ts` : `OH47 : pentagon et grip recopiées de Lucide (7981a0798a), nommées dans la notice` — `TOOL_ICONS["polygon"] === "pentagon"`, `ACTION_ICONS["geoboard"] === "grip"`, `ICONS["pentagon"]` et `ICONS["grip"]` non vides, `NOTICE` contient `` `pentagon` `` et `` `grip` `` (patron du test `calculator`, `:115-120`).
  - `toolbar-host.test.ts` : `OH47 : runAction("geoboard") appelle targets.geoboard` (patron des tests d'`ACTIONS` du fichier).
  - Listes figées : `class-tools.test.ts:55` finit par `["polygon", "Polygone"], ["geoboard", "Géoplan"]` ; `ClassToolsSheet.test.tsx:85` finit par `"calculator", "polygon", "geoboard"` ; `profile-edit.test.ts:101` : `"point", "polygon"` puis `… "calculator", "geoboard", "timer" …`.
- [ ] 2. V sur les fichiers de la preuve — attendu : `FAIL` (choix `"polygon"`, `setPolygon`, `setElastic`, `geoboard`, icônes absents).
- [ ] 3. Implémenter :
  - `gesture.ts:6` : `| "polygon"` dans `DrawTool`.
  - `keys.ts` : `"polygon"` dans `ToolKeyChoice` ; `f: "polygon"` dans `TOOL_KEYS` (commentaire « OH47 (#10, H1-1) : F, « Figure », libre : J Q U C N, S G, M B réservées »).
  - `router.ts:92` : `"polygon"` dans `SWITCHABLE` ; `stage-focus.ts:4` : `"polygon"` dans `FOCUS_TOOLS` (− + Entrée vont à la scène) ; `Toolbar.tsx:309` : `"polygon"` dans `MAGNET_TOOLS`.
  - `engine.ts` : `ToolFactories.polygon?` ; `inertPolygon = () => ({ ...inertTool(), key: () => false })` ; `let polygon: PolygonOpts = DEFAULT_POLYGON; let elastic: string | null = null;` ; `const polygonTool: PolygonTool = deps.tools.polygon?.(ctx, () => item, () => polygon) ?? inertPolygon();` ; `tools.polygon = polygonTool` ; `deps.tools.trace?.(ctx, () => traceStyleOf(item, elastic))` ; `ctx.viewCenter` (contrat ci-dessus) ; touches, à côté de `:1783-1787` :
    ```ts
    // OH47 (#11) : − et + du Polygone, puis Entrée (outil), avant l'espace de déplacement.
    if (tool === "polygon") {
      const d = polygonSidesKey(e);
      if (d !== null) {
        engine.setPolygon(stepSides(polygon, d));
        return true;
      }
      if (polygonTool.key(e)) return true;
    }
    ```
    `setPolygon(o) { polygon = { sides: clampSides(o.sides), triangle: o.triangle }; emit(); }` ; `setElastic(c) { elastic = c; emit(); }` ; `EngineState` : `polygon`, `elastic` publiés.
  - `board-session.ts:400-414` : `polygon: (ctx, style, opts) => createPolygonTool(ctx, style, opts),`.
  - `toolbar.ts` : entrées `polygon` (après `point`) et `geoboard` (après `calculator`) ; `class-tools.ts` : les deux lignes après la calculatrice (commentaire « OH47 : Polygone et Géoplan (chapitre 6, lot B) »).
  - `icons.ts` : `pentagon` et `grip` recopiées de `gh api repos/lucide-icons/lucide/contents/icons/<nom>.svg?ref=7981a0798a --jq .content | base64 -d` (éléments `path`, `circle` … dans l'ordre du SVG, attributs tels quels) ; si un nom est absent à ce commit, prendre l'icône Lucide la plus proche présente et l'écrire au rapport (H2-8) ; `TOOL_ICONS.polygon`, `ACTION_ICONS.geoboard` ; `THIRD_PARTY_NOTICES.md` : les deux noms ajoutés à la liste des icônes Lucide recopiées.
  - `toolbar-host.ts` : `geoboard?(): void` dans `HostTargets` (doc « OH47 (#30) : pose la planche du Géoplan sur la page montrée et choisit le Tracé en Élastique ; absent : sans effet ») ; `geoboard: (t) => t.geoboard?.()` dans `ACTIONS`.
  - `App.tsx`, à côté de `calculator:` (`:653`) :
    ```ts
    // OH47 (#30) : planche du Géoplan (un SetGrid, une étape ; même grille : aucune), puis Tracé en Élastique.
    geoboard: () => {
      if (annotating()) return;
      leaveEditor(() => {
        const b = ws.active().board;
        const page = b.engine.state().page;
        const view = b.doc.page(page);
        const grid = geoplanGrid(view?.grid ?? null, gridScaleOf(view));
        if (grid !== null) b.engine.run({ type: "SetGrid", page, grid });
        b.engine.setTool("trace");
        b.engine.setElastic(b.engine.state().elastic ?? DEFAULT_ELASTIC);
      });
    },
    ```
    (si `b.doc.page(page)` rend un type que `gridScaleOf` n'accepte pas, reprendre la lecture de `gridPanelFor`, `App.tsx:423`.)
- [ ] 4. V sur les fichiers de la preuve puis T — attendu : tous verts, `code tsc : 0`.
- [ ] 5. Commits (GC8) : moteur et clavier (`gesture.ts`, `engine.ts`, `engine.test.ts`, `board-session.ts`, `keys.ts`, `keys.test.ts`, `router.ts`, `stage-focus.ts`, `Toolbar.tsx` ; `feat(oh47): wire the polygon tool, the F key and the elastic trace style`) ; registre et icônes (`toolbar.ts`, `class-tools.ts`, `class-tools.test.ts`, `ClassToolsSheet.test.tsx`, `profile-edit.test.ts`, `icons.ts`, `icons.test.ts`, `THIRD_PARTY_NOTICES.md`, `toolbar-host.ts`, `toolbar-host.test.ts`, `App.tsx` ; `feat(oh47): polygon and geoboard in the Maths tab`).

---

### Tâche T7 — Sélection : tourner autour du centre, garder la figure, bulle

**Objectif** : avec un centre posé sur la page montrée, la poignée de rotation tourne la sélection autour de lui :
aperçu par `planRotateAbout` (même calcul que l'écrit), écriture par `ctx.rotateAbout` au relâché (#24, #26) ;
« Garder la figure de départ » allumé : l'original reste peint, les fantômes montrent la copie (#27) ; bulle de l'angle
total au-dessus du doigt pendant la rotation, cachée au lâcher (#14 à #16), et `showAngle()` pour le clavier (1,5 s).

**Fichiers** : `apps/web/src/engine/tools/select.ts:13-45` (imports), `:85-92` (`Drag`), `:268-274` (`turnOf`),
`:393-401` (poignée de rotation dans `begin`), `:446-460` (`extend`), `:500-530` (`close`), `:594-607` (aperçu de
rotation dans `live`) ; `apps/web/src/engine/tools/select.test.ts` (fin).

**Interfaces**
- Consomme : T1 `ToolContext.rotateAbout`, `ToolContext.keepOriginal`, `SelectionTool.showAngle` ; T2 `planRotateAbout`, `splitCellGuests`, `rotationMatrix` (existant) ; T3 `TraceHudState.bubble`, `BUBBLE_GAP_TOUCH_PX`, `BUBBLE_GAP_PX` ; T5 `shownCenter()` (interne), `setupCenter` (test) ; `rotateAngle`, `matrixAngle` (`handles.ts:88`, `:99`) ; `normDeg` (`instruments/model.ts:101`) ; `reachOfKind` (`core/arrange.ts:155`).
- Produit : `showAngle()` implémentée ; `export const BUBBLE_KEY_MS = 1500` ; `Drag.about?: boolean` (interne) ; texte de bulle `` `${normDeg(Math.round(deg))}°` ``.
- Réutilise : `apps/web/src/core/arrange.ts:155` (`reachOfKind`) et `apps/web/src/engine/tools/select.ts:257` (`rotateMembers`) — membres de l'aperçu tels quels, filtrés par `splitCellGuests` (réutiliser).
- Réutilise : `apps/web/src/engine/tools/handles.ts:88`, `:99` — `rotateAngle`, `matrixAngle` tels quels (réutiliser).
- Réutilise : `apps/web/src/instruments/model.ts:101` — `normDeg(a)` (réutiliser).
- Réutilise : `apps/web/src/ui/trace-hud.ts:13-20` — `TraceHudState.bubble` (T3) et le HUD que la Sélection reçoit déjà (`select.ts:157`, `:178`) (réutiliser).

**Patron à ne pas reprendre** (`concepteur-critique`) : l'aperçu de rotation actuel `planRotate` / `rotationOf` autour
du centre des boîtes et `hidden` = ids des fantômes (`select.ts:594-607`) : avec un centre, l'aperçu doit suivre
`planRotateAbout` (sinon l'aperçu n'est plus l'écrit), et la branche « garder » ne masque rien (l'original reste peint,
comme le glisser d'une copie, `select.ts:625-627`). Chemin de référence : `select.ts:594-607` (aperçu par plan) et
`:620-629` (copie : `hidden` vide).

**Test et commande bornée**
- V sur `src/engine/tools/select.test.ts` — attendu : `Tests  N passed`, ≥ 6 tests `OH47 rotation`, dont `OH47 rotation : bulle ramenée à 0-359°` (Review Focus 3, cadrage #14) ; les tests OG33 de la poignée de rotation (`:860-960`) verts sans modification (effet de bord : sans centre, `Rotate` écrit comme avant).
- T — `code tsc : 0`.

**Contraintes** (recopiées) : GC1 TDD ; GC2 aucune commande nouvelle du cœur ; GC3 aucune dépendance ; GC5 une rotation = une étape (écrite par le moteur) ; GC6 tactile d'abord (bulle à 48 px au-dessus du doigt), clavier ensuite (`showAngle`) ; GC7 aucun délai relevé (1,5 s fixé par le cadrage), aucun test sauté ; GC8 commits ; GC9 preuves bornées ; GC10 sans centre, rotation d'aujourd'hui ; GC11 bloc P.

**Interdits** : écrire la rotation autour du centre par `ctx.run` (seulement `ctx.rotateAbout`) ; changer la rotation sans centre ; un autre style de bulle ; toucher au centre (T5) au-delà de sa lecture.

**Critère « terminé »** : tests verts (anciens et neufs), tsc 0 ; rapport avec `Réutilisation : appelé handles.ts (rotateAngle, matrixAngle), instruments/model.ts (normDeg), arrange.ts (planRotateAbout, splitCellGuests)` ou `Réutilisation : écart — <pourquoi>`.

**Étapes**
- [ ] 0. Bloc P (GC11).
- [ ] 1. Ajouter à `select.test.ts` (réutilise `setupCenter`, `turned`, `centre`, `rotateHandlePoint`, `gesture` du fichier ; importer `rotationMatrix` de `../../core/arrange`, `BUBBLE_KEY_MS`) :
  ```ts
  describe("OH47 rotation autour du centre (#14 à #16, #24 à #27)", () => {
    afterEach(() => { vi.useRealTimers(); });
    it("OH47 rotation : poignée avec centre (Maj, 90°) : aperçu = planRotateAbout, rotateAbout au relâché, aucune Rotate", () => {
      const s = setupCenter("mouse");
      const a = s.rect(100, 100, 200, 200);
      s.tool.setSelection([a]);
      s.tool.setCenter?.({ page: s.page, x: 400, y: 150 });
      const h = rotateHandlePoint(s.doc.bounds([a])!, 1);
      s.setShift(true);
      s.tool.begin(1, [at(h[0], h[1])]);
      const p = turned(400, 150, h, 88);
      s.tool.extend(1, [at(p[0], p[1])], []);
      const live = s.tool.live();
      expect(live.overlay?.ghosts).toEqual([{ id: a, matrix: rotationMatrix(400, 150, 90) }]);
      expect([...live.hidden]).toEqual([a]);
      s.tool.close(1, "end");
      expect(s.turns).toEqual([[[a], 90, [400, 150], false]]);
      expect(s.runs).toEqual([]);
    });
    it("OH47 rotation : garder la figure : l'original reste peint pendant le geste, rotateAbout(…, true)", () => {
      const s = setupCenter("mouse");
      const a = s.rect(100, 100, 200, 200);
      s.tool.setSelection([a]);
      s.tool.setCenter?.({ page: s.page, x: 400, y: 150 });
      s.setKeep(true);
      const h = rotateHandlePoint(s.doc.bounds([a])!, 1);
      s.setShift(true);
      s.tool.begin(1, [at(h[0], h[1])]);
      const p = turned(400, 150, h, 88);
      s.tool.extend(1, [at(p[0], p[1])], []);
      expect(s.tool.live().hidden.size).toBe(0);
      expect(s.tool.live().overlay?.ghosts).toHaveLength(1);
      s.tool.close(1, "end");
      expect(s.turns).toEqual([[[a], 90, [400, 150], true]]);
    });
    it("OH47 rotation : centre d'une autre page : rotation d'aujourd'hui (Rotate), garder ignoré", () => {
      const s = setupCenter("mouse");
      const a = s.rect(100, 100, 200, 200);
      s.tool.setSelection([a]);
      s.tool.setCenter?.({ page: "autre-page", x: 400, y: 150 });
      s.setKeep(true);
      const f = s.doc.bounds([a])!;
      const h = rotateHandlePoint(f, 1);
      const c = centre(f);
      s.setShift(true);
      gesture(s.tool, [h, turned(c[0], c[1], h, 37)]);
      expect(s.turns).toEqual([]);
      expect((s.runs[0] as { type: string; angle: number }).type).toBe("Rotate");
      expect((s.runs[0] as { angle: number }).angle).toBeCloseTo(30, 6);
    });
    it("OH47 rotation : bulle de l'angle total au-dessus du doigt (48 px), suit le glisser, cachée au relâché", () => {
      const s = setupCenter("touch");
      const a = s.rect(100, 100, 200, 200);
      s.tool.setSelection([a]);
      const f = s.doc.bounds([a])!;
      const h = rotateHandlePoint(f, 1);
      const c = centre(f);
      s.setShift(true);
      s.tool.begin(1, [at(h[0], h[1])]);
      const p1 = turned(c[0], c[1], h, 37);
      s.tool.extend(1, [at(p1[0], p1[1])], []);
      expect(s.huds.at(-1)?.bubble).toEqual({ text: "30°", at: [p1[0], p1[1]], gap: 48 });
      const p2 = turned(c[0], c[1], h, 50);
      s.tool.extend(1, [at(p2[0], p2[1])], []);
      expect(s.huds.at(-1)?.bubble?.text).toBe("45°");
      const before = s.hides();
      s.tool.close(1, "end");
      expect(s.hides()).toBeGreaterThan(before);
    });
    // Review Focus 3 (cadrage #14, S2) : jamais « −30° » ni « 360° ».
    it("OH47 rotation : bulle ramenée à 0-359°", () => {
      const s = setupCenter("mouse");
      const a = s.rect(100, 100, 200, 200);
      s.tool.setSelection([a]);
      const f = s.doc.bounds([a])!;
      const h = rotateHandlePoint(f, 1);
      const c = centre(f);
      s.setShift(true);
      s.tool.begin(1, [at(h[0], h[1])]);
      const p = turned(c[0], c[1], h, -37);
      s.tool.extend(1, [at(p[0], p[1])], []);
      expect(s.huds.at(-1)?.bubble?.text).toBe("330°");
      expect(s.huds.at(-1)?.bubble?.gap).toBe(16);
      s.tool.close(1, "cancel");
      s.doc.apply({ type: "Rotate", ids: [a], angle: 359.6 });
      s.tool.showAngle?.();
      expect(s.huds.at(-1)?.bubble?.text).toBe("0°");
    });
    it("OH47 rotation : showAngle : angle de l'élément au-dessus du cadre (16 px), caché 1 500 ms après le dernier appel", () => {
      vi.useFakeTimers();
      const s = setupCenter("mouse");
      const a = s.rect(100, 100, 200, 200);
      s.doc.apply({ type: "Rotate", ids: [a], angle: 75 });
      s.tool.setSelection([a]);
      s.tool.showAngle?.();
      const b = s.doc.bounds([a])!;
      expect(s.huds.at(-1)?.bubble).toEqual({ text: "75°", at: [(b.x0 + b.x1) / 2, b.y0], gap: 16 });
      const h0 = s.hides();
      vi.advanceTimersByTime(BUBBLE_KEY_MS - 1);
      s.tool.showAngle?.();
      vi.advanceTimersByTime(BUBBLE_KEY_MS - 1);
      expect(s.hides()).toBe(h0);
      vi.advanceTimersByTime(1);
      expect(s.hides()).toBe(h0 + 1);
    });
  });
  ```
  (`turned(cx, cy, p, deg)` et `centre(f)` sont les aides du fichier, `:870-880` ; si `turned` tourne dans l'autre sens, garder le signe qui rend `30°` pour `+37` comme le test OG33 existant, et `330°` pour `−37`.)
- [ ] 2. V sur `src/engine/tools/select.test.ts` — attendu : `FAIL` sur les tests `OH47 rotation`.
- [ ] 3. Implémenter dans `select.ts`, au contrat suivant :
  - Imports : `planRotateAbout`, `rotationMatrix`, `splitCellGuests` (`../../core/arrange`) ; `normDeg` (`../../instruments/model`) ; `BUBBLE_GAP_PX`, `BUBBLE_GAP_TOUCH_PX` (`../../ui/trace-hud`) ; `worldToScreen` déjà importé.
  - `export const BUBBLE_KEY_MS = 1500;` (doc « OH47 (#16, H2-3) : bulle d'une rotation au clavier, cachée 1,5 s après la dernière touche ») ; `const turnText = (deg: number): string => `${normDeg(Math.round(deg))}°`;`.
  - `Drag` : `readonly about?: boolean;` ; `startDrag` accepte `about` et `touch`.
  - `begin`, branche de la poignée de rotation (`:396-401`) : `const c = shownCenter();` ; `pivot: c !== null ? [c.x, c.y] : (pivotOf(members) ?? …)` ; `about: c !== null` ; `touch: (ctx.pointerType?.() ?? pointerTypeOf(s)) === "touch"`.
  - `extend` : après la mise à jour de `drag.x`/`drag.y`, si `drag.mode === "rotate"` → `showTurn(drag)` : `hud?.show({ at: null, canFinish: false, canRemove: false, label: null, bubble: { text: turnText((d.angle0 ?? 0) + (moved(d) ? turnOf(d) : 0)), at: worldToScreen(ctx.camera(), d.x, d.y), gap: d.touch === true ? BUBBLE_GAP_TOUCH_PX : BUBBLE_GAP_PX } })` ; rien en mode Axe.
  - `close` : dès qu'un glisser `"rotate"` se ferme (quelle que soit la raison, avant les sorties de `cancel`/`abort`) → `hud?.hide()` ; puis, branche `"rotate"` : angle nul → rien ; `d.about === true` → `ctx.rotateAbout?.([...selection], angle, d.pivot!, ctx.keepOriginal?.() === true)` ; sinon la `Rotate` d'aujourd'hui, inchangée.
  - `live`, branche `"rotate"` : `const about = d.about === true;` ; `const split = splitCellGuests(d.members, (id) => ctx.doc.element(id)?.cell?.[0] ?? null);` ; `plan = about ? planRotateAbout([{ members: split.members }], angle, d.pivot[0], d.pivot[1]) : planRotate(units, angle)` ; fantômes = plan, plus, si `about`, un fantôme par invité de `split.guests` avec la matrice de son tableau dans le plan ; `full = about ? (plan.length > 0 ? rotationMatrix(d.pivot[0], d.pivot[1], angle) : null) : rotationOf(units, angle)` ; `const keep = about && ctx.keepOriginal?.() === true;` ; `hidden: turning && !keep ? new Set(ghosts.map((g) => g.id)) : NONE` ; le reste (cadre, poignées) comme aujourd'hui.
  - `showAngle()` : rien en mode Axe, sans HUD ou sans sélection ; `b = ctx.doc.bounds(selection)` ; `v` = premier élément choisi de portée `"matrix"` (`reachOfKind(v.kind) === "matrix"`), à défaut le premier ; `hud.show({ at: null, canFinish: false, canRemove: false, label: null, bubble: { text: turnText(matrixAngle(v.transform)), at: worldToScreen(ctx.camera(), (b.x0 + b.x1) / 2, b.y0), gap: BUBBLE_GAP_PX } })` ; un seul minuteur `BUBBLE_KEY_MS` (remis à chaque appel) qui appelle `hud.hide()`.
- [ ] 4. V sur `src/engine/tools/select.test.ts` puis T — attendu : tous verts, `code tsc : 0`.
- [ ] 5. Commit (GC8) : select.ts + select.test.ts ; message `feat(oh47): rotate about the chosen centre with an angle bubble`.

---

### Tâche T8 — Moteur : rotation autour du centre, copie tournée, angles montrés

**Objectif** : écrire la rotation autour du centre en une étape sans commande nouvelle (DA-3, #25) : `rotateAbout`
(en place) et `copyTransformed` (copie, généralisation de `reflect`, #27) ; brancher les quatre touches (Alt+T,
Alt+Maj+T, Maj+R, Alt+Maj+R) sur le centre et sur la bulle (#16, #26) ; tenir « Garder la figure de départ » et les
angles montrés (état de session, #19, DA-4) ; passer le menu de case à la Sélection et publier le centre.

**Fichiers** : `apps/web/src/engine/engine.ts:47-110` (`EngineState`), `:255-440` (`Engine`), `:679-692`
(`arrange`, `rotateSelection`), `:770-805` (état publié), `:1139-1166` (`reflect`), `:1170-1200` (`ctx`),
`:1705-1720` (actions publiques), `:1785-1790` (touches du mode centre), prune de la sélection ;
`apps/web/src/engine/engine.test.ts` (dans `styleSetup`, après le `describe` OG73) ;
`apps/web/src/app/board-session.ts:408` (fabrique `select`), `:784-800` (attributs de `#stage`).

**Interfaces**
- Consomme : T2 `planRotateAbout`, `splitCellGuests`, `cornersOf`, `vertexAngles`, `AngleMark` ; T5/T7 `SelectionTool.center/setCenter/centerMode/centering/centerKey/showAngle` ; T3 `cellMenu` (créé dans `board-session.ts`) ; `mirrorMembers(doc, ids)` (`mirror.ts:98`) ; `runAll(cmds)` (`engine.ts:1042`) ; `engine.insertFragment`.
- Produit :
  - `ctx.rotateAbout = rotateAbout` ; `ctx.keepOriginal = () => keepOriginal`.
  - `function rotateAbout(ids: readonly string[], deg: number, c: readonly [number, number], keep: boolean): boolean` ; `function copyTransformed(ids: readonly string[], planOf: (members: readonly ArrangeMember[]) => Array<readonly [string, Matrix]>): boolean` ; `reflect(ids, axis)` = `copyTransformed(ids, (m) => mirrorPlan([{ members: m }], axis))`.
  - `Engine.toggleAngles(): boolean` ; `Engine.angleMarks(): readonly AngleMark[]` ; `Engine.centerMode(): boolean` (bascule) ; `Engine.removeCenter(): boolean` ; `Engine.setKeepOriginal(on: boolean): void`.
  - `EngineState` (facultatifs) : `angleable?: boolean`, `anglesShown?: boolean`, `centerPosed?: boolean`, `center?: { readonly x: number; readonly y: number } | null`, `centering?: boolean`, `keepOriginal?: boolean`.
  - `#stage[data-center]` = `"x,y"` arrondis à l'unité, vide sans centre.
- Réutilise : `apps/web/src/engine/engine.ts:1042` (`runAll`) et `:1146` (`reflect`, règle T21) — `rotateAbout(ids, deg, c, keep)`, exposé à l'outil par `ctx.rotateAbout` (étendre).
- Réutilise : `apps/web/src/engine/engine.ts:1146` — `reflect` généralisé en `copyTransformed(ids, plan)` ; `reflect` l'appelle (étendre).
- Réutilise : `apps/web/src/engine/engine.ts:687` (`rotateSelection`, `Rotate`) et `:679` (`arrange`, `Arrange`) — inchangés sans centre ; `arrange` intercepte `rotate-cw` / `rotate-ccw` avec un centre (réutiliser / étendre).
- Réutilise : `apps/web/src/engine/tools/mirror.ts:98` — `mirrorMembers(doc, ids)` (réutiliser).

**Patron à ne pas reprendre** (`concepteur-critique`) : une `Transform` par membre « matrix » (le suivi des liaisons
joue à chaque commande : une flèche liée bougée seule perd ses liaisons ou tourne deux fois) ; la `Rotate` du cœur
avec un pivot (elle tourne autour des boîtes, coffre 0346) ; laisser dans les membres un élément logé dans la case
d'un tableau choisi avec lui (il bougerait deux fois, ou quitterait sa case). Chemin de référence :
`engine.ts:1139-1166` (`reflect` : une `Transform` partagée pour les membres « matrix », puis une par membre « place »)
et les tests `engine.test.ts:2524-2572` (OG73 tableau à rebours, OH71 rectangle logé dans sa case).

**Test et commande bornée**
- V sur `src/engine/engine.test.ts src/engine/tools/mirror.test.ts` — attendu : `Tests  N passed`, ≥ 10 tests `OH47`, dont `OH47 angles : élément supprimé puis annulation` (Review Focus 5, cadrage #19) ; tous les tests OG73/OH71 de `reflect` et `mirror.test.ts` verts sans modification (effet de bord « `reflect` passe par `copyTransformed` »).
- T — `code tsc : 0`.

**Contraintes** (recopiées) : GC1 TDD ; GC2 aucune commande ni champ nouveau du cœur ; GC3 aucune dépendance ; GC5 une rotation (en place ou copie) = une étape ; GC6 clavier : les quatre touches suivent le centre ; GC7 aucun seuil relevé, aucun test sauté ; GC8 commits ; GC9 preuves bornées ; GC10 sans centre, `Rotate` et `Arrange` écrits comme avant, Symétrique identique ; GC11 bloc P.

**Interdits** : changer l'ordre ou le nombre des commandes de `reflect` ; une commande `Rotate` avec centre ; enregistrer angles, centre ou interrupteur (ni document ni poste) ; toucher `select.ts`.

**Critère « terminé »** : tests verts, tsc 0 ; rapport avec `Réutilisation : appelé engine.ts (runAll, reflect → copyTransformed), mirror.ts (mirrorMembers)` ou `Réutilisation : écart — <pourquoi>`.

**Étapes**
- [ ] 0. Bloc P (GC11).
- [ ] 1. Tests rouges dans `engine.test.ts`, `describe("OH47 rotation autour du centre et angles (DA-3, #19, #25 à #27)")`, montage `styleSetup()` (`toolCtx()`, `sel()`, `addRect()`, `transformOf`, `near` du `describe` OG73) :
  ```ts
  const corners = (b: Bounds): Pt[] => [[b.x0, b.y0], [b.x1, b.y0], [b.x1, b.y1], [b.x0, b.y1]];
  const turnedBox = (b: Bounds, m: Matrix): Bounds => {
    const p = corners(b).map(([x, y]) => applyMatrix(m, x, y));
    return { x0: Math.min(...p.map((q) => q[0])), y0: Math.min(...p.map((q) => q[1])), x1: Math.max(...p.map((q) => q[0])), y1: Math.max(...p.map((q) => q[1])) };
  };
  it("OH47 rotateAbout : rectangle de 90° autour de (400, 150), une étape (undo rend la place)", () => {
    const { doc, engine, page, addRect, sel, toolCtx } = styleSetup();
    const a = addRect();
    sel().setSelection([a]);
    const before = doc.bounds([a])!;
    expect(toolCtx().rotateAbout?.([a], 90, [400, 150], false)).toBe(true);
    expect(doc.elementIds(page)).toEqual([a]);
    const want = turnedBox(before, rotationMatrix(400, 150, 90));
    const after = doc.bounds([a])!;
    near(after.x0, want.x0); near(after.y0, want.y0); near(after.x1, want.x1); near(after.y1, want.y1);
    engine.undo();
    expect(doc.bounds([a])).toEqual(before);
  });
  ```
  et, au même montage :
  - `OH47 rotateAbout : garder : une copie tournée, l'original en place, copie choisie, une étape` — `rotateAbout([a], 90, [400, 150], true)` → 2 éléments, `state().selection` = [copie], bornes de la copie = `turnedBox`, original inchangé ; `undo` → `[a]`.
  - `OH47 rotateAbout : texte (place) et rectangle (matrix) : le texte glisse sans tourner, le rectangle tourne, un seul lot` — `transformOf(texte)[0]` reste 1 ; centre du texte = centre tourné ; un `undo` rend les deux.
  - `OH47 rotateAbout : tableau choisi avec un rectangle logé dans sa case : rien ne bouge deux fois, le rectangle reste dans sa case` — montage du test OH71 (`:2551-2560`) ; `rotateAbout([table, rect], 90, [300, 600], false)` → le tableau est décalé de (300, 300) (centre (300, 300) → (600, 600)) ; le rectangle est décalé de la **même** translation (bornes = bornes d'avant + (300, 300)) ; `doc.element(rect)?.cell?.[0] === table` ; `undo` rend les deux ; même chose avec `keep` vrai : la copie du rectangle est logée dans la copie du tableau et décalée une seule fois.
  - `OH47 touches : Alt+T avec centre : 15° autour du centre, une étape ; sans centre : Rotate comme avant` — `sel().setCenter?.({ page, x: 400, y: 150 })` ; `engine.key({ key: "t", code: "KeyT", altKey: true, … })` → bornes = `turnedBox(before, rotationMatrix(400, 150, 15))` ; `undo` ; `setCenter(null)` ; même touche → bornes = celles d'une `Rotate` de 15° (comparer à un second document où l'on applique `Rotate` directement).
  - `OH47 touches : Maj+R avec centre : 90° autour du centre (pas d'Arrange) ; Alt+Maj+R : −90° ; sans centre : Arrange rotate-cw écrit comme avant`.
  - `OH47 touches : garder allumé : Maj+R pose une copie tournée ; Alt+T aussi` — `engine.setKeepOriginal(true)`, `state().keepOriginal === true`.
  - `OH47 touches : bulle demandée après chaque rotation au clavier (showAngle), jamais après Aligner` — espion sur `sel().showAngle` (remplacer la méthode de l'outil renvoyé par la fabrique) : appelé après Alt+T et Maj+R, pas après Alt+Maj+← (aligner).
  - `OH47 angles : toggleAngles montre puis masque ; ellipse seule : faux ; angleMarks d'un rectangle : quatre 90°` — rectangle choisi → `state().angleable === true`, `toggleAngles()` vrai, `state().anglesShown === true`, `angleMarks().map((m) => m.deg)` = `[90, 90, 90, 90]` et chaque `id === a` ; second `toggleAngles()` → `anglesShown` faux, `angleMarks()` vide ; ellipse seule → `angleable` faux, `toggleAngles()` faux ; aucune étape d'annulation (`doc.canUndo()` inchangé).
  - Review Focus 5 (cadrage #19) : `OH47 angles : élément supprimé puis annulation` — rectangle aux angles montrés, `engine.deleteSelection()` → `angleMarks()` vide, `state().anglesShown` faux, aucun plantage ; `engine.undo()` → l'élément revient **sans** angles montrés (`angleMarks()` vide : l'identifiant est sorti de l'ensemble au `prune`).
  - `OH47 centre : centerMode bascule le mode ; removeCenter retire ; état publié (centerPosed, center, centering)` — sélection, `centerMode()` → `state().centering === true`, `state().centerPosed === true`, `state().center` non null ; Entrée par `engine.key` → `centering` faux, centre gardé ; `removeCenter()` → `centerPosed` faux, `center` null ; `removeCenter()` encore → faux.
- [ ] 2. V sur `src/engine/engine.test.ts` — attendu : `FAIL` sur les tests `OH47` (méthodes et `ctx.rotateAbout` absents).
- [ ] 3. Implémenter dans `engine.ts` :
  ```ts
  /** OH47 (#20) : centre posé sur la page montrée (outil Sélection), ou null. */
  const centerOf = (): readonly [number, number] | null => {
    const c = selectTool.center?.() ?? null;
    return c !== null && c.page === pageId ? [c.x, c.y] : null;
  };
  /** OH47 (#25, T21) : membres tournés ; un élément logé dans la case d'un tableau choisi avec lui suit son tableau. */
  const turnMembers = (members: readonly ArrangeMember[]): ArrangeMember[] =>
    splitCellGuests(members, (id) => doc.element(id)?.cell?.[0] ?? null).members;

  /** OH47 (DA-3, #25) : tourne `ids` de `deg` degrés autour de `c`, une étape, sans commande nouvelle du cœur. Membres
   *  « matrix » : une seule `Transform` à la matrice pleine (un seul suivi des liaisons, comme `Arrange`) ; membres « place » :
   *  une `Transform` de translation chacun, après (patron de `reflect`, OH71) ; le tout par `runAll`, un lot. `keep` : copie
   *  tournée par `copyTransformed`, l'original reste. */
  function rotateAbout(ids: readonly string[], deg: number, c: readonly [number, number], keep: boolean): boolean {
    const order = doc.elementIds(pageId).filter((id) => ids.includes(id));
    if (order.length === 0) return false;
    const planOf = (m: readonly ArrangeMember[]) => planRotateAbout([{ members: turnMembers(m) }], deg, c[0], c[1]);
    const members = mirrorMembers(doc, order);
    const plan = planOf(members);
    if (plan.length === 0) return false;
    if (keep) return copyTransformed(order, planOf);
    const whole = new Set(members.filter((m) => m.reach === "matrix").map((m) => m.id));
    const full = plan.find(([id]) => whole.has(id))?.[1];
    const cmds: Command[] = [];
    if (full !== undefined) cmds.push({ type: "Transform", ids: plan.filter(([id]) => whole.has(id)).map(([id]) => id), matrix: full });
    for (const [id, matrix] of plan) if (!whole.has(id)) cmds.push({ type: "Transform", ids: [id], matrix });
    const version = doc.version();
    runAll(cmds);
    return doc.version() !== version;
  }

  /** OG73 (D22), OH47 (#27) : copie transformée, une étape, sans Rust : copies de l'extrait appariées par rang aux originaux
   *  rangés par `elementIds`, chacune avec sa matrice de `planOf` ; membres « matrix » par une seule `Transform` (T21),
   *  membres « place » par la leur. La copie posée est choisie. */
  function copyTransformed(ids: readonly string[], planOf: (members: readonly ArrangeMember[]) => Array<readonly [string, Matrix]>): boolean {
    const order = doc.elementIds(pageId).filter((id) => ids.includes(id));
    if (order.length === 0) return false;
    const members = mirrorMembers(doc, order);
    const plan = planOf(members);
    // … puis le corps actuel de `reflect` à partir de `const whole = …` (`engine.ts:1152-1165`), à l'identique.
  }

  function reflect(ids: readonly string[], axis: MirrorAxis): boolean {
    return copyTransformed(ids, (members) => mirrorPlan([{ members }], axis));
  }
  ```
  puis, au contrat :
  - `rotateSelection(deg)` : `c = centerOf()` ; avec centre → `rotateAbout(selectedBlock(), deg, c, keepOriginal)`, sinon la `Rotate` d'aujourd'hui ; si le document a changé → `selectTool.showAngle?.()`.
  - `arrange(how)` : `turn = how === "rotate-cw" ? 90 : how === "rotate-ccw" ? -90 : null` ; `turn` et centre → `rotateAbout(ids, turn, c, keepOriginal)`, sinon `Arrange` d'aujourd'hui ; si `turn !== null` et le document a changé → `selectTool.showAngle?.()`.
  - `let keepOriginal = false;` ; `const anglesShown = new Set<string>();` ; `ctx.rotateAbout = rotateAbout`, `ctx.keepOriginal = () => keepOriginal`.
  - Public : `toggleAngles()` (sélection filtrée par `cornersOf(v) !== null` ; vide → faux ; toutes montrées → retirées, sinon ajoutées ; `emit()` ; vrai), `angleMarks()` (pour chaque id de `doc.elementIds(pageId)` dans `anglesShown` : `vertexAngles(cornersOf(v))` avec `id`), `centerMode()` (patron de `mirrorSelection`, `:1709-1714`), `removeCenter()` (faux sans centre ; sinon `selectTool.setCenter?.(null)`, `selectTool.centerMode?.(false)`, `requestScene()`, `emit()`, vrai), `setKeepOriginal(on)` (`emit()`).
  - Là où le moteur appelle `selectTool.prune()` : retirer d'`anglesShown` les ids dont `doc.element(id)` est null.
  - État publié : `angleable` (un id choisi a des coins), `anglesShown` (tous les ids choisis qui ont des coins sont montrés, au moins un), `centerPosed`, `center`, `centering: selectTool.centering?.() === true`, `keepOriginal`.
  - Touches, à côté du mode Axe (`:1789`) : `if (tool === "select" && selectTool.centering?.() === true && selectTool.centerKey?.(e) === true) { requestScene(); emit(); return true; }`.
  - `board-session.ts` : `select: (ctx) => createSelectTool(ctx, cellDrop(ctx), traceHud, cellMenu)` ; après `stage.dataset["selection"]` : `stage.dataset["center"] = s.center ? `${Math.round(s.center.x)},${Math.round(s.center.y)}` : "";`.
- [ ] 4. V sur `src/engine/engine.test.ts src/engine/tools/mirror.test.ts` puis T — attendu : tous verts, `code tsc : 0`.
- [ ] 5. Commits (GC8) : engine.ts + engine.test.ts (`feat(oh47): rotate about a centre in one undo step, keep-original copy, session vertex angles`) ; board-session.ts (`feat(oh47): pass the cell menu to the selection and tag the rotation centre`).

---

### Tâche T9 — Panneau d'options : nombre de côtés, triangles, élastique

**Objectif** : sections du panneau d'options (#8, #34) : « Nombre de côtés » (− et + de 48 px, 3 à 12 ; à 3 côtés les
trois triangles, à 4 « Carré ») pour le Polygone ; « Élastique » (« Sans » et six pastilles nommées, 48 px) pour le
Tracé, qui cache Trait, Largeur et Arrière-plan quand il est allumé.

**Fichiers** : `apps/web/src/ui/tool-options.ts:10-24`, `:26`, `:48-60` (`BY_TOOL`), `:76-87` (`sectionsFor`), `:147`
(`DRAW`) ; `apps/web/src/ui/tool-options.test.ts` ; `apps/web/src/ui/OptionsPanel.tsx:62-80` (`LABEL`), `:349-372`
(`swatch`), `:545-…` (`bodies`), appel de `sectionsFor` ; `apps/web/src/ui/OptionsPanel.test.tsx` ;
`apps/web/src/ui/rb.css` (règles neuves `.rb-polygon-*`).

**Interfaces**
- Consomme : T6 `Engine.setPolygon(o)`, `Engine.setElastic(c)`, `EngineState.polygon`, `EngineState.elastic` ; T2 `PolygonOpts`, `TriangleKind`, `MIN_SIDES`, `MAX_SIDES`, `stepSides`, `ELASTIC_COLORS` ; `Pick` (`tool-options.ts`) ; `swatch(k, pick, apply)` (`OptionsPanel.tsx:349`).
- Produit : `OptionKey` + `"polygonSides" | "elastic"` (en tête d'`OPTION_ORDER`, ouvertes par défaut) ; `BY_TOOL.polygon = ["polygonSides", "strokeColor", "background", "fillStyle", "strokeWidth", "strokeStyle", "roughness", "opacity"]` ; `BY_TOOL.trace` commence par `"elastic"` ; `DRAW` + `"polygon"` ; `sectionsFor(tool, targets, editing, background?, units?, tableCell?, elastic: string | null = null)` ; `TRIANGLE_CHOICES: readonly { readonly value: TriangleKind; readonly label: string }[]` ; `SQUARE_LABEL = "Carré"` ; `ELASTIC_PICKS: readonly Pick[]` (`{ color: null, label: "Sans" }` puis les six). DOM : `[data-option="polygonSides"]` avec `button[data-polygon-step="-1"]`, `button[data-polygon-step="1"]` (aria-label « Moins de côtés », « Plus de côtés »), `[data-polygon-sides]` (nombre, `aria-live="polite"`), choix `[data-option-value="equilateral|isosceles|right"]` (`aria-pressed`), `[data-polygon-shape="square"]` (texte « Carré ») ; `[data-option="elastic"] [data-option-value="transparent|#e03131|…"]`.
- Réutilise : `apps/web/src/ui/OptionsPanel.tsx:349` — `swatch` : clé `k` étendue à `"elastic"` (étendre).
- Réutilise : `apps/web/src/ui/tool-options.ts:10-24`, `:76` — `OptionKey`, `OPTION_ORDER`, `sectionsFor` : sections `polygonSides`, `elastic` (étendre).

**Test et commande bornée**
- V sur `src/ui/tool-options.test.ts src/ui/OptionsPanel.test.tsx src/vocabulaire.test.ts` — attendu : `Tests  N passed`, ≥ 3 tests `OH47` dans tool-options, ≥ 4 dans OptionsPanel ; tests existants verts ; `vocabulaire.test.ts` vert.
- T — `code tsc : 0`.

**Contraintes** (recopiées) : GC1 TDD ; GC2 aucun changement du cœur ; GC3 aucune dépendance ; GC4 vocabulaire (« Nombre de côtés », « Triangle équilatéral », « Triangle isocèle », « Triangle rectangle », « Carré », « Élastique », « Sans », couleurs nommées) ; GC6 cibles de 48 px (`var(--rb-btn-m)`, jamais `48px` littéral) ; GC7 aucun seuil relevé, aucun test sauté ; GC8 commits ; GC9 preuves bornées ; GC10 sections du Rectangle et du Tracé inchangées hors élastique ; GC11 bloc P.

**Interdits** : écrire le réglage sur le poste (`DeviceSettings`) : état de session du moteur (#9, H2-1) ; un sélecteur de couleur complet pour l'élastique ; toucher `engine.ts`.

**Critère « terminé »** : tests verts, tsc 0 ; rapport avec `Réutilisation : appelé OptionsPanel.tsx (swatch), tool-options.ts (sectionsFor)` ou `Réutilisation : écart — <pourquoi>`.

**Étapes**
- [ ] 0. Bloc P (GC11).
- [ ] 1. Tests rouges :
  - `tool-options.test.ts` : `OH47 sectionsFor("polygon") : Nombre de côtés en tête, puis les sections d'une ligne fermée` (= `["polygonSides", "strokeColor", "background", "strokeWidth", "strokeStyle", "roughness", "opacity"]` sans fond, `fillStyle` en plus avec un fond) ; `OH47 sectionsFor("trace") : Élastique en tête ; élastique allumé : ni Trait, ni Largeur, ni Arrière-plan, ni Remplissage` (`sectionsFor("trace", [], false, "#ffec99", 0, false, "#2f9e44")` sans `strokeColor`, `strokeWidth`, `background`, `fillStyle`, avec `elastic`) ; `OH47 showsPanel("polygon")` vrai ; `OH47 ELASTIC_PICKS : « Sans » puis Rouge … Violet` ; `OH47 TRIANGLE_CHOICES : libellés du brief`.
  - `OptionsPanel.test.tsx` (montage du fichier avec un faux moteur qui enregistre `setPolygon`, `setElastic` et un état `tool: "polygon"`, `polygon: { sides: 3, triangle: "equilateral" }`) : `OH47 Nombre de côtés : − désactivé à 3, + appelle setPolygon(4), nombre lu « 3 »` ; `OH47 à 3 côtés : trois triangles, l'équilatéral pressé ; toucher « Triangle rectangle » appelle setPolygon({ sides: 3, triangle: "right" })` ; `OH47 à 4 côtés : « Carré », plus de triangles ; à 12 : + désactivé` ; `OH47 boutons de la section de 48 px au moins` (classe `rb-polygon-step` / `rb-polygon-choice`, règle CSS lue : `min-width` et `min-height` à `var(--rb-btn-m)` dans `rb.css`, lu par `readFileSync` comme les tests existants qui lisent `rb.css`, sinon par `getComputedStyle`) ; `OH47 Élastique (outil Tracé) : « Sans » et six pastilles nommées ; toucher « Vert » appelle setElastic("#2f9e44") ; « Sans » appelle setElastic(null) ; pastille de l'état pressée`.
- [ ] 2. V — attendu : `FAIL` (sections absentes).
- [ ] 3. Implémenter au contrat ci-dessus : `tool-options.ts` (types, ordre, `BY_TOOL`, `DRAW`, paramètre `elastic` de `sectionsFor` : pour l'outil `trace` sans cible et `elastic !== null`, retirer `strokeColor`, `strokeWidth`, `background`, `fillStyle` ; constantes `TRIANGLE_CHOICES`, `SQUARE_LABEL`, `ELASTIC_PICKS`) ; `OptionsPanel.tsx` (`LABEL.polygonSides = "Nombre de côtés"`, `LABEL.elastic = "Élastique"` ; corps : rangée `−` / nombre / `+`, puis à 3 côtés les trois choix en `button[aria-pressed]`, à 4 le texte « Carré » ; pastilles de l'élastique par `swatch("elastic", pick, () => props.engine().setElastic(pick.color))`, `value("elastic")` = `props.state().elastic ?? "transparent"`, `off("elastic")` = faux ; appel de `sectionsFor` avec `props.state().elastic ?? null`) ; `rb.css` : `.rb-polygon-step, .rb-polygon-choice { min-width: var(--rb-btn-m); min-height: var(--rb-btn-m); }` et, si `.rb-pick` est sous 48 px, `[data-option="elastic"] .rb-pick { min-width: var(--rb-btn-m); min-height: var(--rb-btn-m); }`.
- [ ] 4. V puis T — attendu : verts, `code tsc : 0`.
- [ ] 5. Commit (GC8) : tool-options.ts, tool-options.test.ts, OptionsPanel.tsx, OptionsPanel.test.tsx, rb.css ; message `feat(oh47): polygon sides and elastic colour sections in the options panel`.

---

### Tâche T10 — Aide : lettre F et gestes de la géométrie

**Objectif** : la ligne « Polygone · F » dans `SHORTCUTS` (lue par `toolKey`) et les lignes de la géométrie dans
`MATHS_GESTURES` (groupe « Maths » d'OH46), doigt puis clavier, y compris la conséquence de #3 (#36).

**Fichiers** : `apps/web/src/ui/shortcuts.ts:105-121`, `:168-179` ; `apps/web/src/ui/shortcuts.test.ts:20-30`, fin ;
`apps/web/src/ui/HelpPanel.test.tsx:50-62`.

**Interfaces**
- Consomme : T6 `toolKey(F) === "polygon"`.
- Produit : `SHORTCUTS` + `s("tool-polygon", "Outils", "Polygone", "F")` après `calculator` ; `MATHS_GESTURES` + 9 lignes (ids `polygon`, `polygon-sides`, `polygon-edit`, `turn-angle`, `angles`, `rotation-center`, `keep-original`, `geoboard`, `elastic`).
- Réutilise : `apps/web/src/ui/shortcuts.ts:168` — `MATHS_GESTURES` : lignes ajoutées (étendre).
- Réutilise : `apps/web/src/engine/input/keys.ts:106` — `objectMenuKey` (Maj+F10) tel quel, cité dans les touches de la barre de l'élément (réutiliser).

**Test et commande bornée**
- V sur `src/ui/shortcuts.test.ts src/ui/HelpPanel.test.tsx src/vocabulaire.test.ts` — attendu : `Tests  N passed`, ≥ 2 tests `OH47` dans shortcuts, ≥ 1 dans HelpPanel ; `vocabulaire.test.ts` vert (aucun mot interdit).
- T — `code tsc : 0`.

**Contraintes** (recopiées) : GC1 TDD ; GC3 aucune dépendance ; GC4 vocabulaire (aucun mot interdit, ni « pivot » ; rien dans `vocabulaire-dette.json`) ; GC6 chaque geste a sa touche ; GC7 aucun test sauté ; GC8 commits ; GC9 preuves bornées ; GC11 bloc P.

**Interdits** : changer `HelpPanel.tsx` (il lit `MATHS_GESTURES` tel quel) ; une ligne de `SHORTCUTS` pour un geste de la barre (ce sont des gestes, pas des raccourcis).

**Critère « terminé »** : tests verts ; rapport avec `Réutilisation : appelé shortcuts.ts (MATHS_GESTURES)` ou `Réutilisation : écart — <pourquoi>`.

**Étapes**
- [ ] 0. Bloc P (GC11).
- [ ] 1. Tests rouges : dans la table des lecteurs de `shortcuts.test.ts` (`:24`) ajouter `"tool-polygon": ["tool", "polygon"]` ; tests `OH47 SHORTCUTS : Polygone · F, groupe Outils, lu par toolKey` (`by("tool-polygon")` = `{ group: "Outils", label: "Polygone", keys: "F" }`) et `OH47 MATHS_GESTURES : neuf lignes de la géométrie après la calculatrice, ids uniques, chacune avec geste et touche non vides` ; dans `HelpPanel.test.tsx` : `OH47 Aide : le groupe Maths montre Polygone, Angles, Centre de rotation, Géoplan, Élastique` (et, si le test existant `:50-62` fige la liste entière du groupe, l'allonger des neuf lignes).
- [ ] 2. V — attendu : `FAIL`.
- [ ] 3. Écrire dans `shortcuts.ts` : `s("tool-polygon", "Outils", "Polygone", "F"),` après `calculator` (commentaire « OH47 (#10) : F, lettre seule hors champ (`toolKey`) ») ; à la fin de `MATHS_GESTURES` :
  ```ts
  // OH47 (#36) : géométrie (chapitre 6, lot B), doigt puis clavier.
  { id: "polygon", label: "Polygone", touch: "Outils de classe, onglet Maths, « Polygone », puis glisser le premier côté ; triangles isocèle et rectangle : glisser un cadre ; Maj : côté calé sur 15°", keys: "F ; Entrée pose la figure au centre de la vue, puis les flèches la déplacent" },
  { id: "polygon-sides", label: "Nombre de côtés", touch: "− et + du panneau de l'outil, de 3 à 12 ; à 3 : triangle équilatéral, isocèle ou rectangle", keys: "− et +" },
  { id: "polygon-edit", label: "Polygone posé", touch: "Il se modifie comme toute ligne fermée : une poignée de côté ne garde pas les côtés égaux", keys: "Maj+F10 ouvre sa barre" },
  { id: "turn-angle", label: "Angle en tournant", touch: "Glisser la poignée de rotation : la bulle montre l'angle ; Maj : pas de 15°", keys: "Alt+T, Alt+Maj+T (15°) ; Maj+R, Alt+Maj+R (90°)" },
  { id: "angles", label: "Angles", touch: "Toucher « Angles » dans la barre de l'élément ; encore : masqués", keys: "Maj+F10, flèches jusqu'à « Angles », Entrée" },
  { id: "rotation-center", label: "Centre de rotation", touch: "Appui long sur la page, « Centre de rotation », ou le bouton de la barre de l'élément ; glisser la marque ; appui long sur elle : « Retirer le centre »", keys: "Maj+F10, « Centre de rotation », Entrée, flèches, Entrée ; Échap retire le centre" },
  { id: "keep-original", label: "Garder la figure de départ", touch: "Centre posé : toucher le bouton de la barre de l'élément, puis tourner : une copie tournée, l'original reste", keys: "Maj+F10, flèches jusqu'au bouton, Entrée" },
  { id: "geoboard", label: "Géoplan", touch: "Outils de classe, onglet Maths, « Géoplan » : une planche de clous", keys: "Ctrl+Maj+O, onglet Maths, « Géoplan », Entrée" },
  { id: "elastic", label: "Élastique", touch: "Toucher les clous un par un ; toucher le premier clou ferme", keys: "Flèches jusqu'au clou, Entrée à chaque clou ; Entrée sur le premier clou ferme" },
  ```
- [ ] 4. V puis T — attendu : verts.
- [ ] 5. Commit (GC8) : shortcuts.ts, shortcuts.test.ts, HelpPanel.test.tsx ; message `docs(oh47): help rows for the geometry tools and the F key`.

---

### Tâche T11 — Barre de l'élément et calque des angles

**Objectif** : trois boutons de la barre de l'élément après « Symétrique » et « Cacher » — « Angles » (pressé quand
montrés), « Centre de rotation » (pressé pendant le mode centre), « Garder la figure de départ » (interrupteur, montré
seulement avec un centre) — et « Retirer le centre » dans le menu « … » (#2, #19, #22, #27) ; focus rendu à la scène
après « Centre de rotation » (#22) ; calque SVG `AngleLayer` qui montre les angles aux sommets (#18, DA-5).

**Fichiers** : `apps/web/src/ui/object-bar.ts:18-87` ; `apps/web/src/ui/object-bar.test.ts` ;
`apps/web/src/ui/item-state.ts:47-51` ; `apps/web/src/app/toolbar-host.ts:12` ; `apps/web/src/app/workspace.ts:922-935` ;
`apps/web/src/ui/App.tsx:700-705`, `:1005-1007` ; neufs `apps/web/src/ui/AngleLayer.tsx`, `AngleLayer.test.tsx` ;
`apps/web/src/ui/icons.ts` (ICONS) ; `apps/web/src/ui/icons.test.ts` ; `THIRD_PARTY_NOTICES.md`.

**Interfaces**
- Consomme : T8 `Engine.toggleAngles()`, `angleMarks()`, `centerMode()`, `removeCenter()`, `setKeepOriginal(on)`, `EngineState.angleable/anglesShown/centerPosed/centering/keepOriginal` ; T2 `AngleMark` ; `worldToScreen(cam, x, y)` ; `.rb-instrument-bubble`.
- Produit :
  - `SelectionAction` + `"angles" | "rotation-center" | "keep-original" | "remove-center"`.
  - `OBJECT_ACTIONS` après `hide` : `a("angles", "Angles", "protractor", null)`, `a("rotation-center", "Centre de rotation", "locate-fixed", null)`, `a("keep-original", "Garder la figure de départ", "copy-check", null)` ; en fin : `a("remove-center", "Retirer le centre", "close", null, true)`.
  - `SHOWN` : `angles: some && angleable` ; `"rotation-center": some` ; `"keep-original": some && centerPosed` ; `"remove-center": some && centerPosed`. `LOOK` : pressés `anglesShown`, `centering`, `keepOriginal`. `PLAY` : `h.selection(id)`.
  - `ToolbarView` : `angleable?`, `anglesShown?`, `centerPosed?`, `centering?`, `keepOriginal?` (booléens).
  - `workspace.selection` : `angles → engine.toggleAngles()`, `"rotation-center" → engine.centerMode()`, `"keep-original" → engine.setKeepOriginal(engine.state().keepOriginal !== true)`, `"remove-center" → engine.removeCenter()`.
  - `export const ANGLE_INSET_PX = 24` ; `export type AngleEngine = Pick<Engine, "camera" | "onCamera" | "state" | "onState" | "angleMarks">` ; `export function AngleLayer(props: { readonly engine: Accessor<AngleEngine>; readonly stage: Accessor<HTMLElement>; readonly mount: HTMLElement }): JSX.Element` ; DOM `div.rb-angles[data-angle-layer]` > `svg` > `text.rb-instrument-bubble[data-angle-mark]` « 60° ».
  - `ICONS["locate-fixed"]`, `ICONS["copy-check"]` (Lucide 7981a0798a).
- Réutilise : `apps/web/src/ui/object-bar.ts:18-84` — `OBJECT_ACTIONS`, `SHOWN`, `LOOK`, `PLAY` : une ligne par table (étendre).
- Réutilise : `apps/web/src/ui/App.tsx:704` — condition du focus élargie à `rotation-center` (étendre).
- Réutilise : `apps/web/src/ui/InstrumentLayer.tsx:86`, `:345-346`, `:365-386` — patron du calque (abonnements caméra et état, boîte de la scène, `pointer-events="none"`) pour `AngleLayer` (nouveau module, patron réutilisé).
- Réutilise : `apps/web/src/ui/rb.css:831` — `.rb-instrument-bubble` pour les angles (réutiliser).

**Test et commande bornée**
- V sur `src/ui/object-bar.test.ts src/ui/AngleLayer.test.tsx src/ui/icons.test.ts src/app/toolbar-host.test.ts src/ui/ObjectBar.test.tsx src/vocabulaire.test.ts` — `vocabulaire.test.ts` vert ; attendu : `Tests  N passed`, ≥ 4 tests `OH47` dans object-bar, ≥ 2 dans AngleLayer, ≥ 1 dans icons ; `ObjectBar.test.tsx` vert (effet de bord « barre de l'élément : 1 à 3 boutons de plus » ; s'il n'existe pas sous ce nom, prendre le test de `ObjectBar.tsx` présent et le citer au rapport).
- T — `code tsc : 0`.

**Contraintes** (recopiées) : GC1 TDD ; GC2 angles jamais dans le canevas, le PDF ou la CLI ; GC3 aucune dépendance ; GC4 vocabulaire (« Angles », « Centre de rotation », « Garder la figure de départ », « Retirer le centre ») ; GC6 barre de l'élément : format OG41 gardé (boutons de 36 px, cible de 44 px, #35b), boutons jamais grisés, montrés seulement si utiles ; clavier : Maj+F10, flèches, Entrée ; GC7 aucun test sauté ; GC8 commits ; GC9 preuves bornées ; GC10 boutons existants inchangés ; GC11 bloc P.

**Interdits** : porter la barre de l'élément à 48 px ; dessiner les angles dans le calque d'édition ou le canevas ; toucher `engine.ts`, `select.ts`.

**Critère « terminé »** : tests verts, tsc 0 ; rapport avec `Réutilisation : appelé object-bar.ts (OBJECT_ACTIONS, SHOWN, LOOK, PLAY), InstrumentLayer.tsx (patron), App.tsx:704` ou `Réutilisation : écart — <pourquoi>`.

**Étapes**
- [ ] 0. Bloc P (GC11).
- [ ] 1. Tests rouges :
  - `object-bar.test.ts` : `OH47 ordre : … Symétrique, Cacher, Angles, Centre de rotation, Garder la figure de départ, Supprimer ; « Retirer le centre » dans « … »` ; `OH47 montrés : Angles si angleable ; Centre de rotation avec une sélection ; Garder et Retirer le centre seulement avec un centre posé` ; `OH47 pressés : Angles (anglesShown), Centre de rotation (centering), Garder (keepOriginal)` ; `OH47 jeu : chaque bouton appelle host.selection(son id)`.
  - `AngleLayer.test.tsx` (happy-dom, faux moteur `{ camera: () => ({ zoom: 2, tx: 10, ty: 20 }), onCamera, state, onState, angleMarks }`) : `OH47 calque des angles : un texte « 60° » par marque, à 24 px vers l'intérieur du sommet, en px d'écran (caméra appliquée), classe rb-instrument-bubble, aucun appui (pointer-events none)` — marque `{ id: "a", at: [100, 50], inward: [0, 1], deg: 60 }` → texte en `x = 2 * 100 + 10`, `y = 2 * 50 + 20 + 24` ; `OH47 calque des angles : suit l'état (marques vidées : plus de texte)`.
  - `icons.test.ts` : `OH47 : locate-fixed et copy-check recopiées de Lucide (7981a0798a), nommées dans la notice`.
- [ ] 2. V — attendu : `FAIL`.
- [ ] 3. Implémenter au contrat ci-dessus : `toolbar-host.ts:12` ; `item-state.ts` ; `object-bar.ts` (lignes, doc « OH47 (#2) ») ; `workspace.ts:924-934` (quatre entrées) ; `App.tsx:704` : `if ((a === "mirror" && state().mirroring === true) || (a === "rotation-center" && state().centering === true)) focusStage(props.stages);` ; `App.tsx`, dans le même `<Show when={!annotating()}>` qu'`InstrumentLayer` (`:1006`) : `<AngleLayer engine={() => board().engine} stage={() => board().stage} mount={props.stages} />` ; `AngleLayer.tsx` :
  ```tsx
  /**
   * OH47 (M6, #18, DA-5) : calque des angles aux sommets. SVG dans `.rb-stages`, au-dessus de `#stage`, patron
   * `InstrumentLayer` (boîte de la scène, caméra et état relus à chaque changement) ; aucun appui, rien dans le canevas :
   * ni export, ni PDF, ni CLI. Texte « 60° » de classe `rb-instrument-bubble`, à 24 px à l'intérieur du sommet, sur la
   * bissectrice (`vertexAngles`).
   */
  import { For, createEffect, createSignal, onCleanup, type Accessor, type JSX } from "solid-js";
  import { worldToScreen } from "../engine/camera";
  import type { Engine } from "../engine/engine";

  /** H2-7 : écart du texte au sommet, px d'écran, vers l'intérieur. */
  export const ANGLE_INSET_PX = 24;
  export type AngleEngine = Pick<Engine, "camera" | "onCamera" | "state" | "onState" | "angleMarks">;
  export interface AngleLayerProps {
    readonly engine: Accessor<AngleEngine>;
    readonly stage: Accessor<HTMLElement>;
    readonly mount: HTMLElement;
  }

  export function AngleLayer(props: AngleLayerProps): JSX.Element {
    const [tick, bump] = createSignal(undefined, { equals: false });
    createEffect(() => {
      const e = props.engine();
      const offCam = e.onCamera(() => bump());
      const offState = e.onState(() => bump());
      onCleanup(() => {
        offCam();
        offState();
      });
    });
    const box = () => {
      tick();
      const s = props.stage().getBoundingClientRect();
      const m = props.mount.getBoundingClientRect();
      return { x: s.left - m.left, y: s.top - m.top, w: s.width, h: s.height };
    };
    const marks = () => {
      tick();
      const e = props.engine();
      const cam = e.camera();
      return e.angleMarks().map((m) => {
        const [sx, sy] = worldToScreen(cam, m.at[0], m.at[1]);
        return { x: sx + m.inward[0] * ANGLE_INSET_PX, y: sy + m.inward[1] * ANGLE_INSET_PX, text: `${m.deg}°` };
      });
    };
    return (
      <div class="rb-angles" data-angle-layer style={{ position: "absolute", left: `${box().x}px`, top: `${box().y}px`, width: `${box().w}px`, height: `${box().h}px`, "pointer-events": "none" }}>
        <svg width="100%" height="100%" pointer-events="none">
          <For each={marks()}>
            {(m) => (
              <text class="rb-instrument-bubble" data-angle-mark x={m.x} y={m.y} text-anchor="middle" dominant-baseline="central" pointer-events="none">
                {m.text}
              </text>
            )}
          </For>
        </svg>
      </div>
    );
  }
  ```
  (si `InstrumentLayer` est ajouté à la main à `props.mount` plutôt que rendu sur place, suivre la même voie, `InstrumentLayer.tsx:378-…`, pour que le calque soit dans `.rb-stages` au-dessus de `#stage`.) ; `icons.ts` : `locate-fixed`, `copy-check` recopiées comme en T6 (même commande `gh api`, même repli H2-8) ; `THIRD_PARTY_NOTICES.md` : les deux noms.
- [ ] 4. V puis T — attendu : verts, `code tsc : 0`.
- [ ] 5. Commits (GC8) : object-bar.ts, object-bar.test.ts, item-state.ts, toolbar-host.ts, workspace.ts, App.tsx, icons.ts, icons.test.ts, THIRD_PARTY_NOTICES.md (`feat(oh47): angles, rotation centre and keep-original in the element bar`) ; AngleLayer.tsx, AngleLayer.test.tsx (`feat(oh47): vertex angle layer above the page`).

---

### Tâche T12 — Essai navigateur, captures, table des gestes

**Objectif** : `scripts/essais/geometrie-navigateur.mjs` joue S1 à S5 au doigt (CDP touch) puis au clavier,
`deviceScaleFactor` 2, bureau 1 280 × 800 et iPad 820 × 1 180 (#38) ; branché dans `verifier.sh --e2e` à la suite de
l'essai d'OH46 ; captures 2x avant/après dans `docs/design/captures/geometrie/` (par `--captures`, jamais par `--e2e`) ;
aller-retour fichier, export PDF et CLI (S5) ; table des gestes et touches écrite pour la PR.

**Fichiers** : neufs `scripts/essais/geometrie-navigateur.mjs`, `docs/essais/geometrie.md`,
`docs/design/captures/geometrie/*.png` ; `scripts/verifier.sh:236-237` (après `echo "OH46 écrire les maths : OK"`) ;
`scripts/tests/verifier-e2e.test.sh:111` (après la ligne d'`ecrire-les-maths-navigateur`).

**Interfaces**
- Consomme : sélecteurs posés par T3 (`[data-trace-bubble]`, `.rb-cell-menu[data-size="48"] [data-menu-item="rotation-center"|"remove-center"]`), T6 (`[data-class-tool="polygon"]`, `[data-class-tool="geoboard"]`, `#stage[data-tool="polygon"]`), T8 (`#stage[data-center]`), T9 (`[data-option="polygonSides"] [data-polygon-step="1"|"-1"]`, `[data-polygon-sides]`, `[data-option-value="right"]`, `[data-option="elastic"] [data-option-value="#2f9e44"|"#e03131"]`), T11 (`[data-object-bar] [data-selection-action="angles"|"rotation-center"|"keep-original"]`, `[data-angle-layer] [data-angle-mark]`) ; `#stage` `data-elements`, `data-selection`, `data-bounds`, `data-camera`, `data-tool`, `data-version` ; Aide `[data-group="Maths"]`.
- Produit : essai codes 0 (réussi), 1 (échec), 2 (outil absent), options `--dist`, `--captures`, `--avant` ; sortie finale `geometrie-navigateur : OK` (ou `geometrie-navigateur (avant) : OK`).
- Réutilise : `scripts/essais/instruments-navigateur.mjs:27`, `:53-71` (`IPAD`, `touch`, `drag`) — en-tête, `check`, `lire`, `shot`, doigts CDP recopiés du patron ; gestes partagés importés de `scripts/essais/gestes.mjs` (`newPage`, `tapAt`, `press`, `saved`, `readState`, `waitAttr`, `attr`, `BIN`, `OPT`) et `scripts/essais/commun.mjs` (`serve`, `loadPlaywright`, `Echec`, `item`, `frames`, `dropFile`, `TAB`) plutôt que recopiés (constat `gestes.mjs:1` non aggravé) ; PDF : `scripts/essais/fabriques/pdf.mjs` (`readLibs`, `readPdf`) (réutiliser).

**Test et commande bornée**
- Construction (sans cargo : les modules Wasm du worktree servent tels quels) : `cd <wt> && pnpm --filter @roomboard/web build 2>&1 | tail -3 && pnpm --filter @roomboard/cli build 2>&1 | tail -3`.
- Essai : `cd <wt> && nice -n 19 node scripts/essais/geometrie-navigateur.mjs 2>&1 | tail -60` — attendu : ≥ 50 lignes `ok —`, aucune `échec —`, dernière ligne `geometrie-navigateur : OK`.
- Avant : `cd <wt> && nice -n 19 node scripts/essais/geometrie-navigateur.mjs --avant --dist /home/adminjd/.cache/tmp/oh47-avant/dist --captures docs/design/captures/geometrie 2>&1 | tail -10` — `geometrie-navigateur (avant) : OK`.
- Après : `cd <wt> && nice -n 19 node scripts/essais/geometrie-navigateur.mjs --captures docs/design/captures/geometrie 2>&1 | tail -10` ; `ls docs/design/captures/geometrie | wc -l` ≥ 12.
- Garde : `cd <wt> && bash scripts/tests/verifier-e2e.test.sh 2>&1 | tail -3` — dernière ligne de réussite du script, code 0.
- (La suite complète et `verifier.sh --e2e` sont joués par l'orchestrateur, pas par cette tâche.)

**Preuve visuelle** : d'abord les lectures, écrites par l'essai en lignes `lu — id=valeur` et reprises au rapport :
`lu — sides=6`, `lu — hexagone-cotes=…` (six longueurs égales à 1 près), `lu — bulle=30°`, `lu — bulle-clavier=45°,60°,75°,165°,75°,60°`,
`lu — angles-equilateral=60°,60°,60°`, `lu — angles-rectangle=90°,90°,90°,90°`, `lu — menu-centre-px=48x…`,
`lu — centre=x,y`, `lu — barre-ipad-lignes=1`, `lu — elastique-vert=#2f9e44,8,fermé`, `lu — triangle-oblique=…`,
`lu — pdf-pages=…`, `lu — wasm-principal=…`. Puis décrire au rapport : `polygone-hexagone-bureau.png` (six côtés égaux,
aperçu puis posé), `bulle-angle-ipad.png` (bulle « 30° » au-dessus du doigt), `angles-triangle-bureau.png` (« 60° » aux
trois sommets, à l'intérieur), `centre-garder-ipad.png` (marque à croix, copie tournée, barre sur une ligne),
`geoplan-elastiques-ipad.png` (clous nets en 2x, carré vert et triangle rouge oblique), et les captures « avant »
(`avant-maths-*.png`, `avant-barre-*.png`).

**Contraintes** (recopiées) : GC1 TDD (chaque `check` vu rouge au moins une fois en le faussant localement, puis rétabli ; l'essai est écrit avant d'être vu vert) ; GC2 aucun changement du cœur ; GC3 aucune dépendance (Playwright du cache npx, comme les autres essais) ; GC4 vocabulaire (textes lus de la barre, du panneau et de l'Aide contrôlés contre `vocabulaire-interdit.json`) ; GC5 chaque pose et chaque rotation vérifiées défaites d'un seul Ctrl+Z ; GC6 doigt d'abord, clavier ensuite, cibles mesurées ; GC7 aucun seuil ni délai relevé (attentes par `waitAttr`, jamais un `waitForTimeout` allongé pour faire passer), aucun essai sauté ; GC8 commits (chaque capture nommée dans `git add`) ; GC9 aucune suite complète, ni `verifier.sh`, ni cargo, ni `tauri build` ; captures jamais écrites par `--e2e` ; GC11 bloc P.

**Interdits** : réécrire un essai existant (`instruments-navigateur.mjs`, `barre-objet-navigateur.mjs`, `grille-trace-navigateur.mjs` restent tels quels) ; écrire sur un fichier de Jérôme (fichiers temporaires seulement, `mkdtempSync`) ; une capture dans `verifier.sh`.

**Critère « terminé »** : les quatre commandes vertes, captures présentes, `docs/essais/geometrie.md` écrit ; rapport avec les lignes `lu —`, la description des captures et `Réutilisation : appelé gestes.mjs, commun.mjs, fabriques/pdf.mjs, patron instruments-navigateur.mjs` ou `Réutilisation : écart — <pourquoi>`.

**Contenu de l'essai** (en-tête, `check`, `lire`, `shot`, `touch`, `drag`, `scenario(name, size, run)` recopiés d'`instruments-navigateur.mjs:1-71`, `:190-198`) :
- `--avant` (avec `--dist /home/adminjd/.cache/tmp/oh47-avant/dist`) : aucune vérification des nouveautés ; captures `avant-maths-bureau.png`, `avant-maths-ipad.png` (boîte « Outils de classe », onglet Maths : cinq tuiles), `avant-barre-bureau.png`, `avant-barre-ipad.png` (un rectangle choisi, barre de l'élément) ; sortie `geometrie-navigateur (avant) : OK`.
- **S1** (doigt, bureau puis iPad ; puis clavier) : boîte ▸ Maths ▸ `[data-class-tool="polygon"]` → `data-tool="polygon"` ; tuiles ≥ 48 × 48 ; + trois fois → `[data-polygon-sides]` « 6 » ; glisser au doigt (`drag`, `hold: true`) : pendant le geste, rien d'écrit (`data-elements` inchangé) ; lâcher → `data-elements` + 1 ; `saved` + `readState` : une ligne fermée (`polygon: true`) de 6 sommets, côtés égaux à 1 unité près ; Ctrl+Z → `data-elements` − 1 ; − trois fois, « Triangle rectangle », glisser un cadre → angle de 90° au coin de l'appui (produit scalaire des deux côtés ≈ 0) ; grille aimantée (`gridFine` ou Ctrl+Maj+' selon le patron) : les deux premiers sommets sur des nœuds ; boutons − et + et choix ≥ 48 px ; capture `polygone-hexagone-bureau.png`. Clavier : focus scène, `f` → `data-tool="polygon"`, `+` deux fois, Entrée → un pentagone (5 sommets), centre de sa boîte = centre de la vue (lu de `data-camera`) à un pas près, `data-tool="select"`, `data-selection="1"` ; `ArrowRight` → `data-bounds` décalé de 1 (pas de `nudgeKey`) ; Entrée tenue (`keyboard.down` avec `repeat`) ne pose rien de plus.
- **S2** (doigt ; puis clavier) : pentagone neuf choisi ; glisser la poignée de rotation au doigt avec Maj jusqu'à 30° (`hold: true`) : `[data-trace-bubble]` visible, texte « 30° », son bas au-dessus du doigt de 40 px au moins ; lâcher : bulle cachée, une étape (Ctrl+Z rend 0°, Ctrl+Y 30°) ; capture `bulle-angle-ipad.png`. Clavier : Alt+T trois fois → « 45° », « 60° », « 75° » (bulle au-dessus du cadre) ; Maj+R → « 165° » ; Alt+Maj+R → « 75° » ; Alt+Maj+T → « 60° » ; bulle cachée 1,5 s après la dernière touche (`waitAttr`/attente du `display: none`, sans allonger le délai).
- **S3** (doigt ; puis clavier) : triangle équilatéral posé (Polygone, 3 côtés) et choisi ; `[data-selection-action="angles"]` touché → trois `[data-angle-mark]` « 60° », chacun à l'intérieur du triangle (point dans le triangle d'écran) ; toucher encore → aucun ; rectangle → quatre « 90° » ; ellipse choisie → pas de bouton « Angles » ; clavier : Maj+F10, flèches jusqu'à « Angles », Entrée → marques revenues ; export PDF de l'application avec les angles montrés puis masqués (patron `c12-pdf-navigateur.mjs:80-100`) : `readPdf` donne le même nombre de pages et les mêmes superpositions, octets du flux de superposition identiques (sha256) ; capture `angles-triangle-bureau.png`.
- **S4** (doigt, iPad puis bureau ; puis clavier) : triangle choisi ; appui long au doigt (`touch` avec un point immobile 650 ms, patron `touchHoldDrag` de `gestes.mjs:69` sans glisser) sur une partie vide → `.rb-cell-menu[data-size="48"]` visible, son bouton ≥ 48 × 48, `data-selection="1"` (le triangle reste choisi) ; toucher l'entrée → `#stage[data-center]` = un nœud de la grille ; toucher bref sur la page vide → `data-selection="0"` ; glisser sur la page vide → bande (sélection de ce qu'elle couvre) ; rechoisir le triangle ; `[data-selection-action="keep-original"]` visible et touché (pressé) ; glisser la poignée d'un quart de tour avec Maj (`hold: true`) : l'original reste peint (pixels de l'original inchangés, `pixelsOf`) ; lâcher → `data-elements` + 1, la copie a tourné autour du centre (son centre = rotation de 90° du centre de l'original autour de `data-center`, à 1 près) ; Ctrl+Z → `data-elements` − 1 ; éteindre ; Maj+R → le triangle tourne de 90° autour du centre (pas autour de lui-même), une étape ; Alt+T → 15° autour du centre ; clavier : Maj+F10, « Centre de rotation », Entrée → mode centre (bouton pressé), `ArrowRight` → `data-center` décalé d'une case, Entrée → mode fermé ; au doigt : toucher « Centre de rotation » puis le retoucher → mode fermé, centre gardé ; appui long sur la marque → « Retirer le centre » → `data-center` vide ; centre reposé, page suivante → `data-center` vide ; iPad : barre de l'élément sur une ligne (hauteur de `[data-object-bar]` ≤ 1,5 × hauteur d'un bouton) ; capture `centre-garder-ipad.png`.
- **S5** (doigt, bureau puis iPad ; puis clavier) : boîte ▸ Maths ▸ « Géoplan » → `data-tool="trace"`, `readState` : grille `dots`, `lineWidth` 4, couleur `#182946`, aimant allumé ; une étape (Ctrl+Z retire la planche) ; « Vert » choisi (`[data-option="elastic"] [data-option-value="#2f9e44"]`, pastilles ≥ 48 px) ; toucher quatre clous puis le premier → une ligne fermée verte, épaisseur 8, sans fond, aire affichée (étiquette du Tracé) ; Ctrl+Z la retire ; « Rouge », toucher (0, 0), (3, 0), (0, 2) puis le premier → triangle dont le troisième côté est oblique (3 sommets exactement, pas d'équerre) ; clavier : Ctrl+Maj+O, onglet Maths, « Géoplan », Entrée, flèches, Entrée à chaque clou, Entrée sur le premier → même triangle ; capture `geoplan-elastiques-bureau.png`, `geoplan-elastiques-ipad.png` (clous nets : bords des carrés de 16 px sur des pixels entiers, `fringes` de `nettete.mjs`). Aller-retour : enregistrer (`saved`), rouvrir le fichier (`dropFile`) → `readState` égal (`deepStrictEqual`) ; fixture `crates/roomboard-core/tests/fixtures/socle-v1.roomboard` ouverte puis enregistrée → `readState` égal à celui de la fixture ; `node BIN export <fichier> <tmp>/s5.pdf` code 0, `readPdf` : au moins une page, une superposition ; `node BIN state <fichier> --points` code 0 et liste les lignes fermées (polygone, élastiques).
- Aide (`?`) : `[data-group="Maths"]` dit Polygone, Angles, Centre de rotation, Géoplan, Élastique ; capture `aide-maths-bureau.png`.
- Fin : tailles Wasm lues dans `dist/assets` (comme `instruments-navigateur.mjs:722-729`) : module principal ≤ 1 572 864 − 46 101 o (plancher de marge de l'état) ; mots de `vocabulaire-interdit.json` absents des textes lus ; `geometrie-navigateur : OK`.

**Étapes**
- [ ] 0. Bloc P (GC11) ; construction (commande ci-dessus).
- [ ] 1. Écrire l'essai (S1 à S5, `--avant`), le jouer : rouge tant qu'un sélecteur manque, puis vert ; fausser chaque `check` une fois (valeur attendue changée) pour le voir rouge, puis rétablir.
- [ ] 2. `scripts/verifier.sh`, après `echo "OH46 écrire les maths : OK"` : `node scripts/essais/geometrie-navigateur.mjs` puis `echo "OH47 géométrie : OK"` ; `scripts/tests/verifier-e2e.test.sh`, après la ligne d'`ecrire-les-maths-navigateur` : `# OH47 (géométrie) : ligne à part, à la suite de l'essai d'OH46.` puis `grep -q "scripts/essais/geometrie-navigateur.mjs" scripts/verifier.sh || ko "geometrie-navigateur absent de verifier.sh"` ; jouer la garde.
- [ ] 3. Captures avant puis après (commandes ci-dessus).
- [ ] 4. `docs/essais/geometrie.md` : table « geste au doigt · touche » (les neuf lignes de `MATHS_GESTURES` d'OH47 et la ligne « Polygone · F »), à recopier dans la PR ; liste des captures ; tailles Wasm avant/après (inchangées) ; choix tranchés (F, 20 mm, six couleurs, premier côté GeoGebra, cadre des triangles, 44 px de la barre de l'élément, centre non enregistré, élément logé dans un tableau qui suit son tableau sans tourner) ; limites (appui long au doigt après le stylet : passer par le stylet ou le bouton, #21).
- [ ] 5. Commits (GC8) : essai, `verifier.sh`, `verifier-e2e.test.sh` (`test(oh47): geometry browser trial (S1 to S5, touch then keyboard)`) ; captures, une par une dans `git add` (`docs(oh47): before and after 2x captures`) ; `docs/essais/geometrie.md` (`docs(oh47): gestures and keys table for the geometry tools`).

---

## Hypothèses ajoutées par le plan

- **HP-1** (#4, DA-1) : `writeClosedRing` rend `Change | null` au lieu de `boolean` (le Polygone lit l'id posé pour le faire choisir après Entrée) ; le Tracé compare à `null`.
- **HP-2** (#33) : `ELASTIC_COLORS` recopie les six valeurs d'`OPEN_COLOR` dans `engine/elastic.ts` (le moteur n'importe aucune valeur de `ui/`) ; un test vérifie l'égalité.
- **HP-3** (#30) : « Géoplan » pose l'élastique `DEFAULT_ELASTIC` (Rouge, la première couleur) quand aucun n'est choisi ; sinon il garde la couleur choisie.
- **HP-4** (#25, DA-3) : un élément logé dans la case d'un tableau choisi avec lui suit son tableau (translation du tableau, emport D6 du cœur) et ne tourne pas : il sort des membres tournés (`splitCellGuests`), à l'aperçu comme à l'écrit ; ni double déplacement, ni case quittée.
- **HP-5** (#22) : « Retirer le centre » est une quatrième entrée de la barre de l'élément, dans le menu « … », montrée seulement avec un centre posé (le cadrage la cite sans la compter parmi les trois boutons).
- **HP-6** (carte d'impact) : `apps/web/src/app/workspace.ts:924` (`Record<SelectionAction, …>`, exhaustif) est touché par T11 ; la carte ne le listait pas.
- **HP-7** (#35b) : le menu du centre porte ses boutons à 48 px par style en ligne (`minHeight`, `minWidth`) et pose `data-size="48"` sur sa racine ; aucune règle CSS `.rb-cell-menu[data-size="48"]` (le style en ligne de 44 px l'emporterait sur elle).
- **HP-8** (#16) : la bulle du clavier appartient à l'outil Sélection (`showAngle()`, minuteur de 1,5 s), appelée par le moteur après chaque rotation au clavier ; le HUD reste un seul objet pour le Tracé et la Sélection.
- **HP-9** : `#stage[data-center]` (attribut d'essai, comme `data-bounds`) publie le centre arrondi ; `EngineState` gagne des champs facultatifs (les états de test existants restent valides).
- **HP-10** : les captures « avant » viennent de la construction de `main` 9416d170 faite par `verifier.sh` à 08:20 dans le worktree, copiée par T1 dans `/home/adminjd/.cache/tmp/oh47-avant/dist` (aucune reconstruction, aucun cargo).
- **HP-11** (#2) : l'icône d'« Angles » reprend `protractor`, déjà présente ; les icônes neuves sont `pentagon`, `grip` (T6), `locate-fixed`, `copy-check` (T11), à vérifier au commit Lucide épinglé (H2-8).
