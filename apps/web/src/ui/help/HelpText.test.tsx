// @vitest-environment happy-dom
import { cleanup, fireEvent, render } from "@solidjs/testing-library";
import { afterEach, describe, expect, it } from "vitest";
import { HelpPanel, SECTION_ICONS } from "../HelpPanel";
import { ICONS } from "../icons";
import { PICTURES } from "./pictures";

afterEach(cleanup);
const row = (id: string) => document.querySelector(`[data-gesture-id="${id}"]`)!;

describe("OT75 : l'Aide illustrée", () => {
  it("chaque section porte une icône de l'application", () => {
    render(() => <HelpPanel close={() => undefined} />);
    for (const s of document.querySelectorAll("details.rb-help-group summary")) {
      const title = s.querySelector("h3")!.textContent!;
      expect(Object.hasOwn(ICONS, SECTION_ICONS[title] ?? ""), title).toBe(true);
      expect(s.querySelector("svg.rb-icon")!.childElementCount, title).toBeGreaterThan(0);
    }
  });
  it("chaque dessin est posé dans sa ligne, avant le texte, et masqué aux lecteurs d'écran", () => {
    render(() => <HelpPanel close={() => undefined} />);
    expect(document.querySelectorAll("svg.rb-help-pic"), "Aide repliée : rien n'est encore dessiné").toHaveLength(0);
    for (const s of document.querySelectorAll("summary")) fireEvent.click(s);
    expect(document.querySelectorAll("svg.rb-help-pic")).toHaveLength(Object.keys(PICTURES).length);
    for (const id of Object.keys(PICTURES)) {
      const svg = row(id).firstElementChild!;
      expect(svg.classList.contains("rb-help-pic"), id).toBe(true);
      expect(svg.getAttribute("aria-hidden"), id).toBe("true");
      expect(svg.namespaceURI).toBe("http://www.w3.org/2000/svg");
      expect(svg.querySelector("*")!.namespaceURI, id).toBe("http://www.w3.org/2000/svg");
    }
  });
  it("chercher montre les dessins des lignes trouvées", () => {
    render(() => <HelpPanel close={() => undefined} />);
    fireEvent.input(document.querySelector("[data-help-search]")!, { target: { value: "paume" } });
    expect(row("first-palm").firstElementChild!.classList.contains("rb-help-pic")).toBe(true);
  });
  it("une phrase qui nomme un bouton le dessine, avec son icône ; ses guillemets restent lus", () => {
    render(() => <HelpPanel close={() => undefined} />);
    const pause = row("time-pause").querySelectorAll(".rb-help-button");
    expect([...pause].map((b) => b.querySelector("svg")!.getAttribute("data-icon"))).toEqual(["pause", "play"]);
    expect(row("time-pause").querySelector(".rb-help-touch")!.textContent).toBe("« Pause », « Reprendre »");
  });
  it("une ligne de raccourci montre le bouton qui fait la même chose, et ses touches dessinées", () => {
    render(() => <HelpPanel close={() => undefined} />);
    const undo = document.querySelector('[data-shortcut-id="undo"]')!;
    expect(undo.querySelector("svg")!.getAttribute("data-icon")).toBe("undo");
    expect([...undo.querySelectorAll("kbd.rb-key")].map((k) => k.textContent)).toEqual(["Ctrl", "Z"]);
    expect(undo.querySelector("kbd")!.textContent).toBe("Ctrl+Z");
  });
});
