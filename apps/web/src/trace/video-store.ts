/**
 * Où va la vidéo du tableau pendant qu'elle s'enregistre (OS12 ; revue OR90, E3-6 et U3-4). Dans la coque, chaque seconde
 * part dans un fichier provisoire : une heure de cours n'occupe pas la mémoire. Dans un navigateur, elle reste en mémoire,
 * avec une taille maximale : l'enregistrement s'arrête seul avant que la page ne tombe.
 */
import { DRAFT_HEADER, answered, type TauriDialog, type TauriIpc } from "../platform/host-tauri";
import { VIDEO_TYPE, type TypedFiles } from "../platform/typed-files";

export interface Video {
  /** Faux : boîte annulée. Lève si l'écriture échoue ; la vidéo reste gardée, un nouvel essai est possible. */
  save(name: string): Promise<boolean>;
  drop(): void;
}

export interface VideoStore {
  /** Taille maximale (octets) ; null : aucune. */
  readonly max: number | null;
  /** Morceau suivant ; rejette si la place manque : ce qui précède est gardé. */
  add(chunk: Blob): Promise<void>;
  end(type: string): Promise<Video>;
}

/** 1 Go : environ une heure au débit visé (2,5 Mbit/s), davantage pour un tableau qui change peu. */
export const MEMORY_MAX_BYTES = 1024 ** 3;

export function memoryStore(files: Pick<TypedFiles, "save">, max: number = MEMORY_MAX_BYTES): VideoStore {
  let chunks: Blob[] = [];
  return {
    max,
    async add(chunk) {
      chunks.push(chunk);
    },
    async end(type) {
      const video = new Blob(chunks, { type });
      chunks = [];
      return { save: (name) => files.save(name, video), drop: () => undefined };
    },
  };
}

/** Fichier provisoire de la coque ; la boîte demande où ranger la vidéo une fois finie. */
export async function shellStore(invoke: TauriIpc["invoke"], dialog: Pick<TauriDialog, "save">): Promise<VideoStore> {
  const id = await invoke<number>("video_open");
  let last: Promise<void> = Promise.resolve();
  return {
    max: null,
    // L'un après l'autre ; après un refus, plus rien n'est ajouté : la vidéo gardée n'a pas de trou.
    add(chunk) {
      last = last.then(async () => {
        const bytes = new Uint8Array(await chunk.arrayBuffer());
        await answered(invoke<void>("save_piece", bytes, { headers: { [DRAFT_HEADER]: String(id) } }));
      });
      return last;
    },
    async end() {
      await last.catch(() => undefined); // relevé par l'appelant d'`add` (`cutShort`)
      return {
        async save(name) {
          const path = await dialog.save({ defaultPath: name, filters: [VIDEO_TYPE.filter] });
          if (path === null) return false;
          await invoke<void>("video_save", { id, path });
          return true;
        },
        drop: () => void invoke<void>("save_abandon", { id }).catch(() => undefined),
      };
    },
  };
}
