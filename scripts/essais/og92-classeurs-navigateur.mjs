#!/usr/bin/env node
// Essai OG92 « classeurs fidèles » au navigateur (imports lot 6, critère de l'étude OG58). Application construite
// (apps/web/dist) servie en local avec la CSP de la coque, Chromium headless de Playwright, mode repli
// (`?fichiers=repli`), heure figée. Oracles : #stage[data-page|data-elements|data-selection|data-bounds], pixels du
// canvas `#scene` (les trois fonds de tableur.xlsx peints), boîtes d'alerte ; aucune requête hors de 127.0.0.1.
// Fichiers : tableur.xlsx, tableur.xls, tableur.ods du dépôt (crates/roomboard-formats/tests/fixtures, fabriqués par
// scripts/fixtures/classeurs.sh) et un classeur de 64 × 64 cases stylées fabriqué ici (fflate, aucun fichier suivi).
// Mesures écrites (jamais un seuil) : temps d'import du 64 × 64, coût d'un pas de glisser de son tableau (20 pas).
// Lancé par scripts/verifier.sh --e2e, sans option de capture. Code de sortie : 0 réussi, 1 échec, 2 outil absent.
// Usage : node scripts/essais/og92-classeurs-navigateur.mjs [--captures [--dist <dossier> --nom avant]] [--mesures [--dist <dossier>]]
//   --mesures : la mesure du 64 × 64 sans styles seule (sur l'application de la base avec --dist, pour comparer) ;
//   --profil <fichier> : profil CPU du navigateur (JSON) pendant les 20 pas du glisser, à joindre à --mesures (sinon le
//     second glisser, stylé, écrase le premier) ;
//   --taille <n> : côté du tableau mesuré, 64 par défaut (OJ39) ;
//   --captures : docs/design/captures/imports-classeurs/<nom>-tableur-xlsx@2x.png (nom : apres par défaut) ;
//   --dist : application à servir (l'application de la base pour « avant »), le reste de l'essai n'est pas joué.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { loadavg } from "node:os";
import { join } from "node:path";
import { coqueCsp, DIST, dropFile, Echec, foldOptions, frames, gitSha, inkIn, item, loadPlaywright, pageTo, ROOT, serve, stageBox, stageMouse, VIEWPORT } from "./commun.mjs";

const LABEL = "OG92 classeurs";
const FIXED = new Date("2026-11-20T08:00:00.000Z");
const FIXTURES = join(ROOT, "crates", "roomboard-formats", "tests", "fixtures");
const CAPTURES = join(ROOT, "docs", "design", "captures", "imports-classeurs");
/** Fonds de tableur.xlsx : titre bleu, en-têtes jaunes, note rouge sur rose. */
const FILLS = [
  ["bleu", [0xdd, 0xeb, 0xf7]],
  ["jaune", [0xff, 0xf2, 0xcc]],
  ["rose", [0xfc, 0xe4, 0xd6]],
];
const STEPS = 20;
/** Côté du grand tableau (cases) ; `--taille N` (OJ39) mesure le même glisser sur un petit tableau. */
const SIZE = process.argv.includes("--taille") ? Number(process.argv[process.argv.indexOf("--taille") + 1]) : 64;
if (!Number.isInteger(SIZE) || SIZE < 1 || SIZE > 64) throw new Error("--taille attend un entier de 1 à 64");
const web = createRequire(join(ROOT, "apps", "web", "package.json"));
const { zipSync, strToU8 } = web("fflate");

const args = process.argv.slice(2);
const captures = args.includes("--captures");
const distArg = args.includes("--dist") ? args[args.indexOf("--dist") + 1] : null;
const profil = args.includes("--profil") ? args[args.indexOf("--profil") + 1] : null;
const nom = args.includes("--nom") ? args[args.indexOf("--nom") + 1] : "apres";

/** Lettres de colonne (0 → A, 26 → AA). */
const letters = (i) => (i < 26 ? String.fromCharCode(65 + i) : letters(Math.floor(i / 26) - 1) + letters(i % 26));

/** Classeur de 64 × 64 cases ; stylé : en-tête gras sur fond bleu, une case sur trois sur fond jaune, colonnes de
 *  largeurs variées ; sinon les mêmes textes, sans style ni largeur (le tableau d'avant OG92). */
function grand(styled, n = SIZE) {
  const NS = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
  const REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  const PKG = "http://schemas.openxmlformats.org/package/2006/relationships";
  const SML = "application/vnd.openxmlformats-officedocument.spreadsheetml";
  let rows = "";
  for (let r = 1; r <= n; r++) {
    let cells = "";
    for (let c = 0; c < n; c++) {
      const s = !styled ? 0 : r === 1 ? 1 : (r * n + c) % 3 === 0 ? 2 : 0;
      cells += `<c r="${letters(c)}${r}" s="${s}" t="inlineStr"><is><t>L${r}C${c + 1}</t></is></c>`;
    }
    rows += `<row r="${r}">${cells}</row>`;
  }
  const cols = !styled ? "" : `<cols>${Array.from({ length: n }, (_, c) => `<col min="${c + 1}" max="${c + 1}" width="${8 + (c % 5) * 3}" customWidth="1"/>`).join("")}</cols>`;
  return zipSync({
    "[Content_Types].xml": strToU8(`<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${SML}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${SML}.styles+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${SML}.worksheet+xml"/></Types>`),
    "_rels/.rels": strToU8(`<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="${PKG}"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`),
    "xl/workbook.xml": strToU8(`<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="${NS}" xmlns:r="${REL}"><sheets><sheet name="Grand" sheetId="1" r:id="rId1"/></sheets></workbook>`),
    "xl/_rels/workbook.xml.rels": strToU8(`<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="${PKG}"><Relationship Id="rId1" Type="${REL}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rIdS" Type="${REL}/styles" Target="styles.xml"/></Relationships>`),
    "xl/styles.xml": strToU8(`<?xml version="1.0" encoding="UTF-8"?><styleSheet xmlns="${NS}"><fonts count="2"><font/><font><b/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFDDEBF7"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFF2CC"/></patternFill></fill></fills><cellXfs count="3"><xf fontId="0" fillId="0"/><xf fontId="1" fillId="2" applyFont="1" applyFill="1"/><xf fontId="0" fillId="3" applyFill="1"/></cellXfs></styleSheet>`),
    "xl/worksheets/sheet1.xml": strToU8(`<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="${NS}">${cols}<sheetData>${rows}</sheetData></worksheet>`),
  });
}

async function scenario(page, url, report) {
  const errors = [];
  const dialogs = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("dialog", async (d) => {
    dialogs.push(d.message());
    await d.accept();
  });
  const check = (cond, msg) => {
    if (!cond) throw new Echec(msg);
    console.log(`ok — ${msg}`);
  };
  const attr = (name) => page.getAttribute("#stage", name);
  const waitAttr = (name, v, timeout = 30000) =>
    page
      .waitForFunction(([n, w]) => document.querySelector("#stage")?.getAttribute(n) === w, [name, v], { timeout })
      .catch(async () => {
        throw new Echec(`${name} attendu « ${v} », lu « ${await attr(name)} » ; boîtes : ${dialogs.join(" | ")}`);
      });
  await page.goto(url);
  await page.waitForSelector("#stage", { timeout: 60000 });
  await waitAttr("data-page", "1/1");
  await frames(page);
  const box = await stageBox(page);
  const mid = [box.width / 2, box.height / 2 + 60];
  const fills = async () => {
    const out = [];
    for (const [name, rgb] of FILLS) out.push([name, await inkIn(page, [0, 0, box.width, box.height], { rgb, tol: 4 })]);
    return out;
  };

  // S0 (mesures, page vide) : 64 × 64 sans styles puis stylé : dépôt → tableau posé, puis 20 pas de glisser ; chaque
  // mesure est défaite (Ctrl+Z, glisser puis tableau) : la page redevient vide.
  await page.click(item("select"));
  await frames(page);
  const mouse = stageMouse(page);
  const measure = async (name, bytes) => {
    const t0 = Date.now();
    await dropFile(page, "#stage", name, bytes, "", mid);
    await waitAttr("data-elements", "1", 60000);
    const importMs = Date.now() - t0;
    await frames(page);
    await mouse.click(mid[0], mid[1]);
    await waitAttr("data-selection", "1");
    const b0 = await attr("data-bounds");
    await mouse.move(mid[0], mid[1]);
    await mouse.down();
    const steps = [];
    const cdp = profil === null ? null : await page.context().newCDPSession(page);
    if (cdp !== null) {
      await cdp.send("Profiler.enable");
      await cdp.send("Profiler.setSamplingInterval", { interval: 500 });
      await cdp.send("Profiler.start");
    }
    for (let i = 1; i <= STEPS; i++) {
      const t = Date.now();
      await mouse.move(mid[0] + i * 6, mid[1] + i * 3);
      await frames(page);
      steps.push(Date.now() - t);
    }
    if (cdp !== null) writeFileSync(profil, JSON.stringify((await cdp.send("Profiler.stop")).profile));
    await mouse.up();
    await frames(page);
    const moved = (await attr("data-bounds")) !== b0;
    await page.keyboard.press("Escape");
    await page.keyboard.press("Control+z");
    await page.keyboard.press("Control+z");
    await waitAttr("data-elements", "0");
    const mean = steps.reduce((a, b) => a + b, 0) / steps.length;
    const worst = Math.max(...steps);
    check(moved, `S0 : ${name} (${SIZE} × ${SIZE}, ${bytes.length} o) posé en ${importMs} ms ; glissé en ${STEPS} pas : ${mean.toFixed(1)} ms par pas en moyenne, ${worst} ms au plus (deux images d'animation comprises)`);
    return { importMs, mean, worst };
  };
  report.plain = await measure("simple.xlsx", grand(false));
  if (report.only === true) return;
  report.styled = await measure("grand.xlsx", grand(true));
  await page.click(item("pen")).catch(() => undefined);

  // S1 : tableur.xlsx déposé : « Notes » dans la page active, « Absences » dans une page neuve ; trois fonds peints.
  await dropFile(page, "#stage", "tableur.xlsx", readFileSync(join(FIXTURES, "tableur.xlsx")), "", mid);
  await waitAttr("data-page", "1/2");
  await waitAttr("data-elements", "1");
  await frames(page);
  const painted = await fills();
  check(painted.every(([, n]) => n > 150), `S1 : tableur.xlsx : deux feuilles, deux pages ; trois fonds peints (${painted.map(([k, n]) => `${k} ${n} px`).join(", ")})`);
  if (captures) {
    mkdirSync(CAPTURES, { recursive: true });
    const path = join(CAPTURES, `${nom}-tableur-xlsx@2x.png`);
    await page.screenshot({ path });
    console.log(`capture : ${path}`);
    report.capture = path;
  }
  await pageTo(page, 2);
  await waitAttr("data-elements", "1");
  check(true, "S1 : page 2 : le tableau de la feuille « Absences »");
  if (captures) {
    const path = join(CAPTURES, `${nom}-tableur-xlsx-page2@2x.png`);
    await page.screenshot({ path });
    console.log(`capture : ${path}`);
  }

  // S2 : .ods et .xls lus en valeurs sur le web, sans « exportez en PDF » ; chaque classeur ajoute sa seconde page.
  for (const [name, pages] of [["tableur.ods", "2/3"], ["tableur.xls", "2/4"]]) {
    const before = dialogs.length;
    await dropFile(page, "#stage", name, readFileSync(join(FIXTURES, name)), "", mid);
    await waitAttr("data-page", pages);
    await waitAttr("data-elements", name === "tableur.ods" ? "2" : "3");
    const said = dialogs.slice(before);
    check(said.length === 0, `S2 : ${name} lu en valeurs, sans avis : un tableau de plus dans la page active, une page neuve (${pages})${said.length > 0 ? ` ; avis : ${said.join(" | ")}` : ""}`);
  }
  if (captures) {
    await pageTo(page, 3);
    const path = join(CAPTURES, `${nom}-tableur-ods-page3@2x.png`);
    await page.screenshot({ path });
    console.log(`capture : ${path}`);
    await pageTo(page, 2);
  }

  // S3 : Ctrl+Z, trois fois, défait le .xls : son tableau de la page neuve, cette page, puis son tableau de la page 2.
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press("Control+z");
    await frames(page);
  }
  await page.waitForFunction(() => document.querySelector("#stage")?.getAttribute("data-page")?.endsWith("/3"), null, { timeout: 15000 });
  await pageTo(page, 2);
  await waitAttr("data-elements", "2");
  check(true, "S3 : Ctrl+Z, trois fois : le .xls retiré, sa page comprise (3 pages, 2 tableaux en page 2)");

  check(errors.length === 0, `aucune erreur dans la page${errors.length > 0 ? ` : ${errors.join(" | ")}` : ""}`);
}

/** Capture « avant » : l'application de la base, tableur.xlsx déposé, rien d'autre. */
async function before(page, url) {
  page.on("dialog", (d) => d.accept());
  await page.goto(url);
  await page.waitForSelector("#stage", { timeout: 60000 });
  await frames(page);
  const box = await stageBox(page);
  await dropFile(page, "#stage", "tableur.xlsx", readFileSync(join(FIXTURES, "tableur.xlsx")), "", [box.width / 2, box.height / 2 + 60]);
  await page.waitForFunction(() => document.querySelector("#stage")?.getAttribute("data-elements") === "1", null, { timeout: 30000 });
  await frames(page);
  mkdirSync(CAPTURES, { recursive: true });
  const path = join(CAPTURES, `${nom}-tableur-xlsx@2x.png`);
  await page.screenshot({ path });
  console.log(`capture : ${path} (page ${await page.getAttribute("#stage", "data-page")})`);
}

async function main() {
  console.log(`sha ${gitSha()} ; charge ${loadavg()[0].toFixed(2)}`);
  const dist = distArg ?? DIST;
  if (!existsSync(join(dist, "index.html"))) {
    console.error(`${LABEL} : ÉCHEC — ${dist} absent : lancer d'abord scripts/verifier.sh (Wasm et application)`);
    return 1;
  }
  const pw = await loadPlaywright();
  if (!pw) {
    console.error(`${LABEL} : outil absent — Playwright introuvable (npx -y playwright@1.65.1 --version, ou PLAYWRIGHT_MODULE=…)`);
    return 2;
  }
  const server = await serve({ headers: { "Content-Security-Policy": coqueCsp() }, dist });
  const port = server.address().port;
  let browser = null;
  try {
    try {
      browser = await pw.chromium.launch({ args: ["--no-sandbox"] });
    } catch (e) {
      console.error(`${LABEL} : outil absent — Chromium de Playwright : ${e instanceof Error ? e.message.split("\n")[0] : e}`);
      return 2;
    }
    const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: captures ? 2 : 1 });
    const external = [];
    await context.route("**/*", (route) => {
      const u = new URL(route.request().url());
      if (u.hostname === "127.0.0.1") return route.continue();
      external.push(u.href);
      return route.abort();
    });
    const page = await context.newPage();
    await page.clock.setFixedTime(FIXED);
    if (captures) await foldOptions(page); // panneau d'options replié : le tableau entier visible
    const url = `http://127.0.0.1:${port}/?fichiers=repli`;
    const report = {};
    if (args.includes("--mesures")) {
      report.only = true;
      await scenario(page, url, report);
    } else if (distArg !== null) await before(page, url);
    else await scenario(page, url, report);
    if (external.length > 0) throw new Echec(`requêtes hors de 127.0.0.1 : ${external.join(", ")}`);
    for (const [k, m] of [["sans styles", report.plain], ["stylé", report.styled]]) {
      if (m !== undefined) console.log(`mesures ${SIZE} × ${SIZE} ${k} : import ${m.importMs} ms ; glisser ${m.mean.toFixed(1)} ms par pas (max ${m.worst} ms) ; charge ${loadavg()[0].toFixed(2)}`);
    }
    console.log(`${LABEL} : OK`);
    return 0;
  } catch (e) {
    console.error(`${LABEL} : ÉCHEC — ${e instanceof Echec ? e.message : e instanceof Error ? e.stack : e}`);
    return 1;
  } finally {
    await browser?.close();
    server.close();
  }
}

process.exitCode = await main();
