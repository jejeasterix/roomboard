// moteur 1 — moteur commun des activités RoomBoard. Fichier livré avec l'application, lu par adresse par le tableau et
// remis à l'amorce du chapitre 9 ; jamais écrit dans le fichier du tableau. Il tient toutes les règles communes (cadre,
// retour juste ou faux, vérifier, sons, score, Recommencer, Solution, plein écran, doigts, clavier, annulation) ; un type
// d'activité n'écrit que son plateau par `rbActivite.plateau({...})`. Les textes de réglage entrent en texte seul.
(() => {
  "use strict";
  const w = window;
  const rb = w.roomboard;
  if (!rb || w.rbActivite) return;
  const hote = w.parent;
  const MAX = 12;
  const NS = "http://www.w3.org/2000/svg";
  const txt = (v, n) => (typeof v === "string" ? [...v].slice(0, n).join("") : "");
  const el = (tag, cls, texte) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (texte !== undefined) e.textContent = texte;
    return e;
  };
  // Seule une image `data:image/` entre dans le jeu (aucun réseau) ; tout autre texte ne donne aucune image.
  const image = (v, cls) => {
    if (typeof v !== "string" || !v.startsWith("data:image/")) return null;
    const im = el("img", cls);
    im.setAttribute("src", v);
    im.setAttribute("alt", "");
    im.setAttribute("draggable", "false");
    return im;
  };
  const ICONES = {
    verifier: ["M20 6 9 17l-5-5"],
    suivant: ["M5 12h14", "m12 5 7 7-7 7"],
    recommencer: ["M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8", "M3 3v5h5"],
    solution: ["M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0", "M9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0"],
    plein: ["M8 3H5a2 2 0 0 0-2 2v3", "M21 8V5a2 2 0 0 0-2-2h-3", "M3 16v3a2 2 0 0 0 2 2h3", "M16 21h3a2 2 0 0 0 2-2v-3"],
    sortie: ["M8 3v3a2 2 0 0 1-2 2H3", "M21 8h-3a2 2 0 0 1-2-2V3", "M3 16h3a2 2 0 0 1 2 2v3", "M16 21v-3a2 2 0 0 1 2-2h3"],
    son: ["M11 5 6 9H2v6h4l5 4z", "M16 9a5 5 0 0 1 0 6", "M19.4 5.6a9 9 0 0 1 0 12.8"],
    muet: ["M11 5 6 9H2v6h4l5 4z", "m22 9-6 6", "m16 9 6 6"],
    juste: ["M20 6 9 17l-5-5"],
    faux: ["M18 6 6 18", "m6 6 12 12"],
  };
  const icone = (nom) => {
    const s = document.createElementNS(NS, "svg");
    for (const [k, v] of Object.entries({ viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-width": "1.5", "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true", width: "24", height: "24" })) s.setAttribute(k, v);
    for (const d of ICONES[nom] || []) {
      const p = document.createElementNS(NS, "path");
      p.setAttribute("d", d);
      s.append(p);
    }
    return s;
  };
  const poster = (m) => hote.postMessage(m, "*");
  const actions = new WeakMap();
  let pris = false;

  // Trois sons courts et doux, synthétisés (aucun fichier, aucun réseau) : ondes sinus, volume bas, attaque et fin douces.
  const NOTES = {
    juste: [[523.25, 0, 0.16], [659.25, 0.13, 0.26]],
    faux: [[329.63, 0, 0.2], [277.18, 0.17, 0.32]],
    fin: [[523.25, 0, 0.16], [659.25, 0.16, 0.16], [783.99, 0.32, 0.4]],
  };
  let audio = null;
  let son = true;
  function jouerSon(nom, retard) {
    if (!son) return;
    try {
      const AC = w.AudioContext || w.webkitAudioContext;
      if (!AC) return;
      if (!audio) audio = new AC();
      if (audio.state === "suspended" && audio.resume) audio.resume();
      const t0 = audio.currentTime + 0.02 + (retard || 0);
      for (const [f, debut, duree] of NOTES[nom]) {
        const o = audio.createOscillator();
        const g = audio.createGain();
        o.type = "sine";
        o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t0 + debut);
        g.gain.linearRampToValueAtTime(0.12, t0 + debut + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + debut + duree);
        o.connect(g);
        g.connect(audio.destination);
        o.start(t0 + debut);
        o.stop(t0 + debut + duree + 0.05);
      }
    } catch (err) {
      /* pas de son : le jeu continue */
    }
  }

  function plateau(def) {
    if (pris || !def || typeof def.dessiner !== "function" || typeof def.elements !== "function") return;
    pris = true;

    const racine = el("main", "rb-act");
    const titre = el("h1", "rb-act-titre");
    const consigne = el("p", "rb-act-consigne");
    const zone = el("div", "rb-act-plateau");
    const retour = el("p", "rb-act-retour");
    const confirmer = el("div", "rb-act-confirmer");
    const score = el("p", "rb-act-score");
    const etat = el("div", "rb-act-etat");
    const barre = el("div", "rb-act-barre");
    zone.setAttribute("role", "group");
    retour.setAttribute("aria-live", "polite");
    score.setAttribute("role", "status");
    confirmer.hidden = true;
    const bouton = (cls, texte, act, ic) => {
      const b = el("button", cls);
      b.type = "button";
      if (typeof act === "string") b.dataset.act = act;
      else if (typeof act === "function") actions.set(b, act);
      if (ic) b.append(icone(ic));
      if (texte !== undefined) b.append(el("span", "rb-act-bouton-texte", texte));
      return b;
    };
    const barreBouton = (act, texte, ic) => bouton("rb-act-bouton", texte, act, ic);
    const bVerifier = barreBouton("verifier", "Vérifier", "verifier");
    const bSuivant = barreBouton("suivant", "Suivant", "suivant");
    const bSolution = barreBouton("solution", "Montrer la solution", "solution");
    const bRecommencer = barreBouton("recommencer", "Recommencer", "recommencer");
    const bPlein = barreBouton("plein-ecran", "Plein écran", "plein");
    const bSon = barreBouton("son", "Son", "son");
    for (const b of [bSolution, bPlein, bSon]) b.setAttribute("aria-pressed", "false");
    bSon.setAttribute("aria-pressed", "true");
    barre.append(bSolution, bRecommencer, bPlein, bSon);
    bSon.setAttribute("aria-label", "Son");
    // « Vérifier » et « Suivant » suivent le retour (« Juste » puis « Suivant ») : la barre du bas garde les réglages.
    etat.append(retour, confirmer, score, bVerifier, bSuivant);
    racine.append(titre, consigne, zone, etat, barre);
    document.body.append(racine);

    let base = [];
    let elements = [];
    let i = 0;
    let points = 0;
    let repondu = false;
    let fini = false;
    let choix = null;
    let coups = [];
    let montreSolution = false;
    let plein = false;
    let attente = false;
    let verifier = false;
    let melange = true;
    let deux = false;
    let revus = new Set();
    // Éléments déjà comptés : un élément du paquet de départ donne un point au plus, quel que soit le chemin (réponse,
    // rangement, retour par Précédent ou balayage) ; le score ne dépasse donc jamais le total.
    let comptes = new Set();

    const cibles = () => [...zone.querySelectorAll("button, [tabindex='0']")].filter((b) => b.getAttribute("aria-disabled") !== "true" && !b.closest("[hidden]"));
    const dernier = () => i + 1 >= elements.length;

    // Compte un point pour l'élément courant s'il n'est pas déjà compté ; vrai si le point est donné.
    const compter = () => {
      const e = elements[i];
      if (comptes.has(e)) return false;
      comptes.add(e);
      points += 1;
      return true;
    };
    const decompter = (e) => {
      comptes.delete(e);
      points -= 1;
    };

    const jeu = {
      el,
      // Aides communes des plateaux : texte coupé à n caractères, image `data:image/` seulement (sinon null).
      texte: txt,
      image,
      // Vrai si `v` est un texte qui n'est pas vide (espaces compris) ; dessin d'une marque du moteur (24 px, trait 1,5).
      plein: (v) => typeof v === "string" && v.trim() !== "",
      icone,
      bouton: (cls, texte, act) => bouton(cls, texte, act),
      melanger(a) {
        for (let k = a.length - 1; k > 0; k--) {
          const j = Math.floor(Math.random() * (k + 1));
          [a[k], a[j]] = [a[j], a[k]];
        }
        return a;
      },
      repondre(cible, ok, bonne) {
        if (repondu || fini) return;
        if (!verifier) return verdict(cible, ok, bonne);
        const avant = choix;
        if (avant) avant.cible.classList.remove("rb-act-choisi");
        choix = { cible, ok, bonne };
        cible.classList.add("rb-act-choisi");
        bVerifier.disabled = false;
        coups.push(() => {
          cible.classList.remove("rb-act-choisi");
          choix = avant;
          if (avant) avant.cible.classList.add("rb-act-choisi");
          bVerifier.disabled = !choix;
        });
      },
      juste: (cible) => verdict(cible, true),
      faux: (cible, bonne) => verdict(cible, false, bonne),
      coup: (annuler) => {
        if (typeof annuler === "function") coups.push(annuler);
      },
      suivant() {
        if (fini || elements.length === 0) return;
        if (dernier()) fin();
        else {
          i += 1;
          afficher();
        }
      },
      // Ranger la carte courante sans retour juste ou faux (cartes) : `ok` compte un point si elle est sue du premier
      // coup et pas encore comptée ; `remettre` la glisse en fin de paquet (le score se compte sur le paquet de départ).
      passer(ok, remettre) {
        if (fini || repondu || elements.length === 0) return;
        const e = elements[i];
        if (ok && !revus.has(e)) compter();
        if (!ok) revus.add(e);
        if (remettre) elements.push(e);
        if (dernier()) fin();
        else {
          i += 1;
          afficher();
        }
      },
      precedent() {
        if (fini || i === 0) return;
        i -= 1;
        afficher();
      },
      fin,
      estRepondu: () => repondu,
      deuxDoigts: () => deux,
      position: () => ({ i, n: elements.length }),
      focusPremier() {
        (cibles()[0] || bRecommencer).focus();
      },
    };

    function majBarre() {
      const e = elements[i];
      bVerifier.hidden = !verifier || !e;
      bVerifier.disabled = !choix;
      bSolution.hidden = typeof def.solution !== "function" || !e;
      bSuivant.hidden = true;
      bSolution.querySelector(".rb-act-bouton-texte").textContent = "Montrer la solution";
      bSolution.setAttribute("aria-pressed", "false");
    }

    function afficher() {
      repondu = false;
      choix = null;
      coups = [];
      montreSolution = false;
      fermerConfirmation();
      retour.textContent = "";
      retour.className = "rb-act-retour";
      zone.replaceChildren();
      const e = elements[i];
      majBarre();
      if (e === undefined) {
        zone.append(el("p", "rb-act-vide", "Rien à jouer pour l'instant."));
        return;
      }
      def.dessiner(e, zone, jeu);
    }

    function commencer() {
      elements = base.slice();
      revus = new Set();
      comptes = new Set();
      if (melange) jeu.melanger(elements);
      i = 0;
      points = 0;
      fini = false;
      score.textContent = "";
      racine.classList.remove("rb-act-fini");
      afficher();
    }

    function lire(v) {
      const r = v && typeof v === "object" ? v : {};
      titre.textContent = txt(r.titre, 200);
      consigne.textContent = txt(r.consigne, 300);
      verifier = r.verifier === "au-bouton";
      melange = Number(r.melanger === undefined ? 1 : r.melanger) === 1;
      son = Number(r.son === undefined ? 1 : r.son) === 1;
      majSon();
      let liste = [];
      try {
        liste = def.elements(r, jeu);
      } catch (err) {
        liste = [];
      }
      base = Array.isArray(liste) ? liste.slice(0, MAX) : [];
      commencer();
    }

    function verdict(cible, ok, bonne) {
      if (repondu || fini) return;
      repondu = true;
      choix = null;
      const e = elements[i];
      const compte = ok && compter();
      // Marque Lucide check ou x, trait 1,5, comme les icônes de la barre (SVG créé en DOM sûr).
      const marque = icone(ok ? "juste" : "faux");
      marque.setAttribute("class", "rb-act-marque");
      const verrous = [];
      if (cible) {
        cible.classList.remove("rb-act-choisi");
        cible.classList.add(ok ? "rb-act-juste" : "rb-act-faux");
        cible.prepend(marque);
      }
      const ajout = !ok && bonne && bonne !== cible && !bonne.classList.contains("rb-act-solution");
      // La bonne réponse révélée porte la coche (SVG Lucide) en plus de la bordure verte.
      const coche = ajout ? icone("juste") : null;
      if (coche) {
        coche.setAttribute("class", "rb-act-marque");
        bonne.classList.add("rb-act-solution");
        bonne.prepend(coche);
      }
      for (const b of zone.querySelectorAll("button")) {
        if (b.getAttribute("aria-disabled") !== "true") {
          b.setAttribute("aria-disabled", "true");
          verrous.push(b);
        }
      }
      retour.textContent = ok ? "Juste" : "Faux";
      retour.classList.add(ok ? "rb-act-retour-juste" : "rb-act-retour-faux");
      bVerifier.disabled = true;
      jouerSon(ok ? "juste" : "faux");
      let suite = null;
      coups.push(() => {
        repondu = false;
        if (typeof suite === "function") suite();
        if (compte) decompter(e);
        if (cible) cible.classList.remove("rb-act-juste", "rb-act-faux");
        marque.remove();
        if (coche) coche.remove();
        if (ajout && !montreSolution) bonne.classList.remove("rb-act-solution");
        for (const b of verrous) b.removeAttribute("aria-disabled");
        retour.textContent = "";
        retour.className = "rb-act-retour";
        bSuivant.hidden = true;
      });
      // `repondu` peut rendre une fonction qui défait son ajout (explication) : elle suit l'annulation de la réponse.
      if (typeof def.repondu === "function") suite = def.repondu(elements[i], zone, ok);
      if (dernier()) fin();
      else if (def.suivantAuto) setTimeout(() => jeu.suivant(), 900);
      else bSuivant.hidden = false;
    }

    function fin() {
      if (fini || elements.length === 0) return;
      fini = true;
      coups = [];
      bSuivant.hidden = true;
      racine.classList.add("rb-act-fini");
      score.textContent = `${points} sur ${base.length}`;
      jouerSon("fin", repondu ? 0.45 : 0);
      rb.finDePartie({ score: points, total: base.length });
    }

    function annuler() {
      const f = coups.pop();
      if (f) f();
    }

    function fermerConfirmation() {
      attente = false;
      confirmer.hidden = true;
      confirmer.replaceChildren();
    }
    function recommencer() {
      if (fini || !(points > 0 || i > 0 || repondu)) return commencer();
      attente = true;
      confirmer.replaceChildren(el("span", "rb-act-confirmer-texte", "Tout recommencer ?"), barreBouton("confirmer", "Oui, recommencer"), barreBouton("annuler", "Non"));
      confirmer.hidden = false;
      confirmer.querySelector("button").focus();
    }

    function majSon() {
      bSon.setAttribute("aria-pressed", String(son));
      bSon.replaceChildren(icone(son ? "son" : "muet"), el("span", "rb-act-bouton-texte", son ? "Son" : "Son coupé"));
    }
    function majPlein() {
      racine.classList.toggle("rb-act-plein", plein);
      bPlein.setAttribute("aria-pressed", String(plein));
      bPlein.replaceChildren(icone(plein ? "sortie" : "plein"), el("span", "rb-act-bouton-texte", plein ? "Quitter le plein écran" : "Plein écran"));
      // En plein écran, la sortie est le bouton du tableau, hors du cadre et toujours là (Échap aussi) : pas de doublon.
      if (plein && document.activeElement === bPlein) (zone.querySelector("button") || bSon).focus();
      bPlein.hidden = plein;
    }

    function activer(b) {
      if (!b || b.disabled || b.getAttribute("aria-disabled") === "true") return;
      const fn = actions.get(b);
      if (fn) return fn(jeu, b);
      switch (b.dataset.act) {
        case "verifier":
          if (choix && !repondu) verdict(choix.cible, choix.ok, choix.bonne);
          break;
        case "suivant":
          if (repondu) jeu.suivant();
          if (!fini) jeu.focusPremier();
          break;
        case "recommencer":
          recommencer();
          break;
        case "confirmer":
          commencer();
          jeu.focusPremier();
          break;
        case "annuler":
          fermerConfirmation();
          bRecommencer.focus();
          break;
        case "solution":
          if (!elements[i]) break;
          montreSolution = !montreSolution;
          def.solution(elements[i], zone, montreSolution);
          bSolution.querySelector(".rb-act-bouton-texte").textContent = montreSolution ? "Cacher la solution" : "Montrer la solution";
          bSolution.setAttribute("aria-pressed", String(montreSolution));
          break;
        case "plein-ecran":
          plein = !plein;
          majPlein();
          poster({ rb: 1, type: "plein-ecran", oui: plein });
          break;
        case "son":
          son = !son;
          majSon();
          break;
        default:
      }
    }

    // Doigt d'abord : un toucher joue au lever ; dès qu'un second doigt se pose, toute la suite va au tableau (`geste`,
    // en coordonnées d'écran, que le zoom du tableau ne change pas) et aucun coup n'est joué.
    const doigts = new Map();
    let appui = null;
    let depart = null;
    let avant = null;
    let tPointeur = 0;
    // Un doigt qui glisse vers le haut ou le bas fait défiler le plateau (le cadre garde `touch-action: none`, pour que les deux
    // doigts et le balayage restent au moteur) ; le glisser n'active alors aucun bouton.
    let defile = false;
    const mesure = () => {
      const [a, b] = [...doigts.values()];
      return { cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) || 1 };
    };
    w.addEventListener("pointerdown", (e) => {
      tPointeur = Date.now();
      doigts.set(e.pointerId, { x: e.screenX, y: e.screenY, cy: e.clientY });
      if (doigts.size === 1 && !deux) {
        defile = false;
        appui = e.target instanceof Element ? e.target.closest("button") : null;
        depart = { x: e.screenX, y: e.screenY };
      }
      else {
        appui = null;
        depart = null;
        deux = true;
        avant = doigts.size === 2 ? mesure() : null;
      }
    }, true);
    w.addEventListener("pointermove", (e) => {
      const prec = doigts.get(e.pointerId);
      if (!prec) return;
      doigts.set(e.pointerId, { x: e.screenX, y: e.screenY, cy: e.clientY });
      if (doigts.size === 1 && depart && e.pointerType !== "mouse" && zone.scrollHeight > zone.clientHeight + 1) {
        const vert = Math.abs(e.screenY - depart.y);
        if (defile || (vert >= 10 && vert > 1.5 * Math.abs(e.screenX - depart.x))) {
          defile = true;
          appui = null;
          zone.scrollTop -= e.clientY - prec.cy;
        }
      }
      if (doigts.size !== 2 || avant === null) return;
      const m = mesure();
      // Le pont refuse un geste hors bornes : on écrête avant d'envoyer (±500 points, échelle de 0,5 à 2).
      const borne = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
      poster({ rb: 1, type: "geste", dx: borne(m.cx - avant.cx, -500, 500), dy: borne(m.cy - avant.cy, -500, 500), echelle: borne(m.d / avant.d, 0.5, 2) });
      avant = m;
    }, true);
    const lever = (e) => {
      if (!doigts.delete(e.pointerId)) return;
      tPointeur = Date.now();
      avant = doigts.size === 2 ? mesure() : null;
      if (doigts.size > 0) return;
      const cible = appui;
      appui = null;
      if (deux) {
        deux = false;
        return;
      }
      const d0 = depart;
      depart = null;
      if (defile) {
        defile = false;
        return;
      }
      // Balayage d'un doigt (un plateau qui le déclare : `balayer`) : horizontal, franc, il n'active rien.
      if (e.type === "pointerup" && d0 && !attente && typeof def.balayer === "function") {
        const dx = e.screenX - d0.x;
        const dy = e.screenY - d0.y;
        if (Math.abs(dx) >= 60 && Math.abs(dx) > 1.5 * Math.abs(dy)) {
          def.balayer(jeu, dx < 0 ? "gauche" : "droite");
          return;
        }
      }
      if (e.type !== "pointerup" || !cible) return;
      const sous = typeof document.elementFromPoint === "function" ? document.elementFromPoint(e.clientX, e.clientY) : null;
      if (sous && cible.contains(sous)) activer(cible);
    };
    w.addEventListener("pointerup", lever, true);
    w.addEventListener("pointercancel", lever, true);
    // Clic sans pointeur (lecteur d'écran, commande vocale) : même effet ; celui qui suit un toucher est déjà joué.
    w.addEventListener("click", (e) => {
      if (Date.now() - tPointeur < 800) return;
      const b = e.target instanceof Element ? e.target.closest("button") : null;
      if (b && racine.contains(b)) activer(b);
    }, true);

    // Clavier : la main vient du tableau (`main`) ; Échap la rend (`rendre`), ou sort du plein écran.
    w.addEventListener("keydown", (e) => {
      const k = e.key;
      if (k === "Escape") {
        e.preventDefault();
        if (attente) {
          fermerConfirmation();
          bRecommencer.focus();
        } else if (plein) {
          plein = false;
          majPlein();
          poster({ rb: 1, type: "plein-ecran", oui: false });
        } else poster({ rb: 1, type: "rendre" });
        return;
      }
      if ((e.ctrlKey || e.metaKey) && !e.altKey && (k === "z" || k === "Z")) {
        e.preventDefault();
        annuler();
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const pas = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[k];
      // Focus sur un bouton du jeu : Espace, Entrée, ↑ et ↓ suivent la règle commune, jamais une touche du plateau.
      // ← et → restent au plateau qui les définit (Cartes : carte suivante ou précédente, § 4) ; sinon, règle commune.
      const a0 = document.activeElement;
      const surBouton = !!(a0 && a0.closest && racine.contains(a0) && a0.closest("button"));
      const commune = surBouton && (k === "ArrowUp" || k === "ArrowDown" || k === "Enter" || k === " ");
      const t = def.touches && typeof def.touches === "object" ? def.touches : null;
      const h = t && (Object.hasOwn(t, k) ? t[k] : Object.hasOwn(t, k.toLowerCase()) ? t[k.toLowerCase()] : null);
      if (typeof h === "function" && !attente && !commune) {
        e.preventDefault();
        h(jeu, e);
        return;
      }
      if (k === "r" || k === "R") {
        e.preventDefault();
        recommencer();
        return;
      }
      if (pas !== undefined) {
        const cs = cibles();
        if (cs.length === 0) return;
        e.preventDefault();
        const k0 = cs.indexOf(document.activeElement);
        cs[k0 < 0 ? (pas > 0 ? 0 : cs.length - 1) : (k0 + pas + cs.length) % cs.length].focus();
        return;
      }
      if (k === "Enter" || k === " ") {
        e.preventDefault();
        const a = document.activeElement;
        const b = a && a.closest ? a.closest("button") : null;
        if (choix && b === choix.cible) activer(bVerifier);
        else if (b && b.dataset.act) activer(b);
        else if (repondu && !bSuivant.hidden && k === "Enter") activer(bSuivant);
        else if (b) activer(b);
      }
    });

    w.addEventListener("message", (e) => {
      if (e.source !== hote) return;
      const d = e.data;
      if (!d || typeof d !== "object" || d.rb !== 1) return;
      if (d.type === "main") jeu.focusPremier();
      else if (d.type === "plein-ecran" && typeof d.oui === "boolean") {
        plein = d.oui;
        majPlein();
      }
    });

    majPlein();
    rb.surReglages(lire);
    lire(rb.reglages);
  }

  Object.defineProperty(w, "rbActivite", { value: Object.freeze({ plateau }), writable: false, configurable: false });
})();
