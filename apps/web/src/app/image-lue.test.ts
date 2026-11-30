import { describe, expect, it } from "vitest";
import type { ImageData } from "../core/api";
import { affineLecture, tailleLecture } from "./image-lue";

const img = (p: Partial<ImageData> = {}): ImageData => ({ asset: "a", w: 400, h: 200, ...p });
const app = (m: readonly number[], x: number, y: number): [number, number] => [m[0]! * x + m[2]! * y + m[4]!, m[1]! * x + m[3]! * y + m[5]!];

describe("affineLecture (OI77, D6 : l'image est lue comme affichée)", () => {
  it("sans réglage et bitmap pleine taille : identité", () => {
    expect(affineLecture(img(), 400)).toEqual([1, 0, 0, 1, 0, 0]);
    expect(tailleLecture(img(), 400)).toEqual([400, 200]);
  });
  it("bitmap réduite de moitié : la taille de lecture suit", () => {
    expect(tailleLecture(img(), 200)).toEqual([200, 100]);
    expect(affineLecture(img(), 200)).toEqual([1, 0, 0, 1, 0, 0]);
  });
  it("rognage : le coin du rognage devient l'origine", () => {
    const i = img({ crop: [100, 50, 200, 100] });
    expect(tailleLecture(i, 400)).toEqual([200, 100]);
    expect(app(affineLecture(i, 400), 100, 50)).toEqual([0, 0]);
  });
  it("un quart de tour horaire : la boîte est échangée, le coin haut-gauche source va en haut à droite", () => {
    const i = img({ quarterTurns: 1 });
    expect(tailleLecture(i, 400)).toEqual([200, 400]);
    expect(app(affineLecture(i, 400), 0, 0)).toEqual([200, 0]);
    expect(app(affineLecture(i, 400), 400, 200)).toEqual([0, 400]);
  });
  it("retournement horizontal avec bitmap réduite", () => {
    const i = img({ flipX: true });
    expect(app(affineLecture(i, 200), 0, 0)).toEqual([200, 0]);
  });
});
