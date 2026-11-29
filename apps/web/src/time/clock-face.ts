// OH14 (DA-2, cadrage #20 à #22) : horloge sans DOM. Heure actuelle sur 24 h (lue par l'appelant sur `new Date()`),
// exercice sur 12 h comme le cadran ; la date et le hasard arrivent en paramètre.
export type ClockLook = "hands" | "digits" | "both";
export interface ClockState {
  readonly look: ClockLook;
  readonly exercise: boolean;
  /** Heure de l'exercice, minutes depuis 12 h (0 à 719) ; sans effet en heure actuelle. */
  readonly minutes: number;
}
export interface HandAngles { readonly hour: number; readonly minute: number; readonly second: number | null }
export const HALF_DAY = 720;
/** Un appui à plus de 60 % du rayon prend l'aiguille des minutes. */
export const MINUTE_HAND_ZONE = 0.6;

const mod = (v: number, n: number): number => ((v % n) + n) % n;
const pad2 = (n: number): string => String(n).padStart(2, "0");

export const newClock = (): ClockState => ({ look: "hands", exercise: false, minutes: 0 });
export const realMinutes = (d: Date): number => d.getHours() * 60 + d.getMinutes();
export const exerciseStart = (d: Date): number => Math.floor(mod(realMinutes(d), HALF_DAY) / 5) * 5;

export function setExercise(s: ClockState, on: boolean, d: Date): ClockState {
  if (on === s.exercise) return s;
  return on ? { ...s, exercise: true, minutes: exerciseStart(d) } : { ...s, exercise: false };
}

/** Flèches : 5 min ; en heure actuelle, passe en exercice depuis l'heure arrondie. */
export function stepClock(s: ClockState, by: 5 | -5, d: Date): ClockState {
  const base = s.exercise ? s.minutes : exerciseStart(d);
  return { ...s, exercise: true, minutes: mod(base + by, HALF_DAY) };
}

/** H : un multiple de 5 min tiré parmi les 143 autres que l'heure montrée. */
export function randomClock(s: ClockState, rng: () => number, d: Date): ClockState {
  const base = s.exercise ? s.minutes : exerciseStart(d);
  const slots = HALF_DAY / 5;
  let pick = Math.min(slots - 2, Math.floor(rng() * (slots - 1))) * 5;
  if (pick >= base) pick += 5;
  return { ...s, exercise: true, minutes: mod(pick, HALF_DAY) };
}

export function handAngles(min: number, sec?: number): HandAngles {
  const m = mod(min, HALF_DAY);
  return {
    hour: (m / HALF_DAY) * 360,
    minute: (mod(m, 60) / 60) * 360 + (sec === undefined ? 0 : sec / 10),
    second: sec === undefined ? null : sec * 6,
  };
}

/** Angle d'un point vu du centre, en degrés, sens horaire depuis 12 (y vers le bas). */
export const angleOf = (dx: number, dy: number): number => mod((Math.atan2(dx, -dy) * 180) / Math.PI, 360);

export const handAt = (r: number, radius: number): "minute" | "hour" => (r > MINUTE_HAND_ZONE * radius ? "minute" : "hour");

/** L'aiguille des minutes suit le doigt (arrondi à la minute) ; l'heure suit au passage du 12. */
export function dragMinute(min: number, angleDeg: number): number {
  const target = mod(Math.round(angleDeg / 6), 60);
  let d = target - mod(min, 60);
  if (d > 30) d -= 60;
  else if (d <= -30) d += 60;
  return mod(min + d, HALF_DAY);
}

/** L'aiguille des heures donne l'heure, arrondie à 5 min. */
export const dragHour = (angleDeg: number): number => mod(Math.round((mod(angleDeg, 360) * 2) / 5) * 5, HALF_DAY);

export function formatClock(min: number, h24: boolean): string {
  const m = mod(Math.floor(min), h24 ? 2 * HALF_DAY : HALF_DAY);
  const h = Math.floor(m / 60);
  return h24 ? `${pad2(h)}:${pad2(m % 60)}` : `${h === 0 ? 12 : h}:${pad2(m % 60)}`;
}

/** Nom du cadran pour les lecteurs d'écran. */
export function spokenTime(min: number, h24: boolean): string {
  const m = mod(Math.floor(min), h24 ? 2 * HALF_DAY : HALF_DAY);
  const h = Math.floor(m / 60);
  const hh = h24 ? h : h === 0 ? 12 : h;
  return m % 60 === 0 ? `Il est ${hh} h` : `Il est ${hh} h ${pad2(m % 60)}`;
}
