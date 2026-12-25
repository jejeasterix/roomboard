import { describe, expect, it, vi } from "vitest";
import { webDiceSound } from "./dice-sound";

/** Contexte audio qui note ce qui est joué. */
function fakeWin() {
  const log = { gains: [] as number[], rates: [] as number[], started: 0, limiter: 0, made: 0, closed: 0, suspended: 0 };
  const param = (put?: (v: number) => void) => ({ value: 0, setValueAtTime: (v: number) => put?.(v), exponentialRampToValueAtTime: () => undefined, setTargetAtTime: () => undefined });
  const node = (extra: object = {}) => ({ connect: (n: unknown) => n, disconnect: () => undefined, ...extra });
  class Ctx {
    state = "running";
    currentTime = 1;
    sampleRate = 8000;
    destination = {};
    constructor() { log.made++; }
    resume = async () => undefined;
    suspend = async () => { log.suspended++; this.state = "suspended"; };
    close = async () => { log.closed++; };
    createBuffer = (_c: number, n: number) => ({ getChannelData: () => new Float32Array(n) });
    createBufferSource = () => node({ buffer: null, playbackRate: param((v) => log.rates.push(v)), start: () => { log.started++; }, stop: () => undefined });
    createOscillator = () => node({ type: "", frequency: param(), start: () => { log.started++; }, stop: () => undefined });
    createBiquadFilter = () => node({ type: "", frequency: param(), Q: param() });
    createGain = () => node({ gain: param((v) => log.gains.push(v)) });
    createDynamicsCompressor = () => { log.limiter++; return node({ threshold: param(), knee: param(), ratio: param(), attack: param(), release: param() }); };
  }
  return { win: { AudioContext: Ctx, setTimeout, clearTimeout } as unknown as Window, log };
}

describe("OT76 : son des dés", () => {
  it("sans Web Audio : null ; rien n'est ouvert avant `unlock`, et un choc d'avant ne sonne pas", () => {
    expect(webDiceSound({} as Window)).toBeNull();
    const { win, log } = fakeWin();
    const s = webDiceSound(win)!;
    s.hit("table", 1);
    expect(log.made).toBe(0);
    s.unlock();
    expect(log.made).toBe(1);
  });
  it("un choc fort sonne plus fort qu'un choc faible ; deux chocs égaux ne sont pas identiques ; un limiteur garde le mélange", () => {
    const { win, log } = fakeWin();
    const s = webDiceSound(win)!;
    s.unlock();
    s.hit("table", 1);
    const loud = Math.max(...log.gains.splice(0));
    s.hit("table", 0.1);
    expect(Math.max(...log.gains)).toBeLessThan(loud / 3);
    log.rates.length = 0;
    for (let i = 0; i < 5; i++) s.hit("die", 0.5);
    expect(new Set(log.rates).size).toBeGreaterThan(3);
    expect(log.limiter).toBe(1);
  });
  it("une rafale de chocs est bornée", () => {
    const { win, log } = fakeWin();
    const s = webDiceSound(win)!;
    s.unlock();
    for (let i = 0; i < 100; i++) s.hit("table", 1);
    expect(log.started).toBeLessThanOrEqual(24);
  });
  it("repos : le contexte est suspendu après le jet ; `close` le ferme", () => {
    vi.useFakeTimers();
    try {
      const { win, log } = fakeWin();
      Object.assign(win, { setTimeout: globalThis.setTimeout, clearTimeout: globalThis.clearTimeout });
      const s = webDiceSound(win)!;
      s.unlock();
      s.rest();
      vi.advanceTimersByTime(2000);
      expect(log.suspended).toBe(1);
      const before = log.started;
      s.hit("table", 1); // endormi : rien n'est mis en attente pour le réveil
      expect(log.started).toBe(before);
      s.close();
      expect(log.closed).toBe(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
