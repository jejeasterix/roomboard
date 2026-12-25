// OH45 (#27, DA-6) : un magasin d'instruments par session de tableau (un onglet) ; un instrument se pose au centre de la
// vue, décalé de 24 px d'écran par instrument déjà posé sur la page ; les réglages viennent du poste et y retournent.
import { screenToWorld } from "../engine/camera";
import type { Engine } from "../engine/engine";
import type { ToolContext } from "../engine/tools/tool";
import type { InstrumentKind, InstrumentPrefs } from "../instruments/model";
import { fitShift, freeRect, type ScreenRect } from "../instruments/fit";
import { defOf } from "../instruments/kinds";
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

export function createInstrumentHost(deps: { prefs(): InstrumentPrefs; savePrefs(p: InstrumentPrefs): void; bars?(stage: InstrumentBoard["stage"]): readonly ScreenRect[] }): InstrumentHost {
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
      const scale = scaleOf(b.doc.page(page), s.prefs().unit);
      const camera = b.engine.camera();
      const area = { w: b.stage.clientWidth, h: b.stage.clientHeight };
      const free = freeRect(area, deps.bars?.(b.stage) ?? []);
      s.pose(kind, page, [x, y], scale, (i) => {
        const geo = { zoom: camera.zoom, scale };
        // Jugé sans le décalage d'empilement, puis celui-ci est remis : deux instruments ramenés ne se confondent pas.
        const bare = { ...i, x: i.x - off / camera.zoom, y: i.y - off / camera.zoom };
        const [dx, dy] = fitShift(camera, defOf(i.kind).edges(bare, geo), defOf(i.kind).hitShapes(bare, geo), { ...free, w: free.w - off, h: free.h - off }, { w: area.w - off, h: area.h - off });
        return { ...i, x: i.x + dx, y: i.y + dy };
      });
    },
  };
}
