/**
 * Chargeur des polices livrées (cadrage oh1-polices, D11, D12, DA2) : rien au démarrage, pas même une déclaration. À la
 * première demande d'une face `{ family, bold, italic }`, la face livrée qui la sert (`shippedFace`) est déclarée
 * (`FontFace`), chargée, puis ajoutée au jeu de polices de la page ; une promesse par fichier, gardée pour la session
 * (une face en échec n'est jamais relancée). Chaque face prête avance l'époque et prévient les abonnés (redessin).
 * Une famille installée, ou dont la face livrée est installée, n'entraîne aucun chargement. Pur : jeu de polices,
 * fabrique de faces, adresse de base et sonde injectés (page : `document.fonts`, `new FontFace`, sonde d'OG99).
 */
import { isShipped, shippedFace, type FaceKey } from "../core/fonts";

export interface LoadableFace {
  load(): Promise<unknown>;
}
export interface FontLoaderEnv<F extends LoadableFace = LoadableFace> {
  /** Jeu de polices de la page (`document.fonts`). */
  readonly set: { add(face: F): unknown };
  /** Fabrique de faces (`new FontFace(family, url("…"), d)`). */
  face(family: string, url: string, d: { readonly weight: string; readonly style: string }): F;
  /** Adresse du dossier `fonts/` de l'application, terminée par « / ». */
  readonly base: string;
  /** Sonde « installée » (OG99, `createFontProbe`). */
  installed(family: string): boolean;
}
export interface FontLoader {
  /** Demande la face (dessin, mise en lignes) ; sans effet si elle est déjà demandée, installée ou non livrée. */
  want(face: FaceKey): void;
  /** Demande les faces et attend qu'elles soient prêtes, au plus `ms` (D14) ; ne rejette jamais. */
  load(faces: readonly FaceKey[], ms: number): Promise<void>;
  /** Nombre de faces prêtes : entre dans la clé des caches de lignes du moteur (D13). */
  epoch(): number;
  /** D12 : installée ou livrée. */
  available(family: string): boolean;
  /** Appelé à chaque face prête ; rend le désabonnement. */
  onReady(cb: () => void): () => void;
}

export function createFontLoader<F extends LoadableFace>(env: FontLoaderEnv<F>): FontLoader {
  const byFile = new Map<string, Promise<void>>();
  const byFace = new Map<string, Promise<void> | null>();
  const listeners = new Set<() => void>();
  let epoch = 0;

  const start = (face: FaceKey): Promise<void> | null => {
    const key = `${face.family.trim().toLowerCase()}|${face.bold}|${face.italic}`;
    const known = byFace.get(key);
    if (known !== undefined) return known;
    const s = shippedFace(face);
    let p: Promise<void> | null = null;
    if (s !== null && !env.installed(face.family.trim()) && !env.installed(s.family)) {
      p = byFile.get(s.file) ?? null;
      if (p === null) {
        const ff = env.face(s.family, env.base + s.file, { weight: s.bold ? "700" : "400", style: s.italic ? "italic" : "normal" });
        p = ff.load().then(
          () => {
            env.set.add(ff);
            epoch += 1;
            for (const cb of [...listeners]) cb();
          },
          (e: unknown) => {
            console.warn(`RoomBoard : police ${s.family} non chargée (${e instanceof Error ? e.message : String(e)})`);
          },
        );
        byFile.set(s.file, p);
      }
    }
    byFace.set(key, p);
    return p;
  };

  return {
    want(face) {
      void start(face);
    },
    async load(faces, ms) {
      const waits = faces.map(start).filter((p): p is Promise<void> => p !== null);
      if (waits.length === 0) return;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const late = new Promise<void>((ok) => {
        timer = setTimeout(ok, ms);
      });
      try {
        await Promise.race([Promise.all(waits).then(() => undefined), late]);
      } finally {
        clearTimeout(timer);
      }
    },
    epoch: () => epoch,
    available: (family) => env.installed(family) || isShipped(family),
    onReady(cb) {
      listeners.add(cb);
      return () => {
        listeners.delete(cb);
      };
    },
  };
}
