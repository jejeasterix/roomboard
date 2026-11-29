// @vitest-environment happy-dom
import { cleanup, fireEvent, render } from "@solidjs/testing-library";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ClassToolsSheet, gridMove } from "./ClassToolsSheet";

const view = () => ({ tool: "pen", canUndo: false, canRedo: false, pageIndex: 0, pageCount: 1, inkFade: "off" as const });
function setup() {
  const host = { setTool: vi.fn(), runAction: vi.fn() };
  const close = vi.fn();
  render(() => <ClassToolsSheet view={view} host={host} anchor={() => null} close={close} />);
  const tiles = [...document.querySelectorAll<HTMLButtonElement>("[data-class-tool]")];
  return { host, close, tiles };
}
afterEach(cleanup);
describe("planche « Outils de classe » (OH12, O1)", () => {
  it("trois vignettes, libellés et sous-texte, focus sur la première", () => {
    const { tiles } = setup();
    expect(tiles.map((t) => t.dataset["classTool"])).toEqual(["laser", "ephemeral-pen", "present"]);
    expect(tiles[1]!.textContent).toContain("Stylo éphémère");
    expect(tiles[1]!.textContent).toContain("l'encre qui s'efface seule");
    expect(document.activeElement).toBe(tiles[0]);
    expect(document.querySelector("[data-class-tools]")!.getAttribute("aria-label")).toBe("Outils de classe");
  });
  it("tap sur une vignette : lance et ferme", () => {
    const { host, close, tiles } = setup();
    fireEvent.click(tiles[0]!);
    expect(host.setTool).toHaveBeenCalledWith("laser");
    expect(close).toHaveBeenCalledWith(false);
    fireEvent.click(tiles[2]!);
    expect(host.runAction).toHaveBeenCalledWith("present");
  });
  it("flèches, Début, Fin : focus en 2D", () => {
    const { tiles } = setup();
    fireEvent.keyDown(tiles[0]!, { key: "ArrowRight" });
    fireEvent.keyDown(document.activeElement!, { key: "ArrowRight" });
    expect(document.activeElement).toBe(tiles[2]);
    fireEvent.keyDown(document.activeElement!, { key: "Home" });
    expect(document.activeElement).toBe(tiles[0]);
    fireEvent.keyDown(document.activeElement!, { key: "End" });
    expect(document.activeElement).toBe(tiles[2]);
  });
  it("Échap : ferme et rend le focus ; Tab : ferme sans le rendre", () => {
    const { close, tiles } = setup();
    fireEvent.keyDown(tiles[0]!, { key: "Escape" });
    expect(close).toHaveBeenLastCalledWith(true);
    fireEvent.keyDown(tiles[0]!, { key: "Tab" });
    expect(close).toHaveBeenLastCalledWith(false);
  });
  it("tap hors de la planche : ferme", () => {
    const { close } = setup();
    document.body.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    expect(close).toHaveBeenCalledWith(false);
  });
  it("gridMove : grille de 3 colonnes", () => {
    expect(gridMove(0, "ArrowRight", 3)).toBe(1);
    expect(gridMove(2, "ArrowRight", 3)).toBe(2);
    expect(gridMove(0, "ArrowDown", 6)).toBe(3);
    expect(gridMove(4, "ArrowUp", 6)).toBe(1);
    expect(gridMove(1, "Home", 3)).toBe(0);
    expect(gridMove(0, "End", 5)).toBe(4);
    expect(gridMove(0, "a", 3)).toBeNull();
  });
});
