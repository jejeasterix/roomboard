#!/usr/bin/env node
// OR91 (banc de la revue OR90) : latence « ENI simulé » de RoomBoard. Mesure, pas essai : aucun seuil, jamais joué par
// verifier.sh. Mode d'emploi au PC : docs/essais/or91-latence-pc.md.
// Reprend les gestes du banc OJ81 (stylet synthétique par le protocole, 240 Hz) et y ajoute ce qu'il ne voit pas :
//   - taille de la toile d'un ENI (--vue 1920x1080 --dpr 2 = tampon 3840 × 2160) et processeur ralenti (--cpu 4) ;
//   - tableau de N traits ouvert depuis un fichier .roomboard (--tableau) ;
//   - durée de chaque gestionnaire pointerdown / pointerup / pointermove / wheel (enveloppe d'addEventListener) ;
//   - nombre d'appels et temps passé dans chaque export du module Wasm (enveloppe de l'instance) ;
//   - scènes entières (remplissages groupés sur la toile de scène), intervalles entre images, tâches longues ;
//   - temps de processeur du fil principal (Performance.getMetrics, domaine threadTicks), insensible à la charge de la VM.
// Gestes : ecriture (24 lettres), ligne, doigt, pincement, molette (zoom), defilement, glisser (Sélection), gomme.
// OS11 : appui (Sélection, après un trait neuf), tout (tout choisir puis déplacer aux flèches), bande (rectangle de sélection), survol (Flèche),
// loupe (écrire puis la déplacer), pdf-zoom (zoom puis écriture aussitôt, avec --decor pdf : page A4, donc portrait).
// Geste « pixels » : mêmes gestes pas à pas (souris), une empreinte de la scène après chacun ; à comparer entre deux builds.
// `--decor pdf` ouvre le PDF dans un onglet neuf : les traits du tableau n'y sont pas.
// Options : --dist <dossier> · --traits <n> (tableau de n traits, fabriqué par la CLI construite) · --tableau <fichier.roomboard> · --vue LxH · --dpr n · --cpu n · --gestes a,b,c
//   · --decor cadre|son|video|pdf (posé avant les gestes) · --lettres n · --barre-pages (barre des pages dépliée) · --json <fichier> · --etiquette <texte>
//   · --essais <mots> (OS17 : essais de fluidité, `?essais=`)
import { readFileSync, writeFileSync } from "node:fs";
import { performance } from "node:perf_hooks";
import { join, resolve } from "node:path";
import { choosePdf, clickItem, DIST as DIST_ICI, dropFile, empreinteScene, foldOptions, frames, item, loadPlaywright, ROOT, serve } from "./commun.mjs";
import { createRequire } from "node:module";
import { wav } from "./fabriques/medias.mjs";
import { pdfPages } from "./fabriques/pdf.mjs";
import { webmAnime } from "./fabriques/webm.mjs";
import { tableauTraits } from "./fabriques/traits.mjs";

const args = process.argv.slice(2);
const opt = (flag, def) => {
  const i = args.indexOf(flag);
  return i >= 0 && args[i + 1] !== undefined ? args[i + 1] : def;
};
const DIST = resolve(opt("--dist", DIST_ICI));
const TRAITS = Number(opt("--traits", "0"));
const BOARD = opt("--tableau", "");
const [VW, VH] = opt("--vue", "1920x1080").split("x").map(Number);
const DPR = Number(opt("--dpr", "2"));
const CPU = Number(opt("--cpu", "1"));
const GESTES = opt("--gestes", "ecriture").split(",");
const LETTRES = Number(opt("--lettres", "24"));
const HZ = Number(opt("--hz", "240"));
const PAGES = args.includes("--barre-pages");
/** Ce que porte la page en plus des traits : cadre de diapositive, son ou vidéo en lecture, fond PDF. */
const DECOR = opt("--decor", "");
const JSON_OUT = opt("--json", "");
const LABEL = opt("--etiquette", "");
/** PC : --navigateur msedge (Edge installé) · --fenetre (avec fenêtre, donc avec le processeur graphique réel)
 *  · --cdp http://127.0.0.1:9222 (page déjà ouverte : la coque WebView2 lancée avec
 *  WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--remote-debugging-port=9222) : les sondes sont posées, la page est rechargée,
 *  puis le tableau (--traits, --tableau) y est déposé. Sa taille et sa densité sont celles de la fenêtre (--vue et --dpr ignorés). */
const CHANNEL = opt("--navigateur", "");
const HEADED = args.includes("--fenetre");
const CDP = opt("--cdp", "");
/** OS17 : essais de fluidité allumés (`?essais=`), par exemple `--essais sans-gestes` ; vide : réglages d'origine. */
const ESSAIS = opt("--essais", "");

function probes() {
  const w = window;
  const S = (w.__banc = { on: false, handlers: [], rafs: [], rafWork: [], loaf: [], scene: [], draws: [], downs: [], wasm: new Map(), cur: null, hors: 0, loupe: 0, rects: 0 });
  const rect = Element.prototype.getBoundingClientRect;
  Element.prototype.getBoundingClientRect = function () {
    if (S.on) S.rects++;
    return rect.call(this);
  };
  // 1. Gestionnaires d'événements : durée de chaque appel.
  const TYPES = new Set(["pointerdown", "pointerup", "pointermove", "pointerrawupdate", "pointercancel", "wheel", "touchstart", "touchmove"]);
  const add = EventTarget.prototype.addEventListener;
  const remove = EventTarget.prototype.removeEventListener;
  const wrapped = new WeakMap();
  EventTarget.prototype.addEventListener = function (type, fn, o) {
    if (!TYPES.has(type) || typeof fn !== "function") return add.call(this, type, fn, o);
    let per = wrapped.get(fn);
    if (!per) wrapped.set(fn, (per = new Map()));
    let wfn = per.get(type);
    if (!wfn) {
      wfn = function (e) {
        if (!S.on) return fn.call(this, e);
        const t0 = performance.now();
        try {
          return fn.call(this, e);
        } finally {
          const d = performance.now() - t0;
          S.handlers.push({ type, t: t0, d, ts: e.timeStamp });
        }
      };
      per.set(type, wfn);
    }
    return add.call(this, type, wfn, o);
  };
  EventTarget.prototype.removeEventListener = function (type, fn, o) {
    const wfn = typeof fn === "function" ? wrapped.get(fn)?.get(type) : undefined;
    return remove.call(this, type, wfn ?? fn, o);
  };
  // 2. Module Wasm : appels et temps par export.
  const wrapExports = (ex) => {
    const out = {};
    for (const k of Object.keys(ex)) {
      const v = ex[k];
      if (typeof v !== "function") {
        out[k] = v;
        continue;
      }
      out[k] = function (...a) {
        if (!S.on) return v.apply(this, a);
        const t0 = performance.now();
        try {
          return v.apply(this, a);
        } finally {
          const rec = S.wasm.get(k) ?? { n: 0, ms: 0 };
          rec.n++;
          rec.ms += performance.now() - t0;
          S.wasm.set(k, rec);
        }
      };
    }
    return out;
  };
  const fake = (r) => (r && r.instance ? { instance: { exports: wrapExports(r.instance.exports) }, module: r.module } : r);
  const is = WebAssembly.instantiateStreaming;
  if (is) WebAssembly.instantiateStreaming = (...a) => is.apply(WebAssembly, a).then(fake);
  const inst = WebAssembly.instantiate;
  WebAssembly.instantiate = (...a) => inst.apply(WebAssembly, a).then((r) => (r instanceof WebAssembly.Instance ? { exports: wrapExports(r.exports) } : fake(r)));
  // 3. Toiles : scène entière (remplissages groupés hors toile vive), dessins de la toile vive, peinture hors DOM.
  const getContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, o) {
    if (type === "2d" && o && o.desynchronized) this.__live = true;
    return getContext.call(this, type, o);
  };
  const P = CanvasRenderingContext2D.prototype;
  const clear = P.clearRect;
  P.clearRect = function (...a) {
    if (this.canvas.__live) S.cur = { n: 0 };
    return clear.apply(this, a);
  };
  const lineTo = P.lineTo;
  P.lineTo = function (x, y) {
    if (this.canvas.__live && S.cur) S.cur.n++;
    return lineTo.call(this, x, y);
  };
  const fill = P.fill;
  P.fill = function (...a) {
    if (S.on) {
      const c = this.canvas;
      if (c.__live) {
        if (S.cur && S.cur.n > 2) S.draws.push(performance.now());
      } else if (c.isConnected && c.id === "scene") {
        const now = performance.now();
        const last = S.scene[S.scene.length - 1];
        if (!last || now - last.t1 > 4) S.scene.push({ t: now, t1: now, n: 1 });
        else {
          last.n++;
          last.t1 = now;
        }
      } else if (!c.isConnected) S.hors++;
      else S.loupe++;
    }
    return fill.apply(this, a);
  };
  addEventListener("pointerdown", (e) => S.on && S.downs.push(e.timeStamp), true);
  // 4. Images : intervalle et travail par image.
  const raf = w.requestAnimationFrame.bind(w);
  w.requestAnimationFrame = (cb) =>
    raf((t) => {
      if (!S.on) return cb(t);
      const t0 = performance.now();
      try {
        return cb(t);
      } finally {
        S.rafWork.push({ t: t0, d: performance.now() - t0 });
      }
    });
  const tick = (t) => {
    if (S.on) S.rafs.push(t);
    raf(tick);
  };
  raf(tick);
  try {
    new PerformanceObserver((l) => {
      if (!S.on) return;
      for (const e of l.getEntries()) S.loaf.push({ t: e.startTime, d: e.duration, b: e.blockingDuration });
    }).observe({ type: "long-animation-frame", buffered: false });
  } catch {
    // absent
  }
}

const q = (xs, p) => {
  if (xs.length === 0) return null;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(p * s.length))];
};
const r1 = (v) => (v === null || v === undefined || !Number.isFinite(v) ? null : Math.round(v * 10) / 10);
const stat = (xs) => ({ n: xs.length, min: r1(q(xs, 0)), p50: r1(q(xs, 0.5)), p95: r1(q(xs, 0.95)), max: r1(q(xs, 1)) });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const STAGE = '#stage:not([hidden])';
async function stageBox(page) {
  const boxes = await page.evaluate(() => [...document.querySelectorAll("#stage")].map((s) => { const r = s.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; }));
  const b = boxes.find((x) => x.width > 0 && x.height > 0);
  if (!b) throw new Error("scène visible absente");
  return b;
}
const stageAttr = (page, name) => page.evaluate((n) => [...document.querySelectorAll("#stage")].find((s) => s.getBoundingClientRect().width > 0)?.getAttribute(n) ?? null, name);

const PEN = { button: "left", pointerType: "pen", force: 0.5, tiltX: 0, tiltY: 0 };
async function stroke(cdp, box, { x0, y0, x1, y1, ms, hz = HZ, base = PEN }) {
  const at = (x, y) => ({ x: box.x + x, y: box.y + y });
  await cdp.send("Input.dispatchMouseEvent", { type: "mousePressed", ...at(x0, y0), buttons: 1, clickCount: 1, ...base });
  const period = 1000 / hz;
  const start = performance.now();
  const sent = [];
  let k = 1;
  for (;;) {
    const target = start + k * period;
    while (performance.now() < target) await new Promise((r) => setImmediate(r));
    const el = Math.min(performance.now() - start, ms);
    const t = el / ms;
    sent.push(cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", ...at(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t), buttons: 1, ...base }));
    if (el >= ms) break;
    k++;
  }
  await Promise.all(sent);
  await cdp.send("Input.dispatchMouseEvent", { type: "mouseReleased", ...at(x1, y1), buttons: 0, clickCount: 1, ...base });
}

async function metrics(cdp) {
  const { metrics: m } = await cdp.send("Performance.getMetrics");
  const get = (n) => (m.find((x) => x.name === n)?.value ?? 0) * 1000;
  return { tache: get("TaskDuration"), script: get("ScriptDuration"), style: get("RecalcStyleDuration"), miseEnPage: get("LayoutDuration") };
}
const diff = (a, b) => Object.fromEntries(Object.keys(a).map((k) => [k, r1(b[k] - a[k])]));

async function reset(page) {
  await page.evaluate(() => {
    const S = window.__banc;
    Object.assign(S, { handlers: [], rafs: [], rafWork: [], loaf: [], scene: [], draws: [], downs: [], hors: 0, loupe: 0, rects: 0, on: true });
    S.wasm.clear();
  });
}
async function collect(page) {
  return page.evaluate(() => {
    const S = window.__banc;
    S.on = false;
    return { handlers: S.handlers, rafs: S.rafs, rafWork: S.rafWork, loaf: S.loaf, scene: S.scene, draws: S.draws, downs: S.downs, hors: S.hors, loupe: S.loupe, rects: S.rects, wasm: [...S.wasm].map(([k, v]) => ({ k, n: v.n, ms: v.ms })) };
  });
}

function summary(raw, units) {
  const by = (type) => raw.handlers.filter((h) => h.type === type).map((h) => h.d);
  const intervals = raw.rafs.slice(1).map((t, i) => t - raw.rafs[i]);
  const wasm = raw.wasm.sort((a, b) => b.ms - a.ms);
  const firsts = raw.downs.map((d, k) => {
    const end = raw.downs[k + 1] ?? Infinity;
    const first = raw.draws.find((t) => t >= d && t < end);
    return first === undefined ? null : first - d;
  }).filter((v) => v !== null);
  return {
    gestionnaires_ms: { pointerdown: stat(by("pointerdown")), pointerup: stat(by("pointerup")), pointermove: stat(by("pointermove")), wheel: stat(by("wheel")), touchmove: stat(by("touchmove")) },
    pose_premier_dessin_ms: stat(firsts),
    images: { n: intervals.length, intervalle: stat(intervals), part_sup_25ms: r1((intervals.filter((d) => d > 25).length / Math.max(1, intervals.length)) * 100), part_sup_50ms: r1((intervals.filter((d) => d > 50).length / Math.max(1, intervals.length)) * 100), travail_par_image_ms: stat(raw.rafWork.map((x) => x.d)) },
    images_longues: { n: raw.loaf.length, max_ms: r1(q(raw.loaf.map((l) => l.d), 1)) },
    scenes_entieres: raw.scene.filter((s) => s.n > 20).length,
    remplissages_scene: raw.scene.reduce((n, s) => n + s.n, 0),
    remplissages_hors_dom: raw.hors,
    remplissages_loupe: raw.loupe,
    lectures_mise_en_page: raw.rects,
    wasm: { appels: wasm.reduce((n, x) => n + x.n, 0), ms: r1(wasm.reduce((n, x) => n + x.ms, 0)), par_unite: r1(wasm.reduce((n, x) => n + x.n, 0) / units), principaux: wasm.slice(0, 10).map((x) => `${x.k} ×${x.n} ${r1(x.ms)} ms`) },
  };
}

async function gesture(page, cdp, name, units, run) {
  await frames(page);
  await wait(300);
  await reset(page);
  const m0 = await metrics(cdp);
  await run();
  await frames(page);
  await wait(200);
  const m1 = await metrics(cdp);
  const raw = await collect(page);
  const d = diff(m0, m1);
  const out = { geste: name, unites: units, fil_principal_cpu_ms: d, cpu_par_unite_ms: r1(d.tache / units), ...summary(raw, units) };
  console.log(JSON.stringify(out));
  return out;
}

async function main() {
  const pw = await loadPlaywright();
  if (!pw) {
    console.log("playwright absent");
    process.exit(2);
  }
  const server = await serve({ dist: DIST });
  const base = `http://127.0.0.1:${server.address().port}`;
  const browser = CDP ? await pw.chromium.connectOverCDP(CDP) : await pw.chromium.launch({ args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"], headless: !HEADED, ...(CHANNEL ? { channel: CHANNEL } : {}) });
  const charge = (() => { try { return readFileSync("/proc/loadavg", "utf8").split(" ").slice(0, 3).join(" "); } catch { return "inconnue (hors Linux)"; } })();
  const out = { etiquette: LABEL, essais: ESSAIS, dist: DIST, tableau: BOARD, vue: `${VW}x${VH}`, dpr: DPR, cpu: CPU, charge, gestes: [] };
  try {
    const ctx = CDP ? browser.contexts()[0] : await browser.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: DPR, hasTouch: true });
    const page = CDP ? ctx.pages()[0] : await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await ctx.addInitScript(probes);
    if (!CDP && DECOR !== "son" && DECOR !== "video") await foldOptions(page); // le bouton Lecture est dans le panneau d'options
    const cdp = await ctx.newCDPSession(page);
    await cdp.send("Performance.enable", { timeDomain: "threadTicks" });
    if (CDP && ESSAIS !== "") await page.goto(`${page.url().split("?")[0]}?essais=${ESSAIS}`);
    else if (CDP) await page.reload();
    else await page.goto(`${base}/?fichiers=repli${ESSAIS === "" ? "" : `&essais=${ESSAIS}`}`);
    await page.waitForSelector('#stage[data-ready="1"]', { timeout: 60000 });
    await frames(page);
    // Environnement graphique : dit si le rendu est matériel ou logiciel, et ce que la toile vive a obtenu.
    out.graphique = await page.evaluate(() => {
      const gl = document.createElement("canvas").getContext("webgl");
      const dbg = gl?.getExtension("WEBGL_debug_renderer_info");
      const live = [...document.querySelectorAll("canvas")].find((c) => c.id === "interaction");
      const scene = [...document.querySelectorAll("canvas")].find((c) => c.id === "scene");
      return { moteur: gl && dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : "webgl absent", vive: live?.getContext("2d")?.getContextAttributes?.() ?? null, scene_alpha: scene?.getContext("2d")?.getContextAttributes?.()?.alpha ?? null, ink: typeof navigator.ink, predits: typeof PointerEvent.prototype.getPredictedEvents, dpr: devicePixelRatio, coeurs: navigator.hardwareConcurrency, agent: navigator.userAgent };
    });
    if (BOARD || TRAITS > 0) {
      const bytes = BOARD ? readFileSync(BOARD) : tableauTraits(TRAITS, ROOT);
      await dropFile(page, "#stage", BOARD ? BOARD.split(/[\\/]/).pop() : `traits-${TRAITS}.roomboard`, bytes, "");
      await page.waitForFunction(() => [...document.querySelectorAll("#stage")].some((s) => s.getBoundingClientRect().width > 0 && Number(s.getAttribute("data-elements")) > 0), null, { timeout: 120000 });
      await frames(page);
      await wait(1500);
    }
    if (DECOR === "cadre") {
      const s = await stageBox(page);
      await clickItem(page, "class-tools");
      await page.click('[data-class-tool="frame"]');
      await page.mouse.move(s.x + s.width * 0.15, s.y + s.height * 0.55);
      await page.mouse.down();
      await page.mouse.move(s.x + s.width * 0.62, s.y + s.height * 0.97, { steps: 8 });
      await page.mouse.up();
      await page.waitForFunction(() => [...document.querySelectorAll("#stage")].some((x) => (x.getAttribute("data-frames") ?? "") !== ""), null, { timeout: 15000 });
      await page.keyboard.press("Escape");
    } else if (DECOR === "son") {
      await dropFile(page, "#stage", "son.wav", wav(120), "audio/wav", [300, 300]);
      const s = await stageBox(page);
      await page.click(item("select"));
      await page.mouse.click(s.x + 340, s.y + 315);
      await page.click('[data-media="toggle"]', { timeout: 15000 });
      await page.waitForFunction(() => [...document.querySelectorAll("#stage")].some((x) => (x.getAttribute("data-media") ?? "").includes("lecture")), null, { timeout: 15000 });
    } else if (DECOR === "video") {
      // OS73 : vidéo en boucle au milieu du haut de la page, loin des gestes d'écriture. Le dépôt la laisse choisie.
      await dropFile(page, "#stage", "essai.webm", await webmAnime(ctx), "video/webm", [900, 300]);
      await wait(1500);
      await page.click(item("select"));
      await page.mouse.click(800, 240);
      await page.click('[data-media="loop"]:visible', { timeout: 15000 });
      await page.click('[data-media="toggle"]:visible');
      await page.waitForFunction(() => [...document.querySelectorAll("#stage")].some((x) => (x.getAttribute("data-media") ?? "").includes("lecture")), null, { timeout: 15000 });
    } else if (DECOR === "pdf") {
      await dropFile(page, "#stage", "fond.pdf", await pdfPages(createRequire(join(ROOT, "apps", "web", "package.json"))("pdf-lib")), "application/pdf");
      await choosePdf(page, "page");
      await page.waitForFunction(() => [...document.querySelectorAll("#stage")].some((x) => x.getAttribute("data-fond") === "pret"), null, { timeout: 60000 });
    }
    if (DECOR) await wait(1000);
    out.decor = DECOR;
    out.elements = Number(await stageAttr(page, "data-elements"));
    out.toile = await page.evaluate(() => [...document.querySelectorAll("canvas")].filter((c) => c.getBoundingClientRect().width > 0).map((c) => `${c.id || c.className}:${c.width}x${c.height}`));
    if (PAGES) {
      await page.locator('[data-island="pages"] [data-island-collapse]').first().click();
      await wait(1500);
    }
    if (CPU > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: CPU });
    const box = await stageBox(page);
    out.scene = box;
    const cx = box.width / 2;
    const cy = box.height / 2;
    for (const g of GESTES) {
      if (g === "ecriture") {
        await page.click(item("pen"));
        out.gestes.push(await gesture(page, cdp, "ecriture", LETTRES, async () => {
          for (let i = 0; i < LETTRES; i++) {
            const x = box.width * 0.2 + (i % 8) * 115;
            const y = box.height * 0.82 + Math.floor(i / 8) * 40;
            await stroke(cdp, box, { x0: x, y0: y, x1: x + 90, y1: y, ms: 150 });
            await wait(80);
          }
        }));
      } else if (g === "doigt") {
        // Écriture au doigt : un contact tactile par lettre (aucun stylet vu dans la séance : le doigt trace).
        await page.click(item("pen"));
        out.gestes.push(await gesture(page, cdp, "doigt (écriture)", LETTRES, async () => {
          const pt = (x, y) => ({ id: 1, x: box.x + x, y: box.y + y, radiusX: 6, radiusY: 6, force: 0.5 });
          for (let i = 0; i < LETTRES; i++) {
            const x = box.width * 0.2 + (i % 8) * 115;
            const y = box.height * 0.7 + Math.floor(i / 8) * 40;
            await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [pt(x, y)] });
            const start = performance.now();
            const sent = [];
            for (let k = 1; ; k++) {
              const target = start + k * (1000 / 120);
              while (performance.now() < target) await new Promise((r) => setImmediate(r));
              const t = Math.min(1, (performance.now() - start) / 150);
              sent.push(cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [pt(x + 90 * t, y)] }));
              if (t >= 1) break;
            }
            await Promise.all(sent);
            await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
            await wait(80);
          }
        }));
      } else if (g === "ligne") {
        await page.click(item("pen"));
        out.gestes.push(await gesture(page, cdp, "ligne", 4, async () => {
          for (let i = 0; i < 4; i++) await stroke(cdp, box, { x0: box.width * 0.15, y0: box.height * 0.3 + i * 60, x1: box.width * 0.15 + 1000, y1: box.height * 0.3 + i * 60, ms: 1000 });
        }));
      } else if (g === "molette") {
        await page.mouse.move(box.x + cx, box.y + cy);
        out.gestes.push(await gesture(page, cdp, "molette (zoom, 30 crans)", 30, async () => {
          await page.keyboard.down("Control");
          for (let i = 0; i < 15; i++) { await page.mouse.wheel(0, -100); await wait(33); }
          for (let i = 0; i < 15; i++) { await page.mouse.wheel(0, 100); await wait(33); }
          await page.keyboard.up("Control");
        }));
      } else if (g === "defilement") {
        await page.mouse.move(box.x + cx, box.y + cy);
        out.gestes.push(await gesture(page, cdp, "défilement (molette, 30 crans)", 30, async () => {
          for (let i = 0; i < 15; i++) { await page.mouse.wheel(0, 60); await wait(33); }
          for (let i = 0; i < 15; i++) { await page.mouse.wheel(0, -60); await wait(33); }
        }));
      } else if (g === "pincement") {
        out.gestes.push(await gesture(page, cdp, "pincement (60 pas)", 60, async () => {
          const pt = (id, x, y) => ({ id, x: box.x + x, y: box.y + y, radiusX: 8, radiusY: 8, force: 0.5 });
          await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [pt(1, cx - 100, cy)] });
          await wait(20);
          await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [pt(1, cx - 100, cy), pt(2, cx + 100, cy)] });
          for (let i = 1; i <= 60; i++) {
            const d = 100 + (i <= 30 ? i : 60 - i) * 6;
            await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [pt(1, cx - d, cy + i), pt(2, cx + d, cy + i)] });
            await wait(16);
          }
          await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
        }));
      } else if (g === "glisser") {
        // Un trait neuf, sélectionné puis glissé 1 s sur 600 px.
        await page.click(item("pen"));
        await stroke(cdp, box, { x0: cx - 40, y0: box.height * 0.9, x1: cx + 40, y1: box.height * 0.9, ms: 120 });
        await page.click(item("select"));
        await frames(page);
        const mouse = { button: "left", pointerType: "mouse" };
        out.gestes.push(await gesture(page, cdp, "glisser un trait (1 s)", 60, async () => {
          await stroke(cdp, box, { x0: cx, y0: box.height * 0.9, x1: cx + 300, y1: box.height * 0.9 - 200, ms: 1000, hz: 120, base: mouse });
        }));
      } else if (g === "pixels") {
        const vues = {};
        const noter = async (nom) => { await frames(page); await frames(page); vues[nom] = await page.evaluate(empreinteScene); };
        const tracer = async (x0, y0, x1, y1) => {
          await page.mouse.move(box.x + x0, box.y + y0);
          await page.mouse.down();
          await page.mouse.move(box.x + x1, box.y + y1, { steps: 12 });
          await page.mouse.up();
          await frames(page);
        };
        await noter("ouvert");
        await page.click(item("pen"));
        for (let i = 0; i < 4; i++) await tracer(cx - 200 + i * 90, cy, cx - 140 + i * 90, cy + 50);
        await noter("ecrit");
        await page.click(item("eraser"));
        await tracer(cx - 300, cy - 80, cx + 200, cy + 60);
        await noter("gomme");
        await page.keyboard.press("Control+z");
        await noter("annule");
        await page.keyboard.press("Control+y");
        await noter("retabli");
        await page.click(item("select"));
        await tracer(cx - 170 + 90, cy + 25, cx + 100, cy + 160);
        await page.keyboard.press("Escape");
        await noter("deplace");
        await page.mouse.move(box.x + cx, box.y + cy);
        await page.keyboard.down("Control");
        for (let i = 0; i < 5; i++) { await page.mouse.wheel(0, -100); await frames(page); }
        await page.keyboard.up("Control");
        await noter("zoome");
        await page.mouse.wheel(0, 180);
        await noter("defile");
        await page.click(item("pen"));
        await tracer(cx - 60, cy, cx + 60, cy + 40);
        await noter("ecrit-zoome");
        // OS11 : pendant un geste d'édition (rien n'est encore écrit), l'aperçu compte autant que le résultat.
        const pendant = async (nom, x0, y0, pas) => {
          await page.mouse.move(box.x + x0, box.y + y0);
          await page.mouse.down();
          for (let i = 0; i < pas.length; i++) {
            await page.mouse.move(box.x + x0 + pas[i][0], box.y + y0 + pas[i][1], { steps: 2 });
            await noter(`${nom}-${i + 1}`);
          }
          await page.mouse.up();
          await noter(`${nom}-fin`);
        };
        const PAS = [[30, 20], [60, 45], [110, 80], [160, 120]];
        await page.click(item("select"));
        await pendant("bande", cx - 250, cy - 120, PAS);
        await pendant("glisser", cx, cy + 20, PAS);
        await page.keyboard.press("Escape");
        await page.click(item("rect"));
        await pendant("forme", cx - 100, cy - 100, PAS);
        await page.click(item("arrow"));
        await page.mouse.move(box.x + cx - 60, box.y + cy - 60);
        await noter("survol");
        await pendant("fleche", cx + 200, cy + 100, PAS.map(([a, b]) => [-2 * a, -b]));
        await page.keyboard.press("Escape");
        await noter("repos");
        out.pixels = vues;
        console.log(JSON.stringify({ geste: "pixels", ...vues }));
      } else if (g === "appui") {
        // Cinq fois : un trait neuf (les vues gardées par version tombent), puis un clic de la Sélection sur lui.
        for (let i = 0; i < 5; i++) {
          await page.click(item("pen"));
          await stroke(cdp, box, { x0: cx - 40, y0: box.height * 0.85 + i * 12, x1: cx + 40, y1: box.height * 0.85 + i * 12, ms: 60 });
          await page.click(item("select"));
          await frames(page);
          out.gestes.push(await gesture(page, cdp, "appui de la Sélection", 1, async () => {
            await page.mouse.click(box.x + cx, box.y + box.height * 0.85 + i * 12);
          }));
        }
      } else if (g === "tout") {
        await page.click(item("select"));
        await page.mouse.move(box.x + box.width - 20, box.y + box.height - 20);
        await page.mouse.down();
        await page.mouse.move(box.x + 50, box.y + 150, { steps: 6 });
        await page.mouse.up();
        out.choisis = Number(await stageAttr(page, "data-selection"));
        out.gestes.push(await gesture(page, cdp, "tout choisi, 6 flèches", 6, async () => {
          for (let i = 0; i < 6; i++) { await page.keyboard.press(i % 2 ? "ArrowLeft" : "ArrowRight"); await frames(page); }
        }));
        await page.keyboard.press("Escape");
      } else if (g === "bande") {
        await page.click(item("select"));
        out.gestes.push(await gesture(page, cdp, "rectangle de sélection (1 s)", 60, async () => {
          await stroke(cdp, box, { x0: box.width * 0.25, y0: box.height * 0.85, x1: box.width * 0.25 + 500, y1: box.height * 0.85 - 250, ms: 1000, hz: 120, base: { button: "left", pointerType: "mouse" } });
        }));
        await page.keyboard.press("Escape");
      } else if (g === "survol") {
        await page.click(item("arrow"));
        await frames(page);
        out.gestes.push(await gesture(page, cdp, "survol avec la Flèche (60 pas)", 60, async () => {
          for (let i = 0; i < 60; i++) { await page.mouse.move(box.x + box.width * 0.2 + i * 8, box.y + box.height * 0.95); await wait(16); }
        }));
      } else if (g === "loupe") {
        await page.click(item("pen"));
        await page.keyboard.press("Alt+l");
        await page.waitForSelector("[data-cover-loupe]");
        out.gestes.push(await gesture(page, cdp, "écrire, loupe ouverte (8 lettres)", 8, async () => {
          for (let i = 0; i < 8; i++) { await stroke(cdp, box, { x0: box.width * 0.2 + i * 100, y0: box.height * 0.82, x1: box.width * 0.2 + i * 100 + 80, y1: box.height * 0.82, ms: 100 }); await wait(80); }
        }));
        const l = await page.locator("[data-cover-loupe]").boundingBox();
        const [lx, ly] = [l.x + l.width / 2, l.y + l.height / 2];
        out.gestes.push(await gesture(page, cdp, "déplacer la loupe (40 pas)", 40, async () => {
          await page.mouse.move(lx, ly);
          await page.mouse.down();
          for (let i = 1; i <= 40; i++) { await page.mouse.move(lx - i * 6, ly + (i % 7)); await wait(16); }
          await page.mouse.up();
        }));
        await page.keyboard.press("Alt+l");
      } else if (g === "pdf-zoom") {
        await page.click(item("pen"));
        await page.mouse.move(box.x + cx, box.y + cy);
        await page.keyboard.down("Control");
        for (let i = 0; i < 4; i++) await page.mouse.wheel(0, -120);
        await page.keyboard.up("Control");
        out.gestes.push(await gesture(page, cdp, "écrire juste après un zoom sur un PDF (12 lettres)", 12, async () => {
          for (let i = 0; i < 12; i++) { await stroke(cdp, box, { x0: box.width * 0.3 + i * 50, y0: cy, x1: box.width * 0.3 + i * 50 + 40, y1: cy + 30, ms: 150 }); await wait(80); }
        }));
        await page.waitForFunction(() => [...document.querySelectorAll("#stage")].some((x) => x.getAttribute("data-fond") === "pret"), null, { timeout: 60000 });
      } else if (g === "gomme") {
        await page.click(item("eraser"));
        await frames(page);
        out.gestes.push(await gesture(page, cdp, "gomme (1,5 s)", 90, async () => {
          await stroke(cdp, box, { x0: box.width * 0.2, y0: box.height * 0.45, x1: box.width * 0.2 + 700, y1: box.height * 0.5, ms: 1500, hz: 120, base: { button: "left", pointerType: "pen", force: 0.5 } });
        }));
        await page.keyboard.press("Control+z");
      }
    }
    out.erreurs = errors;
    await ctx.close();
  } finally {
    await browser.close();
    server.close();
  }
  if (JSON_OUT) writeFileSync(JSON_OUT, JSON.stringify(out, null, 2));
  console.log(JSON.stringify({ etiquette: out.etiquette, elements: out.elements, toile: out.toile, graphique: out.graphique, charge: out.charge, erreurs: out.erreurs }));
}

main().catch((e) => {
  console.error(`or91-latence-banc : ${e.stack}`);
  process.exit(1);
});
