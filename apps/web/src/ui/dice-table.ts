/**
 * OT76 : les dés sur le tableau. Tient le jet en cours (main, vol, dés posés), sa toile au-dessus de la page, les touchers et le
 * son ; la fenêtre (`DiceWindow`) ne fait que commander et montrer le résultat. Tant que des dés sont là, la toile prend tous les
 * touchers : la page ne reçoit aucun trait. Rien ne tourne quand les dés sont posés (aucune image demandée).
 * OT79 : un dé peut avoir deux corps (cent faces) : il se relance en entier. Le bandeau est mesuré avant le jet, avec les valeurs
 * déjà tirées : les dés s'arrêtent à côté de lui, il ne les cache pas.
 * OU10 : à l'arrêt d'un jet entier, un anneau bref sur chaque dé montre qu'il se touche (dice.css) ; pas après un dé relancé seul.
 * Un seul jet sur le tableau : un jet d'une autre fenêtre range les dés de la première, dont le résultat reste affiché.
 */
import { rollResults, type Die, type DieKind, type DieResult, type DieSkin } from "../chance/dice/kinds";
import type { Pose, Rect, TableView, ThrowPlan, ThrowRequest } from "../chance/dice/throw";
import type { RandomSource } from "../chance/random";
import type { Dice3d, Dice3dLoader } from "../platform/dice-3d";
import type { DiceSoundPort } from "../platform/dice-sound";
import { drawSize } from "../platform/model-view";
import { isPress, startPointerGesture } from "./pointer-gesture";
import { BAR_ZONES, zonesIn, type WindowRect } from "./tool-window";

/** `away` : aucun dé sur le tableau ; `flat` : résultat donné sans jet (pas de 3D, mouvement réduit). */
export type DicePhase = "away" | "flat" | "waiting" | "held" | "rolling" | "rested";
export interface DiceShow {
  readonly phase: DicePhase;
  /** Valeurs lisibles : null tant qu'un dé bouge. */
  readonly results: readonly DieResult[] | null;
}
export interface DiceTableDeps {
  readonly mount: HTMLElement;
  /** Fenêtre des dés, d'où part le jet. */
  hand(): Element;
  /** Bandeau du résultat, montré au-dessus des barres quand les dés sont arrêtés ; il ne prend aucun toucher. */
  readonly banner: HTMLElement;
  /** OT79 : remplit le bandeau, encore caché, pour le mesurer ; null : le vide. */
  sketch(results: readonly DieResult[] | null): void;
  readonly load: Dice3dLoader;
  readonly random: RandomSource;
  /** null : son coupé ou impossible. */
  sound(): DiceSoundPort | null;
  reducedMotion(): boolean;
  changed(s: DiceShow): void;
}
interface Hand {
  readonly at: { readonly x: number; readonly y: number };
  /** Vitesse du doigt au lâcher, px par seconde. */
  readonly velocity?: { readonly x: number; readonly y: number };
}
export interface DiceTable {
  /** Jette ces dés depuis la fenêtre ; pendant un jet : le termine. */
  roll(dice: readonly Die[]): void;
  /** Appui sur les dés de la fenêtre : un toucher jette, un glisser prend les dés en main et les lance au lâcher. */
  grab(dice: readonly Die[], e: PointerEvent): void;
  tidy(): void;
  /** OT79 : le bandeau a changé (opération, bonus) : il reprend sa taille et sa place. */
  refit(): void;
  /** OT79 : dés posés sur le tableau, de cette fenêtre ou d'une autre, en px du tableau. */
  taken(): readonly WindowRect[];
  /** Oublie le résultat (les dés choisis ont changé). */
  clear(): void;
  dispose(): void;
}

/** Zones où aucun dé ne s'arrête : barres, panneaux et fenêtres posées sur le tableau. */
const WINDOWS = ".rb-cw, [data-time-window], .rb-calculator, .rb-curves, .rb-record";
export const BUSY = `[data-toolbar], .rb-island, .rb-popover, .rb-instrument-bar, .rb-present-bar, ${BAR_ZONES}, ${WINDOWS}`;
const FADE_MS = 220;
/** Hauteur des dés tenus. */
const HELD = 4.4;
/** Avance au plus par image : un accroc de l'ordinateur ne fait pas sauter les dés. */
const MAX_ADVANCE_S = 0.15;
/** Image trop lente (ms) : trois de suite et la toile est dessinée moins fine, jusqu'à la moitié. */
const SLOW_MS = 30;
const COARSEST = 0.5;
/** Attente au plus avant de donner le résultat sans jet (ms), et travail d'un trait avant de rendre la main. */
const PATIENCE_MS = 1200;
const STINT_MS = 10;
/** Après l'arrêt, un toucher « à côté » n'est pas encore un ordre de ranger : deuxième doigt, paume (ms). */
const GRACE_MS = 400;
/** Durée lue pour la vitesse du lâcher. */
const FLICK_MS = 90;

/** Un corps sur la table ; `die` : rang de son dé dans le jet. */
interface OnTable {
  readonly die: number;
  readonly skin: DieSkin;
  readonly face: number;
  pose: Pose;
}
/** Tailles du bandeau, de la plus grande à la plus petite ; toutes montrent le calcul entier (`data-fit`, dice.css). */
const FITS = [0, 1, 2] as const;
interface BannerSize {
  readonly w: number;
  readonly h: number;
}
/** Place du bandeau ; `on` : ce qu'il couvre, 0 rien, 1 une barre, 2 un dé ou une fenêtre. */
interface Spot {
  readonly x: number;
  readonly y: number;
  readonly on: 0 | 1 | 2;
}
/** Vide entre le bandeau et un dé posé (px). */
const BESIDE = 10;
/** Vide entre un dé et son anneau (px). */
const RING_GAP = 6;
const showing = new WeakMap<HTMLElement, { leave(): void; taken(): readonly WindowRect[] }>();

export function createDiceTable(deps: DiceTableDeps): DiceTable {
  const { mount } = deps;
  const doc = mount.ownerDocument;
  const win = doc.defaultView ?? window;
  let gl: Dice3d | null = null;
  let phase: DicePhase = "away";
  let thrown: readonly Die[] = [];
  let dice: OnTable[] = [];
  let view: TableView | null = null;
  let roll: { plan: ThrowPlan; which: readonly number[]; t: number; last: number | null; heard: number } | null = null;
  let frame = 0;
  /** Change à chaque ordre : une attente du chargement devenue inutile s'arrête. */
  let order = 0;
  let fading: number | undefined;
  let disposed = false;
  let drop: (() => void) | null = null;
  /** Finesse de l'image pendant le vol (1 : celle de l'écran) ; les dés posés sont toujours dessinés fins. */
  let fine = 1;
  let slow = 0;
  let restedAt = 0;
  /** OU10 : le jet en cours est entier ; ses dés montreront à l'arrêt qu'ils se touchent. */
  let whole = false;
  const rings: HTMLElement[] = [];

  const layer = doc.createElement("div");
  layer.className = "rb-dice-table";
  layer.dataset["diceTable"] = "";
  const canvas = doc.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  layer.append(canvas);

  const show = (p: DicePhase, results: readonly DieResult[] | null): void => {
    phase = p;
    layer.dataset["phase"] = deps.banner.dataset["phase"] = p;
    for (const r of rings.splice(0)) r.remove();
    deps.changed({ phase: p, results });
  };
  /** Faux tant que les dés en main n'ont pas été tirés : ce qu'on y voit n'est pas un résultat. */
  let drawn = false;
  const readable = (): DieResult[] | null => (drawn ? thrown.map((die, i) => ({ die, faces: dice.filter((d) => d.die === i).map((d) => d.face) })) : null);
  const size = (): { w: number; h: number } => ({ w: mount.clientWidth, h: mount.clientHeight });
  const toTable = (x: number, y: number, t: TableView): { x: number; y: number } => {
    const o = mount.getBoundingClientRect();
    return { x: (x - o.left) / t.px - t.w / 2, y: t.h / 2 - (y - o.top) / t.px };
  };
  const boxOf = (r: WindowRect, t: TableView): Rect => ({ x0: r.x / t.px - t.w / 2, x1: (r.x + r.w) / t.px - t.w / 2, y0: t.h / 2 - (r.y + r.h) / t.px, y1: t.h / 2 - r.y / t.px });
  const wider = (r: Rect, px: number, t: TableView): Rect => ({ x0: r.x0 - px / t.px, y0: r.y0 - px / t.px, x1: r.x1 + px / t.px, y1: r.y1 + px / t.px });
  const busy = (t: TableView, zones = BUSY): Rect[] =>
    zonesIn(mount, zones)
      .map((r) => boxOf(r, t))
      .filter((b) => b.x1 > -t.w / 2 && b.x0 < t.w / 2 && b.y1 > -t.h / 2 && b.y0 < t.h / 2);

  const shapes = (l: readonly Die[]): DieKind[] => l.flatMap((d) => d.parts.map((p) => p.shape));
  /** `room` : place que prendra le bandeau, px². */
  const freshView = (l: readonly Die[], room = 0): TableView => {
    const { w, h } = size();
    const zones = zonesIn(mount, BUSY).reduce((a, r) => a + Math.max(0, Math.min(w, r.x + r.w) - Math.max(0, r.x)) * Math.max(0, Math.min(h, r.y + r.h) - Math.max(0, r.y)), room);
    return gl!.tableFor(w, h, shapes(l), Math.max(0.3, 1 - zones / (w * h)));
  };
  const tighter = (t: TableView): TableView => ({ px: t.px * 0.75, w: t.w / 0.75, h: t.h / 0.75, eye: [0, t.eye[1] / 0.75, t.eye[2] / 0.75] });

  const paint = (): boolean => {
    if (gl === null || view === null) return false;
    const { w, h } = size();
    const px = drawSize(w, h, (win.devicePixelRatio || 1) * (phase === "rolling" || phase === "held" ? fine : 1));
    const image = gl.draw(dice, view, px);
    if (image === null) return false;
    if (canvas.width !== px.w || canvas.height !== px.h) {
      canvas.width = px.w;
      canvas.height = px.h;
    }
    const g = canvas.getContext("2d");
    g?.clearRect(0, 0, px.w, px.h);
    g?.drawImage(image, 0, 0);
    return true;
  };
  const stop = (): void => {
    cancelAnimationFrame(frame);
    frame = 0;
  };
  const enter = (): void => {
    win.clearTimeout(fading);
    fading = undefined;
    const before = showing.get(mount);
    if (before !== me) before?.leave();
    showing.set(mount, me);
    if (layer.parentNode !== mount) mount.append(layer, deps.banner);
  };
  /** Dés retirés ; `results` reste lisible dans la fenêtre. */
  const leave = (p: "away" | "flat", results: readonly DieResult[] | null): void => {
    order++;
    stop();
    drop?.();
    drop = null;
    roll = null;
    view = null;
    if (showing.get(mount) === me) showing.delete(mount);
    deps.sound()?.rest();
    show(p, results);
    deps.banner.remove();
    if (layer.parentNode === null || fading !== undefined) return;
    fading = win.setTimeout(() => {
      fading = undefined;
      layer.remove();
      canvas.width = canvas.height = 0;
      gl?.release();
    }, FADE_MS);
  };
  const flat = (results: readonly DieResult[] | null): void => leave(results === null ? "away" : "flat", results);

  /** Milieu vu de chaque dé posé, en px du tableau ; écrit sur la toile (`data-dice-at`) pour les essais navigateur. */
  const centres = (): string => {
    const [g, t] = [gl!, view!];
    return dice.map((d) => g.outline(t, d.skin.shape, d.pose)).map((o) => `${Math.round(((o.x0 + o.x1) / 2 + t.w / 2) * t.px)},${Math.round((t.h / 2 - (o.y0 + o.y1) / 2) * t.px)}`).join(" ");
  };
  /** Taille d'un dé du bandeau, donnée au style : lisible du fond de la salle, sans prendre toute une petite tablette. */
  const big = (): number => {
    const { w, h } = size();
    return Math.round(Math.min(112, Math.max(48, Math.min(w, h) * 0.085)));
  };
  /** OU32 : le meilleur des essais, du plus grand bandeau au plus petit : le premier qui ne couvre rien, sinon le premier sur une barre. */
  const leastOn = <T extends { readonly on: Spot["on"] }>(tries: readonly T[]): T | undefined => tries.find((p) => p.on === 0) ?? tries.find((p) => p.on === 1) ?? tries.at(-1);
  /** Place du bandeau : jamais sur `never` (dés, fenêtres) s'il y a mieux, sur une barre faute de place, en haut au milieu de
   *  préférence. */
  const spotFor = (bw: number, bh: number, never: readonly Rect[], bars: readonly Rect[], t: TableView): Spot => {
    const { w, h } = size();
    const [mx, my] = [Math.max(0, w - bw - 16), Math.max(0, h - bh - 16)];
    let best = { x: Math.min(16, mx), y: Math.min(16, my), cost: Infinity, on: 0 as Spot["on"] };
    for (let y = Math.min(16, my); y <= my; y += 12)
      for (let x = Math.min(16, mx); x <= mx; x += 12) {
        const b = boxOf({ x, y, w: bw, h: bh }, t);
        const over = (l: readonly Rect[]): number =>
          l.reduce((a, r) => a + Math.max(0, Math.min(b.x1, r.x1) - Math.max(b.x0, r.x0)) * Math.max(0, Math.min(b.y1, r.y1) - Math.max(b.y0, r.y0)), 0) / ((b.x1 - b.x0) * (b.y1 - b.y0));
        const hidden = over(never);
        // Mordre même un peu sur un dé coûte plus que couvrir des barres entières (OU10).
        const barred = over(bars);
        const cost = (hidden > 0 ? 1000 : 0) + hidden * 100 + (barred > 0 ? 1 : 0) + barred * 8 + (Math.abs(x + bw / 2 - w / 2) / w + y / h) / 2;
        if (cost < best.cost) best = { x, y, cost, on: hidden > 0 ? 2 : barred > 0 ? 1 : 0 };
      }
    return best;
  };
  /** Taille du bandeau tel qu'il est ; null : le calcul ne tient pas sur une ligne de cette taille. */
  const bannerSize = (): BannerSize | null => ([...deps.banner.children].some((c) => c.scrollWidth > c.clientWidth) ? null : { w: deps.banner.offsetWidth, h: deps.banner.offsetHeight });
  /** Taille du bandeau de ce résultat, pour chaque `data-fit` ; il est dans la page, mais caché. */
  const bannerSizes = (results: readonly DieResult[]): (BannerSize | null)[] => {
    deps.banner.style.setProperty("--rb-dice-big", `${big()}px`);
    if (deps.banner.parentNode !== mount) mount.append(deps.banner);
    deps.sketch(results);
    const sizes = FITS.map((f) => {
      deps.banner.dataset["fit"] = String(f);
      return bannerSize();
    });
    deps.sketch(null);
    return sizes;
  };
  /** Place gardée pour le bandeau pendant le jet, hors des dés immobiles ; aucune si elle cacherait quelque chose. */
  const bannerRoom = (t: TableView, sizes: readonly (BannerSize | null)[], still: readonly Rect[]): Rect | null => {
    const never = [...still.map((r) => wider(r, BESIDE, t)), ...busy(t, WINDOWS)];
    const best = leastOn(sizes.flatMap((s) => (s === null ? [] : [{ ...spotFor(s.w, s.h, never, busy(t), t), w: s.w, h: s.h }])));
    return best === undefined || best.on === 2 ? null : wider(boxOf(best, t), BESIDE, t);
  };
  const placeBanner = (): void => {
    if (gl === null || view === null) return;
    const t = view;
    const never = [...dice.map((d) => wider(gl!.outline(t, d.skin.shape, d.pose), BESIDE - 1, t)), ...busy(t, WINDOWS)];
    const bars = busy(t);
    const fits = FITS.flatMap((fit) => {
      deps.banner.dataset["fit"] = String(fit);
      const size = bannerSize();
      if (size === null && fit !== FITS.at(-1)) return [];
      return [{ ...spotFor(size?.w ?? deps.banner.offsetWidth, size?.h ?? deps.banner.offsetHeight, never, bars, t), fit }];
    });
    const p = leastOn(fits)!;
    deps.banner.dataset["fit"] = String(p.fit);
    deps.banner.style.left = `${Math.round(p.x)}px`;
    deps.banner.style.top = `${Math.round(p.y)}px`;
  };
  /** Contour vu de chaque corps posé, en px du tableau. */
  const seen = (): WindowRect[] => {
    const [g, t] = [gl!, view!];
    return dice.map((d) => g.outline(t, d.skin.shape, d.pose)).map((o) => ({ x: (o.x0 + t.w / 2) * t.px, y: (t.h / 2 - o.y1) * t.px, w: (o.x1 - o.x0) * t.px, h: (o.y1 - o.y0) * t.px }));
  };
  const invite = (): void => {
    if (!whole || deps.reducedMotion()) return;
    for (const b of seen()) {
      const r = doc.createElement("span");
      r.className = "rb-dice-ring";
      r.dataset["diceRing"] = "";
      const d = Math.max(b.w, b.h) + 2 * RING_GAP;
      Object.assign(r.style, { left: `${b.x + (b.w - d) / 2}px`, top: `${b.y + (b.h - d) / 2}px`, width: `${d}px`, height: `${d}px` });
      rings.push(r);
    }
    layer.append(...rings);
  };
  const settle = (): void => {
    stop();
    roll = null;
    layer.dataset["diceAt"] = centres();
    layer.dataset["diceBox"] = seen().map((r) => [r.x, r.y, r.w, r.h].map(Math.round).join(",")).join(" ");
    show("rested", readable());
    if (fine < 1) paint();
    placeBanner();
    invite();
    deps.sound()?.rest();
    restedAt = performance.now();
  };
  /** Pose du jet à `t` ; faux si la 3D a disparu. */
  const pose = (t: number): boolean => {
    const r = roll!;
    r.which.forEach((d, i) => (dice[d]!.pose = gl!.poseAt(r.plan, i, t)));
    return paint();
  };
  const step = (now: number): void => {
    const r = roll;
    if (r === null) return;
    if (r.last !== null) {
      slow = now - r.last > SLOW_MS ? slow + 1 : 0;
      if (slow >= 3 && fine > COARSEST) {
        fine = Math.max(COARSEST, fine * 0.75);
        slow = 0;
      }
      r.t += Math.min(MAX_ADVANCE_S, (now - r.last) / 1000);
    }
    r.last = now;
    if (!pose(r.t)) return flat(readable());
    const { impacts } = r.plan;
    for (; r.heard < impacts.length && impacts[r.heard]!.t <= r.t; r.heard++) deps.sound()?.hit(impacts[r.heard]!.on, impacts[r.heard]!.strength);
    if (r.t >= r.plan.duration) return settle();
    frame = requestAnimationFrame(step);
  };
  /** Termine le jet tout de suite, sans les chocs restants. */
  const finish = (): void => {
    if (roll === null) return;
    if (pose(roll.plan.duration)) settle();
    else flat(readable());
  };

  /** Premier jet valable de `asks`, essayés dans l'ordre, chacun sur sa part d'attente ; la page garde la main entre deux
   *  mouvements. undefined : un autre ordre est arrivé. */
  const search = async (mine: number, asks: readonly (() => ThrowRequest)[]): Promise<{ plan: ThrowPlan; table: TableView } | null | undefined> => {
    const t0 = performance.now();
    let since = t0;
    for (const [i, ask] of asks.entries()) {
      const r = ask();
      const tries = gl!.throwTries(r);
      for (;;) {
        const next = tries.next();
        if (next.done === true) {
          if (next.value !== null) return { plan: next.value, table: r.table };
          break;
        }
        const now = performance.now();
        if (now - t0 > (PATIENCE_MS * (i + 1)) / asks.length) break;
        if (now - since < STINT_MS) continue;
        await new Promise((go) => win.setTimeout(go, 0));
        if (mine !== order) return undefined;
        if (gl === null || !gl.available()) return null; // 3D perdue pendant le calcul : résultat à plat
        since = performance.now();
      }
    }
    return null;
  };
  /** Lance les dés `which` de la table, les autres immobiles. */
  const launch = async (which: readonly number[], hand: Hand, starts: boolean, hop: boolean, sizes: readonly (BannerSize | null)[]): Promise<void> => {
    const mine = order;
    const t = view!;
    const request = (table: TableView, boxes: readonly Rect[], keep: readonly Rect[]): ThrowRequest => ({
      dice: which.map((i) => ({ kind: dice[i]!.skin.shape, face: dice[i]!.face, ...(starts ? { start: dice[i]!.pose } : {}) })),
      still: dice.flatMap((d, i) => (which.includes(i) ? [] : [{ kind: d.skin.shape, pose: d.pose }])),
      table,
      boxes,
      keep,
      launch: { from: toTable(hand.at.x, hand.at.y, table), hop, ...(hand.velocity === undefined ? {} : { velocity: { x: hand.velocity.x / table.px, y: -hand.velocity.y / table.px } }) },
      random: deps.random,
    });
    const [own, o] = [deps.hand().getBoundingClientRect(), mount.getBoundingClientRect()];
    const all = busy(t);
    const small = tighter(t);
    const still = dice.flatMap((d, i) => (which.includes(i) ? [] : [gl!.outline(t, d.skin.shape, d.pose)]));
    /** Demande qui laisse sa place au bandeau, à sa plus grande taille qui en trouve une ; aucune s'il n'en a pas. */
    const beside = (table: TableView, boxes: readonly Rect[], others: readonly Rect[]): (() => ThrowRequest)[] => {
      const room = bannerRoom(table, sizes, others);
      return room === null ? [] : [() => request(table, boxes, [room])];
    };
    const smaller = tighter(small);
    const found = await search(mine, [
      ...beside(t, all, still),
      // Tableau très encombré : des dés plus petits, plutôt que cachés sous un panneau.
      ...(starts ? [() => request(t, all, [])] : [...beside(small, busy(small), []), ...beside(smaller, busy(smaller), []), () => request(smaller, busy(smaller), [])]),
      () => request(t, [boxOf({ x: own.left - o.left, y: own.top - o.top, w: own.width, h: own.height }, t)], []),
    ]);
    if (found === undefined || mine !== order) return;
    if (found === null) return flat(readable());
    view = found.table;
    stop();
    roll = { plan: found.plan, which, t: 0, last: null, heard: 0 };
    enter();
    show("rolling", null);
    if (!pose(0)) return flat(readable());
    frame = requestAnimationFrame(step);
  };

  /** 3D prête, ou null. */
  const ready = async (mine: number): Promise<boolean> => {
    if (deps.reducedMotion()) return false;
    gl ??= await deps.load().catch(() => null);
    if (disposed) return false;
    if (gl !== null && off === null) off = gl.onLost(() => {
      if (layer.parentNode !== null && phase !== "away" && phase !== "flat") flat(readable());
    });
    return mine === order && gl !== null && gl.available() && mount.clientWidth > 0;
  };
  let off: (() => void) | null = null;
  const same = (l: readonly Die[]): boolean => thrown.length === l.length && l.every((d, i) => thrown[i] === d);
  const pictures = (l: readonly Die[]) => l.flatMap((d) => d.parts.flatMap((p) => p.faces.flatMap((f) => (f.mark.type === "image" ? [f.mark.picture] : []))));
  const windowHand = (): Hand => {
    const r = deps.hand().getBoundingClientRect();
    return { at: { x: r.left + r.width / 2, y: r.top + r.height / 2 } };
  };

  const throwAll = async (l: readonly Die[], hand: Hand, held: boolean): Promise<void> => {
    const mine = ++order;
    // Les dés posés repartent de leur place ; sinon ils sortent de la fenêtre.
    const starts = held || (phase === "rested" && same(l));
    whole = true;
    const results = rollResults(l, deps.random);
    deps.sound()?.unlock();
    if (!starts) drawn = false;
    show("waiting", null);
    await Promise.all(pictures(l).map((p) => p.ready()));
    const ok = await ready(mine);
    if (mine !== order || disposed) return;
    if (!ok) return flat(results);
    const sizes = bannerSizes(results);
    const first = sizes.find((x) => x !== null);
    if (!starts) view = freshView(l, first === undefined ? 0 : first.w * first.h);
    drawn = true;
    thrown = l;
    const before = dice;
    dice = results.flatMap((r, die) => r.die.parts.map((skin, p) => ({ die, skin, face: r.faces[p]! }))).map((d, i): OnTable => ({ ...d, pose: starts ? before[i]!.pose : { pos: [0, 0, -9], quat: [0, 0, 0, 1] } }));
    void launch(dice.map((_, i) => i), hand, starts, false, sizes);
  };
  /** Corps du même dé que le corps `i`. */
  const mates = (i: number): number[] => dice.flatMap((d, j) => (d.die === dice[i]!.die ? [j] : []));
  const again = (i: number, hand: Hand, hop: boolean): void => {
    order++;
    whole = false;
    deps.sound()?.unlock();
    const which = mates(i);
    const [r] = rollResults([thrown[dice[i]!.die]!], deps.random);
    which.forEach((j, p) => (dice[j] = { ...dice[j]!, face: r!.faces[p]! }));
    show("waiting", null);
    void launch(which, hand, true, hop, bannerSizes(readable()!));
  };

  /** Suit le doigt avec les dés `which` en main ; `done` reçoit la vitesse du lâcher, ou null si le geste est abandonné. */
  const carry = (e: PointerEvent, begin: (m: PointerEvent) => boolean, which: () => readonly number[], tap: () => void, done: (h: Hand | null) => void): void => {
    let at = { x: e.clientX, y: e.clientY };
    let past: { x: number; y: number; t: number }[] = [];
    let turn = 0;
    let holding = false;
    const source = e.currentTarget as HTMLElement | null;
    const swing = (): void => {
      if (gl === null || view === null || phase !== "held") return;
      const l = which();
      const spots = gl.handful(view, l.map((i) => dice[i]!.skin.shape), toTable(at.x, at.y, view), turn);
      const v = past.length < 2 ? 0 : Math.hypot(past.at(-1)!.x - past[0]!.x, past.at(-1)!.y - past[0]!.y) / FLICK_MS;
      turn += 0.03 + v * 0.05;
      l.forEach((d, i) => {
        const p = dice[d]!.pose;
        const ease = (a: number, b: number): number => a + (b - a) * 0.35;
        dice[d]!.pose = { pos: [ease(p.pos[0], spots[i]!.x), ease(p.pos[1], spots[i]!.y), ease(p.pos[2], HELD)], quat: gl!.tumble(p.quat, i, 0.06 + v * 0.12) };
      });
      if (!paint()) return flat(readable());
      frame = requestAnimationFrame(swing);
    };
    const cancel = startPointerGesture(e, {
      barrel: true,
      move: (m) => {
        const t = performance.now();
        at = { x: m.clientX, y: m.clientY };
        past = [...past, { ...at, t }].filter((p) => t - p.t <= FLICK_MS);
        if (!holding && begin(m)) {
          holding = true;
          stop();
          enter();
          show("held", null);
          frame = requestAnimationFrame(swing);
        }
      },
      finish: (u, dragged) => {
        drop = null;
        stop();
        // Souris et stylet : le bouton gardait le pointeur, un clic suit le lâcher ; il finirait le jet à peine parti.
        if (dragged && source !== null) {
          const swallow = (c: Event): void => {
            c.preventDefault();
            c.stopImmediatePropagation();
          };
          source.addEventListener("click", swallow, { capture: true, once: true });
          win.setTimeout(() => source.removeEventListener("click", swallow, true), 80);
        }
        if (u === null) return done(null);
        if (!dragged) return tap();
        const t = performance.now();
        const recent = past.filter((p) => t - p.t <= FLICK_MS);
        const [a, b] = [recent[0], recent.at(-1)];
        const dt = a === undefined ? 0 : (t - a.t) / 1000;
        done({ at, velocity: a === undefined || b === undefined || dt < 0.008 ? { x: 0, y: 0 } : { x: (b.x - a.x) / dt, y: (b.y - a.y) / dt } });
      },
    });
    drop = cancel;
  };

  layer.addEventListener("pointerdown", (e) => {
    e.preventDefault(); // le focus reste dans la fenêtre : Espace relance
    e.stopPropagation();
    if (phase === "rolling") return finish();
    if (phase !== "rested" || drop !== null || view === null || gl === null || !isPress(e)) return;
    // Heure du toucher, pas de son traitement : posé avant l'arrêt, il visait le jet.
    const since = Math.min(e.timeStamp || Infinity, performance.now()) - restedAt;
    if (since < 0) return;
    const p = toTable(e.clientX, e.clientY, view);
    // Un peu de marge autour du dé, pour le doigt ; le plus proche d'abord.
    const near = dice
      .map((d, i) => {
        const o = gl!.outline(view!, d.skin.shape, d.pose);
        return { i, d: Math.hypot(p.x - (o.x0 + o.x1) / 2, p.y - (o.y0 + o.y1) / 2), r: Math.max(o.x1 - o.x0, o.y1 - o.y0) / 2 + 0.12 };
      })
      .filter((x) => x.d < x.r)
      .sort((a, b) => a.d - b.d)[0];
    const finger: Hand = { at: { x: e.clientX, y: e.clientY } };
    if (near === undefined) {
      if (since < GRACE_MS) return;
      carry(e, () => false, () => [], () => leave("away", readable()), (h) => h !== null && leave("away", readable()));
      return;
    }
    carry(e, () => true, () => mates(near.i), () => again(near.i, finger, true), (h) => (h === null ? finishHeld(mates(near.i)) : again(near.i, h, false)));
  });
  /** Geste abandonné dés en main : ils tombent là où ils sont. */
  const finishHeld = (which: readonly number[]): void => {
    if (phase !== "held") return;
    if (which.length < dice.length) again(which[0]!, windowHand(), true);
    else void throwAll(thrown, windowHand(), true);
  };
  for (const type of ["pointermove", "pointerup", "click", "dblclick", "contextmenu", "wheel", "touchstart", "touchend"] as const)
    layer.addEventListener(type, (e) => {
      if (e.cancelable && type !== "pointermove" && type !== "pointerup") e.preventDefault();
      e.stopPropagation();
    }, { passive: false });

  // Tableau redimensionné : les places calculées ne valent plus.
  const watch = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => {
    const { w, h } = size();
    if (view === null || phase === "away" || phase === "flat") return;
    if (Math.abs(w / view.px - view.w) > 0.02 || Math.abs(h / view.px - view.h) > 0.02) leave("away", readable());
  });
  watch?.observe(mount);

  const me = { leave: () => leave("away", readable()), taken: () => (phase === "rested" && gl !== null && view !== null ? seen() : []) };
  return {
    roll(l) {
      if (phase === "rolling") return finish();
      if (phase === "waiting" || phase === "held") return;
      void throwAll(l, windowHand(), false);
    },
    grab(l, e) {
      if (!isPress(e)) return;
      // Bouton latéral tenu : aucun clic ne suit, le toucher jette (ou finit le jet) lui-même.
      const tap = e.button > 0 ? () => this.roll(l) : () => undefined;
      if (phase === "rolling") return tap();
      if (phase === "waiting" || phase === "held" || drop !== null) return;
      const mine = order;
      void ready(mine);
      const bodies = l.flatMap((d, die) => d.parts.map((skin) => ({ die, skin })));
      carry(
        e,
        (m) => {
          if (gl === null || !gl.available() || deps.reducedMotion() || pictures(l).some((p) => p.image() === null)) return false;
          view = freshView(l);
          const at = toTable(m.clientX, m.clientY, view);
          drawn = false;
          thrown = l;
          dice = bodies.map((b, i) => ({ ...b, face: 1, pose: { pos: [at.x, at.y, HELD], quat: gl!.tumble([0, 0, 0, 1], i, i + 1) } }));
          return true;
        },
        () => bodies.map((_, i) => i),
        tap, // un simple toucher : le clic du bouton jette
        (h) => {
          if (h === null) finishHeld(bodies.map((_, i) => i));
          else void throwAll(l, h, phase === "held");
        },
      );
    },
    tidy: () => {
      if (phase !== "away" && phase !== "flat") leave("away", readable());
    },
    refit: () => {
      if (phase === "rested") placeBanner();
    },
    taken: () => showing.get(mount)?.taken() ?? [],
    clear: () => leave("away", null),
    dispose() {
      if (disposed) return;
      disposed = true;
      const shown = layer.parentNode !== null;
      leave("away", null);
      win.clearTimeout(fading);
      layer.remove();
      deps.banner.remove();
      watch?.disconnect();
      off?.();
      if (shown) gl?.release();
    },
  };
}
