/**
 * Choix d'import d'un PDF (OG99, D22, D23, DA4) : la file de questions commune (`question-queue.ts`), null valant Annuler ; choix 1
 * présélectionné à chaque fois, sans mémoire (H1-3). OH69 (D6) : la question porte `word` (document Word converti) ; la boîte en
 * tire son titre (D11).
 */
import type { PdfImportMode } from "./pdf-mode";
import { createQuestionQueue } from "./question-queue";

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
  const queue = createQuestionQueue<PdfQuestion, PdfImportMode | null>();
  return { ...queue, ask: (name, word = false) => queue.ask({ name, word }) };
}
