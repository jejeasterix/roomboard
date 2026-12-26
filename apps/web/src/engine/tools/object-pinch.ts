/**
 * OT57 : deux doigts sur un outil de maths posé sur la page (Jérôme, 25/12/2026 : « Étendre le geste à deux doigts
 * partout »), sans le choisir d'abord. Seul chemin pour les objets de la page ; le routeur (`input/router.ts`) dit
 * seulement qu'il y a deux doigts. Fractions et monnaie se déplacent, tournent et changent de taille ; solides, droite
 * graduée et table se déplacent et changent de taille ; les blocs de base dix se déplacent (leur taille est leur valeur).
 * Un des doigts touche l'objet, l'autre est à `PINCH_REACH_PX` au plus de sa boîte ; un objet qui couvre
 * `COVER_SHARE` de la vue dans les deux sens laisse le geste à la page. Aperçu et écrit sont le même calcul.
 */
import type { Bounds, Command, CoreDocument, ElementView, Matrix } from "../../core/api";
import { planRotateAbout } from "../../core/arrange";
import { composeMatrix, translateMatrix, type Pt } from "../../core/shapes";
import { snapAngle } from "../../instruments/model";
import { screenToWorld, type Camera } from "../camera";
import { expandToGroups, outerGroup, viewsOf, type GroupedView } from "../groups";
import { blockKind } from "../maths/base-ten";
import { readFraction } from "../maths/fractions";
import { viewsIn } from "../maths/kind";
import { readMoney } from "../maths/money";
import { readNumberLine } from "../maths/number-line";
import { readTimesTable } from "../maths/times-table";
import { EMPTY_OVERLAY } from "../render/overlay";
import { startAlign, type Align, type GuideCtx } from "./guides";
import { matrixAngle } from "./handles";
import { mirrorMembers } from "./mirror";
import { SELECT_TOL_PX } from "./select";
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

export interface ObjectPinchDeps {
  readonly doc: Pick<CoreDocument, "element" | "elementIds" | "bounds" | "hitTest"> & GuideCtx["doc"];
  page(): string;
  camera(): Camera;
  /** Partie visible de la page. */
  viewRect(): Bounds;
  /** Alt tenue : coupe l'aimant. */
  alt(): boolean;
  isSolid(id: string): boolean;
  /** Une étape d'annulation. */
  run(cmds: readonly Command[]): void;
  changed(): void;
}
export interface ObjectPinch {
  /** Deux doigts posés en `a` et `b` (px d'écran) : vrai si un outil de maths les prend. */
  begin(a: Pt, b: Pt): boolean;
  move(a: Pt, b: Pt): void;
  /** Vrai si le document a été écrit ; `commit` faux : rien. */
  end(commit: boolean): boolean;
  active(): boolean;
  live(): LivePart;
}

interface Held {
  /** L'objet touché (son groupe entier). */
  readonly unit: readonly string[];
  /** Lui et les objets logés dans ses cases (table). */
  readonly ids: readonly string[];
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
const sameBox = (a: Bounds, b: Bounds | null): boolean => b !== null && a.x0 === b.x0 && a.y0 === b.y0 && a.x1 === b.x1 && a.y1 === b.y1;

export function createObjectPinch(deps: ObjectPinchDeps): ObjectPinch {
  const { doc } = deps;
  let held: Held | null = null;
  const world = (p: Pt): Pt => screenToWorld(deps.camera(), p[0], p[1]);

  function allowedOf(ids: readonly string[]): Allowed | null {
    const lone = ids.length === 1 ? doc.element(ids[0]!) : null;
    if (lone?.kind === "model3d") return deps.isSolid(lone.id) ? SOLID : null;
    if (lone?.kind === "table") return readTimesTable(lone.table) === null ? null : SIZED;
    if (blockKind(doc, ids) !== null) return MOVED;
    if (readMoney(doc, ids) !== null) return FREE;
    const fraction = readFraction(doc, ids);
    if (fraction !== null && posedParts(viewsIn(doc, fraction.parts))) return FREE;
    return readNumberLine(doc, ids) === null ? null : SIZED;
  }

  /** L'objet touché par `on`, si `by` est dessus ou juste à côté et s'il laisse voir assez de page. */
  function unitUnder(on: Pt, by: Pt): Pick<Held, "unit" | "ids" | "allowed" | "box"> | null {
    const zoom = deps.camera().zoom;
    const page = deps.page();
    const direct = doc.hitTest(page, on[0], on[1], SELECT_TOL_PX / zoom);
    const hit = direct ?? doc.hitTest(page, on[0], on[1], AXIS_REACH_PX / zoom);
    const el = hit === null ? null : doc.element(hit);
    if (el === null) return null;
    // La page n'est lue que pour un groupe ou une table.
    const views = (): GroupedView[] => viewsOf(doc, doc.elementIds(page));
    const unit = outerGroup(el) === null ? [el.id] : expandToGroups([el.id], views());
    const allowed = allowedOf(unit);
    if (direct === null && readNumberLine(doc, unit) === null) return null;
    const box = doc.bounds(unit);
    if (allowed === null || box === null) return null;
    const reach = PINCH_REACH_PX / zoom;
    if (by[0] < box.x0 - reach || by[0] > box.x1 + reach || by[1] < box.y0 - reach || by[1] > box.y1 + reach) return null;
    const v = deps.viewRect();
    const shown = (lo: number, hi: number, v0: number, v1: number): number => (Math.min(hi, v1) - Math.max(lo, v0)) / (v1 - v0);
    if (shown(box.x0, box.x1, v.x0, v.x1) >= COVER_SHARE && shown(box.y0, box.y1, v.y0, v.y1) >= COVER_SHARE) return null;
    // Les objets logés dans les cases d'une table la suivent (emport du cœur) : l'aperçu les montre aussi.
    const guests = el.kind !== "table" ? [] : views().filter((v) => v.cell !== undefined && unit.includes(v.cell[0]) && !unit.includes(v.id)).map((v) => v.id);
    return { unit, ids: [...unit, ...guests], allowed, box };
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
    const turned = new Map(planRotateAbout([{ members: mirrorMembers(doc, h.ids) }], turn, from[0], from[1]));
    return h.ids.map((id) => {
      const r = turned.get(id);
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

  /** Une `Transform` par matrice différente. */
  function commandsOf(plan: Held["plan"]): Command[] {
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
    begin(a, b) {
      held = null;
      if (spread(a, b) === 0) return false;
      const [a0, b0] = [world(a), world(b)];
      const found = unitUnder(a0, b0) ?? unitUnder(b0, a0);
      if (found === null) return false;
      const shape = viewsIn(doc, found.unit).find((v) => v.kind === "shape");
      held = { ...found, a0, b0, angle0: shape === undefined ? 0 : matrixAngle(shape.transform), next: null, started: false, free: false, plan: [], align: startAlign(deps, found.ids) };
      return true;
    },
    move(a, b) {
      if (held === null) return;
      const [wa, wb] = [world(a), world(b)];
      held.started ||= Math.max(spread(held.a0, wa), spread(held.b0, wb)) * deps.camera().zoom >= SLOP_PX;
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
      deps.run(commandsOf(plan));
      return true;
    },
    active: () => held !== null,
    live() {
      const plan = held === null ? [] : settle(held);
      if (held === null || plan.length === 0) return NO_LIVE;
      const guides = held.free ? [] : held.align.lines(plan[0]![1]);
      return { strokes: [], erasers: [], hidden: new Set(held.ids), overlay: { ...EMPTY_OVERLAY, ghosts: plan.map(([id, matrix]) => ({ id, matrix })), guides } };
    },
  };
}
