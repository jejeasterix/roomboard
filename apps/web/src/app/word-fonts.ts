/**
 * OI9 : polices d'un document Word, lues avant la conversion par LibreOffice (décision du canal RoomBoard, 30/11) :
 * LibreOffice remplace une police absente avant le PDF, qui ne dit plus rien de la police demandée. On lit donc le
 * `.docx` lui-même (`word/document.xml`, en-têtes et pieds, `word/styles.xml` pour les styles employés, thème pour
 * `asciiTheme`), on compare à `available`, et chaque police absente donne « Police … absente : remplacée par … ». La
 * police prise par LibreOffice se lit dans le PDF (`/BaseFont`) quand elle est sûre : équivalent de même largeur, ou
 * seule police du PDF que le document ne demande pas ; sinon « une police proche ». Pur, aucun DOM (page et CLI).
 */
import { strFromU8, unzipSync } from "fflate";
import { cleanFamily, FONT_EQUIVALENTS, fontKey as key, fontReplacedMessage, isKnownFamily, pdfFontFamily } from "../core/fonts";

/** Parties lues, 64 Mio décompressés au plus (au-delà : les parties suivantes sont laissées, aucun avis plutôt qu'un
 *  document bloqué) ; entrée stockée dont les deux tailles diffèrent : laissée (ZIP malformé, comme `unzipEntries`). */
const PARTS = /^word\/(?:document|styles|header\d*|footer\d*|theme\/theme1)\.xml$/;
const MAX_BYTES = 64 * 1024 * 1024;

const ENTITIES: Readonly<Record<string, string>> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const unescape = (s: string): string => s.replace(/&(amp|lt|gt|quot|apos);/g, (_, e: string) => ENTITIES[e] ?? "");
const attr = (tag: string, name: string): string | null => {
  const m = new RegExp(`\\s${name}="([^"]*)"`).exec(tag);
  return m === null ? null : unescape(m[1] ?? "");
};
const tags = (xml: string, name: string): string[] => xml.match(new RegExp(`<${name}\\b[^>]*>`, "g")) ?? [];

/** Police latine d'un `w:rFonts` : `w:ascii`, sinon `w:hAnsi`, sinon la police du thème (`minorHAnsi`, `majorHAnsi`…). */
function runFont(tag: string, theme: { major: string | null; minor: string | null }): string | null {
  const direct = attr(tag, "w:ascii") ?? attr(tag, "w:hAnsi");
  if (direct !== null && cleanFamily(direct) !== "") return cleanFamily(direct);
  const t = attr(tag, "w:asciiTheme") ?? attr(tag, "w:hAnsiTheme");
  if (t === null) return null;
  return t.startsWith("major") ? theme.major : t.startsWith("minor") ? theme.minor : null;
}

/** Polices latines employées par un `.docx`, dans l'ordre de lecture, sans doublon (casse et blancs ignorés). */
export function docxFonts(docx: Uint8Array): string[] {
  let total = 0;
  const files = unzipSync(docx, {
    filter: (f) => {
      if (!PARTS.test(f.name) || (f.compression === 0 && f.size !== f.originalSize)) return false;
      total += Math.max(f.size, f.originalSize);
      return total <= MAX_BYTES;
    },
  });
  const text = (name: string): string => {
    const b = files[name];
    return b === undefined ? "" : strFromU8(b);
  };
  const themeXml = text("word/theme/theme1.xml");
  const latin = (which: string): string | null => {
    const m = new RegExp(`<a:${which}Font>\\s*<a:latin\\b[^>]*typeface="([^"]*)"`).exec(themeXml);
    return m === null || m[1] === "" ? null : unescape(m[1] ?? "");
  };
  const theme = { major: latin("major"), minor: latin("minor") };
  const out: string[] = [];
  const seen = new Set<string>();
  const add = (f: string | null): void => {
    if (f === null || seen.has(key(f))) return;
    seen.add(key(f));
    out.push(f);
  };
  const content = Object.keys(files)
    .filter((n) => !n.endsWith("styles.xml") && !n.includes("theme"))
    .sort()
    .map(text);
  const used = new Set<string>();
  for (const xml of content) {
    for (const t of tags(xml, "w:rFonts")) add(runFont(t, theme));
    for (const t of [...tags(xml, "w:pStyle"), ...tags(xml, "w:rStyle"), ...tags(xml, "w:tblStyle")]) {
      const v = attr(t, "w:val");
      if (v !== null) used.add(v);
    }
  }
  const styles = text("word/styles.xml");
  const defaults = /<w:docDefaults>([\s\S]*?)<\/w:docDefaults>/.exec(styles)?.[1] ?? "";
  for (const t of tags(defaults, "w:rFonts")) add(runFont(t, theme));
  const byId = new Map<string, { font: string | null; basedOn: string | null }>();
  for (const m of styles.matchAll(/(<w:style\b[^>]*>)([\s\S]*?)<\/w:style>/g)) {
    const [open = "", body = ""] = [m[1], m[2]];
    const id = attr(open, "w:styleId");
    if (id === null) continue;
    if (attr(open, "w:default") === "1") used.add(id);
    const font = tags(body, "w:rFonts")[0];
    const based = tags(body, "w:basedOn")[0];
    byId.set(id, { font: font === undefined ? null : runFont(font, theme), basedOn: based === undefined ? null : attr(based, "w:val") });
  }
  for (const id of used) {
    // Chaîne `basedOn` (bornée : un cycle s'arrête au premier style revu).
    const walked = new Set<string>();
    for (let s: string | null = id; s !== null && !walked.has(s); ) {
      walked.add(s);
      const st = byId.get(s);
      if (st === undefined) break;
      add(st.font);
      s = st.basedOn;
    }
  }
  return out;
}

const BASE_FONT = new TextEncoder().encode("/BaseFont");
const LATIN1 = new TextDecoder("latin1");

/** Familles des polices d'un PDF (`/BaseFont`, préfixe de sous-ensemble retiré), sans doublon. Les octets sont cherchés
 *  tels quels : seuls les 160 octets après chaque `/BaseFont` sont décodés (PDF de 100 Mio au plus, O14). */
export function pdfFontFamilies(pdf: Uint8Array): string[] {
  const out = new Map<string, string>();
  for (let i = pdf.indexOf(BASE_FONT[0]!); i !== -1; i = pdf.indexOf(BASE_FONT[0]!, i + 1)) {
    if (!BASE_FONT.every((b, k) => pdf[i + k] === b)) continue;
    const m = /^\/BaseFont\s*\/([^\s/[\]<>()%]+)/.exec(LATIN1.decode(pdf.subarray(i, i + 160)));
    if (m === null) continue;
    const name = (m[1] ?? "").replace(/#([0-9a-fA-F]{2})/g, (_, h: string) => String.fromCharCode(parseInt(h, 16)));
    const family = pdfFontFamily(name).family;
    if (family !== "" && !out.has(key(family))) out.set(key(family), family);
  }
  return [...out.values()];
}

/** OI9 : « … remplacée par une police proche. » quand la police prise par LibreOffice ne se lit pas. */
function wordFontMessage(from: string, to: string | null, same: boolean): string {
  return to === null ? `Police ${from} absente : remplacée par une police proche.` : fontReplacedMessage(from, to, same);
}

/** Une ligne par police demandée ni disponible ni embarquée dans le PDF. */
export function wordFontLines(requested: readonly string[], inPdf: readonly string[], available: (f: string) => boolean): string[] {
  const pdfKeys = new Map(inPdf.map((f) => [key(f), f]));
  const asked = new Set(requested.map((f) => key(pdfFontFamily(f).family)).concat(requested.map(key)));
  const foreign = inPdf.filter((f) => !asked.has(key(f)));
  const lines: string[] = [];
  for (const from of requested) {
    if (available(from) || pdfKeys.has(key(from))) continue;
    const known = pdfFontFamily(from).family;
    const same = (FONT_EQUIVALENTS.get(known) ?? []).map((e) => pdfKeys.get(key(e))).find((e) => e !== undefined);
    if (same !== undefined) lines.push(wordFontMessage(from, same, true));
    else lines.push(wordFontMessage(from, foreign.length === 1 ? (foreign[0] ?? null) : null, false));
  }
  return lines;
}

/** Avis des polices d'un Word converti : lecture du `.docx` et du PDF ; un `.docx` illisible ne donne aucun avis. */
export async function wordFontNotices(original: Blob, pdf: Blob, available: (f: string) => boolean): Promise<string[]> {
  let requested: string[];
  try {
    requested = docxFonts(new Uint8Array(await original.arrayBuffer()));
  } catch (e) {
    console.warn(`polices du document Word non lues : ${e instanceof Error ? e.message : String(e)}`);
    return [];
  }
  // Le PDF n'est lu que si une police manque.
  if (requested.every(available)) return [];
  return wordFontLines(requested, pdfFontFamilies(new Uint8Array(await pdf.arrayBuffer())), available);
}

/** OI9, règle prudente : la liste des polices de la machine ne se lit pas (page web : sonde par nom seulement, non
 *  vérifiée hors Chromium ; CLI sans `fc-list`). Disponible = police de la liste des polices courantes (`KNOWN` de
 *  `fonts.ts`) ET dite présente par `probe` ; toute autre police donne un avis, même installée. */
export const prudentFontAvailable =
  (probe: (f: string) => boolean = () => true) =>
  (f: string): boolean =>
    isKnownFamily(f) && probe(f);
