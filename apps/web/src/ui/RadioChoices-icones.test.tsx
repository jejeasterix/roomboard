// @vitest-environment happy-dom
import { cleanup, fireEvent, render } from "@solidjs/testing-library";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RadioChoices, type RadioOption } from "./RadioChoices";

const OPTS: readonly RadioOption<"a" | "b">[] = [{ value: "a", label: "Paysage", icon: "rectangle-horizontal" }, { value: "b", label: "Portrait", icon: "rectangle-vertical", tip: "Page en hauteur" }];

describe("RadioChoices iconOnly (OI60)", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });
  it("le libellé reste lu (masqué à l'œil), l'infobulle le montre au survol, ou le texte propre du segment", () => {
    const r = render(() => <RadioChoices name="t" label="T" look="segment" iconOnly options={OPTS} value="a" choose={() => {}} />);
    const a = r.container.querySelector<HTMLElement>('[data-choice="a"]')!;
    const b = r.container.querySelector<HTMLElement>('[data-choice="b"]')!;
    expect(a.textContent).toBe("Paysage");
    expect(a.querySelector(".rb-radio-label")?.classList.contains("rb-sr")).toBe(true);
    fireEvent.pointerEnter(a, { pointerType: "mouse" });
    vi.advanceTimersByTime(1000);
    expect(document.querySelector(".rb-tip")?.textContent).toBe("Paysage");
    fireEvent.pointerLeave(a, { pointerType: "mouse" });
    fireEvent.pointerEnter(b, { pointerType: "mouse" });
    vi.advanceTimersByTime(1000);
    expect(document.querySelector(".rb-tip")?.textContent).toBe("Page en hauteur");
  });
  it("sans iconOnly : libellé visible, pas d'infobulle", () => {
    const r = render(() => <RadioChoices name="t" label="T" look="segment" options={OPTS} value="a" choose={() => {}} />);
    expect(r.container.querySelector('[data-choice="a"] .rb-radio-label')?.classList.contains("rb-sr")).toBe(false);
  });
});
