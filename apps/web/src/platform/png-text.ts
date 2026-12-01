// Bloc PNG `iTXt` (texte UTF-8 non compressé) : lire et écrire un texte nommé dans un PNG, sans le décoder.
import { chunk, crc32 } from "./png-encode";

/** Taille maximale d'un bloc iTXt lu (1,5 Mio) ; `WEB_ITXT_MAX` de web-file la reprend. */
export const ITXT_MAX = 1_572_864;
const SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];
const ascii = (b: Uint8Array): string => String.fromCharCode(...b);
const validSignature = (b: Uint8Array): boolean => b.length >= 33 && SIGNATURE.every((x, i) => b[i] === x) && ascii(b.subarray(12, 16)) === "IHDR";

function keyBytes(key: string): Uint8Array {
  const out = new Uint8Array(key.length);
  for (let i = 0; i < key.length; i++) {
    const c = key.charCodeAt(i);
    if (c > 255 || c === 0) throw new Error("png");
    out[i] = c;
  }
  if (out.length < 1 || out.length > 79) throw new Error("png");
  return out;
}

interface Piece { readonly type: string; readonly start: number; readonly end: number }

/** Découpe jusqu'à `IEND` ; null si une longueur sort du fichier. */
function pieces(png: Uint8Array): Piece[] | null {
  const v = new DataView(png.buffer, png.byteOffset, png.byteLength);
  const out: Piece[] = [];
  let p = 8;
  while (p + 12 <= png.length) {
    const len = v.getUint32(p);
    const end = p + 12 + len;
    if (end > png.length) return null;
    const type = ascii(png.subarray(p + 4, p + 8));
    out.push({ type, start: p, end });
    p = end;
    if (type === "IEND") return out;
  }
  return null;
}

/** Données d'un iTXt de clé `key`, ou null. */
function textOf(png: Uint8Array, p: Piece, key: Uint8Array): Uint8Array | null {
  const v = new DataView(png.buffer, png.byteOffset, png.byteLength);
  const len = v.getUint32(p.start);
  if (len > ITXT_MAX) return null;
  const data = png.subarray(p.start + 8, p.start + 8 + len);
  if (v.getUint32(p.start + 8 + len) !== crc32(png.subarray(p.start + 4, p.start + 8 + len))) return null;
  if (data.length < key.length + 5 || key.some((x, i) => data[i] !== x) || data[key.length] !== 0) return null;
  if (data[key.length + 1] !== 0) return null; // drapeau de compression
  let q = key.length + 3; // méthode ; puis langue \0 et traduction \0
  for (let n = 0; n < 2; n++) {
    while (q < data.length && data[q] !== 0) q++;
    if (q >= data.length) return null;
    q++;
  }
  return data.subarray(q);
}

export function withPngText(png: Uint8Array, key: string, text: string): Uint8Array {
  if (!validSignature(png)) throw new Error("png");
  const k = keyBytes(key);
  const body = new TextEncoder().encode(text);
  const data = new Uint8Array(k.length + 5 + body.length);
  data.set(k);
  data.set(body, k.length + 5); // \0, drapeau 0, méthode 0, langue \0, traduction \0 déjà à zéro
  const parts = pieces(png);
  if (parts === null) throw new Error("png");
  const keep = parts.filter((p) => !(p.type === "iTXt" && textOf(png, p, k) !== null));
  const made = chunk("iTXt", data);
  const chunks: Uint8Array[] = [png.subarray(0, 8)];
  keep.forEach((p, i) => {
    chunks.push(png.subarray(p.start, p.end));
    if (i === 0) chunks.push(made);
  });
  const out = new Uint8Array(chunks.reduce((n, c) => n + c.length, 0));
  let o = 0;
  for (const c of chunks) { out.set(c, o); o += c.length; }
  return out;
}

export function readPngText(png: Uint8Array, key: string): string | null {
  let k: Uint8Array;
  try { k = keyBytes(key); } catch { return null; }
  if (!validSignature(png)) return null;
  const parts = pieces(png);
  if (parts === null) return null;
  for (const p of parts) {
    if (p.type !== "iTXt") continue;
    const t = textOf(png, p, k);
    if (t === null) continue;
    try { return new TextDecoder("utf-8", { fatal: true }).decode(t); } catch { return null; }
  }
  return null;
}
