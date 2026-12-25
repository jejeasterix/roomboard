/**
 * Brouillon de l'éditeur de grille (C9 éditeur, E4 à E6) : fonctions pures `GridDraft → GridDraft`, sans DOM ni moteur,
 * comme `profile-edit.ts` pour l'éditeur de profil. Le panneau (`ui/GridPanel.tsx`) ne fait qu'appeler ces fonctions ;
 * `toGrid` rend la grille que l'aperçu montre et que « Appliquer » écrit en un seul `SetGrid`. Seul le premier niveau est
 * réglé (type, pas, couleur, épaisseur) avec le magnétisme de tête ; le reste (niveaux suivants, `visible`, `above`,
 * origine, trait, `snap` et `visible` du niveau) est recopié tel quel. Une fonction qui ne change rien rend son entrée.
 */
import {
  AXES_KIND,
  DEFAULT_GRID_LINE_WIDTH,
  GRID_KINDS,
  MAX_GRID_LINE_WIDTH,
  MIN_GRID_LINE_WIDTH,
  PAGE_HEIGHT,
  PAGE_WIDTH,
  PDF_PAGE_KIND,
  type GridKind,
  type GridLevel,
  type GridView,
  type PageView,
} from "./core/api";
import { pageFrame } from "./engine/page";
import { axesLevel, axesOf, nearestNode } from "./engine/repere";

export type GridChoice = GridKind | "none" | "other";

export interface GridDraft {
  /** Grille du document à l'ouverture ; null : page sans grille. */
  readonly base: GridView | null;
  readonly kind: GridChoice;
  /** Pas en unités de page, écrit dans spacingX et spacingY (E5). */
  readonly spacing: number;
  readonly color: string;
  /** Épaisseur en pixels CSS d'écran (E1). */
  readonly lineWidth: number;
  /** Magnétisme de tête (`grid.snap`). */
  readonly snap: boolean;
  /** OT70 : aimant d'avant le Géoplan, qui l'a allumé ; rendu si un autre type ou modèle est choisi. */
  readonly snapBefore?: boolean;
  /** Le type a été choisi : « Aucune » choisi retire la grille ; « Aucune » d'office (sans niveau lisible) la garde (E2, G5). */
  readonly kindSet: boolean;
  /** OG72 (G7, D8) : pas vertical, en unités de page ; absent : `spacing` (verrou carré). */
  readonly spacingY?: number;
  /** OG72 (G7) : verrou « carré » : un pas écrit dans X et Y ; ouvert d'office si le document a X ≠ Y. Absent : vrai. */
  readonly square?: boolean;
  /** OG72 (G8) : sous-division (1 : aucune) ; le niveau fin, plus pâle, est le second niveau et c'est lui qui aimante. */
  readonly sub?: Subdivision;
  /** OG72 (G9) : grille montrée (`visible`) et peinte au-dessus des objets (`above`) ; absents : ceux du document. */
  readonly visible?: boolean;
  readonly above?: boolean;
  /** OG73 (D31) : origine du Repère (niveau « axes », ajouté en dernier) ; null ou absent : aucun repère. */
  readonly axes?: readonly [number, number] | null;
}

/** OG72 (G8) : choix de la sous-division ; 1 = aucune. */
export type Subdivision = 1 | 2 | 5 | 10;
export const SUBDIVISIONS: readonly Subdivision[] = Object.freeze([1, 2, 5, 10]);
/** Types sans sous-division : Seyès porte déjà ses lignes fines, une portée n'a pas de nœuds à diviser. */
export const subdivides = (k: GridChoice): boolean => k !== "seyes" && k !== "music" && k !== "none" && k !== "other";
/** Opacité du niveau fin, ajoutée à une couleur `#rrggbb` (le rendu lit `#rrggbbaa`, `webgl2.ts`, `canvas2d.ts`). */
export const FINE_ALPHA = "59";
/** Couleur `#rrggbb`. */
const isHex6 = (c: string): boolean => /^#[0-9a-f]{6}$/i.test(c);
/** Égalité à 1e-6 près, relative (absolue sous 1). */
const near = (a: number, b: number): boolean => Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b));
/** Couleur du niveau fin : celle du pas, plus pâle (alpha 35 %) ; une couleur nommée reste telle quelle. */
export const fineColor = (c: string): string => (isHex6(c) ? `${c.toLowerCase()}${FINE_ALPHA}` : c);

/** Pas posé par le choix d'un type (E5) : Seyès 8 mm à 3,78 unités par mm, portée 20. */
export const GRID_DEFAULT_SPACING: Readonly<Record<GridKind, number>> = Object.freeze({
  squares: 40,
  lines: 40,
  dots: 40,
  isometric: 40,
  music: 20,
  seyes: 30.24,
});
export const GRID_KIND_LABELS: Readonly<Record<GridKind | "none", string>> = Object.freeze({
  none: "Aucune",
  squares: "Carreaux",
  lines: "Lignes",
  dots: "Points",
  isometric: "Isométrique",
  music: "Portée",
  seyes: "Seyès",
});
/** Ordre du choix « Type » : Aucune, puis les six types du cœur. */
export const GRID_CHOICES: readonly (GridKind | "none")[] = Object.freeze(["none", ...GRID_KINDS]);
export const OTHER_KIND_LABEL = "Autre (non pris en charge)";
/** Couleur d'une grille neuve (E6) : gris ardoise des séparateurs (`rb.css`). */
export const NEW_GRID_COLOR = "#94a3b8";
/** OG73 (D28) : axes du Repère à l'encre de la charte (`--rf-navy-500`, `rb.css`). */
export const AXES_COLOR = "#182946";
export const GRID_LINE_WIDTHS: readonly number[] = Object.freeze([1, 2, 3, 4]);
export const MIN_GRID_SPACING = 4;
export const MAX_GRID_SPACING = 400;

const isKind = (k: string): k is GridKind => (GRID_KINDS as readonly string[]).includes(k);

export function draftOf(g: GridView | null): GridDraft {
  const head = g?.levels[0];
  const snap = g?.snap ?? false;
  if (g === null || head === undefined) {
    return { base: g, kind: "none", spacing: GRID_DEFAULT_SPACING.squares, color: NEW_GRID_COLOR, lineWidth: DEFAULT_GRID_LINE_WIDTH, snap, kindSet: false };
  }
  const sub = subdivisionOf(g);
  const axes = axesOf(g);
  return {
    base: g,
    kind: isKind(head.kind) ? head.kind : "other",
    spacing: head.spacingX,
    spacingY: head.spacingY,
    square: head.spacingX === head.spacingY,
    color: head.color,
    lineWidth: head.lineWidth,
    snap,
    kindSet: false,
    sub,
    visible: g.visible,
    above: g.above,
    axes: axes === null ? null : [axes.originX, axes.originY],
  };
}

/** OG72 (G8) : sous-division reconnue dans la grille du document : second niveau du même type, pas divisé par 2, 5
 *  ou 10 sur les deux axes, même origine, couleur `fineColor` du premier ; sinon 1 (les niveaux restent tels quels). */
export function subdivisionOf(g: GridView | null): Subdivision {
  const [head, fine] = g?.levels ?? [];
  if (head === undefined || fine === undefined || fine.kind !== head.kind || !subdivides(head.kind as GridChoice)) return 1;
  // Seule la forme écrite par `toGrid` : pas aimanté, fin aimanté, couleur `#rrggbb` du pas plus pâle.
  if (head.snap || !fine.snap || !isHex6(head.color)) return 1;
  if (fine.originX !== head.originX || fine.originY !== head.originY || fine.color !== fineColor(head.color)) return 1;
  for (const n of SUBDIVISIONS) {
    if (n > 1 && near(fine.spacingX * n, head.spacingX) && near(fine.spacingY * n, head.spacingY)) return n;
  }
  return 1;
}

/** Le Géoplan quitté rend l'aimant d'avant lui. */
function leaveGeoplan(d: GridDraft): GridDraft {
  const { snapBefore, ...rest } = d;
  return snapBefore === undefined ? d : { ...rest, snap: snapBefore };
}

/** Choisir un type pose son pas par défaut (E5) ; couleur, épaisseur et aimant gardés (OT70 : montrer une grille et aimanter
 *  sont deux choix ; renverse G5 d'OG69). */
export function withKind(d0: GridDraft, k: GridKind | "none"): GridDraft {
  if (k === d0.kind) return d0;
  const d = leaveGeoplan(d0);
  // OH71 : le Repère (une graduation par case) ne vaut que sur carreaux et pointé ; un autre type le retire.
  const axes = k === "squares" || k === "dots" ? d.axes : null;
  if (k === "none") return { ...d, kind: "none", kindSet: true, axes };
  const sub = subdivides(k) ? (d.sub ?? 1) : 1;
  return { ...d, kind: k, spacing: GRID_DEFAULT_SPACING[k], spacingY: GRID_DEFAULT_SPACING[k], kindSet: true, sub, axes };
}

/** Pas borné à [4, 400] ; non fini : inchangé (HE9). */
export function withSpacing(d: GridDraft, v: number): GridDraft {
  if (!Number.isFinite(v)) return d;
  const spacing = clampSpacing(v);
  const square = d.square !== false;
  if (spacing === d.spacing && (!square || stepY(d) === spacing)) return d;
  return square ? { ...d, spacing, spacingY: spacing } : { ...d, spacing };
}

const clampSpacing = (v: number): number => Math.min(MAX_GRID_SPACING, Math.max(MIN_GRID_SPACING, v));
/** Pas vertical du brouillon. */
export const stepY = (d: GridDraft): number => d.spacingY ?? d.spacing;

/** OG72 (G7) : pas vertical, verrou ouvert seulement ; borné comme `withSpacing`. */
export function withSpacingY(d: GridDraft, v: number): GridDraft {
  if (!Number.isFinite(v) || d.square !== false) return d;
  const spacingY = clampSpacing(v);
  return spacingY === stepY(d) ? d : { ...d, spacingY };
}

/** OG72 (G7) : verrou « carré » ; fermé, Y reprend le pas X. */
export function withSquare(d: GridDraft, on: boolean): GridDraft {
  if (on === (d.square !== false)) return d;
  return on ? { ...d, square: true, spacingY: d.spacing } : { ...d, square: false };
}

/** OG72 (G8) : sous-division ; sans effet sur Seyès, portée, « Aucune » et « Autre ». */
export function withSubdivision(d: GridDraft, n: Subdivision): GridDraft {
  if (!subdivides(d.kind) || n === (d.sub ?? 1)) return d;
  return { ...d, sub: n };
}

/** OG72 (G9) : grille montrée ; cachée, elle aimante encore (HG3). */
export function withVisible(d: GridDraft, on: boolean): GridDraft {
  return on === (d.visible ?? true) ? d : { ...d, visible: on };
}

/** OG72 (G9) : grille peinte au-dessus des objets. */
export function withAbove(d: GridDraft, on: boolean): GridDraft {
  return on === (d.above ?? false) ? d : { ...d, above: on };
}

/** Texte du champ « Pas » → nombre ; vide : NaN (valeur précédente gardée, HE9). */
export const spacingOf = (raw: string): number => (raw.trim() === "" ? Number.NaN : Number(raw));

/** OG69 (G3) : texte que le champ « Pas » prend dès la saisie, ou null s'il reste tel quel. Hors bornes : la borne ; sauf
 *  un seul chiffre 1 à 3, début possible d'un pas de 10 à 39, ramené seulement au relâcher du champ (`change`). */
export function spacingFieldText(raw: string): string | null {
  return fieldText(raw, MIN_GRID_SPACING, MAX_GRID_SPACING);
}

/** OG72 (G7) : même règle pour un champ borné à [lo, hi] (pas en mm ou en cases) : sous la borne, un entier qu'un
 *  chiffre de plus pourrait rendre valide attend le relâcher du champ. Bornes écrites au centième, vers l'intérieur. */
export function fieldText(raw: string, lo: number, hi: number): string | null {
  const v = spacingOf(raw);
  if (!Number.isFinite(v)) return null;
  const t = raw.trim();
  // « 0 » et « 0. » attendent quand la borne basse est sous 1 (début de « 0.5 » mm) ; un entier qu'un chiffre de plus
  // rendrait valide attend aussi.
  const waits = (lo < 1 && /^0\.?$/.test(t)) || (/^\d+$/.test(t) && v > 0 && v * 10 <= hi);
  if (v < lo) return waits ? null : shown(Math.ceil(lo * 100 - 1e-9) / 100);
  if (v > hi) return shown(Math.floor(hi * 100 + 1e-9) / 100);
  return null;
}

/** Nombre montré dans un champ : deux décimales au plus, point décimal (`input type="number"`). */
export const shown = (v: number): string => String(Math.round(v * 100) / 100);

export function withColor(d: GridDraft, c: string): GridDraft {
  return c === "" || c === d.color ? d : { ...d, color: c };
}

/** Épaisseur dans [1, 8] (E1), sinon inchangé. */
export function withLineWidth(d: GridDraft, w: number): GridDraft {
  if (!Number.isFinite(w) || w < MIN_GRID_LINE_WIDTH || w > MAX_GRID_LINE_WIDTH || w === d.lineWidth) return d;
  return { ...d, lineWidth: w };
}

export function withSnap(d: GridDraft, on: boolean): GridDraft {
  if (on === d.snap && d.snapBefore === undefined) return d;
  const { snapBefore: _, ...rest } = d;
  return { ...rest, snap: on };
}

/** Choix « Épaisseur » : 1 à 4 px, plus la valeur du document si elle est ailleurs dans [1, 8]. */
export const lineWidthOptions = (current: number): readonly number[] =>
  GRID_LINE_WIDTHS.includes(current) ? GRID_LINE_WIDTHS : [...GRID_LINE_WIDTHS, current].sort((a, b) => a - b);

/** Valeur d'un `input type="color"` : `#rrggbb` en minuscules ; toute autre couleur du document montre du noir. */
export const colorInputValue = (c: string): string => (isHex6(c) ? c.toLowerCase() : "#000000");

/** Niveau d'une grille neuve (E6) : origine 0, trait plein, aimanté et visible. */
const NEW_LEVEL = { originX: 0, originY: 0, line: "solid", snap: true, visible: true } as const;
const NEW_GRID: GridView = { visible: true, snap: false, above: false, levels: [] };

/** Grille du brouillon : null pour « Aucune », ou la grille cachée si l'aimant est allumé (OT70 : il le reste) ; « Autre » garde la grille (seul le magnétisme de tête change). */
export function toGrid(d: GridDraft): GridView | null {
  if (d.kind === "none") return d.kindSet ? magnetGrid({ ...(d.base ?? HIDDEN_MAGNET_GRID), snap: d.snap }) : d.base;
  const base = d.base ?? NEW_GRID;
  const look = { visible: d.visible ?? base.visible, above: d.above ?? base.above };
  if (d.kind === "other") return { ...base, ...look, snap: d.snap };
  const head = base.levels[0];
  const sub = subdivides(d.kind) ? (d.sub ?? 1) : 1;
  // Le second niveau du document est-il une sous-division reconnue (remplacée, pas recopiée) ?
  const fineIn = subdivisionOf(d.base) !== 1;
  // OG72 (D8) : le pas Y du brouillon est écrit tel quel ; X ≠ Y n'est plus écrasé quand on touche au pas X.
  const level: GridLevel = {
    ...NEW_LEVEL,
    ...head,
    kind: d.kind,
    spacingX: d.spacing,
    spacingY: stepY(d),
    color: d.color,
    lineWidth: d.lineWidth,
  };
  // OG73 (D31) : le niveau « axes » est retiré du reste, puis remis en dernier si le brouillon a une origine ; il garde
  // son aspect et suit le pas de tête (une graduation par case).
  const rest = base.levels.slice(fineIn ? 2 : 1).filter((l) => l.kind !== AXES_KIND);
  if (d.axes) {
    const kept = axesOf(d.base) ?? axesLevel(d.axes, d.spacing, AXES_COLOR);
    rest.push({ ...kept, originX: d.axes[0], originY: d.axes[1], spacingX: d.spacing, spacingY: stepY(d) });
  }
  if (sub === 1) {
    // Sous-division retirée : le niveau du pas aimante de nouveau.
    return { ...base, ...look, snap: d.snap, levels: [fineIn ? { ...level, snap: true } : level, ...rest] };
  }
  const fine: GridLevel = {
    ...level,
    ...(fineIn ? base.levels[1] : { lineWidth: 1 }),
    kind: d.kind,
    spacingX: d.spacing / sub,
    spacingY: stepY(d) / sub,
    originX: level.originX,
    originY: level.originY,
    color: fineColor(d.color),
    snap: true,
  };
  return { ...base, ...look, snap: d.snap, levels: [{ ...level, snap: false }, fine, ...rest] };
}

/* ---------------------------------------------------------------------------------------------------------------------
 * OG72 (G7) : unité du pas. Page dont le fond est une page PDF A4 : millimètres (l'export garde la page PDF, la grille
 * imprimée tombe juste). Autre page : cases sur la largeur (X) et la hauteur (Y) du cadre. Les modèles de la galerie
 * (G6) sont en millimètres partout : hors A4, la règle de l'export PDF (largeur du cadre = 297 mm, 842 pt,
 * `pdf-export.ts`) donne la correspondance.
 * ------------------------------------------------------------------------------------------------------------------- */

export interface GridScale {
  readonly unit: "mm" | "cases";
  /** Unités de page par millimètre. */
  readonly perMm: number;
  /** Cadre de la page, en unités (Infini : 1920 × 1080). */
  readonly width: number;
  readonly height: number;
}
/** A4 en points (595,28 × 841,89), une tolérance de 2 pt. */
export const A4_PT: readonly [number, number] = [595.28, 841.89];
export const PT_PER_MM = 72 / 25.4;
/** Largeur d'une page exportée sans page PDF d'origine : 842 pt (`NEW_PAGE_WIDTH`, `pdf-export.ts`), 297 mm. */
export const EXPORT_PAGE_MM = 297;
export const DEFAULT_SCALE: GridScale = Object.freeze({ unit: "cases", perMm: PAGE_WIDTH / EXPORT_PAGE_MM, width: PAGE_WIDTH, height: PAGE_HEIGHT });

const isA4 = (w: number, h: number): boolean => {
  const [a, b] = w < h ? [w, h] : [h, w];
  return Math.abs(a - A4_PT[0]) <= 2 && Math.abs(b - A4_PT[1]) <= 2;
};

export function gridScaleOf(page: PageView | null): GridScale {
  if (page === null) return DEFAULT_SCALE;
  const b = page.backdrop;
  // Cadre de la page (DA4, `pageFrame`) ; Infini, sans cadre, ou largeur illisible : la page par défaut.
  const frame = pageFrame(page);
  const fw = frame === null ? 0 : frame.x1 - frame.x0;
  const width = fw > 0 ? fw : DEFAULT_SCALE.width;
  const height = frame === null ? DEFAULT_SCALE.height : frame.y1 - frame.y0;
  // OH62 : une page à fond PDF suit sa page PDF, gardée à l'export ; le pas n'y est en mm que sur A4.
  if (b !== null && b.kind === PDF_PAGE_KIND && b.w !== null && b.h !== null && b.rect !== null) {
    const rw = b.rect.x1 - b.rect.x0;
    if (rw > 0) return { unit: isA4(b.w, b.h) ? "mm" : "cases", perMm: rw / (b.w / PT_PER_MM), width, height };
  }
  return { unit: "cases", perMm: width / EXPORT_PAGE_MM, width, height };
}

export type Axis = "x" | "y";
/** Pas montré : millimètres, ou nombre de cases sur la largeur (X) ou la hauteur (Y) du cadre. */
export const shownStep = (spacing: number, axis: Axis, s: GridScale): number =>
  s.unit === "mm" ? spacing / s.perMm : (axis === "x" ? s.width : s.height) / spacing;
/** Inverse de `shownStep` : unités de page ; ≤ 0 : NaN (ignoré). */
export const unitsOf = (v: number, axis: Axis, s: GridScale): number =>
  !(v > 0) ? Number.NaN : s.unit === "mm" ? v * s.perMm : (axis === "x" ? s.width : s.height) / v;
/** Bornes du champ dans l'unité montrée, depuis [4, 400] unités. */
export function shownBounds(axis: Axis, s: GridScale): readonly [number, number] {
  const a = shownStep(MIN_GRID_SPACING, axis, s);
  const b = shownStep(MAX_GRID_SPACING, axis, s);
  return a < b ? [a, b] : [b, a];
}

/** OG72 (G7) : − et + (flèches bas et haut dans le champ) : la valeur montrée passe à l'entier suivant (Maj : de 5 en 5),
 *  dans le sens du bouton ; bornée comme le pas. */
export function stepBy(d: GridDraft, axis: Axis, dir: 1 | -1, big: boolean, s: GridScale): GridDraft {
  const cur = shownStep(axis === "x" ? d.spacing : stepY(d), axis, s);
  const inc = big ? 5 : 1;
  const next = dir > 0 ? Math.floor(cur / inc + 1e-6) * inc + inc : Math.ceil(cur / inc - 1e-6) * inc - inc;
  const [lo, hi] = shownBounds(axis, s);
  const v = unitsOf(Math.min(hi, Math.max(lo, next)), axis, s);
  return axis === "x" ? withSpacing(d, v) : withSpacingY(d, v);
}

/* ---------------------------------------------------------------------------------------------------------------------
 * OG72 (G6) : galerie de modèles scolaires. Un modèle pose type, pas en mm, sous-division et couleur ; l'aimant est gardé
 * (OT70), sauf le Géoplan, qui l'allume : ses élastiques se tendent de clou en clou.
 * ------------------------------------------------------------------------------------------------------------------- */

export interface GridTemplate {
  readonly id: string;
  readonly label: string;
  readonly kind: GridKind;
  /** Pas en millimètres. */
  readonly mm: number;
  readonly sub: Subdivision;
  readonly color: string;
  /** OG73 (D31) : le modèle pose un Repère (niveau « axes »). */
  readonly axes?: true;
  /** OG73 (D31) : sous-texte de la tuile. */
  readonly hint?: string;
  /** OH47 (#28) : épaisseur des traits ou taille des points (px CSS, lineWidth) ; absent : DEFAULT_GRID_LINE_WIDTH. */
  readonly lineWidth?: number;
}
/** Lavande du Seyès du pack (`backgrounds/drawn.ts`) ; orangé du papier millimétré. */
export const SEYES_COLOR = "#8f9ad6";
export const MILLIMETRE_COLOR = "#e08a4f";
/** OH47 (#28, #29) : planche de clous du géoplan : points tous les 20 mm (≥ 48 px à la page ajustée sur iPad 820 px),
 *  clous de 8 px CSS (`lineWidth` 4 : `dotSizePx`, carré de 16 px en 2x), navy des axes du Repère (`--rf-navy-500`). */
export const GEOPLAN_COLOR = "#182946";
export const GEOPLAN: GridTemplate = Object.freeze({ id: "geoplan", label: "Géoplan", hint: "Des clous pour tendre des élastiques", kind: "dots", mm: 20, sub: 1, color: GEOPLAN_COLOR, lineWidth: 4 });
export const GRID_TEMPLATES: readonly GridTemplate[] = Object.freeze([
  { id: "petits-carreaux", label: "Petits carreaux 5 mm", kind: "squares", mm: 5, sub: 1, color: NEW_GRID_COLOR },
  { id: "grands-carreaux", label: "Grands carreaux 1 cm", kind: "squares", mm: 10, sub: 1, color: NEW_GRID_COLOR },
  { id: "seyes", label: "Seyès", kind: "seyes", mm: 8, sub: 1, color: SEYES_COLOR },
  { id: "pointe", label: "Pointé", kind: "dots", mm: 10, sub: 1, color: NEW_GRID_COLOR },
  { id: "isometrique", label: "Isométrique", kind: "isometric", mm: 10, sub: 1, color: NEW_GRID_COLOR },
  { id: "millimetre", label: "Millimétré", kind: "squares", mm: 10, sub: 10, color: MILLIMETRE_COLOR },
  { id: "portee", label: "Portée", kind: "music", mm: 3, sub: 1, color: NEW_GRID_COLOR },
  { id: "lignes-cp", label: "Lignes d'écriture CP", kind: "lines", mm: 10, sub: 2, color: SEYES_COLOR },
  { id: "repere", label: "Repère", hint: "Deux axes gradués pour placer des points", kind: "squares", mm: 10, sub: 1, color: NEW_GRID_COLOR, axes: true },
  GEOPLAN,
] as const);

export function withTemplate(d: GridDraft, t: GridTemplate, s: GridScale): GridDraft {
  const k = withKind(leaveGeoplan(d), t.kind);
  const spacing = clampSpacing(t.mm * s.perMm);
  // OG73 (D31) : origine du Repère au centre du cadre, posée sur le nœud le plus proche du niveau de tête.
  const head = d.base?.levels[0];
  const axes = t.axes ? ([nearestNode(s.width / 2, head?.originX ?? 0, spacing), nearestNode(s.height / 2, head?.originY ?? 0, spacing)] as const) : null;
  // OT37 : choisir un modèle, c'est vouloir le voir : une grille cachée (posée par « Aimant ») redevient montrée.
  const magnet = t.id === GEOPLAN.id ? { snap: true, snapBefore: k.snap } : {};
  return { ...k, ...magnet, kind: t.kind, visible: true, spacing, spacingY: spacing, square: true, kindSet: true, sub: t.sub, color: t.color, lineWidth: t.lineWidth ?? DEFAULT_GRID_LINE_WIDTH, axes };
}

/** Modèle que le brouillon montre (type, pas, sous-division et couleur), ou null. */
export function templateOf(d: GridDraft, s: GridScale): GridTemplate | null {
  return (
    GRID_TEMPLATES.find((t) => {
      const v = clampSpacing(t.mm * s.perMm);
      // OG73 (D31) : le Repère a les valeurs de « Grands carreaux » ; seul le repère du brouillon les sépare.
      if ((t.axes === true) !== Boolean(d.axes)) return false;
      return t.kind === d.kind && near(d.spacing, v) && near(stepY(d), v) && t.sub === (d.sub ?? 1) && t.color === d.color.toLowerCase();
    }) ?? null
  );
}

/** OT37 : grille cachée posée par « Aimant » sur une page sans grille : carreaux au pas par défaut, seulement pour aimanter. */
export const HIDDEN_MAGNET_GRID: GridView = Object.freeze({ ...toGrid(withSnap(withKind(draftOf(null), "squares"), true))!, visible: false });

/** OT70 : ce qui reste d'une grille `cur` quand la page n'en montre plus : la même, cachée, si son aimant est allumé. */
export const magnetGrid = (cur: GridView | null): GridView | null => (cur?.snap === true ? { ...cur, visible: false } : null);

/** OT70 : grille posée d'un bloc (fond, bibliothèque) sur une page dont la grille est `cur` : l'aimant de la page reste ;
 *  un Géoplan l'allume, comme son modèle. */
export const keepingMagnet = (next: GridView, cur: GridView | null): GridView => ({ ...next, snap: isGeoplan(next) || (cur?.snap ?? false) });
const isGeoplan = (g: GridView): boolean => {
  const l = g.levels[0];
  return l?.kind === GEOPLAN.kind && l.lineWidth === GEOPLAN.lineWidth && l.color.toLowerCase() === GEOPLAN.color;
};

/** OH47 (#30) : grille du Géoplan pour une page d'échelle `s`, aimant allumé ; remplace la grille posée (Repère compris),
 *  comme un modèle de la galerie. Posée par un seul `SetGrid` (une étape ; même grille : aucune, D38). */
export function geoplanGrid(cur: GridView | null, s: GridScale): GridView | null {
  return toGrid(withTemplate(draftOf(cur), GEOPLAN, s));
}

/** OK16 (M15) : grille « Repère » pour une page d'échelle `s` (origine au centre), comme le modèle de la galerie ; posée par
 *  un seul `SetGrid`, dans le lot de la première courbe d'une page qui n'a pas de repère. */
export function repereGrid(cur: GridView | null, s: GridScale): GridView | null {
  return toGrid(withTemplate(draftOf(cur), GRID_TEMPLATES.find((t) => t.axes === true)!, s));
}
