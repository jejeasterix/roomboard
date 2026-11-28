#!/usr/bin/env bash
# Règle de charge de la VM (OG87), sourcée par scripts/verifier.sh : le script la tient seul, sans dépendre d'un brief.
#   1. un des verrous ROOMBOARD_VERROUS (le premier libre, sinon attente par pas de ROOMBOARD_ATTENTE_S secondes) ;
#      un verrou déjà tenu par un processus ancêtre (`flock …-1.lock bash scripts/verifier.sh`) est reconnu et gardé :
#      ni blocage sur lui, ni second verrou ;
#   2. puis une charge sur 5 min sous ROOMBOARD_CHARGE_MAX (lue dans ROOMBOARD_CHARGE_FICHIER, /proc/loadavg) ;
#   3. cargo à CARGO_BUILD_JOBS tâches (2 par défaut sur Linux), tout le script en nice 19 sur Linux.
# macOS (ni /proc ni flock(1) de base) : aucun verrou, même avec le flock de Homebrew ; charge lue par `sysctl -n vm.loadavg` ; cargo à la moitié des cœurs (2 au moins).
# Exécuté directement (`bash scripts/regle-charge.sh <commande>`), il lance la commande sous la règle (essais).

regle_charge_ancetre_tient() { # $1 : chemin du verrou ; vrai si ce processus ou un ancêtre a ce fichier ouvert.
  # Sans fork (`-ef` compare les inodes, `read` lit PPid) : sous nice 19 sur une VM chargée, chaque fork coûte.
  local pid=$$ fd cle val _
  [ -e "$1" ] || return 1
  while [ -n "$pid" ] && [ "$pid" -gt 1 ]; do
    for fd in /proc/"$pid"/fd/*; do
      [ "$fd" -ef "$1" ] && return 0
    done
    val=
    while read -r cle val _; do [ "$cle" = "PPid:" ] && break; val=; done < /proc/"$pid"/status 2>/dev/null
    pid=$val
  done
  return 1
}

regle_charge_lire() { # charge sur 5 min, ou rien si illisible
  if [ -r "$ROOMBOARD_CHARGE_FICHIER" ]; then
    cut -d' ' -f2 "$ROOMBOARD_CHARGE_FICHIER"
  elif [ "$(uname -s)" = Darwin ]; then
    sysctl -n vm.loadavg 2>/dev/null | tr -d '{}' | awk '{print $2}'
  fi
}

regle_de_charge() {
  : "${ROOMBOARD_VERROUS:=$HOME/.cache/tmp/roomboard-build-1.lock $HOME/.cache/tmp/roomboard-build-2.lock}"
  : "${ROOMBOARD_CHARGE_MAX:=16}"
  : "${ROOMBOARD_CHARGE_FICHIER:=/proc/loadavg}"
  : "${ROOMBOARD_ATTENTE_S:=60}"
  local v charge
  if [ -z "${CARGO_BUILD_JOBS:-}" ]; then
    if [ "$(uname -s)" = Darwin ]; then
      CARGO_BUILD_JOBS=$(( $(sysctl -n hw.ncpu) / 2 )); [ "$CARGO_BUILD_JOBS" -ge 2 ] || CARGO_BUILD_JOBS=2
    else
      CARGO_BUILD_JOBS=2
    fi
  fi
  export CARGO_BUILD_JOBS
  [ "$(uname -s)" = Linux ] && renice -n 19 -p $$ >/dev/null

  if [ -n "${ROOMBOARD_VERROU_TENU:-}" ]; then
    echo "règle de charge : verrou déjà tenu ($ROOMBOARD_VERROU_TENU)"
  elif [ "$(uname -s)" != Linux ] || ! command -v flock >/dev/null; then
    echo "règle de charge : hors Linux ou flock absent, aucun verrou"
  else
    for v in $ROOMBOARD_VERROUS; do
      if regle_charge_ancetre_tient "$v"; then ROOMBOARD_VERROU_TENU="$v (hérité)"; break; fi
    done
    if [ -n "${ROOMBOARD_VERROU_TENU:-}" ]; then
      echo "règle de charge : verrou hérité de l'appelant, gardé ($v)"
    else
      while :; do
        for v in $ROOMBOARD_VERROUS; do
          mkdir -p "$(dirname "$v")"
          exec 9>>"$v"
          if flock -n 9; then ROOMBOARD_VERROU_TENU=$v; break 2; fi
          exec 9>&-
        done
        echo "règle de charge : verrous pris ($ROOMBOARD_VERROUS), nouvel essai dans ${ROOMBOARD_ATTENTE_S} s"
        sleep "$ROOMBOARD_ATTENTE_S"
      done
      echo "règle de charge : verrou pris ($v)"
    fi
  fi
  export ROOMBOARD_VERROU_TENU

  while :; do
    charge=$(regle_charge_lire)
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
