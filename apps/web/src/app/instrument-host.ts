// OH45 (#27, DA-6) : un magasin d'instruments par session de tableau (un onglet) ; un instrument se pose au centre de la
// vue, décalé de 24 px d'écran par instrument déjà posé sur la page ; les réglages viennent du poste et y retournent.
import { screenToWorld } from "../engine/camera";
import type { Engine } from "../engine/engine";
import type { ToolContext } from "../engine/tools/tool";
import type { InstrumentKind, InstrumentPrefs } from "../instruments/model";
import { createInstrumentStore, type InstrumentStore } from "../instruments/store";
import { scaleOf } from "../instruments/units";

export const POSE_OFFSET_PX = 24;
export interface InstrumentBoard {
  readonly engine: Pick<Engine, "camera" | "state" | "pushSideStep">;
  readonly doc: ToolContext["doc"];
  readonly stage: { readonly clientWidth: number; readonly clientHeight: number };
}
export interface InstrumentHost {
  storeOf(b: InstrumentBoard): InstrumentStore;
  pose(b: InstrumentBoard, kind: InstrumentKind): void;
}

export function createInstrumentHost(deps: { prefs(): InstrumentPrefs; savePrefs(p: InstrumentPrefs): void }): InstrumentHost {
  const stores = new WeakMap<InstrumentBoard, InstrumentStore>();
  const storeOf = (b: InstrumentBoard): InstrumentStore => {
    let s = stores.get(b);
    if (s === undefined) {
      s = createInstrumentStore({ engine: b.engine, prefs: deps.prefs(), savePrefs: (p) => deps.savePrefs(p) });
      stores.set(b, s);
    }
    return s;
  };
  return {
    storeOf,
    pose(b, kind) {
      const s = storeOf(b);
      const page = b.engine.state().page;
      const off = POSE_OFFSET_PX * s.onPage(page).length;
      const [x, y] = screenToWorld(b.engine.camera(), b.stage.clientWidth / 2 + off, b.stage.clientHeight / 2 + off);
      s.pose(kind, page, [x, y], scaleOf(b.doc.page(page), s.prefs().unit));
    },
  };
}
