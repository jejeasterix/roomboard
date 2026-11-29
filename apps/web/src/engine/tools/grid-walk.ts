/**
 * Tracé sur grille (OG71, D10, D11, D25, D26, D30, DA-2) : maille du niveau aimanté au pas le plus fin, découpage d'un
 * pas le long des lignes de la grille, fusion des sommets alignés, pas du curseur-nœud, cases, aire et périmètre. Module
 * pur : le nœud visé vient toujours du cœur (`magnetPoint`) ; ce module ne calcule jamais le nœud le plus proche.
 */
import type { GridLevel, GridView } from "../../core/api";
import type { Pt } from "../../core/shapes";

export type { Pt };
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
export const ISO_H = Math.sqrt(3) / 2;

export const near = (u: number, v: number): boolean => Math.abs(u - v) <= EPS * Math.max(1, Math.abs(u), Math.abs(v));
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

/** Niveau de pas le plus fin parmi ceux que `keep` retient et dont le pas est valide (le premier à égalité) ; ne lit pas
 *  `grid.snap` (l'appelant décide). */
export function finestLevel(grid: GridView | null | undefined, keep: (l: GridLevel) => boolean): GridLevel | null {
  if (!grid) return null;
  let best: GridLevel | null = null;
  let bestPitch = Number.POSITIVE_INFINITY;
  for (const l of grid.levels) {
    if (!keep(l)) continue;
    const p = pitchOf(l);
    if (p !== null && p < bestPitch) {
      best = l;
      bestPitch = p;
    }
  }
  return best;
}

/** D10, H-9 : grille aimantée, niveaux aimantés d'un type connu, le pas le plus fin (le premier à égalité) ; sinon null. */
export function latticeOf(grid: GridView | null | undefined): Lattice | null {
  if (!grid || !grid.snap) return null;
  const best = finestLevel(grid, (l) => l.snap);
  return best === null ? null : latticeOfLevel(best);
}

/** Jambes du vecteur `v` le long des directions de la maille, ou null si `v` sort du réseau (H-9). */
function legsOf(v: Pt, l: Lattice): Pt[] | null {
  const [dx, dy] = v;
  if (l.kind === "nodes-ortho") {
    if (!isInt(dx / l.sx) || !isInt(dy / l.stepY)) return null;
  } else if (l.kind === "nodes-iso") {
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
  // Carreaux et rangées : une jambe sur un axe, sinon horizontale puis verticale ; rangées : x libre le long de la ligne,
  // changement de ligne à x constant (`grid.rs:301`, `:306`).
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

/** Double de l'aire signée (lacet). */
export function twiceArea(pts: readonly Pt[]): number {
  let twice = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i]!;
    const q = pts[(i + 1) % pts.length]!;
    twice += p[0] * q[1] - q[0] * p[1];
  }
  return twice;
}

/** D26 : aire (lacet, valeur absolue) en cases, en triangles de côté `s` en isométrique ; null sur rangées, sans
 *  grille, sous 3 sommets ou si la forme se croise (le lacet y soustrait les lobes). */
export function areaOf(pts: readonly Pt[], l: Lattice | null): number | null {
  if (l === null || l.kind === "rows" || pts.length < 3 || selfCrossing(pts)) return null;
  const raw = Math.abs(twiceArea(pts)) / 2;
  return l.kind === "nodes-ortho" ? raw / (l.sx * l.sy) : raw / ((Math.sqrt(3) / 4) * l.s * l.s);
}

/** D26 : périmètre en cases, côté de fermeture compris ; null sur rangées et sans grille. */
export function perimeterOf(pts: readonly Pt[], l: Lattice | null): number | null {
  if (l === null || l.kind === "rows" || pts.length < 2) return null;
  let total = 0;
  for (let i = 0; i < pts.length; i++) total += casesOf(pts[i]!, pts[(i + 1) % pts.length]!, l) ?? 0;
  return total;
}

/** D25 : arrondi au centième, sans zéro final, virgule française ; pluriel à partir de 2 (« 1,5 case », « 2 cases ») ;
 *  OH45 (#4) : « cm » ne prend jamais de « s » (« 3,5 cm », « 20 cm »). */
export function caseLabel(n: number, unit: "case" | "triangle" | "cm"): string {
  const r = Math.round(n * 100) / 100;
  return `${String(r).replace(".", ",")} ${unit}${unit !== "cm" && Math.abs(r) >= 2 ? "s" : ""}`;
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
