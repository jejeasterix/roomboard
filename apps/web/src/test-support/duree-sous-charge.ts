// Ligne 376 : un test unitaire qui compare une durée à un seuil passe par la garde de charge des essais navigateur
// (scripts/essais/mesure-charge.mjs, ligne 356), jamais par un `expect(performance.now() - t0).toBeLessThan(…)` nu.
// Règle, la même : dans le seuil = vert quelle que soit la charge ; rouge sous CHARGE_MAX (6) sur 5 min = rouge ;
// rouge à CHARGE_MAX ou au-dessus = rejoué UNE fois dès que la charge redescend, sinon NON CONCLUANT (le test échoue avec ces mots : jamais un vert).
// Aucun seuil de temps n'est relevé ici : la limite reste celle du test. L'attente est courte (30 s au plus) : un test unitaire ne tient pas 40 min ;
// le test qui s'en sert déclare DELAI_TEST_MS comme délai, pour que l'attente tienne dans son délai.
import { mesurerSousCharge, CHARGE_MAX, type Attente } from "../../../../scripts/essais/mesure-charge.mjs";

export const ATTENTE_TEST_MS = 30_000;
export const DELAI_TEST_MS = 2 * ATTENTE_TEST_MS + 30_000; // attente + mesure rejouée + marge

/**
 * Joue `mesurer()` (qui rend sa durée en ms et repart de zéro à chaque appel : elle peut être rejouée) et exige qu'elle soit sous `limiteMs`.
 * Rend la durée retenue ; lève une erreur de test si rouge sous charge basse, ou « NON CONCLUANT » si la charge empêche de conclure.
 */
export async function dureeSousLimite(limiteMs: number, mesurer: () => number | Promise<number>, attente: Attente = {}): Promise<number> {
  const r = await mesurerSousCharge<number>({ mesurer: () => mesurer(), juger: (ms) => ms < limiteMs, pasMs: 3_000, maxMs: ATTENTE_TEST_MS, ...attente });
  if (!r.ok) throw new Error(`durée ${Math.round(r.mesure)} ms, limite ${limiteMs} ms, charge sur 5 min ${r.charge ?? "illisible"} (sous ${CHARGE_MAX}) : rouge${r.rejouee ? " après un rejeu" : ""}`);
  return r.mesure;
}

/** Chronomètre `f` : sa durée en ms. */
export async function chronometrer(f: () => void | Promise<void>): Promise<number> {
  const t0 = performance.now();
  await f();
  return performance.now() - t0;
}
