// « Changer de type » (D24) : entre Quiz et Cartes seulement, deux types de même forme (un terme, une réponse). Les
// colonnes sans place dans le type cible restent dans chaque ligne, colonnes gardées de côté du réglage `lignes` : le
// jeu et la vue imprimable les ignorent, l'aller-retour les rend. Aucun texte n'est coupé : un texte plus long que la
// borne du type cible refuse le changement, et l'éditeur le dit (`MSG_TOO_LONG_FOR_TYPE`).
import type { Column, Row, Setting } from "../web/web-file";
import { checkActivity, rowsOf, settingOf, type Activity } from "./activity-file";
import { CATALOG, ROWS_MAX, modelOf, type ActivityModel, type Catalog, type ColumnSpec, type ModelId } from "./catalog";

/** Types proposés depuis chaque type ; Vrai ou faux n'est pas proposé. */
const PAIRS: Readonly<Record<ModelId, readonly ModelId[]>> = Object.freeze({ quiz: ["cartes"], cartes: ["quiz"], "vrai-faux": [] });
/** Colonne cible ← colonne source ; une colonne absente d'ici garde son nom (colonnes gardées de côté). */
const RENAME: Readonly<Partial<Record<ModelId, Readonly<Record<string, string>>>>> = Object.freeze({
  cartes: Object.freeze({ recto: "question", verso: "bonne", image_recto: "image" }),
  quiz: Object.freeze({ question: "recto", bonne: "verso", image: "image_recto" }),
});
const WRONG = ["mauvaise1", "mauvaise2", "mauvaise3"] as const;

/** Phrase de l'éditeur quand un texte dépasse la borne du type cible. */
export const MSG_TOO_LONG_FOR_TYPE = "Certains textes sont trop longs pour ce type d'activité.";

const fits = (v: string | number, spec: ColumnSpec): boolean => typeof v !== "string" || spec.kind !== "texte" || [...v].length <= spec.max;
const filled = (v: string | number | undefined): v is string => typeof v === "string" && v.trim() !== "";

/** Types vers lesquels cette activité peut changer : la paire de D24, seulement parmi les types de la liste. */
export function changeTargets(a: Activity, cat: Catalog = CATALOG): ModelId[] {
  if (modelOf(a.modele, cat) === null || !Object.hasOwn(PAIRS, a.modele)) return [];
  return PAIRS[a.modele].filter((id) => modelOf(id, cat) !== null);
}

/** Mauvaises réponses d'une carte sans les siennes : les verso des autres lignes, à partir de la suivante, distincts. */
function wrongFromOthers(rows: readonly Row[], i: number): string[] {
  const own = rows[i]?.verso;
  const out: string[] = [];
  for (let k = 1; k < rows.length && out.length < WRONG.length; k++) {
    const v = rows[(i + k) % rows.length]?.verso;
    if (filled(v) && v !== own && !out.includes(v)) out.push(v);
  }
  return out;
}

/** La ligne dans le type `to`, ou null si un de ses textes dépasse la borne de sa colonne cible. */
function convertRow(rows: readonly Row[], i: number, from: ModelId, to: ActivityModel): Row | null {
  const src = rows[i] ?? {};
  const rename = RENAME[to.id] ?? {};
  const out: Row = {};
  for (const spec of [...to.columns, ...to.keptAside]) {
    const v = src[Object.hasOwn(rename, spec.name) ? rename[spec.name]! : spec.name];
    if (v === undefined) continue;
    if (!fits(v, spec)) return null;
    out[spec.name] = v;
  }
  if (from === "cartes" && to.id === "quiz" && !WRONG.some((w) => filled(src[w]))) {
    const specs = to.columns;
    const wrong = wrongFromOthers(rows, i);
    for (const [k, v] of wrong.entries()) {
      if (!fits(v, specs.find((c) => c.name === WRONG[k])!)) return null;
      out[WRONG[k]!] = v;
    }
  }
  return out;
}

const toColumn = (c: ColumnSpec): Column => (c.choices === undefined ? { name: c.name, kind: c.kind } : { name: c.name, kind: c.kind, choices: [...c.choices] });

/** L'activité dans le type `to`, ou null si `to` n'est pas proposé, si un texte dépasse la borne du type cible (rien
 *  n'est coupé) ou si le résultat sortirait des bornes. */
export function changeType(a: Activity, to: ModelId, cat: Catalog = CATALOG): Activity | null {
  if (!changeTargets(a, cat).includes(to)) return null;
  const from = checkActivity(a, cat);
  const src = from === null ? null : modelOf(from.modele, cat);
  const dst = modelOf(to, cat);
  if (from === null || src === null || dst === null) return null;
  const old = rowsOf(from);
  const rows: Row[] = [];
  for (let i = 0; i < old.length; i++) {
    const r = convertRow(old, i, src.id, dst);
    if (r === null) return null;
    rows.push(r);
  }
  const aside = dst.keptAside.filter((c) => rows.some((r) => r[c.name] !== undefined));
  const lignes: Setting = { name: "lignes", kind: "lignes", columns: [...dst.columns, ...aside].map(toColumn), max: ROWS_MAX, value: rows };
  const consigne = settingOf(from, "consigne");
  const settings = from.settings.map((s): Setting => {
    if (s.name === "lignes") return lignes;
    if (s.name === "consigne" && consigne?.kind === "texte" && consigne.value === src.consigne) return { ...consigne, value: dst.consigne };
    return s;
  });
  return checkActivity({ v: 1, type: "activite", modele: dst.id, version: dst.version, settings }, cat);
}
