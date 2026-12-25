// OG11 (déc. 23) : style courant commun à tous les outils (currentItem* d'Excalidraw), gardé sur l'appareil.
import { ARROWHEADS, FILL_STYLES, LINE_HEIGHT_MAX, LINE_HEIGHT_MIN, LINE_HEIGHT_NEUTRAL, SPACE_MAX, STROKE_STYLES, type Arrowhead, type FillKind, type Roughness, type Roundness, type StrokeKind, type TextAlign } from "../core/look";
import { validColor } from "../core/rich-text";
import { NOTE_COLORS, type NoteColorId } from "../core/shape-label";

export type ArrowType = "sharp" | "round" | "elbow";
export type InkFade = "off" | "3" | "10" | "30" | "next";
export interface ItemStyle {
  readonly color: string;
  readonly width: number;
  readonly background: string | null;
  readonly strokeStyle: StrokeKind;
  readonly roughness: Roughness;
  readonly roundness: Roundness;
  readonly opacity: number;
  /** Lot 2 (T15) : remplissage, pointes de flèche, alignement du texte ; le neutre est le défaut. */
  readonly fillStyle: FillKind;
  readonly startArrowhead: Arrowhead;
  readonly endArrowhead: Arrowhead;
  readonly textAlign: TextAlign;
  /** OG91 (D17) : interligne et espace après le paragraphe du prochain texte ; 1,25 et 0 sont les neutres. */
  readonly lineHeight: number;
  readonly spaceAfter: number;
  /** T31 : police et taille du prochain texte (Excalidraw : currentItemFontFamily, currentItemFontSize) ; `default` : la police normale. */
  readonly font: string;
  readonly fontSize: number;
  /** OG23 : pression du stylo ; `constant` : épaisseur uniforme. */
  readonly variability: "variable" | "constant";
  /** OG12 (n° 24, H1) : type de la prochaine flèche ; « sharp » (Droite) par défaut. */
  readonly arrowType: ArrowType;
  /** OG12 (n° 19, H12) : réglage « Liaison des flèches », gardé sur l'appareil. */
  readonly arrowBinding: boolean;
  /** OH12 (#5, #22) : stylo éphémère ; « off » : l'encre reste. Gardé sur l'appareil avec le style courant. */
  readonly inkFade: InkFade;
  /** OH16 (D1) : « Redresser les formes » : un trait du Stylo reconnu devient sa forme au relâché ; éteint par défaut. */
  readonly straighten: boolean;
  /** OH16 : couleur de la prochaine note. */
  readonly noteColor: NoteColorId;
  /** OT35 (S3) : couleur et épaisseur du surligneur, à lui ; le Stylo garde les siennes. */
  readonly highlightColor: string;
  readonly highlightWidth: number;
}
/** OT35 (S3) : transparence d'un trait de surligneur : le texte dessous reste lisible. */
export const HIGHLIGHT_OPACITY = 40;
export const HIGHLIGHT_COLORS = Object.freeze([
  { color: "#facc15", label: "Jaune" }, { color: "#4ade80", label: "Vert clair" }, { color: "#f472b6", label: "Rose" }, { color: "#38bdf8", label: "Bleu clair" },
] as const);
/** Fin, moyen, épais, en unités de page ; une ligne de texte par défaut fait 45 de haut : le trait moyen la couvre. */
export const HIGHLIGHT_WIDTHS = Object.freeze([24, 40, 60] as const);
export const highlighterStyle = (s: ItemStyle): ItemStyle => ({
  ...s, color: s.highlightColor, width: s.highlightWidth, opacity: HIGHLIGHT_OPACITY, variability: "constant", inkFade: "off", straighten: false,
});
export const DEFAULT_ITEM_STYLE: ItemStyle = Object.freeze({
  color: "#000000", width: 4, background: null, strokeStyle: "solid", roughness: 0, roundness: "sharp", opacity: 100,
  fillStyle: "solid", startArrowhead: "none", endArrowhead: "arrow", textAlign: "left", lineHeight: LINE_HEIGHT_NEUTRAL, spaceAfter: 0, font: "default", fontSize: 36, variability: "variable", arrowType: "sharp", arrowBinding: true,
  inkFade: "off", straighten: false, noteColor: "jaune", highlightColor: "#facc15", highlightWidth: 40,
});
const KINDS: readonly string[] = ["solid", ...STROKE_STYLES];
const ok: { readonly [K in keyof ItemStyle]: (v: unknown) => boolean } = {
  color: (v) => typeof v === "string" && validColor(v),
  width: (v) => typeof v === "number" && Number.isFinite(v) && v > 0,
  background: (v) => v === null || (typeof v === "string" && validColor(v)),
  strokeStyle: (v) => typeof v === "string" && KINDS.includes(v),
  roughness: (v) => v === 0 || v === 1 || v === 2,
  roundness: (v) => v === "sharp" || v === "round",
  opacity: (v) => typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= 100,
  fillStyle: (v) => v === "solid" || (typeof v === "string" && FILL_STYLES.includes(v)),
  startArrowhead: (v) => typeof v === "string" && ARROWHEADS.includes(v),
  endArrowhead: (v) => typeof v === "string" && ARROWHEADS.includes(v),
  textAlign: (v) => v === "left" || v === "center" || v === "right" || v === "justify",
  lineHeight: (v) => typeof v === "number" && Number.isFinite(v) && v >= LINE_HEIGHT_MIN && v <= LINE_HEIGHT_MAX,
  spaceAfter: (v) => typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= SPACE_MAX,
  font: (v) => typeof v === "string" && v !== "" && v.length <= 64,
  fontSize: (v) => typeof v === "number" && Number.isFinite(v) && v > 0,
  variability: (v) => v === "variable" || v === "constant",
  arrowType: (v) => v === "sharp" || v === "round" || v === "elbow",
  arrowBinding: (v) => typeof v === "boolean",
  inkFade: (v) => v === "off" || v === "3" || v === "10" || v === "30" || v === "next",
  straighten: (v) => typeof v === "boolean",
  noteColor: (v) => NOTE_COLORS.some((c) => c.id === v),
  highlightColor: (v) => typeof v === "string" && validColor(v),
  highlightWidth: (v) => typeof v === "number" && Number.isFinite(v) && v > 0,
};
const KEYS = Object.keys(ok) as (keyof ItemStyle)[];

export function parseItemStyle(raw: string | null): ItemStyle | null {
  if (raw === null) return null;
  let v: unknown;
  try { v = JSON.parse(raw); } catch { return null; }
  if (typeof v !== "object" || v === null || Array.isArray(v)) return null;
  const r = v as Record<string, unknown>;
  // Champ absent : son défaut (le lot 2 ajoute des champs sans perdre le style gardé) ; champ invalide : illisible (déc. 23).
  if (!KEYS.every((k) => !(k in r) || ok[k](r[k]))) return null;
  return Object.freeze(Object.fromEntries(KEYS.map((k) => [k, k in r ? r[k] : DEFAULT_ITEM_STYLE[k]]))) as unknown as ItemStyle;
}
/** Champs invalides ignorés. */
export function mergeItemStyle(s: ItemStyle, patch: Partial<ItemStyle>): ItemStyle {
  const next: Record<string, unknown> = { ...s };
  for (const k of KEYS) if (k in patch && ok[k](patch[k])) next[k] = patch[k];
  return Object.freeze(next) as unknown as ItemStyle;
}
