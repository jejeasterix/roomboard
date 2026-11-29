#!/usr/bin/env node
// Essai OG73 « Outils de la grille en classe » au navigateur (cadrage D37 à D39, S1, S2) : le Pot colorie des cases de la
// grille du Créateur (carreaux, isométrique, points), au doigt (événements tactiles du protocole : touchStart, touchMove,
// touchEnd) puis au clavier (Tab jusqu'au bouton Pot, Entrée, flèches, Espace), SANS `blur()` (D39). Application construite
// (apps/web/dist) servie en local avec la CSP de la coque, Chromium headless, mode repli. Joué deux fois : desktop 1 280 × 900,
// iPad portrait 820 × 1 180.
// Structure par scénarios : `scenario` ouvre une page par grille et appelle `s1(ctx)`, `s2(ctx)` ; les lots suivants ajoutent
// `s3`, `s4`, `s5` (une ligne `ok — … S<n>` par scénario). S5 : le Repère (OG73 L4), captures dans grille-repere/. `ctx = { page, cdp, tag, tmp, node, pitch, key, lire, check, shot, … }`.
// Les anneaux d'un ensemble de cases ne sont pas dans `roomboard state` : on lit la boîte de l'ensemble (`fill.w`, `fill.h`,
// transform) et la couleur du pixel au centre des cases ; les anneaux eux-mêmes sont couverts par engine/cell-sets.test.ts.
// Lancé par scripts/verifier.sh --e2e, sans option de capture.
// Usage : node scripts/essais/grille-classe-navigateur.mjs [--captures]
//   --captures : captures 2x dans docs/design/captures/grille-outils-de-classe/ (desktop et ipad-820).
// Code de sortie : 0 réussi, 1 échec, 2 outil absent.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { clashes, clickItem, coqueCsp, DIST, Echec, frames, gitSha, gridFine, islandBoxes, item, loadPlaywright, ROOT, serve, stageBox } from "./commun.mjs";
import { attr, BIN, choose, newPage, pixelAt, saved, tapAt, touchDrag, touchHoldDrag, useTool, waitAttr } from "./gestes.mjs";

const LABEL = "grille classe (OG73)";
const OUT = join(ROOT, "docs", "design", "captures", "grille-outils-de-classe");
const SIZES = [
  ["desktop", { width: 1280, height: 900 }],
  ["ipad-820", { width: 820, height: 1180 }],
];
const SPACING = 80;
const RED = "#dc2626";
const TRIANGLE_H = SPACING * (Math.sqrt(3) / 2);

const captures = process.argv.slice(2).includes("--captures");

const check = (cond, msg) => {
  if (!cond) throw new Echec(msg);
  console.log(`ok — ${msg}`);
};
const lire = (k, v) => console.log(`Lire : ${k}=${v}`);
const near = (a, b, tol = 3) => Math.abs(a - b) <= tol;

/** Ensembles de cases du fichier relu : `fill` marqués `cells`, avec leur boîte (monde). */
const sets = (els) => els.filter((e) => e.kind === "fill" && e.fill?.cells === true);
const box = (e) => (e === undefined ? "absent" : `${e.fill.w}x${e.fill.h}@${e.transform[4]},${e.transform[5]}`);
/** Fond de la page 0 d'un fichier enregistré. */
function pageBackground(file) {
  const r = spawnSync("node", [BIN, "state", file], { encoding: "utf8" });
  if (r.status !== 0) throw new Echec(`roomboard state : code ${r.status} ${r.stderr}`);
  return JSON.parse(r.stdout.split("\n").find((l) => l !== "")).pages[0].page.background;
}

/** Nœud (i, j) de la grille en px de la scène, d'après `#stage[data-camera]` (zoom, tx, ty) : monde = nœud × pas. */
async function grid(page) {
  const [zoom, tx, ty] = (await attr(page, "data-camera")).split(",").map(Number);
  const pitch = zoom * SPACING;
  const node = ([i, j]) => [Math.round(tx + i * pitch), Math.round(ty + j * pitch)];
  return { pitch, node };
}

/** Doigt posé en `pts[0]`, glissé de point en point (touchMove interpolés), puis levé. */
async function glide(page, cdp, pts, steps = 6) {
  const b = await stageBox(page);
  const at = ([x, y]) => ({ x: Math.round(b.x + x), y: Math.round(b.y + y) });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [at(pts[0])] });
  for (let k = 1; k < pts.length; k++) {
    for (let s = 1; s <= steps; s++) {
      const p = [pts[k - 1][0] + ((pts[k][0] - pts[k - 1][0]) * s) / steps, pts[k - 1][1] + ((pts[k][1] - pts[k - 1][1]) * s) / steps];
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [at(p)] });
    }
  }
  await frames(page);
  await page.waitForTimeout(150);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await page.waitForTimeout(400); // un tap qui suit tout de suite un contact du protocole est perdu
  await frames(page);
}
const tapStage = async (page, [x, y]) => {
  const b = await stageBox(page);
  await tapAt(page, b.x + x, b.y + y);
  await page.waitForTimeout(350);
};
const tapButton = async (page, sel) => {
  const b = await page.locator(sel).first().boundingBox();
  if (!b) throw new Echec(`absent : ${sel}`);
  await tapAt(page, b.x + b.width / 2, b.y + b.height / 2);
  await page.waitForTimeout(350);
};
/** Clavier, comme un utilisateur : Tab jusqu'au bouton `data-item` voulu (60 essais au plus). Rend le nombre de Tab. */
async function tabTo(page, id) {
  for (let n = 1; n <= 60; n++) {
    await page.keyboard.press("Tab");
    if ((await page.evaluate(() => document.activeElement?.dataset?.item ?? "")) === id) return n;
  }
  throw new Echec(`Tab : le bouton « ${id} » n'a pas pris le focus en 60 essais`);
}
const onStage = (page) => page.evaluate(() => document.activeElement?.tagName === "MAIN" && document.activeElement.classList.contains("rb-stages"));

/** Créateur de grille : `kind`, pas de 80, aimant allumé d'office. */
async function setGrid(page, kind) {
  await page.keyboard.press("Control+Shift+Quote");
  await page.waitForSelector("#grille", { state: "visible", timeout: 15000 });
  await gridFine(page); // OG72 (G6) : Type et pas sous « Réglages fins »
  await page.click(`#grille [data-grille="kind"] [data-choice="${kind}"]`);
  // OG72 (G7) : page sans fond A4, pas en cases sur la largeur de 1 920 unités (pas de SPACING unités).
  await page.fill('#grille [data-grille="spacing"]', String(1920 / SPACING));
  await frames(page);
  await page.focus('#grille [data-grille="kind"] [aria-checked="true"]');
  await page.keyboard.press("Enter");
  await frames(page);
  await frames(page);
}

/** Une page neuve avec la grille `kind` et le Pot rouge pris au doigt ; rend le contexte des scénarios. */
async function open(browser, base, tag, size, tmp, kind) {
  const o = await newPage(browser, base, { scale: captures ? 2 : 1, size });
  const { page } = o;
  await setGrid(page, kind);
  const { pitch, node } = await grid(page);
  await useTool(page, "doigt", "fill");
  await waitAttr(page, "data-tool", "fill");
  await tapButton(page, 'button[data-preset="rouge"]');
  // Les îlots (outils, pages, options) couvrent des bords de la scène : les cases se prennent dans une colonne libre, à leur droite.
  const free = (l) =>
    page.evaluate(
      (pts) => pts.every(([x, y]) => { const e = document.elementFromPoint(x, y); return e !== null && e.closest(".rb-island, [data-options], [data-toolbar]") === null; }),
      Array.from({ length: 9 * 9 }, (_, k) => node([l + (k % 9) + 0.5, 1 + Math.floor(k / 9) + 0.5])),
    );
  let left = 1;
  while (left < 40 && !(await free(left))) left++;
  const key = (k) => k.replace(/^(S\d)\./, `$1.${tag}.`);
  const shot = async (name) => {
    if (!captures) return;
    mkdirSync(OUT, { recursive: true });
    const file = join(OUT, `${name}-${tag}.png`);
    await page.screenshot({ path: file });
    console.log(`capture : ${file}`);
  };
  const read = async (name) => {
    const s = await saved(page, tmp, `${tag}-${kind}-${name}.roomboard`);
    return { ...s, sets: sets(s.elements) };
  };
  return { ...o, tag, tmp, kind, pitch, node, left, key, lire, check, shot, read, size };
}

/** S1 — carreaux : toucher, glisser, vider, annuler (doigt) puis une case au clavier. */
async function s1(ctx) {
  const { page, cdp, tag, node, pitch, left, key, shot, read } = ctx;
  const cell = (di, j) => node([left + di + 0.5, j + 0.5]);
  const red = async (di, j) => {
    const px = await pixelAt(page, ...cell(di, j));
    return px[0] > 180 && px[1] < 90 && px[2] < 90;
  };
  lire(key("S1.pitch"), pitch.toFixed(1));
  check(pitch >= 20, `S1 ${tag} : pas de grille de ${pitch.toFixed(1)} px à l'écran (≥ 20)`);
  await shot("avant-pot");

  await tapStage(page, cell(0, 1));
  let s = await read("toucher");
  lire(key("S1.toucher"), box(s.sets[0]));
  check(s.sets.length === 1 && s.sets[0].fill.color === RED && near(s.sets[0].fill.w, SPACING) && near(s.sets[0].fill.h, SPACING), `S1 ${tag} : toucher une case : un ensemble rouge d'une case`);
  check(await red(0, 1), `S1 ${tag} : la case touchée est rouge à l'écran`);

  await glide(page, cdp, [cell(1, 1), cell(4, 1)]);
  s = await read("glisser");
  lire(key("S1.glisser"), box(s.sets[0]));
  check(s.sets.length === 1 && near(s.sets[0].fill.w, 5 * SPACING) && near(s.sets[0].fill.h, SPACING), `S1 ${tag} : glisser sur 4 cases : le même ensemble, 5 cases de large`);
  check((await red(2, 1)) && !(await red(6, 1)), `S1 ${tag} : cases rouges sous les lignes, la case d'après reste vide`);
  await shot("apres-pot");

  await tapStage(page, cell(4, 1));
  s = await read("vider");
  lire(key("S1.vider"), box(s.sets[0]));
  check(s.sets.length === 1 && near(s.sets[0].fill.w, 4 * SPACING) && !(await red(4, 1)), `S1 ${tag} : toucher une case rouge la vide`);

  await page.keyboard.press("Control+z");
  await frames(page);
  s = await read("annule-vider");
  check(s.sets.length === 1 && near(s.sets[0].fill.w, 5 * SPACING), `S1 ${tag} : Ctrl+Z rend la case vidée`);
  await page.keyboard.press("Control+z");
  await frames(page);
  s = await read("annule-glisser");
  check(s.sets.length === 1 && near(s.sets[0].fill.w, SPACING), `S1 ${tag} : Ctrl+Z suivant : le glisser revient en entier, d'un coup`);
  await page.keyboard.press("Control+y");
  await frames(page);
  s = await read("final");
  lire(key("S1.final"), box(s.sets[0]));
  check(s.sets.length === 1 && s.elements.length === 1 && s.elements[0].kind === "fill" && s.sets[0].fill.color === RED && near(s.sets[0].fill.w, 5 * SPACING), `S1 ${tag} : enregistré puis relu : un seul ensemble rouge, rang 0, 5 cases`);

  // Clavier : Tab jusqu'au Pot, Entrée, la scène prend le focus ; flèches, Espace colorie, Espace revide (même état qu'avant).
  await useTool(page, "doigt", "select");
  await waitAttr(page, "data-tool", "select");
  const avant = box((await read("clavier-avant")).sets[0]);
  const n = await tabTo(page, "fill");
  lire(key("S1.tab"), n);
  await page.keyboard.press("Enter");
  await frames(page);
  await waitAttr(page, "data-tool", "fill");
  const focus = await onStage(page);
  lire(key("S1.focus"), focus ? "main" : "autre");
  check(focus, `S1 ${tag} : Tab puis Entrée sur le Pot : le focus passe à la scène (main.rb-stages)`);
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  await frames(page);
  await shot("clavier-curseur");
  await page.keyboard.press("Space");
  await frames(page);
  s = await read("clavier-colorie");
  const colorie = box(s.sets[0]);
  lire(key("S1.clavier"), `${avant} -> ${colorie}`);
  check(s.sets.length === 1 && colorie !== avant, `S1 ${tag} : au clavier, Espace change l'ensemble (${avant} -> ${colorie})`);
  await page.keyboard.press("Space");
  await frames(page);
  s = await read("clavier-revide");
  check(s.sets.length === 1 && box(s.sets[0]) === avant, `S1 ${tag} : Espace de nouveau : l'ensemble revient à l'état d'avant`);
}

/** S2 — autres grilles : isométrique (triangles, bande, clavier), points (carrés de 4 points, Aimant coupé : fond de page). */
async function s2(ctx0) {
  const { browser, base, tag, size, tmp } = ctx0;
  const iso = await open(browser, base, tag, size, tmp, "isometric");
  {
    const { page, cdp, node, left, key, shot, read } = iso;
    await shot("avant-iso");
    await tapStage(page, node([left + 1.2, 2.3]));
    let s = await read("toucher");
    lire(key("S2.iso.toucher"), box(s.sets[0]));
    check(s.sets.length === 1 && [s.sets[0].fill.w, s.sets[0].fill.h].sort((p, q) => p - q).every((v, i) => near(v, [TRIANGLE_H, SPACING][i], 4)), `S2 ${tag} : isométrique, toucher : un triangle (${box(s.sets[0])})`);
    await glide(page, cdp, [node([left + 0.5, 5.3]), node([left + 3.5, 5.3])]);
    s = await read("glisser");
    lire(key("S2.iso.glisser"), box(s.sets[0]));
    check(s.sets.length === 1 && s.sets[0].fill.w * s.sets[0].fill.h > 3 * SPACING * TRIANGLE_H, `S2 ${tag} : isométrique, glisser : une bande de triangles (${box(s.sets[0])})`);
    await shot("apres-iso");
    await useTool(page, "doigt", "select");
    await waitAttr(page, "data-tool", "select");
    const avant = box(s.sets[0]);
    await tabTo(page, "fill");
    await page.keyboard.press("Enter");
    await frames(page);
    await waitAttr(page, "data-tool", "fill");
    for (let k = 0; k < 3; k++) await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Space");
    await frames(page);
    s = await read("clavier");
    check(s.sets.length === 1 && box(s.sets[0]) !== avant, `S2 ${tag} : isométrique, flèches puis Espace : une case de plus ou de moins (${avant} -> ${box(s.sets[0])})`);
  }
  await iso.ctx.close();

  const dots = await open(browser, base, tag, size, tmp, "dots");
  {
    const { page, node, left, key, shot, read } = dots;
    await tapStage(page, node([left + 1.5, 2.5]));
    let s = await read("toucher");
    lire(key("S2.points.toucher"), box(s.sets[0]));
    check(s.sets.length === 1 && near(s.sets[0].fill.w, SPACING) && near(s.sets[0].fill.h, SPACING), `S2 ${tag} : points, toucher : un carré entre 4 points`);
    const magnet = page.locator("button[data-magnet]").first();
    const mb = await magnet.boundingBox();
    lire(key("S2.aimant"), mb === null ? "absent" : `${Math.round(mb.width)}x${Math.round(mb.height)}`);
    check(mb !== null && mb.width >= 48 && mb.height >= 48, `S2 ${tag} : le bouton Aimant de la rangée du Pot fait au moins 48 px`);
    await tapButton(page, "button[data-magnet]");
    check((await magnet.getAttribute("aria-pressed")) === "false", `S2 ${tag} : un toucher coupe l'Aimant`);
    await tapStage(page, node([left + 4.5, 6.5]));
    s = await read("fond");
    const bg = pageBackground(s.file);
    lire(key("S2.fond"), bg);
    check(bg === RED && s.sets.length === 1, `S2 ${tag} : Aimant coupé, toucher le vide : le fond de la page devient rouge, aucun ensemble de plus`);
    await shot("apres-points-aimant-coupe");
  }
  await dots.ctx.close();
}

/** Lignes fermées du fichier relu. */
const polygons = (els) => els.filter((e) => e.shape?.shape === "line" && e.shape.polygon === true);
const ROUGE_TRACE = "#bbf7d0";

/** S3 — copie glissée au doigt (appui long de 650 ms puis glisser de 3 cases) et copie au clavier (Ctrl+D puis flèches), sur
 *  une forme fermée de 2 × 2 cases posée au Tracé. L'aimant est allumé d'office : tous les sommets restent sur des nœuds. */
async function s3(ctx0) {
  const { browser, base, tag, size, tmp } = ctx0;
  const c = await open(browser, base, tag, size, tmp, "squares");
  const { page, cdp, node, pitch, key, shot, read } = c;
  // Forme fermée 2 × 2 cases, au Tracé (rangée « Lignes »), remplie pour qu'un toucher au milieu la prenne.
  await useTool(page, "doigt", "line");
  await waitAttr(page, "data-tool", "line");
  await page.waitForSelector('[data-shape-choice="trace"]', { state: "visible", timeout: 15000 });
  await tapButton(page, '[data-shape-choice="trace"]');
  await waitAttr(page, "data-tool", "trace");
  await choose(page, "doigt", "background", ROUGE_TRACE);
  // Le panneau d'options du Tracé couvre la gauche de la scène : la forme se pose à sa droite.
  const panel = await page.locator("[data-options]").first().boundingBox().catch(() => null);
  const left = Math.max(1, Math.ceil(((panel === null ? 0 : panel.x + panel.width) + 30 - node([0, 0])[0]) / pitch));
  const at = (i, j) => node([left + i, j]);
  await glide(page, cdp, [at(0, 2), at(2, 2), at(2, 4), at(0, 4), at(0, 2)]);
  await useTool(page, "doigt", "select");
  await waitAttr(page, "data-tool", "select");
  const center = at(1, 3);
  await tapStage(page, center);
  await waitAttr(page, "data-selection", "1");
  const corners = (e) => {
    const [ox, oy] = [e.transform[4], e.transform[5]];
    const p = e.shape.points ?? [];
    const rel = [[0, 0]];
    for (let k = 0; k < p.length; k += 2) rel.push([p[k], p[k + 1]]);
    rel.push([e.shape.w, e.shape.h]);
    return rel.map(([x, y]) => [ox + x, oy + y]);
  };
  const onNodes = (e) => corners(e).every(([x, y]) => near(x % SPACING, 0, 1) || near(x % SPACING, SPACING, 1)) && corners(e).every(([, y]) => near(y % SPACING, 0, 1) || near(y % SPACING, SPACING, 1));
  const origin = (e) => [e.transform[4], e.transform[5]];
  let s = await read("forme");
  const [ox, oy] = origin(polygons(s.elements)[0]);
  check(polygons(s.elements).length === 1 && onNodes(polygons(s.elements)[0]), `S3 ${tag} : une forme fermée de 2 cases sur 2, sommets sur des nœuds`);
  const apart = (list, dx, dy) => polygons(list).filter((e) => near(origin(e)[0], ox + dx) && near(origin(e)[1], oy + dy));

  // Doigt : appui long de 650 ms puis glisser de 3 cases à droite ; la copie tombe sur un nœud, l'original reste.
  const to = at(4, 3);
  const end = await touchHoldDrag(page, cdp, center, to, { holdMs: 650, hold: true });
  await shot("avant-copie-glissee");
  await end();
  await shot("apres-copie-glissee");
  s = await read("copie-doigt");
  lire(key("S3.doigt"), polygons(s.elements).map((e) => origin(e).join(",")).join(" | "));
  check(polygons(s.elements).length === 2 && apart(s.elements, 0, 0).length === 1, `S3 ${tag} : appui long puis glisser : deux lignes fermées, l'original reste à sa place`);
  check(apart(s.elements, 3 * SPACING, 0).length === 1 && polygons(s.elements).every(onNodes), `S3 ${tag} : la copie est décalée de 3 cases, ses sommets sur des multiples du pas`);
  await page.keyboard.press("Control+z");
  await frames(page);
  s = await read("copie-doigt-annulee");
  check(polygons(s.elements).length === 1 && apart(s.elements, 0, 0).length === 1, `S3 ${tag} : Ctrl+Z retire la copie en une étape`);

  // Glisser sans appui long : la forme se déplace, il n'y a toujours qu'un élément.
  await touchDrag(page, cdp, center, to);
  s = await read("deplace");
  check(polygons(s.elements).length === 1 && apart(s.elements, 3 * SPACING, 0).length === 1, `S3 ${tag} : glisser sans appui long : la forme se déplace, un seul élément`);
  await page.keyboard.press("Control+z");
  await frames(page);

  // Clavier : le toucher laisse le focus sur la scène (D40), Ctrl+D copie d'une case en diagonale, une flèche = une case.
  await tapStage(page, center);
  await waitAttr(page, "data-selection", "1");
  const focus = await onStage(page);
  lire(key("S3.focus"), focus ? "main" : "autre");
  check(focus, `S3 ${tag} : après le toucher, le focus est sur la scène (main.rb-stages), sans blur()`);
  await page.keyboard.press("Control+d");
  await frames(page);
  s = await read("clavier-copie");
  check(polygons(s.elements).length === 2 && apart(s.elements, SPACING, SPACING).length === 1 && apart(s.elements, 0, 0).length === 1, `S3 ${tag} : Ctrl+D : une copie à une case en diagonale, l'original reste`);
  await page.keyboard.press("ArrowRight");
  await frames(page);
  s = await read("clavier-fleche-1");
  check(apart(s.elements, 2 * SPACING, SPACING).length === 1, `S3 ${tag} : une flèche droite : la copie avance d'une case`);
  await page.keyboard.press("ArrowRight");
  await frames(page);
  s = await read("clavier-fleche-2");
  lire(key("S3.clavier"), polygons(s.elements).map((e) => origin(e).join(",")).join(" | "));
  check(polygons(s.elements).length === 2 && apart(s.elements, 3 * SPACING, SPACING).length === 1 && polygons(s.elements).every(onNodes), `S3 ${tag} : deux flèches droites de plus : la copie est à une case de plus à chaque appui, coins sur les nœuds`);
  await shot("apres-copie-clavier");
  check(c.errors.length === 0, `S3 ${tag} : aucune erreur dans la page${c.errors.length > 0 ? ` : ${c.errors.join(" | ")}` : ""}`);
  await c.ctx.close();
}

/** Doigt posé en `at` (sans le lever) : rend la fonction qui le lève. */
async function touchDown(page, cdp, at) {
  const b = await stageBox(page);
  const p = { x: Math.round(b.x + at[0]), y: Math.round(b.y + at[1]) };
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [p] });
  await frames(page);
  await page.waitForTimeout(150);
  return async () => {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await page.waitForTimeout(400);
    await frames(page);
  };
}
/** Clavier, comme un utilisateur : Maj+F10 donne le focus à la barre d'objet (OG41), puis → jusqu'au bouton
 *  `data-selection-action` voulu (12 appuis au plus) ; rend le nombre de flèches. */
async function barToAction(page, id) {
  await page.keyboard.press("Shift+F10");
  await frames(page);
  const at = () => page.evaluate(() => (document.activeElement?.closest("[data-object-bar]") ? document.activeElement.dataset.selectionAction ?? "more" : ""));
  if ((await at()) === "") throw new Echec("Maj+F10 : la barre d'objet n'a pas pris le focus");
  for (let n = 0; n <= 12; n++) {
    if ((await at()) === id) return n;
    await page.keyboard.press("ArrowRight");
  }
  throw new Echec(`Maj+F10 puis → : le bouton « ${id} » de la barre d'objet n'a pas pris le focus en 12 appuis`);
}
/** Boutons de la barre d'objet, cible comprise (`::before`, OG41 : 36 px, 44 px avec la marge de 4 px). */
const barButtons = (page) =>
  page.$$eval("[data-object-bar]:not([hidden]) [data-object-button]", (els) =>
    els.map((e) => {
      const r = e.getBoundingClientRect();
      const m = -parseFloat(getComputedStyle(e, "::before").top || "0") || 0;
      return { id: e.getAttribute("data-selection-action") ?? "more", x: r.x, y: r.y, w: r.width, h: r.height, cible: Math.min(r.width, r.height) + 2 * m };
    }),
  );
const onButton = (page, id) => page.evaluate((v) => document.activeElement?.dataset?.selectionAction === v, id);

/** S4 — Symétrique : toucher une ligne de la grille retourne la figure de l'autre côté (doigt), Cacher / Montrer (opacité),
 *  ensemble de cases retourné, Pot sur la figure, puis tout au clavier (Maj+F10, flèches, Entrée dans la barre d'objet,
 *  flèches, Entrée ; Échap rend le focus au bouton de la barre). */
async function s4(ctx0) {
  const { browser, base, tag, size, tmp } = ctx0;
  const c = await open(browser, base, tag, size, tmp, "squares");
  const { page, cdp, node, pitch, key, shot, read } = c;
  // Forme fermée 2 × 2 cases au Tracé (comme S3), puis deux cases coloriées au Pot, sous elle.
  await useTool(page, "doigt", "line");
  await waitAttr(page, "data-tool", "line");
  await page.waitForSelector('[data-shape-choice="trace"]', { state: "visible", timeout: 15000 });
  await tapButton(page, '[data-shape-choice="trace"]');
  await waitAttr(page, "data-tool", "trace");
  await choose(page, "doigt", "background", ROUGE_TRACE);
  const panel = await page.locator("[data-options]").first().boundingBox().catch(() => null);
  const left = Math.max(1, Math.ceil(((panel === null ? 0 : panel.x + panel.width) + 30 - node([0, 0])[0]) / pitch));
  const at = (i, j) => node([left + i, j]);
  await glide(page, cdp, [at(0, 2), at(2, 2), at(2, 4), at(0, 4), at(0, 2)]);
  await useTool(page, "doigt", "fill");
  await waitAttr(page, "data-tool", "fill");
  await tapStage(page, at(0.5, 7.5));
  await tapStage(page, at(1.5, 7.5));
  await useTool(page, "doigt", "select");
  await waitAttr(page, "data-tool", "select");
  const center = at(1, 3);
  await tapStage(page, center);
  await waitAttr(page, "data-selection", "1");

  // Boîte (monde) d'une ligne fermée : sommets passés par la matrice de l'élément.
  const spanX = (e) => {
    const [a, b, cc, d, tx, ty] = e.transform;
    const p = e.shape.points ?? [];
    const rel = [[0, 0]];
    for (let k = 0; k < p.length; k += 2) rel.push([p[k], p[k + 1]]);
    rel.push([e.shape.w, e.shape.h]);
    const xs = rel.map(([x, y]) => a * x + cc * y + tx);
    return [Math.min(...xs), Math.max(...xs)];
  };
  const [x0, x1] = spanX(polygons((await read("forme")).elements)[0]);
  const AXE = left + 3; // verticale touchée, à droite de la figure (x0 = left × pas, x1 = (left + 2) × pas)
  const copyAt = (els, lo, hi) => polygons(els).filter((e) => near(spanX(e)[0], lo, 1) && near(spanX(e)[1], hi, 1));
  const cote = (n) => 2 * n * SPACING;
  lire(key("S4.figure"), `${x0.toFixed(0)}..${x1.toFixed(0)}`);

  // Doigt : « Symétrique », mode Axe (étiquette, ligne), toucher la verticale.
  check(Math.abs(x0 - left * SPACING) < 2 && Math.abs(x1 - (left + 2) * SPACING) < 2, `S4 ${tag} : la figure fermée occupe les colonnes ${left} à ${left + 2}`);
  // Symétrique et Cacher vivent dans la barre d'objet (OG41), plus dans la rangée Sélection de la barre d'outils.
  const MIRROR = '[data-object-bar] [data-selection-action="mirror"]';
  const HIDE = '[data-object-bar] [data-selection-action="hide"]';
  const mirror = page.locator(MIRROR).first();
  await mirror.waitFor({ state: "visible", timeout: 15000 });
  check((await page.locator(".rb-bar [data-selection-action]").count()) === 0, `S4 ${tag} : avec une sélection, la rangée Sélection de la barre d'outils n'a aucun bouton (la barre d'objet les porte)`);
  const avantAxe = await barButtons(page);
  lire(key("S4.barre"), avantAxe.map((r) => r.id).join(" "));
  check(avantAxe.map((r) => r.id).join(" ") === "duplicate copy mirror hide delete more", `S4 ${tag} : barre d'objet d'un dessin sur la grille : Dupliquer, Copier, Symétrique, Cacher, Supprimer, « … » (${avantAxe.map((r) => r.id).join(" ")})`);
  const mb = avantAxe.find((r) => r.id === "mirror");
  check(mb !== undefined && mb.cible >= 43.5, `S4 ${tag} : la cible du bouton Symétrique fait au moins 44 px, celle de la barre (${Math.round(mb?.w ?? 0)} px, cible ${Math.round(mb?.cible ?? 0)} px)`);
  await tapButton(page, MIRROR);
  check((await mirror.getAttribute("aria-pressed")) === "true", `S4 ${tag} : toucher Symétrique dans la barre d'objet ouvre le mode Axe (bouton enfoncé)`);
  // Tous les boutons de la barre d'objet sont entiers dans la fenêtre (820 px : la barre ne doit pas déborder), cible ≥ 44 px.
  const vue = page.viewportSize();
  const barre = await barButtons(page);
  const dehors = barre.filter((r) => r.x < -0.5 || r.y < -0.5 || r.x + r.w > vue.width + 0.5 || r.y + r.h > vue.height + 0.5).map((r) => `${r.id} ${Math.round(r.x)}+${Math.round(r.w)}/${vue.width}`);
  const petits = barre.filter((r) => r.cible < 43.5).map((r) => r.id);
  check(barre.length === 6 && dehors.length === 0, `S4 ${tag} : les 6 boutons de la barre d'objet sont entiers dans la fenêtre en mode Axe${dehors.length > 0 ? ` (dehors : ${dehors.join(", ")})` : ` (${barre.length})`}`);
  check(petits.length === 0, `S4 ${tag} : chaque bouton de la barre d'objet a une cible d'au moins 44 px${petits.length > 0 ? ` (trop petits : ${petits.join(", ")})` : ""}`);
  const boxes = await islandBoxes(page);
  check(clashes(boxes).length === 0, `S4 ${tag} : aucun recouvrement des îlots en mode Axe${clashes(boxes).length > 0 ? ` (${clashes(boxes).join(", ")})` : ""}`);
  const up = await touchDown(page, cdp, node([AXE, 3.5]));
  await shot("avant-symetrique");
  await up();
  await shot("apres-symetrique");
  let s = await read("miroir");
  lire(key("S4.miroir"), polygons(s.elements).map((e) => spanX(e).map((v) => v.toFixed(0)).join("..")).join(" | "));
  check(polygons(s.elements).length === 2 && copyAt(s.elements, x0, x1).length === 1, `S4 ${tag} : l'original reste à sa place`);
  check(copyAt(s.elements, cote(AXE) - x1, cote(AXE) - x0).length === 1, `S4 ${tag} : la copie est de l'autre côté de la ligne (colonnes ${left + 4} à ${left + 6})`);
  check((await attr(page, "data-selection")) === "1" && !(await mirror.getAttribute("aria-pressed") === "true"), `S4 ${tag} : la copie est choisie, le mode Axe est fermé`);

  // Cacher / Montrer : opacité de la copie.
  const opacity = (els) => polygons(els).find((e) => near(spanX(e)[0], cote(AXE) - x1, 1))?.look?.opacity;
  await shot("avant-cacher");
  await tapButton(page, HIDE);
  s = await read("cache");
  check(opacity(s.elements) === 0, `S4 ${tag} : Cacher : l'opacité de la copie tombe à 0`);
  await shot("symetrique-cachee");
  check((await page.locator(HIDE).first().getAttribute("aria-label")) === "Montrer", `S4 ${tag} : le bouton de la barre d'objet devient « Montrer »`);
  await tapButton(page, HIDE);
  s = await read("montre");
  check(opacity(s.elements) === undefined, `S4 ${tag} : Montrer : l'opacité de la copie est rendue (aucune opacité posée)`);

  // Annuler trois fois : Montrer, Cacher, puis la symétrique (une seule étape).
  await page.keyboard.press("Control+z");
  await frames(page);
  s = await read("annule-montrer");
  check(opacity(s.elements) === 0, `S4 ${tag} : Ctrl+Z défait Montrer`);
  await page.keyboard.press("Control+z");
  await frames(page);
  s = await read("annule-cacher");
  check(polygons(s.elements).length === 2 && opacity(s.elements) === undefined, `S4 ${tag} : Ctrl+Z défait Cacher`);
  await page.keyboard.press("Control+z");
  await frames(page);
  s = await read("annule-miroir");
  check(polygons(s.elements).length === 1 && copyAt(s.elements, x0, x1).length === 1, `S4 ${tag} : Ctrl+Z défait la symétrique en une étape`);

  // Ensemble de cases : toucher une case, Symétrique, toucher la même verticale : un second ensemble.
  await tapStage(page, at(0.5, 7.5));
  await waitAttr(page, "data-selection", "1");
  await page.locator(MIRROR).first().waitFor({ state: "visible", timeout: 15000 });
  await tapButton(page, MIRROR);
  await tapStage(page, at(3, 7.5));
  s = await read("cases");
  lire(key("S4.cases"), s.sets.map(box).join(" | "));
  check(s.sets.length === 2 && s.sets[0].fill.w === s.sets[1].fill.w && s.sets[0].fill.color === s.sets[1].fill.color, `S4 ${tag} : un ensemble de cases se retourne aussi : deux ensembles de même taille et de même couleur`);
  await page.keyboard.press("Control+z");
  await frames(page);

  // Pot sur la figure : la figure se remplit (Fill inside), aucun ensemble de cases de plus.
  await useTool(page, "doigt", "fill");
  await waitAttr(page, "data-tool", "fill");
  const avantSets = (await read("pot-avant")).sets.length;
  await tapStage(page, center);
  s = await read("pot");
  lire(key("S4.pot"), `${polygons(s.elements)[0]?.shape?.fill ?? "aucun"} / ${s.sets.length} ensemble(s)`);
  check(polygons(s.elements)[0]?.shape?.fill === RED && s.sets.length === avantSets, `S4 ${tag} : le Pot sur la figure la remplit de rouge, sans ensemble de cases de plus`);
  await page.keyboard.press("Control+z");
  await frames(page);
  await useTool(page, "doigt", "select");
  await waitAttr(page, "data-tool", "select");

  // Clavier, sans blur() : Maj+F10, → jusqu'à « Symétrique » dans la barre d'objet, Entrée (focus sur la scène), Échap rend
  // le focus au bouton de la barre.
  await tapStage(page, center);
  await waitAttr(page, "data-selection", "1");
  await page.locator(MIRROR).first().waitFor({ state: "visible", timeout: 15000 });
  const n = await barToAction(page, "mirror");
  lire(key("S4.fleches"), n);
  await page.keyboard.press("Enter");
  await frames(page);
  check(await onStage(page), `S4 ${tag} : Maj+F10, flèches puis Entrée sur Symétrique : le focus passe à la scène (main.rb-stages)`);
  await page.keyboard.press("Escape");
  await frames(page);
  check(await onButton(page, "mirror") && (await page.evaluate(() => document.activeElement?.closest("[data-object-bar]") !== null)), `S4 ${tag} : Échap ferme le mode Axe et rend le focus au bouton Symétrique de la barre d'objet`);
  check(polygons((await read("echap")).elements).length === 1, `S4 ${tag} : Échap n'écrit rien`);
  await page.keyboard.press("Enter");
  await frames(page);
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await frames(page);
  await page.keyboard.press("Enter");
  await frames(page);
  s = await read("clavier");
  lire(key("S4.clavier"), polygons(s.elements).map((e) => spanX(e).map((v) => v.toFixed(0)).join("..")).join(" | "));
  // La droite de la figure est à la colonne left + 2 ; deux lignes à gauche : la colonne left, axe au bord gauche.
  check(polygons(s.elements).length === 2 && copyAt(s.elements, cote(left) - x1, cote(left) - x0).length === 1, `S4 ${tag} : flèche gauche ×2 puis Entrée : la copie est de l'autre côté de la verticale à deux lignes du bord droit`);
  await shot("apres-symetrique-clavier");
  check(c.errors.length === 0, `S4 ${tag} : aucune erreur dans la page${c.errors.length > 0 ? ` : ${c.errors.join(" | ")}` : ""}`);
  await c.ctx.close();
}

/* ---------------------------------------------------------------------------------------------------------------------
 * S5 — Repère (OG73 L4, C4) : galerie « Repère », outil Point au doigt (A, B), poignée d'origine glissée d'une case (une
 * étape), enregistré puis relu, Symétrique sur l'axe des ordonnées, export PDF par la CLI ; puis au clavier (Tab jusqu'au
 * Point, Entrée, flèches, Entrée, Maj+Entrée), sans `blur()`. Captures dans `docs/design/captures/grille-repere/`.
 * ------------------------------------------------------------------------------------------------------------------- */
const OUT_REPERE = join(ROOT, "docs", "design", "captures", "grille-repere");
/** Grille de la page 0 d'un fichier enregistré (`roomboard state`). */
function pageGrid(file) {
  const r = spawnSync("node", [BIN, "state", file], { encoding: "utf8" });
  if (r.status !== 0) throw new Echec(`roomboard state : code ${r.status} ${r.stderr}`);
  return JSON.parse(r.stdout.split("\n").find((l) => l !== "")).pages[0].page.grid ?? null;
}
const axesOfGrid = (g) => g?.levels?.find((l) => l.kind === "axes") ?? null;
const textsOf = (els) => els.filter((e) => e.kind === "text").map((e) => e.text.content).sort();
const discsOf = (els) => els.filter((e) => e.shape?.shape === "ellipse");
/** Abscisse du centre d'un disque, par sa matrice (une copie retournée a `a = −1`). */
const discX = (e) => e.transform[0] * (e.shape.w / 2) + e.transform[2] * (e.shape.h / 2) + e.transform[4];
/** Doigt posé, tenu 800 ms, levé, sur le centre de `sel` (patron de `grille-ecole-navigateur.mjs`). */
async function touchSel(page, cdp, sel, holdMs = 0) {
  await page.locator(sel).first().evaluate((e) => e.scrollIntoView({ block: "center" }));
  const b = await page.locator(sel).first().boundingBox();
  if (!b) throw new Echec(`absent : ${sel}`);
  const pt = [{ x: b.x + b.width / 2, y: b.y + b.height / 2, id: 1 }];
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: pt });
  if (holdMs > 0) await page.waitForTimeout(holdMs);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await page.waitForTimeout(350);
  await frames(page);
}
/** Clavier : Tab jusqu'à l'élément qui vérifie `sel` (60 essais au plus) ; rend le nombre de Tab. */
async function tabToSel(page, sel) {
  for (let n = 1; n <= 60; n++) {
    await page.keyboard.press("Tab");
    if (await page.evaluate((q) => document.activeElement?.matches(q) === true, sel)) return n;
  }
  throw new Echec(`Tab : « ${sel} » n'a pas pris le focus en 60 essais`);
}

async function s5(ctx0) {
  const { browser, base, tag, size, tmp } = ctx0;
  const o = await newPage(browser, base, { scale: captures ? 2 : 1, size });
  const { page, cdp } = o;
  const key = (k) => k.replace(/^(S\d)\./, `$1.${tag}.`);
  const shot = async (name) => {
    if (!captures) return;
    mkdirSync(OUT_REPERE, { recursive: true });
    const file = join(OUT_REPERE, `${name}-${tag}.png`);
    await page.screenshot({ path: file });
    console.log(`capture : ${file}`);
  };
  let n = 0;
  const read = async (name) => {
    const s = await saved(page, tmp, `${tag}-s5-${++n}-${name}.roomboard`);
    return { ...s, grid: pageGrid(s.file) };
  };

  // Galerie au doigt : Grille (appui long), tuile « Repère » avec son sous-texte, Appliquer.
  await touchSel(page, cdp, item("grid-toggle"), 800);
  await page.waitForSelector("#grille", { state: "visible", timeout: 15000 });
  const TILE = '#grille [data-grille="gallery"] [data-choice="repere"]';
  const tb = await page.locator(TILE).boundingBox();
  check(tb !== null && tb.width >= 48 && tb.height >= 48, `S5 ${tag} : tuile « Repère » de ${Math.round(tb?.width ?? 0)} × ${Math.round(tb?.height ?? 0)} px (≥ 48)`);
  check((await page.locator(`${TILE} .rb-grid-tile-hint`).innerText()) === "Deux axes gradués pour placer des points", `S5 ${tag} : sous-texte « Deux axes gradués pour placer des points »`);
  await touchSel(page, cdp, TILE);
  check((await page.getAttribute(TILE, "aria-checked")) === "true", `S5 ${tag} : toucher « Repère » le choisit (aperçu)`);
  await shot("avant-repere");
  await touchSel(page, cdp, '#grille [data-grille="apply"]');
  await page.waitForSelector("#grille", { state: "hidden", timeout: 15000 });
  let s = await read("repere");
  const a0 = axesOfGrid(s.grid);
  const head = s.grid?.levels?.[0];
  lire(key("S5.repere"), JSON.stringify(a0));
  check(head?.kind === "squares" && a0 !== null && a0.lineWidth === 2 && a0.snap === false, `S5 ${tag} : Appliquer pose des carreaux et un niveau « axes » (trait de 2, sans aimant)`);
  const sp = a0.spacingX;
  const onNode = (v, o) => Math.abs(((v - o) / sp) - Math.round((v - o) / sp)) < 1e-6;
  check(onNode(a0.originX, head.originX) && onNode(a0.originY, head.originY) && Math.abs(a0.originX - 960) <= sp / 2 && Math.abs(a0.originY - 540) <= sp / 2, `S5 ${tag} : origine (${a0.originX.toFixed(1)} ; ${a0.originY.toFixed(1)}) au centre du cadre, sur un nœud`);
  const [zoom, tx, ty] = (await attr(page, "data-camera")).split(",").map(Number);
  const scr = (x, y) => [x * zoom + tx, y * zoom + ty];
  const node = (i, j) => scr(a0.originX + i * sp, a0.originY - j * sp);

  // Outil Point au doigt, dans la rangée « Lignes ».
  await useTool(page, "doigt", "line");
  await waitAttr(page, "data-tool", "line");
  const POINT = '[data-shape-choice="point"]';
  await page.waitForSelector(POINT, { state: "visible", timeout: 15000 });
  const pb = await page.locator(POINT).boundingBox();
  lire(key("S5.bouton"), `${Math.round(pb.width)}x${Math.round(pb.height)}`);
  await tapButton(page, POINT);
  await waitAttr(page, "data-tool", "point");
  await tapStage(page, node(2, 3));
  await tapStage(page, node(-1, 0));
  s = await read("points");
  lire(key("S5.textes"), textsOf(s.elements).join(" | "));
  check(textsOf(s.elements).join(" | ") === "A (2 ; 3) | B (−1 ; 0)", `S5 ${tag} : deux touchers : « A (2 ; 3) » et « B (−1 ; 0) »`);
  check(discsOf(s.elements).length === 2 && s.elements.filter((e) => (e.group?.length ?? 0) > 0).length === 4, `S5 ${tag} : chaque point est un disque et son texte, groupés`);
  await shot("apres-repere");

  // Poignée d'origine : un toucher à 23 px du centre la prend (cible de 48 px) ; glissée d'une case à droite.
  const [ox, oy] = scr(a0.originX, a0.originY);
  const [nx] = node(1, 0);
  lire(key("S5.poignee"), 48);
  await touchDrag(page, cdp, [ox, oy + 23], [nx, oy], { steps: 10 });
  await page.waitForTimeout(400);
  await frames(page);
  s = await read("origine");
  const a1 = axesOfGrid(s.grid);
  check(Math.abs(a1.originX - (a0.originX + sp)) < 1e-6 && a1.originY === a0.originY, `S5 ${tag} : glisser la poignée (prise à 23 px) déplace l'origine d'une case à droite`);
  check(textsOf(s.elements).join(" | ") === "A (2 ; 3) | B (−1 ; 0)" && discsOf(s.elements).length === 2, `S5 ${tag} : les points gardent place et texte quand l'origine bouge`);
  await shot("apres-origine");
  await page.keyboard.press("Control+z");
  await frames(page);
  s = await read("origine-annulee");
  check(axesOfGrid(s.grid)?.originX === a0.originX && discsOf(s.elements).length === 2, `S5 ${tag} : Ctrl+Z défait le déplacement de l'origine seul (une étape)`);
  check(JSON.stringify(s.grid) === JSON.stringify((await read("relu")).grid), `S5 ${tag} : enregistré puis relu, la grille et son niveau « axes » sont identiques`);

  // Symétrique sur l'axe des ordonnées : le point A se retourne en x = origine − 2 cases.
  await useTool(page, "doigt", "select");
  await waitAttr(page, "data-tool", "select");
  await tapStage(page, node(2, 3));
  await waitAttr(page, "data-selection", "2"); // le disque et son texte, groupés
  const MIRROR = '[data-object-bar] [data-selection-action="mirror"]';
  await page.locator(MIRROR).first().waitFor({ state: "visible", timeout: 15000 });
  await tapButton(page, MIRROR);
  await tapStage(page, node(0, -1.5)); // sur l'axe, entre deux horizontales
  s = await read("miroir");
  const xs = discsOf(s.elements).map(discX).sort((p, q) => p - q);
  lire(key("S5.miroir"), xs.map((v) => v.toFixed(1)).join(" "));
  check(xs.length === 3 && xs.some((v) => Math.abs(v - (a0.originX - 2 * sp)) < 0.5), `S5 ${tag} : Symétrique, puis toucher l'axe des ordonnées : la copie du point A est de l'autre côté de l'axe`);
  await page.keyboard.press("Control+z");
  await frames(page);
  await page.keyboard.press("Escape");
  await frames(page);

  // Export PDF par la CLI.
  const pdf = join(tmp, `${tag}-repere.pdf`);
  const ex = spawnSync("node", [BIN, "export", s.file, pdf], { encoding: "utf8" });
  check(ex.status === 0 && existsSync(pdf), `S5 ${tag} : roomboard export du Repère en .pdf : code ${ex.status}`);

  // Clavier, sans blur() : Tab jusqu'au Point (rangée « Lignes », outil Ligne pris), Entrée (focus sur la scène),
  // flèches, Entrée : « C … » ; Maj+Entrée : l'origine au curseur.
  await useTool(page, "doigt", "line");
  await waitAttr(page, "data-tool", "line");
  const tabs = await tabToSel(page, POINT);
  lire(key("S5.tab"), tabs);
  await page.keyboard.press("Enter");
  await frames(page);
  await waitAttr(page, "data-tool", "point");
  check(await onStage(page), `S5 ${tag} : Tab jusqu'au Point, Entrée : outil Point, focus sur la scène (main.rb-stages)`);
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  await frames(page);
  await page.keyboard.press("Enter");
  await frames(page);
  s = await read("clavier");
  const c = textsOf(s.elements).find((t) => t.startsWith("C ("));
  lire(key("S5.clavier"), c ?? "aucun");
  check(c !== undefined && discsOf(s.elements).length === 3, `S5 ${tag} : flèches puis Entrée posent le point « ${c ?? "?"} »`);
  await page.keyboard.press("Shift+Enter");
  await frames(page);
  s = await read("origine-clavier");
  const a2 = axesOfGrid(s.grid);
  const cx = discsOf(s.elements).map(discX);
  check(a2 !== null && (a2.originX !== a0.originX || a2.originY !== a0.originY) && cx.some((v) => Math.abs(v - a2.originX) < 0.5), `S5 ${tag} : Maj+Entrée pose l'origine au curseur (${a2?.originX.toFixed(1)} ; ${a2?.originY.toFixed(1)})`);
  await page.keyboard.press("Escape");
  await frames(page);
  await shot("apres-repere-clavier");
  check(o.errors.length === 0, `S5 ${tag} : aucune erreur dans la page${o.errors.length > 0 ? ` : ${o.errors.join(" | ")}` : ""}`);
  await o.ctx.close();
}

/** Aide : la section « Outils de la grille » est lisible, sans mot interdit (OH6). */
async function aide(ctx) {
  const { page, tag, shot } = ctx;
  await clickItem(page, "help");
  await page.waitForSelector('[data-panel="aide"] [data-grid-gestures]', { state: "visible", timeout: 15000 });
  const text = (await page.locator("[data-grid-gestures]").innerText()).replace(/\s+/g, " ");
  lire(`S2.${tag}.aide`, text);
  check(text.toLowerCase().includes("outils de la grille") && text.includes("Colorier des cases"), `S2 ${tag} : l'Aide montre « Outils de la grille » et « Colorier des cases »`);
  const interdits = JSON.parse(readFileSync(join(ROOT, "apps", "web", "vocabulaire-interdit.json"), "utf8"));
  const visibles = [text, (await page.locator("button[data-magnet]").first().getAttribute("aria-label").catch(() => "")) ?? ""].join(" ");
  const pris = interdits.filter((m) => new RegExp(`(?<![\\p{L}])(?:${m.forme})(?![\\p{L}])`, "iu").test(visibles)).map((m) => m.mot);
  check(pris.length === 0, `S2 ${tag} : textes neufs sans mot interdit${pris.length > 0 ? ` (${pris.join(", ")})` : ""}`);
  await page.locator("[data-grid-gestures]").scrollIntoViewIfNeeded();
  await shot("aide");
}

/** Un jeu de scénarios par taille d'écran ; les lots suivants ajoutent `s3`, `s4`, `s5` ici. */
async function scenario(browser, base, tag, size, tmp) {
  const ctx = await open(browser, base, tag, size, tmp, "squares");
  Object.assign(ctx, { browser, base });
  await s1(ctx);
  await aide(ctx);
  await s2(ctx);
  await s3(ctx);
  await s4(ctx);
  await s5(ctx);
  check(ctx.errors.length === 0, `${tag} : aucune erreur dans la page${ctx.errors.length > 0 ? ` : ${ctx.errors.join(" | ")}` : ""}`);
  await ctx.ctx.close();
}

async function main() {
  console.log(`sha ${gitSha()}`);
  if (!existsSync(join(DIST, "index.html"))) {
    console.error(`${LABEL} : ÉCHEC — ${DIST}/index.html absent : lancer d'abord scripts/verifier.sh`);
    return 1;
  }
  const pw = await loadPlaywright();
  if (!pw) {
    console.error(`${LABEL} : outil absent — Playwright introuvable`);
    return 2;
  }
  const server = await serve({ headers: { "Content-Security-Policy": coqueCsp() }, dist: DIST });
  const base = `http://127.0.0.1:${server.address().port}`;
  const tmp = mkdtempSync(join(tmpdir(), "og73-classe-"));
  let browser = null;
  try {
    try {
      browser = await pw.chromium.launch({ args: ["--no-sandbox"] });
    } catch (e) {
      console.error(`${LABEL} : outil absent — Chromium : ${e instanceof Error ? e.message.split("\n")[0] : e}`);
      return 2;
    }
    for (const [tag, size] of SIZES) await scenario(browser, base, tag, size, tmp);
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
