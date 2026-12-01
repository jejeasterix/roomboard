// cartes 1 — plateau des Cartes à retourner : recto, verso, « Je savais » / « À revoir ». Toutes les règles communes
// (score, sons, doigts, balayage, clavier, annulation) sont dans moteur/1/moteur.js ; ce fichier décrit seulement ses
// éléments. Textes en texte seul.
(() => {
  "use strict";
  const A = window.rbActivite;
  if (!A) return;
  const plein = (v) => typeof v === "string" && v.trim() !== "";
  const image = (v) => typeof v === "string" && v !== "";
  let st = null;
  const contenu = (jeu, cls, t, im) => {
    const f = jeu.el("span", cls, t);
    if (im) f.append(im);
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
    elements(r, jeu) {
      const lignes = Array.isArray(r.lignes) ? r.lignes : [];
      // Même critère que CARTES.playable (src/activities/catalog.ts) : recto et verso, chacun en texte ou en image.
      return lignes
        .filter((l) => l && (plein(l.recto) || image(l.image_recto)) && (plein(l.verso) || image(l.image_verso)))
        .map((l) => ({
          recto: jeu.texte(l.recto, 120),
          verso: jeu.texte(l.verso, 120),
          ir: jeu.image(l.image_recto, "rb-carte-image"),
          iv: jeu.image(l.image_verso, "rb-carte-image"),
        }));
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
