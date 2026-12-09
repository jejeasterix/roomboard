import { validLink } from "../core/look";
import { rewriteUrl } from "./web-sites";
import { TITLE_MAX, URL_MAX } from "./web-file";

export type WebInput = { readonly kind: "page"; readonly url: string; readonly title: string; readonly w?: number; readonly h?: number };
export type WebRefusal = { readonly kind: "refus"; readonly message: string };
export const MSG_HTTP = "Seules les adresses sécurisées (https) s'affichent dans un tableau.";
export const MSG_CODE = "Ce code ne contient pas d'adresse de page sécurisée. Collez le code « Intégrer » proposé par le site.";
export const MSG_VIDE = "Collez une adresse de page (https://…) ou le code « Intégrer » d'un site.";
export const DEFAULT_W = 960;
export const DEFAULT_H = 540;

/** Une seule adresse https valide, rognée, sans identifiants ; sinon null. */
export function httpsUrl(raw: string): string | null {
  const t = raw.trim();
  if (t === "" || t.length > URL_MAX || /\s/.test(t)) return null;
  let u: URL;
  try { u = new URL(t); } catch { return null; }
  if (u.protocol !== "https:" || u.hostname === "" || u.username !== "" || u.password !== "") return null;
  return validLink(u.href) && u.href.length <= URL_MAX ? u.href : null;
}
const dim = (raw: string | null, min: number, max: number): number | undefined => {
  const m = /^\s*(\d{1,5})(?:px)?\s*$/i.exec(raw ?? "");
  return m ? Math.min(max, Math.max(min, Number(m[1]))) : undefined;
};
const clampTitle = (s: string): string => [...s.replace(/\s+/g, " ").trim()].slice(0, TITLE_MAX).join("");

/** Texte collé ou tapé → page à poser, refus à dire, ou null (ce n'est ni une adresse ni un code d'intégration).
 *  Le code n'est lu que par `parse` (DOMParser « text/html » : aucun script exécuté, rien chargé) ; seul le premier
 *  cadre compte ; on n'en garde que `src` https, `width`, `height`, `title` ; le code n'est jamais inséré. */
export function readWebInput(text: string, parse: (html: string) => Document): WebInput | WebRefusal | null {
  const t = text.trim();
  if (/<iframe[\s>/]/i.test(t)) { // vocabulaire : balise cherchée, jamais montrée
    const f = parse(t).querySelector("iframe"); // vocabulaire : sélecteur, jamais montré
    const url = f === null ? null : httpsUrl(f.getAttribute("src") ?? "");
    if (f === null || url === null) return { kind: "refus", message: MSG_CODE };
    const w = dim(f.getAttribute("width"), 160, 3840);
    const h = dim(f.getAttribute("height"), 90, 2160);
    return { kind: "page", url: rewriteUrl(url), title: clampTitle(f.getAttribute("title") ?? ""), ...(w === undefined ? {} : { w }), ...(h === undefined ? {} : { h }) };
  }
  if (/^http:\/\/\S+$/i.test(t)) return { kind: "refus", message: MSG_HTTP };
  const url = httpsUrl(t);
  return url === null ? null : { kind: "page", url: rewriteUrl(url), title: "" };
}
