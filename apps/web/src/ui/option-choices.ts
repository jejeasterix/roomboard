/**
 * Libellés et listes de choix du panneau d'options (`OptionsPanel`) et de ses sections, plus `keep`, partagé par leurs boutons.
 */
import type { Arrowhead, FillKind, TextAlign } from "../core/look";
import { NOTE_COLORS, type NoteColorId } from "../core/shape-label";
import type { FadeDelay } from "../engine/fading-ink";
import type { ArrowType } from "../engine/item-style";
import type { RadioOption } from "./RadioChoices";
import { FONTS, STROKES, TEXT_SIZES, WIDTH_OPTIONS, type OptionKey } from "./tool-options";

/** OI68 (D19) : les deux boutons du Cadre A4 ; la touche est Entrée (portrait) ou Maj+Entrée (paysage), écrite dans l'Aide. */
export const A4_CHOICES = [
  { value: "portrait", icon: "rectangle-vertical", label: "Cadre A4 portrait" },
  { value: "landscape", icon: "rectangle-horizontal", label: "Cadre A4 paysage" },
] as const;

export const LABEL: Readonly<Record<OptionKey, string>> = {
  frameA4: "Cadre A4",
  timesTable: "Table",
  numberLine: "Droite graduée",
  fractions: "Fractions",
  baseTen: "Bloc",
  money: "Valeur",
  polygonSides: "Nombre de côtés",
  elastic: "Élastique",
  strokeColor: "Trait",
  background: "Arrière-plan",
  fillStyle: "Remplissage",
  strokeWidth: "Largeur du contour",
  pressure: "Pression",
  ink: "Encre",
  straighten: "Formes",
  noteColor: "Couleur de la note",
  tableObjects: "Éléments",
  tableAlign: "Alignement",
  tableBorder: "Bordures",
  tableRows: "Lignes",
  tableAccept: "Tableau de tri",
  strokeStyle: "Style du trait",
  roughness: "Style de tracé",
  roundness: "Angles",
  font: "Police",
  fontSize: "Taille",
  textAlign: "Alignement du texte",
  lineSpacing: "Espace entre les lignes",
  paragraphSpacing: "Espace entre paragraphes",
  arrowType: "Type de flèche",
  arrowheads: "Pointes",
  opacity: "Transparence",
  image: "Image",
  media: "Média",
  model3d: "Modèle 3D",
  solids: "Solides",
  zoneGrid: "Quadrillage",
  solid: "Solide",
  layers: "Disposition",
  align: "Aligner",
  transform: "Transformer",
  actions: "Actions",
};
export const ROUGH: readonly RadioOption<"0" | "1" | "2">[] = [
  { value: "0", label: "Net", icon: "sloppiness-0" },
  { value: "1", label: "À main levée", icon: "sloppiness-1" },
  { value: "2", label: "Très à main levée", icon: "sloppiness-2" },
];
export const CORNERS: readonly RadioOption<"sharp" | "round">[] = [
  { value: "sharp", label: "Droits", icon: "corner-sharp" },
  { value: "round", label: "Angles arrondis", icon: "corner-round" },
];
export const FILLS: readonly RadioOption<FillKind>[] = [
  { value: "solid", label: "Plein", icon: "fill-solid" },
  { value: "hachure", label: "Hachures", icon: "fill-hachure" },
  { value: "cross-hatch", label: "Croisillons", icon: "fill-cross" },
];
export const ALIGNS: readonly RadioOption<TextAlign>[] = [
  { value: "left", label: "À gauche", icon: "align-left" },
  { value: "center", label: "Centré", icon: "align-center" },
  { value: "right", label: "À droite", icon: "align-right" },
  { value: "justify", label: "Justifié", icon: "align-justify", tip: "Aligné à gauche et à droite" },
];
/** OG91 (D20, D21) : interligne (multiple de la taille) et espace entre paragraphes (posé après le paragraphe) ; une
 *  valeur hors liste (texte importé) n'enfonce aucune pastille. */
export const LINE_SPACINGS: readonly RadioOption<string>[] = [
  { value: "1", label: "Serré" }, { value: "1.25", label: "Normal" }, { value: "1.75", label: "Aéré" }, { value: "2.5", label: "Double" },
];
export const PARAGRAPH_SPACINGS: readonly RadioOption<string>[] = [
  { value: "0", label: "Aucun" }, { value: "0.5", label: "Petit" }, { value: "1", label: "Moyen" }, { value: "1.5", label: "Grand" },
];
export const HEADS: readonly RadioOption<Arrowhead>[] = [
  { value: "none", label: "Aucune", icon: "head-none" },
  { value: "arrow", label: "Flèche", icon: "head-arrow" },
  { value: "triangle", label: "Triangle", icon: "head-triangle" },
  { value: "triangle_outline", label: "Triangle creux", icon: "head-triangle-outline" },
  { value: "bar", label: "Barre", icon: "head-bar" },
  { value: "circle", label: "Rond", icon: "head-circle" },
  { value: "circle_outline", label: "Rond creux", icon: "head-circle-outline" },
  { value: "diamond", label: "Losange", icon: "head-diamond" },
  { value: "diamond_outline", label: "Losange creux", icon: "head-diamond-outline" },
];
export const ARROW_TYPES: readonly RadioOption<ArrowType>[] = [
  { value: "sharp", label: "Droite", icon: "arrow-type-sharp" },
  { value: "round", label: "Courbe", icon: "arrow-type-round" },
  { value: "elbow", label: "Coudée", icon: "arrow-type-elbow" },
];
export type InkKeep = "keep" | "fade";
export const NOTE_CHOICES: readonly RadioOption<NoteColorId>[] = NOTE_COLORS.map((c) => ({ value: c.id, label: c.label, dot: c.fill }));
export const INK_KEEP: readonly RadioOption<InkKeep>[] = [{ value: "keep", label: "Reste" }, { value: "fade", label: "S'efface seule" }];
export const INK_FADES: readonly RadioOption<FadeDelay>[] = [
  { value: "3", label: "3 s" }, { value: "10", label: "10 s" }, { value: "30", label: "30 s" }, { value: "next", label: "Au trait suivant" },
];
export const PRESSURE: readonly RadioOption<"constant" | "variable">[] = [
  { value: "constant", label: "Constante", icon: "pressure-constant", tip: "Épaisseur constante" },
  { value: "variable", label: "Variable", icon: "pressure-variable", tip: "Épaisseur selon la pression du stylet" },
];
export const FONT_OPTIONS: readonly RadioOption<string>[] = FONTS.map((f) => ({ value: f.value, label: f.label }));
export const SIZE_OPTIONS: readonly RadioOption<string>[] = TEXT_SIZES.map((n) => ({ value: String(n), label: String(n) }));
/** Sections à segments : valeur (chaîne) et mot du résumé gris de l'en-tête. */
export const SUMMARY: Readonly<Partial<Record<OptionKey, readonly RadioOption<string>[]>>> = {
  strokeWidth: WIDTH_OPTIONS, pressure: PRESSURE, strokeStyle: STROKES, roughness: ROUGH, roundness: CORNERS, fillStyle: FILLS,
  font: FONT_OPTIONS, fontSize: SIZE_OPTIONS, textAlign: ALIGNS, lineSpacing: LINE_SPACINGS, paragraphSpacing: PARAGRAPH_SPACINGS,
};

/** Une saisie de texte ouverte garde son focus : le bouton ne le prend jamais (comme FormatRow). */
export const keep = (e: Event): void => e.preventDefault();
