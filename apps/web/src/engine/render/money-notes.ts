/**
 * OT91 : images officielles des billets, livrées avec l'application (hors ligne compris) et lues au premier billet montré ou
 * exporté. Un tableau enregistré ne les contient pas : il garde la marque du billet. Leur clé est cette marque (`EUR/note/500`),
 * qu'aucune empreinte d'asset ne peut imiter : les magasins d'images (`image-cache.ts`, exports) les servent comme un asset.
 */
import type { CoreDocument } from "../../core/api";
import { parseMoneyMark } from "../../core/money-mark";

export const NOTE_MIME = "image/jpeg";
let files: ReadonlyMap<string, Blob> | null = null;
let loading: Promise<void> | null = null;

export const isNoteKey = (key: string): boolean => parseMoneyMark(key)?.kind === "note";
/** Fichier d'un billet ; undefined : aucun dessin officiel, ou `loadNotes` pas encore fini. */
export const noteFile = (key: string): Blob | undefined => files?.get(key);

const blobOf = (url: string): Blob => new Blob([Uint8Array.from(atob(url.slice(url.indexOf(",") + 1)), (c) => c.charCodeAt(0))], { type: NOTE_MIME });
/** Lit les images une fois ; un échec se retente à l'appel suivant. */
export function loadNotes(): Promise<void> {
  return (loading ??= import("./notes/eur").then(
    ({ EUR_NOTES }) => void (files = new Map(Object.entries(EUR_NOTES).map(([key, url]) => [key, blobOf(url)]))),
    (e: unknown) => {
      loading = null;
      throw e;
    },
  ));
}
/** Billets que `ids` montrent, leurs fichiers lus ; à attendre avant un dessin sans reprise (export, vignette). Le document est
 *  lu avant le premier `await`. */
export async function notesOf(doc: Partial<Pick<CoreDocument, "element">>, ids: readonly string[]): Promise<readonly string[]> {
  const keys = new Set<string>();
  for (const id of ids) {
    const key = doc.element?.(id)?.look?.money;
    if (key !== undefined && isNoteKey(key)) keys.add(key);
  }
  if (keys.size > 0) await loadNotes().catch(() => undefined); // image illisible : dessin schématique
  return [...keys].filter((key) => noteFile(key) !== undefined);
}
