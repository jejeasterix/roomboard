// OJ7 : fenêtres ouvertes (le temps, plusieurs exemplaires) enregistrées dans le `.roomboard`, côté page seulement.
// Le cœur Rust n'y change rien : le fichier est un ZIP, une entrée de plus (`fenetres.dat`) s'ajoute après coup ; le
// lecteur du cœur ignore les entrées qu'il ne connaît pas (HK9) : un ancien lecteur ouvre le fichier sans les fenêtres, un
// ancien fichier (sans l'entrée) s'ouvre à l'identique. Ajout à la main (en-tête local + fiche du répertoire central), sans
// recompresser les autres entrées : les images lourdes ne sont ni relues ni copiées deux fois.
import { unzipSync } from "fflate";
import { textTooDeep } from "../json-depth";
import { crc32 } from "../platform/png-encode";
import { newWindowUid, TIME_WINDOWS_MAX } from "./time-windows";
import { MAX_LEFT_MS, MAX_MINUTES, MINUTE_MS } from "../time/countdown";
import { readPlan, totalMs } from "../time/intervals";
import { MAX_ELAPSED_MS, MAX_LAPS } from "../time/stopwatch";
import { TIME_TABS, type TimeTab } from "../time/time-tab";
import type { ClockLook } from "../time/clock-face";
import type { IntervalsSnapshot, TimeSnapshot } from "./time-session";
import type { WindowRect } from "../ui/tool-window";

export const FENETRES_ENTRY = "fenetres.dat"; // contenu JSON ; pas de « .json » dans un texte : le contrôle du vocabulaire le prendrait pour un texte visible
export const FENETRES_VERSION = 1;
/** Plafond de l'entrée lue (64 Kio) : au-delà, le fichier s'ouvre sans fenêtres. */
export const FENETRES_MAX_BYTES = 64 * 1024;
const UID_OK = /^[\w-]{1,64}$/;

export interface TimeWindowSnap { readonly uid: string; readonly tab: TimeTab; readonly rect: WindowRect | null; readonly session: TimeSnapshot }
export interface Fenetres { readonly version: 1; readonly time: readonly TimeWindowSnap[] }

const num = (v: unknown, lo: number, hi: number): number | null => (typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi ? Math.round(v) : null);
const bool = (v: unknown, d: boolean): boolean => (typeof v === "boolean" ? v : d);
const obj = (v: unknown): Record<string, unknown> | null => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : null);

/** OT87 (D12) : abîmée ou hors bornes, la séance par intervalles est écartée seule ; la fenêtre garde le reste. */
function parseIntervals(v: unknown): IntervalsSnapshot | null {
  const o = obj(v);
  const plan = readPlan(o?.plan);
  const elapsedMs = plan === null ? null : num(o?.elapsedMs, 0, totalMs(plan));
  return o === null || plan === null || elapsedMs === null ? null : { shown: bool(o.shown, false), sound: bool(o.sound, true), plan, elapsedMs };
}
function parseSession(v: unknown): TimeSnapshot | null {
  const s = obj(v);
  const c = obj(s?.countdown);
  const w = obj(s?.stopwatch);
  const k = obj(s?.clock);
  const e = obj(s?.ends);
  if (s === null || c === null || w === null || k === null) return null;
  const phase = c.phase === "ready" || c.phase === "paused" || c.phase === "ended" ? c.phase : null;
  const dur = num(c.durationMs, MINUTE_MS, MAX_MINUTES * MINUTE_MS);
  const left = num(c.leftMs, 0, MAX_LEFT_MS);
  const elapsed = num(w.elapsedMs, 0, MAX_ELAPSED_MS);
  const lapsRaw = Array.isArray(w.laps) ? w.laps : null;
  const minutes = num(k.minutes, 0, 719);
  const look: ClockLook | null = k.look === "hands" || k.look === "digits" || k.look === "both" ? k.look : null;
  if (phase === null || dur === null || left === null || elapsed === null || lapsRaw === null || minutes === null || look === null) return null;
  const laps = lapsRaw.slice(0, MAX_LAPS).map((x) => num(x, 0, MAX_ELAPSED_MS));
  if (laps.some((x) => x === null)) return null;
  const intervals = parseIntervals(s.intervals);
  return {
    countdown: { phase, durationMs: dur, leftMs: left },
    stopwatch: { elapsedMs: elapsed, laps: laps as number[] },
    clock: { look, exercise: bool(k.exercise, false), minutes },
    ends: { sound: bool(e?.sound, true), blink: bool(e?.blink, true), nextPage: bool(e?.nextPage, false) },
    ...(intervals === null ? {} : { intervals }),
    ...(typeof s.hourglass === "boolean" ? { hourglass: s.hourglass } : {}),
  };
}
function parseRect(v: unknown): WindowRect | null {
  const r = obj(v);
  if (r === null) return null;
  const x = num(r.x, -100_000, 100_000);
  const y = num(r.y, -100_000, 100_000);
  const w = num(r.w, 1, 100_000);
  const h = num(r.h, 1, 100_000);
  return x === null || y === null || w === null || h === null ? null : { x, y, w, h };
}

export const encodeFenetres = (f: Fenetres): Uint8Array => new TextEncoder().encode(JSON.stringify(f));

/** Lit l'entrée ; tout ce qui est abîmé, d'une version inconnue ou hors bornes est écarté, sans erreur. */
export function decodeFenetres(bytes: Uint8Array): Fenetres | null {
  if (bytes.length > FENETRES_MAX_BYTES) return null;
  let raw: unknown;
  try {
    const text = new TextDecoder().decode(bytes);
    if (textTooDeep(text)) return null;
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  const o = obj(raw);
  if (o === null || o.version !== FENETRES_VERSION || !Array.isArray(o.time)) return null;
  const time: TimeWindowSnap[] = [];
  for (const t of o.time.slice(0, TIME_WINDOWS_MAX)) {
    const w = obj(t);
    const session = parseSession(w?.session);
    const tab = TIME_TABS.find((id) => id === w?.tab);
    if (w === null || session === null || tab === undefined) continue;
    time.push({ uid: typeof w.uid === "string" && UID_OK.test(w.uid) ? w.uid : newWindowUid(), tab, rect: parseRect(w.rect), session });
  }
  return { version: FENETRES_VERSION, time };
}

// --- ZIP : ajout d'une entrée stockée ---
const EOCD = 0x06054b50;
const CEN = 0x02014b50;
interface Directory { readonly entries: number; readonly size: number; readonly offset: number; readonly end: number }
function directoryOf(z: Uint8Array): Directory | null {
  if (z.length < 22) return null;
  const v = new DataView(z.buffer, z.byteOffset, z.byteLength);
  for (let i = z.length - 22; i >= Math.max(0, z.length - 22 - 0xffff); i--) {
    if (v.getUint32(i, true) !== EOCD) continue;
    const entries = v.getUint16(i + 10, true);
    const size = v.getUint32(i + 12, true);
    const offset = v.getUint32(i + 16, true);
    if (entries === 0xffff || size === 0xffffffff || offset === 0xffffffff) return null; // ZIP64 : laissé tel quel
    if (offset + size > i) return null;
    return { entries, size, offset, end: i };
  }
  return null;
}

/** ZIP + une entrée stockée `name` (remplace celle de même nom). Octets rendus tels quels si ce n'est pas un ZIP simple. */
export function appendZipEntry(zip: Uint8Array, name: string, data: Uint8Array): Uint8Array {
  const dir = directoryOf(zip);
  if (dir === null || data.length >= 0xffffffff) return zip;
  const nameBytes = new TextEncoder().encode(name);
  const v = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  const kept: Uint8Array[] = [];
  let p = dir.offset;
  for (let n = 0; n < dir.entries; n++) {
    if (p + 46 > dir.offset + dir.size || v.getUint32(p, true) !== CEN) return zip;
    const nl = v.getUint16(p + 28, true);
    const len = 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    if (p + len > dir.offset + dir.size) return zip;
    const same = nl === nameBytes.length && nameBytes.every((b, i) => zip[p + 46 + i] === b);
    if (!same) kept.push(zip.subarray(p, p + len));
    p += len;
  }
  const crc = crc32(data);
  const local = new Uint8Array(30 + nameBytes.length + data.length);
  const lv = new DataView(local.buffer);
  lv.setUint32(0, 0x04034b50, true);
  lv.setUint16(4, 20, true);
  lv.setUint16(10, 0, true);
  lv.setUint16(12, 0x21, true); // 1er janvier 1980, comme le cœur (dates fixes)
  lv.setUint32(14, crc, true);
  lv.setUint32(18, data.length, true);
  lv.setUint32(22, data.length, true);
  lv.setUint16(26, nameBytes.length, true);
  local.set(nameBytes, 30);
  local.set(data, 30 + nameBytes.length);
  const cen = new Uint8Array(46 + nameBytes.length);
  const cv = new DataView(cen.buffer);
  cv.setUint32(0, CEN, true);
  cv.setUint16(4, 20, true);
  cv.setUint16(6, 20, true);
  cv.setUint16(14, 0x21, true);
  cv.setUint32(16, crc, true);
  cv.setUint32(20, data.length, true);
  cv.setUint32(24, data.length, true);
  cv.setUint16(28, nameBytes.length, true);
  cv.setUint32(42, dir.offset, true);
  cen.set(nameBytes, 46);
  const cdSize = kept.reduce((s, k) => s + k.length, 0) + cen.length;
  const tail = zip.subarray(dir.end);
  const out = new Uint8Array(dir.offset + local.length + cdSize + tail.length);
  out.set(zip.subarray(0, dir.offset), 0);
  out.set(local, dir.offset);
  let q = dir.offset + local.length;
  const newCd = q;
  for (const k of [...kept, cen]) {
    out.set(k, q);
    q += k.length;
  }
  out.set(tail, q);
  const ev = new DataView(out.buffer);
  ev.setUint16(q + 8, kept.length + 1, true);
  ev.setUint16(q + 10, kept.length + 1, true);
  ev.setUint32(q + 12, cdSize, true);
  ev.setUint32(q + 16, newCd, true);
  return out;
}

/** Entrée `name`, ou null (absente, illisible, ou au-delà de `FENETRES_MAX_BYTES` : `fflate` réserve la taille annoncée, le
 *  contrôle passe donc avant la décompression ; OS10, W2-3). */
export function readZipEntry(zip: Uint8Array, name: string): Uint8Array | null {
  if (directoryOf(zip) === null) return null;
  try {
    return unzipSync(zip, { filter: (f) => f.name === name && Math.max(f.size, f.originalSize) <= FENETRES_MAX_BYTES })[name] ?? null;
  } catch {
    return null;
  }
}

/** Le fichier enregistré porte les fenêtres ; sans fenêtre, il n'est pas touché (même objet). */
export function withFenetres(zip: Uint8Array, f: Fenetres | null): Uint8Array {
  if (f === null || f.time.length === 0) return zip;
  return appendZipEntry(zip, FENETRES_ENTRY, encodeFenetres(f));
}
/** Fenêtres d'un fichier lu, ou null (ancien fichier, entrée abîmée). */
export function fenetresOf(zip: Uint8Array): Fenetres | null {
  const e = readZipEntry(zip, FENETRES_ENTRY);
  return e === null ? null : decodeFenetres(e);
}

/** Pont de l'App vers l'espace de travail : ce qu'on enregistre à chaque enregistrement, ce qu'on rouvre à chaque ouverture. */
export interface WindowsBridge {
  snapshot(): Fenetres | null;
  restore(f: Fenetres): void;
}
