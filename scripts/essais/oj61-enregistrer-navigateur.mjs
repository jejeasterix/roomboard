#!/usr/bin/env node
// OJ61 (O19) : enregistrer le tableau en vidéo (étude OH7, lot F). Application construite servie en local, Chromium sans
// tête, 1 280 × 900, `deviceScaleFactor` 2 ; au doigt (CDP touch) d'abord, au clavier ensuite.
// S1 doigt : vignette « Enregistrer », barre rouge, « Avec le micro » (refusé sans tête : la barre le dit), « Pause »,
//    « Reprendre », « Arrêter » ; la vidéo téléchargée est lue par le moteur : plus d'une image, trait visible, aucune
//    trace de la barre rouge.
// S2 clavier : Ctrl+Maj+O, flèches, Entrée (barre prête), Entrée (départ), Espace (pause et reprise), Alt+Maj+E (arrêt) ;
//    puis Alt+Maj+E depuis le tableau lance tout de suite, Alt+Maj+E arrête.
// S3 page cachée : l'enregistrement se met en pause seul et le dit en mots simples ; « Reprendre », puis « Arrêter ».
// S4 Présenter : la barre rouge passe en haut, sans couvrir la barre de présentation ; Alt+Maj+E l'arrête.
// `--captures <dossier>` (ou OJ61_CAPTURES) : captures 2x. Code de sortie : 0 réussi, 1 échec, 2 outil absent.
// Usage : node scripts/essais/oj61-enregistrer-navigateur.mjs [--dist <build>] [--captures <dossier>] [--seulement S1,S2]
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Echec, frames, item, loadPlaywright, serve, stageBox } from "./commun.mjs";
import { newPage, tapAt, touchDrag } from "./gestes.mjs";

const argv = process.argv.slice(2);
const flag = (name) => { const i = argv.indexOf(name); return i < 0 ? undefined : argv[i + 1]; };
const dist = flag("--dist");
const only = flag("--seulement")?.split(",");
const captures = flag("--captures") ?? process.env.OJ61_CAPTURES;
const pw = await loadPlaywright();
if (!pw) { console.error("Playwright absent (cache npx)"); process.exit(2); }
if (captures) mkdirSync(captures, { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), "oj61-"));
const server = await serve(dist ? { dist } : {});
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await pw.chromium.launch({ args: ["--no-sandbox", "--disable-lcd-text", "--force-color-profile=srgb", "--autoplay-policy=no-user-gesture-required"] });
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
const BAR = "[data-record]";
const phase = (page) => page.getAttribute(BAR, "data-phase");
const waitPhase = (page, p) => page.waitForFunction(([s, v]) => document.querySelector(s)?.getAttribute("data-phase") === v, [BAR, p], { timeout: 10000 }).catch(async () => {
  throw new Echec(`étape attendue « ${p} », vue « ${await phase(page).catch(() => "aucune barre")} »`);
});
const focusedChoice = (page) => page.evaluate(() => document.activeElement?.getAttribute("data-record-choice") ?? document.activeElement?.tagName ?? "");
const wait = (page, ms) => page.waitForTimeout(ms);
/** Deux traits au Crayon (doigt), à enregistrer. */
async function ink(page, cdp, st, dy = 0) {
  await page.keyboard.press("7");
  await touchDrag(page, cdp, [420, st.height / 2 + dy], [700, st.height / 2 + 60 + dy]);
  await touchDrag(page, cdp, [420, st.height / 2 + 60 + dy], [700, st.height / 2 + dy]);
}
/** Attend le téléchargement lancé par `act`, le relit et le garde sous `tmp`. */
async function download(page, act, name) {
  const [dl] = await Promise.all([page.waitForEvent("download", { timeout: 30000 }), act()]);
  const file = join(tmp, name);
  await dl.saveAs(file);
  const bytes = readFileSync(file);
  lire(`${name} : nom proposé`, dl.suggestedFilename());
  lire(`${name} : octets`, bytes.length);
  check(/^Tableau \d{4}-\d{2}-\d{2} \d{2}h\d{2}\.webm$/.test(dl.suggestedFilename()), `${name} : nom « Tableau <date> <heure>.webm »`);
  check(bytes.length > 0, `${name} : fichier non vide`);
  return { file, bytes };
}
/** Le moteur lit la vidéo : images vues, puis la 10e image regardée (trait sombre, aucun rouge de la barre). */
async function analyse(page, { file, bytes }, name, shotName = null) {
  const r = await page.evaluate(async (b64) => {
    const bin = atob(b64);
    const u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    const v = document.createElement("video");
    v.muted = true;
    v.src = URL.createObjectURL(new Blob([u], { type: "video/webm" }));
    await new Promise((ok, ko) => { v.onloadeddata = ok; v.onerror = () => ko(new Error("vidéo illisible")); });
    const c = document.createElement("canvas");
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    let seen = 0;
    let grabbed = false;
    const grab = () => { ctx.drawImage(v, 0, 0); grabbed = true; };
    const cb = () => {
      seen++;
      if (seen === 10) grab();
      if (!v.ended) v.requestVideoFrameCallback(cb);
    };
    v.requestVideoFrameCallback(cb);
    const ended = new Promise((ok) => { v.onended = ok; setTimeout(ok, 20000); });
    await v.play();
    await ended;
    if (!grabbed) grab();
    const d = ctx.getImageData(0, 0, c.width, c.height).data;
    let red = 0;
    let dark = 0;
    for (let i = 0; i < d.length; i += 4) {
      const [R, G, B] = [d[i], d[i + 1], d[i + 2]];
      if (R > 150 && G < 100 && B < 100) red++;
      if (R < 90 && G < 90 && B < 90) dark++;
    }
    return { w: c.width, h: c.height, seen, red, dark, png: c.toDataURL("image/png") };
  }, bytes.toString("base64"));
  lire(`${name} : taille`, `${r.w}x${r.h}`);
  lire(`${name} : images lues par le moteur`, r.seen);
  lire(`${name} : pixels sombres (trait)`, r.dark);
  lire(`${name} : pixels rouges (barre)`, r.red);
  const probe = spawnSync("ffprobe", ["-v", "error", "-count_frames", "-select_streams", "v:0", "-show_entries", "stream=codec_name,nb_read_frames", "-of", "csv=p=0", file], { encoding: "utf8" });
  if (probe.status === 0) lire(`${name} : ffprobe`, probe.stdout.trim());
  check(r.seen > 1, `${name} : plus d'une image`);
  check(r.dark > 50, `${name} : le trait est dans la vidéo`);
  check(r.red === 0, `${name} : la barre rouge n'est pas dans la vidéo`);
  if (captures && shotName) {
    writeFileSync(join(captures, `${shotName}.png`), Buffer.from(r.png.split(",")[1], "base64"));
    console.log(`capture : ${join(captures, `${shotName}.png`)}`);
  }
}
const toast = (page, text) => page.waitForFunction((t) => [...document.querySelectorAll(".rb-toast-text")].some((e) => e.textContent?.includes(t)), text, { timeout: 10000 }).then(() => true, () => false);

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
  // S1 : au doigt.
  await once("S1", async ({ page, cdp }) => {
    const st = await stageBox(page);
    await ink(page, cdp, st);
    await tap(page, item("class-tools"));
    await page.locator("[data-class-tools]").waitFor({ state: "visible", timeout: 10000 });
    await frames(page);
    const tiles = await page.locator("[data-class-tool]").evaluateAll((ts) => ts.map((t) => t.getAttribute("data-class-tool")));
    lire("vignettes", tiles.join(","));
    check(tiles.indexOf("record") === tiles.indexOf("photo") + 1, "S1 : « Enregistrer » juste après « Photo » (le moteur enregistre)");
    await shot(page, "apres-planche-outils-de-classe-enregistrer");
    await tap(page, '[data-class-tool="record"]');
    await page.locator(BAR).waitFor({ state: "visible", timeout: 10000 });
    await frames(page);
    check((await phase(page)) === "ready", "S1 : la barre rouge apparaît, prête");
    const labels = (await page.locator(`${BAR} button`).evaluateAll((bs) => bs.map((b) => b.textContent.trim() || b.getAttribute("aria-label"))));
    lire("boutons", labels.join(" | "));
    check(labels.join("|") === "Avec le micro|Enregistrer|Fermer", "S1 : « Avec le micro », « Enregistrer », « Fermer »");
    for (const b of await page.locator(`${BAR} button`).all()) {
      const bb = await b.boundingBox();
      check(bb.height >= 48 && bb.width >= 48, `S1 : cible ≥ 48 px (${Math.round(bb.width)}x${Math.round(bb.height)})`);
    }
    await shot(page, "apres-barre-prete-doigt");
    await tap(page, '[data-record-choice="mic"]');
    check((await page.getAttribute('[data-record-choice="mic"]', "aria-pressed")) === "true", "S1 : « Avec le micro » choisi");
    await tap(page, '[data-record-choice="start"]');
    await waitPhase(page, "recording");
    const note = (await page.locator(".rb-record-note").textContent().catch(() => "")) ?? "";
    lire("phrase du micro", note);
    check(note.includes("Le micro n'est pas autorisé : la vidéo sera sans le son."), "S1 : micro refusé (sans tête) : la barre le dit, la vidéo part sans le son");
    await wait(page, 1000);
    await ink(page, cdp, st, 120);
    await shot(page, "apres-enregistrement-en-cours-doigt");
    await tap(page, '[data-record-choice="pause"]');
    await waitPhase(page, "paused");
    check((await page.locator('[data-record-choice="pause"]').textContent()).trim() === "Reprendre", "S1 : « Pause » devient « Reprendre »");
    await shot(page, "apres-pause-doigt");
    await wait(page, 500);
    await tap(page, '[data-record-choice="pause"]');
    await waitPhase(page, "recording");
    await wait(page, 1000);
    const v = await download(page, () => tap(page, '[data-record-choice="stop"]'), "s1.webm");
    await page.locator(BAR).waitFor({ state: "detached", timeout: 10000 });
    check(await toast(page, "Vidéo enregistrée."), "S1 : « Vidéo enregistrée. », la barre se range");
    await analyse(page, v, "S1", "apres-image-de-la-video");
  });

  // S2 : au clavier.
  await once("S2", async ({ page, cdp }) => {
    const st = await stageBox(page);
    await ink(page, cdp, st);
    await page.keyboard.press("Control+Shift+O");
    await page.locator("[data-class-tools]").waitFor({ state: "visible", timeout: 10000 });
    await page.keyboard.press("End");
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowLeft");
    check((await page.evaluate(() => document.activeElement?.getAttribute("data-class-tool"))) === "record", "S2 : End puis ← ← mènent à « Enregistrer »");
    await page.keyboard.press("Enter");
    await page.locator(BAR).waitFor({ state: "visible", timeout: 10000 });
    check((await focusedChoice(page)) === "start", "S2 : la barre prête a le focus sur « Enregistrer »");
    await shot(page, "apres-barre-prete-clavier");
    await page.keyboard.press("Enter");
    await waitPhase(page, "recording");
    await page.waitForFunction(() => document.activeElement?.getAttribute("data-record-choice") === "pause", null, { timeout: 5000 }).catch(() => undefined);
    check((await focusedChoice(page)) === "pause", "S2 : Entrée lance, le focus passe à « Pause »");
    await wait(page, 800);
    await page.keyboard.press("Space");
    await waitPhase(page, "paused");
    check(true, "S2 : Espace met en pause");
    await page.keyboard.press("Space");
    await waitPhase(page, "recording");
    check(true, "S2 : Espace reprend");
    await wait(page, 800);
    const v = await download(page, () => page.keyboard.press("Alt+Shift+E"), "s2.webm");
    await page.locator(BAR).waitFor({ state: "detached", timeout: 10000 });
    await analyse(page, v, "S2");
    // Depuis le tableau : Alt+Maj+E lance tout de suite, le focus reste au tableau ; Alt+Maj+E arrête.
    await page.keyboard.press("Alt+Shift+E");
    await waitPhase(page, "recording");
    check(await page.evaluate((s) => !document.querySelector(s).contains(document.activeElement), BAR), "S2 : Alt+Maj+E lance tout de suite, le focus reste au tableau");
    await shot(page, "apres-enregistrement-au-clavier");
    await wait(page, 1500);
    const w = await download(page, () => page.keyboard.press("Alt+Shift+E"), "s2b.webm");
    await analyse(page, w, "S2 (touche seule)");
  });

  // S3 : page cachée pendant l'enregistrement.
  await once("S3", async ({ page, cdp }) => {
    const st = await stageBox(page);
    await ink(page, cdp, st);
    await page.keyboard.press("Alt+Shift+E");
    await waitPhase(page, "recording");
    await wait(page, 800);
    await page.evaluate(() => {
      Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await waitPhase(page, "paused");
    const note = (await page.locator(".rb-record-note").textContent()) ?? "";
    lire("phrase", note);
    check(note.includes("En pause : la fenêtre a été cachée."), "S3 : page cachée : pause seule, dite en mots simples");
    await page.evaluate(() => {
      Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "visible" });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await shot(page, "apres-pause-fenetre-cachee");
    check((await phase(page)) === "paused", "S3 : revenue visible, la vidéo attend « Reprendre »");
    await tap(page, '[data-record-choice="pause"]');
    await waitPhase(page, "recording");
    await wait(page, 800);
    const v = await download(page, () => tap(page, '[data-record-choice="stop"]'), "s3.webm");
    await analyse(page, v, "S3");
  });
  // S4 : en Présenter, la barre rouge ne couvre pas la barre de présentation.
  await once("S4", async ({ page, cdp }) => {
    const st = await stageBox(page);
    await ink(page, cdp, st);
    await page.keyboard.press("Alt+Shift+E");
    await waitPhase(page, "recording");
    await page.keyboard.press("Control+Shift+Enter");
    await page.locator(".rb-present-bar").waitFor({ state: "visible", timeout: 10000 });
    await frames(page);
    const a = await page.locator(BAR).boundingBox();
    const b = await page.locator(".rb-present-bar").boundingBox();
    lire("barre rouge (y)", `${Math.round(a.y)}..${Math.round(a.y + a.height)}`);
    lire("barre de présentation (y)", `${Math.round(b.y)}..${Math.round(b.y + b.height)}`);
    const apart = a.y + a.height <= b.y || b.y + b.height <= a.y || a.x + a.width <= b.x || b.x + b.width <= a.x;
    check(apart, "S4 : en Présenter, les deux barres ne se couvrent pas");
    await shot(page, "apres-enregistrement-en-presenter");
    await wait(page, 800);
    const v = await download(page, () => page.keyboard.press("Alt+Shift+E"), "s4.webm");
    await analyse(page, v, "S4");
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
console.log(failed ? "OJ61 enregistrer : ÉCHEC" : "OJ61 enregistrer : OK");
process.exit(failed ? 1 : 0);
