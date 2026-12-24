import { describe, expect, it, vi } from "vitest";
import { realCore } from "../../test-support/real-core";
import { Canvas2DRenderer, paintGradient } from "./canvas2d";
import { asCtx, FakeCtx } from "./fake-ctx";
import { OP, RecordingContext2D, RecordingPath } from "./record-ctx";

/** Contexte « réel » des tests : normalise #rrggbb, rgba(), quelques noms ; ignore le reste (comme le canvas). */
class Real {
  private v = "#000000";
  font = "";
  get fillStyle(): string {
    return this.v;
  }
  set fillStyle(c: string) {
    const named: Record<string, string> = { red: "#ff0000", black: "#000000" };
    if (/^#[0-9a-f]{6}$/i.test(c)) this.v = c.toLowerCase();
    else if (/^rgba?\(/.test(c)) this.v = c;
    else if (named[c] !== undefined) this.v = named[c];
  }
  measureText(t: string): TextMetrics {
    return { width: t.length * 10 } as TextMetrics;
  }
}
const rec = () => new RecordingContext2D(new Real() as unknown as CanvasRenderingContext2D);
const ctx = (r: RecordingContext2D) => r as unknown as CanvasRenderingContext2D;
const G1 = [1, 200, 100, 4, 1, 0, 0, 1, 0, 0, 255, 0, 0, 1, 0, 5, 0, 10, 20, 1, 40, 20, 1, 40, 60, 1, 10, 60, 3];
const ID = [1, 0, 0, 1, 0, 0];

describe("contexte enregistreur (C12, DAPF4)", () => {
  it("flux témoin G1 : page 200 × 100, fillRect rouge à l'identité (parité avec pdf.rs, T11)", () => {
    const r = rec();
    r.page(200, 100);
    r.fillStyle = "#ff0000";
    r.fillRect(10, 20, 30, 40);
    expect(Array.from(r.encode().ops)).toEqual(G1);
    expect(r.encode().drawn).toEqual([1]);
  });

  it("fill du chemin courant à la matrice composée (setTransform puis transform), règle evenodd", () => {
    const r = rec();
    r.page(10, 10);
    r.setTransform(2, 0, 0, 2, 0, 0);
    r.transform(1, 0, 0, 1, 5, 6);
    r.beginPath();
    r.moveTo(0, 0);
    r.lineTo(1, 0);
    r.closePath();
    r.fill("evenodd");
    expect(Array.from(r.encode().ops).slice(3)).toEqual([OP.fill, 2, 0, 0, 2, 10, 12, 0, 0, 0, 1, 1, 3, 0, 0, 0, 1, 1, 0, 3]);
  });

  it("stroke : largeur, bouts, jointures, tirets et décalage, alpha global multiplié", () => {
    const r = rec();
    r.page(10, 10);
    r.strokeStyle = "rgba(0, 0, 255, 0.5)";
    r.globalAlpha = 0.5;
    r.lineWidth = 4;
    r.lineCap = "round";
    r.lineJoin = "bevel";
    r.setLineDash([6, 4]);
    r.lineDashOffset = 2;
    r.beginPath();
    r.moveTo(0, 0);
    r.lineTo(5, 5);
    r.stroke();
    expect(Array.from(r.encode().ops).slice(3)).toEqual([OP.stroke, ...ID, 0, 0, 255, 0.25, 4, 1, 2, 2, 6, 4, 2, 2, 0, 0, 0, 1, 5, 5]);
  });

  it("save, clip, restore : SAVE, CLIP au chemin courant, RESTORE ; restore sans save : rien", () => {
    const r = rec();
    r.page(10, 10);
    r.save();
    r.beginPath();
    r.rect(0, 0, 4, 4);
    r.clip();
    r.restore();
    r.restore();
    const ops = Array.from(r.encode().ops).slice(3);
    expect(ops[0]).toBe(OP.save);
    expect(ops.slice(1, 9)).toEqual([OP.clip, ...ID, 0]);
    expect(ops.at(-1)).toBe(OP.restore);
    expect(ops).toHaveLength(1 + 8 + 14 + 1); // SAVE, CLIP + règle, chemin du rectangle (14 nombres), un seul RESTORE
  });

  it("fillText : taille et face relues de la police (italique gras 36 px), haut de ligne, texte indexé ; texte vide : rien", () => {
    const r = rec();
    r.page(10, 10);
    r.font = 'italic bold 36px "Atkinson Hyperlegible", system-ui, sans-serif';
    r.textBaseline = "top";
    r.fillText("", 0, 0);
    r.fillText("Bonjour", 5, 7);
    const l = r.encode();
    expect(Array.from(l.ops).slice(3)).toEqual([OP.text, ...ID, 0, 0, 0, 1, 36, 5, 7, 0, 0, 3]);
    expect(l.texts).toEqual(["Bonjour"]);
    expect(r.measureText("abc").width).toBe(30);
  });

  it("drawImage : images indexées par identité, réutilisées ; alpha global", () => {
    const r = rec();
    r.page(10, 10);
    const a = { asset: "a" };
    r.drawImage(a as unknown as CanvasImageSource, 0, 0, 20, 10);
    r.globalAlpha = 0.5;
    r.drawImage(a as unknown as CanvasImageSource, 1, 2, 3, 4);
    const l = r.encode();
    expect(l.images).toEqual([a]);
    expect(Array.from(l.ops).slice(3)).toEqual([OP.image, ...ID, 0, 0, 0, 20, 10, 1, OP.image, ...ID, 0, 1, 2, 3, 4, 0.5]);
  });

  it("couleur illisible : la précédente reste (comme le canvas) ; rgb() et noms lus", () => {
    const r = rec();
    r.page(10, 10);
    r.fillStyle = "red";
    r.fillStyle = "pas-une-couleur";
    r.fillRect(0, 0, 1, 1);
    r.fillStyle = "rgb(1, 2, 3)";
    r.fillRect(0, 0, 1, 1);
    const ops = Array.from(r.encode().ops);
    expect([ops.slice(10, 14), ops.slice(36, 40)]).toEqual([[255, 0, 0, 1], [1, 2, 3, 1]]); // 2e FILL à l'indice 29
  });

  it("ellipse : quatre cubiques, départ et arrivée sur l'ellipse (RecordingPath sert de Path2D)", () => {
    const p = new RecordingPath();
    p.ellipse(50, 25, 50, 25, 0, 0, Math.PI * 2);
    const e = p.encode();
    expect(e[0]).toBe(5);
    expect(e.slice(1, 4)).toEqual([0, 100, 25]);
    expect(e.filter((v, i) => i > 0 && v === 2 && (i - 4) % 7 === 0)).toHaveLength(4);
    expect(e.slice(-2).map((v) => Math.round(v * 1e6) / 1e6)).toEqual([100, 25]);
  });

  it("paintContent d'un document (trait, forme remplie, rectangle) : enregistré sans méthode manquante (S5)", () => {
    const doc = realCore.blank();
    const p = doc.pageIds()[0] ?? "";
    doc.apply({ type: "CommitStroke", page: p, points: new Float32Array([0, 10, 0.5, 50, 10, 0.5, 90, 40, 0.5]), style: { color: "#000000", width: 4 } });
    doc.apply({ type: "AddShape", page: p, shape: "ellipse", x0: 100, y0: 100, x1: 200, y1: 160, style: { color: "#1d4ed8", width: 4 }, fill: "#fef08a" });
    doc.apply({ type: "AddShape", page: p, shape: "rect", x0: 300, y0: 100, x1: 400, y1: 160, style: { color: "#000000", width: 2 }, fill: null });
    const r = rec();
    r.page(842, 473.625);
    new Canvas2DRenderer(asCtx(new FakeCtx()), null, doc, { makePath: () => new RecordingPath() as unknown as Path2D })
      .paintContent(ctx(r), { id: p, elementIds: doc.elementIds(p) }, { x0: 0, y0: 0, x1: 1920, y1: 1080 }, 842 / 1920);
    const l = r.encode();
    expect(l.drawn).toHaveLength(1);
    expect(l.drawn[0]).toBeGreaterThanOrEqual(3); // ellipse remplie puis tracée, rectangle tracé (et le trait si le cœur rend son contour)
  });

  it("OG73 T17 axes : paintContent d'une page avec axes et cases : enregistré sans méthode manquante", () => {
    const doc = realCore.blank();
    const p = doc.pageIds()[0] ?? "";
    doc.apply({ type: "Fill", page: p, target: { kind: "cells", id: null, rings: [[120, 120, 160, 120, 160, 160, 120, 160]] }, color: "#dc2626" });
    const lv = { spacingX: 40, spacingY: 40, originX: 200, originY: 200, color: "#7b68ee", line: "solid", lineWidth: 1, snap: false, visible: true };
    doc.apply({ type: "SetGrid", page: p, grid: { visible: true, snap: false, above: false, levels: [{ ...lv, kind: "squares" }, { ...lv, kind: "axes", lineWidth: 2 }] } });
    const r = rec();
    r.page(842, 473.625);
    new Canvas2DRenderer(asCtx(new FakeCtx()), null, doc, { makePath: () => new RecordingPath() as unknown as Path2D })
      .paintContent(ctx(r), { id: p, elementIds: doc.elementIds(p) }, { x0: 0, y0: 0, x1: 1920, y1: 1080 }, 842 / 1920);
    const l = r.encode();
    expect(l.texts).toEqual(expect.arrayContaining(["0", "x", "y"]));
    expect(l.drawn[0]).toBeGreaterThan(0);
  });

  it("image rognée (C5) : rognage par clip puis drawImage à 5 arguments, jamais 9 (export vectoriel, C12)", () => {
    const doc = realCore.blank();
    const p = doc.pageIds()[0] ?? "";
    const asset = { id: "ab".repeat(32), name: "a.png", mime: "image/png", size: 3 };
    const id = doc.apply({ type: "AddImage", page: p, asset, w: 200, h: 150, matrix: [1, 0, 0, 1, 0, 0] }).ids[0] ?? "";
    doc.apply({ type: "SetImageParams", id, params: { crop: [40, 30, 120, 90] }, matrix: [1, 0, 0, 1, 40, 30] });
    const bmp = { width: 200, height: 150 } as unknown as CanvasImageSource;
    const r = rec();
    r.page(842, 473.625);
    new Canvas2DRenderer(asCtx(new FakeCtx()), null, doc, { images: { bitmap: () => bmp } })
      .paintContent(ctx(r), { id: p, elementIds: doc.elementIds(p) }, { x0: 0, y0: 0, x1: 1920, y1: 1080 }, 1);
    const l = r.encode();
    const ops = Array.from(l.ops);
    // ... OP.image, matrice (6), index, x, y, w, h, alpha, puis les restore (image, page)
    expect(ops.slice(-8, -3)).toEqual([-40, -30, 200, 150, 1]);
    expect(ops.slice(-16, -15)).toEqual([OP.image]);
    expect(ops.join(",")).toContain(`,${OP.clip},`);
    expect(ops.join(",")).toContain("1,120,0,1,120,90"); // le clip est le rectangle rogné 120 × 90
  });

  it("méthode Canvas 2D non enregistrée : lève, jamais en silence", () => {
    const r = rec() as unknown as { arc(): void };
    expect(() => r.arc()).toThrow(TypeError);
  });
});

// OG23 (plan, écart PDF) : une peinture d'alpha nul n'enregistre aucune opération ; krilla écrirait sinon un `S`
// d'opacité 0 au PDF.
describe("peinture transparente (OG23)", () => {
  it("peinture transparente : aucune opération (trait et fond), la peinture opaque reste", () => {
    const r = rec();
    const c = ctx(r);
    const empty = r.encode().ops.length;
    c.strokeStyle = "rgba(0, 0, 0, 0)";
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(10, 10);
    c.stroke();
    c.fillStyle = "rgba(0, 0, 0, 0)";
    c.fillRect(0, 0, 10, 10);
    expect(r.encode().ops.length).toBe(empty);
    c.strokeStyle = "#ff0000";
    c.stroke();
    const ops = r.encode().ops;
    expect(ops.length).toBeGreaterThan(empty);
    expect(ops[empty]).toBe(OP.stroke);
  });

  it("OG73 : paintContent d'une page avec grille et cases coloriées : enregistré sans méthode manquante", () => {
    const doc = realCore.blank();
    const p = doc.pageIds()[0] ?? "";
    doc.apply({ type: "SetGrid", page: p, grid: { visible: true, snap: false, above: false, levels: [{ kind: "squares", spacingX: 40, spacingY: 40, originX: 0, originY: 0, color: "#7b68ee", line: "solid", lineWidth: 1, snap: false, visible: true }] } });
    doc.apply({ type: "Fill", page: p, target: { kind: "cells", id: null, rings: [[0, 0, 40, 0, 40, 40, 0, 40], [80, 0, 120, 0, 120, 40, 80, 40]] }, color: "#dc2626" });
    const r = rec();
    r.page(842, 473.625);
    new Canvas2DRenderer(asCtx(new FakeCtx()), null, doc, { makePath: () => new RecordingPath() as unknown as Path2D })
      .paintContent(ctx(r), { id: p, elementIds: doc.elementIds(p) }, { x0: 0, y0: 0, x1: 1920, y1: 1080 }, 842 / 1920);
    expect(r.encode().drawn[0]).toBeGreaterThanOrEqual(1);
  });
});

describe("OG91 (D14) export du texte justifié", () => {
  it("OG91 (D14) export d'un texte justifié à interligne 2 : mêmes positions qu'à l'écran", () => {
    const doc = realCore.blank();
    const p = doc.pageIds()[0] ?? "";
    doc.apply({ type: "SetText", page: p, id: null, x: 0, y: 0, content: "aa bb cc dd ee", color: "#000000", size: 20, boxWidth: 85, boxHeight: 80, look: { textAlign: "justify", lineHeight: 2 } });
    const r = rec();
    r.page(842, 473.625);
    const spy = vi.spyOn(r, "fillText");
    new Canvas2DRenderer(asCtx(new FakeCtx()), null, doc).paintContent(ctx(r), { id: p, elementIds: doc.elementIds(p) }, { x0: 0, y0: 0, x1: 1920, y1: 1080 }, 1);
    expect(spy.mock.calls.map(([t, x, y]) => [t, x, y])).toEqual([["aa", 0, 0], [" ", 20, 0], ["bb", 32.5, 0], [" ", 52.5, 0], ["cc", 65, 0], ["dd ee", 0, 40]]);
  });
});

/** Flux témoin G2 (OH68 T7), joué aussi par `pdf.rs` : page 100 × 100, linéaire (0, 0) → (100, 0) rouge → bleu. */
const G2 = [1, 100, 100, 9, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 100, 0, 0, 2, 0, 255, 0, 0, 1, 1, 0, 0, 255, 1, 0, 5, 0, 0, 0, 1, 100, 0, 1, 100, 100, 1, 0, 100, 3];

describe("OH68 (D24) dégradé à l'export PDF", () => {
  // Patron écarté : `OP.fill` à la couleur du milieu (l'export perdrait le dégradé) ; ici le flux porte le code 9.
  it("G2 : rect 100 × 100 rempli d'un linéaire rouge → bleu = flux témoin G2", () => {
    const r = rec();
    r.page(100, 100);
    const g = ctx(r).createLinearGradient(0, 0, 100, 0);
    g.addColorStop(0, "#ff0000");
    g.addColorStop(1, "#0000ff");
    ctx(r).fillStyle = g;
    r.fillRect(0, 0, 100, 100);
    expect(Array.from(r.encode().ops)).toEqual(G2);
    expect(r.encode().drawn).toEqual([1]);
  });

  it("G2 : globalAlpha 0,5 multiplie l'alpha des arrêts ; fillStyle couleur ensuite : retour à OP.fill", () => {
    const r = rec();
    r.page(10, 10);
    r.globalAlpha = 0.5;
    const g = ctx(r).createRadialGradient(5, 5, 0, 5, 5, 5);
    g.addColorStop(0, "rgba(255, 0, 0, 0.5)");
    g.addColorStop(1, "#0000ff");
    ctx(r).fillStyle = g;
    r.fillRect(0, 0, 10, 10);
    r.fillStyle = "#ff0000";
    r.fillRect(0, 0, 1, 1);
    const ops = Array.from(r.encode().ops).slice(3);
    expect(ops.slice(0, 26)).toEqual([OP.gradient, ...ID, 1, 5, 5, 0, 5, 5, 5, 2, 0, 255, 0, 0, 0.25, 1, 0, 0, 255, 0.5, 0]);
    expect(ops.slice(26, 40)).toEqual([5, 0, 0, 0, 1, 10, 0, 1, 10, 10, 1, 0, 10, 3]);
    expect(ops.slice(40, 51)).toEqual([OP.fill, ...ID, 255, 0, 0, 0.5]);
    expect(r.encode().drawn).toEqual([2]);
  });

  it("G2 : paintGradient enregistré (découpe, repère cadre × m) : mêmes arrêts et même géométrie que le canvas, état rendu au restore", () => {
    const r = rec();
    r.page(200, 100);
    r.fillStyle = "#00ff00";
    r.beginPath();
    r.rect(10, 20, 100, 50);
    const g: Parameters<typeof paintGradient>[1] = {
      kind: "linear",
      m: [1, 0, 0, 1, 0, 0],
      x0: 0, y0: 0, r0: 0, x1: 1, y1: 0, r1: 0,
      stops: [{ offset: 0, color: "#ff0000" }, { offset: 0.25, color: "rgba(0, 128, 0, 0.5)" }, { offset: 1, color: "#0000ff" }],
    };
    expect(paintGradient(ctx(r), g, [100, 0, 0, 50, 10, 20])).toBe(true);
    r.fill();
    const rect = [5, 0, 10, 20, 1, 110, 20, 1, 110, 70, 1, 10, 70, 3];
    expect(Array.from(r.encode().ops).slice(3)).toEqual([
      OP.save,
      OP.clip, ...ID, 0, ...rect,
      OP.gradient, 100, 0, 0, 50, 10, 20, 0, 0, 0, 0, 1, 0, 0, 3, 0, 255, 0, 0, 1, 0.25, 0, 128, 0, 0.5, 1, 0, 0, 255, 1, 0,
      5, 0, 0, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1, 3,
      OP.restore,
      OP.fill, ...ID, 0, 255, 0, 1, 0, ...rect,
    ]);
  });
});

describe("OH68 : dégradé au trait (limite : couleur du premier arrêt)", () => {
  it("strokeStyle = dégradé : le trait prend la couleur du premier arrêt, sans lever", () => {
    const r = rec();
    r.page(10, 10);
    const g = ctx(r).createLinearGradient(0, 0, 10, 0);
    g.addColorStop(0, "#ff0000");
    g.addColorStop(1, "#0000ff");
    ctx(r).strokeStyle = g as never;
    expect(r.strokeStyle).toBe("rgba(255, 0, 0, 1)");
  });
});

describe("OS15 (E3-10)", () => {
  it("un très long contour s'enregistre en remplissage, trait et découpe", () => {
    const p = new RecordingPath();
    p.moveTo(0, 0);
    for (let i = 0; i < 200_000; i++) p.lineTo(i, i % 7);
    const ctx = new RecordingContext2D({} as CanvasRenderingContext2D);
    ctx.page(10, 10);
    expect(() => {
      ctx.fill(p);
      ctx.stroke(p);
      // `clip` découpe le chemin courant : le même long contour y est retracé.
      ctx.beginPath();
      ctx.moveTo(0, 0);
      for (let i = 0; i < 200_000; i++) ctx.lineTo(i, i % 7);
      ctx.clip();
    }).not.toThrow();
    // Trois fois le chemin entier (200 000 segments de 3 nombres), plus les en-têtes.
    expect(ctx.encode().ops.length).toBeGreaterThan(3 * 3 * 200_000);
  });
});
