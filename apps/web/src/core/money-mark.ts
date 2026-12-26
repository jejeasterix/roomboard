/**
 * OT91 : marque d'une pièce ou d'un billet posé (`look.money`) : monnaie (ISO 4217), genre et valeur dans la plus petite unité,
 * `EUR/coin/200` pour 2 €. Le cœur contrôle la forme de la marque (`valid_money`), jamais la liste des monnaies : une version
 * plus ancienne garde la marque d'une monnaie qu'elle ne connaît pas et montre la forme schématique.
 */
export interface MoneyMark {
  /** La marque écrite. */
  readonly key: string;
  readonly currency: string;
  readonly kind: "coin" | "note";
  readonly value: number;
}
const MARK = /^([A-Z]{3})\/(coin|note)\/([1-9][0-9]{0,8})$/;
export function parseMoneyMark(key: string | undefined): MoneyMark | null {
  const m = MARK.exec(key ?? "");
  return m === null ? null : { key: m[0], currency: m[1]!, kind: m[2] as "coin" | "note", value: Number(m[3]) };
}
