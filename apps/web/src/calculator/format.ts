// Format du résultat de la calculatrice et forme du calcul à l'écran (OH46, #24, H3). Sans `Intl` : même texte partout.
const NNBSP = " ";
const MINUS = "−";
const SUP: Readonly<Record<string, string>> = {
  "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹", "-": "⁻",
};

/** #24 : 10 chiffres significatifs, virgule, U+202F par milliers ; hors [10⁻⁶, 10¹⁰[ : « 1,5 × 10¹² ». */
export function formatNumber(x: number): string {
  const n = Number(x.toPrecision(10));
  if (n === 0) return "0";
  const sign = n < 0 ? MINUS : "";
  const a = Math.abs(n);
  if (a >= 1e-6 && a < 1e10) {
    const [int = "0", frac] = a.toPrecision(10).replace(/\.0*$|(\.\d*?)0+$/, "$1").split(".");
    return sign + int.replace(/\B(?=(\d{3})+(?!\d))/g, NNBSP) + (frac ? `,${frac}` : "");
  }
  const [m = "0", e = "0"] = a.toExponential(9).split("e");
  const mant = m.replace(/\.?0+$/, "").replace(".", ",");
  return `${sign}${mant} × 10${String(Number(e)).replace(/./g, (c) => SUP[c] ?? c)}`;
}

/** Calcul à l'écran et dans le texte posé : espaces autour de + − × ÷ binaires, aucune autour de ^ (« 2^10 »). */
export function displayExpr(input: string): string {
  let out = "";
  let prev = "";
  for (const c of input) {
    if ("+−×÷".includes(c) && prev !== "" && !"(+−×÷^√".includes(prev)) out += ` ${c} `;
    else out += c;
    prev = c;
  }
  return out.trim();
}

/** Résultat repris comme début d'un calcul : `formatNumber` sans U+202F, si dans [10⁻⁶, 10¹⁰[ ou 0 ; sinon null. */
export function reusable(value: number): string | null {
  const a = Math.abs(Number(value.toPrecision(10)));
  if (a !== 0 && (a < 1e-6 || a >= 1e10)) return null;
  return formatNumber(value).replace(/ /g, "");
}
