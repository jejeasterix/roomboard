import { describe, expect, it, vi } from "vitest";
import { ImageTooLargeError } from "../platform/image-import";
import { FACE_BYTES, shrinkImage, type ShrinkPorts } from "./face-image";

const PNG = Uint8Array.of(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
/** Poids rendu par côté ; les tailles essayées, dans l'ordre. */
const ports = (weight: (side: number) => number) => {
  const sides: number[] = [];
  const types: string[] = [];
  const close = vi.fn();
  const p: ShrinkPorts = {
    decode: async (b, _k, side) => { sides.push(side); types.push(b.type); return { bitmap: { width: side, height: side / 2, close } as unknown as ImageBitmap, w: 4000, h: 2000 }; },
    encode: async (b) => new Blob([new Uint8Array(weight(b.width))], { type: "image/webp" }),
  };
  return { p, sides, types, close };
};

describe("OT79 : image d'une face", () => {
  it("légère du premier coup : 512 px, et l'image décodée est rendue", async () => {
    const { p, sides, close } = ports(() => 1000);
    expect(await shrinkImage(new Blob([PNG]), "a.png", p)).toMatchObject({ w: 512, h: 256 });
    expect(sides).toEqual([512]);
    expect(close).toHaveBeenCalledTimes(1);
  });
  it("trop lourde (Safari écrit un PNG) : plus petite, puis encore plus petite", async () => {
    const { p, sides, close } = ports((s) => (s > 300 ? FACE_BYTES + 1 : 10));
    expect(await shrinkImage(new Blob([PNG]), "a.png", p)).toMatchObject({ w: 256 });
    expect(sides).toEqual([512, 384, 256]);
    expect(close).toHaveBeenCalledTimes(3);
  });
  it("SVG sans type (fichier rendu par la coque) : son type lui est donné, sinon il ne se lit pas", async () => {
    const { p, types } = ports(() => 10);
    await shrinkImage(new Blob(['<svg xmlns="http://www.w3.org/2000/svg"/>']), "a.svg", p);
    expect(types).toEqual(["image/svg+xml"]);
  });
  it("pas une image, ou illisible : null ; au-delà de 100 millions de points : la phrase de l'import", async () => {
    const { p } = ports(() => 10);
    expect(await shrinkImage(new Blob(["texte"]), "a.txt", p)).toBeNull();
    expect(await shrinkImage(new Blob([PNG]), "a.png", { ...p, decode: async () => { throw new Error("abîmée"); } })).toBeNull();
    await expect(shrinkImage(new Blob([PNG]), "a.png", { ...p, decode: async () => { throw new ImageTooLargeError(); } })).rejects.toThrow(ImageTooLargeError);
  });
});
