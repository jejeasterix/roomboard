/**
 * OI9 : polices d'un document Word, lues avant la conversion par LibreOffice (décision du canal RoomBoard, 30/11) :
 * LibreOffice remplace une police absente avant le PDF, qui ne dit plus rien de la police demandée. On lit donc le
 * `.docx` lui-même (`word/document.xml`, en-têtes et pieds, `word/styles.xml` pour les styles employés, thème pour
 * `asciiTheme`), on compare à `available`, et chaque police absente donne « Police … absente : remplacée par … ». La
 * police prise par LibreOffice est nommée quand le PDF (`/BaseFont`) en contient un équivalent de même largeur ; sinon
 * « une police proche ». Pur, aucun DOM (page et CLI).
 */
import { strFromU8, unzipSync } from "fflate";
import { cleanFamily, FONT_EQUIVALENTS, fontKey as key, fontReplacedMessage, isKnownFamily, pdfFontFamily } from "../core/fonts";

/** Parties lues, 64 Mio décompressés au plus (au-delà : les parties suivantes sont laissées, aucun avis plutôt qu'un
 *  document bloqué) ; entrée stockée dont les deux tailles diffèrent : laissée (ZIP malformé, comme `unzipEntries`). */
const PARTS = /^word\/(?:document|styles|header\d*|footer\d*|theme\/theme1)\.xml$/;
const MAX_BYTES = 64 * 1024 * 1024;

const ENTITIES: Readonly<Record<string, string>> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const unescape = (s: string): string =>
  s.replace(/&(?:(amp|lt|gt|quot|apos)|#x([0-9a-fA-F]+)|#([0-9]+));/g, (_, e: string | undefined, hex: string | undefined, dec: string | undefined) =>
    e !== undefined ? (ENTITIES[e] ?? "") : codePoint(parseInt(hex ?? dec ?? "0", hex !== undefined ? 16 : 10)),
  );
/** Entité numérique hors d'Unicode (XML invalide) : rien, plutôt qu'une erreur qui ferait perdre tous les avis. */
function codePoint(n: number): string {
  return n <= 0x10ffff ? String.fromCodePoint(n) : "";
}
/** Valeur d'attribut, guillemets doubles ou simples. */
const attr = (tag: string, name: string): string | null => {
  const m = new RegExp(`\\s${name}=(?:"([^"]*)"|'([^']*)')`).exec(tag);
  return m === null ? null : unescape(m[1] ?? m[2] ?? "");
};
/** Balises ouvrantes `<name …>` avec leur fin. OR90 (W2-7) : lecture par `indexOf`, linéaire même si une balise n'est
 *  jamais fermée (une expression régulière repartirait de chaque ouverture jusqu'à la fin du texte). */
function openings(xml: string, name: string): { tag: string; end: number }[] {
  const out: { tag: string; end: number }[] = [];
  const start = `<${name}`;
  for (let i = xml.indexOf(start); i !== -1; ) {
    // Nom prolongé (`<w:styles`) : écarté avant de chercher `>`, sinon sa répétition est quadratique.
    if (/\w/.test(xml[i + start.length] ?? "")) {
      i = xml.indexOf(start, i + 1);
      continue;
    }
    const gt = xml.indexOf(">", i);
    if (gt === -1) break;
    out.push({ tag: xml.slice(i, gt + 1), end: gt + 1 });
    i = xml.indexOf(start, gt + 1);
  }
  return out;
}
const tags = (xml: string, name: string): string[] => openings(xml, name).map((o) => o.tag);
/** Éléments `<name …>contenu</name>` ; s'arrête au premier sans fin. */
function elements(xml: string, name: string): { open: string; body: string }[] {
  const out: { open: string; body: string }[] = [];
  const close = `</${name}>`;
  let done = 0;
  for (const o of openings(xml, name)) {
    if (o.end <= done) continue;
    const at = xml.indexOf(close, o.end);
    if (at === -1) break;
    out.push({ open: o.tag, body: xml.slice(o.end, at) });
    done = at + close.length;
  }
  return out;
}

/** Police latine d'un `w:rFonts` : la police du thème d'abord (`w:asciiTheme`, ECMA-376 : elle passe avant `w:ascii`),
 *  puis `w:ascii`, puis `w:hAnsi`. */
function runFont(tag: string, theme: { major: string | null; minor: string | null }): string | null {
  const t = attr(tag, "w:asciiTheme") ?? attr(tag, "w:hAnsiTheme");
  const themed = t === null ? null : t.startsWith("major") ? theme.major : t.startsWith("minor") ? theme.minor : null;
  if (themed !== null) return themed;
  const direct = attr(tag, "w:ascii") ?? attr(tag, "w:hAnsi");
  return direct !== null && cleanFamily(direct) !== "" ? cleanFamily(direct) : null;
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
  const defaults = elements(styles, "w:docDefaults")[0]?.body ?? "";
  for (const t of tags(defaults, "w:rFonts")) add(runFont(t, theme));
  const byId = new Map<string, { font: string | null; basedOn: string | null }>();
  for (const { open, body } of elements(styles, "w:style")) {
    const id = attr(open, "w:styleId");
    if (id === null) continue;
    if (["1", "true", "on"].includes(attr(open, "w:default") ?? "")) used.add(id);
    const font = tags(body, "w:rFonts")[0];
    const based = tags(body, "w:basedOn")[0];
    byId.set(id, { font: font === undefined ? null : runFont(font, theme), basedOn: based === undefined ? null : attr(based, "w:val") });
  }
  // Chaînes `basedOn` : un style revu (chaîne déjà lue, ou cycle) arrête la marche.
  const walked = new Set<string>();
  for (const id of used) {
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

/** Noms des polices d'un PDF (`/BaseFont`, préfixe de sous-ensemble `ABCDEF+` retiré, `#xx` décodés), sans doublon :
 *  `Calibri-Light`, `LiberationSerif-Bold`. Les octets sont cherchés tels quels : seuls les 160 octets après chaque
 *  `/BaseFont` sont décodés (PDF de 100 Mio au plus, O14). */
export function pdfFontNames(pdf: Uint8Array): string[] {
  const out = new Set<string>();
  for (let i = pdf.indexOf(BASE_FONT[0]!); i !== -1; i = pdf.indexOf(BASE_FONT[0]!, i + 1)) {
    if (!BASE_FONT.every((b, k) => pdf[i + k] === b)) continue;
    const m = /^\/BaseFont\s*\/([^\s/[\]<>()%]+)/.exec(LATIN1.decode(pdf.subarray(i, i + 160)));
    if (m === null) continue;
    const name = (m[1] ?? "").replace(/#([0-9a-fA-F]{2})/g, (_, h: string) => String.fromCharCode(parseInt(h, 16))).replace(/^[A-Z]{6}\+/, "");
    if (name !== "") out.add(name);
  }
  return [...out];
}

/** OI9 : « … remplacée par une police proche. » quand la police prise par LibreOffice ne se lit pas. */
function wordFontMessage(from: string, to: string | null, same: boolean): string {
  return to === null ? `Police ${from} absente : remplacée par une police proche.` : fontReplacedMessage(from, to, same);
}

const EQUIVALENTS_BY_KEY: ReadonlyMap<string, readonly string[]> = new Map([...FONT_EQUIVALENTS].map(([k, v]) => [key(k), v]));

/**
 * Une ligne par police demandée ni disponible ni embarquée dans le PDF (`inPdf` : noms de `pdfFontNames`). Embarquée :
 * nom entier (`Calibri-Light` = Calibri Light) ou famille (`LiberationSerif-Bold` = Liberation Serif). Remplaçante dite
 * seulement quand elle est sûre : équivalent de même largeur du nom exact (jamais d'`Arial Black` vers Arial) ; sinon
 * « une police proche » (relecture : la seule police du PDF non demandée peut être une puce de `numbering.xml`, jamais
 * lu, ou une face d'une police demandée : la nommer mentait).
 */
export function wordFontLines(requested: readonly string[], inPdf: readonly string[], available: (f: string) => boolean): string[] {
  const families = new Map<string, string>();
  const embedded = new Set<string>();
  for (const n of inPdf) {
    const family = pdfFontFamily(n).family;
    embedded.add(key(n)).add(key(family));
    if (!families.has(key(family))) families.set(key(family), family);
  }
  const lines: string[] = [];
  for (const from of requested) {
    if (available(from) || embedded.has(key(from))) continue;
    const same = (EQUIVALENTS_BY_KEY.get(key(from)) ?? []).map((e) => families.get(key(e))).find((e) => e !== undefined);
    if (same !== undefined) lines.push(wordFontMessage(from, same, true));
    else lines.push(wordFontMessage(from, null, false));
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
  return wordFontLines(requested, pdfFontNames(new Uint8Array(await pdf.arrayBuffer())), available);
}

/** OI9, règle prudente : la liste des polices de la machine ne se lit pas (page web : sonde par nom seulement, non
 *  vérifiée hors Chromium ; CLI sans `fc-list`). Disponible = police de la liste des polices courantes (`KNOWN` de
 *  `fonts.ts`) ET dite présente par `probe` ; toute autre police donne un avis, même installée. */
export const prudentFontAvailable =
  (probe: (f: string) => boolean = () => true) =>
  (f: string): boolean =>
    isKnownFamily(f) && probe(f);
