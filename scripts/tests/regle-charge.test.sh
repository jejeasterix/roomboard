#!/usr/bin/env bash
# Test de la règle de charge (OG87, OG98, scripts/regle-charge.sh) sur des verrous et une charge simulée en dossier
# temporaire : verrou libre, verrou pris puis libéré, verrou hérité de l'appelant (ni blocage, ni second verrou), 3e verrou
# sous une charge de 10, 4e verrou sous une charge de 12 (OH23), charge haute puis basse, CARGO_BUILD_JOBS et nice 19. Aucun vrai verrou de la VM n'est touché.
set -uo pipefail
cd "$(dirname "$0")/../.."
fail=0
ko() { echo "ECHEC : $1" >&2; fail=1; }
[ "$(uname -s)" = Linux ] && command -v flock >/dev/null || { echo "regle-charge.test.sh : hors Linux ou flock absent, essai sauté (macOS)"; exit 0; }

T=$(mktemp -d)
pids=()
trap 'for p in "${pids[@]}"; do kill "$p" 2>/dev/null; done; wait 2>/dev/null; rm -f "$T"/*; rmdir "$T"' EXIT
unset ROOMBOARD_VERROU_TENU CARGO_BUILD_JOBS
export ROOMBOARD_VERROUS="$T/a.lock $T/b.lock" ROOMBOARD_VERROU_3="$T/c.lock" ROOMBOARD_VERROU_4="" ROOMBOARD_CHARGE_FICHIER="$T/loadavg" ROOMBOARD_ATTENTE_S=1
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
ROOMBOARD_ATTENTE_S=5 timeout 60 bash scripts/regle-charge.sh true > "$T/sortie" 2>&1 9>&- & pids+=($!); attendeur=$!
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
ROOMBOARD_ATTENTE_S=5 quatre timeout 60 bash scripts/regle-charge.sh true > "$T/sortie4" 2>&1 9>&- & pids+=($!); attendeur4=$!
for _ in $(seq 300); do grep -q "attente de $T/e4.lock" "$T/sortie4" && break; sleep 0.1; done
grep -q "attente de $T/e4.lock" "$T/sortie4" || ko "charge 11 : pas d'attente sur e4.lock ($(cat "$T/sortie4"))"
echo "0.50 13.00 1.50 1/100 1" > "$T/loadavg"
touch "$lacher4"
for _ in $(seq 100); do grep -q "ouvert, mais charge" "$T/sortie4" && break; sleep 0.1; done
grep -q "$T/e4.lock ouvert, mais charge sur 5 min ≥ 12, rendu" "$T/sortie4" || ko "charge remontée : e4.lock non rendu ($(cat "$T/sortie4"))"
grep -q "verrou pris ($T/e4.lock)" "$T/sortie4" && ko "charge remontée : entré par e4.lock"
libre "$T/e4.lock" || ko "charge remontée : e4.lock encore tenu"
kill "$attendeur4" 2>/dev/null; wait "$attendeur4" 2>/dev/null
echo "0.50 5.00 1.50 1/100 1" > "$T/loadavg"
out=$(quatre timeout 20 flock -n "$T/e4.lock" bash scripts/regle-charge.sh bash -c 'echo "TENU=$ROOMBOARD_VERROU_TENU"' 2>&1)
echo "$out" | grep -q "verrou hérité de l'appelant, gardé ($T/e4.lock)" || ko "4 hérité : non reconnu ($out)"
for p in "${porteurs_e[@]}"; do kill "$p" 2>/dev/null; wait "$p" 2>/dev/null; done
echo "0.50 1.00 1.50 1/100 1" > "$T/loadavg"
# Réglages par défaut : un 4e verrou, ouvert sous une charge de 12.
grep -q 'roomboard-build-4.lock' scripts/regle-charge.sh || ko "regle-charge.sh : pas de verrou 4 par défaut"
grep -q 'ROOMBOARD_CHARGE_MAX_4:=12' scripts/regle-charge.sh || ko "regle-charge.sh : seuil du verrou 4 ≠ 12"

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
grep -q '^regle_de_charge$' scripts/verifier.sh || ko "verifier.sh n'appelle pas regle_de_charge"
grep -Eq -- '(^|[[:space:]])-j[[:space:]]*[0-9]' scripts/verifier.sh && ko "verifier.sh garde un -j codé en dur"

[ "$fail" -eq 0 ] && echo "regle-charge.test.sh : OK"
exit "$fail"
