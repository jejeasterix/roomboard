import { describe, expect, it, vi } from "vitest";
import type { SideStep } from "../engine/engine";
import type { ToolContext } from "../engine/tools/tool";
import { DEFAULT_PREFS } from "../instruments/model";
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
    const b = board();
    host.pose(b, "ruler");
    host.pose(b, "compass");
    const [r, c] = host.storeOf(b).onPage("p1");
    expect([r!.x, r!.y]).toEqual([(500 - 100) / 2, (300 - 50) / 2]);
    expect([c!.x, c!.y]).toEqual([(500 + POSE_OFFSET_PX - 100) / 2, (300 + POSE_OFFSET_PX - 50) / 2]);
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
});
