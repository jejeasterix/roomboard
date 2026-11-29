import { describe, expect, it, vi } from "vitest";
import type { SideStep } from "../engine/engine";
import { DEFAULT_PREFS } from "./model";
import { createInstrumentStore } from "./store";

const scale = { unit: "cm" as const, perMm: 2, cell: null };
function setup() {
  const done: SideStep[] = [];
  const undone: SideStep[] = [];
  const savePrefs = vi.fn();
  let n = 0;
  const store = createInstrumentStore({ engine: { pushSideStep: (s) => void done.push(s) }, prefs: DEFAULT_PREFS, savePrefs, newId: () => `i${++n}` });
  const undo = (): void => { const s = done.pop()!; s.undo(); undone.push(s); };
  const redo = (): void => { const s = undone.pop()!; s.redo(); done.push(s); };
  return { store, done, undo, redo, savePrefs };
}

describe("magasin des instruments (OH45, DA-6)", () => {
  it("OH45 (DA-6) : poser : une étape, l'instrument est choisi ; Annuler le retire, Rétablir le remet", () => {
    const { store, done, undo, redo } = setup();
    const r = store.pose("ruler", "p1", [10, 20], scale);
    expect(done).toHaveLength(1);
    expect(done[0]!.page).toBe("p1");
    expect([r.id, r.x, r.y, store.chosen(), store.lastPosed()]).toEqual(["i1", 10, 20, "i1", "i1"]);
    undo();
    expect(store.all()).toHaveLength(0);
    expect(store.chosen()).toBeNull();
    redo();
    expect(store.get("i1")).toEqual(r);
  });
  it("OH45 (DA-6, #3) : par page : onPage ne rend que les instruments de la page, dans l'ordre de pose", () => {
    const { store } = setup();
    store.pose("ruler", "p1", [0, 0], scale);
    store.pose("compass", "p2", [0, 0], scale);
    store.pose("protractor", "p1", [0, 0], scale);
    expect(store.onPage("p1").map((i) => i.kind)).toEqual(["ruler", "protractor"]);
    expect(store.onPage("p2").map((i) => i.kind)).toEqual(["compass"]);
  });
  it("OH45 (DA-6, #8) : geste : update sans étape, settle une étape ; geste sans effet : aucune", () => {
    const { store, done, undo } = setup();
    const r = store.pose("ruler", "p1", [0, 0], scale);
    store.update(r.id, { ...r, x: 5 });
    store.update(r.id, { ...r, x: 9 });
    expect(done).toHaveLength(1);
    store.settle(r.id, r);
    expect(done).toHaveLength(2);
    store.settle(r.id, store.get(r.id)!);
    expect(done).toHaveLength(2);
    undo();
    expect(store.get(r.id)!.x).toBe(0);
  });
  it("OH45 (DA-6) : apply : une étape par appui ; remove : une étape, Annuler remet au même rang", () => {
    const { store, done, undo } = setup();
    store.pose("ruler", "p1", [0, 0], scale);
    const b = store.pose("set-square", "p1", [0, 0], scale);
    store.pose("compass", "p1", [0, 0], scale);
    store.apply(b.id, { ...b, angle: 15 });
    expect(done).toHaveLength(4);
    store.remove(b.id);
    expect(store.onPage("p1").map((i) => i.kind)).toEqual(["ruler", "compass"]);
    undo();
    expect(store.onPage("p1").map((i) => i.kind)).toEqual(["ruler", "set-square", "compass"]);
    expect(store.get(b.id)!.angle).toBe(15);
  });
  it("OH45 (DA-6) : choose et subscribe ; setPrefs fusionne et garde sur le poste ; la pose suit les réglages", () => {
    const { store, savePrefs } = setup();
    const seen = vi.fn();
    const stop = store.subscribe(seen);
    store.choose(null);
    store.setPrefs({ square: "30-60", snap: false });
    expect(savePrefs).toHaveBeenLastCalledWith({ ...DEFAULT_PREFS, square: "30-60", snap: false });
    expect(store.prefs().snap).toBe(false);
    const sq = store.pose("set-square", "p1", [0, 0], scale);
    expect(sq.square).toBe("30-60");
    expect(seen).toHaveBeenCalled();
    stop();
  });
});
