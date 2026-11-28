// OH12 (DA-4) : plein écran du mode Présenter. Navigateur : API Fullscreen sur documentElement ; coque : fenêtre Tauri.
// Un refus rend faux : la présentation continue sans plein écran (iPhone, navigateur qui refuse).
import type { TauriWindow } from "./host-tauri";

export interface FullscreenPort {
  enter(): Promise<boolean>;
  exit(): Promise<void>;
  onLeave(cb: () => void): () => void;
}

export function webFullscreen(doc: Document): FullscreenPort {
  let ours = false;
  const leaves = new Set<() => void>();
  const onChange = (): void => {
    if (doc.fullscreenElement !== null || !ours) return;
    ours = false;
    for (const cb of [...leaves]) cb();
  };
  doc.addEventListener("fullscreenchange", onChange);
  return {
    async enter() {
      const el = doc.documentElement as HTMLElement & { requestFullscreen?: () => Promise<void> };
      if (doc.fullscreenEnabled !== true || typeof el.requestFullscreen !== "function") return false;
      try {
        await el.requestFullscreen();
        ours = true;
        return true;
      } catch {
        return false;
      }
    },
    async exit() {
      const was = ours;
      ours = false;
      if (was && doc.fullscreenElement !== null) await doc.exitFullscreen().catch(() => undefined);
    },
    onLeave(cb) {
      leaves.add(cb);
      return () => leaves.delete(cb);
    },
  };
}

export function tauriFullscreen(win: Pick<TauriWindow, "setFullscreen" | "isFullscreen" | "onResized">): FullscreenPort {
  let ours = false;
  const leaves = new Set<() => void>();
  void win
    .onResized(() => {
      if (!ours) return;
      void win.isFullscreen().then((full) => {
        if (full || !ours) return;
        ours = false;
        for (const cb of [...leaves]) cb();
      });
    })
    .catch(() => undefined);
  return {
    async enter() {
      try {
        await win.setFullscreen(true);
        ours = true;
        return true;
      } catch {
        return false;
      }
    },
    async exit() {
      if (!ours) return;
      ours = false;
      await win.setFullscreen(false).catch(() => undefined);
    },
    onLeave(cb) {
      leaves.add(cb);
      return () => leaves.delete(cb);
    },
  };
}
