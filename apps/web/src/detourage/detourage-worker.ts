// OJ83 (D3-D7) : Worker du détourage. Créé par `main.ts` au premier « Retirer le fond », arrêté par `lanceur.ts`.
// Le moteur (`onnxruntime-web`, WASM) et le modèle (`u2netp.onnx`) ne sont chargés qu'à la première demande de détourage,
// depuis les fichiers livrés avec l'application (aucun réseau). Les pixels décodés sont gardés par clé (trois au plus) :
// un trait du pinceau ne redécode pas la photo. Rend `{ id, png, bitmap, change }` ou `{ id, error }`, et `{ id, etape }`.
// Aucun test ne résout ce fichier (navigateur et moteur) : l'essai `scripts/essais/oj83-detourage-navigateur.mjs` le joue.
import { decodeImage, DISPLAY_MAX, fittedSize, ImageTooLargeError, type DecodePorts } from "../platform/image-decode";
import { pixelErrorMessage } from "../platform/pixel-runner";
import type { ImageSource, MessageDetourage } from "./lanceur";
import { appliquerFond, COTE, peindreTrait, preparerEntree } from "./pixels";

const ILLISIBLE = "image illisible";
const ports: DecodePorts = {
  createImageBitmap: (src, opts) => self.createImageBitmap(src, opts),
  loadSvg: () => Promise.reject(new Error("pour une photo seulement")),
};

type Ort = typeof import("onnxruntime-web/wasm");
interface Moteur { readonly ort: Ort; readonly session: import("onnxruntime-web/wasm").InferenceSession }
let moteur: Promise<Moteur> | null = null;

// Fichiers livrés, émis par vite à côté du Worker (noms empreintés) : le modèle par cette adresse, le moteur WASM par
// celle qu'onnxruntime calcule lui-même (`new URL("ort-wasm-simd-threaded.wasm", import.meta.url)` dans son code).
// vocabulaire : chemin du fichier livré, jamais montré
const MODELE = new URL("../../detourage-modele/u2netp.onnx", import.meta.url).href;

async function charger(fils: number): Promise<Moteur> {
  const ort = await import("onnxruntime-web/wasm");
  ort.env.wasm.numThreads = fils;
  ort.env.wasm.proxy = false;
  const rep = await fetch(MODELE);
  // vocabulaire : cause écrite au journal de la console, jamais montrée (le panneau dit MESSAGES.echec)
  if (!rep.ok) throw new Error(`fichier du calcul absent (${rep.status})`);
  const session = await ort.InferenceSession.create(new Uint8Array(await rep.arrayBuffer()), {
    // vocabulaire : nom du moteur d'onnxruntime, jamais montré
    executionProviders: ["wasm"],
    graphOptimizationLevel: "all",
  });
  return { ort, session };
}

interface Pixels { readonly px: Uint8ClampedArray; readonly w: number; readonly h: number }
/** Pixels décodés par clé, du moins au plus récemment servis ; trois au plus (base, courant, dernier résultat). */
const gardes = new Map<string, Pixels>();
const garder = (cle: string, p: Pixels): void => {
  gardes.delete(cle);
  gardes.set(cle, p);
  while (gardes.size > 3) gardes.delete(gardes.keys().next().value!);
};

async function pixelsDe(src: ImageSource): Promise<Pixels> {
  const deja = gardes.get(src.cle);
  if (deja !== undefined) {
    garder(src.cle, deja); // remonte en tête : la base relue à chaque « Garder » n'est pas évincée
    return deja;
  }
  let bitmap: ImageBitmap;
  try {
    bitmap = (await decodeImage(src.blob, "png", Infinity, ports)).bitmap;
  } catch (err) {
    throw err instanceof ImageTooLargeError ? err : new Error(ILLISIBLE);
  }
  const w = bitmap.width, h = bitmap.height;
  const ctx = new OffscreenCanvas(w, h).getContext("2d", { willReadFrequently: true });
  if (ctx === null) {
    bitmap.close();
    throw new Error("contexte 2D indisponible dans le Worker");
  }
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  const p = { px: ctx.getImageData(0, 0, w, h).data, w, h };
  garder(src.cle, p);
  return p;
}

/** PNG pleine résolution et sa copie d'affichage (même `decodeImage` que le pot). */
async function rendre(id: number, sortie: string, p: Pixels, change: number): Promise<void> {
  const canvas = new OffscreenCanvas(p.w, p.h);
  canvas.getContext("2d")!.putImageData(new ImageData(p.px as Uint8ClampedArray<ArrayBuffer>, p.w, p.h), 0, 0);
  // Copie d'affichage prise sur la toile (aucun redécodage du PNG), réduite comme `decodeImage` au-delà de DISPLAY_MAX.
  const vue = fittedSize(p.w, p.h, DISPLAY_MAX);
  const [png, bitmap] = await Promise.all([
    canvas.convertToBlob({ type: "image/png" }),
    createImageBitmap(canvas, vue.w === p.w && vue.h === p.h ? {} : { resizeWidth: vue.w, resizeHeight: vue.h, resizeQuality: "high" }),
  ]);
  garder(sortie, p);
  self.postMessage({ id, png, bitmap, change }, { transfer: [bitmap] });
}

async function detourer(d: Extract<MessageDetourage, { type: "detourer" }>): Promise<void> {
  if (moteur === null) {
    self.postMessage({ id: d.id, etape: "chargement" });
    moteur = charger(d.fils);
    // Un échec de chargement n'est pas gardé : la demande suivante réessaie.
    moteur.catch(() => (moteur = null));
  }
  // Chargement du moteur et décodage de la photo en même temps (indépendants).
  const [m, src] = await Promise.all([moteur, pixelsDe(d.source)]);
  self.postMessage({ id: d.id, etape: "calcul" });
  const entree = new m.ort.Tensor("float32", preparerEntree(src.px, src.w, src.h), [1, 3, COTE, COTE]);
  const sorties = await m.session.run({ [m.session.inputNames[0]!]: entree });
  const t = sorties[m.session.outputNames[0]!]!;
  const dims = t.dims;
  const px = new Uint8ClampedArray(src.px);
  const change = appliquerFond(px, src.w, src.h, t.data as Float32Array, dims[dims.length - 1]!, dims[dims.length - 2]!);
  for (const v of Object.values(sorties)) v.dispose();
  await rendre(d.id, d.sortie, { px, w: src.w, h: src.h }, change);
}

async function peindre(d: Extract<MessageDetourage, { type: "peindre" }>): Promise<void> {
  const cible = await pixelsDe(d.cible);
  const base = d.base === null ? null : await pixelsDe(d.base);
  const memeTaille = base !== null && base.w === cible.w && base.h === cible.h;
  const px = new Uint8ClampedArray(cible.px);
  const change = peindreTrait(px, memeTaille ? base.px : null, cible.w, cible.h, d.trait);
  await rendre(d.id, d.sortie, { px, w: cible.w, h: cible.h }, change);
}

self.onmessage = async (e: MessageEvent<MessageDetourage>): Promise<void> => {
  const d = e.data;
  try {
    if (d.type === "detourer") await detourer(d);
    else await peindre(d);
  } catch (err) {
    self.postMessage({ id: d.id, error: pixelErrorMessage(err) });
  }
};
