/**
 * OH48 (DA-1) : outil Maths, un pour les cinq sortes du lot C. L'outil courant du moteur (`kindOf`) choisit la sorte
 * (`MATHS_KINDS`). Au doigt : un toucher joue la sorte (`tap`) ou pose l'objet au doigt (`build`, une étape) ; un glisser
 * trace un bond (`bond`, Droite graduée), avec son aperçu ; parti du vide,
 * il pose au milieu du geste (OT36, C28). Au clavier : Entrée pose (`enterAt`, sinon le centre de la vue)
 * puis la Sélection choisit le groupe posé (#9) ; les flèches montrent puis déplacent un curseur sur l'objet cible (#29,
 * #30, R7, R9) ; Entrée (et Espace si `spaceActs`) joue l'arrêt ; B marque le départ puis l'arrivée d'un bond ; Échap
 * retire le départ, puis le curseur. − et + : moteur (`polygonSidesKey`, `kind.step`). Patrons : `polygon.ts` (Entrée),
 * `point.ts` (toucher, curseur qui disparaît au premier geste).
 */
import type { Change } from "../../core/api";
import { translateMatrix, type Pt } from "../../core/shapes";
import { screenToWorld } from "../camera";
import type { CloseReason } from "../input/gesture";
import { editAction, enterAction, inEditable, nudgeKey, type KeyLike } from "../input/keys";
import type { MathsEnv, MathsKind, MathsOpts, MathsToolId, MathsWrite } from "../maths/kind";
import { STACK_GAP } from "../maths/fractions";
import { MATHS_KINDS } from "../maths/registry";
import { EMPTY_OVERLAY, type ShapePreview, type TraceOverlay } from "../render/overlay";
import { measureOrFallback, type Measure } from "../text-layout";
import { composeInsert } from "./compose";
import { alignBox } from "./guides";
import { CURSOR_HOME_PX } from "./node-cursor";
import { SELECT_TOL_PX } from "./select";
import { MIN_SHAPE_PX } from "./shape";
import { HOLD_SLOP } from "./table";
import { RING_PX } from "./trace";
import { NO_LIVE, type LivePart, type MathsTool, type ToolContext } from "./tool";

export type MathsKinds = Readonly<Partial<Record<MathsToolId, MathsKind>>>;

const NONE: ReadonlySet<string> = new Set<string>();
const plain = (e: KeyLike): boolean => !e.isComposing && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey && e.defaultPrevented !== true && !inEditable(e.target);
/** Espace seule, hors champ (le moteur donne la touche à l'outil avant l'espace de déplacement). */
const spaceKey = (e: KeyLike): boolean => e.key === " " && plain(e);
/** #10, #24 : B seule, hors champ ; lue seulement quand le curseur est montré. */
const bondKey = (e: KeyLike): boolean => e.key.toLowerCase() === "b" && plain(e);

interface Contact {
  readonly pointerId: number;
  readonly touch: boolean;
  readonly sx0: number;
  readonly sy0: number;
  readonly page: string;
  readonly from: Pt;
  /** Lecture de la page faite au pointeur posé (`hold`), réutilisée pendant tout le glisser. */
  readonly held: unknown;
  at: Pt;
  moved: number;
}
interface Cursor {
  readonly tool: MathsToolId;
  readonly target: readonly string[];
  i: number;
  /** Départ d'un bond au clavier (rang d'arrêt), ou null. */
  from: number | null;
}

export function createMathsTool(ctx: ToolContext, kindOf: () => MathsToolId, opts: () => MathsOpts, measure?: Measure, kinds: MathsKinds = MATHS_KINDS): MathsTool {
  const m = measure ?? measureOrFallback(null);
  let contact: Contact | null = null;
  let cursor: Cursor | null = null;
  /** #30 : sélection lue par le moteur au choix de l'outil ; vidée à la pose suivante (l'objet neuf devient la cible). */
  let aimed: readonly string[] = [];
  /** Calque, relu après chaque touche ou mouvement, jamais par image : anneau du curseur, aperçu du bond. */
  let ring: Pt | null = null;
  let preview: ShapePreview | null = null;
  /** #28, #30 : dernier objet posé par chaque sorte pendant la séance. */
  const posed = new Map<MathsToolId, readonly string[]>();
  const kind = (): MathsKind | undefined => kinds[kindOf()];
  const env = (): MathsEnv => ({ doc: ctx.doc, page: ctx.page(), opts: opts(), measure: m, ...(ctx.viewWidth === undefined ? {} : { viewWidth: ctx.viewWidth() }) });
  const changed = (): void => ctx.requestFrame?.();
  const slop = (c: Contact): number => (c.touch ? HOLD_SLOP : MIN_SHAPE_PX);
  const present = (ids: readonly string[]): boolean => {
    const on = new Set(ctx.doc.elementIds(ctx.page()));
    return ids.length > 0 && ids.every((id) => on.has(id));
  };
  /** G9 : une étape, un lot (`runAll`) ou un extrait composé puis inséré. */
  const write = (w: MathsWrite, page: string): Change | null => ("run" in w ? (ctx.runAll?.(w.run) ?? null) : composeInsert(ctx, page, w.compose));
  /** OT57, OT70 : aimant allumé, l'objet se pose accroché à la grille ou à un objet proche, dans la même étape ; `under` : posé sous le précédent, il ne remonte pas dessus. */
  const pose = (k: MathsKind, at: Pt, page: string, under = false): readonly string[] | null => {
    const e = env();
    const ch = composeInsert(ctx, page, (add, fp, frag) => {
      const ids = k.build(add, fp, at, e, frag);
      const box = ids === null ? null : frag.snapBox(ids);
      const [dx, dy] = box === null ? [0, 0] : alignBox(ctx, page, box);
      if (ids !== null && (dx !== 0 || dy !== 0) && !(under && dy < -STACK_GAP)) add({ type: "Transform", ids: [...ids], matrix: translateMatrix(dx, dy) });
      return ids;
    });
    if (ch === null || ch.ids.length === 0) return null;
    posed.set(k.id, ch.ids);
    aimed = [];
    return ch.ids;
  };
  /** #30 (R9) : l'objet reconnu dans la sélection lue au choix de l'outil, sinon le dernier posé pendant la séance. */
  const target = (k: MathsKind): readonly string[] | null => {
    if (k.find === undefined) return null;
    const all = k.find(env());
    const hit = (ids: readonly string[]): readonly string[] | null => {
      const want = new Set(ids);
      return all.find((u) => u.some((id) => want.has(id))) ?? null;
    };
    return hit(aimed) ?? hit(posed.get(k.id) ?? []);
  };
  const hide = (): void => {
    cursor = null;
    ring = null;
    preview = null;
  };
  const refresh = (k: MathsKind): void => {
    const c = cursor;
    if (c === null || k.stops === undefined) {
      ring = null;
      preview = null;
      return;
    }
    const st = k.stops(env(), c.target);
    c.i = Math.max(0, Math.min(st.length - 1, c.i));
    ring = st[c.i]?.at ?? null;
    const from = c.from === null ? undefined : st[c.from];
    preview = from !== undefined && ring !== null ? (k.preview?.(env(), from.at, ring) ?? null) : null;
  };
  const act = (k: MathsKind, c: Cursor): void => {
    const w = k.act?.(env(), c.target, c.i) ?? null;
    if (w !== null) write(w, ctx.page());
  };

  const key = (e: KeyLike): boolean => {
    const k = kind();
    if (k === undefined) return false;
    if (cursor !== null && (cursor.tool !== k.id || !present(cursor.target))) hide();
    const nudge = nudgeKey(e);
    if (nudge !== null && k.stops !== undefined) {
      if (cursor === null) {
        const t = target(k);
        if (t === null || k.stops(env(), t).length === 0) return false;
        // R7 : le curseur part du premier arrêt.
        cursor = { tool: k.id, target: t, i: 0, from: null };
      } else {
        cursor.i += nudge.dx + nudge.dy > 0 ? 1 : -1;
      }
      refresh(k);
      changed();
      return true;
    }
    if (enterAction(e)) {
      if (e.repeat === true) return true;
      if (cursor !== null && k.act !== undefined) {
        act(k, cursor);
        refresh(k);
        changed();
        return true;
      }
      const page = ctx.page();
      const c = ctx.viewCenter?.() ?? screenToWorld(ctx.camera(), CURSOR_HOME_PX[0], CURSOR_HOME_PX[1]);
      const last = posed.get(k.id);
      const under = k.enterAt !== undefined && last !== undefined && present(last);
      const where: Pt = k.enterAt?.(env(), [c[0], c[1]], under ? last : null) ?? [c[0], c[1]];
      const ids = pose(k, where, page, under);
      if (ids !== null) ctx.selectPosed?.(ids);
      return true;
    }
    if (cursor !== null && k.spaceActs === true && k.act !== undefined && spaceKey(e)) {
      if (e.repeat !== true) act(k, cursor);
      refresh(k);
      changed();
      return true;
    }
    if (cursor !== null && k.bond !== undefined && bondKey(e)) {
      if (e.repeat === true) return true;
      if (cursor.from === null) cursor.from = cursor.i;
      else {
        const st = k.stops?.(env(), cursor.target) ?? [];
        const a = st[cursor.from];
        const b = st[cursor.i];
        cursor.from = null;
        if (a !== undefined && b !== undefined) {
          const w = k.bond(env(), a.at, b.at);
          if (w !== null) write(w, ctx.page());
        }
      }
      refresh(k);
      changed();
      return true;
    }
    if (cursor !== null && editAction(e) === "escape") {
      if (cursor.from !== null) cursor.from = null;
      else hide();
      refresh(k);
      changed();
      return true;
    }
    return false;
  };

  return {
    begin(pointerId, samples) {
      const s = samples[0];
      if (!s || contact !== null) return;
      const p = screenToWorld(ctx.camera(), s.x, s.y);
      contact = { pointerId, touch: ctx.pointerType?.() === "touch", sx0: s.x, sy0: s.y, page: ctx.page(), from: p, held: kind()?.hold?.(env()), at: p, moved: 0 };
      hide(); // patron D30 : le curseur disparaît au premier geste de pointeur
      changed();
    },
    extend(pointerId, samples) {
      const c = contact;
      if (c === null || c.pointerId !== pointerId || samples.length === 0) return;
      for (const s of samples) c.moved = Math.max(c.moved, Math.hypot(s.x - c.sx0, s.y - c.sy0));
      const s = samples[samples.length - 1]!;
      c.at = screenToWorld(ctx.camera(), s.x, s.y);
      const k = kind();
      const was = preview;
      preview = k?.preview !== undefined && c.moved >= slop(c) ? k.preview(env(), c.from, c.at, c.held) : null;
      if (was !== null || preview !== null) changed(); // rien à repeindre tant qu'aucun aperçu n'est montré
    },
    frame() {},
    close(pointerId, how: CloseReason) {
      const c = contact;
      if (c === null || c.pointerId !== pointerId) return;
      contact = null;
      preview = null;
      const k = kind();
      if (how === "end" && k !== undefined) {
        if (c.moved < slop(c)) {
          const hit = k.tap?.(env(), c.from, SELECT_TOL_PX / ctx.camera().zoom) ?? null;
          if (hit === null) {
            const ids = pose(k, c.from, c.page);
            if (ids !== null && k.selectAfterTap) ctx.selectPosed?.(ids);
          } else if (hit !== "ignore") write(hit, c.page);
        } else {
          const w = k.bond?.(env(), c.from, c.at, c.held) ?? null;
          if (w !== null) write(w, c.page);
          // OT36 (C28) : un glisser parti du vide pose, au milieu du geste (taille fixe : pièces, table, droite…).
          else if (ctx.doc.hitTest(c.page, c.from[0], c.from[1], SELECT_TOL_PX / ctx.camera().zoom) === null && (k.tap?.(env(), c.from, SELECT_TOL_PX / ctx.camera().zoom) ?? null) === null) {
            const ids = pose(k, [(c.from[0] + c.at[0]) / 2, (c.from[1] + c.at[1]) / 2], c.page);
            if (ids !== null && k.selectAfterTap) ctx.selectPosed?.(ids);
          }
        }
      }
      changed();
    },
    live(): LivePart {
      const trace: TraceOverlay | null = ring === null ? null : { ring: { x: ring[0], y: ring[1], r: RING_PX }, witness: null, halo: null, elastic: null };
      if (trace === null && preview === null) return NO_LIVE;
      return { strokes: [], erasers: [], hidden: NONE, overlay: { ...EMPTY_OVERLAY, shapes: preview === null ? [] : [preview], ...(trace !== null ? { trace } : {}) } };
    },
    active: () => contact !== null,
    leave() {
      contact = null;
      hide();
    },
    key,
    aim(ids) {
      aimed = [...ids];
    },
  };
}
