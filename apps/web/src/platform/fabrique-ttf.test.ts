import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ttfFace } from "../../../../scripts/essais/fabriques/ttf.mjs";

const LIB = new Uint8Array(readFileSync(new URL("../../../../crates/roomboard-formats/tests/fixtures/LiberationSans-Regular.ttf", import.meta.url)));

describe("lecteur TTF (OH1, D39)", () => {
  it("ttfFace : famille (name ID 1), unités par em, style, avances de hmtx par cmap format 4", () => {
    const f = ttfFace(LIB);
    expect([f.family, f.unitsPerEm, f.bold, f.italic]).toEqual(["Liberation Sans", 2048, false, false]);
    expect(["A", " ", "i", "m", "é", "€"].map((c) => f.advance(c.codePointAt(0)!))).toEqual([1366, 569, 455, 1706, 1139, 1139]);
  });
  it("ttfFace : point de code absent ou hors du plan de base → glyphe 0 ; fichier sans table → erreur nommée", () => {
    const f = ttfFace(LIB);
    expect([f.glyph(0x4e2d), f.glyph(0x10ffff), f.glyph(-1)]).toEqual([0, 0, 0]);
    expect(f.advance(0x10ffff)).toBe(f.advance(0x4e2d));
    expect(() => ttfFace(new Uint8Array(12))).toThrow(/police : table head absente/);
  });
});
