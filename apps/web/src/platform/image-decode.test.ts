import { describe, expect, it, vi } from "vitest";
import { decodeImage, DISPLAY_MAX, ImageTooLargeError, type DecodePorts } from "./image-decode";
import * as page from "./image-import";

const bmp = (width: number, height: number) => ({ width, height, close: vi.fn() }) as unknown as ImageBitmap & { close: ReturnType<typeof vi.fn> };
/** Faux ports du Worker : bitmap `w × h` au premier appel, bitmap redimensionné ensuite ; SVG refusé (pas de DOM). */
function ports(w: number, h: number) {
  const calls: (ImageBitmapOptions | undefined)[] = [];
  const made: ReturnType<typeof bmp>[] = [];
  const p: DecodePorts = {
    createImageBitmap: vi.fn(async (_src: ImageBitmapSource, opts?: ImageBitmapOptions) => {
      calls.push(opts);
      const b = opts?.resizeWidth !== undefined ? bmp(opts.resizeWidth, opts.resizeHeight ?? 0) : bmp(w, h);
      made.push(b);
      return b;
    }),
    loadSvg: vi.fn(async () => {
      throw new Error("SVG non décodable dans le Worker");
    }),
  };
  return { p, calls, made };
}
const blob = new Blob([new Uint8Array([1])]);
/** OG90 : ports de la page pour un SVG : `loadSvg(blob, size)` rend une source de cette taille, recopiée telle quelle. */
function svgPorts() {
  const calls: (ImageBitmapOptions | undefined)[] = [];
  const p: DecodePorts = {
    createImageBitmap: vi.fn(async (src: ImageBitmapSource, opts?: ImageBitmapOptions) => {
      calls.push(opts);
      const s = src as unknown as { width: number; height: number };
      return bmp(s.width, s.height);
    }),
    loadSvg: vi.fn(async (_b: Blob, size?: { w: number; h: number }) => ({ width: size?.w ?? 0, height: size?.h ?? 0 }) as unknown as ImageBitmapSource),
  };
  return { p, calls };
}

describe("décodage sans DOM (C6b, B7, B25)", () => {
  it("S5 h : max = Infinity : une photo de 6000 × 4000 garde sa pleine résolution, orientation EXIF appliquée (RF1)", async () => {
    const { p, calls } = ports(6000, 4000);
    const d = await decodeImage(blob, "jpeg", Infinity, p);
    expect([d.bitmap.width, d.bitmap.height, d.w, d.h]).toEqual([6000, 4000, 6000, 4000]);
    expect(calls).toEqual([{ imageOrientation: "from-image" }]);
  });
  it("copie d'affichage : côté le plus long ramené à 4096, original fermé", async () => {
    const { p, made } = ports(6000, 4000);
    const d = await decodeImage(blob, "png", DISPLAY_MAX, p);
    expect([d.bitmap.width, d.bitmap.height, d.w, d.h]).toEqual([4096, 2731, 6000, 4000]);
    expect(made[0]?.close).toHaveBeenCalledTimes(1);
  });
  it("plus de 100 Mpx : ImageTooLargeError, bitmap fermé", async () => {
    const { p, made } = ports(12000, 9000);
    await expect(decodeImage(blob, "png", Infinity, p)).rejects.toBeInstanceOf(ImageTooLargeError);
    expect(made[0]?.close).toHaveBeenCalledTimes(1);
  });
  it("SVG : le loadSvg du Worker refuse", async () => {
    const { p } = ports(10, 10);
    await expect(decodeImage(blob, "svg", Infinity, p)).rejects.toThrow("SVG non décodable dans le Worker");
  });
  it("OG90 : SVG à viewBox seul : taille tirée du viewBox (D64, 300 de large), peint par loadSvg à cette taille", async () => {
    const { p, calls } = svgPorts();
    const svg = new Blob(['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600"><rect width="800" height="600"/></svg>']);
    const d = await decodeImage(svg, "svg", Infinity, p);
    expect([d.bitmap.width, d.bitmap.height, d.w, d.h]).toEqual([300, 225, 300, 225]);
    expect(p.loadSvg).toHaveBeenCalledWith(svg, { w: 300, h: 225 });
    expect(calls).toEqual([undefined]);
  });
  it("OG90 : SVG à width et height : la taille du SVG, inchangée", async () => {
    const { p } = svgPorts();
    const svg = new Blob(['<svg xmlns="http://www.w3.org/2000/svg" width="120" height="80"/>']);
    const d = await decodeImage(svg, "svg", Infinity, p);
    expect([d.bitmap.width, d.bitmap.height, d.w, d.h]).toEqual([120, 80, 120, 80]);
  });
  it("OG90 : SVG au-delà de 100 Mpx : refusé avant toute pixellisation", async () => {
    const { p, calls } = svgPorts();
    const svg = new Blob(['<svg xmlns="http://www.w3.org/2000/svg" width="20000" height="20000"/>']);
    await expect(decodeImage(svg, "svg", Infinity, p)).rejects.toBeInstanceOf(ImageTooLargeError);
    expect([calls, (p.loadSvg as ReturnType<typeof vi.fn>).mock.calls]).toEqual([[], []]);
  });
  it("OG90 : SVG plus grand que max : pixellisé une fois, directement à la taille d'affichage", async () => {
    const { p, calls } = svgPorts();
    const svg = new Blob(['<svg xmlns="http://www.w3.org/2000/svg" width="8192" height="4096"/>']);
    const d = await decodeImage(svg, "svg", DISPLAY_MAX, p);
    expect([d.bitmap.width, d.bitmap.height, d.w, d.h]).toEqual([4096, 2048, 8192, 4096]);
    expect(calls).toHaveLength(1);
  });
  it("image-import réexporte les mêmes valeurs (appelants inchangés)", () => {
    expect(page.DISPLAY_MAX).toBe(DISPLAY_MAX);
    expect(page.ImageTooLargeError).toBe(ImageTooLargeError);
    expect(page.MAX_PIXELS).toBe(100_000_000);
  });
});
