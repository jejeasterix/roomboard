/**
 * OH48 (DA-3) : composer plusieurs éléments dans un extrait vide, puis les insérer sur la page en une transaction (une
 * étape d'annulation), l'extrait libéré dans tous les cas. Sorti de `writeClosedRing` (OH47, DA-1) ; le Point
 * (`point.ts:505-536`) suit le même patron et n'est pas touché. Les cinq outils de maths du lot C passent par ici.
 */
import type { Change, Command, CoreDocument, StrokeStyle } from "../../core/api";
import type { Look } from "../../core/look";
import type { Pt } from "../../core/shapes";
import type { ToolContext } from "./tool";

/** Une commande dans l'extrait de composition. */
export type Add = (cmd: Command) => Change;
/** Construit dans l'extrait (`fp` : sa page ; `frag` : l'extrait, pour relire ce qui vient d'y être écrit) ; null : rien. */
export type Compose = (add: Add, fp: string, frag: CoreDocument) => readonly string[] | null;

/** Boîte `[x0, y0, x1, y1]` des sommets. */
export function ringBox(ring: readonly Pt[]): readonly [number, number, number, number] {
  const xs = ring.map((p) => p[0]);
  const ys = ring.map((p) => p[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

/** Change de l'insertion (ids : les éléments posés sur `page`), ou null : pas d'`insert`, constructeur vide ou qui lève,
 *  refus du cœur (rien d'écrit). */
export function composeInsert(ctx: Pick<ToolContext, "doc" | "insert">, page: string, build: Compose): Change | null {
  if (ctx.insert === undefined) return null;
  const frag = ctx.doc.extract(page, []);
  try {
    const fp = frag.pageIds()[0];
    if (fp === undefined) return null;
    const ids = build((cmd) => frag.apply(cmd), fp, frag);
    if (ids === null || ids.length === 0) return null;
    return ctx.insert(frag);
  } catch {
    return null;
  } finally {
    frag.free();
  }
}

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
