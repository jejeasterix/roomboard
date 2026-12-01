// vocabulaire : règle de sécurité et nom de fichier, jamais montrés
export const BLOC_CSP =
  // vocabulaire : identifiant technique ou directive de sécurité, jamais montré
  "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src data: blob:; connect-src 'none'; frame-src 'none'; worker-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'";
// vocabulaire : nom de fichier ou type technique, jamais montré
export const BLOC_HOST_PATH = "bloc-hote.html";
/** En-tête complet de la page hôte : `sandbox` et `frame-ancestors` n'existent qu'en en-tête (DA-3). */
export function blocHeaderCsp(frameAncestors: string): string {
  // vocabulaire : identifiant technique ou directive de sécurité, jamais montré
  return `sandbox allow-scripts; frame-ancestors ${frameAncestors}; ${BLOC_CSP}`;
}
