#!/usr/bin/env bash
# Vérification complète de RoomBoard. src-tauri est exclu du workspace Cargo
# (build ~7,5 Go de RAM) : il n'est ni dans clippy ni dans cargo test ici, sa CSP est contrôlée.
set -euo pipefail
cd "$(dirname "$0")/.."

# --e2e : joue aussi les essais Playwright (Chromium, VM) ; sans lui, aucun navigateur n'est lancé.
E2E=0
for a in "$@"; do
  case "$a" in
    --e2e) E2E=1 ;;
    *) echo "verifier.sh : option inconnue $a" >&2; exit 2 ;;
  esac
done

# Règle de charge de la VM (OG87, OG98, OH23, OH33, OH38) : charge sur 5 min sous 16 attendue d'abord, sans verrou ni billet ;
# puis file par ordre d'arrivée et verrou roomboard-build-1 ou -2.lock, ou -3.lock si les deux sont pris et que la charge
# sur 5 min est sous 10, ou -4.lock sous 12 (ou celui de l'appelant) ; CARGO_BUILD_JOBS 2, nice 19. Le verrou n'est tenu que pendant les étapes Rust (cargo fmt à
# cargo build) : regle_charge_rendre le rend avant wasm-bindgen, pnpm, vitest, vite build et les essais ; nice et
# CARGO_BUILD_JOBS restent. Réglages et cas macOS : scripts/regle-charge.sh.
source scripts/regle-charge.sh
regle_de_charge

WASM_OUT=apps/web/src/wasm
FORMATS_OUT=apps/web/src/wasm-formats

cargo fmt --all --check
cargo clippy --workspace --all-targets -- -D warnings
cargo test --workspace
# Le cœur seul, sans la fonctionnalité `zone` que `roomboard-wasm` active (resolver 2 l'unifie dans le workspace).
cargo clippy -p roomboard-core --all-targets -- -D warnings
cargo test -p roomboard-core

bash scripts/tests/controle-wasm-bindgen.test.sh
bash scripts/controle-wasm-bindgen.sh Cargo.lock
# Les trois dernières compilations Rust (OH33) : modules Wasm, puis binaire de conversion Office (cli-lot4, D53, D55), construit
# AVANT `pnpm -r test` (les tests de la CLI le lancent). Après elles, le verrou est rendu : le reste n'est plus du Rust.
cargo build -p roomboard-wasm --target wasm32-unknown-unknown --release
cargo build -p roomboard-formats-wasm --target wasm32-unknown-unknown --release
cargo build -p roomboard-shell --bin roomboard-office
regle_charge_rendre

bash scripts/tests/controle-hors-ligne.test.sh
bash scripts/tests/verifier-e2e.test.sh
bash scripts/tests/regle-charge.test.sh
bash scripts/tests/controle-icones.test.sh
bash scripts/tests/coque-csp.test.sh
node --test scripts/tests/avis.test.mjs
node --test scripts/tests/nettete.test.mjs
node --test scripts/tests/ssim.test.mjs
rm -rf "$WASM_OUT"
# --remove-name-section : ~510 Ko de noms de fonctions en moins (OD55, docs/essais/taille-wasm.md).
wasm-bindgen --target web --remove-name-section --out-dir "$WASM_OUT" \
  target/wasm32-unknown-unknown/release/roomboard_wasm.wasm
# Second module (R8, R9) : conteneur avec assets, chargé par la page au premier besoin ; 3 Mio au plus.
rm -rf "$FORMATS_OUT"
wasm-bindgen --target web --remove-name-section --out-dir "$FORMATS_OUT" \
  target/wasm32-unknown-unknown/release/roomboard_formats_wasm.wasm

pnpm install --frozen-lockfile
# Marge du module formats (OE71, docs/essais/taille-wasm.md) : wasm-opt -Oz du paquet npm `binaryen` (Apache-2.0),
# après wasm-bindgen, comme le fait wasm-pack ; la colle JS reste celle de wasm-bindgen.
pnpm exec wasm-opt -Oz "$FORMATS_OUT/roomboard_formats_wasm_bg.wasm" -o "$FORMATS_OUT/roomboard_formats_wasm_bg.wasm"
# OG23 (docs/essais/taille-wasm.md, § OG23) : le module principal passe par le même wasm-opt -Oz. Après OG12, OG23 et
# OG26, il dépassait le plafond H2-13 (1 598 137 o) ; -Oz le ramène à 1 456 551 o. Le plafond ne change pas.
pnpm exec wasm-opt -Oz "$WASM_OUT/roomboard_wasm_bg.wasm" -o "$WASM_OUT/roomboard_wasm_bg.wasm"
# Licences des dépendances (U39, R21) : après pnpm install, sur le node_modules réel.
bash scripts/tests/controle-licences.test.sh
node scripts/controle-licences.mjs
# Contrat du vrai module (D33) : exigé ici, il échoue au lieu de se sauter si le .wasm manque. cli-partage (D10) : 3 workers vitest par processus, sauf valeur donnée.
node --test scripts/tests/vitest-cli-externe.test.mjs # après pnpm install : lit vite et vitest de apps/cli
ROOMBOARD_WASM_REQUIRED=1 VITEST_MAX_WORKERS="${VITEST_MAX_WORKERS:-3}" pnpm -r test
pnpm --filter @roomboard/web build

# Taille du module que la page charge (H2-13) : l'asset émis par vite, copie de la sortie de wasm-bindgen.
mapfile -t wasm_page < <(find apps/web/dist/assets -name 'roomboard_wasm_bg*.wasm')
if [ "${#wasm_page[@]}" -ne 1 ]; then
  echo "verifier.sh : un seul module Wasm attendu dans apps/web/dist/assets (${#wasm_page[@]} trouvés)" >&2
  exit 1
fi
taille=$(wc -c < "${wasm_page[0]}" | tr -d ' ')
echo "module Wasm : $taille octets (${wasm_page[0]})"
if [ "$taille" -gt 1572864 ]; then
  echo "verifier.sh : module Wasm trop gros ($taille octets > 1,5 Mo, H2-13)" >&2
  exit 1
fi

# Taille du second module (R9) : l'asset émis par vite (chargé au premier besoin), 3 Mio au plus.
mapfile -t wasm_formats < <(find apps/web/dist/assets -name 'roomboard_formats_wasm_bg*.wasm')
if [ "${#wasm_formats[@]}" -ne 1 ]; then
  echo "verifier.sh : un seul module formats attendu dans apps/web/dist/assets (${#wasm_formats[@]} trouvés)" >&2
  exit 1
fi
taille_formats=$(wc -c < "${wasm_formats[0]}" | tr -d ' ')
echo "module formats : $taille_formats octets (${wasm_formats[0]})"
if [ "$taille_formats" -gt 3145728 ]; then
  echo "verifier.sh : module formats trop gros ($taille_formats octets > 3 Mio, R9)" >&2
  exit 1
fi

# CLI (cadrage cli, D14) : construite, puis essayée de bout en bout sur des fichiers temporaires. Hors du bloc --e2e :
# aucun navigateur. Après les modules Wasm et pnpm install ; un module absent fait échouer l'essai.
# cli-lot4 (D53, D55) : binaire de conversion Office lu par la CLI dans target/debug/ (construit plus haut, avant les
# tests Vitest qui le lancent).
pnpm --filter @roomboard/cli build
node scripts/essais/cli-essai.mjs

# Hors ligne (cadrage D27) : aucun hôte distant dans l'application construite, CSP stricte de la coque.
node scripts/controle-hors-ligne.mjs apps/web/dist apps/desktop/src-tauri/tauri.conf.json
# Icônes de l'installeur (OD47) : chaque fichier de bundle.icon existe, dont un .ico (bundle Windows).
node scripts/controle-icones.mjs apps/desktop/src-tauri/tauri.conf.json

# Banc du stylet (cadrage D29) : un seul fichier HTML, aucune ressource externe (ouvrable en file://).
pnpm --filter @roomboard/web build:proto
proto=apps/web/dist-proto/proto-stylet.html
if [ "$(find apps/web/dist-proto -type f | wc -l)" -ne 1 ] || [ ! -f "$proto" ]; then
  echo "verifier.sh : dist-proto doit contenir le seul fichier $proto" >&2
  exit 1
fi
if grep -Eq '<script[^>]*\ssrc=|<link[^>]*stylesheet' "$proto"; then
  echo "verifier.sh : le prototype charge une ressource externe" >&2
  exit 1
fi
echo "verifier.sh : prototype en fichier unique OK"
if [ "$E2E" = 1 ]; then
  # Aucune option de capture : un verifier.sh --e2e ne réécrit jamais une capture commitée.
  node scripts/essais/s2-navigateur.mjs
  node scripts/essais/s2-navigateur.mjs --lot3b
  node scripts/essais/s34-navigateur.mjs
  node scripts/essais/fichiers-navigateur.mjs
  node scripts/essais/s5b-navigateur.mjs
  node scripts/essais/c2-image-navigateur.mjs
  node scripts/essais/c1-profils-navigateur.mjs
  node scripts/essais/c10a-tableau-navigateur.mjs
  node scripts/essais/c10b-tableau-navigateur.mjs
  node scripts/essais/personnalisation-3-tableau-navigateur.mjs
  node scripts/essais/personnalisation-3-suite-navigateur.mjs
  node scripts/essais/c9-grille-navigateur.mjs
  node scripts/essais/grille-createur-navigateur.mjs
  node scripts/essais/grille-ecole-navigateur.mjs
  node scripts/essais/grille-par-page-navigateur.mjs
  echo "grille Créateur OG69, OG72, OH62 : OK"
  node scripts/essais/grille-trace-navigateur.mjs
  echo "grille Tracé OG71 : OK"
  node scripts/essais/grille-classe-navigateur.mjs
  echo "grille classe OG73 : OK"
  node scripts/essais/c7b-texte-riche-navigateur.mjs
  node scripts/essais/c3-groupes-navigateur.mjs
  node scripts/essais/c12-pdf-navigateur.mjs
  node scripts/essais/og99-pdf-modifiable-navigateur.mjs
  echo "OG99 PDF modifiable : OK"
  node scripts/essais/oh73-texte-pdf-navigateur.mjs
  echo "OH73 texte PDF : OK"
  node scripts/essais/oh67-tableaux-pdf-navigateur.mjs
  echo "OH67 tableaux PDF : OK"
  node scripts/essais/og91-texte-fidele-navigateur.mjs
  echo "OG91 texte fidèle : OK"
  node scripts/essais/c16-office-navigateur.mjs
  echo "C16 Office : OK"
  node scripts/essais/oh69-imports-word-navigateur.mjs
  echo "OH69 imports Word : OK"
  node scripts/essais/c6a-pot-navigateur.mjs
  node scripts/essais/c5-image-navigateur.mjs
  node scripts/essais/c14-media-navigateur.mjs
  echo "C14 média : OK"
  node scripts/essais/c6b-pot-image-navigateur.mjs
  node scripts/essais/c15-3d-navigateur.mjs
  echo "C15 3D : OK"
  node scripts/essais/c8-pot-zones-navigateur.mjs
  echo "C8 pot zones : OK"
  node scripts/essais/c4-bibliotheque-navigateur.mjs
  echo "C4 bibliothèque : OK"
  node scripts/essais/c13-tableaux-navigateur.mjs
  echo "C13 tableaux : OK"
  node scripts/essais/oh1-polices-navigateur.mjs
  echo "OH1 polices : OK"
  node scripts/essais/og70-flipchart-grille-navigateur.mjs
  node scripts/essais/c11a-annotation-navigateur.mjs
  echo "C11a annotation : OK"
  node scripts/essais/c11b-capture-navigateur.mjs
  echo "C11b capture : OK"
  node scripts/essais/design-l1-navigateur.mjs
  echo "design L1 : OK"
  node scripts/essais/design-l4-navigateur.mjs
  echo "design L4 : OK"
  node scripts/essais/personnalisation-2-navigateur.mjs
  echo "personnalisation-2 : OK"
  node scripts/essais/personnalisation-2-retours-navigateur.mjs
  echo "personnalisation-2-retours : OK"
  node scripts/essais/outils-excalidraw-navigateur.mjs
  echo "outils-excalidraw : OK"
  node scripts/essais/outils-excalidraw-2b-navigateur.mjs
  echo "outils-excalidraw-2b : OK"
  node scripts/essais/design-l3-navigateur.mjs
  echo "design L3 : OK"
  node scripts/essais/personnalisation-1a-navigateur.mjs
  echo "personnalisation 1a : OK"
  node scripts/essais/portrait-pleine-largeur-navigateur.mjs
  echo "portrait pleine largeur : OK"
  node scripts/essais/design-l2-navigateur.mjs
  echo "design L2 : OK"
  node scripts/essais/fonds-navigateur.mjs
  echo "personnalisation 1b fonds : OK"
  node scripts/essais/restes-personnalisation-1-navigateur.mjs
  echo "restes personnalisation 1 : OK"
  node scripts/essais/gomme-trait-epais-navigateur.mjs
  node scripts/essais/gomme-paume-navigateur.mjs
  node scripts/essais/gomme-objets-navigateur.mjs
  node scripts/essais/gomme-h18-navigateur.mjs
  node scripts/essais/barre-objet-navigateur.mjs
  node scripts/essais/restes-og19-og14-og24-navigateur.mjs
  echo "restes OG19 OG14 OG24 : OK"
  node scripts/essais/restes-og27-navigateur.mjs
  echo "restes OG27 : OK"
  node scripts/essais/restes-og23-navigateur.mjs
  node scripts/essais/oh12-outils-classe-navigateur.mjs
  echo "OH12 outils de classe : OK"
  echo "restes OG23 : OK"
  node scripts/essais/instruments-navigateur.mjs
  node scripts/essais/ecrire-les-maths-navigateur.mjs
  echo "OH46 écrire les maths : OK"
  node scripts/essais/oh14-le-temps-navigateur.mjs
  echo "OH14 le temps : OK"
  node scripts/essais/clic-fantome-navigateur.mjs
  echo "clic fantôme : OK"
  node scripts/essais/reglages-design-navigateur.mjs
  echo "reglages design : OK"
  node scripts/essais/imports-lot5-navigateur.mjs
  echo "imports lot 5 OG90 : OK"
  # OH29 : import à images et glisser d'une page dense ; échoue si un pas dépasse 50 ms. Seuil tenu VM au repos : un rouge
  # sous une charge au-dessus de 6 se rejoue seul, à la main, charge revenue sous 6 (aucun rejeu automatique).
  node scripts/essais/oh29-fluidite-navigateur.mjs
  # OH46 M4 : outil Formule (S7 au doigt hors réseau, S8 au clavier, export PDF), sous la CSP de la coque.
  node scripts/essais/formule-navigateur.mjs
  node scripts/essais/formule-clavier-accessible.mjs
  # OK80 : Annuler et Rétablir du menu Édition de la coque macOS dans l'éditeur de formule, sous Chromium et WebKit.
  node scripts/essais/formule-menu-annuler.mjs
  node scripts/essais/formule-menu-annuler.mjs --navigateur webkit
  echo "formule : OK"
  node scripts/essais/oh15-le-hasard-navigateur.mjs
  echo "OH15 le hasard : OK"
  echo "verifier.sh : e2e OK"
fi
echo "verifier.sh : OK"
