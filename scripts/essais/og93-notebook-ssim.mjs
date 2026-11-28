#!/usr/bin/env node
// OG93 : fidélité d'un .notebook mesurée contre sa vignette intégrée (`preview.png`, 200 × 150, page 1). Usage, depuis la
// racine du dépôt :
//   node scripts/essais/og93-notebook-ssim.mjs [--dist <dossier>] [--captures <dossier> --nom <suffixe>] <fichier>…
// Chaque fichier (chemin en argument, jamais copié) est déposé dans un onglet neuf de l'application web servie depuis
// `--dist` (défaut apps/web/dist ; un build « avant » d'un autre worktree se mesure ainsi). La page 1 est cadrée en
// entier (« Ajuster la page », îlots masqués le temps de la prise), prise en 2x, réduite à la taille de la vignette dans
// le navigateur, puis comparée en SSIM (luminance, fenêtre gaussienne 11 × 11, σ 1,5, K1 0,01, K2 0,03 ; Wang et al.
// 2004). La vignette est lue par `unzip -p` ; JPEG nommé .png compris (le navigateur lit sa signature).
// `--captures` : écrit `<fichier>-<nom>.png` (page 1 en 2x) et `<fichier>-vignette.png`. Sortie : une ligne Markdown
// `| fichier | SSIM |` par fichier. Code : 0 réussi, 1 échec, 2 outil absent.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { basename, join, resolve } from "node:path";
import { DIST, TAB, coqueCsp, dropFile, frames, gitSha, item, loadPlaywright, serve } from "./commun.mjs";

const LABEL = "OG93 SSIM";
/** Fenêtre haute : la page SMART (800 × 600) fait 1 920 × 1 440 dans RoomBoard, plus haute qu'une page de 1 080. */
const VIEWPORT = { width: 1400, height: 1500 };
const PAGE_W = 1920;

function args(argv) {
  const o = { dist: DIST, captures: null, nom: "apres", files: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--dist") o.dist = resolve(argv[++i]);
    else if (a === "--captures") o.captures = resolve(argv[++i]);
    else if (a === "--nom") o.nom = argv[++i];
    else o.files.push(a);
  }
  return o;
}

/** SSIM moyen de deux images de même taille (données RVBA), sur la luminance (BT.601). */
function ssimOf({ a, b, w, h }) {
  const luma = (d) => {
    const y = new Float64Array(w * h);
    for (let i = 0; i < w * h; i++) y[i] = 0.299 * d[4 * i] + 0.587 * d[4 * i + 1] + 0.114 * d[4 * i + 2];
    return y;
  };
  const x = luma(a);
  const z = luma(b);
  const R = 5;
  const g = [];
  let s = 0;
  for (let k = -R; k <= R; k++) {
    const v = Math.exp(-(k * k) / (2 * 1.5 * 1.5));
    g.push(v);
    s += v;
  }
  for (let k = 0; k < g.length; k++) g[k] /= s;
  const blur = (src) => {
    const t = new Float64Array(w * h);
    const out = new Float64Array(w * h);
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        let acc = 0;
        for (let k = -R; k <= R; k++) acc += g[k + R] * src[j * w + Math.min(w - 1, Math.max(0, i + k))];
        t[j * w + i] = acc;
      }
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        let acc = 0;
        for (let k = -R; k <= R; k++) acc += g[k + R] * t[Math.min(h - 1, Math.max(0, j + k)) * w + i];
        out[j * w + i] = acc;
      }
    return out;
  };
  const mul = (p, q) => p.map((v, i) => v * q[i]);
  const mx = blur(x);
  const mz = blur(z);
  const sxx = blur(mul(x, x));
  const szz = blur(mul(z, z));
  const sxz = blur(mul(x, z));
  const C1 = (0.01 * 255) ** 2;
  const C2 = (0.03 * 255) ** 2;
  let total = 0;
  for (let i = 0; i < w * h; i++) {
    const vx = sxx[i] - mx[i] * mx[i];
    const vz = szz[i] - mz[i] * mz[i];
    const cxz = sxz[i] - mx[i] * mz[i];
    total += ((2 * mx[i] * mz[i] + C1) * (2 * cxz + C2)) / ((mx[i] ** 2 + mz[i] ** 2 + C1) * (vx + vz + C2));
  }
  return total / (w * h);
}

async function measure(context, port, file, o) {
  const name = basename(file);
  const bytes = await readFile(file);
  const preview = execFileSync("unzip", ["-p", file, "preview.png"], { maxBuffer: 16 << 20 });
  if (preview.length === 0) throw new Error(`${name} : aucune vignette preview.png`);
  const page = await context.newPage();
  page.on("dialog", (d) => d.accept());
  try {
    await page.goto(`http://127.0.0.1:${port}/?fichiers=repli`);
    await page.waitForSelector("#stage");
    await frames(page);
    const n0 = await page.locator(TAB).count();
    await dropFile(page, "#stage", name, bytes, "");
    await page.waitForFunction((n) => document.querySelectorAll('[role="tab"][data-tab]').length !== n, n0, { timeout: 30000 });
    await page.waitForTimeout(1500);
    await page.click(item("fit-page"));
    await frames(page);
    // Îlots masqués pendant la prise seulement : ils couvriraient le bord de la page.
    await page.addStyleTag({ content: ".rb-island { visibility: hidden !important; }" });
    await frames(page);
    await frames(page);
    const [zoom, tx, ty] = (await page.getAttribute("#stage", "data-camera")).split(",").map(Number);
    const st = await page.locator("#stage").boundingBox();
    const w = PAGE_W * zoom;
    const clip = { x: st.x + tx, y: st.y + ty, width: w, height: (w * 3) / 4 };
    const shot = await page.screenshot({ clip, animations: "disabled", caret: "hide" });
    // Le navigateur décode et réduit (PNG ou JPEG) ; le SSIM se calcule ici (la CSP refuse l'évaluation de code).
    const px = await page.evaluate(
      async ({ shot, preview }) => {
        // Base64 décodé à la main : la CSP de la coque refuse `fetch` sur `data:`.
        const img = (b64) => createImageBitmap(new Blob([Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0))]));
        const [a, b] = await Promise.all([img(shot), img(preview)]);
        const W = b.width;
        const H = b.height;
        const pixels = (bmp) => {
          const c = new OffscreenCanvas(W, H);
          const g = c.getContext("2d");
          g.imageSmoothingEnabled = true;
          g.imageSmoothingQuality = "high";
          g.fillStyle = "#ffffff";
          g.fillRect(0, 0, W, H);
          g.drawImage(bmp, 0, 0, W, H);
          return Array.from(g.getImageData(0, 0, W, H).data);
        };
        return { a: pixels(a), b: pixels(b), w: W, h: H };
      },
      { shot: shot.toString("base64"), preview: preview.toString("base64") },
    );
    const score = ssimOf(px);
    if (o.captures !== null) {
      mkdirSync(o.captures, { recursive: true });
      const stem = name.replace(/\.notebook$/i, "");
      writeFileSync(join(o.captures, `${stem}-${o.nom}.png`), shot);
      const prev = await page.evaluate(async (b64) => {
        const bmp = await createImageBitmap(new Blob([Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0))]));
        const c = new OffscreenCanvas(bmp.width, bmp.height);
        c.getContext("2d").drawImage(bmp, 0, 0);
        const out = await c.convertToBlob({ type: "image/png" });
        let bin = "";
        for (const x of new Uint8Array(await out.arrayBuffer())) bin += String.fromCharCode(x);
        return btoa(bin);
      }, preview.toString("base64"));
      writeFileSync(join(o.captures, `${stem}-vignette.png`), Buffer.from(prev, "base64"));
    }
    return score;
  } finally {
    await page.close();
  }
}

async function main() {
  const o = args(process.argv.slice(2));
  if (o.files.length === 0 || o.files.some((f) => !existsSync(f))) {
    console.error(`${LABEL} : ÉCHEC — usage : node scripts/essais/og93-notebook-ssim.mjs [--dist <dossier>] [--captures <dossier> --nom <suffixe>] <fichier.notebook>…`);
    return 1;
  }
  if (!existsSync(join(o.dist, "index.html"))) {
    console.error(`${LABEL} : ÉCHEC — ${o.dist}/index.html absent : construire l'application web d'abord`);
    return 1;
  }
  const pw = await loadPlaywright();
  if (!pw) {
    console.error(`${LABEL} : outil absent — Playwright introuvable (PLAYWRIGHT_MODULE=…)`);
    return 2;
  }
  const server = await serve({ headers: { "Content-Security-Policy": coqueCsp() }, dist: o.dist });
  const port = server.address().port;
  let browser = null;
  try {
    browser = await pw.chromium.launch({ args: ["--no-sandbox"] });
    const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 2 });
    await context.route("**/*", (route) => (new URL(route.request().url()).hostname === "127.0.0.1" ? route.continue() : route.abort()));
    console.log(`sha ${gitSha()} ; dist ${o.dist}`);
    console.log("| fichier | SSIM |");
    console.log("|---|---|");
    for (const f of o.files) console.log(`| ${basename(f)} | ${(await measure(context, port, f, o)).toFixed(3)} |`);
    return 0;
  } catch (e) {
    console.error(`${LABEL} : ÉCHEC — ${e instanceof Error ? e.message : e}`);
    return 1;
  } finally {
    await browser?.close();
    server.close();
  }
}

process.exit(await main());
