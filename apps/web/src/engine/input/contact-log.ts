/**
 * OJ85 (déc. 3) : relevé des derniers touchers, pour caler la gomme à la paume sur un vrai écran. Pour chaque toucher :
 * la plus grande taille lue (px CSS), la gomme ouverte ou non, l'annulation par le système, et la raison d'un refus
 * (contact large qui n'a pas gommé). Rien n'est gardé après la fermeture. TS pur : le routeur écrit, le panneau lit.
 */

/** Raison pour laquelle un toucher large n'a pas ouvert la gomme (`tool` : outil de la pose, sans bascule possible). */
export type TouchRefusal =
  | { readonly why: "tool"; readonly tool: string }
  | { readonly why: "late" | "busy" | "off" | "retouch" };

export interface TouchEntry {
  readonly width: number;
  readonly height: number;
  /** Faux : l'écran ne donne pas la taille (1 × 1 ou 0 × 0). */
  readonly sized: boolean;
  readonly eraser: boolean;
  readonly cancelled: boolean;
  readonly done: boolean;
  readonly refusal?: TouchRefusal;
}

export interface TouchLog {
  start(id: number, width: number, height: number): void;
  grow(id: number, width: number, height: number): void;
  eraser(id: number): void;
  refuse(id: number, r: TouchRefusal): void;
  end(id: number, cancelled: boolean): void;
  /** Le plus récent d'abord. */
  entries(): readonly TouchEntry[];
  clear(): void;
  subscribe(fn: () => void): () => void;
}

export const TOUCH_LOG_MAX = 5;

type Row = { -readonly [K in keyof TouchEntry]: TouchEntry[K] };

const sizedOf = (w: number, h: number): boolean => w > 1 || h > 1;

export function createTouchLog(max: number = TOUCH_LOG_MAX): TouchLog {
  let rows: Row[] = [];
  /** Ligne en cours de chaque identifiant de pointeur (un identifiant réutilisé ouvre une ligne neuve). */
  const live = new Map<number, Row>();
  const fns = new Set<() => void>();
  const tell = (): void => {
    for (const fn of fns) fn();
  };
  /** `f` rend vrai s'il a changé la ligne : seuls les changements préviennent (un toucher bouge à chaque image). */
  const edit = (id: number, f: (r: Row) => boolean): void => {
    const r = live.get(id);
    if (r !== undefined && f(r)) tell();
  };
  return {
    start(id, width, height) {
      const r: Row = { width, height, sized: sizedOf(width, height), eraser: false, cancelled: false, done: false };
      live.set(id, r);
      rows = [r, ...rows].slice(0, max);
      tell();
    },
    grow(id, width, height) {
      edit(id, (r) => {
        if (!(width > r.width) && !(height > r.height)) return false;
        r.width = Math.max(r.width, width);
        r.height = Math.max(r.height, height);
        r.sized = sizedOf(r.width, r.height);
        return true;
      });
    },
    eraser(id) {
      edit(id, (r) => {
        if (r.eraser) return false;
        r.eraser = true;
        delete r.refusal;
        return true;
      });
    },
    refuse(id, refusal) {
      edit(id, (r) => {
        // La première raison est celle de la pose : un mouvement après la fenêtre dirait toujours « trop tard ».
        if (r.eraser || r.refusal !== undefined) return false;
        r.refusal = refusal;
        return true;
      });
    },
    end(id, cancelled) {
      edit(id, (r) => {
        r.done = true;
        r.cancelled = cancelled;
        return true;
      });
      live.delete(id);
    },
    entries: () => rows.map((r) => ({ ...r })),
    clear() {
      rows = [];
      live.clear();
      tell();
    },
    subscribe(fn) {
      fns.add(fn);
      return () => fns.delete(fn);
    },
  };
}

let windowLog: TouchLog | null = null;
/** Relevé unique de la fenêtre : écrit par chaque session (routeur), lu par le panneau Réglages. */
export function windowTouchLog(): TouchLog {
  windowLog ??= createTouchLog();
  return windowLog;
}
