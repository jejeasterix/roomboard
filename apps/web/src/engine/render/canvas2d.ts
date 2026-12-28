/**
 * Rendu Canvas 2D à deux canvas (D19, DA2) : scène fixe (redessinée sur changement ou caméra) et interaction
 * (`desynchronized`, effacée à chaque image : encre vive, prédits compris, aperçu de gomme). `Path2D` en cache par id,
 * invalidé par `Change`. Échelle exacte tampon / CSS : l'arrondi du tampon ne décale pas l'encre (lot 1, T6c). Lignes de
 * grille gardées par `GridLinesCache` (C9 éditeur, E3).
 */
import type { TileLane, TileView } from "./pdf-tiles";
import { PDF_PAGE_KIND } from "../../core/api";
import { endArrowheadOf, opacityOf, roughnessOf, roundnessOf, startArrowheadOf, strokeKindOf, textAlignOf, type Arrowhead, type Look, type TextAlign } from "../../core/look";
import type { BackdropView, Bounds, Change, Gradient, ElementView, GridLines, ImageEffects, ImageElement, Matrix, MediaData, Model3dData, ShapeData, ShapeElement, StrokeStyle, TableData, TextData } from "../../core/api";
import { cropOf, displaySize, isPlainGeometry, orientMatrix, screenScale } from "../../core/image-params";
import { arrowWings, applyMatrix, catmullRom, composeMatrix, flattenPath, IDENTITY_MATRIX, invertMatrix, isFillable, lineGeomOf, linePath, normalizeShape } from "../../core/shapes";
import { decodeGradient, gradientFrame } from "../../core/gradient";
import { worldToScreen, type Camera } from "../camera";
import { PAGE_BACKGROUND, PAGE_HEIGHT, PAGE_WIDTH, SURROUND_COLOR, pageFrame, visibleGridRect, visiblePageRect, type PageRect } from "../page";
import { faceOf, layoutRich, lineShift, measureWith, richBoxHeight, shownSize, spacingOf, SUB_DROP, SUPER_RISE, TEXT_FONT_FAMILY, textFont, type Measure, type RichLine } from "../text-layout";
import type { FaceKey } from "../../core/fonts";
import { isNote, labelMatrix, labelPlacement, labelSizeOf, type LabelBox } from "../../core/shape-label";
import { plainSpans } from "../../core/rich-text";
import { cellOf, cellTextFrame } from "../table-geom";
import { HANDLE_PX, handlesOf } from "../tools/handles";
import { FRAME_KIND, frameAt, isFrameView, slideFramesOfViews, type SlideFrame } from "../frames";
import { imageShape, roundedRectPath, shadowBounds, tracePath, type ImageShape } from "./image-shape";
import type { ImageSource } from "./image-cache";
import type { MediaFrames } from "./media-frames";
import type { ModelFrames } from "./model-frames";
import { hasShadow, SHADOW_MARGIN } from "./solid-shadow";
import type { WebHoles } from "./web-holes";
import { GridLinesCache } from "./grid-cache";
import { paintAxes } from "./axes-paint";
import { MIN_DOT_PX, MIN_GRID_PX, paintGrid } from "./grid-paint";
import { paintZone, ZoneLinesCache, type ZonePaintView } from "./zone-paint";
import { isZone } from "../../grid-zone";
import { axesOf } from "../repere";
import { EMPTY_OVERLAY, isEmptyOverlay, type EditOverlay } from "./overlay";
import { TRACE_RING_COLOR, paintTrace } from "./trace-paint";
/** OG73 (D34) : rayon de l'anneau de la poignée d'origine (px d'écran) ; fond blanc voilé, violet voilé au glisser. */
const ORIGIN_RING_PX = 12;
const ORIGIN_FILL = "rgba(255, 255, 255, 0.6)";
const ORIGIN_ACTIVE_FILL = "rgba(96, 68, 235, 0.25)";
/** OG73 (D34) ; OH47 (#23) : anneau de `ORIGIN_RING_PX` px écran (cible de 48 px), plein pendant le glisser ; `cross` :
 *  croix du centre de rotation, demi-longueur la moitié du rayon. `px` : un pixel d'écran en unités de scène. */
function paintRingHandle(ctx: CanvasRenderingContext2D, x: number, y: number, active: boolean, cross: boolean, px: number): void {
  ctx.save();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(x, y, ORIGIN_RING_PX * px, 0, Math.PI * 2);
  ctx.fillStyle = active ? ORIGIN_ACTIVE_FILL : ORIGIN_FILL;
  ctx.fill();
  ctx.strokeStyle = TRACE_RING_COLOR;
  ctx.lineWidth = 2 * px;
  ctx.stroke();
  if (cross) {
    const r = (ORIGIN_RING_PX / 2) * px;
    ctx.beginPath();
    ctx.moveTo(x - r, y);
    ctx.lineTo(x + r, y);
    ctx.moveTo(x, y - r);
    ctx.lineTo(x, y + r);
    ctx.stroke();
  }
  ctx.restore();
}
import { copyBadgeBox, linkBadgeBox, type LinkBadge, paintCopyBadge, paintLinkBadge, paintMoveHandle, paintRotateHandle } from "./link-badge";
import { moveHandlePoint, rotateHandlePoint } from "../tools/handles";
import type { BackdropPainter, BackdropState, EraserPreview, GridPreview, ImagePreview, LiveLayer, LiveStrokeView, PageView, Renderer, SceneSource } from "./renderer";
import { setLiveOpacity, NO_TRIALS, type RenderTrials } from "./renderer";
import { cornerRadius, dashOf, diamondHead, hatched, headWings, seedOf, sketchShape, strokeWith, wingDashOf, type SketchMemo, type SketchPlan } from "./sketch";
import { paintRelief, paintRunShadow, reliefOf, reliefRuns, ReliefSprites, type ReliefFace, type ReliefPart } from "./relief";
import { moneyFace } from "./money-art";
import { realMoney } from "../maths/money";
import { cellTextBoxes, paintTableGrid, type CellTextBox } from "./table-paint";

export interface PathSink {
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  closePath(): void;
}

/** OH1 (D13, DA2) : porte des polices livrées : `want` à chaque segment nommé mis en lignes ; `epoch` avance quand une
 *  face arrive et entre dans la clé des caches de lignes. Donnée par la page (`platform/font-loader.ts`). `want` ne rappelle jamais en synchrone ; l'époque n'avance
 *  qu'hors de la mesure. */
export interface FontGate {
  want(face: FaceKey): void;
  epoch(): number;
}

export interface Canvas2DOptions {
  /** OS17 : essais de fluidité, lus à chaque image ; absent : tous éteints. */
  readonly trials?: () => RenderTrials;
  /** OS17 (B3) : remplace la toile de scène par une neuve, avec ou sans alpha ; absent : la toile ne change pas. */
  readonly swapScene?: (alpha: boolean) => CanvasRenderingContext2D | null;
  /** OS11 : toile de travail où le contenu de la scène est gardé pendant un geste d'édition ; null : rien n'est gardé. */
  readonly makeLayer?: (w: number, h: number) => CanvasRenderingContext2D | null;
  /** Fabrique de chemins : Node n'a pas Path2D, les tests en passent une fausse. */
  readonly makePath?: () => Path2D;
  /** Bitmaps des images par empreinte (R16, DAR2) ; absent : cadre gris. */
  readonly images?: ImageSource;
  /** C12 (DAPF2) : peintre du fond `pdf-page` ; absent : placeholder et « page PDF illisible ». */
  readonly backdrop?: BackdropPainter;
  /** C12 (PF15) : état du fond après chaque scène. */
  readonly onBackdrop?: (s: BackdropState) => void;
  /** C14 (M20) : image courante des lecteurs de média ; absent (export PDF, M34) : poster. */
  readonly media?: MediaFrames;
  /** C15 (X25) : image du rendu 3D partagé, par élément ; absent (export PDF, vignette) : instantané. */
  readonly models?: ModelFrames;
  /** OI69 (T12, DA-8) : éléments web vivants au repos, montés sous les canvas ; leur boîte est percée. Absent (export, vignette) : la carte reste dessinée. */
  readonly webHoles?: WebHoles;
  /** C14 (R7) : nom de l'asset d'un son, pour sa carte ; absent ou null : « Son ». */
  readonly assetName?: (asset: string) => string | null;
  /** C14 (R7) : rendu d'export : le badge « lecture » n'est pas dessiné. */
  readonly forExport?: boolean;
  /** C11a (P14) : fenêtre d'annotation : pourtour et fond de page effacés au lieu d'être peints ; défaut faux. */
  readonly transparent?: boolean;
  /** OH1 (D13) : porte des polices livrées ; absente (exports, vignettes, annotation) : faces déjà chargées seules. */
  readonly fonts?: FontGate;
}

/** Options du peintre d'un export (PDF, superposition PNG ou vectorielle) : rendu d'export (sans badge « lecture », R7),
 *  ni lecteurs de média (poster, M34) ni nom de son. */
/** Cadre de la page montrée (DA4), règle commune aux deux rendus : `pageFrame` ; null en Infini. */
export function frameOfView(page: PageView): PageRect | null {
  return pageFrame({ width: page.width ?? PAGE_WIDTH, height: page.height ?? PAGE_HEIGHT, backdrop: page.backdrop ?? null, mode: page.mode ?? "page" });
}

export function exportPainterOptions(images: ImageSource, extra: Pick<Canvas2DOptions, "makePath"> = {}): Canvas2DOptions {
  return { images, ...extra, forExport: true };
}

type LiveBox = { readonly x0: number; readonly y0: number; readonly x1: number; readonly y1: number };

/** OS17 (B1) : boîte, en px du tampon, des contours `strokes` sous la transformation courante de `ctx`, élargie de 2 px
 *  (lissage des bords) ; `"all"` si elle ne se calcule pas (contexte sans `getTransform`, contour vide ou non fini). */
function liveBoxOf(ctx: CanvasRenderingContext2D, strokes: readonly { readonly outline: ArrayLike<number> }[]): LiveBox | "all" {
  if (typeof ctx.getTransform !== "function") return "all";
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const { outline: o } of strokes) {
    for (let i = 0; i + 1 < o.length; i += 2) {
      const x = o[i] ?? Number.NaN;
      const y = o[i + 1] ?? Number.NaN;
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  if (x0 > x1 || y0 > y1) return "all";
  const m = ctx.getTransform();
  // La vue n'a ni rotation ni échelle négative (`setView`).
  const box = { x0: Math.floor(m.a * x0 + m.e) - 2, y0: Math.floor(m.d * y0 + m.f) - 2, x1: Math.ceil(m.a * x1 + m.e) + 2, y1: Math.ceil(m.d * y1 + m.f) + 2 };
  return Number.isFinite(box.x0 + box.y0 + box.x1 + box.y1) ? box : "all";
}

/** Polygones fermés x, y alternés ; une paire non finie (NaN, NaN) commence un nouveau polygone. */
export function tracePolygons(p: PathSink, flat: ArrayLike<number>): void {
  let open = false;
  for (let i = 0; i + 1 < flat.length; i += 2) {
    const x = flat[i] ?? Number.NaN;
    const y = flat[i + 1] ?? Number.NaN;
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      if (open) p.closePath();
      open = false;
      continue;
    }
    if (open) p.lineTo(x, y);
    else {
      p.moveTo(x, y);
      open = true;
    }
  }
  if (open) p.closePath();
}

/** Anneaux `[n, x0, y0, …]` d'un `fill` (C8, Q12) : un sous-chemin fermé par anneau ; un compte illisible (non entier,
 *  < 3) ou un anneau tronqué arrête la lecture. */
export function traceRings(p: PathSink, flat: ArrayLike<number>): void {
  let k = 0;
  while (k < flat.length) {
    const n = flat[k] ?? 0;
    if (!Number.isInteger(n) || n < 3 || k + 1 + 2 * n > flat.length) return;
    for (let i = 0; i < n; i++) {
      const x = flat[k + 1 + 2 * i] ?? 0;
      const y = flat[k + 2 + 2 * i] ?? 0;
      if (i === 0) p.moveTo(x, y);
      else p.lineTo(x, y);
    }
    p.closePath();
    k += 1 + 2 * n;
  }
}

/** Bord lointain du pourtour pour la découpe de l'aperçu de gomme (unités monde). */
const FAR = 1e7;

/** Demi-épaisseur du stylo par défaut (4 unités, HL3-3) : la coupe réelle vaut rayon + demi-épaisseur (HL3-2). */
export const PEN_HALF_WIDTH = 2;

/** OG73 : ensemble de cases coloriées (peint à part, sous la grille). */
const isCellSet = (el: ElementView): boolean => el.kind === "fill" && el.fill.cells === true;

/** OJ81 : ce qui, hors éléments, fixe les pixels d'une scène (page, fonds, grille, cadre, vue). */
function sceneKey(page: PageView, camera: Camera): string {
  return JSON.stringify([page.id, page.background ?? null, page.backdrop ?? null, page.grid ?? null, page.width ?? null, page.height ?? null, page.mode ?? null, camera.zoom, camera.tx, camera.ty]);
}

/** OJ81 : trait qu'on peut peindre seul au-dessus d'une scène : ni badge de lien ni badge de copie (peints après tous les éléments). */
const appendableStroke = (el: ElementView | null): el is ElementView => el !== null && el.kind === "stroke" && el.look?.link === undefined && el.look?.dragCopy !== true;

/**
 * OR91 (A4, A7) : ce qui reste montré pendant l'écriture au-dessus des éléments, sans empêcher un trait qui ne le touche pas de
 * se peindre seul : marque du centre de rotation, bords et noms des cadres, badges, voile de la présentation.
 */
interface Above {
  readonly key: string;
  readonly frames: readonly SlideFrame[];
  readonly badges: readonly LinkBadge[];
}
/** OS11 : ce que la peinture du calque lit du contenu déjà peint. */
interface SceneContent {
  readonly grid: GridLines | null;
  readonly axesRect: Bounds | null;
  readonly frames: readonly SlideFrame[];
  readonly copyable: readonly string[];
  readonly links: readonly LinkBadge[];
}
const sameIds = (a: ReadonlySet<string>, b: ReadonlySet<string>): boolean => a.size === b.size && [...a].every((id) => b.has(id));
/** Toile de travail hors de la page ; null hors d'un navigateur. */
const browserLayer = (w: number, h: number): CanvasRenderingContext2D | null => {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c.getContext("2d");
};
/** Habillage que le Stylo laisse montré : aucune autre partie n'est permise. */
const isQuietOverlay = ({ center: _center, framesHidden: _hidden, frameMask: _mask, ...rest }: EditOverlay): boolean => isEmptyOverlay(rest);
/** OU33 : éléments de la page à partir desquels le contenu est gardé pendant un geste. Mesuré sans carte graphique, le cas où la
 *  copie coûte le plus : en 3840 × 2160 elle perd à 300 traits, fait jeu égal à 600 et gagne à 1 500 ; en 1920 × 1080 elle gagne dès 600. */
const KEEP_MIN = 600;
/** OU33 : un geste est en cours (objets tenus, copie glissée, forme tracée, rectangle de sélection), pas un simple cadre au repos ni la
 *  gomme, qui masque un élément de plus à chaque touche. */
const isGesture = (o: EditOverlay): boolean => o.ghosts.length > 0 || o.shapes.length > 0 || o.band !== null;
const quietKey = (o: EditOverlay): string => JSON.stringify([o.center ?? null, o.framesHidden === true, o.frameMask ?? null]);

export const SELECTION_COLOR = "#1e3a8a";
export const BAND_FILL = "rgba(30, 58, 138, 0.08)";
export const HANDLE_FILL = "#ffffff";

/** Huit poignées d'un cadre : carrés `HANDLE_PX` à `px` unités par pixel écran, remplis puis tracés avec le style courant. */
function paintHandles(ctx: CanvasRenderingContext2D, frame: Bounds, px: number): void {
  ctx.fillStyle = HANDLE_FILL;
  const half = (HANDLE_PX / 2) * px;
  for (const h of handlesOf(frame)) {
    ctx.beginPath();
    ctx.rect(h.x - half, h.y - half, 2 * half, 2 * half);
    ctx.fill();
    ctx.stroke();
  }
}

/** Cadre d'une image pas encore décodée et d'un élément inconnu (U3, R16). */
export const PLACEHOLDER_FILL = "#e5e7eb";
export const PLACEHOLDER_STROKE = "#9ca3af";
/** OI68 (D14, D15, G13) : habillage d'un cadre, jetons de `docs/design/charte.md` ; peint en px d'écran, jamais à l'export. */
export const FRAME_EDGE = "#888888"; // --rf-gray-500
export const FRAME_PICKED = "#6044EB"; // --rf-violet-600
export const FRAME_MASK = "#F5F5F8"; // --rf-gray-50 : page voilée hors du cadre présenté (D25)
export const FRAME_NAME_COLOR = "#6B7280"; // --rf-text-muted-aa
export const FRAME_CLASH = "#E74C3C"; // --rf-danger
/** Pile des autres textes du canevas (`textFont`) : Inter n'est pas chargée, seule elle retombait sur une police à empattements. */
export const FRAME_NAME_FONT = `500 14px ${TEXT_FONT_FAMILY}`;
/** Écart entre le nom et le bord haut du cadre, en px d'écran. */
const FRAME_NAME_GAP = 6;
/** Hauteur, au-dessus d'un cadre, où son nom se peint (écart et ligne de 14 px, jambages compris). */
const FRAME_NAME_BAND = 30;
export const UNKNOWN_LABEL = "élément non pris en charge";
/** Voile hors du cadre de rognage (C5, I28). */
export const CROP_VEIL = "rgba(15, 23, 42, 0.5)";
/** C12 (PF14) : fond de page pas encore rendu (gris clair), et libellé d'un fond PDF illisible. */
export const BACKDROP_PLACEHOLDER = "#f1f5f9";
export const BACKDROP_UNREADABLE_LABEL = "page PDF illisible";

/** Cadre gris de la boîte locale (0, 0)-(w, h), avec un libellé pour un élément inconnu. */
const SHAPES = new WeakMap<ImageEffects, { readonly bw: number; readonly bh: number; readonly shape: ImageShape }>();
/** `imageShape` mémoïsé par objet d'effets et boîte : rien d'alloué à chaque image dessinée. */
function shapeOf(e: ImageEffects, bw: number, bh: number): ImageShape {
  const hit = SHAPES.get(e);
  if (hit !== undefined && hit.bw === bw && hit.bh === bh) return hit.shape;
  const shape = imageShape(e, bw, bh);
  SHAPES.set(e, { bw, bh, shape });
  return shape;
}

function paintPlaceholder(ctx: CanvasRenderingContext2D, w: number, h: number, label: string | null): void {
  ctx.fillStyle = PLACEHOLDER_FILL;
  ctx.fillRect(0, 0, w, h);
  ctx.beginPath();
  ctx.rect(0, 0, w, h);
  ctx.strokeStyle = PLACEHOLDER_STROKE;
  ctx.lineWidth = 1;
  ctx.stroke();
  if (label !== null) {
    ctx.font = textFont(16);
    ctx.fillStyle = PLACEHOLDER_STROKE;
    ctx.textBaseline = "top";
    ctx.fillText(label, 8, 8);
  }
}

/** C14 (M20) : carte d'un son, barre d'avancement, badge « lecture ». */
export const AUDIO_CARD_FILL = "#f1f5f9";
export const AUDIO_CARD_LABEL = "Son";
export const MEDIA_PROGRESS_COLOR = "#1e3a8a";
export const MEDIA_BADGE_FILL = "rgba(15, 23, 42, 0.6)";
const AUDIO_CARD_TEXT = "#0f172a";
const MEDIA_BAR_HEIGHT = 6;
const MEDIA_BADGE_MARGIN = 8;

/** Boîte (0, 0)-(w, h) d'un média : image du lecteur, sinon poster, sinon cadre gris ; un son : sa carte. */
function paintMedia(
  ctx: CanvasRenderingContext2D,
  m: MediaData,
  frame: CanvasImageSource | null,
  progress: { readonly time: number; readonly playing: boolean } | null,
  images: ImageSource | null,
  name: string | null,
  badge: boolean,
): void {
  if (m.mediaType === "audio") {
    ctx.fillStyle = AUDIO_CARD_FILL;
    ctx.fillRect(0, 0, m.w, m.h);
    ctx.font = textFont(16);
    ctx.fillStyle = AUDIO_CARD_TEXT;
    ctx.textBaseline = "top";
    ctx.fillText(name ?? AUDIO_CARD_LABEL, 8, 8);
    if (progress !== null) {
      const end = m.trimEnd ?? m.duration;
      const span = end - m.trimStart;
      const ratio = span > 0 ? Math.min(1, Math.max(0, (progress.time - m.trimStart) / span)) : 0;
      ctx.fillStyle = MEDIA_PROGRESS_COLOR;
      ctx.fillRect(0, m.h - MEDIA_BAR_HEIGHT, m.w * ratio, MEDIA_BAR_HEIGHT);
    }
  } else {
    const bmp = frame ?? (m.poster !== null ? (images?.bitmap(m.poster) ?? null) : null);
    if (bmp !== null) ctx.drawImage(bmp, 0, 0, m.w, m.h);
    else paintPlaceholder(ctx, m.w, m.h, null);
  }
  if (badge && progress?.playing !== true) {
    const s = Math.min(m.w, m.h) / 6;
    const x = MEDIA_BADGE_MARGIN;
    const y = m.h - MEDIA_BADGE_MARGIN - s;
    ctx.fillStyle = MEDIA_BADGE_FILL;
    ctx.fillRect(x, y, s, s);
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.moveTo(x + s * 0.3, y + s * 0.2);
    ctx.lineTo(x + s * 0.3, y + s * 0.8);
    ctx.lineTo(x + s * 0.8, y + s * 0.5);
    ctx.closePath();
    ctx.fill();
  }
}

/** C15 (X25) : carte d'un objet 3D sans image (instantané absent ou pas encore décodé). */
export const MODEL3D_CARD_LABEL = "Modèle 3D";

/** Boîte (0, 0)-(w, h) d'un objet 3D : image du rendu partagé, sinon instantané, sinon carte « Objet 3D » + nom.
 *  Même boîte pour l'image vivante et l'instantané : pas de saut au relâché. `shadow` (OT89) : l'image déborde pour son ombre. */
function paintModel3d(
  ctx: CanvasRenderingContext2D,
  m: Model3dData,
  frame: CanvasImageSource | null,
  images: ImageSource | null,
  name: string | null,
  shadow: boolean,
): void {
  const bmp = frame ?? (m.snapshot !== null ? (images?.bitmap(m.snapshot) ?? null) : null);
  if (bmp !== null) {
    const k = shadow ? 1 + SHADOW_MARGIN : 1;
    ctx.drawImage(bmp, 0, 0, m.w * k, m.h * k);
    return;
  }
  paintPlaceholder(ctx, m.w, m.h, MODEL3D_CARD_LABEL);
  if (name !== null) {
    ctx.font = textFont(16);
    ctx.fillStyle = PLACEHOLDER_STROKE;
    ctx.textBaseline = "top";
    ctx.fillText(name, 8, 30);
  }
}

/** Quart d'angle arrondi : la quadratique (x0, y0) → (qx, qy) → (x, y) en cubique exacte (`RecordingContext2D`, l'export
 *  vectoriel, ne connaît pas `quadraticCurveTo`). */
function corner(ctx: CanvasRenderingContext2D, x0: number, y0: number, qx: number, qy: number, x: number, y: number): void {
  const k = 2 / 3;
  ctx.bezierCurveTo(x0 + k * (qx - x0), y0 + k * (qy - y0), x + k * (qx - x), y + k * (qy - y), x, y);
}

/** Avant-dernier point du chemin aplati : d'où arrive le dernier segment (la pointe de fin s'y oriente). */
function headFrom(pts: readonly (readonly [number, number])[], curve: boolean): readonly [number, number] {
  const flat = flattenPath(pts, curve);
  return flat[flat.length - 2] ?? [0, 0];
}

/** Second point du chemin aplati : où part le premier segment (la pointe de début s'y oriente). */
function headSecond(pts: readonly (readonly [number, number])[], curve: boolean): readonly [number, number] {
  const flat = flattenPath(pts, curve);
  return flat[1] ?? [0, 0];
}

/** Chemin d'une forme dans son repère local (boîte (0, 0)-(w, h) ou segment (0, 0)-(w, h)) ; `round` (OG11) : rectangle
 *  aux angles arrondis en Bézier (jamais `roundRect`), rayon `cornerRadius`. */
export function traceShape(ctx: CanvasRenderingContext2D, s: ShapeData, width: number, round = false, look?: Look, noHead = false): void {
  ctx.beginPath();
  if (s.shape === "rect" && round) {
    const { w, h } = s;
    const r = cornerRadius(w, h);
    ctx.moveTo(r, 0);
    ctx.lineTo(w - r, 0);
    corner(ctx, w - r, 0, w, 0, w, r);
    ctx.lineTo(w, h - r);
    corner(ctx, w, h - r, w, h, w - r, h);
    ctx.lineTo(r, h);
    corner(ctx, r, h, 0, h, 0, h - r);
    ctx.lineTo(0, r);
    corner(ctx, 0, r, 0, 0, r, 0);
    ctx.closePath();
  } else if (s.shape === "rect") {
    ctx.rect(0, 0, s.w, s.h);
  } else if (s.shape === "ellipse") {
    ctx.ellipse(s.w / 2, s.h / 2, s.w / 2, s.h / 2, 0, 0, Math.PI * 2);
  } else if (s.shape === "diamond") {
    ctx.moveTo(s.w / 2, 0);
    ctx.lineTo(s.w, s.h / 2);
    ctx.lineTo(s.w / 2, s.h);
    ctx.lineTo(0, s.h / 2);
    ctx.closePath();
  } else {
    // OG12 : chemin à points intérieurs (polyligne) ou courbe (Bézier de Catmull-Rom) ; jamais `quadraticCurveTo`.
    const g = lineGeomOf(s, look);
    const pts = linePath(s.w, s.h, g.inner);
    ctx.moveTo(0, 0);
    if (g.curve && pts.length > 2) for (const [, c1, c2, p] of catmullRom(pts)) ctx.bezierCurveTo(c1[0], c1[1], c2[0], c2[1], p[0], p[1]);
    else for (const p of pts.slice(1)) ctx.lineTo(p[0], p[1]);
    if (g.closed === true) ctx.closePath();
    const [fx, fy] = headFrom(pts, g.curve);
    const head = s.shape === "arrow" && !noHead ? headWings(s.w, s.h, fx, fy, width) : null;
    if (head) {
      ctx.moveTo(head[0], head[1]);
      ctx.lineTo(s.w, s.h);
      ctx.lineTo(head[2], head[3]);
    }
  }
}

/** Pointe (OG11, lot 2) : trace le chemin de la pointe dont la pointe est `(tipX, tipY)`, fût venant de `(fromX, fromY)`
 *  (ailes de `arrowWings`) ; `triangle` est rempli (de `color` s'il est donné). Le trait reste à l'appelant. `none` ou
 *  pointe dégénérée : rien n'est tracé, faux. */
export function arrowhead(
  ctx: CanvasRenderingContext2D, kind: Arrowhead, tipX: number, tipY: number, fromX: number, fromY: number, width: number, color?: string,
): boolean {
  if (kind === "bar") {
    const l = Math.max(12, 3 * width) / 2;
    const d = Math.hypot(tipX - fromX, tipY - fromY) || 1;
    const nx = -(tipY - fromY) / d;
    const ny = (tipX - fromX) / d;
    ctx.beginPath();
    ctx.moveTo(tipX + nx * l, tipY + ny * l);
    ctx.lineTo(tipX - nx * l, tipY - ny * l);
    return true;
  }
  if (kind === "circle" || kind === "circle_outline") {
    const r = Math.max(4, 1.5 * width);
    const d = Math.hypot(tipX - fromX, tipY - fromY) || 1;
    ctx.beginPath();
    ctx.arc(tipX - ((tipX - fromX) / d) * r, tipY - ((tipY - fromY) / d) * r, r, 0, Math.PI * 2);
    if (kind === "circle") {
      if (color !== undefined) ctx.fillStyle = color;
      ctx.fill();
    }
    return true;
  }
  if (kind === "diamond" || kind === "diamond_outline") {
    ctx.beginPath();
    diamondHead(tipX, tipY, fromX, fromY, width).forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.closePath();
    if (kind === "diamond") {
      if (color !== undefined) ctx.fillStyle = color;
      ctx.fill();
    }
    return true;
  }
  const head = kind === "none" ? null : headWings(tipX, tipY, fromX, fromY, width);
  if (!head) return false;
  ctx.beginPath();
  ctx.moveTo(head[0], head[1]);
  ctx.lineTo(tipX, tipY);
  ctx.lineTo(head[2], head[3]);
  if (kind === "arrow") return true;
  ctx.closePath();
  if (kind === "triangle") {
    if (color !== undefined) ctx.fillStyle = color;
    ctx.fill();
  }
  return true;
}

/** Forme dans son repère local (OG11) : tracé roughjs si `roughness` > 0 (graine `look.seed`, sinon `seed`) ; sinon le
 *  tracé net, tirets et angles seulement s'ils sont demandés — aspect absent ou neutre : les appels d'avant OG11, à
 *  l'identique (`ARCHITECTE_RECT_MAIN`). L'opacité est posée par l'appelant, dans le save/restore de l'élément.
 *  OT90 : une forme en relief se peint par `relief.ts` ; `at` : sa matrice dans la page, la partie voulue, les copies d'écran. */
export function paintShape(ctx: CanvasRenderingContext2D, s: ShapeData, style: StrokeStyle, look?: Look, seed?: number, memo?: SketchMemo, at?: { readonly m: Matrix; readonly part: ReliefPart; readonly sprites: ReliefSprites | null; readonly face?: ReliefFace | null }): void {
  const relief = reliefOf(s, look);
  if (relief !== null) {
    const m = at?.m ?? IDENTITY_MATRIX;
    const part = at?.part ?? "all";
    if (at?.sprites) at.sprites.paint(ctx, s, style, look, relief, m, part, at.face);
    else paintRelief(ctx, s, style, look, relief, m, part, at?.face);
    return;
  }
  if (roughnessOf(look) > 0 || hatched(s, look)) {
    sketchShape(ctx, s, style, look ?? {}, look?.seed ?? seed ?? 0, memo);
    return;
  }
  const dash = dashOf(strokeKindOf(look), style.width);
  const startKind = startArrowheadOf(look);
  const endKind = endArrowheadOf(look);
  if (s.shape === "arrow" && (startKind !== "none" || endKind !== "arrow" || dash.length > 0)) {
    // Pointes personnalisées ou trait en tirets : le fût seul (tirets compris), puis chaque pointe à part, pleine (ou pointillés resserrés).
    traceShape(ctx, s, style.width, false, look, true);
    strokeWith(ctx, style, dash);
    const wd = wingDashOf(strokeKindOf(look), style.width);
    const g = lineGeomOf(s, look);
    const pts = linePath(s.w, s.h, g.inner);
    const [pfx, pfy] = headFrom(pts, g.curve);
    const [psx, psy] = headSecond(pts, g.curve);
    for (const [k, tx, ty, fx, fy] of [[endKind, s.w, s.h, pfx, pfy], [startKind, 0, 0, psx, psy]] as const) {
      if (k === "none") continue;
      if (arrowhead(ctx, k, tx, ty, fx, fy, style.width, style.color)) strokeWith(ctx, style, wd);
    }
    return;
  }
  traceShape(ctx, s, style.width, roundnessOf(look) === "round", look);
  const g = s.gradient === undefined || s.fill === null || !isFillable(s) ? null : decodeGradient(s.gradient);
  if (s.fill !== null && isFillable(s) && (g === null || !paintGradient(ctx, g, gradientFrame(s)))) {
    ctx.fillStyle = s.fill;
    ctx.fill();
  }
  strokeWith(ctx, style, dash, g !== null && isImportedHairline(g, style) ? gradientStroke(ctx, g, gradientFrame(s)) ?? undefined : undefined);
}

/** OH68 : une forme à dégradé importée sans contour source porte un contour de la couleur de son premier arrêt (le cœur
 *  refuse une largeur 0). Ce contour se fond dans le dégradé en étant tracé avec lui ; un contour réel, d'une autre
 *  couleur, garde la sienne. Limite : un contour source de la couleur exacte du premier arrêt se fond aussi. */
function isImportedHairline(g: Gradient, style: StrokeStyle): boolean {
  const first = g.stops[0]?.color;
  return first !== undefined && first.trim().toLowerCase() === style.color.trim().toLowerCase();
}

/** Le dégradé en repère local de la forme, pour le trait (le trait se pose hors du `transform` du remplissage, qui
 *  déformerait la plume) : points et centres passés par boîte × m, rayons × √|det|. Exact au linéaire ; au radial sous
 *  une boîte non uniforme, approché, sans conséquence sur un contour de largeur minimale. Nul si non peignable. */
function gradientStroke(ctx: CanvasRenderingContext2D, g: Gradient, frame: Matrix): CanvasGradient | null {
  if (invertMatrix(g.m) === null || invertMatrix(frame) === null) return null;
  if (g.kind === "linear" && g.x0 === g.x1 && g.y0 === g.y1) return null;
  const t = composeMatrix(frame, g.m);
  const [x0, y0] = applyMatrix(t, g.x0, g.y0);
  const [x1, y1] = applyMatrix(t, g.x1, g.y1);
  const k = Math.sqrt(Math.abs(t[0] * t[3] - t[1] * t[2]));
  return makeGradient(ctx, g, x0, y0, x1, y1, k);
}

/** Dégradé canvas de `g` pour les points donnés, rayons × `k`, arrêts posés. */
function makeGradient(ctx: CanvasRenderingContext2D, g: Gradient, x0: number, y0: number, x1: number, y1: number, k: number): CanvasGradient {
  const grad = g.kind === "linear" ? ctx.createLinearGradient(x0, y0, x1, y1) : ctx.createRadialGradient(x0, y0, g.r0 * k, x1, y1, g.r1 * k);
  for (const st of g.stops) grad.addColorStop(st.offset, st.color);
  return grad;
}

/** OH68 (D22) : remplit le chemin courant d'un dégradé (découpe, repère boîte × m, rectangle couvrant). Faux : rien
 *  peint (matrice ou boîte non inversible, linéaire de longueur nulle), l'appelant remplit en `fill`. */
export function paintGradient(ctx: CanvasRenderingContext2D, g: Gradient, frame: Matrix): boolean {
  const im = invertMatrix(g.m);
  if (im === null || invertMatrix(frame) === null) return false;
  if (g.kind === "linear" && g.x0 === g.x1 && g.y0 === g.y1) return false;
  const cs = ([[0, 0], [1, 0], [0, 1], [1, 1]] as const).map(([u, v]) => applyMatrix(im, u, v));
  const xs = cs.map((c) => c[0]);
  const ys = cs.map((c) => c[1]);
  const t = composeMatrix(frame, g.m);
  ctx.save();
  ctx.clip();
  ctx.transform(t[0], t[1], t[2], t[3], t[4], t[5]);
  ctx.fillStyle = makeGradient(ctx, g, g.x0, g.y0, g.x1, g.y1, 1);
  const x0 = Math.min(...xs);
  const y0 = Math.min(...ys);
  ctx.fillRect(x0, y0, Math.max(...xs) - x0, Math.max(...ys) - y0);
  ctx.restore();
  return true;
}

/** Opacité d'un aspect (0..100) appliquée au contexte ; 100 (neutre) : aucun appel. */
function applyOpacity(ctx: CanvasRenderingContext2D, look: Look | undefined): void {
  const o = opacityOf(look);
  if (o < 100) ctx.globalAlpha *= Math.max(0, o) / 100;
}

/** Boîtes de texte d'un tableau déjà calculées (OJ39), par tableau lu : un même tableau lu rend les mêmes boîtes. */
const textBoxes = new WeakMap<TableData, readonly CellTextBox[]>();
function boxesOf(t: TableData): readonly CellTextBox[] {
  let boxes = textBoxes.get(t);
  if (boxes === undefined) {
    boxes = cellTextBoxes(t);
    textBoxes.set(t, boxes);
  }
  return boxes;
}

/** Texte des cases (B1, D15) : chaque boîte découpée à sa boîte intérieure, lignes posées au cadre aligné
 *  (`cellTextFrame`) et décalées par `lineShift` (dans `paintText`). Même peintre pour l'écran, l'image et le PDF. */
export function paintCellTexts(ctx: CanvasRenderingContext2D, t: TableData, boxes: readonly CellTextBox[], lines: readonly (readonly RichLine[])[]): void {
  boxes.forEach((b, i) => {
    const ls = lines[i] ?? [];
    const at = cellOf(t, b);
    const f = at === null ? { x: b.x, y: b.y, w: b.w, ha: "left" as const } : cellTextFrame(t, at, richBoxHeight(ls), b);
    ctx.save();
    ctx.beginPath();
    ctx.rect(b.x, b.y, b.w, b.h);
    ctx.clip();
    ctx.transform(1, 0, 0, 1, f.x, f.y);
    paintText(ctx, ls, t.color, f.w, f.ha);
    ctx.restore();
  });
}

/** Décalage de ligne de base d'un segment plus petit que sa ligne, position et épaisseur du souligné (HC7-5). */
export const BASELINE_SHIFT = 0.8;
export const UNDERLINE_OFFSET = 0.92;

/**
 * Texte (D14, CL4-4, C7, C10a ; élément `text` et cellules de tableau) : mêmes lignes que la hauteur de boîte mesurée par l'outil (`layoutRich`) ; un fillText par
 * segment ; une ligne d'une seule taille est dessinée comme au socle (même police, `y` = haut de la ligne).
 */
export function paintText(ctx: CanvasRenderingContext2D, lines: readonly RichLine[], color: string, boxWidth = 0, align: TextAlign = "left"): void {
  ctx.textBaseline = "top";
  for (const line of lines) {
    // Alignement (OG11, lot 2 ; D15) : décalage de la ligne entière dans la boîte, seul calcul (`lineShift`, lu aussi par `offsetAt`).
    const dx = lineShift(line, boxWidth, align);
    // Le socle émettait fillText("") pour une ligne vide : conservé (compatibilité S3).
    if (line.segments.length === 0) {
      ctx.font = textFont(line.size);
      ctx.fillStyle = color;
      ctx.fillText("", 0, line.top);
    }
    for (const s of line.segments) {
      const st = s.style;
      const y0 = st.size === line.size ? line.top : line.top + (line.size - st.size) * BASELINE_SHIFT;
      // OH46 (#7) : exposant ou indice dessiné à `shownSize`, posé sur la ligne de base nominale du segment, puis monté
      // ou descendu d'un multiple de la taille nominale ; la ligne garde sa hauteur nominale (`toLine`).
      const shown = shownSize(st);
      const y = st.script === null ? y0 : y0 + (st.size - shown) * BASELINE_SHIFT + (st.script === "super" ? -SUPER_RISE : SUB_DROP) * st.size;
      ctx.font = textFont(shown, faceOf(st));
      // Couleur de l'élément d'abord : le canvas ignore une couleur qu'il ne sait pas lire (T15 accepte tout nom de 3 à
      // 20 lettres), et `st.color ?? color` laisserait alors celle d'avant (fond de page, segment précédent).
      ctx.fillStyle = color;
      if (st.color !== null) ctx.fillStyle = st.color;
      ctx.fillText(s.text, s.x + dx, y);
      if (st.underline) ctx.fillRect(s.x + dx, y + shown * UNDERLINE_OFFSET, s.width, shown / 16);
    }
  }
}

export class Canvas2DRenderer implements Renderer {
  private cachedPage: string | null = null;
  private readonly paths = new Map<string, Path2D | null>();
  /** Tracés roughjs par id (clé : forme, taille, remplissage, couleur, épaisseur, aspect, graine), invalidés comme `paths`. */
  private readonly sketches = new Map<string, SketchPlan>();
  /** Lignes des textes par id (clé : taille, largeur de boîte, segments), invalidées par `Change` comme `paths`. */
  /** OG33 : lignes du texte de forme, par forme. */
  private readonly labelLines = new Map<string, { readonly key: string; readonly lines: readonly RichLine[] }>();
  private readonly textLines = new Map<string, { readonly key: string; readonly lines: readonly RichLine[] }>();
  /** Tableaux glissés (fantômes), lus une fois par id jusqu'au prochain `Change`. */
  private readonly ghostTables = new Map<string, ElementView>();
  /** Lignes du texte des cellules, par tableau (B1) : même cache et même invalidation que `textLines`. */
  private readonly cellLines = new Map<string, { readonly head: string; readonly key: string; readonly boxes: readonly CellTextBox[]; readonly lines: readonly (readonly RichLine[])[] }>();
  /** OS11 (U3-3) : boîte (monde) des traits vus par la loupe, jetée avec leur tracé (`invalidate`). */
  private readonly strokeBoxes = new Map<string, Bounds | null>();
  /** Lignes de grille gardées (E3) : recalculées sur page, zoom, `resize`, sortie du rectangle gardé ou `Change`. */
  private readonly gridCache = new GridLinesCache((page, rect, minStep, minDotStep) => this.computeGrid(page, rect, minStep, minDotStep));
  /** Aperçu de l'éditeur de grille (DAE1) : sur sa page, sa grille remplace celle du document ; servi par le même cache. */
  private gridPreview: GridPreview | null = null;
  /** OK25 (D7) : lignes des zones quadrillées, et vue de la peinture en cours (écran ou export) qu'elles lisent. */
  private readonly zoneCache = new ZoneLinesCache((g, m, w, h, step, dot) => this.source.zoneLines?.(g, m, w, h, step, dot) ?? null);
  private zoneView: ZonePaintView | null = null;
  /** Aperçu d'une image (C5, DAI4) : ses réglages et sa matrice remplacent ceux du document pour son élément. */
  private imagePreview: ImagePreview | null = null;
  /** Zoom du dernier `drawScene` : traits du cadre de rognage à 1 px écran. */
  private zoom = 1;
  /** OT90 : copies d'écran des formes en relief ; null à l'export, qui reçoit le vrai dessin. */
  private readonly reliefs: ReliefSprites | null;
  private readonly makePath: () => Path2D;
  private readonly images: ImageSource | null;
  /** OT91 : `PageView.plainNotes` du contenu en cours de dessin. */
  private plainNotes: ReadonlySet<string> | null = null;
  private readonly media: MediaFrames | null;
  private readonly models: ModelFrames | null;
  private readonly webHoles: WebHoles | null;
  private readonly assetName: ((asset: string) => string | null) | null;
  private readonly forExport: boolean;
  private readonly backdrop: BackdropPainter | null;
  private readonly onBackdrop: ((s: BackdropState) => void) | null;
  /** Fond du dernier drawScene, repeint par l'aperçu de gomme partielle (D20). */
  private background = PAGE_BACKGROUND;
  /** Cadre de la dernière scène (DA4) : l'aperçu de gomme le relit ; null en Infini. */
  private frame: PageRect | null = { x0: 0, y0: 0, x1: PAGE_WIDTH, y1: PAGE_HEIGHT };

  /** Fond que le canvas a retenu au dernier `drawScene` (écriture normalisée par le navigateur). */
  get pageColor(): string {
    return this.background;
  }
  private sx = 1;
  private sy = 1;
  /** Hauteur CSS retenue par `resize` : le fond de page va jusqu'à son bas. */
  private cssHeight = 0;
  /** Largeur CSS et devicePixelRatio retenus par `resize` : partie visible et épaisseur de la grille (C9). */
  private cssWidth = 0;
  private dpr = 1;
  private readonly transparent: boolean;
  /** OI68 (DA2) : centres des boîtes des éléments, relus du document seulement quand sa version change. */
  private centres: { version: number; byId: Map<string, readonly [number, number] | null> } | null = null;
  private readonly fonts: FontGate | null;
  /**
   * OJ81 : dernière scène peinte en entier, quand rien n'y est peint au-dessus des éléments, sauf `above` (OR91) ; null sinon
   * (habillage d'édition, grille au-dessus). Un trait écrit ensuite au-dessus s'y peint seul (`appendStrokes`).
   */
  private painted: { readonly key: string; readonly ids: Set<string>; readonly above: Above } | null = null;
  /** OS11 : contenu de la dernière scène, sous le calque ; `image` : sa copie, dès la deuxième scène qui ne diffère que par le
   *  calque (OU33 : dès la première d'un geste). Jeté par tout ce qui change le contenu : écriture, arrivée (`repaint`), taille,
   *  aperçu de grille ou d'image ; un média qui avance n'y repeint que sa boîte. */
  private kept: { readonly key: string; readonly ids: readonly string[]; readonly hidden: ReadonlySet<string>; readonly content: SceneContent; readonly quiet: boolean; readonly image: CanvasRenderingContext2D | null } | null = null;
  /** OU33 : `sceneKey` de la dernière scène entière, gardée après une écriture (page et vue n'ont pas bougé) ; null après un redessin demandé. */
  private lastView: string | null = null;
  private readonly makeLayer: (w: number, h: number) => CanvasRenderingContext2D | null;
  /** OS11 (E1-2) : éléments liés de la dernière scène entière ; un trait peint seul n'a jamais de lien. */
  private linked: { readonly page: string; readonly ids: readonly string[] } | null = null;
  /** OJ81 : ids écrits depuis la dernière scène (tous neufs tant que `painted` tient). */
  private fresh = new Set<string>();
  /** OS73 : un lecteur de média a avancé depuis la dernière scène. */
  private mediaDirty = false;
  /** OS73 : médias de la dernière scène entière, et boîtes des traits sans lien ni badge, gardées comme leurs tracés. */
  private mediaIds: readonly string[] = [];
  private readonly plainBoxes = new Map<string, Bounds | null>();

  private readonly trials: () => RenderTrials;
  private readonly swapScene: ((alpha: boolean) => CanvasRenderingContext2D | null) | null;
  /** OS17 (B3) : la toile de scène courante garde son alpha. */
  private sceneAlpha = true;
  /** OS17 (B1) : boîte (px du tampon) de ce que la toile vive porte ; `null` : vide ; `"all"` : inconnue. */
  private liveBox: LiveBox | "all" | null = "all";

  constructor(
    private scene: CanvasRenderingContext2D,
    /** Canvas d'interaction ; null quand WebGL2 le dessine (échelon 4, `webgl2.ts`). */
    private readonly live: CanvasRenderingContext2D | null,
    private readonly source: SceneSource,
    opts: Canvas2DOptions = {},
  ) {
    this.makePath = opts.makePath ?? (() => new Path2D());
    this.makeLayer = opts.makeLayer ?? browserLayer;
    this.trials = opts.trials ?? (() => NO_TRIALS);
    this.swapScene = opts.swapScene ?? null;
    this.images = opts.images ?? null;
    this.media = opts.media ?? null;
    this.models = opts.models ?? null;
    this.webHoles = opts.forExport === true ? null : (opts.webHoles ?? null);
    this.assetName = opts.assetName ?? null;
    this.forExport = opts.forExport === true;
    this.reliefs = this.forExport ? null : new ReliefSprites(this.makeLayer);
    this.backdrop = opts.backdrop ?? null;
    this.onBackdrop = opts.onBackdrop ?? null;
    this.transparent = opts.transparent === true;
    this.fonts = opts.fonts ?? null;
  }

  resize(width: number, height: number, dpr: number): void {
    const w = Math.max(1, Math.round(width * dpr));
    const h = Math.max(1, Math.round(height * dpr));
    for (const ctx of [this.scene, this.live]) {
      if (!ctx) continue;
      if (ctx.canvas.width !== w) ctx.canvas.width = w;
      if (ctx.canvas.height !== h) ctx.canvas.height = h;
    }
    this.cssHeight = height;
    this.cssWidth = width;
    this.dpr = dpr;
    this.sx = width > 0 ? w / width : dpr;
    this.sy = height > 0 ? h / height : dpr;
    this.gridCache.clear();
    this.painted = null;
    this.liveBox = "all";
    this.dropKept();
  }

  /** OS17 (B3) : toile sans alpha tant qu'aucun cadre web ne vit sur la page (un trou de scène doit laisser voir). */
  private fitSceneAlpha(page: PageView): void {
    if (this.swapScene === null || this.transparent) return;
    const alpha = !this.trials().opaqueScene || page.elementIds.some((id) => this.webHoles?.live(id) === true);
    if (alpha === this.sceneAlpha) return;
    const next = this.swapScene(alpha);
    if (next === null) return;
    next.canvas.width = this.scene.canvas.width;
    next.canvas.height = this.scene.canvas.height;
    this.scene = next;
    this.sceneAlpha = alpha;
    this.painted = null;
    this.dropKept();
  }

  colorAt(x: number, y: number): string | null {
    const px = Math.round(x * this.sx);
    const py = Math.round(y * this.sy);
    const { width, height } = this.scene.canvas;
    if (!(px >= 0 && py >= 0 && px < width && py < height)) return null;
    const d = this.scene.getImageData(px, py, 1, 1).data;
    if ((d[3] ?? 0) === 0) return null;
    return `#${[d[0], d[1], d[2]].map((v) => (v ?? 0).toString(16).padStart(2, "0")).join("")}`;
  }

  drawScene(page: PageView, camera: Camera, hidden: ReadonlySet<string>, overlay: EditOverlay = EMPTY_OVERLAY): void {
    this.fitSceneAlpha(page);
    const media = this.mediaDirty;
    this.mediaDirty = false;
    const appended = this.appendStrokes(page, camera, hidden, overlay);
    // OS73 : un média qui avance ne repeint que sa boîte, sauf si une écriture n'a pas pu se peindre seule.
    if (!media && appended) return;
    if (media && (appended || this.fresh.size === 0) && this.repaintMediaBoxes(page, camera, hidden, overlay)) return;
    // OS15 (E3-9) : les contours et les lignes de la page quittée sont rendus (mémoire native) ; refaits au retour.
    if (page.id !== this.cachedPage) {
      for (const cache of [this.paths, this.strokeBoxes, this.plainBoxes, this.sketches, this.labelLines, this.textLines, this.cellLines]) cache.clear();
      this.cachedPage = page.id;
    }
    // Scène en cours : tant qu'elle n'est pas finie, aucun trait ne s'y peint seul (une exception la laisserait à moitié peinte).
    this.painted = null;
    const ctx = this.scene;
    const key = sceneKey(page, camera);
    const last = this.kept;
    const same = last !== null && last.key === key && last.ids === page.elementIds && sameIds(last.hidden, hidden);
    let content: SceneContent;
    let copies: readonly LinkBadge[];
    const keep = page.elementIds.length >= KEEP_MIN && this.trials().gesturePreview;
    const quiet = isQuietOverlay(overlay);
    if (keep && same && last.image !== null && last.image.isContextLost?.() !== true && (!media || this.refreshKeptMedia(last.image, page, camera, hidden))) {
      content = last.content;
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = "copy";
      ctx.drawImage(last.image.canvas, 0, 0);
      ctx.restore();
      this.setView(ctx, camera);
      copies = this.paintOver(ctx, page, camera, overlay, content);
    } else {
      this.dropKept();
      this.images?.beginScene?.(); // `data-pixels` ne compte que les images de cette scène (I33)
      content = this.paintUnder(ctx, page, camera, hidden);
      // Contenu gardé pour les images suivantes : dès la première d'un geste quand la vue ne bouge pas (OU33 : une seule scène
      // entière au début), sinon à la deuxième scène de suite qui ne diffère que par le calque.
      const next = !quiet && ((this.lastView === key && isGesture(overlay)) || (same && !last.quiet));
      this.kept = { key, ids: page.elementIds, hidden: new Set(hidden), content, quiet, image: keep && next ? this.copyOfScene(ctx) : null };
      this.lastView = key;
      copies = this.paintOver(ctx, page, camera, overlay, content);
      this.images?.endScene?.();
    }
    // Geste fini : la copie (la taille de la toile) n'est pas gardée en mémoire.
    if (quiet && this.kept?.image != null) this.dropKept();
    // OJ81 : rien n'est peint au-dessus des éléments → un trait écrit ensuite pourra s'y peindre seul.
    const above = content.grid?.above === true || (page.grid ?? this.source.page?.(page.id)?.grid ?? null)?.above === true;
    const bare = !above && hidden.size === 0;
    const clean = !this.forExport && this.gridPreview === null && this.imagePreview === null && quiet;
    this.painted = bare && clean ? { key, ids: new Set(page.elementIds), above: { key: quietKey(overlay), frames: content.frames, badges: [...content.links, ...copies] } } : null;
    this.fresh.clear();
  }

  /** OS11 (CL4-1 tenue) : ce qui est sous le calque d'édition : pourtour, fonds, grille du dessous, éléments. Ne dépend que de la
   *  page, de la vue et des masqués. */
  private paintUnder(ctx: CanvasRenderingContext2D, page: PageView, camera: Camera, hidden: ReadonlySet<string>, skip?: (id: string) => boolean): SceneContent {
    this.zoom = camera.zoom;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    // Blanc d'abord : le canvas ignore une couleur qu'il ne sait pas lire (un nom CSS accepté par le cœur) ; on retient
    // ce qu'il a vraiment accepté (relu normalisé), que l'aperçu de gomme repeint et que WebGL2 relit (`pageColor`).
    ctx.fillStyle = PAGE_BACKGROUND;
    ctx.fillStyle = page.background ?? PAGE_BACKGROUND;
    this.background = String(ctx.fillStyle);
    this.frame = frameOfView(page);
    // Infini (DA4) : le fond de page sur tout le tampon, aucun pourtour. Page : pourtour, puis la partie visible du cadre.
    if (this.transparent) ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    else if (this.frame === null) ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    else {
      ctx.fillStyle = SURROUND_COLOR;
      ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    }
    this.setView(ctx, camera);
    const rect = this.frame === null ? null : visiblePageRect(camera, this.cssWidth, this.cssHeight, this.frame);
    if (rect && !this.transparent) {
      ctx.fillStyle = this.background;
      ctx.fillRect(rect.x0, rect.y0, rect.x1 - rect.x0, rect.y1 - rect.y0);
    }
    // Fond de page (U6, C12 PF14) : sous la grille et sous les éléments (G11).
    const state = page.backdrop ? this.paintBackdrop(ctx, page.backdrop, camera) : "";
    this.zoneView = { camera, sx: this.sx, sy: this.sy, dpr: this.dpr, fill: this.background };
    this.onBackdrop?.(state);
    const grid = this.gridOf(page.id, camera);
    // OG73 (D13) : vues lues une fois ; les ensembles de cases se peignent d'abord, sous la grille, quel que soit leur rang.
    const views: [string, ElementView][] = [];
    for (const id of page.elementIds) {
      if (hidden.has(id) || skip?.(id) === true) continue;
      const el = this.source.element(id);
      if (el) views.push([id, el]);
    }
    for (const [, el] of views) if (isCellSet(el)) this.paintElement(ctx, el, null);
    if (grid && !grid.above) paintGrid(ctx, grid, camera, this.sx, this.sy, this.dpr);
    const axesRect = visibleGridRect(camera, this.cssWidth, this.cssHeight, this.frame);
    this.paintAxesOf(ctx, page, false, camera, this.sx, axesRect);
    const linked: string[] = [];
    const copyable: string[] = [];
    const frames = slideFramesOfViews(views.map(([, el]) => el));
    this.paintInOrder(ctx, views.map(([, el]) => this.withImagePreview(el)), frames);
    for (const [id, el] of views) {
      if (el.look?.link !== undefined) linked.push(id);
      if (el.look?.dragCopy === true) copyable.push(id);
    }
    this.linked = { page: page.id, ids: linked };
    this.mediaIds = views.filter(([, el]) => el.kind === "media").map(([id]) => id);
    return { grid, axesRect, frames, copyable, links: this.badgesOf(linked, linkBadgeBox, camera) };
  }

  /** Calque d'édition et habillage, par-dessus le contenu ; rend les badges « copie » peints. */
  private paintOver(ctx: CanvasRenderingContext2D, page: PageView, camera: Camera, overlay: EditOverlay, { grid, axesRect, frames, copyable, links }: SceneContent): readonly LinkBadge[] {
    this.paintOverlayContent(ctx, overlay);
    if (grid && grid.above) paintGrid(ctx, grid, camera, this.sx, this.sy, this.dpr);
    this.paintAxesOf(ctx, page, true, camera, this.sx, axesRect);
    this.paintOverlayChrome(ctx, overlay, camera.zoom);
    const copies = this.badgesOf([...new Set([...copyable, ...(overlay.copyBadges ?? [])])], copyBadgeBox, camera);
    this.paintBadges(ctx, links, paintLinkBadge);
    this.paintBadges(ctx, copies, paintCopyBadge); // OG23 (T11) : après les badges de lien
    this.paintMoveHandle(ctx, overlay, camera);
    this.paintRotateHandle(ctx, overlay, camera);
    this.paintFrameChrome(ctx, frames, overlay, camera);
    this.paintFrameMask(ctx, overlay, camera);
    return copies;
  }

  /** Copie de la scène telle qu'elle est ; null sans toile de travail (tests, contexte refusé). */
  private copyOfScene(ctx: CanvasRenderingContext2D): CanvasRenderingContext2D | null {
    const copy = this.forExport ? null : this.makeLayer(ctx.canvas.width, ctx.canvas.height);
    copy?.drawImage(ctx.canvas, 0, 0);
    return copy;
  }

  /** Oublie le contenu gardé et rend sa mémoire tout de suite. */
  private dropKept(): void {
    const image = this.kept?.image ?? null;
    this.kept = null;
    if (image !== null) image.canvas.width = image.canvas.height = 0;
  }

  /**
   * OJ81 : traits écrits depuis la dernière scène, peints seuls au-dessus d'elle, sans repeindre le reste (fond, fond PDF,
   * images, tous les traits : jusqu'à 150 ms au relâché d'un trait sur un tableau chargé et zoomé). Mêmes opérations que la
   * scène entière pour ces traits, qui y seraient peints en dernier. Faux (scène entière) dès que quoi que ce soit d'autre
   * a pu changer : vue, page, fonds, grille, masqués, habillage, taille, aperçus, redessin demandé, autre écriture.
   */
  private appendStrokes(page: PageView, camera: Camera, hidden: ReadonlySet<string>, overlay: EditOverlay): boolean {
    const last = this.painted;
    const fresh = this.fresh;
    if (last === null || fresh.size === 0 || hidden.size > 0) return false;
    const ids = page.elementIds;
    // Les ids de la scène (un Set garde l'ordre d'insertion), puis les neufs, en dernier.
    if (ids.length !== last.ids.size + fresh.size) return false;
    let i = 0;
    for (const id of last.ids) if (ids[i++] !== id) return false;
    if (!isQuietOverlay(overlay) || quietKey(overlay) !== last.above.key || sceneKey(page, camera) !== last.key) return false;
    const views: ElementView[] = [];
    for (; i < ids.length; i++) {
      const id = ids[i] ?? "";
      const el = fresh.has(id) ? this.source.element(id) : null;
      if (!appendableStroke(el) || !this.clearOfAbove(el.id, last.above, overlay, camera)) return false;
      views.push(el);
    }
    this.setView(this.scene, camera);
    for (const el of views) {
      this.paintClipped(this.scene, el, last.above.frames);
      last.ids.add(el.id);
    }
    fresh.clear();
    return true;
  }

  /**
   * OS73 (H8, L1-9, A5) : image suivante des médias de la page. La scène entière, découpée à leurs boîtes (au pixel entier du
   * tampon ; la découpe change le lissage des bords des traits qui la traversent, cadrage OS73 D7) : ce qui les recouvre est repeint dans l'ordre. Mêmes conditions qu'un trait peint
   * seul (`painted`) ; faux (scène entière) sinon. Un trait dont la boîte n'y touche pas n'est pas peint.
   */
  private repaintMediaBoxes(page: PageView, camera: Camera, hidden: ReadonlySet<string>, overlay: EditOverlay): boolean {
    const last = this.painted;
    const ids = page.elementIds;
    if (last === null || hidden.size > 0 || ids.length !== last.ids.size) return false;
    let i = 0;
    for (const id of last.ids) if (ids[i++] !== id) return false;
    if (!isQuietOverlay(overlay) || quietKey(overlay) !== last.above.key || sceneKey(page, camera) !== last.key) return false;
    // Une exception laisserait la scène à moitié peinte : la suivante est alors entière.
    this.painted = null;
    if (!this.inMediaBoxes(this.scene, camera, (skip) => this.paintOver(this.scene, page, camera, overlay, this.paintUnder(this.scene, page, camera, hidden, skip)))) return false;
    this.painted = last;
    return true;
  }

  /** OU33 : un média avance pendant un geste : ses boîtes sont repeintes dans la copie gardée, sans le calque ; faux : boîte inconnue. */
  private refreshKeptMedia(copy: CanvasRenderingContext2D, page: PageView, camera: Camera, hidden: ReadonlySet<string>): boolean {
    // Une exception viderait la copie : elle n'est rendue à `kept` qu'une fois repeinte.
    const kept = this.kept;
    this.kept = null;
    const done = this.inMediaBoxes(copy, camera, (skip) => this.paintUnder(copy, page, camera, hidden, skip));
    this.kept = kept;
    return done;
  }

  /** Appelle `paint` sous une découpe aux boîtes des médias de la dernière scène ; faux, sans rien peindre, si une boîte est inconnue. */
  private inMediaBoxes(ctx: CanvasRenderingContext2D, camera: Camera, paint: (skip: (id: string) => boolean) => void): boolean {
    const rects: (readonly [number, number, number, number])[] = [];
    const worlds: Bounds[] = [];
    for (const id of this.mediaIds) {
      const b = this.source.bounds?.([id]) ?? null;
      if (b === null) return false;
      const [ax, ay] = worldToScreen(camera, b.x0, b.y0);
      const [bx, by] = worldToScreen(camera, b.x1, b.y1);
      // Deux px de plus : bords lissés.
      const x0 = Math.max(0, Math.floor(ax * this.sx) - 2);
      const y0 = Math.max(0, Math.floor(ay * this.sy) - 2);
      const x1 = Math.min(ctx.canvas.width, Math.ceil(bx * this.sx) + 2);
      const y1 = Math.min(ctx.canvas.height, Math.ceil(by * this.sy) + 2);
      if (x1 <= x0 || y1 <= y0) continue;
      rects.push([x0, y0, x1 - x0, y1 - y0]);
      // Au moins la marge de la découpe, qui est en px du tampon.
      const near = 4 / (camera.zoom * Math.min(1, this.sx, this.sy));
      worlds.push({ x0: b.x0 - near, y0: b.y0 - near, x1: b.x1 + near, y1: b.y1 + near });
    }
    if (rects.length === 0) return true;
    const away = (b: Bounds | null): boolean => b !== null && worlds.every((w) => b.x1 < w.x0 || b.x0 > w.x1 || b.y1 < w.y0 || b.y0 > w.y1);
    // Un trait écarté n'est pas même lu (le cœur relit tout après une écriture). Un trait à lien ou « copie » est gardé :
    // son badge, posé à côté de lui, peut toucher la boîte.
    const skip = (id: string): boolean => {
      let box = this.plainBoxes.get(id);
      if (box === undefined) {
        if (!appendableStroke(this.source.element(id))) return false;
        this.plainBoxes.set(id, (box = this.source.bounds?.([id]) ?? null));
      }
      return away(box);
    };
    ctx.save();
    try {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.beginPath();
      for (const r of rects) ctx.rect(...r);
      ctx.clip();
      paint(skip);
      ctx.restore();
    } catch (e) {
      // La peinture interrompue a laissé des `save` ouverts : la largeur réécrite rend le contexte à neuf, sans découpe.
      const w = ctx.canvas.width;
      ctx.canvas.width = w;
      throw e;
    }
    return true;
  }

  /** OR91 (A4, A7) : le trait `id` ne touche rien de ce qui est peint au-dessus des éléments (px CSS, bords lissés compris). */
  private clearOfAbove(id: string, above: Above, o: EditOverlay, camera: Camera): boolean {
    const mask = o.framesHidden === true ? (o.frameMask ?? null) : null;
    const frames = o.framesHidden === true ? [] : above.frames;
    if (o.center === undefined && mask === null && frames.length === 0 && above.badges.length === 0) return true;
    const w = this.source.bounds?.([id]) ?? null;
    if (w === null) return false;
    const onScreen = (b: Bounds, pad: number): Bounds => {
      const [x0, y0] = worldToScreen(camera, b.x0, b.y0);
      const [x1, y1] = worldToScreen(camera, b.x1, b.y1);
      return { x0: x0 - pad, y0: y0 - pad, x1: x1 + pad, y1: y1 + pad };
    };
    const s = onScreen(w, 2);
    const apart = (b: Bounds): boolean => s.x1 < b.x0 || s.x0 > b.x1 || s.y1 < b.y0 || s.y0 > b.y1;
    const inside = (b: Bounds): boolean => s.x0 > b.x0 && s.x1 < b.x1 && s.y0 > b.y0 && s.y1 < b.y1;
    if (o.center !== undefined) {
      const { x, y } = o.center;
      if (!apart(onScreen({ x0: x, y0: y, x1: x, y1: y }, ORIGIN_RING_PX + 1))) return false;
    }
    if (mask !== null && !inside(onScreen(mask, -1))) return false;
    // Bord d'un cadre (1 px) et son nom, posé au-dessus du bord haut.
    const clear = (f: SlideFrame): boolean => {
      const edge = onScreen(f.rect, 1);
      return inside(onScreen(f.rect, -1)) || apart({ ...edge, y0: edge.y0 - FRAME_NAME_BAND });
    };
    return frames.every(clear) && above.badges.every((b) => apart({ x0: b.x, y0: b.y, x1: b.x + b.size, y1: b.y + b.size }));
  }

  linkedShown(): { readonly page: string; readonly ids: readonly string[] } | null {
    return this.linked;
  }

  /** OJ81 : la prochaine scène est peinte en entier (bitmap, tuile, image de média ou police arrivés hors du document). */
  repaint(): void {
    this.painted = null;
    this.lastView = null; // redemandé à chaque image (objet 3D) : pas de copie prise pour rien
    this.dropKept();
  }

  /** OS73 : la prochaine scène ne repeint que les boîtes des médias, quand rien d'autre n'a changé ; pendant un geste, dans la
   *  copie gardée (OU33, `refreshKeptMedia`). */
  repaintMedia(): void {
    this.mediaDirty = true;
  }

  /** Boîtes (px CSS) des badges de `ids` : lien (T18, déc. 38) ou « copie » (OG23, T11) ; aucune à l'export. */
  private badgesOf(ids: readonly string[], place: typeof linkBadgeBox, camera: Camera): LinkBadge[] {
    if (this.forExport) return [];
    return ids.flatMap((id) => {
      const b = this.source.bounds?.([id]) ?? null;
      return b === null ? [] : [place(b, camera, this.dpr)];
    });
  }

  /** Badges en px CSS au pixel de l'appareil, au-dessus du chrome. */
  private paintBadges(ctx: CanvasRenderingContext2D, badges: readonly LinkBadge[], paint: typeof paintLinkBadge): void {
    if (badges.length === 0) return;
    ctx.save();
    ctx.setTransform(this.sx, 0, 0, this.sy, 0, 0);
    for (const b of badges) paint(ctx, b, SELECTION_COLOR);
    ctx.restore();
  }

  /** OG23 (T11) : poignée « Déplacer » au-dessus du cadre de la sélection (rond de 24 px, icône Lucide `move`). */
  private paintMoveHandle(ctx: CanvasRenderingContext2D, o: EditOverlay, camera: Camera): void {
    if (this.forExport || o.move !== true || !o.frame || !o.handles) return;
    const [wx, wy] = moveHandlePoint(o.frame, camera.zoom);
    const [sx, sy] = worldToScreen(camera, wx, wy);
    ctx.save();
    ctx.setTransform(this.sx, 0, 0, this.sy, 0, 0);
    paintMoveHandle(ctx, sx, sy, SELECTION_COLOR);
    ctx.restore();
  }

  /** OG33 (lot 2b, choix 4) : poignée de rotation, 26 px écran sous le coin bas droit du cadre ; jamais à l'export. */
  private paintRotateHandle(ctx: CanvasRenderingContext2D, o: EditOverlay, camera: Camera): void {
    if (this.forExport || o.rotate !== true || !o.frame || !o.handles) return;
    const [wx, wy] = rotateHandlePoint(o.frame, camera.zoom);
    const [sx, sy] = worldToScreen(camera, wx, wy);
    ctx.save();
    ctx.setTransform(this.sx, 0, 0, this.sy, 0, 0);
    paintRotateHandle(ctx, sx, sy, SELECTION_COLOR);
    ctx.restore();
  }

  /** Lignes visibles de la grille de la page (G9), servies par le cache (E3) ; null sans source, sans grille ou hors cadre.
   *  Bornées au cadre de la scène ; en Infini, aucune borne (coordonnées négatives comprises). */
  private gridOf(page: string, camera: Camera): GridLines | null {
    const rect = visibleGridRect(camera, this.cssWidth, this.cssHeight, this.frame);
    if (!rect) return null;
    return this.gridCache.get(page, rect, camera.zoom, this.frame);
  }

  /** Axes du repère (OG73, D30) : niveau `axes` de la grille de la page (celle de l'aperçu de la galerie d'abord), peint
   *  juste après les lignes, au même rang (dessous ou `above`) ; rien si la grille ou le niveau est invisible. */
  private paintAxesOf(ctx: CanvasRenderingContext2D, page: PageView, above: boolean, camera: Camera, scale: number, rect: Bounds | null): void {
    if (rect === null) return;
    const p = this.gridPreview;
    // OH71 (PF29) : la grille vient de la page de la scène quand le moteur la donne ; sinon (export) le peintre la lit.
    const grid = p !== null && p.page === page.id ? p.grid : page.grid !== undefined ? page.grid : (this.source.page?.(page.id)?.grid ?? null);
    if (grid === null || !grid.visible || grid.above !== above) return;
    const level = axesOf(grid);
    if (level === null || !level.visible) return;
    paintAxes(ctx, level, camera, rect, scale);
  }

  /** Placeholder sur `rect`, puis le bitmap d'un fond `image` ou le peintre d'un fond `pdf-page` (PF14) ; un autre genre
   *  (version plus récente) garde le placeholder seul. */
  private paintBackdrop(
    ctx: CanvasRenderingContext2D,
    b: BackdropView,
    camera: Camera,
    view: TileView = { w: this.cssWidth, h: this.cssHeight, dpr: this.dpr },
    lane: TileLane = "screen",
  ): BackdropState {
    const r = b.rect;
    if (r === null) return "echec";
    const w = r.x1 - r.x0;
    const h = r.y1 - r.y0;
    ctx.fillStyle = BACKDROP_PLACEHOLDER;
    ctx.fillRect(r.x0, r.y0, w, h);
    if (b.kind === "image") {
      const bmp = this.images?.bitmap(b.asset) ?? null;
      if (bmp === null) return "attente";
      ctx.drawImage(bmp, r.x0, r.y0, w, h);
      return "pret";
    }
    if (b.kind !== PDF_PAGE_KIND) return "";
    const s = this.backdrop?.paint(ctx, b, camera, view, lane) ?? "echec";
    if (s === "echec") {
      ctx.save();
      ctx.font = textFont(32);
      ctx.fillStyle = PLACEHOLDER_STROKE;
      ctx.textBaseline = "top";
      ctx.fillText(BACKDROP_UNREADABLE_LABEL, r.x0 + 24, r.y0 + 24);
      ctx.restore();
    }
    return s;
  }

  /** OH13 (T10, loupe) : fond de page, fond (image ou PDF) et contenu pour `rect` à l'échelle `scale`, comme l'écran. */
  paintView(ctx: CanvasRenderingContext2D, page: PageView, rect: Bounds, scale: number): void {
    const camera: Camera = { zoom: scale, tx: -rect.x0 * scale, ty: -rect.y0 * scale };
    ctx.save();
    ctx.setTransform(scale, 0, 0, scale, camera.tx, camera.ty);
    ctx.beginPath();
    ctx.rect(rect.x0, rect.y0, rect.x1 - rect.x0, rect.y1 - rect.y0);
    ctx.clip();
    ctx.fillStyle = page.background ?? PAGE_BACKGROUND;
    ctx.fillRect(rect.x0, rect.y0, rect.x1 - rect.x0, rect.y1 - rect.y0);
    // F1 : `scale` compte déjà le dpr (px de la toile de la loupe par unité) : palier à dpr 1, vue = le seul disque, et le
    // couloir de la loupe (sa repeinte n'annule pas les rendus de l'écran).
    const view: TileView = { w: (rect.x1 - rect.x0) * scale, h: (rect.y1 - rect.y0) * scale, dpr: 1 };
    if (page.backdrop) this.paintBackdrop(ctx, page.backdrop, camera, view, "loupe");
    ctx.restore();
    this.paintContent(ctx, page, rect, scale, true);
  }

  /**
   * Contenu d'une page pour l'export (C12, PF20 à PF22) : grille (sous ou sur les éléments, G11) et éléments, sans
   * pourtour, fond blanc, fond de page ni habillage. `rect` (monde) est projeté sur (0, 0)-(largeur × scale,
   * hauteur × scale) du contexte et découpé ; même code de dessin que l'écran (D7). `cull` (OS11, loupe) : un trait dont la
   * boîte est hors de `rect` n'est ni lu ni peint.
   */
  paintContent(ctx: CanvasRenderingContext2D, page: PageView, rect: Bounds, scale: number, cull = false): void {
    const camera: Camera = { zoom: scale, tx: -rect.x0 * scale, ty: -rect.y0 * scale };
    ctx.save();
    ctx.setTransform(scale, 0, 0, scale, camera.tx, camera.ty);
    ctx.beginPath();
    ctx.rect(rect.x0, rect.y0, rect.x1 - rect.x0, rect.y1 - rect.y0);
    ctx.clip();
    const grid = this.source.gridLines?.(page.id, rect, MIN_GRID_PX / scale, MIN_DOT_PX / scale) ?? null;
    const outer = this.zoneView;
    this.zoneView = { camera, sx: 1, sy: 1, dpr: 1, fill: page.background ?? PAGE_BACKGROUND };
    this.plainNotes = page.plainNotes ?? null;
    const views: ElementView[] = [];
    const near = 2 / scale; // bords lissés
    const away = (b: Bounds | null | undefined): boolean => b != null && (b.x1 < rect.x0 - near || b.x0 > rect.x1 + near || b.y1 < rect.y0 - near || b.y0 > rect.y1 + near);
    for (const id of page.elementIds) {
      if (cull && away(this.strokeBoxes.get(id))) continue;
      const el = this.source.element(id);
      if (!el) continue;
      if (cull && el.kind === "stroke" && !this.strokeBoxes.has(id)) {
        const box = this.source.bounds?.([id]) ?? null;
        this.strokeBoxes.set(id, box);
        if (away(box)) continue;
      }
      views.push(el);
    }
    for (const el of views) if (isCellSet(el)) this.paintElement(ctx, el, null);
    if (grid && !grid.above) paintGrid(ctx, grid, camera, 1, 1, 1);
    this.paintAxesOf(ctx, page, false, camera, 1, rect);
    const frames = slideFramesOfViews(views);
    try {
      this.paintInOrder(ctx, views, frames);
    } finally {
      this.zoneView = outer;
      this.plainNotes = null;
    }
    if (grid && grid.above) paintGrid(ctx, grid, camera, 1, 1, 1);
    this.paintAxesOf(ctx, page, true, camera, 1, rect);
    ctx.restore();
  }

  /** OI68 (D14, DA2) : centre de la boîte d'un élément, gardé par version du document ; null sans `bounds` ou sans boîte. */
  private centreOf(id: string): readonly [number, number] | null {
    const bounds = this.source.bounds;
    if (bounds === undefined) return null;
    const version = this.source.version?.() ?? null;
    if (version === null) {
      const b = bounds.call(this.source, [id]);
      return b === null ? null : [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2];
    }
    if (this.centres === null || this.centres.version !== version) this.centres = { version, byId: new Map() };
    const hit = this.centres.byId.get(id);
    if (hit !== undefined) return hit;
    const b = bounds.call(this.source, [id]);
    const c: readonly [number, number] | null = b === null ? null : [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2];
    this.centres.byId.set(id, c);
    return c;
  }

  /** Éléments d'une page dans leur ordre, ensembles de cases exclus (déjà peints) ; OT90 : `reliefRuns`. */
  private paintInOrder(ctx: CanvasRenderingContext2D, views: readonly ElementView[], frames: readonly SlideFrame[]): void {
    const items = views.filter((el) => !isCellSet(el)).map((el) => ({ el, pre: null }));
    reliefRuns(items, (run) => this.clipped(ctx, run[0]!.el, frames, () => paintRunShadow(ctx, run, this.reliefs, (el) => this.faceOf(el))), ({ el }, part) => this.paintClipped(ctx, el, frames, part), ({ el }) => (frames.length === 0 ? "" : (this.frameOf(el, frames)?.id ?? "")));
  }

  /** OI68 (D14) : un élément dont le centre est dans un cadre est peint coupé au rectangle du cadre ; un cadre ne se
   *  peint pas lui-même (habillage en dernière passe) ; sans cadre dans la page, rendu inchangé (G12). */
  private paintClipped(ctx: CanvasRenderingContext2D, el: ElementView, frames: readonly SlideFrame[], relief: ReliefPart = "all"): void {
    if (frames.length > 0 && isFrameView(el)) return;
    this.clipped(ctx, el, frames, () => this.paintElement(ctx, el, null, { relief }));
  }
  /** Cadre qui tient le centre de `el`, ou null. */
  private frameOf(el: ElementView, frames: readonly SlideFrame[]): SlideFrame | null {
    const c = frames.length === 0 ? null : this.centreOf(el.id);
    return c === null ? null : frameAt(frames, c[0], c[1]);
  }
  /** `paint`, coupé au cadre qui tient le centre de `el`, s'il y en a un. */
  private clipped(ctx: CanvasRenderingContext2D, el: ElementView, frames: readonly SlideFrame[], paint: () => void): void {
    const f = this.frameOf(el, frames);
    if (f === null) return paint();
    ctx.save();
    ctx.beginPath();
    ctx.rect(f.rect.x0, f.rect.y0, f.rect.x1 - f.rect.x0, f.rect.y1 - f.rect.y0);
    ctx.clip();
    paint();
    ctx.restore();
  }
  /** Trait de `lw` px d'écran net : centre posé sur la grille des pixels de l'appareil (impair : demi-pixel). */
  private snapPx(v: number, lw: number): number {
    const odd = Math.round(lw * this.dpr) % 2 === 1 ? 0.5 : 0;
    return (Math.round(v * this.dpr - odd) + odd) / this.dpr;
  }

  /** OI68 (D14, D15, D36) : bord (1 px d'écran, 2 px choisi ou en refus) et nom de chaque cadre, en dernière passe, en px
   *  d'écran, donc indépendants du zoom ; jamais à l'export ni pendant la présentation (`framesHidden`). */
  private paintFrameChrome(ctx: CanvasRenderingContext2D, frames: readonly SlideFrame[], o: EditOverlay, camera: Camera): void {
    if (this.forExport || o.framesHidden === true) return;
    if (frames.length === 0 && (o.clash ?? null) === null) return;
    const picked = new Set(o.picked ?? []);
    const edge = (r: Bounds, color: string, lw: number): void => {
      const [x0, y0] = worldToScreen(camera, r.x0, r.y0);
      const [x1, y1] = worldToScreen(camera, r.x1, r.y1);
      const a = this.snapPx(x0, lw);
      const b = this.snapPx(y0, lw);
      ctx.beginPath();
      ctx.rect(a, b, this.snapPx(x1, lw) - a, this.snapPx(y1, lw) - b);
      ctx.strokeStyle = color;
      ctx.lineWidth = lw;
      ctx.setLineDash([]);
      ctx.stroke();
    };
    ctx.save();
    ctx.setTransform(this.sx, 0, 0, this.sy, 0, 0);
    for (const f of frames) {
      const isPicked = picked.has(f.id);
      edge(f.rect, isPicked ? FRAME_PICKED : FRAME_EDGE, isPicked ? 2 : 1);
      const [x, y] = worldToScreen(camera, f.rect.x0, f.rect.y0);
      const width = (f.rect.x1 - f.rect.x0) * camera.zoom;
      ctx.font = FRAME_NAME_FONT;
      ctx.fillStyle = FRAME_NAME_COLOR;
      ctx.textBaseline = "bottom";
      const label = this.fitName(ctx, f.label, width);
      if (label !== "") ctx.fillText(label, x, y - FRAME_NAME_GAP);
    }
    const clash = o.clash ?? null;
    if (clash !== null) edge(clash, FRAME_CLASH, 2);
    ctx.restore();
  }

  /** OI68 (T10, D25) : en présentation, voile `FRAME_MASK` sur tout ce qui est hors du cadre montré, en dernière passe
   *  (quatre bandes autour du cadre, au pixel d'écran) ; jamais à l'export. */
  private paintFrameMask(ctx: CanvasRenderingContext2D, o: EditOverlay, camera: Camera): void {
    const m = o.frameMask ?? null;
    if (this.forExport || o.framesHidden !== true || m === null) return;
    const [x0, y0] = worldToScreen(camera, m.x0, m.y0);
    const [x1, y1] = worldToScreen(camera, m.x1, m.y1);
    const a = Math.round(x0 * this.dpr) / this.dpr;
    const b = Math.round(y0 * this.dpr) / this.dpr;
    const c = Math.round(x1 * this.dpr) / this.dpr;
    const d = Math.round(y1 * this.dpr) / this.dpr;
    const W = this.cssWidth;
    const H = this.cssHeight;
    ctx.save();
    ctx.setTransform(this.sx, 0, 0, this.sy, 0, 0);
    ctx.fillStyle = FRAME_MASK;
    ctx.fillRect(0, 0, W, Math.max(0, b));
    ctx.fillRect(0, d, W, Math.max(0, H - d));
    ctx.fillRect(0, b, Math.max(0, a), Math.max(0, d - b));
    ctx.fillRect(c, b, Math.max(0, W - c), Math.max(0, d - b));
    ctx.restore();
  }

  /** Nom coupé par « … » pour tenir dans `width` px ; vide si rien ne tient. */
  private fitName(ctx: CanvasRenderingContext2D, name: string, width: number): string {
    if (ctx.measureText(name).width <= width) return name;
    for (let n = name.length - 1; n > 0; n--) {
      const t = `${name.slice(0, n).trimEnd()}…`;
      if (ctx.measureText(t).width <= width) return t;
    }
    return "";
  }

  /** OT91, OT93 : dessin d'une pièce ou d'un billet, vrai ou simplifié ; la valeur écrite de la forme n'est alors pas peinte. */
  private faceOf(el: ElementView): ReliefFace | null {
    const money = el.kind === "shape" && this.plainNotes?.has(el.id) !== true ? realMoney(el) : null;
    return money === null ? null : moneyFace(money, (key) => this.images?.bitmap(key) ?? null);
  }

  /** Un élément dans son repère ; `pre` : matrice provisoire posée avant la sienne (fantôme, D38). */
  private paintElement(ctx: CanvasRenderingContext2D, el: ElementView, pre: Matrix | null, opts?: { readonly noLabel?: boolean; readonly relief?: ReliefPart }): void {
    // OK25 (D7) : une zone quadrillée se peint par ses lignes, calées sur les pixels ; son image n'est que le repli.
    if (isZone(el) && this.zoneView !== null) {
      paintZone(ctx, el, pre, this.zoneView, this.zoneCache);
      return;
    }
    const face = opts?.noLabel === true ? null : this.faceOf(el);
    const path = el.kind === "stroke" || el.kind === "fill" ? this.pathOf(el.id, el.kind) : null;
    if ((el.kind === "stroke" || el.kind === "fill") && !path) return;
    ctx.save();
    if (pre) ctx.transform(pre[0], pre[1], pre[2], pre[3], pre[4], pre[5]);
    const [a, b, c, d, e, f] = el.transform;
    ctx.transform(a, b, c, d, e, f);
    applyOpacity(ctx, el.look);
    if (el.kind === "stroke" && path) {
      ctx.fillStyle = el.style.color;
      ctx.fill(path, "nonzero");
    } else if (el.kind === "fill" && path) {
      // C8 (Q15) : trous compris, en pair-impair ; l'export suit par `record-ctx`.
      ctx.fillStyle = el.fill.color;
      ctx.fill(path, "evenodd");
    } else if (el.kind === "shape") {
      paintShape(ctx, el.shape, el.style, el.look, el.look === undefined ? undefined : (el.look.seed ?? seedOf(el.id)), { id: el.id, cache: this.sketches },
        el.look?.relief === undefined ? undefined : { m: pre ? composeMatrix(pre, el.transform) : el.transform, part: opts?.relief ?? "all", sprites: this.reliefs, face });
    } else if (el.kind === "text") {
      paintText(ctx, this.linesOf(ctx, el.id, el.text, el.look), el.style.color, el.text.boxWidth, textAlignOf(el.look));
    } else if (el.kind === "image") {
      this.paintImage(ctx, el);
    } else if (el.kind === "media") {
      const audio = el.media.mediaType === "audio";
      paintMedia(
        ctx, el.media, this.media?.frame(el.id) ?? null, this.media?.progress(el.id) ?? null, this.images,
        audio ? (this.assetName?.(el.media.asset) ?? null) : null, !this.forExport,
      );
    } else if (el.kind === "model3d") {
      const m = el.model3d;
      const frame = this.models?.frame(el.id) ?? null;
      const shadow = frame !== null ? this.models?.shadowed?.(el.id) === true : m.snapshot !== null && hasShadow(this.source.asset?.(m.snapshot)?.name);
      paintModel3d(ctx, m, frame, this.images, this.assetName?.(m.asset) ?? null, shadow);
    } else if (el.kind === "table") {
      paintTableGrid(ctx, el.table, this.images ?? null);
      const boxes = boxesOf(el.table);
      const lines = this.cellLinesOf(ctx, el.id, el.table, boxes);
      paintCellTexts(ctx, el.table, boxes, lines);
    } else if (el.kind === "unknown") {
      // OI68 (D15) : un cadre n'a pas de corps ; son bord et son nom se peignent en dernière passe.
      if (el.unknown.sourceKind !== FRAME_KIND) paintPlaceholder(ctx, el.unknown.w, el.unknown.h, UNKNOWN_LABEL);
    }
    ctx.restore();
    // OG33 (choix 8) : texte de la forme, centré dans sa boîte ; C5 : hors du repère de la forme, posé sans son échelle
    // (`labelPlacement`, même calcul que la zone d'édition et l'export) ; fantôme : placé sur sa matrice provisoire
    // composée, comme il le sera une fois l'étape posée (un redimensionnement en cours n'étire pas les lettres).
    if (el.kind === "shape" && el.shape.label !== undefined && face === null && opts?.noLabel !== true) {
      const place = labelPlacement(el.shape, pre ? composeMatrix(pre, el.transform) : el.transform);
      if (place !== null) {
        const lines = this.labelLinesOf(ctx, el, el.shape.label, place.box);
        const [a, b, c, d, e, f] = labelMatrix(place, richBoxHeight(lines));
        ctx.save();
        ctx.transform(a, b, c, d, e, f);
        applyOpacity(ctx, el.look);
        paintText(ctx, lines, el.style.color, place.box.w, "center");
        ctx.restore();
      }
    }
  }

  /** L'image en aperçu (C5) : réglages et matrice de l'aperçu à la place de ceux du document. */
  private withImagePreview(el: ElementView): ElementView {
    const p = this.imagePreview;
    if (p === null || el.kind !== "image" || el.id !== p.id) return el;
    return { ...el, transform: p.matrix, image: { asset: el.image.asset, w: el.image.w, h: el.image.h, ...p.params } };
  }

  /** Image (C5, I23) : boîte affichée ; rectangle source du rognage mis à l'échelle de la copie d'affichage, retournements
   *  et quarts de tour par la matrice du contexte ; bitmap retouché (`bitmapOf`) ou brut ; jamais `ctx.filter`. Sans
   *  réglage de géométrie : le dessin d'avant C5, à l'identique. */
  private paintImage(ctx: CanvasRenderingContext2D, el: ImageElement): void {
    const i = el.image;
    const p = this.imagePreview;
    const preview = p !== null && p.id === el.id;
    const [bw, bh] = displaySize(i);
    if (this.webHoles?.live(el.id) === true) {
      // OI69 (DA-8) : la page vivante est sous ce canvas ; sa boîte est percée, ce qui est dessiné au-dessus reste visible.
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "destination-out";
      ctx.fillStyle = "#000000";
      ctx.fillRect(0, 0, bw, bh);
      ctx.globalCompositeOperation = "source-over";
      return;
    }
    const bmp = (this.images?.bitmapOf?.(el, preview) ?? null) ?? this.images?.bitmap(i.asset) ?? null;
    // OJ9 : coins, ombre et contour ; sans `effects` (ou avec des effets de pixels seuls) aucune opération de plus.
    const shape = bmp !== null && i.effects !== undefined ? shapeOf(i.effects, bw, bh) : null;
    if (shape !== null && shape.shadow.length > 0) {
      // L'opacité de l'élément (« Cacher », OG73) s'applique aussi à l'ombre.
      const base = ctx.globalAlpha;
      ctx.save();
      // L'ombre ne déborde que hors de la boîte : clip « evenodd » sur (grand rectangle + chemin de la boîte), sinon elle
      // se verrait à travers les pixels transparents de l'image.
      ctx.beginPath();
      tracePath(ctx, shadowBounds(shape.shadow));
      tracePath(ctx, shape.clip ?? roundedRectPath(0, 0, bw, bh, 0));
      ctx.clip("evenodd");
      ctx.fillStyle = "#000000";
      for (const layer of shape.shadow) {
        ctx.globalAlpha = base * layer.alpha;
        ctx.beginPath();
        tracePath(ctx, layer.path);
        ctx.fill();
      }
      ctx.restore();
    }
    if (shape?.clip != null) {
      ctx.save();
      ctx.beginPath();
      tracePath(ctx, shape.clip);
      ctx.clip();
    }
    if (bmp === null) {
      paintPlaceholder(ctx, bw, bh, null);
    } else if (isPlainGeometry(i)) {
      ctx.drawImage(bmp, 0, 0, i.w, i.h);
    } else {
      // Rognage par clip puis drawImage à 5 arguments (le contexte enregistreur de l'export vectoriel, C12, n'en connaît
      // pas d'autre) ; la taille de destination est celle de l'image entière, l'échelle d'une copie réduite est implicite.
      const [cx, cy, cw, ch] = cropOf(i);
      const o = orientMatrix(i);
      ctx.save();
      ctx.transform(o[0], o[1], o[2], o[3], o[4], o[5]);
      ctx.beginPath();
      ctx.rect(0, 0, cw, ch);
      ctx.clip();
      ctx.drawImage(bmp, -cx, -cy, i.w, i.h);
      ctx.restore();
    }
    if (shape?.clip != null) ctx.restore();
    if (shape?.outline != null) {
      ctx.save();
      ctx.beginPath();
      tracePath(ctx, shape.outline.path);
      ctx.strokeStyle = shape.outline.color;
      ctx.lineWidth = shape.outline.width;
      ctx.stroke();
      ctx.restore();
    }
    if (p !== null && preview && p.frame !== undefined) this.paintCropFrame(ctx, p.frame, bw, bh, p.matrix);
  }

  /** Cadre de rognage (C5, I28), repère local de l'image : voile hors du cadre, cadre et huit poignées à 1 px écran. */
  private paintCropFrame(ctx: CanvasRenderingContext2D, f: Bounds, bw: number, bh: number, m: Matrix): void {
    const scale = screenScale(this.zoom, m);
    const px = scale > 0 ? 1 / scale : 1;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, bw, bh);
    ctx.rect(f.x0, f.y0, f.x1 - f.x0, f.y1 - f.y0);
    ctx.fillStyle = CROP_VEIL;
    ctx.fill("evenodd");
    ctx.beginPath();
    ctx.rect(f.x0, f.y0, f.x1 - f.x0, f.y1 - f.y0);
    ctx.strokeStyle = SELECTION_COLOR;
    ctx.lineWidth = px;
    ctx.stroke();
    paintHandles(ctx, f, px);
    ctx.restore();
  }

  /** Contenu du calque d'édition (CL4-1) : fantômes et formes en cours, sous une grille `above` (G11). */
  private paintOverlayContent(ctx: CanvasRenderingContext2D, o: EditOverlay): void {
    if (o.cells && o.cells.rings.length > 0) {
      // OG73 (D9) : cases visées, remplies à moitié ; « Aucune » : contour en tirets (px de monde, la scène est à l'échelle).
      ctx.save();
      const px = 1 / this.zoom;
      if (o.cells.color !== null) {
        ctx.fillStyle = o.cells.color;
        ctx.globalAlpha = 0.5;
      } else {
        ctx.strokeStyle = SELECTION_COLOR;
        ctx.lineWidth = px;
        ctx.setLineDash([4 * px, 4 * px]);
      }
      for (const ring of o.cells.rings) {
        this.traceRing(ctx, ring);
        if (o.cells.color !== null) ctx.fill();
        else ctx.stroke();
      }
      ctx.restore();
    }
    // OJ39 : un tableau lu une fois par glisser (la lecture du cœur rend ses milliers de cases) ; relu après un `Change`.
    if (o.ghosts.length === 0) this.ghostTables.clear();
    const ghosts: { el: ElementView; pre: Matrix; noLabel: boolean }[] = [];
    for (const g of o.ghosts) {
      const el = this.ghostTables.get(g.id) ?? this.source.element(g.id);
      if (el?.kind === "table") this.ghostTables.set(g.id, el);
      if (el) ghosts.push({ el: this.withImagePreview(el), pre: g.matrix, noLabel: g.noLabel === true });
    }
    reliefRuns(ghosts, (run) => paintRunShadow(ctx, run, this.reliefs, (el) => this.faceOf(el)), ({ el, pre, noLabel }, relief) => this.paintElement(ctx, el, pre, { noLabel, relief }));
    for (const s of o.shapes) {
      const n = normalizeShape(s.shape, s.x0, s.y0, s.x1, s.y1);
      ctx.save();
      ctx.transform(1, 0, 0, 1, n.tx, n.ty);
      applyOpacity(ctx, s.look);
      const pts = s.points !== undefined && s.points.length > 0 ? s.points.map((v, i) => v - (i % 2 === 0 ? s.x0 : s.y0)) : undefined;
      paintShape(ctx, { shape: s.shape, w: n.w, h: n.h, fill: s.fill, ...(pts ? { points: pts } : {}), ...(s.polygon ? { polygon: true as const } : {}), ...(s.gradient ? { gradient: s.gradient } : {}) }, s.style, s.look, s.seed);
      ctx.restore();
    }
  }

  /** Un anneau à plat (x, y, x, y…) en chemin courant, fermé. */
  private traceRing(ctx: CanvasRenderingContext2D, ring: readonly number[]): void {
    ctx.beginPath();
    tracePolygons(ctx, ring);
  }

  /** Habillage d'édition (CL4-1), en coordonnées monde, toujours au-dessus de la grille ; traits du cadre à 1 px écran. */
  private paintOverlayChrome(ctx: CanvasRenderingContext2D, o: EditOverlay, zoom: number): void {
    const px = 1 / zoom;
    if (o.cells?.cursor) {
      // OG73 (D14) : curseur de case, contour de 2 px écran.
      ctx.save();
      ctx.strokeStyle = TRACE_RING_COLOR;
      ctx.lineWidth = 2 * px;
      ctx.setLineDash([]);
      this.traceRing(ctx, o.cells.cursor);
      ctx.stroke();
      ctx.restore();
    }
    const box = (b: Bounds): void => {
      ctx.beginPath();
      ctx.rect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0);
    };
    if (o.band) {
      ctx.save();
      ctx.fillStyle = BAND_FILL;
      ctx.strokeStyle = SELECTION_COLOR;
      ctx.lineWidth = px;
      ctx.setLineDash([4 * px, 4 * px]);
      box(o.band);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    if (o.target) {
      // personnalisation-3 (D32) : case visée, cadre plein de 2 px écran, couleur d'accent.
      ctx.save();
      ctx.strokeStyle = SELECTION_COLOR;
      ctx.lineWidth = 2 * px;
      ctx.setLineDash([]);
      box(o.target);
      ctx.stroke();
      ctx.restore();
    }
    if (o.frame) {
      ctx.save();
      ctx.strokeStyle = SELECTION_COLOR;
      ctx.lineWidth = px;
      ctx.setLineDash([6 * px, 4 * px]);
      box(o.frame);
      ctx.stroke();
      // OG33 (choix 7) : objet tourné hors des quarts de tour : le cadre reste, sans ses huit poignées de taille.
      if (o.handles && o.noResize !== true) {
        ctx.setLineDash([]);
        paintHandles(ctx, o.frame, px);
      }
      ctx.restore();
    }
    if (o.grips && o.grips.length > 0) {
      // personnalisation-3 (D13) : disque blanc de 16 px écran cerclé d'accent (la cible tactile, 44 px, est dans l'outil).
      ctx.save();
      ctx.setLineDash([]);
      ctx.fillStyle = HANDLE_FILL;
      ctx.strokeStyle = SELECTION_COLOR;
      ctx.lineWidth = 1.5 * px;
      for (const g of o.grips) {
        const big = g.kind === "row-move" || g.kind === "col-move";
        ctx.beginPath();
        ctx.arc(g.x, g.y, (big ? 12 : 8) * px, 0, 2 * Math.PI);
        ctx.fill();
        ctx.stroke();
        if (big) {
          // Lucide grip-vertical (cx 9 / 15, cy 5 / 12 / 19) ou grip-horizontal (cx 5 / 12 / 19, cy 9 / 15), grille 24 → 16 px.
          const pts = g.kind === "row-move" ? [[9, 5], [15, 5], [9, 12], [15, 12], [9, 19], [15, 19]] : [[5, 9], [12, 9], [19, 9], [5, 15], [12, 15], [19, 15]];
          ctx.save();
          ctx.fillStyle = SELECTION_COLOR;
          for (const [cx, cy] of pts) {
            ctx.beginPath();
            ctx.arc(g.x + ((cx ?? 12) - 12) * (16 / 24) * px, g.y + ((cy ?? 12) - 12) * (16 / 24) * px, 1.25 * px, 0, 2 * Math.PI);
            ctx.fill();
          }
          ctx.restore();
        }
      }
      ctx.restore();
    }
    this.paintLineChrome(ctx, o, px);
    // OG71 (D22) : anneau, pastille témoin, halo et élastique du Tracé, au-dessus du chrome des lignes.
    if (o.trace) paintTrace(ctx, o.trace, zoom);
    if (o.axis) {
      // OG73 (D23) : ligne de l'axe en mode Axe, trait plein de 2 px écran.
      const [x0, y0, x1, y1] = o.axis;
      ctx.save();
      ctx.strokeStyle = TRACE_RING_COLOR;
      ctx.lineWidth = 2 * px;
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
      ctx.restore();
    }
    if (o.guides && o.guides.length > 0) {
      // OT70 : repères d'alignement : violet d'accent sur un liseré blanc, lisible sur fond clair, foncé et sur une image ;
      // 12 px d'écran de plus à chaque bout : elle se voit même quand les deux objets se touchent.
      const over = 12 * px;
      ctx.save();
      ctx.setLineDash([]);
      for (const [color, width] of [[HANDLE_FILL, 4], [TRACE_RING_COLOR, 2]] as const) {
        ctx.strokeStyle = color;
        ctx.lineWidth = width * px;
        ctx.beginPath();
        for (const [x0, y0, x1, y1] of o.guides) {
          const [ox, oy] = x0 === x1 ? [0, over] : [over, 0];
          ctx.moveTo(x0 - ox, y0 - oy);
          ctx.lineTo(x1 + ox, y1 + oy);
        }
        ctx.stroke();
      }
      ctx.restore();
    }
    if (o.origin) paintRingHandle(ctx, o.origin.x, o.origin.y, o.origin.active, false, px);
    if (o.center) paintRingHandle(ctx, o.center.x, o.center.y, o.center.active, true, px);
  }

  /** OG12 : surlignage de la cible d'accroche (contour à 2 px écran, quatre ancres de 8 px), poignées de points
   *  (disque de 10 px, milieu en « + » de 28 px, OG71 D32) et poignées « + » (disque de 28 px, signe de 12 px au trait de 1,5 px). */
  private paintLineChrome(ctx: CanvasRenderingContext2D, o: EditOverlay, px: number): void {
    const disc = (x: number, y: number, diameter: number): void => {
      ctx.beginPath();
      ctx.arc(x, y, (diameter / 2) * px, 0, Math.PI * 2);
    };
    /** « + » des copies liées et des milieux (OG71, D32) : disque de 28 px, signe de 12 px à 1,5 px ; rend `lineWidth` à 1 px. */
    const plus = (x: number, y: number): void => {
      ctx.fillStyle = HANDLE_FILL;
      ctx.lineWidth = px;
      disc(x, y, 28);
      ctx.fill();
      ctx.stroke();
      ctx.lineWidth = 1.5 * px;
      ctx.beginPath();
      ctx.moveTo(x - 6 * px, y);
      ctx.lineTo(x + 6 * px, y);
      ctx.moveTo(x, y - 6 * px);
      ctx.lineTo(x, y + 6 * px);
      ctx.stroke();
      ctx.lineWidth = px;
    };
    if (o.bind) {
      const el = this.source.element(o.bind.id);
      if (el) {
        ctx.save();
        ctx.strokeStyle = SELECTION_COLOR;
        ctx.lineWidth = 2 * px;
        if (el.kind === "shape" || el.kind === "text") {
          const [a, b, c, d, e, f] = el.transform;
          ctx.transform(a, b, c, d, e, f);
          if (el.kind === "shape") traceShape(ctx, el.shape, el.style.width, roundnessOf(el.look) === "round", el.look);
          else {
            ctx.beginPath();
            ctx.rect(0, 0, el.text.boxWidth, el.text.boxHeight);
          }
        } else {
          // Image, tableau, média, modèle 3D : la boîte d'accroche (cadre monde de l'élément).
          const b = this.source.bounds?.([el.id]) ?? null;
          ctx.beginPath();
          if (b !== null) ctx.rect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0);
        }
        ctx.stroke();
        ctx.restore();
      }
      ctx.save();
      ctx.fillStyle = SELECTION_COLOR;
      for (const [x, y] of o.bind.anchors) {
        disc(x, y, 8);
        ctx.fill();
      }
      ctx.restore();
    }
    if (o.points && o.points.length > 0) {
      ctx.save();
      ctx.lineWidth = px;
      ctx.strokeStyle = SELECTION_COLOR;
      for (const p of o.points) {
        ctx.globalAlpha = 1;
        if (p.kind === "mid") {
          plus(p.x, p.y);
          continue;
        }
        ctx.fillStyle = p.selected ? SELECTION_COLOR : HANDLE_FILL;
        disc(p.x, p.y, 10);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
    if (o.links && o.links.length > 0) {
      ctx.save();
      ctx.strokeStyle = SELECTION_COLOR;
      for (const k of o.links) plus(k.x, k.y);
      ctx.restore();
    }
  }

  drawLive(live: LiveLayer, camera: Camera): void {
    const ctx = this.live;
    if (!ctx) return;
    const { liveBox: boxed, inkAlpha } = this.trials();
    // OS17 (B1) : essai allumé, seule la boîte peinte à l'image d'avant est effacée, et une toile vide n'est pas touchée.
    const old = boxed ? this.liveBox : "all";
    if (old !== null) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      if (old === "all") ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      else ctx.clearRect(old.x0, old.y0, old.x1 - old.x0, old.y1 - old.y0);
    }
    this.liveBox = null;
    // OS17 (B4) : essai allumé, l'opacité est dessinée ; la toile ne porte aucune opacité CSS.
    setLiveOpacity(ctx.canvas, inkAlpha ? undefined : live.opacity);
    if (live.strokes.length === 0 && live.erasers.length === 0) return;
    this.setView(ctx, camera);
    const rect = visiblePageRect(camera, this.cssWidth, this.cssHeight, this.frame);
    const alpha = inkAlpha && live.opacity !== undefined && live.opacity < 100 ? Math.max(0, live.opacity) / 100 : null;
    if (alpha !== null) ctx.globalAlpha = alpha;
    for (const e of live.erasers) this.paintEraser(ctx, e, rect);
    for (const s of live.strokes) this.paintStroke(ctx, s);
    if (alpha !== null) ctx.globalAlpha = 1;
    this.liveBox = !boxed || live.erasers.length > 0 ? "all" : liveBoxOf(ctx, live.strokes);
  }

  invalidate(change: Change): void {
    this.dropKept();
    // OJ81 : seuls des éléments neufs gardent possible la peinture d'un trait seul (`appendStrokes`).
    if (change.full || change.removed.length > 0 || change.ids.length === 0 || change.ids.some((id) => this.painted?.ids.has(id) === true)) this.painted = null;
    for (const id of change.ids) this.fresh.add(id);
    if (change.removed.length > 0) this.images?.forget?.(change.removed);
    this.gridCache.invalidate(change);
    if (change.full) {
      this.paths.clear();
      this.strokeBoxes.clear();
      this.plainBoxes.clear();
      this.sketches.clear();
      this.textLines.clear();
      this.labelLines.clear();
      this.cellLines.clear();
      this.ghostTables.clear();
      return;
    }
    for (const id of [...change.ids, ...change.removed]) {
      this.paths.delete(id);
      this.strokeBoxes.delete(id);
      this.plainBoxes.delete(id);
      this.sketches.delete(id);
      this.textLines.delete(id);
      this.labelLines.delete(id);
      this.cellLines.delete(id);
      this.ghostTables.delete(id);
    }
  }

  setGridPreview(p: GridPreview | null): void {
    this.gridPreview = p;
    this.painted = null;
    this.dropKept();
    this.gridCache.clear();
  }

  setImagePreview(p: ImagePreview | null): void {
    this.imagePreview = p;
    this.painted = null;
    this.dropKept();
  }

  /** Lignes que le cache demande : celles de l'aperçu sur sa page (DAE1), sinon celles du document. */
  private computeGrid(page: string, rect: Bounds, minStep: number, minDotStep: number): GridLines | null {
    const p = this.gridPreview;
    if (p !== null && p.page === page) {
      return p.grid === null ? null : (this.source.gridLinesOf?.(page, p.grid, rect, minStep, minDotStep) ?? null);
    }
    return this.source.gridLines?.(page, rect, minStep, minDotStep) ?? null;
  }

  /** Mesure du moteur ; avec la porte (OH1, D13), chaque segment nommé demande sa face. */
  private measureOf(ctx: CanvasRenderingContext2D): Measure {
    const m = measureWith(ctx);
    const gate = this.fonts;
    if (gate === null) return m;
    return (text, size, face) => {
      if (face?.font) gate.want({ family: face.font, bold: face.bold === true, italic: face.italic === true });
      return m(text, size, face);
    };
  }

  /** OH1 (D13) : époque des polices, en tête de la clé des trois caches de lignes. */
  private fontEpoch(): number {
    return this.fonts?.epoch() ?? 0;
  }

  private linesOf(ctx: CanvasRenderingContext2D, id: string, t: TextData, look: Look | undefined): readonly RichLine[] {
    const sp = spacingOf(look);
    const align = textAlignOf(look);
    const key = `${this.fontEpoch()}|${t.size}|${t.boxWidth}|${sp.lineHeight},${sp.spaceBefore},${sp.spaceAfter}|${align}|${JSON.stringify(t.spans)}`;
    const cached = this.textLines.get(id);
    if (cached && cached.key === key) return cached.lines;
    const lines = layoutRich(t.spans, { size: t.size }, t.boxWidth, this.measureOf(ctx), sp, align);
    this.textLines.set(id, { key, lines });
    return lines;
  }

  /** OG33 : lignes du texte d'une forme, mises en cache par forme (clé : largeur et texte). */
  private labelLinesOf(ctx: CanvasRenderingContext2D, el: ShapeElement, label: string, box: LabelBox): readonly RichLine[] {
    // OH16 : la taille d'une note dépend de la hauteur de la boîte et de la teinte : pour une note seulement, `cy` entre dans la clé.
    const note = isNote(el);
    const key = `${this.fontEpoch()}|${box.w}|${note ? box.cy : ""}|${note}|${label}`;
    const cached = this.labelLines.get(el.id);
    if (cached && cached.key === key) return cached.lines;
    const measure = this.measureOf(ctx);
    const lines = layoutRich(plainSpans(label), { size: labelSizeOf(el, label, box, measure) }, box.w, measure);
    this.labelLines.set(el.id, { key, lines });
    return lines;
  }

  /** Lignes de chaque cellule au texte non vide (B1) : `layoutRich` des segments de la cellule (C7b, R17) ; la clé suit
   *  la largeur de chaque boîte, donc la largeur réunie d'une zone fusionnée (C10b). */
  private cellLinesOf(ctx: CanvasRenderingContext2D, id: string, t: TableData, boxes: readonly CellTextBox[]): readonly (readonly RichLine[])[] {
    const head = `${this.fontEpoch()}|${t.size}|`;
    const cached = this.cellLines.get(id);
    // OJ39 : les mêmes boîtes (même tableau lu) à la même police et à la même taille : rien n'a pu changer, pas de clé à bâtir.
    if (cached && cached.boxes === boxes && cached.head === head) return cached.lines;
    const key = head + JSON.stringify(boxes.map((b) => [b.w, b.spans]));
    if (cached && cached.key === key) return cached.lines;
    const measure = this.measureOf(ctx);
    const lines = boxes.map((b) => layoutRich(b.spans, { size: t.size }, b.w, measure));
    this.cellLines.set(id, { head, key, boxes, lines });
    return lines;
  }

  private setView(ctx: CanvasRenderingContext2D, c: Camera): void {
    ctx.setTransform(this.sx * c.zoom, 0, 0, this.sy * c.zoom, this.sx * c.tx, this.sy * c.ty);
  }

  private pathOf(id: string, kind: "stroke" | "fill" = "stroke"): Path2D | null {
    const cached = this.paths.get(id);
    if (cached !== undefined) return cached;
    let path: Path2D | null = null;
    if (kind === "fill") {
      // C8 (Q15) : anneaux immuables par id, lus une fois.
      const rings = this.source.fillRings?.(id) ?? null;
      if (rings && rings.length >= 7) {
        path = this.makePath();
        traceRings(path, rings);
      }
    } else {
      const outline = this.source.outline(id);
      if (outline && outline.length >= 6) {
        path = this.makePath();
        tracePolygons(path, outline);
      }
    }
    this.paths.set(id, path);
    return path;
  }

  private paintStroke(ctx: CanvasRenderingContext2D, s: LiveStrokeView): void {
    ctx.fillStyle = s.color;
    ctx.beginPath();
    tracePolygons(ctx, s.outline);
    ctx.fill("nonzero");
  }

  /**
   * Gomme partielle (D38, HL3-2) : la couleur du fond est peinte le long du chemin, découpée au cadre de la page
   * (blanc dedans, pourtour dehors). Gomme d'objet : rien ici, les traits touchés sont masqués de la scène.
   */
  private paintEraser(ctx: CanvasRenderingContext2D, e: EraserPreview, page: PageRect | null): void {
    // Rendu transparent (C11a) : aucun fond à repeindre, l'aperçu ne laisse pas de traînée sur le bureau ; l'effacement
    // réel s'applique au relâchement.
    if (this.transparent || e.mode !== "partial" || e.path.length < 2) return;
    const x0 = e.path[0] ?? 0;
    const y0 = e.path[1] ?? 0;
    const along = (color: string, region: () => void): void => {
      ctx.save();
      ctx.beginPath();
      region();
      ctx.clip("evenodd");
      ctx.strokeStyle = color;
      ctx.lineWidth = (e.radius + PEN_HALF_WIDTH) * 2;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      if (e.path.length === 2) ctx.lineTo(x0, y0);
      for (let i = 2; i + 1 < e.path.length; i += 2) ctx.lineTo(e.path[i] ?? x0, e.path[i + 1] ?? y0);
      ctx.stroke();
      ctx.restore();
    };
    const pageRect = (): void => {
      if (page) ctx.rect(page.x0, page.y0, page.x1 - page.x0, page.y1 - page.y0);
    };
    if (page) along(this.background, pageRect);
    // Infini : aucun pourtour (le fond couvre toute la vue).
    if (this.frame === null) return;
    along(SURROUND_COLOR, () => {
      ctx.rect(-FAR, -FAR, 2 * FAR, 2 * FAR);
      pageRect();
    });
  }
}

/** Ouvre les deux contextes : scène avec alpha en toile transparente ou avec des trous de cadres web, opaque sinon
 *  (`fitSceneAlpha` l'ajuste ensuite à la page) ; interaction `desynchronized` quand le navigateur le permet (D19). Ensuite, l'essai `opaqueScene` (éteint par défaut) peut changer l'alpha page par page (`fitSceneAlpha`). */
export function createCanvas2DRenderer(
  scene: HTMLCanvasElement,
  live: HTMLCanvasElement,
  source: SceneSource,
  opts: Canvas2DOptions = {},
): Canvas2DRenderer {
  const sceneCtx = scene.getContext("2d", { alpha: opts.transparent === true || opts.webHoles !== undefined });
  const liveCtx = live.getContext("2d", { desynchronized: true });
  if (!sceneCtx || !liveCtx) throw new Error("canvas 2D indisponible");
  return new Canvas2DRenderer(sceneCtx, liveCtx, source, opts);
}
