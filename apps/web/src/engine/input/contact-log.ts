/**
 * OJ85 (déc. 3) : relevé des derniers touchers, pour caler la gomme à la paume sur un vrai écran. Pour chaque toucher :
 * la plus grande taille lue (px CSS), la gomme ouverte ou non, l'annulation par le système, et la raison d'un refus
 * (contact large qui n'a pas gommé). Rien n'est gardé après la fermeture. TS pur : le routeur écrit, le panneau lit.
 */

/** Raison pour laquelle un toucher large n'a pas ouvert la gomme (`tool` : outil de la pose, sans bascule possible). */
export type TouchRefusal =
  | { readonly why: "tool"; readonly tool: string }
  | { readonly why: "late" | "busy" | "off" | "retouch" };

/** Taille sans géométrie : 1 × 1 (W3C) ou 0 × 0 (Windows), voir `hasGeometry` (contact.ts). */
export interface TouchEntry {
  readonly width: number;
  readonly height: number;
  readonly eraser: boolean;
  readonly cancelled: boolean;
  readonly refusal?: TouchRefusal;
}

export interface TouchLog {
  start(id: number, width: number, height: number): void;
  grow(id: number, width: number, height: number): void;
  eraser(id: number): void;
  /** La première raison est gardée : celle de la pose (un mouvement après la fenêtre dirait toujours « trop tard »). */
  refuse(id: number, r: TouchRefusal): void;
  end(id: number, cancelled: boolean): void;
  /** Le plus récent d'abord ; une ligne changée est remplacée, les autres gardent leur référence. */
  entries(): readonly TouchEntry[];
  clear(): void;
  subscribe(fn: () => void): () => void;
}

export const TOUCH_LOG_MAX = 5;

export function createTouchLog(max: number = TOUCH_LOG_MAX): TouchLog {
  let rows: TouchEntry[] = [];
  /** Ligne en cours de chaque identifiant de pointeur (un identifiant réutilisé ouvre une ligne neuve). */
  const live = new Map<number, TouchEntry>();
  const fns = new Set<() => void>();
  const put = (id: number, from: TouchEntry, to: TouchEntry): void => {
    live.set(id, to);
    const i = rows.indexOf(from);
    if (i >= 0) rows = rows.map((r, k) => (k === i ? to : r));
    for (const fn of fns) fn();
  };
  return {
    start(id, width, height) {
      const r: TouchEntry = { width, height, eraser: false, cancelled: false };
      live.set(id, r);
      rows = [r, ...rows.slice(0, max - 1)];
      for (const fn of fns) fn();
    },
    grow(id, width, height) {
      const r = live.get(id);
      if (r === undefined || (!(width > r.width) && !(height > r.height))) return;
      put(id, r, { ...r, width: Math.max(r.width, width), height: Math.max(r.height, height) });
    },
    eraser(id) {
      const r = live.get(id);
      if (r === undefined || r.eraser) return;
      const { refusal: _, ...rest } = r;
      put(id, r, { ...rest, eraser: true });
    },
    refuse(id, refusal) {
      const r = live.get(id);
      if (r === undefined || r.eraser || r.refusal !== undefined) return;
      put(id, r, { ...r, refusal });
    },
    end(id, cancelled) {
      const r = live.get(id);
      if (r === undefined) return;
      if (r.cancelled !== cancelled) put(id, r, { ...r, cancelled });
      live.delete(id);
    },
    entries: () => rows,
    clear() {
      rows = [];
      live.clear();
      for (const fn of fns) fn();
    },
    subscribe(fn) {
      fns.add(fn);
      return () => fns.delete(fn);
    },
  };
}
