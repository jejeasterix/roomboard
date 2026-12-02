/**
 * Effets d'image (OJ9) : domaine, neutres et encodage. Module pur. Le cœur Rust garde UN entier (0 à 2^53 − 1, 0 = neutre
 * = clé absente) sans le décoder : ce module est seul à en connaître la forme (base mixte, chiffres du poids faible au
 * poids fort : filtre 8, intensité 20, saturation 201, flou 101, coins 101, force d'ombre 101, décalage d'ombre 101,
 * épaisseur de contour 21, couleur de contour 75).
 */
import type { ImageEffects, ImageFilter } from "./api";
import { OPEN_COLOR } from "../ui/open-color";

const FILTERS: readonly ImageFilter[] = ["bw", "sepia", "warm", "cool", "vivid", "soft", "faded"];
/** Palette aplatie ligne par ligne : seules couleurs de contour encodables. */
const PALETTE: readonly string[] = OPEN_COLOR.flat();
const BASES = [8, 20, 201, 101, 101, 101, 101, 21, PALETTE.length] as const;
/** Plus grand entier exact d'un nombre de JS. */
const MAX_SAFE = Number.MAX_SAFE_INTEGER;
const intIn = (v: unknown, lo: number, hi: number): v is number => typeof v === "number" && Number.isInteger(v) && v >= lo && v <= hi;

/** Domaine de la conception, neutres retirés (I4) ; ordre fixe des clés ; hors domaine, un champ est lu absent (U3) ;
 *  `amount` arrondi au multiple de 5 le plus proche (5 à 100) ; contour hors palette retiré ; aucun champ restant :
 *  `undefined`. */
export function cleanEffects(v: unknown): ImageEffects | undefined {
  if (typeof v !== "object" || v === null || Array.isArray(v)) return undefined;
  const r = v as Readonly<Record<string, unknown>>;
  const pair = (x: unknown): readonly unknown[] | null => (Array.isArray(x) && x.length === 2 ? x : null);
  const filter = FILTERS.find((f) => f === r["filter"]);
  const a = intIn(r["amount"], 1, 100) ? Math.max(5, Math.round(r["amount"] / 5) * 5) : 100;
  const amount = filter !== undefined && a < 100 ? a : undefined;
  const sat = intIn(r["saturation"], -100, 100) && r["saturation"] !== 0 ? r["saturation"] : undefined;
  const blur = intIn(r["blur"], 1, 100) ? r["blur"] : undefined;
  const corners = intIn(r["corners"], 1, 100) ? r["corners"] : undefined;
  const s = pair(r["shadow"]);
  const shadow = s !== null && intIn(s[0], 1, 100) && intIn(s[1], 0, 100) ? ([s[0], s[1]] as const) : undefined;
  const o = pair(r["outline"]);
  const outline = o !== null && intIn(o[0], 1, 20) && typeof o[1] === "string" && PALETTE.includes(o[1]) ? ([o[0], o[1]] as const) : undefined;
  const out: ImageEffects = {
    ...(filter !== undefined ? { filter } : {}),
    ...(amount !== undefined ? { amount } : {}),
    ...(sat !== undefined ? { saturation: sat } : {}),
    ...(blur !== undefined ? { blur } : {}),
    ...(corners !== undefined ? { corners } : {}),
    ...(shadow !== undefined ? { shadow } : {}),
    ...(outline !== undefined ? { outline } : {}),
  };
  return Object.keys(out).length > 0 ? out : undefined;
}

/** Entier stocké par le cœur ; 0 pour un état neutre. Deux états égaux donnent le même entier. */
export function encodeEffects(e: ImageEffects | undefined): number {
  const c = cleanEffects(e);
  if (c === undefined) return 0;
  const digits = [
    c.filter === undefined ? 0 : FILTERS.indexOf(c.filter) + 1,
    (100 - (c.amount ?? 100)) / 5,
    (c.saturation ?? 0) >= 0 ? (c.saturation ?? 0) : 100 - (c.saturation ?? 0),
    c.blur ?? 0,
    c.corners ?? 0,
    c.shadow?.[0] ?? 0,
    c.shadow?.[1] ?? 0,
    c.outline?.[0] ?? 0,
    c.outline === undefined ? 0 : PALETTE.indexOf(c.outline[1]),
  ];
  let n = 0;
  for (let i = BASES.length - 1; i >= 0; i--) n = n * BASES[i]! + digits[i]!;
  return n;
}

/** Relecture tolérante : nombre illisible, hors domaine ou à chiffre hors domaine = absent, jamais d'exception. */
export function decodeEffects(n: unknown): ImageEffects | undefined {
  if (!intIn(n, 1, MAX_SAFE)) return undefined;
  const d: number[] = [];
  let rest: number = n;
  for (const b of BASES) {
    const digit = rest % b;
    d.push(digit);
    rest = (rest - digit) / b;
  }
  const [f, am, sat, blur, corners, ss, so, ow, oc] = d as [number, number, number, number, number, number, number, number, number];
  if (rest !== 0 || (f === 0 && am !== 0) || (ss === 0 && so !== 0) || (ow === 0 && oc !== 0)) return undefined;
  const e = cleanEffects({
    ...(f > 0 ? { filter: FILTERS[f - 1] } : {}),
    amount: 100 - am * 5,
    saturation: sat <= 100 ? sat : 100 - sat,
    blur,
    corners,
    ...(ss > 0 ? { shadow: [ss, so] } : {}),
    ...(ow > 0 ? { outline: [ow, PALETTE[oc]] } : {}),
  });
  return e;
}
