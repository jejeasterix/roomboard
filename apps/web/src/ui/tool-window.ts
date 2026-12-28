// OH14 (DA-1, cadrage #9) : géométrie d'une fenêtre d'outil, sans DOM, en points entiers de la case de la scène.
// Réutilisée par la fenêtre du temps (OH14), puis par le lot D (le hasard).
import { placeWithin } from "../app/table-picker";
import { crosses, EDGE, GAP, shift, visibleRects, type Box, type Point } from "./island-place";

export interface WindowRect { readonly x: number; readonly y: number; readonly w: number; readonly h: number }
/** `area` : taille de la case (0 × 0 : pas encore mesurée, rien à borner). */
export interface WindowLimits { readonly min: Box; readonly area: Box }
/** La plus grande fenêtre laisse 32 points de la case libres. */
export const WINDOW_SLACK = 32;

const unmeasured = (lim: WindowLimits): boolean => lim.area.w === 0 && lim.area.h === 0;

function sizeWithin(w: number, h: number, lim: WindowLimits): Box {
  const maxW = unmeasured(lim) ? Infinity : Math.max(lim.min.w, lim.area.w - WINDOW_SLACK);
  const maxH = unmeasured(lim) ? Infinity : Math.max(lim.min.h, lim.area.h - WINDOW_SLACK);
  return { w: Math.round(Math.min(maxW, Math.max(lim.min.w, w))), h: Math.round(Math.min(maxH, Math.max(lim.min.h, h))) };
}

export function moveWindow(r: WindowRect, at: Point, lim: WindowLimits): WindowRect {
  const p = placeWithin({ x: Math.round(at.x), y: Math.round(at.y) }, { w: r.w, h: r.h }, lim.area);
  return { x: Math.round(p.x), y: Math.round(p.y), w: r.w, h: r.h };
}

export function resizeWindow(r: WindowRect, dw: number, dh: number, lim: WindowLimits): WindowRect {
  const s = sizeWithin(r.w + dw, r.h + dh, lim);
  return moveWindow({ ...r, w: s.w, h: s.h }, r, lim);
}

/** Case changée (fenêtre de l'application redimensionnée, présentation) : taille puis place rebornées. */
export function fitWindow(r: WindowRect, lim: WindowLimits): WindowRect {
  const s = sizeWithin(r.w, r.h, lim);
  return moveWindow({ ...r, w: s.w, h: s.h }, r, lim);
}

/** Place de départ : coin haut droit de la case, à `EDGE` du bord droit, haut donné (sous les îlots). */
export function startRect(area: Box, top: number, size: Box): WindowRect {
  return { x: Math.max(0, Math.round(area.w - EDGE - size.w)), y: Math.max(0, Math.round(top)), w: Math.round(size.w), h: Math.round(size.h) };
}

/** OJ7-R2 : plus petit rang libre (0, 1, 2…) parmi ceux des fenêtres ouvertes : fermer la première ne renumérote pas les autres. */
export function freeRank(used: readonly number[]): number {
  let r = 0;
  while (used.includes(r)) r++;
  return r;
}

/** OJ7-R2 : rang montré dans la tête (« Dés 2 », rang + 1) dès que deux fenêtres de la sorte sont ouvertes ou que le rang n'est pas
 *  le premier ; sinon rien (la fenêtre seule garde son nom). */
export const shownRank = (rank: number, count: number): number | undefined => (count > 1 || rank !== 0 ? rank + 1 : undefined);

/** Écart entre deux fenêtres posées côte à côte. */
export const SIDE_GAP = 16;

/** OJ7 : place d'une fenêtre neuve de taille `size`. `placed` : places des fenêtres déjà ouvertes, la dernière en dernier.
 *  La première prend `home` ; la suivante se pose à gauche de la dernière (écart `SIDE_GAP`, même hauteur) tant qu'elle
 *  tient dans `area` ; sinon la rangée suivante, sous la dernière, à `home.x` ; sinon null (l'appelant retombe en cascade).
 *  `area` 0 × 0 : pas encore mesurée, seul le bord gauche borne. */
export function placeBeside(placed: readonly WindowRect[], size: Box, home: Point, area: Box): Point | null {
  const prev = placed.at(-1);
  if (prev === undefined) return { x: home.x, y: home.y };
  const free = area.w === 0 && area.h === 0;
  const fits = (p: Point): boolean => p.x >= 0 && p.y >= 0 && (free || (p.x + size.w <= area.w && p.y + size.h <= area.h));
  const left = { x: prev.x - SIDE_GAP - size.w, y: prev.y };
  if (fits(left)) return left;
  const below = { x: home.x, y: prev.y + prev.h + SIDE_GAP };
  return fits(below) ? below : null;
}

/** Décalage de la fenêtre suivante, vers la gauche et vers le bas, quand il n'y a plus de place à côté (une seule règle). */
export const WINDOW_CASCADE_STEP = 32;

/** `placeBeside`, puis, faute de place, la cascade depuis `home`, vers la gauche et vers le bas (`home` est le coin haut
 *  droit) : la n-ième fenêtre à n × `WINDOW_CASCADE_STEP`, recommencée quand elle sortirait de `area` ; chaque place
 *  reste distincte tant que la case en a (relecture OJ7 : une cascade depuis la dernière, rebornée, empilait les fenêtres). */
export function placeBesideOrCascade(placed: readonly WindowRect[], size: Box, home: Point, area: Box): Point {
  return placeBeside(placed, size, home, area) ?? cascadeSpot(placed, size, home, area);
}

/** Cascade seule : la n-ième place (n = nombre de fenêtres ouvertes), ou la suivante du tour si une fenêtre ouverte est déjà
 *  exactement à cette place (après une fermeture, le compte revient sur une place prise). */
export function cascadeSpot(placed: readonly WindowRect[], size: Box, home: Point, area: Box, step = WINDOW_CASCADE_STEP): Point {
  const free = area.w === 0 && area.h === 0;
  const room = (span: number, at: number, len: number): number => (free ? Infinity : Math.floor(Math.max(0, span - at - len) / step));
  const turn = 1 + Math.max(0, Math.min(Math.floor(home.x / step), room(area.h, home.y, size.h)));
  const at = (k: number): Point => ({ x: home.x - k * step, y: home.y + k * step });
  for (let t = 0; t < turn; t++) {
    const p = at((placed.length + t) % turn);
    if (!placed.some((r) => r.x === p.x && r.y === p.y)) return p;
  }
  return at(placed.length % turn);
}

/** OJ7-R3 : pas de la cascade des fenêtres à taille fixe (calculatrice, dés, tirage), quand la place manque : la neuve laisse
 *  libre le coin haut droit de la précédente sur 64 × 64, où se trouve son « Fermer » (cible de 48 px) : chacune reste
 *  visible, prenable et fermable au doigt, sans être rétrécie. */
export const RIGID_CASCADE_STEP = 64;

/** OJ7-R4 : haut d'une fenêtre à taille fixe gardé lisible par la cascade : barre de titre (48) et afficheur de la
 *  calculatrice (48), avec leurs marges (8 + 4 + 4). */
export const READABLE_TOP = 112;
/** OJ7-R4 : largeur gardée lisible au bout droit de ce haut : le « Fermer » (48) et la fin de l'afficheur, aligné à droite
 *  (une dizaine de chiffres en 24 px). */
export const READABLE_END = 160;

/** OJ7-R4 : bande d'une fenêtre ouverte qu'une neuve ne couvre pas (le bout droit de son haut). */
export const readableBand = (r: WindowRect): WindowRect => ({ x: r.x + r.w - READABLE_END, y: r.y, w: READABLE_END, h: READABLE_TOP });

/** OJ7-R4 : cascade des fenêtres à taille fixe quand la place manque. Places essayées : vers la gauche par pas de
 *  `RIGID_CASCADE_STEP`, vers le bas par pas de `READABLE_TOP` (la neuve passe sous le haut de la précédente), la plus proche
 *  du départ d'abord (à égalité, la plus basse : l'escalier) ; la première dans la case qui ne couvre la bande lisible
 *  (`readableBand`) d'aucune fenêtre ouverte. Case trop basse pour un pas vers le bas : vers la gauche seulement, assez loin
 *  pour laisser libre le bout droit de la précédente. Aucune : null. `area` 0 × 0 : null (rien à borner, l'appelant décide). */
export function readableSpot(placed: readonly WindowRect[], size: Box, home: Point, area: Box): Point | null {
  if (area.w === 0 && area.h === 0) return null;
  const cols = Math.floor(home.x / RIGID_CASCADE_STEP);
  const rows = Math.floor(Math.max(0, area.h - home.y - size.h) / READABLE_TOP);
  const spots: { p: Point; i: number; j: number }[] = [];
  for (let i = 1; i <= cols; i++) for (let j = 0; j <= rows; j++) spots.push({ p: { x: home.x - i * RIGID_CASCADE_STEP, y: home.y + j * READABLE_TOP }, i, j });
  spots.sort((a, b) => a.i + a.j - (b.i + b.j) || b.j - a.j);
  const bands = placed.map(readableBand);
  const hit = spots.find(({ p }) => p.x + size.w <= area.w && bands.every((b) => !crosses(b, { ...p, ...size })));
  return hit === undefined ? null : hit.p;
}

/** Pas de la recherche d'une place, px : une fenêtre seule, puis toutes ensemble. */
const SEARCH_STEP = 16;
const JOINT_STEP = 56;
/** Recherche à plusieurs : quatre fenêtres et tant d'essais au plus (une image de 50 ms au pire) ; au-delà, on renonce. */
const JOINT_MAX = 4;
const JOINT_TRIES = 200_000;

/** OU32 : la case a changé et chaque fenêtre vient d'y être rebornée (`before`, puis `now`) : place de chacune, dans l'ordre reçu.
 *  Seule bouge une fenêtre que ce changement a mise sur une autre, ou rapprochée d'elle jusqu'à cacher un « Fermer » ; d'abord
 *  celle que le bord a poussée. Elle va à la place libre la plus proche (à `top` au plus haut), hors d'`avoid` si possible ; à défaut
 *  les autres lui font place ; à défaut encore, chacune garde à découvert le bout droit de son haut, « Fermer » compris, quelle
 *  que soit celle du dessus, au besoin sur les îlots du haut. Rien de tout cela ne tient : inchangée. */
export function spreadWindows(wins: readonly { readonly before: WindowRect; readonly now: WindowRect }[], area: Box, top: number, avoid: readonly WindowRect[] = []): WindowRect[] {
  const out = wins.map((w) => w.now);
  const pushed = ({ before, now }: (typeof wins)[number]): number => Number(before.x !== now.x || before.y !== now.y);
  const placed: number[] = [];
  for (const i of [...wins.keys()].sort((a, b) => pushed(wins[a]!) - pushed(wins[b]!))) {
    const r = out[i]!;
    const spoiled = (j: number): boolean => {
      const [a, b] = [wins[i]!.before, wins[j]!.before];
      const o = out[j]!;
      const closer = r.x - o.x !== a.x - b.x || r.y - o.y !== a.y - b.y;
      // OU96 : ou grandie sur elle par la case élargie (le tirage passe de 362 à 404 px), si elles ne se touchaient pas.
      const grown = r.w > a.w || o.w > b.w;
      return crosses(r, o) && ((closer && (!crosses(a, b) || !reachable(r, o))) || (grown && !crosses(a, b)));
    };
    if (placed.some(spoiled)) {
      const others = placed.map((j) => out[j]!);
      const settle = (ok: Fits, high: number): WindowRect[] | undefined => {
        const free = spotsFor(r, others, area, high).filter((p) => others.every((o) => ok(p, o)));
        const alone = free.find((p) => !avoid.some((z) => crosses(z, p))) ?? free[0];
        return alone !== undefined ? [alone, ...others] : settleAll([r, ...others], area, high, ok);
      };
      (settle(apart, top) ?? settle(readable, EDGE) ?? settle(reachable, EDGE))?.forEach((p, n) => (out[[i, ...placed][n]!] = p));
    }
    placed.push(i);
  }
  return out;
}
type Fits = (a: WindowRect, b: WindowRect) => boolean;
const apart: Fits = (a, b) => !crosses({ x: b.x - GAP, y: b.y - GAP, w: b.w + 2 * GAP, h: b.h + 2 * GAP }, a);
const readable: Fits = (a, b) => !crosses(readableBand(a), b) && !crosses(readableBand(b), a);
/** « Fermer » (48 px, ses marges) et un bout de barre de titre à sa gauche. */
const closeBand = (r: WindowRect): WindowRect => ({ x: r.x + r.w - 112, y: r.y, w: 112, h: 60 });
const reachable: Fits = (a, b) => !crosses(closeBand(a), b) && !crosses(closeBand(b), a);
/** Une place pour chacune, toutes à la fois, chacune au plus près de la sienne. */
function settleAll(rects: readonly WindowRect[], area: Box, top: number, ok: Fits): WindowRect[] | undefined {
  if (rects.length > JOINT_MAX) return undefined;
  const spots = rects.map((r) => spotsFor(r, [], area, top, JOINT_STEP));
  let tries = JOINT_TRIES;
  const next = (done: readonly WindowRect[]): WindowRect[] | undefined => {
    if (done.length === rects.length) return [...done];
    for (const p of spots[done.length]!) {
      if (--tries < 0) return undefined;
      const all = done.every((o) => ok(p, o)) ? next([...done, p]) : undefined;
      if (all !== undefined) return all;
    }
    return undefined;
  };
  return next([]);
}
/** Places de `r` dans la case, à `EDGE` des bords s'il y a la place (borne des fenêtres de classe), la plus proche d'abord : une
 *  grille, la sienne, et celles juste à côté des autres fenêtres. */
function spotsFor(r: WindowRect, others: readonly WindowRect[], area: Box, top: number, step = SEARCH_STEP): WindowRect[] {
  const along = (own: number, low: number, room: number, near: readonly number[]): number[] => {
    const edge = Math.min(EDGE, Math.max(0, room / 2));
    const [from, to] = [Math.max(edge, low), room - edge];
    const l = near.filter((v) => v >= from && v <= to);
    for (let v = from; v < to; v += step) l.push(v);
    return [own, Math.max(edge, to), ...l];
  };
  const xs = along(r.x, 0, area.w - r.w, others.flatMap((o) => [o.x - GAP - r.w, o.x + o.w + GAP]));
  const ys = along(r.y, Math.min(top, r.y), area.h - r.h, others.flatMap((o) => [o.y - GAP - r.h, o.y + o.h + GAP]));
  const far = (p: WindowRect): number => Math.hypot(p.x - r.x, p.y - r.y);
  return xs.flatMap((x) => ys.map((y) => ({ ...r, x, y }))).sort((a, b) => far(a) - far(b));
}

/** OU32 : fenêtres que l'application peut déplacer elle-même (celles du temps passent par leur séance) : le cadre dit comment. */
export const windowMovers = new WeakMap<Element, (p: Point) => void>();

/** OJ7-R3 : zones que les fenêtres de classe ne couvrent pas : le panneau d'options et la rangée des couleurs sous l'îlot d'outils. */
export const BAR_ZONES = "[data-options], [data-island-context]";

/** OJ7-R3 : rectangles non vides des `BAR_ZONES`, en px de `host` (la case où les fenêtres sont posées), lus à l'appel. */
export function zonesIn(host: Element, selector: string = BAR_ZONES): WindowRect[] {
  const o = host.getBoundingClientRect();
  return visibleRects(host.ownerDocument, selector).map((r) => {
    const s = shift(r, -o.left, -o.top);
    return { x: Math.round(s.x), y: Math.round(s.y), w: Math.round(s.w), h: Math.round(s.h) };
  });
}

/** OJ7-R4 : marge intérieure du panneau d'options replié (px). */
const FOLD_PAD = 4;

/** OJ7-R4 : le panneau d'options déplié (`[data-options]` sans `data-collapsed`) et la place qu'il prendra replié (sa poignée
 *  et son bouton « Options de l'outil », l'un sous l'autre, marges de 4 px), en px de `host` ; null : pas de panneau déplié. */
export function optionsIn(host: Element): { readonly panel: WindowRect; readonly folded: WindowRect } | null {
  const el = host.ownerDocument.querySelector("[data-options]:not([data-collapsed])");
  const grip = el?.querySelector("[data-island-grip]")?.getBoundingClientRect();
  const toggle = el?.querySelector("[data-options-toggle]")?.getBoundingClientRect();
  const r = el?.getBoundingClientRect();
  if (r === undefined || grip === undefined || toggle === undefined || r.width === 0 || r.height === 0) return null;
  const o = host.getBoundingClientRect();
  const panel = { x: Math.round(r.left - o.left), y: Math.round(r.top - o.top), w: Math.round(r.width), h: Math.round(r.height) };
  const w = Math.ceil(Math.max(grip.width, toggle.width)) + 2 * FOLD_PAD;
  const h = Math.ceil(grip.height) + Math.ceil(toggle.height) + 3 * FOLD_PAD;
  return { panel, folded: { x: panel.x, y: panel.y, w, h } };
}
/** OK15 : bord gauche (px de la case) que l'activité neuve laisse au panneau d'options déplié, pour que le panneau ne couvre pas
 *  son titre. Moins de `need` px de large à droite du panneau : le panneau se replie (`fold` vrai, à l'appelant de le replier)
 *  et rien n'est laissé. Pas de panneau déplié : rien. */
export function clearOfOptions(options: { readonly panel: WindowRect } | null, areaW: number, need: number): { readonly left: number; readonly fold: boolean } {
  if (options === null) return { left: 0, fold: false };
  const left = options.panel.x + options.panel.w + GAP;
  return areaW - left >= need ? { left, fold: false } : { left: 0, fold: true };
}
/** OJ7-R4 : règle quand la place manque (petit écran : 1 280 × 800, 820 px). La fenêtre neuve se pose d'abord hors des zones
 *  (`place(zones)`) ; si elle couvre quand même le panneau d'options déplié, le panneau se replie (`fold` vrai : à l'appelant de
 *  le replier, comme un appui sur « Replier les options ») et la fenêtre se pose hors du panneau replié (s'il y serait encore couvert, rien ne se replie). Le repli vaut pour la séance,
 *  rien n'est écrit dans les réglages. Le panneau se rouvre
 *  d'un appui (ou au clavier) ; une fenêtre couverte, elle, cacherait son contenu. */
export function placeOrFold<R extends { readonly fresh: WindowRect }>(
  place: (avoid: readonly WindowRect[]) => R,
  zones: readonly WindowRect[],
  readOptions: () => { readonly panel: WindowRect; readonly folded: WindowRect } | null,
): { readonly placed: R; readonly fold: boolean } {
  const first = place(zones);
  // Le panneau n'est lu que si la place a des chances de le couvrir (une zone au moins).
  const options = zones.some((z) => crosses(first.fresh, z)) ? readOptions() : null;
  if (options === null || !crosses(first.fresh, options.panel)) return { placed: first, fold: false };
  const { panel, folded } = options;
  const rest = zones.filter((z) => !crosses(z, panel) || Math.abs(z.x - panel.x) + Math.abs(z.y - panel.y) + Math.abs(z.w - panel.w) + Math.abs(z.h - panel.h) > 2);
  const second = place([...rest, folded]);
  // Replié, il serait encore couvert : le replier ne sert à rien, la première place reste.
  return crosses(second.fresh, folded) ? { placed: first, fold: false } : { placed: second, fold: true };
}

/** OJ7-R3 : `clearOfZones` dans la case `host` (ses zones, sa taille) : seul point d'appel des fenêtres déplacées au doigt
 *  (lâcher) ou au clavier (flèche, sens `dir`). */
export function clearInHost(r: WindowRect, host: HTMLElement, dir?: { readonly dx: number; readonly dy: number }): WindowRect {
  return clearOfZones(r, zonesIn(host), { w: host.clientWidth, h: host.clientHeight }, dir);
}

/** OJ7-R3 : fenêtre lâchée (au doigt) ou poussée (flèche, sens `dir`) sur une zone : elle glisse juste à côté de la zone
 *  (écart `GAP`), à la place libre de toute zone et dans la case la plus proche ; avec `dir`, de l'autre côté de la zone dans
 *  le sens de la flèche si cette place existe. Hors de toute zone, ou sans place libre : inchangée. Taille jamais changée. */
export function clearOfZones(r: WindowRect, zones: readonly WindowRect[], area: Box, dir?: { readonly dx: number; readonly dy: number }): WindowRect {
  if (zones.every((z) => !crosses(r, z))) return r;
  const unmeasuredArea = area.w === 0 && area.h === 0;
  const fits = (c: WindowRect): boolean => c.x >= 0 && c.y >= 0 && (unmeasuredArea || (c.x + c.w <= area.w && c.y + c.h <= area.h)) && zones.every((z) => !crosses(c, z));
  // Une place à côté d'une zone peut mordre sur une autre (à droite du panneau, la rangée des couleurs) : on repart d'elle,
  // trois tours au plus.
  const tries: WindowRect[] = [];
  let front: WindowRect[] = [r];
  for (let round = 0; round < 3 && front.length > 0; round++) {
    const next = front.flatMap((t) =>
      zones
        .filter((z) => crosses(t, z))
        .flatMap((z) => [
          { ...t, x: z.x + z.w + GAP },
          { ...t, x: z.x - GAP - t.w },
          { ...t, y: z.y + z.h + GAP },
          { ...t, y: z.y - GAP - t.h },
        ]),
    );
    tries.push(...next);
    front = next.filter((c) => !fits(c));
  }
  const ok = tries.filter(fits);
  const dist = (c: WindowRect): number => Math.abs(c.x - r.x) + Math.abs(c.y - r.y);
  const near = (list: readonly WindowRect[]): WindowRect | undefined => [...list].sort((a, b) => dist(a) - dist(b))[0];
  // Flèche : seulement une place qui avance dans son sens (déplacement réel, pas le sens d'un tour précédent).
  const along = dir === undefined ? undefined : near(ok.filter((c) => dir.dx * (c.x - r.x) + dir.dy * (c.y - r.y) > 0));
  return along ?? near(ok) ?? r;
}

/** OJ7 : place de la fenêtre neuve (`fresh`), dans cet ordre : la place de départ si elle est libre ; sinon à côté de l'une des
 *  fenêtres ouvertes (`placeBeside`), sans en recouvrir aucune ;
 *  sur une case étroite (iPad), à droite de la précédente, rétrécie à la place qui reste, ou bien la précédente et la neuve
 *  rétrécies à la même largeur, côte à côte (le bord droit de la précédente reste en place ; `prev` est alors sa nouvelle place),
 *  tant que la largeur reste au minimum et que la hauteur tient ; sinon la cascade. */
export function placeNext(
  placed: readonly WindowRect[],
  sized: Box,
  home: Point,
  lim: WindowLimits,
  opts: { readonly rigid?: boolean; readonly obstacles?: readonly WindowRect[]; readonly avoid?: readonly WindowRect[] } = {},
): { fresh: WindowRect; prev?: WindowRect } {
  // Taille seule : un rectangle passé ici porterait aussi x et y, qui écraseraient les places calculées.
  const size: Box = { w: sized.w, h: sized.h };
  const last = placed.at(-1);
  const atHome = { x: home.x, y: home.y, w: size.w, h: size.h };
  // Aucune fenêtre, ou place de départ libre (la fenêtre qui l'occupait est fermée) : la neuve la prend.
  // `obstacles` (fenêtres d'une autre sorte, ex. calculatrices) : à éviter et à longer, jamais rétrécies ni ancre de rétrécissement.
  const obstacles = opts.obstacles ?? [];
  // OJ7-R3 : `avoid` (panneau d'options, rangée des couleurs) : ni couvert ni ancre tant qu'une place libre existe. Sinon, la
  // même règle sans `avoid` (`retry`) : une place qui ne couvre aucune fenêtre passe avant la cascade, car le panneau se replie
  // d'un appui alors qu'une fenêtre recouverte cache son contenu.
  const avoid = opts.avoid ?? [];
  const free = (r: WindowRect): boolean => [...placed, ...obstacles, ...avoid].every((p) => !crosses(p, r));
  const retry = (): { fresh: WindowRect; prev?: WindowRect } | null => (avoid.length > 0 ? placeNext(placed, sized, home, lim, { ...opts, avoid: [] }) : null);
  const cascade = (step: number): WindowRect => fitWindow({ ...size, ...cascadeSpot(placed, size, home, lim.area, step) }, lim);
  if (free(atHome)) return { fresh: fitWindow(atHome, lim) };
  // OU96 : seule, une fenêtre du temps passe sous la zone qu'elle couvrirait, moins haute au besoin (jamais sous le minimum).
  // Pas une fenêtre à taille fixe : descendue, elle ne laissait plus la place aux suivantes (trois outils sur iPad).
  if (opts.rigid !== true && placed.length === 0 && obstacles.length === 0) {
    for (const z of avoid.filter((a) => crosses(a, atHome))) {
      const y = z.y + z.h + SIDE_GAP;
      const h = unmeasured(lim) ? size.h : Math.min(size.h, lim.area.h - y - EDGE);
      const under = { x: home.x, y, w: size.w, h };
      if (h >= Math.min(size.h, lim.min.h) && (unmeasured(lim) || y + h <= lim.area.h) && free(under)) return { fresh: under };
    }
  }
  // À côté de l'une des fenêtres ouvertes, la plus récente d'abord, sans en recouvrir aucune (après une fermeture, la dernière
  // ouverte n'est plus forcément la plus à gauche).
  for (const anchor of [...obstacles, ...placed].reverse()) {
    const p = placeBeside([anchor], size, home, lim.area);
    if (p !== null && free({ ...p, ...size })) return { fresh: fitWindow({ ...p, ...size }, lim) };
    // OJ7-R3 : la place à gauche n'est pas libre (zones présentes) : la rangée suivante, sous l'ancre, si elle tient.
    const below = { x: home.x, y: anchor.y + anchor.h + SIDE_GAP, ...size };
    if (avoid.length > 0 && (unmeasured(lim) || below.y + size.h <= lim.area.h) && free(below)) return { fresh: fitWindow(below, lim) };
    // OU96 : case trop basse pour la même hauteur que l'ancre : à sa gauche, écourtée (taille fixe : entière), puis remontée.
    const h = opts.rigid === true || unmeasured(lim) ? size.h : Math.max(Math.min(size.h, lim.min.h), Math.min(size.h, lim.area.h - anchor.y));
    const low = { x: anchor.x - SIDE_GAP - size.w, y: unmeasured(lim) ? anchor.y : Math.min(anchor.y, lim.area.h - h), w: size.w, h };
    if (low.x >= 0 && low.y >= 0 && free(low)) return { fresh: low };
    // OJ7-R4 : à gauche de l'ancre, mais sous une zone (le panneau replié descend moins bas que les fenêtres), comme `rigid`.
    for (const z of avoid) {
      const under = { x: anchor.x - SIDE_GAP - size.w, y: z.y + z.h + SIDE_GAP, ...size };
      if (under.x >= 0 && (unmeasured(lim) || under.y + size.h <= lim.area.h) && free(under)) return { fresh: fitWindow(under, lim) };
    }
  }
  // OJ7-R2 : fenêtre à taille fixe (calculatrice, dés, tirage) : à droite de l'une des ouvertes, ou sous elle, jamais de
  // rétrécissement ni de la neuve ni de la précédente ; faute de place, la cascade.
  if (opts.rigid === true) {
    const fits = (r: WindowRect): boolean => r.x >= 0 && r.y >= 0 && (unmeasured(lim) || (r.x + r.w <= lim.area.w && r.y + r.h <= lim.area.h)) && free(r);
    for (const a of [...obstacles, ...placed].reverse()) {
      const spots = [
        { x: a.x - SIDE_GAP - size.w, y: a.y },
        { x: a.x + a.w + SIDE_GAP, y: a.y },
        { x: home.x, y: a.y + a.h + SIDE_GAP },
        { x: a.x, y: a.y + a.h + SIDE_GAP },
        // OJ7-R3 : à gauche de l'ancre, mais sous une zone (la rangée des couleurs descend moins bas que les fenêtres).
        ...avoid.map((z) => ({ x: a.x - SIDE_GAP - size.w, y: z.y + z.h + SIDE_GAP })),
      ];
      const hit = spots.map((p) => ({ ...p, ...size })).find(fits);
      if (hit !== undefined) return { fresh: hit };
    }
    // OJ7-R4 : la cascade qui laisse lisible le haut de chaque fenêtre ouverte (titre, « Fermer », afficheur) ; sinon, comme
    // avant : pas de 64 sans tour possible (moins de 64 px de marge en hauteur) : la neuve tomberait pile sur une ouverte ; le pas de 32.
    const loose = retry();
    if (loose !== null) return loose;
    const readable = readableSpot([...obstacles, ...placed], size, home, lim.area);
    if (readable !== null) return { fresh: { ...readable, ...size } };
    const wide = cascade(RIGID_CASCADE_STEP);
    const stacked = placed.some((p) => p.x === wide.x && p.y === wide.y);
    return { fresh: stacked ? cascade(WINDOW_CASCADE_STEP) : wide };
  }
  // Rétrécir seulement sur une case trop étroite pour deux fenêtres pleines (iPad) et assez haute : au bureau, une fenêtre
  // agrandie reste telle quelle.
  // OU96 : une précédente descendue sous les couleurs laisse moins de hauteur : la neuve s'écourte, jusqu'à son minimum.
  const nh = last !== undefined && last.y > home.y ? Math.min(size.h, lim.area.h - last.y) : size.h;
  const narrow = last !== undefined && !unmeasured(lim) && lim.area.w < 2 * (size.w + EDGE) + SIDE_GAP && nh >= Math.min(size.h, lim.min.h) && last.y + nh <= lim.area.h;
  if (narrow) {
    // À droite de la précédente, rétrécie à la place qui reste (la première fermée laisse sa place à droite).
    const rx = last.x + last.w + SIDE_GAP;
    const rw = Math.min(size.w, lim.area.w - EDGE - rx);
    const right = { x: rx, y: last.y, w: rw, h: nh };
    if (rw >= lim.min.w && free(right)) return { fresh: right };
    const cw = Math.floor((last.x + last.w - EDGE - SIDE_GAP) / 2);
    const fresh = { x: EDGE, y: last.y, w: cw, h: nh };
    const others = placed.slice(0, -1);
    const prev = { ...last, x: last.x + last.w - cw, w: cw };
    if (cw >= lim.min.w && [...others, ...obstacles, ...avoid].every((p) => !crosses(p, fresh)) && avoid.every((z) => !crosses(z, prev))) return { fresh, prev };
  }
  // Toutes les places à côté ont été essayées : la cascade seule.
  const loose = retry();
  if (loose !== null) return loose;
  const plain = cascade(WINDOW_CASCADE_STEP);
  // OU96 : qui recouvrirait une ouverte en entier ne lui laisserait aucun bord à toucher : la place au haut lisible, s'il y en a.
  const open = [...obstacles, ...placed];
  const under = open.filter((o) => o.x >= plain.x && o.y >= plain.y && o.x + o.w <= plain.x + plain.w && o.y + o.h <= plain.y + plain.h);
  if (under.length === 0) return { fresh: plain };
  // Sans place au haut lisible : décalée à gauche, chaque recouverte dépasse à droite d'un pas, « Fermer » compris.
  const aside = { x: Math.max(0, Math.min(...under.map((o) => o.x + o.w - RIGID_CASCADE_STEP - size.w))), y: plain.y };
  return { fresh: { ...plain, ...(readableSpot(open, size, home, lim.area) ?? aside) } };
}
