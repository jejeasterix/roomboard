# État — oh45-instruments

Statut : en cours — tout est poussé ; reste : e2e final sur la tête (en file depuis 10:57 : charge ≥ 6 ou deux autres e2e à chaque relevé de 5 min), puis PR prête, fusion --no-ff, ménage
Gabarit : chantier (provisoire)
Objectif : Livrer la règle, l'équerre, le rapporteur et le compas, jouables au doigt puis au clavier, rangés dans l'onglet « Maths » de la boîte « Outils de classe ».
Avancement : 14/14 tâches terminées
Étage : 4 (clôture, tour 3) — depuis 2026-11-29 10:58
PR : https://github.com/jejeasterix/roomboard/pull/115 (brouillon)
Questions à Jérôme : —
Worktree : vm-bureau:~/.cache/tmp/oh45-wt (git, builds, tests) · copie d'édition : Mac ~/.cache/tmp/oh45-mac (envoi par ~/.cache/tmp/oh45-vm.sh)   Branche : feat/oh45-instruments   Base : origin/main @ c30c1c78
Cadrage : docs/plans/oh45-instruments-cadrage.md   Plan(s) : docs/plans/oh45-instruments-PLAN.md

## Référence
Complète (origin/main c30c1c78, verifier.sh sans e2e) : OK · apps/web 5775 · apps/cli 298 · cargo vert · module Wasm 1 465 002 o (plafond 1 572 864, marge 107 862) · module formats 2 809 539 o (plafond 3 145 728)

## Compteurs
contre-relecture cadrage 1/2 (2 bloquants, 7 à corriger : corrigés) · relecture plan 0/3 (sautée pour tenir la borne : relecture adversariale du diff à la clôture) · vagues sans progrès 0/2 · correctifs de fin 0/2

## Tâches
| id | dépend | lancement | état | commit | preuve rejouée |
|----|--------|-----------|------|--------|----------------|
| T1 | — | seul | terminée | 8c189408 | instruments + grid-walk : 32 verts |
| T2+T3 | T1 | ensemble (engine.ts) | terminées | 210671fe, 2e392d05 | engine + zone-s6-banc : 291 verts |
| T4 | T1 | seul | terminée | 04ddf7d7 | keys, shortcuts, HelpPanel, present, PresentLayer : 121 verts |
| T5 | T2,T3 | seul | terminée | fc48107c, a3fa9e51 | instruments + device-settings : 55 verts ; suite web 5 833 |
| T6-T9 | T5 | par deux | terminées | 2e7acdbb, 2da2f73c, cf68698e, ff4a53ba | instruments : 58 verts |
| T10 | T4,T6-T9 | seul | terminée | 28e3037d, ecd61c6d | InstrumentLayer + pointer-gesture : 37 verts |
| T11 | T10 | seul | terminée | c7a1196f | InstrumentBar + rb-css + vocabulaire : 397 verts |
| T12 | T1 | seul | terminée | 1b791d79 | class-tools, ClassToolsSheet, toolbar, icons, profile-edit : 143 verts |
| T13 | T10-T12 | seul | terminée | 03b1f05c | instrument-host, board-session, App : 186 verts ; suite web 5 918 |
| T14 | T13 | seul | terminée | 70bfef8d, e81f2c0c, 78524667, 126bbfed, eed6ea89, 90276190 ; finition 5679da51, f35eae59, ca8b266a ; 66e412c6 | instruments-navigateur : OK seul (56 s, charge 5,48) |
| fusion main | — | — | faite | bd286722 | web 6 185 verts |
| relecture + simplify | — | — | faites | d6fa4e4c, e46aa3d1, c11416da | web 6 188 verts |

## Terminé quand
toutes les tâches terminées · relecture sans bloquant · verifier.sh --e2e OK sur la tête intégrée · essai navigateur des quatre instruments au doigt puis au clavier · captures 2x · fusion --no-ff dans main poussée

## Cadrage
34 décisions, 6 décisions d'architecture, 21 hypothèses à revoir (9 de niveau 1), 29 modules à réutiliser ou étendre, 11 tâches conseillées.
S1 La règle au doigt · S2 Deux instruments, deux doigts, grille · S3 Rapporteur et compas · S4 Tout au clavier · S5 Profil, poste, hors zone et netteté

## Portes
ouvertes : — · passées : départ (PR 102 fusionnée, dd1d7125 dans origin/main)

## Pièges trouvés
- e2e 1 (c11416da, 10:46) : tout vert sauf GC9 de l'essai OH45, qui comparait les tailles Wasm à des valeurs fixes ; la fusion de main avait changé le cœur (1 473 761 o). 66e412c6 vérifie la marge (40 Ko sous 1,5 Mo).
- Annulation : le bloc d'étapes d'instrument n'était recalé que d'une étape quand une étape du document était défaite (trouvé par l'essai, 126bbfed).
- Chromium ignore touch-action sur un chemin SVG : posé sur le svg racine.
- c7a1196f (T11) porte « Co-Authored-By: Claude Sonnet 5.5 » : déjà poussé, non réécrit (pas de --force).
- Lucide n'a pas de « protractor » : icône du rapporteur dessinée dans la même grille.
- Tour 1 coupé pendant T6-T9 : seul un ruler.test.ts partiel est resté sur le Mac, rien sur la VM.
- T4 : `.rb-help-touch` (colonne « doigt » de l'Aide) sans style dans rb.css : à poser en T13.
- Prémisses démenties : la boîte n'a pas d'onglets (champ `tab` à ajouter) ; snap_point l. 316 et interdit en direct (0337, passer par magnet.ts) ; annulation = pile TS du moteur (engine.ts:876), pas history.rs ; Ctrl+flèches pris hors contexte (Disposition) ; present.ts et PresentLayer.tsx captent flèches et Tab.
- Chantiers sur les mêmes fichiers : PR 111 (OG73, fort : App.tsx, HelpPanel.tsx, shortcuts.ts, keys.ts, engine.ts, toolbar-host.ts, icons.ts, rb.css, verifier.sh) ; PR 99 et 109 (moyen) ; PR 112 (faible) ; chapitre 5 lots B-F (class-tools.ts, ClassToolsSheet.tsx).
- verifier.sh lit target/ en dur : pas de CARGO_TARGET_DIR (le dossier target/ du worktree est déjà à OH45).
