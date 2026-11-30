/**
 * OH68 (DA2) : mathématique du dégradé, module pur sans DOM, lu par le Worker, la page et la CLI.
 * `validGradient` est le miroir exact de `valid_gradient` (cœur Rust, T4).
 */
import type { Gradient, GradientRaw, GradientStop, Matrix, ShapeData } from "./api";
import { composeMatrix, invertMatrix, isClosedShape, linePath } from "./shapes";
import { hexOf, rgbOf } from "../platform/board-list";

export const GRADIENT_HEAD = 13, GRADIENT_STOPS_MIN = 2, GRADIENT_STOPS_MAX = 32, GRADIENT_COORD_MAX = 10_000;
const HEX = /^#[0-9a-f]{6}$/;
const fin = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

export function validGradient(raw: unknown): raw is GradientRaw {
  if (!Array.isArray(raw)) return false;
  const n = raw.length;
  if (n < GRADIENT_HEAD + 2 * GRADIENT_STOPS_MIN || n > GRADIENT_HEAD + 2 * GRADIENT_STOPS_MAX || (n - GRADIENT_HEAD) % 2 !== 0) return false;
  if (raw[0] !== "linear" && raw[0] !== "radial") return false;
  const nums = raw.slice(1, GRADIENT_HEAD);
  if (!nums.every(fin)) return false;
  const [a, b, c, d] = nums as number[];
  if (!(Math.abs(a! * d! - b! * c!) >= 1e-12)) return false; // NaN refusé, comme `invert` du cœur
  const geo = nums.slice(6) as number[];
  if (geo.some((v) => Math.abs(v) > GRADIENT_COORD_MAX)) return false;
  if (raw[0] === "radial" && (geo[2]! < 0 || geo[5]! < 0 || (geo[2] === 0 && geo[5] === 0))) return false;
  let last = 0;
  for (let k = GRADIENT_HEAD; k < n; k += 2) {
    const o = raw[k];
    const col = raw[k + 1];
    if (!fin(o) || o < 0 || o > 1 || o < last || typeof col !== "string" || !HEX.test(col)) return false;
    last = o;
  }
  return true;
}

export function decodeGradient(raw: GradientRaw | undefined): Gradient | null {
  if (!validGradient(raw)) return null;
  const v = raw as readonly number[];
  const stops: GradientStop[] = [];
  for (let k = GRADIENT_HEAD; k < raw.length; k += 2) stops.push({ offset: raw[k] as number, color: raw[k + 1] as string });
  return { kind: raw[0] as "linear" | "radial", m: [v[1]!, v[2]!, v[3]!, v[4]!, v[5]!, v[6]!], x0: v[7]!, y0: v[8]!, r0: v[9]!, x1: v[10]!, y1: v[11]!, r1: v[12]!, stops };
}

export const encodeGradient = (g: Gradient): GradientRaw => [g.kind, ...g.m, g.x0, g.y0, g.r0, g.x1, g.y1, g.r1, ...g.stops.flatMap((s) => [s.offset, s.color])];

/** Entrée du pont Wasm : un tableau illisible donne `nums = [NaN]`, que le pont refuse. */
export function gradientParts(raw: unknown): { nums: Float64Array; colors: string[] } {
  if (!Array.isArray(raw) || (raw[0] !== "linear" && raw[0] !== "radial")) return { nums: Float64Array.of(Number.NaN), colors: [] };
  const nums = [raw[0] === "radial" ? 1 : 0];
  const colors: string[] = [];
  for (let k = 1; k < GRADIENT_HEAD; k++) nums.push(typeof raw[k] === "number" ? (raw[k] as number) : Number.NaN);
  for (let k = GRADIENT_HEAD; k < raw.length; k += 2) {
    nums.push(typeof raw[k] === "number" ? (raw[k] as number) : Number.NaN);
    colors.push(typeof raw[k + 1] === "string" ? (raw[k + 1] as string) : "");
  }
  return { nums: Float64Array.from(nums), colors };
}

/** Carré unité → boîte locale du contour (D4). */
export function gradientFrame(s: ShapeData): Matrix {
  if (!isClosedShape(s)) return [s.w, 0, 0, s.h, 0, 0];
  const pts = linePath(s.w, s.h, s.points ?? []);
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys);
  return [Math.max(Math.max(...xs) - x0, 1e-6), 0, 0, Math.max(Math.max(...ys) - y0, 1e-6), x0, y0];
}

export function colorAt(g: Pick<Gradient, "stops">, t: number): string {
  const s = g.stops;
  if (s.length === 0) return "#000000";
  if (t <= s[0]!.offset) return s[0]!.color;
  for (let k = 1; k < s.length; k++) {
    const a = s[k - 1]!, b = s[k]!;
    if (t <= b.offset) {
      const u = b.offset > a.offset ? (t - a.offset) / (b.offset - a.offset) : 1;
      const [r0, g0, b0] = rgbOf(a.color), [r1, g1, b1] = rgbOf(b.color);
      return hexOf(Math.round(r0 + (r1 - r0) * u), Math.round(g0 + (g1 - g0) * u), Math.round(b0 + (b1 - b0) * u));
    }
  }
  return s[s.length - 1]!.color;
}

/** Plus grand écart d'une composante RVB entre deux couleurs. */
export const colorGap = (c: string, d: string): number => { const x = rgbOf(c), y = rgbOf(d); return Math.max(Math.abs(x[0] - y[0]), Math.abs(x[1] - y[1]), Math.abs(x[2] - y[2])); };
function simplify(s: readonly GradientStop[], tol: number): GradientStop[] {
  const out = [s[0]!];
  for (let k = 1; k < s.length - 1; k++) {
    const prev = out[out.length - 1]!, next = s[k + 1]!;
    const guess = colorAt({ stops: [prev, next] }, s[k]!.offset);
    if (colorGap(guess, s[k]!.color) > tol) out.push(s[k]!);
  }
  out.push(s[s.length - 1]!);
  return out;
}
/** D8 : retire les arrêts que l'interpolation des voisins redonne, tolérance doublée jusqu'à tenir sous `max`. */
export function reduceStops(stops: readonly GradientStop[], max: number = GRADIENT_STOPS_MAX): GradientStop[] {
  if (stops.length <= 2) return [...stops];
  let out = simplify(stops, 0);
  for (let tol = 1; out.length > max; tol *= 2) out = simplify(stops, tol);
  return out;
}

/** Dégradé du repère cible → carré unité ; coordonnées ramenées sous `GRADIENT_COORD_MAX` sans changer le rendu. */
export function toUnit(g: Gradient, unitToTarget: Matrix): Gradient | null {
  const inv = invertMatrix(unitToTarget);
  if (inv === null) return null;
  const m = composeMatrix(inv, g.m);
  const big = Math.max(Math.abs(g.x0), Math.abs(g.y0), Math.abs(g.r0), Math.abs(g.x1), Math.abs(g.y1), Math.abs(g.r1));
  if (big <= GRADIENT_COORD_MAX) return { ...g, m };
  const k = GRADIENT_COORD_MAX / big;
  return { ...g, m: composeMatrix(m, [1 / k, 0, 0, 1 / k, 0, 0]), x0: g.x0 * k, y0: g.y0 * k, r0: g.r0 * k, x1: g.x1 * k, y1: g.y1 * k, r1: g.r1 * k };
}

const n4 = (v: number): string => String(Math.round(v * 1e4) / 1e4);
export function gradientSvg(g: Gradient, w: number, h: number): string {
  const [a, b, c, d, e, f] = composeMatrix([w, 0, 0, h, 0, 0], g.m);
  const stops = g.stops.map((s) => `<stop offset="${n4(s.offset)}" stop-color="${s.color}"/>`).join("");
  const t = `gradientUnits="userSpaceOnUse" gradientTransform="matrix(${[a, b, c, d, e, f].map(n4).join(" ")})"`;
  const def = g.kind === "linear"
    ? `<linearGradient id="g" ${t} x1="${n4(g.x0)}" y1="${n4(g.y0)}" x2="${n4(g.x1)}" y2="${n4(g.y1)}">${stops}</linearGradient>`
    : `<radialGradient id="g" ${t} fx="${n4(g.x0)}" fy="${n4(g.y0)}" fr="${n4(g.r0)}" cx="${n4(g.x1)}" cy="${n4(g.y1)}" r="${n4(g.r1)}">${stops}</radialGradient>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${n4(w)}" height="${n4(h)}" viewBox="0 0 ${n4(w)} ${n4(h)}"><defs>${def}</defs><rect width="${n4(w)}" height="${n4(h)}" fill="url(#g)"/></svg>`;
}
