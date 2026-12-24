// OH13 (#16, #24, #27, #28, 0368) : loupe, outil de la séance (jamais écrite dans le document). Elle repeint la page par le
// chemin vectoriel du moteur (`engine.paintMagnified` : même code de dessin que l'écran, fond PDF ou image compris) à
// l'échelle du grossissement : net à ×4. La traînée du laser et le trait en cours ne sont pas grossis (H2-5).
// F1 : le disque est monté sous l'ombre et le rideau (ce qui est caché le reste, #16), ses commandes au-dessus (#15) ; il se
// repeint aussi à chaque arrivée d'une tuile ou d'une image (`engine.onRedraw`), un seul rAF en attente.
import { Show, createEffect, onCleanup, type JSX } from "solid-js";
import type { Bounds } from "../core/api";
import { loupeHandle, moveLoupe, pinchZoom, resizeLoupe, zoomStep, type Loupe } from "../covers/loupe";
import type { CoverPartProps } from "./CoverLayer";
import { ARROWS, endCoverKey, useCoverFocus } from "./cover-part";
import { IconButton } from "./IconButton";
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

export interface LoupeParts {
  /** Disque grossi (déplacement, touches), monté sous l'ombre et le rideau. Hors de la classe `rb-cover-ctl` : il ne monte
   *  pas au-dessus du balayage en Présenter (il y montrerait ce que le rideau cache, #16) ; ses appuis restent
   *  (`data-cover-ctl`, molette relayée), sauf en Présenter où le balayage les prend : là, flèches et poignée. */
  readonly Lens: () => JSX.Element;
  /** Poignées de déplacement (haut gauche, pour le doigt en Présenter) et de taille, « ×n » et « Fermer », montés au-dessus du rideau. */
  readonly Controls: () => JSX.Element;
}

/** Disque et commandes d'une couche ; ils partagent les doigts posés (pincement à deux doigts). */
export function createLoupeParts(p: CoverPartProps): LoupeParts {
  const touches = new Map<number, readonly [number, number]>();
  let pinch: { readonly z0: Loupe["zoom"]; readonly d0: number } | null = null;
  const loupe = (): Loupe | null => p.store().loupe();
  const set = (l: Loupe | null): void => p.store().setLoupe(l);
  const dist = (): number => {
    const [a, b] = [...touches.values()];
    return a !== undefined && b !== undefined ? Math.hypot(a[0] - b[0], a[1] - b[1]) : 0;
  };
  /** OS13 (U3-5) : abandon de chaque geste en cours, joué quand la loupe quitte le DOM sous un doigt. */
  const stops = new Map<number, () => void>();
  const release = (): void => {
    for (const stop of stops.values()) stop();
    stops.clear();
    touches.clear();
    pinch = null;
  };
  const onDown = (e: PointerEvent, how: "move" | "size"): void => {
    const l0 = loupe();
    if (l0 === null || e.button > 0) return;
    e.preventDefault();
    e.stopPropagation();
    touches.set(e.pointerId, p.toStage(e));
    if (touches.size === 2) pinch = { z0: l0.zoom, d0: dist() };
    let prev = p.toStage(e);
    // OS13 (U3-9) : la scène est mesurée à l'appui, pas à chaque mouvement.
    const off = [e.clientX - prev[0], e.clientY - prev[1]] as const;
    stops.set(e.pointerId, startPointerGesture(e, {
      move(m) {
        const pt: readonly [number, number] = [m.clientX - off[0], m.clientY - off[1]];
        touches.set(m.pointerId ?? e.pointerId, pt);
        const l = loupe();
        if (l === null) return;
        if (pinch !== null && touches.size === 2) {
          if (pinch.d0 > 0) set({ ...l, zoom: pinchZoom(pinch.z0, dist() / pinch.d0) });
          prev = pt;
          return;
        }
        if (how === "move") set(moveLoupe(l, pt[0] - prev[0], pt[1] - prev[1], p.view()));
        else set(resizeLoupe(l, Math.hypot(pt[0] - l.x, pt[1] - l.y)));
        prev = pt;
      },
      finish() {
        touches.delete(e.pointerId);
        stops.delete(e.pointerId);
        if (touches.size < 2) pinch = null;
      },
    }));
  };
  const px = (v: number): string => `${Math.round(v)}px`;

  function Lens(): JSX.Element {
    let canvas: HTMLCanvasElement | undefined;
    let zone: HTMLDivElement | undefined;
    const win = () => p.mount.ownerDocument.defaultView;
    const dpr = (): number => win()?.devicePixelRatio || 1;
    const repaint = (): void => {
      const l = loupe();
      if (l === null || canvas === undefined) return;
      const e = p.engine();
      paintLoupe(canvas, (ctx, rect, scale) => e.paintMagnified(ctx, rect, scale), l, dpr());
    };
    // Au plus un redessin par image : caméra, état, loupe ou arrivée d'une tuile, un seul `requestAnimationFrame` en attente.
    let frame: number | undefined;
    const schedule = (): void => {
      if (frame !== undefined) return;
      frame = win()?.requestAnimationFrame?.(() => {
        frame = undefined;
        repaint();
      });
    };
    createEffect(() => {
      p.tick();
      loupe();
      schedule();
    });
    // F1 : une tuile du fond PDF (ou une image) arrivée après la peinture : la loupe se repeint, plus nette.
    createEffect(() => onCleanup(p.engine().onRedraw(schedule)));
    onCleanup(() => {
      if (frame !== undefined) win()?.cancelAnimationFrame?.(frame);
      frame = undefined;
    });
    const onKey = (e: KeyboardEvent): void => {
      const l = loupe();
      if (l === null || e.defaultPrevented) return;
      const ctrl = e.ctrlKey || e.metaKey;
      const step = e.shiftKey ? LOUPE_BIG_STEP_PX : LOUPE_STEP_PX;
      const dir = ARROWS[e.key];
      let taken = true;
      if (!ctrl && e.key === "Escape") {
        set(null);
        p.stage().focus();
      } else if (ctrl && (e.key === "ArrowUp" || e.key === "ArrowDown")) set(resizeLoupe(l, l.r + (e.key === "ArrowUp" ? 1 : -1) * LOUPE_SIZE_STEP_PX));
      else if (!ctrl && !e.altKey && dir !== undefined) set(moveLoupe(l, dir[0] * step, dir[1] * step, p.view()));
      else if (!ctrl && (e.key === "+" || e.key === "=")) set({ ...l, zoom: zoomStep(l.zoom, 1) });
      else if (!ctrl && (e.key === "-" || e.key === "−")) set({ ...l, zoom: zoomStep(l.zoom, -1) });
      else taken = false;
      endCoverKey(e, taken);
    };
    useCoverFocus(p, "magnifier", () => zone);
    return (
      <Show when={loupe()}>
        {(l) => (
          <div
            class="rb-cover-loupe"
            data-cover-loupe
            data-cover-ctl
            role="group"
            aria-label={`Loupe, ×${l().zoom}`}
            tabindex="0"
            style={{ left: px(l().x - l().r), top: px(l().y - l().r), width: px(2 * l().r), height: px(2 * l().r) }}
            ref={(el) => {
              zone = el;
              onCleanup(release);
              el.addEventListener("pointerdown", (ev) => onDown(ev, "move"));
              el.addEventListener("keydown", onKey);
            }}
          >
            <canvas ref={canvas} class="rb-cover-loupe-canvas" />
          </div>
        )}
      </Show>
    );
  }

  function Controls(): JSX.Element {
    return (
      <Show when={loupe()}>
        {(l) => (
          <>
            <div
              class="rb-cover-handle rb-cover-ctl"
              data-cover-loupe-handle
              data-cover-ctl
              aria-hidden="true"
              style={{ left: px(loupeHandle(l())[0]), top: px(loupeHandle(l())[1]) }}
              ref={(el) => el.addEventListener("pointerdown", (ev) => onDown(ev, "size"))}
            />
            <div
              class="rb-cover-handle rb-cover-ctl"
              data-cover-loupe-move
              data-cover-ctl
              aria-hidden="true"
              style={{ left: px(l().x - l().r * Math.SQRT1_2), top: px(l().y - l().r * Math.SQRT1_2) }}
              ref={(el) => el.addEventListener("pointerdown", (ev) => onDown(ev, "move"))}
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

  return { Lens, Controls };
}
