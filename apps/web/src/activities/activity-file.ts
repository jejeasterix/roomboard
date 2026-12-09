// Activité enregistrée dans le bloc `iTXt` `roomboard-activite` d'une image `activite.png` (DA-6). Jamais de code : le
// bloc ne porte que `{ v, type, modele, version, settings }`. Aucun DOM, aucun moteur : la CLI l'importe.
import { ITXT_MAX, readPngText } from "../platform/png-text";
import { normalize, type Row, type Setting, type SettingValue } from "../web/web-file";
import { CATALOG, canUpgrade, emptySettings, modelOf, settingsFit, upgradeSettings, type Catalog, type ModelId } from "./catalog";

export const ACTIVITY_KEY = "roomboard-activite";
export const ACTIVITY_ASSET_NAME = "activite.png";
export const MODEL_NAME_MAX = 40;
export const VERSION_MAX = 1000;

export type Activity = { v: 1; type: "activite"; modele: ModelId; version: number; settings: Setting[] };
/** Décodage (D4) : `connue`, `inconnue` (type, version ou enveloppe hors liste), ou `null` (illisible). */
export type Decoded = { etat: "connue"; activity: Activity } | { etat: "inconnue"; modele: string; version: number };
/** Ce que l'index des cadres sait d'une activité (DA-5) ; une activité illisible n'a pas d'entrée. */
export type ActivityRef =
  | { etat: "connue"; modele: ModelId; version: number; titre: string; data: Activity; code: boolean }
  | { etat: "inconnue"; modele: string; version: number };
/** Une activité prête de la Bibliothèque (DA-8). */
export interface ReadyActivity { level: string; subject: string; slug: string; keywords: string[]; description: string; activity: Activity }

const KEYS = ["v", "type", "modele", "version", "settings"] as const;
const isRec = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const bad = (): never => { throw new Error("activite"); };

/** Nom lu sans lever : 1 à 40 caractères, sinon « ? ». */
function nameOf(v: unknown): string {
  return typeof v === "string" && v !== "" && [...v].length <= MODEL_NAME_MAX ? v : "?";
}
/** Version lue sans lever : entier 1..1000, sinon 0. */
function versionOf(v: unknown): number {
  return typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= VERSION_MAX ? v : 0;
}

/** Contrôle complet d'une activité d'un type et d'une version de la liste ; réglages portés à la version courante.
 *  Rend un objet neuf, ou null. Ne lève jamais. */
export function checkActivity(raw: unknown, cat: Catalog = CATALOG): Activity | null {
  try {
    if (!isRec(raw)) return null;
    const keys = Object.keys(raw);
    if (keys.length !== KEYS.length || KEYS.some((k) => !keys.includes(k))) return null;
    if (raw.v !== 1 || raw.type !== "activite" || typeof raw.modele !== "string" || typeof raw.version !== "number") return null;
    const m = modelOf(raw.modele, cat);
    if (m === null) return null;
    // Première passe : bornes d'OI69 sur un bloc vide qui porte les réglages (patron `CodeBlockEditor.tsx:37`).
    const block = normalize({ v: 1, type: "code", html: "", css: "", js: "", settings: raw.settings });
    if (block.type !== "code") return null;
    const settings = upgradeSettings(m, raw.version, block.settings, cat);
    // Seconde passe : schéma fermé du type (D7, D8).
    if (settings === null || !settingsFit(m, settings)) return null;
    return { v: 1, type: "activite", modele: m.id, version: m.version, settings };
  } catch {
    return null;
  }
}

/** Texte du bloc → trois issues. Ordre : texte → objet `type: "activite"` → nom et version lus sans lever → type,
 *  version et enveloppe dans la liste ? (sinon `inconnue`) → contrôle complet (sinon `null`). Ne lève jamais. */
export function decodeActivity(text: string, cat: Catalog = CATALOG): Decoded | null {
  if (typeof text !== "string" || text.length > ITXT_MAX) return null;
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { return null; }
  if (!isRec(raw) || raw.type !== "activite") return null;
  const modele = nameOf(raw.modele), version = versionOf(raw.version);
  const m = raw.v === 1 ? modelOf(modele, cat) : null;
  if (m === null || !canUpgrade(m, version, cat)) return { etat: "inconnue", modele, version };
  const activity = checkActivity(raw, cat);
  return activity === null ? null : { etat: "connue", activity };
}

/** Texte enregistré ; lève `Error("activite")` hors liste, hors bornes ou avec une clé en plus (code compris). */
export function encodeActivity(a: Activity, cat: Catalog = CATALOG): string {
  const c = checkActivity(a, cat) ?? bad();
  const text = JSON.stringify({ v: c.v, type: c.type, modele: c.modele, version: c.version, settings: c.settings });
  if (new TextEncoder().encode(text).length > ITXT_MAX) bad();
  return text;
}

export function readActivityAsset(png: Uint8Array, name: string, cat: Catalog = CATALOG): Decoded | null {
  if (name !== ACTIVITY_ASSET_NAME) return null;
  const t = readPngText(png, ACTIVITY_KEY);
  return t === null ? null : decodeActivity(t, cat);
}

export const settingOf = (a: Activity, name: string): Setting | undefined => a.settings.find((s) => s.name === name);
export function activityValues(a: Activity): Record<string, SettingValue> {
  return Object.fromEntries(a.settings.map((s) => [s.name, s.value]));
}
export function textOf(a: Activity, name: string): string {
  const s = settingOf(a, name);
  return s?.kind === "texte" ? s.value : "";
}
export function numberOf(a: Activity, name: string): number {
  const s = settingOf(a, name);
  return s?.kind === "nombre" ? s.value : 0;
}
export const titleOf = (a: Activity): string => textOf(a, "titre");
export function rowsOf(a: Activity): Row[] {
  const s = settingOf(a, "lignes");
  return s?.kind === "lignes" ? s.value : [];
}
/** Activité neuve où le réglage de ce nom est remplacé (ajouté s'il manque). */
export function withSetting(a: Activity, s: Setting): Activity {
  const has = a.settings.some((x) => x.name === s.name);
  return { ...a, settings: has ? a.settings.map((x) => (x.name === s.name ? s : x)) : [...a.settings, s] };
}
/** Activité neuve dont les lignes sont `rows` (colonnes inchangées). */
export function withRows(a: Activity, rows: readonly Row[]): Activity {
  const s = settingOf(a, "lignes");
  return s?.kind === "lignes" ? withSetting(a, { ...s, value: rows.map((r) => ({ ...r })) }) : a;
}
/** Activité vide d'un type de la liste ; lève `Error("activite")` hors liste. */
export function newActivity(modele: ModelId, cat: Catalog = CATALOG): Activity {
  const m = modelOf(modele, cat) ?? bad();
  return { v: 1, type: "activite", modele: m.id, version: m.version, settings: emptySettings(m) };
}
/** Lignes que le jeu montre (DA-6) ; une ligne incomplète reste dans l'éditeur. */
export function playableRows(a: Activity, cat: Catalog = CATALOG): Row[] {
  const m = modelOf(a.modele, cat);
  return m === null ? [] : rowsOf(a).filter((r) => m.playable(r));
}
