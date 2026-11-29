import { describe, expect, it } from "vitest";
import { createPdfChoice } from "./pdf-choice";

const tick = (): Promise<void> => new Promise((r) => queueMicrotask(r));

describe("pont du choix d'import d'un PDF (OG99, D22, D23)", () => {
  it("ask : pending rend le nom ; answer('page') résout « page », pending repasse à null", async () => {
    const c = createPdfChoice();
    const p = c.ask("Cours.pdf");
    expect(c.pending()).toBe("Cours.pdf");
    c.answer("page");
    expect(await p).toBe("page");
    expect(c.pending()).toBeNull();
  });
  it("answer(null) : Annuler résout null", async () => {
    const c = createPdfChoice();
    const p = c.ask("a.pdf");
    c.answer(null);
    expect(await p).toBeNull();
  });
  it("Review Focus 5 (D23) : deux PDF : une question à la fois, dans l'ordre ; la seconde après la réponse à la première", async () => {
    const c = createPdfChoice();
    const a = c.ask("a.pdf");
    const b = c.ask("b.pdf");
    expect(c.pending()).toBe("a.pdf");
    c.answer("editable");
    expect(c.pending()).toBeNull();
    await tick();
    expect(c.pending()).toBe("b.pdf");
    c.answer("page");
    expect([await a, await b]).toEqual(["editable", "page"]);
  });
  it("Review Focus 5 (D23) : même nom deux fois : pending repasse par null (la boîte est remontée, choix 1 présélectionné)", async () => {
    const c = createPdfChoice();
    const seen: Array<string | null> = [];
    void c.ask("x.pdf");
    void c.ask("x.pdf");
    seen.push(c.pending());
    c.answer("page");
    seen.push(c.pending());
    await tick();
    seen.push(c.pending());
    expect(seen).toEqual(["x.pdf", null, "x.pdf"]);
  });
  it("answer sans question : sans effet", () => {
    const c = createPdfChoice();
    c.answer("editable");
    expect(c.pending()).toBeNull();
  });
});
