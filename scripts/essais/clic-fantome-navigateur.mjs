#!/usr/bin/env node
// Essai OG87 (reste d'OG34, hérité d'OG23) au navigateur : clic fantôme au doigt sur le panneau d'options. Un toucher
// (Input.dispatchTouchEvent du protocole, pointerType « touch ») choisit une image posée sous l'emplacement de « Effacer le
// fond » ; la section Image apparaît alors sous le doigt, et le clic de compatibilité qui suit le relâché ne doit pas
// l'activer. Puis le même bouton, touché pour de vrai, puis au clavier (focus, Entrée), ouvre bien la retouche.
// Code de sortie : 0 réussi, 1 échec, 2 outil absent. Joué par scripts/verifier.sh --e2e.
// Usage : node scripts/essais/clic-fantome-navigateur.mjs [--dist <dossier>]
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { DIST, Echec, coqueCsp, dropFile, frames, item, loadPlaywright, rgbPng, serve } from "./commun.mjs";
import { attr, newPage, press, tapAt, tapStage, waitAttr } from "./gestes.mjs";

const LABEL = "clic-fantome";
const BG = '[data-image-action="panel-background"]';
const RETOUCHE = "#image-retouche";
const arg = (name) => {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
};
const check = (cond, msg) => {
  if (!cond) throw new Echec(msg);
  console.log(`ok — ${msg}`);
};
async function until(fn, what, ms = 15000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    if (await fn()) return;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Echec(`${what} (délai de ${ms} ms)`);
}
const selected = async (page) => ((await attr(page, "data-image")) ?? "") !== "";
const deselect = async (page) => {
  await page.keyboard.press("Escape");
  await until(async () => !(await selected(page)), "Échap : image désélectionnée");
};

async function scenario(browser, base) {
  const { ctx, page, errors } = await newPage(browser, base);
  try {
    // Grande image sous l'emplacement du panneau d'options (à gauche de la scène).
    await dropFile(page, "#stage", "fond.png", rgbPng(560, 560, () => [200, 210, 230]), "image/png", [300, 350]);
    await waitAttr(page, "data-elements", "1");
    await press(page, "doigt", item("select"));
    // Premier choix loin du panneau : on lit où « Effacer le fond » apparaît.
    await tapStage(page, 440, 480);
    await until(() => selected(page), "image choisie au doigt, loin du panneau");
    const b = await page.locator(BG).boundingBox();
    check(b !== null, `« Effacer le fond » visible (${b && `${Math.round(b.x)},${Math.round(b.y)}`})`);
    const at = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
    await deselect(page);
    const onStage = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest("#stage") !== null, at);
    check(onStage, "image désélectionnée : le point de « Effacer le fond » est sur la scène, pas sur le panneau");

    // Le toucher : il choisit l'image, la section Image apparaît sous le doigt, son clic ne l'active pas.
    await tapAt(page, at.x, at.y);
    await until(() => selected(page), "toucher sous l'emplacement du panneau : image choisie");
    // Sans la garde, le clic fantôme ouvre la retouche, qui remplace la section Image : on attend l'un ou l'autre.
    await until(async () => (await page.locator(RETOUCHE).count()) > 0 || (await page.locator(BG).isVisible()), "section Image ou retouche visible");
    await frames(page); // le clic de compatibilité suit le relâché : il a eu lieu
    check((await page.locator(RETOUCHE).count()) === 0, "aucun clic fantôme : la retouche (Effacer le fond) reste fermée");
    const under = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest("[data-image-action]")?.getAttribute("data-image-action") ?? null, at);
    check(under === "panel-background", "« Effacer le fond » est apparu sous le doigt");

    // Le même bouton, touché pour de vrai, puis au clavier : la retouche s'ouvre.
    await press(page, "doigt", BG);
    await page.locator(RETOUCHE).waitFor({ state: "visible", timeout: 15000 });
    console.log("ok — toucher sur « Effacer le fond » : retouche ouverte");
    await press(page, "doigt", '[data-image-action="close"]');
    await page.locator(RETOUCHE).waitFor({ state: "detached", timeout: 15000 });
    if (!(await selected(page))) await tapStage(page, 440, 480);
    await press(page, "clavier", BG);
    await page.locator(RETOUCHE).waitFor({ state: "visible", timeout: 15000 });
    console.log("ok — Entrée sur « Effacer le fond » : retouche ouverte");
    check(errors.length === 0, `aucune erreur de page (${errors.join(" | ")})`);
  } finally {
    await ctx.close();
  }
}

async function main() {
  const dist = resolve(arg("--dist") ?? DIST);
  if (!existsSync(join(dist, "index.html"))) {
    console.error(`${LABEL} : ÉCHEC — ${dist} sans index.html : lancer d'abord scripts/verifier.sh`);
    return 1;
  }
  const pw = await loadPlaywright();
  if (!pw) {
    console.error(`${LABEL} : outil absent — Playwright introuvable`);
    return 2;
  }
  const server = await serve({ headers: { "Content-Security-Policy": coqueCsp() }, dist });
  const base = `http://127.0.0.1:${server.address().port}`;
  let browser = null;
  try {
    try {
      browser = await pw.chromium.launch({ args: ["--no-sandbox"] });
    } catch (e) {
      console.error(`${LABEL} : outil absent — Chromium de Playwright : ${e instanceof Error ? e.message.split("\n")[0] : e}`);
      return 2;
    }
    try {
      await scenario(browser, base);
    } catch (e) {
      // Un délai dépassé est rejoué une fois avant d'être jugé.
      if (!(e instanceof Echec) || !e.message.includes("(délai")) throw e;
      console.log(`délai dépassé, rejoué une fois (${e.message})`);
      await scenario(browser, base);
    }
    console.log(`${LABEL} : OK`);
    return 0;
  } catch (e) {
    console.error(`${LABEL} : ÉCHEC — ${e instanceof Echec ? e.message : e instanceof Error ? e.stack : e}`);
    return 1;
  } finally {
    await browser?.close();
    server.close();
  }
}

process.exitCode = await main();
