import { describe, expect, it } from "vitest";
import type { GridInput } from "../core/api";
import { realCore } from "../test-support/real-core";
import { TOOL_ICONS } from "../ui/icons";
import { frameTemplateFor } from "../engine/frame-template";
import { addFrame } from "../engine/frames";
import { dropTarget, layerRows, stepTarget } from "./layer-list";
import { defaultSolid } from "../engine/maths/solids";

const STYLE = { color: "#000000", width: 4 };
const GRID: GridInput = {
  visible: true,
  snap: false,
  above: false,
  levels: [{ kind: "squares", spacingX: 40, spacingY: 40, originX: 0, originY: 0, color: "#000000", line: "solid", lineWidth: 1, snap: false, visible: true }],
};

function scene() {
  const doc = realCore.blank();
  const page = doc.pageIds()[0]!;
  const shape = (kind: "rect" | "ellipse", x: number): string =>
    doc.apply({ type: "AddShape", page, shape: kind, x0: x, y0: 0, x1: x + 50, y1: 50, style: STYLE, fill: null }).ids[0]!;
  const text = (content: string): string =>
    doc.apply({ type: "SetText", page, id: null, x: 0, y: 200, content, color: "#000000", size: 24, boxWidth: 200, boxHeight: 40 } as never).ids[0]!;
  return { doc, page, shape, text };
}

describe("layerRows (calques, décision 17)", () => {
  it("premier plan d'abord : la dernière forme posée est la première ligne, « Fond de la page » en bas", () => {
    const { doc, page, shape } = scene();
    const a = shape("rect", 0);
    const b = shape("ellipse", 10);
    const rows = layerRows(doc, page);
    expect(rows.map((r) => r.ids)).toEqual([[b], [a], []]);
    expect(rows.map((r) => r.label)).toEqual(["Ellipse", "Rectangle", "Fond de la page"]);
    expect(rows.map((r) => r.fixed)).toEqual([false, false, true]);
  });
  it("chaque sorte porte l'icône de son outil : Ellipse et Rectangle diffèrent, ligne, flèche, texte, groupe", () => {
    const { doc, page, shape, text } = scene();
    const add = (kind: "line" | "arrow", x: number): string =>
      doc.apply({ type: "AddShape", page, shape: kind, x0: x, y0: 0, x1: x + 50, y1: 50, style: STYLE, fill: null }).ids[0]!;
    shape("rect", 0);
    shape("ellipse", 10);
    add("line", 20);
    add("arrow", 30);
    text("Bonjour");
    const icons = layerRows(doc, page).map((r) => r.icon);
    expect(icons).toEqual([TOOL_ICONS.text, TOOL_ICONS.arrow, TOOL_ICONS.line, TOOL_ICONS.ellipse, TOOL_ICONS.rect, "rectangle-horizontal"]);
    expect(new Set(icons).size).toBe(icons.length);
  });
  it("groupe = une ligne « Groupe (n) » portant tous ses membres", () => {
    const { doc, page, shape } = scene();
    const a = shape("rect", 0);
    const b = shape("ellipse", 10);
    const c = shape("rect", 300);
    doc.apply({ type: "Group", ids: [a, b] });
    const rows = layerRows(doc, page);
    expect(rows).toHaveLength(3);
    expect(rows[0]).toMatchObject({ ids: [c], label: "Rectangle", kind: "shape", fixed: false });
    expect(rows[1]).toMatchObject({ ids: [a, b], label: "Groupe (2)", kind: "group", fixed: false });
    expect(rows[2]).toMatchObject({ kind: "backdrop", fixed: true });
  });
  it("grille selon above : au-dessus de tout (above) ou juste au-dessus du fond", () => {
    const { doc, page, shape } = scene();
    shape("rect", 0);
    doc.apply({ type: "SetGrid", page, grid: GRID });
    expect(layerRows(doc, page).map((r) => r.label)).toEqual(["Rectangle", "Grille", "Fond de la page"]);
    doc.apply({ type: "SetGrid", page, grid: { ...GRID, above: true } });
    const rows = layerRows(doc, page);
    expect(rows.map((r) => r.label)).toEqual(["Grille", "Rectangle", "Fond de la page"]);
    expect(rows[0]).toMatchObject({ kind: "grid", fixed: true, ids: [] });
  });
  it("fond en bas : seul, sur une page vide ; un texte se nomme par son contenu", () => {
    const { doc, page, text } = scene();
    expect(layerRows(doc, page).map((r) => r.label)).toEqual(["Fond de la page"]);
    text("Bonjour la classe");
    expect(layerRows(doc, page).map((r) => r.label)).toEqual(["Texte : Bonjour la classe", "Fond de la page"]);
  });
});

describe("dropTarget et stepTarget (rang pour Restack)", () => {
  it("glisser la ligne du bas en haut : le bloc monte au sommet de la pile", () => {
    const { doc, page, shape } = scene();
    const a = shape("rect", 0);
    shape("ellipse", 10);
    shape("rect", 20);
    // lignes (haut → bas) : c, b, a ; `a` (rang 2) lâchée au rang 0 : tout en haut → bas du bloc au rang 2.
    expect(dropTarget(doc, page, a, 0)).toEqual({ ids: [a], to: 2 });
    expect(dropTarget(doc, page, a, 2)).toBeNull();
  });
  it("glisser un groupe sous une ligne : bloc complet, rang du bas = 0", () => {
    const { doc, page, shape } = scene();
    const a = shape("rect", 0);
    const b = shape("ellipse", 10);
    const c = shape("rect", 20);
    doc.apply({ type: "Group", ids: [b, c] });
    const key = layerRows(doc, page)[0]!.key;
    expect(dropTarget(doc, page, key, 1)).toEqual({ ids: [b, c], to: 0 });
    expect(a).toBeTruthy();
  });
  it("stepTarget : monter d'un rang, descendre d'un rang, refus aux extrémités", () => {
    const { doc, page, shape } = scene();
    const a = shape("rect", 0);
    const b = shape("ellipse", 10);
    const c = shape("rect", 20);
    expect(stepTarget(doc, page, [a], "up")).toBe(1);
    expect(stepTarget(doc, page, [b], "down")).toBe(0);
    expect(stepTarget(doc, page, [c], "up")).toBeNull();
    expect(stepTarget(doc, page, [a], "down")).toBeNull();
    expect(stepTarget(doc, page, [], "up")).toBeNull();
  });
});

describe("layerRows — cases coloriées (OG73 T7)", () => {
  it("OG73 T7 : un fill cells s'appelle « Cases coloriées », une zone « Zone remplie »", () => {
    const { doc, page } = scene();
    doc.apply({ type: "Fill", page, target: { kind: "cells", id: null, rings: [[0, 0, 40, 0, 40, 40, 0, 40]] }, color: "#dc2626" });
    const labels = layerRows(doc, page).map((r) => r.label);
    expect(labels).toContain("Cases coloriées");
    expect(labels).not.toContain("Zone remplie");
  });
  it("OG73 T7 : un fill sans cells reste « Zone remplie »", () => {
    const doc = {
      elementIds: () => ["z"],
      element: () => ({ kind: "fill", fill: { color: "#dc2626", w: 1, h: 1 } }),
      page: () => null,
    };
    const rows = layerRows(doc as never, "p");
    expect(rows.map((r) => r.label)).toContain("Zone remplie");
  });
});

describe("OI68 calques : un cadre", () => {
  it("OI68 un cadre s'appelle « Diapo 1 » ou son nom, icône frame", () => {
    const { doc, page, shape } = scene();
    const tpl = frameTemplateFor(realCore);
    const a = addFrame(doc, tpl, page, "free", { x0: 0, y0: 0, x1: 300, y1: 200 }, { steps: 0 }).id;
    const b = addFrame(doc, tpl, page, "free", { x0: 400, y0: 0, x1: 700, y1: 200 }, { steps: 0 }).id;
    shape("rect", 10);
    doc.apply({ type: "SetShapeLabel", id: b, label: "Fractions" });
    const rows = layerRows(doc, page);
    const rowOf = (id: string) => rows.find((r) => r.ids.includes(id))!;
    expect(rowOf(a).label).toBe("Diapo 1");
    expect(rowOf(b).label).toBe("Fractions");
    expect(rowOf(a).icon).toBe("frame");
    expect(rowOf(a).kind).toBe("frame");
    expect(rows.find((r) => r.label === "Rectangle")).toBeDefined();
  });
});

describe("OH49 liste des calques : un solide porte son nom (GC3)", () => {
  it("OH49 un solide : « Cube », « Pavé »… ; un relief importé : « Modèle 3D » (inchangé)", () => {
    const doc = realCore.blank();
    const page = doc.pageIds()[0] ?? "";
    const add = (c: string) =>
      doc.apply({ type: "AddModel3d", page, asset: { id: c.repeat(64), name: "x.glb", mime: "model/gltf-binary", size: 3 }, format: "glb", files: [], w: 480, h: 480, yaw: 0, pitch: 0, snapshot: null, matrix: [1, 0, 0, 1, 0, 0] }).ids[0] ?? "";
    const cube = add("a");
    const box = add("b");
    const other = add("c");
    const specs = new Map([[cube, defaultSolid("cube")], [box, defaultSolid("cuboid")]]);
    const rows = layerRows(doc, page, (id) => specs.get(id) ?? null);
    const label = (id: string) => rows.find((r) => r.ids.includes(id))?.label;
    expect(label(cube)).toBe("Cube");
    expect(label(box)).toBe("Pavé");
    expect(label(other)).toBe("Modèle 3D");
  });
});
