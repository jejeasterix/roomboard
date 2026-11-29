/**
 * Options du tableau (personnalisation-3, D26, DA5, DS10) : corps des sections `table*` de l'accordéon d'OG23. Chaque
 * bouton est un geste, une commande, une étape (G7) : la plage (sinon la zone) de la case active reçoit le réglage par
 * l'hôte (`Engine.tableAction`, `Engine.tableLook`) ; ce fichier n'écrit rien lui-même. Boutons à la taille du profil
 * (`--rb-btn-size`), icônes Lucide ; chaque geste montre son raccourci (infobulle) et l'annonce (`aria-keyshortcuts`).
 */
import { For, type Accessor, type JSX } from "solid-js";
import type { BorderStyle, CellLook, HAlign, TableBorder, VAlign } from "../core/api";
import { parseLabels, TABLE_LINE_WIDTH, type TableAction, type TableCellState } from "../engine/table-geom";
import { Icon, IconButton } from "./IconButton";
import { RadioChoices, type RadioOption } from "./RadioChoices";
import { buttonShortcut } from "./shortcuts";
import { STROKES, WIDTH_OPTIONS, type Pick } from "./tool-options";

export type TableSectionKey = "tableObjects" | "tableAlign" | "tableBorder" | "tableRows" | "tableAccept";
export interface TableOptionsHost {
  act(a: TableAction): void;
  look(l: CellLook): void;
}

const HA_OPTIONS: readonly RadioOption<HAlign>[] = [
  { value: "left", label: "À gauche", icon: "align-left" },
  { value: "center", label: "Centré", icon: "align-center" },
  { value: "right", label: "À droite", icon: "align-right" },
];
const VA_OPTIONS: readonly RadioOption<VAlign>[] = [
  { value: "top", label: "En haut", icon: "align-start-horizontal" },
  { value: "middle", label: "Au milieu", icon: "align-center-horizontal" },
  { value: "bottom", label: "En bas", icon: "align-end-horizontal" },
];
const STYLE_OPTIONS: readonly RadioOption<BorderStyle>[] = [
  ...STROKES,
  { value: "none", label: "Aucune bordure", icon: "ban", shortcut: buttonShortcut("table-border-none") },
];
/** Épaisseurs de la section Épaisseur, valeur lue comme chaîne (`String(border[1])`). */
const BORDER_WIDTHS: readonly RadioOption<string>[] = WIDTH_OPTIONS;
/** Alt+F bascule : raccourci du groupe (`shortcut` de `RadioChoices`), jamais d'un segment. */
const FIT_OPTIONS: readonly RadioOption<"grow" | "shrink">[] = [
  { value: "grow", label: "Agrandir la case" },
  { value: "shrink", label: "Rétrécir l'élément" },
];

export function TableSection(props: {
  readonly section: TableSectionKey;
  readonly cell: Accessor<TableCellState | null>;
  readonly host: TableOptionsHost;
  readonly picks: Accessor<readonly Pick[]>;
}): JSX.Element {
  /** Bordure de départ : celle de la case active, sinon la 1re pastille, trait de la grille, plein. */
  const cur = (): TableBorder => props.cell()?.border ?? [props.picks()[0]?.color ?? "#000000", TABLE_LINE_WIDTH, "solid"];
  /** Une couleur ou une épaisseur choisie sous « Aucune bordure » repart en plein. */
  const styled = (s: BorderStyle): BorderStyle => (s === "none" ? "solid" : s);
  const border = (b: TableBorder): void => props.host.look({ key: "border", value: b });
  const fit = (): "grow" | "shrink" => (props.cell()?.fit === "shrink" ? "shrink" : "grow");
  const bodies: Readonly<Record<TableSectionKey, () => JSX.Element>> = {
    tableObjects: () => (
      <div class="rb-opt-stack">
        <RadioChoices keepFocus name="tableFit" label="Éléments dans les cases" look="segment" options={FIT_OPTIONS} valueAttr="data-option-value"
          shortcut={buttonShortcut("table-fit")} value={fit()} choose={(v) => { if (v !== fit()) props.host.act("fit-toggle"); }} />
        <IconButton keepFocus icon={null} label="Ajuster au contenu" shortcut={buttonShortcut("table-fit-content")}
          attrs={{ "data-table-option": "fit-content", class: "rb-opt-btn rb-opt-wide" }} onPress={() => props.host.act("fit-content")}>
          <Icon name="move-horizontal" />
          <span class="rb-opt-wide-label" aria-hidden="true">Ajuster au contenu</span>
        </IconButton>
      </div>
    ),
    tableAlign: () => (
      <>
        <RadioChoices keepFocus name="tableHa" label="Alignement horizontal" look="segment" options={HA_OPTIONS} valueAttr="data-option-value"
          shortcut={buttonShortcut("table-ha-next")} value={props.cell()?.ha ?? "left"} choose={(v) => props.host.look({ key: "ha", value: v })} />
        <RadioChoices keepFocus name="tableVa" label="Alignement vertical" look="segment" options={VA_OPTIONS} valueAttr="data-option-value"
          shortcut={buttonShortcut("table-va-next")} value={props.cell()?.va ?? "top"} choose={(v) => props.host.look({ key: "va", value: v })} />
      </>
    ),
    tableBorder: () => (
      <>
        {/* Alt+B pose une bordure, pas la couleur d'une pastille : raccourci du groupe, comme l'alignement. */}
        <div class="rb-pick-row" role="group" aria-label="Couleur de la bordure" aria-keyshortcuts={buttonShortcut("table-border-set")?.aria ?? undefined}>
          <For each={props.picks().filter((p) => p.color !== null)}>
            {(p) => (
              <IconButton keepFocus icon={null} label={p.label} pressed={props.cell()?.border?.[0] === p.color}
                attrs={{ "data-table-border-color": p.color ?? "", class: "rb-pick" }}
                onPress={() => border([p.color ?? "#000000", cur()[1], styled(cur()[2])])}>
                <span class="rb-pick-dot" aria-hidden="true" style={{ background: p.color ?? "transparent" }} />
              </IconButton>
            )}
          </For>
        </div>
        <RadioChoices keepFocus name="tableBorderWidth" label="Épaisseur de la bordure" look="segment" options={BORDER_WIDTHS} valueAttr="data-option-value"
          value={props.cell()?.border ? String(props.cell()!.border![1]) : null} choose={(w) => border([cur()[0], Number(w), styled(cur()[2])])} />
        <RadioChoices keepFocus name="tableBorderStyle" label="Style de la bordure" look="segment" options={STYLE_OPTIONS} valueAttr="data-option-value"
          value={props.cell()?.border?.[2] ?? null} choose={(s) => border([cur()[0], cur()[1], s])} />
        <IconButton keepFocus icon={null} label="Bordure par défaut" attrs={{ "data-table-border-default": "", class: "rb-opt-btn rb-opt-wide" }}
          onPress={() => props.host.look({ key: "border", value: null })}>
          <span class="rb-opt-wide-label" aria-hidden="true">Par défaut</span>
        </IconButton>
      </>
    ),
    tableRows: () => (
      <div class="rb-pick-row">
        <IconButton keepFocus icon="rows-2" label="En-tête" shortcut={buttonShortcut("table-header")}
          attrs={{ "data-table-option": "header", class: "rb-opt-btn", role: "switch", "aria-checked": String(props.cell()?.header === true) }}
          onPress={() => props.host.act("header-toggle")} />
        <IconButton keepFocus icon="arrow-down-a-z" label="Trier croissant" shortcut={buttonShortcut("table-sort-asc")}
          attrs={{ "data-table-option": "sort-asc", class: "rb-opt-btn" }} onPress={() => props.host.act("sort-asc")} />
        <IconButton keepFocus icon="arrow-down-z-a" label="Trier décroissant" shortcut={buttonShortcut("table-sort-desc")}
          attrs={{ "data-table-option": "sort-desc", class: "rb-opt-btn" }} onPress={() => props.host.act("sort-desc")} />
      </div>
    ),
    // DS5 : libellés admis par les colonnes de la plage ; écrit au changement (Entrée ou perte du focus), une commande ;
    // Maj+Entrée insère un retour (OG79).
    tableAccept: () => {
      const write = (v: string): void => {
        const next = parseLabels(v);
        const now = props.cell()?.accept ?? [];
        if (next.length !== now.length || next.some((x, i) => x !== now[i])) props.host.look({ key: "accept", value: next });
      };
      return (
        <label class="rb-opt-stack">
          <span>Accepte (séparés par des virgules)</span>
          <textarea
            rows={2}
            data-table-option="accept"
            value={(props.cell()?.accept ?? []).join(", ")}
            onKeyDown={(e) => {
              // OG79 : Entrée valide sans insérer de retour ; Maj+Entrée garde le retour (un libellé par ligne).
              if (e.key !== "Enter" || e.shiftKey || e.isComposing) return;
              e.preventDefault();
              write(e.currentTarget.value);
            }}
            onChange={(e) => write(e.currentTarget.value)}
          />
        </label>
      );
    },
  };
  return bodies[props.section]();
}
