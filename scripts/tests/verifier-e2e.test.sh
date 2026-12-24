#!/usr/bin/env bash
# Test de l'option --e2e de scripts/verifier.sh (T96) : option inconnue refusée tout de suite (code 2),
# --e2e déclarée, jamais de capture demandée, aucun navigateur sans --e2e.
set -uo pipefail
cd "$(dirname "$0")/../.."
fail=0
ko() { echo "ECHEC : $1" >&2; fail=1; }
# OJ15-R : un run ciblé de ci.yml pose ROOMBOARD_E2E_SEULS pour toute la tâche ; ce test pose lui-même ce qu'il essaie.
unset ROOMBOARD_E2E_SEULS

out=$(bash scripts/verifier.sh --inconnu 2>&1); rc=$?
[ "$rc" -eq 2 ] || ko "verifier.sh --inconnu doit rendre 2 (rendu $rc)"
echo "$out" | grep -q "option inconnue --inconnu" || ko "message « option inconnue » absent"
grep -q -- '--e2e' scripts/verifier.sh || ko "verifier.sh ne déclare pas --e2e"
# T1-6 (OS8) : tout essai `*-navigateur.mjs` du dossier est joué par le bloc --e2e, sauf les mesures nommées ici (aucun contrôle).
SANS_CONTROLE=" pointe-navigateur.mjs "
joues=$(sed -n '/^if \[ "\$E2E" = 1 \]; then/,/^fi/p' scripts/verifier.sh | sed -nE 's|^ *essai(_mesure)? scripts/essais/([^ ]+\.mjs).*|\2|p' | sort -u)
non_joues() { # $1 : dossier des essais ; rend les essais ni joués ni exceptés
  local f n
  for f in "$1"/*-navigateur.mjs; do
    n=${f##*/}
    [[ "$SANS_CONTROLE" == *" $n "* ]] || grep -qxF "$n" <<<"$joues" || echo "$n"
  done
}
out=$(non_joues scripts/essais)
[ -z "$out" ] || ko "essai(s) jamais joué(s) par verifier.sh --e2e : $out"
for n in $joues; do [ -f "scripts/essais/$n" ] || ko "$n : joué par verifier.sh, absent de scripts/essais"; done
# T1-1 (OS8) : un seul rejeu existe, celui de ROOMBOARD_E2E_REJOUER, dit et compté ; aucun essai ne se rejoue lui-même (les mesures de
# temps passent par mesure-charge.mjs, qui le dit).
out=$(grep -lE 'function once|const once|console[.]log[(].*(rejeu —|rejoué une fois)' scripts/essais/*-navigateur.mjs | xargs -r grep -L 'mesure-charge')
[ -z "$out" ] || ko "essai(s) qui se rejoue(nt) en silence : $out"
# T1-5 (OS8) : un nom inconnu dans ROOMBOARD_E2E_SEULS est refusé avant toute étape (code 2), et nommé.
out=$(ROOMBOARD_E2E_SEULS="s2-navigateur.mjs oi82-activite-navigateur.mjs" ROOMBOARD_HORS_VM=1 timeout 20 bash scripts/verifier.sh --e2e 2>&1); rc=$?
{ [ "$rc" -eq 2 ] && echo "$out" | grep -q "essai inconnu.*oi82-activite-navigateur.mjs" && ! echo "$out" | grep -q "cargo fmt"; } || ko "essai inconnu dans ROOMBOARD_E2E_SEULS : code 2 attendu (rendu $rc : $out)"
# Ligne 356 : la garde de départ des e2e précède le bloc e2e ; les deux essais qui comparent une durée passent par essai_mesure (code 3 = non concluant, dit en clair).
garde=$(grep -n 'regle_charge_e2e_attendre || exit 4' scripts/verifier.sh | cut -d: -f1)
bloc=$(grep -n '^if \[ "\$E2E" = 1 \]; then' scripts/verifier.sh | cut -d: -f1)
{ [ -n "$garde" ] && [ -n "$bloc" ] && [ "$garde" -gt "$bloc" ] && [ "$garde" -lt "$(grep -n 'scripts/essais/s2-navigateur.mjs' scripts/verifier.sh | head -1 | cut -d: -f1)" ]; } || ko "la garde de départ des e2e n'ouvre pas le bloc --e2e de verifier.sh"
for e in c8-pot-zones-navigateur oh29-fluidite-navigateur og99-pdf-modifiable-navigateur; do
  grep -q "essai_mesure scripts/essais/$e.mjs" scripts/verifier.sh || ko "$e : pas lancé par essai_mesure (mesure de temps sous charge)"
done
# OJ15 : ROOMBOARD_SANS_ESSAIS_TEMPS=1 (ci.yml) saute ces trois essais dans essai_mesure, et le dit ; sans elle, ils tournent (VM).
grep -q '"${ROOMBOARD_SANS_ESSAIS_TEMPS:-}" = 1' scripts/verifier.sh || ko "essai_mesure ne lit pas ROOMBOARD_SANS_ESSAIS_TEMPS"
# Fonctions des essais : de essai_mesure à l'ouverture du bloc --e2e (essai_choisi, essai_ok, essai compris).
fn=$(sed -n '/^essai_mesure() {/,/^if \[ "\$E2E" = 1 \]; then/p' scripts/verifier.sh | sed '$d')
out=$(env -u ROOMBOARD_E2E_SEULS bash -c "$fn"'; ROOMBOARD_SANS_ESSAIS_TEMPS=1 essai_mesure /nexiste/pas.mjs' 2>&1); rc=$?
[ "$rc" -eq 0 ] && echo "$out" | grep -q 'SAUTÉ (ROOMBOARD_SANS_ESSAIS_TEMPS=1)' || ko "essai_mesure ne saute pas sous ROOMBOARD_SANS_ESSAIS_TEMPS=1 (code $rc) : $out"
out=$(env -u ROOMBOARD_SANS_ESSAIS_TEMPS -u ROOMBOARD_E2E_SEULS bash -c "$fn"'; essai_mesure /nexiste/pas.mjs' 2>&1); rc=$?
[ "$rc" -ne 0 ] || ko "essai_mesure saute sans ROOMBOARD_SANS_ESSAIS_TEMPS (code 0) : $out"
# OJ15 : `essai` rejoue une fois un rouge sous ROOMBOARD_E2E_REJOUER=1 (ci.yml) ; rouge deux fois, il est noté et la passe continue
# (ESSAIS_ROUGES, rendu 1 à la fin du bloc) ; sans elle (VM), un seul passage et le rouge rend non nul. ROOMBOARD_E2E_SAUTER saute par nom.
t=$(mktemp -d) # hors verrou : plusieurs passes de la VM peuvent jouer ce test en même temps
printf 'process.exit(require("fs").existsSync(process.argv[2]) ? 0 : (require("fs").writeFileSync(process.argv[2], ""), 1))\n' > "$t/une-fois.cjs"
printf 'process.exit(1)\n' > "$t/rouge.cjs"
out=$(env -u GITHUB_STEP_SUMMARY ROOMBOARD_E2E_REJOUER=1 bash -c "$fn"'; essai "$1" "$2"; echo "rc=$? rouges=[$ESSAIS_ROUGES]"' _ "$t/une-fois.cjs" "$t/marque" 2>&1)
echo "$out" | grep -q 'REJOUÉ' && echo "$out" | grep -q 'rc=0 rouges=\[\]' || ko "essai ne rejoue pas un rouge sous ROOMBOARD_E2E_REJOUER=1 : $out"
out=$(env -u GITHUB_STEP_SUMMARY ROOMBOARD_E2E_REJOUER=1 bash -c "$fn"'; essai "$1"; echo "rc=$? rouges=[$ESSAIS_ROUGES]"' _ "$t/rouge.cjs" 2>&1)
echo "$out" | grep -q "rc=0 rouges=\[ $t/rouge.cjs\]" || ko "essai ne note pas un rouge deux fois sous ROOMBOARD_E2E_REJOUER=1 : $out"
rm -f "$t/marque"
out=$(env -u ROOMBOARD_E2E_REJOUER bash -c "$fn"'; essai "$1" "$2"' _ "$t/une-fois.cjs" "$t/marque" 2>&1); rc=$?
[ "$rc" -ne 0 ] || ko "essai rejoue sans ROOMBOARD_E2E_REJOUER (code 0) : $out"
out=$(ROOMBOARD_E2E_SAUTER="autre.mjs rouge.cjs" env -u ROOMBOARD_E2E_REJOUER bash -c "$fn"'; essai "$1"' _ "$t/rouge.cjs" 2>&1); rc=$?
[ "$rc" -eq 0 ] && echo "$out" | grep -q 'SAUTÉ (ROOMBOARD_E2E_SAUTER)' || ko "essai ne saute pas un nom de ROOMBOARD_E2E_SAUTER (code $rc) : $out"
out=$(env -u ROOMBOARD_E2E_SAUTER -u ROOMBOARD_E2E_REJOUER bash -c "$fn"'; essai "$1"' _ "$t/rouge.cjs" 2>&1); rc=$?
[ "$rc" -ne 0 ] || ko "essai saute sans ROOMBOARD_E2E_SAUTER : $out"
# OJ15-R : ROOMBOARD_E2E_SEULS ne joue que les noms donnés (entrée `essais` de ci.yml) ; vide, tout est joué.
out=$(ROOMBOARD_E2E_SEULS="autre.mjs" env -u ROOMBOARD_E2E_REJOUER -u ROOMBOARD_E2E_SAUTER bash -c "$fn"'; essai "$1"; echo "rc=$?"; essai_mesure "$1"; echo "rc=$?"' _ "$t/rouge.cjs" 2>&1)
[ "$(echo "$out" | grep -c '^rc=0$')" -eq 2 ] || ko "essai ou essai_mesure joue un essai hors de ROOMBOARD_E2E_SEULS : $out"
out=$(ROOMBOARD_E2E_SEULS="autre.mjs rouge.cjs" env -u ROOMBOARD_E2E_REJOUER -u ROOMBOARD_E2E_SAUTER bash -c "$fn"'; essai "$1"' _ "$t/rouge.cjs" 2>&1); rc=$?
[ "$rc" -ne 0 ] || ko "essai saute un nom de ROOMBOARD_E2E_SEULS : $out"
out=$(ROOMBOARD_E2E_SEULS="" env -u ROOMBOARD_E2E_REJOUER -u ROOMBOARD_E2E_SAUTER bash -c "$fn"'; essai "$1"' _ "$t/rouge.cjs" 2>&1); rc=$?
[ "$rc" -ne 0 ] || ko "ROOMBOARD_E2E_SEULS vide saute un essai : $out"
# OJ15-R : essai_ok n'affiche « … : OK » qu'après un vert (ni après un rouge noté, ni après un essai sauté).
printf 'process.exit(0)\n' > "$t/vert.cjs"
out=$(env -u GITHUB_STEP_SUMMARY -u ROOMBOARD_E2E_SEULS -u ROOMBOARD_E2E_SAUTER ROOMBOARD_E2E_REJOUER=1 bash -c "$fn"'; essai "$1"; essai_ok R; essai "$2"; essai_ok V' _ "$t/rouge.cjs" "$t/vert.cjs" 2>&1)
{ ! echo "$out" | grep -q '^R : OK$' && echo "$out" | grep -q '^V : OK$'; } || ko "essai_ok : « OK » après un rouge noté, ou absent après un vert : $out"
out=$(ROOMBOARD_E2E_SEULS="autre.mjs" bash -c "$fn"'; essai "$1"; essai_ok S' _ "$t/vert.cjs" 2>&1)
if echo "$out" | grep -q '^S : OK$'; then ko "essai_ok : « OK » après un essai non joué : $out"; fi
if sed -n '/^if \[ "\$E2E" = 1 \]; then/,/^fi/p' scripts/verifier.sh | grep -q '^ *echo "[^"]* : OK"$'; then ko "une ligne « … : OK » du bloc e2e passe par echo, hors de essai_ok"; fi
rm -rf "$t"
grep -q 'if \[ -n "\$ESSAIS_ROUGES" \]; then' scripts/verifier.sh || ko "verifier.sh ne rend pas 1 à la fin du bloc e2e quand des essais sont restés rouges"
if sed -n '/^if \[ "\$E2E" = 1 \]; then/,/^fi/p' scripts/verifier.sh | grep -q '^ *node scripts/essais/'; then ko "un essai e2e est lancé par node, hors de la fonction essai"; fi
grep -q 'NON CONCLUANT (code 3)' scripts/verifier.sh || ko "verifier.sh ne dit pas « NON CONCLUANT (code 3) » en clair"
grep -q 'scripts/tests/mesure-charge.test.mjs' scripts/verifier.sh || ko "mesure-charge.test.mjs absent de verifier.sh"
if grep -E 'oh68-pdf-degrades-navigateur\.mjs .*--' scripts/verifier.sh >/dev/null; then ko "oh68-pdf-degrades-navigateur ne prend aucune option dans verifier.sh"; fi
if grep -E 'oh69-imports-word-navigateur\.mjs .*--' scripts/verifier.sh >/dev/null; then ko "oh69-imports-word-navigateur ne prend aucune option dans verifier.sh (DA5)"; fi
# OI75 (miniature d'une page PDF, diapositive modifiable, PNG transparent exporté) : sans option (ni capture ni constat).
if grep -E 'oi75-retours-navigateur\.mjs .*--' scripts/verifier.sh >/dev/null; then ko "oi75-retours-navigateur ne prend aucune option dans verifier.sh"; fi
# OI82 (types d'activité, activités, piège) : sans option (ni capture ni constat) ; ils impriment eux-mêmes leur « OK ».
for e in oi82-types-navigateur oi82-activites-navigateur oi82-piege-navigateur; do
  grep -q "scripts/essais/$e.mjs" scripts/verifier.sh || ko "$e absent de verifier.sh"
  if grep -E "$e\.mjs .*--" scripts/verifier.sh >/dev/null; then ko "$e ne prend aucune option dans verifier.sh"; fi
done
grep -q "node --test scripts/tests/nettete.test.mjs" scripts/verifier.sh || ko "nettete.test.mjs absent de verifier.sh"
# OH69 (D26, DA4) : test du module SSIM partagé, hors du bloc --e2e comme celui de la netteté.
grep -q "node --test scripts/tests/ssim.test.mjs" scripts/verifier.sh || ko "ssim.test.mjs absent de verifier.sh"
# Tout `node --test` (avis, nettete, ssim, vitest-cli-externe…) reste hors du bloc --e2e (aucun navigateur).
awk '/node --test/ && in_e2e {print "dans le bloc e2e : " $0; bad=1} /if \[ "\$E2E" = 1 \]/ {in_e2e=1} /^fi/ {in_e2e=0} END {exit bad}' "${VERIFIER:-scripts/verifier.sh}" >&2 || ko "un node --test est lancé dans le bloc --e2e"
if grep -E 'essais/.*-navigateur\.mjs.*--captures?' scripts/verifier.sh >/dev/null; then ko "--e2e ne doit passer aucune option de capture"; fi
# Les essais ne sont lancés que dans le bloc --e2e.
awk '/essais\/.*-navigateur\.mjs/ && !in_e2e {print "hors bloc e2e : " $0; bad=1} /if \[ "\$E2E" = 1 \]/ {in_e2e=1} /^fi/ {in_e2e=0} END {exit bad}' scripts/verifier.sh >&2 || ko "un essai navigateur est lancé hors du bloc --e2e"
# CLI : essai de bout en bout joué par verifier.sh, hors du bloc --e2e (aucun navigateur, D14).
grep -q "scripts/essais/cli-essai.mjs" scripts/verifier.sh || ko "cli-essai absent de verifier.sh"
grep -q "pnpm --filter @roomboard/cli build" scripts/verifier.sh || ko "build de la CLI absent de verifier.sh"
# L'essai CLI ne doit pas être dans le bloc --e2e (aucun navigateur, D14). VERIFIER : fichier à contrôler (essai de la garde).
awk '/essais\/cli-essai\.mjs/ && in_e2e {print "dans le bloc e2e : " $0; bad=1} /if \[ "\$E2E" = 1 \]/ {in_e2e=1} /^fi/ {in_e2e=0} END {exit bad}' "${VERIFIER:-scripts/verifier.sh}" >&2 || ko "cli-essai est lancé dans le bloc --e2e"
# cli-partage (D10) : 3 workers vitest par processus sauf valeur donnée ; « :- » traite aussi la chaîne vide.
grep -qF 'VITEST_MAX_WORKERS="${VITEST_MAX_WORKERS:-3}" pnpm -r test' scripts/verifier.sh || ko "VITEST_MAX_WORKERS=3 par défaut absent de verifier.sh"
# Ligne 376 : `verifier.sh --e2e` lancé sous un verrou de build hérité (`flock …-N.lock bash scripts/verifier.sh --e2e`) tiendrait ce verrou pendant l'attente du départ
# (40 min au plus) puis pendant les essais : il est refusé tout de suite (code 4), avec la commande à relancer sans verrou. Sans verrou hérité, ou sans --e2e, rien ne change.
if [ "$(uname -s)" = Linux ] && command -v flock >/dev/null; then
  T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
  verrous() { ROOMBOARD_VERROUS="$T/a.lock $T/b.lock" ROOMBOARD_VERROU_3= ROOMBOARD_VERROU_4= "$@"; }
  out=$(verrous timeout 20 flock -n "$T/a.lock" bash scripts/verifier.sh --e2e 2>&1); rc=$?
  [ "$rc" -eq 4 ] || ko "--e2e sous un verrou hérité : code 4 attendu (rendu $rc : $out)"
  echo "$out" | grep -q "verrou hérité" || ko "--e2e sous un verrou hérité : refus sans « verrou hérité » ($out)"
  echo "$out" | grep -qF "bash scripts/verifier.sh --e2e" || ko "--e2e sous un verrou hérité : la commande à relancer sans verrou n'est pas dite ($out)"
  echo "$out" | grep -q "règle de charge" && ko "--e2e sous un verrou hérité : la passe a continué après le refus ($out)"
  # Verrou pris par `flock -o` (seul le processus flock garde le descripteur) : reconnu aussi.
  out=$(verrous timeout 20 flock -o -n "$T/b.lock" bash scripts/verifier.sh --e2e 2>&1); rc=$?
  [ "$rc" -eq 4 ] || ko "--e2e sous flock -o : code 4 attendu (rendu $rc : $out)"
  # Sans verrou hérité : la garde laisse passer (la fonction seule : le reste de verifier.sh est la suite lourde).
  out=$(verrous bash -c 'source scripts/regle-charge.sh; regle_charge_e2e_refuser_verrou_herite' 2>&1); rc=$?
  [ "$rc" -eq 0 ] || ko "--e2e sans verrou hérité : refusé à tort ($rc : $out)"
  # Verrou d'un autre processus (non ancêtre) : pas hérité.
  ( exec 8>>"$T/a.lock"; flock 8; sleep 3 ) 9>&- & porteur=$!; sleep 0.3
  out=$(verrous bash -c 'source scripts/regle-charge.sh; regle_charge_e2e_refuser_verrou_herite' 2>&1); rc=$?
  [ "$rc" -eq 0 ] || ko "--e2e : un verrou tenu par un autre processus n'est pas hérité ($rc : $out)"
  kill "$porteur" 2>/dev/null; wait "$porteur" 2>/dev/null
fi
# La garde ne joue que sous --e2e et avant la règle de charge : la passe ordinaire sous verrou hérité (`flock … bash scripts/verifier.sh`) est inchangée.
grep -q 'regle_charge_e2e_refuser_verrou_herite' scripts/verifier.sh || ko "verifier.sh n'appelle pas regle_charge_e2e_refuser_verrou_herite"
[ "$(grep -n 'regle_charge_e2e_refuser_verrou_herite' scripts/verifier.sh | head -1 | cut -d: -f1)" -lt "$(grep -n '^\(muet \)\?regle_de_charge$' scripts/verifier.sh | cut -d: -f1)" ] || ko "le refus du verrou hérité doit précéder regle_de_charge"
grep -qF '[ "$E2E" != 1 ] || regle_charge_e2e_refuser_verrou_herite || exit 4' scripts/verifier.sh || ko "le refus du verrou hérité doit être conditionné à --e2e"
# OJ48 : l'e2e couverte par la CI de la PR (scripts/ci-couvre-e2e.mjs). Un `node` et un `gh` simulés dans PATH ; le bloc est pris tel quel dans verifier.sh.
grep -q -- '--e2e-complet' scripts/verifier.sh || ko "verifier.sh ne déclare pas --e2e-complet"
# La liste des essais que la CI saute est celle de ci.yml : ROOMBOARD_E2E_SAUTER, plus les trois essais de durée (ROOMBOARD_SANS_ESSAIS_TEMPS).
liste=$(sed -n 's/^E2E_SAUTES_PAR_CI="\(.*\)"$/\1/p' scripts/verifier.sh)
saute_ci=$(sed -n 's/^ *ROOMBOARD_E2E_SAUTER: "\(.*\)"$/\1/p' .github/workflows/ci.yml)
mesures=$(grep -o 'essai_mesure scripts/essais/[^ ]*\.mjs' scripts/verifier.sh | sed 's|.*/||')
attendu=$(printf '%s\n' $saute_ci $mesures | sort | tr '\n' ' ')
obtenu=$(printf '%s\n' $liste | sort | tr '\n' ' ')
{ [ -n "$saute_ci" ] && [ -n "$mesures" ] && [ "$attendu" = "$obtenu" ]; } || ko "E2E_SAUTES_PAR_CI ($obtenu) n'est pas la liste de ci.yml et des essai_mesure ($attendu)"
t=$(mktemp -d)
bloc_ci=$(sed -n '/^E2E_SAUTES_PAR_CI=/,/^fi$/p' scripts/verifier.sh)
mkdir -p "$t/bin"
printf '#!/usr/bin/env bash\necho "$*" >> "%s/appels"\nif [ -f "%s/couverte" ]; then echo "PR #7, run 42 https://gh/run/42 (tête abcd contient main ef01)"; exit 0; fi\nif [ -f "%s/vide" ]; then exit 0; fi\necho "main a bougé"; exit 1\n' "$t" "$t" "$t" > "$t/bin/node"
printf '#!/usr/bin/env bash\nexit 0\n' > "$t/bin/gh"
chmod +x "$t/bin/node" "$t/bin/gh"
# $1 : variables posées avant le bloc ; rend les lignes dites, puis « SEULS=… COUVERTE=… ».
joue_bloc() { env -u ROOMBOARD_E2E_SEULS -u GITHUB_ACTIONS -u ROOMBOARD_HORS_VM -u ROOMBOARD_E2E_COMPLET PATH="$t/bin:$PATH" bash -c "$1"'; E2E_COMPLET=${E2E_COMPLET:-0}; '"$bloc_ci"'; echo "SEULS=[$ROOMBOARD_E2E_SEULS] COUVERTE=[$E2E_COUVERTE_PAR]"' 2>&1; }
: > "$t/appels"; touch "$t/couverte"
out=$(joue_bloc 'E2E=1')
echo "$out" | grep -q "e2e couverte par la CI de PR #7, run 42" && echo "$out" | grep -q "SEULS=\[$liste\] COUVERTE=\[PR #7, run 42 https://gh/run/42 (tête abcd contient main ef01)\]" || ko "CI prouvée : l'e2e n'est pas réduite aux essais sautés par la CI : $out"
[ -s "$t/appels" ] || ko "CI prouvée : ci-couvre-e2e.mjs n'a pas été appelé"
rm "$t/couverte"
out=$(joue_bloc 'E2E=1')
echo "$out" | grep -q 'e2e complet joué ici (CI non prouvée : main a bougé)' && echo "$out" | grep -q 'SEULS=\[\] COUVERTE=\[\]' || ko "CI non prouvée : l'e2e n'est pas jouée en entier, ou le refus n'est pas dit : $out"
touch "$t/couverte"
# Jamais de réduction : --e2e-complet, essais choisis, machine de GitHub, sans --e2e. Le script n'est alors même pas appelé.
for cas in 'E2E=1; E2E_COMPLET=1' 'E2E=1; ROOMBOARD_E2E_SEULS="x.mjs"' 'E2E=1; GITHUB_ACTIONS=true' 'E2E=1; ROOMBOARD_HORS_VM=1' 'E2E=0'; do
  : > "$t/appels"
  out=$(joue_bloc "$cas")
  [ ! -s "$t/appels" ] && echo "$out" | grep -q 'COUVERTE=\[\]' && ! echo "$out" | grep -q 'couverte par la CI' || ko "ne devait pas passer par la CI ($cas) : $out"
done
out=$(joue_bloc 'E2E=1; ROOMBOARD_E2E_SEULS="x.mjs"')
echo "$out" | grep -q 'SEULS=\[x.mjs\]' || ko "ROOMBOARD_E2E_SEULS posé est écrasé : $out"
out=$(env -u ROOMBOARD_E2E_SEULS -u GITHUB_ACTIONS -u ROOMBOARD_HORS_VM ROOMBOARD_E2E_COMPLET=1 PATH="$t/bin:$PATH" bash -c 'E2E=1; E2E_COMPLET=${ROOMBOARD_E2E_COMPLET:-0}; '"$bloc_ci"'; echo "SEULS=[$ROOMBOARD_E2E_SEULS]"' 2>&1)
echo "$out" | grep -q 'SEULS=\[\]' || ko "ROOMBOARD_E2E_COMPLET=1 n'écarte pas la CI : $out"
# Code 0 mais sortie vide ou sans « run <numéro> » (script lancé par un lien, par exemple) : jamais couverte.
rm -f "$t/couverte"; touch "$t/vide"
out=$(joue_bloc 'E2E=1')
echo "$out" | grep -q 'e2e complet joué ici (CI non prouvée : sortie vide)' && echo "$out" | grep -q 'SEULS=\[\] COUVERTE=\[\]' || ko "sortie vide d'un script à code 0 : prise pour une preuve : $out"
rm -f "$t/vide"
# node ou gh absent : tout est joué, sans erreur. Le faux node dirait « couverte » : c'est l'absence de gh qui doit tout rejouer (PATH sans dossier système : gh peut y être installé).
: > "$t/appels"; rm -f "$t/bin/gh"; touch "$t/couverte"
out=$(env -u ROOMBOARD_E2E_SEULS -u GITHUB_ACTIONS -u ROOMBOARD_HORS_VM PATH="$t/bin" /bin/bash -c 'E2E=1; E2E_COMPLET=0; '"$bloc_ci"'; echo "SEULS=[$ROOMBOARD_E2E_SEULS]"' 2>&1)
echo "$out" | grep -q 'SEULS=\[\]' || ko "gh absent : l'e2e n'est pas jouée en entier : $out"
# Le verdict final cite le run.
grep -q 'e2e OK${E2E_COUVERTE_PAR:+ : couverte par la CI de $E2E_COUVERTE_PAR' scripts/verifier.sh || ko "le message final « e2e OK » ne cite pas le run de la CI"
# Aucun seuil ni essai de durée affaibli : ils restent derrière essai_mesure, et la règle de charge garde son code 3.
grep -q 'NON CONCLUANT (code 3)' scripts/verifier.sh || ko "NON CONCLUANT (code 3) a disparu"
rm -rf "$t"
[ "$fail" -eq 0 ] && echo "verifier-e2e.test.sh : OK"
exit "$fail"
