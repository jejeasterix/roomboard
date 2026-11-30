import { describe, expect, it } from "vitest";
import { ADDRESS_MAX, cardLayout, CODE_LABEL, PAGE_LABEL } from "./web-card";
import type { CodeBlock, WebPage } from "./web-file";

const page = (url: string, title = ""): WebPage => ({ v: 1, type: "page", url, title });
const block = (html: string): CodeBlock => ({ v: 1, type: "code", html, css: "", js: "", settings: [] });

describe("carte d'une page web (T4)", () => {
  it("page : libellé « Page web », titre donné, adresse sans le schéma", () => {
    const l = cardLayout(page("https://exemple.fr/a", "Mon site"), 960, 540);
    expect([l.label, l.title, l.address]).toEqual([PAGE_LABEL, "Mon site", "exemple.fr/a"]);
    expect(PAGE_LABEL).toBe("Page web");
  });
  it("page sans titre : le libellé tient lieu de titre", () => {
    expect(cardLayout(page("https://exemple.fr/"), 960, 540).title).toBe("Page web");
  });
  it("adresse longue raccourcie à 60 caractères, points de suspension compris", () => {
    const l = cardLayout(page(`https://exemple.fr/${"a".repeat(200)}`), 960, 540);
    expect([...l.address]).toHaveLength(ADDRESS_MAX);
    expect(l.address.endsWith("…")).toBe(true);
  });
  it("bloc de code : libellé « Bloc de code », titre lu du code, aucune adresse", () => {
    const l = cardLayout(block("<h1>Dés</h1>"), 400, 300);
    expect([l.label, l.title, l.address]).toEqual([CODE_LABEL, "Dés", ""]);
    expect(CODE_LABEL).toBe("Bloc de code");
  });
  it("couleurs : jetons de la charte", () => {
    const l = cardLayout(page("https://exemple.fr/"), 1, 1);
    expect([l.fill, l.stroke, l.heading, l.text]).toEqual(["#FAFAFE", "#E0E0E8", "#182946", "#333333"]);
  });
});
