/**
 * Encodeur PNG (OG99, D11) : 8 bits par canal, gris (type 0), RVB (2) ou RVBA (6), filtre 0, sans entrelacement. Feuille
 * sans DOM : appelé dans le Worker d'extraction des PDF (`pdf-board.ts`) et dans la CLI. OH29 : IDAT compressé par la
 * compression native (`CompressionStream`, du navigateur ou de Node), `fflate` sinon (2 fois plus lente sur une photo :
 * 2,1 s sur 3,5 s d'import d'un PDF à deux photos) ; RVBA tout opaque écrit en RVB ; mêmes pixels dans tous les cas.
 */
import { zlibSync } from "fflate";

const SIGNATURE = Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10);
const COLOR_TYPE: Readonly<Record<1 | 3 | 4, number>> = { 1: 0, 3: 2, 4: 6 };

/** Tables du CRC-32 par tranches de 4 octets (`t[k * 256 + n]`). */
let tables: Uint32Array | null = null;
function crcTables(): Uint32Array {
  if (tables !== null) return tables;
  const t = new Uint32Array(4 * 256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  for (let n = 0; n < 256; n++) for (let k = 1; k < 4; k++) t[k * 256 + n] = (t[(k - 1) * 256 + n]! >>> 8) ^ t[t[(k - 1) * 256 + n]! & 255]!;
  tables = t;
  return t;
}
/** `before` : somme des octets qui précèdent, pour un contenu lu par tranches. */
export function crc32(bytes: Uint8Array, before = 0): number {
  const t = crcTables();
  let c = before ^ 0xffffffff;
  let i = 0;
  for (const n = bytes.length - 3; i < n; i += 4) {
    c ^= bytes[i]! | (bytes[i + 1]! << 8) | (bytes[i + 2]! << 16) | (bytes[i + 3]! << 24);
    c = t[768 + (c & 255)]! ^ t[512 + ((c >>> 8) & 255)]! ^ t[256 + ((c >>> 16) & 255)]! ^ t[c >>> 24]!;
  }
  for (; i < bytes.length; i++) c = t[(c ^ bytes[i]!) & 255]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
export function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const v = new DataView(out.buffer);
  v.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  v.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}

async function deflate(raw: Uint8Array): Promise<Uint8Array> {
  if (typeof CompressionStream === "undefined") return zlibSync(raw, { level: 6 });
  return new Uint8Array(await new Response(new Blob([raw as BlobPart]).stream().pipeThrough(new CompressionStream("deflate"))).arrayBuffer());
}

function opaque(data: Uint8Array, n: number): boolean {
  for (let i = 3; i < n; i += 4) if (data[i] !== 255) return false;
  return true;
}

/** Lignes précédées du filtre 0 ; RVBA tout opaque : alpha retiré. */
function rows(w: number, h: number, channels: 1 | 3 | 4, data: Uint8Array): { readonly raw: Uint8Array; readonly channels: 1 | 3 | 4 } {
  if (channels === 4 && opaque(data, w * h * 4)) {
    const row = w * 3;
    const raw = new Uint8Array((row + 1) * h);
    for (let y = 0, s = 0; y < h; y++) {
      let d = y * (row + 1) + 1;
      for (let x = 0; x < w; x++, s += 4, d += 3) {
        raw[d] = data[s]!;
        raw[d + 1] = data[s + 1]!;
        raw[d + 2] = data[s + 2]!;
      }
    }
    return { raw, channels: 3 };
  }
  const row = w * channels;
  const raw = new Uint8Array((row + 1) * h);
  for (let y = 0; y < h; y++) raw.set(data.subarray(y * row, (y + 1) * row), y * (row + 1) + 1);
  return { raw, channels };
}

function check(w: number, h: number, channels: 1 | 3 | 4, data: Uint8Array): void {
  if (!Number.isInteger(w) || !Number.isInteger(h) || w <= 0 || h <= 0) throw new Error(`image de ${w} × ${h} : taille invalide`);
  if (data.length < w * channels * h) throw new Error(`image de ${w} × ${h} : ${data.length} octets pour ${w * channels * h} attendus`);
}

function assemble(w: number, h: number, channels: 1 | 3 | 4, idat: Uint8Array): Uint8Array {
  const ihdr = new Uint8Array(13);
  const v = new DataView(ihdr.buffer);
  v.setUint32(0, w);
  v.setUint32(4, h);
  ihdr[8] = 8;
  ihdr[9] = COLOR_TYPE[channels];
  const parts = [SIGNATURE, chunk("IHDR", ihdr), chunk("IDAT", idat), chunk("IEND", new Uint8Array(0))];
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

export async function encodePng(w: number, h: number, channels: 1 | 3 | 4, data: Uint8Array): Promise<Uint8Array> {
  check(w, h, channels, data);
  const r = rows(w, h, channels, data);
  return assemble(w, h, r.channels, await deflate(r.raw));
}

/** OK16 (DA-2) : même encodage sans attente (fflate niveau 6, octets du repli de `encodePng`), pour un PNG écrit dans
 *  la même écriture que la commande qui le cite (diagramme d'un tableau). */
export function encodePngSync(w: number, h: number, channels: 1 | 3 | 4, data: Uint8Array): Uint8Array {
  check(w, h, channels, data);
  const r = rows(w, h, channels, data);
  return assemble(w, h, r.channels, zlibSync(r.raw, { level: 6 }));
}
