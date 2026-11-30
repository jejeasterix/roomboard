import { describe, expect, it } from "vitest";
import { SENTINEL_CELL, fontFaces, formulaSvg, inlineFonts, sentinelCells, sentinelsInked, svgDataUrl } from "./svg";

describe("image intermédiaire d'une formule (OH46 M4, DA-3)", () => {
  it("polices de la feuille de MathLive écrites en data: (aucune requête depuis l'image)", () => {
    const css = '@font-face{font-family:KaTeX_Main;src:url(fonts/KaTeX_Main-Regular.woff2) format("woff2")}@font-face{font-family:X;src:url(fonts/Absent.woff2)}';
    const out = inlineFonts(css, new Map([["fonts/KaTeX_Main-Regular.woff2", "QUJD"]]));
    expect(out).toContain("url(data:font/woff2;base64,QUJD)");
    expect(out).not.toContain("KaTeX_Main-Regular.woff2");
    // Police non lue : sa règle reste, sans URL (rien ne part sur le réseau).
    expect(out).not.toContain("url(fonts/");
  });

  it("SVG foreignObject en XHTML, taille donnée, couleur et taille du texte, rien de distant", () => {
    const svg = formulaSvg({ xhtml: '<span xmlns="http://www.w3.org/1999/xhtml" class="ML__latex">1</span>', css: ".ML__latex{display:inline-block}", w: 120, h: 60, size: 48, color: "#182946", pad: 8 });
    expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg" width="120" height="60"')).toBe(true);
    expect(svg).toContain("<foreignObject");
    expect(svg).toContain("font-size:48px");
    expect(svg).toContain("color:#182946");
    expect(svg).toContain("padding:8px");
    expect(svg.replace(/http:\/\/www\.w3\.org\/[0-9/A-Za-z]+/g, "")).not.toMatch(/https?:/);
  });

  it("URL data: (une URL blob: salit la toile sous Chromium, essai M4-T0)", () => {
    expect(svgDataUrl("<svg/>")).toBe("data:image/svg+xml;charset=utf-8,%3Csvg%2F%3E");
  });

  it("refuse une couleur qui sortirait de l'attribut de style", () => {
    expect(() => formulaSvg({ xhtml: "", css: "", w: 1, h: 1, size: 10, color: 'red"><script>', pad: 0 })).toThrow();
  });

  // Fusion d'OH46 lot 2 : sous Chromium, `decode()` de l'image rend la main avant que ses polices `data:` soient prêtes ;
  // dessinée aussitôt, la formule n'avait que son trait de fraction. Un témoin par police, sous la formule, dit quand
  // toutes sont prêtes ; seule la formule est copiée sur la toile ×4.
  it("polices de la feuille relevées une fois chacune (famille, graisse, style)", () => {
    const css = '@font-face{font-display:"swap";font-family:KaTeX_Main;font-style:normal;font-weight:400;src:url(x)}@font-face{font-family:KaTeX_Main;font-style:italic;font-weight:700;src:url(y)}@font-face{font-family:"KaTeX_AMS";src:url(z)}@font-face{font-family:KaTeX_Main;font-weight:400;font-style:normal;src:url(w)}.ML__cmr{font-family:KaTeX_Main}';
    expect(fontFaces(css)).toEqual([
      { family: "KaTeX_Main", weight: "400", style: "normal" },
      { family: "KaTeX_Main", weight: "700", style: "italic" },
      { family: "KaTeX_AMS", weight: "400", style: "normal" },
    ]);
    // Une famille qui sortirait de l'attribut de style est écartée.
    expect(fontFaces('@font-face{font-family:"a;color:red";src:url(x)}')).toEqual([]);
  });

  it("témoins rangés en cases sous la formule, autant de colonnes que la largeur en tient", () => {
    expect(sentinelCells(5, 2 * SENTINEL_CELL + 3)).toEqual([
      { x: 0, y: 0 }, { x: SENTINEL_CELL, y: 0 },
      { x: 0, y: SENTINEL_CELL }, { x: SENTINEL_CELL, y: SENTINEL_CELL },
      { x: 0, y: 2 * SENTINEL_CELL },
    ]);
    expect(sentinelCells(2, 5)).toEqual([{ x: 0, y: 0 }, { x: 0, y: SENTINEL_CELL }]);
    expect(sentinelCells(0, 100)).toEqual([]);
  });

  it("SVG avec témoins : bande sous la formule, un « A » par police dans sa famille, sa graisse et son style", () => {
    const faces = [{ family: "KaTeX_Main", weight: "400", style: "normal" }, { family: "KaTeX_Math", weight: "700", style: "italic" }];
    const svg = formulaSvg({ xhtml: "", css: "", w: 120, h: 60, size: 48, color: "#182946", pad: 8, faces });
    expect(svg.startsWith(`<svg xmlns="http://www.w3.org/2000/svg" width="120" height="${60 + SENTINEL_CELL}"`)).toBe(true);
    expect(svg).toContain(`left:0px;top:60px;`);
    expect(svg).toContain(`left:${SENTINEL_CELL}px;top:60px;`);
    expect(svg).toContain("font:normal 400");
    expect(svg).toContain("font:italic 700");
    expect(svg).toContain("KaTeX_Math");
    expect(svg.match(/>A</g)).toHaveLength(2);
  });

  it("témoins encrés : chaque case de la bande a au moins un pixel non transparent", () => {
    const w = 2 * SENTINEL_CELL;
    const top = 10;
    const cells = sentinelCells(2, w);
    const rgba = new Uint8ClampedArray(w * (top + SENTINEL_CELL) * 4);
    const ink = (x: number, y: number): void => void (rgba[(y * w + x) * 4 + 3] = 255);
    ink(3, 2); // dans la formule : ne compte pas
    expect(sentinelsInked(rgba, w, top, cells)).toBe(false);
    ink(4, top + 5);
    expect(sentinelsInked(rgba, w, top, cells)).toBe(false);
    ink(SENTINEL_CELL + 7, top + SENTINEL_CELL - 1);
    expect(sentinelsInked(rgba, w, top, cells)).toBe(true);
    expect(sentinelsInked(rgba, w, top, [])).toBe(true);
  });
});
