/**
 * OT34 (S5) : derniers fichiers. La liste appartient à la coque (`roomboard_shell::recents`) : elle n'y met que des documents
 * choisis par l'utilisateur, et ne rouvre qu'un chemin de la liste. Coque seulement : dans un navigateur, seul Chromium
 * saurait le faire, en redemandant l'accès à chaque fichier.
 */
import type { OpenedFile } from "./files";
import { baseName, type TauriFs, type TauriIpc } from "./host-tauri";

export interface RecentFile {
  readonly path: string;
  readonly name: string;
  /** Dossier du fichier : deux cours du même nom se distinguent. */
  readonly folder: string;
}

export interface RecentFiles {
  list(): Promise<readonly RecentFile[]>;
  /** Lève une erreur au message complet, en français. */
  open(path: string): Promise<OpenedFile>;
  clear(): Promise<void>;
}

export const recentGoneMessage = (name: string): string => `${name} n'existe plus à cet endroit. Il a été retiré de la liste.`;
export const recentAwayMessage = (name: string): string =>
  `Le dossier de ${name} n'est pas accessible. Branchez la clé ou vérifiez le réseau, puis réessayez.`;

export function createRecentFiles(ipc: TauriIpc, fs: Pick<TauriFs, "readFile">): RecentFiles {
  return {
    async list() {
      const paths = await ipc.invoke<readonly string[]>("recent_list");
      return paths.map((path) => ({ path, name: baseName(path), folder: baseName(path.slice(0, -baseName(path).length - 1)) }));
    },
    async open(path) {
      const name = baseName(path);
      try {
        await ipc.invoke<void>("recent_open", { path });
      } catch (e) {
        if (e === "gone") throw new Error(recentGoneMessage(name));
        if (e === "away") throw new Error(recentAwayMessage(name));
        throw new Error(`Ouverture impossible (${name}) : ${typeof e === "string" ? e : String(e)}`);
      }
      return { name, bytes: await fs.readFile(path), target: { kind: "tauri", name, path } };
    },
    clear: () => ipc.invoke<void>("recent_clear"),
  };
}
