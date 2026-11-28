#!/usr/bin/env node
// Essai OG90 au navigateur (imports, lot 5 de l'étude OG58), hôte de repli (`?fichiers=repli`), 1280 × 900 :
//   I1 : « Importer » propose les documents Office : l'attribut `accept` de la boîte relu (.docx … .odp).
//   I2 : un SVG à `viewBox` seul (sans width ni height) entre par « Importer » : un objet, aucun refus, 300 × 225 (D64),
//        peint au centre de la vue (rouge avant OG90 : « Image illisible »).
//   I3 : outil Sélection, double-clic sur un texte : sa saisie s'ouvre (outil Texte) ; Échap valide et rend la Sélection,
//        le texte sélectionné ; le texte modifié est relu dans le fichier enregistré.
//   I4 : même chose au double toucher (doigt, Input.dispatchTouchEvent).
//   I5 : Entrée sur le texte sélectionné ouvre sa saisie, sans saut de ligne ajouté (équivalent clavier).
//   I6 : double-clic sur une ligne sélectionnée : « Modifier les points » garde son effet.
// Rien de téléchargé. Code de sortie : 0 réussi, 1 échec, 2 outil absent. Joué par scripts/verifier.sh --e2e, jamais
// avec --captures.
// Usage : node scripts/essais/imports-lot5-navigateur.mjs [--captures [--dist <dossier>] [--nom avant|apres]]
//   --captures : docs/design/captures/imports/<nom>-{svg-viewbox,texte-double-clic}.png (1280 × 900 à 2x) ;
//   --nom avant (avec --dist, un build de main d'avant OG90) : captures seules, mesures sautées.
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { DIST, Echec, ROOT, clickItem, frames, gitSha, inkIn, item, loadPlaywright, serve, stageBox } from "./commun.mjs";
import { attr, doubleTouch, newPage, saved, waitAttr } from "./gestes.mjs";

const LABEL = "imports lot 5 OG90";
const ARGS = ["--no-sandbox", "--disable-lcd-text", "--force-color-profile=srgb"];
const CAPTURES = join(ROOT, "docs", "design", "captures", "imports");
const OFFICE = [".docx", ".doc", ".odt", ".xlsx", ".xlsm", ".xls", ".ods", ".pptx", ".ppt", ".odp"];
const SVG_VIEWBOX = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600"><rect width="800" height="600" fill="#e11d48"/><circle cx="400" cy="300" r="200" fill="#ffffff"/></svg>';
const RED = [225, 29, 72];
/** Point du texte posé (px de la scène) et point du double-clic, dans sa boîte. */
const TEXT_AT = [360, 300];
const TEXT_HIT = [380, 318];
const EDITOR = "#texte-edition";
const arg = (name) => {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
};
let current = "";
let oks = 0;
const check = (cond, msg) => {
  if (!cond) throw new Echec(`${current} : ${msg}`);
  oks++;
  console.log(`ok — ${current} ${msg}`);
};

async function clickStage(page, [x, y], opts = {}) {
  const b = await stageBox(page);
  await page.mouse.click(b.x + x, b.y + y, opts);
  await frames(page);
}
async function dblclickStage(page, [x, y]) {
  const b = await stageBox(page);
  await page.mouse.dblclick(b.x + x, b.y + y);
  await frames(page);
}
const editorOpen = (page) => page.locator(EDITOR).isVisible();
const editorText = (page) => page.locator(EDITOR).evaluate((el) => el.innerText);
async function waitEditor(page, open) {
  await page.locator(EDITOR).waitFor({ state: open ? "visible" : "hidden", timeout: 15000 });
  await frames(page);
}
async function useTool(page, id) {
  await page.click(item(id));
  await waitAttr(page, "data-tool", id);
}
/** Pose « Bonjour » avec l'outil Texte en `TEXT_AT`, validé par Échap ; outil Sélection ensuite, rien de sélectionné. */
async function poseText(page) {
  await useTool(page, "text");
  await clickStage(page, TEXT_AT);
  await waitEditor(page, true);
  await page.keyboard.type("Bonjour");
  await page.keyboard.press("Escape");
  await waitEditor(page, false);
  await waitAttr(page, "data-elements", "1");
  await useTool(page, "select");
  await page.waitForTimeout(400); // le double-clic suivant ne doit pas se lier aux clics de la pose
}
/** « Importer » : la boîte de repli, ses fichiers ; rend son `accept`. */
async function importFiles(page, files) {
  const chooser = page.waitForEvent("filechooser");
  await clickItem(page, "file-import");
  const fc = await chooser;
  const accept = await fc.element().evaluate((el) => el.getAttribute("accept") ?? "");
  await fc.setFiles(files);
  return accept;
}

async function scenario(browser, base, tmp) {
  current = "I1";
  let h = await newPage(browser, base);
  const svgFile = join(tmp, "viewbox.svg");
  writeFileSync(svgFile, SVG_VIEWBOX);
  const accept = (await importFiles(h.page, [svgFile])).split(",");
  for (const e of OFFICE) check(accept.includes(e), `« Importer » propose ${e}`);
  check(accept.includes(".pdf") && accept.includes(".svg") && accept.includes(".roomboard"), "« Importer » garde .pdf, .svg et .roomboard");

  current = "I2";
  await waitAttr(h.page, "data-elements", "1");
  await h.page.waitForTimeout(400);
  check(!h.dialogs.some((m) => m.includes("illisible")), `SVG à viewBox seul : aucun refus (${h.dialogs.join(" | ") || "aucun avis"})`);
  const sb = await stageBox(h.page);
  const cx = sb.width / 2;
  const cy = sb.height / 2;
  // Bande rouge à gauche du disque blanc : la bitmap est peinte, pas seulement l'objet posé.
  check((await inkIn(h.page, [cx - 130, cy - 10, cx - 100, cy + 10], { rgb: RED, tol: 40 })) > 200, "SVG à viewBox seul peint au centre de la vue (rouge)");
  await clickStage(h.page, [cx - 115, cy]);
  await waitAttr(h.page, "data-selection", "1");
  check((await attr(h.page, "data-image")) === "300x225", `SVG à viewBox seul : 300 × 225 (D64), lu « ${await attr(h.page, "data-image")} »`);
  check(h.errors.length === 0, `aucune erreur dans la page${h.errors.length ? ` : ${h.errors.join(" | ")}` : ""}`);
  await h.ctx.close();

  current = "I3";
  h = await newPage(browser, base);
  const { page } = h;
  await poseText(page);
  await dblclickStage(page, TEXT_HIT);
  await waitEditor(page, true);
  await waitAttr(page, "data-tool", "text");
  check((await editorText(page)).trim() === "Bonjour", "double-clic (outil Sélection) : la saisie du texte s'ouvre, son contenu repris");
  await page.keyboard.press("End");
  await page.keyboard.type(" monde");
  await page.keyboard.press("Escape");
  await waitEditor(page, false);
  await waitAttr(page, "data-tool", "select");
  await waitAttr(page, "data-selection", "1");
  check(true, "Échap : saisie validée, retour à l'outil Sélection, le texte sélectionné");
  const s3 = await saved(page, tmp, "i3.roomboard");
  const texts = s3.elements.filter((e) => e.kind === "text");
  check(texts.length === 1 && texts[0].text?.content === "Bonjour monde", `texte modifié relu dans le fichier (« ${texts[0]?.text?.content} »)`);

  current = "I4";
  await page.keyboard.press("Escape");
  await waitAttr(page, "data-selection", "0");
  await page.waitForTimeout(400);
  await doubleTouch(page, h.cdp, TEXT_HIT);
  await waitEditor(page, true);
  await waitAttr(page, "data-tool", "text");
  check(true, "double toucher au doigt (outil Sélection) : la saisie du texte s'ouvre");
  await page.keyboard.press("Escape");
  await waitEditor(page, false);
  await waitAttr(page, "data-tool", "select");

  current = "I5";
  await waitAttr(page, "data-selection", "1");
  await page.keyboard.press("Enter");
  await waitEditor(page, true);
  await waitAttr(page, "data-tool", "text");
  check((await editorText(page)).replace(/\n+$/, "") === "Bonjour monde", "Entrée sur le texte sélectionné : sa saisie s'ouvre");
  await page.keyboard.press("Escape");
  await waitEditor(page, false);
  await waitAttr(page, "data-tool", "select");
  const s5 = await saved(page, tmp, "i5.roomboard");
  check(s5.elements.find((e) => e.kind === "text")?.text?.content === "Bonjour monde", "Entrée n'ajoute aucun saut de ligne au texte");

  current = "I6";
  await useTool(page, "line");
  const b = await stageBox(page);
  await page.mouse.move(b.x + 300, b.y + 520);
  await page.mouse.down();
  await page.mouse.move(b.x + 600, b.y + 520, { steps: 8 });
  await page.mouse.up();
  await frames(page);
  await useTool(page, "select");
  await clickStage(page, [450, 520]);
  await waitAttr(page, "data-selection", "1");
  await page.waitForTimeout(400);
  await dblclickStage(page, [450, 520]);
  await page.waitForFunction(() => (document.querySelector("#stage")?.getAttribute("data-line-edit") ?? "") !== "", null, { timeout: 15000 });
  check(!(await editorOpen(page)), "double-clic sur une ligne : « Modifier les points » (data-line-edit), aucune saisie de texte");
  check(h.errors.length === 0, `aucune erreur dans la page${h.errors.length ? ` : ${h.errors.join(" | ")}` : ""}`);
  await h.ctx.close();
}

async function captureSet(browser, base, nom, tmp) {
  await mkdir(CAPTURES, { recursive: true });
  const shot = async (page, name) => {
    await page.mouse.move(5, 890);
    await page.waitForTimeout(300);
    await frames(page);
    const out = join(CAPTURES, `${nom}-${name}.png`);
    await page.screenshot({ path: out });
    console.log(`capture : ${out}`);
  };
  let h = await newPage(browser, base, { scale: 2 });
  const svgFile = join(tmp, "viewbox.svg");
  writeFileSync(svgFile, SVG_VIEWBOX);
  await importFiles(h.page, [svgFile]);
  await h.page.waitForTimeout(1500);
  await shot(h.page, "svg-viewbox");
  await h.ctx.close();
  h = await newPage(browser, base, { scale: 2 });
  await poseText(h.page);
  await dblclickStage(h.page, TEXT_HIT);
  await h.page.waitForTimeout(800);
  await shot(h.page, "texte-double-clic");
  await h.ctx.close();
}

async function main() {
  console.log(`sha ${gitSha()}`);
  const dist = resolve(arg("--dist") ?? DIST);
  const nom = arg("--nom") ?? "apres";
  const captures = process.argv.includes("--captures");
  if (!existsSync(join(dist, "index.html"))) {
    console.error(`${LABEL} : ÉCHEC — ${dist}/index.html absent : construire d'abord l'application (scripts/verifier.sh)`);
    return 1;
  }
  const pw = await loadPlaywright();
  if (!pw) {
    console.error(`${LABEL} : outil absent — Playwright introuvable (npx -y playwright@1.65.1 --version, ou PLAYWRIGHT_MODULE=…)`);
    return 2;
  }
  const server = await serve({ dist });
  const base = `http://127.0.0.1:${server.address().port}`;
  const tmp = mkdtempSync(join(tmpdir(), "og90-"));
  let browser = null;
  try {
    try {
      browser = await pw.chromium.launch({ args: ARGS });
    } catch (e) {
      console.error(`${LABEL} : outil absent — Chromium de Playwright : ${e instanceof Error ? e.message.split("\n")[0] : e}`);
      return 2;
    }
    if (captures) await captureSet(browser, base, nom, tmp);
    if (nom === "avant") {
      console.log(`${LABEL} : captures « avant » seules, mesures sautées`);
      return 0;
    }
    await scenario(browser, base, tmp);
    console.log(`${oks} ok`);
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
