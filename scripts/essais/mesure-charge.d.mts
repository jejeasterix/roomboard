// Types de mesure-charge.mjs pour les tests TypeScript d'apps/web (ligne 376). Aucune valeur ici : le comportement reste dans le .mjs.
export const CHARGE_MAX: number;
export const PAS_MS: number;
export const ATTENTE_MAX_MS: number;
export const CODE_NON_CONCLUANT: number;
export class NonConcluant extends Error {
  charge: number | null;
  constructor(message: string, charge: number | null);
}
export function chargeCinqMin(fichier?: string): number | null;
export interface Attente {
  lireCharge?: () => number | null;
  dormir?: (ms: number) => Promise<void>;
  maintenant?: () => number;
  pasMs?: number;
  maxMs?: number;
}
export function mesurerSousCharge<M>(options: { mesurer: (rejeu: boolean) => M | Promise<M>; juger: (mesure: M) => boolean } & Attente): Promise<{ ok: boolean; mesure: M; charge: number | null; rejouee: boolean }>;
