/**
 * Lignes de l'onglet Calques (personnalisation-1a, décisions 16 et 17) : l'ordre de `elementIds` EST l'empilement
 * (le dernier est au premier plan). Une ligne par objet libre ou par groupe extérieur, premier plan d'abord ; deux
 * lignes fixes : « Grille » (à sa place selon `above`) et « Fond de la page » (toujours en bas). Fonctions pures sur le
 * document : aucun état, aucune écriture. `dropTarget` et `stepTarget` rendent le rang `to` de `Restack`.
 */
import type { CoreDocument, ElementView } from "../core/api";
import { isFrameView, SLIDE_PREFIX, slideFramesOfViews } from "../engine/frames";
import { outerGroup } from "../engine/groups";
import { TOOL_ICONS } from "../ui/icons";
import { SOLID_LABELS, type SolidSpec } from "../engine/maths/solids";

export interface LayerRow {
  /** Clé stable : id de l'objet, `group:<id du groupe>`, `grid` ou `backdrop`. */
  readonly key: string;
  /** Ids portés par la ligne, du bas vers le haut de la pile ; vide pour une ligne fixe. */
  readonly ids: readonly string[];
  readonly label: string;
  /** Sorte de l'objet (`shape`, `text`…), ou `group`, `grid`, `backdrop`. */
  readonly kind: string;
  readonly fixed: boolean;
  /** Clé d'`ICONS` : l'icône de l'outil qui pose l'objet (`TOOL_ICONS`), `layers` pour un groupe. */
  readonly icon: string;
}

type Reader = Pick<CoreDocument, "elementIds" | "element" | "page">;

export const GRID_LABEL = "Grille";
export const BACKDROP_LABEL = "Fond de la page";
const TEXT_EXCERPT = 24;

const SHAPE_LABELS: Readonly<Record<string, string>> = { rect: "Rectangle", ellipse: "Ellipse", line: "Ligne", arrow: "Flèche" };
const KIND_LABELS: Readonly<Record<string, string>> = {
  stroke: "Trait",
  image: "Image",
  media: "Média",
  model3d: "Modèle 3D",
  table: "Tableau",
  fill: "Zone remplie",
};

/** OH49 : réglages du solide `id` (index de la session) ; null : pas un solide, ou fichier pas encore lu. */
export type SolidOf = (id: string) => SolidSpec | null;

/** Nom d'un objet libre : sa sorte, et pour un texte le début de son contenu. */
function labelOf(el: ElementView, slides: ReadonlyMap<string, string>, solidOf?: SolidOf): string {
  if (isFrameView(el)) return slides.get(el.id) ?? SLIDE_PREFIX;
  // OH49 (GC3) : un solide porte son nom (« Cube », « Pavé »…), jamais « Modèle 3D ».
  if (el.kind === "model3d") {
    const spec = solidOf?.(el.id) ?? null;
    if (spec !== null) return SOLID_LABELS[spec.kind] ?? "Solide";
  }
  if (el.kind === "shape") return SHAPE_LABELS[el.shape.shape] ?? "Forme";
  if (el.kind === "text") {
    const first = el.text.content.trim().split("\n")[0] ?? "";
    return first === "" ? "Texte" : `Texte : ${first.length > TEXT_EXCERPT ? `${first.slice(0, TEXT_EXCERPT - 1)}…` : first}`;
  }
  if (el.kind === "fill" && el.fill.cells === true) return "Cases coloriées";
  return KIND_LABELS[el.kind] ?? "Élément";
}

/** Icône d'une sorte : celle de son outil (forme : rect, ellipse, ligne ou flèche), sinon `rect`. */
function iconOf(el: ElementView): string {
  if (isFrameView(el)) return "frame";
  if (el.kind === "shape") return TOOL_ICONS[el.shape.shape] ?? "rect";
  if (el.kind === "stroke") return TOOL_ICONS["pen"]!;
  if (el.kind === "text" || el.kind === "table" || el.kind === "fill") return TOOL_ICONS[el.kind]!;
  return el.kind === "image" ? "library" : "rect";
}

interface Unit {
  readonly key: string;
  readonly ids: string[];
  /** Rangs dans la pile (du bas, à partir de 0), croissants. */
  readonly at: number[];
  readonly kind: string;
  readonly icon: string;
  label: string;
}

/** Unités mobiles, premier plan d'abord ; une unité se place à son membre le plus haut. */
function units(doc: Reader, page: string, solidOf?: SolidOf): { readonly list: Unit[]; readonly stack: readonly string[] } {
  const stack = doc.elementIds(page);
  const byKey = new Map<string, Unit>();
  const views = stack.map((id) => doc.element(id));
  // OI68 (T7, D7) : « Diapo N » ou son nom, calculé une fois pour toute la page.
  const slides = new Map(slideFramesOfViews(views.filter((v): v is ElementView => v !== null)).map((f) => [f.id, f.label] as const));
  stack.forEach((id, rank) => {
    const el = views[rank] ?? null;
    if (el === null) return;
    const g = outerGroup(el);
    const key = g === null ? id : `group:${g}`;
    let u = byKey.get(key);
    if (u === undefined) {
      u = { key, ids: [], at: [], kind: g === null ? (isFrameView(el) ? "frame" : el.kind) : "group", icon: g === null ? iconOf(el) : "layers", label: g === null ? labelOf(el, slides, solidOf) : "" };
      byKey.set(key, u);
    }
    u.ids.push(id);
    u.at.push(rank);
  });
  const list = [...byKey.values()];
  for (const u of list) if (u.kind === "group") u.label = `Groupe (${u.ids.length})`;
  list.sort((a, b) => b.at[b.at.length - 1]! - a.at[a.at.length - 1]!);
  return { list, stack };
}

export function layerRows(doc: Reader, page: string, solidOf?: SolidOf): readonly LayerRow[] {
  const mobile: LayerRow[] = units(doc, page, solidOf).list.map((u) => ({ key: u.key, ids: u.ids, label: u.label, kind: u.kind, fixed: false, icon: u.icon }));
  const grid = doc.page(page)?.grid ?? null;
  const gridRow: LayerRow[] = grid !== null && grid.visible ? [{ key: "grid", ids: [], label: GRID_LABEL, kind: "grid", fixed: true, icon: "grid" }] : [];
  const backdrop: LayerRow = { key: "backdrop", ids: [], label: BACKDROP_LABEL, kind: "backdrop", fixed: true, icon: "rectangle-horizontal" };
  const above = grid?.above === true;
  return above ? [...gridRow, ...mobile, backdrop] : [...mobile, ...gridRow, backdrop];
}

/** OR91 (A8) : temps mort sans écriture avant de refaire la liste quand seuls des traits sont venus au-dessus. */
export const LAYERS_IDLE_MS = 700;

/** Lignes gardées de l'onglet Calques. */
export interface LayerRowsCache {
  rows(doc: Reader & Pick<CoreDocument, "version">, page: string, solidOf?: SolidOf): readonly LayerRow[];
  dispose(): void;
}

const sameRow = (a: LayerRow, b: LayerRow): boolean =>
  a.label === b.label && a.kind === b.kind && a.icon === b.icon && a.fixed === b.fixed && a.ids.length === b.ids.length && a.ids.every((id, i) => id === b.ids[i]);

/**
 * OR91 (A8) : un trait relâché relisait toute la page pour refaire la liste, juste quand la lettre suivante commence. Des
 * traits écrits au-dessus de la pile n'entrent dans la liste qu'après `LAYERS_IDLE_MS` sans écriture (`refresh` la fait
 * relire) ; tout autre changement la refait tout de suite (plus d'écritures que de traits venus : autre chose a changé). Une ligne inchangée garde son objet : sa rangée reste en place.
 */
export function createLayerRows(refresh: () => void): LayerRowsCache {
  let last: { readonly doc: Reader; readonly page: string; readonly version: number; readonly stack: readonly string[]; readonly rows: readonly LayerRow[] } | null = null;
  let waiting: { readonly version: number; readonly timer: ReturnType<typeof setTimeout> } | null = null;
  let due = false;
  const stop = (): void => {
    if (waiting !== null) clearTimeout(waiting.timer);
    waiting = null;
  };
  /** `stack` = la pile montrée, puis au moins un élément, tous des traits libres. */
  const strokesAdded = (doc: Reader, shown: readonly string[], stack: readonly string[]): boolean =>
    stack.length > shown.length &&
    shown.every((id, i) => stack[i] === id) &&
    stack.slice(shown.length).every((id) => {
      const el = doc.element(id);
      return el?.kind === "stroke" && outerGroup(el) === null;
    });
  return {
    rows(doc, page, solidOf) {
      const stack = doc.elementIds(page);
      const version = doc.version();
      if (!due && last !== null && last.doc === doc && last.page === page && version - last.version === stack.length - last.stack.length && strokesAdded(doc, last.stack, stack)) {
        if (waiting?.version !== version) {
          stop();
          waiting = { version, timer: setTimeout(() => { waiting = null; due = true; refresh(); }, LAYERS_IDLE_MS) };
        }
        return last.rows;
      }
      stop();
      due = false;
      const old = new Map((last?.rows ?? []).map((r) => [r.key, r] as const));
      const rows = layerRows(doc, page, solidOf).map((r) => {
        const o = old.get(r.key);
        return o !== undefined && sameRow(o, r) ? o : r;
      });
      last = { doc, page, version, stack, rows };
      return rows;
    },
    dispose: stop,
  };
}

/** Rang de chaque id de `stack` une fois `block` retiré. */
function restIndex(stack: readonly string[], block: ReadonlySet<string>): Map<string, number> {
  const out = new Map<string, number>();
  for (const id of stack) if (!block.has(id)) out.set(id, out.size);
  return out;
}

/**
 * Glisser d'une ligne : `rank` = rang de lâcher dans la liste des lignes mobiles sans la ligne tirée (premier plan = 0,
 * même convention que `startSortDrag`). Rend `Restack` pour le bloc de la ligne ; null si la ligne ne bouge pas.
 * `shown` (OR91) : clés mobiles montrées au début du geste. La pile a pu changer depuis (traits écrits juste avant) : la
 * ligne se pose sous la première encore là de celles qui étaient au-dessus du lâcher, à défaut sur celle du dessous.
 */
export function dropTarget(doc: Reader, page: string, key: string, rank: number, shown?: readonly string[]): { readonly ids: string[]; readonly to: number } | null {
  const { list, stack } = units(doc, page);
  const from = list.findIndex((u) => u.key === key);
  const now = list.filter((u) => u.key !== key).map((u) => u.key);
  const others = (shown ?? []).filter((k) => k !== key);
  const above = others.slice(0, rank).reverse().find((k) => now.includes(k));
  const next = others.slice(rank).find((k) => now.includes(k));
  const slot = above !== undefined ? now.indexOf(above) + 1 : rank > 0 && next !== undefined ? now.indexOf(next) : rank;
  if (from < 0 || slot === from) return null;
  const moved = list[from]!;
  const order = list.filter((_, i) => i !== from);
  const at = Math.max(0, Math.min(order.length, slot));
  const below = order[at]; // la ligne qui, après le lâcher, est juste sous le bloc
  const rest = restIndex(stack, new Set(moved.ids));
  const to = below === undefined ? 0 : rest.get(below.ids[below.ids.length - 1]!)! + 1;
  return { ids: moved.ids, to };
}

/** Un rang vers le premier plan (`up`) ou l'arrière-plan (`down`) pour les unités touchées par `ids` ; null si impossible. */
export function stepTarget(doc: Reader, page: string, ids: readonly string[], dir: "up" | "down"): number | null {
  const { list, stack } = units(doc, page);
  const want = new Set(ids);
  const picked = list.flatMap((u, i) => (u.ids.some((id) => want.has(id)) ? [i] : []));
  if (picked.length === 0) return null;
  const block = new Set(picked.flatMap((i) => list[i]!.ids));
  const rest = restIndex(stack, block);
  if (dir === "up") {
    const over = list[Math.min(...picked) - 1];
    return over === undefined ? null : rest.get(over.ids[over.ids.length - 1]!)! + 1;
  }
  const under = list[Math.max(...picked) + 1];
  return under === undefined ? null : rest.get(under.ids[0]!)!;
}

/** Ids des unités touchées par `ids` (un groupe entier), dans l'ordre de la pile. */
export function wholeUnits(doc: Reader, page: string, ids: readonly string[]): string[] {
  const want = new Set(ids);
  const { list, stack } = units(doc, page);
  const keep = new Set(list.filter((u) => u.ids.some((id) => want.has(id))).flatMap((u) => u.ids));
  return stack.filter((id) => keep.has(id));
}
