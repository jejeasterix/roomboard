/**
 * OH47 (M6, #18, DA-5) : calque des angles aux sommets. SVG dans `.rb-stages`, au-dessus de `#stage`, patron
 * `InstrumentLayer` (boîte de la scène, caméra et état relus à chaque changement) ; aucun appui, rien dans le canevas :
 * ni export, ni PDF, ni CLI. Texte « 60° » de classe `rb-instrument-bubble`, à 24 px à l'intérieur du sommet, sur la
 * bissectrice (`vertexAngles`).
 */
import { For, createEffect, createSignal, onCleanup, type Accessor, type JSX } from "solid-js";
import { worldToScreen } from "../engine/camera";
import type { Engine } from "../engine/engine";

/** H2-7 : écart du texte au sommet, px d'écran, vers l'intérieur. */
export const ANGLE_INSET_PX = 24;
export type AngleEngine = Pick<Engine, "camera" | "onCamera" | "state" | "onState" | "angleMarks">;
export interface AngleLayerProps {
  readonly engine: Accessor<AngleEngine>;
  readonly stage: Accessor<HTMLElement>;
  readonly mount: HTMLElement;
}

export function AngleLayer(props: AngleLayerProps): JSX.Element {
  const [tick, bump] = createSignal(undefined, { equals: false });
  createEffect(() => {
    const e = props.engine();
    const offCam = e.onCamera(() => bump());
    const offState = e.onState(() => bump());
    onCleanup(() => {
      offCam();
      offState();
    });
  });
  const box = () => {
    tick();
    const s = props.stage().getBoundingClientRect();
    const m = props.mount.getBoundingClientRect();
    return { x: s.left - m.left, y: s.top - m.top, w: s.width, h: s.height };
  };
  const marks = () => {
    tick();
    const e = props.engine();
    const cam = e.camera();
    return e.angleMarks().map((m) => {
      const [sx, sy] = worldToScreen(cam, m.at[0], m.at[1]);
      return { x: sx + m.inward[0] * ANGLE_INSET_PX, y: sy + m.inward[1] * ANGLE_INSET_PX, text: `${m.deg}°` };
    });
  };
  return (
    <div class="rb-angles" data-angle-layer style={{ position: "absolute", left: `${box().x}px`, top: `${box().y}px`, width: `${box().w}px`, height: `${box().h}px`, "pointer-events": "none" }}>
      <svg width="100%" height="100%" pointer-events="none">
        <For each={marks()}>
          {(m) => (
            <text class="rb-instrument-bubble" data-angle-mark x={m.x} y={m.y} text-anchor="middle" dominant-baseline="central" pointer-events="none">
              {m.text}
            </text>
          )}
        </For>
      </svg>
    </div>
  );
}
