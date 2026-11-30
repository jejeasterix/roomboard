import type { KeyValue } from "../profile-store";
import { BLOC_SECRET_KEY } from "../device-settings";
import { normalize, type WebContent } from "./web-file";

const enc = new TextEncoder();
const hex = (b: Uint8Array): string => [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
const unhex = (s: string): Uint8Array => new Uint8Array((s.match(/../g) ?? []).map((h) => parseInt(h, 16)));

/** Texte signé (DA-7) : seul le contenu, jamais la marque ni `card`. */
export function markPayload(raw: WebContent): string {
  const c = normalize(raw); // la forme enregistrée (clés dans l'ordre fixe), pas la saisie brute
  return "roomboard-web-v1\0" + JSON.stringify(c.type === "code" ? ["code", c.html, c.css, c.js, c.settings] : ["page", c.url]);
}
export async function installSecret(kv: KeyValue | null): Promise<CryptoKey> {
  let raw: Uint8Array | null = null;
  const kept = kv?.getItem(BLOC_SECRET_KEY) ?? null;
  if (kept !== null && /^[0-9a-f]{64}$/.test(kept)) raw = unhex(kept);
  if (raw === null) {
    raw = crypto.getRandomValues(new Uint8Array(32));
    try { kv?.setItem(BLOC_SECRET_KEY, hex(raw)); } catch { /* stockage plein : secret de séance */ }
  }
  return crypto.subtle.importKey("raw", raw as BufferSource, { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}
let shared: Promise<CryptoKey> | null = null;
/** Secret de l'installation, un seul par page ; `localStorage` absent ou refusé : secret de séance. */
export function sharedSecret(): Promise<CryptoKey> {
  if (shared === null) {
    let kv: KeyValue | null = null;
    try { kv = globalThis.localStorage ?? null; } catch { kv = null; }
    shared = installSecret(kv);
  }
  return shared;
}
export async function markOf(secret: CryptoKey, c: WebContent): Promise<string> {
  return hex(new Uint8Array(await crypto.subtle.sign("HMAC", secret, enc.encode(markPayload(c)))));
}
export async function isTrusted(secret: CryptoKey, c: WebContent): Promise<boolean> {
  if (c.mark === undefined || !/^[0-9a-f]{64}$/.test(c.mark)) return false;
  return crypto.subtle.verify("HMAC", secret, unhex(c.mark) as BufferSource, enc.encode(markPayload(c)));
}
