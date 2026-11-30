// Pose du calcul sur la page (OH46, #14, #20 à #23b) : un `SetText` ordinaire, une seule étape d'annulation, le texte posé
// est choisi. Centre : le point du lâcher, ou le centre de la vue.
import type { Point } from "../platform/files";
import { anchorOf } from "../platform/image-import";
import { plainSpans } from "../core/rich-text";
import type { Engine } from "../engine/engine";
import { layoutRich, richBoxHeight, type Measure } from "../engine/text-layout";

export interface PlaceTarget {
  readonly engine: Pick<Engine, "run" | "select" | "textStyle" | "camera" | "state">;
  readonly stage: HTMLElement;
  readonly measure: Measure;
}

/** Largeur = mesure + taille ÷ 8 (même marge qu'OG79) ; rend l'identifiant du texte posé, ou null. */
export function placeCalculation(t: PlaceTarget, text: string, at: Point | null): string | null {
  const { color, size } = t.engine.textStyle();
  const boxWidth = Math.ceil(t.measure(text, size) + size / 8);
  const boxHeight = richBoxHeight(layoutRich(plainSpans(text), { size }, boxWidth, t.measure));
  const [cx, cy] = anchorOf(t.stage.getBoundingClientRect(), t.engine.camera(), at);
  const change = t.engine.run({ type: "SetText", page: t.engine.state().page, id: null, x: cx - boxWidth / 2, y: cy - boxHeight / 2, content: text, color, size, boxWidth, boxHeight });
  const id = change?.ids[0] ?? null;
  if (id !== null) t.engine.select([id]);
  return id;
}
