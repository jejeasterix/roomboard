# État — oh16-ecrire-plus-vite

Statut : en cours
Gabarit : chantier
Objectif : Jérôme pose une note collante colorée en un tap ou par une touche, et ses ronds, carrés, rectangles, triangles et flèches tracés à main levée deviennent de vraies formes.
Avancement : 12/12 tâches terminées
Étage : 4 — depuis 2026-12-05 10:58
Questions à Jérôme : —
Worktree : /home/adminjd/.cache/tmp/oh16-roomboard   Branche : feat/oh16-ecrire-plus-vite   Base : origin/main @ 26f79224
Cadrage : docs/plans/oh16-ecrire-plus-vite-cadrage.md   Plan(s) : docs/plans/oh16-ecrire-plus-vite-PLAN.md

## Référence
Complète (origin/main 26f79224, verifier.sh) : OK · cargo 2155 passés (8 ignorés) · web 8415 (396 fichiers) · cli 355 (32 fichiers)
Wasm avant : principal 1 537 727 o · formats 2 969 858 o

## Compteurs
contre-relecture cadrage 1/2 · relecture plan 1/3 · vagues sans progrès 0/2 · correctifs de fin 0/2

## Tâches
Ordre en série, worktree partagé : T1, T4, T2, T5, T3, T7, T6, T8, T9 (table complète en tête du plan).
| id | état | essais | dernier commit vert | preuve rejouée |
|----|------|--------|---------------------|----------------|
| T1 | terminée | 1/3 | 610ce86c | 5 fichiers 100 tests, straighten 65 (T01/T29 présents), tsc propre |
| T4 | terminée | 1/3 | a26fdea8 | 3 fichiers 270 tests, noms présents, tsc propre |
| T2 | terminée | 1/3 | 42d105b2 | 5 fichiers 527 tests, 10 OH16, tsc propre |
| T5 | terminée | 1/3 | f05fb9d3 | 4 fichiers 601 tests, OH16 fit ×2, tsc propre |
| T3 | terminée | 1/3 | dcd8c1d5 | 9 fichiers 1055 tests, OH16 S4/toShapeKey présents, tsc propre |
| T7 | terminée | 1/3 | d29a48be | 3 fichiers 653 tests, OH16 ×2, tsc propre |
| T6 | terminée | 1/3 | 0ca25314 | 5 fichiers 726 tests, OH16 13, tsc propre |
| T8 | terminée | 1/3 | 69581490 | 7 fichiers 694 tests, OH16 9, tsc propre, essais node --check |
| T10 | terminée (corrective, design) | 1/3 | f3589a66 | 1367 tests |
| T11 | terminée (corrective, relecture zone Note) | 1/3 | 1037ae45 | 660 tests |
| T12 | terminée (corrective, relecture zone redressement + rouges de la suite) | 1/3 | 3e62dbbb | 816 tests |
| T9 | terminée | 2/3 | 7eebb7c3 | essai OK rejoué, 9 ok — S5, 12 captures |

## Scénarios
S1 Note au doigt · S2 Note au clavier, texte réduit · S3 Redresser au doigt · S4 Convertir au clavier · S5 jeu de 29 traits

## Hypothèses à revoir
14 au cadrage, dont 5 de niveau 1 (cadrage § hypothèses).

## Terminé quand
toutes les tâches terminées · relecture adverse sans bloquant · verifier.sh --e2e : OK sur la tête intégrée · jeu de ≥ 20 traits d'essai reconnus comme attendu · essais navigateur doigt puis clavier · captures 2x · PR fusionnée dans main

## Portes
ouvertes : — · passées : —

## Pièges trouvés
- Marge Wasm du module principal déjà sous 40 Ko avant le chantier (1 537 727 o, plafond 1 572 864, marge 35 137 o) : aucun Rust dans ce chantier, elle ne bouge pas.
- Le texte logé des cases du Tableau ne réduit jamais sa police (prémisse du brief démentie, cadrage D29) ; la Note est un rectangle reconnu par son couple fond/trait (isNote).
- La touche N est prise par la Calculatrice (OH12, shortcuts.ts:122) : la Note doit prendre une autre touche.
- verifier.sh lit target/ en dur : pas de CARGO_TARGET_DIR (target/ du clone, propre à ce chantier).

## Choix tranchés en exécution
- T2 : `ToolContext.runItems` ajouté au lieu d'élargir `runAll` (élargir cassait les faux `runAll` de 6 tests hors zone).
- T2 : un trait dont le lien de case est refusé est posé libre mais pas redressé.
- T2 : pas de relecture immédiate du concepteur-critique ; la relecture adverse de fin couvre tout le diff (gain de temps, brief : une relecture adverse avant la livraison).
- T3 : traits groupés, logés en case ou porteurs d'un lien restent des traits, message « Trait groupé, logé dans une case ou porteur d'un lien : il reste un trait. » (aucune commande n'ajoute un élément à un groupe existant).
- T3 : sélection mélangée : les traits convertibles changent, les autres restent, en une étape d'annulation.
- T7 : sections « Redresser les formes » et couleur de note ouvertes par défaut dans le panneau.
- T8 : six gestes dans l'Aide « Note et formes » (dont « Écrire dans la note » et « Convertir en forme »).
- T10 (corrective, revue de design impeccable) : note sélectionnée → panneau « Couleur de la note » (fond et trait changés ensemble, une étape) ; plancher du texte de note 12 → 16 ; côtés à ≤ 4° des axes ramenés à 0/90° (trait T30) ; case dessinée ; pastilles en 2 × 2 (retouche CSS 5dd54303).

## Clôture
- Relecture adverse en deux zones : aucun bloquant, constats corrigés (T11, T12).
- simplify : 11 faites, 1 abandonnée (boxOf → ringBox), 9 écartées (voir PR).
- e2e 2 : rouge sur personnalisation-2-retours (inventaire des sections du Stylo) → allongé ; e2e 3 en cours.
- Wasm après : principal 1 537 727 o, formats 2 969 858 o (inchangés).
