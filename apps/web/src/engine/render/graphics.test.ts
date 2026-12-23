import { describe, expect, it } from "vitest";
import { graphicsText, readGraphics } from "./graphics";

const canvas = (w: number, h: number, kind: string, attrs: object | null): HTMLCanvasElement =>
  ({
    width: w,
    height: h,
    ownerDocument: { createElement: () => ({ getContext: () => null }) },
    getContext: (k: string) => (k === kind ? { getContextAttributes: () => attrs } : null),
  }) as unknown as HTMLCanvasElement;

describe("OR91 relevé graphique", () => {
  it("lit les attributs accordés, jamais ceux demandés", () => {
    const scene = canvas(3840, 2160, "2d", { alpha: true });
    expect(readGraphics(scene, canvas(3840, 2160, "2d", { desynchronized: false }))).toEqual({
      engine: null, scene: [3840, 2160], live: [3840, 2160], sceneAlpha: true, desynchronized: false,
    });
  });

  it("couche vive en WebGL2 : ses attributs sont lus aussi ; contexte muet : inconnu", () => {
    const scene = canvas(10, 10, "2d", null);
    expect(readGraphics(scene, canvas(10, 10, "webgl2", { desynchronized: true })).desynchronized).toBe(true);
    expect(readGraphics(scene, canvas(10, 10, "2d", null)).desynchronized).toBeNull();
  });

  it("texte en clair", () => {
    expect(graphicsText({ engine: "ANGLE (Intel)", scene: [3840, 2160], live: [3840, 2160], sceneAlpha: true, desynchronized: true })).toBe(
      "Dessin : ANGLE (Intel) · surface 3840 × 2160 px · affichage direct : oui",
    );
    expect(graphicsText({ engine: null, scene: [1, 2], live: [1, 2], sceneAlpha: null, desynchronized: null })).toBe("Dessin : moteur inconnu · surface 1 × 2 px · affichage direct : inconnu");
  });
});
