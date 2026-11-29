/** Contrat des outils de geste (stylo, gomme ; sélection, formes, texte au lot 4) : aperçu sans écriture, une écriture au relâché (D38). */
import type { CellLook, Change, Command, CoreDocument } from "../../core/api";
import type { MirrorAxis } from "../../core/arrange";
import type { Camera } from "../camera";
import type { FadingInk } from "../fading-ink";
import type { CloseReason } from "../input/gesture";
import type { KeyLike } from "../input/keys";
import type { InputSample } from "../input/sampler";
import type { FormatAction, FormatState } from "../rich-edit";
import type { CellRef, NavMove, TableAction, TableCellState } from "../table-geom";
import type { EditOverlay } from "../render/overlay";
import type { LiveLayer } from "../render/renderer";

/** Ce qu'un outil voit du moteur. `run` ne lève jamais : null si le cœur refuse (message dans l'état du moteur). */
export interface ToolContext {
  readonly doc: CoreDocument;
  page(): string;
  camera(): Camera;
  run(cmd: Command): Change | null;
  /** OG41 (D5) : plusieurs commandes, une seule étape d'annulation (T37, `Engine.runAll`) ; null si la liste est vide ou
   *  si le cœur refuse. Le moteur le fournit ; la gomme l'exige (aucun repli en commandes séparées). */
  runAll?(cmds: readonly Command[]): Change | null;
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
  /** OH46 M4 (#29) : rouvre la formule `id` (image posée par l'outil Formule) dans son éditeur. */
  editFormula?(id: string): void;
  /** OG33 : séance de texte de forme fermée. */
  labelDone?(id: string): void;
  /** OG73 : message court pour l'utilisateur (`#etat`), sans écrire ; absent = sans effet. */
  notice?(message: string): void;
  /** OG73 (D22) : pose la copie miroir de `ids` par rapport à `axis` (une étape, copie choisie) ; faux sans copie posée ;
   *  absent : sans effet. */
  reflect?(ids: readonly string[], axis: MirrorAxis): boolean;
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

/** Outil Sélection (D15) : la sélection survit aux gestes ; le moteur la lit (Suppr, état) et la vide. */
export interface SelectionTool extends GestureTool {
  selection(): readonly string[];
  setSelection(ids: readonly string[]): void;
  /** Retire les ids absents de la page montrée (après annuler, rétablir, suppression). */
  prune(): void;
  /** personnalisation-3 : loge la sélection dans la case sous son centre (out : la sort) ; false si rien à faire. */
  placeInCell?(out: boolean): boolean;
  /** OG73 (D23) : ouvre (vrai) ou ferme le mode Axe ; ouvrir est faux sans sélection ou sans ligne de grille. */
  mirrorMode?(on: boolean): boolean;
  /** OG73 : le mode Axe est ouvert. */
  mirroring?(): boolean;
  /** OG73 (D25) : touche du mode Axe (flèches, Maj, Entrée, Échap) ; vrai si prise. */
  mirrorKey?(e: KeyLike): boolean;
}

/** Outil Tableau (C10a) : cellule active tenue par ids, retirée par prune quand elle disparaît (I1). */
export interface TableTool extends GestureTool {
  cell(): CellRef | null;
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
  compositionStart(): void;
  compositionEnd(): void;
  requestCommit(): void;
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

export const NO_LIVE: LivePart = { strokes: [], erasers: [], hidden: new Set<string>() };
