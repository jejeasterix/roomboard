#!/usr/bin/env node
// Essai OH67 au navigateur (cadrage oh67-tableaux-pdf, S1 à S4 ; D23, D29) : PDF de tableaux
// fabriqué ici (`pdfTableaux`, fabriques/pdf.mjs) déposé et importé en « Pouvoir modifier le texte et les images » ; la
// page 1 porte un tableau 4 × 5 ; outil Tableau touché au doigt, case touchée et retapée, « + Ligne », colonnes restées
// alignées, enregistré, rouvert ; la CLI voit le même tableau ; pages douteuses gardées en traits et boîtes, texte
// modifiable. Application construite servie avec la CSP de la coque, Chromium headless, repli (`?fichiers=repli`),
// écran tactile (`hasTouch`). Code : 0 réussi, 1 échec, 2 outil absent.
// Options : --captures (captures 2x dans docs/design/captures/imports-pdf-tableaux/, à la main seulement), --corpus
// (corpus LibreOffice d'oh67-corpus.py : critère de fin, jamais par verifier.sh).
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { attendreNouvelOnglet, gainDImport, clickItem, coqueCsp, DIST, dropFile, Echec, foldOptions, frames, gitSha, item, loadPlaywright, pageTo, ROOT, serve, solidPng, stageBox, stageMouse, TAB } from "./commun.mjs";
import { pdfDiapos, pdfTableaux, TABLEAUX } from "./fabriques/pdf.mjs";

const LABEL = "OH67 tableaux PDF";
const web = createRequire(join(ROOT, "apps", "web", "package.json"));
const lib = web("pdf-lib");
const CLI = join(ROOT, "apps", "cli", "dist", "roomboard.mjs");
const CORPUS = join(ROOT, "scripts", "essais", "fabriques", "oh67-corpus.py");
const CAPTURES = join(ROOT, "docs", "design", "captures", "imports-pdf-tableaux");
const DIALOG = '[data-panel="pdf-import"]';
const ROW_INSERT = 'button[data-table-action="table-row-insert"]';
/** Fenêtre large : la rangée contextuelle du tableau tient à côté des îlots. */
const VIEW = { width: 1600, height: 1000 };
const S = 1920 / TABLEAUX.w;
const args = process.argv.slice(2);
const opts = { captures: args.includes("--captures"), corpus: args.includes("--corpus") };
const sum = (v, n) => v.slice(0, n).reduce((a, b) => a + b, 0);
/** Centre (unités de page) de la case (r, c) d'une grille de `pdfTableaux` au coin (x, top), en points PDF. */
const cellCenter = (x, top, cols, row, r, c) => [(x + sum(cols, c) + cols[c] / 2) * S, (top + r * row + row / 2) * S];

function helpers(page, tmp) {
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
  const waitAttr = (name, v) =>
    page.waitForFunction(([n, v]) => document.querySelector("#stage")?.getAttribute(n) === v, [name, v], { timeout: 60000 }).catch(async () => {
      throw new Echec(`${name} attendu « ${v} », lu « ${await attr(name)} »`);
    });
  const tabs = () => page.locator(TAB).count();
  const waitTabs = (n) =>
    page.waitForFunction((n) => document.querySelectorAll('[role="tab"][data-tab]').length === n, n, { timeout: 60000 }).catch(async () => {
      throw new Echec(`onglets attendus ${n}, lus ${await tabs()}`);
    });
  const poses = () => page.evaluate(() => performance.getEntriesByType("measure").filter((m) => /^pdf-pose p\d+$/.test(m.name)).length);
  const camera = async () => {
    const [zoom, tx, ty] = ((await attr("data-camera")) ?? "").split(",").map(Number);
    return { zoom, tx, ty };
  };
  const fit = async () => {
    await clickItem(page, "fit-page").catch(() => undefined);
    await frames(page);
  };
  const toStage = async (x, y) => {
    const c = await camera();
    return [x * c.zoom + c.tx, y * c.zoom + c.ty];
  };
  /** Toucher au doigt le point monde (x, y). */
  const tapAt = async (x, y) => {
    const [sx, sy] = await toStage(x, y);
    const b = await stageBox(page);
    await page.touchscreen.tap(b.x + sx, b.y + sy);
    await frames(page);
  };
  const mouse = stageMouse(page);
  const editorValue = () => page.$eval("#texte-edition", (z) => ("value" in z ? z.value : z.textContent) ?? "");
  const shot = async (name) => {
    if (!opts.captures) return;
    mkdirSync(CAPTURES, { recursive: true });
    const path = join(CAPTURES, name);
    await frames(page);
    await page.screenshot({ path });
    console.log(`capture : ${path}`);
  };
  const download = async (press, name) => {
    const dl = page.waitForEvent("download");
    await press();
    const file = join(tmp, name);
    await (await dl).saveAs(file);
    return file;
  };
  const state = (file, extra = []) => {
    const r = spawnSync("node", [CLI, "state", file, ...extra], { encoding: "utf8", maxBuffer: 1 << 28 });
    if (r.status !== 0) throw new Echec(`state ${file} : code ${r.status} ; ${r.stderr}`);
    return JSON.parse(r.stdout.split("\n")[0]);
  };
  const tablesOf = (st, i) => st.pages[i].elements.filter((e) => e.kind === "table");
  const textsOf = (st, i) => st.pages[i].elements.filter((e) => e.kind === "text").map((e) => String(e.text.content));
  /** Texte de la case (r, c) d'une vue de tableau lue par `state` (ids de lignes et de colonnes). */
  const cellText = (t, r, c) => t.cells.find((x) => x.row === t.rows[r].id && x.col === t.cols[c].id)?.text ?? "";
  /** Centre (unités de page) de la case (r, c) d'un élément tableau lu par `state`. */
  const centerOf = (el, r, c) => [
    el.transform[4] + sum(el.table.cols.map((x) => x.width), c) + el.table.cols[c].width / 2,
    el.transform[5] + sum(el.table.rows.map((x) => x.height), r) + el.table.rows[r].height / 2,
  ];
  /** Dépôt d'un PDF, choix 1 vérifié, « Importer » touché au doigt ; attend l'onglet, la page 1 et les `pages` poses. */
  const importPdf = async (name, bytes, pages) => {
    const n0 = (await tabs()) - 1 + (await gainDImport(page));
    const p0 = await poses();
    await dropFile(page, "#stage", name, bytes, "application/pdf");
    await page.waitForSelector(DIALOG, { state: "visible", timeout: 30000 });
    check((await page.getAttribute(`${DIALOG} [data-choice="editable"]`, "aria-checked")) === "true", `${name} : « Pouvoir modifier le texte et les images » choisi à l'ouverture`);
    await page.tap(`${DIALOG} [data-pdf-action="import"]`);
    await page.waitForSelector(DIALOG, { state: "detached", timeout: 30000 });
    await waitTabs(n0 + 1);
    await attendreNouvelOnglet(page);
    await waitAttr("data-page", `1/${pages}`);
    await page
      .waitForFunction(([p0, n]) => performance.getEntriesByType("measure").filter((m) => /^pdf-pose p\d+$/.test(m.name)).length >= p0 + n, [p0, pages], { timeout: 120000 })
      .catch(() => {
        throw new Echec(`${name} : ${pages} poses attendues`);
      });
  };
  /** Outil Texte, clic au point monde (x, y) : la saisie s'ouvre ; rend son texte, Échap, retour à Sélection. */
  const openText = async (x, y) => {
    await page.click(item("text"));
    const [sx, sy] = await toStage(x, y);
    await mouse.click(sx, sy);
    await page.waitForSelector("#texte-edition", { state: "visible", timeout: 5000 });
    const v = await editorValue();
    await page.keyboard.press("Escape");
    await frames(page);
    await page.click(item("select"));
    return v;
  };
  return { page, errors, check, attr, waitAttr, tabs, waitTabs, camera, fit, tapAt, editorValue, shot, download, state, tablesOf, textsOf, cellText, centerOf, importPdf, openText, tmp };
}

/** S1 et S4 sur `pdfTableaux` (et S4 sur `pdfDiapos` p. 4). Écrit `<tmp>/tableaux.pdf`, relu par le lot B. */
async function s1s4(h) {
  const { page, check, attr, waitAttr } = h;
  const bytes = await pdfTableaux(lib);
  const pdfFile = join(h.tmp, "tableaux.pdf");
  await writeFile(pdfFile, bytes);

  // ---- S1 : dépôt, « Importer » touché, page 1 = un tableau 4 × 5 ; case touchée et retapée, « + Ligne » ----
  await h.importPdf("tableaux.pdf", bytes, 6);
  await h.fit();
  await h.shot("tableau-importe.png");
  await page.tap(item("table"));
  await frames(page);
  check((await attr("data-tool")) === "table", 'S1 : outil Tableau touché au doigt (data-tool="table")');
  const toolH = await page.$eval(item("table"), (b) => Math.round(b.getBoundingClientRect().height));
  check(toolH >= 48, `S1 : bouton Tableau de ${toolH} px (48 au moins)`);
  await h.tapAt(...cellCenter(TABLEAUX.x, TABLEAUX.top, TABLEAUX.cols, TABLEAUX.row, 1, 0));
  await waitAttr("data-table", "4x5@1,0");
  const before = await h.editorValue();
  check(before === TABLEAUX.rows[0][0], `S1 : la case touchée au doigt s'ouvre en saisie (« ${before} », data-table="4x5@1,0")`);
  await page.keyboard.press("Control+a");
  await page.keyboard.type("Hélium");
  await page.keyboard.press("Escape");
  await frames(page);
  check((await page.$eval("#texte-edition", (z) => z.hidden)) && (await attr("data-table")) === "4x5@1,0", "S1 : « Hélium » tapé, Échap : saisie fermée, la case reste active");
  await h.shot("tableau-case-retapee.png");
  const rowH = await page.$eval(ROW_INSERT, (b) => Math.round(b.getBoundingClientRect().height));
  check(rowH >= 48, `S1 : bouton « + Ligne » de ${rowH} px (48 au moins)`);
  // « + Ligne » par le DOM, comme c10a-tableau-navigateur.mjs (la rangée contextuelle peut passer sous un îlot).
  await page.$eval(ROW_INSERT, (b) => b.click());
  await waitAttr("data-table", "4x6@1,0");
  check(true, 'S1 : « + Ligne » : data-table="4x6@1,0"');
  await h.shot("tableau-ligne-ajoutee.png");
  const saved = await h.download(() => page.keyboard.press("Control+s"), "tableaux.roomboard");
  const st = h.state(saved);
  const [t] = h.tablesOf(st, 0);
  check(h.tablesOf(st, 0).length === 1 && t.table.cols.length === 4 && t.table.rows.length === 6, "S1 : enregistré : page 1 = un tableau de 4 colonnes et 6 lignes");
  const widths = t.table.cols.map((c) => c.width);
  check(
    widths.every((w, j) => Math.abs(w - TABLEAUX.cols[j] * S) < 0.5) && Math.abs(t.transform[4] - TABLEAUX.x * S) < 0.5 && Math.abs(t.transform[5] - TABLEAUX.top * S) < 0.5,
    `S1 : colonnes restées alignées sur le PDF (${widths.map((w) => w.toFixed(1)).join(", ")})`,
  );
  const heights = t.table.rows.map((r) => r.height);
  check(heights.slice(0, 5).every((v) => Math.abs(v - TABLEAUX.row * S) < 0.5), `S1 : bords des lignes restés alignés après « + Ligne » (${heights.slice(0, 5).map((v) => v.toFixed(1)).join(", ")}, ligne ajoutée ${heights[5].toFixed(1)})`);
  check(h.cellText(t.table, 1, 0) === "Hélium", "S1 : enregistré : la case retapée garde « Hélium »");
  const head = t.table.cells.find((x) => x.row === t.table.rows[0].id && x.col === t.table.cols[0].id);
  check(head?.text === "Gaz" && head.spans.some((s) => s.attrs.bold === true) && head.fill === TABLEAUX.fill, `S1 : en-tête « Gaz » en gras sur son fond ${TABLEAUX.fill}`);
  const debit = t.table.cells.filter((x) => x.col === t.table.cols[3].id && x.row !== t.table.rows[0].id && x.text !== "");
  check(debit.length === 4 && debit.every((x) => x.ha === "right"), "S1 : les nombres de « Débit » restent alignés à droite");
  const n1 = (await h.tabs()) - 1 + (await gainDImport(h.page));
  await dropFile(page, "#stage", "tableaux.roomboard", await readFile(saved), "application/x-roomboard");
  await h.waitTabs(n1 + 1);
  await attendreNouvelOnglet(h.page);
  await waitAttr("data-page", "1/6");
  const again = h.state(await h.download(() => page.keyboard.press("Control+s"), "tableaux-rouvert.roomboard"));
  const [t2] = h.tablesOf(again, 0);
  check(t2 !== undefined && t2.table.rows.length === 6 && h.cellText(t2.table, 1, 0) === "Hélium", "S1 : rouvert : la ligne ajoutée et « Hélium » sont là");
  const cli = h.state(pdfFile, ["--pdf", "editable"]);
  const [ct] = h.tablesOf(cli, 0);
  check(ct !== undefined && ct.table.cols.length === 4 && ct.table.rows.length === 5 && ct.table.cells.some((c) => c.text === "Gaz"), "S1 : roomboard state tableaux.pdf --pdf editable : page 1 = un tableau 4 × 5 qui contient « Gaz »");

  // ---- S4 : pages douteuses en traits et boîtes, sans perte, texte modifiable ----
  for (const [i, rows] of [[1, TABLEAUX.seules.rows], [3, TABLEAUX.cheval.rows]]) {
    const words = rows.flat().filter((w) => w !== "");
    const texts = h.textsOf(st, i).join(" ");
    check(h.tablesOf(st, i).length === 0 && h.tablesOf(cli, i).length === 0 && words.every((w) => texts.includes(w)), `S4 : page ${i + 1} : aucun tableau, tout le texte présent (${words.length} mots)`);
  }
  await pageTo(page, 2);
  await h.fit();
  const jour = await h.openText((TABLEAUX.x + TABLEAUX.pad + 8) * S, (TABLEAUX.top + TABLEAUX.row / 2) * S);
  check(jour.includes(TABLEAUX.seules.rows[0][0]), `S4 : page 2 : outil Texte, clic sur « ${TABLEAUX.seules.rows[0][0]} » : il s'ouvre en saisie (« ${jour} »)`);
  const diaposPdf = join(h.tmp, "diapos.pdf");
  await writeFile(diaposPdf, await pdfDiapos(lib, solidPng(200, 150, [40, 120, 200])));
  const dst = h.state(diaposPdf, ["--pdf", "editable"]);
  const lines = dst.pages[3].elements.filter((e) => e.kind === "shape" && e.shape.shape === "line").length;
  const dwords = ["Gaz", "Entrée", "Sortie", "O2", "CO2", "oui", "non"];
  check(h.tablesOf(dst, 3).length === 0 && lines === 8 && dwords.every((w) => h.textsOf(dst, 3).join(" ").includes(w)), `S4 : diapos p. 4 (texte à 12 pt du bord, D28) : aucun tableau, ${lines} traits, textes gardés`);
}

/** T13 : première ligne de base d'une case = haut + marge haute + CELL_TEXT_TOP × taille (`pdf-tables.ts`). */
const CELL_TEXT_TOP = 0.76;
const INSET_NEUTRAL = { left: 8, top: 8 };
/** T13 : pour chaque case non vide au début et en haut des tableaux de la page `index` (vue `state`), écart (unités de page)
 *  entre la place où RoomBoard pose son texte (coin de la zone + marge `inset`, ligne de base à + CELL_TEXT_TOP × taille
 *  du premier segment) et celle que lit pdf.js dans le PDF (origine du premier tronçon, ligne de base la plus haute dans
 *  la zone). Rend l'écart le plus grand et le nombre de cases mesurées. */
async function insetGap(h, file, st, index) {
  const pdfjs = await import(pathToFileURL(web.resolve("pdfjs-dist/legacy/build/pdf.mjs")).href);
  const task = pdfjs.getDocument({ data: new Uint8Array(await readFile(file)), isEvalSupported: false });
  const doc = await task.promise;
  const pg = await doc.getPage(index + 1);
  const vp = pg.getViewport({ scale: 1 });
  const s = 1920 / vp.width;
  const items = (await pg.getTextContent()).items
    .filter((i) => typeof i.str === "string" && i.str.trim() !== "")
    .map((i) => ({ x: i.transform[4] * s, base: (vp.height - i.transform[5]) * s }));
  await task.destroy();
  let worst = 0;
  let n = 0;
  for (const el of h.tablesOf(st, index)) {
    const t = el.table;
    const ws = t.cols.map((x) => x.width);
    const hs = t.rows.map((x) => x.height);
    for (const c of t.cells) {
      if (c.text.trim() === "" || c.ha !== undefined || c.va !== undefined) continue;
      const r = t.rows.findIndex((x) => x.id === c.row);
      const k = t.cols.findIndex((x) => x.id === c.col);
      const z = t.merges.find((m) => m.row === c.row && m.col === c.col) ?? { rows: 1, cols: 1 };
      const x0 = el.transform[4] + sum(ws, k);
      const y0 = el.transform[5] + sum(hs, r);
      const x1 = x0 + sum(ws.slice(k), z.cols);
      const y1 = y0 + sum(hs.slice(r), z.rows);
      const inside = items.filter((i) => i.x >= x0 - 1 && i.x < x1 && i.base > y0 && i.base <= y1 + 1);
      if (inside.length === 0) continue;
      const base = Math.min(...inside.map((i) => i.base));
      const x = Math.min(...inside.filter((i) => Math.abs(i.base - base) < 1).map((i) => i.x));
      const ins = c.inset ?? INSET_NEUTRAL;
      const size = c.spans[0]?.attrs?.size ?? t.size;
      worst = Math.max(worst, Math.abs(x - (x0 + ins.left)), Math.abs(base - (y0 + ins.top + CELL_TEXT_TOP * size)));
      n++;
    }
  }
  return { worst, n };
}
/** Contrôle T13 : texte des cases à moins d'un pixel 2x de sa place PDF, au zoom `zoom` (px CSS par unité de page). */
function checkInset(h, name, gap, zoom) {
  const px = gap.worst * zoom * 2;
  h.check(gap.n > 0 && px < 1, `corpus : ${name} : texte des cases à sa place PDF (${gap.n} cases, écart max ${gap.worst.toFixed(2)} unité, ${px.toFixed(2)} px 2x < 1)`);
}

/** --corpus (lot A) : grille-pleine.pdf de Writer en tableau, texte à sa place (T13), case touchée, « + Ligne » ; filets
 *  seuls et image : aucun tableau. Rend le zoom d'« Ajuster la page » sur un A4, lu par corpusB. */
async function corpusA(h) {
  const { page, check, waitAttr } = h;
  const dir = join(h.tmp, "corpus");
  const py = spawnSync("nice", ["-n", "19", "python3", "-I", CORPUS, dir], { encoding: "utf8", timeout: 1_200_000 });
  if (py.status !== 0) throw new Echec(`oh67-corpus.py : code ${py.status} ; ${py.stderr}`);
  const pdf = (name) => join(dir, name);
  const grille = h.state(pdf("grille-pleine.pdf"), ["--pdf", "editable"]);
  const [t] = h.tablesOf(grille, 0);
  check(t !== undefined && t.table.cols.length === 4 && t.table.rows.length === 5 && t.table.cells.some((c) => c.text === "Gaz"), "corpus : grille-pleine.pdf (Writer) : page 1 = un tableau 4 × 5 qui contient « Gaz »");
  await h.importPdf("grille-pleine.pdf", await readFile(pdf("grille-pleine.pdf")), grille.pages.length);
  await h.fit();
  const { zoom } = await h.camera();
  checkInset(h, "grille-pleine.pdf", await insetGap(h, pdf("grille-pleine.pdf"), grille, 0), zoom);
  await page.tap(item("table"));
  await frames(page);
  await h.tapAt(...h.centerOf(t, 1, 0));
  await waitAttr("data-table", "4x5@1,0");
  check((await h.editorValue()) === "O2", "corpus : grille-pleine.pdf : la case touchée au doigt s'ouvre sur « O2 »");
  await page.keyboard.press("Escape");
  await page.$eval(ROW_INSERT, (b) => b.click());
  await waitAttr("data-table", "4x6@1,0");
  check(true, 'corpus : grille-pleine.pdf : « + Ligne » : data-table="4x6@1,0"');
  for (const name of ["lignes-seules.pdf", "douteux.pdf"]) {
    const st = h.state(pdf(name), ["--pdf", "editable"]);
    check(st.pages.every((_, i) => h.tablesOf(st, i).length === 0) && h.textsOf(st, 0).length > 0, `corpus : ${name} : aucun tableau, texte gardé`);
  }
  const diapo = h.state(pdf("diapo-tableau.pdf"), ["--pdf", "editable"]);
  const dg = await insetGap(h, pdf("diapo-tableau.pdf"), diapo, 0);
  console.log(`relevé — corpus : diapo-tableau.pdf (Impress) : ${h.tablesOf(diapo, 0).length} tableau(x) en page 1, marge ${JSON.stringify(h.tablesOf(diapo, 0)[0]?.table.cells[0]?.inset ?? null)}, écart max ${dg.worst.toFixed(2)} unité sur ${dg.n} cases`);
  return zoom;
}

/** Lot B : S2 (page 3, deux fusions, ligne ajoutée dans la fusion verticale) et S3 (pages 5 et 6). Lit `<tmp>/tableaux.pdf` (s1s4). */
async function s2s3(h) {
  const { page, check, attr, waitAttr } = h;
  const cli = h.state(join(h.tmp, "tableaux.pdf"), ["--pdf", "editable"]);
  const f = TABLEAUX.fusions;
  // ---- S2 : page 3 en tableau à deux fusions ; « + Ligne » sous la ligne 2 : la fusion verticale reste entière ----
  const [t3] = h.tablesOf(cli, 2);
  check(t3 !== undefined && t3.table.merges.length === 2 && h.cellText(t3.table, 0, 1) === f.rows[0][1] && h.cellText(t3.table, 1, 0) === f.rows[1][0], `S2 : state --pdf editable : page 3 = un tableau à 2 fusions, « ${f.rows[0][1]} » et « ${f.rows[1][0]} » d'un bloc`);
  await pageTo(page, 3);
  await h.fit();
  await page.tap(item("table"));
  await frames(page);
  await h.tapAt(...cellCenter(TABLEAUX.x, TABLEAUX.top, f.cols, f.row, 1, 0));
  await waitAttr("data-table", "4x4@1,0");
  const v = await h.editorValue();
  check((await attr("data-table-merges")) === "2" && v === f.rows[1][0], `S2 : la case fusionnée touchée au doigt s'ouvre sur « ${v} » (data-table-merges="2")`);
  await page.keyboard.press("Escape");
  await h.tapAt(...cellCenter(TABLEAUX.x, TABLEAUX.top, f.cols, f.row, 1, 1));
  await waitAttr("data-table", "4x4@1,1");
  await page.keyboard.press("Escape");
  await page.$eval('button[data-table-action="table-row-insert"]', (b) => b.click());
  await waitAttr("data-table", "4x5@1,1");
  check((await attr("data-table-merges")) === "2", 'S2 : « + Ligne » sous la ligne 2 : data-table="4x5@1,1", toujours 2 fusions');
  const st = h.state(await h.download(() => page.keyboard.press("Control+s"), "fusions.roomboard"));
  const [t] = h.tablesOf(st, 2);
  const tall = t?.table.merges.find((m) => m.col === t.table.cols[0].id);
  check(t !== undefined && t.table.merges.length === 2 && tall !== undefined && tall.rows >= 2 && h.cellText(t.table, 1, 0) === f.rows[1][0], `S2 : enregistré : la fusion verticale reste entière (${tall?.rows} lignes), son texte d'un bloc`);
  // ---- S3 : pages 5 et 6, un tableau de 3 colonnes par page, en-tête répété, aucune ligne perdue ni dédoublée ----
  const k = TABLEAUX.coupe;
  const [a] = h.tablesOf(cli, 4);
  const [b] = h.tablesOf(cli, 5);
  check(a?.table.cols.length === 3 && b?.table.cols.length === 3 && a.table.rows.length === k.first + 1 && b.table.rows.length === k.second + 1, `S3 : pages 5 et 6 : tableaux de 3 colonnes, ${a?.table.rows.length} puis ${b?.table.rows.length} lignes`);
  const col0 = (el) => el.table.rows.map((_, r) => h.cellText(el.table, r, 0));
  const all = [...col0(a), ...col0(b)];
  const eleves = Array.from({ length: k.first + k.second }, (_, i) => `Élève ${i + 1}`);
  check(all.filter((s) => s === k.header[0]).length === 2 && JSON.stringify(all.filter((s) => s !== k.header[0])) === JSON.stringify(eleves), "S3 : en-tête répété sur les deux pages, chaque élève une seule fois");
}

/** --corpus (lot B) : fusions.pdf à deux fusions ; deux-pages.pdf à un tableau de 3 colonnes par page ; texte des cases à
 *  sa place (T13) au zoom `zoom` de corpusA (même A4). Lit `<tmp>/corpus/` (corpusA). */
async function corpusB(h, zoom) {
  const dir = join(h.tmp, "corpus");
  const fus = h.state(join(dir, "fusions.pdf"), ["--pdf", "editable"]);
  const [t] = h.tablesOf(fus, 0);
  h.check(t !== undefined && t.table.merges.length === 2, `corpus : fusions.pdf (Writer) : un tableau à 2 fusions (${t?.table.merges.length ?? 0})`);
  checkInset(h, "fusions.pdf", await insetGap(h, join(dir, "fusions.pdf"), fus, 0), zoom);
  const two = h.state(join(dir, "deux-pages.pdf"), ["--pdf", "editable"]);
  const tables = two.pages.flatMap((_, i) => h.tablesOf(two, i));
  const first = tables.flatMap((el) => el.table.rows.map((_, r) => h.cellText(el.table, r, 0)));
  const lignes = Array.from({ length: 59 }, (_, i) => `Ligne ${i + 1}`);
  h.check(two.pages.length >= 2 && tables.length === two.pages.length && tables.every((el) => el.table.cols.length === 3) && JSON.stringify(first.filter((s) => s !== "Élève")) === JSON.stringify(lignes), `corpus : deux-pages.pdf : un tableau de 3 colonnes par page (${tables.length} pages), chaque ligne une seule fois`);
  for (let i = 0; i < two.pages.length; i++) checkInset(h, `deux-pages.pdf p. ${i + 1}`, await insetGap(h, join(dir, "deux-pages.pdf"), two, i), zoom);
}

async function scenario(page, url, tmp) {
  const h = helpers(page, tmp);
  await foldOptions(page);
  await page.goto(url);
  await page.waitForSelector("#stage");
  await frames(page);
  await s1s4(h);
  await s2s3(h);
  if (opts.corpus) {
    const zoom = await corpusA(h);
    await corpusB(h, zoom);
  }
  h.check(h.errors.length === 0, `aucune erreur dans la page${h.errors.length > 0 ? ` : ${h.errors.join(" | ")}` : ""}`);
}

async function main() {
  console.log(`sha ${gitSha()}`);
  if (!existsSync(join(DIST, "index.html"))) {
    console.error(`${LABEL} : ÉCHEC — apps/web/dist absent : lancer d'abord scripts/verifier.sh (Wasm et application)`);
    return 1;
  }
  if (!existsSync(CLI)) {
    console.error(`${LABEL} : ÉCHEC — apps/cli/dist absent : lancer d'abord scripts/verifier.sh (CLI construite)`);
    return 1;
  }
  const pw = await loadPlaywright();
  if (!pw) {
    console.error(`${LABEL} : outil absent — Playwright introuvable (npx -y playwright@1.65.1 --version, ou PLAYWRIGHT_MODULE=…)`);
    return 2;
  }
  const server = await serve({ headers: { "Content-Security-Policy": coqueCsp() } });
  const port = server.address().port;
  const tmp = await mkdtemp(join(tmpdir(), "roomboard-oh67-"));
  let browser = null;
  try {
    try {
      browser = await pw.chromium.launch({ args: ["--no-sandbox"] });
    } catch (e) {
      console.error(`${LABEL} : outil absent — Chromium de Playwright : ${e instanceof Error ? e.message.split("\n")[0] : e}`);
      return 2;
    }
    const context = await browser.newContext({ viewport: VIEW, deviceScaleFactor: opts.captures ? 2 : 1, hasTouch: true, acceptDownloads: true });
    const external = [];
    await context.route("**/*", (route) => {
      const u = new URL(route.request().url());
      if (u.hostname === "127.0.0.1") return route.continue();
      external.push(u.href);
      return route.abort();
    });
    const page = await context.newPage();
    // pas de page.clock.setFixedTime : il vide la chronologie de performance (poses attendues)
    await scenario(page, `http://127.0.0.1:${port}/?fichiers=repli`, tmp);
    if (external.length > 0) throw new Echec(`requêtes hors de 127.0.0.1 : ${external.join(", ")}`);
    console.log(`${LABEL} : OK`);
    return 0;
  } catch (e) {
    console.error(`${LABEL} : ÉCHEC — ${e instanceof Echec ? e.message : e instanceof Error ? e.stack : e}`);
    return 1;
  } finally {
    await browser?.close();
    server.close();
    await rm(tmp, { recursive: true, force: true });
  }
}

process.exitCode = await main();
