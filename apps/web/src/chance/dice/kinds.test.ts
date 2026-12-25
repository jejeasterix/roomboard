import { describe, expect, it } from "vitest";
import { DIE_KINDS, DIE_ORDER, dieFace, totalOf } from "./kinds";

describe("OT76 : sortes de dés", () => {
  it("six sortes, de 4 à 20 faces, chacune numérotée de 1 à son nombre de faces", () => {
    expect(DIE_ORDER.map((k) => DIE_KINDS[k].faces.length)).toEqual([4, 6, 8, 10, 12, 20]);
    for (const k of DIE_ORDER) expect(DIE_KINDS[k].faces.map((f) => f.value)).toEqual(DIE_KINDS[k].faces.map((_, i) => i + 1));
  });
  it("le dé à six faces porte des points, les autres des chiffres", () => {
    expect(DIE_KINDS.d6.faces[4]!.mark).toEqual({ type: "pips", n: 5 });
    expect(DIE_KINDS.d20.faces[13]!.mark).toEqual({ type: "text", text: "14", underline: false });
  });
  it("6 et 9 soulignés seulement là où ils se confondent (dés de plus de six faces)", () => {
    const lined = (k: "d4" | "d8" | "d10" | "d20") => DIE_KINDS[k].faces.filter((f) => f.mark.type === "text" && f.mark.underline).map((f) => f.value);
    expect(lined("d4")).toEqual([]);
    expect(lined("d8")).toEqual([6]);
    expect(lined("d10")).toEqual([6, 9]);
    expect(lined("d20")).toEqual([6, 9]);
  });
  it("nom en français simple, et total des valeurs", () => {
    expect(DIE_KINDS.d20.label).toBe("Dé à 20 faces");
    expect(dieFace("d10", 10).value).toBe(10);
    expect(totalOf([{ kind: "d6", face: 3 }, { kind: "d20", face: 14 }])).toBe(17);
  });
});
