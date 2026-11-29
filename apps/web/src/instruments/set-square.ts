// OH45 (#21) : Équerre. Amorce de T1 ; T7 la remplit.
import { baseInstrument, normDeg, type KindDef } from "./model";
import { angleLabel, mmToWorld } from "./units";

export const SQUARE_45_MM = 100;
export const SQUARE_30_60_MM = 80;
export const SET_SQUARE: KindDef = {
  kind: "set-square",
  label: "Équerre",
  create: (b, scale, prefs) => baseInstrument("set-square", b, mmToWorld(scale, prefs.square === "45" ? SQUARE_45_MM : SQUARE_30_60_MM), prefs),
  edges: () => [],
  hitShapes: () => [],
  measure: (i) => angleLabel(normDeg(i.angle)),
  adjust: (i) => i,
  trace: () => null,
  paint: () => [],
};
