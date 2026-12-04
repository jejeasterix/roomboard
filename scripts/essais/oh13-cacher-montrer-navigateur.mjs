#!/usr/bin/env node
// OH13 : rideau, projecteur, loupe (cadrage docs/plans/oh13-cacher-montrer-cadrage.md, § 6, S1 à S6). Application
// construite servie en local, Chromium sans tête, 1 280 × 900, `deviceScaleFactor` 2 ; au doigt (CDP touch) d'abord, au
// clavier ensuite. État relu par `roomboard state`. `OH13_CAPTURES=<dossier>` (ou `--captures <dossier>`) : captures 2x.
// Code de sortie : 0 réussi, 1 échec, 2 outil absent.
// Usage : node scripts/essais/oh13-cacher-montrer-navigateur.mjs [--dist <build>] [--captures <dossier>]
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { deflateSync } from "node:zlib";
import { dropFile, Echec, frames, item, loadPlaywright, serve, stageBox, TAB } from "./commun.mjs";
import { BIN, newPage, pixelAt, tapAt, touchDrag, waitAttr } from "./gestes.mjs";
import { makeFlipchart } from "./fabriques/flipchart.mjs";

const argv = process.argv.slice(2);
const flag = (name) => { const i = argv.indexOf(name); return i < 0 ? undefined : argv[i + 1]; };
const dist = flag("--dist");
const only = flag("--seulement")?.split(",");
const captures = flag("--captures") ?? process.env.OH13_CAPTURES;
const pw = await loadPlaywright();
if (!pw) { console.error("Playwright absent (cache npx)"); process.exit(2); }
if (captures) mkdirSync(captures, { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), "oh13-"));
const server = await serve(dist ? { dist } : {});
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await pw.chromium.launch({ args: ["--no-sandbox", "--disable-lcd-text", "--force-color-profile=srgb"] });
let failed = false;
const t0 = Date.now();
const check = (cond, msg) => { if (!cond) throw new Echec(`échec — ${msg}`); console.log(`ok — ${msg}`); };
const lire = (label, v) => console.log(`lu — ${label}=${v}`);
const center = async (page, sel) => { const b = await page.locator(sel).first().boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
const tap = async (page, sel) => tapAt(page, ...(await center(page, sel)));
const shotPage = async (page, name) => {
  if (!captures) return;
  await page.screenshot({ path: join(captures, `${name}.png`), animations: "disabled", caret: "hide" });
  console.log(`capture : ${join(captures, `${name}.png`)}`);
};
const openTool = async (page, id) => {
  lire(`bouton class-tools (${id})`, (await center(page, item("class-tools"))).map(Math.round).join(","));
  await tap(page, item("class-tools"));
  // Diagnostic (OJ15-R) : menu des outils de classe absent après le toucher (vu sur GitHub, pas sur la VM) : ce qui est sous le doigt.
  await page.locator(`[data-class-tool="${id}"]`).first().waitFor({ state: "visible", timeout: 15000 }).catch(async (e) => {
    const [x, y] = await center(page, item("class-tools"));
    const sous = await page.evaluate(([px, py]) => document.elementsFromPoint(px, py).slice(0, 4).map((el) =>
      `${el.tagName.toLowerCase()}${el.id ? "#" + el.id : ""}${typeof el.className === "string" && el.className.trim() ? "." + el.className.trim().split(/\s+/).join(".") : ""}`).join(" > "), [x, y]);
    const etat = () => page.evaluate(() => {
      const btn = document.querySelector('button[data-item="class-tools"]');
      const outils = [...document.querySelectorAll("[data-class-tool]")];
      const ouverts = [...document.querySelectorAll("[role=menu], [role=dialog], [popover], [data-options], [data-island-context]")]
        .filter((el) => el.getBoundingClientRect().width > 0).map((el) => `${el.tagName.toLowerCase()}${el.getAttribute("role") ? "[role=" + el.getAttribute("role") + "]" : ""}${el.hasAttribute("data-options") ? "[data-options]" : ""}${el.hasAttribute("data-island-context") ? "[data-island-context]" : ""}`);
      return `bouton aria-expanded=${btn?.getAttribute("aria-expanded")} aria-pressed=${btn?.getAttribute("aria-pressed")}, [data-class-tool] : ${outils.length} (${outils.filter((o) => o.getBoundingClientRect().width > 0).length} visibles), ouverts : ${ouverts.join(" ")}, focus : ${document.activeElement?.tagName}, outil ${document.querySelector("#stage")?.getAttribute("data-tool")}`;
    });
    console.log(`lu — diagnostic openTool(${id}) : bouton class-tools au point ${Math.round(x)},${Math.round(y)}, sous le doigt : ${sous} ; ${await etat()}`);
    await tapAt(page, x, y);
    await page.waitForTimeout(1500);
    console.log(`lu — diagnostic openTool(${id}) : après un second toucher : ${await etat()}`);
    throw e;
  });
  await tap(page, `[data-class-tool="${id}"]`);
  await frames(page);
};
/** Pages lues par `roomboard state` : rideau, projecteur, éléments. */
function pagesOf(file) {
  const r = spawnSync("node", [BIN, "run", file, "--ops", "-"], { encoding: "utf8", input: `${JSON.stringify({ op: "state" })}\n` });
  if (r.status !== 0) throw new Echec(`roomboard state : code ${r.status} ${r.stderr}`);
  const line = r.stdout.split("\n").filter((l) => l !== "").map((l) => JSON.parse(l)).find((l) => l.state);
  if (!line) throw new Echec(`roomboard state : aucune ligne state (${r.stdout.slice(0, 200)})`);
  return line.state.pages.map((p) => ({ ...p.page, elements: p.elements }));
}
async function save(page, name) {
  const dl = page.waitForEvent("download");
  await page.keyboard.press("ControlOrMeta+s");
  const file = join(tmp, name);
  await (await dl).saveAs(file);
  return file;
}
/** Rouvre un fichier par Ctrl+O (sélecteur du repli web) : il s'ouvre dans un onglet de plus, qui devient l'actif. */
async function reopen(page, file) {
  const n = await page.locator(TAB).count();
  const chooser = page.waitForEvent("filechooser");
  await page.keyboard.press("ControlOrMeta+o");
  await (await chooser).setFiles(file);
  await page.waitForFunction(([sel, k]) => document.querySelectorAll(sel).length === k, [TAB, n + 1], { timeout: 30000 });
  await page.waitForTimeout(600);
  await frames(page);
  await frames(page);
}
const curtainBox = (page) => page.locator("[data-cover-curtain]").first().boundingBox();
const focusAttr = (page, a) => page.evaluate((n) => document.activeElement?.getAttribute(n), a);

async function scenario(name, run) {
  const s = await newPage(browser, base, { scale: 2 });
  try {
    await run(s);
    check(s.errors.length === 0, `${name} : aucune erreur dans la page${s.errors.length ? ` (${s.errors.join(" | ")})` : ""}`);
  } finally {
    await s.ctx.close();
  }
}
/** Rejoue un scénario une fois s'il échoue (délai du navigateur), sans rien relever. */
async function once(name, run) {
  if (only && !only.includes(name)) return;
  try { await scenario(name, run); } catch (e) {
    if (!(e instanceof Echec)) throw e;
    console.log(`rejeu — ${name} : ${e.message}`);
    await scenario(name, run);
  }
}

try {
  // S1 : rideau tiré au doigt, retrouvé après enregistrement et réouverture.
  await once("S1", async ({ page, cdp }) => {
    const st = await stageBox(page);
    await page.keyboard.press("7"); // Crayon : une réponse écrite au bas de la page, avant de la cacher
    // OI61 D14 bis : au doigt, le panneau d'options du Crayon commence sous la voie suivante des outils (y 144) et finit
    // vers 760 : avant, le trait partait de x 200 (sous le panneau) ; après, de x 400, à droite du panneau, même hauteur.
    await touchDrag(page, cdp, [400, st.height - 200], [620, st.height - 190]);
    await openTool(page, "curtain");
    const full = await curtainBox(page);
    lire("rideau lancé", `${Math.round(full.width)}x${Math.round(full.height)}`);
    check(Math.round(full.width) === Math.round(st.width) && Math.round(full.height) === Math.round(st.height), "S1 : Rideau : la page est couverte");
    await shotPage(page, "rideau-ferme");
    // Scénario d'origine : on tire le bord du haut ; la poignée du haut descend sous les onglets et la barre d'outils (#25).
    const hb = await page.locator('[data-cover-handle="top"]').boundingBox();
    lire("poignée du haut", `${Math.round(hb.width)}x${Math.round(hb.height)}`);
    check(hb.width >= 48 && hb.height >= 48, "S1 : poignée du haut ≥ 48 px");
    const libre = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest("[data-cover-handle]")?.getAttribute("data-cover-handle") ?? null, [hb.x + hb.width / 2, hb.y + hb.height / 2]);
    check(libre === "top", "S1 : la poignée du haut est libre au doigt (rien ne la recouvre)");
    const full0 = pagesOf(await save(page, "s1-plein.roomboard"))[0].curtain;
    lire("rideau plein enregistré", JSON.stringify(full0));
    const [hx, hy] = [hb.x + hb.width / 2 - st.x, hb.y + hb.height / 2 - st.y];
    await touchDrag(page, cdp, [hx, hy], [hx, st.height / 2]);
    const half = await curtainBox(page);
    lire("bord du haut après le glisser (px)", Math.round(half.y - st.y));
    check(Math.abs(half.y - st.y - st.height / 2) < 6, "S1 : le haut se découvre, le rideau reste là où on le lâche");
    await shotPage(page, "rideau-tire-a-mi-page-doigt");
    check(await page.locator('[data-cover-bar="curtain"] button').count() >= 1, "S1 : la barre du rideau est là");
    await shotPage(page, "rideau-avec-sa-barre");
    // Un trait au crayon : dans la zone découverte il est posé, dans la zone couverte il ne l'est pas.
    await page.keyboard.press("7"); // Crayon
    await touchDrag(page, cdp, [700, 250], [900, 270]);
    const f1 = await save(page, "s1-a.roomboard");
    lire("éléments après le trait du haut", pagesOf(f1)[0].elements.map((e) => e.kind).join(","));
    check(pagesOf(f1)[0].elements.length === 2, "S1 : un trait écrit dans la zone découverte (en haut) est posé");
    await touchDrag(page, cdp, [700, st.height - 100], [900, st.height - 80]);
    const f2 = await save(page, "s1-b.roomboard");
    check(pagesOf(f2)[0].elements.length === 2, "S1 : un trait sur la zone couverte (en bas) n'est pas posé");
    await page.keyboard.press("ControlOrMeta+z");
    await frames(page);
    check(Math.abs((await curtainBox(page)).height - half.height) < 1, "S1 : Ctrl+Z : le rideau ne bouge pas");
    const f3 = await save(page, "s1-c.roomboard");
    check(pagesOf(f3)[0].elements.length === 1, "S1 : Ctrl+Z : le trait part");
    const cur = pagesOf(f3)[0].curtain;
    lire("rideau enregistré", JSON.stringify(cur));
    check(cur != null && typeof cur.top === "number" && cur.top !== full0?.top, "S1 : enregistré avec la page, bord du haut tiré");
    await reopen(page, f3);
    check(Math.abs((await curtainBox(page)).height - half.height) < 3, "S1 : rouvert, le rideau est au même endroit");
    // F1 : bords bornés à la vue : ↓ répété (Maj : grand pas) s'arrête au bas ; la poignée reste montée, focalisée, dans la vue.
    await page.locator('[data-cover-handle="top"]').focus();
    for (let i = 0; i < 12; i++) await page.keyboard.press("Shift+ArrowDown");
    await frames(page);
    const hz = await page.locator('[data-cover-handle="top"]').boundingBox();
    const cz = await curtainBox(page);
    lire("bord du haut au bout du ↓ : poignée (px), hauteur couverte", `${Math.round(hz.y - st.y)} ${cz === null ? 0 : Math.round(cz.height)}`);
    check((await focusAttr(page, "data-cover-handle")) === "top" && hz.y >= st.y && hz.y + hz.height <= st.y + st.height, "S1 : ↓ répété : le bord s'arrête au bas de la vue, sa poignée reste focalisée et dans la vue");
    check(cz === null || cz.height < 1, "S1 : bord du haut au bas de la vue : plus rien n'est couvert");
  });

  // S2 : rideau au clavier.
  await once("S2", async ({ page }) => {
    await page.keyboard.press("?");
    await frames(page);
    const grp = page.locator('[data-group="Rideau, projecteur et loupe"]');
    check((await grp.count()) >= 1, "S2 : l'Aide a sa section « Rideau, projecteur et loupe »");
    await grp.first().scrollIntoViewIfNeeded();
    await shotPage(page, "aide-rideau-projecteur-loupe");
    await page.keyboard.press("Escape");
    await frames(page);
    await page.keyboard.press("Alt+r");
    await frames(page);
    check((await focusAttr(page, "data-cover-handle")) === "top", "S2 : Alt+R : page couverte, focus sur la poignée du haut");
    const y0 = (await curtainBox(page)).y;
    for (let i = 0; i < 5; i++) await page.keyboard.press("ArrowDown");
    await frames(page);
    const dy = (await curtainBox(page)).y - y0;
    lire("bord du haut après ↓×5 (px)", Math.round(dy));
    check(Math.abs(dy - 100) < 2, "S2 : ↓ cinq fois : le bord descend de 5 pas (100 px)");
    const w0 = (await curtainBox(page)).width;
    await page.keyboard.press("Tab");
    await page.keyboard.press("ArrowLeft");
    await frames(page);
    check((await curtainBox(page)).width < w0, "S2 : Tab puis ← : le bord droit recule");
    await shotPage(page, "rideau-clavier");
    await page.keyboard.press("Escape");
    await frames(page);
    check((await page.locator("[data-cover-curtain]").count()) === 0, "S2 : Échap : le rideau est retiré");
    await page.keyboard.press("t");
    await waitAttr(page, "data-tool", "text");
    const st = await stageBox(page);
    await page.mouse.click(st.x + 640, st.y + 450);
    await page.waitForSelector("#texte-edition", { state: "visible", timeout: 5000 });
    await frames(page);
    await page.keyboard.type("ab");
    await page.keyboard.press("Alt+r");
    await frames(page);
    check((await page.locator("[data-cover-curtain]").count()) === 0, "S2 : Alt+R dans un texte en cours : rien");
  });

  // S3 : projecteur au doigt puis au clavier, enregistré.
  await once("S3", async ({ page, cdp }) => {
    const st = await stageBox(page);
    await openTool(page, "spotlight");
    check((await page.locator("[data-cover-shade] path").count()) === 1, "S3 : Projecteur : tout s'assombrit sauf un rond");
    await shotPage(page, "projecteur-rond"); // avant le crayon : le panneau « Trait » n'y paraît pas
    await page.keyboard.press("7"); // Crayon, avant le projecteur : dans la zone éclairée, l'outil actif agit (F1)
    const b0 = await page.locator("[data-cover-spot]").boundingBox();
    // F1 : on glisse la zone par sa poignée de déplacement (au bord, 48 px).
    const g0 = await page.locator("[data-cover-spot-move]").boundingBox();
    lire("poignée de déplacement", `${Math.round(g0.width)}x${Math.round(g0.height)}`);
    check(g0.width >= 48 && g0.height >= 48, "S3 : poignée de déplacement ≥ 48 px");
    const gc = [g0.x + g0.width / 2 - st.x, g0.y + g0.height / 2 - st.y];
    await touchDrag(page, cdp, gc, [gc[0] + 120, gc[1]]);
    const b1 = await page.locator("[data-cover-spot]").boundingBox();
    check(Math.abs(b1.x - b0.x - 120) < 3, "S3 : glisser par sa poignée : il suit");
    // F1 : dans la zone éclairée, le crayon écrit et le laser montre sa traînée ; le projecteur ne bouge pas.
    const c1 = [b1.x + b1.width / 2 - st.x, b1.y + b1.height / 2 - st.y];
    await touchDrag(page, cdp, [c1[0] - 60, c1[1] + 20], [c1[0] + 40, c1[1] + 40]);
    const fz = await save(page, "s3-trait.roomboard");
    lire("éléments après le trait dans la zone éclairée", pagesOf(fz)[0].elements.length);
    check(pagesOf(fz)[0].elements.length === 1, "S3 : crayon dans la zone éclairée : le trait est posé");
    check(Math.abs((await page.locator("[data-cover-spot]").boundingBox()).x - b1.x) < 1, "S3 : crayon dans la zone éclairée : le projecteur ne bouge pas");
    await page.locator("#stage").focus();
    await page.keyboard.press("k"); // laser
    const lp = [Math.round(c1[0] + 20), Math.round(c1[1] - 40)];
    const avant = await pixelAt(page, ...lp);
    const endL = await touchDrag(page, cdp, [lp[0] - 80, lp[1]], [lp[0] + 10, lp[1]], { hold: true });
    const sous = await pixelAt(page, ...lp);
    await endL();
    lire("pixel de la zone éclairée avant, sous le laser", `${avant.join(",")} ${sous.join(",")}`);
    check(sous.join(",") !== avant.join(","), "S3 : laser dans la zone éclairée : sa traînée se voit");
    check(Math.abs((await page.locator("[data-cover-spot]").boundingBox()).x - b1.x) < 1, "S3 : laser dans la zone éclairée : le projecteur ne bouge pas");
    const h = await page.locator("[data-cover-spot-handle]").boundingBox();
    lire("poignée du projecteur", `${Math.round(h.width)}x${Math.round(h.height)}`);
    check(h.width >= 48 && h.height >= 48, "S3 : poignée du projecteur ≥ 48 px");
    const hc = [h.x + h.width / 2 - st.x, h.y + h.height / 2 - st.y];
    await touchDrag(page, cdp, hc, [hc[0] + 60, hc[1] + 60]);
    check((await page.locator("[data-cover-spot]").boundingBox()).width > b1.width, "S3 : tirer sa poignée : il grandit");
    await tap(page, "[data-cover-shape]");
    check((await page.getAttribute("[data-cover-spot]", "data-shape")) === "rect", "S3 : pastille : rectangle");
    await page.locator("[data-cover-shade-range]").focus();
    await page.keyboard.press("End"); // curseur au bout : 100 %
    await page.waitForTimeout(300);
    await frames(page);
    lire("curseur Ombre", await page.locator("[data-cover-shade-range]").inputValue());
    lire("ombre", await page.getAttribute("[data-cover-shade] path", "fill-opacity"));
    check((await page.getAttribute("[data-cover-shade] path", "fill-opacity")) === "1", "S3 : Ombre à 100 % : le reste est noir");
    await shotPage(page, "projecteur-rectangle-ombre-noire");
    const file = await save(page, "s3.roomboard");
    const sp = pagesOf(file)[0].spotlight;
    lire("projecteur enregistré", JSON.stringify(sp));
    check(sp?.shape === "rect" && sp?.shade === 1, "S3 : enregistré : même forme, même ombre");
    await reopen(page, file);
    check((await page.getAttribute("[data-cover-spot]", "data-shape")) === "rect", "S3 : rouvert, il est là");
    await page.keyboard.press("Alt+p"); // retire
    await frames(page);
    await page.keyboard.press("Alt+p"); // relance, focus sur la zone
    await frames(page);
    const k0 = await page.locator("[data-cover-spot]").boundingBox();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("+");
    await page.keyboard.press("+");
    await page.keyboard.press("f");
    await frames(page);
    const k1 = await page.locator("[data-cover-spot]").boundingBox();
    lire("clavier : largeur avant, après, forme, focus", `${Math.round(k0.width)} ${Math.round(k1.width)} ${await page.getAttribute("[data-cover-spot]", "data-shape")} ${await focusAttr(page, "data-cover-spot")}`);
    check(k1.width > k0.width && (await page.getAttribute("[data-cover-spot]", "data-shape")) === "rect", "S3 : clavier : flèche, + deux fois, F (rond relancé devient rectangle)");
    await page.keyboard.press("Escape");
    await frames(page);
    check((await page.locator("[data-cover-spot]").count()) === 0, "S3 : Échap : retiré");
  });

  // S4 : loupe au doigt puis au clavier, non enregistrée.
  await once("S4", async ({ page, cdp }) => {
    const st = await stageBox(page);
    // Un trait pour le grossir.
    await page.keyboard.press("7");
    await touchDrag(page, cdp, [500, 400], [700, 440]);
    await openTool(page, "magnifier");
    check((await page.getAttribute("[data-cover-loupe]", "aria-label")) === "Loupe, ×2", "S4 : Loupe : un rond grossit ×2");
    const l0 = await page.locator("[data-cover-loupe]").boundingBox();
    const c = [l0.x + l0.width / 2 - st.x, l0.y + l0.height / 2 - st.y];
    await touchDrag(page, cdp, c, [c[0] + 20, c[1] - 20]);
    await touchDrag(page, cdp, [c[0] + 20, c[1] - 20], [600, 420]);
    const lb = await page.locator("[data-cover-loupe]").boundingBox();
    check(Math.abs(lb.x + lb.width / 2 - st.x - 600) < 8, "S4 : glisser : elle suit");
    await shotPage(page, "loupe-x2-sur-un-trait");
    const [cx, cy] = [Math.round(lb.x + lb.width / 2), Math.round(lb.y + lb.height / 2)];
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: cx - 20, y: cy, id: 1 }, { x: cx + 20, y: cy, id: 2 }] });
    for (let d = 20; d <= 60; d += 5) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: cx - d, y: cy, id: 1 }, { x: cx + d, y: cy, id: 2 }] });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await page.waitForTimeout(400);
    await frames(page);
    lire("loupe après pincement", await page.getAttribute("[data-cover-loupe]", "aria-label"));
    check((await page.getAttribute("[data-cover-loupe]", "aria-label")) !== "Loupe, ×2", "S4 : pincer dedans : grossissement plus fort");
    await shotPage(page, "loupe-x4-sur-un-trait");
    const hb = await page.locator("[data-cover-loupe-handle]").boundingBox();
    lire("poignée de la loupe", `${Math.round(hb.width)}x${Math.round(hb.height)}`);
    check(hb.width >= 48 && hb.height >= 48, "S4 : poignée de la loupe ≥ 48 px");
    const w0 = (await page.locator("[data-cover-loupe]").boundingBox()).width;
    await touchDrag(page, cdp, [hb.x + hb.width / 2 - st.x, hb.y + hb.height / 2 - st.y], [hb.x + hb.width / 2 - st.x + 40, hb.y + hb.height / 2 - st.y + 40]);
    check((await page.locator("[data-cover-loupe]").boundingBox()).width > w0, "S4 : tirer son bord : elle grandit");
    await page.keyboard.press("Alt+r"); // rideau par-dessus
    await frames(page);
    const covered = await page.evaluate(() => {
      const l = document.querySelector("[data-cover-loupe]");
      const c = document.querySelector("[data-cover-curtain]");
      return l !== null && c !== null && (l.compareDocumentPosition(c) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
    });
    check(covered, "S4 : sous le rideau : rien de caché n'apparaît (la loupe passe dessous)");
    await page.keyboard.press("Escape"); // retire le rideau
    await frames(page);
    await page.locator("[data-cover-loupe]").focus();
    // F1 : chaque touche doit agir pour de vrai (le contrôle d'avant passait même sans aucun effet).
    const loupeBox = () => page.locator("[data-cover-loupe]").boundingBox();
    const loupeZoom = () => page.getAttribute("[data-cover-loupe]", "aria-label");
    const k0 = await loupeBox();
    const z0 = await loupeZoom();
    await page.keyboard.press("ArrowRight");
    await frames(page);
    const k1 = await loupeBox();
    lire("clavier de la loupe : → (px)", Math.round(k1.x - k0.x));
    check(Math.abs(k1.x - k0.x - 20) < 2 && Math.abs(k1.y - k0.y) < 1, "S4 : clavier : → la déplace de 20 px");
    // Pincée plus haut, la loupe est déjà à ×4 (le plus fort) : − d'abord, puis + revient.
    await page.keyboard.press("-");
    await frames(page);
    const z1 = await loupeZoom();
    await page.keyboard.press("+");
    await frames(page);
    lire("clavier de la loupe : grossissement avant, après −, après +", `${z0} | ${z1} | ${await loupeZoom()}`);
    check(z1 !== z0 && (await loupeZoom()) === z0, "S4 : clavier : − réduit, + revient");
    await page.keyboard.press("Control+ArrowUp");
    await frames(page);
    const k2 = await loupeBox();
    check(Math.abs(k2.width - k1.width - 40) < 2, "S4 : clavier : Ctrl+↑ l'agrandit");
    await page.keyboard.press("Escape");
    await frames(page);
    check((await page.locator("[data-cover-loupe]").count()) === 0, "S4 : clavier puis Échap : fermée");
    await page.keyboard.press("Alt+l");
    await frames(page);
    const file = await save(page, "s4.roomboard");
    check(!JSON.stringify(pagesOf(file)).includes("loupe"), "S4 : enregistré : pas de loupe");
  });

  // S5 : fichier ActivInspire à rideau, ouvert avec son rideau.
  await once("S5", async ({ page }) => {
    const src = join(tmp, "rideau.flipchart");
    writeFileSync(src, Buffer.from(makeFlipchart([{ presentation: { tools: 1, curtain: 300 } }, { presentation: { tools: 0 } }], deflateSync)));
    // Un .flipchart se dépose sur la scène (comme og70-flipchart-grille) : il s'ouvre dans un onglet de plus.
    const n = await page.locator(TAB).count();
    await dropFile(page, "#stage", "rideau.flipchart", readFileSync(src), "");
    await page.waitForFunction(([sel, k]) => document.querySelectorAll(sel).length === k, [TAB, n + 1], { timeout: 30000 });
    await page.waitForTimeout(600);
    await frames(page);
    check((await page.locator("[data-cover-curtain]").count()) === 1, "S5 : page 1 s'ouvre avec son rideau");
    check(!(await page.content()).includes("rideau non lu"), "S5 : aucun avis « rideau non lu »");
    await shotPage(page, "fichier-activinspire-avec-son-rideau");
    await page.keyboard.press("PageDown");
    await frames(page);
    check((await page.locator("[data-cover-curtain]").count()) === 0, "S5 : page 2 sans rideau");
  });

  // S6 : mode Présenter et pointeur laser.
  await once("S6", async ({ page, cdp }) => {
    const st = await stageBox(page);
    await page.keyboard.press("Control+m"); // deux pages
    await frames(page);
    await page.keyboard.press("PageUp");
    await frames(page);
    await page.keyboard.press("Alt+r");
    await frames(page);
    for (let i = 0; i < 10; i++) await page.keyboard.press("ArrowDown"); // haut découvert sur 200 px
    await frames(page);
    await page.keyboard.press("Control+Shift+Enter");
    await frames(page);
    await shotPage(page, "presenter-avec-rideau");
    const hb = await page.locator('[data-cover-handle="top"]').boundingBox();
    const hit = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.getAttribute("data-cover-handle"), [hb.x + hb.width / 2, hb.y + hb.height / 2]);
    check(hit === "top", "S6 : Présenter : la poignée reste saisissable au doigt (au-dessus du balayage)");
    const p0 = await page.getAttribute("#stage", "data-page");
    await touchDrag(page, cdp, [st.width - 200, st.height / 2], [200, st.height / 2], { steps: 4 });
    check((await page.getAttribute("#stage", "data-page")) !== p0, "S6 : balayer sur la zone couverte : page suivante");
    // Loupe en Présenter : le disque reste sous le rideau, sa poignée de déplacement se glisse au doigt.
    await page.evaluate(() => document.querySelector("#stage")?.focus()); // le focus sur une commande ferme les raccourcis Alt
    await page.keyboard.press("Alt+l");
    await frames(page);
    const m0 = await page.locator("[data-cover-loupe-move]").boundingBox();
    check(m0.width >= 48 && m0.height >= 48, "S6 : poignée de déplacement de la loupe ≥ 48 px");
    const lx0 = (await page.locator("[data-cover-loupe]").boundingBox()).x;
    const mc = [m0.x + m0.width / 2 - st.x, m0.y + m0.height / 2 - st.y];
    await touchDrag(page, cdp, mc, [mc[0] + 90, mc[1] + 40], { steps: 4 });
    const lx1 = (await page.locator("[data-cover-loupe]").boundingBox()).x;
    check(Math.abs(lx1 - lx0 - 90) < 4, "S6 : Présenter : glisser la loupe par sa poignée au doigt : elle suit");
    await page.keyboard.press("Alt+l");
    await frames(page);
    await page.keyboard.press("Alt+p");
    await frames(page);
    await page.keyboard.press("Escape");
    await frames(page);
    check((await page.locator("[data-cover-spot]").count()) === 0 && (await page.locator(".rb-present-swipe").count()) === 1, "S6 : projecteur focalisé, Échap : rangé, la présentation continue");
    await page.keyboard.press("Escape");
    await frames(page);
    check((await page.locator(".rb-present-swipe").count()) === 0, "S6 : second Échap : elle s'arrête");
    await page.keyboard.press("PageUp");
    await frames(page);
    await page.keyboard.press("k"); // laser
    const end = await touchDrag(page, cdp, [300, 60], [500, 60], { hold: true });
    const px = await pixelAt(page, 480, 60);
    lire("pixel sous le laser (zone découverte)", px.join(","));
    await shotPage(page, "presenter-laser");
    await end();
    check(!(px[0] === 0x18 && px[1] === 0x29 && px[2] === 0x46), "S6 : outil laser : la zone du laser n'est pas sous le rideau (la couche ne gêne pas)");
  });
} catch (e) {
  failed = true;
  console.error(e instanceof Echec ? e.message : e);
} finally {
  await browser.close();
  server.close();
  rmSync(tmp, { recursive: true, force: true });
}
lire("durée de l'essai (s)", Math.round((Date.now() - t0) / 1000));
process.exit(failed ? 1 : 0);
