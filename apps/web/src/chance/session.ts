// OH15 (#9, #14, #19) : état de séance d'un onglet : noms déjà tirés (jamais enregistrés : rouvrir le fichier repart d'un
// tirage complet), dés choisis (OT76 : par sorte), vue du tirage, liste choisie, place de chaque fenêtre. Tenu par l'App dans une
// `WeakMap<BoardSession, ChanceSession>`. Signaux Solid : les fenêtres suivent.
import { createSignal, type Accessor } from "solid-js";
import type { Point } from "../ui/island-place";
import { bodiesOf, NUMBER_DICE, type DieId } from "./dice/kinds";
import { BONUS_MAX, type Op } from "./dice/reckon";

export type ChanceKind = "dice" | "draw";
export type DrawView = "list" | "wheel";
export const MIN_DICE = 1;
export const MAX_DICE = 6;
const START_DICE: readonly DieId[] = ["d6", "d6"];
/** Dés à nombres d'abord, puis ceux de l'enseignant dans l'ordre où il les ajoute. */
const rankOf = (id: DieId): number => (NUMBER_DICE.includes(id) ? NUMBER_DICE.indexOf(id) : NUMBER_DICE.length);
const bodies = (l: readonly DieId[]): number => l.reduce((a, id) => a + bodiesOf(id), 0);

export interface ChanceSession {
  drawn(listId: string): ReadonlySet<number>;
  markDrawn(listId: string, i: number): void;
  reset(listId: string): void;
  /** Remet à zéro les tirés de `listId` si ses noms ont changé depuis l'appel précédent (écriture, annulation). */
  follow(listId: string, names: readonly string[]): void;
  /** Dés du jet, rangés par sorte, de `MIN_DICE` à `MAX_DICE` ; le dé à cent faces compte pour deux (OT79). */
  readonly dice: Accessor<readonly DieId[]>;
  canAdd(k: DieId): boolean;
  addDie(k: DieId): void;
  removeDie(k: DieId): void;
  /** OT79 : retire du jet les dés supprimés ; le jet n'est jamais vide. */
  keepDice(exists: (k: DieId) => boolean): void;
  /** OT79 : bonus du jet, de −20 à +20, et opération choisie, gardés pour la séance. */
  readonly bonus: Accessor<number>;
  setBonus(n: number): void;
  readonly op: Accessor<Op>;
  setOp(op: Op): void;
  /** Sorte des touches « + » et « − » : la dernière touchée, ou une sorte présente. */
  readonly currentDie: Accessor<DieId>;
  readonly view: Accessor<DrawView>;
  setView(v: DrawView): void;
  /** OT88 : roue en grand sur le tableau (au départ), ou dans la fenêtre. */
  readonly bigWheel: Accessor<boolean>;
  setBigWheel(big: boolean): void;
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
  const [dice, setDice] = createSignal<readonly DieId[]>(START_DICE);
  const [currentDie, setCurrentDie] = createSignal<DieId>("d6");
  const [bonus, setBonus] = createSignal(0);
  const [op, setOp] = createSignal<Op>("+");
  const canAdd = (k: DieId): boolean => bodies(dice()) + bodiesOf(k) <= MAX_DICE;
  const [view, setView] = createSignal<DrawView>("list");
  const [bigWheel, setBigWheel] = createSignal(true);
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
    canAdd,
    addDie: (k) => {
      if (!canAdd(k)) return;
      setDice((l) => [...l, k].sort((a, b) => rankOf(a) - rankOf(b)));
      setCurrentDie(k);
    },
    removeDie: (k) => {
      const i = dice().indexOf(k);
      if (i < 0 || dice().length <= MIN_DICE) return;
      setDice((l) => l.filter((_, j) => j !== i));
      setCurrentDie(dice().includes(k) ? k : dice().at(-1)!);
    },
    keepDice: (exists) => {
      const kept = dice().filter(exists);
      if (kept.length === dice().length) return;
      setDice(kept.length === 0 ? START_DICE.slice(0, MIN_DICE) : kept);
      if (!dice().includes(currentDie())) setCurrentDie(dice().at(-1)!);
    },
    bonus,
    setBonus: (n) => setBonus(Math.min(BONUS_MAX, Math.max(-BONUS_MAX, n))),
    op,
    setOp: (o) => setOp(o),
    currentDie,
    view,
    setView: (v) => setView(v),
    bigWheel,
    setBigWheel: (big) => setBigWheel(big),
    listId,
    setListId: (id) => setListId(id),
    place: (k) => places.get(k) ?? null,
    setPlace: (k, p) => {
      places.set(k, p);
    },
  };
}
