/**
 * Ce que l'interface voit de la connexion (OU4) : un état, des gestes, et l'envoi qui part seul. Aucun appel au réseau tant que
 * l'enseignant n'a pas touché « Se connecter avec Google ». L'envoi attend que l'écran soit au repos : jamais pendant qu'on écrit.
 */
import { freeName } from "../environment/backup-file";
import { sameName } from "../environment/place";
import { messageOf } from "../platform/messages";
import { CLOUD_MESSAGES, CloudError, type CloudFile, type CloudPort } from "./port";
import type { CloudSession, JoinMode, Question } from "./session";

export const SYNC_EVERY_MS = 120_000;
export const REST_MS = 5_000;
/** Un réglage changé est daté à dix secondes près. */
export const NOTE_EVERY_MS = 10_000;

export interface CloudView {
  readonly phase: "off" | "consent" | "on";
  readonly email: string | null;
  readonly connecting: boolean;
  /** `waiting` : des changements attendent le réseau. */
  readonly sync: "ok" | "busy" | "waiting" | "failed";
  readonly reason: string | null;
  readonly waiting: readonly string[];
  /** Ce que l'accord demande ; null : rien, ou pas encore su. */
  readonly ask: Question;
  readonly notes: readonly string[];
}
export interface Cloud {
  view(): CloudView;
  subscribe(listener: () => void): () => void;
  /** Au lancement : termine ce qui était coupé, puis fait partir les changements. */
  start(): Promise<void>;
  connect(): Promise<void>;
  cancel(): Promise<void>;
  consent(mode: JoinMode): Promise<void>;
  /** Connecté sans accord : relit le Drive pour savoir quoi demander ; sans question à poser, la connexion se termine seule. */
  look(): Promise<void>;
  syncNow(): Promise<void>;
  /** Tableaux et exports du dossier « RoomBoard ». */
  documents(): Promise<readonly CloudFile[]>;
  /** Rend le nom sous lequel le fichier est rangé. */
  send(kind: "board" | "export", name: string, bytes: Uint8Array, source?: string): Promise<string>;
  open(file: CloudFile): Promise<Uint8Array>;
  /** L'onglet `source` montre ce fichier : un nouvel envoi de cet onglet le remplacera. */
  adopt(source: string, file: CloudFile): void;
  /** Dernier envoi tenté ; rend ce qui n'est pas parti. */
  prepareLeave(): Promise<readonly string[]>;
  leave(): Promise<{ readonly revoked: boolean }>;
}
export interface CloudDeps {
  readonly port: CloudPort;
  session(idle: () => Promise<void>, applied: () => Promise<void>): CloudSession;
  /** La fenêtre : toucher, clavier, perte de focus, retour du réseau. */
  readonly events: EventTarget;
  /** Ce poste a reçu quelque chose : relire. */
  reload(): Promise<void>;
  /** Un brouillon est à l'écran : ce qui part seul attend. */
  busy?(): boolean;
}

export function createCloud(d: CloudDeps): Cloud {
  /** Contacts posés (stylet, doigts) : un doigt levé ne lève pas le stylet. */
  const held = new Set<number>();
  let touched = -REST_MS;
  /** Gestes que l'enseignant attend, boîte ouverte : pas de repos à attendre pour eux. */
  let urgent = 0;
  const note = (): void => void (touched = Date.now());
  for (const type of ["pointerdown", "pointerup", "pointercancel", "keydown", "wheel"] as const)
    d.events.addEventListener(type, (e) => {
      const id = (e as PointerEvent).pointerId;
      if (type === "pointerdown") held.add(id);
      else if (type === "pointerup" || type === "pointercancel") held.delete(id);
      note();
    }, { capture: true, passive: true });
  // Un relâchement perdu hors de la fenêtre ne doit pas bloquer l'envoi pour toujours.
  d.events.addEventListener("blur", () => held.clear());
  /** Départ demandé : il n'attend rien ; le passage en cours s'arrête sans écrire. */
  let leaving = false;
  const idle = async (): Promise<void> => {
    while (!leaving && (held.size > 0 || d.busy?.() === true || (urgent === 0 && Date.now() - touched < REST_MS))) await new Promise((done) => setTimeout(done, 1000));
  };
  const session = d.session(idle, () => {
    // Départ : le compte quitte l'écran avec ses réglages, sans attendre Google.
    if (leaving) reset();
    return d.reload();
  });
  const listeners = new Set<() => void>();
  const initial = (): CloudView => {
    const s = session.state();
    const phase = s === null || s.phase === "leaving" ? "off" : s.phase === "consent" ? "consent" : "on";
    return { phase, email: phase === "off" ? null : (s?.email ?? null), connecting: false, sync: "ok", reason: null, waiting: [], ask: null, notes: [] };
  };
  let view = initial();
  const show = (next: Partial<CloudView>): void => {
    view = { ...view, ...next };
    for (const l of listeners) l();
  };
  const reset = (): void => show(initial());
  /** Fichiers envoyés ou ouverts par chaque onglet : lui seul peut remplacer le sien. */
  const mine = new Map<string, string>();

  let passed = 0;
  async function pass(): Promise<void> {
    if (session.state()?.phase !== "on") return;
    passed = Date.now();
    show({ sync: "busy" });
    try {
      const report = await session.sync();
      const waiting = report.failed === true ? await session.waiting().catch(() => []) : [];
      show({ sync: report.failed === true ? "failed" : "ok", reason: null, waiting, notes: report.notes });
    } catch (e) {
      const offline = e instanceof CloudError && e.code === "offline";
      show({ sync: offline ? "waiting" : "failed", reason: messageOf(e), waiting: await session.waiting().catch(() => []) });
    }
  }
  async function urgently<T>(act: () => Promise<T>): Promise<T> {
    urgent++;
    try {
      return await act();
    } finally {
      urgent--;
    }
  }
  let started = false;
  function schedule(): void {
    if (started) return;
    started = true;
    setInterval(() => void pass(), SYNC_EVERY_MS);
    const note = (): void => void session.note().catch(() => undefined);
    setInterval(note, NOTE_EVERY_MS);
    d.events.addEventListener("pagehide", note);
    d.events.addEventListener("online", () => void pass());
    // Changer de fenêtre toutes les dix secondes ne relit pas la bibliothèque à chaque fois.
    d.events.addEventListener("blur", () => void (Date.now() - passed >= SYNC_EVERY_MS / 2 && pass()));
  }
  const live = async (kind: "board" | "export"): Promise<CloudFile[]> => (await d.port.list()).filter((f) => f.kind === kind);

  async function consent(mode: JoinMode): Promise<void> {
    try {
      await session.consent(mode);
      reset();
      await d.reload();
      await urgently(pass);
    } catch (e) {
      show({ sync: "failed", reason: messageOf(e) });
    }
  }
  async function look(): Promise<void> {
    if (session.state()?.phase !== "consent") return;
    try {
      const ask = await session.question();
      if (ask === null) return consent("aside");
      show({ ask, reason: null });
    } catch (e) {
      show({ ask: null, reason: messageOf(e) });
    }
  }

  return {
    view: () => view,
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    async start() {
      try {
        if (await session.resume()) await d.reload();
      } catch (e) {
        await d.reload().catch(() => undefined);
        // La phase d'abord : une reprise refusée a pu revenir à l'accord.
        reset();
        show({ sync: "failed", reason: messageOf(e) });
      }
      if (view.sync !== "failed") reset();
      schedule();
      void look();
      void pass();
    },
    async connect() {
      show({ connecting: true, reason: null });
      try {
        await session.connect();
        reset();
        await look();
        // Reconnexion après un accès expiré : l'envoi repart sans redemander l'accord.
        if (view.phase === "on") void urgently(pass);
      } catch (e) {
        show({ connecting: false, reason: e instanceof CloudError && e.code === "cancelled" ? CLOUD_MESSAGES.cancelled : messageOf(e) });
      }
    },
    cancel: () => d.port.cancel(),
    consent,
    look,
    syncNow: () => urgently(pass),
    async documents() {
      return (await d.port.list()).filter((f) => f.kind === "board" || f.kind === "export").sort((a, b) => b.modified.localeCompare(a.modified));
    },
    async send(kind, name, bytes, source) {
      const files = await live(kind);
      const slot = source === undefined ? null : `${kind}/${source}/${name}`;
      const known = slot === null ? undefined : mine.get(slot);
      // Le sien, encore tel qu'il l'a laissé : remplacé. Sinon un nom libre : rien d'un autre poste n'est recouvert.
      const over = files.find((f) => f.id === known);
      const as = over?.name ?? freeName(name, new Set(files.map((f) => sameName(f.name))));
      const file = await d.port.upload(kind, as, {}, new Blob([bytes as BlobPart]));
      if (slot !== null) mine.set(slot, file.id);
      if (over !== undefined) await d.port.trash(over.id);
      return as;
    },
    open: async (file) => new Uint8Array(await (await d.port.download(file.id)).arrayBuffer()),
    adopt(source, file) {
      mine.set(`${file.kind}/${source}/${file.name}`, file.id);
    },
    async prepareLeave() {
      if (session.state()?.phase !== "on") return [];
      await urgently(pass);
      // Ne pas pouvoir vérifier se dit : « rien à envoyer » serait faux.
      return urgently(() => session.waiting()).catch(() => ["impossible à vérifier"]);
    },
    async leave() {
      leaving = true;
      try {
        const out = await session.leave();
        mine.clear();
        // Un collègue a pu toucher « Se connecter » entre-temps : sa connexion reste à l'écran.
        if (!view.connecting) reset();
        await d.reload();
        return out;
      } catch (e) {
        // Le poste est déjà en partie remis : sans relecture, le prochain enregistrement y réécrirait l'enseignant.
        await d.reload().catch(() => undefined);
        // Le départ est engagé : plus de compte à l'écran.
        show({ ...initial(), sync: "failed", reason: messageOf(e) });
        throw e;
      } finally {
        leaving = false;
      }
    },
  };
}
