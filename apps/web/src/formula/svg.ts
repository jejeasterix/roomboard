/**
 * OH46 M4 (DA-3, essai M4-T0) : image intermédiaire d'une formule. Le balisage de MathLive (XHTML), sa feuille statique et
 * ses polices (en `data:`) vont dans un SVG `foreignObject` ; l'image est chargée par une URL `data:` (permise par
 * `img-src 'self' data: blob:` de la coque) puis dessinée sur une toile ×4. Une URL `blob:` salit la toile sous Chromium
 * (toBlob refusé) : relevé par l'essai M4-T0. Rien de distant : l'image n'a aucune requête à faire.
 */
export interface FormulaSvgInput {
  /** Balisage de la formule, déjà sérialisé en XHTML (espace de noms posé). */
  readonly xhtml: string;
  /** Feuilles de MathLive, polices déjà en `data:`. */
  readonly css: string;
  readonly w: number;
  readonly h: number;
  /** Taille du texte, en px CSS. */
  readonly size: number;
  /** Couleur `#rrggbb` ou `#rgb`. */
  readonly color: string;
  readonly pad: number;
}

/** Remplace chaque `url(fonts/…)` par la police en base64 ; une police absente perd son URL (aucune requête). */
export function inlineFonts(fontCss: string, fonts: ReadonlyMap<string, string>): string {
  return fontCss.replace(/url\((fonts\/[^)]+)\)/g, (_, rel: string) => {
    const b64 = fonts.get(rel);
    return b64 === undefined ? "local(none)" : `url(data:font/woff2;base64,${b64})`;
  });
}

export function formulaSvg(p: FormulaSvgInput): string {
  if (!/^#[0-9a-f]{3}(?:[0-9a-f]{3})?$/i.test(p.color)) throw new Error(`couleur refusée : ${p.color}`);
  const n = (x: number): number => Math.max(1, Math.ceil(x));
  const style = `display:inline-block;font-size:${p.size}px;padding:${p.pad}px;color:${p.color};line-height:normal`;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${n(p.w)}" height="${n(p.h)}">` +
    `<foreignObject x="0" y="0" width="100%" height="100%">` +
    `<div xmlns="http://www.w3.org/1999/xhtml" style="${style}"><style>${p.css.replace(/<\//g, "<\\/")}</style>${p.xhtml}</div>` +
    `</foreignObject></svg>`
  );
}

export function svgDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
