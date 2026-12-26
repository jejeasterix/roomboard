/**
 * OT34 (C1) : suit les documents modifiés et tient leur copie de reprise. Une écriture part après `QUIET_MS` sans
 * changement, `LATEST_MS` au plus tard, jamais pendant un contact (stylet, doigt, bouton), et d'autant moins souvent que
 * l'encodage du document coûte cher (`COST_RATIO`). Médias d'abord, une seule fois chacun, puis le document : une copie
 * visible est toujours complète. Un document redevenu « enregistré » perd sa copie. Aucun DOM, aucune plateforme.
 */
import type { AssetId } from "../core/asset-store";
import { isCorePanic } from "../core/panic";
import { RECOVERY_MAX_BYTES, type CopyTarget, type RecoveryStore } from "../platform/recovery-store";
import { encodeRecovery, type RecoveryDocument } from "./recovery-file";

export const QUIET_MS = 1500;
export const LATEST_MS = 8000;
/** Attente quand un contact est en cours au moment d'écrire. */
export const CONTACT_MS = 250;
/** Deux encodages sont séparés d'au moins 50 fois la durée du dernier : 2 % du temps de la page au plus. */
export const COST_RATIO = 50;
/** Écriture sans pause : un document coûteux à encoder attend plus longtemps un vrai calme (100 ms : 20 s au lieu de 8). */
export const LATEST_RATIO = 200;
/** Nouvel essai après un échec (disque plein, dossier refusé). */
export const RETRY_MS = 60_000;

export const RECOVERY_TOO_BIG_MESSAGE =
  "Les copies de reprise dépassent 1 Go : RoomBoard ne copie plus ce document. Enregistrez-le souvent.";
export const RECOVERY_FAILED_MESSAGE =
  "RoomBoard n'arrive pas à garder une copie de reprise. Il manque peut-être de la place sur cet ordinateur. Enregistrez votre document.";

/** Durée lue par l'essai de coût et dans les outils du navigateur (`roomboard-reprise-…`), jamais montrée. */
const measure = (what: "encodage" | "copie", start: number): void => void performance.measure(`roomboard-reprise-${what}`, { start, end: performance.now() });

export interface RecoverySnapshot extends RecoveryDocument {
  readonly blobs: ReadonlyArray<readonly [AssetId, Blob]>;
  readonly target: CopyTarget | null;
}

export interface RecoveryDeps<T> {
  readonly store: RecoveryStore;
  /** État présent du document, pris d'un coup ; null : rien à copier maintenant. Lève si le cœur est en panne. */
  snapshot(tab: T): RecoverySnapshot | null;
  /** Lèvent si le cœur est en panne : la copie déjà écrite est alors gardée. */
  version(tab: T): number;
  dirty(tab: T): boolean;
  /** Un contact est en cours sur le tableau. */
  busy(): boolean;
  /** Dit une fois par document. */
  warn(message: string): void;
  readonly clock?: () => number;
}

export interface Recovery<T> {
  /** Le document a peut-être changé : à appeler sans compter, le travail est différé. `waited` (OT85) : l'attente du calme a
   *  déjà eu lieu ailleurs (fenêtre d'annotation), la copie part tout de suite ; contact et `COST_RATIO` gardés. */
  touch(tab: T, waited?: boolean): void;
  /** Le contact vient de finir : une copie qui n'attendait que cela part tout de suite. Relire l'état de temps en temps ne suffit
   *  pas : en écriture continue, chaque relecture peut tomber sur un trait. */
  contactEnded(tab: T): void;
  /** Retire la copie (fermé sans enregistrer) ; se résout quand rien ne reste. */
  drop(tab: T): Promise<void>;
  /** Le document ne sera plus suivi ; sa copie reste sur le disque. */
  leave(tab: T): void;
  /** Onglet ouvert depuis la copie `copy` : il la garde et la met à jour. */
  adopt(tab: T, copy: string, media: Iterable<readonly [AssetId, number]>, bytes: number): void;
  /** Le document de `from` continue dans `to` (retour d'annotation). */
  move(from: T, to: T): void;
  /** Contenu déjà gardé en attente (« Plus tard ») : compté dans la limite. */
  reserve(bytes: number): void;
  /** Se résout quand les retraits en cours sont finis (fermeture de la fenêtre). */
  settled(): Promise<void>;
  /** Copies des documents ouverts ici. */
  copies(): ReadonlyArray<readonly [T, string]>;
  dispose(): void;
}

interface Track {
  copy: string | null;
  /** Copie remplacée par `copy`, retirée une fois `copy` complète. */
  old: string | null;
  /** Médias déjà dans la copie, avec leur taille. */
  media: Map<AssetId, number>;
  bytes: number;
  written: number | null;
  /** Dernière version vue par `touch` : un état publié sans changement du document ne repousse pas l'écriture. */
  seen: number | null;
  since: number | null;
  /** Calme déjà attendu ailleurs (`touch`). */
  waited: boolean;
  timer: ReturnType<typeof setTimeout> | null;
  notBefore: number;
  /** Durée du dernier encodage. */
  cost: number;
  running: Promise<void> | null;
  /** Le moment est venu, un contact l'empêche. */
  held: boolean;
  abort: AbortController;
  told: boolean;
}

export function createRecovery<T extends object>(d: RecoveryDeps<T>): Recovery<T> {
  const now = d.clock ?? ((): number => performance.now());
  const tracks = new Map<T, Track>();
  const drops = new Set<Promise<void>>();
  let reserved = 0;
  const fresh = (): Track => ({ copy: null, old: null, media: new Map(), bytes: 0, written: null, seen: null, since: null, waited: false, timer: null, notBefore: 0, cost: 0, running: null, held: false, abort: new AbortController(), told: false });
  const trackOf = (tab: T): Track => {
    let t = tracks.get(tab);
    if (t === undefined) tracks.set(tab, (t = fresh()));
    return t;
  };
  const tell = (t: Track, message: string): void => {
    if (t.told) return;
    t.told = true;
    d.warn(message);
  };
  const stop = (t: Track): void => {
    if (t.timer !== null) clearTimeout(t.timer);
    t.timer = null;
  };
  /** Médias en attente de la fin d'un contact : réveillés par `contactEnded`, sinon relus toutes les `CONTACT_MS`. */
  const waiting = new Set<() => void>();
  const calm = async (): Promise<void> => {
    let woken = false;
    while (!woken && d.busy()) {
      await new Promise<void>((r) => {
        const go = (): void => {
          clearTimeout(timer);
          waiting.delete(wake);
          r();
        };
        const wake = (): void => {
          woken = true;
          go();
        };
        const timer = setTimeout(go, CONTACT_MS);
        waiting.add(wake);
      });
    }
  };
  const others = (t: Track): number => [...tracks.values()].reduce((n, o) => (o === t ? n : n + o.bytes), reserved);

  function plan(tab: T, t: Track): void {
    if (t.running !== null || (t.held && t.timer !== null)) return; // relancé à la fin de l'écriture ; déjà due : elle part à la fin du contact
    stop(t);
    const at = now();
    t.since ??= at;
    const due = Math.max(Math.min(at + (t.waited ? 0 : QUIET_MS), t.since + Math.max(LATEST_MS, t.cost * LATEST_RATIO)), t.notBefore);
    t.timer = setTimeout(() => fire(tab, t), Math.max(0, due - at));
  }

  function fire(tab: T, t: Track): void {
    t.timer = null;
    t.held = d.busy();
    if (t.held) {
      t.timer = setTimeout(() => fire(tab, t), CONTACT_MS);
      return;
    }
    const signal = t.abort.signal;
    t.running = write(tab, t, signal)
      .catch((e: unknown) => {
        if (signal.aborted) return;
        t.notBefore = now() + RETRY_MS;
        console.warn("RoomBoard : copie de reprise non écrite", e);
        if (!isCorePanic(e)) tell(t, RECOVERY_FAILED_MESSAGE); // cœur en panne : déjà dit, et la dernière copie reste
      })
      .finally(() => {
        t.running = null;
        if (!signal.aborted) touch(tab); // changé pendant l'écriture, ou échec à refaire
      });
  }

  async function write(tab: T, t: Track, signal: AbortSignal): Promise<void> {
    const before = now();
    const started = performance.now();
    const version = d.version(tab);
    const s = d.snapshot(tab);
    measure("encodage", started);
    t.since = null;
    t.waited = false;
    t.cost = now() - before;
    t.notBefore = now() + t.cost * COST_RATIO;
    if (s === null) return;
    const cited = s.blobs.reduce((n, [, b]) => n + b.size, s.ybin.byteLength);
    if (cited + others(t) > RECOVERY_MAX_BYTES) {
      t.written = version; // rien de plus à tenter avant un autre changement
      tell(t, RECOVERY_TOO_BIG_MESSAGE);
      return;
    }
    // Des médias retirés du document remplissent la copie : une copie neuve, puis l'ancienne s'en va.
    const known = [...t.media.values()].reduce((n, v) => n + v, 0);
    const missing = s.blobs.filter(([id]) => !t.media.has(id));
    if (known + missing.reduce((n, [, b]) => n + b.size, s.ybin.byteLength) + others(t) > RECOVERY_MAX_BYTES) {
      t.old ??= t.copy;
      t.copy = null;
      t.media = new Map();
    }
    const copy = (t.copy ??= await d.store.create());
    for (const [id, blob] of s.blobs) {
      if (t.media.has(id)) continue;
      await calm();
      signal.throwIfAborted();
      await d.store.putMedia(copy, id, blob, calm, signal);
      t.media.set(id, blob.size);
    }
    const bytes = await encodeRecovery(s);
    signal.throwIfAborted();
    const total = [...t.media.values()].reduce((n, v) => n + v, bytes.byteLength);
    await d.store.putDocument(copy, bytes, s.target, total);
    measure("copie", started);
    t.written = version;
    t.bytes = total;
    if (t.old !== null) {
      await d.store.drop(t.old);
      t.old = null;
    }
  }

  function touch(tab: T, waited = false): void {
    const t = tracks.get(tab);
    let version: number;
    try {
      if (!d.dirty(tab)) {
        if (t !== undefined && (t.copy !== null || t.old !== null || t.running !== null || t.timer !== null)) void drop(tab).catch((e: unknown) => console.warn("RoomBoard : copie de reprise non retirée", e));
        return;
      }
      version = d.version(tab);
    } catch {
      return; // cœur en panne : la dernière copie reste
    }
    if (t !== undefined && (t.written === version || (t.timer !== null && t.seen === version))) return;
    const track = trackOf(tab);
    track.seen = version;
    track.waited ||= waited;
    plan(tab, track);
  }

  function drop(tab: T): Promise<void> {
    const t = tracks.get(tab);
    if (t === undefined) return Promise.resolve();
    tracks.delete(tab);
    stop(t);
    t.abort.abort();
    const done = (async () => {
      await t.running;
      for (const copy of [t.copy, t.old]) if (copy !== null) await d.store.drop(copy);
    })().finally(() => drops.delete(done));
    drops.add(done);
    return done;
  }

  const leave = (tab: T): void => {
    const t = tracks.get(tab);
    if (t === undefined) return;
    tracks.delete(tab);
    stop(t);
    t.abort.abort();
  };

  return {
    touch,
    contactEnded(tab) {
      if (waiting.size > 0 && !d.busy()) for (const wake of [...waiting]) wake();
      const t = tracks.get(tab);
      if (t?.held !== true || t.timer === null) return;
      stop(t);
      fire(tab, t);
    },
    drop,
    leave,
    adopt(tab, copy, media, bytes) {
      const t = trackOf(tab);
      t.copy = copy;
      t.media = new Map(media);
      t.bytes = bytes;
      try {
        t.written = d.version(tab);
      } catch {
        // relu à la première modification
      }
    },
    move(from, to) {
      const t = tracks.get(from);
      if (t === undefined) return;
      leave(from);
      const next = trackOf(to);
      const settled = t.running;
      next.copy = t.copy;
      next.old = t.old;
      next.media = t.media;
      next.bytes = t.bytes;
      // Une écriture abandonnée finit d'abord : jamais deux écritures à la fois dans une copie.
      if (settled !== null) {
        next.running = settled.finally(() => {
          next.running = null;
          next.copy ??= t.copy;
          if (!next.abort.signal.aborted) touch(to);
        });
      }
    },
    reserve(bytes) {
      reserved += bytes;
    },
    settled: () => Promise.allSettled(drops).then(() => undefined),
    copies: () => [...tracks].flatMap(([tab, t]) => [t.copy, t.old].flatMap((c) => (c === null ? [] : [[tab, c] as const]))),
    dispose() {
      for (const tab of [...tracks.keys()]) leave(tab);
    },
  };
}
