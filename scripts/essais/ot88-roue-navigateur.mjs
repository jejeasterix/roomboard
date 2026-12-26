#!/usr/bin/env node
// OT88 : roue du tirage en relief, en grand sur le tableau (docs/plans/ot88-roue-relief-cadrage.md, S1 à S5). Application construite
// servie en local, Chromium sans tête, au doigt. Le hasard n'est pas fixé : la part vue sous le repère est lue sur l'image (sa
// teinte, et le nom écrit en haut du disque), puis comparée au nom donné. Aucune durée n'est jugée ; un contrôle « elle tourne »
// a les trois secondes et demie de la rotation pour lire.
// Usage : node scripts/essais/ot88-roue-navigateur.mjs [--dist <build>] [--seul <motif>]
import { Echec, frames, item, loadPlaywright, serve } from "./commun.mjs";
import { attr, newPage, tapAt, touchDrag } from "./gestes.mjs";

const argv = process.argv.slice(2);
const flag = (name) => { const i = argv.indexOf(name); return i < 0 ? undefined : argv[i + 1]; };
const dist = flag("--dist");
const seul = flag("--seul");
const pw = await loadPlaywright();
if (!pw) { console.error("Playwright absent (cache npx)"); process.exit(2); }
const server = await serve(dist ? { dist } : {});
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await pw.chromium.launch({ args: ["--no-sandbox", "--disable-lcd-text", "--force-color-profile=srgb"] });
let failed = false;
const check = (cond, msg) => { if (!cond) throw new Echec(`échec — ${msg}`); console.log(`ok — ${msg}`); };
const lire = (label, v) => console.log(`lu — ${label}=${v}`);
const NAMES = "Alice Bruno Chloé David Emma Farid Gabriel Hana Inès Jules Karim Léa Manon Noé Olivia Paul Quentin Rose Sacha Théo Ulysse Violette William Yasmine".split(" ");
const DRAW = '[data-class-window="draw"]';
const box = (page, sel) => page.locator(sel).first().boundingBox();
const tap = async (page, sel) => { const l = page.locator(sel).first(); await l.waitFor({ state: "visible", timeout: 15000 }); const b = await l.boundingBox(); await tapAt(page, b.x + b.width / 2, b.y + b.height / 2); await frames(page); };
const text = async (page, sel) => ((await page.locator(sel).first().textContent()) ?? "").replace(/\s+/g, " ").trim();
const data = (page, key) => page.evaluate((k) => document.querySelector("[data-wheel]")?.dataset[k] ?? null, key);
const look = (page, want) => page.waitForFunction((w) => document.querySelector("[data-wheel]")?.dataset.look === w, want, { timeout: 60000 });
const stopped = (page) => page.waitForFunction(() => document.querySelector("[data-wheel]")?.dataset.turning === "0", null, { timeout: 60000 });
const big = (page) => page.evaluate(() => document.querySelector("[data-wheel-board] [data-wheel]") !== null);
async function openTile(page, id) {
  await tap(page, item("class-tools"));
  await page.waitForSelector("[data-class-tools]");
  if ((await page.locator(`[data-class-tool="${id}"]`).count()) === 0) await tap(page, '[data-class-tab="classe"]');
  await tap(page, `[data-class-tool="${id}"]`);
}
const openNames = async (page, names) => {
  await page.fill("[data-draw-names]", names.join("\n"));
  await page.evaluate(() => document.activeElement?.blur());
  await frames(page);
};
/** Colle un nom de plus, la fenêtre en vue Roue. */
const pasteName = async (page) => {
  await page.evaluate((s) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData("text/plain", "Zoé");
    document.querySelector(s).dispatchEvent(new ClipboardEvent("paste", { clipboardData, bubbles: true, cancelable: true }));
  }, DRAW);
  await frames(page);
};
async function openDraw(page, names = NAMES) {
  await openTile(page, "name-draw");
  await page.waitForSelector(DRAW);
  await openNames(page, names);
}
/** Teintes, dans l'ordre des parts (chance/wheel.ts, `partTone`). */
const toneOf = (k, n) => (n % 3 === 1 && k === n - 1 ? 1 : k % 3);
/** Teinte de la part sous le repère, lue sur l'image de chaque côté de lui, tout au bord du disque. */
const toneSeen = async (page) => {
  await page.waitForTimeout(250); // entrée de la carte du nom
  const b = await box(page, "[data-wheel]");
  const parts = Number(await data(page, "parts"));
  const png = (await page.screenshot({ clip: b, animations: "disabled", caret: "hide" })).toString("base64");
  return page.evaluate(async ([src, parts]) => {
    const image = new Image();
    image.src = `data:image/png;base64,${src}`;
    await image.decode();
    const c = document.createElement("canvas");
    [c.width, c.height] = [image.width, image.height];
    const g = c.getContext("2d");
    g.drawImage(image, 0, 0);
    const unit = c.width / 220;
    const near = [-1, 1].map((side) => {
      const a = (side * 0.36 * 2 * Math.PI) / parts;
      const [r, v, bl] = g.getImageData(Math.round((110 + 92 * Math.sin(a)) * unit), Math.round((110 - 92 * Math.cos(a)) * unit), 1, 1).data;
      const far = [[0x60, 0x44, 0xeb], [0xdc, 0xd8, 0xec], [0x33, 0x40, 0x58]].map((t) => Math.hypot(t[0] - r, t[1] - v, t[2] - bl));
      return far.indexOf(Math.min(...far));
    });
    return near[0] === near[1] ? near[0] : `${near[0]} et ${near[1]}`;
  }, [png, parts]);
};
/** Note l'angle (degrés depuis midi) de chaque nom écrit sur une image, dans l'ordre. */
const watchLabels = () => {
  window.__ecrits = [];
  const { fillText } = CanvasRenderingContext2D.prototype;
  CanvasRenderingContext2D.prototype.fillText = function (t, ...a) {
    const { e, f } = this.getTransform();
    window.__ecrits.push({ t, deg: (Math.atan2(e - this.canvas.width / 2, this.canvas.height / 2 - f) * 180) / Math.PI });
    return fillText.call(this, t, ...a);
  };
};
/** Nom écrit sous le repère à la dernière image ; chaque nom est écrit deux fois (creux, puis encre). */
const labelOnTop = (page) => page.evaluate(() => {
  const last = window.__ecrits.slice(-2 * Number(document.querySelector("[data-wheel]").dataset.parts));
  const straight = new DOMMatrix(getComputedStyle(document.querySelector("[data-wheel-disc]")).transform);
  return Math.abs(straight.b) > 1e-3 ? "disque de travers" : last.reduce((a, l) => (Math.abs(l.deg) < Math.abs(a.deg) ? l : a)).t;
});
/** Boutons cachés, hors de l'écran ou couverts. */
const unreachable = (page) => page.$$eval(`${DRAW} button, ${DRAW} [data-draw-unique]`, (els) => els.flatMap((e) => {
  const b = e.getBoundingClientRect();
  const inside = b.width > 0 && b.left >= 0 && b.top >= 0 && b.right <= innerWidth && b.bottom <= innerHeight;
  const spots = [[b.left + 4, b.top + 4], [b.right - 4, b.bottom - 4], [b.left + b.width / 2, b.top + b.height / 2]];
  const seen = inside && spots.slice(e.matches("input") ? 2 : 0).every(([x, y]) => { const t = document.elementFromPoint(x, y); return t !== null && (e === t || e.contains(t)); });
  return seen ? [] : [e.textContent || e.getAttribute("aria-label") || "case"];
}));

const jobs = [];
/** `said` : message attendu dans la console (three annonce lui-même que WebGL manque). */
const scenario = (name, run, { said, ...opts } = {}) => {
  if (seul !== undefined && !name.includes(seul)) return;
  jobs.push(async () => {
    const s = await newPage(browser, base, { scale: 1, size: { width: 1280, height: 800 }, ...opts });
    try {
      await run(s);
      const errors = s.errors.filter((e) => said === undefined || !said.test(e));
      check(errors.length === 0, `${name} : aucune erreur dans la page${errors.length ? ` (${errors.join(" | ")})` : ""}`);
    } finally {
      await s.ctx.close();
    }
  });
};

scenario("S1", async ({ page }) => {
  const before = await attr(page, "data-elements");
  await openDraw(page);
  await tap(page, "[data-draw-view]");
  await look(page, "relief");
  check(await big(page), "S1 : « Roue » sort la roue sur le tableau");
  const w = await box(page, "[data-wheel]");
  lire("côté de la grande roue (px)", Math.round(w.width));
  check(w.width > 500, "S1 : la roue prend la hauteur libre du tableau");
  const over = await page.evaluate(() => {
    const b = document.querySelector("[data-wheel]").getBoundingClientRect();
    const [x, y, r] = [b.x + b.width / 2, b.y + b.height / 2, (b.width * 108) / 220];
    return [...document.querySelectorAll('[data-toolbar], .rb-island, [data-options], [data-island-context], .rb-cw')].map((e) => [e, e.getBoundingClientRect()])
      .filter(([, z]) => z.width > 0 && Math.hypot(Math.max(z.left - x, 0, x - z.right), Math.max(z.top - y, 0, y - z.bottom)) < r - 1).map(([e]) => e.className || e.tagName);
  });
  check(over.length === 0, `S1 : ni barre, ni panneau, ni fenêtre sur la roue (${over.join(", ") || "aucun"})`);
  let left = [...NAMES];
  for (let i = 1; i <= 3; i++) {
    await tap(page, "[data-draw-go]");
    check((await data(page, "turning")) === "1" && (await text(page, "[data-draw-result]")) === "" && (await page.locator("[data-wheel-name]").count()) === 0, `S1 : lancer ${i} : aucun nom pendant la rotation`);
    await stopped(page);
    const name = await text(page, "[data-draw-result]");
    check(left.includes(name) && (await text(page, "[data-wheel-name]")) === name, `S1 : lancer ${i} : un nom restant, écrit en gros sur la roue`);
    const want = toneOf(left.indexOf(name), left.length);
    const got = await toneSeen(page);
    check(got === want, `S1 : lancer ${i} : la part sous le repère est celle de ce nom (teinte ${got}, attendue ${want})`);
    check((await labelOnTop(page)) === name, `S1 : lancer ${i} : ce nom est écrit sous le repère`);
    left = left.filter((n) => n !== name);
  }
  await tap(page, "[data-draw-go]");
  await page.keyboard.press("e"); // autre outil : le document bouge, pas les noms
  check((await data(page, "turning")) === "1", "S1 : changer d'outil n'arrête pas la roue");
  await stopped(page);
  const kept = await text(page, "[data-draw-result]");
  await page.keyboard.press("p");
  await frames(page);
  check(left.includes(kept) && (await text(page, "[data-wheel-name]")) === kept && (await labelOnTop(page)) === kept, "S1 : elle donne son nom, et le garde sous le repère");
  const card = await box(page, "[data-wheel-name]");
  const size = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector("[data-wheel-name]")).fontSize));
  lire("lettres du nom tiré (px)", Math.round(size));
  check(size >= 48 && card.x >= 0 && card.y + card.height <= 800, "S1 : nom d'au moins 48 px, dans l'écran");
  check((await attr(page, "data-elements")) === before, "S1 : rien n'est écrit sur la page");
}, { init: watchLabels });

scenario("S2", async ({ page, cdp }) => {
  await page.keyboard.press("p");
  const before = await attr(page, "data-elements");
  await openDraw(page);
  await tap(page, "[data-draw-view]");
  await look(page, "relief");
  const w = await box(page, "[data-wheel]");
  const [x, y] = [w.x + w.width / 2, w.y + w.height / 2];
  const st = await box(page, ".rb-stages");
  await touchDrag(page, cdp, [x - 120 - st.x, y - st.y], [x + 120 - st.x, y + 60 - st.y], { steps: 4 });
  check((await data(page, "turning")) === "1", "S2 : balayer la grande roue la lance");
  await stopped(page);
  const name = await text(page, "[data-draw-result]");
  check(NAMES.includes(name), "S2 : elle s'arrête sur un nom de la liste");
  await tapAt(page, w.x + 4, w.y + w.height - 4); // coin du carré, hors du disque
  await frames(page);
  check(!(await big(page)) && (await page.locator(`${DRAW} [data-wheel]`).count()) === 1, "S2 : toucher à côté range la roue dans la fenêtre");
  check((await text(page, "[data-wheel-name]")) === name, "S2 : le nom reste sur la petite roue");
  check((await attr(page, "data-elements")) === before, "S2 : aucun trait sur la page");
  const count = () => text(page, "[data-draw-count]");
  await pasteName(page);
  check((await count()) === "25" && (await data(page, "parts")) === "25", "S2 : un nom collé après un tirage : la roue a une part par nom");
  await tap(page, "[data-draw-big]");
  await page.locator("[data-wheel]").focus();
  await page.keyboard.press("Tab");
  check(await page.evaluate((s) => document.activeElement?.closest(s) !== null, DRAW), "S2 : Tab va de la grande roue à sa fenêtre");
  await page.locator("[data-wheel]").focus();
  await page.keyboard.press("Escape");
  await frames(page);
  check(!(await big(page)) && (await page.locator(DRAW).count()) === 1, "S2 : Échap sur la grande roue la range, la fenêtre reste");
});

scenario("S2 présentation", async ({ page }) => {
  await openDraw(page);
  await tap(page, "[data-draw-view]");
  await look(page, "relief");
  const mode = () => page.evaluate(() => document.querySelector(".rb-layout")?.dataset.mode ?? null);
  const before = await box(page, "[data-wheel]");
  await page.keyboard.press("Control+Shift+Enter");
  await page.waitForFunction(() => document.querySelector(".rb-layout")?.dataset.mode === "present", null, { timeout: 15000 });
  await page.waitForTimeout(500);
  check((await big(page)) && (await box(page, "[data-wheel]")).width > before.width, "S2 : en présentation, la roue reste et prend la place des barres");
  await page.locator("[data-wheel]").focus();
  await page.keyboard.press("Escape");
  await frames(page);
  check(!(await big(page)) && (await mode()) === "present", "S2 : en présentation, Échap sur la roue la range sans quitter");
});

scenario("S3", async ({ page }) => {
  await openDraw(page);
  await openTile(page, "dice");
  await page.waitForSelector('[data-class-window="dice"]');
  await tap(page, "[data-draw-view]");
  await look(page, "relief");
  await tap(page, "[data-draw-go]");
  check((await data(page, "turning")) === "1", "S3 : la roue tourne");
  await page.locator("[data-dice-roll]").click({ noWaitAfter: true });
  const dice = (want) => page.waitForFunction((w) => document.querySelector("[data-dice-table]")?.dataset.phase === w, want, { timeout: 60000 });
  await dice("rolling");
  const name = await text(page, "[data-draw-result]");
  check(NAMES.includes(name) && !(await big(page)), "S3 : jeter les dés : la roue rentre dans sa fenêtre et donne son nom");
  // Pendant que les dés roulent, la petite roue se lance : deux dessins sur le même rendu.
  await page.locator("[data-draw-go]").click({ noWaitAfter: true });
  await dice("rested");
  check(/\d \+ \d = \?/.test(await text(page, "[data-dice-calc]")), "S3 : les dés s'arrêtent et posent leur question");
  await stopped(page);
  check(NAMES.includes(await text(page, "[data-draw-result]")) && (await data(page, "look")) === "relief", "S3 : la roue lancée pendant le jet donne son nom, toujours en relief");
  await tap(page, "[data-draw-big]");
  await page.waitForTimeout(400);
  check((await big(page)) && (await page.locator("[data-dice-table]").count()) === 0, "S3 : sortir la roue range les dés");
  check((await text(page, "[data-dice-calc]")) !== "", "S3 : le résultat des dés reste dans leur fenêtre");
  await tap(page, "[data-draw-go]");
  await page.waitForTimeout(500);
  await page.locator("[data-dice-roll]").click();
  await dice("rested");
  check(!(await big(page)), "S3 : et les dés reprennent le tableau");
}, { size: { width: 1920, height: 1080 } });

for (const [width, height] of [[1280, 800], [960, 540], [820, 1180]]) scenario(`S4 ${width} × ${height}`, async ({ page }) => {
  await openDraw(page);
  const at = `S4 ${width} × ${height}`;
  const all = async (what) => { const l = await unreachable(page); check(l.length === 0, `${at}, ${what} : tous les boutons visibles et touchables (${l.join(", ") || "aucun caché"})`); };
  await all("liste");
  const long = "Marie-Charlotte Dupont-Lefèvre";
  await openNames(page, [long]);
  await tap(page, "[data-draw-go]");
  check((await text(page, "[data-draw-result]")) === long, `${at} : nom long tiré en vue Liste`);
  await all("nom long tiré, liste épuisée");
  const spill = await page.evaluate(() => { const o = document.querySelector("[data-draw-result]"); return o.scrollWidth > o.clientWidth + 1 || o.scrollHeight > o.clientHeight + 4; }); // 4 : jambages
  check(!spill, `${at} : le nom long tient dans sa place`);
  await openNames(page, NAMES);
  await tap(page, "[data-draw-view]");
  await look(page, "relief");
  await page.waitForTimeout(100);
  await all("grande roue");
  await tap(page, "[data-draw-big]");
  await all("petite roue");
  lire(`côté de la petite roue, ${width} × ${height} (px)`, Math.round((await box(page, "[data-wheel]")).width));
  await tap(page, "[data-draw-new]"); // deux listes : le choix de liste s'ajoute
  await page.waitForSelector("[data-draw-list]");
  await all("deux listes");
}, { size: { width, height } });

scenario("S5 mouvement réduit", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openDraw(page);
  await tap(page, "[data-draw-view]");
  await look(page, "relief");
  await tap(page, "[data-draw-go]");
  const name = await text(page, "[data-draw-result]");
  check((await data(page, "turning")) === "0" && NAMES.includes(name), "S5 : mouvement réduit : nom aussitôt");
  const want = toneOf(NAMES.indexOf(name), NAMES.length);
  check((await toneSeen(page)) === want, "S5 : mouvement réduit : la bonne part sous le repère");
});
scenario("S5 sans 3D", async ({ page }) => {
  await openDraw(page);
  await tap(page, "[data-draw-view]");
  await look(page, "flat");
  check((await big(page)) && (await page.locator("[data-wheel] [data-part]").count()) === NAMES.length, "S5 : sans 3D : la roue plate, en grand, une part par nom");
  await tap(page, "[data-wheel]");
  check((await data(page, "turning")) === "1", "S5 : sans 3D : toucher la roue la lance");
  await stopped(page);
  check(NAMES.includes(await text(page, "[data-wheel-name]")), "S5 : sans 3D : le nom en gros");
}, {
  said: /Error creating WebGL context/,
  init: () => {
    const real = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind, ...a) { return String(kind).includes("webgl") ? null : real.call(this, kind, ...a); };
  },
});

try {
  // Deux à la fois : sans carte graphique, un rendu de plus ralentit les autres.
  const lane = async () => { for (let j = jobs.shift(); j !== undefined; j = jobs.shift()) await j(); };
  const ends = await Promise.allSettled([lane(), lane()]);
  for (const e of ends) if (e.status === "rejected") throw e.reason;
} catch (e) {
  failed = true;
  console.error(e instanceof Echec ? e.message : e);
} finally {
  await browser.close();
  server.close();
}
console.log(failed ? "ot88-roue : ÉCHEC" : "ot88-roue : OK");
process.exit(failed ? 1 : 0);
