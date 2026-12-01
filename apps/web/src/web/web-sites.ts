// Données sur les sites : réécriture d'adresses (décision 9) et listes d'hôtes intégrables ou connus pour refuser (DA-4).

/** Hôtes faits pour être intégrés (`docs.google.com` seulement avec `/embed` ou `/preview`, voir `siteVerdict`). */
export const EMBEDDABLE_HOSTS: readonly string[] = [
  "www.youtube-nocookie.com", "player.vimeo.com", "www.geogebra.org", "learningapps.org", "view.genial.ly", "wordwall.net", "h5p.org", "www.canva.com", "docs.google.com",
];
/** Hôtes connus pour refuser l'affichage en cadre (`docs.google.com` sans `/embed`, `www.youtube.com` hors `/embed`). */
export const REFUSING_HOSTS: readonly string[] = [
  "www.google.com", "accounts.google.com", "docs.google.com", "www.facebook.com", "x.com", "twitter.com", "www.instagram.com", "www.linkedin.com", "github.com", "www.youtube.com",
];
/** Hôtes lus par les réécritures (pour la CSP de la coque). */
export const REWRITE_HOSTS: readonly string[] = ["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be", "vimeo.com"];

const YT_HOSTS = ["youtube.com", "www.youtube.com", "m.youtube.com"];
const YT_ID = /^[A-Za-z0-9_-]{6,20}$/;

function seconds(raw: string | null): number | null {
  if (raw === null) return null;
  if (/^\d{1,6}$/.test(raw)) return Number(raw);
  const m = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/.exec(raw);
  if (!m || raw === "") return null;
  return Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0);
}
function youtube(id: string | null | undefined, start: number | null): string | null {
  if (id === null || id === undefined || !YT_ID.test(id)) return null;
  return `https://www.youtube-nocookie.com/embed/${id}` + (start !== null && start > 0 ? `?start=${start}` : "");
}

export function rewriteUrl(url: string): string {
  let u: URL;
  try { u = new URL(url); } catch { return url; }
  if (u.protocol !== "https:") return url;
  const host = u.hostname;
  const q = u.searchParams;
  if (YT_HOSTS.includes(host)) {
    const parts = u.pathname.split("/").filter((x) => x !== "");
    if (parts[0] === "watch") return youtube(q.get("v"), seconds(q.get("t") ?? q.get("start"))) ?? url;
    if (parts[0] === "shorts" || parts[0] === "embed") return youtube(parts[1], seconds(q.get("start") ?? q.get("t"))) ?? url;
    return url;
  }
  if (host === "youtu.be") return youtube(u.pathname.split("/")[1], seconds(q.get("t") ?? q.get("start"))) ?? url;
  if (host === "vimeo.com") {
    const m = /^\/(\d{1,12})\/?$/.exec(u.pathname);
    return m ? `https://player.vimeo.com/video/${m[1]}` : url;
  }
  return url;
}

export function siteVerdict(url: string): "integrable" | "refuse" | "inconnu" {
  let u: URL;
  try { u = new URL(url); } catch { return "inconnu"; }
  const host = u.hostname;
  if (host === "docs.google.com") return /\/(embed|preview)(\/|$)/.test(u.pathname) ? "integrable" : "refuse";
  if (host === "www.youtube.com") return u.pathname.startsWith("/embed/") ? "integrable" : "refuse";
  if (EMBEDDABLE_HOSTS.includes(host)) return "integrable";
  if (REFUSING_HOSTS.includes(host)) return "refuse";
  return "inconnu";
}
