// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { focusStage, watchStageFocus } from "./stage-focus";

afterEach(() => {
  document.body.innerHTML = "";
});
function setup() {
  const stages = document.createElement("main");
  const field = document.createElement("textarea");
  stages.append(field);
  const button = document.createElement("button");
  document.body.append(button, stages);
  return { stages, field, button };
}
const press = (el: Element): void => {
  el.dispatchEvent(new Event("pointerdown", { bubbles: true }));
};

describe("stage-focus (OG73, D40)", () => {
  it("OG73 T7 : focusStage pose tabIndex -1 et donne le focus", () => {
    const { stages } = setup();
    focusStage(stages);
    expect(stages.tabIndex).toBe(-1);
    expect(document.activeElement).toBe(stages);
  });
  it("OG73 T7 : pointerdown sur la scène, focus sur un bouton hors scène : focus sur la scène", () => {
    const { stages, button } = setup();
    watchStageFocus(stages);
    button.focus();
    press(stages);
    expect(document.activeElement).toBe(stages);
  });
  it("OG73 T7 : pointerdown, focus sur une zone de saisie dans la scène : inchangé", () => {
    const { stages, field } = setup();
    watchStageFocus(stages);
    field.focus();
    press(stages);
    expect(document.activeElement).toBe(field);
  });
  it("OG73 T7 : l'écoute retirée ne fait plus rien", () => {
    const { stages, button } = setup();
    const off = watchStageFocus(stages);
    off();
    button.focus();
    press(stages);
    expect(document.activeElement).toBe(button);
  });
});
