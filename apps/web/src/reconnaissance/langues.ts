// OI77 (D10) : langues de la lecture du texte. Ajouter une langue : voir apps/web/reconnaissance-langues/SOURCE.md.
export type CodeLangue = "fra" | "eng";
export const LANGUES: readonly { readonly code: CodeLangue; readonly nom: string }[] = [
  { code: "fra", nom: "Français" },
  { code: "eng", nom: "Anglais" },
];
export const LANGUE_PAR_DEFAUT: CodeLangue = "fra";
