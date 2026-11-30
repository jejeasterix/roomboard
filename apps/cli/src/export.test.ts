import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, expect, it } from "vitest";
import { main } from "./main";
import { loadPdfLib } from "../../web/src/platform/pdf-load";
import { describeWasm, memoryIO, normalizeIds, pngBytes, tmpDir, warmModules, type Json } from "./testing";

describeWasm("S4 — export .rbitem relu", () => {
  beforeAll(warmModules); // D11 (cli-partage) : cœur et formats chargés hors du délai du premier test
  it("S4 — export --all puis state du .rbitem : mêmes sortes, styles, géométries et assets, ids mis à part", async () => {
    const dir = tmpDir();
    const a = join(dir, "a.roomboard");
    const png = join(dir, "image.png");
    const frag = join(dir, "sel.rbitem");
    writeFileSync(png, pngBytes(40, 30));
    expect(await main(["new", a], memoryIO())).toBe(0);
    const ops = [
      { type: "AddShape", page: "$page:0", shape: "ellipse", x0: 10, y0: 20, x1: 110, y1: 220, style: { color: "#1e40af", width: 4 }, fill: "#fde68a" },
      { op: "import", files: [png], at: [600, 400] },
    ].map((o) => JSON.stringify(o));
    expect(await main(["run", a, "--save"], memoryIO(ops))).toBe(0);
    const sa = memoryIO();
    expect(await main(["state", a], sa)).toBe(0);
    const [stA] = sa.json();
    const page = stA.pages[0].page.id;
    const io = memoryIO();
    expect(await main(["export", a, frag, "--page", page, "--all"], io)).toBe(0);
    expect(io.json()).toEqual([{ file: frag, kind: "fragment", elements: 2 }]);
    const sf = memoryIO();
    expect(await main(["state", frag], sf)).toBe(0);
    const [stF] = sf.json();
    expect(stF.pages).toHaveLength(1);
    expect(stF.pages[0].elements.map((e: Json) => e.kind)).toEqual(["shape", "image"]);
    expect(normalizeIds(stF.pages[0].elements)).toEqual(normalizeIds(stA.pages[0].elements));
    expect(stF.assets).toEqual(stA.assets);
    expect(stF.pages[0].elements[0].id).not.toBe(stA.pages[0].elements[0].id);
  });
  it("export --ids d'un seul objet ; --ids et --all ensemble : code 2", async () => {
    const dir = tmpDir();
    const a = join(dir, "a.roomboard");
    const frag = join(dir, "un.rbitem");
    expect(await main(["new", a], memoryIO())).toBe(0);
    const run = memoryIO([
      JSON.stringify({ type: "AddShape", page: "$page:0", shape: "rect", x0: 0, y0: 0, x1: 10, y1: 10, style: { color: "#000000", width: 2 }, fill: null }),
      JSON.stringify({ type: "AddShape", page: "$page:0", shape: "rect", x0: 20, y0: 0, x1: 30, y1: 10, style: { color: "#000000", width: 2 }, fill: null }),
    ]);
    expect(await main(["run", a, "--save"], run)).toBe(0);
    const first = run.json()[0].change.ids[0];
    const io = memoryIO();
    expect(await main(["export", a, frag, "--ids", first], io)).toBe(0);
    expect(io.json()[0].elements).toBe(1);
    const both = memoryIO();
    expect(await main(["export", a, frag, "--ids", first, "--all"], both)).toBe(2);
  });
  it("export vers .docx : code 2 ; vers .png : code 2 ; page vide : code 1", async () => {
    const dir = tmpDir();
    const a = join(dir, "a.roomboard");
    expect(await main(["new", a], memoryIO())).toBe(0);
    const docx = memoryIO();
    expect(await main(["export", a, join(dir, "x.docx")], docx)).toBe(2);
    expect(docx.errors()[0].error.code).toBe("usage");
    expect(await main(["export", a, join(dir, "x.png")], memoryIO())).toBe(2);
    const empty = memoryIO();
    expect(await main(["export", a, join(dir, "vide.rbitem")], empty)).toBe(1);
    expect(empty.errors()[0].error.code).toBe("command");
  });
});

describeWasm("OI68 — cadres : opération frame, export PDF par cadre", () => {
  beforeAll(warmModules);
  const sizes = async (path: string): Promise<number[][]> => {
    const lib = await loadPdfLib();
    const doc = await lib.PDFDocument.load(new Uint8Array(readFileSync(path)));
    return doc.getPages().map((p) => {
      const { width, height } = p.getMediaBox();
      return [Math.round(width * 100) / 100, Math.round(height * 100) / 100];
    });
  };
  const frames = (st: Json): Json[] => st.pages[0].elements.filter((e: Json) => e.kind === "unknown" && e.unknown.sourceKind === "frame");
  const outside = { type: "AddShape", page: "$page:0", shape: "rect", x0: 5000, y0: 5000, x1: 5100, y1: 5100, style: { color: "#000000", width: 2 }, fill: null };
  const build = async (extra: object[] = []): Promise<string> => {
    const a = join(tmpDir(), "c.roomboard");
    expect(await main(["new", a], memoryIO())).toBe(0);
    const ops = [
      { op: "frame", a4: "landscape", at: [960, 540] },
      { type: "SetShapeLabel", id: "$1", label: "Intro" },
      { op: "frame", a4: "portrait", at: [960, 540] },
      ...extra,
    ].map((o) => JSON.stringify(o));
    const io = memoryIO(ops);
    expect(await main(["run", a, "--save"], io)).toBe(0);
    return a;
  };
  it("OI68 frame a4 paysage puis portrait, SetShapeLabel, state : deux unknown sourceKind frame, label lu", async () => {
    const a = await build();
    const st = memoryIO();
    expect(await main(["state", a], st)).toBe(0);
    const fr = frames(st.json()[0]);
    expect(fr).toHaveLength(2);
    expect(fr[0].unknown.label).toBe("Intro");
    const [w0, h0] = [fr[0].unknown.w, fr[0].unknown.h];
    expect(w0).toBeGreaterThan(h0); // paysage
  });
  it("OI68 frame : ids = [id] (référence $n), page et rect explicites", async () => {
    const a = join(tmpDir(), "r.roomboard");
    expect(await main(["new", a], memoryIO())).toBe(0);
    const io = memoryIO([{ op: "frame", page: "$page:0", rect: [0, 0, 400, 300] }, { type: "SetShapeLabel", id: "$1", label: "A" }].map((o) => JSON.stringify(o)));
    expect(await main(["run", a, "--save"], io)).toBe(0);
    expect(io.json()[0].change.ids).toHaveLength(1);
    expect(io.json()[1].ok).toBe(true);
  });
  it("OI68 export .pdf : 2 pages 841,89 × 595,28 puis 595,28 × 841,89 ; trait hors cadre : notice « du contenu hors des cadres n'est pas exporté » ; --pages-entieres : 1 page ; --pages-entieres vers .rbitem : code 2", async () => {
    const a = await build([outside]);
    const out = join(tmpDir(), "o.pdf");
    const io = memoryIO();
    expect(await main(["export", a, out], io)).toBe(0);
    expect(io.json()[0].pages).toBe(2);
    expect(io.json()[0].notices).toContain("du contenu hors des cadres n'est pas exporté");
    expect(await sizes(out)).toEqual([[841.89, 595.28], [595.28, 841.89]]);
    const whole = join(tmpDir(), "w.pdf");
    const iw = memoryIO();
    expect(await main(["export", a, whole, "--pages-entieres"], iw)).toBe(0);
    expect(iw.json()[0].pages).toBe(1);
    expect(await sizes(whole)).toHaveLength(1);
    const bad = memoryIO();
    expect(await main(["export", a, join(tmpDir(), "x.rbitem"), "--pages-entieres"], bad)).toBe(2);
    expect(bad.errors()[0].error.code).toBe("usage");
  });
  it("OI68 frame qui chevauche : code 1, message exact", async () => {
    const a = join(tmpDir(), "k.roomboard");
    expect(await main(["new", a], memoryIO())).toBe(0);
    const ops = [{ op: "frame", rect: [0, 0, 400, 300] }, { op: "frame", rect: [200, 100, 600, 400] }].map((o) => JSON.stringify(o));
    const io = memoryIO(ops);
    expect(await main(["run", a, "--save"], io)).toBe(1);
    expect(io.errors()[0].error.message).toContain("Deux cadres ne peuvent pas se chevaucher.");
  });
});
