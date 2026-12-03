// OG23 (DA-2) : dispositions de `Command::Arrange`, mêmes noms que `ArrangeHow` du cœur (crates/roomboard-core/src/arrange.rs).
// Le plan des dispositions (`plan`) est au cœur ; ici l'aperçu de la rotation et du miroir, et les noms. Le retournement suit
// `actionFlip.ts` d'Excalidraw, Copyright (c) 2020 Excalidraw, licence MIT (le texte n'est pas inversé : seule sa place suit).
import type { Bounds, Matrix } from "./api";

export const ARRANGE_HOWS = [
  "align-left", "align-center", "align-right", "align-top", "align-middle", "align-bottom",
  "distribute-h", "distribute-v", "flip-h", "flip-v", "rotate-cw", "rotate-ccw",
] as const;
export type ArrangeHow = (typeof ARRANGE_HOWS)[number];
export const isArrangeHow = (v: unknown): v is ArrangeHow => typeof v === "string" && (ARRANGE_HOWS as readonly string[]).includes(v);

/** `matrix` : trait, forme, image (la matrice entière) ; `place` : texte, tableau, média, objet 3D (translation seule, H5). */
export type Reach = "matrix" | "place";
export interface ArrangeMember { readonly id: string; readonly reach: Reach; readonly bounds: Bounds }
/** Unité d'une disposition : un groupe extérieur (tous ses membres de la page) ou un élément seul. */
export interface ArrangeUnit { readonly members: readonly ArrangeMember[] }

const union = (a: Bounds | null, b: Bounds): Bounds =>
  a === null ? b : { x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) };
const boxOf = (u: ArrangeUnit): Bounds | null => u.members.reduce<Bounds | null>((acc, m) => union(acc, m.bounds), null);
const shift = (dx: number, dy: number): Matrix => [1, 0, 0, 1, dx, dy];

/** `MIN_SHIFT` du cœur (arrange.rs) : translation en dessous de laquelle un membre `place` ne bouge pas. */
const MIN_SHIFT = 1e-9;

/** `apply_full` du cœur : matrice `full` aux membres `matrix`, translation de leur centre aux membres `place` (H5). */
function applyFull(units: readonly ArrangeUnit[], full: Matrix, out: Array<readonly [string, Matrix]>): void {
  for (const m of units.flatMap((u) => u.members)) {
    if (m.reach === "matrix") {
      out.push([m.id, full]);
    } else {
      const [px, py] = [(m.bounds.x0 + m.bounds.x1) / 2, (m.bounds.y0 + m.bounds.y1) / 2];
      const [nx, ny] = [full[0] * px + full[2] * py + full[4], full[1] * px + full[3] * py + full[5]];
      // C5 : translation de moins de 1e-9 (résidu d'arrondi d'une rotation sur son centre) omise, comme le cœur.
      if (Math.abs(nx - px) >= MIN_SHIFT || Math.abs(ny - py) >= MIN_SHIFT) out.push([m.id, shift(nx - px, ny - py)]);
    }
  }
}

/** OG33 (lot 2b) : ligne à ligne `rotation` du cœur (arrange.rs) ; `deg * (Math.PI / 180)` comme `to_radians`. Sens
 *  horaire à l'écran (y vers le bas), autour de (cx, cy), comme `rotateSingleElement` d'Excalidraw
 *  (packages/element/src/resizeElements.ts, MIT) ; un quart de tour donne la matrice exacte de `rotate-cw`. */
export function rotationMatrix(cx: number, cy: number, deg: number): Matrix {
  const snap = (v: number): number => (Math.abs(v) < 1e-12 ? 0 : Math.abs(Math.abs(v) - 1) < 1e-12 ? Math.sign(v) : v);
  const r = deg * (Math.PI / 180);
  const [c, s] = [snap(Math.cos(r)), snap(Math.sin(r))];
  return [c, s, -s, c, cx - c * cx + s * cy, cy - s * cx - c * cy];
}

/** OG33 : matrice pleine d'une rotation autour du centre des boîtes réunies (celle que le suivi des flèches liées reçoit,
 *  comme `plan_rotate` du cœur la rend) ; null : rien ne tourne (unité sans boîte, aucune unité, angle nul modulo 360,
 *  matrice arrondie à l'identité). L'angle passe par `rem_euclid` du cœur (`r < 0 ? r + 360 : r`), à l'identique. */
export function rotationOf(units: readonly ArrangeUnit[], deg: number): Matrix | null {
  const boxes = units.map(boxOf).filter((b): b is Bounds => b !== null);
  const r = deg % 360;
  if (boxes.length !== units.length || boxes.length === 0 || (r < 0 ? r + 360 : r) === 0) return null;
  const sel = boxes.slice(1).reduce((a, b) => union(a, b), boxes[0] as Bounds);
  const full = rotationMatrix((sel.x0 + sel.x1) / 2, (sel.y0 + sel.y1) / 2, deg);
  return full[0] === 1 && full[1] === 0 && full[2] === 0 && full[3] === 1 && full[4] === 0 && full[5] === 0 ? null : full;
}

/** OG33 : `plan_rotate` du cœur ; identité (matrice arrondie) et translation de moins de 1e-9 omises (C5, D38). */
export function planRotate(units: readonly ArrangeUnit[], deg: number): Array<readonly [string, Matrix]> {
  const full = rotationOf(units, deg);
  const out: Array<readonly [string, Matrix]> = [];
  if (full !== null) applyFull(units, full, out);
  return out;
}

/** OH47 (DA-3, #24) : rotation de `deg` degrés (sens horaire à l'écran) autour de (cx, cy), le point choisi par
 *  l'enseignant ; même règle que `planRotate` (membres matrix : matrice pleine ; place : translation de leur centre,
 *  résidu de moins de 1e-9 omis) ; angle nul modulo 360 : rien. L'aperçu (outil Sélection) et l'écrit (moteur) font ce
 *  même calcul. */
export function planRotateAbout(units: readonly ArrangeUnit[], deg: number, cx: number, cy: number): Array<readonly [string, Matrix]> {
  const r = deg % 360;
  const out: Array<readonly [string, Matrix]> = [];
  if ((r < 0 ? r + 360 : r) === 0) return out;
  applyFull(units, rotationMatrix(cx, cy, deg), out);
  return out;
}

/** OH47 (#25, T21) : un élément logé dans la case d'un tableau choisi avec lui suit son tableau (emport D6 du cœur, dans la
 *  `Transform` du tableau) : il sort des membres tournés (sinon il bougerait deux fois ou quitterait sa case) ; `guests` :
 *  [élément, tableau], pour l'aperçu. `tableOf` : tableau de la case de l'élément (`cell[0]`), ou null. */
export function splitCellGuests(
  members: readonly ArrangeMember[],
  tableOf: (id: string) => string | null,
): { readonly members: ArrangeMember[]; readonly guests: Array<readonly [string, string]> } {
  const ids = new Set(members.map((m) => m.id));
  const kept: ArrangeMember[] = [];
  const guests: Array<readonly [string, string]> = [];
  for (const m of members) {
    const t = tableOf(m.id);
    if (t !== null && t !== m.id && ids.has(t)) guests.push([m.id, t]);
    else kept.push(m);
  }
  return { members: kept, guests };
}

/** OG33 : portée d'un genre de la vue (`reach_of` du cœur) ; null : jamais bougé. */
export function reachOfKind(kind: string): Reach | null {
  return kind === "stroke" || kind === "shape" || kind === "image" ? "matrix"
    : kind === "text" || kind === "table" || kind === "media" || kind === "model3d" ? "place" : null;
}

/** OG73 (D21, H1) : axe de symétrie, vertical (`x`) ou horizontal (`y`) ; pas de diagonale. */
export type MirrorAxis = { readonly dir: "v"; readonly x: number } | { readonly dir: "h"; readonly y: number };

/** OG73 : le retournement d'OG23 par rapport à un axe ; même règle que `flip-h` / `flip-v`, l'axe au lieu du centre. */
export function mirrorPlan(units: readonly ArrangeUnit[], axis: MirrorAxis): Array<readonly [string, Matrix]> {
  const out: Array<readonly [string, Matrix]> = [];
  applyFull(units, axis.dir === "v" ? [-1, 0, 0, 1, 2 * axis.x, 0] : [1, 0, 0, -1, 0, 2 * axis.y], out);
  return out;
}
