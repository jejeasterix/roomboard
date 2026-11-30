// OH15 (#9, #14, #19) : état de séance d'un onglet : noms déjà tirés (jamais enregistrés : rouvrir le fichier repart d'un
// tirage complet), nombre de dés, vue du tirage, liste choisie, place de chaque fenêtre. Tenu par l'App dans une
// `WeakMap<BoardSession, ChanceSession>`. Signaux Solid : les fenêtres suivent.
import { createSignal, type Accessor } from "solid-js";
import type { Point } from "../ui/island-place";

export type ChanceKind = "dice" | "draw";
export type DrawView = "list" | "wheel";
export const MIN_DICE = 1;
export const MAX_DICE = 6;
export const START_DICE = 2;

export interface ChanceSession {
  drawn(listId: string): ReadonlySet<number>;
  markDrawn(listId: string, i: number): void;
  reset(listId: string): void;
  /** Remet à zéro les tirés de `listId` si ses noms ont changé depuis l'appel précédent (écriture, annulation). */
  follow(listId: string, names: readonly string[]): void;
  readonly diceCount: Accessor<number>;
  setDiceCount(n: number): void;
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
  const [diceCount, setDice] = createSignal(START_DICE);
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
    diceCount,
    setDiceCount: (n) => setDice(Math.min(MAX_DICE, Math.max(MIN_DICE, Math.round(n)))),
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
