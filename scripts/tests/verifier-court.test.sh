#!/usr/bin/env bash
# Test du mode court de scripts/verifier.sh (OJ21) : par défaut une ligne par étape et le chemin du journal complet ;
# une étape en échec montre la fin de sa sortie (30 lignes au plus, avec les numéros de ligne du journal) et son code de sortie
# reste celui de la commande ; --complet (ou VERIFIER_COMPLET=1) laisse sortir la sortie en direct, sans journal.
set -uo pipefail
cd "$(dirname "$0")/../.."
fail=0
ko() { echo "ECHEC : $1" >&2; fail=1; }
# La CI pose ces variables au niveau du job e2e (ci.yml) : le test pose lui-même ce qu'il essaie.
unset ROOMBOARD_E2E_SEULS ROOMBOARD_SANS_ESSAIS_TEMPS ROOMBOARD_E2E_REJOUER ROOMBOARD_E2E_SAUTER VERIFIER_JOURNAL VERIFIER_COMPLET

# Les fonctions du mode court : du repère « sortie courte » à son repère de fin.
fn=$(sed -n '/^# --- sortie courte (OJ21) ---$/,/^# --- fin de la sortie courte ---$/p' scripts/verifier.sh | sed '1d;$d')
[ -n "$fn" ] || { ko "bloc « sortie courte (OJ21) » absent de verifier.sh"; exit 1; }
t=$(mktemp -d); trap 'rm -rf "$t"' EXIT
J="$t/journal.log"

# Court : une étape verte n'affiche qu'une ligne ; son bruit va au journal.
out=$(bash -c 'set -euo pipefail; '"$fn"'; JOURNAL_COURT="$1"; : > "$JOURNAL_COURT"; etape "cargo fmt" -- bash -c "echo bruit-vert; echo bruit-err >&2"' _ "$J" 2>&1); rc=$?
[ "$rc" -eq 0 ] || ko "étape verte : code 0 attendu (rendu $rc)"
[ "$out" = "verifier.sh : cargo fmt OK" ] || ko "étape verte : une seule ligne « verifier.sh : cargo fmt OK » attendue, reçu : $out"
grep -q 'bruit-vert' "$J" && grep -q 'bruit-err' "$J" || ko "étape verte : stdout et stderr absents du journal"

# Court : une étape rouge garde son code (1, 2 et 4 essayés), montre ses lignes d'erreur, le chemin et les lignes du journal.
for code in 1 2 4; do
  : > "$J"
  out=$(bash -c 'set -euo pipefail; '"$fn"'; JOURNAL_COURT="$1"; etape "avant" -- echo avant-bruit; etape "cargo test" -- bash -c "echo début-rouge; echo ERREUR-visible >&2; exit $2"; echo jamais-atteint' _ "$J" "$code" 2>&1); rc=$?
  [ "$rc" -eq "$code" ] || ko "étape rouge : code $code attendu, rendu $rc"
  echo "$out" | grep -q 'ERREUR-visible' || ko "étape rouge (code $code) : ligne d'erreur absente de l'écran : $out"
  echo "$out" | grep -q 'cargo test ÉCHEC' || ko "étape rouge (code $code) : « cargo test ÉCHEC » absent : $out"
  echo "$out" | grep -qF "$J" || ko "étape rouge (code $code) : chemin du journal absent : $out"
  echo "$out" | grep -q 'lignes 2 à 3' || ko "étape rouge (code $code) : numéros de ligne du journal absents (lignes 2 à 3 attendues) : $out"
  echo "$out" | grep -q 'jamais-atteint' && ko "étape rouge (code $code) : la passe a continué après l'échec"
  echo "$out" | grep -q 'avant-bruit' && ko "étape rouge (code $code) : le bruit d'une étape verte est à l'écran"
done

# Court : une dernière ligne sans retour à la ligne est montrée.
: > "$J"
out=$(bash -c 'set -euo pipefail; '"$fn"'; JOURNAL_COURT="$1"; etape "sans-fin" -- bash -c "printf CAUSE-sans-fin >&2; exit 1"' _ "$J" 2>&1)
echo "$out" | grep -q 'CAUSE-sans-fin' || ko "dernière ligne sans retour à la ligne absente de l'écran : $out"

# Court : une dernière ligne sans retour à la ligne est montrée.
: > "$J"
out=$(bash -c 'set -euo pipefail; '"$fn"'; JOURNAL_COURT="$1"; etape "sans-fin" -- bash -c "printf CAUSE-sans-fin >&2; exit 1"' _ "$J" 2>&1)
echo "$out" | grep -q 'CAUSE-sans-fin' || ko "dernière ligne sans retour à la ligne absente de l'écran : $out"

# Court : au plus 30 lignes de la sortie de l'étape à l'écran, les dernières ; le journal garde tout.
: > "$J"
out=$(bash -c 'set -euo pipefail; '"$fn"'; JOURNAL_COURT="$1"; etape "grosse" -- bash -c "seq 1 100; exit 1"' _ "$J" 2>&1); rc=$?
[ "$rc" -eq 1 ] || ko "grosse étape : code 1 attendu (rendu $rc)"
[ "$(echo "$out" | grep -c '^[0-9]\+$')" -eq 30 ] || ko "grosse étape : 30 lignes de sortie attendues à l'écran : $out"
echo "$out" | grep -qx '100' && ! echo "$out" | grep -qx '70' || ko "grosse étape : ce ne sont pas les 30 dernières lignes : $out"
[ "$(grep -c '^[0-9]\+$' "$J")" -eq 100 ] || ko "grosse étape : le journal ne garde pas les 100 lignes"

# Complet : la sortie est directe, aucun journal, aucune ligne « OK » ajoutée.
out=$(bash -c 'set -euo pipefail; '"$fn"'; JOURNAL_COURT=""; etape "cargo fmt" -- echo bruit-direct' 2>&1); rc=$?
[ "$rc" -eq 0 ] && [ "$out" = "bruit-direct" ] || ko "mode complet : sortie directe inchangée attendue, reçu ($rc) : $out"
out=$(bash -c 'set -euo pipefail; '"$fn"'; JOURNAL_COURT=""; etape "x" -- bash -c "echo rouge; exit 4"' 2>&1); rc=$?
[ "$rc" -eq 4 ] && [ "$out" = "rouge" ] || ko "mode complet : code 4 et sortie directe attendus, reçu ($rc) : $out"

# Court : un essai e2e vert ne dit rien, un essai rouge montre sa fin ; sans journal (hors verifier.sh), il sort en direct.
fe=$(sed -n '/^essai_mesure() {/,/^if \[ "\$E2E" = 1 \]; then/p' scripts/verifier.sh | sed '$d')
printf 'console.log("sortie-essai"); process.exit(0)\n' > "$t/vert.cjs"
printf 'console.log("avant"); console.error("CAUSE-rouge"); process.exit(1)\n' > "$t/rouge.cjs"
out=$(env -u GITHUB_STEP_SUMMARY bash -c 'set -euo pipefail; '"$fn"'; '"$fe"'; JOURNAL_COURT="$1"; : > "$JOURNAL_COURT"; essai "$2"; essai_ok V; essai_mesure "$2"; echo fini' _ "$J" "$t/vert.cjs" 2>&1)
[ "$out" = "fini" ] || ko "essai vert en mode court : aucune ligne attendue, reçu : $out"
grep -q 'sortie-essai' "$J" || ko "essai vert en mode court : sortie absente du journal"
out=$(env -u GITHUB_STEP_SUMMARY bash -c 'set -uo pipefail; '"$fn"'; '"$fe"'; JOURNAL_COURT="$1"; : > "$JOURNAL_COURT"; essai "$2"; echo "rc=$?"' _ "$J" "$t/rouge.cjs" 2>&1)
echo "$out" | grep -q 'CAUSE-rouge' && echo "$out" | grep -q 'rc=1' && echo "$out" | grep -qF "$J" || ko "essai rouge en mode court : cause, chemin du journal ou code 1 absents : $out"
out=$(env -u GITHUB_STEP_SUMMARY bash -c "$fe"'; essai "$1"; essai_ok V' _ "$t/vert.cjs" 2>&1)
echo "$out" | grep -q 'sortie-essai' && echo "$out" | grep -q '^V : OK$' || ko "essai hors mode court : sortie directe et ligne « V : OK » attendues : $out"

# verifier.sh : options et branchement.
out=$(bash scripts/verifier.sh --complet --inconnu 2>&1); rc=$?
[ "$rc" -eq 2 ] && echo "$out" | grep -q 'option inconnue --inconnu' || ko "--complet doit être accepté (le reste des options est lu ensuite) : ($rc) $out"
grep -q -- '--complet' scripts/verifier.sh && grep -q 'VERIFIER_COMPLET' scripts/verifier.sh || ko "verifier.sh ne déclare pas --complet et VERIFIER_COMPLET"
grep -q 'VERIFIER_JOURNAL' scripts/verifier.sh || ko "verifier.sh ne lit pas VERIFIER_JOURNAL"
# Aucune commande lourde nue : cargo, pnpm, wasm-bindgen, node --test, bash scripts/… passent par etape.
nues=$(sed -n '/^regle_de_charge$\|^muet regle_de_charge$/,/^essai_mesure() {/p' scripts/verifier.sh | grep -nE '^(cargo|pnpm|wasm-bindgen|node |bash scripts/)' || true)
[ -z "$nues" ] || ko "commande lourde hors de etape dans verifier.sh : $nues"
for c in 'cargo fmt --all --check' 'cargo clippy --workspace --all-targets' 'cargo test --workspace' 'wasm-bindgen --target web' 'pnpm install --frozen-lockfile' 'pnpm --filter @roomboard/web build$' 'node scripts/essais/cli-essai.mjs'; do
  grep -E "^etape \".*\" -- .*$c" scripts/verifier.sh >/dev/null || ko "étape absente ou non passée par etape : $c"
done
[ "$fail" -eq 0 ] && echo "verifier-court.test.sh : OK"
exit "$fail"
