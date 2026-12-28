/**
 * OH48 M12 (#35, #36), OT91, OT93 : monnaie. Une pièce est un disque, un billet un rectangle, chacun marqué (`look.money`,
 * `EUR/coin/200`) : le peintre y pose son dessin (`money-art.ts`), vrai pour l'euro et les billets en livres, simplifié ailleurs.
 * Valeurs et tailles : `currencies.ts`. La valeur reste écrite dans la forme : lecteur d'écran, dessin schématique d'une version
 * plus ancienne, d'un objet recoloré ou d'un billet que la règle d'impression refuse.
 *
 * Renversé le 2026-12-26 (OT91, Jérôme : « Les pièces et billets doivent reprendre le vrai design afin de pouvoir apprendre à les
 * reconnaître ») : l'ancienne règle « aucun élément de dessin officiel » (H1-6) et la mention « pour jouer », pour l'euro et les
 * billets en livres ; toutes deux valent toujours pour les autres monnaies (OT93). Les objets posés avant n'ont pas de marque :
 * ils gardent leur dessin et se comptent toujours (1 € et 2 € : deux disques groupés).
 */
import type { CoreDocument, ShapeElement } from "../../core/api";
import { parseMoneyMark, type MoneyMark } from "../../core/money-mark";
import { reliefOf } from "../render/relief";
import { currencyOf, moneyValue, type Currency, type MoneyValue } from "./currencies";
import { INK, unitsOf, viewsIn, type MathsKind } from "./kind";

/** Monnaie de la marque choisie dans l'outil ; inconnue : l'euro. */
export const chosenCurrency = (mark: string): Currency => currencyOf(parseMoneyMark(mark)?.currency);
/** Valeur choisie ; inconnue : le départ de sa monnaie. */
export function chosenValue(mark: string): MoneyValue {
  return moneyValue(mark) ?? moneyValue(chosenCurrency(mark).start)!;
}
/** Valeur voisine dans la même monnaie ; null au bout. */
export function nextValue(mark: string, d: -1 | 1): MoneyValue | null {
  const { values } = chosenCurrency(mark);
  return values[values.indexOf(chosenValue(mark)) + d] ?? null;
}
/** Texte du choix : dit pièce ou billet quand la monnaie a les deux à cette valeur. */
export function choiceLabel(v: MoneyValue): string {
  const twins = currencyOf(v.currency).values.filter((x) => x.label === v.label);
  return twins.length < 2 ? v.label : `${v.label}, ${v.kind === "coin" ? "pièce" : "billet"}`;
}

const build: MathsKind["build"] = (add, fp, at, env) => {
  const v = chosenValue(env.opts.money.mark);
  const x0 = at[0] - v.w / 2;
  const y0 = at[1] - v.h / 2;
  const id = add({ type: "AddShape", page: fp, shape: v.kind === "note" ? "rect" : "ellipse", x0, y0, x1: x0 + v.w, y1: y0 + v.h, style: { color: INK, width: 2 }, fill: v.fill }).ids[0];
  if (id === undefined) return null;
  add({ type: "SetShapeLabel", id, label: v.text });
  add({ type: "SetStyle", ids: [id], patch: { relief: "slab", money: v.mark } });
  return [id];
};

const outlineOf = (v: MoneyValue): "rect" | "ellipse" => (v.kind === "note" ? "rect" : "ellipse");
/** Valeur d'une forme : sa marque dit la monnaie, son texte la valeur (« 5 €\nspécimen »). Sans marque : un euro d'avant OT91
 *  (« 5 €\npour jouer »). Une monnaie inconnue n'est jamais comptée comme une autre. */
function valueOf({ shape, look }: ShapeElement): MoneyValue | null {
  const code = look?.money === undefined ? "EUR" : parseMoneyMark(look.money)?.currency;
  const currency = currencyOf(code);
  if (currency.code !== code) return null;
  const label = shape.label?.split("\n", 1)[0];
  return currency.values.find((v) => v.label === label && outlineOf(v) === shape.shape) ?? null;
}
/** DA-2 : une pièce (disque) ou un billet (rectangle) portant sa valeur ; sans marque, 1 € et 2 € sont deux disques groupés. */
export function readMoney(doc: Pick<CoreDocument, "element">, ids: readonly string[]): MoneyValue | null {
  const vs = viewsIn(doc, ids);
  const found = vs.flatMap((el) => {
    const v = el.kind === "shape" ? valueOf(el) : null;
    return v === null ? [] : [{ el, v }];
  });
  if (found.length !== 1) return null;
  const { el, v } = found[0]!;
  const parts = el.look?.money === undefined && v.kind === "coin" && v.value >= 100 ? 2 : 1;
  return vs.length === parts ? v : null;
}
/** À l'endroit et dans ses proportions (1 % près) : « specimen » se lit comme la banque l'a posé, une valeur écrite aussi. */
function upright(v: MoneyValue, { w, h }: ShapeElement["shape"], [a, b, c, d]: ShapeElement["transform"]): boolean {
  const ratio = (w * Math.hypot(a, b) * v.mm[1]) / (h * Math.hypot(c, d) * v.mm[0]);
  const skew = Math.abs(a * c + b * d) / (Math.hypot(a, b) * Math.hypot(c, d));
  return a * d - b * c > 0 && Math.abs(ratio - 1) < 0.01 && skew < 0.01;
}
/** Marque de la pièce ou du billet à peindre avec son dessin, vrai ou simplifié ; null : sans marque connue, ou objet changé
 *  (couleur, texte, transparence, tracé à la main ; étiré ou retourné, sauf une pièce en euros, qui n'a pas de texte) : la forme se
 *  peint alors telle qu'elle est. */
export function realMoney({ shape, style, look, transform }: Pick<ShapeElement, "shape" | "style" | "look" | "transform">): MoneyMark | null {
  const v = moneyValue(look?.money);
  if (v === undefined || shape.shape !== outlineOf(v) || shape.label !== v.text || shape.fill !== v.fill || style.color !== INK || reliefOf(shape, look) === null) return null;
  return !(v.real && v.kind === "coin") && !upright(v, shape, transform) ? null : parseMoneyMark(v.mark);
}

/** Règle d'impression d'un billet au vrai dessin, sur une face (décision BCE/2013/10, article 2, § 3, a et d ; Banque d'Angleterre,
 *  conditions 1 et 2) : au plus 75 % ou au moins 125 % de la taille réelle, en longueur et en largeur ; coupé par le bord de la
 *  page, moins d'un tiers de sa surface (règle de la BCE, gardée pour tous). Un dessin simplifié n'y est pas soumis. `printed` : mm. */
export function notePrintable(mark: MoneyMark, printed: readonly [number, number], cut: boolean): boolean {
  const v = moneyValue(mark.key);
  if (v === undefined) return false;
  if (!v.real) return true;
  const { mm } = v;
  const kw = printed[0] / mm[0];
  const kh = printed[1] / mm[1];
  return ((kw <= 0.75 && kh <= 0.75) || (kw >= 1.25 && kh >= 1.25)) && (!cut || kw * kh < 1 / 3);
}

export const MONEY: MathsKind = {
  id: "money",
  selectAfterTap: false,
  step: (o, d) => ({ ...o, money: { mark: (nextValue(o.money.mark, d) ?? chosenValue(o.money.mark)).mark } }),
  normalize: (o) => {
    const { mark } = chosenValue(o.money.mark);
    return mark === o.money.mark ? o : { ...o, money: { mark } };
  },
  build,
  find: (env) => unitsOf(env.doc, env.page).filter((u) => readMoney(env.doc, u) !== null),
};
