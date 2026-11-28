# État — og73-grille-classe

Statut : en cours
Gabarit : chantier
Objectif : Livrer quatre outils de classe sur la grille (colorier des cases, copier en glissant, repère, symétrique), jouables au doigt puis au clavier, fusionnés dans main.
Avancement : —
Étage : 2 — depuis 2026-11-29 00:05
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
contre-relecture cadrage 1/2 (2e tour sauté : relecture du plan la reprend, temps) · relecture plan 0/3 · vagues sans progrès 0/2 · correctifs de fin 0/2

## Tâches
(à l'étage 2)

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
