/**
 * OV81 : avis de nouvelle version (application de bureau Windows et macOS). Une lecture par jour au plus de la dernière
 * version publiée sur GitHub, sans rien envoyer qui nomme l'enseignant ou le poste. Tout échec est silencieux.
 */
import type { KeyValue } from "../profile-store";

export const RELEASE_API = "https://api.github.com/repos/jejeasterix/roomboard/releases/latest";
const RELEASE_PAGE = "https://github.com/jejeasterix/roomboard/releases/tag/v";
export const UPDATE_DAY_KEY = "roomboard.version.essai";
export const UPDATE_SKIPPED_KEY = "roomboard.version.ignoree";
const TIMEOUT_MS = 8000;

export interface Update {
  readonly version: string;
  /** Page de la version, construite ici à partir du numéro contrôlé : aucune adresse reçue n'est ouverte. */
  readonly url: string;
}

type Version = readonly [number, number, number];
const parse = (s: unknown): Version | null => {
  const m = typeof s === "string" ? /^v?(\d{1,5})\.(\d{1,5})\.(\d{1,5})$/.exec(s) : null;
  return m === null ? null : [Number(m[1]), Number(m[2]), Number(m[3])];
};
const newer = (a: Version, b: Version): boolean => (a[0] - b[0] || a[1] - b[1] || a[2] - b[2]) > 0;

export interface UpdateDeps {
  readonly kv: KeyValue | null;
  /** Case des Réglages. */
  readonly enabled: () => boolean;
  readonly installed: string;
  /** Jour local du poste (`AAAA-MM-JJ`). */
  readonly today: () => string;
  readonly fetch: typeof fetch;
  readonly timeoutMs?: number;
}

/** Version plus récente à annoncer, ou null. Le jour est noté avant la requête : un échec attend le lendemain. */
export async function findUpdate(d: UpdateDeps): Promise<Update | null> {
  try {
    const kv = d.kv;
    // Sans stockage, « une fois par jour » ne se tient pas : aucune requête.
    if (kv === null || !d.enabled()) return null;
    const day = d.today();
    if (kv.getItem(UPDATE_DAY_KEY) === day) return null;
    kv.setItem(UPDATE_DAY_KEY, day);
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), d.timeoutMs ?? TIMEOUT_MS);
    try {
      const answer = await d.fetch(RELEASE_API, { cache: "no-store", credentials: "omit", referrerPolicy: "no-referrer", redirect: "error", signal: abort.signal });
      if (!answer.ok) return null;
      const release = (await answer.json()) as { tag_name?: unknown; draft?: unknown; prerelease?: unknown };
      const found = parse(release.tag_name);
      const installed = parse(d.installed);
      if (release.draft !== false || release.prerelease !== false || found === null || installed === null || !newer(found, installed)) return null;
      const version = found.join(".");
      // « Décochée » pendant l'attente : rien à dire.
      if (!d.enabled() || kv.getItem(UPDATE_SKIPPED_KEY) === version) return null;
      return { version, url: `${RELEASE_PAGE}${version}` };
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return null;
  }
}

/** « Plus tard » : cette version-là se tait. */
export function skipVersion(kv: KeyValue | null, version: string): void {
  try {
    kv?.setItem(UPDATE_SKIPPED_KEY, version);
  } catch {
    // Stockage refusé : l'avis reviendra demain.
  }
}

export const localDay = (now: Date): string =>
  `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
