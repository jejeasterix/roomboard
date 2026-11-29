/** Repère (OG73, D28 à D33) : fonctions pures du niveau de grille « axes » ; le cœur le garde sans le connaître. */
import { AXES_KIND, type GridLevel, type GridView } from "../core/api";

/** Premier niveau « axes » d'une grille ; aucun : null. */
export function axesOf(grid: GridView | null | undefined): GridLevel | null {
  return grid?.levels.find((l) => l.kind === AXES_KIND) ?? null;
}

/** Coordonnées du repère d'un point de la page (y vers le haut, une unité = un pas). */
export function coordsOf(axes: GridLevel, x: number, y: number): readonly [number, number] {
  return [(x - axes.originX) / axes.spacingX, (axes.originY - y) / axes.spacingY];
}

/** Nombre au centième, virgule décimale, vrai signe moins ; jamais « −0 ». */
export function coordText(v: number): string {
  const r = Math.round(v * 100) / 100;
  if (r === 0 || !Number.isFinite(r)) return "0";
  return String(r).replace(".", ",").replace("-", "−");
}

/** « A (2 ; 3) » ; sans repère : le nom seul. */
export function pointLabel(name: string, xy: readonly [number, number] | null): string {
  return xy === null ? name : `${name} (${coordText(xy[0])} ; ${coordText(xy[1])})`;
}

const NAME = /^([A-Z]\d*)(\s*\(|$)/;

/** Premier nom libre : A à Z, puis A1 à Z1, A2… ; un texte compte s'il commence par un nom suivi de « ( » ou de sa fin. */
export function nextPointName(texts: readonly string[]): string {
  const used = new Set<string>();
  for (const t of texts) {
    const m = NAME.exec(t);
    if (m?.[1] !== undefined) used.add(m[1]);
  }
  for (let round = 0; ; round++) {
    for (let i = 0; i < 26; i++) {
      const name = `${String.fromCharCode(65 + i)}${round === 0 ? "" : round}`;
      if (!used.has(name)) return name;
    }
  }
}

/** Niveau « axes » neuf : traits de 2 px, pleins, sans aimantation. */
export function axesLevel(origin: readonly [number, number], spacing: number, color: string): GridLevel {
  return { kind: AXES_KIND, spacingX: spacing, spacingY: spacing, originX: origin[0], originY: origin[1], color, line: "solid", lineWidth: 2, snap: false, visible: true };
}

/** Nœud le plus proche de `v` sur une famille de pas `sp` partant de `o`, borné à [lo, hi] quand un nœud y tombe. */
export function nearestNode(v: number, o: number, sp: number, lo = -Infinity, hi = Infinity): number {
  const k = Math.round((v - o) / sp);
  const kmin = Math.ceil((lo - o) / sp);
  const kmax = Math.floor((hi - o) / sp);
  return o + (kmin <= kmax ? Math.min(kmax, Math.max(kmin, k)) : k) * sp;
}

/** Grille dont seul le niveau « axes » change d'origine. */
export function withOrigin(grid: GridView, x: number, y: number): GridView {
  return { ...grid, levels: grid.levels.map((l) => (l.kind === AXES_KIND ? { ...l, originX: x, originY: y } : l)) };
}
