import { describe, expect, it } from "vitest";
import { DEFAULT_ITEM_STYLE, mergeItemStyle, parseItemStyle, highlighterStyle } from "./item-style";

describe("item-style", () => {
  it("parseItemStyle : aller-retour", () => {
    const s = { ...DEFAULT_ITEM_STYLE, color: "#1d4ed8", strokeStyle: "dashed" as const, opacity: 50 };
    expect(parseItemStyle(JSON.stringify(s))).toEqual(s);
  });
  it("parseItemStyle illisible : null", () => {
    expect(parseItemStyle(null)).toBeNull();
    expect(parseItemStyle("{")).toBeNull();
    expect(parseItemStyle(JSON.stringify({ ...DEFAULT_ITEM_STYLE, width: -1 }))).toBeNull();
    expect(parseItemStyle(JSON.stringify({ ...DEFAULT_ITEM_STYLE, color: "" }))).toBeNull();
  });
  it("mergeItemStyle ignore une valeur invalide", () => {
    expect(mergeItemStyle(DEFAULT_ITEM_STYLE, { opacity: 150 }).opacity).toBe(100);
    expect(mergeItemStyle(DEFAULT_ITEM_STYLE, { opacity: 40 }).opacity).toBe(40);
  });
  it("défaut : Architecte, Droits, plein, opaque", () => {
    expect(DEFAULT_ITEM_STYLE).toEqual({ color: "#000000", width: 4, background: null, strokeStyle: "solid", roughness: 0, roundness: "sharp", opacity: 100, fillStyle: "solid", startArrowhead: "none", endArrowhead: "arrow", textAlign: "left", lineHeight: 1.25, spaceAfter: 0, font: "default", fontSize: 36, variability: "variable", arrowType: "sharp", arrowBinding: true, inkFade: "off", straighten: false, noteColor: "jaune", highlightColor: "#facc15", highlightWidth: 40 });
  });
  it("parseItemStyle : couleur invalide refusée (color, background)", () => {
    expect(parseItemStyle(JSON.stringify({ ...DEFAULT_ITEM_STYLE, color: "red" }))?.color).toBe("red"); // nom CSS valide
    expect(parseItemStyle(JSON.stringify({ ...DEFAULT_ITEM_STYLE, color: "rouge!" }))).toBeNull();
    expect(parseItemStyle(JSON.stringify({ ...DEFAULT_ITEM_STYLE, background: "#12" }))).toBeNull();
    expect(parseItemStyle(JSON.stringify({ ...DEFAULT_ITEM_STYLE, background: "#facc15" }))?.background).toBe("#facc15");
  });
  it("parseItemStyle : un champ absent prend son défaut, un champ invalide rend null", () => {
    expect(parseItemStyle(JSON.stringify({ color: "#1d4ed8", opacity: 40 }))).toEqual({ ...DEFAULT_ITEM_STYLE, color: "#1d4ed8", opacity: 40 });
    expect(parseItemStyle("{}")).toEqual(DEFAULT_ITEM_STYLE);
    expect(parseItemStyle(JSON.stringify({ color: "#1d4ed8", opacity: 150 }))).toBeNull();
  });
  it("parseItemStyle : seul un objet simple est lu (tableau, null, scalaire : null)", () => {
    for (const raw of ["[]", "[1]", "null", "3", "\"x\"", "true"]) expect(parseItemStyle(raw)).toBeNull();
  });
});

describe("style courant : redresser et couleur de note (OH16)", () => {
  it("OH16 : straighten faux et noteColor jaune par défaut ; un style gardé ancien se relit ; valeur invalide refusée", () => {
    const old = parseItemStyle(JSON.stringify({ color: "#000000" }));
    expect(old?.straighten).toBe(false);
    expect(old?.noteColor).toBe("jaune");
    expect(parseItemStyle('{"noteColor":"violet"}')).toBeNull();
    expect(parseItemStyle('{"straighten":"oui"}')).toBeNull();
    expect(parseItemStyle('{"straighten":true,"noteColor":"bleu"}')?.noteColor).toBe("bleu");
    expect(mergeItemStyle(DEFAULT_ITEM_STYLE, { straighten: true }).straighten).toBe(true);
  });
});

describe("style courant : police et taille du prochain texte (T31)", () => {
  it("relus ; champ invalide : illisible ; fusion ignore l'invalide", () => {
    const s = { ...DEFAULT_ITEM_STYLE, font: "Georgia", fontSize: 48 };
    expect(parseItemStyle(JSON.stringify(s))).toEqual(s);
    expect(parseItemStyle(JSON.stringify({ ...DEFAULT_ITEM_STYLE, fontSize: 0 }))).toBeNull();
    expect(parseItemStyle(JSON.stringify({ ...DEFAULT_ITEM_STYLE, font: "" }))).toBeNull();
    expect(mergeItemStyle(DEFAULT_ITEM_STYLE, { fontSize: -3 }).fontSize).toBe(36);
    expect(mergeItemStyle(DEFAULT_ITEM_STYLE, { font: "Courier New" }).font).toBe("Courier New");
  });
  it("style ancien sans variability lu", () => {
    const { variability: _v, ...old } = DEFAULT_ITEM_STYLE;
    expect(parseItemStyle(JSON.stringify(old))?.variability).toBe("variable");
    expect(parseItemStyle(JSON.stringify({ ...old, variability: "constant" }))?.variability).toBe("constant");
  });
  it("variability invalide : illisible", () => {
    expect(parseItemStyle(JSON.stringify({ ...DEFAULT_ITEM_STYLE, variability: "fixe" }))).toBeNull();
  });
  it("OG12 : arrowType et arrowBinding, défauts et validation", () => {
    expect(DEFAULT_ITEM_STYLE.arrowType).toBe("sharp");
    expect(DEFAULT_ITEM_STYLE.arrowBinding).toBe(true);
    const s = parseItemStyle('{"arrowType":"elbow","arrowBinding":false}');
    expect([s?.arrowType, s?.arrowBinding]).toEqual(["elbow", false]);
    expect(parseItemStyle('{"arrowType":"x"}')).toBeNull();
    expect(parseItemStyle('{"color":"#000000"}')?.arrowType).toBe("sharp");
  });
});

describe("inkFade (OH12)", () => {
  it("inkFade : défaut « off », champ absent toléré, valeur inconnue refusée", () => {
    expect(DEFAULT_ITEM_STYLE.inkFade).toBe("off");
    expect(parseItemStyle(JSON.stringify({ color: "#000000" }))?.inkFade).toBe("off");
    expect(parseItemStyle(JSON.stringify({ inkFade: "10" }))?.inkFade).toBe("10");
    expect(parseItemStyle(JSON.stringify({ inkFade: "next" }))?.inkFade).toBe("next");
    expect(parseItemStyle(JSON.stringify({ inkFade: "5" }))).toBeNull();
  });
});

describe("OG91 interligne et espace après", () => {
  it("OG91 défauts 1,25 et 0 ; style ancien", () => {
    expect(DEFAULT_ITEM_STYLE.lineHeight).toBe(1.25);
    expect(DEFAULT_ITEM_STYLE.spaceAfter).toBe(0);
    const old = parseItemStyle('{"color":"#ff0000"}');
    expect(old).toMatchObject({ color: "#ff0000", lineHeight: 1.25, spaceAfter: 0 });
  });

  it("OG91 bornes", () => {
    const m = mergeItemStyle(DEFAULT_ITEM_STYLE, { lineHeight: 2.5, spaceAfter: 1.5 });
    expect(m).toMatchObject({ lineHeight: 2.5, spaceAfter: 1.5 });
    const bad = mergeItemStyle(m, { lineHeight: 9, spaceAfter: -1 });
    expect(bad).toMatchObject({ lineHeight: 2.5, spaceAfter: 1.5 });
    expect(parseItemStyle('{"lineHeight":0.4}')).toBeNull();
    expect(parseItemStyle('{"spaceAfter":10.5}')).toBeNull();
  });
});

describe("OG91 justify", () => {
  it("OG91 justify admis au style courant et à la relecture", () => {
    expect(mergeItemStyle(DEFAULT_ITEM_STYLE, { textAlign: "justify" }).textAlign).toBe("justify");
    expect(parseItemStyle(JSON.stringify({ ...DEFAULT_ITEM_STYLE, textAlign: "justify" }))?.textAlign).toBe("justify");
  });
});

describe("OT35 (S3) : surligneur", () => {
  it("un style gardé avant lui se relit, avec sa couleur et sa largeur de départ", () => {
    const { highlightColor: _c, highlightWidth: _w, ...old } = { ...DEFAULT_ITEM_STYLE, color: "#dc2626" };
    expect(parseItemStyle(JSON.stringify(old))).toEqual({ ...DEFAULT_ITEM_STYLE, color: "#dc2626" });
  });
  it("large, transparent, d'épaisseur constante, sans effacement ni redressement ; le Stylo garde ses réglages", () => {
    const s = { ...DEFAULT_ITEM_STYLE, color: "#dc2626", width: 2, inkFade: "10" as const, straighten: true };
    expect(highlighterStyle(s)).toMatchObject({ color: "#facc15", width: 40, opacity: 40, variability: "constant", inkFade: "off", straighten: false });
    expect(s).toMatchObject({ color: "#dc2626", width: 2 });
  });
});
