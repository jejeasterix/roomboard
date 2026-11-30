/**
 * Roue du tirage (OH15, O15, #17) : affichage du Tirage au sort, pas un outil. Une part par nom restant (40 au plus :
 * au-delà, 40 parts prises au hasard parmi les restants, dont le nom tiré, H2-6 ; le tirage reste fait sur tout le
 * réservoir). Le nom est tiré avant l'animation (#13) ; la force d'un balayage ne change que les tours et la durée.
 * Mouvement réduit : posée aussitôt sur la part tirée, sans rotation animée. Les parts portent leur rang
 * (`data-part`), jamais un nom (GC6).
 */
import { createEffect, createSignal, For, on, onCleanup, type JSX } from "solid-js";
import { drawIndex, randomInt, type RandomSource } from "../chance/random";
import { startPointerGesture } from "./pointer-gesture";

export const MAX_PARTS = 40;
export const LABEL_CHARS = 12;
export const SPIN_MS = 3500;
const R = 96;
const COLORS = ["var(--rf-navy-500)", "var(--rf-violet-600)", "var(--rf-navy-700)", "var(--rf-violet-400)"];

export interface WheelProps {
  readonly names: readonly string[];
  readonly pool: readonly number[];
  readonly random: RandomSource;
  reducedMotion(): boolean;
  spun(index: number): void;
  bind?(spin: () => void): void;
}

export const partLabel = (name: string): string => {
  const c = [...name];
  return c.length > LABEL_CHARS ? `${c.slice(0, LABEL_CHARS - 1).join("")}…` : name;
};

export function wheelParts(pool: readonly number[], chosen: number | null, src: RandomSource, max = MAX_PARTS): number[] {
  if (pool.length <= max) return [...pool];
  if (chosen === null) return pool.slice(0, max);
  const others = pool.filter((i) => i !== chosen);
  for (let k = others.length - 1; k > 0; k--) {
    const j = randomInt(k + 1, src);
    [others[k], others[j]] = [others[j]!, others[k]!];
  }
  const parts = [chosen, ...others.slice(0, max - 1)];
  const at = randomInt(max, src);
  [parts[0], parts[at]] = [parts[at]!, parts[0]!];
  return parts;
}

/** Rotation (degrés, sens horaire) qui pose le milieu de la part `at` sous le repère du haut, `turns` tours plus loin. */
export function stopAngle(from: number, parts: number, at: number, turns: number): number {
  const seg = 360 / parts;
  return Math.ceil(from / 360) * 360 + turns * 360 - (at + 0.5) * seg;
}

const pt = (deg: number, r: number): string => {
  const a = (deg * Math.PI) / 180;
  return `${(r * Math.sin(a)).toFixed(3)} ${(-r * Math.cos(a)).toFixed(3)}`;
};

export function Wheel(props: WheelProps): JSX.Element {
  const [parts, setParts] = createSignal<number[]>(wheelParts(props.pool, null, props.random));
  const [angle, setAngle] = createSignal(0);
  const [ms, setMs] = createSignal(0);
  const [turning, setTurning] = createSignal(false);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let abort: (() => void) | null = null;
  onCleanup(() => {
    clearTimeout(timer);
    abort?.();
  });
  // Noms changés (écriture, annulation, autre liste) : parts refaites, et une rotation en cours est arrêtée sans nom (le
  // rang tiré viserait l'autre liste). Le seul réservoir qui change (un nom tiré) ne les refait pas : la part tirée reste
  // sous le repère jusqu'au lancer suivant.
  createEffect(on(() => props.names.join("\n"), () => {
    clearTimeout(timer);
    setTurning(false);
    setMs(0);
    setParts(wheelParts(props.pool, null, props.random));
  }, { defer: true }));
  const spin = (turns = 5, duration = SPIN_MS): void => {
    if (turning() || props.pool.length === 0) return;
    const chosen = drawIndex(props.pool, props.random); // tiré avant l'animation (#13)
    const ps = wheelParts(props.pool, chosen, props.random);
    const reduce = props.reducedMotion();
    setParts(ps);
    setMs(reduce ? 0 : duration);
    setAngle(stopAngle(angle(), ps.length, ps.indexOf(chosen), reduce ? 1 : turns));
    if (reduce) return props.spun(chosen);
    setTurning(true);
    timer = setTimeout(() => {
      setTurning(false);
      props.spun(chosen);
    }, duration);
  };
  props.bind?.(() => spin());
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
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    e.stopPropagation();
    spin();
  };
  const seg = (): number => 360 / Math.max(1, parts().length);
  // Moitié gauche (à l'arrêt, après la rotation visée) : le nom est retourné de 180° pour se lire à l'endroit.
  const leftHalf = (k: number): boolean => Math.sin((((k + 0.5) * seg() + angle()) * Math.PI) / 180) < -1e-9;
  return (
    <svg class="rb-wheel" viewBox="-110 -110 220 220" role="button" tabindex="0" aria-label="Lancer la roue" data-wheel
      data-turning={turning() ? "1" : "0"} on:pointerdown={onDown} on:keydown={onKey}>
      <g style={{ transform: `rotate(${angle()}deg)`, transition: ms() > 0 ? `transform ${ms()}ms cubic-bezier(0.17, 0.67, 0.21, 1)` : "none" }}>
        <For each={parts()}>
          {(i, k) => (
            <g data-part={k()}>
              {parts().length === 1
                ? <circle r={R} fill={COLORS[0]} />
                : <path d={`M0 0 L${pt(k() * seg(), R)} A${R} ${R} 0 ${seg() > 180 ? 1 : 0} 1 ${pt((k() + 1) * seg(), R)} Z`} fill={COLORS[k() % COLORS.length]} />}
              <text transform={`rotate(${(k() + 0.5) * seg() - 90}) translate(58 0)${leftHalf(k()) ? " rotate(180)" : ""}`} text-anchor="middle" dominant-baseline="middle" fill="#ffffff" font-size={parts().length > 20 ? "7" : "11"}>
                {partLabel(props.names[i] ?? "")}
              </text>
            </g>
          )}
        </For>
      </g>
      <path class="rb-wheel-pointer" d="M-9 -108 L9 -108 L0 -90 Z" />
    </svg>
  );
}
