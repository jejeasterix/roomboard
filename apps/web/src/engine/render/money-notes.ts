/**
 * OT91 : images officielles des billets, livrées avec l'application (hors ligne compris) et lues au premier billet montré ou
 * exporté, monnaie par monnaie (OT93 : euro, livre). Un tableau enregistré ne les contient pas : il garde la marque du billet.
 * Leur clé est cette marque (`EUR/note/500`), qu'aucune empreinte d'asset ne peut imiter : les magasins d'images
 * (`image-cache.ts`, exports) les servent comme un asset.
 */
import type { CoreDocument } from "../../core/api";
import { moneyValue } from "../maths/currencies";

export const NOTE_MIME = "image/jpeg";
const SETS: Readonly<Partial<Record<string, () => Promise<Readonly<Record<string, string>>>>>> = {
  EUR: () => import("./notes/eur").then((m) => m.EUR_NOTES),
  GBP: () => import("./notes/gbp").then((m) => m.GBP_NOTES),
};
const files = new Map<string, Blob>();
const loading = new Map<string, Promise<void>>();

/** Billet au vrai dessin : le seul qui ait une image. */
export const isNoteKey = (key: string): boolean => {
  const v = moneyValue(key);
  return v?.kind === "note" && v.real;
};
/** Fichier d'un billet ; undefined : aucun dessin officiel, ou `loadNotes` pas encore fini. */
export const noteFile = (key: string): Blob | undefined => files.get(key);

const blobOf = (url: string): Blob => new Blob([Uint8Array.from(atob(url.slice(url.indexOf(",") + 1)), (c) => c.charCodeAt(0))], { type: NOTE_MIME });
/** Lit une fois les images de la monnaie de `key` ; un échec se retente à l'appel suivant. */
export function loadNotes(key: string): Promise<void> {
  const currency = key.slice(0, 3);
  const busy = loading.get(currency);
  if (busy !== undefined) return busy;
  const none: Readonly<Record<string, string>> = {};
  const read = (SETS[currency]?.() ?? Promise.resolve(none)).then(
    (urls) => Object.entries(urls).forEach(([k, url]) => files.set(k, blobOf(url))),
    (e: unknown) => {
      loading.delete(currency);
      throw e;
    },
  );
  loading.set(currency, read);
  return read;
}
/** Billets que `ids` montrent, leurs fichiers lus ; à attendre avant un dessin sans reprise (export, vignette). Le document est
 *  lu avant le premier `await`. */
export async function notesOf(doc: Partial<Pick<CoreDocument, "element">>, ids: readonly string[]): Promise<readonly string[]> {
  const keys = new Set<string>();
  for (const id of ids) {
    const key = doc.element?.(id)?.look?.money;
    if (key !== undefined && isNoteKey(key)) keys.add(key);
  }
  await Promise.all([...keys].map((key) => loadNotes(key).catch(() => undefined))); // image illisible : dessin schématique
  return [...keys].filter((key) => noteFile(key) !== undefined);
}
