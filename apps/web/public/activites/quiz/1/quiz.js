// roomboard-modele quiz 1 — modèle JETABLE de l'essai OI82 : fichier livré avec l'app, lu par adresse par le tableau et
// remis à l'amorce du chapitre 9 ; jamais écrit dans le fichier du tableau. Réglages lus en texte seul (textContent).
(() => {
  "use strict";
  const rb = window.roomboard;
  if (!rb) return;
  const MAX = 12;
  const txt = (v, n) => (typeof v === "string" ? [...v].slice(0, n).join("") : "");
  const el = (tag, cls, texte) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (texte !== undefined) e.textContent = texte;
    return e;
  };
  const titre = el("h1", "titre");
  const consigne = el("p", "consigne");
  const question = el("p", "question");
  const grille = el("div", "grille");
  const retour = el("p", "retour");
  const barre = el("div", "barre");
  const suivante = el("button", "bouton suivante", "Question suivante");
  const recommencer = el("button", "bouton recommencer", "Recommencer");
  grille.setAttribute("role", "group");
  retour.setAttribute("aria-live", "polite");
  suivante.type = recommencer.type = "button";
  barre.append(suivante, recommencer);
  const racine = el("main", "quiz");
  racine.append(titre, consigne, question, grille, retour, barre);
  document.body.append(racine);

  let lignes = [];
  let i = 0;
  let score = 0;
  let repondu = false;
  const reponses = () => [...grille.querySelectorAll(".reponse")];
  const melanger = (a) => {
    for (let k = a.length - 1; k > 0; k--) {
      const j = Math.floor(Math.random() * (k + 1));
      [a[k], a[j]] = [a[j], a[k]];
    }
    return a;
  };
  function lire(v) {
    titre.textContent = txt(v.titre, 200);
    consigne.textContent = txt(v.consigne, 300);
    const rows = Array.isArray(v.questions) ? v.questions.slice(0, MAX) : [];
    lignes = rows
      .map((r) => ({ q: txt(r && r.question, 500), juste: txt(r && r.juste, 200), faux: [r && r.faux1, r && r.faux2, r && r.faux3].map((x) => txt(x, 200)).filter((x) => x !== "") }))
      .filter((l) => l.q !== "" && l.juste !== "" && l.faux.length >= 1);
    depart();
  }
  function depart() {
    i = 0;
    score = 0;
    montrer();
  }
  function montrer() {
    repondu = false;
    retour.textContent = "";
    retour.className = "retour";
    suivante.hidden = true;
    grille.replaceChildren();
    const l = lignes[i];
    question.textContent = l ? l.q : "Aucune question";
    if (!l) return;
    melanger([{ t: l.juste, ok: true }, ...l.faux.map((t) => ({ t, ok: false }))]).forEach((r, k) => {
      const b = el("button", "reponse");
      b.type = "button";
      b.dataset.juste = r.ok ? "1" : "0";
      b.append(el("span", "num", String(k + 1)), el("span", "texte", r.t));
      grille.append(b);
    });
  }
  function choisir(b) {
    if (repondu || !b) return;
    repondu = true;
    const ok = b.dataset.juste === "1";
    if (ok) score += 1;
    b.classList.add(ok ? "juste" : "faux");
    b.querySelector(".num").textContent = ok ? "✓" : "✗";
    if (!ok) grille.querySelector('[data-juste="1"]').classList.add("solution");
    for (const x of reponses()) x.setAttribute("aria-disabled", "true");
    const fin = i + 1 >= lignes.length;
    retour.textContent = (ok ? "Juste" : "Faux") + (fin ? ` · ${score} sur ${lignes.length}` : "");
    retour.classList.add(ok ? "juste" : "faux");
    if (fin) rb.finDePartie({ score, total: lignes.length });
    else suivante.hidden = false;
  }
  function activer(b) {
    if (!b) return;
    if (b.classList.contains("reponse")) choisir(b);
    else if (b === suivante && repondu) {
      i += 1;
      montrer();
      reponses()[0]?.focus();
    } else if (b === recommencer) depart();
  }

  // Doigt d'abord : un toucher joue au lever ; dès qu'un second doigt se pose, toute la suite va au tableau (`geste`,
  // en coordonnées d'écran, que le zoom du tableau ne change pas) et aucun coup n'est joué.
  const doigts = new Map();
  let appui = null;
  let deux = false;
  let avant = null;
  const mesure = () => {
    const [a, b] = [...doigts.values()];
    return { cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) || 1 };
  };
  addEventListener("pointerdown", (e) => {
    document.body.dataset.pointeur = e.pointerType;
    doigts.set(e.pointerId, { x: e.screenX, y: e.screenY });
    if (doigts.size === 1 && !deux) appui = e.target instanceof Element ? e.target.closest(".reponse, .bouton") : null;
    else {
      appui = null;
      deux = true;
      avant = doigts.size === 2 ? mesure() : null;
    }
  }, true);
  addEventListener("pointermove", (e) => {
    if (!doigts.has(e.pointerId)) return;
    doigts.set(e.pointerId, { x: e.screenX, y: e.screenY });
    if (doigts.size !== 2 || avant === null) return;
    const m = mesure();
    parent.postMessage({ rb: 1, type: "geste", dx: m.cx - avant.cx, dy: m.cy - avant.cy, echelle: m.d / avant.d }, "*");
    avant = m;
  }, true);
  const lever = (e) => {
    if (!doigts.delete(e.pointerId)) return;
    avant = doigts.size === 2 ? mesure() : null;
    if (doigts.size > 0) return;
    const cible = appui;
    appui = null;
    if (deux) {
      deux = false;
      return;
    }
    if (e.type === "pointerup" && cible && cible.contains(document.elementFromPoint(e.clientX, e.clientY))) activer(cible);
  };
  addEventListener("pointerup", lever, true);
  addEventListener("pointercancel", lever, true);

  // Clavier : la main vient du tableau (`main`), chiffres 1 à 4, flèches, Entrée ou Espace ; Échap la rend (`rendre`).
  addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      parent.postMessage({ rb: 1, type: "rendre" }, "*");
      return;
    }
    const bs = reponses();
    if (/^[1-4]$/.test(e.key)) {
      e.preventDefault();
      choisir(bs[Number(e.key) - 1]);
      return;
    }
    const pas = { ArrowRight: 1, ArrowDown: 2, ArrowLeft: -1, ArrowUp: -2 }[e.key];
    if (pas !== undefined && bs.length > 0) {
      e.preventDefault();
      const k = bs.indexOf(document.activeElement);
      bs[(((k < 0 ? 0 : k + pas) % bs.length) + bs.length) % bs.length].focus();
      return;
    }
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (repondu && !suivante.hidden) return activer(suivante);
      const a = document.activeElement;
      if (a instanceof HTMLElement && (a.classList.contains("reponse") || a.classList.contains("bouton"))) activer(a);
    }
  });
  addEventListener("message", (e) => {
    if (e.source !== parent) return;
    const d = e.data;
    if (d && typeof d === "object" && d.rb === 1 && d.type === "main") (reponses()[0] || recommencer).focus();
  });
  rb.surReglages(lire);
  lire(rb.reglages);
})();
