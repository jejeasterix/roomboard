// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const creer = vi.fn();
vi.mock("tesseract.js", () => ({ createWorker: (...a: unknown[]) => creer(...a) }));

import { lireTexte } from "./lire";

const BLOC = {
  blocks: [{ paragraphs: [{ lines: [{ text: "Bonjour le monde\n", confidence: 91, bbox: { x0: 10, y0: 20, x1: 110, y1: 44 } }] }] }],
};

function faux(recognize: (...a: unknown[]) => Promise<unknown>) {
  const terminate = vi.fn(async () => undefined);
  creer.mockImplementation(async () => ({ recognize, terminate }));
  return terminate;
}

afterEach(() => { vi.unstubAllGlobals(); });
beforeEach(() => { creer.mockReset(); }); // sans valeur rendue : vitest la prendrait pour une fonction de nettoyage

describe("lireTexte", () => {
  it("crée le Worker avec des chemins locaux, lit avec blocks:true, rend les lignes et termine le Worker", async () => {
    const recognize = vi.fn(async () => ({ data: BLOC }));
    const terminate = faux(recognize);
    const blob = new Blob(["x"]);
    const lignes = await lireTexte(blob, "fra", { onProgress: () => undefined, signal: new AbortController().signal });
    expect(lignes).toEqual([{ texte: "Bonjour le monde", x: 10, y: 20, w: 100, h: 24, confiance: 91 }]);
    const [langue, oem, opts] = creer.mock.calls[0] as [string, number, Record<string, unknown>];
    expect([langue, oem]).toEqual(["fra", 1]);
    expect(opts).toMatchObject({ workerBlobURL: false, cacheMethod: "none", gzip: true });
    for (const k of ["workerPath", "corePath", "langPath"]) expect(String(opts[k])).toMatch(/\/reconnaissance\//);
    expect(recognize).toHaveBeenCalledWith(blob, {}, { blocks: true });
    expect(terminate).toHaveBeenCalledTimes(1);
  });

  it("relaie l'avancement de la lecture (0..1) et ignore les autres étapes", async () => {
    faux(async () => ({ data: BLOC }));
    const vus: number[] = [];
    await lireTexte(new Blob(["x"]), "eng", { onProgress: (p) => vus.push(p), signal: new AbortController().signal });
    const logger = (creer.mock.calls[0]![2] as { logger: (m: { status: string; progress: number }) => void }).logger;
    logger({ status: "loading tesseract core", progress: 0.5 });
    logger({ status: "recognizing text", progress: 0.25 });
    expect(vus).toEqual([0.25]);
  });

  it("annulation : le Worker est terminé et la lecture rejette AbortError", async () => {
    const terminate = faux(() => new Promise(() => undefined)); // ne rend jamais
    const ctl = new AbortController();
    const p = lireTexte(new Blob(["x"]), "fra", { onProgress: () => undefined, signal: ctl.signal });
    await vi.waitFor(() => expect(creer).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 0));
    ctl.abort();
    await expect(p).rejects.toMatchObject({ name: "AbortError" });
    expect(terminate).toHaveBeenCalledTimes(1);
  });

  it("signal déjà annulé : rejette sans créer de Worker", async () => {
    const ctl = new AbortController();
    ctl.abort();
    await expect(lireTexte(new Blob(["x"]), "fra", { onProgress: () => undefined, signal: ctl.signal })).rejects.toMatchObject({ name: "AbortError" });
    expect(creer).not.toHaveBeenCalled();
  });

  it("échec de la lecture : le Worker est terminé, l'erreur passe", async () => {
    const terminate = faux(async () => {
      throw new Error("boum");
    });
    await expect(lireTexte(new Blob(["x"]), "fra", { onProgress: () => undefined, signal: new AbortController().signal })).rejects.toThrow("boum");
    expect(terminate).toHaveBeenCalledTimes(1);
  });

  it("annuler pendant le chargement : rejette tout de suite AbortError ; le Worker, une fois créé, est terminé", async () => {
    let creeEnfin!: (w: unknown) => void;
    creer.mockImplementation(() => new Promise((ok) => { creeEnfin = ok; })); // createWorker ne se règle pas encore
    const ctl = new AbortController();
    const p = lireTexte(new Blob(["x"]), "fra", { onProgress: () => undefined, signal: ctl.signal });
    await vi.waitFor(() => expect(creer).toHaveBeenCalled());
    ctl.abort();
    await expect(p).rejects.toMatchObject({ name: "AbortError" });
    const terminate = vi.fn(async () => undefined);
    creeEnfin({ recognize: vi.fn(), terminate });
    await vi.waitFor(() => expect(terminate).toHaveBeenCalledTimes(1));
  });

  it("échec du Worker sans que createWorker se règle (errorHandler) : la lecture rejette au lieu de rester figée", async () => {
    creer.mockImplementation(() => new Promise(() => undefined)); // tesseract.js avale ces échecs : seul errorHandler les signale
    const p = lireTexte(new Blob(["x"]), "fra", { onProgress: () => undefined, signal: new AbortController().signal });
    await vi.waitFor(() => expect(creer).toHaveBeenCalled());
    const opts = creer.mock.calls[0]![2] as { errorHandler?: (e: unknown) => void };
    expect(typeof opts.errorHandler).toBe("function");
    opts.errorHandler!("langue introuvable");
    await expect(p).rejects.toThrow("langue introuvable");
  });

  it("errorHandler puis createWorker qui se règle dans la foulée : le Worker est quand même terminé", async () => {
    let creeEnfin!: (w: unknown) => void;
    creer.mockImplementation(() => new Promise((ok) => { creeEnfin = ok; }));
    const p = lireTexte(new Blob(["x"]), "fra", { onProgress: () => undefined, signal: new AbortController().signal });
    p.catch(() => undefined);
    await vi.waitFor(() => expect(creer).toHaveBeenCalled());
    const terminate = vi.fn(async () => undefined);
    (creer.mock.calls[0]![2] as { errorHandler: (e: unknown) => void }).errorHandler("boum");
    creeEnfin({ recognize: vi.fn(), terminate }); // dans le même tour : avant que le `finally` ne passe
    await expect(p).rejects.toThrow("boum");
    await vi.waitFor(() => expect(terminate).toHaveBeenCalledTimes(1));
  });

  it("tesseract avale l'échec du chargement de la langue (createWorker ne se règle jamais) : la lecture échoue et le Worker brut est terminé", async () => {
    const terminerBrut = vi.fn();
    class FauxWorker { terminate = terminerBrut; constructor(_u: string) { /* Worker brut de tesseract */ } }
    vi.stubGlobal("Worker", FauxWorker);
    const ancien = globalThis.Worker;
    creer.mockImplementation((_l: string, _o: number, opts: { errorHandler: (e: unknown) => void }) => {
      new globalThis.Worker("worker.min.js"); // spawnWorker, avant le premier await de createWorker
      queueMicrotask(() => opts.errorHandler("langue introuvable"));
      return new Promise(() => undefined); // jamais réglé
    });
    await expect(lireTexte(new Blob(["x"]), "fra", { onProgress: () => undefined, signal: new AbortController().signal })).rejects.toThrow("langue introuvable");
    expect(terminerBrut).toHaveBeenCalledTimes(1);
    expect(globalThis.Worker).toBe(ancien); // le remplacement est restauré aussitôt
  });
});
