// @vitest-environment happy-dom
import { cleanup, fireEvent, render } from "@solidjs/testing-library";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MSG_CODE, MSG_VIDE, readWebInput } from "../web/web-address";
import { WebPageSheet } from "./WebPageSheet";

afterEach(cleanup);
const parse = (h: string): Document => new DOMParser().parseFromString(h, "text/html");

function mount(place?: (t: string) => Promise<string | null>) {
  const placed: string[] = [];
  const fn = place ?? (async (t: string) => {
    const r = readWebInput(t, parse);
    if (r === null) return MSG_VIDE;
    if (r.kind === "refus") return r.message;
    placed.push(r.url);
    return null;
  });
  const close = vi.fn();
  const r = render(() => <WebPageSheet place={fn} close={close} />);
  const field = (): HTMLTextAreaElement => r.container.querySelector("textarea")!;
  const type = (v: string): void => {
    field().value = v;
    fireEvent.input(field());
  };
  const alert = (): string | undefined => r.container.querySelector("[role=alert]")?.textContent ?? undefined;
  const tick = (): Promise<void> => new Promise((ok) => setTimeout(ok, 0));
  return { ...r, close, field, type, alert, placed, tick };
}

describe("feuille « Page web » (OI69)", () => {
  it("Entrée pose, puis ferme", async () => {
    const m = mount();
    m.type("https://exemple.fr/a");
    fireEvent.keyDown(m.field(), { key: "Enter" });
    await m.tick();
    expect(m.placed).toEqual(["https://exemple.fr/a"]);
    expect(m.close).toHaveBeenCalledTimes(1);
  });
  it("Entrée sur « Annuler » (clavier) active le bouton : ferme sans poser", () => {
    const m = mount();
    m.type("<div>bonjour</div>");
    const cancel = m.container.querySelector<HTMLElement>("[data-web-cancel]")!;
    const ev = new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true });
    cancel.dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(false); // le navigateur peut activer le bouton
    expect(m.placed).toEqual([]);
    expect(m.alert()).toBeUndefined();
  });
  it("Échap ferme sans poser", () => {
    const m = mount();
    m.type("https://exemple.fr/a");
    fireEvent.keyDown(m.field(), { key: "Escape" });
    expect(m.close).toHaveBeenCalledTimes(1);
    expect(m.placed).toEqual([]);
  });
  it("<div>bonjour</div> → MSG_VIDE, rien de posé", async () => {
    const m = mount();
    m.type("<div>bonjour</div>");
    fireEvent.keyDown(m.field(), { key: "Enter" });
    await m.tick();
    expect(m.alert()).toBe(MSG_VIDE);
    expect(m.placed).toEqual([]);
    expect(m.close).not.toHaveBeenCalled();
  });
  it("code sans https → MSG_CODE", async () => {
    const m = mount();
    m.type('<iframe src="http://exemple.fr/p"></iframe>');
    fireEvent.click(m.container.querySelector("[data-web-place]")!);
    await m.tick();
    expect(m.alert()).toBe(MSG_CODE);
  });
  it("« Coller » caché sans presse-papiers lisible", () => {
    Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true });
    expect(mount().container.querySelector("[data-web-paste]")).toBeNull();
  });
  it("cibles ≥ 48 px : la classe des boutons et du champ porte --rb-btn-m", () => {
    const css = readFileSync(resolve(process.cwd(), "src/ui/web.css"), "utf8");
    const m = mount();
    for (const sel of [".rb-web-button", ".rb-web-field"]) expect(css).toMatch(new RegExp(`${sel.replace(".", "\\.")} \\{[^}]*min-block-size: var\\(--rb-btn-m\\)`));
    expect(m.container.querySelectorAll("button.rb-web-button").length).toBeGreaterThanOrEqual(2);
    expect(css).not.toMatch(/(?<!-)\b4[0-7]px/);
  });
});
