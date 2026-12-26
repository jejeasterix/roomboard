#!/usr/bin/env node
// OT70 : repères d'alignement entre objets (cadrage docs/plans/ot70-reperes-cadrage.md, S1 à S4). Application construite servie
// en local, Chromium sans tête. Glisser au doigt (protocole CDP) et à la souris, dans les quatre cas grille montrée ou cachée ×
// aimant allumé ou éteint ; place lue dans le fichier enregistré, ligne lue sur l'écran pendant le geste et absente après.
// `--captures <dossier>` : images pendant le geste, sur fond clair, foncé et photo, à 1 280 × 800, 1 920 × 1 080 et 820 × 1 180.
// `--images` : les captures seules.
// Usage : node scripts/essais/ot70-reperes-navigateur.mjs [--dist <build>] [--captures <dossier> [--images]]
// Code de sortie : 0 réussi (« Repères : OK »), 1 échec, 2 outil absent.
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Echec, dropFile, frames, item, loadPlaywright, serve, stageBox } from "./commun.mjs";
import { BIN, attr, newPage, pixelAt, saved, touchDrag, useTool, waitAttr } from "./gestes.mjs";

const argv = process.argv.slice(2);
const flag = (name) => { const i = argv.indexOf(name); return i < 0 ? undefined : argv[i + 1]; };
const captures = flag("--captures");
const pw = await loadPlaywright();
if (!pw) { console.error("Playwright absent (cache npx)"); process.exit(2); }
if (captures) mkdirSync(captures, { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), "reperes-"));
const server = await serve(flag("--dist") ? { dist: flag("--dist") } : {});
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await pw.chromium.launch({ args: ["--no-sandbox", "--enable-unsafe-swiftshader", "--use-angle=swiftshader", "--disable-lcd-text", "--force-color-profile=srgb"] });
const check = (cond, msg) => { if (!cond) throw new Echec(`échec — ${msg}`); console.log(`ok — ${msg}`); };
let counter = 0;

const cli = (args, input = "") => {
  const r = spawnSync("node", [BIN, ...args], { encoding: "utf8", input });
  if (r.status !== 0) throw new Echec(`roomboard ${args[0]} : code ${r.status} ${r.stdout}${r.stderr}`);
  return r.stdout;
};
const LEVEL = { kind: "squares", spacingX: 40, spacingY: 40, originX: 0, originY: 0, color: "#94a3b8", line: "solid", lineWidth: 1, snap: true, visible: true };
/** A, l'objet déplacé, sur la grille ; B, son voisin, hors de la grille. */
const A = { x0: 480, y0: 280, x1: 680, y1: 440 };
const B = { x0: 1013, y0: 607, x1: 1253, y1: 797 };
const rect = (b, fill) => ({ type: "AddShape", page: "$page:0", shape: "rect", ...b, style: { color: "#182946", width: 4 }, fill });
function document({ visible = false, snap = true, background, grid = true } = {}) {
  const file = join(tmp, `d${counter++}.roomboard`);
  const ops = [
    ...(background ? [{ op: "background", id: background, page: "$page:0" }] : []),
    ...(grid ? [{ type: "SetGrid", page: "$page:0", grid: { visible, snap, above: false, levels: [LEVEL] } }] : []),
    rect(A, "#bfdbfe"), rect(B, "#fde68a"),
  ];
  cli(["run", "--new", "--ops", "-", "--out", file], ops.map((o) => JSON.stringify(o)).join("\n") + "\n");
  return file;
}
async function open(doc, size = { width: 1280, height: 800 }) {
  const s = await newPage(browser, base, { size });
  await dropFile(s.page, "#stage", "reperes.roomboard", readFileSync(doc));
  await waitAttr(s.page, "data-elements", "2");
  await useTool(s.page, "doigt", "select");
  return s;
}
/** Page → scène (px). */
async function toStage(page, [x, y]) {
  const [z, tx, ty] = (await attr(page, "data-camera")).split(",").map(Number);
  return [x * z + tx, y * z + ty, z];
}
const near = (a, b, tol = 0.01) => Math.abs(a - b) <= tol;
const place = (e) => ({ x: e.transform[4], y: e.transform[5], w: e.shape.w * e.transform[0] });
const state = async (page) => {
  const { file, elements } = await saved(page, tmp, `s${counter++}.roomboard`);
  return { grid: JSON.parse(cli(["state", file])).pages[0].page.grid ?? null, a: place(elements[0]) };
};
/** La ligne violette passe-t-elle au point de page `p` ? Lue sur 5 px de large : le trait en fait 2. */
async function violetAt(page, p) {
  const [x, y] = await toStage(page, p);
  for (let k = -2; k <= 2; k++) {
    const [r, g, b] = await pixelAt(page, Math.round(x) + k, Math.round(y));
    if (Math.abs(r - 0x60) < 40 && Math.abs(g - 0x44) < 40 && Math.abs(b - 0xeb) < 40) return true;
  }
  return false;
}
/** Glisse de `from` à `to` (page) ; `during` joué avant le relâché. */
async function drag(s, how, from, to, during) {
  const [a, b] = [await toStage(s.page, from), await toStage(s.page, to)];
  if (how === "doigt") {
    const end = await touchDrag(s.page, s.cdp, a, b, { hold: true });
    await during?.();
    return end();
  }
  const box = await stageBox(s.page);
  const { mouse } = s.page;
  await mouse.move(box.x + a[0], box.y + a[1]);
  await mouse.down();
  await mouse.move(box.x + b[0], box.y + b[1], { steps: 8 });
  await frames(s.page);
  await during?.();
  await mouse.up();
  await frames(s.page);
}
async function shot(page, name) {
  if (!captures) return;
  await page.screenshot({ path: join(captures, `${name}.png`), animations: "disabled", caret: "hide" });
  console.log(`capture : ${join(captures, `${name}.png`)}`);
}
/** Déplacement qui amène A à 4 px d'écran du bord gauche de B, et à 0,3 case d'une ligne de la grille. */
const CENTER = [(A.x0 + A.x1) / 2, (A.y0 + A.y1) / 2];
const GAP = [B.x0, (A.y1 + B.y0) / 2]; // entre les deux objets, sur la ligne attendue
async function nudged(page) {
  const [, , z] = await toStage(page, [0, 0]);
  return [B.x0 - A.x0 + 4 / z, 12];
}

async function quatreCas(how) {
  for (const visible of [true, false]) for (const snap of [true, false]) {
    const cas = `${how}, grille ${visible ? "montrée" : "cachée"}, aimant ${snap ? "allumé" : "éteint"}`;
    const s = await open(document({ visible, snap }));
    const [dx, dy] = await nudged(s.page);
    let line;
    await drag(s, how, CENTER, [CENTER[0] + dx, CENTER[1] + dy], async () => { line = await violetAt(s.page, GAP); });
    check(line === snap, `${cas} : ${snap ? "ligne vue pendant le geste" : "aucune ligne"}`);
    check(!(await violetAt(s.page, GAP)), `${cas} : plus de ligne après`);
    const { a, grid } = await state(s.page);
    if (snap) check(near(a.x, B.x0) && near(a.y % 40, 0), `${cas} : bord sur le voisin (${a.x}), haut sur la grille (${a.y})`);
    else check(!near(a.x, B.x0, 1) && near(a.y, A.y0 + dy, 2), `${cas} : posé sous le ${how === "doigt" ? "doigt" : "pointeur"} (${a.x.toFixed(1)}, ${a.y.toFixed(1)})`);
    check(grid.visible === visible && grid.snap === snap, `${cas} : les deux choix n'ont pas bougé`);
    await s.page.keyboard.press("ControlOrMeta+z");
    await frames(s.page);
    const back = (await state(s.page)).a;
    check(near(back.x, A.x0) && near(back.y, A.y0), `${cas} : un seul Ctrl+Z rend la place`);
    check(s.errors.length === 0, `${cas} : aucune erreur (${s.errors[0] ?? ""})`);
    await s.ctx.close();
  }
}
async function boutons() {
  const s = await open(document({ grid: false }));
  const read = async () => { const g = (await state(s.page)).grid; return g === null ? [false, false] : [g.visible, g.snap]; };
  const press = async (id) => { await s.page.locator(item(id)).first().click(); await frames(s.page); };
  const seen = [await read()];
  for (const id of ["magnet", "grid-toggle", "magnet", "grid-toggle"]) { await press(id); seen.push(await read()); }
  check(JSON.stringify(seen) === JSON.stringify([[false, false], [false, true], [true, true], [true, false], [false, false]]), `boutons « Aimant » et « Grille » : chacun ne change que le sien (${JSON.stringify(seen)})`);
  await s.page.locator(item("magnet")).first().hover();
  await s.page.waitForSelector('[role="tooltip"]:visible', { timeout: 5000 });
  check((await s.page.locator('[role="tooltip"]:visible').first().textContent()).startsWith("Aimant : aligne les éléments"), "l'infobulle dit ce que fait l'aimant");
  await s.ctx.close();
}
async function altEtTaille() {
  const s = await open(document({}));
  const [dx, dy] = await nudged(s.page);
  await s.page.keyboard.down("Alt");
  let line;
  await drag(s, "souris", CENTER, [CENTER[0] + dx, CENTER[1] + dy], async () => { line = await violetAt(s.page, GAP); });
  await s.page.keyboard.up("Alt");
  check(!line && !near((await state(s.page)).a.x, B.x0, 1), "Alt tenu : ni ligne ni accroche");
  await s.page.keyboard.press("ControlOrMeta+z");
  await frames(s.page);
  // Bord droit de A (sélectionné) tiré près du bord gauche de B.
  const [, , z] = await toStage(s.page, [0, 0]);
  await drag(s, "souris", [A.x1 + 2, CENTER[1]], [B.x0 - 4 / z, CENTER[1] + 3], async () => {
    line = await violetAt(s.page, GAP);
    await shot(s.page, "taille-1280x800");
  });
  const { a } = await state(s.page);
  check(line && near(a.x, A.x0) && near(a.x + a.w, B.x0), `taille : bord tiré sur le voisin (${(a.x + a.w).toFixed(2)}), bord opposé immobile`);
  await s.ctx.close();
}
async function images() {
  for (const [name, size] of Object.entries({ "1280x800": { width: 1280, height: 800 }, "1920x1080": { width: 1920, height: 1080 }, "820x1180": { width: 820, height: 1180 } })) {
    for (const [fond, background] of Object.entries({ clair: undefined, fonce: "ardoise", photo: "mer-vague-plage-sable" })) {
      const s = await open(document({ background, visible: fond === "clair" }), size);
      const [, , z] = await toStage(s.page, [0, 0]);
      // Bord gauche sur bord gauche, bas sur haut : les deux lignes à la fois.
      await drag(s, "doigt", CENTER, [CENTER[0] + B.x0 - A.x0 + 4 / z, CENTER[1] + B.y0 - A.y1 - 3 / z], () => shot(s.page, `${fond}-${name}`));
      const { a } = await state(s.page);
      check(near(a.x, B.x0) && near(a.y, B.y0 - (A.y1 - A.y0)), `fond ${fond}, ${name} : aligné sur les deux axes`);
      await s.ctx.close();
    }
  }
}

let code = 0;
try {
  // Le doigt seul d'abord : à trois pages de front, un premier pas en retard de 500 ms devient un appui long, donc une copie.
  if (!argv.includes("--images")) {
    await quatreCas("doigt");
    const done = await Promise.allSettled([quatreCas("souris"), boutons().then(altEtTaille)]);
    for (const r of done) if (r.status === "rejected") throw r.reason;
  }
  if (captures) await images();
  console.log("Repères : OK");
} catch (e) {
  console.error(e instanceof Echec ? e.message : e);
  code = 1;
} finally {
  await browser.close();
  server.close();
  rmSync(tmp, { recursive: true, force: true });
}
process.exit(code);
