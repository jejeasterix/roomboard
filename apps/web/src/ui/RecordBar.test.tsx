// @vitest-environment happy-dom
import { cleanup, fireEvent, render } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RECORD_SAID, type Recording, type RecordingState, type RecordStart } from "../trace/recording";
import type { Video } from "../trace/video-store";
import { RECORD_LABELS, RecordBar } from "./RecordBar";

function fakeRecording(note: string | null = null) {
  let state: RecordingState = "recording";
  let n = note;
  let cut: string | null = null;
  const cbs: (() => void)[] = [];
  const video = { save: vi.fn(async () => true), drop: vi.fn() };
  const r: Recording & { hide(): void; die(): void } = {
    state: () => state,
    elapsed: () => 12_000,
    note: () => n,
    cutShort: () => cut,
    pause: vi.fn(() => {
      state = "paused";
      cbs.forEach((c) => c());
    }),
    resume: vi.fn(() => {
      state = "recording";
      n = null;
      cbs.forEach((c) => c());
    }),
    stop: vi.fn(async () => {
      state = "stopped";
      return video;
    }),
    onChange: (cb) => {
      cbs.push(cb);
    },
    die: () => {
      state = "stopped";
      n = cut = RECORD_SAID.interrupted;
      cbs.forEach((c) => c());
    },
    hide: () => {
      state = "paused";
      n = RECORD_SAID.hidden;
      cbs.forEach((c) => c());
    },
  };
  return { r, video };
}

const flush = () => new Promise((ok) => setTimeout(ok, 0));

function setup(o: { readonly auto?: boolean; readonly start?: (sound: boolean) => Promise<RecordStart>; readonly save?: (v: Video) => Promise<boolean> } = {}) {
  const mount = document.createElement("div");
  document.body.appendChild(mount);
  const rec = fakeRecording();
  const start = vi.fn(o.start ?? (async () => ({ ok: true as const, recording: rec.r })));
  const save = vi.fn(o.save ?? (async () => true));
  const say = vi.fn();
  const close = vi.fn();
  const leave = vi.fn();
  let toggle: (() => void) | undefined;
  const guards: (() => boolean)[] = [];
  const unguard = vi.fn();
  const guard = vi.fn((pending: () => boolean) => {
    guards.push(pending);
    return unguard;
  });
  const [sound, setSound] = createSignal(false);
  render(() => (
    <RecordBar mount={mount} auto={o.auto ?? false} sound={sound} setSound={setSound} start={start} save={save} say={say} close={close} leave={leave} bind={(t) => (toggle = t)} guard={guard} />
  ));
  const bar = () => mount.querySelector<HTMLElement>("[data-record]")!;
  const button = (label: string) => [...bar().querySelectorAll<HTMLButtonElement>("button")].find((b) => b.textContent?.trim() === label || b.getAttribute("aria-label") === label);
  return { mount, rec, start, save, say, close, leave, bar, button, sound, toggle: () => toggle!(), pending: () => guards[0]!(), unguard };
}

afterEach(() => {
  cleanup();
  document.body.innerHTML = "";
});

describe("RecordBar (OJ61, O19)", () => {
  it("avant le départ : « Avec le micro » (non choisi), « Enregistrer », « Fermer » ; focus sur « Enregistrer »", () => {
    const t = setup();
    expect(t.bar().getAttribute("role")).toBe("toolbar");
    expect(t.button(RECORD_LABELS.mic)!.getAttribute("aria-pressed")).toBe("false");
    expect(t.button(RECORD_LABELS.start)).toBeDefined();
    expect(t.button(RECORD_LABELS.close)).toBeDefined();
    expect(document.activeElement).toBe(t.button(RECORD_LABELS.start));
  });

  it("toucher « Avec le micro », puis « Enregistrer » : départ avec le son ; la barre montre la durée, « Pause » et « Arrêter »", async () => {
    const t = setup();
    fireEvent.click(t.button(RECORD_LABELS.mic)!);
    expect(t.sound()).toBe(true);
    expect(t.button(RECORD_LABELS.mic)!.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(t.button(RECORD_LABELS.start)!);
    await flush();
    expect(t.start).toHaveBeenCalledWith(true);
    expect(t.bar().dataset["phase"]).toBe("recording");
    expect(t.bar().textContent).toContain("0:12");
    expect(t.button(RECORD_LABELS.pause)).toBeDefined();
    expect(t.button(RECORD_LABELS.stop)).toBeDefined();
    expect(t.button(RECORD_LABELS.close)).toBeUndefined();
    // Le bouton touché disparaît : le focus passe à « Pause », où Espace agit aussitôt.
    expect(document.activeElement).toBe(t.button(RECORD_LABELS.pause));
  });

  it("« Pause » puis « Reprendre » ; Espace dans la barre fait de même, même sur « Arrêter »", async () => {
    const t = setup();
    fireEvent.click(t.button(RECORD_LABELS.start)!);
    await flush();
    fireEvent.click(t.button(RECORD_LABELS.pause)!);
    expect(t.rec.r.pause).toHaveBeenCalledTimes(1);
    expect(t.bar().dataset["phase"]).toBe("paused");
    fireEvent.click(t.button(RECORD_LABELS.resume)!);
    expect(t.rec.r.resume).toHaveBeenCalledTimes(1);
    const stop = t.button(RECORD_LABELS.stop)!;
    stop.focus();
    const down = new KeyboardEvent("keydown", { key: " ", code: "Space", bubbles: true, cancelable: true });
    stop.dispatchEvent(down);
    expect(down.defaultPrevented).toBe(true);
    expect(t.rec.r.pause).toHaveBeenCalledTimes(2);
    expect(t.rec.r.stop).not.toHaveBeenCalled();
  });

  it("au doigt (clic avec un nombre d'appuis) : le focus ne bouge pas, aucun anneau de focus après un toucher", async () => {
    const t = setup();
    fireEvent.click(t.button(RECORD_LABELS.start)!, { detail: 1 });
    await flush();
    expect(t.bar().dataset["phase"]).toBe("recording");
    expect(document.activeElement).not.toBe(t.button(RECORD_LABELS.pause));
  });

  it("page cachée : la barre dit la pause en mots simples", async () => {
    const t = setup();
    fireEvent.click(t.button(RECORD_LABELS.start)!);
    await flush();
    t.rec.r.hide();
    expect(t.bar().dataset["phase"]).toBe("paused");
    expect(t.bar().textContent).toContain(RECORD_SAID.hidden);
  });

  it("« Arrêter » : la vidéo part à l'enregistrement, la barre se range et le dit", async () => {
    const t = setup();
    fireEvent.click(t.button(RECORD_LABELS.start)!);
    await flush();
    fireEvent.click(t.button(RECORD_LABELS.stop)!);
    await flush();
    expect(t.save).toHaveBeenCalledWith(t.rec.video);
    expect(t.say).toHaveBeenCalledWith(RECORD_SAID.saved);
    expect(t.close).toHaveBeenCalledTimes(1);
  });

  it("boîte annulée : la vidéo est gardée ; « Enregistrer la vidéo » la repropose, « Jeter » la jette", async () => {
    const answers = [false, false];
    const t = setup({ save: async () => answers.shift() ?? true });
    fireEvent.click(t.button(RECORD_LABELS.start)!);
    await flush();
    fireEvent.click(t.button(RECORD_LABELS.stop)!);
    await flush();
    expect(t.bar().dataset["phase"]).toBe("unsaved");
    expect(t.bar().textContent).toContain(RECORD_SAID.unsaved);
    expect(t.close).not.toHaveBeenCalled();
    fireEvent.click(t.button(RECORD_LABELS.saveAgain)!);
    await flush();
    expect(t.save).toHaveBeenCalledTimes(2);
    fireEvent.click(t.button(RECORD_LABELS.drop)!);
    expect(t.say).toHaveBeenCalledWith(RECORD_SAID.dropped);
    expect(t.rec.video.drop).toHaveBeenCalledTimes(1);
    expect(t.close).toHaveBeenCalledTimes(1);
  });

  it("départ refusé : une phrase simple, la barre reste prête", async () => {
    const t = setup({ start: async () => ({ ok: false, said: RECORD_SAID.failed }) });
    fireEvent.click(t.button(RECORD_LABELS.start)!);
    await flush();
    expect(t.say).toHaveBeenCalledWith(RECORD_SAID.failed);
    expect(t.bar().dataset["phase"]).toBe("ready");
  });

  it("micro refusé : la phrase reste dans la barre pendant l'enregistrement", async () => {
    const rec = fakeRecording(RECORD_SAID.noMic);
    const t = setup({ start: async () => ({ ok: true, recording: rec.r }) });
    fireEvent.click(t.button(RECORD_LABELS.start)!);
    await flush();
    expect(t.bar().textContent).toContain(RECORD_SAID.noMic);
  });

  it("par la touche : départ tout de suite, focus laissé au tableau ; la touche encore : arrêt", async () => {
    const t = setup({ auto: true });
    await flush();
    expect(t.start).toHaveBeenCalledWith(false);
    expect(t.bar().contains(document.activeElement)).toBe(false);
    t.toggle();
    await flush();
    expect(t.rec.r.stop).toHaveBeenCalledTimes(1);
    expect(t.close).toHaveBeenCalledTimes(1);
  });

  it("Échap : prête, la barre se range ; en cours, le focus rend la main au tableau sans arrêter", async () => {
    const t = setup();
    fireEvent.keyDown(t.button(RECORD_LABELS.start)!, { key: "Escape" });
    expect(t.close).toHaveBeenCalledTimes(1);
    cleanup();
    const u = setup();
    fireEvent.click(u.button(RECORD_LABELS.start)!);
    await flush();
    fireEvent.keyDown(u.button(RECORD_LABELS.stop)!, { key: "Escape" });
    expect(u.leave).toHaveBeenCalledTimes(1);
    expect(u.rec.r.stop).not.toHaveBeenCalled();
  });

  it("moteur arrêté seul : la vidéo gardée part quand même à l'enregistrement", async () => {
    const t = setup();
    fireEvent.click(t.button(RECORD_LABELS.start)!);
    await flush();
    t.rec.r.die();
    await flush();
    expect(t.rec.r.stop).toHaveBeenCalled();
    expect(t.save).toHaveBeenCalledWith(t.rec.video);
    expect(t.say.mock.calls).toEqual([[`${RECORD_SAID.saved} ${RECORD_SAID.interrupted}`]]); // une seule phrase : l'avis suivant la cacherait
    expect(t.close).toHaveBeenCalledTimes(1);
  });

  it("fermer la fenêtre : garde tenue tant qu'une vidéo est en cours ou pas encore enregistrée, levée au démontage", async () => {
    const t = setup({ save: async () => false });
    expect(t.pending()).toBe(false);
    fireEvent.click(t.button(RECORD_LABELS.start)!);
    await flush();
    expect(t.pending()).toBe(true);
    fireEvent.click(t.button(RECORD_LABELS.stop)!);
    await flush();
    expect(t.bar().dataset["phase"]).toBe("unsaved");
    expect(t.pending()).toBe(true);
    cleanup();
    expect(t.unguard).toHaveBeenCalledTimes(1);
    expect(t.rec.video.drop).toHaveBeenCalledTimes(1); // OS12 : aucun fichier provisoire ne reste
  });

  it("boîte annulée après un arrêt au clavier : le focus va à « Enregistrer la vidéo »", async () => {
    const t = setup({ save: async () => false });
    fireEvent.click(t.button(RECORD_LABELS.start)!);
    await flush();
    t.button(RECORD_LABELS.stop)!.focus();
    fireEvent.click(t.button(RECORD_LABELS.stop)!);
    await flush();
    await flush();
    expect(document.activeElement).toBe(t.button(RECORD_LABELS.saveAgain));
  });

  it("annonces : la phrase est annoncée, la durée ne l'est pas à chaque seconde", async () => {
    const rec = fakeRecording(RECORD_SAID.noMic);
    const t = setup({ start: async () => ({ ok: true, recording: rec.r }) });
    fireEvent.click(t.button(RECORD_LABELS.start)!);
    await flush();
    expect(t.bar().querySelector(".rb-record-status")!.getAttribute("role")).toBeNull();
    expect(t.bar().querySelector(".rb-record-note")!.getAttribute("role")).toBe("status");
  });

  it("libellés en mots de tous les jours, aucun terme technique", () => {
    const text = Object.values(RECORD_LABELS).join(" ") + Object.values(RECORD_SAID).join(" ");
    expect(/webm|overlay|flux|stream|canvas|toile|MediaRecorder|codec|erreur/i.test(text)).toBe(false);
  });
});
