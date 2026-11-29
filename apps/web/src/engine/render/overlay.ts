/** Calque d'édition (lot 4, CL4-1) : aperçus des outils d'édition, peints sur la scène après les éléments. */
import type { Bounds, LinkDir, Look, Matrix, ShapeKind, StrokeStyle } from "../../core/api";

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
  /** personnalisation-3 (D13) : poignées de taille de la case active. */
  readonly grips?: readonly OverlayGrip[];
  readonly points?: readonly PointHandle[];
  readonly bind?: BindHint | null;
  readonly links?: readonly LinkHandle[];
  /** OG71 : anneau, pastille témoin, halo et segment élastique du Tracé sur grille. */
  readonly trace?: TraceOverlay;
  /** OG73 (L2) : ids dont le badge « copie » se peint, même sans `dragCopy` (appui long armé) ; jamais à l'export. */
  readonly copyBadges?: readonly string[];
  /** OG73 (D9, D14) : cases visées pendant le geste (anneaux monde ; `color` null = « Aucune ») et anneau du curseur de case. */
  readonly cells?: { readonly color: string | null; readonly rings: readonly (readonly number[])[]; readonly cursor: readonly number[] | null };
  /** OG73 (D23) : ligne de l'axe de la symétrique en mode Axe, segment monde (x0, y0, x1, y1). */
  readonly axis?: readonly [number, number, number, number];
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
  const copyBadges = [...new Set(present.flatMap((p) => p.copyBadges ?? []))];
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
    ...(copyBadges.length > 0 ? { copyBadges } : {}),
    ...(present.some((p) => p.rotate === true) ? { rotate: true } : {}),
    ...(present.some((p) => p.noResize === true) ? { noResize: true } : {}),
  };
}

/** Clé de comparaison : le moteur redessine la scène quand elle change (petit objet, une fois par image). */
export const overlayKey = (o: EditOverlay): string => JSON.stringify(o);

export const isEmptyOverlay = (o: EditOverlay): boolean =>
  o.ghosts.length === 0 && o.shapes.length === 0 && o.frame === null && o.band === null && (o.target ?? null) === null && (o.grips ?? []).length === 0 &&
  (o.points?.length ?? 0) === 0 && !o.bind && (o.links?.length ?? 0) === 0 && !o.trace && !o.cells && !o.axis && (o.copyBadges?.length ?? 0) === 0;
