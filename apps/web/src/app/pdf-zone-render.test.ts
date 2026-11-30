import * as pdfLib from "pdf-lib";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { pdfDegrades } from "../../../../scripts/essais/fabriques/pdf.mjs";
import type { PdfEngine, PdfFile, PdfOpsFilter, TileBitmap, TileRect } from "../engine/render/pdf-port";
import { PDF_OBJECTS_OPTIONS } from "../platform/pdf-objects-reader";
import type { PdfDom } from "../platform/pdf-render";
import type { PdfZone } from "../platform/pdf-zones";
import { encodePng } from "../platform/png-encode";
import { pdfZoneRenderer, zoneFilter } from "./pdf-zone-render";

/** Codes de peinture du faux : 85 peinture, 91 `constructPath` (peint si son premier argument est 22), 7 et 8 : état. */
const CODES = { path: 91, paints: [85], pathPaints: [22] };
const zone = (o: Partial<PdfZone> = {}): PdfZone => ({
  page: 2, path: "zones/p2-z1.png", keep: [2, 4], total: 6, edges: [7, 8], box: [10.2, 20.6, 30, 15], scale: 2, codes: CODES, fallback: [], ...o,
});
/** fnArray de 6 opérations : 7 état, 85 peinture, 85 peinture (gardée), 91 tracé peint (22), 91 tracé peint (gardé), 8 état. */
const FN = [7, 85, 85, 91, 91, 8];
const ARGS: unknown[] = [null, null, null, [22], [22], null];
type List = { fnArray: number[]; argsArray: unknown[] };

/** Faux fichier : `renderTile` appelle le filtre sur chaque liste de `chunks`, dans l'ordre (comme pdf.js, liste par morceaux). */
function fakeEngine(chunks: (() => List)[], log: string[] = []): PdfEngine & { kept: number[] } {
  const kept: number[] = [];
  const file: PdfFile = {
    pageCount: 3,
    pageSize: async () => ({ w: 612, h: 792 }),
    async renderTile(index: number, scale: number, tile: TileRect, _signal: AbortSignal, filter?: PdfOpsFilter) {
      log.push(`tile ${index} ${scale} ${tile.x} ${tile.y} ${tile.w} ${tile.h} ${filter === undefined ? "sans" : "filtre"}`);
      let from = 0;
      for (const chunk of chunks) {
        const list = chunk();
        for (let i = from; i < list.fnArray.length; i++) if (filter?.(i, list) !== false) kept.push(i);
        from = list.fnArray.length;
      }
      return { bitmap: `${tile.w}x${tile.h}`, close: () => void log.push("bitmap close") } as unknown as TileBitmap;
    },
    destroy: () => void log.push("destroy"),
  };
  return { kept, open: async () => (log.push("open"), file) };
}
const pixels = (w: number, h: number): Uint8ClampedArray => Uint8ClampedArray.from({ length: w * h * 4 }, (_, k) => (k * 7) % 256);
function fakeDom(log: string[] = []): PdfDom {
  return {
    tile: (w, h) => ({
      canvas: {
        width: w, height: h,
        getContext: (kind: string) => ({
          drawImage: (b: unknown, x: number, y: number) => void log.push(`draw ${kind} ${(b as { bitmap: string }).bitmap} ${x} ${y}`),
          getImageData: (x: number, y: number, gw: number, gh: number) => (log.push(`getImageData ${x} ${y} ${gw} ${gh}`), { data: pixels(gw, gh), width: gw, height: gh }),
        }),
      } as unknown as HTMLCanvasElement,
      bitmap: async () => ({}) as TileBitmap,
      release: () => void log.push(`release ${w}x${h}`),
    }),
  };
}
const PDF = new Blob([new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d])]);
const bytesOf = async (b: Blob | null): Promise<number[] | null> => (b === null ? null : [...new Uint8Array(await b.arrayBuffer())]);

describe("rendu des zones par le moteur de page (OH68 T18, D18, H19)", () => {
  it("D18 : zoneFilter garde les opérations d'état et les seules peintures de keep", () => {
    const f = zoneFilter(zone());
    const list = { fnArray: FN, argsArray: ARGS };
    expect(FN.map((_, i) => f.filter(i, list))).toEqual([true, false, true, false, true, true]);
    expect(f.ok()).toBe(true);
    // Un tracé non peint (premier argument hors pathPaints) est un état : gardé.
    expect(f.filter(3, { fnArray: FN, argsArray: [null, null, null, [5], [22], null] })).toBe(true);
  });

  it("D18 : liste de longueur différente → ok() faux, render rend null", async () => {
    const f = zoneFilter(zone());
    f.filter(0, { fnArray: [...FN, 8], argsArray: [...ARGS, null] });
    expect(f.ok()).toBe(false);
    const r = await pdfZoneRenderer(fakeEngine([() => ({ fnArray: [...FN, 8], argsArray: [...ARGS, null] })]), fakeDom())(PDF);
    expect(await r.render(zone())).toBeNull();
    expect(zoneFilter(zone()).ok()).toBe(false); // aucun appel du filtre : rien de contrôlé, rendu jeté
  });

  it("D18 : code de borne différent → null", async () => {
    const first = await pdfZoneRenderer(fakeEngine([() => ({ fnArray: [9, ...FN.slice(1)], argsArray: ARGS })]), fakeDom())(PDF);
    expect(await first.render(zone())).toBeNull();
    const last = await pdfZoneRenderer(fakeEngine([() => ({ fnArray: [...FN.slice(0, 5), 9], argsArray: ARGS })]), fakeDom())(PDF);
    expect(await last.render(zone())).toBeNull();
  });

  it("D18 (patron écarté) : liste reçue par morceaux — contrôle sur la dernière liste vue, après le rendu, jamais au premier appel", async () => {
    // pdf.js appelle le filtre pendant que la liste arrive : la même liste, encore partielle, puis complétée.
    const growing: List = { fnArray: FN.slice(0, 3), argsArray: ARGS.slice(0, 3) };
    const chunks = [() => growing, () => (growing.fnArray.push(...FN.slice(3)), growing.argsArray.push(...ARGS.slice(3)), growing)];
    const eng = fakeEngine(chunks);
    const r = await pdfZoneRenderer(eng, fakeDom())(PDF);
    expect(await bytesOf(await r.render(zone()))).not.toBeNull();
    expect(eng.kept).toEqual([0, 2, 4, 5]);
    // Morceaux en objets distincts : le premier partiel, le dernier complet → rendu gardé.
    const split = await pdfZoneRenderer(fakeEngine([() => ({ fnArray: FN.slice(0, 2), argsArray: ARGS.slice(0, 2) }), () => ({ fnArray: FN, argsArray: ARGS })]), fakeDom())(PDF);
    expect(await split.render(zone())).not.toBeNull();
    // Inverse : premier morceau conforme, liste finale plus longue → rendu jeté.
    const longer = await pdfZoneRenderer(fakeEngine([() => ({ fnArray: FN, argsArray: ARGS }), () => ({ fnArray: [...FN, 8], argsArray: [...ARGS, null] })]), fakeDom())(PDF);
    expect(await longer.render(zone())).toBeNull();
  });

  it("D18 : tuile = boîte × scale, PNG encodé par encodePng des pixels du canevas", async () => {
    const log: string[] = [];
    const r = await pdfZoneRenderer(fakeEngine([() => ({ fnArray: FN, argsArray: ARGS })], log), fakeDom(log))(PDF);
    const blob = await r.render(zone());
    expect(blob?.type).toBe("image/png");
    expect(await bytesOf(blob)).toEqual([...(await encodePng(60, 30, 4, new Uint8Array(pixels(60, 30).buffer)))]);
    expect(log).toEqual(["open", "tile 1 2 20.4 41.2 60 30 filtre", "draw 2d 60x30 0 0", "getImageData 0 0 60 30", "release 60x30", "bitmap close"]);
    r.close();
    expect(log.at(-1)).toBe("destroy");
  });

  it("D18 : erreur du rendu → null", async () => {
    const eng: PdfEngine = { open: async () => ({ pageCount: 1, pageSize: async () => ({ w: 1, h: 1 }), renderTile: () => Promise.reject(new Error("rendu")), destroy: () => {} }) };
    const r = await pdfZoneRenderer(eng, fakeDom())(PDF);
    expect(await r.render(zone())).toBeNull();
  });
});

describe("H19 : options d'ouverture de pdf.js (Node)", () => {
  type Pdfjs = typeof import("pdfjs-dist/legacy/build/pdf.mjs");
  let pdfjs: Pdfjs;
  const opened: Array<{ destroy(): Promise<void> }> = [];
  const dir = (name: string): string => new URL(`../../node_modules/pdfjs-dist/${name}/`, import.meta.url).href;
  beforeAll(async () => {
    pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  });
  afterAll(async () => {
    for (const t of opened) await t.destroy();
  });
  const fnArrays = async (bytes: Uint8Array, options: Record<string, unknown>): Promise<number[][]> => {
    const task = pdfjs.getDocument({ data: bytes.slice(), ...options });
    opened.push(task);
    const doc = await task.promise;
    const out: number[][] = [];
    for (let n = 1; n <= doc.numPages; n++) out.push([...(await (await doc.getPage(n)).getOperatorList()).fnArray]);
    return out;
  };

  it("H19 : pdfDegrades ouvert avec PDF_OBJECTS_OPTIONS et avec les options de loadPdfjs (en Node) : mêmes fnArray par page", async () => {
    const png = await encodePng(20, 20, 3, Uint8Array.from({ length: 20 * 20 * 3 }, (_, k) => [40, 120, 200][k % 3]!));
    const bytes = await pdfDegrades(pdfLib, png);
    const objects = await fnArrays(bytes, { ...PDF_OBJECTS_OPTIONS, standardFontDataUrl: dir("standard_fonts") });
    const page = await fnArrays(bytes, { cMapUrl: dir("cmaps"), cMapPacked: true, standardFontDataUrl: dir("standard_fonts"), wasmUrl: dir("wasm"), verbosity: 0 });
    expect(objects.length).toBeGreaterThan(0);
    expect(page).toEqual(objects);
  });
});
