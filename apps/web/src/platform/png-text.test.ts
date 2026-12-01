import { describe, expect, it } from "vitest";
import { crc32, chunk, encodePng } from "./png-encode";
import { readPngText, withPngText } from "./png-text";

const png = (): Promise<Uint8Array> => encodePng(1, 1, 4, new Uint8Array([10, 20, 30, 128]));
const types = (b: Uint8Array): string[] => {
  const out: string[] = [];
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  for (let p = 8; p < b.length; ) {
    out.push(String.fromCharCode(...b.subarray(p + 4, p + 8)));
    p += 12 + v.getUint32(p);
  }
  return out;
};

describe("png-text", () => {
  it("aller-retour d'un texte UTF-8 accentué", async () => {
    const out = withPngText(await png(), "roomboard-web", "Éléphant — « été » ✓");
    expect(readPngText(out, "roomboard-web")).toBe("Éléphant — « été » ✓");
  });
  it("bloc inséré après IHDR, IEND toujours dernier", async () => {
    const t = types(withPngText(await png(), "k", "x"));
    expect(t[0]).toBe("IHDR");
    expect(t[1]).toBe("iTXt");
    expect(t[t.length - 1]).toBe("IEND");
  });
  it("même clé remplacée, pas doublée", async () => {
    const a = withPngText(await png(), "k", "un");
    const b = withPngText(a, "k", "deux");
    expect(types(b).filter((x) => x === "iTXt")).toHaveLength(1);
    expect(readPngText(b, "k")).toBe("deux");
  });
  it("clés distinctes cohabitent", async () => {
    const b = withPngText(withPngText(await png(), "a", "1"), "b", "2");
    expect(readPngText(b, "a")).toBe("1");
    expect(readPngText(b, "b")).toBe("2");
  });
  it("somme fausse → null", async () => {
    const b = withPngText(await png(), "k", "texte");
    const p = 8 + 25; // après IHDR (12 + 13)
    const len = new DataView(b.buffer, b.byteOffset).getUint32(p);
    b[p + 8 + len - 1] = b[p + 8 + len - 1]! ^ 1;
    expect(readPngText(b, "k")).toBeNull();
  });
  it("longueur qui dépasse le fichier → null", async () => {
    const b = withPngText(await png(), "k", "texte");
    new DataView(b.buffer, b.byteOffset).setUint32(33, 0x7fffffff);
    expect(readPngText(b, "k")).toBeNull();
  });
  it("drapeau de compression 1 → null", async () => {
    const b = withPngText(await png(), "k", "texte");
    const bad = new Uint8Array(b);
    const p = 33;
    const len = new DataView(bad.buffer).getUint32(p);
    bad[p + 8 + 2] = 1; // "k\0" puis drapeau
    bad.set(new Uint8Array(new Uint8Array(4).fill(0)), p + 8 + len);
    new DataView(bad.buffer).setUint32(p + 8 + len, crc32(bad.subarray(p + 4, p + 8 + len)));
    expect(readPngText(bad, "k")).toBeNull();
  });
  it("PNG sans le bloc → null", async () => {
    expect(readPngText(await png(), "k")).toBeNull();
  });
  it("bloc de plus de 1,5 Mio → null", async () => {
    const b = withPngText(await png(), "k", "a".repeat(1_572_865));
    expect(readPngText(b, "k")).toBeNull();
  });
  it("signature ou IHDR manquants → Error(png)", () => {
    expect(() => withPngText(new Uint8Array(20), "k", "x")).toThrow("png");
  });
  it("UTF-8 invalide → null", async () => {
    const base = await png();
    const data = new Uint8Array([107, 0, 0, 0, 0, 0, 0xff, 0xfe]);
    const c = chunk("iTXt", data);
    const out = new Uint8Array(base.length + c.length);
    out.set(base.subarray(0, 33));
    out.set(c, 33);
    out.set(base.subarray(33), 33 + c.length);
    expect(readPngText(out, "k")).toBeNull();
  });
});
