// OT87 (D13) : cadran de l'horloge dans le style des dés (`chance/dice/look.ts`) : plastique satiné, lumière en haut à
// gauche, ombre courte en bas à droite. SVG seul, dégradés et traits translucides : ni filtre, ni image, ni 3D.
import { createMemo, createUniqueId, For, Show, type JSX } from "solid-js";
import { angleOf, dragHour, dragMinute, handAngles, handAt } from "../time/clock-face";
import { startPointerGesture } from "./pointer-gesture";

/** Rayons du cadran, sur 100 : le bord des chiffres reste à l'intérieur des graduations (la maquette d'OT84 les touchait). */
export const DIAL = Object.freeze({ rim: 93, face: 87, tickOut: 85.5, tickHour: 79.5, tickMinute: 82, numbers: 62, font: 22 } as const);
const HOURS: readonly number[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const MINUTES: readonly number[] = Array.from({ length: 60 }, (_, i) => i);
/** Moitié de la hauteur d'un chiffre, en part de la police. */
const HALF_CAP = 0.36;

export const polar = (deg: number, r: number): { readonly x: number; readonly y: number } => ({ x: Math.sin((deg * Math.PI) / 180) * r, y: -Math.cos((deg * Math.PI) / 180) * r });
const fix = (v: number): string => v.toFixed(2);

/** Une aiguille : son ombre, décalée vers le bas à droite quel que soit l'angle, son corps, puis son arête claire. */
function Hand(props: { readonly name: "hour" | "minute" | "second"; readonly deg: number; readonly tail: number; readonly len: number; readonly width: number; readonly lift: number }): JSX.Element {
  const line = (extra: number, cls: string, dx: number, dy: number): JSX.Element => {
    const a = createMemo(() => polar(props.deg, props.len));
    const b = createMemo(() => polar(props.deg + 180, props.tail));
    return <line class={cls} x1={fix(b().x)} y1={fix(b().y)} x2={fix(a().x)} y2={fix(a().y)} stroke-width={props.width + extra} transform={`translate(${dx} ${dy})`} />;
  };
  return (
    <g class={`rb-time-hand rb-time-hand-${props.name}`} data-hand={props.name}>
      {line(props.width * 0.42, "rb-hand-shadow", 0.38 * props.lift, 0.46 * props.lift)}
      {line(props.width * 0.08, "rb-hand-shadow", 0.38 * props.lift, 0.46 * props.lift)}
      {line(0, "rb-hand-body", 0, 0)}
      {line(-props.width * 0.72, "rb-hand-light", -props.width * 0.16, -props.width * 0.2)}
    </g>
  );
}

/** Tout le cadran est la cible ; à plus de 60 % du rayon, l'aiguille des minutes, sinon celle des heures. Les aiguilles ne
 *  se tirent qu'en Exercice ; en Heure actuelle, un toucher choisit seulement la fenêtre (T8bis). */
export function TimeDial(props: { readonly minutes: number; readonly seconds: number | null; readonly size: number; readonly spoken: string; readonly exercise: boolean; /** `fontWidth` : une police large rétrécit les chiffres, ils ne touchent jamais une graduation. */ readonly wide: number; set(minutes: number): void }): JSX.Element {
  const id = createUniqueId();
  const font = (): number => DIAL.font / props.wide;
  const a = createMemo(() => handAngles(props.minutes, props.seconds ?? undefined));
  const onDown = (e: PointerEvent): void => {
    if (e.button > 0 || !props.exercise) return;
    const box = (e.currentTarget as Element).getBoundingClientRect();
    const at = (p: PointerEvent): { readonly r: number; readonly deg: number } => {
      const dx = p.clientX - (box.left + box.width / 2);
      const dy = p.clientY - (box.top + box.height / 2);
      return { r: Math.hypot(dx, dy), deg: angleOf(dx, dy) };
    };
    const hand = handAt(at(e).r, box.width / 2);
    let min = props.minutes;
    const apply = (p: PointerEvent): void => {
      min = hand === "minute" ? dragMinute(min, at(p).deg) : dragHour(at(p).deg);
      props.set(min);
    };
    startPointerGesture(e, { move: apply, finish() {} });
    apply(e);
  };
  return (
    <svg class="rb-time-dial" data-time-dial viewBox="-100 -100 200 200" width={props.size} height={props.size} role="img" aria-label={props.spoken} style={{ "touch-action": "none" }} onPointerDown={onDown}>
      <defs>
        <radialGradient id={`${id}-shadow`}>
          <stop offset="0.9" class="rb-stop-shadow" stop-opacity="0.42" />
          <stop offset="1" class="rb-stop-shadow" stop-opacity="0" />
        </radialGradient>
        <linearGradient id={`${id}-rim`} x1="0.15" y1="0.08" x2="0.85" y2="0.95">
          <stop offset="0" class="rb-stop-violet-400" />
          <stop offset="0.4" class="rb-stop-violet-600" />
          <stop offset="1" class="rb-stop-violet-700" />
        </linearGradient>
        <linearGradient id={`${id}-lip`} x1="0.15" y1="0.08" x2="0.85" y2="0.95">
          <stop offset="0" class="rb-stop-navy" stop-opacity="0.5" />
          <stop offset="0.5" class="rb-stop-navy" stop-opacity="0.12" />
          <stop offset="1" class="rb-stop-white" stop-opacity="0.7" />
        </linearGradient>
        <linearGradient id={`${id}-face`} x1="0.2" y1="0" x2="0.8" y2="1">
          <stop offset="0" class="rb-stop-gray" />
          <stop offset="1" class="rb-stop-white" />
        </linearGradient>
      </defs>
      <circle cx="2.4" cy="3" r="97" fill={`url(#${id}-shadow)`} />
      <circle r={DIAL.rim} fill={`url(#${id}-rim)`} />
      <circle class="rb-dial-light" r={DIAL.rim - 1.6} />
      <circle class="rb-time-dial-face" r={DIAL.face} fill={`url(#${id}-face)`} stroke={`url(#${id}-lip)`} />
      <For each={MINUTES}>
        {(m) => {
          const hour = m % 5 === 0;
          const p = polar(m * 6, hour ? DIAL.tickHour : DIAL.tickMinute);
          const q = polar(m * 6, DIAL.tickOut);
          return <line class={hour ? "rb-dial-tick rb-dial-tick-hour" : "rb-dial-tick"} x1={fix(p.x)} y1={fix(p.y)} x2={fix(q.x)} y2={fix(q.y)} />;
        }}
      </For>
      <For each={HOURS}>
        {(n) => {
          const p = polar(n * 30, DIAL.numbers);
          return (
            <text class="rb-time-dial-num" font-size={fix(font())} x={fix(p.x)} y={fix(p.y + font() * HALF_CAP)} text-anchor="middle">
              {n}
            </text>
          );
        }}
      </For>
      <Hand name="hour" deg={a().hour} tail={9} len={42} width={8} lift={5} />
      <Hand name="minute" deg={a().minute} tail={11} len={69} width={5.4} lift={6.5} />
      <Show when={a().second !== null}>
        <Hand name="second" deg={a().second ?? 0} tail={16} len={75} width={2} lift={8} />
      </Show>
      <circle class="rb-hand-shadow-fill" cx="1.4" cy="1.8" r="7.4" />
      <circle r="6.4" fill={`url(#${id}-rim)`} />
      <circle class="rb-dial-glint" cx="-1.8" cy="-2.2" r="1.7" />
    </svg>
  );
}
