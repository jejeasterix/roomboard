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
  // Dans tesseract.js 7, seul l'échec de `load` rejette `createWorker` ; les autres sont avalés et seul `errorHandler` les
  // signale. La création, la lecture et l'annulation courent donc ensemble contre une même promesse d'échec.
  let echouer!: (e: unknown) => void;
  const echec = new Promise<never>((_ok, ko) => { echouer = ko; });
  echec.catch(() => undefined);
  let termine = false;
  let worker: Awaited<ReturnType<typeof createWorker>> | null = null;
  // Worker brut créé par `createWorker` (avant son premier `await`) ; seul recours quand la promesse ne se règle jamais.
  let brut: Worker | null = null;
  const arreter = (): void => {
    termine = true;
    if (worker !== null) void worker.terminate();
    else if (brut !== null) brut.terminate();
    worker = null;
    brut = null;
  };
  const surAnnulation = (): void => echouer(erreurAnnulation());
  signal.addEventListener("abort", surAnnulation, { once: true });
  const WorkerOrigine = globalThis.Worker;
  try {
    let creation: ReturnType<typeof createWorker>;
    if (typeof WorkerOrigine === "function") {
      // Remplacement le temps de l'appel synchrone seulement : la sous-classe retient l'instance que crée tesseract.
      globalThis.Worker = class extends WorkerOrigine {
        constructor(...a: ConstructorParameters<typeof Worker>) {
          super(...a);
          brut = this;
        }
      };
    }
    try {
      creation = createWorker(langue, 1, {
        workerPath: ressource("worker.min.js"),
        corePath: ressource(""),
        langPath: ressource(""),
        workerBlobURL: false,
        cacheMethod: "none",
        gzip: true,
        errorHandler: (e: unknown) => echouer(e instanceof Error ? e : new Error(String(e))),
        logger: (m: { status: string; progress: number }) => {
          if (m.status === "recognizing text") onProgress(m.progress);
        },
      });
    } finally {
      globalThis.Worker = WorkerOrigine;
    }
    // Retenu dès qu'il existe, même si l'abandon (annulation, échec) a déjà gagné la course : `arreter` le termine, ou
    // lui-même s'il est créé après.
    creation.then((w) => { if (termine) void w.terminate(); else worker = w; }, () => undefined);
    const w = await Promise.race([creation, echec]);
    const { data } = await Promise.race([w.recognize(entree, {}, { blocks: true }), echec]);
    return (data.blocks ?? [])
      .flatMap((b) => b.paragraphs)
      .flatMap((p) => p.lines)
      .map((l) => ({ texte: l.text.replace(/\s+$/, ""), x: l.bbox.x0, y: l.bbox.y0, w: l.bbox.x1 - l.bbox.x0, h: l.bbox.y1 - l.bbox.y0, confiance: l.confidence }));
  } finally {
    signal.removeEventListener("abort", surAnnulation);
    arreter();
  }
}
