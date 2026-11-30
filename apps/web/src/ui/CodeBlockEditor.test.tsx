// @vitest-environment happy-dom
import { cleanup, fireEvent, render } from "@solidjs/testing-library";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { BlocBridgeOptions } from "../web/bloc-bridge";
import { CODE_MAX, type CodeBlock } from "../web/web-file";

const made: { opts: BlocBridgeOptions; frame: HTMLIFrameElement; dispose: ReturnType<typeof vi.fn> }[] = [];
vi.mock("../web/bloc-bridge", () => ({
  createBlocBridge: (frame: HTMLIFrameElement, opts: BlocBridgeOptions) => {
    const dispose = vi.fn();
    made.push({ opts, frame, dispose });
    return { state: "attente", sendSettings: () => undefined, dispose };
  },
}));
const { CodeBlockEditor } = await import("./CodeBlockEditor");

const HOST = "https://app.test/bloc-hote.html";
const block = (over: Partial<CodeBlock> = {}): CodeBlock => ({ v: 1, type: "code", html: "<p>a</p>", css: "p{}", js: "1", settings: [], ...over });

beforeEach(() => {
  made.length = 0;
  const hd = (window as unknown as { happyDOM?: { settings: { disableIframePageLoading: boolean } } }).happyDOM;
  if (hd !== undefined) hd.settings.disableIframePageLoading = true;
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

function mount(o: { initial?: CodeBlock | null; trusted?: boolean } = {}) {
  const onPlace = vi.fn(), onSave = vi.fn(), onCancel = vi.fn();
  const r = render(() => (
    <CodeBlockEditor initial={o.initial === undefined ? null : o.initial} trusted={o.trusted ?? true} blocHostUrl={HOST} onPlace={onPlace} onSave={onSave} onCancel={onCancel} />
  ));
  const zone = (i: number): HTMLTextAreaElement => r.container.querySelectorAll("textarea")[i]!;
  const type = (i: number, v: string): void => { zone(i).value = v; fireEvent.input(zone(i)); };
  const alert = (): string => r.container.querySelector("[role=alert]")?.textContent ?? "";
  const btn = (label: string): HTMLButtonElement => [...r.container.querySelectorAll("button")].find((b) => b.textContent?.includes(label))!;
  return { ...r, onPlace, onSave, onCancel, zone, type, alert, btn };
}

describe("CodeBlockEditor", () => {
  it("quatre zones avec leurs libellés", () => {
    const m = mount();
    const labels = [...m.container.querySelectorAll("label")].map((l) => l.textContent);
    expect(labels).toEqual(["Structure — HTML", "Apparence — CSS", "Comportement — JavaScript", "Réglages"]);
    expect(m.container.querySelectorAll("textarea").length).toBe(4);
  });
  it("zones spellcheck false", () => {
    const m = mount();
    for (const t of m.container.querySelectorAll("textarea")) {
      expect(t.getAttribute("spellcheck")).toBe("false");
      expect(t.getAttribute("autocapitalize")).toBe("off");
    }
  });
  it("Ctrl+Entrée pose un nouveau bloc", () => {
    const m = mount();
    m.type(0, "<b>x</b>");
    fireEvent.keyDown(m.zone(0), { key: "Enter", ctrlKey: true });
    expect(m.onPlace).toHaveBeenCalledTimes(1);
    expect(m.onPlace.mock.calls[0]![0]).toMatchObject({ type: "code", html: "<b>x</b>", css: "", js: "", settings: [] });
  });
  it("Échap sans changement annule, après changement demande confirmation", () => {
    const a = mount();
    fireEvent.keyDown(a.zone(0), { key: "Escape" });
    expect(a.onCancel).toHaveBeenCalledTimes(1);
    cleanup();
    const m = mount();
    m.type(0, "x");
    fireEvent.keyDown(m.zone(0), { key: "Escape" });
    expect(m.onCancel).not.toHaveBeenCalled();
    expect(m.alert()).toContain("changements");
    fireEvent.click(m.btn("Abandonner"));
    expect(m.onCancel).toHaveBeenCalledTimes(1);
  });
  it("Réglages invalides : message clair, Poser refusé", () => {
    const m = mount();
    m.type(3, "{pas du json");
    fireEvent.click(m.btn("Poser"));
    expect(m.onPlace).not.toHaveBeenCalled();
    expect(m.alert()).toContain("Réglages");
    m.type(3, JSON.stringify([{ name: "a", kind: "texte", value: "x" }, { name: "mauvais nom!", kind: "texte", value: "x" }]));
    fireEvent.click(m.btn("Poser"));
    expect(m.onPlace).not.toHaveBeenCalled();
    expect(m.alert()).toBe("Réglage 2 : le nom doit faire 1 à 40 lettres ou chiffres.");
  });
  it("html+css+js > 256 Kio : message, Poser refusé", () => {
    const m = mount();
    m.type(0, "a".repeat(CODE_MAX));
    m.type(1, "b");
    fireEvent.click(m.btn("Poser"));
    expect(m.onPlace).not.toHaveBeenCalled();
    expect(m.alert()).toContain("256 Kio");
  });
  it("aperçu : cadre à src de la page hôte, sandbox allow-scripts seul, jamais srcdoc", () => {
    mount();
    const f = made[0]!.frame;
    expect(f.getAttribute("sandbox")).toBe("allow-scripts");
    expect(f.getAttribute("src")).toBe(HOST);
    expect(f.hasAttribute("srcdoc")).toBe(false);
  });
  it("bloc en pause : aperçu sans JS (actif false)", () => {
    mount({ initial: block({ mark: "0".repeat(64) }), trusted: false });
    expect(made.at(-1)!.opts.active).toBe(false);
  });
  it("bloc de confiance ou neuf : aperçu actif", () => {
    mount({ initial: block(), trusted: true });
    expect(made.at(-1)!.opts.active).toBe(true);
    cleanup();
    mount({ initial: null, trusted: false });
    expect(made.at(-1)!.opts.active).toBe(true);
  });
  it("bloc en pause : Enregistrer → trust garder, marque gardée", () => {
    const b = block({ mark: "0".repeat(64) });
    const m = mount({ initial: b, trusted: false });
    m.type(0, "<p>b</p>");
    fireEvent.click(m.btn("Enregistrer"));
    expect(m.onSave).toHaveBeenCalledTimes(1);
    const [saved, trust] = m.onSave.mock.calls[0]!;
    expect(trust).toBe("garder");
    expect((saved as CodeBlock).mark).toBe("0".repeat(64));
  });
  it("Activer dans l'éditeur → aperçu actif, Enregistrer → trust marquer", () => {
    const m = mount({ initial: block({ mark: "0".repeat(64) }), trusted: false });
    fireEvent.click(m.btn("Activer les scripts de ce bloc"));
    expect(made.at(-1)!.opts.active).toBe(true);
    fireEvent.click(m.btn("Enregistrer"));
    expect(m.onSave.mock.calls[0]![1]).toBe("marquer");
  });
  it("bloc de confiance : Enregistrer → trust marquer", () => {
    const m = mount({ initial: block(), trusted: true });
    fireEvent.click(m.btn("Enregistrer"));
    expect(m.onSave.mock.calls[0]![1]).toBe("marquer");
  });
  it("aperçu recréé une fois 400 ms après la dernière frappe", () => {
    vi.useFakeTimers();
    const m = mount();
    const n0 = made.length;
    m.type(0, "a");
    vi.advanceTimersByTime(300);
    m.type(0, "ab");
    vi.advanceTimersByTime(399);
    expect(made.length).toBe(n0);
    vi.advanceTimersByTime(1);
    expect(made.length).toBe(n0 + 1);
    expect(made[n0 - 1]!.dispose).toHaveBeenCalled();
    expect(made[n0]!.opts.block.html).toBe("ab");
  });
  it("cibles tactiles : boutons à la hauteur du jeton", () => {
    const m = mount();
    for (const b of m.container.querySelectorAll("button")) expect(b.className).toContain("rb-code-button");
  });
});
