import { describe, expect, it, vi } from "vitest";
import { IDENTITY } from "../camera";
import { createFadingInk } from "../fading-ink";
import { NO_LIVE, type ToolContext } from "./tool";
import { createLaserTool } from "./laser";

const s = (x: number, y: number) => ({ x, y, pressure: 0.5, tiltX: 0, tiltY: 0, t: 0 });
function ctxWith(fading = createFadingInk(), t = { now: 0 }) {
  const run = vi.fn(() => null);
  const ctx = { doc: {} as never, page: () => "p1", camera: () => IDENTITY, run, fading, now: () => t.now } as unknown as ToolContext;
  return { ctx, run, fading, t };
}
describe("pointeur laser (OH12, O2)", () => {
  it("un glisser nourrit la traînée, n'écrit rien", () => {
    const { ctx, run, fading } = ctxWith();
    const tool = createLaserTool(ctx);
    tool.begin(1, [s(10, 10)]);
    tool.extend(1, [s(30, 10)], []);
    tool.close(1, "end");
    expect(run).not.toHaveBeenCalled();
    expect(fading.live(0, 1).length).toBeGreaterThan(0);
    expect(tool.live()).toBe(NO_LIVE);
    expect(tool.active()).toBe(false);
  });
  it("relâché : la traînée s'éteint en 1 s", () => {
    const { ctx, fading, t } = ctxWith();
    const tool = createLaserTool(ctx);
    tool.begin(1, [s(10, 10)]);
    tool.close(1, "end");
    t.now = 1001;
    expect(fading.active(1001)).toBe(false);
  });
  it("sans module (annotation du bureau) : inerte", () => {
    const run = vi.fn(() => null);
    const tool = createLaserTool({ doc: {} as never, page: () => "p1", camera: () => IDENTITY, run } as unknown as ToolContext);
    expect(() => { tool.begin(1, [s(0, 0)]); tool.close(1, "end"); }).not.toThrow();
    expect(run).not.toHaveBeenCalled();
  });
});
