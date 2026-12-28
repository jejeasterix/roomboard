#!/usr/bin/env node
// Fabrique docs/guide/guide-roomboard.pdf (A4). Depuis la racine du dépôt :
//   pnpm install --frozen-lockfile && bash scripts/verifier.sh && node docs/guide/fabriquer.mjs
// (`verifier.sh` construit les modules Wasm et apps/web/dist ; un build déjà là suffit.) Avec `--images <dossier>` : chaque page en PNG (pdftoppm).
// Source unique : les dessins et les phrases des gestes viennent de l'Aide (`ui/help/`, `ui/shortcuts.ts`), lus tels quels ;
// les captures sont prises dans l'application construite, sur des documents fictifs. Aucune dépendance ajoutée.
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { loadPlaywright, ROOT, serve } from "../../scripts/essais/commun.mjs";
import { PAGES, VERSION } from "./pages.mjs";

const argv = process.argv.slice(2);
const flag = (name) => { const i = argv.indexOf(name); return i < 0 ? undefined : argv[i + 1]; };
const out = join(ROOT, "docs", "guide", "guide-roomboard.pdf");
const only = flag("--seul"); // mise au point : ne fabrique que les pages dont la clé contient ce mot, sans écrire le PDF du dépôt
const images = flag("--images");

const web = join(ROOT, "apps", "web");
const vite = await import(pathToFileURL(createRequire(join(web, "package.json")).resolve("vite")).href);
const loader = await vite.createServer({ root: web, configFile: join(web, "vite.config.ts"), server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error", ssr: { noExternal: ["roughjs"] }, optimizeDeps: { noDiscovery: true } });
const load = (p) => loader.ssrLoadModule(p);
const [{ PICTURES }, { pieces }, shortcuts, { ICONS, ICON_VIEWBOX }, { WIDE, HIGH }] = await Promise.all(["/src/ui/help/pictures.ts", "/src/ui/help/buttons.ts", "/src/ui/shortcuts.ts", "/src/ui/icons.ts", "/src/ui/help/pieces.ts"].map(load));
await loader.close();

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const attrs = (a) => Object.entries(a).map(([k, v]) => ` ${k}="${esc(v)}"`).join("");
const marks = (list) => list.map(([tag, a, inside]) => `<${tag}${attrs(a)}>${typeof inside === "string" ? esc(inside) : marks(inside ?? [])}</${tag}>`).join("");
const picture = (id) => `<svg class="rb-help-pic" viewBox="0 0 ${WIDE} ${HIGH}">${marks(PICTURES[id])}</svg>`;
const icon = (name) => { if (!ICONS[name]) throw new Error(`icône inconnue : ${name}`); return `<svg class="ic" viewBox="${ICON_VIEWBOX}">${marks(ICONS[name])}</svg>`; };
/** Un guillemet ou un deux-points ne passe pas seul à la ligne (comme `HelpText`). */
const glued = (t) => t.replace(/« | (?=[»:;?!%])/g, (m) => m.replace(" ", "\u00a0"));
/** La phrase de l'Aide, chaque bouton dessiné avec son icône. */
const sentence = (text, id) => pieces(text, id).map((p) => (p.icon === undefined ? esc(glued(p.text)) : `<span class="bt">${p.icon ? icon(p.icon) : ""}${esc(p.text.replace(/^« (.+) »$/, "$1"))}</span>`)).join("");

const GESTURES = new Map(Object.entries(shortcuts).filter(([k]) => k.endsWith("_GESTURES")).flatMap(([, v]) => v.map((g) => [g.id, g])));
function gesture(spec) {
  const g = typeof spec === "string" ? GESTURES.get(spec) : spec;
  if (!g) throw new Error(`geste inconnu de l'Aide : ${spec}`);
  const art = PICTURES[g.id] ? picture(g.id) : g.icon ? `<div class="big">${icon(g.icon)}</div>` : "";
  return `<li class="${art ? "" : "nu"}">${art}<div><b>${esc(g.label)}</b><p>${sentence(g.touch, g.id)}</p></div></li>`;
}

const pw = await loadPlaywright();
if (!pw) { console.error("Playwright absent (cache npx)"); process.exit(2); }
const server = await serve();
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await pw.chromium.launch({ args: ["--no-sandbox", "--disable-lcd-text", "--force-color-profile=srgb"] });
try {
  const chosen = PAGES.filter((p) => !only || only.split(",").includes(p.key));
  const sections = [];
  for (const [i, p] of chosen.entries()) {
    const shots = await p.views({ browser, base });
    console.log(`page ${p.key} : ${shots.length} capture(s)`);
    const figures = shots.map((s) => {
      if (only) writeFileSync(join(tmpdir(), `guide-${p.key}-${sections.length}.jpg`), s.jpeg);
      return `<figure style="width:${s.width ?? 100}%"><img src="data:image/jpeg;base64,${s.jpeg.toString("base64")}">${s.caption ? `<figcaption>${esc(s.caption)}</figcaption>` : ""}</figure>`;
    }).join("");
    sections.push(`<section data-key="${p.key}"><h2><span>${i + 2}</span>${esc(p.title)}</h2>${p.intro ? `<p class="intro">${sentence(p.intro, "")}</p>` : ""}
<div class="shots">${figures}</div><ul class="${p.gestures.length > 3 ? "deux" : ""}">${p.gestures.map(gesture).join("")}</ul>${p.note ? `<p class="note">${sentence(p.note, "")}</p>` : ""}</section>`);
  }
  const cover = `<section class="cover"><h1>RoomBoard</h1><p class="sous">Le guide illustré de votre première séance</p>
<ol start="2">${chosen.map((p) => `<li>${esc(p.title)}</li>`).join("")}</ol>
<p class="note">${esc(glued(VERSION))}</p></section>`;
  const tokens = readFileSync(join(web, "src", "ui", "rb.css"), "utf8").match(/--rf-[\w-]+:\s*[^;{}]+;/g) ?? [];
  const help = readFileSync(join(web, "src", "ui", "help.css"), "utf8").split("\n").filter((l) => l.startsWith(".rb-help-pic")).join("\n");
  const fonts = ["Regular", "Bold"].map((w, i) => `@font-face{font-family:Guide;font-weight:${[400, 700][i]};src:url(data:font/ttf;base64,${readFileSync(join(web, "public", "fonts", "liberation", `LiberationSans-${w}.ttf`)).toString("base64")})}`).join("");
  const css = `${fonts}:root{${[...new Set(tokens)].join("")}}${help}${readFileSync(join(ROOT, "docs", "guide", "guide.css"), "utf8")}`;
  const html = `<!doctype html><html lang="fr"><meta charset="utf-8"><title>RoomBoard — guide illustré</title><style>${css}</style><body>${cover}${sections.join("")}</body></html>`;

  const page = await browser.newPage({ viewport: { width: 794, height: 1123 } });
  await page.setContent(html, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  // Une page qui déborde serait coupée : la fabrication échoue.
  const over = await page.$$eval("section", (all) => all.filter((s) => s.scrollHeight > s.clientHeight + 1 || s.scrollWidth > s.clientWidth + 1).map((s) => `${s.dataset.key ?? "couverture"} (+${s.scrollHeight - s.clientHeight} px)`));
  const target = only ? join(tmpdir(), "guide-essai.pdf") : out;
  await page.pdf({ path: target, preferCSSPageSize: true, printBackground: true });
  console.log(`${target} : ${sections.length + 1} pages attendues, ${(statSync(target).size / 1e6).toFixed(2)} Mo`);
  if (over.length) { console.error(`pages qui débordent : ${over.join(", ")}`); process.exitCode = 1; }
  if (images) {
    mkdirSync(images, { recursive: true });
    execFileSync("pdftoppm", ["-png", "-scale-to-x", "1200", "-scale-to-y", "-1", target, join(images, "page")]);
  }
} finally {
  await browser.close();
  server.close();
}
