#!/usr/bin/env node
// OJ85 : la gomme — relevé des touchers, gomme « objet entier », effacer toute la page (cadrage
// docs/plans/oj85-gomme-cadrage.md, § 6, S2 à S5 ; S1, trois doigts sans taille, est S6 de gomme-paume-navigateur.mjs).
// Application construite servie en local, Chromium sans tête de Playwright, `deviceScaleFactor` 2. Touchers : `PointerEvent`
// synthétiques sur `#stage` (comme gomme-paume) ; souris et clavier : vrais événements de Playwright.
// `--captures <dossier>` : captures 2x. `--avant` : captures seules de la version d'avant (aucune vérification).
// Code de sortie : 0 réussi, 1 échec, 2 outil absent.
// Usage : node scripts/essais/oj85-gomme-navigateur.mjs [--dist <build>] [--captures <dossier>] [--avant]
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { Echec, VIEWPORT, clickItem, frames, keysText, loadPlaywright, serve, stageMouse } from "./commun.mjs";

const argv = process.argv.slice(2);
const opt = (name) => {
  const i = argv.indexOf(name);
  return i < 0 ? undefined : argv[i + 1];
};
const dist = opt("--dist");
const captures = opt("--captures");
const avant = argv.includes("--avant");
const ROW = "[data-eraser-row]";
const TOAST = ".rb-toast";

const pw = await loadPlaywright();
if (!pw) {
  console.error("Playwright absent (cache npx)");
  process.exit(2);
}
if (captures) mkdirSync(captures, { recursive: true });
const server = await serve(dist ? { dist } : {});
const url = `http://127.0.0.1:${server.address().port}/`;
const browser = await pw.chromium.launch({ args: ["--no-sandbox", "--disable-lcd-text", "--force-color-profile=srgb"] });
let failed = false;
try {
  const ctx = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 2, hasTouch: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  const check = (cond, msg) => {
    if (!cond) throw new Echec(`échec — ${msg}`);
    console.log(`ok — ${msg}`);
  };
  const ready = async () => {
    await page.waitForSelector('#stage[data-ready="1"]', { timeout: 15000 });
    await frames(page);
  };
  const fresh = async () => {
    await page.goto(url);
    await ready();
  };
  const tag = (k) => page.evaluate((key) => document.querySelector("#stage").dataset[key] ?? "", k);
  const elements = async () => {
    await frames(page);
    return Number(await tag("elements"));
  };
  const waitElements = (n) => page.waitForFunction((v) => document.querySelector("#stage")?.dataset["elements"] === String(v), n, { timeout: 15000 });
  const send = (list) =>
    page.evaluate(async (evs) => {
      const st = document.querySelector("#stage");
      const r = st.getBoundingClientRect();
      for (const e of evs) {
        if (e.wait) await new Promise((res) => setTimeout(res, e.wait));
        const lift = e.type === "pointerup" || e.type === "pointercancel";
        st.dispatchEvent(
          new PointerEvent(e.type, {
            bubbles: true,
            cancelable: true,
            pointerId: e.id,
            pointerType: "touch",
            isPrimary: false,
            clientX: r.left + e.x,
            clientY: r.top + e.y,
            width: e.w ?? 1,
            height: e.h ?? e.w ?? 1,
            pressure: lift ? 0 : 0.5,
            buttons: lift ? 0 : 1,
          }),
        );
      }
    }, list);
  const ev = (type) => (id, x, y, o = {}) => ({ type, id, x, y, ...o });
  const down = ev("pointerdown");
  const move = ev("pointermove");
  const up = ev("pointerup");
  const cancel = ev("pointercancel");
  const mouseLine = async (x0, y0, x1, y1) => {
    const m = stageMouse(page);
    await m.move(x0, y0);
    await m.down();
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 10));
    for (let i = 1; i <= n; i++) await m.move(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n);
    await m.up();
    await frames(page);
  };
  const around = (r, m = 16) => ({ x: Math.max(0, r.x - m), y: Math.max(0, r.y - m), width: r.width + 2 * m, height: r.height + 2 * m });
  const shot = async (name, clip) => {
    if (!captures) return;
    const path = join(captures, name);
    await page.screenshot({ path, clip, animations: "disabled", caret: "hide", scale: "device" });
    console.log(`capture : ${path}`);
  };
  const barShot = async (name) => {
    const bar = await page.locator('[data-toolbar][data-role="tools"]').first().boundingBox();
    const ctxIsland = await page.locator("[data-island-context]").first().boundingBox().catch(() => null);
    const boxes = [bar, ctxIsland].filter((b) => b !== null && b.width > 0);
    const x0 = Math.min(...boxes.map((b) => b.x));
    const y0 = Math.min(...boxes.map((b) => b.y));
    const x1 = Math.max(...boxes.map((b) => b.x + b.width));
    const y1 = Math.max(...boxes.map((b) => b.y + b.height));
    await shot(name, around({ x: x0, y: y0, width: x1 - x0, height: y1 - y0 }));
  };
  const toastText = () => page.locator(`${TOAST} [data-toast-text]`).textContent({ timeout: 5000 }).then((t) => (t ?? "").trim(), () => "");

  if (avant) {
    // Version d'avant : la gomme choisie, la barre ; le panneau Réglages.
    await fresh();
    await page.keyboard.press("e");
    await frames(page);
    await barShot("avant-barre-gomme.png");
    await clickItem(page, "settings");
    await page.waitForSelector("#reglages", { timeout: 15000 });
    await shot("avant-reglages-saisie.png", around(await page.locator('#reglages [data-section="saisie"]').boundingBox(), 8));
    console.log("oj85 gomme (avant) : captures faites");
  } else {
    // S2, S3 — relevé des touchers (déc. 3) : outil Stylo, un doigt fin, une paume, une paume annulée par le système,
    // puis une paume avec l'outil Sélection ; le panneau Réglages les montre en mots simples.
    await fresh();
    await page.keyboard.press("7");
    await send([down(1, 300, 300, { w: 30 }), move(1, 310, 300, { w: 30 }), up(1, 310, 300)]);
    await send([down(2, 600, 300, { w: 30 }), move(2, 600, 310, { w: 140, h: 120 }), move(2, 600, 330, { w: 140, h: 120 }), up(2, 600, 330)]);
    await send([down(3, 600, 500, { w: 30 }), move(3, 600, 510, { w: 130, h: 130 }), move(3, 600, 530, { w: 130, h: 130 }), cancel(3, 600, 530)]);
    await page.keyboard.press("v");
    await send([down(4, 900, 300, { w: 120 }), up(4, 900, 300)]);
    await clickItem(page, "settings");
    await page.click("[data-diagnostic]"); // OT37 : le relevé est derrière « Diagnostic »
    await page.waitForSelector('[data-section="releve-touchers"]', { timeout: 15000 });
    const lines = await page.$$eval('[data-section="releve-touchers"] [data-toucher]', (l) => l.map((li) => li.textContent));
    console.log(`relevé : ${JSON.stringify(lines)}`);
    check(
      JSON.stringify(lines) ===
        JSON.stringify(["120 × 120 px · pas de gomme avec l'outil Sélection", "130 × 130 px · gomme · annulé par l'écran", "140 × 120 px · gomme", "30 × 30 px"]),
      "S3 : relevé — doigt, paume, paume annulée par l'écran, paume avec la Sélection, en mots simples",
    );
    check((await elements()) === 1, "S2 : la paume annulée par l'écran n'écrit rien ; le doigt a tracé un trait");
    const sec = await page.locator('[data-section="releve-touchers"]').boundingBox();
    await shot("apres-releve-touchers.png", around(sec, 8));
    const vider = await page.locator('button[data-reglage="releve-vider"]').boundingBox();
    check(vider.height >= 48, `S3 : « Vider le relevé » haut de ${vider.height} px (48 au moins)`);
    await page.click('button[data-reglage="releve-vider"]');
    check((await page.locator('[data-section="releve-touchers"] [data-toucher]').count()) === 0, "S3 : Vider le relevé le vide");
    await clickItem(page, "settings");

    // S4 — gomme « objet entier » (déc. 4, 5, 7) : un trait et un rectangle, la gomme, « Gommer en entier », un passage.
    await fresh();
    await page.keyboard.press("7");
    await mouseLine(450, 300, 1000, 300);
    await waitElements(1);
    await page.keyboard.press("r");
    await mouseLine(640, 420, 780, 520);
    await waitElements(2);
    await page.keyboard.press("7");
    await mouseLine(450, 650, 1000, 650);
    await waitElements(3);
    check(true, "S4 : deux traits et un rectangle");
    await page.keyboard.press("e");
    await page.waitForSelector(`${ROW} [data-eraser-mode="whole"]`, { timeout: 15000 });
    const labels = await page.$$eval(`${ROW} button`, (l) => l.map((b) => b.getAttribute("aria-label")));
    check(JSON.stringify(labels) === JSON.stringify(["Gommer une partie", "Gommer en entier", "Effacer toute la page"]), `S4 : rangée Gomme (${labels.join(", ")})`);
    const sizes = await page.$$eval(`${ROW} button`, (l) => l.map((b) => [b.getBoundingClientRect().width, b.getBoundingClientRect().height]));
    check(sizes.every(([w, h]) => w >= 48 && h >= 48), `S4 : cibles de 48 px au moins (${JSON.stringify(sizes)})`);
    await barShot("apres-barre-gomme-partie.png");
    await page.click(`${ROW} [data-eraser-mode="whole"]`);
    check((await page.getAttribute(`${ROW} [data-eraser-mode="whole"]`, "aria-pressed")) === "true", "S4 : « Gommer en entier » enfoncé");
    await barShot("apres-barre-gomme-objet.png");
    await mouseLine(700, 250, 700, 480);
    await waitElements(1);
    check(true, "S4 : un passage efface le trait et le rectangle entiers ; l'autre trait reste");
    await page.keyboard.press("ControlOrMeta+z");
    await waitElements(3);
    check(true, "S4 : Ctrl+Z rend le trait et le rectangle (une étape)");
    await page.keyboard.press("Shift+E");
    check((await toastText()) === "Gomme : une partie", "S4 : Maj+E, avis « Gomme : une partie »");
    check((await page.getAttribute(`${ROW} [data-eraser-mode="part"]`, "aria-pressed")) === "true", "S4 : Maj+E revient à « Gommer une partie »");
    await mouseLine(700, 250, 700, 340);
    check((await elements()) === 4, "S4 : en partie, le trait est coupé en deux (4 éléments)");

    // S5 — effacer toute la page (déc. 8) : bouton de la rangée, avis et Annuler ; puis Ctrl+Maj+X et Ctrl+Z.
    await page.click(`${ROW} [data-eraser-clear]`);
    await waitElements(0);
    check((await toastText()) === "Page effacée.", "S5 : « Effacer toute la page » vide la page, avis « Page effacée. »");
    check((await page.isDisabled(`${ROW} [data-eraser-clear]`)) === true, "S5 : page vide, le bouton est grisé");
    const toast = await page.locator(TOAST).boundingBox();
    await shot("apres-avis-page-effacee.png", around(toast, 12));
    const undoBtn = await page.locator(`${TOAST} [data-toast-action]`).boundingBox();
    check(undoBtn.height >= 48, `S5 : bouton « Annuler » de l'avis haut de ${undoBtn.height} px`);
    await page.click(`${TOAST} [data-toast-action]`);
    await waitElements(4);
    check(true, "S5 : « Annuler » de l'avis rend tous les objets");
    await page.keyboard.press(keysText("Ctrl+Maj+X") === "Ctrl+Maj+X" ? "Control+Shift+KeyX" : "Meta+Shift+KeyX");
    await waitElements(0);
    check(true, "S5 : Ctrl+Maj+X efface la page");
    await page.keyboard.press("ControlOrMeta+z");
    await waitElements(4);
    check(true, "S5 : Ctrl+Z rend tout");
    check(errors.length === 0, `aucune erreur dans la page (${errors.join(" | ")})`);
    console.log("oj85 gomme : OK");
  }
} catch (e) {
  failed = true;
  console.error(e instanceof Echec ? e.message : e);
} finally {
  await browser.close();
  server.close();
}
process.exit(failed ? 1 : 0);
