#!/usr/bin/env bash
# Test de coqueCsp (C7b, R22) : exportée par scripts/essais/commun.mjs, CSP de la coque, une seule copie dans
# scripts/essais.
set -uo pipefail
cd "$(dirname "$0")/../.."
fail=0
ko() { echo "ECHEC : $1" >&2; fail=1; }
csp=$(node --input-type=module -e 'import { coqueCsp } from "./scripts/essais/commun.mjs"; console.log(coqueCsp());' 2>&1) || ko "coqueCsp non exportée : $csp"
echo "$csp" | grep -q "style-src 'self' 'unsafe-inline'" || ko "style-src de la coque absent : $csp"
echo "$csp" | grep -q "script-src 'self' 'wasm-unsafe-eval';" || ko "script-src changé : $csp"
# OI69 (T2, T3) : seule directive ouverte, à la lettre ; `script-src` inchangé (ligne au-dessus).
echo "$csp" | grep -q "frame-src 'self' https: rbbloc: http://rbbloc.cadre.localhost;" || ko "frame-src de la coque attendu exactement « 'self' https: rbbloc: http://rbbloc.cadre.localhost » : $csp"
echo "$csp" | grep -q "media-src 'self' blob:" || ko "media-src de la coque absent : $csp"
echo "$csp" | grep -q "connect-src 'self' ipc: http://ipc.localhost blob:" || ko "connect-src blob: de la coque absent : $csp"
n=$(grep -l "function coqueCsp" scripts/essais/*.mjs | wc -l)
[ "$n" -eq 1 ] || ko "coqueCsp définie dans $n fichiers (une seule copie attendue, commun.mjs)"
# OS8 (T1-2) : une seule liste de commandes. Celles de main.rs (generate_handler), celles du manifeste de build.rs et celles que
# les capacités ouvrent (`allow-…`) sont les mêmes ; la page n'en appelle aucune autre. Le refus réel par fenêtre est joué par le test
# `each_window_reaches_only_its_own_commands` de main.rs (tâche `coque` de ci.yml).
out=$(node -e '
const fs = require("fs");
const [tauri, web] = process.argv.slice(1);
const read = (f) => fs.readFileSync(f, "utf8").replace(/\/\/[^\n]*/g, "");
const list = (re, f) => { const m = re.exec(read(tauri + f)); if (!m) { console.log("liste illisible : " + f); process.exit(1); } return m[1].split(",").map((x) => x.trim().replace(/"/g, "").replace(/^\w+::/, "")).filter(Boolean).sort(); };
const handler = list(/generate_handler!\[\n([^\]]*)\]/, "/src/main.rs");
const manifest = list(/COMMANDS: &\[&str\] = &\[([^\]]*)\]/, "/build.rs");
const caps = fs.readdirSync(tauri + "/capabilities").flatMap((f) => JSON.parse(fs.readFileSync(tauri + "/capabilities/" + f, "utf8")).permissions);
const open = [...new Set(caps.filter((p) => typeof p === "string" && p.startsWith("allow-")).map((p) => p.slice(6).replace(/-/g, "_")))].sort();
const files = fs.readdirSync(web, { recursive: true }).filter((f) => /\.tsx?$/.test(f) && !/\.test\./.test(f));
const called = [...new Set(files.flatMap((f) => [...read(web + "/" + f).matchAll(/\binvoke(?:<[^(]*>)?\("(\w+)"/g)].map((m) => m[1])))].sort();
const bad = [];
const less = (a, b, what) => { for (const c of a) if (!b.includes(c)) bad.push(c + " " + what); };
less(handler, manifest, "absente de build.rs");
less(manifest, handler, "dans build.rs, absente de generate_handler");
less(handler, open, "ouverte par aucune capacité");
less(called, handler, "appelée par la page, absente de la coque");
if (handler.length < 20 || called.length < 20) bad.push("listes trop courtes : " + handler.length + " commandes, " + called.length + " appelées");
console.log(bad.join("\n"));
process.exit(bad.length === 0 ? 0 : 1);
' apps/desktop/src-tauri apps/web/src 2>&1) || ko "commandes de la coque : $out"
[ "$fail" -eq 0 ] && echo "coque-csp.test.sh : OK"
exit "$fail"
