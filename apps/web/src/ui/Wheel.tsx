/**
 * Roue du tirage (OH15, O15, #17) : affichage du Tirage au sort, pas un outil. Une part par nom restant (40 au plus :
 * au-delà, 40 parts prises au hasard parmi les restants, dont le nom tiré, H2-6 ; le tirage reste fait sur tout le
 * réservoir). Le nom est tiré avant l'animation (#13) ; la force d'un balayage ne change que les tours et la durée.
 * Mouvement réduit : posée aussitôt sur la part tirée, sans rotation animée. Les parts portent leur rang
 * (`data-part`), jamais un nom (GC6).
 * OT88 (2026-12-26) : en relief, dans le style des dés, quand la 3D est là (`wheel-three.ts`) ; plate sinon. Le nom tiré s'écrit
 * en entier et en gros sur le bas de la roue, à l'arrêt. La même roue va de la fenêtre au tableau (`wheel-board.ts`) ; une
 * rotation s'arrêterait net en changeant de place : elle est alors finie, son nom donné tout de suite.
 */
import { createEffect, createMemo, createSignal, For, on, onCleanup, onMount, Show, type JSX } from "solid-js";
import { fitWord, LINE } from "../chance/dice/words";
import { drawIndex, type RandomSource } from "../chance/random";
import { leftHalf, partLabel, partMiddle, partTone, stopAngle, wheelParts } from "../chance/wheel";
import { drawSize } from "../platform/model-view";
import { WHEEL_R as R, type Wheel3d, type Wheel3dLoader } from "../platform/wheel-3d";
import { startPointerGesture } from "./pointer-gesture";
import { createWheelBoard, type FoldingPanel } from "./wheel-board";

export const SPIN_MS = 3500;
/** Première image de la rotation, plus tardive que la minuterie : le nom ne sort jamais avant l'arrêt. */
const SETTLE_MS = 100;
/** Attente de la 3D au plus, avant de montrer la roue plate. */
const PATIENCE_MS = 1200;
/** L'image est repeinte quand la roue la dépasse de ce facteur. */
const STRETCH = 1.15;
/** Roue plate : teintes dans l'ordre de `partTone`. */
const COLORS = ["var(--rf-navy-500)", "var(--rf-violet-600)", "var(--rf-navy-700)"];

export interface WheelProps {
  /** Liste montrée : en changer refait la roue, même si les noms sont les mêmes. */
  readonly listId?: string;
  readonly names: readonly string[];
  readonly pool: readonly number[];
  readonly random: RandomSource;
  /** Roue en relief, chargée au montage ; absente : roue plate. */
  readonly load?: Wheel3dLoader;
  /** Nom tiré ; montré sur la roue arrêtée, si c'est elle qui l'a tiré. */
  readonly result?: string | null;
  /** Tableau où la roue peut aller ; absent : elle reste où elle est montée. */
  readonly board?: { readonly mount: HTMLElement; readonly big: boolean; put(big: boolean): void; panel?(): FoldingPanel | null };
  reducedMotion(): boolean;
  started?(): void;
  spun(index: number): void;
  /** `reset` : la roue reprend les noms du réservoir (« Recommencer »). */
  bind?(spin: () => void, reset: () => void): void;
}

const pt = (deg: number, r: number): string => {
  const a = (deg * Math.PI) / 180;
  return `${(r * Math.sin(a)).toFixed(3)} ${(-r * Math.cos(a)).toFixed(3)}`;
};
/** Les lignes d'un nom ; le texte lu reste le nom, espaces compris. */
export const NameLines = (props: { readonly lines: readonly string[] }): JSX.Element => (
  <For each={props.lines}>{(l, i) => <span>{i() < props.lines.length - 1 ? `${l} ` : l}</span>}</For>
);
/** Nom entier, en lettres aussi grandes que la roue le permet ; tailles en côtés de la roue. */
function NameCard(props: { readonly name: string }): JSX.Element {
  const fit = () => fitWord(props.name, 0.8, 0.3, 0.2);
  return (
    <div class="rb-wheel-name" data-wheel-name aria-hidden="true" style={{ "font-size": `${(fit().size * 100).toFixed(2)}cqi`, "line-height": LINE }}>
      <NameLines lines={fit().lines} />
    </div>
  );
}

export function Wheel(props: WheelProps): JSX.Element {
  // Tous les noms sortis : la roue les montre encore, elle n'est jamais vide.
  const fresh = (): number[] => wheelParts(props.pool.length > 0 ? props.pool : props.names.map((_, i) => i), null, props.random);
  const [parts, setParts] = createSignal<number[]>(fresh());
  const [angle, setAngle] = createSignal(0);
  const [turning, setTurning] = createSignal(false);
  /** Vrai quand la part sous le repère vient d'un lancer. */
  const [won, setWon] = createSignal(false);
  const [look, setLook] = createSignal<"wait" | "flat" | "relief">(props.load === undefined ? "flat" : "wait");
  let gl: Wheel3d | null = null;
  /** Angle et côté (px) de l'image peinte ; la roue plate est dessinée à 0. */
  let base = 0;
  let painted = 0;
  let pending: number | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let abort: (() => void) | null = null;
  let closed = false;

  // `createElement`, pas de JSX : une toile tirée d'un gabarit de Solid n'a pas de police avant d'être posée dans la page.
  const layer = (): HTMLCanvasElement => {
    const c = document.createElement("canvas");
    c.setAttribute("aria-hidden", "true");
    return c;
  };
  const layers = { under: layer(), disc: layer(), over: layer() };

  /** Tourne l'image de l'angle `from` à l'angle `to`, en `ms`. */
  const turn = (from: number, to: number, ms: number): void => {
    disc.style.transition = "none";
    disc.style.transform = `rotate(${from - base}deg)`;
    if (ms === 0 && from === to) return;
    void disc.offsetWidth; // le départ est posé avant la rotation
    if (ms > 0) disc.style.transition = `transform ${ms}ms cubic-bezier(0.17, 0.67, 0.21, 1)`;
    disc.style.transform = `rotate(${to - base}deg)`;
  };
  const side = (): number => drawSize(root.clientWidth, root.clientWidth, window.devicePixelRatio).w;
  const outgrown = (): boolean => side() > painted * STRETCH;
  /** Peint le relief à l'angle d'arrêt ; sans 3D : la roue plate. */
  const paint = (): void => {
    const px = side();
    const ok = gl !== null && root.clientWidth > 0 && gl.draw(parts().map((i) => props.names[i] ?? ""), angle(), px, layers);
    base = ok ? angle() : 0;
    painted = ok ? px : 0;
    setLook(ok ? "relief" : "flat");
  };
  const refresh = (): void => {
    if (closed || turning() || gl === null) return;
    paint();
    turn(angle(), angle(), 0);
  };
  const stop = (): void => {
    clearTimeout(timer);
    setTurning(false);
    pending = null;
    turn(angle(), angle(), 0);
  };
  const finish = (): void => {
    const chosen = pending;
    if (chosen === null) return;
    stop();
    if (look() === "flat" || outgrown()) refresh(); // relief arrivé, ou roue agrandie, pendant la rotation
    setWon(true);
    props.spun(chosen);
  };
  const reset = (): void => {
    setParts(fresh());
    setWon(false);
    stop();
    refresh();
  };
  // Noms changés (écriture, annulation, autre liste) : parts refaites, et une rotation en cours est arrêtée sans nom (le
  // rang tiré viserait l'autre liste). Le seul réservoir qui change (un nom tiré) ne les refait pas : la part tirée reste
  // sous le repère jusqu'au lancer suivant.
  const key = createMemo(() => `${props.listId ?? ""}\n${props.names.join("\n")}`); // la liste est relue, en objets neufs, à chaque changement du moteur
  createEffect(on(key, reset, { defer: true }));
  const spin = (turns = 5, duration = SPIN_MS): void => {
    if (turning() || props.pool.length === 0) return;
    const chosen = drawIndex(props.pool, props.random); // tiré avant l'animation (#13)
    const ps = wheelParts(props.pool, chosen, props.random);
    const reduce = props.reducedMotion();
    const from = angle();
    props.started?.();
    setWon(false);
    if (props.board?.big === true) board?.place(); // une fenêtre a pu bouger depuis
    setParts(ps);
    setAngle(stopAngle(from, ps.length, ps.indexOf(chosen), reduce ? 1 : turns));
    paint();
    turn(reduce ? angle() : from, angle(), reduce ? 0 : duration);
    if (reduce) {
      setWon(true);
      return props.spun(chosen);
    }
    pending = chosen;
    setTurning(true);
    timer = setTimeout(finish, duration + SETTLE_MS);
  };
  props.bind?.(() => spin(), reset);
  const onDown = (e: PointerEvent): void => {
    const t0 = performance.now();
    const x0 = e.clientX;
    const y0 = e.clientY;
    abort = startPointerGesture(e, {
      move: () => undefined,
      finish: (u, dragged) => {
        abort = null;
        if (u === null) return;
        if (!dragged) return spin();
        const speed = Math.hypot(u.clientX - x0, u.clientY - y0) / Math.max(1, performance.now() - t0); // px/ms
        spin(4 + Math.min(4, Math.round(speed * 2)), 3000 + Math.min(1000, Math.round(speed * 500)));
      },
    });
  };
  const onKey = (e: KeyboardEvent): void => {
    if (e.key === "Escape" && props.board?.big === true) props.board.put(false);
    else if (e.key === "Enter" || e.key === " ") spin();
    else return;
    e.preventDefault();
    e.stopPropagation();
  };
  const seg = (): number => 360 / Math.max(1, parts().length);
  const disc = (
    <div class="rb-wheel-disc" data-wheel-disc>
      <Show when={look() !== "relief"} fallback={layers.disc}>
        <svg viewBox="-110 -110 220 220" aria-hidden="true">
          <For each={parts()}>
            {(i, k) => (
              <g data-part={k()}>
                {parts().length === 1
                  ? <circle r={R} fill={COLORS[partTone(k(), 1)]} />
                  : <path d={`M0 0 L${pt(k() * seg(), R)} A${R} ${R} 0 ${seg() > 180 ? 1 : 0} 1 ${pt((k() + 1) * seg(), R)} Z`} fill={COLORS[partTone(k(), parts().length)]} />}
                <text transform={`rotate(${partMiddle(k(), parts().length) - 90}) translate(58 0)${leftHalf(k(), parts().length, angle()) ? " rotate(180)" : ""}`} text-anchor="middle" dominant-baseline="middle" fill="#ffffff" font-size={parts().length > 20 ? "7" : "11"}>
                  {partLabel(props.names[i] ?? "")}
                </text>
              </g>
            )}
          </For>
        </svg>
      </Show>
    </div>
  ) as HTMLDivElement;
  const root = (
    <div class="rb-wheel" role="button" tabindex="0" aria-label="Lancer la roue" data-wheel data-look={look()} data-parts={parts().length}
      data-turning={turning() ? "1" : "0"} on:pointerdown={onDown} on:keydown={onKey}>
      <Show when={look() === "relief"}>{layers.under}</Show>
      {disc}
      <Show when={look() === "relief"} fallback={<svg viewBox="-110 -110 220 220" aria-hidden="true"><path class="rb-wheel-pointer" d="M-9 -108 L9 -108 L0 -90 Z" /></svg>}>{layers.over}</Show>
      <Show when={won() && !turning() ? props.result : null}>{(name) => <NameCard name={name()} />}</Show>
    </div>
  ) as HTMLDivElement;
  const slot = (<div class="rb-wheel-slot">{root}</div>) as HTMLDivElement;

  const place = props.board;
  const board = place === undefined ? null : createWheelBoard({
    mount: place.mount,
    panel: () => place.panel?.() ?? null,
    wheel: root,
    owner: () => slot.closest(".rb-cw"),
    beside: () => { if (!turning()) props.board!.put(false); },
    evicted: () => {
      finish();
      props.board!.put(false);
    },
  });
  createEffect(on(() => props.board?.big === true, (big, before) => {
    if (big === (before ?? false)) return;
    finish();
    const focused = root.contains(document.activeElement); // perdu quand l'élément change de parent
    slot.hidden = big;
    if (big) board!.show();
    else {
      board!.hide();
      slot.append(root);
    }
    if (focused) root.focus({ preventScroll: true });
  }));

  const watch = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => { if (outgrown()) refresh(); });
  let patience: ReturnType<typeof setTimeout> | undefined;
  onMount(() => {
    watch?.observe(root);
    const { load } = props;
    if (load === undefined) return;
    patience = setTimeout(() => setLook((l) => (l === "wait" ? "flat" : l)), PATIENCE_MS);
    void load().catch(() => null).then((it) => {
      clearTimeout(patience);
      if (closed) return it?.release();
      gl = it;
      if (gl === null) setLook("flat");
      else refresh();
    });
  });
  onCleanup(() => {
    closed = true;
    clearTimeout(timer);
    clearTimeout(patience);
    abort?.();
    watch?.disconnect();
    board?.hide();
    gl?.release();
  });
  return slot;
}
