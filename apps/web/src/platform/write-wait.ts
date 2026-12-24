/**
 * Fermer pendant un enregistrement (OS4, H4 ; OS12, H16) : la même règle pour la fenêtre, la sortie de l'application et un
 * onglet, chacun avec sa propre attente. On attend la fin de l'écriture ; au bout de `CLOSE_WAIT_MS`, ou à une seconde demande, on propose de fermer quand
 * même, car une écriture peut ne jamais finir. Pendant la question, les autres demandes de même genre ne font rien.
 */
import { STILL_WRITING_MESSAGE } from "./files";

export const CLOSE_WAIT_MS = 10_000;

export interface WriteWait {
  /** `written` : plus rien ne s'écrit ; `force` : fermer quand même ; `stay` : rester ouvert. */
  end(pending: Promise<void> | null): Promise<"written" | "force" | "stay">;
  /** Vrai tant qu'une demande attend l'écriture ou la réponse. */
  waiting(): boolean;
}

/** `ask` ne rejette jamais. */
export function createWriteWait(ask: (message: string) => Promise<boolean>): WriteWait {
  let waiting = false;
  let asking = false;
  const force = async (): Promise<"force" | "stay"> => {
    if (asking) return "stay";
    asking = true;
    try {
      return (await ask(STILL_WRITING_MESSAGE)) ? "force" : "stay";
    } finally {
      asking = false;
    }
  };
  return {
    waiting: () => waiting,
    async end(pending) {
      if (pending === null) return "written";
      if (waiting) return force();
      waiting = true;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const late = new Promise<"late">((resolve) => {
        timer = setTimeout(() => resolve("late"), CLOSE_WAIT_MS);
      });
      try {
        return (await Promise.race([pending, late])) === "late" ? await force() : "written";
      } finally {
        clearTimeout(timer);
        waiting = false;
      }
    },
  };
}
