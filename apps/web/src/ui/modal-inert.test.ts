// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { inertBehind } from "./modal-inert";

afterEach(() => {
  document.body.innerHTML = "";
});

const q = (s: string): HTMLElement => document.querySelector<HTMLElement>(s)!;
function page(): { bar: HTMLElement; status: HTMLElement; veil: HTMLElement; box: HTMLElement; opener: HTMLButtonElement; ok: HTMLElement } {
  document.body.innerHTML = `<div id="app">
    <div id="bar"><button id="opener">Importer</button></div>
    <p id="etat" role="status"></p>
    <div id="veil"><div id="box" role="dialog" aria-modal="true" tabindex="-1"><button id="ok">Importer</button></div></div>
  </div>`;
  return { bar: q("#bar"), status: q("#etat"), veil: q("#veil"), box: q("#box"), opener: q("#opener") as HTMLButtonElement, ok: q("#ok") };
}
/** Une seconde boîte, frère du voile de la première. */
function secondBox(): HTMLElement {
  q("#app").insertAdjacentHTML("beforeend", `<div id="veil2"><div id="box2" role="dialog" aria-modal="true" tabindex="-1"><button id="ok2">Fonds</button></div></div>`);
  return q("#box2");
}

describe("fond inerte sous une boîte modale (OK61)", () => {
  it("rend inertes les frères de la boîte et de ses ancêtres, pas la boîte ni la zone de statut", () => {
    const p = page();
    inertBehind(p.box);
    expect(p.bar.hasAttribute("inert")).toBe(true);
    expect(p.veil.hasAttribute("inert")).toBe(false);
    expect(p.box.hasAttribute("inert")).toBe(false);
    expect(p.status.hasAttribute("inert")).toBe(false);
  });
  it("lève l'inertie à la levée, sauf sur un fond déjà inerte avant ; lever deux fois est sans effet", () => {
    const p = page();
    p.bar.setAttribute("inert", "");
    inertBehind(p.box)();
    expect(p.bar.hasAttribute("inert")).toBe(true); // posé avant nous : il le reste
    p.bar.removeAttribute("inert");
    const lift = inertBehind(p.box);
    lift();
    lift();
    expect(p.bar.hasAttribute("inert")).toBe(false);
  });
  it("rend le focus à l'élément qui l'avait avant l'ouverture", () => {
    const p = page();
    p.opener.focus();
    const lift = inertBehind(p.box);
    p.ok.focus();
    lift();
    expect(document.activeElement).toBe(p.opener);
  });
  it("une boîte ouverte plus tard ne rend pas inerte la boîte déjà ouverte", () => {
    const p = page();
    inertBehind(p.box);
    const box2 = secondBox();
    inertBehind(box2);
    expect(p.veil.hasAttribute("inert")).toBe(false);
    expect(p.bar.hasAttribute("inert")).toBe(true);
  });
  it("deux boîtes ouvertes ensemble : le fond reste inerte jusqu'à la dernière levée, dans n'importe quel ordre", () => {
    const p = page();
    const lift1 = inertBehind(p.box);
    const lift2 = inertBehind(secondBox());
    lift2();
    expect(p.bar.hasAttribute("inert")).toBe(true);
    lift1();
    expect(p.bar.hasAttribute("inert")).toBe(false);
  });
  it("ne prend pas le focus à une boîte qui reste ouverte quand l'autre se ferme", () => {
    const p = page();
    p.opener.focus();
    inertBehind(p.box);
    const box2 = secondBox();
    const lift2 = inertBehind(box2);
    p.ok.focus();
    lift2();
    expect(document.activeElement).toBe(p.ok);
  });
});
