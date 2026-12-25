// OG11 (DA-1) : sections du panneau d'options et valeurs mixtes. `formValue` adapte `getFormValue` d'Excalidraw
// (packages/excalidraw/actions/actionProperties.tsx:230-272), Copyright (c) 2020 Excalidraw, licence MIT.
import type { ElementView } from "../core/api";
import type { StrokeKind } from "../core/look";
import { isNote } from "../core/shape-label";
import { isZone } from "../grid-zone";
import { isClosedShape } from "../core/shapes";
import type { ToolChoice } from "../engine/input/gesture"; // gesture.ts:27
import { ELASTIC_COLORS } from "../engine/elastic";
import { MATHS_TOOL_IDS } from "../engine/maths/kind";
import type { TriangleKind } from "../engine/tools/polygon";
import { presetsOf, TABLE_FILLS, type Profile } from "../toolbar";
import type { RadioOption } from "./RadioChoices";

export type OptionKey =
  | "timesTable" | "numberLine" | "fractions" | "baseTen" | "money" | "solids" | "zoneGrid" | "frameA4" | "polygonSides" | "elastic" | "strokeColor" | "background" | "fillStyle" | "strokeWidth" | "pressure" | "ink" | "straighten" | "noteColor" | "strokeStyle" | "roughness" | "roundness"
  | "font" | "fontSize" | "textAlign" | "lineSpacing" | "paragraphSpacing" | "arrowType" | "arrowheads" | "opacity" | "image" | "media" | "model3d" | "solid" | "layers" | "align" | "transform" | "actions"
  | "tableObjects" | "tableAlign" | "tableBorder" | "tableRows" | "tableAccept";
export const OPTION_ORDER: readonly OptionKey[] = [
  // OH47 (#8, #34) : Nombre de côtés (Polygone) et Élastique (Tracé), en tête.
  // OH48 (#7) : sections des outils de maths, en tête.
  "timesTable", "numberLine", "fractions", "baseTen", "money", "solids", "zoneGrid", "polygonSides", "elastic",
  // OI68 (D19) : Cadre A4, section de l'outil Cadre.
  "frameA4",
  "strokeColor", "background", "fillStyle", "strokeWidth", "pressure", "ink", "straighten", "noteColor", "strokeStyle", "roughness", "roundness",
  // OG12 : la place réservée `editPoints` est devenue sa vraie section, « Type de flèche » (`arrowType`), à l'ordre
  // décidé par OG12 (avant les pointes, comme Excalidraw) ; « Modifier les points » est un bouton d'`actions`.
  // OG91 (D20) : interligne et espace entre paragraphes, juste après l'alignement.
  "font", "fontSize", "textAlign", "lineSpacing", "paragraphSpacing", "arrowType", "arrowheads", "opacity", "image",
  // OG34 : les commandes du média et de l'objet 3D (barres flottantes de C14 et C15) deviennent des sections.
  "media", "model3d", "solid",
  "layers", "align", "transform", "actions",
  "tableObjects", "tableAlign", "tableBorder", "tableRows", "tableAccept",
];
/** OG23 : sections ouvertes au premier affichage (`image`, `media`, `model3d` : la section propre d'un objet seul). */
export const OPEN_BY_DEFAULT: ReadonlySet<OptionKey> = new Set<OptionKey>(["timesTable", "numberLine", "fractions", "baseTen", "money", "frameA4", "polygonSides", "elastic", "strokeColor", "background", "strokeWidth", "ink", "straighten", "noteColor", "image", "media", "model3d", "solid", "solids", "zoneGrid", "tableAlign", "tableBorder"]);
/** DS10 : sections de l'outil Tableau, montrées avec une case active. */
export const TABLE_SECTIONS: readonly OptionKey[] = ["tableObjects", "tableAlign", "tableBorder", "tableRows", "tableAccept"];
/** Section ouverte : l'état gardé sur l'appareil s'il est booléen, sinon le défaut. */
export function sectionOpen(key: OptionKey, saved: Readonly<Partial<Record<string, boolean>>>): boolean {
  const v = Object.hasOwn(saved, key) ? saved[key] : undefined;
  return typeof v === "boolean" ? v : OPEN_BY_DEFAULT.has(key);
}
/** Aligner demande 2 unités, Répartir 3. */
export const ALIGN_MIN_UNITS = 2;
export const DISTRIBUTE_MIN_UNITS = 3;
/** Lot 2 : tailles et polices proposées (Excalidraw : S, M, L, XL ; ici les tailles du texte de la barre). */
export const TEXT_SIZES: readonly number[] = [24, 36, 48, 72];
export const FONTS = [
  { value: "default", label: "Normale", font: null },
  { value: "Georgia", label: "Georgia", font: "Georgia" },
  { value: "Courier New", label: "Courier New", font: "Courier New" },
] as const;

const FORM: readonly OptionKey[] = ["strokeColor", "strokeWidth", "strokeStyle", "roughness", "opacity"];
/** OH12 (#24) : l'encre qui s'efface, réglage de l'outil Stylo seul ; un trait posé n'a pas de section « Encre ». */
const PEN_ELEMENT: readonly OptionKey[] = ["strokeColor", "strokeWidth", "pressure", "opacity"];
const BY_TOOL: Readonly<Partial<Record<string, readonly OptionKey[]>>> = {
  pen: ["strokeColor", "strokeWidth", "pressure", "ink", "straighten", "opacity"],
  "sticky-note": ["noteColor"],
  rect: ["strokeColor", "background", "fillStyle", "strokeWidth", "strokeStyle", "roughness", "roundness", "opacity"],
  ellipse: ["strokeColor", "background", "fillStyle", "strokeWidth", "strokeStyle", "roughness", "opacity"],
  diamond: ["strokeColor", "background", "fillStyle", "strokeWidth", "strokeStyle", "roughness", "opacity"],
  line: [...FORM.slice(0, 4), "roundness", "opacity"],
  // OG71 (D7) : le Tracé pose une ligne ouverte ou fermée, au style courant, fond compris ; aspect forcé « sharp » : pas d'Angles.
  trace: ["elastic", "strokeColor", "background", "fillStyle", "strokeWidth", "strokeStyle", "roughness", "opacity"],
  frame: ["frameA4"],
  "times-table": ["timesTable"],
  "number-line": ["numberLine"],
  fractions: ["fractions"],
  "base-ten": ["baseTen"],
  money: ["money"],
  solids: ["solids"],
  "grid-zone": ["zoneGrid"],
  polygon: ["polygonSides", "strokeColor", "background", "fillStyle", "strokeWidth", "strokeStyle", "roughness", "opacity"],
  arrow: [...FORM.slice(0, 4), "arrowType", "arrowheads", "opacity"],
  text: ["strokeColor", "font", "fontSize", "textAlign", "lineSpacing", "paragraphSpacing", "opacity"],
};
/** OG12 lot 2a : ligne fermée (`polygon: true`), options d'une forme sans Angles. */
const POLYGON: readonly OptionKey[] = BY_TOOL["diamond"]!;
const BY_KIND: Readonly<Record<string, (e: ElementView) => readonly OptionKey[]>> = {
  stroke: () => PEN_ELEMENT,
  shape: (e) => (e.kind === "shape" ? (isClosedShape(e.shape) ? POLYGON : BY_TOOL[e.shape.shape] ?? []) : []),
  text: () => BY_TOOL["text"]!,
  image: () => ["opacity"],
};
function byElement(e: ElementView): readonly OptionKey[] {
  return Object.hasOwn(BY_KIND, e.kind) ? BY_KIND[e.kind]!(e) : [];
}
/** Vrai si l'option `key` s'applique à l'élément `e` (même table que les sections) : sert à ignorer, dans le calcul
 *  d'une valeur mixte, les éléments qui n'ont pas la propriété (un trait de stylo n'a ni tirets ni fond). */
export function appliesTo(key: OptionKey, e: ElementView): boolean {
  if (key === "noteColor") return e.kind === "shape" && isNote(e);
  return byElement(e).includes(key);
}
/** `background` : fond du style courant, lu quand aucune cible n'est choisie (le remplissage n'a de sens qu'avec un fond). */
export function sectionsFor(tool: ToolChoice, targets: readonly ElementView[], _editing: boolean, background: string | null = null, units = 0, tableCell = false, elastic: string | null = null, solid = false): readonly OptionKey[] {
  const on = new Set<OptionKey>(BY_TOOL[tool] ?? []);
  for (const t of targets) for (const k of byElement(t)) on.add(k);
  if (tool === "table" && tableCell) for (const k of TABLE_SECTIONS) on.add(k);
  if (targets.length > 0) { on.add("layers"); on.add("transform"); on.add("actions"); }
  const only = targets.length === 1 ? targets[0]!.kind : null;
  // OH49 (#10) : un solide choisi seul a sa section « Solide », à la place de « Modèle 3D » ; un relief importé garde la sienne.
  if (only === "model3d" && solid) on.add("solid");
  // OK25 (D12) : une zone quadrillée seule montre son Quadrillage, jamais les réglages d'image.
  else if (targets.length === 1 && isZone(targets[0])) on.add("zoneGrid");
  else if (only === "image" || only === "media" || only === "model3d") on.add(only);
  if (units >= ALIGN_MIN_UNITS) on.add("align");
  // OH16 : une sélection faite de notes seules : leur teinte (fond et trait ensemble) remplace Arrière-plan, Remplissage et
  // Trait, qui feraient cesser d'être une note ; les autres sections (transparence, disposition…) restent.
  if (targets.length > 0 && targets.every((t) => t.kind === "shape" && isNote(t))) {
    on.add("noteColor");
    for (const k of ["background", "fillStyle", "strokeColor"] as const) on.delete(k);
  }
  const filled = targets.length > 0 ? targets.some((t) => t.kind === "shape" && t.shape.fill != null) : background !== null;
  if (!filled) on.delete("fillStyle");
  // OH47 (#34) : un élastique allumé donne sa couleur et sa largeur au tracé (`traceStyleOf`) : ni Trait, ni Largeur, ni fond.
  if (tool === "trace" && targets.length === 0 && elastic !== null) for (const k of ["strokeColor", "strokeWidth", "background", "fillStyle"] as const) on.delete(k);
  return OPTION_ORDER.filter((k) => on.has(k));
}
/** En saisie de texte, la rangée Format gouverne la police, la taille et la couleur : le panneau les grise. */
export function disabledIn(key: OptionKey, editing: boolean): boolean {
  return editing && (key === "font" || key === "fontSize" || key === "strokeColor");
}
export function formValue<T>(targets: readonly ElementView[], read: (e: ElementView) => T | undefined, current: T): T | null {
  let seen = false;
  let common: T | undefined;
  for (const t of targets) {
    const v = read(t);
    if (v === undefined) continue;
    if (!seen) { seen = true; common = v; continue; }
    if (v !== common) return null;
  }
  return seen ? (common as T) : current;
}
export const WIDTHS = [
  { value: "2", label: "Fin" },
  { value: "4", label: "Moyen" },
  { value: "8", label: "Épais" },
] as const;
/** Segments d'épaisseur (icônes fine, moyenne, épaisse) : section Épaisseur (`OptionsPanel`) et bordure du tableau
 *  (`TableOptions`). */
export const WIDTH_OPTIONS: readonly RadioOption<"2" | "4" | "8">[] = WIDTHS.map((w) => ({
  value: w.value, label: w.label, icon: w.value === "2" ? "width-thin" : w.value === "4" ? "width-medium" : "width-thick",
}));
/** Segments de style de trait : section Style (`OptionsPanel`) ; la bordure du tableau y ajoute « Aucune bordure ». */
export const STROKES: readonly RadioOption<StrokeKind>[] = [
  { value: "solid", label: "Plein", icon: "stroke-solid" },
  { value: "dashed", label: "Tirets", icon: "stroke-dashed" },
  { value: "dotted", label: "Pointillés", icon: "stroke-dotted" },
];
/** Pastille de couleur : valeur (`null` = transparent) et nom lisible (infobulle, `aria-label`). */
export interface Pick {
  readonly color: string | null;
  readonly label: string;
}
const COLOR_NAMES: Readonly<Record<string, string>> = {
  "#000000": "Noir", "#dc2626": "Rouge", "#1d4ed8": "Bleu", "#15803d": "Vert", "#facc15": "Jaune",
};
export const colorName = (c: string): string => (Object.hasOwn(COLOR_NAMES, c.toLowerCase()) ? COLOR_NAMES[c.toLowerCase()]! : c);
export const FALLBACK_STROKES: readonly string[] = ["#000000", "#dc2626", "#1d4ed8", "#15803d", "#facc15"];
/** OT35 (C12) : outils dont la rangée, sous ou sur la barre d'outils, porte la couleur du trait et l'épaisseur ; le panneau ne
 *  les répète plus tant qu'aucun objet n'est choisi. Un tracé à l'élastique a sa couleur à lui (OH47). */
const ROW_TOOLS: ReadonlySet<string> = new Set(["pen", "highlighter", "rect", "ellipse", "diamond", "line", "arrow", "trace", "polygon"]);
export const styleInRow = (tool: ToolChoice | string, elastic: string | null = null): boolean => ROW_TOOLS.has(tool) && !(tool === "trace" && elastic !== null);
/** OT35 (D4) : sections dont le choix n'est nulle part ailleurs : elles ouvrent seules un panneau que l'enseignant n'a ni ouvert ni replié. */
const ONLY_HERE: ReadonlySet<OptionKey> = new Set<OptionKey>(["timesTable", "numberLine", "fractions", "baseTen", "money", "solids", "zoneGrid", "frameA4", "polygonSides", "noteColor", "media", "model3d", "solid"]);
export const opensAlone = (keys: readonly OptionKey[], elastic: string | null): boolean => keys.some((k) => ONLY_HERE.has(k)) || (elastic !== null && keys.includes("elastic"));

/** OT35 (C12) : pastille de la rangée : préréglage du profil (`preset`), sinon couleur qui complète à quatre. */
export interface RowColor { readonly id: string; readonly label: string; readonly color: string; readonly preset: boolean; readonly width?: number }
export function rowColors(presets: Profile["presets"], tool: string): readonly RowColor[] {
  const out: RowColor[] = [];
  const has = (c: string): boolean => out.some((x) => x.color.toLowerCase() === c.toLowerCase());
  for (const p of presetsOf(presets, tool)) if (p.color !== undefined) out.push({ id: p.id, label: p.label, color: p.color, preset: true, ...(p.width === undefined ? {} : { width: p.width }) });
  const fill = (id: string, label: string, color: string | undefined): void => {
    if (color !== undefined && out.length < PICKS && !has(color)) out.push({ id, label, color, preset: false });
  };
  if (tool !== "pen") for (const p of presetsOf(presets, "pen")) fill(p.id, p.label, p.color);
  for (const c of FALLBACK_STROKES) fill(colorName(c).toLowerCase(), colorName(c), c);
  return out;
}
/** Le profil a choisi ses épaisseurs : différentes d'une couleur à l'autre, ou absentes des trois de la rangée ; chaque couleur
 *  apporte alors la sienne. Sinon une couleur ne change que la couleur. */
export const profileWidths = (list: readonly RowColor[]): boolean => {
  const widths = new Set(list.flatMap((c) => (c.preset && c.width !== undefined ? [c.width] : [])));
  return widths.size > 1 || [...widths].some((w) => !WIDTHS.some((x) => Number(x.value) === w));
};
const PICKS = 4; // OG23 : 4 pastilles rapides, le reste dans la palette
export function strokePicks(presets: Profile["presets"], tool: ToolChoice): readonly Pick[] {
  const out: string[] = [];
  const add = (c: string | undefined): void => { if (c && !out.includes(c) && out.length < PICKS) out.push(c); };
  for (const p of presetsOf(presets, tool as never)) add(p.color);
  for (const p of presetsOf(presets, "pen" as never)) add(p.color);
  for (const c of FALLBACK_STROKES) add(c);
  return out.map((color) => ({ color, label: colorName(color) }));
}
export function backgroundPicks(): readonly Pick[] {
  return [
    { color: null, label: "Transparent" },
    ...["jaune", "vert", "bleu"].map((id): Pick => {
      const f = TABLE_FILLS.find((x) => x.id === id);
      return { color: f?.color ?? null, label: f?.label ?? id };
    }),
  ];
}
const DRAW = new Set(["frame", "grid-zone", "pen", "rect", "ellipse", "diamond", "line", "trace", "polygon", "solids", ...MATHS_TOOL_IDS, "point", "arrow", "text", "table", "sticky-note"]);
export function showsPanel(tool: ToolChoice, selection: number, annotating: boolean): boolean {
  if (annotating) return false;
  return DRAW.has(tool) || selection > 0;
}
/** OG23 : « Glisser une copie » pour chaque objet (décision 29) : tous les genres, sauf un genre inconnu du cœur et la
 *  zone du pot (`fill`), où le cœur n'écrit jamais `dragCopy` (`style.rs` `writes_for`). */
export function admitsDragCopy(e: ElementView): boolean {
  return e.kind !== "unknown" && e.kind !== "fill";
}
/** OH47 (#8) : les trois triangles du Polygone à 3 côtés ; à 4 côtés le seul choix est un carré (texte, sans bouton). */
export const TRIANGLE_CHOICES: readonly { readonly value: TriangleKind; readonly label: string }[] = [
  { value: "equilateral", label: "Triangle équilatéral" },
  { value: "isosceles", label: "Triangle isocèle" },
  { value: "right", label: "Triangle rectangle" },
];
export const SQUARE_LABEL = "Carré";
/** OH47 (#33, #34) : « Sans » (couleur du trait) puis les six couleurs de l'élastique. */
export const ELASTIC_PICKS: readonly Pick[] = [{ color: null, label: "Sans" }, ...ELASTIC_COLORS];

/** OH48 (#16) : « 10 × 10 » ou « Table de » (n de 1 à 10, − et + du panneau). */
export const TIMES_MODES: readonly RadioOption<"all" | "one">[] = [
  { value: "all", label: "10 × 10" },
  { value: "one", label: "Table de" },
];

/** OH48 (#18) : nombres de la droite affichés ou masqués (opacité 0, DA-6). */
export const NUMBER_CHOICES: readonly RadioOption<"shown" | "hidden">[] = [
  { value: "shown", label: "Affichés" },
  { value: "hidden", label: "Masqués" },
];

/** OH48 (#26) : barre ou disque. */
export const FRACTION_SHAPES: readonly RadioOption<"bar" | "disc">[] = [
  { value: "bar", label: "Barre" },
  { value: "disc", label: "Disque" },
];

/** OH48 (#31) : bloc posé à chaque toucher. */
export const BLOCK_CHOICES: readonly RadioOption<"unit" | "ten" | "hundred">[] = [
  { value: "unit", label: "Unité" },
  { value: "ten", label: "Dizaine" },
  { value: "hundred", label: "Centaine" },
];
