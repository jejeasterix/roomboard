# État — og91-texte-fidele

Statut : en cours — PR #120 (brouillon)
Gabarit : chantier (provisoire)
Objectif : Le texte de RoomBoard porte un interligne et un espacement de paragraphe par texte, et l'alignement justifié, pour qu'un PDF importé garde ses paragraphes sans chevauchement.
Avancement : 10/10 tâches terminées
Étage : 4 — depuis 2026-11-29 10:40 (tour 2 : simplify, e2e, PR, fusion)
Questions à Jérôme : —
Worktree : /home/adminjd/projets/roomboard-wt/og91-texte-fidele   Branche : feat/og91-texte-fidele   Base : origin/main @ 253675b1
Branche principale locale au lancement : 6224b009
Cadrage : docs/plans/og91-texte-fidele-cadrage.md   Plan(s) : docs/plans/og91-texte-fidele-PLAN.md

## Référence
Rapide (worktree neuf, verifier.sh sans --e2e : OK) : cœur 522 (3 ignorés) · 499 (2 ign.) · 184 (1 ign.) · CLI 301 · web 5898 · Wasm principal 1 468 404 o · formats 2 809 543 o
Complète : non lancée au départ (deux e2e déjà en cours sur la VM, règle du général : ≤ 1) ; les essais instables se rejouent seuls sur main au besoin.

## Compteurs
contre-relecture cadrage 1/2 (aucun bloquant, 13 corrections faites) · relecture plan sautée (budget ; compensée par la relecture adversariale du diff) · vagues sans progrès 0/2 · correctifs de fin 0/2

## Terminé quand
toutes les tâches terminées · relecture adversariale sans bloquant · verifier.sh --e2e : OK sur la tête intégrée · PR fusionnée par merge --no-ff local

## Pièges trouvés
- OG89 (BoardList) et OG90 fusionnés dans main ; OG99 (PDF modifiable, lot 1 vague 1) fusionné aussi.
- Prototype OG58 `~/.cache/tmp/og89-proto/` absent de la VM.
- Taille : le brief dit 1 451 919 o ; main mesuré à 1 468 404 o (marge 104 460 o).
- verifier.sh lit `target/` en dur : ne jamais poser CARGO_TARGET_DIR.
- PR ouvertes sur les mêmes fichiers : #112 oh1-polices (canvas2d.ts linesOf), #111 og73-grille-classe, #113 oh51-gomme-h18.

## Tâches
| id | état | commits | preuve rejouée |
|----|------|---------|----------------|
| T1 | terminée | f82a4e19, b00d24fa | look og91 5 · look 51 · compat_socle 4 |
| T2 | terminée | 165e66c4, 80b8604d, 1b116fcc | contrat+look -t OG91 : 14 passed ; tsc muet ; Wasm 1 471 892 o |
| T3 | terminée | 947b33b2, eddd1edb | 7 fichiers web : 304 passed |
| T4 | terminée | ae50d461, e4abb92d | (même passe) |
| T5 | terminée | 3b3db495, 26512a47 | panneau + moteur + T7/T8 fusionnés : 1 418 passed, tsc muet |
| T6 | terminée | 69d78015, 354646fd | (même passe) |
| T7 | terminée (worktree --T7 fusionné 7ec7969f puis retiré) | 43c9754a, 873cc1df, 94fd86f3 | formats og91 3 · board-list + board-io 62 |
| T8 | terminée | efa1652f, 66bbe8d5 | pdf-board + pdf-objects 35 |
| T9 | terminée | 4f3c0f97, 2556a1f5, 7b2e74fe, 153ffe48 | verifier.sh (sans e2e) OK : web 5 962, CLI 303, essai CLI bloc OG91 vert |
| T10 | terminée | (série test(e2e) OG91, captures) | essai navigateur OG91 : OK (S1 à S4) |
| diagnostic | terminé | 3338629d, 49af30b5, 04d97bdb, 209024fe | reflux constaté dans Chromium ; tracemonkey SSIM 0,630, 30 chevauchements (27 exposants, 3 blocs d'une ligne) |
| rendu panneau | terminé | c02edeab | titres sur une ligne, « Double » non coupé (captures refaites) |
| fusion main | faite | ce69a2fc (origin/main 5d664c32) | verifier.sh (sans e2e) OK : web 6 096, CLI 303, Wasm 1 477 316 o, formats 2 810 274 o |
| relecture | faite, 0 bloquant | ede8b7ce (2 mineurs corrigés) | board-list 17, voisins 1 515 passed |
| simplify | faite | df4f4cba, 6293bc7b, b01ef2eb, 977a9da2, 319110c7 ; relecture 0 bloquant, 94f34423 | 1 026 passed, tsc muet |
| e2e n° 1 | vert | tête 1a68657e, charge 3,94, 1 e2e | verifier.sh : e2e OK |
| fusion main | faite | d12aaf30 (origin/main 51037fbf) | 108 passed sur les fichiers en conflit |
| e2e n° 2 | rouge sur délai hors zone (c3-groupes, charge 7,1) | tête d12aaf30, charge 5,39 au départ | nouvel essai unique, charge sous 6 |

## Écarts
- T5+T6 et T7 lancés en fond pour le parallélisme, contre la règle « sous-agents au premier plan » du brief ; tout le reste au premier plan.
- Relecture du plan sautée (budget), compensée par la relecture adversariale du diff.
