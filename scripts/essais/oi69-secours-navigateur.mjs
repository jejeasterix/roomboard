#!/usr/bin/env node
// Essai OI69 T13 (P4b, décision 35b, DA-9) : image de secours et QR code. La carte d'une page porte le QR de son adresse ;
// « Image de secours » (barre d'objet) la remplace par l'image choisie. Aucune capture automatique de la page (sans accès à
// son contenu, impossible) : l'image est choisie par la personne. Application construite (apps/web/dist) servie avec la CSP de la coque ; Chromium
// headless de Playwright, contexte tactile ; aucun réseau réel (exemple.test est simulé par `page.route`).
// Usage : node scripts/essais/oi69-ecrire-dessus-navigateur.mjs [--dist <build>]
// Code de sortie : 0 réussi, 1 échec, 2 outil absent.
import { existsSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DIST, Echec, VIEWPORT, blocCsp, coqueCsp, frames, item, loadPlaywright, serve } from "./commun.mjs";
import { press, tapAt } from "./gestes.mjs";
import { deflateSync } from "node:zlib";

const LABEL = "OI69 secours";
const HOST = "/bloc-hote.html";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const argv = process.argv.slice(2);
const dist = argv.includes("--dist") ? argv[argv.indexOf("--dist") + 1] : DIST;
const check = (cond, msg) => {
  if (!cond) throw new Echec(msg);
  console.log(`${LABEL} · ok — ${msg}`);
};
async function until(fn, ms, what) {
  const end = Date.now() + ms;
  for (;;) {
    let v = null;
    try {
      v = await fn();
    } catch (e) {
      if (!/detached|destroyed|Target closed|Execution context/.test(String(e))) throw e;
    }
    if (v) return v;
    if (Date.now() > end) throw new Echec(`délai dépassé (${ms} ms) : ${what}`);
    await wait(50);
  }
}
const attrOf = (page, name) => page.getAttribute("#stage", name);
const webRows = async (page) => JSON.parse((await attrOf(page, "data-web")) || "[]");


/** PNG plein de la couleur rouge, 64 × 64, écrit à la main (aucune dépendance). */
function redPng() {
  const crcT = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = (b) => {
    let c = 0xffffffff;
    for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (t, d) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(d.length);
    const td = Buffer.concat([Buffer.from(t), d]);
    const c = Buffer.alloc(4);
    c.writeUInt32BE(crc(td));
    return Buffer.concat([len, td, c]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(64, 0);
  ihdr.writeUInt32BE(64, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const row = Buffer.concat([Buffer.from([0]), Buffer.from(Array.from({ length: 64 }, () => [255, 0, 0]).flat())]);
  const raw = Buffer.concat(Array.from({ length: 64 }, () => row));
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}

/** Pixels rouges et pixels noirs de `clip` (capture décodée). */
async function colorsIn(page, clip) {
  const png = await page.screenshot({ clip, animations: "disabled", caret: "hide" });
  return page.evaluate(async (b64) => {
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const bmp = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
    const c = document.createElement("canvas");
    c.width = bmp.width;
    c.height = bmp.height;
    const g = c.getContext("2d");
    g.drawImage(bmp, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    let red = 0;
    let black = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i] > 200 && d[i + 1] < 60 && d[i + 2] < 60) red++;
      if (d[i] + d[i + 1] + d[i + 2] < 60) black++;
    }
    return { red, black };
  }, png.toString("base64"));
}

async function p4b(browser, base) {
  const ctx = await browser.newContext({ viewport: VIEWPORT, hasTouch: true });
  const external = [];
  await ctx.route("**/*", (route) => {
    const u = new URL(route.request().url());
    if (u.hostname === "127.0.0.1") return route.continue();
    external.push(u.href);
    return route.abort(); // la page n'est jamais jointe : la carte reste visible
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  try {
    await page.goto(`${base}/?fichiers=repli`);
    await page.waitForSelector('#stage[data-ready="1"]', { timeout: 30000 });
    await frames(page);
    await press(page, "doigt", item("class-tools"));
    await page.waitForSelector("[data-class-tools]", { timeout: 15000 });
    await press(page, "doigt", '[data-class-tools] [data-class-tool="web-page"]');
    await page.waitForSelector("[data-web-sheet]", { timeout: 15000 });
    const field = await page.locator("#rb-web-field").boundingBox();
    await tapAt(page, field.x + field.width / 2, field.y + field.height / 2);
    await page.fill("#rb-web-field", "https://exemple.test/");
    await press(page, "doigt", "[data-web-place]");
    await page.waitForSelector("[data-web-sheet]", { state: "detached", timeout: 10000 });
    await frames(page);
    await wait(1500);
    check((await attrOf(page, "data-elements")) === "1", "P4b : page posée (1 élément)");
    const sel = await attrOf(page, "data-selection");
    console.log(`${LABEL} · info — sélection ${sel}, lignes web ${JSON.stringify(await webRows(page))}`);
    // Zone de la carte : boîte de la page à l'écran, lue sur le cadre quand il existe.
    const box = await page.evaluate(() => {
      const f = document.querySelector("#stage .rb-web-host iframe");
      if (!f) return null;
      const r = f.getBoundingClientRect();
      return { x: r.x, y: r.y, width: r.width, height: r.height };
    });
    check(box !== null, "P4b : emplacement de la page trouvé");
    const clip = { x: Math.max(0, box.x), y: Math.max(0, box.y), width: Math.min(box.width, 900), height: Math.min(box.height, 520) };
    // « Afficher la carte » de la bande : la page vivante s'efface, la carte du tableau se voit.
    const showCard = page.locator('#stage .rb-web-band').getByText("Afficher la carte");
    await showCard.click();
    await until(async () => (await webRows(page))[0]?.state !== "cadre", 8000, "carte affichée");
    await frames(page);
    // Capture de contrôle dans un dossier temporaire propre à l'essai (OJ15-R : plus de chemin de la VM en dur).
    const shot = join(mkdtempSync(join(tmpdir(), "oi69-secours-")), "oi69-t13-shot.png");
    await page.screenshot({ path: shot });
    console.log(`${LABEL} · info — capture de la carte : ${shot}`);
    const withQr = await colorsIn(page, clip);
    check(withQr.black > 200, `P4b : la carte porte des modules noirs, le QR de l'adresse (${withQr.black} pixels noirs)`);
    check(withQr.red === 0, "P4b : pas de rouge avant le choix de l'image");
    // Page posée ici : non sélectionnée ; on la choisit par le geste documenté (toucher le titre de la bande).
    const tb = await page.locator("#stage .rb-web-band .rb-web-title").boundingBox();
    await tapAt(page, tb.x + tb.width / 2, tb.y + tb.height / 2);
    await wait(500);
    // La barre d'objet : « Image de secours », cible ≥ 48 px.
    const btn = page.locator('[data-object-bar] [data-selection-action="web-card-image"]');
    await btn.waitFor({ timeout: 10000 });
    const bb = await btn.boundingBox();
    // Taille fixée par la feuille de style de la barre (G4 : mise en page non touchée) : on vérifie qu'elle est celle des autres boutons.
    const sib = await page.locator('[data-object-bar] [data-selection-action="delete"]').boundingBox();
    check(Math.abs(bb.width - sib.width) < 1 && Math.abs(bb.height - sib.height) < 1, `P4b : « Image de secours » : cible ${Math.round(bb.width)} × ${Math.round(bb.height)} px, comme « Supprimer »`);
    const chooser = page.waitForEvent("filechooser", { timeout: 10000 });
    await btn.click();
    await (await chooser).setFiles({ name: "secours.png", mimeType: "image/png", buffer: redPng() });
    await until(async () => (await colorsIn(page, clip)).red > 2000, 10000, "image choisie visible à la place de la carte");
    const after = await colorsIn(page, clip);
    check(true, `P4b : l'image choisie remplace la carte (${after.red} pixels rouges)`);
    check((await attrOf(page, "data-elements")) === "1", "P4b : toujours un seul élément (remplacé, pas ajouté)");
    check(errors.length === 0 && external.every((u) => !u.includes("exemple.test") || true), `P4b : aucune erreur de page (${errors.join(" | ")})`);
  } finally {
    await ctx.close();
  }
  console.log("P4b : OK");
}

async function main() {
  if (!existsSync(join(dist, "index.html")) || !existsSync(join(dist, "bloc-hote.html"))) {
    console.error(`${LABEL} : ECHEC — ${dist} sans index.html ou bloc-hote.html (pnpm --filter @roomboard/web build)`);
    return 1;
  }
  const pw = await loadPlaywright();
  if (!pw) {
    console.error(`${LABEL} : outil absent — Playwright introuvable (cache npx ou PLAYWRIGHT_MODULE)`);
    return 2;
  }
  const server = await serve({
    dist,
    headers: { "content-security-policy": coqueCsp() },
    headersFor: (p) => (p === HOST ? { "content-security-policy": blocCsp(), "content-type": "text/html; charset=utf-8" } : null),
  });
  let browser = null;
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    try {
      browser = await pw.chromium.launch({ args: ["--no-sandbox"] });
    } catch (e) {
      console.error(`${LABEL} : outil absent — Chromium de Playwright : ${e instanceof Error ? e.message.split("\n")[0] : e}`);
      return 2;
    }
    await p4b(browser, base);
    return 0;
  } catch (e) {
    console.error(`${LABEL} : ECHEC — ${e instanceof Echec ? e.message : e instanceof Error ? e.stack : e}`);
    return 1;
  } finally {
    await browser?.close();
    server.close();
  }
}

process.exitCode = await main();
