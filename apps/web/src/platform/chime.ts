// OH14 (DA-5, cadrage #24) : son de fin synthétisé par Web Audio, aucun fichier. Le contexte naît au premier
// « Démarrer » (`unlock`, un geste de l'utilisateur : règle de lecture automatique des navigateurs). Sans Web Audio : rien.
import { audioOpener } from "./audio-context";

export interface ChimePort {
  unlock(): void;
  play(): void;
}
/** Trois notes douces : mi, do, mi. */
export const CHIME_NOTES: readonly { readonly hz: number; readonly at: number }[] = Object.freeze([
  { hz: 659.25, at: 0 },
  { hz: 523.25, at: 0.35 },
  { hz: 659.25, at: 0.7 },
]);
export const CHIME_DECAY_S = 1.2;
export const CHIME_GAIN = 0.2;

export function webChime(win: Window): ChimePort | null {
  const ensure = audioOpener(win);
  if (ensure === null) return null;
  return {
    unlock() {
      ensure();
    },
    play() {
      const c = ensure();
      if (c === null) return;
      try {
        const t0 = c.currentTime;
        for (const n of CHIME_NOTES) {
          const o = c.createOscillator();
          const g = c.createGain();
          o.type = "sine";
          o.frequency.setValueAtTime(n.hz, t0 + n.at);
          g.gain.setValueAtTime(CHIME_GAIN, t0 + n.at);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + n.at + CHIME_DECAY_S);
          o.connect(g);
          g.connect(c.destination);
          o.start(t0 + n.at);
          o.stop(t0 + n.at + CHIME_DECAY_S);
        }
      } catch {
        // Son impossible : la fin reste montrée et annoncée.
      }
    },
  };
}
