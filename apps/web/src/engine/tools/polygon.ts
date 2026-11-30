/**
 * OH47 (M5, DA-2) : outil Polygone. Ici, la géométrie des anneaux et le réglage de l'outil ; `createPolygonTool` (T4)
 * vient à la suite. Un polygone est une ligne fermée ordinaire du cœur, écrite par `writeClosedRing` (DA-1) ; aucune
 * sorte nouvelle. Polygone régulier : le glisser trace le premier côté A→B, la figure se construit sur la gauche
 * visuelle du sens du glisser (de gauche à droite : au-dessus), comme « Polygone régulier » de GeoGebra (#5).
 * Triangles isocèle et rectangle : un cadre de l'appui au doigt (#6).
 */
import type { StrokeStyle } from "../../core/api";
import { lookFrom, type Look } from "../../core/look";
import { screenToWorld } from "../camera";
import type { CloseReason } from "../input/gesture";
import { DEFAULT_ITEM_STYLE, type ItemStyle } from "../item-style";
import { EMPTY_OVERLAY, type ShapePreview } from "../render/overlay";
import { newSeed } from "../render/sketch";
import { writeClosedRing } from "./closed-ring";
import { twiceArea } from "./grid-walk";
import { magnetPoint } from "./magnet";
import { CURSOR_HOME_PX, snapOn } from "./node-cursor";
import { constrainEnd, MIN_SHAPE_PX } from "./shape";
import { NO_LIVE, type LivePart, type PolygonTool, type ToolContext } from "./tool";
import type { Pt } from "../../core/shapes";
import { enterAction, inEditable, type KeyLike } from "../input/keys";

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
      const o = opts();
      // Le premier côté est posé sous le centre, à la distance de l'apothème : le centre de la figure tombe sur
      // le centre de la vue (un cadre de triangle reste centré par sa moitié de hauteur).
      const below = framed(o) ? side / 2 : side / (2 * Math.tan(Math.PI / o.sides));
      const a = magnetPoint(ctx, page, c[0] - side / 2, c[1] + below);
      const b: Pt = framed(o) ? [a[0] + side, a[1] - side] : [a[0] + side, a[1]];
      const st = lookOf({ ...DEFAULT_ITEM_STYLE, ...style() });
      const id = writeClosedRing(ctx, page, ringOf(o, a, b), st.style, st.fill, st.look)?.ids[0];
      if (id !== undefined) ctx.labelDone?.(id);
      return true;
    },
  };
}
