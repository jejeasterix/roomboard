/** Faux Google Drive (OU4), partagé par deux postes simulés ; pannes à la demande. */
import { CloudError, type CloudCode, type CloudFile, type CloudKind, type CloudPort } from "../cloud/port";

export interface FakeDrive {
  port(): CloudPort;
  /** Fichiers hors corbeille. */
  files(kind?: CloudKind): (CloudFile & { data: Blob })[];
  uploads: number;
  /** Le `n`-ième envoi à partir de maintenant échoue. */
  failUpload(n: number, code?: CloudCode): void;
  down: CloudCode | null;
  /** Le `n`-ième envoi à partir de maintenant arrive, mais sa réponse se perd. */
  loseReply(n: number): void;
  /** Heure de Google, en millisecondes : elle date chaque fichier. */
  clock: number;
  trashByHand(id: string): void;
}

export function fakeDrive(): FakeDrive {
  let held: (CloudFile & { data: Blob; trashed: boolean })[] = [];
  let next = 0;
  let failIn = 0;
  let loseIn = 0;
  let failCode: CloudCode = "offline";
  const drive: FakeDrive = {
    uploads: 0,
    down: null,
    clock: Date.parse("2026-12-27T10:00:00Z"),
    loseReply: (n) => void (loseIn = n),
    files: (kind) => held.filter((f) => !f.trashed && (kind === undefined || f.kind === kind)),
    failUpload: (n, code = "offline") => void ([failIn, failCode] = [n, code]),
    trashByHand: (id) => void (held = held.map((f) => (f.id === id ? { ...f, trashed: true } : f))),
    port() {
      let account: string | null = null;
      const reach = (): void => {
        if (drive.down !== null) throw new CloudError(drive.down);
        if (account === null) throw new CloudError("revoked");
      };
      return {
        connect: async (_expected?: string) => (account = "prof@exemple.test"),
        cancel: async () => undefined,
        disconnect: async (_purge?: boolean) => {
          account = null;
          return drive.down === null;
        },
        list: async () => (reach(), drive.files()),
        download: async (id) => {
          reach();
          const f = drive.files().find((x) => x.id === id);
          if (f === undefined) throw new CloudError("not-found");
          return f.data;
        },
        upload: async (kind, name, props, data) => {
          reach();
          if (failIn > 0 && --failIn === 0) throw new CloudError(failCode);
          const f = { id: `f${++next}`, name, kind, props: { ...props }, modified: new Date((drive.clock += 1000)).toISOString(), size: data.size, data, trashed: false };
          held.push(f);
          drive.uploads++;
          if (loseIn > 0 && --loseIn === 0) throw new CloudError("offline");
          return f;
        },
        trash: async (id) => (reach(), drive.trashByHand(id)),
      };
    },
  };
  return drive;
}
