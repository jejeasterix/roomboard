/**
 * Sonde « police installée » (OG99, D16, DA3) : une famille est absente si la largeur d'un texte témoin reste celle du
 * générique seul pour `monospace`, `serif` et `sans-serif`. Toile injectée (page : contexte 2D d'une toile hors document) ;
 * réponse gardée par famille. Non vérifiée hors Chromium (H2-2).
 */
const SAMPLE = "mmmmmmmmmmlli WWW 0123456789";
const GENERICS = ["monospace", "serif", "sans-serif"] as const;
const SIZE = 40;

export function createFontProbe(ctx: Pick<CanvasRenderingContext2D, "font" | "measureText">): (family: string) => boolean {
  const cache = new Map<string, boolean>();
  let base: number[] | null = null;
  const width = (font: string): number => {
    ctx.font = font;
    return ctx.measureText(SAMPLE).width;
  };
  return (family) => {
    const name = family.replace(/["\\]/g, "").trim();
    if (name === "") return false;
    const known = cache.get(name);
    if (known !== undefined) return known;
    base ??= GENERICS.map((g) => width(`${SIZE}px ${g}`));
    const seen = base;
    const found = GENERICS.some((g, i) => width(`${SIZE}px "${name}", ${g}`) !== seen[i]);
    cache.set(name, found);
    return found;
  };
}
