/**
 * OT90 : volume d'une forme à fond (`look.relief`), dans le style des dés : ombre courte en bas à droite, flancs, dessus à
 * arête claire. Aplats et transparence seulement : l'export PDF (`record-ctx.ts`) reçoit le même dessin, net à
 * tout zoom ; il ne connaît ni flou ni ombre portée. Toutes les teintes viennent du fond et du trait de la forme.
 * La lumière est fixe dans la page : un objet tourné garde son ombre en bas à droite. La boîte de la forme ne change pas ;
 * le débord (`RELIEF_REACH`) ne sert qu'au bord d'export.
 */
import { paintedBounds as solidBounds } from "./solid-shadow";
import type { Bounds, CoreDocument, ElementView, Matrix, ShapeData, StrokeStyle } from "../../core/api";
import { opacityOf, roughnessOf, roundnessOf, strokeKindOf, type Look, type Relief } from "../../core/look";
import { applyMatrix, composeMatrix, invertMatrix, isFillable, isSegment, linePath, type Pt } from "../../core/shapes";
import { cornerRadius, dashOf, hatched, strokeWith } from "./sketch";

/** `all` : ombre comprise ; `body` : flancs et dessus, l'ombre de tout le groupe est déjà posée (`paintRunShadow`). */
export type ReliefPart = "all" | "body";
/** OT91 : dessin posé à la place du fond et du trait de la forme (pièce ou billet) ; l'ombre reste celle de la forme. */
export interface ReliefFace {
  /** Distingue les copies d'écran. */
  readonly key: string;
  /** Arête claire et sombre au bord. */
  readonly edge: boolean;
  /** Contour réel, s'il n'est pas celui de la forme (tranche à creux). */
  readonly outline?: (s: ShapeData) => readonly Pt[];
  /** Trou au milieu : la page s'y voit, sans ombre. */
  readonly hole?: (s: ShapeData) => readonly Pt[];
  paint(ctx: CanvasRenderingContext2D, s: ShapeData): void;
}
interface Depth {
  /** Flanc visible, unités de la forme, repère de la page. */
  readonly flank: Pt;
  readonly shadow: Pt;
  /** Largeur du bord fondu de l'ombre, vers l'extérieur. */
  readonly soft: number;
  /** Largeur de l'arête, à l'intérieur du trait. */
  readonly edge: number;
  /** Force de l'arête sombre. */
  readonly dark: number;
  /** Opacité du trait de la forme, qui fait le joint. */
  readonly joint: number;
}
/** `block` : le flanc reste sous l'écart d'un bloc cassé (`BREAK_GAP`, 12). `slab` : vu droit de dessus, sans flanc. */
const DEPTHS: Readonly<Record<Relief, Depth>> = {
  block: { flank: [8, 10], shadow: [12, 15], soft: 6, edge: 4, dark: 0.32, joint: 0.6 },
  slab: { flank: [0, 0], shadow: [6, 8], soft: 7, edge: 5, dark: 0.24, joint: 1 },
};
/** Plus petit côté sous lequel le volume rétrécit avec la forme. */
const FULL_DEPTH_FROM = 48;
/** Ombre : couches translucides, 34 % au plein (dés : `#0D1B2A` à 34 %). */
const SHADOW_LAYERS = 5;
const SHADOW_FILL = "rgba(13, 27, 42, 0.08)";
const SIDE_SHADE = "rgba(0, 0, 0, 0.34)";
const FRONT_SHADE = "rgba(0, 0, 0, 0.5)";
/** Arête : clair ou sombre selon que le côté regarde la lumière, en haut à gauche. */
const LIGHT: Pt = [-0.64, -0.77];
const EDGE_LIGHT = 0.6;
const EDGE_STEPS = 6;
/** Débord le plus grand vers la droite et vers le bas, unités de la forme. */
export const RELIEF_REACH: Pt = [18, 21];

/** Relief à peindre ; null : forme plate. Un aspect dessiné (main levée, hachures), un dégradé, une courbe ou un fond absent
 *  gardent leur dessin ; une forme transparente aussi : son ombre et ses flancs se verraient à travers elle. */
export function reliefOf(s: ShapeData, look: Look | undefined): Relief | null {
  const r = look?.relief;
  if (r === undefined || s.fill === null || s.gradient !== undefined || !isFillable(s) || opacityOf(look) < 100) return null;
  return roughnessOf(look) > 0 || hatched(s, look) ? null : r;
}

const ARC = 8;
/** Contour fermé de la forme, sans point répété. */
function outlineOf(s: ShapeData, round: boolean): Pt[] {
  const { w, h } = s;
  if (isSegment(s.shape)) {
    const pts = linePath(w, h, s.points);
    return pts.filter((p, i) => {
      const q = pts[(i + 1) % pts.length]!;
      return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-6;
    });
  }
  if (s.shape === "diamond") return [[w / 2, 0], [w, h / 2], [w / 2, h], [0, h / 2]];
  if (s.shape === "ellipse") return Array.from({ length: 8 * ARC }, (_, i): Pt => [w / 2 + (w / 2) * Math.cos((i * Math.PI) / (4 * ARC)), h / 2 + (h / 2) * Math.sin((i * Math.PI) / (4 * ARC))]);
  if (!round) return [[0, 0], [w, 0], [w, h], [0, h]];
  const r = cornerRadius(w, h);
  return ([[w - r, r, -1], [w - r, h - r, 0], [r, h - r, 1], [r, r, 2]] as const).flatMap(([cx, cy, q]) =>
    Array.from({ length: ARC + 1 }, (_, i): Pt => [cx + r * Math.cos(((q + i / ARC) * Math.PI) / 2), cy + r * Math.sin(((q + i / ARC) * Math.PI) / 2)]));
}

/** Aire signée × 2 : positive dans le sens des aiguilles (y vers le bas). */
const area2 = (p: readonly Pt[]): number => p.reduce((a, [x, y], i) => {
  const [u, v] = p[(i + 1) % p.length]!;
  return a + x * v - u * y;
}, 0);
/** Contour rentré de `d` (sorti si négatif) : chaque côté se déplace d'autant, l'angle suit ; `least` borne la pointe d'un angle
 *  aigu (0,5 : pas plus de deux fois `d`). */
function inset(p: readonly Pt[], d: number, turn: number, least = 0.05): Pt[] {
  const normal = (a: Pt, b: Pt): Pt => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(-turn * (b[1] - a[1])) / l, (turn * (b[0] - a[0])) / l];
  };
  return p.map((q, i): Pt => {
    const m = normal(p[(i + p.length - 1) % p.length]!, q);
    const n = normal(q, p[(i + 1) % p.length]!);
    const k = d / Math.max(least, 1 + m[0] * n[0] + m[1] * n[1]);
    return [q[0] + k * (m[0] + n[0]), q[1] + k * (m[1] + n[1])];
  });
}
function addRing(ctx: CanvasRenderingContext2D, p: readonly Pt[]): void {
  p.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
}
const turnOf = (p: readonly Pt[]): number => Math.sign(area2(p)) || 1;
const depthScale = (p: readonly Pt[]): number => {
  const span = (k: 0 | 1): number => Math.max(...p.map((q) => q[k])) - Math.min(...p.map((q) => q[k]));
  return Math.min(1, Math.min(span(0), span(1)) / FULL_DEPTH_FROM);
};
const scaleOf = (m: Matrix): number => Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2]));

/** Vecteur `v` de la page dans le repère d'une forme de matrice `m`, à l'échelle de la forme. */
function toLocal(m: Matrix, [x, y]: Pt): Pt {
  const inv = invertMatrix([m[0], m[1], m[2], m[3], 0, 0]);
  const k = scaleOf(m);
  return inv === null ? [x, y] : [k * (inv[0] * x + inv[2] * y), k * (inv[1] * x + inv[3] * y)];
}

interface ShadowRing {
  readonly pts: readonly Pt[];
  readonly hole?: readonly Pt[] | undefined;
  /** Décalage et bord fondu, mêmes unités que `pts`. */
  readonly by: Pt;
  readonly soft: number;
}
/** Ombre de l'union de `rings` : couches translucides de plus en plus larges, un seul remplissage chacune (deux formes qui se
 *  touchent n'assombrissent pas leur joint). */
function castShadow(ctx: CanvasRenderingContext2D, rings: readonly ShadowRing[]): void {
  for (let i = 0; i < SHADOW_LAYERS; i++) {
    ctx.beginPath();
    for (const { pts, hole, by, soft } of rings) {
      const turn = turnOf(pts);
      const p = inset(pts, (-soft * i) / (SHADOW_LAYERS - 1), turn, 0.5).map(([x, y]): Pt => [x + by[0], y + by[1]]);
      addRing(ctx, turn > 0 ? p : p.reverse());
      // Sens contraire, sans décalage : l'ombre s'arrête au bord du trou.
      if (hole !== undefined) addRing(ctx, turnOf(hole) < 0 ? hole : [...hole].reverse());
    }
    ctx.fillStyle = SHADOW_FILL;
    ctx.fill();
  }
}

/** Peint `s` en relief dans son repère ; `m` : matrice de la forme dans la page (la lumière et l'ombre en dépendent). */
export function paintRelief(ctx: CanvasRenderingContext2D, s: ShapeData, style: StrokeStyle, look: Look | undefined, relief: Relief, m: Matrix, part: ReliefPart, face: ReliefFace | null = null): void {
  const pts = face?.outline?.(s) ?? outlineOf(s, roundnessOf(look) === "round");
  const fill = s.fill;
  if (pts.length < 3 || fill === null) return;
  const turn = turnOf(pts);
  const f = depthScale(pts);
  const D = DEPTHS[relief];
  const local = ([x, y]: Pt): Pt => toLocal(m, [x * f, y * f]);
  const contour = (d: number): void => {
    ctx.beginPath();
    if (s.shape === "ellipse") ctx.ellipse(s.w / 2, s.h / 2, Math.max(0, s.w / 2 - d), Math.max(0, s.h / 2 - d), 0, 0, 2 * Math.PI);
    else addRing(ctx, d === 0 ? pts : inset(pts, d, turn));
  };
  if (part === "all") castShadow(ctx, [{ pts, hole: face?.hole?.(s), by: local(D.shadow), soft: D.soft * f }]);
  if (face !== null) {
    face.paint(ctx, s);
    if (face.edge) paintEdges(ctx, pts, inset(pts, D.edge * f, turn), turn, m, D.dark);
    return;
  }
  if (D.flank[0] > 0) paintFlanks(ctx, pts, turn, local(D.flank), m, fill, style, D.joint);
  contour(0);
  ctx.fillStyle = fill;
  ctx.fill();
  // Le trait couvre la moitié de sa largeur : l'arête commence après lui.
  paintEdges(ctx, pts, inset(pts, style.width / 2 + D.edge * f, turn), turn, m, D.dark);
  contour(0);
  const alpha = ctx.globalAlpha;
  ctx.globalAlpha = alpha * D.joint;
  strokeWith(ctx, style, dashOf(strokeKindOf(look), style.width));
  ctx.globalAlpha = alpha;
}

/** Arêtes : une bande par côté, de la même teinte sur toute sa longueur ; les côtés voisins de même teinte (un arc) forment un
 *  seul remplissage, sans couture. */
function paintEdges(ctx: CanvasRenderingContext2D, outer: readonly Pt[], inner: readonly Pt[], turn: number, m: Matrix, dark: number): void {
  const bands = new Map<number, number[]>();
  outer.forEach((p, i) => {
    const q = outer[(i + 1) % outer.length]!;
    const ex = m[0] * (q[0] - p[0]) + m[2] * (q[1] - p[1]);
    const ey = m[1] * (q[0] - p[0]) + m[3] * (q[1] - p[1]);
    const side = turn * (m[0] * m[3] - m[1] * m[2] < 0 ? -1 : 1);
    const lit = Math.round((EDGE_STEPS * side * (ey * LIGHT[0] - ex * LIGHT[1])) / (Math.hypot(ex, ey) || 1));
    if (lit !== 0) bands.set(lit, [...(bands.get(lit) ?? []), i]);
  });
  for (const [lit, sides] of bands) {
    ctx.beginPath();
    for (const i of sides) {
      const j = (i + 1) % outer.length;
      addRing(ctx, [outer[i]!, outer[j]!, inner[j]!, inner[i]!]);
    }
    const a = Math.abs(lit) / EDGE_STEPS;
    ctx.fillStyle = lit > 0 ? `rgba(255, 255, 255, ${(EDGE_LIGHT * a).toFixed(3)})` : `rgba(0, 0, 0, ${(dark * a).toFixed(3)})`;
    ctx.fill();
  }
}

/** Flancs : les côtés tournés vers `d`, poussés de `d` ; ceux du bas plus sombres que ceux de droite. */
function paintFlanks(ctx: CanvasRenderingContext2D, pts: readonly Pt[], turn: number, d: Pt, m: Matrix, fill: string, style: StrokeStyle, joint: number): void {
  const side: Pt[][] = [];
  const front: Pt[][] = [];
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length]!;
    const n: Pt = [turn * (q[1] - p[1]), -turn * (q[0] - p[0])];
    if (n[0] * d[0] + n[1] * d[1] <= 1e-9) return;
    // Côté vu dans la page : plutôt vertical, c'est un flanc droit.
    const ex = m[0] * (q[0] - p[0]) + m[2] * (q[1] - p[1]);
    const ey = m[1] * (q[0] - p[0]) + m[3] * (q[1] - p[1]);
    (Math.abs(ey) > Math.abs(ex) ? side : front).push([p, q, [q[0] + d[0], q[1] + d[1]], [p[0] + d[0], p[1] + d[1]]]);
  });
  const alpha = ctx.globalAlpha;
  for (const [quads, shade] of [[side, SIDE_SHADE], [front, FRONT_SHADE]] as const) {
    if (quads.length === 0) continue;
    ctx.beginPath();
    for (const quad of quads) {
      quad.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.closePath();
    }
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.fillStyle = shade;
    ctx.fill();
    // Joints des cases sur le flanc ; une forme arrondie garde un flanc lisse.
    if (pts.length > 4) continue;
    ctx.globalAlpha = alpha * joint;
    strokeWith(ctx, { color: style.color, width: Math.min(1, style.width) }, []);
    ctx.globalAlpha = alpha;
  }
}

/** Boîte de `ids`, ombres et flancs compris (relief et solides) : bord d'un export ou d'une vignette ; `bounds` du cœur reste
 *  celle de la forme. */
export function paintedBounds(doc: Pick<CoreDocument, "bounds"> & Partial<Pick<CoreDocument, "element">> & Parameters<typeof solidBounds>[0], ids: readonly string[], solids = true): Bounds | null {
  if (ids.length === 0) return null;
  const b = solids ? solidBounds(doc, ids) : doc.bounds(ids);
  if (b === null || doc.element === undefined) return b;
  let { x1, y1 } = b;
  for (const id of ids) {
    const el = doc.element(id);
    if (el?.kind !== "shape" || reliefOf(el.shape, el.look) === null) continue;
    const e = doc.bounds([id]);
    if (e === null) continue;
    const k = scaleOf(el.transform);
    x1 = Math.max(x1, e.x1 + RELIEF_REACH[0] * k);
    y1 = Math.max(y1, e.y1 + RELIEF_REACH[1] * k);
  }
  return { ...b, x1, y1 };
}

/** Un élément à peindre et sa matrice provisoire (fantôme). */
export interface Painted {
  readonly el: ElementView;
  readonly pre: Matrix | null;
}
const placed = ({ el, pre }: Painted): Matrix => (pre === null ? el.transform : composeMatrix(pre, el.transform));

/** Ombre commune des formes en relief d'un même groupe, dans le repère de la page ; `sprites` : copies d'écran, null à l'export ;
 *  `faceOf` : visage d'un membre, dont l'ombre suit le contour et le trou. */
export function paintRunShadow(ctx: CanvasRenderingContext2D, run: readonly Painted[], sprites: ReliefSprites | null, faceOf: (el: ElementView) => ReliefFace | null = () => null): void {
  const members = run.flatMap((it) => {
    const { el } = it;
    const relief = el.kind === "shape" ? reliefOf(el.shape, el.look) : null;
    return el.kind !== "shape" || relief === null ? [] : [{ s: el.shape, relief, round: roundnessOf(el.look) === "round", m: placed(it), face: faceOf(el) }];
  });
  const first = members[0];
  if (first === undefined) return;
  // Repère posé sur le premier membre : deux groupes pareils ont la même ombre, où qu'ils soient.
  const [, , , , x0, y0] = first.m;
  const rings = (): ShadowRing[] => members.flatMap(({ s, relief, round, m, face }) => {
    const own = face?.outline?.(s) ?? outlineOf(s, round);
    if (own.length < 3) return [];
    const k = scaleOf(m) * depthScale(own);
    const { shadow, soft } = DEPTHS[relief];
    const put = (p: readonly Pt[]): Pt[] => p.map(([x, y]) => applyMatrix([m[0], m[1], m[2], m[3], m[4] - x0, m[5] - y0], x, y));
    const hole = face?.hole?.(s);
    return [{ pts: put(own), hole: hole === undefined ? undefined : put(hole), by: [shadow[0] * k, shadow[1] * k] as Pt, soft: soft * k }];
  });
  ctx.save();
  ctx.transform(1, 0, 0, 1, x0, y0);
  if (sprites === null) castShadow(ctx, rings());
  else sprites.shadow(ctx, members.map(({ s, relief, round, m, face }) => `${face?.key ?? ""}${relief}${round ? "r" : ""}${sprites.shapeKey(s)}@${m.slice(0, 4).map((v) => v.toFixed(4)).join()},${(m[4] - x0).toFixed(2)},${(m[5] - y0).toFixed(2)}`).join(";"), rings);
  ctx.restore();
}

/** Boîte de la forme dans le repère `to`, côtés touchés exclus. */
function boxOf(it: Painted, to: Matrix): Bounds {
  const m = composeMatrix(to, placed(it));
  const { w = 0, h = 0 } = it.el.kind === "shape" ? it.el.shape : {};
  const xs = [0, m[0] * w, m[2] * h, m[0] * w + m[2] * h];
  const ys = [0, m[1] * w, m[3] * h, m[1] * w + m[3] * h];
  return { x0: m[4] + Math.min(...xs) + 1, y0: m[5] + Math.min(...ys) + 1, x1: m[4] + Math.max(...xs) - 1, y1: m[5] + Math.max(...ys) - 1 };
}
/** Au-delà, l'ordre de la page est gardé sans chercher de recouvrement (coût au carré). */
const SORT_MAX = 1000;
/** Blocs côte à côte : du haut à gauche au bas à droite, le dessus d'une case couvre le flanc de la précédente. Des blocs qui se
 *  recouvrent (une unité posée sur une centaine) gardent l'ordre de la page. */
function inLight<T extends Painted>(run: readonly T[]): readonly T[] {
  if (run.length > SORT_MAX) return run;
  // Recouvrement cherché dans le repère du premier bloc : les boîtes droites de cases tournées se chevaucheraient dans la page.
  const [a, c, d, e] = placed(run[0]!);
  const to = invertMatrix([a, c, d, e, 0, 0]);
  if (to === null) return run;
  const boxes = run.map((it) => {
    const m = placed(it);
    return { it, b: boxOf(it, to), depth: m[4] * DEPTHS.block.flank[0] + m[5] * DEPTHS.block.flank[1] };
  });
  const apart = boxes.every(({ b }, i) => {
    for (let j = i + 1; j < boxes.length; j++) {
      const c = boxes[j]!.b;
      if (b.x0 < c.x1 && c.x0 < b.x1 && b.y0 < c.y1 && c.y0 < b.y1) return false;
    }
    return true;
  });
  return apart ? boxes.sort((p, q) => p.depth - q.depth).map(({ it }) => it) : run;
}

/**
 * Peint `items` dans l'ordre. Des formes en relief qui se suivent dans un même groupe posent
 * d'abord leur ombre (`shadow`, une par cadre selon `zoneOf`), puis leurs corps : aucune n'ombre sa voisine. Un membre transparent
 * reste dans la suite, sans ombre.
 */
export function reliefRuns<T extends Painted>(items: readonly T[], shadow: (run: readonly T[]) => void, paint: (item: T, part: ReliefPart) => void, zoneOf: (item: T) => string = () => ""): void {
  const runOf = ({ el }: T): string | null => {
    const g = el.kind === "shape" ? el.group?.[0] : undefined;
    return g === undefined || el.look?.relief === undefined ? null : `${g} ${el.look.relief}`;
  };
  for (let i = 0; i < items.length; ) {
    const first = items[i]!;
    const key = runOf(first);
    let j = i + 1;
    if (key !== null) while (j < items.length && runOf(items[j]!) === key) j++;
    if (j === i + 1) paint(first, "all");
    else {
      const run = items.slice(i, j);
      const zones = new Map<string, T[]>();
      for (const it of run) {
        const z = zoneOf(it);
        const same = zones.get(z);
        if (same === undefined) zones.set(z, [it]);
        else same.push(it);
      }
      for (const same of zones.values()) shadow(same);
      for (const it of first.el.look?.relief === "block" ? inLight(run) : run) paint(it, "body");
    }
    i = j;
  }
}

/** Mémoire des copies d'écran, et taille au-delà de laquelle une forme se peint directement (px). */
export const SPRITE_BYTES_MAX = 48 * 1024 * 1024;
const SPRITE_PIXELS_MAX = 1024 * 1024;
const SPRITE_KEYS_MAX = 2000;
interface Sprite {
  readonly ctx: CanvasRenderingContext2D;
  readonly ox: number;
  readonly oy: number;
  readonly w: number;
  readonly h: number;
}
/** Points à couvrir (repère courant) et débord de tous côtés, mêmes unités. */
interface Extent {
  readonly pts: readonly Pt[];
  readonly pad: number;
}

/**
 * Copies d'écran des formes en relief et des ombres de groupe, par forme, couleurs, partie et matrice de l'appareil (zoom compris). Une clé vue une
 * seule fois se peint directement (une forme unique, une image d'un pincement) ; la copie est faite à la deuxième. La moins
 * récente part quand la mémoire dépasse `SPRITE_BYTES_MAX`. Jamais à l'export.
 */
export class ReliefSprites {
  private readonly kept = new Map<string, Sprite | null>();
  private bytes = 0;
  private readonly shapes = new WeakMap<ShapeData, string>();
  constructor(private readonly makeLayer: (w: number, h: number) => CanvasRenderingContext2D | null) {}

  get size(): { readonly sprites: number; readonly bytes: number } {
    return { sprites: [...this.kept.values()].filter((s) => s !== null).length, bytes: this.bytes };
  }

  paint(ctx: CanvasRenderingContext2D, s: ShapeData, style: StrokeStyle, look: Look | undefined, relief: Relief, m: Matrix, part: ReliefPart, face: ReliefFace | null = null): void {
    const key = [face?.key, relief, part, this.shapeKey(s), style.color, style.width, look?.strokeStyle, look?.roundness, ...m.slice(0, 4).map((v) => v.toFixed(4))].join("|");
    this.draw(ctx, key, () => {
      const pts = outlineOf(s, false);
      const { flank, shadow, soft } = DEPTHS[relief];
      const [dx, dy] = toLocal(m, part === "all" ? shadow : flank);
      return { pts: [...pts, ...pts.map(([x, y]): Pt => [x + dx, y + dy])], pad: style.width + (part === "all" ? 2 * soft : 0) };
    }, (c) => paintRelief(c, s, style, look, relief, m, part, face));
  }

  /** Ombre d'un groupe ; `rings` : ses contours, calculés seulement si la copie manque. */
  shadow(ctx: CanvasRenderingContext2D, key: string, rings: () => ShadowRing[]): void {
    this.draw(ctx, `ombre|${key}`, () => {
      const all = rings();
      const pad = Math.max(0, ...all.map((r) => r.soft));
      return { pts: all.flatMap((r) => r.pts.map(([x, y]): Pt => [x + r.by[0], y + r.by[1]])), pad: 2 * pad };
    }, (c) => castShadow(c, rings()));
  }

  private draw(ctx: CanvasRenderingContext2D, name: string, extent: () => Extent, direct: (c: CanvasRenderingContext2D) => void): void {
    const t = typeof ctx.getTransform === "function" ? ctx.getTransform() : null;
    if (t === null) return direct(ctx);
    const key = [name, ...[t.a, t.b, t.c, t.d].map((v) => v.toFixed(4))].join("|");
    let sprite = this.kept.get(key);
    if (sprite === undefined || sprite?.ctx.isContextLost?.() === true) {
      this.drop(key);
      this.kept.set(key, null);
      this.trim();
      return direct(ctx);
    }
    if (sprite === null) {
      const made = this.make(t, extent(), direct);
      if (made === null) return direct(ctx);
      sprite = made;
      this.bytes += sprite.w * sprite.h * 4;
    }
    // Remise en fin de file : la moins récente part d'abord.
    this.kept.delete(key);
    this.kept.set(key, sprite);
    this.trim();
    // Posée au pixel entier : la copie reste nette.
    const x = Math.round(t.e) + sprite.ox;
    const y = Math.round(t.f) + sprite.oy;
    if (x >= ctx.canvas.width || y >= ctx.canvas.height || x + sprite.w <= 0 || y + sprite.h <= 0) return;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(sprite.ctx.canvas, x, y);
    ctx.restore();
  }

  /** Copie neuve ; null : trop grande, ou pas de toile. */
  private make(t: DOMMatrix, { pts, pad }: Extent, direct: (c: CanvasRenderingContext2D) => void): Sprite | null {
    const xs = pts.map(([x, y]) => t.a * x + t.c * y);
    const ys = pts.map(([x, y]) => t.b * x + t.d * y);
    const edge = pad * Math.max(Math.hypot(t.a, t.b), Math.hypot(t.c, t.d)) + 1;
    const ox = Math.floor(Math.min(...xs) - edge);
    const oy = Math.floor(Math.min(...ys) - edge);
    const w = Math.ceil(Math.max(...xs) + edge) - ox;
    const h = Math.ceil(Math.max(...ys) + edge) - oy;
    if (!(w * h <= SPRITE_PIXELS_MAX)) return null;
    const layer = this.makeLayer(w, h);
    if (layer === null) return null;
    layer.setTransform(t.a, t.b, t.c, t.d, -ox, -oy);
    direct(layer);
    return { ctx: layer, ox, oy, w, h };
  }

  shapeKey(s: ShapeData): string {
    let key = this.shapes.get(s);
    if (key === undefined) {
      key = [s.shape, s.w.toFixed(2), s.h.toFixed(2), s.fill, ...(s.points ?? []).map((v) => v.toFixed(2))].join(",");
      this.shapes.set(s, key);
    }
    return key;
  }
  private drop(key: string): void {
    const s = this.kept.get(key);
    this.kept.delete(key);
    if (s == null) return;
    this.bytes -= s.w * s.h * 4;
    s.ctx.canvas.width = s.ctx.canvas.height = 0;
  }
  private trim(): void {
    for (const key of this.kept.keys()) {
      if (this.bytes <= SPRITE_BYTES_MAX && this.kept.size <= SPRITE_KEYS_MAX) return;
      this.drop(key);
    }
  }
}
