import { describe, expect, it, vi } from "vitest";
import type { PdfFile, TileBitmap } from "../engine/render/pdf-port";
import { sharePdfFiles } from "../engine/render/pdf-shared";
import { MAX_THUMB_PAGES, createThumbPdfPages } from "./thumb-pdf-pages";

/** Faux PdfFile : chaque `renderTile` est gardé (signal, résolution à la main). */
function fakeFile() {
  const renders: Array<{ index: number; scale: number; signal: AbortSignal; done(b: TileBitmap): void }> = [];
  const destroy = vi.fn();
  const releasePage = vi.fn((_i: number) => undefined);
  const file: PdfFile = {
    pageCount: 3,
    pageSize: async () => ({ w: 612, h: 792 }),
    renderTile: (index, scale, _t, signal) =>
      new Promise<TileBitmap>((ok, ko) => {
        renders.push({ index, scale, signal, done: ok });
        signal.addEventListener("abort", () => ko(new DOMException("annulé", "AbortError")));
      }),
    releasePage,
    destroy,
  };
  return { file, renders, destroy, releasePage };
}
const bitmap = () => ({ width: 1, height: 1, close: vi.fn() }) as unknown as TileBitmap & { close: ReturnType<typeof vi.fn> };

describe("OI86 : fonds PDF des miniatures", () => {
  it("même page, même taille demandée deux fois (page modifiée) : un seul rendu pdf.js, bitmap partagé", async () => {
    const f = fakeFile();
    const pages = createThumbPdfPages(() => Promise.resolve(f.file));
    const a = pages.page("pdf1", 0, 0.5, 100, 130);
    await vi.waitFor(() => expect(f.renders).toHaveLength(1));
    const b0 = bitmap();
    f.renders[0]!.done(b0);
    expect(await a).toBe(b0);
    expect(await pages.page("pdf1", 0, 0.5, 100, 130)).toBe(b0);
    expect(await pages.page("pdf1", 0, 0.5, 100, 130)).toBe(b0);
    expect(f.renders).toHaveLength(1);
    expect(b0.close).not.toHaveBeenCalled();
    pages.dispose();
    expect(b0.close).toHaveBeenCalledTimes(1);
    await vi.waitFor(() => expect(f.destroy).toHaveBeenCalledTimes(1));
  });

  it("rendu en cours remplacé par une autre taille de la même page : annulé ; une autre page n'est pas touchée", async () => {
    const f = fakeFile();
    const pages = createThumbPdfPages(() => Promise.resolve(f.file));
    const old = pages.page("pdf1", 0, 0.5, 100, 130);
    const other = pages.page("pdf1", 1, 0.5, 100, 130);
    await vi.waitFor(() => expect(f.renders).toHaveLength(2));
    const fresh = pages.page("pdf1", 0, 1, 200, 260);
    await vi.waitFor(() => expect(f.renders).toHaveLength(3));
    expect(f.renders[0]!.signal.aborted).toBe(true);
    expect(f.renders[1]!.signal.aborted).toBe(false);
    expect(await old).toBeNull();
    const b = bitmap();
    f.renders[2]!.done(b);
    expect(await fresh).toBe(b);
    f.renders[1]!.done(bitmap());
    expect(await other).not.toBeNull();
    pages.dispose();
  });

  it("cache borné : au-delà de MAX_THUMB_PAGES, le plus ancien bitmap est fermé", async () => {
    const f = fakeFile();
    const pages = createThumbPdfPages(() => Promise.resolve(f.file));
    const made: Array<ReturnType<typeof bitmap>> = [];
    for (let i = 0; i <= MAX_THUMB_PAGES; i++) {
      const p = pages.page("pdf1", i, 0.5, 100 + i, 130);
      await vi.waitFor(() => expect(f.renders).toHaveLength(i + 1));
      const b = bitmap();
      made.push(b);
      f.renders[i]!.done(b);
      await p;
    }
    expect(made[0]!.close).toHaveBeenCalledTimes(1);
    expect(made[1]!.close).not.toHaveBeenCalled();
    pages.dispose();
  });

  it("dispose pendant un rendu : rendu annulé, rien ne fuit, plus aucun rendu", async () => {
    const f = fakeFile();
    const pages = createThumbPdfPages(() => Promise.resolve(f.file));
    const p = pages.page("pdf1", 0, 0.5, 100, 130);
    await vi.waitFor(() => expect(f.renders).toHaveLength(1));
    pages.dispose();
    expect(f.renders[0]!.signal.aborted).toBe(true);
    expect(await p).toBeNull();
    expect(await pages.page("pdf1", 0, 0.5, 100, 130)).toBeNull();
    expect(f.renders).toHaveLength(1);
  });
});

describe("OI86 : document pdf.js partagé (écran et miniatures)", () => {
  it("deux baux, une seule ouverture ; détruit au dernier bail ; page libérée seulement sans rendu en cours de cette page", async () => {
    const f = fakeFile();
    const open = vi.fn((_a: string) => Promise.resolve(f.file));
    const share = sharePdfFiles(open);
    const screen = await share("pdf1")!;
    const thumbs = await share("pdf1")!;
    expect(open).toHaveBeenCalledTimes(1);
    const sig = new AbortController().signal;
    const at = { x: 0, y: 0, w: 10, h: 10 };
    const tile = screen.renderTile(0, 1, at, sig);
    const thumb0 = thumbs.renderTile(0, 1, at, sig);
    const thumb1 = thumbs.renderTile(1, 1, at, sig);
    for (const r of f.renders) r.done(bitmap());
    await Promise.all([tile, thumb0, thumb1]);
    thumbs.releasePage?.(0);
    expect(f.releasePage).not.toHaveBeenCalled(); // l'écran retient cette page
    thumbs.releasePage?.(1);
    expect(f.releasePage.mock.calls).toEqual([[1]]);
    const thumb2 = thumbs.renderTile(2, 1, at, sig);
    screen.destroy(); // onglet désactivé : la page vue à l'écran est libérée, pas celle que la miniature rend
    screen.destroy(); // un bail rendu deux fois ne compte qu'une fois
    expect(f.releasePage.mock.calls).toEqual([[1], [0]]);
    expect(f.destroy).not.toHaveBeenCalled();
    f.renders[3]!.done(bitmap());
    await thumb2;
    thumbs.destroy();
    expect(f.destroy).toHaveBeenCalledTimes(1);
    await share("pdf1");
    expect(open).toHaveBeenCalledTimes(2); // rouvert après la destruction
  });

  it("ouverture en échec : rejet pour chacun, rouvert au prochain appel ; asset absent : null", async () => {
    const open = vi.fn((a: string) => (a === "absent" ? null : Promise.reject(new Error("illisible"))));
    const share = sharePdfFiles(open);
    await expect(share("pdf1")).rejects.toThrow("illisible");
    await expect(share("pdf1")).rejects.toThrow("illisible");
    expect(open).toHaveBeenCalledTimes(2);
    expect(share("absent")).toBeNull();
  });
});

describe("OR90 (W1-12) : ouverture en échec", () => {
  it("retentée à la demande suivante", async () => {
    const open = vi.fn<() => Promise<PdfFile>>(() => Promise.reject(new Error("momentané")));
    const pages = createThumbPdfPages(open);
    expect(await pages.page("pdf1", 0, 0.5, 100, 130)).toBeNull();
    expect(await pages.page("pdf1", 0, 0.5, 100, 130)).toBeNull();
    expect(open).toHaveBeenCalledTimes(2);
    pages.dispose();
  });
});
