/**
 * Tableaux d'une page PDF extraite (OH67, D2 à D8, D10, D12, D13, D28, DA1, DA4). Bords lus au sous-chemin près : trait
 * d'axe tracé, filet en rectangle plein (côté ≤ 3 pt), côtés d'un rectangle tracé, paire « fond puis contour » de
 * LibreOffice lue comme `pdf-board.ts:257-263`. Segments réunis en composantes ; une composante est une grille nette
 * (frontières fondues à 2 pt, bords couverts à 95 % ou absents sous 5 %, cadre fermé, une seule apparence de trait, 2 à
 * 64 lignes et colonnes, cases de 4 pt au moins) ou elle est douteuse. Fonds alignés sur une plage de cases, texte rangé
 * par case dans l'ordre de `p.lines`, alignement lu sur les marges, garde de fidélité (D28). Tout ou rien par tableau :
 * un tableau douteux ne consomme ni sous-chemin ni tronçon (DA4). Lot A : une zone de plus d'une case (fusion, D7) rend
 * le tableau douteux. Points PDF, repère haut-gauche ; la garde compare en unités de page. Pur : aucun DOM ; joué dans
 * le Worker d'extraction et en processus par la CLI.
 */
import { PAGE_WIDTH, TABLE_MAX_LINES } from "../core/api";
import { applyMatrix } from "../core/shapes";
import { TABLE_PADDING } from "../engine/table-geom";
import { TEXT_LINE_HEIGHT } from "../engine/text-layout";
import type { GridMerge } from "./html-table";
import type { PdfPageObjects, PdfPath, PdfSubpath } from "./pdf-objects";

/** D4 : positions fondues en une frontière à 2 pt près ; trous de 2 pt au plus dans un bord couvert. */
export const TABLE_TOL = 2;
/** D4 : bord couvert à 95 % ou plus, absent sous 5 %, ambigu entre les deux. */
export const EDGE_COVERED = 0.95;
export const EDGE_ABSENT = 0.05;
/** D4 : case élémentaire d'au moins 4 pt de côté. */
export const MIN_CELL = 4;
/** D6 : au-delà, aucun tableau sur la page (borne de temps du Worker). */
export const MAX_TABLE_SEGMENTS = 5000;
/** D28 : écart admis entre le texte du PDF et sa place dans la case = TABLE_FIDELITY × taille du texte, FIDELITY_MIN au
 *  moins (unités de page). Valeur retenue par la mesure S5 (docs/essais/oh67-tableaux-pdf.md). */
export const TABLE_FIDELITY = 0.35;
export const FIDELITY_MIN = 6;
/** `TEXT_TOP` de `pdf-board.ts:41`, recopié : `pdf-board` importe ce module (cycle évité) ; l'égalité est testée. */
export const CELL_TEXT_TOP = 0.76;
/** D3 : un rectangle plein dont un côté fait au plus 3 pt est un filet. */
const THIN = 3;
/** D3 : un trait est d'axe si |dx| ou |dy| ≤ 0,5 pt. */
const AXIS = 0.5;
const BLANK = /^\s*$/;

export interface PdfTableCell {
  readonly row: number;
  readonly col: number;
  /** Tronçons de `p.items` par ligne : lignes dans l'ordre de `p.lines`, tronçons dans l'ordre de leur ligne (D10). */
  readonly lines: readonly (readonly number[])[];
  readonly fill: string | null;
  readonly ha?: "center" | "right";
  readonly va?: "middle" | "bottom";
}
export interface PdfTable {
  /** `order` du premier sous-chemin consommé (D20). */
  readonly order: number;
  /** Frontières en points PDF : colonnes + 1 valeurs, lignes + 1 valeurs. */
  readonly xs: readonly number[];
  readonly ys: readonly number[];
  readonly merges: readonly GridMerge[];
  /** Ancres non vides (texte ou fond), par ligne puis par colonne. */
  readonly cells: readonly PdfTableCell[];
  readonly stroke: string;
  /** Épaisseur du trait, points PDF. */
  readonly width: number;
}
export interface PdfTables {
  readonly tables: readonly PdfTable[];
  /** Indice de chemin → indices des sous-chemins consommés. */
  readonly subpaths: ReadonlyMap<number, ReadonlySet<number>>;
  /** Indices des tronçons de `p.items` consommés. */
  readonly items: ReadonlySet<number>;
}
export const NO_PDF_TABLES: PdfTables = { tables: [], subpaths: new Map(), items: new Set() };
/** Compteurs de travail, lus par les tests de coût (aucun seuil de temps) : paires de segments examinées, lignes de texte
 *  parcourues pour ranger les tronçons. */
export interface PdfTablesProbe {
  pairs: number;
  lineVisits: number;
}

type Box = readonly [x0: number, y0: number, x1: number, y1: number];
type Edge = "covered" | "absent" | "ambiguous";
interface Seg { readonly h: boolean; readonly pos: number; readonly a: number; readonly b: number; readonly unit: number; readonly color: string; readonly width: number }
/** Sous-chemins pris ou laissés ensemble (un trait, un rectangle, la paire de LibreOffice) : leurs bords, leur fond. */
interface Unit { readonly members: readonly (readonly [path: number, sub: number])[]; readonly segs: readonly number[]; readonly fill: string | null; readonly box: Box; readonly order: number }
interface Zone { readonly r0: number; readonly c0: number; readonly r1: number; readonly c1: number }
interface Candidates { readonly segs: readonly Seg[]; readonly units: readonly Unit[]; readonly obstacles: readonly Box[] }

const boxOf = (s: PdfSubpath): Box => [s.box[0], s.box[1], s.box[0] + s.box[2], s.box[1] + s.box[3]];
const lonely = (q: PdfPath | undefined): PdfSubpath | undefined => (q !== undefined && q.subpaths.length === 1 ? q.subpaths[0] : undefined);
/** `sameGeometry` de `pdf-board.ts:84` : même sorte, même nombre de points, boîtes à 0,01 près. */
const sameGeometry = (a: PdfSubpath, b: PdfSubpath): boolean => a.kind === b.kind && a.points.length === b.points.length && a.box.every((v, k) => Math.abs(v - b.box[k]!) < 0.01);
const segBox = (s: Seg): Box => (s.h ? [s.a, s.pos, s.b, s.pos] : [s.pos, s.a, s.pos, s.b]);
const at = (lines: readonly number[], v: number): number => lines.findIndex((x) => Math.abs(x - v) <= TABLE_TOL);
/** Rang i de la bande [lines[i], lines[i + 1]) qui contient v. */
const slot = (lines: readonly number[], v: number): number => {
  let i = 0;
  while (i < lines.length - 2 && v >= lines[i + 1]!) i++;
  return i;
};
const median = (v: readonly number[]): number => {
  const s = [...v].sort((a, b) => a - b);
  return s.length === 0 ? 0 : s[(s.length - 1) >> 1]!;
};

/** D12 : place d'un texte sur un axe d'après ses deux marges (début, fin), la longueur de la case et la marge de début
 *  médiane du tableau : centré, à la fin, ou au début (null). */
export function alignOn(start: number, end: number, length: number, med: number): "center" | "end" | null {
  if (Math.abs(start - end) < 2 && Math.abs(start - end) < 0.1 * length) return "center";
  return end < start && end < 1.5 * med ? "end" : null;
}

/** D3, D6, D13 : bords candidats, unités consommables, et boîtes qui rendent douteux un tableau qu'elles touchent. */
function collect(p: PdfPageObjects): Candidates {
  const segs: Seg[] = [];
  const units: Unit[] = [];
  const obstacles: Box[] = [];
  const full = (b: Box): boolean => b[2] - b[0] >= 0.98 * p.w && b[3] - b[1] >= 0.98 * p.h;
  const add = (members: Unit["members"], fill: string | null, box: Box, order: number, edges: readonly Omit<Seg, "unit">[]): void => {
    const u = units.length;
    units.push({ members, segs: edges.map((_, k) => segs.length + k), fill, box, order });
    for (const e of edges) segs.push({ ...e, unit: u });
  };
  const sides = (b: Box, color: string, width: number): Omit<Seg, "unit">[] => [
    { h: true, pos: b[1], a: b[0], b: b[2], color, width },
    { h: true, pos: b[3], a: b[0], b: b[2], color, width },
    { h: false, pos: b[0], a: b[1], b: b[3], color, width },
    { h: false, pos: b[2], a: b[1], b: b[3], color, width },
  ];
  const axis = (b: Box, color: string, width: number): Omit<Seg, "unit"> =>
    b[3] - b[1] <= b[2] - b[0] ? { h: true, pos: (b[1] + b[3]) / 2, a: b[0], b: b[2], color, width } : { h: false, pos: (b[0] + b[2]) / 2, a: b[1], b: b[3], color, width };
  for (let i = 0; i < p.paths.length; i++) {
    const q = p.paths[i]!;
    const next = p.paths[i + 1];
    const a = lonely(q);
    const b = lonely(next);
    // D13 : remplissage puis contour du même rectangle (LibreOffice, pdf-board.ts:257-263) : une unité, fond et bords.
    if (a?.kind === "rect" && b !== undefined && next !== undefined && q.fill !== null && q.stroke === null && next.fill === null && next.stroke !== null && sameGeometry(a, b)) {
      const box = boxOf(a);
      if (!full(box)) add([[i, 0], [i + 1, 0]], q.fill, box, q.order, sides(box, next.stroke, next.width));
      i++;
      continue;
    }
    q.subpaths.forEach((sub, k) => {
      const box = boxOf(sub);
      const dx = box[2] - box[0];
      const dy = box[3] - box[1];
      if (sub.kind === "line") {
        if (q.stroke === null || (dx <= AXIS && dy <= AXIS)) return; // non dessiné (pdf-board.ts:106), ou point
        if (dx <= AXIS || dy <= AXIS) add([[i, k]], null, box, q.order, [axis(box, q.stroke, q.width)]);
        else obstacles.push(box); // trait oblique (D6)
      } else if (sub.kind === "rect") {
        if (full(box)) return; // fond de page (pdf-board.ts:91)
        if (q.stroke !== null) add([[i, k]], q.fill, box, q.order, sides(box, q.stroke, q.width));
        else if (q.fill !== null && Math.min(dx, dy) <= THIN) add([[i, k]], null, box, q.order, [axis(box, q.fill, Math.min(dx, dy))]);
        else if (q.fill !== null) add([[i, k]], q.fill, box, q.order, []);
      } else if (q.fill !== null || q.stroke !== null) obstacles.push(box); // courbe, ellipse, polygone, polyligne (D3, D6)
    });
  }
  for (const im of p.images) {
    const pts = ([[0, 0], [im.pxw, 0], [0, im.pxh], [im.pxw, im.pxh]] as const).map(([x, y]) => applyMatrix(im.matrix, x, y));
    obstacles.push([Math.min(...pts.map((v) => v[0])), Math.min(...pts.map((v) => v[1])), Math.max(...pts.map((v) => v[0])), Math.max(...pts.map((v) => v[1]))]);
  }
  return { segs, units, obstacles };
}

/** Ensembles disjoints ; `join` garde le plus petit indice pour racine. */
function unionFind(n: number): { root(i: number): number; join(a: number, b: number): void } {
  const parent = Array.from({ length: n }, (_, i) => i);
  const root = (i: number): number => {
    let r = i;
    while (parent[r] !== r) r = parent[r]!;
    for (let k = i; parent[k] !== r; ) {
      const up = parent[k]!;
      parent[k] = r;
      k = up;
    }
    return r;
  };
  return {
    root,
    join: (a, b) => {
      const x = root(a);
      const y = root(b);
      if (x !== y) parent[Math.max(x, y)] = Math.min(x, y);
    },
  };
}

/** Segments qui se touchent (2 pt près) : même axe et chevauchement, ou croisement d'un horizontal et d'un vertical. */
function components(segs: readonly Seg[], probe: PdfTablesProbe): number[][] {
  const uf = unionFind(segs.length);
  const touch = (s: Seg, t: Seg): boolean => {
    if (s.h === t.h) return Math.abs(s.pos - t.pos) <= TABLE_TOL && s.a <= t.b + TABLE_TOL && t.a <= s.b + TABLE_TOL;
    const [h, v] = s.h ? [s, t] : [t, s];
    return v.pos >= h.a - TABLE_TOL && v.pos <= h.b + TABLE_TOL && h.pos >= v.a - TABLE_TOL && h.pos <= v.b + TABLE_TOL;
  };
  for (let i = 0; i < segs.length; i++)
    for (let j = i + 1; j < segs.length; j++) {
      probe.pairs++;
      if (touch(segs[i]!, segs[j]!)) uf.join(i, j);
    }
  const groups = new Map<number, number[]>();
  for (let i = 0; i < segs.length; i++) {
    const r = uf.root(i);
    const g = groups.get(r);
    if (g === undefined) groups.set(r, [i]);
    else g.push(i);
  }
  return [...groups.values()];
}

/** D4 : positions fondues en frontières (écart ≤ 2 pt entre voisines), moyenne de chaque groupe. */
function cluster(values: readonly number[]): number[] {
  const v = [...values].sort((a, b) => a - b);
  const out: number[] = [];
  let start = 0;
  for (let i = 1; i <= v.length; i++) {
    if (i < v.length && v[i]! - v[i - 1]! <= TABLE_TOL) continue;
    const g = v.slice(start, i);
    out.push(g.reduce((a, b) => a + b, 0) / g.length);
    start = i;
  }
  return out;
}

/** D4 : bord élémentaire [a, b] à la frontière `pos` : couvert (≥ 95 %, trous ≤ 2 pt), absent (< 5 %), ambigu sinon. */
function edgeOf(segs: readonly Seg[], pos: number, a: number, b: number): Edge {
  const parts = segs
    .filter((s) => Math.abs(s.pos - pos) <= TABLE_TOL && s.b > a && s.a < b)
    .map((s) => [Math.max(a, s.a), Math.min(b, s.b)] as const)
    .sort((p, q) => p[0] - q[0]);
  let cur = a;
  let covered = 0;
  let gap = 0;
  for (const [x0, x1] of parts) {
    if (x0 > cur) gap = Math.max(gap, x0 - cur);
    if (x1 > cur) {
      covered += x1 - Math.max(cur, x0);
      cur = x1;
    }
  }
  gap = Math.max(gap, b - cur);
  const share = covered / (b - a);
  return share >= EDGE_COVERED && gap <= TABLE_TOL ? "covered" : share < EDGE_ABSENT ? "absent" : "ambiguous";
}

/** D7 : cases voisines sans bord commun réunies ; zone non rectangulaire, ou bord présent dedans : null (douteux). */
function zonesOf(nr: number, nc: number, hEdge: readonly (readonly Edge[])[], vEdge: readonly (readonly Edge[])[]): { readonly anchor: readonly number[]; readonly zones: ReadonlyMap<number, Zone>; readonly merges: readonly GridMerge[] } | null {
  const uf = unionFind(nr * nc);
  for (let r = 0; r < nr; r++)
    for (let c = 0; c < nc; c++) {
      if (c + 1 < nc && vEdge[c + 1]![r] === "absent") uf.join(r * nc + c, r * nc + c + 1);
      if (r + 1 < nr && hEdge[r + 1]![c] === "absent") uf.join(r * nc + c, (r + 1) * nc + c);
    }
  const spans = new Map<number, { r0: number; c0: number; r1: number; c1: number; n: number }>();
  for (let i = 0; i < nr * nc; i++) {
    const r = Math.floor(i / nc);
    const c = i % nc;
    const k = uf.root(i);
    const s = spans.get(k);
    if (s === undefined) spans.set(k, { r0: r, c0: c, r1: r, c1: c, n: 1 });
    else {
      s.r0 = Math.min(s.r0, r);
      s.c0 = Math.min(s.c0, c);
      s.r1 = Math.max(s.r1, r);
      s.c1 = Math.max(s.c1, c);
      s.n++;
    }
  }
  const anchor = new Array<number>(nr * nc).fill(0);
  const zones = new Map<number, Zone>();
  const merges: GridMerge[] = [];
  for (const { r0, c0, r1, c1, n } of spans.values()) {
    if (n !== (r1 - r0 + 1) * (c1 - c0 + 1)) return null;
    for (let r = r0; r <= r1; r++)
      for (let c = c0; c <= c1; c++) {
        anchor[r * nc + c] = r0 * nc + c0;
        if (c < c1 && vEdge[c + 1]![r] !== "absent") return null;
        if (r < r1 && hEdge[r + 1]![c] !== "absent") return null;
      }
    zones.set(r0 * nc + c0, { r0, c0, r1, c1 });
    if (n > 1) merges.push({ row: r0, col: c0, rows: r1 - r0 + 1, cols: c1 - c0 + 1 });
  }
  merges.sort((a, b) => a.row - b.row || a.col - b.col);
  return { anchor, zones, merges };
}

/** D28 : la première ligne de la case, posée par RoomBoard (marge TABLE_PADDING, ligne de base à haut de cadre +
 *  CELL_TEXT_TOP × taille, `ha` et `va` appliqués comme `cellTextFrame`), reste à TABLE_FIDELITY × taille près
 *  (FIDELITY_MIN au moins) de sa place dans le PDF, en unités de page (échelle `s`). */
function faithful(p: PdfPageObjects, lines: readonly (readonly number[])[], rect: Box, ha: "center" | "right" | undefined, va: "middle" | "bottom" | undefined, s: number): boolean {
  const first = lines[0]!.filter((k) => !BLANK.test(p.items[k]!.str)).map((k) => p.items[k]!);
  const size = Math.max(...first.map((t) => t.size)) * s;
  const x = Math.min(...first.map((t) => t.x)) * s;
  const w = Math.max(...first.map((t) => t.x + t.w)) * s - x;
  const [left, top, right, bottom] = rect.map((v) => v * s) as [number, number, number, number];
  const pad = TABLE_PADDING;
  const wantX = ha === "right" ? right - pad - w : ha === "center" ? left + pad + (right - left - 2 * pad - w) / 2 : left + pad;
  const free = Math.max(0, bottom - top - 2 * pad - lines.length * size * TEXT_LINE_HEIGHT);
  const wantBase = top + pad + (va === "middle" ? free / 2 : va === "bottom" ? free : 0) + CELL_TEXT_TOP * size;
  const tol = Math.max(FIDELITY_MIN, TABLE_FIDELITY * size);
  return Math.abs(x - wantX) <= tol && Math.abs(first[0]!.baseline * s - wantBase) <= tol;
}

interface Found { readonly table: PdfTable; readonly units: readonly number[]; readonly items: readonly number[] }

/** Une composante → tableau net, ou null (douteux : rien consommé). */
function tableOf(p: PdfPageObjects, cand: Candidates, comp: readonly number[], probe: PdfTablesProbe): Found | null {
  const segs = comp.map((i) => cand.segs[i]!);
  const xs = cluster(segs.filter((s) => !s.h).map((s) => s.pos));
  const ys = cluster(segs.filter((s) => s.h).map((s) => s.pos));
  const nc = xs.length - 1;
  const nr = ys.length - 1;
  // D5 : 2 à 64 colonnes et lignes ; D4 : cases de 4 pt au moins.
  if (nc < 2 || nr < 2 || nc > TABLE_MAX_LINES || nr > TABLE_MAX_LINES) return null;
  if (xs.some((x, k) => k > 0 && x - xs[k - 1]! < MIN_CELL) || ys.some((y, k) => k > 0 && y - ys[k - 1]! < MIN_CELL)) return null;
  const X0 = xs[0]!;
  const X1 = xs[nc]!;
  const Y0 = ys[0]!;
  const Y1 = ys[nr]!;
  // D5 : une seule apparence de trait (couleur, épaisseur à 0,5 pt près) ; aucun segment ne sort du cadre.
  const first = segs[0]!;
  if (segs.some((s) => s.color !== first.color || Math.abs(s.width - first.width) > 0.5)) return null;
  if (segs.some((s) => (s.h ? s.a < X0 - TABLE_TOL || s.b > X1 + TABLE_TOL : s.a < Y0 - TABLE_TOL || s.b > Y1 + TABLE_TOL))) return null;
  const hs = segs.filter((s) => s.h);
  const vs = segs.filter((s) => !s.h);
  const hEdge = ys.map((y) => Array.from({ length: nc }, (_, c) => edgeOf(hs, y, xs[c]!, xs[c + 1]!)));
  const vEdge = xs.map((x) => Array.from({ length: nr }, (_, r) => edgeOf(vs, x, ys[r]!, ys[r + 1]!)));
  // D5 : aucun bord ambigu ; cadre extérieur entièrement couvert.
  if ([...hEdge.flat(), ...vEdge.flat()].includes("ambiguous")) return null;
  if ([...hEdge[0]!, ...hEdge[nr]!, ...vEdge[0]!, ...vEdge[nc]!].some((e) => e !== "covered")) return null;
  const z = zonesOf(nr, nc, hEdge, vEdge);
  if (z === null) return null;
  if (z.merges.length > 0) return null; // lot A (D7) : une zone de plus d'une case rend le tableau douteux
  const zoneAt = (r: number, c: number): Zone => z.zones.get(z.anchor[r * nc + c]!)!;
  const inside = (b: Box): boolean => b[2] > X0 + TABLE_TOL && b[0] < X1 - TABLE_TOL && b[3] > Y0 + TABLE_TOL && b[1] < Y1 - TABLE_TOL;
  // D6 : image, courbe, polygone, trait oblique ou segment d'une autre composante dans la boîte du tableau.
  if (cand.obstacles.some(inside)) return null;
  const mine = new Set(comp);
  if (cand.segs.some((s, i) => !mine.has(i) && inside(segBox(s)))) return null;
  const own = new Set(segs.map((s) => s.unit));
  const used = new Set(own);
  // D13 : fond aligné sur une case, une zone ou un rectangle de cases ; fond plus grand que le tableau : laissé.
  const fill = new Map<number, string>();
  const fills = cand.units
    .map((u, k) => ({ u, k }))
    .filter((x) => x.u.fill !== null && (own.has(x.k) || inside(x.u.box)))
    .sort((a, b) => a.u.order - b.u.order);
  for (const { u, k } of fills) {
    const [bx0, by0, bx1, by1] = u.box;
    const c0 = at(xs, bx0);
    const c1 = at(xs, bx1);
    const r0 = at(ys, by0);
    const r1 = at(ys, by1);
    if (c0 < 0 || r0 < 0 || c1 <= c0 || r1 <= r0) {
      const around = bx0 <= X0 + TABLE_TOL && by0 <= Y0 + TABLE_TOL && bx1 >= X1 - TABLE_TOL && by1 >= Y1 - TABLE_TOL;
      if (around && !own.has(k)) continue;
      return null;
    }
    for (let r = r0; r < r1; r++)
      for (let c = c0; c < c1; c++) {
        const zr = zoneAt(r, c);
        if (zr.r0 < r0 || zr.c0 < c0 || zr.r1 >= r1 || zr.c1 >= c1) return null; // la plage coupe une zone
        fill.set(zr.r0 * nc + zr.c0, u.fill!);
      }
    used.add(k);
  }
  // D10 : tronçon visible au centre dans la boîte → l'ancre de sa zone ; D6 : à cheval, tourné, ou entré sans son centre.
  const byCell = new Map<number, number[]>();
  const taken: number[] = [];
  for (let k = 0; k < p.items.length; k++) {
    const t = p.items[k]!;
    if (t.invisible) continue;
    const blank = BLANK.test(t.str);
    const cx = t.x + t.w / 2;
    const cy = t.y + t.h / 2;
    if (cx <= X0 || cx >= X1 || cy <= Y0 || cy >= Y1) {
      if (!blank && t.x < X1 - TABLE_TOL && t.x + t.w > X0 + TABLE_TOL && t.baseline > Y0 + TABLE_TOL && t.y < Y1 - TABLE_TOL) return null;
      continue;
    }
    if (t.angle !== 0) return null;
    const zr = zoneAt(slot(ys, cy), slot(xs, cx));
    if (!blank && (t.x < xs[zr.c0]! - TABLE_TOL || t.x + t.w > xs[zr.c1 + 1]! + TABLE_TOL || t.baseline < ys[zr.r0]! || t.baseline > ys[zr.r1 + 1]! + TABLE_TOL)) return null;
    const key = zr.r0 * nc + zr.c0;
    const list = byCell.get(key);
    if (list === undefined) byCell.set(key, [k]);
    else list.push(k);
    taken.push(k);
  }
  const visible = (k: number): boolean => !BLANK.test(p.items[k]!.str);
  /** pdf.js comble l'écart entre deux textes d'une ligne par un tronçon blanc : en tête ou en fin de ligne de case, il est
   *  consommé mais retiré du texte. */
  const trim = (l: readonly number[]): number[] => {
    let a = 0;
    let b = l.length;
    while (a < b && !visible(l[a]!)) a++;
    while (b > a && !visible(l[b - 1]!)) b--;
    return l.slice(a, b);
  };
  const rectOf = (key: number): Box => {
    const zr = z.zones.get(key)!;
    return [xs[zr.c0]!, ys[zr.r0]!, xs[zr.c1 + 1]!, ys[zr.r1 + 1]!];
  };
  const keys = [...new Set([...byCell.keys(), ...fill.keys()])].sort((a, b) => a - b);
  const linesOf = new Map(
    keys.map((key) => {
      const its = new Set(byCell.get(key) ?? []);
      probe.lineVisits += p.lines.length;
      return [key, p.lines.map((l) => trim(l.items.filter((k) => its.has(k)))).filter((l) => l.length > 0)] as const;
    }),
  );
  const boxes = new Map<number, Box>();
  for (const [key, ls] of linesOf) {
    const ts = ls.flat().filter(visible).map((k) => p.items[k]!);
    if (ts.length > 0) boxes.set(key, [Math.min(...ts.map((t) => t.x)), Math.min(...ts.map((t) => t.y)), Math.max(...ts.map((t) => t.x + t.w)), Math.max(...ts.map((t) => t.y + t.h))]);
  }
  const medLeft = median([...boxes].map(([key, b]) => b[0] - rectOf(key)[0]));
  const medTop = median([...boxes].map(([key, b]) => b[1] - rectOf(key)[1]));
  const s = PAGE_WIDTH / p.w;
  const cells: PdfTableCell[] = [];
  for (const key of keys) {
    const ls = linesOf.get(key)!;
    if (ls.length === 0 && !fill.has(key)) continue; // blancs seuls : consommés, aucune case
    const tb = boxes.get(key);
    let ha: "center" | "right" | undefined;
    let va: "middle" | "bottom" | undefined;
    if (tb !== undefined) {
      const rect = rectOf(key);
      const h = alignOn(tb[0] - rect[0], rect[2] - tb[2], rect[2] - rect[0], medLeft);
      const v = alignOn(tb[1] - rect[1], rect[3] - tb[3], rect[3] - rect[1], medTop);
      ha = h === "center" ? "center" : h === "end" ? "right" : undefined;
      va = v === "center" ? "middle" : v === "end" ? "bottom" : undefined;
      if (!faithful(p, ls.filter((l) => l.some(visible)), rect, ha, va, s)) return null;
    }
    cells.push({ row: Math.floor(key / nc), col: key % nc, lines: ls, fill: fill.get(key) ?? null, ...(ha !== undefined ? { ha } : {}), ...(va !== undefined ? { va } : {}) });
  }
  const order = Math.min(...[...used].map((k) => cand.units[k]!.order));
  return { table: { order, xs, ys, merges: z.merges, cells, stroke: first.color, width: first.width }, units: [...used], items: taken };
}

/** Tableaux nets de la page et ce qu'ils consomment (DA1) ; aucun : `NO_PDF_TABLES`. */
export function findPdfTables(p: PdfPageObjects, probe: PdfTablesProbe = { pairs: 0, lineVisits: 0 }): PdfTables {
  const cand = collect(p);
  if (cand.segs.length === 0 || cand.segs.length > MAX_TABLE_SEGMENTS) return NO_PDF_TABLES;
  const tables: PdfTable[] = [];
  const subpaths = new Map<number, Set<number>>();
  const items = new Set<number>();
  for (const comp of components(cand.segs, probe)) {
    const f = tableOf(p, cand, comp, probe);
    if (f === null) continue;
    tables.push(f.table);
    for (const k of f.units)
      for (const [i, j] of cand.units[k]!.members) {
        let set = subpaths.get(i);
        if (set === undefined) subpaths.set(i, (set = new Set()));
        set.add(j);
      }
    for (const k of f.items) items.add(k);
  }
  if (tables.length === 0) return NO_PDF_TABLES;
  tables.sort((a, b) => a.order - b.order);
  return { tables, subpaths, items };
}
