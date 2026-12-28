/**
 * Fichiers d'une sauvegarde (OU3) : choisir, joindre, écrire. Un fichier choisi se lit par tranches (`ByteSource`), il peut peser des
 * centaines de Mo. Web : boîte et téléchargement du navigateur ; coque : boîtes natives et lecture par morceaux.
 */
import { BACKUP_EXTENSION, BACKUP_MIME, JOINED_EXTENSIONS } from "../environment/backup-file";
import type { FallbackDeps } from "./host-repli";
import { baseName, pickedSource, type TauriDialog, type TauriFs, type TauriIpc } from "./host-tauri";
import { createTauriTypedFiles, createWebTypedFiles, type FileType, type TypedFiles } from "./typed-files";
import { blobSource, type ByteSource } from "./zip-stored";

export interface PickedSource {
  readonly name: string;
  readonly source: ByteSource;
}
export interface BackupFiles {
  /** null : boîte annulée. */
  pick(): Promise<PickedSource | null>;
  /** Tableaux et exports à joindre ; [] : boîte annulée. */
  pickJoined(): Promise<readonly PickedSource[]>;
  /** Faux : boîte annulée. */
  save(name: string, data: Blob): Promise<boolean>;
}

export const BACKUP_TYPE: FileType = {
  extension: BACKUP_EXTENSION,
  mime: BACKUP_MIME,
  filter: { name: "Sauvegarde RoomBoard", extensions: [BACKUP_EXTENSION.slice(1)] },
  accept: `${BACKUP_EXTENSION},${BACKUP_MIME}`,
};
const typeOf = (name: string): FileType => {
  if (name.endsWith(BACKUP_EXTENSION)) return BACKUP_TYPE;
  const extension = name.slice(name.lastIndexOf(".")).toLowerCase();
  return { extension, mime: "", filter: { name: "Fichier", extensions: [extension.slice(1)] }, accept: extension };
};
const saver = (files: (t: FileType) => TypedFiles) => (name: string, data: Blob): Promise<boolean> => files(typeOf(name)).save(name, data);

export function createWebBackupFiles(d: Pick<FallbackDeps, "pickFile" | "pickFiles" | "download" | "downloadBlob">): BackupFiles {
  const pick = async (accept: string): Promise<PickedSource[]> => (await d.pickFiles(accept)).map((f) => ({ name: f.name, source: blobSource(f) }));
  return {
    pick: async () => (await pick(BACKUP_TYPE.accept))[0] ?? null,
    pickJoined: () => pick(JOINED_EXTENSIONS.join(",")),
    save: saver((t) => createWebTypedFiles(d, t)),
  };
}

export function createTauriBackupFiles(dialog: Pick<TauriDialog, "open" | "openMany" | "save">, fs: TauriFs, ipc: TauriIpc): BackupFiles {
  const read = async (path: string): Promise<PickedSource> => ({ name: baseName(path), source: await pickedSource(ipc, path) });
  return {
    async pick() {
      const path = await dialog.open({ multiple: false, directory: false, filters: [BACKUP_TYPE.filter] });
      return path === null ? null : read(path);
    },
    pickJoined: async () => Promise.all((await dialog.openMany({ filters: [{ name: "Tableaux et exports", extensions: JOINED_EXTENSIONS.map((e) => e.slice(1)) }] })).map(read)),
    save: saver((t) => createTauriTypedFiles(dialog, fs, t)),
  };
}
