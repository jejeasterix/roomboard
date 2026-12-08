import { describe, expect, it } from "vitest";
import type { Command, GridLines, GridView, ImageElement, Matrix } from "./core/api";
import { DEFAULT_SCALE, GRID_TEMPLATES } from "./grid-edit";
import {
  DEFAULT_ZONE_TEMPLATE,
  ZONE_ASSET_NAME,
  ZONE_MIN,
  ZONE_PNG_MAX,
  ZONE_TEMPLATES,
  isZone,
  placeZone,
  replaceZoneGrid,
  zoneBox,
  zoneGrid,
  zoneImage,
  zonePixels,
  zoneTemplate,
  zoneTemplateOf,
  type ZoneDeps,
} from "./grid-zone";

const lines = (segments: number[], dots: number[] = [], color = "#ff0000", alpha = 1): GridLines => ({
  above: false,
  levels: [{ color, line: "solid", alpha, lineWidth: 1, segments, dots }],
});

function setup() {
  const puts: Blob[] = [];
  const log: Command[] = [];
  const steps: number[] = [];
  const asked: [GridView, Matrix, number, number][] = [];
  const deps: ZoneDeps = {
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
    element: (id) => (id !== "vieux" ? null : { page: "p1", el: { kind: "image", id, transform: [2, 0, 0, 2, 7, 9], image: { asset: "x", w: 50, h: 40 } } as ImageElement }),
    rank: () => 3,
    doc: { zoneLines: (g, m, w, h) => { asked.push([g, m, w, h]); return lines([m[4], m[5], m[4] + w * m[0], m[5]]); } },
  };
  return { deps, puts, log, steps, asked };
}

describe("zone quadrillée : modèles (D15)", () => {
  it("les modèles du Créateur sans le Repère, « Grands carreaux 1 cm » par défaut", () => {
    expect(ZONE_TEMPLATES.map((t) => t.id)).toEqual(GRID_TEMPLATES.filter((t) => t.id !== "repere").map((t) => t.id));
    expect(zoneTemplate("inconnu").id).toBe(DEFAULT_ZONE_TEMPLATE);
    expect(zoneTemplate("pointe").id).toBe("pointe");
  });
  it("grille d'un modèle : aimant allumé, même Seyès et Portée ; origine au coin de la zone", () => {
    for (const t of ZONE_TEMPLATES) {
      const g = zoneGrid(t, DEFAULT_SCALE);
      expect(g.snap, t.id).toBe(true);
      expect(g.visible).toBe(true);
      expect(g.levels.every((l) => l.originX === 0 && l.originY === 0), t.id).toBe(true);
      expect(g.levels.some((l) => l.snap), t.id).toBe(true);
      expect(zoneTemplateOf(g, DEFAULT_SCALE)?.id).toBe(t.id);
      // Grille relue du cœur : mêmes valeurs, clés dans un autre ordre.
      const relu: GridView = { ...g, levels: g.levels.map((l) => Object.fromEntries(Object.entries(l).reverse()) as typeof l) };
      expect(zoneTemplateOf(relu, DEFAULT_SCALE)?.id, t.id).toBe(t.id);
    }
  });
});

describe("zone quadrillée : boîte au clavier (D16)", () => {
  it("8 × 5 cases entières centrées, jamais sous le minimum", () => {
    const g = zoneGrid(zoneTemplate("grands-carreaux"), DEFAULT_SCALE);
    const s = g.levels[0]!.spacingX;
    const b = zoneBox({ x: 960, y: 540 }, g, null);
    expect((b.x1 - b.x0) / s).toBeCloseTo(8);
    expect((b.y1 - b.y0) / s).toBeCloseTo(5);
    expect((b.x0 + b.x1) / 2).toBeCloseTo(960);
    const fine = zoneGrid(zoneTemplate("petits-carreaux"), DEFAULT_SCALE);
    const f = zoneBox({ x: 0, y: 0 }, fine, null);
    expect(f.x1 - f.x0).toBeGreaterThanOrEqual(ZONE_MIN[0]);
    expect(f.y1 - f.y0).toBeGreaterThanOrEqual(ZONE_MIN[1]);
    expect(Number.isInteger(Math.round(((f.x1 - f.x0) / fine.levels[0]!.spacingX) * 1e6) / 1e6)).toBe(true);
  });
  it("ramenée dans la page", () => {
    const g = zoneGrid(zoneTemplate("grands-carreaux"), DEFAULT_SCALE);
    const b = zoneBox({ x: 1900, y: 10 }, g, { x0: 0, y0: 0, x1: 1920, y1: 1080 });
    expect(b.x1).toBeCloseTo(1920);
    expect(b.y0).toBeCloseTo(0);
  });
});

describe("zone quadrillée : PNG de repli (D17)", () => {
  it("un pixel par unité, plafonné à ZONE_PNG_MAX", () => {
    expect(zoneImage({ x0: 10, y0: 20, x1: 410, y1: 320 })).toEqual({ w: 400, h: 300, matrix: [1, 0, 0, 1, 10, 20] });
    const big = zoneImage({ x0: 0, y0: 0, x1: 4096, y1: 2048 });
    expect([big.w, big.h]).toEqual([ZONE_PNG_MAX, 512]);
    expect(big.matrix[0]).toBeCloseTo(4);
  });
  it("les lignes sont dessinées dans l'image, par la matrice inverse", () => {
    // Ligne de page y = 15 de x = 10 à 30, image 10 × 10 posée en (10, 10) à l'échelle 2 : rangée 2 de l'image.
    const px = zonePixels(lines([10, 15, 30, 15]), [2, 0, 0, 2, 10, 10], 10, 10);
    const at = (x: number, y: number) => Array.from(px.slice((y * 10 + x) * 4, (y * 10 + x) * 4 + 4));
    expect(at(5, 2)).toEqual([255, 0, 0, 255]);
    expect(at(5, 5)).toEqual([0, 0, 0, 0]);
  });
  it("point carré, alpha du niveau et couleur #rrggbbaa", () => {
    const px = zonePixels(lines([], [5, 5], "#00ff0080", 0.5), [1, 0, 0, 1, 0, 0], 10, 10);
    expect(Array.from(px.slice((5 * 10 + 5) * 4, (5 * 10 + 5) * 4 + 4))).toEqual([0, 255, 0, 64]);
    expect(zonePixels(null, [1, 0, 0, 1, 0, 0], 2, 2).every((v) => v === 0)).toBe(true);
  });
});

describe("zone quadrillée : pose et quadrillage (une étape)", () => {
  it("placeZone : AddImage de zone-quadrillee.png puis SetZoneGrid sur l'id posé", async () => {
    const s = setup();
    const g = zoneGrid(zoneTemplate("pointe"), DEFAULT_SCALE);
    expect(await placeZone(s.deps, "p1", g, { x0: 10, y0: 20, x1: 410, y1: 320 })).toBe("nouveau");
    expect(s.steps).toEqual([2]);
    expect(s.log[0]).toMatchObject({ type: "AddImage", page: "p1", w: 400, h: 300, matrix: [1, 0, 0, 1, 10, 20], asset: { name: ZONE_ASSET_NAME, mime: "image/png" } });
    expect(s.log[1]).toEqual({ type: "SetZoneGrid", id: "nouveau", grid: g });
    const png = new Uint8Array(await s.puts[0]!.arrayBuffer());
    expect(Array.from(png.slice(1, 4))).toEqual([0x50, 0x4e, 0x47]);
    expect(s.asked[0]!.slice(1)).toEqual([[1, 0, 0, 1, 10, 20], 400, 300]);
  });
  it("replaceZoneGrid : même boîte, même rang, nouvelle grille, une étape", async () => {
    const s = setup();
    const g = zoneGrid(zoneTemplate("seyes"), DEFAULT_SCALE);
    expect(await replaceZoneGrid(s.deps, "vieux", g)).toBe("nouveau");
    expect(s.steps).toEqual([4]);
    expect(s.log.map((c) => c.type)).toEqual(["Delete", "AddImage", "Restack", "SetZoneGrid"]);
    expect(s.log[1]).toMatchObject({ w: 50, h: 40, matrix: [2, 0, 0, 2, 7, 9] });
    expect(s.log[3]).toEqual({ type: "SetZoneGrid", id: "nouveau", grid: g });
    expect(await replaceZoneGrid(s.deps, "absent", g)).toBeNull();
  });
  it("m2 : l'aspect de l'image (transparence, lien) suit la zone redessinée, dans la même étape", async () => {
    const s = setup();
    const look = { opacity: 40, link: "https://exemple.fr/" };
    const deps: ZoneDeps = { ...s.deps, element: (id) => (id !== "vieux" ? null : { page: "p1", el: { kind: "image", id, transform: [1, 0, 0, 1, 0, 0], image: { asset: "x", w: 10, h: 10 }, look } as ImageElement }) };
    await replaceZoneGrid(deps, "vieux", zoneGrid(zoneTemplate("pointe"), DEFAULT_SCALE));
    expect(s.steps).toEqual([5]);
    expect(s.log.at(-1)).toEqual({ type: "SetStyle", ids: ["nouveau"], patch: { opacity: 40, link: "https://exemple.fr/" } });
  });
  it("M3 : la zone retirée pendant l'attente : rien d'écrit, jamais une copie", async () => {
    const s = setup();
    let reads = 0;
    const deps: ZoneDeps = { ...s.deps, element: (id) => (reads++ === 0 ? s.deps.element(id) : null) };
    expect(await replaceZoneGrid(deps, "vieux", zoneGrid(zoneTemplate("pointe"), DEFAULT_SCALE))).toBeNull();
    expect(s.steps).toEqual([]);
  });
  it("isZone : image qui porte une grille", () => {
    const img = { kind: "image", id: "i", transform: [1, 0, 0, 1, 0, 0], image: { asset: "x", w: 1, h: 1 } } as ImageElement;
    expect(isZone(img)).toBe(false);
    expect(isZone({ ...img, zone: zoneGrid(zoneTemplate("pointe"), DEFAULT_SCALE) })).toBe(true);
    expect(isZone(null)).toBe(false);
  });
});
