// quiz 1 — plateau du Quiz : question, deux à quatre réponses. Toutes les règles communes (retour, score, sons, doigts,
// clavier) sont dans moteur/1/moteur.js ; ce fichier décrit seulement ses éléments. Réglages lus en texte seul.
(() => {
  "use strict";
  const A = window.rbActivite;
  if (!A) return;
  const txt = (v, n) => (typeof v === "string" ? [...v].slice(0, n).join("") : "");
  let reps = [];
  const choisir = (jeu, k) => {
    const r = reps[k];
    if (r) jeu.repondre(r.b, r.ok, reps.find((x) => x.ok).b);
  };
  const touches = {};
  for (let n = 1; n <= 4; n++) touches[String(n)] = (jeu) => choisir(jeu, n - 1);
  A.plateau({
    type: "quiz",
    elements(r) {
      const lignes = Array.isArray(r.lignes) ? r.lignes : [];
      return lignes
        .map((l) => ({
          q: txt(l && l.question, 500),
          juste: txt(l && l.bonne, 200),
          faux: [l && l.mauvaise1, l && l.mauvaise2, l && l.mauvaise3].map((x) => txt(x, 200)).filter((x) => x !== ""),
        }))
        .filter((l) => l.q !== "" && l.juste !== "" && l.faux.length >= 1);
    },
    dessiner(e, zone, jeu) {
      const grille = jeu.el("div", "rb-quiz-reponses");
      grille.setAttribute("role", "group");
      reps = [];
      jeu.melanger([{ t: e.juste, ok: true }, ...e.faux.map((t) => ({ t, ok: false }))]).forEach((x, k) => {
        const b = jeu.bouton("rb-quiz-reponse", undefined, () => choisir(jeu, k));
        b.append(jeu.el("span", "rb-quiz-num", String(k + 1)), jeu.el("span", "rb-quiz-texte", x.t));
        reps.push({ b, ok: x.ok });
        grille.append(b);
      });
      zone.append(jeu.el("p", "rb-quiz-question", e.q), grille);
    },
    touches,
    solution(e, zone, montrer) {
      const r = reps.find((x) => x.ok);
      if (r) r.b.classList.toggle("rb-act-solution", montrer);
    },
  });
})();
