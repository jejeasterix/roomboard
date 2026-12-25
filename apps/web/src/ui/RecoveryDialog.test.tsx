// @vitest-environment happy-dom
import { cleanup, fireEvent, render } from "@solidjs/testing-library";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RecoveryDialog, sinceText } from "./RecoveryDialog";

afterEach(cleanup);
const tick = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
const NOW = Date.UTC(2026, 11, 25, 12);
const doc = (id: string, name: string, pages = 3) => ({ id, name, pages, saved: NOW - 60_000, bytes: 1, thumb: null });

function setup(docs = [doc("a", "Sans titre.roomboard")]) {
  let end = (): void => undefined;
  const restore = vi.fn(() => new Promise<void>((r) => (end = r)));
  const later = vi.fn();
  const remove = vi.fn(async () => undefined);
  const { container } = render(() => <RecoveryDialog docs={docs} now={NOW} restore={restore} later={later} remove={remove} />);
  const b = (k: string): HTMLButtonElement => container.querySelector<HTMLButtonElement>(`[data-recovery="${k}"]`)!;
  return { container, restore, later, remove, b, end: () => end() };
}

describe("boîte « Reprendre votre travail ? » (OT34, C1)", () => {
  it("nom, pages et âge de chaque copie", () => {
    const { container, b } = setup([doc("a", "Sans titre.roomboard"), doc("b", "Cours.roomboard", 1)]);
    expect([...container.querySelectorAll("li")].map((l) => l.textContent)).toEqual(["Sans titre3 pages · gardé il y a 1 minute", "Cours1 page · gardé il y a 1 minute"]);
    expect(b("restore").textContent).toBe("Tout reprendre");
  });
  it("focus sur « Reprendre » ; Échap : plus tard, rien n'est supprimé", async () => {
    const s = setup();
    await tick();
    expect(document.activeElement).toBe(s.b("restore"));
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect([s.later.mock.calls.length, s.remove.mock.calls.length]).toEqual([1, 0]);
  });
  it("reprise en cours : un second toucher ne la relance pas, aucun autre choix", async () => {
    const s = setup();
    fireEvent.click(s.b("restore"));
    fireEvent.click(s.b("restore"));
    expect([s.b("later").disabled, s.b("remove").disabled, s.restore.mock.calls.length]).toEqual([true, true, 1]);
    s.end();
    await tick();
    expect(s.b("later").disabled).toBe(false);
  });
  it("âge en mots simples", () => {
    expect([0, 5, 60, 180, 3 * 24 * 60].map((m) => sinceText(NOW - m * 60_000, NOW))).toEqual(["il y a moins d'une minute", "il y a 5 minutes", "il y a 1 heure", "il y a 3 heures", "le 22 décembre"]);
  });
});
