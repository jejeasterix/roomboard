/**
 * OS4 (X1-4, R7-1) : filet des erreurs que personne n'a rattrapées une fois l'application démarrée. Sans lui, le tableau
 * cesse de répondre sans rien dire. Un avis par sorte et par séance : une boucle d'image en panne lèverait à chaque image.
 */
import { isCorePanic } from "../core/panic";

export const CORE_PANIC_NOTICE =
  "RoomBoard a rencontré une erreur grave : ce tableau ne peut plus être modifié. Essayez « Enregistrer sous » pour garder une copie, puis relancez RoomBoard.";
export const UNEXPECTED_ERROR_NOTICE = "Une erreur inattendue est survenue. Par prudence, enregistrez votre tableau.";

export interface CrashTarget {
  addEventListener(type: "error", cb: (e: { readonly error?: unknown }) => void): void;
  addEventListener(type: "unhandledrejection", cb: (e: { readonly reason?: unknown }) => void): void;
}

export function installCrashNotice(target: CrashTarget, show: { grave(text: string): Promise<unknown>; notice(text: string): void }): void {
  let grave = false;
  let noticed = false;
  const seen = (e: unknown): void => {
    if (isCorePanic(e)) {
      if (grave) return;
      grave = true;
      void show.grave(CORE_PANIC_NOTICE).catch(() => show.notice(CORE_PANIC_NOTICE));
      return;
    }
    // Sans `Error` (« ResizeObserver loop », script d'une autre origine) ou `DOMException` (lecture d'un média interrompue,
    // droit refusé) : bruit du navigateur, le tableau n'est pas en cause.
    if (!(e instanceof Error) || e instanceof DOMException || noticed || grave) return;
    noticed = true;
    show.notice(UNEXPECTED_ERROR_NOTICE);
  };
  target.addEventListener("error", (e) => seen(e.error));
  target.addEventListener("unhandledrejection", (e) => seen(e.reason));
}
