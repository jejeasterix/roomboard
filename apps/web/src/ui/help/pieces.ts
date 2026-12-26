// OT75 : les pièces des dessins de l'Aide. Une seule main, un seul stylet, une seule flèche : tous les dessins ont le même style.
// Un dessin est une donnée, comme une icône d'`ICONS` ; ses couleurs viennent des classes de `help.css` (jetons de la charte).
import { ICONS } from "../icons";

export type Attrs = Readonly<Record<string, string | number>>;
export type Mark = readonly [tag: string, attrs: Attrs, inside?: readonly Mark[] | string];
export type Picture = readonly Mark[];

/** Taille d'un dessin ; tous les dessins ont la même. */
export const WIDE = 176;
export const HIGH = 104;

const r1 = (n: number): number => Math.round(n * 10) / 10;
export const path = (kind: string, d: string): Mark => ["path", { class: kind, d }];
export const box = (kind: string, x: number, y: number, width: number, height: number, rx = 3): Mark => ["rect", { class: kind, x, y, width, height, rx }];
export const disc = (kind: string, cx: number, cy: number, r: number): Mark => ["circle", { class: kind, cx, cy, r }];
export const word = (x: number, y: number, text: string, kind = "w"): Mark => ["text", { class: kind, x, y }, text];
/** Des marques tournées de `deg` autour d'un point. */
export const turned = (deg: number, cx: number, cy: number, ...inside: Mark[]): Mark => ["g", { transform: `rotate(${deg} ${cx} ${cy})` }, inside];
export const moved = (x: number, y: number, ...inside: Mark[]): Mark => ["g", { transform: `translate(${x} ${y})` }, inside];
/** L'icône d'un bouton de l'application, la même que dans sa barre. */
export const icon = (name: string, x: number, y: number, size = 16, kind = "i"): Mark => ["g", { class: kind, transform: `translate(${x} ${y}) scale(${r1((size / 24) * 100) / 100})` }, ICONS[name]!.map(([tag, attrs]): Mark => [tag, attrs])];

/** Contour puis remplissage : des traits larges qui se fondent en une seule silhouette. */
const flesh = (fingers: string, palm: string, lines = ""): Mark[] => [path("ho", fingers), path("po", palm), path("hf", fingers), path("pf", palm), ...(lines === "" ? [] : [path("hl", lines)])];
/** Un doigt posé en (x, y) ; la main vient du bas à droite. */
export const finger = (x: number, y: number, deg = -28): Mark => ["g", { transform: `translate(${x} ${y}) rotate(${deg}) scale(0.84)` }, flesh("M0 0V26M9 20V30M17 23V32M24 27V34M-10 26L0 38", "M8 40L16 41M13 44L15 150", "M4.6 19V28M13 22V29M20.6 25V31")];
/** Deux doigts de la même main, posés en a et en b ; paume en p. */
export const two = (ax: number, ay: number, bx: number, by: number, px: number, py: number): Mark => ["g", {}, flesh(`M${ax} ${ay}Q${r1((ax + px) / 2 - 2)} ${r1((ay + py) / 2)} ${px - 2} ${py + 4}M${bx} ${by}Q${r1((bx + px) / 2)} ${r1((by + py) / 2 - 5)} ${px - 5} ${py + 4}M${px + 9} ${py - 3}V${py + 8}M${px + 16} ${py + 1}V${py + 10}`, `M${px + 1} ${py + 13}H${px + 9}M${px + 6} ${py + 20}L${px + 12} ${py + 90}`, `M${px + 4.6} ${py - 3}V${py + 5}M${px + 12.6} ${py}V${py + 7}`)];
/** La main à plat, paume en (x, y). */
export const flat = (x: number, y: number, deg = -24): Mark => ["g", { transform: `translate(${x} ${y}) rotate(${deg})` }, flesh("M-12 -6L-17 -29M-4 -8L-5 -37M5 -8L8 -36M13 -4L20 -27M-12 8L-29 -5", "M-3 2L6 3M-1 9L4 9M3 12L5 80")];
export const stylus = (x: number, y: number, deg = 38): Mark => ["g", { transform: `translate(${x} ${y}) rotate(${deg})` }, [path("pen", "M0 0L-5.5 -13V-62H5.5V-13Z"), path("solid", "M0 0L-2.4 -6H2.4Z"), path("band", "M-4.5 -22H4.5V-28H-4.5Z")]];

/** Le mouvement : flèche violette de (x1, y1) à (x2, y2), courbée de `bend`. */
export function arrow(x1: number, y1: number, x2: number, y2: number, bend = 0): Mark {
  const len = Math.hypot(x2 - x1, y2 - y1);
  const cx = (x1 + x2) / 2 - ((y2 - y1) / len) * bend;
  const cy = (y1 + y2) / 2 + ((x2 - x1) / len) * bend;
  const t = Math.hypot(x2 - cx, y2 - cy);
  const ux = (x2 - cx) / t;
  const uy = (y2 - cy) / t;
  const back = (k: number, side: number): string => `${r1(x2 - ux * k - uy * side)} ${r1(y2 - uy * k + ux * side)}`;
  const line = `M${r1(x1)} ${r1(y1)}Q${r1(cx)} ${r1(cy)} ${back(7, 0)}`;
  return ["g", {}, [path("mw", line), path("mw", `M${r1(x2)} ${r1(y2)}L${back(11, 6)}L${back(11, -6)}Z`), path("mv", line), path("mh", `M${r1(x2)} ${r1(y2)}L${back(11, 6)}L${back(11, -6)}Z`)]];
}
/** Deux flèches opposées, de part et d'autre d'un point. */
export const both = (x: number, y: number, dx: number, dy: number, gap = 6): Mark[] => {
  const n = Math.hypot(dx, dy);
  const gx = (dx / n) * gap;
  const gy = (dy / n) * gap;
  return [arrow(x + gx, y + gy, x + dx, y + dy), arrow(x - gx, y - gy, x - dx, y - dy)];
};

const badge = (x: number, y: number, ...inside: Mark[]): Mark[] => [disc("badge", x, y, 10), ...inside];
/** Un doigt qui touche : l'onde sous le bout du doigt. */
export const tap = (x: number, y: number, deg?: number): Mark[] => [disc("wave", x, y, 15), disc("wave", x, y, 10), finger(x, y, deg)];
/** Toucher deux fois. */
export const twice = (x: number, y: number): Mark[] => [...tap(x, y), ...badge(x - 19, y - 13, word(x - 19, y - 9, "×2", "wb"))];
/** Appui long : une montre à côté du doigt. */
export const long = (x: number, y: number): Mark[] => [...tap(x, y), ...badge(x - 19, y - 13, path("bl", `M${x - 19} ${y - 19}V${y - 13}H${x - 14.5}`))];
/** Un doigt qui glisse de (x1, y1) à (x2, y2) : il est montré à l'arrivée. */
export const drag = (x1: number, y1: number, x2: number, y2: number, bend = 0): Mark[] => {
  const n = Math.hypot(x2 - x1, y2 - y1);
  return [disc("from", x1, y1, 5), finger(x2, y2), arrow(x1, y1, x2 - ((x2 - x1) / n) * 9, y2 - ((y2 - y1) / n) * 9, bend)];
};

/** Entre un avant et un après. */
export const arrowOn = (x = 88, y = 52): Mark => path("then", `M${x - 7} ${y}H${x + 6}M${x + 1} ${y - 6}L${x + 7} ${y}L${x + 1} ${y + 6}`);
/** Entre un avant et un après, le bouton à toucher. */
export const via = (name: string, x = 88, y = 56): Mark[] => [...button(x - 14, y - 40, 28, { icon: name }), arrowOn(x, y)];
/** Le cadre d'un élément choisi, avec ses huit carrés et sa poignée ronde. */
export const chosen = (x: number, y: number, w: number, h: number, round = true): Mark[] => {
  const at: Mark[] = [];
  for (const i of [0, 1, 2]) for (const j of [0, 1, 2]) if (i !== 1 || j !== 1) at.push(box("grab", x + (w * i) / 2 - 3, y + (h * j) / 2 - 3, 6, 6, 0.5));
  return [box("pick", x, y, w, h, 0), ...at, ...(round ? knob(x + w + 10, y + h + 10) : [])];
};
/** La poignée ronde qui tourne. */
export const knob = (x: number, y: number): Mark[] => [disc("grab", x, y, 6.5), path("kl", `M${x + 2.6} ${y - 1.6}A3 3 0 1 0 ${x + 2.8} ${y + 1.2}M${x + 3} ${y - 4}V${y - 1.4}H${x + 0.4}`)];
/** Un bouton de l'application : icône, ou mot, ou les deux. */
export const button = (x: number, y: number, w: number, look: { readonly icon?: string; readonly text?: string; readonly on?: boolean; readonly main?: boolean }): Mark[] => {
  const h = 24;
  const kind = look.main === true ? "bm" : look.on === true ? "bo" : "b";
  const ix = look.text === undefined ? x + w / 2 - 8 : x + 6;
  return [
    box(kind, x, y, w, h, 6),
    ...(look.icon === undefined ? [] : [icon(look.icon, ix, y + 4, 16, look.main === true ? "iw" : "i")]),
    ...(look.text === undefined ? [] : [word(look.icon === undefined ? x + w / 2 : x + w / 2 + 10, y + 16, look.text, look.main === true ? "wb" : "w")]),
  ];
};
/** Une fenêtre de l'application : barre du haut et croix. */
export const pane = (x: number, y: number, w: number, h: number, title = ""): Mark[] => [
  box("win", x, y, w, h, 6),
  path("thin", `M${x} ${y + 16}H${x + w}`),
  path("ln", `M${x + w - 12} ${y + 5}L${x + w - 6} ${y + 11}M${x + w - 6} ${y + 5}L${x + w - 12} ${y + 11}`),
  ...(title === "" ? [] : [["text", { class: "ws", x: x + 7, y: y + 12 }, title] as Mark]),
];
/** Un quadrillage de `cols` × `rows` cases de `s`. */
export const cells = (x: number, y: number, cols: number, rows: number, s: number, kind = "thin"): Mark => {
  let d = "";
  for (let i = 0; i <= cols; i++) d += `M${x + i * s} ${y}V${y + rows * s}`;
  for (let j = 0; j <= rows; j++) d += `M${x} ${y + j * s}H${x + cols * s}`;
  return path(kind, d);
};
/** Une réglette et son bouton rond, à `at` de 0 à 1. */
export const slider = (x: number, y: number, w: number, at: number): Mark[] => [path("track", `M${x} ${y}H${x + w}`), path("trackOn", `M${x} ${y}H${x + w * at}`), disc("dot", x + w * at, y, 6)];
/** Part `i` d'un disque coupé en `n`. */
export const wedge = (kind: string, cx: number, cy: number, r: number, i: number, n: number, out = 0): Mark => {
  const a = (k: number): readonly [number, number] => { const t = (k / n) * 2 * Math.PI - Math.PI / 2; return [Math.cos(t), Math.sin(t)]; };
  const [mx, my] = a(i + 0.5);
  const [ox, oy] = [cx + mx * out, cy + my * out];
  const [x1, y1] = a(i);
  const [x2, y2] = a(i + 1);
  return path(kind, `M${r1(ox)} ${r1(oy)}L${r1(ox + x1 * r)} ${r1(oy + y1 * r)}A${r} ${r} 0 0 1 ${r1(ox + x2 * r)} ${r1(oy + y2 * r)}Z`);
};
