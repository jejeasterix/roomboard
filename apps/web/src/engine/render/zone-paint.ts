/**
 * OK25 (C8 de la grille, D7) : zone quadrillée peinte comme la grille de page. Les lignes viennent du cœur (`zoneLines`,
 * unités de page, dans le repère de la zone : agrandir la zone ne change pas ses cases, la tourner tourne ses lignes) ;
 * `paintGrid` les cale sur les pixels (netteté du § 10, à l'écran et dans le PDF, même peintre). Matrice provisoire
 * (glisser en cours) composée avant la sienne : la zone suit le doigt sans saut au relâché.
 */
import type { GridLines, GridView, Matrix } from "../../core/api";
import { zoneEdge, type ZoneElement } from "../../grid-zone";
import { displaySize } from "../../core/image-params";
import { opacityOf } from "../../core/look";
import { composeMatrix } from "../../core/shapes";
import type { Camera } from "../camera";
import { MIN_DOT_PX, MIN_GRID_PX, paintGrid } from "./grid-paint";

export type ZoneLinesSource = (grid: GridView, m: Matrix, w: number, h: number, minStep: number, minDotStep: number) => GridLines | null;
/** Vue de la peinture en cours : caméra, échelle du tampon et dpr (écran), ou 1, 1, 1 (export). */
export interface ZonePaintView {
  readonly camera: Camera;
  readonly sx: number;
  readonly sy: number;
  readonly dpr: number;
  /** OK25 (D19) : couleur de la page, peinte sous les lignes : la grille de page ne transparaît pas dans la zone. */
  readonly fill: string;
}

/** Au-delà, le cache repart de zéro : une page a rarement plus de quelques zones. */
export const ZONE_CACHE_MAX = 64;

/** Lignes d'une zone par grille, matrice, boîte et zoom : une image de la scène ne recalcule rien. */
export class ZoneLinesCache {
  private readonly memo = new Map<string, GridLines | null>();
  constructor(private readonly source: ZoneLinesSource) {}
  get(grid: GridView, m: Matrix, w: number, h: number, zoom: number): GridLines | null {
    const key = JSON.stringify([grid, m, w, h, zoom]);
    const hit = this.memo.get(key);
    if (hit !== undefined) return hit;
    if (this.memo.size >= ZONE_CACHE_MAX) this.memo.clear();
    const lines = this.source(grid, m, w, h, MIN_GRID_PX / zoom, MIN_DOT_PX / zoom);
    this.memo.set(key, lines);
    return lines;
  }
}

export function paintZone(ctx: CanvasRenderingContext2D, el: ZoneElement, pre: Matrix | null, view: ZonePaintView, cache: ZoneLinesCache): void {
  // M1 de la relecture : « Cacher » (opacité 0) cache la zone ; une opacité partielle vaut pour le fond et les lignes.
  const k = opacityOf(el.look) / 100;
  if (k <= 0) return;
  const m = pre === null ? el.transform : composeMatrix(pre, el.transform);
  const [w, h] = displaySize(el.image);
  ctx.save();
  ctx.transform(m[0], m[1], m[2], m[3], m[4], m[5]);
  ctx.globalAlpha = k;
  ctx.fillStyle = view.fill;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
  const faded = (l: GridLines): GridLines => (k === 1 ? l : { ...l, levels: l.levels.map((v) => ({ ...v, alpha: v.alpha * k })) });
  const lines = cache.get(el.zone, m, w, h, view.camera.zoom);
  if (lines !== null) paintGrid(ctx, faded(lines), view.camera, view.sx, view.sy, view.dpr);
  const edge = zoneEdge(el.zone, m, w, h);
  if (edge !== null) paintGrid(ctx, faded(edge), view.camera, view.sx, view.sy, view.dpr);
}
