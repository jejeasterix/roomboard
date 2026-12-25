#!/usr/bin/env node
// OJ83 (D19) : mesure du temps d'un « Retirer le fond » avec le Worker de l'application construite (apps/web/dist), sur
// des photos fabriquées de 1, 3 et 12 Mpx (fond bruité, disque au centre ; le calcul ne dépend pas du contenu).
// Deux usages :
//   node scripts/essais/oj83-detourage-mesure.mjs            mesure sur cette machine (Chromium sans tête de Playwright),
//                                                            1 fil (sans isolation) puis 4 fils (COOP/COEP) ; tableau.
//   node scripts/essais/oj83-detourage-mesure.mjs --serveur [--port 8083] [--reseau]
//                                                            sert la page sur cette machine (127.0.0.1) ; OT33 (OK42) :
//                                                            le réseau local seulement avec `--reseau`, pour l'iPad et le PC de
//                                                            classe : ouvrir l'adresse affichée dans Safari ou Edge,
//                                                            toucher « Mesurer », lire ou photographier le tableau.
//                                                            `/mesure` : 1 fil (comme l'application) ; `/mesure?isole=1` :
//                                                            page isolée (COOP/COEP), jusqu'à 4 fils.
// Rien n'est écrit sur le disque ; aucune requête hors de cette machine (sauf `--serveur --reseau`, qui sert le réseau local). Code de sortie : 0, 1 échec, 2 outil absent.
import { readdirSync } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { createServer } from "node:http";
import { networkInterfaces } from "node:os";
import { extname, join, normalize, sep } from "node:path";
import { DIST, loadPlaywright } from "./commun.mjs";

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".wasm": "application/wasm", ".onnx": "application/octet-stream", ".css": "text/css" };
const ISOLE = { "Cross-Origin-Opener-Policy": "same-origin", "Cross-Origin-Embedder-Policy": "require-corp" };

/** Worker du détourage émis par vite (nom empreinté). */
function workerUrl() {
  const f = readdirSync(join(DIST, "assets")).find((n) => /^detourage-worker-.*\.js$/.test(n));
  if (f === undefined) throw new Error("apps/web/dist/assets/detourage-worker-*.js absent : construire d'abord l'application");
  return `/assets/${f}`;
}

/** Page de mesure : fabrique les photos, crée le Worker de l'application, mesure. */
const page = (worker) => `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>Mesure — retirer le fond</title>
<style>body{font:16px system-ui,sans-serif;margin:24px;color:#182946}button{font:inherit;min-height:48px;padding:0 20px;border-radius:8px;border:0;background:#6044EB;color:#fff}table{border-collapse:collapse;margin-top:16px}td,th{border:1px solid #E0E0E8;padding:6px 10px;text-align:right}pre{white-space:pre-wrap}</style>
<h1>Mesure — retirer le fond</h1>
<p><button id="go">Mesurer</button> <span id="etat"></span></p>
<pre id="info"></pre><table id="t"><tr><th>photo</th><th>1er passage (ms, chargement compris)</th><th>médiane des 3 suivants (ms)</th><th>un trait du pinceau (ms)</th></tr></table>
<script type="module">
const WORKER = ${JSON.stringify(worker)};
const TAILLES = [[1000, 1000, "1 Mpx"], [2000, 1500, "3 Mpx"], [4000, 3000, "12 Mpx"]];
const fils = self.crossOriginIsolated ? Math.max(1, Math.min(4, navigator.hardwareConcurrency || 1)) : 1;
document.getElementById("info").textContent = [navigator.userAgent, "cœurs : " + navigator.hardwareConcurrency, "isolée : " + self.crossOriginIsolated, "fils demandés : " + fils].join("\\n");
async function photo(w, h) {
  const c = new OffscreenCanvas(w, h), g = c.getContext("2d");
  g.fillStyle = "#808480"; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 400; i++) { g.fillStyle = "hsl(" + (i * 37 % 360) + ",15%," + (40 + i % 30) + "%)"; g.fillRect((i * 7919) % w, (i * 104729) % h, w / 40, h / 40); }
  g.fillStyle = "#eb781e"; g.beginPath(); g.arc(w / 2, h / 2, Math.min(w, h) / 3, 0, 7); g.fill();
  return c.convertToBlob({ type: "image/png" });
}
let n = 0;
function demander(wk, message) {
  return new Promise((ok, ko) => {
    const id = ++n;
    wk.onmessage = (e) => { const d = e.data; if (d.id !== id || d.etape) return; if (d.error) ko(new Error(d.error)); else { d.bitmap?.close(); ok({ ...d, id }); } };
    wk.postMessage(message(id));
  });
}
const detourer = (wk, blob) => demander(wk, (id) => ({ id, type: "detourer", source: { cle: "m" + id, blob }, sortie: "s" + id, fils }));
/** Trait « Garder » en travers de la photo, sur le résultat gardé par le Worker (comme dans l'application). */
const peindre = (wk, blob, dernier, w, h) =>
  demander(wk, (id) => ({ id, type: "peindre", cible: { cle: "s" + dernier, blob }, base: { cle: "m" + dernier, blob }, sortie: "t" + id, trait: { mode: "garder", rayon: Math.round(w / 40), points: [w * 0.2, h * 0.2, w * 0.8, h * 0.8] } }));
async function mesurer() {
  const res = { ua: navigator.userAgent, coeurs: navigator.hardwareConcurrency, isolee: self.crossOriginIsolated, fils, photos: [] };
  const wk = new Worker(WORKER, { type: "module" });
  try {
    for (const [w, h, nom] of TAILLES) {
      document.getElementById("etat").textContent = nom + "…";
      const blob = await photo(w, h);
      const fois = [];
      let dernier = 0;
      for (let i = 0; i < 4; i++) { const t = performance.now(); dernier = (await detourer(wk, blob)).id; fois.push(Math.round(performance.now() - t)); }
      const suite = fois.slice(1).sort((a, b) => a - b);
      const t = performance.now(); await peindre(wk, blob, dernier, w, h); const trait = Math.round(performance.now() - t);
      res.photos.push({ nom, w, h, premier: fois[0], mediane: suite[1], trait });
      const tr = document.createElement("tr"); tr.innerHTML = "<td>" + nom + "</td><td>" + fois[0] + "</td><td>" + suite[1] + "</td><td>" + trait + "</td>";
      document.getElementById("t").append(tr);
    }
    document.getElementById("etat").textContent = "fini";
  } catch (e) { res.erreur = String(e); document.getElementById("etat").textContent = "échec : " + e; }
  finally { wk.terminate(); }
  window.__mesure = res;
  return res;
}
document.getElementById("go").onclick = () => mesurer();
window.mesurer = mesurer;
</script>`;

function serveur(host, port) {
  const worker = workerUrl();
  const s = createServer(async (req, res) => {
    const u = new URL(req.url ?? "/", "http://local");
    // Isolation choisie par la page (`?isole=1`) et gardée par un témoin pour ses sous-ressources (Worker, moteur).
    const isole = u.searchParams.get("isole") === "1" || (req.headers.cookie ?? "").includes("isole=1");
    const h = isole ? ISOLE : {};
    try {
      if (u.pathname === "/mesure") {
        res.writeHead(200, { "content-type": TYPES[".html"], "set-cookie": `isole=${isole ? 1 : 0}; Path=/`, ...h }).end(page(worker));
        return;
      }
      const rel = normalize(decodeURIComponent(u.pathname)).replace(/^[/\\]+/, "");
      const file = join(DIST, rel);
      if (!file.startsWith(DIST + sep) || !(await stat(file)).isFile()) throw new Error("absent");
      res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream", ...h }).end(await readFile(file));
    } catch {
      res.writeHead(404).end();
    }
  });
  return new Promise((ok) => s.listen(port, host, () => ok(s)));
}

async function surCetteMachine() {
  const pw = await loadPlaywright();
  if (!pw) {
    console.error("mesure : outil absent — Playwright introuvable");
    return 2;
  }
  const s = await serveur("127.0.0.1", 0);
  const port = s.address().port;
  const browser = await pw.chromium.launch({ args: ["--no-sandbox"] });
  try {
    for (const isole of [false, true]) {
      const ctx = await browser.newContext();
      await ctx.route("**/*", (r) => (new URL(r.request().url()).hostname === "127.0.0.1" ? r.continue() : r.abort()));
      const p = await ctx.newPage();
      await p.goto(`http://127.0.0.1:${port}/mesure${isole ? "?isole=1" : "?isole=0"}`);
      const r = await p.evaluate(() => window.mesurer());
      if (r.erreur) throw new Error(r.erreur);
      console.log(`\n${isole ? "page isolée (COOP/COEP)" : "sans isolation (comme l'application)"} : ${r.fils} fil(s), ${r.coeurs} cœurs, isolée ${r.isolee}`);
      console.log("| photo | 1er passage, chargement compris (ms) | médiane des 3 suivants (ms) | un trait du pinceau (ms) |\n|---|---|---|---|");
      for (const x of r.photos) console.log(`| ${x.nom} (${x.w} × ${x.h}) | ${x.premier} | ${x.mediane} | ${x.trait} |`);
      await ctx.close();
    }
    return 0;
  } catch (e) {
    console.error(`mesure : ÉCHEC — ${e instanceof Error ? e.message : e}`);
    return 1;
  } finally {
    await browser.close();
    s.close();
  }
}

async function surLeReseau() {
  const i = process.argv.indexOf("--port");
  const port = i > 0 ? Number(process.argv[i + 1]) : 8083;
  // OT33 (OK42) : la boucle locale par défaut ; le réseau local seulement sur demande écrite.
  const reseau = process.argv.includes("--reseau");
  await serveur(reseau ? "0.0.0.0" : "127.0.0.1", port);
  if (!reseau) {
    console.log(`Page de mesure servie sur cette machine seulement : http://127.0.0.1:${port}/mesure\nPour l'iPad ou le PC : relancer avec --reseau. Arrêt : Ctrl+C.`);
    return new Promise(() => undefined);
  }
  const ips = Object.values(networkInterfaces()).flat().filter((a) => a && a.family === "IPv4" && !a.internal).map((a) => a.address);
  console.log("Page de mesure servie. Sur l'iPad ou le PC, ouvrir :");
  for (const ip of ips) console.log(`  http://${ip}:${port}/mesure            (1 fil, comme l'application)\n  http://${ip}:${port}/mesure?isole=1    (jusqu'à 4 fils)`);
  console.log("Arrêt : Ctrl+C.");
  return new Promise(() => undefined);
}

process.exitCode = await (process.argv.includes("--serveur") ? surLeReseau() : surCetteMachine());
