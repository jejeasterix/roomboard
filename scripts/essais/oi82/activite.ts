// Essai JETABLE OI82 : ce que le fichier du tableau garde d'une activité (décision 2 du chapitre 16) : nom du modèle,
// version, réglages. Jamais de code. Les réglages passent par les bornes du chapitre 9 (`normalize`, web-file.ts:99) :
// types, longueurs, 12 lignes au plus. Réutilisable pour le socle : la forme, la liste fermée, l'appel à `normalize`.
import { normalize, type Setting, type SettingValue } from "../../../apps/web/src/web/web-file";

export type Activite = { v: 1; type: "activite"; modele: string; version: number; reglages: Setting[] };
export type Modele = { dossier: string; js: string; css: string; nom: string };

/** Liste fermée : nom → version → fichiers du modèle livrés avec l'app (adresse relative à la page). Le nom lu dans un
 *  fichier ne sert jamais à bâtir une adresse : seule une entrée de cette table en donne une. */
export const MODELES: Readonly<Record<string, Readonly<Record<number, Modele>>>> = Object.freeze({
  quiz: Object.freeze({ 1: Object.freeze({ dossier: "activites/quiz/1/", js: "quiz.js", css: "quiz.css", nom: "Quiz" }) }),
});
const CLES = ["v", "type", "modele", "version", "reglages"];

/** Relit le texte enregistré ; null si une borne est dépassée ou une clé inconnue (dont html, css, js). */
export function lireActivite(texte: string): Activite | null {
  try {
    const raw: unknown = JSON.parse(texte);
    if (raw === null || typeof raw !== "object" || Array.isArray(raw)) return null;
    const o = raw as Record<string, unknown>;
    if (Object.keys(o).some((k) => !CLES.includes(k))) return null;
    if (o.v !== 1 || o.type !== "activite" || typeof o.modele !== "string" || [...o.modele].length > 40) return null;
    if (typeof o.version !== "number" || !Number.isInteger(o.version) || o.version < 1 || o.version > 1000) return null;
    const c = normalize({ v: 1, type: "code", html: "", css: "", js: "", settings: o.reglages });
    if (c.type !== "code") return null;
    return { v: 1, type: "activite", modele: o.modele, version: o.version, reglages: c.settings };
  } catch {
    return null;
  }
}
export function modeleConnu(a: Activite): Modele | null {
  const m = Object.hasOwn(MODELES, a.modele) ? MODELES[a.modele] : undefined;
  return m !== undefined && Object.hasOwn(m, a.version) ? m[a.version] : null;
}
export const ecrireActivite = (a: Activite): string => JSON.stringify({ v: 1, type: "activite", modele: a.modele, version: a.version, reglages: a.reglages });
export const valeurs = (a: Activite): Record<string, SettingValue> => Object.fromEntries(a.reglages.map((s) => [s.name, s.value]));
