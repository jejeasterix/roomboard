import { unzlibSync } from "fflate";
import { crc32 } from "node:zlib";
import { describe, expect, it } from "vitest";
import { encodePng } from "./png-encode";

interface Chunk { readonly type: string; readonly data: Uint8Array; readonly crcOk: boolean }
function chunks(png: Uint8Array): Chunk[] {
  const out: Chunk[] = [];
  const v = new DataView(png.buffer, png.byteOffset, png.byteLength);
  for (let at = 8; at < png.length; ) {
    const len = v.getUint32(at);
    const type = String.fromCharCode(...png.subarray(at + 4, at + 8));
    const data = png.subarray(at + 8, at + 8 + len);
    const crc = v.getUint32(at + 8 + len);
    out.push({ type, data, crcOk: crc32(png.subarray(at + 4, at + 8 + len)) === crc });
    at += 12 + len;
  }
  return out;
}

describe("encodePng (OG99, D11)", () => {
  it("encodePng : signature PNG, IHDR, IDAT, IEND ; CRC justes", () => {
    const png = encodePng(2, 2, 3, Uint8Array.from([255, 0, 0, 0, 255, 0, 0, 0, 255, 255, 255, 255]));
    expect([...png.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
    const cs = chunks(png);
    expect(cs.map((c) => c.type)).toEqual(["IHDR", "IDAT", "IEND"]);
    expect(cs.every((c) => c.crcOk)).toBe(true);
  });
  it("encodePng : IHDR = largeur, hauteur, 8 bits, type 0 (gris), 2 (RVB) ou 6 (RVBA), sans entrelacement", () => {
    const ihdr = (ch: 1 | 3 | 4) => chunks(encodePng(3, 2, ch, new Uint8Array(3 * 2 * ch)))[0]!.data;
    for (const [ch, type] of [[1, 0], [3, 2], [4, 6]] as const) {
      const d = ihdr(ch);
      const v = new DataView(d.buffer, d.byteOffset, d.byteLength);
      expect([v.getUint32(0), v.getUint32(4), d[8], d[9], d[10], d[11], d[12]]).toEqual([3, 2, 8, type, 0, 0, 0]);
    }
  });
  it("encodePng : IDAT redonne chaque ligne précédée du filtre 0", () => {
    const data = Uint8Array.from([1, 2, 3, 4, 5, 6, 7, 8]); // 2 × 1, RVBA
    const idat = chunks(encodePng(2, 1, 4, data)).find((c) => c.type === "IDAT")!.data;
    expect([...unzlibSync(idat)]).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
  });
  it("encodePng : taille nulle, négative ou non entière refusée", () => {
    expect(() => encodePng(0, 2, 3, new Uint8Array(0))).toThrow("image de 0 × 2 : taille invalide");
    expect(() => encodePng(2.5, 2, 3, new Uint8Array(30))).toThrow("taille invalide");
  });
  it("encodePng : données trop courtes refusées", () => {
    expect(() => encodePng(2, 2, 4, new Uint8Array(15))).toThrow("image de 2 × 2 : 15 octets pour 16 attendus");
  });
});
