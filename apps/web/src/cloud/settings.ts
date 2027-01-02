/**
 * Réglages d'un compte, d'un poste à l'autre (OV82) : chaque réglage porte la date de son dernier changement, et la plus récente
 * l'emporte partout. Réunir deux jeux de réglages donne le même résultat dans tous les ordres, autant de fois qu'on veut : aucun
 * envoi croisé, répété ou coupé ne peut en perdre un. Un réglage retiré est une valeur datée comme une autre (null).
 * Une clé ou une valeur que cette version ne connaît pas est gardée telle quelle, jamais montrée ni effacée.
 */
import { isRecord, jsonBlob, knownSettings, record, type SettingValues } from "../environment/content";
import { SAVED_SETTINGS } from "../environment/inventory";
import type { KeyValue } from "../profile-store";

export type Entry = readonly [value: string | null, at: number];
export type Entries = Readonly<Record<string, Entry>>;

const FORMAT = "roomboard-settings-dated-1";
/** La plus grande date qu'un `Date` sait écrire : au-delà, « la suivante » n'existerait plus. */
const AT_MAX = 8.64e15;

/** À date égale, la même règle partout : une valeur plutôt que rien, puis l'ordre des textes. */
const newer = ([v, at]: Entry, [w, than]: Entry): boolean => at > than || (at === than && v !== null && (w === null || v > w));
/** Ce que `b` apporterait à `a`. */
const gains = (a: Entries, b: Entries): [string, Entry][] => Object.entries(b).filter(([k, e]) => !Object.hasOwn(a, k) || newer(e, a[k]!));
export const covers = (a: Entries, b: Entries): boolean => gains(a, b).length === 0;
export const union = (a: Entries, b: Entries): Entries => Object.fromEntries([...Object.entries(a), ...gains(a, b)]);

export const settingsBlob = (entries: Entries): Blob => jsonBlob({ format: FORMAT, entries });
/** null : abîmé, ou d'une version plus récente. */
export async function entriesOf(data: Blob): Promise<Entries | null> {
  const v = await record(data);
  const fine = (e: unknown): boolean => Array.isArray(e) && e.length === 2 && (e[0] === null || typeof e[0] === "string") && typeof e[1] === "number" && e[1] >= 0 && e[1] < AT_MAX;
  return v?.["format"] === FORMAT && isRecord(v["entries"]) && Object.values(v["entries"]).every(fine) ? (v["entries"] as Entries) : null;
}

/** Les réglages que ce poste montre. */
const here = (kv: KeyValue) => knownSettings(Object.fromEntries(SAVED_SETTINGS.map((k) => [k, kv.getItem(k)])));
const shown = (entries: Entries) => knownSettings(Object.fromEntries(Object.entries(entries).map(([k, [v]]) => [k, v])));
const differing = (a: SettingValues, b: SettingValues): string[] => SAVED_SETTINGS.filter((k) => a[k] !== b[k]);
/** `known` avec ce qui a changé ici depuis, daté après tout ce que ce poste a vu : une horloge fausse n'annule pas un changement. */
export function dated(kv: KeyValue, known: Entries, now: number): Entries {
  const mine = here(kv);
  const changed = differing(mine, shown(known));
  return { ...known, ...Object.fromEntries(changed.map((k) => [k, [mine[k] ?? null, Math.max(now, (known[k]?.[1] ?? 0) + 1)]])) };
}
/** Ce qu'il faut écrire sur ce poste pour montrer `entries`. */
export function toShow(kv: KeyValue, entries: Entries): [key: string, value: string | null][] {
  const next = shown(entries);
  return differing(here(kv), next).map((k) => [k, next[k] ?? null]);
}
