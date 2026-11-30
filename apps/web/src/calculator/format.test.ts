import { describe, expect, it } from "vitest";
import { frenchNumber } from "../engine/table-geom";
import { displayExpr, formatNumber, reusable } from "./format";

const N = " ";

describe("formatNumber (#24)", () => {
  it("84, 1 024 (U+202F), 0,3 (0,1 + 0,2), −3, 0 et −0", () => {
    expect(formatNumber(84)).toBe("84");
    expect(formatNumber(1024)).toBe(`1${N}024`);
    expect(formatNumber(0.1 + 0.2)).toBe("0,3");
    expect(formatNumber(-3)).toBe("−3");
    expect(formatNumber(0)).toBe("0");
    expect(formatNumber(-0)).toBe("0");
  });
  it("arrondi à 10 chiffres : 2/3 → 0,6666666667", () => {
    expect(formatNumber(2 / 3)).toBe("0,6666666667");
  });
  it("bornes : 1e-6 → 0,000001 ; 9 999 999 999 ; 1e10 → 1 × 10¹⁰ ; 1,5e12 → 1,5 × 10¹² ; 2,5e-7 → 2,5 × 10⁻⁷", () => {
    expect(formatNumber(1e-6)).toBe("0,000001");
    expect(formatNumber(9999999999)).toBe(`9${N}999${N}999${N}999`);
    expect(formatNumber(1e10)).toBe("1 × 10¹⁰");
    expect(formatNumber(1.5e12)).toBe("1,5 × 10¹²");
    expect(formatNumber(2.5e-7)).toBe("2,5 × 10⁻⁷");
  });
  it("frenchNumber relit « 1 024 » et « 0,3 »", () => {
    expect(frenchNumber(formatNumber(1024))).toBe(1024);
    expect(frenchNumber(formatNumber(0.3))).toBe(0.3);
  });
});

describe("formatNumber : chiffres significatifs sous 10⁻³", () => {
  it("garde 10 chiffres significatifs dans [10⁻⁶, 10¹⁰[, sans écriture exponentielle", () => {
    expect(formatNumber(1 / 300000)).toBe("0,000003333333333");
    expect(formatNumber(0.000123456789012)).toBe("0,000123456789");
  });
});

describe("displayExpr", () => {
  it("12×7 → 12 × 7 ; (2+3)×4 → (2 + 3) × 4 ; 2^10 ; −2+3 → −2 + 3 ; 2×−3 → 2 × −3", () => {
    expect(displayExpr("12×7")).toBe("12 × 7");
    expect(displayExpr("(2+3)×4")).toBe("(2 + 3) × 4");
    expect(displayExpr("2^10")).toBe("2^10");
    expect(displayExpr("−2+3")).toBe("−2 + 3");
    expect(displayExpr("2×−3")).toBe("2 × −3");
  });
});

describe("reusable", () => {
  it("1 024 → \"1024\" ; 1,5e12 → null", () => {
    expect(reusable(1024)).toBe("1024");
    expect(reusable(0.5)).toBe("0,5");
    expect(reusable(0)).toBe("0");
    expect(reusable(1.5e12)).toBeNull();
  });
});
