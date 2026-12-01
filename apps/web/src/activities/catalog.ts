// Liste fermée des types d'activité (D5), leurs colonnes et bornes (D7, D9, DA-6), la conversion de version (D6).
// Aucun DOM, aucun moteur : la CLI l'importe. Le nom lu dans un fichier ne bâtit jamais une adresse : seule une entrée
// de cette liste en donne une (`plateau`, `MOTEUR`).
import type { Column, Row, Setting } from "../web/web-file";

export type ModelId = "quiz" | "vrai-faux" | "cartes";
export interface ColumnSpec {
  readonly name: string;
  readonly kind: "texte" | "image" | "choix";
  /** Borne de la case, en caractères (texte), ou du texte `data:` enregistré (image). */
  readonly max: number;
  readonly label: string;
  readonly choices?: readonly string[];
}
export interface ActivityModel {
  readonly id: ModelId;
  /** Version de la forme des réglages, pas du code (D6). */
  readonly version: number;
  readonly label: string;
  readonly sentence: string;
  /** Nom d'icône Lucide. */
  readonly icon: string;
  readonly columns: readonly ColumnSpec[];
  /** Colonnes de l'autre type de même forme, gardées de côté dans les lignes par « Changer de type » (D24). */
  readonly keptAside: readonly ColumnSpec[];
  /** Adresse du plateau, relative au dossier des activités. */
  readonly plateau: string;
  /** Consigne d'une activité neuve. */
  readonly consigne: string;
  playable(row: Row): boolean;
}
/** Une marche de conversion : réglages de la version n → réglages de la version n + 1. */
export type Upgrade = (s: Setting[]) => Setting[];
export interface Catalog {
  readonly models: readonly ActivityModel[];
  /** `upgrades[id][n - 1]` convertit la version n en n + 1. */
  readonly upgrades: Readonly<Partial<Record<string, readonly Upgrade[]>>>;
}

export const ROWS_MAX = 12;
export const COLUMNS_MAX = 8;
export const TITLE_MAX = 120;
export const CONSIGNE_MAX = 200;
export const IMAGE_TEXT_MAX = 98_304;
export const IMAGES_TEXT_MAX = 921_600;
export const MOTEUR = Object.freeze({ js: "moteur/1/moteur.js", css: "moteur/1/moteur.css" });

const VERIFIER = ["tout-de-suite", "au-bouton"] as const;
const SETTING_NAMES = ["titre", "consigne", "lignes", "verifier", "melanger", "son"] as const;

const len = (s: string): number => [...s].length;
const filledText = (v: string | number | undefined): boolean => typeof v === "string" && v.trim() !== "";
const filledImage = (v: string | number | undefined): boolean => typeof v === "string" && v !== "";
const texte = (name: string, max: number, label: string): ColumnSpec => Object.freeze({ name, kind: "texte", max, label });
const image = (name: string, label: string): ColumnSpec => Object.freeze({ name, kind: "image", max: IMAGE_TEXT_MAX, label });
const freeze = <T>(xs: T[]): readonly T[] => Object.freeze(xs);

const Q_QUESTION = texte("question", 200, "Question");
const Q_BONNE = texte("bonne", 80, "Bonne réponse");
const Q_MAUVAISE1 = texte("mauvaise1", 80, "Mauvaise réponse");
const Q_MAUVAISE2 = texte("mauvaise2", 80, "Autre mauvaise réponse");
const Q_MAUVAISE3 = texte("mauvaise3", 80, "Autre mauvaise réponse");
const Q_IMAGE = image("image", "Image");
const C_RECTO = texte("recto", 120, "Recto");
const C_VERSO = texte("verso", 120, "Verso");
const C_IMAGE_RECTO = image("image_recto", "Image du recto");
const C_IMAGE_VERSO = image("image_verso", "Image du verso");

export const QUIZ: ActivityModel = Object.freeze({
  id: "quiz",
  version: 1,
  label: "Quiz",
  sentence: "Une question et plusieurs réponses : on touche la bonne.",
  icon: "list-checks",
  columns: freeze([Q_QUESTION, Q_BONNE, Q_MAUVAISE1, Q_MAUVAISE2, Q_MAUVAISE3, Q_IMAGE]),
  keptAside: freeze([C_IMAGE_VERSO]),
  plateau: "quiz/1/quiz.js",
  consigne: "Choisis la bonne réponse.",
  playable: (r: Row): boolean => (filledText(r.question) || filledImage(r.image)) && filledText(r.bonne) && filledText(r.mauvaise1),
});
export const VRAI_FAUX: ActivityModel = Object.freeze({
  id: "vrai-faux",
  version: 1,
  label: "Vrai ou faux",
  sentence: "Une affirmation : on dit si elle est vraie ou fausse.",
  icon: "check-check",
  columns: freeze([
    texte("affirmation", 200, "Affirmation"),
    Object.freeze({ name: "reponse", kind: "choix", max: 4, label: "Vrai ou faux", choices: freeze(["vrai", "faux"]) }),
    texte("explication", 300, "Explication (montrée après la réponse)"),
    image("image", "Image"),
  ] as ColumnSpec[]),
  keptAside: freeze([]),
  plateau: "vrai-faux/1/vrai-faux.js",
  consigne: "Dis si c'est vrai ou faux.",
  playable: (r: Row): boolean => (filledText(r.affirmation) || filledImage(r.image)) && (r.reponse === "vrai" || r.reponse === "faux"),
});
export const CARTES: ActivityModel = Object.freeze({
  id: "cartes",
  version: 1,
  label: "Cartes à retourner",
  sentence: "Un recto, un verso : on retourne la carte et on dit si on savait.",
  icon: "layers",
  columns: freeze([C_RECTO, C_VERSO, C_IMAGE_RECTO, C_IMAGE_VERSO]),
  keptAside: freeze([Q_MAUVAISE1, Q_MAUVAISE2, Q_MAUVAISE3]),
  plateau: "cartes/1/cartes.js",
  consigne: "Lis la carte, retourne-la, puis dis si tu savais.",
  playable: (r: Row): boolean => (filledText(r.recto) || filledImage(r.image_recto)) && (filledText(r.verso) || filledImage(r.image_verso)),
});

/** Les trois types du lot 1, chacun avec son plateau dans public/activites : jamais un type connu sans code. */
export const CATALOG: Catalog = Object.freeze({ models: freeze([QUIZ, VRAI_FAUX, CARTES]), upgrades: Object.freeze({}) });

/** Le type de ce nom dans la liste, sinon null ; comparaison stricte, aucun accès par clé. */
export function modelOf(id: string, cat: Catalog = CATALOG): ActivityModel | null {
  return cat.models.find((m) => m.id === id) ?? null;
}

/** Fiches des colonnes nommées : celles du type, dans l'ordre, puis au plus les colonnes gardées de côté, dans leur
 *  ordre ; null sinon. */
export function columnSpecs(m: ActivityModel, names: readonly string[]): ColumnSpec[] | null {
  const n = m.columns.length;
  if (names.length < n || names.length > COLUMNS_MAX) return null;
  if (m.columns.some((c, i) => names[i] !== c.name)) return null;
  const out = [...m.columns];
  let k = 0;
  for (const name of names.slice(n)) {
    while (k < m.keptAside.length && m.keptAside[k]!.name !== name) k++;
    if (k === m.keptAside.length) return null;
    out.push(m.keptAside[k]!);
    k++;
  }
  return out;
}

const sameChoices = (a: readonly string[] | undefined, b: readonly string[] | undefined): boolean =>
  a === undefined || b === undefined ? a === b : a.length === b.length && a.every((x, i) => x === b[i]);

function columnFits(c: Column, spec: ColumnSpec): boolean {
  return c.name === spec.name && c.kind === spec.kind && sameChoices(c.choices, spec.choices);
}
function rowsFit(specs: readonly ColumnSpec[], rows: readonly Row[]): boolean {
  let images = 0;
  for (const r of rows) {
    if (typeof r !== "object" || r === null) return false;
    for (const k of Object.keys(r)) if (!specs.some((s) => s.name === k)) return false;
    for (const s of specs) {
      const v = r[s.name];
      if (v === undefined) continue;
      if (typeof v !== "string") return false;
      if (s.kind === "choix") { if (!(s.choices ?? []).includes(v)) return false; continue; }
      if (len(v) > s.max) return false;
      if (s.kind === "image") images += v.length;
    }
  }
  return images <= IMAGES_TEXT_MAX;
}

/** Seconde passe (D4) : schéma fermé du type, réglages dans l'ordre de DA-6, tous présents, chacun dans ses bornes.
 *  La première passe (`normalize` d'OI69) a déjà vérifié les genres, les noms et les bornes larges. */
export function settingsFit(m: ActivityModel, s: readonly Setting[]): boolean {
  if (s.length !== SETTING_NAMES.length || s.some((x, i) => x.name !== SETTING_NAMES[i])) return false;
  const [titre, consigne, lignes, verifier, melanger, son] = s as [Setting, Setting, Setting, Setting, Setting, Setting];
  if (titre.kind !== "texte" || typeof titre.value !== "string" || len(titre.value) > TITLE_MAX) return false;
  if (consigne.kind !== "texte" || typeof consigne.value !== "string" || len(consigne.value) > CONSIGNE_MAX) return false;
  if (verifier.kind !== "texte" || !(VERIFIER as readonly unknown[]).includes(verifier.value)) return false;
  for (const b of [melanger, son]) if (b.kind !== "nombre" || (b.value !== 0 && b.value !== 1)) return false;
  if (lignes.kind !== "lignes" || lignes.max !== ROWS_MAX || !Array.isArray(lignes.value) || lignes.value.length > ROWS_MAX) return false;
  if (!Array.isArray(lignes.columns)) return false;
  const specs = columnSpecs(m, lignes.columns.map((c) => c.name));
  if (specs === null || lignes.columns.some((c, i) => !columnFits(c, specs[i]!))) return false;
  return rowsFit(specs, lignes.value);
}

const chainOf = (m: ActivityModel, cat: Catalog): readonly Upgrade[] =>
  (Object.hasOwn(cat.upgrades, m.id) ? cat.upgrades[m.id] : undefined) ?? [];

/** Vrai si des réglages de la version `from` se lisent : 1 ≤ from ≤ version courante, chaque marche présente. */
export function canUpgrade(m: ActivityModel, from: number, cat: Catalog = CATALOG): boolean {
  if (!Number.isInteger(from) || from < 1 || from > m.version) return false;
  const chain = chainOf(m, cat);
  for (let k = from; k < m.version; k++) if (typeof chain[k - 1] !== "function") return false;
  return true;
}

/** Réglages de la version `from` portés à la version courante par les marches n → n + 1 ; null si une marche manque. */
export function upgradeSettings(m: ActivityModel, from: number, s: Setting[], cat: Catalog = CATALOG): Setting[] | null {
  if (!canUpgrade(m, from, cat)) return null;
  const chain = chainOf(m, cat);
  let out = s;
  for (let k = from; k < m.version; k++) out = chain[k - 1]!(out);
  return out;
}

/** Réglages d'une activité neuve : six réglages dans l'ordre, défauts de DA-6, aucune ligne. */
export function emptySettings(m: ActivityModel): Setting[] {
  const columns: Column[] = m.columns.map((c) => (c.choices === undefined ? { name: c.name, kind: c.kind } : { name: c.name, kind: c.kind, choices: [...c.choices] }));
  return [
    { name: "titre", kind: "texte", value: "" },
    { name: "consigne", kind: "texte", value: m.consigne },
    { name: "lignes", kind: "lignes", columns, max: ROWS_MAX, value: [] },
    { name: "verifier", kind: "texte", value: "tout-de-suite" },
    { name: "melanger", kind: "nombre", value: 1 },
    { name: "son", kind: "nombre", value: 1 },
  ];
}
