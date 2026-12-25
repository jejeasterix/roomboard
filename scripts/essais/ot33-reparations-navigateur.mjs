#!/usr/bin/env node
// OT33 : réparations courtes (revue OS90 : C2, C3, C6, C21, C27, OK42). Application construite servie en local, Chromium
// sans tête ; les styles calculés et les places sont lus dans la page.
// Code de sortie : 0 réussi, 1 échec, 2 outil absent.
// Usage : node scripts/essais/ot33-reparations-navigateur.mjs [--dist <build>]
import { spawn } from "node:child_process";
import { connect } from "node:net";
import { networkInterfaces } from "node:os";
import { join } from "node:path";
import { Echec, item, loadPlaywright, ROOT, serve } from "./commun.mjs";
import { attr, newPage, tapAt, waitAttr } from "./gestes.mjs";

const argv = process.argv.slice(2);
const flag = (name) => { const i = argv.indexOf(name); return i < 0 ? undefined : argv[i + 1]; };
const dist = flag("--dist");
const pw = await loadPlaywright();
if (!pw) { console.error("Playwright absent (cache npx)"); process.exit(2); }
const server = await serve(dist ? { dist } : {});
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await pw.chromium.launch({ args: ["--no-sandbox"] });
let failed = false;
const check = (cond, msg) => { if (!cond) throw new Echec(`échec — ${msg}`); console.log(`ok — ${msg}`); };
const tap = async (page, sel) => { const b = await page.locator(sel).first().boundingBox(); await tapAt(page, b.x + b.width / 2, b.y + b.height / 2); };

async function scenario(name, size, run) {
  const s = await newPage(browser, base, { size });
  try {
    await run(s.page);
    check(s.errors.length === 0, `${name} : aucune erreur dans la page${s.errors.length ? ` (${s.errors.join(" | ")})` : ""}`);
  } catch (e) {
    // Chaque point est essayé, même après un échec d'un autre.
    failed = true;
    console.error(e instanceof Echec ? e.message : `${name} : ${e.message.split("\n")[0]}`);
  } finally {
    await s.ctx.close();
  }
}

/** Contraste WCAG entre le texte et le fond propre de l'élément. */
const contrast = (page, sel) => page.locator(sel).first().evaluate((e) => {
  const lum = (c) => {
    const [r, g, b] = c.match(/[\d.]+/g).slice(0, 3).map((v) => { const x = Number(v) / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const s = getComputedStyle(e);
  const [a, b] = [lum(s.color), lum(s.backgroundColor)].sort((x, y) => y - x);
  return { ratio: (a + 0.05) / (b + 0.05), background: s.backgroundColor };
});

/** OK42 : connexion TCP acceptée sur `host:port` ? */
const accepts = (host, port) => new Promise((ok) => {
  const c = connect({ host, port });
  c.setTimeout(2000, () => { c.destroy(); ok(false); });
  c.on("connect", () => { c.destroy(); ok(true); });
  c.on("error", () => ok(false));
});
async function measureServer(args, port, run) {
  const child = spawn(process.execPath, [join(ROOT, "scripts", "essais", "oj83-detourage-mesure.mjs"), "--serveur", "--port", String(port), ...args], { stdio: "ignore" });
  try {
    for (let i = 0; i < 100 && !(await accepts("127.0.0.1", port)); i++) await new Promise((r) => setTimeout(r, 100));
    await run();
  } finally {
    child.kill();
  }
}

try {
  await scenario("C2", { width: 1280, height: 800 }, async (page) => {
    await tap(page, item("class-tools"));
    await tap(page, '[data-class-tool="web-page"]');
    await page.waitForSelector("[data-web-sheet]");
    const c = await contrast(page, "[data-web-sheet] .rb-web-primary");
    check(c.ratio >= 4.5, `C2 : « Poser » lisible (contraste ${c.ratio.toFixed(2)}:1, fond ${c.background})`);
    check(c.background === "rgb(96, 68, 235)", "C2 : « Poser » en violet, comme les autres boutons principaux");
  });

  for (const size of [{ width: 1280, height: 800 }, { width: 640, height: 400 }]) {
    await scenario(`C3 ${size.width}×${size.height}`, size, async (page) => {
      await tap(page, item("class-tools"));
      const box = await page.locator("[data-class-tools]").boundingBox();
      check(box.y >= 0 && box.y + box.height <= size.height, `C3 : la boîte tient dans la fenêtre ${size.width}×${size.height} (haut ${box.y}, hauteur ${box.height})`);
      const last = page.locator("[data-class-tool]").last();
      await last.scrollIntoViewIfNeeded();
      const b = await last.boundingBox();
      check(b.y >= 0 && b.y + b.height <= size.height, "C3 : la dernière vignette s'atteint en faisant défiler");
    });
  }

  await scenario("C3 fenêtre réduite", { width: 1280, height: 800 }, async (page) => {
    await tap(page, item("class-tools"));
    await page.setViewportSize({ width: 640, height: 400 });
    await page.waitForTimeout(300);
    const box = await page.locator("[data-class-tools]").boundingBox();
    check(box.y >= 0 && box.y + box.height <= 400, `C3 : planche ouverte puis fenêtre réduite : elle tient (haut ${box.y}, hauteur ${box.height})`);
  });

  await scenario("C6", { width: 1280, height: 800 }, async (page) => {
    await tap(page, item("rect"));
    await page.mouse.move(500, 350);
    await page.mouse.down();
    await page.mouse.move(700, 450, { steps: 4 });
    await page.mouse.up();
    await waitAttr(page, "data-elements", "1");
    await page.keyboard.press("Escape");
    await tap(page, item("pen"));
    await waitAttr(page, "data-selection", "0");
    await page.keyboard.press("Control+a");
    await page.waitForTimeout(200);
    check((await attr(page, "data-selection")) === "1", "C6 : Ctrl+A choisit l'élément de la page"); // data-selection : un compte
    check((await page.evaluate(() => getSelection().toString())) === "", "C6 : aucun texte de l'interface surligné");
    check((await page.evaluate(() => getComputedStyle(document.querySelector("button")).userSelect)) === "none", "C6 : le texte de l'interface n'est pas sélectionnable");
    await tap(page, item("class-tools"));
    await tap(page, '[data-class-tool="web-page"]');
    await page.fill("#rb-web-field", "abc def");
    await page.locator("#rb-web-field").press("Control+a");
    check((await page.locator("#rb-web-field").evaluate((e) => e.value.slice(e.selectionStart, e.selectionEnd))) === "abc def", "C6 : dans un champ, Ctrl+A choisit son texte");
  });

  await scenario("C27", { width: 1920, height: 1080 }, async (page) => {
    await tap(page, item("rect"));
    await page.waitForSelector(".rb-opt-head");
    const x = await page.locator(".rb-options .rb-opt-head > .rb-icon").evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().x)));
    check(x.length >= 2 && new Set(x).size === 1, `C27 : chevrons alignés (${x.join(" ")})`);
  });

  await scenario("C21", { width: 1920, height: 1080 }, async (page) => {
    await tap(page, item("rect"));
    const odd = async () => page.evaluate(() => {
      const font = getComputedStyle(document.body).fontFamily;
      return [...document.querySelectorAll("button")].filter((b) => b.textContent.trim() !== "" && getComputedStyle(b).fontFamily !== font).map((b) => b.textContent.trim().slice(0, 30));
    });
    let other = await odd();
    check(other.length === 0, `C21 : boutons à texte dans la police de l'interface (${other.join(" | ")})`);
    await tap(page, item("class-tools"));
    await tap(page, '[data-class-tool="timer"]');
    other = await odd();
    check(other.length === 0, `C21 : fenêtre du minuteur comprise (${other.join(" | ")})`);
  });

  await measureServer([], 18733, async () => {
    check(await accepts("127.0.0.1", 18733), "OK42 : --serveur répond sur cette machine");
    const lan = Object.values(networkInterfaces()).flat().find((a) => a && a.family === "IPv4" && !a.internal)?.address;
    if (lan) check(!(await accepts(lan, 18733)), "OK42 : --serveur seul n'écoute pas sur le réseau local");
    else console.log("lu — OK42 : aucune adresse réseau sur cette machine, refus non essayé");
  });
} catch (e) {
  failed = true;
  console.error(e instanceof Echec ? e.message : e);
} finally {
  await browser.close();
  server.close();
}
console.log(failed ? "OT33 : ÉCHEC" : "OT33 : OK");
process.exitCode = failed ? 1 : 0;
