/**
 * Rangée « Format » (C7b, R13-R15, DAR4) : outil Texte ou Tableau ; G, I, S, quatre tailles, « Défaut » puis quatre
 * pastilles.
 * OT37 (25/12, § 6 de la revue) : c'est le seul endroit qui règle la couleur, la taille et la police de l'outil Texte ; elle
 * n'est donc plus grisée avant la frappe (elle règle alors le prochain texte), et montre toujours la valeur en cours. Police et
 * palette : avant la frappe seulement, le moteur ne les change pas dans une saisie. Outil Tableau : pendant la frappe seulement.
 * « √ » (C18) ouvre les symboles de maths. Annotation du bureau (sans `style`) : grisée hors saisie, comme avant.
 * Une couleur hors des quatre pastilles a la sienne, « Couleur en cours ». Chaque bouton empêche
 * `pointerdown` et `mousedown` : la zone de saisie garde focus et sélection, et la perte du focus ne valide pas.
 * Boutons seulement (aucun champ qui prendrait le focus). Hors du catalogue de l'éditeur de profils.
 */
import { For, Show, createMemo, type Accessor, type JSX } from "solid-js";
import type { ItemStyle } from "../engine/item-style";
import type { FormatAction, FormatState } from "../engine/rich-edit";
import { TEXT_SIZES } from "../engine/text-layout";
import { IconButton } from "./IconButton";
import type { ToolbarView } from "./item-state";
import { MATH_SYMBOLS_LABEL, type SymbolsSwitch } from "./math-symbols";
import { FONTS } from "./tool-options";

export interface TextColor {
  readonly id: string;
  readonly label: string;
  /** null : « Défaut », l'attribut est retiré (couleur de l'élément). */
  readonly color: string | null;
}

/** Couleurs de la barre (R14) : les trois du stylo, plus un vert contrasté sur fond blanc. */
export const TEXT_COLORS: readonly TextColor[] = [
  { id: "defaut", label: "Défaut", color: null },
  { id: "noir", label: "Noir", color: "#000000" },
  { id: "rouge", label: "Rouge", color: "#dc2626" },
  { id: "bleu", label: "Bleu", color: "#1d4ed8" },
  { id: "vert", label: "Vert", color: "#15803d" },
];

const CURRENT_COLOR_LABEL = "Couleur en cours";
/** Aperçu d'une police, écrit avec elle. */
const FONT_SAMPLE = "Aa";

/** Outils (choix du moteur) dont la rangée est montrée. */
export const FORMAT_TOOLS: readonly string[] = ["text", "table"];

interface Toggle {
  readonly id: "bold" | "italic" | "underline";
  readonly label: string;
  readonly name: string;
}
const TOGGLES: readonly Toggle[] = [
  { id: "bold", label: "G", name: "Gras" },
  { id: "italic", label: "I", name: "Italique" },
  { id: "underline", label: "S", name: "Souligné" },
];

interface ScriptButton {
  readonly id: "super" | "sub";
  readonly label: string;
  readonly name: string;
}
const SCRIPTS: readonly ScriptButton[] = [
  { id: "super", label: "x²", name: "Exposant" },
  { id: "sub", label: "x₂", name: "Indice" },
];

/** Le bouton ne prend jamais le focus (R13). */
const keep = (e: Event): void => e.preventDefault();

export interface FormatRowProps {
  readonly view: Accessor<ToolbarView>;
  act(a: FormatAction): void;
  /** OT37 : style du prochain texte ; absent (annotation du bureau) : la rangée attend une saisie. */
  readonly style?: ((patch: Partial<ItemStyle>) => void) | undefined;
  readonly palette?: (() => void) | undefined;
  /** OT37 (C18) : symboles de maths montrés pendant la frappe ; absent : pas de bouton. */
  readonly symbols?: SymbolsSwitch | undefined;
}

export function FormatRow(props: FormatRowProps): JSX.Element {
  const st = (): FormatState | null => props.view().textFormat ?? null;
  /** Style du prochain texte, lu hors saisie seulement. */
  const next = (): ItemStyle | null => (st() === null && props.style !== undefined ? (props.view().itemStyle ?? null) : null);
  const off = (): boolean => st() === null;
  const offStyle = (): boolean => off() && next() === null;
  const size = (): number | string | null => st()?.size ?? next()?.fontSize ?? null;
  const color = (): string | null => st()?.color ?? next()?.color.toLowerCase() ?? null;
  /** Couleur en cours absente des pastilles (palette, texte importé) ; null : rien à ajouter. */
  const other = createMemo((): string | null => {
    const c = color();
    return c === null || c === "default" || c === "mixed" || TEXT_COLORS.some((x) => x.color === c) ? null : c;
  });
  const shown = createMemo(() => props.view().tool === "text" || (FORMAT_TOOLS.includes(props.view().tool) && (!off() || props.style === undefined)));
  return (
    <Show when={shown()}>
      <span class="rb-sep" role="separator" data-format-sep />
      <For each={TOGGLES}>
        {(t) => (
          <button
            type="button"
            class="rb-format"
            data-format={t.id}
            aria-label={t.name}
            title={t.name}
            aria-pressed={st()?.[t.id] === true}
            disabled={off()}
            onPointerDown={keep}
            onMouseDown={keep}
            onClick={() => props.act({ type: t.id })}
          >
            {t.label}
          </button>
        )}
      </For>
      <For each={SCRIPTS}>
        {(t) => (
          <button
            type="button"
            class="rb-format"
            data-format={t.id}
            aria-label={t.name}
            title={t.name}
            aria-pressed={st()?.script === t.id}
            disabled={off()}
            onPointerDown={keep}
            onMouseDown={keep}
            // vocabulaire : identifiant technique ou directive de sécurité, jamais montré
            onClick={() => props.act({ type: "script", script: t.id })}
          >
            {t.label}
          </button>
        )}
      </For>
      <Show when={props.symbols}>
        {(sym) => (
          <button
            type="button"
            class="rb-format"
            data-format-symbols
            aria-label={MATH_SYMBOLS_LABEL}
            title={MATH_SYMBOLS_LABEL}
            aria-pressed={sym().shown()}
            onPointerDown={keep}
            onMouseDown={keep}
            onClick={() => sym().toggle()}
          >
            √
          </button>
        )}
      </Show>
      <Show when={next() !== null && props.view().tool === "text"}>
        <For each={FONTS}>
          {(f) => (
            <button
              type="button"
              class="rb-format"
              data-format-font={f.value}
              aria-label={`Police ${f.label}`}
              title={`Police ${f.label}`}
              aria-pressed={next()?.font === f.value}
              style={f.font === null ? undefined : { "font-family": f.font }}
              onClick={() => props.style?.({ font: f.value })}
            >
              {FONT_SAMPLE}
            </button>
          )}
        </For>
      </Show>
      <For each={TEXT_SIZES}>
        {(n) => (
          <button
            type="button"
            class="rb-format"
            data-format-size={String(n)}
            aria-label={`Taille ${n}`}
            title={`Taille ${n}`}
            aria-pressed={size() === n}
            disabled={offStyle()}
            onPointerDown={keep}
            onMouseDown={keep}
            onClick={() => (off() ? props.style?.({ fontSize: n }) : props.act({ type: "size", size: n }))}
          >
            {n}
          </button>
        )}
      </For>
      <For each={TEXT_COLORS}>
        {(c) => (
          // « Défaut » retire la couleur posée pendant la frappe ; avant elle, la couleur choisie est celle du texte.
          <Show when={c.color !== null || next() === null}>
            <button
              type="button"
              class="rb-ib rb-preset rb-format"
              data-format-color={c.id}
              aria-label={c.label}
              title={c.label}
              aria-pressed={color() === (c.color ?? "default")}
              disabled={offStyle()}
              onPointerDown={keep}
              onMouseDown={keep}
              onClick={() => (off() && c.color !== null ? props.style?.({ color: c.color }) : props.act({ type: "color", color: c.color }))}
            >
              <span class="rb-swatch" aria-hidden="true" style={{ "background-color": c.color ?? "transparent" }} />
            </button>
          </Show>
        )}
      </For>
      <Show when={other()}>
        {(c) => (
          <button
            type="button"
            class="rb-ib rb-preset rb-format"
            data-format-color="autre"
            aria-label={CURRENT_COLOR_LABEL}
            title={CURRENT_COLOR_LABEL}
            aria-pressed={true}
            onPointerDown={keep}
            onMouseDown={keep}
          >
            <span class="rb-swatch" aria-hidden="true" style={{ "background-color": c() }} />
          </button>
        )}
      </Show>
      <Show when={next() !== null && props.palette !== undefined}>
        <IconButton icon="palette" label="Autres couleurs" attrs={{ "data-row-palette": "", "aria-haspopup": "dialog" }} onPress={() => props.palette?.()} />
      </Show>
    </Show>
  );
}
