#!/usr/bin/env node
// OG41 L2 : barre d'objet en icônes, collée à la sélection (cadrage docs/plans/gomme-et-barre-objet-cadrage.md, § 6,
// S5 à S8) ; E5 : le rideau d'OH65. Application construite servie en local, Chromium sans tête, `deviceScaleFactor` 2. Lectures d'abord (boîtes,
// boutons, px entiers), captures ensuite. `--avant` : même parcours sur `main`, contrôles imprimés sans arrêter.
// Code de sortie : 0 réussi, 1 échec, 2 outil absent.
// Usage : node scripts/essais/barre-objet-navigateur.mjs [--dist <build>] [--captures <dossier>] [--avant]
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { Echec, clickItem, dropFile, frames, islandBoxes, loadPlaywright, serve, solidPng, stageBox, stageMouse } from "./commun.mjs";
import { attr, marquee, newPage, tapStage, touchDrag, waitAttr } from "./gestes.mjs";

const argv = process.argv.slice(2);
const opt = (name) => {
  const i = argv.indexOf(name);
  return i < 0 ? undefined : argv[i + 1];
};
const dist = opt("--dist");
const captures = opt("--captures");
const avant = argv.includes("--avant");
const BAR = "[data-object-bar]";
const HANDLE_GRAB_PX = 12;
const act = (id) => `[data-selection-action="${id}"]`;
/** Bouton d'action : dans la barre d'objet ; en `--avant` (main), celui de la rangée Sélection à libellés. */
const inBar = (id) => (avant ? act(id) : `${BAR} ${act(id)}`);

const pw = await loadPlaywright();
if (!pw) {
  console.error("Playwright absent (cache npx)");
  process.exit(2);
}
if (captures) mkdirSync(captures, { recursive: true });
const server = await serve(dist ? { dist } : {});
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await pw.chromium.launch({ args: ["--no-sandbox", "--disable-lcd-text", "--force-color-profile=srgb"] });
let failed = false;
const check = (cond, msg) => {
  if (avant) return void console.log(`avant — ${msg} : ${cond ? "oui" : "non"}`);
  if (!cond) throw new Echec(`échec — ${msg}`);
  console.log(`ok — ${msg}`);
};
const lire = (label, v) => console.log(`lu — ${label}=${v}`);
const apart = (a, b) => a.x + a.width <= b.x + 0.5 || b.x + b.width <= a.x + 0.5 || a.y + a.height <= b.y + 0.5 || b.y + b.height <= a.y + 0.5;

async function scenario(name, run) {
  const s = await newPage(browser, base, { scale: 2 });
  // Le bouton « Coller » lit le presse-papiers du système (comme c3-groupes) : permission donnée à l'origine de l'essai.
  await s.ctx.grantPermissions(["clipboard-read", "clipboard-write"], { origin: base });
  try {
    await run(s);
    check(s.errors.length === 0, `${name} : aucune erreur dans la page${s.errors.length ? ` (${s.errors.join(" | ")})` : ""}`);
  } finally {
    await s.ctx.close();
  }
}
const helpers = (page) => ({
  /** Clic si présent ; absent : contrôle en échec (imprimé en `--avant`, qui continue). */
  press: async (sel) => {
    const here = (await page.locator(sel).count()) > 0 && (await page.locator(sel).first().isVisible());
    check(here, `présent : ${sel}`);
    if (here) await page.click(sel);
    await frames(page);
    return here;
  },
  drag: async (pts) => {
    const m = stageMouse(page);
    await m.move(...pts[0]);
    await m.down();
    for (const p of pts.slice(1)) await m.move(p[0], p[1], { steps: 8 });
    await m.up();
    await frames(page);
  },
  barBox: async () => {
    await frames(page);
    const b = (await page.locator(BAR).count()) > 0 ? await page.locator(BAR).first().boundingBox() : null; // absent (main) : null, sans attendre
    if (b) lire("barre", `${b.x},${b.y},${b.width}×${b.height}`);
    return b;
  },
  frameBox: async () => {
    const stage = await page.locator("#stage").boundingBox();
    const [x0, y0, x1, y1] = (await attr(page, "data-bounds")).split(",").map(Number);
    const [z, tx, ty] = (await attr(page, "data-camera")).split(",").map(Number);
    const f = { x: stage.x + x0 * z + tx, y: stage.y + y0 * z + ty, width: (x1 - x0) * z, height: (y1 - y0) * z };
    lire("cadre", `${f.x},${f.y},${f.width}×${f.height}`);
    return f;
  },
  buttons: async () => {
    const ids = await page.$$eval(`${BAR} [data-object-button]`, (els) => els.map((e) => e.getAttribute("data-selection-action") ?? "more"));
    lire("boutons", ids.join(","));
    return ids;
  },
  /** `sel` : sélecteur (capture autour de lui) ou rectangle de capture déjà calculé. */
  shot: async (name, sel) => {
    if (!captures) return;
    const path = join(captures, name);
    const box = typeof sel === "string" && (await page.locator(sel).count()) > 0 ? await page.locator(sel).first().boundingBox() : null;
    const clip = typeof sel === "object" ? sel : box ? { x: Math.max(0, box.x - 120), y: Math.max(0, box.y - 120), width: box.width + 240, height: box.height + 320 } : undefined;
    await page.screenshot({ path, ...(clip ? { clip } : {}), animations: "disabled", caret: "hide", scale: "device" });
    console.log(`capture : ${path}`);
  },
});

try {
  // S5 — barre collée au-dessus d'une image, infobulle à l'appui long, suit le glisser et le zoom ; netteté § 10.
  await scenario("S5", async ({ page, cdp }) => {
    const h = helpers(page);
    await dropFile(page, "#stage", "photo.png", solidPng(200, 150, [29, 78, 216]), "image/png", [600, 420]);
    await frames(page);
    await clickItem(page, "select");
    await tapStage(page, 630, 445); // dans l'image qu'elle soit centrée sur le point de dépôt ou calée par son coin
    await waitAttr(page, "data-selection", "1");
    const bar = await h.barBox();
    const f = await h.frameBox();
    check(bar !== null && bar.height === 44, `S5 : barre d'objet de 44 px de haut (${bar?.height})`);
    // Poignée la plus haute DESSINÉE : ici une image sans `dragCopy`, donc pas de poignée « Déplacer » (28 px au-dessus,
    // seulement si `hasDragCopy`, select.ts:402) ; restent les poignées du cadre, prises de 12 px de demi-côté
    // (`HANDLE_GRAB_PX`, tools/handles.ts) centrées sur le bord haut. La barre est posée en px entiers : 1 px de tolérance.
    const topHandle = f.y - HANDLE_GRAB_PX;
    check(bar !== null && bar.y + bar.height <= topHandle - 8 + 1, `S5 : la barre est au-dessus du cadre, 8 px au moins au-dessus de la poignée la plus haute (barre ${bar?.y + bar?.height}, poignée ${topHandle})`);
    check(bar !== null && Math.abs(bar.x + bar.width / 2 - (f.x + f.width / 2)) <= 1, "S5 : centrée sur le cadre");
    const ids = await h.buttons();
    check(["duplicate", "copy", "image", "delete"].every((id) => ids.includes(id)) && !ids.includes("group"), "S5 : Dupliquer, Copier, Image, Supprimer ; aucun bouton inutile");
    const ints = await page.$$eval(`${BAR} svg.rb-icon`, (els) => els.every((e) => { const r = e.getBoundingClientRect(); return Number.isInteger(r.left) && Number.isInteger(r.top); }));
    lire("px entiers", ints ? "oui" : "non");
    check(ints, "S5 : icônes posées en px entiers (netteté § 10 à 2x)");
    await h.shot("l2-barre-forme.png", BAR);
    // Appui long : infobulle « Dupliquer · Ctrl+D », sans action.
    const dupSel = `${BAR} ${act("duplicate")}`;
    const dup = (await page.locator(dupSel).count()) > 0 ? await page.locator(dupSel).first().boundingBox() : null;
    if (dup !== null) {
      const n0 = Number(await attr(page, "data-elements"));
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: dup.x + dup.width / 2, y: dup.y + dup.height / 2, id: 3 }] });
      await page.waitForSelector('[role="tooltip"]', { timeout: 5000 });
      const tip = page.locator('[role="tooltip"]').first();
      const text = `${await tip.textContent()} · ${await tip.getAttribute("data-keys")}`;
      lire("infobulle", text);
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await page.waitForTimeout(400);
      check(text === "Dupliquer · Ctrl+D" && Number(await attr(page, "data-elements")) === n0, "S5 : appui long sur Dupliquer : infobulle « Dupliquer · Ctrl+D », aucune copie");
    } else check(false, "S5 : bouton Dupliquer de la barre d'objet présent");
    // Glisser : barre cachée pendant le geste, reposée au-dessus de la nouvelle place.
    const end = await touchDrag(page, cdp, [630, 445], [400, 300], { hold: true });
    check(!(await page.locator(BAR).isVisible()), "S5 : barre cachée pendant le glisser");
    await end();
    const bar2 = await h.barBox();
    const f2 = await h.frameBox();
    check(bar2 !== null && bar2.y + bar2.height <= f2.y - HANDLE_GRAB_PX - 8 + 1, "S5 : barre reposée au-dessus de la nouvelle place");
    await page.mouse.move(f2.x + f2.width / 2, f2.y + f2.height / 2);
    await page.keyboard.down("Control");
    await page.mouse.wheel(0, -300);
    await page.keyboard.up("Control");
    const bar3 = await h.barBox();
    const f3 = await h.frameBox();
    check(Math.abs(f3.width - f2.width) > 1, `S5 : le zoom a changé le cadre (${f2.width} puis ${f3.width})`);
    check(bar3 !== null && bar3.height === 44, "S5 : zoom : même taille de barre");
    // La barre se décale en x si un îlot la gêne (centrage non garanti) ; en y elle garde son écart au cadre, donc suit
    // son déplacement (le cadre monte quand on zoome autour de son centre) à l'arrondi près (px entiers).
    const dFrame = f3.y - f2.y;
    const dBar = bar3 === null || bar2 === null ? NaN : bar3.y - bar2.y;
    check(Math.abs(dFrame) >= 5 && Math.abs(dBar - dFrame) <= 2 && bar3.y + bar3.height <= f3.y - HANDLE_GRAB_PX - 8 + 1, `S5 : zoom : la barre suit la sélection (cadre ${dFrame.toFixed(1)} px en y, barre ${dBar} px)`);
  });

  // S6 — place manquante, barre d'outils en bas, panneau et barre latérale, objet qui remplit la vue, flèches.
  await scenario("S6", async ({ page }) => {
    const h = helpers(page);
    // Sous la rangée du haut (îlots à y 16-72) ; « + » et poignées ne laissent pas 52 px au-dessus : barre dessous.
    await clickItem(page, "rect");
    // Hors du panneau d'options (x 80-364, y 80-812), qui couvre la scène à l'outil Rectangle : un tracé dessous ne crée rien.
    // OH47 : la barre d'un rectangle porte aussi « Angles » et « Centre de rotation » (308 px) ; centrée sur un rectangle à
    // x 420-560, elle butait sur le panneau d'options et ne suivait plus un pas : rectangle posé 60 px plus à droite.
    // OI61 D14 bis : au doigt, l'îlot d'outils descend d'une voie (y 80-136) ; le rectangle « collé en haut » sous la rangée
    // du haut descend de 64 px avec elle (avant : y 100-190, cadre de 84 à 220).
    await h.drag([[480, 164], [620, 254]]);
    await clickItem(page, "select");
    await marquee(page, [650, 284], [450, 148]); // rectangle vide : on le prend par un cadre, pas par son intérieur
    await waitAttr(page, "data-selection", "1");
    const bar = await h.barBox();
    const f = await h.frameBox();
    check(bar !== null && bar.y >= f.y + f.height, "S6 : objet collé en haut : barre sous le cadre (et sous les « + »)");
    await h.shot("l2-barre-dessous.png", BAR);
    const islands = await islandBoxes(page);
    check(bar !== null && islands.every((i) => apart(bar, i)), "S6 : la barre ne couvre aucun îlot (panneau d'options, barre d'outils)");
    const before = await h.barBox();
    await page.keyboard.press("Shift+ArrowRight"); // 5 unités (≈ 3 px à ce zoom) : la barre est posée en px entiers, une unité (0,6 px) ne la déplace pas
    const after = await h.barBox();
    check(before !== null && after !== null && after.x > before.x, "S6 : Maj+flèche → : l'objet bouge, la barre suit");
    const pages = '[data-island="pages"]';
    check((await page.locator(pages).getAttribute("data-collapsed")) === "1", "S6 : barre latérale repliée au départ");
    await page.click(`${pages} [data-island-collapse]`);
    await frames(page);
    check((await page.locator(pages).getAttribute("data-collapsed")) === null, "S6 : le clic ouvre la barre latérale");
    const bar2 = await h.barBox();
    check(bar2 !== null && (await islandBoxes(page)).every((i) => apart(bar2, i)), "S6 : barre latérale ouverte : la barre se décale, ne la couvre pas");
    // Objet qui remplit la vue : un rectangle agrandi par le zoom (Ctrl + molette) jusqu'à déborder. La barre latérale ouverte
    // couvre la scène à gauche : on la referme avant de tracer.
    await page.click(`${pages} [data-island-collapse]`);
    await frames(page);
    check((await page.locator(pages).getAttribute("data-collapsed")) === "1", "S6 : le second clic referme la barre latérale");
    await page.keyboard.press("Escape");
    await clickItem(page, "rect");
    await h.drag([[560, 400], [720, 520]]);
    await clickItem(page, "select");
    await marquee(page, [540, 380], [740, 540]);
    const st0 = await page.locator("#stage").boundingBox();
    await page.mouse.move(st0.x + 640, st0.y + 460);
    await page.keyboard.down("Control");
    for (let i = 0; i < 6; i++) await page.mouse.wheel(0, -400);
    await page.keyboard.up("Control");
    const big = await h.barBox();
    const stage = await page.locator("#stage").boundingBox();
    lire("grand objet", `barre ${JSON.stringify(big)} scène ${JSON.stringify(stage)} sélection ${await attr(page, "data-selection")} éléments ${await attr(page, "data-elements")} caméra ${await attr(page, "data-camera")}`);
    check(big !== null && big.y >= stage.y && big.y + big.height <= stage.y + stage.height, "S6 : objet qui remplit la vue : barre dans la vue");
  });

  // S7 — groupe, « … », clavier.
  await scenario("S7", async ({ page }) => {
    const h = helpers(page);
    await clickItem(page, "rect");
    await h.drag([[420, 300], [520, 400]]);
    await clickItem(page, "rect");
    await h.drag([[600, 300], [700, 400]]);
    await clickItem(page, "select");
    await marquee(page, [400, 280], [720, 420]);
    await waitAttr(page, "data-selection", "2");
    check((await h.buttons()).includes("group"), "S7 : deux formes : Grouper visible");
    await h.press(inBar("group"));
    await waitAttr(page, "data-grouped", "1");
    const ids = await h.buttons();
    check(ids.includes("ungroup") && !ids.includes("group"), "S7 : Dégrouper remplace Grouper");
    await h.shot("l2-barre-groupe.png", BAR);
    if (!(await h.press(`${BAR} [data-object-more]`))) return;
    const rows = await page.$$eval("[data-object-menu] button", (els) => els.map((e) => [e.querySelector("span")?.textContent, e.getBoundingClientRect().height]));
    lire("menu", rows.map((r) => `${r[0]}:${r[1]}`).join(","));
    check(JSON.stringify(rows.map((r) => r[0])) === JSON.stringify(["Mettre dans un cadre", "Premier plan", "Arrière-plan", "Exporter la sélection"]) && rows.every((r) => r[1] >= 44), "S7 : « … » : Mettre dans un cadre (OI68), Premier plan, Arrière-plan, Exporter la sélection, 44 px");
    await h.shot("l2-menu-plus.png", "[data-object-menu]");
    await page.keyboard.press("Escape");
    await page.keyboard.press("Control+Shift+g");
    await waitAttr(page, "data-grouped", "0");
    check(true, "S7 : Ctrl+Maj+G dégroupe");
    await page.keyboard.press("Shift+F10");
    const focused = await page.evaluate(() => document.activeElement?.closest("[data-object-bar]") !== null);
    check(focused, "S7 : Maj+F10 met le focus dans la barre");
    const b0 = await attr(page, "data-bounds");
    await page.keyboard.press("ArrowRight");
    check((await attr(page, "data-bounds")) === b0, "S7 : → dans la barre : l'objet ne bouge pas");
    const role = await page.getAttribute(BAR, "role");
    const label = await page.getAttribute(BAR, "aria-label");
    check(role === "toolbar" && label === "Actions de l'élément", "S7 : annoncée « Actions de l'élément, barre d'outils »");
    await page.keyboard.press("Escape");
    check(await page.evaluate(() => document.activeElement?.matches("main.rb-stages") === true), "S7 : Échap rend le focus à la scène (conteneur .rb-stages, jamais body)");
    await page.keyboard.press("?");
    await frames(page);
    check((await page.locator('[data-shortcut-id="object-bar"]').count()) === 1, "S7 : l'Aide liste « Barre de l'élément · Maj+F10 »");
  });

  // S8 — tableau supprimé par la barre ; coller depuis l'îlot contextuel.
  await scenario("S8", async ({ page }) => {
    const h = helpers(page);
    await clickItem(page, "table");
    // OI61 D14 bis : au doigt, la rangée contextuelle du Tableau occupe y 144-252 sous la voie suivante des outils ; avant,
    // tableau en (200, 200) et cadre de (150, 150) ; après, tableau en (200, 262) et cadre parti juste sous la rangée.
    await stageMouse(page).click(200, 262);
    await page.waitForSelector(".rb-table-picker:not([hidden])", { timeout: 5000 });
    await page.click('button[aria-label="3 colonnes, 3 lignes"]');
    await page.keyboard.press("Escape");
    await clickItem(page, "select");
    await marquee(page, [150, 256], [760, 482]); // le tableau 3 × 3 posé en (200, 262), seul objet de la page
    await waitAttr(page, "data-selection", "1");
    check((await h.buttons()).includes("delete"), "S8 : tableau choisi : la barre montre Supprimer");
    const n0 = Number(await attr(page, "data-elements"));
    if (!(await h.press(inBar("delete")))) return;
    await waitAttr(page, "data-elements", String(n0 - 1));
    await page.keyboard.press("Control+z");
    await waitAttr(page, "data-elements", String(n0));
    check(true, "S8 : Supprimer puis Ctrl+Z : le tableau revient");
    await clickItem(page, "rect");
    await h.drag([[900, 500], [1000, 600]]);
    await clickItem(page, "select");
    await tapStage(page, 950, 500);
    await h.press(inBar("copy"));
    await tapStage(page, 1100, 800);
    await waitAttr(page, "data-selection", "0");
    check(!(await page.locator(BAR).isVisible()) && (await page.locator(`[data-island-context] ${act("paste")}`).count()) === 1, "S8 : page vide : barre disparue, « Coller » dans l'îlot contextuel");
    const n1 = Number(await attr(page, "data-elements"));
    await page.click(`[data-island-context] ${act("paste")}`);
    await waitAttr(page, "data-elements", String(n1 + 1));
    await page.keyboard.press("Escape");
    await page.keyboard.press("Control+v");
    await waitAttr(page, "data-elements", String(n1 + 2));
    check(true, "S8 : Coller (bouton) puis Ctrl+V : même résultat");
  });
  // E5 (OH65) — le « rideau » : un rectangle plein cache « Réponse : 42 » ; tiré au doigt vers le bas, le haut, la gauche et
  // la droite, il découvre le texte. La barre ne coupe jamais la boîte du texte et reste collée à la sélection.
  await scenario("E5", async ({ page, cdp }) => {
    const h = helpers(page);
    const stage = await stageBox(page);
    const local = (b) => ({ x: b.x - stage.x, y: b.y - stage.y, width: b.width, height: b.height });
    await clickItem(page, "text");
    await stageMouse(page).click(560, 430);
    await page.keyboard.type("Réponse : 42");
    await page.keyboard.press("Escape");
    await clickItem(page, "select");
    // Un toucher sur les lettres choisit le texte ; sa boîte (largeur fixe du bloc) dépasse les lettres à droite.
    await tapStage(page, 600, 440);
    await waitAttr(page, "data-selection", "1");
    const text = await h.frameBox();
    const t = local(text);
    await page.keyboard.press("Escape");
    // Rideau : 24 px autour du texte, rempli au pot (un toucher dans le coin, loin des lettres).
    const r = { x0: Math.round(t.x - 24), y0: Math.round(t.y - 24), x1: Math.round(t.x + t.width + 24), y1: Math.round(t.y + t.height + 24) };
    await clickItem(page, "rect");
    await h.drag([[r.x0, r.y0], [r.x1, r.y1]]);
    await clickItem(page, "fill");
    await stageMouse(page).click(r.x0 + 8, r.y0 + 8);
    await frames(page);
    await clickItem(page, "select");
    const n = Number(await attr(page, "data-elements"));
    check(n === 2, `E5 : un texte et un rectangle (${n} éléments)`);
    // Centre du rideau : il est dessus, le toucher le prend ; loin des poignées (12 px), donc un déplacement, pas une taille.
    const mid = [Math.round((r.x0 + r.x1) / 2), Math.round((r.y0 + r.y1) / 2)];
    await tapStage(page, ...mid);
    await waitAttr(page, "data-selection", "1");
    const w = r.x1 - r.x0;
    const hh = r.y1 - r.y0;
    const ways = [
      ["bas", [0, hh + 40]],
      ["haut", [0, -(hh + 40)]],
      ["gauche", [-(w + 40), 0]],
      ["droite", [w + 40, 0]],
    ];
    for (const [way, [dx, dy]] of ways) {
      const end = await touchDrag(page, cdp, mid, [mid[0] + dx, mid[1] + dy], { hold: true });
      check(!(await page.locator(BAR).isVisible()), `E5 ${way} : barre cachée pendant le glisser`);
      await end();
      const bar = await h.barBox();
      const f = await h.frameBox();
      check(bar !== null && apart(bar, text), `E5 ${way} : la barre ne coupe pas le texte découvert (texte ${text.x},${text.y},${text.width}×${text.height})`);
      check(apart(f, text), `E5 ${way} : le rideau a quitté le texte`);
      // Collée : au plus 71 px entre la barre et le cadre (« + » à 40 px, gardés sur 22 px, puis 8 px d'écart ; 1 px d'arrondi),
      // et en face du cadre.
      const gap = bar === null ? NaN : bar.y + bar.height <= f.y ? f.y - (bar.y + bar.height) : bar.y - (f.y + f.height);
      const facing = bar !== null && bar.x < f.x + f.width && f.x < bar.x + bar.width;
      check(gap >= 0 && gap <= 71 && facing, `E5 ${way} : la barre reste collée à la sélection (écart ${gap} px)`);
      if (way === "bas") {
        const all = [text, f, ...(bar === null ? [] : [bar])];
        const left = Math.min(...all.map((b) => b.x)) - 40;
        const top = Math.min(...all.map((b) => b.y)) - 40;
        const right = Math.max(...all.map((b) => b.x + b.width)) + 40;
        const bottom = Math.max(...all.map((b) => b.y + b.height)) + 40;
        await h.shot("e5-rideau-bas.png", { x: left, y: top, width: right - left, height: bottom - top });
      }
      // Le rideau revient sur le texte (Ctrl+Z) avant le sens suivant ; il reste choisi.
      await page.keyboard.press("Control+z");
      await frames(page);
      check((await attr(page, "data-selection")) === "1", `E5 ${way} : le rideau reste choisi après Ctrl+Z`);
      const back = await h.frameBox();
      check(Number.isFinite(back.x + back.y) && Math.abs(back.x - (stage.x + r.x0)) <= 2 && Math.abs(back.y - (stage.y + r.y0)) <= 2, `E5 ${way} : Ctrl+Z remet le rideau sur le texte`);
    }
  });
} catch (e) {
  failed = true;
  console.error(e instanceof Echec ? e.message : e);
} finally {
  await browser.close();
  server.close();
}
console.log(failed ? "barre-objet : ÉCHEC" : "barre-objet : OK");
process.exit(failed ? 1 : 0);
