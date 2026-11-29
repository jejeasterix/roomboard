// OH45 (#22) : Rapporteur. Amorce de T1 ; T8 le remplit.
import { baseInstrument, type KindDef } from "./model";
import { angleLabel, mmToWorld } from "./units";

export const PROTRACTOR_MM = 60;
export const PROTRACTOR: KindDef = {
  kind: "protractor",
  label: "Rapporteur",
  create: (b, scale, prefs) => baseInstrument("protractor", b, mmToWorld(scale, PROTRACTOR_MM), prefs),
  edges: () => [],
  hitShapes: () => [],
  measure: (i) => angleLabel(i.mark),
  adjust: (i) => i,
  trace: () => null,
  paint: () => [],
};
