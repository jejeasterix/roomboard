import { describe, expect, it, vi } from "vitest";
import {
  RECORD_SAID,
  elapsedText,
  probeRecording,
  recordName,
  recordSize,
  recordType,
  startRecording,
  type RecordEnv,
  type RecorderLike,
} from "./recording";

/** Faux `MediaRecorder` : rend un morceau de 3 octets par `requestData` ou à l'arrêt. */
class FakeRecorder implements RecorderLike {
  state: "inactive" | "recording" | "paused" = "inactive";
  mimeType: string;
  ondataavailable: ((e: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  onerror: ((e: unknown) => void) | null = null;
  started: number | undefined;
  constructor(readonly stream: MediaStream, type: string, readonly fail?: string) {
    this.mimeType = type;
  }
  start(slice?: number): void {
    if (this.fail === "start") throw new DOMException("The MediaRecorder is unsupported on this platform", "NotSupportedError");
    this.started = slice;
    this.state = "recording";
  }
  pause(): void {
    this.state = "paused";
  }
  resume(): void {
    this.state = "recording";
  }
  /** Le moteur s'arrête seul (erreur de l'encodeur) : `error`, puis les données, puis `stop`. */
  die(): void {
    this.state = "inactive";
    this.onerror?.(new Event("error"));
    this.ondataavailable?.({ data: new Blob([new Uint8Array([9, 9])]) });
    this.onstop?.();
  }
  stop(): void {
    this.state = "inactive";
    queueMicrotask(() => {
      if (this.fail !== "empty") this.ondataavailable?.({ data: new Blob([new Uint8Array([1, 2, 3])]) });
      this.onstop?.();
    });
  }
}

interface FakeTrack { stopped: boolean; stop(): void; kind: string }
const track = (kind: string): FakeTrack => ({ kind, stopped: false, stop() { this.stopped = true; } });
const fakeStream = (tracks: FakeTrack[]): MediaStream => ({ getTracks: () => tracks, getAudioTracks: () => tracks.filter((t) => t.kind === "audio") }) as unknown as MediaStream;

function env(over: Partial<RecordEnv> & { readonly fail?: string } = {}) {
  const drawn: string[] = [];
  const recorders: FakeRecorder[] = [];
  const frames: ((t?: number) => void)[] = [];
  const hiddenCbs: (() => void)[] = [];
  let hidden = false;
  let t = 1000;
  const videoTrack = track("video");
  const ctx = {
    globalAlpha: 1,
    fillStyle: "",
    fillRect: () => drawn.push("fill"),
    drawImage: (c: { id: string }) => drawn.push(`${c.id}@${ctx.globalAlpha}`),
  };
  const e: RecordEnv = {
    sources: () => ({
      scene: { id: "scene", width: 1280, height: 900 } as unknown as HTMLCanvasElement,
      live: { id: "interaction", width: 1280, height: 900, style: { opacity: "0.5" } } as unknown as HTMLCanvasElement,
    }),
    canvas: (w, h) => ({ width: w, height: h, getContext: () => ctx }) as unknown as HTMLCanvasElement,
    capture: () => fakeStream([videoTrack]),
    combine: (tracks) => fakeStream(tracks as unknown as FakeTrack[]),
    frame: (cb) => {
      frames.push(cb);
      return frames.length;
    },
    cancelFrame: () => undefined,
    recorder: (stream, type) => {
      const r = new FakeRecorder(stream, type, over.fail);
      recorders.push(r);
      return r;
    },
    supported: (type) => type.startsWith("video/webm"),
    microphone: async () => fakeStream([track("audio")]),
    hidden: () => hidden,
    onHidden: (cb) => {
      hiddenCbs.push(cb);
      return () => hiddenCbs.splice(hiddenCbs.indexOf(cb), 1);
    },
    now: () => t,
    wait: async () => undefined,
    ...over,
  };
  return {
    e,
    drawn,
    recorders,
    videoTrack,
    tick: (t?: number) => frames.shift()?.(t),
    advance: (ms: number) => (t += ms),
    hide: () => {
      hidden = true;
      for (const cb of [...hiddenCbs]) cb();
    },
    hiddenCbs,
  };
}

describe("recordType", () => {
  it("prend le WebM du moteur, jamais le MP4", () => {
    expect(recordType((t) => t !== "", false)).toBe("video/webm;codecs=vp8");
    expect(recordType((t) => t === "video/webm" || t.startsWith("video/mp4"), false)).toBe("video/webm");
    expect(recordType((t) => t.startsWith("video/mp4"), false)).toBeNull();
  });
  it("avec le micro : VP8 et Opus d'abord", () => {
    expect(recordType(() => true, true)).toBe("video/webm;codecs=vp8,opus");
    expect(recordType((t) => t === "video/webm", true)).toBe("video/webm");
  });
});

describe("recordName, recordSize, elapsedText", () => {
  it("nom du fichier : date et heure locales, extension .webm", () => {
    expect(recordName(new Date(2026, 11, 6, 9, 5))).toBe("Tableau 2026-12-06 09h05.webm");
  });
  it("taille : celle de la scène, le grand côté borné à 1 920, paire", () => {
    expect(recordSize(1280, 900)).toEqual({ w: 1280, h: 900 });
    expect(recordSize(2560, 1801)).toEqual({ w: 1920, h: 1350 });
    expect(recordSize(1001, 801)).toEqual({ w: 1000, h: 800 });
  });
  it("durée : m:ss, puis h:mm:ss", () => {
    expect(elapsedText(0)).toBe("0:00");
    expect(elapsedText(65_400)).toBe("1:05");
    expect(elapsedText(3_725_000)).toBe("1:02:05");
  });
});

describe("startRecording", () => {
  it("recopie la scène puis le trait vif avec son opacité, à chaque image", async () => {
    const f = env();
    const rec = await startRecording(f.e, { sound: false });
    expect(rec.ok).toBe(true);
    // Une première image tout de suite (la vidéo ne commence pas vide), puis une par image du moteur.
    expect(f.drawn).toEqual(["fill", "scene@1", "interaction@0.5"]);
    f.tick();
    expect(f.drawn).toHaveLength(6);
    expect(f.recorders[0]!.mimeType).toBe("video/webm;codecs=vp8");
    expect(f.recorders[0]!.started).toBe(1000);
  });

  it("au plus 30 images par seconde : un écran à 120 Hz ne recopie pas quatre fois plus", async () => {
    const f = env();
    await startRecording(f.e, { sound: false });
    expect(f.drawn).toHaveLength(3);
    f.tick(1000);
    f.tick(1008);
    f.tick(1016);
    f.tick(1024);
    f.tick(1034);
    expect(f.drawn).toHaveLength(9);
  });

  it("pause, reprise, durée sans la pause, puis un fichier non vide ; tout s'arrête", async () => {
    const f = env();
    const r = await startRecording(f.e, { sound: false });
    if (!r.ok) throw new Error("refus");
    const rec = r.recording;
    f.advance(2000);
    rec.pause();
    expect(rec.state()).toBe("paused");
    f.advance(5000);
    expect(rec.elapsed()).toBe(2000);
    rec.resume();
    f.advance(1000);
    expect(rec.elapsed()).toBe(3000);
    const blob = await rec.stop();
    expect(blob.size).toBe(3);
    expect(blob.type).toBe("video/webm;codecs=vp8");
    expect(f.videoTrack.stopped).toBe(true);
    expect(f.hiddenCbs).toHaveLength(0);
    expect(rec.state()).toBe("stopped");
  });

  it("page masquée : pause seule, raison gardée ; reprise à la main", async () => {
    const f = env();
    const r = await startRecording(f.e, { sound: false });
    if (!r.ok) throw new Error("refus");
    const seen = vi.fn();
    r.recording.onChange(seen);
    f.hide();
    expect(r.recording.state()).toBe("paused");
    expect(r.recording.note()).toBe(RECORD_SAID.hidden);
    expect(seen).toHaveBeenCalled();
    r.recording.resume();
    expect(r.recording.state()).toBe("recording");
    expect(r.recording.note()).toBeNull();
  });

  it("moteur arrêté seul : l'état passe à « stopped », la phrase le dit, stop() rend la vidéo et libère tout", async () => {
    const f = env();
    const r = await startRecording(f.e, { sound: false });
    if (!r.ok) throw new Error("refus");
    const seen = vi.fn();
    r.recording.onChange(seen);
    f.recorders[0]!.die();
    expect(r.recording.state()).toBe("stopped");
    expect(r.recording.note()).toBe(RECORD_SAID.interrupted);
    expect(seen).toHaveBeenCalled();
    expect(() => r.recording.pause()).not.toThrow();
    const blob = await r.recording.stop();
    expect(blob.size).toBe(2);
    expect(f.videoTrack.stopped).toBe(true);
    expect(f.hiddenCbs).toHaveLength(0);
  });

  it("page déjà masquée au départ : refus en mots simples", async () => {
    const f = env({ hidden: () => true });
    expect(await startRecording(f.e, { sound: false })).toEqual({ ok: false, said: RECORD_SAID.hiddenStart });
  });

  it("avec le micro : la piste du son rejoint la vidéo, puis s'arrête avec elle", async () => {
    const f = env();
    const r = await startRecording(f.e, { sound: true });
    if (!r.ok) throw new Error("refus");
    expect(f.recorders[0]!.mimeType).toBe("video/webm;codecs=vp8,opus");
    const tracks = f.recorders[0]!.stream.getTracks() as unknown as FakeTrack[];
    expect(tracks.map((t) => t.kind)).toEqual(["video", "audio"]);
    expect(r.recording.note()).toBeNull();
    await r.recording.stop();
    expect(tracks.every((t) => t.stopped)).toBe(true);
  });

  it("micro refusé : vidéo sans le son, avec une phrase claire", async () => {
    const f = env({ microphone: async () => Promise.reject(new DOMException("denied", "NotAllowedError")) });
    const r = await startRecording(f.e, { sound: true });
    if (!r.ok) throw new Error("refus");
    expect(f.recorders[0]!.mimeType).toBe("video/webm;codecs=vp8");
    expect(r.recording.note()).toBe(RECORD_SAID.noMic);
  });

  it("moteur qui refuse au démarrage : aucun message technique, tout est rendu", async () => {
    const f = env({ fail: "start" });
    expect(await startRecording(f.e, { sound: false })).toEqual({ ok: false, said: RECORD_SAID.failed });
    expect(f.videoTrack.stopped).toBe(true);
  });

  it("aucune scène : refus", async () => {
    const f = env({ sources: () => ({ scene: null, live: null }) });
    expect(await startRecording(f.e, { sound: false })).toEqual({ ok: false, said: RECORD_SAID.failed });
  });
});

describe("probeRecording", () => {
  it("oui : le moteur enregistre vraiment une fraction de seconde", async () => {
    expect(await probeRecording(env().e)).toBe(true);
  });
  it("non : type absent, démarrage refusé, ou rien d'écrit", async () => {
    expect(await probeRecording(env({ supported: () => false }).e)).toBe(false);
    expect(await probeRecording(env({ fail: "start" }).e)).toBe(false);
    expect(await probeRecording(env({ fail: "empty" }).e)).toBe(false);
  });
  it("page masquée au démarrage : l'essai ne conclut pas, « Enregistrer » reste montré", async () => {
    expect(await probeRecording(env({ hidden: () => true, fail: "start" }).e)).toBe(true);
  });
});

describe("OS15 (E3-11)", () => {
  it("scène redimensionnée en cours d'enregistrement : dessinée à son rapport, centrée", async () => {
    const calls: unknown[][] = [];
    let scene = { id: "scene", width: 1000, height: 500 };
    const ctx = { globalAlpha: 1, fillStyle: "", fillRect: () => undefined, drawImage: (...a: unknown[]) => calls.push(a.slice(1)) };
    const s = env({
      sources: () => ({ scene: scene as unknown as HTMLCanvasElement, live: null }),
      canvas: (w, h) => ({ width: w, height: h, getContext: () => ctx }) as unknown as HTMLCanvasElement,
    });
    await startRecording(s.e, { sound: false });
    expect(calls.at(-1)).toEqual([0, 0, 1000, 500]);
    scene = { id: "scene", width: 500, height: 500 };
    s.tick();
    expect(calls.at(-1)).toEqual([250, 0, 500, 500]);
  });
});
