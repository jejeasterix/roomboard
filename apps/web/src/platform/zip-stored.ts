/**
 * ZIP sans compression, écrit et lu par tranches (OU3) : une sauvegarde de plusieurs centaines de Mo ne tient jamais en entier dans la
 * mémoire de la page. fflate (`zip-worker.ts`) veut tout le fichier d'un bloc : il garde les petits paquets.
 * Lecture stricte, le fichier peut venir de n'importe qui : entrées sans compression seulement, rangées bout à bout, sans trou ni
 * chevauchement. Ce qui sort n'est donc jamais plus gros que le fichier : aucune bombe possible.
 */
import { crc32 } from "./png-encode";

/** Octets lus par tranches : fichier du navigateur, ou fichier de la coque lu par morceaux. */
export interface ByteSource {
  readonly size: number;
  bytes(from: number, to: number): Promise<Uint8Array>;
  blob(from: number, to: number): Promise<Blob>;
}
export interface StoredEntry {
  readonly path: string;
  readonly size: number;
}
export interface StoredZip {
  readonly entries: readonly StoredEntry[];
  /** Contenu contrôlé par sa somme ; lève `ZIP_DAMAGED` s'il a changé. */
  read(path: string, onBytes?: (n: number) => void): Promise<Blob>;
}

export const ZIP_DAMAGED = "zip abîmé";
export const ZIP_TOO_LARGE = "zip trop gros";
const SLICE = 8 * 1024 * 1024;
/** Sans ZIP64, tailles et places tiennent sur 32 bits, le nombre d'entrées sur 16. */
const MAX_BYTES = 0xffffffff;
const MAX_ENTRIES = 0xfffe;
const MAX_DIRECTORY = 32 * 1024 * 1024;
const [LOCAL, CENTRAL, END] = [0x04034b50, 0x02014b50, 0x06054b50];
const [LOCAL_SIZE, CENTRAL_SIZE, END_SIZE] = [30, 46, 22];
const UTF8 = 0x0800;
const DATE_1980 = 0x0021;
const LIMITS = { bytes: MAX_BYTES, entries: MAX_ENTRIES };

export function blobSource(b: Blob): ByteSource {
  const blob = async (from: number, to: number): Promise<Blob> => b.slice(from, to);
  return { size: b.size, blob, bytes: async (from, to) => new Uint8Array(await b.slice(from, to).arrayBuffer()) };
}

async function sumOf(src: ByteSource, from: number, to: number, onBytes?: (n: number) => void): Promise<number> {
  let crc = 0;
  for (let at = from; at < to; at += SLICE) {
    const part = await src.bytes(at, Math.min(to, at + SLICE));
    if (part.length !== Math.min(to, at + SLICE) - at) throw new Error(ZIP_DAMAGED);
    crc = crc32(part, crc);
    onBytes?.(part.length);
  }
  return crc;
}

/** Champs communs aux deux en-têtes d'une entrée, écrits à partir de `at`. */
function common(v: DataView, at: number, crc: number, size: number, name: number): void {
  v.setUint16(at, 20, true);
  v.setUint16(at + 2, UTF8, true);
  v.setUint16(at + 8, DATE_1980, true);
  v.setUint32(at + 10, crc, true);
  v.setUint32(at + 14, size, true);
  v.setUint32(at + 18, size, true);
  v.setUint16(at + 22, name, true);
}

export function zipWriter(limits: typeof LIMITS = LIMITS): { add(path: string, data: Blob): Promise<void>; finish(type: string): Blob } {
  const parts: BlobPart[] = [];
  const directory: Uint8Array<ArrayBuffer>[] = [];
  const names = new Set<string>();
  let at = 0;
  let listed = 0;
  return {
    async add(path, data) {
      if (names.has(path)) throw new Error(`entrée en double : ${path}`);
      const name = new TextEncoder().encode(path);
      const next = at + LOCAL_SIZE + name.length + data.size;
      const entry = CENTRAL_SIZE + name.length;
      if (names.size >= limits.entries || next + listed + entry + END_SIZE > limits.bytes) throw new Error(ZIP_TOO_LARGE);
      const crc = await sumOf(blobSource(data), 0, data.size);
      const local = new Uint8Array(LOCAL_SIZE + name.length);
      const l = new DataView(local.buffer);
      l.setUint32(0, LOCAL, true);
      common(l, 4, crc, data.size, name.length);
      local.set(name, LOCAL_SIZE);
      const central = new Uint8Array(entry);
      const c = new DataView(central.buffer);
      c.setUint32(0, CENTRAL, true);
      c.setUint16(4, 20, true);
      common(c, 6, crc, data.size, name.length);
      c.setUint32(42, at, true);
      central.set(name, CENTRAL_SIZE);
      names.add(path);
      parts.push(local, data);
      directory.push(central);
      at = next;
      listed += entry;
    },
    finish(type) {
      const end = new DataView(new ArrayBuffer(END_SIZE));
      end.setUint32(0, END, true);
      end.setUint16(8, names.size, true);
      end.setUint16(10, names.size, true);
      end.setUint32(12, listed, true);
      end.setUint32(16, at, true);
      return new Blob([...parts, ...directory, end], { type });
    },
  };
}

interface Placed extends StoredEntry {
  readonly crc: number;
  readonly at: number;
}

export async function openZipStored(src: ByteSource): Promise<StoredZip> {
  const bad = (): never => {
    throw new Error(ZIP_DAMAGED);
  };
  if (src.size < END_SIZE || src.size > MAX_BYTES) bad();
  const tail = await src.bytes(src.size - END_SIZE, src.size);
  if (tail.length !== END_SIZE) bad();
  const end = new DataView(tail.buffer, tail.byteOffset, END_SIZE);
  const count = end.getUint16(10, true);
  const listed = end.getUint32(12, true);
  const start = end.getUint32(16, true);
  if (end.getUint32(0, true) !== END || start + listed + END_SIZE !== src.size || listed > MAX_DIRECTORY) bad();
  const raw = await src.bytes(start, start + listed);
  if (raw.length !== listed) bad();
  const v = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
  const text = new TextDecoder("utf-8", { fatal: true });
  const found = new Map<string, Placed>();
  let p = 0;
  let expected = 0;
  for (let i = 0; i < count; i++) {
    if (p + CENTRAL_SIZE > listed || v.getUint32(p, true) !== CENTRAL) bad();
    const [flags, method, size, full] = [v.getUint16(p + 8, true), v.getUint16(p + 10, true), v.getUint32(p + 20, true), v.getUint32(p + 24, true)];
    const length = v.getUint16(p + 28, true);
    const others = v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    const offset = v.getUint32(p + 42, true);
    if ((flags & ~UTF8) !== 0 || method !== 0 || size !== full || others !== 0 || offset !== expected || p + CENTRAL_SIZE + length > listed) bad();
    let path = "";
    try {
      path = text.decode(raw.subarray(p + CENTRAL_SIZE, p + CENTRAL_SIZE + length));
    } catch {
      bad();
    }
    if (found.has(path)) bad();
    const at = offset + LOCAL_SIZE + length;
    expected = at + size;
    if (expected > start) bad();
    found.set(path, { path, size, crc: v.getUint32(p + 16, true), at });
    p += CENTRAL_SIZE + length;
  }
  if (p !== listed || expected !== start) bad();
  return {
    entries: [...found.values()].map(({ path, size }) => ({ path, size })),
    async read(path, onBytes) {
      const e = found.get(path);
      if (e === undefined) return bad();
      if ((await sumOf(src, e.at, e.at + e.size, onBytes)) !== e.crc) bad();
      return src.blob(e.at, e.at + e.size);
    },
  };
}
