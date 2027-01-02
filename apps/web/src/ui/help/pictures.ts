// OT75 : le dessin de chaque geste de l'Aide, par l'`id` du geste (`shortcuts.ts`). Chaque dessin a été essayé dans
// l'application avant d'être fait. Un geste sans dessin est dans `NO_PICTURE`, avec sa raison ; `pictures.test.ts` le vérifie.
import { arrow, both, box, button, cells, chosen, disc, drag, finger, flat, icon, knob, long, moved, pane, path, slider, stylus, tap, arrowOn, turned, twice, two, via, wedge, word, type Mark, type Picture } from "./pieces";

/* Objets repris par plusieurs dessins. */
const page = (x = 8, y = 8, w = 160, h = 88): Mark => box("win", x, y, w, h, 4);
const handle = (x: number, y: number): Mark => ["g", {}, [0, 1].flatMap((i) => [0, 1, 2].map((j): Mark => disc("solid", x + i * 5, y + j * 5, 1.6)))];
const cube = (x: number, y: number, s: number): Mark[] => {
  const d = s * 0.32;
  return [
    path("obj", `M${x} ${y}H${x + s}V${y + s}H${x}Z`),
    path("obj2", `M${x} ${y}L${x + d} ${y - d}H${x + s + d}L${x + s} ${y}Z`),
    path("obj3", `M${x + s} ${y}L${x + s + d} ${y - d}V${y + s - d}L${x + s} ${y + s}Z`),
  ];
};
const ruler = (x: number, y: number, w: number): Mark[] => {
  let d = "";
  for (let i = 8; i < w - 4; i += 8) d += `M${x + i} ${y}v${i % 40 === 8 ? 9 : 5}`;
  return [box("obj", x, y, w, 24, 3), path("thin2", d)];
};
const axis = (y: number, from: number, step: number, count: number, x0 = 14): Mark[] => {
  let d = `M${x0} ${y}H${x0 + step * (count - 1) + 12}`;
  for (let i = 0; i < count; i++) d += `M${x0 + i * step} ${y - 5}V${y + 5}`;
  return [path("ln", d), ...Array.from({ length: count }, (_, i): Mark => word(x0 + i * step, y + 18, String(from + i)))];
};
const nails = (x: number, y: number, cols: number, rows: number, s: number): Mark => ["g", {}, Array.from({ length: cols * rows }, (_, i): Mark => box("solid", x + (i % cols) * s - 1.8, y + Math.floor(i / cols) * s - 1.8, 3.6, 3.6, 0.5))];
const die = (x: number, y: number, s: number, dots: number, deg = 0): Mark => {
  const at: Record<number, ReadonlyArray<readonly [number, number]>> = { 1: [[0.5, 0.5]], 3: [[0.25, 0.25], [0.5, 0.5], [0.75, 0.75]], 5: [[0.27, 0.27], [0.73, 0.27], [0.5, 0.5], [0.27, 0.73], [0.73, 0.73]] };
  return turned(deg, x + s / 2, y + s / 2, box("wh", x, y, s, s, s / 5), ...at[dots]!.map(([a, b]) => disc("solid", x + a * s, y + b * s, s / 10)));
};
const fraction = (cx: number, cy: number, r: number, n: number, on: readonly number[]): Mark[] => Array.from({ length: n }, (_, i) => wedge(on.includes(i) ? "full" : "wh", cx, cy, r, i, n));
/** Le compas : pointe, mine, charnière au milieu, tête au-dessus. */
const compass = (px: number, hx: number, mx: number): Mark[] => [path("ln", `M${px} 92L${hx} 50L${mx} 92M${hx} 50V24`), ...[[px, 92], [mx, 92], [hx, 24], [hx, 50]].map(([x, y]) => disc("grab", x!, y!, 4.5))];
const letters = (x: number, y: number, w: number, lines: number): Mark => path("ink", Array.from({ length: lines }, (_, i) => `M${x} ${y + i * 9}H${x + (i === lines - 1 ? w * 0.6 : w)}`).join(""));
/** Une page web, un bloc ou une activité : bande (six points, titre) et contenu. */
const framed = (y = 14): Mark[] => [box("win", 20, y, 124, 22, 4), handle(28, y + 6), box("win", 20, y + 22, 124, 52, 2), letters(30, y + 34, 60, 3)];
const loupe = (cx: number, cy: number, r: number): Mark[] => [disc("ring", cx, cy, r)];
const grabMove = (x: number, y: number): Mark[] => [disc("dot", x, y, 9), icon("move", x - 6, y - 6, 12, "iw")];
const check = (x: number, y: number, on: boolean): Mark[] => [box(on ? "full" : "wh", x, y, 18, 18, 4), ...(on ? [path("tick", `M${x + 4} ${y + 9}L${x + 8} ${y + 13}L${x + 14} ${y + 5}`)] : [])];
const wheel = (cx: number, cy: number, r: number): Mark[] => [...Array.from({ length: 6 }, (_, i) => wedge(i % 2 === 0 ? "obj" : "full", cx, cy, r, i, 6)), path("solid", `M${cx - 5} ${cy - r - 7}H${cx + 5}L${cx} ${cy - r + 3}Z`)];
const sheetRow = (y: number, name: string, on = false): Mark[] => [box(on ? "bo" : "win", 18, y, 104, 20, 4), word(48, y + 14, name)];
const polygon = (kind: string, cx: number, cy: number, r: number, n: number, deg = 0): Mark => path(kind, `M${Array.from({ length: n }, (_, i) => { const t = (i / n) * 2 * Math.PI - Math.PI / 2 + (deg * Math.PI) / 180; return `${Math.round((cx + r * Math.cos(t)) * 10) / 10} ${Math.round((cy + r * Math.sin(t)) * 10) / 10}`; }).join("L")}Z`);
const calculator = (x: number, y: number): Mark[] => [
  ...pane(x, y, 76, 90),
  word(x + 58, y + 29, "12"),
  ...[..."789×456−123+"].flatMap((c, i) => [box("key", x + 6 + (i % 4) * 17, y + 35 + Math.floor(i / 4) * 18, 14, 14, 2), word(x + 13 + (i % 4) * 17, y + 46 + Math.floor(i / 4) * 18, c)]),
];
const bars = (x: number, y: number): Mark[] => [path("ln", `M${x} ${y - 46}V${y}H${x + 54}`), box("full", x + 6, y - 20, 11, 20, 0), box("full", x + 22, y - 38, 11, 38, 0), box("full", x + 38, y - 28, 11, 28, 0)];
const sheet = (x: number, y: number): Mark[] => [box("wh", x, y, 48, 42, 1), path("thin2", `M${x} ${y + 14}H${x + 48}M${x} ${y + 28}H${x + 48}M${x + 24} ${y}V${y + 42}`), word(x + 36, y + 11, "2"), word(x + 36, y + 25, "4"), word(x + 36, y + 39, "3")];
const net = (x: number, y: number, s: number): Mark => path("obj", `M${x + s} ${y}H${x + 2 * s}V${y + s}H${x + 4 * s}V${y + 2 * s}H${x + 2 * s}V${y + 3 * s}H${x + s}V${y + 2 * s}H${x}V${y + s}H${x + s}ZM${x + s} ${y + s}H${x + 2 * s}V${y + 2 * s}H${x + s}ZM${x + 3 * s} ${y + s}V${y + 2 * s}`);
const burst = (x: number, y: number, s: number, gap: number): Mark[] => [
  path("obj", `M${x} ${y}H${x + s}V${y + s}H${x}Z`),
  path("obj2", `M${x + gap * 0.3} ${y - gap}l${s * 0.32} ${-s * 0.32}h${s}l${-s * 0.32} ${s * 0.32}Z`),
  path("obj3", `M${x + s + gap} ${y - gap * 0.3}l${s * 0.32} ${-s * 0.32}v${s}l${-s * 0.32} ${s * 0.32}Z`),
];
const frameOf = (x: number, y: number, w: number, h: number, name: string): Mark[] => [["text", { class: "ws", x, y: y - 4 }, name], box("frame", x, y, w, h, 0)];

export const PICTURES: Readonly<Record<string, Picture>> = Object.freeze({
  // Gestes de base
  "first-draw": [box("obj", 32, 18, 78, 46), ...drag(32, 18, 110, 64)],
  "first-ink": [path("ink", "M16 66C28 26 40 26 44 52S62 80 70 48S86 30 98 46"), stylus(98, 46)],
  "first-erase": [path("ink", "M14 38H62M112 38H160"), path("ghost", "M62 38H112"), ...tap(86, 38), ...both(86, 18, 26, 0, 4)],
  "first-palm": [path("ink", "M10 30H46M10 50H40M136 30H166"), path("ghost", "M46 30H136M40 50H130"), disc("wave", 88, 52, 30), flat(88, 52), arrow(56, 86, 26, 86), arrow(130, 86, 160, 86)],
  "first-fill": [disc("wh", 40, 46, 26), arrowOn(82, 46), disc("full", 126, 46, 26), ...tap(40, 46)],
  "first-write": [box("ghost", 16, 26, 62, 34, 2), arrowOn(96, 43), word(136, 50, "Bonjour", "wl"), path("ln", "M24 34V52"), ...tap(46, 43)],
  "first-pick": [box("obj", 14, 26, 50, 38), arrowOn(84, 45), box("obj", 104, 26, 50, 38), ...chosen(104, 26, 50, 38), ...tap(38, 46)],
  "first-move": [box("ghost", 14, 14, 50, 36), box("obj", 92, 38, 50, 36), ...drag(40, 30, 116, 54)],
  "first-size": [box("obj", 26, 14, 84, 52), box("ghost", 26, 14, 48, 32), ...chosen(26, 14, 84, 52, false), ...drag(74, 46, 110, 66)],
  "first-turn": [box("ghost", 40, 32, 48, 32), turned(-48, 64, 48, box("obj", 40, 32, 48, 32), ...knob(98, 74)), disc("from", 98, 74, 5), finger(104, 42), arrow(101, 68, 108, 52, 4)],
  "first-many": [box("obj", 34, 24, 30, 24), disc("obj", 92, 46, 14), box("lasso", 18, 12, 98, 60, 0), ...drag(18, 12, 116, 72)],
  // Deux doigts
  "two-fingers-select": [box("ghost", 52, 28, 52, 34), turned(-18, 80, 44, box("obj", 42, 18, 76, 52)), two(104, 24, 60, 48, 98, 74), arrow(124, 20, 140, 6), arrow(40, 66, 26, 82), arrow(146, 50, 136, 22, 5)],
  "two-fingers-hand": [box("ghost", 8, 22, 88, 54, 3), box("win", 44, 10, 116, 68, 3), box("obj", 134, 18, 18, 16), two(102, 30, 74, 44, 98, 72), arrow(18, 50, 44, 40)],
  // Grille
  align: [cells(8, 8, 10, 5, 16, "faint"), box("obj", 20, 24, 40, 32), box("ghost", 100, 50, 40, 32), box("obj", 100, 24, 40, 32), path("guide", "M10 24H166"), finger(120, 44), arrow(88, 74, 88, 38)],
  "fill-cells": [box("full", 24, 24, 48, 16, 0), box("full", 56, 40, 32, 16, 0), cells(8, 8, 10, 5, 16), ...drag(32, 32, 80, 48, -14)],
  "drag-copy": [box("obj", 14, 22, 46, 34), box("obj", 100, 34, 46, 34), ...badgeLong(24, 18), ...drag(38, 40, 122, 52), disc("badge", 146, 34, 9), path("bl", "M141 34H151M146 29V39")],
  mirror: [cells(8, 8, 10, 5, 16, "faint"), path("guide", "M88 6V98"), path("obj", "M24 56L72 56L72 24Z"), path("obj", "M152 56L104 56L104 24Z"), ...tap(88, 64)],
  hide: [box("obj", 14, 44, 44, 34), ...button(22, 8, 28, { icon: "eye-off" }), arrowOn(94, 60), box("pick", 116, 44, 44, 34, 0), ...tap(42, 32)],
  point: [cells(8, 8, 10, 5, 16), ...tap(72, 40), disc("solid", 72, 40, 4.5), word(60, 34, "A", "wl")],
  "grid-zone": [box("win", 24, 14, 96, 64, 0), cells(24, 14, 6, 4, 16), ...drag(24, 14, 120, 78)],
  "grid-zone-pattern": [cells(12, 20, 3, 3, 14), cells(66, 20, 6, 6, 7), box("bo", 62, 16, 50, 50, 4), cells(66, 20, 6, 6, 7), nails(126, 24, 4, 4, 11), ...tap(88, 42)],
  // Instruments
  move: [...ghostly(ruler(12, 14, 110)), ...ruler(40, 44, 110), ...drag(66, 26, 94, 56)],
  turn: [...ghostly(ruler(20, 62, 116)), turned(-24, 26, 74, ...ruler(20, 62, 116), ...knob(122, 74)), finger(114, 35), arrow(134, 74, 128, 44, 6)],
  stretch: [...ruler(12, 30, 128), path("ghost", "M92 22V62"), ...drag(92, 42, 140, 42)],
  radius: [...ghostly(compass(24, 44, 64)), ...compass(24, 68, 112), finger(68, 50, -82), arrow(74, 92, 102, 92)],
  mark: [path("obj", "M18 78A62 62 0 0 1 142 78Z"), path("thin2", "M18 78h8M36 34l6 6M80 16v9M124 34l-6 6M142 78h-8"), path("guide", "M80 78L120 44"), disc("grab", 120, 44, 6.5), word(98, 72, "40°"), finger(120, 44), arrow(152, 74, 140, 38, 6)],
  trace: [...ruler(12, 48, 146), path("ink", "M22 45H112"), stylus(112, 45), arrow(26, 34, 78, 34)],
  next: [...ruler(8, 22, 80), path("obj", "M98 94H160V38Z"), box("win", 98, 6, 70, 24, 6), icon("pen-line", 104, 10), icon("rotate-ccw", 125, 10), icon("close", 146, 10), ...tap(142, 74)],
  bar: [...ruler(16, 56, 130), box("win", 40, 14, 92, 28, 6), icon("pen-line", 50, 20), icon("rotate-ccw", 78, 20), icon("close", 106, 20), ...tap(60, 70)],
  // Maths
  superscript: [...button(16, 8, 34, { text: "x²" }), box("mark", 35, 52, 13, 22, 2), word(34, 70, "52", "wx"), arrowOn(92, 62), word(132, 70, "5²", "wx"), ...tap(42, 32)],
  subscript: [...button(16, 8, 34, { text: "x₂" }), box("mark", 35, 52, 13, 22, 2), word(34, 70, "u1", "wx"), arrowOn(92, 62), word(132, 70, "u₁", "wx"), ...tap(42, 32)],
  symbol: [box("win", 12, 8, 124, 28, 6), ...["√", "π", "≤", "×", "÷"].map((c, i) => word(26 + i * 24, 28, c, "wl")), box("ghost", 12, 52, 52, 32, 2), word(38, 74, "2 × π", "wl"), ...tap(56, 36)],
  calculate: [...pane(10, 8, 68, 86), word(44, 44, "7 + 5", "wl"), ...button(18, 58, 52, { text: "=", main: true }), arrowOn(98, 50), ...pane(114, 8, 54, 86), word(141, 44, "12", "wx"), ...tap(56, 82)],
  "calculator-keys": [...calculator(40, 6), ...tap(70, 60)],
  "place-calculation": [...calculator(92, 8), word(40, 38, "7 + 5 = 12"), finger(56, 44), arrow(146, 32, 78, 34, 12)],
  "move-calculator": [...pane(14, 26, 56, 62), ...pane(78, 12, 56, 62), ...drag(36, 34, 100, 20)],
  polygon: [polygon("obj", 70, 42, 34, 5), path("side", "M50 69.5H90"), ...drag(50, 69.5, 90, 69.5)],
  "polygon-sides": [polygon("obj", 30, 36, 22, 3), arrowOn(66, 36), polygon("obj", 102, 36, 24, 6), ...button(28, 70, 84, {}), word(42, 87, "−", "wl"), word(70, 87, "6", "wl"), word(98, 87, "+", "wl"), ...tap(106, 90)],
  "polygon-edit": [path("obj", "M83.5 16L126 34L110 63L58 63L41 34Z"), polygon("ghost", 66, 42, 26, 5), ...chosen(41, 16, 85, 47, false), ...drag(91, 40, 126, 40)],
  "turn-angle": [box("ghost", 40, 14, 48, 32), turned(45, 64, 30, box("obj", 40, 14, 48, 32), ...knob(98, 56)), disc("from", 98, 56, 5), finger(70, 72), arrow(95, 64, 80, 74, -3), box("badge", 116, 14, 44, 20, 10), word(138, 28, "45°", "wb")],
  angles: [polygon("obj", 52, 58, 38, 3), word(52, 42, "60°"), word(36, 72, "60°"), word(68, 72, "60°"), ...button(112, 14, 32, { icon: "protractor", on: true }), ...tap(136, 38)],
  "rotation-center": [disc("cross", 34, 64, 8), path("side", "M34 59V69M29 64H39"), box("ghost", 70, 50, 42, 28), turned(-40, 34, 64, box("obj", 70, 50, 42, 28), ...knob(122, 88)), disc("from", 122, 88, 5), finger(117, 26), arrow(128, 79, 126, 42, 5)],
  "keep-original": [disc("cross", 34, 68, 8), path("side", "M34 63V73M29 68H39"), box("obj", 70, 56, 42, 28), turned(-44, 34, 68, box("obj", 70, 56, 42, 28), ...knob(122, 94)), disc("from", 122, 94, 5), finger(115, 25), arrow(127, 85, 125, 43, 5)],
  geoboard: [page(), nails(24, 20, 8, 4, 18)],
  elastic: [nails(18, 16, 8, 4, 20), path("band2", "M38 56L58 16L98 36L78 76Z"), ...tap(98, 36), disc("dot", 38, 56, 4), disc("dot", 58, 16, 4)],
  "times-table": [box("win", 20, 10, 112, 80, 0), cells(20, 10, 7, 5, 16), ...["×", "1", "2", "3", "4", "5", "6"].map((t, i) => word(28 + i * 16, 22, t)), ...["1", "2", "3", "4"].map((t, i) => word(28, 38 + i * 16, t)), ...Array.from({ length: 24 }, (_, i) => word(44 + (i % 6) * 16, 37 + Math.floor(i / 6) * 16, String(((i % 6) + 1) * (Math.floor(i / 6) + 1)), "wn")), ...tap(138, 70)],
  "times-table-cell": [...sixes(12, 26, false), arrowOn(92, 46), ...sixes(110, 26, true), ...tap(62, 62)],
  "number-line": [...axis(54, 0, 22, 7), ...tap(102, 50)],
  "number-line-point": [...axis(66, 0, 22, 3, 12), arrowOn(82, 56), ...axis(66, 0, 22, 3, 108), disc("dot", 130, 66, 5), word(130, 52, "A", "wl"), ...tap(34, 54)],
  "number-line-bond": [...axis(72, 2, 26, 6), word(77, 28, "+3", "wl"), disc("from", 40, 70, 5), finger(119, 72), arrow(41, 63, 112, 62, -52)],
  "number-line-number": [...axis(30, 4, 24, 3, 12).filter((_, i) => i !== 2), box("ghost", 26, 36, 20, 16, 2), arrowOn(82, 34), ...axis(30, 4, 24, 3, 108), ...tap(38, 48)],
  fractions: [...fraction(44, 46, 30, 4, []), box("wh", 92, 30, 72, 28, 0), path("ln", "M110 30V58M128 30V58M146 30V58"), ...tap(44, 46)],
  "fractions-color": [...fraction(38, 46, 30, 4, []), arrowOn(86, 40), ...fraction(126, 46, 30, 4, [0]), word(166, 40, "1"), word(166, 56, "4"), path("ln", "M161 44H171"), ...tap(48, 36)],
  "base-ten": [box("obj", 12, 44, 8, 8, 0), box("obj", 36, 12, 8, 80, 0), cells(36, 12, 1, 10, 8, "thin2"), box("obj", 60, 12, 80, 80, 0), cells(60, 12, 10, 10, 8, "thin2"), ...tap(100, 52)],
  "base-ten-break": [box("obj", 14, 12, 8, 80, 0), cells(14, 12, 1, 10, 8, "thin2"), ...button(38, 12, 32, { icon: "scissors" }), arrowOn(100, 50), ...Array.from({ length: 10 }, (_, i) => box("obj", 128 + (i % 2) * 18, 14 + Math.floor(i / 2) * 17, 8, 8, 0)), ...tap(60, 36)],
  money: [disc("coin", 40, 44, 24), disc("wh", 40, 44, 17), word(40, 50, "1 €", "wl"), box("coin", 88, 24, 76, 40, 0), word(108, 39, "10 €", "wl"), turned(-24, 126, 46, word(126, 51, "specimen")), ...tap(50, 64)],
  "money-currency": [box("win", 12, 8, 58, 84, 6), ...["€", "£", "$"].map((c, i) => word(41, 28 + i * 25, c, "wl")), path("thin", "M12 36H70M12 61H70"), box("pick", 14, 38, 54, 21, 3), arrowOn(92, 50), box("coin", 110, 30, 58, 38, 0), word(139, 47, "20", "wl"), word(139, 61, "livres"), ...tap(60, 50)],
  "money-print": [box("ghost", 14, 32, 60, 32, 0), word(44, 53, "10 €", "wl"), arrowOn(92, 48), page(112, 8, 50, 84), box("coin", 120, 18, 34, 18, 0), word(137, 31, "10 €")],
  "maths-stock": [box("ghost", 14, 22, 34, 34), box("obj", 14, 22, 34, 34), box("obj", 74, 12, 34, 34), box("obj", 116, 44, 34, 34), ...drag(31, 39, 132, 60, 10)],
  "two-fingers-fractions": [disc("ghost", 40, 42, 24), ...fraction(94, 42, 34, 4, [0, 1]), two(106, 22, 76, 46, 104, 72), arrow(126, 18, 142, 4), arrow(60, 66, 44, 82)],
  "two-fingers-line": [...axis(40, 0, 26, 6), two(114, 38, 66, 38, 92, 74), arrow(124, 20, 150, 20), arrow(56, 20, 30, 20)],
  "two-fingers-blocks": [box("ghost", 14, 10, 50, 50, 0), box("obj", 82, 14, 60, 60, 0), cells(82, 14, 6, 6, 10, "thin2"), two(120, 26, 94, 44, 116, 74), arrow(50, 34, 82, 40)],
  solids: [...cube(16, 34, 28), path("obj", "M68 62L86 20L104 62Q86 72 68 62Z"), path("obj", "M122 28V60Q138 70 154 60V28"), ["ellipse", { class: "obj2", cx: 138, cy: 28, rx: 16, ry: 6 }], ...tap(30, 52)],
  "solid-turn": [...cube(48, 42, 46), ...tap(74, 62), arrow(40, 18, 116, 18, -10)],
  "solid-move": [box("ghost", 12, 32, 34, 34), ...cube(78, 26, 48), two(112, 34, 90, 52, 112, 76), arrow(48, 50, 76, 50)],
  "solid-size": [...cube(48, 24, 54), box("ghost", 60, 34, 30, 30), two(96, 30, 62, 56, 96, 76), arrow(120, 14, 136, 4), arrow(42, 74, 24, 90)],
  "solid-options": [...cube(12, 42, 34), path("pick", "M23 65V31M23 65H57M23 65L12 76"), ...via("box", 80, 60), ...cube(108, 42, 34)],
  "solid-explode": [...cube(14, 42, 34), ...via("boxes", 82, 60), ...burst(104, 48, 34, 12)],
  "solid-explode-step": [...burst(54, 34, 34, 11), ...slider(24, 82, 120, 0.6), finger(96, 82), arrow(30, 96, 84, 96)],
  "solid-piece-move": [path("ghost", "M58 26l12 -12h38l-12 12Z"), path("obj", "M58 44H96V82H58Z"), path("obj3", "M104 40l12 -12v38l-12 12Z"), path("obj2", "M108 26l12 -12h38l-12 12Z"), finger(132, 20), arrow(84, 14, 112, 14, -6)],
  "solid-piece-turn": [path("obj", "M40 50H78V88H40Z"), path("obj3", "M86 46l12 -12v38l-12 12Z"), path("ghost", "M46 34l12 -12h38l-12 12Z"), turned(-32, 71, 28, path("obj2", "M46 34l12 -12h38l-12 12Z")), ...tap(78, 26), arrow(118, 48, 108, 12, 10)],
  "solid-unfold": [...cube(12, 42, 32), ...via("scan", 74, 60), net(96, 28, 18)],
  "solid-unfold-step": [net(52, 8, 18), ...slider(24, 82, 120, 1), finger(144, 82), arrow(36, 96, 128, 96)],
  "solid-net": [...cube(10, 48, 28), ...via("layers", 64, 62), box("win", 88, 6, 78, 92, 2), net(95, 28, 16), path("ghost", "M111 28l4 -6h8l4 6M95 60l-5 -4v-8l5 -4")],
  curve: [cells(8, 8, 10, 5, 16, "faint"), path("ln", "M88 8V96M8 56H168"), path("band2", "M62 92L102 12"), box("win", 14, 14, 58, 22, 5), word(43, 29, "2x + 1")],
  chart: [...sheet(12, 34), ...via("chart-column-big", 82, 60), ...bars(108, 80)],
  "chart-type": [...bars(14, 60), arrowOn(88, 38), path("full", "M134 36L134 10A26 26 0 0 1 159.6 31.5Z"), path("obj", "M134 36L159.6 31.5A26 26 0 0 1 111.5 49Z"), path("wh", "M134 36L111.5 49A26 26 0 0 1 134 10Z"), ...button(108, 72, 28, { icon: "chart-column-big" }), ...button(140, 72, 28, { icon: "chart-pie", on: true })],
  // Le temps
  "time-choose": [...pane(26, 12, 96, 74, "Minuteur"), box("sel", 26, 12, 96, 74, 6), word(74, 62, "05:00", "wx"), ...tap(100, 46)],
  "time-tab": [...pane(16, 10, 144, 80), icon("hourglass", 34, 32), box("bo", 66, 28, 44, 24, 5), icon("timer", 80, 32), icon("clock", 128, 32), word(88, 78, "00:12", "wl"), ...tap(94, 42)],
  "time-duration": [...button(14, 14, 30, { icon: "minus" }), word(80, 36, "05:00", "wx"), ...button(114, 14, 30, { icon: "plus" }), ...button(14, 62, 40, { text: "1 min" }), ...button(60, 62, 40, { text: "5 min", on: true }), ...tap(136, 38)],
  "time-clock-look": [disc("wh", 42, 52, 34), path("hand", "M42 52L26 43M42 52L64 39"), arrowOn(94, 52), box("win", 110, 32, 58, 40, 6), word(139, 58, "10:10", "wl")],
  "time-clock-step": [disc("wh", 70, 52, 42), path("thin2", "M70 14v6M108 52h-6M70 90v-6M32 52h6"), path("hand", "M70 52L52 38"), path("hand", "M70 52L98 36"), finger(98, 36), arrow(82, 24, 104, 56, -10)],
  "time-hourglass": [...check(20, 42, true), arrowOn(62, 51), ...pane(84, 10, 76, 84), icon("hourglass", 98, 28, 48), ...tap(29, 52)],
  "time-intervals": [...pane(16, 8, 144, 90), ...button(26, 30, 60, { text: "Tours" }), ...button(90, 30, 62, { text: "Intervalles", on: true }), box("full", 26, 66, 34, 14, 2), box("obj", 60, 66, 18, 14, 2), box("full", 78, 66, 34, 14, 2), box("obj", 112, 66, 18, 14, 2), ...tap(132, 40)],
  "time-phase": [...pane(20, 10, 100, 82), word(70, 58, "00:20", "wx"), ...button(126, 36, 30, { icon: "chevron-right" }), ...tap(141, 50)],
  "time-interval-sound": [...check(30, 40, false), word(100, 54, "Son"), ...tap(39, 50)],
  "time-ends": [...check(24, 16, true), word(74, 30, "Son"), ...check(24, 48, false), word(80, 62, "Clignoter"), ...tap(33, 58)],
  "time-move": [...ghostly(pane(10, 24, 62, 60)), ...pane(84, 10, 62, 60), handle(92, 13), ...drag(20, 32, 96, 18)],
  "time-resize": [...pane(22, 10, 100, 70), box("ghost", 22, 10, 62, 46, 6), ...drag(84, 56, 122, 80)],
  "time-leave": [page(6, 6, 164, 92), ...pane(16, 16, 66, 56), word(49, 58, "05:00", "wl"), ...tap(122, 46)],
  // Le hasard
  "chance-roll": [...button(8, 66, 64, { text: "Jeter", main: true }), die(92, 40, 20, 3, 18), die(120, 14, 22, 5, -14), die(146, 40, 20, 1, 30), ...drag(62, 80, 94, 66)],
  "chance-stop": [die(24, 16, 22, 3, 20), path("speed", "M8 10l10 5M6 24l12 3M50 12l-6 4"), die(56, 26, 22, 5, -18), arrowOn(104, 34), die(120, 20, 22, 3), die(148, 20, 22, 5), ...tap(48, 64)],
  "chance-one": [die(10, 28, 26, 3), die(44, 28, 26, 5), arrowOn(88, 41), die(105, 28, 26, 3), die(139, 28, 26, 1, 20), ...tap(57, 44)],
  "chance-tidy": [die(18, 22, 26, 3, -8), die(52, 34, 26, 5, 10), arrowOn(102, 40), box("ghost", 118, 20, 22, 22, 5), box("ghost", 144, 34, 22, 22, 5), ...tap(52, 78)],
  "chance-count": [box("bo", 40, 10, 48, 44, 6), die(52, 18, 24, 5), disc("badge", 88, 14, 10), word(88, 18, "3", "wb"), ...button(40, 62, 30, { icon: "minus" }), ...tap(82, 48)],
  "chance-leave": [...pane(12, 10, 128, 82), box("sel", 22, 32, 56, 50, 3), letters(30, 44, 36, 3), ...tap(110, 52)],
  "chance-unique": [...check(24, 34, true), letters(54, 40, 84, 2), ...tap(33, 44)],
  "chance-spin": [...wheel(70, 56, 38), ...tap(96, 58), arrow(112, 18, 118, 62, -12)],
  "chance-wheel-away": [...wheel(48, 54, 36), arrowOn(104, 52), ...pane(118, 14, 50, 72), ...wheel(143, 62, 15), ...tap(94, 78)],
  "chance-move": [...ghostly(pane(10, 26, 62, 60)), ...pane(84, 10, 62, 60), ...drag(30, 34, 106, 18)],
  // Rideau, projecteur, loupe
  "curtain-edge": [page(6, 6, 164, 92), letters(18, 24, 50, 4), box("night", 88, 6, 82, 92, 2), path("ghost", "M44 6V98"), box("dotb", 80, 34, 16, 32, 8), path("tick", "M86 46l-3 4l3 4M90 46l3 4l-3 4"), finger(88, 54), arrow(48, 82, 80, 82)],
  "spot-move": [box("night", 6, 6, 164, 92, 4), disc("ghostw", 48, 56, 26), disc("light", 112, 56, 28), ...grabMove(92, 36), finger(92, 36), arrow(30, 30, 78, 30)],
  "spot-size": [box("night", 6, 6, 164, 92, 4), disc("light", 80, 48, 34), disc("ghost", 80, 48, 20), disc("dot", 104, 72, 6), finger(105, 74), arrow(120, 40, 142, 58)],
  "spot-shape": [box("night", 6, 6, 66, 92, 4), disc("light", 39, 52, 22), ...via("rectangle-horizontal", 88, 60), box("night", 104, 6, 66, 92, 4), box("light", 116, 34, 42, 36, 2)],
  "spot-shade": [box("shade", 8, 8, 70, 50, 4), disc("light", 43, 33, 16), arrowOn(88, 33), box("night", 98, 8, 70, 50, 4), disc("light", 133, 33, 16), ...slider(28, 78, 116, 0.7), finger(109, 78), arrow(36, 94, 96, 94)],
  "loupe-move": [disc("ghost", 40, 46, 26), ...loupe(108, 46, 32), ...grabMove(85, 23), ...drag(40, 46, 104, 52)],
  "loupe-zoom": [...loupe(80, 44, 38), word(64, 40, "a", "wx"), box("badge", 32, 74, 30, 18, 9), word(47, 87, "×3", "wb"), two(100, 28, 76, 50, 104, 74), arrow(116, 18, 132, 6), arrow(60, 56, 44, 66)],
  "loupe-size": [...loupe(74, 46, 38), disc("ghost", 74, 46, 22), disc("dot", 101, 73, 6), finger(102, 75), arrow(118, 40, 138, 60)],
  // Barres
  "bars-move": [box("ghost", 10, 10, 96, 26, 6), handle(18, 18), box("win", 122, 6, 26, 92, 6), handle(133, 12), icon("pen", 127, 40), icon("eraser", 127, 66), arrow(28, 48, 118, 26, 12), finger(136, 22)],
  "bars-fold": [box("win", 8, 14, 124, 28, 6), handle(16, 23), icon("pen", 34, 20), icon("eraser", 58, 20), icon("rect", 82, 20), icon("chevron-up", 108, 20), ...tap(121, 41), box("win", 8, 66, 50, 28, 6), handle(16, 75), icon("pen", 34, 72), arrow(76, 50, 50, 62, 5)],
  "bars-home": [box("ghost", 56, 10, 88, 26, 6), box("win", 20, 56, 88, 26, 6), handle(28, 64), icon("pen", 58, 61), icon("eraser", 82, 61), arrow(74, 52, 92, 38), ...twice(33, 76)],
  "side-width-drag": [box("ghost", 8, 6, 44, 92, 4), box("win", 8, 6, 78, 92, 4), box("obj", 18, 16, 52, 30, 1), box("obj", 18, 56, 52, 30, 1), box("solid", 80, 42, 3, 20, 1.5), ...drag(50, 52, 82, 52)],
  "side-width-reset": [box("ghost", 8, 6, 92, 92, 4), box("win", 8, 6, 52, 92, 4), box("obj", 16, 16, 34, 24, 1), box("obj", 16, 50, 34, 24, 1), box("solid", 94, 42, 3, 20, 1.5), arrow(90, 84, 66, 84), ...twice(96, 52)],
  // Pages web et blocs de code
  "web-select": [...framed(), box("sel", 20, 14, 124, 74, 3), word(62, 29, "Titre"), ...tap(94, 28)],
  "web-move": [...ghostly([box("win", 6, 6, 96, 60, 4)]), box("win", 46, 26, 110, 20, 4), handle(54, 31), box("win", 46, 46, 110, 50, 2), letters(56, 58, 60, 3), ...drag(16, 16, 57, 36)],
  "web-menu": [...framed(), word(58, 29, "Titre"), ...long(100, 28)],
  "web-editor": [box("win", 8, 8, 100, 88, 4), box("wh", 16, 16, 84, 22, 2), box("sel", 16, 44, 84, 22, 2), box("wh", 16, 72, 84, 18, 2), letters(22, 24, 50, 2), letters(22, 52, 40, 2), box("obj", 116, 8, 52, 88, 4), path("ln", "M66 48V63"), ...tap(88, 60)],
  "web-back": [...moved4(framed()), ...tap(152, 40)],
  // Garder son travail
  "keep-close": [box("bo", 14, 16, 104, 30, 6), word(54, 36, "Ma leçon"), icon("close", 94, 21), ...tap(108, 44)],
  // Photo
  "photo-frame": [page(), box("obj", 40, 26, 38, 26), disc("obj", 104, 48, 14), box("sel", 28, 16, 96, 58, 0), ...drag(28, 16, 124, 74)],
  "photo-adjust": [page(), box("obj", 40, 26, 38, 26), disc("obj", 118, 48, 14), box("ghost", 28, 16, 60, 46, 0), box("sel", 92, 24, 50, 48, 0), ...drag(92, 24, 142, 72)],
  // Cadres
  frame: [...frameOf(28, 24, 88, 50, "Diapo 1"), ...drag(28, 24, 116, 74)],
  "frame-rename": [["text", { class: "ws", x: 24, y: 28 }, "Diapo 1"], box("frame", 24, 34, 116, 58, 0), ...tap(56, 30), disc("badge", 84, 16, 10), word(84, 20, "×2", "wb")],
  "frame-order": [...sheetRow(10, "Diapo 3"), ...sheetRow(36, "Diapo 1", true), box("ghost", 18, 62, 104, 20, 4), finger(106, 46), arrow(140, 74, 140, 40)],
  "frame-wrap": [box("obj", 12, 40, 24, 20), disc("obj", 48, 68, 11), ...via("frame", 84, 62), ...frameOf(108, 28, 60, 58, "Diapo 1"), box("obj", 114, 38, 24, 20), disc("obj", 152, 68, 11)],
  "frame-unwrap": [...frameOf(4, 28, 48, 58, "Diapo 1"), box("obj", 10, 34, 22, 18), disc("obj", 38, 70, 9), ...via("square-arrow-up-right-exit", 74, 62), ...frameOf(96, 28, 48, 58, "Diapo 1"), box("obj", 102, 34, 22, 18), disc("obj", 160, 62, 9)],
  "frame-present": [box("win", 8, 14, 104, 70, 3), word(30, 56, "1", "wx"), box("win", 118, 14, 50, 70, 3), word(150, 56, "2", "wx"), finger(58, 48), arrow(124, 48, 70, 48)],
  // Note et formes
  "note-tap": [page(6, 14, 68, 76), arrowOn(88, 40), page(102, 14, 68, 76), box("full", 114, 26, 44, 44, 2), path("inkw", "M122 38H150"), ...tap(36, 44)],
  "note-drag": [box("full", 24, 14, 92, 58, 2), ...drag(24, 14, 116, 72)],
  "note-key": [box("full", 10, 18, 58, 58, 2), arrowOn(92, 42), box("full", 108, 18, 58, 58, 2), path("inkw", "M117 32H157M117 44H142M150 38V50"), ...twice(44, 48)],
  "note-color": [box("obj", 10, 26, 28, 28, 6), box("full", 46, 26, 28, 28, 6), box("obj2", 82, 26, 28, 28, 6), box("sel", 42, 22, 36, 36, 8), arrowOn(124, 40), box("full", 138, 22, 32, 36, 2), ...tap(62, 48)],
  straighten: [path("ink", "M18 30Q38 22 62 28Q60 46 64 64Q42 60 20 66Q24 48 18 30"), arrowOn(88, 48), box("ink", 108, 28, 48, 38, 0), stylus(20, 32, 20)],
  "to-shape": [path("ink", "M42 26Q18 32 18 52Q22 76 46 74Q70 68 66 46Q62 26 40 28"), ...via("shapes", 92, 62), disc("ink", 140, 50, 25)],
  // Activités
  "activity-fill": [box("win", 10, 12, 156, 80, 4), box("wh", 20, 22, 62, 24, 3), box("sel", 92, 22, 62, 24, 3), box("wh", 20, 56, 62, 24, 3), box("wh", 92, 56, 62, 24, 3), word(50, 39, "2 × 3"), ...tap(122, 36)],
  "activity-edit": [box("win", 20, 8, 124, 44, 2), letters(30, 20, 60, 2), box("win", 20, 56, 124, 24, 4), handle(28, 63), word(58, 73, "Quiz"), ...twice(100, 70)],
  "activity-play": [page(), word(60, 28, "2 × 3 ?", "wl"), ...answers(null), ...tap(62, 68)],
  "activity-quiz": [page(8, 2, 160, 100), word(60, 28, "2 × 3 ?", "wl"), ...answers(0), ...button(18, 76, 66, { text: "Vérifier", main: true }), ...tap(82, 92)],
  "activity-true-false": [page(), letters(20, 22, 100, 2), box("bo", 18, 42, 66, 30, 5), box("wh", 92, 42, 66, 30, 5), word(46, 62, "Vrai", "wl"), word(125, 62, "Faux", "wl"), ...tap(72, 70)],
  "activity-cards-flip": [box("full", 16, 18, 56, 64, 5), word(38, 46, "?", "wq"), arrowOn(90, 44), box("wh", 108, 18, 56, 64, 5), word(136, 58, "6", "wx"), ...tap(56, 64)],
  "activity-cards-move": [box("ghost", 8, 22, 36, 60, 5), box("wh", 54, 14, 66, 74, 5), word(66, 38, "6", "wx"), box("obj", 132, 22, 36, 60, 5), finger(74, 54), arrow(140, 54, 86, 54)],
  "activity-focus": [page(), word(60, 28, "2 × 3 ?", "wl"), box("bo", 18, 42, 66, 30, 5), box("ghost", 92, 42, 66, 30, 5), word(34, 62, "6", "wl"), word(140, 62, "8", "wl"), arrow(124, 32, 72, 34, -8), ...tap(62, 68)],
  "activity-board": [box("ghost", 8, 16, 92, 56, 3), box("win", 36, 8, 116, 74, 3), word(66, 30, "2 × 3 ?"), two(118, 34, 84, 50, 118, 94), arrow(132, 26, 150, 12), arrow(70, 58, 50, 72)],
  "activity-back": [page(4, 4, 168, 96), box("wh", 14, 14, 92, 60, 4), word(56, 34, "2 × 3 ?"), box("key", 22, 46, 34, 18, 3), box("key", 62, 46, 34, 18, 3), ...tap(136, 44)],
});

/** Une chose avant le geste : mêmes contours, en tirets gris. */
function ghostly(marks: readonly Mark[]): Mark[] {
  return [["g", { class: "gone" }, marks]];
}
function moved4(marks: readonly Mark[]): Mark[] {
  return [moved(-14, 0, ...marks)];
}
/** La montre d'un appui long, sans le doigt. */
function badgeLong(x: number, y: number): Mark[] {
  return [disc("badge", x, y, 10), path("bl", `M${x} ${y - 6}V${y}H${x + 4.5}`)];
}
/** Quatre cases d'une table ; la dernière cachée ou montrée. */
function sixes(x: number, y: number, hidden: boolean): Mark[] {
  return [box("wh", x, y, 56, 40, 0), path("thin2", `M${x + 28} ${y}V${y + 40}M${x} ${y + 20}H${x + 56}`), word(x + 14, y + 15, "2"), word(x + 42, y + 15, "3"), word(x + 14, y + 35, "4"), ...(hidden ? [box("shade", x + 28, y + 20, 28, 20, 0), path("thin2", `M${x + 30} ${y + 38}L${x + 46} ${y + 22}M${x + 40} ${y + 38}L${x + 54} ${y + 24}`)] : [word(x + 42, y + 35, "6")])];
}
/** Deux réponses d'un quiz ; `on` est prise. */
function answers(on: 0 | 1 | null): Mark[] {
  return [box(on === 0 ? "bo" : "wh", 18, 42, 66, 30, 5), box(on === 1 ? "bo" : "wh", 92, 42, 66, 30, 5), word(34, 62, "6", "wl"), word(108, 62, "8", "wl")];
}

const BUTTON = "Un bouton à toucher : il est dessiné dans la phrase.";
const only = (...ids: readonly string[]): Record<string, string> => Object.fromEntries(ids.map((id) => [id, BUTTON]));
/** Gestes sans dessin, avec leur raison. */
export const NO_PICTURE: Readonly<Record<string, string>> = Object.freeze({
  ...only("pose", "next-edge", "put-away", "calculator", "close-calculator", "solid-front", "curve-list"),
  ...only("time-open", "time-start", "time-pause", "time-reset", "time-lap", "time-clock-random", "time-close"),
  ...only("chance-open", "chance-sound", "chance-op", "chance-place", "chance-mine", "chance-draw", "chance-again", "chance-view", "chance-close"),
  ...only("curtain-open", "curtain-away", "spot-open", "loupe-open", "cover-away", "bars-reset", "frame-a4"),
  ...only("web-paste", "web-code-new", "web-edit", "web-open", "web-use", "web-stop", "web-card"),
  // vocabulaire : identifiant de geste, jamais montré
  ...only("web-scripts"),
  ...only("keep-resume", "keep-recent", "keep-backup", "keep-restore", "photo-open", "photo-here", "photo-new-page", "photo-copy", "photo-leave"),
  ...only("record-open", "record-mic", "record-start", "record-pause", "record-stop", "record-leave"),
  ...only("activity-create", "activity-place", "activity-cards-rank", "activity-restart", "activity-solution", "activity-fullscreen"),
  "reset-calculator": "Aucun geste au doigt ne la remet en place : fermer puis rouvrir.",
  "bars-end": "C'est la fin du geste dessiné juste au-dessus, « Déplacer une barre ».",
  "chance-names": "On écrit au clavier dans une zone de texte : rien à montrer.",
  "chance-list": "Une liste déroulante ordinaire : rien à montrer.",
  "keep-report": "Un message d'erreur à lire : rien à dessiner.",
  "keep-version": "Un message au lancement : rien à dessiner.",
});
