import { describe, expect, it, vi } from "vitest";
import { createPdfEngine, PDF_ENCRYPTED_MESSAGE, PdfEncryptedError, type PdfDom, type PdfjsBinding, type PdfjsDocument, type PdfjsPage } from "./pdf-render";

class PasswordError extends Error {}

function fakePage(w: number, h: number, log: string[], delay = 0): PdfjsPage {
  return {
    getViewport: ({ scale, offsetX = 0, offsetY = 0 }) => {
      log.push(`viewport ${scale} ${offsetX} ${offsetY}`);
      return { width: w * scale, height: h * scale };
    },
    render: (p) => {
      const cv = "canvas" in p ? p.canvas : p.canvasContext.canvas;
      log.push(`render ${cv.width}x${cv.height}`);
      let fail: (e: Error) => void = () => undefined;
      const promise = new Promise<void>((ok, ko) => {
        fail = ko;
        setTimeout(ok, delay);
      });
      return { promise, cancel: () => (log.push("cancel"), fail(new Error("annulé"))) };
    },
    cleanup: () => (log.push("cleanup"), true),
  };
}
function fakeDoc(log: string[], o: { pages?: number; info?: unknown; delay?: number } = {}): PdfjsDocument {
  return {
    numPages: o.pages ?? 2,
    getPage: async (n) => (log.push(`getPage ${n}`), fakePage(792, 612, log, o.delay)),
    getMetadata: async () => ({ info: o.info ?? { PDFFormatVersion: "1.7" } }),
    destroy: async () => void log.push("destroy"),
  };
}
const binding = (open: (d: Uint8Array) => Promise<PdfjsDocument>): PdfjsBinding => ({ open, isPasswordError: (e) => e instanceof PasswordError });
const dom = (log: string[]): PdfDom => ({
  tile: (w, h) => ({
    canvas: { width: w, height: h } as HTMLCanvasElement,
    bitmap: async () => ({ w, h }) as unknown as CanvasImageSource,
    release: () => void log.push(`release ${w}x${h}`),
  }),
});
const PDF = new Blob([new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d])]);
const live = (): AbortSignal => new AbortController().signal;

describe("moteur PDF (PF8, PF12)", () => {
  it("open : document lu, pageCount, pageSize = viewport à l'échelle 1 (après /Rotate), pages demandées à partir de 1", async () => {
    const log: string[] = [];
    const seen: number[][] = [];
    const engine = createPdfEngine(async () => binding(async (d) => (seen.push([...d]), fakeDoc(log, { pages: 3 }))), dom(log));
    const f = await engine.open(PDF);
    expect([f.pageCount, seen]).toEqual([3, [[0x25, 0x50, 0x44, 0x46, 0x2d]]]);
    expect(await f.pageSize(2)).toEqual({ w: 792, h: 612 });
    expect(log).toEqual(["getPage 3", "viewport 1 0 0"]);
  });

  it("mot de passe d'ouverture : PdfEncryptedError, message « PDF chiffré, non pris en charge » (S2)", async () => {
    const engine = createPdfEngine(async () => binding(async () => Promise.reject(new PasswordError("No password given"))));
    const e = await engine.open(PDF).catch((x: unknown) => x);
    expect(e).toBeInstanceOf(PdfEncryptedError);
    expect((e as Error).message).toBe(PDF_ENCRYPTED_MESSAGE);
    expect(PDF_ENCRYPTED_MESSAGE).toBe("PDF chiffré, non pris en charge");
  });

  it("EncryptFilterName dans les infos (mot de passe de droits seul) : PdfEncryptedError, document détruit (Review Focus 2)", async () => {
    const log: string[] = [];
    const engine = createPdfEngine(async () => binding(async () => fakeDoc(log, { info: { EncryptFilterName: "Standard" } })));
    await expect(engine.open(PDF)).rejects.toBeInstanceOf(PdfEncryptedError);
    expect(log).toContain("destroy");
  });

  it("autre erreur d'ouverture : relancée telle quelle", async () => {
    const engine = createPdfEngine(async () => binding(async () => Promise.reject(new Error("Invalid PDF structure."))));
    await expect(engine.open(PDF)).rejects.toThrow("Invalid PDF structure.");
  });

  it("renderTile : viewport à l'échelle, décalé de -x, -y ; toile de la taille de la tuile, bitmap rendu, toile libérée", async () => {
    const log: string[] = [];
    const f = await createPdfEngine(async () => binding(async () => fakeDoc(log)), dom(log)).open(PDF);
    const bmp = await f.renderTile(1, 2.5, { x: 1024, y: 2048, w: 1024, h: 500 }, live());
    expect(bmp).toEqual({ w: 1024, h: 500 });
    expect(log).toEqual(["getPage 2", "viewport 2.5 -1024 -2048", "render 1024x500", "release 1024x500"]);
  });

  it("OI75 : releasePage : page nettoyée (cleanup de pdf.js) et oubliée ; le rendu suivant la redemande", async () => {
    const log: string[] = [];
    const f = await createPdfEngine(async () => binding(async () => fakeDoc(log)), dom(log)).open(PDF);
    await f.renderTile(0, 1, { x: 0, y: 0, w: 10, h: 10 }, live());
    f.releasePage?.(0);
    await vi.waitFor(() => expect(log).toContain("cleanup"));
    await f.renderTile(0, 1, { x: 0, y: 0, w: 10, h: 10 }, live());
    expect(log.filter((l) => l.startsWith("getPage"))).toEqual(["getPage 1", "getPage 1"]);
    f.releasePage?.(1); // page jamais demandée : rien
    expect(log.filter((l) => l === "cleanup")).toHaveLength(1);
  });

  it("renderTile annulé en cours : task.cancel, rejet, toile libérée ; signal déjà annulé : aucun rendu", async () => {
    const log: string[] = [];
    const f = await createPdfEngine(async () => binding(async () => fakeDoc(log, { delay: 50 })), dom(log)).open(PDF);
    const ctrl = new AbortController();
    const p = f.renderTile(0, 1, { x: 0, y: 0, w: 10, h: 10 }, ctrl.signal);
    await vi.waitFor(() => expect(log).toContain("render 10x10"));
    ctrl.abort();
    await expect(p).rejects.toBeTruthy();
    expect(log.slice(-2)).toEqual(["cancel", "release 10x10"]);
    const gone = new AbortController();
    gone.abort();
    const before = log.length;
    await expect(f.renderTile(0, 1, { x: 0, y: 0, w: 10, h: 10 }, gone.signal)).rejects.toBeTruthy();
    expect(log.slice(before).filter((l) => l.startsWith("render"))).toEqual([]);
  });

  it("chargeur appelé une fois pour deux ouvertures ; chargeur en échec : réessayé à l'ouverture suivante", async () => {
    const log: string[] = [];
    let calls = 0;
    const engine = createPdfEngine(async () => {
      calls += 1;
      if (calls === 1) throw new Error("morceau absent");
      return binding(async () => fakeDoc(log));
    });
    await expect(engine.open(PDF)).rejects.toThrow("morceau absent");
    await engine.open(PDF);
    await engine.open(PDF);
    expect(calls).toBe(2);
  });

  it("getPage rejeté : l'entrée n'est pas gardée, la page est retentée au prochain appel (relecture T16)", async () => {
    const log: string[] = [];
    let first = true;
    const doc: PdfjsDocument = {
      ...fakeDoc(log),
      getPage: async (n) => {
        log.push(`getPage ${n}`);
        if (first) {
          first = false;
          throw new Error("page illisible");
        }
        return fakePage(792, 612, log);
      },
    };
    const f = await createPdfEngine(async () => binding(async () => doc), dom(log)).open(PDF);
    await expect(f.pageSize(0)).rejects.toThrow("page illisible");
    expect(await f.pageSize(0)).toEqual({ w: 792, h: 612 });
    expect(log.filter((l) => l === "getPage 1")).toHaveLength(2);
  });

  it("destroy : document détruit ; renderTile ensuite rejeté", async () => {
    const log: string[] = [];
    const f = await createPdfEngine(async () => binding(async () => fakeDoc(log)), dom(log)).open(PDF);
    f.destroy();
    await expect(f.renderTile(0, 1, { x: 0, y: 0, w: 1, h: 1 }, live())).rejects.toThrow("PDF fermé");
    expect(log.filter((l) => l === "destroy")).toHaveLength(1);
  });

  it("renderTile avec filtre : operationsFilter et background transparent passés à render ; sans filtre : appel d'avant identique", async () => {
    const seen: Array<Record<string, unknown>> = [];
    const page: PdfjsPage = {
      getViewport: ({ scale }) => ({ width: 10 * scale, height: 10 * scale }),
      render: (p) => (seen.push({ ...p }), { promise: Promise.resolve(), cancel: () => undefined }),
    };
    const doc: PdfjsDocument = { numPages: 1, getPage: async () => page, getMetadata: async () => ({ info: {} }), destroy: async () => undefined };
    // pdf.js ignore `canvasContext` dès que `canvas` est donné et prend alors un contexte `alpha: false` (pdf.mjs l. 24260,
    // 24325, 14186) : le fond transparent deviendrait noir. Avec filtre : contexte 2d à alpha de la toile, sans `canvas`.
    const asked: unknown[] = [];
    const ctx = { tag: "ctx" };
    const alphaDom: PdfDom = { tile: (w, h) => ({ canvas: { width: w, height: h, getContext: (...a: unknown[]) => (asked.push(a), ctx) } as unknown as HTMLCanvasElement, bitmap: async () => ({}) as CanvasImageSource, release: () => undefined }) };
    const f = await createPdfEngine(async () => binding(async () => doc), alphaDom).open(PDF);
    const filter = (i: number): boolean => i !== 3;
    await f.renderTile(0, 2, { x: 4, y: 6, w: 8, h: 9 }, live(), filter);
    await f.renderTile(0, 2, { x: 4, y: 6, w: 8, h: 9 }, live());
    expect(Object.keys(seen[0]!).sort()).toEqual(["background", "canvasContext", "operationsFilter", "viewport"]);
    expect([seen[0]!["operationsFilter"], seen[0]!["background"], seen[0]!["canvasContext"]]).toEqual([filter, "rgba(0,0,0,0)", ctx]);
    expect(asked).toEqual([["2d"]]);
    expect(Object.keys(seen[1]!).sort()).toEqual(["canvas", "viewport"]);
  });
});

it("OS11 (E3-4) : `pause` est branchée entre deux morceaux du rendu ; sans elle, rien n'est posé", async () => {
  const tasks: { onContinue?: unknown }[] = [];
  const page = fakePage(100, 100, []);
  const doc: PdfjsDocument = { ...fakeDoc([]), getPage: async () => ({ ...page, render: (p) => { const t = page.render(p); tasks.push(t); return t; } }) };
  const f = await createPdfEngine(async () => binding(async () => doc), dom([])).open(PDF);
  const pause = (go: () => void): void => go();
  await f.renderTile(0, 1, { x: 0, y: 0, w: 10, h: 10 }, live(), undefined, pause);
  await f.renderTile(0, 1, { x: 0, y: 0, w: 10, h: 10 }, live());
  expect(tasks.map((t) => t.onContinue)).toEqual([pause, undefined]);
});
