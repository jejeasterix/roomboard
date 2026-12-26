import { describe, expect, it, vi } from "vitest";
import type { Command } from "../core/api";
import { chronometrer, DELAI_TEST_MS, dureeSousLimite } from "../test-support/duree-sous-charge";
import { realCore } from "../test-support/real-core";
import { placeResult, type ResultPart, type TakenRect } from "./place";

const picture = { name: "chat", blob: new Blob(["x"], { type: "image/webp" }), w: 400, h: 200, url: "", image: () => null, ready: async () => undefined };
function target(o: { busy?: TakenRect[]; elements?: { x0: number; y0: number; x1: number; y1: number }[]; zoom?: number; refuse?: boolean; gone?: boolean; frame?: boolean; panel?: TakenRect; at?: [number, number] } = {}) {
  const zoom = o.zoom ?? 1;
  let panel = o.panel;
  const elements = [...(o.elements ?? [])];
  const lots: Command[][] = [];
  const engine = {
    runAll: vi.fn((cs: readonly Command[]) => {
      lots.push([...cs]);
      for (const c of cs) {
        if (c.type === "SetText") elements.push({ x0: c.x, y0: c.y, x1: c.x + c.boxWidth, y1: c.y + c.boxHeight });
        if (c.type === "AddImage") elements.push({ x0: c.matrix[4], y0: c.matrix[5], x1: c.matrix[4] + c.w * c.matrix[0], y1: c.matrix[5] + c.h * c.matrix[3] });
      }
      return o.refuse === true ? null : { pages: ["p1"], ids: cs.map((_, i) => `e${lots.length}-${i}`), removed: [], full: false, version: 2 };
    }),
    select: vi.fn(),
    textStyle: () => ({ color: "#1e40af", size: 32 }),
    camera: () => ({ zoom, tx: o.at?.[0] ?? 0, ty: o.at?.[1] ?? 0 }),
    state: () => ({ page: "p1" }),
  };
  const doc = {
    page: () => ({ width: 1920, height: 1080, mode: o.frame === true ? "page" : "infinite" }),
    elementIds: () => elements.map((_, i) => String(i)),
    bounds: ([id]: readonly string[]) => elements[Number(id)] ?? null,
  };
  const put = vi.fn(async () => "sha");
  const stage = { getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 800 }) } as unknown as HTMLElement;
  const t = { engine: engine as never, doc: doc as never, assets: { put }, stage, measure: (s: string, size: number) => s.length * size * 0.5, busy: () => [...(o.busy ?? []), ...(panel === undefined ? [] : [panel])], panel: () => (panel === undefined ? null : { open: panel, folded: { x: panel.x, y: panel.y, w: 60, h: 100 }, fold: () => { panel = undefined; } }), alive: () => o.gone !== true };
  return { t, lots, engine, elements, put };
}
const text = (s: string): ResultPart => ({ type: "text", text: s });
const crosses = (a: { x0: number; y0: number; x1: number; y1: number }, b: { x0: number; y0: number; x1: number; y1: number }) => a.x1 > b.x0 && a.x0 < b.x1 && a.y1 > b.y0 && a.y0 < b.y1;

describe("OT79 : le résultat sur la page", () => {
  it("calcul en grand, texte ordinaire, couleur courante ; l'outil en main reste, rien n'est choisi", async () => {
    const { t, lots, engine } = target();
    expect(await placeResult(t, "4 × 3 = 12", [])).toEqual(["e1-0"]);
    const [c] = lots[0]!;
    expect(c).toMatchObject({ type: "SetText", page: "p1", id: null, content: "4 × 3 = 12", color: "#1e40af", size: 72 });
    expect(engine.select).not.toHaveBeenCalled();
  });
  it("même grandeur à l'écran quel que soit le zoom", async () => {
    const { t, lots } = target({ zoom: 0.5 });
    await placeResult(t, "12", []);
    expect(lots[0]![0]).toMatchObject({ size: 144 });
  });
  it("jamais sur une fenêtre, une barre, un dé ni un objet de la page ; trois jets de suite ne se recouvrent pas", async () => {
    const busy: TakenRect[] = [{ x: 0, y: 0, w: 1280, h: 140 }, { x: 860, y: 90, w: 400, h: 600 }, { x: 0, y: 700, w: 460, h: 100 }];
    const { t, elements } = target({ busy, elements: [{ x0: 300, y0: 150, x1: 700, y1: 300 }] });
    for (let i = 0; i < 3; i++) await placeResult(t, "4 + 2 + 3 = 9", []);
    expect(elements).toHaveLength(4);
    elements.forEach((a, i) => {
      for (const b of elements.slice(i + 1)) expect(crosses(a, b)).toBe(false);
      if (i > 0) for (const r of busy) expect(crosses(a, { x0: r.x, y0: r.y, x1: r.x + r.w, y1: r.y + r.h })).toBe(false);
      if (i > 0) expect(a.x0 >= 0 && a.x1 <= 1280 && a.y0 >= 0 && a.y1 <= 800).toBe(true);
    });
  });
  it("petits objets partout : plus petit, dans une place libre, plutôt que sur l'un d'eux", async () => {
    const elements = Array.from({ length: 60 }, (_, i) => ({ x0: 20 + (i % 6) * 210, y0: 20 + Math.floor(i / 6) * 90, x1: 28 + (i % 6) * 210, y1: 28 + Math.floor(i / 6) * 90 }));
    const { t, elements: all } = target({ elements });
    await placeResult(t, "4 + 2 + 3 = 9", []);
    for (const e of elements) expect(crosses(all.at(-1)!, e)).toBe(false);
  });
  it("place étroite : plus petit plutôt que par-dessus", async () => {
    const { t, elements, lots } = target({ busy: [{ x: 420, y: 0, w: 860, h: 800 }] });
    await placeResult(t, "6 + 6 + 6 + 6 + 6 = 30", []);
    const [c] = lots[0]!;
    expect(c!.type === "SetText" && c!.size < 72).toBe(true);
    expect(elements[0]!.x1).toBeLessThanOrEqual(420);
  });
  it("aucune place libre à cause du panneau d'options : il se replie ; assez de place : il reste", async () => {
    const wall: TakenRect = { x: 400, y: 0, w: 880, h: 800 };
    const a = target({ busy: [wall], panel: { x: 0, y: 0, w: 380, h: 800 } });
    await placeResult(a.t, "4 + 2 = 6", []);
    expect(a.t.busy()).toEqual([wall]);
    expect(a.elements[0]!.x1).toBeLessThanOrEqual(400);
    const b = target({ panel: { x: 0, y: 0, w: 380, h: 800 } });
    await placeResult(b.t, "4 + 2 = 6", []);
    expect(b.t.busy()).toHaveLength(1);
    expect(b.elements[0]!.x0).toBeGreaterThanOrEqual(380);
  });
  it("aucune place libre : posé quand même, en grand, dans l'écran ; le panneau, qui n'y est pour rien, reste", async () => {
    const { t, elements, lots } = target({ elements: [{ x0: -50, y0: -50, x1: 3000, y1: 3000 }], panel: { x: 0, y: 0, w: 380, h: 800 } });
    expect(await placeResult(t, "12", [])).not.toBeNull();
    expect(t.busy()).toHaveLength(1);
    const e = elements.at(-1)!;
    expect(lots[0]![0]).toMatchObject({ size: 72 }); // rien à gagner à écrire petit
    expect(e.x0 >= 0 && e.y0 >= 0 && e.x1 <= 1280 && e.y1 <= 800).toBe(true);
  });
  it("page à bords : dans la page, pas à côté", async () => {
    // Page de 768 × 432 px, à droite de l'écran : le milieu de l'écran est hors d'elle.
    const { t, elements } = target({ zoom: 0.4, frame: true, at: [700, 300] });
    await placeResult(t, "12", []);
    expect(elements[0]!.x0).toBeGreaterThanOrEqual(0);
    expect(elements[0]!.y0).toBeGreaterThanOrEqual(0);
    expect(elements[0]!.x1).toBeLessThanOrEqual(1920);
    expect(elements[0]!.y1).toBeLessThanOrEqual(1080);
  });
  it("calcul, mots et images : un seul lot, dans l'ordre, sans se recouvrir ; l'image garde ses proportions", async () => {
    const { t, lots, elements, put } = target();
    await placeResult(t, "4 + 2 = 6", [text("chat"), { type: "image", picture }, text("loup")]);
    expect(lots).toHaveLength(1);
    expect(lots[0]!.map((c) => (c.type === "SetText" ? c.content : c.type))).toEqual(["4 + 2 = 6", "chat", "AddImage", "loup"]);
    const im = lots[0]![2]!;
    if (im.type !== "AddImage") throw new Error("image attendue");
    expect(im).toMatchObject({ asset: { id: "sha", name: "chat", mime: "image/webp", size: 1 }, w: 400, h: 200 });
    expect(im.matrix[0]).toBe(im.matrix[3]);
    expect(put).toHaveBeenCalledTimes(1);
    elements.forEach((a, i) => { for (const b of elements.slice(i + 1)) expect(crosses(a, b)).toBe(false); });
    expect(elements[1]!.x0).toBeLessThan(elements[2]!.x0);
    expect(elements[2]!.x0).toBeLessThan(elements[3]!.x0);
  });
  it("vrai cœur : un objet qui dépasse de l'écran n'est pas recouvert", async () => {
    const doc = realCore.blank("infinite");
    const page = doc.pageIds()[0]!;
    const put = (x: number, y: number): void => void doc.apply({ type: "SetText", page, id: null, x, y, content: "phrase", color: "#000000", size: 100, boxWidth: 1500, boxHeight: 300, spans: [{ text: "phrase", attrs: {} }] });
    put(-200, -100); // dépasse en haut et à gauche
    const { t, elements, lots } = target();
    await placeResult({ ...t, doc, engine: { ...(t.engine as object), state: () => ({ page }) } as never }, "4 × 3 = 12", []);
    expect(lots).toHaveLength(1);
    expect(elements[0]!.y0).toBeLessThan(400); // la recherche part bien du haut, où est l'objet
    expect(crosses(elements[0]!, doc.bounds(doc.elementIds(page))!)).toBe(false);
  });
  it("page de 3 000 objets sans place : moins d'une seconde", async () => {
    const { t } = target({ elements: Array.from({ length: 3000 }, (_, i) => ({ x0: (i % 60) * 21, y0: Math.floor(i / 60) * 16, x1: (i % 60) * 21 + 30, y1: Math.floor(i / 60) * 16 + 25 })) });
    await dureeSousLimite(1000, () => chronometrer(async () => void (await placeResult(t, "4 × 3 = 12", [text("chat"), text("loup")]))));
  }, DELAI_TEST_MS);
  it("rien à poser, refus du moteur, onglet fermé pendant la lecture d'une image : null", async () => {
    const a = target();
    expect(await placeResult(a.t, null, [])).toBeNull();
    const b = target({ refuse: true });
    expect(await placeResult(b.t, "7", [])).toBeNull();
    const c = target({ gone: true });
    expect(await placeResult(c.t, null, [{ type: "image", picture }])).toBeNull();
    expect(c.lots).toHaveLength(0);
  });
});
