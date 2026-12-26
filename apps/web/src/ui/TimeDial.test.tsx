// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { fontWidth } from "./font-width";
import { sandLevels } from "./Hourglass";
import { DIAL, polar } from "./TimeDial";

describe("cadran (OT87)", () => {
  it("aucun chiffre ne touche une graduation : son rectangle reste dans le cercle intérieur des graduations d'heure", () => {
    // Chiffres gras à chasse fixe : 0,6 de la police en largeur, 0,72 en hauteur (Inter et Noto Sans).
    for (let n = 1; n <= 12; n++) {
      const c = polar(n * 30, DIAL.numbers);
      const w = (n > 9 ? 1.2 : 0.6) * DIAL.font;
      const far = Math.hypot(Math.abs(c.x) + w / 2, Math.abs(c.y) + 0.36 * DIAL.font);
      expect(far, String(n)).toBeLessThan(DIAL.tickHour - 1);
    }
  });
});

describe("sablier (OT87)", () => {
  it("plein au départ, vide à la fin ; le haut descend et le bas monte sans jamais revenir", () => {
    const steps = Array.from({ length: 21 }, (_, i) => sandLevels(1 - i / 20));
    expect(steps[0]!.top).toBeGreaterThan(50);
    expect(steps[20]!.top).toBeLessThan(0.5);
    expect(steps[0]!.bottom).toBeGreaterThan(75);
    for (let i = 1; i <= 20; i++) {
      expect(steps[i]!.top).toBeLessThanOrEqual(steps[i - 1]!.top);
      expect(steps[i]!.bottom).toBeLessThanOrEqual(steps[i - 1]!.bottom);
    }
  });
});

describe("largeur de la police du système (OT87)", () => {
  afterEach(() => vi.restoreAllMocks());
  const withDigit = (px: number | null): number => {
    const pen = px === null ? null : { font: "", measureText: () => ({ width: px }) };
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(pen as never);
    return fontWidth(document.body);
  };
  it("une police large rétrécit les chiffres, une police étroite ne les grandit pas ; sans mesure, 1", () => {
    expect(withDigit(69.6)).toBeCloseTo(1.2, 5);
    expect(withDigit(50)).toBe(1);
    expect(withDigit(null)).toBe(1);
  });
});
