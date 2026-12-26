import { createSignal, getOwner, onCleanup, type Accessor } from "solid-js";
import { NO_ISLAND, type DeviceSettings, type IslandState } from "../device-settings";
import { EDGE, nudge, orientAfterDrop, snapIsland, stickTo, type Box, type Orient, type Point, type SnapEdges } from "./island-place";
import { startPointerGesture } from "./pointer-gesture";

/**
 * OI61 DA-2 : le seul geste des îlots, partagé par `Island` (toutes les barres) et `OptionsPanel` (T4). Glisser la
 * poignée (Pointer Events, capture : `startPointerGesture`), aimanté à la ligne de marge (`snapIsland`, D10), écrit au
 * lâcher seulement ; Échap et `pointercancel` rendent la place de départ sans écrire (D7). Clavier : flèches 16 px,
 * Maj 64 px, bornés par `place` et jamais aimantés ; Début : place et orientation de départ (D4) ; Entrée ou Échap : fin, `onDone` (D9).
 * Orientation au lâcher par `orientAfterDrop` pour les barres de boutons seulement (D12). Position, repli et orientation
 * vont sur l'appareil (`setIsland`), jamais dans le profil ; « devant » (D17) n'est jamais écrit.
 */
export type IslandStore = Pick<DeviceSettings, "island" | "setIsland">;

export interface IslandMotionOptions {
  readonly store?: IslandStore;
  readonly profileId: string;
  readonly id: string;
  /** Repli et orientation de départ (profil, place de départ) quand l'appareil n'a rien. */
  readonly start: { readonly collapsed: boolean; readonly orient: Orient };
  /** Position affichée (déplacée ou de départ), px de la case ; null : rien de placé, aucun geste. */
  readonly shown: () => Point | null;
  /** Borne une position à la case (`placeIsland`). */
  readonly place: (p: Point) => Point;
  readonly area: Accessor<Box>;
  readonly size: Accessor<Box>;
  /** D19 : panneau des profils ouvert (îlot d'outils) : aucun geste. */
  readonly locked?: () => boolean;
  /** D12 (3) : barres de boutons seulement. */
  readonly reorients?: boolean;
  /** Entrée ou Échap au clavier : fin du déplacement, focus rendu à la scène. */
  readonly onDone?: () => void;
  /** D10 × D12 : relit la taille de l'îlot tout de suite (orientation changée au lâcher) ; absent : `size` suit déjà. */
  readonly remeasure?: () => void;
}

export interface IslandMotion {
  /** Position gardée, px de la case ; null : place de départ. */
  readonly at: Accessor<Point | null>;
  /** Position pendant le glisser ; null hors glisser. */
  readonly drag: Accessor<Point | null>;
  readonly collapsed: Accessor<boolean>;
  readonly orient: Accessor<Orient>;
  /** OT85 : bord gauche (`start`) ou droit (`end`) où une barre debout a été lâchée ; null : ailleurs, ou déplacée au clavier. */
  readonly side: Accessor<"start" | "end" | null>;
  /** D17 : dernier îlot touché (poignée appuyée ou prise au clavier). */
  readonly front: Accessor<boolean>;
  onGripDown(e: PointerEvent): void;
  onGripKey(e: KeyboardEvent): void;
  /** Place de départ (Début, double appui) : efface la position et l'orientation gardées (D4). */
  home(): void;
  toggle(): void;
  /** Déplie l'îlot replié ; sans effet s'il est déplié. */
  expand(): void;
  /** OJ7-R4 : replie pour la séance seulement (rien d'écrit dans les réglages) : une fenêtre neuve sans place hors de l'îlot. */
  fold(): void;
  /** Abandonne un glisser en cours sans écrire (démontage). */
  stop(): void;
  /** OI96 : décale la position gardée de `dx`, sans la borner (l'affichage la borne) ; écrite si `write` ; rien sans
   *  position gardée ni pendant un glisser de l'îlot. */
  shift(dx: number, write: boolean): void;
  /** OI96 : écrit l'état sur l'appareil (fin d'un glisser de largeur). */
  save(): void;
}

/** D17 : jeton du dernier îlot touché, commun à tous les îlots ; en mémoire seulement. */
const [frontToken, setFrontToken] = createSignal<object | null>(null);

export function createIslandMotion(o: IslandMotionOptions): IslandMotion {
  const saved = o.store?.island(o.profileId, o.id) ?? NO_ISLAND;
  const [at, setAt] = createSignal<Point | null>(saved.at);
  const [own, setOwn] = createSignal<boolean | null>(saved.collapsed);
  /** Orientation gardée ; null : celle de départ (rien d'écrit pour elle tant qu'elle n'a pas changé). */
  const [ownOrient, setOwnOrient] = createSignal<Orient | null>(saved.orient ?? null);
  const [drag, setDrag] = createSignal<Point | null>(null);
  const token = {};
  const front = (): boolean => frontToken() === token;
  const collapsed = (): boolean => own() ?? o.start.collapsed;
  const orient = (): Orient => ownOrient() ?? o.start.orient;
  /** Bord d'une barre debout en `p` : `edge` (bord du lâcher, ou gardé), sinon le gauche contre sa marge (positions d'avant OT85). */
  const sideOf = (p: Point | null, edge: "start" | "end" | null): "start" | "end" | null =>
    o.reorients !== true || p === null || orient() !== "v" ? null : (edge ?? (p.x === EDGE ? "start" : null));
  const [side, setSide] = createSignal(sideOf(saved.at, saved.side ?? null));
  const locked = (): boolean => o.locked?.() === true;
  let stopDrag: (() => void) | null = null;

  const write = (): void => {
    const r = ownOrient();
    const b = side();
    const v: IslandState = { at: at(), collapsed: own(), ...(r === null ? {} : { orient: r }), ...(b === null ? {} : { side: b }) };
    o.store?.setIsland(o.profileId, o.id, v);
  };
  const commit = (p: Point | null, edge: "start" | "end" | null = null): void => {
    setSide(sideOf(p, edge));
    setAt(p);
    write();
  };
  const stop = (): void => {
    stopDrag?.();
    stopDrag = null;
    setDrag(null);
  };
  if (getOwner() !== null) onCleanup(stop);

  const onGripDown = (e: PointerEvent): void => {
    if (locked()) return;
    const p0 = o.shown();
    if (p0 === null) return;
    setFrontToken(token);
    stop();
    const x0 = e.clientX;
    const y0 = e.clientY;
    let edges: SnapEdges = { x: null, y: null };
    stopDrag = startPointerGesture(e, {
      move: (m) => {
        const s = snapIsland(o.place({ x: p0.x + m.clientX - x0, y: p0.y + m.clientY - y0 }), o.size(), o.area());
        edges = s.edges;
        setDrag(s.at);
      },
      finish: (u, dragged) => {
        const d = drag();
        setDrag(null);
        stopDrag = null;
        if (u === null || !dragged || d === null) return;
        let p = d;
        if (o.reorients === true) {
          const next = orientAfterDrop(orient(), edges);
          if (next !== orient()) {
            setOwnOrient(next);
            // D10 × D12 : la place aimantée l'a été avec la taille d'avant la bascule ; nouvelle taille relue, la place est
            // re-aimantée au bord qui a causé la bascule, puis rebornée à la case.
            o.remeasure?.();
            p = o.place(stickTo(d, edges, o.size(), o.area()));
          }
        }
        commit(p, edges.x);
      },
    });
  };

  /** D4 : la place de départ comprend l'orientation de départ ; le repli gardé reste. */
  const toStart = (): void => {
    setOwnOrient(null);
    commit(null);
  };
  const home = (): void => {
    if (locked() || o.shown() === null) return;
    toStart();
  };

  /** La touche traitée ne va pas au moteur. */
  const onGripKey = (e: KeyboardEvent): void => {
    if (locked()) return;
    const taken = (): void => {
      e.preventDefault();
      e.stopPropagation();
    };
    if (e.key === "Enter" || e.key === "Escape") {
      // Échap déjà pris par un glisser en cours (`startPointerGesture`) : il annule ce glisser, rien de plus.
      if (e.defaultPrevented) return;
      taken();
      o.onDone?.();
      return;
    }
    if (e.key === "Home") {
      if (o.shown() === null) return;
      taken();
      setFrontToken(token);
      toStart();
      return;
    }
    const p = o.shown();
    const n = p === null ? null : nudge(p, e.key, e.shiftKey);
    if (n === null) return;
    taken();
    setFrontToken(token);
    commit(o.place(n), n.x === p!.x ? side() : null); // monter ou descendre le long du bord ne l'en décolle pas
  };

  const toggle = (): void => {
    setOwn(!collapsed());
    write();
  };
  const expand = (): void => {
    if (collapsed()) toggle();
  };
  const fold = (): void => {
    if (!collapsed()) setOwn(true);
  };

  const shift = (dx: number, w: boolean): void => {
    const a = at();
    if (a === null || drag() !== null || dx === 0) return;
    setAt({ x: a.x + dx, y: a.y });
    if (w) write();
  };

  return { at, drag, collapsed, orient, side, front, onGripDown, onGripKey, home, toggle, expand, fold, stop, shift, save: write };
}
