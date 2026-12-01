# État — oi61-barres-flottantes

Statut : clos — PR #149 fusionnée (e2e n° 5 vert, tête b0ea695e)
Gabarit : chantier (provisoire)
Objectif : Toutes les barres d'outils de RoomBoard deviennent des îlots flottants, déplaçables et repliables au doigt, à la souris et au clavier, la place du profil servant de place de départ.
Avancement : 6/6 tâches terminées
Étage : 4 — depuis 2026-11-30 20:30
Questions à Jérôme : —
Worktree : /home/adminjd/.cache/tmp/oi61-clone   Branche : feat/oi61-barres-flottantes   Base : origin/main @ e28e2e59
Cadrage : docs/plans/oi61-barres-flottantes-cadrage.md   Plan(s) : docs/plans/oi61-barres-flottantes-PLAN.md

## Référence
Complète (origin/main @ e28e2e59, `scripts/verifier.sh` hors e2e) : OK — Rust 2119 · web 7309 · cli 329
Wasm avant : principal 1 537 725 o (marge 35 139 o) · formats 2 965 126 o

## Compteurs
contre-relecture cadrage 1/2 (4 bloquants corrigés, arbitrages A-G) · relecture plan sautée (borne de 4 h) · relecture adverse du diff 1 (0 bloquant, 3 majeurs corrigés) · vagues sans progrès 0/2 · correctifs de fin 0/2

## Terminé quand
chaque barre se déplace et se replie au doigt, à la souris et au clavier · position gardée sur l'appareil · « Remettre les barres à leur place » rend celles du profil · relecture sans bloquant · `verifier.sh --e2e : OK` · PR fusionnée

## Portes
ouvertes : — · passées : porte humaine levée par le brief OI61

## Pièges trouvés
- OI60 (`origin/feat/oi60-barre-pages-etroite`) pas encore dans `main` au départ : ne toucher qu'à l'îlot de la barre Pages, pas à ses boutons.
- `verifier.sh` lit `target/` en dur : pas de `CARGO_TARGET_DIR` hors du clone.

## Tâches
| id | état | commits |
|----|------|---------|
| T1 calculs de place | terminée | ddf892e5, 503e6e7e |
| T2 island-motion | terminée | 35af42ec, 9bb45987 |
| T3 bandes, remise | terminée | b9931db7, 7196c51b, f97869b5 |
| T4 options | terminée | 15385634, 7e7006ab |
| T5 design, Aide | terminée | 4eb6c9c2, 26e174e3 |
| T6 essai, captures | terminée | e36c1b5b…ccb8fa0c, correctifs 21c68656…aa9b5a15, 4e34d5bc, 18bfbd64 |
| relecture | terminée | 197079e2…63323b08 ; simplify da50fe45 |

PR : #149. Fusions de main : fc5cee19 (OI60), 0ca82a46 (OI76).

## Reprise (tour 2, 30/11 22:00)
- OG79 réglé (point de `personnalisation-3-suite` à [440, 262]) ; `bars-reset` ajouté à `CATALOG_ADDITIONS` (test `profile-upgrade.test.ts`).
- Essais 13 à 73 rejoués seuls : 12 rouges causés par le lot, tous corrigés et verts seuls (3 défauts de code : panneau Grille, sélecteur de couleur, barre du rideau ; 9 attendus D14 bis ou D6).
- `origin/main` intégré (OH48, OI86) ; `nombres` et `instruments` verts seuls.
- e2e n° 4 (23:01, charge 3,74, 0 autre e2e, c7e9f7d6) : rouge au vitest web, `CoverLayer.test.tsx` (attendu `keepOut = []`, changé par le correctif du rideau) ; ajusté, suite web 7580 verte.
- À faire : e2e n° 5 dès charge < 6, puis fusion.

## Tour 3 (01/12)
- G10 (`grille école`) : pied collé du panneau Grille sur la rangée « Appliquer à » quand le panneau défile ; `scroll-padding-block-end: 144px`, borne `- 16px` comme son conteneur. Six essais de grille verts seuls.
- Relecture adverse des changements du tour 2 : 0 bloquant ; majeur `pickerFloor` (îlot proche du haut) corrigé ; mineur Grille corrigé ; mineur OH29 consigné.
- e2e n° 5 : 00:23, charge 5,96, 0 autre e2e, tête b0ea695e — vert (01:20).
