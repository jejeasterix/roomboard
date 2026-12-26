/**
 * OT57 : deux doigts sur un outil de maths posé sur la page (Jérôme, 25/12/2026 : « Étendre le geste à deux doigts
 * partout »), sans le choisir d'abord. Seul chemin pour les objets de la page ; le routeur (`input/router.ts`) dit
 * seulement qu'il y a deux doigts. Fractions et monnaie se déplacent, tournent et changent de taille ; solides, droite
 * graduée et table se déplacent et changent de taille ; les blocs de base dix se déplacent (leur taille est leur valeur).
 * OT73 (26/12/2026) renverse « maths seulement » avec l'outil Sélection : tout objet s'y prend, et toute la sélection si
 * l'objet touché en fait partie. Il fait ce que ses poignées permettent (`anyOf`) ; un cadre se déplace seulement.
 * Un des doigts touche l'objet, l'autre est à `PINCH_REACH_PX` au plus de sa boîte ; un objet qui couvre
 * `COVER_SHARE` de la vue dans les deux sens laisse le geste à la page, sauf s'il est choisi. Aperçu et écrit sont le même calcul.
 */
import type { Bounds, Command, CoreDocument, ElementView, Matrix } from "../../core/api";
import { planRotateAbout, reachOfKind, splitCellGuests, type ArrangeMember } from "../../core/arrange";
import { elbowedOf } from "../../core/look";
import { composeMatrix, translateMatrix, type Pt } from "../../core/shapes";
import { snapAngle } from "../../instruments/model";
import { screenToWorld, type Camera } from "../camera";
import { FRAME_OVERLAP_MESSAGE, isFrameView } from "../frames";
import { expandToGroups, outerGroup, viewsOf, type GroupedView } from "../groups";
import { blockKind } from "../maths/base-ten";
import { readFraction } from "../maths/fractions";
import { viewsIn } from "../maths/kind";
import { readMoney } from "../maths/money";
import { readNumberLine } from "../maths/number-line";
import { readTimesTable } from "../maths/times-table";
import { EMPTY_OVERLAY } from "../render/overlay";
import { startAlign, type Align, type GuideCtx } from "./guides";
import { createFrameDrop } from "./frame-drop";
import { matrixAngle } from "./handles";
import { BOUND_DRAG_PX } from "./line-points";
import { mirrorMembers } from "./mirror";
import { isLine } from "./select-geom";
import { DRAG_THRESHOLD_PX, SELECT_TOL_PX } from "./select";
import { NO_LIVE, type LivePart } from "./tool";

/** Le second doigt peut tomber à côté : une cible minimale du projet (48 px d'écran). Partagé avec les instruments. */
export const PINCH_REACH_PX = 48;
/** Une droite graduée est mince : un doigt la touche à une demi-cible de son tracé. */
const AXIS_REACH_PX = 24;
/** Part de la largeur et de la hauteur de la vue à partir de laquelle un objet laisse le geste à la page. */
export const COVER_SHARE = 0.75;
/** Rien ne bouge avant ce déplacement d'un doigt, px d'écran. */
const SLOP_PX = 4;
/** Zones mortes : écart des doigts (facteur) et rotation (degrés) qui ne comptent pas. */
const DEAD_SCALE = 1.05;
const DEAD_TURN_DEG = 3;

/** Ce que deux doigts font d'une famille : tourner ou non, bornes du grand côté (null : taille fixe). */
interface Allowed { readonly turn: boolean; readonly side: readonly [number, number] | null }
const FREE: Allowed = { turn: true, side: [48, 3200] };
const SIZED: Allowed = { turn: false, side: [160, 3200] };
const SOLID: Allowed = { turn: false, side: [160, 1600] };
const MOVED: Allowed = { turn: false, side: null };
/** OT73 : objet ordinaire, sans maximum (ses poignées n'en ont pas). */
const ANY_SIDE = [48, Infinity] as const;

/** OT73 : objet déjà tenu par un doigt de la Sélection quand le second arrive : point de page où ce doigt s'est posé ;
 *  `late` : le glisser se voyait déjà, la règle du grand objet ne le lâche plus. */
export interface Grabbed { readonly from: Pt; readonly late: boolean }

export interface ObjectPinchDeps {
  /** Document vu par l'outil : la Sélection y voit les cadres. */
  doc(): CoreDocument;
  page(): string;
  /** OT73 : sélection en cours avec l'outil Sélection, qui prend tout objet ; null : maths seulement. */
  selection(): readonly string[] | null;
  camera(): Camera;
  /** Partie visible de la page. */
  viewRect(): Bounds;
  /** Alt tenue : coupe l'aimant. */
  alt(): boolean;
  isSolid(id: string): boolean;
  /** Une étape d'annulation. */
  run(cmds: readonly Command[]): void;
  /** OT73 : commandes d'une rotation où tout ne reçoit pas la même matrice, flèches liées comprises ; absent : une `Transform` par matrice. */
  turned?(members: readonly ArrangeMember[], plan: ReadonlyArray<readonly [string, Matrix]>): Command[];
  /** OT73 : message court (cadre qui en chevaucherait un autre). */
  notice?(message: string): void;
  changed(): void;
}
export interface ObjectPinch {
  /** Deux doigts posés en `a` et `b` (px d'écran) : vrai si un objet les prend. `grabbed` : `a` le tenait déjà, il reste où il est. */
  begin(a: Pt, b: Pt, grabbed?: Grabbed | null): boolean;
  move(a: Pt, b: Pt): void;
  /** Vrai si le document a été écrit ; `commit` faux : rien. */
  end(commit: boolean): boolean;
  active(): boolean;
  /** OT73 : ce que la Sélection choisit à la fin du geste ; vide sans geste. */
  chosen(): readonly string[];
  live(): LivePart;
}

interface Held {
  /** L'objet touché (son groupe entier), ou la sélection dont il fait partie. */
  readonly unit: readonly string[];
  /** OT73 : ce que la Sélection montre choisi : un cadre sans ses membres, un tableau avec ses objets logés. */
  readonly picks: readonly string[];
  /** Lui et ce qu'il emporte : objets logés dans ses cases (table), membres d'un cadre. */
  readonly ids: readonly string[];
  /** OT73 : ce qui tourne ; `guests` : [objet logé, son tableau], qui suit la matrice du tableau. */
  readonly members: readonly ArrangeMember[];
  readonly guests: ReadonlyMap<string, string>;
  /** OT73 : distance avant laquelle rien ne bouge, px d'écran. */
  readonly slop: number;
  readonly allowed: Allowed;
  readonly box: Bounds;
  readonly angle0: number;
  readonly a0: Pt;
  readonly b0: Pt;
  /** Derniers doigts reçus, unités de page ; null : le plan est à jour, ou rien n'a encore bougé. */
  next: readonly [Pt, Pt] | null;
  started: boolean;
  /** A tourné ou changé de taille : l'aimant se tait jusqu'à la fin du geste. */
  free: boolean;
  plan: ReadonlyArray<readonly [string, Matrix]>;
  /** OT70 : grille et repères, lus au premier déplacement. */
  readonly align: Align;
}

/** Parts posées par l'outil : rectangles de même taille, ou secteurs ; un groupe de formes quelconques n'en est pas. */
function posedParts(parts: readonly ElementView[]): boolean {
  const first = parts[0];
  return first?.kind === "shape" && parts.every((v) => v.kind === "shape" &&
    (first.shape.shape === "rect" ? v.shape.shape === "rect" && Math.abs(v.shape.w - first.shape.w) < 0.5 && Math.abs(v.shape.h - first.shape.h) < 0.5 : v.shape.polygon === true));
}

const spread = (a: Pt, b: Pt): number => Math.hypot(b[0] - a[0], b[1] - a[1]);
const middle = (a: Pt, b: Pt): Pt => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
/** Le doigt `p` est sur la boîte `b` ou à `PINCH_REACH_PX` au plus d'elle. */
export function nearBox(b: Bounds, p: Pt, zoom: number): boolean {
  const reach = PINCH_REACH_PX / zoom;
  return p[0] >= b.x0 - reach && p[0] <= b.x1 + reach && p[1] >= b.y0 - reach && p[1] <= b.y1 + reach;
}
const sameBox = (a: Bounds, b: Bounds | null): boolean => b !== null && a.x0 === b.x0 && a.y0 === b.y0 && a.x1 === b.x1 && a.y1 === b.y1;

export function createObjectPinch(deps: ObjectPinchDeps): ObjectPinch {
  let doc = deps.doc();
  let held: Held | null = null;
  const frames = createFrameDrop({ get doc() { return doc; }, page: () => deps.page() });
  const world = (p: Pt): Pt => screenToWorld(deps.camera(), p[0], p[1]);

  /** Outil de maths reconnu ; null : autre chose. */
  function mathsOf(ids: readonly string[]): Allowed | null {
    const lone = ids.length === 1 ? doc.element(ids[0]!) : null;
    if (lone?.kind === "model3d") return deps.isSolid(lone.id) ? SOLID : null;
    if (lone?.kind === "table") return readTimesTable(lone.table) === null ? null : SIZED;
    if (blockKind(doc, ids) !== null) return MOVED;
    if (readMoney(doc, ids) !== null) return FREE;
    const fraction = readFraction(doc, ids);
    if (fraction !== null && posedParts(viewsIn(doc, fraction.parts))) return FREE;
    return readNumberLine(doc, ids) === null ? null : SIZED;
  }

  /** OT73 : ce que les poignées permettent. La rotation : un trait, une forme ou une image au moins (texte, tableau, vidéo et
   *  objet 3D glissent sans pencher). Une flèche coudée seule resterait de travers. Un bloc de base dix garde l'ensemble à sa
   *  taille, une droite graduée l'empêche de tourner. */
  function anyOf(views: readonly ElementView[]): Allowed {
    if (views.some(isFrameView)) return MOVED;
    const units = new Map<string, string[]>();
    for (const v of views) {
      const key = outerGroup(v) ?? `#${v.id}`;
      units.set(key, [...(units.get(key) ?? []), v.id]);
    }
    const groups = [...units.values()];
    const [lone] = views.length === 1 ? views : [];
    const turns = views.some((v) => reachOfKind(v.kind) === "matrix") && !(lone !== undefined && isLine(lone) && elbowedOf(lone.look));
    return {
      turn: turns && !groups.some((ids) => readNumberLine(doc, ids) !== null),
      side: groups.some((ids) => blockKind(doc, ids) !== null) ? null : ANY_SIDE,
    };
  }

  /** L'objet touché par `on`, si `by` est dessus ou juste à côté et s'il laisse voir assez de page. */
  function unitUnder(on: Pt, by: Pt, late: boolean): Omit<Held, "a0" | "b0" | "angle0" | "next" | "started" | "free" | "plan" | "align"> | null {
    const zoom = deps.camera().zoom;
    const page = deps.page();
    const direct = doc.hitTest(page, on[0], on[1], SELECT_TOL_PX / zoom);
    const hit = direct ?? doc.hitTest(page, on[0], on[1], AXIS_REACH_PX / zoom);
    const el = hit === null ? null : doc.element(hit);
    if (el === null) return null;
    // La page n'est lue que pour un groupe ou une table.
    const views = (): GroupedView[] => viewsOf(doc, doc.elementIds(page));
    const selection = deps.selection();
    const chosen = selection?.includes(el.id) === true;
    const touched = chosen ? selection! : outerGroup(el) === null ? [el.id] : expandToGroups([el.id], views());
    // Un objet logé dans une case du tableau pris avec lui suit ce tableau : il ne compte pas comme un objet de plus.
    const linked = (ids: readonly string[]) => splitCellGuests(mirrorMembers(doc, ids), (id) => doc.element(id)?.cell?.[0] ?? null);
    const inside = new Set(linked(touched).guests.map(([id]) => id));
    const unit = touched.filter((id) => !inside.has(id));
    if (direct === null && readNumberLine(doc, unit) === null) return null;
    const own = viewsIn(doc, unit);
    const allowed = mathsOf(unit) ?? (selection === null ? null : anyOf(own));
    const box = doc.bounds(unit);
    if (allowed === null || box === null) return null;
    if (!nearBox(box, by, zoom)) return null;
    const v = deps.viewRect();
    const shown = (lo: number, hi: number, v0: number, v1: number): number => (Math.min(hi, v1) - Math.max(lo, v0)) / (v1 - v0);
    if (!chosen && !late && shown(box.x0, box.x1, v.x0, v.x1) >= COVER_SHARE && shown(box.y0, box.y1, v.y0, v.y1) >= COVER_SHARE) return null;
    // Les objets logés dans les cases d'une table la suivent (emport du cœur) : l'aperçu les montre aussi.
    const lodged = own.some((e) => e.kind === "table") ? views().filter((e) => e.cell !== undefined && unit.includes(e.cell[0]) && !unit.includes(e.id)).map((e) => e.id) : [];
    const ids = [...new Set([...frames.carried(unit), ...lodged])];
    const { members, guests } = linked(ids);
    const bound = own.length === 1 && isLine(own[0]!) && (own[0]!.shape.start != null || own[0]!.shape.end != null);
    return { unit, picks: [...new Set([...touched, ...lodged])], ids, members, guests: new Map(guests), allowed, box, slop: bound ? BOUND_DRAG_PX : SLOP_PX };
  }

  function planOf(h: Held, a: Pt, b: Pt): Held["plan"] {
    const { allowed, box } = h;
    const from = middle(h.a0, h.b0);
    const to = middle(a, b);
    let k = 1;
    if (allowed.side !== null) {
      const raw = spread(a, b) / spread(h.a0, h.b0);
      k = raw > DEAD_SCALE ? raw / DEAD_SCALE : raw < 1 / DEAD_SCALE ? raw * DEAD_SCALE : 1;
      // Un objet déjà hors des bornes (poignées) ne saute pas.
      const side = Math.max(box.x1 - box.x0, box.y1 - box.y0);
      k = Math.min(Math.max(1, allowed.side[1] / side), Math.max(Math.min(1, allowed.side[0] / side), k));
    }
    let turn = 0;
    if (allowed.turn) {
      const raw = (Math.atan2(b[1] - a[1], b[0] - a[0]) - Math.atan2(h.b0[1] - h.a0[1], h.b0[0] - h.a0[0])) * (180 / Math.PI);
      const rel = raw - 360 * Math.round(raw / 360);
      if (Math.abs(rel) >= DEAD_TURN_DEG) turn = snapAngle(h.angle0 + rel, true) - h.angle0;
    }
    if (k !== 1 || turn !== 0) h.free = true;
    if (!h.free) {
      const d: Pt = [to[0] - from[0], to[1] - from[1]];
      const m = translateMatrix(...h.align.move(d[0], d[1]));
      return h.ids.map((id) => [id, m]);
    }
    const grow: Matrix = [k, 0, 0, k, to[0] - k * from[0], to[1] - k * from[1]];
    // Rotation d'abord, par la règle du projet (un texte suit sans pencher), puis taille et déplacement.
    const turned = new Map(planRotateAbout([{ members: h.members }], turn, from[0], from[1]));
    return h.ids.map((id) => {
      const r = turned.get(h.guests.get(id) ?? id);
      return [id, r === undefined ? grow : composeMatrix(grow, r)];
    });
  }

  /** Calculé une fois par image et au relâché : les deux doigts arrivent l'un après l'autre, et l'écart passager entre les
   *  deux passerait pour un changement de taille. */
  function settle(h: Held): Held["plan"] {
    if (h.next !== null) h.plan = planOf(h, ...h.next);
    h.next = null;
    return h.plan;
  }

  /** Une `Transform` par matrice différente ; un objet logé part avec celle de son tableau. */
  function commandsOf({ plan, members, guests }: Held): Command[] {
    const first = plan[0]![1].join(",");
    if (deps.turned !== undefined && plan.some(([, m]) => m.join(",") !== first)) return deps.turned(members, plan.filter(([id]) => !guests.has(id)));
    const by = new Map<string, { ids: string[]; matrix: Matrix }>();
    for (const [id, matrix] of plan) {
      const key = matrix.join(",");
      const same = by.get(key);
      if (same === undefined) by.set(key, { ids: [id], matrix });
      else same.ids.push(id);
    }
    return [...by.values()].map(({ ids, matrix }) => ({ type: "Transform", ids, matrix }));
  }

  return {
    begin(a, b, grabbed = null) {
      held = null;
      doc = deps.doc();
      if (spread(a, b) === 0) return false;
      const [wa, wb] = [world(a), world(b)];
      // Déjà tenu : les doigts partent d'où l'objet est resté dans le document, puis le rattrapent aussitôt.
      const a0 = grabbed?.from ?? wa;
      const b0: Pt = [wb[0] - (wa[0] - a0[0]), wb[1] - (wa[1] - a0[1])];
      const late = grabbed?.late === true;
      const found = unitUnder(a0, b0, late) ?? unitUnder(b0, a0, late);
      if (found === null) return false;
      // Un seul objet : son angle se cale sur les pas de 15° de la page ; plusieurs : c'est le geste qui se cale.
      const own = viewsIn(doc, found.unit);
      const alone = found.unit.length === 1 || mathsOf(found.unit) !== null;
      const first = alone ? own.find((v) => reachOfKind(v.kind) === "matrix") : undefined;
      const align = { doc, page: () => deps.page(), camera: () => deps.camera(), viewRect: () => deps.viewRect(), alt: () => deps.alt() } satisfies GuideCtx;
      held = { ...found, a0, b0, angle0: first === undefined ? 0 : matrixAngle(first.transform), next: null, started: false, free: false, plan: [], align: startAlign(align, found.unit, found.ids) };
      if (spread(a0, wa) * deps.camera().zoom >= DRAG_THRESHOLD_PX) {
        held.started = true;
        held.next = [wa, wb];
      }
      deps.changed();
      return true;
    },
    move(a, b) {
      if (held === null) return;
      const [wa, wb] = [world(a), world(b)];
      held.started ||= Math.max(spread(held.a0, wa), spread(held.b0, wb)) * deps.camera().zoom >= held.slop;
      if (!held.started) return;
      held.next = [wa, wb];
      deps.changed();
    },
    end(commit) {
      const h = held;
      held = null;
      if (h === null) return false;
      deps.changed();
      const here = new Set(doc.elementIds(deps.page()));
      // Changé d'ailleurs pendant le geste (annulation, suppression) : rien ne s'écrit.
      if (!commit || !h.ids.every((id) => here.has(id)) || !sameBox(h.box, doc.bounds(h.unit))) return false;
      const plan = settle(h);
      if (!plan.some(([, m]) => m[0] !== 1 || m[1] !== 0 || m[4] !== 0 || m[5] !== 0)) return false;
      // OI68 (D5) : un cadre n'en chevauche jamais un autre ; l'aperçu s'annule, l'avis seul.
      if (frames.clash(h.unit, plan[0]![1]) !== null) {
        deps.notice?.(FRAME_OVERLAP_MESSAGE);
        return false;
      }
      deps.run(commandsOf(h));
      return true;
    },
    active: () => held !== null,
    chosen: () => held?.picks ?? [],
    live() {
      const plan = held === null ? [] : settle(held);
      if (held === null || plan.length === 0) return NO_LIVE;
      const guides = held.free ? [] : held.align.lines(plan[0]![1]);
      const clash = frames.clash(held.unit, plan[0]![1]);
      return { strokes: [], erasers: [], hidden: new Set(held.ids), overlay: { ...EMPTY_OVERLAY, ghosts: plan.map(([id, matrix]) => ({ id, matrix })), guides, ...(clash === null ? {} : { clash }) } };
    },
  };
}
