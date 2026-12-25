#!/usr/bin/env node
// Essai OH68 au navigateur (S1, S2 et S4 du plan oh68-pdf-degrades) : un PDF à dégradés, détourages et fond dégradé est
// importé en « Pouvoir modifier le texte et les images » ; la page à fond dégradé a son fond en image (rien ne se
// sélectionne dans le fond) et un titre modifiable ; une forme à dégradé est déplacée puis agrandie (le dégradé suit, rendu
// vérifié par ses pixels) ; une image détourée est redimensionnée (le détourage est appliqué aux pixels : coin transparent,
// centre intact) ; enregistrement puis réouverture identiques ; export PDF relu par pdf.js (motif de dégradé présent).
// PDF fabriqués ici (fabriques/pdf.mjs, fabriques/oh68-chrome.mjs), application construite servie avec la CSP de la coque,
// Chromium headless, repli (`?fichiers=repli`), écran tactile. Code : 0 réussi, 1 échec, 2 outil absent.
// Option : --captures (captures 2x dans docs/design/captures/imports-pdf-degrades/, jamais par verifier.sh).
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { attendreNouvelOnglet, gainDImport, choosePdf, clickItem, coqueCsp, DIST, dropFile, Echec, foldOptions, frames, item, loadPlaywright, pageTo, pdfMeasures, ROOT, serve, solidPng, stageMouse, TAB, VIEWPORT } from "./commun.mjs";
import { DEGRADES, pdfDegrades, readLibs } from "./fabriques/pdf.mjs";

const LABEL = "OH68 PDF dégradés";
const web = createRequire(join(ROOT, "apps", "web", "package.json"));
const lib = web("pdf-lib");
const CLI = join(ROOT, "apps", "cli", "dist", "roomboard.mjs");
const CAPTURES = join(ROOT, "docs", "design", "captures", "imports-pdf-degrades");
const S = 1920 / DEGRADES.w;
const ORANGE = [200, 80, 40];
const args = process.argv.slice(2);
const opts = { captures: args.includes("--captures") };

/** Une page à fond dégradé pleine page (motif axial sous un titre), fabriquée par pdf-lib. */
async function pdfFondPleinePage() {
  const { PDFDocument, PDFName, PDFOperator, PDFNumber, StandardFonts } = lib;
  const d = await PDFDocument.create();
  const font = await d.embedFont(StandardFonts.Helvetica);
  const op = (name, ...a) => PDFOperator.of(name, a.map((v) => (typeof v === "number" ? PDFNumber.of(v) : v)));
  const p = d.addPage([612, 792]);
  const fn = d.context.obj({ FunctionType: 2, Domain: [0, 1], C0: [0.12, 0.22, 0.39], C1: [0.62, 0.76, 0.9], N: 1 });
  const axial = d.context.register(d.context.obj({ ShadingType: 2, ColorSpace: "DeviceRGB", Coords: [0, 0, 0, 792], Function: fn, Extend: [true, true] }));
  p.node.Resources().set(PDFName.of("Pattern"), d.context.obj({ P1: d.context.register(d.context.obj({ Type: "Pattern", PatternType: 2, Shading: axial })) }));
  p.pushOperators(op("q"), op("cs", PDFName.of("Pattern")), op("scn", PDFName.of("P1")), op("re", 0, 0, 612, 792), op("f"), op("Q"));
  p.drawText("Titre sur fond", { x: 40, y: 720, size: 36, font });
  return d.save();
}

async function scenario(page, url, { tmp, report }) {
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
  const waitPoses = (n) =>
    page.waitForFunction((n) => performance.getEntriesByType("measure").filter((m) => /^pdf-pose p\d+$/.test(m.name)).length >= n, n, { timeout: 60000 }).catch(() => {
      throw new Echec(`poses attendues ${n}`);
    });
  const shot = async (name) => {
    if (!opts.captures) return;
    mkdirSync(CAPTURES, { recursive: true });
    await frames(page);
    await page.screenshot({ path: join(CAPTURES, name) });
    console.log(`capture : ${join(CAPTURES, name)}`);
  };
  const mouse = stageMouse(page);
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
  const download = async (press, name) => {
    const dl = page.waitForEvent("download");
    await press();
    const file = join(tmp, name);
    await (await dl).saveAs(file);
    return file;
  };
  const state = (file) => {
    const r = spawnSync("node", [CLI, "state", file], { encoding: "utf8" });
    if (r.status !== 0) throw new Echec(`state ${file} : code ${r.status} ; ${r.stderr}`);
    return JSON.parse(r.stdout.split("\n")[0]);
  };
  const save = async (name) => state(await download(() => page.keyboard.press("Control+s"), name));
  /** Couleur [r, g, b] (moyenne de 3 × 3 pixels) du canvas de scène au point monde (x, y). */
  const colorAt = async (x, y) => {
    const [sx, sy] = await toStage(x, y);
    return page.$eval(
      "#scene",
      (c, [sx, sy]) => {
        const k = c.width / c.clientWidth;
        const d = c.getContext("2d").getImageData(Math.round(sx * k) - 1, Math.round(sy * k) - 1, 3, 3).data;
        const m = [0, 0, 0];
        for (let i = 0; i < d.length; i += 4) for (let j = 0; j < 3; j++) m[j] += d[i + j] / 9;
        return m.map(Math.round);
      },
      [sx, sy],
    );
  };
  const near = (c, rgb, tol) => c.every((v, i) => Math.abs(v - rgb[i]) <= tol);
  const white = (c) => c.every((v) => v >= 235);
  const bounds = async () => ((await attr("data-bounds")) ?? "").split(",").map(Number);
  const editorText = () => page.$eval("#texte-edition", (z) => ("value" in z ? z.value : z.textContent) ?? "");
  const rewrite = async (x, y) => {
    await page.click(item("text"));
    const [sx, sy] = await toStage(x, y);
    await mouse.click(sx, sy);
    await page.waitForSelector("#texte-edition", { state: "visible", timeout: 5000 });
    const before = await editorText();
    await page.keyboard.press("Control+End");
    await page.keyboard.type(" MODIFIE");
    await page.keyboard.press("Escape");
    await frames(page);
    await page.click(item("select"));
    return before;
  };
  /** Clic au point monde puis glisser de (dx, dy) pixels écran en 20 pas. */
  const dragFrom = async (sx, sy, dx, dy) => {
    await mouse.move(sx, sy);
    await mouse.down();
    await mouse.move(sx + dx, sy + dy, { steps: 20 });
    await mouse.up();
    await frames(page);
  };
  const importPdf = async (name, bytes, poses) => {
    const n = (await tabs()) - 1 + (await gainDImport(page));
    await dropFile(page, "#stage", name, bytes, "application/pdf");
    await choosePdf(page, "editable");
    await waitTabs(n + 1);
    await attendreNouvelOnglet(page);
    await waitPoses(poses);
    await fit();
  };
  /** Recule (Ctrl + molette) jusqu'à voir le point monde d'ordonnée `maxY` : la page est plus haute que la scène. */
  const reveal = async (maxY) => {
    for (let i = 0; i < 6; i++) {
      const c = await camera();
      if (c.ty + maxY * c.zoom < 850) break;
      await mouse.move(600, 450);
      await page.keyboard.down("Control");
      await mouse.wheel(0, 200);
      await page.keyboard.up("Control");
      await page.waitForTimeout(700);
      await frames(page);
    }
  };
  const pageEls = (st, i) => st.pages[i].elements;
  const plein = (e) => (e.kind === "image" ? e.image.w * e.transform[0] >= 1700 : e.kind === "shape" && typeof e.shape.w === "number" && e.shape.w * e.transform[0] >= 1700 && e.shape.h * e.transform[3] >= 3000);
  const imageBox = (e) => ({ x0: e.transform[4], y0: e.transform[5], w: e.image.w * e.transform[0], h: e.image.h * e.transform[3] });

  await page.addInitScript(() => {
    performance.setResourceTimingBufferSize?.(1000);
  });
  await foldOptions(page);
  await page.goto(url);
  await page.waitForSelector("#stage");
  await frames(page);

  // ---- S1 : page à fond dégradé : fond en image, rien à sélectionner dans le fond, titre réécrit ----
  const fonds = [["pleine-page", await pdfFondPleinePage()]];
  const chromeDir = join(tmp, "chrome");
  const ch = spawnSync("node", [join(ROOT, "scripts", "essais", "fabriques", "oh68-chrome.mjs"), chromeDir], { encoding: "utf8" });
  if (ch.status === 0 && existsSync(join(chromeDir, "diapo-fond-degrade.pdf"))) fonds.push(["Chromium", await readFile(join(chromeDir, "diapo-fond-degrade.pdf"))]);
  else console.log("S1 Chromium sauté (Playwright ne peut pas imprimer)");
  for (const [nom, bytes] of fonds) {
    await importPdf(`fond-${nom}.pdf`, bytes, 1);
    await page.click(item("select"));
    const [cx, cy] = await toStage(306 * S, 396 * S);
    await mouse.click(cx, cy);
    await frames(page);
    check((await attr("data-selection")) === "0", `S1 (${nom}) : un clic dans le fond ne sélectionne rien (data-selection="${await attr("data-selection")}")`);
    const before = await rewrite(100 * S, 54 * S);
    check(/^(Titre sur fond|Dégradés)/.test(before), `S1 (${nom}) : le titre s'ouvre et se réécrit (« ${before} »)`);
    const st = await save(`fond-${nom}.roomboard`);
    check(st.pages[0].page.backdrop !== null && st.pages[0].page.backdrop !== undefined, `S1 (${nom}) : le fond est une image de la page (backdrop présent)`);
    check(!pageEls(st, 0).some(plein), `S1 (${nom}) : aucun élément pleine page (${pageEls(st, 0).length} éléments)`);
    check(pageEls(st, 0).some((e) => e.kind === "text" && String(e.text.content).includes("MODIFIE")), `S1 (${nom}) : enregistré : le titre garde « MODIFIE »`);
    if (nom === "Chromium") await shot("diapo-fond-degrade-lo.png");
  }

  // ---- S2 : formes à dégradé (p1) : déplacer, agrandir, enregistrer, rouvrir, exporter ----
  await page.evaluate(() => performance.clearMeasures());
  await importPdf("degrades.pdf", await pdfDegrades(lib, solidPng(64, 64, ORANGE)), 4);
  await waitAttr("data-page", "1/4");
  report.mesures = await pdfMeasures(page);
  await reveal(2000);
  const s0 = await save("degrades-0.roomboard");
  const rect0 = pageEls(s0, 0).find((e) => e.kind === "shape" && e.shape.shape === "rect");
  const disc0 = pageEls(s0, 0).find((e) => e.kind === "shape" && e.shape.shape === "ellipse");
  check(rect0?.shape.gradient?.[0] === "linear" && disc0?.shape.gradient?.[0] === "radial", `S2 : p1 : un rectangle « linear » et une ellipse « radial » (${rect0?.shape.gradient?.[0]}, ${disc0?.shape.gradient?.[0]})`);
  const rw = rect0.shape.w;
  const rh = rect0.shape.h;
  const rx = rect0.transform[4];
  const ry = rect0.transform[5];
  const rectColors = async (x0, y0, w, h, nom) => {
    const l = await colorAt(x0 + w * 0.1, y0 + h / 2);
    const r = await colorAt(x0 + w * 0.9, y0 + h / 2);
    check(l[0] > l[2] + 100 && r[2] > r[0] + 100, `S2 : rendu du dégradé ${nom} : rouge à gauche (${l}), bleu à droite (${r})`);
  };
  await rectColors(rx, ry, rw, rh, "avant");
  const dc = await colorAt(disc0.transform[4] + disc0.shape.w / 2, disc0.transform[5] + disc0.shape.h / 2);
  const de = await colorAt(disc0.transform[4] + disc0.shape.w * 0.5, disc0.transform[5] + disc0.shape.h * 0.92);
  check(white(dc.map((v) => v + 15)) && de[1] > de[0] + 40, `S2 : ellipse radiale : centre clair (${dc}), bord vert (${de})`);
  await shot("formes-degrades-chrome.png");
  // déplacer de 200 px
  await page.click(item("select"));
  const cam = await camera();
  const [mx, my] = await toStage(rx + rw / 2, ry + rh / 2);
  await mouse.click(mx, my);
  await frames(page);
  check((await attr("data-selection")) === "1", 'S2 : le rectangle se sélectionne seul (data-selection="1")');
  await dragFrom(mx, my, 200, 0);
  const s1 = await save("degrades-1.roomboard");
  const rect1 = pageEls(s1, 0).find((e) => e.kind === "shape" && e.shape.shape === "rect");
  const moved = rect1.transform[4] - rx;
  check(Math.abs(moved - 200 / cam.zoom) < 2 && JSON.stringify(rect1.shape.gradient) === JSON.stringify(rect0.shape.gradient), `S2 : déplacé de ${moved.toFixed(1)} pour ${(200 / cam.zoom).toFixed(1)} attendus, dégradé inchangé`);
  await page.keyboard.press("Escape");
  await rectColors(rect1.transform[4], rect1.transform[5], rw, rh, "après le déplacement");
  await shot("forme-deplacee.png");
  // agrandir par la poignée d'angle (sud-est)
  await mouse.click(...(await toStage(rect1.transform[4] + rw / 2, rect1.transform[5] + rh / 2)));
  await frames(page);
  const [bx0, by0, bx1, by1] = await bounds();
  const [hx, hy] = await toStage(bx1, by1);
  await dragFrom(hx, hy, (bx1 - bx0) * cam.zoom, (by1 - by0) * cam.zoom);
  await page.keyboard.press("Escape");
  const s2 = await save("degrades-2.roomboard");
  const rect2 = pageEls(s2, 0).find((e) => e.kind === "shape" && e.shape.shape === "rect");
  const w2 = rect2.shape.w * rect2.transform[0];
  check(Math.abs(w2 / rw - 2) < 0.15 && JSON.stringify(rect2.shape.gradient) === JSON.stringify(rect0.shape.gradient), `S2 : poignée d'angle tirée : largeur ×${(w2 / rw).toFixed(2)} (≈ 2), dégradé identique`);
  await rectColors(rect2.transform[4], rect2.transform[5], w2, rect2.shape.h * rect2.transform[3], "agrandi (il s'étire)");
  // enregistrer puis rouvrir : dégradés identiques
  const file2 = join(tmp, "degrades-2.roomboard");
  const n1 = (await tabs()) - 1 + (await gainDImport(page));
  await dropFile(page, "#stage", "degrades-2.roomboard", await readFile(file2), "application/x-roomboard");
  await waitTabs(n1 + 1);
  await attendreNouvelOnglet(page);
  await waitAttr("data-page", "1/4");
  const again = await save("degrades-rouvert.roomboard");
  const rectR = pageEls(again, 0).find((e) => e.kind === "shape" && e.shape.shape === "rect");
  const discR = pageEls(again, 0).find((e) => e.kind === "shape" && e.shape.shape === "ellipse");
  check(JSON.stringify(rectR.shape.gradient) === JSON.stringify(rect2.shape.gradient) && JSON.stringify(discR.shape.gradient) === JSON.stringify(disc0.shape.gradient), "S2 : rouvert : les deux dégradés sont identiques");
  // export PDF relu par pdf.js
  const exported = await download(() => clickItem(page, "export-pdf"), "export.pdf");
  const libs = await readLibs(web);
  const task = libs.pdfjs.getDocument({ data: new Uint8Array(await readFile(exported)), isEvalSupported: false, verbosity: 0, ...(libs.standardFontDataUrl === undefined ? {} : { standardFontDataUrl: libs.standardFontDataUrl }) });
  const doc = await task.promise;
  const { OPS } = libs.pdfjs;
  const list = await (await doc.getPage(1)).getOperatorList();
  const shading = list.fnArray.filter((f, i) => f === OPS.shadingFill || (f === OPS.setFillColorN && ["RadialAxial", "Mesh", "Shading"].includes(Array.isArray(list.argsArray[i]?.[0]) ? list.argsArray[i][0][0] : list.argsArray[i]?.[0]))).length;
  const genres = [...new Set(list.fnArray.map((f) => Object.keys(OPS).find((k) => OPS[k] === f)))].join(" ");
  await task.destroy();
  check(shading >= 1, `S2 : export PDF relu par pdf.js : ${shading} motif(s) de dégradé (shading) en page 1 (${genres})`);

  // ---- S4 : images détourées (p3 cercle, p4 trou) : pixels, redimensionnement, réouverture ----
  const checkClip = async (st, pageIdx, i, nom, kind) => {
    const e = pageEls(st, pageIdx).find((x) => x.kind === "image");
    const b = imageBox(e);
    const corner = await colorAt(b.x0 + b.w * (kind === "cercle" ? 0.08 : 0.15), b.y0 + b.h * (kind === "cercle" ? 0.08 : 0.15));
    const centre = await colorAt(b.x0 + b.w / 2, b.y0 + b.h / 2);
    if (kind === "cercle") check(white(corner) && near(centre, ORANGE, 30), `S4 : ${nom} : coin transparent (${corner}), centre intact (${centre})`);
    else check(near(corner, ORANGE, 30) && white(centre), `S4 : ${nom} : coin gardé (${corner}), trou vide au centre (${centre})`);
    return e;
  };
  for (const [idx, kind, nom, cap] of [[2, "cercle", "p3 image en cercle", "image-cercle.png"], [3, "trou", "p4 logo à trou", "logo-trou.png"]]) {
    await pageTo(page, idx + 1);
    await fit();
    await reveal(1700);
    await page.keyboard.press("Escape");
    const st = await save(`degrades-s4-${idx}.roomboard`);
    const e0 = await checkClip(st, idx, idx, nom, kind);
    await shot(cap);
    // redimensionner par la poignée d'angle
    const b0 = imageBox(e0);
    await page.click(item("select"));
    const c = await camera();
    await mouse.click(...(await toStage(b0.x0 + b0.w * 0.5, b0.y0 + b0.h * 0.1)));
    await frames(page);
    check((await attr("data-selection")) === "1", `S4 : ${nom} : l'image se sélectionne`);
    const [x0, y0, x1, y1] = await bounds();
    const [hx2, hy2] = await toStage(x1, y1);
    await dragFrom(hx2, hy2, (x1 - x0) * c.zoom * 0.4, (y1 - y0) * c.zoom * 0.4);
    await page.keyboard.press("Escape");
    const st2 = await save(`degrades-s4b-${idx}.roomboard`);
    const e1 = await checkClip(st2, idx, idx, `${nom} redimensionnée`, kind);
    check(e1.transform[0] > e0.transform[0] * 1.2, `S4 : ${nom} : agrandie (échelle ${e0.transform[0].toFixed(2)} → ${e1.transform[0].toFixed(2)})`);
    check(e1.image.asset === e0.image.asset, `S4 : ${nom} : mêmes pixels détourés (même ressource)`);
  }
  // réouverture du fichier enregistré : image détourée identique
  const fileS4 = join(tmp, "degrades-s4b-3.roomboard");
  const n2 = (await tabs()) - 1 + (await gainDImport(page));
  await dropFile(page, "#stage", "degrades-s4.roomboard", await readFile(fileS4), "application/x-roomboard");
  await waitTabs(n2 + 1);
  await attendreNouvelOnglet(page);
  await waitAttr("data-page", "1/4");
  await pageTo(page, 4);
  await fit();
  await reveal(1700);
  await page.keyboard.press("Escape");
  const reo = await save("degrades-s4-rouvert.roomboard");
  await checkClip(reo, 3, 3, "p4 rouvert", "trou");
  check(errors.length === 0, `aucune erreur dans la page${errors.length > 0 ? ` : ${errors.join(" | ")}` : ""}`);
}

async function main() {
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
  const tmp = await mkdtemp(join(tmpdir(), "roomboard-oh68-"));
  const report = {};
  let browser = null;
  try {
    try {
      browser = await pw.chromium.launch({ args: ["--no-sandbox"] });
    } catch (e) {
      console.error(`${LABEL} : outil absent — Chromium de Playwright : ${e instanceof Error ? e.message.split("\n")[0] : e}`);
      return 2;
    }
    const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: opts.captures ? 2 : 1, hasTouch: true, acceptDownloads: true });
    const external = [];
    await context.route("**/*", (route) => {
      const u = new URL(route.request().url());
      if (u.hostname === "127.0.0.1") return route.continue();
      external.push(u.href);
      return route.abort();
    });
    const page = await context.newPage();
    await scenario(page, `http://127.0.0.1:${port}/?fichiers=repli`, { tmp, report });
    if (external.length > 0) throw new Echec(`requêtes hors de 127.0.0.1 : ${external.join(", ")}`);
    console.log(`mesures ${JSON.stringify(report.mesures)}`);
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
