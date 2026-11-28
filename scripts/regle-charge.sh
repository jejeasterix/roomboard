#!/usr/bin/env bash
# Règle de charge de la VM (OG87), sourcée par scripts/verifier.sh : le script la tient seul, sans dépendre d'un brief.
#   1. un des verrous ROOMBOARD_VERROUS (le premier libre, sinon attente bloquante de ROOMBOARD_ATTENTE_S secondes sur
#      l'un, puis sur l'autre, en alternance) ;
#      un verrou déjà tenu par un processus ancêtre (`flock …-1.lock bash scripts/verifier.sh`) est reconnu et gardé :
#      ni blocage sur lui, ni second verrou ;
#   2. puis une charge sur 5 min sous ROOMBOARD_CHARGE_MAX (lue dans ROOMBOARD_CHARGE_FICHIER, /proc/loadavg) ;
#   3. cargo à CARGO_BUILD_JOBS tâches (2 par défaut sur Linux), tout le script en nice 19 sur Linux.
# macOS (ni /proc ni flock(1) de base) : aucun verrou, même avec le flock de Homebrew ; charge lue par
# `sysctl -n vm.loadavg` ; cargo à la moitié des cœurs (2 au moins).
# Exécuté directement (`bash scripts/regle-charge.sh <commande>`), il lance la commande sous la règle (essais).

regle_charge_herite() { # affiche le verrou de ROOMBOARD_VERROUS que ce processus ou un ancêtre a ouvert ; faux sinon.
  # Un seul parcours, sans fork (`-ef` compare les inodes, `read` lit PPid) : sous nice 19 sur une VM chargée, un fork coûte.
  local pid=$$ fd v cle val _
  while [ -n "$pid" ] && [ "$pid" -gt 1 ]; do
    for fd in /proc/"$pid"/fd/*; do
      for v in $ROOMBOARD_VERROUS; do
        if [ "$fd" -ef "$v" ]; then echo "$v"; return 0; fi
      done
    done
    val=
    while read -r cle val _; do [ "$cle" = "PPid:" ] && break; val=; done < /proc/"$pid"/status 2>/dev/null
    pid=$val
  done
  return 1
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
  : "${ROOMBOARD_CHARGE_MAX:=16}"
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
    local -a vs=($ROOMBOARD_VERROUS)
    local tour=0
    for v in "${vs[@]}"; do mkdir -p "${v%/*}"; done
    while :; do
      for v in "${vs[@]}"; do
        exec 9>>"$v"
        if flock -n 9; then ROOMBOARD_VERROU_TENU=$v; break 2; fi
        exec 9>&-
      done
      # Attente bloquante (flock -w), un verrou après l'autre : un simple sondage perdrait toujours contre les
      # ouvriers qui attendent déjà en `flock` bloquant, réveillés les premiers à chaque libération.
      v=${vs[tour % ${#vs[@]}]}
      tour=$((tour + 1))
      echo "règle de charge : verrous pris ($ROOMBOARD_VERROUS), attente de $v, nouvel essai dans ${ROOMBOARD_ATTENTE_S} s"
      exec 9>>"$v"
      if flock -w "$ROOMBOARD_ATTENTE_S" 9; then ROOMBOARD_VERROU_TENU=$v; break; fi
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
