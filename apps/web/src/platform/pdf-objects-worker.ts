/**
 * Entrée du Worker d'extraction des PDF (OG99, D6, DA1) : pdf.js joué dans ce Worker (`globalThis.pdfjsWorker`, voie de
 * la CLI, `apps/cli/src/pdf-node.ts`), un message par page puis `done` (`pdfObjectsJob`) ; toute exception devient
 * `{ kind: "error", code: "unreadable" }`. Le worker de pdf.js s'amorce seul sur `self` à son import et poste une poignée
 * de main que la page ignore (`collectPdfObjects`). Créé par `main.ts`, jamais par un test ; arrêté par `runStream`.
 */
import { messageOf } from "./messages";
import { pdfObjectsJob, type PdfjsObjectsModule, type PdfObjectsJob } from "./pdf-objects-reader";

async function loadPdfjs(): Promise<PdfjsObjectsModule> {
  const g = globalThis as { pdfjsWorker?: unknown };
  g.pdfjsWorker ??= await import("pdfjs-dist/legacy/build/pdf.worker.mjs");
  return (await import("pdfjs-dist/legacy/build/pdf.mjs")) as unknown as PdfjsObjectsModule;
}

self.onmessage = async (e: MessageEvent<PdfObjectsJob>): Promise<void> => {
  try {
    await pdfObjectsJob(await loadPdfjs(), e.data, (m, transfer) => self.postMessage(m, { transfer }));
  } catch (err) {
    self.postMessage({ kind: "error", code: "unreadable", message: messageOf(err) });
  }
};
