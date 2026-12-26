// OH14 (DA-5, cadrage #24) : son de fin synthétisé par Web Audio, aucun fichier. Le contexte naît au premier
// « Démarrer » (`unlock`, un geste de l'utilisateur : règle de lecture automatique des navigateurs). Sans Web Audio : rien.
// OT87 (D10) : les signaux d'une séance par intervalles sortent du même port, avec leurs propres notes.
import type { Cue } from "../time/intervals";
import { audioOpener } from "./audio-context";

export interface ChimePort {
  unlock(): void;
  /** Sans argument : le son de fin. */
  play(cue?: Cue): void;
}
interface Note { readonly hz: number; readonly at: number }
interface Sound { readonly notes: readonly Note[]; readonly decay: number; readonly gain: number }
/** Trois notes douces : mi, do, mi. */
export const CHIME_NOTES: readonly Note[] = Object.freeze([
  { hz: 659.25, at: 0 },
  { hz: 523.25, at: 0.35 },
  { hz: 659.25, at: 0.7 },
]);
export const CHIME_DECAY_S = 1.2;
export const CHIME_GAIN = 0.2;
/** Bref et neutre avant le changement ; deux notes qui montent pour l'effort ; deux notes graves qui descendent pour le repos. */
export const CUES: Readonly<Record<Cue, Sound>> = Object.freeze({
  tick: { notes: [{ hz: 880, at: 0 }], decay: 0.15, gain: 0.25 },
  work: { notes: [{ hz: 784, at: 0 }, { hz: 1174.66, at: 0.14 }], decay: 0.5, gain: 0.35 },
  rest: { notes: [{ hz: 440, at: 0 }, { hz: 293.66, at: 0.22 }], decay: 0.8, gain: 0.35 },
  end: { notes: CHIME_NOTES, decay: CHIME_DECAY_S, gain: CHIME_GAIN },
});

export function webChime(win: Window): ChimePort | null {
  const ensure = audioOpener(win);
  if (ensure === null) return null;
  return {
    unlock() {
      ensure();
    },
    play(cue = "end") {
      const c = ensure();
      if (c === null) return;
      try {
        const t0 = c.currentTime;
        const { notes, decay, gain } = CUES[cue];
        for (const n of notes) {
          const o = c.createOscillator();
          const g = c.createGain();
          o.type = "sine";
          o.frequency.setValueAtTime(n.hz, t0 + n.at);
          g.gain.setValueAtTime(gain, t0 + n.at);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + n.at + decay);
          o.connect(g);
          g.connect(c.destination);
          o.start(t0 + n.at);
          o.stop(t0 + n.at + decay);
        }
      } catch {
        // Son impossible : la fin reste montrée et annoncée.
      }
    },
  };
}
