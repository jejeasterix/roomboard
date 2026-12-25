/**
 * Fenêtre des Dés (OH15, O13, #14 ; refaite le 2026-12-25, OT76) : on compose le jet par sortes (1 à 6 dés, deux à six faces au
 * départ, gardé pour la séance), on jette ; les dés roulent en 3D sur le tableau (`dice-table.ts`). Les valeurs sont tirées
 * avant (#13) et montrées ici, au bandeau et au lecteur d'écran, seulement à l'arrêt du dernier dé. Sans 3D ou sous mouvement
 * réduit : tout de suite, dés à plat. « Poser sur la page » écrit le total seul (`placeText`).
 */
import { createSignal, For, onCleanup, Show, type JSX } from "solid-js";
import { DIE_KINDS, DIE_ORDER, dieFace, markText, totalOf, type DieKind, type DieResult } from "../chance/dice/kinds";
import type { RandomSource } from "../chance/random";
import { MAX_DICE, MIN_DICE, type ChanceSession } from "../chance/session";
import type { Dice3dLoader } from "../platform/dice-3d";
import { webDiceSound, type DiceSoundPort } from "../platform/dice-sound";
import { createDiceTable, type DiceShow } from "./dice-table";
import { DieFace } from "./DieFace";
import type { Box, Point } from "./island-place";
import { ClassWindow, isControl } from "./ClassWindow";
import { Icon } from "./IconButton";
import "./dice.css";

export interface DiceWindowProps {
  readonly mount: HTMLElement;
  /** OJ7-R2 : rang montré dans la tête et lu (« Dés 2 ») quand plusieurs fenêtres de la sorte sont ouvertes. */
  readonly rank?: number;
  /** OJ7-R2 : place rangée à côté des autres fenêtres ouvertes quand la séance n'en retient aucune. */
  arrange?(self: HTMLElement, box: Box): Point;
  readonly session: ChanceSession;
  readonly random: RandomSource;
  /** OT76 : calcul et dessin 3D, chargés à l'ouverture ; absent : résultat à plat. */
  readonly dice3d?: Dice3dLoader;
  /** OT76 : son des dés, réglage de l'appareil ; absent : gardé le temps de la fenêtre. */
  readonly sound?: { on(): boolean; set(on: boolean): void; onChange?(cb: () => void): () => void };
  reducedMotion(): boolean;
  place(text: string): string | null;
  close(refocus: boolean): void;
}

/** « Dé à 6 faces : 3. Dé à 20 faces : 14. Total : 17. » */
export const spoken = (results: readonly DieResult[]): string =>
  [...results.map((r) => `${DIE_KINDS[r.kind].label} : ${markText(dieFace(r.kind, r.face).mark)}.`), ...(results.length > 1 ? [`Total : ${totalOf(results)}.`] : [])].join(" ");

export function DiceWindow(props: DiceWindowProps): JSX.Element {
  const s = props.session;
  const [shown, setShown] = createSignal<DiceShow>({ phase: "away", results: null });
  const [soundOn, setSoundOn] = createSignal(props.sound?.on() ?? true);
  const results = () => shown().results;
  const mixed = () => new Set(s.dice()).size > 1;
  const total = (): number | null => (results() === null ? null : totalOf(results()!));
  let port: DiceSoundPort | null | undefined;
  let hand!: HTMLButtonElement;
  const banner = (
    <div class="rb-dice-banner" data-dice-banner aria-hidden="true">
      <Show when={shown().phase === "rested" && results()} keyed>
        {(l) => (
          <>
            <div class="rb-dice-line">
              <For each={l}>
                {(r) => (
                  <span class="rb-dice-one">
                    <DieFace kind={r.kind} face={r.face} />
                    <Show when={mixed()}><small>{DIE_KINDS[r.kind].short}</small></Show>
                  </span>
                )}
              </For>
              <Show when={l.length > 1}><b>= {totalOf(l)}</b></Show>
            </div>
            <p>Touchez un dé pour le relancer, à côté pour ranger.</p>
          </>
        )}
      </Show>
    </div>
  ) as HTMLDivElement;
  const voice = (): DiceSoundPort | null => (port === undefined ? (port = webDiceSound(props.mount.ownerDocument.defaultView ?? window)) : port);
  const table = createDiceTable({
    mount: props.mount,
    hand: () => hand.closest(".rb-cw") ?? hand,
    banner,
    load: async () => (await props.dice3d?.()) ?? null,
    random: props.random,
    sound: () => (soundOn() ? voice() : null),
    reducedMotion: () => props.reducedMotion(),
    changed: (x) => {
      setShown(x);
      keepFocus(false);
    },
  });
  // Une autre fenêtre de dés a changé le réglage.
  const unwatch = props.sound?.onChange?.(() => setSoundOn(props.sound!.on()));
  onCleanup(() => {
    unwatch?.();
    table.dispose();
    port?.close();
  });
  if (!props.reducedMotion()) void props.dice3d?.().catch(() => null); // prête avant le premier jet

  const roll = (): void => table.roll(s.dice());
  const change = (act: () => void): void => {
    const before = s.dice();
    act();
    if (s.dice() !== before) table.clear();
    keepFocus();
  };
  /** Un bouton qui se grise perd le focus : il revient à la fenêtre, qui garde ses touches. */
  const keepFocus = (lost = true): void => {
    const root = hand.closest<HTMLElement>(".rb-cw");
    const now = props.mount.ownerDocument.activeElement;
    if ((lost && (now === null || now === props.mount.ownerDocument.body)) || (now instanceof HTMLButtonElement && now.disabled && root?.contains(now) === true)) root?.focus();
  };
  const count = (k: DieKind): number => s.dice().filter((x) => x === k).length;
  const key = (e: KeyboardEvent): boolean => {
    if (e.ctrlKey || e.metaKey || e.altKey) return false;
    if (e.key === "+" || e.key === "=" || e.code === "NumpadAdd") return change(() => s.addDie(s.currentDie())), true;
    if (e.key === "-" || e.key === "−" || e.code === "NumpadSubtract") return change(() => s.removeDie(s.currentDie())), true;
    const go = e.key === " " || e.key === "Enter";
    if (go && e.repeat && (e.target === hand || !isControl(e.target))) return true; // touche tenue : un seul jet
    if (go && !isControl(e.target)) return roll(), true;
    return false;
  };
  const rolling = (): boolean => ["waiting", "held", "rolling"].includes(shown().phase);
  const onTable = (): boolean => ["held", "rolling", "rested"].includes(shown().phase);
  const said = (): string => {
    const l = results();
    return l === null ? "" : spoken(l);
  };
  const chosen = (): string => DIE_ORDER.filter((k) => count(k) > 0).map((k) => `${count(k)} ${count(k) > 1 ? "dés" : "dé"} à ${DIE_KINDS[k].short}`).join(", ");
  const toggleSound = (): void => {
    const on = !soundOn();
    setSoundOn(on);
    props.sound?.set(on);
    // Remis pendant un jet : les chocs suivants sonnent.
    if (on && shown().phase === "rolling") voice()?.unlock();
    else port?.rest();
  };
  return (
    <ClassWindow kind="dice" title={props.rank === undefined ? "Dés" : `Dés ${props.rank}`} mount={props.mount} {...(props.arrange === undefined ? {} : { arrange: props.arrange })} start={s.place("dice")} moved={(p) => s.setPlace("dice", p)} close={props.close} key={key}>
      <div class="rb-dice-kinds" role="group" aria-label="Dés à jeter">
        <For each={DIE_ORDER}>
          {(k) => (
            <div class="rb-dice-kind" data-chosen={count(k) > 0 ? "1" : "0"}>
              <button type="button" data-dice-more={k} aria-label={`Ajouter un dé à ${DIE_KINDS[k].short}`} disabled={s.dice().length >= MAX_DICE} onClick={() => change(() => s.addDie(k))}>
                <DieFace kind={k} face={null} sides />
                <Show when={count(k) > 0}><span class="rb-dice-count" data-dice-count={k}>{count(k)}</span></Show>
              </button>
              <button type="button" data-dice-less={k} aria-label={`Retirer un dé à ${DIE_KINDS[k].short}`} disabled={count(k) === 0 || s.dice().length <= MIN_DICE} onClick={() => change(() => s.removeDie(k))}>
                <Icon name="minus" />
              </button>
            </div>
          )}
        </For>
      </div>
      <button
        type="button"
        class="rb-dice-roll"
        data-dice-roll
        ref={hand}
        onClick={roll}
        onPointerDown={(e) => table.grab(s.dice(), e)}
      >
        <span class="rb-dice-faces" data-dice-faces data-rolling={rolling() ? "1" : "0"} data-flat={shown().phase === "flat" ? "1" : "0"}>
          <For each={results() ?? s.dice().map((kind) => ({ kind, face: null }))}>{(d) => <DieFace kind={d.kind} face={d.face} />}</For>
        </span>
        <span>Jeter les dés</span>
      </button>
      <div class="rb-dice-foot">
        <span class="rb-dice-total" data-dice-total data-flat={shown().phase === "flat" ? "1" : "0"}>{total() ?? ""}</span>
        <button type="button" data-dice-place disabled={total() === null} onClick={() => { const t = total(); if (t !== null) props.place(String(t)); }}>
          Poser sur la page
        </button>
      </div>
      <div class="rb-dice-foot">
        <button type="button" data-dice-sound aria-pressed={soundOn()} onClick={toggleSound}><Icon name="volume-2" /> Son</button>
        <button type="button" data-dice-tidy disabled={!onTable()} onClick={() => { table.tidy(); keepFocus(); }}>Ranger les dés</button>
      </div>
      <p class="rb-dice-said" role="status" aria-live="polite" data-dice-said>{said()}</p>
      <p class="rb-dice-said" aria-live="polite">{chosen()}</p>
    </ClassWindow>
  );
}
