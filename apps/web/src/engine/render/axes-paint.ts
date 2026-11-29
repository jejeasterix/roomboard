/**
 * Axes du repère (OG73, D30) : dessinés après les lignes de la grille, par le même code à l'écran et à l'export. Tout en px
 * CSS (`X = x·zoom + tx`) sous `setTransform(scale, …)` ; `scale` = pixels d'appareil par px CSS (1 à l'export). Seules les
 * méthodes que le contexte enregistreur (`record-ctx.ts`) sait rendre : jamais `arc`, `translate`, `rotate`, `strokeText`
 * ni `textAlign` (le centrage passe par `measureText`).
 */
import type { GridLevel } from "../../core/api";
import type { Bounds } from "../../core/api";
import type { Camera } from "../camera";
import { textFont } from "../text-layout";
import { coordText } from "../repere";

const ARROW_LEN = 10;
const ARROW_HALF = 6;
const TICK = 4;
const MIN_LABEL_PX = 24;
const MIN_TICK_PX = 4;
const FONT_SIZE = 12;
/** OH71 : blanc entre deux nombres voisins d'une même rangée, et devant la lettre « x » du bout de l'axe (px CSS). */
const LABEL_GAP = 8;
const LETTER_GAP = 4;

/** Plus petit multiple de la suite 1, 2, 5, 10, 20, 50… tel que `k · pas ≥ min` px (24 au moins). */
function labelEvery(stepPx: number, min = MIN_LABEL_PX): number {
  const need = Math.max(MIN_LABEL_PX, min);
  for (let d = 1; ; d *= 10) for (const k of [1, 2, 5]) if (k * d * stepPx >= need) return k * d;
}

export function paintAxes(ctx: CanvasRenderingContext2D, level: GridLevel, camera: Camera, rect: Bounds, scale: number): void {
  const { zoom, tx, ty } = camera;
  const ox = level.originX * zoom + tx;
  const oy = level.originY * zoom + ty;
  const left = rect.x0 * zoom + tx;
  const right = rect.x1 * zoom + tx;
  const top = rect.y0 * zoom + ty;
  const bottom = rect.y1 * zoom + ty;
  const stepX = level.spacingX * zoom;
  const stepY = level.spacingY * zoom;
  const onX = oy >= top && oy <= bottom;
  const onY = ox >= left && ox <= right;
  if (!(onX || onY) || !(stepX > 0) || !(stepY > 0) || !Number.isFinite(ox + oy + stepX + stepY)) return;
  // Trait de `lineWidth` px CSS calé sur un pixel d'appareil entier (largeur paire) ou son centre (impaire).
  const w = Math.max(1, Math.round(level.lineWidth * scale));
  const snap = (v: number): number => (w % 2 === 1 ? Math.floor(v * scale) + 0.5 : Math.round(v * scale)) / scale;
  const ax = snap(ox);
  const ay = snap(oy);
  ctx.save();
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.strokeStyle = level.color;
  ctx.fillStyle = level.color;
  // OH71 : la largeur calée en pixels d'appareil (`w`), rendue en px CSS : nette à toute échelle (125 % compris).
  ctx.lineWidth = w / scale;
  ctx.font = textFont(FONT_SIZE);
  ctx.textBaseline = "top";
  const num = coordText;
  const text = (s: string, x: number, y: number, rightAligned: boolean, width = ctx.measureText(s).width): void => {
    ctx.fillText(s, rightAligned ? x - width : x - width / 2, y);
  };
  // Axes.
  ctx.beginPath();
  if (onX) {
    ctx.moveTo(left, ay);
    ctx.lineTo(right, ay);
  }
  if (onY) {
    ctx.moveTo(ax, bottom);
    ctx.lineTo(ax, top);
  }
  // Graduations : un trait de 8 px à chaque pas, si les pas sont assez écartés pour qu'on les distingue.
  if (onX && stepX >= MIN_TICK_PX) {
    for (let n = Math.ceil((left - ox) / stepX); ox + n * stepX <= right; n++) {
      if (n === 0) continue;
      const x = snap(ox + n * stepX);
      ctx.moveTo(x, ay - TICK);
      ctx.lineTo(x, ay + TICK);
    }
  }
  if (onY && stepY >= MIN_TICK_PX) {
    for (let n = Math.ceil((top - oy) / stepY); oy + n * stepY <= bottom; n++) {
      if (n === 0) continue;
      const y = snap(oy + n * stepY);
      ctx.moveTo(ax - TICK, y);
      ctx.lineTo(ax + TICK, y);
    }
  }
  ctx.stroke();
  // Flèches pleines au bout positif : à droite, en haut.
  ctx.beginPath();
  if (onX) {
    ctx.moveTo(right, ay);
    ctx.lineTo(right - ARROW_LEN, ay - ARROW_HALF);
    ctx.lineTo(right - ARROW_LEN, ay + ARROW_HALF);
    ctx.closePath();
  }
  if (onY) {
    ctx.moveTo(ax, top);
    ctx.lineTo(ax - ARROW_HALF, top + ARROW_LEN);
    ctx.lineTo(ax + ARROW_HALF, top + ARROW_LEN);
    ctx.closePath();
  }
  ctx.fill();
  // Nombres : tous les k pas, k = 1, 2, 5, 10… le plus petit qui écarte de 24 px au moins.
  if (onX) {
    // OH71 : les nombres sont côte à côte, centrés : l'écart tient compte du plus large des deux bouts.
    const widest = Math.max(ctx.measureText(num(Math.floor((left - ox) / stepX))).width, ctx.measureText(num(Math.ceil((right - ox) / stepX))).width);
    const k = labelEvery(stepX, widest + LABEL_GAP);
    const xAt = right - ARROW_LEN - 8;
    const xw = ctx.measureText("x").width;
    // Bord gauche de la lettre « x » (centrée en xAt) : aucun nombre ne s'en approche à moins de LETTER_GAP.
    const stop = xAt - xw / 2 - LETTER_GAP;
    for (let n = Math.ceil((left - ox) / stepX / k) * k; ox + n * stepX <= right; n += k) {
      if (n === 0) continue;
      const s = num(n);
      const sw = ctx.measureText(s).width;
      if (ox + n * stepX + sw / 2 > stop) break;
      text(s, ox + n * stepX, ay + TICK + 4, false, sw);
    }
    text("x", xAt, ay + ARROW_HALF + 2, false, xw);
  }
  if (onY) {
    const k = labelEvery(stepY);
    // Le haut de la page : n croît vers le haut de l'écran (y décroissant).
    for (let n = Math.ceil((oy - bottom) / stepY / k) * k; oy - n * stepY >= top + MIN_LABEL_PX; n += k) {
      if (n !== 0) text(num(n), ax - TICK - 4, oy - n * stepY - FONT_SIZE / 2, true);
    }
    text("y", ax + ARROW_HALF + 8, top + 2, false);
  }
  if (onX && onY) text("0", ax - TICK - 4, ay + TICK + 4, true);
  ctx.restore();
}
