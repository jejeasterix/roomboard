#!/usr/bin/env bash
# Test du contrôle hors ligne (cadrage D27). Faux dist et faux tauri.conf.json dans un dossier temporaire.
set -euo pipefail
racine="$(cd "$(dirname "$0")/../.." && pwd)"
script="$racine/scripts/controle-hors-ligne.mjs"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
echec() { echo "ÉCHEC : $1" >&2; exit 1; }
cas=0

mkdir -p "$tmp/propre/assets" "$tmp/vide"
cat > "$tmp/propre/index.html" <<'EOT'
<!doctype html><svg xmlns="http://www.w3.org/2000/svg"></svg><script type="module" src="./assets/index.js"></script>
EOT
cat > "$tmp/propre/assets/index.js" <<'EOT'
fetch("http://ipc.localhost/plugin%3Adialog%7Copen"); const u = "http://" + p + ".localhost/"; const l = "http://127.0.0.1:4173/";
EOT
cp -r "$tmp/propre" "$tmp/distant"
echo '@import url("https://fonts.googleapis.com/css2?family=Inter");' > "$tmp/distant/assets/style.css"
cat > "$tmp/bonne.json" <<'EOT'
{ "app": { "security": { "csp": {
  "default-src": "'self'",
  "script-src": "'self' 'wasm-unsafe-eval'",
  "connect-src": "'self' ipc: http://ipc.localhost"
} } }, "plugins": { "fs": { "scopeDroppedPaths": false } } }
EOT
cat > "$tmp/nulle.json" <<'EOT'
{ "app": { "security": { "csp": null } } }
EOT
cat > "$tmp/sans-wasm.json" <<'EOT'
{ "app": { "security": { "csp": { "default-src": "'self'", "script-src": "'self'" } } } }
EOT
cat > "$tmp/distante.json" <<'EOT'
{ "app": { "security": { "csp": { "default-src": "'self'", "script-src": "'self' 'wasm-unsafe-eval'", "img-src": "'self' https://cdn.example.com" } } } }
EOT

# 1. dist propre (espace de noms SVG, IPC Tauri, 127.0.0.1) et bonne CSP → 0
node "$script" "$tmp/propre" "$tmp/bonne.json" > "$tmp/out" 2>&1 || echec "cas 1 : refusé ($(cat "$tmp/out"))"
grep -q "controle-hors-ligne : OK" "$tmp/out" || echec "cas 1 : ligne OK absente"
cas=$((cas + 1))
# 2. police distante → 1, l'hôte est nommé
if node "$script" "$tmp/distant" "$tmp/bonne.json" > "$tmp/out" 2>&1; then echec "cas 2 : police distante acceptée"; fi
grep -q "fonts.googleapis.com" "$tmp/out" || echec "cas 2 : hôte non nommé"
cas=$((cas + 1))
# 3. csp null → 1
if node "$script" "$tmp/propre" "$tmp/nulle.json" > "$tmp/out" 2>&1; then echec "cas 3 : csp null acceptée"; fi
grep -q "objet de directives attendu" "$tmp/out" || echec "cas 3 : message absent"
cas=$((cas + 1))
# 4. script-src sans 'wasm-unsafe-eval' → 1
if node "$script" "$tmp/propre" "$tmp/sans-wasm.json" > "$tmp/out" 2>&1; then echec "cas 4 : sans wasm-unsafe-eval accepté"; fi
grep -q "wasm-unsafe-eval" "$tmp/out" || echec "cas 4 : message absent"
cas=$((cas + 1))
# 5. source distante dans la CSP → 1
if node "$script" "$tmp/propre" "$tmp/distante.json" > "$tmp/out" 2>&1; then echec "cas 5 : CSP distante acceptée"; fi
grep -q "cdn.example.com" "$tmp/out" || echec "cas 5 : hôte non nommé"
cas=$((cas + 1))
# 6. dist sans fichier texte (build absent) → 1
if node "$script" "$tmp/vide" "$tmp/bonne.json" > "$tmp/out" 2>&1; then echec "cas 6 : dist vide accepté"; fi
grep -q "aucun fichier texte" "$tmp/out" || echec "cas 6 : message absent"
cas=$((cas + 1))

conf() { # nom, directives JSON supplémentaires
  cat > "$tmp/$1.json" <<EOT
{ "app": { "security": { "csp": { "default-src": "'self'", $2 } } }, "plugins": { "fs": { "scopeDroppedPaths": false } } }
EOT
}
S="'self'"; W="'wasm-unsafe-eval'"
conf hote-nu "\"script-src\": \"$S $W\", \"connect-src\": \"$S api.example.com *.example.com\""
conf script-data "\"script-src\": \"$S $W data: blob:\""
conf script-elem "\"script-src\": \"$S $W\", \"script-src-elem\": \"'unsafe-inline'\""
conf ipc-ailleurs "\"script-src\": \"$S $W\", \"img-src\": \"$S ipc:\""
conf locaux "\"script-src\": \"$S $W\", \"connect-src\": \"$S ipc: http://ipc.localhost *.localhost 127.0.0.1 localhost:1420\", \"img-src\": \"$S data: blob:\""
cp -r "$tmp/propre" "$tmp/proto"
echo '@import url(//fonts.googleapis.com/css2?family=Inter);' > "$tmp/proto/assets/style.css"
cp -r "$tmp/propre" "$tmp/majuscules"
echo 'const u = "HTTPS://CDN.EXAMPLE.COM/x.js";' > "$tmp/majuscules/assets/b.js"
cp -r "$tmp/propre" "$tmp/nip"
echo 'const u = "https://127.0.0.1.nip.io/x";' > "$tmp/nip/assets/c.js"

refuse() { # nom dist conf motif
  if node "$script" "$2" "$3" > "$tmp/out" 2>&1; then echec "cas $1 : accepté"; fi
  grep -q -- "$4" "$tmp/out" || echec "cas $1 : message sans « $4 » ($(cat "$tmp/out"))"
  cas=$((cas + 1))
}
# 7. hôte nu dans la CSP (sans schéma) → 1
refuse 7 "$tmp/propre" "$tmp/hote-nu.json" "api.example.com"
# 8. script-src avec data: blob: → 1 ; script-src-elem 'unsafe-inline' → 1
refuse 8 "$tmp/propre" "$tmp/script-data.json" "script-src"
refuse 9 "$tmp/propre" "$tmp/script-elem.json" "script-src-elem"
# 10. ipc: hors connect-src → 1
refuse 10 "$tmp/propre" "$tmp/ipc-ailleurs.json" "img-src"
# 11. sources locales (ipc:, *.localhost, 127.0.0.1, localhost:port, data:/blob: en img-src) → 0
node "$script" "$tmp/propre" "$tmp/locaux.json" > "$tmp/out" 2>&1 || echec "cas 11 : refusé ($(cat "$tmp/out"))"
cas=$((cas + 1))
# 12-14. dist : //hôte, majuscules, 127.0.0.1.nip.io → 1
refuse 12 "$tmp/proto" "$tmp/bonne.json" "fonts.googleapis.com"
refuse 13 "$tmp/majuscules" "$tmp/bonne.json" "cdn.example.com"
refuse 14 "$tmp/nip" "$tmp/bonne.json" "127.0.0.1.nip.io"

# 15-16. portée fs des dépôts (tauri-plugin-fs, scopeDroppedPaths vrai par défaut : un dossier déposé devient
# lisible et inscriptible par la page) : absente → 1 ; vraie → 1
node -e 'const f=require("fs"); const c=JSON.parse(f.readFileSync(process.argv[1])); delete c.plugins; f.writeFileSync(process.argv[2], JSON.stringify(c))' "$tmp/bonne.json" "$tmp/sans-portee.json"
node -e 'const f=require("fs"); const c=JSON.parse(f.readFileSync(process.argv[1])); c.plugins.fs.scopeDroppedPaths=true; f.writeFileSync(process.argv[2], JSON.stringify(c))' "$tmp/bonne.json" "$tmp/portee-vraie.json"
refuse 15 "$tmp/propre" "$tmp/sans-portee.json" "scopeDroppedPaths"
refuse 16 "$tmp/propre" "$tmp/portee-vraie.json" "scopeDroppedPaths"

# 17-18. dépôt coupé sur la fenêtre main (le dépôt passe par la coque, CL5b-13) : label "main" → 1 ; label absent
# (Tauri le nomme "main") → 1
node -e 'const f=require("fs"); const c=JSON.parse(f.readFileSync(process.argv[1])); c.app.windows=[{label:"main",dragDropEnabled:false}]; f.writeFileSync(process.argv[2], JSON.stringify(c))' "$tmp/bonne.json" "$tmp/depot-coupe.json"
node -e 'const f=require("fs"); const c=JSON.parse(f.readFileSync(process.argv[1])); c.app.windows=[{title:"RoomBoard",dragDropEnabled:false}]; f.writeFileSync(process.argv[2], JSON.stringify(c))' "$tmp/bonne.json" "$tmp/depot-coupe-implicite.json"
refuse 17 "$tmp/propre" "$tmp/depot-coupe.json" "dragDropEnabled"
refuse 18 "$tmp/propre" "$tmp/depot-coupe-implicite.json" "dragDropEnabled"

# 19-23. média lié (C14, M27-M29) : `asset:` admis dans media-src seulement ; protocole d'assets à portée vide et
# feature `protocol-asset` d'accord (le Cargo.toml voisin de la configuration).
conf asset-img "\"script-src\": \"$S $W\", \"img-src\": \"$S asset:\""
refuse 19 "$tmp/propre" "$tmp/asset-img.json" "img-src"
mkdir -p "$tmp/coque"
cat > "$tmp/coque/tauri.conf.json" <<EOT
{ "app": { "security": { "csp": { "default-src": "'self'", "script-src": "'self' 'wasm-unsafe-eval'",
  "media-src": "'self' blob: asset: http://asset.localhost" }, "assetProtocol": { "enable": true, "scope": [] } } },
  "plugins": { "fs": { "scopeDroppedPaths": false } } }
EOT
cat > "$tmp/coque/Cargo.toml" <<'EOT'
[dependencies]
tauri = { version = "2", features = ["protocol-asset"] }
EOT
node "$script" "$tmp/propre" "$tmp/coque/tauri.conf.json" > "$tmp/out" 2>&1 || echec "cas 20 : refusé ($(cat "$tmp/out"))"
cas=$((cas + 1))
mkdir -p "$tmp/coque-portee" "$tmp/coque-sans"
sed 's|"scope": \[\]|"scope": ["$HOME/**"]|' "$tmp/coque/tauri.conf.json" > "$tmp/coque-portee/tauri.conf.json"
cp "$tmp/coque/Cargo.toml" "$tmp/coque-portee/Cargo.toml"
refuse 21 "$tmp/propre" "$tmp/coque-portee/tauri.conf.json" "scope"
cp "$tmp/coque/tauri.conf.json" "$tmp/coque-sans/tauri.conf.json"
printf '[dependencies]\ntauri = { version = "2", features = [] }\n' > "$tmp/coque-sans/Cargo.toml"
refuse 22 "$tmp/propre" "$tmp/coque-sans/tauri.conf.json" "protocol-asset"
# 24. `http://asset.localhost` (forme Windows et Android de `asset:`) admis dans media-src seulement, comme `asset:`
conf asset-host-img "\"script-src\": \"$S $W\", \"img-src\": \"$S http://asset.localhost\""
refuse 24 "$tmp/propre" "$tmp/asset-host-img.json" "asset.localhost"
# 25. `blob:` admis dans connect-src (C15, X28) : three lit ses textures et ses tampons par fetch(blob:).
conf blob-connect "\"script-src\": \"$S $W\", \"connect-src\": \"$S ipc: http://ipc.localhost blob:\""
node "$script" "$tmp/propre" "$tmp/blob-connect.json" > "$tmp/out" 2>&1 || echec "cas 25 : blob: refusé dans connect-src ($(cat "$tmp/out"))"
cas=$((cas + 1))
# 26. faux hôte `i.test` de three (/^https?:\/\//i.test, LoaderUtils.js) : admis, jamais chargé (C15, X29).
mkdir -p "$tmp/three-dist" && cp -r "$tmp/propre/." "$tmp/three-dist/"
printf 'const r=/^https?:\\/\\//i.test(u);\n' > "$tmp/three-dist/three-essai.js"
node "$script" "$tmp/three-dist" "$tmp/bonne.json" > "$tmp/out" 2>&1 || echec "cas 26 : i.test de three refusé ($(cat "$tmp/out"))"
cas=$((cas + 1))
# 27-30. Office (C16, O29, O36) : l'original s'ouvre depuis Rust (crate open) et le relevé se fait en Rust :
# ni tauri-plugin-opener, ni feature watch de tauri-plugin-fs, ni permission opener: ou fs:allow-watch.
for d in opener watch perm-opener perm-watch; do
  mkdir -p "$tmp/c16-$d/capabilities"
  cp "$tmp/coque/tauri.conf.json" "$tmp/coque/Cargo.toml" "$tmp/c16-$d/"
  echo '{ "permissions": ["core:default"] }' > "$tmp/c16-$d/capabilities/default.json"
done
printf 'tauri-plugin-opener = "2"\n' >> "$tmp/c16-opener/Cargo.toml"
printf 'tauri-plugin-fs = { version = "2", features = ["watch"] }\n' >> "$tmp/c16-watch/Cargo.toml"
echo '{ "permissions": ["core:default", "opener:default"] }' > "$tmp/c16-perm-opener/capabilities/default.json"
echo '{ "permissions": ["core:default", { "identifier": "fs:allow-watch" }] }' > "$tmp/c16-perm-watch/capabilities/default.json"
refuse 27 "$tmp/propre" "$tmp/c16-opener/tauri.conf.json" "tauri-plugin-opener"
refuse 28 "$tmp/propre" "$tmp/c16-watch/tauri.conf.json" "feature watch"
refuse 29 "$tmp/propre" "$tmp/c16-perm-opener/tauri.conf.json" "opener:default"
refuse 30 "$tmp/propre" "$tmp/c16-perm-watch/tauri.conf.json" "fs:allow-watch"
# 31. OH1 (D9) : OFL.txt d'une police livrée (hôtes de la licence cités, jamais chargés) → 0.
mkdir -p "$tmp/polices/fonts/carlito" && cp -r "$tmp/propre/." "$tmp/polices/"
printf 'This Font Software is licensed under the SIL Open Font License, Version 1.1.\nhttps://openfontlicense.org\nhttp://scripts.sil.org/OFL\n' > "$tmp/polices/fonts/carlito/OFL.txt"
node "$script" "$tmp/polices" "$tmp/bonne.json" > "$tmp/out" 2>&1 || echec "cas 31 : OFL.txt des polices refusé ($(cat "$tmp/out"))"
cas=$((cas + 1))
# 32. OH1 (D9) : les vraies licences de apps/web/public/fonts dans un faux dist → 0.
mkdir -p "$tmp/polices-vraies" && cp -r "$tmp/propre/." "$tmp/polices-vraies/" && cp -r "$racine/apps/web/public/fonts" "$tmp/polices-vraies/fonts"
node "$script" "$tmp/polices-vraies" "$tmp/bonne.json" > "$tmp/out" 2>&1 || echec "cas 32 : licences livrées refusées ($(cat "$tmp/out"))"
cas=$((cas + 1))
# 33-37. frame-src (oi69, T2) : `https:` admis dans frame-src seulement ; jamais ailleurs ; jamais un joker.
conf frame-https "\"script-src\": \"$S $W\", \"frame-src\": \"$S https:\""
node "$script" "$tmp/propre" "$tmp/frame-https.json" > "$tmp/out" 2>&1 || echec "cas 33 : frame-src https: refusé ($(cat "$tmp/out"))"
cas=$((cas + 1))
conf img-https "\"script-src\": \"$S $W\", \"img-src\": \"$S https:\""
refuse 34 "$tmp/propre" "$tmp/img-https.json" "img-src"
conf script-https "\"script-src\": \"$S $W https:\""
refuse 35 "$tmp/propre" "$tmp/script-https.json" "script-src"
conf frame-joker "\"script-src\": \"$S $W\", \"frame-src\": \"$S *\""
refuse 36 "$tmp/propre" "$tmp/frame-joker.json" "frame-src"
mkdir -p "$tmp/cadres" && cp -r "$tmp/propre/." "$tmp/cadres/"
printf 'const a="https://www.youtube-nocookie.com/embed/x"; const b="https://player.vimeo.com/video/1"; const c="https://wordwall.net/";\n' > "$tmp/cadres/assets/cadres.js"
node "$script" "$tmp/cadres" "$tmp/bonne.json" > "$tmp/out" 2>&1 || echec "cas 37 : hôtes de FRAMED_HOSTS refusés ($(cat "$tmp/out"))"
cas=$((cas + 1))
mkdir -p "$tmp/inconnu" && cp -r "$tmp/propre/." "$tmp/inconnu/"
printf 'const a="https://www.youtube-nocookie.com/embed/x"; const z="https://inconnu.example.org/x";\n' > "$tmp/inconnu/assets/inconnu.js"
refuse 38 "$tmp/inconnu" "$tmp/bonne.json" "inconnu.example.org"
# 39-42. schéma de la page hôte du bloc (oi69, T3) : `rbbloc:` et `http://rbbloc.cadre.localhost` admis dans frame-src
# seulement ; jamais ailleurs.
conf frame-rbbloc "\"script-src\": \"$S $W\", \"frame-src\": \"$S https: rbbloc: http://rbbloc.cadre.localhost\""
node "$script" "$tmp/propre" "$tmp/frame-rbbloc.json" > "$tmp/out" 2>&1 || echec "cas 39 : frame-src rbbloc: refusé ($(cat "$tmp/out"))"
cas=$((cas + 1))
conf img-rbbloc "\"script-src\": \"$S $W\", \"img-src\": \"$S rbbloc:\""
refuse 40 "$tmp/propre" "$tmp/img-rbbloc.json" "img-src"
conf connect-rbbloc-hote "\"script-src\": \"$S $W\", \"connect-src\": \"$S http://rbbloc.cadre.localhost\""
refuse 41 "$tmp/propre" "$tmp/connect-rbbloc-hote.json" "rbbloc.cadre.localhost"
conf script-rbbloc "\"script-src\": \"$S $W rbbloc:\""
refuse 42 "$tmp/propre" "$tmp/script-rbbloc.json" "script-src"
# 43-44. tout jeton du schéma rbbloc (dont `rbbloc://localhost`, casse comprise) hors de frame-src : refusé.
conf img-rbbloc-url "\"script-src\": \"$S $W\", \"img-src\": \"$S rbbloc://localhost\""
refuse 43 "$tmp/propre" "$tmp/img-rbbloc-url.json" "rbbloc://localhost"
conf connect-rbbloc-url "\"script-src\": \"$S $W\", \"connect-src\": \"$S RBBLOC://localhost/bloc-hote.html\""
refuse 44 "$tmp/propre" "$tmp/connect-rbbloc-url.json" "connect-src"
node "$script" "$tmp/propre" "$racine/apps/desktop/src-tauri/tauri.conf.json" > "$tmp/out" 2>&1 || echec "cas 23 : vraie configuration refusée ($(cat "$tmp/out"))"
cas=$((cas + 1))

# OU4 : la coque. Une seule exception au hors ligne, nommée : endpoints.rs de roomboard-google, et ses deux hôtes.
coque() { # $1 : dossier à créer
  mkdir -p "$1/crates/roomboard-google/src" "$1/crates/autre/src" "$1/apps/desktop/src-tauri/src"
  echo 'pub const T: &str = "https://oauth2.googleapis.com/token"; const A: &str = "https://www.googleapis.com/drive/v3";' > "$1/crates/roomboard-google/src/endpoints.rs"
  printf '[dependencies]\nureq = "3"\n' > "$1/crates/roomboard-google/Cargo.toml"
  printf '// voir https://exemple.org/doc\nfn f() {}\n#[cfg(test)]\nmod tests { const U: &str = "https://essai.example.org"; }\n' > "$1/crates/autre/src/lib.rs"
  printf '[dependencies]\nserde = "1"\n' > "$1/crates/autre/Cargo.toml"
  printf '[dependencies]\n' > "$1/apps/desktop/src-tauri/Cargo.toml"
}
juge() { SCRIPT="$script" RACINE="$1" node --input-type=module -e 'const m = await import(process.env.SCRIPT); const e = m.checkShell(process.env.RACINE); if (e.length) { console.log(e.join("\n")); process.exit(1); }'; }
coque "$tmp/c1"; cas=$((cas + 1)); juge "$tmp/c1" || echec "coque : l'exception nommée doit passer"
coque "$tmp/c2"; echo 'const U: &str = "https://exemple.org/x";' >> "$tmp/c2/crates/autre/src/lib.rs"; sed -i '/cfg(test)/,$d' "$tmp/c2/crates/autre/src/lib.rs"; echo 'const U: &str = "https://exemple.org/x";' >> "$tmp/c2/crates/autre/src/lib.rs"
cas=$((cas + 1)); ! juge "$tmp/c2" > "$tmp/out" || echec "coque : adresse hors de l'exception"
grep -q "exemple.org" "$tmp/out" || echec "coque : l'hôte est nommé"
coque "$tmp/c3"; echo 'const P: &str = "https://telemetrie.exemple.org";' >> "$tmp/c3/crates/roomboard-google/src/endpoints.rs"
cas=$((cas + 1)); ! juge "$tmp/c3" > /dev/null || echec "coque : un hôte de plus dans endpoints.rs"
coque "$tmp/c4"; echo 'reqwest = "0.12"' >> "$tmp/c4/crates/autre/Cargo.toml"
cas=$((cas + 1)); ! juge "$tmp/c4" > /dev/null || echec "coque : client réseau hors de roomboard-google"
for dep in 'reqwest.workspace = true' 'h = { package = "ureq" }' '[dependencies.hyper]' '"reqwest" = "0.12"' "h = { package = 'ureq' }" '[dependencies."hyper"]'; do
  rm -rf "$tmp/c5"; coque "$tmp/c5"; echo "$dep" >> "$tmp/c5/crates/autre/Cargo.toml"
  cas=$((cas + 1)); ! juge "$tmp/c5" > /dev/null || echec "coque : client réseau caché ($dep)"
done
cas=$((cas + 1)); juge "$racine" || echec "coque : le dépôt lui-même"

echo "controle-hors-ligne.test.sh : $cas cas OK"
