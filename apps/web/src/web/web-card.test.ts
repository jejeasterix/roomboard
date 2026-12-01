import { describe, expect, it } from "vitest";
import { ADDRESS_MAX, cardLayout, CODE_LABEL, PAGE_LABEL, REFUSE_NOTE } from "./web-card";
import type { CodeBlock, WebPage } from "./web-file";

const page = (url: string, title = ""): WebPage => ({ v: 1, type: "page", url, title });
const block = (html: string): CodeBlock => ({ v: 1, type: "code", html, css: "", js: "", settings: [] });

describe("carte d'une page web (T4)", () => {
  it("page : libellé « Page web », titre donné, adresse sans le schéma", () => {
    const l = cardLayout(page("https://exemple.fr/a", "Mon site"), 960, 540);
    expect([l.label, l.title, l.address]).toEqual([PAGE_LABEL, "Mon site", "exemple.fr/a"]);
    expect(PAGE_LABEL).toBe("Page web");
  });
  // Changé exprès (OI69, rendu) : « Page web » ne figure plus trois fois ; sans titre, le nom du site tient lieu de titre.
  it("page sans titre : le nom du site tient lieu de titre", () => {
    expect(cardLayout(page("https://www.exemple.fr/a"), 960, 540).title).toBe("exemple.fr");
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
  it("site qui refuse : titre = nom du site, une phrase d'explication ; autre site : aucune phrase", () => {
    const l = cardLayout(page("https://github.com/"), 960, 540);
    expect([l.title, l.note]).toEqual(["github.com", REFUSE_NOTE]);
    expect(REFUSE_NOTE).toBe("Ce site ne se laisse pas afficher dans le tableau.");
    expect(cardLayout(page("https://exemple.fr/"), 960, 540).note).toBe("");
  });
  it("couleurs : jetons de la charte", () => {
    const l = cardLayout(page("https://exemple.fr/"), 1, 1);
    expect([l.fill, l.stroke, l.heading, l.text]).toEqual(["#FAFAFE", "#E0E0E8", "#182946", "#333333"]);
  });
});

describe("QR de l'adresse sur la carte (T13)", () => {
  it("QR présent pour une page, absent pour un bloc de code", async () => {
    const { qrLayout } = await import("./web-card");
    expect(qrLayout(page("https://exemple.fr/a"), 960, 540)).not.toBeNull();
    expect(qrLayout(block("<h1>Dés</h1>"), 960, 540)).toBeNull();
  });
  it("modules de pixels entiers, silence de 4 modules, à droite, ≈ 30 % de la hauteur", async () => {
    const { qrLayout, QR_QUIET } = await import("./web-card");
    const q = qrLayout(page("https://exemple.fr/a"), 960, 540)!;
    expect(Number.isInteger(q.cell) && q.cell >= 2).toBe(true);
    expect(q.side).toBe(q.cell * (q.modules.length + 2 * QR_QUIET));
    expect(q.side).toBeLessThanOrEqual(Math.round(540 * 0.3));
    expect(q.side).toBeGreaterThan(540 * 0.3 - q.cell * (q.modules.length + 8));
    expect(q.x).toBeGreaterThan(960 / 2);
    expect(q.x + q.side).toBeLessThanOrEqual(960);
  });
  it("adresse trop longue ou carte minuscule : pas de QR (jamais illisible)", async () => {
    const { qrLayout } = await import("./web-card");
    expect(qrLayout(page(`https://exemple.fr/${"a".repeat(300)}`), 960, 540)).toBeNull();
    expect(qrLayout(page("https://exemple.fr/a"), 120, 60)).toBeNull();
  });
});
