// OK16 (M16) : dessin d'un diagramme (barres ou camembert) dans une carte blanche, et PNG porteur fait sans attente
// (DA-2). Géométrie pure (testée) ; le dessin suit la charte (`docs/design/charte.md`) : filets #E0E0E8, texte #333333,
// titre #182946, traits fins calés sur les points de l'image à 2x (§ 10).
import { encodePngSync } from "../platform/png-encode";
import { withPngText } from "../platform/png-text";
import { cardSize } from "../activities/activity-card";
import { CARD_HEADING, CARD_STROKE, CARD_TEXT, makeCanvas } from "../web/web-card";
import { CHART_KEY, encodeChart, type ChartSpec } from "./chart-file";

export const BAR_COLOR = "#6044EB";
export const PIE_COLORS: readonly string[] = Object.freeze(["#6044EB", "#2D7DD2", "#27AE60", "#EAB308", "#E74C3C", "#182946", "#E08585", "#888888"]);
const LINE = CARD_STROKE;
const TEXT = CARD_TEXT;
const MUTED = "#6B7280";
const HEADING = CARD_HEADING;
const FONT = "system-ui, sans-serif";
/** Boîte posée (unités de la page) : 1,5 fois la maquette de 480 de large, pour des étiquettes lisibles à côté du texte
 *  d'un tableau ; image à 2 fois la boîte, 2 048 points au plus. */
export const CHART_W = 720;
export const CHART_H = 480;
/** Largeur de la maquette (unités du dessin) : tailles de texte et marges y sont fixes, la boîte la met à l'échelle. */
const DESIGN_W = 480;
export const EMPTY_TEXT = "Aucun nombre dans le tableau";

export interface Rect { readonly x: number; readonly y: number; readonly w: number; readonly h: number }

const NICE = [1, 2, 2.5, 5];
/** Graduations rondes (pas 1, 2, 2,5 ou 5 × 10ⁿ), cinq intervalles au plus, zéro compris. */
export function niceTicks(min: number, max: number): number[] {
  const lo = Math.min(0, min);
  const hi = Math.max(0, max);
  if (!(hi - lo > 0) || !Number.isFinite(hi - lo)) return [0, 1];
  let p = 10 ** Math.floor(Math.log10((hi - lo) / 5));
  if (!(p > 0)) return [0, 1]; // OS15 (E3-8) : écart dénormalisé : un pas nul bouclerait sans fin
  for (;;) {
    for (const n of NICE) {
      const step = n * p;
      const a = Math.floor(lo / step + 1e-9);
      const b = Math.ceil(hi / step - 1e-9);
      if (b - a <= 5) return Array.from({ length: b - a + 1 }, (_, i) => Math.round((a + i) * step * 1e9) / 1e9);
    }
    p *= 10;
  }
}

export interface BarLayout { readonly ticks: readonly number[]; readonly zeroY: number; readonly bars: readonly Rect[]; readonly slot: number; yOf(v: number): number }

export function barLayout(values: readonly number[], plot: Rect, ticks = niceTicks(Math.min(...values, 0), Math.max(...values, 0))): BarLayout {
  const lo = ticks[0]!;
  const hi = ticks[ticks.length - 1]!;
  const yOf = (v: number): number => plot.y + plot.h - ((v - lo) / (hi - lo)) * plot.h;
  const zeroY = yOf(0);
  const slot = values.length > 0 ? plot.w / values.length : plot.w;
  const bw = Math.min(64, slot * 0.6);
  const bars = values.map((v, i) => {
    const y = yOf(v);
    return { x: plot.x + slot * i + (slot - bw) / 2, y: Math.min(y, zeroY), w: bw, h: Math.abs(zeroY - y) };
  });
  return { ticks, zeroY, bars, slot, yOf };
}

export interface PieSlice { readonly index: number; readonly start: number; readonly end: number; readonly part: number; readonly color: string }

/** Secteurs des valeurs > 0 (décision 7), depuis midi dans le sens des aiguilles. */
export function pieSlices(values: readonly number[]): PieSlice[] {
  const kept = values.flatMap((v, index) => (v > 0 ? [{ v, index }] : []));
  const total = kept.reduce((s, k) => s + k.v, 0);
  let at = -Math.PI / 2;
  return kept.map((k, i) => {
    const part = k.v / total;
    const start = at;
    at += part * 2 * Math.PI;
    return { index: k.index, start, end: at, part, color: PIE_COLORS[i % PIE_COLORS.length]! };
  });
}

const number = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 });
const percent = new Intl.NumberFormat("fr-FR", { style: "percent", maximumFractionDigits: 0 });

function fit(ctx: CanvasRenderingContext2D, text: string, max: number): string {
  if (ctx.measureText(text).width <= max) return text;
  let s = text;
  while (s.length > 1 && ctx.measureText(`${s}…`).width > max) s = s.slice(0, -1);
  return `${s}…`;
}

/** Trait horizontal net : calé au milieu d'un point de l'image (épaisseur 1 point = 1/s unité). */
function hline(ctx: CanvasRenderingContext2D, x0: number, x1: number, y: number, s: number, color: string): void {
  const yy = (Math.round(y * s) + 0.5) / s;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1 / s;
  ctx.beginPath();
  ctx.moveTo(x0, yy);
  ctx.lineTo(x1, yy);
  ctx.stroke();
}

function paintBars(ctx: CanvasRenderingContext2D, spec: ChartSpec, area: Rect, s: number): void {
  ctx.font = `13px ${FONT}`;
  const ticks = niceTicks(Math.min(...spec.valeurs, 0), Math.max(...spec.valeurs, 0));
  const left = Math.max(...ticks.map((t) => ctx.measureText(number.format(t)).width)) + 10;
  const plot = { x: area.x + left, y: area.y + 18, w: area.w - left, h: area.h - 18 - 24 };
  const l = barLayout(spec.valeurs, plot, ticks);
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  for (const t of l.ticks) {
    const y = l.yOf(t);
    hline(ctx, plot.x, plot.x + plot.w, y, s, LINE);
    ctx.fillStyle = MUTED;
    ctx.fillText(number.format(t), plot.x - 8, y);
  }
  ctx.fillStyle = BAR_COLOR;
  for (const b of l.bars) {
    ctx.beginPath();
    ctx.roundRect(b.x, b.y, b.w, Math.max(b.h, 1 / s), b.h > 6 ? [3, 3, 0, 0] : 0);
    ctx.fill();
  }
  hline(ctx, plot.x, plot.x + plot.w, l.zeroY, s, HEADING);
  ctx.textAlign = "center";
  spec.valeurs.forEach((v, i) => {
    const b = l.bars[i]!;
    ctx.fillStyle = TEXT;
    ctx.textBaseline = v >= 0 ? "bottom" : "top";
    ctx.fillText(fit(ctx, number.format(v), l.slot), b.x + b.w / 2, v >= 0 ? b.y - 3 : b.y + b.h + 3);
    ctx.textBaseline = "top";
    ctx.fillText(fit(ctx, spec.noms[i]!, l.slot - 4), b.x + b.w / 2, plot.y + plot.h + 6);
  });
}

function paintPie(ctx: CanvasRenderingContext2D, spec: ChartSpec, area: Rect, s: number): void {
  const slices = pieSlices(spec.valeurs);
  if (slices.length === 0) return paintEmpty(ctx, area);
  const r = Math.min(area.h / 2, area.w * 0.25);
  const cx = area.x + r;
  const cy = area.y + area.h / 2;
  for (const p of slices) {
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, p.start, p.end);
    ctx.closePath();
    ctx.fill();
  }
  if (slices.length > 1) {
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = 3 / s;
    for (const p of slices) {
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + r * Math.cos(p.start), cy + r * Math.sin(p.start));
      ctx.stroke();
    }
  }
  const lx = cx + r + 24;
  const lw = area.x + area.w - lx - 18;
  const size = Math.max(10, Math.min(14, (area.h / slices.length) * 0.6));
  const row = Math.min(size * 1.7, area.h / slices.length);
  let y = cy - (row * slices.length) / 2 + row / 2;
  ctx.font = `${size}px ${FONT}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  for (const p of slices) {
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.roundRect(lx, y - size / 2, size, size, 2);
    ctx.fill();
    ctx.fillStyle = TEXT;
    ctx.fillText(fit(ctx, `${spec.noms[p.index]} · ${number.format(spec.valeurs[p.index]!)} · ${percent.format(p.part)}`, lw), lx + size + 8, y);
    y += row;
  }
}

function paintEmpty(ctx: CanvasRenderingContext2D, area: Rect): void {
  ctx.font = `15px ${FONT}`;
  ctx.fillStyle = MUTED;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(EMPTY_TEXT, area.x + area.w / 2, area.y + area.h / 2);
}

/** Carte du diagramme dans une boîte `w` × `h` (unités de la page) ; `s` = points de l'image par unité. */
export function paintChart(ctx: CanvasRenderingContext2D, spec: ChartSpec, w: number, h: number, s: number): void {
  ctx.fillStyle = "#FFFFFF";
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 1 / s;
  ctx.beginPath();
  ctx.roundRect(0.5 / s, 0.5 / s, w - 1 / s, h - 1 / s, 12);
  ctx.fill();
  ctx.stroke();
  let top = 16;
  if (spec.titre !== "") {
    ctx.font = `600 17px ${FONT}`;
    ctx.fillStyle = HEADING;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText(fit(ctx, spec.titre, w - 32), w / 2, 14);
    top = 40;
  }
  const area = { x: 20, y: top, w: w - 40, h: h - top - 16 };
  if (spec.valeurs.length === 0) paintEmpty(ctx, area);
  else if (spec.type === "barres") paintBars(ctx, spec, area, s);
  else paintPie(ctx, spec, area, s);
}

/** PNG porteur (DA-1, DA-2) : carte à 2x de la boîte `w` × `h` (unités de la page) et bloc `iTXt`, sans attente. */
export function chartPng(spec: ChartSpec, w = CHART_W, h = CHART_H): Uint8Array {
  const { pw, ph } = cardSize(w, h);
  const dh = (DESIGN_W * h) / w;
  const { ctx, read } = makeCanvas(pw, ph);
  ctx.scale(pw / DESIGN_W, ph / dh);
  paintChart(ctx, spec, DESIGN_W, dh, pw / DESIGN_W);
  const img = read();
  return withPngText(encodePngSync(pw, ph, 4, new Uint8Array(img.data.buffer, img.data.byteOffset, img.data.byteLength)), CHART_KEY, encodeChart(spec));
}
