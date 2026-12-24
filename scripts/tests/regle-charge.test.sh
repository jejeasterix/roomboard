#!/usr/bin/env bash
# Test de la règle de charge (OG87, OG98, OG48, scripts/regle-charge.sh) sur des verrous et une charge simulée en dossier
# temporaire : verrou libre, verrou pris puis libéré, verrou hérité de l'appelant (ni blocage, ni second verrou), 3e verrou
# sous une charge de 10, 4e verrou sous une charge de 12 (OH23), file d'attente par ordre d'arrivée (OH33), verrou rendu
# après l'étape Rust (OH33), charge haute puis basse, CARGO_BUILD_JOBS et nice 19, cache sccache branché seulement s'il
# répond (OG48, faux sccache). Aucun vrai verrou de la VM n'est touché,
# ni la vraie file (ROOMBOARD_FILE pointe dans le dossier temporaire).
set -u # pas de pipefail : `echo "$out" | grep -q` y rendrait 141 (SIGPIPE) quand grep sort au premier succès, sous charge
cd "$(dirname "$0")/../.."
fail=0
ko() { echo "ECHEC : $1" >&2; fail=1; }
[ "$(uname -s)" = Linux ] && command -v flock >/dev/null || { echo "regle-charge.test.sh : hors Linux ou flock absent, essai sauté (macOS)"; exit 0; }

T=$(mktemp -d)
pids=()
trap 'for p in "${pids[@]}"; do kill "$p" 2>/dev/null; done; wait 2>/dev/null; rm -rf "$T"' EXIT
unset ROOMBOARD_HORS_VM ROOMBOARD_VERROU_TENU CARGO_BUILD_JOBS RUSTC_WRAPPER SCCACHE_SERVER_PORT SCCACHE_DIR SCCACHE_CACHE_SIZE SCCACHE_IDLE_TIMEOUT # verifier.sh les exporte avant cet essai ; ROOMBOARD_HORS_VM (ci.yml, OJ15) : les essais 1 à 11 jouent la règle de la VM
export ROOMBOARD_SANS_SCCACHE=1 # OG48 : les essais ci-dessous n'allument jamais le vrai sccache ; l'essai 10 le rallume avec un faux
export ROOMBOARD_VERROUS="$T/a.lock $T/b.lock" ROOMBOARD_VERROU_3="$T/c.lock" ROOMBOARD_VERROU_4="" ROOMBOARD_CHARGE_FICHIER="$T/loadavg" ROOMBOARD_ATTENTE_S=1
export ROOMBOARD_FILE="$T/file" ROOMBOARD_FILE_SONDE_S=0.2 ROOMBOARD_FILE_TRANCHE_S=1
echo "0.50 1.00 1.50 1/100 1" > "$T/loadavg"
regle() { timeout 20 bash scripts/regle-charge.sh "$@" 2>&1; }
libre() { flock -n "$1" true; }
# Porteur de fond : le processus tué tient lui-même le verrou (fd 8), sans hériter du vrai verrou de verifier.sh (fd 9).
tenir() { ( exec 8>>"$1"; flock 8; exec sleep "$2" ) 9>&- & pids+=($!); porteur=$!; }
tenu_par() { # attend que le verrou $1 soit pris par un processus de fond
  for _ in $(seq 50); do libre "$1" || return 0; sleep 0.1; done; return 1
}

# 1. Verrou libre : le premier est pris, tenu pendant la commande, rendu après.
out=$(regle bash -c "flock -n $T/a.lock true && echo A_LIBRE; flock -n $T/b.lock true && echo B_LIBRE; echo \"TENU=\$ROOMBOARD_VERROU_TENU\"")
echo "$out" | grep -q "verrou pris ($T/a.lock)" || ko "verrou libre : a.lock non pris ($out)"
echo "$out" | grep -q A_LIBRE && ko "verrou libre : a.lock libre pendant la commande"
echo "$out" | grep -q B_LIBRE || ko "verrou libre : b.lock pris en plus"
echo "$out" | grep -q "TENU=$T/a.lock" || ko "verrou libre : ROOMBOARD_VERROU_TENU non exporté"
libre "$T/a.lock" || ko "verrou libre : a.lock encore tenu après la fin"

# 2. Premier verrou pris : le second est pris.
tenir "$T/a.lock" 30; porteur_a=$porteur
tenu_par "$T/a.lock" || ko "fond : a.lock non pris"
out=$(regle true)
echo "$out" | grep -q "verrou pris ($T/b.lock)" || ko "a.lock pris : b.lock non pris ($out)"

# 3. Les deux pris, charge 12 (≥ 10, sous 16), puis l'un libéré : attente annoncée, le 3 laissé, puis verrou pris.
echo "0.50 12.00 1.50 1/100 1" > "$T/loadavg"
tenir "$T/b.lock" 3
tenu_par "$T/b.lock" || ko "fond : b.lock non pris"
out=$(regle true)
echo "$out" | grep -q "verrous pris (.*), attente de " || ko "deux pris : attente non annoncée ($out)"
echo "$out" | grep -q "verrou pris ($T/b.lock)" || ko "deux pris : b.lock non pris après sa libération ($out)"
echo "$out" | grep -q "c.lock" && ko "deux pris, charge 12 : le 3e verrou a été pris ou attendu ($out)"

# 3 bis (OG98). Les deux pris, charge 5 : le 3e verrou est pris tout de suite, sans attente.
echo "0.50 5.00 1.50 1/100 1" > "$T/loadavg"
tenir "$T/b.lock" 30; porteur_b=$porteur
tenu_par "$T/b.lock" || ko "fond : b.lock non pris"
out=$(regle bash -c "flock -n $T/c.lock true && echo C_LIBRE; echo \"TENU=\$ROOMBOARD_VERROU_TENU\"")
echo "$out" | grep -q "verrou pris ($T/c.lock)" || ko "deux pris, charge 5 : c.lock non pris ($out)"
echo "$out" | grep -q "attente de" && ko "deux pris, charge 5 : attente au lieu du 3e verrou ($out)"
echo "$out" | grep -q C_LIBRE && ko "deux pris, charge 5 : c.lock libre pendant la commande"
echo "$out" | grep -q "TENU=$T/c.lock" || ko "deux pris, charge 5 : ROOMBOARD_VERROU_TENU ≠ c.lock ($out)"
libre "$T/c.lock" || ko "deux pris, charge 5 : c.lock encore tenu après la fin"

# 3 ter (OG98). Les trois pris, charge 5 : attente sur le 3 ; la charge passe à 12 avant qu'il s'ouvre : il est rendu.
#    Le tour d'attente passe par a, b puis c (5 s chacun) : c est lâché dès que l'attente sur lui est annoncée ; 5 s
#    laissent la marge à un essai en nice 19 sur une VM chargée.
kill "$porteur_a" 2>/dev/null; wait "$porteur_a" 2>/dev/null
tenir "$T/a.lock" 60; porteur_a=$porteur
tenu_par "$T/a.lock" || ko "fond : a.lock non pris"
lacher=$T/lacher
( exec 8>>"$T/c.lock"; flock 8; while [ ! -e "$lacher" ]; do sleep 0.2; done ) 9>&- & pids+=($!)
tenu_par "$T/c.lock" || ko "fond : c.lock non pris"
ROOMBOARD_ATTENTE_S=5 ROOMBOARD_FILE_TRANCHE_S=5 timeout 60 bash scripts/regle-charge.sh true > "$T/sortie" 2>&1 9>&- & pids+=($!); attendeur=$!
for _ in $(seq 300); do grep -q "attente de $T/c.lock" "$T/sortie" && break; sleep 0.1; done
grep -q "attente de $T/c.lock" "$T/sortie" || ko "trois pris, charge 5 : pas d'attente sur c.lock ($(cat "$T/sortie"))"
echo "0.50 12.00 1.50 1/100 1" > "$T/loadavg"
touch "$lacher"
for _ in $(seq 100); do grep -q "ouvert, mais charge" "$T/sortie" && break; sleep 0.1; done
grep -q "$T/c.lock ouvert, mais charge sur 5 min ≥ 10, rendu" "$T/sortie" || ko "charge remontée : c.lock non rendu ($(cat "$T/sortie"))"
grep -q "verrou pris ($T/c.lock)" "$T/sortie" && ko "charge remontée : entré par c.lock"
libre "$T/c.lock" || ko "charge remontée : c.lock encore tenu" # avant l'arrêt de l'attendeur, qui rendrait tout
kill "$attendeur" 2>/dev/null; wait "$attendeur" 2>/dev/null

# 3 quater (OG98). Verrou 3 hérité, a et b pris : ni blocage, ni second verrou.
debut=$SECONDS
out=$(timeout 20 flock -n "$T/c.lock" bash scripts/regle-charge.sh bash -c 'echo "TENU=$ROOMBOARD_VERROU_TENU"' 2>&1); rc=$?
[ "$rc" -eq 0 ] || ko "3 hérité : code $rc ($out)"
echo "$out" | grep -q "verrou hérité de l'appelant, gardé ($T/c.lock)" || ko "3 hérité : non reconnu ($out)"
echo "$out" | grep -q "verrous pris" && ko "3 hérité : attente d'un autre verrou"
[ $((SECONDS - debut)) -lt 10 ] || ko "3 hérité : $((SECONDS - debut)) s, le script a attendu"
kill "$porteur_b" 2>/dev/null; wait "$porteur_b" 2>/dev/null
echo "0.50 1.00 1.50 1/100 1" > "$T/loadavg"

# 4. Verrou hérité (`flock -n a.lock bash …`), b.lock pris ailleurs : ni blocage sur a, ni attente de b.
tenir "$T/b.lock" 30; porteur_b=$porteur
tenu_par "$T/b.lock" || ko "fond : b.lock non pris"
kill "$porteur_a" 2>/dev/null; wait "$porteur_a" 2>/dev/null
debut=$SECONDS
out=$(timeout 20 flock -n "$T/a.lock" bash scripts/regle-charge.sh bash -c 'echo "TENU=$ROOMBOARD_VERROU_TENU"' 2>&1); rc=$?
[ "$rc" -eq 0 ] || ko "hérité : code $rc ($out)"
echo "$out" | grep -q "verrou hérité de l'appelant, gardé ($T/a.lock)" || ko "hérité : non reconnu ($out)"
echo "$out" | grep -q "verrous pris" && ko "hérité : attente d'un second verrou"
[ $((SECONDS - debut)) -lt 10 ] || ko "hérité : $((SECONDS - debut)) s, le script a attendu"
# Hérité à travers un shell intermédiaire, b.lock libre : il n'est pas pris non plus.
kill "$porteur_b" 2>/dev/null; wait "$porteur_b" 2>/dev/null
out=$(timeout 20 flock -n "$T/a.lock" bash -c "bash scripts/regle-charge.sh bash -c 'flock -n $T/b.lock true && echo B_LIBRE'" 2>&1)
echo "$out" | grep -q "verrou hérité" || ko "hérité par un shell : non reconnu ($out)"
echo "$out" | grep -q B_LIBRE || ko "hérité : un second verrou (b.lock) a été pris"
# `flock -o` : seul le processus flock (un ancêtre) garde le descripteur ; il est reconnu aussi.
out=$(timeout 20 flock -o -n "$T/a.lock" bash scripts/regle-charge.sh true 2>&1)
echo "$out" | grep -q "verrou hérité de l'appelant" || ko "hérité par flock -o : non reconnu ($out)"
# Appel imbriqué : la variable exportée suffit, sans relire les descripteurs.
out=$(ROOMBOARD_VERROU_TENU=x regle true)
echo "$out" | grep -q "verrou déjà tenu (x)" || ko "ROOMBOARD_VERROU_TENU ignoré ($out)"

# 4 bis (OH23). Quatrième verrou : a, b et c pris, il est pris sous une charge de 12 (e1 à e3 tenus : e3 ne compte que sous 10) ; au-dessus, il est laissé.
#    Verrous propres à cette section (e1 à e4), pour ne dépendre d'aucun état laissé plus haut.
porteurs_e=()
for e in e1 e2 e3; do tenir "$T/$e.lock" 60; porteurs_e+=("$porteur"); tenu_par "$T/$e.lock" || ko "fond : $e.lock non pris"; done
quatre() { env ROOMBOARD_VERROUS="$T/e1.lock $T/e2.lock" ROOMBOARD_VERROU_3="$T/e3.lock" ROOMBOARD_VERROU_4="$T/e4.lock" "$@"; }
echo "0.50 11.00 1.50 1/100 1" > "$T/loadavg"
out=$(quatre timeout 20 bash scripts/regle-charge.sh bash -c "flock -n $T/e4.lock true && echo E4_LIBRE; echo \"TENU=\$ROOMBOARD_VERROU_TENU\"" 2>&1)
echo "$out" | grep -q "verrou pris ($T/e4.lock)" || ko "trois pris, charge 11 : e4.lock non pris ($out)"
echo "$out" | grep -q "attente de" && ko "trois pris, charge 11 : attente au lieu du 4e verrou ($out)"
echo "$out" | grep -q E4_LIBRE && ko "trois pris, charge 11 : e4.lock libre pendant la commande"
echo "$out" | grep -q "TENU=$T/e4.lock" || ko "trois pris, charge 11 : ROOMBOARD_VERROU_TENU ≠ e4.lock ($out)"
libre "$T/e4.lock" || ko "trois pris, charge 11 : e4.lock encore tenu après la fin"
echo "0.50 13.00 1.50 1/100 1" > "$T/loadavg"
out=$(quatre timeout 3 bash scripts/regle-charge.sh true 2>&1) # attend sans fin : coupé à 3 s
echo "$out" | grep -q "verrous pris (.*), attente de " || ko "trois pris, charge 13 : attente non annoncée ($out)"
echo "$out" | grep -q "e4.lock" && ko "trois pris, charge 13 : le 4e verrou a été pris ou attendu ($out)"
# Les trois pris sauf le 4, charge 5 : le 4 est pris (les réserves 3 et 4 sont ouvertes).
echo "0.50 5.00 1.50 1/100 1" > "$T/loadavg"
out=$(quatre timeout 20 bash scripts/regle-charge.sh true 2>&1)
echo "$out" | grep -q "verrou pris ($T/e4.lock)" || ko "trois pris, charge 5 : e4.lock non pris ($out)"
# Attente sur le 4 (1, 2 et 4 pris, charge 11), puis la charge passe à 13 avant qu'il s'ouvre : il est rendu.
echo "0.50 11.00 1.50 1/100 1" > "$T/loadavg"
lacher4=$T/lacher4
( exec 8>>"$T/e4.lock"; flock 8; while [ ! -e "$lacher4" ]; do sleep 0.2; done ) 9>&- & pids+=($!)
tenu_par "$T/e4.lock" || ko "fond : e4.lock non pris"
# Commande externe directe (pas la fonction `quatre`) : `$!` est alors `timeout` lui-même, et `kill` atteint tout son groupe
# (le script et son `flock -w`). Lancée par la fonction, `$!` serait un sous-shell : `kill` laissait le reste orphelin.
ROOMBOARD_ATTENTE_S=5 ROOMBOARD_FILE_TRANCHE_S=5 env ROOMBOARD_VERROUS="$T/e1.lock $T/e2.lock" ROOMBOARD_VERROU_3="$T/e3.lock" ROOMBOARD_VERROU_4="$T/e4.lock" \
  timeout 60 bash scripts/regle-charge.sh true "attendeur4-$$" > "$T/sortie4" 2>&1 9>&- & pids+=($!); attendeur4=$!
for _ in $(seq 300); do grep -q "attente de $T/e4.lock" "$T/sortie4" && break; sleep 0.1; done
grep -q "attente de $T/e4.lock" "$T/sortie4" || ko "charge 11 : pas d'attente sur e4.lock ($(cat "$T/sortie4"))"
echo "0.50 13.00 1.50 1/100 1" > "$T/loadavg"
touch "$lacher4"
for _ in $(seq 100); do grep -q "ouvert, mais charge" "$T/sortie4" && break; sleep 0.1; done
grep -q "$T/e4.lock ouvert, mais charge sur 5 min ≥ 12, rendu" "$T/sortie4" || ko "charge remontée : e4.lock non rendu ($(cat "$T/sortie4"))"
grep -q "verrou pris ($T/e4.lock)" "$T/sortie4" && ko "charge remontée : entré par e4.lock"
libre "$T/e4.lock" || ko "charge remontée : e4.lock encore tenu"
kill "$attendeur4" 2>/dev/null; wait "$attendeur4" 2>/dev/null
# L'attente arrêtée ne survit pas à `kill` : orpheline, elle reprendrait e4.lock dès la charge redescendue, au hasard du
# tour, et le cas « 4 hérité » ci-dessous trouverait e4.lock pris (sortie vide).
pgrep -f "^(timeout 60 )?bash scripts/regle-charge.sh true attendeur4-$$\$" >/dev/null && ko "charge remontée : l'attente arrêtée a survécu ($(pgrep -fa "^(timeout 60 )?bash scripts/regle-charge.sh true attendeur4-$$\$"))"
echo "0.50 5.00 1.50 1/100 1" > "$T/loadavg"
out=$(quatre timeout 20 flock -n "$T/e4.lock" bash scripts/regle-charge.sh bash -c 'echo "TENU=$ROOMBOARD_VERROU_TENU"' 2>&1)
echo "$out" | grep -q "verrou hérité de l'appelant, gardé ($T/e4.lock)" || ko "4 hérité : non reconnu ($out)"
for p in "${porteurs_e[@]}"; do kill "$p" 2>/dev/null; wait "$p" 2>/dev/null; done
echo "0.50 1.00 1.50 1/100 1" > "$T/loadavg"
# Réglages par défaut : un 4e verrou, ouvert sous une charge de 12.
grep -q 'roomboard-build-4.lock' scripts/regle-charge.sh || ko "regle-charge.sh : pas de verrou 4 par défaut"
grep -q 'ROOMBOARD_CHARGE_MAX_4:=12' scripts/regle-charge.sh || ko "regle-charge.sh : seuil du verrou 4 ≠ 12"

# 5 bis (OH38, OH57). La charge s'attend AVANT de prendre le verrou : une passe qui attend la charge ne tient aucun verrou
#    ni billet de file. Deux départs simultanés sous charge 20, un seul verrou (g1) : g1 reste libre pendant l'attente ; la
#    charge baissée, les deux passes passent l'une après l'autre ; « verrou pris » vient APRÈS « charge sur 5 min … < 16 ».
g1() { ROOMBOARD_VERROUS="$T/g1.lock" ROOMBOARD_VERROU_3="" ROOMBOARD_VERROU_4="" "$@"; }
horodate() { while IFS= read -r l; do printf '%s %s\n' "$(date +%s.%N)" "$l"; done; }
echo "1.00 20.00 18.00 1/100 1" > "$T/loadavg"
rm -rf "$T/file"
for tag in X Y; do
  ( g1 timeout 60 bash scripts/regle-charge.sh bash -c "echo $tag >> $T/ordre-g; sleep 0.5" 2>&1 | horodate > "$T/sortie-g$tag" ) 9>&- & pids+=($!)
done
: > "$T/ordre-g"
for _ in $(seq 100); do grep -q "≥ 16" "$T/sortie-gX" 2>/dev/null && grep -q "≥ 16" "$T/sortie-gY" 2>/dev/null && break; sleep 0.1; done
grep -q "≥ 16" "$T/sortie-gX" && grep -q "≥ 16" "$T/sortie-gY" || ko "charge haute, deux départs : attente non annoncée ($(cat "$T/sortie-gX" "$T/sortie-gY" 2>/dev/null))"
libre "$T/g1.lock" || ko "charge haute : g1.lock tenu pendant l'attente de la charge (verrou pris avant la charge)"
[ -z "$(ls -A "$T/file" 2>/dev/null)" ] || ko "charge haute : billet de file posé pendant l'attente de la charge ($(ls -A "$T/file" | tr '\n' ' '))"
echo "1.00 3.00 18.00 1/100 1" > "$T/loadavg"
for _ in $(seq 200); do [ "$(wc -l < "$T/ordre-g")" -ge 2 ] && break; sleep 0.1; done
[ "$(wc -l < "$T/ordre-g")" -eq 2 ] || ko "charge baissée : les deux passes n'ont pas toutes deux joué ($(cat "$T/ordre-g"))"
wait 2>/dev/null
for tag in X Y; do
  tc=$(grep "< 16" "$T/sortie-g$tag" | head -1 | cut -d' ' -f1)
  tv=$(grep "verrou pris" "$T/sortie-g$tag" | head -1 | cut -d' ' -f1)
  { [ -n "$tc" ] && [ -n "$tv" ] && awk -v c="$tc" -v v="$tv" 'BEGIN {exit !(c <= v)}'; } || ko "passe $tag : verrou pris avant la charge basse (charge $tc, verrou $tv)"
done

# 5 ter (OH38). Charge basse à l'arrivée, verrou g1 tenu par un autre : la passe attend en file ; la charge remonte à 20 ;
#    le verrou s'ouvre, la passe le prend, voit la charge et le rend aussitôt (g1 libre, aucun billet pendant l'attente), puis
#    le reprend quand elle baisse, avec le billet de son premier passage (même heure : elle garde son rang dans la file).
echo "1.00 3.00 18.00 1/100 1" > "$T/loadavg"
rm -rf "$T/file"
tenir "$T/g1.lock" 60; porteur_g=$porteur
tenu_par "$T/g1.lock" || ko "fond : g1.lock non pris"
( g1 timeout 60 bash scripts/regle-charge.sh true > "$T/sortie-g2" 2>&1 ) 9>&- & pids+=($!); passe_g=$!
for _ in $(seq 100); do grep -q "attente de $T/g1.lock" "$T/sortie-g2" 2>/dev/null && break; sleep 0.1; done
grep -q "attente de $T/g1.lock" "$T/sortie-g2" || ko "charge remontée : pas d'attente sur g1.lock ($(cat "$T/sortie-g2"))"
billet_avant=$(ls "$T/file" 2>/dev/null)
[ -n "$billet_avant" ] || ko "charge remontée : aucun billet pendant l'attente du verrou"
echo "1.00 20.00 18.00 1/100 1" > "$T/loadavg"
kill "$porteur_g" 2>/dev/null; wait "$porteur_g" 2>/dev/null
for _ in $(seq 100); do grep -q "charge sur 5 min 20.00 ≥ 16" "$T/sortie-g2" && break; sleep 0.1; done
grep -q "verrou rendu avant d'attendre la charge" "$T/sortie-g2" || ko "charge remontée : verrou non rendu avant l'attente ($(cat "$T/sortie-g2"))"
libre "$T/g1.lock" || ko "charge remontée : g1.lock tenu pendant l'attente de la charge"
[ -z "$(ls -A "$T/file" 2>/dev/null)" ] || ko "charge remontée : billet gardé pendant l'attente de la charge ($(ls -A "$T/file" | tr '\n' ' '))"
# Un autre tient g1 avant que la charge baisse : le billet de la passe reparaît, à l'heure de son premier billet.
tenir "$T/g1.lock" 60; porteur_g=$porteur
tenu_par "$T/g1.lock" || ko "fond : g1.lock non repris"
echo "1.00 3.00 18.00 1/100 1" > "$T/loadavg"
for _ in $(seq 100); do [ -n "$(ls -A "$T/file" 2>/dev/null)" ] && break; sleep 0.1; done
[ "$(ls "$T/file" 2>/dev/null)" = "$billet_avant" ] || ko "charge redescendue : billet ($(ls "$T/file" 2>/dev/null)) ≠ billet du premier passage ($billet_avant) : rang perdu"
kill "$porteur_g" 2>/dev/null; wait "$porteur_g" 2>/dev/null
wait "$passe_g" 2>/dev/null; code_g=$?
[ "$code_g" -eq 0 ] || ko "charge redescendue : la passe a fini avec le code $code_g ($(cat "$T/sortie-g2"))"
[ "$(grep -c "verrou pris ($T/g1.lock)" "$T/sortie-g2")" -eq 2 ] || ko "charge redescendue : g1.lock non repris après le rendu ($(cat "$T/sortie-g2"))"
[ -z "$(ls -A "$T/file" 2>/dev/null)" ] || ko "charge remontée : billets laissés ($(ls -A "$T/file" | tr '\n' ' '))"

# 8 (OH33). File d'attente par ordre d'arrivée. Un seul verrou (f1) : trois passes arrivées dans l'ordre A, B, C le prennent dans cet ordre.
f=$T/file
rm -rf "$f" # les passes coupées par `timeout` plus haut ont laissé leur billet : la file repart vide
f1() { ROOMBOARD_VERROUS="$T/f1.lock" ROOMBOARD_VERROU_3="" ROOMBOARD_VERROU_4="" "$@"; }
demarrage() { awk '{sub(/^.*\) /, ""); print $20}' "/proc/$1/stat"; }
tenir "$T/f1.lock" 60; porteur_f=$porteur
tenu_par "$T/f1.lock" || ko "fond : f1.lock non pris"
: > "$T/ordre"
idx=0
for tag in A B C; do
  idx=$((idx + 1))
  ( f1 timeout 60 bash scripts/regle-charge.sh bash -c "echo $tag >> $T/ordre; sleep 0.5" > "$T/sortie-$tag" 2>&1 ) 9>&- & pids+=($!)
  for _ in $(seq 100); do [ "$(ls "$f" 2>/dev/null | wc -l)" -ge "$idx" ] && break; sleep 0.1; done
done
[ "$(ls "$f" 2>/dev/null | wc -l)" -eq 3 ] || ko "file : trois billets attendus pendant l'attente ($(ls "$f" 2>/dev/null | tr '\n' ' '))"
kill "$porteur_f" 2>/dev/null; wait "$porteur_f" 2>/dev/null
for _ in $(seq 300); do [ "$(wc -l < "$T/ordre")" -ge 3 ] && break; sleep 0.1; done
[ "$(tr '\n' ' ' < "$T/ordre")" = "A B C " ] || ko "file : ordre de passage ≠ A B C ($(tr '\n' ' ' < "$T/ordre"))"
grep -q "passes avant la mienne" "$T/sortie-C" || ko "file : C n'annonce pas qu'il attend des passes avant lui ($(cat "$T/sortie-C"))"
wait 2>/dev/null
[ -z "$(ls -A "$f")" ] || ko "file : billets laissés après les trois passes ($(ls -A "$f" | tr '\n' ' '))"

# 8 bis. Billet d'un pid mort : ignoré, puis retiré. Billet d'un pid vivant mais d'une autre époque (pid réutilisé) : idem.
( : ) & mort=$!; wait "$mort"
printf '123\n' > "$f/0000000000000001-$mort"
sleep 60 & reutilise=$!; pids+=($reutilise)
printf '1\n' > "$f/0000000000000002-$reutilise"
out=$(f1 regle true)
echo "$out" | grep -q "verrou pris ($T/f1.lock)" || ko "billets morts : f1.lock non pris ($out)"
echo "$out" | grep -q "passes avant" && ko "billets morts : la passe a attendu derrière un mort ($out)"
[ -z "$(ls -A "$f")" ] || ko "billets morts : non retirés ($(ls -A "$f" | tr '\n' ' '))"
kill "$reutilise" 2>/dev/null; wait "$reutilise" 2>/dev/null

# 8 ter. Billet vivant arrivé avant : la passe attend derrière lui, puis passe quand il disparaît.
sleep 60 & vivant=$!; pids+=($vivant)
printf '%s\n' "$(demarrage "$vivant")" > "$f/0000000000000003-$vivant"
f1 regle true > "$T/sortie-v" 2>&1 & attendant=$!; pids+=($attendant)
for _ in $(seq 100); do grep -q "passe avant la mienne" "$T/sortie-v" && break; sleep 0.1; done
sleep 1
grep -q "verrou pris" "$T/sortie-v" && ko "billet vivant devant : la passe l'a doublé ($(cat "$T/sortie-v"))"
grep -q "1 passe avant la mienne" "$T/sortie-v" || ko "billet vivant devant : attente non annoncée ($(cat "$T/sortie-v"))"
libre "$T/f1.lock" || ko "billet vivant devant : f1.lock pris ou essayé par la passe qui attend"
kill "$vivant" 2>/dev/null; wait "$vivant" 2>/dev/null
wait "$attendant"
grep -q "verrou pris ($T/f1.lock)" "$T/sortie-v" || ko "billet vivant parti : f1.lock non pris ($(cat "$T/sortie-v"))"
[ -z "$(ls -A "$f")" ] || ko "billet vivant parti : billets laissés ($(ls -A "$f" | tr '\n' ' '))"

# 8 ter bis (OH33, relecture). Billet d'un zombie (mort, non récolté) : ignoré. Locales différentes dans la même seconde : l'ordre tient.
bash -c "sleep 0.1 & echo \$! > $T/zombie; exec sleep 30" & pids+=($!)
for _ in $(seq 50); do [ -s "$T/zombie" ] && break; sleep 0.1; done
zombie=$(cat "$T/zombie"); sleep 0.5
etat=$(awk '{sub(/^.*\) /, ""); print $1}' "/proc/$zombie/stat" 2>/dev/null)
[ "$etat" = Z ] || ko "fond : le processus $zombie n'est pas un zombie ($etat)"
printf '%s\n' "$(demarrage "$zombie")" > "$f/0000000000000004-$zombie"
out=$(f1 regle true)
echo "$out" | grep -q "verrou pris ($T/f1.lock)" || ko "billet de zombie : f1.lock non pris ($out)"
echo "$out" | grep -q "passes\? avant" && ko "billet de zombie : la passe a attendu derrière un zombie ($out)"
rm -f "$f"/*
LC_ALL=fr_FR.UTF-8 bash -c 't=${EPOCHREALTIME:-}; [ "$t" != "${t/,/}" ]' 2>/dev/null && locale_fr=1 || locale_fr=0
if [ "$locale_fr" = 1 ]; then
  tenir "$T/f1.lock" 60; porteur_f=$porteur
  tenu_par "$T/f1.lock" || ko "fond : f1.lock non pris"
  : > "$T/ordre"
  idx=0
  for loc in C fr_FR.UTF-8 C fr_FR.UTF-8; do
    idx=$((idx + 1))
    ( LC_ALL=$loc f1 timeout 60 bash scripts/regle-charge.sh bash -c "echo $loc >> $T/ordre; sleep 0.3" > /dev/null 2>&1 ) 9>&- & pids+=($!)
    for _ in $(seq 100); do [ "$(ls "$f" 2>/dev/null | wc -l)" -ge "$idx" ] && break; sleep 0.1; done
  done
  ls "$f" | grep -q '[^0-9-]' && ko "locales : un billet n'est pas fait de chiffres ($(ls "$f" | tr '\n' ' '))"
  kill "$porteur_f" 2>/dev/null; wait "$porteur_f" 2>/dev/null
  for _ in $(seq 300); do [ "$(wc -l < "$T/ordre")" -ge 4 ] && break; sleep 0.1; done
  [ "$(tr '\n' ' ' < "$T/ordre")" = "C fr_FR.UTF-8 C fr_FR.UTF-8 " ] || ko "locales : ordre de passage ≠ ordre d'arrivée ($(tr '\n' ' ' < "$T/ordre"))"
  wait 2>/dev/null
else
  echo "regle-charge.test.sh : locale fr_FR.UTF-8 absente, essai des locales sauté"
fi

# 8 ter ter (OH33, relecture). Deux verrous pris, la tête de file attend sur le premier : le second se libère, il est pris sans attendre la fin de l'attente (30 s).
g=("$T/g1.lock" "$T/g2.lock")
tenir "${g[0]}" 60; porteur_g1=$porteur; tenu_par "${g[0]}" || ko "fond : g1.lock non pris"
tenir "${g[1]}" 60; porteur_g2=$porteur; tenu_par "${g[1]}" || ko "fond : g2.lock non pris"
ROOMBOARD_VERROUS="${g[*]}" ROOMBOARD_VERROU_3="" ROOMBOARD_VERROU_4="" ROOMBOARD_ATTENTE_S=30 ROOMBOARD_FILE_TRANCHE_S=1 timeout 40 bash scripts/regle-charge.sh true > "$T/sortie-g" 2>&1 9>&- & pids+=($!); tete=$!
for _ in $(seq 100); do grep -q "attente de" "$T/sortie-g" && break; sleep 0.1; done
debut=$SECONDS
kill "$porteur_g2" 2>/dev/null; wait "$porteur_g2" 2>/dev/null
for _ in $(seq 150); do grep -q "verrou pris" "$T/sortie-g" && break; sleep 0.1; done
grep -q "verrou pris ($T/g2.lock)" "$T/sortie-g" || ko "tête de file : g2.lock libéré, non pris ($(cat "$T/sortie-g"))"
[ $((SECONDS - debut)) -lt 12 ] || ko "tête de file : g2.lock resté libre $((SECONDS - debut)) s"
kill "$porteur_g1" 2>/dev/null; wait "$porteur_g1" 2>/dev/null; wait "$tete" 2>/dev/null
rm -f "$f"/*

# 8 quater. Passe seule : mêmes messages qu'avant, aucun billet laissé. ROOMBOARD_FILE vide : aucune file. Verrou 4 vide respecté.
out=$(f1 regle true)
echo "$out" | grep -q "verrou pris ($T/f1.lock)" || ko "passe seule : f1.lock non pris ($out)"
echo "$out" | grep -q "passes\? avant\|attente" && ko "passe seule : attente annoncée ($out)"
[ -z "$(ls -A "$f")" ] || ko "passe seule : billet laissé"
tenir "$T/f1.lock" 30; porteur_f=$porteur
tenu_par "$T/f1.lock" || ko "fond : f1.lock non pris"
out=$(ROOMBOARD_FILE= f1 timeout 3 bash scripts/regle-charge.sh true 2>&1)
echo "$out" | grep -q "attente de $T/f1.lock" || ko "file vide : attente classique absente ($out)"
[ -z "$(ls -A "$f")" ] || ko "file vide : un billet a été posé"
kill "$porteur_f" 2>/dev/null; wait "$porteur_f" 2>/dev/null
# ROOMBOARD_VERROU_4 vide (posé, mais vide) : aucune réserve 4 ; non posé : le verrou par défaut. Verrous par défaut sous un HOME temporaire.
mkdir -p "$T/home/.cache/tmp"
echo "0.50 5.00 1.50 1/100 1" > "$T/loadavg"
tenir_home=()
for k in 1 2 3; do tenir "$T/home/.cache/tmp/roomboard-build-$k.lock" 60; tenir_home+=("$porteur"); tenu_par "$T/home/.cache/tmp/roomboard-build-$k.lock" || ko "fond : verrou $k du HOME de test non pris"; done
out=$(env -u ROOMBOARD_VERROUS -u ROOMBOARD_VERROU_3 HOME="$T/home" ROOMBOARD_VERROU_4= timeout 3 bash scripts/regle-charge.sh true 2>&1)
echo "$out" | grep -q "attente de" || ko "verrou 4 vide : attente non annoncée, essai invalide ($out)"
echo "$out" | grep -q "roomboard-build-4" && ko "verrou 4 vide : le verrou 4 par défaut a été tenté ($out)"
echo "$out" | grep -q "verrou pris" && ko "verrou 4 vide : un verrou a été pris ($out)"
out=$(env -u ROOMBOARD_VERROUS -u ROOMBOARD_VERROU_3 -u ROOMBOARD_VERROU_4 HOME="$T/home" timeout 20 bash scripts/regle-charge.sh true 2>&1)
echo "$out" | grep -q "verrou pris ($T/home/.cache/tmp/roomboard-build-4.lock)" || ko "verrou 4 non posé : le verrou 4 par défaut n'est pas pris ($out)"
for p in "${tenir_home[@]}"; do kill "$p" 2>/dev/null; wait "$p" 2>/dev/null; done
echo "0.50 1.00 1.50 1/100 1" > "$T/loadavg"
rm -f "$f"/* # les passes coupées par `timeout` laissent leur billet : le pid mort le fait ignorer, puis retirer par la passe suivante (8 bis)

# 9 (OH33). Verrou rendu après l'étape Rust : pris par le script, il est libre ensuite ; hérité de l'appelant, il est gardé.
out=$(f1 timeout 20 bash -c "source scripts/regle-charge.sh; regle_de_charge; flock -n $T/f1.lock true && echo LIBRE_AVANT; regle_charge_rendre; flock -n $T/f1.lock true && echo LIBRE_APRES; echo \"TENU=\${ROOMBOARD_VERROU_TENU:-vide}\"" 2>&1)
echo "$out" | grep -q LIBRE_AVANT && ko "rendu : f1.lock libre avant le rendu"
echo "$out" | grep -q LIBRE_APRES || ko "rendu : f1.lock encore tenu après regle_charge_rendre ($out)"
echo "$out" | grep -q "verrou rendu ($T/f1.lock, tenu [0-9]* s)" || ko "rendu : message absent ($out)"
echo "$out" | grep -q "TENU=vide" || ko "rendu : ROOMBOARD_VERROU_TENU encore posé ($out)"
out=$(f1 timeout 20 flock -n "$T/f1.lock" bash -c "source scripts/regle-charge.sh; regle_de_charge; regle_charge_rendre; flock -n $T/f1.lock true && echo LIBRE_APRES" 2>&1)
echo "$out" | grep -q LIBRE_APRES && ko "rendu hérité : le verrou de l'appelant a été rendu ($out)"
echo "$out" | grep -q "verrou de l'appelant, gardé" || ko "rendu hérité : message absent ($out)"
out=$(f1 ROOMBOARD_VERROU_TENU=x timeout 20 bash -c "source scripts/regle-charge.sh; regle_de_charge; regle_charge_rendre; echo \"TENU=\$ROOMBOARD_VERROU_TENU\"" 2>&1)
echo "$out" | grep -q "TENU=x" || ko "rendu : un verrou déjà tenu (variable) a été effacé ($out)"

# 5. Charge haute puis basse : attente annoncée, puis départ quand elle baisse.
echo "1.00 20.00 18.00 1/100 1" > "$T/loadavg"
( sleep 3; echo "1.00 3.00 18.00 1/100 1" > "$T/loadavg" ) 9>&- & pids+=($!)
out=$(regle true)
echo "$out" | grep -q "charge sur 5 min 20.00 ≥ 16" || ko "charge haute : attente non annoncée ($out)"
echo "$out" | grep -q "charge sur 5 min 3.00 < 16" || ko "charge basse : départ non annoncé ($out)"
out=$(ROOMBOARD_CHARGE_MAX=2 timeout 3 bash scripts/regle-charge.sh true 2>&1) # attend sans fin : coupé à 3 s
echo "$out" | grep -q "charge sur 5 min 3.00 ≥ 2" || ko "ROOMBOARD_CHARGE_MAX ignoré ($out)"

# 6. CARGO_BUILD_JOBS : 2 par défaut, valeur donnée gardée ; nice 19 sur Linux (joué par verifier.sh, déjà en nice 19,
#    la mesure ne prouve le renice que lancée seule : la ligne du script est donc aussi exigée).
out=$(regle bash -c 'echo "JOBS=$CARGO_BUILD_JOBS NICE=$(ps -o ni= -p $$ | tr -d " ")"')
echo "$out" | grep -q "JOBS=2 " || ko "CARGO_BUILD_JOBS par défaut ≠ 2 ($out)"
echo "$out" | grep -q "NICE=19" || ko "nice ≠ 19 ($out)"
out=$(CARGO_BUILD_JOBS=3 regle bash -c 'echo "JOBS=$CARGO_BUILD_JOBS"')
echo "$out" | grep -q "JOBS=3" || ko "CARGO_BUILD_JOBS donné écrasé ($out)"

grep -q 'renice -n 19 -p \$\$' scripts/regle-charge.sh || ko "regle-charge.sh ne passe plus en nice 19"

# 7. verifier.sh tient la règle : il la source, aucun -j codé en dur.
grep -q '^source scripts/regle-charge.sh' scripts/verifier.sh || ko "verifier.sh ne source pas regle-charge.sh"
grep -q '^\(muet \)\?regle_de_charge$' scripts/verifier.sh || ko "verifier.sh n'appelle pas regle_de_charge"
grep -Eq -- '(^|[[:space:]])-j[[:space:]]*[0-9]' scripts/verifier.sh && ko "verifier.sh garde un -j codé en dur"
# 7 bis (OH33). verifier.sh rend le verrou après la dernière étape Rust : aucune commande cargo ni wasm-pack après, aucune étape pnpm avant.
rendre=$(grep -n '^\(muet \)\?regle_charge_rendre$' scripts/verifier.sh | cut -d: -f1)
if [ -z "$rendre" ]; then
  ko "verifier.sh ne rend pas le verrou (regle_charge_rendre)"
else
  derniere=$(grep -nE '^(etape "[^"]*" -- )?(cargo|wasm-pack) ' scripts/verifier.sh | tail -1 | cut -d: -f1)
  [ "$derniere" -lt "$rendre" ] || ko "verifier.sh : une étape Rust (ligne $derniere) suit le rendu du verrou (ligne $rendre)"
  tail -n +"$((rendre + 1))" scripts/verifier.sh | grep -vE '^[[:space:]]*#' | grep -Eq '\b(cargo|wasm-pack)\b|tauri build' && ko "verifier.sh : une commande cargo, wasm-pack ou tauri suit le rendu du verrou"
  premier_pnpm=$(grep -nE '^[^#]*\bpnpm ' scripts/verifier.sh | head -1 | cut -d: -f1)
  [ "$premier_pnpm" -gt "$rendre" ] || ko "verifier.sh : une étape pnpm (ligne $premier_pnpm) précède le rendu du verrou (ligne $rendre)"
fi

# 10 (OG48). Cache Rust sccache : un FAUX sccache (aucun vrai serveur, aucun vrai cache). Il note ses appels, « démarre » un
#     démon factice (un sleep qui hérite des descripteurs du lanceur) et garde un marqueur par port.
mkdir -p "$T/faux" "$T/homesc" "$T/vide"
cat > "$T/faux/sccache" <<FAUX
#!/usr/bin/env bash
echo "\$* port=\${SCCACHE_SERVER_PORT:-} dir=\${SCCACHE_DIR:-} taille=\${SCCACHE_CACHE_SIZE:-}" >> "$T/sccache.log"
case "\$1" in
  --start-server)
    n=\$(cat "$T/sccache-essais" 2>/dev/null || echo 0); echo \$((n + 1)) > "$T/sccache-essais"
    [ "\$n" -lt "\${FAUX_ECHECS:-0}" ] && exit 1
    ( exec sleep 30 ) & echo \$! > "$T/sccache-demon-\$SCCACHE_SERVER_PORT"; echo \$! >> "$T/sccache-pids"; exit 0 ;;
  --show-stats)
    [ -e "$T/sccache-demon-\$SCCACHE_SERVER_PORT" ] && [ -z "\${FAUX_STATS_KO:-}" ] || exit 1
    printf 'Compile requests executed             12\nCache hits                             9\nCache misses                           3\nCache hits rate                    75.00 %%\nNon-cacheable compilations             0\nCache location    Local disk\n' ;;
  --stop-server) [ -e "$T/sccache-demon-\$SCCACHE_SERVER_PORT" ] && { [ -n "\${FAUX_SANS_ARRET:-}" ] || kill "\$(cat "$T/sccache-demon-\$SCCACHE_SERVER_PORT")" 2>/dev/null; rm -f "$T/sccache-demon-\$SCCACHE_SERVER_PORT"; } ;;
esac
exit 0
FAUX
chmod +x "$T/faux/sccache"
sc() { # règle sous un HOME de test, faux sccache en tête du PATH, cache rallumé (sauf SC_SANS=1) ; arguments : la commande
  rm -f "$T/sccache.log" "$T/sccache-essais"
  env ROOMBOARD_SANS_SCCACHE="${SC_SANS:-}" HOME="$T/homesc" PATH="$T/faux:$PATH" ROOMBOARD_VERROUS="$T/sc1.lock" ROOMBOARD_VERROU_3= ROOMBOARD_VERROU_4= \
    timeout 30 bash scripts/regle-charge.sh "$@" 2>&1 9>&-
}
sc_src() { # comme sc, mais sans passer par scripts/regle-charge.sh exécuté : le script de l'essai le source, comme verifier.sh
  rm -f "$T/sccache.log" "$T/sccache-essais"
  env ROOMBOARD_SANS_SCCACHE= HOME="$T/homesc" PATH="$T/faux:$PATH" ROOMBOARD_VERROUS="$T/sc1.lock" ROOMBOARD_VERROU_3= ROOMBOARD_VERROU_4= \
    timeout 30 bash -c "$1" 2>&1 9>&-
}
demons() { ls "$T"/sccache-demon-* 2>/dev/null | wc -l; }
rm -f "$T"/sccache-demon-*

# 10 a. sccache répond : wrapper, port, dossier et taille posés ; serveur arrêté à la sortie, compteurs du cache affichés.
out=$(sc bash -c 'echo "W=$RUSTC_WRAPPER P=$SCCACHE_SERVER_PORT D=$SCCACHE_DIR S=$SCCACHE_CACHE_SIZE"; echo "DEMONS=$(ls '"$T"'/sccache-demon-* | wc -l)"')
echo "$out" | grep -q "W=$T/faux/sccache " || ko "sccache : RUSTC_WRAPPER non posé ($out)"
echo "$out" | grep -Eq "P=[23][0-9]{4} " || ko "sccache : port du serveur hors 20000-39999 ($out)"
echo "$out" | grep -q "D=$T/homesc/.cache/sccache S=10G" || ko "sccache : dossier ou taille par défaut faux ($out)"
echo "$out" | grep -q "DEMONS=1" || ko "sccache : serveur non démarré pendant la commande ($out)"
echo "$out" | grep -q "cache Rust sccache ($T/faux/sccache, port " || ko "sccache : message de branchement absent ($out)"
echo "$out" | grep -q "sccache : Cache hits rate 75.00 %" || ko "sccache : compteurs absents à la sortie ($out)"
echo "$out" | grep -q "Cache location" && ko "sccache : une ligne hors compteurs est affichée ($out)"
grep -q -- '--stop-server' "$T/sccache.log" || ko "sccache : serveur non arrêté à la sortie (trap EXIT)"
[ "$(demons)" -eq 0 ] || ko "sccache : serveur resté après la sortie"
sccache_start=$(grep -c -- '--start-server' "$T/sccache.log"); [ "$sccache_start" -eq 1 ] || ko "sccache : $sccache_start démarrages au lieu de 1"

# 10 b. Réglages donnés respectés ; un seul serveur arrêté ; code de sortie de la commande gardé, aussi quand elle échoue.
out=$(SCCACHE_CACHE_SIZE=3G SCCACHE_DIR="$T/mon-cache" sc bash -c 'echo "D=$SCCACHE_DIR S=$SCCACHE_CACHE_SIZE"; exit 3'); rc=$?
echo "$out" | grep -q "D=$T/mon-cache S=3G" || ko "sccache : SCCACHE_DIR ou SCCACHE_CACHE_SIZE donnés écrasés ($out)"
[ "$rc" -eq 3 ] || ko "sccache : code de sortie de la commande perdu ($rc)"
grep -q -- '--stop-server' "$T/sccache.log" || ko "sccache : commande en échec, serveur non arrêté"
[ "$(demons)" -eq 0 ] || ko "sccache : commande en échec, serveur resté"

# 10 c. Rendu du verrou : le serveur est arrêté et le wrapper retiré ; le démon n'a PAS hérité du verrou (descripteur 9 fermé).
# Le faux arrêt ne tue pas le démon (FAUX_SANS_ARRET) : seule la fermeture du descripteur 9 au démarrage libère alors le verrou.
out=$(FAUX_SANS_ARRET=1 sc_src 'source scripts/regle-charge.sh; regle_de_charge; flock -n '"$T"'/sc1.lock true && echo LIBRE_AVANT; regle_charge_rendre; echo "APRES=${RUSTC_WRAPPER:-vide} P=${SCCACHE_SERVER_PORT:-vide} DEMONS=$(ls '"$T"'/sccache-demon-* 2>/dev/null | wc -l)"; flock -n '"$T"'/sc1.lock true && echo LIBRE_APRES')
echo "$out" | grep -q LIBRE_AVANT && ko "sccache rendu : verrou libre avant le rendu"
echo "$out" | grep -q "APRES=vide P=vide DEMONS=0" || ko "sccache rendu : wrapper, port ou serveur encore là ($out)"
echo "$out" | grep -q LIBRE_APRES || ko "sccache rendu : le démon retient le verrou après le rendu ($out)"
[ "$(grep -c -- '--stop-server' "$T/sccache.log")" -eq 1 ] || ko "sccache rendu : $(grep -c -- '--stop-server' "$T/sccache.log") arrêts au lieu de 1 (rendu puis sortie)"
for p in $(cat "$T/sccache-pids" 2>/dev/null); do kill "$p" 2>/dev/null; done; rm -f "$T"/sccache-demon-* "$T/sccache-pids"

# 10 d. Repli : le serveur ne démarre pas, ou le binaire échoue sur --show-stats, ou sccache est absent : aucun wrapper, la commande part, code 0.
out=$(FAUX_ECHECS=9 sc bash -c 'echo "W=${RUSTC_WRAPPER:-vide}"'); rc=$?
echo "$out" | grep -q "W=vide" || ko "repli (démarrage KO) : wrapper posé ($out)"
echo "$out" | grep -q "sccache ne répond pas, compilation sans cache" || ko "repli (démarrage KO) : message absent ($out)"
[ "$rc" -eq 0 ] || ko "repli (démarrage KO) : la commande n'est pas partie ($rc)"
[ "$(grep -c -- '--start-server' "$T/sccache.log")" -eq 3 ] || ko "repli (démarrage KO) : 3 essais attendus"
grep -q -- '--stop-server' "$T/sccache.log" && ko "repli (démarrage KO) : un arrêt a été demandé alors qu'aucun serveur n'est le nôtre"
out=$(FAUX_STATS_KO=1 sc bash -c 'echo "W=${RUSTC_WRAPPER:-vide}"'); rc=$?
echo "$out" | grep -q "W=vide" || ko "repli (pas de réponse) : wrapper posé ($out)"
[ "$rc" -eq 0 ] || ko "repli (pas de réponse) : la commande n'est pas partie ($rc)"
[ "$(demons)" -eq 0 ] || ko "repli (pas de réponse) : un serveur est resté"
rm -f "$T"/sccache-demon-*
out=$(env -u ROOMBOARD_SANS_SCCACHE HOME="$T/homesc" PATH="$T/vide:/usr/bin:/bin" ROOMBOARD_VERROUS="$T/sc1.lock" ROOMBOARD_VERROU_3= ROOMBOARD_VERROU_4= \
  timeout 30 bash scripts/regle-charge.sh bash -c 'echo "W=${RUSTC_WRAPPER:-vide}"' 2>&1 9>&-)
echo "$out" | grep -q "W=vide" || ko "sccache absent : wrapper posé ($out)"
echo "$out" | grep -q "sccache absent, compilation sans cache" || ko "sccache absent : message absent ($out)"
# Un premier essai raté, le second réussit (port déjà pris par autre chose).
out=$(FAUX_ECHECS=1 sc bash -c 'echo "W=${RUSTC_WRAPPER:-vide}"')
echo "$out" | grep -q "W=$T/faux/sccache" || ko "sccache : le second essai n'a pas branché le cache ($out)"
rm -f "$T"/sccache-demon-*

# 10 e. Sccache trouvé hors du PATH (~/.local/bin du HOME) ; wrapper déjà posé respecté ; ROOMBOARD_SANS_SCCACHE écarte le cache.
mkdir -p "$T/homesc/.local/bin"; cp "$T/faux/sccache" "$T/homesc/.local/bin/sccache"
out=$(env -u ROOMBOARD_SANS_SCCACHE HOME="$T/homesc" PATH="$T/vide:/usr/bin:/bin" ROOMBOARD_VERROUS="$T/sc1.lock" ROOMBOARD_VERROU_3= ROOMBOARD_VERROU_4= \
  timeout 30 bash scripts/regle-charge.sh bash -c 'echo "W=${RUSTC_WRAPPER:-vide}"' 2>&1 9>&-)
echo "$out" | grep -q "W=$T/homesc/.local/bin/sccache" || ko "sccache hors PATH : ~/.local/bin non trouvé ($out)"
rm -f "$T"/sccache-demon-* "$T/homesc/.local/bin/sccache"
out=$(RUSTC_WRAPPER=/bin/true sc bash -c 'echo "W=$RUSTC_WRAPPER"')
echo "$out" | grep -q "W=/bin/true" || ko "RUSTC_WRAPPER donné écrasé ($out)"
grep -q -- '--start-server' "$T/sccache.log" 2>/dev/null && ko "RUSTC_WRAPPER donné : un serveur a été démarré"
out=$(SC_SANS=1 sc bash -c 'echo "W=${RUSTC_WRAPPER:-vide}"')
echo "$out" | grep -q "W=vide" || ko "ROOMBOARD_SANS_SCCACHE : wrapper posé ($out)"
[ -e "$T/sccache.log" ] && ko "ROOMBOARD_SANS_SCCACHE : sccache appelé"

# 10 f. Un trap EXIT de l'appelant n'est pas écrasé ; le serveur est alors arrêté par le rendu.
out=$(sc_src "trap 'echo MON_TRAP' EXIT; source scripts/regle-charge.sh; regle_de_charge; regle_charge_rendre")
echo "$out" | grep -q MON_TRAP || ko "trap EXIT de l'appelant écrasé ($out)"
[ "$(grep -c -- '--stop-server' "$T/sccache.log")" -eq 1 ] || ko "trap EXIT de l'appelant : serveur non arrêté par le rendu"
[ "$(demons)" -eq 0 ] || ko "trap EXIT de l'appelant : serveur resté"

# 11. Garde de départ des e2e (ligne 356) : `regle_charge_e2e_attendre` attend une charge sur 5 min sous 6 ET au plus un autre e2e
# (ligne de commande entière, motif de `pgrep -fx`), relit toutes les ROOMBOARD_E2E_PAS_S s, refuse après ROOMBOARD_E2E_ATTENTE_MAX_S s (code 1).
# La commande comptée est propre à l'essai : les vrais e2e des autres ouvriers ne comptent pas. Un « e2e » de fond = un processus
# dont la ligne de commande est exactement ROOMBOARD_E2E_COMMANDE (cat sur un tube nommé tenu ouvert par l'essai).
export ROOMBOARD_E2E_COMMANDE="bash $T/e2e-cmd" ROOMBOARD_E2E_PAS_S=0.2 ROOMBOARD_E2E_ATTENTE_MAX_S=2
mkfifo "$T/tube"; exec 7<>"$T/tube"
e2e_fond() { bash -c 'exec -a "$0" cat' "$ROOMBOARD_E2E_COMMANDE" < "$T/tube" > /dev/null 2>&1 & pids+=($!); e2e_pid=$!; sleep 0.3; }
e2e_garde() { timeout 20 bash -c "source scripts/regle-charge.sh; regle_charge_e2e_attendre" 2>&1; }
e2e_depart() { echo "$1" | grep -q "départ" ; }

# 11 z (T1-4, OS8). Le motif par défaut voit chaque façon de lancer un e2e, et rien d'autre (ni l'enveloppe qui le lance, ni la passe ordinaire).
motif=$(sed -n 's/^  : "${ROOMBOARD_E2E_COMMANDE:=\(.*\)}"$/\1/p' scripts/regle-charge.sh)
[ -n "$motif" ] || ko "motif par défaut des e2e illisible"
for c in "bash scripts/verifier.sh --e2e" "bash scripts/verifier.sh --e2e-complet" "bash scripts/verifier.sh --e2e --complet" \
  "bash scripts/verifier.sh --complet --e2e" "bash ./scripts/verifier.sh --e2e" "bash /x/roomboard/scripts/verifier.sh --e2e" "/usr/bin/bash scripts/verifier.sh --e2e"; do
  grep -qxE -- "$motif" <<<"$c" || ko "e2e « $c » pas vu par la garde de départ"
done
for c in "bash scripts/verifier.sh" "bash scripts/verifier.sh --complet" "node sortie-courte.cjs -- bash scripts/verifier.sh --e2e" "vim scripts/verifier.sh --e2e"; do
  ! grep -qxE -- "$motif" <<<"$c" || ko "« $c » compté à tort comme un e2e"
done

# 11 a. Charge 8,76 (le cas d'OH65) : attente ; la charge retombe à 4 : départ, heure et charge rendues.
echo "0.50 8.76 1.50 1/100 1" > "$T/loadavg"
( sleep 1; echo "0.50 4.00 1.50 1/100 1" > "$T/loadavg" ) & pids+=($!)
out=$(ROOMBOARD_E2E_ATTENTE_MAX_S=10 e2e_garde); rc=$?
[ "$rc" -eq 0 ] || ko "e2e charge 8,76 : refus alors que la charge est retombée ($rc : $out)"
echo "$out" | grep -q "charge sur 5 min 8.76" || ko "e2e charge 8,76 : attente non annoncée avec la charge ($out)"
echo "$out" | grep -qE "départ à [0-9]{2}:[0-9]{2}:[0-9]{2}, charge sur 5 min 4.00" || ko "e2e : heure et charge au départ absentes ($out)"
wait $! 2>/dev/null

# 11 b. Charge 0,5 mais deux autres e2e (plus anciens) : attente ; l'un finit : départ.
echo "0.50 0.50 1.50 1/100 1" > "$T/loadavg"
e2e_fond; premier=$e2e_pid; e2e_fond
out=$(ROOMBOARD_E2E_ATTENTE_MAX_S=1 e2e_garde); rc=$?
[ "$rc" -ne 0 ] || ko "e2e : deux autres e2e en cours, la garde a laissé partir ($out)"
echo "$out" | grep -q "2 autres e2e plus anciens" || ko "e2e : le nombre d'e2e vus n'est pas dit ($out)"
( sleep 1; kill "$premier" ) & pids+=($!)
out=$(ROOMBOARD_E2E_ATTENTE_MAX_S=10 e2e_garde); rc=$?
[ "$rc" -eq 0 ] || ko "e2e : un des deux a fini, la garde refuse encore ($rc : $out)"
echo "$out" | grep -q "1 autre e2e plus ancien" || ko "e2e : départ avec un autre e2e : « 1 autre e2e » absent ($out)"
wait $! 2>/dev/null
for p in "${pids[@]}"; do kill "$p" 2>/dev/null; done

# 11 c. 40 minutes (ici 2 s) passées : refus, code non nul, la charge et le nombre d'e2e vus sont dits.
echo "0.50 8.76 1.50 1/100 1" > "$T/loadavg"
out=$(ROOMBOARD_E2E_ATTENTE_MAX_S=1 e2e_garde); rc=$?
[ "$rc" -ne 0 ] || ko "e2e : charge 8,76 jamais retombée, la garde n'a pas refusé"
echo "$out" | grep -q "refus" || ko "e2e : message de refus absent ($out)"
echo "$out" | grep -q "8.76" || ko "e2e : refus sans la charge ($out)"
echo "$out" | grep -qE "[0-9]+ autres? e2e" || ko "e2e : refus sans le nombre d'e2e vus ($out)"

# 11 d. Seul, la garde ne se compte pas : AUTRES_MAX=0, la ligne de commande du script est la commande comptée, ses sous-shells aussi.
echo "0.50 0.50 1.50 1/100 1" > "$T/loadavg"
cat > "$T/e2e-cmd" <<'FIN'
source scripts/regle-charge.sh
x=$(echo sous-shell); y=$(regle_charge_e2e_attendre)
echo "$y"
FIN
out=$(ROOMBOARD_E2E_AUTRES_MAX=0 timeout 20 bash "$T/e2e-cmd" 2>&1); rc=$?
[ "$rc" -eq 0 ] || ko "e2e seul : la garde s'est comptée elle-même ($rc : $out)"
echo "$out" | grep -q "0 autre e2e plus ancien" || ko "e2e seul : « 0 autre e2e » attendu ($out)"

# 11 e. Un e2e plus récent ne compte pas (sinon trois e2e lancés ensemble s'attendent tous) : le plus ancien part, même avec AUTRES_MAX=0.
cat > "$T/e2e-cmd" <<'FIN'
sleep 1
source scripts/regle-charge.sh
regle_charge_e2e_attendre
FIN
( ROOMBOARD_E2E_AUTRES_MAX=0 timeout 20 bash "$T/e2e-cmd" > "$T/ancien.out" 2>&1; echo $? > "$T/ancien.rc" ) & pids+=($!); ancien=$!
sleep 0.4; e2e_fond
wait "$ancien" 2>/dev/null
[ "$(cat "$T/ancien.rc")" = 0 ] || ko "e2e : le plus ancien attend un e2e plus récent ($(cat "$T/ancien.out"))"
for p in "${pids[@]}"; do kill "$p" 2>/dev/null; done
exec 7>&-

# 12. Hors de la VM (OJ15, ROOMBOARD_HORS_VM=1) : charge haute, verrous 1 à 3 tenus, un e2e plus ancien en cours : ni attente,
# ni verrou, ni nice, CARGO_BUILD_JOBS laissé à cargo ; le départ des e2e part tout de suite. Sans la variable, la même passe attend (essais 1 à 11).
echo "40.00 40.00 40.00 1/100 1" > "$T/loadavg"
tenir "$T/a.lock" 30; tenu_par "$T/a.lock"; tenir "$T/b.lock" 30; tenu_par "$T/b.lock"; tenir "$T/c.lock" 30; tenu_par "$T/c.lock"
n=$(nice) # joué par verifier.sh sur la VM, déjà en nice 19 : « ni nice » = nice de l'appelant inchangé (prouvé à 0 sur GitHub)
out=$(ROOMBOARD_HORS_VM=1 timeout 5 bash scripts/regle-charge.sh bash -c 'echo "jobs=${CARGO_BUILD_JOBS:-vide} verrou=${ROOMBOARD_VERROU_TENU:-aucun} nice=$(nice)"'); rc=$?
[ "$rc" -eq 0 ] || ko "hors VM : la passe attend ou échoue (code $rc) : $out"
echo "$out" | grep -q 'hors de la VM (ROOMBOARD_HORS_VM=1)' || ko "hors VM : message absent ($out)"
echo "$out" | grep -q "jobs=vide verrou=aucun nice=$n" || ko "hors VM : CARGO_BUILD_JOBS, verrou ou nice posés ($out)"
out=$(ROOMBOARD_HORS_VM=1 ROOMBOARD_E2E_AUTRES_MAX=0 timeout 5 bash -c 'source scripts/regle-charge.sh; regle_charge_e2e_attendre' 2>&1); rc=$?
[ "$rc" -eq 0 ] && echo "$out" | grep -q 'e2e au départ sans attente' || ko "hors VM : le départ des e2e attend (code $rc) : $out"
for p in "${pids[@]}"; do kill "$p" 2>/dev/null; done

[ "$fail" -eq 0 ] && echo "regle-charge.test.sh : OK"
exit "$fail"
