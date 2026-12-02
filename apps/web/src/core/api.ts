// Contrat de la liaison du cœur (DA5, D10, D38), figé au lot 2. Le moteur (lot 3) n'appelle que ceci.
// points : triplets x, y, pression (monde à l'entrée de CommitStroke, locaux à la lecture, placés par transform).
// path : paires x, y en coordonnées monde. Contour : polygone x, y local à l'élément.
// StrokeBuilderApi.push : polygones x, y monde séparés par une paire NaN, NaN (blocs figés au-delà de 2 000 points).
// Change.full = true : tout invalider (annuler, rétablir). Lot 4 : AddShape, SetText, Transform ; éléments shape et text.
// Forme : rect / ellipse = boîte locale (0, 0)-(w, h), w, h ≥ 0 ; line / arrow = segment (0, 0)-(w, h) (core/shapes.ts).
// OG12 lot 2a : diamond = losange inscrit dans la boîte ; line + polygon = ligne fermée (fermeture implicite) ; ShapeToPolygon.
// Texte : boîte locale (0, 0)-(boxWidth, boxHeight) ; style.color = couleur du texte, style.width = 0.
// C2 : AddImage, SetBackdrop ; éléments image et unknown (style absent) ; page(id), citedAssets, asset, saveParts, loadParts.
// C7 : FormatText (patch d'attributs sur une plage UTF-16, une étape) ; TextData.spans = segments du texte (U27, DAU9).
// C9 : SetGrid ; PageView.grid ; snapPoint, snapDelta, gridLines (géométrie dans le cœur, DAG1 ; fausse liaison : carreaux seuls, DAG3).
// C9 éditeur : GridLevel.lineWidth et LevelLines.lineWidth (px CSS d'écran, 1 à 8) ; gridLinesOf (grille non enregistrée, aperçu, DAE1).
// C10a : AddTable, SetTableCell, InsertTableLine, RemoveTableLine, SetTableSizes, SetTableFill (une étape chacune, D38) ;
// élément table (TableData, cellules non vides dans l'ordre de lecture) ; tableau mal formé : élément unknown, sourceKind "table".
// C10b : MergeTableCells, SplitTableCell, SetTableShade, ImportTable ; RemoveTableLine.to, SetTableFill.to (plages) ;
// TableData.merges (zones calculées par le cœur, règle F2 : la page les lit, ne les recalcule pas) ; TableCell.shade (F8).
// personnalisation-3 : PlaceInCell, SetTableLineSizes, SetTableLook, ReorderTableLines (une étape chacune) ; ElementBase.cell (lien de case, D1), suivi des objets liés (D5, D6).
// C7b : SetText et SetTableCell gagnent spans (état voulu des segments, appliqué dans la même étape) ; TableCell.spans.
// C6a : Fill (contour, intérieur, fond de page ; une étape, D38) ; edgeHit (bord d'une forme, mesuré par le cœur, DA2).
// C3 : Group, Ungroup ; ElementBase.group ; extract, insertFragment, insertPages, saveFragment(Parts), loadFragment(Parts).
// C5 : SetImageParams (état voulu complet des réglages et nouvelle matrice, une étape, D38) ; ImageData porte les réglages
// (neutres absents, I4) ; la boîte locale d'une image est sa boîte affichée (image-params.ts, displaySize).

import type { Look, LookPatch } from "./look";
export type { Look, LookPatch } from "./look";
import type { ArrangeHow } from "./arrange";
export type { ArrangeHow } from "./arrange";

export type Matrix = readonly [number, number, number, number, number, number];
export interface StrokeStyle { readonly color: string; readonly width: number }
export type EraseMode = "partial" | "object";
export type ShapeKind = "rect" | "ellipse" | "diamond" | "line" | "arrow";
export type ElementKind = "stroke" | "shape" | "text" | "image" | "media" | "model3d" | "table" | "fill" | "unknown";
export interface AssetRef { readonly id: string; readonly name: string; readonly mime: string; readonly size: number }
/** Métadonnée d'un asset cité (K3) : même forme que la référence ; défauts du cœur pour une entrée absente (K4). */
export type AssetInfo = AssetRef;
/** Fond demandé par SetBackdrop ; seul fit = "width" est accepté à l'écriture (K6). */
export interface BackdropInput { readonly asset: AssetRef; readonly w: number; readonly h: number; readonly fit: string }

export interface Change {
  readonly pages: readonly string[];
  readonly ids: readonly string[];
  readonly removed: readonly string[];
  readonly full: boolean;
  readonly version: number;
}

/** Cible du pot (C6a, D12) : contour (`color` d'une forme ou d'un trait), intérieur (`fill` d'un rectangle ou d'une
 *  ellipse), fond de la page (`background`) ; C6b (B2) : image, avec le nouvel asset calculé par la page (pixels remplis
 *  ou effacés) ; `color` y est contrôlée, jamais écrite. C8 : zone fermée au point monde (x, y), tolérance de fermeture
 *  `tol` monde (2 px / zoom) ; le cœur la calcule à l'écriture, sinon le fond. */
export type FillTarget =
  | { readonly kind: "edge" | "inside"; readonly id: string }
  | { readonly kind: "background" }
  | { readonly kind: "image"; readonly id: string; readonly asset: AssetRef }
  | { readonly kind: "zone"; readonly x: number; readonly y: number; readonly tol: number }
  /** OG73 (D4) : ensemble de cases, un anneau monde (x, y alternés) par case ; `id` null : neuf au rang 0 ; sinon
   *  réécrit sur place. Couleur absente, anneau illisible, `id` qui n'est pas un ensemble de cases, plus de
   *  `MAX_CELLS` anneaux : BadFill. */
  | { readonly kind: "cells"; readonly id: string | null; readonly rings: readonly (readonly number[])[] };

import type { PageLayout } from "../toolbar";
/** Disposition d'une page (décisions 3, 4, 6) : même littéral que le profil (`toolbar.ts`), aucune copie. */
export type { PageLayout };
/** Mode lu d'une page : `"page"` (Paysage, Portrait, `mode` absent ou inconnu) ou `"infinite"` (U3). */
export type PageMode = "page" | "infinite";

/** OG92 : style d'une case importée (classeur, et tout import qui porte des cases) : `at` = rang dans `cells` ; fond,
 *  texte entier en gras, italique, souligné, de couleur `color` ; alignement (la gauche ne s'écrit pas). */
export interface ImportedCellLook {
  readonly at: number;
  readonly fill?: string;
  readonly color?: string;
  readonly bold?: boolean;
  readonly italic?: boolean;
  readonly underline?: boolean;
  readonly ha?: "center" | "right";
}

/** OG92 : drapeaux d'un style de case à plat (`look_flag_bits` de `roomboard-core`), et bit de présence d'une couleur
 *  (`0x1RRGGBB`) des styles lus d'un classeur. */
export const LOOK_FLAGS = Object.freeze({ bold: 1, italic: 2, underline: 4, center: 8, right: 16 });
// OI81-L3 : drapeaux d'un style importé vers le module principal (`import_bits` du pont) ; `fill`, `color`, `ha` disent
// seulement « présent », la valeur part en texte et le cœur la juge.
export const IMPORT_LOOK_FLAGS = Object.freeze({ bold: 1, italic: 2, underline: 4, fill: 32, color: 64, ha: 128 });
export const LOOK_COLOR_SET = 0x0100_0000;

/** OH13 (#2, #5) : rideau de la page ; bord `null` = bord de l'écran ; zone couverte = le rectangle entre les bords. */
export interface CurtainView {
  readonly top: number | null;
  readonly bottom: number | null;
  readonly left: number | null;
  readonly right: number | null;
}
export type SpotShape = "round" | "rect";
/** OH13 (#3, #5) : projecteur de la page ; cadre `x, y, w, h` (coin haut gauche, unités de page), ombre de 0,3 à 1. */
export interface SpotlightView {
  readonly shape: SpotShape;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly shade: number;
}
/** Bornes de l'ombre du projecteur : `MIN_SHADE`, `MAX_SHADE`, `DEFAULT_SHADE` de `cover.rs`. */
export const SPOT_SHADE = { min: 0.3, max: 1, default: 0.75 } as const;
/** Display de `CommandError::BadCover` (`commands.rs`), repris mot pour mot par le faux cœur et le pont. */
export const BAD_COVER_MESSAGE =
  "rideau ou projecteur invalide (bords finis, cadre fini de largeur et hauteur > 0, ombre de 0,3 à 1 attendus)";

export type Command =
  | { readonly type: "AddPage"; readonly after: string | null; readonly mode?: PageLayout }
  | { readonly type: "RemovePage"; readonly page: string }
  | { readonly type: "SetPageMode"; readonly page: string; readonly mode: PageLayout }
  | { readonly type: "MovePage"; readonly page: string; readonly to: number }
  | { readonly type: "DuplicatePage"; readonly page: string }
  /** Ordre des objets (décision 16) : bloc des `ids` (une même page), bas au rang `to` (0 = arrière-plan), ids gardés. */
  | { readonly type: "Restack"; readonly ids: readonly string[]; readonly to: number }
  /** OG23 (DA-2) : aligner, répartir, retourner, tourner les `ids` (une même page) en une étape ; groupe extérieur
   *  touché = tous ses membres ; ids vides : aucune étape ; `how` inconnu : `arrangeUnknown(how)`. */
  | { readonly type: "Arrange"; readonly ids: readonly string[]; readonly how: ArrangeHow }
  /** OG33 (lot 2b, choix 3) : tourne les `ids` d'`angle` degrés (sens horaire à l'écran) autour du centre de leurs boîtes
   *  d'accroche, en une étape ; portée et groupes comme `Arrange` (texte, tableau, média, objet 3D : place seule) ;
   *  flèches liées suivies dans la même étape ; angle nul modulo 360 : aucune étape ; non fini : « matrice invalide ». */
  | { readonly type: "Rotate"; readonly ids: readonly string[]; readonly angle: number }
  /** OG11 : `look` écrit dans la même étape, assaini comme le cœur (`Look::sanitized`) ; nombres hors bornes : « style invalide ». */
  | { readonly type: "CommitStroke"; readonly page: string; readonly points: Float32Array; readonly style: StrokeStyle; readonly look?: Look; readonly cell?: CellLink }
  | { readonly type: "Erase"; readonly page: string; readonly path: Float32Array; readonly radius: number; readonly mode: EraseMode }
  | { readonly type: "Delete"; readonly ids: readonly string[] }
  | {
      readonly type: "AddShape";
      readonly page: string;
      readonly shape: ShapeKind;
      readonly x0: number;
      readonly y0: number;
      readonly x1: number;
      readonly y1: number;
      readonly style: StrokeStyle;
      readonly fill: string | null;
      /** OG11 : aspect écrit dans la même étape (omis s'il est neutre). */
      readonly look?: Look;
      /** OG12 (n° 12 a) : points intérieurs en monde ; liaisons (null ou absent : libre). */
      readonly points?: readonly number[];
      readonly start?: LineBinding | null;
      readonly end?: LineBinding | null;
    }
  /** OG12 : remplace tous les points (monde) et les liaisons d'une ligne ou flèche ; refus `BadPoints` (« points invalides … »), `BadShape` (« forme invalide … »). */
  | { readonly type: "SetLinePoints"; readonly id: string; readonly points: readonly number[]; readonly start: LineBinding | null; readonly end: LineBinding | null }
  /** OG12 : copie de `id` dans la direction `dir` et flèche qui les lie ; change.ids = [copie, flèche]. */
  | { readonly type: "AddLinked"; readonly id: string; readonly dir: LinkDir }
  /** OG12 lot 2a (n° 34, H5) : rectangle, losange ou ellipse convertis en place (même id) en ligne fermée, une étape ;
   *  `roundness` retiré ; refus `BadShape` (ligne, flèche, boîte nulle) ; change.ids = [id]. */
  | { readonly type: "ShapeToPolygon"; readonly id: string }
  /** OG33 (lot 2b, choix 8) : texte d'un rectangle, d'un losange ou d'une ellipse, une étape ; vide : clé retirée ; même
   *  texte : aucune étape ; refus, dans l'ordre : `BadText` (> 10 000 caractères), élément inconnu, `BadShape`. */
  | { readonly type: "SetShapeLabel"; readonly id: string; readonly label: string }
  | {
      readonly type: "SetText";
      readonly page: string;
      /** null : nouvelle boîte en (x, y) ; sinon le texte à remplacer (x, y ignorés). Contenu vide : rien ou retrait. */
      readonly id: string | null;
      readonly x: number;
      readonly y: number;
      readonly content: string;
      readonly color: string;
      readonly size: number;
      readonly boxWidth: number;
      readonly boxHeight: number;
      /** C7b (R7) : état voulu des segments (concaténation = content) ; absent : différence seule (C7). */
      readonly spans?: readonly TextSpan[];
      /** OG11 : aspect d'une boîte neuve (`id` null) ; ignoré sur un texte existant (son style passe par SetStyle). */
      readonly look?: Look;
    }
  | { readonly type: "Transform"; readonly ids: readonly string[]; readonly matrix: Matrix }
  | { readonly type: "AddImage"; readonly page: string; readonly asset: AssetRef; readonly w: number; readonly h: number; readonly matrix: Matrix }
  /** C14 : élément média (vidéo ou son), une étape ; refus sans écriture dans l'ordre BadAsset (asset, poster), BadMedia
   *  (lien vide ou > 4 096 points de code, w ou h non finis > 0 ou hors f32, durée non finie ou < 0), BadMatrix, page inconnue.
   *  `linked` : chemin local du fichier lié (M30), écrit dans la métadonnée du média seulement si elle est absente. */
  | {
      readonly type: "AddMedia";
      readonly page: string;
      readonly asset: AssetRef;
      readonly linked: string | null;
      readonly mediaType: MediaType;
      readonly w: number;
      readonly h: number;
      readonly duration: number;
      readonly poster: AssetRef | null;
      readonly matrix: Matrix;
    }
  /** C14 (M6) : état voulu des réglages ; neutres : début 0, fin null, loop false, volume 1 ; même état : aucune étape. */
  | { readonly type: "SetMedia"; readonly id: string; readonly trimStart: number; readonly trimEnd: number | null; readonly loop: boolean; readonly volume: number }
  /** C15 (X7) : objet 3D, une étape ; refus sans écriture dans l'ordre BadAsset (principal, liés, instantané), BadModel3d
   *  (format, boîte finie > 0 en f32, yaw dans ]−π, π], |pitch| ≤ 85°, 256 liés au plus, chemins valides et uniques),
   *  BadMatrix, page inconnue. Métadonnées du principal, des liés et de l'instantané écrites si absentes. */
  | {
      readonly type: "AddModel3d";
      readonly page: string;
      readonly asset: AssetRef;
      readonly format: Model3dFormat;
      readonly files: readonly { readonly path: string; readonly asset: AssetRef }[];
      readonly w: number;
      readonly h: number;
      readonly yaw: number;
      readonly pitch: number;
      readonly snapshot: AssetRef | null;
      readonly matrix: Matrix;
    }
  /** C15 (X7) : état voulu complet de la vue (caméra et instantané, null le retire) ; même état : aucune étape. */
  | { readonly type: "SetModel3dView"; readonly id: string; readonly yaw: number; readonly pitch: number; readonly snapshot: AssetRef | null }
  /** backdrop null : retire le fond ; même valeur : aucune étape (D38). */
  | { readonly type: "SetBackdrop"; readonly page: string; readonly backdrop: BackdropInput | null }
  /** C7 : start, len en unités UTF-16 du contenu ; attrs = patch (absent ou undefined : inchangé ; false, null : retiré). */
  | {
      readonly type: "FormatText";
      readonly id: string;
      readonly start: number;
      readonly len: number;
      readonly attrs: TextAttrsPatch;
      /** Hauteur de boîte mesurée par la page, écrite si elle change. */
      readonly boxHeight?: number;
    }
  /** grid null : retire la grille ; même grille : aucune étape (D38) ; remplacée en bloc, une étape (G5). */
  | { readonly type: "SetGrid"; readonly page: string; readonly grid: GridInput | null }
  /** OH13 (#5, #6) : rideau de la page ; null retire ; même valeur : aucune écriture ; jamais une étape d'annulation. */
  | { readonly type: "SetCurtain"; readonly page: string; readonly curtain: CurtainView | null }
  /** OH13 (#5, #6) : projecteur de la page ; null retire ; jamais une étape d'annulation. */
  | { readonly type: "SetSpotlight"; readonly page: string; readonly spotlight: SpotlightView | null }
  /** personnalisation-1b (Q2, Q4, Q35, DA1) : aspect complet de N pages en une étape ; seules les pages qui changent
   *  sont écrites et rendues ; une page à fond `pdf-page` ne reçoit que couleur et grille. Refus sans écriture, dans
   *  l'ordre : BadFill (couleur), BadAsset, BadImage, BadGrid, page inconnue (liste vide, doublon, page absente). */
  | {
      readonly type: "ApplyBackground";
      readonly pages: readonly string[];
      readonly color: string;
      readonly backdrop: BackdropInput | null;
      readonly grid: GridInput | null;
    }
  /** OG72 (G10) : grille de N pages en une étape, couleur et fond gardés ; `newPages` : elle devient aussi la grille des
   *  pages neuves du document (reprise par `AddPage`). Même grille : aucune étape. Refus : BadGrid, puis page inconnue. */
  /** OH62 : `grid` à l'échelle de la page `from` ; chaque page la reçoit convertie à la sienne (même taille réelle). */
  | { readonly type: "ApplyGrid"; readonly pages: readonly string[]; readonly grid: GridInput | null; readonly newPages: boolean; readonly from: string }
  /** C10a : 1 à 64 colonnes et lignes ; coin en (x, y). */
  | {
      readonly type: "AddTable";
      readonly page: string;
      readonly x: number;
      readonly y: number;
      readonly cols: number;
      readonly rows: number;
      readonly colWidth: number;
      readonly rowHeight: number;
      readonly color: string;
      readonly size: number;
    }
  /** row, col = ids ; rowHeight : hauteur exigée mesurée par la page, écrite si plus grande (T5). */
  | { readonly type: "SetTableCell"; readonly id: string; readonly row: string; readonly col: string; readonly content: string; readonly rowHeight?: number; readonly spans?: readonly TextSpan[] }
  /** at ∈ 0..=n ; taille de la voisine at - 1, sinon de la première. */
  | { readonly type: "InsertTableLine"; readonly id: string; readonly axis: TableAxis; readonly at: number }
  /** Retire aussi ses cellules ; to : dernière ligne de la plage, comprise (C10b, F6) ; refusée s'il n'en resterait aucune. */
  | { readonly type: "RemoveTableLine"; readonly id: string; readonly axis: TableAxis; readonly line: string; readonly to?: string }
  /** Uniformiser : toutes les colonnes, toutes les lignes (peut réduire, T11). */
  | { readonly type: "SetTableSizes"; readonly id: string; readonly colWidth: number; readonly rowHeight: number }
  /** null retire ; to : autre coin de la plage (C10b, F15) ; une cellule couverte vaut pour son ancre. */
  | { readonly type: "SetTableFill"; readonly id: string; readonly row: string; readonly col: string; readonly to?: CellIds; readonly fill: string | null }
  /** C10b (F3) : rectangle from–to ; l'ancre garde son contenu, les couvertes sont retirées. */
  | { readonly type: "MergeTableCells"; readonly id: string; readonly from: CellIds; readonly to: CellIds }
  /** C10b (F4) : row, col = ancre d'une zone. */
  | { readonly type: "SplitTableCell"; readonly id: string; readonly row: string; readonly col: string }
  /** C10b (F9) : shade = couleur, null retire (révéler, retirer l'ombrage). */
  | { readonly type: "SetTableShade"; readonly id: string; readonly from: CellIds; readonly to: CellIds; readonly shade: string | null }
  /** personnalisation-3 (D3) : tailles, suivi, matrice composée sur ids, cell posé (null : retiré) ; une étape. OG79 :
   *  `boxWidth` (fini > 0, sinon `badText`) devient la largeur de boîte des textes de `ids`, dans la même étape. */
  | { readonly type: "PlaceInCell"; readonly ids: readonly string[]; readonly matrix: Matrix; readonly cell: CellLink | null; readonly sizes: readonly LineSize[]; readonly boxWidth?: number }
  /** personnalisation-3 (D4) : tailles par id, objets liés suivis ; une étape. */
  | { readonly type: "SetTableLineSizes"; readonly id: string; readonly cols: readonly (readonly [string, number])[]; readonly rows: readonly (readonly [string, number])[] }
  /** personnalisation-3 (T7) : `fit` "shrink" écrit, "grow" retire ; `header` true écrit, false retire ; une étape. OG79
   *  (HS9) : `rows`, hauteurs de lignes par id écrites dans la même étape, objets liés suivis. */
  | { readonly type: "SetTableOptions"; readonly id: string; readonly fit?: "grow" | "shrink"; readonly header?: boolean; readonly rows?: readonly (readonly [string, number])[] }
  /** personnalisation-3 (T9) : l'image logée `from` devient le fond de la case et quitte la page ; null retire le fond ; une étape. */
  | { readonly type: "SetCellImage"; readonly id: string; readonly row: string; readonly col: string; readonly from: string | null }
  /** personnalisation-3 (suite OG32, DS1) : une clé de case ou la liste `accept` des colonnes ; une étape. */
  | { readonly type: "SetTableLook"; readonly id: string; readonly from: CellIds; readonly to: CellIds; readonly look: CellLook }
  /** personnalisation-3 (D18) : `order` = tous les ids de l'axe, dans l'ordre voulu ; zone coupée refusée ; objets liés suivis ; une étape. */
  | { readonly type: "ReorderTableLines"; readonly id: string; readonly axis: TableAxis; readonly order: readonly string[] }
  /** C10b (F18) : tableau rempli ; cells = rows × cols textes en rangées ; merges = [ligne, colonne, lignes, colonnes]. */
  | {
      readonly type: "ImportTable";
      readonly page: string;
      readonly matrix: Matrix;
      readonly colWidth: number;
      readonly rowHeights: readonly number[];
      readonly cols: number;
      readonly cells: readonly string[];
      readonly merges: readonly (readonly [number, number, number, number])[];
      readonly color: string;
      readonly size: number;
      /** OG92 : une largeur par colonne ; absent ou vide : `colWidth` partout. */
      readonly colWidths?: readonly number[];
      /** OG92 : styles de case (au plus un par case), écrits dans la même étape. */
      readonly looks?: readonly ImportedCellLook[];
    }
  /** C6a (D12) : color null = « Aucune » (intérieur retiré, fond #ffffff, contour inchangé) ; même valeur : aucune étape. */
  | { readonly type: "Fill"; readonly page: string; readonly target: FillTarget; readonly color: string | null }
  /** OG11 (déc. 25, DA-1) : patch de style sur les éléments qui admettent chaque champ, une étape ; même valeur ou champ
   *  inapplicable : aucune étape (D38) ; hors domaine (opacité hors 0..100, tracé hors 0..2…) : « style invalide », rien
   *  d'écrit. `null` retire le champ ; opacité arrondie, 100 la retire ; tracé 0 retire tracé et graine. */
  | { readonly type: "SetStyle"; readonly ids: readonly string[]; readonly patch: LookPatch }
  /** C5 (I6) : état voulu complet des réglages (neutres retirés par le cœur) et nouvelle matrice (placeAfter, I9) ;
   *  même état et même matrice : aucune étape ; hors domaine : BAD_IMAGE_PARAMS_MESSAGE. C6b (B11) : `restore` : avec un
   *  `sourceAsset`, l'asset d'origine revient dans la même étape. */
  | { readonly type: "SetImageParams"; readonly id: string; readonly params: ImageParams; readonly matrix: Matrix; readonly restore?: boolean }
  /** C3 (Z1) : deux unités au moins (objet seul ou groupe extérieur entier) d'une même page ; un id d'un groupe vaut tout
   *  son groupe extérieur ; ids = éléments écrits, triés. */
  | { readonly type: "Group"; readonly ids: readonly string[] }
  /** C3 (Z1) : retire le niveau extérieur des ids groupés ; aucun : aucune étape. */
  | { readonly type: "Ungroup"; readonly ids: readonly string[] }
  /** OH15 (DA-2) : listes de noms du tableau (`meta.nameLists`), remplacées en bloc ; une étape ; mêmes listes : aucune
   *  (D38) ; refus sans écriture : `BAD_NAMES_MESSAGE`. */
  | { readonly type: "SetNameLists"; readonly lists: readonly NameList[] };
export type CoverCommand = Extract<Command, { readonly type: "SetCurtain" | "SetSpotlight" }>;

export interface LineBinding { readonly id: string; readonly fx: number; readonly fy: number }
/** OG12 (DA-1, DA-2) : `points` = points intérieurs locaux à plat (absent : segment du socle) ; `start`, `end` : liaisons
 *  vers un objet présent (absentes sinon, lecture tolérante). */
/** OH68 (D3) : tableau positionnel du cœur `[kind, a, b, c, d, e, f, x0, y0, r0, x1, y1, r1, o₁, "#c₁", …]`. */
export type GradientRaw = readonly (string | number)[];
export interface GradientStop { readonly offset: number; readonly color: string }
/** `m` : espace du dégradé → repère cible (carré unité de la forme une fois posé ; page ou tableau pendant l'import). */
export interface Gradient {
  readonly kind: "linear" | "radial"; readonly m: Matrix;
  readonly x0: number; readonly y0: number; readonly r0: number; readonly x1: number; readonly y1: number; readonly r1: number;
  readonly stops: readonly GradientStop[];
}
export interface ShapeData {
  readonly shape: ShapeKind; readonly w: number; readonly h: number; readonly fill: string | null;
  readonly points?: readonly number[]; readonly start?: LineBinding; readonly end?: LineBinding;
  /** OG12 lot 2a (n° 34) : ligne fermée, du dernier sommet vers le départ (jamais répété, DA-1) ; absent = ouverte,
   *  jamais écrit à false (GC8) ; lu sur `shape: "line"` seulement. */
  readonly polygon?: true;
  /** OG33 : texte d'un rectangle, d'un losange ou d'une ellipse ; absent : aucun ; jamais vide. */
  readonly label?: string;
  /** OH68 (D2) : dégradé de l'intérieur ; absent : couleur `fill` seule. */
  readonly gradient?: GradientRaw;
}
export type LinkDir = "up" | "down" | "left" | "right";
/** OG12 (n° 17) : cible d'accroche ; `anchors` = 4 ancres monde, ordre `ANCHOR_RATIOS`. */
export interface BindHit {
  readonly id: string;
  readonly fixed: readonly [number, number];
  readonly onOutline: boolean;
  readonly anchors: readonly (readonly [number, number])[];
}
export interface TextData {
  readonly content: string;
  readonly size: number;
  readonly boxWidth: number;
  readonly boxHeight: number;
  /** C7 : segments ; un texte sans attribut = un seul segment { text: content, attrs: {} }. */
  readonly spans: readonly TextSpan[];
}

/** C5 (U29, I5) : couleur rendue transparente ; `color` en `#rrggbb` minuscules ; `tolerance`, `soft` entiers de 0 à 100. */
/** OG23 (T10) : `x`, `y` = départ de la baguette en pixels source, les deux ou aucun, dans l'image ; avec un départ, seule
 *  la zone jointe au point touché s'efface (`contiguous` ignoré). */
export interface TransparentColor { readonly color: string; readonly tolerance: number; readonly soft: number; readonly contiguous: boolean; readonly x?: number; readonly y?: number }
/** OJ9 : filtres d'image. */
export type ImageFilter = "bw" | "sepia" | "warm" | "cool" | "vivid" | "soft" | "faded";
/** OJ9 : effets non destructifs, champ absent = neutre (domaine : `cleanEffects`, `image-effects.ts`). `amount` 1 à 100
 *  (absent = 100, sans effet sans filtre) ; `saturation` −100 à 100 ; `blur` et `corners` 0 à 100 ; `shadow` = [force 1 à
 *  100, décalage 0 à 100] ; `outline` = [épaisseur 1 à 20, couleur `#rrggbb`]. */
export interface ImageEffects {
  readonly filter?: ImageFilter;
  readonly amount?: number;
  readonly saturation?: number;
  readonly blur?: number;
  readonly corners?: number;
  readonly shadow?: readonly [strength: number, offset: number];
  readonly outline?: readonly [width: number, color: string];
}
/** C5 (U29, I2, I4) : réglages non destructifs, champ absent = neutre. `crop` = [x, y, w, h] en pixels source ;
 *  `quarterTurns` 0 à 3, sens horaire ; `brightness`, `contrast` entiers de −100 à 100. */
export interface ImageParams {
  readonly crop?: readonly [number, number, number, number];
  readonly flipX?: boolean;
  readonly flipY?: boolean;
  readonly quarterTurns?: number;
  readonly brightness?: number;
  readonly contrast?: number;
  readonly transparent?: TransparentColor;
  /** OJ9 : effets (filtre, saturation, flou, coins, ombre, contour). */
  readonly effects?: ImageEffects;
}
/** Image (U5) : `w`, `h` = taille source en pixels ; réglages de C5 à plat (I8 : boîte affichée, `displaySize`) ; C6b
 *  (B12) : `sourceAsset` = asset d'avant le premier remplissage au pot, absent sinon. */
export type ImageData = { readonly asset: string; readonly w: number; readonly h: number; readonly sourceAsset?: string } & ImageParams;
/** C14 : types de média acceptés. */
export type MediaType = "video" | "audio";
/** Média (C14) : boîte locale (0, 0)-(w, h) ; `duration` 0 = inconnue ; `trimEnd` null = jusqu'à la fin. */
export interface MediaData {
  readonly asset: string;
  readonly mediaType: MediaType;
  readonly w: number;
  readonly h: number;
  readonly duration: number;
  readonly poster: string | null;
  readonly trimStart: number;
  readonly trimEnd: number | null;
  readonly loop: boolean;
  readonly volume: number;
}
/** C15 : formats d'objet 3D acceptés. */
export type Model3dFormat = "glb" | "gltf" | "obj" | "stl" | "ply";
/** C15 (X3) : fichier lié d'un objet 3D, chemin normalisé tel qu'écrit dans le modèle et empreinte de son asset. */
export interface Model3dFile { readonly path: string; readonly asset: string }
/** Objet 3D (C15, X2) : boîte locale (0, 0)-(w, h) ; caméra (yaw, pitch en radians) et instantané aux défauts s'ils manquent. */
export interface Model3dData {
  readonly asset: string;
  readonly format: Model3dFormat;
  readonly w: number;
  readonly h: number;
  readonly files: readonly Model3dFile[];
  readonly yaw: number;
  readonly pitch: number;
  readonly snapshot: string | null;
}
/** C14 : asset lié à un fichier local (chemin) ; `relinkAssets` lit les mêmes paires. */
export interface LinkedAsset { readonly id: string; readonly path: string }
/** `label` : nom d'un cadre (OI68, D27), absent quand il est vide ; seul `SetShapeLabel` le change. */
export interface UnknownData { readonly sourceKind: string; readonly w: number; readonly h: number; readonly label?: string }

export type TableAxis = "row" | "col";
/** personnalisation-3 (D1) : case qui loge un objet, `[tableId, rowId, colId]`. */
export type CellLink = readonly [table: string, row: string, col: string];
/** personnalisation-3 (D3) : taille d'une ligne ou d'une colonne, `[tableau, axe, ligne, taille]`. */
export type LineSize = readonly [table: string, axis: TableAxis, line: string, size: number];
/** personnalisation-3 (DS5) : `accept` = étiquettes admises par la colonne (tableau de tri) ; absent : aucune règle. */
export interface TableCol { readonly id: string; readonly width: number; readonly accept?: readonly string[] }
export interface TableRow { readonly id: string; readonly height: number }
/** Cellule par ids (C10b). */
export interface CellIds { readonly row: string; readonly col: string }
/** Cellule non vide (texte, remplissage ou ombrage) ; `fill` = remplissage (U32), `shade` = ombrage révélable (F8), null sans ;
 *  `spans` = segments du texte (C7b, R16), un segment sans attribut pour une cellule d'avant C7b. */
export interface TableCell {
  readonly row: string;
  readonly col: string;
  readonly text: string;
  readonly fill: string | null;
  readonly shade: string | null;
  readonly spans: readonly TextSpan[];
  /** personnalisation-3 (T9) : id d'asset de l'image de fond de la case ; absent : aucun. */
  readonly bg?: string;
  /** personnalisation-3 (suite OG32, DS1) : alignements ; absents : `left` et `top`. */
  readonly ha?: "center" | "right";
  readonly va?: "middle" | "bottom";
  /** personnalisation-3 (D16, DS4) : bordure de la case ; absente : trait du tableau. */
  readonly border?: TableBorder;
  /** personnalisation-3 (DS3) : case ombrée ouverte ; absent : fermée (Ombrer et Désombrer referment). */
  readonly open?: true;
  /** OH67 (T13) : marge gauche et haute du texte (unités de page) ; absente : TABLE_PADDING des deux côtés. */
  readonly inset?: CellInset;
}
/** OH67 (T13) : marge gauche et haute du texte d'une case, 0 à 64 ; droite et bas restent TABLE_PADDING. */
export interface CellInset { readonly left: number; readonly top: number }
export type HAlign = "left" | "center" | "right";
export type VAlign = "top" | "middle" | "bottom";
export type BorderStyle = "solid" | "dashed" | "dotted" | "none";
/** personnalisation-3 (D16, DS4) : `[couleur, épaisseur, style]`. */
export type TableBorder = readonly [color: string, width: number, style: BorderStyle];
/** personnalisation-3 (DS1) : une clé par commande ; `left` / `top` retirent ; `border` null retire ; `accept` [] retire. */
export type CellLook =
  | { readonly key: "ha"; readonly value: HAlign }
  | { readonly key: "va"; readonly value: VAlign }
  | { readonly key: "border"; readonly value: TableBorder | null }
  | { readonly key: "open"; readonly value: boolean }
  | { readonly key: "accept"; readonly value: readonly string[] }
  | { readonly key: "inset"; readonly value: CellInset | null };
/** C1 (DS1) : forme d'un `CellLook`, types seulement (clé connue, valeur du type de sa clé ; domaines non vérifiés).
 *  Seul contrôle de forme : l'adaptateur Wasm le fait avant l'appel (le cœur lit des types primitifs, les domaines restent
 *  à `check` de `table_look.rs`) ; la fausse liaison y ajoute ces domaines (`checkedLook`). */
export function isCellLookShape(l: unknown): l is CellLook {
  if (typeof l !== "object" || l === null) return false;
  const { key, value: v } = l as { key?: unknown; value?: unknown };
  switch (key) {
    case "ha":
    case "va":
      return typeof v === "string";
    case "border":
      return v === null || (Array.isArray(v) && v.length === 3 && typeof v[0] === "string" && typeof v[1] === "number" && typeof v[2] === "string");
    case "open":
      return typeof v === "boolean";
    case "accept":
      return Array.isArray(v) && v.every((x) => typeof x === "string");
    case "inset":
      return v === null || (typeof v === "object" && typeof (v as { left?: unknown }).left === "number" && typeof (v as { top?: unknown }).top === "number");
    default:
      return false;
  }
}
/** Zone fusionnée (F29) : ancre par ids, étendue en rangs, après la règle F2 du cœur. */
export interface TableMerge { readonly row: string; readonly col: string; readonly rows: number; readonly cols: number }
/** Tableau (T13) : boîte locale (0, 0)-(somme des largeurs, somme des hauteurs) ; cellules non vides dans l'ordre de lecture ;
 *  zones dans l'ordre de lecture de leurs ancres. */
export interface TableData {
  readonly color: string;
  readonly size: number;
  readonly cols: readonly TableCol[];
  readonly rows: readonly TableRow[];
  readonly cells: readonly TableCell[];
  readonly merges: readonly TableMerge[];
  /** personnalisation-3 (T7) : "shrink" seulement (absent = agrandir). */
  readonly fit?: "shrink";
  /** personnalisation-3 (T7) : en-tête (dessin : lot B) ; absent = faux. */
  readonly header?: boolean;
}

interface ElementBase {
  readonly id: string;
  readonly transform: Matrix;
  /** C3 (Z1) : chemin de groupes, extérieur d'abord ; absent sans groupe. */
  readonly group?: readonly string[];
  /** OG11 : aspect facultatif (absent = neutre). */
  readonly look?: Look;
  /** personnalisation-3 (D1) : case qui loge l'objet ; absent sans lien, si la case n'existe plus, et sur un tableau. */
  readonly cell?: CellLink;
}
export interface StrokeElement extends ElementBase { readonly kind: "stroke"; readonly style: StrokeStyle }
export interface ShapeElement extends ElementBase { readonly kind: "shape"; readonly style: StrokeStyle; readonly shape: ShapeData }
export interface TextElement extends ElementBase { readonly kind: "text"; readonly style: StrokeStyle; readonly text: TextData }
/** Image (U5) : boîte locale (0, 0)-(w, h), taille source en pixels. */
export interface ImageElement extends ElementBase { readonly kind: "image"; readonly image: ImageData }
/** Média (C14) : boîte locale (0, 0)-(w, h) ; mal formé : élément unknown, sourceKind "media". */
export interface MediaElement extends ElementBase { readonly kind: "media"; readonly media: MediaData }
/** Objet 3D (C15) : boîte locale (0, 0)-(w, h) ; mal formé : élément unknown, sourceKind "model3d". */
export interface Model3dElement extends ElementBase { readonly kind: "model3d"; readonly model3d: Model3dData }
/** Élément d'un kind inconnu (U3) : gardé, dessiné comme un cadre, boîte (0, 0)-(w, h). */
export interface UnknownElement extends ElementBase { readonly kind: "unknown"; readonly unknown: UnknownData }
/** Tableau (C10a) : coin en (0, 0) local, placé par transform. */
export interface TableElement extends ElementBase { readonly kind: "table"; readonly table: TableData }
/** Zone remplie au pot (C8, Q11, Q12) : couleur et boîte locale (0, 0)-(w, h) ; anneaux par `fillRings(id)` ; mal formé :
 *  élément unknown, sourceKind "fill". */
export interface FillData {
  readonly color: string;
  readonly w: number;
  readonly h: number;
  /** OG73 (D5) : ensemble de cases coloriées, un anneau par case ; absent pour tout autre `fill`. */
  readonly cells?: true;
}
export interface FillElement extends ElementBase { readonly kind: "fill"; readonly fill: FillData }
export type ElementView = StrokeElement | ShapeElement | TextElement | ImageElement | MediaElement | Model3dElement | TableElement | FillElement | UnknownElement;

/** Fond de page (U6, K6) : rect calculé par le cœur, calé sur la largeur de la page ; null si w ou h illisibles. */
export interface BackdropView {
  readonly asset: string;
  readonly kind: string;
  /** C12 (PF5) : indice de page à partir de 0 d'un fond `pdf-page` ; null absent ou illisible (entier ≥ 0 attendu). */
  readonly page: number | null;
  readonly w: number | null;
  readonly h: number | null;
  readonly fit: string;
  readonly rect: Bounds | null;
  /** C16 (O17) : empreinte de l'original Office d'un PDF converti ; null si absente ou non conforme (PDF seul, image). */
  readonly original: string | null;
}
export interface PageView {
  readonly id: string;
  readonly width: number;
  readonly height: number;
  readonly background: string;
  readonly backdrop: BackdropView | null;
  readonly grid: GridView | null;
  readonly mode: PageMode;
  /** OH13 (#9, C2) : clé absente quand la page n'a pas de rideau (le vrai et le faux cœur ne rendent jamais null). */
  readonly curtain?: CurtainView | null;
  /** OH13 (#9, C2) : clé absente quand la page n'a pas de projecteur. */
  readonly spotlight?: SpotlightView | null;
}

export interface Bounds { readonly x0: number; readonly y0: number; readonly x1: number; readonly y1: number }

export interface StrokeBuilderApi {
  /** `ahead` : triplets provisoires (points prédits) qui prolongent le contour rendu, jamais gardés (OF44). */
  push(points: Float32Array, ahead?: Float32Array): Float32Array;
  finish(): Float32Array;
  free(): void;
}

export interface CoreDocument {
  /** OG12 (n° 17) : cible d'accroche sous (x, y) monde à `tol` monde ; null sans cible. */
  bindTarget(page: string, x: number, y: number, tol: number): BindHit | null;
  pageIds(): string[];
  elementIds(page: string): string[];
  /** OE23 (Q7) : ids de `page` dont le champ `kind` brut vaut `kind`, dans l'ordre de la page, sans lire de vue ; page
   *  inconnue : []. Un élément de kind inconnu y figure sous son kind brut ; un élément mal formé y figure aussi, mais `element(id)` peut
   *  rendre `null` pour lui (image, trait, forme, texte) : confirmer chaque candidat par `element(id)`. */
  elementIdsOfKind(page: string, kind: string): readonly string[];
  /** Lève une Error dont le message dit la cause (page inconnue, dernière page, points invalides). */
  apply(cmd: Command): Change;
  element(id: string): ElementView | null;
  page(id: string): PageView | null;
  citedAssets(): AssetInfo[];
  asset(id: string): AssetInfo | null;
  /** C14 : assets cités dont la métadonnée porte un chemin lié non vide, triés par id. */
  linkedAssets(): LinkedAsset[];
  /** C14 (M30) : réécrit le chemin des assets déjà liés à un chemin différent (1 à 4 096 points de code), hors historique,
   *  version inchangée ; rend le nombre réécrit. */
  relinkAssets(links: readonly LinkedAsset[]): number;
  points(id: string): Float32Array | null;
  outline(id: string): Float32Array | null;
  /** C8 (Q12) : anneaux locaux d'un `fill`, `[n, x0, y0, …]` par anneau, extérieur d'abord ; null pour tout autre élément. */
  fillRings(id: string): Float32Array | null;
  /** C8 (Q18) : cellules du masque d'un clic du pot sur `page` à `tol` monde ; 0 sans mur (marque `data-zone-cells`). */
  zoneCells(page: string, tol: number): number;
  hitTest(page: string, x: number, y: number, tol: number): string | null;
  /** Bord d'un rectangle ou d'une ellipse sous (x, y) monde (C6a, DA2) : tol + demi-épaisseur à l'échelle de la forme ;
   *  faux pour tout autre élément ou un id inconnu. Rien n'est écrit. */
  edgeHit(id: string, x: number, y: number, tol: number): boolean;
  /** Gomme (OH51, H18) : `hitTest`, sauf qu'une forme remplissable sans fond ne compte que sur son trait (`edgeHit` à
   *  `edge` près) ; dans son intérieur, l'élément plein posé dessous. Rien n'est écrit. */
  hitTestSolid(page: string, x: number, y: number, tol: number, edge: number): string | null;
  hitTestPath(page: string, path: Float32Array, radius: number): string[];
  idsInRect(page: string, rect: Bounds): string[];
  bounds(ids: readonly string[]): Bounds | null;
  undo(): Change;
  redo(): Change;
  canUndo(): boolean;
  canRedo(): boolean;
  version(): number;
  save(now: string, appVersion: string): Uint8Array;
  saveParts(now: string, appVersion: string): readonly [Uint8Array, Uint8Array];
  /** OG23 : `constant` (`variability: "constant"`) : encre vive à épaisseur constante, comme le contour final. */
  newStrokeBuilder(style: StrokeStyle, constant?: boolean): StrokeBuilderApi;
  free(): void;
  /** Point aimanté de la page (G6) ; null sans grille, magnétisme coupé, aucun niveau qui accroche ou page inconnue. */
  snapPoint(page: string, x: number, y: number): readonly [number, number] | null;
  /** OG69 (G5) : boîte d'accroche (G7) : boîte géométrique d'une forme, sans l'épaisseur du trait ; null sans élément. */
  snapBox(ids: readonly string[]): Bounds | null;
  /** Déplacement aimanté depuis le déplacement brut (G7) ; brut sans grille, sans magnétisme ou sans élément. */
  snapDelta(page: string, ids: readonly string[], dx: number, dy: number): readonly [number, number];
  /** Lignes visibles de la grille dans `rect` (monde), familles sous `minStep` et points sous `minDotStep` sautés (G9). */
  gridLines(page: string, rect: Bounds, minStep: number, minDotStep: number): GridLines | null;
  /** Lignes d'une grille non enregistrée sur la page (C9 éditeur, DAE1) : même calcul que gridLines ; null si la page est
   *  inconnue ou la grille invisible. Rien n'est écrit. */
  gridLinesOf(page: string, grid: GridView, rect: Bounds, minStep: number, minDotStep: number): GridLines | null;
  /** C3 (Z5) : document neuf d'une page qui porte une recopie des éléments `ids` de `page` (ids neufs, aucune étape). */
  extract(page: string, ids: readonly string[]): CoreDocument;
  /** C3 : éléments de la première page de `src` en haut de `page`, translatés ; une étape ; source vide : aucune. */
  insertFragment(src: CoreDocument, page: string, dx: number, dy: number): Change;
  /** C3 : pages de `src` recopiées à la suite de `after` ; une étape. */
  insertPages(src: CoreDocument, after: string): Change;
  /** C3 (Z6) : `.rbitem` sans asset (ZIP du cœur). */
  saveFragment(now: string, appVersion: string, name: string): Uint8Array;
  /** C3 (Z6) : manifeste et `document.ybin` d'un fragment, pour le conteneur avec assets. */
  saveFragmentParts(now: string, appVersion: string, name: string): readonly [Uint8Array, Uint8Array];
  /** C4 (D2) : `.rbitem` de grille (une page, sans élément) sans asset. */
  saveGrid(now: string, appVersion: string, name: string): Uint8Array;
  saveGridParts(now: string, appVersion: string, name: string): readonly [Uint8Array, Uint8Array];
  /** OH15 (DA-2) : listes de noms du tableau, dans l'ordre du document ; aucune : []. */
  nameLists(): readonly NameList[];
}

export interface CoreFactory {
  blank(mode?: PageLayout): CoreDocument;
  /** C12 (PF6) : une page par taille, fond `pdf-page` d'indice i, asset cité ; aucune étape (D37). Lève le message
   *  BadAsset, puis BadImage (0 ou plus de PDF_MAX_PAGES pages, taille non finie ou ≤ 0). C16 (O17) : `original`
   *  (fichier Office converti) cité par chaque fond (`backdrop.original`), contrôlé comme l'asset. */
  fromPdfPages(asset: AssetRef, sizes: readonly PdfPageSize[], original?: AssetRef): CoreDocument;
  /** Lève une Error lisible si le fichier n'est pas un .roomboard, est plus récent, ou est corrompu. */
  load(bytes: Uint8Array): CoreDocument;
  loadParts(manifest: Uint8Array, ybin: Uint8Array): CoreDocument;
  version(): string;
  /** C3 : lit un `.rbitem` sans asset ; un document est refusé (message du cœur). */
  loadFragment(bytes: Uint8Array): CoreDocument;
  loadFragmentParts(manifest: Uint8Array, ybin: Uint8Array): CoreDocument;
  /** C4 : grille en ressource ; un autre type : `wrongKindMessage`. */
  loadGrid(bytes: Uint8Array): CoreDocument;
  loadGridParts(manifest: Uint8Array, ybin: Uint8Array): CoreDocument;
  /** C4 : type d'un manifeste ; format, version ou `kind` inconnus : erreur du cœur. */
  manifestKind(manifest: Uint8Array): ContainerKind;
  /** C4 : type d'un conteneur entier (repli sans le module des formats). */
  containerKind(bytes: Uint8Array): ContainerKind;
}

/** Message de BadMedia du cœur (C14), repris à l'identique par la fausse liaison. */
export const BAD_MEDIA_MESSAGE =
  "média invalide (vidéo ou son, boîte finie > 0, durée finie ≥ 0, début ≥ 0 avant la fin, fin dans la durée, volume de 0 à 1, chemin lié de 1 à 4 096 caractères attendus)";
/** Longueur maximale d'un chemin lié, en points de code (`MAX_LINK_CHARS` du cœur). */
export const MAX_LINK_CHARS = 4096;
/** OG73 (D4) : nombre d'anneaux au plus d'un ensemble de cases (`MAX_CELLS` du cœur, `fill_element.rs`). */
export const MAX_CELLS = 16_384;
/** Genre de l'élément média (`MEDIA_KIND` du cœur, C14). */
export const MEDIA_KIND = "media";
/** Genre de l'élément objet 3D (`MODEL3D_KIND` du cœur, C15). */
export const MODEL3D_KIND = "model3d";
export const MODEL3D_FORMATS: readonly Model3dFormat[] = ["glb", "gltf", "obj", "stl", "ply"];
/** Caméra par défaut d'un objet 3D (`DEFAULT_YAW`, `DEFAULT_PITCH` du cœur) : 30° et 20°, en radians. */
export const DEFAULT_MODEL3D_YAW = Math.PI / 6;
export const DEFAULT_MODEL3D_PITCH = Math.PI / 9;
/** |pitch| ≤ 85° (`PITCH_LIMIT` du cœur). */
export const MODEL3D_PITCH_LIMIT = (85 * Math.PI) / 180;
/** Fichiers liés d'un objet 3D au plus (`MAX_FILES` du cœur). */
export const MAX_MODEL3D_FILES = 256;
/** Longueur maximale du chemin d'un fichier lié, en points de code (`MAX_PATH_CHARS` du cœur). */
export const MAX_MODEL3D_PATH = 1024;
/** Type de l'instantané d'un objet 3D. */
export const SNAPSHOT_MIME = "image/png";
/** Message de BadModel3d du cœur (C15), repris à l'identique par la fausse liaison. */
export const BAD_MODEL3D_MESSAGE =
  "modèle 3D invalide (format glb, gltf, obj, stl ou ply, boîte finie > 0, pitch de −85° à 85°, yaw dans ]−180°, 180°], 256 fichiers liés au plus, chemins de 1 à 1 024 caractères normalisés et uniques attendus)";
export const NO_CHANGE: Change = { pages: [], ids: [], removed: [], full: false, version: 0 };
export const DEFAULT_ASSET_MIME = "application/octet-stream";
export const UNKNOWN_BOX = 100;
export const PAGE_WIDTH = 1920;
export const PAGE_HEIGHT = 1080;
/** C12 (PF5) : genre du fond d'une page venue d'un PDF (`PDF_PAGE_KIND` du cœur). */
export const PDF_PAGE_KIND = "pdf-page";
/** C12 (PF7, U26) : pages importées d'un PDF au plus (`PDF_MAX_PAGES` du cœur). */
export const PDF_MAX_PAGES = 500;
/** C12 (PF6) : taille d'une page PDF en points, après /Rotate et CropBox (viewport de pdf.js à l'échelle 1). */
export interface PdfPageSize {
  readonly w: number;
  readonly h: number;
}
/** Fond d'une page neuve, et « Aucune » du pot sur le fond (`DEFAULT_BACKGROUND` de `element.rs`). */
export const DEFAULT_BACKGROUND = "#ffffff";
/** Plafond des lignes et des colonnes d'un tableau (BadTable). */
export const TABLE_MAX_LINES = 64;
/** Défauts d'un tableau lu sans couleur ou sans taille lisible (T2). */
export const DEFAULT_TABLE_COLOR = "#000000";
export const DEFAULT_TABLE_SIZE = 36;
/** Messages C3 du cœur (G10), repris à l'identique par la fausse liaison. */
export const BAD_GROUP_MESSAGE = "groupe invalide (au moins deux éléments ou groupes d'une même page, ids connus attendus)";
/** Message de `BadTable` du cœur, repris par la fausse liaison et par l'adaptateur Wasm (forme d'un `CellLook`, C1). */
export const TABLE_MESSAGE =
  "tableau invalide (1 à 64 lignes et colonnes, tailles finies > 0, couleur valide, ligne ou colonne existante, au moins une ligne et une colonne attendues)";

/** C5 (I5) : message de `BadImageParams` du cœur, repris par la fausse liaison. */
export const BAD_IMAGE_PARAMS_MESSAGE =
  "réglages d'image invalides (image lisible, rognage entier dans l'image, quarts de tour 0 à 3, luminosité et contraste entiers de -100 à 100, couleur #rrggbb, tolérance et plume entières de 0 à 100 attendus)";
export const NOT_A_DOCUMENT_MESSAGE = "ce fichier est un élément RoomBoard (.rbitem) : déposez-le ou importez-le sur une page";
export const NOT_A_FRAGMENT_MESSAGE = "ce fichier est un tableau RoomBoard (.roomboard), pas un élément : ouvrez-le ou insérez ses pages";
/** C4 (D3) : type d'un conteneur RoomBoard ; `kind` absent = document (U8). */
export type ContainerKind = "document" | "fragment" | "grid";
export const IS_A_GRID_MESSAGE = "ce fichier est une grille RoomBoard : déposez-la sur une page";
/** Message du mauvais type, choisi sur ce que le fichier est (même règle que `FormatError::WrongKind`). */
export const wrongKindMessage = (found: ContainerKind): string =>
  found === "grid" ? IS_A_GRID_MESSAGE : found === "fragment" ? NOT_A_DOCUMENT_MESSAGE : NOT_A_FRAGMENT_MESSAGE;
/** D26 : un `.rbpack` ouvert comme document ou objet (même texte que le cœur, `FormatError::UnknownKind` de « pack »). */
export const PACK_MESSAGE = "ce fichier est un paquet RoomBoard (.rbpack) : importez-le dans la bibliothèque";
export const unknownKindMessage = (kind: string): string =>
  kind === "pack" ? PACK_MESSAGE : `type de fichier RoomBoard inconnu (« ${kind} ») : pris en charge dans une prochaine version`;
/** Source d'une insertion venue de l'autre liaison (fausse ↔ Wasm) : jamais mêlées (DAZ2). */
export const MIXED_SOURCE_MESSAGE = "source d'une autre liaison : insertion impossible";

/** Attributs d'un segment (C7, T2-T3) ; absent = défaut : couleur et taille de l'élément, police du socle, faux. */
export interface TextAttrs {
  readonly bold?: true;
  readonly italic?: true;
  readonly underline?: true;
  readonly color?: string;
  readonly size?: number;
  readonly font?: string;
  /** OH46 (DA-1) : exposant ou indice, exclusifs ; absent = ligne normale. */
  readonly script?: "super" | "sub";
}
/** Patch de FormatText (T7) : clé absente = inchangée ; false ou null = retiré. */
export interface TextAttrsPatch {
  readonly bold?: boolean | null;
  readonly italic?: boolean | null;
  readonly underline?: boolean | null;
  readonly color?: string | null;
  readonly size?: number | null;
  readonly font?: string | null;
  readonly script?: "super" | "sub" | null;
}
export interface TextSpan { readonly text: string; readonly attrs: TextAttrs }

/** Types de grille dessinés et aimantés (U31) ; tout autre kind est gardé tel quel, ignoré (C4). */
export const GRID_KINDS = ["squares", "lines", "dots", "isometric", "music", "seyes"] as const;
export type GridKind = (typeof GRID_KINDS)[number];
/** OG73 (D28) : niveau « axes » du Repère, inconnu du cœur (gardé, ignoré) ; hors de GRID_KINDS. */
export const AXES_KIND = "axes";
export const MAX_GRID_LEVELS = 16;
/** Plafond des points d'un niveau et des lignes d'une famille (G9). */
export const MAX_GRID_DOTS = 65_536;
export const DEFAULT_GRID_COLOR = "#000000";
/** Épaisseur d'un niveau (E1), en pixels CSS d'écran : défaut, puis bornes de l'écriture. */
export const DEFAULT_GRID_LINE_WIDTH = 1;
export const MIN_GRID_LINE_WIDTH = 1;
export const MAX_GRID_LINE_WIDTH = 8;
/** Niveau de grille (U31) ; kind et line inconnus gardés tels quels (line inconnu dessiné plein). */
export interface GridLevel {
  readonly kind: string;
  readonly spacingX: number;
  readonly spacingY: number;
  readonly originX: number;
  readonly originY: number;
  readonly color: string;
  readonly line: string;
  /** Épaisseur en pixels CSS d'écran, 1 à 8 (E1) ; absente ou hors bornes à la lecture : 1. */
  readonly lineWidth: number;
  readonly snap: boolean;
  readonly visible: boolean;
}
export interface GridView {
  readonly visible: boolean;
  readonly snap: boolean;
  readonly above: boolean;
  readonly levels: readonly GridLevel[];
}
/** Grille demandée par SetGrid : même forme que la vue. */
export type GridInput = GridView;
/** Groupe de lignes en unités de page : segments x0, y0, x1, y1 et points x, y à la suite. */
export interface LevelLines {
  readonly color: string;
  readonly line: string;
  readonly alpha: number;
  /** Épaisseur du niveau, en pixels CSS d'écran (E1). */
  readonly lineWidth: number;
  readonly segments: readonly number[];
  readonly dots: readonly number[];
}
export interface GridLines {
  readonly above: boolean;
  readonly levels: readonly LevelLines[];
  /** OG69 (G3) : rangs dans `GridView.levels` des niveaux dont une famille est sautée, plus fine que le pas minimal ;
   *  absent : rien de sauté. */
  readonly skipped?: readonly number[];
}

/** OH15 (DA-1) : liste de noms du tableau (`meta.nameLists`) ; noms dans l'ordre, doublons gardés. Données d'élèves :
 *  jamais dans un message, un attribut `data-*` ou un journal. */
export interface NameList { readonly id: string; readonly title: string; readonly names: readonly string[] }
export const MAX_NAME_LISTS = 20;
export const MAX_NAMES = 200;
/** En points de code (`[...s].length`, comme `chars().count()` du cœur). */
export const MAX_NAME_CHARS = 80;
export const MAX_LIST_TITLE_CHARS = 60;
export const BAD_NAMES_MESSAGE =
  "listes de noms invalides (au plus 20 listes de 200 noms, noms non vides d'au plus 80 caractères sans saut de ligne, titres d'au plus 60 caractères, ids non vides et distincts)";
