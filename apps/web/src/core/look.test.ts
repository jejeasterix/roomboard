import { describe, expect, it } from "vitest";
import { elbowedOf, newSeed, STROKE_STYLES, lookFrom, opacityOf, roughnessOf, strokeKindOf, toLook, opacityLook } from "./look";
import { dragCopyOf, variabilityOf, VARIABILITY_CONSTANT } from "./look";
import { ARROWHEADS, endArrowheadOf, FILL_STYLES, fillStyleOf, LINK_MAX_CHARS, startArrowheadOf, TEXT_ALIGNS, textAlignOf, validLink } from "./look";
import { LINE_HEIGHT_MAX, LINE_HEIGHT_MIN, LINE_HEIGHT_NEUTRAL, lineHeightKept, SPACE_MAX, spaceKept } from "./look";

describe("look", () => {
  it("toLook : absent ou vide → undefined", () => {
    expect(toLook(undefined)).toBeUndefined();
    expect(toLook({})).toBeUndefined();
  });
  it("toLook : valeurs lisibles gardées, illisibles neutres", () => {
    expect(toLook({ strokeStyle: "dashed", roughness: 1, seed: 7, roundness: "round", opacity: 50 })).toEqual({ strokeStyle: "dashed", roughness: 1, seed: 7, roundness: "round", opacity: 50 });
    expect(toLook({ strokeStyle: "wavy", opacity: 150 })).toBeUndefined();
    expect(toLook({ opacity: 95 })).toEqual({ opacity: 95 });
    expect(toLook({ opacity: 100 })).toBeUndefined();
  });
  it("lecteurs : défauts", () => {
    expect(strokeKindOf(undefined)).toBe("solid");
    expect(roughnessOf(undefined)).toBe(0);
    expect(opacityOf(undefined)).toBe(100);
  });
  it("lookFrom : neutre → undefined ; graine seulement avec roughness", () => {
    expect(lookFrom({ strokeStyle: "solid", roughness: 0, roundness: "sharp", opacity: 100 }, 9)).toBeUndefined();
    expect(lookFrom({ strokeStyle: "solid", roughness: 1, roundness: "sharp", opacity: 100 }, 9)).toEqual({ roughness: 1, seed: 9 });
  });
});

describe("opacityLook", () => {
  it("opacityLook : 100 neutre, sinon l'opacité seule", () => {
    expect(opacityLook(100)).toBeUndefined();
    expect(opacityLook(40)).toEqual({ opacity: 40 });
  });
});

describe("STROKE_STYLES, newSeed", () => {
  it("STROKE_STYLES : les traits non pleins", () => {
    expect([...STROKE_STYLES]).toEqual(["dashed", "dotted"]);
  });
  it("newSeed : entier 32 bits non signé", () => {
    const s = newSeed();
    expect(Number.isInteger(s) && s >= 0 && s <= 0xffffffff).toBe(true);
  });
});

describe("look — lot 2 (T12)", () => {
  it("toLook : champs du lot 2 lisibles gardés, défauts de pointe et hors domaine neutres", () => {
    expect(toLook({ fillStyle: "hachure", startArrowhead: "triangle", endArrowhead: "none", textAlign: "right", link: "https://example.org" })).toEqual({
      fillStyle: "hachure", startArrowhead: "triangle", endArrowhead: "none", textAlign: "right", link: "https://example.org",
    });
    expect(toLook({ fillStyle: "solid", startArrowhead: "none", endArrowhead: "arrow", textAlign: "left", link: "javascript:alert(1)" })).toBeUndefined();
    expect(toLook({ fillStyle: 3, startArrowhead: "cardinality_one", endArrowhead: null, textAlign: "start", link: 42 })).toBeUndefined();
  });
  it("validLink : refuse blancs, guillemet, chevrons, antislash et caractères de contrôle ; accepte %20", () => {
    for (const ko of ['mailto:a@b" /a "C:\\x"', "https://example.org/a b", "https://example.org/a\tb", "https://example.org/a\nb", 'https://example.org/a"b', "https://example.org/<b>", "https://example.org/a\\b", "https://example.org/a\u007fb", "https://example.org/a\u0000b"]) {
      expect(validLink(ko), JSON.stringify(ko)).toBe(false);
    }
    expect(validLink("https://example.org/a%20b")).toBe(true);
  });
  it("validLink : trois schémas, casse exacte, 2 048 caractères au plus (points de code)", () => {
    for (const ok of ["http://x", "https://example.org", "mailto:a@example.org", `https://${"é".repeat(LINK_MAX_CHARS - 8)}`]) expect(validLink(ok), ok).toBe(true);
    for (const ko of ["javascript:alert(1)", "JavaScript:alert(1)", "HTTPS://x", " https://x", "ftp://x", "data:text/html,x", "https:x", "", `https://${"h".repeat(LINK_MAX_CHARS - 7)}`]) {
      expect(validLink(ko), ko.slice(0, 30)).toBe(false);
    }
  });
  it("lecteurs du lot 2 : défauts", () => {
    expect([fillStyleOf(undefined), startArrowheadOf(undefined), endArrowheadOf(undefined), textAlignOf(undefined)]).toEqual(["solid", "none", "arrow", "left"]);
    expect([fillStyleOf({ fillStyle: "cross-hatch" }), startArrowheadOf({ startArrowhead: "arrow" }), endArrowheadOf({ endArrowhead: "none" }), textAlignOf({ textAlign: "center" })]).toEqual(["cross-hatch", "arrow", "none", "center"]);
  });
  it("domaines du lot 2", () => {
    expect(FILL_STYLES).toEqual(["hachure", "cross-hatch"]);
    expect(ARROWHEADS).toEqual(["none", "arrow", "triangle", "triangle_outline", "bar", "circle", "circle_outline", "diamond", "diamond_outline"]);
    expect(TEXT_ALIGNS).toEqual(["center", "right", "justify"]);
  });
});

// OG23 : pression constante, seule valeur écrite (`VARIABILITY_CONSTANT` du cœur) ; absent = variable.
describe("variability (OG23)", () => {
  it("variability : toLook lit constant seul, variabilityOf, lookFrom n'écrit que constant", () => {
    expect(toLook({ variability: "constant" })).toEqual({ variability: "constant" });
    expect(toLook({ variability: "variable" })).toBeUndefined();
    expect(toLook({ variability: 1, link: "https://a.b" })).toEqual({ link: "https://a.b" });
    expect(variabilityOf(undefined)).toBe("variable");
    expect(variabilityOf({ variability: VARIABILITY_CONSTANT })).toBe("constant");
    const base = { strokeStyle: "solid", roughness: 0, roundness: "sharp", opacity: 100 } as const;
    expect(lookFrom({ ...base, variability: "constant" }, null)).toEqual({ variability: "constant" });
    expect(lookFrom({ ...base, variability: "variable" }, null)).toBeUndefined();
    expect(lookFrom(base, null)).toBeUndefined();
  });
});

describe("dragCopy (OG23, T10)", () => {
  it("dragCopy : toLook lit true seul, dragCopyOf", () => {
    expect(toLook({ dragCopy: true })).toEqual({ dragCopy: true });
    expect(toLook({ dragCopy: false })).toBeUndefined();
    expect(toLook({ dragCopy: "true", link: "https://a.b" })).toEqual({ link: "https://a.b" });
    expect(dragCopyOf(undefined)).toBe(false);
    expect(dragCopyOf({ dragCopy: true })).toBe(true);
  });
});

describe("relief (OT90)", () => {
  it("toLook lit block et slab ; toute autre valeur est plate", () => {
    expect(toLook({ relief: "block" })).toEqual({ relief: "block" });
    expect(toLook({ relief: "slab" })).toEqual({ relief: "slab" });
    for (const v of ["cube", true, 1, null]) expect(toLook({ relief: v }), String(v)).toBeUndefined();
  });
});

describe("look OG12", () => {
  it("pointe losange : valeurs reconnues, inconnue refusée", () => {
    expect(ARROWHEADS.slice(-2)).toEqual(["diamond", "diamond_outline"]);
    expect(toLook({ endArrowhead: "cardinality_one" })).toBeUndefined();
  });
  it("elbowed et pointes neuves", () => {
    expect(toLook({ elbowed: true })).toEqual({ elbowed: true });
    expect(toLook({ elbowed: "oui" })).toBeUndefined();
    expect(toLook({ endArrowhead: "diamond_outline" })?.endArrowhead).toBe("diamond_outline");
    expect(toLook({ startArrowhead: "diamond" })?.startArrowhead).toBe("diamond");
    expect(toLook({ endArrowhead: "circle_outline" })?.endArrowhead).toBe("circle_outline");
    expect(ARROWHEADS).toHaveLength(9);
    expect(lookFrom({ strokeStyle: "solid", roughness: 0, roundness: "sharp", opacity: 100, elbowed: true }, null)).toEqual({ elbowed: true });
    expect(elbowedOf({ elbowed: true })).toBe(true);
    expect(elbowedOf(undefined)).toBe(false);
  });
});

// OG91 (T2, D5, D6) : interligne, espaces de paragraphe et justifié lus par la vue, mêmes règles que `Look::sanitized`.
describe("look — OG91", () => {
  it("OG91 toLook : valeurs du domaine gardées, neutres et hors domaine lus neutres", () => {
    const spaced = { textAlign: "justify", lineHeight: 1.5, spaceBefore: 0.5, spaceAfter: 10 };
    expect(toLook(spaced)).toEqual(spaced);
    expect(toLook({ lineHeight: 1.25, spaceBefore: 0, spaceAfter: 0 })).toBeUndefined();
    expect(toLook({ lineHeight: 0.49, spaceBefore: 10.01, spaceAfter: -1 })).toBeUndefined();
    expect(toLook({ lineHeight: "2" })).toBeUndefined();
    expect(toLook({ lineHeight: Number.NaN, spaceAfter: Number.POSITIVE_INFINITY })).toBeUndefined();
    expect(toLook({ lineHeight: 0.5 })).toEqual({ lineHeight: 0.5 });
    expect(toLook({ lineHeight: 4 })).toEqual({ lineHeight: 4 });
    expect([lineHeightKept(1.25), lineHeightKept(4.01), lineHeightKept(0.5), spaceKept(0), spaceKept(10), spaceKept("1")]).toEqual([undefined, undefined, 0.5, undefined, 10, undefined]);
    expect(textAlignOf({ textAlign: "justify" })).toBe("justify");
    const base = { strokeStyle: "solid", roughness: 0, roundness: "sharp", opacity: 100 } as const;
    expect(lookFrom({ ...base, textAlign: "justify", lineHeight: 1.5, spaceBefore: 0, spaceAfter: 2 }, null)).toEqual({ textAlign: "justify", lineHeight: 1.5, spaceAfter: 2 });
    expect(lookFrom({ ...base, lineHeight: 1.25, spaceBefore: 0, spaceAfter: 0 }, null)).toBeUndefined();
  });
  it("OG91 bornes", () => {
    expect([LINE_HEIGHT_MIN, LINE_HEIGHT_MAX, LINE_HEIGHT_NEUTRAL, SPACE_MAX]).toEqual([0.5, 4, 1.25, 10]);
    expect(TEXT_ALIGNS).toEqual(["center", "right", "justify"]);
  });
});

describe("money (OT91)", () => {
  it("lue si la marque est bien formée, monnaie inconnue comprise", () => {
    for (const v of ["EUR/coin/200", "EUR/note/500", "JPY/coin/500"]) expect(toLook({ money: v })).toEqual({ money: v });
    for (const v of ["", "eur/coin/200", "EUR/card/200", "EUR/coin/0", "EUR/coin/1234567890", "EUR/coin/200\n", true, 1, null]) expect(toLook({ money: v }), String(v)).toBeUndefined();
  });
});
