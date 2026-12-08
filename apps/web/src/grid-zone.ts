/**
 * OK25 (C8 de la grille) : zone quadrillée, côté page. Une zone est une image (le PNG de repli, patron P3 d'OI69) qui porte
 * une grille (`SetZoneGrid`, D1) ; le cœur l'aimante et en rend les lignes, l'interface la peint (`zone-paint.ts`).
 * Ici : modèles admis (D15), grille d'un modèle (aimant allumé), boîte posée au clavier (D16), PNG de repli dessiné sans
 * DOM (D17), pose et changement de quadrillage en une étape (`placeCarrier`, `replaceCarrier`).
 */
import type { Bounds, CoreDocument, ElementView, GridLines, GridView, ImageElement, Matrix } from "./core/api";
import { invertMatrix, applyMatrix } from "./core/shapes";
import { draftOf, GRID_TEMPLATES, toGrid, withSnap, withTemplate, type GridScale, type GridTemplate } from "./grid-edit";
import { encodePngSync } from "./platform/png-encode";
import { placeCarrier, replaceCarrier, type Carrier, type CarrierDeps, type WebCommand } from "./web/web-place";

/** Nom de l'asset du PNG de repli (filtre rapide, comme `activite.png`). */
export const ZONE_ASSET_NAME = "zone-quadrillee.png";
export const ZONE_LABEL = "Zone quadrillée";
/** D15 : modèle d'une zone neuve. */
export const DEFAULT_ZONE_TEMPLATE = "grands-carreaux";
/** D16 : zone posée au clavier, en cases du modèle, jamais sous `ZONE_MIN` unités de page. */
export const ZONE_COLS = 8;
export const ZONE_ROWS = 5;
export const ZONE_MIN: readonly [number, number] = [320, 200];
/** Plus grand côté du PNG de repli, en pixels : au-delà, il est dessiné moins dense (l'image reste à la même taille). */
export const ZONE_PNG_MAX = 1024;

export type ZoneElement = ImageElement & { readonly zone: GridView };
export const isZone = (el: ElementView | null | undefined): el is ZoneElement => el?.kind === "image" && el.zone !== undefined;

/** D15 : les modèles du Créateur, sauf le Repère (ses axes sont ceux de la page, C4). */
export const ZONE_TEMPLATES: readonly GridTemplate[] = Object.freeze(GRID_TEMPLATES.filter((t) => t.axes !== true));
export const zoneTemplate = (id: string): GridTemplate => ZONE_TEMPLATES.find((t) => t.id === id) ?? ZONE_TEMPLATES.find((t) => t.id === DEFAULT_ZONE_TEMPLATE)!;

/** Grille d'une zone au modèle `t` pour une page d'échelle `s` : origine au coin de la zone, aimant allumé (D15). */
export function zoneGrid(t: GridTemplate, s: GridScale): GridView {
  return toGrid(withSnap(withTemplate(draftOf(null), t, s), true))!;
}

/** Modèle que montre la grille d'une zone (même type, pas, sous-division et couleur), ou null. */
export function zoneTemplateOf(g: GridView, s: GridScale): GridTemplate | null {
  // Clés triées : le cœur rend les niveaux dans l'ordre de ses champs, pas celui de `toGrid`.
  const canon = (g: GridView): string => JSON.stringify(g.levels, (_k, v: unknown) => (v !== null && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v));
  const same = (a: GridView, b: GridView): boolean => canon(a) === canon(b);
  return ZONE_TEMPLATES.find((t) => same(zoneGrid(t, s), g)) ?? null;
}

/** Pas de tête de la grille (x, y), pour compter des cases. */
const stepOf = (g: GridView): [number, number] => [g.levels[0]?.spacingX ?? 1, g.levels[0]?.spacingY ?? 1];

/** D16 : boîte d'une zone posée au clavier, centrée en `center`, en cases entières, ramenée dans `page` s'il borne. */
export function zoneBox(center: { readonly x: number; readonly y: number }, g: GridView, page: Bounds | null): Bounds {
  const [sx, sy] = stepOf(g);
  const w = Math.ceil(Math.max(ZONE_COLS * sx, ZONE_MIN[0]) / sx - 1e-9) * sx;
  const h = Math.ceil(Math.max(ZONE_ROWS * sy, ZONE_MIN[1]) / sy - 1e-9) * sy;
  let x = center.x - w / 2;
  let y = center.y - h / 2;
  if (page !== null) {
    x = Math.max(page.x0, Math.min(x, page.x1 - w));
    y = Math.max(page.y0, Math.min(y, page.y1 - h));
  }
  return { x0: x, y0: y, x1: x + w, y1: y + h };
}

/** Taille en pixels du PNG d'une zone `w` × `h` (unités de page) et matrice qui le pose sur `box`. */
export function zoneImage(box: Bounds): { readonly w: number; readonly h: number; readonly matrix: Matrix } {
  const bw = box.x1 - box.x0;
  const bh = box.y1 - box.y0;
  const k = Math.min(1, ZONE_PNG_MAX / Math.max(bw, bh));
  const w = Math.max(1, Math.round(bw * k));
  const h = Math.max(1, Math.round(bh * k));
  return { w, h, matrix: [bw / w, 0, 0, bh / h, box.x0, box.y0] };
}

/** `#rrggbb` ou `#rrggbbaa` → [r, g, b, a] ; toute autre couleur : noir opaque. */
function rgba(c: string): [number, number, number, number] {
  const m = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(c);
  if (m === null) return [0, 0, 0, 255];
  const n = Number.parseInt(m[1]!, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, m[2] === undefined ? 255 : Number.parseInt(m[2], 16)];
}

/**
 * Pixels RGBA (fond transparent) des lignes `lines` (unités de page) d'une image `w` × `h` placée par `matrix` : chaque
 * point est ramené dans l'image par la matrice inverse ; trait de `max(1, round(lineWidth))` pixels, point carré du double.
 * Sans DOM : le repli se dessine aussi dans les essais et la CLI.
 */
export function zonePixels(lines: GridLines | null, matrix: Matrix, w: number, h: number): Uint8Array {
  const out = new Uint8Array(w * h * 4);
  const inv = invertMatrix(matrix);
  if (lines === null || inv === null) return out;
  const put = (px: number, py: number, size: number, c: readonly [number, number, number, number]): void => {
    const x0 = Math.floor(px - size / 2);
    const y0 = Math.floor(py - size / 2);
    for (let y = Math.max(0, y0); y < Math.min(h, y0 + size); y++) {
      for (let x = Math.max(0, x0); x < Math.min(w, x0 + size); x++) {
        const i = (y * w + x) * 4;
        if (c[3] < out[i + 3]!) continue;
        out[i] = c[0];
        out[i + 1] = c[1];
        out[i + 2] = c[2];
        out[i + 3] = c[3];
      }
    }
  };
  for (const l of lines.levels) {
    const [r, g, b, a] = rgba(l.color);
    const c = [r, g, b, Math.round(a * l.alpha)] as const;
    const width = Math.max(1, Math.round(l.lineWidth));
    for (let i = 0; i + 3 < l.segments.length; i += 4) {
      const [x0, y0] = applyMatrix(inv, l.segments[i]!, l.segments[i + 1]!);
      const [x1, y1] = applyMatrix(inv, l.segments[i + 2]!, l.segments[i + 3]!);
      const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2));
      for (let k = 0; k <= n; k++) put(x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n, width, c);
    }
    for (let i = 0; i + 1 < l.dots.length; i += 2) {
      const [x, y] = applyMatrix(inv, l.dots[i]!, l.dots[i + 1]!);
      put(x, y, 2 * width, c);
    }
  }
  return out;
}

/** OK25 (D20) : bord de la zone, de la couleur et de l'épaisseur de son premier niveau, calé sur les pixels comme ses
 *  lignes : on voit où la zone s'arrête, même quand ses bords droit et bas ne tombent pas sur une ligne. Grille invisible
 *  ou sans niveau : aucun bord. */
export function zoneEdge(g: GridView, m: Matrix, w: number, h: number): GridLines | null {
  const head = g.levels[0];
  if (!g.visible || head === undefined) return null;
  const p = (x: number, y: number): [number, number] => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
  const [a, b, c, d] = [p(0, 0), p(w, 0), p(w, h), p(0, h)];
  return { above: false, levels: [{ color: head.color, line: "solid", alpha: 1, lineWidth: head.lineWidth, segments: [...a, ...b, ...b, ...c, ...c, ...d, ...d, ...a], dots: [] }] };
}

/** PNG de repli d'une zone : ses lignes, à la taille en pixels de l'image ; familles sous 2 px sautées. */
export function zonePng(doc: Pick<CoreDocument, "zoneLines">, g: GridView, matrix: Matrix, w: number, h: number): Uint8Array {
  const unit = Math.hypot(matrix[0], matrix[1]);
  const lines = doc.zoneLines(g, matrix, w, h, 2 * unit, 4 * unit);
  // D20 : le bord, comme à l'écran.
  const edge = zoneEdge(g, matrix, w, h);
  const all: GridLines | null = lines === null ? edge : { ...lines, levels: [...lines.levels, ...(edge?.levels ?? [])] };
  return encodePngSync(w, h, 4, zonePixels(all, matrix, w, h));
}

export type ZoneDeps = CarrierDeps & { readonly doc: Pick<CoreDocument, "zoneLines"> };

const carrier = (d: ZoneDeps, g: GridView, matrix: Matrix, w: number, h: number): Carrier => ({
  blob: new Blob([zonePng(d.doc, g, matrix, w, h) as BlobPart], { type: "image/png" }),
  name: ZONE_ASSET_NAME,
});
const setGrid = (g: GridView): WebCommand => (created) => ({ type: "SetZoneGrid", id: created[0] ?? "", grid: g });

/** Pose d'une zone sur `box` (unités de page) : l'image de repli puis sa grille, une étape ; id posé ou null. */
export function placeZone(d: ZoneDeps, page: string, g: GridView, box: Bounds): Promise<string | null> {
  const { w, h, matrix } = zoneImage(box);
  return placeCarrier(d, page, carrier(d, g, matrix, w, h), matrix, w, h, [setGrid(g)]);
}

/** Quadrillage changé (D17) : image redessinée à la même boîte, même rang, et grille, une étape ; nouvel id ou null. */
export function replaceZoneGrid(d: ZoneDeps, id: string, g: GridView): Promise<string | null> {
  const old = d.element(id);
  if (old === null) return Promise.resolve(null);
  const m = old.el.transform;
  // m2 de la relecture : l'aspect de l'image (transparence, lien, copie au glisser) suit la zone redessinée.
  const l = old.el.look;
  const patch = { ...(l?.opacity !== undefined ? { opacity: l.opacity } : {}), ...(l?.link !== undefined ? { link: l.link } : {}), ...(l?.dragCopy === true ? { dragCopy: true } : {}) };
  const keep: WebCommand[] = Object.keys(patch).length === 0 ? [] : [(created) => ({ type: "SetStyle", ids: created.slice(0, 1), patch })];
  return replaceCarrier(d, id, (w, h) => Promise.resolve(carrier(d, g, m, w, h)), [setGrid(g), ...keep]);
}
