#!/usr/bin/env node
// OU3 : sauvegarde complète et restauration (cadrage docs/plans/ou3-sauvegarde-environnement-cadrage.md, S1 à S5, S7). Un « poste » est
// un contexte neuf du navigateur : rien n'y est gardé. Application construite servie en local, Chromium sans tête, au doigt et à la souris.
// S6 (gros volume) à part : `--gros <Mo>` remplit la bibliothèque, sauvegarde, restaure sur un poste neuf, et relève la mémoire de la page.
// `--captures <dossier>` : images des écrans à 1920 × 1080 et 1280 × 800.
// Usage : node scripts/essais/ou3-sauvegarde-navigateur.mjs [--dist <build>] [--captures <dossier>] [--seul <motif>] [--gros <Mo>]
import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { clickItem, Echec, frames, item, loadPlaywright, serve, stageMouse } from "./commun.mjs";
import { newPage, waitAttr } from "./gestes.mjs";

const argv = process.argv.slice(2);
const flag = (name) => { const i = argv.indexOf(name); return i < 0 ? undefined : argv[i + 1]; };
const [dist, captures, seul, gros] = ["--dist", "--captures", "--seul", "--gros"].map(flag);
const pw = await loadPlaywright();
if (!pw) { console.error("Playwright absent (cache npx)"); process.exit(2); }
if (captures) mkdirSync(captures, { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), "ou3-"));
const server = await serve(dist ? { dist } : {});
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await pw.chromium.launch({ args: ["--no-sandbox", "--disable-lcd-text", "--force-color-profile=srgb", "--enable-precise-memory-info"] });
let failed = false;
const check = (cond, msg) => { if (!cond) throw new Echec(`échec — ${msg}`); console.log(`ok — ${msg}`); };
const SAVE = '[data-panel="env-save"]';
const RESTORE = '[data-panel="env-restore"]';
const DB = "roomboard-bibliotheque";
const poste = async (size = { width: 1280, height: 800 }) => { const p = await newPage(browser, base, { size, fresh: true }); p.page.setDefaultTimeout(15000); return p; };
const image = async (page, name) => { if (captures) { await frames(page); const { width, height } = page.viewportSize(); await page.screenshot({ path: join(captures, `${name}-${width}x${height}.png`) }); } };

/** Entrées de la bibliothèque : chemin et empreinte simple des octets. */
const stored = (page) => page.evaluate(async (name) => {
  const db = await new Promise((ok, no) => { const r = indexedDB.open(name); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  if (!db.objectStoreNames.contains("octets")) { db.close(); return {}; }
  const s = db.transaction("octets").objectStore("octets");
  const all = (r) => new Promise((ok) => { r.onsuccess = () => ok(r.result); });
  const [keys, rows] = await Promise.all([all(s.getAllKeys()), all(s.getAll())]);
  db.close();
  return Object.fromEntries(keys.map((k, i) => [k, rows[i].bytes.reduce((h, b) => (h * 31 + b) >>> 0, rows[i].bytes.length)]));
}, DB);
const written = async (page) => Object.keys(await stored(page)).length;
const kept = (page) => page.evaluate(() => Object.fromEntries(Object.entries(localStorage)));
/** Écrit des ressources sans passer par l'interface ; la base existe déjà. `size` : octets de chacune. */
const seed = (page, n, size) => page.evaluate(async ([name, count, bytes]) => {
  const db = await new Promise((ok) => { const r = indexedDB.open(name); r.onsuccess = () => ok(r.result); });
  for (let i = 0; i < count; i++) {
    const data = new Uint8Array(bytes);
    for (let k = 0; k < bytes; k += 65536) crypto.getRandomValues(data.subarray(k, Math.min(bytes, k + 65536)));
    const t = db.transaction(["entrees", "octets"], "readwrite");
    const put = (path, b) => { t.objectStore("entrees").put({ dir: false }, `mine/${path}`); t.objectStore("octets").put({ bytes: b, type: "" }, `mine/${path}`); };
    t.objectStore("entrees").put({ dir: true }, "mine/Gros");
    put(`Gros/r${i}.rbitem`, data);
    put(`Gros/r${i}.rbitem.json`, new TextEncoder().encode(JSON.stringify({ name: `Ressource ${i}`, keywords: [], description: "", kind: "fragment" })));
    await new Promise((ok, no) => { t.oncomplete = ok; t.onerror = () => no(t.error); });
  }
  db.close();
}, [DB, n, size]);

async function openSettings(page) {
  await clickItem(page, "settings");
  await page.waitForSelector("#reglages");
}
async function openSave(page) {
  await openSettings(page);
  await page.locator('[data-reglage="sauvegarder"]').scrollIntoViewIfNeeded();
  await image(page, "01-reglages");
  await page.click('[data-reglage="sauvegarder"]');
  await page.waitForSelector(`${SAVE} [data-env="save"]:not([disabled])`, { timeout: 30000 });
}
async function save(page, name, joined = []) {
  await openSave(page);
  if (joined.length > 0) {
    const chooser = page.waitForEvent("filechooser");
    await page.click(`${SAVE} [data-env="join"]`);
    await (await chooser).setFiles(joined);
    await page.waitForSelector(`${SAVE} [data-env-joined]`);
  }
  await image(page, "02-sauvegarder");
  const down = page.waitForEvent("download", { timeout: 180000 });
  await page.click(`${SAVE} [data-env="save"]`);
  const file = join(tmp, name);
  const d = await down;
  await d.saveAs(file);
  await page.waitForSelector(SAVE, { state: "detached" });
  return { file, suggested: d.suggestedFilename() };
}
async function choose(page, file) {
  if ((await page.locator("#reglages").count()) === 0) await openSettings(page);
  const chooser = page.waitForEvent("filechooser");
  await page.click('[data-reglage="restaurer"]');
  await (await chooser).setFiles(file);
}
async function openRestore(page, file) {
  await choose(page, file);
  await page.waitForSelector(`${RESTORE} [data-env-family]`, { timeout: 180000 });
}
async function restore(page) {
  await page.click(`${RESTORE} [data-env="restore"]`);
}
const row = (page, k) => page.locator(`${RESTORE} [data-env-check="${k}"]`).textContent();
/** Avis non modal, ou bilan dans la boîte restée ouverte. */
const toast = (page, part) => page.waitForFunction((t) => [...document.querySelectorAll(".rb-toasts, [data-env-result]")].some((x) => x.textContent.includes(t)), part, { timeout: 180000 });

/** Un enseignant personnalise son poste par l'interface : profil, réglage, ressource, fond, dé. */
async function personalise(page) {
  const mouse = stageMouse(page);
  await page.click(item("rect"));
  await mouse.move(300, 200);
  await mouse.down();
  await mouse.move(420, 300, { steps: 5 });
  await mouse.up();
  await waitAttr(page, "data-elements", "1");
  if ((await page.getAttribute("#stage", "data-selection")) !== "1") {
    await page.click(item("select"));
    await page.keyboard.press("Control+a");
    await waitAttr(page, "data-selection", "1");
  }
  await page.click(item("library"));
  const lib = (k) => `#bibliotheque [data-lib="${k}"]`;
  await page.click(lib("new-folder"));
  await page.fill(lib("folder-name"), "Géométrie");
  await page.click(lib("create-folder"));
  await page.click(lib("add-selection"));
  await page.fill(lib("name"), "Carré");
  await page.click(lib("submit"));
  await page.waitForSelector('#bibliotheque .rb-resource[data-resource="Géométrie/carre.rbitem"]');
  await page.click(lib("close"));
  await page.click(item("class-tools"));
  await page.click('[data-class-tool="dice"]');
  await page.click("[data-dice-mine]");
  await page.click("[data-my-dice-new]");
  await page.fill("[data-die-name]", "Animaux");
  await page.locator("[data-die-word]").focus();
  for (const w of ["chat", "chien"]) { await page.keyboard.type(w); await page.keyboard.press("Enter"); }
  await page.click("[data-die-save]");
  await page.waitForSelector('[data-my-die="Animaux"]');
  // Le profil et les réglages : tels que l'application les écrit ; repris au chargement.
  await page.evaluate(() => {
    localStorage.setItem("roomboard.des.son", "non");
    localStorage.setItem("roomboard.instruments", JSON.stringify({ snap: false, square: "45", half: false, shape: "arc", unit: "cm" }));
    localStorage.setItem("roomboard.ilot.defaut.outils", JSON.stringify({ x: 40, y: 300 }));
  });
  const db = await stored(page);
  await page.evaluate(async (name) => {
    const d = await new Promise((ok) => { const r = indexedDB.open(name); r.onsuccess = () => ok(r.result); });
    const t = d.transaction(["entrees", "octets"], "readwrite");
    const c = document.createElement("canvas");
    [c.width, c.height] = [320, 180];
    c.getContext("2d").fillRect(20, 20, 200, 100);
    const png = Uint8Array.from(atob(c.toDataURL("image/png").split(",")[1]), (x) => x.charCodeAt(0));
    const about = { format: "roomboard-background", schema: 1, name: "Cour de l'école", created: "2026-12-26T10:00:00.000Z", origin: "image", color: "#ffffff", grid: null, image: { file: "cour.png", mime: "image/png", w: 320, h: 180 } };
    for (const [p, b] of [["cour.png", png], ["cour.thumb.png", png], ["cour.json", new TextEncoder().encode(JSON.stringify(about, null, 2))]]) {
      t.objectStore("entrees").put({ dir: false }, `backgrounds/${p}`);
      t.objectStore("octets").put({ bytes: b, type: p.endsWith("png") ? "image/png" : "application/json" }, `backgrounds/${p}`);
    }
    await new Promise((ok, no) => { t.oncomplete = ok; t.onerror = no; });
    d.close();
  }, DB);
  if (Object.keys(db).length < 3) throw new Echec("échec — bibliothèque non remplie");
}
/** Profil d'un enseignant, au format des profils. */
const PROFILE = JSON.stringify({
  format: "roomboard-profile", schema: 1, id: "ce2", label: "Classe de CE2", basedOn: "defaut",
  interface: { buttonSize: "l" },
  toolbars: [{ id: "outils", role: "tools", dock: "top", groups: [{ id: "outils", items: [
    { id: "select", kind: "tool", tool: "select", label: "Sélection" }, { id: "pen", kind: "tool", tool: "pen", label: "Stylo" },
    { id: "library", kind: "action", action: "library", label: "Bibliothèque" }, { id: "class-tools", kind: "action", action: "class-tools", label: "Outils de classe" },
    { id: "settings", kind: "action", action: "settings", label: "Réglages" }, { id: "profiles", kind: "action", action: "profiles", label: "Profil" }] }] }],
  presets: {}, behavior: { startMode: "board" },
});

async function scenario(name, run) {
  if (seul && !new RegExp(seul).test(name)) return;
  const open = [];
  const nouveau = async (size) => { const p = await poste(size); open.push(p); return p; };
  try {
    await run(nouveau);
    for (const p of open) if (p.errors.length > 0) throw new Echec(`échec — ${name} : erreurs de la page : ${p.errors.slice(0, 3).join(" | ")}`);
  } catch (e) {
    failed = true;
    console.error(e instanceof Echec ? e.message : `échec — ${name} : ${e.stack ?? e}`);
    for (const [i, p] of open.entries()) await p.page.screenshot({ path: join(tmpdir(), `ou3-echec-${name}-${i}.png`) }).catch(() => undefined);
  } finally {
    for (const p of open) await p.ctx.close().catch(() => undefined);
  }
}

let whole = null;
/** Une sauvegarde du poste personnalisé, faite une fois. */
async function backup(nouveau) {
  if (whole !== null) return whole;
  const a = await nouveau();
  await personalise(a.page);
  await a.page.evaluate((p) => { localStorage.setItem("roomboard.profils", `[${p}]`); localStorage.setItem("roomboard.profil-actif", "ce2"); }, PROFILE);
  await a.page.reload();
  await a.page.waitForSelector('#stage[data-ready="1"]');
  // Donné par son contenu : Chromium ne lit pas un chemin accentué quand la machine n'a pas de langue réglée.
  const joined = { name: "Leçon du lundi.roomboard", mimeType: "", buffer: Buffer.from("document fictif") };
  const { file, suggested } = await save(a.page, "complete.rbbackup", [joined]);
  whole = { file, suggested, library: await stored(a.page), settings: await kept(a.page) };
  return whole;
}

if (gros === undefined) {
  await scenario("S1", async (nouveau) => {
    const w = await backup(nouveau);
    check(/^RoomBoard \d{4}-\d\d-\d\d\.rbbackup$/.test(w.suggested), `S1 : un seul fichier, daté (${w.suggested}, ${statSync(w.file).size} octets)`);
    const { page } = await nouveau();
    await openRestore(page, w.file);
    await image(page, "03-restaurer-poste-neuf");
    check((await row(page, "resource")).includes("1 à ajouter") && (await row(page, "die")).includes("1 à ajouter"), "S1 : le contenu se lit avant d'être ajouté");
    check(Object.keys(await stored(page)).length === 0, "S1 : rien n'est écrit avant « Restaurer »");
    await restore(page);
    await toast(page, "5 éléments ajoutés");
    await page.waitForSelector(`${RESTORE} [data-env-joined] button`);
    await image(page, "04-restauree-fichiers-joints");
    const down = page.waitForEvent("download");
    await page.click(`${RESTORE} [data-env-joined] button`);
    const lesson = join(tmp, "retrouvee.roomboard");
    await (await down).saveAs(lesson);
    check(readFileSync(lesson, "utf8") === "document fictif", "S1 : le tableau joint se retrouve à l'octet près");
    await page.click(`${RESTORE} [data-env="cancel"]`);
    check(JSON.stringify(await stored(page)) === JSON.stringify(w.library), "S1 : ressource, fond et dé identiques à l'octet près");
    const s = await kept(page);
    check(s["roomboard.des.son"] === "non" && s["roomboard.instruments"] === w.settings["roomboard.instruments"] && s["roomboard.profil-actif"] === "ce2", "S1 : réglages et profil actif retrouvés");
    check(s["roomboard.ilot.defaut.outils"] === undefined && s["roomboard.restauration"] === undefined, "S1 : la place des barres reste sur l'ancien poste ; aucun journal ne reste");
    await page.waitForSelector(`${item("profiles")}`);
    check((await page.locator(`${item("file-open")}`).count()) === 0, "S1 : les barres du profil retrouvé se montrent tout de suite");
    await page.click(item("library"));
    await page.click('#bibliotheque button[data-folder="Géométrie"]');
    const before = Number(await page.getAttribute("#stage", "data-elements"));
    const c = await page.locator('#bibliotheque .rb-resource[data-resource="Géométrie/carre.rbitem"]').boundingBox();
    await page.mouse.move(c.x + c.width / 2, c.y + c.height / 2);
    await page.mouse.down();
    const st = await page.locator("#stage").boundingBox();
    await page.mouse.move(st.x + 300, st.y + 300, { steps: 12 });
    await page.mouse.up();
    await waitAttr(page, "data-elements", String(before + 1));
    check(true, "S1 : la ressource retrouvée se pose sur la page");
    if (await page.isVisible("#bibliotheque")) await page.click('#bibliotheque [data-lib="close"]');
    await page.click(item("class-tools"));
    await page.click('[data-class-tool="dice"]');
    await page.click("[data-dice-mine]");
    await page.waitForSelector('[data-my-die="Animaux"]');
    check(true, "S1 : le dé retrouvé est dans « Mes dés »");
    await page.reload();
    await page.waitForSelector('#stage[data-ready="1"]');
    check((await stored(page))["mine/Géométrie/carre.rbitem"] === w.library["mine/Géométrie/carre.rbitem"], "S1 : tout est encore là après un nouveau lancement");
  });

  await scenario("S2-S3", async (nouveau) => {
    const w = await backup(nouveau);
    const { page } = await nouveau();
    await openRestore(page, w.file);
    await restore(page);
    await toast(page, "5 éléments ajoutés");
    await page.click(`${RESTORE} [data-env="cancel"]`);
    await openRestore(page, w.file);
    await page.waitForSelector(`${RESTORE} [data-env-all-here]`);
    check(await page.isDisabled(`${RESTORE} [data-env="restore"]`), "S2 : restaurée une fois, tout est « déjà là », rien ne double");
    await page.click(`${RESTORE} [data-env="cancel"]`);
    // La ressource d'ici change : même nom, autre contenu.
    await page.evaluate(async (name) => {
      const d = await new Promise((ok) => { const r = indexedDB.open(name); r.onsuccess = () => ok(r.result); });
      const t = d.transaction("octets", "readwrite");
      t.objectStore("octets").put({ bytes: new Uint8Array([1, 2, 3]), type: "" }, "mine/Géométrie/carre.rbitem");
      await new Promise((ok) => { t.oncomplete = ok; });
      d.close();
      localStorage.setItem("roomboard.des.son", "oui");
    }, DB);
    await openRestore(page, w.file);
    check((await row(page, "resource")).includes("1 du même nom") && (await page.getAttribute(`${RESTORE} [data-env-check="settings"]`, "aria-checked")) === "false", "S3 : le conflit est dit ; les réglages d'ici ne sont pas cochés");
    await image(page, "05-meme-nom");
    await page.click(`${RESTORE} [data-env-family="resource"] .rb-env-clash [data-choice="both"]`);
    await restore(page);
    await toast(page, "1 élément ajouté");
    let now = await stored(page);
    check(now["mine/Géométrie/carre (2).rbitem"] === w.library["mine/Géométrie/carre.rbitem"] && now["mine/Géométrie/carre.rbitem"] !== w.library["mine/Géométrie/carre.rbitem"], "S3 : « Garder les deux » garde les deux");
    await page.waitForSelector(`${RESTORE} [data-env-family="resource"]`);
    await page.click(`${RESTORE} [data-env-check="resource"]`);
    await page.click(`${RESTORE} [data-choice="replace"]`);
    await restore(page);
    await toast(page, "1 remplacé");
    now = await stored(page);
    check(now["mine/Géométrie/carre.rbitem"] === w.library["mine/Géométrie/carre.rbitem"] && Object.keys(now).filter((k) => k.startsWith("mine/") && k.endsWith(".rbitem")).length === 2, "S3 : « Remplacer » remplace, sans reste");
    check((await kept(page))["roomboard.des.son"] === "oui", "S3 : les réglages d'ici n'ont pas changé");
  });

  await scenario("S4", async (nouveau) => {
    const w = await backup(nouveau);
    const { page, dialogs } = await nouveau();
    const bytes = readFileSync(w.file);
    const flipped = Buffer.from(bytes);
    flipped[200] ^= 1;
    for (const [name, data, part] of [
      ["tronquee", bytes.subarray(0, bytes.length - 100), "abîmée ou incomplète"], ["abimee", flipped, "abîmée ou incomplète"],
      ["photo", Buffer.from("ceci n'est pas une sauvegarde"), "n'est pas une sauvegarde"],
    ]) {
      const f = join(tmp, `${name}.rbbackup`);
      writeFileSync(f, data);
      const n = dialogs.length;
      await choose(page, f);
      for (let i = 0; i < 100 && dialogs.length === n; i++) await page.waitForTimeout(50);
      check((dialogs[n] ?? "").includes(part), `S4 : fichier ${name} : « ${dialogs[n]} »`);
      await page.waitForSelector(RESTORE, { state: "detached" });
    }
    check(Object.keys(await stored(page)).length === 0 && (await kept(page))["roomboard.profils"] === undefined, "S4 : rien n'est touché");
  });

  await scenario("S5", async (nouveau) => {
    const a = await nouveau();
    await personalise(a.page);
    await seed(a.page, 60, 400_000);
    const { file } = await save(a.page, "longue.rbbackup");
    const { ctx, page } = await nouveau();
    await page.evaluate(() => localStorage.setItem("roomboard.des.son", "oui"));
    await openRestore(page, file);
    await page.click(`${RESTORE} [data-env-check="settings"]`);
    await image(page, "06-reglages-coches");
    // La page disparaît dès que des ressources sont écrites et que le journal dit « ajout en cours ».
    await page.evaluate(() => {
      const put = IDBObjectStore.prototype.put;
      let n = 0;
      // Après 40 écritures, le stockage ne répond plus : la page est prise au milieu, à coup sûr.
      IDBObjectStore.prototype.put = function (...args) {
        if (++n <= 40) return put.apply(this, args);
        this.transaction.oncomplete = null;
        Object.defineProperty(this.transaction, "oncomplete", { configurable: true, set() { window.__arret = true; } });
        return put.apply(this, args);
      };
    });
    await restore(page);
    await page.waitForFunction(() => window.__arret === true);
    check((await kept(page))["roomboard.restauration"]?.includes('"add"') === true && (await written(page)) > 10, "S5 : arrêt en plein ajout, des ressources sont déjà écrites");
    await page.close();
    const again = await ctx.newPage();
    await again.goto(`${base}/?fichiers=repli`);
    await again.waitForSelector('#stage[data-ready="1"]');
    const [left, s] = [await stored(again), await kept(again)];
    check(Object.keys(left).length === 0 && s["roomboard.des.son"] === "oui" && s["roomboard.restauration"] === undefined && s["roomboard.profils"] === undefined, "S5 : page fermée au milieu : au lancement suivant, l'environnement d'avant");
    await toast(again, "rien n'a changé");
    await image(again, "07-restauration-defaite");
  });

  await scenario("S7", async (nouveau) => {
    const { page } = await nouveau();
    for (const [mot, wanted] of [["sauvegarde", "environment-save"], ["restaurer", "environment-restore"], ["autre ordinateur", "environment-save"], ["clé USB", "environment-restore"]]) {
      await page.click(item("class-tools"));
      await page.fill("[data-class-search]", mot);
      check((await page.locator(`[data-class-tool="${wanted}"]`).count()) === 1, `S7 : la recherche d'outils trouve « ${mot} »`);
      if (mot === "clé USB") await image(page, "08-recherche-outils");
      await page.keyboard.press("Escape");
      await page.keyboard.press("Escape");
    }
    await page.click(item("class-tools"));
    await page.fill("[data-class-search]", "sauvegarder");
    await page.click('[data-class-tool="environment-save"]');
    await page.waitForSelector(SAVE);
    await page.keyboard.press("Escape");
    await page.waitForSelector(SAVE, { state: "detached" });
    await clickItem(page, "help");
    await page.fill("[data-help-search]", "autre ordinateur");
    check((await page.locator('[data-gesture-id="keep-restore"]:visible').count()) === 1, "S7 : l'Aide répond à « autre ordinateur »");
    await image(page, "09-aide");
  });

  if (captures) await scenario("captures", async (nouveau) => {
    const w = await backup(nouveau);
    const { page } = await nouveau({ width: 1920, height: 1080 });
    await openRestore(page, w.file);
    await image(page, "03-restaurer-poste-neuf");
    await restore(page);
    await toast(page, "5 éléments ajoutés");
    await image(page, "04-restauree-fichiers-joints");
    await page.click(`${RESTORE} [data-env="cancel"]`);
    await page.evaluate(() => localStorage.removeItem("roomboard.profil-actif"));
    await page.reload();
    await page.waitForSelector('#stage[data-ready="1"]');
    await openSave(page);
    await page.click(`${SAVE} [data-env-family="resource"] .rb-env-more`).catch(() => undefined);
    await image(page, "02-sauvegarder");
    await page.click(`${SAVE} [data-env="cancel"]`);
    await page.click(item("class-tools"));
    await page.fill("[data-class-search]", "clé USB");
    await image(page, "08-recherche-outils");
  });
} else {
  await scenario("S6", async (nouveau) => {
    const mo = Number(gros);
    const each = 25;
    const n = Math.ceil(mo / each);
    const a = await nouveau();
    await personalise(a.page);
    await seed(a.page, n, each * 1_000_000);
    const peak = async (page) => page.evaluate(() => {
      window.__pic = 0;
      setInterval(() => { window.__pic = Math.max(window.__pic, performance.memory.usedJSHeapSize); }, 20);
    });
    const read = async (page) => Math.round((await page.evaluate(() => window.__pic)) / 1e6);
    await peak(a.page);
    const t0 = Date.now();
    const { file } = await save(a.page, "grosse.rbbackup");
    console.log(`lu — sauvegarde de ${Math.round(statSync(file).size / 1e6)} Mo en ${((Date.now() - t0) / 1000).toFixed(1)} s, tas de la page au plus ${await read(a.page)} Mo`);
    const b = await nouveau();
    await peak(b.page);
    const t1 = Date.now();
    await openRestore(b.page, file);
    const t2 = Date.now();
    await restore(b.page);
    await toast(b.page, "ajoutés");
    console.log(`lu — examen ${((t2 - t1) / 1000).toFixed(1)} s, restauration ${((Date.now() - t2) / 1000).toFixed(1)} s, tas de la page au plus ${await read(b.page)} Mo`);
    const keys = await b.page.evaluate(async (name) => {
      const d = await new Promise((ok) => { const r = indexedDB.open(name); r.onsuccess = () => ok(r.result); });
      return new Promise((ok) => { const r = d.transaction("entrees").objectStore("entrees").getAllKeys(); r.onsuccess = () => ok(r.result.filter((k) => /Gros\/r\d+\.rbitem$/.test(k)).length); });
    }, DB);
    check(keys === n, `S6 : ${n} ressources de ${each} Mo retrouvées`);
  });
}

await browser.close();
server.close();
rmSync(tmp, { recursive: true, force: true });
process.exit(failed ? 1 : 0);
