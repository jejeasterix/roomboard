/**
 * OH48 (DA-1, DA-2) : contrat des cinq outils de maths du lot C (table de multiplication, droite graduée, fractions, blocs
 * de base dix, monnaie). Une sorte = un module pur, sans DOM (la CLI l'importe) : elle construit son objet dans un extrait
 * (`build`, inséré en une étape par `composeInsert`) et le relit par sa forme (`find`, `stops`), jamais par une marque
 * enregistrée. Réglages de séance (#6), jamais enregistrés.
 */
import type { Command, CoreDocument, ElementView, Matrix } from "../../core/api";
import type { Pt } from "../../core/shapes";
import { outerGroup, viewsOf } from "../groups";
import type { ShapePreview } from "../render/overlay";
import { TEXT_LINE_HEIGHT, type Measure } from "../text-layout";
import type { Add, Compose } from "../tools/compose";

export type { Add, Compose };

export type MathsToolId = "times-table" | "number-line" | "fractions" | "base-ten" | "money";
export const MATHS_TOOL_IDS: readonly MathsToolId[] = Object.freeze(["times-table", "number-line", "fractions", "base-ten", "money"] as const);
export const isMathsTool = (t: string): t is MathsToolId => (MATHS_TOOL_IDS as readonly string[]).includes(t);

/** #16 : 0 = 10 × 10 ; 1 à 10 = table de n. */
export interface TimesTableOpts { readonly n: number }
/** #18 : début, fin, pas ; petites graduations ; nombres affichés. */
export interface NumberLineOpts { readonly start: number; readonly end: number; readonly step: number; readonly minor: boolean; readonly numbers: boolean }
export type FractionShape = "bar" | "disc";
/** #26 à #28 : parts (2 à 12), barre ou disque, fraction écrite. */
export interface FractionOpts { readonly parts: number; readonly shape: FractionShape; readonly write: boolean }
export type BlockKind = "unit" | "ten" | "hundred";
export interface BaseTenOpts { readonly block: BlockKind }
/** #36, OT93 : marque de la pièce ou du billet à poser (`EUR/coin/100`) : elle dit aussi la monnaie choisie. */
export interface MoneyOpts { readonly mark: string }
export interface MathsOpts {
  readonly timesTable: TimesTableOpts;
  readonly numberLine: NumberLineOpts;
  readonly fractions: FractionOpts;
  readonly baseTen: BaseTenOpts;
  readonly money: MoneyOpts;
}
/** #6 : départ de chaque séance : 10 × 10 ; droite 0 à 10, pas 1, petites graduations éteintes, nombres affichés ;
 *  4 parts, barre, fraction non écrite ; unité ; 1 €. */
export const DEFAULT_MATHS: MathsOpts = Object.freeze({
  timesTable: Object.freeze({ n: 0 }),
  numberLine: Object.freeze({ start: 0, end: 10, step: 1, minor: false, numbers: true }),
  fractions: Object.freeze({ parts: 4, shape: "bar" as const, write: false }),
  baseTen: Object.freeze({ block: "unit" as const }),
  money: Object.freeze({ mark: "EUR/coin/100" }),
});

/** Ce qu'une sorte lit du document. */
export type MathsDoc = Pick<CoreDocument, "element" | "elementIds" | "elementIdsOfKind" | "bounds" | "hitTest">;
export interface MathsEnv { readonly doc: MathsDoc; readonly page: string; readonly opts: MathsOpts; readonly measure: Measure; /** Largeur visible de la vue, unités de page ; absente : longueur pleine. */ readonly viewWidth?: number }
/** Une étape : un lot de commandes (`ctx.runAll`) ou des éléments neufs composés puis insérés (`composeInsert`). */
export type MathsWrite = { readonly run: readonly Command[] } | { readonly compose: Compose };
/** Arrêt du curseur clavier : point de page, valeur lue (graduation, rang d'une part). */
export interface Stop { readonly at: Pt; readonly value: number }

/** DA-1 : une sorte. `build` pose l'objet centré sur `at` (unités de page) ; `selectAfterTap` : après une pose au doigt,
 *  la Sélection choisit le posé (#8) ; `tap` : null = poser au doigt, "ignore" = rien, sinon l'écriture du toucher ;
 *  `find` : objets reconnus de la page (ids de chaque groupe) ; `stops` et `act` : curseur clavier ; `bond` et `preview` :
 *  glisser d'un point à un autre (Droite graduée) ; `spaceActs` : Espace joue l'arrêt comme Entrée (Fractions). */
export interface MathsKind {
  readonly id: MathsToolId;
  readonly selectAfterTap: boolean;
  readonly spaceActs?: boolean;
  step(o: MathsOpts, d: -1 | 1): MathsOpts;
  normalize?(o: MathsOpts): MathsOpts;
  build(add: Add, fp: string, at: Pt, env: MathsEnv, frag: Pick<CoreDocument, "element">): readonly string[] | null;
  enterAt?(env: MathsEnv, center: Pt, last: readonly string[] | null): Pt;
  tap?(env: MathsEnv, at: Pt, tol: number): MathsWrite | "ignore" | null;
  find?(env: MathsEnv): readonly (readonly string[])[];
  stops?(env: MathsEnv, target: readonly string[]): readonly Stop[];
  act?(env: MathsEnv, target: readonly string[], i: number): MathsWrite | null;
  /** Lecture faite une fois au début d'un glisser (pointeur posé), rendue à `bond` et `preview` à chaque mouvement. */
  hold?(env: MathsEnv): unknown;
  bond?(env: MathsEnv, from: Pt, to: Pt, held?: unknown): MathsWrite | null;
  preview?(env: MathsEnv, from: Pt, to: Pt, held?: unknown): ShapePreview | null;
}

/** Couleur du contenu (`OPEN_COLOR` de `ui/open-color.ts`, recopiée : le moteur n'importe pas l'interface). */
/** Matrice sans rotation ni échelle (translation seule, à 1e-6 près). */
export const isPlainMatrix = (m: Matrix): boolean => Math.abs(m[0] - 1) < 1e-6 && Math.abs(m[1]) < 1e-6 && Math.abs(m[2]) < 1e-6 && Math.abs(m[3] - 1) < 1e-6;
export const INK = "#1e1e1e";

/** Vues lisibles de `ids`, dans l'ordre donné. */
export const viewsIn = (doc: Pick<CoreDocument, "element">, ids: readonly string[]): ElementView[] =>
  ids.flatMap((id) => {
    const v = doc.element(id);
    return v === null ? [] : [v];
  });

/** Unités de la page : un groupe extérieur (ses membres, ordre de la page) ou un élément libre. */
export function unitsOf(doc: Pick<CoreDocument, "element" | "elementIds">, page: string): string[][] {
  const groups = new Map<string, string[]>();
  const out: string[][] = [];
  for (const v of viewsOf(doc, doc.elementIds(page))) {
    const g = outerGroup(v);
    if (g === null) {
      out.push([v.id]);
      continue;
    }
    let members = groups.get(g);
    if (members === undefined) {
      members = [];
      groups.set(g, members);
      out.push(members);
    }
    members.push(v.id);
  }
  return out;
}
/** Membres de l'unité de `id` : son groupe extérieur entier, sinon lui seul. */
export function unitOf(doc: Pick<CoreDocument, "element" | "elementIds">, page: string, id: string): string[] {
  return unitsOf(doc, page).find((u) => u.includes(id)) ?? [id];
}

/** Hauteur d'une ligne de texte de taille `size` (boîte du Point, `point.ts:526`). */
export const lineHeight = (size: number): number => Math.ceil(size * TEXT_LINE_HEIGHT);

/** Texte d'une ligne centré sur `cx`, haut en `top`, boîte mesurée comme le Point (`point.ts:523-527`), aligné au centre ;
 *  `opacity` 0 : écrit caché (règle de « Cacher », DA-6). */
export function addCenteredText(add: Add, fp: string, cx: number, top: number, content: string, size: number, color: string, m: Measure, opacity = 100): string | null {
  const w = Math.ceil(m(content, size) + size / 2);
  const look = { textAlign: "center" as const, ...(opacity < 100 ? { opacity } : {}) };
  return add({ type: "SetText", page: fp, id: null, x: cx - w / 2, y: top, content, color, size, boxWidth: w, boxHeight: lineHeight(size), look }).ids[0] ?? null;
}

/** Centre de la boîte de `ids`, ou null. */
export function centerOf(doc: Pick<CoreDocument, "bounds">, ids: readonly string[]): Pt | null {
  const b = doc.bounds(ids);
  return b === null ? null : [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2];
}
