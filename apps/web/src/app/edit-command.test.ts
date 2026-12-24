// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import type { HistoryAction, KeyLike } from "../engine/input/keys";
import { runEditCommand } from "./edit-command";

const setup = (active: Element | null, formulaOpen: boolean) => ({
  active,
  formula: formulaOpen ? { executeCommand: vi.fn((_c: HistoryAction) => true) } : null,
  execNative: vi.fn(),
  pageKey: vi.fn((_e: KeyLike) => true),
});
const el = (html: string): HTMLElement => {
  const host = document.createElement("div");
  host.innerHTML = html;
  return host.firstElementChild as HTMLElement;
};

describe("OK75 : Annuler et Rétablir du menu Édition de la coque macOS", () => {
  it("éditeur de formule ouvert, focus sur le champ : son propre historique, ni la page ni l'annuler natif", () => {
    const d = setup(document.createElement("math-field"), true);
    runEditCommand("undo", d);
    runEditCommand("redo", d);
    expect(d.formula?.executeCommand.mock.calls).toEqual([["undo"], ["redo"]]);
    expect(d.execNative).not.toHaveBeenCalled();
    expect(d.pageKey).not.toHaveBeenCalled();
  });
  it("OK80 : le champ de formule est contenteditable et garde le focus quand le menu s'ouvre : son historique, pas l'annuler natif", () => {
    const executeCommand = vi.fn((_c: HistoryAction) => true);
    const field = Object.assign(document.createElement("math-field"), { executeCommand });
    Object.defineProperty(field, "isContentEditable", { value: true }); // happy-dom ne le calcule pas ; MathLive, si
    const beforeinput = vi.fn();
    field.addEventListener("beforeinput", beforeinput);
    const d = { ...setup(field, false), formula: field };
    runEditCommand("undo", d);
    runEditCommand("redo", d);
    expect(executeCommand.mock.calls).toEqual([["undo"], ["redo"]]);
    expect(beforeinput).not.toHaveBeenCalled();
    expect(d.execNative).not.toHaveBeenCalled();
    expect(d.pageKey).not.toHaveBeenCalled();
  });
  it("OK80 : éditeur de formule ouvert, focus sur un autre champ de saisie : ce champ, pas la formule", () => {
    const d = setup(el('<input type="text">'), true);
    runEditCommand("undo", d);
    expect(d.execNative).toHaveBeenCalledWith("undo");
    expect(d.formula?.executeCommand).not.toHaveBeenCalled();
  });
  it("éditeur de formule ouvert, focus sur une touche du clavier de maths ou sur « Terminé » : la formule, jamais le document", () => {
    for (const active of [el('<div tabindex="-1" class="MLK__keycap"></div>'), el("<button>Terminé</button>"), null]) {
      const d = setup(active, true);
      runEditCommand("undo", d);
      expect(d.formula?.executeCommand).toHaveBeenCalledWith("undo");
      expect(d.pageKey).not.toHaveBeenCalled();
    }
  });
  it("OS6 (F1-2) : focus dans un cadre (page web, bloc, activité) : ni le document derrière, ni la formule", () => {
    for (const formulaOpen of [false, true]) {
      const d = setup(document.createElement("iframe"), formulaOpen);
      runEditCommand("undo", d);
      runEditCommand("redo", d);
      expect(d.pageKey).not.toHaveBeenCalled();
      expect(d.execNative).not.toHaveBeenCalled();
      if (d.formula !== null) expect(d.formula.executeCommand).not.toHaveBeenCalled();
    }
  });
  it("champ de saisie sans preneur de beforeinput : annuler natif", () => {
    const d = setup(el('<input type="text">'), false);
    runEditCommand("undo", d);
    expect(d.execNative).toHaveBeenCalledWith("undo");
    expect(d.pageKey).not.toHaveBeenCalled();
  });
  it("zone de texte qui tient son historique (beforeinput historyUndo pris) : elle seule, pas d'annuler natif", () => {
    const zone = el('<div contenteditable="true"></div>');
    Object.defineProperty(zone, "isContentEditable", { value: true }); // happy-dom ne le calcule pas
    const seen: string[] = [];
    zone.addEventListener("beforeinput", (e) => {
      seen.push((e as InputEvent).inputType);
      e.preventDefault();
    });
    const d = setup(zone, true);
    runEditCommand("undo", d);
    runEditCommand("redo", d);
    expect(seen).toEqual(["historyUndo", "historyRedo"]);
    expect(d.execNative).not.toHaveBeenCalled();
    expect(d.formula?.executeCommand).not.toHaveBeenCalled();
  });
  it("hors champ, sans éditeur de formule : le document, par Cmd+Z et Cmd+Maj+Z", () => {
    const d = setup(null, false);
    runEditCommand("undo", d);
    runEditCommand("redo", d);
    expect(d.pageKey.mock.calls.map(([e]) => [e.key, e.metaKey, e.shiftKey])).toEqual([["z", true, false], ["z", true, true]]);
    expect(d.execNative).not.toHaveBeenCalled();
  });
});
