import type { ArrangeHow } from "../../core/arrange";
import type { InstrumentKind } from "../../instruments/model";
/** Raccourcis d'annulation (D11) : Ctrl+Z, Ctrl+Y, Ctrl+Maj+Z ; Cmd sous macOS. Ctrl+G grouper, Ctrl+Maj+G dégrouper (C3, Z13). */
export interface KeyLike {
  readonly key: string;
  readonly code?: string;
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
  readonly shiftKey: boolean;
  readonly altKey: boolean;
  readonly isComposing: boolean;
  /** Touche déjà prise par un contrôle de l'interface (`preventDefault`) : le moteur ne la rejoue pas (T17). */
  readonly defaultPrevented?: boolean;
  /** OG73 (T21) : touche tenue (`KeyboardEvent.repeat`) ; Espace tenu sous le Pot ne rebascule pas la case. */
  readonly repeat?: boolean;
  readonly target: {
    readonly tagName?: string;
    readonly type?: string;
    readonly isContentEditable?: boolean;
    readonly getAttribute?: (name: string) => string | null;
    readonly closest?: (selector: string) => unknown;
  } | null;
}

export type KeyAction = "undo" | "redo" | "group" | "ungroup" | "select-all";

const EDITABLE = new Set(["INPUT", "TEXTAREA", "SELECT"]);

/** Cible d'édition (champ, zone éditable) : ses touches lui appartiennent. Un bouton n'en est pas une. */
const NON_TEXT_INPUTS = new Set(["range", "checkbox", "radio", "button", "submit", "reset", "color", "file", "image"]);
/** OS13 (U1-10) : la touche vient d'une boîte modale : le tableau caché ne doit rien en faire. */
export function inModal(target: unknown): boolean {
  const at = target as { closest?: (s: string) => unknown; matches?: (s: string) => boolean; ownerDocument?: { querySelector(s: string): unknown } } | null;
  if (at?.closest?.('[aria-modal="true"]') != null) return true;
  // Focus tombé sur la page (un bouton de la boîte vient de disparaître) : la boîte ouverte garde la touche.
  return at?.matches?.("body") === true && at.ownerDocument?.querySelector('[aria-modal="true"]') != null;
}

export const inEditable = (t: KeyLike["target"]): boolean => {
  if (t === null) return false;
  if (t.isContentEditable === true) return true;
  if (t.tagName === undefined) return false;
  const tag = t.tagName.toUpperCase();
  // Une réglette, une case ou un bouton gardent le focus après un réglage : ils n'attendent pas de saisie (cf. Excalidraw isWritableElement).
  if (tag === "INPUT" && t.type !== undefined && NON_TEXT_INPUTS.has(t.type.toLowerCase())) return false;
  return EDITABLE.has(tag);
};

const CONTROL_TAGS = new Set(["INPUT", "TEXTAREA", "SELECT", "BUTTON"]);
const CONTROL_ROLES = new Set(["button", "radio", "gridcell", "tab", "menuitem", "menuitemradio", "menuitemcheckbox", "slider", "option"]);
/** Contrôle de l'interface qui garde les flèches (bouton, champ de tout type, réglette, case de grille, onglet, menu,
 *  segment, option, zone éditable) ; la scène et le body n'en sont pas (OG23, T17). */
export const inControl = (t: KeyLike["target"]): boolean => {
  if (t === null) return false;
  if (t.isContentEditable === true) return true;
  if (t.tagName !== undefined && CONTROL_TAGS.has(t.tagName.toUpperCase())) return true;
  const role = t.getAttribute?.("role");
  return role !== null && role !== undefined && CONTROL_ROLES.has(role);
};

/** Barre d'espace sans Ctrl, Cmd ni Alt, hors champ de saisie et hors composition IME (D17 : espace + glisser). */
export function isPanKey(e: KeyLike): boolean {
  return e.key === " " && !e.ctrlKey && !e.metaKey && !e.altKey && !e.isComposing && !inEditable(e.target);
}

export type LinkDir = "up" | "down" | "left" | "right";
/** OG12 (n° 21) : Ctrl+Entrée (Cmd+Entrée sous macOS) entre dans « Modifier les points » ; hors champ, hors IME. */
export function lineEditKey(e: KeyLike): boolean {
  return e.key === "Enter" && (e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && !e.isComposing && !inEditable(e.target);
}
const LINK_KEYS: Readonly<Record<string, LinkDir>> = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" };
/** OG12 (n° 28, H2) : Alt+Maj+flèche crée un objet relié ; Ctrl+flèche reste au rangement (OG14). */
export function linkedKey(e: KeyLike): LinkDir | null {
  if (e.isComposing || !e.altKey || !e.shiftKey || e.ctrlKey || e.metaKey || inEditable(e.target)) return null;
  return Object.hasOwn(LINK_KEYS, e.key) ? LINK_KEYS[e.key]! : null;
}
/** OG33 (lot 2b, choix 10) : Alt+flèche seule va à l'objet relié dans cette direction ; Alt+Maj+flèche reste à `linkedKey`,
 *  hors champ, hors contrôle qui a le focus, hors IME. */
export function navKey(e: KeyLike): LinkDir | null {
  if (e.isComposing || !e.altKey || e.shiftKey || e.ctrlKey || e.metaKey || e.defaultPrevented === true || inEditable(e.target) || inControl(e.target)) return null;
  return Object.hasOwn(LINK_KEYS, e.key) ? LINK_KEYS[e.key]! : null;
}
/** OG12 (n° 19) : touche Ctrl ou Cmd seule (tenue pendant un glisser). */
export const isCtrlKey = (e: { readonly key: string }): boolean => e.key === "Control" || e.key === "Meta";

export function keyAction(e: KeyLike): KeyAction | null {
  // Composition IME : la touche appartient à l'IME (D14). Alt Gr = Ctrl+Alt sous Windows : un caractère, pas un raccourci.
  if (e.isComposing || e.altKey) return null;
  if (!(e.ctrlKey || e.metaKey)) return null;
  if (inEditable(e.target)) return null;
  const key = e.key.toLowerCase();
  if (key === "z") return e.shiftKey ? "redo" : "undo";
  if (key === "y" && !e.shiftKey) return "redo";
  if (key === "g") return e.shiftKey ? "ungroup" : "group";
  // OT33 (C6) : tout sélectionner ; hors champ (contrôlé plus haut), le navigateur ne surligne plus l'interface.
  if (key === "a" && !e.shiftKey) return "select-all";
  return null;
}

/** OG11 (DA-6) : raccourcis d'objet. Lot 1 : Ctrl+D (Dupliquer), pris au navigateur par preventDefault. */
export type ObjectKey = "duplicate" | "link" | "stroke-picker" | "fill-picker" | "help";
export function objectKey(e: KeyLike): ObjectKey | null {
  if (e.isComposing || e.altKey || inEditable(e.target)) return null;
  // T16 : S ouvre le sélecteur du Trait, G celui de l'Arrière-plan ; lettre seule, sans Ctrl, Cmd ni Maj.
  if (!e.ctrlKey && !e.metaKey && !e.shiftKey) {
    const k = e.key.toLowerCase();
    if (k === "s") return "stroke-picker";
    if (k === "g") return "fill-picker";
  }
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === "d") return "duplicate";
  // T18 (déc. 38, 39) : Ctrl+K (Cmd+K sous macOS) ouvre l'éditeur de lien ; Ctrl+Maj+K reste au navigateur.
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === "k") return "link";
  return null;
}

/** OG41 (D24) : Maj+F10 ou la touche Menu, hors saisie, sans Ctrl, Méta ni Alt : focus sur la barre de l'objet. */
export function objectMenuKey(e: KeyLike): boolean {
  if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing || inEditable(e.target)) return false;
  return e.key === "ContextMenu" || (e.key === "F10" && e.shiftKey);
}

export type CellKey = "place" | "unplace" | "fit" | "cell-image";
/** personnalisation-3 (H12) : Alt+Entrée loger, Alt+Maj+Entrée sortir, Alt+F agrandir / rétrécir, Alt+I fond de case ;
 *  par `code` (Alt change `key` sous macOS) ; hors champ, hors IME, sans Ctrl ni Cmd (Alt Gr = Ctrl+Alt refusé). */
export function cellKey(e: KeyLike): CellKey | null {
  if (!e.altKey || e.ctrlKey || e.metaKey || e.isComposing || inEditable(e.target)) return null;
  const code = e.code ?? "";
  if (code === "Enter" || e.key === "Enter") return e.shiftKey ? "unplace" : "place";
  if (e.shiftKey) return null;
  if (code === "KeyF") return "fit";
  if (code === "KeyI") return "cell-image";
  return null;
}

export type TableKey = "header-toggle" | "col-wider" | "col-narrower" | "row-taller" | "row-shorter" | "fit-content" | "ha-next" | "va-next" | "border-set" | "border-none" | "row-up" | "row-down" | "col-left" | "col-right" | "shade-open-toggle" | "sort-asc" | "sort-desc";
/** personnalisation-3 (H12) : touches de l'outil Tableau : Alt+→ ← largeur ± 8, Alt+↓ ↑ hauteur ± 8 (Ctrl+Alt+flèche est pris par le système : bureau, rotation d'écran ; Ctrl+flèche = ordre, Alt+Maj+flèche = objet relié, OG12) ; hors champ,
 *  hors IME, sans Ctrl, Cmd ni Maj (sauf Alt+Maj+C, Alt+Maj+M : alignements, D15). Le moteur la prend avec l'outil Tableau et une case active, et la page appelle preventDefault (Alt+← = page précédente). */
export function tableKey(e: KeyLike): TableKey | null {
  if (e.isComposing || inEditable(e.target)) return null;
  // D18 : Ctrl+Maj+flèches déplacent la ligne ou la colonne ; l'ordre des objets ne les prend qu'hors outil Tableau.
  if ((e.ctrlKey || e.metaKey) && e.shiftKey && !e.altKey) {
    if (e.key === "ArrowUp") return "row-up";
    if (e.key === "ArrowDown") return "row-down";
    if (e.key === "ArrowLeft") return "col-left";
    if (e.key === "ArrowRight") return "col-right";
    return null;
  }
  if (!e.altKey || e.ctrlKey || e.metaKey) return null;
  // D15 : Alt+Maj+C / Alt+Maj+M font tourner l'alignement horizontal / vertical (lus par `code` : Alt+Maj change `key`).
  if (e.shiftKey) {
    if (e.code === "KeyC") return "ha-next";
    if (e.code === "KeyM") return "va-next";
    if (e.code === "KeyB") return "border-none";
    if (e.code === "KeyT") return "sort-desc";
    return null;
  }
  if (e.code === "KeyE") return "header-toggle";
  if (e.code === "KeyO") return "shade-open-toggle";
  if (e.code === "KeyT") return "sort-asc";
  if (e.code === "KeyA") return "fit-content";
  if (e.code === "KeyB") return "border-set";
  if (e.key === "ArrowRight") return "col-wider";
  if (e.key === "ArrowLeft") return "col-narrower";
  if (e.key === "ArrowDown") return "row-taller";
  if (e.key === "ArrowUp") return "row-shorter";
  return null;
}

export type EditAction = "delete" | "escape";

/** Suppr / Retour arrière (supprimer la sélection, D12) et Échap (la vider), hors champ, hors composition, sans modificateur. */
export function editAction(e: KeyLike): EditAction | null {
  if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey || inEditable(e.target)) return null;
  if (e.key === "Delete" || e.key === "Backspace") return "delete";
  if (e.key === "Escape") return "escape";
  return null;
}

/** Entrée seule (validation d'un mode d'édition, C5 ; édition d'un texte, OG90) : hors champ, hors composition, ni déjà
 *  prise par un contrôle (`defaultPrevented`), ni sur un bouton (`<button>` ou `role="button"`), dont elle est l'activation. */
export function enterAction(e: KeyLike): boolean {
  if (e.key !== "Enter" || e.isComposing || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || e.defaultPrevented === true || inEditable(e.target)) return false;
  // OG33 : Entrée sur un contrôle (bouton, radio, case de grille) l'active ; elle n'ouvre rien (comme `nudgeKey`).
  // OG90 : ni une Entrée déjà prise par un contrôle (`defaultPrevented`, carte de la bibliothèque).
  // OI82 : ni sur un `summary` (« Plus de réglages » s'ouvre à Entrée), ni dans une boîte modale (éditeur d'activité ouvert).
  if (e.target?.tagName?.toUpperCase() === "SUMMARY") return false;
  if (inModal(e.target)) return false;
  return !inControl(e.target);
}

export type OrderKey = "up" | "down" | "front" | "back";

/** Ordre des objets (lot 2) : Ctrl/Cmd+↑ ↓ d'un rang, Ctrl/Cmd+Maj+↑ ↓ premier plan et arrière-plan ; hors champ, hors IME, Alt Gr refusé. */
export function orderKey(e: KeyLike): OrderKey | null {
  if (e.isComposing || e.altKey || inEditable(e.target) || !(e.ctrlKey || e.metaKey)) return null;
  if (e.key === "ArrowUp") return e.shiftKey ? "front" : "up";
  if (e.key === "ArrowDown") return e.shiftKey ? "back" : "down";
  return null;
}

export type ScrollKey = "up" | "down" | "screen-up" | "screen-down" | "top" | "bottom";

/** OG24 (ascenseur du portrait) : ↑ ↓ d'un cran, Maj+↑ ↓ d'un écran (PageUp/PageDown changent de page, DA9), Début et Fin ;
 *  sans Ctrl, Cmd ni Alt (Ctrl+↑ ↓ : ordre des objets), hors IME, hors champ et hors contrôle de formulaire (une réglette
 *  ou une liste focalisée garde ses flèches, Début et Fin). */
export function scrollKey(e: KeyLike): ScrollKey | null {
  if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey || inEditable(e.target)) return null;
  if (EDITABLE.has(e.target?.tagName?.toUpperCase() ?? "")) return null;
  if (e.key === "ArrowUp") return e.shiftKey ? "screen-up" : "up";
  if (e.key === "ArrowDown") return e.shiftKey ? "screen-down" : "down";
  if (e.shiftKey) return null;
  if (e.key === "Home") return "top";
  if (e.key === "End") return "bottom";
  return null;
}

export type PageKey = "prev" | "next" | "add" | "duplicate" | "sidebar-pages" | "sidebar-layers";

/** Raccourcis de page (DA9) : PageUp/PageDown, Ctrl+M (Ctrl aussi sous macOS), Ctrl/Cmd+Maj+D/P/L ; hors champ, hors IME, Alt Gr refusé. */
export function pageKey(e: KeyLike): PageKey | null {
  if (e.isComposing || e.altKey || inEditable(e.target)) return null;
  const mod = e.ctrlKey || e.metaKey;
  if (!mod && !e.shiftKey) {
    if (e.key === "PageUp") return "prev";
    if (e.key === "PageDown") return "next";
    return null;
  }
  const key = e.key.toLowerCase();
  if (e.ctrlKey && !e.metaKey && !e.shiftKey && key === "m") return "add";
  if (mod && e.shiftKey) {
    if (key === "d") return "duplicate";
    if (key === "p") return "sidebar-pages";
    if (key === "l") return "sidebar-layers";
  }
  return null;
}

export type AppShortcut = "backgrounds" | "palm-eraser" | "class-tools" | "present" | "page-clear";

/** personnalisation-1b (Q28) : raccourcis de l'application, écoutés par `App.tsx` (jamais par le moteur) : Ctrl+Maj+F
 *  (Cmd+Maj+F sous macOS) ouvre ou ferme la fenêtre des fonds ; OG25 : Ctrl+Maj+H (Cmd+Maj+H) coupe ou rallume la gomme
 *  automatique à la paume ; OH12 : Ctrl+Maj+O (Cmd+Maj+O) ouvre « Outils de classe », Ctrl+Maj+Entrée (Cmd+Maj+Entrée) présente ; hors champ de saisie, hors composition, jamais avec Alt. */
export function appShortcut(e: KeyLike): AppShortcut | null {
  if (e.isComposing || e.altKey || !e.shiftKey || !(e.ctrlKey || e.metaKey)) return null;
  if (inEditable(e.target)) return null;
  const key = e.key.toLowerCase();
  if (key === "f") return "backgrounds";
  if (key === "h") return "palm-eraser";
  // OH12 (#10, #27) : Ctrl/⌘+Maj+O ouvre la boîte « Outils de classe » ; Ctrl/⌘+Maj+Entrée lance la présentation.
  if (key === "o") return "class-tools";
  if (key === "enter") return "present";
  // OJ85 (déc. 9) : Ctrl/⌘+Maj+X efface la page (Ctrl+Maj+Suppr et ⌘⇧⌫ sont « Effacer les données de navigation »).
  if (key === "x") return "page-clear";
  return null;
}

/** OJ85 (déc. 9) : Maj+E choisit la Gomme et passe de « partie » à « objet entier » ; Maj seule (E seule reste à
 *  `toolKey`), hors IME et hors champ. */
export function eraserModeKey(e: KeyLike): boolean {
  if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey || !e.shiftKey || inEditable(e.target)) return false;
  return e.key.toLowerCase() === "e";
}

export type GridShortcut = "grid-toggle" | "grid" | "magnet";
/**
 * OG69 (G4, G5 ; HE5 levée) : Ctrl+' (Cmd+' sous macOS) bascule la grille, comme Excalidraw ; Ctrl+Maj+' ouvre le
 * Créateur ; Alt+G bascule l'aimant. L'apostrophe est lue par `key` (`code` `Quote` seulement sans caractère) ; avec Maj, elle donne « " »
 * en QWERTY et « 4 » sur la touche 4 de l'AZERTY. Alt+G est lu par `code` (Option+G donne « © » sous macOS). Hors champ
 * de saisie, hors composition.
 */
export function gridKey(e: KeyLike): GridShortcut | null {
  if (e.isComposing || inEditable(e.target)) return null;
  const ctrl = e.ctrlKey || e.metaKey;
  if (ctrl && !e.altKey) {
    // Par `key` d'abord (QWERTZ : l'apostrophe est Maj+# et reste « bascule ») ; `code` seulement sans caractère lisible.
    if (e.key === "'") return "grid-toggle";
    if (e.key === '"' || (e.shiftKey && e.code === "Digit4" && e.key === "4")) return "grid";
    if (e.code === "Quote" && e.key.length !== 1) return e.shiftKey ? "grid" : "grid-toggle";
    return null;
  }
  if (e.altKey && !ctrl && !e.shiftKey && (e.code === "KeyG" || e.key.toLowerCase() === "g")) return "magnet";
  return null;
}

/** OG23 (déc. 24) : avec Alt, la lettre est lue par `code` (Option+H donne « ˙ » sous macOS), sinon par `key` ; H, V, R
 *  sont à la même place en AZERTY, QWERTY et QWERTZ. Jamais avec Ctrl ni Cmd, hors champ de saisie (un bouton, un radio ou une case de grille focalisés ne bloquent pas : seules les flèches seules, `nudgeKey`, leur appartiennent), hors composition, ni si déjà traité. */
export function arrangeKey(e: KeyLike): ArrangeHow | null {
  if (e.isComposing || e.ctrlKey || e.metaKey || e.defaultPrevented === true || inEditable(e.target)) return null;
  const letter = e.altKey ? (e.code ?? "").replace(/^Key/, "").toLowerCase() : e.key.toLowerCase();
  if (e.altKey && e.shiftKey) {
    if (e.key === "ArrowLeft") return "align-left";
    if (e.key === "ArrowRight") return "align-right";
    if (e.key === "ArrowUp") return "align-top";
    if (e.key === "ArrowDown") return "align-bottom";
    if (letter === "h") return "align-center";
    if (letter === "v") return "align-middle";
    if (letter === "r") return "rotate-ccw";
    return null;
  }
  if (e.altKey) return letter === "h" ? "distribute-h" : letter === "v" ? "distribute-v" : null;
  if (e.shiftKey) return letter === "h" ? "flip-h" : letter === "v" ? "flip-v" : letter === "r" ? "rotate-cw" : null;
  return null;
}

/** OG33 (lot 2b, choix 6) : Alt+T tourne la sélection de 15° à droite, Alt+Maj+T de 15° à gauche ; lettre lue par `code`
 *  (Option+T donne « † » sous macOS) ; mêmes refus qu'`arrangeKey`. */
export function rotateKey(e: KeyLike): 15 | -15 | null {
  if (e.isComposing || e.ctrlKey || e.metaKey || !e.altKey || e.defaultPrevented === true || inEditable(e.target)) return null;
  return e.code === "KeyT" ? (e.shiftKey ? -15 : 15) : null;
}

/** Flèche seule : 1 px ; Maj : 5 px (Excalidraw) ; jamais avec Ctrl, Cmd ou Alt (Ctrl+flèches = Disposition d'OG4). */
export function nudgeKey(e: KeyLike): { dx: number; dy: number } | null {
  if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented === true || inEditable(e.target) || inControl(e.target)) return null;
  const s = e.shiftKey ? 5 : 1;
  if (e.key === "ArrowLeft") return { dx: -s, dy: 0 };
  if (e.key === "ArrowRight") return { dx: s, dy: 0 };
  if (e.key === "ArrowUp") return { dx: 0, dy: -s };
  if (e.key === "ArrowDown") return { dx: 0, dy: s };
  return null;
}

export type ToolKeyChoice = "select" | "rect" | "diamond" | "ellipse" | "arrow" | "line" | "pen" | "text" | "eraser" | "hand" | "trace" | "laser" | "polygon" | "frame" | "times-table";
/** Lot 2a (n° 35) : lettres et chiffres d'outil d'Excalidraw (Tools.tsx, MIT) non déjà pris (OH12 : K, le pointeur laser — Excalidraw : K —, sans chiffre) : S et G (sélecteurs de
 *  couleur) restent à OptionsPanel. Touche seule : ni Ctrl, Cmd, Alt ni Maj ; hors IME et hors champ. */
export const TOOL_KEYS: Readonly<Record<string, ToolKeyChoice>> = {
  v: "select", r: "rect", d: "diamond", o: "ellipse", a: "arrow", l: "line", p: "pen", t: "text", e: "eraser", h: "hand", k: "laser", w: "frame", f: "polygon", x: "times-table", // OI68 (D18) : W, le Cadre ; OH47 (#10, H1-1) : F, « Figure » ; OH48 (#10) : X, « × » ; libres : J Q U C N, S G, M B réservées
 
  "1": "select", "2": "rect", "3": "diamond", "4": "ellipse", "5": "arrow", "6": "line", "7": "pen", "8": "text", "9": "trace", "0": "eraser", // OG71 (D18) : 9 choisit le Tracé sur grille
};
export function toolKey(e: KeyLike): ToolKeyChoice | null {
  if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || inEditable(e.target)) return null;
  const k = e.key.toLowerCase();
  return Object.hasOwn(TOOL_KEYS, k) ? TOOL_KEYS[k]! : null;
}

/** OH45 (#29, H1-8) : lettres d'ouverture des instruments, seules (ni Ctrl, Cmd, Alt ni Maj), hors IME et hors champ ;
 *  libres dans TOOL_KEYS, les écoutes de la page et la coque ; M (mesure, C3) et B (M8) restent réservées. */
export const INSTRUMENT_OPEN_KEYS: Readonly<Record<string, InstrumentKind>> = Object.freeze({ j: "ruler", q: "set-square", u: "protractor", c: "compass" });
export function instrumentKey(e: KeyLike): InstrumentKind | null {
  if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || inEditable(e.target)) return null;
  const k = e.key.toLowerCase();
  return Object.hasOwn(INSTRUMENT_OPEN_KEYS, k) ? INSTRUMENT_OPEN_KEYS[k]! : null;
}

/** OH46 (#21) : la lettre N ouvre ou ferme la calculatrice ; seule, hors IME et hors champ (libre dans TOOL_KEYS). */
export const CALCULATOR_KEY = "n";
export function calculatorKey(e: KeyLike): boolean {
  if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || inEditable(e.target)) return false;
  return e.key.toLowerCase() === CALCULATOR_KEY;
}

/** OH16 : Maj+N choisit l'outil Note ; Maj seule (N seule reste à `calculatorKey`), hors IME et hors champ. */
const NOTE_KEY = "n";
export function noteKey(e: KeyLike): boolean {
  if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey || !e.shiftKey || inEditable(e.target)) return false;
  return e.key.toLowerCase() === NOTE_KEY;
}

export type TextShortcut = "recognize-text" | "source-cover";
/** OI77 (D11) : Alt+Maj+L lit le texte de l'image sélectionnée, sinon de la page. Lettre lue par `code` (Option+L donne un
 *  signe sous macOS) ; jamais avec Ctrl ni Cmd (AltGr), jamais en composition ni dans un champ de saisie. Alt+L (Loupe)
 *  reste à `coverKey`, qui refuse Maj. */
export function textKey(e: KeyLike): TextShortcut | null {
  if (e.isComposing || e.ctrlKey || e.metaKey || !e.altKey || !e.shiftKey || inEditable(e.target)) return null;
  if (e.code === "KeyL") return "recognize-text";
  return e.code === "KeyO" ? "source-cover" : null; // OI77 (D16) : Alt+Maj+O cache ou montre l'image d'origine
}

/** OH16 (S4) : Alt+Maj+F convertit en forme les traits choisis ; lettre lue par `code` (Option+Maj+F donne « Ï » sous
 *  macOS) ; jamais avec Ctrl ni Cmd (AltGr), jamais en composition ni dans un champ de saisie. Alt+F reste à `cellKey`,
 *  qui refuse Maj. */
export function toShapeKey(e: KeyLike): boolean {
  if (e.isComposing || e.ctrlKey || e.metaKey || !e.altKey || !e.shiftKey || inEditable(e.target)) return false;
  return e.code === "KeyF";
}

export type CoverShortcut = "curtain" | "spotlight" | "magnifier";
/** OH13 (#20, #21) : Alt+R rideau, Alt+P projecteur, Alt+L loupe, lettres lues par `code` (Option+lettre donne un signe
 *  sous macOS), sans Ctrl, Cmd ni Maj ; Ctrl+Maj+R (⌘+Maj+R) en plus, dans l'application seulement (`app`) : dans le
 *  navigateur elle recharge la page et reste au navigateur (même choix qu'OH12 pour F5). Hors champ, hors composition. */
export function coverKey(e: KeyLike, app: boolean): CoverShortcut | null {
  if (e.isComposing || inEditable(e.target)) return null;
  const ctrl = e.ctrlKey || e.metaKey;
  const code = e.code ?? "";
  if (e.altKey && !ctrl && !e.shiftKey) return code === "KeyR" ? "curtain" : code === "KeyP" ? "spotlight" : code === "KeyL" ? "magnifier" : null;
  if (app && ctrl && e.shiftKey && !e.altKey && (code === "KeyR" || e.key.toLowerCase() === "r")) return "curtain";
  return null;
}

/** OH17 (O18) : Alt+Maj+P lance la Photo, cadre sur la vue entière ; lettre lue par `code` (Option+Maj+P donne « ∏ » sous
 *  macOS) ; jamais avec Ctrl ni Cmd (AltGr), jamais en composition ni dans un champ. Alt+P reste au projecteur
 *  (`coverKey`, qui refuse Maj). */
export function photoKey(e: KeyLike): boolean {
  if (e.isComposing || e.ctrlKey || e.metaKey || !e.altKey || !e.shiftKey || inEditable(e.target)) return false;
  return e.code === "KeyP";
}

/** OJ61 (O19) : Alt+Maj+E lance l'enregistrement du tableau en vidéo, puis l'arrête ; lettre lue par `code` (Option+Maj+E
 *  donne « ´ » sous macOS) ; mêmes refus que `photoKey`. Alt+E reste à l'en-tête du tableau (`tableKey`, qui ne lit E sans Maj). */
export function recordKey(e: KeyLike): boolean {
  if (e.isComposing || e.ctrlKey || e.metaKey || !e.altKey || !e.shiftKey || inEditable(e.target)) return false;
  return e.code === "KeyE";
}
