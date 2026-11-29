import { describe, expect, it } from "vitest";
import { AXES_KIND, type GridLevel } from "../../core/api";
import type { Camera } from "../camera";
import { axesLevel } from "../repere";
import { paintAxes } from "./axes-paint";
import { asCtx, FakeCtx } from "./fake-ctx";

const rect = { x0: 0, y0: 0, x1: 400, y1: 300 };
const cam: Camera = { zoom: 1, tx: 0, ty: 0 };
const lvl = (over: Partial<GridLevel> = {}): GridLevel => ({ ...axesLevel([100, 100], 40, "#aa0000"), ...over });
const run = (level: GridLevel, camera: Camera = cam, r = rect, scale = 1) => {
  const f = new FakeCtx();
  paintAxes(asCtx(f), level, camera, r, scale);
  return f;
};

describe("paintAxes (OG73 T17)", () => {
  it("deux axes, flèches et graduations dans le rectangle", () => {
    const f = run(lvl());
    expect(f.log.filter((l) => l === "stroke #aa0000 2").length).toBeGreaterThanOrEqual(1);
    expect(f.log.filter((l) => l === "fill #aa0000")).toHaveLength(1);
    expect(f.log.filter((l) => l === "closePath")).toHaveLength(2); // deux flèches pleines
    for (const [k, x, y] of f.path) {
      expect(k === "M" || k === "L").toBe(true);
      expect(x).toBeGreaterThanOrEqual(-1);
      expect(x).toBeLessThanOrEqual(401);
      expect(y).toBeGreaterThanOrEqual(-1);
      expect(y).toBeLessThanOrEqual(301);
    }
    // axe des abscisses : horizontale à y = 100 de x0 à x1 ; axe des ordonnées : verticale à x = 100 de y1 à y0
    const m = f.path.findIndex((p, i) => p[0] === "M" && f.path[i + 1]?.[0] === "L" && p[2] === 100 && f.path[i + 1]?.[2] === 100 && p[1] === 0);
    expect(m).toBeGreaterThanOrEqual(0);
    expect(f.path[m + 1]?.[1]).toBe(400);
    const v = f.path.findIndex((p, i) => p[0] === "M" && f.path[i + 1]?.[0] === "L" && p[1] === 100 && f.path[i + 1]?.[1] === 100 && p[2] === 300);
    expect(v).toBeGreaterThanOrEqual(0);
    expect(f.path[v + 1]?.[2]).toBe(0);
    // graduation de 8 px (±4) en x = 140
    expect(f.path.some((p, i) => p[0] === "M" && p[1] === 140 && p[2] === 96 && f.path[i + 1]?.[1] === 140 && f.path[i + 1]?.[2] === 104)).toBe(true);
    const texts = f.texts.map((t) => t.text);
    expect(texts).toEqual(expect.arrayContaining(["0", "x", "y", "1", "2"]));
    expect(f.texts[0]?.font).toContain("12px");
  });

  it("nombres espacés d'au moins 24 px (k = 2 à zoom 0,5 et pas 40)", () => {
    const f = run(lvl(), { zoom: 0.5, tx: 0, ty: 0 }, { x0: 0, y0: 0, x1: 1200, y1: 600 });
    const nums = f.texts.filter((t) => /^[−0-9]/.test(t.text) && t.text !== "0");
    expect(nums.length).toBeGreaterThan(1);
    const onX = nums.filter((t) => !t.text.startsWith("\u2212") && t.y > 50 + 4 && t.y < 50 + 20).map((t) => t.text);
    expect(onX.slice(0, 3)).toEqual(["2", "4", "6"]);
    for (let i = 1; i < nums.length; i++) {
      const a = nums[i - 1];
      const b = nums[i];
      if (a && b && a.y === b.y) expect(Math.abs(b.x - a.x)).toBeGreaterThanOrEqual(24);
    }
  });

  it("OH71 : nombres de l'axe des abscisses jamais collés (largeur mesurée + 8 px) ; le dernier laisse la place au « x »", () => {
    // Pas de 30 px : « −20 » mesure 30 px (faux contexte) ; tous les pas, les nombres se toucheraient.
    const f = run(lvl({ originX: 800, originY: 200 }), { zoom: 0.75, tx: 0, ty: 0 }, { x0: 0, y0: 0, x1: 1600, y1: 400 });
    const row = f.texts.filter((t) => t.y > 150 + 4 && t.y < 150 + 20 && t.text !== "x" && t.text !== "0").sort((p, q) => p.x - q.x);
    expect(row.length).toBeGreaterThan(5);
    for (let i = 1; i < row.length; i++) expect(row[i]!.x - (row[i - 1]!.x + row[i - 1]!.text.length * 10)).toBeGreaterThanOrEqual(8);
    const x = f.texts.find((t) => t.text === "x")!;
    const last = row.at(-1)!;
    expect(x.x - (last.x + last.text.length * 10)).toBeGreaterThanOrEqual(4);
  });

  it("OH71 : échelle 1,25 : trait de 3 px d'appareil, soit 2,4 px CSS, calé (net comme la grille)", () => {
    const f = run(lvl(), cam, rect, 1.25);
    expect(f.log).toContain("stroke #aa0000 2.4");
    expect(f.log).not.toContain("stroke #aa0000 2");
  });

  it("origine hors du rectangle : aucun axe", () => {
    const f = run(lvl({ originX: -500, originY: -500 }));
    expect(f.path).toEqual([]);
    expect(f.texts).toEqual([]);
    expect(f.log.filter((l) => l.startsWith("stroke") || l.startsWith("fill"))).toEqual([]);
  });

  it("méthodes permises seulement (journal sans arc ni translate)", () => {
    const f = run(lvl(), cam, rect, 2);
    const allowed = new Set(["moveTo", "lineTo", "closePath", "fill", "stroke", "fillText", "measureText", "save", "restore", "setTransform", "transform", "beginPath"]);
    for (const l of f.log) expect(allowed.has(l.split(" ")[0] ?? "")).toBe(true);
    expect(f.log).toContain("setTransform 2,0,0,2,0,0");
    expect(f.log.some((l) => /^(arc|translate|rotate|strokeText)/.test(l))).toBe(false);
    expect(AXES_KIND).toBe("axes");
  });
});
