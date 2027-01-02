/**
 * Contenu d'un élément (OU3) : contrôlé quand il vient d'une sauvegarde, qui peut venir de n'importe qui, et renommé quand il change
 * de place. Mêmes règles que l'application à la lecture : un contenu qu'elle ignorerait n'est jamais écrit.
 */
import { imageSource } from "../backgrounds/image-source";
import { parseBackground, probeImage } from "../app/my-backgrounds";
import { DIE_NAME_MAX, readDie } from "../app/my-dice";
import { textTooDeep } from "../json-depth";
import { sniffImage } from "../platform/image-import";
import { profileFromText } from "../profile-file";
import { WEB_SITES_KEY } from "../device-settings";
import { siteHostOf } from "../web/web-sites";
import { serializeProfile } from "../toolbar";
import { SAVED_SETTINGS } from "./inventory";
import type { EnvElement, EnvFile, EnvKind } from "./place";

// vocabulaire : fins de noms de fichiers et types techniques, jamais montrés
export const [JSON_END, PROFILE_END, ITEM_END, THUMB_END] = [".json", ".rbprofile", ".rbitem", ".thumb.png"];
export const ITEM_ENDS: readonly string[] = [ITEM_END, `${ITEM_END}${JSON_END}`, `${ITEM_END}.png`];
const IMAGE_END = /^\.[a-z0-9]{1,5}$/;
/** Les réglages sont seuls de leur sorte : un seul identifiant possible. */
export const SETTINGS_ID = "reglages";
const SETTINGS = { format: "roomboard-settings", schema: 1 };
const MIB = 1024 * 1024;
const [TEXT_MAX, DIE_MAX, THUMB_MAX, CONTENT_MAX, VALUE_MAX] = [MIB, 8 * MIB, 8 * MIB, 256 * MIB, 100_000];
const DIE_IMAGES: Readonly<Record<string, string>> = { "image/png": "png", "image/webp": "webp", "image/jpeg": "jpeg" };

export const allowedEnd = (kind: EnvKind, end: string): boolean =>
  kind === "resource" ? ITEM_ENDS.includes(end)
  : kind === "background" ? end === THUMB_END || IMAGE_END.test(end)
  : end === (kind === "profile" ? PROFILE_END : JSON_END);

// vocabulaire : type technique, jamais montré
const JSON_MIME = "application/json";
export const jsonBlob = (v: unknown, indent?: number): Blob => new Blob([JSON.stringify(v, null, indent)], { type: JSON_MIME });
export const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const typed = (b: Blob, type: string): Blob => (b.type === type ? b : new Blob([b], { type }));
export async function record(b: Blob, max = TEXT_MAX): Promise<Record<string, unknown> | null> {
  if (b.size > max) return null;
  const text = await b.text();
  if (textTooDeep(text)) return null;
  try {
    const v: unknown = JSON.parse(text);
    return isRecord(v) ? v : null;
  } catch {
    return null;
  }
}
const kindOfImage = async (b: Blob, name: string): Promise<string | null> => sniffImage(new Uint8Array(await b.slice(0, 4096).arrayBuffer()), name);
const thumbnail = async (b: Blob | undefined): Promise<Blob | null> => (b !== undefined && b.size <= THUMB_MAX && (await kindOfImage(b, "")) === "png" ? typed(b, "image/png") : null);

export type SettingValues = Readonly<Record<string, string>>;
export const settingsFile = (values: SettingValues): EnvFile => ({ suffix: JSON_END, data: jsonBlob({ ...SETTINGS, values }) });
/** Réglages connus et lisibles seulement, dans l'ordre de l'inventaire : ce que l'application en montrerait. */
export function knownSettings(given: Readonly<Record<string, unknown>>): SettingValues {
  const out: Record<string, string> = {};
  for (const k of SAVED_SETTINGS) {
    const x = Object.hasOwn(given, k) ? given[k] : undefined;
    if (typeof x !== "string" || x.length > VALUE_MAX || textTooDeep(x)) continue;
    const kept = k === WEB_SITES_KEY ? sites(x) : x;
    if (kept !== null) out[k] = kept;
  }
  return out;
}
/** null : ce n'est pas un fichier de réglages. */
export async function settingsOf(files: readonly EnvFile[]): Promise<SettingValues | null> {
  const v = files.length === 1 ? await record(files[0]!.data) : null;
  return v === null || v["format"] !== SETTINGS.format || v["schema"] !== SETTINGS.schema || !isRecord(v["values"]) ? null : knownSettings(v["values"]);
}
function sites(raw: string): string | null {
  try {
    const l: unknown = JSON.parse(raw);
    const hosts = Array.isArray(l) ? l.flatMap((s) => (typeof s === "string" ? (siteHostOf(s) ?? []) : [])) : [];
    return hosts.length === 0 ? null : JSON.stringify(hosts);
  } catch {
    return null;
  }
}

/** Fichiers à écrire, ou null : contenu refusé. */
export async function checked(e: EnvElement, files: readonly EnvFile[]): Promise<readonly EnvFile[] | null> {
  const at = new Map(files.map((f) => [f.suffix, f.data]));
  if (e.kind === "settings") {
    const values = await settingsOf(files);
    return values === null ? null : [settingsFile(values)];
  }
  if (e.kind === "profile") {
    const data = at.get(PROFILE_END);
    if (data === undefined || data.size > TEXT_MAX) return null;
    const r = profileFromText(await data.text());
    return "errors" in r || r.profile.id !== e.id ? null : [{ suffix: PROFILE_END, data }];
  }
  if (e.kind === "die") {
    const data = at.get(JSON_END);
    if (data === undefined || (await record(data, DIE_MAX)) === null) return null;
    const die = readDie(e.id, 1, await data.text());
    if (die === null) return null;
    for (const f of die.draft.faces)
      if (f?.type === "image" && (await kindOfImage(f.picture.blob, "")) !== (DIE_IMAGES[f.picture.blob.type] ?? "")) return null;
    return [{ suffix: JSON_END, data: typed(data, JSON_MIME) }];
  }
  if (e.kind === "resource") {
    const item = at.get(ITEM_END);
    if (item === undefined || item.size > CONTENT_MAX) return null;
    const about = at.get(ITEM_ENDS[1]!);
    const thumb = await thumbnail(at.get(ITEM_ENDS[2]!));
    return [
      { suffix: ITEM_END, data: typed(item, "application/x-roomboard-item") },
      ...(about !== undefined && (await record(about)) !== null ? [{ suffix: ITEM_ENDS[1]!, data: typed(about, JSON_MIME) }] : []),
      ...(thumb === null ? [] : [{ suffix: ITEM_ENDS[2]!, data: thumb }]),
    ];
  }
  const about = at.get(JSON_END);
  if (about === undefined || (await record(about)) === null) return null;
  const b = parseBackground(`${e.id}${JSON_END}`, await about.text());
  if (b === null) return null;
  const out: EnvFile[] = [];
  if (b.image !== null) {
    const suffix = b.image.file.slice(e.id.length);
    const data = at.get(suffix);
    if (data === undefined || !IMAGE_END.test(suffix) || data.size > CONTENT_MAX) return null;
    const blob = typed(data, b.image.mime);
    const probed = await probeImage(blob, b.image.file);
    if (probed === null || probed.mime !== b.image.mime || imageSource(blob, b.image.file, probed) === null) return null;
    out.push({ suffix, data: blob });
  }
  const thumb = await thumbnail(at.get(THUMB_END));
  if (thumb !== null) out.push({ suffix: THUMB_END, data: thumb });
  return [...out, { suffix: JSON_END, data: typed(about, JSON_MIME) }];
}

/** Le contenu sous l'identifiant et le nom de `to` ; inchangé à l'octet près s'ils ne changent pas. */
export async function renamed(to: EnvElement, files: readonly EnvFile[], builtin: (id: string) => boolean): Promise<readonly EnvFile[]> {
  return Promise.all(files.map(async (f): Promise<EnvFile> => {
    if (f.suffix === PROFILE_END) {
      const r = profileFromText(await f.data.text());
      if ("errors" in r || (r.profile.id === to.id && r.profile.label === to.name)) return f;
      const basedOn = r.profile.basedOn ?? (builtin(r.profile.id) ? r.profile.id : undefined);
      return { ...f, data: jsonBlob(serializeProfile({ ...r.profile, id: to.id, label: to.name, ...(basedOn === undefined ? {} : { basedOn }) }), 2) };
    }
    if (to.kind === "settings" || (f.suffix !== JSON_END && f.suffix !== ITEM_ENDS[1])) return f;
    const v = await record(f.data, DIE_MAX);
    if (v === null) return f;
    const image = to.kind === "background" && isRecord(v["image"]) ? v["image"] : null;
    const file = image === null ? null : `${to.id}${String(image["file"]).slice(String(image["file"]).lastIndexOf("."))}`;
    if (v["name"] === to.name && (image === null || image["file"] === file)) return f;
    return { ...f, data: jsonBlob({ ...v, name: to.name, ...(image === null ? {} : { image: { ...image, file } }) }, to.kind === "die" ? undefined : 2) };
  }));
}

// Interdits dans un nom sous Windows ; un point ou un espace final y disparaît, et ces noms y désignent des appareils.
const RESERVED = /^(con|prn|aux|nul|com\d|lpt\d)(?=\.|$)/i;
/** Identifiant écrivable partout. Rien n'est raccourci : deux noms longs restent deux noms. */
export const portable = (id: string): string =>
  id.split("/").map((s) => s.replace(/[\\:*?"<>|\u0000-\u001f]/g, "_").replace(/^\./, "_").replace(/[. ]$/, "_").replace(RESERVED, "_$1")).join("/");

/** « Fractions (2) » ; le début d'un nom trop long se raccourcit, jamais ce qui distingue deux éléments. */
export function numberedName(e: EnvElement, n: number): string {
  const tail = ` (${n})`;
  return e.kind === "die" ? `${[...e.name].slice(0, DIE_NAME_MAX - tail.length).join("").trimEnd()}${tail}` : `${e.name}${tail}`;
}
