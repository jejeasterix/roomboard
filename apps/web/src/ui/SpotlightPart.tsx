// OH13 (#3, #16, #17, #23, #26, #29, #35, #37) : ombre du projecteur (sous le rideau) et ses commandes (au-dessus).
// L'ombre est un SVG sans appui ; seules la zone éclairée, sa poignée et la barre (`data-cover-ctl`) prennent appuis et touches.
import { Show, createEffect, createSignal, on, type JSX } from "solid-js";
import type { SpotlightView } from "../core/api";
import { SPOT_BIG_STEP_PX, SPOT_FACTOR, SPOT_STEP_PX, handleOf, moveBy, resizeAxis, resizeTo, scaleSpot, spotScreen, toggleShape, withShade } from "../covers/spotlight";
import { screenToWorld } from "../engine/camera";
import { objectMenuKey } from "../engine/input/keys";
import type { CoverPartProps } from "./CoverLayer";
import { IconButton } from "./IconButton";
import { INSTRUMENT_KEYS } from "./InstrumentLayer";
import { placeObjectBar } from "./island-place";
import { startPointerGesture } from "./pointer-gesture";

/** Valeur vivante pendant un geste, partagée par l'ombre et les commandes (une écriture au relâché, #8). */
const [live, setLive] = createSignal<SpotlightView | null>(null);
const spotOf = (p: CoverPartProps): SpotlightView | null => live() ?? p.page()?.spotlight ?? null;
const cam = (p: CoverPartProps) => {
  p.tick();
  return p.engine().camera();
};

export function SpotlightShade(p: CoverPartProps): JSX.Element {
  const d = (): string | null => {
    const s = spotOf(p);
    if (s === null) return null;
    const v = p.view();
    const b = spotScreen(s, cam(p));
    const outer = `M${v.x0} ${v.y0}H${v.x1}V${v.y1}H${v.x0}Z`;
    if (s.shape === "rect") return `${outer}M${b.x0} ${b.y0}H${b.x1}V${b.y1}H${b.x0}Z`;
    const r = (b.x1 - b.x0) / 2;
    const cx = b.x0 + r;
    const cy = (b.y0 + b.y1) / 2;
    return `${outer}M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
  };
  return (
    <Show when={d()}>
      {(path) => (
        <svg class="rb-cover-shade" data-cover-shade width={p.view().x1} height={p.view().y1} aria-hidden="true">
          <path d={path()} fill="#000000" fill-opacity={String(spotOf(p)?.shade ?? 0.75)} fill-rule="evenodd" />
        </svg>
      )}
    </Show>
  );
}

export function SpotlightControls(p: CoverPartProps): JSX.Element {
  let zone: HTMLDivElement | undefined;
  let bar: HTMLDivElement | undefined;
  const write = (s: SpotlightView | null): void => void p.engine().writeCover({ type: "SetSpotlight", page: p.pageId(), spotlight: s });
  const box = () => {
    const s = spotOf(p);
    return s === null ? null : spotScreen(s, cam(p));
  };
  const drag = (e: PointerEvent, how: "move" | "size"): void => {
    const s0 = spotOf(p);
    if (s0 === null || e.button > 0) return;
    e.preventDefault();
    e.stopPropagation();
    const [x0, y0] = p.toStage(e);
    startPointerGesture(e, {
      move(m) {
        const [x, y] = p.toStage(m);
        const c = cam(p);
        if (how === "move") setLive(moveBy(s0, (x - x0) / c.zoom, (y - y0) / c.zoom));
        else {
          const [wx, wy] = screenToWorld(c, x, y);
          setLive(resizeTo(s0, wx, wy));
        }
      },
      finish(u) {
        const s = live();
        setLive(null);
        // #8 : une seule écriture, au relâché ; un geste annulé n'écrit rien.
        if (u !== null && s !== null) write(s);
      },
    });
  };
  const onKey = (e: KeyboardEvent): void => {
    const s = spotOf(p);
    if (s === null || e.defaultPrevented) return;
    const ctrl = e.ctrlKey || e.metaKey;
    const step = (e.shiftKey ? SPOT_BIG_STEP_PX : SPOT_STEP_PX) / cam(p).zoom;
    const arrows: Record<string, readonly [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const dir = arrows[e.key];
    if (objectMenuKey(e as KeyboardEvent & { readonly target: Element | null })) bar?.querySelector<HTMLElement>("button, input")?.focus();
    else if (!ctrl && e.key === "Escape") {
      write(null);
      p.stage().focus();
    } else if (dir !== undefined && ctrl && !e.altKey) write(resizeAxis(s, dir[0] * step, dir[1] * step));
    else if (dir !== undefined && !e.altKey) write(moveBy(s, dir[0] * step, dir[1] * step));
    else if (!ctrl && (e.key === "+" || e.key === "=")) write(scaleSpot(s, SPOT_FACTOR));
    else if (!ctrl && (e.key === "-" || e.key === "−")) write(scaleSpot(s, 1 / SPOT_FACTOR));
    else if (!ctrl && !e.altKey && (e.key === "f" || e.key === "F")) write(toggleShape(s));
    else {
      // Les touches du moteur s'arrêtent à la zone ; Tab sort de la couche (#22).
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
        if (f !== "spotlight") return;
        queueMicrotask(() => {
          zone?.focus();
          p.store().requestFocus(null);
        });
      },
    ),
  );
  // #37 : barre posée par `placeObjectBar` contre la zone éclairée.
  createEffect(() => {
    const b = box();
    if (b === null || bar === undefined) return;
    queueMicrotask(() => {
      if (bar === undefined) return;
      const o = p.mountOffset();
      const m = p.mount.getBoundingClientRect();
      const r = bar.getBoundingClientRect();
      const frame = { x: b.x0 + o.x, y: b.y0 + o.y, w: b.x1 - b.x0, h: b.y1 - b.y0 };
      const obstacles = p.obstacles().map((q) => ({ x: q.x - m.left, y: q.y - m.top, w: q.w, h: q.h }));
      const at = placeObjectBar(frame, { w: r.width, h: r.height }, { w: m.width, h: m.height }, [], obstacles);
      bar.style.left = `${at.left}px`;
      bar.style.top = `${at.top}px`;
    });
  });
  const px = (v: number): string => `${Math.round(v)}px`;
  const rect = (): boolean => spotOf(p)?.shape === "rect";
  const shade = (v: number): void => {
    const s = p.page()?.spotlight;
    if (s) write(withShade(s, v / 100));
  };
  return (
    <Show when={box()}>
      {(b) => (
        <>
          <div
            class="rb-cover-spot rb-cover-ctl"
            data-cover-spot
            data-cover-ctl
            data-shape={spotOf(p)?.shape}
            role="group"
            aria-label="Projecteur"
            tabindex="0"
            style={{ left: px(b().x0), top: px(b().y0), width: px(b().x1 - b().x0), height: px(b().y1 - b().y0) }}
            ref={(el) => {
              zone = el;
              el.addEventListener("pointerdown", (ev) => drag(ev, "move"));
              el.addEventListener("keydown", onKey);
            }}
          />
          <div
            class="rb-cover-handle rb-cover-ctl"
            data-cover-spot-handle
            data-cover-ctl
            aria-hidden="true"
            style={{ left: px(handleOf(spotOf(p)!, cam(p))[0]), top: px(handleOf(spotOf(p)!, cam(p))[1]) }}
            ref={(el) => el.addEventListener("pointerdown", (ev) => drag(ev, "size"))}
          />
          <div
            ref={bar}
            class="rb-cover-bar rb-bar rb-cover-ctl"
            data-cover-bar="spotlight"
            data-cover-ctl
            role="toolbar"
            aria-label="Projecteur"
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault();
                e.stopPropagation();
                zone?.focus();
              } else if (!e.ctrlKey && !e.metaKey && INSTRUMENT_KEYS.has(e.key) && e.key !== "Tab") e.stopPropagation();
            }}
            onContextMenu={(e) => e.preventDefault()}
          >
            <IconButton
              icon={rect() ? "rectangle-horizontal" : "ellipse"}
              label={rect() ? "Rectangle" : "Rond"}
              pressed={rect()}
              attrs={{ "data-cover-shape": "" }}
              onPress={() => {
                const s = p.page()?.spotlight;
                if (s) write(toggleShape(s));
              }}
            />
            <label class="rb-cover-shade-label">
              Ombre
              <input
                type="range"
                class="rb-cover-shade-range"
                data-cover-shade-range
                aria-label="Ombre"
                min="30"
                max="100"
                step="5"
                value={Math.round((spotOf(p)?.shade ?? 0.75) * 100)}
                onInput={(e) => {
                  const s = p.page()?.spotlight;
                  if (s) setLive(withShade(s, Number(e.currentTarget.value) / 100));
                }}
                onChange={(e) => {
                  // Lire la valeur AVANT de vider `live` : sinon la liaison `value` réécrit l'ancienne ombre dans l'<input>.
                  const v = Number(e.currentTarget.value);
                  setLive(null);
                  shade(v);
                }}
              />
            </label>
            <IconButton
              icon="close"
              label="Ranger le projecteur"
              attrs={{ "data-cover-away": "" }}
              onPress={() => {
                write(null);
                p.stage().focus();
              }}
            />
          </div>
        </>
      )}
    </Show>
  );
}
