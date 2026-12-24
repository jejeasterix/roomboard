/** Barre latérale : miniatures et mises en page gardées par onglet, ports des onglets Pages et Calques (sortis d'`App.tsx`). */
import { createSignal, onCleanup, type Accessor } from "solid-js";
import { PDF_PAGE_KIND, type PageLayout } from "../core/api";
import type { TabSession, Workspace } from "../app/workspace";
import type { EngineState } from "../engine/engine";
import { pageLayoutOf } from "../engine/page";
import { createLayerRows, dropTarget } from "../app/layer-list";
import { createPageThumbs, type PageThumbs } from "./page-thumbs";
import type { LayersPort, PagesPort } from "./SideBar";

export function createPageCaches(ws: Workspace) {
  /** OS13 (U1-5) : suivi des écritures de chaque onglet dès son ouverture, barre des pages dépliée ou non. */
  const watched = new WeakSet<TabSession>();
  const layouts = new WeakMap<TabSession, Map<string, PageLayout>>();
  const watchWrites = (t: TabSession): void => {
    if (watched.has(t)) return;
    watched.add(t);
    // Annuler et rétablir ne nomment aucune page (`full`) : ils ne touchent que les pages déjà écrites depuis l'ouverture.
    const written = new Set<string>();
    const kept = new Map<string, PageLayout>();
    layouts.set(t, kept);
    t.board.engine.onWrite((w) => {
      for (const id of w.pages) written.add(id);
      const pages = w.full ? [...written] : w.pages;
      for (const id of pages) kept.delete(id);
      thumbsOf.get(t)?.invalidate(pages);
    });
  };
  /** Miniatures de page, un cache par onglet (DA7) ; libéré avec l'onglet. */
  const thumbsOf = new Map<TabSession, PageThumbs>();
  const thumbsFor = (t: TabSession): PageThumbs => {
    let c = thumbsOf.get(t);
    if (c === undefined) {
      c = createPageThumbs((id, w, signal) => ws.pageThumb(t, id, w, signal));
      thumbsOf.set(t, c);
    }
    return c;
  };
  onCleanup(() => {
    for (const c of thumbsOf.values()) c.dispose();
    thumbsOf.clear();
  });
  return { layouts, watchWrites, thumbsOf, thumbsFor };
}

export function createSidePorts(deps: {
  readonly ws: Workspace;
  readonly tick: Accessor<void>;
  readonly state: Accessor<EngineState>;
  readonly layouts: ReturnType<typeof createPageCaches>["layouts"];
  readonly thumbsFor: ReturnType<typeof createPageCaches>["thumbsFor"];
}) {
  const { ws, tick, state, layouts, thumbsFor } = deps;
  /** Page montrée de l'onglet actif, branchée sur le moteur ; « Retirer » montre d'abord la page visée (le moteur retire la montrée). */
  const pagesPort: PagesPort = {
    ids: () => {
      tick();
      state();
      return ws.active().board.doc.pageIds();
    },
    shown: () => state().page,
    layout: () => state().pageLayout ?? "landscape",
    fixedByBackdrop: () => {
      state();
      return ws.active().board.doc.page(state().page)?.backdrop?.kind === PDF_PAGE_KIND;
    },
    show: (id) => void ws.active().board.engine.showPage(id),
    move: (id, to) => void ws.active().board.engine.movePage(id, to),
    duplicate: (id) => void ws.active().board.engine.duplicatePage(id),
    remove: (id) => {
      const e = ws.active().board.engine;
      if (e.showPage(id)) e.removePage();
    },
    addAfter: (id) => void ws.active().board.engine.addPage(id),
    setLayout: (m: PageLayout) => void ws.active().board.engine.setPageMode(m),
    layoutOf: (id) => {
      tick();
      state();
      // Appelée par chaque miniature à chaque état publié : relue du document seulement après une écriture de la page.
      const t = ws.active();
      const kept = layouts.get(t);
      let layout = kept?.get(id);
      if (layout === undefined) {
        const page = t.board.doc.page(id);
        layout = page === null ? "landscape" : pageLayoutOf(page);
        if (page !== null) kept?.set(id, layout);
      }
      return layout;
    },
    // Le mode d'une page change son cadre : sa miniature gardée est refaite, même sans version neuve.
    thumb: async (id, width) => thumbsFor(ws.active()).get(id, width, pagesPort.layoutOf(id)),
  };
  /** Onglet Calques : lignes de la page montrée, sélection et glisser branchés sur le moteur. */
  const [layersDue, bumpLayers] = createSignal(undefined, { equals: false });
  const layerRows = createLayerRows(() => bumpLayers());
  onCleanup(() => layerRows.dispose());
  const layersPort: LayersPort = {
    rows: () => {
      tick();
      state();
      layersDue();
      // OH49 (GC3) : un solide porte son nom dans la liste.
      return layerRows.rows(ws.active().board.doc, state().page, (id) => ws.active().board.solidOf(id));
    },
    selected: () => state().selection ?? [],
    select: (ids) => ws.active().board.engine.select(ids),
    drop: (key, slot, shown) => {
      const b = ws.active().board;
      const t = dropTarget(b.doc, state().page, key, slot, shown);
      if (t !== null) b.engine.restack(t.ids, t.to);
    },
  };
  return { pagesPort, layersPort };
}
