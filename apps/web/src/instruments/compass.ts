// OH45 (#23) : Compas. Amorce de T1 ; T9 le remplit.
import { baseInstrument, type KindDef } from "./model";
import { lengthLabel, mmToWorld } from "./units";

export const COMPASS_DEFAULT_MM = 40;
export const COMPASS: KindDef = {
  kind: "compass",
  label: "Compas",
  create: (b, scale, prefs) => baseInstrument("compass", b, mmToWorld(scale, COMPASS_DEFAULT_MM), prefs),
  edges: () => [],
  hitShapes: () => [],
  measure: (i, scale) => lengthLabel(i.size, scale),
  adjust: (i) => i,
  trace: () => null,
  paint: () => [],
};
