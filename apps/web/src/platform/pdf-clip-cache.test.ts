import { describe, expect, it, vi } from "vitest";

// OI74 (reste d'OH68) : chaque appel à `clipVerdict` est compté ; le module réel fait le calcul.
const calls = vi.hoisted(() => ({ subjects: [] as Array<{ stack: readonly unknown[]; subject: readonly number[] }> }));
vi.mock("./pdf-clip", async (importOriginal) => {
  const real = await importOriginal<typeof import("./pdf-clip")>();
  return {
    ...real,
    clipVerdict: (stack: Parameters<typeof real.clipVerdict>[0], subject: Parameters<typeof real.clipVerdict>[1]) => {
      calls.subjects.push({ stack, subject });
      return real.clipVerdict(stack, subject);
    },
  };
});

import { pdfPageToBoard } from "./pdf-board";
import type { PdfClip, PdfImage, PdfPageObjects, PdfPath } from "./pdf-objects";

const rect = (x: number, y: number, w: number, h: number) => ({ kind: "rect" as const, points: [x, y, x + w, y + h], closed: true, box: [x, y, w, h] as const });
const square: PdfClip = { subpaths: [], rings: [[0, 0, 50, 0, 50, 50, 0, 50]], evenOdd: false, box: [0, 0, 50, 50] };
const wide: PdfClip = { subpaths: [], rings: [[-10, -10, 2000, -10, 2000, 2000, -10, 2000]], evenOdd: false, box: [-10, -10, 2010, 2010] };
const disc: PdfClip = {
  subpaths: [],
  rings: [Array.from({ length: 64 }, (_, i) => [10 + 9 * Math.cos((2 * Math.PI * i) / 64), 10 + 9 * Math.sin((2 * Math.PI * i) / 64)]).flat()],
  evenOdd: false,
  box: [1, 1, 18, 18],
};

function sample(): PdfPageObjects {
  const path: PdfPath = { op: 0, order: 0, subpaths: [rect(25, 25, 50, 50)], fill: "#ff0000", stroke: null, width: 1, fillAlpha: 1, strokeAlpha: 1, clip: [1, 0] };
  const im: PdfImage = { op: 1, order: 1, key: "img", matrix: [1, 0, 0, 1, 0, 0], pxw: 20, pxh: 20, channels: 3, data: new Uint8Array(20 * 20 * 3).fill(120), clip: [1, 2] };
  return { w: 1920, h: 1080, items: [], lines: [], blocks: [], paths: [path], images: [im], clipPaths: [square, wide, disc], clips: 3, unsupported: {} };
}

describe("OI74 : verdict de détourage calculé une fois par page (reste d'OH68)", () => {
  it("OI74 : un verdict par détourage pour la page entière, un par objet détouré ; objets inchangés", () => {
    calls.subjects.length = 0;
    const r = pdfPageToBoard(sample(), 0);
    const page = calls.subjects.filter((c) => c.subject.length === 8 && c.subject[2] === 1920 && c.stack.length === 1);
    expect(page).toHaveLength(3); // `wide`, `square`, `disc` contre la page : une fois chacun
    const objects = calls.subjects.filter((c) => !page.includes(c));
    expect(objects).toHaveLength(2); // le chemin, l'image : une fois chacun (zones puis page éditable)
    expect(new Set(objects.map((c) => c.subject)).size).toBe(2);
    expect(r.page.objects.map((o) => o.kind)).toEqual(["polygon", "image"]);
    expect(r.page.objects[0]).toMatchObject({ kind: "polygon", fill: "#ff0000" });
    expect(r.page.objects[1]).toMatchObject({ kind: "image", w: 20, h: 20 });
    expect(r.pixels[0]!.data[3]).toBe(0); // coin hors du disque : alpha 0
  });
});
