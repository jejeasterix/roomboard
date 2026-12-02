/**
 * Effets d'image (OJ9) : domaine, neutres et encodage. Module pur. Le cœur Rust garde UN entier (0 à 2^53 − 1, 0 = neutre
 * = clé absente) sans le décoder : ce module est seul à en connaître la forme (base mixte, chiffres du poids faible au
 * poids fort : filtre 8, intensité 20, saturation 201, flou 101, coins 101, force d'ombre 101, décalage d'ombre 101,
 * épaisseur de contour 21, couleur de contour 75).
 */
import type { ImageEffects, ImageFilter } from "./api";
import { OPEN_COLOR } from "../ui/open-color";

const FILTERS: readonly ImageFilter[] = ["bw", "sepia", "warm", "cool", "vivid", "soft", "faded"];
/** Palette aplatie ligne par ligne : seules couleurs de contour encodables. */
const PALETTE: readonly string[] = OPEN_COLOR.flat();
const BASES = [8, 20, 201, 101, 101, 101, 101, 21, PALETTE.length] as const;
/** Plus grand entier exact d'un nombre de JS. */
const MAX_SAFE = Number.MAX_SAFE_INTEGER;
export const intIn = (v: unknown, lo: number, hi: number): v is number => typeof v === "number" && Number.isInteger(v) && v >= lo && v <= hi;

/** Domaine de la conception, neutres retirés (I4) ; ordre fixe des clés ; hors domaine, un champ est lu absent (U3) ;
 *  `amount` arrondi au multiple de 5 le plus proche (5 à 100) ; contour hors palette retiré ; aucun champ restant :
 *  `undefined`. */
export function cleanEffects(v: unknown): ImageEffects | undefined {
  if (typeof v !== "object" || v === null || Array.isArray(v)) return undefined;
  const r = v as Readonly<Record<string, unknown>>;
  const pair = (x: unknown): readonly unknown[] | null => (Array.isArray(x) && x.length === 2 ? x : null);
  const filter = FILTERS.find((f) => f === r["filter"]);
  const a = intIn(r["amount"], 1, 100) ? Math.max(5, Math.round(r["amount"] / 5) * 5) : 100;
  const amount = filter !== undefined && a < 100 ? a : undefined;
  const sat = intIn(r["saturation"], -100, 100) && r["saturation"] !== 0 ? r["saturation"] : undefined;
  const blur = intIn(r["blur"], 1, 100) ? r["blur"] : undefined;
  const corners = intIn(r["corners"], 1, 100) ? r["corners"] : undefined;
  const s = pair(r["shadow"]);
  const shadow = s !== null && intIn(s[0], 1, 100) && intIn(s[1], 0, 100) ? ([s[0], s[1]] as const) : undefined;
  const o = pair(r["outline"]);
  const outline = o !== null && intIn(o[0], 1, 20) && typeof o[1] === "string" && PALETTE.includes(o[1]) ? ([o[0], o[1]] as const) : undefined;
  const out: ImageEffects = {
    ...(filter !== undefined ? { filter } : {}),
    ...(amount !== undefined ? { amount } : {}),
    ...(sat !== undefined ? { saturation: sat } : {}),
    ...(blur !== undefined ? { blur } : {}),
    ...(corners !== undefined ? { corners } : {}),
    ...(shadow !== undefined ? { shadow } : {}),
    ...(outline !== undefined ? { outline } : {}),
  };
  return Object.keys(out).length > 0 ? out : undefined;
}

/** Entier stocké par le cœur ; 0 pour un état neutre. Deux états égaux donnent le même entier. */
export function encodeEffects(e: ImageEffects | undefined): number {
  const c = cleanEffects(e);
  if (c === undefined) return 0;
  const digits = [
    c.filter === undefined ? 0 : FILTERS.indexOf(c.filter) + 1,
    (100 - (c.amount ?? 100)) / 5,
    (c.saturation ?? 0) >= 0 ? (c.saturation ?? 0) : 100 - (c.saturation ?? 0),
    c.blur ?? 0,
    c.corners ?? 0,
    c.shadow?.[0] ?? 0,
    c.shadow?.[1] ?? 0,
    c.outline?.[0] ?? 0,
    c.outline === undefined ? 0 : PALETTE.indexOf(c.outline[1]),
  ];
  let n = 0;
  for (let i = BASES.length - 1; i >= 0; i--) n = n * BASES[i]! + digits[i]!;
  return n;
}

/** Relecture tolérante : nombre illisible, hors domaine ou à chiffre hors domaine = absent, jamais d'exception. */
export function decodeEffects(n: unknown): ImageEffects | undefined {
  if (!intIn(n, 1, MAX_SAFE)) return undefined;
  const d: number[] = [];
  let rest: number = n;
  for (const b of BASES) {
    const digit = rest % b;
    d.push(digit);
    rest = (rest - digit) / b;
  }
  const [f, am, sat, blur, corners, ss, so, ow, oc] = d as [number, number, number, number, number, number, number, number, number];
  if (rest !== 0 || (f === 0 && am !== 0) || (ss === 0 && so !== 0) || (ow === 0 && oc !== 0)) return undefined;
  return cleanEffects({
    ...(f > 0 ? { filter: FILTERS[f - 1] } : {}),
    amount: 100 - am * 5,
    saturation: sat <= 100 ? sat : 100 - sat,
    blur,
    corners,
    ...(ss > 0 ? { shadow: [ss, so] } : {}),
    ...(ow > 0 ? { outline: [ow, PALETTE[oc]] } : {}),
  });
}

// ---- Rendu des pixels (filtre, intensité, saturation, flou) : fonctions pures sur des octets RGBA ----

/** Matrice de couleur 3 × 4 (lignes r, g, b ; colonnes r, g, b, décalage en niveaux 0..255) ; l'alpha n'est jamais touché
 *  (la ligne alpha de la matrice 4 × 5 de la conception est l'identité). */
type Mat = readonly number[];
const IDENTITY: Mat = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
const LR = 0.2126;
const LG = 0.7152;
const LB = 0.0722;

/** `a` puis `b`. */
function then(a: Mat, b: Mat): Mat {
  const out: number[] = [];
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) out.push(b[i * 4]! * a[j]! + b[i * 4 + 1]! * a[4 + j]! + b[i * 4 + 2]! * a[8 + j]!);
    out.push(b[i * 4]! * a[3]! + b[i * 4 + 1]! * a[7]! + b[i * 4 + 2]! * a[11]! + b[i * 4 + 3]!);
  }
  return out;
}
/** Saturation standard : 0 = gris, 1 = neutre, 2 = deux fois plus vif. */
const satMat = (s: number): Mat => [
  LR + (1 - LR) * s, LG * (1 - s), LB * (1 - s), 0,
  LR * (1 - s), LG + (1 - LG) * s, LB * (1 - s), 0,
  LR * (1 - s), LG * (1 - s), LB + (1 - LB) * s, 0,
];
/** v' = v · k + offset, sur chaque canal. */
const scaleMat = (k: number, offset: number): Mat => [k, 0, 0, offset, 0, k, 0, offset, 0, 0, k, offset];
const contrastMat = (c: number): Mat => scaleMat(c, 128 * (1 - c));
const GRAY: Mat = [LR, LG, LB, 0, LR, LG, LB, 0, LR, LG, LB, 0];
const SEPIA: Mat = [0.393, 0.769, 0.189, 0, 0.349, 0.686, 0.168, 0, 0.272, 0.534, 0.131, 0];

/** Matrice complète d'un filtre (intensité 100). */
function filterMat(f: ImageFilter): Mat {
  switch (f) {
    case "bw": return GRAY;
    case "sepia": return SEPIA;
    case "warm": return [1.08, 0, 0, 6, 0, 1, 0, 0, 0, 0, 0.92, -6];
    case "cool": return [0.92, 0, 0, -6, 0, 1, 0, 0, 0, 0, 1.08, 6];
    case "vivid": return then(satMat(1.5), contrastMat(1.1));
    case "soft": return then(then(satMat(0.9), contrastMat(0.85)), scaleMat(1, 8));
    case "faded": return then(satMat(0.7), scaleMat(235 / 255, 20));
  }
}

/** Matrice de couleur de `e` (filtre interpolé vers l'identité par `amount`, puis saturation), ou null si elle est neutre. */
export function colorMatrixOf(e: ImageEffects): Mat | null {
  let m: Mat = IDENTITY;
  if (e.filter !== undefined) {
    const k = Math.min(100, Math.max(0, e.amount ?? 100)) / 100;
    const f = filterMat(e.filter);
    m = f.map((v, i) => IDENTITY[i]! + (v - IDENTITY[i]!) * k);
  }
  const sat = e.saturation ?? 0;
  if (sat !== 0) m = then(m, satMat(1 + sat / 100));
  return m.every((v, i) => Math.abs(v - IDENTITY[i]!) < 1e-9) ? null : m;
}

const clamp8 = (v: number): number => (v <= 0 ? 0 : v >= 255 ? 255 : Math.round(v));

/** Applique les effets de couleur sur place, en une passe ; l'alpha est gardé. */
export function applyColorEffects(px: Uint8Array, e: ImageEffects): void {
  const m = colorMatrixOf(e);
  if (m === null) return;
  const [a, b, c, d, f, g, h, i, j, k, l, n] = m as [number, number, number, number, number, number, number, number, number, number, number, number];
  for (let p = 0; p + 3 < px.length; p += 4) {
    const r = px[p]!;
    const gg = px[p + 1]!;
    const bb = px[p + 2]!;
    px[p] = clamp8(a * r + b * gg + c * bb + d);
    px[p + 1] = clamp8(f * r + g * gg + h * bb + i);
    px[p + 2] = clamp8(j * r + k * gg + l * bb + n);
  }
}

/** Rayon du flou en pixels du bitmap : proportionnel au petit côté, donc même rendu relatif à toute résolution. */
export const effectsRadius = (e: ImageEffects, w: number, h: number): number => ((e.blur ?? 0) * Math.min(w, h)) / 2000;

/** Largeurs (impaires) de trois boîtes dont la variance cumulée approche celle d'une gaussienne d'écart-type `sigma`. */
function boxSizes(sigma: number): [number, number, number] {
  const ideal = Math.sqrt((12 * sigma * sigma) / 3 + 1);
  let wl = Math.floor(ideal);
  if (wl % 2 === 0) wl--;
  const wu = wl + 2;
  const m = Math.round((12 * sigma * sigma - 3 * wl * wl - 12 * wl - 9) / (-4 * wl - 4));
  return [0, 1, 2].map((i) => (i < m ? wl : wu)) as [number, number, number];
}

/** Une passe de flou boîte (demi-largeur `r`, bords répétés) le long d'un axe, sur 4 canaux entrelacés. */
function boxPass(src: Float32Array, dst: Float32Array, n: number, lines: number, step: number, lineStep: number, r: number): void {
  const inv = 1 / (2 * r + 1);
  for (let l = 0; l < lines; l++) {
    const base = l * lineStep;
    const last = base + (n - 1) * step;
    // Fenêtre initiale : bords répétés (indices clampés) ; accumulateurs des 4 canaux.
    let a0 = 0;
    let a1 = 0;
    let a2 = 0;
    let a3 = 0;
    for (let i = -r; i <= r; i++) {
      const o = base + Math.min(n - 1, Math.max(0, i)) * step;
      a0 += src[o]!;
      a1 += src[o + 1]!;
      a2 += src[o + 2]!;
      a3 += src[o + 3]!;
    }
    for (let i = 0; i < n; i++) {
      const d = base + i * step;
      dst[d] = a0 * inv;
      dst[d + 1] = a1 * inv;
      dst[d + 2] = a2 * inv;
      dst[d + 3] = a3 * inv;
      const hi = i + r + 1 < n ? base + (i + r + 1) * step : last;
      const lo = i - r >= 0 ? base + (i - r) * step : base;
      a0 += src[hi]! - src[lo]!;
      a1 += src[hi + 1]! - src[lo + 1]!;
      a2 += src[hi + 2]! - src[lo + 2]!;
      a3 += src[hi + 3]! - src[lo + 3]!;
    }
  }
}

/** Flou gaussien approché (trois passes boîte séparables) sur place ; alpha prémultiplié pendant le calcul : un pixel
 *  transparent ne donne aucune couleur. `radius` en pixels, écart-type = radius / 2 ; radius ≤ 0 : rien. */
export function blurPixels(px: Uint8Array, w: number, h: number, radius: number): void {
  if (!(radius > 0) || w < 1 || h < 1) return;
  const sizes = boxSizes(radius / 2);
  if (sizes.every((s) => s <= 1)) return;
  const a = new Float32Array(w * h * 4);
  const b = new Float32Array(w * h * 4);
  for (let p = 0; p < px.length; p += 4) {
    const k = px[p + 3]! / 255;
    a[p] = px[p]! * k;
    a[p + 1] = px[p + 1]! * k;
    a[p + 2] = px[p + 2]! * k;
    a[p + 3] = px[p + 3]!;
  }
  for (const s of sizes) {
    const r = (s - 1) / 2;
    if (r === 0) continue;
    boxPass(a, b, w, h, 4, w * 4, r);
    boxPass(b, a, h, w, w * 4, 4, r);
  }
  for (let p = 0; p < px.length; p += 4) {
    const al = a[p + 3]!;
    if (al <= 0) {
      px[p] = px[p + 1] = px[p + 2] = px[p + 3] = 0;
      continue;
    }
    const k = 255 / al;
    px[p] = clamp8(a[p]! * k);
    px[p + 1] = clamp8(a[p + 1]! * k);
    px[p + 2] = clamp8(a[p + 2]! * k);
    px[p + 3] = clamp8(al);
  }
}

/** Effets de pixels dans l'ordre du rendu : couleur (filtre, saturation) puis flou. Coins, ombre, contour : hors de ce calcul. */
export function applyPixelEffects(px: Uint8Array, w: number, h: number, e: ImageEffects): void {
  applyColorEffects(px, e);
  blurPixels(px, w, h, effectsRadius(e, w, h));
}
