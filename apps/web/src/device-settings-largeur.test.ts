import { describe, expect, it } from "vitest";
import { createDeviceSettings, SIDEBAR_KEY, SIDEBAR_WIDTH_DEFAULT, SIDEBAR_WIDTH_MAX, SIDEBAR_WIDTH_MIN } from "./device-settings";

const kvOf = (init: Record<string, string> = {}) => {
  const m = new Map(Object.entries(init));
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
};

describe("OI60 : largeur de la barre latérale sur l'appareil", () => {
  it("bornes", () => expect([SIDEBAR_WIDTH_MIN, SIDEBAR_WIDTH_DEFAULT, SIDEBAR_WIDTH_MAX]).toEqual([196, 216, 480]));
  it("un ancien réglage sans largeur la laisse absente", () => {
    expect(createDeviceSettings(kvOf({ [SIDEBAR_KEY]: '{"tab":"pages","thumb":"s"}' })).sidebar()).toEqual({ tab: "pages", thumb: "s" });
  });
  it("gardée puis relue, arrondie", () => {
    const kv = kvOf();
    createDeviceSettings(kv).setSidebar({ tab: "pages", thumb: "m", width: 300.4 });
    expect(createDeviceSettings(kv).sidebar()).toEqual({ tab: "pages", thumb: "m", width: 300 });
  });
  it("hors bornes ou illisible : absente", () => {
    for (const w of ["195", "481", '"x"', "null", "1e999"]) {
      expect(createDeviceSettings(kvOf({ [SIDEBAR_KEY]: `{"tab":"pages","thumb":"m","width":${w}}` })).sidebar(), w).toEqual({ tab: "pages", thumb: "m" });
    }
  });
});
