import { describe, expect, it, vi } from "vitest";
import { CHIME_DECAY_S, CHIME_GAIN, CHIME_NOTES, CUES, webChime } from "./chime";

let made = 0;
class FakeCtx {
  state = "suspended";
  currentTime = 10;
  destination = {};
  oscs: { type: string; hz: number; at: number; stop: number }[] = [];
  gains: { set: [number, number][]; ramp: [number, number][] }[] = [];
  resume = vi.fn(async () => { this.state = "running"; });
  constructor() { made += 1; }
  createOscillator() {
    const o = { type: "", hz: 0, at: -1, stop: -1 };
    this.oscs.push(o);
    return {
      set type(v: string) { o.type = v; },
      frequency: { setValueAtTime: (v: number) => { o.hz = v; } },
      connect: () => undefined,
      start: (t: number) => { o.at = t; },
      stop: (t: number) => { o.stop = t; },
    };
  }
  createGain() {
    const g = { set: [] as [number, number][], ramp: [] as [number, number][] };
    this.gains.push(g);
    return {
      gain: { setValueAtTime: (v: number, t: number) => g.set.push([v, t]), exponentialRampToValueAtTime: (v: number, t: number) => g.ramp.push([v, t]) },
      connect: () => undefined,
    };
  }
}
const winWith = (ctor: unknown, key = "AudioContext") => ({ [key]: ctor }) as unknown as Window;

describe("son de fin (OH14, DA-5, #24)", () => {
  it("sans Web Audio : null, sans erreur", () => {
    expect(webChime({} as Window)).toBeNull();
  });
  it("webkitAudioContext accepté", () => {
    expect(webChime(winWith(FakeCtx, "webkitAudioContext"))).not.toBeNull();
  });
  it("unlock crée et reprend le contexte, une seule fois", () => {
    made = 0;
    const port = webChime(winWith(FakeCtx))!;
    expect(made).toBe(0);
    port.unlock();
    port.unlock();
    expect(made).toBe(1);
  });
  it("play : trois notes mi, do, mi à 0, 0,35 et 0,7 s, sinus, gain 0,2, déclin 1,2 s", () => {
    let ctx: FakeCtx | null = null;
    class Spy extends FakeCtx { constructor() { super(); ctx = this; } }
    const port = webChime(winWith(Spy))!;
    port.unlock();
    port.play();
    expect(CHIME_NOTES.map((n) => [n.hz, n.at])).toEqual([[659.25, 0], [523.25, 0.35], [659.25, 0.7]]);
    expect(ctx!.oscs.map((o) => [o.type, o.hz, o.at, o.stop])).toEqual(CHIME_NOTES.map((n) => ["sine", n.hz, 10 + n.at, 10 + n.at + CHIME_DECAY_S]));
    expect(ctx!.gains.map((g) => g.set[0])).toEqual(CHIME_NOTES.map((n) => [CHIME_GAIN, 10 + n.at]));
    expect(ctx!.gains.every((g) => g.ramp.length === 1)).toBe(true);
  });
  it("OT87 : l'effort et le repos ne sonnent pas pareil, le signal des dernières secondes est bref", () => {
    let ctx: FakeCtx | null = null;
    class Spy extends FakeCtx { constructor() { super(); ctx = this; } }
    const port = webChime(winWith(Spy))!;
    const heard = (cue: "tick" | "work" | "rest"): number[] => { ctx?.oscs.splice(0); port.play(cue); return ctx!.oscs.map((o) => o.hz); };
    const [work, rest, tick] = [heard("work"), heard("rest"), heard("tick")];
    expect(work[1]).toBeGreaterThan(work[0]!);
    expect(rest[1]).toBeLessThan(rest[0]!);
    expect(Math.max(...rest)).toBeLessThan(Math.min(...work));
    expect(tick).toHaveLength(1);
    expect(CUES.tick.decay).toBeLessThan(0.3);
  });
  it("play sans unlock crée le contexte", () => {
    made = 0;
    webChime(winWith(FakeCtx))!.play();
    expect(made).toBe(1);
  });
  it("contexte qui refuse de naître : play ne lève pas", () => {
    class Broken { constructor() { throw new Error("refusé"); } }
    const port = webChime(winWith(Broken))!;
    expect(() => { port.unlock(); port.play(); }).not.toThrow();
  });
});
