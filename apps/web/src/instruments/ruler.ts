// OH45 (#20) : Règle. Amorce de T1 (création, mesure) ; T6 la remplit (bords, zones, allongement, dessin).
import { baseInstrument, type KindDef } from "./model";
import { lengthLabel, mmToWorld } from "./units";

export const RULER_DEFAULT_MM = 150;
export const RULER: KindDef = {
  kind: "ruler",
  label: "Règle",
  create: (b, scale, prefs) => baseInstrument("ruler", b, mmToWorld(scale, RULER_DEFAULT_MM), prefs),
  edges: () => [],
  hitShapes: () => [],
  measure: (i, scale) => lengthLabel(i.size, scale),
  adjust: (i) => i,
  trace: () => null,
  paint: () => [],
};
