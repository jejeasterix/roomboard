import { placeWithin } from "../app/table-picker";
import { TOOLBAR_PX, type ButtonSize, type Toolbar } from "../toolbar";

/**
 * Placement des îlots (design-l2, DA-L2-2) : pur, sans DOM, en px CSS entiers (L2-12 : jamais `translate(-50%)` ni
 * colonnes `1fr`). Les coins se posent en CSS (marges de 16 px) ; ce module décide la voie et la largeur maximale des
 * îlots centrés (L2-30), les bornes d'un îlot déplacé (L2-9, L2-11), le pas clavier (L2-10), la voie imposée par le
 * panneau des profils (L2-16) et la largeur des onglets (L2-30 c). `Island.tsx` mesure et appelle.
 */
export type Anchor = "top-start" | "top-center" | "top-end" | "bottom-start" | "bottom-center" | "side-start" | "side-end";
export interface Point { readonly x: number; readonly y: number }
export interface Box { readonly w: number; readonly h: number }
/** Rangée de l'ancre : largeur occupée à gauche (`start`) et à droite (`end`) par les groupes de coins, hauteur de la
 *  rangée des coins (`band`, 0 sans coin). En haut, `start` compte l'îlot des onglets à sa largeur minimale, puis
 *  `#etat` non vide et son écart (T11). `foot` : hauteur de la rangée du bas (0 ou absent sans coin), que la voie
 *  latérale laisse libre (personnalisation-1a). `aside` (OT74) : largeur des autres îlots latéraux non déplacés. */
export interface Corners { readonly start: number; readonly end: number; readonly band: number; readonly foot?: number; readonly above?: readonly Rect[]; readonly beside?: number; readonly aside?: number }
/** Rectangle d'un îlot, px de la case. `Corners.above` (voie latérale seulement, T16) : îlots de la rangée du haut posés
 *  hors des coins (l'îlot d'outils, sur la rangée ou descendu sur la voie suivante), que la voie passe dessous quand ils
 *  la surplombent. */
export interface Rect { readonly x: number; readonly y: number; readonly w: number; readonly h: number }
/** `maxHeight` : voie latérale seulement (`side-*`), hauteur disponible entre les rangées du haut et du bas. */
export interface Lane { readonly x: number; readonly y: number; readonly maxWidth: number; readonly maxHeight?: number }

/** Marge des coins et du bord (L2-12). */
export const EDGE = 16;
/** Écart entre deux îlots, et entre deux rangées. */
export const GAP = 8;
/** Largeur minimale de l'îlot des onglets (H8) ; OT35 (C8) : l'onglet actif, son titre court, sa croix et « + » y tiennent. */
export const TABS_MIN = 196;
/** Largeur du panneau des profils (`--rb-sheet-w` de rb.css, repli quand la variable est illisible). */
export const SHEET_W = 600;
/** Côté d'un bouton par taille (jetons --rb-btn-s|m|l de rb.css, D-DS3). */
export const BUTTON_PX: Readonly<Record<ButtonSize, number>> = Object.freeze({ s: 44, m: 48, l: 64 });

/** OT74 : mesures (px entiers) de la barre d'outils réglée à `btn` px par bouton ; 48 redonne « Moyens ». `scale` : texte. */
export interface BarMetrics { readonly btn: number; readonly icon: number; readonly gap: number; readonly scale: number }
export const barMetrics = (btn: number): BarMetrics => ({ btn, icon: 2 * Math.round(btn / 4), gap: Math.round(btn / 12), scale: btn / BUTTON_PX.m });

/** Places de la rangée du trait (couleurs, épaisseurs) et de la plus longue, celle du texte, séparateurs compris. */
const STROKE_ROW = 10;
const LONGEST_ROW = 18;
/** OT74 : épaisseur gardée pour la rangée de contexte d'une barre réglée à `px`, sur `length` px : celle du trait à la taille
 *  choisie, sur deux lignes s'il le faut, et au moins celle du texte à 44 px. Une rangée plus longue se resserre pour y tenir
 *  (`Island.tsx`). Constante d'un outil à l'autre : la page ne bouge pas. */
export function contextRowPx(px: number, length: number): number {
  const across = (btn: number, places: number): number => {
    const { gap } = barMetrics(btn);
    return Math.ceil(places / Math.max(1, Math.floor(length / (btn + gap)))) * (btn + gap) - gap + 2 * 4;
  };
  return Math.max(across(px, STROKE_ROW), across(TOOLBAR_PX.min, LONGEST_ROW));
}
/** OT74 : place offerte à une barre, px : le long de ses boutons, en travers (ses rangées), et longueur de sa rangée de
 *  contexte, comptée en travers ; `row` absente : rangée masquée (éditeur de profils ouvert). `vertical` : rangées en colonnes. */
export interface BarRoom { readonly along: number; readonly across: number; readonly row?: number; readonly vertical?: boolean }
/** Élément d'une barre à ranger ; `wide` : compteur de pages et zone de dépôt, plus larges qu'un bouton ; liste (OT85) : éléments
 *  qui restent sur la même rangée, rangés un par un dans une colonne. */
type OneCell = "button" | "wide" | "separator";
export type BarCell = OneCell | readonly OneCell[];
/** Largeur d'un élément `wide`, en boutons (« 1 / 1 » : 1,7). */
const WIDE = 1.8;
/** Largeur tactile minimale de la poignée (`rb.css`, `any-pointer: coarse`), comptée partout. */
const GRIP_MIN = 48;
/** OT74 : épaisseur d'une barre réglée à `px`, ses éléments rangés comme le fait le navigateur (`flex-wrap`). */
function barAcross(px: number, cells: readonly BarCell[], room: BarRoom): number {
  const { icon, gap } = barMetrics(px);
  const inner = room.along - 2 * 4 - Math.max(GRIP_MIN, icon) - px - 2 * gap;
  if (inner < px) return Infinity;
  let used = 0;
  let line = 0;
  let across = 2 * 4 - gap;
  const width = (c: OneCell): number => (c === "separator" ? 1 + 2 * gap : c === "wide" && room.vertical !== true ? WIDE * px : px);
  for (const c of room.vertical === true ? cells.flat() : cells) {
    const w = c instanceof Array ? c.reduce((n, one) => n + gap + width(one), -gap) : width(c as OneCell);
    if (used > 0 && used + gap + w > inner) {
      across += line + gap;
      used = line = 0;
    }
    used += (used > 0 ? gap : 0) + w;
    line = Math.max(line, c === "wide" && room.vertical === true ? WIDE * px : px);
  }
  return across + Math.max(line, px) + gap;
}
/** OT74 (25/12) : taille montrée d'une barre réglée à `want` px : `want` si ses rangées, et sa rangée de contexte, tiennent
 *  dans `room`, sinon la plus grande qui tient, par pas de 4 px, 44 au moins. Calculée, jamais mesurée : la taille ne peut
 *  pas osciller. Le réglage gagne sur le resserrement d'OT35 et d'OT37 (`compactOf`) ; il ne cède que là. */
export function fitBarPx(want: number, cells: readonly BarCell[], room: BarRoom): number {
  const fits = (px: number): boolean => barAcross(px, cells, room) + (room.row === undefined ? 0 : GAP + contextRowPx(px, room.row)) <= room.across;
  let px = want;
  while (px > TOOLBAR_PX.min && !fits(px)) px = Math.max(TOOLBAR_PX.min, px - TOOLBAR_PX.step);
  return px;
}

/** L2-5 : ancre d'une barre `floating` par rôle ; rôle inconnu : haut-droite après `panels` (H11). */
export const ISLAND_ANCHORS: Readonly<Record<string, Anchor>> = Object.freeze({
  menu: "top-start",
  tools: "top-center",
  panels: "top-end",
  history: "bottom-start",
  pages: "side-start",
});
/** personnalisation-1a : seuls ces rôles se déplacent et se replient (poignée, Replier, clavier, appareil) et ne se
 *  posent pas dans un coin. */
export const MOVABLE_ROLES: ReadonlySet<string> = new Set(["tools", "pages"]);
/** OI61 D12 : orientation d'une barre de boutons ; D10 : portée d'aimantation (px) et bords aimantés. */
export type Orient = "h" | "v";
export interface SnapEdges { readonly x: "start" | "end" | null; readonly y: "start" | "end" | null }
export const SNAP_REACH = 24;
const CENTERED: ReadonlySet<Anchor> = new Set<Anchor>(["top-center", "bottom-center"]);
const KEY_STEP: Readonly<Record<string, readonly [number, number]>> = Object.freeze({
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
});
const STEP = 16;
const BIG_STEP = 64;

/** Ancre par défaut d'un rôle ; rôle inconnu : haut-droite. */
const roleAnchor = (role: string): Anchor => (Object.hasOwn(ISLAND_ANCHORS, role) ? ISLAND_ANCHORS[role]! : "top-end");

/** Ancre d'une barre flottante : celle du profil (`bar.anchor`), sinon celle de son rôle. Lecture tolérante : une barre
 *  mobile (`MOVABLE_ROLES`) ne se pose pas dans un coin (elle recouvrirait le menu, les panneaux ou l'historique) ; une
 *  ancre de coin lue dans un profil se replie vers l'ancre centrée de la même rangée, sans réécrire le profil. */
export function anchorOf(bar: Toolbar): Anchor {
  const a = bar.anchor ?? roleAnchor(bar.role);
  if (!MOVABLE_ROLES.has(bar.role)) return a;
  if (a === "top-start" || a === "top-end") return "top-center";
  return a === "bottom-start" ? "bottom-center" : a;
}

/** OI61 D3 : les bandes du profil deviennent des îlots posés à leur bord (table, pas d'aiguillage sur l'identifiant). */
const BAND_START: Readonly<Partial<Record<Toolbar["dock"], { readonly anchor: Anchor; readonly orient: Orient }>>> = {
  top: { anchor: "top-center", orient: "h" },
  bottom: { anchor: "bottom-center", orient: "h" },
  left: { anchor: "side-start", orient: "v" },
  right: { anchor: "side-end", orient: "v" },
};

/** OI61 D3 : place de départ d'une barre, bandes comprises (`dock`) : ancre et orientation. */
export function startOf(bar: Toolbar): { readonly anchor: Anchor; readonly orient: Orient } {
  const band = BAND_START[bar.dock];
  if (band) return band;
  const anchor = anchorOf(bar);
  return { anchor, orient: anchor.startsWith("side-") ? "v" : "h" };
}

const snapAxis = (p: number, len: number, total: number, reach: number): { readonly v: number; readonly edge: "start" | "end" | null } => {
  const lo = p - EDGE;
  if (lo >= -reach && lo <= reach) return { v: EDGE, edge: "start" };
  const hi = total - EDGE - (p + len);
  if (hi >= -reach && hi <= reach) return { v: total - EDGE - len, edge: "end" };
  return { v: p, edge: null };
};

/** OI61 D10 : aimante chaque axe seul sur la marge de 16 px à moins de `reach` ; sinon inchangé. */
export function snapIsland(p: Point, size: Box, area: Box, reach: number = SNAP_REACH): { readonly at: Point; readonly edges: SnapEdges } {
  const x = snapAxis(p.x, size.w, area.w, reach);
  const y = snapAxis(p.y, size.h, area.h, reach);
  return { at: { x: x.v, y: y.v }, edges: { x: x.edge, y: y.edge } };
}

/** OI61 D10 × D12 : une bascule change la taille ; chaque axe aimanté au lâcher (`edges`) est reposé sur la ligne de
 *  marge avec la nouvelle taille (`size`), l'autre axe garde sa valeur. */
export function stickTo(p: Point, edges: SnapEdges, size: Box, area: Box): Point {
  const axis = (v: number, e: SnapEdges["x"], len: number, total: number): number => (e === "start" ? EDGE : e === "end" ? total - EDGE - len : v);
  return { x: axis(p.x, edges.x, size.w, area.w), y: axis(p.y, edges.y, size.h, area.h) };
}

/** OI61 D12 : bord gauche ou droit seul → vertical ; haut ou bas seul → horizontal ; coin ou libre → inchangé. */
export function orientAfterDrop(cur: Orient, edges: SnapEdges): Orient {
  if (edges.x !== null && edges.y === null) return "v";
  if (edges.y !== null && edges.x === null) return "h";
  return cur;
}

/** Corners de la voie latérale pour l'îlot de rôle `role` : `above` reçoit l'îlot d'outils posé (`tools`), sauf pour
 *  l'îlot d'outils lui-même, qui ne se surplombe pas (sinon il se repousse sous lui-même, passe après passe). */
export function sideCorners(base: Corners, role: string, tools: Rect | null): Corners {
  return { ...base, above: role === "tools" || tools === null ? [] : [tools] };
}

export function isCentered(anchor: Anchor): boolean {
  return CENTERED.has(anchor);
}

const isTop = (anchor: Anchor): boolean => anchor.startsWith("top");

/**
 * Voie d'un îlot (L2-30). Centré : sur la rangée de ses coins si la place centrée et symétrique entre les groupes de
 * coins le contient entier (largeur maximale = cette place), puis (OG19) si la place entre les groupes le contient,
 * centré dans celle-ci ; sinon dans la voie suivante, sous la rangée du haut ou
 * au-dessus de la rangée du bas, toute la largeur moins 2 × 16. Coin : sa position de coin, largeur moins 2 × 16.
 */
export function laneOf(anchor: Anchor, size: Box, area: Box, corners: Corners): Lane {
  const full = Math.max(0, area.w - 2 * EDGE);
  const top = isTop(anchor);
  if (isCentered(anchor)) {
    const y0 = Math.max(0, top ? EDGE : area.h - EDGE - size.h);
    const sym = area.w - 2 * (EDGE + Math.max(corners.start, corners.end) + GAP);
    if (size.w <= sym) {
      const x = Math.round((area.w - size.w) / 2);
      return { x, y: nextLane(top, x, size, y0, corners.above ?? []), maxWidth: sym };
    }
    // OG19 (H0) : trop large pour la place symétrique, il reste sur la rangée s'il tient entre les groupes de coins,
    // centré dans cette place (décalé du centre de la fenêtre vers le groupe le plus étroit).
    const free = between(area, corners);
    if (size.w <= free.w) {
      const x = free.x + Math.round((free.w - size.w) / 2);
      return { x, y: nextLane(top, x, size, y0, corners.above ?? []), maxWidth: free.w };
    }
    const w = Math.min(size.w, full);
    const y = top ? EDGE + corners.band + GAP : area.h - EDGE - corners.band - GAP - size.h;
    const x = Math.round((area.w - w) / 2);
    return { x, y: nextLane(top, x, { w, h: size.h }, Math.max(0, Math.round(y)), corners.above ?? []), maxWidth: full };
  }
  const w = Math.min(size.w, full);
  if (anchor === "side-start" || anchor === "side-end") {
    const foot = corners.foot ?? 0;
    const beside = corners.beside ?? 0;
    const x = Math.round(anchor === "side-end" ? area.w - EDGE - w - beside : EDGE + beside);
    const y = belowAbove(x, w, EDGE + (corners.band > 0 ? corners.band + GAP : 0), corners.above ?? []);
    return { x, y, maxWidth: full, maxHeight: Math.max(0, Math.floor(area.h - EDGE - (foot > 0 ? foot + GAP : 0) - y)) };
  }
  const x = anchor === "top-end" ? area.w - EDGE - w : EDGE;
  return { x: Math.round(x), y: Math.max(0, Math.round(top ? EDGE : area.h - EDGE - size.h)), maxWidth: full };
}

/** OI61 D16 : voie suivante d'un îlot centré quand un îlot de `above` occupe déjà la voie (même abscisse) : sous lui en
 *  haut, au-dessus de lui en bas. */
function nextLane(top: boolean, x: number, size: Box, y0: number, above: readonly Rect[]): number {
  let y = y0;
  const hit = (r: Rect): boolean => r.w > 0 && r.h > 0 && r.x < x + size.w && r.x + r.w > x && r.y < y + size.h && r.y + r.h > y;
  for (const r of [...above].sort((a, b) => (top ? a.y - b.y : b.y - a.y))) {
    if (!hit(r)) continue;
    y = top ? Math.ceil(r.y + r.h + GAP) : Math.max(0, Math.floor(r.y - GAP - size.h));
  }
  return y;
}

/** OG19 (H0) : place de la rangée entre les groupes de coins, écart compris de chaque côté. */
function between(area: Box, corners: Corners): { readonly x: number; readonly w: number } {
  const x = EDGE + corners.start + GAP;
  // OT35 : sans groupe à droite (rangée du bas), aucun écart à lui laisser.
  return { x, w: area.w - EDGE - (corners.end > 0 ? corners.end + GAP : 0) - x };
}

/** OG19 (H0) : un îlot centré se compacte (boutons d'un cran plus étroits, écarts de 2 px, `data-compact`) seulement si
 *  sa largeur naturelle ne tient pas sur sa rangée et que sa largeur compacte y tient ; sinon il garde sa taille, sur la
 *  rangée ou dans la voie suivante (L2-30), sauf si celle-ci ne suffit qu'à la largeur compacte (OT37). Coin, voie latérale : jamais. Un îlot déplacé suit la même règle. */
export function compactOf(anchor: Anchor, natural: Box, compact: Box, area: Box, corners: Corners): boolean {
  if (!isCentered(anchor) || compact.w >= natural.w) return false;
  // La place entre les coins contient toujours la place symétrique : c'est la largeur de la rangée.
  const row = between(area, corners).w;
  // OT37 : trop large même pour la voie suivante (960 px, un écran à 200 %) : serré plutôt que sur deux lignes.
  const full = Math.max(0, area.w - 2 * EDGE);
  return (natural.w > row && compact.w <= row) || (natural.w > full && compact.w <= full);
}

/** T16 : haut de la voie latérale (abscisses `x` à `x + w`), sous la rangée des coins (`y0`) puis sous chaque îlot de
 *  `above` qui la surplombe (il la croise en abscisse et son haut n'est pas plus bas que celui de la voie), avec l'écart ;
 *  arrondi au pixel supérieur. Un îlot posé plus bas que la voie ne la repousse pas (îlot déplacé : choix de l'utilisateur). */
function belowAbove(x: number, w: number, y0: number, above: readonly Rect[]): number {
  let y = y0;
  for (const r of [...above].sort((a, b) => a.y - b.y)) {
    if (r.w <= 0 || r.h <= 0 || r.x >= x + w || r.x + r.w <= x || r.y > y) continue;
    y = Math.max(y, Math.ceil(r.y + r.h + GAP));
  }
  return y;
}

/** Position affichée (L2-9, L2-11) : sans position enregistrée, celle de la voie ; sinon la position, l'îlot entier
 *  dans la case (`placeWithin`), arrondie ; jamais réécrite ici. */
export function placeIsland(anchor: Anchor, size: Box, area: Box, at: Point | null, corners: Corners): Point {
  if (at === null) {
    const l = laneOf(anchor, size, area, corners);
    return { x: l.x, y: l.y };
  }
  const w = Math.min(size.w, Math.max(0, area.w - 2 * EDGE));
  const p = placeWithin(at, { w, h: size.h }, area);
  return { x: Math.round(p.x), y: Math.round(p.y) };
}

/** Bruit flottant toléré sous le pixel entier (le navigateur pose les largeurs au 1/64 px). */
const PIXEL_EPS = 1e-3;

/** Netteté (T9) : marge de fin qui porte un texte de largeur `w` au pixel entier supérieur, pour que les icônes qui le
 *  suivent (Fermer après un titre d'onglet, Suivante après `#pages`) restent sur la grille de pixels à 1x et 2x.
 *  Toujours vers le haut : jamais de marge négative, le texte n'est pas rogné ; 0 si `w` est entier ou invalide. */
export function pixelPad(w: number): number {
  if (!Number.isFinite(w) || w <= 0) return 0;
  return Math.max(0, Math.ceil(w - PIXEL_EPS) - w);
}

/** L2-10 : flèches de 16 px, 64 avec Maj ; toute autre touche (Début compris, que l'appelant traite) : null. */
export function nudge(at: Point, key: string, big: boolean): Point | null {
  if (!Object.hasOwn(KEY_STEP, key)) return null;
  const [dx, dy] = KEY_STEP[key]!;
  const step = big ? BIG_STEP : STEP;
  return { x: at.x + dx * step, y: at.y + dy * step };
}

/** T22 : largeur du panneau d'options pour des boutons de `btn` px : 5 cibles, 4 écarts de 4, 2 marges de 12, et un
 *  intérieur de segments (2 marges de 4 en moins) multiple de 12, pour que 2 et 3 segments aient une largeur paire
 *  entière : chaque icône de 24 px tombe sur la grille de pixels à 1x et 2x. */
export function optionsWidth(btn: number): number {
  const inner = Math.ceil((5 * btn + 4 * 4 - 2 * 4) / 12) * 12;
  return inner + 2 * 4 + 2 * 12;
}

/** OI61 : hauteur sous laquelle le sélecteur de couleur deviendrait inutilisable : un îlot qui en laisserait moins est ignoré. */
export const PICKER_MIN_H = 240;

/** OI61 : bas libre (px fenêtre) du sélecteur de couleur posé en `x` sur `w` de large sous `top` : 8 px au-dessus du plus
 *  haut des îlots qu'il croiserait en descendant (îlots du bas, voie suivante), sinon 8 px au-dessus du bas de la fenêtre.
 *  Un îlot qui laisserait moins de `PICKER_MIN_H` (îlot déplacé près du haut) est ignoré : le sélecteur passe devant. */
export function pickerFloor(x: number, w: number, top: number, winH: number, islands: readonly Rect[]): number {
  return islands.reduce((floor, r) => {
    const crosses = r.y > top && r.x < x + w && r.x + r.w > x;
    const roomAbove = Math.round(r.y) - 8 - top;
    return crosses && roomAbove >= PICKER_MIN_H ? Math.min(floor, Math.round(r.y) - 8) : floor;
  }, winH - 8);
}

/** T33 : abscisse de l'éditeur de lien `box` (px de la zone) : décalée à 8 px à droite de chaque obstacle (panneau
 *  d'options, îlots) qu'il recouvrirait, bornée à `maxX` et à 8 px du bord gauche ; entière. */
export function placeLinkAvoiding(box: Rect, obstacles: readonly Rect[], maxX: number): number {
  let x = box.x;
  for (const o of [...obstacles].sort((a, b) => a.x - b.x)) {
    if (crosses({ x, y: box.y, w: box.w, h: box.h }, o)) x = o.x + o.w + GAP;
  }
  return Math.round(Math.max(8, Math.min(x, maxX)));
}

/** Rectangles (px de la fenêtre) non vides des éléments de `root` qui portent `selector`, lus à l'appel. */
export function visibleRects(root: ParentNode, selector: string): Rect[] {
  const out: Rect[] = [];
  for (const el of root.querySelectorAll(selector)) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) out.push({ x: r.left, y: r.top, w: r.width, h: r.height });
  }
  return out;
}
/** OG41 (D20) : barres flottantes (média, objet 3D) et panneaux passagers (Image, Aide, Bibliothèque, Grille) : obstacles de la barre d'objet. */
export const POPOVER_OBSTACLES = ".rb-media-bar, .rb-popover";

/** Rectangle décalé de (dx, dy). */
export const shift = (r: Rect, dx: number, dy: number): Rect => ({ x: r.x + dx, y: r.y + dy, w: r.w, h: r.h });

/** OG41 (D20) : écart entre la barre d'objet et ce qui entoure le cadre, et marge aux bords de la vue. */
export const OBJECT_BAR_GAP = 8;
export interface ObjectBarPlace { readonly left: number; readonly top: number; readonly side: "above" | "below" | "inside" }

export const crosses = (a: Rect, b: Rect): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** OG41 (D20, DA3) : place de la barre d'objet `bar` dans `area`, centrée sur le cadre `frame` de la sélection, à 8 px
 *  au-dessus de tout ce qui l'entoure (`keepOut` : poignées, « + », « Déplacer », badges, cibles comprises), sinon 8 px en
 *  dessous, sinon dans la vue, 8 px sous les zones gardées du haut du cadre. Chaque place évite les `obstacles` (îlots, panneau d'options, barre
 *  latérale) par `placeLinkAvoiding` ; une place qui en croise encore un est abandonnée pour la suivante (la dernière
 *  essayée est gardée). Bornée à 8 px des bords (`placeWithin`) ; px entiers. OH65 : `uncovered`, zone que la sélection
 *  occupait avant son dernier déplacement (ce qu'elle vient de découvrir) ; la première place qui ne la coupe pas, dans le
 *  même ordre, passe avant les autres. Si aucune ne l'évite, la règle ci-dessus joue seule. */
export function placeObjectBar(
  frame: Rect,
  bar: Box,
  area: Box,
  keepOut: readonly Rect[],
  obstacles: readonly Rect[],
  uncovered: Rect | null = null,
): ObjectBarPlace {
  const m = OBJECT_BAR_GAP;
  const around = [frame, ...keepOut];
  const top = Math.min(...around.map((r) => r.y));
  const bottom = Math.max(...around.map((r) => r.y + r.h));
  // Dedans : sous les zones gardées du haut du cadre (poignées, « Déplacer », badges), pas sur elles.
  const topZone = Math.max(frame.y, ...keepOut.filter((r) => r.y < frame.y + m).map((r) => r.y + r.h));
  const maxX = Math.max(m, area.w - m - bar.w);
  const inner = { w: Math.max(0, area.w - 2 * m), h: Math.max(0, area.h - 2 * m) };
  const within = (x: number, y: number): Point => {
    const p = placeWithin({ x: x - m, y: y - m }, bar, inner);
    return { x: Math.round(p.x + m), y: Math.round(p.y + m) };
  };
  const x0 = within(frame.x + frame.w / 2 - bar.w / 2, frame.y).x;
  const tries: readonly (readonly [ObjectBarPlace["side"], number, boolean])[] = [
    ["above", top - m - bar.h, top - m - bar.h >= m],
    ["below", bottom + m, bottom + m + bar.h <= area.h - m],
    ["inside", Math.max(topZone, 0) + m, true],
  ];
  const places = tries
    .filter(([, , fits]) => fits)
    .map(([side, y]) => {
      const at = within(x0, y);
      const left = placeLinkAvoiding({ x: at.x, y: at.y, w: bar.w, h: bar.h }, obstacles, maxX);
      return { place: { left, top: at.y, side } as ObjectBarPlace, box: { x: left, y: at.y, w: bar.w, h: bar.h } };
    });
  const clear = places.filter((p) => !obstacles.some((o) => crosses(p.box, o)));
  const pick = clear.find((p) => uncovered === null || !crosses(p.box, uncovered)) ?? clear[0] ?? places.at(-1);
  return pick?.place ?? { left: x0, top: m, side: "inside" };
}

/** OG11 : bas de la rangée du haut (îlots posés à `EDGE`, hauts de `btn` + 8) pour la taille de bouton `btn` du profil. */
export function topRowBottom(btn: number): number {
  return EDGE + btn + 8;
}

/** Rangée de contexte (`ctx`, rectangle posé dans la case) descendue sous l'îlot d'outils `tools` : les deux comptent
 *  comme un seul obstacle, de la haute de l'îlot d'outils au bas de la rangée, pour que `placeOptions` passe dessous
 *  même quand seule la rangée croise les abscisses du panneau. Sans rangée (ou vide) : l'îlot seul. */
export function withContextRow(tools: Rect, ctx: Rect | null): readonly Rect[] {
  if (ctx === null || ctx.w <= 0 || ctx.h <= 0) return [tools];
  const bottom = Math.max(tools.y + tools.h, ctx.y + ctx.h);
  return [tools, { x: ctx.x, y: tools.y, w: ctx.w, h: bottom - tools.y }];
}

/** OG11 : coin haut-gauche du panneau d'options, sous la rangée du haut (`tops` = son bas, `topRowBottom`), à droite de
 *  l'îlot latéral de début quand il existe (`sideStart` : rectangle posé de la barre latérale d'OG4, dépliée ou repliée ;
 *  `x` absent : 0, bord gauche de la zone), jamais par-dessus ; sans îlot : contre le bord. `above` : îlots qui le
 *  surplombent (îlot d'outils descendu, non déplacé), le panneau passe dessous. y borné dans la zone. */
export function placeOptions(
  area: Box,
  sideStart: (Box & { readonly x?: number }) | null,
  tops: number,
  above: readonly Rect[] = [],
  width = 0,
): Point {
  const x = sideStart !== null && sideStart.w > 0 ? Math.max(EDGE, Math.ceil((sideStart.x ?? 0) + sideStart.w + GAP)) : EDGE;
  // Comme la voie latérale (`belowAbove`) : sous l'îlot d'outils descendu qui croise les abscisses du panneau (`width`).
  const y = belowAbove(x, width, tops + GAP, above);
  return { x, y: Math.min(y, Math.max(EDGE, area.h - EDGE)) };
}

/** L2-16 : panneau des profils ouvert, voie de l'îlot d'outils dans la place à sa gauche, sous la rangée du haut ;
 *  null si cette place est plus étroite que 2 × 16 + 3 boutons (H13 : les îlots restent sous le panneau). */
export function sheetLane(area: Box, sheet: number, band: number, btn: number): Lane | null {
  const free = area.w - Math.min(sheet, area.w);
  if (free < 2 * EDGE + 3 * btn) return null;
  return { x: EDGE, y: EDGE + band + GAP, maxWidth: free - 2 * EDGE };
}

/** L2-30 (c) : largeur de l'îlot des onglets posé à `startX` : jusqu'à l'îlot d'outils s'il est sur la rangée du haut
 *  (non déplacé : `tools` non nul), sinon jusqu'au groupe haut-droite (`end`), moins `#etat` non vide (`status`, sa
 *  largeur) et son écart, qui suivent les onglets (T11) ; au moins 144 px. */
export function tabsWidth(area: Box, startX: number, end: number, tools: Point | null, status = 0): number {
  const right = tools !== null && tools.y === EDGE && tools.x > startX ? tools.x - GAP : area.w - EDGE - end - (end > 0 ? GAP : 0);
  return Math.max(TABS_MIN, Math.floor(right - startX - (status > 0 ? status + GAP : 0)));
}

/** OT35 : rangée contextuelle d'une barre rangée à la verticale : à côté d'elle, vers l'intérieur de la case ; relative à l'îlot
 *  posé en `at`. Dessous, elle sortirait de la case ou couvrirait les barres du haut. */
export function besideBar(at: Point, bar: Box, row: Box, area: Box): Point {
  const right = at.x + bar.w / 2 < area.w / 2;
  const y = Math.max(EDGE, Math.min(at.y, area.h - EDGE - row.h));
  return { x: right ? bar.w + GAP : -GAP - row.w, y: y - at.y };
}

/** T22 : abscisse (relative à l'îlot) de la rangée contextuelle, repoussée à droite des obstacles (barres latérales) qui
 *  la recouvrent verticalement ; `obstacles` dans le même repère que `left` et `row.top`. */
export function beyondObstacles(left: number, row: { readonly top: number; readonly height: number }, obstacles: readonly Rect[], gap: number): number {
  let x = left;
  for (const o of obstacles) {
    const overlapsRow = o.y < row.top + row.height && o.y + o.h > row.top;
    if (overlapsRow && o.x + o.w > x) x = Math.max(x, o.x + o.w + gap);
  }
  return x;
}
