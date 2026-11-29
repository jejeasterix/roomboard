import { describe, expect, it } from "vitest";
import { formulaSvg, inlineFonts, svgDataUrl } from "./svg";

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
});
