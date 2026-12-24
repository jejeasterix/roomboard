/**
 * Tableaux d'une page PDF extraite (OH67, D2 à D8, D10, D12, D13, D28, DA1, DA4). Bords lus au sous-chemin près : trait
 * d'axe tracé, filet en rectangle plein (côté ≤ 3 pt), côtés d'un rectangle tracé, paire « fond puis contour » de
 * LibreOffice lue comme `pdf-board.ts:257-263`. Segments réunis en composantes ; une composante est une grille nette
 * (frontières fondues à 2 pt, bords couverts à 95 % ou absents sous 5 %, cadre fermé, une seule apparence de trait, 2 à
 * 64 lignes et colonnes, cases de 4 pt au moins) ou elle est douteuse. Fonds alignés sur une plage de cases, texte rangé
 * par case dans l'ordre de `p.lines`, alignement lu sur les marges, garde de fidélité (D28). Tout ou rien par tableau :
 * un tableau douteux ne consomme ni sous-chemin ni tronçon (DA4). D7 : une zone rectangulaire de plusieurs cases devient
 * une fusion, son texte à l'ancre ; une zone non rectangulaire, coupée par un bord, ou un fond qui n'en couvre qu'une
 * partie, rend le tableau douteux. Points PDF, repère haut-gauche ; la garde compare en unités de page. Pur : aucun DOM ; joué dans
 * le Worker d'extraction et en processus par la CLI.
 */
import { PAGE_WIDTH, TABLE_MAX_LINES, type CellInset } from "../core/api";
import { applyMatrix } from "../core/shapes";
import { insetBottom, TABLE_PADDING } from "../engine/table-geom";
import { TEXT_LINE_HEIGHT } from "../engine/text-layout";
import type { GridMerge } from "./html-table";
import type { PdfPageObjects, PdfPath, PdfSubpath, PdfTextItem } from "./pdf-objects";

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
 *  moins (unités de page). Repli par pas, le plancher descendant avec le seuil : (0,35 ; 6) → (0,25 ; 4) → (0,15 ; 2) →
 *  (0 ; 0). T12 : tout l'écart de SSIM venait du texte des cases, posé à la marge fixe TABLE_PADDING (Writer ≈ 1,4 unité
 *  plus à droite et ≈ 8 plus bas, Impress ≈ 9 plus à droite). T13 : la case porte la marge du tableau (`PdfTable.inset`,
 *  clé `inset` du cœur), qui absorbe ce décalage commun ; la garde ne mesure plus que l'écart d'une case à la place
 *  commune (≤ 0,7 unité sur le corpus). Pas remonté à (0,25 ; 4) : cinq fois cet écart, de quoi garder les arrondis par
 *  case d'autres producteurs, tandis qu'une case posée à part (retrait, marge propre) rend le tableau douteux. */
export const TABLE_FIDELITY = 0.25;
export const FIDELITY_MIN = 4;
/** T13 : marge retenue (gauche et haute) au plus, unités de page (3 × TABLE_PADDING). Writer (0,1 cm ≈ 9,4 et ≈ 16),
 *  Impress (0,25 cm ≈ 17,2 et ≈ 15) et pdf-lib (3 pt ≈ 6,6) y tiennent ; au-delà, c'est une mise en page à la main
 *  (`pdfDiapos` p. 4, texte à 12 pt du bord : ≈ 29 et ≈ 55), que S4 et le cadrage (H3, l. 165) gardent en traits : ce côté
 *  reprend TABLE_PADDING et la garde tranche comme avant. */
export const INSET_MAX = 24;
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
  /** T13 : marge gauche et haute du texte, unités de page, une par tableau (médiane des cases au début et en haut,
   *  bornée à 0 et INSET_MAX, au centième) ; null : TABLE_PADDING des deux côtés (rien à poser). */
  readonly inset: CellInset | null;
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
/** Rang i de la bande [lines[i], lines[i + 1]) qui contient v, bandes extrêmes au-delà (recherche dichotomique). */
const slot = (lines: readonly number[], v: number): number => {
  let lo = 0;
  let hi = lines.length - 2;
  while (lo < hi) {
    const m = (lo + hi + 1) >> 1;
    if (v >= lines[m]!) lo = m;
    else hi = m - 1;
  }
  return lo;
};
/** D28 : tolérance de la garde pour un texte de taille `size` (unités de page). */
const tolOf = (size: number): number => Math.max(FIDELITY_MIN, TABLE_FIDELITY * size);
const median = (v: readonly number[]): number => {
  const s = [...v].sort((a, b) => a - b);
  return s.length === 0 ? 0 : s[(s.length - 1) >> 1]!;
};

/** `reduce`, pas `Math.min(...tableau)` : un très grand tableau dépasse la limite d'arguments du moteur (P2-7). */
const least = (ns: readonly number[]): number => ns.reduce((m, n) => Math.min(m, n), Infinity);
const most = (ns: readonly number[]): number => ns.reduce((m, n) => Math.max(m, n), -Infinity);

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
    if (q.gradient !== undefined || q.pattern === true) continue; // OH68 (D28) : ni tableau, ni bord, ni case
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

/** Segments qui se touchent (2 pt près) : même axe et chevauchement, ou croisement d'un horizontal et d'un vertical.
 *  Tri puis balayage, jamais toutes les paires : sur un même axe, bandes de positions enchaînées à 2 pt près, rangées par
 *  début, chaque segment comparé aux seuls segments encore ouverts ; pour les croisements, balayage en x, horizontaux
 *  actifs (de a − 2 à b + 2) rangés par position, chaque vertical joint à ceux dont la position tombe dans sa portée. */
function components(segs: readonly Seg[], probe: PdfTablesProbe): number[][] {
  const uf = unionFind(segs.length);
  for (const h of [true, false]) {
    const byPos = segs.map((_, i) => i).filter((i) => segs[i]!.h === h).sort((i, j) => segs[i]!.pos - segs[j]!.pos);
    for (let b0 = 0; b0 < byPos.length; ) {
      let b1 = b0 + 1;
      while (b1 < byPos.length && segs[byPos[b1]!]!.pos - segs[byPos[b1 - 1]!]!.pos <= TABLE_TOL) b1++;
      let open: number[] = [];
      for (const i of byPos.slice(b0, b1).sort((x, y) => segs[x]!.a - segs[y]!.a)) {
        const si = segs[i]!;
        open = open.filter((j) => segs[j]!.b + TABLE_TOL >= si.a);
        for (const j of open) {
          probe.pairs++;
          if (Math.abs(segs[j]!.pos - si.pos) <= TABLE_TOL) uf.join(i, j);
        }
        open.push(i);
      }
      b0 = b1;
    }
  }
  /** Événements du balayage : 0 entrée d'un horizontal, 1 vertical, 2 sortie (ordre à x égal : bornes incluses). */
  const events: (readonly [x: number, kind: 0 | 1 | 2, i: number])[] = [];
  segs.forEach((sg, i) => {
    if (sg.h) events.push([sg.a - TABLE_TOL, 0, i], [sg.b + TABLE_TOL, 2, i]);
    else events.push([sg.pos, 1, i]);
  });
  events.sort((u, v) => u[0] - v[0] || u[1] - v[1]);
  const active: number[] = [];
  const lower = (y: number): number => {
    let lo = 0;
    let hi = active.length;
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      if (segs[active[m]!]!.pos < y) lo = m + 1;
      else hi = m;
    }
    return lo;
  };
  for (const [, kind, i] of events) {
    const sg = segs[i]!;
    if (kind === 0) active.splice(lower(sg.pos), 0, i);
    else if (kind === 2) {
      const k = active.indexOf(i, lower(sg.pos));
      if (k >= 0) active.splice(k, 1);
    } else
      for (let k = lower(sg.a - TABLE_TOL); k < active.length && segs[active[k]!]!.pos <= sg.b + TABLE_TOL; k++) {
        probe.pairs++;
        uf.join(i, active[k]!);
      }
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

/** D28, T13 : chaque ligne de la case, posée par RoomBoard (marge gauche et haute `inset`, TABLE_PADDING à droite, `insetBottom`
 *  en bas, première ligne de base à haut de cadre + CELL_TEXT_TOP × taille, lignes suivantes à TEXT_LINE_HEIGHT × taille,
 *  `ha` et `va` appliqués comme `cellTextFrame` et `cellInnerBox`), reste à TABLE_FIDELITY × taille près (FIDELITY_MIN
 *  au moins) de sa place dans le PDF, en unités de page (échelle `s`). `lines` : tronçons visibles par ligne, taille lue
 *  sur la première. */
function faithful(lines: readonly (readonly PdfTextItem[])[], rect: Box, ha: "center" | "right" | undefined, va: "middle" | "bottom" | undefined, s: number, inset: CellInset): boolean {
  const size = most(lines[0]!.map((t) => t.size)) * s;
  const [left, top, right, bottom] = rect.map((v) => v * s) as [number, number, number, number];
  const pad = TABLE_PADDING;
  const step = size * TEXT_LINE_HEIGHT;
  const free = Math.max(0, bottom - top - inset.top - insetBottom(inset.top) - lines.length * step);
  const base = top + inset.top + (va === "middle" ? free / 2 : va === "bottom" ? free : 0) + CELL_TEXT_TOP * size;
  const tol = tolOf(size);
  return lines.every((ts, i) => {
    const x = least(ts.map((t) => t.x)) * s;
    const w = most(ts.map((t) => t.x + t.w)) * s - x;
    const wantX = ha === "right" ? right - pad - w : ha === "center" ? left + inset.left + (right - left - inset.left - pad - w) / 2 : left + inset.left;
    return Math.abs(x - wantX) <= tol && Math.abs(ts[0]!.baseline * s - (base + i * step)) <= tol;
  });
}

/** T13 : marge d'un tableau, unités de page : médiane, sur les cases au début (gauche) puis en haut, de l'écart entre le
 *  bord de case et le début du texte, puis entre le haut de case et la première ligne de base moins CELL_TEXT_TOP ×
 *  taille ; 0 au moins, au centième ; aucune telle case, ou au-delà d'INSET_MAX : TABLE_PADDING (sortie d'avant, la
 *  garde tranche) ; égale à TABLE_PADDING des deux côtés : null. Une seule valeur par tableau, posée sur toutes ses cases
 *  (`SetTableLook`) ; ensuite le cœur la recopie, dans la même étape, sur une ligne ou colonne insérée (depuis sa voisine)
 *  et sur une case révélée par une défusion (depuis son ancre). */
function insetOf(read: readonly { readonly vis: readonly (readonly PdfTextItem[])[]; readonly rect: Box; readonly ha?: string; readonly va?: string }[], s: number): CellInset | null {
  const lefts = read.filter((c) => c.ha === undefined).map((c) => (least(c.vis.flat().map((t) => t.x)) - c.rect[0]) * s);
  const tops = read.filter((c) => c.va === undefined).map((c) => {
    const size = most(c.vis[0]!.map((t) => t.size)) * s;
    return (c.vis[0]![0]!.baseline - c.rect[1]) * s - CELL_TEXT_TOP * size;
  });
  const keep = (v: readonly number[]): number => {
    const m = median(v);
    return v.length === 0 || m > INSET_MAX ? TABLE_PADDING : Math.round(Math.max(0, m) * 100) / 100;
  };
  const inset = { left: keep(lefts), top: keep(tops) };
  return inset.left === TABLE_PADDING && inset.top === TABLE_PADDING ? null : inset;
}

interface Found { readonly table: PdfTable; readonly units: readonly number[]; readonly items: readonly number[] }

/** Une composante → tableau net, ou null (douteux : rien consommé). */
function tableOf(p: PdfPageObjects, cand: Candidates, comp: readonly number[], itemLine: Int32Array, probe: PdfTablesProbe): Found | null {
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
    // D6 : débordement ; en hauteur, ligne de base sous le bas et haut des lettres (base − CELL_TEXT_TOP × taille) sur le haut.
    if (!blank && (t.x < xs[zr.c0]! - TABLE_TOL || t.x + t.w > xs[zr.c1 + 1]! + TABLE_TOL || t.baseline < ys[zr.r0]! || t.baseline > ys[zr.r1 + 1]! + TABLE_TOL || t.baseline - CELL_TEXT_TOP * t.size < ys[zr.r0]! - TABLE_TOL)) return null;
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
  // D10 : chaque ligne de `p.lines` qui porte un tronçon du tableau est parcourue une fois et coupée par case ; les lignes
  // d'une case gardent l'ordre de `p.lines`, les tronçons celui de leur ligne.
  const cellOfItem = new Map<number, number>();
  for (const [key, ks] of byCell) for (const k of ks) cellOfItem.set(k, key);
  const linesOf = new Map<number, number[][]>(keys.map((key) => [key, []]));
  const lineIds = [...new Set(taken.map((k) => itemLine[k]!))].filter((li) => li >= 0).sort((a, b) => a - b);
  for (const li of lineIds) {
    probe.lineVisits++;
    const parts = new Map<number, number[]>();
    for (const k of p.lines[li]!.items) {
      const key = cellOfItem.get(k);
      if (key === undefined) continue;
      const part = parts.get(key);
      if (part === undefined) parts.set(key, [k]);
      else part.push(k);
    }
    for (const [key, part] of parts) {
      const l = trim(part);
      if (l.length > 0) linesOf.get(key)!.push(l);
    }
  }
  const boxes = new Map<number, Box>();
  for (const [key, ls] of linesOf) {
    const ts = ls.flat().filter(visible).map((k) => p.items[k]!);
    if (ts.length > 0) boxes.set(key, [least(ts.map((t) => t.x)), least(ts.map((t) => t.y)), most(ts.map((t) => t.x + t.w)), most(ts.map((t) => t.y + t.h))]);
  }
  const medLeft = median([...boxes].map(([key, b]) => b[0] - rectOf(key)[0]));
  const medTop = median([...boxes].map(([key, b]) => b[1] - rectOf(key)[1]));
  const s = PAGE_WIDTH / p.w;
  const cells: PdfTableCell[] = [];
  // T13 : alignements lus d'abord, puis la marge du tableau (`insetOf`), puis la garde de chaque case avec cette marge.
  const read: { readonly vis: readonly (readonly PdfTextItem[])[]; readonly rect: Box; readonly ha?: "center" | "right"; readonly va?: "middle" | "bottom" }[] = [];
  for (const key of keys) {
    const ls = linesOf.get(key)!;
    if (ls.length === 0 && !fill.has(key)) continue; // blancs seuls : consommés, aucune case
    const tb = boxes.get(key);
    let ha: "center" | "right" | undefined;
    let va: "middle" | "bottom" | undefined;
    if (tb !== undefined) {
      const rect = rectOf(key);
      const vis = ls.map((l) => l.filter(visible).map((k) => p.items[k]!)).filter((l) => l.length > 0);
      const size = most(vis[0]!.map((t) => t.size)) * s;
      const tol = tolOf(size);
      // D12 : centre ou fin ne se lisent que là où la place que RoomBoard laisserait dépasse la tolérance de la garde ; en
      // deçà, début, centre et fin tombent au même endroit et le début est gardé. En largeur, chaque ligne vote (une ligne
      // presque pleine s'abstient, une ligne courte départage) ; votes partagés : début, et la garde tranche.
      const votes = vis.flatMap((ts) => {
        const x0 = least(ts.map((t) => t.x));
        const x1 = most(ts.map((t) => t.x + t.w));
        return (rect[2] - rect[0] - (x1 - x0)) * s - 2 * TABLE_PADDING > tol ? [alignOn(x0 - rect[0], rect[2] - x1, rect[2] - rect[0], medLeft)] : [];
      });
      const h = votes.length > 0 && votes.every((x) => x === votes[0]) ? (votes[0] ?? null) : null;
      const freeV = (rect[3] - rect[1]) * s - 2 * TABLE_PADDING - vis.length * size * TEXT_LINE_HEIGHT;
      const v = freeV > tol ? alignOn(tb[1] - rect[1], rect[3] - tb[3], rect[3] - rect[1], medTop) : null;
      ha = h === "center" ? "center" : h === "end" ? "right" : undefined;
      va = v === "center" ? "middle" : v === "end" ? "bottom" : undefined;
      read.push({ vis, rect, ...(ha !== undefined ? { ha } : {}), ...(va !== undefined ? { va } : {}) });
    }
    cells.push({ row: Math.floor(key / nc), col: key % nc, lines: ls, fill: fill.get(key) ?? null, ...(ha !== undefined ? { ha } : {}), ...(va !== undefined ? { va } : {}) });
  }
  const inset = insetOf(read, s);
  const guard = inset ?? { left: TABLE_PADDING, top: TABLE_PADDING };
  if (!read.every((c) => faithful(c.vis, c.rect, c.ha, c.va, s, guard))) return null;
  const order = Math.min(...[...used].map((k) => cand.units[k]!.order));
  return { table: { order, xs, ys, merges: z.merges, cells, stroke: first.color, width: first.width, inset }, units: [...used], items: taken };
}

/** Tableaux nets de la page et ce qu'ils consomment (DA1) ; aucun : `NO_PDF_TABLES`. */
export function findPdfTables(p: PdfPageObjects, probe: PdfTablesProbe = { pairs: 0, lineVisits: 0 }): PdfTables {
  const cand = collect(p);
  if (cand.segs.length === 0 || cand.segs.length > MAX_TABLE_SEGMENTS) return NO_PDF_TABLES;
  const itemLine = new Int32Array(p.items.length).fill(-1);
  p.lines.forEach((l, li) => l.items.forEach((k) => (itemLine[k] = li)));
  const tables: PdfTable[] = [];
  const subpaths = new Map<number, Set<number>>();
  const items = new Set<number>();
  for (const comp of components(cand.segs, probe)) {
    const f = tableOf(p, cand, comp, itemLine, probe);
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
