// Types des fabriques PDF (cadrage cli-lot3, D43), `pdf.mjs`. Formes minimales : pdf-lib et pdf.js réels y entrent.
export interface PdfMakeLib {
  readonly PDFDocument: { create(): Promise<unknown> };
  readonly StandardFonts: { readonly Helvetica: unknown };
}
export interface PdfReadLibs {
  readonly pdfjs: { getDocument(src: object): { readonly promise: Promise<unknown>; destroy(): Promise<void> } };
  readonly PDFDocument: { load(bytes: Uint8Array): Promise<unknown> };
  readonly PDFName: unknown;
  readonly PDFDict: unknown;
  readonly PDFStream: unknown;
  /** URL `file:` du dossier `standard_fonts/` de pdfjs-dist (texte des polices standard). */
  readonly standardFontDataUrl?: string;
}
/** PDF de `n` pages (3) 612 × 792, « <label> i » (« RoomBoard page ») sur la page i. */
export function pdfPages(lib: PdfMakeLib, n?: number, label?: string): Promise<Uint8Array>;
/** `require` résolu depuis apps/web (`createRequire`). */
export interface WebRequire {
  (id: string): unknown;
  resolve(id: string): string;
}
/** pdf.js et pdf-lib d'apps/web, polices de pdfjs-dist ; `worker` : worker de pdf.js importé d'abord (dans le processus). */
export function readLibs(web: WebRequire, opts?: { readonly worker?: boolean }): Promise<PdfReadLibs & { readonly standardFontDataUrl: string }>;
/** Pages, texte par page, sous-types des XObject par page. */
export function readPdf(bytes: Uint8Array, libs: PdfReadLibs): Promise<{ pages: number; texts: string[]; overlays: string[][] }>;
// OG99 (D27) : fabriques au contenu de fabriquer.py d'OG58. Module pdf-lib entier passé (`import * as lib from "pdf-lib"`).
export interface PdfDrawLib extends PdfMakeLib {
  readonly StandardFonts: { readonly Helvetica: unknown; readonly HelveticaBold: unknown; readonly HelveticaOblique: unknown };
  readonly PDFString: { of(value: string): unknown };
  rgb(r: number, g: number, b: number): unknown;
  pushGraphicsState(): unknown;
  popGraphicsState(): unknown;
  beginText(): unknown;
  endText(): unknown;
  setFillingRgbColor(r: number, g: number, b: number): unknown;
  setFontAndSize(name: never, size: number): unknown;
  moveText(x: number, y: number): unknown;
  showText(text: never): unknown;
}
/** Mise en page de `pdfDiapos` (points PDF, repère haut-gauche). */
export const DIAPOS: {
  readonly w: number;
  readonly h: number;
  readonly title: { readonly x: number; readonly top: number; readonly size: number };
  readonly rect: { readonly x: number; readonly top: number; readonly w: number; readonly h: number };
  readonly ellipse: { readonly cx: number; readonly cy: number; readonly rx: number; readonly ry: number };
  readonly arrow: { readonly x0: number; readonly x1: number; readonly y: number; readonly tip: number };
  readonly star: { readonly cx: number; readonly cy: number; readonly r: number };
  readonly photo: { readonly x: number; readonly top: number; readonly w: number; readonly h: number };
};
export const POLICES: readonly { readonly base: string; readonly family: string; readonly size: number; readonly color: string }[];
/** Quatre diapositives 792 × 445,5 (texte, formes, photo, tableau). */
export function pdfDiapos(lib: PdfDrawLib, png: Uint8Array): Promise<Uint8Array>;
/** Une page, six polices citées non incluses. */
export function pdfPolices(lib: PdfDrawLib): Promise<Uint8Array>;
/** OJ38 : mise en page de `pdfTitresAlignes` (points PDF, repère haut-gauche). */
export const TITRES_ALIGNES: {
  readonly w: number;
  readonly h: number;
  readonly margin: number;
  readonly centre: { readonly text: string; readonly top: number; readonly size: number; readonly below: string };
  readonly droite: { readonly text: string; readonly top: number; readonly size: number; readonly below: string };
  readonly ligne: { readonly text: string; readonly top: number; readonly size: number; readonly below: string };
};
/** OJ38 : page A4 : titre centré, titre à droite, ligne à gauche, un paragraphe sous chacun. */
export function pdfTitresAlignes(lib: PdfDrawLib): Promise<Uint8Array>;
export const POLICES_LARGEURS: readonly { readonly base: string; readonly family: string; readonly fichier: string; readonly size: number; readonly text: string }[];
/** OH1 (D38) : une page, six polices citées non incluses, Widths des faces livrées. */
export function pdfPolicesLargeurs(lib: PdfDrawLib, faces: Readonly<Record<string, Uint8Array>>): Promise<Uint8Array>;
/** Une page, une image pleine page, aucun texte. */
export function pdfScan(lib: PdfDrawLib, png: Uint8Array): Promise<Uint8Array>;
/** Une page dense de 200 éléments sur deux colonnes. */
export function pdfDense(lib: PdfDrawLib): Promise<Uint8Array>;
// OH67 (D26) : tableaux à grille de traits (points PDF, repère haut-gauche).
export const TABLEAUX: {
  readonly w: number;
  readonly h: number;
  readonly pad: number;
  readonly size: number;
  readonly trait: number;
  readonly titre: { readonly text: string; readonly x: number; readonly top: number; readonly size: number };
  readonly x: number;
  readonly top: number;
  readonly cols: readonly number[];
  readonly row: number;
  readonly fill: string;
  readonly header: readonly string[];
  readonly rows: readonly (readonly string[])[];
  readonly seules: { readonly cols: readonly number[]; readonly rows: readonly (readonly string[])[] };
  readonly fusions: { readonly cols: readonly number[]; readonly row: number; readonly rows: readonly (readonly string[])[] };
  readonly cheval: { readonly cols: readonly number[]; readonly row: number; readonly rows: readonly (readonly string[])[] };
  readonly coupe: { readonly cols: readonly number[]; readonly row: number; readonly header: readonly string[]; readonly first: number; readonly second: number };
};
/** Six pages 612 × 792 : grille pleine, filets seuls, fusions, texte à cheval, tableau coupé sur deux pages. */
export function pdfTableaux(lib: PdfDrawLib): Promise<Uint8Array>;
/** OG91 (D28) : un paragraphe justifié de quatre lignes (Helvetica 12, interligne 14,4, largeur 300), repère haut-gauche. */
export const PARAGRAPHES: {
  readonly x: number;
  readonly top: number;
  readonly size: number;
  readonly leading: number;
  readonly width: number;
  readonly lines: readonly string[];
};
/** Une page 612 × 792 : le paragraphe de `PARAGRAPHES`, trois lignes étirées par `Tw`, la dernière naturelle. */
export function pdfParagraphes(lib: PdfDrawLib & { setWordSpacing(w: number): unknown }, lines?: readonly string[]): Promise<Uint8Array>;
/** OH68 (D29) : géométrie des quatre pages de `pdfDegrades` (points PDF, repère bas-gauche). */
export const DEGRADES: {
  readonly w: number;
  readonly h: number;
  readonly rect: readonly [number, number, number, number];
  readonly disc: { readonly cx: number; readonly cy: number; readonly r: number };
  readonly photo: readonly [number, number, number, number];
  readonly logo: readonly [number, number, number, number];
};
/** Quatre pages : motif de dégradé axial et `sh` radial, motif pavé, image sous un cercle, image sous deux carrés pair-impair. */
export function pdfDegrades(lib: unknown, png: Uint8Array): Promise<Uint8Array>;
