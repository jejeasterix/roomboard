// Outils communs des scripts d'essai au navigateur (lot 4, T57). Repris à l'identique de s2-navigateur.mjs
// (même cache npx, même PLAYWRIGHT_MODULE, mêmes types MIME) . Migrés : s2, fichiers (lot 5b, T85) et s34.
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { createServer } from "node:http";
import { homedir, tmpdir } from "node:os";
import { extname, join, normalize, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createHash } from "node:crypto";
import { deflateSync, inflateRawSync } from "node:zlib";

export const ROOT = resolve(fileURLToPath(new URL("../..", import.meta.url)));
export const DIST = join(ROOT, "apps", "web", "dist");
/** Alerte de marge du module Wasm principal sous le plafond de 1,5 Mio de `scripts/verifier.sh` (32 Ko, décision du canal
 *  RoomBoard du 30/11, OH13 ; voir `docs/essais/taille-wasm.md`). Les plafonds de `verifier.sh` ne dépendent pas d'elle. */
export const MARGE_MIN_PRINCIPAL = 32768;
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".wasm": "application/wasm",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
};

export class Echec extends Error {}

/** Dossier des captures d'un essai (OJ11), déjà créé : `docs/...` du dépôt avec `--captures` seulement ; sinon un dossier
 *  temporaire hors du dépôt, retiré à la sortie si l'essai réussit ou s'il est vide, gardé et nommé sinon. Les mêmes
 *  captures sont prises dans les deux cas : un `verifier.sh --e2e` ne réécrit ainsi aucune capture commitée. */
export function dossierCaptures(...relatif) {
  if (process.argv.includes("--captures")) {
    const dir = join(ROOT, ...relatif);
    mkdirSync(dir, { recursive: true });
    return dir;
  }
  const dir = mkdtempSync(join(tmpdir(), "roomboard-captures-"));
  process.on("exit", (code) => {
    if (code === 0 || readdirSync(dir).length === 0) rmSync(dir, { recursive: true, force: true });
    else console.log(`captures de l'essai gardées : ${dir}`);
  });
  return dir;
}

export async function loadPlaywright() {
  const candidates = [];
  if (process.env.PLAYWRIGHT_MODULE) candidates.push(process.env.PLAYWRIGHT_MODULE);
  const npx = join(homedir(), ".npm", "_npx");
  if (existsSync(npx)) {
    for (const d of readdirSync(npx)) candidates.push(join(npx, d, "node_modules", "playwright", "index.mjs"));
  }
  const found = candidates.find((c) => existsSync(c));
  if (!found) return null;
  const pw = await import(pathToFileURL(found).href);
  armerSelecteurFichier(pw.chromium);
  return pw;
}

/** OJ36 : `page.waitForEvent("filechooser")` arme l'interception du sélecteur de fichier par un message dont Playwright
 *  n'attend pas la réponse (`updateSubscription`, Playwright 1.65), alors que l'appui sur Ctrl+O part par un autre chemin
 *  (`Input.dispatchKeyEvent`) et peut arriver avant lui sous charge. Le sélecteur natif s'ouvre alors, sans écran il s'annule
 *  aussitôt (évènement `cancel` de la page), et l'attente finit en délai dépassé (constaté : `personnalisation-1a`,
 *  `c3-groupes`, environ 1 passe sur 10 sous charge). Un écouteur vide posé dès la création de chaque page arme l'interception
 *  bien avant tout appui ; les `waitForEvent` des essais reçoivent le même évènement qu'avant. Conséquence : l'interception est
 *  toujours active, un essai ne voit plus l'évènement `cancel` natif (aucun ne le teste). Le jeu sur `browser.newPage` est
 *  redondant en 1.65 (il passe par `newContext`), gardé pour les autres versions du cache npx. */
function armerSelecteurFichier(chromium) {
  const aucun = () => {};
  const armer = (ctx) => ctx.on("page", (page) => page.on("filechooser", aucun));
  const lancer = chromium.launch.bind(chromium);
  chromium.launch = async (...a) => {
    const browser = await lancer(...a);
    const nouveauContexte = browser.newContext.bind(browser);
    browser.newContext = async (...b) => {
      const ctx = await nouveauContexte(...b);
      armer(ctx);
      return ctx;
    };
    const nouvellePage = browser.newPage.bind(browser);
    browser.newPage = async (...b) => {
      const page = await nouvellePage(...b);
      page.on("filechooser", aucun);
      return page;
    };
    return browser;
  };
}

/** Empreinte des pixels de la scène montrée (à passer à `page.evaluate`) : deux scènes au même nombre ont les mêmes pixels. */
export function empreinteScene() {
  const c = [...document.querySelectorAll("#scene")].find((x) => x.getBoundingClientRect().width > 0);
  const d = new Uint32Array(c.getContext("2d").getImageData(0, 0, c.width, c.height).data.buffer);
  let h = 2166136261;
  for (let i = 0; i < d.length; i++) h = Math.imul(h ^ d[i], 16777619);
  return h >>> 0;
}

/** `headers` : en-têtes ajoutés à chaque réponse 200 (ex. la CSP de la coque). `dist` : dossier servi (défaut
 *  apps/web/dist ; design-l1 sert le build « avant » d'un autre worktree). `headersFor(path)` (OI69, DA-5) : s'il rend un
 *  objet, celui-ci **remplace** `headers` pour cette réponse (la page hôte du bloc reçoit `blocCsp()`, jamais la CSP de
 *  la coque) ; `null` : `headers`. */
export function serve({ headers = {}, dist = DIST, headersFor = null } = {}) {
  const server = createServer(async (req, res) => {
    try {
      const path = decodeURIComponent(new URL(req.url ?? "/", "http://local").pathname);
      const rel = normalize(path).replace(/^[/\\]+/, "");
      const file = join(dist, rel === "" ? "index.html" : rel);
      if (file !== dist && !file.startsWith(dist + sep)) {
        res.writeHead(403).end();
        return;
      }
      const target = (await stat(file)).isDirectory() ? join(file, "index.html") : file;
      const body = await readFile(target);
      const type = TYPES[extname(target)] ?? "application/octet-stream";
      const own = headersFor?.(path);
      res.writeHead(200, own && typeof own === "object" ? { "content-type": type, ...own } : { ...headers, "content-type": type }).end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  return new Promise((ok) => server.listen(0, "127.0.0.1", () => ok(server)));
}

export function gitSha() {
  try {
    return execFileSync("git", ["rev-parse", "--short", "HEAD"], { cwd: ROOT, encoding: "utf8" }).trim();
  } catch {
    return "inconnu";
  }
}

/** Deux images d'animation : laisse la scène se redessiner. */
export function frames(page) {
  return page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(null)))));
}

/** Pixels d'une boîte [x0, y0, x1, y1] en px CSS du canvas de scène `#scene` : d'encre (somme RVB < `max`, défaut 300),
 *  ou, si `rgb` est donné, proches de cette couleur à `tol` près par composante (C6a, D27). */
export function inkIn(page, box, opts = {}) {
  const { max = 300, rgb = null, tol = 40 } = opts;
  return page.$eval(
    "#scene",
    (c, [[x0, y0, x1, y1], max, rgb, tol]) => {
      const ctx = c.getContext("2d");
      const sx = c.width / c.clientWidth;
      const sy = c.height / c.clientHeight;
      const w = Math.max(1, Math.round((x1 - x0) * sx));
      const h = Math.max(1, Math.round((y1 - y0) * sy));
      const d = ctx.getImageData(Math.round(x0 * sx), Math.round(y0 * sy), w, h).data;
      let n = 0;
      for (let i = 0; i < d.length; i += 4) {
        const hit = rgb === null
          ? d[i] + d[i + 1] + d[i + 2] < max
          : Math.abs(d[i] - rgb[0]) <= tol && Math.abs(d[i + 1] - rgb[1]) <= tol && Math.abs(d[i + 2] - rgb[2]) <= tol;
        if (hit) n++;
      }
      return n;
    },
    [box, max, rgb, tol],
  );
}

// SSIM moyen (OG93) : un seul exemplaire, dans ssim.mjs (sans import, servi aussi à l’onglet de référence d’OH67).
export { ssimOf } from "./ssim.mjs";

/** OH39 : sous macOS, l'app montre ⌘⇧⌥ et annonce `Meta` (apps/web/src/ui/shortcuts.ts) ; les essais pressent `ControlOrMeta`. */
const MAC = process.platform === "darwin";
/** Copie de la table MAC de shortcuts.ts (TypeScript, non importable ici). */
const MAC_KEYS = [["Ctrl+", "⌘"], ["Maj+", "⇧"], ["Alt+", "⌥"]];
/** Texte d'un raccourci tel que l'app le montre ici : « Ctrl+Maj+E », ou « ⌘⇧E » sous macOS. */
export const keysText = (keys) => (MAC ? MAC_KEYS.reduce((t, [a, b]) => t.replaceAll(a, b), keys) : keys);
/** Valeur `aria-keyshortcuts` telle que l'app l'annonce ici : `Control`, ou `Meta` sous macOS. */
export const keysAria = (aria) => (MAC ? aria.replaceAll("Control", "Meta") : aria);

/** Fenêtre de tous les essais du lot 5b : la scène doit garder au moins 640 px de haut sous les barres. */
export const VIEWPORT = { width: 1280, height: 900 };
/** Bouton d'un élément de barre (CL5b-11). */
export const item = (id) => `button[data-item="${id}"]`;
/** Exports rangés sous la ligne « Exporter » du menu (OT37). */
const EXPORTS = ["export-pdf", "export-pdf-pages", "export-iwb", "export-ubz"];
/** design-l2 (L2-26) : ouvre le menu qui contient l'élément `id` s'il est dans une liste de menu fermée ; sinon rien. OT37 : un
 *  export est une ligne plus bas, sous « Exporter ». */
export async function openMenuOf(page, id) {
  const sel = item(id);
  if (EXPORTS.includes(id) && (await page.locator(sel).count()) === 0) {
    await openMenuOf(page, "export");
    await page.click(item("export"));
    await page.waitForSelector(sel, { timeout: 15000 });
    return;
  }
  const list = page.locator(`[data-menu-list]:has(${sel})`);
  if ((await list.count()) === 0 || (await list.first().isVisible())) return;
  await page.click(`[data-toolbar]:has(${sel}) [data-menu-toggle]`);
  await list.first().waitFor({ state: "visible", timeout: 15000 });
}
/** Barre latérale des pages : si l'îlot `pages` est replié et contient `sel`, le déplie (Déplier) et attend ; rend vrai
 *  s'il l'a dépliée, faux sinon (barre du bas, ou déjà dépliée). Écrit pour marcher avant et après la barre latérale. */
export async function openSideOf(page, sel) {
  const island = page.locator(`[data-island="pages"][data-collapsed="1"]:has(${sel})`);
  if ((await island.count()) === 0) return false;
  await island.first().locator("[data-island-collapse]").click();
  await page.waitForFunction(() => document.querySelector('[data-island="pages"]')?.getAttribute("data-collapsed") === null, null, { timeout: 15000 });
  return true;
}
/** design-l2 (L2-26) : clic sur l'élément `id`, menu ouvert d'abord s'il le faut (fichier, export, Grille, Réglages),
 *  barre latérale des pages dépliée d'abord si l'élément y est (page-add, page-remove...), puis repliée si c'est elle
 *  qui l'a dépliée (T16, comme `pageTo`) : la scène reste libre aux coordonnées de dessin des essais. */
export async function clickItem(page, id) {
  await openMenuOf(page, id);
  const opened = await openSideOf(page, item(id));
  await page.click(item(id));
  if (opened) await page.click('[data-island="pages"] [data-island-collapse]');
}
/** Va à la page `n` (1 à N) par sa miniature `.rb-pages-list [data-page="n"]` ; déplie la barre latérale si besoin, puis
 *  la replie si c'est elle qui l'a dépliée. */
export async function pageTo(page, n) {
  const sel = `.rb-pages-list [data-page="${n}"]`;
  const opened = await openSideOf(page, ".rb-pages-list");
  await page.click(sel);
  await page.waitForFunction((v) => document.querySelector("#stage")?.getAttribute("data-page")?.startsWith(`${v}/`), n, { timeout: 15000 });
  if (opened) await page.click('[data-island="pages"] [data-island-collapse]');
}
/** design-l2 : rectangles des îlots visibles (`.rb-island`), px de page, avec leur `data-island`. */
export function islandBoxes(page) {
  return page.$$eval(".rb-island", (els) =>
    els
      .map((e) => {
        const r = e.getBoundingClientRect();
        return { id: e.getAttribute("data-island"), x: r.x, y: r.y, width: r.width, height: r.height };
      })
      .filter((b) => b.width > 0 && b.height > 0),
  );
}
/** design-l2 : paires d'îlots qui se chevauchent (tolérance 0,5 px), « a/b ». */
export function clashes(boxes) {
  const out = [];
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) if (!apart(boxes[i], boxes[j])) out.push(`${boxes[i].id}/${boxes[j].id}`);
  }
  return out;
}
/** Rectangle de #stage (px de page) ; Echec si absent ou plus bas que `minHeight`. */
export async function stageBox(page, minHeight = 640) {
  const b = await page.locator("#stage").boundingBox();
  if (!b) throw new Echec("#stage absent");
  if (b.height < minHeight) throw new Echec(`scène trop basse : ${b.height} px < ${minHeight} (barres sur plusieurs lignes ?)`);
  return b;
}
/** Point de page d'un point de scène : les gestes des scénarios sont écrits en px de la scène (origine = coin de #stage). */
export const onStage = (box, x, y) => [box.x + x, box.y + y];
/** Souris dont les coordonnées sont en px de la scène (rectangle de #stage relu à chaque geste). */
export function stageMouse(page) {
  const at = async (x, y) => onStage(await stageBox(page), x, y);
  return {
    move: async (x, y, o) => page.mouse.move(...(await at(x, y)), o),
    click: async (x, y, o) => page.mouse.click(...(await at(x, y)), o),
    down: (o) => page.mouse.down(o),
    up: (o) => page.mouse.up(o),
    wheel: (dx, dy) => page.mouse.wheel(dx, dy),
  };
}
/** Vrai si les deux rectangles ne se chevauchent pas (tolérance 0,5 px). */
function apart(a, b) {
  return a.x + a.width <= b.x + 0.5 || b.x + b.width <= a.x + 0.5 || a.y + a.height <= b.y + 0.5 || b.y + b.height <= a.y + 0.5;
}
/** Chaque élément `selector` (ex. `button[data-item]`) hors du rectangle de #stage ; rend la liste des fautifs. */
export async function overlapping(page, selector, stageSelector = "#stage") {
  const stage = await page.locator(stageSelector).boundingBox();
  if (!stage) throw new Echec(`rectangle absent : ${stageSelector}`);
  const bad = [];
  for (const el of await page.locator(selector).all()) {
    const a = await el.boundingBox();
    if (!a) continue; // élément caché : ne recouvre rien
    if (!apart(a, stage)) bad.push((await el.getAttribute("data-item")) ?? selector);
  }
  return bad;
}
/** Rectangles de la barre et de la scène ; `apart` vrai s'ils ne se chevauchent pas. */
export async function noOverlap(page, barSelector, stageSelector = "#stage") {
  const [a, b] = await Promise.all([page.locator(barSelector).boundingBox(), page.locator(stageSelector).boundingBox()]);
  if (!a || !b) throw new Echec(`rectangle absent : ${!a ? barSelector : stageSelector}`);
  return { apart: apart(a, b), bar: a, stage: b };
}
/** OI61 D3 : la scène occupe toute la fenêtre et les barres flottent par-dessus ; « la barre ne recouvre pas la scène »
 *  devient « la barre ne recouvre aucun autre îlot visible ». Rend les `data-island` des autres îlots qui chevauchent
 *  le rectangle `rect` ({x, y, w, h}) ; `ownSelector` : l'îlot de la barre jugée, écarté. */
export async function islandsOverlapping(page, ownSelector, rect) {
  const debug = !!process.env.OI61_DEBUG;
  return page.evaluate(({ ownSelector, rect, debug }) => {
    const own = document.querySelector(ownSelector)?.closest(".rb-island");
    const hit = [];
    for (const el of document.querySelectorAll(".rb-island")) {
      if (el === own) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const apartX = rect.x + rect.w <= r.x + 0.5 || r.x + r.width <= rect.x + 0.5;
      const apartY = rect.y + rect.h <= r.y + 0.5 || r.y + r.height <= rect.y + 0.5;
      if (!apartX && !apartY) hit.push(el.getAttribute("data-island") + (debug ? `@${Math.round(r.x)},${Math.round(r.y)},${Math.round(r.width)}x${Math.round(r.height)}` : ""));
    }
    return hit;
  }, { ownSelector, rect, debug });
}
/** Dépôt simulé (DataTransfer construit dans la page) sur un sélecteur. */
export async function dropFile(page, selector, name, bytes, type = "", at = [50, 50]) {
  await page.evaluate(({ selector, name, bytes, type, at }) => {
    const dt = new DataTransfer();
    dt.items.add(new File([new Uint8Array(bytes)], name, { type }));
    const target = document.querySelector(selector);
    const r = target.getBoundingClientRect();
    for (const t of ["dragover", "drop"]) {
      target.dispatchEvent(new DragEvent(t, { bubbles: true, cancelable: true, dataTransfer: dt, clientX: r.x + at[0], clientY: r.y + at[1] }));
    }
  }, { selector, name, bytes: Array.from(bytes), type, at });
}
/** OG99 (D28) : la boîte « Comment importer ce PDF ? » qu'ouvre un dépôt de PDF : touche la carte `mode` (« editable »
 *  ou « page »), puis « Importer », et attend la fermeture. Les essais qui déposent un PDF y répondent « page » (import
 *  d'avant) ; l'essai OG99 joue aussi le clavier. */
export async function choosePdf(page, mode) {
  const dialog = '[data-panel="pdf-import"]';
  await page.waitForSelector(dialog, { state: "visible", timeout: 30000 });
  await page.click(`${dialog} [data-choice="${mode}"]`);
  await page.click(`${dialog} [data-pdf-action="import"]`);
  await page.waitForSelector(dialog, { state: "detached", timeout: 30000 });
}
/** OG99 (D26), OH69 (D29) : mesures « pdf-extraction p<n> » et « pdf-pose p<n> » de la chronologie de performance, en
 *  millisecondes arrondies, dans l'ordre de la chronologie. */
export function pdfMeasures(page) {
  return page.evaluate(() => performance.getEntriesByType("measure").filter((m) => /^pdf-(extraction|pose) p\d+$/.test(m.name)).map((m) => ({ name: m.name, ms: Math.round(m.duration) })));
}
/** Dépôt simulé de plusieurs fichiers ensemble (C15, X13) : un seul DataTransfer, un seul `drop`. */
export async function dropFiles(page, selector, files, at = [50, 50]) {
  await page.evaluate(({ selector, files, at }) => {
    const dt = new DataTransfer();
    for (const f of files) dt.items.add(new File([new Uint8Array(f.bytes)], f.name, { type: f.type ?? "" }));
    const target = document.querySelector(selector);
    const r = target.getBoundingClientRect();
    for (const t of ["dragover", "drop"]) {
      target.dispatchEvent(new DragEvent(t, { bubbles: true, cancelable: true, dataTransfer: dt, clientX: r.x + at[0], clientY: r.y + at[1] }));
    }
  }, { selector, files: files.map((f) => ({ name: f.name, type: f.type ?? "", bytes: Array.from(f.bytes) })), at });
}
/** Onglets de la barre (`[data-tab]` seul attrape aussi les scènes cachées `.rb-stage[data-tab]`). */
export const TAB = '[role="tab"][data-tab]';

/** CSP de la coque (`apps/desktop/src-tauri/tauri.conf.json`), envoyée telle quelle par le serveur d'essai (R22) : un
 *  défaut de CSP se voit dans l'essai. Seule copie (R22 de C7b, F31 de C10b) : les essais l'importent. */
export function coqueCsp() {
  const conf = JSON.parse(readFileSync(join(ROOT, "apps", "desktop", "src-tauri", "tauri.conf.json"), "utf8"));
  const csp = conf.app.security.csp;
  return Object.entries(csp).map(([d, v]) => `${d} ${Array.isArray(v) ? v.join(" ") : v}`).join("; ");
}

/** En-tête de la page hôte du bloc servie par le banc (OI69, DA-3) : `BLOC_CSP` lue telle quelle dans
 *  `apps/web/src/web/bloc-csp.ts` (seule source), précédée de `sandbox allow-scripts` et de `frame-ancestors 'self'`. */
export function blocCsp() {
  const ts = readFileSync(join(ROOT, "apps", "web", "src", "web", "bloc-csp.ts"), "utf8");
  const m = /BLOC_CSP =(?:\s|\/\/[^\n]*)*"([^"]+)"/.exec(ts);
  if (!m) throw new Error("BLOC_CSP introuvable dans apps/web/src/web/bloc-csp.ts");
  return `sandbox allow-scripts; frame-ancestors 'self'; ${m[1]}`;
}

// PNG fabriqués par les essais (C2, C6a, C5 ; I34) : RVB 8 bits, une ligne filtrée 0 par rangée ; jamais téléchargés.
const CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
/** PNG RVB 8 bits `w × h` ; `at(x, y)` rend la couleur [r, g, b] du pixel. `channels` 4 (OI75) : PNG RVBA, `at` rend
 *  [r, g, b, a]. */
export function rgbPng(w, h, at, channels = 3) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = channels === 4 ? 6 : 2;
  const raw = Buffer.concat(
    Array.from({ length: h }, (_, y) => {
      const row = Buffer.alloc(1 + channels * w);
      for (let x = 0; x < w; x++) row.set(at(x, y), 1 + channels * x);
      return row;
    }),
  );
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}
/** PNG RVB 8 bits d'une seule couleur. */
export const solidPng = (w, h, rgb) => rgbPng(w, h, () => rgb);
/** Entrées d'un ZIP (.roomboard) par son répertoire central : nom → octets (stored ou deflate). Repris de
 *  `c2-image-navigateur.mjs` et `c14-media-navigateur.mjs`, qui en avaient deux copies (C6b, B24). */
export function zipEntries(buf) {
  let eocd = buf.length - 22;
  while (eocd >= 0 && buf.readUInt32LE(eocd) !== 0x06054b50) eocd--;
  if (eocd < 0) throw new Echec("fichier enregistré : ZIP sans répertoire central");
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const out = new Map();
  for (let i = 0; i < count; i++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Echec("fichier enregistré : répertoire central illisible");
    const method = buf.readUInt16LE(p + 10);
    const csize = buf.readUInt32LE(p + 20);
    const nlen = buf.readUInt16LE(p + 28);
    const xlen = buf.readUInt16LE(p + 30);
    const clen = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const name = buf.toString("utf8", p + 46, p + 46 + nlen);
    const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const data = buf.subarray(start, start + csize);
    out.set(name, method === 0 ? Buffer.from(data) : inflateRawSync(data));
    p += 46 + nlen + xlen + clen;
  }
  return out;
}

/** Empreinte SHA-256 en hexadécimal minuscule (nom d'entrée `assets/<sha>.<ext>`). */
export const sha256 = (b) => createHash("sha256").update(b).digest("hex");

/** OG11 (personnalisation-2) : replie le panneau d'options à gauche avant tout chargement, pour qu'un tracé ancien ne le
 *  rencontre pas. Pose par `page.addInitScript` la clé d'îlot de `device-settings.ts` (`roomboard.ilot.<profil>.options`,
 *  valeur `{ "collapsed": true }`) ; sans `profileId`, pour les profils fournis (« defaut », « simple »). À appeler avant `goto`. */
export async function foldOptions(page, profileId = null) {
  const ids = profileId === null ? ["defaut", "simple"] : [profileId];
  await page.addInitScript((keys) => {
    for (const k of keys) window.localStorage.setItem(k, JSON.stringify({ collapsed: true }));
  }, ids.map((id) => `roomboard.ilot.${encodeURIComponent(id).replaceAll(".", "%2E")}.options`));
}

/** OT35 (C4) : panneau d'options ouvert, comme chez un enseignant qui l'a déplié une fois (il est replié au premier lancement) ;
 *  un repli déjà gardé (`foldOptions`, ou choisi pendant l'essai) n'est pas touché. À appeler avant `goto`. */
export async function unfoldOptions(page) {
  await page.addInitScript((keys) => {
    for (const k of keys) if (window.localStorage.getItem(k) === null) window.localStorage.setItem(k, JSON.stringify({ collapsed: false }));
  }, ["defaut", "simple"].map((id) => `roomboard.ilot.${id}.options`));
}

/** OT37 (§ 6) : « Bloc de code » n'est plus dans « Outils de classe » : l'ajoute à la barre d'outils par l'éditeur de profil, comme
 *  un enseignant, puis attend son bouton. Sans effet s'il y est déjà. */
export async function addCodeButton(page) {
  if ((await page.locator(item("code-block")).count()) > 0) return;
  await page.click(item("profiles"));
  await page.click('[data-profile-cmd="edit"]');
  await page.waitForSelector("[data-profile-editor]");
  await page.click('[data-edit="bar"] [data-choice="outils"]');
  await page.click('[data-edit-bar="outils"] button[data-edit="add"]');
  await page.click('[data-add-choice="action:code-block"]');
  await page.fill('input[data-edit="new-name"]', "Avec le code");
  await page.click('button[data-edit="save-new"]');
  await page.waitForSelector("[data-profile-editor]", { state: "detached" });
  await page.waitForSelector(item("code-block"), { timeout: 15000 });
  await frames(page);
}

/** OT35 (C12) : le bouton « Autres couleurs » du trait : dans la rangée de la barre avec un outil, dans le panneau pour une sélection. */
export const PALETTE = '[data-row-palette], [data-options] [data-more-colors="strokeColor"]';
/** OT35 (C12) : le bouton d'une valeur d'option, où qu'il soit : couleur et largeur du trait sont dans la rangée de la barre
 *  quand un outil est pris, dans le panneau quand un objet est choisi (jamais les deux à la fois). */
export function optionSel(key, value) {
  const inPanel = `[data-options] [data-option="${key}"] [data-option-value="${value}"]`;
  if (key === "strokeWidth") return `[data-row-width="${value}"], ${inPanel}`;
  // OT37 (§ 6) : outil Texte : couleur, police et taille dans la rangée du texte.
  if (key === "font") return `[data-format-font="${value}"], ${inPanel}`;
  if (key === "fontSize") return `[data-format-size="${value}"], ${inPanel}`;
  const id = { "#000000": "noir", "#dc2626": "rouge", "#1d4ed8": "bleu" }[value];
  return key === "strokeColor" && id !== undefined ? `[data-row-colors] [data-preset="${id}"], [data-format-color="${id}"], ${inPanel}` : inPanel;
}

/** OG23 (déc. 7) : toutes les sections du panneau d'options ouvertes avant tout chargement (clé `roomboard.options-sections`
 *  de `device-settings.ts`), pour qu'un essai ancien trouve les corps visibles. À appeler avant `goto`. */
export async function openOptionSections(page) {
  await unfoldOptions(page);
  const keys = ["strokeColor", "background", "fillStyle", "strokeWidth", "pressure", "strokeStyle", "roughness", "roundness", "font", "fontSize", "textAlign", "lineSpacing", "paragraphSpacing", "arrowType", "arrowheads", "opacity", "image", "media", "model3d", "layers", "align", "transform", "actions"];
  await page.addInitScript((ks) => window.localStorage.setItem("roomboard.options-sections", JSON.stringify(Object.fromEntries(ks.map((k) => [k, true])))), keys);
}

/** OG72 (G6) : les réglages de C9 et d'OG69 sont sous « Réglages fins » du Créateur de grille, replié sur une page sans
 *  grille : l'ouvre s'il est replié (panneau `#grille` déjà ouvert ou en train de s'ouvrir). */
export async function gridFine(page) {
  const sel = '#grille [data-grille="fine"]';
  await page.waitForSelector(sel, { state: "visible", timeout: 15000 });
  if ((await page.getAttribute(sel, "aria-expanded")) !== "true") await page.click(sel);
  await page.waitForSelector('#grille [data-grille="kind"]', { state: "visible", timeout: 15000 });
}

/** OH73 : relève chaque bulle d'avis (texte) dès son apparition, car elle s'efface seule ; à appeler avant `page.goto`. */
export async function watchToasts(page) {
  await page.addInitScript(() => {
    window.__bulles = [];
    new MutationObserver(() => {
      const t = document.querySelector(".rb-toasts[role=status] .rb-toast-text")?.innerText;
      if (t && window.__bulles.at(-1) !== t) window.__bulles.push(t);
    }).observe(document, { childList: true, subtree: true, characterData: true });
  });
}

/** Bulles relevées depuis le rang `from` (`watchToasts`). */
export const toastsSince = (page, from = 0) => page.evaluate((f) => window.__bulles.slice(f), from);

/** Attend (30 s) qu'une bulle relevée depuis `from` contienne `text` ; rend les bulles relevées depuis `from`. */
export async function waitToast(page, from, text) {
  await page.waitForFunction(([f, t]) => window.__bulles.slice(f).some((b) => b.includes(t)), [from, text], { timeout: 30000 }).catch(async () => {
    throw new Echec(`bulle attendue « ${text} » ; vues : ${(await toastsSince(page, from)).join(" | ")}`);
  });
  return toastsSince(page, from);
}

/** OT36 (C25) : un import retire le « Sans titre » actif jamais touché. À lire AVANT l'import : nombre d'onglets en plus à
 *  attendre (0 ou 1) ; les onglets présents sont retenus pour `attendreNouvelOnglet`. */
export function gainDImport(page) {
  return page.evaluate(() => {
    window.__ongletsAvant = [...document.querySelectorAll('[role="tab"][data-tab]')].map((t) => t.getAttribute("data-tab"));
    const t = document.querySelector('[role="tab"][data-tab][aria-selected="true"]');
    return t !== null && t.textContent.startsWith("Sans titre") && !t.hasAttribute("data-dirty") ? 0 : 1;
  });
}

/** Onglet montré absent avant l'import : le compte seul ne change pas quand le « Sans titre » vide est remplacé. */
export function attendreNouvelOnglet(page, timeout = 60000) {
  return page.waitForFunction(() => {
    const t = document.querySelector('[role="tab"][data-tab][aria-selected="true"]');
    return t !== null && !window.__ongletsAvant.includes(t.getAttribute("data-tab"));
  }, null, { timeout });
}
