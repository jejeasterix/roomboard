import { describe, expect, it } from "vitest";
import { appendNames, namesText, parseNames } from "./names";

describe("chance/names (#11, H2-2)", () => {
  it("une ligne par nom ; tabulation → espace ; bords retirés ; doublons gardés", () => {
    expect(parseNames("Alice\r\n  Bruno \n\nChloé\tMartin\rLucas\nLucas")).toEqual({ names: ["Alice", "Bruno", "Chloé Martin", "Lucas", "Lucas"], cut: false });
  });
  it("retire les lignes vides, d'espaces ou de BOM", () => {
    expect(parseNames("\n   \n﻿\nZoé\n").names).toEqual(["Zoé"]);
  });
  it("coupe à 200 noms et 80 caractères (points de code), et le dit", () => {
    const many = Array.from({ length: 205 }, (_, i) => `N${i}`).join("\n");
    const r = parseNames(many);
    expect(r.names).toHaveLength(200);
    expect(r.cut).toBe(true);
    const long = parseNames("é".repeat(85));
    expect([...long.names[0]!]).toHaveLength(80);
    expect(long.cut).toBe(true);
  });
  it("namesText relie par des sauts de ligne ; appendNames ajoute à la fin", () => {
    expect(namesText(["A", "B"])).toBe("A\nB");
    expect(appendNames(["A", "B"], "C\nD\n")).toEqual({ names: ["A", "B", "C", "D"], cut: false });
  });
});
