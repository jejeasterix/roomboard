// OH45 (DA-6) : magasin des instruments d'un onglet. En mémoire seulement : la place d'un instrument n'est écrite
// nulle part (ni document, ni stockage) ; seuls les réglages vont sur le poste (`savePrefs`). Chaque pose, geste fini,
// réglage et « Ranger » est une étape hors document du moteur (`pushSideStep`). Ni DOM ni moteur complet.
import type { Engine } from "../engine/engine";
import { defOf } from "./kinds";
import type { Instrument, InstrumentKind, InstrumentPrefs, InstrumentScale, Pt } from "./model";

export interface InstrumentStore {
  all(): readonly Instrument[];
  onPage(page: string): readonly Instrument[];
  get(id: string): Instrument | null;
  /** Une étape ; l'instrument posé est choisi et devient `lastPosed()`. */
  /** `fit` : place finale de l'instrument neuf (OT36 : entier à l'écran). */
  pose(kind: InstrumentKind, page: string, at: Pt, scale: InstrumentScale, fit?: (made: Instrument) => Instrument): Instrument;
  /** Pendant un geste : sans étape. */
  update(id: string, next: Instrument): void;
  /** Fin d'un geste : une étape de `before` à l'état courant, aucune s'il n'a pas changé. */
  settle(id: string, before: Instrument): void;
  /** Un appui de touche ou un réglage : `update` puis `settle`. */
  apply(id: string, next: Instrument): void;
  /** « Ranger » : une étape ; Annuler le remet à son rang. */
  remove(id: string): void;
  chosen(): string | null;
  choose(id: string | null): void;
  lastPosed(): string | null;
  prefs(): InstrumentPrefs;
  setPrefs(p: Partial<InstrumentPrefs>): void;
  subscribe(cb: () => void): () => void;
}
export interface InstrumentStoreDeps {
  readonly engine: Pick<Engine, "pushSideStep">;
  readonly prefs: InstrumentPrefs;
  savePrefs(p: InstrumentPrefs): void;
  newId?(): string;
}

const same = (a: Instrument, b: Instrument): boolean => (Object.keys(a) as (keyof Instrument)[]).every((k) => a[k] === b[k]);

export function createInstrumentStore(deps: InstrumentStoreDeps): InstrumentStore {
  let list: Instrument[] = [];
  let chosen: string | null = null;
  let last: string | null = null;
  let prefs = deps.prefs;
  let counter = 0;
  const newId = deps.newId ?? ((): string => `instrument-${Date.now().toString(36)}-${++counter}`);
  const listeners = new Set<() => void>();
  const notify = (): void => {
    for (const cb of [...listeners]) cb();
  };
  const find = (id: string): Instrument | null => list.find((i) => i.id === id) ?? null;
  const put = (id: string, next: Instrument): void => {
    list = list.map((i) => (i.id === id ? next : i));
  };
  const take = (id: string): void => {
    list = list.filter((i) => i.id !== id);
    if (chosen === id) chosen = null;
    if (last === id) last = null;
  };
  const insertAt = (index: number, i: Instrument): void => {
    list = [...list.slice(0, index), i, ...list.slice(index)];
  };

  function settle(id: string, before: Instrument): void {
    const now = find(id);
    if (now === null || same(before, now)) return;
    deps.engine.pushSideStep({
      page: now.page,
      undo() {
        if (find(id) !== null) put(id, before);
        notify();
      },
      redo() {
        if (find(id) !== null) put(id, now);
        notify();
      },
    });
  }

  return {
    all: () => list,
    onPage: (page) => list.filter((i) => i.page === page),
    get: find,
    pose(kind, page, at, scale, fit) {
      const made = defOf(kind).create({ id: newId(), page, at }, scale, prefs);
      const inst = fit === undefined ? made : fit(made);
      const index = list.length;
      const place = (): void => {
        insertAt(index, inst);
        chosen = inst.id;
        last = inst.id;
        notify();
      };
      place();
      deps.engine.pushSideStep({
        page,
        undo() {
          take(inst.id);
          notify();
        },
        redo: place,
      });
      return inst;
    },
    update(id, next) {
      if (find(id) === null) return;
      put(id, next);
      notify();
    },
    settle,
    apply(id, next) {
      const before = find(id);
      if (before === null) return;
      put(id, next);
      notify();
      settle(id, before);
    },
    remove(id) {
      const inst = find(id);
      if (inst === null) return;
      const index = list.indexOf(inst);
      take(id);
      notify();
      deps.engine.pushSideStep({
        page: inst.page,
        undo() {
          insertAt(index, inst);
          notify();
        },
        redo() {
          take(id);
          notify();
        },
      });
    },
    chosen: () => chosen,
    choose(id) {
      chosen = id !== null && find(id) === null ? null : id;
      notify();
    },
    lastPosed: () => last,
    prefs: () => prefs,
    setPrefs(p) {
      prefs = { ...prefs, ...p };
      deps.savePrefs(prefs);
      notify();
    },
    subscribe(cb) {
      listeners.add(cb);
      return () => void listeners.delete(cb);
    },
  };
}
