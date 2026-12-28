/** Largeur d'un chiffre gras de référence (Noto Sans, Segoe UI, Inter : 0,57 à 0,6 de la police). */
const USUAL_DIGIT = 0.58;

/** OT87 : de combien les chiffres gras de cette machine dépassent la largeur habituelle ; 1 au moins. La police est celle du
 *  système : avec une police large (DejaVu Sans, 0,7), un temps réglé sur une largeur supposée sortirait de son écran. */
export function fontWidth(el: Element): number {
  const view = el.ownerDocument.defaultView;
  const pen = el.ownerDocument.createElement("canvas").getContext("2d");
  if (view === null || pen === null) return 1;
  pen.font = `700 100px ${view.getComputedStyle(el).fontFamily}`;
  const w = pen.measureText("0").width / 100;
  return w > 0 ? Math.max(1, w / USUAL_DIGIT) : 1;
}
