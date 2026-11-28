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
  // T9 (M4) : demande retenue avant l'attente ; une sortie pendant l'attente quitte le plein écran à la résolution.
  let wanted = false;
  const leaves = new Set<() => void>();
  const onChange = (): void => {
    if (doc.fullscreenElement !== null || !ours) return;
    ours = false;
    for (const cb of [...leaves]) cb();
  };
  doc.addEventListener("fullscreenchange", onChange);
  return {
    async enter() {
      // Plein écran de l'utilisateur avant la présentation : gardé, jamais quitté par elle.
      if (doc.fullscreenElement !== null) return true;
      const el = doc.documentElement as HTMLElement & { requestFullscreen?: () => Promise<void> };
      if (doc.fullscreenEnabled !== true || typeof el.requestFullscreen !== "function") return false;
      wanted = true;
      try {
        await el.requestFullscreen();
      } catch {
        wanted = false;
        return false;
      }
      if (!wanted) {
        if (doc.fullscreenElement !== null) await doc.exitFullscreen().catch(() => undefined);
        return false;
      }
      ours = true;
      return true;
    },
    async exit() {
      wanted = false;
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
  let wanted = false; // T9 (M4) : comme `webFullscreen`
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
      wanted = true;
      // Fenêtre déjà en plein écran avant la présentation : gardée, jamais quittée par elle.
      if (await win.isFullscreen().catch(() => false)) return true;
      if (!wanted) return false;
      try {
        await win.setFullscreen(true);
      } catch {
        wanted = false;
        return false;
      }
      if (!wanted) {
        await win.setFullscreen(false).catch(() => undefined);
        return false;
      }
      ours = true;
      return true;
    },
    async exit() {
      wanted = false;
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
