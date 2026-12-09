// SSIM moyen de deux images (OG93 ; déplacé d'og93-notebook-ssim.mjs par OH67, D27) : luminance BT.601, fenêtre
// gaussienne 11 × 11, σ 1,5, K1 0,01, K2 0,03 (Wang et al. 2004). Aucun import : lu par Node et par l'onglet de
// référence de oh67-pdf-ssim.mjs, qui le sert par route.

/** SSIM moyen de deux images de même taille (données RVBA), sur la luminance (BT.601). */
export function ssimOf({ a, b, w, h }) {
  const luma = (d) => {
    const y = new Float64Array(w * h);
    for (let i = 0; i < w * h; i++) y[i] = 0.299 * d[4 * i] + 0.587 * d[4 * i + 1] + 0.114 * d[4 * i + 2];
    return y;
  };
  const x = luma(a);
  const z = luma(b);
  const R = 5;
  const g = [];
  let s = 0;
  for (let k = -R; k <= R; k++) {
    const v = Math.exp(-(k * k) / (2 * 1.5 * 1.5));
    g.push(v);
    s += v;
  }
  for (let k = 0; k < g.length; k++) g[k] /= s;
  const blur = (src) => {
    const t = new Float64Array(w * h);
    const out = new Float64Array(w * h);
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        let acc = 0;
        for (let k = -R; k <= R; k++) acc += g[k + R] * src[j * w + Math.min(w - 1, Math.max(0, i + k))];
        t[j * w + i] = acc;
      }
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        let acc = 0;
        for (let k = -R; k <= R; k++) acc += g[k + R] * t[Math.min(h - 1, Math.max(0, j + k)) * w + i];
        out[j * w + i] = acc;
      }
    return out;
  };
  const mul = (p, q) => p.map((v, i) => v * q[i]);
  const mx = blur(x);
  const mz = blur(z);
  const sxx = blur(mul(x, x));
  const szz = blur(mul(z, z));
  const sxz = blur(mul(x, z));
  const C1 = (0.01 * 255) ** 2;
  const C2 = (0.03 * 255) ** 2;
  let total = 0;
  for (let i = 0; i < w * h; i++) {
    const vx = sxx[i] - mx[i] * mx[i];
    const vz = szz[i] - mz[i] * mz[i];
    const cxz = sxz[i] - mx[i] * mz[i];
    total += ((2 * mx[i] * mz[i] + C1) * (2 * cxz + C2)) / ((mx[i] ** 2 + mz[i] ** 2 + C1) * (vx + vz + C2));
  }
  return total / (w * h);
}

/** Perte (OH68, D30) : part des pixels encrés de `a` (luma < 250) dont `b` est blanc (luma ≥ 250) ; 0 si `a` n'a aucun pixel encré. */
export function lossOf({ a, b, w, h }) {
  const luma = (d, i) => 0.299 * d[4 * i] + 0.587 * d[4 * i + 1] + 0.114 * d[4 * i + 2];
  let inked = 0;
  let lost = 0;
  for (let i = 0; i < w * h; i++) {
    if (luma(a, i) >= 250) continue;
    inked++;
    if (luma(b, i) >= 250) lost++;
  }
  return inked === 0 ? 0 : lost / inked;
}

/** OH68 (T15b) : refuse de comparer deux images dont le rapport h/w diffère de plus de 1 % (jamais d'étirement silencieux). */
export function checkRatio(what, a, b) {
  const [ra, rb] = [a.h / a.w, b.h / b.w];
  if (Math.abs(ra - rb) / rb > 0.01) throw new Error(`${what} : rapport hauteur/largeur différent (${a.w}×${a.h} contre ${b.w}×${b.h}), comparaison refusée`);
}
