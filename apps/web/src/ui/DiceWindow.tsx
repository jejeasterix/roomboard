/**
 * Fenêtre des Dés (OH15, O13, #14) : 1 à 6 dés (2 au départ, nombre gardé pour la séance), faces à points, total en grand.
 * Le résultat est tiré avant toute animation (#13) ; le roulement ne fait que l'atteindre, aucun sous mouvement réduit.
 * « Poser sur la page » écrit le total seul (`placeText`).
 */
import { createSignal, For, Index, onCleanup, type JSX } from "solid-js";
import { rollDice, type RandomSource } from "../chance/random";
import { MAX_DICE, MIN_DICE, type ChanceSession } from "../chance/session";
import type { Box, Point } from "./island-place";
import { ClassWindow, isControl } from "./ClassWindow";
import { Icon } from "./IconButton";

export const ROLL_MS = 600;

export interface DiceWindowProps {
  readonly mount: HTMLElement;
  /** OJ7-R2 : rang montré dans la tête et lu (« Dés 2 ») quand plusieurs fenêtres de la sorte sont ouvertes. */
  readonly rank?: number;
  /** OJ7-R2 : place rangée à côté des autres fenêtres ouvertes quand la séance n'en retient aucune. */
  arrange?(self: HTMLElement, box: Box): Point;
  readonly session: ChanceSession;
  readonly random: RandomSource;
  reducedMotion(): boolean;
  place(text: string): string | null;
  close(refocus: boolean): void;
}

/** Points d'une face sur une grille de 40. */
const PIPS: Readonly<Record<number, readonly (readonly [number, number])[]>> = {
  1: [[20, 20]],
  2: [[11, 11], [29, 29]],
  3: [[11, 11], [20, 20], [29, 29]],
  4: [[11, 11], [29, 11], [11, 29], [29, 29]],
  5: [[11, 11], [29, 11], [20, 20], [11, 29], [29, 29]],
  6: [[11, 11], [29, 11], [11, 20], [29, 20], [11, 29], [29, 29]],
};

function Face(props: { value: number | null }): JSX.Element {
  return (
    <svg class="rb-die" viewBox="0 0 40 40" data-die={props.value ?? 0} aria-hidden="true">
      <rect x="1.5" y="1.5" width="37" height="37" rx="8" />
      <For each={props.value === null ? [] : PIPS[props.value] ?? []}>{([x, y]) => <circle cx={x} cy={y} r="4" />}</For>
    </svg>
  );
}

export function DiceWindow(props: DiceWindowProps): JSX.Element {
  const s = props.session;
  const [faces, setFaces] = createSignal<readonly number[] | null>(null);
  const [rolling, setRolling] = createSignal(false);
  let timer: ReturnType<typeof setTimeout> | undefined;
  onCleanup(() => clearTimeout(timer));
  const total = (): number | null => faces()?.reduce((a, b) => a + b, 0) ?? null;
  const setCount = (n: number): void => {
    s.setDiceCount(n);
    setFaces(null);
  };
  const roll = (): void => {
    setFaces(rollDice(s.diceCount(), props.random));
    clearTimeout(timer);
    if (props.reducedMotion()) return void setRolling(false);
    setRolling(true);
    timer = setTimeout(() => setRolling(false), ROLL_MS);
  };
  const key = (e: KeyboardEvent): boolean => {
    if (e.ctrlKey || e.metaKey || e.altKey) return false;
    if (e.key === "+" || e.key === "=" || e.code === "NumpadAdd") return setCount(s.diceCount() + 1), true;
    if (e.key === "-" || e.key === "−" || e.code === "NumpadSubtract") return setCount(s.diceCount() - 1), true;
    if ((e.key === " " || e.key === "Enter") && !isControl(e.target)) return roll(), true;
    return false;
  };
  return (
    <ClassWindow kind="dice" title={props.rank === undefined ? "Dés" : `Dés ${props.rank}`} mount={props.mount} {...(props.arrange === undefined ? {} : { arrange: props.arrange })} start={s.place("dice")} moved={(p) => s.setPlace("dice", p)} close={props.close} key={key}>
      <div class="rb-dice-count">
        <button type="button" data-dice-less aria-label="Un dé de moins" disabled={s.diceCount() <= MIN_DICE} onClick={() => setCount(s.diceCount() - 1)}>
          <Icon name="minus" />
        </button>
        <span class="rb-dice-n" aria-live="polite">{s.diceCount()} {s.diceCount() > 1 ? "dés" : "dé"}</span>
        <button type="button" data-dice-more aria-label="Un dé de plus" disabled={s.diceCount() >= MAX_DICE} onClick={() => setCount(s.diceCount() + 1)}>
          <Icon name="plus" />
        </button>
      </div>
      <button type="button" class="rb-dice-roll" data-dice-roll aria-label="Jeter les dés" onClick={roll}>
        <span class="rb-dice-faces" data-dice-faces data-rolling={rolling() ? "1" : "0"}>
          <Index each={Array.from({ length: s.diceCount() }, (_, i) => faces()?.[i] ?? null)}>{(v) => <Face value={v()} />}</Index>
        </span>
      </button>
      <output class="rb-dice-total" data-dice-total aria-live="polite">{total() ?? ""}</output>
      <button type="button" data-dice-place disabled={total() === null} onClick={() => { const t = total(); if (t !== null) props.place(String(t)); }}>
        Poser sur la page
      </button>
    </ClassWindow>
  );
}
