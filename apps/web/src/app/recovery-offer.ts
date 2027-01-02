/**
 * OT34 (C1) : « Reprendre votre travail ? » : lit les copies laissées par un RoomBoard arrêté net, en tire un nom, un nombre de
 * pages et une vignette, puis rouvre, garde ou retire. Une copie illisible est dite, retirée, et n'empêche rien d'autre.
 */
import type { CoreDocument, CoreFactory } from "../core/api";
import type { AssetId, AssetStore } from "../core/asset-store";
import type { SaveTarget } from "../platform/files";
import { UNTITLED } from "../platform/files";
import { messageOf } from "../platform/messages";
import type { RecoveryStore } from "../platform/recovery-store";
import type { ContainerIO } from "./container-io";
import type { Fenetres } from "./fenetres-file";
import type { Recovery } from "./recovery";
import { DamagedRecoveryError, decodeRecovery, NewerRecoveryError, type RecoveryDocument } from "./recovery-file";
import { renderPageThumb, type ThumbDeps } from "./thumbnail";

export interface RecoverableDocument {
  readonly id: string;
  readonly name: string;
  readonly pages: number;
  readonly saved: number;
  readonly bytes: number;
  readonly thumb: Blob | null;
}

export const RECOVERY_DAMAGED_MESSAGE = "La copie de reprise d'un document est abîmée : RoomBoard ne peut pas la lire et l'a retirée.";
export const RECOVERY_UNREAD_MESSAGE =
  "RoomBoard n'a pas pu lire la copie de reprise d'un document. Elle est gardée : relancez RoomBoard pour réessayer.";
export const RECOVERY_NEWER_MESSAGE = "Une copie de reprise vient d'une version plus récente de RoomBoard : ouvrez-la avec cette version.";
/** OV82 : une copie sans onglet ne s'enregistre qu'après sa reprise. */
export const toResume = (name: string): string => `${name.replace(/\.roomboard$/i, "")} (à reprendre au prochain lancement)`;
/** À la place du nom d'une copie gardée qui ne se lit pas. */
export const UNREAD_COPY = "une copie de reprise illisible";
export const recoveryPartialMessage = (name: string): string => `${name} : une image ou une vidéo manque dans la copie de reprise.`;
export const recoveryRetargetMessage = (name: string): string =>
  `${name} : le fichier a changé ou n'est plus accessible. « Enregistrer » vous demandera où ranger ce document.`;
export const recoveryRestoreFailedMessage = (name: string, why: string): string => `Reprise impossible (${name}) : ${why}. La copie est gardée.`;
export const RECOVERED_ANNOTATION = "Annotation récupérée.roomboard";

/** Images lues pour une vignette ; au-delà, elle se dessine sans elles. */
const THUMB_BYTES = 20 * 1024 * 1024;
const READ_AGAIN_MS = 500;
/** Deux fois la largeur montrée : nette sur un écran à 200 %. */
const THUMB_WIDTH = 224;

export interface Restored {
  readonly name: string;
  readonly target: SaveTarget | null;
  readonly doc: CoreDocument;
  readonly assets: AssetStore;
  readonly links: ReadonlyMap<AssetId, string>;
  readonly windows: Fenetres | null;
}

export interface RecoveryOfferDeps<T extends object> {
  readonly store: RecoveryStore;
  readonly recovery: Recovery<T>;
  readonly io: ContainerIO;
  readonly core: CoreFactory;
  say(message: string): Promise<void>;
  ask(message: string): Promise<boolean>;
  makeAssets(): AssetStore;
  readonly thumbnail?: ThumbDeps;
}

export interface RecoveryOffer<T> {
  list(): Promise<readonly RecoverableDocument[]>;
  /** `open` rend l'onglet, ou null s'il n'a pas pu s'ouvrir : la copie est alors gardée. Rend le nombre d'onglets ouverts. */
  restore(docs: readonly RecoverableDocument[], open: (r: Restored) => Promise<T | null>): Promise<number>;
  forget(docs: readonly RecoverableDocument[]): Promise<void>;
  /** OV82 : noms des copies restées sur le poste sans onglet ouvert (« Plus tard », reprise incomplète). Ne retire rien. */
  kept(): Promise<readonly string[]>;
}

const nameOf = (d: RecoveryDocument): string => (d.header.annotation === true && d.header.name === UNTITLED ? RECOVERED_ANNOTATION : d.header.name);

export function createRecoveryOffer<T extends object>(d: RecoveryOfferDeps<T>): RecoveryOffer<T> {
  const { store, recovery } = d;

  async function thumbOf(id: string, r: RecoveryDocument): Promise<Blob | null> {
    const doc = d.core.loadParts(r.manifest, r.ybin); // lève si le cœur refuse le document
    try {
      const page = doc.pageIds()[0];
      if (d.thumbnail === undefined || page === undefined) return null;
      const assets = d.makeAssets();
      let left = THUMB_BYTES;
      for (const m of r.header.media) {
        if (!m.mime.startsWith("image/") || m.size > left) continue;
        left -= m.size;
        assets.adopt(m.id, new Blob([await store.readMedia(id, m.id)], { type: m.mime }));
      }
      const thumb = await renderPageThumb(doc, assets, page, THUMB_WIDTH, d.thumbnail);
      return thumb instanceof Blob ? thumb : null;
    } catch (e) {
      console.warn(`RoomBoard : vignette de reprise non rendue (${messageOf(e)})`);
      return null;
    } finally {
      doc.free();
    }
  }

  async function media(id: string, r: RecoveryDocument): Promise<(readonly [AssetId, Blob])[]> {
    const got: (readonly [AssetId, Blob])[] = [];
    for (const m of r.header.media) {
      const stored = await store.readMedia(id, m.id).catch(async () => {
        await new Promise((r) => setTimeout(r, READ_AGAIN_MS)); // tenu un instant par un autre programme
        return store.readMedia(id, m.id).catch(() => null);
      });
      if (stored === null || stored.size !== m.size) continue;
      got.push([m.id, new Blob([await stored.arrayBuffer()], { type: m.mime })]); // en mémoire : la copie sera retirée
    }
    return got;
  }

  return {
    async list() {
      const found: RecoverableDocument[] = [];
      try {
        for (const o of await store.orphans()) {
          try {
            const r = await decodeRecovery(await store.readDocument(o.id));
            found.push({ id: o.id, name: nameOf(r), pages: r.header.pages, saved: o.saved, bytes: o.bytes, thumb: await thumbOf(o.id, r) });
            recovery.reserve(o.bytes);
          } catch (e) {
            console.warn(`RoomBoard : copie de reprise illisible (${messageOf(e)})`);
            // Seule une copie prouvée abîmée est retirée : une lecture refusée un instant, ou un document que ce cœur ne sait pas
            // lire, ne dit rien de la copie, peut-être seule trace du travail.
            if (!(e instanceof DamagedRecoveryError)) await d.say(e instanceof NewerRecoveryError ? RECOVERY_NEWER_MESSAGE : RECOVERY_UNREAD_MESSAGE);
            else {
              await store.drop(o.id).catch(() => undefined);
              await d.say(RECOVERY_DAMAGED_MESSAGE);
            }
          }
        }
      } catch (e) {
        console.warn(`RoomBoard : copies de reprise illisibles (${messageOf(e)})`); // dit au premier changement, s'il ne s'écrit pas
      }
      return found;
    },
    async kept() {
      try {
        const open = new Set(recovery.copies().map(([, copy]) => copy));
        const left = (await store.orphans()).filter((o) => !open.has(o.id));
        const names: string[] = [];
        for (const o of left) names.push(await store.readDocument(o.id).then(decodeRecovery).then((r) => toResume(nameOf(r))).catch(() => UNREAD_COPY));
        return names;
      } catch {
        return [UNREAD_COPY]; // ne pas savoir se dit : « rien » serait faux
      }
    },
    async restore(docs, open) {
      // D'abord les fichiers : le navigateur n'accorde l'accès que pendant le geste.
      const targets = new Map<string, SaveTarget | null>();
      for (const o of docs) targets.set(o.id, await store.target(o.id).catch(() => null));
      let opened = 0;
      for (const o of docs) {
        try {
          const r = await decodeRecovery(await store.readDocument(o.id));
          const links = new Map(Object.entries(r.header.links ?? {}));
          const blobs = await media(o.id, r);
          const read = await d.io.restore(o.name, { manifest: r.manifest, ybin: r.ybin, assets: blobs }, links);
          const target = targets.get(o.id) ?? null;
          const tab = await open({ name: o.name, target, doc: read.doc, assets: read.assets, links, windows: r.header.windows ?? null });
          if (tab === null) return opened; // plus de place : les suivantes attendent le prochain lancement
          recovery.adopt(tab, o.id, blobs.map(([id, b]) => [id, b.size] as const), o.bytes);
          recovery.reserve(-o.bytes);
          opened += 1;
          if (blobs.length < r.header.media.length) await d.say(recoveryPartialMessage(o.name));
          if (target === null && r.header.file) await d.say(recoveryRetargetMessage(o.name));
        } catch (e) {
          await d.say(recoveryRestoreFailedMessage(o.name, messageOf(e)));
        }
      }
      return opened;
    },
    async forget(docs) {
      for (const o of docs) {
        try {
          await store.drop(o.id);
          recovery.reserve(-o.bytes);
        } catch (e) {
          await d.say(`La copie de « ${o.name} » n'a pas pu être retirée : ${messageOf(e)}`);
        }
      }
    },
  };
}
