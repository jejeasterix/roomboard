/**
 * Sections des outils de maths du panneau d'options : Table, Droite graduée, Fractions, Bloc, Valeur, Polygone, Solides.
 */
import { For, Show, type JSX } from "solid-js";
import { DEFAULT_MATHS, type MathsOpts, type NumberLineOpts } from "../engine/maths/kind";
import { MAX_PARTS, MIN_PARTS } from "../engine/maths/fractions";
import { CURRENCIES, currencyOf } from "../engine/maths/currencies";
import { choiceLabel, chosenCurrency, chosenValue, nextValue } from "../engine/maths/money";
import { intervals, LINE_MAX, LINE_MIN, MAX_INTERVALS, minorAllowed, STEPS, stepLabel, valueText } from "../engine/maths/number-line";
import { SOLID_KINDS, SOLID_LABELS } from "../engine/maths/solids";
import { MAX_SIDES, MIN_SIDES, stepSides } from "../engine/tools/polygon";
import { Icon } from "./IconButton";
import { keep, LABEL } from "./option-choices";
import type { OptionsPanelProps } from "./OptionsPanel";
import { syncValue } from "./ProfileEditor";
import { RadioChoices } from "./RadioChoices";
import { SolidThumb } from "./SolidThumb";
import { BLOCK_CHOICES, FRACTION_SHAPES, NUMBER_CHOICES, SQUARE_LABEL, TIMES_MODES, TRIANGLE_CHOICES } from "./tool-options";

type MathsKey = "timesTable" | "numberLine" | "fractions" | "baseTen" | "money" | "polygonSides" | "solids";

export function mathsBodies(props: OptionsPanelProps): Readonly<Record<MathsKey, () => JSX.Element>> {
  /** OH48 (#6, #7) : réglages des outils de maths, écrits par le moteur (`setMaths` borne chaque sorte). */
  const maths = (): MathsOpts => props.state().maths ?? DEFAULT_MATHS;
  const setMaths = (o: MathsOpts): void => props.engine().setMaths(o);
  /** OH48 (#7, #37) : − valeur + de 48 px (classes du Polygone) ; `name` : sélecteur d'essai. */
  const stepper = (name: string, label: string | (() => string), text: () => string, canDown: () => boolean, canUp: () => boolean, step: (d: -1 | 1) => void): JSX.Element => {
    const said = (): string => (typeof label === "string" ? label : label());
    return (
      <div class="rb-polygon-row" role="group" aria-label={said()}>
        <button type="button" class="rb-polygon-step" data-maths-step={`${name}:-1`} aria-label={`${said()} : moins`} disabled={!canDown()} onPointerDown={keep} onMouseDown={keep} onClick={() => step(-1)}><Icon name="minus" /></button>
        <span class="rb-polygon-count" data-maths-value={name} aria-live="polite">{text()}</span>
        <button type="button" class="rb-polygon-step" data-maths-step={`${name}:1`} aria-label={`${said()} : plus`} disabled={!canUp()} onPointerDown={keep} onMouseDown={keep} onClick={() => step(1)}><Icon name="plus" /></button>
      </div>
    );
  };
  const polygon = () => props.state().polygon ?? { sides: MIN_SIDES, triangle: "equilateral" as const };
  const stepBtn = (d: -1 | 1): JSX.Element => (
    <button type="button" class="rb-polygon-step" data-polygon-step={String(d)} aria-label={d < 0 ? "Moins de côtés" : "Plus de côtés"}
      disabled={polygon().sides + d < MIN_SIDES || polygon().sides + d > MAX_SIDES} onPointerDown={keep} onMouseDown={keep}
      onClick={() => props.engine().setPolygon(stepSides(polygon(), d))}>{d < 0 ? "−" : "+"}</button>
  );
  return {
    timesTable: () => (
      <div class="rb-polygon">
        <RadioChoices keepFocus name="timesTableMode" label={LABEL.timesTable} look="segment" options={TIMES_MODES} valueAttr="data-option-value"
          value={maths().timesTable.n === 0 ? "all" : "one"} choose={(v) => setMaths({ ...maths(), timesTable: { n: v === "all" ? 0 : Math.max(1, maths().timesTable.n) } })} />
        <Show when={maths().timesTable.n > 0}>
          {stepper("timesTable.n", "Table de", () => String(maths().timesTable.n), () => maths().timesTable.n > 1, () => maths().timesTable.n < 10, (d) => setMaths({ ...maths(), timesTable: { n: maths().timesTable.n + d } }))}
        </Show>
      </div>
    ),
    numberLine: () => {
      const l = (): NumberLineOpts => maths().numberLine;
      const put = (p: Partial<NumberLineOpts>): void => setMaths({ ...maths(), numberLine: { ...l(), ...p } });
      const at = (): number => STEPS.indexOf(l().step);
      return (
        <div class="rb-polygon">
          <span class="rb-polygon-shape">Début</span>
          {stepper("numberLine.start", "Début", () => valueText(l().start, null), () => l().start - l().step >= LINE_MIN, () => l().start + l().step < LINE_MAX, (d) => put({ start: l().start + d * l().step }))}
          <span class="rb-polygon-shape">Fin</span>
          {stepper("numberLine.end", "Fin", () => valueText(l().end, null), () => intervals(l()) > 1, () => intervals(l()) < MAX_INTERVALS && l().end + l().step <= LINE_MAX, (d) => put({ end: l().end + d * l().step }))}
          <span class="rb-polygon-shape">Pas</span>
          {stepper("numberLine.step", "Pas", () => stepLabel(l().step), () => at() > 0, () => at() < STEPS.length - 1, (d) => put({ step: STEPS[at() + d]! }))}
          <button type="button" class="rb-polygon-choice" data-option-value="minor" aria-pressed={l().minor && minorAllowed(l())} disabled={!minorAllowed(l())}
            onPointerDown={keep} onMouseDown={keep} onClick={() => put({ minor: !l().minor })}>Petites graduations</button>
          <RadioChoices keepFocus name="numberLineNumbers" label="Nombres" look="segment" options={NUMBER_CHOICES} valueAttr="data-option-value"
            value={l().numbers ? "shown" : "hidden"} choose={(v) => put({ numbers: v === "shown" })} />
        </div>
      );
    },
    fractions: () => {
      const f = () => maths().fractions;
      return (
        <div class="rb-polygon">
          {stepper("fractions.parts", "Nombre de parts", () => String(f().parts), () => f().parts > MIN_PARTS, () => f().parts < MAX_PARTS, (d) => setMaths({ ...maths(), fractions: { ...f(), parts: f().parts + d } }))}
          <RadioChoices keepFocus name="fractionShape" label="Forme" look="segment" options={FRACTION_SHAPES} valueAttr="data-option-value"
            value={f().shape} choose={(v) => setMaths({ ...maths(), fractions: { ...f(), shape: v } })} />
          <button type="button" class="rb-polygon-choice" data-option-value="write" aria-pressed={f().write}
            onPointerDown={keep} onMouseDown={keep} onClick={() => setMaths({ ...maths(), fractions: { ...f(), write: !f().write } })}>Écrire la fraction</button>
        </div>
      );
    },
    baseTen: () => (
      <RadioChoices keepFocus name="baseTenBlock" label={LABEL.baseTen} look="segment" options={BLOCK_CHOICES} valueAttr="data-option-value"
        value={maths().baseTen.block} choose={(v) => setMaths({ ...maths(), baseTen: { block: v } })} />
    ),
    money: () => {
      const mark = (): string => maths().money.mark;
      const currency = () => chosenCurrency(mark());
      const put = (m: string): void => setMaths({ ...maths(), money: { mark: m } });
      const at = (d: -1 | 1) => nextValue(mark(), d);
      let typed = false;
      return (
        <div class="rb-polygon">
          <label class="rb-select">
            <select data-money-currency aria-label="Monnaie" ref={(el) => syncValue(el, () => currency().code)}
              onPointerDown={() => { typed = false; }} onKeyDown={() => { typed = true; }}
              onChange={(e) => {
                const c = currencyOf(e.currentTarget.value);
                props.settings.setCurrency(c.code);
                put(c.start);
                if (!typed) e.currentTarget.blur(); // choisie au doigt : − et + du clavier reviennent au tableau
              }}>
              <For each={CURRENCIES}>{(c) => <option value={c.code}>{`${c.name} (${c.symbol})`}</option>}</For>
            </select>
            <Icon name="chevron-down" />
          </label>
          <span class="rb-polygon-shape" data-money-drawing>{currency().drawing}</span>
          {stepper("money", () => `Valeur, ${currency().name.toLowerCase()}`, () => choiceLabel(chosenValue(mark())), () => at(-1) !== null, () => at(1) !== null,
            (d) => { const v = at(d); if (v !== null) put(v.mark); })}
        </div>
      );
    },
    polygonSides: () => (
      <div class="rb-polygon">
        <div class="rb-polygon-row">
          {stepBtn(-1)}
          <span class="rb-polygon-count" data-polygon-sides aria-live="polite">{polygon().sides}</span>
          {stepBtn(1)}
        </div>
        <Show when={polygon().sides === 3}>
          <div class="rb-polygon-choices">
            <For each={TRIANGLE_CHOICES}>
              {(c) => (
                <button type="button" class="rb-polygon-choice" data-option-value={c.value} aria-pressed={polygon().triangle === c.value}
                  onPointerDown={keep} onMouseDown={keep} onClick={() => props.engine().setPolygon({ ...polygon(), triangle: c.value })}>{c.label}</button>
              )}
            </For>
          </div>
        </Show>
        <Show when={polygon().sides === 4}><span class="rb-polygon-shape" data-polygon-shape="square">{SQUARE_LABEL}</span></Show>
      </div>
    ),
    // OH49 (#4) : sept vignettes au trait ; un appui choisit la sorte, sans rien poser.
    solids: () => (
      <div class="rb-solid-thumbs" role="group" aria-label={LABEL.solids}>
        <For each={SOLID_KINDS}>
          {(k) => (
            <button type="button" class="rb-solid-thumb" data-solid-kind={k} aria-label={SOLID_LABELS[k]} title={SOLID_LABELS[k]}
              aria-pressed={(props.state().solidKind ?? "cube") === k} onPointerDown={keep} onMouseDown={keep} onClick={() => props.engine().setSolidKind(k)}>
              <SolidThumb kind={k} />
              <span class="rb-solid-thumb-label">{SOLID_LABELS[k]}</span>
            </button>
          )}
        </For>
      </div>
    ),
  };
}
