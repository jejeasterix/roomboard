/**
 * Pont page ↔ interface du choix d'import d'un PDF (OG99, D22, D23, DA4) : l'espace de travail, créé avant `App`, demande
 * le mode par `ask` (promesse) ; `App` lit `pending()` (signal Solid) et monte la boîte ; la boîte répond par `answer`
 * (null : Annuler). Une question à la fois, dans l'ordre des PDF ; entre deux questions, `pending()` repasse à null le
 * temps d'une micro-tâche : la boîte est remontée, choix 1 présélectionné à chaque fois, sans mémoire (H1-3).
 */
import { createSignal } from "solid-js";
import type { PdfImportMode } from "./pdf-mode";

export interface PdfChoice {
  ask(name: string): Promise<PdfImportMode | null>;
  pending(): string | null;
  answer(mode: PdfImportMode | null): void;
}

export function createPdfChoice(): PdfChoice {
  const [pending, setPending] = createSignal<string | null>(null);
  const queue: Array<{ readonly name: string; readonly resolve: (m: PdfImportMode | null) => void }> = [];
  const show = (): void => void setPending(queue[0]?.name ?? null);
  return {
    ask(name) {
      return new Promise((resolve) => {
        queue.push({ name, resolve });
        if (queue.length === 1) show();
      });
    },
    pending,
    answer(mode) {
      const head = queue.shift();
      if (head === undefined) return;
      setPending(null);
      head.resolve(mode);
      if (queue.length > 0) queueMicrotask(show);
    },
  };
}
