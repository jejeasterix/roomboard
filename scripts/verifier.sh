#!/usr/bin/env bash
# Vérification complète de RoomBoard. src-tauri est exclu du workspace Cargo
# (build ~7,5 Go de RAM) : il n'est ni dans clippy ni dans cargo test ici, sa CSP est contrôlée.
set -euo pipefail
cd "$(dirname "$0")/.."

# Sortie courte (OJ21, ligne 437) : le journal complet de chaque commande va dans un seul fichier ; à l'écran, une ligne par
# étape (« verifier.sh : <étape> OK »), et la fin de la sortie (30 lignes) seulement d'une étape qui échoue, avec les numéros de
# ligne du journal. Le code de sortie est celui de la commande en échec. --complet (ou VERIFIER_COMPLET=1) : sortie en direct,
# comme avant, sans journal. VERIFIER_JOURNAL=<chemin> : journal à cet endroit (sinon un fichier de mktemp).
# --- sortie courte (OJ21) ---
JOURNAL_COURT='' # chemin du journal ; vide = mode complet (la sortie des commandes reste à l'écran)
journaliser() { # lance la commande, stdout et stderr dans l'ordre au journal ; pose J_DEBUT et J_FIN (lignes du journal) ; rend son code
  local code=0
  J_DEBUT=$(($(wc -l < "$JOURNAL_COURT") + 1))
  "$@" >>"$JOURNAL_COURT" 2>&1 || code=$?
  J_FIN=$(wc -l < "$JOURNAL_COURT")
  return "$code"
}
montrer_echec() { # $1 : nom, $2 : code ; dit l'échec et rend les 30 dernières lignes de la sortie de la commande
  echo "verifier.sh : $1 ÉCHEC (code $2), journal lignes $J_DEBUT à $J_FIN : $JOURNAL_COURT" >&2
  tail -n +"$J_DEBUT" "$JOURNAL_COURT" | tail -n 30 >&2 # tail, pas sed : une dernière ligne sans retour à la ligne est montrée aussi
}
etape() { # $1 : nom, puis `--` et la commande ; une ligne si elle réussit, sa fin si elle échoue (code rendu tel quel)
  local nom=$1 code=0
  shift 2
  if [ -z "$JOURNAL_COURT" ]; then "$@"; return; fi
  journaliser "$@" || code=$?
  if [ "$code" -eq 0 ]; then echo "verifier.sh : $nom OK"; else montrer_echec "$nom" "$code"; fi
  return "$code"
}
muet() { # la sortie standard de la commande va au journal en mode court (les erreurs restent à l'écran)
  if [ -z "$JOURNAL_COURT" ]; then "$@"; else "$@" >>"$JOURNAL_COURT"; fi
}
# --- fin de la sortie courte ---

# --e2e : joue aussi les essais Playwright (Chromium, VM) ; sans lui, aucun navigateur n'est lancé.
# --e2e-complet (ou ROOMBOARD_E2E_COMPLET=1, OJ48) : joue tous les essais ici, même si la CI de la PR en couvre la plupart.
E2E=0
E2E_COMPLET=${ROOMBOARD_E2E_COMPLET:-0}
COMPLET=${VERIFIER_COMPLET:-0}
for a in "$@"; do
  case "$a" in
    --e2e) E2E=1 ;;
    --e2e-complet) E2E=1; E2E_COMPLET=1 ;;
    --complet) COMPLET=1 ;;
    *) echo "verifier.sh : option inconnue $a" >&2; exit 2 ;;
  esac
done
# T1-5 (OS8) : un nom mal écrit dans ROOMBOARD_E2E_SEULS donnerait un e2e vert qui n'a rien joué ; refusé avant toute étape.
[ -z "${ROOMBOARD_E2E_SEULS:-}" ] || ROOMBOARD_E2E_SEULS=$(echo $ROOMBOARD_E2E_SEULS) # une espace entre deux noms ; que des blancs : vide, tout est joué
for n in $([ "$E2E" != 1 ] || echo "${ROOMBOARD_E2E_SEULS:-}"); do
  grep -qE "^ *essai(_mesure)? scripts/essais/${n//./[.]}( |$)" scripts/verifier.sh || { echo "verifier.sh : essai inconnu dans ROOMBOARD_E2E_SEULS : $n" >&2; exit 2; }
done
if [ "$COMPLET" != 1 ]; then
  JOURNAL_COURT=${VERIFIER_JOURNAL:-$(mktemp)}
  unset VERIFIER_JOURNAL # un verifier.sh imbriqué (essai du verrou hérité) ne doit pas vider le journal de celui-ci
  : > "$JOURNAL_COURT"
  echo "verifier.sh : journal complet : $JOURNAL_COURT"
fi

# Règle de charge de la VM (OG87, OG98, OH23, OH33, OH38) : charge sur 5 min sous 16 attendue d'abord, sans verrou ni billet ;
# puis file par ordre d'arrivée et verrou roomboard-build-1 ou -2.lock, ou -3.lock si les deux sont pris et que la charge
# sur 5 min est sous 10, ou -4.lock sous 12 (ou celui de l'appelant) ; CARGO_BUILD_JOBS 2, nice 19. Le verrou n'est tenu que pendant les étapes Rust (cargo fmt à
# cargo build) : regle_charge_rendre le rend avant wasm-bindgen, pnpm, vitest, vite build et les essais ; nice et
# CARGO_BUILD_JOBS restent. Réglages et cas macOS : scripts/regle-charge.sh.
source scripts/regle-charge.sh
# Ligne 376 : --e2e sous un verrou de build hérité est refusé tout de suite (code 4), avec la commande à relancer sans verrou.
[ "$E2E" != 1 ] || regle_charge_e2e_refuser_verrou_herite || exit 4

# OJ48 : la passe ci.yml de la PR vaut l'e2e de la tête quand scripts/ci-couvre-e2e.mjs le prouve (tête qui contient la pointe de main,
# passe verte pour ce commit exact à sa première tentative, tâche e2e verte, aucun essai rejoué par la CI, arbre propre) ; verifier.sh
# ne joue alors que les essais que la CI saute, et cite le run à la fin. Tout est joué ici (la raison est dite quand la preuve est
# refusée) avec --e2e-complet ou ROOMBOARD_E2E_COMPLET=1, sur une machine de GitHub (ROOMBOARD_HORS_VM=1 ou GITHUB_ACTIONS : la CI ne se
# couvre pas elle-même), sans node ni gh. ROOMBOARD_E2E_SEULS posé (essais choisis, comme l'entrée `essais` de ci.yml) : la CI n'est pas lue.
# La liste suivante est celle de ci.yml (ROOMBOARD_E2E_SAUTER et ROOMBOARD_SANS_ESSAIS_TEMPS) ; verifier-e2e.test.sh les compare.
E2E_SAUTES_PAR_CI="c8-pot-zones-navigateur.mjs oh29-fluidite-navigateur.mjs og99-pdf-modifiable-navigateur.mjs oi69-bloc-hote-navigateur.mjs"
E2E_COUVERTE_PAR=''
if [ "$E2E" = 1 ] && [ "$E2E_COMPLET" != 1 ] && [ -z "${ROOMBOARD_E2E_SEULS:-}" ] && [ -z "${GITHUB_ACTIONS:-}" ] \
  && [ "${ROOMBOARD_HORS_VM:-}" != 1 ] && command -v node >/dev/null && command -v gh >/dev/null; then
  raison=$(node scripts/ci-couvre-e2e.mjs) && [[ $raison =~ ^PR\ .*,\ run\ [0-9]+\  ]] || raison_refus=${raison:-sortie vide}
  if [ -z "${raison_refus:-}" ]; then
    E2E_COUVERTE_PAR=$raison
    ROOMBOARD_E2E_SEULS=$E2E_SAUTES_PAR_CI
    echo "verifier.sh : e2e couverte par la CI de $raison ; joués ici : les essais que la CI saute ($E2E_SAUTES_PAR_CI)"
  else
    echo "verifier.sh : e2e complet joué ici (CI non prouvée : $raison_refus)"
  fi
fi
muet regle_de_charge

WASM_OUT=apps/web/src/wasm
FORMATS_OUT=apps/web/src/wasm-formats

etape "cargo fmt" -- cargo fmt --all --check
etape "cargo clippy (workspace)" -- cargo clippy --workspace --all-targets -- -D warnings
etape "cargo test (workspace)" -- cargo test --workspace
# Le cœur seul, sans la fonctionnalité `zone` que `roomboard-wasm` active (resolver 2 l'unifie dans le workspace).
etape "cargo clippy (cœur)" -- cargo clippy -p roomboard-core --all-targets -- -D warnings
etape "cargo test (cœur)" -- cargo test -p roomboard-core

etape "test contrôle wasm-bindgen" -- bash scripts/tests/controle-wasm-bindgen.test.sh
etape "contrôle wasm-bindgen" -- bash scripts/controle-wasm-bindgen.sh Cargo.lock
# Les trois dernières compilations Rust (OH33) : modules Wasm, puis binaire de conversion Office (cli-lot4, D53, D55), construit
# AVANT `pnpm -r test` (les tests de la CLI le lancent). Après elles, le verrou est rendu : le reste n'est plus du Rust.
etape "cargo build wasm" -- cargo build -p roomboard-wasm --target wasm32-unknown-unknown --release
etape "cargo build formats" -- cargo build -p roomboard-formats-wasm --target wasm32-unknown-unknown --release
etape "cargo build office" -- cargo build -p roomboard-shell --bin roomboard-office
muet regle_charge_rendre

etape "test contrôle hors ligne" -- bash scripts/tests/controle-hors-ligne.test.sh
etape "test verifier e2e" -- bash scripts/tests/verifier-e2e.test.sh
etape "test verifier court" -- bash scripts/tests/verifier-court.test.sh
etape "test règle de charge" -- bash scripts/tests/regle-charge.test.sh
etape "test contrôle icônes" -- bash scripts/tests/controle-icones.test.sh
etape "test coque CSP" -- bash scripts/tests/coque-csp.test.sh
etape "test couverture e2e par la CI" -- node --test scripts/tests/ci-couvre-e2e.test.mjs
etape "test avis" -- node --test scripts/tests/avis.test.mjs
etape "test netteté" -- node --test scripts/tests/nettete.test.mjs
etape "test ssim" -- node --test scripts/tests/ssim.test.mjs
etape "test mesure de charge" -- node --test scripts/tests/mesure-charge.test.mjs
etape "test comptage OI77" -- node --test scripts/tests/oi77-comptage.test.mjs
rm -rf "$WASM_OUT"
# --remove-name-section : ~510 Ko de noms de fonctions en moins (OD55, docs/essais/taille-wasm.md).
etape "wasm-bindgen (principal)" -- wasm-bindgen --target web --remove-name-section --out-dir "$WASM_OUT" \
  target/wasm32-unknown-unknown/release/roomboard_wasm.wasm
# Second module (R8, R9) : conteneur avec assets, chargé par la page au premier besoin ; 3 Mio au plus.
rm -rf "$FORMATS_OUT"
etape "wasm-bindgen (formats)" -- wasm-bindgen --target web --remove-name-section --out-dir "$FORMATS_OUT" \
  target/wasm32-unknown-unknown/release/roomboard_formats_wasm.wasm

etape "pnpm install" -- pnpm install --frozen-lockfile
# Marge du module formats (OE71, docs/essais/taille-wasm.md) : wasm-opt -Oz du paquet npm `binaryen` (Apache-2.0),
# après wasm-bindgen, comme le fait wasm-pack ; la colle JS reste celle de wasm-bindgen.
etape "wasm-opt (formats)" -- pnpm exec wasm-opt -Oz "$FORMATS_OUT/roomboard_formats_wasm_bg.wasm" -o "$FORMATS_OUT/roomboard_formats_wasm_bg.wasm"
# OG23 (docs/essais/taille-wasm.md, § OG23) : le module principal passe par le même wasm-opt -Oz. Après OG12, OG23 et
# OG26, il dépassait le plafond H2-13 (1 598 137 o) ; -Oz le ramène à 1 456 551 o. Le plafond ne change pas.
etape "wasm-opt (principal)" -- pnpm exec wasm-opt -Oz "$WASM_OUT/roomboard_wasm_bg.wasm" -o "$WASM_OUT/roomboard_wasm_bg.wasm"
# Licences des dépendances (U39, R21) : après pnpm install, sur le node_modules réel.
etape "test contrôle licences" -- bash scripts/tests/controle-licences.test.sh
etape "contrôle licences" -- node scripts/controle-licences.mjs
# Contrat du vrai module (D33) : exigé ici, il échoue au lieu de se sauter si le .wasm manque. cli-partage (D10) : 3 workers vitest par processus, sauf valeur donnée.
etape "test vitest CLI externe" -- node --test scripts/tests/vitest-cli-externe.test.mjs # après pnpm install : lit vite et vitest de apps/cli
tests_pnpm() { ROOMBOARD_WASM_REQUIRED=1 VITEST_MAX_WORKERS="${VITEST_MAX_WORKERS:-3}" pnpm -r test; }
etape "pnpm -r test" -- tests_pnpm
etape "vite build (web)" -- pnpm --filter @roomboard/web build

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
etape "build CLI" -- pnpm --filter @roomboard/cli build
etape "essai CLI" -- node scripts/essais/cli-essai.mjs

# Hors ligne (cadrage D27) : aucun hôte distant dans l'application construite, CSP stricte de la coque.
etape "contrôle hors ligne" -- node scripts/controle-hors-ligne.mjs apps/web/dist apps/desktop/src-tauri/tauri.conf.json
# Icônes de l'installeur (OD47) : chaque fichier de bundle.icon existe, dont un .ico (bundle Windows).
etape "contrôle icônes" -- node scripts/controle-icones.mjs apps/desktop/src-tauri/tauri.conf.json

# Banc du stylet (cadrage D29) : un seul fichier HTML, aucune ressource externe (ouvrable en file://).
etape "build proto stylet" -- pnpm --filter @roomboard/web build:proto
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
# Essai qui compare une durée à un seuil (scripts/essais/mesure-charge.mjs) : code 3 = « non concluant » (charge restée au-dessus de 6
# pendant la mesure, même rejouée). Jamais un vert : verifier.sh sort en code 3 et le dit, pour qu'une PR ne fusionne pas dessus.
# ROOMBOARD_SANS_ESSAIS_TEMPS=1 (posé par .github/workflows/ci.yml, OJ15) : ces essais sont sautés et le disent ; leurs seuils sont
# calibrés sur la VM au repos, une machine partagée de GitHub les rendrait NON CONCLUANT ou rouges sans défaut. La VM les joue toujours.
essai_mesure() {
  essai_choisi "$1" || return 0
  if [ "${ROOMBOARD_SANS_ESSAIS_TEMPS:-}" = 1 ]; then
    echo "verifier.sh : SAUTÉ (ROOMBOARD_SANS_ESSAIS_TEMPS=1) : $1 compare une durée à un seuil calibré sur la VM ; il reste joué par l'e2e de la VM"
    return 0
  fi
  local code=0
  essai_node "$@" || code=$?
  if [ "$code" -eq 3 ]; then
    echo "verifier.sh : NON CONCLUANT (code 3) : $1 n'a pas pu mesurer sous une charge au-dessus de 6 ; ce n'est ni un vert ni un rouge, relancer charge revenue sous 6" >&2
  fi
  [ "$code" -ne 0 ] || [ -n "${JOURNAL_COURT:-}" ] || echo "$1 : OK"
  return "$code"
}

# Essai e2e (OJ15). Deux variables, posées par .github/workflows/ci.yml seulement ; sans elles (VM), un passage et le premier rouge arrête tout.
# ROOMBOARD_E2E_SAUTER : noms d'essais (`oi69-bloc-hote-navigateur.mjs …`) sautés et dits, la liste et ses raisons sont dans ci.yml.
# ROOMBOARD_E2E_REJOUER=1 : un essai rouge est rejoué une fois (« REJOUÉ ») ; rouge encore, il est noté, la passe continue et
# rend 1 à la fin avec la liste (journal et résumé du run) : une passe de GitHub relève tous les rouges d'un coup.
# ROOMBOARD_E2E_SEULS (OJ15-R) : noms d'essais (`oi82-activites-navigateur.mjs …`), posé par l'entrée `essais` de ci.yml lancé à
# la main ; seuls ceux-là sont joués, les autres passent sans un mot. Vide ou absent (VM, PR, main) : tous les essais.
# DERNIER_ESSAI (vert, rouge, saute) : la ligne « … : OK » qui suit un essai (essai_ok) ne s'affiche qu'après un vert.
# OJ21 : en mode court (JOURNAL_COURT posé), la sortie d'un essai va au journal ; un essai rouge montre sa fin (30 lignes) et les
# lignes du journal, un vert ne dit rien (ni sa ligne « … : OK », ni celles d'essai_ok) ; le bloc rend « verifier.sh : e2e OK ».
# Sans JOURNAL_COURT (--complet, ou fonctions reprises par un test), la sortie reste directe.
essai_node() {
  if [ -z "${JOURNAL_COURT:-}" ]; then node "$@"; return; fi
  local code=0
  journaliser node "$@" || code=$?
  if [ "$code" -ne 0 ]; then montrer_echec "essai $1" "$code"; fi
  return "$code"
}
ESSAIS_ROUGES=''
DERNIER_ESSAI=''
essai_choisi() {
  DERNIER_ESSAI=saute
  [ -z "${ROOMBOARD_E2E_SEULS:-}" ] || [[ " ${ROOMBOARD_E2E_SEULS} " == *" ${1##*/} "* ]]
}
essai_ok() {
  if [ "$DERNIER_ESSAI" = vert ] && [ -z "${JOURNAL_COURT:-}" ]; then echo "$1 : OK"; fi
}
essai() {
  essai_choisi "$1" || return 0
  if [[ " ${ROOMBOARD_E2E_SAUTER:-} " == *" ${1##*/} "* ]]; then
    echo "verifier.sh : SAUTÉ (ROOMBOARD_E2E_SAUTER) : $1 ; il reste joué par l'e2e de la VM"
    return 0
  fi
  DERNIER_ESSAI=vert
  local code=0
  essai_node "$@" || code=$?
  if [ "$code" -ne 0 ] && [ "${ROOMBOARD_E2E_REJOUER:-}" = 1 ]; then
    echo "verifier.sh : REJOUÉ (ROOMBOARD_E2E_REJOUER=1) : $1 a rendu $code au premier passage" >&2
    code=0
    essai_node "$@" || code=$?
    local dit="rouge au premier passage, vert au second"
    if [ "$code" -ne 0 ]; then
      ESSAIS_ROUGES+=" $*"
      DERNIER_ESSAI=rouge
      dit="rouge deux fois (code $code)"
      echo "verifier.sh : ROUGE après rejeu : $* ; la passe continue et rendra 1 à la fin" >&2
      code=0
    fi
    [ -z "${GITHUB_STEP_SUMMARY:-}" ] || echo "- \`$*\` : $dit" >> "$GITHUB_STEP_SUMMARY"
  fi
  return "$code"
}

if [ "$E2E" = 1 ]; then
  # Départ des e2e (ligne 356) : charge sur 5 min sous 6 et au plus un autre `verifier.sh --e2e`, relues toutes les 30 s, 40 min au plus ;
  # refus en code 4 avec la charge et le nombre d'e2e vus. Heure et charge au départ rendues. Réglages : scripts/regle-charge.sh.
  muet regle_charge_e2e_attendre || exit 4
  # Aucune option de capture : un verifier.sh --e2e ne réécrit jamais une capture commitée.
  essai scripts/essais/s2-navigateur.mjs
  essai scripts/essais/s2-navigateur.mjs --lot3b
  essai scripts/essais/s34-navigateur.mjs
  essai scripts/essais/fichiers-navigateur.mjs
  essai scripts/essais/s5b-navigateur.mjs
  essai scripts/essais/c2-image-navigateur.mjs
  essai scripts/essais/c1-profils-navigateur.mjs
  essai scripts/essais/c10a-tableau-navigateur.mjs
  essai scripts/essais/c10b-tableau-navigateur.mjs
  essai scripts/essais/og92-classeurs-navigateur.mjs
  essai scripts/essais/personnalisation-3-tableau-navigateur.mjs
  essai scripts/essais/personnalisation-3-suite-navigateur.mjs
  essai scripts/essais/oj1-tableau-navigateur.mjs
  essai scripts/essais/c9-grille-navigateur.mjs
  essai scripts/essais/grille-createur-navigateur.mjs
  essai scripts/essais/grille-ecole-navigateur.mjs
  essai scripts/essais/grille-par-page-navigateur.mjs
  essai_ok "grille Créateur OG69, OG72, OH62"
  essai scripts/essais/grille-trace-navigateur.mjs
  essai_ok "grille Tracé OG71"
  essai scripts/essais/grille-classe-navigateur.mjs
  essai_ok "grille classe OG73"
  essai scripts/essais/c7b-texte-riche-navigateur.mjs
  essai scripts/essais/c3-groupes-navigateur.mjs
  essai scripts/essais/c12-pdf-navigateur.mjs
  essai_mesure scripts/essais/og99-pdf-modifiable-navigateur.mjs
  essai scripts/essais/oh73-texte-pdf-navigateur.mjs
  essai_ok "OH73 texte PDF"
  essai scripts/essais/oj38-texte-reecrit-navigateur.mjs
  essai_ok "OJ38 texte réécrit"
  essai scripts/essais/oh67-tableaux-pdf-navigateur.mjs
  essai_ok "OH67 tableaux PDF"
  essai scripts/essais/oh68-pdf-degrades-navigateur.mjs
  essai_ok "OH68 PDF dégradés"
  essai scripts/essais/og91-texte-fidele-navigateur.mjs
  essai_ok "OG91 texte fidèle"
  essai scripts/essais/c16-office-navigateur.mjs
  essai_ok "C16 Office"
  essai scripts/essais/oh69-imports-word-navigateur.mjs
  essai_ok "OH69 imports Word"
  essai scripts/essais/oi75-retours-navigateur.mjs
  essai scripts/essais/oi69-bloc-hote-navigateur.mjs
  essai scripts/essais/oi69-integration-navigateur.mjs
  essai scripts/essais/oi69-ecrire-dessus-navigateur.mjs
  essai scripts/essais/oi69-secours-navigateur.mjs
  essai scripts/essais/oi82-types-navigateur.mjs
  essai scripts/essais/oi82-activites-navigateur.mjs
  essai scripts/essais/oi82-piege-navigateur.mjs
  essai scripts/essais/oi77-reconnaitre-texte-navigateur.mjs
  essai_ok "OI77 reconnaître le texte"
  essai scripts/essais/c6a-pot-navigateur.mjs
  essai scripts/essais/c5-image-navigateur.mjs
  essai scripts/essais/oj9-image-navigateur.mjs
  essai scripts/essais/c14-media-navigateur.mjs
  essai_ok "C14 média"
  essai scripts/essais/c6b-pot-image-navigateur.mjs
  essai scripts/essais/oj83-detourage-navigateur.mjs
  essai scripts/essais/c15-3d-navigateur.mjs
  essai_ok "C15 3D"
  essai_mesure scripts/essais/c8-pot-zones-navigateur.mjs
  essai scripts/essais/c4-bibliotheque-navigateur.mjs
  essai_ok "C4 bibliothèque"
  essai scripts/essais/c13-tableaux-navigateur.mjs
  essai_ok "C13 tableaux"
  essai scripts/essais/oh1-polices-navigateur.mjs
  essai_ok "OH1 polices"
  essai scripts/essais/og70-flipchart-grille-navigateur.mjs
  essai scripts/essais/c11a-annotation-navigateur.mjs
  essai_ok "C11a annotation"
  essai scripts/essais/c11b-capture-navigateur.mjs
  essai_ok "C11b capture"
  essai scripts/essais/design-l1-navigateur.mjs
  essai_ok "design L1"
  essai scripts/essais/design-l4-navigateur.mjs
  essai_ok "design L4"
  essai scripts/essais/personnalisation-2-navigateur.mjs
  essai_ok "personnalisation-2"
  essai scripts/essais/personnalisation-2-retours-navigateur.mjs
  essai_ok "personnalisation-2-retours"
  essai scripts/essais/outils-excalidraw-navigateur.mjs
  essai_ok "outils-excalidraw"
  essai scripts/essais/outils-excalidraw-2b-navigateur.mjs
  essai_ok "outils-excalidraw-2b"
  essai scripts/essais/design-l3-navigateur.mjs
  essai_ok "design L3"
  essai scripts/essais/personnalisation-1a-navigateur.mjs
  essai_ok "personnalisation 1a"
  essai scripts/essais/oi60-barre-pages-navigateur.mjs
  essai_ok "oi60 barre pages"
  essai scripts/essais/portrait-pleine-largeur-navigateur.mjs
  essai_ok "portrait pleine largeur"
  essai scripts/essais/design-l2-navigateur.mjs
  essai_ok "design L2"
  essai scripts/essais/fonds-navigateur.mjs
  essai_ok "personnalisation 1b fonds"
  essai scripts/essais/restes-personnalisation-1-navigateur.mjs
  essai_ok "restes personnalisation 1"
  essai scripts/essais/oi61-barres-navigateur.mjs
  essai_ok "OI61 barres flottantes"
  essai scripts/essais/oi96-poignee-pages-navigateur.mjs
  essai_ok "OI96 poignée de Pages à droite"
  essai scripts/essais/gomme-trait-epais-navigateur.mjs
  essai scripts/essais/gomme-paume-navigateur.mjs
  # OJ85 : relevé des touchers, gomme « objet entier », effacer toute la page (S2 à S5 du cadrage).
  essai scripts/essais/oj85-gomme-navigateur.mjs
  essai scripts/essais/gomme-objets-navigateur.mjs
  essai scripts/essais/gomme-h18-navigateur.mjs
  essai scripts/essais/barre-objet-navigateur.mjs
  essai scripts/essais/restes-og19-og14-og24-navigateur.mjs
  essai_ok "restes OG19 OG14 OG24"
  essai scripts/essais/restes-og27-navigateur.mjs
  essai_ok "restes OG27"
  essai scripts/essais/restes-og23-navigateur.mjs
  essai_ok "restes OG23"
  essai scripts/essais/ot33-reparations-navigateur.mjs
  essai_ok "OT33 réparations"
  essai scripts/essais/ot35-page-dabord-navigateur.mjs
  essai_ok "OT35 page d'abord"
  essai scripts/essais/ot37-trouver-comprendre-navigateur.mjs
  essai_ok "OT37 trouver et comprendre"
  essai scripts/essais/ot74-taille-barre-navigateur.mjs
  essai_ok "OT74 taille de la barre d'outils"
  essai scripts/essais/ot58-outils-navigateur.mjs
  essai_ok "OT58 outils"
  essai scripts/essais/oh12-outils-classe-navigateur.mjs
  essai_ok "OH12 outils de classe"
  essai scripts/essais/oh13-cacher-montrer-navigateur.mjs
  essai_ok "OH13 rideau, projecteur, loupe"
  essai scripts/essais/oj7r4-toucher-apres-trait-navigateur.mjs
  essai scripts/essais/instruments-navigateur.mjs
  essai scripts/essais/ecrire-les-maths-navigateur.mjs
  essai_ok "OH46 écrire les maths"
  essai scripts/essais/geometrie-navigateur.mjs
  essai_ok "OH47 géométrie"
  essai scripts/essais/oi68-cadres-navigateur.mjs
  essai_ok "OI68 cadres"
  essai scripts/essais/nombres-navigateur.mjs
  essai_ok "OH48 nombres"
  essai scripts/essais/ot90-relief-navigateur.mjs
  essai scripts/essais/ot91-monnaie-navigateur.mjs
  essai scripts/essais/ot93-monnaies-navigateur.mjs
  essai scripts/essais/solides-navigateur.mjs
  essai scripts/essais/ot57-deux-doigts-navigateur.mjs
  essai scripts/essais/ot73-deux-doigts-selection-navigateur.mjs
  essai scripts/essais/ot70-reperes-navigateur.mjs
  essai scripts/essais/oh14-le-temps-navigateur.mjs
  essai scripts/essais/ot87-coach-navigateur.mjs
  essai_ok "OH14 le temps"
  essai scripts/essais/clic-fantome-navigateur.mjs
  essai_ok "clic fantôme"
  essai scripts/essais/reglages-design-navigateur.mjs
  essai_ok "reglages design"
  essai scripts/essais/imports-lot5-navigateur.mjs
  essai_ok "imports lot 5 OG90"
  # OH29 : import à images et glisser d'une page dense ; échoue si un pas dépasse 50 ms. Seuil tenu VM au repos : un rouge
  # sous une charge au-dessus de 6 est rejoué une fois, charge revenue sous 6 (mesure-charge.mjs) ; charge qui ne redescend pas : code 3.
  essai_mesure scripts/essais/oh29-fluidite-navigateur.mjs
  essai scripts/essais/oh15-le-hasard-navigateur.mjs
  essai_ok "OH15 le hasard"
  essai scripts/essais/ot76-des-3d-navigateur.mjs
  essai_ok "OT76 dés en 3D"
  # OT79 : dé à cent faces, dés à mots et à images, bonus, opérations, résultat par un bouton, bandeau (S1 à S8)
  essai scripts/essais/ot79-des-suite-navigateur.mjs
  essai_ok "OT79 dés, la suite"
  # OU32 : panneau Grille avec barre de défilement, fenêtres d'outils à 820 px, deux doigts sur la barre d'objet, bandeau des dés, stylet
  essai scripts/essais/ou32-petits-defauts-navigateur.mjs
  essai_ok "OU32 petits défauts"
  # OU96 : petit écran : ni fenêtre d'outil sur une autre, ni rangée des couleurs cachée par une fenêtre seule
  essai scripts/essais/ou96-fenetres-navigateur.mjs
  essai_ok "OU96 fenêtres"
  # OT88 : roue du tirage en relief, en grand sur le tableau, avec les dés, sans 3D, aux trois tailles (S1 à S5)
  essai scripts/essais/ot88-roue-navigateur.mjs
  essai_ok "OT88 roue du tirage"
  # OT75 : Aide illustrée, chaque section ouverte aux trois tailles, aucun dessin manquant ni hors du panneau
  essai scripts/essais/ot75-aide-illustree-navigateur.mjs
  essai_ok "OT75 Aide illustrée"
  # OU3 : sauvegarde complète et restauration entre deux postes neufs, conflits, fichiers abîmés, arrêt au milieu (S1 à S5, S7)
  essai scripts/essais/ou3-sauvegarde-navigateur.mjs
  essai_ok "OU3 sauvegarde et restauration"
  essai scripts/essais/oh16-ecrire-plus-vite-navigateur.mjs
  essai_ok "OH16 écrire plus vite"
  essai scripts/essais/oh17-photo-navigateur.mjs
  essai_ok "OH17 photo"
  essai scripts/essais/oj61-enregistrer-navigateur.mjs
  essai_ok "OJ61 enregistrer"
  # OR91 : page de 1 500 traits ; compte les appels au cœur par relâché et par zoom, aucune durée.
  essai scripts/essais/or91-releve-charge-navigateur.mjs
  # OS17 : essais de fluidité, mêmes pixels avec et sans chacun ; aucune durée.
  essai scripts/essais/os17-essais-fluidite-navigateur.mjs
  # OU33 : image gardée pendant un geste, mêmes pixels que la scène repeinte à chaque pas (zoom, annulation, page, loupe, vidéo compris).
  essai scripts/essais/ou33-geste-image-navigateur.mjs
  # OK16 (M16) : diagramme depuis un tableau, au doigt, au clavier et sur iPad.
  essai scripts/essais/ok16-diagramme-navigateur.mjs
  essai_ok "OK16 diagramme"
  # OK16 (M15) : traceur de courbes, au doigt, au clavier et sur iPad.
  essai scripts/essais/ok16-courbes-navigateur.mjs
  essai_ok "OK16 courbes"
  # OK25 (C8 de la grille) : zone quadrillée, au doigt (bureau, iPad), au clavier ; aimant, enregistrement, PDF.
  essai scripts/essais/ok25-zone-quadrillee-navigateur.mjs
  essai_ok "OK25 zone quadrillée"
  # OK61 : sous une boîte modale (import, Fonds), le fond sort de l'arbre d'accessibilité ; Tab reste dans la boîte.
  essai scripts/essais/ok61-modale-navigateur.mjs
  essai scripts/essais/os8-accessibilite-navigateur.mjs
  essai_ok "OK61 fond inerte"
  # OS4 : texte en cours de saisie enregistré par Ctrl+S (coque simulée), frappe gardée ; titre pendant l'écriture ; filet d'erreurs.
  essai scripts/essais/os4-ne-rien-perdre-navigateur.mjs
  essai scripts/essais/ot34-reprise-navigateur.mjs
  essai scripts/essais/os12-longues-seances-navigateur.mjs
  essai_ok "OS4 ne rien perdre"
  if [ -n "$ESSAIS_ROUGES" ]; then
    echo "verifier.sh : e2e ROUGE (ROOMBOARD_E2E_REJOUER=1), rouges après rejeu :$ESSAIS_ROUGES" >&2
    exit 1
  fi
  echo "verifier.sh : e2e OK${E2E_COUVERTE_PAR:+ : couverte par la CI de $E2E_COUVERTE_PAR, plus les essais que la CI saute, joués ici}"
fi
echo "verifier.sh : OK"
