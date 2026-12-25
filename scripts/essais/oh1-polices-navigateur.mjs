#!/usr/bin/env node
// Essai OH1 au navigateur (cadrage oh1-polices, S2 à S5) : polices livrées de même largeur, chargées à la demande.
// S2 : polices.iwb (Comic Sans MS, Calibri, Times New Roman, Arial) déposé : bandeau d'avis non bloquant, faces Comic
// Relief et Carlito chargées avant le premier dessin de l'onglet, largeurs dessinées = largeurs des faces livrées, noms
// de la source gardés dans le document. S3 : aucune requête fonts/ au démarrage ; temps du dépôt à l'onglet dessiné ;
// second fichier sans requête neuve ; .roomboard en Calibri ouvert dans une page neuve (face retardée de 3 s) : texte et
// miniature refaits à l'arrivée de la face. S5 : outil Texte au doigt sur le texte en Calibri : zone en Carlito, ligne
// à sa place à la sortie ; page 2 puis page 1 : aucune requête neuve. --office (S4, hors verifier.sh) : pptxCalibri
// converti par roomboard-office sans puis avec ROOMBOARD_FONTS. Application construite servie avec la CSP de la coque,
// Chromium headless, repli (`?fichiers=repli`), heure figée ; toute requête hors de 127.0.0.1 est comptée et coupée.
// --captures --avant <dist> (hors verifier.sh) : captures 2x (deviceScaleFactor 2, 2560 × 1800) dans OUT : apres-iwb.png
// et bandeau.png (application construite), avant-iwb.png (dist « avant » de scripts/essais/dist-avant.sh, sans les polices
// livrées : police de repli). Sans l'option, aucune capture n'est écrite et le verdict est celui de toujours.
// S1 (OG99) : polices.pdf de pdfPolicesLargeurs importé en mode modifiable ; --pdf-avant <dist> : même dépôt dans la construction de base (ligne Calibri coupée exigée).
// --captures avec --pdf-avant seul : captures pdf-avant.png et pdf-apres.png, sans celles des tableaux blancs (qui gardent --avant).
// Usage : node scripts/essais/oh1-polices-navigateur.mjs [--office] [--captures] [--avant <dist>] [--pdf-avant <dist>]   Code : 0 réussi, 1 échec, 2 outil absent.
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { choosePdf, coqueCsp, toastsSince, watchToasts, DIST, dropFile, Echec, foldOptions, frames, gitSha, item, loadPlaywright, openSideOf, pageTo, ROOT, serve, stageBox, TAB, VIEWPORT, zipEntries } from "./commun.mjs";
import { PPTX_BOX_WIDTH_PT, PPTX_FONT_PT, pptxCalibri } from "./fabriques/office.mjs";
import { POLICES_LARGEURS, pdfPolicesLargeurs } from "./fabriques/pdf.mjs";
import { iwbPolices, POLICES_IWB } from "./fabriques/tableaux.mjs";
import { ttfFace } from "./fabriques/ttf.mjs";

const LABEL = "OH1 polices";
const FIXED = new Date("2026-11-29T08:00:00.000Z");
const WEB = createRequire(join(ROOT, "apps", "web", "package.json"));
const { zipSync } = WEB("fflate");
const FONTS = join(ROOT, "apps", "web", "public", "fonts");
/** Dossier des captures 2x (D31). */
const OUT = join(ROOT, "docs", "design", "captures", "imports-polices");
/** Échelle des .iwb fabriqués : viewbox 960 × 540 → page de 1920 × 1080. */
const IWB_SCALE = 2;
const LINE = Object.freeze({
  comic: "Police Comic Sans MS absente : remplacée par Comic Relief, de même largeur.",
  calibri: "Police Calibri absente : remplacée par Carlito, de même largeur.",
  times: "Police Times New Roman absente : remplacée par Liberation Serif, de même largeur.",
  arial: "Police Arial absente : remplacée par Liberation Sans, de même largeur.",
});
const COMIC = POLICES_IWB.find((f) => f.family === "Comic Sans MS");
const CALIBRI = POLICES_IWB.find((f) => f.family === "Calibri");
/** S4 : texte sans ligature fi/fl, découpé en mots pour composer les paragraphes de pptxCalibri. */
const TEXTE = "Le matin la classe ouvre le grand cahier de sciences et chacun note ce qu il observe dans le jardin de l ecole les graines poussent sous la pluie douce les enfants mesurent chaque tige avec une regle rouge puis dessinent les feuilles sur une page blanche le maitre explique pourquoi la lumiere aide la plante a grandir et pourquoi l eau descend vers les racines profondes ensuite chaque groupe compare ses mesures avec celles des autres groupes et cherche une raison aux differences observees la cloche sonne et tout le monde range calmement le materiel dans la grande armoire du couloir avant de sortir dans la cour pour jouer au ballon sous le soleil revenu apres la pluie du matin le lendemain les enfants reviennent voir les tiges et constatent avec joie que certaines ont encore pousse pendant la nuit tandis que d autres restent petites et vertes au bord du chemin de terre";

/** Espion posé avant tout script de la page : chaque fillText non vide (texte, police, largeur mesurée, position,
 *  translation, heure, toile de scène ou non, familles chargées à cet instant). */
function spy() {
  const log = [];
  window.__oh1 = log;
  const proto = CanvasRenderingContext2D.prototype;
  const fill = proto.fillText;
  proto.fillText = function (text, x, y, ...rest) {
    const s = String(text);
    if (s !== "") {
      const loaded = [];
      for (const f of document.fonts) if (f.status === "loaded") loaded.push(f.family.replace(/"/g, ""));
      const m = this.getTransform();
      log.push({ text: s, font: this.font, width: this.measureText(s).width, x, y, e: m.e, f: m.f, t: performance.now(), scene: this.canvas.id === "scene", loaded });
    }
    return fill.call(this, text, x, y, ...rest);
  };
}

/** Largeur de `text` dans la face livrée `family`, au style et à la taille de `font` (police lue sur la toile). */
const shippedWidth = (page, font, text, family) =>
  page.evaluate(([font, text, family]) => {
    const m = /^(.*?)(\d+(?:\.\d+)?)px\s/.exec(font);
    const ctx = document.createElement("canvas").getContext("2d");
    ctx.font = `${m[1]}${m[2]}px "${family}"`;
    return ctx.measureText(text).width;
  }, [font, text, family]);

/** Requêtes fonts/ d'une page, vues par Playwright (le chronométrage de ressources du navigateur est vide sous heure figée).
 *  Durée : fin de réponse − début de requête, en ms. */
const fontLog = new WeakMap();
const trackFonts = (page) => {
  const log = [];
  fontLog.set(page, log);
  page.on("request", (r) => {
    if (r.url().includes("/fonts/")) log.push({ file: r.url().split("/fonts/")[1], req: r });
  });
};
const fontEntries = async (page) => {
  const out = [];
  for (const { file, req } of fontLog.get(page)) {
    const r = await req.response();
    if (r) await r.finished();
    const t = req.timing();
    out.push({ file, start: Math.round(t.startTime), ms: Math.round(t.responseEnd) });
  }
  return out;
};
const drawn = (page, text) => page.evaluate((t) => window.__oh1.filter((e) => e.scene && e.text === t), text);
const waitDrawn = (page, text, family = null) =>
  page.waitForFunction(([t, f]) => window.__oh1.some((e) => e.scene && e.text === t && (f === null || e.loaded.includes(f))), [text, family], { timeout: 30000 }).catch(() => {
    throw new Echec(`« ${text} » jamais dessiné${family === null ? "" : ` avec ${family} chargée`}`);
  });
async function download(page, act, file) {
  const dl = page.waitForEvent("download");
  await act();
  await (await dl).saveAs(file);
  return file;
}
const camera = async (page) => {
  const [zoom, tx, ty] = ((await page.getAttribute("#stage", "data-camera")) ?? "").split(",").map(Number);
  return { zoom, tx, ty };
};

async function scenario(context, base, o) {
  const page = await context.newPage();
  const errors = [];
  const dialogs = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("dialog", (d) => {
    dialogs.push(d.message());
    return d.accept();
  });
  const check = (cond, msg) => {
    if (!cond) throw new Echec(`${msg} ; avis : ${JSON.stringify(dialogs)} ; erreurs : ${errors.join(" | ")}`);
    console.log(`ok — ${msg}`);
  };
  const releve = (msg) => console.log(`relevé — ${msg}`);
  const tabs = () => page.locator(TAB).count();

  // S3 : démarrage sans requête fonts/.
  trackFonts(page);
  await foldOptions(page);
  await page.goto(base);
  await page.waitForSelector("#stage");
  await frames(page);
  await page.waitForTimeout(500);
  check((await fontEntries(page)).length === 0, "S3 : démarrage : aucune requête fonts/");

  // S2 : polices.iwb.
  const t0 = await page.evaluate(() => performance.now());
  await dropFile(page, "#stage", "polices.iwb", iwbPolices(zipSync));
  await waitDrawn(page, CALIBRI.text);
  await waitDrawn(page, COMIC.text);
  check((await tabs()) === 1, "S2 : polices.iwb ouvert, le « Sans titre » vide retiré (OT36)");
  const firstCal = (await drawn(page, CALIBRI.text))[0];
  const firstComic = (await drawn(page, COMIC.text))[0];
  check(firstComic.loaded.includes("Comic Relief") && firstCal.loaded.includes("Carlito"), "S2 : Comic Relief et Carlito chargées avant le premier dessin de l'onglet (D14)");
  releve(`S3 : premier import : dépôt → onglet dessiné : ${Math.round(firstCal.t - t0)} ms`);
  for (const e of await fontEntries(page)) releve(`S3 : ${e.file} : ${e.ms} ms`);
  const toast = page.locator('.rb-toast[data-tone="info"]');
  await toast.waitFor({ state: "visible", timeout: 10000 });
  const lines = await toast.locator("[data-toast-text], [data-toast-line]").allTextContents();
  releve(`S2 : bandeau : ${JSON.stringify(lines)}`);
  check(lines.includes(LINE.comic) && lines.includes(LINE.calibri), `S2 : bandeau : « ${LINE.comic} » et « ${LINE.calibri} »`);
  check(lines.every((l) => Object.values(LINE).includes(l)), `S2 : bandeau : seulement des lignes attendues (${lines.length})`);
  const style = await page.evaluate(() => {
    const box = document.querySelector(".rb-toasts");
    const ok = document.querySelector('.rb-toast[data-tone="info"] .rb-toast-ok');
    return { role: box.getAttribute("role"), pe: getComputedStyle(box).pointerEvents, bg: getComputedStyle(ok).backgroundColor, icon: ok.querySelector("svg")?.getAttribute("data-icon") };
  });
  check(style.role === "status" && style.pe === "none", "S2 : bandeau non bloquant (role=status, pointer-events: none)");
  check(style.bg === "rgb(250, 250, 254)" && style.icon === "text", `S2 : variante info : pastille --rf-gray-100, icône text (${style.bg}, ${style.icon})`);
  check(dialogs.length === 0, "S2 : aucune boîte : rien n'arrête l'utilisateur");
  if (o.onToast) await o.onToast(page);
  await frames(page);
  for (const [f, family] of [[COMIC, "Comic Relief"], [CALIBRI, "Carlito"]]) {
    const last = (await drawn(page, f.text)).at(-1);
    const want = await shippedWidth(page, last.font, f.text, family);
    check(Math.abs(last.width - want) < 0.5, `S2 : ${f.family} dessinée avec ${family} (${last.width.toFixed(1)} px, attendu ${want.toFixed(1)})`);
  }
  if (o.onDrawn) await o.onDrawn(page);
  const saved = await download(page, () => page.keyboard.press("Control+s"), join(o.tmp, "polices.roomboard"));
  const bytes = await readFile(saved);
  const all = Buffer.concat([...zipEntries(bytes).values()]);
  check(all.includes("Comic Sans MS") && all.includes("Calibri") && !all.includes("Comic Relief"), "S2 : le document garde « Comic Sans MS » et « Calibri » (D3)");

  // S3 : second fichier.
  const n1 = (await fontEntries(page)).length;
  const before = (await drawn(page, CALIBRI.text)).length;
  const t1 = await page.evaluate(() => performance.now());
  await dropFile(page, "#stage", "polices-2.iwb", iwbPolices(zipSync));
  await page.waitForFunction(([t, n]) => window.__oh1.filter((e) => e.scene && e.text === t).length > n, [CALIBRI.text, before], { timeout: 30000 });
  check((await tabs()) === 2, "S3 : second fichier en Calibri ouvert");
  releve(`S3 : second fichier : dépôt → onglet dessiné : ${Math.round((await drawn(page, CALIBRI.text))[before].t - t1)} ms`);
  check((await fontEntries(page)).length === n1, "S3 : second fichier : aucune requête fonts/ neuve");

  // S5 : outil Texte au doigt sur le texte en Calibri.
  await frames(page);
  const cal0 = (await drawn(page, CALIBRI.text)).at(-1);
  await page.click(item("text"));
  const c = await camera(page);
  const box = await stageBox(page);
  const [wx, wy] = [(CALIBRI.x + 20) * IWB_SCALE, (CALIBRI.y + 12) * IWB_SCALE];
  await page.touchscreen.tap(box.x + wx * c.zoom + c.tx, box.y + wy * c.zoom + c.ty);
  await page.waitForSelector("#texte-edition", { state: "visible", timeout: 5000 });
  const zoneFonts = await page.$eval("#texte-edition", (z) => [z, ...z.querySelectorAll("span")].map((e) => getComputedStyle(e).fontFamily).join(" | "));
  check(zoneFonts.includes("Carlito"), `S5 : zone d'édition en Carlito (${zoneFonts})`);
  await page.keyboard.press("End");
  await page.keyboard.type(" ok");
  await page.keyboard.press("Escape");
  await frames(page);
  const cal1 = await page.evaluate((p) => window.__oh1.filter((e) => e.scene && e.text.startsWith(p)).at(-1), CALIBRI.text.slice(0, 12));
  check(cal1.x === cal0.x && cal1.y === cal0.y && cal1.e === cal0.e && cal1.f === cal0.f, "S5 : à la sortie de la zone, la ligne reste à sa place");
  const w1 = await shippedWidth(page, cal1.font, cal1.text, "Carlito");
  check(Math.abs(cal1.width - w1) < 0.5, `S5 : texte dessiné en Carlito après l'écriture (« ${cal1.text} »)`);
  await page.click(item("select"));
  const n2 = (await fontEntries(page)).length;
  await pageTo(page, 2);
  await frames(page);
  await pageTo(page, 1);
  await frames(page);
  check((await fontEntries(page)).length === n2, "S5 : page 2 puis page 1 : aucune requête fonts/ neuve");

  // S3 : .roomboard en Calibri, page neuve, face retardée de 3 s : texte et miniature refaits à l'arrivée.
  const fresh = await context.newPage();
  await fresh.route("**/fonts/**", async (route) => {
    await new Promise((ok) => setTimeout(ok, 3000));
    await route.continue();
  });
  await foldOptions(fresh);
  await fresh.goto(base);
  await fresh.waitForSelector("#stage");
  await openSideOf(fresh, ".rb-pages-list");
  await dropFile(fresh, "#stage", "polices.roomboard", bytes);
  await waitDrawn(fresh, CALIBRI.text);
  const early = await drawn(fresh, CALIBRI.text);
  check(!early[0].loaded.includes("Carlito"), "S3 : .roomboard ouvert sans attendre la face (D14)");
  await fresh.waitForFunction(() => document.querySelectorAll(".rb-pages-list img").length >= 2, null, { timeout: 15000 });
  const src0 = await fresh.locator(".rb-pages-list img").first().getAttribute("src");
  await waitDrawn(fresh, CALIBRI.text, "Carlito");
  await frames(fresh);
  const late = (await drawn(fresh, CALIBRI.text)).at(-1);
  const w2 = await shippedWidth(fresh, late.font, late.text, "Carlito");
  check(Math.abs(late.width - w2) < 0.5, "S3 : texte du .roomboard redessiné en Carlito dès l'arrivée de la face (D13)");
  await fresh.waitForFunction((s) => document.querySelector(".rb-pages-list img")?.getAttribute("src") !== s, src0, { timeout: 15000 }).catch(() => {
    throw new Echec("S3 : miniature non refaite à l'arrivée de Carlito");
  });
  check(true, "S3 : miniature refaite à l'arrivée de la face (D13)");
  await fresh.close();
  return page;
}

/** S4 (--office) : paragraphes composés dans la page avec Carlito livrée, pptxCalibri converti sans puis avec polices. */
async function officeScenario(page, tmp) {
  const check = (cond, msg) => {
    if (!cond) throw new Echec(msg);
    console.log(`ok — ${msg}`);
  };
  const bin = join(ROOT, "target", "debug", process.platform === "win32" ? "roomboard-office.exe" : "roomboard-office");
  if (!existsSync(bin)) throw new Echec("S4 : roomboard-office absent (cargo build -p roomboard-shell --bin roomboard-office)");
  const words = TEXTE.split(/\s+/);
  const paragraphs = await page.evaluate(async ({ words, W, size }) => {
    const f = new FontFace("Carlito", 'url("fonts/carlito/Carlito-Regular.ttf")');
    await f.load();
    document.fonts.add(f);
    const ctx = document.createElement("canvas").getContext("2d");
    ctx.font = `${size}px Carlito`;
    const m = (s) => ctx.measureText(s).width;
    const greedy = (i) => {
      let line = words[i];
      let j = i + 1;
      while (j < words.length && m(`${line} ${words[j]}`) <= W) line = `${line} ${words[j++]}`;
      return { line, next: j };
    };
    const ok = (l, next) => {
      const w = m(l);
      return w >= 0.9 * W && w <= 0.95 * W && (next >= words.length || m(`${l} ${words[next]}`) > 1.02 * W);
    };
    const out = [];
    for (let i = 0; i < words.length && out.length < 3; ) {
      const a = greedy(i);
      const b = a.next < words.length ? greedy(a.next) : null;
      if (b !== null && ok(a.line, a.next) && ok(b.line, b.next)) {
        out.push([a.line, b.line]);
        i = b.next;
      } else i++;
    }
    return out;
  }, { words, W: PPTX_BOX_WIDTH_PT, size: PPTX_FONT_PT });
  check(paragraphs.length === 3, "S4 : 3 paragraphes de 2 lignes à 90-95 % de la zone, composés avec Carlito livrée");
  const expected = paragraphs.flat();
  const dir = join(tmp, "office");
  const input = join(dir, "calibri.pptx");
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });
  await writeFile(input, pptxCalibri(zipSync, paragraphs));
  const pdfjs = await import(pathToFileURL(WEB.resolve("pdfjs-dist/legacy/build/pdf.mjs")).href);
  const linesOf = async (bytes) => {
    const task = pdfjs.getDocument({ data: new Uint8Array(bytes), isEvalSupported: false, verbosity: 0 });
    const doc = await task.promise;
    const tc = await (await doc.getPage(1)).getTextContent();
    const rows = new Map();
    for (const it of tc.items) {
      if (!("str" in it) || it.str === "") continue;
      const y = Math.round(it.transform[5]);
      if (!rows.has(y)) rows.set(y, []);
      rows.get(y).push(it);
    }
    const out = [...rows.entries()].sort((a, b) => b[0] - a[0]).map(([, items]) => {
      items.sort((a, b) => a.transform[4] - b.transform[4]);
      let s = "";
      let end = null;
      for (const it of items) {
        if (end !== null && it.transform[4] - end > 0.1 * PPTX_FONT_PT) s += " ";
        s += it.str;
        end = it.transform[4] + it.width;
      }
      return s.replace(/\s+/g, " ").trim();
    }).filter((l) => l !== "");
    await task.destroy();
    return out;
  };
  const convert = async (tag, fonts) => {
    const out = join(dir, `${tag}.pdf`);
    const cache = join(dir, `cache-${tag}`);
    const env = { ...process.env, XDG_CACHE_HOME: cache, ROOMBOARD_FONTS: fonts ? FONTS : "" };
    execFileSync(bin, [input, out], { env, encoding: "utf8", timeout: 240000 });
    const conv = join(cache, "roomboard-office", "conversions");
    check(!existsSync(conv) || readdirSync(conv).length === 0, `S4 ${tag} : profil jetable et dossier de conversion disparus`);
    const bytes = await readFile(out);
    return { lines: await linesOf(bytes), carlito: /\/BaseFont\s*\/[A-Z]{6}\+Carlito/.test(bytes.toString("latin1")) };
  };
  const before = await convert("sans", false);
  console.log(`relevé — S4 sans polices : ${JSON.stringify(before.lines)}`);
  check(JSON.stringify(before.lines) !== JSON.stringify(expected), "S4 : sans ROOMBOARD_FONTS, au moins un paragraphe aux lignes différentes (sinon mesure non probante)");
  const after = await convert("avec", true);
  console.log(`relevé — S4 avec polices : ${JSON.stringify(after.lines)}`);
  check(JSON.stringify(after.lines) === JSON.stringify(expected), "S4 : avec ROOMBOARD_FONTS, lignes égales aux lignes prévues");
  check(after.carlito, "S4 : police du texte nommée Carlito dans le PDF");
}

/** Captures (--captures) : « avant » = polices.iwb dessiné par la construction sans polices livrées (police de repli). */
async function before(pw, distAvant) {
  const server = await serve({ headers: { "Content-Security-Policy": coqueCsp() }, dist: distAvant });
  const browser = await pw.chromium.launch({ args: ["--no-sandbox"] });
  try {
    const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 2, hasTouch: true });
    const external = [];
    await context.route("**/*", (route) => {
      const u = new URL(route.request().url());
      if (u.hostname === "127.0.0.1") return route.continue();
      external.push(u.href);
      return route.abort();
    });
    await context.addInitScript(spy);
    await context.clock.setFixedTime(FIXED);
    const page = await context.newPage();
    await foldOptions(page);
    await page.goto(`http://127.0.0.1:${server.address().port}/?fichiers=repli`);
    await page.waitForSelector("#stage");
    await frames(page);
    await dropFile(page, "#stage", "polices.iwb", iwbPolices(zipSync));
    await waitDrawn(page, CALIBRI.text);
    await waitDrawn(page, COMIC.text);
    await frames(page);
    await page.waitForTimeout(500);
    for (const f of [COMIC, CALIBRI]) {
      const last = (await drawn(page, f.text)).at(-1);
      console.log(`relevé — avant : ${f.family} dessinée en « ${last.font} » : ${last.width.toFixed(1)} px, faces chargées ${JSON.stringify(last.loaded)}`);
    }
    await mkdir(OUT, { recursive: true });
    await page.screenshot({ path: join(OUT, "avant-iwb.png") });
    if (external.length > 0) throw new Echec(`avant : requêtes hors de 127.0.0.1 : ${external.join(", ")}`);
  } finally {
    await browser.close();
    server.close();
  }
}

/** S1 (D27) : polices.pdf importé en mode modifiable. `o.avant` : construction de base, la ligne Calibri doit être
 *  coupée (sinon mesure non probante) ; sinon : ligne entière, largeurs à 2 %, message d'OG99, réouverture sans avis. */
async function pdfScenario(context, base, o) {
  const page = await context.newPage();
  const dialogs = [];
  const errors = [];
  page.on("dialog", (d) => {
    dialogs.push(d.message());
    return d.accept();
  });
  page.on("pageerror", (e) => errors.push(String(e)));
  const check = (cond, msg) => {
    if (!cond) throw new Echec(`${msg} ; avis : ${JSON.stringify(dialogs)} ; erreurs : ${errors.join(" | ")}`);
    console.log(`ok — ${msg}`);
  };
  const faces = Object.fromEntries(POLICES_LARGEURS.map((f) => [f.fichier, new Uint8Array(readFileSync(join(FONTS, f.fichier)))]));
  const bytes = await pdfPolicesLargeurs(WEB("pdf-lib"), faces);
  const em = (f) => {
    const t = ttfFace(faces[f.fichier]);
    return [...f.text].reduce((s, c) => s + t.advance(c.codePointAt(0)), 0) / t.unitsPerEm;
  };
  const cal = POLICES_LARGEURS.find((f) => f.family === "Calibri");
  /** Capture 2x, page remontée (molette 200) : la dernière ligne sort de sous la barre du bas, la première reste sous la palette. */
  const shot = async (name) => {
    await page.mouse.move(640, 450);
    await page.mouse.wheel(0, 200);
    await frames(page);
    await mkdir(OUT, { recursive: true });
    await page.screenshot({ path: join(OUT, name) });
  };
  await foldOptions(page);
  await watchToasts(page); // OH73 : l'avis de fin d'import d'un PDF s'affiche dans la bulle, plus dans une boîte
  await page.goto(base);
  await page.waitForSelector("#stage");
  await frames(page);
  const k = dialogs.length;
  const b = (await toastsSince(page)).length;
  await dropFile(page, "#stage", "polices.pdf", bytes, "application/pdf");
  await choosePdf(page, "editable");
  await page.waitForFunction((t) => window.__oh1.some((e) => e.scene && e.text.trim().length > 3 && t.includes(e.text.trim())), cal.text, { timeout: 30000 });
  // Faces livrées du PDF chargées AVANT la marque : elles arrivent une à une, et le redessin à l'arrivée de Caladea (D13)
  // peut encore couper la ligne Calibri si Carlito manque ; posée plus tôt, la marque comptait ce dessin (rejeu sous
  // charge 9). Carlito, Caladea et Comic Relief (avis d'OG99) sont exigés ; aucune autre face livrée ne doit être en cours
  // de chargement. `document.fonts.check` seul ne suffit pas : il est vrai tant que la face n'est pas dans l'ensemble.
  // Construction de base (`o.avant`) : pas de chargeur d'OH1, rien à attendre ; une ligne coupée y reste coupée.
  if (!o.avant) {
    const need = ["Carlito", "Caladea", "Comic Relief"];
    const shipped = [...need, "Liberation Sans", "Liberation Serif", "Liberation Mono"];
    await page
      .waitForFunction(([need, shipped]) => {
        const faces = [...document.fonts].map((f) => ({ family: f.family.replace(/"/g, ""), status: f.status }));
        const ready = (fam) => faces.some((f) => f.family === fam && f.status === "loaded") && document.fonts.check(`16px "${fam}"`);
        return need.every(ready) && faces.every((f) => !shipped.includes(f.family) || f.status !== "loading");
      }, [need, shipped], { timeout: 30000 })
      .catch(() => {
        throw new Echec(`S1 : faces livrées du PDF (${need.join(", ")}) non chargées en 30 s`);
      });
  }
  // Dernier état seul : entrées notées depuis la dernière attente, redessin forcé (molette aller-retour) après l'arrivée des faces.
  const n0 = await page.evaluate(() => window.__oh1.length);
  await page.waitForTimeout(3000); // D13 : faces livrées arrivées, onglet redessiné
  await page.mouse.move(640, 450);
  await page.mouse.wheel(0, 40);
  await page.mouse.wheel(0, -40);
  await frames(page);
  const entries = await page.evaluate((n) => window.__oh1.slice(n).filter((e) => e.scene), n0);
  if (entries.length === 0) throw new Echec("S1 : aucun dessin après la dernière attente (redessin forcé sans effet)");
  const ratio = (f) => {
    const last = entries.filter((e) => e.text === f.text).at(-1);
    if (last === undefined) return null;
    return last.width / Number(/(\d+(?:\.\d+)?)px/.exec(last.font)[1]) / em(f);
  };
  for (const f of POLICES_LARGEURS) console.log(`relevé — S1 ${o.avant ? "avant" : "après"} : ${f.family} : rapport ${ratio(f)?.toFixed(3) ?? "ligne coupée"}`);
  const avis = [...dialogs.slice(k), ...(await toastsSince(page, b))];
  console.log(`relevé — S1 ${o.avant ? "avant" : "après"} : avis ${JSON.stringify(avis)}`);
  const whole = entries.some((e) => e.text === cal.text);
  const pieces = [...new Set(entries.filter((e) => e.text !== cal.text && e.text.trim() !== "" && cal.text.includes(e.text.trim())).map((e) => e.text.trim()))];
  if (o.avant) {
    check(!whole && pieces.length >= 2, `S1 avant : ligne Calibri coupée en ${pieces.length} morceaux (sinon mesure non probante)`);
    if (o.captures) await shot("pdf-avant.png");
    await page.close();
    return;
  }
  check(avis.some((d) => d.includes(LINE.calibri)) && dialogs.length === k, `S1 : message d'OG99 « ${LINE.calibri} », en bulle, aucune boîte`);
  check(whole && pieces.length === 0, "S1 : ligne Calibri dessinée entière");
  for (const fam of ["Calibri", "Cambria", "Comic Sans MS"]) {
    const r = ratio(POLICES_LARGEURS.find((f) => f.family === fam));
    check(r !== null && r >= 0.98 && r <= 1.02, `S1 : ${fam} : largeur du PDF à 2 % près (${r?.toFixed(3)})`);
  }
  if (o.captures) await shot("pdf-apres.png");
  const saved = await download(page, () => page.keyboard.press("Control+s"), join(o.tmp, "polices-pdf.roomboard"));
  const n = await page.evaluate(() => window.__oh1.length);
  const k2 = dialogs.length;
  const b2 = (await toastsSince(page)).length;
  await dropFile(page, "#stage", "polices-pdf.roomboard", await readFile(saved));
  await page.waitForFunction(([t, n]) => window.__oh1.slice(n).some((e) => e.scene && e.text === t), [cal.text, n], { timeout: 30000 });
  await frames(page);
  const again = await page.evaluate(([t, n]) => window.__oh1.slice(n).filter((e) => e.scene && e.text === t).at(-1), [cal.text, n]);
  const w = await shippedWidth(page, again.font, again.text, "Carlito");
  check(dialogs.length === k2 && (await toastsSince(page, b2)).length === 0 && again.font.includes("Carlito") && Math.abs(again.width - w) < 0.5, "S1 : enregistré puis rouvert : Carlito, aucun avis");
  await page.close();
}

async function main() {
  console.log(`sha ${gitSha()}`);
  const office = process.argv.includes("--office");
  const captures = process.argv.includes("--captures");
  const ia = process.argv.indexOf("--avant");
  const distAvant = ia >= 0 && process.argv[ia + 1] ? resolve(process.argv[ia + 1]) : null;
  const pdfAt = process.argv.indexOf("--pdf-avant");
  const pdfAvant = pdfAt === -1 ? null : resolve(process.argv[pdfAt + 1] ?? "");
  if (pdfAvant !== null && !existsSync(join(pdfAvant, "index.html"))) {
    console.error(`${LABEL} : ÉCHEC — --pdf-avant attend un dist construit (scripts/essais/dist-avant.sh <dossier>)`);
    return 1;
  }
  if (captures && pdfAvant === null && (distAvant === null || !existsSync(join(distAvant, "index.html")))) {
    console.error(`${LABEL} : ÉCHEC — --captures exige --avant <dist> ou --pdf-avant <dist> (scripts/essais/dist-avant.sh <dossier>)`);
    return 1;
  }
  if (distAvant !== null && !existsSync(join(distAvant, "index.html"))) {
    console.error(`${LABEL} : ÉCHEC — --avant attend un dist construit (scripts/essais/dist-avant.sh <dossier>)`);
    return 1;
  }
  const iwbCaptures = captures && distAvant !== null;
  if (!existsSync(join(DIST, "index.html"))) {
    console.error(`${LABEL} : ÉCHEC — apps/web/dist absent : lancer d'abord pnpm --filter @roomboard/web build`);
    return 1;
  }
  if (!existsSync(join(DIST, "fonts", "carlito", "Carlito-Regular.ttf"))) {
    console.error(`${LABEL} : ÉCHEC — polices livrées absentes de apps/web/dist/fonts`);
    return 1;
  }
  const pw = await loadPlaywright();
  if (!pw) {
    console.error(`${LABEL} : outil absent — Playwright introuvable (npx -y playwright@1.65.1 --version, ou PLAYWRIGHT_MODULE=…)`);
    return 2;
  }
  const server = await serve({ headers: { "Content-Security-Policy": coqueCsp() } });
  const base = `http://127.0.0.1:${server.address().port}/?fichiers=repli`;
  const tmp = await mkdtemp(join(tmpdir(), "roomboard-oh1-"));
  let browser = null;
  try {
    try {
      browser = await pw.chromium.launch({ args: ["--no-sandbox"] });
    } catch (e) {
      console.error(`${LABEL} : outil absent — Chromium de Playwright : ${e instanceof Error ? e.message.split("\n")[0] : e}`);
      return 2;
    }
    const external = [];
    // S1 : un contexte neuf par scénario PDF (stockage vide : aucun panneau laissé ouvert par le scénario des tableaux blancs).
    const newContext = async () => {
      const c = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: captures ? 2 : 1, hasTouch: true, acceptDownloads: true });
      await c.route("**/*", (route) => {
        const u = new URL(route.request().url());
        if (u.hostname === "127.0.0.1") return route.continue();
        external.push(u.href);
        return route.abort();
      });
      await c.addInitScript(spy);
      await c.clock.setFixedTime(FIXED);
      return c;
    };
    const context = await newContext();
    const page = await scenario(context, base, {
      tmp,
      onToast: iwbCaptures
        ? async (p) => {
            await frames(p);
            await mkdir(OUT, { recursive: true });
            await p.screenshot({ path: join(OUT, "apres-iwb.png") });
            await p.locator('.rb-toast[data-tone="info"]').screenshot({ path: join(OUT, "bandeau.png") });
          }
        : undefined,
    });
    if (iwbCaptures) await before(pw, distAvant);
    if (office) await officeScenario(page, tmp);
    await pdfScenario(await newContext(), base, { tmp, captures });
    if (pdfAvant !== null) {
      const pdfServer = await serve({ dist: pdfAvant, headers: { "Content-Security-Policy": coqueCsp() } });
      try {
        await pdfScenario(await newContext(), `http://127.0.0.1:${pdfServer.address().port}/?fichiers=repli`, { tmp, captures, avant: true });
      } finally {
        pdfServer.close();
      }
    }
    if (external.length > 0) throw new Echec(`requêtes hors de 127.0.0.1 : ${external.join(", ")}`);
    console.log("ok — zéro requête hors de 127.0.0.1 pendant tout l'essai");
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
