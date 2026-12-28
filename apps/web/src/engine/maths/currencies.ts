/**
 * OT93 : les sept monnaies de l'outil Monnaie, leurs valeurs courantes, leurs tailles réelles et leurs teintes. Valeurs laissées
 * de côté, sources et règles : `docs/etudes/ot91-regles-monnaie-euro.md` et `docs/etudes/ot93-regles-six-monnaies.md`.
 * Vrai dessin (`real`) : l'euro et les billets en livres. Le reste est un dessin simplifié propre à RoomBoard : aucun portrait,
 * monument, emblème ni texte officiel. La monnaie s'écrit en lettres sur l'objet : « ¥ » sert au yuan et au yen.
 */
export type CurrencyCode = "EUR" | "GBP" | "USD" | "CNY" | "INR" | "RUB" | "JPY";
export type Metal = "copper" | "gold" | "silver";
/** Fond d'une pièce : la forme posée porte celui de son anneau. */
export const METAL_FILL: Readonly<Record<Metal, string>> = Object.freeze({ copper: "#d4906f", gold: "#dfc15c", silver: "#cdd0d2" });

/** Unités de page par mm : les tailles relatives sont justes. Un billet s'imprime à 46 % (A4) ou 66 % (A3) de sa taille. */
export const COIN_MM = 5;
export const NOTE_MM = 3;

/** Dessin simplifié d'une pièce : anneau, cœur d'un autre métal, nombre de côtés (ronde sinon), trou (mm). */
export interface CoinLook {
  readonly metal: Metal;
  readonly core?: Metal;
  readonly sides?: 7 | 12;
  readonly hole?: number;
}
export interface MoneyValue {
  /** Marque de l'objet posé (`core/money-mark.ts`), en plus petite unité : `EUR/coin/200`. */
  readonly mark: string;
  readonly currency: CurrencyCode;
  readonly kind: "coin" | "note";
  readonly value: number;
  readonly label: string;
  /** Texte écrit dans la forme : la valeur, et la mention d'un billet. */
  readonly text: string;
  /** Vrai dessin ; faux : dessin simplifié. */
  readonly real: boolean;
  /** Taille réelle, mm. */
  readonly mm: readonly [number, number];
  readonly w: number;
  readonly h: number;
  readonly fill: string;
  /** Billet : teinte dominante foncée. */
  readonly accent?: string;
  readonly look?: CoinLook;
}
export interface Currency {
  readonly code: CurrencyCode;
  readonly name: string;
  readonly symbol: string;
  /** Ce que le panneau dit du dessin. */
  readonly drawing: string;
  /** Valeur proposée au choix de la monnaie. */
  readonly start: string;
  readonly values: readonly MoneyValue[];
}

/** Papier d'un billet : fond en nuance 200 d'`OPEN_COLOR` ou voisine, teinte foncée. */
const PAPER = {
  gray: ["#e9ecef", "#495057"], red: ["#ffc9c9", "#b02525"], blue: ["#a5d8ff", "#1864ab"], orange: ["#ffd8a8", "#c2410c"],
  green: ["#b2f2bb", "#2b7a3b"], teal: ["#99e9f2", "#0b6b7a"], violet: ["#d0bfff", "#5f3dc4"], brown: ["#e6cdb0", "#7a4a21"],
  olive: ["#d9dfa8", "#5a6620"], lime: ["#d8f5a2", "#4d7c0f"], yellow: ["#ffec99", "#946200"], lavender: ["#dcd3f5", "#6b5b95"],
} as const;
type Paper = readonly [fill: string, accent: string];
/** Papier gris-vert commun aux billets en dollars. */
const DOLLAR = "#d5dfc9";

function of(currency: CurrencyCode, real: { readonly coin: boolean; readonly note: boolean }) {
  const coin = (value: number, label: string, mm: number, look: CoinLook): MoneyValue =>
    ({ mark: `${currency}/coin/${value}`, currency, kind: "coin", value, label, text: label, real: real.coin, mm: [mm, mm], w: Math.round(mm * COIN_MM), h: Math.round(mm * COIN_MM), fill: METAL_FILL[look.metal], look });
  const note = (value: number, label: string, w: number, h: number, [fill, accent]: Paper): MoneyValue =>
    ({ mark: `${currency}/note/${value}`, currency, kind: "note", value, label, text: `${label}\n${real.note ? "spécimen" : "pour jouer"}`, real: real.note, mm: [w, h], w: w * NOTE_MM, h: h * NOTE_MM, fill, accent });
  return { coin, note };
}
const COPPER: CoinLook = { metal: "copper" };
const GOLD: CoinLook = { metal: "gold" };
const SILVER: CoinLook = { metal: "silver" };
/** Anneau jaune, centre blanc. */
const RINGED: CoinLook = { metal: "gold", core: "silver" };

const eur = of("EUR", { coin: true, note: true });
const gbp = of("GBP", { coin: false, note: true });
const PLAIN = { coin: false, note: false };
const usd = of("USD", PLAIN);
const cny = of("CNY", PLAIN);
const inr = of("INR", PLAIN);
const rub = of("RUB", PLAIN);
const jpy = of("JPY", PLAIN);

const SIMPLE = "Dessin simplifié";
export const CURRENCIES: readonly Currency[] = Object.freeze([
  {
    code: "EUR", name: "Euro", symbol: "€", drawing: "Vrai dessin", start: "EUR/coin/100",
    values: [
      eur.coin(1, "1 c", 16.25, COPPER), eur.coin(2, "2 c", 18.75, COPPER), eur.coin(5, "5 c", 21.25, COPPER), eur.coin(10, "10 c", 19.75, GOLD), eur.coin(20, "20 c", 22.25, GOLD), eur.coin(50, "50 c", 24.25, GOLD),
      eur.coin(100, "1 €", 23.25, RINGED), eur.coin(200, "2 €", 25.75, { metal: "silver", core: "gold" }),
      eur.note(500, "5 €", 120, 62, PAPER.gray), eur.note(1000, "10 €", 127, 67, PAPER.red), eur.note(2000, "20 €", 133, 72, PAPER.blue), eur.note(5000, "50 €", 140, 77, PAPER.orange), eur.note(10000, "100 €", 147, 77, PAPER.green),
    ],
  },
  {
    code: "GBP", name: "Livre sterling", symbol: "£", drawing: "Billets : vrai dessin. Pièces : dessin simplifié", start: "GBP/coin/100",
    values: [
      gbp.coin(1, "1 penny", 20.3, COPPER), gbp.coin(2, "2 pence", 25.9, COPPER), gbp.coin(5, "5 pence", 18, SILVER), gbp.coin(10, "10 pence", 24.5, SILVER),
      gbp.coin(20, "20 pence", 21.4, { metal: "silver", sides: 7 }), gbp.coin(50, "50 pence", 27.3, { metal: "silver", sides: 7 }),
      gbp.coin(100, "1 livre", 23.43, { ...RINGED, sides: 12 }), gbp.coin(200, "2 livres", 28.4, RINGED),
      gbp.note(500, "5 livres", 125, 65, PAPER.teal), gbp.note(1000, "10 livres", 132, 69, PAPER.orange), gbp.note(2000, "20 livres", 139, 73, PAPER.violet), gbp.note(5000, "50 livres", 146, 77, PAPER.red),
    ],
  },
  {
    code: "USD", name: "Dollar américain", symbol: "$", drawing: SIMPLE, start: "USD/note/100",
    values: [
      usd.coin(1, "1 cent", 19.05, COPPER), usd.coin(5, "5 cents", 21.21, SILVER), usd.coin(10, "10 cents", 17.91, SILVER), usd.coin(25, "25 cents", 24.26, SILVER),
      ...([[1, "olive"], [5, "violet"], [10, "orange"], [20, "green"], [50, "red"], [100, "blue"]] as const).map(([n, paper]) => usd.note(n * 100, `${n} ${n === 1 ? "dollar" : "dollars"}`, 156, 66, [DOLLAR, PAPER[paper][1]])),
    ],
  },
  {
    code: "CNY", name: "Yuan chinois", symbol: "¥", drawing: SIMPLE, start: "CNY/coin/100",
    values: [
      cny.coin(10, "1 jiao", 19, SILVER), cny.coin(50, "5 jiao", 20.5, SILVER), cny.coin(100, "1 yuan", 22.25, SILVER),
      cny.note(100, "1 yuan", 130, 63, PAPER.olive), cny.note(500, "5 yuans", 135, 63, PAPER.violet), cny.note(1000, "10 yuans", 140, 70, PAPER.blue), cny.note(2000, "20 yuans", 145, 70, PAPER.brown), cny.note(5000, "50 yuans", 150, 70, PAPER.green), cny.note(10000, "100 yuans", 155, 77, PAPER.red),
    ],
  },
  {
    code: "INR", name: "Roupie indienne", symbol: "₹", drawing: SIMPLE, start: "INR/coin/100",
    values: [
      inr.coin(100, "1 roupie", 20, SILVER), inr.coin(200, "2 roupies", 23, SILVER), inr.coin(500, "5 roupies", 25, GOLD), inr.coin(1000, "10 roupies", 27, RINGED), inr.coin(2000, "20 roupies", 27, { metal: "silver", core: "gold", sides: 12 }),
      inr.note(1000, "10 roupies", 123, 63, PAPER.brown), inr.note(2000, "20 roupies", 129, 63, PAPER.lime), inr.note(5000, "50 roupies", 135, 66, PAPER.blue), inr.note(10000, "100 roupies", 142, 66, PAPER.lavender), inr.note(20000, "200 roupies", 146, 66, PAPER.yellow), inr.note(50000, "500 roupies", 150, 66, PAPER.gray),
    ],
  },
  {
    code: "RUB", name: "Rouble russe", symbol: "₽", drawing: SIMPLE, start: "RUB/coin/100",
    values: [
      rub.coin(100, "1 rouble", 20.5, SILVER), rub.coin(200, "2 roubles", 23, SILVER), rub.coin(500, "5 roubles", 25, SILVER), rub.coin(1000, "10 roubles", 22, GOLD),
      rub.note(5000, "50 roubles", 150, 65, PAPER.blue), rub.note(10000, "100 roubles", 150, 65, PAPER.olive), rub.note(20000, "200 roubles", 150, 65, PAPER.green), rub.note(50000, "500 roubles", 150, 65, PAPER.violet),
      rub.note(100000, "1\u00a0000 roubles", 157, 69, PAPER.teal), rub.note(200000, "2\u00a0000 roubles", 157, 69, PAPER.blue), rub.note(500000, "5\u00a0000 roubles", 157, 69, PAPER.red),
    ],
  },
  {
    code: "JPY", name: "Yen japonais", symbol: "¥", drawing: SIMPLE, start: "JPY/coin/100",
    values: [
      jpy.coin(1, "1 yen", 20, SILVER), jpy.coin(5, "5 yens", 22, { metal: "gold", hole: 5 }), jpy.coin(10, "10 yens", 23.5, COPPER), jpy.coin(50, "50 yens", 21, { metal: "silver", hole: 4 }), jpy.coin(100, "100 yens", 22.6, SILVER), jpy.coin(500, "500 yens", 26.5, RINGED),
      jpy.note(1000, "1\u00a0000 yens", 150, 76, PAPER.blue), jpy.note(5000, "5\u00a0000 yens", 156, 76, PAPER.violet), jpy.note(10000, "10\u00a0000 yens", 160, 76, PAPER.brown),
    ],
  },
] satisfies readonly Currency[]);

const EURO = CURRENCIES[0]!;
/** La monnaie de code `code` ; inconnue ou absente : l'euro. */
export const currencyOf = (code: string | null | undefined): Currency => CURRENCIES.find((c) => c.code === code) ?? EURO;
export const MONEY_VALUES: readonly MoneyValue[] = Object.freeze(CURRENCIES.flatMap((c) => c.values));
const BY_MARK: ReadonlyMap<string, MoneyValue> = new Map(MONEY_VALUES.map((v) => [v.mark, v]));
export const moneyValue = (mark: string | undefined): MoneyValue | undefined => (mark === undefined ? undefined : BY_MARK.get(mark));
