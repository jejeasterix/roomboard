// OT79 : le résultat d'un jet sur la page : le calcul en grand, puis les mots et les images, dans l'ordre affiché, en une seule
// étape (`runAll`), à une place visible et libre. Textes et images ordinaires : aucun nouveau genre d'objet. Remplace la pose du
// total seul au milieu de la vue (OH15, DA-4 ; « Poser sur la page » d'OT76), décision renversée le 2026-12-26, OT79.
import type { AssetRef, Bounds, Command, CoreDocument } from "../core/api";
import type { AssetStore } from "../core/asset-store";
import { plainSpans } from "../core/rich-text";
import { screenToWorld, worldToScreen } from "../engine/camera";
import type { Engine } from "../engine/engine";
import { pageFrame, visiblePageRect } from "../engine/page";
import { layoutRich, richBoxHeight, type Measure } from "../engine/text-layout";
import type { DiePicture } from "./dice/kinds";

export type ResultPart = { readonly type: "text"; readonly text: string } | { readonly type: "image"; readonly picture: DiePicture };
/** Place prise, en px de la scène. */
export interface TakenRect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}
export interface PlaceTarget {
  readonly engine: Pick<Engine, "runAll" | "select" | "textStyle" | "camera" | "state">;
  readonly doc: Pick<CoreDocument, "idsInRect" | "bounds" | "page">;
  readonly assets: Pick<AssetStore, "put">;
  readonly stage: HTMLElement;
  readonly measure: Measure;
  /** Barres, fenêtres et dés posés. */
  busy(): readonly TakenRect[];
  /** Faux : l'onglet s'est fermé pendant la lecture d'une image. */
  alive(): boolean;
}

/** Hauteur des lettres : part du petit côté de l'écran, lisible du fond de la salle ; puis de plus en plus petit faute de place. */
const LETTER = 0.09;
const SHRINK: readonly number[] = [1, 0.8, 0.62, 0.48, 0.36];
/** Hauteur d'une image, en lettres. */
const IMAGE = 2.6;
const EDGE = 12;
const STEP = 24;

interface Laid extends TakenRect {
  readonly part: ResultPart;
}
interface Layout {
  readonly w: number;
  readonly h: number;
  readonly px: number;
  readonly items: readonly Laid[];
}

/** Le calcul sur sa ligne, puis `per` mots ou images par ligne ; tout en px de la scène, lignes centrées. */
function layout(rows: readonly (readonly ResultPart[])[], px: number, measure: Measure): Layout {
  const gap = px * 0.5;
  let y = 0;
  let wide = 0;
  const lines = rows.map((row) => {
    let x = 0;
    const l = row.map((part): Laid => {
      const k = part.type === "text" ? 1 : Math.min((IMAGE * px) / part.picture.h, (IMAGE * 1.6 * px) / part.picture.w);
      const [w, h] = part.type === "text" ? [measure(part.text, px) + px / 2, richBoxHeight(layoutRich(plainSpans(part.text), { size: px }, Infinity, measure))] : [part.picture.w * k, part.picture.h * k];
      const it = { part, x, y, w, h };
      x += w + gap;
      return it;
    });
    const tall = Math.max(...l.map((i) => i.h));
    y += tall + gap * 0.4;
    wide = Math.max(wide, x - gap);
    return l.map((i) => ({ ...i, y: i.y + (tall - i.h) / 2, row: x - gap }));
  });
  return { w: wide, h: y - gap * 0.4, px, items: lines.flat().map(({ row, ...i }) => ({ ...i, x: i.x + (wide - row) / 2 })) };
}

/** Place de `w` × `h` dans `area` : la plus proche du haut, au milieu, parmi celles qui recouvrent le moins. */
function spot(w: number, h: number, area: Bounds, taken: readonly Bounds[]): { x: number; y: number; over: number } | null {
  if (w > area.x1 - area.x0 || h > area.y1 - area.y0) return null;
  let best: { x: number; y: number; over: number; far: number } | null = null;
  const [mx, my] = [area.x1 - w, area.y1 - h];
  for (let y = area.y0; ; y = Math.min(my, y + STEP)) {
    for (let x = area.x0; ; x = Math.min(mx, x + STEP)) {
      let over = 0;
      for (const t of taken) over += Math.max(0, Math.min(x + w, t.x1) - Math.max(x, t.x0)) * Math.max(0, Math.min(y + h, t.y1) - Math.max(y, t.y0));
      const far = Math.abs(x + w / 2 - (area.x0 + area.x1) / 2) / (area.x1 - area.x0) + (y - area.y0) / (area.y1 - area.y0);
      if (best === null || over < best.over || (over === best.over && far < best.far)) best = { x, y, over, far };
      if (x >= mx) break;
    }
    if (y >= my) break;
  }
  return best;
}

/** Écrit `calc` et `parts` ; rend les objets écrits, ou null (rien à écrire, refus, onglet fermé). */
export async function placeResult(t: PlaceTarget, calc: string | null, parts: readonly ResultPart[]): Promise<readonly string[] | null> {
  if (calc === null && parts.length === 0) return null;
  const refs = new Map<DiePicture, AssetRef>();
  for (const p of parts)
    if (p.type === "image" && !refs.has(p.picture)) refs.set(p.picture, { id: await t.assets.put(p.picture.blob), name: p.picture.name, mime: p.picture.blob.type, size: p.picture.blob.size });
  if (!t.alive()) return null;

  const page = t.engine.state().page;
  const camera = t.engine.camera();
  const { width, height } = t.stage.getBoundingClientRect();
  const view = t.doc.page(page);
  const seen = visiblePageRect(camera, width, height, view === null ? null : pageFrame(view));
  const whole: Bounds = { x0: EDGE, y0: EDGE, x1: width - EDGE, y1: height - EDGE };
  let area = whole;
  if (seen !== null) {
    const [[x0, y0], [x1, y1]] = [worldToScreen(camera, seen.x0, seen.y0), worldToScreen(camera, seen.x1, seen.y1)];
    area = { x0: Math.max(EDGE, x0 + EDGE), y0: Math.max(EDGE, y0 + EDGE), x1: Math.min(width, x1) - EDGE, y1: Math.min(height, y1) - EDGE };
  }
  const [vx0, vy0] = screenToWorld(camera, 0, 0);
  const [vx1, vy1] = screenToWorld(camera, width, height);
  const taken: Bounds[] = t.busy().map((r) => ({ x0: r.x - EDGE, y0: r.y - EDGE, x1: r.x + r.w + EDGE, y1: r.y + r.h + EDGE }));
  for (const id of t.doc.idsInRect(page, { x0: vx0, y0: vy0, x1: vx1, y1: vy1 })) {
    const b = t.doc.bounds([id]);
    if (b === null) continue;
    const [[x0, y0], [x1, y1]] = [worldToScreen(camera, b.x0, b.y0), worldToScreen(camera, b.x1, b.y1)];
    taken.push({ x0, y0, x1, y1 });
  }

  const rowsOf = (per: number): ResultPart[][] => [
    ...(calc === null ? [] : [[{ type: "text" as const, text: calc }]]),
    ...Array.from({ length: Math.ceil(parts.length / per) }, (_, i) => parts.slice(i * per, (i + 1) * per)),
  ];
  const pers = parts.length < 2 ? [1] : [...new Set([parts.length, Math.ceil(parts.length / 2), Math.ceil(parts.length / 3)])];
  const letter = Math.min(width, height) * LETTER;
  let best: { l: Layout; x: number; y: number; over: number } | null = null;
  search: for (const k of SHRINK)
    for (const per of pers) {
      const l = layout(rowsOf(per), letter * k, t.measure);
      const at = spot(l.w, l.h, area, taken);
      if (at === null) continue;
      if (best === null || at.over < best.over) best = { l, ...at };
      if (at.over === 0) break search;
    }
  if (best === null) {
    // Page à peine visible : au milieu de l'écran.
    const l = layout(rowsOf(pers[0]!), letter * SHRINK.at(-1)!, t.measure);
    best = { l, x: (width - l.w) / 2, y: (height - l.h) / 2, over: 0 };
  }

  const { l, x: left, y: top } = best;
  const size = Math.round(l.px / camera.zoom);
  const { color } = t.engine.textStyle();
  const cmds = l.items.map((i): Command => {
    const [x, y] = screenToWorld(camera, left + i.x, top + i.y);
    if (i.part.type === "image") {
      const { w, h } = i.part.picture;
      const k = i.w / camera.zoom / w;
      return { type: "AddImage", page, asset: refs.get(i.part.picture)!, w, h, matrix: [k, 0, 0, k, x, y] };
    }
    const { text } = i.part;
    const spans = plainSpans(text);
    const boxWidth = Math.ceil(t.measure(text, size) + size / 2);
    return { type: "SetText", page, id: null, x, y, content: text, color, size, boxWidth, boxHeight: Math.ceil(richBoxHeight(layoutRich(spans, { size }, boxWidth, t.measure))), spans };
  });
  const change = t.engine.runAll(cmds);
  if (change === null || change.ids.length === 0) return null;
  t.engine.select(change.ids);
  return change.ids;
}
