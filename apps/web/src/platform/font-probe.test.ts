import { describe, expect, it } from "vitest";
import { createFontProbe } from "./font-probe";

/** Toile simulée : largeur 100 (monospace), 110 (serif), 120 (sans-serif), + 7 si la famille demandée est « installée ». */
function fakeCtx(installed: readonly string[]) {
  const fonts: string[] = [];
  const ctx = {
    font: "",
    measureText(_text: string): TextMetrics {
      fonts.push(this.font);
      const generic = this.font.includes("monospace") ? 100 : this.font.includes("sans-serif") ? 120 : 110;
      const hit = installed.some((f) => this.font.includes(`"${f}"`));
      return { width: hit ? generic + 7 : generic } as TextMetrics;
    },
  };
  return { ctx, fonts };
}

describe("sonde des polices installées (OG99, D16)", () => {
  it("createFontProbe : vraie si la largeur change pour un des trois génériques, fausse sinon", () => {
    const { ctx } = fakeCtx(["Lato"]);
    const installed = createFontProbe(ctx);
    expect([installed("Lato"), installed("Calibri")]).toEqual([true, false]);
  });
  it("createFontProbe : famille entre guillemets, suivie du générique (aucune autre forme essayée)", () => {
    const { ctx, fonts } = fakeCtx([]);
    createFontProbe(ctx)("Liberation Sans");
    expect(fonts).toContain('40px "Liberation Sans", monospace');
    expect(fonts).toContain('40px "Liberation Sans", serif');
    expect(fonts).toContain('40px "Liberation Sans", sans-serif');
  });
  it("createFontProbe : réponse gardée en cache (une seule mesure par famille et par générique)", () => {
    const { ctx, fonts } = fakeCtx(["Lato"]);
    const installed = createFontProbe(ctx);
    installed("Lato");
    const n = fonts.length;
    expect(installed("Lato")).toBe(true);
    expect(fonts.length).toBe(n);
  });
  it("createFontProbe : nom vide faux ; guillemets et barres obliques retirés du nom mesuré", () => {
    const { ctx, fonts } = fakeCtx(["Lato"]);
    const installed = createFontProbe(ctx);
    expect(installed("  ")).toBe(false);
    expect(installed('La"to\\')).toBe(true);
    expect(fonts.some((f) => f.includes('"Lato"'))).toBe(true);
  });
});
