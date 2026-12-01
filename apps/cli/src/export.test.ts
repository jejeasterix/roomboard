import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, expect, it } from "vitest";
import { main } from "./main";
import { describeWasm, memoryIO, normalizeIds, pngBytes, readPdfBack, tmpDir, warmModules, WEB_SRC, type Json } from "./testing";
import type { CoreDocument } from "../../web/src/core/api";
import { type MathsKind, type MathsOpts, DEFAULT_MATHS, unitsOf } from "../../web/src/engine/maths/kind";
import { BASE_TEN, blockKind } from "../../web/src/engine/maths/base-ten";
import { FRACTIONS, PART_BLUE, readFractions } from "../../web/src/engine/maths/fractions";
import { MONEY, readMoney } from "../../web/src/engine/maths/money";
import { NUMBER_LINE, readNumberLines, valueAt } from "../../web/src/engine/maths/number-line";
import { shadeCounts, TIMES_TABLE } from "../../web/src/engine/maths/times-table";
import { DEFAULT_MODEL3D_PITCH, DEFAULT_MODEL3D_YAW } from "../../web/src/core/api";
import { defaultSolid, readSolid, solidGlb, SOLID_BOX } from "../../web/src/engine/maths/solids";
import { composeInsert } from "../../web/src/engine/tools/compose";
import { loadPdfLib } from "../../web/src/platform/pdf-load";
import { loadNodePdfjs } from "./pdf-node";
import { nodeSession } from "./session";
import { loadCore } from "./wasm-node";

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

// ---- OH48 : nombres (lot C du chapitre 6) ------------------------------------------------------------------------------
// Objets de maths posés par leur constructeur pur, comme l'outil (une étape chacun), dans le vrai cœur ; enregistrés,
// relus (identiques, ids mis à part), reconnus par leur forme après réouverture (DA-2), exportés par `roomboard export`.
async function mathsFile(kinds: readonly { readonly kind: MathsKind; readonly at: readonly [number, number] }[], opts: MathsOpts) {
  const core = await loadCore(WEB_SRC);
  const doc = core.blank();
  const page = doc.pageIds()[0]!;
  const env = { doc, page, opts, measure: (s: string, size: number) => s.length * size * 0.6 };
  const changes = kinds.map(({ kind, at }) =>
    composeInsert({ doc, insert: (src) => doc.insertFragment(src, page, 0, 0) }, page, (add, fp, frag) => kind.build(add, fp, [at[0], at[1]], env, frag)),
  );
  const dir = tmpDir();
  const file = join(dir, "nombres.roomboard");
  writeFileSync(file, doc.save("2026-11-30T00:00:00Z", "0.1.1"));
  const back = core.load(readFileSync(file));
  const backPage = back.pageIds()[0]!;
  const views = (d: CoreDocument, p: string): unknown => normalizeIds(d.elementIds(p).map((id) => d.element(id)));
  const out = join(dir, "nombres.pdf");
  const code = await main(["export", file, out], memoryIO());
  const pdf = code === 0 ? await readPdfBack(out) : null;
  const same = JSON.stringify(views(back, backPage)) === JSON.stringify(views(doc, page));
  return { doc, page, back, backPage, changes, code, pdf, same, file, env: { ...env, doc: back, page: backPage } };
}
const flat = (s: string | undefined): string => (s ?? "").replace(/\s/g, "");

describeWasm("OH48 — nombres : pose en une étape, fichier, reconnaissance, PDF", () => {
  beforeAll(warmModules);
  beforeAll(async () => {
    await loadNodePdfjs();
  });
  beforeAll(async () => {
    await loadPdfLib();
  });
  it("OH48 M11 — table 10 × 10 : une étape ; enregistrée puis relue à l'identique ; reconnue ; PDF lisible (« 54 »)", async () => {
    const r = await mathsFile([{ kind: TIMES_TABLE, at: [960, 540] }], DEFAULT_MATHS);
    expect(r.changes[0]?.ids).toHaveLength(1);
    expect(r.same).toBe(true);
    expect(TIMES_TABLE.find!(r.env)).toHaveLength(1);
    const t = r.back.element(r.back.elementIdsOfKind(r.backPage, "table")[0]!);
    expect(t?.kind === "table" ? shadeCounts(t.table) : null).toEqual({ open: 100, closed: 0 });
    expect(r.code).toBe(0);
    expect(r.pdf?.pages).toBe(1);
    expect(flat(r.pdf?.texts[0])).toContain("54");
    r.doc.undo();
    expect(r.doc.elementIds(r.page)).toHaveLength(0);
  });
  it("OH48 M8 — droite 0 à 20 au pas 2, petites graduations : une étape ; relue à l'identique ; reconnue (10 au rang 5) ; PDF lisible (« 20 »)", async () => {
    const opts = { ...DEFAULT_MATHS, numberLine: { start: 0, end: 20, step: 2, minor: true, numbers: true } };
    const r = await mathsFile([{ kind: NUMBER_LINE, at: [960, 540] }], opts);
    expect(r.changes[0]?.ids).toHaveLength(13);
    expect(r.same).toBe(true);
    const lines = readNumberLines(r.env);
    expect(lines).toHaveLength(1);
    expect(valueAt(lines[0]!, lines[0]!.majors[5]!)).toBe(10);
    expect(r.code).toBe(0);
    expect(r.pdf?.pages).toBe(1);
    expect(flat(r.pdf?.texts[0])).toContain("20");
    r.doc.undo();
    expect(r.doc.elementIds(r.page)).toHaveLength(0);
  });
  it("OH48 M8 — droite à la borne de 120 petites graduations (pas de 5, 30 intervalles) : dessinée, relue à l'identique, PDF lisible", async () => {
    const opts = { ...DEFAULT_MATHS, numberLine: { start: 0, end: 150, step: 5, minor: true, numbers: true } };
    const r = await mathsFile([{ kind: NUMBER_LINE, at: [960, 540] }], opts);
    expect(r.same).toBe(true);
    const lines = readNumberLines(r.env);
    expect(lines).toHaveLength(1);
    expect(lines[0]!.minors).toHaveLength(120);
    expect(r.code).toBe(0);
    expect(r.pdf?.pages).toBe(1);
  });
  it("OH48 M9 — barre de 4 et disque de 8, fraction écrite : une étape chacun ; relus à l'identique ; reconnus ; PDF lisible (« 0/4 »)", async () => {
    const opts = { ...DEFAULT_MATHS, fractions: { parts: 4, shape: "bar" as const, write: true } };
    const disc = { ...FRACTIONS, build: (...a: Parameters<typeof FRACTIONS.build>) => FRACTIONS.build(a[0], a[1], a[2], { ...a[3], opts: { ...opts, fractions: { parts: 8, shape: "disc", write: false } } }, a[4]) };
    const r = await mathsFile([{ kind: FRACTIONS, at: [600, 300] }, { kind: disc, at: [1300, 600] }], opts);
    expect(r.changes.map((c) => c?.ids.length)).toEqual([5, 8]);
    expect(r.same).toBe(true);
    expect(readFractions(r.env).map((f) => f.parts.length).sort()).toEqual([4, 8]);
    expect(r.code).toBe(0);
    expect(r.pdf?.pages).toBe(1);
    expect(flat(r.pdf?.texts[0])).toContain("0/4");
    expect(PART_BLUE).toBe("#4dabf7");
  });
  it("OH48 M10 — centaine, dizaine, unité : une étape chacune ; relues à l'identique ; reconnues (groupes imbriqués) ; PDF d'une page", async () => {
    const at = (block: "unit" | "ten" | "hundred") => ({ ...BASE_TEN, build: (...a: Parameters<typeof BASE_TEN.build>) => BASE_TEN.build(a[0], a[1], a[2], { ...a[3], opts: { ...a[3].opts, baseTen: { block } } }, a[4]) });
    const r = await mathsFile([{ kind: at("hundred"), at: [600, 540] }, { kind: at("ten"), at: [1200, 540] }, { kind: at("unit"), at: [1400, 300] }], DEFAULT_MATHS);
    expect(r.changes.map((c) => c?.ids.length)).toEqual([100, 10, 1]);
    expect(r.same).toBe(true);
    expect(unitsOf(r.back, r.backPage).map((u) => blockKind(r.back, u)).sort()).toEqual(["hundred", "ten", "unit"]);
    expect(r.code).toBe(0);
    expect(r.pdf?.pages).toBe(1);
  });
  it("OH48 M12 — monnaie : 2 €, 50 c, 5 € : une étape chacun ; relus à l'identique ; reconnus ; PDF lisible (« pour jouer »)", async () => {
    const at = (cents: number) => ({ ...MONEY, build: (...a: Parameters<typeof MONEY.build>) => MONEY.build(a[0], a[1], a[2], { ...a[3], opts: { ...a[3].opts, money: { cents } } }, a[4]) });
    const r = await mathsFile([{ kind: at(200), at: [400, 400] }, { kind: at(50), at: [700, 400] }, { kind: at(500), at: [1100, 400] }], DEFAULT_MATHS);
    expect(r.changes.map((c) => c?.ids.length)).toEqual([2, 1, 1]);
    expect(r.same).toBe(true);
    expect(MONEY.find!(r.env).map((u) => readMoney(r.back, u)?.cents).sort((a, b) => a! - b!)).toEqual([50, 200, 500]);
    expect(r.code).toBe(0);
    expect(flat(r.pdf?.texts[0])).toContain("pourjouer");
  });
  it("OH48 M12 — les cinq objets dans un fichier (S5) : relus à l'identique, chacun reconnu, PDF lisible", async () => {
    const opts = { ...DEFAULT_MATHS, timesTable: { n: 7 }, fractions: { parts: 4, shape: "bar" as const, write: true }, baseTen: { block: "ten" as const }, money: { cents: 500 } };
    const r = await mathsFile([
      { kind: TIMES_TABLE, at: [200, 520] }, { kind: NUMBER_LINE, at: [1100, 150] }, { kind: FRACTIONS, at: [1100, 420] },
      { kind: BASE_TEN, at: [700, 600] }, { kind: MONEY, at: [1300, 800] },
    ], opts);
    expect(r.same).toBe(true);
    expect([TIMES_TABLE, NUMBER_LINE, FRACTIONS, BASE_TEN, MONEY].map((k) => k.find!(r.env).length)).toEqual([1, 1, 2, 1, 1]); // Fractions : 2, la barre et la dizaine (dix rectangles, aucun texte), que sa forme laisse lire aussi comme dix parts (DA-2)
    expect(r.code).toBe(0);
    expect(r.pdf?.pages).toBe(1);
    const text = flat(r.pdf?.texts[0]);
    for (const w of ["21", "0/4", "pourjouer"]) expect(text).toContain(w);
  });
});

// ---- OH49 : solides (M13) ------------------------------------------------------------------------------------------
// Un solide est un `model3d` glb ordinaire dont le fichier porte ses réglages (DA-1) : aucun champ neuf dans le cœur.
describeWasm("OH49 — solides : fichier relu et exporté", () => {
  beforeAll(warmModules);
  beforeAll(async () => {
    await loadNodePdfjs();
  });
  beforeAll(async () => {
    await loadPdfLib();
  });
  it("OH49 M13 — document d'un cube : enregistré, relu, PDF lisible (1 page)", async () => {
    const s = await nodeSession(memoryIO());
    const tab = s.newTab().session;
    const ref = async (bytes: Uint8Array, name: string, mime: string) => ({ id: await tab.assets.put(new Blob([bytes as BlobPart], { type: mime })), name, mime, size: bytes.length });
    const spec = defaultSolid("cube");
    const asset = await ref(solidGlb(spec), "Cube.glb", "model/gltf-binary");
    const snapshot = await ref(pngBytes(64, 64), "Cube.glb.png", "image/png");
    await s.exec(
      JSON.stringify({ type: "AddModel3d", page: "$page:0", asset, format: "glb", files: [], w: SOLID_BOX.w, h: SOLID_BOX.h, yaw: DEFAULT_MODEL3D_YAW, pitch: DEFAULT_MODEL3D_PITCH, snapshot, matrix: [1, 0, 0, 1, 720, 300] }),
    );
    const file = join(tmpDir(), "cube.roomboard");
    await s.save(tab, file);
    const back = await s.readDoc(file, "document");
    const page = back.doc.pageIds()[0]!;
    const ids = back.doc.elementIdsOfKind(page, "model3d");
    expect(ids).toHaveLength(1);
    const el = back.doc.element(ids[0]!);
    expect(el?.kind).toBe("model3d");
    const blob = back.assets.get(asset.id);
    expect(blob).toBeDefined();
    expect(readSolid(new Uint8Array(await blob!.arrayBuffer()))).toEqual(spec);
    const out = join(tmpDir(), "cube.pdf");
    const code = await main(["export", file, out], memoryIO());
    expect(code).toBe(0);
    expect((await readPdfBack(out)).pages).toBe(1);
  });
});
