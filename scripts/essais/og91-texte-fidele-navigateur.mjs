#!/usr/bin/env node
// Essai OG91 au navigateur (texte fidèle, S1 à S4 du plan), hôte de repli (`?fichiers=repli`), 1280 × 900, écran tactile :
//   S1 (doigt) : deux paragraphes, « Justifié » (bords droits alignés, dernière ligne intacte), « Aéré », « Moyen », trois
//        Ctrl+Z (une étape chacun, hauteur comprise).
//   S2 (clavier) : « Double » puis « Petit » aux flèches, enregistrement, réouverture, saisie (interligne 90 px, zone
//        décalée du demi-interligne), export PDF (écart des deux lignes).
//   S3 : le socle v1 déposé : pastilles neutres, rien d'écrit sans geste.
//   S4 : paragraphe PDF importé « modifiable » : reflux justifié ou repli, relevé.
// Usage : node scripts/essais/og91-texte-fidele-navigateur.mjs [--captures]
//   --captures : docs/design/captures/imports-texte/og91-*.png (1280 × 900 à 2x).
// Code : 0 réussi, 1 échec, 2 outil absent. Dernière ligne : « OG91 texte fidèle : OK ».
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { choosePdf, clickItem, DIST, dropFile, Echec, frames, gitSha, inkIn, loadPlaywright, ROOT, serve, stageBox } from "./commun.mjs";
import { BIN, choose, newPage, pressed, saved, tapStage, touchDrag, useTool, waitAttr } from "./gestes.mjs";
import { PARAGRAPHES, pdfParagraphes, readLibs } from "./fabriques/pdf.mjs";

const LABEL = "OG91 texte fidèle";
const ARGS = ["--no-sandbox", "--disable-lcd-text", "--force-color-profile=srgb"];
const CAPTURES = join(ROOT, "docs", "design", "captures", "imports-texte");
const EDITOR = "#texte-edition";
const PARA = "Le texte fidele garde la largeur exacte de chaque ligne du paragraphe justifie afin que le recoupage reste possible";
const captures = process.argv.includes("--captures");
const web = createRequire(join(ROOT, "apps", "web", "package.json"));
let current = "";
const check = (cond, msg) => {
  if (!cond) throw new Echec(`${current} : ${msg}`);
  console.log(`ok — ${current} ${msg}`);
};
const near = (a, b, tol) => Math.abs(a - b) <= tol;

const camera = async (page) => {
  const [zoom, tx, ty] = ((await page.getAttribute("#stage", "data-camera")) ?? "").split(",").map(Number);
  return { zoom, tx, ty };
};
/** Point du monde → px de la scène. */
const toStage = async (page, x, y) => {
  const c = await camera(page);
  return [x * c.zoom + c.tx, y * c.zoom + c.ty];
};
const boundsH = async (page) => {
  const b = ((await page.getAttribute("#stage", "data-bounds")) ?? "").split(",").map(Number);
  return b[3] - b[1];
};
const shot = async (page, name) => {
  if (!captures) return;
  mkdirSync(CAPTURES, { recursive: true });
  await page.mouse.move(5, 890);
  await page.waitForTimeout(300);
  await frames(page);
  const out = join(CAPTURES, name);
  await page.screenshot({ path: out });
  console.log(`capture : ${out}`);
};
const textOf = (els) => els.find((e) => e.kind === "text");
const heightOf = (els) => textOf(els).text.boxHeight;
/** Rangées d'encre (px CSS de la scène) dans la boîte [x0, y0, x1, y1] : une valeur booléenne par rangée. */
const rowInk = (page, [x0, y0, x1, y1]) =>
  page.$eval(
    "#scene",
    (c, [x0, y0, x1, y1]) => {
      const sx = c.width / c.clientWidth;
      const sy = c.height / c.clientHeight;
      const w = Math.max(1, Math.round((x1 - x0) * sx));
      const h = Math.max(1, Math.round((y1 - y0) * sy));
      const d = c.getContext("2d").getImageData(Math.round(x0 * sx), Math.round(y0 * sy), w, h).data;
      const rows = [];
      for (let j = 0; j < h; j++) {
        let hit = false;
        for (let i = 0; i < w && !hit; i++) {
          const k = 4 * (j * w + i);
          hit = d[k] + d[k + 1] + d[k + 2] < 450;
        }
        rows.push(hit);
      }
      return rows;
    },
    [x0, y0, x1, y1],
  );
/** Rend, par ligne (hauteur `lh` px de scène, haut `top`), s'il y a de l'encre dans la bande du bord droit. */
async function edgeInk(page, el, lines) {
  const t = el.transform;
  const c = await camera(page);
  const size = el.text.size;
  const lh = size * (el.look?.lineHeight ?? 1.25) * c.zoom;
  const top = t[5] * c.zoom + c.ty;
  const x1 = (t[4] + el.text.boxWidth) * c.zoom + c.tx;
  const out = [];
  for (let i = 0; i < lines; i++) out.push((await inkIn(page, [x1 - 14 * c.zoom, top + i * lh, x1 - 3 * c.zoom, top + (i + 1) * lh], { max: 450 })) > 0);
  return out;
}
/** Capture (octets) de la ligne `i` du texte `el`. */
async function lineShot(page, el, i) {
  const c = await camera(page);
  const b = await stageBox(page);
  const lh = el.text.size * (el.look?.lineHeight ?? 1.25) * c.zoom;
  const x = b.x + el.transform[4] * c.zoom + c.tx;
  const y = b.y + el.transform[5] * c.zoom + c.ty + i * lh;
  return page.screenshot({ clip: { x, y, width: el.text.boxWidth * c.zoom, height: lh }, animations: "disabled", caret: "hide" });
}
const waitSel = async (page, n) => {
  await waitAttr(page, "data-selection", String(n));
};
/** Pose le texte : outil Texte (doigt ou clavier), toucher, saisie `paras` (Entrée entre), Échap ; outil Sélection. */
async function pose(page, mode, paras, at) {
  await useTool(page, mode, "text");
  await waitAttr(page, "data-tool", "text");
  await tapStage(page, at[0], at[1]);
  await page.waitForSelector(EDITOR, { state: "visible", timeout: 15000 });
  await frames(page);
  for (let i = 0; i < paras.length; i++) {
    if (i > 0) await page.keyboard.press("Enter");
    await page.keyboard.type(paras[i]);
  }
  await page.keyboard.press("Escape");
  await page.waitForSelector(EDITOR, { state: "hidden", timeout: 15000 });
  await waitAttr(page, "data-elements", "1");
  await useTool(page, mode, "select");
  await page.keyboard.press("Escape");
  await waitSel(page, 0);
  await page.waitForTimeout(400);
}
/** Sélectionne le texte `el` par un toucher dans sa boîte (outil Sélection). */
async function selectText(page, el) {
  const [x, y] = await toStage(page, el.transform[4] + 30, el.transform[5] + el.text.size * 0.6);
  await tapStage(page, x, y);
  await waitSel(page, 1);
}

async function s1(browser, base, tmp) {
  current = "S1";
  const h = await newPage(browser, base, { scale: captures ? 2 : 1 });
  const { page } = h;
  await pose(page, "doigt", [PARA, PARA], [560, 200]);
  let s = await saved(page, tmp, "s1a.roomboard");
  let el = textOf(s.elements);
  const h0 = el.text.boxHeight;
  const size = el.text.size;
  const lines = Math.round(h0 / (size * 1.25));
  check(lines >= 4 && lines % 2 === 0, `deux paragraphes de ${lines / 2} lignes chacun (hauteur ${h0}, taille ${size})`);
  const n = lines / 2;
  const avant = await lineShot(page, el, n - 1);
  await selectText(page, el);
  await shot(page, "og91-s1-gauche.png");
  await choose(page, "doigt", "textAlign", "justify");
  s = await saved(page, tmp, "s1b.roomboard");
  el = textOf(s.elements);
  check(el.look?.textAlign === "justify" && heightOf(s.elements) === h0, `« Justifié » : textAlign justify, hauteur inchangée (${heightOf(s.elements)})`);
  await shot(page, "og91-s1-justifie.png");
  await page.keyboard.press("Escape");
  await waitSel(page, 0);
  await page.waitForTimeout(300);
  const ink = await edgeInk(page, el, lines);
  check(ink[0] && ink[n], `rien sélectionné : encre au bord droit dans la 1re ligne de chaque paragraphe (${ink.map(Number).join("")})`);
  check(ink.filter(Boolean).length >= lines - 2, `bord droit : ${ink.filter(Boolean).length} lignes sur ${lines} touchent la bande (≥ ${lines - 2})`);
  const apres = await lineShot(page, el, n - 1);
  check(Buffer.compare(avant, apres) === 0, "dernière ligne du 1er paragraphe identique octet pour octet (non étirée)");
  await selectText(page, el);
  await choose(page, "doigt", "lineSpacing", "1.75");
  s = await saved(page, tmp, "s1c.roomboard");
  const hAere = heightOf(s.elements);
  check(textOf(s.elements).look?.lineHeight === 1.75 && near(hAere, h0 * 1.4, 0.5), `« Aéré » : lineHeight 1.75, hauteur ${hAere} (attendu ${h0 * 1.4})`);
  const bh = await boundsH(page);
  check(near(bh, hAere, 0.5), `data-bounds : hauteur ${bh} égale à celle du fichier`);
  await choose(page, "doigt", "paragraphSpacing", "1");
  s = await saved(page, tmp, "s1d.roomboard");
  const hMoyen = heightOf(s.elements);
  const lk = textOf(s.elements).look ?? {};
  check(lk.spaceAfter === 1 && !lk.spaceBefore && near(hMoyen, hAere + size, 0.5), `« Moyen » : spaceAfter 1, sans spaceBefore, hauteur ${hMoyen} (attendu ${hAere + size})`);
  await shot(page, "og91-s1-aere-moyen.png");
  await page.keyboard.press("ControlOrMeta+z");
  await frames(page);
  s = await saved(page, tmp, "s1e.roomboard");
  check(!(textOf(s.elements).look?.spaceAfter) && near(heightOf(s.elements), hAere, 0.5), `Ctrl+Z : l'espace entre paragraphes est défait seul, hauteur ${heightOf(s.elements)}`);
  await page.keyboard.press("ControlOrMeta+z");
  await frames(page);
  s = await saved(page, tmp, "s1f.roomboard");
  check(textOf(s.elements).look?.lineHeight !== 1.75 && near(heightOf(s.elements), h0, 0.5), `Ctrl+Z : l'interligne est défait seul, hauteur ${heightOf(s.elements)}`);
  await page.keyboard.press("ControlOrMeta+z");
  await frames(page);
  s = await saved(page, tmp, "s1g.roomboard");
  check(textOf(s.elements).look?.textAlign !== "justify" && near(heightOf(s.elements), h0, 0.5), "Ctrl+Z : le justifié est défait seul");
  check(h.errors.length === 0, `aucune erreur dans la page${h.errors.length ? ` : ${h.errors.join(" | ")}` : ""}`);
  await h.ctx.close();
}

async function s2(browser, base, tmp) {
  current = "S2";
  const libs = await readLibs(web, { worker: true });
  let h = await newPage(browser, base, { scale: captures ? 2 : 1 });
  let page = h.page;
  await pose(page, "clavier", ["Premier", "Second"], [560, 200]);
  let s = await saved(page, tmp, "s2a.roomboard");
  let el = textOf(s.elements);
  await selectText(page, el);
  const lsel = '[data-options] [data-option="lineSpacing"] [role="radio"]';
  const psel = '[data-options] [data-option="paragraphSpacing"] [role="radio"]';
  await page.locator(`${lsel}[tabindex="0"]`).first().focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await frames(page);
  check(await pressed(page, "lineSpacing", "2.5"), "deux flèches droite : « Double » enfoncée");
  let n = 0;
  for (; n < 6; n++) {
    await page.keyboard.press("Tab");
    if (await page.evaluate((sel) => document.activeElement?.matches(sel) ?? false, psel)) break;
  }
  check(n < 6, `Tab : une pastille « Espace entre les paragraphes » atteinte en ${n + 1} Tab`);
  await page.keyboard.press("ArrowRight");
  await frames(page);
  check(await pressed(page, "paragraphSpacing", "0.5"), "flèche droite : « Petit » enfoncée");
  await shot(page, "og91-s2-double-petit.png");
  s = await saved(page, tmp, "s2b.roomboard");
  el = textOf(s.elements);
  const size = el.text.size;
  check(el.look?.lineHeight === 2.5 && el.look?.spaceAfter === 0.5 && near(el.text.boxHeight, 2 * size * 2.5 + size * 0.5, 0.5), `enregistré : 2.5, 0.5, hauteur ${el.text.boxHeight} (attendu ${2 * size * 2.5 + size * 0.5})`);
  const bytes = readFileSync(s.file);
  await h.ctx.close();

  h = await newPage(browser, base);
  page = h.page;
  await dropFile(page, "#stage", "s2b.roomboard", bytes, "");
  await page.waitForFunction(() => document.querySelectorAll('[role="tab"][data-tab]').length >= 2, null, { timeout: 30000 });
  await page.waitForTimeout(1500);
  await clickItem(page, "fit-page").catch(() => undefined);
  await frames(page);
  await useTool(page, "doigt", "select");
  await selectText(page, el);
  check((await pressed(page, "lineSpacing", "2.5")) && (await pressed(page, "paragraphSpacing", "0.5")), "fichier déposé dans un onglet neuf : « Double » et « Petit » enfoncées");
  const c = await camera(page);
  const [dx, dy] = await toStage(page, el.transform[4] + 30, el.transform[5] + size * 0.6);
  const sb = await stageBox(page);
  await page.mouse.dblclick(sb.x + dx, sb.y + dy);
  await page.waitForSelector(EDITOR, { state: "visible", timeout: 15000 });
  await frames(page);
  const lh = await page.$eval(EDITOR, (e) => getComputedStyle(e).lineHeight);
  const zb = await page.locator(EDITOR).boundingBox();
  const topText = sb.y + el.transform[5] * c.zoom + c.ty;
  console.log(`relevé : zoom ${c.zoom} ; line-height ${lh} ; zone à ${(zb.y - topText).toFixed(1)} px du haut du texte (attendu ${(-22.5 * c.zoom).toFixed(1)})`);
  check(lh === "90px", `saisie : line-height calculé « ${lh} » (attendu 90px)`);
  check(near(zb.y, topText - 22.5 * c.zoom, 3), `saisie : haut de la zone à ${(zb.y - topText).toFixed(1)} px du haut du texte (attendu ${(-22.5 * c.zoom).toFixed(1)} ± 3)`);
  await page.keyboard.press("ControlOrMeta+Home");
  await page.keyboard.type("Mot ");
  await page.keyboard.press("Escape");
  await page.waitForSelector(EDITOR, { state: "hidden", timeout: 15000 });
  s = await saved(page, tmp, "s2c.roomboard");
  const content = textOf(s.elements).text.spans.map((x) => x.text).join("");
  check(content.startsWith("Mot Premier"), `un mot tapé en tête : contenu changé (« ${content.replace(/\n/g, "⏎")} »)`);
  const out = join(tmp, "s2c.pdf");
  const r = spawnSync("node", [BIN, "export", s.file, out], { encoding: "utf8" });
  check(r.status === 0, `roomboard export : code ${r.status} ${r.stderr}`);
  const doc = await libs.pdfjs.getDocument({ data: new Uint8Array(readFileSync(out)), isEvalSupported: false, verbosity: 0, standardFontDataUrl: libs.standardFontDataUrl }).promise;
  const pg = await doc.getPage(1);
  const items = (await pg.getTextContent()).items.filter((i) => (i.str ?? "").trim() !== "");
  const pdfW = pg.view[2] - pg.view[0];
  const gap = Math.abs(items[0].transform[5] - items[items.length - 1].transform[5]);
  const want = ((2.5 * size + 0.5 * size) * pdfW) / 1920;
  check(items.length >= 2 && near(gap, want, 1), `export PDF : écart des deux lignes ${gap.toFixed(2)} pt (attendu ${want.toFixed(2)} ± 1)`);
  check(h.errors.length === 0, `aucune erreur dans la page${h.errors.length ? ` : ${h.errors.join(" | ")}` : ""}`);
  await h.ctx.close();
}

async function s3(browser, base, tmp) {
  current = "S3";
  const bytes = readFileSync(join(ROOT, "crates", "roomboard-core", "tests", "fixtures", "socle-v1.roomboard"));
  const h = await newPage(browser, base);
  const { page } = h;
  await dropFile(page, "#stage", "socle-v1.roomboard", bytes, "");
  await page.waitForFunction(() => document.querySelectorAll('[role="tab"][data-tab]').length >= 2, null, { timeout: 30000 });
  await page.waitForTimeout(1500);
  await clickItem(page, "fit-page").catch(() => undefined);
  await frames(page);
  await useTool(page, "doigt", "select");
  const el = { transform: [1, 0, 0, 1, 500, 500], text: { size: 36 } };
  await selectText(page, el);
  check((await pressed(page, "textAlign", "left")) && (await pressed(page, "lineSpacing", "1.25")) && (await pressed(page, "paragraphSpacing", "0")), "socle v1 : « À gauche », « Normal », « Aucun » enfoncées");
  const s = await saved(page, tmp, "s3.roomboard");
  const t = textOf(s.elements);
  check(t.text.boxHeight === 45 && t.look === undefined, `enregistré sans rien toucher : hauteur ${t.text.boxHeight}, aucun look`);
  await h.ctx.close();
}

async function s4(browser, base, tmp) {
  current = "S4";
  const lib = web("pdf-lib");
  const bytes = await pdfParagraphes(lib);
  const h = await newPage(browser, base, { scale: captures ? 2 : 1 });
  const { page } = h;
  await dropFile(page, "#stage", "paragraphes.pdf", bytes, "application/pdf");
  await choosePdf(page, "editable");
  await page.waitForFunction(() => Number(document.querySelector("#stage")?.getAttribute("data-elements")) >= 1, null, { timeout: 60000 });
  await page.waitForTimeout(1500);
  await clickItem(page, "fit-page").catch(() => undefined);
  await frames(page);
  let s = await saved(page, tmp, "s4a.roomboard");
  const texts = s.elements.filter((e) => e.kind === "text");
  const t = texts[0];
  check(texts.length === 1 && t.look?.lineHeight === 1.2, `« Pouvoir modifier le texte et les images » : un texte, lineHeight ${t?.look?.lineHeight}`);
  const content = t.text.spans.map((x) => x.text).join("");
  const reflux = t.look?.textAlign === "justify" && !content.includes("\n");
  const repli = !content.includes("\n") ? false : content.split("\n").length === PARAGRAPHES.lines.length && t.look?.textAlign !== "justify";
  check(reflux || repli, `paragraphe : ${reflux ? "reflux constaté (justifié, sans retour à la ligne)" : "repli (4 lignes coupées, neutre)"}`);
  console.log(`relevé S4 : ${reflux ? "reflux" : "repli"} ; lineHeight ${t.look?.lineHeight} ; textAlign ${t.look?.textAlign}`);
  // Le texte importé est sous le panneau : la main décale la page au doigt, puis la Sélection montre son cadre.
  await useTool(page, "doigt", "hand");
  await touchDrag(page, h.cdp, [800, 700], [1150, 700]);
  // Un toucher qui suit de près un contact du protocole peut se perdre (gestes.mjs, touchDrag) : l'outil choisi est relu,
  // et le toucher rejoué une fois s'il n'a pas pris.
  await useTool(page, "doigt", "select");
  const toolIs = (id) => page.waitForFunction((v) => document.querySelector("#stage")?.getAttribute("data-tool") === v, id, { timeout: 3000 });
  if (!(await toolIs("select").then(() => true, () => false))) {
    await page.waitForTimeout(400);
    await useTool(page, "doigt", "select");
    await toolIs("select");
  }
  {
    const [cx, cy] = await toStage(page, t.transform[4] + 400, t.transform[5] + t.text.size * 0.6);
    const sb = await stageBox(page);
    await page.mouse.click(sb.x + cx, sb.y + cy);
    await frames(page);
    await waitSel(page, 1);
  }
  await shot(page, "og91-s4-paragraphe.png");
  await useTool(page, "doigt", "text");
  const [x, y] = await toStage(page, t.transform[4] + 500, t.transform[5] + t.text.size * 0.6);
  await tapStage(page, x, y);
  await page.waitForSelector(EDITOR, { state: "visible", timeout: 15000 });
  await frames(page);
  await page.keyboard.press("ControlOrMeta+Home");
  await page.keyboard.type("Mot ");
  await page.keyboard.press("Escape");
  await page.waitForSelector(EDITOR, { state: "hidden", timeout: 15000 });
  s = await saved(page, tmp, "s4b.roomboard");
  const t2 = s.elements.find((e) => e.kind === "text");
  const c2 = t2.text.spans.map((z) => z.text).join("");
  check(c2 !== content && c2.includes("Mot "), `un mot tapé : contenu changé (« ${c2.slice(0, 30).replace(/\n/g, "⏎")}… »)`);
  if (reflux) check(t2.look?.textAlign === "justify", "justifié gardé après la saisie");
  check(h.errors.length === 0, `aucune erreur dans la page${h.errors.length ? ` : ${h.errors.join(" | ")}` : ""}`);
  await h.ctx.close();
}

async function main() {
  console.log(`sha ${gitSha()}`);
  if (!existsSync(join(DIST, "index.html"))) {
    console.error(`${LABEL} : ÉCHEC — ${DIST}/index.html absent : construire d'abord l'application (scripts/verifier.sh)`);
    return 1;
  }
  const pw = await loadPlaywright();
  if (!pw) {
    console.error(`${LABEL} : outil absent — Playwright introuvable`);
    return 2;
  }
  const server = await serve();
  const base = `http://127.0.0.1:${server.address().port}`;
  const tmp = mkdtempSync(join(tmpdir(), "og91-"));
  let browser = null;
  try {
    try {
      browser = await pw.chromium.launch({ args: ARGS });
    } catch (e) {
      console.error(`${LABEL} : outil absent — Chromium : ${e instanceof Error ? e.message.split("\n")[0] : e}`);
      return 2;
    }
    await s1(browser, base, tmp);
    await s2(browser, base, tmp);
    await s3(browser, base, tmp);
    await s4(browser, base, tmp);
    console.log(`${LABEL} : OK`);
    return 0;
  } catch (e) {
    console.error(`${LABEL} : ÉCHEC — ${e instanceof Echec ? e.message : e instanceof Error ? e.stack : e}`);
    return 1;
  } finally {
    await browser?.close();
    server.close();
    rmSync(tmp, { recursive: true, force: true });
  }
}

process.exitCode = await main();
