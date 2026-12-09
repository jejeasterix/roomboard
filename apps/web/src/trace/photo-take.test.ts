import { describe, expect, it, vi } from "vitest";
import type { Command } from "../core/api";
import { PHOTO_SHIFT } from "./photo";
import { PHOTO_SAID, takePhoto, type PhotoTakeDeps } from "./photo-take";

function deps(over: Partial<PhotoTakeDeps> = {}) {
  const runs: Command[] = [];
  const painted: { rect: unknown; scale: number; w: number; h: number }[] = [];
  const blob = new Blob([new Uint8Array([137, 80, 78, 71])], { type: "image/png" });
  const d: PhotoTakeDeps = {
    camera: () => ({ zoom: 2, tx: 100, ty: 50 }),
    page: () => "p1",
    image: vi.fn(async (w: number, h: number, paint: (ctx: CanvasRenderingContext2D) => boolean) => {
      const ok = paint({} as CanvasRenderingContext2D);
      painted.push({ rect: null, scale: 0, w, h });
      return ok ? blob : null;
    }),
    paint: vi.fn((_ctx, rect, scale) => {
      painted.push({ rect, scale, w: 0, h: 0 });
      return true;
    }),
    putAsset: vi.fn(async () => "asset-1"),
    run: vi.fn((cmd: Command) => {
      runs.push(cmd);
      return cmd.type === "AddPage" ? { pages: ["p2"], ids: [], removed: [], full: false, version: 1 } : { pages: [], ids: ["img-1"], removed: [], full: false, version: 2 };
    }),
    layout: () => "landscape",
    showPage: vi.fn(),
    select: vi.fn(),
    copy: vi.fn(async (b: Promise<Blob>) => void (await b)),
    ...over,
  };
  return { d, runs, painted, blob };
}
const FRAME = { x: 100, y: 50, w: 300, h: 150 };

describe("takePhoto (OH17, O18)", () => {
  it("peint la zone par le peintre de l'écran à deux pixels par pixel de la scène", async () => {
    const { d, painted } = deps();
    await takePhoto("copy", FRAME, d);
    expect(d.image).toHaveBeenCalledWith(600, 300, expect.any(Function));
    expect(painted[0]).toMatchObject({ rect: { x0: 100, y0: 50, x1: 400, y1: 200 }, scale: 2 });
  });
  it("« Sur cette page » : un AddImage de la taille de la zone, décalé pour se voir, puis choisi", async () => {
    const { d, runs } = deps();
    expect(await takePhoto("page", FRAME, d)).toBe(PHOTO_SAID.page);
    expect(runs).toHaveLength(1);
    const add = runs[0] as Extract<Command, { type: "AddImage" }>;
    expect(add).toMatchObject({ type: "AddImage", page: "p1", w: 600, h: 300, asset: { id: "asset-1", mime: "image/png", name: "photo.png" } });
    // Zone du monde (0, 0)-(150, 75) : 150 / 600 = 0,25 par pixel ; décalage de 24 px de la scène = 12 unités à ×2.
    expect(add.matrix).toEqual([0.25, 0, 0, 0.25, PHOTO_SHIFT / 2, PHOTO_SHIFT / 2]);
    expect(d.select).toHaveBeenCalledWith(["img-1"]);
    expect(d.showPage).not.toHaveBeenCalled();
  });
  it("« Sur une nouvelle page » : page ajoutée après la page montrée, au même format, image à la place de la zone, page montrée", async () => {
    const { d, runs } = deps();
    expect(await takePhoto("new-page", FRAME, d)).toBe(PHOTO_SAID["new-page"]);
    expect(runs[0]).toEqual({ type: "AddPage", after: "p1", mode: "landscape" });
    expect(runs[1]).toMatchObject({ type: "AddImage", page: "p2", matrix: [0.25, 0, 0, 0.25, 0, 0] });
    expect(d.showPage).toHaveBeenCalledWith("p2");
    expect(d.select).toHaveBeenCalledWith(["img-1"]);
  });
  it("« Copier » : l'écriture part pendant le geste (avant toute attente), avec la promesse de l'image ; rien n'est écrit", async () => {
    const { d, runs, blob } = deps();
    const pending = takePhoto("copy", FRAME, d);
    expect(d.copy).toHaveBeenCalledTimes(1); // appelée de façon synchrone : WebKit refuse une écriture hors du geste
    await expect((d.copy as ReturnType<typeof vi.fn>).mock.calls[0]![0]).resolves.toBe(blob);
    expect(await pending).toBe(PHOTO_SAID.copy);
    expect(runs).toHaveLength(0);
  });
  it("échecs dits en mots simples : rendu impossible, copie refusée", async () => {
    expect(await takePhoto("page", FRAME, deps({ paint: () => false }).d)).toBe(PHOTO_SAID.failed);
    expect(await takePhoto("copy", FRAME, deps({ copy: () => Promise.reject(new Error("refus")) }).d)).toBe(PHOTO_SAID.copyFailed);
    expect(await takePhoto("copy", FRAME, deps({ paint: () => false }).d)).toBe(PHOTO_SAID.failed);
  });
});
