/**
 * Ensembles de cases (OG73, D3, D8 à D12, DA-7) : lire les `fill` `cells` d'une page, puis rendre les commandes d'un geste,
 * une par ensemble touché (`Fill cells` ou `Delete`), jouées ensemble par `runAll` (une seule étape, D10).
 *
 * Une case appartient à un ensemble si l'un de ses anneaux est `sameRing` à l'anneau de la case, jamais par la clé de la
 * case de la grille du moment (`Cell.key`) : la grille peut avoir changé, et une symétrique inverse l'ordre des sommets.
 */
import { type Command, type CoreDocument, MAX_CELLS } from "../core/api";
import { opacityOf } from "../core/look";
import { applyMatrix } from "../core/shapes";
import { type Cell, sameRing } from "./tools/grid-cells";

/** Un ensemble de cases : couleur telle qu'écrite, un anneau monde (x, y alternés) par case. */
export interface CellSet {
  readonly id: string;
  readonly color: string;
  readonly rings: readonly (readonly number[])[];
}

export type CellDoc = Pick<CoreDocument, "elementIdsOfKind" | "element" | "fillRings">;

export interface CellPlan {
  readonly commands: readonly Command[];
  readonly tooMany: boolean;
}

export const TOO_MANY_CELLS_MESSAGE = "Trop de cases de cette couleur sur cette page";

/** Anneaux monde d'un `fill` : `[n, x0, y0, …]` locaux par anneau (`fillRings`), placés par `m` ; null si mal formé. */
function worldRings(raw: Float32Array, m: Parameters<typeof applyMatrix>[0]): number[][] | null {
  const out: number[][] = [];
  let k = 0;
  while (k < raw.length) {
    const n = raw[k] ?? Number.NaN;
    k += 1;
    if (!Number.isInteger(n) || n < 3 || k + 2 * n > raw.length) return null;
    const ring: number[] = [];
    for (let v = 0; v < n; v++) {
      const [x, y] = applyMatrix(m, raw[k + 2 * v] ?? Number.NaN, raw[k + 2 * v + 1] ?? Number.NaN);
      ring.push(x, y);
    }
    out.push(ring);
    k += 2 * n;
  }
  return out;
}

/** Ensembles de cases de `page`, ordre de pile (bas d'abord), sans lire de vue de toute la page (OE23). Un ensemble dont
 *  les anneaux sont illisibles est laissé de côté : le réécrire en perdrait des cases. OG73 (T21) : un ensemble caché
 *  (« Cacher », opacité 0) aussi : il n'est ni cible ni `holder`, le Pot ne le vide ni ne le réécrit (la réponse cachée
 *  d'une symétrique reste entière) ; une case peinte au même endroit va dans un ensemble visible. */
export function readCellSets(doc: CellDoc, page: string): CellSet[] {
  const out: CellSet[] = [];
  for (const id of doc.elementIdsOfKind(page, "fill")) {
    const e = doc.element(id);
    if (e?.kind !== "fill" || e.fill.cells !== true || opacityOf(e.look) === 0) continue;
    const raw = doc.fillRings(id);
    const rings = raw ? worldRings(raw, e.transform) : null;
    if (rings) out.push({ id, color: e.fill.color, rings });
  }
  return out;
}

/** Tolérance de `sameRing` : 1e-3 fois le plus petit côté de la case (D11). */
function epsOf(ring: readonly number[]): number {
  let side = Number.POSITIVE_INFINITY;
  for (let i = 0; i < ring.length; i += 2) {
    const j = (i + 2) % ring.length;
    side = Math.min(side, Math.hypot(ring[j]! - ring[i]!, ring[j + 1]! - ring[i + 1]!));
  }
  return side * 1e-3;
}

interface Work {
  readonly id: string;
  readonly color: string;
  rings: (readonly number[])[];
  changed: boolean;
}

/**
 * Commandes d'un geste du Pot sur des cases (D8 toucher, D9 glisser, D11 ensemble visé, D12 plafond). `holder` : premier
 * ensemble (ordre de pile) qui contient la case ; cible : premier ensemble de la couleur courante (minuscules), sinon un
 * ensemble neuf. Cases en double : la première seule compte. Sortie : ensembles existants modifiés dans l'ordre de pile,
 * puis le neuf ; un ensemble de plus de `MAX_CELLS` anneaux : aucune commande, `tooMany`.
 */
export function planCells(sets: readonly CellSet[], page: string, cells: readonly Cell[], color: string | null, how: "tap" | "paint"): CellPlan {
  const work: Work[] = sets.map((s) => ({ id: s.id, color: s.color, rings: [...s.rings], changed: false }));
  const want = color?.toLowerCase() ?? null;
  let fresh: (readonly number[])[] | null = null;
  const seen = new Set<string>();
  for (const cell of cells) {
    if (seen.has(cell.key)) continue;
    seen.add(cell.key);
    const eps = epsOf(cell.ring);
    const holder = work.find((w) => w.rings.some((r) => sameRing(r, cell.ring, eps)));
    const same = holder !== undefined && want !== null && holder.color.toLowerCase() === want;
    if (same && how === "paint") continue;
    if (holder) {
      holder.rings = holder.rings.filter((r) => !sameRing(r, cell.ring, eps));
      holder.changed = true;
    }
    if (want === null || same) continue;
    const target = work.find((w) => w.color.toLowerCase() === want);
    if (target) {
      target.rings.push(cell.ring);
      target.changed = true;
    } else (fresh ??= []).push(cell.ring);
  }
  const out: { readonly id: string | null; readonly color: string; readonly rings: readonly (readonly number[])[] }[] = work.filter((w) => w.changed);
  if (fresh !== null && color !== null) out.push({ id: null, color, rings: fresh });
  if (out.some((w) => w.rings.length > MAX_CELLS)) return { commands: [], tooMany: true };
  const commands = out.map((w): Command =>
    w.id !== null && w.rings.length === 0
      ? { type: "Delete", ids: [w.id] }
      : { type: "Fill", page, target: { kind: "cells", id: w.id, rings: w.rings }, color: w.color },
  );
  return { commands, tooMany: false };
}
