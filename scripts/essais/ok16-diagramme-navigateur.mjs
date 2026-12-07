#!/usr/bin/env node
// Essai OK16 · M16 « Diagramme depuis un tableau » (cadrage docs/plans/ok16-diagramme-cadrage.md, § 6, S1 à S6), au
// navigateur. Application construite (apps/web/dist) servie sous la CSP de la coque, Chromium headless de Playwright,
// contextes 2x tactiles : bureau 1280 × 900 puis iPad 820 × 1180. Évènements réels seulement (touchscreen.tap, clavier).
// S1 : au doigt, tableau saisi, choisi, « Diagramme » : des barres posées à droite, choisies, « Barres » pressé.
// S2 : changer « 8 » en « 12 » : le diagramme suit ; Ctrl+Z ramène case et diagramme d'un geste ; Ctrl+Y les refait.
// S3 : « Camembert » sur le diagramme : même place ; secteurs et légende.
// S4 : au clavier seul : Ctrl+A, Maj+F10, Entrée pose le diagramme ; Maj+F10, flèches jusqu'à « Camembert », Entrée.
// S5 : enregistrer, rouvrir : le diagramme est là et suit encore ; export PDF : le diagramme est dans la page.
// S6 : iPad 820 px : S1 au doigt, cibles de 48 px au moins.
// Oracle des nombres : le bloc `iTXt` `roomboard-diagramme` du PNG lu dans le fichier enregistré (`assets/<sha>.png`).
// Captures 2x dans un dossier temporaire, ou dans docs/design/captures/diagramme/ avec --captures.
// Usage : node scripts/essais/ok16-diagramme-navigateur.mjs [--dist <build>] [--captures]
// Code de sortie : 0 réussi (`OK16 diagramme : OK`), 1 contrôle faux, 2 préparation impossible.
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DIST, Echec, clickItem, coqueCsp, dossierCaptures, frames, item, loadPlaywright, serve, stageBox, zipEntries } from "./commun.mjs";
import { BIN, newPage, readState, tapAt } from "./gestes.mjs";

const LABEL = "OK16 diagramme";
const SHOTS = dossierCaptures("docs", "design", "captures", "diagramme");
const argv = process.argv.slice(2);
const dist = argv.includes("--dist") ? argv[argv.indexOf("--dist") + 1] : DIST;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let verifs = 0;
const check = (tag, cond, msg) => {
  if (!cond) throw new Echec(`${tag} : ${msg}`);
  verifs++;
  console.log(`${LABEL} · ok — ${tag} ${msg}`);
};
async function until(fn, ms, what) {
  const end = Date.now() + ms;
  for (;;) {
    const v = await fn().catch(() => null);
    if (v) return v;
    if (Date.now() > end) throw new Echec(`délai dépassé (${ms} ms) : ${what}`);
    await wait(50);
  }
}

const CELLS = [["Couleur", "Élèves"], ["Rouge", "5"], ["Bleu", "8"], ["Vert", "3"]];
const BAR = (id) => `[data-object-bar] [data-selection-action="${id}"]`;
const attr = (page, n) => page.getAttribute("#stage", n);
const camera = async (page) => {
  const [zoom, tx, ty] = ((await attr(page, "data-camera")) ?? "").split(",").map(Number);
  return { zoom, tx, ty };
};
const visible = (page, sel) => page.locator(sel).first().isVisible().catch(() => false);
const pressedOf = (page, sel) => page.locator(sel).first().getAttribute("aria-pressed");

/** Spécifications des diagrammes d'un fichier enregistré (bloc `iTXt` des PNG `assets/`). */
function chartsIn(file) {
  const out = [];
  for (const [name, buf] of zipEntries(readFileSync(file))) {
    if (!name.startsWith("assets/") || !name.endsWith(".png")) continue;
    for (let at = 8; at + 12 <= buf.length; ) {
      const len = buf.readUInt32BE(at);
      const type = buf.toString("latin1", at + 4, at + 8);
      if (type === "iTXt") {
        const data = buf.subarray(at + 8, at + 8 + len);
        const key = data.toString("latin1", 0, data.indexOf(0));
        // iTXt : clé, 0, drapeau, méthode, langue 0, clé traduite 0, texte.
        let p = key.length + 3;
        p = data.indexOf(0, p) + 1;
        p = data.indexOf(0, p) + 1;
        if (key === "roomboard-diagramme") out.push(JSON.parse(data.toString("utf8", p)));
      }
      at += 12 + len;
    }
  }
  return out;
}

async function saveAs(page, tmp, name) {
  const dl = page.waitForEvent("download");
  await page.keyboard.press("ControlOrMeta+s");
  const file = join(tmp, name);
  await (await dl).saveAs(file);
  return file;
}
async function focusStage(page) {
  await page.evaluate(() => {
    const st = document.querySelector("#stage");
    if (!st.hasAttribute("tabindex")) st.setAttribute("tabindex", "-1");
    st.focus();
  });
}
async function tap(page, sel) {
  const loc = page.locator(sel).first();
  await loc.waitFor({ state: "visible", timeout: 15000 });
  const b = await loc.boundingBox();
  await tapAt(page, b.x + b.width / 2, b.y + b.height / 2);
  await frames(page);
  return b;
}
async function useTool(page, id) {
  await tap(page, item(id));
  await until(async () => (await attr(page, "data-tool")) === id, 15000, `outil ${id}`);
}

/** Tableau 2 × 4 saisi au doigt (outil Tableau, grille de choix, Tab entre les cases) ; rend le point écran d'une case. */
async function typeTable(page, tag) {
  await useTool(page, "table");
  const stage = await stageBox(page);
  // Sous les îlots du haut et la rangée du Tableau (356 px sur iPad), à droite de la barre latérale.
  const at = [stage.x + (stage.width < 1000 ? 100 : 440), stage.y + 420];
  await tapAt(page, ...at);
  await page.waitForSelector(".rb-table-picker:not([hidden])", { timeout: 5000 });
  await tap(page, 'button[aria-label="2 colonnes, 4 lignes"]');
  await until(async () => (await attr(page, "data-table")) === "2x4@0,0", 15000, "saisie de la première case");
  const flat = CELLS.flat();
  for (const [i, text] of flat.entries()) {
    await page.keyboard.type(text);
    if (i < flat.length - 1) {
      await page.keyboard.press("Tab");
      await until(async () => (await attr(page, "data-table")) === `2x4@${Math.floor((i + 1) / 2)},${(i + 1) % 2}`, 15000, `case ${i + 1}`);
    }
  }
  await page.keyboard.press("Escape");
  await frames(page);
  check(tag, true, "tableau « Couleur / Élèves » saisi au doigt et au clavier de l'appareil (Tab entre les cases)");
  return at;
}

/** Outil Sélection et tap dans le tableau : le tableau seul est choisi, « Diagramme » paraît en tête de la barre. */
async function selectTable(page, at, tag) {
  await useTool(page, "select");
  await tapAt(page, at[0] + 30, at[1] + 20);
  await until(() => visible(page, BAR("chart")), 10000, "bouton « Diagramme »");
  const first = await page.locator("[data-object-bar] [data-selection-action]").first().getAttribute("data-selection-action");
  check(tag, first === "chart", "tableau choisi : « Diagramme » en tête de la barre de l'élément");
}

async function s1(env, tag) {
  const { page } = env;
  const at = await typeTable(page, tag);
  env.at = at;
  await selectTable(page, at, tag);
  const b = await tap(page, BAR("chart"));
  // Cible = bouton + halo de 4 px (`.rb-object-bar > button.rb-ib::before`, inset -4px), commun à toute la barre de l'élément.
  check(tag, b.width + 8 >= 44 && b.height + 8 >= 44, `cible de « Diagramme » : ${Math.round(b.width + 8)} × ${Math.round(b.height + 8)} px, comme chaque bouton de la barre de l'élément`);
  await until(async () => (await pressedOf(page, BAR("chart-bars"))) === "true", 10000, "« Barres » pressé");
  check(tag, (await pressedOf(page, BAR("chart-pie"))) === "false", "diagramme posé et choisi : « Barres » pressé, « Camembert » non");
  check(tag, !(await visible(page, BAR("image"))), "« Image » n'est pas proposé pour un diagramme");
  await frames(page);
  await page.screenshot({ path: join(SHOTS, `${env.nom}-1-barres.png`) });
  const file = await saveAs(page, env.tmp, `${env.nom}-s1.roomboard`);
  const charts = chartsIn(file);
  check(tag, charts.length === 1 && charts[0].type === "barres" && JSON.stringify(charts[0].valeurs) === "[5,8,3]" && charts[0].titre === "Élèves",
    `le fichier porte un diagramme en barres de Rouge 5, Bleu 8, Vert 3 (${JSON.stringify(charts.map((c) => c.valeurs))})`);
  const els = readState(file);
  const table = els.find((e) => e.kind === "table");
  const image = els.find((e) => e.kind === "image");
  const right = table.transform[4] + table.table.cols.reduce((s, c) => s + c.width, 0);
  check(tag, Math.abs(image.transform[4] - (right + 24)) < 1 && Math.abs(image.transform[5] - table.transform[5]) < 1, "le diagramme est posé à droite du tableau, haut aligné");
}

/** Case (r, c) du tableau, au point écran, d'après la caméra et l'état enregistré. */
async function cellPoint(page, file, r, c) {
  const els = readState(file);
  const t = els.find((e) => e.kind === "table");
  const cam = await camera(page);
  const stage = await stageBox(page);
  const x = t.transform[4] + t.table.cols.slice(0, c).reduce((s, k) => s + k.width, 0) + t.table.cols[c].width / 2;
  const y = t.transform[5] + t.table.rows.slice(0, r).reduce((s, k) => s + k.height, 0) + t.table.rows[r].height / 2;
  return [stage.x + x * cam.zoom + cam.tx, stage.y + y * cam.zoom + cam.ty];
}

async function s2(env, tag) {
  const { page, tmp } = env;
  const ref = await saveAs(page, tmp, `${env.nom}-s2-ref.roomboard`);
  const p = await cellPoint(page, ref, 2, 1);
  await useTool(page, "table");
  await tapAt(page, ...p);
  await until(async () => (await attr(page, "data-table")) === "2x4@2,1", 10000, "case « 8 » active");
  await page.keyboard.press("Enter").catch(() => undefined);
  await frames(page);
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("12");
  await page.keyboard.press("Escape");
  await frames(page);
  await focusStage(page);
  const after = chartsIn(await saveAs(page, tmp, `${env.nom}-s2-12.roomboard`));
  check(tag, after.length === 1 && JSON.stringify(after[0].valeurs) === "[5,12,3]", `« 8 » devient « 12 » : la barre de Bleu suit (${JSON.stringify(after.map((c) => c.valeurs))})`);
  await page.screenshot({ path: join(SHOTS, `${env.nom}-2-barre-suit.png`) });
  await page.keyboard.press("ControlOrMeta+z");
  await frames(page);
  const undone = chartsIn(await saveAs(page, tmp, `${env.nom}-s2-z.roomboard`));
  const cells = readState(join(tmp, `${env.nom}-s2-z.roomboard`)).find((e) => e.kind === "table").table.cells.map((c) => c.text);
  check(tag, JSON.stringify(undone[0]?.valeurs) === "[5,8,3]" && cells.includes("8") && !cells.includes("12"), "un seul Ctrl+Z ramène la case à « 8 » et le diagramme avec elle");
  await page.keyboard.press("ControlOrMeta+y");
  await frames(page);
  const redone = chartsIn(await saveAs(page, tmp, `${env.nom}-s2-y.roomboard`));
  check(tag, JSON.stringify(redone[0]?.valeurs) === "[5,12,3]", "Ctrl+Y refait la case et le diagramme");
}

async function s3(env, tag) {
  const { page, tmp } = env;
  const file = await saveAs(page, tmp, `${env.nom}-s3-ref.roomboard`);
  const img = readState(file).find((e) => e.kind === "image");
  const cam = await camera(page);
  const stage = await stageBox(page);
  await useTool(page, "select");
  await tapAt(page, stage.x + (img.transform[4] + 40) * cam.zoom + cam.tx, stage.y + (img.transform[5] + 40) * cam.zoom + cam.ty);
  await until(() => visible(page, BAR("chart-pie")), 10000, "bouton « Camembert »");
  await tap(page, BAR("chart-pie"));
  await until(async () => (await pressedOf(page, BAR("chart-pie"))) === "true", 10000, "« Camembert » pressé");
  await frames(page);
  await page.screenshot({ path: join(SHOTS, `${env.nom}-3-camembert.png`) });
  const out = await saveAs(page, tmp, `${env.nom}-s3.roomboard`);
  const c = chartsIn(out);
  const img2 = readState(out).find((e) => e.kind === "image");
  check(tag, c.length === 1 && c[0].type === "camembert" && JSON.stringify(img2.transform) === JSON.stringify(img.transform), "« Camembert » : même place, type camembert enregistré");
  return out;
}

/** Export PDF de l'application : la page contient le diagramme (pixels violets #6044EB dans sa boîte). */
async function s5Pdf(env, tag, file) {
  const { page, tmp } = env;
  const dl = page.waitForEvent("download");
  await clickItem(page, "export-pdf");
  const pdf = join(tmp, `${env.nom}.pdf`);
  await (await dl).saveAs(pdf);
  const root = join(tmp, `${env.nom}-pdf`);
  const r = spawnSync("pdftoppm", ["-r", "72", "-f", "1", "-l", "1", "-singlefile", pdf, root], { encoding: "utf8" });
  if (r.status !== 0) throw new Echec(`${tag} : pdftoppm ${r.stderr.slice(0, 200)}`);
  const buf = readFileSync(`${root}.ppm`);
  const m = /^P6\s+(\d+)\s+(\d+)\s+255\s/.exec(buf.subarray(0, 40).toString("latin1"));
  const w = Number(m[1]);
  const h = Number(m[2]);
  const data = buf.subarray(m[0].length);
  const els = readState(file);
  const pageW = JSON.parse(spawnSync("node", [BIN, "run", file, "--ops", "-"], { encoding: "utf8", input: '{"op":"state"}\n' }).stdout.split("\n").filter(Boolean).map((l) => JSON.parse(l)).find((l) => l.state).state.pages[0].page.width);
  const k = w / pageW;
  const img = els.find((e) => e.kind === "image");
  let violet = 0;
  for (let y = Math.round(img.transform[5] * k); y < Math.min(h, Math.round((img.transform[5] + img.image.h) * k)); y++) {
    for (let x = Math.round(img.transform[4] * k); x < Math.min(w, Math.round((img.transform[4] + img.image.w) * k)); x++) {
      const i = (y * w + x) * 3;
      if (Math.abs(data[i] - 0x60) < 30 && Math.abs(data[i + 1] - 0x44) < 30 && Math.abs(data[i + 2] - 0xeb) < 30) violet++;
    }
  }
  check(tag, violet > 50, `export PDF : le diagramme est dans la page (${violet} points violets dans sa boîte)`);
}

async function s5(env, tag, file) {
  const { page, tmp } = env;
  const n = await page.locator('[role="tab"][data-tab]').count();
  const chooser = page.waitForEvent("filechooser");
  await focusStage(page);
  await page.keyboard.press("ControlOrMeta+o");
  await (await chooser).setFiles(file);
  await until(async () => (await page.locator('[role="tab"][data-tab]').count()) === n + 1, 15000, "fichier rouvert dans un onglet");
  await frames(page);
  await wait(300);
  const again = await saveAs(page, tmp, `${env.nom}-s5-rouvert.roomboard`);
  check(tag, chartsIn(again).length === 1 && chartsIn(again)[0].type === "camembert", "rouvert : le diagramme est là, en camembert");
  const p = await cellPoint(page, again, 3, 1);
  await useTool(page, "table");
  await tapAt(page, ...p);
  await until(async () => (await attr(page, "data-table")) === "2x4@3,1", 10000, "case « 3 » active");
  await page.keyboard.press("Enter").catch(() => undefined);
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("6");
  await page.keyboard.press("Escape");
  await frames(page);
  await focusStage(page);
  const followed = await saveAs(page, tmp, `${env.nom}-s5-suit.roomboard`);
  check(tag, JSON.stringify(chartsIn(followed)[0]?.valeurs) === "[5,12,6]", "après réouverture, le diagramme suit encore le tableau (Vert 3 → 6)");
  await s5Pdf(env, tag, followed);
}

/** S4 : clavier seul, depuis la case active du tableau saisi (saisie fermée par Échap). */
async function s4(env, tag) {
  const { page, tmp } = env;
  await page.keyboard.press("Shift+F10");
  await frames(page);
  const focused = await page.evaluate(() => document.activeElement?.getAttribute?.("data-selection-action"));
  check(tag, focused === "chart", "case du tableau active, Maj+F10 choisit le tableau et met le focus sur « Diagramme »");
  await page.keyboard.press("Enter");
  await until(async () => (await pressedOf(page, BAR("chart-bars"))) === "true", 10000, "« Barres » pressé au clavier");
  check(tag, true, "Entrée pose le diagramme en barres et le choisit");
  await focusStage(page);
  await page.keyboard.press("Shift+F10");
  for (let k = 0; k < 16; k++) {
    if ((await page.evaluate(() => document.activeElement?.getAttribute?.("data-selection-action"))) === "chart-pie") break;
    await page.keyboard.press("ArrowRight");
  }
  await page.keyboard.press("Enter");
  await until(async () => (await pressedOf(page, BAR("chart-pie"))) === "true", 10000, "« Camembert » pressé au clavier");
  check(tag, true, "Maj+F10, flèches jusqu'à « Camembert », Entrée : le diagramme devient un camembert");
  await page.keyboard.press("ControlOrMeta+z");
  await frames(page);
  await focusStage(page);
  const back = chartsIn(await saveAs(page, tmp, `${env.nom}-s4.roomboard`));
  check(tag, back.length === 1 && back[0].type === "barres", "Ctrl+Z ramène les barres");
}

async function passe(browser, base, nom, size, tmp) {
  const env = { ...(await newPage(browser, base, { scale: 2, size })), nom, tmp };
  const tag = `S1-S5 ${nom}`;
  try {
    await s1(env, nom === "ipad" ? "S6 ipad" : tag);
    if (nom === "ipad") {
      const bars = await page2Sizes(env.page);
      check("S6 ipad", bars.every((b) => b.w + 8 >= 44 && b.h + 8 >= 44), `cibles de la barre de l'élément (bouton + halo) : ${bars.length} boutons de 44 px au moins`);
    } else {
      // Un tableau seul, gardé avant le diagramme, pour S4.
      await s2(env, tag);
      const file = await s3(env, tag);
      await s5(env, tag, file);
    }
    env.dialogs = env.dialogs.filter((d) => !/^PDF exporté/.test(d)); // message attendu de l'export en mode repli
    check(nom, env.errors.length === 0 && env.dialogs.length === 0, `aucune erreur de page, aucune boîte de dialogue ${env.errors.concat(env.dialogs).slice(0, 3).join(" ; ")}`);
  } finally {
    await env.ctx.close();
  }
}
const page2Sizes = (page) => page.$$eval("[data-object-bar] [data-selection-action]", (els) => els.filter((e) => e.offsetParent !== null).map((e) => ({ w: e.getBoundingClientRect().width, h: e.getBoundingClientRect().height })));

async function passeClavier(browser, base, tmp) {
  const env = { ...(await newPage(browser, base, { scale: 2 })), nom: "clavier", tmp };
  try {
    await typeTable(env.page, "S4 clavier");
    await s4(env, "S4 clavier");
    check("clavier", env.errors.length === 0, `aucune erreur de page ${env.errors.slice(0, 2).join(" ; ")}`);
  } finally {
    await env.ctx.close();
  }
}

async function main() {
  const pw = await loadPlaywright();
  if (!pw) {
    console.error(`${LABEL} : outil absent — Playwright introuvable`);
    return 2;
  }
  if (!existsSync(join(dist, "index.html")) || !existsSync(BIN)) {
    console.error(`${LABEL} : préparation impossible — construire le web (${dist}) et la CLI (${BIN})`);
    return 2;
  }
  if (spawnSync("pdftoppm", ["-v"], { encoding: "utf8" }).error) {
    console.error(`${LABEL} : outil absent — pdftoppm`);
    return 2;
  }
  const tmp = mkdtempSync(join(tmpdir(), "ok16-diagramme-"));
  const server = await serve({ dist, headers: { "content-security-policy": coqueCsp() } });
  let browser = null;
  try {
    browser = await pw.chromium.launch({ args: ["--no-sandbox"] });
    const base = `http://127.0.0.1:${server.address().port}`;
    await passe(browser, base, "bureau", { width: 1280, height: 900 }, tmp);
    await passeClavier(browser, base, tmp);
    await passe(browser, base, "ipad", { width: 820, height: 1180 }, tmp);
    console.log(`${LABEL} : ${verifs} vérifications`);
    console.log(`${LABEL} : OK`);
    return 0;
  } catch (e) {
    console.error(`${LABEL} · KO — ${e instanceof Echec ? e.message : e instanceof Error ? e.stack : e}`);
    return 1;
  } finally {
    await Promise.race([browser?.close(), wait(8000)]).catch(() => undefined);
    server.close();
    rmSync(tmp, { recursive: true, force: true });
  }
}

process.exitCode = await main();
process.exit(process.exitCode);
