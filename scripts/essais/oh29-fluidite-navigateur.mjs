#!/usr/bin/env node
// Essai OH29 au navigateur : temps d'import d'un fichier à images et coût d'un pas de glisser sur une page dense.
// Import : PDF à photos et .notebook à fond image, fabriqués ici (pdf-lib, aucun fichier suivi ni téléchargé), du dépôt
// (ou du toucher « Importer » de la boîte PDF) à la première image peinte ; temps des étapes relevés dans la page
// (décodage `createImageBitmap`, empreinte `crypto.subtle.digest`, mesures `pdf-extraction` et `pdf-pose`).
// Glisser : page dense d'OG99 (156 éléments), sélection entière glissée en 20 pas ; coût d'un pas = temps passé dans les
// gestionnaires de pointeur et dans les images d'animation pendant le geste, divisé par 20. Échec si un pas dépasse
// 50 ms (VM au repos). Application construite servie avec la CSP de la coque, Chromium headless, repli
// (`?fichiers=repli`). Code : 0 réussi, 1 échec, 2 outil absent.
// Options : --profil <dossier> (profils CPU du thread principal, `.cpuprofile`, et part du Wasm) ; --corpus <dossier>
// (fichiers déjà fabriqués, par exemple par fabriques/oh29-corpus.py et LibreOffice : chaque .pdf et .notebook du
// dossier est importé et mesuré ; jamais par verifier.sh).
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { loadavg } from "node:os";
import { CODE_NON_CONCLUANT, NonConcluant, mesurerSousCharge } from "./mesure-charge.mjs";
import { join } from "node:path";
import { choosePdf, coqueCsp, DIST, Echec, frames, gitSha, item, loadPlaywright, ROOT, rgbPng, serve, stageBox, stageMouse, VIEWPORT } from "./commun.mjs";
import { pdfDense } from "./fabriques/pdf.mjs";
import { nbSvg, NB_MANIFEST } from "./fabriques/tableaux.mjs";

const LABEL = "OH29 fluidité";
const web = createRequire(join(ROOT, "apps", "web", "package.json"));
const lib = web("pdf-lib");
const { zipSync } = web("fflate");
const DIALOG = '[data-panel="pdf-import"]';
/** Plafond d'un pas de glisser (brief OH29), VM au repos. */
const STEP_MAX_MS = 50;
const STEPS = 20;

const args = process.argv.slice(2);
const after = (flag) => {
  const i = args.indexOf(flag);
  return i >= 0 ? args[i + 1] : undefined;
};
const opts = { profil: after("--profil"), corpus: after("--corpus") };

/** Photo de synthèse `w × h` : dégradés et grain, peu compressible (comme une vraie photo). */
function photo(w, h, seed) {
  let s = seed;
  const rnd = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) & 63);
  return rgbPng(w, h, (x, y) => [(x * 255) / w + rnd(), (y * 255) / h + rnd(), 128 + rnd()].map((v) => Math.min(255, v | 0)));
}

/** PDF né d'un traitement de texte : 2 pages A4, un titre, un paragraphe et une photo de 1600 × 1200 par page. */
async function pdfPhotos() {
  const d = await lib.PDFDocument.create();
  const font = await d.embedFont(lib.StandardFonts.Helvetica);
  for (let i = 0; i < 2; i++) {
    const p = d.addPage([595, 842]);
    p.drawText(`Sortie scolaire, page ${i + 1}`, { x: 60, y: 780, size: 24, font });
    p.drawText("Les élèves ont observé les oiseaux du parc.", { x: 60, y: 740, size: 12, font });
    p.drawImage(await d.embedPng(photo(1600, 1200, 7 + i)), { x: 60, y: 300, width: 475, height: 356 });
  }
  return d.save();
}

/** .notebook SMART d'une page : fond image 1600 × 1200 (calque `background`), un rectangle et un texte. */
function notebookFond() {
  const page = nbSvg(
    '<g class="background"><image x="0" y="0" width="800" height="600" xlink:href="images/fond.png"/></g>' +
      '<g class="foreground"><rect x="60" y="250" width="180" height="30" fill="#ffc0cb"/>' +
      '<text x="50" y="100" font-size="30" fill="#000000">Leçon du jour</text></g>',
  );
  const enc = (t) => new TextEncoder().encode(t);
  return Buffer.from(zipSync({ "imsmanifest.xml": enc(NB_MANIFEST.replace('<file href="page0.svg"/>', "")), "page1.svg": enc(page), "images/fond.png": photo(1600, 1200, 3) }));
}

/** Sondes de la page : appels mesurés sans toucher au code de l'application. */
function probes() {
  const w = window;
  w.__oh29 = { draws: [], decode: [], digest: [], ptr: [], raf: [] };
  const big = (src) => (src?.width ?? 0) * (src?.height ?? 0) >= 250_000;
  const draw = CanvasRenderingContext2D.prototype.drawImage;
  // seuls comptent les dessins dans un canvas de la page apparu après le départ (scène du nouvel onglet)
  CanvasRenderingContext2D.prototype.drawImage = function (src, ...rest) {
    const c = this.canvas;
    if (big(src) && c instanceof HTMLCanvasElement && c.isConnected && !w.__oh29.before?.has(c)) w.__oh29.draws.push(performance.now());
    return draw.call(this, src, ...rest);
  };
  const timed = (list, fn) =>
    async function (...a) {
      const t = performance.now();
      try {
        return await fn.apply(this, a);
      } finally {
        list.push({ start: t, ms: performance.now() - t });
      }
    };
  const cib = w.createImageBitmap;
  w.createImageBitmap = timed(w.__oh29.decode, cib);
  const digest = crypto.subtle.digest;
  crypto.subtle.digest = timed(w.__oh29.digest, digest.bind(crypto.subtle));
  const raf = w.requestAnimationFrame.bind(w);
  w.requestAnimationFrame = (cb) =>
    raf((ts) => {
      const t = performance.now();
      try {
        cb(ts);
      } finally {
        w.__oh29.raf.push({ start: t, ms: performance.now() - t });
      }
    });
  const wrapped = new WeakMap();
  const add = EventTarget.prototype.addEventListener;
  const remove = EventTarget.prototype.removeEventListener;
  const POINTER = new Set(["pointermove", "pointerrawupdate", "pointerdown", "pointerup"]);
  EventTarget.prototype.addEventListener = function (type, fn, o) {
    if (!POINTER.has(type) || typeof fn !== "function") return add.call(this, type, fn, o);
    let g = wrapped.get(fn);
    if (!g) {
      g = function (e) {
        const t = performance.now();
        try {
          return fn.call(this, e);
        } finally {
          w.__oh29.ptr.push({ type: e.type, start: t, ms: performance.now() - t });
        }
      };
      wrapped.set(fn, g);
    }
    return add.call(this, type, g, o);
  };
  EventTarget.prototype.removeEventListener = function (type, fn, o) {
    return remove.call(this, type, (typeof fn === "function" && wrapped.get(fn)) || fn, o);
  };
}

async function profiler(page) {
  if (!opts.profil) return null;
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Profiler.enable");
  await cdp.send("Profiler.setSamplingInterval", { interval: 200 });
  return {
    start: () => cdp.send("Profiler.start"),
    /** Arrête, écrit le profil et rend la part de temps (ms) par origine : wasm, js de l'application, natif. */
    async stop(name) {
      const { profile } = await cdp.send("Profiler.stop");
      mkdirSync(opts.profil, { recursive: true });
      writeFileSync(join(opts.profil, `${name}.cpuprofile`), JSON.stringify(profile));
      const dt = new Map();
      const ids = profile.samples ?? [];
      const deltas = profile.timeDeltas ?? [];
      const byId = new Map(profile.nodes.map((n) => [n.id, n]));
      ids.forEach((id, k) => dt.set(id, (dt.get(id) ?? 0) + (deltas[k] ?? 0) / 1000));
      const parts = {};
      const fns = new Map();
      for (const [id, ms] of dt) {
        const n = byId.get(id);
        const f = n.callFrame;
        const where = f.url.startsWith("wasm://") || /wasm-function/.test(f.functionName) ? "wasm" : f.url === "" ? (f.functionName.startsWith("(") ? f.functionName : "natif") : "js";
        parts[where] = (parts[where] ?? 0) + ms;
        const key = `${where} ${f.functionName || "(anonyme)"} ${f.url.split("/").pop()}:${f.lineNumber}`;
        fns.set(key, (fns.get(key) ?? 0) + ms);
      }
      const top = [...fns].sort((a, b) => b[1] - a[1]).slice(0, 40).map(([k, ms]) => `${ms.toFixed(1)} ms ${k}`);
      return { parts: Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, Math.round(v)])), top };
    },
  };
}

/** Dépôt d'un fichier dans la page, horodaté dans la page (`window.__oh29.t0`). */
async function drop(page, name, bytes) {
  await page.evaluate(
    ({ name, b64 }) => {
      const bin = atob(b64);
      const u = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      const dt = new DataTransfer();
      dt.items.add(new File([u], name));
      const target = document.querySelector("#stage");
      const r = target.getBoundingClientRect();
      window.__oh29.t0 = performance.now();
      for (const t of ["dragover", "drop"]) target.dispatchEvent(new DragEvent(t, { bubbles: true, cancelable: true, dataTransfer: dt, clientX: r.x + 50, clientY: r.y + 50 }));
    },
    { name, b64: Buffer.from(bytes).toString("base64") },
  );
}

async function scenario(page, url, report) {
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
  const attr = (name) => page.getAttribute("#stage", name);
  const prof = await profiler(page);
  await page.addInitScript(probes);
  await page.goto(url);
  await page.waitForSelector("#stage", { timeout: 60000 });
  await frames(page);
  const mouse = stageMouse(page);

  /** Importe `name` ; mode modifiable pour un PDF ; attend la première image peinte après le départ. */
  const importOne = async (name, bytes) => {
    await page.evaluate(() => {
      const o = window.__oh29;
      o.draws.length = o.decode.length = o.digest.length = 0;
      o.before = new Set(document.querySelectorAll("canvas"));
      performance.clearMeasures();
    });
    await prof?.start();
    await drop(page, name, bytes);
    if (name.endsWith(".pdf")) {
      await page.waitForSelector(DIALOG, { state: "visible", timeout: 30000 });
      await page.evaluate((d) => {
        document.querySelector(`${d} [data-choice="editable"]`).click();
        window.__oh29.t0 = performance.now(); // le temps passé dans la boîte est celui de l'utilisateur
        document.querySelector(`${d} [data-pdf-action="import"]`).click();
      }, DIALOG);
    }
    await page
      .waitForFunction(() => window.__oh29.draws.some((t) => t > window.__oh29.t0), null, { timeout: 120000, polling: 10 })
      .catch(() => {
        throw new Echec(`${name} : aucune image peinte en 120 s`);
      });
    const r = await page.evaluate(() => {
      const o = window.__oh29;
      const sum = (l) => Math.round(l.filter((e) => e.start >= o.t0).reduce((n, e) => n + e.ms, 0));
      const measures = Object.fromEntries(performance.getEntriesByType("measure").map((m) => [m.name, Math.round(m.duration)]));
      return { ms: Math.round(o.draws.find((t) => t > o.t0) - o.t0), decodage: sum(o.decode), decodages: o.decode.length, empreinte: sum(o.digest), empreintes: o.digest.length, measures };
    });
    if (prof) r.profil = await prof.stop(`import-${name}`);
    r.elements = Number(await attr("data-elements"));
    console.log(`mesure — import ${name} : ${JSON.stringify(r)}`);
    return r;
  };

  report.imports = {};
  report.imports["synthese-photos.pdf"] = await importOne("synthese-photos.pdf", await pdfPhotos());
  report.imports["synthese-fond.notebook"] = await importOne("synthese-fond.notebook", notebookFond());
  if (opts.corpus) for (const f of readdirSync(opts.corpus).filter((f) => /\.(pdf|notebook)$/i.test(f)).sort()) report.imports[`corpus/${f}`] = await importOne(f, readFileSync(join(opts.corpus, f)));

  // ---- Glisser : page dense d'OG99, sélection entière, 20 pas ----
  await drop(page, "dense.pdf", await pdfDense(lib));
  await choosePdf(page, "editable");
  await page.waitForFunction(() => Number(document.querySelector("#stage")?.getAttribute("data-elements")) >= 150, null, { timeout: 60000 });
  await page.click(item("select"));
  const camera = async () => {
    const [zoom, tx, ty] = ((await attr("data-camera")) ?? "").split(",").map(Number);
    return { zoom, tx, ty };
  };
  // la page dense dépasse la hauteur de la scène : on recule pour la voir en entier (comme l'essai OG99)
  await mouse.move(600, 450);
  let c = await camera();
  // OI61 D14 bis (comme OG99) : l'îlot d'outils peut descendre d'une voie ; la page ajustée se pose plus bas et, à 0,4,
  // son bas dépassait la scène. Avant : recul jusqu'à 0,4. Après : aussi jusqu'à voir la page en entier, six crans au plus.
  const pageBottom = (k) => k.ty + 1920 * (792 / 612) * k.zoom;
  const sceneH = (await stageBox(page, 300)).height;
  for (let i = 0; i < 6 && (c.zoom > 0.4 || pageBottom(c) > sceneH - 12); i++) {
    await page.keyboard.down("Control");
    await mouse.wheel(0, 400);
    await page.keyboard.up("Control");
    await page.waitForTimeout(500);
    c = await camera();
  }
  const bb = await stageBox(page, 300);
  const pageH = 1920 * (792 / 612);
  await mouse.move(Math.max(2, c.tx - 15), Math.max(2, c.ty - 15));
  await mouse.down();
  await mouse.move(Math.min(bb.width - 2, c.tx + 1920 * c.zoom + 10), Math.min(bb.height - 2, c.ty + pageH * c.zoom + 10), { steps: 10 });
  await mouse.up();
  await frames(page);
  const sel = Number(await attr("data-selection"));
  check(sel >= 150, `page dense sélectionnée en entier (${sel} éléments)`);
  const gx = (42.5 * (1920 / 612)) * c.zoom + c.tx;
  const gy = ((792 - 752.5) * (1920 / 612)) * c.zoom + c.ty; // premier carré bleu, en haut à gauche
  // Une mesure du glisser. Rejouée (charge haute pendant la première, mesure-charge.mjs), elle repart de la position d'arrivée et
  // ramène la sélection : mêmes pas, sens inverse ; `deplace` est rendu dans le sens du premier glisser, les contrôles ne changent pas.
  const glisser = async (rejeu) => {
    const sens = rejeu ? -1 : 1;
    const [ox, oy] = rejeu ? [gx + 100, gy - 60] : [gx, gy];
    const b0 = ((await attr("data-bounds")) ?? "").split(",").map(Number);
    await mouse.move(ox, oy);
    await frames(page);
    await page.evaluate(() => {
      const o = window.__oh29;
      o.ptr.length = o.raf.length = 0;
      o.t0 = performance.now();
    });
    await prof?.start();
    const t0 = Date.now();
    await mouse.down();
    for (let k = 1; k <= STEPS; k++) {
      await mouse.move(ox + (sens * 100 * k) / STEPS, oy - (sens * 60 * k) / STEPS);
      await frames(page);
    }
    await mouse.up();
    await frames(page);
    const wall = Date.now() - t0;
    const g = await page.evaluate((steps) => {
      const o = window.__oh29;
      const moves = o.ptr.filter((e) => e.type === "pointermove");
      // un pas : ses gestionnaires de pointeur, puis l'image qui le peint
      const busy = moves.reduce((n, e) => n + e.ms, 0) + o.raf.reduce((n, e) => n + e.ms, 0);
      const perStep = [];
      let m = 0;
      for (const e of moves) {
        const next = moves[m + 1]?.start ?? Infinity;
        const rafs = o.raf.filter((r) => r.start >= e.start && r.start < next).reduce((n, r) => n + r.ms, 0);
        perStep.push(e.ms + rafs);
        m++;
      }
      return { pas: moves.length, msParPas: Math.round((busy / steps) * 10) / 10, pire: Math.round(Math.max(0, ...perStep) * 10) / 10, images: o.raf.length, pireImage: Math.round(Math.max(0, ...o.raf.map((r) => r.ms)) * 10) / 10 };
    }, STEPS);
    if (prof) g.profil = await prof.stop(rejeu ? "glisser-dense-rejeu" : "glisser-dense");
    const b1 = ((await attr("data-bounds")) ?? "").split(",").map(Number);
    g.elements = sel;
    g.murMsParPas = Math.round((wall / STEPS) * 10) / 10;
    g.deplace = Math.round(sens * (b1[0] - b0[0]) * 10) / 10;
    g.attendu = Math.round((100 / c.zoom) * 10) / 10;
    console.log(`mesure — glisser${rejeu ? " (rejoué)" : ""} : ${JSON.stringify(g)}`);
    return g;
  };
  const r = await mesurerSousCharge({ mesurer: glisser, juger: (g) => g.pire <= STEP_MAX_MS });
  const g = r.mesure;
  report.glisser = g;
  if (r.rejouee) report.glisserRejoue = { charge: r.charge };
  check(Math.abs(g.deplace - g.attendu) < 2, `la sélection suit le pointeur (${g.deplace} pour ${g.attendu} attendus)`);
  check(g.pas >= STEPS, `${g.pas} pas de pointeur relevés (${STEPS} attendus)`);
  check(r.ok, `glisser de ${sel} éléments : ${g.msParPas} ms par pas, pire pas ${g.pire} ms (plafond ${STEP_MAX_MS} ms ; charge ${r.charge ?? report.charge}${r.rejouee ? ", mesure rejouée une fois" : ""})`);
  check(errors.length === 0, `aucune erreur dans la page${errors.length > 0 ? ` : ${errors.join(" | ")}` : ""}`);
}

async function main() {
  const report = { sha: gitSha(), charge: loadavg()[1].toFixed(2) };
  console.log(`sha ${report.sha}, charge sur 5 min ${report.charge}`);
  try {
    readdirSync(join(DIST, "assets"));
  } catch {
    console.error(`${LABEL} : ÉCHEC — apps/web/dist absent : lancer d'abord scripts/verifier.sh`);
    return 1;
  }
  const pw = await loadPlaywright();
  if (!pw) {
    console.error(`${LABEL} : outil absent — Playwright introuvable`);
    return 2;
  }
  const server = await serve({ headers: { "Content-Security-Policy": coqueCsp() } });
  let browser = null;
  try {
    try {
      browser = await pw.chromium.launch({ args: ["--no-sandbox"] });
    } catch (e) {
      console.error(`${LABEL} : outil absent — Chromium de Playwright : ${e instanceof Error ? e.message.split("\n")[0] : e}`);
      return 2;
    }
    const context = await browser.newContext({ viewport: VIEWPORT, hasTouch: true });
    await context.route("**/*", (route) => (new URL(route.request().url()).hostname === "127.0.0.1" ? route.continue() : route.abort()));
    const page = await context.newPage();
    await scenario(page, `http://127.0.0.1:${server.address().port}/?fichiers=repli`, report);
    console.log(`mesures ${JSON.stringify(report)}`);
    console.log(`${LABEL} : OK`);
    return 0;
  } catch (e) {
    if (e instanceof NonConcluant) {
      console.error(`${LABEL} : ${e.message}`);
      return CODE_NON_CONCLUANT;
    }
    console.error(`${LABEL} : ÉCHEC — ${e instanceof Echec ? e.message : e instanceof Error ? e.stack : e}`);
    return 1;
  } finally {
    await browser?.close();
    server.close();
  }
}

process.exitCode = await main();
