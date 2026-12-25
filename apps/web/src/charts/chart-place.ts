// OT36 (C23) : où poser le diagramme d'un tableau. À droite, sinon dessous, à gauche, dessus, dans la page ; réduit au
// besoin ; en dernier recours, dans la page par-dessus le tableau.
import type { PageRect } from "../engine/page";

export interface ChartSpot { readonly x: number; readonly y: number; readonly scale: number }
export const CHART_GAP = 24;
/** Réductions essayées avant de couvrir le tableau (au-delà, le diagramme ne se lit plus au fond de la classe). */
const SCALES = [1, 0.85, 0.7, 0.55] as const;

export function placeChart(table: PageRect, page: PageRect | null, w: number, h: number): ChartSpot {
  if (page === null) return { x: table.x1 + CHART_GAP, y: table.y0, scale: 1 };
  const within = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(v, hi));
  // Un tableau sorti du cadre : jugé sur ce qu'il en reste dans la page.
  table = { x0: within(table.x0, page.x0, page.x1), y0: within(table.y0, page.y0, page.y1), x1: within(table.x1, page.x0, page.x1), y1: within(table.y1, page.y0, page.y1) };
  for (const scale of SCALES) {
    const cw = w * scale;
    const ch = h * scale;
    if (cw > page.x1 - page.x0 || ch > page.y1 - page.y0) continue;
    const x = within(table.x0, page.x0, page.x1 - cw);
    const y = within(table.y0, page.y0, page.y1 - ch);
    if (table.x1 + CHART_GAP + cw <= page.x1) return { x: table.x1 + CHART_GAP, y, scale };
    if (table.y1 + CHART_GAP + ch <= page.y1) return { x, y: table.y1 + CHART_GAP, scale };
    if (table.x0 - CHART_GAP - cw >= page.x0) return { x: table.x0 - CHART_GAP - cw, y, scale };
    if (table.y0 - CHART_GAP - ch >= page.y0) return { x, y: table.y0 - CHART_GAP - ch, scale };
  }
  const scale = Math.min(1, (page.x1 - page.x0) / w, (page.y1 - page.y0) / h);
  return { x: page.x1 - w * scale, y: page.y1 - h * scale, scale };
}
