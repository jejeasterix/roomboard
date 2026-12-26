/**
 * Fenêtre des Dés (OH15, O13, #14 ; refaite le 2026-12-25, OT76) : on compose le jet par sortes (1 à 6 dés, deux à six faces au
 * départ, gardé pour la séance), on jette ; les dés roulent en 3D sur le tableau (`dice-table.ts`). Les valeurs sont tirées
 * avant (#13) et montrées ici, au bandeau et au lecteur d'écran, seulement à l'arrêt du dernier dé. Sans 3D ou sous mouvement
 * réduit : tout de suite, dés à plat.
 * OT79 (2026-12-26) : dé à cent faces, dés de l'enseignant (`MyDicePanel.tsx`), une opération pour tout le jet, un bonus. Le total
 * n'est plus montré seul (renverse OT76, point 5) : la fenêtre et le bandeau posent la question (« 4 × 3 = ? »), et « Donner le
 * résultat » écrit le calcul entier sur la page (remplace « Poser sur la page »).
 */
import { createEffect, createMemo, createSignal, For, onCleanup, Show, type JSX } from "solid-js";
import type { MyDice } from "../app/my-dice";
import { DICE, DIE_KINDS, diceOf, faceOf, hundred, HUNDRED, NUMBER_DICE, resultText, valueOf, type Die, type DieId, type DieKind, type DieResult } from "../chance/dice/kinds";
import { BONUS_MAX, bonusText, OPS, opProblem, reckon, spokenReckoning, usableOp, type Op, type Reckoning } from "../chance/dice/reckon";
import type { ResultPart, TakenRect } from "../chance/place";
import type { RandomSource } from "../chance/random";
import { MIN_DICE, type ChanceSession } from "../chance/session";
import type { Dice3dLoader } from "../platform/dice-3d";
import { webDiceSound, type DiceSoundPort } from "../platform/dice-sound";
import { createDiceTable, type DiceShow } from "./dice-table";
import { DieFace } from "./DieFace";
import type { Box, Point } from "./island-place";
import { ClassWindow, isControl } from "./ClassWindow";
import { Icon } from "./IconButton";
import { MyDicePanel, type FaceSources } from "./MyDicePanel";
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
  /** OT79 : dés de l'enseignant, et d'où viennent leurs images ; absents : pas de « Mes dés ». */
  readonly mine?: { readonly dice: MyDice; readonly sources: FaceSources };
  reducedMotion(): boolean;
  /** OT79 : écrit le calcul, puis les mots et les images, hors des dés posés ; rend les objets écrits. */
  give(calc: string | null, parts: readonly ResultPart[], taken: readonly TakenRect[]): Promise<readonly string[] | null>;
  /** OT79 : un de ces objets est-il sur la page montrée ? */
  onPage(ids: readonly string[]): boolean;
  /** Avis court ; `undo` : bouton « Annuler ». */
  notify(text: string, undo?: () => void): void;
  close(refocus: boolean): void;
}

/** « Dé à 6 faces : 3. Dé à cent faces : 47. » : les valeurs, jamais la réponse. */
export const spoken = (results: readonly DieResult[]): string => results.map((r) => `${r.die.label} : ${resultText(r)}.`).join(" ");

/** OU10 : ce que fait un toucher quand les dés sont posés ; le bandeau le montre, le lecteur d'écran le dit. Un mot sur deux s'en va
 *  dans la plus petite taille du bandeau (« Touchez pour relancer »). */
const TIP = ["Touchez", " un dé", " pour", " le", " relancer"] as const;
const TIP_MORE = ", à côté pour ranger";

const numbered = (l: readonly DieResult[]): DieResult[] => l.filter((r) => r.die.numeric);
const drawnOnes = (l: readonly DieResult[]): DieResult[] => l.filter((r) => !r.die.numeric);
const isMine = (id: DieId): boolean => !NUMBER_DICE.includes(id);
const kindName = (d: Die): string => (isMine(d.id) ? `« ${d.label} »` : d.id === HUNDRED ? "à cent faces" : `à ${DIE_KINDS[d.id as DieKind].short}`);

/** « 4 × 3 + 3 = ? », le bonus à part ; `told` : la réponse à la place du point d'interrogation. */
function Calc(props: { readonly r: Reckoning; readonly told: boolean }): JSX.Element {
  // Réponse à reste : elle ne commence pas comme la question.
  const tail = (): string | null => {
    const start = props.r.question.replace(/ = \?$/, "");
    const full = props.told ? props.r.answer : props.r.question;
    return full.startsWith(start) ? full.slice(start.length) : null;
  };
  return (
    <Show when={tail() !== null} fallback={props.r.answer}>
      {props.r.dice}
      <Show when={props.r.bonus !== 0}> <span class="rb-dice-plus">{bonusText(props.r.bonus)}</span></Show>
      {tail()}
    </Show>
  );
}

/** Mots et images sortis, en grand, hors des dés. */
function Drawings(props: { readonly l: readonly DieResult[] }): JSX.Element {
  return (
    <div class="rb-dice-outs" data-dice-outs>
      <For each={props.l}>
        {(r) => {
          const { mark } = faceOf(r);
          return mark.type === "image" ? <img src={mark.picture.url} alt={mark.picture.name} style={{ "aspect-ratio": `${mark.picture.w} / ${mark.picture.h}` }} /> : <b>{resultText(r)}</b>;
        }}
      </For>
    </div>
  );
}

export function DiceWindow(props: DiceWindowProps): JSX.Element {
  const s = props.session;
  const mine = props.mine?.dice;
  const [shown, setShown] = createSignal<DiceShow>({ phase: "away", results: null });
  const [soundOn, setSoundOn] = createSignal(props.sound?.on() ?? true);
  const [view, setView] = createSignal<"roll" | "mine">("roll");
  const [why, setWhy] = createSignal("");
  const [mineRead, setMineRead] = createSignal(0);
  const results = () => shown().results;
  const mineOf = (id: DieId): Die | undefined => mine?.get(id);
  const dice = createMemo<readonly Die[]>(() => (mineRead(), diceOf(s.dice(), mineOf)), [], { equals: (a, b) => a.length === b.length && a.every((d, i) => d === b[i]) });
  const reckonOf = (l: readonly DieResult[]): Reckoning | null => reckon(numbered(l).map((r) => valueOf(r)!), s.op(), s.bonus());
  const reckoning = createMemo(() => (results() === null ? null : reckonOf(results()!)));
  /** Nombres du jet montré, sinon des dés choisis. */
  const numbers = (): number => (results()?.map((r) => r.die) ?? dice()).filter((d) => d.numeric).length;

  /** Calculs de ce jet déjà donnés, et ce qu'ils ont écrit ; vidé quand un dé repart. */
  const [given, setGiven] = createSignal<ReadonlyMap<string, readonly string[]>>(new Map());
  const calcKey = (): string => reckoning()?.answer ?? "";
  const told = (): boolean => results() !== null && given().has(calcKey());

  let port: DiceSoundPort | null | undefined;
  let hand!: HTMLButtonElement;
  let fit: () => void = () => undefined;
  const root = (): HTMLElement | null => hand.closest<HTMLElement>(".rb-cw");

  /** Bandeau mesuré avant le jet, caché. */
  const [sketch, setSketch] = createSignal<readonly DieResult[] | null>(null);
  const inBanner = () => sketch() ?? (shown().phase === "rested" && !told() ? results() : null);
  const banner = (
    <div class="rb-dice-banner" data-dice-banner data-empty={inBanner() === null ? "1" : "0"} aria-hidden="true">
      <Show when={inBanner()} keyed>
        {(l) => {
          const nums = numbered(l);
          const r = createMemo(() => reckonOf(l));
          const mixed = new Set(l.map((x) => x.die.id)).size > 1;
          return (
            <>
              <Show when={r()} keyed>
                {(k) => (
                  <>
                    <div class="rb-dice-line">
                      <For each={k.order}>
                        {(at, i) => (
                          <>
                            <Show when={i() > 0}><b>{k.op}</b></Show>
                            <span class="rb-dice-one">
                              <DieFace die={nums[at]!.die} faces={nums[at]!.faces} />
                              <Show when={mixed}><small>{nums[at]!.die.short}</small></Show>
                            </span>
                          </>
                        )}
                      </For>
                      <Show when={k.bonus !== 0}><b class="rb-dice-plus">{bonusText(k.bonus)}</b></Show>
                      <Show when={k.hidden}><b>= ?</b></Show>
                    </div>
                    <b class="rb-dice-text"><Calc r={k} told={false} /></b>
                  </>
                )}
              </Show>
              <Show when={nums.length < l.length}><Drawings l={drawnOnes(l)} /></Show>
              <p class="rb-dice-tip" data-dice-tip><Icon name="pointer-finger" /><span><strong><For each={TIP}>{(t, i) => <span class={i() % 2 === 1 ? "rb-dice-tip-long" : undefined}>{t}</span>}</For></strong><span class="rb-dice-tip-more">{TIP_MORE}</span></span></p>
            </>
          );
        }}
      </Show>
    </div>
  ) as HTMLDivElement;
  const voice = (): DiceSoundPort | null => (port === undefined ? (port = webDiceSound(props.mount.ownerDocument.defaultView ?? window)) : port);
  const table = createDiceTable({
    mount: props.mount,
    hand: () => root() ?? hand,
    banner,
    sketch: (l) => void setSketch(l),
    load: async () => (await props.dice3d?.()) ?? null,
    random: props.random,
    sound: () => (soundOn() ? voice() : null),
    reducedMotion: () => props.reducedMotion(),
    changed: (x) => {
      if (x.results === null) setGiven(new Map());
      setShown(x);
      keepFocus(false);
    },
  });
  // Une autre fenêtre de dés a changé le réglage.
  const unwatch = props.sound?.onChange?.(() => setSoundOn(props.sound!.on()));
  // Un dé de l'enseignant modifié ou supprimé, ici, dans une autre fenêtre ou pendant que cet onglet du tableau était caché : les
  // dés posés, qui portent l'ancien dessin, se rangent ; le résultat montré reste, et peut encore être donné.
  const followMine = (): void => {
    if (mine?.loaded() !== true) return;
    const before = dice();
    s.keepDice((id) => !isMine(id) || mine.get(id) !== undefined);
    setMineRead((n) => n + 1);
    if (dice() !== before) table.tidy();
  };
  followMine();
  const unwatchMine = mine?.onChange(followMine);
  onCleanup(() => {
    unwatch?.();
    unwatchMine?.();
    table.dispose();
    port?.close();
  });
  if (!props.reducedMotion()) void props.dice3d?.().catch(() => null); // prête avant le premier jet
  // Images lues dès que le dé est choisi : on peut le lancer du doigt.
  createEffect(() => {
    for (const d of dice()) for (const p of d.parts) for (const f of p.faces) if (f.mark.type === "image") void f.mark.picture.ready();
  });
  // L'opération, le bonus ou la réponse changent la taille du bandeau et de la fenêtre.
  createEffect(() => {
    void [calcKey(), told(), view(), dice().length, why(), shown().phase];
    table.refit();
    fit();
  });

  const roll = (): void => table.roll(dice());
  const change = (act: () => void): void => {
    const before = s.dice();
    act();
    if (s.dice() !== before) {
      table.clear();
      setWhy("");
    }
    keepFocus();
  };
  /** Un bouton qui se grise perd le focus : il revient à la fenêtre, qui garde ses touches. */
  const keepFocus = (lost = true): void => {
    const now = props.mount.ownerDocument.activeElement;
    if ((lost && (now === null || now === props.mount.ownerDocument.body)) || (now instanceof HTMLButtonElement && now.disabled && root()?.contains(now) === true)) root()?.focus();
  };
  const count = (k: DieId): number => s.dice().filter((x) => x === k).length;
  /** Cases de choix : les dés à nombres, puis les dés de l'enseignant qui sont dans le jet. */
  const cases = createMemo<readonly Die[]>(() => [...NUMBER_DICE.map((k) => (k === HUNDRED ? hundred(0) : DICE[k as DieKind])), ...new Set(dice().filter((d) => isMine(d.id)))]);

  const choose = (op: Op): void => {
    const problem = opProblem(op, numbers());
    setWhy(problem ?? "");
    if (problem === null) s.setOp(op);
  };
  const stepBonus = (by: number): void => {
    if (reckoning()?.bonusOff === true) return void setWhy("La division a un reste : le bonus ne sert pas ici.");
    setWhy("");
    s.setBonus(s.bonus() + by);
  };

  let writing = false;
  const give = async (): Promise<void> => {
    const l = results();
    if (l === null || writing) return;
    const key = calcKey();
    const old = given().get(key);
    if (old !== undefined && props.onPage(old)) return;
    writing = true;
    try {
      const parts = drawnOnes(l).map((r): ResultPart => {
        const { mark } = faceOf(r);
        return mark.type === "image" ? { type: "image", picture: mark.picture } : { type: "text", text: resultText(r) };
      });
      const ids = await props.give(reckoning()?.answer ?? null, parts, table.taken()).catch(() => null);
      if (ids === null) props.notify("Le résultat n'a pas pu être posé sur la page.");
      else if (results() === l) setGiven((m) => new Map(m).set(key, [...(m.get(key) ?? []), ...ids]));
    } finally {
      writing = false;
    }
  };

  const key = (e: KeyboardEvent): boolean => {
    if (e.ctrlKey || e.metaKey || e.altKey) return false;
    if (view() === "mine") {
      if (e.key === "Escape") return back.act(), true;
      return (e.key === " " || e.key === "Enter") && !isControl(e.target);
    }
    if (e.key === "+" || e.key === "=" || e.code === "NumpadAdd") return change(() => s.addDie(s.currentDie())), true;
    if (e.key === "-" || e.key === "−" || e.code === "NumpadSubtract") return change(() => s.removeDie(s.currentDie())), true;
    const go = e.key === " " || e.key === "Enter";
    if (go && e.repeat && (e.target === hand || !isControl(e.target))) return true; // touche tenue : un seul jet
    if (go && !isControl(e.target)) return roll(), true;
    return false;
  };
  /** Retour d'un cran, donné par `MyDicePanel` : liste, puis jet. */
  const back = { act: (): void => leaveMine(), busy: (): boolean => false };
  const openMine = (): void => {
    setWhy("");
    setView("mine");
  };
  const leaveMine = (): void => {
    setView("roll");
    root()?.querySelector<HTMLElement>("[data-dice-mine]")?.focus();
  };
  const rolling = (): boolean => ["waiting", "held", "rolling"].includes(shown().phase);
  const onTable = (): boolean => ["held", "rolling", "rested"].includes(shown().phase);
  const isFlat = (): "1" | "0" => (shown().phase === "flat" ? "1" : "0");
  const said = (): string => {
    const l = results();
    if (l === null) return "";
    return !told() ? spoken(l) : reckoning() === null ? "C'est sur la page." : `Résultat : ${spokenReckoning(reckoning()!.answer)}. C'est sur la page.`;
  };
  const chosen = (): string => {
    const l = [...new Set(s.dice())].flatMap((id) => dice().find((d) => d.id === id) ?? []);
    return l.map((d) => `${count(d.id)} ${count(d.id) > 1 ? "dés" : "dé"} ${kindName(d)}`).join(", ");
  };
  const toggleSound = (): void => {
    const on = !soundOn();
    setSoundOn(on);
    props.sound?.set(on);
    // Remis pendant un jet : les chocs suivants sonnent.
    if (on && shown().phase === "rolling") voice()?.unlock();
    else port?.rest();
  };
  return (
    <ClassWindow
      kind="dice"
      title={props.rank === undefined ? "Dés" : `Dés ${props.rank}`}
      mount={props.mount}
      {...(props.arrange === undefined ? {} : { arrange: props.arrange })}
      start={s.place("dice")}
      moved={(p) => s.setPlace("dice", p)}
      close={(r) => (view() === "mine" && back.busy() ? back.act() : props.close(r))}
      key={key}
      bindFit={(f) => { fit = f; }}
    >
      <div class="rb-dice-view" hidden={view() !== "roll"}>
        <div class="rb-dice-kinds" role="group" aria-label="Dés à jeter">
          <For each={cases()}>
            {(d) => (
              <div class="rb-dice-kind" data-chosen={count(d.id) > 0 ? "1" : "0"}>
                <button type="button" data-dice-more={d.id} aria-label={`Ajouter un dé ${kindName(d)}`} disabled={!s.canAdd(d.id)} onClick={() => change(() => s.addDie(d.id))}>
                  <DieFace die={d} faces={null} sides />
                  <Show when={count(d.id) > 0}><span class="rb-dice-count" data-dice-count={d.id}>{count(d.id)}</span></Show>
                </button>
                <button type="button" data-dice-less={d.id} aria-label={`Retirer un dé ${kindName(d)}`} disabled={count(d.id) === 0 || s.dice().length <= MIN_DICE} onClick={() => change(() => s.removeDie(d.id))}>
                  <Icon name="minus" />
                </button>
              </div>
            )}
          </For>
        </div>
        <Show when={numbers() > 0}>
          <div class="rb-dice-rules">
            <div class="rb-dice-ops" role="group" aria-label="Opération entre les dés">
              <For each={OPS}>
                {({ op, label }) => (
                  <button type="button" data-dice-op={op} aria-label={label} aria-pressed={usableOp(s.op(), numbers()) === op} aria-disabled={opProblem(op, numbers()) !== null} title={opProblem(op, numbers()) ?? label} onClick={() => choose(op)}>{op}</button>
                )}
              </For>
            </div>
            <div class="rb-dice-bonus" role="group" aria-label="Bonus" data-off={reckoning()?.bonusOff === true ? "1" : "0"}>
              <span aria-hidden="true">Bonus</span>
              <button type="button" data-dice-bonus="-1" aria-label="Bonus : un de moins" aria-disabled={reckoning()?.bonusOff === true || s.bonus() <= -BONUS_MAX} onClick={() => stepBonus(-1)}><Icon name="minus" /></button>
              <output data-dice-bonus-value aria-live="polite">{s.bonus() === 0 ? "0" : bonusText(s.bonus())}</output>
              <button type="button" data-dice-bonus="1" aria-label="Bonus : un de plus" aria-disabled={reckoning()?.bonusOff === true || s.bonus() >= BONUS_MAX} onClick={() => stepBonus(1)}><Icon name="plus" /></button>
            </div>
          </div>
        </Show>
        <Show when={why() !== ""}><p class="rb-dice-why" role="status" data-dice-why>{why()}</p></Show>
        <button
          type="button"
          class="rb-dice-roll"
          data-dice-roll
          ref={hand}
          onClick={roll}
          onPointerDown={(e) => table.grab(dice(), e)}
        >
          <span class="rb-dice-faces" data-dice-faces data-rolling={rolling() ? "1" : "0"} data-flat={isFlat()}>
            <For each={results() ?? dice().map((die) => ({ die, faces: null }))}>{(d) => <DieFace die={d.die} faces={d.faces} />}</For>
          </span>
          <span>Jeter les dés</span>
        </button>
        <Show when={results() !== null && drawnOnes(results()!).length > 0 && shown().phase !== "rested"}><Drawings l={drawnOnes(results()!)} /></Show>
        <div class="rb-dice-answer">
          <Show when={numbers() > 0}>
            <div class="rb-dice-calc" data-dice-calc data-flat={isFlat()}>
              <Show when={reckoning()} keyed>{(r) => <span><Calc r={r} told={told()} /></span>}</Show>
            </div>
          </Show>
          <button type="button" class="rb-dice-give" data-dice-give disabled={results() === null} onClick={() => void give()}>
            {numbers() > 0 ? "Donner le résultat" : "Poser sur la page"}
          </button>
        </div>
        <div class="rb-dice-foot">
          <button type="button" data-dice-sound aria-pressed={soundOn()} onClick={toggleSound}><Icon name="volume-2" /> Son</button>
          <Show when={mine !== undefined}><button type="button" data-dice-mine onClick={openMine}>Mes dés</button></Show>
          <button type="button" data-dice-tidy aria-label="Ranger les dés" disabled={!onTable()} onClick={() => { table.tidy(); keepFocus(); }}>Ranger</button>
        </div>
        <p class="rb-dice-said" role="status" aria-live="polite" data-dice-said>{said()}</p>
        <p class="rb-dice-said" aria-live="polite" data-dice-tip-said>{shown().phase === "rested" && !told() ? `${TIP.join("")}${TIP_MORE}.` : ""}</p>
        <p class="rb-dice-said" aria-live="polite">{chosen()}</p>
      </div>
      <Show when={view() === "mine" ? props.mine : undefined}>
        {(m) => (
          <MyDicePanel
            dice={m().dice}
            sources={m().sources}
            canAdd={(id) => s.canAdd(id)}
            add={(id) => {
              change(() => s.addDie(id));
              leaveMine();
            }}
            notify={(text, undo) => props.notify(text, undo)}
            leave={leaveMine}
            back={back}
            resized={() => fit()}
          />
        )}
      </Show>
    </ClassWindow>
  );
}
