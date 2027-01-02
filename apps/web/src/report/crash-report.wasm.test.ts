import { describe, expect, it } from "vitest";
import { realCore } from "../test-support/real-core";
import { buildReport, countBoard } from "./crash-report";

describe("rapport de panne sur le vrai cœur (OV81)", () => {
  it("tableau avec texte et noms : des nombres seulement", () => {
    const doc = realCore.blank();
    const page = doc.pageIds()[0]!;
    doc.apply({ type: "CommitStroke", page, points: new Float32Array([0, 0, 0.5, 10, 10, 0.5]), style: { color: "#000000", width: 4 } });
    doc.apply({ type: "SetNameLists", lists: [{ id: "l1", title: "6e B de Marie Durand", names: ["Léa Martin", "Noé Petit"] }] });
    const text0 = doc.element(doc.elementIds(page)[0]!)!;
    expect(text0.kind).toBe("stroke");
    doc.apply({ type: "AddShape", page, shape: "rect", x0: 0, y0: 0, x1: 50, y1: 50, style: { color: "#000000", width: 4 }, fill: null });
    const shape = doc.elementIds(page)[1]!;
    doc.apply({ type: "SetShapeLabel", id: shape, label: "Marie Durand, Léa" });
    const text = buildReport(
      [],
      { version: "0.1.6", platform: "macos", userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15", language: "fr", viewport: [1, 1], screen: [1, 1, 2], tool: () => "Stylo", board: () => countBoard(doc) },
      0,
    );
    expect(text).toContain("Éléments : traits 1, formes 1");
    expect(text).toContain("Aucune erreur relevée");
    for (const word of ["Marie", "Léa", "Noé", "Martin"]) expect(text).not.toContain(word);
    doc.free();
  });
});
