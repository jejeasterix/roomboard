/**
 * OT91 : visage d'une pièce ou d'un billet au vrai dessin, posé par `relief.ts` à la place du fond d'une forme.
 * Pièce : aplats et traits seulement, sans modelé (Commission, 2011/C 41/03 : « format sans relief ») ; le PDF reçoit le même
 * dessin. Billet : l'image officielle de la BCE, avec son mot « specimen », jamais retouchée ni recouverte.
 */
import type { Matrix, ShapeData } from "../../core/api";
import type { MoneyMark } from "../../core/money-mark";
import { EURO_COINS, type CoinArt, type Placed } from "./euro-coins";
import type { ReliefFace } from "./relief";

/** Teintes d'un métal : fond, haut des reliefs, terres, trait. */
interface Metal {
  readonly base: string;
  readonly high: string;
  readonly land: string;
  readonly ink: string;
}
const COPPER: Metal = { base: "#d4906f", high: "#fbe3d5", land: "#b0684a", ink: "#4f1f0e" };
const NORDIC_GOLD: Metal = { base: "#dfc15c", high: "#fdf4cf", land: "#b8952f", ink: "#453204" };
const SILVER: Metal = { base: "#cdd0d2", high: "#ffffff", land: "#9ba0a4", ink: "#262b30" };
const metalOf = (cents: number): Metal => (cents < 10 ? COPPER : cents === 200 ? SILVER : NORDIC_GOLD);
const coreOf = (cents: number): Metal => (cents === 100 ? SILVER : NORDIC_GOLD);
/** Couleur du fond d'une pièce : celle de la forme posée. */
export const coinFill = (cents: number): string => metalOf(cents).base;

/** Côté du carré des dessins, et rayon du listel (bord plat surélevé). */
const SIDE = 1000;
const RIM = 470;

type Seg = readonly [number, number, number, number, number, number];
interface Curve {
  readonly from: readonly [number, number];
  readonly segs: readonly Seg[];
  readonly closed: boolean;
}
const curves = new Map<string, Curve>();
/** Courbe lue d'un contour (`euro-coins.ts`) : tangente de chaque point parallèle à la corde de ses voisins, nulle à un angle. */
function curveOf(text: string, closed: boolean): Curve {
  const key = `${closed ? "f" : "o"}${text}`;
  const hit = curves.get(key);
  if (hit !== undefined) return hit;
  const pts = text.split(" ").map((t) => {
    const [x = 0, y = 0] = t.replace("!", "").split(",").map(Number);
    return { x, y, sharp: t.endsWith("!") };
  });
  const n = pts.length;
  const at = (i: number) => pts[(i + n) % n]!;
  const tangent = (i: number): readonly [number, number] => {
    if (at(i).sharp || (!closed && (i === 0 || i === n - 1))) return [0, 0];
    const dx = at(i + 1).x - at(i - 1).x;
    const dy = at(i + 1).y - at(i - 1).y;
    const l = Math.hypot(dx, dy) || 1;
    return [dx / l, dy / l];
  };
  const segs = Array.from({ length: closed ? n : n - 1 }, (_, i): Seg => {
    const a = at(i);
    const b = at(i + 1);
    const l = Math.hypot(b.x - a.x, b.y - a.y) / 3;
    const [ax, ay] = tangent(i);
    const [bx, by] = tangent((i + 1) % n);
    return [a.x + ax * l, a.y + ay * l, b.x - bx * l, b.y - by * l, b.x, b.y];
  });
  const made: Curve = { from: [at(0).x, at(0).y], segs, closed };
  curves.set(key, made);
  return made;
}
function trace(ctx: CanvasRenderingContext2D, texts: readonly string[], closed = true): void {
  ctx.beginPath();
  for (const t of texts) {
    const c = curveOf(t, closed);
    ctx.moveTo(c.from[0], c.from[1]);
    for (const [a, b, d, e, x, y] of c.segs) ctx.bezierCurveTo(a, b, d, e, x, y);
    if (closed) ctx.closePath();
  }
}
/** `draw` dans le repère `m` du carré. */
function within(ctx: CanvasRenderingContext2D, m: Matrix, draw: () => void): void {
  ctx.save();
  ctx.transform(m[0], m[1], m[2], m[3], m[4], m[5]);
  draw();
  ctx.restore();
}
function line(ctx: CanvasRenderingContext2D, color: string, width: number): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.setLineDash([]);
  ctx.stroke();
}
function shapes(ctx: CanvasRenderingContext2D, [texts, at]: Placed, fill: string, ink: string, width: number): void {
  within(ctx, at, () => {
    trace(ctx, texts);
    ctx.fillStyle = fill;
    ctx.fill("evenodd");
    line(ctx, ink, width);
  });
}
/** Tranche du 20 centimes, la « fleur espagnole » : un cercle à sept creux à intervalles égaux. */
const FLOWER_STEPS = 24;
function flower(cx: number, cy: number, r: number): [number, number][] {
  const step = 360 / (7 * FLOWER_STEPS);
  return Array.from({ length: 7 * FLOWER_STEPS }, (_, i) => {
    const fromNotch = ((i % FLOWER_STEPS) - FLOWER_STEPS / 2) * step;
    const k = r * (1 - 0.035 * Math.exp(-((fromNotch / 5) ** 2)));
    const a = ((i - FLOWER_STEPS / 2) * step - 25 - 90) * (Math.PI / 180);
    return [cx + k * Math.cos(a), cy + k * Math.sin(a)];
  });
}
function disc(ctx: CanvasRenderingContext2D, r: number, notched: boolean): void {
  ctx.beginPath();
  if (!notched) return ctx.ellipse(SIDE / 2, SIDE / 2, r, r, 0, 0, 2 * Math.PI);
  flower(SIDE / 2, SIDE / 2, r).forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
}
const STAR_R = 10.5;
function paintCoin(ctx: CanvasRenderingContext2D, art: CoinArt, cents: number): void {
  const rim = metalOf(cents);
  const face = art.core === undefined ? rim : coreOf(cents);
  const notched = art.flower === true;
  disc(ctx, SIDE / 2, notched);
  ctx.fillStyle = rim.high;
  ctx.fill();
  line(ctx, rim.land, 4);
  disc(ctx, RIM, notched);
  ctx.fillStyle = rim.base;
  ctx.fill();
  line(ctx, rim.ink, 5);
  if (art.core !== undefined) {
    const [x, y, r] = art.core;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r, 0, 0, 2 * Math.PI);
    ctx.fillStyle = face.base;
    ctx.fill();
    line(ctx, rim.ink, 5);
  }
  const [marks, at] = art.marks;
  within(ctx, at, () => {
    ctx.beginPath();
    for (const [x0, y0, x1, y1] of marks.lines) {
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
    }
    line(ctx, face.ink, 3.6);
  });
  if (art.map !== undefined) {
    const map = art.map;
    ctx.save();
    if (art.cut !== undefined) {
      ctx.beginPath();
      ctx.rect(0, 0, art.cut, SIDE);
      ctx.clip();
    }
    shapes(ctx, map, face.land, face.ink, 2);
    ctx.restore();
  }
  if (art.globe !== undefined) {
    const { land, lines, circle: [x, y, r], at: place } = art.globe;
    within(ctx, place, () => {
      ctx.beginPath();
      ctx.ellipse(x, y, r, r, 0, 0, 2 * Math.PI);
      ctx.fillStyle = face.high;
      ctx.fill();
      line(ctx, face.ink, 3);
      trace(ctx, land);
      ctx.fillStyle = face.land;
      ctx.fill();
      trace(ctx, lines, false);
      line(ctx, face.ink, 1.8);
    });
  }
  within(ctx, at, () => {
    ctx.beginPath();
    for (const [x, y] of marks.stars) {
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? STAR_R : STAR_R * 0.42;
        const a = (i * Math.PI) / 5;
        if (i === 0) ctx.moveTo(x, y - r);
        else ctx.lineTo(x + r * Math.sin(a), y - r * Math.cos(a));
      }
      ctx.closePath();
    }
    ctx.fillStyle = face.high;
    ctx.fill();
    line(ctx, face.ink, 2.4);
  });
  within(ctx, art.initials, () => {
    trace(ctx, marks.initials, false);
    line(ctx, face.ink, 2.4);
  });
  shapes(ctx, art.words, face.ink, face.ink, 0.6);
  for (const d of art.digits) shapes(ctx, d, face.high, face.ink, 6);
}

/** Image d'un billet, demandée par sa clé (`noteKey`) ; null : pas encore lue. */
export type NoteSource = (key: string) => CanvasImageSource | null;
/** Visage de `mark` ; null : aucun dessin officiel connu, ou billet pas encore lu (dessin schématique). */
export function moneyFace(mark: MoneyMark, note: NoteSource): ReliefFace | null {
  if (mark.kind === "note") {
    const bmp = note(mark.key);
    return bmp === null ? null : { key: mark.key, edge: false, paint: (ctx, s) => ctx.drawImage(bmp, 0, 0, s.w, s.h) };
  }
  const art = mark.currency === "EUR" ? EURO_COINS.get(mark.value) : undefined;
  if (art === undefined) return null;
  return {
    key: mark.key,
    edge: true,
    ...(art.flower === true ? { outline: (s: ShapeData) => flower(s.w / 2, s.h / 2, s.w / 2) } : {}),
    paint: (ctx: CanvasRenderingContext2D, s: ShapeData) => within(ctx, [s.w / SIDE, 0, 0, s.h / SIDE, 0, 0], () => paintCoin(ctx, art, mark.value)),
  };
}
