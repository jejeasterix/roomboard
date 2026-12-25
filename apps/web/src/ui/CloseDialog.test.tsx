// @vitest-environment happy-dom
import { cleanup, fireEvent, render } from "@solidjs/testing-library";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CloseDialog } from "./CloseDialog";

afterEach(cleanup);
const tick = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

describe("boîte « Enregistrer avant de fermer ? » (OT34, C10)", () => {
  it("un document : son nom sans extension ; trois boutons, chacun sa réponse", () => {
    const answer = vi.fn();
    const { container } = render(() => <CloseDialog names={["Leçon 3.roomboard"]} answer={answer} />);
    expect(container.querySelector("p")!.textContent).toBe("« Leçon 3 » a des changements qui ne sont pas enregistrés.");
    const buttons = [...container.querySelectorAll("button")];
    expect(buttons.map((b) => b.textContent!.trim())).toEqual(["Ne pas enregistrer", "Annuler", "Enregistrer"]);
    for (const b of buttons) fireEvent.click(b);
    expect(answer.mock.calls).toEqual([["discard"], ["cancel"], ["save"]]);
  });
  it("plusieurs documents : tous nommés", () => {
    const { container } = render(() => <CloseDialog names={["a.roomboard", "b.roomboard"]} answer={() => undefined} />);
    expect([...container.querySelectorAll("li")].map((l) => l.textContent)).toEqual(["a", "b"]);
  });
  it("clavier : focus sur « Enregistrer », Échap annule, le voile ne ferme rien", async () => {
    const answer = vi.fn();
    const { container } = render(() => <CloseDialog names={["a"]} answer={answer} />);
    await tick();
    expect(document.activeElement?.getAttribute("data-unsaved")).toBe("save");
    fireEvent.pointerDown(container.querySelector(".rb-pdf-veil")!);
    expect(answer).not.toHaveBeenCalled();
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(answer.mock.calls).toEqual([["cancel"]]);
  });
});
