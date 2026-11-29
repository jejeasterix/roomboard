// OH13 (#2, #8, #22, #25, #35, #37) : rideau, ses quatre poignées, ses bandes de prise et sa petite barre. La zone couverte
// est peinte sans écouteur ni appui ; seules les commandes (`data-cover-ctl`) prennent les appuis et les touches.
import { For, Show, createEffect, createSignal, on, type JSX } from "solid-js";
import type { Bounds, CurtainView } from "../core/api";
import { arrowStep, coveredRect, dragEdge, handleSpot, stepEdge, GRAB_PX, HANDLE_PX, TAB_ORDER, type Edge } from "../covers/curtain";
import { screenToWorld } from "../engine/camera";
import { objectMenuKey } from "../engine/input/keys";
import type { CoverPartProps } from "./CoverLayer";
import { IconButton } from "./IconButton";
import { INSTRUMENT_KEYS } from "./InstrumentLayer";
import { placeObjectBar, type Rect } from "./island-place";
import { startPointerGesture } from "./pointer-gesture";

export const CURTAIN_LABELS: Readonly<Record<Edge, string>> = Object.freeze({
  top: "Bord du haut du rideau",
  right: "Bord droit du rideau",
  bottom: "Bord du bas du rideau",
  left: "Bord gauche du rideau",
});
export const CURTAIN_BAR_LABEL = "Rideau";
export const CURTAIN_PUT_AWAY = "Ranger le rideau";
const vertical = (e: Edge): boolean => e === "top" || e === "bottom";

/** #25 : zone libre des poignées ; une bande qui barre tout le bas de la vue (en Présenter, `.rb-present-band`) en remonte
 *  la limite basse : la poignée du bas reste 8 px au-dessus d'elle (`handleSpot`). */
export function freeView(v: Bounds, obstacles: readonly Rect[]): Bounds {
  let y1 = v.y1;
  for (const o of obstacles) if (o.x <= v.x0 && o.x + o.w >= v.x1 && o.y + o.h >= v.y1 && o.y > v.y0) y1 = Math.min(y1, o.y);
  return y1 === v.y1 ? v : { ...v, y1 };
}

export function CurtainPart(p: CoverPartProps): JSX.Element {
  const [live, setLive] = createSignal<CurtainView | null>(null);
  const [last, setLast] = createSignal<Edge>("top");
  let bar: HTMLDivElement | undefined;
  let box: HTMLDivElement | undefined;
  const cam = () => {
    p.tick();
    return p.engine().camera();
  };
  const curtain = (): CurtainView | null => live() ?? p.page()?.curtain ?? null;
  const rect = () => {
    const c = curtain();
    return c === null ? null : coveredRect(c, cam(), p.view());
  };
  const write = (c: CurtainView | null): void => void p.engine().writeCover({ type: "SetCurtain", page: p.pageId(), curtain: c });
  /** Centre de la poignée `e`, px de la scène ; obstacles ramenés de la fenêtre à la scène. */
  const spot = (e: Edge): { readonly x: number; readonly y: number } | null => {
    const r = rect();
    if (r === null) return null;
    const obstacles = p.obstacles().map((o) => {
      const [x, y] = p.toStage({ clientX: o.x, clientY: o.y });
      return { x, y, w: o.w, h: o.h };
    });
    return handleSpot(e, r, freeView(p.view(), obstacles), obstacles);
  };
  const onDown = (edge: Edge, e: PointerEvent): void => {
    const c0 = curtain();
    if (c0 === null || e.button > 0) return;
    e.preventDefault();
    e.stopPropagation();
    setLast(edge);
    startPointerGesture(e, {
      move(m) {
        const [x, y] = p.toStage(m);
        const [wx, wy] = screenToWorld(cam(), x, y);
        setLive(dragEdge(c0, edge, vertical(edge) ? wy : wx));
      },
      finish(u) {
        const c = live();
        setLive(null);
        // #8 : une seule écriture, au relâché ; un geste annulé (Échap, capture perdue) n'écrit rien.
        if (u !== null && c !== null) write(c);
      },
    });
  };
  const onKey = (edge: Edge, e: KeyboardEvent): void => {
    const c = curtain();
    if (c === null || e.defaultPrevented) return;
    const ctrl = e.ctrlKey || e.metaKey;
    setLast(edge);
    if (objectMenuKey(e as KeyboardEvent & { readonly target: Element | null })) {
      bar?.querySelector<HTMLElement>("button")?.focus();
    } else if (!ctrl && e.key === "Escape") {
      write(null);
      p.stage().focus();
    } else {
      const step = ctrl || e.altKey ? null : arrowStep(edge, e.key, e.shiftKey);
      if (step === null) {
        // Les touches du moteur s'arrêtent à la poignée ; Tab passe à la poignée suivante, puis sort de la couche (#22).
        if (!ctrl && INSTRUMENT_KEYS.has(e.key) && e.key !== "Tab") e.stopPropagation();
        return;
      }
      write(stepEdge(c, edge, step, cam(), p.view()));
    }
    e.preventDefault();
    e.stopPropagation();
  };
  // #22 : au lancement, focus sur la poignée du haut.
  createEffect(
    on(
      () => p.store().focus(),
      (f) => {
        if (f !== "curtain") return;
        queueMicrotask(() => {
          box?.querySelector<HTMLElement>('[data-cover-handle="top"]')?.focus();
          p.store().requestFocus(null);
        });
      },
    ),
  );
  // #37 : barre posée par `placeObjectBar` (patron `InstrumentBar.place`), contre la dernière poignée prise.
  createEffect(() => {
    const at = spot(last());
    if (at === null || bar === undefined) return;
    queueMicrotask(() => {
      if (bar === undefined) return;
      const o = p.mountOffset();
      const m = p.mount.getBoundingClientRect();
      const b = bar.getBoundingClientRect();
      const frame: Rect = { x: at.x + o.x - HANDLE_PX / 2, y: at.y + o.y - HANDLE_PX / 2, w: HANDLE_PX, h: HANDLE_PX };
      const obstacles = p.obstacles().map((r) => ({ x: r.x - m.left, y: r.y - m.top, w: r.w, h: r.h }));
      const place = placeObjectBar(frame, { w: b.width, h: b.height }, { w: m.width, h: m.height }, [], obstacles);
      bar.style.left = `${place.left}px`;
      bar.style.top = `${place.top}px`;
    });
  });
  const px = (v: number): string => `${Math.round(v)}px`;
  return (
    <Show when={rect()}>
      {(r) => (
        <div ref={box} data-cover-curtain-part>
          <div
            class="rb-cover-curtain"
            data-cover-curtain
            style={{ left: px(r().x0), top: px(r().y0), width: px(r().x1 - r().x0), height: px(r().y1 - r().y0) }}
          />
          <For each={TAB_ORDER.filter((e) => curtain()?.[e] !== null)}>
            {(e) => (
              <div
                class="rb-cover-edge rb-cover-ctl"
                data-cover-edge={e}
                data-cover-ctl
                data-axis={vertical(e) ? "y" : "x"}
                style={
                  vertical(e)
                    ? { left: px(r().x0), width: px(r().x1 - r().x0), top: px((e === "top" ? r().y0 : r().y1) - GRAB_PX), height: px(2 * GRAB_PX) }
                    : { top: px(r().y0), height: px(r().y1 - r().y0), left: px((e === "left" ? r().x0 : r().x1) - GRAB_PX), width: px(2 * GRAB_PX) }
                }
                ref={(el) => el.addEventListener("pointerdown", (ev) => onDown(e, ev))}
              />
            )}
          </For>
          <For each={TAB_ORDER}>
            {(e) => (
              <div
                class="rb-cover-handle rb-cover-ctl"
                data-cover-handle={e}
                data-cover-ctl
                data-axis={vertical(e) ? "y" : "x"}
                role="separator"
                aria-orientation={vertical(e) ? "horizontal" : "vertical"}
                aria-label={CURTAIN_LABELS[e]}
                tabindex="0"
                style={{ left: px(spot(e)?.x ?? 0), top: px(spot(e)?.y ?? 0) }}
                ref={(el) => {
                  el.addEventListener("pointerdown", (ev) => onDown(e, ev));
                  el.addEventListener("keydown", (ev) => onKey(e, ev));
                }}
              />
            )}
          </For>
          <div
            ref={bar}
            class="rb-cover-bar rb-bar rb-cover-ctl"
            data-cover-bar="curtain"
            data-cover-ctl
            role="toolbar"
            aria-label={CURTAIN_BAR_LABEL}
            onKeyDown={(e) => {
              if (e.key !== "Escape") return;
              e.preventDefault();
              e.stopPropagation();
              box?.querySelector<HTMLElement>(`[data-cover-handle="${last()}"]`)?.focus();
            }}
            onContextMenu={(e) => e.preventDefault()}
          >
            <IconButton
              icon="close"
              label={CURTAIN_PUT_AWAY}
              onPress={() => {
                write(null);
                p.stage().focus();
              }}
            />
          </div>
        </div>
      )}
    </Show>
  );
}
