#!/usr/bin/env node
// OJ81 : retard du trait vif derrière la pointe, mesuré dans l'application construite (pas le prototype). Mesure, pas
// essai : aucun seuil, jamais joué par verifier.sh. Stylet synthétique par le protocole (Input.dispatchMouseEvent,
// pointerType « pen », pression 0,5) à la cadence d'un numériseur (--hz, 240 par défaut), en ligne droite à vitesse
// constante (--vitesse px/s). Trois tableaux : vide ; chargé (300 traits, une photo, un PDF de 3 pages en fond) ;
// zoomé (le chargé, zoom ×3).
// Sondes posées avant le chargement, sans toucher au code de l'application : événements de pointeur du stylet
// (fusionnés, horodatage de l'événement), et chaque remplissage du canvas d'interaction (`desynchronized`) : instant
// de fin du dessin et pointe du contour à l'écran. Vérité terrain : droite x(t) ajustée sur les événements reçus.
// Mesures par trait :
//   - retard événement → trait dessiné : pour chaque échantillon, temps jusqu'à la fin du premier dessin dont la pointe
//     l'atteint (prédits compris) ;
//   - écart pointe → stylet au moment du dessin, en px et en ms (écart / vitesse) ;
//   - images : intervalles entre images (rAF), part > 25 ms, images longues (long-animation-frame) ;
//   - temps CPU du cœur Wasm (profil échantillonné) par trait et par image.
// Le retard de la composition et de l'écran (après le dessin) n'est pas vu ici : sous Windows, hypothèse écrite dans
// docs/essais/latence-stylet.md.
// Options : --hz <n> · --vitesse <px/s> · --traits <n> (par tableau, défaut 6) · --query "<?…>" (réglages de l'adresse)
// · --json <fichier> · --captures <dossier> (captures 2x : trait en cours, début d'une lettre) · --tableaux vide,charge,zoome
// · --dist <dossier> (build « avant » gardé ailleurs) · --sans-predits (getPredictedEvents rend des listes vides)
// · --lettres <n>, --lever <ms>, --vitesse-ecriture <px/s> (geste « écriture »). OJ81_DETAIL=1 : images longues et
// redessins de scène situés dans chaque trait, profil par fonction, temps de drawImage par canvas.
// Code : 0 mesuré, 1 échec, 2 outil absent.
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { performance } from "node:perf_hooks";
import { choosePdf, DIST, dropFile, Echec, foldOptions, frames, gitSha, item, loadPlaywright, rgbPng, ROOT, serve, stageBox } from "./commun.mjs";
import { pdfPages } from "./fabriques/pdf.mjs";

const args = process.argv.slice(2);
const opt = (flag, def) => {
  const i = args.indexOf(flag);
  return i >= 0 && args[i + 1] !== undefined ? args[i + 1] : def;
};
const HZ = Number(opt("--hz", "240"));
const SPEED = Number(opt("--vitesse", "1000"));
const STROKES = Number(opt("--traits", "6"));
const QUERY = opt("--query", "");
const JSON_OUT = opt("--json", "");
const SHOTS = opt("--captures", "");
const BOARDS = opt("--tableaux", "vide,charge,zoome").split(",");
/** Simule un navigateur dont `getPredictedEvents` existe mais rend des listes vides (hypothèse WebView2, OJ81). */
const NO_PREDICTED = args.includes("--sans-predits");
const VIEW = { width: 1280, height: 900 };
/** Application servie (défaut apps/web/dist ; --dist <dossier> : un build « avant » gardé ailleurs). */
const DIST_DIR = opt("--dist", DIST);

/** Sondes de la page (avant tout script de l'application). */
function probes() {
  const w = window;
  const S = (w.__oj81 = { downs: [], ups: [], scene: [], on: false, events: [], draws: [], rafs: [], loaf: [], cur: null, cross: null });
  const getContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, o) {
    if (type === "2d" && o && o.desynchronized) this.__live = true;
    return getContext.call(this, type, o);
  };
  const P = CanvasRenderingContext2D.prototype;
  const clear = P.clearRect;
  P.clearRect = function (...a) {
    if (this.canvas.__live) S.cur = { m: null, k: 1, x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity, n: 0 };
    return clear.apply(this, a);
  };
  const track = (ctx, x, y) => {
    const c = S.cur;
    if (!c) return;
    if (c.m === null) {
      c.m = ctx.getTransform();
      c.k = ctx.canvas.width / (ctx.canvas.clientWidth || ctx.canvas.width);
    }
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    const sx = (c.m.a * x + c.m.c * y + c.m.e) / c.k;
    const sy = (c.m.b * x + c.m.d * y + c.m.f) / c.k;
    c.n++;
    if (sx < c.x0) c.x0 = sx;
    if (sx > c.x1) c.x1 = sx;
    if (sy < c.y0) c.y0 = sy;
    if (sy > c.y1) c.y1 = sy;
  };
  for (const name of ["moveTo", "lineTo"]) {
    const f = P[name];
    P[name] = function (x, y) {
      if (this.canvas.__live) track(this, x, y);
      return f.call(this, x, y);
    };
  }
  const drawImage = P.drawImage;
  S.di = new Map();
  P.drawImage = function (...a) {
    const t = performance.now();
    const r = drawImage.apply(this, a);
    if (S.on) {
      const c = this.canvas;
      const key = c instanceof HTMLCanvasElement ? `${c.isConnected ? "dom" : "hors-dom"} ${c.width}x${c.height} ${c.className || c.id || c.parentElement?.className || ""}` : `offscreen ${c.width}x${c.height}`;
      const v = S.di.get(key) ?? { n: 0, ms: 0 };
      v.n++;
      v.ms += performance.now() - t;
      S.di.set(key, v);
    }
    return r;
  };
  const fill = P.fill;
  P.fill = function (...a) {
    if (!this.canvas.__live && S.on && this.canvas.isConnected) {
      const now = performance.now();
      const last = S.scene[S.scene.length - 1];
      if (!last || now - last.t > 4) S.scene.push({ t: now, n: 1 });
      else last.n++;
    }
    const r = fill.apply(this, a);
    if (this.canvas.__live && S.on && S.cur && S.cur.n > 2) {
      const c = S.cur;
      S.draws.push({ t: performance.now(), x1: c.x1, x0: c.x0, y0: c.y0, y1: c.y1 });
    }
    return r;
  };
  addEventListener(
    "pointerdown",
    (e) => {
      if (S.on && e.pointerType === "pen") S.downs.push({ t: e.timeStamp, x: e.clientX });
    },
    true,
  );
  addEventListener(
    "pointerup",
    (e) => {
      if (S.on && e.pointerType === "pen") S.ups.push({ t: e.timeStamp });
    },
    true,
  );
  addEventListener(
    "pointermove",
    (e) => {
      if (!S.on || e.pointerType !== "pen" || e.buttons === 0) return;
      const list = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
      for (const c of list.length > 0 ? list : [e]) S.events.push({ t: c.timeStamp, x: c.clientX, y: c.clientY, d: performance.now() });
      if (S.cross) S.cross.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
    },
    true,
  );
  const raf = (t) => {
    if (S.on) S.rafs.push(t);
    requestAnimationFrame(raf);
  };
  requestAnimationFrame(raf);
  try {
    new PerformanceObserver((l) => {
      if (!S.on) return;
      for (const e of l.getEntries()) S.loaf.push({ t: e.startTime, d: e.duration, block: e.blockingDuration ?? 0 });
    }).observe({ type: "long-animation-frame", buffered: false });
  } catch {
    // long-animation-frame absent : aucune image longue relevée
  }
}

const q = (xs, p) => {
  if (xs.length === 0) return null;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(p * s.length))];
};
const r1 = (v) => (v === null || v === undefined || !Number.isFinite(v) ? null : Math.round(v * 10) / 10);

/** Droite des moindres carrés x = a + b·t sur les échantillons reçus. */
function fit(events) {
  const n = events.length;
  let st = 0, sx = 0, stt = 0, stx = 0;
  for (const e of events) {
    st += e.t;
    sx += e.x;
    stt += e.t * e.t;
    stx += e.t * e.x;
  }
  const b = (n * stx - st * sx) / (n * stt - st * st);
  return { a: (sx - b * st) / n, b };
}

/** Analyse d'un trait : retards par échantillon, écart pointe → stylet par dessin. */
function analyse(raw) {
  const { events, draws } = raw;
  if (events.length < 20 || draws.length < 5) throw new Echec(`trait trop court : ${events.length} échantillons, ${draws.length} dessins`);
  const t0 = events[0].t;
  const t1 = events[events.length - 1].t;
  // Régime établi : on écarte les 80 premières ms (début du trait, calotte) et tout ce qui suit le dernier échantillon.
  const steady = (t) => t >= t0 + 80 && t <= t1;
  const line = fit(events.filter((e) => e.t >= t0 + 20));
  const v = line.b; // px/ms
  const delays = [];
  let j = 0;
  for (const e of events) {
    if (!steady(e.t)) continue;
    while (j < draws.length && draws[j].t < e.t) j++;
    let k = j;
    while (k < draws.length && draws[k].x1 - (draws[k].y1 - draws[k].y0) / 2 < e.x - 0.5) k++;
    if (k < draws.length) delays.push(draws[k].t - e.t);
  }
  const gaps = [];
  const gapsMs = [];
  for (const d of draws) {
    if (!steady(d.t)) continue;
    const tip = d.x1 - (d.y1 - d.y0) / 2;
    const pen = line.a + v * d.t;
    gaps.push(pen - tip);
    gapsMs.push((pen - tip) / v);
  }
  // Dernier échantillon reçu au moment du dessin → dessin (ce que la page avait en main).
  const held = [];
  let i = 0;
  for (const d of draws) {
    if (!steady(d.t)) continue;
    while (i + 1 < events.length && events[i + 1].d <= d.t) i++;
    held.push(d.t - events[i].t);
  }
  return { v: v * 1000, delays, gaps, gapsMs, held, draws: draws.filter((d) => steady(d.t)).length, samples: events.length, hz: (events.length - 1) / ((t1 - t0) / 1000) };
}

async function wait(ms) {
  await new Promise((r) => setTimeout(r, ms));
}

/** Stylet : posé, déplacé à `hz` en ligne droite à `speed` px/s sur `len` px, levé. Les mouvements partent sans attendre
 *  la réponse du navigateur (un numériseur n'attend pas la page) ; leur ordre est gardé par la connexion. */
async function penStroke(cdp, box, { x0, y, len, speed, hz, wobble = 0, onMid, midAt = 0.55 }) {
  const at = (x, yy) => ({ x: box.x + x, y: box.y + yy });
  const base = { button: "left", pointerType: "pen", force: 0.5, tiltX: 0, tiltY: 0 };
  await cdp.send("Input.dispatchMouseEvent", { type: "mousePressed", ...at(x0, y), buttons: 1, clickCount: 1, ...base });
  const period = 1000 / hz;
  const total = (len / speed) * 1000;
  const start = performance.now();
  const sent = [];
  let k = 1;
  let mid = false;
  for (;;) {
    const target = start + k * period;
    while (performance.now() < target) await new Promise((r) => setImmediate(r));
    const el = performance.now() - start;
    const tt = Math.min(el, total);
    const x = x0 + (speed * tt) / 1000;
    const yy = y + wobble * Math.sin((tt / 1000) * Math.PI * 4);
    sent.push(cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", ...at(x, yy), buttons: 1, ...base }));
    if (!mid && onMid && el >= total * midAt) {
      mid = true;
      sent.push(onMid());
    }
    if (el >= total) break;
    k++;
  }
  await Promise.all(sent);
  await cdp.send("Input.dispatchMouseEvent", { type: "mouseReleased", ...at(x0 + len, y), buttons: 0, clickCount: 1, ...base });
}

/** Trait rapide non mesuré (préparation du tableau chargé). */
async function quickStroke(cdp, box, pts) {
  const base = { button: "left", pointerType: "pen", force: 0.5 };
  const [a, ...rest] = pts;
  await cdp.send("Input.dispatchMouseEvent", { type: "mousePressed", x: box.x + a[0], y: box.y + a[1], buttons: 1, clickCount: 1, ...base });
  for (const p of rest) await cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: box.x + p[0], y: box.y + p[1], buttons: 1, ...base });
  const z = pts[pts.length - 1];
  await cdp.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: box.x + z[0], y: box.y + z[1], buttons: 0, clickCount: 1, ...base });
}

function photo(w, h, seed) {
  let s = seed;
  const rnd = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) & 63);
  return rgbPng(w, h, (x, y) => [(x * 255) / w + rnd(), (y * 255) / h + rnd(), 128 + rnd()].map((v) => Math.min(255, v | 0)));
}

async function loadBoard(page, cdp, box) {
  const web = createRequire(join(ROOT, "apps", "web", "package.json"));
  const lib = web("pdf-lib");
  await dropFile(page, "#stage", "fond-3-pages.pdf", await pdfPages(lib), "application/pdf");
  await choosePdf(page, "page");
  await page.waitForFunction(() => document.querySelector("#stage")?.getAttribute("data-fond") === "pret", null, { timeout: 60000 });
  await dropFile(page, "#stage", "photo.png", photo(1600, 1200, 7), "image/png", [700, 500]);
  await page.waitForTimeout(1500);
  await page.click(item("pen"));
  // 300 traits : 20 lignes de 15 « lettres » en zigzag, sur toute la scène.
  for (let row = 0; row < 20; row++) {
    for (let col = 0; col < 15; col++) {
      const x = 40 + col * 78;
      const y = 60 + row * 38;
      await quickStroke(cdp, box, [[x, y], [x + 12, y + 20], [x + 24, y], [x + 36, y + 20], [x + 48, y], [x + 60, y + 18]]);
    }
  }
  await frames(page);
}

/** Écriture : `n` traits courts enchaînés (longueur `len` px à `speed` px/s), séparés d'un lever de `gap` ms, comme
 *  les lettres d'un mot. Rend, pour tous les échantillons (début des traits compris), le retard jusqu'au premier dessin
 *  du même trait qui les montre, et le retard pose → premier dessin. */
async function measureWriting(page, cdp, name) {
  const box = await stageBox(page, 600);
  const N = Number(opt("--lettres", "24"));
  const GAP = Number(opt("--lever", "80"));
  const LEN = 90;
  const W_SPEED = Number(opt("--vitesse-ecriture", "600"));
  await page.evaluate(() => {
    const S = window.__oj81;
    Object.assign(S, { events: [], draws: [], rafs: [], loaf: [], scene: [], downs: [], ups: [], on: true });
  });
  for (let i = 0; i < N; i++) {
    const col = i % 8;
    const row = Math.floor(i / 8);
    // Capture : début de la 10e lettre (le relâché de la 9e vient d'écrire son trait).
    const shoot = SHOTS && i === 9 ? async () => {
      const { data } = await cdp.send("Page.captureScreenshot", { format: "png", fromSurface: true, clip: { x: 200, y: 660, width: 1040, height: 130, scale: 2 } });
      mkdirSync(SHOTS, { recursive: true });
      writeFileSync(join(SHOTS, `${name}-ecriture.png`), Buffer.from(data, "base64"));
    } : undefined;
    await penStroke(cdp, box, { x0: 260 + col * 115, y: 700 + row * 50, len: LEN, speed: W_SPEED, hz: HZ, onMid: shoot, midAt: 0.35 });
    await wait(GAP);
  }
  await frames(page);
  const raw = await page.evaluate(() => {
    const S = window.__oj81;
    S.on = false;
    const di = [...S.di].map(([k, v]) => `${k}: ${v.n} appels, ${Math.round(v.ms)} ms`);
    S.di.clear();
    return { events: S.events, draws: S.draws, rafs: S.rafs, loaf: S.loaf, downs: S.downs, ups: S.ups, di };
  });
  if (process.env.OJ81_DETAIL) console.log(name, "drawImage :", raw.di.join(" | "));
  const all = [];
  const head = [];
  const firsts = [];
  raw.downs.forEach((down, k) => {
    const end = raw.downs[k + 1]?.t ?? Infinity;
    const up = raw.ups.find((u) => u.t >= down.t)?.t ?? end;
    const draws = raw.draws.filter((d) => d.t >= down.t && d.t < end);
    const evs = [{ t: down.t, x: down.x }, ...raw.events.filter((e) => e.t > down.t && e.t <= up)];
    const first = draws[0];
    if (first) firsts.push(first.t - down.t);
    for (const e of evs) {
      const d = draws.find((dd) => dd.t >= e.t && dd.x1 - (dd.y1 - dd.y0) / 2 >= e.x - 0.5);
      const ms = d === undefined ? null : d.t - e.t;
      if (ms === null) continue;
      all.push(ms);
      if (e.t - down.t <= 100) head.push(ms);
    }
  });
  const intervals = raw.rafs.slice(1).map((t, i) => t - raw.rafs[i]);
  // Pixels : la scène peinte trait par trait (OJ81) contre la même scène peinte en entier (Sélection, tout choisir, Échap :
  // deux scènes entières, la dernière sans habillage, à la même vue).
  const hash = () => page.$eval("#scene", (c) => {
    const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
    let h = 2166136261;
    for (let i = 0; i < d.length; i += 7) h = Math.imul(h ^ d[i], 16777619);
    return h >>> 0;
  });
  const before = await hash();
  await page.click(item("select"));
  await page.keyboard.press("Control+a");
  await frames(page);
  await page.keyboard.press("Escape");
  await frames(page);
  const after = await hash();
  await page.click(item("pen"));
  return {
    tableau: name,
    mode: "ecriture",
    pixels_identiques_scene_entiere: before === after,
    traits: raw.downs.length,
    retard_evenement_dessin_ms: { p50: r1(q(all, 0.5)), p95: r1(q(all, 0.95)), max: r1(all.length ? Math.max(...all) : null), n: all.length },
    retard_100_premieres_ms: { p50: r1(q(head, 0.5)), p95: r1(q(head, 0.95)), max: r1(head.length ? Math.max(...head) : null), n: head.length },
    pose_premier_dessin_ms: { p50: r1(q(firsts, 0.5)), p95: r1(q(firsts, 0.95)), max: r1(firsts.length ? Math.max(...firsts) : null) },
    images: {
      intervalle_p95: r1(q(intervals, 0.95)),
      intervalle_max: r1(intervals.length ? Math.max(...intervals) : null),
      part_sup_25ms: r1((intervals.filter((d) => d > 25).length / Math.max(1, intervals.length)) * 100),
      longues: raw.loaf.length,
      longue_max_ms: r1(raw.loaf.length ? Math.max(...raw.loaf.map((l) => l.d)) : null),
    },
  };
}

async function measureBoard(page, cdp, name, prof) {
  const box = await stageBox(page, 600);
  const results = [];
  let cpu = null;
  await prof.start();
  for (let s = 0; s < STROKES; s++) {
    const y = 140 + s * 110;
    await page.evaluate(() => {
      const S = window.__oj81;
      S.events = [];
      S.draws = [];
      S.rafs = [];
      S.loaf = [];
      S.scene = [];
      S.on = true;
    });
    const shoot = SHOTS && s === 1 ? async () => {
      const { data } = await cdp.send("Page.captureScreenshot", { format: "png", fromSurface: true, clip: { x: 100, y: y - 60, width: 1140, height: 120, scale: 2 } });
      mkdirSync(SHOTS, { recursive: true });
      writeFileSync(join(SHOTS, `${name}.png`), Buffer.from(data, "base64"));
    } : undefined;
    await penStroke(cdp, box, { x0: 160, y, len: 1000, speed: SPEED, hz: HZ, onMid: shoot });
    await frames(page);
    const raw = await page.evaluate(() => {
      const S = window.__oj81;
      S.on = false;
      return { events: S.events, draws: S.draws, rafs: S.rafs, loaf: S.loaf, scene: S.scene };
    });
    const a = analyse(raw);
    const intervals = raw.rafs.slice(1).map((t, i) => t - raw.rafs[i]);
    const t0 = raw.events[0]?.t ?? 0;
    const longs = raw.rafs.slice(1).map((t, i) => ({ at: Math.round(raw.rafs[i] - t0), d: Math.round(t - raw.rafs[i]) })).filter((g) => g.d > 25);
    if (process.env.OJ81_DETAIL) console.log(name, s, "images > 25 ms (début relatif au 1er échantillon, durée) :", JSON.stringify(longs), "loaf :", JSON.stringify(raw.loaf.map((l) => ({ at: Math.round(l.t - t0), d: Math.round(l.d) }))), "scène :", JSON.stringify(raw.scene.map((c) => ({ at: Math.round(c.t - t0), n: c.n }))));
    results.push({ ...a, intervals, loaf: raw.loaf });
  }
  cpu = await prof.stop();
  const all = (k) => results.flatMap((r) => r[k]);
  const intervals = all("intervals");
  const loaf = all("loaf");
  return {
    tableau: name,
    traits: results.length,
    vitesse_px_s: r1(q(results.map((r) => r.v), 0.5)),
    echantillons_hz: r1(q(results.map((r) => r.hz), 0.5)),
    retard_evenement_dessin_ms: { p50: r1(q(all("delays"), 0.5)), p95: r1(q(all("delays"), 0.95)), n: all("delays").length },
    ecart_pointe_px: { p50: r1(q(all("gaps"), 0.5)), p95: r1(q(all("gaps"), 0.95)) },
    ecart_pointe_ms: { p50: r1(q(all("gapsMs"), 0.5)), p95: r1(q(all("gapsMs"), 0.95)) },
    age_dernier_echantillon_ms: { p50: r1(q(all("held"), 0.5)), p95: r1(q(all("held"), 0.95)) },
    images: {
      dessins: results.reduce((n, r) => n + r.draws, 0),
      intervalle_p50: r1(q(intervals, 0.5)),
      intervalle_p95: r1(q(intervals, 0.95)),
      intervalle_max: r1(intervals.length ? Math.max(...intervals) : null),
      part_sup_25ms: r1((intervals.filter((d) => d > 25).length / Math.max(1, intervals.length)) * 100),
      longues: loaf.length,
      longue_max_ms: r1(loaf.length ? Math.max(...loaf.map((l) => l.d)) : null),
    },
    cpu_ms: cpu === null ? null : { wasm_par_trait: r1(cpu.wasm / results.length), wasm_par_image: r1(cpu.wasm / Math.max(1, results.reduce((n, r) => n + r.draws, 0))), js_par_trait: r1(cpu.js / results.length), parts: cpu.parts },
  };
}

function profiler(cdp) {
  return {
    start: async () => {
      await cdp.send("Profiler.enable");
      await cdp.send("Profiler.setSamplingInterval", { interval: 200 });
      await cdp.send("Profiler.start");
    },
    async stop() {
      const { profile } = await cdp.send("Profiler.stop");
      const byId = new Map(profile.nodes.map((n) => [n.id, n]));
      const parts = {};
      (profile.samples ?? []).forEach((id, k) => {
        const f = byId.get(id).callFrame;
        const where = f.url.startsWith("wasm://") || /wasm-function|\$func/.test(f.functionName) || f.url.endsWith(".wasm") ? "wasm" : f.url === "" ? (f.functionName.startsWith("(") ? f.functionName : "natif") : "js";
        parts[where] = (parts[where] ?? 0) + (profile.timeDeltas?.[k] ?? 0) / 1000;
      });
      if (process.env.OJ81_DETAIL) {
        const self = new Map();
        (profile.samples ?? []).forEach((id, k) => {
          const f = byId.get(id).callFrame;
          const key = `${f.functionName || "(anonyme)"} ${f.url.split("/").pop()}:${f.lineNumber}`;
          self.set(key, (self.get(key) ?? 0) + (profile.timeDeltas?.[k] ?? 0) / 1000);
        });
        console.log("profil :", [...self].filter(([k]) => !/^\((idle|program)\)/.test(k)).sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, v]) => `${v.toFixed(0)} ms ${k}`).join("\n"));
      }
      const round = Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, Math.round(v)]));
      return { wasm: parts.wasm ?? 0, js: parts.js ?? 0, parts: round };
    },
  };
}

async function main() {
  const pw = await loadPlaywright();
  if (!pw) {
    console.log("OJ81 latence : playwright absent");
    process.exit(2);
  }
  const server = await serve({ dist: DIST_DIR });
  const base = `http://127.0.0.1:${server.address().port}`;
  const browser = await pw.chromium.launch({ args: ["--no-sandbox"] });
  const out = { commit: gitSha(), dist: DIST_DIR, hz: HZ, vitesse: SPEED, query: QUERY, sans_predits: NO_PREDICTED, tableaux: [] };
  try {
    for (const name of BOARDS) {
      const ctx = await browser.newContext({ viewport: VIEW, deviceScaleFactor: 2, hasTouch: true });
      const page = await ctx.newPage();
      const errors = [];
      page.on("pageerror", (e) => errors.push(String(e)));
      await ctx.addInitScript(probes);
      if (NO_PREDICTED) await ctx.addInitScript(() => { PointerEvent.prototype.getPredictedEvents = () => []; });
      await foldOptions(page);
      const cdp = await ctx.newCDPSession(page);
      const sep = QUERY === "" ? "?" : "&";
      await page.goto(`${base}/${QUERY}${sep}fichiers=repli`.replace("/&", "/?"));
      await page.waitForSelector('#stage[data-ready="1"]', { timeout: 30000 });
      await frames(page);
      if (SHOTS) {
        await page.evaluate(() => {
          const c = document.createElement("div");
          c.style.cssText = "position:fixed;left:-9px;top:-9px;width:18px;height:18px;border:2px solid #e11d48;border-radius:50%;pointer-events:none;z-index:999999;box-sizing:border-box";
          document.body.append(c);
          window.__oj81.cross = c;
        });
      }
      const box = await stageBox(page, 600);
      if (name !== "vide") await loadBoard(page, cdp, box);
      if (name === "zoome") {
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
        await page.keyboard.down("Control");
        for (let i = 0; i < 12; i++) await page.mouse.wheel(0, -100);
        await page.keyboard.up("Control");
        await frames(page);
      }
      await page.click(item("pen"));
      await frames(page);
      const cam = await page.getAttribute("#stage", "data-camera");
      const r = await measureBoard(page, cdp, name, profiler(cdp));
      out.tableaux.push({ ...r, camera: cam, erreurs: errors });
      console.log(JSON.stringify(out.tableaux.at(-1)));
      const w = await measureWriting(page, cdp, name);
      out.tableaux.push({ ...w, erreurs: errors });
      console.log(JSON.stringify(out.tableaux.at(-1)));
      await ctx.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
  if (JSON_OUT) writeFileSync(JSON_OUT, JSON.stringify(out, null, 2));
}

main().catch((e) => {
  console.error(`OJ81 latence : ${e instanceof Echec ? e.message : e.stack}`);
  process.exit(1);
});
