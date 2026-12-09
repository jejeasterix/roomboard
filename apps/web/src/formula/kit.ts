/**
 * OH46 M4 : ce que l'éditeur de formule demande à MathLive, sans l'importer (types seuls). La seule implémentation
 * réelle est `platform/mathlive-load.ts`, passée par l'amorce (`main.ts`) comme pdf.js ; les essais en donnent une fausse.
 */
export interface FormulaField {
  /** Source de la formule (forme écrite par MathLive). */
  value(): string;
  focus(): void;
  /** Montre le clavier de maths (onglets « Nombres », « Fractions et racines », « Symboles »). */
  showKeyboard(): void;
  hideKeyboard(): void;
  /** Haut du clavier de maths, px de la fenêtre ; null s'il est caché. */
  keyboardTop(): number | null;
  /** Appelé quand le clavier de maths change de taille ou apparaît. */
  onKeyboard(cb: () => void): void;
  destroy(): void;
}

export interface RenderedFormula {
  /** PNG ×4 qui porte sa source (bloc `roomboard-formule`). */
  readonly png: Uint8Array;
  readonly w: number;
  readonly h: number;
}

export interface FormulaKit {
  readonly version: string;
  /** Cadre de saisie monté dans `host`, prérempli de `source`. */
  mount(host: HTMLElement, source: string): FormulaField;
  /** Image de la formule (taille du texte `size` px, couleur `#rrggbb`) ; null si la formule est vide. */
  render(source: string, size: number, color: string): Promise<RenderedFormula | null>;
}

export type FormulaKitLoader = () => Promise<FormulaKit>;

/** Événement levé par la scène d'un onglet (détail : `FormulaAsk` du moteur), écouté par l'App qui ouvre l'éditeur. */
export const FORMULA_EVENT = "rb-formule";
