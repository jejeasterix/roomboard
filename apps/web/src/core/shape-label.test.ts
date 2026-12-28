import { describe, expect, it } from "vitest";
import { plainSpans } from "./rich-text";
import { layoutRich, richBoxHeight } from "../engine/text-layout";
import { LABEL_PAD, LABEL_SIZE, NOTE_COLORS, isNote, labelBox, labelPlacement, labelTop, labelSizeOf, noteInner, noteLabelSize, NOTE_LABEL_MIN } from "./shape-label";
import { TABLE_FILLS } from "../toolbar";
import { MONEY_VALUES } from "../engine/maths/currencies";

describe("texte de forme : boîte (OG33 lot 2b, choix 8)", () => {
  it("rectangle 200 x 100 : largeur moins deux marges, centre vertical", () => {
    expect(labelBox({ shape: "rect", w: 200, h: 100 })).toEqual({ x: 5, w: 190, cy: 50 });
  });
  it("losange : moitié de la largeur ; ellipse : rectangle inscrit", () => {
    expect(labelBox({ shape: "diamond", w: 200, h: 100 })?.w).toBe(90);
    expect(labelBox({ shape: "ellipse", w: 200, h: 100 })?.w).toBeCloseTo(131.42, 1);
  });
  it("ligne, ou boîte trop étroite : null", () => {
    expect(labelBox({ shape: "line", w: 200, h: 0 })).toBeNull();
    expect(labelBox({ shape: "rect", w: 30, h: 100 })).toBeNull();
  });
  it("labelTop centre une boîte de hauteur donnée", () => {
    expect(labelTop({ cy: 50 }, 30)).toBe(35);
  });
});

describe("texte de forme : placement en monde (C5, constats 2 et 4)", () => {
  const rect = { shape: "rect", w: 200, h: 100 } as const;
  it("forme sans matrice : même boîte que labelBox, repère identité", () => {
    expect(labelPlacement(rect, [1, 0, 0, 1, 0, 0])).toEqual({ box: { x: 5, w: 190, cy: 50 }, frame: [1, 0, 0, 1, 0, 0] });
  });
  it("étirée ×2 en largeur : boîte de 390 en monde, repère sans échelle", () => {
    expect(labelPlacement(rect, [2, 0, 0, 1, 30, 40])).toEqual({ box: { x: 5, w: 390, cy: 50 }, frame: [1, 0, 0, 1, 30, 40] });
  });
  it("tournée d'un quart et doublée : rotation gardée, échelle ôtée, coin de la forme en origine", () => {
    const p = labelPlacement(rect, [0, 2, -2, 0, 0, 0]);
    expect(p?.box).toEqual({ x: 5, w: 390, cy: 100 });
    expect(p?.frame).toEqual([0, 1, -1, 0, 0, 0]);
  });
  it("retournée : le retournement est gardé, comme le plan le garde", () => {
    expect(labelPlacement(rect, [-1, 0, 0, 1, 200, 0])?.frame).toEqual([-1, 0, 0, 1, 200, 0]);
  });
  it("réduite à 0,3 : boîte de 50 ; trop petite en monde : null ; agrandie : la boîte existe", () => {
    expect(labelPlacement(rect, [0.3, 0, 0, 0.3, 0, 0])?.box).toEqual({ x: 5, w: 50, cy: 15 });
    expect(labelPlacement(rect, [0.1, 0, 0, 0.1, 0, 0])).toBeNull();
    expect(labelPlacement({ shape: "rect", w: 30, h: 100 }, [4, 0, 0, 1, 0, 0])?.box.w).toBe(110);
    expect(labelPlacement(rect, [0, 0, 0, 0, 0, 0])).toBeNull();
  });
});

describe("note : texte réduit (OH16, T4)", () => {
  const mk = (shape: "rect" | "ellipse", fill: string | null, color: string) => ({ style: { color, width: 2 }, shape: { shape, w: 200, h: 200, fill } });
  const measure = (s: string): number => s.length * 10;

  it("isNote : les quatre paires vraies ; fond seul, trait seul, ellipse : faux", () => {
    for (const c of NOTE_COLORS) expect(isNote(mk("rect", c.fill, c.ink)), c.id).toBe(true);
    expect(isNote(mk("rect", "#fef08a", "#000000"))).toBe(false);
    expect(isNote(mk("rect", "#ffffff", "#713f12"))).toBe(false);
    expect(isNote(mk("ellipse", "#fef08a", "#713f12"))).toBe(false);
    expect(isNote(mk("rect", null, "#713f12"))).toBe(false);
  });
  it("isNote : couple exact seulement (casse ignorée)", () => {
    expect(isNote(mk("rect", "#FEF08A", "#713F12"))).toBe(true);
    expect(isNote(mk("rect", "#fef08a", "#881337"))).toBe(false);
  });
  it("NOTE_COLORS : fonds de TABLE_FILLS", () => {
    const fills = TABLE_FILLS.map((f) => f.color);
    for (const c of NOTE_COLORS) expect(fills).toContain(c.fill);
  });
  it("noteLabelSize : vide → 24", () => {
    expect(noteLabelSize("", { w: 190, h: 190 }, measure)).toBe(LABEL_SIZE);
  });
  it("noteLabelSize : 8 lignes dans 190 × 190 (10 unités par caractère) → 19 ; 20 lignes → 12 (plancher)", () => {
    const box = { w: 190, h: 190 };
    expect(noteLabelSize("1\n2\n3\n4\n5\n6\n7\n8", box, measure)).toBe(19);
    expect(noteLabelSize("1\n2\n3\n4\n5\n6\n7\n8\n9\n10\n11\n12\n13\n14\n15\n16\n17\n18\n19\n20", box, measure)).toBe(12);
    expect(NOTE_LABEL_MIN).toBe(12);
  });
  it("labelSizeOf : une note suit noteLabelSize dans sa boîte intérieure, tout autre texte de forme reste à 24", () => {
    const box = { x: 5, w: 190, cy: 100 };
    const note = { style: { color: "#713f12", width: 2 }, shape: { shape: "rect", w: 200, h: 200, fill: "#fef08a" } } as never;
    const plain = { style: { color: "#000000", width: 2 }, shape: { shape: "rect", w: 200, h: 200, fill: null } } as never;
    expect(labelSizeOf(note, "1\n2\n3\n4\n5\n6\n7\n8", box, measure)).toBe(19);
    expect(labelSizeOf(plain, "1\n2\n3\n4\n5\n6\n7\n8", box, measure)).toBe(LABEL_SIZE);
  });
  it("NOTE_COLORS : un libellé par teinte", () => {
    expect(NOTE_COLORS.map((c) => c.label)).toEqual(["Jaune", "Rose", "Vert", "Bleu"]);
  });
  it("noteLabelSize : le texte réduit tient dans la marge, première ligne comprise (haut >= LABEL_PAD)", () => {
    const box = { x: 5, w: 190, cy: 100 };
    const inner = noteInner(box);
    const text = "1\n2\n3\n4\n5\n6\n7\n8";
    const size = noteLabelSize(text, inner, measure);
    const h = richBoxHeight(layoutRich(plainSpans(text), { size }, inner.w, measure));
    expect(labelTop(box, h)).toBeGreaterThanOrEqual(LABEL_PAD);
  });
  it("noteInner : largeur de la boîte, hauteur 2 cy moins deux marges", () => {
    expect(noteInner({ x: 5, w: 190, cy: 100 })).toEqual({ w: 190, h: 190 });
  });
  it("Monnaie et rectangle ordinaire : texte à 24", () => {
    const billet = MONEY_VALUES.find((v) => v.kind === "note")!;
    expect(isNote({ style: { color: "#000000", width: 2 }, shape: { shape: "rect", w: billet.w, h: billet.h, fill: billet.fill } })).toBe(false);
    expect(isNote(mk("rect", "#fef08a", "#000000"))).toBe(false);
  });
});
