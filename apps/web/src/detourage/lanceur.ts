// OJ83 (D3, D9) : lanceur du Worker de détourage. Le Worker est créé à la première demande (jamais au démarrage), gardé
// tant qu'il sert, arrêté `DETOURAGE_IDLE_MS` après sa dernière réponse, sur une erreur, un délai dépassé ou « Arrêter ».
// Une demande à la fois (le contrôleur d'onglet les met en ordre). « Arrêter » termine le Worker : le calcul du moteur ne
// s'interrompt pas autrement ; le suivant recharge moteur et modèle.
import type { WorkerLike } from "../platform/one-shot-worker";
import type { Trait } from "./pixels";

export const DETOURAGE_IDLE_MS = 60_000;
/** Délai d'une demande : chargement et calcul sur un PC lent (≈ 9 s mesurées en estimation, étude OI89 § 2), large. */
export const DETOURAGE_TIMEOUT_MS = 180_000;
export const DETOURAGE_FAILED_MESSAGE = "calcul du fond interrompu";
export const DETOURAGE_BUSY_MESSAGE = "un calcul du fond est déjà en cours";

export type EtapeDetourage = "chargement" | "calcul";
/** Image donnée au Worker : `cle` nomme ses pixels décodés, gardés par le Worker pour la demande suivante. */
export interface ImageSource { readonly cle: string; readonly blob: Blob }
export interface ResultatPng { readonly png: Blob; readonly bitmap: ImageBitmap; readonly change: number }
/** Trait du pinceau : `cible` (asset courant), `base` (pixels d'avant le détourage, pour « Garder »), `sortie` (clé du résultat). */
export interface JobPinceau { readonly cible: ImageSource; readonly base: ImageSource | null; readonly sortie: string; readonly trait: Trait }

/** Messages vers le Worker. */
export type MessageDetourage =
  | { readonly id: number; readonly type: "detourer"; readonly source: ImageSource; readonly sortie: string; readonly fils: number }
  | ({ readonly id: number; readonly type: "peindre" } & JobPinceau);

export interface DetourageRunner {
  /** Retire le fond de `source` ; le résultat est gardé par le Worker sous `sortie`. */
  detourer(source: ImageSource, sortie: string, o: { onEtape(e: EtapeDetourage): void }): Promise<ResultatPng>;
  /** Applique un trait ; `change: 0` : aucun pixel changé (PNG et bitmap quand même rendus). */
  peindre(job: JobPinceau): Promise<ResultatPng>;
  /** Arrête le calcul en cours (rejet `AbortError`) et le Worker. */
  arreter(): void;
  dispose(): void;
}

/** Fils du moteur (D5) : un sans isolation cross-origin (pas de mémoire partagée), sinon jusqu'à quatre. */
export function filsDisponibles(g: { crossOriginIsolated?: boolean; navigator?: { hardwareConcurrency?: number } } = globalThis): number {
  return g.crossOriginIsolated === true ? Math.max(1, Math.min(4, g.navigator?.hardwareConcurrency ?? 1)) : 1;
}

interface EnCours {
  readonly id: number;
  readonly onEtape: (e: EtapeDetourage) => void;
  readonly ok: (r: ResultatPng) => void;
  readonly ko: (e: Error) => void;
  readonly delai: ReturnType<typeof setTimeout>;
}

const fermer = (d: Readonly<Record<string, unknown>>): void => (d["bitmap"] as { close?: () => void } | undefined)?.close?.();

export function createDetourageRunner(spawn: () => WorkerLike, opts: { readonly idleMs?: number; readonly timeoutMs?: number } = {}): DetourageRunner {
  const idleMs = opts.idleMs ?? DETOURAGE_IDLE_MS;
  const timeoutMs = opts.timeoutMs ?? DETOURAGE_TIMEOUT_MS;
  let worker: WorkerLike | null = null;
  let cours: EnCours | null = null;
  let repos: ReturnType<typeof setTimeout> | undefined;
  let seq = 0;

  const stop = (): void => {
    clearTimeout(repos);
    repos = undefined;
    worker?.terminate();
    worker = null;
  };
  const finir = (): EnCours | null => {
    const c = cours;
    cours = null;
    if (c !== null) clearTimeout(c.delai);
    return c;
  };
  const echouer = (e: Error): void => {
    const c = finir();
    stop();
    c?.ko(e);
  };
  function ensure(): WorkerLike {
    if (worker !== null) return worker;
    const w = spawn();
    w.onmessage = (e) => {
      const d = e.data as Readonly<Record<string, unknown>> | null;
      if (typeof d !== "object" || d === null) return;
      // Réponse d'une demande arrêtée ou périmée : son bitmap est fermé, rien d'autre.
      if (cours === null || d["id"] !== cours.id) {
        fermer(d);
        return;
      }
      if (d["etape"] === "chargement" || d["etape"] === "calcul") {
        cours.onEtape(d["etape"]);
        return;
      }
      if (typeof d["error"] === "string") {
        echouer(new Error(d["error"]));
        return;
      }
      const png = d["png"], bitmap = d["bitmap"], change = d["change"];
      if (!(png instanceof Blob) || typeof bitmap !== "object" || bitmap === null || typeof change !== "number") {
        fermer(d);
        echouer(new Error(DETOURAGE_FAILED_MESSAGE));
        return;
      }
      const c = finir();
      clearTimeout(repos);
      repos = setTimeout(stop, idleMs);
      c?.ok({ png, bitmap: bitmap as ImageBitmap, change });
    };
    w.onerror = () => echouer(new Error(DETOURAGE_FAILED_MESSAGE));
    worker = w;
    return w;
  }
  function envoyer(m: (id: number) => MessageDetourage, onEtape: (e: EtapeDetourage) => void): Promise<ResultatPng> {
    if (cours !== null) return Promise.reject(new Error(DETOURAGE_BUSY_MESSAGE));
    return new Promise<ResultatPng>((ok, ko) => {
      const id = ++seq;
      clearTimeout(repos);
      const delai = setTimeout(() => echouer(new Error(DETOURAGE_FAILED_MESSAGE)), timeoutMs);
      cours = { id, onEtape, ok, ko, delai };
      try {
        ensure().postMessage(m(id), []);
      } catch (e) {
        echouer(e instanceof Error ? e : new Error(String(e)));
      }
    });
  }
  return {
    detourer(source, sortie, o) {
      return envoyer((id) => ({ id, type: "detourer", source, sortie, fils: filsDisponibles() }), o.onEtape);
    },
    peindre(job) {
      return envoyer((id) => ({ id, type: "peindre", ...job }), () => undefined);
    },
    arreter() {
      const c = finir();
      stop();
      c?.ko(new DOMException("Calcul arrêté.", "AbortError"));
    },
    dispose() {
      this.arreter();
    },
  };
}
