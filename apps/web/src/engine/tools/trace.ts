/**
 * Outil Tracé sur grille (OG71, C1 avec l'étiquette de C3) : une ligne continue qui suit la grille, nœud après nœud,
 * écrite en une étape. Ligne ouverte : une `AddShape line` (D3). Ligne fermée et remplissable : composée dans un extrait
 * vide (rectangle, `ShapeToPolygon`, `SetLinePoints`) puis insérée par `ctx.insert`, une transaction (D4, DA-1), sans
 * changer d'outil (D5). Glisser : le trait suit les lignes de la grille (D11) ; toucher : un sommet par nœud, segment
 * élastique (D12, D13) ; reprise depuis le dernier sommet (D14) ; fermeture sur le premier sommet (D15) ; fin ouverte
 * (D16). Aimant : `magnet.ts` seul (D9) ; maille et découpage : `grid-walk.ts` (D10, DA-2). Aimant coupé ou page sans
 * grille : sommets libres, Maj (ou le doigt tardif) à 15° (D27). Aucune liaison des bouts (D8).
 */
import type { StrokeStyle } from "../../core/api";
import { lookFrom, type Look } from "../../core/look";
import { MAX_INNER_POINTS } from "../../core/shapes";
import { screenToWorld, worldToScreen, type Camera } from "../camera";
import { DOUBLE_TAP_PX, isDoubleTap, type Tap } from "../input/double-tap";
import type { CloseReason } from "../input/gesture";
import { editAction, enterAction, inControl, isPanKey, nudgeKey, type KeyLike } from "../input/keys";
import { DEFAULT_ITEM_STYLE, type ItemStyle } from "../item-style";
import { EMPTY_OVERLAY, type ShapePreview, type TraceOverlay } from "../render/overlay";
import { newSeed } from "../render/sketch";
import { casesOf, caseLabel, closedLabel, latticeOf, pushVertex, samePt, step, walk, type Dir, type Lattice, type Pt } from "./grid-walk";
import { magnetOn, magnetPoint } from "./magnet";
import { constrainEnd, MIN_SHAPE_PX } from "./shape";
import { HOLD_SLOP } from "./table";
import type { TraceHud, TraceHudState } from "../../ui/trace-hud";
import { NO_LIVE, type LivePart, type ToolContext, type TraceTool } from "./tool";

/** D6 : `MAX_INNER_POINTS` + 2 sommets au plus ; au-delà, le point est refusé. */
export const MAX_TRACE_VERTICES = MAX_INNER_POINTS + 2;
export const LIMIT_MESSAGE = "Limite de points atteinte";
/** D23 : rayon de l'anneau du nœud visé, px d'écran : souris et stylet, doigt. */
export const RING_PX = 12;
export const RING_TOUCH_PX = 28;
/** D15, D27 : portée du premier sommet quand les sommets sont libres, px d'écran : souris et stylet, doigt. */
export const CLOSE_REACH_PX = 12;
export const CLOSE_REACH_TOUCH_PX = 24;
/** Revue T12 (n° 3) : lignes et portée (x libre) : un changement de ligne garde l'abscisse du dernier sommet sous cet
 *  écart, px d'écran : souris et stylet, doigt. */
export const ROW_KEEP_PX = 4;
export const ROW_KEEP_TOUCH_PX = 8;
/** D30 : sans tracé ni survol, le curseur-nœud naît ici (px d'écran de la scène, sous les îlots du haut). */
export const CURSOR_HOME_PX: readonly [number, number] = [320, 240];

interface Draft {
  readonly page: string;
  readonly style: StrokeStyle;
  /** D7 : fond courant, posé seulement sur une forme fermée. */
  readonly fill: string | null;
  /** D7 : aspects figés au premier sommet, graine comprise (déc. 12) : ligne ouverte (sans fond), forme fermée. */
  readonly openLook: Look | undefined;
  readonly closedLook: Look | undefined;
  readonly seed: number | null;
  pts: Pt[];
  /** D6 : un sommet a été refusé (limite atteinte). */
  full: boolean;
}

interface Contact {
  readonly pointerId: number;
  readonly touch: boolean;
  /** D13 : seuil du toucher, px d'écran : `HOLD_SLOP` au doigt, `MIN_SHAPE_PX` à la souris et au stylet. */
  readonly slop: number;
  readonly sx0: number;
  readonly sy0: number;
  readonly t0: number;
  /** Plus grand écart au contact, px d'écran. */
  moved: number;
  /** Nœud du contact, ou point brut sans maille. */
  readonly node0: Pt;
  /** Sommets d'avant le geste : un `abort` les rend (H-10). */
  readonly before: readonly Pt[];
  /** Maille lue au contact (aimant et Alt compris), gardée pour tout le geste. */
  readonly lattice: Lattice | null;
  /** Point visé (monde) et point du doigt (monde, pastille témoin). */
  aim: Pt;
  at: Pt;
}

/** Point visé hors d'un contact (survol souris ou stylet ; curseur-nœud, T6) et sa maille. */
interface Aim {
  readonly at: Pt;
  readonly lattice: Lattice | null;
}

interface TapMark extends Tap {
  /** Le toucher tombe à moins de `DOUBLE_TAP_PX` du dernier sommet d'avant lui (D16). */
  readonly onLast: boolean;
}

const NONE: ReadonlySet<string> = new Set<string>();

/** D6 : trois sommets distincts au moins et une aire non nulle (lacet ≠ 0). */
function closable(ring: readonly Pt[]): boolean {
  if (new Set(ring.map(([x, y]) => `${x},${y}`)).size < 3) return false;
  let twice = 0;
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i]!;
    const q = ring[(i + 1) % ring.length]!;
    twice += p[0] * q[1] - q[0] * p[1];
  }
  return Math.abs(twice) > 1e-6;
}
/** Même valeur, à la tolérance de `samePt`. */
const sameV = (u: number, v: number): boolean => samePt([u, 0], [v, 0]);
/** Sommets, sans le dernier quand il répète le premier. */
const ringPart = (pts: readonly Pt[]): readonly Pt[] => (pts.length > 1 && samePt(pts[0]!, pts[pts.length - 1]!) ? pts.slice(0, -1) : pts);
/** D15 : forme revenue sur son premier sommet, D6 satisfait : son anneau (premier sommet non répété) ; sinon null. */
const closedRing = (pts: readonly Pt[]): readonly Pt[] | null =>
  pts.length >= 4 && samePt(pts[0]!, pts[pts.length - 1]!) && closable(pts.slice(0, -1)) ? pts.slice(0, -1) : null;

export function createTraceTool(ctx: ToolContext, style: () => ItemStyle, hud?: TraceHud): TraceTool {
  let draft: Draft | null = null;
  let contact: Contact | null = null;
  let hover: Aim | null = null;
  let lastTap: TapMark | null = null;
  /** D30 : curseur-nœud du clavier (et sa maille), ou null s'il est caché ; `row` : rangée de départ du zigzag isométrique. */
  let cursor: Aim | null = null;
  let row = 0;
  /** OG71 (D26) : étiquette de fermeture (texte, centre de la boîte en monde), jusqu'au prochain contact, au changement
   *  d'outil ou au premier changement du document (revue T12, n° 6 : Ctrl+Z, Ctrl+Maj+Z) ; `closingVersion` : version
   *  du document juste après l'écriture de la forme. */
  let closing: { readonly text: string; readonly at: Pt } | null = null;
  let closingVersion = -1;
  /** OG71 (D24) : caméra de la dernière pose, signature de l'état montré, vue en mouvement. */
  let shownCam: Camera | null = null;
  let shownSig = "";
  let moving = false;

  const changed = (): void => {
    ctx.requestFrame?.();
    syncHud();
  };
  /** Maille de la page montrée si l'aimant est allumé (Alt relâchée, D9) ; null : sommets libres (D27). */
  const snapOn = (): Lattice | null => (magnetOn(ctx) ? latticeOf(ctx.doc.page(ctx.page())?.grid ?? null) : null);
  /** Nœud visé : celui du cœur (`magnetPoint`) si une maille accroche, sinon le point brut. */
  const aimOf = (l: Lattice | null, p: Pt): Pt => (l !== null ? magnetPoint(ctx, ctx.page(), p[0], p[1]) : p);
  const last = (d: Draft): Pt => d.pts[d.pts.length - 1]!;
  /** D27 : sommets libres ; Maj (ou le doigt tardif) contraint à 15° depuis le dernier sommet. */
  const free = (p: Pt): Pt => {
    if (draft === null || ctx.shift?.() !== true) return p;
    const [x0, y0] = last(draft);
    return constrainEnd("line", x0, y0, p[0], p[1]);
  };
  /** Ajoute un sommet (fusion des alignés, D11) ; au-delà de la limite, le refuse (D6). */
  const add = (d: Draft, p: Pt): void => {
    const next = pushVertex(d.pts, p);
    if (next.length > MAX_TRACE_VERTICES) {
      d.full = true;
      return;
    }
    d.pts = next;
  };
  /** D11 : la tête suit le nœud visé le long des lignes de la grille, direction en cours prolongée d'abord. */
  const follow = (d: Draft, l: Lattice, n: Pt): void => {
    const head = last(d);
    if (samePt(head, n)) return;
    const prev = d.pts[d.pts.length - 2];
    const dir: Pt | null = prev === undefined ? null : [head[0] - prev[0], head[1] - prev[1]];
    for (const p of walk(head, n, l, dir)) add(d, p);
  };
  /** Premier sommet : style courant, aspect « sharp », graine tirée ici (D7). */
  const open = (p: Pt): Draft => {
    const st: ItemStyle = { ...DEFAULT_ITEM_STYLE, ...style() };
    const seed = st.roughness > 0 ? newSeed() : null;
    const base = {
      ...st,
      roundness: "sharp" as const,
      elbowed: false,
      startArrowhead: DEFAULT_ITEM_STYLE.startArrowhead,
      endArrowhead: DEFAULT_ITEM_STYLE.endArrowhead,
      textAlign: "left" as const,
    };
    const d: Draft = {
      page: ctx.page(),
      style: { color: st.color, width: st.width },
      fill: st.background,
      openLook: lookFrom({ ...base, fillStyle: "solid" }, seed),
      closedLook: lookFrom({ ...base, fillStyle: st.background === null ? "solid" : st.fillStyle }, seed),
      seed,
      pts: [p],
      full: false,
    };
    draft = d;
    ctx.stateChanged?.();
    return d;
  };
  /** D3 : ligne ouverte, une `AddShape` ; un sommet seul n'écrit rien. */
  const writeOpen = (d: Draft): void => {
    if (d.pts.length < 2) return;
    const [x0, y0] = d.pts[0]!;
    const [x1, y1] = last(d);
    const inner = d.pts.slice(1, -1).flat();
    ctx.run({
      type: "AddShape", page: d.page, shape: "line", x0, y0, x1, y1, style: d.style, fill: null,
      ...(inner.length > 0 ? { points: inner } : {}),
      ...(d.openLook ? { look: d.openLook } : {}),
    });
  };
  /** D4, DA-1 : forme fermée composée dans un extrait vide (aucune étape du document), insérée en une transaction ;
   *  faux si le cœur refuse. Patron de `engine.duplicate` ; l'extrait est libéré dans tous les cas. */
  const writeClosed = (d: Draft, ring: readonly Pt[]): boolean => {
    if (ctx.insert === undefined) return false;
    const frag = ctx.doc.extract(d.page, []);
    try {
      const page = frag.pageIds()[0];
      if (page === undefined) return false;
      const xs = ring.map((p) => p[0]);
      const ys = ring.map((p) => p[1]);
      const id = frag.apply({
        type: "AddShape", page, shape: "rect", x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys),
        style: d.style, fill: d.fill, ...(d.closedLook ? { look: d.closedLook } : {}),
      }).ids[0];
      if (id === undefined) return false;
      frag.apply({ type: "ShapeToPolygon", id });
      frag.apply({ type: "SetLinePoints", id, points: ring.flat(), start: null, end: null });
      return ctx.insert(frag) !== null;
    } catch {
      return false;
    } finally {
      frag.free();
    }
  };
  /** Fin du tracé : forme fermée si `ring` ; sinon, ou si le cœur la refuse, ligne ouverte. OG71 (D26) : une forme
   *  fermée garde son étiquette (aire et périmètre de la maille `l`) au centre de sa boîte. */
  const settle = (ring: readonly Pt[] | null, l: Lattice | null = null): void => {
    const d = draft;
    if (d === null) return;
    draft = null;
    lastTap = null;
    closing = null;
    if (ring !== null && writeClosed(d, ring)) {
      const text = closedLabel(ring, l);
      const xs = ring.map((p) => p[0]);
      const ys = ring.map((p) => p[1]);
      if (text !== null) closing = { text, at: [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2] };
      closingVersion = ctx.doc.version();
    } else writeOpen(d);
    ctx.stateChanged?.();
    changed();
  };
  /** D17 : retire le dernier sommet ; un seul : abandonne le tracé ; faux sans tracé. */
  const removeLast = (): boolean => {
    const d = draft;
    if (d === null) return false;
    d.full = false;
    if (d.pts.length <= 1) {
      draft = null;
      lastTap = null;
      ctx.stateChanged?.();
    } else d.pts = d.pts.slice(0, -1);
    changed();
    return true;
  };
  /** D16 : termine ouvert (Terminer, Échap, double toucher, changement d'outil ou de page). */
  const finish = (): void => {
    if (draft !== null) settle(null);
  };
  /** Le toucher en (sx, sy) écran tombe à moins de `DOUBLE_TAP_PX` du dernier sommet de `before`. */
  const onLast = (before: readonly Pt[], sx: number, sy: number): boolean => {
    const p = before[before.length - 1];
    if (p === undefined) return false;
    const [x, y] = worldToScreen(ctx.camera(), p[0], p[1]);
    return Math.hypot(sx - x, sy - y) <= DOUBLE_TAP_PX;
  };
  /** D15, D27, revue T12 (n° 4) : `p` est à portée du premier sommet `first` : le même nœud sur une maille à nœuds ;
   *  sommets libres, lignes et portée (x libre) : à moins de `CLOSE_REACH_PX` (doigt : `CLOSE_REACH_TOUCH_PX`) d'écran. */
  const reaches = (p: Pt, first: Pt, l: Lattice | null, touch: boolean): boolean =>
    l !== null && l.kind !== "rows"
      ? samePt(p, first)
      : Math.hypot(p[0] - first[0], p[1] - first[1]) * ctx.camera().zoom <= (touch ? CLOSE_REACH_TOUCH_PX : CLOSE_REACH_PX);
  /** D15 : halo sur le premier sommet quand le point visé y est et que la forme peut se fermer. */
  const haloOf = (d: Draft | null, aim: Aim, touch: boolean): TraceOverlay["halo"] => {
    if (d === null) return null;
    const first = d.pts[0]!;
    return reaches(aim.at, first, aim.lattice, touch) && closable(ringPart(d.pts)) ? { x: first[0], y: first[1] } : null;
  };
  /** Revue T12 (n° 3) : lignes et portée : un changement de ligne à moins de `ROW_KEEP_PX` (doigt : `ROW_KEEP_TOUCH_PX`)
   *  d'écran garde l'abscisse du dernier sommet ; la courte marche faite sur la ligne quittée part avec (tremblement). */
  const column = (d: Draft, n: Pt, touch: boolean): Pt => {
    const head = last(d);
    if (sameV(n[1], head[1])) return n; // même ligne : x libre
    const keep = (touch ? ROW_KEEP_TOUCH_PX : ROW_KEEP_PX) / ctx.camera().zoom;
    const prev = d.pts[d.pts.length - 2];
    if (prev !== undefined && sameV(prev[1], head[1]) && Math.abs(head[0] - prev[0]) < keep && Math.abs(n[0] - prev[0]) < keep) {
      d.pts = d.pts.slice(0, -1);
      return [prev[0], n[1]];
    }
    return Math.abs(n[0] - head[0]) < keep ? [head[0], n[1]] : n;
  };
  /** Revue T12 (n° 3) : au relâché d'un glisser sur lignes ou portée, une marche finale plus courte que le seuil, au bout
   *  d'un côté vertical, part. */
  const dropStub = (d: Draft, touch: boolean): void => {
    const n = d.pts.length;
    if (n < 3) return;
    const a = d.pts[n - 3]!;
    const b = d.pts[n - 2]!;
    const h = d.pts[n - 1]!;
    const keep = (touch ? ROW_KEEP_TOUCH_PX : ROW_KEEP_PX) / ctx.camera().zoom;
    if (sameV(a[0], b[0]) && sameV(b[1], h[1]) && Math.abs(h[0] - b[0]) < keep) d.pts = d.pts.slice(0, -1);
  };
  /** Revue T12 (n° 4) : lignes et portée : un dernier sommet à portée du premier devient exactement le premier ; arrivé
   *  par un côté vertical, ce côté se range sur l'abscisse du premier. Rien si la forme ne se fermerait pas (D6). */
  const closeOnFirst = (d: Draft, l: Lattice, touch: boolean): void => {
    const n = d.pts.length;
    if (n < 3) return;
    const first = d.pts[0]!;
    const head = d.pts[n - 1]!;
    if (samePt(head, first) || !reaches(head, first, l, touch)) return;
    const kept = d.pts.slice(0, -1);
    const prev = kept[kept.length - 1]!;
    if (sameV(prev[0], head[0])) kept[kept.length - 1] = [first[0], prev[1]];
    const next = [...kept, first].reduce<Pt[]>((acc, p) => pushVertex(acc, p), []);
    if (closedRing(next) !== null) d.pts = next;
  };
  /** Point visé du calque : le contact, sinon le curseur-nœud quand il est montré (revue T12, n° 1 : il prend le pas
   *  sur le survol, Espace et Entrée agissent là où est l'anneau), sinon le survol. */
  const aimNow = (): Aim | null => (contact !== null ? { at: contact.aim, lattice: contact.lattice } : (cursor ?? hover));
  /** D30 : montre le curseur-nœud au dernier sommet, sinon au survol, sinon à `CURSOR_HOME_PX`, posé sur un nœud. */
  const showCursor = (): void => {
    const l = snapOn();
    const from: Pt = draft !== null ? last(draft) : (hover?.at ?? screenToWorld(ctx.camera(), CURSOR_HOME_PX[0], CURSOR_HOME_PX[1]));
    const at = aimOf(l, from);
    cursor = { at, lattice: l };
    row = at[1];
    changed();
  };
  /** D30 : un pas de maille (`grid-walk.step`), puis le nœud du cœur ; l'aimant est relu à chaque flèche. */
  const moveCursor = (dir: Dir, n: number): void => {
    if (cursor === null) return;
    const l = snapOn();
    const at = aimOf(l, step(cursor.at, dir, l, n, row));
    if (dir === "up" || dir === "down" || l?.kind !== "nodes-iso") row = at[1];
    cursor = { at, lattice: l };
    changed();
  };
  /** D30 : Espace pose un sommet au curseur (le premier ouvre le tracé). */
  const placeCursor = (): void => {
    if (cursor === null) return;
    if (draft === null) open(cursor.at);
    else add(draft, cursor.at);
    changed();
  };
  /** D30, D15 : Entrée termine ; fermée si le curseur est sur le premier sommet et D6 satisfait ; faux sans tracé. */
  const enter = (): boolean => {
    const d = draft;
    if (d === null) return false;
    const ring = ringPart(d.pts);
    if (cursor !== null && samePt(cursor.at, d.pts[0]!) && closable(ring)) settle(ring, cursor.lattice);
    else settle(null);
    return true;
  };
  /** D30, D31 : touches du Tracé, lues par les reconnaisseurs de `keys.ts` (modificateurs, IME, champ, contrôle). */
  const key = (e: KeyLike): boolean => {
    const nudge = nudgeKey(e);
    if (nudge !== null) {
      if (cursor === null) showCursor();
      else moveCursor(nudge.dx < 0 ? "left" : nudge.dx > 0 ? "right" : nudge.dy < 0 ? "up" : "down", Math.abs(nudge.dx) + Math.abs(nudge.dy));
      return true;
    }
    if (isPanKey(e)) {
      // D31 : Espace n'est pris que curseur montré ; sinon espace + glisser déplace la vue comme avant.
      if (cursor === null || inControl(e.target)) return false;
      placeCursor();
      return true;
    }
    if (enterAction(e)) return enter();
    const edit = editAction(e);
    if (edit === "delete") return e.key === "Backspace" && removeLast();
    if (edit === "escape") {
      if (draft !== null) {
        finish();
        return true;
      }
      if (cursor === null) return false;
      cursor = null;
      changed();
      return true;
    }
    return false;
  };

  /** OG71 (D25, D6) : longueur en cases du segment en cours (dernier côté pendant un glisser sur la grille, sinon
   *  l'élastique) ; message de limite ; null sur lignes, portée et sans grille. */
  const segmentLabel = (d: Draft, scr: (p: Pt) => readonly [number, number]): TraceHudState["label"] => {
    if (d.full) return { text: LIMIT_MESSAGE, at: scr(last(d)) };
    const a = aimNow();
    const gliding = contact !== null && contact.lattice !== null && contact.moved >= contact.slop;
    const tail = last(d);
    const seg: readonly [Pt, Pt] | null = gliding
      ? d.pts.length >= 2 ? [d.pts[d.pts.length - 2]!, tail] : null
      : a !== null && !samePt(a.at, tail) ? [tail, a.at] : null;
    if (seg === null) return null;
    const n = casesOf(seg[0], seg[1], a?.lattice ?? null);
    return n === null ? null : { text: caseLabel(n, "case"), at: scr([(seg[0][0] + seg[1][0]) / 2, (seg[0][1] + seg[1][1]) / 2]) };
  };
  /** OG71 (D24 à D26) : boutons et étiquette, posés seulement quand ce qu'ils montrent change (jamais à chaque image) ;
   *  rien tant que la vue bouge. */
  const syncHud = (): void => {
    if (hud === undefined || moving) return;
    const cam = ctx.camera();
    shownCam = cam;
    const scr = (p: Pt): readonly [number, number] => worldToScreen(cam, p[0], p[1]);
    const d = draft;
    const state: TraceHudState | null =
      d !== null
        ? { at: scr(last(d)), canFinish: d.pts.length >= 2, canRemove: true, label: segmentLabel(d, scr) }
        : closing !== null
          ? { at: null, canFinish: false, canRemove: false, label: { text: closing.text, at: scr(closing.at) } }
          : null;
    const sig = JSON.stringify(state);
    if (sig === shownSig) return;
    shownSig = sig;
    if (state === null) hud.hide();
    else hud.show(state);
  };

  return {
    begin(pointerId, samples) {
      const s = samples[0];
      if (!s || contact !== null) return;
      closing = null; // OG71 (D26) : l'étiquette de fermeture part au prochain contact
      const l = snapOn();
      const raw = screenToWorld(ctx.camera(), s.x, s.y);
      const node0 = aimOf(l, raw);
      const before: readonly Pt[] = draft?.pts ?? [];
      if (draft === null) open(node0);
      // D14 : reprise, segment droit du dernier sommet au nœud du contact (sur la grille ; libre : au relâché).
      else if (l !== null) add(draft, node0);
      const touch = ctx.pointerType?.() === "touch";
      contact = { pointerId, touch, slop: touch ? HOLD_SLOP : MIN_SHAPE_PX, sx0: s.x, sy0: s.y, t0: s.t, moved: 0, node0, before, lattice: l, aim: node0, at: raw };
      hover = null;
      cursor = null; // D30 : le curseur-nœud disparaît au premier geste de pointeur
      changed();
    },
    extend(pointerId, samples) {
      const c = contact;
      const d = draft;
      if (c === null || c.pointerId !== pointerId || d === null || samples.length === 0) return;
      for (const s of samples) {
        c.moved = Math.max(c.moved, Math.hypot(s.x - c.sx0, s.y - c.sy0));
        c.at = screenToWorld(ctx.camera(), s.x, s.y);
        c.aim = c.lattice !== null ? aimOf(c.lattice, c.at) : free(c.at);
        if (c.lattice !== null && c.moved >= c.slop) follow(d, c.lattice, c.lattice.kind === "rows" ? column(d, c.aim, c.touch) : c.aim);
      }
      changed();
    },
    frame() {
      // Revue T12 (n° 6) : le document a changé depuis la fermeture (annulation, rétablissement…) : l'étiquette part.
      if (closing !== null && ctx.doc.version() !== closingVersion) {
        closing = null;
        changed();
      }
      // Aperçu calculé dans live() ; ici, seulement la place du HUD quand la caméra change (OG71, D24).
      if (hud === undefined || shownCam === null || (draft === null && closing === null)) return;
      const cam = ctx.camera();
      if (cam.zoom === shownCam.zoom && cam.tx === shownCam.tx && cam.ty === shownCam.ty) {
        if (!moving) return;
        moving = false;
        shownSig = "";
        syncHud();
        return;
      }
      // La vue bouge (déplacement, zoom, pincement) : HUD caché, replacé à la première image immobile.
      if (!moving) {
        moving = true;
        shownSig = "";
        hud.hide();
      }
      shownCam = cam;
      ctx.requestFrame?.();
    },
    close(pointerId: number, how: CloseReason) {
      const c = contact;
      if (c === null || c.pointerId !== pointerId) return;
      contact = null;
      const d = draft;
      if (d === null) return;
      if (how === "abort") {
        // H-10 : paume ou second doigt : les sommets du geste partent, le tracé reste ouvert.
        if (c.before.length === 0) {
          draft = null;
          ctx.stateChanged?.();
        } else d.pts = [...c.before];
        changed();
        return;
      }
      if (how === "cancel") {
        changed(); // D39 : les sommets reçus restent
        return;
      }
      const l = c.lattice;
      // D13 : sous le seuil, ou levé sur le nœud de son contact (nœuds seulement), c'est un toucher.
      const tap = c.moved < c.slop || (l !== null && l.kind !== "rows" && samePt(c.aim, c.node0));
      const mark: TapMark = { t: c.t0, x: c.sx0, y: c.sy0, onLast: onLast(c.before, c.sx0, c.sy0) };
      if (tap && lastTap !== null && lastTap.onLast && mark.onLast && isDoubleTap(lastTap, mark)) {
        settle(null); // D16 : double toucher sur le dernier sommet
        return;
      }
      if (l !== null) {
        if (tap) add(d, c.aim);
        else if (l.kind === "rows") dropStub(d, c.touch);
        if (l.kind === "rows") closeOnFirst(d, l, c.touch);
        const ring = closedRing(d.pts);
        if (ring !== null) {
          settle(ring, l);
          return;
        }
      } else {
        // D27 : toucher : sommet au contact (déjà posé pour un premier sommet) ; glisser : sommet au relâché.
        const p = tap ? (c.before.length === 0 ? null : free(c.node0)) : c.aim;
        if (p !== null) {
          if (reaches(p, d.pts[0]!, null, c.touch) && closable(d.pts)) {
            settle(d.pts);
            return;
          }
          add(d, p);
        }
      }
      lastTap = tap ? mark : null;
      changed();
    },
    live(): LivePart {
      const d = draft;
      const aim = aimNow();
      if (d === null && aim === null) return NO_LIVE;
      const shapes: ShapePreview[] = [];
      if (d !== null && d.pts.length >= 2) {
        // Revue T12 (n° 7) : forme fermée montrée seulement pendant un geste (le relâché la ferme) ; sans contact, Échap
        // et Terminer écrivent une ligne ouverte : l'aperçu la montre ouverte, le halo dit qu'Entrée fermerait.
        const ring = contact !== null ? closedRing(d.pts) : null;
        const pts = ring ?? d.pts;
        const look = ring !== null ? d.closedLook : d.openLook;
        const [x0, y0] = pts[0]!;
        const [x1, y1] = pts[pts.length - 1]!;
        shapes.push({
          shape: "line", x0, y0, x1, y1, points: pts.slice(1, -1).flat(), style: d.style, fill: ring !== null ? d.fill : null,
          ...(look ? { look } : {}),
          ...(d.seed !== null ? { seed: d.seed } : {}),
          ...(ring !== null ? { polygon: true as const } : {}),
        });
      }
      let trace: TraceOverlay | undefined;
      if (aim !== null) {
        const touch = contact?.touch === true;
        const gliding = contact !== null && contact.lattice !== null && contact.moved >= contact.slop;
        const tail = d === null ? null : last(d);
        trace = {
          ring: { x: aim.at[0], y: aim.at[1], r: touch ? RING_TOUCH_PX : RING_PX },
          witness: touch && contact !== null ? { x: contact.at[0], y: contact.at[1] } : null,
          halo: haloOf(d, aim, touch),
          elastic: tail !== null && !gliding && !samePt(tail, aim.at) ? [tail[0], tail[1], aim.at[0], aim.at[1]] : null,
        };
      }
      return { strokes: [], erasers: [], hidden: NONE, overlay: { ...EMPTY_OVERLAY, shapes, ...(trace ? { trace } : {}) } };
    },
    active: () => contact !== null,
    hover(sx, sy) {
      if (contact !== null) return;
      const l = snapOn();
      const raw = screenToWorld(ctx.camera(), sx, sy);
      const at = l !== null ? aimOf(l, raw) : free(raw);
      if (hover !== null && (hover.lattice === null) === (l === null) && samePt(hover.at, at)) return;
      hover = { at, lattice: l };
      // Revue T12 (n° 1) : un survol qui change de nœud reprend le curseur-nœud montré (un seul point visé).
      if (cursor !== null) {
        cursor = { at, lattice: l };
        row = at[1];
      }
      changed();
    },
    leave() {
      contact = null;
      hover = null;
      lastTap = null;
      cursor = null;
      closing = null;
      finish();
      moving = false;
      shownSig = "";
      hud?.hide();
    },
    key,
    drafting: () => draft !== null,
    removeLast,
    finish,
    showCursor,
  };
}
