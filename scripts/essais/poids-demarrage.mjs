#!/usr/bin/env node
// OH46 M4 : poids du paquet de démarrage (fichiers JS et CSS que la page charge à l'ouverture : scripts, préchargements
// et feuilles de `index.html`, puis leurs imports statiques, de proche en proche ; jamais les `import()` à la demande),
// et poids du morceau MathLive (morceaux `mathlive-*`, CSS et polices sous `mathlive/`), en octets bruts et gzip -9.
// Usage : node scripts/essais/poids-demarrage.mjs [--dist <build>] [--json]
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, normalize, relative } from "node:path";
import { gzipSync } from "node:zlib";
import { DIST } from "./commun.mjs";

const argv = process.argv.slice(2);
const dist = argv.includes("--dist") ? argv[argv.indexOf("--dist") + 1] : DIST;
const size = (f) => { const b = readFileSync(f); return { raw: b.length, gz: gzipSync(b, { level: 9 }).length }; };
const sum = (files) => files.reduce((a, f) => { const s = size(f); return { raw: a.raw + s.raw, gz: a.gz + s.gz }; }, { raw: 0, gz: 0 });

const html = readFileSync(join(dist, "index.html"), "utf8");
const roots = [...html.matchAll(/<(?:script[^>]*\bsrc|link[^>]*\bhref)="([^"]+\.(?:js|mjs|css))"/g)].map((m) => join(dist, m[1]));
const seen = new Set();
const queue = [...roots];
while (queue.length > 0) {
  const f = normalize(queue.shift());
  if (seen.has(f) || !existsSync(f)) continue;
  seen.add(f);
  if (!/\.m?js$/.test(f)) continue;
  const src = readFileSync(f, "utf8");
  // Imports statiques seulement : `import … from "./x"`, `import "./x"`, `export … from "./x"` ; `import("./x")` exclu.
  for (const m of src.matchAll(/(?:\bimport|\bexport)\s*(?:[\w*{}\s,$]+?\s*from\s*)?["'](\.{1,2}\/[^"']+)["']/g)) queue.push(join(dirname(f), m[1]));
}
const boot = [...seen].sort();
const files = (dir, test) => (existsSync(dir) ? readdirSync(dir, { recursive: true }).map((n) => join(dir, String(n))).filter((p) => statSync(p).isFile() && test(p)) : []);
const mlCode = files(join(dist, "assets"), (p) => /mathlive/i.test(p));
const mlCss = files(join(dist, "mathlive"), (p) => p.endsWith(".css"));
const mlFonts = files(join(dist, "mathlive"), (p) => /\.woff2?$/.test(p));
const bootMl = boot.filter((p) => /mathlive/i.test(p));
const out = {
  boot: { files: boot.map((p) => relative(dist, p)), ...sum(boot) },
  bootMathlive: bootMl.map((p) => relative(dist, p)),
  mathliveCode: { files: mlCode.map((p) => relative(dist, p)), ...sum(mlCode) },
  mathliveCss: sum(mlCss),
  mathliveFonts: { count: mlFonts.length, ...sum(mlFonts) },
};
if (argv.includes("--json")) console.log(JSON.stringify(out, null, 2));
else {
  console.log(`démarrage : ${out.boot.files.length} fichiers, ${out.boot.raw} o bruts, ${out.boot.gz} o gzip`);
  for (const f of out.boot.files) console.log(`  ${f} ${size(join(dist, f)).raw} o`);
  console.log(`démarrage, part de MathLive : ${bootMl.length === 0 ? "aucune" : out.bootMathlive.join(", ")}`);
  console.log(`MathLive (code à la demande) : ${out.mathliveCode.files.join(", ") || "aucun"} ${out.mathliveCode.raw} o bruts, ${out.mathliveCode.gz} o gzip`);
  console.log(`MathLive (CSS) : ${out.mathliveCss.raw} o bruts, ${out.mathliveCss.gz} o gzip`);
  console.log(`MathLive (polices) : ${out.mathliveFonts.count} fichiers, ${out.mathliveFonts.raw} o bruts, ${out.mathliveFonts.gz} o gzip`);
}
