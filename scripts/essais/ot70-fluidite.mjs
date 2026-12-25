#!/usr/bin/env node
// OT70 (S5) : coût d'un pas de glisser sur une page de 10 000 traits et 300 formes, avant et après les repères d'alignement.
// Mesure à la main, jamais jouée par verifier.sh (aucun seuil). Les deux constructions alternent, `--tours` fois ; un pas : le
// temps des gestionnaires de pointeur et des images d'animation. Aimant allumé, grille montrée.
// Un pas que l'accroche laisse en place ne repeint rien : le coût qui se voit est celui des pas qui repeignent (plus de 5 ms).
// `--eteint` : aimant éteint, chaque pas repeint.
// Usage : node scripts/essais/ot70-fluidite.mjs --avant <build> [--apres <build>] [--tours 2] [--eteint]
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { loadavg, tmpdir } from "node:os";
import { join } from "node:path";
import { DIST, dropFile, frames, loadPlaywright, serve, stageBox } from "./commun.mjs";
import { attr, BIN, newPage, useTool, waitAttr } from "./gestes.mjs";

const argv = process.argv.slice(2);
const flag = (name, d) => { const i = argv.indexOf(name); return i < 0 ? d : argv[i + 1]; };
const pw = await loadPlaywright();
if (!pw) { console.error("Playwright absent (cache npx)"); process.exit(2); }
const tmp = mkdtempSync(join(tmpdir(), "ot70-fluidite-"));
const doc = join(tmp, "dense.roomboard");
const page0 = "$page:0";
const style = { color: "#182946", width: 3 };
const ops = [{ type: "SetGrid", page: page0, grid: { visible: true, snap: !argv.includes("--eteint"), above: false, levels: [{ kind: "squares", spacingX: 40, spacingY: 40, originX: 0, originY: 0, color: "#94a3b8", line: "solid", lineWidth: 1, snap: true, visible: true }] } }];
for (let i = 0; i < 10000; i++) {
  const [x, y] = [20 + (i % 125) * 15, 20 + Math.floor(i / 125) * 13];
  ops.push({ type: "CommitStroke", page: page0, points: [0, 3, 6, 9].flatMap((d) => [x + d, y + (d % 2) * 4, 0.5]), style });
}
for (let i = 0; i < 300; i++) {
  const [x, y] = [30 + (i % 25) * 74, 30 + Math.floor(i / 25) * 85];
  ops.push({ type: "AddShape", page: page0, shape: "rect", x0: x, y0: y, x1: x + 51, y1: y + 37, style, fill: "#bfdbfe" });
}
const made = spawnSync("node", [BIN, "run", "--new", "--ops", "-", "--out", doc], { encoding: "utf8", input: ops.map((o) => JSON.stringify(o)).join("\n") + "\n", maxBuffer: 1 << 28 });
if (made.status !== 0) throw new Error(made.stderr || made.stdout.slice(-300));

function probe() {
  const costs = (window.__cout = { raf: [], ptr: [], images: [] });
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) => raf((t) => { const a = performance.now(); try { cb(t); } finally { costs.raf.push(performance.now() - a); costs.images.push(t); } });
  const add = EventTarget.prototype.addEventListener;
  EventTarget.prototype.addEventListener = function (type, fn, o) {
    if (!["pointermove", "pointerrawupdate", "pointerdown"].includes(type) || typeof fn !== "function") return add.call(this, type, fn, o);
    return add.call(this, type, function (e) { const a = performance.now(); try { return fn.call(this, e); } finally { costs.ptr.push([type, performance.now() - a]); } }, o);
  };
}
const STEPS = 60;
async function measure(browser, base) {
  const s = await newPage(browser, base, { size: { width: 1920, height: 1080 }, init: probe });
  await dropFile(s.page, "#stage", "dense.roomboard", readFileSync(doc));
  await waitAttr(s.page, "data-elements", "10300");
  await useTool(s.page, "doigt", "select");
  const [z, tx, ty] = (await attr(s.page, "data-camera")).split(",").map(Number);
  const box = await stageBox(s.page);
  const at = (x, y) => [box.x + x * z + tx, box.y + y * z + ty];
  const from = at(30 + 12 * 74 + 25, 30 + 5 * 85 + 18);
  await s.page.mouse.move(...from);
  await s.page.evaluate(() => { for (const k of ["raf", "ptr", "images"]) window.__cout[k].length = 0; });
  await s.page.mouse.down();
  await frames(s.page);
  const down = await s.page.evaluate(() => window.__cout.ptr.filter(([t]) => t === "pointerdown").reduce((n, [, ms]) => n + ms, 0));
  const each = [];
  for (let k = 1; k <= STEPS; k++) {
    await s.page.evaluate(() => { for (const x of ["raf", "ptr"]) window.__cout[x].length = 0; });
    await s.page.mouse.move(from[0] + k * 4, from[1] + k * 2);
    await frames(s.page);
    each.push(await s.page.evaluate(() => window.__cout.raf.reduce((n, x) => n + x, 0) + window.__cout.ptr.reduce((n, [, x]) => n + x, 0)));
  }
  await s.page.mouse.up();
  await s.ctx.close();
  return { down, first: each[0], steps: each.slice(1) };
}
const med = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
const p95 = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length * 0.95)];
const builds = { avant: flag("--avant"), apres: flag("--apres", DIST) };
const browser = await pw.chromium.launch({ args: ["--no-sandbox", "--enable-unsafe-swiftshader", "--use-angle=swiftshader"] });
const got = { avant: [], apres: [] };
for (let t = 0; t < Number(flag("--tours", "2")); t++) {
  for (const [name, dist] of Object.entries(builds)) {
    if (dist === undefined) continue;
    const server = await serve({ dist });
    got[name].push(await measure(browser, `http://127.0.0.1:${server.address().port}`));
    server.close();
  }
}
await browser.close();
rmSync(tmp, { recursive: true, force: true });
for (const [name, runs] of Object.entries(got)) {
  if (runs.length === 0) continue;
  const steps = runs.flatMap((r) => r.steps);
  const painted = steps.filter((x) => x > 5);
  console.log(`${name} : ${painted.length} pas repeints sur ${steps.length}, médiane ${med(painted).toFixed(1)} ms ; tous les pas, 95e centile ${p95(steps).toFixed(1)} ms ; appui ${med(runs.map((r) => r.down)).toFixed(1)} ms ; premier pas ${med(runs.map((r) => r.first)).toFixed(1)} ms`);
}
console.log(`charge sur 1 min : ${loadavg()[0].toFixed(1)}`);
