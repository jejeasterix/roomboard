// OJ7 : plusieurs fenêtres du temps à la fois (minuteur, chronomètre, horloge). Chacune a sa séance (son temps, son état,
// sa fin, son clignotement), sa place, sa fermeture ; la liste s'enregistre dans le fichier (`fenetres-file.ts`) et se
// rouvre. Sans DOM ni signal : l'App relit `list()` à chaque `onChange`.
import { fitWindow, WINDOW_CASCADE_STEP, type WindowLimits, type WindowRect } from "../ui/tool-window";
import type { TimeTab } from "../time/time-tab";
import type { TimeWindowSnap } from "./fenetres-file";
import { createTimeSession, type TimeSession, type TimeSessionDeps } from "./time-session";

export interface TimeWin {
  readonly id: number;
  /** Identifiant stable, écrit dans le fichier : une fenêtre déjà ouverte n'est pas rouverte par un fichier. */
  readonly uid: string;
  /** Rang de la cascade (0 : la place de départ). */
  readonly slot: number;
  readonly session: TimeSession;
  /** Place choisie ; null : la place de départ de son rang. L'objet reste le même pour toute la vie de la fenêtre. */
  rect: WindowRect | null;
}
export interface TimeWindows {
  list(): readonly TimeWin[];
  full(): boolean;
  /** `rect` : place de départ choisie par l'appelant (à côté de la précédente) ; absent : la cascade du rang. */
  add(tab: TimeTab, rect?: WindowRect): TimeWin;
  close(id: number): void;
  place(id: number, rect: WindowRect | null): void;
  snapshot(): TimeWindowSnap[];
  /** Rouvre des fenêtres enregistrées, à la suite de celles qui sont ouvertes (dans la limite de douze) ; celles dont
   *  l'identifiant est déjà ouvert restent telles quelles. */
  restore(snaps: readonly TimeWindowSnap[]): void;
  /** Rafraîchit la fin de chaque séance (relue sur l'horloge). */
  refresh(): void;
  onChange(cb: () => void): () => void;
  dispose(): void;
}

/** Au plus autant de fenêtres du temps à la fois (ouverture, réouverture d'un fichier). */
export const TIME_WINDOWS_MAX = 12;

/** Identifiant stable d'une fenêtre (aléatoire) : rouvrir un fichier ne rouvre pas une fenêtre qui est déjà ouverte. */
export const newWindowUid = (): string => globalThis.crypto?.randomUUID?.() ?? `w${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;

/** Le rang de la cascade tourne après 8 pour rester à l'écran (pas : `WINDOW_CASCADE_STEP`). */
export const CASCADE_TURN = 8;
export function cascadeRect(home: WindowRect, slot: number, limits: WindowLimits): WindowRect {
  const k = slot % CASCADE_TURN;
  return fitWindow({ ...home, x: home.x - k * WINDOW_CASCADE_STEP, y: home.y + k * WINDOW_CASCADE_STEP }, limits);
}

export function createTimeWindows(deps: TimeSessionDeps): TimeWindows {
  let wins: TimeWin[] = [];
  let next = 1;
  const subs = new Set<() => void>();
  const tell = (): void => {
    for (const cb of [...subs]) cb();
  };
  const freeSlot = (): number => {
    const used = new Set(wins.map((w) => w.slot));
    let s = 0;
    while (used.has(s)) s++;
    return s;
  };
  const make = (tab: TimeTab, rect: WindowRect | null, uid: string = newWindowUid()): TimeWin => {
    const session = createTimeSession(deps);
    const win: TimeWin = { id: next++, uid, slot: freeSlot(), session, rect };
    session.open(tab);
    // Un changement de séance (onglet, fin, clignotement) redit la liste : l'affichage relit ses signaux.
    session.onChange(tell);
    wins = [...wins, win];
    return win;
  };
  return {
    list: () => wins,
    full: () => wins.length >= TIME_WINDOWS_MAX,
    add(tab, rect) {
      const w = make(tab, rect ?? null);
      tell();
      return w;
    },
    close(id) {
      const w = wins.find((x) => x.id === id);
      if (w === undefined) return;
      w.session.dispose();
      wins = wins.filter((x) => x.id !== id);
      tell();
    },
    place(id, rect) {
      // Objet gardé tel quel (l'affichage ne remonte pas la fenêtre qu'on déplace) : seule sa place change.
      const w = wins.find((x) => x.id === id);
      if (w === undefined) return;
      w.rect = rect;
      tell();
    },
    snapshot: () => wins.map((w) => ({ uid: w.uid, tab: w.session.tab() ?? "timer", rect: w.rect, session: w.session.snapshot() })),
    restore(snaps) {
      for (const s of snaps) {
        if (wins.length >= TIME_WINDOWS_MAX) break;
        if (wins.some((w) => w.uid === s.uid)) continue;
        make(s.tab, s.rect, s.uid).session.restore(s.session);
      }
      tell();
    },
    refresh() {
      for (const w of wins) w.session.refresh();
    },
    onChange(cb) {
      subs.add(cb);
      return () => {
        subs.delete(cb);
      };
    },
    dispose() {
      for (const w of wins) w.session.dispose();
      wins = [];
      subs.clear();
    },
  };
}
