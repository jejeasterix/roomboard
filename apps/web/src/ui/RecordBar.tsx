/**
 * OJ61 (O19) : petite barre rouge flottante de l'enregistrement du tableau en vidéo, posée dans `.rb-stages`, au-dessus de
 * la scène. Elle ne passe jamais dans la vidéo : seules les toiles de la scène sont recopiées (`trace/recording.ts`).
 * Avant le départ : « Avec le micro », « Enregistrer », « Fermer ». Pendant : la durée, « Pause » (puis « Reprendre ») et
 * « Arrêter ». Après l'arrêt, la vidéo part à `save` (boîte d'enregistrement de la coque, ou téléchargement) ; boîte
 * annulée : la vidéo reste gardée, « Enregistrer la vidéo » la repropose, « Jeter » la jette.
 * Au clavier : la touche de l'App lance et arrête (`bind`), Espace met en pause quand la barre est choisie, Échap range la
 * barre prête ou rend la main au tableau pendant l'enregistrement. Cibles de 48 px (`--rb-btn-m`).
 * Patron de montage de `PhotoLayer` : racine ajoutée à la main dans `mount`, `onCleanup`.
 */
import { createSignal, onCleanup, onMount, Show, type Accessor, type JSX } from "solid-js";
import { elapsedText, RECORD_SAID, type Recording, type RecordStart } from "../trace/recording";
import type { Video } from "../trace/video-store";
import { Icon } from "./IconButton";

export const RECORD_LABELS = Object.freeze({
  bar: "Enregistrer le tableau en vidéo",
  mic: "Avec le micro",
  start: "Enregistrer",
  close: "Fermer",
  pause: "Pause",
  resume: "Reprendre",
  stop: "Arrêter",
  saveAgain: "Enregistrer la vidéo",
  drop: "Jeter",
  paused: "En pause",
  saving: "Préparation de la vidéo…",
});

type Phase = "ready" | "starting" | "recording" | "paused" | "saving" | "unsaved";

export interface RecordBarProps {
  /** Conteneur des scènes (`.rb-stages`) : racine de la barre, ajoutée à la main. */
  readonly mount: HTMLElement;
  /** Ouverte par la touche : l'enregistrement part tout de suite et le focus reste au tableau. */
  readonly auto: boolean;
  readonly sound: Accessor<boolean>;
  setSound(on: boolean): void;
  start(sound: boolean): Promise<RecordStart>;
  /** Faux : boîte annulée. Lève si l'écriture échoue. */
  save(video: Video): Promise<boolean>;
  say(text: string): void;
  close(): void;
  /** Rend le focus au tableau. */
  leave(): void;
  /** Reçoit l'action de la touche de l'App : lancer, ou arrêter. */
  bind(toggle: () => void): void;
  /** Garde de fermeture de la fenêtre (`ShellPort.guardClose`) : vraie tant qu'une vidéo est en cours ou pas encore
   *  enregistrée ; rend la fonction qui la lève. Absente : aucune garde. */
  guard?(pending: () => boolean): () => void;
}

export function RecordBar(props: RecordBarProps): JSX.Element {
  const [phase, setPhase] = createSignal<Phase>("ready");
  const [elapsed, setElapsed] = createSignal(0);
  const [note, setNote] = createSignal<string | null>(null);
  let rec: Recording | null = null;
  let video: Video | null = null;
  /** OS12 : dite avec « Vidéo enregistrée. », car la barre et sa phrase disparaissent alors. */
  let cutShort: string | null = null;
  let timer: ReturnType<typeof setInterval> | undefined;
  let alive = true;
  let root: HTMLDivElement | undefined;

  const running = (): boolean => phase() === "recording" || phase() === "paused";
  const focusChoice = (id: string): void => root?.querySelector<HTMLButtonElement>(`[data-record-choice="${id}"]`)?.focus();
  const sync = (): void => {
    if (rec === null) return;
    setElapsed(rec.elapsed());
    setNote(rec.note());
    const s = rec.state();
    if (s === "recording" || s === "paused") setPhase(s);
    // Le moteur s'est arrêté seul : la vidéo gardée jusque-là part à l'enregistrement, comme après « Arrêter ».
    else if (running()) void stop();
  };
  /** `byKey` : départ par Entrée ou Espace sur le bouton ; le focus suit alors sur « Pause ». Au doigt, rien ne bouge. */
  const start = async (byKey = false): Promise<void> => {
    if (phase() !== "ready") return;
    setPhase("starting");
    const r = await props.start(props.sound());
    if (!alive) {
      if (r.ok) void r.recording.stop().then((v) => v.drop());
      return;
    }
    if (!r.ok) {
      setPhase("ready");
      props.say(r.said);
      return;
    }
    rec = r.recording;
    rec.onChange(sync);
    // Le bouton « Enregistrer » disparaît : parti au clavier, le focus passe à « Pause » (Espace y agit).
    sync();
    if (byKey) queueMicrotask(() => focusChoice("pause"));
    timer = setInterval(() => setElapsed(rec?.elapsed() ?? 0), 500);
  };
  const save = async (): Promise<void> => {
    if (video === null) return;
    setPhase("saving");
    let saved = false;
    try {
      saved = await props.save(video);
    } catch {
      props.say(RECORD_SAID.saveFailed);
    }
    if (!alive) return;
    if (saved) {
      video = null;
      props.say(cutShort === null ? RECORD_SAID.saved : `${RECORD_SAID.saved} ${cutShort}`);
      props.close();
    } else {
      // Le bouton touché a disparu : sans focus dans la page, il va à « Enregistrer la vidéo ».
      const doc = root?.ownerDocument;
      const lost = doc !== undefined && (doc.activeElement === null || doc.activeElement === doc.body || root?.contains(doc.activeElement) === true);
      setPhase("unsaved");
      if (lost) queueMicrotask(() => focusChoice("save"));
    }
  };
  const stop = async (): Promise<void> => {
    if (rec === null || !running()) return;
    clearInterval(timer);
    setPhase("saving");
    video = await rec.stop();
    cutShort = rec.cutShort();
    rec = null;
    if (alive) await save();
  };
  const togglePause = (): void => {
    if (rec === null) return;
    if (rec.state() === "recording") rec.pause();
    else if (rec.state() === "paused") rec.resume();
  };
  const drop = (): void => {
    video?.drop();
    video = null;
    props.say(RECORD_SAID.dropped);
    props.close();
  };
  props.bind(() => {
    if (phase() === "ready") void start();
    else void stop();
  });

  const status = (): string | null => {
    const p = phase();
    if (p === "recording") return elapsedText(elapsed());
    if (p === "paused") return `${RECORD_LABELS.paused} ${elapsedText(elapsed())}`;
    if (p === "saving") return RECORD_LABELS.saving;
    if (p === "unsaved") return RECORD_SAID.unsaved;
    return null;
  };
  const isSpace = (e: KeyboardEvent): boolean => e.key === " " || e.code === "Space";
  const onKey = (e: KeyboardEvent): void => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      if (phase() === "ready") props.close();
      else if (running()) props.leave();
      return;
    }
    // Espace met en pause (ou reprend) partout dans la barre : jamais un appui sur « Arrêter » par mégarde.
    if (running() && isSpace(e) && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      e.stopPropagation();
      if (!e.repeat) togglePause();
    }
  };
  // Un bouton s'active à la touche relâchée : Espace relâché ne doit pas l'activer après la pause.
  const onKeyUp = (e: KeyboardEvent): void => {
    if (running() && isSpace(e)) e.preventDefault();
  };

  const node = (
    <div
      ref={(el) => {
        root = el;
        el.addEventListener("keydown", onKey);
        el.addEventListener("keyup", onKeyUp);
      }}
      class="rb-record"
      data-record
      data-phase={phase()}
      role="toolbar"
      aria-label={RECORD_LABELS.bar}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div class="rb-record-row">
        <span class="rb-record-dot" aria-hidden="true" />
        {/* La durée change chaque seconde : pas de région annoncée ici ; la phrase, elle, est annoncée (plus bas). */}
        <Show when={status()}>{(s) => <span class="rb-record-status">{s()}</span>}</Show>
        {/* Boutons fixes, montrés selon l'étape : « Pause » et « Reprendre » sont un seul bouton, le focus y reste. */}
        <Show when={phase() === "ready" || phase() === "starting"}>
          <button type="button" class="rb-record-choice" data-record-choice="mic" aria-pressed={props.sound() ? "true" : "false"} disabled={phase() === "starting"} onClick={() => props.setSound(!props.sound())}>
            <Icon name={props.sound() ? "mic" : "mic-off"} />
            <span>{RECORD_LABELS.mic}</span>
          </button>
          <button type="button" class="rb-record-choice" data-record-choice="start" data-main="" disabled={phase() === "starting"} onClick={(e) => void start(e.detail === 0)}>
            <Icon name="video" />
            <span>{RECORD_LABELS.start}</span>
          </button>
          <button type="button" class="rb-record-choice" data-record-choice="close" aria-label={RECORD_LABELS.close} onClick={() => props.close()}>
            <Icon name="close" />
          </button>
        </Show>
        <Show when={running()}>
          <button type="button" class="rb-record-choice" data-record-choice="pause" onClick={togglePause}>
            <Icon name={phase() === "paused" ? "play" : "pause"} />
            <span>{phase() === "paused" ? RECORD_LABELS.resume : RECORD_LABELS.pause}</span>
          </button>
          <button type="button" class="rb-record-choice" data-record-choice="stop" data-main="" onClick={() => void stop()}>
            <Icon name="square" />
            <span>{RECORD_LABELS.stop}</span>
          </button>
        </Show>
        <Show when={phase() === "unsaved"}>
          <button type="button" class="rb-record-choice" data-record-choice="save" data-main="" onClick={() => void save()}>
            <Icon name="save" />
            <span>{RECORD_LABELS.saveAgain}</span>
          </button>
          <button type="button" class="rb-record-choice" data-record-choice="drop" onClick={drop}>
            <Icon name="trash-2" />
            <span>{RECORD_LABELS.drop}</span>
          </button>
        </Show>
      </div>
      <Show when={note()}>{(n) => <p class="rb-record-note" role="status">{n()}</p>}</Show>
    </div>
  ) as HTMLDivElement;

  const unguard = props.guard?.(() => phase() !== "ready");
  onMount(() => {
    props.mount.appendChild(node);
    if (props.auto) void start();
    else focusChoice("start");
  });
  onCleanup(() => {
    unguard?.();
    alive = false;
    clearInterval(timer);
    // Barre retirée en plein enregistrement : tout s'arrête, rien ne reste ouvert (micro compris).
    if (rec !== null) void rec.stop().then((v) => v.drop());
    video?.drop();
    node.remove();
  });
  return null;
}
