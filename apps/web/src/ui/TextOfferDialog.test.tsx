// @vitest-environment happy-dom
import { cleanup, fireEvent, render } from "@solidjs/testing-library";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TextOfferDialog } from "./TextOfferDialog";

afterEach(cleanup);
const tick = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
function setup() {
  const yes = vi.fn();
  const no = vi.fn();
  const never = vi.fn();
  const r = render(() => <TextOfferDialog yes={yes} no={no} never={never} />);
  const q = (s: string): HTMLElement => r.container.querySelector<HTMLElement>(s)!;
  return { ...r, yes, no, never, q };
}

describe("proposition « Reconnaître le texte ? » (OI77, D12)", () => {
  it("question et trois boutons, mot pour mot", () => {
    const { q, container } = setup();
    expect(q('[data-panel="text-offer"]').getAttribute("role")).toBe("dialog");
    expect(q("h2").textContent).toBe("Ce document semble scanné. Reconnaître le texte ?");
    expect([...container.querySelectorAll("button")].map((b) => b.textContent)).toEqual(["Oui", "Non", "Ne plus demander"]);
  });
  it("focus sur « Oui » à l'ouverture", async () => {
    const { q } = setup();
    await tick();
    expect(document.activeElement).toBe(q('[data-offer-action="yes"]'));
  });
  it("clics : Oui, Non, Ne plus demander appellent chacun leur rappel une fois", () => {
    const { q, yes, no, never } = setup();
    fireEvent.click(q('[data-offer-action="yes"]'));
    fireEvent.click(q('[data-offer-action="no"]'));
    fireEvent.click(q('[data-offer-action="never"]'));
    expect([yes.mock.calls.length, no.mock.calls.length, never.mock.calls.length]).toEqual([1, 1, 1]);
  });
  it("Échap = Non, sans remonter au moteur", () => {
    const { q, no, yes } = setup();
    const seen = vi.fn();
    window.addEventListener("keydown", seen);
    fireEvent.keyDown(q('[data-panel="text-offer"]'), { key: "Escape" });
    window.removeEventListener("keydown", seen);
    expect([no.mock.calls.length, yes.mock.calls.length, seen.mock.calls.length]).toEqual([1, 0, 0]);
  });
  it("Tab reste dans la boîte : après le dernier bouton, retour au premier ; Maj+Tab inverse", () => {
    const { q } = setup();
    q('[data-offer-action="never"]').focus();
    fireEvent.keyDown(q('[data-offer-action="never"]'), { key: "Tab" });
    expect(document.activeElement).toBe(q('[data-offer-action="yes"]'));
    fireEvent.keyDown(q('[data-offer-action="yes"]'), { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(q('[data-offer-action="never"]'));
  });
  it("boutons de 48 px au moins (rb.css)", () => {
    const css = readFileSync(join(__dirname, "rb.css"), "utf8").replace(/\s+/g, " ");
    expect(css).toMatch(/\.rb-offer-actions button \{[^}]*min-block-size: var\(--rb-btn-m\);/);
  });
});
