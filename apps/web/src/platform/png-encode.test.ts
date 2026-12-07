import { unzlibSync } from "fflate";
import { crc32 } from "node:zlib";
import { describe, expect, it, vi } from "vitest";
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
  it("encodePng : signature PNG, IHDR, IDAT, IEND ; CRC justes", async () => {
    const png = await encodePng(2, 2, 3, Uint8Array.from([255, 0, 0, 0, 255, 0, 0, 0, 255, 255, 255, 255]));
    expect([...png.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
    const cs = chunks(png);
    expect(cs.map((c) => c.type)).toEqual(["IHDR", "IDAT", "IEND"]);
    expect(cs.every((c) => c.crcOk)).toBe(true);
  });
  it("encodePng : IHDR = largeur, hauteur, 8 bits, type 0 (gris), 2 (RVB) ou 6 (RVBA), sans entrelacement", async () => {
    const ihdr = async (ch: 1 | 3 | 4) => chunks(await encodePng(3, 2, ch, new Uint8Array(3 * 2 * ch)))[0]!.data;
    for (const [ch, type] of [[1, 0], [3, 2], [4, 6]] as const) {
      const d = await ihdr(ch);
      const v = new DataView(d.buffer, d.byteOffset, d.byteLength);
      expect([v.getUint32(0), v.getUint32(4), d[8], d[9], d[10], d[11], d[12]]).toEqual([3, 2, 8, type, 0, 0, 0]);
    }
  });
  it("encodePng : IDAT redonne chaque ligne précédée du filtre 0", async () => {
    const data = Uint8Array.from([1, 2, 3, 4, 5, 6, 7, 8]); // 2 × 1, RVBA
    const idat = chunks(await encodePng(2, 1, 4, data)).find((c) => c.type === "IDAT")!.data;
    expect([...unzlibSync(idat)]).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
  });
  it("encodePng : taille nulle, négative ou non entière refusée", async () => {
    await expect(encodePng(0, 2, 3, new Uint8Array(0))).rejects.toThrow("image de 0 × 2 : taille invalide");
    await expect(encodePng(2.5, 2, 3, new Uint8Array(30))).rejects.toThrow("taille invalide");
  });
  it("encodePng : données trop courtes refusées", async () => {
    await expect(encodePng(2, 2, 4, new Uint8Array(15))).rejects.toThrow("image de 2 × 2 : 15 octets pour 16 attendus");
  });
  // OH29 : une photo d'un PDF arrive en RVBA opaque ; écrite en RVB, mêmes pixels, un quart d'octets en moins à compresser.
  it("encodePng : RVBA tout opaque écrit en RVB (type 2), mêmes pixels ; un seul point transparent garde le RVBA", async () => {
    const opaque = Uint8Array.from([1, 2, 3, 255, 4, 5, 6, 255, 7, 8, 9, 255, 10, 11, 12, 255]); // 2 × 2
    const cs = chunks(await encodePng(2, 2, 4, opaque));
    expect(cs[0]!.data[9]).toBe(2);
    expect([...unzlibSync(cs.find((c) => c.type === "IDAT")!.data)]).toEqual([0, 1, 2, 3, 4, 5, 6, 0, 7, 8, 9, 10, 11, 12]);
    const one = opaque.slice();
    one[15] = 254;
    expect(chunks(await encodePng(2, 2, 4, one))[0]!.data[9]).toBe(6);
  });
  it("encodePng : sans compression native (repli fflate), même PNG lisible", async () => {
    vi.stubGlobal("CompressionStream", undefined);
    try {
      const cs = chunks(await encodePng(2, 1, 3, Uint8Array.from([1, 2, 3, 4, 5, 6])));
      expect(cs.every((c) => c.crcOk)).toBe(true);
      expect([...unzlibSync(cs.find((c) => c.type === "IDAT")!.data)]).toEqual([0, 1, 2, 3, 4, 5, 6]);
    } finally {
      vi.unstubAllGlobals();
    }
  });
  it("encodePng : CRC et IDAT justes sur une image de plusieurs millions d'octets", async () => {
    const w = 1000;
    const h = 700;
    const data = new Uint8Array(w * h * 3);
    let s = 7;
    for (let i = 0; i < data.length; i++) data[i] = (s = (s * 1103515245 + 12345) & 0x7fffffff) >>> 16;
    const cs = chunks(await encodePng(w, h, 3, data));
    expect(cs.every((c) => c.crcOk)).toBe(true);
    const raw = unzlibSync(cs.find((c) => c.type === "IDAT")!.data);
    expect(raw.length).toBe((w * 3 + 1) * h);
    expect(raw.subarray((w * 3 + 1) * 5 + 1, (w * 3 + 1) * 6)).toEqual(data.subarray(w * 3 * 5, w * 3 * 6));
  });
});

describe("encodePngSync (OK16, DA-2)", () => {
  it("mêmes octets que encodePng sans CompressionStream (fflate niveau 6)", async () => {
    const { encodePngSync } = await import("./png-encode");
    const w = 7, h = 5;
    const data = Uint8Array.from({ length: w * h * 4 }, (_, i) => (i % 4 === 3 ? 255 : (i * 13) & 255));
    const saved = globalThis.CompressionStream;
    // @ts-expect-error retrait volontaire pour forcer le repli fflate
    delete globalThis.CompressionStream;
    try {
      expect(encodePngSync(w, h, 4, data)).toEqual(await encodePng(w, h, 4, data));
    } finally {
      globalThis.CompressionStream = saved;
    }
  });
  it("refuse une taille invalide comme encodePng", async () => {
    const { encodePngSync } = await import("./png-encode");
    expect(() => encodePngSync(0, 1, 3, new Uint8Array(3))).toThrow(/taille invalide/);
  });
});
