// Racine « Activités prêtes » de la Bibliothèque (DA-8, D32) : lecture seule, livrée avec RoomBoard, rangée par niveau
// puis par matière. Les 12 activités viennent d'un chargeur (catalogue chargé à la demande) ; chaque ressource a son
// compagnon, comme les autres racines. Aucun DOM : la CLI peut l'importer.
import type { LibraryFiles, LibraryPath } from "../platform/library-files";
import { encodeActivity, titleOf, type ReadyActivity } from "./activity-file";

// vocabulaire : extension de fichier, jamais montrée
export const READY_EXT = ".rbactivite";
export const READY_READ_ONLY_MESSAGE = "les activités prêtes se lisent seulement : posez-en une dans la page pour la modifier";
const NOT_FOUND = "ressource introuvable";

/** Niveaux dans l'ordre de l'école (DA-8) : la Bibliothèque les range ainsi, jamais par ordre alphabétique. */
export const READY_LEVELS: readonly string[] = ["Maternelle", "Cycle 1", "Cycle 2", "Cycle 3", "Collège", "Lycée"];
/** Tri des dossiers de la racine prête : niveaux connus dans l'ordre de l'école, puis le reste par ordre alphabétique. */
export function compareReadyFolders(a: string, b: string): number {
  const rank = (p: string) => {
    const i = READY_LEVELS.indexOf(p);
    return i < 0 ? READY_LEVELS.length : i;
  };
  return rank(a) - rank(b) || a.localeCompare(b, "fr");
}

/** Chemin d'une activité prête : `<niveau>/<matière>/<slug>.rbactivite`. */
export const readyPath = (r: ReadyActivity): string => `${r.level}/${r.subject}/${r.slug}${READY_EXT}`;

/** Fiche de recherche : nom (titre de l'activité), mots-clés, description, type (`model`, identifiant de la liste fermée). */
export function readyCompanion(r: ReadyActivity): { name: string; keywords: string[]; description: string; model: string } {
  return { name: titleOf(r.activity), keywords: [...r.keywords], description: r.description, model: r.activity.modele };
}

const refused = async (): Promise<never> => {
  throw new Error(READY_READ_ONLY_MESSAGE);
};

export function createReadyLibraryFiles(load: () => Promise<readonly ReadyActivity[]>): LibraryFiles {
  let loaded: Promise<readonly ReadyActivity[]> | null = null;
  // Un chargement raté n'est pas gardé : l'appel suivant réessaie (X1-8).
  const all = (): Promise<readonly ReadyActivity[]> =>
    (loaded ??= load().catch((e: unknown) => {
      loaded = null;
      throw e;
    }));
  return {
    root: "ready",
    async list() {
      const out = new Map<string, boolean>();
      for (const r of await all()) {
        out.set(r.level, true);
        out.set(`${r.level}/${r.subject}`, true);
        out.set(readyPath(r), false);
        // vocabulaire : nom de fichier, jamais montré
        out.set(`${readyPath(r)}.json`, false);
      }
      const list: LibraryPath[] = [...out].map(([path, dir]) => ({ path, dir }));
      return list.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
    },
    async read(path) {
      for (const r of await all()) {
        const p = readyPath(r);
        if (path === p) return new Blob([encodeActivity(r.activity)], { type: "application/x-roomboard-activite" });
        // vocabulaire : nom de fichier, jamais montré
        if (path === `${p}.json`) return new Blob([JSON.stringify({ ...readyCompanion(r), kind: "activite" })], { type: "application/json" });
      }
      throw new Error(`${NOT_FOUND} : ${path}`);
    },
    write: refused,
    mkdir: refused,
    remove: refused,
    clear: refused,
  };
}
