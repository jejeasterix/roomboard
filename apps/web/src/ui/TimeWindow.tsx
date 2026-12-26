// OH14 (DA-6, cadrage #5 à #34) : fenêtre du temps. Trois onglets (Minuteur, Chronomètre, Horloge), trois cases de fin.
// Tout l'état vit dans la séance (`app/time-session.ts`) : la fenêtre relit l'horloge à chaque rafraîchissement, jamais un
// compte de tics. Ses touches ne valent que fenêtre choisie (focus dedans), par `timeKey` (DA-4), avant celles de la page.
import { createEffect, createMemo, createSignal, For, onCleanup, onMount, Show, type Accessor, type JSX } from "solid-js";
import type { EndOptions, TimeSession } from "../app/time-session";
import { keyOf } from "../key-of";
import { formatClock, realMinutes, spokenTime, type ClockLook, type ClockState } from "../time/clock-face";
import * as cd from "../time/countdown";
import { controlTakes, timeKey, type TimeCommand } from "../time/time-keys";
import { TIME_TABS, type TimeTab } from "../time/time-tab";
import { Hourglass } from "./Hourglass";
import { Icon, IconButton } from "./IconButton";
import { RadioChoices, type RadioOption } from "./RadioChoices";
import { focusStage } from "./stage-focus";
import { TimeCoach } from "./TimeCoach";
import { TimeDial } from "./TimeDial";
import type { WindowLimits, WindowRect } from "./tool-window";
import { keepFocus, ToolWindow } from "./ToolWindow";
import "./time.css";

export const TIME_WINDOW_SIZE = Object.freeze({ w: 416, h: 560 } as const);
/** OT87 (D16) : le chronomètre du coach se lit de loin et se règle au doigt : il s'ouvre plus grand. */
const COACH_WINDOW_SIZE = Object.freeze({ w: 512, h: 720 } as const);
export const timeWindowSize = (tab: TimeTab): { readonly w: number; readonly h: number } => (tab === "stopwatch" ? COACH_WINDOW_SIZE : TIME_WINDOW_SIZE);
export const TIME_WINDOW_MIN = Object.freeze({ w: 384, h: 520 } as const);
export const TIME_LABEL = "Minuteur, chronomètre et horloge";
/** Rafraîchissement de l'affichage : il relit l'horloge, il ne compte rien. OT87 : 70 ms, pas 100, pour que le dernier
 *  chiffre des centièmes change à chaque fois ; seul un texte qui change est redessiné. */
export const REFRESH_MS = 70;
/** Pendant qu'on écrit sur la page, un rafraîchissement sur trois : le trait garde le calcul (mesuré, OT87). */
const WRITING_PACE = 3;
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

/** T8 : hauteur prise en plus au contenu par la place réservée au coin d'agrandissement (48 au lieu de 16 en bas). */
const CORNER_RESERVE = 32;
/** Taille du temps (points de police, entiers) selon la place libre : 48 à 400. */
export function digitsPx(w: number, h: number, chars: number): number {
  const byWidth = (w - 144) / (chars * 0.6);
  const byHeight = h - 430 - CORNER_RESERVE;
  return Math.max(48, Math.min(400, Math.floor(Math.min(byWidth, byHeight))));
}
/** Largeur du sablier, en part de sa hauteur, avec son écart aux chiffres. */
const GLASS_SHARE = 0.76;
/** OT87 (D17) : hauteur du sablier, puis chiffres dans la largeur qui reste ; sans lui, les chiffres d'avant. */
export const hourglassPx = (w: number, h: number): number => Math.max(72, Math.min(420, Math.floor(Math.min((w - 144) * 0.42, h - 432 - CORNER_RESERVE))));
export function timerPx(w: number, h: number, glass: boolean): number {
  return digitsPx(glass ? w - hourglassPx(w, h) * GLASS_SHARE : w, h, 5);
}
/** Chiffres de l'horloge ; sous le cadran, une ligne plus basse, qui lui laisse la place dans la plus petite fenêtre. */
export const clockPx = (w: number, h: number, withDial: boolean): number => (withDial ? Math.max(36, Math.min(digitsPx(w, h, 5), Math.floor(h * 0.11), Math.floor(h * 0.6 - 276))) : digitsPx(w, h, 5));
/** Côté du cadran (points entiers) ; plus petit quand les chiffres l'accompagnent. */
export function dialPx(w: number, h: number, withDigits: boolean): number {
  return Math.max(120, Math.floor(Math.min(w - 48, h - (withDigits ? 420 : 330) - CORNER_RESERVE)));
}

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
  /** À la seconde : le cadran ne se redessine pas entre deux. */
  const [wall, setWall] = createSignal(s.wallClock(), { equals: (a, b) => Math.floor(a.getTime() / 1000) === Math.floor(b.getTime() / 1000) });
  const holds = (): boolean => root !== undefined && root.contains(root.ownerDocument.activeElement);
  /** T8bis : le focus était dans la fenêtre et son élément a disparu (onglet changé à la fin) ou s'est grisé (« Tour »,
   *  « − ») : il revient sur la racine, jamais sur la page, où Espace tournerait la page et R choisirait le Rectangle. */
  const refocus = (): void => {
    if (root === undefined || !root.isConnected) return;
    const a = root.ownerDocument.activeElement;
    const lost = a === null || !a.isConnected || !root.contains(a);
    if (lost || (a as HTMLButtonElement).disabled === true) root.focus({ preventScroll: true });
  };
  const tick = (had = holds()): void => {
    setNow(s.now());
    setWall(s.wallClock());
    if (had) refocus();
  };
  onCleanup(
    s.onChange(() => {
      const had = holds();
      bump();
      tick(had);
    }),
  );
  onMount(() => {
    const doc = root!.ownerDocument;
    let writing = false;
    let beat = 0;
    const press = (e: Event): void => void (writing = !root!.contains(e.target as Node));
    const release = (): void => void (writing = false);
    doc.addEventListener("pointerdown", press, true);
    doc.addEventListener("pointerup", release, true);
    doc.addEventListener("pointercancel", release, true);
    const id = setInterval(() => {
      s.refresh();
      if (!writing || ++beat % WRITING_PACE === 0) tick();
    }, REFRESH_MS);
    onCleanup(() => {
      clearInterval(id);
      doc.removeEventListener("pointerdown", press, true);
      doc.removeEventListener("pointerup", release, true);
      doc.removeEventListener("pointercancel", release, true);
    });
  });
  const tab = (): TimeTab => {
    ver();
    return s.tab() ?? "timer";
  };
  const c = (): cd.Countdown => {
    ver();
    return s.countdown();
  };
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
  const watch = createMemo(() => {
    ver();
    return s.stopwatch();
  });
  const coach = createMemo(() => {
    ver();
    return s.intervals();
  });
  const left = (): number => cd.remainingMs(c(), now());
  const leftText = createMemo(() => cd.formatCountdown(left()));
  const hourglass = (): boolean => {
    ver();
    return s.hourglass();
  };
  /** Part du temps qui reste, à la seconde ; « + » peut dépasser la durée de départ : le sablier est alors plein. */
  const share = createMemo(() => Math.min(1, (Math.ceil(left() / 1000) * 1000) / c().durationMs));
  const run = (cmd: TimeCommand): void => s.run(cmd);
  const size = (): WindowRect => props.rect();
  const tabText = (id: TimeTab): string =>
    id === "timer" && tab() !== "timer" && c().phase === "running" ? `${TAB_LABELS.timer} ${leftText()}` : TAB_LABELS[id];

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
        <div class="rb-case rb-time-case">
          <div class="rb-screen rb-time-screen">
            <Show when={hourglass()}>
              <Hourglass left={share()} running={c().phase === "running"} height={hourglassPx(size().w, size().h)} />
            </Show>
            <p class="rb-time-digits" data-time-digits data-ended={c().phase === "ended" ? "1" : "0"} style={{ "font-size": `${timerPx(size().w, size().h, hourglass())}px` }}>
              {leftText()}
            </p>
          </div>
        </div>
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
      <label class="rb-time-end" onPointerDown={keepFocus} onMouseDown={keepFocus}>
        <input type="checkbox" data-time-hourglass checked={hourglass()} onChange={(e) => run({ type: "hourglass", on: e.currentTarget.checked })} />
        <span>Montrer le sablier</span>
      </label>
    </div>
  );

  const watchPane = (): JSX.Element => (
    <div class="rb-time-pane" data-time-pane="stopwatch" role="tabpanel" aria-label={TAB_LABELS.stopwatch}>
      <TimeCoach watch={watch()} intervals={coach()} now={now()} run={run} />
    </div>
  );

  const shownMin = (): number => (k().exercise ? k().minutes : realMinutes(wall()));
  const h24 = (): boolean => !k().exercise;
  const clockPane = (): JSX.Element => (
    <div class="rb-time-pane" data-time-pane="clock" role="tabpanel" aria-label={TAB_LABELS.clock}>
      <RadioChoices name="time-look" label="Aspect de l'horloge" look="segment" keepFocus options={LOOKS} value={k().look} choose={(look) => run({ type: "clock-look", look })} />
      <RadioChoices name="time-mode" label="Heure montrée" look="segment" keepFocus options={MODES} value={k().exercise ? "exercise" : "real"} choose={(v) => run({ type: "clock-mode", exercise: v === "exercise" })} />
      <Show when={k().look !== "digits"}>
        <TimeDial
          minutes={shownMin()}
          seconds={k().exercise ? null : wall().getSeconds()}
          size={dialPx(size().w, size().h, k().look === "both")}
          spoken={spokenTime(shownMin(), h24())}
          exercise={k().exercise}
          set={(m) => run({ type: "clock-set", minutes: m })}
        />
      </Show>
      <Show when={k().look !== "hands"}>
        <div class="rb-case rb-time-case">
          <div class="rb-screen rb-time-screen">
            <p class="rb-time-digits" data-time-clock-digits aria-live={k().exercise ? "polite" : "off"} style={{ "font-size": `${clockPx(size().w, size().h, k().look === "both")}px` }}>
              {formatClock(shownMin(), h24())}
            </p>
          </div>
        </div>
      </Show>
      <TimeButton label="Heure au hasard" icon="shuffle" attrs={{ "data-clock-random": "" }} onPress={() => run({ type: "clock-random" })} />
    </div>
  );

  const blink = createMemo(blinking);
  createEffect(() => root?.setAttribute("data-blink", blink() ? "1" : "0"));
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
