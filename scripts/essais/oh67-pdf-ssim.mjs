#!/usr/bin/env node
// OH67 (cadrage oh67-tableaux-pdf, D27, DA5, S5) : fidélité de l'import modifiable d'un PDF, mesurée contre la page
// rendue par pdf.js, avant (application de la base, `--avant <dist>`, par dist-avant.sh) et après (apps/web/dist), dans
// la même passe. Usage, depuis la racine du dépôt :
//   node scripts/essais/oh67-pdf-ssim.mjs --avant <dist> [--captures <dossier>] <fichier.pdf>…
// Chaque PDF est déposé dans un onglet neuf de chaque application, « Pouvoir modifier le texte et les images » ; chaque
// page est cadrée par « Ajuster la page » (caméra lue sur #stage[data-camera], la même avant et après, sinon ÉCHEC),
// îlots masqués, découpe (0, 0)–(1920, 1920 h / w) prise en 2x. Référence : la page rendue par pdf.js (pdfjs-dist
// d'apps/web, même version que l'application) dans un onglet hors application, fond blanc, à la largeur de la prise ;
// les trois images y sont réduites à MESURE_W px et comparées par `ssimOf` (ssim.mjs). Éléments par page
// (#stage[data-elements]) avant → après ; tableaux et cases écrites par `roomboard state --pdf editable` (CLI de la
// tête) ; temps `pdf-extraction p<n>` et `pdf-pose p<n>` avant → après. Critère (D28, brief : « fidélité SSIM au moins
// égale à l'import d'aujourd'hui », T12) : chaque page, SSIM après ≥ avant, et par fichier la moyenne ; page sans tableau
// identique à 0,001 près. Code : 0 réussi, 1 échec, 2 outil absent. Jamais par verifier.sh.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { basename, dirname, join, resolve } from "node:path";
import { waitImported } from "./attente-pdf.mjs";
import { lossOf } from "./ssim.mjs";
import { choosePdf, clickItem, coqueCsp, DIST, dropFile, frames, gitSha, loadPlaywright, pageTo, pdfMeasures, ROOT, serve, TAB } from "./commun.mjs";

/** Étiquette de la ligne finale (`--label`, OH68 : « OH68 SSIM »). */
let LABEL = "OH67 SSIM";
/** Fenêtre haute (OH68 T15b : 1500 ne couvrait que le haut d'une page portrait) : un A4 portrait tient en entier une fois « Ajuster la page » fait ; la prise ne couvre plus jamais une partie seulement (`checkRatio` le refuse). */
const VIEWPORT = { width: 1400, height: 2400 };
const PAGE_W = 1920;
/** Largeur (px) à laquelle référence, avant et après sont réduites avant le SSIM. */
const MESURE_W = 960;
/** Onglet de référence : origine fictive servie par route Playwright (aucun réseau, aucun service worker). */
const REF = "http://ref.oh67.test/";
const CLI = join(ROOT, "apps", "cli", "dist", "roomboard.mjs");
const web = createRequire(join(ROOT, "apps", "web", "package.json"));
const PDFJS = dirname(web.resolve("pdfjs-dist/package.json"));
const b64 = (bytes) => Buffer.from(bytes).toString("base64");

function args(argv) {
  const o = { avant: null, captures: null, label: "OH67 SSIM", identity: true, files: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--avant") o.avant = resolve(argv[++i]);
    else if (a === "--captures") o.captures = resolve(argv[++i]);
    else if (a === "--label") o.label = argv[++i];
    else if (a === "--sans-identite") o.identity = false;
    else o.files.push(resolve(a));
  }
  return o;
}

/** Valeur d'une constante de la garde (TABLE_FIDELITY, FIDELITY_MIN) écrite dans le code de la tête (rapport D28). */
function fidelity(name) {
  const m = new RegExp(`export const ${name} = ([0-9.]+)`).exec(readFileSync(join(ROOT, "apps", "web", "src", "platform", "pdf-tables.ts"), "utf8"));
  return m === null ? "?" : m[1];
}

/** Somme des tailles des fichiers de `<dist>/assets` dont le nom vérifie `re`, ou « absent ». */
function sizeIn(dist, re) {
  const dir = join(dist, "assets");
  const files = existsSync(dir) ? readdirSync(dir).filter((f) => re.test(f)) : [];
  return files.length === 0 ? "absent" : String(files.reduce((n, f) => n + statSync(join(dir, f)).size, 0));
}

/** Par page : tableaux vus par la CLI de la tête, « colonnes×lignes (cases écrites[, fusions]) ». */
function tablesByPage(file) {
  const r = spawnSync("node", [CLI, "state", file, "--pdf", "editable"], { encoding: "utf8", maxBuffer: 1 << 28 });
  if (r.status !== 0) throw new Error(`state ${basename(file)} : code ${r.status} ; ${r.stderr}`);
  const st = JSON.parse(r.stdout.split("\n")[0]);
  return st.pages.map((p) =>
    p.elements
      .filter((e) => e.kind === "table")
      .map((e) => `${e.table.cols.length}×${e.table.rows.length} (${e.table.cells.filter((c) => c.text !== "").length} cases écrites${e.table.merges.length > 0 ? `, ${e.table.merges.length} fusions` : ""})`),
  );
}

/** Onglet de référence hors application : page vide, pdf.js (legacy) et son worker, polices standard, ssim.mjs. */
async function routeRef(context) {
  const fixed = {
    "index.html": ["text/html", Buffer.from('<!doctype html><meta charset="utf-8"><title>référence</title><body style="margin:0;background:#fff"></body>')],
    "pdf.mjs": ["text/javascript", await readFile(join(PDFJS, "legacy", "build", "pdf.mjs"))],
    "pdf.worker.mjs": ["text/javascript", await readFile(join(PDFJS, "legacy", "build", "pdf.worker.mjs"))],
    "ssim.mjs": ["text/javascript", await readFile(join(ROOT, "scripts", "essais", "ssim.mjs"))],
  };
  await context.route(`${REF}**`, async (route) => {
    const name = decodeURIComponent(new URL(route.request().url()).pathname.slice(1));
    if (fixed[name] !== undefined) return route.fulfill({ status: 200, contentType: fixed[name][0], body: fixed[name][1] });
    const font = join(PDFJS, "standard_fonts", basename(name));
    if (name.startsWith("standard_fonts/") && existsSync(font)) return route.fulfill({ status: 200, contentType: "application/octet-stream", body: await readFile(font) });
    return route.fulfill({ status: 404, body: "" });
  });
}

/** Onglet de référence ouvert : `window.openPdf(base64)` y charge pdf.js ; le worker importé d'abord pose
 *  globalThis.pdfjsWorker, et pdf.js travaille dans l'onglet même (aucun Worker à servir). */
async function prepareRef(ref) {
  await ref.goto(`${REF}index.html`);
  await ref.evaluate((REF) => {
    window.openPdf = async (data) => {
      await import(`${REF}pdf.worker.mjs`);
      const pdfjs = await import(`${REF}pdf.mjs`);
      pdfjs.GlobalWorkerOptions.workerSrc = `${REF}pdf.worker.mjs`;
      return pdfjs.getDocument({ data: Uint8Array.from(atob(data), (c) => c.charCodeAt(0)), standardFontDataUrl: `${REF}standard_fonts/`, verbosity: 0 }).promise;
    };
  }, REF);
}

/** Tailles des pages (points PDF) lues par pdf.js. */
function pageSizes(ref, bytes) {
  return ref.evaluate(async (data) => {
    const doc = await window.openPdf(data);
    const out = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const v = (await doc.getPage(i)).getViewport({ scale: 1 });
      out.push({ w: v.width, h: v.height });
    }
    await doc.loadingTask.destroy();
    return out;
  }, b64(bytes));
}

/** Page `n` rendue par pdf.js à `w` px de large, fond blanc ; PNG en base64. */
function reference(ref, bytes, n, w) {
  return ref.evaluate(
    async ({ data, n, w }) => {
      const doc = await window.openPdf(data);
      const pg = await doc.getPage(n);
      const viewport = pg.getViewport({ scale: w / pg.getViewport({ scale: 1 }).width });
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = Math.round(viewport.height);
      const g = canvas.getContext("2d");
      g.fillStyle = "#ffffff";
      g.fillRect(0, 0, canvas.width, canvas.height);
      await pg.render({ canvas, viewport, background: "#ffffff" }).promise;
      await doc.loadingTask.destroy();
      return canvas.toDataURL("image/png").split(",")[1];
    },
    { data: b64(bytes), n, w },
  );
}

/** SSIM d'« avant » et d'« après » contre la référence (PNG base64), réduits à MESURE_W px dans l'onglet de référence. */
function compare(ref, shots) {
  return ref.evaluate(
    async ({ shots, W, REF }) => {
      const { ssimOf, lossOf, checkRatio } = await import(`${REF}ssim.mjs`);
      const bitmap = (data) => createImageBitmap(new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))]));
      const r = await bitmap(shots.ref);
      const H = Math.round((W * r.height) / r.width);
      const pixels = (bmp) => {
        const c = new OffscreenCanvas(W, H);
        const g = c.getContext("2d");
        g.imageSmoothingEnabled = true;
        g.imageSmoothingQuality = "high";
        g.fillStyle = "#ffffff";
        g.fillRect(0, 0, W, H);
        g.drawImage(bmp, 0, 0, W, H);
        return g.getImageData(0, 0, W, H).data;
      };
      const a = pixels(r);
      const [ba, bb] = [await bitmap(shots.avant), await bitmap(shots.apres)];
      // OH68 (T15b) : une capture qui ne couvre pas la page entière est refusée, jamais étirée à la hauteur de la référence.
      checkRatio("capture avant", { w: ba.width, h: ba.height }, { w: r.width, h: r.height });
      checkRatio("capture après", { w: bb.width, h: bb.height }, { w: r.width, h: r.height });
      const [pa, pb] = [pixels(ba), pixels(bb)];
      return { avant: ssimOf({ a, b: pa, w: W, h: H }), apres: ssimOf({ a, b: pb, w: W, h: H }), perteAvant: lossOf({ a, b: pa, w: W, h: H }), perteApres: lossOf({ a, b: pb, w: W, h: H }) };
    },
    { shots, W: MESURE_W, REF },
  );
}

/** Onglet neuf de l'application `url`, PDF déposé en mode modifiable, toutes les pages posées. */
async function opened(context, url, name, bytes, pages) {
  const page = await context.newPage();
  page.on("dialog", (d) => d.accept());
  await page.goto(url);
  await page.waitForSelector("#stage");
  await frames(page);
  const n0 = await page.locator(TAB).count();
  await dropFile(page, "#stage", name, bytes, "application/pdf");
  await choosePdf(page, "editable");
  await page.waitForFunction((n) => document.querySelectorAll('[role="tab"][data-tab]').length === n + 1, n0, { timeout: 120000 });
  // OH68 : un PDF sans texte visible et avec une image s'ouvre tel quel (avis « image scannée »), sans mesure `pdf-pose`.
  await waitImported(page, pages);
  await frames(page);
  return page;
}

/** Page `n` cadrée par « Ajuster la page », îlots masqués le temps de la prise : PNG 2x, caméra, éléments de la page. */
async function shotOf(page, n, ratio) {
  if (n > 1) await pageTo(page, n);
  await clickItem(page, "fit-page");
  await frames(page);
  const hide = await page.addStyleTag({ content: ".rb-island { visibility: hidden !important; }" });
  await frames(page);
  await frames(page);
  const camera = (await page.getAttribute("#stage", "data-camera")).split(",").map(Number);
  const st = await page.locator("#stage").boundingBox();
  const w = PAGE_W * camera[0];
  const png = await page.screenshot({ clip: { x: st.x + camera[1], y: st.y + camera[2], width: w, height: w * ratio }, animations: "disabled", caret: "hide" });
  const elements = Number(await page.getAttribute("#stage", "data-elements"));
  await hide.evaluate((e) => e.remove());
  await frames(page);
  return { png, camera, elements };
}

async function main() {
  const o = args(process.argv.slice(2));
  LABEL = o.label;
  if (o.avant === null || o.files.length === 0 || o.files.some((f) => !existsSync(f))) {
    console.error(`${LABEL} : ÉCHEC — usage : node scripts/essais/oh67-pdf-ssim.mjs --avant <dist> [--label <t>] [--sans-identite] [--captures <dossier>] <fichier.pdf>…`);
    return 1;
  }
  for (const d of [o.avant, DIST]) {
    if (!existsSync(join(d, "index.html"))) {
      console.error(`${LABEL} : ÉCHEC — ${d}/index.html absent : construire l'application d'abord`);
      return 1;
    }
  }
  if (!existsSync(CLI)) {
    console.error(`${LABEL} : ÉCHEC — apps/cli/dist absent : construire la CLI d'abord`);
    return 1;
  }
  const pw = await loadPlaywright();
  if (!pw) {
    console.error(`${LABEL} : outil absent — Playwright introuvable (PLAYWRIGHT_MODULE=…)`);
    return 2;
  }
  const headers = { "Content-Security-Policy": coqueCsp() };
  const before = await serve({ headers, dist: o.avant });
  const after = await serve({ headers, dist: DIST });
  const urlOf = (s) => `http://127.0.0.1:${s.address().port}/?fichiers=repli`;
  const failures = [];
  let browser = null;
  try {
    browser = await pw.chromium.launch({ args: ["--no-sandbox"] });
    const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 2 });
    // Ordre des routes : la dernière posée l'emporte ; la référence est servie, tout autre hôte que 127.0.0.1 refusé.
    await context.route("**/*", (route) => (new URL(route.request().url()).hostname === "127.0.0.1" ? route.continue() : route.abort()));
    await routeRef(context);
    const ref = await context.newPage();
    await prepareRef(ref);
    console.log(`sha ${gitSha()} ; avant ${o.avant} ; après ${DIST} ; TABLE_FIDELITY ${fidelity("TABLE_FIDELITY")} ; FIDELITY_MIN ${fidelity("FIDELITY_MIN")}`);
    console.log("| fichier | page | SSIM avant | SSIM après | perte avant | perte après | éléments | tableaux | extraction ms | pose ms |");
    console.log("|---|---|---|---|---|---|---|---|---|---|");
    for (const file of o.files) {
      const name = `${basename(dirname(file))}/${basename(file)}`;
      const bytes = await readFile(file);
      const sizes = await pageSizes(ref, bytes);
      const tables = tablesByPage(file);
      const a = await opened(context, urlOf(before), basename(file), bytes, sizes.length);
      const b = await opened(context, urlOf(after), basename(file), bytes, sizes.length);
      const [ma, mb] = [await pdfMeasures(a), await pdfMeasures(b)];
      const ms = (list, kind, n) => list.find((m) => m.name === `pdf-${kind} p${n}`)?.ms ?? "—";
      const scores = [];
      for (let n = 1; n <= sizes.length; n++) {
        const ratio = sizes[n - 1].h / sizes[n - 1].w;
        const sa = await shotOf(a, n, ratio);
        const sb = await shotOf(b, n, ratio);
        const same = Math.abs(sa.camera[0] - sb.camera[0]) <= 1e-6 && Math.abs(sa.camera[1] - sb.camera[1]) <= 0.5 && Math.abs(sa.camera[2] - sb.camera[2]) <= 0.5;
        if (!same) throw new Error(`${name} p. ${n} : caméras différentes avant (${sa.camera.join(",")}) et après (${sb.camera.join(",")})`);
        const r = await reference(ref, bytes, n, sb.png.readUInt32BE(16));
        const s = await compare(ref, { ref: r, avant: sa.png.toString("base64"), apres: sb.png.toString("base64") });
        scores.push(s);
        const t = tables[n - 1] ?? [];
        if (s.apres < s.avant) failures.push(`${name} p. ${n} : SSIM après ${s.apres.toFixed(5)} sous l'avant ${s.avant.toFixed(5)}`);
        if (o.identity && t.length === 0 && Math.abs(s.apres - s.avant) > 0.001) failures.push(`${name} p. ${n} : page sans tableau changée (${s.avant.toFixed(4)} → ${s.apres.toFixed(4)})`);
        if (s.perteApres > s.perteAvant) failures.push(`${name} p. ${n} : perte après ${s.perteApres.toFixed(4)} au-dessus de l'avant ${s.perteAvant.toFixed(4)}`);
        if (o.captures !== null && t.length > 0) {
          mkdirSync(o.captures, { recursive: true });
          const stem = name.replace(/\.pdf$/i, "").replace("/", "-");
          writeFileSync(join(o.captures, `${stem}-p${n}-avant.png`), sa.png);
          writeFileSync(join(o.captures, `${stem}-p${n}-apres.png`), sb.png);
        }
        console.log(`| ${name} | ${n} | ${s.avant.toFixed(4)} | ${s.apres.toFixed(4)} | ${s.perteAvant.toFixed(4)} | ${s.perteApres.toFixed(4)} | ${sa.elements} → ${sb.elements} | ${t.join(", ") || "—"} | ${ms(ma, "extraction", n)} → ${ms(mb, "extraction", n)} | ${ms(ma, "pose", n)} → ${ms(mb, "pose", n)} |`);
      }
      const mean = (k) => scores.reduce((x, s) => x + s[k], 0) / scores.length;
      console.log(`| ${name} | moyenne | ${mean("avant").toFixed(4)} | ${mean("apres").toFixed(4)} | ${mean("perteAvant").toFixed(4)} | ${mean("perteApres").toFixed(4)} | | | | |`);
      if (mean("apres") < mean("avant")) failures.push(`${name} : SSIM moyen après ${mean("apres").toFixed(4)} sous l'avant ${mean("avant").toFixed(4)}`);
      await a.close();
      await b.close();
    }
    console.log("");
    console.log("| fichier de l'application | avant (o) | après (o) |");
    console.log("|---|---|---|");
    for (const [label, re] of [["module Wasm principal", /^roomboard_wasm_bg.*\.wasm$/], ["module formats", /^roomboard_formats_wasm_bg.*\.wasm$/], ["Worker d'extraction PDF", /^pdf-objects-worker.*\.js$/]]) {
      console.log(`| ${label} | ${sizeIn(o.avant, re)} | ${sizeIn(DIST, re)} |`);
    }
    if (failures.length > 0) {
      for (const f of failures) console.error(`${LABEL} : ÉCHEC — ${f}`);
      return 1;
    }
    console.log(`${LABEL} : OK`);
    return 0;
  } catch (e) {
    console.error(`${LABEL} : ÉCHEC — ${e instanceof Error ? e.message : e}`);
    return 1;
  } finally {
    await browser?.close();
    before.close();
    after.close();
  }
}

process.exit(await main());
