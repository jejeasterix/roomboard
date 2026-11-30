// OH13 (#27, #31, DA-1, 0368) : outils de la couche par session de tableau (un onglet) : la loupe vit ici (séance), rideau
// et projecteur dans le document (`engine.writeCover`). Patron `instrument-host.ts` (WeakMap par session).
import { createSignal, type Accessor } from "solid-js";
import type { CoreDocument } from "../core/api";
import { FULL_CURTAIN } from "../covers/curtain";
import { newLoupe, type Loupe } from "../covers/loupe";
import { pageViewCache, type Shown } from "../covers/page-view-cache";
import { newSpotlight } from "../covers/spotlight";
import type { Engine } from "../engine/engine";

export type CoverKind = "curtain" | "spotlight" | "magnifier";
export interface CoverFlags {
  readonly curtain: boolean;
  readonly spotlight: boolean;
  readonly magnifier: boolean;
}
export interface CoverBoard {
  readonly engine: Pick<Engine, "camera" | "state" | "writeCover">;
  readonly doc: Pick<CoreDocument, "page">;
  readonly stage: { readonly clientWidth: number; readonly clientHeight: number };
}
export interface CoverStore {
  loupe: Accessor<Loupe | null>;
  setLoupe(l: Loupe | null): void;
  /** Outil qui demande le focus (lancement) ; la couche le donne puis remet `null`. */
  focus: Accessor<CoverKind | null>;
  requestFocus(k: CoverKind | null): void;
}
export interface CoverHost {
  of(b: CoverBoard): CoverStore;
  toggle(b: CoverBoard, kind: CoverKind): void;
  /** Vignettes appuyées de la page montrée, page et version prises dans l'état déjà émis : la boîte relit `flags` une fois par
   *  vignette à chaque écriture, et `engine.state()` recalcule tout l'état (ids des éléments relus du Wasm, C8 S6). */
  flags(b: CoverBoard, shown: Shown): CoverFlags;
}

function createCoverStore(): CoverStore {
  const [loupe, setLoupe] = createSignal<Loupe | null>(null);
  const [focus, setFocus] = createSignal<CoverKind | null>(null);
  return { loupe, setLoupe: (l) => void setLoupe(l), focus, requestFocus: (k) => void setFocus(k) };
}

export function createCoverHost(): CoverHost {
  const stores = new WeakMap<CoverBoard, CoverStore>();
  const of = (b: CoverBoard): CoverStore => {
    let s = stores.get(b);
    if (s === undefined) {
      s = createCoverStore();
      stores.set(b, s);
    }
    return s;
  };
  const viewOf = (b: CoverBoard) => b.doc.page(b.engine.state().page);
  const readers = new WeakMap<CoverBoard, ReturnType<typeof pageViewCache>>();
  return {
    of,
    flags(b, shown) {
      let read = readers.get(b);
      if (read === undefined) {
        read = pageViewCache();
        readers.set(b, read);
      }
      const v = read(b.doc, shown);
      return { curtain: (v?.curtain ?? null) !== null, spotlight: (v?.spotlight ?? null) !== null, magnifier: of(b).loupe() !== null };
    },
    toggle(b, kind) {
      const s = of(b);
      const page = b.engine.state().page;
      const v = viewOf(b);
      if (kind === "curtain") {
        const on = (v?.curtain ?? null) !== null;
        if (b.engine.writeCover({ type: "SetCurtain", page, curtain: on ? null : FULL_CURTAIN })) s.requestFocus(on ? null : "curtain");
      } else if (kind === "spotlight") {
        const on = (v?.spotlight ?? null) !== null;
        const next = on ? null : newSpotlight(b.engine.camera(), b.stage.clientWidth, b.stage.clientHeight);
        if (b.engine.writeCover({ type: "SetSpotlight", page, spotlight: next })) s.requestFocus(on ? null : "spotlight");
      } else {
        const on = s.loupe() !== null;
        s.setLoupe(on ? null : newLoupe(b.stage.clientWidth, b.stage.clientHeight));
        s.requestFocus(on ? null : "magnifier");
      }
    },
  };
}
