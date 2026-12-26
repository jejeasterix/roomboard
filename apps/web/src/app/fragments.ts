/**
 * Opérations sur la sélection d'un onglet (C3, DAZ3) : encoder la sélection en `.rbitem` ; insérer un `.rbitem` collé
 * (centre de la vue, cascade de 24 px par collage successif du même contenu, Z7) ou déposé (centre de ses bornes au
 * point) ; insérer les pages d'un `.roomboard` après la page montrée (Z12). Assets adoptés par le magasin de l'onglet ;
 * un asset cité non lu : refus (HZ2-6, PC8). Lecture et écriture par `container-io.ts`. Pages d'un fichier : ses médias
 * liés ne sont pas insérés, avec l'avis de la copie d'un média lié (C14, R2) ; le reste l'est.
 * C4 : une ressource lue décide seule de son chemin (objets → `placeFragment`, grille → un `SetGrid`) ; la grille de
 * la page montrée s'écrit en `.rbitem` de grille.
 * cli-lot2 (D17, D19) : générique sur l'onglet `T`, lu par `view` ; `encodeIds` sert la CLI.
 */
import { carriedIds, frameAwareBounds } from "../engine/frames";
import { anchorOf, CASCADE_STEP } from "../platform/image-import";
import type { OpenedFile, Point } from "../platform/files";
import type { Change, Command, CoreDocument, CoreFactory } from "../core/api";
import type { AssetStore } from "../core/asset-store";
import { keepingMagnet } from "../grid-edit";
import { LINKED_COPY_MESSAGE, MissingAssetError, type ContainerIO, type ReadResult } from "./container-io";
import type { TabSession } from "./workspace";

export const SELECTION_NAME = "Sélection";
export const UNREAD_ITEMS_MESSAGE = "images non lues, rien n'est inséré";
export const MISSING_ITEMS_MESSAGE = "images absentes du magasin, rien n'est copié";
export const MISSING_EXPORT_MESSAGE = "images absentes du magasin, rien n'est exporté";
export const EMPTY_ITEMS_MESSAGE = "aucun élément, rien n'est inséré";
export const TAB_GONE_MESSAGE = "onglet fermé pendant la lecture, rien n'est inséré";
export const GRID_NAME = "Grille";
export const NO_GRID_MESSAGE = "cette page n'a pas de grille, rien n'est ajouté";
export const EMPTY_GRID_MESSAGE = "grille vide, rien n'est appliqué";

/** Ce que `fragments.ts` lit d'un onglet : la page l'adapte par `tabSessionView`, la CLI par son propre onglet. */
export interface FragmentTab {
  readonly assets: AssetStore;
  readonly doc: CoreDocument;
  state(): { readonly page: string; readonly selection: readonly string[] };
  anchor(at: Point | null): readonly [number, number];
  run(cmd: Command): Change | null;
  insertFragment(src: CoreDocument, dx: number, dy: number): Change | null;
  insertPages(src: CoreDocument): Change | null;
}

export interface FragmentDeps<T> {
  readonly io: Pick<ContainerIO, "encode" | "read">;
  /** C4 : document neuf de la grille en ressource. */
  readonly core: Pick<CoreFactory, "blank">;
  now(): string;
  readonly appVersion: string;
  say(message: string): Promise<void>;
  alive(tab: T): boolean;
  view(tab: T): FragmentTab;
}

/** Issue d'une insertion : refusée (avis dit), objet sans élément (avis dit) ou insérée. */
export type InsertOutcome = "inserted" | "refused" | "empty";

export interface FragmentOps<T> {
  /** Octets du `.rbitem` de la sélection, ou null (rien de sélectionné, image absente : avis dit). Autre erreur : rejet. */
  encodeSelection(tab: T, action?: "copy" | "export"): Promise<Uint8Array | null>;
  /** Ids d'une page en `.rbitem` et nombre d'éléments de sa première page ; ids vides ou image absente : null. */
  encodeIds(tab: T, page: string, ids: readonly string[], name?: string, action?: "copy" | "export"): Promise<{ readonly bytes: Uint8Array; readonly elements: number } | null>;
  /** `index` : rang dans un import (cascade, R4) ; absent, un collage suit la cascade du presse-papiers (Z7) si `at` est null. */
  insert(tab: T, rbitem: Uint8Array, name: string, at: Point | null, index?: number): Promise<boolean>;
  insertOutcome(tab: T, rbitem: Uint8Array, name: string, at: Point | null, index?: number): Promise<InsertOutcome>;
  insertPages(tab: T, file: OpenedFile): Promise<boolean>;
  /** C4 (D2, D14) : objets → insertion de `insertOutcome` ; grille → un `SetGrid` sur la page montrée (même grille :
   *  aucune étape). Le type se lit une fois, par `ContainerIO.read`. */
  insertResource(tab: T, bytes: Uint8Array, name: string, at: Point | null, index?: number): Promise<InsertOutcome>;
  /** C4 (D2) : grille de la page montrée en `.rbitem` de grille ; null : page sans grille (avis dit). */
  encodeGrid(tab: T, name?: string): Promise<Uint8Array | null>;
  resetCascade(): void;
}

const sameBytes = (a: Uint8Array, b: Uint8Array): boolean => a.length === b.length && a.every((v, i) => v === b[i]);

export function tabSessionView(t: TabSession): FragmentTab {
  return {
    assets: t.assets,
    doc: t.board.doc,
    state: () => t.board.engine.state(),
    anchor: (at) => anchorOf(t.board.stage.getBoundingClientRect(), t.board.engine.camera(), at),
    run: (cmd) => t.board.engine.run(cmd),
    insertFragment: (src, dx, dy) => t.board.engine.insertFragment(src, dx, dy),
    insertPages: (src) => t.board.engine.insertPages(src),
  };
}

export function createFragmentOps<T>(deps: FragmentDeps<T>): FragmentOps<T> {
  let last: Uint8Array | null = null;
  let cascade = 0;

  /** Refus (doc libéré) si un asset cité n'a pas été lu ou si l'onglet est fermé. */
  async function accept(tab: T, read: ReadResult, name: string): Promise<boolean> {
    if (read.unread) {
      read.doc.free();
      await deps.say(`${name} : ${UNREAD_ITEMS_MESSAGE}`);
      return false;
    }
    if (!deps.alive(tab)) {
      read.doc.free();
      await deps.say(TAB_GONE_MESSAGE);
      return false;
    }
    return true;
  }

  /** Assets de l'objet adoptés par l'onglet : après tous les contrôles, juste avant l'insertion. */
  function adopt(tab: T, read: ReadResult): void {
    const { present } = read.assets.pick(read.doc.citedAssets().map((a) => a.id));
    const assets = deps.view(tab).assets;
    for (const [id, blob] of present) assets.adopt(id, blob);
  }

  /** R2 (C14) : médias liés de l'autre document retirés de la copie lue (jamais du fichier), avec un avis. */
  async function dropLinked(doc: CoreDocument, name: string): Promise<void> {
    const linked = new Set(doc.linkedAssets().map((l) => l.id));
    if (linked.size === 0) return;
    const ids = doc.pageIds().flatMap((p) => doc.elementIds(p)).filter((id) => {
      const e = doc.element(id);
      return e?.kind === "media" && linked.has(e.media.asset);
    });
    if (ids.length > 0) doc.apply({ type: "Delete", ids });
    await deps.say(`${name} : ${LINKED_COPY_MESSAGE}`);
  }

  /** Seul chemin d'insertion d'objets lus (collage, dépôt, ressource) : cascade, centre, adoption des assets. */
  async function placeFragment(tab: T, read: ReadResult, rbitem: Uint8Array, name: string, at: Point | null, index?: number): Promise<InsertOutcome> {
    if (!(await accept(tab, read, name))) return "refused";
    const src = read.doc;
    try {
      const page = src.pageIds()[0];
      // OI68 (T7) : le cœur ne donne aucune boîte à un cadre seul : la boîte se calcule de sa vue (D39).
      const box = page === undefined ? null : frameAwareBounds(src)(src.elementIds(page));
      if (box === null) {
        await deps.say(`${name} : ${EMPTY_ITEMS_MESSAGE}`);
        return "empty";
      }
      const v = deps.view(tab);
      const [ax, ay] = v.anchor(at);
      let n = 0;
      if (index !== undefined) n = index;
      else if (at === null) {
        n = last !== null && sameBytes(last, rbitem) ? cascade + 1 : 0;
        last = rbitem;
        cascade = n;
      }
      const dx = ax + CASCADE_STEP * n - (box.x0 + box.x1) / 2;
      const dy = ay + CASCADE_STEP * n - (box.y0 + box.y1) / 2;
      adopt(tab, read);
      return v.insertFragment(src, dx, dy) !== null ? "inserted" : "refused";
    } finally {
      src.free();
    }
  }

  async function insertOutcome(tab: T, rbitem: Uint8Array, name: string, at: Point | null, index?: number): Promise<InsertOutcome> {
    const read = await deps.io.read(name, rbitem, "fragment");
    if (read === null) return "refused";
    return placeFragment(tab, read, rbitem, name, at, index);
  }

  /** D2, D38 : la grille de la ressource sur la page montrée, en un `SetGrid` ; même grille : rien. */
  async function placeGrid(tab: T, read: ReadResult, name: string): Promise<InsertOutcome> {
    if (!(await accept(tab, read, name))) return "refused";
    const src = read.doc;
    try {
      const saved = src.page(src.pageIds()[0] ?? "")?.grid ?? null;
      if (saved === null) {
        await deps.say(`${name} : ${EMPTY_GRID_MESSAGE}`);
        return "empty";
      }
      const v = deps.view(tab);
      const page = v.state().page;
      const current = v.doc.page(page)?.grid ?? null;
      const grid = keepingMagnet(saved, current);
      if (current !== null && JSON.stringify(current) === JSON.stringify(grid)) return "inserted";
      return v.run({ type: "SetGrid", page, grid }) !== null ? "inserted" : "refused";
    } finally {
      src.free();
    }
  }

  async function encodeIds(tab: T, page: string, ids: readonly string[], name: string = SELECTION_NAME, action: "copy" | "export" = "copy"): Promise<{ readonly bytes: Uint8Array; readonly elements: number } | null> {
    if (ids.length === 0) return null;
    const v = deps.view(tab);
    const frag = v.doc.extract(page, ids);
    try {
      const fp = frag.pageIds()[0];
      const elements = fp === undefined ? 0 : frag.elementIds(fp).length; // règle de `exporter` (nombre d'éléments de la première page), déplacée ici
      const bytes = await deps.io.encode(frag, v.assets, deps.now(), deps.appVersion, { kind: "fragment", name });
      return { bytes, elements };
    } catch (e) {
      if (!(e instanceof MissingAssetError)) throw e; // les autres (module absent…) portent leur propre avis
      await deps.say(action === "export" ? MISSING_EXPORT_MESSAGE : MISSING_ITEMS_MESSAGE);
      return null;
    } finally {
      frag.free();
    }
  }

  return {
    async encodeSelection(tab, action = "copy") {
      const v = deps.view(tab);
      const { page, selection } = v.state();
      // OI68 (D8) : un cadre copié, coupé ou exporté emporte ses membres ; la sélection montrée reste le cadre seul.
      return (await encodeIds(tab, page, carriedIds(v.doc, page, selection), SELECTION_NAME, action))?.bytes ?? null;
    },
    encodeIds,
    insertOutcome,
    async insertResource(tab, bytes, name, at, index) {
      const read = await deps.io.read(name, bytes, ["fragment", "grid"]);
      if (read === null) return "refused";
      return read.kind === "grid" ? placeGrid(tab, read, name) : placeFragment(tab, read, bytes, name, at, index);
    },
    async encodeGrid(tab, name = GRID_NAME) {
      const v = deps.view(tab);
      const grid = v.doc.page(v.state().page)?.grid ?? null;
      if (grid === null) {
        await deps.say(NO_GRID_MESSAGE);
        return null;
      }
      const doc = deps.core.blank();
      try {
        doc.apply({ type: "SetGrid", page: doc.pageIds()[0]!, grid });
        return await deps.io.encode(doc, v.assets, deps.now(), deps.appVersion, { kind: "grid", name });
      } finally {
        doc.free();
      }
    },
    async insert(tab, rbitem, name, at, index) {
      return (await insertOutcome(tab, rbitem, name, at, index)) === "inserted";
    },
    async insertPages(tab, file) {
      const read = await deps.io.read(file.name, file.bytes, "document", null, undefined, false); // liens retirés par dropLinked
      if (read === null) return false;
      if (!(await accept(tab, read, file.name))) return false;
      try {
        await dropLinked(read.doc, file.name);
        adopt(tab, read);
        return deps.view(tab).insertPages(read.doc) !== null;
      } finally {
        read.doc.free();
      }
    },
    resetCascade() {
      last = null;
      cascade = 0;
    },
  };
}
