// OT87 (D2 à D5, D8, D9) : le chronomètre à main du coach, dans le style des dés. Un boîtier, un bouton en haut, un bouton de
// côté, un écran ; l'écran montre les tours, ou une séance par intervalles. Dessin propre à RoomBoard.
import { createMemo, createSignal, For, Show, type JSX } from "solid-js";
import type { IntervalsView } from "../app/time-session";
import * as iv from "../time/intervals";
import * as sw from "../time/stopwatch";
import type { TimeCommand } from "../time/time-keys";
import { Icon, IconButton } from "./IconButton";
import { RadioChoices, type RadioOption } from "./RadioChoices";
import { keepFocus } from "./ToolWindow";

const MODES: readonly RadioOption<"laps" | "intervals">[] = [
  { value: "laps", label: "Chronomètre" },
  { value: "intervals", label: "Intervalles" },
];
const MARKS = Object.freeze({ fastest: "▲ Le plus rapide", slowest: "▼ Le plus lent" } as const);
const PHASE_NAMES: Readonly<Record<iv.PhaseKind | "done", string>> = Object.freeze({
  prepare: "Prépare-toi",
  work: "Effort",
  rest: "Repos",
  "set-rest": "Repos entre les séries",
  done: "Terminé",
});
/** La phase se lit aussi à la forme : anneau, triangle, barre posée, coche. */
const PHASE_SHAPES: Readonly<Record<iv.PhaseKind | "done", string>> = Object.freeze({
  prepare: "M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20ZM12 7a5 5 0 1 1 0 10a5 5 0 1 1 0-10Z",
  work: "M12 2L23 21H1Z",
  rest: "M4 8H20A4 4 0 0 1 20 16H4A4 4 0 0 1 4 8Z",
  "set-rest": "M4 3H20A3 3 0 0 1 20 9H4A3 3 0 0 1 4 3ZM4 15H20A3 3 0 0 1 20 21H4A3 3 0 0 1 4 15Z",
  done: "M3 13L7 9L10.5 12.5L18 4L22 8L10.5 20.5Z",
});
const FIELD_NAMES: Readonly<Record<keyof iv.IntervalPlan, string>> = Object.freeze({
  prepareS: "Préparation",
  workS: "Effort",
  restS: "Repos",
  reps: "Répétitions",
  sets: "Séries",
  setRestS: "Repos entre les séries",
});
const fieldText = (p: iv.IntervalPlan, f: keyof iv.IntervalPlan): string => (f === "reps" || f === "sets" ? String(p[f]) : iv.formatSeconds(p[f]));
const times = (n: number, word: string): string => `${n} ${word}${n > 1 && !word.endsWith("s") ? "s" : ""}`;
const modelHint = (p: iv.IntervalPlan): string => (p.sets > 1 ? `${p.sets} séries de ${p.reps}` : times(p.reps, "fois"));

/** Le temps en deux morceaux : les centièmes, plus petits, ne redessinent pas les minutes et les secondes. */
function Elapsed(props: { readonly ms: number }): JSX.Element {
  const parts = createMemo(() => sw.formatElapsed(props.ms).split(","));
  return (
    <>
      <span>{parts()[0]}</span>
      <span class="rb-coach-cents">,{parts()[1]}</span>
    </>
  );
}

function CaseButton(props: { readonly side?: boolean; readonly label: string; readonly icon: string; readonly disabled?: boolean; readonly attrs: Readonly<Record<string, string>>; onPress(): void }): JSX.Element {
  // `:active` ne prend pas au doigt sur tous les moteurs : l'enfoncement suit le contact.
  const [down, setDown] = createSignal(false);
  const up = (): void => void setDown(false);
  /** Rôle du bouton quand le doigt s'est posé : si la séance finit avant qu'il se lève, l'appui ne vaut plus rien. */
  let pressed = "";
  return (
    <button
      {...props.attrs}
      type="button"
      class={props.side === true ? "rb-coach-btn rb-coach-side" : "rb-coach-btn"}
      disabled={props.disabled === true}
      data-down={down() ? "1" : "0"}
      onPointerDown={(e) => {
        keepFocus(e);
        setDown(true);
        pressed = props.label;
      }}
      onPointerUp={up}
      onPointerCancel={up}
      onPointerLeave={up}
      onMouseDown={keepFocus}
      onClick={(e) => {
        if (e.detail === 0 || pressed === props.label) props.onPress();
      }}
    >
      {/* D3 : le dessin s'enfonce, la cible reste. */}
      <span class="rb-coach-cap">
        <Icon name={props.icon} />
        <span>{props.label}</span>
      </span>
    </button>
  );
}

export interface TimeCoachProps {
  readonly watch: sw.Stopwatch;
  readonly intervals: IntervalsView;
  /** Heure relue à chaque rafraîchissement. */
  readonly now: number;
  run(cmd: TimeCommand): void;
}

export function TimeCoach(props: TimeCoachProps): JSX.Element {
  const shown = (): boolean => props.intervals.shown;
  const plan = (): iv.IntervalPlan => props.intervals.run.plan;
  const state = createMemo(() => iv.stateOf(props.intervals.run));
  const place = createMemo(() => iv.placeAt(plan(), iv.position(props.intervals.run, props.now)));
  const phase = createMemo(() => place().kind);
  const left = createMemo(() => iv.formatLeft(place().leftMs));
  const laps = createMemo(() => sw.lapRows(props.watch));
  const running = (): boolean => (shown() ? state() === "running" : sw.isRunning(props.watch));
  const zero = (): boolean => (shown() ? state() === "ready" : !running() && props.watch.carriedMs === 0);
  const full = (): boolean => !shown() && running() && props.watch.laps.length >= sw.MAX_LAPS;
  const topLabel = (): string => (shown() ? (running() ? "Pause" : state() === "paused" ? "Reprendre" : "Démarrer") : sw.goLabel(props.watch));
  const sideLabel = (): string => (running() ? (shown() ? "Phase suivante" : full() ? `${sw.MAX_LAPS} tours` : "Tour") : shown() ? "Recommencer" : "Remettre à zéro");
  const next = (): string => {
    const n = place().next;
    return n === null ? (phase() === "done" ? `Durée totale ${iv.formatTotal(iv.totalMs(plan()))}` : "Ensuite : terminé") : `Ensuite : ${PHASE_NAMES[n.kind]}, ${iv.formatSeconds(n.ms / 1000)}`;
  };

  const long = createMemo(() => sw.elapsedMs(props.watch, props.now) >= 3_600_000);

  const watchScreen = (): JSX.Element => (
    <div class="rb-screen rb-coach-screen" data-long={long() ? "1" : "0"}>
      <p class="rb-coach-total" data-time-digits>
        <Elapsed ms={sw.elapsedMs(props.watch, props.now)} />
      </p>
      <p class="rb-coach-lap" data-current-lap>
        <span>Tour {props.watch.laps.length + 1}</span> <Elapsed ms={sw.currentLapMs(props.watch, props.now)} />
      </p>
    </div>
  );
  const readyScreen = (): JSX.Element => (
    <div class="rb-screen rb-coach-screen" data-phase="ready" data-long={iv.totalMs(plan()) >= 3_600_000 ? "1" : "0"}>
      <p class="rb-coach-lap">Durée totale</p>
      <p class="rb-coach-total" data-time-digits data-interval-total>
        {iv.formatTotal(iv.totalMs(plan()))}
      </p>
    </div>
  );
  const phaseScreen = (): JSX.Element => (
    <div class="rb-screen rb-coach-screen" data-phase={phase()} data-sets={plan().sets > 1 ? "1" : "0"}>
      <p class="rb-phase" role="status" data-phase-name>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path fill-rule="evenodd" d={PHASE_SHAPES[phase()]} />
        </svg>
        <span>{PHASE_NAMES[phase()]}</span>
      </p>
      <Show when={phase() !== "done"}>
        <p class="rb-phase-left" data-time-digits style={{ "--n": left().length }}>
          {left()}
        </p>
      </Show>
      <p class="rb-phase-rep" data-phase-rep>
        <span>{phase() === "done" ? times(plan().reps * plan().sets, "répétition") : `Répétition ${place().rep} sur ${plan().reps}`}</span>
        <Show when={plan().sets > 1}>
          <span>{phase() === "done" ? times(plan().sets, "série") : `Série ${place().set} sur ${plan().sets}`}</span>
        </Show>
      </p>
      <p class="rb-phase-next" data-phase-next>
        {next()}
      </p>
    </div>
  );
  const settings = (): JSX.Element => (
    <div class="rb-plan" data-interval-plan>
      <div class="rb-plan-models" role="group" aria-label="Séances prêtes">
        <For each={iv.MODELS}>
          {(m) => (
            <button type="button" class="rb-time-btn rb-plan-model" data-interval-model={m.id} onPointerDown={keepFocus} onMouseDown={keepFocus} onClick={() => props.run({ type: "plan", plan: m.plan })}>
              <strong>
                {iv.formatSeconds(m.plan.workS)} / {iv.formatSeconds(m.plan.restS)}
              </strong>
              <span>{modelHint(m.plan)}</span>
            </button>
          )}
        </For>
      </div>
      <div class="rb-plan-fields">
        <For each={iv.PLAN_FIELDS}>
          {(f) => {
            const step = (by: 1 | -1): JSX.Element => (
              <IconButton
                icon={by > 0 ? "plus" : "minus"}
                label={`${FIELD_NAMES[f]} : ${by > 0 ? "plus" : "moins"}`}
                keepFocus
                disabled={!iv.canStepPlan(plan(), f, by) || (f === "setRestS" && plan().sets === 1)}
                attrs={{ [`data-plan-${by > 0 ? "more" : "less"}`]: f, class: "rb-time-icon" }}
                onPress={() => props.run({ type: "plan", plan: iv.stepPlan(plan(), f, by) })}
              />
            );
            return (
              <div class="rb-plan-field" role="group" aria-label={FIELD_NAMES[f]} data-off={f === "setRestS" && plan().sets === 1 ? "1" : "0"}>
                <span class="rb-plan-name">{FIELD_NAMES[f]}</span>
                {step(-1)}
                <span class="rb-plan-value" aria-live="polite" data-plan-value={f}>
                  {fieldText(plan(), f)}
                </span>
                {step(1)}
              </div>
            );
          }}
        </For>
      </div>
    </div>
  );

  return (
    <>
      <RadioChoices name="watch-mode" label="Mode du chronomètre" look="segment" keepFocus options={MODES} value={shown() ? "intervals" : "laps"} choose={(v) => props.run({ type: "watch-mode", intervals: v === "intervals" })} />
      <div class="rb-coach-pane" data-mode={shown() ? (state() === "ready" ? "ready" : "session") : "laps"}>
        <div class="rb-coach" data-coach>
          <div class="rb-coach-top">
            <svg class="rb-coach-ring" viewBox="0 0 72 72" aria-hidden="true">
              <path class="rb-coach-cord" d="M4 -2C6 14 14 22 27 27M20 -2C20 10 24 18 32 23" />
              <circle class="rb-ring-shadow" cx="41" cy="43" r="19" />
              <circle class="rb-ring-body" cx="39" cy="40" r="19" />
              <path class="rb-ring-light" d="M22.5 34A17.5 17.5 0 0 1 44 23.2" />
            </svg>
            <CaseButton label={topLabel()} icon={running() ? "pause" : "play"} attrs={{ "data-watch-go": "" }} onPress={() => props.run({ type: "watch-toggle" })} />
            <CaseButton side label={sideLabel()} icon={running() ? (shown() ? "chevron-right" : "flag") : "rotate-ccw"} disabled={zero() || full()} attrs={{ "data-watch-side": running() ? "next" : "reset" }} onPress={() => props.run({ type: running() ? "lap" : "watch-reset" })} />
          </div>
          <div class="rb-case rb-coach-case">
            <Show when={shown()} fallback={watchScreen()}>
              <Show when={state() !== "ready"} fallback={readyScreen()}>
                {phaseScreen()}
              </Show>
            </Show>
          </div>
        </div>
        <Show when={!shown()}>
          <div class="rb-laps" data-time-laps>
            <Show when={laps().length > 0} fallback={<p class="rb-laps-empty">Les tours et les arrivées s'inscrivent ici.</p>}>
              <table>
                <thead>
                  <tr>
                    <th scope="col">Tour</th>
                    <th scope="col">Temps du tour</th>
                    <th scope="col">Temps total</th>
                    <th scope="col">
                      <span class="rb-sr">Remarque</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <For each={laps()}>
                    {(r) => (
                      <tr data-lap={String(r.n)} data-mark={r.mark ?? undefined}>
                        <th scope="row">{r.n}</th>
                        <td>{sw.formatElapsed(r.lapMs)}</td>
                        <td>{sw.formatElapsed(r.totalMs)}</td>
                        <td>{r.mark === null ? "" : MARKS[r.mark]}</td>
                      </tr>
                    )}
                  </For>
                </tbody>
              </table>
            </Show>
          </div>
        </Show>
        <Show when={shown() && state() === "ready"}>{settings()}</Show>
      </div>
      {/* Hors de la zone qui défile, et tant qu'une séance peut sonner, même derrière les tours. */}
      <Show when={shown() || state() === "running"}>
        <label class="rb-time-end" onPointerDown={keepFocus} onMouseDown={keepFocus}>
          <input type="checkbox" data-interval-sound checked={props.intervals.sound} onChange={(e) => props.run({ type: "interval-sound", on: e.currentTarget.checked })} />
          <span>Son des changements de phase</span>
        </label>
      </Show>
    </>
  );
}
