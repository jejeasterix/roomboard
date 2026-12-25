// OH15 (#9, #14, #19) : état de séance d'un onglet : noms déjà tirés (jamais enregistrés : rouvrir le fichier repart d'un
// tirage complet), dés choisis (OT76 : par sorte), vue du tirage, liste choisie, place de chaque fenêtre. Tenu par l'App dans une
// `WeakMap<BoardSession, ChanceSession>`. Signaux Solid : les fenêtres suivent.
import { createSignal, type Accessor } from "solid-js";
import type { Point } from "../ui/island-place";
import { DIE_ORDER, type DieKind } from "./dice/kinds";

export type ChanceKind = "dice" | "draw";
export type DrawView = "list" | "wheel";
export const MIN_DICE = 1;
export const MAX_DICE = 6;
const START_DICE: readonly DieKind[] = ["d6", "d6"];

export interface ChanceSession {
  drawn(listId: string): ReadonlySet<number>;
  markDrawn(listId: string, i: number): void;
  reset(listId: string): void;
  /** Remet à zéro les tirés de `listId` si ses noms ont changé depuis l'appel précédent (écriture, annulation). */
  follow(listId: string, names: readonly string[]): void;
  /** Dés du jet, rangés par sorte, de `MIN_DICE` à `MAX_DICE`. */
  readonly dice: Accessor<readonly DieKind[]>;
  addDie(k: DieKind): void;
  removeDie(k: DieKind): void;
  /** Sorte des touches « + » et « − » : la dernière touchée, ou une sorte présente. */
  readonly currentDie: Accessor<DieKind>;
  readonly view: Accessor<DrawView>;
  setView(v: DrawView): void;
  readonly listId: Accessor<string | null>;
  setListId(id: string | null): void;
  place(kind: ChanceKind): Point | null;
  setPlace(kind: ChanceKind, p: Point): void;
}

const EMPTY: ReadonlySet<number> = new Set();

export function createChanceSession(): ChanceSession {
  const [drawnMap, setDrawnMap] = createSignal<ReadonlyMap<string, ReadonlySet<number>>>(new Map());
  const seen = new Map<string, string>();
  const places = new Map<ChanceKind, Point>();
  const [dice, setDice] = createSignal<readonly DieKind[]>(START_DICE);
  const [currentDie, setCurrentDie] = createSignal<DieKind>("d6");
  const [view, setView] = createSignal<DrawView>("list");
  const [listId, setListId] = createSignal<string | null>(null);
  const put = (id: string, s: ReadonlySet<number>): void => {
    setDrawnMap((m) => new Map(m).set(id, s));
  };
  return {
    drawn: (id) => drawnMap().get(id) ?? EMPTY,
    markDrawn: (id, i) => put(id, new Set([...(drawnMap().get(id) ?? EMPTY), i])),
    reset: (id) => put(id, EMPTY),
    follow: (id, names) => {
      const key = names.join("\n");
      if (seen.has(id) && seen.get(id) !== key) put(id, EMPTY);
      seen.set(id, key);
    },
    dice,
    addDie: (k) => {
      if (dice().length >= MAX_DICE) return;
      setDice((l) => [...l, k].sort((a, b) => DIE_ORDER.indexOf(a) - DIE_ORDER.indexOf(b)));
      setCurrentDie(k);
    },
    removeDie: (k) => {
      const i = dice().indexOf(k);
      if (i < 0 || dice().length <= MIN_DICE) return;
      setDice((l) => l.filter((_, j) => j !== i));
      setCurrentDie(dice().includes(k) ? k : dice().at(-1)!);
    },
    currentDie,
    view,
    setView: (v) => setView(v),
    listId,
    setListId: (id) => setListId(id),
    place: (k) => places.get(k) ?? null,
    setPlace: (k, p) => {
      places.set(k, p);
    },
  };
}
