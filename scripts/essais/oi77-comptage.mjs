// OI77 (D13) : comptage des mots justes. Mots séparés par les blancs, ponctuation de bord retirée, apostrophes ’ et '
// confondues, casse gardée ; alignement par plus longue sous-suite commune ; taux = mots justes / mots attendus.
export function mots(texte) {
  return texte
    .normalize("NFC")
    .replace(/[’‘ʼ]/g, "'")
    .split(/\s+/)
    .map((m) => m.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ""))
    .filter((m) => m !== "");
}

export function motsJustes(attendu, lu) {
  const a = mots(attendu);
  const b = mots(lu);
  let prev = new Array(b.length + 1).fill(0);
  for (let i = 1; i <= a.length; i++) {
    const cur = new Array(b.length + 1).fill(0);
    for (let j = 1; j <= b.length; j++) cur[j] = a[i - 1] === b[j - 1] ? prev[j - 1] + 1 : Math.max(prev[j], cur[j - 1]);
    prev = cur;
  }
  const justes = prev[b.length];
  return { justes, attendus: a.length, lus: b.length, taux: a.length === 0 ? (b.length === 0 ? 1 : 0) : justes / a.length };
}
