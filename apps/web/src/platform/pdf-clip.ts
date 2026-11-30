// OH68 coupe 2 de D34 : détourage hors du cœur (T12 retirée) — l'image est découpée dans ses pixels ici, aucun flux code 17.
/**
 * Détourage d'un objet extrait (D10, D14, D15, D15b) : verdict sur la pile de détourages d'un chemin ou d'une image,
 * puis découpe d'image en pixels source (matrice de l'image inversée, D14). « Contenu » = boîtes, puis tous les sommets
 * du sujet dedans (`insideRings`), à `NEAR` près du bord (anneaux aplatis à 0,25 unité de page). Pur, sans DOM.
 */
import { applyMatrix, invertMatrix } from "../core/shapes";
import type { Matrix } from "../core/api";
import { clipPolygon, insideRings, isConvex } from "./clip-convex";
import { simplifyRing, type PdfClip, type PdfImage } from "./pdf-objects";

export type ClipVerdict =
  | { readonly kind: "none" }
  | { readonly kind: "convex"; readonly ring: readonly number[] }
  | { readonly kind: "rings"; readonly rings: readonly (readonly number[])[]; readonly evenOdd: boolean }
  | { readonly kind: "zone" };

/** Pixels d'une image (mêmes champs que `PdfBoardPixels`, sans le chemin). */
export interface ClipPixels {
  readonly w: number;
  readonly h: number;
  readonly channels: 1 | 3 | 4;
  readonly data: Uint8Array;
}

const NONE: ClipVerdict = { kind: "none" };
const ZONE: ClipVerdict = { kind: "zone" };
/** Tolérance au bord du détourage, en unités de page (au-delà de l'aplatissement des anneaux). */
const NEAR = 0.3;

function nearRings(rings: readonly (readonly number[])[], x: number, y: number): boolean {
  for (const r of rings) {
    const n = r.length / 2;
    for (let i = 0; i < n; i++) {
      const ax = r[2 * i]!,
        ay = r[2 * i + 1]!,
        bx = r[2 * ((i + 1) % n)]!,
        by = r[2 * ((i + 1) % n) + 1]!;
      const dx = bx - ax,
        dy = by - ay;
      const l2 = dx * dx + dy * dy;
      const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2));
      if (Math.hypot(ax + t * dx - x, ay + t * dy - y) <= NEAR) return true;
    }
  }
  return false;
}

const convexClip = (c: PdfClip): boolean => c.rings.length === 1 && isConvex(c.rings[0]!);

/** Tous les sommets `pts` (x, y à plat) dans le détourage `c` : boîtes d'abord, puis chaque sommet (D15b). */
function contains(c: PdfClip, pts: readonly number[]): boolean {
  const [bx, by, bw, bh] = c.box;
  for (let i = 0; i + 1 < pts.length; i += 2) {
    const x = pts[i]!,
      y = pts[i + 1]!;
    if (x < bx - NEAR || y < by - NEAR || x > bx + bw + NEAR || y > by + bh + NEAR) return false;
  }
  for (let i = 0; i + 1 < pts.length; i += 2) {
    const x = pts[i]!,
      y = pts[i + 1]!;
    if (!insideRings(c.rings, c.evenOdd, x, y) && !nearRings(c.rings, x, y)) return false;
  }
  if (convexClip(c)) return true;
  // Non convexe ou à trou : un sommet du détourage au cœur du sujet (trou, encoche) le coupe aussi.
  const ring = [pts];
  return !c.rings.some((r) => {
    for (let i = 0; i + 1 < r.length; i += 2) if (insideRings(ring, true, r[i]!, r[i + 1]!) && !nearRings(ring, r[i]!, r[i + 1]!)) return true;
    return false;
  });
}


/** Verdict d'une pile de détourages (extérieur d'abord) pour un sujet (sommets x, y à plat, repère de la page). */
export function clipVerdict(stack: readonly PdfClip[], subject: readonly number[]): ClipVerdict {
  const left = stack.filter((c) => c.rings.length > 0 && !contains(c, subject));
  if (left.length === 0) return NONE;
  // Un détourage qui en contient un autre ne coupe rien de plus (égaux : le premier reste).
  const rest = left.filter((c, i) => !left.some((o, j) => j !== i && contains(c, o.rings.flat()) && (j < i || !contains(o, c.rings.flat()))));
  if (rest.length === 1) {
    const c = rest[0]!;
    return convexClip(c) ? { kind: "convex", ring: [...c.rings[0]!] } : { kind: "rings", rings: c.rings.map((r) => [...r]), evenOdd: c.evenOdd };
  }
  const odd = rest.filter((c) => !convexClip(c));
  if (odd.length > 1) return ZONE;
  const convex = rest.filter(convexClip).map((c) => c.rings[0]!);
  const cut = (ring: readonly number[]): number[] => convex.reduce<number[]>((acc, k) => (acc.length >= 6 ? clipPolygon(acc, k) : []), [...ring]);
  if (odd.length === 0) return { kind: "convex", ring: cut(convex.shift()!) };
  const nc = odd[0]!;
  return { kind: "rings", rings: nc.rings.map(cut).filter((r) => r.length >= 6), evenOdd: nc.evenOdd };
}

/** Sommets du tracé fin d'une ellipse (flèche des cordes : 0,0075 % du rayon). */
const FINE = 256;
const signedArea = (r: readonly number[]): number => {
  let a = 0;
  for (let i = 0, n = r.length / 2; i < n; i++) a += r[2 * i]! * r[2 * ((i + 1) % n) + 1]! - r[2 * ((i + 1) % n)]! * r[2 * i + 1]!;
  return a;
};
/** Anneau d'au moins 16 sommets tous sur l'ellipse d'axes de sa boîte (à 0,1 % près) : cercle ou ellipse aplatis au pas du
 *  détourage, sommets sur la courbe et cordes dedans, qui rognent le bord du masque. Retracé en `FINE` sommets, même sens. */
function smoothRing(r: readonly number[]): readonly number[] {
  const n = r.length / 2;
  if (n < 16) return r;
  let x0 = Infinity,
    y0 = Infinity,
    x1 = -Infinity,
    y1 = -Infinity;
  for (let i = 0; i < n; i++) {
    x0 = Math.min(x0, r[2 * i]!);
    x1 = Math.max(x1, r[2 * i]!);
    y0 = Math.min(y0, r[2 * i + 1]!);
    y1 = Math.max(y1, r[2 * i + 1]!);
  }
  const cx = (x0 + x1) / 2,
    cy = (y0 + y1) / 2,
    rx = (x1 - x0) / 2,
    ry = (y1 - y0) / 2;
  if (!(rx > 0 && ry > 0)) return r;
  for (let i = 0; i < n; i++) if (Math.abs(Math.hypot((r[2 * i]! - cx) / rx, (r[2 * i + 1]! - cy) / ry) - 1) > 1e-3) return r;
  const turn = signedArea(r) < 0 ? -1 : 1;
  return Array.from({ length: FINE }, (_, i) => [cx + rx * Math.cos((turn * 2 * Math.PI * i) / FINE), cy + ry * Math.sin((turn * 2 * Math.PI * i) / FINE)]).flat();
}

/** Détourage d'une image : ses cercles et ellipses aplatis retracés fin (`smoothRing`) ; inchangé sinon. */
export function smoothClip(c: PdfClip): PdfClip {
  const rings = c.rings.map(smoothRing);
  return rings.every((r, i) => r === c.rings[i]) ? c : { ...c, rings };
}

const toPixels = (inv: Matrix, ring: readonly number[]): number[] => {
  const out: number[] = [];
  for (let i = 0; i + 1 < ring.length; i += 2) out.push(...applyMatrix(inv, ring[i]!, ring[i + 1]!));
  return out;
};

/** Anneau d'axes en pixels à 0,5 px près → [x, y, w, h] arrondi ; sinon null. */
function axisRect(ring: readonly number[]): [number, number, number, number] | null {
  const s = simplifyRing(ring);
  if (s.length !== 8) return null;
  const xs = s.filter((_, i) => i % 2 === 0),
    ys = s.filter((_, i) => i % 2 === 1);
  const x0 = Math.min(...xs),
    x1 = Math.max(...xs),
    y0 = Math.min(...ys),
    y1 = Math.max(...ys);
  const ok = xs.every((x) => Math.abs(x - x0) <= 0.5 || Math.abs(x - x1) <= 0.5) && ys.every((y) => Math.abs(y - y0) <= 0.5 || Math.abs(y - y1) <= 0.5);
  if (!ok) return null;
  const X0 = Math.round(x0),
    Y0 = Math.round(y0);
  return [X0, Y0, Math.round(x1) - X0, Math.round(y1) - Y0];
}

/** Découpe d'une image : anneaux passés en pixels source (D14) ; rectangle d'axes en pixels → `crop` ; null : image entière. */
export function imageCut(v: ClipVerdict, im: PdfImage): { readonly clip?: number[][]; readonly crop?: [number, number, number, number] } | null {
  if (v.kind === "none" || v.kind === "zone") return null;
  const inv = invertMatrix(im.matrix);
  if (inv === null) return null;
  const rings = (v.kind === "convex" ? [v.ring] : v.rings).filter((r) => r.length >= 6).map((r) => toPixels(inv, r));
  if (rings.length === 0) return { clip: [] };
  const rect = rings.length === 1 ? axisRect(rings[0]!) : null;
  if (rect === null) return { clip: rings };
  const x0 = Math.max(0, rect[0]),
    y0 = Math.max(0, rect[1]),
    x1 = Math.min(im.pxw, rect[0] + rect[2]),
    y1 = Math.min(im.pxh, rect[1] + rect[3]);
  if (x1 <= x0 || y1 <= y0) return { clip: [] };
  if (x0 === 0 && y0 === 0 && x1 === im.pxw && y1 === im.pxh) return null;
  return { crop: [x0, y0, x1 - x0, y1 - y0] };
}

/** Pixels hors des anneaux (pixels source) à alpha 0, bord à alpha × part couverte (4 sous-lignes, part exacte en x) ;
 *  règle pair-impair ou non-zéro. `k` : pixels agrandis `k` fois au plus proche voisin dans la même passe (anneaux à cette
 *  échelle), comme `upsamplePixels` puis `cutPixels`. Sortie RVBA. */
export function cutPixels(px: ClipPixels, rings: readonly (readonly number[])[], evenOdd: boolean, k = 1): ClipPixels & { readonly channels: 4 } {
  const { channels, data } = px;
  const w = px.w * k,
    h = px.h * k;
  const out = new Uint8Array(w * h * 4);
  for (let Y = 0, o = 0; Y < h; Y++) {
    const row = Math.floor(Y / k) * px.w;
    for (let X = 0; X < w; X++, o += 4) {
      const i = row + Math.floor(X / k);
      if (channels === 1) out[o] = out[o + 1] = out[o + 2] = data[i]!;
      else for (let c = 0; c < 3; c++) out[o + c] = data[channels * i + c]!;
      out[o + 3] = channels === 4 ? data[4 * i + 3]! : 255;
    }
  }
  const edges: number[] = [];
  for (const r of rings) {
    const n = r.length / 2;
    for (let i = 0; i < n; i++) edges.push(r[2 * i]!, r[2 * i + 1]!, r[2 * ((i + 1) % n)]!, r[2 * ((i + 1) % n) + 1]!);
  }
  // Couverture de chaque pixel : SUB sous-lignes par rangée, et sur chacune la part exacte de chaque pixel dans les
  // intervalles intérieurs (pixels pleins par un tableau de différences, bords en fraction). Alpha = alpha source × part.
  const SUB = 4;
  const part = new Float64Array(w + 1);
  const run = new Float64Array(w + 1);
  const span = (a: number, b: number): void => {
    const x0 = Math.max(0, a),
      x1 = Math.min(w, b);
    if (x1 <= x0) return;
    const i0 = Math.floor(x0),
      i1 = Math.floor(x1);
    if (i0 === i1) {
      part[i0]! += x1 - x0;
      return;
    }
    part[i0]! += i0 + 1 - x0;
    run[i0 + 1]! += 1;
    run[i1]! -= 1;
    part[i1]! += x1 - i1;
  };
  const cross: Array<[number, number]> = [];
  for (let y = 0; y < h; y++) {
    part.fill(0);
    run.fill(0);
    for (let j = 0; j < SUB; j++) {
      const cy = y + (j + 0.5) / SUB;
      cross.length = 0;
      for (let e = 0; e < edges.length; e += 4) {
        const ay = edges[e + 1]!,
          by = edges[e + 3]!;
        if (ay <= cy === by <= cy) continue;
        const ax = edges[e]!,
          bx = edges[e + 2]!;
        cross.push([ax + ((cy - ay) * (bx - ax)) / (by - ay), by > ay ? 1 : -1]);
      }
      cross.sort((a, b) => a[0] - b[0]);
      let wind = 0;
      let start = 0;
      for (const [x, dir] of cross) {
        const was = evenOdd ? (wind & 1) === 1 : wind !== 0;
        wind += evenOdd ? 1 : dir;
        const is = evenOdd ? (wind & 1) === 1 : wind !== 0;
        if (!was && is) start = x;
        else if (was && !is) span(start, x);
      }
    }
    let full = 0;
    for (let x = 0; x < w; x++) {
      full += run[x]!;
      const c = (full + part[x]!) / SUB;
      if (c >= 1) continue;
      const o = 4 * (y * w + x) + 3;
      out[o] = Math.round(out[o]! * Math.max(0, c));
    }
  }
  return { w, h, channels: 4, data: out };
}

/** Pixels agrandis `k` fois au plus proche voisin (comme pdf.js pour une image agrandie sans `Interpolate`) : le masque
 *  se pose à la taille vue, les blocs de pixels restent ceux de la page. */
export function upsamplePixels(px: ClipPixels, k: number): ClipPixels {
  const { w, h, channels: c, data } = px;
  const W = w * k,
    H = h * k;
  const out = new Uint8Array(W * H * c);
  for (let Y = 0; Y < H; Y++) {
    const y = Math.floor(Y / k);
    for (let X = 0; X < W; X++) {
      const o = c * (y * w + Math.floor(X / k));
      for (let ch = 0; ch < c; ch++) out[c * (Y * W + X) + ch] = data[o + ch]!;
    }
  }
  return { w: W, h: H, channels: c, data: out };
}

/** Rectangle [x, y, w, h] des pixels, mêmes canaux. */
export function cropPixels(px: ClipPixels, crop: readonly [number, number, number, number]): ClipPixels {
  const [x, y, w, h] = crop;
  const c = px.channels;
  const data = new Uint8Array(w * h * c);
  for (let r = 0; r < h; r++) data.set(px.data.subarray(c * ((y + r) * px.w + x), c * ((y + r) * px.w + x + w)), c * r * w);
  return { w, h, channels: c, data };
}
