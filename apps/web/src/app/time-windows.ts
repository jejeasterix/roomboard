// OJ7 : plusieurs fenêtres du temps à la fois (minuteur, chronomètre, horloge). Chacune a sa séance (son temps, son état,
// sa fin, son clignotement), sa place, sa fermeture ; la liste s'enregistre dans le fichier (`fenetres-file.ts`) et se
// rouvre. Sans DOM ni signal : l'App relit `list()` à chaque `onChange`.
import { fitWindow, type WindowLimits, type WindowRect } from "../ui/tool-window";
import type { TimeTab } from "../time/time-tab";
import { TIME_WINDOWS_MAX, type TimeWindowSnap } from "./fenetres-file";
import { createTimeSession, type TimeSession, type TimeSessionDeps } from "./time-session";

export interface TimeWin {
  readonly id: number;
  /** Rang de la cascade (0 : la place de départ). */
  readonly slot: number;
  readonly session: TimeSession;
  /** Place choisie ; null : la place de départ de son rang. L'objet reste le même pour toute la vie de la fenêtre. */
  rect: WindowRect | null;
}
export interface TimeWindows {
  list(): readonly TimeWin[];
  full(): boolean;
  add(tab: TimeTab): TimeWin;
  close(id: number): void;
  place(id: number, rect: WindowRect | null): void;
  snapshot(): TimeWindowSnap[];
  /** Rouvre des fenêtres enregistrées, à la suite de celles qui sont ouvertes (dans la limite de douze). */
  restore(snaps: readonly TimeWindowSnap[]): void;
  /** Rafraîchit la fin de chaque séance (relue sur l'horloge). */
  refresh(): void;
  onChange(cb: () => void): () => void;
  dispose(): void;
}

/** Décalage de la fenêtre suivante, vers la gauche et vers le bas ; le rang tourne après 8 pour rester à l'écran. */
export const CASCADE_STEP = 32;
export const CASCADE_TURN = 8;
export function cascadeRect(home: WindowRect, slot: number, limits: WindowLimits): WindowRect {
  const k = slot % CASCADE_TURN;
  return fitWindow({ ...home, x: home.x - k * CASCADE_STEP, y: home.y + k * CASCADE_STEP }, limits);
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
  const make = (tab: TimeTab, rect: WindowRect | null): TimeWin => {
    const session = createTimeSession(deps);
    const win: TimeWin = { id: next++, slot: freeSlot(), session, rect };
    session.open(tab);
    // Un changement de séance (onglet, fin, clignotement) redit la liste : l'affichage relit ses signaux.
    session.onChange(tell);
    wins = [...wins, win];
    return win;
  };
  return {
    list: () => wins,
    full: () => wins.length >= TIME_WINDOWS_MAX,
    add(tab) {
      const w = make(tab, null);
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
    snapshot: () => wins.map((w) => ({ tab: w.session.tab() ?? "timer", rect: w.rect, session: w.session.snapshot() })),
    restore(snaps) {
      for (const s of snaps) {
        if (wins.length >= TIME_WINDOWS_MAX) break;
        make(s.tab, s.rect).session.restore(s.session);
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
