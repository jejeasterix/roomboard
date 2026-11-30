#!/usr/bin/env node
// Essai OI75 (retours de Jérôme sur la 0.1.1) au navigateur. Application construite (apps/web/dist, ou `--dist <dossier>`)
// servie avec la CSP de la coque, Chromium headless de Playwright, écran tactile, deviceScaleFactor 2, repli
// `?fichiers=repli`. Fichiers fabriqués ici (jamais téléchargés) : une diapositive en PDF (16:9, fond bleu, titre blanc,
// image RVBA à moitié transparente, posée par pdf-lib avec son masque doux) et un PNG à moitié transparent ; `--pdf <f>`
// prend un autre PDF de présentation (par exemple diapos.pptx converti par LibreOffice).
// 1. Diapositive importée « telle quelle » : la miniature de la barre Pages montre la page (du bleu), pas une page vide.
// 2. La même importée « modifiable » : des éléments ; au doigt, toucher le titre le sélectionne, le glisser le déplace ;
//    au clavier, la flèche droite le déplace encore ; la miniature montre la page. Contrôle de non-régression : un PDF
//    déposé était déjà modifiable ; le passage d'un .pptx converti par la coque est prouvé par open-export.test.ts,
//    workspace.test.ts et office.test.ts (LibreOffice réel).
// 3. PNG transparent déposé sur la page bleue : du bleu à l'écran dans sa moitié transparente.
// 4. Export PDF : la page sort peinte de sa couleur (rectangle plein bleu sous la superposition).
// `--captures <dossier>` : captures 2x (miniature, diapositive modifiable, PNG transparent) ; `--constat` : écarts notés
// sans arrêt (captures d'une version d'avant). Lancé par verifier.sh --e2e, sans option.
// Code de sortie : 0 réussi, 1 échec, 2 outil absent.
import { readFileSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { crc32, deflateSync, inflateSync } from "node:zlib";
import { DIST, Echec, ROOT, TAB, VIEWPORT, choosePdf, clickItem, coqueCsp, dropFile, foldOptions, frames, item, loadPlaywright, serve } from "./commun.mjs";

const LABEL = "OI75 retours 0.1.1";
const FIXED = new Date("2026-11-30T18:00:00.000Z");
const BLUE = [29, 78, 216];
const RED = [255, 0, 0];
const SIDE = '[data-island="pages"]';
const arg = (name) => {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
};

const chunk = (type, data) => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "latin1"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body) >>> 0);
  return Buffer.concat([len, body, crc]);
};
/** PNG RVBA 8 bits, `at(x, y)` → [r, g, b, a]. */
function rgbaPng(w, h, at) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const raw = Buffer.concat(
    Array.from({ length: h }, (_, y) => {
      const row = Buffer.alloc(1 + 4 * w);
      for (let x = 0; x < w; x++) row.set(at(x, y), 1 + 4 * x);
      return row;
    }),
  );
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}
/** Moitié gauche transparente (alpha 0), moitié droite rouge opaque. */
const halfPng = (w, h) => rgbaPng(w, h, (x) => (x < w / 2 ? [255, 0, 0, 0] : [255, 0, 0, 255]));

/** Diapositive 16:9 (720 × 405 pt) : fond bleu, titre blanc en haut à gauche, image à moitié transparente au centre. */
async function slidePdf() {
  const { PDFDocument, StandardFonts, rgb } = createRequire(join(ROOT, "apps", "web", "package.json"))("pdf-lib");
  const d = await PDFDocument.create();
  const p = d.addPage([720, 405]);
  p.drawRectangle({ x: 0, y: 0, width: 720, height: 405, color: rgb(BLUE[0] / 255, BLUE[1] / 255, BLUE[2] / 255) });
  p.drawText("RoomBoard diapo", { x: 40, y: 340, size: 32, font: await d.embedFont(StandardFonts.Helvetica), color: rgb(1, 1, 1) });
  p.drawImage(await d.embedPng(halfPng(200, 150)), { x: 260, y: 80, width: 200, height: 150 });
  return Buffer.from(await d.save());
}

async function scenario(page, cdp, url, { captures, tmp, pdf }) {
  const errors = [];
  const gaps = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("dialog", (d) => d.accept());
  // `--constat` (captures « avant » sur une version d'avant) : un écart est noté, l'essai continue, le code reste 1.
  const constat = process.argv.includes("--constat");
  const check = (cond, msg) => {
    if (!cond && !constat) throw new Echec(msg);
    if (!cond) gaps.push(msg);
    console.log(`${cond ? "ok" : "ÉCART"} — ${msg}`);
  };
  const settle = async (n = 4) => {
    for (let i = 0; i < n; i++) await frames(page);
  };
  const until = async (probe, msg, ms = 20000) => {
    const end = Date.now() + ms;
    for (;;) {
      if (await probe()) return check(true, msg);
      if (Date.now() > end) return check(false, msg);
      await frames(page);
    }
  };
  const attr = (name) => page.getAttribute("#stage", name);
  const touch = (type, list) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : list.map(([x, y], id) => ({ x: Math.round(x), y: Math.round(y), id })) });
  const tapAt = async (x, y) => {
    await touch("touchStart", [[x, y]]);
    await touch("touchEnd", []);
    await page.waitForTimeout(400); // un contact qui suit tout de suite un contact du protocole est perdu (gestes.mjs)
    await settle();
  };
  const dragAt = async (from, to, steps = 14) => {
    await touch("touchStart", [from]);
    for (let i = 1; i <= steps; i++) await touch("touchMove", [[from[0] + ((to[0] - from[0]) * i) / steps, from[1] + ((to[1] - from[1]) * i) / steps]]);
    await touch("touchEnd", []);
    await page.waitForTimeout(400); // un contact qui suit tout de suite un contact du protocole est perdu (gestes.mjs)
    await settle();
  };
  const tapSel = async (sel) => {
    const b = await page.locator(sel).first().boundingBox();
    if (b === null) throw new Echec(`introuvable : ${sel}`);
    await tapAt(b.x + b.width / 2, b.y + b.height / 2);
  };
  /** Couleur d'un point de la page (px CSS), lue dans `#scene`. */
  const pixel = (x, y) =>
    page.evaluate(([x, y]) => {
      const s = document.querySelector("#scene");
      const r = s.getBoundingClientRect();
      const k = s.width / r.width;
      const g = document.createElement("canvas");
      g.width = 1;
      g.height = 1;
      const c = g.getContext("2d");
      c.drawImage(s, (x - r.left) * k, (y - r.top) * k, 1, 1, 0, 0, 1, 1);
      return [...c.getImageData(0, 0, 1, 1).data].slice(0, 3);
    }, [x, y]);
  const near = (c, rgb, tol = 30) => c.every((v, i) => Math.abs(v - rgb[i]) <= tol);
  const camera = async () => {
    const [zoom, tx, ty] = ((await attr("data-camera")) ?? "").split(",").map(Number);
    return { zoom, tx, ty };
  };
  const screen = async (wx, wy) => {
    const c = await camera();
    return [wx * c.zoom + c.tx, wy * c.zoom + c.ty];
  };
  const bounds = async () => ((await attr("data-bounds")) ?? "").split(",").map(Number);
  /** Part de pixels bleus de la miniature de la page `n` (image de la barre Pages, décodée dans la page). */
  const thumbBlue = (n) =>
    page.evaluate(
      async ([n, blue]) => {
        const img = document.querySelector(`.rb-pages-list [data-page="${n}"] img`);
        if (!img || !img.complete || img.naturalWidth === 0) return 0;
        const c = document.createElement("canvas");
        c.width = img.naturalWidth;
        c.height = img.naturalHeight;
        const g = c.getContext("2d");
        g.drawImage(img, 0, 0);
        const d = g.getImageData(0, 0, c.width, c.height).data;
        let hit = 0;
        for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - blue[0]) < 40 && Math.abs(d[i + 1] - blue[1]) < 40 && Math.abs(d[i + 2] - blue[2]) < 40) hit++;
        return hit / (d.length / 4);
      },
      [n, BLUE],
    );
  const openPages = async () => {
    if ((await page.getAttribute(SIDE, "data-collapsed")) === "1") await tapSel(`${SIDE} [data-island-collapse]`);
    const tabBtn = page.locator(`${SIDE} [data-side-tab="pages"]`);
    if ((await tabBtn.count()) > 0 && (await tabBtn.getAttribute("aria-selected")) !== "true") await tapSel(`${SIDE} [data-side-tab="pages"]`);
    await settle();
  };
  /** Barre Pages repliée : ouverte, elle couvre le haut gauche de la page (ses boutons prendraient les touches). */
  const foldPages = async () => {
    if ((await page.getAttribute(SIDE, "data-collapsed")) !== "1") await tapSel(`${SIDE} [data-island-collapse]`);
    await settle();
  };
  const importPdf = async (mode) => {
    const before = await page.locator(TAB).count();
    await dropFile(page, "#stage", "diapo.pdf", pdf, "application/pdf", [640, 450]);
    await choosePdf(page, mode);
    await page.waitForFunction((n) => document.querySelectorAll('[role="tab"][data-tab]').length === n, before + 1, { timeout: 30000 });
    await settle(10);
  };
  const shot = async (name) => {
    if (captures === undefined) return;
    await settle(6);
    const path = join(captures, name);
    await page.screenshot({ path });
    console.log(`capture : ${path}`);
  };

  await foldOptions(page);
  await page.goto(url);
  await page.waitForSelector('#stage[data-ready="1"]', { timeout: 30000 });
  await settle();

  // 1. « Garder la page telle quelle » : la miniature montre la diapositive.
  await importPdf("page");
  await openPages();
  await until(async () => (await thumbBlue(1)) > 0.3, "1 : import « tel quel » : la miniature de la barre Pages montre la diapositive (plus de 30 % de bleu)");
  await shot("miniature-page.png");

  // 2. « Pouvoir modifier » : texte sélectionné et déplacé au doigt, puis au clavier.
  await foldPages();
  await importPdf("editable");
  const count = Number(await attr("data-elements"));
  check(count >= 2, `2 : import modifiable : ${count} éléments (titre et image), pas une image figée`);
  await tapSel(item("select"));
  // Titre : de 40 pt à 300 pt environ, haut 340 + 32 pt sur 405 ; la page fait 1920 unités pour 720 pt. Point touché vers
  // sa droite : à gauche, le panneau d'options ouvert par la sélection le couvre.
  const k = 1920 / 720;
  const title = await screen(260 * k, (405 - 350) * k);
  await tapAt(...title);
  await until(async () => (await attr("data-selection")) === "1", "2 : au doigt, toucher le titre le sélectionne");
  const b0 = await bounds();
  await page.waitForTimeout(600); // au-delà du double toucher : le glissé déplace, il n'ouvre pas la saisie du texte
  await dragAt(title, [title[0] + 120, title[1] + 80]);
  const b1 = await bounds();
  check(b1[0] - b0[0] > 50 && b1[1] - b0[1] > 30, `2 : au doigt, le titre glissé se déplace (${Math.round(b1[0] - b0[0])}, ${Math.round(b1[1] - b0[1])})`);
  await page.keyboard.press("ArrowRight");
  await settle();
  const b2 = await bounds();
  check(b2[0] > b1[0], `2 : au clavier, la flèche droite le déplace encore (${Math.round(b2[0] - b1[0])})`);
  await openPages();
  await until(async () => (await thumbBlue(1)) > 0.3, "2 : la miniature de la diapositive modifiable montre la page");
  await shot("diapo-modifiable.png");
  await foldPages();

  // 3. PNG transparent déposé sur la page bleue.
  await tapAt(...(await screen(1700, 950)));
  const before = Number(await attr("data-elements"));
  await dropFile(page, "#stage", "transparent.png", halfPng(200, 150), "image/png", [900, 700]);
  await page.waitForFunction((n) => Number(document.querySelector("#stage")?.getAttribute("data-elements")) === n, before + 1, { timeout: 15000 });
  await settle(10);
  await tapAt(...(await screen(1700, 950))); // toucher le vide : rien de sélectionné, aucune poignée sur l'image
  // Boîte de l'image : la dernière posée, autour du point de dépôt ; moitié gauche lue à 25 %, moitié droite à 75 %.
  const c = await camera();
  const w = 200 * c.zoom;
  check(near(await pixel(900 - w / 4, 700), BLUE), "3 : moitié transparente du PNG : la page bleue se voit à l'écran");
  check(near(await pixel(900 + w / 4, 700), RED), "3 : moitié opaque du PNG : rouge");
  await shot("png-transparent.png");

  // 4. Export PDF : la page sort de sa couleur.
  const dl = page.waitForEvent("download");
  await clickItem(page, "export-pdf");
  const file = join(tmp, "export.pdf");
  await (await dl).saveAs(file);
  const bytes = await readFile(file);
  const text = bytes.toString("latin1");
  const streams = [...text.matchAll(/stream\r?\n([\s\S]*?)endstream/g)].map((m) => {
    const raw = Buffer.from(m[1], "latin1");
    try {
      return inflateSync(raw).toString("latin1");
    } catch {
      return raw.toString("latin1");
    }
  });
  check(streams.some((s) => /0\.11\d* 0\.30\d* 0\.84\d* rg[\s\S]*\nh\nf\n/.test(s)), "4 : export PDF : rectangle plein bleu de la page sous la superposition");
  check(errors.length === 0, `aucune erreur de page${errors.length > 0 ? ` : ${errors.join(" | ")}` : ""}`);
  if (gaps.length > 0) throw new Echec(`${gaps.length} écart(s) : ${gaps.join(" ; ")}`);
}

async function main() {
  const pw = await loadPlaywright();
  if (!pw) {
    console.error(`${LABEL} : outil absent — Playwright introuvable`);
    return 2;
  }
  const dist = arg("--dist") === undefined ? DIST : resolve(arg("--dist"));
  const capturesArg = arg("--captures");
  const captures = capturesArg === undefined ? undefined : resolve(capturesArg);
  if (captures !== undefined) await mkdir(captures, { recursive: true });
  const pdf = arg("--pdf") === undefined ? await slidePdf() : readFileSync(resolve(arg("--pdf")));
  const server = await serve({ headers: { "Content-Security-Policy": coqueCsp() }, dist });
  const tmp = await mkdtemp(join(tmpdir(), "roomboard-oi75-"));
  let browser = null;
  try {
    try {
      browser = await pw.chromium.launch({ args: ["--no-sandbox", "--force-color-profile=srgb"] });
    } catch (e) {
      console.error(`${LABEL} : outil absent — Chromium de Playwright : ${e instanceof Error ? e.message.split("\n")[0] : e}`);
      return 2;
    }
    const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 2, hasTouch: true, acceptDownloads: true });
    const external = [];
    await context.route("**/*", (route) => {
      const u = new URL(route.request().url());
      if (u.hostname === "127.0.0.1") return route.continue();
      external.push(u.href);
      return route.abort();
    });
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await page.clock.setFixedTime(FIXED);
    await scenario(page, cdp, `http://127.0.0.1:${server.address().port}/?fichiers=repli`, { captures, tmp, pdf });
    if (external.length > 0) throw new Echec(`requêtes hors de 127.0.0.1 : ${external.join(", ")}`);
    console.log(`${LABEL} : OK`);
    return 0;
  } catch (e) {
    console.error(`${LABEL} : ÉCHEC — ${e instanceof Echec ? e.message : e instanceof Error ? e.stack : e}`);
    return 1;
  } finally {
    await browser?.close();
    server.close();
    await rm(tmp, { recursive: true, force: true });
  }
}

process.exitCode = await main();
