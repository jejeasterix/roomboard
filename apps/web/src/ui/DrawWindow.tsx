/**
 * Fenêtre du Tirage au sort (OH15, O14) : listes de noms du tableau (`meta.nameLists`), écrites par `SetNameLists` à la
 * sortie du champ (même sans « change »), à Échap, à « Tirer », avant un raccourci Ctrl ou Cmd qui remonte, à la fermeture
 * et au démontage (une étape par séance d'édition, #7), jamais à chaque frappe.
 * Sans liste, « Classe » est un brouillon : rien n'est écrit avant un nom (RF2). Tirés en mémoire de l'onglet
 * (`ChanceSession`), remis à zéro dès que les noms changent, annulation comprise (#9). La valeur de la zone de texte
 * n'est pas liée à un signal (le curseur sauterait) : elle est posée par un effet, seulement hors saisie. Aucun nom hors
 * du texte de l'`output`, de la zone et de la roue (GC6).
 * OT88 (2026-12-26) : la vue Roue sort une grande roue sur le tableau ; la fenêtre tient dans l'écran, jusqu'à 540 px de haut.
 */
import { createEffect, createMemo, createRenderEffect, createSignal, For, on, onCleanup, Show, type JSX } from "solid-js";
import { MAX_NAME_LISTS, type NameList } from "../core/api";
import { fitWord } from "../chance/dice/words";
import { appendNames, namesText, parseNames } from "../chance/names";
import { drawIndex, randomInt, type RandomSource } from "../chance/random";
import type { ChanceSession } from "../chance/session";
import type { Box, Point } from "./island-place";
import type { Wheel3dLoader } from "../platform/wheel-3d";
import { ClassWindow, isControl } from "./ClassWindow";
import { NameLines, Wheel } from "./Wheel";
import type { FoldingPanel } from "./wheel-board";

export const DEFAULT_LIST_TITLE = "Classe";
export const ALL_DRAWN = "Tous les noms sont sortis";
export const CUT_NOTICE = "Liste coupée : 200 noms au plus, 80 caractères par nom.";
export const removeQuestion = (title: string): string => `Supprimer la liste « ${title} » ? Ctrl+Z la rétablit.`;
/** Combinaisons Ctrl ou Cmd que la zone garde pour elle (sélection, copie, collage, annulation de la frappe, mots,
 *  modificateur seul) : la saisie continue. Toute autre remonte (Ctrl+S, Ctrl+W…) : la liste est écrite avant. */
const TEXT_KEYS = new Set(["a", "c", "x", "v", "z", "y", "arrowleft", "arrowright", "arrowup", "arrowdown", "home", "end",
  "backspace", "delete", "control", "meta", "shift", "alt"]);

export interface DrawWindowProps {
  readonly mount: HTMLElement;
  /** OJ7-R2 : rang montré dans la tête et lu (« Tirage au sort 2 ») quand plusieurs fenêtres de la sorte sont ouvertes. */
  readonly rank?: number;
  /** OJ7-R2 : place rangée à côté des autres fenêtres ouvertes quand la séance n'en retient aucune. */
  arrange?(self: HTMLElement, box: Box): Point;
  readonly session: ChanceSession;
  readonly random: RandomSource;
  /** OT88 : roue en relief ; absente : roue plate. */
  readonly wheel3d?: Wheel3dLoader;
  /** OT88 : panneau d'options à replier si la grande roue y gagne ; absent ou null : aucun. */
  panel?(): FoldingPanel | null;
  reducedMotion(): boolean;
  lists(): readonly NameList[];
  /** `SetNameLists` par `engine.run` ; vrai si la commande est passée. */
  write(lists: readonly NameList[]): boolean;
  confirm(message: string): Promise<boolean>;
  close(refocus: boolean): void;
}

export function DrawWindow(props: DrawWindowProps): JSX.Element {
  const s = props.session;
  const newId = (taken: readonly NameList[]): string => {
    const base = `l${randomInt(2 ** 32, props.random).toString(36)}`;
    let id = base;
    for (let k = 2; taken.some((l) => l.id === id); k++) id = `${base}-${k}`;
    return id;
  };
  const draft: NameList = { id: newId(props.lists()), title: DEFAULT_LIST_TITLE, names: [] };
  const current = createMemo((): NameList => {
    const ls = props.lists();
    return ls.find((l) => l.id === s.listId()) ?? ls[0] ?? draft;
  });
  const stored = (): boolean => props.lists().some((l) => l.id === current().id);
  const [editing, setEditing] = createSignal<string | null>(null);
  const [unique, setUnique] = createSignal(true);
  const [result, setResult] = createSignal<string | null>(null);
  const [cut, setCut] = createSignal(false);
  let area!: HTMLTextAreaElement;
  // Avant les effets : la roue, refaite par l'un d'eux, lit un réservoir déjà remis à zéro.
  createRenderEffect(() => s.follow(current().id, current().names));
  /** Vue Liste : nom tiré, en px. 64 px sur deux lignes si l'écran a la hauteur ; plus petit plutôt que de cacher un bouton. Largeur : celle
   *  de la fenêtre moins 5 %, car la police de la machine peut être plus large que l'estimation. */
  const fitted = createMemo(() => fitWord(result() ?? "", props.mount.clientWidth > 900 ? 354 : 318, props.mount.clientHeight >= 700 ? 144 : 80, 64));
  const wheel = (): boolean => s.view() === "wheel";
  // Aucun nom, aucune roue : la zone des noms revient.
  createEffect(() => { if (wheel() && current().names.length === 0) s.setView("list"); });
  createEffect(() => {
    const t = namesText(current().names);
    if (editing() === null && area.value !== t) area.value = t;
  });
  const pool = (): number[] => {
    const c = current();
    const d = s.drawn(c.id);
    return c.names.map((_, i) => i).filter((i) => !unique() || !d.has(i));
  };
  /** OT36 (C22) : noms tels que tapés, avant d'être écrits ; une liste changée repart de zéro (comme `follow`). */
  const typed = createMemo(() => {
    const t = editing();
    if (t === null) return null;
    const names = parseNames(t).names;
    return names.join("\n") === current().names.join("\n") ? null : names;
  });
  const left = (): number => typed()?.length ?? pool().length;
  const done = (): boolean => unique() && typed() === null && current().names.length > 0 && pool().length === 0;
  const save = (names: readonly string[]): void => {
    const c = current();
    if (names.length === c.names.length && names.every((n, i) => n === c.names[i])) return;
    const ls = props.lists();
    const next = stored() ? ls.map((l) => (l.id === c.id ? { ...l, names: [...names] } : l)) : [...ls, { ...c, names: [...names] }];
    if (props.write(next)) {
      s.setListId(c.id);
      setResult(null);
    }
  };
  const commit = (): void => {
    const t = editing();
    if (t === null) return;
    const r = parseNames(t);
    setCut(r.cut);
    save(r.names); // écrit avant de quitter la saisie : la zone n'est réécrite qu'une fois, avec les noms gardés
    setEditing(null);
  };
  const picked = (i: number): void => {
    const c = current();
    if (unique()) s.markDrawn(c.id, i);
    setResult(c.names[i] ?? null);
  };
  let resetWheel: () => void = () => undefined;
  let fit: () => void = () => undefined;
  createEffect(on(() => [wheel(), s.bigWheel(), done(), cut(), props.lists().length, result()], () => fit(), { defer: true }));
  let spin: (() => void) | null = null; // posé par la Roue (T7) ; `draw` le prend seulement en vue Roue
  const draw = (): void => {
    commit();
    if (pool().length === 0) return;
    if (wheel() && spin !== null) return spin();
    picked(drawIndex(pool(), props.random));
  };
  const again = (): void => {
    s.reset(current().id);
    setResult(null);
    if (wheel()) resetWheel();
  };
  const paste = (text: string): void => {
    commit();
    const r = appendNames(current().names, text);
    setCut(r.cut);
    save(r.names);
  };
  const addList = (): void => {
    commit();
    const base = stored() ? props.lists() : [...props.lists(), current()];
    if (base.length >= MAX_NAME_LISTS) return;
    const l: NameList = { id: newId(base), title: `Liste ${base.length + 1}`, names: [] };
    if (props.write([...base, l])) {
      s.setListId(l.id);
      setResult(null);
      area.focus();
    }
  };
  const removeList = (): void => {
    commit();
    const c = current();
    if (!stored()) return;
    void props.confirm(removeQuestion(c.title)).then((ok) => {
      if (!ok) return;
      const rest = props.lists().filter((l) => l.id !== c.id);
      if (props.write(rest)) {
        s.setListId(rest[0]?.id ?? null);
        setResult(null);
      }
    });
  };
  const key = (e: KeyboardEvent): boolean => {
    if (e.target === area) {
      if (e.key === "Escape") {
        commit();
        area.closest<HTMLElement>("[data-class-window]")?.focus();
        return true;
      }
      if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) return draw(), true;
      if ((e.ctrlKey || e.metaKey) && !TEXT_KEYS.has(e.key.toLowerCase())) commit();
      return false;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return false;
    if ((e.key === "Enter" || e.key === " ") && !isControl(e.target)) return draw(), true;
    return false;
  };
  const close = (r: boolean): void => {
    commit();
    props.close(r);
  };
  onCleanup(commit); // démontage (changement d'onglet, annotation) : la saisie en cours n'est pas perdue
  return (
    <ClassWindow kind="draw" title={props.rank === undefined ? "Tirage au sort" : `Tirage au sort ${props.rank}`} mount={props.mount} {...(props.arrange === undefined ? {} : { arrange: props.arrange })} start={s.place("draw")} moved={(p) => s.setPlace("draw", p)}
      close={close} key={key} paste={paste} bindFit={(f) => { fit = f; }} initialFocus={() => (current().names.length === 0 ? area : null)}>
      <div class="rb-draw-top">
        <Show when={props.lists().length >= 2}>
          <select class="rb-draw-list" data-draw-list aria-label="Liste" value={current().id}
            onChange={(e) => { commit(); s.setListId(e.currentTarget.value); setResult(null); }}>
            <For each={props.lists()}>{(l) => <option value={l.id} selected={l.id === current().id}>{l.title}</option>}</For>
          </select>
        </Show>
        <button type="button" data-draw-view disabled={!wheel() && (typed() ?? current().names).length === 0}
          onClick={() => { commit(); s.setView(wheel() ? "list" : "wheel"); }}>
          {wheel() ? "Liste" : "Roue"}
        </button>
        <Show when={wheel()}>
          <button type="button" data-draw-big onClick={() => s.setBigWheel(!s.bigWheel())}>{s.bigWheel() ? "Dans la fenêtre" : "Sur le tableau"}</button>
        </Show>
      </div>
      <Show when={wheel()}>
        <Wheel listId={current().id} names={current().names} pool={pool()} random={props.random} reducedMotion={props.reducedMotion} {...(props.wheel3d === undefined ? {} : { load: props.wheel3d })}
          result={result()} board={{ mount: props.mount, get big() { return s.bigWheel(); }, put: s.setBigWheel, panel: () => props.panel?.() ?? null }}
          started={() => setResult(null)} spun={picked} bind={(f, r) => { spin = f; resetWheel = r; }} />
      </Show>
      {/* Zone gardée montée, cachée en vue Roue : `area` et sa valeur restent. */}
      <textarea ref={area} class="rb-draw-names" data-draw-names aria-label="Noms, un par ligne" rows={6} spellcheck={false}
        hidden={wheel()} onInput={(e) => setEditing(e.currentTarget.value)} onChange={commit} onBlur={commit} />
      <Show when={cut()}><p class="rb-draw-note" data-draw-cut>{CUT_NOTICE}</p></Show>
      <div class="rb-draw-rules">
        <label class="rb-draw-unique">
          <input type="checkbox" data-draw-unique checked={unique()} onChange={(e) => setUnique(e.currentTarget.checked)} />
          Ne pas tirer deux fois le même
        </label>
        <Show when={done()} fallback={<p class="rb-draw-left">Restants : <span data-draw-count>{left()}</span></p>}>
          <p class="rb-draw-note" data-draw-done>{ALL_DRAWN}</p>
        </Show>
      </div>
      {/* En vue Roue, le nom est écrit sur la roue ; il reste lu ici. */}
      <output class="rb-draw-result" data-draw-result data-on-wheel={wheel() ? "1" : undefined} aria-live="polite" aria-atomic="true"
        style={{ "font-size": `${fitted().size.toFixed(1)}px` }}><NameLines lines={fitted().lines} /></output>
      <div class="rb-draw-actions">
        <button type="button" class="rb-draw-go" data-draw-go disabled={left() === 0} onClick={draw}>Tirer</button>
        <Show when={done()}><button type="button" class="rb-draw-again" data-draw-again onClick={again}>Recommencer</button></Show>
        <button type="button" data-draw-new disabled={props.lists().length >= MAX_NAME_LISTS} onClick={addList}>Nouvelle liste</button>
        <button type="button" class="rb-draw-remove" data-draw-remove disabled={!stored()} onClick={removeList}>Supprimer la liste</button>
      </div>
    </ClassWindow>
  );
}
