/**
 * OH46 M4 (cadrage #26, DA-3) : une formule posée est une image PNG ordinaire dont le fichier porte sa source dans un
 * bloc `iTXt` de clé `roomboard-formule` (texte non compressé, `{"v":1,"source":"…","color":"#rrggbb"}` ; couleur facultative). Toute version de RoomBoard, l'export
 * PDF, la CLI et les autres logiciels y voient une image ; seule la page sait la rouvrir. Aucun format ni commande neuve.
 */
import { isFormulaColor } from "./svg";

export const FORMULA_KEY = "roomboard-formule";
/** Nom de l'asset d'une formule : filtre rapide (sans lire les octets) avant la lecture du bloc. */
export const FORMULA_ASSET_NAME = "formule.png";
const VERSION = 1;
const SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

const CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(b: Uint8Array): number {
  let c = 0xffffffff;
  for (const x of b) c = (CRC[(c ^ x) & 0xff] ?? 0) ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

const isPng = (b: Uint8Array): boolean => b.length >= 33 && SIGNATURE.every((x, i) => b[i] === x);
const u32 = (b: Uint8Array, at: number): number => new DataView(b.buffer, b.byteOffset + at, 4).getUint32(0);

/** Copie du PNG avec le bloc de la source (et de sa couleur) juste après IHDR. `key` et `version` : essais seulement. */
export function withFormulaSource(png: Uint8Array, source: string, opts: { readonly color?: string; readonly key?: string; readonly version?: number } = {}): Uint8Array<ArrayBuffer> {
  if (!isPng(png) || String.fromCharCode(...png.subarray(12, 16)) !== "IHDR") throw new Error("PNG attendu");
  const enc = new TextEncoder();
  const key = enc.encode(opts.key ?? FORMULA_KEY);
  const text = enc.encode(JSON.stringify({ v: opts.version ?? VERSION, source, color: opts.color }));
  // Mot-clé \0, compression 0, méthode 0, langue vide \0, mot-clé traduit vide \0, texte UTF-8.
  const data = new Uint8Array(key.length + 5 + text.length);
  data.set(key, 0);
  data.set(text, key.length + 5);
  const body = new Uint8Array(4 + data.length);
  body.set(enc.encode("iTXt"), 0);
  body.set(data, 4);
  const chunk = new Uint8Array(12 + data.length);
  const v = new DataView(chunk.buffer);
  v.setUint32(0, data.length);
  chunk.set(body, 4);
  v.setUint32(8 + data.length, crc32(body));
  const end = 8 + 12 + u32(png, 8); // fin d'IHDR
  const out = new Uint8Array(png.length + chunk.length);
  out.set(png.subarray(0, end), 0);
  out.set(chunk, end);
  out.set(png.subarray(end), end + chunk.length);
  return out;
}

export interface FormulaData {
  readonly source: string;
  /** Couleur du rendu ; absente si le bloc n'en porte pas de valable. */
  readonly color?: string;
}

export const formulaSourceOf = (png: Uint8Array): string | null => formulaOf(png)?.source ?? null;

/** Formule portée par le PNG, ou null (pas un PNG, aucun bloc, autre clé, version inconnue, texte illisible). */
export function formulaOf(png: Uint8Array): FormulaData | null {
  if (!isPng(png)) return null;
  const dec = new TextDecoder();
  let i = 8;
  while (i + 12 <= png.length) {
    const len = u32(png, i);
    const type = String.fromCharCode(...png.subarray(i + 4, i + 8));
    if (type === "IDAT" || type === "IEND") return null; // le bloc est écrit avant les pixels
    if (type === "iTXt" && i + 12 + len <= png.length) {
      const data = png.subarray(i + 8, i + 8 + len);
      const zero = data.indexOf(0);
      if (zero > 0 && dec.decode(data.subarray(0, zero)) === FORMULA_KEY && data[zero + 1] === 0) {
        let at = zero + 3;
        at = data.indexOf(0, at) + 1; // langue
        at = data.indexOf(0, at) + 1; // mot-clé traduit
        if (at <= 0) return null;
        try {
          const parsed: unknown = JSON.parse(dec.decode(data.subarray(at)));
          const p = parsed as { v?: unknown; source?: unknown; color?: unknown };
          if (p.v !== VERSION || typeof p.source !== "string") return null;
          return { source: p.source, ...(isFormulaColor(p.color) ? { color: p.color } : {}) };
        } catch {
          return null;
        }
      }
    }
    i += 12 + len;
  }
  return null;
}

/** Asset posé par l'outil Formule (nom et type) ; la source se lit ensuite dans le fichier. */
export function isFormulaAsset(a: { readonly name: string; readonly mime: string }): boolean {
  return a.name === FORMULA_ASSET_NAME && a.mime === "image/png";
}
