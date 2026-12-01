import { afterEach, describe, expect, it, vi } from "vitest";
import { ACTIVITY_CARD_MAX_SIDE, ACTIVITY_CARD_SCALE, CASE_COLOR, cardSize, drawActivityCard, paintVue } from "./activity-card";
import { newActivity, readActivityAsset, withRows } from "./activity-file";
import { withPngText } from "../platform/png-text";
import { ACTIVITY_KEY, encodeActivity } from "./activity-file";
import type { Vue } from "./printable";

function fakeCtx() {
  const calls: string[] = [];
  const ctx = new Proxy({ canvas: {} } as Record<string, unknown>, {
    get: (t, k: string) => (k in t ? t[k] : (...a: unknown[]) => { calls.push(`${k}:${a.join(",")}`); return { width: 10 }; }),
    set: (t, k: string, v) => { t[k] = v; calls.push(`set ${k}=${String(v)}`); return true; },
  });
  return { ctx: ctx as unknown as CanvasRenderingContext2D, calls };
}
afterEach(() => vi.unstubAllGlobals());

describe("carte de l'activité (T5)", () => {
  it("cardSize : 2 fois la boîte, 2 048 au plus de côté", () => {
    expect([ACTIVITY_CARD_SCALE, ACTIVITY_CARD_MAX_SIDE]).toEqual([2, 2048]);
    expect(cardSize(960, 600)).toEqual({ pw: 1920, ph: 1200 });
    expect(cardSize(2000, 1000)).toEqual({ pw: 2048, ph: 1024 });
    expect(cardSize(0, 0)).toEqual({ pw: 1, ph: 1 });
  });
  it("paintVue peint le texte, les cases en #6044EB et les lignes", () => {
    const { ctx, calls } = fakeCtx();
    const vue: Vue = { largeur: 100, hauteur: 50, traces: [
      { k: "texte", x: 5, y: 20, taille: 14, texte: "Bonjour", gras: true, ton: "titre" },
      { k: "case", x: 5, y: 30, cote: 12 },
      { k: "ligne", x1: 5, x2: 90, y: 45 },
    ] };
    paintVue(ctx, vue);
    expect(CASE_COLOR).toBe("#6044EB");
    expect(calls.some((c) => c.startsWith("fillText:Bonjour"))).toBe(true);
    expect(calls).toContain(`set strokeStyle=${CASE_COLOR}`);
    expect(calls.some((c) => c.startsWith("strokeRect:5,30,12,12"))).toBe(true);
    expect(calls.some((c) => c.startsWith("lineTo:90,45"))).toBe(true);
  });
  it("drawActivityCard : PNG lisible par readActivityAsset", async () => {
    let size = [0, 0];
    class Fake {
      constructor(w: number, h: number) { size = [w, h]; }
      getContext() { const { ctx } = fakeCtx(); return Object.assign(ctx, { getImageData: () => ({ data: new Uint8ClampedArray(size[0]! * size[1]! * 4) }) }); }
    }
    vi.stubGlobal("OffscreenCanvas", Fake);
    const a = withRows(newActivity("quiz"), [{ question: "Q", bonne: "A", mauvaise1: "B", mauvaise2: "", mauvaise3: "" }]);
    const png = await drawActivityCard(a, 960, 600);
    expect(size).toEqual([1920, 1200]);
    const carried = withPngText(png, ACTIVITY_KEY, encodeActivity(a));
    expect(readActivityAsset(carried, "activite.png")).toMatchObject({ etat: "connue" });
  });
});
