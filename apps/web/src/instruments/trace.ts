// OH45 (DA-4) : points des tracés d'un instrument (arc, secteur, arc fermé, cercle, segment) et leur écriture par
// `commitTrace`. Pur : ni DOM ni stockage. Points monde `x, y, p`, sens des maths (y vers le bas à l'écran).
import type { Engine } from "../engine/engine";
import { dirOf, type Pt } from "./model";

export const TRACE_PRESSURE = 0.5;
export const ARC_STEP_DEG = 2;
export const ARC_MAX_PX = 4;
export const TRACE_BLOCKED_TEXT = "Fermez d'abord la pipette, le rognage ou l'orbite";

const RAD = Math.PI / 180;

/** Arc de a0 à a1 (degrés, sens des maths), un point tous les 2° au plus et à 4 px d'écran au plus du suivant. */
export function arcPoints(c: Pt, r: number, a0: number, a1: number, zoom: number): number[] {
  const sweep = Math.abs(a1 - a0);
  const lenPx = r * sweep * RAD * Math.max(zoom, 1e-9);
  const n = Math.max(1, Math.ceil(sweep / ARC_STEP_DEG - 1e-9), Math.ceil(lenPx / ARC_MAX_PX - 1e-9));
  const out: number[] = [];
  for (let k = 0; k <= n; k++) {
    const [dx, dy] = dirOf(a0 + ((a1 - a0) * k) / n);
    out.push(c[0] + r * dx, c[1] + r * dy, TRACE_PRESSURE);
  }
  return out;
}

export function segmentPoints(a: Pt, b: Pt, zoom: number): number[] {
  const n = Math.max(1, Math.ceil((Math.hypot(b[0] - a[0], b[1] - a[1]) * Math.max(zoom, 1e-9)) / ARC_MAX_PX - 1e-9));
  const out: number[] = [];
  for (let k = 0; k <= n; k++) {
    const t = k / n;
    out.push(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, TRACE_PRESSURE);
  }
  return out;
}

/** Du centre au début de l'arc, l'arc, puis retour au centre. */
export function sectorPoints(c: Pt, r: number, a0: number, a1: number, zoom: number): number[] {
  const arc = arcPoints(c, r, a0, a1, zoom);
  const first: Pt = [arc[0]!, arc[1]!];
  const last: Pt = [arc[arc.length - 3]!, arc[arc.length - 2]!];
  return [...segmentPoints(c, first, zoom), ...arc, ...segmentPoints(last, c, zoom)];
}

/** L'arc, puis la corde qui revient au premier point. */
export function closedArcPoints(c: Pt, r: number, a0: number, a1: number, zoom: number): number[] {
  const arc = arcPoints(c, r, a0, a1, zoom);
  const first: Pt = [arc[0]!, arc[1]!];
  const last: Pt = [arc[arc.length - 3]!, arc[arc.length - 2]!];
  return [...arc, ...segmentPoints(last, first, zoom)];
}

export function circlePoints(c: Pt, r: number, zoom: number): number[] {
  return arcPoints(c, r, 0, 360, zoom);
}

/** Écrit le tracé (une étape du Stylo). Faux : refusé (pipette, rognage, orbite) ou rien à tracer ; rien n'est écrit. */
export function traceTo(engine: Pick<Engine, "commitTrace" | "traceBlocked">, pts: readonly number[] | null): boolean {
  if (pts === null || pts.length < 6 || engine.traceBlocked()) return false;
  return engine.commitTrace(pts) !== null;
}
