# État — oh16-ecrire-plus-vite

Statut : en cours
Gabarit : chantier
Objectif : Jérôme pose une note collante colorée en un tap ou par une touche, et ses ronds, carrés, rectangles, triangles et flèches tracés à main levée deviennent de vraies formes.
Avancement : 0/9 tâches terminées
Étage : 3 (série) — depuis 2026-12-05 08:32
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
| T1 | à faire | 0/3 | — | — |
| T4 | à faire | 0/3 | — | — |
| T2 | à faire | 0/3 | — | — |
| T5 | à faire | 0/3 | — | — |
| T3 | à faire | 0/3 | — | — |
| T7 | à faire | 0/3 | — | — |
| T6 | à faire | 0/3 | — | — |
| T8 | à faire | 0/3 | — | — |
| T9 | à faire | 0/3 | — | — |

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
