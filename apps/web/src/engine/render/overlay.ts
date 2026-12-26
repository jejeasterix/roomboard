/** Calque d'édition (lot 4, CL4-1) : aperçus des outils d'édition, peints sur la scène après les éléments. */
import type { Bounds, GradientRaw, LinkDir, Look, Matrix, ShapeKind, StrokeStyle } from "../../core/api";
import { worldToScreen, type Camera } from "../camera";
import { HANDLE_GRAB_PX, MOVE_REACH_MOUSE_PX, MOVE_REACH_TOUCH_PX, ROTATE_REACH_MOUSE_PX, ROTATE_REACH_TOUCH_PX, handlesOf, moveHandlePoint, rotateHandlePoint } from "../tools/handles";
import { LINK_REACH_PX, POINT_REACH_PX, POINT_REACH_TOUCH_PX } from "../tools/line-points";
import { LINK_MOUSE_PX, LINK_TOUCH_PX, copyBadgeBox, linkBadgeBox } from "./link-badge";

/** Élément masqué de la scène et redessiné avec une matrice provisoire posée avant la sienne (D38). */
export interface GhostView {
  readonly id: string;
  readonly matrix: Matrix;
  /** OG33 : forme repeinte sans son texte (séance de texte de forme ouverte). */
  readonly noLabel?: true;
}

/** Forme en cours, par ses deux coins monde (normalisée au rendu comme par le cœur). */
export interface ShapePreview {
  readonly shape: ShapeKind;
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
  readonly style: StrokeStyle;
  readonly fill: string | null;
  /** OG11 : aspect de la forme en cours (absent = neutre) et graine du geste (même tracé roughjs une fois posée). */
  readonly look?: Look;
  readonly seed?: number;
  /** OG12 : points intérieurs en monde (absent : segment du socle). */
  readonly points?: readonly number[];
  /** OG12 lot 2a : ligne fermée (fermeture implicite), tracée fermée pendant le glisser. */
  readonly polygon?: true;
  /** OH68 : dégradé de la forme (tableau brut), gardé pendant le glisser d'un sommet. */
  readonly gradient?: GradientRaw;
}

/** personnalisation-3 (D13, D18) : poignée de l'outil Tableau, point monde ; 44 px de cible, disque de 16 px dessiné. */
export interface OverlayGrip { readonly x: number; readonly y: number; readonly kind: "col" | "row" | "row-move" | "col-move" }
/** OG12 : poignée de point (« point ») ou de milieu de segment (« mid »), en monde. */
export interface PointHandle { readonly x: number; readonly y: number; readonly kind: "point" | "mid"; readonly selected: boolean }
/** OG12 : cible d'accroche éclairée et ses quatre ancres monde. */
export interface BindHint { readonly id: string; readonly anchors: readonly (readonly [number, number])[] }
/** OG12 : poignée « + » de copie liée. */
export interface LinkHandle { readonly dir: LinkDir; readonly x: number; readonly y: number }

/** OG71 (D22, D23) : habillage du Tracé sur grille, en monde ; rayon de l'anneau en px d'écran. `witness` : point du
 *  doigt, la pastille témoin est peinte 72 px d'écran au-dessus ; `halo` : premier sommet quand la forme peut se fermer. */
export interface TraceOverlay {
  readonly ring: { readonly x: number; readonly y: number; readonly r: number };
  readonly witness: { readonly x: number; readonly y: number } | null;
  readonly halo: { readonly x: number; readonly y: number } | null;
  readonly elastic: readonly [number, number, number, number] | null;
}

export interface EditOverlay {
  readonly ghosts: readonly GhostView[];
  readonly shapes: readonly ShapePreview[];
  /** Cadre de la sélection (monde), ou null. */
  readonly frame: Bounds | null;
  /** Poignées dessinées sur le cadre. */
  readonly handles: boolean;
  /** Rectangle de sélection en cours (monde), ou null. */
  readonly band: Bounds | null;
  /** OG23 (T11) : poignée « Déplacer » au-dessus du cadre (sélection contenant un objet `dragCopy`). */
  readonly move?: boolean;
  /** OG33 (lot 2b, choix 4) : poignée de rotation sous le coin bas droit du cadre (sélection tournable). */
  readonly rotate?: boolean;
  /** OG33 (lot 2b, choix 7) : objet tourné hors des quarts de tour : cadre sans ses huit poignées de taille. */
  readonly noResize?: boolean;
  /** personnalisation-3 : cadre de la case visée (monde), ou null. */
  readonly target?: Bounds | null;
  /** OI68 (D5, D9) : boîte (monde) d'un cadre glissé ou redimensionné qui en chevaucherait un autre, ou null. */
  readonly clash?: Bounds | null;
  /** OI68 (D14) : ids choisis (outil Sélection) ; un cadre parmi eux prend son bord violet de 2 px. */
  readonly picked?: readonly string[];
  /** OI68 (D36) : présentation en cours : ni bord ni nom de cadre (posé par la tâche T10). */
  readonly framesHidden?: boolean;
  /** OI68 (T10, D25) : cadre montré par la présentation (monde) ; la page est voilée hors de lui. */
  readonly frameMask?: Bounds | null;
  /** personnalisation-3 (D13) : poignées de taille de la case active. */
  readonly grips?: readonly OverlayGrip[];
  readonly points?: readonly PointHandle[];
  readonly bind?: BindHint | null;
  readonly links?: readonly LinkHandle[];
  /** OG71 : anneau, pastille témoin, halo et segment élastique du Tracé sur grille. */
  readonly trace?: TraceOverlay;
  /** OG73 (D34) : poignée d'origine du Repère (monde) avec l'outil Point ; `active` : glissée. */
  readonly origin?: { readonly x: number; readonly y: number; readonly active: boolean };
  /** OH47 (#23) : marque du centre de rotation (monde), outil Sélection ; `active` : mode centre ou glissée ; jamais à l'export. */
  readonly center?: { readonly x: number; readonly y: number; readonly active: boolean };
  /** OG73 (L2) : ids dont le badge « copie » se peint, même sans `dragCopy` (appui long armé) ; jamais à l'export. */
  readonly copyBadges?: readonly string[];
  /** OG73 (D9, D14) : cases visées pendant le geste (anneaux monde ; `color` null = « Aucune ») et anneau du curseur de case. */
  readonly cells?: { readonly color: string | null; readonly rings: readonly (readonly number[])[]; readonly cursor: readonly number[] | null };
  /** OG73 (D23) : ligne de l'axe de la symétrique en mode Axe, segment monde (x0, y0, x1, y1). */
  readonly axis?: readonly [number, number, number, number];
  /** OT70 : repères d'alignement du geste, segments monde (x0, y0, x1, y1), un par axe au plus ; jamais à l'export. */
  readonly guides?: readonly (readonly [number, number, number, number])[];
}

export const EMPTY_OVERLAY: EditOverlay = { ghosts: [], shapes: [], frame: null, handles: false, band: null };

export function mergeOverlays(parts: readonly (EditOverlay | undefined)[]): EditOverlay {
  const present = parts.filter((p): p is EditOverlay => p !== undefined);
  if (present.length === 0) return EMPTY_OVERLAY;
  if (present.length === 1) return present[0] ?? EMPTY_OVERLAY;
  const pts = present.flatMap((p) => p.points ?? []);
  const bind = present.find((p) => p.bind)?.bind ?? null;
  const links = present.flatMap((p) => p.links ?? []);
  const trace = present.find((p) => p.trace)?.trace;
  const cells = present.find((p) => p.cells)?.cells;
  const axis = present.find((p) => p.axis)?.axis;
  const origin = present.find((p) => p.origin)?.origin;
  const center = present.find((p) => p.center)?.center;
  const guides = present.flatMap((p) => p.guides ?? []);
  const copyBadges = [...new Set(present.flatMap((p) => p.copyBadges ?? []))];
  const picked = [...new Set(present.flatMap((p) => p.picked ?? []))];
  const mask = present.find((p) => (p.frameMask ?? null) !== null)?.frameMask ?? null;
  const clash = present.find((p) => (p.clash ?? null) !== null)?.clash ?? null;
  return {
    ghosts: present.flatMap((p) => p.ghosts),
    shapes: present.flatMap((p) => p.shapes),
    frame: present.find((p) => p.frame !== null)?.frame ?? null,
    handles: present.some((p) => p.handles),
    band: present.find((p) => p.band !== null)?.band ?? null,
    move: present.some((p) => p.move === true),
    target: present.find((p) => (p.target ?? null) !== null)?.target ?? null,
    grips: present.flatMap((p) => p.grips ?? []),
    ...(pts.length > 0 ? { points: pts } : {}),
    ...(bind ? { bind } : {}),
    ...(links.length > 0 ? { links } : {}),
    ...(trace ? { trace } : {}),
    ...(cells ? { cells } : {}),
    ...(axis ? { axis } : {}),
    ...(guides.length > 0 ? { guides } : {}),
    ...(origin ? { origin } : {}),
    ...(center ? { center } : {}),
    ...(clash !== null ? { clash } : {}),
    ...(picked.length > 0 ? { picked } : {}),
    ...(present.some((p) => p.framesHidden === true) ? { framesHidden: true } : {}),
    ...(mask !== null ? { frameMask: mask } : {}),
    ...(copyBadges.length > 0 ? { copyBadges } : {}),
    ...(present.some((p) => p.rotate === true) ? { rotate: true } : {}),
    ...(present.some((p) => p.noResize === true) ? { noResize: true } : {}),
  };
}

/** Clé de comparaison : le moteur redessine la scène quand elle change (petit objet, une fois par image). */
export const overlayKey = (o: EditOverlay): string => JSON.stringify(o);

export const isEmptyOverlay = (o: EditOverlay): boolean =>
  o.ghosts.length === 0 && o.shapes.length === 0 && o.frame === null && o.band === null && (o.target ?? null) === null && (o.clash ?? null) === null && (o.frameMask ?? null) === null && (o.picked?.length ?? 0) === 0 && o.framesHidden !== true && (o.grips ?? []).length === 0 &&
  (o.points?.length ?? 0) === 0 && !o.bind && (o.links?.length ?? 0) === 0 && !o.trace && !o.origin && !o.center && !o.cells && !o.axis && (o.guides?.length ?? 0) === 0 && (o.copyBadges?.length ?? 0) === 0;

/** OG41 (DA2) : rectangle écran, px CSS de la scène. Même forme que `Rect` (ui/island-place.ts). */
export interface ScreenRect { readonly x: number; readonly y: number; readonly w: number; readonly h: number }
/** Badges d'un élément sélectionné (lien T18, « copie » OG23), lus sur son aspect par le moteur. */
export interface ElementBadges { readonly bounds: Bounds; readonly link: boolean; readonly copy: boolean }

/** OG41 (DA2) : ce qui entoure la sélection, cibles comprises, en px de la scène : huit poignées de taille (prise
 *  `HANDLE_GRAB_PX`), « Déplacer » (22 px au doigt, 12 à la souris), « + » (`LINK_REACH_PX`), points d'une ligne ou d'une
 *  flèche seule (calque sans cadre, `select.ts:375-380` : `POINT_REACH_TOUCH_PX` au doigt, `POINT_REACH_PX` à la
 *  souris), badges de lien et de copie (44 px au doigt, 24 à la souris). Une seule source pour la barre d'objet : une
 *  poignée ajoutée au calque (rotation d'OG33) n'est évitée que si elle entre ici. Calque vide : rien. */
export function overlayKeepOut(o: EditOverlay, camera: Camera, touch: boolean, badges: readonly ElementBadges[] = []): readonly ScreenRect[] {
  const out: ScreenRect[] = [];
  const square = (x: number, y: number, half: number): void => void out.push({ x: x - half, y: y - half, w: 2 * half, h: 2 * half });
  const world = (x: number, y: number, half: number): void => {
    const [sx, sy] = worldToScreen(camera, x, y);
    square(sx, sy, half);
  };
  for (const p of o.points ?? []) world(p.x, p.y, touch ? POINT_REACH_TOUCH_PX : POINT_REACH_PX);
  if (o.frame !== null && o.handles) {
    for (const h of handlesOf(o.frame)) world(h.x, h.y, HANDLE_GRAB_PX);
    if (o.move === true) {
      // Le rond dessiné (24 px, `paintMoveHandle`, link-badge.ts:142) tient dans la prise, 12 px de demi-côté au moins.
      const [mx, my] = moveHandlePoint(o.frame, camera.zoom);
      world(mx, my, touch ? MOVE_REACH_TOUCH_PX : MOVE_REACH_MOUSE_PX);
    }
    if (o.rotate === true) {
      // OG33 : poignée de rotation, en diagonale du coin bas droit (`paintRotateHandle`, canvas2d.ts).
      const [rx, ry] = rotateHandlePoint(o.frame, camera.zoom);
      world(rx, ry, touch ? ROTATE_REACH_TOUCH_PX : ROTATE_REACH_MOUSE_PX);
    }
  }
  for (const k of o.links ?? []) world(k.x, k.y, LINK_REACH_PX);
  const reach = (touch ? LINK_TOUCH_PX : LINK_MOUSE_PX) / 2;
  for (const b of badges) {
    const boxes = [...(b.link ? [linkBadgeBox(b.bounds, camera)] : []), ...(b.copy ? [copyBadgeBox(b.bounds, camera)] : [])];
    for (const x of boxes) square(x.x + x.size / 2, x.y + x.size / 2, Math.max(x.size / 2, reach));
  }
  return out;
}
