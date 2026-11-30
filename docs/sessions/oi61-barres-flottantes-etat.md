# État — oi61-barres-flottantes

Statut : en cours
Gabarit : chantier (provisoire)
Objectif : Toutes les barres d'outils de RoomBoard deviennent des îlots flottants, déplaçables et repliables au doigt, à la souris et au clavier, la place du profil servant de place de départ.
Avancement : —
Étage : 2 — depuis 2026-11-30 18:26
Questions à Jérôme : —
Worktree : /home/adminjd/.cache/tmp/oi61-clone   Branche : feat/oi61-barres-flottantes   Base : origin/main @ e28e2e59
Cadrage : docs/plans/oi61-barres-flottantes-cadrage.md   Plan(s) : docs/plans/oi61-barres-flottantes-PLAN.md

## Référence
Complète (origin/main @ e28e2e59, `scripts/verifier.sh` hors e2e) : OK — Rust 2119 · web 7309 · cli 329
Wasm avant : principal 1 537 725 o (marge 35 139 o) · formats 2 965 126 o

## Compteurs
contre-relecture cadrage 1/2 (4 bloquants corrigés, arbitrages A-G) · relecture plan 0/3 · vagues sans progrès 0/2 · correctifs de fin 0/2

## Terminé quand
chaque barre se déplace et se replie au doigt, à la souris et au clavier · position gardée sur l'appareil · « Remettre les barres à leur place » rend celles du profil · relecture sans bloquant · `verifier.sh --e2e : OK` · PR fusionnée

## Portes
ouvertes : — · passées : porte humaine levée par le brief OI61

## Pièges trouvés
- OI60 (`origin/feat/oi60-barre-pages-etroite`) pas encore dans `main` au départ : ne toucher qu'à l'îlot de la barre Pages, pas à ses boutons.
- `verifier.sh` lit `target/` en dur : pas de `CARGO_TARGET_DIR` hors du clone.
