/**
 * Port des fichiers typés (C3, DAZ4) : un type (extension, MIME, filtre, accept) ; web : `<input type=file>` et
 * téléchargement de l'hôte de repli ; coque : boîtes natives filtrées, lecture par `plugin-fs` et écriture par `save_document` au chemin
 * choisi. `FileHost` reste réservé au `.roomboard` (décision C1).
 */
import type { FallbackDeps } from "./host-repli";
import { BOARD_ZIP_MIME, IWB_EXTENSION, UBZ_EXTENSION, PDF_EXTENSION, PDF_MIME, RBITEM_EXTENSION, RBITEM_MIME, RBPACK_EXTENSION, RBPACK_MIME } from "./files";
import { baseName, type TauriDialog, type TauriFs } from "./host-tauri";

export interface FileType {
  readonly extension: string;
  readonly mime: string;
  readonly filter: { readonly name: string; readonly extensions: readonly string[] };
  readonly accept: string;
}

/** C3 (Z11) : objet RoomBoard exporté par « Exporter ». */
export const RBITEM_TYPE: FileType = {
  extension: RBITEM_EXTENSION,
  mime: RBITEM_MIME,
  filter: { name: "Élément RoomBoard", extensions: [RBITEM_EXTENSION.slice(1)] },
  accept: `${RBITEM_EXTENSION},${RBITEM_MIME}`,
};

/** C4 (D17, D19) : paquet de ressources exporté ou importé par la bibliothèque. */
export const RBPACK_TYPE: FileType = {
  extension: RBPACK_EXTENSION,
  mime: RBPACK_MIME,
  filter: { name: "Paquet RoomBoard", extensions: [RBPACK_EXTENSION.slice(1)] },
  accept: `${RBPACK_EXTENSION},${RBPACK_MIME}`,
};

/** C12 (PF19) : PDF écrit par « Exporter en PDF… » (web : téléchargement ; coque : boîte native filtrée). */
export const PDF_TYPE: FileType = {
  extension: PDF_EXTENSION,
  mime: PDF_MIME,
  filter: { name: "Document PDF", extensions: [PDF_EXTENSION.slice(1)] },
  accept: `${PDF_EXTENSION},${PDF_MIME}`,
};

/** C13 (D17, D21) : copies « Enregistrer une copie au format » ; le filtre ne nomme que l'extension (pas « IWB/CFF »). */
export const IWB_TYPE: FileType = {
  extension: IWB_EXTENSION,
  mime: BOARD_ZIP_MIME,
  filter: { name: "Tableau .iwb", extensions: [IWB_EXTENSION.slice(1)] },
  accept: IWB_EXTENSION,
};

export const UBZ_TYPE: FileType = {
  extension: UBZ_EXTENSION,
  mime: BOARD_ZIP_MIME,
  filter: { name: "Tableau OpenBoard .ubz", extensions: [UBZ_EXTENSION.slice(1)] },
  accept: UBZ_EXTENSION,
};

/** OJ61 (O19) : vidéo du tableau écrite par « Arrêter » (web : téléchargement ; coque : boîte native filtrée). Le filtre
 *  dit « Vidéo », jamais le nom du format. */
export const VIDEO_TYPE: FileType = {
  extension: ".webm",
  mime: "video/webm",
  filter: { name: "Vidéo", extensions: ["webm"] },
  accept: ".webm,video/webm",
};

/** OV81 : rapport de panne, un texte que l'enseignant enregistre où il veut. */
export const REPORT_TYPE: FileType = {
  extension: ".txt",
  mime: "text/plain",
  filter: { name: "Fichier texte", extensions: ["txt"] },
  accept: ".txt,text/plain",
};

export interface TypedFiles {
  /** null : boîte annulée. Lève si la lecture échoue. */
  pick(): Promise<{ readonly name: string; readonly bytes: Uint8Array } | null>;
  /** faux : boîte annulée. Lève si l'écriture échoue. Un Blob (OJ61, vidéo) part tel quel au téléchargement web. */
  save(name: string, data: Uint8Array | Blob): Promise<boolean>;
}

const bytesOf = async (data: Uint8Array | Blob): Promise<Uint8Array> => (data instanceof Uint8Array ? data : new Uint8Array(await data.arrayBuffer()));

export function createWebTypedFiles(deps: Pick<FallbackDeps, "pickFile" | "download" | "downloadBlob">, type: FileType): TypedFiles {
  return {
    async pick() {
      const f = await deps.pickFile(type.accept);
      return f === null ? null : { name: f.name, bytes: f.bytes };
    },
    async save(name, data) {
      if (data instanceof Uint8Array) deps.download(name, data, type.mime);
      else if (deps.downloadBlob !== undefined) deps.downloadBlob(name, data);
      else deps.download(name, await bytesOf(data), type.mime);
      return true;
    },
  };
}

export function createTauriTypedFiles(dialog: Pick<TauriDialog, "open" | "save">, fs: TauriFs, type: FileType): TypedFiles {
  return {
    async pick() {
      const path = await dialog.open({ multiple: false, directory: false, filters: [type.filter] });
      if (path === null) return null;
      return { name: baseName(path), bytes: await fs.readFile(path) };
    },
    async save(name, data) {
      const path = await dialog.save({ defaultPath: name, filters: [type.filter] });
      if (path === null) return false;
      await fs.writeFile(path, data);
      return true;
    },
  };
}
