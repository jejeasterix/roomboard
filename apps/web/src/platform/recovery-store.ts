/**
 * OT34 (C1) : rangement des copies de reprise, sous deux formes : IndexedDB (`recovery-idb.ts`) et le dossier de données de
 * la coque (`recovery-tauri.ts`). Une copie est un `document` et ses médias ; elle n'est jamais le fichier de l'enseignant.
 */
import type { SaveTarget } from "./files";

/** Copie laissée par un RoomBoard qui n'est plus là ; prise par celui-ci, aucune autre fenêtre ne la propose. */
export interface OrphanCopy {
  readonly id: string;
  /** Dernière écriture (ms depuis 1970). */
  readonly saved: number;
  readonly bytes: number;
}

/** Fichier de l'enseignant et son état à la dernière lecture ou écriture par RoomBoard. */
export interface CopyTarget {
  readonly target: SaveTarget;
  readonly stamp: string;
}

export interface RecoveryStore {
  /** Copies à proposer, la plus récente d'abord ; les trop vieilles sont retirées au passage. */
  orphans(): Promise<readonly OrphanCopy[]>;
  /** Nom d'une copie neuve ; rien n'est encore écrit. */
  create(): Promise<string>;
  /** Un média ne s'écrit qu'une fois par copie. `calm` : attente demandée entre deux morceaux ; `signal` : abandon. */
  putMedia(copy: string, id: string, blob: Blob, calm: () => Promise<void>, signal: AbortSignal): Promise<void>;
  /** Remplace le document d'un coup : arrêté en route, le précédent reste entier. `total` : taille de la copie, médias compris. */
  putDocument(copy: string, bytes: Uint8Array, target: CopyTarget | null, total: number): Promise<void>;
  readDocument(copy: string): Promise<Uint8Array>;
  readMedia(copy: string, id: string): Promise<Blob>;
  /** Le fichier de l'enseignant, s'il n'a pas changé depuis ; appelé pendant un geste (le navigateur peut demander l'accès). */
  target(copy: string): Promise<SaveTarget | null>;
  drop(copy: string): Promise<void>;
  /** État présent du fichier ; null : inconnu (la reprise demandera où enregistrer). */
  stamp(target: SaveTarget): Promise<string | null>;
}

/** Durée de garde (la coque a la même, `recovery::KEEP`). */
export const RECOVERY_KEEP_MS = 7 * 24 * 3600 * 1000;
/** Contenu au plus, toutes copies de la fenêtre comprises : au-delà, le document n'est pas copié et l'enseignant le sait. */
export const RECOVERY_MAX_BYTES = 1024 ** 3;
