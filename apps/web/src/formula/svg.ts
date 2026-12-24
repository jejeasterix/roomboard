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
  /** Polices dont un témoin est posé sous la formule (bande de `sentinelCells`) ; aucune : pas de bande. */
  readonly faces?: readonly FontFaceKey[];
}

/** Police d'une règle `@font-face` : ce qui la choisit dans une `font`. */
export interface FontFaceKey {
  readonly family: string;
  readonly weight: string;
  readonly style: string;
}

/** Côté d'une case de témoin, px CSS. */
export const SENTINEL_CELL = 16;

/**
 * Polices des règles `@font-face` de la feuille, chacune une fois. Sous Chromium, `decode()` de l'image rend la main avant
 * que ses polices `data:` soient prêtes (texte invisible le temps du chargement) : le témoin de chaque police, encré,
 * dit que l'image est complète. Une famille hors de `[\w -]` est écartée (elle irait dans un attribut de style).
 */
export function fontFaces(css: string): FontFaceKey[] {
  const out: FontFaceKey[] = [];
  const seen = new Set<string>();
  for (const [, body] of css.matchAll(/@font-face\s*\{([^}]*)\}/g)) {
    const prop = (name: string): string | undefined => new RegExp(`(?:^|;)\\s*${name}\\s*:\\s*("[^"]*"|'[^']*'|[^;]+)`).exec(body!)?.[1]?.trim().replace(/^["']|["']$/g, "");
    const family = prop("font-family");
    const weight = prop("font-weight") ?? "400";
    const style = prop("font-style") ?? "normal";
    if (family === undefined || !/^[\w -]+$/.test(family) || !/^\d{3}$/.test(weight) || !/^(?:normal|italic|oblique)$/.test(style)) continue;
    const key = `${family}|${weight}|${style}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ family, weight, style });
  }
  return out;
}

/** Cases des `n` témoins, rangées sous la formule (y depuis le haut de la bande), autant par rangée que `w` en tient. */
export function sentinelCells(n: number, w: number): { readonly x: number; readonly y: number }[] {
  const cols = Math.max(1, Math.floor(w / SENTINEL_CELL));
  return Array.from({ length: n }, (_, i) => ({ x: (i % cols) * SENTINEL_CELL, y: Math.floor(i / cols) * SENTINEL_CELL }));
}

/** Chaque case de témoin (bande à partir de la ligne `top`) a-t-elle un pixel non transparent ? `rgba` : `width` de large. */
export function sentinelsInked(rgba: Uint8ClampedArray, width: number, top: number, cells: readonly { readonly x: number; readonly y: number }[]): boolean {
  return cells.every(({ x, y }) => {
    for (let row = top + y; row < top + y + SENTINEL_CELL; row++) {
      for (let col = x; col < Math.min(width, x + SENTINEL_CELL); col++) if ((rgba[(row * width + col) * 4 + 3] ?? 0) > 0) return true;
    }
    return false;
  });
}

/** Remplace chaque `url(fonts/…)` par la police en base64 ; une police absente perd son URL (aucune requête). */
export function inlineFonts(fontCss: string, fonts: ReadonlyMap<string, string>): string {
  return fontCss.replace(/url\((fonts\/[^)]+)\)/g, (_, rel: string) => {
    const b64 = fonts.get(rel);
    return b64 === undefined ? "local(none)" : `url(data:font/woff2;base64,${b64})`;
  });
}

/** Couleur qu'une formule accepte : `#rgb` ou `#rrggbb`. */
export const isFormulaColor = (c: unknown): c is string => typeof c === "string" && /^#[0-9a-f]{3}(?:[0-9a-f]{3})?$/i.test(c);

export function formulaSvg(p: FormulaSvgInput): string {
  if (!isFormulaColor(p.color)) throw new Error(`couleur refusée : ${p.color}`);
  const n = (x: number): number => Math.max(1, Math.ceil(x));
  const style = `display:inline-block;font-size:${p.size}px;padding:${p.pad}px;color:${p.color};line-height:normal`;
  const faces = p.faces ?? [];
  const cells = sentinelCells(faces.length, n(p.w));
  const strip = cells.length === 0 ? 0 : Math.max(...cells.map((c) => c.y)) + SENTINEL_CELL;
  const sentinels = faces
    .map((f, i) => {
      const c = cells[i]!;
      const box = `position:absolute;left:${c.x}px;top:${n(p.h) + c.y}px;width:${SENTINEL_CELL}px;height:${SENTINEL_CELL}px;overflow:hidden`;
      return `<span style="${box};font:${f.style} ${f.weight} ${SENTINEL_CELL - 4}px/${SENTINEL_CELL}px ${f.family};color:${p.color}">A</span>`;
    })
    .join("");
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${n(p.w)}" height="${n(p.h) + strip}">` +
    `<foreignObject x="0" y="0" width="100%" height="100%">` +
    `<div xmlns="http://www.w3.org/1999/xhtml" style="${style}"><style>${p.css.replace(/<\//g, "<\\/")}</style>${p.xhtml}</div>` +
    (sentinels === "" ? "" : `<div xmlns="http://www.w3.org/1999/xhtml">${sentinels}</div>`) +
    `</foreignObject></svg>`
  );
}

export function svgDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
