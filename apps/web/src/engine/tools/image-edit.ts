/**
 * Séance de retouche d'une image (C5, DAI4, I27-I30) : aperçu non écrit (`Renderer.setImagePreview`), rognage par un
 * cadre à huit poignées, pipette, écritures `SetImageParams` (une étape chacune, matrice par `placeAfter`). Le moteur lui
 * passe les gestes de la scène pendant le rognage et la pipette (l'outil publié reste `select`) et Échap, Entrée, Suppr,
 * Ctrl+Z, Ctrl+Y (I28). Le brouillon des pixels survit aux écritures géométriques (Retourner, Tourner, Valider le
 * rognage), qui n'écrivent que la géométrie avec les pixels du document (I27). C6b (B11) : `restore` écrit `restore: true` (avec un `sourceAsset`, l'asset d'origine revient).
 */
import type { Change, Bounds, ImageData, ImageElement, ImageParams, Matrix } from "../../core/api";
import { cropFromDisplay, screenScale, cropOf, displaySize, displayToSource, frameOf, geometryOf, paramsOf, pixelsOf, placeAfter, sourcePixelAt } from "../../core/image-params";
import { applyMatrix, invertMatrix } from "../../core/shapes";
import { screenToWorld } from "../camera";
import type { InputSample } from "../input/sampler";
import type { ImagePreview } from "../render/renderer";
import { HANDLE_GRAB_PX, hitHandle, type HandleId } from "./handles";
import { NO_LIVE, type GestureTool, type LivePart, type ToolContext } from "./tool";
import type { Trait } from "../../detourage/pixels";

export interface ImageEdit {
  readonly id: string;
  /** Brouillon (luminosité, contraste, couleur transparente) montré en aperçu ; null : aucun. Rien n'est écrit. */
  preview(p: ImageParams | null): void;
  /** Arme la pipette : couleur `#rrggbb` d'origine du prochain appui sur l'image ; null si désarmée. */
  pick(): Promise<string | null>;
  /** Comme `pick`, avec le pixel source touché (départ de « Depuis le point touché »). */
  pickPoint(): Promise<PickedPoint | null>;
  startCrop(): void;
  /** Sort du rognage ; `apply` : écrit le cadre (une étape). Vrai si écrit. */
  finishCrop(apply: boolean): boolean;
  /** Retourner, Tourner : géométrie de `next`, pixels du document ; vrai si écrit (ou déjà dans cet état). */
  geometry(next: ImageParams): boolean;
  /** « Valider » : pixels de `p`, géométrie du document ; vrai si écrit (ou déjà dans cet état). */
  commit(p: ImageParams): boolean;
  /** « Rétablir l'original » : tous les réglages retirés. */
  restore(): boolean;
  /** Image réduite (carré de `size` px, recadrée au centre) pour les vignettes de filtre ; null tant que le bitmap n'est pas prêt. */
  thumbnail?(size: number): globalThis.ImageData | null;
  mode(): "idle" | "crop" | "pick" | "brush";
  /** OJ83 (D7) : arme le pinceau du fond (null : désarmé) ; chaque trait fini part par `onTrait`, en pixels de la photo.
   *  Facultatif ici (les faux des essais du panneau d'avant OJ83 ne l'ont pas) ; toujours présent dans la séance. */
  brush?(b: BrushSpec | null, onTrait?: (t: Trait) => void): void;
  /** OJ83 (D12) : flèches, curseur du pinceau déplacé de (dx, dy) pas d'écran ; faux hors pinceau. */
  brushMove?(dx: number, dy: number): boolean;
  /** OJ83 (D12) : P, pose le pinceau au curseur, ou le lève (le trait part) ; faux hors pinceau. */
  brushPress?(): boolean;
  /** Vrai si l'écriture de la version `v` vient d'une retouche géométrique de cette séance (I27, I31). */
  keepsDraft(v: number): boolean;
  /** OS13 (U2-7) : écriture du détourage sous la séance : les réglages non validés restent. */
  keep(write: () => Change | null): Change | null;
  close(): void;
}

/** OJ83 (D7) : pinceau du fond ; taille = diamètre en pixels d'écran. */
export interface BrushSpec { readonly mode: Trait["mode"]; readonly taillePx: number }
/** Aperçu de « Garder » : violet clair de la charte (`--rf-violet-400`), disques à 16 côtés. */
const BRUSH_KEEP_COLOR = "#8B6FEF";
const BRUSH_DISC_SIDES = 16;
/** Cercle unité de l'aperçu, calculé une fois (x, y à la suite). */
const UNIT_DISC = Float32Array.from({ length: 2 * BRUSH_DISC_SIDES }, (_, j) => {
  const a = (2 * Math.PI * (j >> 1)) / BRUSH_DISC_SIDES;
  return j % 2 === 0 ? Math.cos(a) : Math.sin(a);
});
/** Pas du curseur clavier du pinceau, en pixels d'écran (D12). */
export const BRUSH_STEP_PX = 12;

export interface PickedPoint { readonly color: string; readonly x: number; readonly y: number }

export interface ImageEditDeps {
  readonly ctx: ToolContext;
  readonly id: string;
  setPreview(p: ImagePreview | null): void;
  colorAt(asset: string, x: number, y: number): string | null;
  /** Image réduite de l'asset (vignettes de filtre) ; absent ou null : pas de vignette image. */
  thumbnail?(asset: string, size: number): globalThis.ImageData | null;
  /** Séance fermée : le moteur l'oublie. */
  closed(): void;
}

export interface ImageEditSession extends ImageEdit {
  /** Gestes de la scène pendant le rognage et la pipette. */
  readonly gesture: GestureTool;
  /** Échap pendant un mode : en sort sans écrire. */
  cancelMode(): void;
  brush(b: BrushSpec | null, onTrait?: (t: Trait) => void): void;
  brushMove(dx: number, dy: number): boolean;
  brushPress(): boolean;
  /** OJ83 : abandonne le trait en cours sans rien rendre, le pinceau reste armé (Ctrl+Z, Ctrl+Y). */
  brushAbort(): void;
  /** Le document a changé (version `v`) : si l'écriture n'est pas une retouche géométrique de la séance, le brouillon est jeté (I31). */
  changed(v: number): void;
}

export type Drag = { readonly handle: HandleId | "move"; readonly start: readonly [number, number]; readonly from: Bounds };

/** Cadre après un glissé de (dx, dy) depuis `d.from` (boîte affichée de l'image entière) : poignée = bords qu'elle tient,
 *  intérieur = déplacement ; borné à (0, 0)-(bw, bh), une unité au moins (I28). */
export function dragFrame(d: Drag, dx: number, dy: number, bw: number, bh: number): Bounds {
  const f = d.from;
  if (d.handle === "move") {
    const w = f.x1 - f.x0;
    const h = f.y1 - f.y0;
    const x0 = Math.min(Math.max(0, f.x0 + dx), bw - w);
    const y0 = Math.min(Math.max(0, f.y0 + dy), bh - h);
    return { x0, y0, x1: x0 + w, y1: y0 + h };
  }
  const k = d.handle;
  return {
    x0: k.includes("w") ? Math.min(Math.max(0, f.x0 + dx), f.x1 - 1) : f.x0,
    y0: k.includes("n") ? Math.min(Math.max(0, f.y0 + dy), f.y1 - 1) : f.y0,
    x1: k.includes("e") ? Math.max(Math.min(bw, f.x1 + dx), f.x0 + 1) : f.x1,
    y1: k.includes("s") ? Math.max(Math.min(bh, f.y1 + dy), f.y0 + 1) : f.y1,
  };
}

/** Géométrie sans rognage : l'image entière montrée pendant le rognage. */
const uncropped = (p: ImageParams): ImageParams => geometryOf({ ...p, crop: undefined });

export function createImageEdit(deps: ImageEditDeps): ImageEditSession {
  const { ctx, id } = deps;
  let pixelDraft: ImageParams | null = null;
  let crop: { frame: Bounds; readonly full: ImageData; readonly matrix: Matrix } | null = null;
  let picking: ((c: PickedPoint | null) => void) | null = null;
  let drag: Drag | null = null;
  let writing = false;
  let open = true;
  const own = new Set<number>();
  // OJ83 (D7, D12) : pinceau armé, trait en cours (monde, puis pixels de la photo) et curseur clavier (monde).
  let brush: { readonly spec: BrushSpec; readonly onTrait: (t: Trait) => void } | null = null;
  // OS15 (E2-8) : l'image est lue à l'ouverture du trait (`el`), relue sur `changed`, pas à chaque échantillon.
  let stroke: { world: number[]; source: number[]; readonly keyboard: boolean; readonly el: ImageElement | null } | null = null;
  let cursor: [number, number] | null = null;

  const current = (): ImageElement | null => {
    const el = ctx.doc.element(id);
    return el?.kind === "image" ? el : null;
  };
  const strokeImage = (): ImageElement | null => (stroke === null ? current() : stroke.el);
  /** Aperçu posé : rognage (image entière et cadre), sinon brouillon sur la géométrie du document, sinon aucun. */
  function refresh(): void {
    const el = current();
    if (el === null || (crop === null && pixelDraft === null)) deps.setPreview(null);
    else if (crop !== null) {
      const pix = pixelDraft ?? pixelsOf(paramsOf(el.image));
      deps.setPreview({ id, params: { ...uncropped(paramsOf(el.image)), ...pix }, matrix: crop.matrix, frame: crop.frame });
    } else deps.setPreview({ id, params: { ...geometryOf(paramsOf(el.image)), ...(pixelDraft ?? {}) }, matrix: el.transform });
    ctx.requestFrame?.();
  }
  function write(params: ImageParams, geometric: boolean, restore = false): boolean {
    const el = current();
    if (el === null) return false;
    writing = geometric;
    const change = ctx.run({ type: "SetImageParams", id, params, matrix: placeAfter(el.transform, el.image, params), ...(restore ? { restore: true } : {}) });
    writing = false;
    if (change !== null && geometric) own.add(change.version);
    return change !== null;
  }
  function disarm(): void {
    const p = picking;
    picking = null;
    if (p !== null) {
      p(null);
      ctx.stateChanged?.();
    }
  }
  const local = (s: InputSample, m: Matrix): [number, number] | null => {
    const inv = invertMatrix(m);
    return inv === null ? null : applyMatrix(inv, ...screenToWorld(ctx.camera(), s.x, s.y));
  };
  /** Portée de prise des poignées en unités de la boîte affichée (12 px écran). */
  const reach = (m: Matrix): number => {
    const k = screenScale(ctx.camera().zoom, m);
    return k > 0 ? HANDLE_GRAB_PX / k : HANDLE_GRAB_PX;
  };

  /** Vrai si le point monde tombe sur l'image (départ d'un trait). */
  const onImage = (wx: number, wy: number): boolean => {
    const el = current();
    return el !== null && sourcePixelAt(el.transform, el.image, wx, wy, false) !== null;
  };
  /** Trait au doigt, au stylet ou à la souris en cours (le trait clavier n'est pas un geste). */
  const pointerStroke = (): boolean => stroke !== null && !stroke.keyboard;
  /** Rayon du pinceau : en unités monde (aperçu) et en pixels de la photo (trait). */
  const radius = (): { world: number; source: number } => {
    const el = strokeImage();
    const zoom = ctx.camera().zoom;
    const half = (brush?.spec.taillePx ?? 0) / 2;
    const k = el === null ? zoom : screenScale(zoom, el.transform);
    return { world: half / zoom, source: k > 0 ? half / k : half };
  };
  /** Point de la photo sous le point monde, sans bornage : un trait qui déborde garde son vrai chemin (le calcul du
   *  pinceau borne lui-même à la photo) ; jamais ramené sur le bord, où il effacerait une bande non touchée. */
  const sourcePoint = (wx: number, wy: number): [number, number] | null => {
    const el = strokeImage();
    const inv = el === null ? null : invertMatrix(el.transform);
    if (el === null || inv === null) return null;
    const [sx, sy] = displayToSource(el.image, ...applyMatrix(inv, wx, wy));
    return [Math.floor(sx), Math.floor(sy)];
  };
  /** Ajoute un point au trait ; au pointeur, un point à moins d'un quart de rayon du précédent n'ajoute rien (aperçu et
   *  calcul) ; au clavier, chaque pas de flèche compte. */
  const addPoint = (wx: number, wy: number): void => {
    if (stroke === null) return;
    const px = sourcePoint(wx, wy);
    if (px === null) return;
    const n = stroke.source.length;
    if (!stroke.keyboard && n >= 2 && Math.hypot(px[0] - stroke.source[n - 2]!, px[1] - stroke.source[n - 1]!) < Math.max(1, radius().source / 4)) return;
    stroke.world.push(wx, wy);
    stroke.source.push(px[0], px[1]);
  };
  /** Trait fini : rendu à l'appelant ; `send` faux : abandonné. */
  function endStroke(send: boolean): void {
    const st = stroke;
    stroke = null;
    const el = current();
    if (send && st !== null && brush !== null && el !== null && st.source.length >= 2) {
      // Le trait ne peint que la partie visible (rognage) : un débord ne touche pas les pixels cachés.
      const [cx, cy, cw, ch] = cropOf(el.image);
      brush.onTrait({ mode: brush.spec.mode, rayon: radius().source, points: st.source, cadre: [cx, cy, cx + cw, cy + ch] });
    }
    ctx.requestFrame?.();
  }
  /** Centre de l'image affichée, en monde : départ du curseur clavier. */
  const centre = (): [number, number] | null => {
    const el = current();
    if (el === null) return null;
    const [bw, bh] = displaySize(el.image);
    return applyMatrix(el.transform, bw / 2, bh / 2);
  };
  let kept: { readonly path: readonly number[]; readonly r: number; done: number; readonly strokes: { outline: Float32Array; color: string }[] } | null = null;
  /** Aperçu : « Retirer » comme un passage de gomme (la page se montre) ; « Garder » en tracé plein violet clair, disques
   *  aux points et bandes entre eux (la gomme peindrait la couleur de la page et ferait croire à un effacement). */
  const brushLive = (): LivePart => {
    const r = radius().world;
    const path = stroke !== null ? stroke.world : cursor !== null ? [...cursor] : null;
    if (path === null || path.length === 0) return NO_LIVE;
    if (brush?.spec.mode !== "garder") return { strokes: [], erasers: [{ path: new Float32Array(path), radius: r, mode: "partial" }], hidden: NO_LIVE.hidden };
    // OS73 (E2-8) : le chemin d'un trait ne fait que s'allonger ; seuls ses points neufs sont tracés (curseur clavier : un
    // chemin neuf à chaque lecture).
    if (kept === null || kept.path !== path || kept.r !== r) kept = { path, r, done: 0, strokes: [] };
    const strokes = kept.strokes;
    for (let i = kept.done; i + 1 < path.length; i += 2) {
      const x2 = path[i]!, y2 = path[i + 1]!;
      if (i > 0) {
        const x = path[i - 2]!, y = path[i - 1]!, l = Math.hypot(x2 - x, y2 - y);
        if (l !== 0) {
          const nx = (-(y2 - y) / l) * r, ny = ((x2 - x) / l) * r;
          strokes.push({ outline: new Float32Array([x + nx, y + ny, x2 + nx, y2 + ny, x2 - nx, y2 - ny, x - nx, y - ny]), color: BRUSH_KEEP_COLOR });
        }
      }
      const disque = new Float32Array(2 * BRUSH_DISC_SIDES);
      for (let j = 0; j < disque.length; j += 2) {
        disque[j] = x2 + r * UNIT_DISC[j]!;
        disque[j + 1] = y2 + r * UNIT_DISC[j + 1]!;
      }
      strokes.push({ outline: disque, color: BRUSH_KEEP_COLOR });
    }
    kept.done = path.length;
    return { strokes, erasers: [], hidden: NO_LIVE.hidden };
  };

  const gesture: GestureTool = {
    begin(_pointerId, samples) {
      const s = samples[0];
      if (s === undefined) return;
      if (brush !== null) {
        const [wx, wy] = screenToWorld(ctx.camera(), s.x, s.y);
        // Un appui hors de l'image n'ouvre aucun trait (D7).
        if (!onImage(wx, wy)) return;
        stroke = { world: [], source: [], keyboard: false, el: current() };
        addPoint(wx, wy);
        ctx.requestFrame?.();
        return;
      }
      if (picking !== null) {
        const el = current();
        if (el === null) return;
        const px = sourcePixelAt(el.transform, el.image, ...screenToWorld(ctx.camera(), s.x, s.y), false);
        if (px === null) return; // hors de l'image : la pipette reste armée
        const c = deps.colorAt(el.image.asset, px[0], px[1]);
        if (c === null) return; // bitmap pas prêt : la pipette reste armée
        const done = picking;
        picking = null;
        done({ color: c, x: px[0], y: px[1] });
        ctx.stateChanged?.();
        return;
      }
      if (crop === null) return;
      const p = local(s, crop.matrix);
      if (p === null) return;
      const f = crop.frame;
      const h = hitHandle(f, p[0], p[1], reach(crop.matrix));
      if (h !== null) drag = { handle: h, start: p, from: f };
      else if (p[0] >= f.x0 && p[0] <= f.x1 && p[1] >= f.y0 && p[1] <= f.y1) drag = { handle: "move", start: p, from: f };
    },
    extend(_pointerId, samples) {
      if (pointerStroke()) {
        for (const p of samples) addPoint(...screenToWorld(ctx.camera(), p.x, p.y));
        ctx.requestFrame?.();
        return;
      }
      const s = samples[samples.length - 1];
      if (drag === null || crop === null || s === undefined) return;
      const p = local(s, crop.matrix);
      if (p === null) return;
      const [bw, bh] = displaySize(crop.full);
      crop.frame = dragFrame(drag, p[0] - drag.start[0], p[1] - drag.start[1], bw, bh);
      refresh();
    },
    frame() {},
    close(_pointerId, how) {
      drag = null;
      if (pointerStroke()) endStroke(how === "end");
    },
    live: () => (brush !== null ? brushLive() : NO_LIVE),
    active: () => drag !== null || pointerStroke(),
  };

  const session: ImageEditSession = {
    id,
    gesture,
    preview(p) {
      pixelDraft = p === null ? null : pixelsOf(p);
      refresh();
    },
    pick() {
      return session.pickPoint().then((r) => r?.color ?? null);
    },
    pickPoint() {
      if (picking !== null) {
        disarm();
        return Promise.resolve(null);
      }
      if (crop !== null || current() === null) return Promise.resolve(null);
      if (brush !== null) session.brush(null);
      const armed = new Promise<PickedPoint | null>((resolve) => (picking = resolve));
      ctx.stateChanged?.();
      return armed;
    },
    startCrop() {
      const el = current();
      if (el === null || crop !== null) return;
      disarm();
      if (brush !== null) session.brush(null);
      const geom = uncropped(paramsOf(el.image));
      const full: ImageData = { asset: el.image.asset, w: el.image.w, h: el.image.h, ...geom };
      crop = { full, matrix: placeAfter(el.transform, el.image, geom), frame: frameOf(full, cropOf(el.image)) };
      refresh();
      ctx.stateChanged?.();
    },
    finishCrop(apply) {
      if (crop === null) return false;
      const c = cropFromDisplay(crop.full, crop.frame);
      crop = null;
      drag = null;
      const el = current();
      const ok = apply && el !== null && write({ ...geometryOf({ ...paramsOf(el.image), crop: c }), ...pixelsOf(paramsOf(el.image)) }, true);
      refresh();
      ctx.stateChanged?.();
      return ok;
    },
    geometry(next) {
      const el = current();
      if (el === null) return false;
      const ok = write({ ...geometryOf(next), ...pixelsOf(paramsOf(el.image)) }, true);
      refresh();
      return ok;
    },
    commit(p) {
      const el = current();
      if (el === null) return false;
      const ok = write({ ...geometryOf(paramsOf(el.image)), ...pixelsOf(p) }, false);
      if (ok) pixelDraft = null;
      refresh();
      return ok;
    },
    restore() {
      session.cancelMode();
      const ok = write({}, false, true);
      if (ok) pixelDraft = null;
      refresh();
      return ok;
    },
    thumbnail(size) {
      const el = current();
      return el === null ? null : (deps.thumbnail?.(el.image.asset, size) ?? null);
    },
    mode: () => (crop !== null ? "crop" : picking !== null ? "pick" : brush !== null ? "brush" : "idle"),
    brush(b, onTrait) {
      // Même mode, autre taille (réglette) : le trait clavier posé et le curseur sont gardés.
      if (b !== null && onTrait !== undefined && brush !== null && brush.spec.mode === b.mode) {
        brush = { spec: b, onTrait };
        ctx.requestFrame?.();
        return;
      }
      endStroke(false);
      cursor = null;
      if (b === null || onTrait === undefined) brush = null;
      else {
        if (crop !== null) session.finishCrop(false);
        disarm();
        brush = { spec: b, onTrait };
      }
      ctx.stateChanged?.();
      ctx.requestFrame?.();
    },
    brushMove(dx, dy) {
      if (brush === null) return false;
      const c = cursor ?? centre();
      if (c === null) return false;
      const k = BRUSH_STEP_PX / ctx.camera().zoom;
      cursor = [c[0] + dx * k, c[1] + dy * k];
      if (stroke?.keyboard === true) addPoint(...cursor);
      ctx.requestFrame?.();
      return true;
    },
    brushPress() {
      if (brush === null) return false;
      if (stroke?.keyboard === true) {
        endStroke(true);
        return true;
      }
      cursor ??= centre();
      if (cursor === null) return false;
      stroke = { world: [], source: [], keyboard: true, el: current() };
      addPoint(...cursor);
      ctx.requestFrame?.();
      return true;
    },
    brushAbort() {
      endStroke(false);
    },
    keepsDraft: (v) => writing || own.has(v),
    keep(write) {
      writing = true;
      try {
        const change = write();
        if (change !== null) own.add(change.version);
        return change;
      } finally {
        writing = false;
        if (open) refresh();
      }
    },
    changed(v) {
      // OS15 (E2-8) : l'image peut changer pendant un trait au clavier (panneau, annuler) : elle est relue.
      if (stroke !== null) stroke = { ...stroke, el: current() };
      if (!open || writing || own.has(v)) return;
      pixelDraft = null;
      refresh();
    },
    cancelMode() {
      if (crop !== null) session.finishCrop(false);
      else if (brush !== null) session.brush(null);
      else disarm();
    },
    close() {
      if (!open) return;
      open = false;
      disarm();
      crop = null;
      drag = null;
      brush = null;
      stroke = null;
      cursor = null;
      pixelDraft = null;
      deps.setPreview(null);
      ctx.requestFrame?.();
      deps.closed();
    },
  };
  return session;
}
