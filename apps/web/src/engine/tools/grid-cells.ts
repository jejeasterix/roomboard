/**
 * Cases de la grille (OG73, D7, D9, D14) : la case sous un point (rectangle des carreaux et du pointé, triangle de
 * l'isométrique), les cases traversées par un segment, le pas d'une case au clavier. Module pur : aucune lecture du cœur ;
 * le nœud visé reste celui du cœur ailleurs (`magnetPoint`).
 */
import type { GridView } from "../../core/api";
import { type Dir, ISO_H, type Pt, finestLevel } from "./grid-walk";

export type CellLattice =
  | { readonly kind: "rect"; readonly ox: number; readonly oy: number; readonly sx: number; readonly sy: number }
  | { readonly kind: "tri"; readonly ox: number; readonly oy: number; readonly s: number };

/** Une case : clé stable (`r:i:j` ou `t:u:v:k`) et anneau en coordonnées monde (4 sommets ou 3). */
export interface Cell {
  readonly key: string;
  readonly ring: readonly number[];
}

const CELL_KINDS = ["squares", "dots", "isometric"];

/** Réseau de cases du niveau aimanté le plus fin parmi les types à cases ; null sinon. */
export function cellLatticeOf(grid: GridView | null | undefined): CellLattice | null {
  const l = finestLevel(grid, (v) => v.snap && CELL_KINDS.includes(v.kind));
  if (l === null) return null;
  if (l.kind === "isometric") return { kind: "tri", ox: l.originX, oy: l.originY, s: l.spacingX };
  return { kind: "rect", ox: l.originX, oy: l.originY, sx: l.spacingX, sy: l.spacingY };
}

/** Base du cœur (`grid.rs:256-290`) : b1 = (s·√3/2, s/2), b2 = (0, s). */
const node = (l: Extract<CellLattice, { kind: "tri" }>, u: number, v: number): Pt => [
  l.ox + u * l.s * ISO_H,
  l.oy + (u * l.s) / 2 + v * l.s,
];

/** La case qui contient (x, y). */
export function cellAt(l: CellLattice, x: number, y: number): Cell {
  if (l.kind === "rect") {
    const i = Math.floor((x - l.ox) / l.sx);
    const j = Math.floor((y - l.oy) / l.sy);
    const x0 = l.ox + i * l.sx;
    const y0 = l.oy + j * l.sy;
    const x1 = l.ox + (i + 1) * l.sx;
    const y1 = l.oy + (j + 1) * l.sy;
    return { key: `r:${i}:${j}`, ring: [x0, y0, x1, y0, x1, y1, x0, y1] };
  }
  const a = (x - l.ox) / (l.s * ISO_H);
  const b = (y - l.oy - (a * l.s) / 2) / l.s;
  const u = Math.floor(a);
  const v = Math.floor(b);
  return triCell(l, u, v, a - u + (b - v) < 1 ? 0 : 1);
}

/** Triangle `k` (0 : pointe à droite, 1 : pointe à gauche) de la maille (u, v). */
function triCell(l: Extract<CellLattice, { kind: "tri" }>, u: number, v: number, k: 0 | 1): Cell {
  const p = k === 0 ? [node(l, u, v), node(l, u + 1, v), node(l, u, v + 1)] : [node(l, u + 1, v), node(l, u + 1, v + 1), node(l, u, v + 1)];
  return { key: `t:${u}:${v}:${k}`, ring: p.flat() };
}

/** Cases traversées par le segment a → b : échantillons au tiers du plus petit côté, bouts compris, sans doublon. */
export function cellsAlong(l: CellLattice, a: Pt, b: Pt): Cell[] {
  const side = l.kind === "rect" ? Math.min(l.sx, l.sy) : l.s;
  const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (side / 3)));
  const seen = new Set<string>();
  const out: Cell[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const c = cellAt(l, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t);
    if (!seen.has(c.key)) {
      seen.add(c.key);
      out.push(c);
    }
  }
  return out;
}

/** Centre de la boîte englobante de la case. */
export function cellCenter(c: Cell): Pt {
  const xs = c.ring.filter((_, i) => i % 2 === 0);
  const ys = c.ring.filter((_, i) => i % 2 === 1);
  return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
}

/** Case atteinte en `n` pas dans le sens `dir` : rect, le centre décalé de `sx`/`sy` ; tri, ↑ ↓ de `s` en y, et (T21)
 *  ← → de triangle en triangle par leur côté vertical commun, (u, v, 0) → (u, v, 1) → (u + 1, v, 0) : un décalage d'une
 *  colonne entière sauterait l'autre sens de triangle, inaccessible au clavier. */
export function cellStep(l: CellLattice, c: Cell, dir: Dir, n: number): Cell {
  if (l.kind === "tri" && (dir === "left" || dir === "right")) {
    const m = /^t:(-?\d+):(-?\d+):([01])$/.exec(c.key);
    if (m !== null) {
      let [u, v, k] = [Number(m[1]), Number(m[2]), Number(m[3]) as 0 | 1];
      for (let i = 0; i < n; i++) {
        if (dir === "right") [u, k] = k === 0 ? [u, 1] : [u + 1, 0];
        else [u, k] = k === 1 ? [u, 0] : [u - 1, 1];
      }
      return triCell(l, u, v, k);
    }
  }
  const [cx, cy] = cellCenter(c);
  const dx = l.kind === "rect" ? l.sx : l.s * ISO_H;
  const dy = l.kind === "rect" ? l.sy : l.s;
  const sign = dir === "right" || dir === "down" ? n : -n;
  return dir === "left" || dir === "right" ? cellAt(l, cx + sign * dx, cy) : cellAt(l, cx, cy + sign * dy);
}

/** Même anneau : même nombre de sommets, chaque sommet de `a` à moins de `eps` d'un sommet de `b`, ordre et sens libres. */
export function sameRing(a: readonly number[], b: readonly number[], eps: number): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 2) {
    let found = false;
    for (let j = 0; j < b.length; j += 2) {
      if (Math.abs(a[i]! - b[j]!) <= eps && Math.abs(a[i + 1]! - b[j + 1]!) <= eps) found = true;
    }
    if (!found) return false;
  }
  return true;
}

/** La case dont l'anneau est `ring` (relu, flottants 32 bits possibles), ou null si ce n'est aucune case du réseau. */
export function cellOfRing(l: CellLattice, ring: readonly number[]): Cell | null {
  if (ring.length < 6 || ring.length % 2 !== 0) return null;
  let sx = 0;
  let sy = 0;
  for (let i = 0; i < ring.length; i += 2) {
    sx += ring[i]!;
    sy += ring[i + 1]!;
  }
  const c = cellAt(l, sx / (ring.length / 2), sy / (ring.length / 2));
  const side = l.kind === "rect" ? Math.min(l.sx, l.sy) : l.s;
  return sameRing(c.ring, ring, side * 1e-3) ? c : null;
}
