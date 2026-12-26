/**
 * Outil Sélection (D15, D38, CL4-10, CL4-11) : clic = l'élément le plus haut (6 px écran), Maj = ajouter ou retirer,
 * glisser dans le vide = rectangle (éléments entièrement inclus), glisser un élément = le déplacer, 8 poignées =
 * redimensionner autour de la poignée opposée (Maj : proportions). Aperçu : éléments masqués de la scène et redessinés
 * en fantômes avec la matrice provisoire (CL4-1) ; une seule Transform au relâché ; "cancel" et "abort" n'écrivent
 * rien (D39) ; un clic sans glisser (< 2 px écran) non plus. Un seul pointeur à la fois (CL4-14).
 * C10b (F10) : un toucher sans glisser (< 8 px écran, REVEAL_TAP_PX), sans Maj, sur une cellule ombrée du tableau le plus
 * haut sous le point l'ouvre ou la referme (`SetTableLook` `open`, une étape), sélection inchangée ; au-delà, le glisser sélectionne et déplace.
 * C3 (Z2) : un clic prend le groupe extérieur entier, Maj+clic l'ajoute ou le retire entier, le rectangle ne prend un
 * groupe qu'entier (`engine/groups.ts`).
 * personnalisation-3 (DA3) : glisser vers une case par `cell-drop.ts`, 4 points d'appel.
 * OI68 (T5, D5, D8, D9, D32) : glisser un cadre par `frame-drop.ts` : la sélection montrée reste le cadre seul (D8), ses
 * membres n'entrent qu'au calcul du glisser (`carried`, puis `widen` pour les liés des tableaux) ; chevauchement refusé
 * au lâcher et au redimensionnement (avis, rien d'écrit) ; un cadre A4 seul garde ses proportions.
 */
import type { Bounds, LinkDir, Matrix, ShapeElement, ElementView } from "../../core/api";
import { planRotate, planRotateAbout, reachOfKind, rotationMatrix, rotationOf, splitCellGuests, type ArrangeMember } from "../../core/arrange";
import { IDENTITY_MATRIX } from "../../core/shapes";
import { normDeg } from "../../instruments/model";
import { screenToWorld, worldToScreen } from "../camera";
import { editAction, enterAction, nudgeKey } from "../input/keys";
import { BUBBLE_GAP_PX, BUBBLE_GAP_TOUCH_PX, type TraceHud } from "../../ui/trace-hud";
import { mirrorMembers } from "./mirror";
import { createMirrorMode } from "./select-mirror";
import { NONE, editsPointsOnTap, endHandles, grabbedHandle, isLine, isNode, norm, pivotOf, union } from "./select-geom";
import type { Dir } from "./grid-walk";
import type { CloseReason } from "../input/gesture";
import { isDoubleTap, type Tap } from "../input/double-tap";
import type { InputSample } from "../input/sampler";
import { dragCopyOf } from "../../core/look";
import { BOUND_DRAG_PX, dragLine, linkHandles, linkedCopy, pickHandle, pickLink, pointHandles, worldPoints, type DraggedLine, type PointHit } from "./line-points";
import { EMPTY_OVERLAY, type EditOverlay, type GhostView, type ShapePreview } from "../render/overlay";
import {
  handlePoint,
  hitMoveHandle,
  hitRotateHandle,
  isAxisAligned,
  isIdentity,
  matrixAngle,
  resizeMatrix,
  rotateAngle,
  transformBounds,
  translateMatrix,
  type HandleId,
} from "./handles";
import { REFUSED, type CellDrop } from "./cell-drop";
import type { FrameDrop } from "./frame-drop";
import { FRAME_OVERLAP_MESSAGE, isFrameView } from "../frames";
import { expandToGroups, keepWholeGroups, viewsOf, type GroupedView } from "../groups";
import { cellContent, cellLook, tableAt } from "../table-geom";
import type { LivePart, RotationCenter, SelectionTool, ToolContext } from "./tool";
import { startAlign, type Align, type GuideLine } from "./guides";
import { magnetPoint } from "./magnet";
import { realMoney } from "../maths/money";
import { HOLD_MS, HOLD_SLOP } from "./table";
import { createNodeCursor, type NodeCursor } from "./node-cursor";
import { CENTER_MENU_PX, type CellMenu } from "../../ui/cell-menu";

export const SELECT_TOL_PX = 6;
export const DRAG_THRESHOLD_PX = 2;
/** Toucher qui révèle un ombrage (F10, HB-24) : seuil propre, le glisser de 2 px est trop petit au doigt. */
export const REVEAL_TAP_PX = 8;
/** OH47 (#21) : entrée du menu de l'appui long sur une partie vide de la page. */
export const CENTER_LABEL = "Centre de rotation";
/** OH47 (#21, #23) : entrée du menu de l'appui long sur la marque du centre. */
export const REMOVE_CENTER_LABEL = "Retirer le centre";
/** OH47 (#23) : portée de la marque, px d'écran (cible de 48 px). */
export const CENTER_GRAB_PX = 24;
/** OH47 (#16, H2-3) : bulle d'une rotation au clavier, cachée 1,5 s après la dernière touche. */
export const BUBBLE_KEY_MS = 1500;
/** OH47 (#14) : angle total arrondi au degré, ramené à 0-359° (jamais « −30° » ni « 360° »). */
const turnText = (deg: number): string => `${normDeg(Math.round(deg))}°`;

type Mode = "move" | "copy" | "resize" | "band" | "none" | "tap-shade" | "line-end" | "line-mid" | "link" | "rotate" | "center";

/** Cellule ombrée retenue au `begin` (F10), révélée au `close` si le pointeur n'a pas glissé. */
interface Reveal {
  readonly id: string;
  readonly row: string;
  readonly col: string;
  readonly open: boolean;
}

interface Drag {
  /** OT91 : la sélection tient une pièce ou un billet au vrai dessin ; lu au premier redimensionnement. */
  money?: boolean;
  readonly pointerId: number;
  /** `tap-shade` devient `move` au-delà de `REVEAL_TAP_PX`. */
  mode: Mode;
  readonly x0: number;
  readonly y0: number;
  x: number;
  y: number;
  readonly zoom: number;
  readonly handle: HandleId | null;
  readonly base: Bounds | null;
  /** OT70 : accroche du geste (grille et repères), ouverte au premier déplacement. */
  align?: Align;
  readonly shift: boolean;
  readonly reveal: Reveal | null;
  /** OG12 : poignée de point prise, direction « + », ligne liée (seuil 10 px), cible touchée, doigt ; premier échantillon. */
  readonly hit?: PointHit;
  readonly link?: LinkDir;
  bound?: boolean;
  target?: string | null;
  readonly touch?: boolean;
  /** OG33 (lot 2b) : rotation : centre du cadre, angle de départ de l'objet seul (pas de 15° absolu), membres lus au
   *  `begin` (`angle0`, pas `base` : `base` est le cadre du redimensionnement). */
  readonly pivot?: readonly [number, number];
  readonly angle0?: number;
  readonly members?: readonly ArrangeMember[];
  /** OH47 (#24, #26) : rotation autour du centre posé (`pivot`) : aperçu `planRotateAbout`, écrit `rotateAbout`. */
  readonly about?: boolean;
  /** `members` sans les éléments logés dans la case d'un tableau choisi, `guests` : [élément, tableau] (lus au `begin`, D28). */
  readonly guests?: ReadonlyArray<readonly [string, string]>;
  /** OG73 (L2) : minuteur de l'appui long qui arme la copie (doigt, stylet) ; `armed` : copie armée. */
  hold?: ReturnType<typeof setTimeout> | null;
  armed?: boolean;
  /** OT73 : cadre de sélection au doigt : la sélection d'avant est vidée. */
  cleared?: boolean;
  /** OH47 (#23) : glisser de la marque du centre : écart (monde) entre la marque et le point d'appui. */
  grab?: readonly [number, number];
  /** OI68 (D8) : ce que le déplacement ou la copie emporte, lu une fois par geste ; `framed` : la sélection a un cadre. */
  carry?: { readonly ids: readonly string[]; readonly framed: boolean };
  readonly t: number;
  readonly sx: number;
  readonly sy: number;
}

const pointerTypeOf = (s: InputSample): string | undefined => (s as { readonly pointerType?: string }).pointerType;

export function createSelectTool(ctx: ToolContext, cellDrop?: CellDrop, hud?: TraceHud, menu?: CellMenu, frameDrop?: FrameDrop): SelectionTool {
  let selection: string[] = [];
  // OH47 (#20, DA-4) : le centre de rotation vit dans l'outil, comme l'axe du Symétrique : jamais au document ni annulable.
  let center: RotationCenter | null = null;
  /** OH47 (#22) : curseur-nœud du mode centre (partagé avec le Tracé et le Point) ; null : mode fermé. */
  let cursor: NodeCursor | null = null;
  const shownCenter = (): RotationCenter | null => (center !== null && center.page === ctx.page() ? center : null);
  const exitCenter = (): void => {
    if (cursor === null) return;
    cursor.hide();
    cursor = null;
    ctx.requestFrame?.();
  };
  /** Centre posé au point visé par le curseur-nœud. */
  const centerAtCursor = (nc: NodeCursor): void => {
    const p = nc.at();
    if (p !== null) center = { page: ctx.page(), x: p[0], y: p[1] };
  };
  const { state: mirrorState, exit: exitMirror, open: openMirror, write: writeMirror, aim: aimMirror, live: mirrorLive, key: axisKey } = createMirrorMode(ctx, hud, () => selection, exitCenter);
  let drag: Drag | null = null;
  let lastTap: (Tap & { id: string }) | null = null;
  let first: InputSample | null = null;
  // Sélection au début de l'appui (avant qu'il ne la change) : un double toucher exige que l'objet y fût déjà.
  let selBefore: readonly string[] = [];
  /** OT73 : au doigt, un appui dans le vide garde la sélection jusqu'à son premier mouvement ou son lever : un second doigt
   *  peut encore arriver, et rien ne doit clignoter. */
  const waiting = (d: Drag): boolean => d.mode === "band" && d.touch === true && !d.shift && !d.cleared;
  const one = (): ElementView | null => (selection.length === 1 ? ctx.doc.element(selection[0]!) : null);
  /** OH49 (#5) : un solide choisi seul (index de la session, `ctx.solidOf`). */
  const loneSolid = (): string | null => {
    const id = selection.length === 1 ? selection[0] : undefined;
    return id !== undefined && (ctx.solidOf?.(id) ?? null) !== null ? id : null;
  };
  /** OG23 : poignée « Déplacer » d'un objet `dragCopy` ; OH49 (#5) : aussi d'un solide choisi seul (le doigt le tourne). */
  const moveHandleOn = (): boolean => selectionState().dragCopy || loneSolid() !== null;
  // personnalisation-3 (D28) : pendant un glisser, la vue de l'élément seul (OG12 : ligne, nœud) est lue une fois, au
  // premier aperçu ; aucun element() par image. Le glisser est muté en place : la clé tient jusqu'à sa fin.
  const dragViews = new WeakMap<Drag, ElementView | null>();
  const oneOf = (d: Drag | null): ElementView | null => {
    if (d === null) return one();
    if (!dragViews.has(d)) dragViews.set(d, one());
    return dragViews.get(d) ?? null;
  };

  const world = (s: InputSample): [number, number] => screenToWorld(ctx.camera(), s.x, s.y);
  /** Fusion OG12 × OG23 : la poignée « Déplacer » d'un objet `dragCopy` (28 px au-dessus du cadre) recouvre le « + » du
   *  haut d'OG12 (40 px) ; le geste contextuel prime dans son contexte : avec « Glisser une copie », le « + » du haut
   *  s'efface (Alt+Maj+↑ le garde), les trois autres restent ; sans la propriété, les quatre « + ». */
  const nodeLinks = (frame: Bounds, zoom: number) =>
    moveHandleOn() ? linkHandles(frame, zoom).filter((h) => h.dir !== "up") : linkHandles(frame, zoom);
  const stopHold = (d: Drag): void => {
    if (d.hold) clearTimeout(d.hold);
    d.hold = null;
  };
  const moved = (d: Drag): boolean => Math.hypot(d.x - d.x0, d.y - d.y0) * d.zoom >= (d.bound ? BOUND_DRAG_PX : DRAG_THRESHOLD_PX);

  /** OG33 : poignée de rotation et poignées de taille, lues une fois par version du document et par sélection (D28) ;
   *  OH29 : le cadre et « Glisser une copie » aussi (relus à chaque image : 25 ms sur une page dense de 156 éléments). */
  interface SelectionState {
    readonly rotate: boolean;
    readonly turned: boolean;
    readonly dragCopy: boolean;
    readonly bounds: Bounds | null;
  }
  let selectionMemo: (SelectionState & { readonly key: string }) | null = null;
  const selectionState = (): SelectionState => {
    const key = `${ctx.doc.version()}|${selection.join(",")}`;
    if (selectionMemo?.key !== key) {
      const views = selection.map((id) => ctx.doc.element(id));
      selectionMemo = {
        key,
        rotate: views.some((v) => v !== null && reachOfKind(v.kind) === "matrix"),
        turned: views.some((v) => v !== null && !isAxisAligned(v.transform)),
        dragCopy: views.some((v) => dragCopyOf(v?.look)),
        bounds: ctx.doc.bounds(selection),
      };
    }
    return selectionMemo;
  };
  /** Membres de l'aperçu, lus au `begin` : portée de `reachOfKind` et boîte d'accroche du cœur (`snap_box`, query.rs :
   *  forme = boîte (0, 0)-(w, h) placée par sa transformation, sans le trait ; autre genre : `bounds`). La boîte avec le
   *  trait décalerait le pivot de sa demi-épaisseur : l'aperçu ne serait plus l'écrit. */
  const rotateMembers = (): ArrangeMember[] =>
    selection.flatMap((id) => {
      const v = ctx.doc.element(id);
      const reach = v === null ? null : reachOfKind(v.kind);
      if (v === null || reach === null) return [];
      const b = v.kind === "shape" ? transformBounds(v.transform, { x0: 0, y0: 0, x1: v.shape.w, y1: v.shape.h }) : ctx.doc.bounds([id]);
      return b === null ? [] : [{ id, reach, bounds: b }];
    });
  /** Angle du glisser de rotation ; Maj (ou second doigt tardif, porté par `shift`) : pas de 15° absolu (choix 5). */
  const turnOf = (d: Drag): number =>
    d.pivot === undefined ? 0 : rotateAngle(d.pivot[0], d.pivot[1], d.x0, d.y0, d.x, d.y, ctx.shift?.() === true, d.angle0 ?? 0);
  /** OH47 (#24) : angle du glisser autour du centre posé, ramené à [−180, 180] : `rotateAngle` rend la différence brute de
   *  deux `atan2` (]−360, 360[), qui franchit la coupure ±180° quand le centre est loin de la poignée (90° rendu −270°).
   *  Aperçu et écrit lisent cette même valeur ; sans centre, `turnOf` tel quel (rotation d'aujourd'hui). */
  const angleOf = (d: Drag): number => {
    const a = moved(d) ? turnOf(d) : 0;
    return d.about === true ? a - 360 * Math.round(a / 360) : a;
  };
  /** OH47 (#16) : minuteur de la bulle du clavier (`showAngle`), un seul, remis à chaque appel. */
  let bubbleTimer: ReturnType<typeof setTimeout> | null = null;
  const stopBubbleTimer = (): boolean => {
    if (bubbleTimer === null) return false;
    clearTimeout(bubbleTimer);
    bubbleTimer = null;
    return true;
  };
  /** OH47 (#14, #15) : bulle de l'angle total (élément seul : son angle + celui du glisser) au-dessus du doigt ; aucune
   *  lecture du document (D28). */
  const showTurn = (d: Drag): void => {
    if (hud === undefined) return;
    stopBubbleTimer();
    const text = turnText((d.angle0 ?? 0) + angleOf(d));
    const gap = d.touch === true ? BUBBLE_GAP_TOUCH_PX : BUBBLE_GAP_PX;
    hud.show({ at: null, canFinish: false, canRemove: false, label: null, bubble: { text, at: worldToScreen(ctx.camera(), d.x, d.y), gap } });
  };

  /** Vues de la page montrée (C3, Z2), lues au geste, jamais gardées. */
  const pageViews = (): GroupedView[] => viewsOf(ctx.doc, ctx.doc.elementIds(ctx.page()));
  const widen = (ids: string[], views: readonly GroupedView[]): string[] => cellDrop?.expand(ids, views) ?? ids;
  /** Ce qu'un appui sur `id` prend : son groupe extérieur entier (C3) et, pour un tableau, ses objets logés (D6). OS11 (L2-6) :
   *  un objet sans groupe qui n'est pas un tableau est seul ; la page n'est pas lue. */
  const unitOf = (id: string): string[] => {
    const v = ctx.doc.element(id);
    if (v !== null && v.kind !== "table" && (v.group?.length ?? 0) === 0) return [id];
    const views = pageViews();
    return widen(expandToGroups([id], views), views);
  };
  /** OI68 (D8) : ids que le glisser déplace ou copie ; jamais versés dans `selection` (patron `widen` au clic refusé). */
  const carryOf = (d: Drag): { readonly ids: readonly string[]; readonly framed: boolean } => {
    if (d.carry !== undefined) return d.carry;
    const framed = frameDrop !== undefined && selection.some((id) => isFrameView(ctx.doc.element(id)));
    d.carry = { ids: framed && frameDrop !== undefined ? widen(frameDrop.carried(selection), pageViews()) : selection, framed };
    return d.carry;
  };
  /** D32 : case visée (`cellDrop`), sinon cadre qui contiendra la sélection ; jamais une case pour un cadre glissé. */
  const targetOf = (d: Drag, m: Matrix): Bounds | null =>
    (carryOf(d).framed ? null : (cellDrop?.target(selection, d.x, d.y) ?? null)) ?? frameDrop?.target(selection, m) ?? null;

  /** Une copie laisse l'original en place : il sert de repère. */
  const alignOf = (d: Drag): Align => (d.align ??= startAlign(ctx, selection, d.mode === "resize" ? selection : d.mode === "copy" ? [] : carryOf(d).ids));
  /**
   * Déplacement du glisser (C9, G7, G8 ; OT70) : aimanté depuis le déplacement brut, à chaque image et au relâché
   * (l'aperçu et la Transform écrite sont le même calcul) ; brut si Alt est tenue.
   */
  const moveDelta = (d: Drag): readonly [number, number] => alignOf(d).move(d.x - d.x0, d.y - d.y0);
  /** OT70 : lignes montrées pendant le glisser ; aucune quand une case attend l'objet : il ne se posera pas là. */
  const guidesOf = (d: Drag, m: Matrix): readonly GuideLine[] =>
    d.mode === "move" && !carryOf(d).framed && (cellDrop?.target(selection, d.x, d.y) ?? null) !== null ? [] : alignOf(d).lines(m, d.mode === "resize" ? d.handle : null);

  /** Matrice provisoire du glisser ; identité tant que le seuil n'est pas franchi. */
  const matrixOf = (d: Drag): Matrix => {
    if (!moved(d)) return IDENTITY_MATRIX;
    if (d.mode === "move" || d.mode === "copy") return translateMatrix(...moveDelta(d));
    if (d.mode === "resize" && d.base && d.handle) {
      // OI68 (D9) : un cadre A4 seul garde ses proportions sans Maj.
      // OT91 : une pièce ou un billet au vrai dessin aussi (étiré, un billet le perdrait).
      d.money ??= selection.some((id) => {
        const el = ctx.doc.element(id);
        return el?.kind === "shape" && realMoney(el) !== null;
      });
      const keep = ctx.shift?.() === true || d.money || frameDrop?.keepsRatio(selection) === true;
      // G5 (OG69), OT70 : aimanté sur la boîte d'accroche ; sinon la poignée du cadre suit le pointeur.
      const snapped = alignOf(d).resize(d.handle, d.x - d.x0, d.y - d.y0, keep);
      if (snapped !== null) return snapped;
      const [gx, gy] = handlePoint(d.base, d.handle);
      return resizeMatrix(d.base, d.handle, gx + d.x - d.x0, gy + d.y - d.y0, keep);
    }
    return IDENTITY_MATRIX;
  };

  const startDrag = (pointerId: number, mode: Mode, x: number, y: number, extra: { handle?: HandleId; base?: Bounds; reveal?: Reveal; hit?: PointHit; link?: LinkDir; bound?: boolean; target?: string | null; touch?: boolean; pivot?: readonly [number, number]; angle0?: number; members?: readonly ArrangeMember[]; about?: boolean; guests?: ReadonlyArray<readonly [string, string]> } = {}): void => {
    drag = {
      pointerId,
      mode,
      x0: x,
      y0: y,
      x,
      y,
      zoom: ctx.camera().zoom,
      handle: extra.handle ?? null,
      base: extra.base ?? null,
      shift: ctx.shift?.() === true,
      reveal: extra.reveal ?? null,
      ...(extra.hit ? { hit: extra.hit } : {}),
      ...(extra.link ? { link: extra.link } : {}),
      bound: extra.bound === true,
      target: extra.target ?? null,
      touch: extra.touch === true,
      ...(extra.pivot ? { pivot: extra.pivot } : {}),
      ...(extra.angle0 !== undefined ? { angle0: extra.angle0 } : {}),
      ...(extra.members ? { members: extra.members } : {}),
      ...(extra.about === true ? { about: true } : {}),
      ...(extra.guests ? { guests: extra.guests } : {}),
      t: first?.t ?? 0,
      sx: first?.x ?? 0,
      sy: first?.y ?? 0,
    };
  };

  /** Ligne après le glisser d'une poignée : bout déplacé (aimanté, Maj 15°) et lié sous le doigt, ou point inséré. Les
   *  poignées hors édition n'offrent que les deux bouts : l'indice 1 est le dernier point. */
  const draggedLine = (v: ShapeElement, d: Drag): DraggedLine => {
    const hit = d.hit!;
    const norm: PointHit = hit.kind === "point" && hit.index !== 0 ? { kind: "point", index: worldPoints(v).length - 1 } : hit;
    return dragLine(ctx, v, norm, d.x, d.y, d.zoom, d.touch === true);
  };

  /** Cellule ombrée sous (x, y) monde du tableau `id` (ancre d'une zone), ou null. */
  const shadedCellAt = (id: string, x: number, y: number): Reveal | null => {
    const h = tableAt(ctx.doc, ctx.page(), x, y);
    if (h?.id !== id) return null;
    const r = h.table.rows[h.cell.row];
    const k = h.table.cols[h.cell.col];
    if (r === undefined || k === undefined) return null;
    return cellContent(h.table, r.id, k.id).shade === null ? null : { id, row: r.id, col: k.id, open: cellLook(h.table, r.id, k.id).open };
  };

  /** Aperçu de l'outil sans la marque du centre. */
  const liveBase = (): LivePart => {
    const mm = mirrorState();
    if (mm !== null) return mirrorLive(mm);
    const d = drag;
    if (d && d.mode === "band" && !waiting(d)) {
      return { strokes: [], erasers: [], hidden: NONE, overlay: { ...EMPTY_OVERLAY, band: norm(d.x0, d.y0, d.x, d.y) } };
    }
    if (selection.length === 0) return { strokes: [], erasers: [], hidden: NONE };
    const bounds = selectionState().bounds;
    const zoom = ctx.camera().zoom;
    const v = oneOf(d);
    if (isLine(v)) {
      // n° 39 : ligne seule : un point à chaque bout, un milieu ; aucun cadre à 8 poignées.
      if (d && (d.mode === "line-end" || d.mode === "line-mid") && moved(d) && d.hit) {
        const next = draggedLine(v, d);
        const p = next.pts;
        const a = p[0]!;
        const z = p[p.length - 1]!;
        const inner = p.slice(1, -1).flat();
        const preview: ShapePreview = {
          shape: v.shape.shape, x0: a[0], y0: a[1], x1: z[0], y1: z[1], style: v.style, fill: null,
          ...(v.look ? { look: v.look } : {}),
          ...(inner.length > 0 ? { points: inner } : {}),
        };
        const overlay: EditOverlay = { ...EMPTY_OVERLAY, shapes: [preview], points: pointHandles(p, [], zoom, false), bind: next.hint };
        return { strokes: [], erasers: [], hidden: new Set([v.id]), overlay };
      }
      // OG23 (T11) : une ligne `dragCopy` glissée laisse l'original peint, seul le fantôme suit (comme les autres genres).
      const m = d && (d.mode === "move" || d.mode === "copy") ? matrixOf(d) : IDENTITY_MATRIX;
      const dragging = !isIdentity(m);
      const armed = d?.armed === true;
      const { pts, mids } = endHandles(v);
      const overlay: EditOverlay = {
        ...EMPTY_OVERLAY,
        ghosts: dragging || armed ? [{ id: v.id, matrix: m }] : [],
        ...(dragging || armed ? {} : { points: pointHandles(pts, [], zoom, mids) }),
        ...(armed ? { copyBadges: [...selection] } : {}),
        target: dragging && d?.mode === "move" ? targetOf(d, m) : null,
        ...(dragging && d ? { guides: guidesOf(d, m) } : {}),
      };
      return { strokes: [], erasers: [], hidden: dragging && d?.mode !== "copy" ? new Set(selection) : NONE, overlay };
    }
    // OG33 : un fantôme par membre, selon le plan du cœur (`planRotate`) : un texte glisse sans tourner, comme écrit.
    // OH47 (#24, #27) : centre posé : le plan est `planRotateAbout` (celui que `rotateAbout` écrit), jamais `planRotate`,
    // qui tourne autour du centre des boîtes ; un invité d'une case suit la matrice de son tableau ; « garder » : rien de
    // masqué, l'original reste peint et le fantôme montre la copie (comme le glisser d'une copie).
    if (d && d.mode === "rotate" && d.pivot && d.members) {
      const angle = angleOf(d);
      const units = [{ members: d.members }];
      const about = d.about === true;
      const plan = about ? planRotateAbout(units, angle, d.pivot[0], d.pivot[1]) : planRotate(units, angle);
      const of = new Map(plan);
      const guests: GhostView[] = (d.guests ?? []).flatMap(([id, table]) => {
        const matrix = of.get(table);
        return matrix === undefined ? [] : [{ id, matrix }];
      });
      const ghosts: GhostView[] = [...plan.map(([id, matrix]) => ({ id, matrix })), ...guests];
      const full = about ? (plan.length > 0 ? rotationMatrix(d.pivot[0], d.pivot[1], angle) : null) : rotationOf(units, angle);
      const turning = ghosts.length > 0;
      const keep = about && ctx.keepOriginal?.() === true;
      const overlay: EditOverlay = {
        ...EMPTY_OVERLAY,
        ghosts,
        frame: bounds === null ? null : turning && full !== null ? transformBounds(full, bounds) : bounds,
        handles: !turning,
        ...(turning ? {} : { rotate: true }),
      };
      return { strokes: [], erasers: [], hidden: turning && !keep ? new Set(ghosts.map((g) => g.id)) : NONE, overlay };
    }
    const m = d && (d.mode === "move" || d.mode === "copy" || d.mode === "resize") ? matrixOf(d) : IDENTITY_MATRIX;
    const dragging = !isIdentity(m);
    const copying = dragging && d?.mode === "copy";
    const armed = d?.armed === true;
    // OI68 (D8) : fantômes et masque sur ce que le glisser emporte (cadre + membres) ; le cadre de la sélection reste le sien.
    const shown = d && (d.mode === "move" || d.mode === "copy") ? carryOf(d).ids : selection;
    const clash = dragging && d && (d.mode === "move" || d.mode === "resize") ? (frameDrop?.clash(selection, m) ?? null) : null;
    const overlay: EditOverlay = {
      ...EMPTY_OVERLAY,
      ghosts: dragging || armed ? shown.map((id) => ({ id, matrix: m })) : [],
      frame: bounds === null ? null : dragging ? transformBounds(m, bounds) : bounds,
      handles: !dragging && !armed,
      move: !dragging && !armed && moveHandleOn(),
      ...(armed ? { copyBadges: [...selection] } : {}),
      target: dragging && d?.mode === "move" ? targetOf(d, m) : null,
      ...(clash !== null ? { clash } : {}),
      ...(dragging && d ? { guides: guidesOf(d, m) } : {}),
      ...(isNode(v) && !dragging && bounds ? { links: nodeLinks(bounds, zoom) } : {}),
      ...(d === null && selectionState().rotate ? { rotate: true } : {}),
      ...(selectionState().turned ? { noResize: true } : {}),
    };
    // Copie : l'original reste peint (rien de masqué), seul le fantôme suit le doigt.
    return { strokes: [], erasers: [], hidden: dragging && !copying ? new Set(shown) : NONE, overlay };
  };

  return {
    pressedSolid() {
      const d = drag;
      const id = loneSolid();
      return d !== null && d.mode === "move" && id !== null && d.target === id ? id : null;
    },
    begin(pointerId, samples) {
      const s = samples[0];
      if (drag !== null || !s) return;
      // OG73 (D23) : en mode Axe, un toucher vise la ligne la plus proche, même sur la sélection ; la sélection reste.
      const mirror = mirrorState();
      if (mirror !== null) {
        if (mirror.pointerId !== null) return;
        mirror.pointerId = pointerId;
        aimMirror(mirror, s);
        return;
      }
      first = s;
      selBefore = selection;
      const [x, y] = world(s);
      const zoom = ctx.camera().zoom;
      const shift = ctx.shift?.() === true;
      const frame = selection.length > 0 ? ctx.doc.bounds(selection) : null;
      const v = one();
      const touch = ctx.pointerType?.() === "touch";
      if (isLine(v)) {
        const { pts, mids } = endHandles(v);
        const hit = pickHandle(pts, x, y, zoom, touch, mids);
        if (hit) {
          startDrag(pointerId, hit.kind === "point" ? "line-end" : "line-mid", x, y, { hit, touch });
          return;
        }
      } else if (isNode(v) && frame) {
        const dir = pickLink(nodeLinks(frame, zoom), x, y, zoom);
        if (dir) {
          startDrag(pointerId, "link", x, y, { link: dir });
          return;
        }
      }
      // Poignée cherchée avant hitTest, Maj tenue ou non : Maj sur une poignée = proportions (D15, CL4-11).
      // OG23 (T11) : la poignée « Déplacer » déplace l'original d'un objet `dragCopy`, comme avant la propriété.
      // T18 : la poignée de taille prime dans sa portée ; la zone « Déplacer » du doigt (22 px) la recouvre sinon.
      // n° 39 : une ligne seule n'a pas de cadre à 8 poignées.
      // OG33 (choix 7) : un objet tourné hors des quarts de tour n'a plus de poignée de taille.
      const h = frame && !isLine(v) && !selectionState().turned ? grabbedHandle(frame, x, y, zoom) : null;
      if (frame && h) {
        startDrag(pointerId, "resize", x, y, { handle: h, base: frame });
        return;
      }
      // OG33 (lot 2b) : poignée de rotation (choix 4) ; Maj ou doigt tardif : pas de 15° (choix 5).
      if (frame && !isLine(v) && selectionState().rotate && hitRotateHandle(frame, x, y, zoom, pointerTypeOf(s))) {
        // OH47 (#26) : centre posé sur la page montrée : pivot = le centre ; l'invité d'une case sort des membres (#25).
        const c = shownCenter();
        // C1 : centre posé : les membres de `rotateAbout` (`mirrorMembers`, un remplissage y tourne) ; sinon ceux du `Rotate`
        // du cœur (`rotateMembers`, boîtes d'accroche). L'aperçu fait le calcul de l'écrit.
        const members = c !== null ? mirrorMembers(ctx.doc, selection) : rotateMembers();
        // Les deux voies : le cœur sort l'objet logé des membres et lui donne le mouvement de son tableau.
        const split = splitCellGuests(members, (id) => ctx.doc.element(id)?.cell?.[0] ?? null);
        startDrag(pointerId, "rotate", x, y, {
          pivot: c !== null ? [c.x, c.y] : (pivotOf(split.members) ?? [(frame.x0 + frame.x1) / 2, (frame.y0 + frame.y1) / 2]),
          angle0: v === null ? 0 : matrixAngle(v.transform),
          members: split.members,
          guests: split.guests,
          ...(c !== null ? { about: true } : {}),
          touch: (ctx.pointerType?.() ?? pointerTypeOf(s)) === "touch",
        });
        return;
      }
      if (frame && moveHandleOn() && hitMoveHandle(frame, x, y, zoom, pointerTypeOf(s))) {
        startDrag(pointerId, "move", x, y);
        return;
      }
      // OH47 (#23) : la marque du centre se glisse au doigt, mode centre ou non ; appui long sur elle : « Retirer le centre ».
      const c = shownCenter();
      if (c !== null && Math.hypot(c.x - x, c.y - y) * zoom < CENTER_GRAB_PX) {
        startDrag(pointerId, "center", x, y);
        const d = drag as Drag | null;
        if (d === null) return;
        d.grab = [c.x - x, c.y - y];
        if (menu !== undefined && (ctx.pointerType?.() ?? pointerTypeOf(s)) !== "mouse") {
          d.hold = setTimeout(() => {
            d.hold = null;
            if (drag !== d || d.mode !== "center" || Math.hypot(d.x - d.x0, d.y - d.y0) * d.zoom >= HOLD_SLOP) return;
            d.mode = "none";
            const remove = (): void => {
              center = null;
              exitCenter();
              ctx.stateChanged?.();
              ctx.requestFrame?.();
            };
            menu.open(d.sx, d.sy, [{ id: "remove-center", label: REMOVE_CENTER_LABEL, run: remove }], { size: CENTER_MENU_PX });
            ctx.requestFrame?.();
          }, HOLD_MS);
        }
        return;
      }
      const hit = ctx.doc.hitTest(ctx.page(), x, y, SELECT_TOL_PX / zoom);
      if (hit !== null) {
        // F10 : sans Maj, une cellule ombrée du tableau le plus haut est retenue ; le relâché décide.
        const reveal = shift ? null : shadedCellAt(hit, x, y);
        if (reveal !== null) {
          startDrag(pointerId, "tap-shade", x, y, { reveal });
          return;
        }
        const unit = unitOf(hit);
        if (shift) {
          selection = selection.includes(hit)
            ? selection.filter((id) => !unit.includes(id))
            : union(selection, unit);
          startDrag(pointerId, "none", x, y);
          return;
        }
        if (!selection.includes(hit)) selection = unit;
        const sel = one();
        startDrag(pointerId, selectionState().dragCopy ? "copy" : "move", x, y, { bound: isLine(sel) && !!(sel.shape.start || sel.shape.end), target: hit, touch });
        // OG73 (L2) : appui long au doigt ou au stylet (jamais la souris) : la copie s'arme si le doigt n'a pas bougé.
        const d = drag as Drag | null;
        if (d !== null && d.mode === "move" && (ctx.pointerType?.() ?? pointerTypeOf(s)) !== "mouse") {
          d.hold = setTimeout(() => {
            d.hold = null;
            if (drag !== d || d.mode !== "move" || Math.hypot(d.x - d.x0, d.y - d.y0) * d.zoom >= HOLD_SLOP) return;
            d.mode = "copy";
            d.armed = true;
            delete d.align; // l'original, qui reste, devient un repère
            ctx.requestFrame?.();
          }, HOLD_MS);
        }
        return;
      }
      // OH47 (#21) : le vidage reste immédiat (bande et toucher bref d'aujourd'hui) ; l'appui long rend la sélection d'avant.
      const before = [...selection];
      if (!shift && !touch) selection = [];
      startDrag(pointerId, "band", x, y, { touch });
      const d = drag as Drag | null;
      if (!shift && d !== null && menu !== undefined && (ctx.pointerType?.() ?? pointerTypeOf(s)) !== "mouse") {
        d.hold = setTimeout(() => {
          d.hold = null;
          if (drag !== d || d.mode !== "band" || Math.hypot(d.x - d.x0, d.y - d.y0) * d.zoom >= HOLD_SLOP) return;
          d.mode = "none";
          selection = before;
          const page = ctx.page();
          const p = magnetPoint(ctx, page, d.x0, d.y0);
          const place = (): void => {
            center = { page, x: p[0], y: p[1] };
            ctx.stateChanged?.();
            ctx.requestFrame?.();
          };
          menu.open(d.sx, d.sy, [{ id: "rotation-center", label: CENTER_LABEL, run: place }], { size: CENTER_MENU_PX });
          ctx.stateChanged?.();
          ctx.requestFrame?.();
        }, HOLD_MS);
      }
    },
    extend(pointerId, samples) {
      const s = samples[samples.length - 1];
      const mirror = mirrorState();
      if (mirror !== null && mirror.pointerId === pointerId && s) {
        aimMirror(mirror, s);
        return;
      }
      if (!drag || drag.pointerId !== pointerId || !s) return;
      const [x, y] = world(s);
      drag.x = x;
      drag.y = y;
      if (waiting(drag) && moved(drag)) {
        drag.cleared = true;
        selection = [];
        ctx.stateChanged?.();
      }
      if (drag.hold && Math.hypot(x - drag.x0, y - drag.y0) * drag.zoom >= HOLD_SLOP) stopHold(drag);
      // OH47 (#14 à #16) : la bulle de l'angle suit le doigt ; rien en mode Axe.
      if (drag.mode === "rotate") {
        if (mirrorState() === null) showTurn(drag);
        return;
      }
      if (drag.mode === "center") {
        const [gx, gy] = drag.grab ?? [0, 0];
        const page = ctx.page();
        const [cx, cy] = magnetPoint(ctx, page, x + gx, y + gy);
        center = { page, x: cx, y: cy };
        ctx.requestFrame?.();
        return;
      }
      // F10 : au-delà de 8 px écran, le toucher devient un déplacement depuis le point d'appui.
      if (drag.mode === "tap-shade" && Math.hypot(x - drag.x0, y - drag.y0) * drag.zoom >= REVEAL_TAP_PX) {
        const id = drag.reveal?.id;
        if (id !== undefined && !selection.includes(id)) {
          selection = unitOf(id);
          dragViews.delete(drag); // OS15 (E2-7) : l'aperçu relit la vue de la nouvelle sélection
        }
        drag.mode = selectionState().dragCopy ? "copy" : "move";
      }
    },
    frame() {
      // rien à pousser : l'aperçu se calcule dans live()
    },
    close(pointerId: number, how: CloseReason) {
      const mirror = mirrorState();
      if (mirror !== null && mirror.pointerId === pointerId) {
        mirror.pointerId = null;
        // Loin de toute ligne, rien ne s'écrit et le mode reste ; "cancel" et "abort" n'écrivent rien.
        if (how === "end" && mirror.axis !== null) writeMirror();
        return;
      }
      const d = drag;
      if (!d || d.pointerId !== pointerId) return;
      stopHold(d);
      drag = null;
      // OH47 (#16) : la bulle de la poignée disparaît au lâcher, quelle que soit la raison.
      if (d.mode === "rotate") hud?.hide();
      // OT73 : geste repris par deux doigts, ou abandonné : la sélection d'avant l'appui revient (ce qui existe encore).
      if (how === "abort") selection = selBefore.filter((id) => ctx.doc.element(id) !== null);
      if (how !== "end") return;
      if (!moved(d)) {
        // Un relâché sans mouvement sur une poignée de la ligne sélectionnée compte comme un toucher sur la ligne.
        // OI68 (D7) : de même, sur une poignée de taille d'un cadre choisi seul : la portée de la poignée du haut couvre le
        // milieu de la bande du nom, le double toucher sur le nom doit l'ouvrir.
        const lone = selection.length === 1 ? selection[0]! : null;
        const id = d.mode === "move" || d.mode === "copy" ? d.target ?? null
          : d.mode === "line-end" || d.mode === "line-mid" ? selection[0] ?? null
          : d.mode === "resize" && lone !== null && isFrameView(ctx.doc.element(lone)) ? lone
          : null;
        const cur: Tap = { t: d.t, x: d.sx, y: d.sy };
        const view = id === null ? null : ctx.doc.element(id);
        const already = id !== null && selBefore.includes(id);
        if (id !== null && already && lastTap?.id === id && isDoubleTap(lastTap, cur) && editsPointsOnTap(view)) {
          lastTap = null;
          ctx.editPoints?.(id);
          return;
        }
        // OG33 (choix 9, décision du lot 2a) : double toucher ou double-clic sur une forme = son texte, jamais la conversion ;
        // OG90 : sur un texte, son édition, comme l'outil Texte.
        if (id !== null && already && lastTap?.id === id && isDoubleTap(lastTap, cur) && (isNode(view) || view?.kind === "text" || isFrameView(view))) {
          lastTap = null;
          ctx.editText?.(id);
          return;
        }
        lastTap = id === null ? null : { ...cur, id };
      }
      if (d.mode === "link") {
        if (!moved(d) && d.link) {
          const ch = ctx.run({ type: "AddLinked", id: selection[0]!, dir: d.link });
          const copy = ch ? linkedCopy(ctx.doc, ch.ids, selection[0]!) : null;
          if (copy !== null) selection = [copy];
        }
        return;
      }
      if (d.mode === "line-end" || d.mode === "line-mid") {
        const v = one();
        if (!isLine(v) || !moved(d) || !d.hit) return;
        const next = draggedLine(v, d);
        ctx.run({ type: "SetLinePoints", id: v.id, points: next.pts.flat(), start: next.start, end: next.end });
        return;
      }
      if (d.mode === "tap-shade") {
        const r = d.reveal;
        // DS3 : le toucher ouvre ou referme le cache (l'ombrage reste) ; une étape.
        if (r !== null) ctx.run({ type: "SetTableLook", id: r.id, from: { row: r.row, col: r.col }, to: { row: r.row, col: r.col }, look: { key: "open", value: !r.open } });
        return;
      }
      if (d.mode === "band") {
        const ids = keepWholeGroups(ctx.doc.idsInRect(ctx.page(), norm(d.x0, d.y0, d.x, d.y)), pageViews());
        selection = d.shift ? union(selection, ids) : ids;
        // OH47 (#22) : le mode centre suppose une sélection.
        if (selection.length === 0) exitCenter();
        return;
      }
      if (d.mode === "center") {
        // OH47 (#23) : la marque n'est jamais écrite (DA-4) ; l'état se republie.
        ctx.stateChanged?.();
        return;
      }
      if (d.mode === "rotate") {
        const angle = angleOf(d);
        if (Math.abs(angle) <= 1e-9) return;
        // OH47 (#24, #26, #27) : centre posé : une seule écriture, par le moteur (une étape) ; jamais de `Rotate` en plus.
        if (d.about === true && d.pivot !== undefined) ctx.rotateAbout?.([...selection], angle, d.pivot, ctx.keepOriginal?.() === true);
        else ctx.run({ type: "Rotate", ids: [...selection], angle });
        return;
      }
      if (d.mode === "none" || selection.length === 0) return;
      const m = matrixOf(d);
      if (isIdentity(m)) return;
      // OI68 (D5, D9) : un cadre qui en chevaucherait un autre : rien d'écrit, l'aperçu s'annule, l'avis seul.
      if ((d.mode === "move" || d.mode === "resize") && (frameDrop?.clash(selection, m) ?? null) !== null) {
        ctx.notice?.(FRAME_OVERLAP_MESSAGE);
        return;
      }
      if (d.mode === "copy") {
        const [dx, dy] = moveDelta(d);
        // OI68 (D8, D31) : la copie d'un cadre emporte ses membres ; le moteur la pose à droite si elle chevauche.
        ctx.duplicate?.([...carryOf(d).ids], dx, dy, true);
        return;
      }
      // OI68 (D8) : un cadre glissé emporte ses membres (une Transform) et ne loge jamais dans une case.
      const carry = d.mode === "move" ? carryOf(d) : { ids: selection, framed: false };
      // Fusion OG23 × OG26 : seul le déplacement loge dans une case ; la copie `dragCopy` (OG23) duplique sans lien.
      const placed = d.mode === "move" && !carry.framed ? (cellDrop?.drop(selection, m, d.x, d.y, ctx.alt?.() === true) ?? null) : null;
      // DS5 : étiquette refusée : aucune commande, l'objet reste à sa place (aperçu annulé), aucune étape.
      if (placed === REFUSED) return;
      if (placed !== null && cellDrop !== undefined) cellDrop.run(placed);
      else ctx.run({ type: "Transform", ids: [...carry.ids], matrix: m });
    },
    live(): LivePart {
      const part = liveBase();
      const c = shownCenter();
      if (c === null) return part;
      // OH47 (#23) : marque du centre au calque d'édition, sur la page montrée ; active en mode centre ou glissée.
      return { ...part, overlay: { ...(part.overlay ?? EMPTY_OVERLAY), center: { x: c.x, y: c.y, active: cursor !== null || drag?.mode === "center" } } };
    },
    held() {
      const d = drag;
      if (d === null) return null;
      const object = d.mode === "move" || d.mode === "tap-shade" || (d.mode === "copy" && !moved(d));
      return {
        kind: d.mode === "band" ? "band" : object ? "object" : "other",
        moved: d.mode !== "tap-shade" && moved(d),
        ids: d.mode === "tap-shade" && d.reveal !== null ? [d.reveal.id] : selection,
        from: [d.x0, d.y0],
        by: [d.x - d.x0, d.y - d.y0],
      };
    },
    active: () => drag !== null || (mirrorState()?.pointerId ?? null) !== null,
    selection: () => selection,
    setSelection(ids) {
      if (mirrorState() !== null && (ids.length !== selection.length || ids.some((id, k) => id !== selection[k]))) exitMirror();
      selection = [...ids];
      if (selection.length === 0) exitCenter();
    },
    mirrorMode(on) {
      if (!on) {
        if (mirrorState() === null) return false;
        exitMirror();
        return true;
      }
      return mirrorState() !== null || openMirror();
    },
    mirroring: () => mirrorState() !== null,
    center: shownCenter,
    setCenter(c) {
      center = c;
      ctx.requestFrame?.();
    },
    centerMode(on) {
      if (!on) {
        if (cursor === null) return false;
        exitCenter();
        return true;
      }
      if (cursor !== null) return true;
      if (selection.length === 0) return false;
      // OH47 (#22) : la marque repart de sa dernière place, sinon du centre de la sélection.
      const shown = shownCenter();
      const box = shown === null ? ctx.doc.bounds(selection) : null;
      const from: readonly [number, number] | null = shown !== null ? [shown.x, shown.y] : box !== null ? [(box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2] : null;
      if (from === null) return false;
      exitMirror();
      const nc = createNodeCursor(ctx, () => ctx.requestFrame?.());
      cursor = nc;
      nc.show([from[0], from[1]]);
      centerAtCursor(nc);
      return true;
    },
    centering: () => cursor !== null,
    showAngle() {
      // OH47 (#16) : rotation au clavier : angle de l'élément (le premier de portée « matrice », à défaut le premier)
      // au-dessus du cadre ; cachée BUBBLE_KEY_MS après le dernier appel. Rien en mode Axe ni sans sélection.
      if (mirrorState() !== null || hud === undefined || selection.length === 0) return;
      const b = ctx.doc.bounds(selection);
      if (b === null) return;
      const views = selection.map((id) => ctx.doc.element(id)).filter((e): e is ElementView => e !== null);
      const v = views.find((e) => reachOfKind(e.kind) === "matrix") ?? views[0];
      if (v === undefined) return;
      const at = worldToScreen(ctx.camera(), (b.x0 + b.x1) / 2, b.y0);
      hud.show({ at: null, canFinish: false, canRemove: false, label: null, bubble: { text: turnText(matrixAngle(v.transform)), at, gap: BUBBLE_GAP_PX } });
      stopBubbleTimer();
      bubbleTimer = setTimeout(() => {
        bubbleTimer = null;
        // Le mode Axe, ouvert entre-temps, a remplacé la bulle par son message : il le garde.
        if (mirrorState() === null) hud.hide();
      }, BUBBLE_KEY_MS);
    },
    centerKey(e) {
      const nc = cursor;
      if (nc === null) return false;
      const nudge = nudgeKey(e);
      if (nudge !== null) {
        // Même table que le Point (point.ts:121-123) : une case de la grille aimantée, FREE_STEP sans.
        const dir: Dir = nudge.dx < 0 ? "left" : nudge.dx > 0 ? "right" : nudge.dy < 0 ? "up" : "down";
        nc.move(dir, Math.abs(nudge.dx) + Math.abs(nudge.dy));
        centerAtCursor(nc);
        ctx.requestFrame?.();
        return true;
      }
      if (enterAction(e)) {
        // Entrée tenue ne relance rien par répétition (relecture OH71).
        if (e.repeat === true) return true;
        exitCenter();
        ctx.stateChanged?.();
        return true;
      }
      if (editAction(e) === "escape") {
        center = null;
        exitCenter();
        ctx.stateChanged?.();
        return true;
      }
      return false;
    },
    mirrorKey: axisKey,
    placeInCell(out) {
      const cmd = cellDrop?.place(selection, out) ?? null;
      return cmd !== null && cellDrop !== undefined && cellDrop.run(cmd) !== null;
    },
    prune() {
      if (selection.length === 0) return exitCenter(); // OR90 : rien à trier, la page n'est pas relue
      const present = new Set(ctx.doc.elementIds(ctx.page()));
      const kept = selection.filter((id) => present.has(id));
      if (kept.length !== selection.length) exitMirror();
      selection = kept;
      if (selection.length === 0) exitCenter();
    },
    leave(reason) {
      // OH47 (#16) : l'outil quitté emporte sa bulle (le HUD peut servir à un autre outil).
      if (stopBubbleTimer() || drag?.mode === "rotate") hud?.hide();
      exitMirror();
      // OH47 (#20, S4) : le centre suit l'outil quitté, pas la page quittée.
      exitCenter();
      if (reason === "page") center = null;
      if (drag) stopHold(drag);
      selection = [];
      drag = null;
    },
  };
}
