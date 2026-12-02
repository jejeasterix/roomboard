/**
 * Forme d'une image (OJ9) : coins arrondis, ombre et contour, calculés en géométrie pure dans le repère de la boîte
 * affichée (0, 0)-(bw, bh). Aucun `arcTo`, `roundRect`, `shadow*` ni `filter` : seuls `moveTo`, `lineTo`,
 * `bezierCurveTo` et `closePath`, que l'enregistreur de l'export vectoriel (`record-ctx.ts`) connaît.
 */
import type { ImageEffects } from "../../core/api";

export type PathStep =
  | readonly ["M", number, number]
  | readonly ["L", number, number]
  | readonly ["C", number, number, number, number, number, number]
  | readonly ["Z"];

/** Constante de l'arc de quart de cercle par une courbe de Bézier cubique. */
const KAPPA = 0.5523;
/** Couches de l'ombre (dégradé vectoriel net à l'export) et opacité totale au cœur. */
const SHADOW_LAYERS = 8;
const SHADOW_OPACITY = 0.5;

export interface ImageShape {
  /** Chemin de rognage des coins, ou null sans coins arrondis. */
  readonly clip: readonly PathStep[] | null;
  /** Couches de l'ombre, de la plus petite à la plus grande ; à remplir en noir à `alpha`. */
  readonly shadow: readonly { readonly path: readonly PathStep[]; readonly alpha: number }[];
  readonly outline: { readonly path: readonly PathStep[]; readonly width: number; readonly color: string } | null;
}

/** Rectangle (x, y, w, h) à coins de rayon `r` (borné à la moitié du petit côté) ; r = 0 : quatre sommets. */
export function roundedRectPath(x: number, y: number, w: number, h: number, r: number): PathStep[] {
  const q = Math.max(0, Math.min(r, w / 2, h / 2));
  const x1 = x + w;
  const y1 = y + h;
  if (q === 0) return [["M", x, y], ["L", x1, y], ["L", x1, y1], ["L", x, y1], ["Z"]];
  const k = q * KAPPA;
  return [
    ["M", x + q, y],
    ["L", x1 - q, y],
    ["C", x1 - q + k, y, x1, y + q - k, x1, y + q],
    ["L", x1, y1 - q],
    ["C", x1, y1 - q + k, x1 - q + k, y1, x1 - q, y1],
    ["L", x + q, y1],
    ["C", x + q - k, y1, x, y1 - q + k, x, y1 - q],
    ["L", x, y + q],
    ["C", x, y + q - k, x + q - k, y, x + q, y],
    ["Z"],
  ];
}

/** Géométrie des effets de forme de `e` pour une boîte bw × bh. */
export function imageShape(e: ImageEffects, bw: number, bh: number): ImageShape {
  const m = Math.min(bw, bh);
  const r = ((e.corners ?? 0) / 100) * (m / 2);
  const clip = r > 0 ? roundedRectPath(0, 0, bw, bh, r) : null;
  const shadow: { path: readonly PathStep[]; alpha: number }[] = [];
  if (e.shadow !== undefined) {
    const [strength, offset] = e.shadow;
    const d = (offset / 100) * 0.08 * m;
    const soft = Math.max(d, 0.02 * m);
    const alpha = ((strength / 100) * SHADOW_OPACITY) / SHADOW_LAYERS;
    for (let i = 1; i <= SHADOW_LAYERS; i++) {
      const grow = soft * (i / SHADOW_LAYERS);
      shadow.push({ path: roundedRectPath(d - grow, d - grow, bw + 2 * grow, bh + 2 * grow, r + grow), alpha });
    }
  }
  let outline: ImageShape["outline"] = null;
  if (e.outline !== undefined) {
    const lw = (e.outline[0] * m) / 400;
    outline = { path: roundedRectPath(lw / 2, lw / 2, bw - lw, bh - lw, Math.max(0, r - lw / 2)), width: lw, color: e.outline[1] };
  }
  return { clip, shadow, outline };
}

/** Pose `steps` comme chemin courant (après `beginPath`). */
export function tracePath(ctx: CanvasRenderingContext2D, steps: readonly PathStep[]): void {
  for (const s of steps) {
    if (s[0] === "M") ctx.moveTo(s[1], s[2]);
    else if (s[0] === "L") ctx.lineTo(s[1], s[2]);
    else if (s[0] === "C") ctx.bezierCurveTo(s[1], s[2], s[3], s[4], s[5], s[6]);
    else ctx.closePath();
  }
}

/** Rectangle englobant toutes les couches d'ombre, avec une marge (premier chemin d'un clip « evenodd »). */
export function shadowBounds(layers: ImageShape["shadow"]): PathStep[] {
  let x0 = 0, y0 = 0, x1 = 0, y1 = 0;
  for (const l of layers) {
    for (const st of l.path) {
      if (st[0] === "Z") continue;
      for (let i = 1; i < st.length; i += 2) {
        x0 = Math.min(x0, st[i] as number);
        x1 = Math.max(x1, st[i] as number);
        y0 = Math.min(y0, st[i + 1] as number);
        y1 = Math.max(y1, st[i + 1] as number);
      }
    }
  }
  return roundedRectPath(x0 - 1, y0 - 1, x1 - x0 + 2, y1 - y0 + 2, 0);
}
