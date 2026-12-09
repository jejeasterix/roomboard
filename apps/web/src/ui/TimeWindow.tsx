// OH14 (DA-6, cadrage #5 à #34) : fenêtre du temps. Trois onglets (Minuteur, Chronomètre, Horloge), trois cases de fin.
// Tout l'état vit dans la séance (`app/time-session.ts`) : la fenêtre relit l'horloge à chaque rafraîchissement, jamais un
// compte de tics. Ses touches ne valent que fenêtre choisie (focus dedans), par `timeKey` (DA-4), avant celles de la page.
import { createEffect, createMemo, createSignal, For, onCleanup, onMount, Show, type Accessor, type JSX } from "solid-js";
import type { EndOptions, TimeSession } from "../app/time-session";
import { keyOf } from "../key-of";
import { angleOf, dragHour, dragMinute, formatClock, handAngles, handAt, realMinutes, spokenTime, type ClockLook, type ClockState } from "../time/clock-face";
import * as cd from "../time/countdown";
import * as sw from "../time/stopwatch";
import { controlTakes, timeKey, type TimeCommand } from "../time/time-keys";
import { TIME_TABS, type TimeTab } from "../time/time-tab";
import { Icon, IconButton } from "./IconButton";
import { startPointerGesture } from "./pointer-gesture";
import { RadioChoices, type RadioOption } from "./RadioChoices";
import { focusStage } from "./stage-focus";
import type { WindowLimits, WindowRect } from "./tool-window";
import { keepFocus, ToolWindow } from "./ToolWindow";

export const TIME_WINDOW_SIZE = Object.freeze({ w: 416, h: 560 } as const);
export const TIME_WINDOW_MIN = Object.freeze({ w: 384, h: 520 } as const);
export const TIME_LABEL = "Minuteur, chronomètre et horloge";
/** Rafraîchissement de l'affichage (dixièmes du chronomètre) : il relit l'horloge, il ne compte rien. */
export const REFRESH_MS = 100;
export const TAB_LABELS: Readonly<Record<TimeTab, string>> = Object.freeze({ timer: "Minuteur", stopwatch: "Chronomètre", clock: "Horloge" });

const ENDS: readonly { readonly id: keyof EndOptions; readonly label: string }[] = [
  { id: "sound", label: "Son" },
  { id: "blink", label: "Clignoter" },
  { id: "nextPage", label: "Passer à la page suivante" },
];
const LOOKS: readonly RadioOption<ClockLook>[] = [
  { value: "hands", label: "Aiguilles" },
  { value: "digits", label: "Chiffres" },
  { value: "both", label: "Les deux" },
];
const MODES: readonly RadioOption<"real" | "exercise">[] = [
  { value: "real", label: "Heure actuelle" },
  { value: "exercise", label: "Exercice" },
];
/** Touche tenue : une seule action par appui pour ces commandes. */
const ONCE: ReadonlySet<TimeCommand["type"]> = new Set(["digit", "start", "toggle", "reset", "watch-toggle", "lap", "watch-reset", "clock-random"]);
const NUMBERS: readonly number[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

/** T8 : hauteur prise en plus au contenu par la place réservée au coin d'agrandissement (48 au lieu de 16 en bas). */
const CORNER_RESERVE = 32;
/** Taille du temps (points de police, entiers) selon la place libre : 48 à 400. */
export function digitsPx(w: number, h: number, chars: number): number {
  const byWidth = (w - 144) / (chars * 0.6);
  const byHeight = h - 430 - CORNER_RESERVE;
  return Math.max(48, Math.min(400, Math.floor(Math.min(byWidth, byHeight))));
}
/** Côté du cadran (points entiers) ; plus petit quand les chiffres l'accompagnent. */
export function dialPx(w: number, h: number, withDigits: boolean): number {
  return Math.max(120, Math.floor(Math.min(w - 48, h - (withDigits ? 420 : 330) - CORNER_RESERVE)));
}

const polar = (deg: number, r: number): { readonly x: number; readonly y: number } => ({ x: Math.sin((deg * Math.PI) / 180) * r, y: -Math.cos((deg * Math.PI) / 180) * r });
const fix = (v: number): string => v.toFixed(2);

function TimeButton(props: { readonly label: string; readonly icon?: string; readonly main?: boolean; readonly disabled?: boolean; readonly attrs: Readonly<Record<string, string>>; onPress(): void }): JSX.Element {
  return (
    <button
      {...props.attrs}
      type="button"
      class={props.main === true ? "rb-time-btn rb-time-main" : "rb-time-btn"}
      disabled={props.disabled === true}
      onPointerDown={keepFocus}
      onMouseDown={keepFocus}
      onClick={() => props.onPress()}
    >
      <Show when={props.icon}>{(name) => <Icon name={name()} />}</Show>
      <span>{props.label}</span>
    </button>
  );
}

/** Cadran SVG : tout le cadran est la cible ; à plus de 60 % du rayon, l'aiguille des minutes, sinon celle des heures.
 *  T8bis : les aiguilles ne se tirent qu'en Exercice ; en Heure actuelle, un toucher choisit seulement la fenêtre. */
function ClockFace(props: { readonly minutes: number; readonly seconds: number | null; readonly size: number; readonly spoken: string; readonly exercise: boolean; set(minutes: number): void }): JSX.Element {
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
    <svg
      class="rb-time-dial"
      data-time-dial
      viewBox="-100 -100 200 200"
      width={props.size}
      height={props.size}
      role="img"
      aria-label={props.spoken}
      style={{ "touch-action": "none" }}
      onPointerDown={onDown}
    >
      <circle class="rb-time-dial-face" r="96" />
      <For each={NUMBERS}>
        {(n) => {
          const p = polar(n * 30, 78);
          return (
            <text class="rb-time-dial-num" x={fix(p.x)} y={fix(p.y + 7)} text-anchor="middle">
              {n}
            </text>
          );
        }}
      </For>
      <line class="rb-time-hand rb-time-hand-hour" data-hand="hour" x1="0" y1="0" x2={fix(polar(a().hour, 48).x)} y2={fix(polar(a().hour, 48).y)} />
      <line class="rb-time-hand rb-time-hand-minute" data-hand="minute" x1="0" y1="0" x2={fix(polar(a().minute, 72).x)} y2={fix(polar(a().minute, 72).y)} />
      <Show when={a().second !== null}>
        <line class="rb-time-hand rb-time-hand-second" data-hand="second" x1="0" y1="0" x2={fix(polar(a().second ?? 0, 80).x)} y2={fix(polar(a().second ?? 0, 80).y)} />
      </Show>
      <circle class="rb-time-dial-pin" r="5" />
    </svg>
  );
}

export interface TimeWindowProps {
  /** OJ7 : numéro de cette fenêtre (plusieurs à la fois), repère unique de son élément. */
  readonly id: number;
  /** Nom lu au lecteur d'écran ; `TIME_LABEL` quand elle est seule. */
  readonly label?: string;
  /** OJ7 : rang affiché (1, 2…) quand plusieurs fenêtres sont ouvertes : la tête dit « Minuteur 2 » ; absent : aucun titre. */
  readonly rank?: number;
  /** « Fermer » : cette fenêtre seule (sa séance s'arrête avec elle). */
  close(): void;
  readonly session: TimeSession;
  /** La scène : Échap et Fermer lui rendent la main. */
  readonly stages: HTMLElement;
  readonly rect: Accessor<WindowRect>;
  readonly limits: Accessor<WindowLimits>;
  readonly home: Accessor<WindowRect>;
  place(r: WindowRect): void;
}

export function TimeWindow(props: TimeWindowProps): JSX.Element {
  const s = props.session;
  let root: HTMLDivElement | undefined;
  const [ver, bump] = createSignal(undefined, { equals: false });
  const [now, setNow] = createSignal(s.now());
  const [wall, setWall] = createSignal(s.wallClock());
  const holds = (): boolean => root !== undefined && root.contains(root.ownerDocument.activeElement);
  /** T8bis : le focus était dans la fenêtre et son élément a disparu (onglet changé à la fin) ou s'est grisé (« Tour »,
   *  « − ») : il revient sur la racine, jamais sur la page, où Espace tournerait la page et R choisirait le Rectangle. */
  const refocus = (): void => {
    if (root === undefined || !root.isConnected) return;
    const a = root.ownerDocument.activeElement;
    const lost = a === null || !a.isConnected || !root.contains(a);
    if (lost || (a as HTMLButtonElement).disabled === true) root.focus({ preventScroll: true });
  };
  const sync = (): void => {
    const had = holds();
    setNow(s.now());
    setWall(s.wallClock());
    bump();
    if (had) refocus();
  };
  onCleanup(s.onChange(sync));
  onMount(() => {
    const id = setInterval(() => {
      s.refresh();
      sync();
    }, REFRESH_MS);
    onCleanup(() => clearInterval(id));
  });
  const tab = (): TimeTab => {
    ver();
    return s.tab() ?? "timer";
  };
  const c = (): cd.Countdown => {
    ver();
    return s.countdown();
  };
  const w = (): sw.Stopwatch => {
    ver();
    return s.stopwatch();
  };
  /** Lignes des tours recalculées seulement quand le chronomètre change, pas à chaque rafraîchissement. */
  const watch = createMemo(w);
  const laps = createMemo(() => sw.lapRows(watch()));
  const k = (): ClockState => {
    ver();
    return s.clock();
  };
  const ends = (): EndOptions => {
    ver();
    return s.ends();
  };
  const blinking = (): boolean => {
    now();
    ver();
    return s.blinking();
  };
  const left = (): number => cd.remainingMs(c(), now());
  const run = (cmd: TimeCommand): void => s.run(cmd);
  const size = (): WindowRect => props.rect();
  const tabText = (id: TimeTab): string =>
    id === "timer" && tab() !== "timer" && c().phase === "running" ? `${TAB_LABELS.timer} ${cd.formatCountdown(left())}` : TAB_LABELS[id];

  const onKey = (e: KeyboardEvent): void => {
    if (e.type === "keydown" && s.blinking()) s.ack();
    // Déjà prise par un contrôle de la fenêtre (segment, poignée, coin, Échap d'un glisser) : elle ne va pas plus loin.
    if (e.defaultPrevented) {
      e.stopPropagation();
      return;
    }
    const t = s.tab();
    if (t === null) return;
    const kl = keyOf(e);
    const r = timeKey(kl, t, controlTakes(e.key, kl.target));
    if (r === null) return;
    e.stopPropagation();
    if (e.type !== "keydown" || r === "swallow") return;
    e.preventDefault();
    if (r === "leave") {
      focusStage(props.stages);
      return;
    }
    if (e.repeat && ONCE.has(r.type)) return;
    run(r);
  };

  const timerPane = (): JSX.Element => (
    <div class="rb-time-pane" data-time-pane="timer" role="tabpanel" aria-label={TAB_LABELS.timer}>
      <div class="rb-time-row">
        <IconButton icon="minus" label="Une minute de moins" keepFocus disabled={!cd.canStep(c(), -1, now())} attrs={{ "data-time-step": "-1", class: "rb-time-icon" }} onPress={() => run({ type: "step", by: -1 })} />
        <p class="rb-time-digits" data-time-digits data-ended={c().phase === "ended" ? "1" : "0"} style={{ "font-size": `${digitsPx(size().w, size().h, 5)}px` }}>
          {cd.formatCountdown(left())}
        </p>
        <IconButton icon="plus" label="Une minute de plus" keepFocus disabled={!cd.canStep(c(), 1, now())} attrs={{ "data-time-step": "1", class: "rb-time-icon" }} onPress={() => run({ type: "step", by: 1 })} />
      </div>
      <div class="rb-time-presets">
        <For each={cd.PRESETS}>
          {(m) => <TimeButton label={`${m} min`} disabled={c().phase === "running"} attrs={{ "data-time-preset": String(m) }} onPress={() => run({ type: "preset", min: m })} />}
        </For>
      </div>
      <div class="rb-time-actions">
        <TimeButton main label={cd.goLabel(c().phase)} icon={c().phase === "running" ? "pause" : "play"} attrs={{ "data-time-go": "" }} onPress={() => run({ type: "toggle" })} />
        <TimeButton label="Remettre à zéro" icon="rotate-ccw" attrs={{ "data-time-reset": "" }} onPress={() => run({ type: "reset" })} />
      </div>
      <p class="rb-time-status" role="status" data-time-status>
        {c().phase === "ended" ? "Temps écoulé" : ""}
      </p>
      <fieldset class="rb-time-ends">
        <legend>Fin du minuteur</legend>
        <For each={ENDS}>
          {(o) => (
            <label class="rb-time-end" onPointerDown={keepFocus} onMouseDown={keepFocus}>
              <input type="checkbox" data-time-end={o.id} checked={ends()[o.id]} onChange={(e) => s.setEnds({ [o.id]: e.currentTarget.checked })} />
              <span>{o.label}</span>
            </label>
          )}
        </For>
      </fieldset>
    </div>
  );

  const watchPane = (): JSX.Element => (
    <div class="rb-time-pane" data-time-pane="stopwatch" role="tabpanel" aria-label={TAB_LABELS.stopwatch}>
      <p class="rb-time-digits" data-time-digits style={{ "font-size": `${digitsPx(size().w, size().h, 7)}px` }}>
        {sw.formatElapsed(sw.elapsedMs(w(), now()))}
      </p>
      <div class="rb-time-actions">
        <TimeButton main label={sw.goLabel(w())} icon={sw.isRunning(w()) ? "pause" : "play"} attrs={{ "data-watch-go": "" }} onPress={() => run({ type: "watch-toggle" })} />
        <TimeButton label="Tour" icon="flag" disabled={!sw.isRunning(w())} attrs={{ "data-watch-lap": "" }} onPress={() => run({ type: "lap" })} />
        <TimeButton label="Remettre à zéro" icon="rotate-ccw" attrs={{ "data-watch-reset": "" }} onPress={() => run({ type: "watch-reset" })} />
      </div>
      <ol class="rb-time-laps" data-time-laps>
        <For each={laps()}>{(r) => <li data-lap={String(r.n)}>{sw.lapText(r)}</li>}</For>
      </ol>
    </div>
  );

  const shownMin = (): number => (k().exercise ? k().minutes : realMinutes(wall()));
  const h24 = (): boolean => !k().exercise;
  const clockPane = (): JSX.Element => (
    <div class="rb-time-pane" data-time-pane="clock" role="tabpanel" aria-label={TAB_LABELS.clock}>
      <RadioChoices name="time-look" label="Aspect de l'horloge" look="segment" keepFocus options={LOOKS} value={k().look} choose={(look) => run({ type: "clock-look", look })} />
      <RadioChoices name="time-mode" label="Heure montrée" look="segment" keepFocus options={MODES} value={k().exercise ? "exercise" : "real"} choose={(v) => run({ type: "clock-mode", exercise: v === "exercise" })} />
      <Show when={k().look !== "digits"}>
        <ClockFace
          minutes={shownMin()}
          seconds={k().exercise ? null : wall().getSeconds()}
          size={dialPx(size().w, size().h, k().look === "both")}
          spoken={spokenTime(shownMin(), h24())}
          exercise={k().exercise}
          set={(m) => run({ type: "clock-set", minutes: m })}
        />
      </Show>
      <Show when={k().look !== "hands"}>
        <p class="rb-time-digits" data-time-clock-digits aria-live={k().exercise ? "polite" : "off"} style={{ "font-size": `${digitsPx(size().w, size().h, 5)}px` }}>
          {formatClock(shownMin(), h24())}
        </p>
      </Show>
      <TimeButton label="Heure au hasard" icon="shuffle" attrs={{ "data-clock-random": "" }} onPress={() => run({ type: "clock-random" })} />
    </div>
  );

  createEffect(() => root?.setAttribute("data-blink", blinking() ? "1" : "0"));
  return (
    <ToolWindow
      label={props.label ?? TIME_LABEL}
      {...(props.rank === undefined ? {} : { title: `${TAB_LABELS[tab()]} ${props.rank}` })}
      rect={props.rect}
      limits={props.limits}
      home={props.home}
      place={(r) => props.place(r)}
      close={() => {
        props.close();
        focusStage(props.stages);
      }}
      attrs={{ "data-time-window": String(props.id) }}
      onKey={onKey}
      onDown={() => {
        if (s.blinking()) s.ack();
      }}
      ref={(el) => {
        root = el;
      }}
    >
      <div class="rb-time" data-time-shown={tab()}>
        <div class="rb-time-tabs" role="tablist" aria-label="Le temps" data-time-tabs>
          <For each={TIME_TABS}>
            {(id) => (
              <button type="button" class="rb-time-tab" role="tab" data-time-tab={id} aria-selected={tab() === id} onPointerDown={keepFocus} onMouseDown={keepFocus} onClick={() => s.open(id)}>
                {tabText(id)}
              </button>
            )}
          </For>
        </div>
        <Show when={tab() === "timer"}>{timerPane()}</Show>
        <Show when={tab() === "stopwatch"}>{watchPane()}</Show>
        <Show when={tab() === "clock"}>{clockPane()}</Show>
      </div>
    </ToolWindow>
  );
}
