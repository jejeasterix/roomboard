import { describe, expect, it, vi } from "vitest";
import type { Command } from "../core/api";
import { placeText } from "./place";

const target = (ok = true) => {
  const cmds: Command[] = [];
  const engine = {
    run: vi.fn((c: Command) => { cmds.push(c); return ok ? { pages: ["p1"], ids: ["t1"], removed: [], full: false, version: 2 } : null; }),
    select: vi.fn(),
    textStyle: () => ({ color: "#1e40af", size: 32 }),
    camera: () => ({ zoom: 1, tx: 0, ty: 0 }),
    state: () => ({ page: "p1" }),
  };
  const stage = { getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 600 }) } as unknown as HTMLElement;
  return { t: { engine: engine as never, stage, measure: (s: string, size: number) => s.length * size * 0.5 }, engine, cmds };
};

describe("chance/place (DA-4)", () => {
  it("SetText id null, contenu = le texte, style courant, centré sur la vue ; texte choisi", () => {
    const { t, engine, cmds } = target();
    expect(placeText(t, "7")).toBe("t1");
    const c = cmds[0]!;
    expect(c).toMatchObject({ type: "SetText", page: "p1", id: null, content: "7", color: "#1e40af", size: 32 });
    if (c.type !== "SetText") throw new Error("SetText attendu");
    expect(c.x + c.boxWidth / 2).toBeCloseTo(400, 0);
    expect(c.boxHeight).toBeGreaterThan(0);
    expect(engine.select).toHaveBeenCalledWith(["t1"]);
  });
  it("refus du moteur ou texte vide : null, rien choisi", () => {
    const { t, engine } = target(false);
    expect(placeText(t, "7")).toBeNull();
    expect(placeText(t, "")).toBeNull();
    expect(engine.select).not.toHaveBeenCalled();
  });
});
