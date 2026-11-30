// OH15 (DA-4) : pose d'un texte sur la page par le chemin de l'outil Texte (`engine/tools/text.ts:166`) et de l'étiquette
// du Point (`engine/tools/point.ts:89`) : `SetText` id null par `engine.run` (une étape), style de texte courant, boîte
// d'une ligne mesurée (`layoutRich`, `richBoxHeight`), centrée sur la vue (`anchorOf`), puis choisie. Aucun nouveau chemin.
import { plainSpans } from "../core/rich-text";
import type { Engine } from "../engine/engine";
import { layoutRich, richBoxHeight, type Measure } from "../engine/text-layout";
import { anchorOf } from "../platform/image-import";

export interface PlaceTarget {
  readonly engine: Pick<Engine, "run" | "select" | "textStyle" | "camera" | "state">;
  readonly stage: HTMLElement;
  readonly measure: Measure;
}

export function placeText(t: PlaceTarget, text: string): string | null {
  if (text === "") return null;
  const { color, size } = t.engine.textStyle();
  const spans = plainSpans(text);
  const boxWidth = Math.ceil(t.measure(text, size) + size / 2);
  const boxHeight = Math.ceil(richBoxHeight(layoutRich(spans, { size }, boxWidth, t.measure)));
  const [cx, cy] = anchorOf(t.stage.getBoundingClientRect(), t.engine.camera(), null);
  const change = t.engine.run({
    type: "SetText", page: t.engine.state().page, id: null, x: cx - boxWidth / 2, y: cy - boxHeight / 2,
    content: text, color, size, boxWidth, boxHeight, spans,
  });
  const id = change?.ids[0];
  if (id === undefined) return null;
  t.engine.select([id]);
  return id;
}
