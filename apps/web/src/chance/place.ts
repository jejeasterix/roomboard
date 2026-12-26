// OT79 : le résultat d'un jet sur la page : le calcul en grand, puis les mots et les images, dans l'ordre affiché, en une seule
// étape (`runAll`), à une place visible et libre. Textes et images ordinaires : aucun nouveau genre d'objet. Remplace la pose du
// total seul au milieu de la vue (OH15, DA-4 ; « Poser sur la page » d'OT76), décision renversée le 2026-12-26, OT79.
import type { AssetRef, Bounds, Command, CoreDocument } from "../core/api";
import type { AssetStore } from "../core/asset-store";
import { plainSpans } from "../core/rich-text";
import { screenToWorld, worldToScreen, type Camera } from "../engine/camera";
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
  readonly engine: Pick<Engine, "runAll" | "textStyle" | "camera" | "state">;
  readonly doc: Pick<CoreDocument, "elementIds" | "bounds" | "page">;
  readonly assets: Pick<AssetStore, "put">;
  readonly stage: HTMLElement;
  readonly measure: Measure;
  /** Barres, fenêtres et dés posés. */
  busy(): readonly TakenRect[];
  /** Panneau d'options déplié, et sa place replié : il se replie si c'est lui qui gêne ; null : pas de panneau. */
  panel(): { readonly open: TakenRect; readonly folded: TakenRect; fold(): void } | null;
  /** Faux : l'onglet s'est fermé pendant la lecture d'une image. */
  alive(): boolean;
}

/** Hauteur des lettres : part du petit côté de l'écran, lisible du fond de la salle ; puis de plus en plus petit faute de place. */
const LETTER = 0.09;
const SHRINK: readonly number[] = [1, 0.8, 0.62, 0.48, 0.36];
/** Hauteur d'une image, en lettres. */
const IMAGE = 2.6;
/** Part recouverte en moins qui vaut d'écrire plus petit, ou de replier le panneau. */
const WORTH = 0.02;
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

/** Place de `w` × `h` dans `area` : la plus proche du haut, au milieu, parmi celles qui recouvrent le moins ; `over` : part
 *  recouverte. Une page peut porter des milliers d'objets : seuls ceux de la bande testée comptent, et une place déjà pire s'arrête. */
function spot(w: number, h: number, area: Bounds, taken: readonly Bounds[]): { x: number; y: number; over: number } | null {
  if (w > area.x1 - area.x0 || h > area.y1 - area.y0) return null;
  let best: { x: number; y: number; over: number; far: number } | null = null;
  const [mx, my] = [area.x1 - w, area.y1 - h];
  for (let y = area.y0; ; y = Math.min(my, y + STEP)) {
    const band = taken.filter((t) => t.y1 > y && t.y0 < y + h);
    for (let x = area.x0; ; x = Math.min(mx, x + STEP)) {
      let over = 0;
      for (const t of band) {
        over += (Math.max(0, Math.min(x + w, t.x1) - Math.max(x, t.x0)) * (Math.min(y + h, t.y1) - Math.max(y, t.y0))) / (w * h);
        if (best !== null && over > best.over) break;
      }
      const far = Math.abs(x + w / 2 - (area.x0 + area.x1) / 2) / (area.x1 - area.x0) + (y - area.y0) / (area.y1 - area.y0);
      if (best === null || over < best.over || (over === best.over && far < best.far)) best = { x, y, over, far };
      if (x >= mx) break;
    }
    if (y >= my) break;
  }
  return best;
}

interface Spot {
  readonly l: Layout;
  readonly x: number;
  readonly y: number;
  readonly over: number;
}
/** Meilleure place sur la page montrée, au plus grand possible ; `over` : part recouverte, 0 si la place est libre. */
function bestSpot(t: PlaceTarget, page: string, camera: Camera, calc: string | null, parts: readonly ResultPart[], busy: readonly TakenRect[]): Spot {
  const { width, height } = t.stage.getBoundingClientRect();
  const view = t.doc.page(page);
  const seen = visiblePageRect(camera, width, height, view === null ? null : pageFrame(view));
  const whole: Bounds = { x0: EDGE, y0: EDGE, x1: width - EDGE, y1: height - EDGE };
  let area = whole;
  if (seen !== null) {
    const [[x0, y0], [x1, y1]] = [worldToScreen(camera, seen.x0, seen.y0), worldToScreen(camera, seen.x1, seen.y1)];
    area = { x0: Math.max(EDGE, x0 + EDGE), y0: Math.max(EDGE, y0 + EDGE), x1: Math.min(width, x1) - EDGE, y1: Math.min(height, y1) - EDGE };
  }
  const taken: Bounds[] = busy.map((r) => ({ x0: r.x - EDGE, y0: r.y - EDGE, x1: r.x + r.w + EDGE, y1: r.y + r.h + EDGE }));
  // Tous les objets qui touchent l'écran : `idsInRect` ne rend que ceux qui y tiennent en entier.
  for (const id of t.doc.elementIds(page)) {
    const b = t.doc.bounds([id]);
    if (b === null) continue;
    const [[x0, y0], [x1, y1]] = [worldToScreen(camera, b.x0, b.y0), worldToScreen(camera, b.x1, b.y1)];
    if (x1 > area.x0 && x0 < area.x1 && y1 > area.y0 && y0 < area.y1) taken.push({ x0, y0, x1, y1 });
  }

  const head: readonly ResultPart[] = calc === null ? [] : [{ type: "text", text: calc }];
  /** `per` mots ou images par ligne sous le calcul ; 0 : tout sur une seule ligne. */
  const rowsOf = (per: number): (readonly ResultPart[])[] => per === 0 ? [[...head, ...parts]] : [
    ...(head.length === 0 ? [] : [head]),
    ...Array.from({ length: Math.ceil(parts.length / per) }, (_, i) => parts.slice(i * per, (i + 1) * per)),
  ];
  const pers = [...new Set([Math.max(1, parts.length), Math.max(1, Math.ceil(parts.length / 2)), Math.max(1, Math.ceil(parts.length / 3)), ...(head.length > 0 && parts.length > 0 ? [0] : [])])];
  const letter = Math.min(width, height) * LETTER;
  let best: Spot | null = null;
  search: for (const k of SHRINK)
    for (const per of pers) {
      const l = layout(rowsOf(per), letter * k, t.measure);
      const at = spot(l.w, l.h, area, taken);
      if (at === null) continue;
      if (best === null || at.over === 0 || at.over < best.over - WORTH) best = { l, ...at };
      if (at.over === 0) break search;
    }
  if (best === null) {
    // Page à peine visible : au milieu de l'écran.
    const l = layout(rowsOf(pers[0]!), letter * SHRINK.at(-1)!, t.measure);
    return { l, x: (width - l.w) / 2, y: (height - l.h) / 2, over: 0 };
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
  const busy = t.busy();
  let best = bestSpot(t, page, camera, calc, parts, busy);
  const panel = best.over > 0 ? t.panel() : null;
  if (panel !== null) {
    const { open, folded } = panel;
    const without = bestSpot(t, page, camera, calc, parts, [...busy.filter((r) => r.x !== open.x || r.y !== open.y || r.w !== open.w || r.h !== open.h), folded]);
    if (without.over < best.over - WORTH) {
      panel.fold();
      best = without;
    }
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
  // Rien n'est choisi : la barre et le panneau de l'objet couvriraient la page, et l'outil en main changerait devant la classe.
  return change === null || change.ids.length === 0 ? null : change.ids;
}
