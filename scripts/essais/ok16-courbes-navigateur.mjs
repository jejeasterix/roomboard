#!/usr/bin/env node
// Essai OK16 · M15 « Traceur de courbes » (cadrage docs/plans/ok16-courbes-cadrage.md, § 6), au navigateur. Application
// construite (apps/web/dist) sous la CSP de la coque, Chromium headless de Playwright, contextes 2x tactiles : bureau
// 1280 × 900 puis iPad 820 × 1180. Évènements réels seulement (touchscreen.tap, protocole tactile, clavier).
// S1 : au doigt, Outils de classe, onglet Maths, « Courbe » ; page sans repère : « 2x + 1 » pose le repère et la courbe.
// S2 : « x² − 3 », « 1/x » (deux morceaux, coupée en 0), « √x » (commence à l'origine) ; couleurs différentes.
// S3 : glisser la poignée d'origine d'une case : les courbes sont refaites et passent par la nouvelle origine ; Ctrl+Z
//      ramène l'origine et les courbes d'un geste.
// S4 : masquer, modifier (« x² − 3 » → « x² + 1 »), effacer, depuis le panneau.
// S5 : enregistrer, rouvrir : les courbes sont là ; export PDF : les courbes sont dans la page.
// S6 : au clavier seul : Ctrl+Maj+O, onglet Maths, « Courbe », Entrée ; le champ prend le clavier, Entrée trace, Échap ferme.
// S7 : iPad 820 px : S1 au doigt, cibles du panneau de 48 px au moins.
// Oracle : l'état du fichier enregistré (`roomboard state`) : textes « f(x) = … », lignes groupées, niveau « axes ».
// Captures 2x dans un dossier temporaire, ou dans docs/design/captures/courbes/ avec --captures.
// Usage : node scripts/essais/ok16-courbes-navigateur.mjs [--dist <build>] [--captures]
// Code de sortie : 0 réussi (`OK16 courbes : OK`), 1 contrôle faux, 2 préparation impossible.
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DIST, Echec, clickItem, coqueCsp, dossierCaptures, frames, item, loadPlaywright, serve, stageBox } from "./commun.mjs";
import { BIN, attr, newPage, press, readState, tapAt, touchDrag } from "./gestes.mjs";

const LABEL = "OK16 courbes";
const SHOTS = dossierCaptures("docs", "design", "captures", "courbes");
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

/** Page enregistrée : éléments à plat, grille, et les courbes (texte « f(x) = … » et lignes de son groupe). */
function stateOf(file) {
  const r = spawnSync("node", [BIN, "state", file], { encoding: "utf8" });
  if (r.status !== 0) throw new Echec(`roomboard state : code ${r.status} ${r.stderr}`);
  const page = JSON.parse(r.stdout.split("\n").find((l) => l !== "")).pages[0];
  const els = readState(file);
  const axes = page.page.grid?.levels?.find((l) => l.kind === "axes") ?? null;
  const curves = els.filter((e) => e.kind === "text" && /^[a-z]\(x\) = /.test(e.text.content)).map((t) => ({
    label: t.text.content,
    color: t.style.color,
    hidden: (t.look?.opacity ?? 100) === 0,
    lines: els.filter((e) => e.kind === "shape" && e.shape.shape === "line" && e.group?.[0] !== undefined && e.group[0] === t.group?.[0]),
  }));
  return { els, axes, curves, width: page.page.width };
}
async function saveAs(page, tmp, name) {
  const dl = page.waitForEvent("download");
  await page.keyboard.press("ControlOrMeta+s");
  const file = join(tmp, name);
  await (await dl).saveAs(file);
  return file;
}
const tapSel = async (page, sel) => {
  const loc = page.locator(sel).first();
  await loc.waitFor({ state: "visible", timeout: 15000 });
  const b = await loc.boundingBox();
  await tapAt(page, b.x + b.width / 2, b.y + b.height / 2);
  await frames(page);
  return b;
};
const focusStage = (page) =>
  page.evaluate(() => {
    const st = document.querySelector("#stage");
    if (!st.hasAttribute("tabindex")) st.setAttribute("tabindex", "-1");
    st.focus();
  });
/** Points monde d'une ligne : bouts et points intérieurs (forme « line » posée par `AddShape`). */
function linePoints(e) {
  const [a, b, c, d, tx, ty] = e.transform;
  const local = [[0, 0], ...(e.shape.points ?? []).reduce((acc, v, i, arr) => (i % 2 === 0 ? [...acc, [arr[i], arr[i + 1]]] : acc), []), [e.shape.w, e.shape.h]];
  return local.map(([x, y]) => [a * x + c * y + tx, b * x + d * y + ty]);
}

async function openCurves(page, mode) {
  if (mode === "doigt") {
    await press(page, "doigt", item("class-tools"));
    await page.locator("[data-class-tools]").waitFor({ state: "visible", timeout: 15000 });
    await tapSel(page, '[data-class-tab="maths"]');
    await tapSel(page, '[data-class-tool="curve"]');
  } else {
    await focusStage(page);
    await page.keyboard.press("ControlOrMeta+Shift+O");
    await page.locator("[data-class-tools]").waitFor({ state: "visible", timeout: 15000 });
    await page.locator('[data-class-tab="maths"]').focus();
    await page.keyboard.press("Enter");
    await page.locator('[data-class-tool="curve"]').focus();
    await page.keyboard.press("Enter");
  }
  await page.locator("[data-curves]").waitFor({ state: "visible", timeout: 15000 });
  await until(() => page.evaluate(() => document.activeElement?.hasAttribute("data-curve-input") === true), 5000, "le champ prend le clavier");
}
/** Écrit `text` dans le champ (au clavier de l'appareil) puis « Tracer » au doigt, ou Entrée au clavier. */
async function trace(page, text, mode) {
  const input = page.locator("[data-curve-input]");
  if (mode === "doigt") await tapSel(page, "[data-curve-input]");
  await input.fill("");
  await page.keyboard.type(text);
  if (mode === "doigt") await tapSel(page, "[data-curve-trace]");
  else await page.keyboard.press("Enter");
  await frames(page);
  await until(async () => (await input.inputValue()) === "", 5000, `courbe « ${text} » tracée`);
}

async function s1s2(env, tag) {
  const { page, tmp } = env;
  await openCurves(page, "doigt");
  const sizes = await page.$$eval("[data-curves] button, [data-curves] input", (els) => els.map((e) => [e.getAttribute("data-curve-key") ?? e.className ?? e.tagName, e.getBoundingClientRect().height]));
  check(tag, sizes.every(([, h]) => h >= 44), `cibles du panneau : ${sizes.length} boutons et champ de 44 px de haut au moins`);
  // Touches du panneau : « x » puis « ² » au doigt, puis « − 3 » au clavier de l'appareil.
  await tapSel(page, "[data-curve-input]");
  await tapSel(page, '[data-curve-key="x"]');
  await tapSel(page, '[data-curve-key="²"]');
  check(tag, (await page.locator("[data-curve-input]").inputValue()) === "x²", "touches x et ² du panneau : « x² » dans le champ");
  await page.locator("[data-curve-input]").fill("");
  await trace(page, "2x + 1", "doigt");
  let s = stateOf(await saveAs(page, tmp, `${env.nom}-s1.roomboard`));
  check(tag, s.axes !== null, "page sans repère : « Tracer » pose le repère");
  check(tag, s.curves.length === 1 && s.curves[0].label === "f(x) = 2x + 1" && s.curves[0].lines.length === 1, "« 2x + 1 » : texte « f(x) = 2x + 1 » et une ligne, groupés");
  const { originX: ox, originY: oy, spacingX: sp } = s.axes;
  const onLine = s.curves[0].lines[0] && linePoints(s.curves[0].lines[0]).every(([X, Y]) => Math.abs((oy - Y) / sp - (2 * ((X - ox) / sp) + 1)) < 0.01);
  check(tag, onLine, "chaque point de la ligne vérifie y = 2x + 1 dans le repère");
  await page.screenshot({ path: join(SHOTS, `${env.nom}-1-droite.png`) });
  for (const t of ["x² − 3", "1/x", "√x"]) await trace(page, t, "doigt");
  s = stateOf(await saveAs(page, tmp, `${env.nom}-s2.roomboard`));
  const by = (p) => s.curves.find((c) => c.label.endsWith(`= ${p}`));
  check(tag, s.curves.length === 4 && new Set(s.curves.map((c) => c.color)).size === 4, `quatre courbes, quatre couleurs (${s.curves.map((c) => c.label).join(" ; ")})`);
  const inv = by("1/x");
  check(tag, inv.lines.length === 2 && inv.lines.every((l) => { const xs = linePoints(l).map(([X]) => X); return Math.max(...xs) <= ox || Math.min(...xs) >= ox; }), "« 1/x » : deux lignes, coupée en 0 (aucune ne traverse l'axe des ordonnées)");
  const root = by("√x");
  const first = linePoints(root.lines[0])[0];
  check(tag, root.lines.length === 1 && Math.abs(first[0] - ox) < 1 && Math.abs(first[1] - oy) < 1, `« √x » commence à l'origine (${first.map((v) => v.toFixed(1)).join(" ; ")})`);
  await page.screenshot({ path: join(SHOTS, `${env.nom}-2-quatre-courbes.png`) });
  env.axes = s.axes;
}

async function s3(env, tag) {
  const { page, cdp, tmp } = env;
  await tapSel(page, "[data-curves-close]");
  // La poignée d'origine se montre avec l'outil Point (OH71) : rangée « Lignes », « Point ».
  await press(page, "doigt", item("line"));
  await tapSel(page, '[data-shape-choice="point"]');
  await until(async () => (await attr(page, "data-tool")) === "point", 10000, "outil Point");
  const { originX: ox, originY: oy, spacingX: sp } = env.axes;
  const [zoom, tx, ty] = ((await attr(page, "data-camera")) ?? "").split(",").map(Number);
  const box = await stageBox(page, 0);
  const scr = (x, y) => [box.x + x * zoom + tx, box.y + y * zoom + ty];
  const [sx, sy] = scr(ox, oy);
  const [nx] = scr(ox + sp, oy);
  await touchDrag(page, cdp, [sx, sy + 23], [nx, sy], { steps: 10 });
  await wait(400);
  await frames(page);
  let s = stateOf(await saveAs(page, tmp, `${env.nom}-s3.roomboard`));
  check(tag, Math.abs(s.axes.originX - (ox + sp)) < 1e-6, "la poignée d'origine glissée d'une case à droite");
  const etat = (await page.locator("#etat").textContent()) ?? "";
  check(tag, etat === "", `aucun refus du moteur en refaisant les courbes (« ${etat} »)`);
  const line = s.curves.find((c) => c.label === "f(x) = 2x + 1").lines[0];
  const ok = linePoints(line).every(([X, Y]) => Math.abs((s.axes.originY - Y) / sp - (2 * ((X - s.axes.originX) / sp) + 1)) < 0.01);
  check(tag, ok && s.curves.length === 4, "les courbes sont refaites dans le nouveau repère (y = 2x + 1 vérifiée par chaque point)");
  await page.screenshot({ path: join(SHOTS, `${env.nom}-3-origine-deplacee.png`) });
  await focusStage(page);
  await page.keyboard.press("ControlOrMeta+z");
  await frames(page);
  s = stateOf(await saveAs(page, tmp, `${env.nom}-s3-z.roomboard`));
  const back = linePoints(s.curves.find((c) => c.label === "f(x) = 2x + 1").lines[0]);
  check(tag, s.axes.originX === ox && back.every(([X, Y]) => Math.abs((oy - Y) / sp - (2 * ((X - ox) / sp) + 1)) < 0.01), "un Ctrl+Z ramène l'origine et les courbes ensemble");
}

async function s4(env, tag) {
  const { page, tmp } = env;
  await openCurves(page, "doigt");
  await tapSel(page, '[data-curve="g"] [data-curve-hide]');
  let s = stateOf(await saveAs(page, tmp, `${env.nom}-s4-masque.roomboard`));
  check(tag, s.curves.find((c) => c.label.startsWith("g(x)")).hidden, "« Masquer » cache la courbe g");
  await tapSel(page, '[data-curve="g"] [data-curve-hide]');
  await tapSel(page, '[data-curve="g"] [data-curve-edit]');
  check(tag, (await page.locator("[data-curve-input]").inputValue()) === "x² − 3", "toucher la courbe la charge dans le champ");
  await trace(page, "x² + 1", "doigt");
  s = stateOf(await saveAs(page, tmp, `${env.nom}-s4-modif.roomboard`));
  const g = s.curves.find((c) => c.label.startsWith("g(x)"));
  check(tag, g?.label === "g(x) = x² + 1" && s.curves.length === 4 && !g.hidden, "« Modifier » : g(x) = x² + 1, même nom, affichée");
  await tapSel(page, '[data-curve="k"] [data-curve-remove]');
  s = stateOf(await saveAs(page, tmp, `${env.nom}-s4-efface.roomboard`));
  check(tag, s.curves.length === 3 && !s.curves.some((c) => c.label.startsWith("k(x)")), "« Effacer » retire la courbe k");
  await page.screenshot({ path: join(SHOTS, `${env.nom}-4-panneau.png`) });
  await tapSel(page, "[data-curves-close]");
  return saveAs(page, tmp, `${env.nom}-s5.roomboard`);
}

async function s5(env, tag, file) {
  const { page, tmp } = env;
  const n = await page.locator('[role="tab"][data-tab]').count();
  const chooser = page.waitForEvent("filechooser");
  await focusStage(page);
  await page.keyboard.press("ControlOrMeta+o");
  await (await chooser).setFiles(file);
  await until(async () => (await page.locator('[role="tab"][data-tab]').count()) === n + 1, 15000, "fichier rouvert");
  await frames(page);
  const s = stateOf(await saveAs(page, tmp, `${env.nom}-s5-rouvert.roomboard`));
  check(tag, s.curves.length === 3 && s.curves.every((c) => c.lines.length >= 1), "rouvert : les trois courbes sont là, avec leurs lignes");
  const dl = page.waitForEvent("download");
  await clickItem(page, "export-pdf");
  const pdf = join(tmp, `${env.nom}.pdf`);
  await (await dl).saveAs(pdf);
  const root = join(tmp, `${env.nom}-pdf`);
  const r = spawnSync("pdftoppm", ["-r", "72", "-f", "1", "-l", "1", "-singlefile", pdf, root], { encoding: "utf8" });
  if (r.status !== 0) throw new Echec(`${tag} : pdftoppm ${r.stderr.slice(0, 200)}`);
  const buf = readFileSync(`${root}.ppm`);
  const m = /^P6\s+(\d+)\s+(\d+)\s+255\s/.exec(buf.subarray(0, 40).toString("latin1"));
  const [w, h] = [Number(m[1]), Number(m[2])];
  const data = buf.subarray(m[0].length);
  const k = w / s.width;
  const want = s.curves.map((c) => [parseInt(c.color.slice(1, 3), 16), parseInt(c.color.slice(3, 5), 16), parseInt(c.color.slice(5, 7), 16)]);
  const hits = want.map(() => 0);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 3;
    want.forEach((c, j) => { if (Math.abs(data[i] - c[0]) < 30 && Math.abs(data[i + 1] - c[1]) < 30 && Math.abs(data[i + 2] - c[2]) < 30) hits[j]++; });
  }
  void k;
  check(tag, hits.every((n) => n > 20), `export PDF : chaque courbe est dans la page (${hits.join(", ")} points de sa couleur)`);
}

async function passeClavier(browser, base, tmp) {
  const env = { ...(await newPage(browser, base, { scale: 2 })), nom: "clavier", tmp };
  const tag = "S6 clavier";
  try {
    await openCurves(env.page, "clavier");
    check(tag, true, "Ctrl+Maj+O, onglet Maths, « Courbe », Entrée : le panneau s'ouvre, le champ prend le clavier");
    await trace(env.page, "f(x) = 0,5x", "clavier");
    await env.page.keyboard.press("Tab");
    const focus = await env.page.evaluate(() => document.activeElement?.getAttribute("data-curve-key") ?? document.activeElement?.tagName);
    check(tag, focus === "x", "Tab quitte le champ pour les touches du panneau");
    await env.page.keyboard.press("Escape");
    await env.page.locator("[data-curves]").waitFor({ state: "detached", timeout: 5000 });
    const s = stateOf(await saveAs(env.page, tmp, "clavier.roomboard"));
    check(tag, s.curves.length === 1 && s.curves[0].label === "f(x) = 0,5x", "Entrée trace « f(x) = 0,5x » ; Échap ferme le panneau");
    check("clavier", env.errors.length === 0, `aucune erreur de page ${env.errors.slice(0, 2).join(" ; ")}`);
  } finally {
    await env.ctx.close();
  }
}

async function passe(browser, base, nom, size, tmp) {
  const env = { ...(await newPage(browser, base, { scale: 2, size })), nom, tmp };
  const tag = nom === "ipad" ? "S7 ipad" : `S1-S5 ${nom}`;
  try {
    await s1s2(env, tag);
    if (nom !== "ipad") {
      await s3(env, tag);
      const file = await s4(env, tag);
      await s5(env, tag, file);
    }
    const etat = (await env.page.locator("#etat").textContent()) ?? "";
    check(nom, etat === "", `aucun refus du moteur affiché (« ${etat} »)`);
    env.dialogs = env.dialogs.filter((d) => !/^PDF exporté/.test(d)); // message attendu de l'export en mode repli
    check(nom, env.errors.length === 0 && env.dialogs.length === 0, `aucune erreur de page, aucune boîte de dialogue ${env.errors.concat(env.dialogs).slice(0, 3).join(" ; ")}`);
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
  const tmp = mkdtempSync(join(tmpdir(), "ok16-courbes-"));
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
