import { describe, expect, it } from "vitest";
import type { ShapeElement } from "../../core/api";
import { parseMoneyMark } from "../../core/money-mark";
import { realCore } from "../../test-support/real-core";
import { composeInsert } from "../tools/compose";
import { DEFAULT_MATHS, type MathsEnv } from "./kind";
import { INK } from "./kind";
import { CURRENCIES, currencyOf, MONEY_VALUES } from "./currencies";
import { choiceLabel, MONEY, notePrintable, readMoney, realMoney } from "./money";
import { MATHS_KINDS, normalizeMaths } from "./registry";

const measure = (s: string, size: number): number => s.length * size * 0.6;
function pose(mark: string) {
  const doc = realCore.blank();
  const page = doc.pageIds()[0]!;
  const env: MathsEnv = { doc, page, opts: { ...DEFAULT_MATHS, money: { mark } }, measure };
  const ids = composeInsert({ doc, insert: (src) => doc.insertFragment(src, page, 0, 0) }, page, (add, fp, frag) => MONEY.build(add, fp, [500, 400], env, frag))!.ids;
  const shapes = ids.map((id) => doc.element(id) as ShapeElement);
  return { doc, page, env, ids, shapes };
}

describe("OH48 M12 monnaie (#35, #36, § 9, R2)", () => {
  it("OT91 valeurs : treize, dans l'ordre ; pièces à 5 unités par mm, billets à 3 ; une marque chacune", () => {
    const EUROS = currencyOf("EUR").values;
    expect(EUROS.map((v) => v.label)).toEqual(["1 c", "2 c", "5 c", "10 c", "20 c", "50 c", "1 €", "2 €", "5 €", "10 €", "20 €", "50 €", "100 €"]);
    expect(EUROS[0]).toMatchObject({ kind: "coin", w: 81, mark: "EUR/coin/1" });
    expect(EUROS[7]).toMatchObject({ kind: "coin", w: 129, mark: "EUR/coin/200" });
    expect(EUROS[8]).toMatchObject({ kind: "note", w: 360, h: 186, mark: "EUR/note/500" });
    expect(EUROS[12]).toMatchObject({ kind: "note", w: 441, h: 231, mark: "EUR/note/10000" });
  });
  it("OT91 pose : une seule forme marquée, sa valeur écrite, une étape ; relue après enregistrement", () => {
    for (const v of currencyOf("EUR").values) {
      const s = pose(v.mark);
      expect(s.shapes).toHaveLength(1);
      expect(s.shapes[0]!.shape).toMatchObject({ shape: v.kind === "note" ? "rect" : "ellipse", label: v.kind === "note" ? `${v.label}\nspécimen` : v.label });
      expect(s.shapes[0]!.look).toEqual({ relief: "slab", money: v.mark });
      expect(readMoney(s.doc, s.ids)).toBe(v);
      const back = realCore.load(s.doc.save("2026-12-26T00:00:00Z", "0.1.5"));
      expect(realMoney(back.element(s.ids[0]!) as ShapeElement)?.key).toBe(v.mark);
      back.free();
      s.doc.undo();
      expect(s.doc.elementIds(s.page)).toHaveLength(0);
    }
  });
  it("OT91 vrai dessin : perdu si la couleur, le texte, la transparence ou le tracé change ; la valeur se compte encore", () => {
    const s = pose("EUR/note/500");
    const id = s.ids[0]!;
    const real = () => realMoney(s.doc.element(id) as ShapeElement)?.key ?? null;
    expect(real()).toBe("EUR/note/500");
    for (const patch of [{ fill: "#ff0000" }, { color: "#dc2626" }, { opacity: 50 }, { roughness: 1 as const }]) {
      s.doc.apply({ type: "SetStyle", ids: [id], patch });
      expect(real(), JSON.stringify(patch)).toBeNull();
      expect(readMoney(s.doc, [id])?.value).toBe(500);
      s.doc.undo();
      expect(real()).toBe("EUR/note/500");
    }
    s.doc.apply({ type: "SetShapeLabel", id, label: "7 €" });
    expect(real()).toBeNull();
    expect(readMoney(s.doc, [id])).toBeNull();
  });
  it("OT91 billet retourné ou étiré : dessin simple, « specimen » ne se lit jamais à l'envers ni déformé ; tourné ou agrandi : vrai dessin", () => {
    const s = pose("EUR/note/500");
    const id = s.ids[0]!;
    const real = () => realMoney(s.doc.element(id) as ShapeElement) !== null;
    for (const [matrix, kept] of [[[-1, 0, 0, 1, 0, 0], false], [[1, 0, 0, 1.6, 0, 0], false], [[1, 0.6, 0.6, 1, 0, 0], false], [[0, 2, -2, 0, 0, 0], true]] as const) {
      s.doc.apply({ type: "Transform", ids: [id], matrix });
      expect(real(), matrix.join()).toBe(kept);
      s.doc.undo();
    }
  });
  it("OT91 anciens objets : 50 c seule, 2 € en deux disques groupés, billet « pour jouer » : reconnus, sans vrai dessin", () => {
    const doc = realCore.blank();
    const page = doc.pageIds()[0]!;
    const old = (shape: "ellipse" | "rect", fill: string, label?: string): string => {
      const id = doc.apply({ type: "AddShape", page, shape, x0: 0, y0: 0, x1: 100, y1: 100, style: { color: INK, width: 2 }, fill }).ids[0]!;
      if (label !== undefined) doc.apply({ type: "SetShapeLabel", id, label });
      return id;
    };
    const half = old("ellipse", "#fab005", "50 c");
    const ring = old("ellipse", "#ced4da");
    const core = old("ellipse", "#fab005", "2 €");
    doc.apply({ type: "Group", ids: [ring, core] });
    const bill = old("rect", "#e9ecef", "5 €\npour jouer");
    expect([[half], [ring, core], [bill]].map((ids) => readMoney(doc, ids)?.value)).toEqual([50, 200, 500]);
    expect(readMoney(doc, [core])).toBeNull();
    for (const id of [half, ring, core, bill]) expect(realMoney(doc.element(id) as ShapeElement)).toBeNull();
  });
  it("OT91 impression d'un billet (BCE/2013/10, art. 2, § 3) : 75 % au plus, 125 % au moins ; coupé : moins d'un tiers", () => {
    const five = parseMoneyMark("EUR/note/500")!;
    const at = (k: number, cut = false, l = k) => notePrintable(five, [120 * k, 62 * l], cut);
    expect([0.46, 0.75, 1.25, 2].map((k) => at(k))).toEqual([true, true, true, true]);
    expect([0.76, 1, 1.24].map((k) => at(k))).toEqual([false, false, false]);
    expect(at(0.7, false, 1.3)).toBe(false);
    expect(at(0.7, false, 0.8)).toBe(false);
    expect([at(0.46, true), at(0.6, true), at(1.3, true)]).toEqual([true, false, false]);
  });
  it("OH48 M12 lecture : readMoney ; une ellipse marquée « 5 € » n'est pas un billet ; find", () => {
    const s = pose("EUR/coin/200");
    expect(readMoney(s.doc, s.ids)?.value).toBe(200);
    expect(MONEY.find!(s.env)).toHaveLength(1);
    const odd = s.doc.apply({ type: "AddShape", page: s.page, shape: "ellipse", x0: 0, y0: 0, x1: 90, y1: 90, style: { color: "#1e1e1e", width: 2 }, fill: "#ffffff" }).ids[0]!;
    s.doc.apply({ type: "SetShapeLabel", id: odd, label: "5 €" });
    expect(readMoney(s.doc, [odd])).toBeNull();
  });
  it("OH48 M12 − et + : de 1 c à 100 €, bornés ; normalize ; registre ; l'outil reste", () => {
    const at = (mark: string) => ({ ...DEFAULT_MATHS, money: { mark } });
    expect(DEFAULT_MATHS.money.mark).toBe("EUR/coin/100");
    expect(MONEY.step(DEFAULT_MATHS, 1).money.mark).toBe("EUR/coin/200");
    expect(MONEY.step(at("EUR/coin/1"), -1).money.mark).toBe("EUR/coin/1");
    expect(MONEY.step(at("EUR/note/10000"), 1).money.mark).toBe("EUR/note/10000");
    expect(MONEY.normalize!(at("EUR/coin/3")).money.mark).toBe("EUR/coin/100");
    expect(MONEY.normalize!(DEFAULT_MATHS)).toBe(DEFAULT_MATHS);
    expect(MATHS_KINDS["money"]).toBe(MONEY);
    expect(MONEY.selectAfterTap).toBe(false);
  });
});

describe("OT93 : sept monnaies", () => {
  const at = (mark: string) => ({ ...DEFAULT_MATHS, money: { mark } });
  it("− et + restent dans la monnaie choisie, de la plus petite pièce au plus grand billet", () => {
    for (const c of CURRENCIES) {
      const seen = [c.values[0]!.mark];
      for (let o = at(seen[0]!); ; ) {
        o = MONEY.step(o, 1);
        if (o.money.mark === seen.at(-1)) break;
        seen.push(o.money.mark);
      }
      expect(seen).toEqual(c.values.map((v) => v.mark));
      expect(MONEY.step(at(seen[0]!), -1).money.mark).toBe(seen[0]);
    }
  });
  it("valeur inconnue d'une monnaie connue : son départ ; monnaie inconnue : 1 €", () => {
    expect(normalizeMaths(at("JPY/coin/3")).money.mark).toBe("JPY/coin/100");
    expect(normalizeMaths(at("XYZ/coin/3")).money.mark).toBe("EUR/coin/100");
  });
  it("chaque valeur se pose, se relit avec sa monnaie et garde sa marque dans le fichier", () => {
    for (const v of MONEY_VALUES) {
      const s = pose(v.mark);
      const el = s.shapes[0]!;
      expect(s.shapes, v.mark).toHaveLength(1);
      expect(el.shape).toMatchObject({ shape: v.kind === "note" ? "rect" : "ellipse", label: v.text });
      expect(readMoney(s.doc, s.ids), v.mark).toBe(v);
      const back = realCore.load(s.doc.save("2026-12-26T00:00:00Z", "0.1.6"));
      expect(realMoney(back.element(s.ids[0]!) as ShapeElement)?.key).toBe(v.mark);
      back.free();
      s.doc.free();
    }
  });
  it("monnaie inconnue : jamais comptée en euros, jamais peinte au vrai dessin ; sans marque, « 5 livres » n'est qu'une forme", () => {
    const s = pose("EUR/coin/200");
    const id = s.ids[0]!;
    for (const money of ["XYZ/coin/200", "USD/coin/200", "GBP/coin/200"]) {
      s.doc.apply({ type: "SetStyle", ids: [id], patch: { money } });
      expect(readMoney(s.doc, [id]), money).toBeNull();
      expect(realMoney(s.doc.element(id) as ShapeElement), money).toBeNull();
    }
    const bill = pose("GBP/note/500");
    bill.doc.apply({ type: "SetStyle", ids: bill.ids, patch: { money: null } });
    expect(readMoney(bill.doc, bill.ids)).toBeNull();
  });
  it("dessin simplifié recoloré, transparent, étiré ou retourné : forme simple, valeur encore lue", () => {
    for (const mark of ["JPY/coin/5", "USD/note/2000"]) {
      const s = pose(mark);
      const id = s.ids[0]!;
      const real = () => realMoney(s.doc.element(id) as ShapeElement)?.key ?? null;
      for (const patch of [{ fill: "#ff0000" }, { opacity: 50 }]) {
        s.doc.apply({ type: "SetStyle", ids: [id], patch });
        expect(real()).toBeNull();
        expect(readMoney(s.doc, [id])?.mark).toBe(mark);
        s.doc.undo();
      }
      for (const [matrix, kept] of [[[-1, 0, 0, 1, 0, 0], false], [[1, 0, 0, 1.6, 0, 0], false], [[0, 2, -2, 0, 0, 0], true]] as const) {
        s.doc.apply({ type: "Transform", ids: [id], matrix });
        expect(real() !== null, `${mark} ${matrix.join()}`).toBe(kept);
        s.doc.undo();
      }
    }
  });
  it("impression : la règle de taille vaut pour les billets en livres (25 % de moins ou de plus) ; un dessin simplifié s'imprime toujours", () => {
    const at = (mark: string, k: number) => { const v = MONEY_VALUES.find((x) => x.mark === mark)!; return notePrintable(parseMoneyMark(mark)!, [v.mm[0] * k, v.mm[1] * k], false); };
    expect([0.75, 0.8, 1, 1.2, 1.25].map((k) => at("GBP/note/2000", k))).toEqual([true, false, false, false, true]);
    expect([0.8, 1].map((k) => at("USD/note/2000", k))).toEqual([true, true]);
  });
  it("texte du choix : la pièce et le billet de même valeur se distinguent", () => {
    const say = (mark: string) => choiceLabel(MONEY_VALUES.find((v) => v.mark === mark)!);
    expect(["CNY/coin/100", "CNY/note/100", "INR/note/2000", "EUR/coin/200", "INR/note/5000"].map(say)).toEqual(["1 yuan, pièce", "1 yuan, billet", "20 roupies, billet", "2 €", "50 roupies"]);
  });
});
