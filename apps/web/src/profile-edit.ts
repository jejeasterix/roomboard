/**
 * Opérations d'édition d'un profil (C1, DAC1-1) : fonctions pures `Profile → Profile`, sans DOM ni stockage. Chaque
 * niveau garde son `rest` (clés inconnues) ; un élément inconnu n'est jamais réécrit autrement que tel quel (P16).
 * L'éditeur (`ui/ProfileEditor.tsx`) ne fait qu'appeler ces fonctions sur son brouillon.
 */
import {
  ACTION_REQUIRES,
  ACTION_TABLE,
  COLORS_ACTION,
  ANNOTATION_MAIN_ACTIONS,
  ANNOTATION_REMOTE_ACTIONS,
  ANNOTATION_ROLE,
  TABLE_ACTIONS,
  annotationBarOf,
  isKnownItem,
  isProfilesAccess,
  resetPresets,
  serializeProfile,
  TOOLBAR_PX,
  TOOL_TABLE,
  appendToLastGroup,
  presetsOf,
  uniqueId,
  type ActionId,
  type BarAnchor,
  type ButtonSize,
  type Dock,
  type PageLayout,
  type Preset,
  type Profile,
  type StartMode,
  type ToolId,
  type ToolItem,
  type Toolbar,
} from "./toolbar";
import { DEFAULT_PROFILE_ID } from "./toolbar-profiles";

export interface CatalogEntry { readonly kind: "tool" | "action"; readonly ref: string; readonly label: string }
export interface PresetField { readonly key: "color" | "width"; readonly label: string; readonly input: "color" | "number" }
export interface PresetPatch { readonly label?: string; readonly color?: string; readonly width?: number }

/** Champs que le moteur applique, par outil (P17) : seul `setPenStyle` existe (`engine.ts:446`). */
const PRESET_FIELDS: Readonly<Record<ToolId, readonly PresetField[]>> = Object.freeze({
  pen: Object.freeze([
    { key: "color", label: "Couleur", input: "color" },
    { key: "width", label: "Épaisseur", input: "number" },
  ] as const),
  fill: Object.freeze([{ key: "color", label: "Couleur", input: "color" }] as const),
});
export const PRESET_TOOLS: readonly ToolId[] = Object.freeze(Object.keys(PRESET_FIELDS));

export function presetFields(tool: ToolId): readonly PresetField[] {
  return Object.hasOwn(PRESET_FIELDS, tool) ? (PRESET_FIELDS[tool] ?? []) : [];
}

/** Préréglage ajouté, par outil : noir, épaisseur 4 (celle des livrés) pour le stylo ; noir seul pour le pot (D17). */
const NEW_PRESET: Readonly<Record<ToolId, { readonly color: string; readonly width?: number }>> = {
  pen: { color: "#000000", width: 4 },
  fill: { color: "#000000" },
};
const newPreset = (tool: ToolId) => (Object.hasOwn(NEW_PRESET, tool) ? NEW_PRESET[tool]! : NEW_PRESET["pen"]!);

const mapBar = (p: Profile, barId: string, f: (b: Toolbar) => Toolbar): Profile => ({
  ...p,
  toolbars: p.toolbars.map((b) => (b.id === barId ? f(b) : b)),
});
const mapItems = (p: Profile, f: (it: ToolItem) => ToolItem): Profile => ({
  ...p,
  toolbars: p.toolbars.map((b) => ({ ...b, groups: b.groups.map((g) => ({ ...g, items: g.items.map(f) })) })),
});
export const itemIds = (p: Profile): Set<string> => new Set(p.toolbars.flatMap((b) => b.groups.flatMap((g) => g.items.map((i) => i.id))));

const withPresets = (p: Profile, tool: ToolId, list: readonly Preset[]): Profile => ({ ...p, presets: { ...p.presets, [tool]: list } });

export const setLabel = (p: Profile, label: string): Profile => ({ ...p, label });
export const setStartMode = (p: Profile, mode: StartMode): Profile => ({ ...p, behavior: { ...p.behavior, startMode: mode } });
export const setButtonSize = (p: Profile, size: ButtonSize): Profile => ({ ...p, interface: { ...p.interface, buttonSize: size } });
/** OT74 : taille de la barre d'outils principale, bornée et au pas de `TOOLBAR_PX`. */
export function setToolbarPx(p: Profile, px: number): Profile {
  if (!Number.isFinite(px)) return p;
  const { min, max, step } = TOOLBAR_PX;
  const toolbarPx = Math.min(max, Math.max(min, min + Math.round((px - min) / step) * step));
  return { ...p, interface: { ...p.interface, toolbarPx } };
}
export const setDock = (p: Profile, barId: string, dock: Dock): Profile => mapBar(p, barId, (b) => ({ ...b, dock }));
/** personnalisation-1a (décisions 20, 22) : ancre de l'îlot ; null retire le champ (voie par défaut). */
export const setAnchor = (p: Profile, barId: string, a: BarAnchor | null): Profile =>
  mapBar(p, barId, (b) => {
    if (a !== null) return { ...b, anchor: a };
    const { anchor: _gone, ...kept } = b;
    return kept;
  });
export const setCollapsed = (p: Profile, barId: string, c: boolean): Profile => mapBar(p, barId, (b) => ({ ...b, collapsed: c }));
/** personnalisation-1a (décision 7) : mode de la page neuve. */
export const setPageMode = (p: Profile, m: PageLayout): Profile => ({ ...p, behavior: { ...p.behavior, pageMode: m } });

/** Faux pour l'accès au menu Profil (P33) et pour un élément inconnu (P16, réécrit tel quel). */
export const canHide = (item: ToolItem): boolean => isKnownItem(item) && !isProfilesAccess(item);

export function setHidden(p: Profile, itemId: string, hidden: boolean): Profile {
  return mapItems(p, (it) => {
    if (it.id !== itemId || !canHide(it)) return it;
    if (hidden) return { ...it, hidden: true };
    const { hidden: _shown, ...kept } = it;
    return kept;
  });
}

/** Élément sans ligne dans l'éditeur (action retirée, U13) : les rangs et les crans se comptent sans lui, il garde sa place. */
export type SkipItem = (it: ToolItem) => boolean;
const NO_SKIP: SkipItem = () => false;

/** Un cran vers le haut (-1) ou le bas (1) ; à la frontière d'un groupe, l'élément entre dans le groupe voisin (P14).
 *  Les éléments `skip` (sans ligne) sont enjambés : un cran = une ligne montrée. */
export function moveItem(p: Profile, barId: string, itemId: string, delta: -1 | 1, skip: SkipItem = NO_SKIP): Profile {
  return mapBar(p, barId, (bar) => {
    const g = bar.groups.findIndex((gr) => gr.items.some((it) => it.id === itemId));
    if (g === -1) return bar;
    const items = bar.groups[g]!.items;
    const i = items.findIndex((it) => it.id === itemId);
    const moved = items[i]!;
    const lists = bar.groups.map((gr) => [...gr.items]);
    let j = i + delta;
    while (j >= 0 && j < items.length && skip(items[j]!)) j += delta;
    if (j >= 0 && j < items.length) {
      lists[g]![i] = items[j]!;
      lists[g]![j] = moved;
    } else {
      const ng = g + delta;
      if (ng < 0 || ng >= bar.groups.length) return bar;
      lists[g]!.splice(i, 1);
      if (delta === -1) lists[ng]!.push(moved);
      else lists[ng]!.unshift(moved);
    }
    return { ...bar, groups: bar.groups.map((gr, k) => ({ ...gr, items: lists[k]! })) };
  });
}

/**
 * design-l3 (L3-14) : lâcher au rang `to` de la liste aplatie de la barre **sans** l'élément (ramené à [0, n]) ; rang 0 :
 * tête du premier groupe ; sinon l'élément rejoint le groupe de celui qui le précède. Un groupe vidé reste (comme
 * `moveItem`). Rang non fini, barre ou élément absents : rien ne change. Les éléments `skip` (sans ligne) ne comptent
 * pas dans le rang : l'élément se pose juste après la ligne montrée qui le précède.
 */
export function moveItemTo(p: Profile, barId: string, itemId: string, to: number, skip: SkipItem = NO_SKIP): Profile {
  return mapBar(p, barId, (bar) => {
    if (!Number.isFinite(to)) return bar;
    const g = bar.groups.findIndex((gr) => gr.items.some((it) => it.id === itemId));
    if (g === -1) return bar;
    const moved = bar.groups[g]!.items.find((it) => it.id === itemId)!;
    const lists = bar.groups.map((gr) => gr.items.filter((it) => it.id !== itemId));
    const shown = (l: ToolItem[]): number => l.filter((it) => !skip(it)).length;
    const total = lists.reduce((n, l) => n + shown(l), 0);
    const rank = Math.max(0, Math.min(Math.trunc(to), total));
    if (rank === 0) {
      lists[0]!.unshift(moved);
    } else {
      let left = rank;
      for (const l of lists) {
        if (left <= shown(l)) {
          let at = 0;
          for (let seen = 0; seen < left; at++) if (!skip(l[at]!)) seen++;
          l.splice(at, 0, moved);
          break;
        }
        left -= shown(l);
      }
    }
    return { ...bar, groups: bar.groups.map((gr, k) => ({ ...gr, items: lists[k]! })) };
  });
}

/** Seule action de `ANNOTATION_MAIN_ACTIONS` proposée à toute barre : l'entrée en annotation (`toolbar.ts:660`). */
const ANNOTATION_ENTRY: ActionId = "desktop-annotation";
/** Actions qui n'agissent que dans la barre montrée en annotation : bascule, écran suivant, figer, envoyer. */
const ONLY_IN_ANNOTATION: ReadonlySet<ActionId> = new Set([...ANNOTATION_MAIN_ACTIONS].filter((a) => a !== ANNOTATION_ENTRY));
/** Actions qui agissent en annotation : fenêtre principale et rejouées dans `annotate` (`toolbar.ts:653`, `:660`). */
const ACTS_IN_ANNOTATION: ReadonlySet<ActionId> = new Set([...ANNOTATION_MAIN_ACTIONS, ...ANNOTATION_REMOTE_ACTIONS]);

/** personnalisation-1a (décision 27) : navigation de page, dans la barre d'outils, jamais proposée à la barre `pages`. */
const PAGE_NAV: ReadonlySet<ActionId> = new Set(["page-prev", "page-next", "page-number"]);

/** OH12 (#15) : outils du tableau seul, jamais proposés à une barre de rôle `annotation` (fenêtre `annotate` sans fabrique laser). */
const BOARD_ONLY_TOOLS: ReadonlySet<string> = new Set(["laser"]);

type CatalogKind = "annotation" | "shown-in-annotation" | "board";
/** design-l3 (L3-17) : actions proposées selon la barre (table, ferme le constat `toolbar-profiles.ts:112`). */
const CATALOG_ACTIONS: Readonly<Record<CatalogKind, (id: ActionId) => boolean>> = {
  annotation: (id) => ACTS_IN_ANNOTATION.has(id),
  "shown-in-annotation": () => true,
  board: (id) => !ONLY_IN_ANNOTATION.has(id),
};
/** Barre de rôle `annotation` ; barre `tools` montrée en annotation (profil d'avant L4, `annotationBarOf`) ; toute autre. */
const catalogKind = (p: Profile, bar: Toolbar): CatalogKind =>
  bar.role === ANNOTATION_ROLE ? "annotation" : annotationBarOf(p)?.id === bar.id ? "shown-in-annotation" : "board";

/**
 * Ce qu'on peut ajouter à une barre (P15 ; design-l3, L3-17) : barre `pages` = actions seules, autre rôle = outils puis
 * actions ; actions filtrées par `CATALOG_ACTIONS` selon la barre ; moins ce qu'elle a ; jamais les actions du tableau.
 */
export function catalog(p: Profile, barId: string): CatalogEntry[] {
  const bar = p.toolbars.find((b) => b.id === barId);
  if (bar === undefined) return [];
  const offered = CATALOG_ACTIONS[catalogKind(p, bar)];
  const items = bar.groups.flatMap((g) => g.items);
  const tools = new Set(items.flatMap((it) => (it.kind === "tool" && it.tool !== undefined ? [it.tool] : [])));
  const actions = new Set(items.flatMap((it) => (it.kind === "action" && it.action !== undefined ? [it.action] : [])));
  const toolEntries: CatalogEntry[] =
    bar.role === "pages"
      ? []
      : Object.entries(TOOL_TABLE).filter(([id]) => !tools.has(id) && !(catalogKind(p, bar) === "annotation" && BOARD_ONLY_TOOLS.has(id)))
        .map(([id, e]) => ({ kind: "tool", ref: id, label: e.label }));
  const actionEntries: CatalogEntry[] = Object.entries(ACTION_TABLE)
    .filter(([id]) => offered(id) && !actions.has(id) && !TABLE_ACTIONS.includes(id)) // actions du tableau : rangée contextuelle (C10a)
    .filter(([id]) => bar.role !== "pages" || !PAGE_NAV.has(id))
    // OU4 : absente de la plupart des versions (web, sans identifiant Google) : Réglages et recherche seulement.
    .filter(([id]) => id !== "google-drive")
    // OT37 : « Couleurs » ouvre la rangée du trait, que seule la première barre d'outils porte.
    .filter(([id]) => id !== COLORS_ACTION || p.toolbars.find((b) => b.role === "tools")?.id === bar.id)
    .map(([id, e]) => ({ kind: "action", ref: id, label: e.label }));
  return [...toolEntries, ...actionEntries];
}

/** Ajoute en fin de barre ; id = celui de l'outil ou de l'action s'il est libre dans tout le profil, sinon `<id>-<n>`. */
export function addItem(p: Profile, barId: string, entry: CatalogEntry): Profile {
  if (!p.toolbars.some((b) => b.id === barId)) return p;
  const item: ToolItem = {
    id: uniqueId(entry.ref, itemIds(p)),
    kind: entry.kind,
    ...(entry.kind === "tool" ? { tool: entry.ref } : { action: entry.ref }),
    label: entry.label,
    requires: entry.kind === "action" ? (ACTION_REQUIRES[entry.ref] ?? []) : [],
    rest: {},
  };
  return mapBar(p, barId, (bar) => appendToLastGroup(bar, item, "groupe"));
}

export function addPreset(p: Profile, tool: ToolId): Profile {
  const list = presetsOf(p.presets, tool);
  const id = uniqueId("couleur", new Set(list.map((x) => x.id)));
  return withPresets(p, tool, [...list, { id, label: `Couleur ${list.length + 1}`, ...newPreset(tool), rest: {} }]);
}

/** OS13 (U2-8) : épaisseur la plus large d'un préréglage ; au-delà, un trait couvre la page. */
export const PRESET_WIDTH_MAX = 100;

/** Libellé vide, couleur vide, épaisseur ≤ 0 ou non finie : valeur gardée. */
export function updatePreset(p: Profile, tool: ToolId, id: string, patch: PresetPatch): Profile {
  if (!Object.hasOwn(p.presets, tool)) return p;
  return withPresets(
    p,
    tool,
    presetsOf(p.presets, tool).map((x) => {
      if (x.id !== id) return x;
      const label = patch.label !== undefined && patch.label.trim() !== "" ? patch.label.trim() : x.label;
      const color = patch.color !== undefined && patch.color !== "" ? patch.color : x.color;
      const width = patch.width !== undefined && Number.isFinite(patch.width) && patch.width > 0 ? Math.min(patch.width, PRESET_WIDTH_MAX) : x.width;
      return { ...x, label, ...(color !== undefined ? { color } : {}), ...(width !== undefined ? { width } : {}) };
    }),
  );
}

export function removePreset(p: Profile, tool: ToolId, id: string): Profile {
  if (!Object.hasOwn(p.presets, tool)) return p;
  const left = presetsOf(p.presets, tool).filter((x) => x.id !== id);
  if (tool === "fill" && left.length === 0) {
    // PC7 : plus aucun préréglage du pot, la clé part et le pot revient à sa liste figée.
    const { fill: _gone, ...rest } = p.presets;
    return { ...p, presets: rest };
  }
  return withPresets(p, tool, left);
}

/** « Rétablir les barres » (U12) : barres, taille des boutons et de la barre d'outils (OT74) de l'origine ; le reste du profil ne bouge pas. */
export function resetToolbars(p: Profile, from: Profile): Profile {
  return { ...p, toolbars: from.toolbars, interface: { ...from.interface, rest: p.interface.rest } };
}

/** « Rétablir les préréglages » (U12) : chaque outil de `p` et de `from` repris de `from`. */
export function resetAllPresets(p: Profile, from: Profile): Profile {
  const tools = [...new Set([...Object.keys(p.presets), ...Object.keys(from.presets)])];
  return tools.reduce((acc, tool) => resetPresets(acc, tool, from), p);
}

/** « Remettre à zéro ce profil » d'un profil de l'utilisateur (P6) : barres, taille, préréglages, démarrage de `from`. */
export function resetToOrigin(p: Profile, from: Profile): Profile {
  return { ...resetAllPresets(resetToolbars(p, from), from), behavior: from.behavior };
}

/** Origine (P3) : le livré de même `id`, sinon celui nommé par `basedOn`, sinon `defaut`. */
export function originOf(p: Profile, builtins: readonly Profile[]): Profile {
  const find = (id: string | undefined): Profile | undefined => (id === undefined ? undefined : builtins.find((b) => b.id === id));
  return find(p.id) ?? find(p.basedOn) ?? find(DEFAULT_PROFILE_ID) ?? builtins[0]!;
}

/** design-l3 (L3-20, L3-32) : même profil écrit (`serializeProfile`) ; partagé par l'éditeur et l'application. */
export function sameProfile(a: Profile, b: Profile): boolean {
  return JSON.stringify(serializeProfile(a)) === JSON.stringify(serializeProfile(b));
}

/** design-l3 (L3-32) : quitter un brouillon : `go` tout de suite s'il égale le profil enregistré, sinon après un Oui à
 *  `confirm(abandonQuestion)`. Règle partagée par l'éditeur et l'application. */
export function leaveDraft(draft: Profile, saved: Profile, confirm: (message: string) => Promise<boolean>, go: () => void): void {
  if (sameProfile(draft, saved)) return go();
  void confirm(abandonQuestion(saved.label)).then((ok) => {
    if (ok) go();
  });
}

/** design-l3 (L3-32) : question posée avant d'abandonner un brouillon différent du profil enregistré. */
export const abandonQuestion = (label: string): string => `Abandonner les changements du profil « ${label} » ?`;
