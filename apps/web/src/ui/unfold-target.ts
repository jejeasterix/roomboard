/**
 * OH49 M14 : dernière valeur de dépliage demandée (comme `solidTrail` pour la rotation). Un pas ← → part de cette valeur
 * tant qu'une écriture ou une animation n'est pas finie : deux appuis rapides font deux pas, pas un seul.
 */
import { UNFOLD_STEP } from "../engine/maths/solids";

export interface UnfoldTarget {
  /** Note la demande `t` ; l'oublie quand `done` est réglée, si aucune demande plus récente ne l'a remplacée. */
  track(t: number, done: Promise<void>): Promise<void>;
  /** Dernière demande non terminée, `null` si rien n'est en cours. */
  current(): number | null;
  /** Un pas de `d` × `UNFOLD_STEP` depuis la dernière demande (ou `written`, le réglage écrit, si rien n'est en cours). */
  step(written: number, d: -1 | 1, write: (t: number) => Promise<void>): Promise<void>;
}

export function createUnfoldTarget(): UnfoldTarget {
  let target: number | null = null;
  let token = 0;
  const track = (t: number, done: Promise<void>): Promise<void> => {
    target = t;
    const mine = ++token;
    return done.finally(() => { if (mine === token) target = null; });
  };
  return {
    track,
    current: () => target,
    step(written, d, write) {
      const next = Math.min(1, Math.max(0, Math.round(((target ?? written) + d * UNFOLD_STEP) * 1e4) / 1e4));
      return track(next, write(next));
    },
  };
}
