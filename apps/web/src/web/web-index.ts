// Index des éléments web d'un document : lit chaque asset au plus une fois (contenu adressé par empreinte, jamais invalidé).
import { isTrusted } from "./web-mark";
import { isWebAssetName, readWebAsset, type WebContent } from "./web-file";
import { ACTIVITY_ASSET_NAME, type ActivityRef } from "../activities/activity-file";

export interface WebEntry {
  readonly content: WebContent;
  readonly trusted: boolean;
  /** OI82 : présente pour une activité `activite.png` connue ou inconnue (DA-5) ; une illisible n'a pas d'entrée. */
  readonly activity?: ActivityRef;
}
export interface WebIndex {
  /** undefined : pas encore lu ; null : image ordinaire. */
  peek(assetId: string): WebEntry | null | undefined;
  /** Lit l'asset une fois (contenu adressé par empreinte : jamais invalidé), prévient les abonnés. */
  load(assetId: string, name: string): Promise<WebEntry | null>;
  onChange(fn: () => void): () => void;
}

export function createWebIndex(deps: { blob(assetId: string): Blob | undefined; secret(): Promise<CryptoKey>; activity?(png: Uint8Array): Promise<WebEntry | null> }): WebIndex {
  const done = new Map<string, WebEntry | null>();
  const pending = new Map<string, Promise<WebEntry | null>>();
  const listeners = new Set<() => void>();
  const finish = (id: string, e: WebEntry | null): WebEntry | null => {
    done.set(id, e);
    for (const fn of [...listeners]) fn();
    return e;
  };
  async function read(id: string, name: string): Promise<WebEntry | null> {
    try {
      const blob = deps.blob(id);
      if (blob === undefined) return null; // octets pas encore là : on réessaiera

      const bytes = new Uint8Array(await blob.arrayBuffer());
      if (name === ACTIVITY_ASSET_NAME) return finish(id, (await deps.activity?.(bytes)) ?? null);
      const content = readWebAsset(bytes, name);
      return finish(id, content === null ? null : { content, trusted: await isTrusted(await deps.secret(), content) });
    } catch {
      return finish(id, null);
    }
  }
  return {
    peek: (id) => done.get(id),
    load(id, name) {
      if (done.has(id)) return Promise.resolve(done.get(id)!);
      if (!isWebAssetName(name) && !(name === ACTIVITY_ASSET_NAME && deps.activity !== undefined)) return Promise.resolve(finish(id, null));
      let p = pending.get(id);
      if (p === undefined) {
        p = Promise.resolve().then(() => read(id, name)).finally(() => pending.delete(id));
        pending.set(id, p);
      }
      return p;
    },
    onChange(fn) {
      listeners.add(fn);
      return () => { listeners.delete(fn); };
    },
  };
}
