// Types du lecteur minimal de fichiers TrueType (OH1, D39), `ttf.mjs`.
export interface TtfFace {
  /** Famille (table name, ID 1). */
  readonly family: string;
  readonly unitsPerEm: number;
  /** Bits gras et italique de head.macStyle. */
  readonly bold: boolean;
  readonly italic: boolean;
  /** Glyphe du point de code (cmap format 4) ; 0 si absent. */
  glyph(codePoint: number): number;
  /** Avance du glyphe du point de code, en unités de la police (hmtx). */
  advance(codePoint: number): number;
}
export function ttfFace(bytes: Uint8Array): TtfFace;
