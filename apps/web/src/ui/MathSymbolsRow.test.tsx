// @vitest-environment happy-dom
import { cleanup, render } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTextEditor, type TextEditorEvents } from "../app/text-editor";
import { IDENTITY, type Camera } from "../engine/camera";
import type { TextEditSession } from "../engine/tools/text";
import { MATH_SYMBOLS_LABEL, MathSymbolsRow } from "./MathSymbolsRow";

const session: TextEditSession = {
  page: "p", id: null, matrix: [1, 0, 0, 1, 100, 50], boxWidth: 600, color: "#1e40af", size: 48, initial: "", spans: [{ text: "", attrs: {} }],
};
const key = (k: string, o: KeyboardEventInit = {}): KeyboardEvent => new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, ...o });

let restore: (() => void) | null = null;
/** Largeur naturelle de la rangée (px), lue par `offsetWidth` ; 812 : seize touches de 48 px sur un iPad. */
let rowW = 400;
beforeEach(() => {
  rowW = 400;
  const w = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetWidth");
  const h = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetHeight");
  Object.defineProperty(HTMLElement.prototype, "offsetWidth", { configurable: true, get(this: HTMLElement) { return this.classList.contains("rb-math-symbols") ? rowW : 0; } });
  Object.defineProperty(HTMLElement.prototype, "offsetHeight", { configurable: true, get(this: HTMLElement) { return this.classList.contains("rb-math-symbols") ? 56 : 0; } });
  restore = () => {
    if (w) Object.defineProperty(HTMLElement.prototype, "offsetWidth", w);
    if (h) Object.defineProperty(HTMLElement.prototype, "offsetHeight", h);
  };
});
afterEach(() => {
  cleanup();
  restore?.();
  Reflect.deleteProperty(window, "visualViewport");
  document.body.replaceChildren();
});

function setup(obstacles: readonly { x: number; y: number; w: number; h: number }[] = [], on = true) {
  const calls: string[] = [];
  const events: TextEditorEvents = {
    compositionStart: () => calls.push("start"),
    compositionEnd: () => calls.push("end"),
    requestCommit: () => calls.push("commit"),
  };
  const mount = document.createElement("main");
  Object.defineProperty(mount, "clientWidth", { value: 820 });
  Object.defineProperty(mount, "clientHeight", { value: 1130 });
  document.body.append(mount);
  const editor = createTextEditor(mount, () => events);
  const zone = editor.element;
  const cbs = new Set<(c: Camera) => void>();
  const engine = { onCamera: (cb: (c: Camera) => void) => (cbs.add(cb), () => void cbs.delete(cb)) };
  const [shown, setShown] = createSignal(on);
  render(() => <MathSymbolsRow shown={shown} show={() => setShown(true)} editor={() => editor} engine={() => engine} mount={mount} obstacles={() => obstacles} />);
  const row = (): HTMLElement => mount.querySelector<HTMLElement>("[data-math-symbols]")!;
  const button = (c: string): HTMLButtonElement => row().querySelector<HTMLButtonElement>(`[data-math-symbol="${c}"]`)!;
  return { calls, mount, editor, zone, row, button, setShown };
}

describe("OH46 (M2) : rangée de symboles de maths", () => {
  it("montrée à l'ouverture, cachée à la fermeture", () => {
    const { editor, row, mount } = setup();
    expect(row().getAttribute("aria-label")).toBe(MATH_SYMBOLS_LABEL);
    expect(row().getAttribute("role")).toBe("toolbar");
    expect(row().hidden).toBe(true);
    editor.open(session, IDENTITY);
    expect(row().hidden).toBe(false);
    const all = [...row().querySelectorAll<HTMLButtonElement>("[data-math-symbol]")];
    expect(all.map((b) => b.dataset.mathSymbol).join("")).toBe("×÷−±≤≥≠≈π√°∠∥⊥∞€");
    // Aucun `tabindex` dans la rangée : l'Échap de la barre latérale cherche `main.rb-stages [tabindex]` pour rendre le
    // focus à la scène (SideBar.tsx) ; une touche cachée trouvée là garderait le focus dans la barre (personnalisation-1a S5).
    expect(mount.querySelector("[data-math-symbols] [tabindex]")).toBeNull();
    expect(all[8]!.getAttribute("aria-label")).toBe("Pi");
    editor.close();
    expect(row().hidden).toBe(true);
  });

  it("OT37 (C18) : cachée tant que l'enseignant ne la demande pas ; « √ » pendant la saisie, ou Ctrl+., la montre et l'arme", () => {
    const { editor, zone, row, setShown } = setup([], false);
    editor.open(session, IDENTITY);
    expect(row().hidden).toBe(true);
    zone.dispatchEvent(key("ArrowRight"));
    expect(row().hidden).toBe(true);
    zone.dispatchEvent(key(".", { ctrlKey: true }));
    expect([row().hidden, row().dataset["armed"]]).toEqual([false, "1"]);
    setShown(false);
    expect(row().hidden).toBe(true);
    setShown(true);
    expect([row().hidden, row().dataset["armed"]]).toEqual([false, undefined]);
    expect(row().style.visibility).not.toBe("hidden");
  });

  it("toucher π : insertText(\"π\") et pointerdown empêché (focus gardé)", () => {
    const { calls, editor, zone, button } = setup();
    editor.open(session, IDENTITY);
    const spy = vi.spyOn(editor, "insertText");
    const down = new PointerEvent("pointerdown", { bubbles: true, cancelable: true, pointerType: "touch" });
    button("π").dispatchEvent(down);
    expect(down.defaultPrevented).toBe(true);
    const md = new MouseEvent("mousedown", { bubbles: true, cancelable: true });
    button("π").dispatchEvent(md);
    expect(md.defaultPrevented).toBe(true);
    button("π").click();
    expect(spy).toHaveBeenCalledWith("π");
    expect(editor.value()).toBe("π");
    expect(document.activeElement).toBe(zone);
    expect(calls).not.toContain("commit");
  });

  it("armée, → : aria-activedescendant sur la zone = rb-math-symbol-0", () => {
    const { calls, editor, zone, row, button } = setup();
    editor.open(session, IDENTITY);
    const arm = key(".", { ctrlKey: true });
    zone.dispatchEvent(arm);
    expect(arm.defaultPrevented).toBe(true);
    expect(row().dataset.armed).toBe("1");
    const right = key("ArrowRight");
    zone.dispatchEvent(right);
    expect(right.defaultPrevented).toBe(true);
    expect(zone.getAttribute("aria-activedescendant")).toBe("rb-math-symbol-0");
    expect(button("×").id).toBe("rb-math-symbol-0");
    expect(button("×").hasAttribute("data-active")).toBe(true);
    // Le focus reste dans la zone : aucune perte de focus, donc aucune validation (patron `focusAt` écarté).
    expect(document.activeElement).toBe(zone);
    zone.dispatchEvent(key("ArrowRight"));
    zone.dispatchEvent(key("Enter"));
    expect(editor.value()).toBe("÷");
    expect(document.activeElement).toBe(zone);
    // Revue finale : Entrée désarme la rangée ; Ctrl+. la réarme.
    expect(row().dataset.armed).toBeUndefined();
    zone.dispatchEvent(key(".", { ctrlKey: true }));
    expect(row().dataset.armed).toBe("1");
    // Premier Échap : désarme sans valider ; second : valide.
    zone.dispatchEvent(key("Escape"));
    expect(row().dataset.armed).toBeUndefined();
    expect(zone.hasAttribute("aria-activedescendant")).toBe(false);
    expect(calls).not.toContain("commit");
    zone.dispatchEvent(key("Escape"));
    expect(calls).toEqual(["commit"]);
  });

  it("placée dans la partie visible : visualViewport.offsetTop translate la zone", () => {
    const vv = Object.assign(new EventTarget(), { offsetTop: 300, height: 400 });
    Object.defineProperty(window, "visualViewport", { configurable: true, value: vv });
    const { editor, zone, row } = setup();
    // Zone à 20 px du haut de la partie visible : au-dessus ne tient pas dans la partie visible, la rangée passe dessous.
    zone.getBoundingClientRect = () => ({ left: 100, top: 320, width: 300, height: 60, right: 400, bottom: 380, x: 100, y: 320, toJSON: () => ({}) }) as DOMRect;
    editor.open(session, IDENTITY);
    // Partie visible : frame.y = 20, dessous : 20 + 60 + 8 = 88, rendu + 300.
    expect(row().style.top).toBe("388px");
    expect(row().style.left).toBe("50px");
    expect(row().style.maxInlineSize).toBe("804px");
  });

  // Rangée de l'essai (iPad 820 px, panneau d'options déplié, texte à droite du panneau) : la zone de saisie est un obstacle.
  const zoneAt = (zone: HTMLElement): void => {
    zone.getBoundingClientRect = () => ({ left: 400, top: 420, width: 200, height: 20, right: 600, bottom: 440, x: 400, y: 420, toJSON: () => ({}) }) as DOMRect;
  };
  const top = (row: HTMLElement): number => Number.parseFloat(row.style.top);
  it("iPad, panneau d'options déplié : la rangée ne couvre ni la zone ni le panneau, raccourcie à droite du panneau", () => {
    rowW = 812;
    const { editor, zone, row } = setup([{ x: 68, y: 176, w: 296, h: 480 }]);
    zoneAt(zone);
    editor.open(session, IDENTITY);
    // Au-dessus (356..412) : seule la bande libre à droite du panneau (372..812) la reçoit, défilable.
    expect(row().style.top).toBe("356px");
    expect(row().style.left).toBe("372px");
    expect(row().style.maxInlineSize).toBe("440px");
    expect(top(row()) + 56 <= 420 || top(row()) >= 440).toBe(true);
  });

  it("aucune place libre autour de la zone : la rangée passe dessous, jamais sur le texte", () => {
    rowW = 812;
    const { editor, zone, row } = setup([{ x: 0, y: 0, w: 820, h: 1130 }]);
    zoneAt(zone);
    editor.open(session, IDENTITY);
    expect(row().style.top).toBe("448px");
    expect(top(row()) + 56 <= 420 || top(row()) >= 440).toBe(true);
  });
});

describe("OH46 (M2) : rangée armée, accesseur de l'éditeur relu", () => {
  it("l'accesseur de l'éditeur relu (nouvelle version du document) ne désarme pas la rangée", () => {
    const events: TextEditorEvents = { compositionStart: () => {}, compositionEnd: () => {}, requestCommit: () => {} };
    const mount = document.createElement("main");
    Object.defineProperty(mount, "clientWidth", { value: 820 });
    Object.defineProperty(mount, "clientHeight", { value: 1130 });
    document.body.append(mount);
    const editor = createTextEditor(mount, () => events);
    const engine = { onCamera: () => () => {} };
    const [tick, setTick] = createSignal(0);
    render(() => <MathSymbolsRow shown={() => true} show={() => {}} editor={() => (tick(), editor)} engine={() => engine} mount={mount} obstacles={() => []} />);
    editor.open(session, IDENTITY);
    editor.element.dispatchEvent(key(".", { ctrlKey: true }));
    editor.element.dispatchEvent(key("ArrowRight"));
    const row = mount.querySelector<HTMLElement>("[data-math-symbols]")!;
    expect(row.dataset.armed).toBe("1");
    setTick(1);
    expect(row.dataset.armed).toBe("1");
    expect(editor.element.getAttribute("aria-activedescendant")).toBe("rb-math-symbol-0");
  });

  it("OH46 revue : armée sans touche active, Entrée passe à la zone ; aria-controls vers la rangée", () => {
    const { editor, zone, row } = setup();
    editor.open(session, IDENTITY);
    expect(zone.getAttribute("aria-controls")).toBe(row().id);
    zone.dispatchEvent(key(".", { ctrlKey: true }));
    expect(row().dataset.armed).toBe("1");
    const enter = key("Enter");
    zone.dispatchEvent(enter);
    expect(enter.defaultPrevented).toBe(false);
  });
});
