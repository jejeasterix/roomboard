// Types du module de worker de pdf.js (pdfjs-dist 6.5.438 n'en livre pas) : le Worker d'extraction des PDF le pose sur
// `globalThis.pdfjsWorker` (OG99, D6), comme la CLI (`apps/cli/src/pdfjs-worker.d.ts`, cli-lot3 D32).
declare module "pdfjs-dist/legacy/build/pdf.worker.mjs" {
  export const WorkerMessageHandler: unknown;
}
