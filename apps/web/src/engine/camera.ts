/** Caméra d'une page (D17) : écran (px CSS) = monde × zoom + (tx, ty). Hors document, jamais annulée. */
import type { Bounds } from "../core/api";
import { PAGE_HEIGHT, PAGE_WIDTH, type FrameLayout, type PageRect } from "./page";

export interface Camera {
  readonly zoom: number;
  readonly tx: number;
  readonly ty: number;
}

export const MIN_ZOOM = 0.1;
export const MAX_ZOOM = 8;
export const IDENTITY: Camera = { zoom: 1, tx: 0, ty: 0 };

const clampZoom = (z: number): number => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z));

export function screenToWorld(c: Camera, sx: number, sy: number): [number, number] {
  return [(sx - c.tx) / c.zoom, (sy - c.ty) / c.zoom];
}

export function worldToScreen(c: Camera, wx: number, wy: number): [number, number] {
  return [wx * c.zoom + c.tx, wy * c.zoom + c.ty];
}

export function panBy(c: Camera, dx: number, dy: number): Camera {
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return c;
  return { zoom: c.zoom, tx: c.tx + dx, ty: c.ty + dy };
}

/** Zoom autour d'un point écran : le point du monde sous (sx, sy) y reste. Facteur nul, négatif ou non fini : rien. */
export function zoomAt(c: Camera, sx: number, sy: number, factor: number): Camera {
  if (!Number.isFinite(factor) || factor <= 0 || !Number.isFinite(sx) || !Number.isFinite(sy)) return c;
  const zoom = clampZoom(c.zoom * factor);
  const [wx, wy] = screenToWorld(c, sx, sy);
  return { zoom, tx: sx - wx * zoom, ty: sy - wy * zoom };
}

/** « Ajuster la page » : page entière visible et centrée, avec une marge. Vue vide : identité. */
export function fitPage(
  viewW: number,
  viewH: number,
  pageW: number = PAGE_WIDTH,
  pageH: number = PAGE_HEIGHT,
  margin = 0.95,
): Camera {
  if (!(viewW > 0) || !(viewH > 0)) return IDENTITY;
  const zoom = clampZoom(Math.min(viewW / pageW, viewH / pageH) * margin);
  return { zoom, tx: (viewW - pageW * zoom) / 2, ty: (viewH - pageH * zoom) / 2 };
}

/** Bords haut et bas d'une boîte d'écran (px CSS). */
export interface VBox {
  readonly top: number;
  readonly bottom: number;
}

/** OT35 : îlot vu par le cadrage de la page ; `side` : îlot latéral ou barre verticale ; `row` : épaisseur de la rangée
 *  contextuelle que l'îlot (la barre d'outils) ouvre vers l'intérieur de la page. */
export interface IslandBox extends VBox {
  readonly left?: number;
  readonly right?: number;
  readonly side?: boolean;
  readonly row?: number;
  /** OT74 : barre d'outils à taille réglée : elle compte quelle que soit sa hauteur, et réserve sa propre rangée. */
  readonly sized?: boolean;
}
/** Hauteur d'un îlot qui réserve le haut ou le bas : moins d'un tiers de la scène ; à taille réglée : le bord le plus proche. */
const fitsEdge = (stage: VBox, b: IslandBox, edge: "top" | "bottom"): boolean => {
  if (b.sized !== true) return b.bottom - b.top < (stage.bottom - stage.top) / 3;
  const above = b.top - stage.top;
  const below = stage.bottom - b.bottom;
  return edge === "top" ? above <= below : below < above;
};
const isLow = (stage: VBox, b: IslandBox): boolean =>
  b.side !== true && b.bottom > b.top && fitsEdge(stage, b, "bottom") && stage.bottom - b.bottom < (stage.bottom - stage.top) / 4;

/** OF83 : haut de page, en px de scène, sous les îlots du haut (maquette 01 : y 152). Sous le plus bas d'entre eux, une
 *  rangée contextuelle est réservée, présente ou non (le cadrage ne change pas avec l'outil actif) : `contextGap` px
 *  (l'écart de `placeTip`, `ui/island-place.ts`), puis une rangée de la hauteur du plus bas des îlots du haut (un îlot sur
 *  une rangée ; une barre repliée sur plusieurs rangées ne double pas la réserve). Puis `gap` px ; 16 sans îlot.
 *  Îlot du haut : commence dans le premier quart de la scène et tient en moins d'un tiers de sa hauteur (une barre
 *  verticale posée sur un côté n'en est pas un). Une boîte de hauteur nulle, ou `side === true` (îlot latéral, OF83), est ignorée.
 *  OT35 (S4) : barre d'outils en bas, sa rangée s'ouvre vers le haut depuis le bas : aucune rangée réservée en haut. */
export function topBelowIslands(stage: VBox, islands: readonly IslandBox[], contextGap = 8, gap = 12, min = 16): number {
  const h = stage.bottom - stage.top;
  let low = -Infinity;
  let row = Infinity;
  let own = 0;
  for (const b of islands) {
    if (b.side === true) continue;
    const height = b.bottom - b.top;
    if (!(height > 0) || b.top - stage.top >= h / 4 || !fitsEdge(stage, b, "top")) continue;
    low = Math.max(low, b.bottom - stage.top);
    if (b.sized === true) own = Math.max(own, b.row ?? 0);
    else row = Math.min(row, height);
  }
  const reserve = islands.some((b) => b.row !== undefined && isLow(stage, b)) ? 0 : contextGap + Math.max(own, Number.isFinite(row) ? row : 0);
  return low === -Infinity ? min : Math.max(min, Math.ceil(low + reserve + gap));
}

/** OT35 : place gardée en bas, px de scène : les îlots du bas, plus la rangée contextuelle de la barre d'outils si elle y est. */
export function bottomAboveIslands(stage: VBox, islands: readonly IslandBox[], contextGap = 8, gap = 12, min = 16): number {
  let need = min;
  for (const b of islands) {
    if (!isLow(stage, b)) continue;
    need = Math.max(need, Math.ceil(stage.bottom - b.top + gap + (b.row === undefined ? 0 : contextGap + b.row)));
  }
  return need;
}

/** OT74 : bord intérieur d'une barre verticale large et des îlots latéraux posés à sa suite (la barre des pages) : sa rangée
 *  s'ouvre après eux, même quand ils sont au-delà du premier quart de la scène, puis le panneau d'options après elle. OT85 :
 *  `end`, la même chose depuis le bord droit. */
function besideInner(islands: readonly IslandBox[], bar: IslandBox, end: boolean): number {
  const sides = islands.filter((b) => b.side === true && b.left !== undefined && b.right !== undefined && b.right > b.left).sort((a, b) => a.left! - b.left!);
  if (end) return sides.reduceRight((x, b) => (b.right! <= x && x - b.right! <= 16 ? b.left! : x), bar.left!);
  return sides.reduce((x, b) => (b.left! >= x && b.left! - x <= 16 ? b.right! : x), bar.right!);
}

/** OT35 (D3) : places de la scène qu'aucune barre ne couvre, px de scène : à côté des îlots latéraux, et sous eux. `panel` :
 *  largeur gardée à gauche, après l'îlot latéral s'il y en a un, pour le panneau d'options replié (constante : la page ne bouge
 *  pas quand l'outil change) ; 0 : aucun panneau. Un îlot latéral traîné loin de son bord ne compte pas. */
export function freeRooms(stage: VBox & { readonly left: number; readonly right: number }, islands: readonly IslandBox[], panel = 0, contextGap = 8, gap = 12, min = 16): readonly PageRect[] {
  const w = stage.right - stage.left;
  const h = stage.bottom - stage.top;
  const y0 = topBelowIslands(stage, islands, contextGap, gap, min);
  const y1 = h - bottomAboveIslands(stage, islands, contextGap, gap, min);
  let x0 = panel > 0 ? min + panel + gap - contextGap : min;
  let x1 = w - min;
  let under = panel > 0 ? y0 + panel : 0;
  let rowBeside = false; // rangée à côté d'une barre verticale : elle peut descendre plus bas que la barre, la place dessous n'est pas sûre
  for (const b of islands) {
    if (b.side !== true || b.left === undefined || b.right === undefined || !(b.bottom > b.top) || !(b.right > b.left)) continue;
    const l = b.left - stage.left;
    const r = b.right - stage.left;
    const row = b.row === undefined ? 0 : contextGap + b.row;
    if (l < w / 4) x0 = Math.max(x0, Math.ceil(b.sized === true ? besideInner(islands, b, false) - stage.left + gap + row + panel : r + gap + Math.max(panel, row)));
    else if (w - r < w / 4) x1 = Math.min(x1, Math.floor((b.sized === true ? besideInner(islands, b, true) - stage.left : l) - gap - row));
    else continue;
    if (row > 0) rowBeside = true;
    under = Math.max(under, Math.ceil(b.bottom - stage.top + gap));
  }
  const beside = { x0, y0, x1, y1 };
  return under === 0 || rowBeside ? [beside] : [beside, { x0: min, y0: Math.max(y0, under), x1: w - min, y1 }];
}

/** OT35 (D1) : cadre entier dans la plus favorable des places `rooms` ; centré dans la vue tant que la place le permet, en
 *  haut de sa place ; décalage au pixel entier (netteté, comme le 4:3). */
export function fitRooms(viewW: number, frame: PageRect, rooms: readonly PageRect[]): Camera {
  if (!(viewW > 0) || ![frame.x0, frame.y0, frame.x1, frame.y1].every(Number.isFinite)) return IDENTITY;
  const w = frame.x1 - frame.x0;
  const h = frame.y1 - frame.y0;
  let best: { readonly zoom: number; readonly room: PageRect } | null = null;
  for (const room of rooms) {
    const zoom = Math.min((room.x1 - room.x0) / w, (room.y1 - room.y0) / h);
    if (zoom > 0 && (best === null || zoom > best.zoom)) best = { zoom, room };
  }
  if (best === null) return IDENTITY;
  const { room } = best;
  const zoom = clampZoom(best.zoom);
  const x = Math.min(Math.max((viewW - w * zoom) / 2, room.x0), Math.max(room.x0, room.x1 - w * zoom));
  return { zoom, tx: Math.round(x - frame.x0 * zoom), ty: Math.round(room.y0 - frame.y0 * zoom) };
}

/** « Ajuster la page » (D5 amendée, CL5b-7) : largeur de page × margin, centrée ; haut de page à `top` px. */
export function fitWidth(viewW: number, viewH: number, pageW: number = PAGE_WIDTH, margin = 0.95, top = 16): Camera {
  if (!(viewW > 0) || !(viewH > 0)) return IDENTITY;
  const zoom = clampZoom((viewW / pageW) * margin);
  return { zoom, tx: (viewW - pageW * zoom) / 2, ty: top };
}

/** Cadre entier visible sous `top` px, centré ; réutilise `fitPage`. Vue vide : identité. */
export function fitFrame(viewW: number, viewH: number, frame: PageRect, top: number, margin = 0.95): Camera {
  if (!(viewW > 0) || !(viewH - top > 0)) return IDENTITY;
  if (![frame.x0, frame.y0, frame.x1, frame.y1].every(Number.isFinite)) return IDENTITY; // OS15 (E1-9)
  const w = frame.x1 - frame.x0;
  const h = frame.y1 - frame.y0;
  const c = fitPage(viewW, viewH - top, w, h, margin);
  return { zoom: c.zoom, tx: c.tx - frame.x0 * c.zoom, ty: c.ty + top - frame.y0 * c.zoom };
}

/** « Ajuster la page » selon la disposition (décision 10) : portrait = largeur (OG24 : il remplit l'écran et défile) ;
 *  paysage et 4:3 = page entière entre les barres (OT35), ou en largeur avec `wide` (second appui) ; infini = contenu entier,
 *  sinon 1920 × 1080 en largeur. `rooms` : places libres (`freeRooms`) ; absentes : la vue sous `top`, moins 16 px. */
export function fitFor(
  layout: FrameLayout,
  viewW: number,
  viewH: number,
  frame: PageRect | null,
  content: PageRect | null,
  top: number,
  rooms: readonly PageRect[] = [{ x0: 16, y0: top, x1: viewW - 16, y1: viewH - 16 }],
  wide = false,
): Camera {
  if (isWhole(layout) && frame && !wide) return viewH > 0 ? fitRooms(viewW, frame, rooms) : IDENTITY;
  if (layout !== "infinite" && frame) return fitWidth(viewW, viewH, frame.x1 - frame.x0, 0.95, top);
  if (layout === "infinite" && content) return fitFrame(viewW, viewH, content, top);
  return fitWidth(viewW, viewH, PAGE_WIDTH, 0.95, top);
}
/** OT70 : partie de la page montrée par une vue de `w` × `h` px. */
export function viewBounds(c: Camera, w: number, h: number): Bounds {
  const [x0, y0] = screenToWorld(c, 0, 0);
  const [x1, y1] = screenToWorld(c, w, h);
  return { x0, y0, x1, y1 };
}

/** OT35 : dispositions montrées en entier. */
export const isWhole = (layout: FrameLayout): boolean => layout === "landscape" || layout === "four-three";

/** Bornes de `ty` (OG24, ascenseur du portrait) : au plus haut, le haut du cadre sous `top` px ; au plus bas, le bas du
 *  cadre à `bottom` px du bas de la vue. Null si le cadre tient dans la vue : rien à faire défiler. */
export interface ScrollBounds {
  readonly min: number;
  readonly max: number;
}
export function scrollBounds(c: Camera, frame: PageRect, viewH: number, top: number, bottom: number): ScrollBounds | null {
  const max = top - frame.y0 * c.zoom;
  const min = viewH - bottom - frame.y1 * c.zoom;
  return min < max ? { min, max } : null;
}

/** `ty` borné à `b` ; une vue déjà hors bornes (glisser libre à deux doigts) n'y saute pas : elle ne fait que s'en rapprocher. */
export function scrollTo(c: Camera, ty: number, b: ScrollBounds): Camera {
  if (!Number.isFinite(ty)) return c;
  return { zoom: c.zoom, tx: c.tx, ty: Math.min(Math.max(b.max, c.ty), Math.max(Math.min(b.min, c.ty), ty)) };
}
