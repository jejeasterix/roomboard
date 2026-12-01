// cartes 1 — plateau des Cartes à retourner : recto, verso, « Je savais » / « À revoir ». Toutes les règles communes
// (score, sons, doigts, balayage, clavier, annulation) sont dans moteur/1/moteur.js ; ce fichier décrit seulement ses
// éléments. Textes en texte seul.
(() => {
  "use strict";
  const A = window.rbActivite;
  if (!A) return;
  const txt = (v, n) => (typeof v === "string" ? [...v].slice(0, n).join("") : "");
  const image = (v) => (typeof v === "string" && v.startsWith("data:image/") ? v : "");
  let st = null;
  const contenu = (jeu, cls, t, src) => {
    const f = jeu.el("span", cls, t);
    if (src) {
      const im = jeu.el("img", "rb-carte-image");
      im.setAttribute("src", src);
      im.setAttribute("alt", "");
      f.append(im);
    }
    return f;
  };
  const retourner = (jeu, avecCoup) => {
    if (!st) return;
    const c = st;
    c.retournee = !c.retournee;
    c.face.hidden = c.retournee;
    if (c.retournee) c.carte.append(c.verso);
    else c.verso.remove();
    c.rang.hidden = !c.retournee;
    c.carte.setAttribute("aria-pressed", String(c.retournee));
    if (avecCoup !== false) jeu.coup(() => c === st && c.retournee && retourner(jeu, false));
  };
  const ranger = (jeu, sue) => {
    if (st && st.retournee) jeu.passer(sue, !sue);
  };
  const avancer = (jeu) => {
    const p = jeu.position();
    if (p.i + 1 < p.n) jeu.suivant();
  };
  A.plateau({
    type: "cartes",
    elements(r) {
      const lignes = Array.isArray(r.lignes) ? r.lignes : [];
      return lignes
        .map((l) => ({
          recto: txt(l && l.recto, 120),
          verso: txt(l && l.verso, 120),
          ir: image(l && l.image_recto),
          iv: image(l && l.image_verso),
        }))
        .filter((l) => (l.recto !== "" || l.ir !== "") && (l.verso !== "" || l.iv !== ""));
    },
    dessiner(e, zone, jeu) {
      const p = jeu.position();
      const carte = jeu.bouton("rb-carte", undefined, () => retourner(jeu));
      carte.setAttribute("aria-pressed", "false");
      const face = contenu(jeu, "rb-carte-face", e.recto, e.ir);
      const verso = contenu(jeu, "rb-carte-verso", e.verso, e.iv);
      carte.append(face);
      const rang = jeu.el("div", "rb-cartes-rang");
      rang.setAttribute("role", "group");
      rang.hidden = true;
      for (const [v, libelle, sue] of [["savais", "Je savais", true], ["revoir", "À revoir", false]]) {
        const b = jeu.bouton("rb-cartes-bouton", libelle, () => ranger(jeu, sue));
        b.dataset.cartes = v;
        rang.append(b);
      }
      st = { carte, face, verso, rang, retournee: false };
      zone.append(jeu.el("p", "rb-cartes-compteur", `${p.i + 1} / ${p.n}`), carte, rang);
    },
    touches: {
      " ": (jeu) => retourner(jeu),
      1: (jeu) => ranger(jeu, true),
      2: (jeu) => ranger(jeu, false),
      ArrowRight: avancer,
      ArrowLeft: (jeu) => jeu.precedent(),
    },
    balayer: (jeu, sens) => (sens === "gauche" ? avancer(jeu) : jeu.precedent()),
  });
})();
