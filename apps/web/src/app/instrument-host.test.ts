import { describe, expect, it, vi } from "vitest";
import type { SideStep } from "../engine/engine";
import type { ToolContext } from "../engine/tools/tool";
import { DEFAULT_PREFS } from "../instruments/model";
import { defOf } from "../instruments/kinds";
import { scaleOf } from "../instruments/units";
import { createInstrumentHost, POSE_OFFSET_PX, type InstrumentBoard } from "./instrument-host";

const board = (): InstrumentBoard & { steps: SideStep[] } => {
  const steps: SideStep[] = [];
  return {
    steps,
    engine: { camera: () => ({ zoom: 2, tx: 100, ty: 50 }), state: () => ({ page: "p1" }) as never, pushSideStep: (s) => void steps.push(s) },
    doc: { page: () => null } as unknown as ToolContext["doc"],
    stage: { clientWidth: 1000, clientHeight: 600 },
  };
};
describe("hôte des instruments (OH45, #27)", () => {
  it("OH45 : un magasin par session ; deux sessions, deux magasins", () => {
    const host = createInstrumentHost({ prefs: () => DEFAULT_PREFS, savePrefs: () => undefined });
    const a = board();
    const b = board();
    expect(host.storeOf(a)).toBe(host.storeOf(a));
    expect(host.storeOf(a)).not.toBe(host.storeOf(b));
  });
  it("OH45 (#27) : pose au centre de la vue, 24 px de plus par instrument déjà posé, une étape chacun", () => {
    const host = createInstrumentHost({ prefs: () => DEFAULT_PREFS, savePrefs: () => undefined });
    const b: ReturnType<typeof board> = { ...board(), stage: { clientWidth: 4000, clientHeight: 2400 } };
    host.pose(b, "ruler");
    host.pose(b, "compass");
    const [r, c] = host.storeOf(b).onPage("p1");
    expect([r!.x, r!.y]).toEqual([(2000 - 100) / 2, (1200 - 50) / 2]);
    expect([c!.x, c!.y]).toEqual([(2000 + POSE_OFFSET_PX - 100) / 2, (1200 + POSE_OFFSET_PX - 50) / 2]);
    expect(b.steps).toHaveLength(2);
    expect(host.storeOf(b).chosen()).toBe(c!.id);
  });
  it("OH45 (DA-6) : réglages du poste lus à la création du magasin, gardés à chaque changement", () => {
    const savePrefs = vi.fn();
    const host = createInstrumentHost({ prefs: () => ({ ...DEFAULT_PREFS, square: "30-60" }), savePrefs });
    const b = board();
    host.pose(b, "set-square");
    expect(host.storeOf(b).onPage("p1")[0]!.square).toBe("30-60");
    host.storeOf(b).setPrefs({ snap: false });
    expect(savePrefs).toHaveBeenCalledWith(expect.objectContaining({ snap: false, square: "30-60" }));
  });
  it("OT36 (C24) : équerre plus large que la place libre à côté d'un panneau : elle reste dans la scène", () => {
    const host = createInstrumentHost({ prefs: () => ({ ...DEFAULT_PREFS, square: "30-60" }), savePrefs: () => undefined, bars: () => [{ x: 0, y: 0, w: 300, h: 900 }] });
    const b: InstrumentBoard = { ...board(), engine: { camera: () => ({ zoom: 0.667, tx: 0, ty: 0 }), state: () => ({ page: "p1" }) as never, pushSideStep: () => undefined }, stage: { clientWidth: 820, clientHeight: 1180 } };
    host.pose(b, "set-square");
    const i = host.storeOf(b).onPage("p1")[0]!;
    const xs = defOf("set-square").edges(i, { zoom: 0.667, scale: scaleOf(null, i.unit) }).flatMap((e) => (e.kind === "segment" ? [e.a[0] * 0.667, e.b[0] * 0.667] : []));
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...xs)).toBeLessThanOrEqual(820);
  });
  it("OT36 (C24) : chaque instrument s'ouvre entier entre les barres", () => {
    const bars = [{ x: 0, y: 0, w: 1280, h: 120 }, { x: 0, y: 730, w: 1280, h: 70 }];
    const host = createInstrumentHost({ prefs: () => DEFAULT_PREFS, savePrefs: () => undefined, bars: () => bars });
    for (const kind of ["set-square", "ruler", "protractor", "compass"] as const) {
      const b: InstrumentBoard = { ...board(), engine: { camera: () => ({ zoom: 0.667, tx: 0, ty: 0 }), state: () => ({ page: "p1" }) as never, pushSideStep: () => undefined }, stage: { clientWidth: 1280, clientHeight: 800 } };
      host.pose(b, kind);
      const i = host.storeOf(b).onPage("p1")[0]!;
      const geo = { zoom: 0.667, scale: scaleOf(null, i.unit) };
      const pts = defOf(kind).edges(i, geo).flatMap((e) => (e.kind === "segment" ? [e.a, e.b] : []));
      for (const [x, y] of pts) {
        expect(y * 0.667, `${kind} haut`).toBeGreaterThanOrEqual(120);
        expect(y * 0.667, `${kind} bas`).toBeLessThanOrEqual(730);
        expect(x * 0.667, `${kind} gauche`).toBeGreaterThanOrEqual(0);
        expect(x * 0.667, `${kind} droite`).toBeLessThanOrEqual(1280);
      }
    }
  });
});
