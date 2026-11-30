// OI77 (D7, D9, D15) : contrôleur de la lecture du texte. Sans navigateur : la lecture (`lireTexte`, chargée à la demande),
// le moteur et le chargement de l'image sont injectés. Une seule lecture à la fois ; une seule annulation à la pose.
import type { Engine } from "../engine/engine";
import type { CodeLangue } from "../reconnaissance/langues";
import { AUCUN_TEXTE, ECHEC_LECTURE } from "../reconnaissance/messages";
import { lignesVersCommandes, type CommandeTexte, type LigneLue, type Pose } from "../reconnaissance/poser";

/** Image prête à lire et sa pose : `Pose` sans la couleur, que le contrôleur lit dans le style de texte courant. */
export type SourceLue = Omit<Pose, "couleur"> & { readonly image: ImageBitmap | HTMLCanvasElement | Blob };

export interface EtatLecture {
  readonly enCours: boolean;
  /** 0 à 100. */
  readonly pourcent: number;
}

export type Lire = (image: SourceLue["image"], langue: CodeLangue, o: { onProgress: (p: number) => void; signal: AbortSignal }) => Promise<LigneLue[]>;

export interface DepsReconnaissance {
  readonly lire: Lire;
  readonly langue: () => CodeLangue;
  readonly couleur: () => string;
  readonly engine: Pick<Engine, "runAll" | "select">;
  /** L'image `id` prête à lire ; null si introuvable. */
  readonly charger: (id: string) => Promise<SourceLue | null>;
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

const estAnnulation = (e: unknown): boolean => e instanceof DOMException && e.name === "AbortError";

export function createReconnaissance(deps: DepsReconnaissance): Reconnaissance {
  let etat: EtatLecture = { enCours: false, pourcent: 0 };
  let courant: AbortController | null = null;
  const ecouteurs = new Set<() => void>();
  const set = (e: EtatLecture): void => {
    etat = e;
    for (const cb of [...ecouteurs]) cb();
  };

  async function executer(obtenir: (signal: AbortSignal) => Promise<readonly SourceLue[] | null>): Promise<void> {
    if (courant !== null) return;
    const ctl = new AbortController();
    courant = ctl;
    set({ enCours: true, pourcent: 0 });
    try {
      const sources = await obtenir(ctl.signal);
      if (sources === null) throw new Error("image introuvable");
      const couleur = deps.couleur();
      const commandes: CommandeTexte[] = [];
      for (const [i, s] of sources.entries()) {
        const lignes = await deps.lire(s.image, deps.langue(), {
          signal: ctl.signal,
          onProgress: (p) => set({ enCours: true, pourcent: Math.round((100 * (i + Math.min(1, Math.max(0, p)))) / sources.length) }),
        });
        if (ctl.signal.aborted) return;
        commandes.push(...lignesVersCommandes(lignes, { ...s, couleur }));
      }
      if (ctl.signal.aborted) return;
      if (commandes.length === 0) {
        deps.say(AUCUN_TEXTE);
        return;
      }
      const change = deps.engine.runAll(commandes);
      if (change !== null) deps.engine.select(change.ids);
    } catch (e) {
      if (!ctl.signal.aborted && !estAnnulation(e)) deps.say(ECHEC_LECTURE);
    } finally {
      courant = null;
      set({ enCours: false, pourcent: 0 });
    }
  }

  return {
    reconnaitreImage: (id) => executer(async () => {
      const s = await deps.charger(id);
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
