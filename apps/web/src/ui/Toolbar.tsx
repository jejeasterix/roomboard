import { For, Show, createEffect, createMemo, createSignal, onCleanup, onMount, type Accessor, type JSX } from "solid-js";
import { listenWebDrop } from "../platform/drop-web";
import type { ToolbarHost } from "../app/toolbar-host";
import {
  ACTION_TABLE,
  ANNOTATION_ROLE,
  COLORS_ACTION,
  FILL_NONE_LABEL,
  fillChoices,
  presetsOf,
  TABLE_ACTIONS,
  TABLE_FILLS,
  TOOL_TABLE,
  itemsForMode,
  type ActionId,
  type StartMode,
  type ButtonSize,
  type Preset,
  type RuntimeCapabilities,
  type Toolbar as Bar,
  type ToolId,
  type ToolItem,
  withNavTogether,
} from "../toolbar";
import { DEFAULT_FILL_TOLERANCE } from "../engine/engine";
import { FormatRow } from "./FormatRow";
import { SelectionRow } from "./SelectionRow";
import { Icon, IconButton, TipBubble, tipPointerHandlers } from "./IconButton";
import { iconFor } from "./icons";
import { itemState, pagesLabel, type ToolbarView } from "./item-state";
import { padToPixel } from "./Island";
import { PointerSwitch } from "./PointerSwitch";
import { buttonShortcut, toolShortcut } from "./shortcuts";
import { createTip, TIP_HOLD_MS } from "./tooltip";
import { profileWidths, rowColors, styleInRow, WIDTH_OPTIONS, type RowColor } from "./tool-options";
import { HIGHLIGHT_COLORS, HIGHLIGHT_WIDTHS } from "../engine/item-style";

/** Libellé du curseur du pot (C6b, B10). */
const FILL_TOLERANCE_LABEL = "Tolérance";

/** Préréglages d'un profil, par outil (`Profile["presets"]`). */
export type PresetTable = Readonly<Record<ToolId, readonly Preset[]>>;

export interface ToolbarProps {
  readonly bar: Bar;
  readonly caps: Accessor<RuntimeCapabilities>;
  readonly view: Accessor<ToolbarView>;
  readonly size: Accessor<ButtonSize>;
  readonly host: ToolbarHost;
  /** Préréglages du profil : une barre de rôle `tools` ou `annotation` montre ceux de l'outil actif en fin de barre
   *  (C1, P18 ; design-l4, L4-4). */
  readonly presets?: Accessor<PresetTable>;
  /** C11a (P7, P19) : mode de la fenêtre ; absent : tableau. */
  readonly mode?: Accessor<StartMode>;
  /** design-l2 (L2-8) : barre repliée dans son îlot (poignée et Déplier seuls) ; absent : dépliée. */
  readonly collapsed?: Accessor<boolean>;
  /** OT85 : rangées contextuelles dans un îlot séparé même quand la barre est posée à un bord ; absent : seulement en `floating`. */
  readonly apart?: Accessor<boolean>;
}

interface Ctx {
  readonly view: Accessor<ToolbarView>;
  readonly host: ToolbarHost;
  /** OT37 (C9) : rangée du trait ouverte par « Couleurs ». */
  readonly colors: { readonly open: Accessor<boolean>; toggle(): void };
}

/** design-l4 (L4-10) : actions rendues en boutons pleins (fond violet, icône blanche), accolées quand elles se suivent. */
const PRIMARY_ACTIONS: ReadonlySet<ActionId> = new Set(["annotation-send", "annotation-send-new"]);
/** design-l4 (L4-11) : icône de la zone de dépôt (Lucide file-down). */
const DROP_ICON = "drop";

function Button(props: { item: ToolItem; ctx: Ctx; onPress: () => void }): JSX.Element {
  const st = createMemo(() => itemState(props.item, props.ctx.view()));
  const primary = props.item.kind === "action" && PRIMARY_ACTIONS.has(props.item.action ?? "");
  const keys = props.item.kind === "action" ? buttonShortcut(props.item.action) : props.item.kind === "tool" ? toolShortcut(props.item.tool) : null;
  return (
    <IconButton
      icon={iconFor(props.item, st().icon)}
      label={st().label}
      pressed={st().pressed}
      disabled={st().disabled}
      shortcut={keys}
      tip={props.item.kind === "action" ? ACTION_TABLE[props.item.action ?? ""]?.tip : undefined}
      attrs={primary ? { "data-item": props.item.id, class: "rb-primary" } : { "data-item": props.item.id }}
      onPress={() => props.onPress()}
    />
  );
}

/** OS13 (U1-11) : nom lu de chaque rôle de barre ; l'identifiant interne n'est jamais montré. */
const BAR_NAMES: Readonly<Record<string, string>> = { tools: "Outils", menu: "Menu", history: "Historique", panels: "Panneaux", annotation: "Annotation" };

/** Zone de dépôt (design-l4, L4-11) : icône, libellé en `rb-sr` (le `textContent` reste le libellé), infobulle de L1. */
function Drop(props: { item: ToolItem; ctx: Ctx }): JSX.Element {
  let el: HTMLDivElement | undefined;
  const tip = createTip();
  onMount(() => {
    const off = listenWebDrop(el ?? null, (files, at) => props.ctx.host.dropFiles(files, at), { stopPropagation: true });
    onCleanup(off);
  });
  return (
    <>
      <div
        class="rb-drop"
        role="group"
        aria-label={props.item.label}
        data-item={props.item.id}
        ref={el}
        {...tipPointerHandlers(tip)}
      >
        <Icon name={DROP_ICON} />
        <span class="rb-sr">{props.item.label}</span>
      </div>
      <TipBubble tip={tip} label={props.item.label} anchor={() => el!} />
    </>
  );
}

/** personnalisation-1a (T6, décisions 25, 27) : compteur « 2 / 5 » de la barre d'outils, bouton à icône qui ouvre la barre
 *  latérale. Il porte `#pages` (unique tant que PagesBar existe : elle ne rend plus le sien sans Précédente/Suivante) ;
 *  son nom accessible est le compteur, l'infobulle garde le libellé de l'action. */
function PageCounter(props: { item: ToolItem; ctx: Ctx }): JSX.Element {
  const st = createMemo(() => itemState(props.item, props.ctx.view()));
  const text = createMemo(() => pagesLabel(props.ctx.view()));
  const tip = createTip();
  const keys = buttonShortcut(props.item.action);
  let button: HTMLButtonElement | undefined;
  return (
    <>
      <button
        id="pages"
        ref={button}
        type="button"
        class="rb-pages-count"
        data-item={props.item.id}
        aria-label={text()}
        aria-pressed={st().pressed ?? undefined}
        aria-keyshortcuts={keys?.aria ?? undefined}
        disabled={st().disabled}
        onClick={() => props.ctx.host.runAction(props.item.action ?? "")}
        {...tipPointerHandlers(tip)}
        onBlur={() => tip.blur(document.hasFocus())}
      >
        <Icon name={iconFor(props.item, st().icon) ?? ""} />
        <span ref={(el) => onCleanup(padToPixel(el))}>{text()}</span>
      </button>
      <TipBubble tip={tip} label={st().label} anchor={() => button!} keys={keys?.text} />
    </>
  );
}

/** OG69 (G4) : action du Créateur, ouverte par l'appui long ou le clic droit sur le bouton Grille. */
const GRID_PANEL_ACTION = "grid";

/**
 * OG69 (G4) : bouton Grille de l'îlot de page. Un toucher, un clic, Entrée ou Espace : `grid-toggle` (dernière grille
 * utilisée). Appui long (500 ms, le délai de l'infobulle) ou clic droit : le Créateur ; le relâcher qui suit ne bascule pas.
 * Au clavier, Ctrl+Maj+' ouvre le Créateur (`gridKey`).
 */
function GridToggle(props: { item: ToolItem; ctx: Ctx }): JSX.Element {
  const st = createMemo(() => itemState(props.item, props.ctx.view()));
  const keys = buttonShortcut(props.item.action);
  const tip = createTip();
  let button: HTMLButtonElement | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  /** Le Créateur est ouvert par ce geste : le clic du relâcher est ignoré, et un second déclencheur aussi. */
  let held = false;
  const stop = (): void => {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
  };
  onCleanup(stop);
  const openCreator = (): void => {
    stop();
    if (held) return;
    held = true;
    // G1 : le bouton est l'ouvreur (focus rendu à la fermeture) ; le panneau prend ensuite le focus sur Type.
    button?.focus({ preventScroll: true });
    props.ctx.host.runAction(GRID_PANEL_ACTION);
  };
  return (
    <>
      <button
        ref={button}
        type="button"
        class="rb-ib rb-grid-toggle"
        data-item={props.item.id}
        aria-label={st().label}
        aria-pressed={st().pressed ?? undefined}
        aria-keyshortcuts={keys?.aria ?? undefined}
        disabled={st().disabled}
        {...tipPointerHandlers(tip)}
        onPointerDown={(e) => {
          // Au doigt et au stylet, pas d'événements souris de compatibilité : leur mousedown, après un appui long,
          // reprendrait au panneau le focus posé sur Type. Le clic, lui, a toujours lieu.
          if (e.pointerType !== "mouse") e.preventDefault();
          tip.down(e.pointerType);
          held = false;
          stop();
          if (e.button === 0) timer = setTimeout(openCreator, TIP_HOLD_MS);
        }}
        onPointerUp={() => {
          tip.up();
          stop();
        }}
        onPointerCancel={() => {
          tip.up();
          stop();
        }}
        onPointerLeave={(e) => {
          if (e.pointerType === "mouse") tip.leave();
          stop();
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          openCreator();
        }}
        onClick={(e) => {
          // Le relâcher d'un appui long est ignoré ; une activation au clavier (detail 0) bascule toujours.
          const skip = held && e.detail !== 0;
          held = false;
          if (skip) return;
          props.ctx.host.runAction(props.item.action ?? "");
        }}
        onFocus={(e) => {
          try {
            if (e.currentTarget.matches(":focus-visible")) tip.focus();
          } catch {
            tip.focus();
          }
        }}
        onBlur={() => tip.blur(document.hasFocus())}
      >
        <Icon name={iconFor(props.item, st().icon) ?? ""} />
        <span class="rb-sr">{st().label}</span>
      </button>
      <TipBubble tip={tip} label={st().label} anchor={() => button!} keys={keys?.text} />
    </>
  );
}

/** OT37 (C9) : « Couleurs » : palette soulignée de la couleur en cours ; ouvre ou ferme la rangée du trait. */
function ColorsButton(props: { item: ToolItem; ctx: Ctx }): JSX.Element {
  const st = createMemo(() => itemState(props.item, props.ctx.view()));
  const now = (): string | undefined => {
    const s = props.ctx.view().itemStyle;
    return props.ctx.view().tool === "highlighter" ? s?.highlightColor : s?.color;
  };
  return (
    <IconButton icon={null} label={st().label} disabled={st().disabled} pressed={props.ctx.colors.open()} attrs={{ "data-item": props.item.id, class: "rb-colors" }} onPress={() => props.ctx.colors.toggle()}>
      <Icon name="palette" />
      <span class="rb-colors-now" aria-hidden="true" style={{ "background-color": now() ?? "transparent" }} />
    </IconButton>
  );
}

/** design-l4 (L4-8) : rendu propre à une action (table indexée par l'action, jamais un test sur l'identifiant) ;
 *  absente : bouton. */
const ACTION_RENDER: Readonly<Record<ActionId, (item: ToolItem, ctx: Ctx) => JSX.Element>> = {
  "annotation-pointer": (item, ctx) => <PointerSwitch item={item} view={ctx.view} host={ctx.host} />,
  "page-number": (item, ctx) => <PageCounter item={item} ctx={ctx} />,
  "grid-toggle": (item, ctx) => <GridToggle item={item} ctx={ctx} />,
  [COLORS_ACTION]: (item, ctx) => <ColorsButton item={item} ctx={ctx} />,
};

/** Rendu par sorte d'élément (table, jamais un branchement sur l'identifiant). */
const RENDER: Readonly<Record<ToolItem["kind"], (item: ToolItem, ctx: Ctx) => JSX.Element>> = {
  tool: (item, ctx) => {
    const preset = typeof item.options?.preset === "string" ? item.options.preset : undefined;
    return (
      <Button
        item={item}
        ctx={ctx}
        onPress={() => (preset === undefined ? ctx.host.setTool(item.tool ?? "") : ctx.host.setTool(item.tool ?? "", preset))}
      />
    );
  },
  action: (item, ctx) => {
    const own = item.action !== undefined && Object.hasOwn(ACTION_RENDER, item.action) ? ACTION_RENDER[item.action] : undefined;
    return own !== undefined ? own(item, ctx) : <Button item={item} ctx={ctx} onPress={() => ctx.host.runAction(item.action ?? "")} />;
  },
  dropzone: (item, ctx) => <Drop item={item} ctx={ctx} />,
  separator: () => <span class="rb-sep" role="separator" />,
};

/** Outil du profil dont le moteur publie le choix `choice` (lu dans `TOOL_TABLE`) ; null si aucun. */
function toolOf(choice: string): ToolId | null {
  return Object.keys(TOOL_TABLE).find((id) => TOOL_TABLE[id]!.choice === choice) ?? null;
}

/** Rangée contextuelle (C1, P18, P19) : un bouton `data-preset` par préréglage de l'outil actif, sans état enfoncé.
 * Pot actif (C6a, D16) : ses couleurs (`fillChoices`), puis « Aucune » (`data-fill-none`).
 * C6b (B10) : puis le curseur de tolérance (`data-fill-tolerance`). */
function PresetRow(props: { presets: Accessor<PresetTable>; view: Accessor<ToolbarView>; host: ToolbarHost }): JSX.Element {
  const tool = createMemo(() => toolOf(props.view().tool));
  const isFill = createMemo(() => tool() === "fill");
  const tolerance = createMemo(() => props.view().fillTolerance ?? DEFAULT_FILL_TOLERANCE);
  const list = createMemo((): readonly { readonly id: string; readonly label: string; readonly color?: string }[] => {
    const t = tool();
    if (t === null) return [];
    return t === "fill" ? fillChoices(props.presets()) : presetsOf(props.presets(), t);
  });
  const press = (presetId: string): void => {
    const t = tool();
    if (t !== null) props.host.setTool(t, presetId);
  };
  /** OT35 (C12) : la couleur du Stylo se voit ; sans style publié, ou au Pot : aucune marque. */
  const active = (color: string | undefined): boolean | null => {
    const now = props.view().itemStyle?.color;
    return now === undefined || isFill() ? null : color?.toLowerCase() === now.toLowerCase();
  };
  return (
    <Show when={list().length > 0 || isFill()}>
      <span class="rb-sep" role="separator" data-presets-sep />
      <For each={list()}>
        {(p) => (
          <IconButton icon={null} label={p.label} pressed={active(p.color)} attrs={{ class: "rb-preset", "data-preset": p.id }} onPress={() => press(p.id)}>
            <span class="rb-swatch" aria-hidden="true" style={{ "background-color": p.color ?? "transparent" }} />
          </IconButton>
        )}
      </For>
      <Show when={isFill()}>
        <IconButton icon={null} label={FILL_NONE_LABEL} attrs={{ class: "rb-preset", "data-fill-none": "" }} onPress={() => props.host.fillColor(null)}>
          <span class="rb-swatch" aria-hidden="true" style={{ "background-color": "transparent" }} />
        </IconButton>
        <label class="rb-fill-tolerance" title={`${FILL_TOLERANCE_LABEL} ${tolerance()}`}>
          <span class="rb-fill-tolerance-label">{FILL_TOLERANCE_LABEL}</span>
          <input
            type="range"
            min="0"
            max="100"
            step="1"
            data-fill-tolerance
            aria-label={FILL_TOLERANCE_LABEL}
            value={tolerance()}
            onInput={(e) => props.host.fillTolerance(Number(e.currentTarget.value))}
          />
          <span data-fill-tolerance-value>{tolerance()}</span>
        </label>
      </Show>
    </Show>
  );
}

/** OT35 (C12, S3) : libellés de la rangée du trait. */
export const STYLE_ROW_LABELS = Object.freeze({ palette: "Autres couleurs", highlighter: "Surligneur" });

/** OT35 (C12, S3) : rangée du trait d'un outil de dessin : couleurs, palette, épaisseurs, choix actifs enfoncés, puis le
 *  Surligneur à côté du Stylo. Le surligneur a ses couleurs et ses épaisseurs. Barre en bande (la rangée y élargirait la barre
 *  et prendrait la page) ou annotation du bureau (sans `host.style`) : `PresetRow`, et le panneau garde couleur et épaisseur. */
function StyleRow(props: { presets: Accessor<PresetTable>; view: Accessor<ToolbarView>; host: ToolbarHost }): JSX.Element {
  const tool = createMemo(() => props.view().tool);
  const marker = (): boolean => tool() === "highlighter";
  const profile = createMemo(() => rowColors(props.presets(), toolOf(tool()) ?? "pen"));
  const own = createMemo(() => profileWidths(profile()));
  const colors = createMemo((): readonly RowColor[] => (marker() ? HIGHLIGHT_COLORS.map((c) => ({ id: c.label, label: c.label, color: c.color, preset: false })) : profile()));
  const cur = createMemo(() => {
    const s = props.view().itemStyle;
    if (s === undefined) return null;
    return marker() ? { color: s.highlightColor, width: s.highlightWidth } : { color: s.color, width: s.width };
  });
  const same = (a: string, b: string | undefined): boolean => a.toLowerCase() === b?.toLowerCase();
  /** Deux préréglages d'une même couleur : l'épaisseur les départage. */
  const isOn = (c: RowColor): boolean => same(c.color, cur()?.color) && (c.width === cur()?.width || colors().filter((x) => same(x.color, c.color)).length === 1);
  const pick = (c: RowColor): void => {
    if (marker()) props.host.style?.({ highlightColor: c.color });
    else if (own() && c.preset) props.host.setTool(toolOf(tool()) ?? "pen", c.id);
    else props.host.style?.({ color: c.color });
  };
  const widths = createMemo(() => WIDTH_OPTIONS.map((o, i) => ({ w: marker() ? HIGHLIGHT_WIDTHS[i]! : Number(o.value), label: o.label, icon: o.icon ?? null })));
  return (
    <>
      <span class="rb-sep" role="separator" data-presets-sep />
      <span class="rb-row-group" role="group" aria-label="Couleur" data-row-colors>
        <For each={colors()}>
          {(c) => (
            <IconButton icon={null} label={c.label} pressed={isOn(c)} attrs={{ class: "rb-preset", "data-preset": c.id }} onPress={() => pick(c)}>
              <span class="rb-swatch" aria-hidden="true" style={{ "background-color": c.color }} />
            </IconButton>
          )}
        </For>
        <Show when={!marker()}>
          <IconButton icon="palette" label={STYLE_ROW_LABELS.palette} attrs={{ "data-row-palette": "", "aria-haspopup": "dialog" }} onPress={() => props.host.palette?.()} />
        </Show>
      </span>
      <span class="rb-sep" role="separator" />
      <span class="rb-row-group" role="group" aria-label="Épaisseur" data-row-widths>
        <For each={widths()}>
          {(w) => (
            <IconButton icon={w.icon} label={w.label} pressed={cur()?.width === w.w} attrs={{ "data-row-width": String(w.w) }} onPress={() => props.host.style?.(marker() ? { highlightWidth: w.w } : { width: w.w })} />
          )}
        </For>
      </span>
      <Show when={marker() || tool() === "pen"}>
        <span class="rb-sep" role="separator" />
        <IconButton icon="highlighter" label={STYLE_ROW_LABELS.highlighter} pressed={marker()} attrs={{ "data-highlighter": "" }} onPress={() => props.host.setTool(marker() ? "pen" : "highlighter")} />
      </Show>
    </>
  );
}

/** OG69 (G5) : outils de forme, qui portent le bouton Aimant dans leur ligne de contexte ; OG71 (D20) : le Tracé aussi. */
const MAGNET_TOOLS: ReadonlySet<string> = new Set(["rect", "diamond", "ellipse", "line", "arrow", "trace", "point", "fill", "polygon"].map((t) => TOOL_TABLE[t]?.choice ?? t));
export const MAGNET_LABEL = "Aimant";

/** OT37 (25/12) : seulement si aucune barre ne porte « Aimant » (profil personnel d'avant) ; sinon ce serait un double.
 *  OG69 (G5) : bouton Aimant (enfoncé = aimant allumé), seulement pour un outil de forme sur une page qui a une grille ;
 *  un toucher bascule l'aimant de la grille (une étape). Alt reste la coupure temporaire ; Alt+G bascule au clavier. */
function MagnetRow(props: { view: Accessor<ToolbarView>; host: ToolbarHost }): JSX.Element {
  return (
    <Show when={props.view().magnetInBar !== true && MAGNET_TOOLS.has(props.view().tool) && props.view().magnet !== undefined}>
      <span class="rb-sep" role="separator" data-magnet-sep />
      <IconButton
        icon="magnet"
        label={MAGNET_LABEL}
        tip={ACTION_TABLE["magnet"]?.tip}
        pressed={props.view().magnet === true}
        shortcut={buttonShortcut("magnet")}
        attrs={{ "data-magnet": "" }}
        onPress={() => props.host.runAction("magnet")}
      />
    </Show>
  );
}

/** OJ85 (déc. 7, 10, 11) : textes de la rangée Gomme (mots de tous les jours). */
export const ERASER_ROW_LABELS = Object.freeze({ part: "Gommer une partie", whole: "Gommer en entier", clear: "Effacer toute la page" });

/** OJ85 (déc. 7, 8, 10) : rangée Gomme, gomme active : partie ou objet entier (un seul enfoncé), puis Effacer toute la page
 *  (grisé sur une page vide). Cibles de 48 px au moins (`rb.css`). */
function EraserRow(props: { view: Accessor<ToolbarView>; host: ToolbarHost }): JSX.Element {
  const whole = (): boolean => props.view().eraserWhole === true;
  const clear = createMemo(() => itemState(CLEAR_ITEM, props.view()).disabled);
  return (
    <Show when={props.view().tool === "eraser"}>
      <span class="rb-sep" role="separator" data-eraser-sep />
      <span class="rb-eraser-row" data-eraser-row>
        <IconButton icon="eraser" label={ERASER_ROW_LABELS.part} pressed={!whole()} shortcut={buttonShortcut("eraser-switch")} attrs={{ "data-eraser-mode": "part" }} onPress={() => props.host.runAction("eraser-part")} />
        <IconButton icon="square-x" label={ERASER_ROW_LABELS.whole} pressed={whole()} shortcut={buttonShortcut("eraser-switch")} attrs={{ "data-eraser-mode": "whole" }} onPress={() => props.host.runAction("eraser-whole")} />
        <IconButton icon="trash-2" label={ERASER_ROW_LABELS.clear} disabled={clear()} shortcut={buttonShortcut("page-clear")} attrs={{ "data-eraser-clear": "" }} onPress={() => props.host.runAction("page-clear")} />
      </span>
    </Show>
  );
}

/** OJ85 : « Effacer toute la page » de la rangée Gomme, même règle d'état que l'action de profil. */
const CLEAR_ITEM: ToolItem = { id: "page-clear", kind: "action", action: "page-clear", label: ERASER_ROW_LABELS.clear, requires: [], rest: {} };

/** Action fabriquée pour l'état des boutons du tableau : même table `ACTION_STATE` qu'une action de profil. */
const tableItem = (id: string): ToolItem => ({ id, kind: "action", action: id, label: ACTION_TABLE[id]?.label ?? id, requires: [], rest: {} });

/** Rangée du tableau (C10a, T10, DAC4) : à la place des préréglages ; actions, puis pastilles. OT37 (C17, 25/12) : seulement avec
 *  une case active ; sans tableau, plus de vingt boutons grisés ne disaient rien. */
function TableActionRow(props: { view: Accessor<ToolbarView>; host: ToolbarHost }): JSX.Element {
  return (
    <Show when={props.view().tool === TOOL_TABLE["table"]?.choice && props.view().tableCell != null}>
      <span class="rb-sep" role="separator" data-table-sep />
      <For each={TABLE_ACTIONS}>
        {(id) => {
          const item = tableItem(id);
          const st = createMemo(() => itemState(item, props.view()));
          return (
            <IconButton
              icon={iconFor(item, st().icon)}
              label={st().label}
              disabled={st().disabled}
              pressed={st().pressed}
              attrs={{ "data-table-action": id }}
              onPress={() => props.host.runAction(id)}
            />
          );
        }}
      </For>
      <For each={TABLE_FILLS}>
        {(f) => (
          <IconButton
            icon={null}
            label={f.label}
            attrs={{ class: "rb-preset", "data-table-fill": f.id }}
            onPress={() => props.host.tableFill(f.color)}
          >
            <span class="rb-swatch rb-swatch-square" aria-hidden="true" style={{ "background-color": f.color ?? "transparent" }} />
          </IconButton>
        )}
      </For>
    </Show>
  );
}

/** OG33 (lot 2b, choix 1) : outils du menu « Formes », dans l'ordre d'Excalidraw (`Tools.tsx`). */
export const SHAPE_TOOLS: readonly ToolId[] = ["rect", "diamond", "ellipse"];
/** Familles de la rangée « Formes » : la rangée montre celle de l'outil actif. OG71 (D20, branche a) : Ligne · Tracé sur
 *  grille · Point (OG73, D32), le Tracé et le Point n'étant pas dans la rangée du haut du profil par défaut (f97bbae0). */
export const SHAPE_FAMILIES: readonly (readonly ToolId[])[] = [SHAPE_TOOLS, ["line", "trace", "point"]];
const shapeItem = (t: ToolId): ToolItem => ({ id: `shape-${t}`, kind: "tool", tool: t, label: TOOL_TABLE[t]?.label ?? t, requires: [], rest: {} });

/** Rangée « Formes » (OG33) : un outil d'une famille actif et au moins un outil de cette famille absent de la barre (le
 *  Losange du profil par défaut, f97bbae0) : la famille dans l'îlot contextuel, sous la barre ; aucune largeur prise à la barre. */
function ShapeRow(props: { items: Accessor<readonly ToolItem[]>; view: Accessor<ToolbarView>; host: ToolbarHost }): JSX.Element {
  const family = createMemo((): readonly ToolId[] => {
    const active = toolOf(props.view().tool);
    const f = active === null ? undefined : SHAPE_FAMILIES.find((tools) => tools.includes(active));
    if (f === undefined) return [];
    const inBar = new Set(props.items().filter((i) => i.kind === "tool").map((i) => i.tool));
    return f.some((t) => !inBar.has(t)) ? f : [];
  });
  return (
    <Show when={family().length > 0}>
      <span class="rb-sep" role="separator" data-shapes-sep />
      <For each={family()}>
        {(t) => {
          const item = shapeItem(t);
          const st = createMemo(() => itemState(item, props.view()));
          return (
            <IconButton
              icon={iconFor(item, st().icon)}
              label={st().label}
              pressed={st().pressed}
              shortcut={toolShortcut(t) ?? buttonShortcut(`tool-${t}-num`)}
              attrs={{ "data-shape-choice": t }}
              onPress={() => props.host.setTool(t)}
            />
          );
        }}
      </For>
    </Show>
  );
}

/** C1 (P18), design-l4 (L4-4) : rôles qui portent les rangées contextuelles (préréglages, tableau, sélection, format). */
const CONTEXT_ROLES: ReadonlySet<string> = new Set(["tools", ANNOTATION_ROLE]);

export function Toolbar(props: ToolbarProps): JSX.Element {
  const items = createMemo(() => itemsForMode(props.bar, props.caps(), props.mode?.() ?? "board"));
  const apart = (): boolean => props.bar.dock === "floating" || props.apart?.() === true;
  const markerInBar = createMemo(() => items().some((i) => i.tool === "highlighter"));
  /** OT37 (C9) : avec un bouton « Couleurs », la rangée du trait attend son toucher ; elle se referme avec l'outil. */
  const onDemand = createMemo(() => items().some((i) => i.action === COLORS_ACTION));
  const [colorsOpen, setColorsOpen] = createSignal(false);
  const colorful = createMemo(() => styleInRow(props.view().tool, props.view().elastic ?? null) || props.view().tool === "fill");
  createEffect(() => { if (!colorful()) setColorsOpen(false); });
  const colors = {
    open: colorsOpen,
    toggle: () => {
      const open = !colorsOpen();
      // Gomme ou Sélection : choisir une couleur, c'est vouloir écrire.
      if (!colorful()) props.host.setTool("pen");
      setColorsOpen(open);
    },
  };
  const ctx: Ctx = { view: () => (markerInBar() ? { ...props.view(), markerInBar: true } : props.view()), host: props.host, colors };
  /** Rangées contextuelles (C1 P18, C10a, C3, C7b) ; design-l2 (L2-13) : en `floating`, dans un îlot séparé posé sous la
   *  barre par Island.tsx, toujours à l'intérieur de [data-toolbar] ; en bande, inchangées dans la barre.
   *  OG41 : la rangée Sélection ne porte plus que « Coller » ; les actions de l'objet sont dans la barre d'objet. */
  const rows = (): JSX.Element => (
    <>
      <ShapeRow items={items} view={props.view} host={props.host} />
      <Show when={props.presets !== undefined && (!onDemand() || colorsOpen())}>
        <Show
          when={apart() && props.host.style !== undefined && styleInRow(props.view().tool, props.view().elastic ?? null)}
          fallback={<PresetRow presets={() => props.presets?.() ?? {}} view={props.view} host={props.host} />}
        >
          <StyleRow presets={() => props.presets?.() ?? {}} view={props.view} host={props.host} />
        </Show>
      </Show>
      <MagnetRow view={props.view} host={props.host} />
      <EraserRow view={props.view} host={props.host} />
      <TableActionRow view={props.view} host={props.host} />
      <SelectionRow view={props.view} host={props.host} />
      <FormatRow view={props.view} act={(a) => props.host.textFormat(a)} style={props.host.style} palette={props.host.palette} symbols={props.host.symbols} />
    </>
  );
  return (
    <div
      class="rb-bar"
      data-toolbar={props.bar.id}
      data-role={props.bar.role}
      data-dock={props.bar.dock}
      data-size={props.size()}
      data-collapsed={props.collapsed?.() === true ? "1" : undefined}
      role="toolbar"
      aria-label={BAR_NAMES[props.bar.role] ?? "Barre d'outils"}
    >
      <For each={withNavTogether(items())}>
        {(it) => (it instanceof Array ? <span class="rb-nav"><For each={it}>{(item) => RENDER[item.kind](item, ctx)}</For></span> : RENDER[it.kind](it, ctx))}
      </For>
      <Show when={CONTEXT_ROLES.has(props.bar.role)}>
        <Show when={apart()} fallback={rows()}>
          <div class="rb-context" data-island-context>
            {rows()}
          </div>
        </Show>
      </Show>
    </div>
  );
}
