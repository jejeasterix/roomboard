/**
 * OH48 M12 (#35, #36, § 9, R2) : monnaie en euros, dessins schématiques propres à RoomBoard (aucun élément de dessin
 * officiel). Pièce : ellipse pleine + valeur écrite (texte de forme) ; 1 € et 2 € : anneau et cœur de deux couleurs,
 * groupés ; billet : rectangle à coins arrondis plein + valeur + « pour jouer » (non confondable). Pièces à 4 unités par
 * mm, billets à 2 ; une face. Relue par sa forme et sa valeur écrite (`readMoney`). Point de décision de Jérôme : H1-6.
 */
import type { CoreDocument, ShapeElement } from "../../core/api";
import { INK, unitsOf, viewsIn, type MathsKind } from "./kind";

export const COIN_MM = 4;
export const NOTE_MM = 2;
export const PLAY_NOTE = "pour jouer";
export interface MoneyValue {
  readonly cents: number;
  readonly label: string;
  readonly kind: "coin" | "note";
  readonly w: number;
  readonly h: number;
  readonly fill: string;
  readonly core?: { readonly d: number; readonly fill: string };
}
/** `OPEN_COLOR` (`ui/open-color.ts`), recopiées : bronze, or (jaune 600), gris 400 ; billets en nuance 200. */
const BRONZE = "#a18072";
const GOLD = "#fab005";
const SILVER = "#ced4da";
const coin = (cents: number, label: string, mm: number, fill: string): MoneyValue => ({ cents, label, kind: "coin", w: Math.round(mm * COIN_MM), h: Math.round(mm * COIN_MM), fill });
const bimetal = (cents: number, label: string, mm: number, ring: string, core: string): MoneyValue => ({ ...coin(cents, label, mm, ring), core: { d: Math.round(mm * COIN_MM * 0.7), fill: core } });
const note = (cents: number, label: string, wmm: number, hmm: number, fill: string): MoneyValue => ({ cents, label, kind: "note", w: wmm * NOTE_MM, h: hmm * NOTE_MM, fill });
/** #36 : diamètres et tailles réels (mm) des pièces et billets en euros. */
export const MONEY_VALUES: readonly MoneyValue[] = Object.freeze([
  coin(1, "1 c", 16.25, BRONZE), coin(2, "2 c", 18.75, BRONZE), coin(5, "5 c", 21.25, BRONZE),
  coin(10, "10 c", 19.75, GOLD), coin(20, "20 c", 22.25, GOLD), coin(50, "50 c", 24.25, GOLD),
  bimetal(100, "1 €", 23.25, GOLD, SILVER), bimetal(200, "2 €", 25.75, SILVER, GOLD),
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
  const style = { color: INK, width: 2 };
  if (v.kind === "note") {
    const id = add({ type: "AddShape", page: fp, shape: "rect", x0, y0, x1: x0 + v.w, y1: y0 + v.h, style, fill: v.fill, look: { roundness: "round" } }).ids[0];
    if (id === undefined) return null;
    add({ type: "SetShapeLabel", id, label: `${v.label}\n${PLAY_NOTE}` });
    return [id];
  }
  const outer = add({ type: "AddShape", page: fp, shape: "ellipse", x0, y0, x1: x0 + v.w, y1: y0 + v.h, style, fill: v.fill }).ids[0];
  if (outer === undefined) return null;
  if (v.core === undefined) {
    add({ type: "SetShapeLabel", id: outer, label: v.label });
    return [outer];
  }
  const r = v.core.d / 2;
  const inner = add({ type: "AddShape", page: fp, shape: "ellipse", x0: at[0] - r, y0: at[1] - r, x1: at[0] + r, y1: at[1] + r, style, fill: v.core.fill }).ids[0];
  if (inner === undefined) return null;
  add({ type: "SetShapeLabel", id: inner, label: v.label });
  add({ type: "Group", ids: [outer, inner] });
  return [outer, inner];
};

const LABEL = /^(\d+) (c|€)(?:\n|$)/;
/** Valeur écrite (« 2 € », « 5 €\npour jouer », « 50 c ») ; null si elle n'en est pas une. */
export function moneyOf(label: string | undefined): MoneyValue | null {
  const m = LABEL.exec(label ?? "");
  if (m === null) return null;
  const cents = Number(m[1]) * (m[2] === "€" ? 100 : 1);
  return MONEY_VALUES.find((v) => v.cents === cents) ?? null;
}
/** DA-2 : une pièce (ellipse ; 1 € et 2 € : deux ellipses groupées) ou un billet (rectangle) portant sa valeur. */
export function readMoney(doc: Pick<CoreDocument, "element">, ids: readonly string[]): MoneyValue | null {
  const vs = viewsIn(doc, ids);
  const labelled = vs.filter((v): v is ShapeElement => v.kind === "shape" && moneyOf(v.shape.label) !== null);
  if (labelled.length !== 1) return null;
  const v = moneyOf(labelled[0]!.shape.label)!;
  if (labelled[0]!.shape.shape !== (v.kind === "note" ? "rect" : "ellipse")) return null;
  return vs.length === (v.core === undefined ? 1 : 2) ? v : null;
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
