// OJ70 : contrat des miroirs TS/Rust. Les mêmes cas (`crates/roomboard-core/tests/fixtures/contrat-miroirs.json`) sont
// rejoués côté cœur par `crates/roomboard-core/tests/contrat_miroirs.rs` ; si un côté change seul, l'un des deux rougit.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { GradientRaw, Matrix, ShapeKind } from "./api";
import { gradientParts, validGradient } from "./gradient";
import { arrowWings, composeMatrix, invertMatrix, isSegment, isShapeKind, normalizeShape, SHAPE_KINDS } from "./shapes";

type Num = number | { f64: "nan" | "inf" | "-inf" };
type Cell = Num | string;
interface Cases {
  tolerance: number;
  gradient_valid: { name: string; raw: Cell[]; valid: boolean }[];
  gradient_parts: { name: string; raw: Cell[] | string; nums: Num[]; colors: string[]; bridge: "accepts" | "refuses" | "passes_then_invalid" }[];
  shape_kinds: { name: string; parsed: boolean; segment: boolean }[];
  normalize: { kind: ShapeKind; x0: Num; y0: Num; x1: Num; y1: Num; out: number[] }[];
  arrow_wings: { w: Num; h: Num; width: Num; out: number[] | null }[];
  compose: { m: Num[]; t: Num[]; out: number[] }[];
  invert: { m: Num[]; out: number[] | null }[];
}

const cases: Cases = JSON.parse(readFileSync(join(__dirname, "../../../../crates/roomboard-core/tests/fixtures/contrat-miroirs.json"), "utf8"));
const TOL = cases.tolerance;

/** Nombre du fichier : un nombre JSON, ou `{"f64": "nan" | "inf" | "-inf"}`. */
const SENTINELS: Record<string, number> = { nan: Number.NaN, inf: Number.POSITIVE_INFINITY, "-inf": Number.NEGATIVE_INFINITY };
const num = (v: Cell): number | string => {
  if (typeof v === "string" || typeof v === "number") return v;
  const s = SENTINELS[v.f64];
  if (s === undefined) throw new Error(`sentinelle inconnue : ${String(v.f64)}`);
  return s;
};
const nums = (a: readonly Num[]): number[] => a.map((v) => num(v) as number);
const n = (v: Num): number => num(v) as number;
/** Même tolérance que le test Rust : écart ≤ TOL × (1 + |attendu|). */
function close(got: readonly number[], want: readonly number[], what: string): void {
  expect(got.length, `${what} : longueurs`).toBe(want.length);
  got.forEach((g, k) => (Number.isFinite(g) || Number.isFinite(want[k]!) ? expect(Math.abs(g - want[k]!), `${what}[${k}] : ${g} ≠ ${want[k]}`).toBeLessThanOrEqual(TOL * (1 + Math.abs(want[k]!))) : expect(String(g), `${what}[${k}]`).toBe(String(want[k]))));
}

describe("OJ70 contrat TS/Rust : dégradés (gradient.ts ↔ gradient.rs)", () => {
  it("validGradient donne le verdict de valid_gradient sur chaque cas", () => {
    for (const c of cases.gradient_valid) expect(validGradient(c.raw.map(num)), c.name).toBe(c.valid);
  });
  it("gradientParts donne les entrées que gradient_from_parts relit", () => {
    for (const c of cases.gradient_parts) {
      const raw = Array.isArray(c.raw) ? (c.raw.map(num) as unknown as GradientRaw) : c.raw;
      const got = gradientParts(raw);
      const want = nums(c.nums);
      // `String` : -0 et 0 comptent pour égaux (le cœur lit un `f64`, sans le signe du zéro), NaN pour NaN.
      expect(Array.from(got.nums).map(String), c.name).toEqual(want.map(String));
      expect(got.colors, c.name).toEqual(c.colors);
    }
  });
});

describe("OJ70 contrat TS/Rust : formes et matrices (shapes.ts ↔ shape.rs, element.rs)", () => {
  it("les sections du fichier ne sont pas vides", () => {
    for (const [k, v] of Object.entries(cases)) if (Array.isArray(v)) expect(v.length, `section vide : ${k}`).toBeGreaterThan(0);
  });
  it("la liste des genres du fichier est celle de SHAPE_KINDS", () => {
    expect(cases.shape_kinds.filter((k) => k.parsed).map((k) => k.name).sort()).toEqual([...SHAPE_KINDS].sort());
  });
  it("isShapeKind et isSegment suivent ShapeKind::parse et is_segment", () => {
    for (const k of cases.shape_kinds) {
      expect(isShapeKind(k.name), k.name).toBe(k.parsed);
      if (k.parsed) expect(isSegment(k.name as ShapeKind), k.name).toBe(k.segment);
    }
  });
  it("normalizeShape suit normalize", () => {
    for (const c of cases.normalize) {
      const g = normalizeShape(c.kind, n(c.x0), n(c.y0), n(c.x1), n(c.y1));
      close([g.tx, g.ty, g.w, g.h], c.out, `normalize ${JSON.stringify(c)}`);
    }
  });
  it("arrowWings suit arrow_wings, null compris", () => {
    for (const c of cases.arrow_wings) {
      const got = arrowWings(n(c.w), n(c.h), n(c.width));
      if (c.out === null) expect(got, JSON.stringify(c)).toBeNull();
      else close(got ?? [], c.out, `arrowWings ${JSON.stringify(c)}`);
    }
  });
  it("composeMatrix suit compose", () => {
    for (const c of cases.compose) close(composeMatrix(nums(c.m) as unknown as Matrix, nums(c.t) as unknown as Matrix), c.out, `compose ${JSON.stringify(c)}`);
  });
  it("invertMatrix suit invert, null compris", () => {
    for (const c of cases.invert) {
      const got = invertMatrix(nums(c.m) as unknown as Matrix);
      if (c.out === null) expect(got, JSON.stringify(c)).toBeNull();
      else close(got ?? [], c.out, `invert ${JSON.stringify(c)}`);
    }
  });
});
