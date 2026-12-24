// OJ61 (O19) : enregistrer le tableau en vidéo. Montage prouvé par OH24, OH30 et OJ56 (docs/essais/oh17-o19-enregistrement.md) :
// `#scene.captureStream()` ne donne rien (la scène n'est repeinte qu'à la demande) ; une toile tierce recopie `#scene`, puis
// `#interaction` avec son opacité (`globalAlpha`), à chaque image (`requestAnimationFrame`), et c'est elle qu'on enregistre
// avec le `MediaRecorder` du moteur, en WebM. Aucun MP4 (ses encodeurs sont sous GPL ou LGPL), aucune bibliothèque.
// Page masquée : `requestAnimationFrame` s'arrête et la vidéo se figerait (OJ56) ; l'enregistrement se met en pause seul.
// Rien ne sort de la machine : le fichier part à la boîte d'enregistrement (coque) ou au téléchargement (navigateur).

import type { Video, VideoStore } from "./video-store";

/** Phrases montrées à l'écran, en mots de tous les jours. */
export const RECORD_SAID = Object.freeze({
  hidden: "En pause : la fenêtre a été cachée. Touchez «\u00a0Reprendre\u00a0» pour continuer.",
  hiddenStart: "La fenêtre doit rester visible pendant l'enregistrement.",
  noMic: "Le micro n'est pas autorisé : la vidéo sera sans le son.",
  failed: "L'enregistrement n'a pas pu démarrer.",
  saved: "Vidéo enregistrée.",
  saveFailed: "La vidéo n'a pas pu être enregistrée.",
  unsaved: "La vidéo n'est pas encore enregistrée.",
  dropped: "Vidéo jetée.",
  unavailable: "L'enregistrement en vidéo n'est pas possible sur cet ordinateur.",
  interrupted: "L'enregistrement s'est arrêté seul : la vidéo est gardée jusque-là.",
  nearlyFull: "La vidéo est bientôt trop longue : elle s'arrêtera seule, et sera gardée.",
  full: "La vidéo était trop longue : elle s'est arrêtée seule.",
  noRoom: "Il n'y a plus de place sur le disque, ou il ne répond pas : la fin de la vidéo manque.",
  closeWarning: "Une vidéo du tableau n'est pas encore enregistrée. Fermer quand même ? Elle sera perdue.",
});

/** Morceaux livrés par le moteur toutes les secondes : une coupure tardive ne perd pas tout. */
const SLICE_MS = 1000;
/** Images par seconde de la toile tierce ; la boucle n'en recopie pas plus, quel que soit l'écran (60 à 144 Hz). */
const FPS = 30;
/** Écart minimal entre deux recopies (ms), un peu sous 1000 / FPS pour ne pas sauter une image sur deux à 60 Hz. */
const FRAME_MS = 1000 / FPS - 2;
/** Grand côté de la vidéo, au plus (px) : une scène 2x ferait des fichiers lourds sans rien montrer de plus en classe. */
const MAX_SIDE = 1920;
/** Débit visé : un tableau change peu d'une image à l'autre. */
const VIDEO_BPS = 2_500_000;
/** Part de la place au-delà de laquelle la barre prévient. */
const NEARLY_FULL = 0.9;
/** Essai du démarrage (OS76) : il finit dès les premières données reçues, au plus tard à `PROBE_MAX_MS` (Edge sous
 *  Windows : 4 essais sur 8 sans rien à 250 ms). Une image est redessinée à chaque pas : certains moteurs n'en
 *  encodent aucune d'une toile immobile. */
const PROBE_STEP_MS = 50;
const PROBE_MAX_MS = 3000;

export interface RecorderLike {
  readonly state: "inactive" | "recording" | "paused";
  readonly mimeType: string;
  ondataavailable: ((e: { data: Blob }) => void) | null;
  onstop: (() => void) | null;
  onerror: ((e: unknown) => void) | null;
  start(slice?: number): void;
  pause(): void;
  resume(): void;
  stop(): void;
}

/** Ce que l'enregistrement demande à la page ; `browserRecordEnv` le donne pour la vraie page. */
export interface RecordEnv {
  /** Toiles de la scène montrée, lues à chaque image (elles changent avec l'onglet). */
  sources(): { readonly scene: HTMLCanvasElement | null; readonly live: HTMLCanvasElement | null };
  canvas(w: number, h: number): HTMLCanvasElement;
  capture(canvas: HTMLCanvasElement, fps: number): MediaStream;
  combine(tracks: readonly MediaStreamTrack[]): MediaStream;
  /** `requestAnimationFrame` : `cb` reçoit l'heure de l'image (ms). */
  frame(cb: (t?: number) => void): number;
  cancelFrame(id: number): void;
  recorder(stream: MediaStream, type: string, bps: number): RecorderLike;
  supported(type: string): boolean;
  /** Piste du micro ; rejette si l'accès est refusé ou s'il n'y a pas de micro. */
  microphone(): Promise<MediaStream>;
  hidden(): boolean;
  /** Appelle `cb` quand la page devient masquée ; rend la fonction qui retire l'écouteur. */
  onHidden(cb: () => void): () => void;
  now(): number;
  wait(ms: number): Promise<void>;
}

/** Type WebM accepté par le moteur, VP8 d'abord ; null : le moteur n'a pas de WebM. Jamais de MP4. */
export function recordType(supported: (type: string) => boolean, sound: boolean): string | null {
  const order = sound ? ["video/webm;codecs=vp8,opus", "video/webm"] : ["video/webm;codecs=vp8", "video/webm"];
  return order.find((t) => supported(t)) ?? null;
}

const two = (n: number): string => String(n).padStart(2, "0");

export function recordName(d: Date): string {
  return `Tableau ${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}h${two(d.getMinutes())}.webm`;
}

/** Taille de la vidéo : celle de la scène, grand côté borné, côtés pairs (les encodeurs les préfèrent). */
export function recordSize(w: number, h: number, max = MAX_SIDE): { readonly w: number; readonly h: number } {
  const k = Math.min(1, max / Math.max(w, h, 1));
  const even = (v: number): number => Math.max(2, Math.floor((v * k) / 2) * 2);
  return { w: even(w), h: even(h) };
}

export function elapsedText(ms: number): string {
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`;
}

export type RecordingState = "recording" | "paused" | "stopped";

export interface Recording {
  state(): RecordingState;
  /** Durée enregistrée, pauses retirées (ms). */
  elapsed(): number;
  /** Phrase à montrer (micro refusé, pause seule), ou null. */
  note(): string | null;
  pause(): void;
  resume(): void;
  /** Pourquoi la vidéo s'est arrêtée seule, ou a perdu sa fin ; null : elle est entière. Complet une fois `stop` tenu. */
  cutShort(): string | null;
  /** Arrête et rend la vidéo. */
  stop(): Promise<Video>;
  onChange(cb: () => void): void;
}

export type RecordStart = { readonly ok: true; readonly recording: Recording } | { readonly ok: false; readonly said: string };

/** Toile tierce recopiée à chaque image : fond blanc, scène, puis trait vif avec son opacité CSS. */
function composer(env: RecordEnv, w: number, h: number): { readonly canvas: HTMLCanvasElement; stop(): void } {
  const canvas = env.canvas(w, h);
  const ctx = canvas.getContext("2d");
  let id = 0;
  let on = true;
  let last = Number.NEGATIVE_INFINITY;
  const draw = (): void => {
    const { scene, live } = env.sources();
    if (ctx === null) return;
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w, h);
    if (scene !== null) fitted(scene);
    if (live !== null) {
      const o = Number.parseFloat(live.style?.opacity ?? "");
      ctx.globalAlpha = Number.isFinite(o) ? o : 1;
      fitted(live);
    }
  };
  /** OS15 (E3-11) : la scène a pu changer de taille depuis le départ : à son rapport, centrée (moins de 2 px : plein). */
  const fitted = (src: HTMLCanvasElement): void => {
    const k = Math.min(w / src.width, h / src.height);
    const dw = w - src.width * k < 2 ? w : src.width * k;
    const dh = h - src.height * k < 2 ? h : src.height * k;
    ctx?.drawImage(src, (w - dw) / 2, (h - dh) / 2, dw, dh);
  };
  const paint = (t?: number): void => {
    if (!on) return;
    if (t === undefined || t - last >= FRAME_MS) {
      if (t !== undefined) last = t;
      draw();
    }
    id = env.frame(paint);
  };
  paint();
  return {
    canvas,
    stop: () => {
      on = false;
      env.cancelFrame(id);
    },
  };
}

export async function startRecording(env: RecordEnv, opts: { readonly sound: boolean; readonly store: () => Promise<VideoStore> }): Promise<RecordStart> {
  if (env.hidden()) return { ok: false, said: RECORD_SAID.hiddenStart };
  const { scene } = env.sources();
  if (scene === null) return { ok: false, said: RECORD_SAID.failed };
  let note: string | null = null;
  let mic: MediaStream | null = null;
  if (opts.sound) {
    try {
      mic = await env.microphone();
    } catch {
      note = RECORD_SAID.noMic;
    }
  }
  const audio = mic?.getAudioTracks() ?? [];
  const sound = audio.length > 0;
  const type = recordType((t) => env.supported(t), sound);
  const release: (() => void)[] = [];
  const stopTracks = (s: MediaStream): void => s.getTracks().forEach((t) => t.stop());
  if (mic !== null) release.push(() => stopTracks(mic));
  const fail = (): RecordStart => {
    for (const r of release) r();
    return { ok: false, said: RECORD_SAID.failed };
  };
  if (type === null) return fail();
  let store: VideoStore;
  try {
    store = await opts.store();
  } catch {
    return fail();
  }
  const size = recordSize(scene.width, scene.height);
  const comp = composer(env, size.w, size.h);
  release.push(() => comp.stop());
  let rec: RecorderLike;
  try {
    const video = env.capture(comp.canvas, FPS);
    release.push(() => stopTracks(video));
    rec = env.recorder(sound ? env.combine([...video.getTracks(), ...audio]) : video, type, VIDEO_BPS);
    rec.start(SLICE_MS);
  } catch {
    void store.end(type).then((v) => v.drop());
    return fail();
  }

  let bytes = 0;
  rec.ondataavailable = (e) => {
    if (e.data.size === 0) return;
    bytes += e.data.size;
    store.add(e.data).catch(() => cut(RECORD_SAID.noRoom));
    if (store.max === null || state === "stopped") return;
    if (bytes >= store.max) cut(RECORD_SAID.full);
    else if (bytes >= store.max * NEARLY_FULL && note !== RECORD_SAID.nearlyFull) {
      note = RECORD_SAID.nearlyFull;
      changed();
    }
  };
  const listeners: (() => void)[] = [];
  const changed = (): void => listeners.forEach((cb) => cb());
  let state: RecordingState = "recording";
  let banked = 0;
  let since = env.now();
  /** Passe à `stopped` en comptant la dernière tranche enregistrée. */
  const settle = (): void => {
    if (state === "recording") banked += env.now() - since;
    state = "stopped";
  };
  // Écouteur posé dès le départ : un moteur qui s'arrête seul (erreur de l'encodeur) rend quand même la vidéo, et tout
  // est libéré (micro, boucle d'images).
  const ended = new Promise<Video>((ok, ko) => {
    rec.onstop = () => {
      for (const r of release) r();
      release.length = 0;
      if (state !== "stopped") {
        settle();
        why ??= RECORD_SAID.interrupted;
        note = why;
        changed();
      }
      store.end(rec.mimeType || type).then(ok, ko);
    };
  });
  /** Arrêt décidé ici (place épuisée) : même chemin qu'un moteur qui s'arrête seul. */
  let why: string | null = null;
  const cut = (said: string): void => {
    why ??= said;
    if (state === "stopped") return;
    if (rec.state !== "inactive") rec.stop();
  };
  const pause = (why: string | null): void => {
    if (state !== "recording" || rec.state !== "recording") return;
    rec.pause();
    banked += env.now() - since;
    state = "paused";
    note = why ?? note;
    changed();
  };
  release.push(env.onHidden(() => pause(RECORD_SAID.hidden)));
  const recording: Recording = {
    state: () => state,
    elapsed: () => banked + (state === "recording" ? env.now() - since : 0),
    note: () => note,
    cutShort: () => why,
    pause: () => pause(null),
    resume: () => {
      if (state !== "paused" || rec.state !== "paused") return;
      rec.resume();
      since = env.now();
      state = "recording";
      if (note === RECORD_SAID.hidden) note = null;
      changed();
    },
    stop: () => {
      if (state === "stopped") return ended;
      settle();
      if (rec.state !== "inactive") rec.stop();
      changed();
      return ended;
    },
    onChange: (cb) => {
      listeners.push(cb);
    },
  };
  return { ok: true, recording };
}

/** Essai du démarrage : le moteur enregistre-t-il vraiment une petite toile ? Un moteur
 *  qui annonce le WebM puis refuse au démarrage (WebKitGTK sans GStreamer, OH17) rend faux. */
export async function probeRecording(env: RecordEnv): Promise<boolean> {
  // Page masquée : le moteur peut ne livrer aucune image ; l'essai ne conclut pas et « Enregistrer » reste montré.
  if (env.hidden()) return true;
  const type = recordType((t) => env.supported(t), false);
  if (type === null) return false;
  const canvas = env.canvas(16, 16);
  const ctx = canvas.getContext("2d");
  let stream: MediaStream | null = null;
  try {
    ctx?.fillRect(0, 0, 16, 16);
    stream = env.capture(canvas, FPS);
    const rec = env.recorder(stream, type, VIDEO_BPS);
    let size = 0;
    let failed = false;
    rec.ondataavailable = (e) => {
      size += e.data.size;
    };
    rec.onerror = () => {
      failed = true;
    };
    const stopped = new Promise<void>((ok) => {
      rec.onstop = ok;
    });
    rec.start(PROBE_STEP_MS);
    for (let waited = 0; waited < PROBE_MAX_MS && size === 0 && !failed && !env.hidden(); waited += PROBE_STEP_MS) {
      await env.wait(PROBE_STEP_MS);
      ctx?.fillRect(0, 0, 16, 16);
    }
    rec.stop();
    await stopped;
    // Page masquée en cours d'essai : il ne conclut pas (minuteries ralenties, aucune image).
    return !failed && (size > 0 || env.hidden());
  } catch {
    return false;
  } finally {
    stream?.getTracks().forEach((t) => t.stop());
  }
}

/** Environnement réel : la page, son `MediaRecorder`, son micro. null : pas de `MediaRecorder` ni de `captureStream`. */
export function browserRecordEnv(win: Window & typeof globalThis): RecordEnv | null {
  const doc = win.document;
  const MR = win.MediaRecorder;
  if (typeof MR !== "function" || typeof win.HTMLCanvasElement?.prototype.captureStream !== "function") return null;
  return {
    sources: () => ({
      scene: doc.getElementById("scene") as HTMLCanvasElement | null,
      live: doc.getElementById("interaction") as HTMLCanvasElement | null,
    }),
    canvas: (w, h) => {
      const c = doc.createElement("canvas");
      c.width = w;
      c.height = h;
      return c;
    },
    capture: (c, fps) => c.captureStream(fps),
    combine: (tracks) => new win.MediaStream([...tracks]),
    frame: (cb) => win.requestAnimationFrame(cb),
    cancelFrame: (id) => win.cancelAnimationFrame(id),
    recorder: (stream, type, bps) => new MR(stream, { mimeType: type, videoBitsPerSecond: bps }) as unknown as RecorderLike,
    supported: (t) => typeof MR.isTypeSupported === "function" && MR.isTypeSupported(t),
    microphone: () =>
      win.navigator.mediaDevices?.getUserMedia === undefined
        ? Promise.reject(new Error("micro absent"))
        : win.navigator.mediaDevices.getUserMedia({ audio: true, video: false }),
    hidden: () => doc.visibilityState === "hidden",
    onHidden: (cb) => {
      const on = (): void => {
        if (doc.visibilityState === "hidden") cb();
      };
      doc.addEventListener("visibilitychange", on);
      return () => doc.removeEventListener("visibilitychange", on);
    },
    now: () => win.performance.now(),
    wait: (ms) => new Promise((ok) => win.setTimeout(ok, ms)),
  };
}
