// OJ83 (D6, D7) : calculs de pixels du détourage, sans navigateur ni moteur (testés seuls). Repris de l'essai de l'étude
// OI89 (`docs/etudes/oi89/essai/lib.mjs`) : entrée 320 × 320 étirée, normalisation d'ImageNet, sortie normalisée min-max
// puis agrandie en bilinéaire ; le fond est un alpha multiplié, les couleurs ne changent jamais.

/** Côté de l'entrée de `u2netp`. */
export const COTE = 320;
const MOYENNE = [0.485, 0.456, 0.406] as const;
const ECART = [0.229, 0.224, 0.225] as const;

/** Un trait du pinceau, en pixels de la photo : `points` x, y à la suite ; `rayon` en pixels. */
export interface Trait {
  readonly mode: "garder" | "retirer";
  readonly rayon: number;
  readonly points: readonly number[];
  /** Partie visible de la photo (rognage), `[x0, y0, x1, y1]` exclusif à droite et en bas ; absent : toute la photo. */
  readonly cadre?: readonly [number, number, number, number];
}

/** Moyenne par blocs de k × k (réduction sans crénelage avant le bilinéaire). */
function reduire(src: Uint8ClampedArray, sw: number, sh: number, k: number): { data: Uint8ClampedArray; w: number; h: number } {
  const w = Math.floor(sw / k), h = Math.floor(sh / k), out = new Uint8ClampedArray(w * h * 4), inv = 1 / (k * k);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let r = 0, g = 0, b = 0;
      for (let j = 0; j < k; j++) {
        let o = ((y * k + j) * sw + x * k) * 4;
        for (let i = 0; i < k; i++, o += 4) {
          r += src[o]!;
          g += src[o + 1]!;
          b += src[o + 2]!;
        }
      }
      const p = (y * w + x) * 4;
      out[p] = r * inv;
      out[p + 1] = g * inv;
      out[p + 2] = b * inv;
    }
  }
  return { data: out, w, h };
}

/** Pixels RGBA (w × h) → tenseur 1 × 3 × 320 × 320 (plans R, V, B), photo étirée au carré. */
export function preparerEntree(rgba: Uint8ClampedArray, w: number, h: number): Float32Array {
  let d = rgba, sw = w, sh = h;
  const k = Math.floor(Math.max(w / COTE, h / COTE));
  if (k >= 2) ({ data: d, w: sw, h: sh } = reduire(rgba, w, h, k));
  const plan = COTE * COTE, out = new Float32Array(3 * plan);
  const xs = new Int32Array(COTE), xf = new Float32Array(COTE);
  for (let x = 0; x < COTE; x++) {
    const fx = Math.max(0, ((x + 0.5) * sw) / COTE - 0.5);
    xs[x] = Math.min(sw - 1, Math.floor(fx));
    xf[x] = Math.min(1, fx - xs[x]!);
  }
  const echelle = ECART.map((e) => 1 / (255 * e));
  const decal = MOYENNE.map((m, c) => m / ECART[c]!);
  for (let y = 0; y < COTE; y++) {
    const fy = Math.max(0, ((y + 0.5) * sh) / COTE - 0.5);
    const y0 = Math.min(sh - 1, Math.floor(fy)), y1 = Math.min(sh - 1, y0 + 1), wy = Math.min(1, fy - y0);
    for (let x = 0; x < COTE; x++) {
      const x0 = xs[x]!, x1 = Math.min(sw - 1, x0 + 1), wx = xf[x]!;
      const a = (y0 * sw + x0) * 4, b = (y0 * sw + x1) * 4, c = (y1 * sw + x0) * 4, e = (y1 * sw + x1) * 4;
      for (let ch = 0; ch < 3; ch++) {
        const haut = d[a + ch]! * (1 - wx) + d[b + ch]! * wx;
        const bas = d[c + ch]! * (1 - wx) + d[e + ch]! * wx;
        out[ch * plan + y * COTE + x] = (haut * (1 - wy) + bas * wy) * echelle[ch]! - decal[ch]!;
      }
    }
  }
  return out;
}

/**
 * Sortie du modèle (sw × sh, une valeur par point) → alpha de la photo (w × h), en place : normalisée min-max, agrandie en
 * bilinéaire, multipliée par l'alpha d'origine. Sortie plate (rien de saillant) : la photo reste entière. Rend le
 * nombre de pixels dont l'alpha a baissé.
 */
export function appliquerFond(rgba: Uint8ClampedArray, w: number, h: number, sortie: Float32Array, sw: number, sh: number): number {
  let mn = Infinity, mx = -Infinity;
  for (const v of sortie) {
    if (v < mn) mn = v;
    if (v > mx) mx = v;
  }
  if (!(mx - mn > 1e-6)) return 0;
  let n = 0;
  const r = 1 / (mx - mn);
  const xs = new Int32Array(w), xf = new Float32Array(w);
  for (let x = 0; x < w; x++) {
    const fx = Math.max(0, ((x + 0.5) * sw) / w - 0.5);
    xs[x] = Math.min(sw - 1, Math.floor(fx));
    xf[x] = Math.min(1, fx - xs[x]!);
  }
  for (let y = 0; y < h; y++) {
    const fy = Math.max(0, ((y + 0.5) * sh) / h - 0.5);
    const y0 = Math.min(sh - 1, Math.floor(fy)), y1 = Math.min(sh - 1, y0 + 1), wy = Math.min(1, fy - y0);
    for (let x = 0; x < w; x++) {
      const x0 = xs[x]!, x1 = Math.min(sw - 1, x0 + 1), wx = xf[x]!;
      const haut = sortie[y0 * sw + x0]! * (1 - wx) + sortie[y0 * sw + x1]! * wx;
      const bas = sortie[y1 * sw + x0]! * (1 - wx) + sortie[y1 * sw + x1]! * wx;
      const m = Math.min(1, Math.max(0, ((haut * (1 - wy) + bas * wy) - mn) * r));
      const p = (y * w + x) * 4 + 3;
      const a = Math.round(rgba[p]! * m);
      if (a !== rgba[p]) {
        rgba[p] = a;
        n++;
      }
    }
  }
  return n;
}

/**
 * Pinceau (D7), en place sur `cible` (w × h) : disques de rayon `rayon` le long des segments du trait. « Retirer » met
 * l'alpha à 0 ; « Garder » recopie les quatre canaux de `base` (pixels d'avant le détourage, même taille) ; sans base,
 * « Garder » ne fait rien. Rend le nombre de pixels changés.
 */
export function peindreTrait(cible: Uint8ClampedArray, base: Uint8ClampedArray | null, w: number, h: number, t: Trait): number {
  if (t.mode === "garder" && base === null) return 0;
  const r = Math.max(0.5, t.rayon), r2 = r * r, pts = t.points;
  if (pts.length < 2) return 0;
  let n = 0;
  const poser = (p: number): void => {
    if (t.mode === "retirer") {
      if (cible[p + 3] !== 0) {
        cible[p + 3] = 0;
        n++;
      }
      return;
    }
    const b = base!;
    if (cible[p] !== b[p] || cible[p + 1] !== b[p + 1] || cible[p + 2] !== b[p + 2] || cible[p + 3] !== b[p + 3]) {
      cible[p] = b[p]!;
      cible[p + 1] = b[p + 1]!;
      cible[p + 2] = b[p + 2]!;
      cible[p + 3] = b[p + 3]!;
      n++;
    }
  };
  // Distance de chaque pixel de la boîte du segment au segment (a, b) ; un seul point : segment nul.
  const [bx0, by0, bx1, by1] = t.cadre ?? [0, 0, w, h];
  const fin = Math.max(0, pts.length - 4);
  for (let i = 0; i <= fin; i += 2) {
    const ax = pts[i]!, ay = pts[i + 1]!;
    const seul = pts.length < 4;
    const bx = seul ? ax : pts[i + 2]!, by = seul ? ay : pts[i + 3]!;
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
    const x0 = Math.max(0, bx0, Math.floor(Math.min(ax, bx) - r)), x1 = Math.min(Math.min(w, bx1) - 1, Math.ceil(Math.max(ax, bx) + r));
    const y0 = Math.max(0, by0, Math.floor(Math.min(ay, by) - r)), y1 = Math.min(Math.min(h, by1) - 1, Math.ceil(Math.max(ay, by) + r));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const u = l2 === 0 ? 0 : Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / l2));
        const ex = x - (ax + u * dx), ey = y - (ay + u * dy);
        if (ex * ex + ey * ey <= r2) poser((y * w + x) * 4);
      }
    }
  }
  return n;
}
