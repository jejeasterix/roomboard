#!/usr/bin/env node
// OR91 : charge d'une page de 1 500 traits. Le travail d'un relâché, d'un cran de zoom et d'un glisser ne relit plus la page :
// on compte les appels au cœur (module Wasm), pas des durées, donc la charge de la machine ne change rien au verdict.
// S1 : relâcher un trait relit au plus quelques éléments (avant : 2 lectures par trait de la page et 30 listes d'ids).
// S2 : zoomer relit chaque élément au plus une fois pour tout le geste (avant : à chaque cran, deux fois).
// S3 : pixels : traits écrits l'un après l'autre = même scène peinte en entier.
// OS11 — S4 : l'appui de la Sélection ne lit que l'élément touché ; S5 : survoler avec la Flèche, loin de toute cible, ne repeint rien ;
// S6 : loupe ouverte, un trait écrit ailleurs ne fait repeindre que ce qui est sous le disque ; S7 : aucune lecture de mise en page
// par trait relâché.
// Options : --dist <dossier> (un build d'avant doit sortir en 1). Code : 0 OK, 1 échec, 2 outil absent.
import { resolve } from "node:path";
import { DIST, dropFile, empreinteScene, foldOptions, frames, item, loadPlaywright, ROOT, serve, stageBox } from "./commun.mjs";
import { tableauTraits } from "./fabriques/traits.mjs";

const N = 1500;
const LETTRES = 6;
const CRANS = 10;
const at = process.argv.indexOf("--dist");
const dist = at > 0 ? resolve(process.argv[at + 1]) : DIST;

/** Compte les appels à chaque export du module Wasm. */
function compteur() {
  const appels = (window.__appels = new Map());
  const envelopper = (ex) =>
    Object.fromEntries(Object.entries(ex).map(([k, v]) => [k, typeof v !== "function" ? v : function (...a) {
      appels.set(k, (appels.get(k) ?? 0) + 1);
      return v.apply(this, a);
    }]));
  const rendre = (r) => (r?.instance ? { instance: { exports: envelopper(r.instance.exports) }, module: r.module } : r);
  for (const nom of ["instantiateStreaming", "instantiate"]) {
    const f = WebAssembly[nom];
    WebAssembly[nom] = (...a) => f.apply(WebAssembly, a).then((r) => (r instanceof WebAssembly.Instance ? { exports: envelopper(r.exports) } : rendre(r)));
  }
}

/** Compte les remplissages de la scène et des autres toiles montrées (loupe), et les lectures de mise en page. */
function peintures() {
  const n = (window.__peint = { scene: 0, loupe: 0, rects: 0 });
  const fill = CanvasRenderingContext2D.prototype.fill;
  CanvasRenderingContext2D.prototype.fill = function (...a) {
    if (this.canvas.id === "scene") n.scene++;
    else if (this.canvas.classList?.contains("rb-cover-loupe-canvas")) n.loupe++;
    return fill.apply(this, a);
  };
  const rect = Element.prototype.getBoundingClientRect;
  Element.prototype.getBoundingClientRect = function () {
    n.rects++;
    return rect.call(this);
  };
}

let echecs = 0;
const check = (ok, texte) => {
  console.log(`${ok ? "ok" : "ECHEC"} — ${texte}`);
  if (!ok) echecs++;
};

const pw = await loadPlaywright();
if (!pw) {
  console.log("or91-releve-charge : playwright absent");
  process.exit(2);
}
const tableau = tableauTraits(N, ROOT);
const server = await serve({ dist });
const browser = await pw.chromium.launch({ args: ["--no-sandbox"] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const erreurs = [];
  page.on("pageerror", (e) => erreurs.push(String(e)));
  await page.addInitScript(compteur);
  await page.addInitScript(peintures);
  await foldOptions(page);
  await page.goto(`http://127.0.0.1:${server.address().port}/?fichiers=repli`);
  await page.waitForSelector('#stage[data-ready="1"]', { timeout: 60000 });
  await dropFile(page, "#stage", "charge.roomboard", tableau, "");
  await page.waitForFunction((n) => Number(document.querySelector("#stage")?.getAttribute("data-elements")) === n, N, { timeout: 60000 });
  await page.click(item("pen"));
  await frames(page);
  await page.waitForTimeout(500);
  const box = await stageBox(page);
  const releve = async (geste) => {
    await page.evaluate(() => window.__appels.clear());
    await geste();
    await frames(page);
    return page.evaluate(() => Object.fromEntries(window.__appels));
  };
  /** Lectures dont le nombre ou la taille suit la page : vues d'éléments et listes d'ids. */
  const lectures = (a, motif) => Object.entries(a).filter(([k]) => motif.test(k)).reduce((s, [, n]) => s + n, 0);
  const empreinte = () => page.evaluate(empreinteScene);

  const ecrits = await releve(async () => {
    for (let i = 0; i < LETTRES; i++) {
      const [x, y] = [box.x + box.width * 0.3 + i * 60, box.y + box.height * 0.8];
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + 40, y + 12, { steps: 4 });
      await page.mouse.up();
      await frames(page);
    }
  });
  const vues = lectures(ecrits, /^document_element$/) / LETTRES;
  const listes = lectures(ecrits, /^document_element_ids/) / LETTRES;
  // Le compteur est posé et les traits sont écrits : des plafonds seuls seraient verts sans rien mesurer.
  const poses = await page.evaluate(() => Number(document.querySelector("#stage")?.getAttribute("data-elements")));
  check(poses === N + LETTRES, `S1 : ${LETTRES} traits écrits (${poses} éléments)`);
  check(vues > 0 && listes > 0, "S1 : le compteur voit les lectures du cœur");
  check(vues <= 20, `S1 : ${vues} lecture(s) d'élément par relâché (20 au plus, page de ${N} traits)`);
  check(listes <= 12, `S1 : ${listes} liste(s) d'ids par relâché (12 au plus)`);

  // Sélection, tout choisir, Échap : deux scènes entières, la dernière sans habillage, à la même vue.
  const unParUn = await empreinte();
  await page.click(item("select"));
  await page.keyboard.press("Control+a");
  await frames(page);
  await page.keyboard.press("Escape");
  await frames(page);
  check(unParUn === (await empreinte()), "S3 : traits peints un par un = scène entière, au pixel près");
  await page.click(item("pen"));

  const vue = () => page.evaluate(() => document.querySelector("#stage")?.getAttribute("data-camera"));
  const depart = await vue();
  let agrandie = depart;
  const zoom = await releve(async () => {
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.keyboard.down("Control");
    for (let i = 0; i < CRANS; i++) {
      await page.mouse.wheel(0, i < CRANS / 2 ? -100 : 100);
      await frames(page);
      if (i === CRANS / 2 - 1) agrandie = await vue();
    }
    await page.keyboard.up("Control");
  });
  const total = lectures(zoom, /^document_element$/);
  check(agrandie !== depart, `S2 : la vue a bougé (${depart} → ${agrandie})`);
  check(total <= N + 100, `S2 : ${total} lectures d'élément pour ${CRANS} crans de zoom (${N + 100} au plus)`);

  const peint = async (geste) => {
    await page.evaluate(() => Object.assign(window.__peint, { scene: 0, loupe: 0, rects: 0 }));
    await geste();
    await frames(page);
    await frames(page);
    return page.evaluate(() => ({ ...window.__peint }));
  };
  const tracer = async (x, y) => {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 40, y + 12, { steps: 4 });
    await page.mouse.up();
    await frames(page);
  };
  const [libreX, libreY] = [box.x + box.width * 0.3, box.y + box.height * 0.72];
  await page.click(item("select"));
  await frames(page);
  const appui = await releve(() => page.mouse.click(box.x + box.width * 0.3 + 20, box.y + box.height * 0.8 + 6));
  const choisis = await page.evaluate(() => Number(document.querySelector("#stage")?.getAttribute("data-selection")));
  const versions = lectures(appui, /^document_version$/);
  check(choisis === 1, `S4 : l'appui choisit un trait (${choisis})`);
  check(lectures(appui, /^document_hit_test$/) === 1, "S4 : une seule collision");
  // Chaque vue gardée lue coûte une lecture de version : la scène repeinte (poignées) en fait une par trait, l'appui presque aucune.
  check(versions <= 2 * N + 400, `S4 : ${versions} lectures de version à l'appui, scène comprise (${2 * N + 400} au plus)`);
  await page.keyboard.press("Escape");

  await page.click(item("arrow"));
  await page.mouse.move(libreX, libreY);
  await frames(page);
  const survol = await peint(async () => {
    for (let i = 0; i < 12; i++) {
      await page.mouse.move(libreX + i * 10, libreY);
      await frames(page);
    }
  });
  check(survol.scene === 0, `S5 : ${survol.scene} remplissage(s) de la scène pour 12 pas de survol (aucun)`);

  await page.click(item("pen"));
  await frames(page);
  const ecrire = await peint(async () => {
    for (let i = 0; i < 4; i++) await tracer(libreX + i * 60, libreY);
  });
  check(ecrire.scene === 4, `S7 : quatre traits, chacun peint seul (${ecrire.scene} remplissages)`);
  check(ecrire.rects <= 4 * 20, `S7 : ${ecrire.rects} lecture(s) de mise en page pour quatre traits (80 au plus)`);

  await page.keyboard.press("Alt+l");
  await page.waitForSelector("[data-cover-loupe]");
  await frames(page);
  const loupe = await peint(async () => {
    for (let i = 0; i < 4; i++) await tracer(libreX + i * 60, libreY + 100);
  });
  check(loupe.scene === 4 && loupe.loupe < N, `S6 : loupe ouverte, quatre traits : ${loupe.loupe} remplissage(s) dans la loupe (moins de ${N})`);
  check(erreurs.length === 0, `aucune erreur de page${erreurs.length > 0 ? ` : ${erreurs[0]}` : ""}`);
} finally {
  await browser.close();
  server.close();
}
console.log(echecs === 0 ? "or91-releve-charge-navigateur : OK" : `or91-releve-charge-navigateur : ${echecs} échec(s)`);
process.exit(echecs === 0 ? 0 : 1);
