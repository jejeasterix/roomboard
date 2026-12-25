/**
 * OT34 (C1) : le fichier `document` d'une copie de reprise, d'un seul bloc : signature, trois longueurs, en-tête JSON,
 * manifeste et `document.ybin` du cœur (`saveParts`), puis l'empreinte SHA-256 du tout. Les médias sont à part (écrits une
 * seule fois) ; l'en-tête les nomme. Une copie abîmée se reconnaît avant que le cœur ne la lise.
 */
import type { AssetId } from "../core/asset-store";
import type { Fenetres } from "./fenetres-file";

export interface RecoveryHeader {
  readonly name: string;
  /** Onglet d'annotation : repris dans un onglet ordinaire. */
  readonly annotation?: boolean;
  readonly pages: number;
  readonly media: ReadonlyArray<{ readonly id: AssetId; readonly mime: string; readonly size: number }>;
  /** Le document avait un fichier : s'il n'est pas rendu, l'enseignant l'apprend. */
  readonly file: boolean;
  /** Chemin absolu de chaque média lié (C14), par empreinte. */
  readonly links?: Readonly<Record<AssetId, string>>;
  /** Fenêtres du temps ouvertes (OJ7). */
  readonly windows?: Fenetres | null;
}

export interface RecoveryDocument {
  readonly header: RecoveryHeader;
  readonly manifest: Uint8Array;
  readonly ybin: Uint8Array;
}

/** Copie écrite par une version plus récente : gardée, elle pourra être reprise par elle. */
export class NewerRecoveryError extends Error {
  constructor() {
    super("copie écrite par une version plus récente de RoomBoard");
    this.name = "NewerRecoveryError";
  }
}

/** Signature, longueurs ou empreinte fausses : la copie ne se lira jamais. */
export class DamagedRecoveryError extends Error {
  constructor() {
    super("copie abîmée");
    this.name = "DamagedRecoveryError";
  }
}

const MAGIC = "RBREPRISE";
const VERSION = 1;
const HEAD = MAGIC.length + 1 + 12;
const HASH = 32;
const damaged = (): Error => new DamagedRecoveryError();

const digest = async (b: Uint8Array): Promise<Uint8Array> => new Uint8Array(await crypto.subtle.digest("SHA-256", b as Uint8Array<ArrayBuffer>));

export async function encodeRecovery(d: RecoveryDocument): Promise<Uint8Array> {
  const header = new TextEncoder().encode(JSON.stringify(d.header));
  const parts = [header, d.manifest, d.ybin];
  const body = HEAD + parts.reduce((n, p) => n + p.byteLength, 0);
  const out = new Uint8Array(body + HASH);
  out.set(new TextEncoder().encode(MAGIC));
  out[MAGIC.length] = VERSION;
  const view = new DataView(out.buffer);
  let at = HEAD;
  parts.forEach((p, i) => {
    view.setUint32(MAGIC.length + 1 + i * 4, p.byteLength);
    out.set(p, at);
    at += p.byteLength;
  });
  out.set(await digest(out.subarray(0, body)), body);
  return out;
}

/** Lève `NewerRecoveryError` ou `DamagedRecoveryError`. */
export async function decodeRecovery(b: Uint8Array): Promise<RecoveryDocument> {
  if (b.byteLength < HEAD + HASH || new TextDecoder().decode(b.subarray(0, MAGIC.length)) !== MAGIC) throw damaged();
  if (b[MAGIC.length]! > VERSION) throw new NewerRecoveryError();
  const body = b.byteLength - HASH;
  const hash = await digest(b.subarray(0, body));
  if (hash.some((v, i) => v !== b[body + i])) throw damaged();
  const view = new DataView(b.buffer, b.byteOffset);
  const parts: Uint8Array[] = [];
  let at = HEAD;
  for (let i = 0; i < 3; i++) {
    const n = view.getUint32(MAGIC.length + 1 + i * 4);
    parts.push(b.slice(at, at + n));
    at += n;
  }
  if (at !== body) throw damaged();
  return { header: JSON.parse(new TextDecoder().decode(parts[0])) as RecoveryHeader, manifest: parts[1]!, ybin: parts[2]! };
}
