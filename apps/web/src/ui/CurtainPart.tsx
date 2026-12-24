// OH13 (#2, #8, #22, #25, #35, #37) : rideau, ses quatre poignées, ses bandes de prise et sa petite barre. La zone couverte
// est peinte sans écouteur ni appui ; seules les commandes (`data-cover-ctl`) prennent les appuis et les touches.
import { For, Show, createEffect, createSignal, onCleanup, type JSX } from "solid-js";
import type { Bounds, CurtainView } from "../core/api";
import { arrowStep, curtainFrame, dragEdge, handleSpot, stepEdge, viewWorld, GRAB_PX, HANDLE_PX, TAB_ORDER, type Edge } from "../covers/curtain";
import { screenToWorld } from "../engine/camera";
import { objectMenuKey } from "../engine/input/keys";
import type { CoverPartProps } from "./CoverLayer";
import { createCoverDrag, endCoverKey, placeCoverBar, stageObstacles, useCoverFocus } from "./cover-part";
import { IconButton } from "./IconButton";
import type { Rect } from "./island-place";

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
  const [last, setLast] = createSignal<Edge>("top");
  let bar: HTMLDivElement | undefined;
  let box: HTMLDivElement | undefined;
  const cam = () => {
    p.tick();
    return p.engine().camera();
  };
  const write = (page: string, c: CurtainView | null): void => void p.engine().writeCover({ type: "SetCurtain", page, curtain: c });
  const drag = createCoverDrag<CurtainView>(p, write);
  const curtain = (): CurtainView | null => drag.current(() => p.page()?.curtain ?? null);
  /** F1 : cadre borné à la vue, jamais nul tant qu'un rideau est posé : les poignées ne se démontent ni pendant un geste
   *  (la source garde sa capture et son relâché) ni au focus ; vide quand le rideau est tiré jusqu'au bord. */
  const frame = (): Bounds | null => {
    const c = curtain();
    return c === null ? null : curtainFrame(c, cam(), p.view());
  };
  /** Centre de la poignée `e`, px de la scène ; obstacles ramenés de la fenêtre à la scène. */
  const spot = (e: Edge): { readonly x: number; readonly y: number } | null => {
    const r = frame();
    if (r === null) return null;
    const obstacles = stageObstacles(p);
    return handleSpot(e, r, freeView(p.view(), obstacles), obstacles);
  };
  const onDown = (edge: Edge, e: PointerEvent): void => {
    const c0 = curtain();
    if (c0 === null || e.button > 0) return;
    e.preventDefault();
    e.stopPropagation();
    setLast(edge);
    // #8 : une seule écriture, au relâché, sur la page du début ; un geste annulé (Échap, capture perdue) n'écrit rien.
    drag.start(e, (m) => {
      const [x, y] = p.toStage(m);
      const [wx, wy] = screenToWorld(cam(), x, y);
      return dragEdge(c0, edge, vertical(edge) ? wy : wx, viewWorld(cam(), p.view()));
    });
  };
  const onKey = (edge: Edge, e: KeyboardEvent): void => {
    const c = curtain();
    if (c === null || e.defaultPrevented) return;
    const ctrl = e.ctrlKey || e.metaKey;
    setLast(edge);
    let taken = true;
    if (objectMenuKey(e as KeyboardEvent & { readonly target: Element | null })) {
      bar?.querySelector<HTMLElement>("button")?.focus();
    } else if (!ctrl && e.key === "Escape") {
      write(p.pageId(), null);
      p.stage().focus();
    } else {
      const step = ctrl || e.altKey ? null : arrowStep(edge, e.key, e.shiftKey);
      if (step === null) taken = false;
      else {
        // F1 : arrêté au bord de la vue ; au bord, la touche est prise sans rien écrire.
        const next = stepEdge(c, edge, step, cam(), p.view());
        if (next[edge] !== c[edge]) write(p.pageId(), next);
      }
    }
    endCoverKey(e, taken);
  };
  // #22 : au lancement, focus sur la poignée du haut.
  useCoverFocus(p, "curtain", () => box?.querySelector<HTMLElement>('[data-cover-handle="top"]'));
  // #37 : barre posée contre la dernière poignée prise.
  createEffect(() => {
    const at = spot(last());
    if (at === null) return;
    const handle: Rect = { x: at.x - HANDLE_PX / 2, y: at.y - HANDLE_PX / 2, w: HANDLE_PX, h: HANDLE_PX };
    // OI61 : la poignée est aussi une zone gardée. Posée tout en haut (place libre entre les îlots du haut), ni au-dessus
    // ni en dessous ne tiennent, et la place de repli « dedans » la couvrait.
    placeCoverBar(p, bar, handle, [handle]);
  });
  const px = (v: number): string => `${Math.round(v)}px`;
  return (
    <Show when={curtain() !== null}>
      {(() => {
        // Rideau rangé, ou page tournée vers une page sans rideau, pendant un geste : la source part, le geste aussi.
        onCleanup(drag.abort);
        const r = (): Bounds => frame() ?? { x0: 0, y0: 0, x1: 0, y1: 0 };
        return (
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
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(Math.min(1, Math.max(0, vertical(e) ? ((spot(e)?.y ?? 0) - p.view().y0) / (p.view().y1 - p.view().y0 || 1) : ((spot(e)?.x ?? 0) - p.view().x0) / (p.view().x1 - p.view().x0 || 1))) * 100)}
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
                  write(p.pageId(), null);
                  p.stage().focus();
                }}
              />
            </div>
          </div>
        );
      })()}
    </Show>
  );
}
