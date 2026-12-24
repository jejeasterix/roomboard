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
import { kindOfMime, probeSize } from "../platform/image-import";
import type { PixelBakeRunner } from "../platform/pixel-runner";
import { pixelsOf } from "../core/image-params";
import { messageOf } from "../platform/messages";
import { pngName } from "./image-fill";

/** `#stage[data-detourage]` : "" rien fait ; calcul en route (`chargement`, `calcul`, `pinceau`) ; fin. */
export type EtatDetourage = "" | "chargement" | "calcul" | "pinceau" | "pret" | "arret" | "abandon" | "echec" | "refus";

/** OS12 (E3-7) : photo la plus grande acceptée. Le Worker en garde plusieurs copies décodées : 0,9 Go à 24 Mpx, 1,4 Go à
 *  48 Mpx, 2,4 Go à 100 Mpx (mesures : docs/essais/os12-longues-seances.md). */
export const DETOURAGE_MAX_PIXELS = 25_000_000;

/** Mots montrés dans le panneau (D15) : aucun terme technique. */
export const MESSAGES = {
  chargement: "Je prépare l'outil…",
  calcul: "Je retire le fond…",
  pret: "Fond retiré. Corrige au pinceau si besoin.",
  arret: "Arrêté. La photo n'a pas changé.",
  abandon: "La photo a changé pendant le calcul : rien n'a été modifié.",
  echec: "Le fond n'a pas pu être retiré. Corrige au pinceau.",
  echecPinceau: "Le pinceau n'a pas pu s'appliquer. Réessaie.",
  rien: "Je n'ai pas trouvé de fond à retirer. Corrige au pinceau.",
  svg: "Pour une photo seulement.",
  absente: "La photo n'est plus là.",
  tropGrande: "Photo trop grande pour cet outil. Réduis-la dans un autre logiciel.",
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
/** Pixels d'avant le détourage, un jeu par asset qui en descend : celui qui va avec l'état du document où cet asset est
 *  courant (sans les réglages que ce document porte encore ; `cuire` les ajoute au moment du trait). Ctrl+Z ramène un
 *  asset connu, donc aussi sa base : un réglage n'est jamais cuit deux fois. */
interface Base { readonly sources: Map<string, ImageSource> }

const estAnnulation = (e: unknown): boolean => e instanceof DOMException && e.name === "AbortError";
/** Réglages que `Fill` retire et que la base doit donc porter cuits (luminosité, contraste, couleur transparente) ; jamais
 *  les effets, que `Fill` garde (`BAKED` de `image.rs`). */
const aCuireDe = (i: ImageData): Omit<ReturnType<typeof pixelsOf>, "effects"> => {
  const { effects: _effets, ...reste } = pixelsOf(i);
  return reste;
};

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
  /** Taille lue dans l'en-tête, sans décoder ; illisible : laissée au Worker, qui refuse au-delà de 100 Mpx. */
  const tropGrande = async (asset: string): Promise<boolean> => {
    const blob = deps.assets.get(asset);
    const kind = kindOfMime(mimeDe(asset));
    const taille = blob === undefined || kind === null ? null : await probeSize(blob, kind);
    return taille !== null && taille.w * taille.h > DETOURAGE_MAX_PIXELS;
  };
  const source = (asset: string): ImageSource | null => {
    const blob = deps.assets.get(asset);
    return blob === undefined ? null : { cle: cles.get(asset) ?? asset, blob };
  };

  const echec = (quoi: string, e: unknown, m: string): void => {
    console.warn(`RoomBoard : ${quoi} (${messageOf(e)})`);
    set("echec", m);
  };
  /** Fin d'un calcul en erreur : « Arrêter » (déjà compté dans la génération) se dit, onglet ouvert ; un calcul périmé se tait. */
  const conclureErreur = (e: unknown, valable: () => boolean, quoi: string, m: string): void => {
    if (estAnnulation(e)) return disposed ? undefined : set("arret", MESSAGES.arret);
    if (valable()) echec(quoi, e, m);
  };

  /** Met `travail` en file ; il reçoit un test « encore valable » (génération inchangée, onglet ouvert). */
  function enFile(travail: (valable: () => boolean) => Promise<void>): Promise<void> {
    const g = generation;
    const valable = (): boolean => !disposed && g === generation;
    const p = file.then(() => (valable() ? travail(valable) : undefined));
    file = p.catch(() => undefined);
    return p;
  }

  /** PNG au magasin puis `Fill`, jeton vérifié à chaque étape ; rend vrai si écrit. Le bitmap est adopté par le cache
   *  après une écriture réussie, fermé dans tous les autres cas. */
  async function ecrire(id: string, page: string, jeton: number, r: ResultatPng, run: Run, base: Base | null, baseApres: ImageSource, sortie: string, rate: string): Promise<boolean> {
    const perime = (): boolean => deps.doc.version() !== jeton;
    let adopte = false;
    try {
      if (perime()) return (set("abandon", MESSAGES.abandon), false);
      let assetId: string;
      try {
        assetId = await deps.assets.put(r.png);
      } catch (e) {
        if (!disposed) echec("photo non rangée", e, rate);
        return false;
      }
      const avant = imageDe(id);
      if (disposed || perime() || avant === null) return (disposed || set("abandon", MESSAGES.abandon), false);
      const name = pngName(deps.doc.asset(avant.asset)?.name ?? "image");
      const change = run({ type: "Fill", page, target: { kind: "image", id, asset: { id: assetId, name, mime: "image/png", size: r.png.size } }, color: null });
      // Refus du cœur (message déjà dans l'état par le moteur) ou même asset : aucune étape.
      if (change === null) return (set("refus", rate), false);
      if (change.ids.length === 0) return false;
      deps.images.adopt(assetId, r.bitmap);
      adopte = true;
      cles.set(assetId, sortie);
      if (base !== null) base.sources.set(assetId, baseApres);
      return true;
    } finally {
      if (!adopte) r.bitmap.close();
    }
  }
  /** Base connue de l'image `id` et sa source pour l'asset courant, seulement si cet asset en descend (D8). */
  const baseDe = (id: string, asset: string): { readonly base: Base; readonly source: ImageSource } | null => {
    const base = bases.get(id);
    const src = base?.sources.get(asset);
    return base === undefined || src === undefined ? null : { base, source: src };
  };

  /** Pixels d'avant le détourage : l'asset, ou sa version cuite s'il porte des réglages de pixels. */
  /** Pixels de `src` avec les réglages que `Fill` retirera (ceux de l'image `i`) : sans réglage, `src` tel quel (sous la
   *  clé des pixels que le Worker garde peut-être déjà, aucun redécodage) ; sinon cuits par le Worker de pixels. */
  async function cuire(src: ImageSource, i: ImageData, slot: string): Promise<ImageSource | null> {
    const reglages = aCuireDe(i);
    if (Object.keys(reglages).length === 0) return src;
    if (deps.bake === undefined) throw new Error("cuisson indisponible");
    const kind = kindOfMime(src.blob.type) ?? "png";
    const cuit = await deps.bake.bake(slot, { source: async () => ({ blob: src.blob, kind }), size: [i.w, i.h], ...reglages });
    return cuit === null ? null : { cle: `cuit:${src.cle}:${++n}`, blob: cuit };
  }
  /** Pixels d'avant le détourage : l'asset, cuit s'il porte des réglages de pixels. */
  async function preparerBase(i: ImageData): Promise<ImageSource | null> {
    const src = source(i.asset);
    if (src === null) return null;
    return cuire({ ...src, blob: src.blob.type === "" ? new Blob([src.blob], { type: mimeDe(i.asset) }) : src.blob }, i, "detourage");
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
          const jeton = deps.doc.version();
          if (await tropGrande(i.asset)) return valable() ? set("refus", MESSAGES.tropGrande) : undefined;
          const r = lanceur();
          if (r === undefined) return set("echec", MESSAGES.echec);
          set("chargement", MESSAGES.chargement);
          let res: ResultatPng;
          let base: Base;
          let baseApres: ImageSource;
          const sortie = `r${++n}`;
          try {
            const src = await preparerBase(i);
            if (src === null) return set("refus", MESSAGES.absente);
            // « Arrêter » pendant la cuisson : le lanceur n'avait rien en cours ; aucun calcul ne part.
            if (!valable()) return disposed ? undefined : set("arret", MESSAGES.arret);
            // Second détourage d'une image qui descend déjà d'une base : « Garder » rend toujours la photo d'origine (D8),
            // avec les réglages que cette écriture va cuire.
            const connue = baseDe(id, i.asset);
            const brut = source(i.asset);
            base = connue?.base ?? { sources: new Map(brut === null ? [] : [[i.asset, brut]]) };
            // Après l'écriture, le document n'a plus de réglages : la base de l'asset écrit les porte cuits.
            baseApres = connue === null ? src : ((await cuire(connue.source, i, "detourage-base")) ?? connue.source);
            res = await r.detourer(src, sortie, { onEtape: (e) => set(e, MESSAGES[e]) });
          } catch (e) {
            return conclureErreur(e, valable, "fond non retiré", MESSAGES.echec);
          }
          if (!valable() || res.change === 0) {
            res.bitmap.close();
            return valable() ? set("pret", MESSAGES.rien) : undefined;
          }
          if (await ecrire(id, page, jeton, res, run, base, baseApres, sortie, MESSAGES.echec)) {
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
          if (i === null) return;
          const jeton = deps.doc.version();
          if (await tropGrande(i.asset)) return valable() ? set("refus", MESSAGES.tropGrande) : undefined;
          const r = lanceur();
          if (r === undefined) return;
          const brut = source(i.asset);
          if (brut === null) return;
          const connue = baseDe(id, i.asset);
          // « Retirer » n'a pas besoin des pixels d'avant : rien n'est envoyé ni décodé pour lui.
          const garder = trait.mode === "garder";
          const repli = !garder || i.sourceAsset === undefined ? null : source(i.sourceAsset);
          const sortie = `t${++n}`;
          let baseCuite: ImageSource | null = null;
          // Un trait n'a pas d'attente visible (D9 vaut pour « Retirer le fond ») : aucune phrase.
          set("pinceau", null);
          let res: ResultatPng;
          try {
            // `Fill` retirera luminosité, contraste et couleur transparente : la cible et la base les portent cuits, sinon
            // le trait les effacerait de toute la photo.
            const courant = await cuire(brut, i, "detourage-cible");
            // La base connue est cuite même pour « Retirer » : l'écriture retire les réglages, la base doit les garder.
            baseCuite = connue === null ? null : await cuire(connue.source, i, "detourage-base");
            const fond = !garder ? null : connue !== null ? baseCuite : repli === null ? null : await cuire(repli, i, "detourage-base");
            if (courant === null) return;
            if (!valable()) return disposed ? undefined : set("arret", MESSAGES.arret);
            res = await r.peindre({ cible: courant, base: fond, sortie, trait });
          } catch (e) {
            return conclureErreur(e, valable, "trait non appliqué", MESSAGES.echecPinceau);
          }
          if (!valable() || res.change === 0) {
            res.bitmap.close();
            if (valable()) set("pret", null);
            return;
          }
          if (await ecrire(id, page, jeton, res, run, connue?.base ?? null, baseCuite ?? connue?.source ?? brut, sortie, MESSAGES.echecPinceau)) set("pret", null);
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
