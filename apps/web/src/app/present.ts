// OH12 (DA-6, cadrage #25 à #34) : contrôleur du mode Présenter, sans DOM. App décide ce qui est montré.
import type { Engine } from "../engine/engine";
import type { ItemStyle } from "../engine/item-style";
import { inEditable, type KeyLike } from "../engine/input/keys";
import type { FullscreenPort } from "../platform/fullscreen";

export type PresentEngine = Pick<Engine, "tool" | "setTool" | "nextPage" | "prevPage" | "fitPage" | "itemStyle" | "adoptItemStyle">;
export interface PresenterDeps { readonly screen: FullscreenPort; readonly engine: () => PresentEngine; readonly f5: boolean }
export interface Presenter {
  active(): boolean;
  enter(): void;
  exit(): void;
  key(e: KeyboardEvent): boolean;
  swipe(dir: "next" | "prev"): void;
  onChange(cb: (on: boolean) => void): () => void;
}
export type PresentKey = "enter" | "next" | "prev" | "exit";
export const SWIPE = { minDx: 80, ratio: 2, maxMs: 700 } as const;

const NEXT = new Set(["ArrowRight", "ArrowDown", " ", "Spacebar", "PageDown"]);
const PREV = new Set(["ArrowLeft", "ArrowUp", "PageUp"]);

export function presentKey(e: KeyLike, on: boolean, f5: boolean): PresentKey | null {
  if (e.isComposing || inEditable(e.target)) return null;
  if (!on) return f5 && e.key === "F5" && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey ? "enter" : null;
  if (e.ctrlKey || e.metaKey || e.altKey) return null;
  if (e.key === "Escape") return "exit";
  if (NEXT.has(e.key)) return "next";
  if (PREV.has(e.key)) return "prev";
  return null;
}

export function swipeDir(dx: number, dy: number, ms: number): "next" | "prev" | null {
  if (ms > SWIPE.maxMs || Math.abs(dx) < SWIPE.minDx || Math.abs(dx) < SWIPE.ratio * Math.abs(dy)) return null;
  return dx < 0 ? "next" : "prev";
}

export function createPresenter(deps: PresenterDeps): Presenter {
  let on = false;
  let before: { tool: string; inkFade: ItemStyle["inkFade"] } | null = null;
  const subs = new Set<(on: boolean) => void>();
  const tell = (): void => { for (const cb of [...subs]) cb(on); };
  const go = (dir: "next" | "prev"): void => {
    const e = deps.engine();
    if (dir === "next" ? e.nextPage() : e.prevPage()) e.fitPage();
  };
  deps.screen.onLeave(() => { if (on) p.exit(); });
  const p: Presenter = {
    active: () => on,
    enter() {
      if (on) return;
      const e = deps.engine();
      before = { tool: e.tool(), inkFade: e.itemStyle().inkFade };
      on = true;
      e.setTool("hand");
      e.fitPage();
      tell();
      void deps.screen.enter().then(() => { if (on) deps.engine().fitPage(); });
    },
    exit() {
      if (!on) return;
      on = false;
      const e = deps.engine();
      if (before !== null) {
        e.setTool(before.tool as Parameters<PresentEngine["setTool"]>[0]);
        e.adoptItemStyle({ ...e.itemStyle(), inkFade: before.inkFade });
      }
      before = null;
      void deps.screen.exit();
      e.fitPage();
      tell();
    },
    key(ev) {
      const k = presentKey(ev as unknown as KeyLike, on, deps.f5);
      if (k === null) return false;
      ev.preventDefault();
      if (ev.repeat === true && k === "enter") return true;
      if (k === "enter") p.enter();
      else if (k === "exit") p.exit();
      else go(k);
      return true;
    },
    swipe: (dir) => { if (on) go(dir); },
    onChange(cb) {
      subs.add(cb);
      return () => subs.delete(cb);
    },
  };
  return p;
}
