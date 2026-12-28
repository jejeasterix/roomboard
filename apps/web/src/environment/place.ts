/**
 * L'environnement d'un enseignant et le lieu où il est rangé (OU3). Un élément (un profil, une ressource, un fond, un dé, les réglages)
 * a quelques fichiers, nommés par ce qui suit son identifiant. Le poste est un lieu (`device-place.ts`) ; Google Drive sera le suivant
 * (OU4). Une sauvegarde se lit par `EnvironmentSource` : son contenu, venu de n'importe où, est contrôlé.
 */
export type EnvKind = "settings" | "profile" | "resource" | "background" | "die";
export const ENV_KINDS: readonly EnvKind[] = ["settings", "profile", "resource", "background", "die"];
export interface EnvElement {
  readonly kind: EnvKind;
  readonly id: string;
  readonly name: string;
  /** Présent, mais RoomBoard ne sait pas le lire : jamais écrasé sans accord, jamais emporté. `damaged` : abîmé, ou d'une version plus
   *  récente ; `foreign` : fichier d'un autre programme, qui tient seulement le nom. */
  readonly unreadable?: "damaged" | "foreign";
}
export interface EnvFile {
  /** Fin du nom : « .rbitem », « .rbitem.png »… Le lieu décide du reste. */
  readonly suffix: string;
  readonly data: Blob;
}
/** D'où l'on restaure. */
export interface EnvironmentSource {
  list(): Promise<readonly EnvElement[]>;
  sizeOf(e: EnvElement): number;
  /** Fichiers contrôlés ; null : contenu refusé, à ne jamais écrire. `onBytes` : octets lus. */
  examine(e: EnvElement, onBytes?: (n: number) => void): Promise<readonly EnvFile[] | null>;
}
export interface EnvironmentPlace {
  list(): Promise<readonly EnvElement[]>;
  read(e: EnvElement): Promise<readonly EnvFile[]>;
  /** Écrit l'élément sous son identifiant et son nom ; un élément du même identifiant est remplacé en entier. */
  write(e: EnvElement, files: readonly EnvFile[]): Promise<void>;
  /** Un élément absent, ou à moitié écrit, se retire sans erreur. */
  remove(e: Pick<EnvElement, "kind" | "id">): Promise<void>;
}

/** Windows et macOS ne distinguent dans un nom de fichier ni les majuscules, ni les deux écritures d'un accent. */
export const sameName = (path: string): string => path.normalize("NFC").toLowerCase();
/** Même élément sur deux postes. */
export const elementKey = (e: Pick<EnvElement, "kind" | "id">): string =>
  `${e.kind}:${e.kind === "resource" || e.kind === "background" ? sameName(e.id) : e.id}`;
