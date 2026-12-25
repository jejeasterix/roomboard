/**
 * Cadres (OI68, DA3) : ordre des diapos, noms, membres, chevauchement, A4, création en lot, collage ; sans DOM.
 *
 * Un cadre est un inconnu `frame` sans forme pour le cœur (D27) : sa boîte se calcule de sa vue (`transform` × `w`, `h`,
 * D39). L'ordre des cadres dans la page EST l'ordre des diapos (D6) ; un cadre sans nom s'appelle « Diapo N » (D7).
 * L'appartenance n'est jamais enregistrée (D4, DA2) : un élément est membre du cadre qui contient le centre de sa boîte,
 * relu du document à chaque appel. Ni champ par élément (patron `cell` de 0322), ni liste de membres gardée ici ; un
 * appelant qui veut un cache le tient par version du document et par page (patron D28 de `tools/cell-drop.ts`).
 *
 * Réutilisation : `core/api.ts:577` (`elementIdsOfKind`, confirmé par `element`) ; `instruments/units.ts:21,50`
 * (`scaleOf`, `mmToWorld`) ; `tools/handles.ts:125` (`transformBounds`) ; `engine.ts:1156-1164` (`mergeChange`, recopié
 * en `mergeChanges` exporté) ; `frame-template.ts` (`FRAME_TEMPLATE_IDS`).
 */
import type { Bounds, Change, CoreDocument, ElementView, PageView, UnknownElement } from "../core/api";
import { mmToWorld, scaleOf } from "../instruments/units";
import { FRAME_TEMPLATE_IDS } from "./frame-template";
import { transformBounds } from "./tools/handles";

export const FRAME_KIND = "frame";
/** Marge entre deux cadres posés côte à côte, et autour d'une enveloppe (D5, D12, D19). */
export const FRAME_GAP = 32;
/** Préfixe du nom automatique d'un cadre, « Diapo N » (D7). */
export const SLIDE_PREFIX = "Diapo";
export const A4_MM: readonly [number, number] = [210, 297];
export const FRAME_OVERLAP_MESSAGE = "Deux cadres ne peuvent pas se chevaucher.";
/** D16 : demi-bande du bord, en pixels d'écran (doigt, souris), et hauteur de la bande du nom au-dessus du bord haut. */
export const FRAME_EDGE_TOUCH_PX = 24;
export const FRAME_EDGE_MOUSE_PX = 8;
export const FRAME_NAME_PX = 24;

export type FrameShape = "free" | "portrait" | "landscape";
export type A4Orientation = "portrait" | "landscape";
export interface SlideFrame {
  readonly id: string;
  readonly rect: Bounds;
  readonly name: string | null;
  readonly label: string;
  readonly a4: A4Orientation | null;
}
/** Écritures d'un lot qui ont changé la version (une étape d'annulation chacune). */
export interface Tally {
  steps: number;
}
export interface FrameWrite {
  readonly change: Change;
  readonly id: string;
}

export function isFrameView(v: ElementView | null | undefined): v is UnknownElement {
  return v !== null && v !== undefined && v.kind === "unknown" && v.unknown.sourceKind === FRAME_KIND;
}

export function frameRectOf(v: UnknownElement): Bounds {
  return transformBounds(v.transform, { x0: 0, y0: 0, x1: v.unknown.w, y1: v.unknown.h });
}

/** Écart relatif admis entre les échelles x et y d'un cadre A4 (arrondis d'un redimensionnement proportionnel). */
const A4_RATIO_TOLERANCE = 1e-3;

/** A4 : vue 210 × 297 (ou 297 × 210) du gabarit ET transformation qui garde ce rapport. Étiré sans garder ses proportions
 *  (échelles x et y différentes), le cadre n'est plus un A4 : l'export prend sa taille propre, le redimensionnement est libre. */
export function a4Of(v: UnknownElement): A4Orientation | null {
  const [a, b] = A4_MM;
  const { w, h } = v.unknown;
  const shape: A4Orientation | null = w === a && h === b ? "portrait" : w === b && h === a ? "landscape" : null;
  if (shape === null) return null;
  const [m0 = 1, m1 = 0, m2 = 0, m3 = 1] = v.transform;
  const sx = Math.hypot(m0, m1);
  const sy = Math.hypot(m2, m3);
  return Math.abs(sx - sy) <= A4_RATIO_TOLERANCE * Math.max(sx, sy) ? shape : null;
}

function slideOf(v: UnknownElement, rank: number): SlideFrame {
  const name = v.unknown.label !== undefined && v.unknown.label !== "" ? v.unknown.label : null;
  return { id: v.id, rect: frameRectOf(v), name, label: name ?? `${SLIDE_PREFIX} ${rank}`, a4: a4Of(v) };
}

/** Cadres dans l'ordre des vues données (ordre de la page) ; rang compté parmi les cadres, à partir de 1. */
export function slideFramesOfViews(views: readonly ElementView[]): readonly SlideFrame[] {
  const out: SlideFrame[] = [];
  for (const v of views) if (isFrameView(v)) out.push(slideOf(v, out.length + 1));
  return out;
}

export function slideFrames(doc: Pick<CoreDocument, "elementIdsOfKind" | "element">, page: string): readonly SlideFrame[] {
  const out: SlideFrame[] = [];
  for (const id of doc.elementIdsOfKind(page, FRAME_KIND)) {
    const v = doc.element(id);
    if (isFrameView(v)) out.push(slideOf(v, out.length + 1));
  }
  return out;
}

const inside = (r: Bounds, x: number, y: number): boolean => x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1;

/** Cadre qui contient (x, y), bords compris ; le plus haut d'abord. */
export function frameAt(frames: readonly SlideFrame[], x: number, y: number): SlideFrame | null {
  for (let k = frames.length - 1; k >= 0; k--) {
    const f = frames[k];
    if (f !== undefined && inside(f.rect, x, y)) return f;
  }
  return null;
}

/** Élément → cadre qui contient le centre de sa boîte (`bounds([id])`), relu du document ; un cadre n'est jamais membre. */
export function frameMembers(
  doc: Pick<CoreDocument, "elementIds" | "element" | "bounds">,
  page: string,
  frames: readonly SlideFrame[],
): ReadonlyMap<string, string> {
  const out = new Map<string, string>();
  if (frames.length === 0) return out;
  const frameIds = new Set(frames.map((f) => f.id));
  for (const id of doc.elementIds(page)) {
    if (frameIds.has(id)) continue;
    // Le cœur ne rend aucune boîte pour un cadre (D27) : un cadre hors de `frames` n'est pas membre non plus.
    const b = doc.bounds([id]);
    if (b === null) continue;
    const f = frameAt(frames, (b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2);
    if (f !== null) out.set(id, f.id);
  }
  return out;
}

/** `ids` et les membres des cadres qu'ils contiennent, dans l'ordre de la page ; sans cadre dans `ids` : `ids` tels quels. */
export function carriedIds(
  doc: Pick<CoreDocument, "elementIdsOfKind" | "element" | "elementIds" | "bounds">,
  page: string,
  ids: readonly string[],
): string[] {
  const frames = slideFrames(doc, page);
  const chosen = new Set(frames.filter((f) => ids.includes(f.id)).map((f) => f.id));
  if (chosen.size === 0) return [...ids];
  const wanted = new Set(ids);
  for (const [id, f] of frameMembers(doc, page, frames)) if (chosen.has(f)) wanted.add(id);
  const ordered = doc.elementIds(page).filter((id) => wanted.has(id));
  const onPage = new Set(ordered);
  return [...ordered, ...ids.filter((id) => !onPage.has(id))];
}

/** Recouvrement strict : deux bords qui se touchent ne chevauchent pas (D5). */
export function overlaps(frames: readonly SlideFrame[], rect: Bounds, except?: ReadonlySet<string>): boolean {
  return frames.some(
    (f) => except?.has(f.id) !== true && rect.x0 < f.rect.x1 && f.rect.x0 < rect.x1 && rect.y0 < f.rect.y1 && f.rect.y0 < rect.y1,
  );
}

const union = (a: Bounds | null, b: Bounds): Bounds =>
  a === null ? b : { x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) };

/** D39 : `bounds` du cœur, la boîte d'un cadre calculée de sa vue. */
export function frameAwareBounds(doc: Pick<CoreDocument, "bounds" | "element">): CoreDocument["bounds"] {
  return (ids) => {
    let out: Bounds | null = null;
    const rest: string[] = [];
    for (const id of ids) {
      const v = doc.element(id);
      if (isFrameView(v)) out = union(out, frameRectOf(v));
      else rest.push(id);
    }
    const core = rest.length === 0 ? null : doc.bounds(rest);
    return core === null ? out : union(out, core);
  };
}

/** D16 : cadre choisi par la bande de son nom (au-dessus du bord haut) ou par son bord, jamais par l'intérieur. */
export function frameHit(frames: readonly SlideFrame[], x: number, y: number, zoom: number, touch: boolean): string | null {
  const z = zoom > 0 ? zoom : 1;
  const tol = (touch ? FRAME_EDGE_TOUCH_PX : FRAME_EDGE_MOUSE_PX) / z;
  const nameBand = FRAME_NAME_PX / z;
  for (let k = frames.length - 1; k >= 0; k--) {
    const f = frames[k];
    if (f === undefined) continue;
    const r = f.rect;
    if (x >= r.x0 && x <= r.x1 && y >= r.y0 - nameBand && y < r.y0) return f.id;
    const near = x >= r.x0 - tol && x <= r.x1 + tol && y >= r.y0 - tol && y <= r.y1 + tol;
    const deep = x > r.x0 + tol && x < r.x1 - tol && y > r.y0 + tol && y < r.y1 - tol;
    if (near && !deep) return f.id;
  }
  return null;
}

/** Document vu par la sélection : `bounds` (D39), `snapBox` (OT70), `hitTest` (D16 puis le cœur), `idsInRect` (+ cadres contenus entiers). */
export function frameAwareDoc(doc: CoreDocument, view: () => { readonly zoom: number; readonly touch: boolean }): CoreDocument {
  const bounds = frameAwareBounds(doc);
  // Dans la bande du bord intérieure (24 px au doigt), un élément touché par le cœur l'emporte : un petit élément posé
  // près du bord reste choisissable. La bande du nom (au-dessus du bord haut) et la bande extérieure restent au cadre.
  const hitTest: CoreDocument["hitTest"] = (page, x, y, tol) => {
    const { zoom, touch } = view();
    const frames = slideFrames(doc, page);
    const id = frameHit(frames, x, y, zoom, touch);
    if (id === null) return doc.hitTest(page, x, y, tol);
    const inside = (r: Bounds): boolean => x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1;
    const r = frames.find((f) => f.id === id)?.rect;
    if (r !== undefined && inside(r)) return doc.hitTest(page, x, y, tol) ?? id;
    // Bande extérieure de `id` (hors bande du nom) posée sur un autre cadre (cadres collés) : un élément touché par le
    // cœur à l'intérieur de cet autre cadre l'emporte aussi.
    const inName = r !== undefined && x >= r.x0 && x <= r.x1 && y < r.y0 && y >= r.y0 - FRAME_NAME_PX / (zoom > 0 ? zoom : 1);
    if (!inName && frames.some((f) => f.id !== id && inside(f.rect))) return doc.hitTest(page, x, y, tol) ?? id;
    return id;
  };
  const idsInRect: CoreDocument["idsInRect"] = (page, rect) => {
    const core = doc.idsInRect(page, rect);
    const whole = slideFrames(doc, page).filter(
      (f) => f.rect.x0 >= rect.x0 && f.rect.x1 <= rect.x1 && f.rect.y0 >= rect.y0 && f.rect.y1 <= rect.y1,
    );
    if (whole.length === 0) return core;
    const wanted = new Set([...core, ...whole.map((f) => f.id)]);
    return doc.elementIds(page).filter((id) => wanted.has(id));
  };
  // OT70 : la boîte d'accroche d'un cadre est la sienne ; sans elle, un cadre ne s'accrochait à rien.
  const snapBox: CoreDocument["snapBox"] = (ids) => {
    const rects = ids.flatMap((id) => {
      const v = doc.element(id);
      return isFrameView(v) ? [frameRectOf(v)] : [];
    });
    return rects.reduce<Bounds | null>(union, doc.snapBox(ids));
  };
  const own: Partial<Record<keyof CoreDocument, unknown>> = { bounds, hitTest, idsInRect, snapBox };
  return new Proxy(doc, {
    get(target, prop, _receiver) {
      if (typeof prop === "string" && prop in own) return own[prop as keyof CoreDocument];
      const value: unknown = Reflect.get(target, prop, target);
      return typeof value === "function" ? (value as (...args: unknown[]) => unknown).bind(target) : value;
    },
  });
}

/** D19 : taille monde d'un A4 sur `page` (échelle `perMm` de la page). */
export function a4Size(page: PageView | null, o: A4Orientation): readonly [number, number] {
  const scale = scaleOf(page, null);
  const [a, b] = A4_MM;
  const w = mmToWorld(scale, a);
  const h = mmToWorld(scale, b);
  return o === "portrait" ? [w, h] : [h, w];
}

/** Part de la vue que prend un Cadre A4 posé, sur l'axe qui limite (essai navigateur : un A4 à taille réelle sortait de
 *  la vue, son nom avec). */
export const A4_VIEW_SHARE = 0.8;

/** Taille monde d'un A4 qui tient dans une vue de `vw` × `vh` (monde) : `A4_VIEW_SHARE` de la vue sur l'axe qui limite,
 *  proportions A4 exactes. Seule la transformation du cadre change : sa taille propre reste 210 × 297 (`a4Of`, export). */
export function a4FitSize(o: A4Orientation, vw: number, vh: number): readonly [number, number] {
  const [a, b] = o === "portrait" ? A4_MM : [A4_MM[1], A4_MM[0]];
  const k = A4_VIEW_SHARE * Math.min(vw / a, vh / b);
  return [a * k, b * k];
}

/** D19 : boîte centrée sur `center` ; si elle chevauche un cadre, à droite du plus à droite, à hauteur du dernier cadre. */
export function placeRect(w: number, h: number, center: readonly [number, number], frames: readonly SlideFrame[]): Bounds {
  const [cx, cy] = center;
  const centered: Bounds = { x0: cx - w / 2, y0: cy - h / 2, x1: cx + w / 2, y1: cy + h / 2 };
  const last = frames[frames.length - 1];
  if (last === undefined || !overlaps(frames, centered)) return centered;
  const x0 = Math.max(...frames.map((f) => f.rect.x1)) + FRAME_GAP;
  const y0 = last.rect.y0;
  return { x0, y0, x1: x0 + w, y1: y0 + h };
}

/** Enveloppe d'un cadre autour d'une boîte : marge `FRAME_GAP` de chaque côté. */
export function wrapRect(b: Bounds): Bounds {
  return { x0: b.x0 - FRAME_GAP, y0: b.y0 - FRAME_GAP, x1: b.x1 + FRAME_GAP, y1: b.y1 + FRAME_GAP };
}

/** D12 : déplacement qui pose `member` à droite de `frame` (+ `FRAME_GAP`) ; si son centre y tombe dans un cadre, à
 *  droite du cadre le plus à droite. */
export function unwrapDelta(member: Bounds, frame: Bounds, frames: readonly SlideFrame[]): readonly [number, number] {
  const w = member.x1 - member.x0;
  const cy = (member.y0 + member.y1) / 2;
  let x0 = frame.x1 + FRAME_GAP;
  if (frameAt(frames, x0 + w / 2, cy) !== null) x0 = Math.max(frame.x1, ...frames.map((f) => f.rect.x1)) + FRAME_GAP;
  return [x0 - member.x0, 0];
}

/** `to` de `Restack` pour `id` seul : juste au-dessus du plus haut de `before` dans `stack` ; 0 sans cadre. */
export function rankAfterFrames(stack: readonly string[], id: string, before: readonly SlideFrame[]): number {
  const rest = stack.filter((s) => s !== id);
  const ids = new Set(before.map((f) => f.id));
  let top = -1;
  rest.forEach((s, k) => {
    if (ids.has(s)) top = k;
  });
  return top + 1;
}

/** `to` de `Restack` qui monte ou descend `id` d'un cran parmi les cadres ; null au bout ou si `id` n'est pas un cadre. */
export function frameStepTo(stack: readonly string[], frames: readonly SlideFrame[], id: string, dir: "up" | "down"): number | null {
  const order = frames.map((f) => f.id);
  const k = order.indexOf(id);
  if (k < 0) return null;
  const neighbour = order[dir === "up" ? k + 1 : k - 1];
  if (neighbour === undefined) return null;
  const j = stack.filter((s) => s !== id).indexOf(neighbour);
  if (j < 0) return null;
  return dir === "up" ? j + 1 : j;
}

/** Fusion de deux changements d'un même lot (recopie de `mergeChange`, `engine.ts`). */
export function mergeChanges(a: Change, b: Change): Change {
  return {
    pages: [...new Set([...a.pages, ...b.pages])],
    ids: [...new Set([...a.ids, ...b.ids])],
    removed: [...new Set([...a.removed, ...b.removed])],
    full: a.full || b.full,
    version: b.version,
  };
}

/** Écrit `run()` et compte une étape si la version a changé. */
function counted(doc: CoreDocument, tally: Tally, run: () => Change): Change {
  const before = doc.version();
  const change = run();
  if (doc.version() !== before) tally.steps += 1;
  return change;
}

/** D29 : cadre neuf tiré du gabarit (insertion d'un fragment), mis à la boîte `rect`, rangé juste au-dessus du dernier
 *  cadre, sous le contenu (D6) ; l'appelant fait un lot de `tally.steps` étapes. */
export function addFrame(doc: CoreDocument, template: CoreDocument, page: string, shape: FrameShape, rect: Bounds, tally: Tally): FrameWrite {
  const frag = template.extract(template.pageIds()[0] ?? "", [FRAME_TEMPLATE_IDS[shape]]);
  try {
    const inserted = counted(doc, tally, () => doc.insertFragment(frag, page, 0, 0));
    const id = inserted.ids[0];
    const v = id === undefined ? null : doc.element(id);
    if (id === undefined || !isFrameView(v)) throw new Error("cadre non créé");
    const { w, h } = v.unknown;
    const sized = counted(doc, tally, () =>
      doc.apply({ type: "Transform", ids: [id], matrix: [(rect.x1 - rect.x0) / w, 0, 0, (rect.y1 - rect.y0) / h, rect.x0, rect.y0] }),
    );
    const before = slideFrames(doc, page).filter((f) => f.id !== id);
    const to = rankAfterFrames(doc.elementIds(page), id, before);
    const ranked = counted(doc, tally, () => doc.apply({ type: "Restack", ids: [id], to }));
    return { change: mergeChanges(mergeChanges(inserted, sized), ranked), id };
  } finally {
    frag.free();
  }
}

/** D31 : après un collage ou une copie, les cadres arrivés qui chevauchent un cadre en place décalent tout `inserted` à
 *  droite du cadre le plus à droite ; puis chaque cadre arrivé est rangé à la suite des diapos. null sans cadre arrivé. */
export function settleInserted(doc: CoreDocument, page: string, inserted: readonly string[], tally: Tally): Change | null {
  const arrivedIds = new Set(inserted);
  const frames = slideFrames(doc, page);
  const arrived = frames.filter((f) => arrivedIds.has(f.id));
  if (arrived.length === 0) return null;
  const existing = frames.filter((f) => !arrivedIds.has(f.id));
  let change: Change | null = null;
  if (arrived.some((f) => overlaps(existing, f.rect))) {
    const dx = Math.max(...existing.map((f) => f.rect.x1)) + FRAME_GAP - Math.min(...arrived.map((f) => f.rect.x0));
    change = counted(doc, tally, () => doc.apply({ type: "Transform", ids: [...inserted], matrix: [1, 0, 0, 1, dx, 0] }));
  }
  const settled: SlideFrame[] = [...existing];
  for (const f of arrived) {
    const to = rankAfterFrames(doc.elementIds(page), f.id, settled);
    const ranked = counted(doc, tally, () => doc.apply({ type: "Restack", ids: [f.id], to }));
    change = change === null ? ranked : mergeChanges(change, ranked);
    settled.push(f);
  }
  return change;
}
