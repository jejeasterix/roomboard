/**
 * OH13 (DA-1, DA-5 ; cadrage #15 à #19, #37) : couche unique du rideau, du projecteur et de la loupe, dans `.rb-stages`,
 * au-dessus de `#stage`, sous les instruments (montés après) et la barre de l'élément (z 3). Racine sans `z-index` :
 * ses commandes (`data-cover-ctl`) passent au-dessus du balayage de Présenter (z 30). Zone couverte et ombre ne prennent
 * aucun appui (`pointer-events: none`, pas d'écouteur) : l'écriture y est refusée par la garde du moteur
 * (`setCoverGuard`) ; molette, pincement, Main et laser restent au routeur. Patron de montage d'`InstrumentLayer` :
 * racine ajoutée à la main dans `mount`, écouteurs natifs sur les commandes, `onCleanup`.
 * Ordre interne : disque de la loupe, ombre du projecteur, rideau, puis les commandes de la loupe et du projecteur (F1 :
 * au-dessus du rideau, #15).
 */
import { createEffect, createSignal, onCleanup, onMount, type Accessor, type JSX } from "solid-js";
import type { Bounds, CoreDocument, PageView } from "../core/api";
import { coveredRect } from "../covers/curtain";
import { pageViewCache, type Shown } from "../covers/page-view-cache";
import { shadedAt } from "../covers/spotlight";
import type { Engine } from "../engine/engine";
import type { CoverStore } from "../app/cover-host";
import { CurtainPart } from "./CurtainPart";
import { createLoupeParts } from "./LoupePart";
import { createSpotlightParts } from "./SpotlightPart";
import type { Rect } from "./island-place";

export type CoverEngine = Pick<Engine, "camera" | "onCamera" | "state" | "onState" | "writeCover" | "setCoverGuard" | "wheel" | "paintMagnified" | "onRedraw">;
export interface CoverLayerProps {
  readonly engine: Accessor<CoverEngine>;
  readonly doc: Accessor<Pick<CoreDocument, "page">>;
  readonly stage: Accessor<HTMLElement>;
  /** Conteneur des scènes (`.rb-stages`, position relative) : racine de la couche, ajoutée à la main. */
  readonly mount: HTMLElement;
  readonly store: Accessor<CoverStore>;
  readonly presenting: Accessor<boolean>;
  /** Rectangles (px de la fenêtre) à éviter : îlots, panneaux passagers, et en Présenter la bande basse et sa barre. */
  readonly obstacles: Accessor<readonly Rect[]>;
}
export interface CoverPartProps extends CoverLayerProps {
  /** Relu à chaque caméra et chaque état. */
  readonly tick: Accessor<void>;
  /** `{ x0: 0, y0: 0, x1: largeur, y1: hauteur }` de la scène. */
  readonly view: Accessor<Bounds>;
  readonly pageId: Accessor<string>;
  readonly page: Accessor<PageView | null>;
  /** Point de la fenêtre → px de la scène. */
  readonly toStage: (e: { readonly clientX: number; readonly clientY: number }) => readonly [number, number];
  /** Mesure de la scène gardée le temps d'un geste (OS13, U3-9). */
  readonly hold?: (on: boolean) => void;
  /** Scène → conteneur (barres). */
  readonly mountOffset: () => { readonly x: number; readonly y: number };
}

export function CoverLayer(props: CoverLayerProps): JSX.Element {
  const [tick, bump] = createSignal<void>(undefined, { equals: false });
  // C8 S6 : page montrée et version prises dans l'état émis, jamais relue par `engine.state()` (tout l'état recalculé, ids des
  // éléments relus du Wasm) à chaque lecture des parties ; un seul appel par moteur, au premier besoin.
  const shownOf = new WeakMap<CoverEngine, Shown>();
  createEffect(() => {
    const e = props.engine();
    const offCam = e.onCamera(() => bump());
    const offState = e.onState((s) => {
      shownOf.set(e, { page: s.page, version: s.version });
      bump();
    });
    onCleanup(() => {
      offCam();
      offState();
      // Onglet quitté : sa page n'est plus suivie ; elle sera relue au retour.
      shownOf.delete(e);
    });
  });
  const view = (): Bounds => {
    tick();
    const s = props.stage();
    return { x0: 0, y0: 0, x1: s.clientWidth, y1: s.clientHeight };
  };
  const shown = (): Shown => {
    tick();
    const e = props.engine();
    let s = shownOf.get(e);
    if (s === undefined) {
      const now = e.state();
      s = { page: now.page, version: now.version };
      shownOf.set(e, s);
    }
    return s;
  };
  const pageId = (): string => shown().page;
  // Vue relue seulement si le document, la page ou la version change (`pageViewCache`).
  const readView = pageViewCache();
  const page = (): PageView | null => readView(props.doc(), shown());
  let held: DOMRect | null = null;
  const hold = (on: boolean): void => void (held = on ? props.stage().getBoundingClientRect() : null);
  const toStage = (e: { readonly clientX: number; readonly clientY: number }): readonly [number, number] => {
    const r = held ?? props.stage().getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  const mountOffset = (): { readonly x: number; readonly y: number } => {
    const s = props.stage().getBoundingClientRect();
    const m = props.mount.getBoundingClientRect();
    return { x: s.left - m.left, y: s.top - m.top };
  };
  // #17 : garde lue à chaque appui (valeurs courantes, pas une copie) ; vraie = l'écriture est refusée.
  createEffect(() => {
    const e = props.engine();
    e.setCoverGuard((x, y) => {
      const p = page();
      if (p === null) return false;
      const cam = e.camera();
      const r = p.curtain ? coveredRect(p.curtain, cam, view()) : null;
      if (r !== null && x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1) return true;
      return p.spotlight ? shadedAt(p.spotlight, cam, x, y) : false;
    });
    onCleanup(() => e.setCoverGuard(null));
  });
  // Molette au-dessus d'une commande (poignée, bande, zone éclairée, barre) : relayée au moteur comme `InstrumentLayer`.
  const onWheel = (e: WheelEvent): void => {
    if (!(e.target instanceof Element) || e.target.closest("[data-cover-ctl]") === null) return;
    e.preventDefault();
    e.stopPropagation();
    const r = props.stage().getBoundingClientRect();
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? r.height : 1;
    props.engine().wheel({ x: e.clientX - r.left, y: e.clientY - r.top, deltaX: e.deltaX * unit, deltaY: e.deltaY * unit, ctrlKey: e.ctrlKey || e.metaKey });
  };
  const part: CoverPartProps = { ...props, tick, view, pageId, page, toStage, hold, mountOffset };
  const spot = createSpotlightParts(part);
  const loupe = createLoupeParts(part);
  const root = (
    <div class="rb-covers" data-covers data-presenting={props.presenting() ? "1" : "0"}>
      {/* Disque de la loupe sous l'ombre et le rideau : ce qui est caché le reste (#16) ; ses commandes au-dessus (#15). */}
      <loupe.Lens />
      <spot.Shade />
      <CurtainPart {...part} />
      <loupe.Controls />
      <spot.Controls />
    </div>
  ) as HTMLDivElement;
  root.addEventListener("wheel", onWheel, { passive: false });
  onMount(() => props.mount.appendChild(root));
  onCleanup(() => root.remove());
  return null;
}
