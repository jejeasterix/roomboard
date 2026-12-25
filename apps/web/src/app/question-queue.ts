/**
 * Pont page ↔ interface d'une question posée dans une boîte (OG99, D22, D23, DA4 ; commun depuis OT34) : l'espace de travail,
 * créé avant `App`, demande par `ask` (promesse) ; `App` lit `pending()` (signal Solid) et monte la boîte ; la boîte répond par
 * `answer`. Une question à la fois, dans l'ordre ; entre deux, `pending()` repasse à null le temps d'une micro-tâche : la boîte
 * est remontée neuve.
 */
import { createSignal } from "solid-js";

export interface QuestionQueue<Q, A> {
  ask(question: Q): Promise<A>;
  pending(): Q | null;
  answer(a: A): void;
}

export function createQuestionQueue<Q extends object, A>(): QuestionQueue<Q, A> {
  const [pending, setPending] = createSignal<Q | null>(null);
  const queue: Array<{ readonly question: Q; readonly resolve: (a: A) => void }> = [];
  const show = (): void => void setPending(() => queue[0]?.question ?? null);
  return {
    ask(question) {
      return new Promise((resolve) => {
        queue.push({ question, resolve });
        if (queue.length === 1) show();
      });
    },
    pending,
    answer(a) {
      const head = queue.shift();
      if (head === undefined) return;
      setPending(null);
      head.resolve(a);
      if (queue.length > 0) queueMicrotask(show);
    },
  };
}
