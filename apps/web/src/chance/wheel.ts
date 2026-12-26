// Calcul de la roue du tirage (OH15 ; sorti de `ui/Wheel.tsx` le 2026-12-26, OT88) : mêmes parts et mêmes angles pour la roue
// plate et la roue en relief. Le nom est tiré avant (#13) ; l'angle d'arrêt s'en déduit, jamais l'inverse.
import { randomInt, type RandomSource } from "./random";

export const MAX_PARTS = 40;
export const LABEL_CHARS = 12;

/** Nom écrit sur une part ; le nom entier est montré à l'arrêt. */
export const partLabel = (name: string): string => {
  const c = [...name];
  return c.length > LABEL_CHARS ? `${c.slice(0, LABEL_CHARS - 1).join("")}…` : name;
};

export function wheelParts(pool: readonly number[], chosen: number | null, src: RandomSource, max = MAX_PARTS): number[] {
  if (pool.length <= max) return [...pool];
  if (chosen === null) return pool.slice(0, max);
  const others = pool.filter((i) => i !== chosen);
  for (let k = others.length - 1; k > 0; k--) {
    const j = randomInt(k + 1, src);
    [others[k], others[j]] = [others[j]!, others[k]!];
  }
  const parts = [chosen, ...others.slice(0, max - 1)];
  const at = randomInt(max, src);
  [parts[0], parts[at]] = [parts[at]!, parts[0]!];
  return parts;
}

/** Milieu de la part `k` sur la roue au repos : degrés depuis midi, sens horaire. */
export const partMiddle = (k: number, parts: number): number => ((k + 0.5) * 360) / parts;

/** Rotation (degrés, sens horaire) qui pose le milieu de la part `at` sous le repère du haut, `turns` tours plus loin. */
export function stopAngle(from: number, parts: number, at: number, turns: number): number {
  return Math.ceil(from / 360) * 360 + turns * 360 - partMiddle(at, parts);
}

/** Rang de la part sous le repère du haut quand la roue a tourné de `angle`. */
export function partUnder(angle: number, parts: number): number {
  const back = ((-angle % 360) + 360) % 360;
  return Math.min(parts - 1, Math.floor((back * parts) / 360));
}

/** Moitié gauche, une fois la roue tournée de `angle` : le nom est retourné de 180° pour se lire à l'endroit. */
export const leftHalf = (k: number, parts: number, angle: number): boolean => Math.sin(((partMiddle(k, parts) + angle) * Math.PI) / 180) < -1e-9;

/** Teinte d'une part (0 violet, 1 violet clair, 2 marine) : jamais celle d'une voisine, la première et la dernière comprises. */
export function partTone(k: number, parts: number): 0 | 1 | 2 {
  if (parts % 3 === 1 && k === parts - 1) return 1;
  return (k % 3) as 0 | 1 | 2;
}
