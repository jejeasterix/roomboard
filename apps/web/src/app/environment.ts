/** Sauvegarder et restaurer l'environnement (OU3) : ce que les deux boîtes demandent, sans leur aspect. */
import { BACKUP_EXTENSION, openBackup, writeBackup, type Backup } from "../environment/backup-file";
import { createDevicePlace } from "../environment/device-place";
import type { EnvElement, EnvKind } from "../environment/place";
import { inspect, restore, type Candidate, type Choice, type RestoreDeps } from "../environment/restore";
import type { BackupFiles, PickedSource } from "../platform/backup-files";

export interface Environment {
  elements(): Promise<readonly EnvElement[]>;
  readonly files: BackupFiles;
  /** OV10 : la sauvegarde complète en mémoire, pour l'envoi que l'enseignant demande vers son Drive. */
  pack(): Promise<{ readonly name: string; readonly blob: Blob; readonly skipped: readonly EnvElement[] }>;
  /** `name` null : boîte annulée ; `skipped` : ce que ce poste ne sait plus lire. */
  backup(elements: readonly EnvElement[], joined: readonly PickedSource[], onStep: (done: number, total: number) => void): Promise<{ readonly name: string | null; readonly size: number; readonly skipped: readonly EnvElement[] }>;
  /** Ouvre, contrôle et compare ; n'écrit rien. */
  examine(picked: PickedSource, onPart: (part: number) => void): Promise<{ readonly backup: Backup; readonly found: readonly Candidate[] }>;
  restore(backup: Backup, chosen: readonly Choice[], onPart: (part: number) => void): Promise<{ readonly added: number; readonly replaced: number }>;
}
export interface EnvironmentDeps {
  readonly device: RestoreDeps;
  readonly files: BackupFiles;
  readonly appVersion: string;
  now(): Date;
  /** Relit ce que l'application tient en mémoire. */
  reload(): Promise<void>;
}

const two = (n: number): string => String(n).padStart(2, "0");
// vocabulaire : nom de fichier
export const backupName = (d: Date): string => `RoomBoard ${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}${BACKUP_EXTENSION}`;

export function createEnvironment(d: EnvironmentDeps): Environment {
  const place = createDevicePlace(d.device);
  /** Part lue, de 0 à 1. */
  const partOf = (total: number, onPart: (part: number) => void): ((n: number) => void) => {
    let done = 0;
    return (n) => onPart(total === 0 ? 1 : Math.min(1, (done += n) / total));
  };
  return {
    elements: async () => (await place.list()).filter((e) => e.unreadable !== "foreign"),
    files: d.files,
    async pack() {
      const now = d.now();
      const readable = (await place.list()).filter((e) => e.unreadable === undefined);
      const { blob, skipped } = await writeBackup(place, readable, [], { appVersion: d.appVersion, now: now.toISOString() });
      return { name: backupName(now), blob, skipped };
    },
    async backup(elements, joined, onStep) {
      const now = d.now();
      const data = [];
      for (const j of joined) data.push({ name: j.name, data: await j.source.blob(0, j.source.size) });
      const { blob, skipped } = await writeBackup(place, elements, data, { appVersion: d.appVersion, now: now.toISOString() }, onStep);
      const name = backupName(now);
      return { name: (await d.files.save(name, blob)) ? name : null, size: blob.size, skipped };
    },
    async examine(picked, onPart) {
      const backup = await openBackup(picked.source);
      const read = partOf(backup.size, onPart);
      const found = await inspect(backup, place, read);
      for (const f of backup.files) await backup.file(f.name, read);
      return { backup, found };
    },
    async restore(backup, chosen, onPart) {
      try {
        return await restore(backup, d.device, chosen, partOf(chosen.reduce((n, c) => n + backup.sizeOf(c.element), 0), onPart));
      } finally {
        await d.reload();
      }
    },
  };
}

export const KIND_LABELS: Readonly<Record<EnvKind, string>> = Object.freeze({
  settings: "Réglages", profile: "Profils et barres", resource: "Mes ressources", background: "Mes fonds", die: "Mes dés",
});

const decimal = (n: number): string => (n < 10 ? n.toFixed(1).replace(".", ",").replace(",0", "") : String(Math.round(n)));
export function sizeText(bytes: number): string {
  if (bytes < 1000) return "1 Ko";
  if (bytes < 999_500) return `${Math.round(bytes / 1000)} Ko`;
  return bytes < 999_500_000 ? `${decimal(bytes / 1e6)} Mo` : `${decimal(bytes / 1e9)} Go`;
}
