/**
 * Formats de la CLI et lot qui les livre (cadrage cli, D9, D13, carte 3.5). Clés = extensions d'`IMPORT_EXTENSIONS`
 * (`files.ts`) et d'`OFFICE_EXTENSIONS` (`office-import.ts`), point compris, en minuscules : un test l'exige. `read` et
 * `write` : lot où l'import et l'export arrivent (null : jamais) ; `handler` : id du lecteur de `import.ts`.
 * Précision de forme par rapport au cadrage (`{ lot, read, write, handler }`) : un lot par sens, parce que `.rbitem`
 * s'écrit au lot 1 et ne s'insère qu'au lot 2 ; `formats` rend toujours `{ ext, read, write, readLot, writeLot, notes }` (DA2).
 * D27 (cli-lot2) : le code 3 se lit sur `covered`, par format et par sens ; `LOT_LIVRE` = plus haut lot dont toutes les
 * entrées sont couvertes, un test l'exige. Un chantier qui livre un format change ses lots ici et passe son `covered` (§ 7).
 * cli-lot3 (D42) : `.pdf` couvert. cli-lot4 (D68, D73) : le dernier lot couvert en lecture (écriture `null`), `LOT_LIVRE = 4` ;
 * le code 3 ne sort plus que d'une variante non lue : en-tête illisible, convertisseur Office absent, format laissé de côté
 * (H48).
 */
import { hasExtension } from "../../web/src/platform/import";
import { OFFICE_EXTENSIONS } from "../../web/src/platform/office-import";

export type Lot = 1 | 2 | 3 | 4;
export const LOT_LIVRE: Lot = 4;

export interface Coverage {
  readonly read: boolean;
  readonly write: boolean;
}
export interface FormatEntry {
  readonly read: Lot | null;
  readonly write: Lot | null;
  readonly handler: string;
  /** D27 : sens branchés dans la CLI. */
  readonly covered: Coverage;
  readonly notes: readonly string[];
}
const make = (read: Lot | null, write: Lot | null, handler: string, covered: Coverage, notes: readonly string[]): FormatEntry =>
  Object.freeze({ read, write, handler, covered: Object.freeze({ ...covered }), notes: Object.freeze([...notes]) });
/** Entrée dont seuls les sens du lot 1 sont couverts. */
const entry = (read: Lot | null, write: Lot | null, handler: string, ...notes: string[]): FormatEntry =>
  make(read, write, handler, { read: read === 1, write: write === 1 }, notes);
/** Entrée branchée par un chantier du lot 2 : sens couverts donnés. */
const branched = (read: Lot | null, write: Lot | null, handler: string, covered: Coverage, ...notes: string[]): FormatEntry =>
  make(read, write, handler, covered, notes);

export interface FormatRow {
  readonly ext: string;
  readonly read: boolean;
  readonly write: boolean;
  /** Lot qui livre la lecture (null : jamais). */
  readonly readLot: Lot | null;
  /** Lot qui livre l'écriture (null : jamais). */
  readonly writeLot: Lot | null;
  readonly notes: readonly string[];
}

/** cli-lot4 (H48) : préfixe de la note d'un format laissé de côté (`read: null`), suivi de sa raison. */
export const LEFT_ASIDE = "laissé de côté : ";
/** cli-lot4 : entrée lue par la CLI, jamais écrite (lecture seule, comme la page). */
const lot4 = (handler: string, ...notes: string[]): FormatEntry => branched(4, null, handler, { read: true, write: false }, ...notes);
const IMAGES_BY_HEADER = "images lues par leur en-tête";
const HEADER_SIZE = "taille lue dans l'en-tête ; illisible : code 3";
const PDF_EXPORT = "export .pdf : refusé, aucun décodeur d'image dans la CLI (code 1, D69)";

/** D58 : classeurs lus en tableau par la CLI : `.xlsx` et `.xlsm` seulement. OG92 : `.xls` et `.ods`, lus en valeurs par
 *  la page, restent convertis par roomboard-office dans la CLI (comportement de cli-lot4 inchangé). */
export const CLI_SHEET_EXTENSIONS: readonly string[] = Object.freeze([".xlsx", ".xlsm"]);
export const isCliSheetName = (name: string): boolean => CLI_SHEET_EXTENSIONS.some((e) => hasExtension(name, e));

const OFFICE_CONVERTED = "converti par roomboard-office et LibreOffice (code 3 sans eux) ; original gardé en asset";
/** Office converti par roomboard-office : tout sauf `.xlsx` et `.xlsm` (lecteur `sheet`). */
export const CONVERTED_OFFICE_EXTENSIONS: readonly string[] = Object.freeze(OFFICE_EXTENSIONS.filter((e) => !isCliSheetName(`x${e}`)));

const each = (exts: readonly string[], e: FormatEntry): Array<readonly [string, FormatEntry]> => exts.map((x) => [x, e] as const);

/** OG89 (D16) : objets que le flux BoardList porte à l'import (export inchangé, H2-4). */
const BOARD_SHAPES = "polygone rempli, rectangle aux coins arrondis (rayon du cœur), `<path>` aux courbes aplaties";

const ROWS: ReadonlyArray<readonly [string, FormatEntry]> = [
  [".roomboard", entry(1, 1, "roomboard", "mode de page `mode` facultatif (`infinite`), hauteur portrait 3413,33 ; ordre des objets = ordre d'`elements` (`Restack`) ; disposition par `Arrange`", "options d'aspect (strokeStyle, roughness, roundness, opacity (aussi sur un `fill`), fillStyle, startArrowhead, endArrowhead, textAlign, link, variability, dragCopy, lineHeight, spaceBefore, spaceAfter, relief `block` ou `slab` sur une forme à fond ; marque `money` d’une pièce ou d’un billet, `EUR/coin/200` (outil Monnaie : EUR, GBP, USD, CNY, INR, RUB, JPY)) ; départ de la baguette `transparent.x/y` (pixels source) ; cases coloriées : `fill` `cells: true` (`Fill` cible `cells`)", "tableau (personnalisation-3) : clés de case `ha`, `va`, `border` [couleur, épaisseur, style], `open`, `inset` [gauche, haut] et de colonne `accept` (`SetTableLook`) ; ordre des lignes et des colonnes (`ReorderTableLines`)", "niveau de grille `kind: \"axes\"` (repère gradué) : gardé tel quel, relu à l'identique, ignoré du cœur (OG73)", "listes de noms du tableau `meta.nameLists` (`SetNameLists`, OH15) : facultatives, format 1 et schéma 1 inchangés ; `state` les compte, noms sous `--names`", "texte riche : `script` `\"super\"` (exposant) ou `\"sub\"` (indice) dans les attributs d'un segment (`FormatText`, `SetText`) ; une version d'avant l'écrit en ligne ; `.iwb` et `.ubz` : écrit en ligne (OH46)", "OH13 : rideau et projecteur par page (`SetCurtain`, `SetSpotlight`, racine `covers`), hors annulation ; `formatVersion` et `schema` inchangés", "OH68 : dégradé de forme `gradient` (tableau positionnel, `SetStyle`, `fill` seul le retire) ; `state` : `shape.gradient`", "zone quadrillée (OK25) : image `zone-quadrillee.png` (repli des versions d'avant) qui porte une clé `grid` comme la page, écrite par `SetZoneGrid` ; `state` : `zone` de l'image ; l'export PDF peint ses lignes", "pages web et blocs de code en images (OI69) : image `page-web.png` ou `bloc-de-code.png` à iTXt `roomboard-web` ; `state` : `web` (`type` page : `url`, `title`, `card` ; `type` code : `title`, `size`, `settings`), jamais le code ni la marque", "OI68 : cadres (diapositives) : genre `frame` gardé, `state` : `unknown.sourceKind: \"frame\"`, `label` ; `export .pdf` : une page par cadre, `--pages-entieres` pour la page entière ; opération `{\"op\":\"frame\"}`", "activités (OI82) : image `activite.png` à iTXt `roomboard-activite` ; `state` : `activity` (`model`, `version`, `title`, `rows`, `known`) ; activités : réglages seulement, jamais de code")],
  [".rbitem", branched(2, 1, "rbitem", { read: true, write: true }, "insertion par `import` ; `--grid`")],
  [".rbpack", branched(2, 2, "rbpack", { read: true, write: true }, "par `library import` / `library export`")],
  [".pdf", branched(3, 3, "pdf", { read: true, write: true }, "fond `pdf-page`, PDF d'origine gardé en asset", "OG99 : `--pdf editable` (state, import, convert) : textes à segments, formes et images modifiables, interligne des paragraphes gardé, PDF scanné lu tel quel avec un avis ; `--pdf page` par défaut", "OH67 : avec `--pdf editable`, tableaux à grille nette en tableaux (cases, texte, fonds, alignement) ; tableau douteux gardé en traits et boîtes", "export : pages d'origine recopiées, annotation vectorielle ; sans repli en image (code 1)", "couleurs nommées et texte mesurés comme H25, H26", "image GIF, WebP, BMP, ICO, SVG, AVIF, HEIC : export refusé, krilla ne prend que PNG et JPEG et aucun décodeur d'image dans la CLI (code 1, D69)", "OH68 : avec `--pdf editable`, dégradés natifs et en bandes (LibreOffice) en formes à dégradé, fond de diapo dégradé en fond image SVG ; motif, maillage, masque doux : couleur unie et avis « motif affiché en couleur unie » (aucun rendu dans la CLI)")],
  [".iwb", branched(2, 2, "iwb", { read: true, write: true }, IMAGES_BY_HEADER, `${BOARD_SHAPES}, texte centré ou à droite`, "page portrait si le cadre a une hauteur ≥ 1,25 × la largeur : toutes les pages (un seul cadre)", "copie : ni polygone rempli, ni coins, ni alignement, ni portrait écrits", "OH13 : rideau `ub:curtain` lu (un par page, non tourné) ; jamais écrit dans la copie", "copie : dégradé en couleur unie (avis)")],
  [".ubz", branched(2, 2, "ubz", { read: true, write: true }, IMAGES_BY_HEADER, `${BOARD_SHAPES}, texte centré ou à droite`, "page portrait si son cadre a une hauteur ≥ 1,25 × la largeur, page par page", "copie : ni polygone rempli, ni coins, ni alignement, ni portrait écrits", "OH13 : rideau `ub:curtain` lu (un par page, non tourné) ; jamais écrit dans la copie", "copie : dégradé en couleur unie (avis)")],
  [".notebook", branched(2, null, "notebook", { read: true, write: false }, "lecture seule", IMAGES_BY_HEADER, "chemin fermé rempli en polygone rempli, `justification` centre ou droite lue", "jamais portrait (page prolongée vers le bas)")],
  [".olf", branched(2, null, "olf", { read: true, write: false }, "lecture seule", IMAGES_BY_HEADER)],
  [".flipchart", branched(2, null, "flipchart", { read: true, write: false }, "lecture seule", IMAGES_BY_HEADER, "OH13 : rideau (outils de page 1, distance du haut) et projecteur (outils 2, rond ou rectangle) lus ; sinon aucun avis, sauf distance mémorisée")],
  [".png", entry(1, null, "image", "taille lue dans l'en-tête")],
  ...each([".jpg", ".jpeg"], entry(1, null, "image", "taille lue dans l'en-tête, orientation EXIF non appliquée (H2)")),
  ...each([".gif", ".webp", ".bmp", ".ico"], lot4("image", HEADER_SIZE, PDF_EXPORT)),
  [".svg", lot4("image", "taille du navigateur (300 × 150 sans dimensions, H39) ; illisible : code 3", PDF_EXPORT)],
  ...each([".avif", ".heic", ".heif"], lot4("image", HEADER_SIZE, "rotation irot non appliquée (H43)", PDF_EXPORT)),
  ...each([".mp4", ".m4v", ".mov", ".webm", ".ogv", ".m4a", ".mp3", ".wav", ".ogg", ".oga"], lot4("media", "durée lue dans l'en-tête, sans poster (H40) ; illisible : code 3", "inclus, 100 Mo au plus (H45)")),
  ...each([".glb", ".gltf", ".obj", ".stl", ".ply"], lot4("model3d", "validé par three, sans instantané (cadre gris dans l'application, H40)")),
  ...each([".mtl", ".bin"], lot4("model3d-companion", "avec son modèle seulement")),
  [".zip", lot4("zip3d", "modèles 3D d'un ZIP, validés par three, sans instantané")],
  ...each(CLI_SHEET_EXTENSIONS, entry(1, null, "sheet", "valeurs, fonds, gras, couleurs, fusions et largeurs de colonnes de chaque feuille, une page par feuille (20 au plus, OG92) ; largeur du texte approchée (H1)", "dans la CLI : jamais converti en pages, même avec LibreOffice (D58, H37) ; la coque le convertit en pages quand LibreOffice ou Microsoft Office est là")),
  ...each(CONVERTED_OFFICE_EXTENSIONS, lot4("office", OFFICE_CONVERTED, "OH69, OI75 : `--pdf editable` (state, import, convert) : textes, formes et images modifiables, sans original (l'original n'est gardé qu'en mode page) ; repli en fond `pdf-page` si la lecture échoue ; `--pdf page` par défaut ; la CLI choisit un fichier Office par son extension : un PDF renommé en fichier Office part à la conversion", "lecture seule")),
];

export const FORMAT_LOTS: Readonly<Record<string, FormatEntry>> = Object.freeze(Object.fromEntries(ROWS));

const baseOf = (name: string): string => name.replace(/^.*[\\/]/, "");

/** Extension en minuscules, point compris ; "" sans extension (`.bashrc` compris). */
export function extOf(name: string): string {
  const base = baseOf(name);
  const i = base.lastIndexOf(".");
  return i <= 0 ? "" : base.slice(i).toLowerCase();
}

export function formatOf(name: string): FormatEntry | null {
  const ext = extOf(name);
  return Object.hasOwn(FORMAT_LOTS, ext) ? (FORMAT_LOTS[ext] ?? null) : null;
}

const lastLot = (e: FormatEntry): Lot => Math.max(e.read ?? 1, e.write ?? 1) as Lot;

export function lotOf(name: string): Lot | null {
  const e = formatOf(name);
  return e === null ? null : lastLot(e);
}

/** D26 : un paquet `.rbpack` ne s'importe pas dans un document ; message qui renvoie à `library`. */
export const packMessage = (name: string): string => `${baseOf(name)} : un paquet .rbpack passe par la bibliothèque : roomboard library import | library export`;

/** H48 : raison d'une lecture non branchée (`covered.read` faux : note `laissé de côté : …`, sinon une raison par défaut) ; null si lue. */
export function asideReasonOf(e: FormatEntry): string | null {
  if (e.covered.read) return null;
  const note = e.notes.find((n) => n.startsWith(LEFT_ASIDE));
  return note === undefined ? "lecture non branchée" : note.slice(LEFT_ASIDE.length);
}

export function leftAsideReason(name: string): string | null {
  const e = formatOf(name);
  return e === null ? null : asideReasonOf(e);
}

/** Lignes de `formats`, tirées de la table (aucune liste recopiée). */
export function formatRows(): FormatRow[] {
  return Object.entries(FORMAT_LOTS).map(([ext, e]) => ({ ext, read: e.covered.read, write: e.covered.write, readLot: e.read, writeLot: e.write, notes: [...e.notes] }));
}
