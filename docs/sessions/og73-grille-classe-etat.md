# État — og73-grille-classe

Statut : en cours
Gabarit : chantier
Objectif : Livrer quatre outils de classe sur la grille (colorier des cases, copier en glissant, repère, symétrique), jouables au doigt puis au clavier, fusionnés dans main.
Avancement : 16/20 tâches terminées (L1, L2, L3 fusionnés dans la branche ; L4 : T17 en cours, T18-T20 à faire)
Étage : 3 (lot L4) + e2e de L1-L3 — depuis 2026-11-29 03:05
Lot : —
Tâche : —
Questions à Jérôme : —
Worktree : /home/adminjd/projets/roomboard-wt/og73-grille-classe   Branche : feat/og73-grille-classe   Base : origin/main @ 5652cfcf
Branche principale locale au lancement : 5652cfcf
Cadrage : docs/plans/og73-grille-classe-cadrage.md   Plan(s) : docs/plans/og73-grille-classe-PLAN.md

## Référence
Rapide : non lancée à part (la suite complète la couvre).
Complète (origin/main 5652cfcf, ~/.cache/tmp/og73-ref-e2e.log) : cargo 1853 réussis, 0 échec ; apps/cli 285 réussis, 5 échecs par délai sous charge (pdf, pdf-node, model3d, main S2 : hors zone, OH38) ; arrêt avant e2e.
Web (vitest seul, ~/.cache/tmp/og73-ref-web.log) : 5250 réussis, 6 ignorés ; 1 échec par délai du hook beforeAll de vocabulaire.test.ts (charge).
Wasm avant : principal 1 459 713 o (plafond 1 572 864, marge 113 151) ; formats 2 802 323 o (plafond 3 145 728).

## Compteurs
contre-relecture cadrage 1/2 (2e tour sauté : relecture du plan la reprend, temps) · relecture plan 1/3 (L1-L2 relus ; T12-T20 en 2e tour) · vagues sans progrès 0/2 · correctifs de fin 0/2

## Tâches
Table complète : en tête du plan. Terminées : T1 (c7a7e5ba, 6 tests cells_ rejoués), T3 (fc99a41d, 66 tests rejoués) — fusionnées (2c4f0ef9).
Terminées et fusionnées : T1-T16, T15b (correctif rangée 820 px, comptes d'icônes et de la barre). origin/main intégré deux fois (OH12 0a5af6ff ; OG72 + OG93 9663cf3c). T17 : 3 commits dans og73-grille-classe--T17 (6c3f678e), preuve non rejouée.

## Amendements au plan (relecture 1, portés dans les prompts)
- B1 → T2 : Geom d'un fill cells = boîte de tous les anneaux (query.rs:218-224, fake-core.ts:1044) + tests bounds union.
- B2 → T6 : la file image-fill reçoit un plan évalué à l'exécution (() => Command[]) + test « A et B gardés ».
- B3 levé : rejeu montre fill::tests::cells_ ×5 + query::tests::cells_ ×1.
- M1 levé : cellCenter = milieu de la boîte (rapport T3).
- M2 → T10 : rangées (lignes, portée) : flèche horizontale [±n,0] + test.
- M3 → T11 : Wasm copié dans chaque worktree de tâche ; rouge S3 sur une construction d'avant T9-T10.
- Mineurs : T4 ≥ 10 tests ; T5 ne saute que paintElement ; T8 S1 par le Créateur (Grands carreaux = OG72).

## Terminé quand
C2, C6, C7 (et C4 si G6 d'OG72 est dans main) jouables au doigt puis au clavier dans l'essai navigateur · captures 2x · double relecture sans bloquant · verifier.sh --e2e OK sur la tête intégrée · PR fusionnée dans main par merge --no-ff local.

## Hypothèses à revoir
Cadrage : 40 décisions, 19 hypothèses dont 10 de niveau 1 (H1-1…H1-10). Lots L1 C2 · L2 C6 · L3 C7 · L4 C4 (attend OG72).
Scénarios : S1 cases carreaux · S2 isométrique/pointé, aimant coupé · S3 copier en glissant + Ctrl+D · S4 Symétrique + Cacher/Montrer · S5 Repère, points A/B, origine, aller-retour.

## Hors périmètre
—

## Portes
ouvertes : — · passées : porte humaine levée par le brief (aucune question à Jérôme).

## Pièges trouvés
- Prérequis : OG71 (PR 94) dans main ; OG72 (PR 93, feat/grille-ecole) ouverte, pas encore dans main au lancement → C4 attend.
- Prémisses démenties : C4 sans champ neuf (kind "axes" gardé par le Rust) ; seul champ neuf `cells` sur fill ; aucun appui long sur un dessin dans Sélection ; Ctrl+D décale (10,10) non aimanté ; « Cacher » inexistant → opacité étendue au fill (Rust L3).
- Chantiers voisins sur mêmes fichiers : PR 93 (OG72), 102 (OH12), 90 (barre d'objet), 92, 100 (fill_element.rs, hit_test), 99, 103.
- verifier.sh lit target/ en dur : ne pas poser CARGO_TARGET_DIR.
- OH12 (feat/oh12-outils-classe, laser, encre) tourne à côté : autres fichiers, à intégrer avant fusion.
