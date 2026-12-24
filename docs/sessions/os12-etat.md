# État — os12

Statut : en cours
Gabarit : courte
Objectif : Un gros document, une longue vidéo ou une grande photo ne font plus échouer RoomBoard sans avis.
Avancement : 0/4 tâches terminées
Étage : 3 — depuis 2026-12-24 10:30
Questions à Jérôme : —
Worktree : /home/adminjd/taches/os12 (clone)   Branche : feat/os12-yrs   Base : origin/main @ 9fbf8ba8
Cadrage : docs/plans/os12-memoire-cadrage.md

## Compteurs
correctifs de fin 0/2

## Tâches
| id | dépend | fichiers touchés | qui | état | preuve |
|----|--------|------------------|-----|------|--------|
| T1 | — | vendor/yrs, Cargo.toml, decode.rs, undo_reload.rs | session | relecture | 2 tests rouges puis verts ; 160 processus × 200 séances ; `verifier.sh : OK` (module Wasm 1 520 711 o) |
| T2 | — | H16 : écriture par morceaux | session | à faire | — |
| T3 | — | E3-6, U3-4 : vidéo | session | à faire | — |
| T4 | — | E3-7, W2-6, E3-5 | session | à faire | — |

## Pièges trouvés
- 7 tests de la suite de `yrs` lisent des fichiers que la crate publiée ne porte pas : rouges aussi sans correctif.
