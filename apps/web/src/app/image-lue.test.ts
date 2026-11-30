import { describe, expect, it } from "vitest";
import type { ImageData } from "../core/api";
import type { Matrix } from "../core/api";
import { applyMatrix } from "../core/shapes";
import { affineLecture, chargerImageLue, tailleLecture } from "./image-lue";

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

describe("orientation portée par la matrice (OI77, relecture 3 : Maj+R, Maj+H, Alt+T)", () => {
  const horaire: Matrix = [0, 1, -1, 0, 500, 0]; // (x, y) -> (-y + 500, x), comme `rotate-cw` de core/arrange.ts
  const miroir: Matrix = [-1, 0, 0, 1, 500, 0];
  const c30 = Math.cos(Math.PI / 6);
  const s30 = Math.sin(Math.PI / 6);

  it("quart de tour par la matrice : boîte échangée, le coin haut-gauche source va en haut à droite", () => {
    expect(tailleLecture(img(), 400, horaire)).toEqual([200, 400]);
    expect(app(affineLecture(img(), 400, horaire), 0, 0)).toEqual([200, 0]);
    expect(app(affineLecture(img(), 400, horaire), 400, 200)).toEqual([0, 400]);
  });
  it("miroir par la matrice : la boîte garde sa taille, le bord gauche passe à droite", () => {
    expect(tailleLecture(img(), 400, miroir)).toEqual([400, 200]);
    expect(app(affineLecture(img(), 400, miroir), 0, 0)).toEqual([400, 0]);
  });
  it("rotation quelconque : lecture de l'image non tournée", () => {
    const r: Matrix = [c30, s30, -s30, c30, 10, 10];
    expect(tailleLecture(img(), 400, r)).toEqual([400, 200]);
    expect(affineLecture(img(), 400, r)).toEqual([1, 0, 0, 1, 0, 0]);
  });
  it("les réglages de l'image se composent avec la matrice (rognage puis quart de tour)", () => {
    const i = img({ crop: [100, 50, 200, 100] });
    expect(tailleLecture(i, 400, horaire)).toEqual([100, 200]);
    expect(app(affineLecture(i, 400, horaire), 100, 50)).toEqual([100, 0]);
  });

  const ports = () => {
    const ctx = { fillStyle: "", fillRect() {}, setTransform: () => undefined, drawImage() {} };
    return {
      assets: { get: () => new Blob(["x"], { type: "image/png" }) },
      decode: async () => ({ bitmap: { width: 400, height: 200, close() {} } }) as never,
      canevas: () => ({ width: 0, height: 0, getContext: () => ctx }) as unknown as HTMLCanvasElement,
    };
  };
  it("pose : un quart de tour devient une matrice sans rotation sur la boîte monde", async () => {
    const s = await chargerImageLue("p1", img(), horaire, ports());
    expect([s!.largeurLue, s!.hauteurLue, s!.displayW, s!.displayH]).toEqual([200, 400, 200, 400]);
    expect(applyMatrix(s!.matrix, 0, 0)).toEqual([300, 0]);
    expect(applyMatrix(s!.matrix, 200, 400)).toEqual([500, 400]);
  });
  it("pose : un miroir se place sur sa boîte monde", async () => {
    const s = await chargerImageLue("p1", img(), miroir, ports());
    expect(applyMatrix(s!.matrix, 0, 0)).toEqual([100, 0]);
    expect(applyMatrix(s!.matrix, 400, 200)).toEqual([500, 200]);
  });
  it("pose : une rotation quelconque garde la matrice et l'image non tournée", async () => {
    const r: Matrix = [c30, s30, -s30, c30, 10, 10];
    const s = await chargerImageLue("p1", img(), r, ports());
    expect(s!.matrix).toEqual(r);
    expect([s!.largeurLue, s!.hauteurLue]).toEqual([400, 200]);
  });
});
