/**
 * OH48 M10 (#31 à #34, DA-5) : blocs de base dix. Unité : carré de 48 (rectangle, trait 2) ; dizaine : groupe de 10 unités
 * en colonne ; centaine : groupe de 10 dizaines côte à côte (groupes imbriqués). Couleurs de contenu (`OPEN_COLOR` 400,
 * recopiées) : unité jaune, dizaine bleue, centaine orange ; la couleur ne compte pas pour reconnaître un bloc (#33).
 * « Casser » et « Faire une dizaine / centaine » : un plan de commandes pur, joué par le moteur en un `runAll` (une étape).
 * Aucune réserve posée : « Glisser une copie » en tient lieu (#34).
 */
import type { Command, CoreDocument, ElementView } from "../../core/api";
import { translateMatrix, type Pt } from "../../core/shapes";
import { INK, isPlainMatrix, unitsOf, viewsIn, type Add, type BlockKind, type MathsKind } from "./kind";

export const UNIT = 48;
/** #32 : écart des membres d'un bloc cassé (U/4). */
export const BREAK_GAP = UNIT / 4;
export const BLOCK_COLORS: Readonly<Record<BlockKind, string>> = Object.freeze({ unit: "#ffd43b", ten: "#4dabf7", hundred: "#ffa94d" });
const STYLE = { color: INK, width: 2 };
const ORDER: readonly BlockKind[] = ["unit", "ten", "hundred"];
const EPS = 1e-6;

export const blockSize = (k: BlockKind): readonly [number, number] => (k === "unit" ? [UNIT, UNIT] : k === "ten" ? [UNIT, 10 * UNIT] : [10 * UNIT, 10 * UNIT]);
const addUnit = (add: Add, fp: string, x: number, y: number, fill: string): string | null =>
  add({ type: "AddShape", page: fp, shape: "rect", x0: x, y0: y, x1: x + UNIT, y1: y + UNIT, style: STYLE, fill }).ids[0] ?? null;
function addTen(add: Add, fp: string, x: number, y: number, fill: string): string[] | null {
  const ids: string[] = [];
  for (let j = 0; j < 10; j++) {
    const id = addUnit(add, fp, x, y + j * UNIT, fill);
    if (id === null) return null;
    ids.push(id);
  }
  add({ type: "Group", ids });
  return ids;
}

/** OT90 : le volume est un aspect des unités : l'objet garde sa forme, donc sa reconnaissance (#33). */
const raised = (add: Add, ids: string[]): string[] => {
  add({ type: "SetStyle", ids, patch: { relief: "block" } });
  return ids;
};

const build: MathsKind["build"] = (add, fp, at, env) => {
  const k = env.opts.baseTen.block;
  const [w, h] = blockSize(k);
  const x0 = at[0] - w / 2;
  const y0 = at[1] - h / 2;
  if (k === "unit") {
    const id = addUnit(add, fp, x0, y0, BLOCK_COLORS.unit);
    return id === null ? null : raised(add, [id]);
  }
  if (k === "ten") {
    const ten = addTen(add, fp, x0, y0, BLOCK_COLORS.ten);
    return ten === null ? null : raised(add, ten);
  }
  const all: string[] = [];
  for (let i = 0; i < 10; i++) {
    const ten = addTen(add, fp, x0 + i * UNIT, y0, BLOCK_COLORS.hundred);
    if (ten === null) return null;
    all.push(...ten);
  }
  // DA-5 : un id d'un groupe vaut tout son groupe extérieur : les dix dizaines deviennent un niveau de plus.
  add({ type: "Group", ids: all });
  return raised(add, all);
};

const isUnitShape = (v: ElementView): boolean =>
  v.kind === "shape" && v.shape.shape === "rect" && Math.abs(v.shape.w - UNIT) <= 0.5 && Math.abs(v.shape.h - UNIT) <= 0.5 && isPlainMatrix(v.transform);

/** #33 : sorte des éléments `ids` pris ensemble (une unité de sélection), ou null. */
export function blockKind(doc: Pick<CoreDocument, "element">, ids: readonly string[]): BlockKind | null {
  const vs = viewsIn(doc, ids);
  if (vs.length !== ids.length || vs.length === 0 || !vs.every(isUnitShape)) return null;
  if (vs.length === 1 && (vs[0]!.group?.length ?? 0) === 0) return "unit";
  const outer = new Set(vs.map((v) => v.group?.[0]));
  if (outer.size !== 1 || outer.has(undefined)) return null;
  if (vs.length === 10 && vs.every((v) => v.group?.length === 1)) return "ten";
  if (vs.length === 100 && vs.every((v) => v.group?.length === 2)) {
    const inner = new Map<string, number>();
    for (const v of vs) inner.set(v.group![1]!, (inner.get(v.group![1]!) ?? 0) + 1);
    return inner.size === 10 && [...inner.values()].every((n) => n === 10) ? "hundred" : null;
  }
  return null;
}

/** Unités de la sélection : un groupe extérieur (membres choisis) ou un élément libre. */
function selectionUnits(doc: Pick<CoreDocument, "element">, sel: readonly string[]): string[][] {
  const groups = new Map<string, string[]>();
  const out: string[][] = [];
  for (const v of viewsIn(doc, sel)) {
    const g = v.group?.[0];
    if (g === undefined) {
      out.push([v.id]);
      continue;
    }
    let members = groups.get(g);
    if (members === undefined) {
      members = [];
      groups.set(g, members);
      out.push(members);
    }
    members.push(v.id);
  }
  return out;
}

export interface BlocksView { readonly breakable: boolean; readonly make: "ten" | "hundred" | null }
/** #32 : « Casser » (une dizaine ou une centaine seule) ; « Faire une dizaine » (10 unités libres) ou « Faire une
 *  centaine » (10 dizaines), rien d'autre dans la sélection. */
export function blocksView(doc: Pick<CoreDocument, "element">, sel: readonly string[]): BlocksView {
  const us = selectionUnits(doc, sel);
  const kinds = us.map((u) => blockKind(doc, u));
  const breakable = us.length === 1 && (kinds[0] === "ten" || kinds[0] === "hundred");
  const make = us.length === 10 && kinds.every((k) => k === "unit") ? "ten" : us.length === 10 && kinds.every((k) => k === "ten") ? "hundred" : null;
  return { breakable, make };
}

const topLeft = (doc: Pick<CoreDocument, "element">, ids: readonly string[]): Pt => {
  const vs = viewsIn(doc, ids);
  return [Math.min(...vs.map((v) => v.transform[4])), Math.min(...vs.map((v) => v.transform[5]))];
};
const move = (ids: readonly string[], dx: number, dy: number): Command => ({ type: "Transform", ids: [...ids], matrix: translateMatrix(dx, dy) });

/** #32 : « Casser » : `Ungroup` du niveau extérieur, membres écartés d'U/4 (colonne pour une dizaine, rangée pour une
 *  centaine), recoloriés au rang du dessous ; null si la sélection n'est pas une dizaine ou une centaine seule. */
export function breakPlan(doc: Pick<CoreDocument, "element">, sel: readonly string[]): Command[] | null {
  const us = selectionUnits(doc, sel);
  if (us.length !== 1) return null;
  const ids = us[0]!;
  const k = blockKind(doc, ids);
  if (k === "ten") {
    const ordered = [...ids].sort((a, b) => topLeft(doc, [a])[1] - topLeft(doc, [b])[1]);
    return [{ type: "Ungroup", ids: [...ids] }, ...ordered.slice(1).map((id, j) => move([id], 0, (j + 1) * BREAK_GAP)), { type: "SetStyle", ids: [...ids], patch: { fill: BLOCK_COLORS.unit } }];
  }
  if (k === "hundred") {
    const tens = new Map<string, string[]>();
    for (const v of viewsIn(doc, ids)) {
      const g = v.group![1]!;
      tens.set(g, [...(tens.get(g) ?? []), v.id]);
    }
    const ordered = [...tens.values()].sort((a, b) => topLeft(doc, a)[0] - topLeft(doc, b)[0]);
    return [{ type: "Ungroup", ids: [...ids] }, ...ordered.slice(1).map((t, j) => move(t, (j + 1) * BREAK_GAP, 0)), { type: "SetStyle", ids: [...ids], patch: { fill: BLOCK_COLORS.ten } }];
  }
  return null;
}

/** #32 : « Faire une dizaine » : 10 unités en colonne depuis le coin haut gauche de la sélection (ordre de lecture) ;
 *  « Faire une centaine » : 10 dizaines en rangée (de gauche à droite) ; recoloriées, puis `Group`. */
export function groupPlan(doc: Pick<CoreDocument, "element">, sel: readonly string[]): { readonly cmds: readonly Command[]; readonly ids: readonly string[] } | null {
  const v = blocksView(doc, sel);
  if (v.make === null) return null;
  const us = selectionUnits(doc, sel);
  const all = us.flat();
  const [bx, by] = topLeft(doc, all);
  const cmds: Command[] = [];
  if (v.make === "ten") {
    const ordered = us.map((u) => u[0]!).sort((a, b) => topLeft(doc, [a])[1] - topLeft(doc, [b])[1] || topLeft(doc, [a])[0] - topLeft(doc, [b])[0]);
    ordered.forEach((id, j) => {
      const [x, y] = topLeft(doc, [id]);
      if (Math.abs(bx - x) > EPS || Math.abs(by + j * UNIT - y) > EPS) cmds.push(move([id], bx - x, by + j * UNIT - y));
    });
  } else {
    const ordered = [...us].sort((a, b) => topLeft(doc, a)[0] - topLeft(doc, b)[0]);
    ordered.forEach((u, j) => {
      const [x, y] = topLeft(doc, u);
      if (Math.abs(bx + j * UNIT - x) > EPS || Math.abs(by - y) > EPS) cmds.push(move(u, bx + j * UNIT - x, by - y));
    });
  }
  cmds.push({ type: "SetStyle", ids: all, patch: { fill: BLOCK_COLORS[v.make] } }, { type: "Group", ids: all });
  return { cmds, ids: all };
}

const clampBlock = (b: BlockKind): BlockKind => (ORDER.includes(b) ? b : "unit");

export const BASE_TEN: MathsKind = {
  id: "base-ten",
  // #8 : l'outil reste choisi : un bloc de plus à chaque toucher.
  selectAfterTap: false,
  step: (o, d) => ({ ...o, baseTen: { block: ORDER[Math.min(ORDER.length - 1, Math.max(0, ORDER.indexOf(clampBlock(o.baseTen.block)) + d))]! } }),
  normalize: (o) => (clampBlock(o.baseTen.block) === o.baseTen.block ? o : { ...o, baseTen: { block: clampBlock(o.baseTen.block) } }),
  build,
  find: (env) => unitsOf(env.doc, env.page).filter((u) => blockKind(env.doc, u) !== null),
};
