#!/usr/bin/env node
// OH17 (O18) : Photo d'une zone de la page (étude OH7, lot F). Application construite servie en local, Chromium sans tête,
// 1 280 × 900, `deviceScaleFactor` 2 ; au doigt (CDP touch) d'abord, au clavier ensuite. État relu par `roomboard state`.
// S1 doigt « Sur cette page » ; S2 doigt « Sur une nouvelle page » ; S3 doigt « Copier » (presse-papiers relu) ; S4 clavier
// Alt+Maj+P, flèches, Maj+flèches, Entrée ; S5 clavier Tab jusqu'à « Sur une nouvelle page », Échap range sans photo.
// `--captures <dossier>` (ou OH17_CAPTURES) : captures 2x. Code de sortie : 0 réussi, 1 échec, 2 outil absent.
// Usage : node scripts/essais/oh17-photo-navigateur.mjs [--dist <build>] [--captures <dossier>] [--seulement S1,S4]
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Echec, frames, item, loadPlaywright, serve, stageBox } from "./commun.mjs";
import { BIN, newPage, saved, tapAt, touchDrag } from "./gestes.mjs";

const argv = process.argv.slice(2);
const flag = (name) => { const i = argv.indexOf(name); return i < 0 ? undefined : argv[i + 1]; };
const dist = flag("--dist");
const only = flag("--seulement")?.split(",");
const captures = flag("--captures") ?? process.env.OH17_CAPTURES;
const pw = await loadPlaywright();
if (!pw) { console.error("Playwright absent (cache npx)"); process.exit(2); }
if (captures) mkdirSync(captures, { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), "oh17-"));
const server = await serve(dist ? { dist } : {});
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await pw.chromium.launch({ args: ["--no-sandbox", "--disable-lcd-text", "--force-color-profile=srgb"] });
let failed = false;
const t0 = Date.now();
const check = (cond, msg) => { if (!cond) throw new Echec(`échec — ${msg}`); console.log(`ok — ${msg}`); };
const lire = (label, v) => console.log(`lu — ${label}=${v}`);
const center = async (page, sel) => { const b = await page.locator(sel).first().boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
const tap = async (page, sel) => tapAt(page, ...(await center(page, sel)));
const shot = async (page, name) => {
  if (!captures) return;
  await page.screenshot({ path: join(captures, `${name}.png`), animations: "disabled", caret: "hide" });
  console.log(`capture : ${join(captures, `${name}.png`)}`);
};
/** Pages lues par `roomboard state` : éléments par page. */
function readPages(file) {
  const r = spawnSync("node", [BIN, "run", file, "--ops", "-"], { encoding: "utf8", input: `${JSON.stringify({ op: "state" })}\n` });
  if (r.status !== 0) throw new Echec(`roomboard state : code ${r.status} ${r.stderr}`);
  const line = r.stdout.split("\n").filter((l) => l !== "").map((l) => JSON.parse(l)).find((l) => l.state);
  if (!line) throw new Echec(`roomboard state : aucune ligne state (${r.stdout.slice(0, 200)})`);
  return line.state.pages.map((p) => ({ elements: p.elements }));
}
const images = (els) => els.filter((e) => e.kind === "image");
/** Un trait au Crayon (doigt), à photographier. */
async function ink(page, cdp, st) {
  await page.keyboard.press("7");
  await touchDrag(page, cdp, [420, st.height / 2], [700, st.height / 2 + 60]);
  await touchDrag(page, cdp, [420, st.height / 2 + 60], [700, st.height / 2]);
}
/** Lance « Photo » au doigt : Outils de classe, puis la vignette. */
async function openPhoto(page, name = null) {
  await tap(page, item("class-tools"));
  if (name !== null) {
    await page.locator("[data-class-tools]").waitFor({ state: "visible", timeout: 10000 });
    await frames(page);
    await shot(page, name);
  }
  await tap(page, '[data-class-tool="photo"]');
  await page.locator("[data-photo]").waitFor({ state: "visible", timeout: 10000 });
  await frames(page);
}
/** La couche se range quand la photo est faite (rendu et pose asynchrones). */
const gone = async (page) => {
  await page.locator("[data-photo]").waitFor({ state: "detached", timeout: 10000 }).catch(() => undefined);
  await frames(page);
};
const frameBox = (page) => page.locator("[data-photo-frame]").first().boundingBox();

async function scenario(name, run) {
  const s = await newPage(browser, base, { scale: 2 });
  try {
    await run(s);
    check(s.errors.length === 0, `${name} : aucune erreur dans la page${s.errors.length ? ` (${s.errors.join(" | ")})` : ""}`);
  } finally {
    await s.ctx.close();
  }
}
async function once(name, run) {
  if (only && !only.includes(name)) return;
  try { await scenario(name, run); } catch (e) {
    if (!(e instanceof Echec)) throw e;
    console.log(`rejeu — ${name} : ${e.message}`);
    await scenario(name, run);
  }
}

try {
  // S1 : au doigt, un cadre sur le trait, « Sur cette page ».
  await once("S1", async ({ page, cdp }) => {
    const st = await stageBox(page);
    await ink(page, cdp, st);
    await openPhoto(page, "apres-planche-outils-de-classe");
    const layer = page.locator("[data-photo]");
    check((await layer.textContent()).includes("Glissez un cadre sur la zone à garder"), "S1 : la couche dit quoi faire");
    await shot(page, "apres-photo-lancee-doigt");
    await touchDrag(page, cdp, [380, st.height / 2 - 40], [740, st.height / 2 + 100]);
    const f = await frameBox(page);
    lire("cadre (px)", `${Math.round(f.width)}x${Math.round(f.height)}`);
    check(Math.abs(f.width - 360) < 3 && Math.abs(f.height - 140) < 3, "S1 : glisser au doigt pose le cadre");
    const choices = await page.locator("[data-photo-bar] button").allTextContents();
    lire("choix", choices.map((c) => c.trim()).join(" | "));
    check(choices.map((c) => c.trim()).slice(0, 3).join("|") === "Sur cette page|Sur une nouvelle page|Copier", "S1 : trois choix, dans l'ordre de l'étude");
    for (const b of await page.locator("[data-photo-bar] button").all()) {
      const bb = await b.boundingBox();
      check(bb.height >= 48 && bb.width >= 48, `S1 : cible ≥ 48 px (${Math.round(bb.width)}x${Math.round(bb.height)})`);
    }
    await shot(page, "apres-cadre-et-choix-doigt");
    await tap(page, '[data-photo-choice="page"]');
    await gone(page);
    check((await page.locator("[data-photo]").count()) === 0, "S1 : la couche se range après le choix");
    const { elements } = await saved(page, tmp, "s1.roomboard");
    const img = images(elements);
    lire("éléments", elements.map((e) => e.kind).join(","));
    check(img.length === 1, "S1 : une image posée sur la page");
    lire("image (px)", `${img[0].image?.w ?? img[0].w}x${img[0].image?.h ?? img[0].h}`);
    await shot(page, "apres-photo-sur-cette-page");
  });

  // S2 : au doigt, « Sur une nouvelle page ».
  await once("S2", async ({ page, cdp }) => {
    const st = await stageBox(page);
    await ink(page, cdp, st);
    await openPhoto(page);
    await touchDrag(page, cdp, [380, st.height / 2 - 40], [740, st.height / 2 + 100]);
    await tap(page, '[data-photo-choice="new-page"]');
    await gone(page);
    const { file } = await saved(page, tmp, "s2.roomboard");
    const ps = readPages(file);
    lire("pages", ps.map((p) => p.elements.map((e) => e.kind).join("+") || "vide").join(" / "));
    check(ps.length === 2, "S2 : une page de plus");
    check(images(ps[1].elements).length === 1 && images(ps[0].elements).length === 0, "S2 : l'image est sur la nouvelle page, pas sur la première");
    await shot(page, "apres-photo-sur-une-nouvelle-page");
  });

  // S3 : au doigt, « Copier » : le presse-papiers porte une image, et le trait y est.
  await once("S3", async ({ page, cdp, ctx }) => {
    await ctx.grantPermissions(["clipboard-read", "clipboard-write"], { origin: base });
    const st = await stageBox(page);
    await ink(page, cdp, st);
    await openPhoto(page);
    await touchDrag(page, cdp, [380, st.height / 2 - 40], [740, st.height / 2 + 100]);
    await tap(page, '[data-photo-choice="copy"]');
    await gone(page);
    const got = await page.evaluate(async () => {
      const items = await navigator.clipboard.read();
      const it = items.find((i) => i.types.includes("image/png"));
      if (!it) return { types: items.flatMap((i) => i.types), w: 0, h: 0, dark: 0 };
      const bmp = await createImageBitmap(await it.getType("image/png"));
      const c = document.createElement("canvas");
      c.width = bmp.width;
      c.height = bmp.height;
      const g = c.getContext("2d");
      g.drawImage(bmp, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height).data;
      let dark = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i] < 100 && d[i + 1] < 100 && d[i + 2] < 100) dark++;
      return { types: it.types, w: bmp.width, h: bmp.height, dark };
    });
    lire("presse-papiers", JSON.stringify(got));
    check(got.w === 720 && got.h === 280, "S3 : image copiée à deux pixels par pixel de la scène (360 × 140 → 720 × 280)");
    check(got.dark > 200, "S3 : le trait est dans l'image copiée");
    const { elements } = await saved(page, tmp, "s3.roomboard");
    check(images(elements).length === 0, "S3 : « Copier » n'écrit rien sur la page");
  });

  // S4 : au clavier, Alt+Maj+P (vue entière), flèches, Maj+flèches, Entrée.
  await once("S4", async ({ page }) => {
    const st = await stageBox(page);
    await page.locator("#stage").focus();
    await page.keyboard.press("Alt+Shift+P");
    await page.locator("[data-photo-frame]").waitFor({ state: "visible", timeout: 10000 });
    await frames(page);
    const f0 = await frameBox(page);
    check(Math.abs(f0.width - st.width) < 2 && Math.abs(f0.height - st.height) < 2, "S4 : Alt+Maj+P : cadre sur la vue entière");
    check(await page.evaluate(() => document.activeElement?.hasAttribute("data-photo-frame") === true), "S4 : le focus est sur le cadre");
    for (let i = 0; i < 30; i++) await page.keyboard.press("Shift+ArrowLeft");
    for (let i = 0; i < 20; i++) await page.keyboard.press("Shift+ArrowUp");
    for (let i = 0; i < 10; i++) await page.keyboard.press("ArrowRight");
    for (let i = 0; i < 10; i++) await page.keyboard.press("ArrowDown");
    await frames(page);
    const f1 = await frameBox(page);
    lire("cadre au clavier (px)", `${Math.round(f1.x - st.x)},${Math.round(f1.y - st.y)} ${Math.round(f1.width)}x${Math.round(f1.height)}`);
    check(Math.round(f1.width) === Math.round(st.width) - 300 && Math.round(f1.height) === Math.round(st.height) - 200, "S4 : Maj+flèches règlent la taille");
    check(Math.round(f1.x - st.x) === 100 && Math.round(f1.y - st.y) === 100, "S4 : flèches déplacent le cadre");
    await shot(page, "apres-cadre-au-clavier");
    await page.keyboard.press("Enter");
    await gone(page);
    const { elements } = await saved(page, tmp, "s4.roomboard");
    check(images(elements).length === 1, "S4 : Entrée pose la photo sur cette page");
  });

  // S5 : au clavier, Tab jusqu'à « Sur une nouvelle page » ; Échap range sans photo.
  await once("S5", async ({ page }) => {
    await page.locator("#stage").focus();
    await page.keyboard.press("Alt+Shift+P");
    await page.locator("[data-photo-frame]").waitFor({ state: "visible", timeout: 10000 });
    await page.keyboard.press("Escape");
    await frames(page);
    check((await page.locator("[data-photo]").count()) === 0, "S5 : Échap range la Photo");
    const s0 = await saved(page, tmp, "s5-a.roomboard");
    check(images(s0.elements).length === 0, "S5 : Échap : aucune photo");
    await page.locator("#stage").focus();
    await page.keyboard.press("Alt+Shift+P");
    await page.locator("[data-photo-frame]").waitFor({ state: "visible", timeout: 10000 });
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    const at = await page.evaluate(() => document.activeElement?.getAttribute("data-photo-choice"));
    lire("focus après deux Tab", at);
    check(at === "new-page", "S5 : Tab, Tab : « Sur une nouvelle page »");
    await page.keyboard.press("Enter");
    await gone(page);
    const ps = readPages((await saved(page, tmp, "s5-b.roomboard")).file);
    check(ps.length === 2 && images(ps[1].elements).length === 1, "S5 : Entrée : la photo est sur une nouvelle page");
  });
} catch (e) {
  failed = true;
  console.error(e instanceof Echec ? e.message : e);
} finally {
  await browser.close();
  server.close();
  rmSync(tmp, { recursive: true, force: true });
}
console.log(`durée : ${Math.round((Date.now() - t0) / 1000)} s`);
console.log(failed ? "OH17 photo : ÉCHEC" : "OH17 photo : OK");
process.exit(failed ? 1 : 0);
