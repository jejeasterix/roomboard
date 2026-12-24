// OI77 (D7, D9, D15) : contrôleur de la lecture du texte. Sans navigateur : la lecture (`lireTexte`, chargée à la demande),
// le moteur et le chargement de l'image sont injectés. Une seule lecture à la fois ; une seule annulation à la pose.
import type { Engine } from "../engine/engine";
import type { CodeLangue } from "../reconnaissance/langues";
import { AUCUN_TEXTE, ECHEC_LECTURE } from "../reconnaissance/messages";
import { composeMatrix, invertMatrix } from "../core/shapes";
import type { Matrix } from "../core/api";
import { commandesCache } from "../reconnaissance/cache";
import { lignesVersCommandes, type CommandeTexte, type LigneLue, type Pose } from "../reconnaissance/poser";

/** Image prête à lire et sa pose : `Pose` sans la couleur, que le contrôleur lit dans le style de texte courant. */
export type SourceLue = Omit<Pose, "couleur"> & {
  readonly image: ImageBitmap | HTMLCanvasElement | Blob;
  /** Élément image lu ; absent : le fond de la page. */
  readonly idImage?: string | null;
  /** Matrice de l'élément image au chargement. */
  readonly transformImage?: Matrix;
};

/** Ferme les bitmaps des sources (les canevas et blobs n'ont rien à fermer). */
export function fermerSources(sources: readonly SourceLue[]): void {
  for (const s of sources) (s.image as { close?: () => void }).close?.();
}

export interface EtatLecture {
  readonly enCours: boolean;
  /** 0 à 100. */
  readonly pourcent: number;
}

export type Lire = (image: SourceLue["image"], langue: CodeLangue, o: { onProgress: (p: number) => void; signal: AbortSignal }) => Promise<LigneLue[]>;

/** L'onglet visé, capturé au lancement de la lecture : changer d'onglet pendant la lecture ne change pas où elle pose. */
export interface CibleLecture {
  readonly engine: Pick<Engine, "runAll" | "select">;
  readonly couleur: () => string;
  /** Faux quand l'onglet a été fermé : la lecture est abandonnée sans rien poser. */
  readonly vivant: () => boolean;
  /** L'image `id` de cet onglet prête à lire ; null si introuvable. */
  readonly charger: (id: string) => Promise<SourceLue | null>;
  /** OS18 (W2-10) : matrice actuelle de l'image `id` ; null : disparue. */
  readonly matrice?: (id: string) => Matrix | null;
  /** OI77 (D16) : de quoi cacher l'image d'origine sous le texte lu ; absent : rien n'est caché. `fond` : couleur de la page ;
   *  `rang` : rang juste au-dessus de l'image (0 pour le fond de page), lu au moment où la commande part. Les deux sont lus
   *  sur la page de la source, jamais sur la page montrée (qui peut avoir changé pendant la lecture). */
  readonly cache?: { readonly fond: (page: string) => string; readonly rang: (page: string, idImage: string | null) => number };
}

export interface DepsReconnaissance {
  readonly lire: Lire;
  readonly langue: () => CodeLangue;
  /** Appelée une fois, au lancement de chaque lecture. */
  readonly cible: () => CibleLecture;
  readonly say: (texte: string) => void;
}

export interface Reconnaissance {
  reconnaitreImage(id: string): Promise<void>;
  /** Lit plusieurs sources puis pose tous les blocs en une seule annulation (page entière, T2b) ; une fonction prépare
   *  les sources (rendu de la page) pendant que l'avancement est déjà montré. */
  reconnaitreSources(sources: readonly SourceLue[] | (() => Promise<readonly SourceLue[]>)): Promise<void>;
  annuler(): void;
  etat(): EtatLecture;
  onChange(cb: () => void): () => void;
}

/** OS18 (W2-10) : l'image déplacée pendant la lecture emmène la pose avec elle. */
function suivre(s: SourceLue, cible: CibleLecture): SourceLue {
  const avant = s.transformImage;
  const apres = s.idImage ? cible.matrice?.(s.idImage) : null;
  if (!avant || !apres || apres.every((v, k) => v === avant[k])) return s;
  const inverse = invertMatrix(avant);
  return inverse === null ? s : { ...s, matrix: composeMatrix(composeMatrix(apres, inverse), s.matrix) };
}

const estAnnulation = (e: unknown): boolean => e instanceof DOMException && e.name === "AbortError";

export function createReconnaissance(deps: DepsReconnaissance): Reconnaissance {
  let etat: EtatLecture = { enCours: false, pourcent: 0 };
  let courant: AbortController | null = null;
  const ecouteurs = new Set<() => void>();
  const set = (e: EtatLecture): void => {
    etat = e;
    for (const cb of [...ecouteurs]) cb();
  };

  async function executer(obtenir: (signal: AbortSignal, cible: CibleLecture) => Promise<readonly SourceLue[] | null>): Promise<void> {
    if (courant !== null) return;
    const cible = deps.cible();
    const ctl = new AbortController();
    courant = ctl;
    set({ enCours: true, pourcent: 0 });
    let sources: readonly SourceLue[] | null = null;
    try {
      sources = await obtenir(ctl.signal, cible);
      // OR90 (W2-10) : onglet fermé : son document est libéré, plus rien n'en est lu ni dit.
      if (!cible.vivant()) return;
      if (sources === null) throw new Error("image introuvable");
      const lues = sources;
      const couleur = cible.couleur();
      const lu: Array<readonly [SourceLue, LigneLue[]]> = [];
      for (const [i, s] of lues.entries()) {
        const lignes = await deps.lire(s.image, deps.langue(), {
          signal: ctl.signal,
          onProgress: (p) => set({ enCours: true, pourcent: Math.round((100 * (i + Math.min(1, Math.max(0, p)))) / lues.length) }),
        });
        if (ctl.signal.aborted || !cible.vivant()) return;
        lu.push([s, lignes]);
      }
      // Posé seulement une fois tout lu : la place de chaque image est celle du moment de la pose.
      const commandes: CommandeTexte[] = [];
      const caches: ReturnType<typeof commandesCache> = [];
      const idsCaches = new Set<string>();
      for (const [source, lignes] of lu) {
        const s = suivre(source, cible);
        const poses = lignesVersCommandes(lignes, { ...s, couleur });
        commandes.push(...poses);
        // Seule une source dont du texte a été lu est cachée : une photo sans texte reste visible.
        if (poses.length > 0 && cible.cache !== undefined) {
          const c = cible.cache;
          caches.push(...commandesCache(s, c.fond(s.page), (id) => c.rang(s.page, id), (id) => idsCaches.add(id)));
        }
      }
      if (commandes.length === 0) {
        deps.say(AUCUN_TEXTE);
        return;
      }
      const change = cible.engine.runAll([...caches, ...commandes]);
      if (change === null) deps.say(ECHEC_LECTURE);
      else cible.engine.select(change.ids.filter((id) => !idsCaches.has(id))); // le texte posé seul : glisser le texte ne doit pas emporter le cache
    } catch (e) {
      if (!ctl.signal.aborted && !estAnnulation(e) && cible.vivant()) deps.say(ECHEC_LECTURE);
    } finally {
      // Les sources appartiennent à la lecture : bitmaps fermées, quelle que soit l'issue.
      fermerSources(sources ?? []);
      courant = null;
      set({ enCours: false, pourcent: 0 });
    }
  }

  return {
    reconnaitreImage: (id) => executer(async (_signal, cible) => {
      const s = await cible.charger(id);
      return s === null ? null : [s];
    }),
    reconnaitreSources: (sources) => executer(async () => (typeof sources === "function" ? sources() : sources)),
    annuler: () => courant?.abort(),
    etat: () => etat,
    onChange(cb) {
      ecouteurs.add(cb);
      return () => void ecouteurs.delete(cb);
    },
  };
}
