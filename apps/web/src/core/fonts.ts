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
  ["Verdana", "sans"], ["Tahoma", "sans"], ["Segoe UI", "sans"], ["Lato", "sans"], ["Comic Sans MS", "sans"],
  ["Liberation Sans", "sans"], ["Liberation Sans Narrow", "sans"], ["Arimo", "sans"], ["DejaVu Sans", "sans"],
  ["Noto Sans", "sans"], ["Nimbus Sans", "sans"], ["Nimbus Sans Narrow", "sans"], ["Open Sans", "sans"], ["Roboto", "sans"],
  ["Times New Roman", "serif"], ["Times", "serif"], ["Cambria", "serif"], ["Caladea", "serif"], ["Georgia", "serif"],
  ["Garamond", "serif"], ["Palatino", "serif"], ["Liberation Serif", "serif"], ["Tinos", "serif"], ["DejaVu Serif", "serif"],
  ["Noto Serif", "serif"], ["Nimbus Roman", "serif"], ["C059", "serif"], ["P052", "serif"],
  ["Courier New", "mono"], ["Courier", "mono"], ["Consolas", "mono"], ["Liberation Mono", "mono"], ["Cousine", "mono"],
  ["DejaVu Sans Mono", "mono"], ["Noto Sans Mono", "mono"], ["Nimbus Mono PS", "mono"],
];
const compact = (s: string): string => s.toLowerCase().replace(/[\s_-]+/g, "");
const KNOWN_BY_KEY: ReadonlyMap<string, readonly [string, FontGenre]> = new Map(KNOWN.map((k) => [compact(k[0]), k]));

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
