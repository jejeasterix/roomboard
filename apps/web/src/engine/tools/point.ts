/**
 * Outil Point du Repère (OG73, C4, D32 à D35). Un toucher pose au nœud visé un disque plein et son texte « A (2 ; 3) »,
 * groupés, en une étape (composés dans un extrait vide puis insérés par `ctx.insert`, patron de `trace.ts`). Une poignée
 * de 48 px sur l'origine du repère la déplace de nœud en nœud : un `SetGrid` au relâché, où seul le niveau « axes »
 * change ; un toucher sans glisser sur la poignée ne fait rien (H2-10). Au clavier : le curseur-nœud commun
 * (`node-cursor.ts`), Entrée pose le point, Maj+Entrée pose l'origine, Échap cache. Les points posés gardent place et
 * texte quand l'origine bouge (H1-5). Sans repère, le texte est le nom seul.
 */
import { AXES_KIND, type Change, type Command, type GridLevel } from "../../core/api";
import { pageFrame } from "../page";
import { screenToWorld } from "../camera";
import type { CloseReason } from "../input/gesture";
import { editAction, enterAction, nudgeKey, type KeyLike } from "../input/keys";
import type { ItemStyle } from "../item-style";
import { EMPTY_OVERLAY, type EditOverlay, type TraceOverlay } from "../render/overlay";
import { axesOf, coordsOf, nextPointName, pointLabel, withOrigin } from "../repere";
import { FALLBACK_CHAR_WIDTH, TEXT_LINE_HEIGHT, type Measure } from "../text-layout";
import { samePt, type Pt } from "./grid-walk";
import { magnetOn, magnetPoint } from "./magnet";
import { createNodeCursor } from "./node-cursor";
import { MIN_SHAPE_PX } from "./shape";
import { HOLD_SLOP } from "./table";
import { RING_PX, RING_TOUCH_PX } from "./trace";
import { NO_LIVE, type LivePart, type PointTool, type ToolContext } from "./tool";

/** D32 : diamètre du disque d'un point, en unités de page. */
export const POINT_DISC = 10;
/** D34 : cible de la poignée d'origine, px d'écran (tactile d'abord). */
export const ORIGIN_HANDLE_PX = 48;
/** D32 : écart du texte au point (haut droite), en unités de page. */
const LABEL_GAP = 8;

interface Contact {
  readonly pointerId: number;
  readonly touch: boolean;
  /** Glisser de l'origine (vrai) ou pose d'un point. */
  readonly origin: boolean;
  readonly sx0: number;
  readonly sy0: number;
  moved: number;
  /** Point visé (nœud, ou brut sans aimant) et point du doigt, en monde. */
  aim: Pt;
  at: Pt;
}

/** Maj+Entrée hors champ, hors contrôle et hors composition (les mêmes règles qu'`enterAction`). */
const shiftEnter = (e: KeyLike): boolean =>
  e.key === "Enter" &&
  e.shiftKey &&
  enterAction({ key: e.key, shiftKey: false, ctrlKey: e.ctrlKey, metaKey: e.metaKey, altKey: e.altKey, isComposing: e.isComposing, target: e.target, ...(e.defaultPrevented !== undefined ? { defaultPrevented: e.defaultPrevented } : {}) });

/** `measure` (largeur d'un texte à une taille) : boîte du texte à sa largeur ; absente : estimation large. */
export function createPointTool(ctx: ToolContext, style: () => ItemStyle, measure?: Measure): PointTool {
  let contact: Contact | null = null;
  let hover: Pt | null = null;
  const changed = (): void => ctx.requestFrame?.();
  const nc = createNodeCursor(ctx, changed);

  /** Niveau « axes » montré de la page (grille et niveau visibles), ou null. */
  const shownAxes = (): GridLevel | null => {
    const grid = ctx.doc.page(ctx.page())?.grid ?? null;
    const a = axesOf(grid);
    return grid?.visible === true && a?.visible === true ? a : null;
  };
  /** Nœud visé si l'aimant est allumé, sinon le point brut. */
  const aimOf = (p: Pt): Pt => (magnetOn(ctx) ? magnetPoint(ctx, ctx.page(), p[0], p[1]) : p);

  /** D32 : disque et texte groupés, composés dans un extrait vide, insérés en une transaction ; faux si le cœur refuse. */
  const place = (p: Pt): boolean => {
    if (ctx.insert === undefined) return false;
    const page = ctx.page();
    const texts = ctx.doc.elementIds(page).flatMap((id) => {
      const e = ctx.doc.element(id);
      return e?.kind === "text" ? [e.text.content] : [];
    });
    const axes = shownAxes();
    const label = pointLabel(nextPointName(texts), axes === null ? null : coordsOf(axes, p[0], p[1]));
    const st = style();
    const size = st.fontSize;
    const r = POINT_DISC / 2;
    const frag = ctx.doc.extract(page, []);
    try {
      const fp = frag.pageIds()[0];
      if (fp === undefined) return false;
      const add = (cmd: Command): Change => frag.apply(cmd);
      const disc = add({ type: "AddShape", page: fp, shape: "ellipse", x0: p[0] - r, y0: p[1] - r, x1: p[0] + r, y1: p[1] + r, style: { color: st.color, width: 1 }, fill: st.color }).ids[0];
      const text = add({
        type: "SetText", page: fp, id: null, x: p[0] + LABEL_GAP, y: p[1] - LABEL_GAP - size, content: label, color: st.color, size,
        // Boîte d'une ligne, sans retour à la ligne : la mesure du texte, sinon une estimation large.
        boxWidth: Math.ceil((measure?.(label, size) ?? label.length * size * FALLBACK_CHAR_WIDTH) + size / 2), boxHeight: Math.ceil(size * TEXT_LINE_HEIGHT),
      }).ids[0];
      if (disc === undefined || text === undefined) return false;
      add({ type: "Group", ids: [disc, text] });
      return ctx.insert(frag) !== null;
    } catch {
      return false;
    } finally {
      frag.free();
    }
  };
  /** D34 (relecture OH71) : nœud du niveau de tête le plus proche de `p`, aimant allumé ou non (l'origine reste toujours
   *  sur la grille), borné au cadre de la page ; sans niveau de tête : `p`. */
  const originNode = (p: Pt): Pt => {
    const view = ctx.doc.page(ctx.page());
    const head = view?.grid?.levels.find((l) => l.kind !== AXES_KIND);
    if (view === null || view === undefined || head === undefined || !(head.spacingX > 0) || !(head.spacingY > 0)) return p;
    const f = pageFrame(view);
    const node = (v: number, o: number, sp: number, lo: number, hi: number): number => {
      const k = Math.round((v - o) / sp);
      const kmin = Math.ceil((lo - o) / sp);
      const kmax = Math.floor((hi - o) / sp);
      return o + (kmin <= kmax ? Math.min(kmax, Math.max(kmin, k)) : k) * sp;
    };
    return [
      node(p[0], head.originX, head.spacingX, f?.x0 ?? -Infinity, f?.x1 ?? Infinity),
      node(p[1], head.originY, head.spacingY, f?.y0 ?? -Infinity, f?.y1 ?? Infinity),
    ];
  };
  /** D34 : un `SetGrid` où seul le niveau « axes » change ; rien si l'origine ne bouge pas. */
  const moveOrigin = (p: Pt): boolean => {
    const grid = ctx.doc.page(ctx.page())?.grid ?? null;
    const a = shownAxes();
    if (grid === null || a === null || samePt(p, [a.originX, a.originY])) return false;
    return ctx.run({ type: "SetGrid", page: ctx.page(), grid: withOrigin(grid, p[0], p[1]) }) !== null;
  };

  const key = (e: KeyLike): boolean => {
    const nudge = nudgeKey(e);
    if (nudge !== null) {
      if (nc.at() === null) nc.show(hover);
      else nc.move(nudge.dx < 0 ? "left" : nudge.dx > 0 ? "right" : nudge.dy < 0 ? "up" : "down", Math.abs(nudge.dx) + Math.abs(nudge.dy));
      return true;
    }
    const at = nc.at();
    if (enterAction(e)) {
      if (at === null) return false;
      // Relecture OH71 : Entrée tenue ne pose pas un point par répétition.
      if (e.repeat === true) return true;
      place(at);
      changed();
      return true;
    }
    if (shiftEnter(e)) {
      if (at === null || shownAxes() === null) return false;
      moveOrigin(originNode(at));
      changed();
      return true;
    }
    if (editAction(e) === "escape") {
      if (at === null) return false;
      nc.hide();
      changed();
      return true;
    }
    return false;
  };

  return {
    begin(pointerId, samples) {
      const s = samples[0];
      if (!s || contact !== null) return;
      const raw = screenToWorld(ctx.camera(), s.x, s.y);
      const a = shownAxes();
      const reach = ORIGIN_HANDLE_PX / 2 / ctx.camera().zoom;
      const origin = a !== null && Math.hypot(raw[0] - a.originX, raw[1] - a.originY) <= reach;
      const aim: Pt = origin ? [a.originX, a.originY] : aimOf(raw);
      contact = { pointerId, touch: ctx.pointerType?.() === "touch", origin, sx0: s.x, sy0: s.y, moved: 0, aim, at: raw };
      hover = null;
      nc.hide(); // D30 : le curseur-nœud disparaît au premier geste de pointeur
      changed();
    },
    extend(pointerId, samples) {
      const c = contact;
      if (c === null || c.pointerId !== pointerId || samples.length === 0) return;
      for (const s of samples) c.moved = Math.max(c.moved, Math.hypot(s.x - c.sx0, s.y - c.sy0));
      const s = samples[samples.length - 1]!;
      c.at = screenToWorld(ctx.camera(), s.x, s.y);
      // H2-10 : l'origine ne suit le doigt qu'au-delà du seuil d'un toucher.
      if (!c.origin) c.aim = aimOf(c.at);
      else if (c.moved >= (c.touch ? HOLD_SLOP : MIN_SHAPE_PX)) c.aim = originNode(c.at);
      changed();
    },
    frame() {},
    close(pointerId, how: CloseReason) {
      const c = contact;
      if (c === null || c.pointerId !== pointerId) return;
      contact = null;
      if (how === "end") {
        if (c.origin) moveOrigin(c.aim);
        else place(c.aim);
      }
      changed();
    },
    live(): LivePart {
      const a = shownAxes();
      const c = contact;
      const aim = c !== null ? c.aim : (nc.at() ?? hover);
      const trace: TraceOverlay | null =
        aim === null || c?.origin === true
          ? null
          : {
              ring: { x: aim[0], y: aim[1], r: c?.touch === true ? RING_TOUCH_PX : RING_PX },
              witness: c?.touch === true ? { x: c.at[0], y: c.at[1] } : null,
              halo: null,
              elastic: null,
            };
      if (a === null && trace === null) return NO_LIVE;
      const dragging = c?.origin === true;
      const overlay: EditOverlay = {
        ...EMPTY_OVERLAY,
        ...(trace !== null ? { trace } : {}),
        ...(a !== null ? { origin: dragging ? { x: c.aim[0], y: c.aim[1], active: true } : { x: a.originX, y: a.originY, active: false } } : {}),
      };
      return { ...NO_LIVE, overlay };
    },
    active: () => contact !== null,
    hover(sx, sy) {
      if (contact !== null) return;
      const at = aimOf(screenToWorld(ctx.camera(), sx, sy));
      if (hover !== null && samePt(hover, at)) return;
      hover = at;
      if (nc.at() !== null) nc.show(at);
      else changed();
    },
    leave() {
      contact = null;
      hover = null;
      nc.hide();
    },
    key,
    showCursor: () => nc.show(hover),
  };
}
