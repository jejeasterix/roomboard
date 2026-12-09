/**
 * OH49 M14 : dernière valeur de dépliage demandée (comme `solidTrail` pour la rotation), rattachée à un solide (clé :
 * onglet + id de l'élément). Un pas ← → part de cette valeur tant qu'une écriture ou une animation n'est pas finie :
 * deux appuis rapides font deux pas, pas un seul. Un autre solide ou un autre onglet ne la voit pas.
 * La cible est un signal : le libellé « Déplier » / « Replier » se recalcule quand elle change.
 */
import { createSignal } from "solid-js";
import { UNFOLD_STEP } from "../engine/maths/solids";

export interface UnfoldTarget {
  /** Note la demande `t` pour `key` ; l'oublie quand `done` est réglée, si aucune demande plus récente ne l'a remplacée. */
  track(key: string, t: number, done: Promise<void>): Promise<void>;
  /** Dernière demande non terminée pour `key`, `null` si rien n'est en cours pour ce solide. */
  current(key: string): number | null;
  /** Un pas de `d` × `UNFOLD_STEP` depuis la dernière demande de `key` (ou `written`, le réglage écrit, si rien n'est en cours). */
  step(key: string, written: number, d: -1 | 1, write: (t: number) => Promise<void>): Promise<void>;
}

export function createUnfoldTarget(): UnfoldTarget {
  const [target, setTarget] = createSignal<{ readonly key: string; readonly t: number } | null>(null);
  let token = 0;
  const current = (key: string): number | null => {
    const c = target();
    return c !== null && c.key === key ? c.t : null;
  };
  const track = (key: string, t: number, done: Promise<void>): Promise<void> => {
    setTarget({ key, t });
    const mine = ++token;
    return done.finally(() => { if (mine === token) setTarget(null); });
  };
  return {
    track,
    current,
    step(key, written, d, write) {
      const next = Math.min(1, Math.max(0, Math.round(((current(key) ?? written) + d * UNFOLD_STEP) * 1e4) / 1e4));
      return track(key, next, write(next));
    },
  };
}
