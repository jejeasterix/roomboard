/**
 * Table des polices (OG99, D15 à D17, DA3) : nom PostScript d'un PDF → famille et genre, équivalents de même largeur,
 * remplaçants par genre, choix de la police posée et message de remplacement. Pur (aucun DOM) : la réponse « installée »
 * vient de l'appelant (`platform/font-probe.ts` sur la page ; toujours vrai dans la CLI, H2-9). Table unique qu'OH1
 * étendra pour les autres lecteurs d'import et le rendu.
 */
export type FontGenre = "sans" | "serif" | "mono";

/** Familles connues, écrites comme le système les nomme, et leur genre. */
const KNOWN: ReadonlyArray<readonly [string, FontGenre]> = [
  ["Arial", "sans"], ["Arial Narrow", "sans"], ["Helvetica", "sans"], ["Calibri", "sans"], ["Carlito", "sans"],
  ["Verdana", "sans"], ["Tahoma", "sans"], ["Segoe UI", "sans"], ["Lato", "sans"], ["Comic Sans MS", "sans"], ["Comic Relief", "sans"],
  ["Liberation Sans", "sans"], ["Liberation Sans Narrow", "sans"], ["Arimo", "sans"], ["DejaVu Sans", "sans"],
  ["Noto Sans", "sans"], ["Nimbus Sans", "sans"], ["Nimbus Sans Narrow", "sans"], ["Open Sans", "sans"], ["Roboto", "sans"],
  ["Times New Roman", "serif"], ["Times", "serif"], ["Cambria", "serif"], ["Caladea", "serif"], ["Georgia", "serif"], ["Gelasio", "serif"],
  ["Garamond", "serif"], ["Palatino", "serif"], ["Liberation Serif", "serif"], ["Tinos", "serif"], ["DejaVu Serif", "serif"],
  ["Noto Serif", "serif"], ["Nimbus Roman", "serif"], ["C059", "serif"], ["P052", "serif"],
  ["Courier New", "mono"], ["Courier", "mono"], ["Consolas", "mono"], ["Liberation Mono", "mono"], ["Cousine", "mono"],
  ["DejaVu Sans Mono", "mono"], ["Noto Sans Mono", "mono"], ["Nimbus Mono PS", "mono"],
];
const compact = (s: string): string => s.toLowerCase().replace(/[\s_-]+/g, "");
const KNOWN_BY_KEY: ReadonlyMap<string, readonly [string, FontGenre]> = new Map(KNOWN.map((k) => [compact(k[0]), k]));
/** OI9 : clé d'une famille : guillemets, casse, blancs, tirets et soulignés ignorés. */
export const fontKey = (family: string): string => compact(cleanFamily(family));
/** OI9 : famille de la liste des polices courantes (`KNOWN`). */
export const isKnownFamily = (family: string): boolean => KNOWN_BY_KEY.has(fontKey(family));

/** D15 : équivalents de même largeur, dans l'ordre de préférence. */
export const FONT_EQUIVALENTS: ReadonlyMap<string, readonly string[]> = new Map<string, readonly string[]>([
  ["Calibri", ["Carlito"]],
  ["Cambria", ["Caladea"]],
  ["Arial", ["Liberation Sans", "Arimo"]],
  ["Helvetica", ["Liberation Sans", "Arimo"]],
  ["Times New Roman", ["Liberation Serif", "Tinos"]],
  ["Times", ["Liberation Serif", "Tinos"]],
  ["Courier New", ["Liberation Mono", "Cousine"]],
  ["Courier", ["Liberation Mono", "Cousine"]],
  ["Arial Narrow", ["Liberation Sans Narrow"]],
  ["Comic Sans MS", ["Comic Relief"]],
  ["Georgia", ["Gelasio"]],
]);

/** D15 : remplaçants par genre, des plus répandus (Windows, macOS) aux polices libres (Linux). */
export const FONT_REPLACEMENTS: Readonly<Record<FontGenre, readonly string[]>> = {
  sans: ["Arial", "Liberation Sans", "Arimo", "Helvetica", "DejaVu Sans", "Noto Sans"],
  serif: ["Times New Roman", "Liberation Serif", "Tinos", "Times", "DejaVu Serif", "Noto Serif"],
  mono: ["Courier New", "Liberation Mono", "Cousine", "Courier", "DejaVu Sans Mono", "Noto Sans Mono"],
};

const STYLE_SUFFIX = /(?:Bold|Italic|Oblique|Regular|Light|Medium|Semibold|SemiBold|Black|Book|Roman)+$/;

/** Genre lu dans le nom ; mono d'abord (DejaVuSansMono), puis sans (DejaVuSans), puis serif. */
function genreOfName(name: string): FontGenre | null {
  const low = name.toLowerCase();
  if (/mono|courier|consol|typewriter|cmtt/.test(low)) return "mono";
  if (/sans|arial|helvet|calibri|verdana|tahoma|segoe|lato|gothic|grotesk/.test(low)) return "sans";
  if (/serif|times|roman|georgia|garamond|cambria|caslon|palatino|minion|cmr/.test(low)) return "serif";
  return null;
}

/** D15 : `TimesNewRomanPS-BoldMT` → `Times New Roman` ; préfixe de sous-ensemble retiré. */
export function pdfFontFamily(psName: string): { family: string; genre: FontGenre | null } {
  const bare = psName.replace(/^[A-Z]{6}\+/, "").trim();
  const base = (bare.split(/[-,]/)[0] ?? bare).trim();
  const stripped = base.replace(/(?:PS|MT)+$/, "");
  const known = KNOWN_BY_KEY.get(compact(base)) ?? KNOWN_BY_KEY.get(compact(stripped)) ?? KNOWN_BY_KEY.get(compact(stripped.replace(STYLE_SUFFIX, "")));
  if (known !== undefined) return { family: known[0], genre: known[1] };
  const family = (stripped || base || bare).replace(/([a-z])([A-Z])/g, "$1 $2").replace(/\s+/g, " ").trim();
  return { family, genre: genreOfName(bare) };
}

/** Repli générique de pdf.js (`sans-serif`, `serif`, `monospace`) → genre. */
export function genreOfGeneric(generic: string | null | undefined): FontGenre | null {
  return generic === "sans-serif" ? "sans" : generic === "serif" ? "serif" : generic === "monospace" ? "mono" : null;
}

/** D16 : police du PDF si installée ; sinon premier équivalent installé ; sinon premier remplaçant de son genre ; sinon
 *  aucune (segment sans `font`, police par défaut). `same` : même largeur (police du PDF ou équivalent). */
export function pickFont(family: string, genre: FontGenre | null, installed: (f: string) => boolean): { font: string | null; same: boolean; replaced: boolean } {
  if (installed(family)) return { font: family, same: true, replaced: false };
  for (const f of FONT_EQUIVALENTS.get(family) ?? []) if (installed(f)) return { font: f, same: true, replaced: true };
  if (genre !== null) for (const f of FONT_REPLACEMENTS[genre]) if (f !== family && installed(f)) return { font: f, same: false, replaced: true };
  return { font: null, same: false, replaced: true };
}

/** D17 : une ligne par police remplacée, dans le message des avis de l'import. */
export function fontReplacedMessage(from: string, to: string | null, same: boolean): string {
  if (to === null) return `Police ${from} absente : remplacée par la police par défaut.`;
  return same ? `Police ${from} absente : remplacée par ${to}, de même largeur.` : `Police ${from} absente : remplacée par ${to}.`;
}

// ---- OH1 : polices livrées de même largeur (cadrage oh1-polices, D4, D5, D10, D12, D15, D19) ----

/** OH1 (D11) : face demandée par le dessin. */
export interface FaceKey {
  readonly family: string;
  readonly bold: boolean;
  readonly italic: boolean;
}
/** OH1 (D10) : face livrée ; `file` sous `fonts/` de l'application (`apps/web/public/fonts/`, provenance `SOURCES.json`). */
export interface ShippedFace extends FaceKey {
  readonly file: string;
}

const four = (family: string, dir: string, stem: string): ShippedFace[] => [
  { family, bold: false, italic: false, file: `${dir}/${stem}-Regular.ttf` },
  { family, bold: true, italic: false, file: `${dir}/${stem}-Bold.ttf` },
  { family, bold: false, italic: true, file: `${dir}/${stem}-Italic.ttf` },
  { family, bold: true, italic: true, file: `${dir}/${stem}-BoldItalic.ttf` },
];

/** OH1 (D10) : 4 faces par famille, 2 pour Comic Relief (aucun italique publié) : 26 fichiers. */
export const SHIPPED_FACES: readonly ShippedFace[] = Object.freeze([
  ...four("Carlito", "carlito", "Carlito"),
  ...four("Caladea", "caladea", "Caladea"),
  ...four("Liberation Sans", "liberation", "LiberationSans"),
  ...four("Liberation Serif", "liberation", "LiberationSerif"),
  ...four("Liberation Mono", "liberation", "LiberationMono"),
  ...four("Gelasio", "gelasio", "Gelasio"),
  { family: "Comic Relief", bold: false, italic: false, file: "comic-relief/ComicRelief-Regular.ttf" },
  { family: "Comic Relief", bold: true, italic: false, file: "comic-relief/ComicRelief-Bold.ttf" },
]);

/** Nom tel que la pile l'écrit : guillemets et barres retirés, blancs du bord retirés. */
export const cleanFamily = (family: string): string => family.replace(/["\\]/g, "").trim();
const EQUIVALENTS_BY_KEY: ReadonlyMap<string, readonly string[]> = new Map([...FONT_EQUIVALENTS].map(([k, v]) => [compact(k), v]));
const SHIPPED_BY_KEY: ReadonlyMap<string, readonly ShippedFace[]> = (() => {
  const m = new Map<string, ShippedFace[]>();
  for (const f of SHIPPED_FACES) {
    const k = compact(f.family);
    const l = m.get(k);
    if (l === undefined) m.set(k, [f]);
    else l.push(f);
  }
  return m;
})();
/** D19 (règle d'OG11) : générique qui remplace le repli de l'appelant. */
const STACK_GENERIC: ReadonlyMap<string, string> = new Map([["georgia", "serif"], ["couriernew", "monospace"]]);
/** Review Focus 1 : familles génériques CSS, toujours disponibles : jamais d'avis ni de face livrée. */
const CSS_GENERICS: ReadonlySet<string> = new Set(["serif", "sansserif", "monospace", "cursive", "fantasy", "systemui", "uisansserif", "uiserif", "uimonospace", "uirounded", "math", "emoji", "fangsong"]);

/** D12 : la famille est elle-même livrée (`Carlito` oui, `Calibri` non). */
export function isShipped(family: string): boolean {
  return SHIPPED_BY_KEY.has(compact(cleanFamily(family)));
}

/** D19 : `"<famille>", <équivalents de la table dans l'ordre>, <repli>` ; Georgia et Courier New : leur générique au lieu
 *  du repli ; nom vide : le repli seul ; générique CSS : écrit tel quel, sans guillemets (mot-clé). Le repli vient de l'appelant (`TEXT_FONT_FAMILY`) : aucun import d'`engine/`. */
const STACKS = new Map<string, string>();
export function fontStack(family: string, fallback: string): string {
  // Chemin chaud (chaque mesure, chaque segment dessiné) : la pile, pure, est gardée par repli et famille.
  const memo = `${fallback}\0${family}`;
  let stack = STACKS.get(memo);
  if (stack === undefined) {
    stack = buildStack(family, fallback);
    STACKS.set(memo, stack);
  }
  return stack;
}
function buildStack(family: string, fallback: string): string {
  const name = cleanFamily(family);
  if (name === "") return fallback;
  const key = compact(name);
  if (CSS_GENERICS.has(key)) return `${name}, ${fallback}`;
  const tail = STACK_GENERIC.get(key) ?? fallback;
  return [`"${name}"`, ...(EQUIVALENTS_BY_KEY.get(key) ?? []).map((e) => `"${e}"`), tail].join(", ");
}

/** Clé d'une face demandée : famille sans casse ni blancs du bord, graisse, style (cache du chargeur, liste de l'import). */
export const faceKey = (f: FaceKey): string => `${f.family.trim().toLowerCase()}|${f.bold}|${f.italic}`;

/** D10, D11 : face livrée qui sert `face` : sa famille si elle est livrée, sinon le premier équivalent livré ; graisse et
 *  style exacts, sinon même graisse droite (Comic Relief, H1-8), sinon la face normale ; aucune : null. */
export function shippedFace(face: FaceKey): ShippedFace | null {
  const key = compact(cleanFamily(face.family));
  if (key === "" || CSS_GENERICS.has(key)) return null;
  const faces = SHIPPED_BY_KEY.get(key) ?? (EQUIVALENTS_BY_KEY.get(key) ?? []).map((e) => SHIPPED_BY_KEY.get(compact(e))).find((f) => f !== undefined);
  if (faces === undefined) return null;
  const pick = (bold: boolean, italic: boolean): ShippedFace | undefined => faces.find((f) => f.bold === bold && f.italic === italic);
  return pick(face.bold, face.italic) ?? pick(face.bold, false) ?? pick(false, false) ?? null;
}

/** D15 : une ligne par famille non disponible (premier nom écrit gardé ; doublons sans casse ni espaces, génériques et
 *  vides ignorés) ; premier équivalent disponible → « … de même largeur. », aucun → « … la police par défaut. ». */
export function fontNotices(families: readonly string[], available: (f: string) => boolean): string[] {
  const seen = new Set<string>();
  const lines: string[] = [];
  for (const raw of families) {
    const name = cleanFamily(raw);
    const key = compact(name);
    if (key === "" || seen.has(key) || CSS_GENERICS.has(key)) continue;
    seen.add(key);
    if (available(name)) continue;
    const to = (EQUIVALENTS_BY_KEY.get(key) ?? []).find((f) => available(f)) ?? null;
    lines.push(fontReplacedMessage(name, to, to !== null));
  }
  return lines;
}
