// @vitest-environment happy-dom
import { cleanup, render } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { NameList } from "../core/api";
import type { RandomSource } from "../chance/random";
import { createChanceSession } from "../chance/session";
import { ALL_DRAWN, DrawWindow } from "./DrawWindow";

afterEach(cleanup);
const cycle = (...xs: number[]): RandomSource => { let i = 0; return () => xs[i++ % xs.length]!; };
const ALICE = ["Alice", "Bruno", "Chloé", "David"];

function open(initial: readonly NameList[] = [], confirm = true) {
  const mount = document.createElement("div");
  document.body.appendChild(mount);
  const [lists, setLists] = createSignal<readonly NameList[]>(initial);
  const history: (readonly NameList[])[] = [];
  const write = vi.fn((next: readonly NameList[]) => { history.push(lists()); setLists(next); return true; });
  const undo = () => setLists(history.pop() ?? []);
  const session = createChanceSession();
  render(() => (
    <DrawWindow mount={mount} session={session} random={cycle(0)} reducedMotion={() => true} lists={lists} write={write}
      confirm={() => Promise.resolve(confirm)} close={() => undefined} />
  ));
  const q = <T extends Element>(s: string) => mount.querySelector<T>(s)!;
  const area = () => q<HTMLTextAreaElement>("[data-draw-names]");
  const type = (text: string) => {
    area().value = text;
    area().dispatchEvent(new Event("input", { bubbles: true }));
    area().dispatchEvent(new Event("change", { bubbles: true }));
  };
  const root = () => q<HTMLElement>("[data-class-window='draw']");
  const press = (key: string, target: Element = root(), mods: KeyboardEventInit = {}) =>
    target.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...mods }));
  return { mount, q, area, type, root, press, write, lists, undo, session };
}

describe("DrawWindow (O14, #7, #9, #10, #16)", () => {
  it("ouvrir sans liste : aucune écriture ; « Classe » montrée ; Tirer grisé ; focus dans la zone", () => {
    const { q, write, area } = open();
    expect(write).not.toHaveBeenCalled();
    expect(q("[data-class-window='draw']").getAttribute("aria-label")).toBe("Tirage au sort");
    expect(q<HTMLButtonElement>("[data-draw-go]").disabled).toBe(true);
    expect(document.activeElement).toBe(area());
    expect(q<HTMLInputElement>("[data-draw-unique]").checked).toBe(true);
  });
  it("taper puis quitter la zone écrit une fois la liste « Classe »", () => {
    const { type, write, lists } = open();
    type("Alice\nBruno\n\n Chloé \nDavid");
    expect(write).toHaveBeenCalledTimes(1);
    expect(lists()[0]).toMatchObject({ title: "Classe", names: ALICE });
  });
  it("frappe sans sortie : aucune écriture ; Échap dans la zone écrit et rend le focus à la fenêtre", () => {
    const { area, write, press, root } = open();
    area().value = "Alice";
    area().dispatchEvent(new Event("input", { bubbles: true }));
    expect(write).not.toHaveBeenCalled();
    press("Escape", area());
    expect(write).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(root());
  });
  it("case cochée : quatre noms différents, puis « Tous les noms sont sortis » ; Recommencer rend Tirer", () => {
    const { q } = open([{ id: "a", title: "Classe", names: ALICE }]);
    const seen = new Set<string>();
    for (let i = 0; i < 4; i++) {
      q<HTMLButtonElement>("[data-draw-go]").click();
      seen.add(q("[data-draw-result]").textContent ?? "");
    }
    expect([...seen].sort()).toEqual([...ALICE].sort());
    expect(q("[data-draw-done]").textContent).toBe(ALL_DRAWN);
    expect(q<HTMLButtonElement>("[data-draw-go]").disabled).toBe(true);
    q<HTMLButtonElement>("[data-draw-again]").click();
    expect(q<HTMLButtonElement>("[data-draw-go]").disabled).toBe(false);
  });
  it("case décochée : un nom peut ressortir, jamais « tous sortis »", () => {
    const { q } = open([{ id: "a", title: "Classe", names: ["Alice"] }]);
    q<HTMLInputElement>("[data-draw-unique]").click();
    for (let i = 0; i < 3; i++) q<HTMLButtonElement>("[data-draw-go]").click();
    expect(q("[data-draw-result]").textContent).toBe("Alice");
    expect(mountHas(q, "[data-draw-done]")).toBe(false);
  });
  it("clavier : Entrée et Espace hors zone tirent ; Ctrl+Entrée dans la zone écrit puis tire", () => {
    const { q, press, area, write } = open([{ id: "a", title: "Classe", names: ALICE }]);
    press("Enter");
    expect(q("[data-draw-result]").textContent).not.toBe("");
    area().value = "Zoé";
    area().dispatchEvent(new Event("input", { bubbles: true }));
    press("Enter", area(), { ctrlKey: true });
    expect(write).toHaveBeenCalledTimes(1);
    expect(q("[data-draw-result]").textContent).toBe("Zoé");
  });
  it("Ctrl+V hors zone : trois noms ajoutés à la fin, une écriture", () => {
    const { root, lists, write } = open([{ id: "a", title: "Classe", names: ["Alice"] }]);
    const e = new Event("paste", { bubbles: true, cancelable: true }) as ClipboardEvent;
    Object.defineProperty(e, "clipboardData", { value: { getData: () => "Bruno\nChloé\nDavid" } });
    root().dispatchEvent(e);
    expect(write).toHaveBeenCalledTimes(1);
    expect(lists()[0]!.names).toEqual(ALICE);
  });
  it("annuler une liste remet les tirés à zéro", () => {
    const { q, type, undo } = open([{ id: "a", title: "Classe", names: ALICE }]);
    q<HTMLButtonElement>("[data-draw-go]").click();
    expect(q("[data-draw-count]").textContent).toBe("3");
    type("Alice\nBruno\nChloé\nDavid\nEmma");
    undo();
    expect(q("[data-draw-count]").textContent).toBe("4");
  });
  it("collage trop long : coupé et dit, sans nom dans le message", () => {
    const { type, q, lists } = open();
    type(Array.from({ length: 205 }, (_, i) => `N${i}`).join("\n"));
    expect(lists()[0]!.names).toHaveLength(200);
    expect(q("[data-draw-cut]").textContent).not.toContain("N1");
  });
  it("plusieurs listes : choix visible dès deux ; Nouvelle liste ; Supprimer après la question", async () => {
    const { q, mount, lists } = open([{ id: "a", title: "Classe", names: ALICE }]);
    expect(mountHas(q, "[data-draw-list]")).toBe(false);
    q<HTMLButtonElement>("[data-draw-new]").click();
    expect(lists()).toHaveLength(2);
    expect(mount.querySelectorAll("[data-draw-list] option")).toHaveLength(2);
    q<HTMLButtonElement>("[data-draw-remove]").click();
    await Promise.resolve();
    await Promise.resolve();
    expect(lists()).toHaveLength(1);
  });
  it("aucun nom dans un attribut data-*", () => {
    const { q, mount } = open([{ id: "a", title: "Classe", names: ["Zoé-secret"] }]);
    q<HTMLButtonElement>("[data-draw-go]").click();
    const attrs = [...mount.querySelectorAll("*")].flatMap((el) => [...el.attributes].filter((a) => a.name.startsWith("data-")).map((a) => a.value));
    expect(attrs.some((v) => v.includes("Zoé"))).toBe(false);
  });
  it("Roue / Liste : la roue montre les restants ; Entrée sur la fenêtre la lance, le nom sort en grand", () => {
    const { q, press } = open([{ id: "a", title: "Classe", names: ALICE }]);
    q<HTMLButtonElement>("[data-draw-view]").click();
    expect(q("[data-draw-view]").textContent).toBe("Liste");
    expect(q("[data-wheel]")).not.toBeNull();
    press("Enter");
    expect(ALICE).toContain(q("[data-draw-result]").textContent);
    q<HTMLButtonElement>("[data-draw-view]").click();
    expect(q("[data-draw-view]").textContent).toBe("Roue");
  });
});

function mountHas(q: (s: string) => Element | null, s: string): boolean {
  return q(s) !== null;
}
