// OI77 (D16) : cache posé sous le texte lu ; reconnu après réouverture ; basculé en une étape.
import { describe, expect, it } from "vitest";
import type { Command, CoreDocument, Matrix, ShapeElement } from "../core/api";
import { realCore } from "../test-support/real-core";
import { applyMatrix } from "../core/shapes";
import { basculeCaches, cachesDeLecture, commandesCache } from "./cache";

const A = { id: "ab".repeat(32), name: "a.png", mime: "image/png", size: 3 };
type Item = Command | ((created: readonly string[]) => Command);
/** Même règle que `engine.runAll` : une commande peut dépendre des ids créés par la précédente. */
function jouer(d: CoreDocument, cmds: readonly Item[]): void {
  let created: readonly string[] = [];
  for (const item of cmds) {
    const ch = d.apply(typeof item === "function" ? item(created) : item);
    if (ch.ids.length > 0) created = ch.ids;
  }
}
const bbox = (d: CoreDocument, id: string): [number, number, number, number] => {
  const e = d.element(id) as ShapeElement;
  const pts = [applyMatrix(e.transform, 0, 0), applyMatrix(e.transform, e.shape.w, 0), applyMatrix(e.transform, 0, e.shape.h), applyMatrix(e.transform, e.shape.w, e.shape.h)];
  return [Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1]))];
};
const proche = (a: readonly number[], b: readonly number[]): boolean => a.every((v, i) => Math.abs(v - (b[i] ?? NaN)) < 1);
const pose = (matrix: Matrix, displayW = 200, displayH = 100) => ({ page: "", matrix, displayW, displayH, idImage: null as string | null });

describe("commandesCache : un rectangle plein, de la couleur du fond, exactement sur la source", () => {
  it("fond de page : rectangle plein de la couleur du fond sur le rectangle du fond, sous les autres éléments", () => {
    const d = realCore.blank();
    const page = d.pageIds()[0]!;
    const fond = d.page(page)!.background;
    const dessin = d.apply({ type: "AddShape", page, shape: "ellipse", x0: 0, y0: 0, x1: 20, y1: 20, style: { color: "#000000", width: 2 }, fill: null }).ids[0]!;
    jouer(d, commandesCache({ ...pose([1, 0, 0, 1, 50, 20]), page }, fond, () => 0));
    const ids = d.elementIds(page);
    expect(ids).toHaveLength(2);
    expect(ids[1]).toBe(dessin); // le cache est sous le dessin déjà là
    const e = d.element(ids[0]!) as ShapeElement;
    expect([e.kind, e.shape.shape, e.shape.fill]).toEqual(["shape", "rect", fond]);
    expect(proche(bbox(d, ids[0]!), [50, 20, 250, 120])).toBe(true);
  });
  it("source tournée d'un quart de tour : le cache suit la même matrice", () => {
    const d = realCore.blank();
    const page = d.pageIds()[0]!;
    jouer(d, commandesCache({ ...pose([0, 1, -1, 0, 300, 10], 200, 100), page }, "#ffffff", () => 0));
    expect(proche(bbox(d, d.elementIds(page)[0]!), [200, 10, 300, 210])).toBe(true);
  });
  it("image : posé juste au-dessus de l'image, pas au-dessus du reste", () => {
    const d = realCore.blank();
    const page = d.pageIds()[0]!;
    const image = d.apply({ type: "AddImage", page, asset: A, w: 200, h: 100, matrix: [1, 0, 0, 1, 10, 10] }).ids[0]!;
    const note = d.apply({ type: "AddShape", page, shape: "rect", x0: 0, y0: 0, x1: 5, y1: 5, style: { color: "#000000", width: 2 }, fill: null }).ids[0]!;
    jouer(d, commandesCache({ ...pose([1, 0, 0, 1, 10, 10]), page, idImage: image }, "#ffffff", (id) => d.elementIds(page).indexOf(id ?? "") + 1));
    const ids = d.elementIds(page);
    expect([ids[0], ids[2], ids.length]).toEqual([image, note, 3]);
  });
});

describe("cachesDeLecture : règle de reconnaissance après réouverture", () => {
  it("un rectangle plein sur le rectangle de l'image est un cache ; visible tant que l'opacité n'est pas 0", () => {
    const d = realCore.blank();
    const page = d.pageIds()[0]!;
    const image = d.apply({ type: "AddImage", page, asset: A, w: 200, h: 100, matrix: [1, 0, 0, 1, 10, 10] }).ids[0]!;
    expect(cachesDeLecture(d, page)).toBeNull();
    jouer(d, commandesCache({ ...pose([1, 0, 0, 1, 10, 10]), page, idImage: image }, "#ffffff", () => 1));
    const c = cachesDeLecture(d, page);
    expect([c?.ids.length, c?.visible]).toEqual([1, true]);
    d.apply(basculeCaches(c!));
    expect(cachesDeLecture(d, page)?.visible).toBe(false);
    d.apply(basculeCaches(cachesDeLecture(d, page)!));
    expect(cachesDeLecture(d, page)?.visible).toBe(true);
  });
  it("un rectangle de l'élève qui ne couvre pas exactement une source n'est pas un cache", () => {
    const d = realCore.blank();
    const page = d.pageIds()[0]!;
    d.apply({ type: "AddImage", page, asset: A, w: 200, h: 100, matrix: [1, 0, 0, 1, 10, 10] });
    d.apply({ type: "AddShape", page, shape: "rect", x0: 10, y0: 10, x1: 180, y1: 110, style: { color: "#000000", width: 2 }, fill: "#ffffff" });
    expect(cachesDeLecture(d, page)).toBeNull();
  });
  it("basculer le cache est une seule étape d'annulation", () => {
    const d = realCore.blank();
    const page = d.pageIds()[0]!;
    d.apply({ type: "AddImage", page, asset: A, w: 200, h: 100, matrix: [1, 0, 0, 1, 10, 10] });
    jouer(d, commandesCache({ ...pose([1, 0, 0, 1, 10, 10]), page }, "#ffffff", () => 1));
    const avant = d.version();
    d.apply(basculeCaches(cachesDeLecture(d, page)!));
    expect(d.version()).toBe(avant + 1);
  });
});
