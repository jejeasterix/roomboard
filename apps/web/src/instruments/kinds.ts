// OH45 (DA-5) : registre des sortes ; un instrument neuf = un fichier et une ligne ici.
import { COMPASS } from "./compass";
import type { InstrumentKind, KindDef } from "./model";
import { PROTRACTOR } from "./protractor";
import { RULER } from "./ruler";
import { SET_SQUARE } from "./set-square";

export const INSTRUMENT_KINDS: Readonly<Record<InstrumentKind, KindDef>> = Object.freeze({
  ruler: RULER,
  "set-square": SET_SQUARE,
  protractor: PROTRACTOR,
  compass: COMPASS,
});
export const defOf = (kind: InstrumentKind): KindDef => INSTRUMENT_KINDS[kind];
