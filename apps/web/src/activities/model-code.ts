// Code des types d'activité (DA-2) : lu à son adresse, sous ./activites/, gardé en mémoire par type et version.
// L'adresse vient seulement de la liste fermée (`MOTEUR`, `ActivityModel.plateau`), jamais d'un nom lu dans un fichier.
import { fetchPackFiles, type PackFiles } from "../app/backgrounds-apply";
import { MOTEUR, type ActivityModel } from "./catalog";

export const ACTIVITIES_BASE = "./activites/";
export const missingModelFile = (file: string): string => `type d'activité introuvable : ${file}`;

export interface ModelCode { css: string; js: string }
export type ModelCodeLoader = (m: ActivityModel) => Promise<ModelCode>;

/** Chargeur en mémoire : une lecture par type et version ; un échec n'est pas gardé. */
export function createModelCode(files: PackFiles): ModelCodeLoader {
  const kept = new Map<string, Promise<ModelCode>>();
  const text = async (file: string): Promise<string> => (await files.read(file)).text();
  return (m) => {
    const key = `${m.id}/${m.version}`;
    let p = kept.get(key);
    if (p === undefined) {
      p = Promise.all([text(MOTEUR.css), text(MOTEUR.js), text(m.plateau)]).then(([css, moteur, plateau]) => ({ css, js: `${moteur}\n${plateau}` }));
      kept.set(key, p);
      p.catch(() => { if (kept.get(key) === p) kept.delete(key); });
    }
    return p;
  };
}

let shared: ModelCodeLoader | null = null;
/** Le chargeur de la page : un seul, sur le dossier des activités du document. */
export function sharedModelCode(): ModelCodeLoader {
  return (shared ??= createModelCode(fetchPackFiles(undefined, ACTIVITIES_BASE, missingModelFile)));
}
