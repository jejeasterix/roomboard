import { describe, expect, it, vi } from "vitest";
import type { Command } from "../core/api";
import { placeCalculation, type PlaceTarget } from "./place";

const measure = (text: string, size: number): number => text.length * size * 0.5;
function setup(camera = { zoom: 1, tx: 0, ty: 0 }) {
  const run = vi.fn((_c: Command) => ({ pages: [], ids: ["t1"], removed: [], full: false, version: 2 }));
  const select = vi.fn();
  const stage = { getBoundingClientRect: () => ({ left: 100, top: 50, width: 800, height: 600 }) } as unknown as HTMLElement;
  const target = {
    engine: { run, select, textStyle: () => ({ color: "#112233", size: 24 }), camera: () => camera, state: () => ({ page: 2 }) },
    stage,
    measure,
  } as unknown as PlaceTarget;
  return { run, select, target };
}

describe("OH46 : poser le calcul sur la page", () => {
  it("OH46 : SetText id null centré sur le point, une commande, texte choisi", () => {
    const { run, select, target } = setup();
    const id = placeCalculation(target, "12 × 7 = 84", { x: 400, y: 250 });
    expect(id).toBe("t1");
    expect(run).toHaveBeenCalledTimes(1);
    const c = run.mock.calls[0]![0] as Extract<Command, { type: "SetText" }>;
    expect(c).toMatchObject({ type: "SetText", page: 2, id: null, content: "12 × 7 = 84", color: "#112233", size: 24 });
    const w = Math.ceil(measure("12 × 7 = 84", 24) + 24 / 8);
    expect(c.boxWidth).toBe(w);
    expect(c.x + c.boxWidth / 2).toBeCloseTo(300);
    expect(c.y + c.boxHeight / 2).toBeCloseTo(200);
    expect(select).toHaveBeenCalledWith(["t1"]);
  });
  it("OH46 : at nul : centre de la vue", () => {
    const { run, target } = setup();
    placeCalculation(target, "1 + 1 = 2", null);
    const c = run.mock.calls[0]![0] as Extract<Command, { type: "SetText" }>;
    expect(c.x + c.boxWidth / 2).toBeCloseTo(400);
    expect(c.y + c.boxHeight / 2).toBeCloseTo(300);
  });
});
