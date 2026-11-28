/**
 * Habillage du Tracé sur grille (OG71, D22, D23) : anneau violet sur le nœud visé, pastille témoin 72 px au-dessus du
 * doigt reliée au nœud par un filet, halo vert sur le premier sommet, segment élastique en tirets. Coordonnées monde,
 * tailles en px d'écran (`zoom`). Couleurs de la charte (`docs/design/charte.md`) : `--rf-violet-600`, `--rf-success`.
 * Aucun texte sur le canevas (netteté, § 10) : l'étiquette est en DOM.
 */
import type { TraceOverlay } from "./overlay";

export const TRACE_RING_COLOR = "#6044EB";
export const TRACE_HALO_COLOR = "#27AE60";
export const TRACE_HALO_FILL = "rgba(39, 174, 96, 0.2)";
export const WITNESS_OFFSET_PX = 72;
export const WITNESS_RADIUS_PX = 10;
export const HALO_RADIUS_PX = 18;
const WITNESS_FILL = "#ffffff";

export function paintTrace(ctx: CanvasRenderingContext2D, t: TraceOverlay, zoom: number): void {
  const px = 1 / zoom;
  const disc = (x: number, y: number, r: number): void => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
  };
  ctx.save();
  ctx.setLineDash([]);
  if (t.elastic) {
    const [x0, y0, x1, y1] = t.elastic;
    ctx.strokeStyle = TRACE_RING_COLOR;
    ctx.lineWidth = 1.5 * px;
    ctx.setLineDash([6 * px, 4 * px]);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (t.halo) {
    ctx.fillStyle = TRACE_HALO_FILL;
    ctx.strokeStyle = TRACE_HALO_COLOR;
    ctx.lineWidth = 2 * px;
    disc(t.halo.x, t.halo.y, HALO_RADIUS_PX * px);
    ctx.fill();
    ctx.stroke();
  }
  ctx.strokeStyle = TRACE_RING_COLOR;
  ctx.lineWidth = 2 * px;
  disc(t.ring.x, t.ring.y, t.ring.r * px);
  ctx.stroke();
  if (t.witness) {
    // D23 : pastille au-dessus du doigt, qui reste visible ; un filet la relie au haut de l'anneau.
    const wy = t.witness.y - WITNESS_OFFSET_PX * px;
    ctx.lineWidth = px;
    ctx.beginPath();
    ctx.moveTo(t.witness.x, wy + WITNESS_RADIUS_PX * px);
    ctx.lineTo(t.ring.x, t.ring.y - t.ring.r * px);
    ctx.stroke();
    ctx.fillStyle = WITNESS_FILL;
    ctx.lineWidth = 2 * px;
    disc(t.witness.x, wy, WITNESS_RADIUS_PX * px);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = TRACE_RING_COLOR;
    disc(t.witness.x, wy, 3 * px);
    ctx.fill();
  }
  ctx.restore();
}
