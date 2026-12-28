/**
 * OT93 : dessin simplifié d'une pièce ou d'un billet, propre à RoomBoard : la valeur en grand, la monnaie en lettres, le métal ou
 * la teinte dominante, le contour (sept ou douze côtés) et le trou. Aucun élément d'un vrai dessin : ni portrait, ni monument, ni
 * emblème, ni signature, ni texte officiel ; chaque billet dit « pour jouer ». Aplats, traits et texte : le PDF reçoit le même.
 */
import type { ShapeData } from "../../core/api";
import type { Pt } from "../../core/shapes";
import type { CoinLook, MoneyValue } from "../maths/currencies";
import { textFont } from "../text-layout";
import { METALS } from "./metals";
import type { ReliefFace } from "./relief";

/** Côté du carré où se dessine une pièce ; listel et cœur d'un autre métal (rayons). */
const SIDE = 1000;
const RIM = 462;
const CORE = 400;

/** Contour de rayon `r` centré en (cx, cy) ; sept côtés : arcs de largeur constante, comme les pièces de 20 et 50 pence. */
function sided(sides: 7 | 12, cx: number, cy: number, r: number): Pt[] {
  const corner = (i: number): Pt => {
    const a = (2 * Math.PI * i) / sides - Math.PI / 2 + (sides === 12 ? Math.PI / 12 : 0);
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  };
  const corners = Array.from({ length: sides }, (_, i) => corner(i));
  if (sides === 12) return corners;
  const STEPS = 6;
  return corners.flatMap((p, i) => {
    const q = corner(i + 1);
    const [ox, oy] = corner(i + 4); // sommet opposé : centre de l'arc
    const R = Math.hypot(p[0] - ox, p[1] - oy);
    return Array.from({ length: STEPS }, (_, k): Pt => {
      const [x, y] = [p[0] + ((q[0] - p[0]) * k) / STEPS - ox, p[1] + ((q[1] - p[1]) * k) / STEPS - oy];
      const l = Math.hypot(x, y);
      return [ox + (x * R) / l, oy + (y * R) / l];
    });
  });
}
const round = (cx: number, cy: number, r: number): Pt[] => Array.from({ length: 32 }, (_, i): Pt => [cx + r * Math.cos((i * Math.PI) / 16), cy + r * Math.sin((i * Math.PI) / 16)]);

/** `text` en gras, centré sur (cx, cy), à `size` au plus, réduit pour tenir dans `width`. */
function write(ctx: CanvasRenderingContext2D, text: string, cx: number, cy: number, size: number, width: number, color: string): void {
  const face = { bold: true };
  ctx.font = textFont(size, face);
  const full = ctx.measureText(text).width;
  const px = full > width ? (size * width) / full : size;
  ctx.font = textFont(px, face);
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = color;
  ctx.fillText(text, cx - Math.min(full, width) / 2, cy + 0.35 * px);
}
/** « 1 000 yens » : la valeur, la monnaie. */
function wordsOf(v: MoneyValue): readonly [amount: string, unit: string] {
  const cut = v.label.lastIndexOf(" ");
  return [v.label.slice(0, cut), v.label.slice(cut + 1)];
}

function paintCoin(ctx: CanvasRenderingContext2D, v: MoneyValue, look: CoinLook): void {
  const ring = METALS[look.metal];
  const core = METALS[look.core ?? look.metal];
  const c = SIDE / 2;
  const hole = look.hole === undefined ? 0 : (SIDE * look.hole) / v.mm[0] / 2;
  const disc = (r: number, fill: string, ink: string, width: number, plainRound = false): void => {
    ctx.beginPath();
    if (look.sides === undefined || plainRound) ctx.ellipse(c, c, r, r, 0, 0, 2 * Math.PI);
    else {
      sided(look.sides, c, c, r).forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.closePath();
    }
    if (hole > 0) {
      ctx.moveTo(c + hole, c);
      ctx.ellipse(c, c, hole, hole, 0, 0, 2 * Math.PI);
    }
    ctx.fillStyle = fill;
    ctx.fill("evenodd");
    ctx.setLineDash([]);
    ctx.lineJoin = "round";
    ctx.strokeStyle = ink;
    ctx.lineWidth = width;
    ctx.stroke();
  };
  disc(SIDE / 2, ring.high, ring.land, 6);
  disc(RIM, ring.base, ring.land, 8);
  if (look.core !== undefined) disc(CORE, core.base, ring.ink, 6, true);
  const [amount, unit] = wordsOf(v);
  if (hole > 0) {
    ctx.beginPath();
    ctx.ellipse(c, c, hole, hole, 0, 0, 2 * Math.PI);
    ctx.strokeStyle = ring.ink;
    ctx.lineWidth = 14;
    ctx.stroke();
    write(ctx, amount, c, 235, 310, 560, core.ink);
    write(ctx, unit, c, 765, 200, 560, core.ink);
  } else if (look.core !== undefined) {
    write(ctx, amount, c, 435, 400, 600, core.ink);
    write(ctx, unit, c, 700, 165, 580, core.ink);
  } else {
    write(ctx, amount, c, 390, 460, 740, core.ink);
    write(ctx, unit, c, 735, 240, 660, core.ink);
  }
}

const NOTE_INK = "#1e1e1e";
/** Bande de la teinte foncée à gauche, avec la valeur debout ; à droite, la valeur, la monnaie et « pour jouer ». */
function paintNote(ctx: CanvasRenderingContext2D, v: MoneyValue, { w, h }: ShapeData): void {
  const accent = v.accent ?? NOTE_INK;
  const band = 0.18 * w;
  const [amount, unit] = wordsOf(v);
  ctx.fillStyle = v.fill;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, band, h);
  ctx.fillRect(w - 0.03 * w, 0, 0.03 * w, h);
  ctx.save();
  ctx.transform(0, -1, 1, 0, band / 2, h / 2);
  write(ctx, amount, 0, 0, 0.6 * band, 0.86 * h, "#ffffff");
  ctx.restore();
  const cx = (band + 0.97 * w) / 2;
  const room = 0.72 * w;
  write(ctx, amount, cx, 0.31 * h, 0.52 * h, room, NOTE_INK);
  write(ctx, unit, cx, 0.65 * h, 0.21 * h, room, accent);
  write(ctx, "pour jouer", cx, 0.87 * h, 0.14 * h, room, NOTE_INK);
}

export function plainFace(v: MoneyValue): ReliefFace {
  const look = v.look;
  if (look === undefined) return { key: v.mark, edge: true, paint: (ctx, s) => paintNote(ctx, v, s) };
  const { sides, hole } = look;
  return {
    key: v.mark,
    edge: true,
    ...(sides === undefined ? {} : { outline: (s: ShapeData) => sided(sides, s.w / 2, s.h / 2, s.w / 2) }),
    ...(hole === undefined ? {} : { hole: (s: ShapeData) => round(s.w / 2, s.h / 2, (s.w * hole) / v.mm[0] / 2) }),
    paint(ctx, s) {
      ctx.save();
      ctx.transform(s.w / SIDE, 0, 0, s.h / SIDE, 0, 0);
      paintCoin(ctx, v, look);
      ctx.restore();
    },
  };
}
