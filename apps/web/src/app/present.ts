// OH12 (DA-6, cadrage #25 à #34) : contrôleur du mode Présenter, sans DOM. App décide ce qui est montré.
import type { Engine } from "../engine/engine";
import type { ItemStyle } from "../engine/item-style";
import { inEditable, type KeyLike } from "../engine/input/keys";
import type { FullscreenPort } from "../platform/fullscreen";

export type PresentEngine = Pick<Engine, "tool" | "setTool" | "nextPage" | "prevPage" | "fitPage" | "slideFrames" | "fitBounds" | "viewUntouched" | "presentFrame" | "itemStyle" | "setItemStyle">;
export interface PresenterDeps {
  readonly screen: FullscreenPort;
  readonly engine: () => PresentEngine;
  readonly f5: boolean;
  /** T9 (I3, #34) : entrée demandée par une touche (F5) ; l'App la fait passer par `leaveEditor`, comme Ctrl+Maj+Entrée. */
  readonly request?: () => void;
}
export interface Presenter {
  active(): boolean;
  /** OI68 (D24) : `from` = id du cadre où démarrer ; sans lui (ou inconnu) : le premier cadre de la page montrée. */
  enter(from?: string): void;
  /** OI68 : id du cadre montré, ou null (page sans cadre, présentation fermée). */
  shown(): string | null;
  exit(): void;
  key(e: KeyboardEvent): boolean;
  swipe(dir: "next" | "prev"): void;
  /** OS76 : la scène a changé de taille (plein écran pris ou rendu, parfois après que la demande est tenue). */
  resized(): void;
  /** OR90 (W1-9) : à un changement d'onglet ; la présentation de l'onglet quitté se termine. */
  follow(): void;
  onChange(cb: (on: boolean) => void): () => void;
}
export type PresentKey = "enter" | "next" | "prev" | "exit";
/** OS76 : après la sortie, temps laissé à la fenêtre pour rétrécir. */
const LEAVING_MS = 2000;
export const SWIPE = { minDx: 80, ratio: 2, maxMs: 700 } as const;

const NEXT = new Set(["ArrowRight", "ArrowDown", " ", "Spacebar", "PageDown"]);
const PREV = new Set(["ArrowLeft", "ArrowUp", "PageUp"]);

/** T9 (M6) : Espace sur un bouton ou un champ focalisé lui reste (la petite barre s'active au clavier). */
function onControl(t: unknown): boolean {
  const closest = (t as { closest?: unknown } | null)?.closest;
  return typeof closest === "function" && closest.call(t, "button, [role='button'], input, select, summary") !== null;
}

/** OH45 (#33), OH15, OH14 (#13) : focus sur un instrument posé, dans une fenêtre du hasard (Dés, Tirage au sort), sur la grande roue (OT88) ou
 *  dans la fenêtre du temps : leurs touches leur restent (flèches, Espace, Entrée, Échap…). Lu aussi par le Tab de la
 *  petite barre (PresentLayer). */
export const KEEPS_OWN_KEYS = "[data-instrument], [data-class-window], [data-wheel-board], [data-time-window], [data-record], [data-photo]";
function keepsOwnKeys(t: unknown): boolean {
  const closest = (t as { closest?: unknown } | null)?.closest;
  // Un sélecteur à la fois : le même texte que KEEPS_OWN_KEYS, sans dépendre de la liste séparée par une virgule.
  return typeof closest === "function" && KEEPS_OWN_KEYS.split(", ").some((sel) => closest.call(t, sel) !== null);
}

/** OH13 (#19, DA-5) : focus sur une commande du rideau, du projecteur ou de la loupe : flèches et Échap lui restent
 *  (premier Échap : ranger l'outil ; second : quitter). */
function onCover(t: unknown): boolean {
  const closest = (t as { closest?: unknown } | null)?.closest;
  return typeof closest === "function" && closest.call(t, "[data-cover-ctl]") !== null;
}

export function presentKey(e: KeyLike, on: boolean, f5: boolean): PresentKey | null {
  if (e.isComposing || inEditable(e.target)) return null;
  // T9 (M3) : dans l'application, F5 est pris aussi pendant la présentation (sans effet) : jamais de rechargement.
  const f5Key = f5 && e.key === "F5" && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey;
  if (f5Key) return "enter";
  if (!on) return null;
  // Pg suiv / Pg préc : l'instrument, la fenêtre du temps et les commandes de la couche (OH13) ne les prennent pas,
  // la page tourne.
  if ((keepsOwnKeys(e.target) || onCover(e.target)) && e.key !== "PageDown" && e.key !== "PageUp") return null;
  if (e.ctrlKey || e.metaKey || e.altKey) return null;
  if (e.key === "Escape") return "exit";
  if ((e.key === " " || e.key === "Spacebar") && onControl(e.target)) return null;
  if (NEXT.has(e.key)) return "next";
  if (PREV.has(e.key)) return "prev";
  return null;
}

export function swipeDir(dx: number, dy: number, ms: number): "next" | "prev" | null {
  if (ms > SWIPE.maxMs || Math.abs(dx) < SWIPE.minDx || Math.abs(dx) < SWIPE.ratio * Math.abs(dy)) return null;
  return dx < 0 ? "next" : "prev";
}

/** OS76 : prévient la présentation à chaque changement de taille de la scène, à l'image suivante : le moteur, prévenu par
 *  son propre observateur, a alors sa nouvelle taille. Rend la fonction qui débranche. */
export function watchPresentSize(presenter: Pick<Presenter, "resized">, stages: Element, win: Window & typeof globalThis): () => void {
  if (typeof win.ResizeObserver !== "function") return () => undefined;
  const ro = new win.ResizeObserver(() => void win.requestAnimationFrame(() => presenter.resized()));
  ro.observe(stages);
  return () => ro.disconnect();
}

export function createPresenter(deps: PresenterDeps): Presenter {
  let on = false;
  let before: { tool: string; inkFade: ItemStyle["inkFade"] } | null = null;
  /** OR90 (W1-9) : moteur de l'onglet présenté ; la sortie lui rend son état, même si un autre onglet est devenu actif. */
  let entered: PresentEngine | null = null;
  const subs = new Set<(on: boolean) => void>();
  let shown: string | null = null;
  /** OS76 : onglet qu'on vient de quitter, réajusté tant que la fenêtre rétrécit. */
  let left: { readonly engine: PresentEngine; readonly until: number } | null = null;
  /** Ajuste la vue au cadre montré, ou à la page entière s'il n'y en a pas (ou plus). */
  const fitShown = (): void => {
    const e = deps.engine();
    const f = shown === null ? undefined : e.slideFrames().find((x) => x.id === shown);
    if (f === undefined) e.fitPage(true);
    else e.fitBounds(f.rect);
  };
  /** OI68 (D24) : montre le cadre `id` ajusté à l'écran ; rien (null) : page entière, comme avant. */
  const show = (id: string | null): void => {
    const e = deps.engine();
    const f = id === null ? undefined : e.slideFrames().find((x) => x.id === id);
    if (f === undefined) {
      if (shown !== null) e.presentFrame(false, null);
      shown = null;
      e.fitPage(true); // OT35 : entière, même si l'onglet est en pleine largeur
      return;
    }
    shown = f.id;
    e.presentFrame(true, f.id);
    e.fitBounds(f.rect);
  };
  const tell = (): void => { for (const cb of [...subs]) cb(on); };
  const go = (dir: "next" | "prev"): void => {
    const e = deps.engine();
    const frames = e.slideFrames();
    const at = shown === null ? -1 : frames.findIndex((f) => f.id === shown);
    const near = frames[at + (dir === "next" ? 1 : -1)];
    // OI68 (D24) : un cadre voisin sur la page, sinon la page voisine (son premier cadre en avant, son dernier en arrière).
    if (at >= 0 && near !== undefined) return show(near.id);
    if (!(dir === "next" ? e.nextPage() : e.prevPage())) return;
    const there = e.slideFrames();
    show((dir === "next" ? there[0] : there[there.length - 1])?.id ?? null);
  };
  deps.screen.onLeave(() => { if (on) p.exit(); });
  const p: Presenter = {
    active: () => on,
    shown: () => shown,
    enter(from) {
      if (on) return;
      const e = deps.engine();
      entered = e;
      before = { tool: e.tool(), inkFade: e.itemStyle().inkFade };
      on = true;
      e.setTool("hand");
      const frames = e.slideFrames();
      show((frames.find((f) => f.id === from) ?? frames[0])?.id ?? null);
      tell();
      void deps.screen.enter().then(() => {
        if (on) fitShown();
      });
    },
    exit() {
      if (!on) return;
      on = false;
      const e = entered ?? deps.engine();
      entered = null;
      if (before !== null) {
        e.setTool(before.tool as Parameters<PresentEngine["setTool"]>[0]);
        // T9 (I2) : `setItemStyle` prévient `onItemStyle` (style gardé sur l'appareil) ; `patchOf` ignore `inkFade` :
        // aucune écriture sur la sélection.
        e.setItemStyle({ inkFade: before.inkFade });
      }
      before = null;
      void deps.screen.exit();
      shown = null;
      e.presentFrame(false, null);
      e.fitPage();
      left = { engine: e, until: Date.now() + LEAVING_MS };
      tell();
    },
    key(ev) {
      const k = presentKey(ev as unknown as KeyLike, on, deps.f5);
      if (k === null) return false;
      ev.preventDefault();
      if (ev.repeat === true && k === "enter") return true;
      if (k === "enter") {
        if (!on) (deps.request ?? p.enter)();
      } else if (k === "exit") p.exit();
      else go(k);
      return true;
    },
    swipe: (dir) => { if (on) go(dir); },
    resized() {
      if (on) {
        if (deps.engine().viewUntouched()) fitShown();
      } else if (left !== null && Date.now() < left.until && left.engine.viewUntouched()) left.engine.fitPage();
    },
    follow() {
      if (on && deps.engine() !== entered) p.exit();
    },
    onChange(cb) {
      subs.add(cb);
      return () => subs.delete(cb);
    },
  };
  return p;
}
