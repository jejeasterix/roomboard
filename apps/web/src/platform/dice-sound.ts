// OT76 : bruit des dés, fabriqué par Web Audio, aucun fichier. Un choc = un claquement (bruit très court, filtré autour d'une
// note propre à la matière) et un corps (note qui tombe vite) : grave et sourd sur la table, clair entre deux dés. Force,
// hauteur et timbre changent un peu à chaque choc ; un limiteur garde six dés sous la saturation.
import type { Hit } from "../chance/dice/physics";
import { audioOpener } from "./audio-context";

export interface DiceSoundPort {
  /** Dans un geste de l'utilisateur : ouvre ou réveille le son. */
  unlock(): void;
  /** `strength` de 0 à 1. Muet avant `unlock`. */
  hit(on: Hit, strength: number): void;
  /** Le jet est fini : le son s'endort une fois les derniers chocs éteints. */
  rest(): void;
  close(): void;
}

const TONE: Readonly<Record<Hit, { readonly click: number; readonly q: number; readonly body: number; readonly fall: number; readonly level: number }>> = {
  table: { click: 1500, q: 1.1, body: 210, fall: 0.075, level: 0.9 },
  edge: { click: 1100, q: 0.9, body: 160, fall: 0.06, level: 0.6 },
  die: { click: 3100, q: 2.6, body: 1250, fall: 0.03, level: 0.55 },
};
/** Deux sources par choc : douze chocs au plus à la fois. */
const VOICES = 12;
const TAIL_S = 0.16;
const SLEEP_MS = 1200;

export function webDiceSound(win: Window): DiceSoundPort | null {
  const open = audioOpener(win);
  if (open === null) return null;
  let kit: { ctx: AudioContext; out: AudioNode; noise: AudioBuffer } | null = null;
  let busy: number[] = [];
  let timer: number | undefined;
  /** Écart de timbre : aucune valeur du jeu n'en dépend. */
  let seed = 1;
  const vary = (span: number): number => {
    seed = (Math.imul(seed, 48271) >>> 0) % 0x7fffffff;
    return 1 - span + (2 * span * seed) / 0x7fffffff;
  };
  const start = (): typeof kit => {
    const ctx = open();
    if (ctx === null || kit !== null) return kit;
    const out = ctx.createDynamicsCompressor();
    out.threshold.value = -14;
    out.knee.value = 10;
    out.ratio.value = 12;
    out.attack.value = 0.002;
    out.release.value = 0.09;
    out.connect(ctx.destination);
    const noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.2), ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = vary(1) - 1;
    return (kit = { ctx, out, noise });
  };
  return {
    unlock() {
      win.clearTimeout(timer);
      start();
    },
    hit(on, strength) {
      // Endormi : un choc programmé maintenant sonnerait au réveil, avec tous les autres.
      if (kit === null || kit.ctx.state !== "running") return;
      const { ctx, out, noise } = kit;
      const t = ctx.currentTime;
      busy = busy.filter((end) => end > t);
      if (busy.length >= VOICES) return;
      busy.push(t + TAIL_S);
      const tone = TONE[on];
      const level = tone.level * Math.min(1, Math.max(0.02, strength)) ** 1.25 * vary(0.12);
      try {
        const click = ctx.createBufferSource();
        click.buffer = noise;
        click.playbackRate.setValueAtTime(vary(0.2), t);
        const band = ctx.createBiquadFilter();
        band.type = "bandpass";
        // Un choc fort sonne plus clair.
        band.frequency.setValueAtTime(tone.click * vary(0.18) * (0.75 + 0.5 * strength), t);
        band.Q.setValueAtTime(tone.q, t);
        const g1 = ctx.createGain();
        g1.gain.setValueAtTime(level, t);
        g1.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
        click.connect(band);
        band.connect(g1);
        g1.connect(out);
        click.start(t);
        click.stop(t + 0.06);
        const body = ctx.createOscillator();
        body.type = "triangle";
        const note = tone.body * vary(0.12);
        body.frequency.setValueAtTime(note * 1.5, t);
        body.frequency.exponentialRampToValueAtTime(note, t + 0.02);
        const g2 = ctx.createGain();
        g2.gain.setValueAtTime(level * 0.55, t);
        g2.gain.exponentialRampToValueAtTime(0.0001, t + tone.fall);
        body.connect(g2);
        g2.connect(out);
        body.start(t);
        body.stop(t + TAIL_S);
      } catch {
        // Son impossible : le jet se voit quand même.
      }
    },
    rest() {
      win.clearTimeout(timer);
      timer = win.setTimeout(() => void kit?.ctx.suspend().catch(() => undefined), SLEEP_MS);
    },
    close() {
      win.clearTimeout(timer);
      void kit?.ctx.close().catch(() => undefined);
      kit = null;
    },
  };
}
