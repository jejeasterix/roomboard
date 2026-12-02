#!/usr/bin/env node
// Essai OJ9 « effets d'image » au navigateur : filtre, saturation, flou, coins arrondis, ombre et contour posés par le
// panneau de retouche, au doigt d'abord (contexte `hasTouch`, taps) puis une fois au clavier (flèches). Application
// construite (apps/web/dist) servie avec la CSP de la coque, Chromium headless, repli (`?fichiers=repli`), heure figée.
// Image fabriquée ici (moitié gauche bleue, moitié droite jaune), jamais téléchargée. Oracles : pixels de `#scene`
// (teinte sépia, coin transparent, contour de la couleur choisie), attributs de `#stage`, PDF exporté relu en Node (images
// embarquées comparées à celles du PDF exporté avant les effets). Aucune requête hors de 127.0.0.1.
// Code de sortie : 0 réussi, 1 échec, 2 outil absent.
// Usage : node scripts/essais/oj9-image-navigateur.mjs [--captures <dossier>]
// (--captures : captures 2x du panneau avant et après, bureau 1440×900 et iPad 820×1180, dans <dossier> ; sans option,
// aucune capture et rien n'est écrit dans le dépôt).
import { createHash } from "node:crypto";
import { existsSync, mkdirSync } from "node:fs";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { DIST, Echec, ROOT, TAB, VIEWPORT, clickItem, coqueCsp, dropFile, foldOptions, frames, gitSha, item, loadPlaywright, rgbPng, serve, stageBox, stageMouse } from "./commun.mjs";

const LABEL = "OJ9 image";
const FIXED = new Date("2026-11-20T08:00:00.000Z");
const web = createRequire(join(ROOT, "apps", "web", "package.json"));
const W = 200;
const H = 150;
const BLUE = [60, 130, 220];
const YELLOW = [230, 200, 40];
const RED = [250, 82, 82]; // « #fa5252 », nuance de la palette de couleurs
const DROP = [400, 360];
const CUTOUT_DROP = [900, 360];

/** 200 × 150 : moitié gauche bleue, moitié droite jaune (une arête franche au milieu, pour voir le flou). */
const twoTonePng = () => rgbPng(W, H, (x) => (x < W / 2 ? BLUE : YELLOW));

/** Outils d'une page : gestes de la scène, du panneau (doigt, clavier) et pixels de `#scene`. */
function kit(page, tmp) {
  const fr = () => frames(page);
  const mouse = stageMouse(page);
  const attr = (name) => page.getAttribute("#stage", name);
  const waitAttr = (name, v) =>
    page.waitForFunction(([n, w]) => document.querySelector("#stage")?.getAttribute(n) === w, [name, v], { timeout: 15000 }).catch(async () => {
      throw new Echec(`${name} attendu « ${v} », lu « ${await attr(name)} »`);
    });
  const until = async (probe, msg, ms = 15000) => {
    const end = Date.now() + ms;
    for (;;) {
      if (await probe()) {
        console.log(`ok — ${msg}`);
        return;
      }
      if (Date.now() > end) throw new Echec(msg);
      await fr();
    }
  };
  const camera = async () => {
    const [zoom, tx, ty] = ((await attr("data-camera")) ?? "").split(",").map(Number);
    return { zoom, tx, ty };
  };
  const screen = async ([wx, wy]) => {
    const c = await camera();
    return [wx * c.zoom + c.tx, wy * c.zoom + c.ty];
  };
  const box = async () => {
    const [x0, y0, x1, y1] = ((await attr("data-bounds")) ?? "").split(",").map(Number);
    const [bw, bh] = ((await attr("data-image")) ?? "").split("x").map(Number);
    return { x0, y0, x1, y1, bw, bh, s: (x1 - x0) / bw };
  };
  /** Point monde d'un point de la boîte affichée (pixels source). */
  const at = async ([dx, dy]) => {
    const b = await box();
    return [b.x0 + dx * b.s, b.y0 + dy * b.s];
  };
  /** Couleur [r, g, b, a] du pixel de `#scene` sous le point de la boîte affichée `d`. */
  const pixel = async (d) => {
    const [x, y] = await screen(await at(d));
    return page.$eval("#scene", (c, [px, py]) => {
      const sx = c.width / c.clientWidth;
      const sy = c.height / c.clientHeight;
      return Array.from(c.getContext("2d").getImageData(Math.round(px * sx), Math.round(py * sy), 1, 1).data);
    }, [x, y]);
  };
  const dist = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]));
  const sepiaLike = (p) => p[0] - p[2] > 15 && p[0] >= p[1] && p[1] >= p[2];
  /** Toucher (tap) un contrôle du panneau. */
  const tap = async (sel) => {
    await page.tap(sel);
    await fr();
  };
  const act = (id) => tap(`[data-image-action="${id}"]`);
  const openPanel = async () => {
    await page.tap('button[data-selection-action="image"]');
    await page.waitForSelector("#image-retouche", { timeout: 5000 });
    await fr();
  };
  const readRange = (name) => page.$eval(`[data-image-input="${name}"]`, (el) => Number(el.value));
  /** Pose un curseur au doigt : tap à la fraction `f` de sa piste ; rend la valeur lue. */
  const tapRange = async (name, f) => {
    const sel = `[data-image-input="${name}"]`;
    await page.locator(sel).scrollIntoViewIfNeeded();
    const b = await page.locator(sel).boundingBox();
    if (b.height < 48) throw new Echec(`curseur « ${name} » : zone de prise de ${b.height} px (< 48)`);
    await page.touchscreen.tap(b.x + 12 + f * (b.width - 24), b.y + b.height / 2);
    await fr();
    return readRange(name);
  };
  const dropImage = async () => {
    await dropFile(page, "#stage", "deux-tons.png", twoTonePng(), "image/png", DROP);
    await waitAttr("data-elements", "1");
    await page.click(item("select"));
    await fr();
    await mouse.click(DROP[0], DROP[1]);
    await waitAttr("data-image", "200x150");
  };
  const download = async (click, name) => {
    const dl = page.waitForEvent("download");
    await click();
    const file = join(tmp, name);
    await (await dl).saveAs(file);
    return file;
  };
  return { fr, mouse, attr, waitAttr, until, camera, screen, box, at, pixel, dist, sepiaLike, tap, act, openPanel, readRange, tapRange, dropImage, download };
}

/** Empreintes des images embarquées d'un PDF (flux /Image, y compris dans les /Form), pour comparer deux exports. */
async function pdfImages(bytes) {
  const { PDFDocument, PDFName, PDFDict, PDFStream, PDFRawStream } = web("pdf-lib");
  const doc = await PDFDocument.load(bytes);
  const out = [];
  const seen = new Set();
  const walk = (resources) => {
    const xo = resources?.lookupMaybe(PDFName.of("XObject"), PDFDict);
    if (!xo) return;
    for (const k of xo.keys()) {
      const s = xo.lookup(k, PDFStream);
      if (seen.has(s)) continue;
      seen.add(s);
      const kind = String(s.dict.get(PDFName.of("Subtype")));
      if (kind === "/Image") {
        const raw = s instanceof PDFRawStream ? s.contents : s.getContents();
        out.push(createHash("sha256").update(raw).digest("hex").slice(0, 16));
      } else walk(s.dict.lookupMaybe(PDFName.of("Resources"), PDFDict));
    }
  };
  for (const p of doc.getPages()) walk(p.node.Resources());
  return out.sort();
}

async function scenario(page, url, { tmp }) {
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("dialog", (d) => d.accept());
  const check = (cond, msg) => {
    if (!cond) throw new Echec(msg);
    console.log(`ok — ${msg}`);
  };
  const k = kit(page, tmp);
  const { fr, attr, waitAttr, until, pixel, dist, sepiaLike, tap, act, openPanel, tapRange, readRange } = k;
  const press = async (key) => {
    await page.keyboard.press(key);
    await fr();
  };
  const exportPdf = async (name) => pdfImages(await readFile(await k.download(() => clickItem(page, "export-pdf"), name)));
  const saveTo = async (name) => k.download(() => page.keyboard.press("Control+s"), name);
  const openFile = async (file) => {
    const before = await page.locator(TAB).count();
    const chooser = page.waitForEvent("filechooser");
    await page.keyboard.press("Control+o");
    await (await chooser).setFiles(file);
    await page.waitForFunction((n) => document.querySelectorAll('[role="tab"][data-tab]').length === n, before + 1, { timeout: 15000 });
    await fr();
  };

  await foldOptions(page);
  await page.goto(url);
  await page.waitForSelector('#stage[data-ready="1"]', { timeout: 30000 });
  await fr();
  const c0 = await k.camera();
  const bgScreen = [1100, 560];
  const bgPoint = [(bgScreen[0] - c0.tx) / c0.zoom, (bgScreen[1] - c0.ty) / c0.zoom];
  await k.dropImage();
  const bg = await (async () => {
    const b = await k.box();
    return pixel([(bgPoint[0] - b.x0) / b.s, (bgPoint[1] - b.y0) / b.s]);
  })();
  const LEFT = [50, 75]; // quart gauche : bleu d'origine
  const RIGHT = [150, 75]; // quart droit : jaune d'origine
  const EDGE = [98, 75]; // à 2 px de l'arête bleu/jaune
  // Les poignées de sélection (8 px, au milieu de chaque bord et aux coins) se dessinent sur la scène : les points sondés les évitent.
  const CORNER = [10, 10];
  const SIDE = [23.4, 23.4]; // sur l'arc haut gauche (coins à 100 : rayon 75), au milieu de la bande du contour (rayon ~73)
  const original = await pixel(LEFT);
  check(original[2] > original[0] + 100, `S0 : image d'origine : quart gauche bleu (${original.slice(0, 3)})`);

  // Export de référence, avant tout effet.
  const before = await exportPdf("avant.pdf");
  check(before.length > 0, `S0 : PDF de référence : ${before.length} image(s) embarquée(s)`);

  // Panneau ouvert, au doigt (tap).
  await openPanel();
  check((await stageBox(page)).height >= 640, "S1 : panneau ouvert : scène >= 640 px");
  for (const sel of ['[data-image-filter="sepia"]', '[data-image-action="shadow"]', '[data-image-action="outline"]', '[data-image-action="apply"]']) {
    const b = await page.locator(sel).boundingBox();
    check(b.width >= 48 && b.height >= 48, `S1 : cible ${sel} : ${Math.round(b.width)} × ${Math.round(b.height)} px (>= 48)`);
  }
  // Vignette Sépia : un aperçu réel (canevas aux pixels non blancs) ou, à défaut, une pastille colorée ; jamais une case vide.
  const thumbInk = () =>
    page.$eval('[data-image-filter="sepia"] [data-thumb]', (el) => {
      if (el instanceof HTMLCanvasElement) {
        const d = el.getContext("2d").getImageData(0, 0, el.width, el.height).data;
        let n = 0;
        for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 0 && (d[i] < 245 || d[i + 1] < 245 || d[i + 2] < 245)) n++;
        return n / (d.length / 4);
      }
      const c = getComputedStyle(el).backgroundColor.match(/\d+/g)?.map(Number) ?? [255, 255, 255];
      return c[0] < 245 || c[1] < 245 || c[2] < 245 ? 1 : 0;
    });
  await until(async () => (await thumbInk()) > 0.5, "S1 : la vignette Sépia montre des pixels non blancs");
  await tap('[data-image-filter="sepia"]');
  await until(async () => sepiaLike(await pixel(LEFT)) && sepiaLike(await pixel(RIGHT)), "S1 : tap sur Sépia : les deux moitiés virent au sépia (rouge > vert > bleu)");
  check((await page.getAttribute('[data-image-filter="sepia"]', "aria-pressed")) === "true", "S1 : la vignette Sépia est enfoncée");
  const amount = await page.locator('[data-image-input="amount"]').count();
  check(amount === 1, "S1 : le curseur d'intensité apparaît avec un filtre");

  // Saturation, flou, coins : au doigt.
  const sat = await tapRange("saturation", 0.25);
  check(sat < -20 && sat > -80, `S2 : saturation au doigt : ${sat}`);
  const beforeBlur = await pixel(EDGE);
  const blur = await tapRange("blur", 0.6);
  check(blur >= 40 && blur <= 80, `S2 : flou au doigt : ${blur}`);
  await until(async () => dist(await pixel(EDGE), beforeBlur) >= 8, "S2 : le flou adoucit l'arête bleu/jaune (pixel voisin changé)");
  const corners = await tapRange("corners", 1);
  check(corners >= 90, `S2 : coins arrondis au doigt : ${corners}`);
  // Une fois au clavier : flèches sur le curseur de coins (au maximum : gauche puis droite).
  await page.focus('[data-image-input="corners"]');
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  const afterKeys = await readRange("corners");
  check(afterKeys === corners - 2, `S2 : flèches du clavier sur les coins : ${corners} → ${afterKeys}`);
  await page.keyboard.press("End");
  await fr();
  check((await readRange("corners")) === 100, "S2 : touche Fin : coins à 100");
  await until(async () => dist(await pixel(CORNER), bg) <= 12, "S2 : coin de l'image transparent (couleur de la page)");

  // Ombre et contour au doigt.
  await tap('[data-image-action="shadow"]');
  check((await page.getAttribute('[data-image-action="shadow"]', "aria-pressed")) === "true" && (await page.locator('[data-image-input="shadow-strength"]').count()) === 1, "S3 : tap sur Ombre : bascule enfoncée, curseurs visibles");
  await tap('[data-image-action="outline"]');
  await tapRange("outline-width", 0.55);
  await tap(`[data-image-outline-color="${"#fa5252"}"]`);
  await until(async () => dist(await pixel(SIDE), RED) <= 40, "S3 : contour de la couleur choisie au bord de l'image");
  await act("apply");
  await k.waitAttr("data-pixels", "pret");
  await until(async () => sepiaLike(await pixel(LEFT)) && dist(await pixel(CORNER), bg) <= 12 && dist(await pixel(SIDE), RED) <= 40, "S3 : Valider : sépia, coin transparent et contour toujours à l'écran");
  const written = [await pixel(LEFT), await pixel(RIGHT)];

  // Ctrl+Z, Ctrl+Y.
  await press("Control+z");
  await until(async () => (await pixel(LEFT))[2] > (await pixel(LEFT))[0] + 100 && dist(await pixel(CORNER), original) <= 40, "S4 : Ctrl+Z : image d'origine (bleu, coins carrés)");
  await press("Control+y");
  await until(async () => sepiaLike(await pixel(LEFT)) && dist(await pixel(CORNER), bg) <= 12 && dist(await pixel(SIDE), RED) <= 40, "S4 : Ctrl+Y : les effets reviennent");

  // Enregistrer, rouvrir : même rendu.
  const bounds = await attr("data-bounds");
  const centre = await k.at([100, 75]);
  await act("close");
  const file = await saveTo("oj9.roomboard");
  await openFile(file);
  await waitAttr("data-pixels", "pret");
  await page.click(item("select"));
  await fr();
  const [cx, cy] = await k.screen(centre);
  await k.mouse.click(cx, cy);
  await waitAttr("data-image", "200x150");
  check((await attr("data-bounds")) === bounds, `S5 : rouvert, même boîte (${bounds})`);
  await until(async () => {
    const [a, b] = [await pixel(LEFT), await pixel(RIGHT)];
    return dist(a, written[0]) <= 6 && dist(b, written[1]) <= 6 && dist(await pixel(CORNER), bg) <= 12 && dist(await pixel(SIDE), RED) <= 40;
  }, "S5 : enregistré puis rouvert : même rendu (sépia, coin transparent, contour)");

  // Le panneau montre les effets du document à l'ouverture.
  await openPanel();
  check((await page.getAttribute('[data-image-filter="sepia"]', "aria-pressed")) === "true" && (await page.getAttribute('[data-image-action="outline"]', "aria-pressed")) === "true" && (await readRange("corners")) === 100, "S5 : le panneau rouvert montre filtre, contour et coins du document");

  // Export PDF : une image différente de celle d'origine.
  const after = await exportPdf("apres.pdf");
  // L'export cuit les réglages de pixels (Worker, pleine résolution) : l'image embarquée n'est plus l'originale.
  check(JSON.stringify(after) !== JSON.stringify(before), `S6 : PDF exporté, image embarquée différente de l'original (${before.join(",")} → ${after.join(",")})`);

  // Rétablir l'original : tout s'efface.
  await act("restore");
  await until(async () => (await pixel(LEFT))[2] > (await pixel(LEFT))[0] + 100 && dist(await pixel(CORNER), BLUE) <= 40 && dist(await pixel(SIDE), RED) > 80, "S7 : « Rétablir l'original » : bleu d'origine, coins carrés, plus de contour");
  check((await page.getAttribute('[data-image-filter="none"]', "aria-pressed")) === "true" && (await page.locator('[data-image-input="shadow-strength"]').count()) === 0, "S7 : le panneau est revenu à zéro");

  // S8 : l'ombre ne se voit pas à travers les pixels transparents de l'image (PNG détouré : moitié droite transparente).
  await act("close");
  const cutout = rgbPng(W, H, (x) => (x < W / 2 ? [...BLUE, 255] : [0, 0, 0, 0]), 4);
  await dropFile(page, "#stage", "detoure.png", cutout, "image/png", CUTOUT_DROP);
  await waitAttr("data-elements", "2");
  await page.click(item("select"));
  await fr();
  await k.mouse.click(CUTOUT_DROP[0], CUTOUT_DROP[1]);
  await waitAttr("data-image", "200x150");
  await openPanel();
  await tap('[data-image-action="shadow"]');
  const hole = [150, 75]; // centre de la moitié transparente, à l'intérieur de la boîte
  await until(async () => dist(await pixel([50, 75]), BLUE) <= 40 && dist(await pixel(hole), bg) <= 6, "S8 : ombre posée, le centre de la zone transparente reste de la couleur de la page (pas assombri)");
  await until(async () => dist(await pixel([130, 153]), bg) > 6, "S8 : l'ombre se voit bien sous le bord de la boîte");
  check(errors.length === 0, `aucune erreur dans la page${errors.length > 0 ? ` : ${errors.join(" | ")}` : ""}`);
}

/** Captures 2x du panneau avant et après, bureau et iPad ; seulement avec `--captures <dossier>`. */
async function captures(browser, port, dir) {
  mkdirSync(dir, { recursive: true });
  for (const [name, viewport] of [["bureau", { width: 1440, height: 900 }], ["ipad", { width: 820, height: 1180 }]]) {
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: 2, hasTouch: true });
    await ctx.route("**/*", (route) => (new URL(route.request().url()).hostname === "127.0.0.1" ? route.continue() : route.abort()));
    const page = await ctx.newPage();
    try {
      await page.clock.setFixedTime(FIXED);
      await foldOptions(page);
      await page.goto(`http://127.0.0.1:${port}/?fichiers=repli`);
      await page.waitForSelector('#stage[data-ready="1"]', { timeout: 30000 });
      const k = kit(page, dir);
      await frames(page);
      await dropFile(page, "#stage", "deux-tons.png", twoTonePng(), "image/png", [Math.round(viewport.width / 3), 300]);
      await k.waitAttr("data-elements", "1");
      await page.click(item("select"));
      await k.mouse.click(Math.round(viewport.width / 3), 300);
      await k.waitAttr("data-image", "200x150");
      await k.openPanel();
      await frames(page);
      await page.screenshot({ path: join(dir, `oj9-${name}-avant.png`) });
      await k.tap('[data-image-filter="sepia"]');
      await k.tapRange("corners", 0.5);
      await k.tap('[data-image-action="shadow"]');
      await k.tap('[data-image-action="outline"]');
      await k.tap('[data-image-outline-color="#fa5252"]');
      await k.act("apply");
      await k.waitAttr("data-pixels", "pret");
      await frames(page);
      await page.screenshot({ path: join(dir, `oj9-${name}-apres-bas.png`) });
      // Haut du panneau : la rangée de filtres et les réglages.
      await page.evaluate(() => document.querySelector('[data-image-filter="none"]')?.scrollIntoView({ block: "center" }));
      await page.screenshot({ path: join(dir, `oj9-${name}-apres.png`) });
      console.log(`capture : ${join(dir, `oj9-${name}-avant.png`)} et -apres.png`);
    } finally {
      await ctx.close();
    }
  }
}

async function main() {
  console.log(`sha ${gitSha()}`);
  if (!existsSync(join(DIST, "index.html"))) {
    console.error(`${LABEL} : ÉCHEC — apps/web/dist absent : lancer d'abord scripts/verifier.sh (Wasm et application)`);
    return 1;
  }
  const pw = await loadPlaywright();
  if (!pw) {
    console.error(`${LABEL} : outil absent — Playwright introuvable (npx -y playwright@1.65.1 --version, ou PLAYWRIGHT_MODULE=…)`);
    return 2;
  }
  const at = process.argv.indexOf("--captures");
  const capDir = at >= 0 ? process.argv[at + 1] : undefined;
  if (at >= 0 && (capDir === undefined || capDir.startsWith("--"))) {
    console.error(`${LABEL} : ÉCHEC — --captures demande un dossier`);
    return 1;
  }
  const server = await serve({ headers: { "Content-Security-Policy": coqueCsp() } });
  const port = server.address().port;
  const tmp = await mkdtemp(join(tmpdir(), "roomboard-oj9-"));
  let browser = null;
  try {
    try {
      browser = await pw.chromium.launch({ args: ["--no-sandbox"] });
    } catch (e) {
      console.error(`${LABEL} : outil absent — Chromium de Playwright : ${e instanceof Error ? e.message.split("\n")[0] : e}`);
      return 2;
    }
    const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 1, hasTouch: true, acceptDownloads: true });
    const external = [];
    await context.route("**/*", (route) => {
      const u = new URL(route.request().url());
      if (u.hostname === "127.0.0.1") return route.continue();
      external.push(u.href);
      return route.abort();
    });
    const page = await context.newPage();
    await page.clock.setFixedTime(FIXED);
    await scenario(page, `http://127.0.0.1:${port}/?fichiers=repli`, { tmp });
    if (external.length > 0) throw new Echec(`requêtes hors de 127.0.0.1 : ${external.join(", ")}`);
    if (capDir !== undefined) await captures(browser, port, resolve(capDir));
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
