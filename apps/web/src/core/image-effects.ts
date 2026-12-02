/**
 * Effets d'image (OJ9) : domaine, neutres et chaîne canonique. Module pur. Le cœur Rust garde la chaîne telle quelle,
 * sans la lire : ce module est seul à en connaître la forme.
 */
import type { ImageEffects, ImageFilter } from "./api";

const FILTERS: readonly string[] = ["bw", "sepia", "warm", "cool", "vivid", "soft", "faded"];
const intIn = (v: unknown, lo: number, hi: number): v is number => typeof v === "number" && Number.isInteger(v) && v >= lo && v <= hi;

/** Domaine de la conception, neutres retirés (I4) ; ordre fixe des clés ; hors domaine, un champ est lu absent (U3) ;
 *  aucun champ restant : `undefined`. */
export function cleanEffects(v: unknown): ImageEffects | undefined {
  if (typeof v !== "object" || v === null || Array.isArray(v)) return undefined;
  const r = v as Readonly<Record<string, unknown>>;
  const pair = (x: unknown): readonly unknown[] | null => (Array.isArray(x) && x.length === 2 ? x : null);
  const filter = typeof r["filter"] === "string" && FILTERS.includes(r["filter"]) ? (r["filter"] as ImageFilter) : undefined;
  const amount = filter !== undefined && intIn(r["amount"], 1, 99) ? r["amount"] : undefined;
  const sat = intIn(r["saturation"], -100, 100) && r["saturation"] !== 0 ? r["saturation"] : undefined;
  const blur = intIn(r["blur"], 1, 100) ? r["blur"] : undefined;
  const corners = intIn(r["corners"], 1, 100) ? r["corners"] : undefined;
  const s = pair(r["shadow"]);
  const shadow = s !== null && intIn(s[0], 1, 100) && intIn(s[1], 0, 100) ? ([s[0], s[1]] as const) : undefined;
  const o = pair(r["outline"]);
  const outline = o !== null && intIn(o[0], 1, 20) && typeof o[1] === "string" && /^#[0-9a-f]{6}$/.test(o[1]) ? ([o[0], o[1]] as const) : undefined;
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

/** Chaîne canonique stockée par le cœur ; `undefined` pour un état neutre. */
export function effectsToString(e: ImageEffects | undefined): string | undefined {
  const c = cleanEffects(e);
  return c === undefined ? undefined : JSON.stringify(c);
}

/** Relecture tolérante : JSON illisible ou hors domaine = absent, jamais d'exception. */
export function effectsFromString(s: string): ImageEffects | undefined {
  try {
    return cleanEffects(JSON.parse(s));
  } catch {
    return undefined;
  }
}
