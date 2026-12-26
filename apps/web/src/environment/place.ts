/**
 * L'environnement d'un enseignant et le lieu où il est rangé (OU3). Un élément (un profil, une ressource, un fond, un dé, les réglages)
 * a quelques fichiers, nommés par ce qui suit son identifiant. Le poste est un lieu (`device-place.ts`), une sauvegarde aussi, lue
 * seule (`backup-file.ts`) ; Google Drive sera le suivant (OU4).
 */
export type EnvKind = "settings" | "profile" | "resource" | "background" | "die";
export const ENV_KINDS: readonly EnvKind[] = ["settings", "profile", "resource", "background", "die"];
export interface EnvElement {
  readonly kind: EnvKind;
  readonly id: string;
  readonly name: string;
}
export interface EnvFile {
  /** Fin du nom : « .rbitem », « .rbitem.png »… Le lieu décide du reste. */
  readonly suffix: string;
  readonly data: Blob;
}
export interface EnvironmentPlace {
  list(): Promise<readonly EnvElement[]>;
  read(e: EnvElement): Promise<readonly EnvFile[]>;
  /** Écrit l'élément sous son identifiant et son nom ; un élément du même identifiant est remplacé en entier. */
  write(e: EnvElement, files: readonly EnvFile[]): Promise<void>;
  /** Un élément absent, ou à moitié écrit, se retire sans erreur. */
  remove(e: Pick<EnvElement, "kind" | "id">): Promise<void>;
}

/** Même élément sur deux postes. Windows et macOS ne distinguent pas les majuscules dans un nom de fichier. */
export const elementKey = (e: Pick<EnvElement, "kind" | "id">): string =>
  `${e.kind}:${e.kind === "resource" || e.kind === "background" ? e.id.normalize("NFC").toLowerCase() : e.id}`;
