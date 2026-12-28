import { describe, expect, it } from "vitest";
import { parseMoneyMark } from "../../core/money-mark";
import { CURRENCIES, currencyOf, MONEY_VALUES, moneyValue } from "./currencies";

describe("OT93 : les sept monnaies", () => {
  it("euro d'abord, nom et symbole ; une monnaie inconnue rend l'euro", () => {
    expect(CURRENCIES.map((c) => `${c.name} (${c.symbol})`)).toEqual(["Euro (€)", "Livre sterling (£)", "Dollar américain ($)", "Yuan chinois (¥)", "Roupie indienne (₹)", "Rouble russe (₽)", "Yen japonais (¥)"]);
    expect(currencyOf("XYZ").code).toBe("EUR");
    expect(currencyOf(null).code).toBe("EUR");
  });
  it("valeurs courantes de chacune, pièces puis billets", () => {
    const list = (code: string, kind: string) => currencyOf(code).values.filter((v) => v.kind === kind).map((v) => v.label.replace("\u00a0", " "));
    expect(list("GBP", "coin")).toEqual(["1 penny", "2 pence", "5 pence", "10 pence", "20 pence", "50 pence", "1 livre", "2 livres"]);
    expect(list("GBP", "note")).toEqual(["5 livres", "10 livres", "20 livres", "50 livres"]);
    expect(list("USD", "coin")).toEqual(["1 cent", "5 cents", "10 cents", "25 cents"]);
    expect(list("USD", "note")).toEqual(["1 dollar", "5 dollars", "10 dollars", "20 dollars", "50 dollars", "100 dollars"]);
    expect(list("CNY", "coin")).toEqual(["1 jiao", "5 jiao", "1 yuan"]);
    expect(list("CNY", "note")).toEqual(["1 yuan", "5 yuans", "10 yuans", "20 yuans", "50 yuans", "100 yuans"]);
    expect(list("INR", "coin")).toEqual(["1 roupie", "2 roupies", "5 roupies", "10 roupies", "20 roupies"]);
    expect(list("INR", "note")).toEqual(["10 roupies", "20 roupies", "50 roupies", "100 roupies", "200 roupies", "500 roupies"]);
    expect(list("RUB", "coin")).toEqual(["1 rouble", "2 roubles", "5 roubles", "10 roubles"]);
    expect(list("RUB", "note")).toEqual(["50 roubles", "100 roubles", "200 roubles", "500 roubles", "1 000 roubles", "2 000 roubles", "5 000 roubles"]);
    expect(list("JPY", "coin")).toEqual(["1 yen", "5 yens", "10 yens", "50 yens", "100 yens", "500 yens"]);
    expect(list("JPY", "note")).toEqual(["1 000 yens", "5 000 yens", "10 000 yens"]);
  });
  it("marques uniques et bien formées ; départ dans la monnaie ; valeurs croissantes", () => {
    expect(new Set(MONEY_VALUES.map((v) => v.mark)).size).toBe(MONEY_VALUES.length);
    for (const c of CURRENCIES) {
      expect(c.values).toContain(moneyValue(c.start));
      for (const kind of ["coin", "note"]) {
        const n = c.values.filter((v) => v.kind === kind).map((v) => v.value);
        expect(n, c.code).toEqual([...n].sort((a, b) => a - b));
      }
      for (const v of c.values) expect(parseMoneyMark(v.mark)).toEqual({ key: v.mark, currency: c.code, kind: v.kind, value: v.value });
    }
  });
  it("une valeur ne s'écrit pareil que dans sa monnaie ; pas de symbole, « ¥ » en désigne deux", () => {
    const by = new Map<string, string>();
    for (const v of MONEY_VALUES) {
      expect(by.get(v.label) ?? v.currency, v.label).toBe(v.currency);
      by.set(v.label, v.currency);
      if (v.currency !== "EUR") expect(v.text).not.toMatch(/[£$¥₹₽]/);
    }
  });
  it("vrai dessin : euro et billets en livres seulement ; tout autre billet est « pour jouer »", () => {
    expect([...new Set(MONEY_VALUES.filter((v) => v.real).map((v) => `${v.currency} ${v.kind}`))]).toEqual(["EUR coin", "EUR note", "GBP note"]);
    for (const v of MONEY_VALUES.filter((x) => x.kind === "note")) expect(v.text.split("\n")[1], v.mark).toBe(v.real ? "spécimen" : "pour jouer");
  });
  it("formes justes : 20 et 50 pence à sept côtés ; 1 livre et 20 roupies à douze ; 5 et 50 yens troués", () => {
    const shaped = MONEY_VALUES.filter((v) => v.look?.sides !== undefined || v.look?.hole !== undefined).map((v) => [v.mark, v.look!.sides ?? v.look!.hole]);
    expect(shaped).toEqual([["GBP/coin/20", 7], ["GBP/coin/50", 7], ["GBP/coin/100", 12], ["INR/coin/2000", 12], ["JPY/coin/5", 5], ["JPY/coin/50", 4]]);
  });
});
