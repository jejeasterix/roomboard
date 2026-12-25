/**
 * OT34 (C1) : copies de reprise de la coque, écrites par `roomboard_shell::recovery` dans les données locales de
 * l'application. La page ne nomme jamais un chemin ; les morceaux suivent le même canal qu'un gros enregistrement.
 */
import type { TauriIpc } from "./host-tauri";
import { baseName, READ_CHUNK, sendPieces } from "./host-tauri";
import type { OrphanCopy, RecoveryStore } from "./recovery-store";

const DOCUMENT = "document";

export function createTauriRecoveryStore(ipc: TauriIpc): RecoveryStore {
  /** Copies de cette page : la coque rend aussi celles d'une page précédente du même programme (page rechargée). */
  const mine = new Set<string>();
  let own: string | null = null;
  const list = async (): Promise<readonly OrphanCopy[]> => {
    const r = await ipc.invoke<{ readonly own: string; readonly copies: readonly OrphanCopy[] }>("recovery_list");
    own = r.own;
    return r.copies.filter((c) => !mine.has(c.id));
  };
  const write = async (copy: string, name: string, data: Blob | Uint8Array, before?: () => Promise<void>): Promise<void> =>
    sendPieces(ipc.invoke, await ipc.invoke<number>("recovery_open", { copy, name }), data, before);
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
      const copy = `${own}/${crypto.randomUUID()}`; // jamais le nom d'une copie d'une page précédente
      mine.add(copy);
      return copy;
    },
    putMedia: (copy, id, blob, calm, signal) =>
      write(copy, id, blob, async () => {
        await calm();
        signal.throwIfAborted();
      }),
    async putDocument(copy, bytes, target) {
      const path = target?.target.kind === "tauri" ? target.target.path : null;
      await ipc.invoke<void>("recovery_target", { copy, path, stamp: target?.stamp ?? "" });
      await write(copy, DOCUMENT, bytes);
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
