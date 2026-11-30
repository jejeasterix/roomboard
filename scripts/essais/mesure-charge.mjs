// Mesures de temps relues sous charge (ligne 356) : l'aide partagée des essais qui comparent une durée à un seuil
// (oh29-fluidite : glisser d'une page dense ; c8-pot-zones : S6, clic du Pot). Aucun seuil de temps n'est relevé ici : le seuil reste celui de l'essai.
//
// Règle : après une mesure, la 2e valeur de /proc/loadavg (charge sur 5 min), lue avant et après la mesure, dit si la VM était chargée.
//   - mesure dans le seuil : vert, quelle que soit la charge ;
//   - rouge sous CHARGE_MAX (6) : reste un rouge ;
//   - rouge à CHARGE_MAX ou au-dessus : la mesure est rejouée UNE fois, après retour de la charge sous CHARGE_MAX (relue toutes les 30 s,
//     40 min au plus, comme la garde de départ de scripts/regle-charge.sh) ; si la charge ne redescend pas, ou si la mesure rejouée est
//     encore rouge sous une charge haute : NonConcluant, jamais un vert. L'essai sort alors en code 3 (CODE_NON_CONCLUANT) et verifier.sh
//     le dit en clair (essai_mesure).
import { readFileSync } from "node:fs";

export const CHARGE_MAX = 6;
export const PAS_MS = 30_000;
export const ATTENTE_MAX_MS = 40 * 60_000;
export const CODE_NON_CONCLUANT = 3;

/** Mesure qui n'a pu être jugée : la charge est restée haute. Ni un vert, ni un rouge. */
export class NonConcluant extends Error {
  constructor(message, charge) {
    super(message);
    this.charge = charge;
  }
}

/** Charge sur 5 min (2e champ de /proc/loadavg, ou de ROOMBOARD_CHARGE_FICHIER) ; null si illisible. */
export function chargeCinqMin(fichier = process.env.ROOMBOARD_CHARGE_FICHIER || "/proc/loadavg") {
  try {
    const v = Number(readFileSync(fichier, "utf8").trim().split(/\s+/)[1]);
    return Number.isFinite(v) ? v : null;
  } catch {
    return null;
  }
}

const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const haute = (c) => c !== null && c >= CHARGE_MAX;
const plusHaute = (...cs) => cs.reduce((m, c) => (c === null ? m : m === null || c > m ? c : m), null);

/** Attend une charge sous CHARGE_MAX, relue toutes les `pasMs`, `maxMs` au plus. Rend { ok, charge, attenteMs }. */
export async function attendreChargeBasse({ lireCharge = chargeCinqMin, dormir = pause, maintenant = Date.now, pasMs = PAS_MS, maxMs = ATTENTE_MAX_MS } = {}) {
  const debut = maintenant();
  for (;;) {
    const charge = lireCharge();
    if (!haute(charge)) return { ok: true, charge, attenteMs: maintenant() - debut };
    if (maintenant() - debut >= maxMs) return { ok: false, charge, attenteMs: maintenant() - debut };
    console.log(`mesure — charge sur 5 min ${charge} (il faut moins de ${CHARGE_MAX}), nouvel essai dans ${pasMs / 1000} s`);
    await dormir(pasMs);
  }
}

/**
 * Joue `mesurer()` puis `juger(mesure)` (vrai = dans le seuil). Rend { ok, mesure, charge, rejouee } ; `ok: false` = rouge (à l'appelant de le dire).
 * Lève NonConcluant quand la charge empêche de conclure. `mesurer(rejeu)` reçoit true à la mesure rejouée : elle doit pouvoir repartir de l'état de départ.
 */
export async function mesurerSousCharge({ mesurer, juger, lireCharge = chargeCinqMin, ...attente }) {
  const jouer = async (rejeu) => {
    const avant = lireCharge();
    const mesure = await mesurer(rejeu);
    return { mesure, charge: plusHaute(avant, lireCharge()) };
  };
  const une = await jouer(false);
  if (juger(une.mesure)) return { ok: true, ...une, rejouee: false };
  if (!haute(une.charge)) return { ok: false, ...une, rejouee: false };
  console.log(`mesure — rouge sous une charge sur 5 min de ${une.charge} (≥ ${CHARGE_MAX}) : rejouée une fois, dès que la charge sera sous ${CHARGE_MAX}`);
  const a = await attendreChargeBasse({ lireCharge, ...attente });
  if (!a.ok) {
    throw new NonConcluant(`NON CONCLUANT : mesure rouge sous une charge sur 5 min de ${une.charge}, qui ne redescend pas sous ${CHARGE_MAX} en ${Math.round(a.attenteMs / 60_000)} min (dernière lecture ${a.charge}) ; ni vert ni rouge`, a.charge);
  }
  const deux = await jouer(true);
  if (juger(deux.mesure)) return { ok: true, ...deux, rejouee: true };
  if (haute(deux.charge)) throw new NonConcluant(`NON CONCLUANT : mesure rejouée encore rouge, sous une charge sur 5 min de ${deux.charge} (≥ ${CHARGE_MAX}) ; ni vert ni rouge`, deux.charge);
  return { ok: false, ...deux, rejouee: true };
}
