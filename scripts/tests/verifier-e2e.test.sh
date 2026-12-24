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
for s in or91-releve-charge-navigateur s2-navigateur s34-navigateur fichiers-navigateur s5b-navigateur c2-image-navigateur c1-profils-navigateur c10a-tableau-navigateur c10b-tableau-navigateur c3-groupes-navigateur c12-pdf-navigateur c9-grille-navigateur c7b-texte-riche-navigateur c6a-pot-navigateur c5-image-navigateur c14-media-navigateur c6b-pot-image-navigateur c15-3d-navigateur c8-pot-zones-navigateur c4-bibliotheque-navigateur c13-tableaux-navigateur ok16-diagramme-navigateur ok16-courbes-navigateur ok25-zone-quadrillee-navigateur ok61-modale-navigateur; do
  grep -q "scripts/essais/$s.mjs" scripts/verifier.sh || ko "$s absent de verifier.sh"
done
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
# OG70 (grille des .flipchart) : ligne à part, comme C16.
grep -q "scripts/essais/og70-flipchart-grille-navigateur.mjs" scripts/verifier.sh || ko "og70-flipchart-grille-navigateur absent de verifier.sh"
# C16 : ligne à part (la liste ci-dessus est partagée avec d'autres chantiers, O33).
grep -q "scripts/essais/c16-office-navigateur.mjs" scripts/verifier.sh || ko "c16-office-navigateur absent de verifier.sh"
# OG99 (PDF modifiable) : ligne à part, comme C16.
grep -q "scripts/essais/og99-pdf-modifiable-navigateur.mjs" scripts/verifier.sh || ko "og99-pdf-modifiable-navigateur absent de verifier.sh"
grep -q "scripts/essais/oh73-texte-pdf-navigateur.mjs" scripts/verifier.sh || ko "oh73-texte-pdf-navigateur absent de verifier.sh"
grep -q "scripts/essais/oj38-texte-reecrit-navigateur.mjs" scripts/verifier.sh || ko "oj38-texte-reecrit-navigateur absent de verifier.sh"
# OH67 (tableaux d'un PDF importé) : ligne à part, comme OG99.
grep -q "scripts/essais/oh67-tableaux-pdf-navigateur.mjs" scripts/verifier.sh || ko "oh67-tableaux-pdf-navigateur absent de verifier.sh"
# OH68 (PDF à dégradés, détourages et fond dégradé) : ligne à part, comme OH67 ; jamais d'option de capture dans verifier.sh.
grep -q "scripts/essais/oh68-pdf-degrades-navigateur.mjs" scripts/verifier.sh || ko "oh68-pdf-degrades-navigateur absent de verifier.sh"
if grep -E 'oh68-pdf-degrades-navigateur\.mjs .*--' scripts/verifier.sh >/dev/null; then ko "oh68-pdf-degrades-navigateur ne prend aucune option dans verifier.sh"; fi
# OH69 (documents Word dans la coque simulée) : ligne à part, comme OG99 ; mode par défaut seulement (DA5).
grep -q "scripts/essais/oh69-imports-word-navigateur.mjs" scripts/verifier.sh || ko "oh69-imports-word-navigateur absent de verifier.sh"
grep -q "scripts/essais/og92-classeurs-navigateur.mjs" scripts/verifier.sh || ko "og92-classeurs-navigateur absent de verifier.sh"
if grep -E 'oh69-imports-word-navigateur\.mjs .*--' scripts/verifier.sh >/dev/null; then ko "oh69-imports-word-navigateur ne prend aucune option dans verifier.sh (DA5)"; fi
# OI75 (miniature d'une page PDF, diapositive modifiable, PNG transparent exporté) : sans option (ni capture ni constat).
grep -q "scripts/essais/oi75-retours-navigateur.mjs" scripts/verifier.sh || ko "oi75-retours-navigateur absent de verifier.sh"
if grep -E 'oi75-retours-navigateur\.mjs .*--' scripts/verifier.sh >/dev/null; then ko "oi75-retours-navigateur ne prend aucune option dans verifier.sh"; fi
# OI82 (types d'activité, activités, piège) : sans option (ni capture ni constat) ; ils impriment eux-mêmes leur « OK ».
for e in oi82-types-navigateur oi82-activites-navigateur oi82-piege-navigateur; do
  grep -q "scripts/essais/$e.mjs" scripts/verifier.sh || ko "$e absent de verifier.sh"
  if grep -E "$e\.mjs .*--" scripts/verifier.sh >/dev/null; then ko "$e ne prend aucune option dans verifier.sh"; fi
done
# OH13 (rideau, projecteur, loupe) : ligne à part, comme OH12 ; jamais de capture dans verifier.sh.
grep -q "scripts/essais/oh13-cacher-montrer-navigateur.mjs" scripts/verifier.sh || ko "oh13-cacher-montrer-navigateur absent de verifier.sh"
# OG91 (texte fidèle) : ligne à part, comme C16.
grep -q "scripts/essais/og91-texte-fidele-navigateur.mjs" scripts/verifier.sh || ko "og91-texte-fidele-navigateur absent de verifier.sh"
# OH29 (import à images, glisser d'une page dense) : ligne à part, comme C16.
grep -q "scripts/essais/oh29-fluidite-navigateur.mjs" scripts/verifier.sh || ko "oh29-fluidite-navigateur absent de verifier.sh"
# C11a : ligne à part, comme C16.
grep -q "scripts/essais/c11a-annotation-navigateur.mjs" scripts/verifier.sh || ko "c11a-annotation-navigateur absent de verifier.sh"
# C11b : ligne à part, comme C11a.
grep -q "scripts/essais/c11b-capture-navigateur.mjs" scripts/verifier.sh || ko "c11b-capture-navigateur absent de verifier.sh"
# design L1 : ligne à part, comme C11b ; le test des mesures de netteté hors du bloc --e2e.
grep -q "scripts/essais/design-l1-navigateur.mjs" scripts/verifier.sh || ko "design-l1-navigateur absent de verifier.sh"
grep -q "node --test scripts/tests/nettete.test.mjs" scripts/verifier.sh || ko "nettete.test.mjs absent de verifier.sh"
# OH69 (D26, DA4) : test du module SSIM partagé, hors du bloc --e2e comme celui de la netteté.
grep -q "node --test scripts/tests/ssim.test.mjs" scripts/verifier.sh || ko "ssim.test.mjs absent de verifier.sh"
# Tout `node --test` (avis, nettete, ssim, vitest-cli-externe…) reste hors du bloc --e2e (aucun navigateur).
awk '/node --test/ && in_e2e {print "dans le bloc e2e : " $0; bad=1} /if \[ "\$E2E" = 1 \]/ {in_e2e=1} /^fi/ {in_e2e=0} END {exit bad}' "${VERIFIER:-scripts/verifier.sh}" >&2 || ko "un node --test est lancé dans le bloc --e2e"
# design L4 : ligne à part, comme design L1.
grep -q "scripts/essais/design-l4-navigateur.mjs" scripts/verifier.sh || ko "design-l4-navigateur absent de verifier.sh"
# design L3 : ligne à part, comme design L4.
grep -q "scripts/essais/design-l3-navigateur.mjs" scripts/verifier.sh || ko "design-l3-navigateur absent de verifier.sh"
grep -q "scripts/essais/personnalisation-1a-navigateur.mjs" scripts/verifier.sh || ko "personnalisation-1a-navigateur absent de verifier.sh"
grep -q "scripts/essais/oi60-barre-pages-navigateur.mjs" scripts/verifier.sh || ko "oi60-barre-pages-navigateur absent de verifier.sh"
grep -q "scripts/essais/oi96-poignee-pages-navigateur.mjs" scripts/verifier.sh || ko "oi96-poignee-pages-navigateur absent de verifier.sh"
grep -q "scripts/essais/personnalisation-3-tableau-navigateur.mjs" scripts/verifier.sh || ko "personnalisation-3-tableau-navigateur absent de verifier.sh"
grep -q "scripts/essais/personnalisation-3-suite-navigateur.mjs" scripts/verifier.sh || ko "personnalisation-3-suite-navigateur absent de verifier.sh"
grep -q "scripts/essais/oj1-tableau-navigateur.mjs" scripts/verifier.sh || ko "oj1-tableau-navigateur absent de verifier.sh"
# OG24 (page portrait en pleine largeur, ascenseur) : ligne à part, comme personnalisation 1a.
grep -q "scripts/essais/portrait-pleine-largeur-navigateur.mjs" scripts/verifier.sh || ko "portrait-pleine-largeur-navigateur absent de verifier.sh"
# design L2 : ligne à part, comme design L3.
grep -q "scripts/essais/design-l2-navigateur.mjs" scripts/verifier.sh || ko "design-l2-navigateur absent de verifier.sh"
# personnalisation 1b : ligne à part, comme design L2.
grep -q "scripts/essais/fonds-navigateur.mjs" scripts/verifier.sh || ko "fonds-navigateur absent de verifier.sh"
# OG19 (restes des chapitres 1a et 1b) : ligne à part, comme personnalisation 1b.
grep -q "scripts/essais/restes-personnalisation-1-navigateur.mjs" scripts/verifier.sh || ko "restes-personnalisation-1-navigateur absent de verifier.sh"
# OG20 gomme sur trait épais : ligne à part, comme personnalisation 1b.
grep -q "scripts/essais/gomme-trait-epais-navigateur.mjs" scripts/verifier.sh || ko "gomme-trait-epais-navigateur absent de verifier.sh"
# OG39 panneau Réglages au design des îlots : ligne à part, comme OG20.
grep -q "scripts/essais/reglages-design-navigateur.mjs" scripts/verifier.sh || ko "reglages-design-navigateur absent de verifier.sh"
# OG90 (imports, lot 5) : ligne à part, comme les réglages de design.
grep -q "scripts/essais/imports-lot5-navigateur.mjs" scripts/verifier.sh || ko "imports-lot5-navigateur absent de verifier.sh"
# OG23 personnalisation-2-retours : ligne à part, comme OG20.
grep -q "scripts/essais/personnalisation-2-retours-navigateur.mjs" scripts/verifier.sh || ko "personnalisation-2-retours-navigateur absent de verifier.sh"
# OG25 gomme automatique à la paume : ligne à part, comme OG20.
grep -q "scripts/essais/gomme-paume-navigateur.mjs" scripts/verifier.sh || ko "gomme-paume-navigateur absent de verifier.sh"
grep -q "scripts/essais/oj85-gomme-navigateur.mjs" scripts/verifier.sh || ko "oj85-gomme-navigateur absent de verifier.sh"
# OG41 gomme unique (objets entiers, tableau épargné) : ligne à part, comme OG25.
grep -q "scripts/essais/gomme-objets-navigateur.mjs" scripts/verifier.sh || ko "gomme-objets-navigateur absent de verifier.sh"
grep -q "scripts/essais/gomme-h18-navigateur.mjs" scripts/verifier.sh || ko "gomme-h18-navigateur absent de verifier.sh"
grep -q "scripts/essais/barre-objet-navigateur.mjs" scripts/verifier.sh || ko "barre-objet-navigateur absent de verifier.sh"
# OG27 (restes d'OG19, d'OG14 et d'OG24) : ligne à part, comme la gomme.
grep -q "scripts/essais/restes-og19-og14-og24-navigateur.mjs" scripts/verifier.sh || ko "restes-og19-og14-og24-navigateur absent de verifier.sh"
grep -q "scripts/essais/restes-og27-navigateur.mjs" scripts/verifier.sh || ko "restes-og27-navigateur absent de verifier.sh"
# OG34 (restes d'OG23 : panneau d'image, sections Média et Objet 3D) : ligne à part.
grep -q "scripts/essais/restes-og23-navigateur.mjs" scripts/verifier.sh || ko "restes-og23-navigateur absent de verifier.sh"
# OG87 (clic fantôme au doigt sur le panneau d'options) : ligne à part, comme OG34.
grep -q "scripts/essais/clic-fantome-navigateur.mjs" scripts/verifier.sh || ko "clic-fantome-navigateur absent de verifier.sh"
# OG71 (T11) : essai du Tracé sur grille, ligne à part, après celui du Créateur.
grep -q "scripts/essais/grille-trace-navigateur.mjs" scripts/verifier.sh || ko "grille-trace-navigateur absent de verifier.sh"
# OG73 (T8) : essai des outils de la grille en classe, ligne à part, après celui du Tracé.
grep -q "scripts/essais/grille-classe-navigateur.mjs" scripts/verifier.sh || ko "grille-classe-navigateur absent de verifier.sh"
if grep -E 'essais/.*-navigateur\.mjs.*--captures?' scripts/verifier.sh >/dev/null; then ko "--e2e ne doit passer aucune option de capture"; fi
# Les essais ne sont lancés que dans le bloc --e2e.
awk '/essais\/.*-navigateur\.mjs/ && !in_e2e {print "hors bloc e2e : " $0; bad=1} /if \[ "\$E2E" = 1 \]/ {in_e2e=1} /^fi/ {in_e2e=0} END {exit bad}' scripts/verifier.sh >&2 || ko "un essai navigateur est lancé hors du bloc --e2e"
# CLI : essai de bout en bout joué par verifier.sh, hors du bloc --e2e (aucun navigateur, D14).
grep -q "scripts/essais/cli-essai.mjs" scripts/verifier.sh || ko "cli-essai absent de verifier.sh"
grep -q "pnpm --filter @roomboard/cli build" scripts/verifier.sh || ko "build de la CLI absent de verifier.sh"
grep -q "scripts/essais/outils-excalidraw-2b-navigateur.mjs" scripts/verifier.sh || ko "outils-excalidraw-2b-navigateur absent de verifier.sh"
# L'essai CLI ne doit pas être dans le bloc --e2e (aucun navigateur, D14). VERIFIER : fichier à contrôler (essai de la garde).
awk '/essais\/cli-essai\.mjs/ && in_e2e {print "dans le bloc e2e : " $0; bad=1} /if \[ "\$E2E" = 1 \]/ {in_e2e=1} /^fi/ {in_e2e=0} END {exit bad}' "${VERIFIER:-scripts/verifier.sh}" >&2 || ko "cli-essai est lancé dans le bloc --e2e"
# cli-partage (D10) : 3 workers vitest par processus sauf valeur donnée ; « :- » traite aussi la chaîne vide.
grep -qF 'VITEST_MAX_WORKERS="${VITEST_MAX_WORKERS:-3}" pnpm -r test' scripts/verifier.sh || ko "VITEST_MAX_WORKERS=3 par défaut absent de verifier.sh"
# OG72 (G6 à G10) : ligne à part, à la suite de l'essai du lot 1 de la grille.
grep -q "scripts/essais/grille-ecole-navigateur.mjs" scripts/verifier.sh || ko "grille-ecole-navigateur absent de verifier.sh"
# OH62 : grille à l'échelle de chaque page, à la suite de l'essai d'OG72.
grep -q "scripts/essais/grille-par-page-navigateur.mjs" scripts/verifier.sh || ko "grille-par-page-navigateur absent de verifier.sh"
# OH45 (instruments) : ligne à part, comme OH12.
grep -q "scripts/essais/instruments-navigateur.mjs" scripts/verifier.sh || ko "instruments-navigateur absent de verifier.sh"
# OH46 M4 (outil Formule) : ligne à part, comme OH45.
grep -q "scripts/essais/formule-navigateur.mjs" scripts/verifier.sh || ko "formule-navigateur absent de verifier.sh"
# OK80 (menu Édition dans l'éditeur de formule) : deux lignes, Chromium puis WebKit.
grep -qx "  essai scripts/essais/formule-menu-annuler.mjs" scripts/verifier.sh || ko "formule-menu-annuler (Chromium) absent de verifier.sh"
grep -q "scripts/essais/formule-menu-annuler.mjs --navigateur webkit" scripts/verifier.sh || ko "formule-menu-annuler (WebKit) absent de verifier.sh"
# OH46 (écrire les maths) : ligne à part, à la suite de l'essai des instruments.
grep -q "scripts/essais/ecrire-les-maths-navigateur.mjs" scripts/verifier.sh || ko "ecrire-les-maths-navigateur absent de verifier.sh"
# OH47 (géométrie) : ligne à part, à la suite de l'essai d'OH46.
grep -q "scripts/essais/geometrie-navigateur.mjs" scripts/verifier.sh || ko "geometrie-navigateur absent de verifier.sh"
grep -q "scripts/essais/oi68-cadres-navigateur.mjs" scripts/verifier.sh || ko "oi68-cadres-navigateur absent de verifier.sh"
# OH48 (nombres) : ligne à part, à la suite de l'essai d'OH47.
grep -q "scripts/essais/nombres-navigateur.mjs" scripts/verifier.sh || ko "nombres-navigateur absent de verifier.sh"
# OH49 (solides) : ligne à part, à la suite de l'essai d'OH48.
grep -q "scripts/essais/solides-navigateur.mjs" scripts/verifier.sh || ko "solides-navigateur absent de verifier.sh"
# OH15 (le hasard) : ligne à part en fin du bloc --e2e, comme OH12 et OH45.
grep -q "scripts/essais/oh15-le-hasard-navigateur.mjs" scripts/verifier.sh || ko "oh15-le-hasard-navigateur absent de verifier.sh"
grep -q "scripts/essais/oh16-ecrire-plus-vite-navigateur.mjs" scripts/verifier.sh || ko "oh16-ecrire-plus-vite-navigateur absent de verifier.sh"
# OH17 (Photo d'une zone) : ligne à part en fin du bloc --e2e, comme OH16.
grep -q "scripts/essais/oh17-photo-navigateur.mjs" scripts/verifier.sh || ko "oh17-photo-navigateur absent de verifier.sh"
# OJ61 (Enregistrer le tableau en vidéo) : ligne à part en fin du bloc --e2e, comme OH17.
grep -q "scripts/essais/oj61-enregistrer-navigateur.mjs" scripts/verifier.sh || ko "oj61-enregistrer-navigateur absent de verifier.sh"
# OH14 (le temps) : ligne à part, comme OH12 et OH45.
grep -q "scripts/essais/oh14-le-temps-navigateur.mjs" scripts/verifier.sh || ko "oh14-le-temps-navigateur absent de verifier.sh"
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
