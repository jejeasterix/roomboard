/**
 * Pont page ↔ interface du choix d'import d'un PDF (OG99, D22, D23, DA4) : l'espace de travail, créé avant `App`, demande
 * le mode par `ask` (promesse) ; `App` lit `pending()` (signal Solid) et monte la boîte ; la boîte répond par `answer`
 * (null : Annuler). Une question à la fois, dans l'ordre des PDF ; entre deux questions, `pending()` repasse à null le
 * temps d'une micro-tâche : la boîte est remontée, choix 1 présélectionné à chaque fois, sans mémoire (H1-3).
 * OH69 (D6) : la question porte `word` (document Word converti) ; la boîte en tire son titre (D11).
 */
import { createSignal } from "solid-js";
import type { PdfImportMode } from "./pdf-mode";

/** Question montrée par la boîte : nom du fichier ; `word` vrai pour un document Word converti (OH69, D6). */
export interface PdfQuestion {
  readonly name: string;
  readonly word: boolean;
}

export interface PdfChoice {
  ask(name: string, word?: boolean): Promise<PdfImportMode | null>;
  pending(): PdfQuestion | null;
  answer(mode: PdfImportMode | null): void;
}

export function createPdfChoice(): PdfChoice {
  const [pending, setPending] = createSignal<PdfQuestion | null>(null);
  const queue: Array<{ readonly question: PdfQuestion; readonly resolve: (m: PdfImportMode | null) => void }> = [];
  const show = (): void => void setPending(queue[0]?.question ?? null);
  return {
    ask(name, word = false) {
      return new Promise((resolve) => {
        queue.push({ question: { name, word }, resolve });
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
