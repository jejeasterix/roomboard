/**
 * OH45 (DA-1 ; cadrage #5, #6, #10, #13 à #19, #30) : couche des instruments. SVG dans le conteneur des scènes
 * (`.rb-stages`), au-dessus de `#stage`, ajouté à la main (patron `ObjectBar`) : ses appuis ne vont ni au routeur ni à
 * l'échantillonneur, et rien n'est dessiné dans le calque d'édition. Dessin recalculé en px d'écran à chaque caméra.
 * Un groupe focalisable `[data-instrument]` par instrument de la page montrée ; ses zones de prise sont des chemins
 * transparents, seuls à recevoir les appuis (la bande de 16 px des bords reste à la page) ; la zone d'un appui se lit
 * par `zoneAt` (poignée, puis bout, puis corps), pas par le chemin touché. Un `startPointerGesture` par pointeur ; deux
 * doigts sur le même instrument (le second peut tomber juste à côté, OT57) le tournent et le déplacent ; un doigt pendant qu'un stylet trace le tient sans le
 * bouger. Écouteurs natifs posés sur les éléments (pas la délégation de Solid, qui passe par `document`) : un appui ou
 * une touche pris par l'instrument s'arrête à lui.
 */
import { For, Index, Show, createEffect, createMemo, createSignal, onCleanup, onMount, type Accessor, type JSX } from "solid-js";
import { ENGINE_KEYS } from "../app/table-picker";
import { screenToWorld, worldToScreen, type Camera } from "../engine/camera";
import type { Engine, StrokeGuide } from "../engine/engine";
import { objectMenuKey } from "../engine/input/keys";
import type { InputSample } from "../engine/input/sampler";
import { lineWidthPx } from "../engine/render/grid-paint";
import { SECOND_FINGER_MS } from "../engine/input/router";
import { latticeOf, step as gridStep, type Dir } from "../engine/tools/grid-walk";
import { magnetOn, magnetPoint } from "../engine/tools/magnet";
import { PINCH_REACH_PX } from "../engine/tools/object-pinch";
import type { ToolContext } from "../engine/tools/tool";
import { arcOfSweep, sweepStep } from "../instruments/compass";
import { defOf } from "../instruments/kinds";
import {
  GUIDE_REACH_IN_PX, GUIDE_REACH_OUT_PX, arcWorld, dragInstrument, boxOfShapes, bubbleSpot, nearestEdge, nearShapes, normDeg, projectOn, screenPath, twoFinger, zoneAt,
  type DragCtx, type Geo, type HitShape, type Instrument, type MeasureUnit, type PaintPart, type PaintView, type Pt, type Zone,
} from "../instruments/model";
import type { InstrumentStore } from "../instruments/store";
import { TRACE_BLOCKED_TEXT, traceTo } from "../instruments/trace";
import { scaleOf } from "../instruments/units";

const BUBBLE_CHAR_PX = 8;
const BUBBLE_H_PX = 16;
// Les graduations et les chiffres dépassent les zones de prise : marge ajoutée à la boîte avant de poser la bulle.
const BUBBLE_MARGIN_PX = 44;
import { startPointerGesture } from "./pointer-gesture";

export type InstrumentEngine = Pick<Engine, "camera" | "onCamera" | "state" | "onState" | "wheel" | "setStrokeGuide" | "commitTrace" | "traceStyle" | "traceBlocked">;
export interface InstrumentLayerProps {
  readonly engine: Accessor<InstrumentEngine>;
  readonly doc: Accessor<ToolContext["doc"]>;
  readonly stage: Accessor<HTMLElement>;
  /** Conteneur des scènes (`.rb-stages`, position relative) : racine de la couche, ajoutée à la main. */
  readonly mount: HTMLElement;
  readonly store: Accessor<InstrumentStore>;
  /** Un stylet trace sur la page (`BoardSession.sampler.penInContact()`). */
  penInContact(): boolean;
  /** Avis montré à l'utilisateur (« Fermez d'abord la pipette, le rognage ou l'orbite »). */
  notify?(text: string): void;
}
/** Touches gardées par un instrument qui a le focus (ENGINE_KEYS étendu, #30) : elles n'atteignent pas le moteur. */
export const INSTRUMENT_KEYS: ReadonlySet<string> = new Set([...ENGINE_KEYS, "Enter", "+", "=", "-", "−", "Tab"]);

const ARROWS: Readonly<Record<string, Dir>> = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down" };
const DIR_VEC: Readonly<Record<Dir, Pt>> = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };

interface Touch {
  readonly pointerId: number;
  /** Heure de l'appui (`timeStamp`). */
  readonly t: number;
  start: Pt;
  now: Pt;
}
interface Hold {
  readonly id: string;
  /** État au début du geste : l'étape va de lui à l'état final. */
  readonly origin: Instrument;
  /** Base du calcul (reprise après la levée d'un des deux doigts, ou après un trait du stylet). */
  base: Instrument;
  zone: Zone;
  touches: Touch[];
  two: { readonly i0: Instrument; readonly a0: Pt; readonly b0: Pt } | null;
  sweep: number;
  last: number;
  /** Un stylet traçait à l'appui (#17) : le doigt tient l'instrument, aucun geste. */
  readonly held: boolean;
}

export function instrumentGeo(cam: Camera, doc: ToolContext["doc"], i: Instrument, prefer: MeasureUnit | null): Geo {
  return { zoom: cam.zoom, scale: scaleOf(doc.page(i.page), i.unit ?? prefer) };
}
const flat = (p: readonly number[]): Pt[] => Array.from({ length: p.length / 3 }, (_, k) => [p[3 * k]!, p[3 * k + 1]!] as const);
const hitPath = (cam: Camera, h: HitShape): string =>
  h.kind === "poly" ? screenPath(cam, h.pts, true, false, 1) : screenPath(cam, arcWorld(h.c, h.r, 0, 360, 15), true, false, 1);
type PathPart = Extract<PaintPart, { tag: "path" }>;
type TextPart = Extract<PaintPart, { tag: "text" }>;

export function InstrumentLayer(props: InstrumentLayerProps): JSX.Element {
  const [tick, bump] = createSignal(undefined, { equals: false });
  const [guidedEdge, setGuidedEdge] = createSignal<string | null>(null);
  const [preview, setPreview] = createSignal<{ readonly origin: Instrument; readonly sweep: number } | null>(null);
  const [said, say] = createSignal("");
  const holds = new Map<string, Hold>();
  /** OS13 (U3-5) : gestes en cours et leur instrument, abandonnés quand il quitte le DOM sous le doigt. */
  const stops = new Map<() => void, string>();
  const drop = (id: string): void => {
    for (const [stop, of] of stops) {
      if (of !== id) continue;
      stop();
      stops.delete(stop);
    }
    holds.delete(id);
    if (holds.size === 0) measured = null;
  };
  let arc: { readonly id: string; readonly origin: Instrument; sweep: number } | null = null;
  let alt = false;
  let focused: string | null = null;

  const win = (): (Window & typeof globalThis) | null => props.mount.ownerDocument.defaultView;
  /** Pixels de l'appareil : graduations posées sur leur grille, un pixel d'épaisseur, à tous les zooms (#5). */
  const dpr = (): number => win()?.devicePixelRatio || 1;
  const cam = (): Camera => props.engine().camera();
  // OS11 (U3-1) : page prise dans l'état émis (patron `CoverLayer`) : la pose du stylet la demande avant son premier dessin.
  const shownPage = new WeakMap<InstrumentEngine, string>();
  const page = (): string => {
    const e = props.engine();
    let p = shownPage.get(e);
    if (p === undefined) shownPage.set(e, (p = e.state().page));
    return p;
  };
  const geoOf = (i: Instrument): Geo => instrumentGeo(cam(), props.doc(), i, props.store().prefs().unit);
  /** OS13 (U3-9) : scène mesurée une fois par geste. */
  let measured: DOMRect | null = null;
  const world = (e: { readonly clientX: number; readonly clientY: number }): Pt => {
    const r = measured ?? props.stage().getBoundingClientRect();
    return screenToWorld(cam(), e.clientX - r.left, e.clientY - r.top);
  };
  // Aimant de la grille par `magnet.ts` seul (décision 0337) : un état `grid.snap`, Alt le coupe.
  const magnetCtx = (i: Instrument) => ({ doc: props.doc(), page: () => i.page, alt: () => alt });
  const dragCtx = (i: Instrument, snap: boolean): DragCtx => {
    const m = magnetCtx(i);
    const on = magnetOn(m);
    return { ...geoOf(i), snap, magnet: (x, y) => (on ? magnetPoint(m, i.page, x, y) : null) };
  };
  const arcPath = (origin: Instrument, sweep: number): string | null => {
    const pts = arcOfSweep(origin, sweep, cam().zoom);
    return pts === null ? null : screenPath(cam(), flat(pts), false, false, 1);
  };
  const announce = (id: string): void => {
    const i = props.store().get(id);
    if (i === null) return;
    const def = defOf(i.kind);
    say(`${def.label} : ${def.measure(i, geoOf(i).scale, null)}`);
  };
  const writeTrace = (pts: readonly number[] | null): void => {
    if (pts === null) return;
    const e = props.engine();
    if (e.traceBlocked()) {
      props.notify?.(TRACE_BLOCKED_TEXT);
      say(TRACE_BLOCKED_TEXT);
      return;
    }
    traceTo(e, pts);
  };

  // --- Gestes au doigt -------------------------------------------------------------------------------------------
  /** Repart de l'état courant : les doigts reprennent d'où ils sont, sans saut. */
  const rebase = (h: Hold): void => {
    const cur = props.store().get(h.id) ?? h.base;
    h.base = cur;
    for (const x of h.touches) x.start = x.now;
    const [a, b] = h.touches;
    if (h.two !== null && a !== undefined && b !== undefined) h.two = { i0: cur, a0: a.now, b0: b.now };
  };
  const live = (h: Hold): void => {
    const s = props.store();
    if (s.get(h.id) === null) return;
    const [a, b] = h.touches;
    let next: Instrument;
    if (a !== undefined && b !== undefined && h.two !== null) next = twoFinger(h.two.i0, h.two.a0, h.two.b0, a.now, b.now, s.prefs().snap);
    else if (a !== undefined) next = dragInstrument(defOf(h.base.kind), h.base, h.zone, a.start, a.now, dragCtx(h.base, h.zone === "pencil" ? false : s.prefs().snap));
    else return;
    if (h.zone === "pencil" && h.two === null) {
      h.sweep += sweepStep(h.last, next.angle);
      h.last = next.angle;
      setPreview({ origin: h.origin, sweep: h.sweep });
    }
    s.update(h.id, next);
  };
  const end = (h: Hold, t: Touch, cancelled: boolean): void => {
    const s = props.store();
    h.touches = h.touches.filter((x) => x !== t);
    if (h.touches.length > 0) {
      // L'autre doigt garde son geste (filtre par pointeur) : il déplace depuis l'état courant.
      h.two = null;
      h.zone = "body";
      rebase(h);
      return;
    }
    holds.delete(h.id);
    setPreview(null);
    if (cancelled) {
      s.update(h.id, h.origin);
      return;
    }
    // Étape de l'instrument d'abord : Ctrl+Z retire le cercle seul, le compas reste (S3).
    s.settle(h.id, h.origin);
    if (h.zone === "pencil") writeTrace(arcOfSweep(h.origin, h.sweep, cam().zoom));
    announce(h.id);
  };
  const onDown = (id: string, e: PointerEvent): void => {
    if (e.button > 0) return;
    const s = props.store();
    const i = s.get(id);
    if (i === null) return;
    e.stopPropagation();
    alt = e.altKey;
    if (holds.size === 0) measured = null;
    measured ??= props.stage().getBoundingClientRect();
    s.choose(id);
    (e.currentTarget as Element | null)?.closest<SVGGElement>("[data-instrument]")?.focus?.();
    const w = world(e);
    let h = holds.get(id);
    if (h === undefined) {
      // Priorité d'un appui (#5) par la géométrie : la cible de 48 px de la poignée gagne sur le corps qu'elle chevauche.
      const zone = zoneAt(defOf(i.kind).hitShapes(i, geoOf(i)), w[0], w[1]) ?? "body";
      h = { id, origin: i, base: i, zone, touches: [], two: null, sweep: 0, last: i.angle, held: props.penInContact() };
      holds.set(id, h);
    } else if (h.touches.length >= 2) return;
    const t: Touch = { pointerId: e.pointerId, t: e.timeStamp, start: w, now: w };
    h.touches.push(t);
    if (h.touches.length === 2) {
      rebase(h);
      h.two = { i0: h.base, a0: h.touches[0]!.now, b0: t.now };
    }
    const hold = h;
    const stop: () => void = startPointerGesture(e, {
      accept: () => !hold.held,
      move(m) {
        alt = m.altKey;
        t.now = world(m);
        // #17 : tant qu'un stylet trace, le doigt tient l'instrument ; il reprend ensuite d'où il est.
        if (props.penInContact()) {
          rebase(hold);
          return;
        }
        live(hold);
      },
      finish(u) {
        stops.delete(stop);
        end(hold, t, u === null);
        if (holds.size === 0) measured = null;
      },
    });
    stops.set(stop, id);
  };
  /** OT57 : instrument tenu par un doigt posé il y a moins de `SECOND_FINGER_MS` et à `PINCH_REACH_PX` au plus duquel `e`
   *  tombe : ce doigt est le second du geste. Plus tard, il trace (un doigt tient la règle, l'autre suit son bord) ; un
   *  stylet n'est jamais pris. */
  const besideHeld = (e: PointerEvent): string | null => {
    if (e.pointerType !== "touch" || props.penInContact()) return null;
    for (const [id, h] of holds) {
      const i = props.store().get(id);
      const first = h.touches[0];
      if (i === null || first === undefined || h.touches.length !== 1 || h.held || e.timeStamp - first.t > SECOND_FINGER_MS) continue;
      if (nearShapes(defOf(i.kind).hitShapes(i, geoOf(i)), ...world(e), PINCH_REACH_PX / cam().zoom)) return id;
    }
    return null;
  };
  const onWheel = (e: WheelEvent): void => {
    e.preventDefault();
    e.stopPropagation();
    const r = props.stage().getBoundingClientRect();
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? r.height : 1;
    props.engine().wheel({ x: e.clientX - r.left, y: e.clientY - r.top, deltaX: e.deltaX * unit, deltaY: e.deltaY * unit, ctrlKey: e.ctrlKey || e.metaKey });
  };
  const onContext = (id: string, e: MouseEvent): void => {
    e.preventDefault();
    e.stopPropagation();
    props.store().choose(id);
  };

  // --- Clavier (#30) ----------------------------------------------------------------------------------------------
  const nudge = (i: Instrument, dir: Dir, big: boolean): Instrument => {
    const m = magnetCtx(i);
    if (magnetOn(m)) {
      const p = gridStep([i.x, i.y], dir, latticeOf(props.doc().page(i.page)?.grid ?? null), big ? 5 : 1);
      const [x, y] = magnetPoint(m, i.page, p[0], p[1]);
      return { ...i, x, y };
    }
    const d = geoOf(i).scale.perMm * (big ? 10 : 1);
    const [dx, dy] = DIR_VEC[dir];
    return { ...i, x: i.x + dx * d, y: i.y + dy * d };
  };
  const finishArc = (): void => {
    const a = arc;
    arc = null;
    if (a === null) return;
    setPreview(null);
    props.store().settle(a.id, a.origin);
    writeTrace(arcOfSweep(a.origin, a.sweep, cam().zoom));
  };
  const arcKey = (i: Instrument, dir: 1 | -1): void => {
    if (arc === null || arc.id !== i.id) arc = { id: i.id, origin: i, sweep: 0 };
    const d = (props.store().prefs().snap ? 15 : 1) * dir;
    arc.sweep += d;
    props.store().update(i.id, { ...i, angle: normDeg(i.angle + d) });
    setPreview({ origin: arc.origin, sweep: arc.sweep });
  };
  const focusOf = (id: string): void => {
    root.querySelector<SVGGElement>(`[data-instrument="${id}"]`)?.focus?.();
  };
  const focusNext = (id: string, back: boolean): boolean => {
    const list = props.store().onPage(page());
    const k = list.findIndex((i) => i.id === id);
    const next = list[back ? k - 1 : k + 1];
    if (next === undefined) return false;
    props.store().choose(next.id);
    focusOf(next.id);
    return true;
  };
  const onKey = (id: string, e: KeyboardEvent): void => {
    const s = props.store();
    const i = s.get(id);
    if (i === null) return;
    const ctrl = e.ctrlKey || e.metaKey;
    if (e.defaultPrevented) {
      // Échap déjà pris par un geste en cours (`startPointerGesture`) : le geste est annulé, l'instrument reste.
      if (!ctrl && INSTRUMENT_KEYS.has(e.key)) e.stopPropagation();
      return;
    }
    const def = defOf(i.kind);
    const geo = geoOf(i);
    const side = e.key === "ArrowLeft" || e.key === "ArrowRight";
    if (arc !== null && !(ctrl && e.shiftKey && side && arc.id === id)) finishArc();
    let handled = true;
    if (objectMenuKey(e as KeyboardEvent & { readonly target: Element | null })) root.ownerDocument.querySelector<HTMLElement>("[data-instrument-bar] button")?.focus();
    else if (!ctrl && (e.key === "Escape" || e.key === "Delete" || e.key === "Backspace")) {
      s.remove(id);
      props.stage().focus();
    } else if (!ctrl && e.key === "Tab") handled = focusNext(id, e.shiftKey);
    else if (!ctrl && e.key === "Enter" && e.shiftKey) {
      const n = def.edges(i, geo).length;
      if (n > 1) s.apply(id, { ...i, edge: (i.edge + 1) % n });
    } else if (!ctrl && e.key === "Enter") writeTrace(def.trace(i, geo));
    else if (!ctrl && (e.key === "+" || e.key === "=")) s.apply(id, def.adjust(i, 1, geo.scale));
    else if (!ctrl && (e.key === "-" || e.key === "−")) s.apply(id, def.adjust(i, -1, geo.scale));
    else if (ctrl && e.shiftKey && side && i.kind === "compass") arcKey(i, e.key === "ArrowRight" ? 1 : -1);
    else if (ctrl && !e.shiftKey && side) s.apply(id, { ...i, angle: normDeg(i.angle + (s.prefs().snap ? 15 : 1) * (e.key === "ArrowRight" ? 1 : -1)) });
    else if (!ctrl && !e.altKey && ARROWS[e.key] !== undefined) s.apply(id, nudge(i, ARROWS[e.key]!, e.shiftKey));
    else handled = false;
    if (!handled) {
      // Touches du moteur sans effet ici (Espace, Alt+flèche…) : elles s'arrêtent quand même à l'instrument ; Tab
      // après le dernier sort ; Ctrl+Z, Ctrl+Y et les lettres d'outil remontent.
      if (!ctrl && e.key !== "Tab" && INSTRUMENT_KEYS.has(e.key)) e.stopPropagation();
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    announce(id);
  };

  // --- Guide du Stylo (#10, DA-3) ---------------------------------------------------------------------------------
  const source = (_pointerId: number, at: InputSample, _pointerType: string): StrokeGuide | null => {
    const c = cam();
    const list = props.store().onPage(page()).map((i) => ({ id: i.id, edges: defOf(i.kind).edges(i, geoOf(i)) }));
    if (list.length === 0) return null;
    const [wx, wy] = screenToWorld(c, at.x, at.y);
    const hit = nearestEdge(list, wx, wy, GUIDE_REACH_IN_PX / c.zoom, GUIDE_REACH_OUT_PX / c.zoom);
    if (hit === null) return null;
    setGuidedEdge(hit.edge.id);
    return {
      project(s) {
        const now = cam();
        const [x, y] = screenToWorld(now, s.x, s.y);
        const [px, py] = projectOn(hit.edge, x, y);
        const [sx, sy] = worldToScreen(now, px, py);
        return { ...s, x: sx, y: sy };
      },
      done() {
        setGuidedEdge(null);
      },
    };
  };

  const focusPosed = (s: InstrumentStore): void => {
    const p = s.lastPosed();
    if (p === null || p === focused) return;
    focused = p;
    queueMicrotask(() => focusOf(p));
  };
  createEffect(() => {
    const e = props.engine();
    const s = props.store();
    shownPage.delete(e); // la page a pu changer pendant qu'un autre onglet était montré
    const offCam = e.onCamera(() => bump());
    const offState = e.onState((s) => {
      shownPage.set(e, s.page);
      bump();
    });
    const offStore = s.subscribe(() => {
      bump();
      focusPosed(s);
    });
    e.setStrokeGuide(source);
    bump();
    onCleanup(() => {
      offCam();
      offState();
      offStore();
      e.setStrokeGuide(null);
    });
  });
  // Taille de la scène et pixels de l'appareil (zoom du navigateur) : redessin.
  const onResize = (): void => bump();
  win()?.addEventListener("resize", onResize);
  onCleanup(() => win()?.removeEventListener("resize", onResize));

  /** OS13 (U3-9) : dernier cadre lu ; pendant un geste, la scène ne bouge pas. */
  let shownBox: { x: number; y: number; w: number; h: number } | null = null;
  const box = () => {
    tick();
    // OS11 (U3-2) : rien à montrer : aucune lecture de mise en page à chaque trait relâché.
    if (ids().length === 0 && preview() === null) return { x: 0, y: 0, w: 0, h: 0 };
    if (measured !== null && shownBox !== null) return shownBox;
    const s = measured ?? props.stage().getBoundingClientRect();
    const m = props.mount.getBoundingClientRect();
    shownBox = { x: s.left - m.left, y: s.top - m.top, w: s.width, h: s.height };
    return shownBox;
  };
  const ids = (): string[] => {
    tick();
    return props.store().onPage(page()).map((i) => i.id);
  };
  const previewD = (): string | null => {
    tick();
    const p = preview();
    return p === null ? null : arcPath(p.origin, p.sweep);
  };
  const root = (
    <div
      class="rb-instruments"
      data-instruments
      style={{ position: "absolute", left: `${box().x}px`, top: `${box().y}px`, width: `${box().w}px`, height: `${box().h}px`, "pointer-events": "none" }}
    >
      <svg width="100%" height="100%" pointer-events="none" style={{ "touch-action": "none" }} ref={(el) => el.addEventListener("wheel", onWheel, { passive: false })}>
        <For each={ids()}>
          {(id) => {
            const inst = createMemo((): Instrument | null => {
              tick();
              return props.store().get(id);
            }, null, { equals: false });
            const parts = createMemo((): readonly PaintPart[] => {
              const i = inst();
              if (i === null) return [];
              const view: PaintView = { ...geoOf(i), camera: cam(), dpr: dpr(), chosen: props.store().chosen() === id, guidedEdge: guidedEdge() };
              return defOf(i.kind).paint(i, view);
            });
            const thin = (): number => lineWidthPx(dpr()) / dpr();
            const paths = () => parts().filter((p): p is PathPart => p.tag === "path");
            const texts = () => parts().filter((p): p is TextPart => p.tag === "text");
            const hits = createMemo((): string[] => {
              const i = inst();
              return i === null ? [] : defOf(i.kind).hitShapes(i, geoOf(i)).map((h) => hitPath(cam(), h));
            });
            const label = (): string => {
              const i = inst();
              if (i === null) return "";
              const d = defOf(i.kind);
              return `${d.label}, ${d.measure(i, geoOf(i).scale, null)}`;
            };
            const bubble = () => {
              const i = inst();
              if (i === null || props.store().chosen() !== id) return null;
              const text = defOf(i.kind).measure(i, geoOf(i).scale, holds.get(id)?.zone ?? null);
              const bx = boxOfShapes(defOf(i.kind).hitShapes(i, geoOf(i)));
              const [ax, ay] = worldToScreen(cam(), bx.x0, bx.y0);
              const [cx, cy] = worldToScreen(cam(), bx.x1, bx.y1);
              const [x, y] = bubbleSpot(
                { x0: Math.min(ax, cx) - BUBBLE_MARGIN_PX, y0: Math.min(ay, cy) - BUBBLE_MARGIN_PX, x1: Math.max(ax, cx) + BUBBLE_MARGIN_PX, y1: Math.max(ay, cy) + BUBBLE_MARGIN_PX },
                BUBBLE_CHAR_PX * text.length, BUBBLE_H_PX, box(), 6,
              );
              return { x, y, text };
            };
            const wire = (g: SVGGElement): void => {
              onCleanup(() => drop(id));
              g.addEventListener("keydown", (e) => onKey(id, e));
              g.addEventListener("contextmenu", (e) => onContext(id, e));
              g.addEventListener("focusout", () => finishArc());
            };
            return (
              <g ref={wire} data-instrument={id} data-kind={inst()?.kind ?? ""} tabindex="0" role="group" aria-label={label()}>
                <Index each={paths()}>
                  {(p) => (
                    <path class={`rb-instrument-${p().cls}`} d={p().d} stroke-width={p().cls === "tick" ? thin() : undefined} pointer-events="none" />
                  )}
                </Index>
                <Index each={texts()}>
                  {(t) => (
                    <text class={`rb-instrument-${t().cls}`} x={t().x} y={t().y} transform={`rotate(${t().rotate} ${t().x} ${t().y})`} pointer-events="none">
                      {t().text}
                    </text>
                  )}
                </Index>
                <Index each={hits()}>
                  {(d) => (
                    <path
                      ref={(el) => el.addEventListener("pointerdown", (e) => onDown(id, e))}
                      class="rb-instrument-hit"
                      d={d()}
                      fill="transparent"
                      pointer-events="all"
                      style={{ "touch-action": "none" }}
                    />
                  )}
                </Index>
                <Show when={bubble()}>
                  {(b) => (
                    <text class="rb-instrument-bubble" data-instrument-bubble x={b().x} y={b().y} text-anchor="middle" dominant-baseline="central" pointer-events="none">
                      {b().text}
                    </text>
                  )}
                </Show>
              </g>
            );
          }}
        </For>
        <Show when={previewD()}>
          {(d) => <path class="rb-instrument-preview" d={d()} fill="none" stroke={props.engine().traceStyle().color} stroke-width={props.engine().traceStyle().width * cam().zoom} pointer-events="none" />}
        </Show>
      </svg>
      <div class="rb-sr" aria-live="polite" data-instrument-live>
        {said()}
      </div>
    </div>
  ) as HTMLDivElement;
  // Un appui sur la page hors de tout instrument retire le choix (barre cachée, instrument posé) ; l'appui suit son chemin.
  const onPage = (e: PointerEvent): void => {
    const s = props.store();
    if (s.chosen() === null) return;
    if ((e.target as Element | null)?.closest?.("[data-instrument], [data-instrument-bar]") != null) return;
    const beside = props.stage().contains(e.target as Node | null) ? besideHeld(e) : null;
    if (beside === null) s.choose(null);
    else onDown(beside, e); // en capture : la page ne reçoit pas cet appui
  };
  onMount(() => {
    props.mount.appendChild(root);
    props.mount.addEventListener("pointerdown", onPage, true);
  });
  onCleanup(() => {
    props.mount.removeEventListener("pointerdown", onPage, true);
    root.remove();
  });
  return null;
}
