/**
 * Ce que RoomBoard demande à Google Drive (OU4). La coque le fait en Rust ; la page ne voit ni jeton ni adresse, seulement des
 * fichiers nommés par leur identifiant. Absent (application web, version sans identifiant Google) : la connexion n'existe pas.
 */
export type CloudKind = "env" | "board" | "export" | "kept";
export interface CloudFile {
  readonly id: string;
  readonly name: string;
  readonly kind: CloudKind;
  readonly props: Readonly<Record<string, string>>;
  readonly modified: string;
  readonly size: number;
}
export interface CloudPort {
  /** Adresse du compte gardé sur ce poste ; null : aucun jeton. */
  account(): Promise<string | null>;
  /** Ouvre le navigateur du système et attend le retour. `expected` : le seul compte admis, vérifié avant de garder le jeton. */
  connect(expected?: string): Promise<string>;
  cancel(): Promise<void>;
  /** Oublie le jeton ; false : Google n'a pas confirmé la révocation. */
  disconnect(): Promise<boolean>;
  list(): Promise<readonly CloudFile[]>;
  download(id: string): Promise<Blob>;
  /** Toujours un fichier neuf, jamais une réécriture. */
  upload(kind: CloudKind, name: string, props: Readonly<Record<string, string>>, data: Blob): Promise<CloudFile>;
  /** À la corbeille du Drive. */
  trash(id: string): Promise<void>;
  keepAside(id: string, name: string): Promise<void>;
}

export type CloudCode = "offline" | "revoked" | "quota" | "blocked" | "cancelled" | "too-big" | "not-found" | "other-account" | "vault" | "server";
export const CLOUD_MESSAGES: Readonly<Record<CloudCode, string>> = Object.freeze({
  offline: "Google Drive est injoignable (réseau coupé ou proxy). Vos changements restent sur cet ordinateur et partiront plus tard.",
  revoked: "L'accès à votre Google Drive a expiré ou a été retiré. Reconnectez-vous. Rien n'est perdu sur cet ordinateur.",
  quota: "Votre Google Drive est plein. Libérez de la place : rien n'est perdu sur cet ordinateur.",
  blocked: "Votre compte refuse cette application. Un compte d'école peut l'interdire : demandez à son administrateur.",
  cancelled: "La connexion a été abandonnée.",
  "too-big": "Ce fichier dépasse 100 Mo : il n'est pas envoyé.",
  "not-found": "Ce fichier n'est plus dans Google Drive.",
  "other-account": "Ce n'est pas le compte de ce poste.",
  vault: "Le coffre de cet ordinateur n'a pas pu garder la connexion.",
  server: "Google Drive a répondu par une erreur. RoomBoard réessaiera.",
});

export class CloudError extends Error {
  constructor(readonly code: CloudCode, options?: ErrorOptions) {
    super(CLOUD_MESSAGES[code], options);
  }
}
