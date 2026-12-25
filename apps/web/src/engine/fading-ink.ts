// OH12 (DA-2, DA-3) : tout ce qui s'efface seul — traînée du pointeur laser, encre du stylo éphémère —, hors du
// document et de l'historique. Le contour à rayon par point (un côté à l'aller, bout rond en tête, l'autre côté au
// retour ; un point seul : un disque ; point répété ignoré) adapte `getStrokeOutline` et `addPoint` de
// `@excalidraw/laser-pointer` 1.3.1 (`packages/laser-pointer/src/state.ts`) ; l'heure portée par chaque point, le rayon
// fixe à l'écran (taille / zoom) et l'abandon d'une traînée éteinte adaptent `packages/excalidraw/animatedTrail.ts`.
// Excalidraw (https://github.com/excalidraw/excalidraw, réf. `f179f7f`), Copyright (c) 2020 Excalidraw et, pour
// `packages/laser-pointer`, Copyright (c) 2023 Excalidraw, licence MIT (THIRD_PARTY_NOTICES.md). Aucun minuteur ni horloge lue ici (Excalidraw lit `performance.now()`) : tout part du
// `now` reçu.
import type { InkFade } from "./item-style";
import type { LiveStrokeView } from "./render/renderer";

export type FadeDelay = Exclude<InkFade, "off">;
export const LASER_COLOR = "#dc2626";
export const LASER_LIFE_MS = 1000;
export const FADE_MS = 1000;
export const LASER_RADIUS_PX = 4;
export const LASER_HALO = 0.25;
const HALO_SCALE = 2.5;
const CAP_SIDES = 12;
const HOLD_MS: Readonly<Record<Exclude<FadeDelay, "next">, number>> = { "3": 3000, "10": 10000, "30": 30000 };

export interface FadingInk {
  /** Ajoute un point (monde) à la traînée ouverte du doigt `id` ; en ouvre une s'il n'y en a pas. */
  trail(id: number, x: number, y: number, now: number): void;
  /** Doigt levé : la traînée s'éteint d'elle-même. */
  endTrail(id: number): void;
  /** Encre éphémère finie (contour monde du stylo) ; `opacity` (0 à 100) : transparence du trait (T9, M2). */
  keep(outline: Float32Array, color: string, fade: FadeDelay, now: number, opacity?: number): void;
  /** Début d'un geste sur la page : les encres « au trait suivant » commencent leur fondu. */
  nextStroke(now: number): void;
  /** Page ou onglet changé : plus rien. */
  clear(): void;
  /** Vues peintes par `drawLive` : pour chaque traînée, halo puis cœur ; puis les encres. */
  live(now: number, zoom: number): readonly LiveStrokeView[];
  /** Vrai tant qu'une image de plus change ce qui est peint : traînée ou fondu en cours, jamais l'attente avant le fondu. */
  active(now: number): boolean;
  /** T9 (I1) : début du prochain fondu (heure de `now`), pour réveiller la boucle arrêtée ; null : aucun à venir. */
  wakeAt(): number | null;
}

interface Dot { readonly x: number; readonly y: number; readonly t: number }
interface Trail { readonly dots: Dot[]; ended: boolean }
interface Kept {
  readonly outline: Float32Array;
  readonly rgb: readonly [number, number, number] | null;
  readonly color: string;
  readonly alpha: number;
  /** Début du fondu ; null : « au trait suivant » pas encore déclenché. */
  fadeFrom: number | null;
}

const NONE: readonly LiveStrokeView[] = Object.freeze([]);

export function rgbOf(color: string): readonly [number, number, number] | null {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color);
  if (m === null) return null;
  const h = m[1]!.length === 3 ? [...m[1]!].map((c) => c + c).join("") : m[1]!;
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
export function rgba([r, g, b]: readonly [number, number, number], a: number): string {
  return `rgba(${r}, ${g}, ${b}, ${Math.round(Math.min(1, Math.max(0, a)) * 1000) / 1000})`;
}

/** `color` à l'opacité `a` (0 à 1) ; une couleur illisible reste telle quelle. */
export function withAlpha(color: string, a: number): string {
  const rgb = rgbOf(color);
  return rgb === null ? color : rgba(rgb, a);
}

const LASER_RGB = rgbOf(LASER_COLOR)!;

/**
 * Contour fermé d'une traînée (x, y monde) : côté gauche de la queue à la tête, demi-disque autour de la tête, côté
 * droit de la tête à la queue ; un point seul : un disque.
 */
function trailOutline(dots: readonly Dot[], radius: (i: number) => number): Float32Array {
  const n = dots.length;
  if (n === 1) {
    const r = radius(0);
    const out = new Float32Array(CAP_SIDES * 2);
    for (let k = 0; k < CAP_SIDES; k++) {
      const a = (2 * Math.PI * k) / CAP_SIDES;
      out[2 * k] = dots[0]!.x + r * Math.cos(a);
      out[2 * k + 1] = dots[0]!.y + r * Math.sin(a);
    }
    return out;
  }
  const half = CAP_SIDES / 2;
  const total = 2 * n + half - 1;
  const out = new Float32Array(total * 2);
  let nx = 0;
  let ny = 0;
  for (let i = 0; i < n; i++) {
    const a = dots[Math.max(0, i - 1)]!;
    const b = dots[Math.min(n - 1, i + 1)]!;
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    nx = -(b.y - a.y) / len;
    ny = (b.x - a.x) / len;
    const r = radius(i);
    const p = dots[i]!;
    out[2 * i] = p.x + nx * r;
    out[2 * i + 1] = p.y + ny * r;
    const j = 2 * (total - 1 - i);
    out[j] = p.x - nx * r;
    out[j + 1] = p.y - ny * r;
  }
  // Bout rond en tête : de la normale gauche à la normale droite en passant par l'avant.
  const head = dots[n - 1]!;
  const r = radius(n - 1);
  const from = Math.atan2(ny, nx);
  for (let k = 1; k < half; k++) {
    const a = from - (Math.PI * k) / half;
    out[2 * (n + k - 1)] = head.x + r * Math.cos(a);
    out[2 * (n + k - 1) + 1] = head.y + r * Math.sin(a);
  }
  return out;
}

export function createFadingInk(): FadingInk {
  const open = new Map<number, Trail>();
  let trails: Trail[] = [];
  let kept: Kept[] = [];
  const empty = (): boolean => trails.length === 0 && kept.length === 0;

  function prune(now: number): void {
    for (const tr of trails) {
      let k = 0;
      while (k < tr.dots.length && now - tr.dots[k]!.t >= LASER_LIFE_MS) k++;
      if (k > 0) tr.dots.splice(0, k);
    }
    trails = trails.filter((tr) => !tr.ended || tr.dots.length > 0);
    kept = kept.filter((k) => k.fadeFrom === null || now < k.fadeFrom + FADE_MS);
  }

  return {
    trail(id, x, y, now) {
      let tr = open.get(id);
      if (tr === undefined) {
        tr = { dots: [], ended: false };
        open.set(id, tr);
        trails.push(tr);
      }
      const last = tr.dots[tr.dots.length - 1];
      if (last !== undefined && last.x === x && last.y === y) return;
      tr.dots.push({ x, y, t: now });
    },
    endTrail(id) {
      const tr = open.get(id);
      if (tr === undefined) return;
      tr.ended = true;
      open.delete(id);
    },
    keep(outline, color, fade, now, opacity = 100) {
      kept.push({ outline, rgb: rgbOf(color), color, alpha: Math.min(100, Math.max(0, opacity)) / 100, fadeFrom: fade === "next" ? null : now + HOLD_MS[fade] });
    },
    nextStroke(now) {
      for (const k of kept) if (k.fadeFrom === null) k.fadeFrom = now;
    },
    clear() {
      open.clear();
      trails = [];
      kept = [];
    },
    live(now, zoom) {
      if (empty()) return NONE;
      prune(now);
      const out: LiveStrokeView[] = [];
      const r = LASER_RADIUS_PX / (zoom > 0 ? zoom : 1);
      for (const tr of trails) {
        if (tr.dots.length === 0) continue;
        const life = (i: number): number => Math.max(0, 1 - (now - tr.dots[i]!.t) / LASER_LIFE_MS);
        out.push({ outline: trailOutline(tr.dots, (i) => r * HALO_SCALE * life(i)), color: rgba(LASER_RGB, LASER_HALO) });
        out.push({ outline: trailOutline(tr.dots, (i) => r * life(i)), color: rgba(LASER_RGB, 1) });
      }
      for (const k of kept) {
        const a = k.fadeFrom === null || now <= k.fadeFrom ? 1 : 1 - (now - k.fadeFrom) / FADE_MS;
        out.push({ outline: k.outline, color: k.rgb === null ? k.color : rgba(k.rgb, a * k.alpha) });
      }
      return out.length === 0 ? NONE : out;
    },
    active(now) {
      if (empty()) return false;
      prune(now);
      // Une traînée ouverte sans point (doigt posé immobile), une encre « au trait suivant » ou une encre qui attend son
      // délai (3, 10, 30 s) ne change rien à l'image.
      return trails.some((tr) => tr.dots.length > 0) || kept.some((k) => k.fadeFrom !== null && now >= k.fadeFrom);
    },
    wakeAt() {
      let at: number | null = null;
      for (const k of kept) if (k.fadeFrom !== null && (at === null || k.fadeFrom < at)) at = k.fadeFrom;
      return at;
    },
  };
}
