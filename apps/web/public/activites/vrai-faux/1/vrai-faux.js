// vrai-faux 1 — plateau du Vrai ou faux : une affirmation, deux gros boutons. Toutes les règles communes (retour,
// score, sons, doigts, clavier) sont dans moteur/1/moteur.js ; ce fichier décrit seulement ses éléments. Textes en texte seul.
(() => {
  "use strict";
  const A = window.rbActivite;
  if (!A) return;
  const NS = "http://www.w3.org/2000/svg";
  const txt = (v, n) => (typeof v === "string" ? [...v].slice(0, n).join("") : "");
  const image = (v) => (typeof v === "string" && v.startsWith("data:image/") ? v : "");
  const DESSINS = { vrai: ["M20 6 9 17l-5-5"], faux: ["M18 6 6 18", "m6 6 12 12"] };
  const dessin = (nom) => {
    const s = document.createElementNS(NS, "svg");
    for (const [k, v] of Object.entries({ viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-width": "1.5", "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true", width: "32", height: "32" })) s.setAttribute(k, v);
    s.setAttribute("class", "rb-vf-icone");
    for (const d of DESSINS[nom]) {
      const p = document.createElementNS(NS, "path");
      p.setAttribute("d", d);
      s.append(p);
    }
    return s;
  };
  let boutons = {};
  let explication = null;
  let courant = null;
  const choisir = (jeu, v) => {
    if (courant && boutons[v]) jeu.repondre(boutons[v], courant.reponse === v, boutons[courant.reponse]);
  };
  A.plateau({
    type: "vrai-faux",
    elements(r) {
      const lignes = Array.isArray(r.lignes) ? r.lignes : [];
      return lignes
        .map((l) => ({
          q: txt(l && l.affirmation, 200),
          image: image(l && l.image),
          reponse: l && (l.reponse === "vrai" || l.reponse === "faux") ? l.reponse : "",
          explication: txt(l && l.explication, 300),
        }))
        .filter((l) => (l.q !== "" || l.image !== "") && l.reponse !== "");
    },
    dessiner(e, zone, jeu) {
      courant = e;
      zone.append(jeu.el("p", "rb-vf-affirmation", e.q));
      if (e.image) {
        const im = jeu.el("img", "rb-vf-image");
        im.setAttribute("src", e.image);
        im.setAttribute("alt", "");
        zone.append(im);
      }
      const rang = jeu.el("div", "rb-vf-boutons");
      rang.setAttribute("role", "group");
      boutons = {};
      for (const [v, libelle] of [["vrai", "Vrai"], ["faux", "Faux"]]) {
        const b = jeu.bouton("rb-vf-bouton", undefined, () => choisir(jeu, v));
        b.dataset.vf = v;
        b.append(dessin(v), jeu.el("span", "rb-vf-libelle", libelle));
        boutons[v] = b;
        rang.append(b);
      }
      explication = jeu.el("p", "rb-vf-explication");
      explication.hidden = true;
      zone.append(rang, explication);
    },
    repondu(e) {
      if (!explication || e.explication === "") return;
      const p = explication;
      p.textContent = e.explication;
      p.hidden = false;
      return () => {
        p.hidden = true;
        p.textContent = "";
      };
    },
    touches: {
      v: (jeu) => choisir(jeu, "vrai"),
      f: (jeu) => choisir(jeu, "faux"),
    },
    solution(e, zone, montrer) {
      if (boutons[e.reponse]) boutons[e.reponse].classList.toggle("rb-act-solution", montrer);
    },
  });
})();
