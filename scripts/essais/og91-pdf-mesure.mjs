#!/usr/bin/env node
// OG91 : fidélité d'un PDF importé « modifiable » comparée à la page « telle quelle » (même navigateur), page 1.
// Usage, depuis la racine du dépôt :
//   node scripts/essais/og91-pdf-mesure.mjs [--captures <dossier>] <fichier.pdf>
// Le fichier (chemin en argument) n'est jamais copié. Chaque mode est déposé dans un onglet neuf de l'application web servie ;
// la page 1 est cadrée en entier, prise en 2x, réduite à la taille de la page en points dans le navigateur, puis comparée
// en SSIM (ssimOf, luminance). Chevauchements (H2-9) : deux textes non tournés de la page 1 dont le recouvrement dépasse
// 2 en hauteur et la moitié de la plus étroite en largeur. Sortie : une ligne
// `| fichier | SSIM page 1 | textes | justifiés refluées | chevauchements |`. Code : 0 réussi, 1 échec, 2 outil absent.
// Jamais appelé par scripts/verifier.sh (le fichier n'est pas dans le dépôt).
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";
import { choosePdf, DIST, dropFile, frames, gitSha, item, loadPlaywright, serve, ssimOf } from "./commun.mjs";
import { spawnSync } from "node:child_process";
import { BIN } from "./gestes.mjs";

const LABEL = "OG91 mesure PDF";
const VIEWPORT = { width: 1400, height: 1500 };
const args = process.argv.slice(2);
let capDir = null;
let file = null;
for (let i = 0; i < args.length; i++) {
  if (args[i] === "--captures") capDir = resolve(args[++i]);
  else file = args[i];
}

async function open(browser, base, bytes, name, mode) {
  const ctx = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 2, acceptDownloads: true });
  const page = await ctx.newPage();
  page.on("dialog", (d) => d.accept());
  await page.addInitScript(() => window.localStorage.setItem("roomboard.options-sections", "{}"));
  await page.goto(`${base}/?fichiers=repli`);
  await page.waitForSelector('#stage[data-ready="1"]', { timeout: 30000 });
  await frames(page);
  await dropFile(page, "#stage", name, bytes, "application/pdf");
  await choosePdf(page, mode);
  await page.waitForFunction(() => Number(document.querySelector("#stage")?.getAttribute("data-elements")) >= 0 && document.querySelector("#stage")?.getAttribute("data-page")?.startsWith("1/"), null, { timeout: 120000 });
  await page.waitForTimeout(mode === "editable" ? 8000 : 3000);
  await page.click(item("fit-page"));
  await frames(page);
  await page.addStyleTag({ content: ".rb-island { visibility: hidden !important; }" });
  await frames(page);
  await frames(page);
  return { ctx, page };
}
async function pageShot(page, pdfW, pdfH) {
  const [zoom, tx, ty] = (await page.getAttribute("#stage", "data-camera")).split(",").map(Number);
  const st = await page.locator("#stage").boundingBox();
  const w = 1920 * zoom;
  return page.screenshot({ clip: { x: st.x + tx, y: st.y + ty, width: w, height: (w * pdfH) / pdfW }, animations: "disabled", caret: "hide" });
}

async function main() {
  if (file === null || !existsSync(file)) {
    console.error(`${LABEL} : ÉCHEC — usage : node scripts/essais/og91-pdf-mesure.mjs [--captures <dossier>] <fichier.pdf>`);
    return 1;
  }
  if (!existsSync(join(DIST, "index.html"))) {
    console.error(`${LABEL} : ÉCHEC — ${DIST}/index.html absent`);
    return 1;
  }
  const pw = await loadPlaywright();
  if (!pw) {
    console.error(`${LABEL} : outil absent — Playwright introuvable`);
    return 2;
  }
  const bytes = readFileSync(file);
  const name = basename(file);
  const server = await serve();
  const base = `http://127.0.0.1:${server.address().port}`;
  const tmp = mkdtempSync(join(tmpdir(), "og91m-"));
  let browser = null;
  try {
    browser = await pw.chromium.launch({ args: ["--no-sandbox", "--disable-lcd-text", "--force-color-profile=srgb"] });
    // Taille de la page 1 en points : par pdf.js, relue dans le navigateur de l'application (le module est dans le dépôt web).
    const mode = {};
    const shots = {};
    for (const m of ["page", "editable"]) {
      const h = await open(browser, base, bytes, name, m);
      mode[m] = h;
    }
    // Rapport hauteur/largeur de la page 1 : celui de l'élément page de l'état enregistré.
    const dl = mode.editable.page.waitForEvent("download");
    await mode.editable.page.keyboard.press("ControlOrMeta+s");
    const savedFile = join(tmp, "m-editable.roomboard");
    await (await dl).saveAs(savedFile);
    const r = spawnSync("node", [BIN, "run", savedFile, "--ops", "-"], { encoding: "utf8", input: `${JSON.stringify({ op: "state" })}\n`, maxBuffer: 1 << 30 });
    if (r.status !== 0) throw new Error(`roomboard state : code ${r.status} ${r.error ?? r.stderr}`);
    const st = JSON.parse(r.stdout.split("\n").find((l) => l.includes('"state"'))).state;
    const pg = st.pages[0].page;
    const els = st.pages[0].elements;
    for (const m of ["page", "editable"]) shots[m] = await pageShot(mode[m].page, pg.width, pg.height);
    const W = 612;
    const H = Math.round((612 * pg.height) / pg.width);
    const px = await mode.editable.page.evaluate(
      async ({ a, b, W, H }) => {
        const img = (b64) => createImageBitmap(new Blob([Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0))]));
        const [x, y] = await Promise.all([img(a), img(b)]);
        const pixels = (bmp) => {
          const c = new OffscreenCanvas(W, H);
          const g = c.getContext("2d");
          g.imageSmoothingEnabled = true;
          g.imageSmoothingQuality = "high";
          g.fillStyle = "#ffffff";
          g.fillRect(0, 0, W, H);
          g.drawImage(bmp, 0, 0, W, H);
          return Array.from(g.getImageData(0, 0, W, H).data);
        };
        return { a: pixels(x), b: pixels(y) };
      },
      { a: shots.page.toString("base64"), b: shots.editable.toString("base64"), W, H },
    );
    const ssim = ssimOf({ a: px.a, b: px.b, w: W, h: H });
    const texts = els.filter((e) => e.kind === "text");
    const justified = texts.filter((e) => e.look?.textAlign === "justify").length;
    const box = (e) => ({ x: e.transform[4], y: e.transform[5], w: e.text.boxWidth, h: e.text.boxHeight, rot: Math.abs(e.transform[1]) > 1e-6 || Math.abs(e.transform[2]) > 1e-6 });
    const bs = texts.map(box).filter((b) => !b.rot);
    let overlaps = 0;
    for (let i = 0; i < bs.length; i++)
      for (let j = i + 1; j < bs.length; j++) {
        const ow = Math.min(bs[i].x + bs[i].w, bs[j].x + bs[j].w) - Math.max(bs[i].x, bs[j].x);
        const oh = Math.min(bs[i].y + bs[i].h, bs[j].y + bs[j].h) - Math.max(bs[i].y, bs[j].y);
        if (oh > 2 && ow > Math.min(bs[i].w, bs[j].w) / 2) overlaps++;
      }
    if (capDir !== null) {
      mkdirSync(capDir, { recursive: true });
      writeFileSync(join(capDir, "og91-tracemonkey-modifiable.png"), shots.editable);
      writeFileSync(join(capDir, "og91-tracemonkey-telle-quelle.png"), shots.page);
    }
    console.log(`sha ${gitSha()}`);
    console.log("| fichier | SSIM page 1 | textes | justifiés refluées | chevauchements |");
    console.log("|---|---|---|---|---|");
    console.log(`| ${name} | ${ssim.toFixed(3)} | ${texts.length} | ${justified} | ${overlaps} |`);
    for (const m of Object.values(mode)) await m.ctx.close();
    return 0;
  } catch (e) {
    console.error(`${LABEL} : ÉCHEC — ${e instanceof Error ? e.stack : e}`);
    return 1;
  } finally {
    await browser?.close();
    server.close();
    rmSync(tmp, { recursive: true, force: true });
  }
}

process.exit(await main());
