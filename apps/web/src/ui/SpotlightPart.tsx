// OH13 (#3, #16, #17, #23, #26, #29, #35, #37 ; F1) : ombre du projecteur (sous le rideau) et ses commandes (au-dessus).
// L'ombre et la zone éclairée ne prennent aucun appui : dans la zone, l'outil actif agit (le stylo écrit, le laser montre sa
// traînée, la Main déplace la vue) ; la garde du moteur refuse l'écriture dans l'ombre seulement. Seules la poignée de
// déplacement, celle de taille et la barre prennent les appuis ; la zone garde le focus et les touches (`data-cover-ctl` :
// en Présenter, Échap lui revient, `app/present.ts`), sans la classe `rb-cover-ctl` (aucun appui, ne monte pas).
import { Show, createEffect, onCleanup, type JSX } from "solid-js";
import type { SpotlightView } from "../core/api";
import {
  SPOT_BIG_STEP_PX,
  SPOT_FACTOR,
  SPOT_MOVE_PX,
  SPOT_STEP_PX,
  handleOf,
  moveBy,
  moveGripOf,
  resizeAxis,
  resizeTo,
  scaleSpot,
  spotBounds,
  spotScreen,
  toggleShape,
  withShade,
} from "../covers/spotlight";
import { screenToWorld } from "../engine/camera";
import { objectMenuKey } from "../engine/input/keys";
import type { CoverPartProps } from "./CoverLayer";
import { ARROWS, createCoverDrag, endCoverKey, placeCoverBar, stageObstacles, useCoverFocus } from "./cover-part";
import { IconButton } from "./IconButton";
import { INSTRUMENT_KEYS } from "./InstrumentLayer";

export interface SpotlightParts {
  /** Ombre, montée sous le rideau. */
  readonly Shade: () => JSX.Element;
  /** Zone éclairée (focus, touches), poignées et barre, montées au-dessus du rideau. */
  readonly Controls: () => JSX.Element;
}

/** Ombre et commandes d'une couche, qui partagent sa valeur vivante (une par couche, F1 ; une écriture au relâché, #8). */
export function createSpotlightParts(p: CoverPartProps): SpotlightParts {
  const write = (page: string, s: SpotlightView | null): void => void p.engine().writeCover({ type: "SetSpotlight", page, spotlight: s });
  const drag = createCoverDrag<SpotlightView>(p, write);
  const spot = (): SpotlightView | null => drag.current(() => p.page()?.spotlight ?? null);
  const cam = () => {
    p.tick();
    return p.engine().camera();
  };

  function Shade(): JSX.Element {
    const d = (): string | null => {
      const s = spot();
      if (s === null) return null;
      const v = p.view();
      const b = spotScreen(s, cam());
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
            <path d={path()} fill="#000000" fill-opacity={String(spot()?.shade ?? 0.75)} fill-rule="evenodd" />
          </svg>
        )}
      </Show>
    );
  }

  function Controls(): JSX.Element {
    let zone: HTMLDivElement | undefined;
    let bar: HTMLDivElement | undefined;
    const box = () => {
      const s = spot();
      return s === null ? null : spotScreen(s, cam());
    };
    /** Centre de la poignée de déplacement (px de la scène), au bord de la zone, hors des obstacles. */
    const grip = (): readonly [number, number] | null => {
      const s = spot();
      return s === null ? null : moveGripOf(s, cam(), p.view(), stageObstacles(p));
    };
    const onDown = (e: PointerEvent, how: "move" | "size"): void => {
      const s0 = spot();
      if (s0 === null || e.button > 0) return;
      e.preventDefault();
      e.stopPropagation();
      const [x0, y0] = p.toStage(e);
      // #8 : une seule écriture, au relâché, sur la page du début ; un geste annulé n'écrit rien.
      drag.start(e, (m) => {
        const [x, y] = p.toStage(m);
        const c = cam();
        if (how === "move") return moveBy(s0, (x - x0) / c.zoom, (y - y0) / c.zoom, spotBounds(c, p.view()));
        const [wx, wy] = screenToWorld(c, x, y);
        return resizeTo(s0, wx, wy);
      });
    };
    const onKey = (e: KeyboardEvent): void => {
      const s = spot();
      if (s === null || e.defaultPrevented) return;
      const ctrl = e.ctrlKey || e.metaKey;
      const c = cam();
      const step = (e.shiftKey ? SPOT_BIG_STEP_PX : SPOT_STEP_PX) / c.zoom;
      const dir = ARROWS[e.key];
      const put = (v: SpotlightView | null): void => write(p.pageId(), v);
      let taken = true;
      if (objectMenuKey(e as KeyboardEvent & { readonly target: Element | null })) bar?.querySelector<HTMLElement>("button, input")?.focus();
      else if (!ctrl && e.key === "Escape") {
        put(null);
        p.stage().focus();
      } else if (dir !== undefined && ctrl && !e.altKey) put(resizeAxis(s, dir[0] * step, dir[1] * step));
      else if (dir !== undefined && !e.altKey) put(moveBy(s, dir[0] * step, dir[1] * step, spotBounds(c, p.view())));
      else if (!ctrl && (e.key === "+" || e.key === "=")) put(scaleSpot(s, SPOT_FACTOR));
      else if (!ctrl && (e.key === "-" || e.key === "−")) put(scaleSpot(s, 1 / SPOT_FACTOR));
      else if (!ctrl && !e.altKey && (e.key === "f" || e.key === "F")) put(toggleShape(s));
      else taken = false;
      endCoverKey(e, taken);
    };
    useCoverFocus(p, "spotlight", () => zone);
    // #37 : barre posée contre la zone éclairée, hors de la poignée de déplacement.
    createEffect(() => {
      const b = box();
      const g = grip();
      if (b === null || g === null) return;
      const half = SPOT_MOVE_PX / 2;
      placeCoverBar(p, bar, { x: b.x0, y: b.y0, w: b.x1 - b.x0, h: b.y1 - b.y0 }, [{ x: g[0] - half, y: g[1] - half, w: SPOT_MOVE_PX, h: SPOT_MOVE_PX }]);
    });
    const px = (v: number): string => `${Math.round(v)}px`;
    const rect = (): boolean => spot()?.shape === "rect";
    const shade = (v: number): void => {
      const s = p.page()?.spotlight;
      if (s) write(p.pageId(), withShade(s, v / 100));
    };
    return (
      <Show when={spot() !== null}>
        {(() => {
          // Projecteur rangé, ou page tournée vers une page sans projecteur, pendant un geste : le geste part avec sa source.
          onCleanup(drag.abort);
          const b = () => box() ?? { x0: 0, y0: 0, x1: 0, y1: 0 };
          return (
            <>
              <div
                class="rb-cover-spot"
                data-cover-spot
                data-cover-ctl
                data-shape={spot()?.shape}
                role="group"
                aria-label="Projecteur"
                tabindex="0"
                style={{ left: px(b().x0), top: px(b().y0), width: px(b().x1 - b().x0), height: px(b().y1 - b().y0) }}
                ref={(el) => {
                  zone = el;
                  el.addEventListener("keydown", onKey);
                }}
              />
              <div
                class="rb-cover-handle rb-cover-ctl"
                data-cover-spot-move
                data-cover-ctl
                aria-hidden="true"
                style={{ left: px(grip()?.[0] ?? 0), top: px(grip()?.[1] ?? 0) }}
                ref={(el) => el.addEventListener("pointerdown", (ev) => onDown(ev, "move"))}
              />
              <div
                class="rb-cover-handle rb-cover-ctl"
                data-cover-spot-handle
                data-cover-ctl
                aria-hidden="true"
                style={{ left: px(handleOf(spot()!, cam())[0]), top: px(handleOf(spot()!, cam())[1]) }}
                ref={(el) => el.addEventListener("pointerdown", (ev) => onDown(ev, "size"))}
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
                    if (s) write(p.pageId(), toggleShape(s));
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
                    value={Math.round((spot()?.shade ?? 0.75) * 100)}
                    onInput={(e) => {
                      const s = p.page()?.spotlight;
                      if (s) drag.setLive(withShade(s, Number(e.currentTarget.value) / 100));
                    }}
                    onChange={(e) => {
                      // Lire la valeur AVANT de vider `live` : sinon la liaison `value` réécrit l'ancienne ombre dans l'<input>.
                      const v = Number(e.currentTarget.value);
                      drag.setLive(null);
                      shade(v);
                    }}
                  />
                </label>
                <IconButton
                  icon="close"
                  label="Ranger le projecteur"
                  attrs={{ "data-cover-away": "" }}
                  onPress={() => {
                    write(p.pageId(), null);
                    p.stage().focus();
                  }}
                />
              </div>
            </>
          );
        })()}
      </Show>
    );
  }

  return { Shade, Controls };
}
