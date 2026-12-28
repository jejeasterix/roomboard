// OT87 (D17) : sablier du minuteur, en option. Le volume de sable du haut est la part exacte du temps qui reste, comme la
// maquette d'OT84 : la hauteur se cherche sur le profil du verre. SVG seul, aucune animation : il suit les secondes.
import { createMemo, createUniqueId, Show, type JSX } from "solid-js";

/** Demi-hauteur du verre, rayon, rayon du col. */
const H = 76;
const R = 42;
const NECK = 2.6;
const FULL = 0.78 * H;
const STEPS = 60;
const smooth = (t: number): number => t * t * (3 - 2 * t);
/** Rayon du verre à la distance `d` du col. */
const radius = (d: number): number => NECK + (R - NECK) * smooth(Math.min(1, Math.max(0, d) / (0.62 * H))) ** 0.8;
/** Volume (à π près) entre deux distances du col. */
function volume(from: number, to: number): number {
  const w = (to - from) / STEPS;
  let v = 0;
  for (let i = 0; i < STEPS; i++) v += radius(from + (i + 0.5) * w) ** 2 * w;
  return v;
}
const TOTAL = volume(0, FULL);
function solve(f: (x: number) => number, target: number, lo: number, hi: number): number {
  const up = f(hi) > f(lo);
  for (let i = 0; i < 24; i++) {
    const m = (lo + hi) / 2;
    if (f(m) < target === up) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}
/** Distances au col du dessus du sable, en haut et en bas, pour la part `left` (0 à 1) du temps qui reste. */
export function sandLevels(left: number): { readonly top: number; readonly bottom: number } {
  const p = Math.min(1, Math.max(0, left));
  return { top: solve((h) => volume(0, h), TOTAL * p, 0, FULL), bottom: solve((h) => volume(h, H), TOTAL * (1 - p), 0, H) };
}
const f1 = (v: number): string => v.toFixed(1);
/** Contour du verre entre deux distances du col, en haut (−1) ou en bas (1) ; `inset` : écart au verre. */
function outline(side: 1 | -1, from: number, to: number, inset: number): string {
  const pts = Array.from({ length: 21 }, (_, i) => {
    const d = from + ((to - from) * i) / 20;
    return [Math.max(0.6, radius(d) - inset), side * d] as const;
  });
  return `M${[...pts, ...pts.map(([x, y]) => [-x, y] as const).reverse()].map(([x, y]) => `${f1(x)} ${f1(y)}`).join("L")}Z`;
}
const GLASS = `${outline(-1, 0, H, 0)}${outline(1, 0, H, 0)}`;

export function Hourglass(props: { /** Part du temps qui reste, 0 à 1. */ readonly left: number; readonly running: boolean; readonly height: number }): JSX.Element {
  const id = createUniqueId();
  const levels = createMemo(() => sandLevels(props.left));
  /** Le tas du bas monte en cône : sa pointe dépasse son bord. */
  const heap = (): number => Math.min(9, (H - levels().bottom) * 0.5);
  return (
    <svg class="rb-hourglass" data-hourglass={f1(props.left * 100)} viewBox="-60 -100 124 206" height={props.height} width={Math.round((props.height * 124) / 206)} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-wood`} x1="0" y1="0" x2="0.35" y2="1">
          <stop offset="0" class="rb-stop-violet-400" />
          <stop offset="0.45" class="rb-stop-violet-600" />
          <stop offset="1" class="rb-stop-violet-700" />
        </linearGradient>
        <linearGradient id={`${id}-sand`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" class="rb-stop-violet-600" />
          <stop offset="1" class="rb-stop-violet-700" />
        </linearGradient>
        <linearGradient id={`${id}-glass`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" class="rb-stop-violet-100" />
          <stop offset="0.35" class="rb-stop-white" />
          <stop offset="1" class="rb-stop-violet-100" />
        </linearGradient>
      </defs>
      <g class="rb-hand-shadow-fill">
        <rect x="-50" y="-88" width="108" height="20" rx="9" />
        <rect x="-50" y="82" width="108" height="20" rx="9" />
        <path d={GLASS} transform="translate(5 6)" />
      </g>
      <path class="rb-glass" d={GLASS} fill={`url(#${id}-glass)`} />
      <Show when={props.left > 0.002}>
        <path d={outline(-1, 0, levels().top, 2.4)} fill={`url(#${id}-sand)`} />
        <ellipse class="rb-sand-top" cx="0" cy={f1(-levels().top)} rx={f1(Math.max(0.6, radius(levels().top) - 2.4))} ry={f1(Math.min(4, levels().top * 0.12))} />
      </Show>
      <Show when={props.left < 0.998}>
        <path d={`${outline(1, levels().bottom, H - 1.5, 2.4)}M${f1(-Math.max(0.6, radius(levels().bottom) - 2.4))} ${f1(levels().bottom + 0.3)}Q0 ${f1(levels().bottom - 2 * heap())} ${f1(Math.max(0.6, radius(levels().bottom) - 2.4))} ${f1(levels().bottom + 0.3)}Z`} fill={`url(#${id}-sand)`} />
      </Show>
      <Show when={props.running && props.left > 0.002}>
        <line class="rb-sand-fall" x1="0" y1="0" x2="0" y2={f1(levels().bottom - heap() + 1)} />
      </Show>
      <path class="rb-glass-glint" d="M-33 -66C-36 -50 -29 -38 -20 -27" />
      <rect x="-54" y="-94" width="108" height="19" rx="9" fill={`url(#${id}-wood)`} />
      <rect x="-54" y="75" width="108" height="19" rx="9" fill={`url(#${id}-wood)`} />
      <path class="rb-glass-glint" d="M-46 -89.5H36M-46 79.5H36" />
    </svg>
  );
}
