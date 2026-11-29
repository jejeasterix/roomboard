// OH45 (#4, #5, #19) : unité des graduations, graduations, textes de mesure. Convention du panneau de grille : A4 en
// cm et mm ; page à grille affichée (pas X = pas Y) en cases, cm au choix ; sans grille, cm de la règle de l'export.
import type { GridView, PageView } from "../core/api";
import { MIN_GRID_PX } from "../engine/render/grid-paint";
import { caseLabel } from "../engine/tools/grid-walk";
import { gridScaleOf, type GridScale } from "../grid-edit";
import type { InstrumentScale, MeasureUnit } from "./model";

export function cellOf(grid: GridView | null): number | null {
  if (grid === null || !grid.visible) return null;
  const l = grid.levels.find((v) => v.visible && v.spacingX > 0 && v.spacingX === v.spacingY);
  return l === undefined ? null : l.spacingX;
}

export function scaleFrom(g: GridScale, grid: GridView | null, prefer: MeasureUnit | null): InstrumentScale {
  const cell = cellOf(grid);
  const wanted: MeasureUnit = g.unit === "mm" ? (prefer ?? "cm") : (prefer ?? (cell !== null ? "cases" : "cm"));
  return { unit: wanted === "cases" && cell !== null ? "cases" : "cm", perMm: g.perMm, cell };
}

export function scaleOf(page: PageView | null, prefer: MeasureUnit | null): InstrumentScale {
  return scaleFrom(gridScaleOf(page), page?.grid ?? null, prefer);
}

export interface Tick {
  /** Abscisse le long du bord gradué, unités de la page. */
  readonly at: number;
  /** 0 : cm ou case (long, chiffré) ; 1 : demi-cm ; 2 : mm. */
  readonly level: 0 | 1 | 2;
  readonly label: string | null;
}

export function ticksOf(length: number, scale: InstrumentScale, zoom: number): readonly Tick[] {
  const out: Tick[] = [];
  if (scale.unit === "cases" && scale.cell !== null) {
    for (let k = 0; k * scale.cell <= length + 1e-9; k++) out.push({ at: k * scale.cell, level: 0, label: String(k) });
    return out;
  }
  const mm = scale.perMm;
  const showMm = mm * zoom >= MIN_GRID_PX;
  const showHalf = 5 * mm * zoom >= MIN_GRID_PX;
  for (let n = 0; n * mm <= length + 1e-9; n++) {
    if (n % 10 === 0) out.push({ at: n * mm, level: 0, label: String(n / 10) });
    else if (n % 5 === 0 && showHalf) out.push({ at: n * mm, level: 1, label: null });
    else if (showMm) out.push({ at: n * mm, level: 2, label: null });
  }
  return out;
}

export const mmToWorld = (scale: InstrumentScale, mm: number): number => mm * scale.perMm;

/** « 3,5 cm » (au mm près) ou « 4 cases » (au centième). */
export function lengthLabel(world: number, scale: InstrumentScale): string {
  if (scale.unit === "cases" && scale.cell !== null) return caseLabel(world / scale.cell, "case");
  return caseLabel(Math.round(world / scale.perMm) / 10, "cm");
}
export const angleLabel = (deg: number): string => `${Math.round(deg)}°`;
