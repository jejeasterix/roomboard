import { describe, expect, it } from "vitest";
import { seeded } from "../../test-support/dice-throws";
import { DICE, DIE_KINDS, DIE_ORDER, diceOf, hundred, resultText, rollResults, valueOf } from "./kinds";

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
  it("nom en français simple, et valeur d'un résultat", () => {
    expect(DICE.d20.label).toBe("Dé à 20 faces");
    expect(valueOf({ die: DICE.d10, faces: [10] })).toBe(10);
  });
});

describe("OT79 : dé à cent faces", () => {
  const d100 = hundred(0);
  const text = (part: 0 | 1, face: number) => { const m = d100.parts[part]!.faces[face - 1]!.mark; return m.type === "text" ? m.text : ""; };
  it("deux dés à dix faces de deux couleurs : dizaines de 00 à 90, unités de 0 à 9, opposées de somme 9", () => {
    expect(d100.parts.map((p) => p.shape)).toEqual(["d10", "d10"]);
    expect(d100.parts[0]!.faces.map((_, i) => text(0, i + 1))).toEqual(["00", "10", "20", "30", "40", "50", "60", "70", "80", "90"]);
    expect(d100.parts[1]!.faces.map((_, i) => text(1, i + 1))).toEqual(["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"]);
    expect(d100.parts[0]!.look.body).not.toBe(d100.parts[1]!.look.body);
  });
  it("00 et 0 valent 100 ; sinon dizaines plus unités", () => {
    expect(valueOf({ die: d100, faces: [1, 1] })).toBe(100);
    expect(valueOf({ die: d100, faces: [1, 8] })).toBe(7);
    expect(valueOf({ die: d100, faces: [5, 8] })).toBe(47);
    expect(valueOf({ die: d100, faces: [10, 10] })).toBe(99);
  });
  it("200 000 jets : 1 à 100, chaque valeur aussi probable, et lue sur les deux dés", () => {
    const random = seeded(79);
    const seen = new Array<number>(101).fill(0);
    for (let i = 0; i < 200_000; i++) {
      const [r] = rollResults([d100], random);
      const read = Number(text(0, r!.faces[0]!)) + Number(text(1, r!.faces[1]!));
      const v = valueOf(r!)!;
      if (v !== (read === 0 ? 100 : read)) throw new Error(`lu ${read}, tiré ${v}`);
      seen[v]!++;
    }
    expect(seen[0]).toBe(0);
    // Khi deux à 99 degrés de liberté : 160 est dépassé moins d'une fois sur 10 000 par un hasard juste.
    expect(seen.slice(1).reduce((a, n) => a + (n - 2000) ** 2 / 2000, 0)).toBeLessThan(160);
  });
  it("plusieurs dés à cent faces : chaque paire a ses couleurs", () => {
    const l = diceOf(["d6", "d100", "d100"], () => undefined);
    expect(l.map((d) => d.id)).toEqual(["d6", "d100", "d100"]);
    expect(l[1]!.parts[0]!.look).not.toEqual(l[2]!.parts[0]!.look);
    expect(new Set([...l[1]!.parts, ...l[2]!.parts].map((p) => p.key)).size).toBe(4);
  });
  it("un dé de l'enseignant qui n'existe plus est laissé de côté ; un mot n'a pas de valeur", () => {
    expect(diceOf(["d6", "x:perdu"], () => undefined)).toHaveLength(1);
    const word = { id: "x:a", label: "Animaux", short: "Animaux", numeric: false, parts: [{ key: "a", shape: "d6" as const, look: DICE.d6.parts[0]!.look, faces: Array.from({ length: 6 }, () => ({ value: null, mark: { type: "word" as const, text: "chat" } })) }] };
    expect(valueOf({ die: word, faces: [2] })).toBeNull();
    expect(resultText({ die: word, faces: [2] })).toBe("chat");
    expect(resultText({ die: d100, faces: [1, 1] })).toBe("100");
  });
});
