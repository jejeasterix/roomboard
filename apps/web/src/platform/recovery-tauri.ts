/**
 * OT34 (C1) : copies de reprise de la coque, écrites par `roomboard_shell::recovery` dans les données locales de
 * l'application. La page ne nomme jamais un chemin ; les morceaux suivent le même canal qu'un gros enregistrement.
 */
import type { TauriIpc } from "./host-tauri";
import { answered, baseName, DRAFT_HEADER, READ_CHUNK } from "./host-tauri";
import type { OrphanCopy, RecoveryStore } from "./recovery-store";

const DOCUMENT = "document";
const still = async (): Promise<void> => undefined;

export function createTauriRecoveryStore(ipc: TauriIpc): RecoveryStore {
  let own: string | null = null;
  let last = 0;
  const list = async (): Promise<readonly OrphanCopy[]> => {
    const r = await ipc.invoke<{ readonly own: string; readonly copies: readonly OrphanCopy[] }>("recovery_list");
    own = r.own;
    return r.copies;
  };
  const write = async (copy: string, name: string, data: Blob, calm: () => Promise<void>, signal: AbortSignal | null): Promise<void> => {
    const id = await ipc.invoke<number>("recovery_open", { copy, name });
    try {
      for (let from = 0; from < data.size; from += READ_CHUNK) {
        await calm();
        signal?.throwIfAborted();
        const piece = new Uint8Array(await data.slice(from, from + READ_CHUNK).arrayBuffer());
        await answered(ipc.invoke<void>("save_piece", piece, { headers: { [DRAFT_HEADER]: String(id) } }));
      }
    } catch (e) {
      void ipc.invoke<void>("save_abandon", { id }).catch(() => undefined);
      throw e;
    }
    await ipc.invoke<void>("save_commit", { id });
  };
  const read = async (copy: string, name: string): Promise<Blob> => {
    const parts: ArrayBuffer[] = [];
    for (let offset = 0; ; offset += READ_CHUNK) {
      const part = await ipc.invoke<ArrayBuffer>("recovery_read", { copy, name, offset, len: READ_CHUNK });
      parts.push(part);
      if (part.byteLength < READ_CHUNK) return new Blob(parts);
    }
  };
  return {
    orphans: list,
    async create() {
      if (own === null) await list();
      return `${own}/${++last}`;
    },
    putMedia: (copy, id, blob, calm, signal) => write(copy, id, blob, calm, signal),
    async putDocument(copy, bytes, target) {
      if (target?.target.kind === "tauri") await ipc.invoke<void>("recovery_target", { copy, path: target.target.path, stamp: target.stamp });
      await write(copy, DOCUMENT, new Blob([bytes as Uint8Array<ArrayBuffer>]), still, null);
    },
    readDocument: async (copy) => new Uint8Array(await (await read(copy, DOCUMENT)).arrayBuffer()),
    readMedia: read,
    async target(copy) {
      const path = await ipc.invoke<string | null>("recovery_restore", { copy });
      return path === null ? null : { kind: "tauri", name: baseName(path), path };
    },
    drop: (copy) => ipc.invoke<void>("recovery_drop", { copy }),
    stamp: async (target) => (target.kind === "tauri" ? ipc.invoke<string>("recent_add", { path: target.path }) : null),
  };
}
