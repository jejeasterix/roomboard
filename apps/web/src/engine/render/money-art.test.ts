import { describe, expect, it } from "vitest";
import type { ElementView, ShapeData } from "../../core/api";
import { parseMoneyMark } from "../../core/money-mark";
import { INK } from "../maths/kind";
import { MONEY_VALUES } from "../maths/currencies";
import { Canvas2DRenderer, exportPainterOptions } from "./canvas2d";
import { EURO_COINS } from "./euro-coins";
import type { ImageSource } from "./image-cache";
import { moneyFace } from "./money-art";
import { RecordingContext2D, RecordingPath } from "./record-ctx";

const JPEG = { width: 340, height: 176 };
function record(views: readonly ElementView[], note: boolean, plainNotes?: ReadonlySet<string>) {
  const rec = new RecordingContext2D({ fillStyle: "#000000", font: "", measureText: (t: string) => ({ width: t.length * 10 }) as TextMetrics });
  rec.page(2000, 1000);
  const ctx = rec as unknown as CanvasRenderingContext2D;
  const images: ImageSource = { bitmap: () => (note ? (JPEG as unknown as CanvasImageSource) : null) };
  const source = { element: (id: string) => views.find((v) => v.id === id) ?? null, gridLines: () => null, bounds: () => null };
  new Canvas2DRenderer(ctx, null, source as never, exportPainterOptions(images, { makePath: () => new RecordingPath() as unknown as Path2D }))
    .paintContent(ctx, { id: "p", elementIds: views.map((v) => v.id), ...(plainNotes ? { plainNotes } : {}) }, { x0: 0, y0: 0, x1: 2000, y1: 1000 }, 1);
  return rec.encode();
}
const placed = (mark: string, over: object = {}): ElementView => {
  const v = MONEY_VALUES.find((x) => x.mark === mark)!;
  return { id: mark, kind: "shape", transform: [1, 0, 0, 1, 10, 10], style: { color: INK, width: 2 }, shape: { shape: v.kind === "note" ? "rect" : "ellipse", w: v.w, h: v.h, fill: v.fill, label: v.text }, look: { relief: "slab", money: v.mark }, ...over } as unknown as ElementView;
};

/** Textes peints sans rotation : boîte et taille, unités de la forme. */
function texts(mark: string): { text: string; size: number; x0: number; x1: number; y0: number; y1: number }[] {
  const v = MONEY_VALUES.find((x) => x.mark === mark)!;
  const out: ReturnType<typeof texts> = [];
  let m: [number, number, number, number, number, number] = [1, 0, 0, 1, 0, 0];
  const stack: (typeof m)[] = [];
  const mul = ([a, b, c, d, e, f]: number[]): void => { const [p, q, r, s, t, u] = m; m = [p * a! + r * b!, q * a! + s * b!, p * c! + r * d!, q * c! + s * d!, p * e! + r * f! + t, q * e! + s * f! + u]; };
  const ctx = new Proxy({ font: "" } as Record<string, unknown>, {
    get: (o, k: string) => {
      if (k === "measureText") return (t: string) => ({ width: t.length * 0.65 * Number(/([\d.]+)px/.exec(String(o["font"]))![1]) });
      if (k === "save") return () => void stack.push(m);
      if (k === "restore") return () => void (m = stack.pop()!);
      if (k === "transform") return (...n: number[]) => mul(n);
      if (k === "fillText") return (text: string, x: number, y: number) => {
        const px = Number(/([\d.]+)px/.exec(String(o["font"]))![1]);
        if (Math.abs(m[1]) > 1e-9) return;
        const at = (dx: number, dy: number) => [m[0] * (x + dx) + m[4], m[3] * (y + dy) + m[5]] as const;
        const [[x0, y0], [x1, y1]] = [at(0, -0.7 * px), at(text.length * 0.65 * px, 0)];
        out.push({ text, size: px * m[3], x0, x1, y0, y1 });
      };
      return k in o ? o[k] : () => undefined;
    },
    set: (o, k: string, x) => ((o[k] = x), true),
  });
  moneyFace(parseMoneyMark(mark)!, () => null)!.paint(ctx as unknown as CanvasRenderingContext2D, { shape: v.kind === "note" ? "rect" : "ellipse", w: v.w, h: v.h, fill: v.fill } as ShapeData);
  return out;
}

describe("vrai dessin des pièces et des billets (OT91)", () => {
  it("chaque pièce a son dessin : aplats et traits, ni image ni texte écrit", () => {
    for (const v of MONEY_VALUES.filter((x) => x.kind === "coin" && x.real)) {
      const r = record([placed(v.mark)], false);
      expect(r.images, v.label).toEqual([]);
      expect(r.texts, v.label).toEqual([]);
      expect(r.drawn[0], v.label).toBeGreaterThan(15);
      expect(EURO_COINS.get(v.value)!.marks[0].stars, v.label).toHaveLength(12);
    }
    expect(EURO_COINS.size).toBe(8);
  });
  it("billet : l'image entière, dans toute la boîte, opaque ; aucun texte dessus", () => {
    const r = record([placed("EUR/note/500")], true);
    expect(r.images).toEqual([JPEG]);
    expect(r.texts).toEqual([]);
    const at = r.ops.findIndex((op, i) => op === 8 && r.ops[i + 10] === 360 && r.ops[i + 11] === 186);
    expect([...r.ops.slice(at + 7, at + 13)]).toEqual([0, 0, 0, 360, 186, 1]);
  });
  it("dessin schématique et sa valeur écrite : image pas lue, billet refusé à l'impression, objet recoloré ou transparent", () => {
    const note = placed("EUR/note/500");
    const red = placed("EUR/note/500", { style: { color: "#dc2626", width: 2 } });
    const pale = placed("EUR/note/500", { look: { relief: "slab", money: "EUR/note/500", opacity: 40 } });
    for (const r of [record([note], false), record([note], true, new Set(["EUR/note/500"])), record([red], true), record([pale], true)]) {
      expect(r.images).toEqual([]);
      expect(r.texts.join(" ")).toBe("5 € spécimen");
    }
    expect(record([placed("EUR/coin/200", { look: { relief: "slab", money: "JPY/coin/200" } })], true).texts).toEqual(["2 €"]);
  });
});

describe("dessin simplifié (OT93)", () => {
  const PLAIN = MONEY_VALUES.filter((v) => !v.real);
  it("aplats, traits et texte, jamais d'image ; la valeur, la monnaie en lettres, et « pour jouer » sur chaque billet", () => {
    for (const v of PLAIN) {
      const r = record([placed(v.mark)], true);
      const [amount, unit] = [v.label.slice(0, v.label.lastIndexOf(" ")), v.label.slice(v.label.lastIndexOf(" ") + 1)];
      expect(r.images, v.mark).toEqual([]);
      expect(r.texts, v.mark).toEqual(v.kind === "coin" ? [amount, unit] : [amount, amount, unit, "pour jouer"]);
    }
  });
  it("texte dans la pièce et dans le billet, à toute valeur (mesure large : 0,65 fois la taille par caractère)", () => {
    for (const v of PLAIN) for (const t of texts(v.mark)) {
      expect(t.x0, `${v.mark} ${t.text}`).toBeGreaterThanOrEqual(0);
      expect(t.x1, `${v.mark} ${t.text}`).toBeLessThanOrEqual(v.w);
      if (v.look?.core !== undefined) expect(Math.max(...[t.y0, t.y1].flatMap((y) => [t.x0, t.x1].map((x) => Math.hypot(x - v.w / 2, y - v.h / 2)))), `${v.mark} ${t.text} dans le cœur`).toBeLessThan(0.41 * v.w);
      if (v.look?.hole !== undefined) expect(Math.max(t.y0 - v.h / 2, v.h / 2 - t.y1), `${v.mark} ${t.text} hors du trou`).toBeGreaterThan(v.look.hole * 2.5);
    }
  });
  it("lisible du fond de la salle : valeur de 26 unités au moins, monnaie de 13 sur une pièce et 28 sur un billet, « pour jouer » de 24", () => {
    for (const v of PLAIN) {
      const all = texts(v.mark);
      const size = (text: string) => Math.max(...all.filter((t) => t.text === text).map((t) => t.size));
      expect(size(v.label.slice(0, v.label.lastIndexOf(" "))), v.mark).toBeGreaterThanOrEqual(26);
      expect(size(v.label.slice(v.label.lastIndexOf(" ") + 1)), v.mark).toBeGreaterThanOrEqual(v.kind === "coin" ? 13 : 28);
      if (v.kind === "note") expect(size("pour jouer")).toBeGreaterThanOrEqual(24);
    }
  });
  it("monnaie inconnue : la forme et son texte, sans erreur", () => {
    const r = record([placed("EUR/coin/200", { look: { relief: "slab", money: "XYZ/coin/200" } })], true);
    expect(r.texts).toEqual(["2 €"]);
    expect(r.images).toEqual([]);
  });
  it("billet en livres : l'image de la Banque d'Angleterre, sans texte dessus ; refusé à l'impression : dessin simple", () => {
    expect(record([placed("GBP/note/2000")], true)).toMatchObject({ images: [JPEG], texts: [] });
    expect(record([placed("GBP/note/2000")], true, new Set(["GBP/note/2000"])).texts.join(" ")).toBe("20 livres spécimen");
  });
});
