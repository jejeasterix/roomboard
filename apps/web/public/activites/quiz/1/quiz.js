// quiz 1 — plateau du Quiz : question ou image, deux à quatre réponses. Toutes les règles communes (retour, score, sons, doigts,
// clavier) sont dans moteur/1/moteur.js ; ce fichier décrit seulement ses éléments. Réglages lus en texte seul.
(() => {
  "use strict";
  const A = window.rbActivite;
  if (!A) return;
  const plein = (v) => typeof v === "string" && v.trim() !== "";
  // Même critère que QUIZ.playable (src/activities/catalog.ts) : question ou image, bonne réponse, première mauvaise.
  const jouable = (l) => !!l && typeof l === "object" && (plein(l.question) || (typeof l.image === "string" && l.image !== "")) && plein(l.bonne) && plein(l.mauvaise1);
  let reps = [];
  const choisir = (jeu, k) => {
    const r = reps[k];
    if (r) jeu.repondre(r.b, r.ok, reps.find((x) => x.ok).b);
  };
  const touches = {};
  for (let n = 1; n <= 4; n++) touches[String(n)] = (jeu) => choisir(jeu, n - 1);
  A.plateau({
    type: "quiz",
    elements(r, jeu) {
      const lignes = Array.isArray(r.lignes) ? r.lignes : [];
      return lignes.filter(jouable).map((l) => ({
        q: jeu.texte(l.question, 500),
        image: jeu.image(l.image, "rb-quiz-image"),
        juste: jeu.texte(l.bonne, 200),
        faux: [l.mauvaise1, l.mauvaise2, l.mauvaise3].filter(plein).map((x) => jeu.texte(x, 200)),
      }));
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
      zone.append(jeu.el("p", "rb-quiz-question", e.q));
      if (e.image) zone.append(e.image);
      zone.append(grille);
    },
    touches,
    solution(e, zone, montrer) {
      const r = reps.find((x) => x.ok);
      if (r) r.b.classList.toggle("rb-act-solution", montrer);
    },
  });
})();
