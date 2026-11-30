// OH13 (#16, #24, #27, #28, 0368) : loupe, outil de la séance (jamais écrite dans le document). Elle repeint la page par le
// chemin vectoriel du moteur (`engine.paintMagnified` : même code de dessin que l'écran, fond PDF ou image compris) à
// l'échelle du grossissement : net à ×4. La traînée du laser et le trait en cours ne sont pas grossis (H2-5).
import { Show, createEffect, on, onCleanup, type JSX } from "solid-js";
import type { Bounds } from "../core/api";
import { loupeHandle, moveLoupe, pinchZoom, resizeLoupe, zoomStep, type Loupe } from "../covers/loupe";
import type { CoverPartProps } from "./CoverLayer";
import { IconButton } from "./IconButton";
import { INSTRUMENT_KEYS } from "./InstrumentLayer";
import { startPointerGesture } from "./pointer-gesture";

export const LOUPE_STEP_PX = 20;
export const LOUPE_BIG_STEP_PX = 100;
export const LOUPE_SIZE_STEP_PX = 20;

/** Peintre du moteur : vrai si la page a été peinte dans `ctx` pour `rect` (px de la scène) à `scale` px par px de la scène. */
export type LoupePaint = (ctx: CanvasRenderingContext2D, rect: Bounds, scale: number) => boolean;

/** Repeint `dst` (2r × dpr de côté) avec le carré de la scène sous la loupe, agrandi par `zoom`. */
export function paintLoupe(dst: HTMLCanvasElement, paint: LoupePaint, l: Loupe, dpr: number): void {
  const side = Math.round(2 * l.r * dpr);
  if (dst.width !== side) dst.width = side;
  if (dst.height !== side) dst.height = side;
  const ctx = dst.getContext("2d");
  if (ctx === null) return;
  ctx.imageSmoothingQuality = "high";
  ctx.clearRect(0, 0, side, side);
  const half = l.r / l.zoom;
  paint(ctx, { x0: l.x - half, y0: l.y - half, x1: l.x + half, y1: l.y + half }, side / (2 * half));
}

export function LoupePart(p: CoverPartProps): JSX.Element {
  let canvas: HTMLCanvasElement | undefined;
  let zone: HTMLDivElement | undefined;
  const touches = new Map<number, readonly [number, number]>();
  let pinch: { readonly z0: Loupe["zoom"]; readonly d0: number } | null = null;
  const loupe = (): Loupe | null => p.store().loupe();
  const set = (l: Loupe | null): void => p.store().setLoupe(l);
  const dpr = (): number => p.mount.ownerDocument.defaultView?.devicePixelRatio || 1;
  const repaint = (): void => {
    const l = loupe();
    if (l === null || canvas === undefined) return;
    const e = p.engine();
    paintLoupe(canvas, (ctx, rect, scale) => e.paintMagnified(ctx, rect, scale), l, dpr());
  };
  // Au plus un redessin par image : caméra, état et loupe relus, un seul `requestAnimationFrame` en attente.
  createEffect(() => {
    p.tick();
    loupe();
    const win = p.mount.ownerDocument.defaultView;
    const id = win?.requestAnimationFrame?.(repaint);
    onCleanup(() => {
      if (id !== undefined) win?.cancelAnimationFrame?.(id);
    });
  });
  const dist = (): number => {
    const [a, b] = [...touches.values()];
    return a !== undefined && b !== undefined ? Math.hypot(a[0] - b[0], a[1] - b[1]) : 0;
  };
  const onDown = (e: PointerEvent, how: "move" | "size"): void => {
    const l0 = loupe();
    if (l0 === null || e.button > 0) return;
    e.preventDefault();
    e.stopPropagation();
    touches.set(e.pointerId, p.toStage(e));
    if (touches.size === 2) pinch = { z0: l0.zoom, d0: dist() };
    let prev = p.toStage(e);
    startPointerGesture(e, {
      move(m) {
        const pt = p.toStage(m);
        touches.set(m.pointerId ?? e.pointerId, pt);
        const l = loupe();
        if (l === null) return;
        if (pinch !== null && touches.size === 2) {
          if (pinch.d0 > 0) set({ ...l, zoom: pinchZoom(pinch.z0, dist() / pinch.d0) });
          prev = pt;
          return;
        }
        if (how === "move") set(moveLoupe(l, pt[0] - prev[0], pt[1] - prev[1]));
        else set(resizeLoupe(l, Math.hypot(pt[0] - l.x, pt[1] - l.y)));
        prev = pt;
      },
      finish() {
        touches.delete(e.pointerId);
        if (touches.size < 2) pinch = null;
      },
    });
  };
  const onKey = (e: KeyboardEvent): void => {
    const l = loupe();
    if (l === null || e.defaultPrevented) return;
    const ctrl = e.ctrlKey || e.metaKey;
    const step = e.shiftKey ? LOUPE_BIG_STEP_PX : LOUPE_STEP_PX;
    const arrows: Record<string, readonly [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const dir = arrows[e.key];
    if (!ctrl && e.key === "Escape") {
      set(null);
      p.stage().focus();
    } else if (ctrl && (e.key === "ArrowUp" || e.key === "ArrowDown")) set(resizeLoupe(l, l.r + (e.key === "ArrowUp" ? 1 : -1) * LOUPE_SIZE_STEP_PX));
    else if (!ctrl && !e.altKey && dir !== undefined) set(moveLoupe(l, dir[0] * step, dir[1] * step));
    else if (!ctrl && (e.key === "+" || e.key === "=")) set({ ...l, zoom: zoomStep(l.zoom, 1) });
    else if (!ctrl && (e.key === "-" || e.key === "−")) set({ ...l, zoom: zoomStep(l.zoom, -1) });
    else {
      if (!ctrl && INSTRUMENT_KEYS.has(e.key) && e.key !== "Tab") e.stopPropagation();
      return;
    }
    e.preventDefault();
    e.stopPropagation();
  };
  createEffect(
    on(
      () => p.store().focus(),
      (f) => {
        if (f !== "magnifier") return;
        queueMicrotask(() => {
          zone?.focus();
          p.store().requestFocus(null);
        });
      },
    ),
  );
  const px = (v: number): string => `${Math.round(v)}px`;
  return (
    <Show when={loupe()}>
      {(l) => (
        <>
          <div
            class="rb-cover-loupe rb-cover-ctl"
            data-cover-loupe
            data-cover-ctl
            role="group"
            aria-label={`Loupe, ×${l().zoom}`}
            tabindex="0"
            style={{ left: px(l().x - l().r), top: px(l().y - l().r), width: px(2 * l().r), height: px(2 * l().r) }}
            ref={(el) => {
              zone = el;
              el.addEventListener("pointerdown", (ev) => onDown(ev, "move"));
              el.addEventListener("keydown", onKey);
            }}
          >
            <canvas ref={canvas} class="rb-cover-loupe-canvas" />
          </div>
          <div
            class="rb-cover-handle rb-cover-ctl"
            data-cover-loupe-handle
            data-cover-ctl
            aria-hidden="true"
            style={{ left: px(loupeHandle(l())[0]), top: px(loupeHandle(l())[1]) }}
            ref={(el) => el.addEventListener("pointerdown", (ev) => onDown(ev, "size"))}
          />
          <div
            class="rb-cover-loupe-zoom"
            data-cover-loupe-zoom
            aria-hidden="true"
            style={{ left: px(l().x - l().r * Math.SQRT1_2), top: px(l().y + l().r * Math.SQRT1_2) }}
          >
            {`×${l().zoom}`}
          </div>
          <div class="rb-cover-loupe-close rb-bar rb-cover-ctl" data-cover-ctl style={{ left: px(l().x + l().r * Math.SQRT1_2 - 28), top: px(l().y - l().r * Math.SQRT1_2 - 28) }}>
            <IconButton
              icon="close"
              label="Fermer"
              attrs={{ "data-cover-loupe-close": "" }}
              onPress={() => {
                set(null);
                p.stage().focus();
              }}
            />
          </div>
        </>
      )}
    </Show>
  );
}
