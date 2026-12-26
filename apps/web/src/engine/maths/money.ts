/**
 * OH48 M12 (#35, #36), OT91 : monnaie en euros. Une pièce est un disque, un billet un rectangle, chacun marqué
 * (`look.money`, `EUR/coin/200`) : le peintre y pose le vrai dessin, face commune relevée en vecteur (`euro-coins.ts`) ou recto
 * de la BCE marqué « specimen » (`money-notes.ts`). La valeur reste écrite dans la forme : lecteur d'écran, dessin schématique
 * d'une version plus ancienne, d'un objet recoloré ou d'un billet que la règle d'impression refuse.
 *
 * Renversé le 2026-12-26 (OT91, Jérôme : « Les pièces et billets doivent reprendre le vrai design afin de pouvoir apprendre à les
 * reconnaître ») : l'ancienne règle « aucun élément de dessin officiel » (H1-6) et la mention « pour jouer ». Les règles de la
 * BCE et de la Commission la remplacent : `docs/etudes/ot91-regles-monnaie-euro.md`. Les objets posés avant n'ont pas de marque :
 * ils gardent leur dessin et se comptent toujours (1 € et 2 € : deux disques groupés).
 *
 * Tailles réelles : pièces à 5 unités par mm, billets à 3, soit 46 % de leur taille sur une page ordinaire imprimée en A4 et 66 %
 * en A3 : sous les 75 % de la règle d'impression.
 */
import type { CoreDocument, ShapeElement } from "../../core/api";
import { parseMoneyMark, type MoneyMark } from "../../core/money-mark";
import { coinFill } from "../render/money-art";
import { reliefOf } from "../render/relief";
import { INK, unitsOf, viewsIn, type MathsKind } from "./kind";

export const COIN_MM = 5;
export const NOTE_MM = 3;
export interface MoneyValue {
  readonly cents: number;
  readonly label: string;
  /** Texte écrit dans la forme ; le dessin schématique d'un billet dit aussi « spécimen ». */
  readonly text: string;
  readonly mark: string;
  readonly kind: "coin" | "note";
  /** Taille réelle, mm. */
  readonly mm: readonly [number, number];
  readonly w: number;
  readonly h: number;
  readonly fill: string;
}
const coin = (cents: number, label: string, mm: number): MoneyValue =>
  ({ cents, label, text: label, mark: `EUR/coin/${cents}`, kind: "coin", mm: [mm, mm], w: Math.round(mm * COIN_MM), h: Math.round(mm * COIN_MM), fill: coinFill(cents) });
const note = (cents: number, label: string, w: number, h: number, fill: string): MoneyValue =>
  ({ cents, label, text: `${label}\nspécimen`, mark: `EUR/note/${cents}`, kind: "note", mm: [w, h], w: w * NOTE_MM, h: h * NOTE_MM, fill });
/** #36 : diamètres et tailles réels (mm) des pièces et billets en euros ; fonds des billets en nuance 200 d'`OPEN_COLOR`. */
export const MONEY_VALUES: readonly MoneyValue[] = Object.freeze([
  coin(1, "1 c", 16.25), coin(2, "2 c", 18.75), coin(5, "5 c", 21.25), coin(10, "10 c", 19.75), coin(20, "20 c", 22.25), coin(50, "50 c", 24.25),
  coin(100, "1 €", 23.25), coin(200, "2 €", 25.75),
  note(500, "5 €", 120, 62, "#e9ecef"), note(1000, "10 €", 127, 67, "#ffc9c9"), note(2000, "20 €", 133, 72, "#a5d8ff"),
  note(5000, "50 €", 140, 77, "#ffd8a8"), note(10000, "100 €", 147, 77, "#b2f2bb"),
]);
/** Rang de `cents` dans `MONEY_VALUES` ; une valeur inconnue : 1 € (rang 6). */
export const moneyIndex = (cents: number): number => {
  const i = MONEY_VALUES.findIndex((v) => v.cents === cents);
  return i < 0 ? 6 : i;
};

const build: MathsKind["build"] = (add, fp, at, env) => {
  const v = MONEY_VALUES[moneyIndex(env.opts.money.cents)]!;
  const x0 = at[0] - v.w / 2;
  const y0 = at[1] - v.h / 2;
  const id = add({ type: "AddShape", page: fp, shape: v.kind === "note" ? "rect" : "ellipse", x0, y0, x1: x0 + v.w, y1: y0 + v.h, style: { color: INK, width: 2 }, fill: v.fill }).ids[0];
  if (id === undefined) return null;
  add({ type: "SetShapeLabel", id, label: v.text });
  add({ type: "SetStyle", ids: [id], patch: { relief: "slab", money: v.mark } });
  return [id];
};

const LABEL = /^(\d+) (c|€)(?:\n|$)/;
/** Valeur écrite (« 2 € », « 5 €\nspécimen », « 5 €\npour jouer » d'un ancien billet) ; null si elle n'en est pas une. */
export function moneyOf(label: string | undefined): MoneyValue | null {
  const m = LABEL.exec(label ?? "");
  if (m === null) return null;
  const cents = Number(m[1]) * (m[2] === "€" ? 100 : 1);
  return MONEY_VALUES.find((v) => v.cents === cents) ?? null;
}
const outlineOf = (v: MoneyValue): "rect" | "ellipse" => (v.kind === "note" ? "rect" : "ellipse");
/** DA-2 : une pièce (disque) ou un billet (rectangle) portant sa valeur ; sans marque, 1 € et 2 € sont deux disques groupés. */
export function readMoney(doc: Pick<CoreDocument, "element">, ids: readonly string[]): MoneyValue | null {
  const vs = viewsIn(doc, ids);
  const labelled = vs.filter((v): v is ShapeElement => v.kind === "shape" && moneyOf(v.shape.label) !== null);
  if (labelled.length !== 1) return null;
  const el = labelled[0]!;
  const v = moneyOf(el.shape.label)!;
  if (el.shape.shape !== outlineOf(v)) return null;
  const parts = el.look?.money === undefined && (v.cents === 100 || v.cents === 200) ? 2 : 1;
  return vs.length === parts ? v : null;
}
/** Billet entier, à l'endroit et dans ses proportions (1 % près) : « specimen » se lit comme la BCE l'a posé. */
function upright(v: MoneyValue, { w, h }: ShapeElement["shape"], [a, b, c, d]: ShapeElement["transform"]): boolean {
  const ratio = (w * Math.hypot(a, b) * v.mm[1]) / (h * Math.hypot(c, d) * v.mm[0]);
  const skew = Math.abs(a * c + b * d) / (Math.hypot(a, b) * Math.hypot(c, d));
  return a * d - b * c > 0 && Math.abs(ratio - 1) < 0.01 && skew < 0.01;
}
/** Marque de la pièce ou du billet à peindre au vrai dessin ; null : sans marque, ou objet changé (couleur, texte, transparence,
 *  tracé à la main ; billet étiré ou retourné) : la forme se peint alors telle qu'elle est, sans le dessin officiel. */
export function realMoney({ shape, style, look, transform }: Pick<ShapeElement, "shape" | "style" | "look" | "transform">): MoneyMark | null {
  const v = look?.money === undefined ? undefined : MONEY_VALUES.find((x) => x.mark === look.money);
  if (v === undefined || shape.shape !== outlineOf(v) || shape.label !== v.text || shape.fill !== v.fill || style.color !== INK || reliefOf(shape, look) === null) return null;
  return v.kind === "note" && !upright(v, shape, transform) ? null : parseMoneyMark(v.mark);
}

/** Règle d'impression d'un billet sur une face (décision BCE/2013/10, article 2, § 3, a et d) : au plus 75 % ou au moins 125 % de la
 *  taille réelle, en longueur et en largeur ; coupé par le bord de la page, moins d'un tiers de sa surface. `printed` : mm. */
export function notePrintable(mark: MoneyMark, printed: readonly [number, number], cut: boolean): boolean {
  const mm = MONEY_VALUES.find((v) => v.mark === mark.key)?.mm;
  if (mm === undefined) return false;
  const kw = printed[0] / mm[0];
  const kh = printed[1] / mm[1];
  return ((kw <= 0.75 && kh <= 0.75) || (kw >= 1.25 && kh >= 1.25)) && (!cut || kw * kh < 1 / 3);
}

export const MONEY: MathsKind = {
  id: "money",
  selectAfterTap: false,
  step: (o, d) => ({ ...o, money: { cents: MONEY_VALUES[Math.min(MONEY_VALUES.length - 1, Math.max(0, moneyIndex(o.money.cents) + d))]!.cents } }),
  normalize: (o) => {
    const cents = MONEY_VALUES[moneyIndex(o.money.cents)]!.cents;
    return cents === o.money.cents ? o : { ...o, money: { cents } };
  },
  build,
  find: (env) => unitsOf(env.doc, env.page).filter((u) => readMoney(env.doc, u) !== null),
};
