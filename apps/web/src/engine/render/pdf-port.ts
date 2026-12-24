/**
 * Port PDF du moteur (C12, DAPF1, DAPF2, PF12) : types seuls. Le moteur ne porte jamais un PDF (DAU5) : il demande des
 * tuiles à un `PdfFile` que la plateforme ouvre (`platform/pdf-render.ts`, pdf.js dans la page).
 */
/** Rectangle d'une tuile en pixels du palier, origine au coin haut gauche de la page rendue. */
export interface TileRect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}
export type TileBitmap = CanvasImageSource & { close?(): void };
/** OH68 (D18) : filtre d'opérations de pdf.js (`operationsFilter`) ; `list` est la liste vue à cet appel, encore partielle
 *  pendant le rendu (pdf.js la complète par morceaux) : sa longueur n'est finale qu'après la fin du rendu. */
export type PdfOpsFilter = (i: number, list: { readonly fnArray: ArrayLike<number>; readonly argsArray: ArrayLike<unknown> }) => boolean;
export interface PdfFile {
  readonly pageCount: number;
  /** Taille de la page `index` (à partir de 0) en points, après /Rotate et CropBox. */
  pageSize(index: number): Promise<{ readonly w: number; readonly h: number }>;
  /** Tuile `tile` de la page `index` rendue à `scale` pixels par point ; rejet si `signal` est annulé. `filter` (OH68,
   *  D18) : seules les opérations qu'il garde sont exécutées, fond transparent. `pause` (OS11) : appelée entre deux morceaux
   *  du rendu avec la suite à lancer, tout de suite ou plus tard. */
  renderTile(index: number, scale: number, tile: TileRect, signal: AbortSignal, filter?: PdfOpsFilter, pause?: (go: () => void) => void): Promise<TileBitmap>;
  /** OI75 : page rendue une fois (miniature) : ses opérations et images décodées sont libérées, la page est oubliée. */
  releasePage?(index: number): void;
  destroy(): void;
}
export interface PdfEngine {
  /** Lève `PdfEncryptedError` (plateforme) pour un PDF chiffré (PF8). */
  open(blob: Blob): Promise<PdfFile>;
}
