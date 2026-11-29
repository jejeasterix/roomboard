# État — og91-texte-fidele

Statut : en cours
Gabarit : chantier (provisoire)
Objectif : Le texte de RoomBoard porte un interligne et un espacement de paragraphe par texte, et l'alignement justifié, pour qu'un PDF importé garde ses paragraphes sans chevauchement.
Avancement : —
Étage : 2 — depuis 2026-11-29 08:15
Questions à Jérôme : —
Worktree : /home/adminjd/projets/roomboard-wt/og91-texte-fidele   Branche : feat/og91-texte-fidele   Base : origin/main @ 253675b1
Branche principale locale au lancement : 6224b009
Cadrage : docs/plans/og91-texte-fidele-cadrage.md   Plan(s) : docs/plans/og91-texte-fidele-PLAN.md

## Référence
Rapide (worktree neuf, verifier.sh sans --e2e : OK) : cœur 522 (3 ignorés) · 499 (2 ign.) · 184 (1 ign.) · CLI 301 · web 5898 · Wasm principal 1 468 404 o · formats 2 809 543 o
Complète : non lancée au départ (deux e2e déjà en cours sur la VM, règle du général : ≤ 1) ; les essais instables se rejouent seuls sur main au besoin.

## Compteurs
contre-relecture cadrage 1/2 (aucun bloquant, 13 corrections faites) · relecture plan 0/3 · vagues sans progrès 0/2 · correctifs de fin 0/2

## Terminé quand
toutes les tâches terminées · relecture adversariale sans bloquant · verifier.sh --e2e : OK sur la tête intégrée · PR fusionnée par merge --no-ff local

## Pièges trouvés
- OG89 (BoardList) et OG90 fusionnés dans main ; OG99 (PDF modifiable, lot 1 vague 1) fusionné aussi.
- Prototype OG58 `~/.cache/tmp/og89-proto/` absent de la VM.
- Taille : le brief dit 1 451 919 o ; main mesuré à 1 468 404 o (marge 104 460 o).
- verifier.sh lit `target/` en dur : ne jamais poser CARGO_TARGET_DIR.
- PR ouvertes sur les mêmes fichiers : #112 oh1-polices (canvas2d.ts linesOf), #111 og73-grille-classe, #113 oh51-gomme-h18.
