#!/usr/bin/env node
// OT74 : taille de la barre d'outils au curseur, dans le profil. Application construite, Chromium sans tête.
// S1 glisser, enregistrer, recharger, exporter, importer ; S2 sans réglage, « Rétablir les barres » ; S3 quatre écrans, quatre
// tailles, neuf places, quatre outils : barre entière, boutons atteignables, page dégagée ; S4 doigt, clavier, nom lu, curseur atteignable.
// S6 (OT85) : barre à gauche ou à droite, posée par le profil ou lâchée au bord, sans taille choisie, trois tailles de boutons, panneau d'options replié et ouvert.
// S5 restes d'OT37 : menu dans une fenêtre basse, « √ » barre repliée.
// `--dist <build>` : autre construction (celle de main échoue). `--captures <dossier>` : images. `--seul S3` : un scénario.
// Code : 0 réussi, 1 échec, 2 outil absent.
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { clashes, Echec, frames, islandBoxes, item, loadPlaywright, serve } from "./commun.mjs";
import { newPage } from "./gestes.mjs";

const option = (nom) => (process.argv.includes(nom) ? process.argv[process.argv.indexOf(nom) + 1] : undefined);
const captures = option("--captures");
const seul = option("--seul");
if (captures !== undefined) mkdirSync(captures, { recursive: true });
const pw = await loadPlaywright();
if (!pw) { console.error("Playwright absent (cache npx)"); process.exit(2); }
const dist = option("--dist");
const server = await serve(dist === undefined ? {} : { dist });
const base = `http://127.0.0.1:${server.address().port}`;
const tmp = mkdtempSync(join(tmpdir(), "roomboard-ot74-"));
const browser = await pw.chromium.launch({ args: ["--no-sandbox"] });
let failed = false;
const suite = [];
const scenario = (name, size, run) => suite.push({ name, size, run });
async function jouer({ name, size, run }) {
  const s = await newPage(browser, base, { size, fresh: true });
  s.page.setDefaultTimeout(15000);
  const log = [];
  s.ok = (cond, msg) => { if (!cond) throw new Echec(`échec — ${msg}`); log.push(`ok — ${msg}`); };
  s.photo = async (nom) => { if (captures !== undefined) await s.page.screenshot({ path: join(captures, `${nom}.png`) }); };
  try {
    await s.page.waitForTimeout(400); // îlots mesurés et posés
    await run(s);
    s.ok(s.errors.length === 0, `${name} : aucune erreur dans la page${s.errors.length ? ` (${s.errors.join(" | ")})` : ""}`);
  } catch (e) {
    failed = true;
    log.push(`${name} : ${e instanceof Echec ? e.message : e.message.split("\n").slice(0, 2).join(" ")}`);
    await s.photo(`echec-${name.replace(/[^\w]+/g, "-")}`);
  } finally {
    await s.ctx.close();
  }
  console.log(log.join("\n"));
}

const OUTILS = '[data-island="outils"]';
const CURSEUR = 'input[data-edit="toolbar-px"]';
const calme = async (page, ms = 200) => { await frames(page); await page.waitForTimeout(ms); };
const clic = async (page, sel) => { await page.click(sel); await calme(page); };
const editeur = async (page) => {
  if ((await page.locator("[data-profile-editor]").count()) > 0) return;
  const direct = page.locator(item("profiles")).first();
  if (!(await direct.isVisible())) await page.click("[data-menu-toggle]");
  await page.locator(item("profiles")).first().evaluate((b) => b.click()); // une barre déplacée peut couvrir ce bouton
  await clic(page, '[data-profile-cmd="edit"]');
};
const enregistre = (page) => clic(page, 'button[data-edit="save"]');
/** Taille réglée au curseur, profil enregistré. */
const regle = async (page, px) => { await editeur(page); await page.fill(CURSEUR, String(px)); await enregistre(page); };
const tailles = (page) => page.evaluate(() => {
  const cote = (s) => { const e = document.querySelector(s); if (e === null) return null; const r = e.getBoundingClientRect(); return [r.width, r.height]; };
  const barre = '[data-island="outils"] [data-item="pen"]';
  return {
    outil: cote(barre), icone: cote(`${barre} .rb-icon`), rangee: cote('[data-island-context] [data-row-width]'), couleur: cote("[data-island-context] [data-preset] .rb-swatch"),
    chevron: cote('[data-island="outils"] > [data-island-collapse] .rb-icon'), menu: cote("[data-menu-toggle]"), annuler: cote('[data-item="undo"]'),
    texte: Number.parseFloat(getComputedStyle(document.querySelector("#pages") ?? document.body).fontSize), px: document.querySelector('[data-island="outils"]').getAttribute("data-bar-px"),
  };
});
/** Tout ce qui se voit de la barre et de sa rangée, bouton par bouton : hors de l'écran, sous autre chose, ou trop petit. */
const defauts = (page) => page.evaluate(() => {
  const w = innerWidth, h = innerHeight, out = [];
  const barre = document.querySelector('[data-island="outils"]');
  const boites = [barre, barre.querySelector("[data-island-context]")].filter((e) => e !== null && e.getBoundingClientRect().height > 0);
  for (const e of boites) {
    const r = e.getBoundingClientRect();
    if (r.left < 0 || r.top < 0 || r.right > w || r.bottom > h) out.push(`${e.dataset.island ?? "rangée"} hors de l'écran (${[r.left, r.top, r.right, r.bottom].map(Math.round)})`);
  }
  for (const b of barre.querySelectorAll("button")) {
    const r = b.getBoundingClientRect();
    if (r.width === 0) continue;
    const nom = b.getAttribute("aria-label");
    const touche = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    if (touche === null || !b.contains(touche)) out.push(`« ${nom} » hors d'atteinte`);
    if (!b.hasAttribute("data-island-grip") && (r.width < 44 || r.height < 44)) out.push(`« ${nom} » : ${r.width} × ${r.height}`);
  }
  return out;
});
/** Cadre blanc de la page, px de la fenêtre, lu sur la toile (sous les barres) ; null : aucun blanc. */
const cadre = (page) => page.evaluate(() => {
  const c = [...document.querySelectorAll("#scene")].find((x) => x.getBoundingClientRect().width > 0);
  const r = c.getBoundingClientRect(), k = c.width / r.width;
  const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
  let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
  for (let y = 0; y < c.height; y += 2) for (let x = 0; x < c.width; x += 2) {
    const i = (y * c.width + x) * 4;
    if (d[i] === 255 && d[i + 1] === 255 && d[i + 2] === 255) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  }
  return x1 < 0 ? null : { x0: r.left + x0 / k, y0: r.top + y0 / k, x1: r.left + x1 / k, y1: r.top + y1 / k };
});
const surLaPage = (page, q) => page.evaluate((p) => [...document.querySelectorAll(".rb-island, [data-island-context]")].flatMap((e) => {
  const r = e.getBoundingClientRect();
  return r.width > 0 && r.left < p.x1 - 2 && r.right > p.x0 + 2 && r.top < p.y1 - 2 && r.bottom > p.y0 + 2 ? [e.dataset.island ?? e.className] : [];
}), q);

scenario("S1", { width: 1280, height: 800 }, async ({ page, ok, photo }) => {
  const avant = await tailles(page);
  await editeur(page);
  await photo("editeur-1280x800");
  await page.locator(CURSEUR).scrollIntoViewIfNeeded();
  const r = await page.locator(CURSEUR).boundingBox();
  const y = r.y + r.height / 2;
  await page.mouse.move(r.x + 14, y);
  await page.mouse.down();
  const vues = [];
  for (const part of [0.35, 0.6, 1]) { await page.mouse.move(r.x + r.width * part, y, { steps: 4 }); await calme(page); vues.push((await tailles(page)).outil[0]); }
  ok(vues[0] < vues[1] && vues[1] < vues[2] && vues[2] === 96, `S1 : la barre grandit pendant le glisser (${vues.join(", ")} px)`);
  await photo("editeur-96-1280x800");
  await page.mouse.up();
  ok((await page.textContent("[data-toolbar-percent]")) === "200 %", "S1 : 200 % écrit à côté du curseur");
  await enregistre(page);
  const t = await tailles(page);
  ok(t.icone[0] === 48 && t.chevron[0] === 48 && t.rangee[0] === 96 && t.couleur[0] - 2 === 48, "S1 : icônes, chevron, rangée des couleurs et des épaisseurs suivent");
  ok(Math.abs(t.texte - 2 * avant.texte) < 0.1, `S1 : le texte aussi (${avant.texte} puis ${t.texte} px)`);
  ok(String(t.menu) === String(avant.menu) && String(t.annuler) === String(avant.annuler), "S1 : les autres barres ne changent pas");
  await page.reload();
  await page.waitForSelector('#stage[data-ready="1"]');
  await calme(page, 500);
  ok((await tailles(page)).outil[0] === 96, "S1 : rechargé : 96 px");
  await editeur(page);
  const d = page.waitForEvent("download");
  await page.click('button[data-edit="export"]');
  const f = join(tmp, "ot74.rbprofile");
  await (await d).saveAs(f);
  ok(JSON.parse(readFileSync(f, "utf8")).interface.toolbarPx === 96, "S1 : le profil exporté porte la taille");
  await page.click('button[data-edit="reset-bars"]');
  await enregistre(page);
  ok((await tailles(page)).px === null, "S2 : « Rétablir les barres » retire le réglage");
  ok(JSON.stringify(await tailles(page)) === JSON.stringify(avant), "S2 : la barre est comme avant");
  await editeur(page);
  const choix = page.waitForEvent("filechooser");
  await page.click('button[data-edit="import"]');
  await (await choix).setFiles(f);
  await calme(page, 600);
  if ((await page.locator("[data-profile-editor]").count()) > 0) await page.click('button[data-edit="close"]');
  await calme(page);
  ok((await tailles(page)).outil[0] === 96, "S1 : réimporté : 96 px");
});

scenario("S2 mesures égales", { width: 1920, height: 1080 }, async ({ page, ok }) => {
  const lire = () => page.evaluate(() => [...document.querySelectorAll('[data-island="outils"], [data-island="outils"] button, [data-island="outils"] .rb-icon')].map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].join(); }).join("|"));
  const avant = await lire();
  const page0 = await cadre(page);
  await regle(page, 48);
  ok((await lire()) === avant && JSON.stringify(await cadre(page)) === JSON.stringify(page0), "S2 : à 100 %, chaque bouton et la page sont à la même place que « Moyens »");
});

/** Barre, rangée et page à la taille montrée, pour un outil. */
const controle = async ({ page, ok }, quoi, [w, h], { ilots = true, panneau = false } = {}) => {
  const d = await defauts(page);
  ok(d.length === 0, `${quoi} : barre et rangée entières, chaque bouton atteignable${d.length ? ` (${d.join(" ; ")})` : ""}`);
  if (!ilots) return;
  const caches = await page.evaluate(() => [...document.querySelectorAll(".rb-island button")].flatMap((b) => {
    const r = b.getBoundingClientRect();
    if (r.width === 0 || (b.hasAttribute("data-island-grip") && getComputedStyle(b).opacity === "0")) return [];
    // Panneau d'options ouvert : ce qui a défilé hors de sa boîte s'atteint en défilant.
    const p = b.matches("[data-options-toggle]") ? null : b.closest(".rb-options:not([data-collapsed])")?.getBoundingClientRect();
    if (p && p.bottom <= innerHeight && (r.top + r.height / 2 > p.bottom - 2 || r.top + r.height / 2 < p.top + 2)) return [];
    const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return t !== null && b.contains(t) ? [] : [b.getAttribute("aria-label") ?? b.textContent];
  }));
  ok(caches.length === 0, `${quoi} : aucun bouton d'une autre barre n'est couvert${caches.length ? ` (${caches.join(", ")})` : ""}`);
  const croises = clashes(await islandBoxes(page));
  ok(croises.length === 0, `${quoi} : aucune barre sur une autre${croises.length ? ` (${croises.join(", ")})` : ""}`);
  const c = await cadre(page);
  ok(c !== null && c.y1 - c.y0 >= 60 && c.x0 >= 0 && c.y1 <= h && c.x1 <= w, `${quoi} : la page est entière (${c === null ? "absente" : `${Math.round(c.x1 - c.x0)} × ${Math.round(c.y1 - c.y0)}`} px)`);
  // Un panneau d'options que l'enseignant ouvre passe devant la page.
  const sur = (await surLaPage(page, c)).filter((nom) => !panneau || !nom.includes("rb-options"));
  ok(sur.length === 0, `${quoi} : rien ne passe sous une barre${sur.length ? ` (${sur.join(", ")})` : ""}`);
};
/** Place, sélecteur de l'éditeur, valeur, tailles essayées. */
const PLACES = [
  ["haut", "anchor", "top-center", [44, 48, 64, 96]], ["bas", "anchor", "bottom-center", [44, 48, 64, 96]], ["gauche", "anchor", "side-start", [44, 48, 64, 96]], ["droite", "anchor", "side-end", [44, 48, 64, 96]],
  ["flottante", "anchor", "top-center", [44, 48, 64, 96]],
  ["bord-haut", "dock", "top", [64, 96]], ["bord-bas", "dock", "bottom", [64, 96]], ["bord-gauche", "dock", "left", [64, 96]], ["bord-droit", "dock", "right", [64, 96]],
];
const ECRANS = [[1280, 800], [1920, 1080], [820, 1180], [960, 540]];
for (const [w, h] of ECRANS) {
  for (const [place, choix, valeur, essais] of PLACES) {
    scenario(`S3 ${w} × ${h}, ${place}`, { width: w, height: h }, async (s) => {
      const { page, ok, photo } = s;
      const flotte = place === "flottante";
      await editeur(page);
      await page.click(`[data-edit-bar="outils"] [data-edit="${choix}"] [data-choice="${valeur}"]`);
      await enregistre(page);
      if (flotte) {
        const g = await page.locator(`${OUTILS} > [data-island-grip]`).boundingBox();
        await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2);
        await page.mouse.down();
        await page.mouse.move(g.x + 90, h * 0.42, { steps: 6 });
        await page.mouse.up();
        await calme(page);
      }
      const vues = [];
      for (const px of essais) {
        await regle(page, px);
        await calme(page, 250);
        const quoi = `S3 ${w} × ${h}, ${place}, ${px} px`;
        await photo(`${w}x${h}-${place}-${px}`);
        const montre = Number((await tailles(page)).px);
        // OT85 : « Précédente », « 1 / 1 » et « Suivante » ne se séparent pas d'une rangée à l'autre.
        const hauts = await page.$$eval(`${OUTILS}[data-orient="h"] :is([data-item="page-prev"], #pages, [data-item="page-next"])`, (bs) => bs.map((b) => Math.round(b.getBoundingClientRect().top)));
        ok(new Set(hauts).size <= 1, `${quoi} : le groupe des pages reste sur une rangée (${hauts.join(", ")})`);
        // La page garde sa place : dans les petites fenêtres, 96 px peut ne pas tenir (cadrage D7).
        ok(montre === px || (px === 96 && w < 1920 && montre >= 64), `${quoi} : montrée à ${montre} px`);
        const stylo = await cadre(page);
        await controle(s, quoi, [w, h], { ilots: !flotte });
        for (const outil of px >= 64 && !flotte ? ["text", "fill", "eraser"] : []) {
          await clic(page, `${OUTILS} ${item(outil)}`);
          if (outil === "text") await photo(`${w}x${h}-${place}-${px}-texte`);
          await controle(s, `${quoi}, ${outil}`, [w, h]);
          ok(JSON.stringify(await cadre(page)) === JSON.stringify(stylo), `${quoi}, ${outil} : la page ne bouge pas quand l'outil change`);
        }
        if (px >= 64 && !flotte) await clic(page, `${OUTILS} ${item("pen")}`);
        vues.push(montre);
      }
      ok(vues.every((v, i) => i === 0 || v >= vues[i - 1]), `S3 ${w} × ${h}, ${place} : jamais plus petite quand le curseur monte (${vues.join(", ")})`);
    });
  }
}

// OT85 : sans taille choisie, une barre à gauche ou à droite suit la même règle, aux trois tailles de boutons.
for (const [w, h] of ECRANS) {
  for (const [place, choix, valeur, pages] of [["gauche", "anchor", "side-start"], ["droite", "anchor", "side-end"], ["bord-gauche", "dock", "left"], ["bord-droit", "dock", "right"], ["lachee-gauche"], ["lachee-droite"],
    ...(h === 800 || h === 540 ? [["bord-droit avec les pages", "dock", "right", "side-end"], ["bord-gauche, pages à droite", "dock", "left", "side-end"]] : [])]) {
    scenario(`S6 ${w} × ${h}, ${place}`, { width: w, height: h }, async ({ page, photo, ok: dit }) => {
      const rates = []; // toutes les combinaisons sont jouées : un échec les nomme toutes
      const s = { page, ok: (cond, msg) => (cond ? dit(true, msg) : void rates.push(msg)) };
      if (choix === undefined) {
        // Lâchée au bord, sans rien régler. Deux fois : à 820 px, la barre couchée prend toute la largeur et se range d'abord à gauche.
        for (let k = 0; k < 2; k += 1) {
          const g = await page.locator(`${OUTILS} > [data-island-grip]`).boundingBox();
          await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2);
          await page.mouse.down();
          await page.mouse.move(place === "lachee-gauche" ? 20 : w - 20, h * 0.4, { steps: 8 });
          await page.mouse.up();
          await calme(page);
        }
        await page.reload();
        await page.waitForSelector('#stage[data-ready="1"]');
        await calme(page, 500);
        const b = await page.locator(OUTILS).boundingBox();
        dit((place === "lachee-gauche" ? b.x === 16 : b.x + b.width === w - 16) && b.height > b.width, `S6 ${w} × ${h}, ${place} : debout au bord, rechargée`);
      }
      // Dernier cas, dans la petite fenêtre : « Grands » et une barre réglée au plus grand, panneau ouvert compris.
      for (const [taille, px] of [["s"], ["m"], ["l"], ...(w === 960 ? [["l", 96]] : [])]) {
        await editeur(page);
        if (pages !== undefined) await page.click('[data-edit="bar"] [data-choice="outils"]');
        if (choix !== undefined) await page.click(`[data-edit-bar="outils"] [data-edit="${choix}"] [data-choice="${valeur}"]`);
        if (pages !== undefined) {
          await page.click('[data-edit="bar"] [data-choice="pages"]');
          await page.click(`[data-edit-bar="pages"] [data-edit="anchor"] [data-choice="${pages}"]`);
        }
        await page.click(`[data-edit="button-size"] [data-choice="${taille}"]`);
        if (px !== undefined) await page.fill(CURSEUR, String(px));
        await enregistre(page);
        for (const panneau of ["replié", "ouvert"]) {
          if ((await page.locator("[data-options-toggle]").getAttribute("aria-expanded")) !== String(panneau === "ouvert")) await clic(page, "[data-options-toggle]");
          for (const outil of ["text", "fill", "pen"]) {
            await clic(page, `${OUTILS} ${item(outil)}`);
            await photo(`cote-${w}x${h}-${place}-${taille}${px ?? ""}-${panneau === "ouvert" ? "ouvert" : "replie"}-${outil}`);
            await controle(s, `S6 ${w} × ${h}, ${place}, boutons ${taille}${px === undefined ? "" : ` et barre à ${px} px`}, panneau ${panneau}, ${outil}`, [w, h], { panneau: panneau === "ouvert" });
          }
        }
      }
      dit(rates.length === 0, `S6 ${w} × ${h}, ${place} : ${rates.length} défauts\n  ${rates.join("\n  ")}`);
    });
  }
}

for (const [w, h] of [[1280, 800], [820, 1180], [960, 540]]) {
  scenario(`S4 ${w} × ${h}`, { width: w, height: h }, async ({ page, cdp, ok, photo }) => {
    await editeur(page);
    const c = page.getByRole("slider", { name: "Taille de la barre d'outils" });
    await c.scrollIntoViewIfNeeded();
    ok((await c.count()) === 1, `S4 ${w} × ${h} : curseur nommé « Taille de la barre d'outils »`);
    await c.focus();
    await page.keyboard.press("End");
    await calme(page);
    ok((await c.inputValue()) === "96" && (await c.getAttribute("aria-valuetext")) === "200 %", `S4 ${w} × ${h} : touche Fin : 200 %`);
    await photo(`curseur-au-plus-grand-${w}x${h}`);
    const b = await c.boundingBox();
    const dessus = () => page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.getAttribute("data-edit"), [b.x + b.width / 2, b.y + b.height / 2]);
    ok(b.height >= 44 && (await dessus()) === "toolbar-px", `S4 ${w} × ${h} : au plus grand, le curseur reste devant, ${b.height} px de haut`);
    await page.keyboard.press("ArrowLeft");
    ok((await c.inputValue()) === "92", `S4 ${w} × ${h} : flèche gauche : un cran`);
    const doigt = (type, x) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: x === null ? [] : [{ x: b.x + b.width * x, y: b.y + b.height / 2 }] });
    await doigt("touchStart", 0.92);
    for (const x of [0.8, 0.6, 0.45, 0.3]) await doigt("touchMove", x);
    await doigt("touchEnd", null);
    await calme(page);
    const v = Number(await c.inputValue());
    ok(v >= 52 && v <= 64, `S4 ${w} × ${h} : glissé au doigt (${v} px)`);
  });
}

scenario("S5 restes d'OT37", { width: 1280, height: 640 }, async ({ page, ok, photo }) => {
  await clic(page, "[data-menu-toggle]");
  const m = await page.locator("[data-menu-list]").boundingBox();
  const b = await page.locator("[data-menu-toggle]").boundingBox();
  await photo("menu-1280x640");
  ok(m.y >= b.y + b.height && m.y + m.height <= 640, `S5 : fenêtre basse : le menu reste sous son bouton (${Math.round(m.y)} à ${Math.round(m.y + m.height)})`);
  await page.locator(item("bars-reset")).scrollIntoViewIfNeeded();
  ok(await page.isVisible(item("bars-reset")), "S5 : sa dernière ligne s'atteint en défilant");
  await page.keyboard.press("Escape");
  await clic(page, item("text"));
  await clic(page, `${OUTILS} > [data-island-collapse]`);
  if ((await page.locator("[data-options-symbols]").count()) === 0) await clic(page, "[data-options-toggle]");
  const [x, y] = [700, 260];
  await page.mouse.click(x, y);
  await calme(page);
  await clic(page, "[data-options-symbols]");
  ok(await page.isVisible("[data-math-symbols]"), "S5 : barre repliée, « √ » du panneau montre les symboles pendant la frappe");
  await photo("symboles-barre-repliee-1280x640");
  await page.locator("[data-math-symbols] button").first().click();
  const texte = await page.evaluate(() => { const e = document.querySelector("#texte-edition"); return e?.value ?? e?.textContent ?? ""; });
  ok(texte.length > 0, `S5 : un symbole s'écrit, la saisie est restée ouverte (« ${texte} »)`);
});

try {
  const reste = suite.filter((s) => seul === undefined || s.name.startsWith(seul));
  // Quatre pages à la fois : chaque scénario a son contexte, aucun ne mesure une durée.
  await Promise.all([0, 1, 2, 3].map(async () => { for (let s = reste.shift(); s !== undefined; s = reste.shift()) await jouer(s); }));
} finally {
  await browser.close();
  server.close();
  rmSync(tmp, { recursive: true, force: true });
}
console.log(failed ? "OT74 : ÉCHEC" : "OT74 : OK");
process.exit(failed ? 1 : 0);
