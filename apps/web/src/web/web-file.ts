// Contenu d'un élément web enregistré dans un PNG `iTXt` (schéma v1, DA-6). Aucun DOM, aucun moteur : la CLI l'importe.
import { ITXT_MAX, readPngText } from "../platform/png-text";

export const WEB_KEY = "roomboard-web";
export const PAGE_ASSET_NAME = "page-web.png";
export const CODE_ASSET_NAME = "bloc-de-code.png";
export const WEB_ITXT_MAX = ITXT_MAX;
export const CODE_MAX = 262_144;
export const SETTINGS_MAX = 1_048_576;
export const TITLE_MAX = 200;
export const URL_MAX = 2048;

export type WebPage = { v: 1; type: "page"; url: string; title: string; card?: true; mark?: string };
export type Column = { name: string; kind: "texte" | "image" | "nombre" | "choix"; choices?: string[] };
export type Row = Record<string, string | number>;
export type Setting =
  | { name: string; kind: "texte"; value: string }
  | { name: string; kind: "nombre"; value: number }
  | { name: string; kind: "image"; value: string }
  | { name: string; kind: "liste"; value: string[] }
  | { name: string; kind: "lignes"; columns: Column[]; max?: number; value: Row[] };
export type CodeBlock = { v: 1; type: "code"; html: string; css: string; js: string; settings: Setting[]; mark?: string };
export type WebContent = WebPage | CodeBlock;
export type SettingValue = string | number | string[] | Row[];

const IMAGE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]*={0,2}$/;
const NAME = /^[\p{L}\p{N}_]{1,40}$/u;
export const MARK = /^[0-9a-f]{64}$/;
const IMAGE_MAX = 262_144;
const bad = (): never => { throw new Error("web"); };
const isRec = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown, max: number): string => (typeof v === "string" && [...v].length <= max ? v : bad());
const only = (o: Record<string, unknown>, keys: readonly string[]): void => { if (Object.keys(o).some((k) => !keys.includes(k))) bad(); };

function image(v: unknown): string {
  const s = str(v, IMAGE_MAX);
  return IMAGE.test(s) ? s : bad();
}
function column(raw: unknown): Column {
  if (!isRec(raw)) return bad();
  only(raw, ["name", "kind", "choices"]);
  const name = typeof raw.name === "string" && NAME.test(raw.name) ? raw.name : bad();
  const kind = raw.kind;
  if (kind !== "texte" && kind !== "image" && kind !== "nombre" && kind !== "choix") return bad();
  if (kind === "choix") {
    const ch = raw.choices;
    if (!Array.isArray(ch) || ch.length < 1 || ch.length > 20) return bad();
    return { name, kind, choices: ch.map((c) => str(c, 100)) };
  }
  if (raw.choices !== undefined) return bad();
  return { name, kind };
}
function row(raw: unknown, cols: readonly Column[]): Row {
  if (!isRec(raw)) return bad();
  const out: Row = {};
  for (const k of Object.keys(raw)) if (!cols.some((c) => c.name === k)) bad();
  for (const c of cols) {
    const v = raw[c.name];
    if (v === undefined) continue;
    if (c.kind === "texte") out[c.name] = str(v, 500);
    else if (c.kind === "image") out[c.name] = image(v);
    else if (c.kind === "nombre") out[c.name] = typeof v === "number" && Number.isFinite(v) ? v : bad();
    else out[c.name] = typeof v === "string" && c.choices!.includes(v) ? v : bad();
  }
  return out;
}
function setting(raw: unknown): Setting {
  if (!isRec(raw)) return bad();
  const name = typeof raw.name === "string" && NAME.test(raw.name) ? raw.name : bad();
  switch (raw.kind) {
    case "texte": only(raw, ["name", "kind", "value"]); return { name, kind: "texte", value: str(raw.value, 2000) };
    case "nombre": only(raw, ["name", "kind", "value"]); return { name, kind: "nombre", value: typeof raw.value === "number" && Number.isFinite(raw.value) ? raw.value : bad() };
    case "image": only(raw, ["name", "kind", "value"]); return { name, kind: "image", value: image(raw.value) };
    case "liste": {
      only(raw, ["name", "kind", "value"]);
      const v = raw.value;
      if (!Array.isArray(v) || v.length > 50) return bad();
      return { name, kind: "liste", value: v.map((x) => str(x, 200)) };
    }
    case "lignes": {
      only(raw, ["name", "kind", "columns", "max", "value"]);
      const cs = raw.columns;
      if (!Array.isArray(cs) || cs.length < 1 || cs.length > 8) return bad();
      const columns = cs.map(column);
      if (new Set(columns.map((c) => c.name)).size !== columns.length) return bad();
      let max: number | undefined;
      if (raw.max !== undefined) max = typeof raw.max === "number" && Number.isInteger(raw.max) && raw.max >= 1 && raw.max <= 100 ? raw.max : bad();
      const v = raw.value;
      if (!Array.isArray(v) || v.length > (max ?? 12)) return bad();
      return max === undefined ? { name, kind: "lignes", columns, value: v.map((r) => row(r, columns)) } : { name, kind: "lignes", columns, max, value: v.map((r) => row(r, columns)) };
    }
    default: return bad();
  }
}
function mark(raw: Record<string, unknown>): { mark?: string } {
  if (raw.mark === undefined) return {};
  return typeof raw.mark === "string" && MARK.test(raw.mark) ? { mark: raw.mark } : bad();
}
export function normalize(raw: unknown): WebContent {
  if (!isRec(raw) || raw.v !== 1) return bad();
  if (raw.type === "page") {
    only(raw, ["v", "type", "url", "title", "card", "mark"]);
    const url = str(raw.url, URL_MAX);
    let u: URL;
    try { u = new URL(url); } catch { return bad(); }
    if (u.protocol !== "https:" || u.href !== url || u.username !== "" || u.password !== "") bad();
    if (raw.card !== undefined && raw.card !== true) bad();
    return { v: 1, type: "page", url, title: str(raw.title, TITLE_MAX), ...(raw.card === true ? { card: true as const } : {}), ...mark(raw) };
  }
  if (raw.type === "code") {
    // vocabulaire : nom de fichier ou type technique, jamais montré
    only(raw, ["v", "type", "html", "css", "js", "settings", "mark"]);
    const html = str(raw.html, CODE_MAX), css = str(raw.css, CODE_MAX), js = str(raw.js, CODE_MAX);
    if (new TextEncoder().encode(html + css + js).length > CODE_MAX) bad();
    if (!Array.isArray(raw.settings) || raw.settings.length > 32) return bad();
    const settings = raw.settings.map(setting);
    if (new Set(settings.map((s) => s.name)).size !== settings.length) bad();
    if (new TextEncoder().encode(JSON.stringify(settings)).length > SETTINGS_MAX) bad();
    return { v: 1, type: "code", html, css, js, settings, ...mark(raw) };
  }
  return bad();
}

/** Texte enregistré ; lève si une borne est dépassée. */
export function encodeWeb(c: WebContent): string {
  const text = JSON.stringify(normalize(c));
  if (new TextEncoder().encode(text).length > WEB_ITXT_MAX) bad();
  return text;
}
export function decodeWeb(text: string): WebContent | null {
  if (text.length > WEB_ITXT_MAX) return null;
  try { return normalize(JSON.parse(text)); } catch { return null; }
}
export const isWebAssetName = (name: string): boolean => name === PAGE_ASSET_NAME || name === CODE_ASSET_NAME;
export function readWebAsset(png: Uint8Array, name: string): WebContent | null {
  if (!isWebAssetName(name)) return null;
  const t = readPngText(png, WEB_KEY);
  return t === null ? null : decodeWeb(t);
}
export function settingValues(b: CodeBlock): Record<string, SettingValue> {
  return Object.fromEntries(b.settings.map((s) => [s.name, s.value]));
}
/** Longueur lue d'un titre, balises comprises. */
const TITLE_SOURCE_MAX = 4000;
const clean = (s: string): string => [...s.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim()].slice(0, TITLE_MAX).join("");
/** Texte entre la première balise ouvrante trouvée par `open` et la fermeture qui la suit à moins de `TITLE_SOURCE_MAX`
 *  caractères ; vide sinon. Aucun retour arrière sur tout le HTML : un bloc reçu ne fige pas la page (OS10, H18). */
function inside(html: string, open: RegExp, close: RegExp): string {
  const m = open.exec(html);
  if (m === null) return "";
  const from = m.index + m[0].length;
  const source = html.slice(from, from + TITLE_SOURCE_MAX);
  const end = source.search(close);
  return end < 0 ? "" : clean(source.slice(0, end));
}
/** `<title>`, sinon premier `<h1>`, sinon « Bloc de code » ; lecture par expression, sans DOM. */
export function blockTitle(b: CodeBlock): string {
  return inside(b.html, /<title[^<>]*>/i, /<\/title>/i) || inside(b.html, /<h1[^<>]*>/i, /<\/h1>/i) || "Bloc de code";
}
