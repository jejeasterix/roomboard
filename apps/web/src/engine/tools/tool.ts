/** Contrat des outils de geste (stylo, gomme ; sélection, formes, texte au lot 4) : aperçu sans écriture, une écriture au relâché (D38). */
import type { Bounds, CellLook, Change, Command, CoreDocument } from "../../core/api";
import type { MirrorAxis } from "../../core/arrange";
import type { Camera } from "../camera";
import type { A4Orientation, FrameShape } from "../frames";
import type { FadingInk } from "../fading-ink";
import type { CloseReason } from "../input/gesture";
import type { KeyLike } from "../input/keys";
import type { InputSample } from "../input/sampler";
import type { FormatAction, FormatState } from "../rich-edit";
import type { CellRef, NavMove, TableAction, TableCellState } from "../table-geom";
import type { SolidSpec } from "../maths/solids";
import type { RunItem } from "../straighten";
import type { EditOverlay } from "../render/overlay";
import type { LiveLayer } from "../render/renderer";

/** Ce qu'un outil voit du moteur. `run` ne lève jamais : null si le cœur refuse (message dans l'état du moteur). */
/** OH47 (#20, DA-4) : centre de rotation posé par l'enseignant (unités de page), avec sa page ; jamais enregistré. */
export interface RotationCenter { readonly page: string; readonly x: number; readonly y: number }

export interface ToolContext {
  readonly doc: CoreDocument;
  page(): string;
  camera(): Camera;
  run(cmd: Command): Change | null;
  /** OG41 (D5) : plusieurs commandes, une seule étape d'annulation (T37, `Engine.runAll`) ; null si la liste est vide ou
   *  si le cœur refuse. Le moteur le fournit ; la gomme l'exige (aucun repli en commandes séparées). */
  runAll?(cmds: readonly Command[]): Change | null;
  /** OJ85 (déc. 4) : gomme « objet entier », lue au début de chaque geste de la gomme ; absent : partie. */
  eraserWhole?(): boolean;
  /** OH16 : le même lot (`Engine.runAll`), dont une commande peut être une fonction des ids que la commande d'avant vient
   *  de créer (`Restack` de la forme qui remplace un trait). Membre à part : `runAll` reste un lot de `Command`. */
  runItems?(cmds: readonly RunItem[]): Change | null;
  /** OH16 (P3, D17) : le geste `pointerId` est guidé par un instrument (règle, compas) ; absent : jamais guidé. */
  guided?(pointerId: number): boolean;
  /** OI69 : l'asset est un élément web (page ou bloc de code) : le pot n'y remplit jamais de pixels ; absent : non. */
  isWebAsset?(asset: string): boolean;
  /** Maj tenue (CL4-12) ; absent = jamais tenue. */
  shift?(): boolean;
  /** Alt tenue (C9, G8) : aucun magnétisme ; absent = jamais tenue. */
  alt?(): boolean;
  /** Demande une image (outil à l'arrêt dont l'aperçu a changé : ensemble masqué vidé) ; absent = sans effet. */
  requestFrame?(): void;
  /** OG23 (T11) : pose une copie des éléments `ids` décalée de (dx, dy), `strip` retirant `dragCopy` des copies ; absent = sans effet. */
  duplicate?(ids: readonly string[], dx: number, dy: number, strip: boolean): boolean;
  /** L'outil a changé ce que publie l'état (cellule active du tableau) sans écrire ; absent = sans effet. */
  stateChanged?(): void;
  /** OG12 : Ctrl/Cmd tenu (inverse la liaison, n° 19) ; absent = jamais tenu. */
  ctrl?(): boolean;
  /** OG12 : réglage Liaison des flèches, vrai par défaut. */
  bindingEnabled?(): boolean;
  /** OG12 : type du pointeur du geste en cours (`touch`, `mouse`, `pen`). */
  pointerType?(): string;
  /** OG12 : entre dans Modifier les points pour la ligne ou la flèche `id` (n° 21). */
  editPoints?(id: string): void;
  /** OH12 (DA-3) : ce qui s'efface seul ; absent : le laser est inerte et le stylo écrit toujours. */
  fading?: FadingInk;
  /** OH12 : horloge des images (même base que `frame(now)`) ; absente : performance.now(). */
  now?(): number;
  /** OG71 (D5) : insère l'extrait `src` sur la page montrée, une étape, sans changer d'outil ni de sélection ; null si le
   *  cœur refuse (message dans l'état du moteur) ; absent : sans effet. */
  insert?(src: CoreDocument): Change | null;
  /** Ouvre le texte de `id` (double toucher ou double-clic de l'outil Sélection) : le texte lui-même (OG90) ou celui
   *  d'une forme (OG33). */
  editText?(id: string): void;
  /** OG33 : séance de texte de forme fermée. */
  labelDone?(id: string): void;
  /** OG73 : message court pour l'utilisateur (`#etat`), sans écrire ; absent = sans effet. */
  notice?(message: string): void;
  /** OG73 (D22) : pose la copie miroir de `ids` par rapport à `axis` (une étape, copie choisie) ; faux sans copie posée ;
   *  absent : sans effet. */
  reflect?(ids: readonly string[], axis: MirrorAxis): boolean;
  /** OH47 (#11) : centre de la vue montrée, unités de page ; absent (faux des tests) : l'outil se replie sur `CURSOR_HOME_PX`. */
  viewCenter?(): readonly [number, number];
  /** OH48 (#17) : largeur de la vue montrée, unités de page ; absent : sans borne. */
  viewWidth?(): number;
  /** OT70 : partie visible de la page, unités de page ; absent : sans borne. */
  viewRect?(): Bounds;
  /** OH47 (#24, #25, #27, DA-3) : tourne `ids` de `deg` degrés (sens horaire à l'écran) autour de `c`, une étape ; `keep` :
   *  pose une copie tournée et laisse l'original. Faux si rien n'est écrit ; absent : sans effet. */
  rotateAbout?(ids: readonly string[], deg: number, c: readonly [number, number], keep: boolean): boolean;
  /** OH47 (#27) : interrupteur « Garder la figure de départ » ; absent : éteint. */
  keepOriginal?(): boolean;
  /** OI68 (T4) : pose un cadre de forme `shape` à la boîte `rect` sur la page montrée, un lot d'annulation, sans
   *  vérifier le chevauchement (l'outil l'a fait) ; l'identifiant du cadre, ou null si le cœur refuse ; absent : sans effet. */
  addFrame?(shape: FrameShape, rect: Bounds): string | null;
  /** OI68 (T4, D19) : pose un cadre A4 au centre de la vue (à droite des cadres si le centre est pris), cadre choisi ;
   *  l'identifiant, ou null ; absent : sans effet. */
  placeA4?(o: A4Orientation): string | null;
  /** OH48 (#9) : la Sélection choisit `ids` (tout le groupe posé) ; absent : sans effet. */
  selectPosed?(ids: readonly string[]): void;
  /** OH49 (#3) : réglages du solide `id` lus sans attendre (index de la séance) ; null : pas un solide, ou fichier pas
   *  encore lu ; absent : jamais un solide. */
  solidOf?(id: string): SolidSpec | null;
  /** OH49 (#4) : pose le solide de la sorte choisie centré en `at` (unités de page), puis la Sélection le choisit ;
   *  absent : sans effet. */
  poseSolid?(at: readonly [number, number]): void;
  /** OK25 (D13, D16) : pose une zone quadrillée du modèle choisi, sur un rectangle (glisser) ou centrée sur un point
   *  (Entrée) ; tenue par la séance (image de repli et grille, une étape). */
  placeZone?(at: Bounds | readonly [number, number]): void;
}

/** Aperçu d'un outil : couche vive, éléments masqués de la scène, calque d'édition (CL4-1). */
export interface LivePart extends LiveLayer {
  readonly hidden: ReadonlySet<string>;
  readonly overlay?: EditOverlay;
}

/** Pourquoi le moteur fait quitter un outil. */
export type LeaveReason = "tool" | "page";

export interface GestureTool {
  begin(pointerId: number, samples: readonly InputSample[]): void;
  extend(pointerId: number, samples: readonly InputSample[], predicted: readonly InputSample[]): void;
  /** Une fois par image : pousse les points en attente, met l'aperçu à jour. */
  frame(): void;
  close(pointerId: number, how: CloseReason): void;
  live(): LivePart;
  active(): boolean;
  /** OG25 (A2) : agrandit le rayon du geste `pointerId` (px d'écran) ; jamais ne le réduit ; absent : sans effet. */
  resize?(pointerId: number, radiusPx: number): void;
  /** Outil quitté ou page changée : valide ou abandonne ce qui reste ouvert (texte : valide ; sélection : vide). */
  leave?(reason: LeaveReason): void;
  /** OG12 : survol souris ou stylet sans bouton, px de la scène ; absent : sans effet. */
  hover?(x: number, y: number): void;
}

/** Outil Pot (OG73, D14) : touches du curseur de case (flèches, Espace, Échap) ; vrai si la touche est prise. */
export interface FillTool extends GestureTool {
  key(e: KeyLike): boolean;
}

/** OT73 : `band` : cadre de sélection ; `object` : objets tenus par leur corps ; `other` : poignée, copie, marque du centre.
 *  `moved` : le glisser se voit ; `ids`, `from` (point d'appui) et `by` (déplacement) : unités de page. */
export interface SelectHold {
  readonly kind: "band" | "object" | "other";
  readonly moved: boolean;
  readonly ids: readonly string[];
  readonly from: readonly [number, number];
  readonly by: readonly [number, number];
}

/** Outil Sélection (D15) : la sélection survit aux gestes ; le moteur la lit (Suppr, état) et la vide. */
export interface SelectionTool extends GestureTool {
  selection(): readonly string[];
  setSelection(ids: readonly string[]): void;
  /** Retire les ids absents de la page montrée (après annuler, rétablir, suppression). */
  prune(): void;
  /** OT73 : ce que le doigt du geste en cours tient ; null : aucun geste de cet outil. */
  held?(): SelectHold | null;
  /** personnalisation-3 : loge la sélection dans la case sous son centre (out : la sort) ; false si rien à faire. */
  placeInCell?(out: boolean): boolean;
  /** OG73 (D23) : ouvre (vrai) ou ferme le mode Axe ; ouvrir est faux sans sélection ou sans ligne de grille. */
  mirrorMode?(on: boolean): boolean;
  /** OG73 : le mode Axe est ouvert. */
  mirroring?(): boolean;
  /** OG73 (D25) : touche du mode Axe (flèches, Maj, Entrée, Échap) ; vrai si prise. */
  mirrorKey?(e: KeyLike): boolean;
  /** OH47 (#20) : centre posé sur la page montrée, ou null. */
  center?(): RotationCenter | null;
  /** OH47 : pose ou retire le centre (menu de l'appui long, « Retirer le centre », moteur). */
  setCenter?(c: RotationCenter | null): void;
  /** OH47 (#22) : ouvre (vrai) ou ferme le mode centre ; ouvrir est faux sans sélection ; fermer est faux s'il est fermé. */
  centerMode?(on: boolean): boolean;
  /** OH47 : le mode centre est ouvert. */
  centering?(): boolean;
  /** OH49 (#5) : id du solide choisi seul quand l'appui en cours glisse son corps (ni poignée, ni copie) ; null sinon. */
  pressedSolid?(): string | null;
  /** OH47 (#22) : touche du mode centre (flèches, Entrée, Échap) ; vrai si prise. */
  centerKey?(e: KeyLike): boolean;
  /** OH47 (#16) : bulle de l'angle total au-dessus du cadre, cachée 1,5 s après le dernier appel. */
  showAngle?(): void;
}

/** Outil Tableau (C10a) : cellule active tenue par ids, retirée par prune quand elle disparaît (I1). */
export interface TableTool extends GestureTool {
  cell(): CellRef | null;
  /** OT57 : une case est en cours de saisie (une case seulement active : faux). */
  typing(): boolean;
  cellState(): TableCellState | null;
  act(a: TableAction): void;
  /** DS1 : une clé de case sur la plage, sinon la zone active ; une SetTableLook. */
  look(l: CellLook): void;
  fill(color: string | null): void;
  /** Suppr, saisie fermée : vide la cellule active ; false sans cellule active ou saisie ouverte. */
  clearCell(): boolean;
  /** Échap, saisie fermée (C10b, PC18) : retire la plage ; false sans plage ou saisie ouverte. */
  clearRange(): boolean;
  prune(): void;
  /** Tab, Maj+Tab, flèches au bord (DAC3) ; vrai si la touche est prise. */
  navigate(move: NavMove): boolean;
  /** OH48 (#15, DA-4) : saisie fermée et case active : flèches de case en case, Espace ouvre ou referme la case ombrée
   *  active ; vrai si la touche est prise (Espace sur une case non ombrée : faux, la vue se déplace). */
  key?(e: KeyLike): boolean;
  /** OH48 (#15) : la première case ombrée du tableau `id` (sinon la première) devient active, saisie fermée ; faux si
   *  `id` n'est pas un tableau. */
  activate?(id: string): boolean;
  compositionStart(): void;
  compositionEnd(): void;
  requestCommit(): void;
  /** OS4 (H2) : écrit la case ouverte sans fermer la saisie ; vrai si elle n'est pas dans le document (composition en
   *  cours, commande refusée). */
  checkpoint(): boolean;
  /** Barre de format (C7b, DAR4) : relayée à la zone si une cellule est ouverte, hors composition (R5). */
  format(a: FormatAction): void;
  formatState(): FormatState | null;
  /** La zone a changé sélection ou format : l'état du moteur est republié (R15). */
  formatChanged(): void;
}

/** OG71 : outil Tracé sur grille. Le moteur lui donne ses touches avant l'espace de déplacement (D31) et, tracé ouvert,
 *  Annuler retire son dernier sommet (D17). */
export interface TraceTool extends GestureTool {
  /** Touche du Tracé (flèches du curseur-nœud, Espace, Retour arrière, Entrée, Échap) ; vrai si prise. */
  key(e: KeyLike): boolean;
  /** Un tracé est ouvert : au moins un sommet posé, rien encore d'écrit. */
  drafting(): boolean;
  /** Retire le dernier sommet ; un seul : abandonne le tracé ; faux sans tracé. */
  removeLast(): boolean;
  /** Termine le tracé ouvert (Terminer, Échap) ; sans tracé : sans effet. */
  finish(): void;
  /** Montre le curseur-nœud (outil choisi par la touche 9, D30). */
  showCursor(): void;
}

/** OG73 (D32 à D35) : outil Point du Repère. Le moteur lui donne ses touches avant l'espace de déplacement. */
export interface PointTool extends GestureTool {
  /** Flèches (curseur-nœud), Entrée (pose), Maj+Entrée (origine), Échap (cache) ; vrai si la touche est prise. */
  key(e: KeyLike): boolean;
  /** Montre le curseur-nœud. */
  showCursor(): void;
}

/** OH47 (DA-2) : outil Polygone. Entrée pose la figure au centre de la vue (− et + : moteur, `polygonSidesKey`). */
export interface PolygonTool extends GestureTool {
  /** Entrée (pose au centre de la vue, sans répétition) ; vrai si prise. */
  key(e: KeyLike): boolean;
}

/** OH16 : outil Note ; Entrée pose une note au centre de la vue et ouvre l'écriture. */
export interface NoteTool extends GestureTool {
  /** Entrée (sans répétition) ; vrai si prise. */
  key(e: KeyLike): boolean;
}

/** OI68 (T4) : outil Cadre. Entrée pose un A4 portrait, Maj+Entrée un A4 paysage, au centre de la vue. */
export interface FrameTool extends GestureTool {
  /** Entrée ou Maj+Entrée ; vrai si prise. */
  key(e: KeyLike): boolean;
}

/** OH49 (#4) : outil Solides. Un toucher pose la sorte choisie (`ctx.poseSolid`) ; Entrée la pose au centre de la vue. */
export interface SolidsTool extends GestureTool {
  /** Entrée (pose au centre de la vue, sans répétition) ; vrai si prise. */
  key(e: KeyLike): boolean;
}

/** OK25 (D13) : outil Zone quadrillée. Glisser pose une zone au rectangle ; Entrée la pose au centre de la vue. */
export interface GridZoneTool extends GestureTool {
  /** Entrée (pose au centre de la vue, sans répétition) ; vrai si prise. */
  key(e: KeyLike): boolean;
}

/** OH48 (DA-1) : outil Maths, un pour les cinq sortes du lot C. Le moteur lui donne ses touches avant l'espace de
 *  déplacement ; `aim` reçoit la sélection lue au choix de l'outil (#30). */
export interface MathsTool extends GestureTool {
  /** Entrée (pose ou arrêt), flèches (curseur), Espace (si la sorte le veut), B (bond), Échap ; vrai si prise. */
  key(e: KeyLike): boolean;
  aim(ids: readonly string[]): void;
}

export const NO_LIVE: LivePart = { strokes: [], erasers: [], hidden: new Set<string>() };
