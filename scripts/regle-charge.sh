#!/usr/bin/env bash
# Règle de charge de la VM (OG87, OG98), sourcée par scripts/verifier.sh : le script la tient seul, sans dépendre d'un brief.
#   0. une file par ordre d'arrivée (OH33, ROOMBOARD_FILE ; vide : pas de file), jointe une fois la charge basse (2.) : chaque passe pose un billet horodaté, et
#      seule la plus ancienne passe vivante tente les verrous. Elle attend par tranches de ROOMBOARD_FILE_TRANCHE_S (15 s) ;
#      les autres sondent leur rang toutes les ROOMBOARD_FILE_SONDE_S (2 s). L'attente alternée sur les verrous n'était pas
#      équitable : une passe pouvait perdre sans fin (OG41). Le billet d'un processus mort est ignoré, puis retiré. Une passe qui rend
#      son verrou (charge remontée) rejoint la file avec l'heure de son premier billet : elle garde son rang ;
#   1. un des verrous ROOMBOARD_VERROUS (le premier libre), ou, s'ils sont tous pris et que la charge sur 5 min est
#      sous ROOMBOARD_CHARGE_MAX_3 (10), le verrou de réserve ROOMBOARD_VERROU_3, ou sous ROOMBOARD_CHARGE_MAX_4 (12),
#      le verrou de réserve ROOMBOARD_VERROU_4 (OH23 ; vide : pas de réserve) ; sinon attente bloquante de
#      ROOMBOARD_ATTENTE_S secondes sur un verrou, puis sur le suivant, à tour de rôle (une réserve n'entre dans un
#      tour que si la charge est alors sous son seuil, et elle est rendue aussitôt si elle ne l'est plus quand elle
#      s'ouvre) ;
#      un verrou déjà tenu par un processus ancêtre (`flock …-N.lock bash scripts/verifier.sh`, N = 1 à 4) est
#      reconnu et gardé : ni blocage sur lui, ni second verrou ;
#   2. une charge sur 5 min sous ROOMBOARD_CHARGE_MAX (lue dans ROOMBOARD_CHARGE_FICHIER, /proc/loadavg), attendue AVANT
#      la file et les verrous (OH38) : une passe qui attend la charge ne tient ni billet ni verrou, et ne bloque personne.
#      La charge est relue une fois le verrou pris ; remontée entre-temps, le verrou est rendu et la passe l'attend de
#      nouveau hors verrou. Un verrou hérité de l'appelant ne se rend pas : la charge s'attend alors après ;
#   3. cargo à CARGO_BUILD_JOBS tâches (2 par défaut sur Linux), tout le script en nice 19 sur Linux ;
#   4. cache commun des compilations Rust (OG48) : RUSTC_WRAPPER=sccache, SEULEMENT si un serveur sccache démarre et répond
#      (sinon, compilation sans cache, jamais d'échec à cause du cache). Cache disque SCCACHE_DIR (~/.cache/sccache, 10G,
#      SCCACHE_CACHE_SIZE) partagé par tous les worktrees ; un serveur par passe, sur un port libre (SCCACHE_SERVER_PORT),
#      arrêté au rendu du verrou ou à la sortie du script : un serveur commun, mort avec l'unité de l'ouvrier qui l'a lancé,
#      ferait échouer la compilation en cours d'un autre ouvrier. ROOMBOARD_SANS_SCCACHE=1 : sans cache. Un RUSTC_WRAPPER
#      déjà posé est respecté. Installation : claude-config, scripts/vm/installer-sccache.sh.
# Le verrou ne protège que la compilation Rust : `regle_charge_rendre` le rend (OH33), le reste du script garde nice et
# CARGO_BUILD_JOBS. Un verrou hérité de l'appelant n'est pas rendu : il appartient à l'appelant.
# macOS (ni /proc ni flock(1) de base) : aucun verrou, même avec le flock de Homebrew ; charge lue par
# `sysctl -n vm.loadavg` ; cargo à la moitié des cœurs (2 au moins).
#   5. hors de la VM (OJ15) : ROOMBOARD_HORS_VM=1, posé par les workflows de GitHub (.github/workflows/ci.yml), sur une machine
#      jetable qui ne fait tourner qu'une passe : ni charge attendue, ni file, ni verrou, ni nice, ni sccache (absent), CARGO_BUILD_JOBS
#      laissé à cargo s'il n'est pas posé ; le départ des e2e n'attend ni charge ni autre e2e. Sans cette variable, rien ne change.
# Exécuté directement (`bash scripts/regle-charge.sh <commande>`), il lance la commande sous la règle (essais).

regle_charge_herite() { # affiche le verrou (ROOMBOARD_VERROUS, ROOMBOARD_VERROU_3 ou ROOMBOARD_VERROU_4) que ce processus ou un ancêtre a ouvert ; faux sinon.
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

regle_charge_sous() { # $1 : système, $2 : seuil ; pose CHARGE (charge sur 5 min lue) ; vrai si elle est lisible et sous le seuil
  CHARGE=$(regle_charge_lire "$1")
  [ -n "$CHARGE" ] && awk -v c="$CHARGE" -v m="$2" 'BEGIN {exit !(c < m)}'
}

regle_charge_seuil() { # $1 : verrou ; pose SEUIL (seuil de charge de sa réserve, vide pour un verrou ordinaire), sans fork
  SEUIL=
  case $1 in
    "$ROOMBOARD_VERROU_3") SEUIL=$ROOMBOARD_CHARGE_MAX_3 ;;
    "$ROOMBOARD_VERROU_4") SEUIL=$ROOMBOARD_CHARGE_MAX_4 ;;
  esac
}

regle_charge_reserve_ouverte() { # $1 : système, $2 : verrou ; vrai si ce verrou n'est pas une réserve, ou si la charge est sous le seuil de sa réserve
  regle_charge_seuil "$2"
  [ -z "$SEUIL" ] || regle_charge_sous "$1" "$SEUIL"
}

regle_charge_lire() { # $1 : système ; charge sur 5 min, ou rien si illisible
  if [ -r "$ROOMBOARD_CHARGE_FICHIER" ]; then
    cut -d' ' -f2 "$ROOMBOARD_CHARGE_FICHIER"
  elif [ "$1" = Darwin ]; then
    sysctl -n vm.loadavg 2>/dev/null | tr -d '{}' | awk '{print $2}'
  fi
}

# File d'attente (OH33). Un billet = un fichier `<µs>-<pid>` dans ROOMBOARD_FILE, qui contient l'heure de démarrage du pid
# (champ 22 de /proc/<pid>/stat) : un pid réutilisé par un autre processus n'est pas pris pour la passe d'origine.
# Les fonctions ne lancent aucun processus dans l'attente (sous nice 19 sur une VM chargée, un fork coûte).
regle_charge_demarrage() { # $1 : pid ; pose DEMARRAGE (heure de démarrage du processus), faux s'il n'existe pas ou s'il est mort sans être récolté (zombie)
  local s
  DEMARRAGE=
  { read -r s < /proc/"$1"/stat; } 2>/dev/null || return 1
  s=${s##*) } # après le nom du processus, qui peut contenir des espaces
  set -- $s
  case $1 in Z|X) return 1 ;; esac
  DEMARRAGE=${20}
}

regle_charge_billet_vivant() { # $1 : billet ; vrai si son pid existe encore et a l'heure de démarrage notée dans le billet
  local pid=${1##*-} note
  case $pid in ''|*[!0-9]*) return 1 ;; esac
  regle_charge_demarrage "$pid" || return 1
  { read -r note < "$1"; } 2>/dev/null || return 1
  [ -n "$DEMARRAGE" ] && [ "$note" = "$DEMARRAGE" ]
}

regle_charge_billet_poser() { # pose BILLET pour ce processus ; écrit sous un nom caché puis renomme : jamais lu à moitié
  # ARRIVEE : l'heure du premier billet de la passe, gardée quand elle rend le verrou (charge remontée) : elle retrouve son rang (OH33).
  local t=${ARRIVEE:-${EPOCHREALTIME:-}}
  t=${t//[!0-9]/} # le séparateur décimal de EPOCHREALTIME suit la locale (virgule en français)
  [ -n "$t" ] || t=$(date +%s%6N)
  ARRIVEE=$t
  mkdir -p "$ROOMBOARD_FILE"
  regle_charge_demarrage $$
  BILLET=$ROOMBOARD_FILE/$t-$$
  printf '%s\n' "$DEMARRAGE" > "$ROOMBOARD_FILE/.$t-$$" && mv -f "$ROOMBOARD_FILE/.$t-$$" "$BILLET"
}

regle_charge_mon_tour() { # vrai si mon billet est le plus ancien billet vivant ; pose AVANT (billets vivants devant le mien) ; retire les billets morts
  local b LC_ALL=C # même ordre de tri du glob dans toutes les passes, quelle que soit leur locale
  AVANT=0
  [ -e "$BILLET" ] || regle_charge_billet_poser # retiré à tort : reprend la queue
  for b in "$ROOMBOARD_FILE"/*; do
    [ -e "$b" ] || continue
    if [ "$b" = "$BILLET" ]; then [ "$AVANT" -eq 0 ]; return; fi
    if regle_charge_billet_vivant "$b"; then AVANT=$((AVANT + 1)); else rm -f "$b"; fi
  done
  return 1
}

regle_charge_rendre() { # rend le verrou pris par regle_de_charge, à la fin de l'étape Rust ; sans effet sur un verrou de l'appelant
  regle_charge_sccache_arreter # le cache ne sert qu'aux étapes Rust (OG48)
  if [ -n "${REGLE_SANS_VERROU:-}" ]; then
    return 0 # hors Linux ou sans flock : aucun verrou
  elif [ -n "${REGLE_VERROU_PRIS:-}" ]; then
    exec 9>&-
    echo "règle de charge : verrou rendu ($REGLE_VERROU_PRIS, tenu $((SECONDS - REGLE_VERROU_DEPUIS)) s)"
    unset ROOMBOARD_VERROU_TENU REGLE_VERROU_PRIS REGLE_VERROU_DEPUIS
  else
    echo "règle de charge : verrou de l'appelant, gardé jusqu'à la fin"
  fi
}

regle_charge_sccache_arreter() { # affiche les compteurs du cache, arrête le serveur de cette passe, retire le wrapper ; sans effet si cette passe n'a pas branché le cache (OG48)
  [ -n "${REGLE_SCCACHE:-}" ] || return 0
  local g=''
  command -v timeout >/dev/null && g='timeout 20' # un serveur figé ne doit pas bloquer le rendu du verrou
  $g "$REGLE_SCCACHE" --show-stats 2>/dev/null |
    grep -E '^(Compile requests executed|Cache hits|Cache misses|Cache hits rate|Non-cacheable compilations) +[0-9]' |
    tr -s ' ' | sed 's/^/règle de charge : sccache : /' || true # pipefail : aucune ligne ne doit arrêter la passe
  $g "$REGLE_SCCACHE" --stop-server >/dev/null 2>&1 || true
  unset RUSTC_WRAPPER SCCACHE_SERVER_PORT
  REGLE_SCCACHE=''
}

regle_charge_sccache() { # OG48 : pose RUSTC_WRAPPER si sccache démarre et répond ; sinon ne change rien (compilation sans cache)
  REGLE_SCCACHE=''
  [ -z "${ROOMBOARD_SANS_SCCACHE:-}" ] || { echo "règle de charge : sccache écarté (ROOMBOARD_SANS_SCCACHE), compilation sans cache"; return 0; }
  [ -z "${RUSTC_WRAPPER:-}" ] || { echo "règle de charge : RUSTC_WRAPPER déjà posé ($RUSTC_WRAPPER), laissé tel quel"; return 0; }
  local bin='' c port i
  for c in "$(command -v sccache || true)" "$HOME/.local/bin/sccache" "$HOME/.cargo/bin/sccache"; do
    if [ -n "$c" ] && [ -x "$c" ]; then bin=$c; break; fi
  done
  [ -n "$bin" ] || { echo "règle de charge : sccache absent, compilation sans cache"; return 0; }
  : "${SCCACHE_DIR:=$HOME/.cache/sccache}"
  : "${SCCACHE_CACHE_SIZE:=10G}"
  : "${SCCACHE_IDLE_TIMEOUT:=600}" # filet seulement : le serveur est arrêté au rendu du verrou ou à la sortie
  export SCCACHE_DIR SCCACHE_CACHE_SIZE SCCACHE_IDLE_TIMEOUT
  local garde=''
  command -v timeout >/dev/null && garde='timeout 60'
  # Un démarrage raté n'arrête rien : sur un port déjà pris, le serveur qui l'occupe est celui d'une autre passe.
  # Un port libre au hasard : un serveur par passe. Le serveur démarre SANS le descripteur 9 (le verrou) : un démon qui
  # le garderait ouvert retiendrait le verrou après la fin de la passe.
  for i in 1 2 3; do
    port=$((20000 + RANDOM % 20000))
    if (exec 3<>"/dev/tcp/127.0.0.1/$port") 2>/dev/null; then continue; fi
    SCCACHE_SERVER_PORT=$port $garde "$bin" --start-server >/dev/null 2>&1 9>&- || continue
    if SCCACHE_SERVER_PORT=$port $garde "$bin" --show-stats >/dev/null 2>&1 9>&-; then
      export SCCACHE_SERVER_PORT=$port RUSTC_WRAPPER=$bin
      REGLE_SCCACHE=$bin
      echo "règle de charge : cache Rust sccache ($bin, port $port, $SCCACHE_DIR, $SCCACHE_CACHE_SIZE)"
      # Arrêt à la sortie, aussi quand la passe échoue avant regle_charge_rendre ; pas d'écrasement d'un trap EXIT de l'appelant.
      [ -n "$(trap -p EXIT)" ] || trap 'regle_charge_sccache_arreter' EXIT
      return 0
    fi
    SCCACHE_SERVER_PORT=$port $garde "$bin" --stop-server >/dev/null 2>&1 9>&- || true # démarré par nous, mais muet
  done
  echo "règle de charge : sccache ne répond pas, compilation sans cache"
}

regle_charge_basse() { # $1 : système ; pose CHARGE ; vrai si la charge sur 5 min est sous ROOMBOARD_CHARGE_MAX, ou illisible (aucune attente)
  regle_charge_sous "$1" "$ROOMBOARD_CHARGE_MAX" || [ -z "$CHARGE" ]
}

regle_charge_attendre() { # $1 : système ; attend une charge sur 5 min sous ROOMBOARD_CHARGE_MAX, par tranches de ROOMBOARD_ATTENTE_S
  # Options (garde des e2e, ligne 356), posées par l'appelant devant l'appel : REGLE_PLUS = fonction qui doit aussi être vraie (elle pose PLUS_DIT,
  # redit à chaque tour) ; REGLE_LIMITE_S = délai en secondes, passé lequel l'attente rend 1 (vide : sans limite, comme avant).
  local debut=$SECONDS basse plus
  while :; do
    basse=1 plus=1
    regle_charge_basse "$1" || basse=0
    [ -z "${REGLE_PLUS:-}" ] || "$REGLE_PLUS" || plus=0 # toujours évaluée : PLUS_DIT sert aussi au message d'attente
    if [ "$basse$plus" = 11 ]; then
      if [ -z "$CHARGE" ]; then
        echo "règle de charge : charge illisible, aucune attente"
      else
        echo "règle de charge : charge sur 5 min $CHARGE < $ROOMBOARD_CHARGE_MAX, CARGO_BUILD_JOBS=${CARGO_BUILD_JOBS:-}"
      fi
      return 0
    fi
    if [ -n "${REGLE_LIMITE_S:-}" ] && [ $((SECONDS - debut)) -ge "$REGLE_LIMITE_S" ]; then return 1; fi
    if [ -z "${REGLE_PLUS:-}" ]; then
      echo "règle de charge : charge sur 5 min $CHARGE ≥ $ROOMBOARD_CHARGE_MAX, nouvel essai dans ${ROOMBOARD_ATTENTE_S} s"
    else
      echo "règle de charge : e2e en attente, charge sur 5 min $CHARGE (seuil $ROOMBOARD_CHARGE_MAX), $PLUS_DIT, nouvel essai dans ${ROOMBOARD_ATTENTE_S} s"
    fi
    sleep "$ROOMBOARD_ATTENTE_S"
  done
}

# Garde de départ des e2e (ligne 356) : `verifier.sh --e2e` ne lance son bloc e2e que si la charge sur 5 min est sous
# ROOMBOARD_E2E_CHARGE_MAX (6) et si au plus ROOMBOARD_E2E_AUTRES_MAX (1) autre e2e tourne. Les e2e se comptent par ligne de commande
# entière (motif `pgrep -fx ROOMBOARD_E2E_COMMANDE`, T1-4 : toute forme de `bash …/verifier.sh … --e2e`), sans la passe elle-même ni ses sous-shells (même ligne de commande). Un e2e plus récent que
# la passe ne compte pas : trois e2e lancés ensemble ne s'attendraient sinon tous les trois pendant 40 min. Relue toutes les
# ROOMBOARD_E2E_PAS_S (30) s, ROOMBOARD_E2E_ATTENTE_MAX_S (2400 = 40 min) au plus ; passé ce délai : refus, code 1, avec la charge et le nombre
# d'e2e vus. Les seuils 16, 10 et 12 des verrous ne bougent pas : cette condition s'y ajoute.
regle_charge_descend() { # $1 : pid, $2 : ancêtre ; vrai si $1 est $2 ou l'un de ses descendants
  local pid=$1 cle val _
  while [ -n "$pid" ] && [ "$pid" -gt 1 ]; do
    [ "$pid" = "$2" ] && return 0
    val=
    while read -r cle val _; do [ "$cle" = "PPid:" ] && break; val=; done < /proc/"$pid"/status 2>/dev/null
    pid=$val
  done
  return 1
}

regle_charge_e2e_libre() { # pose AUTRES (autres e2e plus anciens que cette passe) et PLUS_DIT ; vrai si AUTRES ≤ ROOMBOARD_E2E_AUTRES_MAX
  local p moi
  AUTRES=0
  regle_charge_demarrage $$; moi=$DEMARRAGE
  for p in $(pgrep -fx -- "$ROOMBOARD_E2E_COMMANDE" 2>/dev/null); do
    regle_charge_descend "$p" $$ && continue
    regle_charge_demarrage "$p" || continue
    if [ "$DEMARRAGE" -gt "$moi" ] || { [ "$DEMARRAGE" -eq "$moi" ] && [ "$p" -gt $$ ]; }; then continue; fi
    AUTRES=$((AUTRES + 1))
  done
  local s=''
  [ "$AUTRES" -le 1 ] || s=s # pas dans l'affectation : un `[ … ] && echo` faux ferait sortir un appelant sous `set -e`
  PLUS_DIT="$AUTRES autre$s e2e plus ancien$s en cours (au plus $ROOMBOARD_E2E_AUTRES_MAX)"
  [ "$AUTRES" -le "$ROOMBOARD_E2E_AUTRES_MAX" ]
}

regle_charge_hors_vm() { # vrai sur une machine jetable hors de la VM (ROOMBOARD_HORS_VM=1, workflows de GitHub, OJ15)
  [ "${ROOMBOARD_HORS_VM:-}" = 1 ]
}

regle_charge_e2e_attendre() { # attend le départ d'un e2e ; rend l'heure et la charge au départ ; rend 1 après la limite
  if regle_charge_hors_vm; then
    echo "règle de charge : hors de la VM (ROOMBOARD_HORS_VM=1), e2e au départ sans attente, à $(date +%H:%M:%S)"
    return 0
  fi
  : "${ROOMBOARD_E2E_COMMANDE:=([^ ]*/)?bash ([^ ]*/)?scripts/verifier[.]sh( .*)? --e2e(-complet)?( .*)?}"
  : "${ROOMBOARD_E2E_CHARGE_MAX:=6}"
  : "${ROOMBOARD_E2E_AUTRES_MAX:=1}"
  : "${ROOMBOARD_E2E_PAS_S:=30}"
  : "${ROOMBOARD_E2E_ATTENTE_MAX_S:=2400}"
  : "${ROOMBOARD_CHARGE_FICHIER:=/proc/loadavg}"
  PLUS_DIT=''
  if ! REGLE_PLUS=regle_charge_e2e_libre REGLE_LIMITE_S=$ROOMBOARD_E2E_ATTENTE_MAX_S ROOMBOARD_CHARGE_MAX=$ROOMBOARD_E2E_CHARGE_MAX \
      ROOMBOARD_ATTENTE_S=$ROOMBOARD_E2E_PAS_S regle_charge_attendre "$(uname -s)"; then
    echo "règle de charge : refus de l'e2e après ${ROOMBOARD_E2E_ATTENTE_MAX_S} s d'attente : charge sur 5 min ${CHARGE:-illisible} (il faut moins de $ROOMBOARD_E2E_CHARGE_MAX), $PLUS_DIT" >&2
    return 1
  fi
  echo "règle de charge : e2e, départ à $(date +%H:%M:%S), charge sur 5 min ${CHARGE:-illisible}, $PLUS_DIT"
}

regle_charge_verrous_defaut() { # pose les verrous par défaut (1 et 2, réserves 3 et 4 ; une réserve vidée à la main le reste)
  : "${ROOMBOARD_VERROUS:=$HOME/.cache/tmp/roomboard-build-1.lock $HOME/.cache/tmp/roomboard-build-2.lock}"
  : "${ROOMBOARD_VERROU_3=$HOME/.cache/tmp/roomboard-build-3.lock}"
  : "${ROOMBOARD_VERROU_4=$HOME/.cache/tmp/roomboard-build-4.lock}"
}

# Ligne 376 : un `verifier.sh --e2e` lancé sous un verrou de build hérité (`flock …-N.lock bash scripts/verifier.sh --e2e`) garderait ce verrou pendant l'attente
# du départ (regle_charge_e2e_attendre, 40 min au plus) et pendant les essais : regle_charge_rendre ne rend pas un verrou ouvert par l'appelant (son descripteur
# est celui du parent), et rien ne peut le lui faire rendre. Il est donc refusé dès le départ, avant toute étape. Sans verrou hérité, ou hors Linux : rien.
regle_charge_e2e_refuser_verrou_herite() {
  [ "$(uname -s)" = Linux ] || return 0
  regle_charge_verrous_defaut
  local v
  v=$(regle_charge_herite) || return 0
  echo "verifier.sh : refus de --e2e sous un verrou hérité ($v) : l'attente du départ (40 min au plus) et les essais tiendraient ce verrou et bloqueraient les autres passes. Relancer sans verrou : bash scripts/verifier.sh --e2e (il prend son verrou lui-même, le rend après les étapes Rust et attend la charge sans verrou)." >&2
  return 1
}

regle_de_charge() {
  if regle_charge_hors_vm; then
    REGLE_VERROU_PRIS='' REGLE_SANS_VERROU=1
    echo "règle de charge : hors de la VM (ROOMBOARD_HORS_VM=1), ni charge attendue, ni file, ni verrou, ni nice, ni sccache ; CARGO_BUILD_JOBS=${CARGO_BUILD_JOBS:-défaut de cargo}"
    return 0
  fi
  regle_charge_verrous_defaut
  : "${ROOMBOARD_CHARGE_MAX:=16}"
  : "${ROOMBOARD_CHARGE_MAX_3:=10}"
  : "${ROOMBOARD_CHARGE_MAX_4:=12}"
  : "${ROOMBOARD_CHARGE_FICHIER:=/proc/loadavg}"
  : "${ROOMBOARD_ATTENTE_S:=60}"
  : "${ROOMBOARD_FILE=$HOME/.cache/tmp/roomboard-build-file}"
  : "${ROOMBOARD_FILE_SONDE_S:=2}"
  : "${ROOMBOARD_FILE_TRANCHE_S:=15}"
  local os v
  REGLE_VERROU_PRIS='' REGLE_SANS_VERROU=''
  BILLET='' ARRIVEE=''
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

  local charge_attendue=''
  if [ -n "${ROOMBOARD_VERROU_TENU:-}" ]; then
    echo "règle de charge : verrou déjà tenu ($ROOMBOARD_VERROU_TENU)"
  elif [ "$os" != Linux ] || ! command -v flock >/dev/null; then
    echo "règle de charge : hors Linux ou flock absent, aucun verrou"
    REGLE_SANS_VERROU=1
  elif v=$(regle_charge_herite); then
    ROOMBOARD_VERROU_TENU="$v (hérité)"
    echo "règle de charge : verrou hérité de l'appelant, gardé ($v)"
  else
    charge_attendue=1
    # La charge s'attend AVANT la file et les verrous (OH38) : attendue verrou en main, une passe en bloquerait d'autres
    # sans rien faire. Relue une fois le verrou pris : remontée entre-temps, le verrou est rendu et la charge attendue de nouveau.
    while :; do
      regle_charge_attendre "$os"
      local -a vs=($ROOMBOARD_VERROUS) attente
      local tour=0 avant_dit=-1 tranche=$ROOMBOARD_ATTENTE_S
      # Avec la file, une seule passe attend en `flock` : par tranches courtes, pour qu'un verrou libéré ailleurs ne reste pas inoccupé.
      [ -z "$ROOMBOARD_FILE" ] || tranche=$ROOMBOARD_FILE_TRANCHE_S
      for v in "${vs[@]}" $ROOMBOARD_VERROU_3 $ROOMBOARD_VERROU_4; do mkdir -p "${v%/*}"; done
      [ -z "$ROOMBOARD_FILE" ] || regle_charge_billet_poser
      while :; do
        # File : seule la plus ancienne passe vivante tente les verrous (OH33) ; les autres sondent leur rang.
        if [ -n "$BILLET" ] && ! regle_charge_mon_tour; then
          if [ "$AVANT" -ne "$avant_dit" ]; then
            echo "règle de charge : file d'attente, $AVANT passe$([ "$AVANT" -gt 1 ] && echo s) avant la mienne"
            avant_dit=$AVANT
          fi
          sleep "$ROOMBOARD_FILE_SONDE_S"
          continue
        fi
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
        # Attente bloquante (flock -w), un verrou après l'autre : un simple sondage perdrait contre les ouvriers d'une
        # version sans file, qui attendent déjà en `flock` bloquant et sont réveillés les premiers à chaque libération.
        # Une réserve ouverte, la charge est relue : elle a pu remonter pendant l'attente.
        v=${attente[tour % ${#attente[@]}]}
        tour=$((tour + 1))
        echo "règle de charge : verrous pris (${attente[*]}), attente de $v, nouvel essai dans ${tranche} s"
        exec 9>>"$v"
        if flock -w "$tranche" 9; then
          if regle_charge_reserve_ouverte "$os" "$v"; then
            ROOMBOARD_VERROU_TENU=$v; break
          fi
          echo "règle de charge : $v ouvert, mais charge sur 5 min ≥ $SEUIL, rendu"
        fi
        exec 9>&-
      done
      [ -z "$BILLET" ] || rm -f "$BILLET"
      REGLE_VERROU_PRIS=$v
      REGLE_VERROU_DEPUIS=$SECONDS
      echo "règle de charge : verrou pris ($v)"
      regle_charge_basse "$os" && break
      exec 9>&-
      unset ROOMBOARD_VERROU_TENU REGLE_VERROU_PRIS REGLE_VERROU_DEPUIS
      echo "règle de charge : charge sur 5 min remontée à $CHARGE (≥ $ROOMBOARD_CHARGE_MAX), verrou rendu avant d'attendre la charge"
    done
  fi
  export ROOMBOARD_VERROU_TENU

  if [ -z "$charge_attendue" ]; then regle_charge_attendre "$os"; fi # verrou de l'appelant ou aucun verrou : rien à rendre, la charge s'attend ici
  regle_charge_sccache
}

if [ "${BASH_SOURCE[0]}" = "$0" ]; then
  set -euo pipefail
  regle_de_charge
  "$@"
fi
