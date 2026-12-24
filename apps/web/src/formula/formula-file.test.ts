import { describe, expect, it } from "vitest";
import { FORMULA_ASSET_NAME, FORMULA_KEY, formulaOf, formulaSourceOf, isFormulaAsset, withFormulaSource } from "./formula-file";

/** PNG 1 × 1 RVBA minimal (IHDR, IDAT, IEND) : signature et blocs, crc justes. */
const PNG_1X1 = Uint8Array.from(
  atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="),
  (c) => c.charCodeAt(0),
);
const ascii = (b: Uint8Array, at: number, n: number): string => String.fromCharCode(...b.subarray(at, at + n));
const chunks = (b: Uint8Array): string[] => {
  const out: string[] = [];
  let i = 8;
  while (i + 8 <= b.length) {
    const len = new DataView(b.buffer, b.byteOffset + i).getUint32(0);
    out.push(ascii(b, i + 4, 4));
    i += 12 + len;
  }
  return out;
};

describe("fichier d'une formule (OH46 M4, DA-3)", () => {
  it("écrit la source dans un bloc iTXt juste après IHDR, et la relit", () => {
    const png = withFormulaSource(PNG_1X1, "\\frac{1}{2}");
    expect(chunks(png)).toEqual(["IHDR", "iTXt", "IDAT", "IEND"]);
    expect(formulaSourceOf(png)).toBe("\\frac{1}{2}");
  });

  it("OS6 (F1-7) : la couleur voyage avec la source ; absente ou hors #rgb, #rrggbb, elle est tue", () => {
    expect(formulaOf(withFormulaSource(PNG_1X1, "x", { color: "#cc0000" }))).toEqual({ source: "x", color: "#cc0000" });
    expect(formulaOf(withFormulaSource(PNG_1X1, "x"))).toEqual({ source: "x" });
    expect(formulaOf(withFormulaSource(PNG_1X1, "x", { color: "red;}" }))).toEqual({ source: "x" });
  });

  it("garde l'UTF-8 et les guillemets de la source", () => {
    const src = 'x\\le\\pi \\text{"€"}';
    expect(formulaSourceOf(withFormulaSource(PNG_1X1, src))).toBe(src);
  });

  it("calcule le crc du bloc (relu par un lecteur PNG strict)", () => {
    const png = withFormulaSource(PNG_1X1, "a");
    const len = new DataView(png.buffer, png.byteOffset + 33).getUint32(0);
    const body = png.subarray(37, 41 + len);
    const crc = new DataView(png.buffer, png.byteOffset + 41 + len).getUint32(0);
    let c = 0xffffffff;
    for (const b of body) {
      c ^= b;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    expect(crc).toBe((c ^ 0xffffffff) >>> 0);
    expect(ascii(png, 41, FORMULA_KEY.length)).toBe(FORMULA_KEY);
  });

  it("une image ordinaire, un bloc d'une autre clé, une version inconnue ou des octets quelconques : aucune source", () => {
    expect(formulaSourceOf(PNG_1X1)).toBeNull();
    expect(formulaSourceOf(new Uint8Array([1, 2, 3]))).toBeNull();
    const other = withFormulaSource(PNG_1X1, "x", { key: "autre" });
    expect(formulaSourceOf(other)).toBeNull();
    const future = withFormulaSource(PNG_1X1, "x", { version: 2 });
    expect(formulaSourceOf(future)).toBeNull();
  });

  it("refuse d'écrire dans ce qui n'est pas un PNG", () => {
    expect(() => withFormulaSource(new Uint8Array([0xff, 0xd8, 0xff]), "x")).toThrow();
  });

  it("reconnaît l'asset d'une formule par son nom et son type", () => {
    expect(isFormulaAsset({ name: FORMULA_ASSET_NAME, mime: "image/png" })).toBe(true);
    expect(isFormulaAsset({ name: "photo.png", mime: "image/png" })).toBe(false);
    expect(isFormulaAsset({ name: FORMULA_ASSET_NAME, mime: "image/jpeg" })).toBe(false);
  });
});
