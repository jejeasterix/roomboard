#!/usr/bin/env bash
# Règle de charge de la VM (OG87, OG98), sourcée par scripts/verifier.sh : le script la tient seul, sans dépendre d'un brief.
#   1. un des verrous ROOMBOARD_VERROUS (le premier libre), ou, s'ils sont tous pris et que la charge sur 5 min est
#      sous ROOMBOARD_CHARGE_MAX_3 (10), le verrou de réserve ROOMBOARD_VERROU_3, ou sous ROOMBOARD_CHARGE_MAX_4 (12),
#      le verrou de réserve ROOMBOARD_VERROU_4 (OH23 ; vide : pas de réserve) ; sinon attente bloquante de
#      ROOMBOARD_ATTENTE_S secondes sur un verrou, puis sur le suivant, à tour de rôle (une réserve n'entre dans un
#      tour que si la charge est alors sous son seuil, et elle est rendue aussitôt si elle ne l'est plus quand elle
#      s'ouvre) ;
#      un verrou déjà tenu par un processus ancêtre (`flock …-N.lock bash scripts/verifier.sh`, N = 1 à 4) est
#      reconnu et gardé : ni blocage sur lui, ni second verrou ;
#   2. puis une charge sur 5 min sous ROOMBOARD_CHARGE_MAX (lue dans ROOMBOARD_CHARGE_FICHIER, /proc/loadavg) ;
#   3. cargo à CARGO_BUILD_JOBS tâches (2 par défaut sur Linux), tout le script en nice 19 sur Linux.
# macOS (ni /proc ni flock(1) de base) : aucun verrou, même avec le flock de Homebrew ; charge lue par
# `sysctl -n vm.loadavg` ; cargo à la moitié des cœurs (2 au moins).
# Exécuté directement (`bash scripts/regle-charge.sh <commande>`), il lance la commande sous la règle (essais).

regle_charge_herite() { # affiche le verrou (ROOMBOARD_VERROUS ou ROOMBOARD_VERROU_3) que ce processus ou un ancêtre a ouvert ; faux sinon.
  # Un seul parcours, sans fork (`-ef` compare les inodes, `read` lit PPid) : sous nice 19 sur une VM chargée, un fork coûte.
  local pid=$$ fd v cle val _
  while [ -n "$pid" ] && [ "$pid" -gt 1 ]; do
    for fd in /proc/"$pid"/fd/*; do
      for v in $ROOMBOARD_VERROUS $ROOMBOARD_VERROU_3 $ROOMBOARD_VERROU_4; do
        if [ "$fd" -ef "$v" ]; then echo "$v"; return 0; fi
      done
    done
    val=
    while read -r cle val _; do [ "$cle" = "PPid:" ] && break; val=; done < /proc/"$pid"/status 2>/dev/null
    pid=$val
  done
  return 1
}

regle_charge_sous() { # $1 : système, $2 : seuil ; vrai si la charge sur 5 min est lisible et sous le seuil
  local c
  c=$(regle_charge_lire "$1")
  [ -n "$c" ] && awk -v c="$c" -v m="$2" 'BEGIN {exit !(c < m)}'
}

regle_charge_reserve_ouverte() { # $1 : système, $2 : verrou ; vrai si ce verrou n'est pas une réserve, ou si la charge est sous le seuil de sa réserve
  case $2 in
    "$ROOMBOARD_VERROU_3") regle_charge_sous "$1" "$ROOMBOARD_CHARGE_MAX_3" ;;
    "$ROOMBOARD_VERROU_4") regle_charge_sous "$1" "$ROOMBOARD_CHARGE_MAX_4" ;;
    *) true ;;
  esac
}

regle_charge_seuil() { # $1 : verrou de réserve ; son seuil de charge
  if [ "$1" = "$ROOMBOARD_VERROU_4" ]; then echo "$ROOMBOARD_CHARGE_MAX_4"; else echo "$ROOMBOARD_CHARGE_MAX_3"; fi
}

regle_charge_lire() { # $1 : système ; charge sur 5 min, ou rien si illisible
  if [ -r "$ROOMBOARD_CHARGE_FICHIER" ]; then
    cut -d' ' -f2 "$ROOMBOARD_CHARGE_FICHIER"
  elif [ "$1" = Darwin ]; then
    sysctl -n vm.loadavg 2>/dev/null | tr -d '{}' | awk '{print $2}'
  fi
}

regle_de_charge() {
  : "${ROOMBOARD_VERROUS:=$HOME/.cache/tmp/roomboard-build-1.lock $HOME/.cache/tmp/roomboard-build-2.lock}"
  : "${ROOMBOARD_VERROU_3=$HOME/.cache/tmp/roomboard-build-3.lock}"
  : "${ROOMBOARD_CHARGE_MAX:=16}"
  : "${ROOMBOARD_VERROU_4=$HOME/.cache/tmp/roomboard-build-4.lock}"
  : "${ROOMBOARD_CHARGE_MAX_3:=10}"
  : "${ROOMBOARD_CHARGE_MAX_4:=12}"
  : "${ROOMBOARD_CHARGE_FICHIER:=/proc/loadavg}"
  : "${ROOMBOARD_ATTENTE_S:=60}"
  local os v charge
  os=$(uname -s)
  if [ -z "${CARGO_BUILD_JOBS:-}" ]; then
    if [ "$os" = Darwin ]; then
      CARGO_BUILD_JOBS=$(( $(sysctl -n hw.ncpu) / 2 )); [ "$CARGO_BUILD_JOBS" -ge 2 ] || CARGO_BUILD_JOBS=2
    else
      CARGO_BUILD_JOBS=2
    fi
  fi
  export CARGO_BUILD_JOBS
  [ "$os" = Linux ] && renice -n 19 -p $$ >/dev/null

  if [ -n "${ROOMBOARD_VERROU_TENU:-}" ]; then
    echo "règle de charge : verrou déjà tenu ($ROOMBOARD_VERROU_TENU)"
  elif [ "$os" != Linux ] || ! command -v flock >/dev/null; then
    echo "règle de charge : hors Linux ou flock absent, aucun verrou"
  elif v=$(regle_charge_herite); then
    ROOMBOARD_VERROU_TENU="$v (hérité)"
    echo "règle de charge : verrou hérité de l'appelant, gardé ($v)"
  else
    local -a vs=($ROOMBOARD_VERROUS) attente
    local tour=0
    for v in "${vs[@]}" $ROOMBOARD_VERROU_3 $ROOMBOARD_VERROU_4; do mkdir -p "${v%/*}"; done
    while :; do
      # Les verrous du tour, dans l'ordre : 1 et 2, puis chaque réserve (3, 4) dont la charge est sous le seuil à ce moment.
      attente=("${vs[@]}")
      for v in $ROOMBOARD_VERROU_3 $ROOMBOARD_VERROU_4; do
        regle_charge_reserve_ouverte "$os" "$v" && attente+=("$v")
      done
      for v in "${attente[@]}"; do
        exec 9>>"$v"
        if flock -n 9; then ROOMBOARD_VERROU_TENU=$v; break 2; fi
        exec 9>&-
      done
      # Attente bloquante (flock -w), un verrou après l'autre : un simple sondage perdrait toujours contre les
      # ouvriers qui attendent déjà en `flock` bloquant, réveillés les premiers à chaque libération. Le 3 ouvert, la
      # charge est relue : elle a pu remonter pendant l'attente.
      v=${attente[tour % ${#attente[@]}]}
      tour=$((tour + 1))
      echo "règle de charge : verrous pris (${attente[*]}), attente de $v, nouvel essai dans ${ROOMBOARD_ATTENTE_S} s"
      exec 9>>"$v"
      if flock -w "$ROOMBOARD_ATTENTE_S" 9; then
        if regle_charge_reserve_ouverte "$os" "$v"; then
          ROOMBOARD_VERROU_TENU=$v; break
        fi
        echo "règle de charge : $v ouvert, mais charge sur 5 min ≥ $(regle_charge_seuil "$v"), rendu"
      fi
      exec 9>&-
    done
    echo "règle de charge : verrou pris ($v)"
  fi
  export ROOMBOARD_VERROU_TENU

  while :; do
    charge=$(regle_charge_lire "$os")
    if [ -z "$charge" ]; then echo "règle de charge : charge illisible, aucune attente"; break; fi
    if awk -v c="$charge" -v m="$ROOMBOARD_CHARGE_MAX" 'BEGIN {exit !(c < m)}'; then
      echo "règle de charge : charge sur 5 min $charge < $ROOMBOARD_CHARGE_MAX, CARGO_BUILD_JOBS=$CARGO_BUILD_JOBS"
      break
    fi
    echo "règle de charge : charge sur 5 min $charge ≥ $ROOMBOARD_CHARGE_MAX, nouvel essai dans ${ROOMBOARD_ATTENTE_S} s"
    sleep "$ROOMBOARD_ATTENTE_S"
  done
}

if [ "${BASH_SOURCE[0]}" = "$0" ]; then
  set -euo pipefail
  regle_de_charge
  "$@"
fi
