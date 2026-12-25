// OH15 (DA-3) : hasard équitable sans service distant. `crypto.getRandomValues` sur un Uint32Array(1), entier sans biais
// par rejet : limite = floor(2^32 / n) × n ; on retire tant que x ≥ limite, puis x % n. Au plus `MAX_DRAWS` tirages : une
// source qui n'en rend aucun sous la limite est défaillante (erreur claire, jamais de boucle sans fin) ; avec la vraie
// source, 64 rejets de suite ont une probabilité inférieure à 2^-64, et une valeur gardée reste sans biais.
// Source injectable pour les tests.
// Aucun `Math.random` ici ni dans les fenêtres du hasard.
export type RandomSource = () => number;

const RANGE = 2 ** 32;
export const MAX_DRAWS = 64;

export function cryptoSource(c: Pick<Crypto, "getRandomValues"> = globalThis.crypto): RandomSource {
  const buf = new Uint32Array(1);
  return () => {
    c.getRandomValues(buf);
    return buf[0]!;
  };
}

/** Entier de 0 à n − 1, n entier de 1 à 2^32. */
export function randomInt(n: number, src: RandomSource): number {
  if (!Number.isInteger(n) || n < 1 || n > RANGE) throw new RangeError(`randomInt : n hors de 1..2^32 (${n})`);
  const limit = Math.floor(RANGE / n) * n;
  for (let k = 0; k < MAX_DRAWS; k++) {
    const x = src() >>> 0;
    if (x < limit) return x % n;
  }
  throw new Error(`randomInt : aucune valeur sous la limite après ${MAX_DRAWS} essais (source du hasard défaillante)`);
}

/** Un numéro de face par dé, de 1 à `sides[i]` (OT76 : un dé de chaque sorte). */
export function rollDice(sides: readonly number[], src: RandomSource): number[] {
  return sides.map((n) => randomInt(n, src) + 1);
}

/** Un rang du réservoir `pool` (non vide). */
export function drawIndex(pool: readonly number[], src: RandomSource): number {
  return pool[randomInt(pool.length, src)]!;
}
