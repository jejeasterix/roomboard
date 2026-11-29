// Types de la fabrique du .pptx d'essai d'OH1 (D26), `office.mjs`.
export type Zip = (files: Record<string, Uint8Array>) => Uint8Array;
export const PPTX_BOX: { readonly x: number; readonly y: number; readonly cx: number; readonly cy: number };
export const PPTX_BOX_WIDTH_PT: number;
export const PPTX_FONT_PT: number;
/** Une diapositive, une zone de texte en Calibri ; un paragraphe par élément, ses lignes jointes par une espace. */
export function pptxCalibri(zip: Zip, paragraphs: readonly (readonly string[])[]): Uint8Array;
