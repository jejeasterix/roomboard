#!/usr/bin/env node
// Essai OJ38 au navigateur : un texte d'une ligne importé (ligne d'un Word, titre centré, titre aligné à droite d'un PDF) réécrit
// plus long garde une seule ligne, son alignement et son ancre (bord gauche, milieu, bord droit) ; il ne descend pas sur le
// paragraphe du dessous et reste dans la page. PDF fabriqué ici (fabriques/pdf.mjs, `pdfTitresAlignes`) ; application construite
// servie avec la CSP de la coque, Chromium headless, repli (`?fichiers=repli`), écran tactile. Code : 0 réussi, 1 échec, 2 outil absent.
// Options : --captures <nom> (captures 2x `<cible>-<nom>.png` dans docs/design/captures/texte-reecrit/ ; `avant` sur main, `apres`
// sur la branche) ; --pdf <fichier> --cibles <début1,début2,…> : un autre PDF (par exemple un Word converti par LibreOffice),
// mesuré sans paragraphe du dessous ; --constat : constat sans arrêt au premier écart (implicite avec `--captures avant`).
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";
import { attendreNouvelOnglet, gainDImport, clickItem, coqueCsp, DIST, dropFile, Echec, foldOptions, frames, gitSha, item, loadPlaywright, pageTo, ROOT, serve, stageMouse, TAB, VIEWPORT } from "./commun.mjs";
import { pdfTitresAlignes, TITRES_ALIGNES } from "./fabriques/pdf.mjs";

const LABEL = "OJ38 texte réécrit";
const lib = createRequire(join(ROOT, "apps", "web", "package.json"))("pdf-lib");
const CLI = join(ROOT, "apps", "cli", "dist", "roomboard.mjs");
const CAPTURES = join(ROOT, "docs", "design", "captures", "texte-reecrit");
const DIALOG = '[data-panel="pdf-import"]';
const ADDED = " et sa suite réécrite";
const args = process.argv.slice(2);
const opt = (name) => {
  const at = args.indexOf(name);
  return at >= 0 ? (args[at + 1] ?? null) : null;
};
const constat = args.includes("--constat") || opt("--captures") === "avant";
const shotName = opt("--captures") === null ? null : opt("--captures");
const ownPdf = opt("--pdf") === null ? null : resolve(opt("--pdf"));
const ownTargets = (opt("--cibles") ?? "").split(",").filter((s) => s !== "");

/** Cibles : nom de capture, début du texte, début du paragraphe du dessous (absent : aucun), ancre attendue. */
const TARGETS =
  ownPdf !== null
    ? ownTargets.map((start, i) => ({ name: `cible${i + 1}`, start, below: null, anchor: null }))
    : [
        { name: "centre", start: TITRES_ALIGNES.centre.text, below: TITRES_ALIGNES.centre.below, anchor: "center" },
        { name: "droite", start: TITRES_ALIGNES.droite.text, below: TITRES_ALIGNES.droite.below, anchor: "right" },
        { name: "ligne", start: TITRES_ALIGNES.ligne.text, below: TITRES_ALIGNES.ligne.below, anchor: "left" },
      ];

async function scenario(page, url, tmp) {
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("dialog", (d) => d.accept());
  // `--captures avant` (sur main) : constat sans arrêt, toutes les captures prises, échec rendu à la fin.
  const missed = [];
  const check = (cond, msg) => {
    if (!cond && constat) {
      missed.push(msg);
      console.log(`ÉCART — ${msg}`);
      return;
    }
    if (!cond) throw new Echec(msg);
    console.log(`ok — ${msg}`);
  };
  const shot = async (name) => {
    if (shotName === null) return;
    mkdirSync(CAPTURES, { recursive: true });
    const path = join(CAPTURES, `${name}-${shotName}.png`);
    await frames(page);
    await page.screenshot({ path });
    console.log(`capture : ${path}`);
  };
  const attr = (name) => page.getAttribute("#stage", name);
  const waitTabs = (n) =>
    page.waitForFunction((n) => document.querySelectorAll('[role="tab"][data-tab]').length === n, n, { timeout: 60000 }).catch(async () => {
      throw new Echec(`onglets attendus ${n}, lus ${await page.locator(TAB).count()}`);
    });
  const mouse = stageMouse(page);
  const toStage = async (x, y) => {
    const [zoom, tx, ty] = ((await attr("data-camera")) ?? "").split(",").map(Number);
    return [x * zoom + tx, y * zoom + ty];
  };
  const download = async (name) => {
    const dl = page.waitForEvent("download");
    await page.keyboard.press("Control+s");
    const file = join(tmp, name);
    await (await dl).saveAs(file);
    return file;
  };
  const state = (file) => {
    const r = spawnSync("node", [CLI, "state", file], { encoding: "utf8", maxBuffer: 1 << 28 });
    if (r.status !== 0) throw new Echec(`state ${file} : code ${r.status} ; ${r.stderr}`);
    return JSON.parse(r.stdout.split("\n")[0]);
  };
  /** Page 1 enregistrée : pour chaque cible, sa boîte (monde), son alignement et le haut du paragraphe du dessous. */
  const layout = async (name) => {
    const st = state(await download(name));
    const els = st.pages[0].elements.filter((e) => e.kind === "text");
    const out = new Map();
    for (const t of TARGETS) {
      const e = els.find((x) => String(x.text.content).startsWith(t.start));
      if (e === undefined) throw new Echec(`« ${t.start} » absent de la page 1 (${els.map((x) => String(x.text.content).slice(0, 20)).join(" | ")})`);
      const under = t.below === null ? undefined : els.find((x) => String(x.text.content).startsWith(t.below));
      out.set(t.name, { content: String(e.text.content), x: e.transform[4], y: e.transform[5], w: e.text.boxWidth, h: e.text.boxHeight, align: e.look?.textAlign ?? "left", belowTop: under === undefined ? null : under.transform[5], pageW: st.pages[0].page.width });
    }
    return out;
  };

  await foldOptions(page);
  await page.goto(url);
  await page.waitForSelector("#stage");
  await frames(page);
  const n0 = (await page.locator(TAB).count()) - 1 + (await gainDImport(page));
  await dropFile(page, "#stage", ownPdf === null ? "titres.pdf" : basename(ownPdf), ownPdf === null ? await pdfTitresAlignes(lib) : readFileSync(ownPdf), "application/pdf");
  await page.waitForSelector(DIALOG, { state: "visible", timeout: 30000 });
  await page.tap(`${DIALOG} [data-pdf-action="import"]`);
  await page.waitForSelector(DIALOG, { state: "detached", timeout: 30000 });
  await waitTabs(n0 + 1);
  await attendreNouvelOnglet(page);
  await pageTo(page, 1);
  await clickItem(page, "fit-page").catch(() => undefined);
  await frames(page);
  const before = await layout("avant.roomboard");
  await shot("page");

  for (const t of TARGETS) {
    const b = before.get(t.name);
    console.log(`— ${t.name} : « ${b.content} » ${b.w.toFixed(1)} × ${b.h.toFixed(1)} à ${b.x.toFixed(1)}, alignement ${b.align}`);
    await page.click(item("text"));
    const [sx, sy] = await toStage(b.x + b.w / 2, b.y + b.h / 2);
    await mouse.click(sx, sy);
    await page.waitForSelector("#texte-edition", { state: "visible", timeout: 5000 });
    const z0 = await page.$eval("#texte-edition", (z) => z.getBoundingClientRect().height);
    await page.keyboard.press("Control+End");
    await page.keyboard.type(ADDED);
    await frames(page);
    await shot(`${t.name}-frappe`);
    const z1 = await page.$eval("#texte-edition", (z) => z.getBoundingClientRect().height);
    check(Math.abs(z1 - z0) < 1, `${t.name} : pendant la frappe, la zone reste sur une ligne (${z0.toFixed(1)} → ${z1.toFixed(1)} px de haut)`);
    await page.keyboard.press("Escape");
    await frames(page);
    await page.click(item("select"));
    await page.keyboard.press("Escape");
    await shot(t.name);
  }

  const after = await layout("apres.roomboard");
  for (const t of TARGETS) {
    const b = before.get(t.name);
    const a = after.get(t.name);
    check(a.content === b.content + ADDED, `${t.name} : texte réécrit (« ${a.content} »)`);
    check(Math.abs(a.h - b.h) < 0.5 && a.w > b.w, `${t.name} : une seule ligne, boîte élargie ${b.w.toFixed(1)} → ${a.w.toFixed(1)}, hauteur gardée ${a.h.toFixed(1)}`);
    check(a.align === b.align, `${t.name} : alignement gardé (${b.align} → ${a.align})`);
    check(a.x >= -0.5 && a.x + a.w <= a.pageW + 0.5, `${t.name} : dans la page (${a.x.toFixed(1)} → ${(a.x + a.w).toFixed(1)} sur ${a.pageW})`);
    if (a.belowTop !== null) check(a.y + a.h <= a.belowTop + 0.5, `${t.name} : ne chevauche pas le paragraphe du dessous (bas ${(a.y + a.h).toFixed(1)}, dessous ${a.belowTop.toFixed(1)})`);
    if (t.anchor !== null) {
      const [was, now] = t.anchor === "left" ? [b.x, a.x] : t.anchor === "right" ? [b.x + b.w, a.x + a.w] : [b.x + b.w / 2, a.x + a.w / 2];
      check(Math.abs(was - now) < 1, `${t.name} : ancre ${t.anchor} gardée (${was.toFixed(1)} → ${now.toFixed(1)})`);
    }
  }
  check(errors.length === 0, `aucune erreur dans la page${errors.length ? ` (${errors.join(" | ")})` : ""}`);
  if (missed.length > 0) throw new Echec(`${missed.length} écart(s) : ${missed.join(" ; ")}`);
}

async function main() {
  console.log(`sha ${gitSha()}`);
  if (!existsSync(join(DIST, "index.html")) || !existsSync(CLI)) {
    console.error(`${LABEL} : ÉCHEC — apps/web/dist ou apps/cli/dist absent : lancer d'abord scripts/verifier.sh`);
    return 1;
  }
  const pw = await loadPlaywright();
  if (!pw) {
    console.error(`${LABEL} : outil absent — Playwright introuvable (npx -y playwright@1.65.1 --version, ou PLAYWRIGHT_MODULE=…)`);
    return 2;
  }
  const server = await serve({ headers: { "Content-Security-Policy": coqueCsp() } });
  const tmp = await mkdtemp(join(tmpdir(), "roomboard-oj38-"));
  let browser = null;
  try {
    try {
      browser = await pw.chromium.launch({ args: ["--no-sandbox"] });
    } catch (e) {
      console.error(`${LABEL} : outil absent — Chromium de Playwright : ${e instanceof Error ? e.message.split("\n")[0] : e}`);
      return 2;
    }
    const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: shotName === null ? 1 : 2, hasTouch: true, acceptDownloads: true });
    const external = [];
    await context.route("**/*", (route) => {
      const u = new URL(route.request().url());
      if (u.hostname === "127.0.0.1") return route.continue();
      external.push(u.href);
      return route.abort();
    });
    await scenario(await context.newPage(), `http://127.0.0.1:${server.address().port}/?fichiers=repli`, tmp);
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
