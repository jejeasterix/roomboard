import { describe, expect, it } from "vitest";
import type { Command, ImageElement, Matrix } from "../core/api";
import { ACTIVITY_H, ACTIVITY_W, VIEW_SHARE, activityBox, placeActivity, replaceActivity, type ActivityPlaceDeps } from "./activity-place";
import { newActivity, readActivityAsset } from "./activity-file";
import { encodePng } from "../platform/png-encode";

const M: Matrix = [1, 0, 0, 1, 100, 50];
function setup() {
  const puts: Blob[] = [];
  const log: Command[] = [];
  const steps: number[] = [];
  const deps: ActivityPlaceDeps = {
    assets: { put: async (b) => { puts.push(b); return "a".repeat(64); } },
    runAll(cmds) {
      steps.push(cmds.length);
      let created: readonly string[] = [];
      for (const c of cmds) {
        const cmd = typeof c === "function" ? c(created) : c;
        log.push(cmd);
        if (cmd.type === "AddImage") created = ["nouveau"];
      }
      return created;
    },
    element: (id) => (id !== "vieux" ? null : { page: "p1", el: { kind: "image", id, transform: [2, 0, 0, 2, 7, 9], image: { asset: "x", w: 500, h: 400 } } as ImageElement }),
    rank: () => 3,
    card: async () => encodePng(1, 1, 4, new Uint8Array(4)),
  };
  return { deps, puts, log, steps };
}

describe("pose d'une activité (T5)", () => {
  it("placeActivity : AddImage d'activite.png, iTXt relu", async () => {
    const s = setup();
    const a = newActivity("quiz");
    expect(await placeActivity(s.deps, "p1", a, M, 960, 600)).toBe("nouveau");
    expect(s.log.filter((c) => c.type === "AddImage")).toHaveLength(1);
    expect(s.log[0]).toMatchObject({ type: "AddImage", page: "p1", w: 960, h: 600, matrix: M, asset: { name: "activite.png", mime: "image/png" } });
    expect(s.steps).toEqual([1]);
    expect(readActivityAsset(new Uint8Array(await s.puts[0]!.arrayBuffer()), "activite.png")).toMatchObject({ etat: "connue", activity: { modele: "quiz" } });
  });
  it("replaceActivity : même boîte, même rang, une étape", async () => {
    const s = setup();
    expect(await replaceActivity(s.deps, "vieux", newActivity("quiz"))).toBe("nouveau");
    expect(s.steps).toEqual([3]);
    expect(s.log.map((c) => c.type)).toEqual(["Delete", "AddImage", "Restack"]);
    expect(s.log[1]).toMatchObject({ page: "p1", w: 500, h: 400, matrix: [2, 0, 0, 2, 7, 9] });
    expect(s.log[2]).toEqual({ type: "Restack", ids: ["nouveau"], to: 3 });
    expect(await replaceActivity(s.deps, "absent", newActivity("quiz"))).toBeNull();
  });
  it("activityBox : vue nulle → 960 × 600", () => {
    expect([ACTIVITY_W, ACTIVITY_H, VIEW_SHARE]).toEqual([960, 600, 0.8]);
    expect(activityBox({ x: 0, y: 0 }, { w: 0, h: 0 })).toMatchObject({ w: 960, h: 600 });
  });
  it("activityBox : centrée dans la vue, 80 % au plus, jamais plus grande que 960 × 600", () => {
    const b = activityBox({ x: 500, y: 300 }, { w: 800, h: 2000 });
    expect(b.w).toBeCloseTo(640);
    expect(b.h).toBeCloseTo(400);
    expect(b.matrix).toEqual([1, 0, 0, 1, 500 - b.w / 2, 300 - b.h / 2]);
    expect(activityBox({ x: 0, y: 0 }, { w: 5000, h: 5000 })).toMatchObject({ w: 960, h: 600 });
  });
  // web-frames `place` : cadre de `box.w` px CSS, transformé par `cssMatrix(cam, matrix)` ; à l'écran, 1 px du jeu vaut
  // `zoom × |matrice|` px. À la pose, ce produit doit valoir 1 : cibles de 48 px et texte de 28 px tels quels à l'écran.
  const onScreen = (b: ReturnType<typeof activityBox>, zoom: number): number => zoom * Math.hypot(b.matrix[0], b.matrix[1]);
  it.each([
    ["bureau 1280 × 800, page ajustée (zoom 0,9)", 1280, 740, 0.9],
    ["iPad 820 × 1180, page ajustée (zoom 0,45)", 820, 1100, 0.45],
    ["zoom 2", 1280, 740, 2],
  ])("activityBox : %s → 1 px du jeu = 1 px à l'écran, dans VIEW_SHARE de la vue, centrée", (_, sw, sh, zoom) => {
    const b = activityBox({ x: 1000, y: 700 }, { w: sw, h: sh }, zoom);
    const s = onScreen(b, zoom);
    expect(s).toBeCloseTo(1);
    expect(48 * s).toBeGreaterThanOrEqual(48 - 1e-9);
    expect(28 * s).toBeCloseTo(28);
    expect(b.w * s).toBeLessThanOrEqual(sw * VIEW_SHARE + 1e-9);
    expect(b.h * s).toBeLessThanOrEqual(sh * VIEW_SHARE + 1e-9);
    expect(b.w).toBeLessThanOrEqual(ACTIVITY_W);
    expect(b.h).toBeLessThanOrEqual(ACTIVITY_H);
    expect(b.w / b.h).toBeCloseTo(ACTIVITY_W / ACTIVITY_H);
    expect(b.matrix[4] + (b.w * b.matrix[0]) / 2).toBeCloseTo(1000);
    expect(b.matrix[5] + (b.h * b.matrix[3]) / 2).toBeCloseTo(700);
  });
  it("activityBox : iPad 820 × 1100 à zoom 0,45 → cadre de 656 × 410 px CSS, posé à l'échelle 1 / 0,45", () => {
    const b = activityBox({ x: 0, y: 0 }, { w: 820, h: 1100 }, 0.45);
    expect(b.w).toBeCloseTo(656);
    expect(b.h).toBeCloseTo(410);
    expect(b.matrix[0]).toBeCloseTo(1 / 0.45);
    expect(b.matrix[3]).toBeCloseTo(1 / 0.45);
  });
});
