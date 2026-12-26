#!/usr/bin/env node
// OT79 : dé à cent faces, dés à mots et à images, bonus, opérations, résultat par un bouton (cadrage
// docs/plans/ot79-des-suite-cadrage.md, S1 à S5 ; S6 : le bandeau avec six dés, et son indication « Touchez un dé pour le relancer » (OU10), aussi en présentation ; S7 : autre page ; S8 : bibliothèque). Application construite servie en local, Chromium sans tête, au doigt et à la souris.
// Le hasard n'est pas fixé : l'essai refait chaque calcul à partir des dés lus.
// `--captures <dossier>` : images des écrans, par taille d'écran.
// Usage : node scripts/essais/ot79-des-suite-navigateur.mjs [--dist <build>] [--captures <dossier>] [--seul <motif>]
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Echec, frames, item, loadPlaywright, serve } from "./commun.mjs";
import { newPage, saved, tapAt } from "./gestes.mjs";

const argv = process.argv.slice(2);
const flag = (name) => { const i = argv.indexOf(name); return i < 0 ? undefined : argv[i + 1]; };
const dist = flag("--dist");
const captures = flag("--captures");
const seul = flag("--seul");
const pw = await loadPlaywright();
if (!pw) { console.error("Playwright absent (cache npx)"); process.exit(2); }
if (captures) mkdirSync(captures, { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), "ot79-"));
const server = await serve(dist ? { dist } : {});
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await pw.chromium.launch({ args: ["--no-sandbox", "--disable-lcd-text", "--force-color-profile=srgb"] });
let failed = false;
const check = (cond, msg) => { if (!cond) throw new Echec(`échec — ${msg}`); console.log(`ok — ${msg}`); };
const lire = (label, v) => console.log(`lu — ${label}=${v}`);
const DICE = '[data-class-window="dice"]';
const TABLE = "[data-dice-table]";
const center = async (page, sel) => {
  const l = page.locator(sel).first();
  await l.scrollIntoViewIfNeeded();
  const b = await l.boundingBox();
  return [b.x + b.width / 2, b.y + b.height / 2];
};
const tap = async (page, sel) => { await tapAt(page, ...(await center(page, sel))); await frames(page); };
const text = (page, sel) => page.locator(sel).first().textContent();
const calc = (page) => text(page, "[data-dice-calc]");
const values = (page) => page.$$eval(`${DICE} [data-dice-faces] [data-die]`, (ds) => ds.map((d) => Number(d.getAttribute("data-die"))));
const until = (page, wanted) => page.waitForFunction(([s, w]) => (document.querySelector(s)?.getAttribute("data-phase") ?? null) === w, [TABLE, wanted], { timeout: 60000 });
const spots = (page) => page.evaluate((s) => {
  const t = document.querySelector(s);
  const o = t.getBoundingClientRect();
  return t.dataset.diceAt.split(" ").map((p) => p.split(",").map(Number)).map(([x, y]) => [x + o.left, y + o.top]);
}, TABLE);
const count = async (page) => Number(await page.getAttribute("#stage", "data-elements"));
const contents = (elements) => elements.filter((e) => e.kind === "text").map((e) => e.text.content);
async function openDice(page) {
  await tap(page, item("class-tools"));
  await page.waitForSelector("[data-class-tools]");
  if ((await page.locator('[data-class-tool="dice"]').count()) === 0) await tap(page, '[data-class-tab="classe"]');
  await tap(page, '[data-class-tool="dice"]');
  await page.waitForSelector(DICE);
}
/** Jette et finit tout de suite le vol. */
async function roll(page) {
  await tap(page, "[data-dice-roll]");
  await until(page, "rolling");
  await page.evaluate(() => document.querySelector("[data-dice-roll]").click());
  await until(page, "rested");
}
const only = async (page, kinds) => {
  for (const k of kinds) await tap(page, `[data-dice-more="${k}"]`);
  for (let i = 0; i < 2; i++) await tap(page, '[data-dice-less="d6"]');
};
/** Une image PNG dessinée par la page, donnée à la boîte d'ouverture. */
const drawing = async (page, name, color) => {
  const b64 = await page.evaluate((c) => {
    const k = document.createElement("canvas");
    [k.width, k.height] = [900, 600];
    const g = k.getContext("2d");
    g.fillStyle = c;
    g.beginPath();
    g.arc(450, 330, 220, 0, 7);
    g.moveTo(300, 200); g.lineTo(330, 20); g.lineTo(440, 130);
    g.moveTo(600, 200); g.lineTo(570, 20); g.lineTo(460, 130);
    g.fill();
    g.fillStyle = "#fff";
    for (const x of [370, 530]) { g.beginPath(); g.arc(x, 280, 40, 0, 7); g.fill(); }
    return k.toDataURL("image/png").split(",")[1];
  }, color);
  return { name, mimeType: "image/png", buffer: Buffer.from(b64, "base64") };
};
async function makeDie(page, name, words, images = []) {
  await tap(page, "[data-my-dice-new]");
  await page.fill("[data-die-name]", name);
  await page.locator("[data-die-word]").focus();
  for (const w of words) { await page.keyboard.type(w); await page.keyboard.press("Enter"); }
  if (images.length > 0) {
    const chooser = page.waitForEvent("filechooser");
    await tap(page, "[data-die-image]");
    await (await chooser).setFiles(images);
    await page.waitForFunction((n) => document.querySelectorAll("[data-die-face] image").length === n, images.length, { timeout: 20000 });
  }
}
const saveDie = async (page, name) => { await tap(page, "[data-die-save]"); await page.waitForSelector(`[data-my-die="${name}"]`); };
const names = (page) => page.$$eval("[data-my-die]", (l) => l.map((x) => x.getAttribute("data-my-die")));
/** Le bandeau, tel qu'il est, ne couvre ni un dé, même au bord, ni la fenêtre, et montre toute la question. */
const bannerClear = (page) => page.evaluate(([t, d]) => {
  const banner = document.querySelector("[data-dice-banner]");
  const b = banner.getBoundingClientRect();
  const o = document.querySelector(t).getBoundingClientRect();
  const w = document.querySelector(d).getBoundingClientRect();
  const over = (x, y, r, z) => b.right > x && b.left < r && b.bottom > y && b.top < z;
  const signs = [...banner.querySelectorAll("b")].filter((e) => e.offsetParent !== null).map((e) => e.textContent).join(" ");
  return signs.includes("?") && banner.scrollWidth <= banner.clientWidth && !over(w.left, w.top, w.right, w.bottom)
    && document.querySelector(t).dataset.diceBox.split(" ").map((p) => p.split(",").map(Number)).every(([x, y, l, h]) => !over(x + o.left, y + o.top, x + o.left + l, y + o.top + h));
}, [TABLE, DICE]);

/** OU10 : l'indication se lit en entier, à 20 px au moins, dans le bandeau. */
const tipShown = (page) => page.evaluate(() => {
  const s = document.querySelector("[data-dice-banner] [data-dice-tip] strong");
  const b = document.querySelector("[data-dice-banner]").getBoundingClientRect();
  const r = s?.getBoundingClientRect();
  return r !== undefined && r.height > 0 && r.left >= b.left && r.right <= b.right && r.bottom <= b.bottom && parseFloat(getComputedStyle(s).fontSize) >= 20 && s.innerText === "Touchez un dé pour le relancer";
});
const rings = (page) => page.locator("[data-dice-ring]").count();

async function scenario(name, run, opts = {}) {
  if (seul !== undefined && !name.includes(seul)) return;
  const s = await newPage(browser, base, { scale: 1, ...opts });
  try {
    await run(s);
    check(s.errors.length === 0, `${name} : aucune erreur dans la page${s.errors.length ? ` (${s.errors.join(" | ")})` : ""}`);
  } finally {
    await s.ctx.close();
  }
}
const answers = {
  "+": (a, b) => `${a} + ${b} = ${a + b}`,
  "×": (a, b) => `${a} × ${b} = ${a * b}`,
  "−": (a, b) => `${Math.max(a, b)} − ${Math.min(a, b)} = ${Math.abs(a - b)}`,
  "÷": (a, b) => { const [x, y] = [Math.max(a, b), Math.min(a, b)]; return x % y === 0 ? `${x} ÷ ${y} = ${x / y}` : `${x} = ${Math.floor(x / y)} × ${y} + ${x % y}`; },
};

try {
  await scenario("S1", async ({ page }) => {
    await openDice(page);
    await only(page, ["d100"]);
    await roll(page);
    const [v] = await values(page);
    const at = await spots(page);
    lire("cent faces", v);
    check(v >= 1 && v <= 100 && at.length === 2, "S1 : deux dés sur le tableau, une seule valeur de 1 à 100");
    check((await text(page, "[data-dice-said]")).includes(`Dé à cent faces : ${v}.`), "S1 : le lecteur d'écran dit cette valeur");
    const far = ([a, b], [c, d]) => Math.hypot(a - c, b - d) > 3;
    await tapAt(page, ...at[1]);
    await until(page, "rolling");
    await until(page, "rested");
    const now = await spots(page);
    check(far(now[0], at[0]) && far(now[1], at[1]), "S1 : toucher un des deux dés relance les deux");
    // À la souris aussi : lancer du geste.
    await page.mouse.move(...now[0]);
    await page.mouse.down();
    await page.mouse.move(now[0][0] + 60, now[0][1] + 20, { steps: 5 });
    await page.mouse.up();
    await until(page, "rolling");
    await until(page, "rested");
    check((await values(page))[0] >= 1, "S1 : lancé à la souris, le dé à cent faces donne une valeur");
  });

  await scenario("S2", async ({ page }) => {
    await openDice(page);
    await roll(page);
    const n0 = await count(page);
    const [a, b] = await values(page);
    const place = await spots(page);
    check((await calc(page)) === `${a} + ${b} = ?` && (await bannerClear(page)), "S2 : la question, sans la réponse ; le bandeau ne cache aucun dé");
    for (let i = 0; i < 3; i++) await tap(page, '[data-dice-bonus="1"]');
    check((await calc(page)) === `${a} + ${b} + 3 = ?`, "S2 : bonus + 3 dans le calcul");
    await tap(page, '[data-dice-op="×"]');
    check((await calc(page)) === `${a} × ${b} + 3 = ?`, "S2 : multiplier puis ajouter le bonus");
    for (let i = 0; i < 3; i++) await tap(page, '[data-dice-bonus="-1"]');
    check((await calc(page)) === `${a} × ${b} = ?`, "S2 : bonus retiré : il ne se voit plus");
    check((await spots(page)).join() === place.join() && (await values(page)).join() === [a, b].join(), "S2 : aucun dé n'a bougé");
    const rest = new Set();
    for (let k = 0; k < 12 && rest.size < 2; k++) {
      if (k > 0) await roll(page);
      const [x, y] = await values(page);
      const [hi, lo] = [Math.max(x, y), Math.min(x, y)];
      if (rest.has(hi % lo === 0)) continue;
      rest.add(hi % lo === 0);
      for (const op of ["+", "−", "×", "÷"]) {
        await tap(page, `[data-dice-op="${op}"]`);
        const asked = await calc(page);
        const shown = `${asked} ${await text(page, "[data-dice-banner]")} ${await text(page, "[data-dice-said]")}`;
        if (!asked.endsWith("= ?") || /= \d/.test(shown)) throw new Echec(`échec — S2 : réponse vue avant le bouton (${shown})`);
        await tap(page, "[data-dice-give]");
        await page.waitForFunction(() => !document.querySelector("[data-dice-calc]").textContent.endsWith("?"));
        const got = await calc(page);
        if (got !== answers[op](x, y)) throw new Echec(`échec — S2 : ${got} au lieu de ${answers[op](x, y)}`);
        lire(op, got);
      }
      if (hi % lo !== 0) {
        await tap(page, '[data-dice-bonus="1"]');
        check((await text(page, "[data-dice-why]")).includes("reste") && (await text(page, "[data-dice-bonus-value]")) === "0", "S2 : division à reste : bonus éteint, et il dit pourquoi");
      }
    }
    check(rest.size === 2, "S2 : quatre opérations justes, avec et sans reste, réponse au bouton seulement");
    check((await count(page)) === n0 + 8, "S2 : huit calculs écrits sur la page");
    await tap(page, '[data-dice-op="+"]');
    for (let i = 0; i < 20; i++) await page.locator('[data-dice-bonus="1"]').click();
    check(await page.evaluate((d) => { const b = document.querySelector(`${d} .rb-cw-body`); return b.scrollWidth <= b.clientWidth; }, DICE), "S2 : « + 20 » tient dans la fenêtre");
    await tap(page, '[data-dice-more="d6"]');
    await tap(page, '[data-dice-op="−"]');
    check((await text(page, "[data-dice-why]")).includes("exactement deux"), "S2 : trois dés : « − » éteint, et il dit pourquoi");
  });

  for (const [width, height, present] of [[1280, 800, false], [820, 1180, false], [1280, 800, true]])
    await scenario("S6", async ({ page }) => {
      await openDice(page);
      if (present) {
        await page.keyboard.press("Control+Shift+Enter");
        await page.waitForSelector('.rb-layout[data-mode="present"]');
      }
      for (const k of ["d4", "d8", "d10", "d12"]) await tap(page, `[data-dice-more="${k}"]`);
      for (let i = 0; i < 4; i++) {
        await roll(page);
        check(await bannerClear(page), `S6 : ${width} × ${height}${present ? ", présentation" : ""}, six dés, jet ${i + 1} : toute la question, aucun dé caché`);
        check((await tipShown(page)) && (await rings(page)) === 6, `S6 : jet ${i + 1} : « Touchez un dé pour le relancer » se lit, un anneau par dé`);
      }
      const [before, at] = [await values(page), await spots(page)];
      // Machine chargée : un dé peut s'arrêter sous un panneau (dernier repli du jet) ; on touche un dé qu'on voit.
      const seen = await page.evaluate(([l, t]) => l.findIndex(([x, y]) => document.elementFromPoint(x, y)?.closest(t)), [at, TABLE]);
      check(seen >= 0, "S6 : au moins un dé se touche");
      await tapAt(page, ...at[seen]);
      await until(page, "rolling");
      await until(page, "rested");
      const [after, now] = [await values(page), await spots(page)];
      check([0, 1, 2, 3, 4, 5].filter((i) => i !== seen).every((i) => after[i] === before[i] && now[i].join() === at[i].join()), "S6 : le dé touché repart seul, les autres gardent place et valeur");
      check((await bannerClear(page)) && (await tipShown(page)) && (await rings(page)) === 0, "S6 : un seul dé relancé : l'indication reste, sans anneau");
    }, { size: { width, height } });

  await scenario("S3", async ({ page }) => {
    await openDice(page);
    const n0 = await count(page);
    const written = [];
    for (let i = 0; i < 3; i++) {
      await roll(page);
      await tap(page, "[data-dice-give]");
      await page.waitForFunction((n) => Number(document.querySelector("#stage").dataset.elements) === n, n0 + i + 1);
      written.push(await calc(page));
      await tap(page, "[data-dice-give]");
      await page.waitForTimeout(200);
      check((await count(page)) === n0 + i + 1, `S3 : jet ${i + 1} : second appui, pas de doublon`);
    }
    const { elements } = await saved(page, tmp, "s3.roomboard");
    check(written.every((w) => contents(elements).includes(w)), "S3 : les trois calculs entiers sont des textes de la page");
    const boxes = elements.filter((e) => e.kind === "text").map((e) => [e.transform[4], e.transform[5], e.transform[4] + e.text.boxWidth, e.transform[5] + e.text.size]);
    lire("places", JSON.stringify(boxes.map((b) => b.map(Math.round))));
    check(boxes.every((a, i) => boxes.slice(i + 1).every((b) => a[2] <= b[0] || a[0] >= b[2] || a[3] <= b[1] || a[1] >= b[3])), "S3 : aucun ne recouvre un autre");
    await page.locator(DICE).focus();
    await page.keyboard.press("ControlOrMeta+z");
    await frames(page);
    check((await count(page)) === n0 + 2, "S3 : un seul Annuler enlève le dernier calcul");
    await tap(page, "[data-dice-give]");
    await page.waitForFunction((n) => Number(document.querySelector("#stage").dataset.elements) === n, n0 + 3);
    check(true, "S3 : annulé, le calcul s'écrit de nouveau");
  });

  // Un objet qui dépasse de l'écran n'est pas recouvert ; sur une autre page, le même calcul s'écrit aussi.
  await scenario("S7", async ({ page }) => {
    await openDice(page);
    await roll(page);
    await tap(page, "[data-dice-give]");
    await page.waitForFunction(() => !document.querySelector("[data-dice-calc]").textContent.endsWith("?"));
    await tap(page, "[data-dice-tidy]");
    await page.waitForTimeout(400);
    const n0 = await count(page);
    await tap(page, item("page-next"));
    await page.waitForFunction((n) => Number(document.querySelector("#stage").dataset.elements) !== n, n0, { timeout: 5000 }).catch(() => undefined);
    if ((await count(page)) === 0) {
      await tap(page, "[data-dice-give]");
      await page.waitForFunction(() => Number(document.querySelector("#stage").dataset.elements) === 1);
      check(true, "S7 : page suivante : le calcul s'y écrit aussi");
    } else throw new Echec("échec — S7 : pas de page suivante");
  });

  // Une ressource de « Mes ressources » devient l'image d'une face.
  await scenario("S8", async ({ page }) => {
    await openDice(page);
    await roll(page);
    await tap(page, "[data-dice-give]");
    await page.waitForFunction(() => !document.querySelector("[data-dice-calc]").textContent.endsWith("?"));
    await tap(page, `${DICE} [data-class-window-close]`);
    await page.keyboard.press("v");
    await page.keyboard.press("ControlOrMeta+a");
    await page.click(item("library"));
    await page.click('[data-lib="add-selection"]');
    await page.fill('[data-lib="name"]', "Calcul");
    await page.click('[data-lib="submit"]');
    await page.waitForSelector('[data-panel="library"] [data-resource]');
    await page.keyboard.press("Escape");
    await openDice(page);
    await tap(page, "[data-dice-mine]");
    await tap(page, "[data-my-dice-new]");
    await tap(page, "[data-die-library]");
    await page.waitForSelector('[data-die-shelf="Calcul"]');
    await tap(page, '[data-die-shelf="Calcul"]');
    await page.waitForSelector('[data-die-face="1"] image');
    const wide = await page.evaluate(async () => {
      const i = new Image();
      i.src = document.querySelector('[data-die-face="1"] image').href.baseVal;
      await i.decode();
      return Math.max(i.naturalWidth, i.naturalHeight);
    });
    lire("grand côté de l'image tirée de la bibliothèque", wide);
    check(wide === 512, "S8 : une ressource de la bibliothèque devient l'image d'une face, nette (512 px)");
  });

  await scenario("S4 S5", async ({ page }) => {
    await openDice(page);
    await tap(page, "[data-dice-mine]");
    await makeDie(page, "Animaux", ["chat", "raconte une histoire", "anticonstitutionnel"]);
    await saveDie(page, "Animaux");
    await makeDie(page, "Images", [], [await drawing(page, "chat violet.png", "#6044EB"), await drawing(page, "chat vert.png", "#27AE60")]);
    await saveDie(page, "Images");
    // Quatre faces : refus, puis abandon, puis reprise.
    await makeDie(page, "Bancal", ["a", "b", "c", "d"]);
    await tap(page, "[data-die-save]");
    check((await text(page, "[data-my-dice-note]")).includes("plus souvent"), "S4 : quatre faces remplies : refus expliqué");
    await tap(page, "[data-die-cancel]");
    await tap(page, "[data-my-die-resume]");
    check((await page.getAttribute('[data-die-face="4"]', "aria-label")) === "Face 4 : d", "S4 : quitté sans enregistrer, le dé commencé attend dans la liste");
    await tap(page, "[data-die-cancel]");

    const url = page.url();
    await page.goto(url);
    await page.waitForSelector('#stage[data-ready="1"]');
    await openDice(page);
    await tap(page, "[data-dice-mine]");
    await page.waitForSelector('[data-my-die="Images"]');
    check((await names(page)).join() === "Animaux,Images", "S4 : application rechargée : les deux dés sont là");
    await tap(page, '[data-my-die="Animaux"] [data-my-die-edit]');
    await page.fill("[data-die-word]", "loup"); // première face vide
    await tap(page, "[data-die-clear]");
    await tap(page, '[data-die-face="1"]');
    await page.fill("[data-die-word]", "lion");
    await saveDie(page, "Animaux");
    await tap(page, '[data-my-die="Animaux"] [data-my-die-copy]');
    await page.waitForSelector('[data-my-die="Animaux (copie)"]');
    await tap(page, '[data-my-die="Animaux"] [data-my-die-remove]');
    await page.waitForFunction(() => document.querySelectorAll("[data-my-die]").length === 2);
    await tap(page, "[data-toast-action]");
    await page.waitForFunction(() => document.querySelectorAll("[data-my-die]").length === 3);
    check((await names(page)).includes("Animaux"), "S4 : modifié, copié, supprimé, puis rendu par « Annuler »");

    await tap(page, '[data-my-die="Animaux"] [data-my-die-add]');
    await tap(page, "[data-dice-mine]");
    await tap(page, '[data-my-die="Images"] [data-my-die-add]');
    await roll(page);
    const [a, b] = await values(page);
    check((await calc(page)) === `${a} + ${b} = ?`, "S5 : mots et images n'entrent pas dans le calcul");
    const outs = await page.evaluate(() => [...document.querySelectorAll("[data-dice-banner] [data-dice-outs] > *")].map((e) => e.alt ?? e.textContent));
    lire("mot et image", outs.join(" | "));
    check(outs.length === 2 && ["lion", "raconte une histoire", "anticonstitutionnel"].includes(outs[0]) && outs[1].startsWith("chat v"), "S5 : le mot et l'image sortis sont montrés en grand");
    check((await bannerClear(page)) && (await tipShown(page)), "S5 : avec un mot et une image, l'indication se lit et ne cache aucun dé");
    const heights = await page.evaluate(() => {
      const b = document.querySelector("[data-dice-banner]");
      const was = b.dataset.fit;
      const l = ["0", "1", "2"].map((f) => ((b.dataset.fit = f), b.offsetHeight));
      b.dataset.fit = was;
      return l;
    });
    lire("hauteurs du bandeau", heights.join(", "));
    check(heights.every((h, i) => i === 0 || h < heights[i - 1]), "S5 : chaque taille du bandeau est moins haute que la précédente");
    const n0 = await count(page);
    await tap(page, "[data-dice-give]");
    await page.waitForFunction((n) => Number(document.querySelector("#stage").dataset.elements) === n, n0 + 3);
    const { elements } = await saved(page, tmp, "s5.roomboard");
    check(contents(elements).join("|") === `${a} + ${b} = ${a + b}|${outs[0]}` && elements.some((e) => e.kind === "image"), "S5 : calcul, mot et image posés, dans l'ordre");
    await page.locator(DICE).focus();
    await page.keyboard.press("ControlOrMeta+z");
    await frames(page);
    check((await count(page)) === n0, "S5 : un seul Annuler enlève tout");
  });

  if (captures) {
    const one = async ([width, height]) => {
      const s = await newPage(browser, base, { scale: 1, size: { width, height } });
      const { page } = s;
      const shot = async (n) => { await page.waitForTimeout(300); await page.screenshot({ path: join(captures, `${width}x${height}-${n}.png`) }); };
      try {
        await openDice(page);
        await shot("01-ouverture");
        await roll(page);
        for (const [i, op] of ["+", "−", "×", "÷"].entries()) {
          await tap(page, `[data-dice-op="${op}"]`);
          await shot(`0${i + 2}-${["plus", "moins", "fois", "divise"][i]}-avant`);
          await tap(page, "[data-dice-give]");
          await shot(`0${i + 2}-${["plus", "moins", "fois", "divise"][i]}-apres`);
        }
        await tap(page, "[data-dice-tidy]");
        for (let i = 0; i < 4; i++) { await page.locator(DICE).focus(); await page.keyboard.press("ControlOrMeta+z"); }
        await tap(page, '[data-dice-op="+"]');
        for (let i = 0; i < 3; i++) await tap(page, '[data-dice-bonus="1"]');
        await roll(page);
        await shot("06-bonus");
        for (const k of ["d4", "d8", "d10", "d12"]) await tap(page, `[data-dice-more="${k}"]`);
        await tap(page, '[data-dice-less="d6"]');
        await roll(page);
        await shot("07-cinq-des");
        for (const k of ["d4", "d8", "d10", "d12"]) await tap(page, `[data-dice-less="${k}"]`);
        await tap(page, '[data-dice-more="d100"]');
        await tap(page, '[data-dice-less="d6"]');
        for (let i = 0; i < 3; i++) await tap(page, '[data-dice-bonus="-1"]');
        await roll(page);
        await shot("08-cent-faces");
        await tap(page, '[data-dice-more="d100"]');
        await roll(page);
        await shot("09-deux-cent-faces");
        await tap(page, '[data-dice-more="d6"]');
        for (let i = 0; i < 2; i++) await tap(page, '[data-dice-less="d100"]');
        await tap(page, "[data-dice-mine]");
        await shot("10-mes-des-vide");
        await makeDie(page, "Animaux", ["chat", "chien", "loup", "raconte une histoire", "anticonstitutionnel", "ours"]);
        await shot("11-editeur-mots");
        await saveDie(page, "Animaux");
        await makeDie(page, "Images", [], [await drawing(page, "chat violet.png", "#6044EB"), await drawing(page, "chat vert.png", "#27AE60"), await drawing(page, "chat rouge.png", "#dc2626")]);
        await shot("12-editeur-images");
        await saveDie(page, "Images");
        await shot("13-mes-des");
        await tap(page, '[data-my-die="Animaux"] [data-my-die-add]');
        await tap(page, '[data-dice-less="d6"]');
        await roll(page);
        await shot("14-de-a-mots");
        await tap(page, "[data-dice-give]");
        await shot("15-mot-pose");
        await tap(page, "[data-dice-mine]");
        await tap(page, '[data-my-die="Images"] [data-my-die-add]');
        await page.locator('[data-dice-less^="x:"]').first().click();
        await roll(page);
        await shot("16-de-a-images");
        await tap(page, "[data-dice-mine]");
        await tap(page, '[data-my-die="Animaux"] [data-my-die-add]');
        for (const k of ["d6", "d6", "d20"]) await tap(page, `[data-dice-more="${k}"]`);
        await roll(page);
        await shot("17-melange-avant");
        await tap(page, "[data-dice-give]");
        await shot("18-melange-apres");
      } finally {
        await s.ctx.close();
      }
    };
    await Promise.all([[1280, 800], [1920, 1080], [820, 1180]].map(one));
  }
} catch (e) {
  failed = true;
  console.error(e instanceof Echec ? e.message : e);
} finally {
  await browser.close();
  server.close();
  rmSync(tmp, { recursive: true, force: true });
}
console.log(failed ? "ot79-des-suite : ÉCHEC" : "ot79-des-suite : OK");
process.exit(failed ? 1 : 0);
