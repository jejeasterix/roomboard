/**
 * OJ83 (D2, D7-D10, D15, D16) : contrôleur du détourage d'un onglet. « Retirer le fond » et chaque trait du pinceau
 * écrivent un PNG neuf par la commande `Fill` (cible image, couleur null), comme le pot sur image (C6b) : une étape,
 * l'original gardé en `sourceAsset` par le cœur, Ctrl+Z rend la photo d'avant. Un calcul à la fois ; les traits arrivés
 * pendant un calcul attendent leur tour. Jeton `doc.version()` lu au départ, vérifié à l'arrivée et avant l'écriture
 * (patron `image-fill.ts`) : le document a changé, rien n'est écrit. Le Worker est créé à la première demande.
 * « Garder » recopie les pixels d'avant le détourage : gardés ici tant que l'image en descend, sinon `sourceAsset`.
 */
import type { Change, Command, CoreDocument, ImageData } from "../core/api";
import type { AssetStore } from "../core/asset-store";
import type { ImageCache } from "../engine/render/image-cache";
import type { DetourageRunner, ImageSource, ResultatPng } from "../detourage/lanceur";
import type { Trait } from "../detourage/pixels";
import { kindOfMime } from "../platform/image-import";
import type { PixelBakeRunner } from "../platform/pixel-runner";
import { pngName } from "./image-fill";

/** `#stage[data-detourage]` : "" rien fait ; calcul en route (`chargement`, `calcul`, `pinceau`) ; fin. */
export type EtatDetourage = "" | "chargement" | "calcul" | "pinceau" | "pret" | "arret" | "abandon" | "echec" | "refus";

/** Mots montrés dans le panneau (D15) : aucun terme technique. */
export const MESSAGES = {
  chargement: "Je prépare l'outil…",
  calcul: "Je retire le fond…",
  pinceau: "Je corrige…",
  pret: "Fond retiré. Corrige au pinceau si besoin.",
  arret: "Arrêté. La photo n'a pas changé.",
  abandon: "La photo a changé pendant le calcul : rien n'a été modifié.",
  echec: "Le fond n'a pas pu être retiré. Corrige au pinceau.",
  echecPinceau: "Le pinceau n'a pas pu s'appliquer. Réessaie.",
  rien: "Je n'ai pas trouvé de fond à retirer. Corrige au pinceau.",
  svg: "Pour une photo seulement.",
  absente: "La photo n'est plus là.",
} as const;

type Run = (c: Command) => Change | null;

export interface DetourageDeps {
  readonly doc: Pick<CoreDocument, "element" | "asset" | "version">;
  readonly assets: Pick<AssetStore, "put" | "get">;
  readonly images: Pick<ImageCache, "adopt">;
  /** Lanceur du Worker, créé au premier appel ; undefined : pas de Worker (essais sans navigateur). */
  readonly runner: () => DetourageRunner | undefined;
  /** Cuisson de luminosité, contraste et couleur transparente (Worker de pixels) ; absent : refus si l'image en porte. */
  readonly bake?: PixelBakeRunner;
  onState(): void;
}

export interface Detourage {
  retirerFond(id: string, page: string, run: Run): Promise<void>;
  peindre(id: string, page: string, trait: Trait, run: Run): Promise<void>;
  /** Arrête le calcul en cours (rien n'est écrit) et vide la file des traits. */
  arreter(): void;
  etat(): EtatDetourage;
  /** Image du dernier calcul lancé (son état et sa phrase sont ceux d'`etat` et `message`) ; null : aucun. */
  cible(): string | null;
  /** Phrase à montrer pour l'état courant ; null : rien à dire. */
  message(): string | null;
  /** Vrai pendant un calcul (détourage ou trait). */
  occupe(): boolean;
  /** Écoute les changements d'état (panneau) ; rend de quoi se désabonner. */
  onChange(cb: () => void): () => void;
  dispose(): void;
}

/** Pixels d'avant le détourage d'une image, et les assets qui en descendent (résultat, traits). */
interface Base { readonly source: ImageSource; readonly assets: Set<string> }

const estAnnulation = (e: unknown): boolean => e instanceof DOMException && e.name === "AbortError";
const aCuire = (i: ImageData): boolean => i.brightness !== undefined || i.contrast !== undefined || i.transparent !== undefined;

export function createDetourage(deps: DetourageDeps): Detourage {
  let runner: DetourageRunner | undefined;
  let etat: EtatDetourage = "";
  let message: string | null = null;
  let disposed = false;
  let calculs = 0;
  let cible: string | null = null;
  /** Chaîne des calculs : chacun part après l'écriture du précédent (il lit l'asset écrit). */
  let file: Promise<void> = Promise.resolve();
  /** Génération de la file : « Arrêter » la fait monter, les traits en attente d'avant sont jetés. */
  let generation = 0;
  const bases = new Map<string, Base>();
  /** Asset → clé des pixels gardés par le Worker (résultat qu'il vient de rendre). */
  const cles = new Map<string, string>();
  let n = 0;

  const ecoutes = new Set<() => void>();
  const prevenir = (): void => {
    deps.onState();
    for (const cb of [...ecoutes]) cb();
  };
  const set = (e: EtatDetourage, m: string | null): void => {
    etat = e;
    message = m;
    prevenir();
  };
  const lanceur = (): DetourageRunner | undefined => (runner ??= deps.runner());
  const imageDe = (id: string): ImageData | null => {
    const el = deps.doc.element(id);
    return el?.kind === "image" ? el.image : null;
  };
  const mimeDe = (asset: string): string => deps.assets.get(asset)?.type || deps.doc.asset(asset)?.mime || "";
  const source = (asset: string): ImageSource | null => {
    const blob = deps.assets.get(asset);
    return blob === undefined ? null : { cle: cles.get(asset) ?? asset, blob };
  };

  /** Met `travail` en file ; il reçoit un test « encore valable » (génération inchangée, onglet ouvert). */
  function enFile(travail: (valable: () => boolean) => Promise<void>): Promise<void> {
    const g = generation;
    const valable = (): boolean => !disposed && g === generation;
    const p = file.then(() => (valable() ? travail(valable) : undefined));
    file = p.catch(() => undefined);
    return p;
  }

  /** PNG au magasin puis `Fill`, jeton vérifié à chaque étape ; rend vrai si écrit. */
  async function ecrire(id: string, page: string, jeton: number, r: ResultatPng, run: Run, base: Base | null, sortie: string): Promise<boolean> {
    const perime = (): boolean => deps.doc.version() !== jeton;
    if (perime()) {
      r.bitmap.close();
      set("abandon", MESSAGES.abandon);
      return false;
    }
    const assetId = await deps.assets.put(r.png);
    const avant = imageDe(id);
    if (disposed || perime() || avant === null) {
      r.bitmap.close();
      if (!disposed) set("abandon", MESSAGES.abandon);
      return false;
    }
    const name = pngName(deps.doc.asset(avant.asset)?.name ?? "image");
    const change = run({ type: "Fill", page, target: { kind: "image", id, asset: { id: assetId, name, mime: "image/png", size: r.png.size } }, color: null });
    if (change === null || change.ids.length === 0) {
      r.bitmap.close();
      return false;
    }
    deps.images.adopt(assetId, r.bitmap);
    cles.set(assetId, sortie);
    base?.assets.add(assetId);
    return true;
  }

  /** Pixels d'avant le détourage : l'asset, ou sa version cuite s'il porte des réglages de pixels. */
  async function preparerBase(i: ImageData): Promise<ImageSource | null> {
    const blob = deps.assets.get(i.asset);
    if (blob === undefined) return null;
    if (!aCuire(i)) return { cle: i.asset, blob };
    if (deps.bake === undefined) throw new Error("cuisson indisponible");
    const kind = kindOfMime(mimeDe(i.asset)) ?? "png";
    const cuit = await deps.bake.bake("detourage", {
      source: async () => ({ blob, kind }),
      size: [i.w, i.h],
      ...(i.brightness === undefined ? {} : { brightness: i.brightness }),
      ...(i.contrast === undefined ? {} : { contrast: i.contrast }),
      ...(i.transparent === undefined ? {} : { transparent: i.transparent }),
    });
    return cuit === null ? null : { cle: `cuit:${i.asset}:${++n}`, blob: cuit };
  }

  async function avecCalcul<T>(f: () => Promise<T>): Promise<T> {
    calculs++;
    try {
      return await f();
    } finally {
      calculs--;
      if (!disposed) prevenir();
    }
  }

  return {
    retirerFond(id, page, run) {
      return enFile((valable) =>
        avecCalcul(async () => {
          cible = id;
          const i = imageDe(id);
          if (i === null) return set("refus", MESSAGES.absente);
          if (mimeDe(i.asset) === "image/svg+xml") return set("refus", MESSAGES.svg);
          const r = lanceur();
          if (r === undefined) return set("echec", MESSAGES.echec);
          const jeton = deps.doc.version();
          set("chargement", MESSAGES.chargement);
          let res: ResultatPng;
          let base: Base | null = null;
          const sortie = `r${++n}`;
          try {
            const src = await preparerBase(i);
            if (src === null) return set("refus", MESSAGES.absente);
            base = { source: src, assets: new Set([i.asset]) };
            res = await r.detourer(src, sortie, { onEtape: (e) => set(e, MESSAGES[e]) });
          } catch (e) {
            // « Arrêter » a déjà fait monter la génération : l'arrêt se dit quand même (onglet ouvert).
            if (estAnnulation(e)) return disposed ? undefined : set("arret", MESSAGES.arret);
            if (!valable()) return;
            console.warn(`RoomBoard : fond non retiré (${e instanceof Error ? e.message : String(e)})`);
            return set("echec", MESSAGES.echec);
          }
          if (!valable()) {
            res.bitmap.close();
            return;
          }
          if (res.change === 0) {
            res.bitmap.close();
            return set("pret", MESSAGES.rien);
          }
          if (await ecrire(id, page, jeton, res, run, base, sortie)) {
            bases.set(id, base);
            set("pret", MESSAGES.pret);
          }
        }),
      );
    },
    peindre(id, page, trait, run) {
      return enFile((valable) =>
        avecCalcul(async () => {
          cible = id;
          const i = imageDe(id);
          const r = lanceur();
          if (i === null || r === undefined) return;
          const courant = source(i.asset);
          if (courant === null) return;
          const connue = bases.get(id);
          const base = connue !== undefined && connue.assets.has(i.asset) ? connue : null;
          const repli = i.sourceAsset === undefined ? null : source(i.sourceAsset);
          const jeton = deps.doc.version();
          const sortie = `t${++n}`;
          set("pinceau", MESSAGES.pinceau);
          let res: ResultatPng;
          try {
            res = await r.peindre({ cible: courant, base: base?.source ?? repli, sortie, trait });
          } catch (e) {
            // « Arrêter » a déjà fait monter la génération : l'arrêt se dit quand même (onglet ouvert).
            if (estAnnulation(e)) return disposed ? undefined : set("arret", MESSAGES.arret);
            if (!valable()) return;
            console.warn(`RoomBoard : trait non appliqué (${e instanceof Error ? e.message : String(e)})`);
            return set("echec", MESSAGES.echecPinceau);
          }
          if (!valable() || res.change === 0) {
            res.bitmap.close();
            if (valable()) set("pret", null);
            return;
          }
          if (await ecrire(id, page, jeton, res, run, base, sortie)) set("pret", null);
        }),
      );
    },
    arreter() {
      generation++;
      runner?.arreter();
    },
    etat: () => etat,
    cible: () => cible,
    message: () => message,
    occupe: () => calculs > 0,
    onChange(cb) {
      ecoutes.add(cb);
      return () => void ecoutes.delete(cb);
    },
    dispose() {
      disposed = true;
      generation++;
      ecoutes.clear();
      runner?.dispose();
    },
  };
}
