import { afterEach, describe, expect, it, vi } from "vitest";
import { FADE_MS, LASER_LIFE_MS, createFadingInk, rgbOf } from "./fading-ink";

const alpha = (color: string): number => Number(/rgba\(\d+, \d+, \d+, ([\d.]+)\)/.exec(color)?.[1] ?? "NaN");
const square = new Float32Array([0, 0, 10, 0, 10, 10, 0, 10]);
const spanX = (o: Float32Array): number => {
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < o.length; i += 2) if (!Number.isNaN(o[i]!)) { lo = Math.min(lo, o[i]!); hi = Math.max(hi, o[i]!); }
  return hi - lo;
};

describe("fading-ink (OH12, DA-3)", () => {
  it("vide : aucun travail (même tableau gelé, inactif)", () => {
    const f = createFadingInk();
    const a = f.live(0, 1);
    expect(a).toHaveLength(0);
    expect(f.live(16, 1)).toBe(a);
    expect(Object.isFrozen(a)).toBe(true);
    expect(f.active(0)).toBe(false);
  });
  it("laser : rouge sous le trait aussitôt, halo à 25 % peint avant le cœur", () => {
    const f = createFadingInk();
    f.trail(1, 0, 0, 0);
    f.trail(1, 20, 0, 16);
    const v = f.live(20, 1);
    expect(v).toHaveLength(2);
    expect(v[0]!.color).toBe("rgba(220, 38, 38, 0.25)");
    expect(v[1]!.color).toBe("rgba(220, 38, 38, 1)");
    expect(f.active(20)).toBe(true);
  });
  it("laser : plus rien 1 000 ms après le dernier point, une fois le doigt levé", () => {
    const f = createFadingInk();
    f.trail(1, 0, 0, 0);
    f.trail(1, 20, 0, 16);
    f.endTrail(1);
    expect(f.active(16 + LASER_LIFE_MS - 1)).toBe(true);
    expect(f.live(16 + LASER_LIFE_MS + 1, 1)).toHaveLength(0);
    expect(f.active(16 + LASER_LIFE_MS + 1)).toBe(false);
  });
  it("laser : rayon fixe à l'écran (zoom 2 : moitié moins large en monde)", () => {
    const f = createFadingInk();
    f.trail(1, 0, 0, 0);
    const w1 = spanX(f.live(0, 1)[1]!.outline);
    const w2 = spanX(f.live(0, 2)[1]!.outline);
    expect(w1).toBeCloseTo(8, 0);
    expect(w2).toBeCloseTo(w1 / 2, 1);
  });
  it("laser : un nouvel appui du même doigt ouvre une nouvelle traînée", () => {
    const f = createFadingInk();
    f.trail(1, 0, 0, 0);
    f.endTrail(1);
    f.trail(1, 50, 50, 100);
    expect(f.live(100, 1)).toHaveLength(4);
  });
  it("encre 3 s : opaque à 1 s, à moitié à 3,5 s, partie après 4 s", () => {
    const f = createFadingInk();
    f.keep(square, "#1e40af", "3", 0);
    expect(alpha(f.live(1000, 1)[0]!.color)).toBe(1);
    expect(alpha(f.live(3000 + FADE_MS / 2, 1)[0]!.color)).toBeCloseTo(0.5, 2);
    expect(f.live(3000 + FADE_MS + 1, 1)).toHaveLength(0);
    expect(f.active(3000 + FADE_MS + 1)).toBe(false);
  });
  it("encre au trait suivant : reste sans tenir la boucle, puis fondu de 1 s au geste suivant", () => {
    const f = createFadingInk();
    f.keep(square, "#000000", "next", 0);
    expect(f.live(60000, 1)).toHaveLength(1);
    expect(f.active(60000)).toBe(false);
    f.nextStroke(60000);
    expect(f.active(60000)).toBe(true);
    expect(alpha(f.live(60500, 1)[0]!.color)).toBeCloseTo(0.5, 2);
    expect(f.live(61001, 1)).toHaveLength(0);
  });
  it("nextStroke ne touche pas une encre à durée ; une encre posée après reste", () => {
    const f = createFadingInk();
    f.keep(square, "#000000", "10", 0);
    f.nextStroke(100);
    expect(alpha(f.live(5000, 1)[0]!.color)).toBe(1);
    f.keep(square, "#000000", "next", 200);
    expect(f.live(5000, 1)).toHaveLength(2);
  });
  it("clear : plus rien d'éphémère (page ou onglet changé)", () => {
    const f = createFadingInk();
    f.trail(1, 0, 0, 0);
    f.keep(square, "#000000", "next", 0);
    f.clear();
    expect(f.live(1, 1)).toHaveLength(0);
    expect(f.active(1)).toBe(false);
  });
  it("rgbOf : #rgb et #rrggbb, sinon null", () => {
    expect(rgbOf("#dc2626")).toEqual([220, 38, 38]);
    expect(rgbOf("#fff")).toEqual([255, 255, 255]);
    expect(rgbOf("red")).toBeNull();
  });
});

// Garde du patron écarté (minuteur, ou horloge lue dans le module) : rien n'est programmé, et
// l'horloge réelle, figée loin des `now` reçus, ne change rien à ce qui est peint.
describe("fading-ink : aucun minuteur, tout part du now reçu (OH12)", () => {
  afterEach(() => { vi.useRealTimers(); });
  it("aucun minuteur : rien n'est programmé, l'horloge réelle n'entre pas", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "setInterval", "Date"], now: 9_000_000 });
    const f = createFadingInk();
    f.trail(1, 0, 0, 0);
    f.trail(1, 20, 0, 16);
    f.endTrail(1);
    f.keep(square, "#1e40af", "3", 0);
    f.keep(square, "#000000", "next", 0);
    f.nextStroke(10);
    expect(vi.getTimerCount()).toBe(0);
    const v = f.live(20, 1);
    expect(v).toHaveLength(4);
    expect(alpha(v[1]!.color)).toBe(1);
    expect(alpha(v[2]!.color)).toBe(1);
    expect(f.live(4001, 1)).toHaveLength(0);
    expect(f.active(4001)).toBe(false);
  });
});

describe("fading-ink — boucle d'images au repos (T9, I1)", () => {
  const square = new Float32Array([0, 0, 10, 0, 10, 10, 0, 10]);
  it("I1 : l'attente avant le fondu ne demande aucune image ; wakeAt donne le début du fondu", () => {
    const ink = createFadingInk();
    ink.keep(square, "#000000", "3", 0);
    expect(ink.active(100)).toBe(false);
    expect(ink.active(2999)).toBe(false);
    expect(ink.wakeAt()).toBe(3000);
    expect(ink.active(3000)).toBe(true);
    expect(ink.active(3500)).toBe(true);
    expect(ink.active(4000)).toBe(false);
    expect(ink.wakeAt()).toBeNull();
  });
  it("I1 : « au trait suivant » n'a pas d'heure de réveil ; la plus proche des encres l'emporte", () => {
    const ink = createFadingInk();
    ink.keep(square, "#000000", "next", 0);
    expect(ink.wakeAt()).toBeNull();
    ink.keep(square, "#000000", "30", 0);
    ink.keep(square, "#000000", "10", 5);
    expect(ink.wakeAt()).toBe(10005);
    ink.clear();
    expect(ink.wakeAt()).toBeNull();
  });
});
