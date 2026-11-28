/** OG99 (D21, D30) : mode d'import d'un PDF — « editable » (texte, images et formes modifiables) ou « page » (chaque page
 *  en fond, l'import d'avant). Partagé par la boîte, l'ouverture (`open-export.ts`), l'espace de travail et la CLI. */
export type PdfImportMode = "editable" | "page";
export const PDF_IMPORT_MODES: readonly PdfImportMode[] = ["editable", "page"];
export const isPdfImportMode = (v: unknown): v is PdfImportMode => v === "editable" || v === "page";
