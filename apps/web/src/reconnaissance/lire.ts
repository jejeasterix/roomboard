// OI77 (D3, D4, D6) : lecture du texte d'une image par tesseract.js, dans son propre Worker, tout en local.
// Ce module n'est chargé que par `import()` dynamique (au premier clic) : jamais importé statiquement ailleurs.
import { createWorker } from "tesseract.js";
import type { CodeLangue } from "./langues";
import type { LigneLue } from "./poser";

export interface OptionsLecture {
  /** Avancement de la lecture, 0 à 1. */
  readonly onProgress: (p: number) => void;
  readonly signal: AbortSignal;
}

type Source = ImageBitmap | HTMLCanvasElement | Blob;

const erreurAnnulation = (): Error => new DOMException("Lecture annulée.", "AbortError");

/** Adresse absolue d'une ressource émise sous `reconnaissance/` (valable avec `base: "./"`). */
const ressource = (rel: string): string => new URL(`./reconnaissance/${rel}`, document.baseURI).href;

/** tesseract.js ne lit pas un ImageBitmap directement : un canevas le porte jusqu'à un Blob. */
async function enBlob(src: Source): Promise<Blob | HTMLCanvasElement> {
  if (!("close" in src)) return src;
  const canevas = document.createElement("canvas");
  canevas.width = src.width;
  canevas.height = src.height;
  canevas.getContext("2d")!.drawImage(src, 0, 0);
  return new Promise<Blob>((ok, ko) => canevas.toBlob((b) => (b ? ok(b) : ko(new Error("image illisible"))), "image/png"));
}

export async function lireTexte(image: Source, langue: CodeLangue, { onProgress, signal }: OptionsLecture): Promise<LigneLue[]> {
  if (signal.aborted) throw erreurAnnulation();
  const entree = await enBlob(image);
  if (signal.aborted) throw erreurAnnulation();
  const worker = await createWorker(langue, 1, {
    workerPath: ressource("worker.min.js"),
    corePath: ressource(""),
    langPath: ressource(""),
    workerBlobURL: false,
    cacheMethod: "none",
    gzip: true,
    logger: (m: { status: string; progress: number }) => {
      if (m.status === "recognizing text") onProgress(m.progress);
    },
  });
  let fini = false;
  const arreter = () => {
    if (!fini) {
      fini = true;
      void worker.terminate();
    }
  };
  try {
    return await new Promise<LigneLue[]>((ok, ko) => {
      const surAnnulation = () => {
        arreter();
        ko(erreurAnnulation());
      };
      if (signal.aborted) return surAnnulation();
      signal.addEventListener("abort", surAnnulation, { once: true });
      worker.recognize(entree, {}, { blocks: true }).then(
        ({ data }) => {
          signal.removeEventListener("abort", surAnnulation);
          ok(
            (data.blocks ?? [])
              .flatMap((b) => b.paragraphs)
              .flatMap((p) => p.lines)
              .map((l) => ({ texte: l.text.replace(/\s+$/, ""), x: l.bbox.x0, y: l.bbox.y0, w: l.bbox.x1 - l.bbox.x0, h: l.bbox.y1 - l.bbox.y0, confiance: l.confidence })),
          );
        },
        (e: unknown) => {
          signal.removeEventListener("abort", surAnnulation);
          ko(e);
        },
      );
    });
  } finally {
    arreter();
  }
}
