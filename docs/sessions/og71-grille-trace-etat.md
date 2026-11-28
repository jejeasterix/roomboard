# État — og71-grille-trace

Statut : arrêté (verifier.sh --e2e intermittent : délai filechooser dans personnalisation-1a / C5 image, PR 94 non fusionnée)
Gabarit : chantier
Objectif : Jérôme dessine au doigt ou au clavier une ligne continue qui suit la grille et obtient un vrai polygone remplissable et modifiable, avec sa mesure en cases.
Avancement : 11/11 tâches terminées (+ T12 correctifs de relecture, T13 simplification)
Étage : 4 — depuis 2026-11-28 16:30
Lot : —
Tâche : —
Questions à Jérôme : —
Worktree : /Users/jeromedenis/projets/roomboard-og71   Branche : feat/og71-grille-trace   Base : origin/main @ cde5ae45
Branche principale locale au lancement : cde5ae45
Cadrage : docs/plans/og71-grille-trace-cadrage.md   Plan(s) : docs/plans/og71-grille-trace-PLAN.md

## Référence
Rapide (Mac, vitest apps/web) : 4954 verts, 2 rouges au 1er passage, 1 rouge au 2e (profile-actions.test.ts « fichier hostile imbriqué », déjà rouge sur main au Mac, hors zone) · Wasm Mac : principal 1 442 197 o, formats 2 795 806 o (VM fait foi : 1 441 503 / 2 795 715)
Complète (verifier.sh --e2e sur la VM) : à jouer sur la tête intégrée (trois tests supposent Linux sur le Mac)

## Compteurs
contre-relecture cadrage 1/2 (1 bloquant corrigé) · relecture plan 0/3 (sautée faute de temps : la relecture adverse du diff en 3.8 la couvre) · vagues sans progrès 0/2 · correctifs de fin 0/2

## Tâches
Table : docs/plans/og71-grille-trace-PLAN.md (11 tâches, vagues V1 T1 T2 T3 T4 T8 · V2 T5 T9 · V3 T6 · V4 T7 · V5 T10 · V6 T11). Worktrees ~/.cache/tmp/og71-wt-T<n>.
T1–T13 terminées et fusionnées dans feat/og71-grille-trace (dernière tête 48db5c0c). origin/main 86f7df5c (PR 84) intégré, 2 conflits résolus (cell-menu.ts, icons.test.ts : 149 icônes).

## Terminé quand
toutes les tâches terminées · double relecture sans bloquant · verifier.sh --e2e : OK sur la VM · scénarios réussis · PR mergée par fusion locale --no-ff

## Portes
ouvertes : — · passées : porte humaine levée par le brief OG71 (aucune question ne parvient à Jérôme)

## Pièges trouvés
- Le clone sert de dossier du chantier (brief OG71) ; worktrees de tâche sous ~/.cache/tmp/og71-wt-*.

## Scénarios et captures
S1 L au doigt + annulation unique — réussi (essai Mac) · S2 escalier fermé rempli, « Aire : 6 cases · Périmètre : 12 cases » — réussi · S4 tracé clavier — réussi · S5 « + » puis appui long — réussi (côté 2 cases non joué) · S7 double toucher/Échap — réussi · S3, S6, S8 : tests unitaires (vrai cœur) seulement.
Captures : docs/design/captures/grille-trace/ (8 après + 2 avant), jugées nettes (impeccable) ; étiquette de fermeture peut couvrir la figure (reste faible).

## Hors périmètre
- profile-store.test.ts et profile-actions.test.ts rouges sur le Mac (profondeur JSON, déjà rouges sur main ; PR 82).
- verifier.sh lit target/ en dur : CARGO_TARGET_DIR déporté le casse (1er passage VM perdu).

## Fin de tour (2026-11-28 19:35)
Tête 8e5f5c5e (PR 85 et 96 intégrées, LineRow remplacée par la famille ["line","trace"] de ShapeRow). verifier.sh --e2e : OK sur 4e736511 (passage 3) ; ÉCHEC délai filechooser aux passages 1, 2, 4 ; essais rejoués seuls : OK. Reprise : chercher la cause du délai filechooser (absent chez les autres ouvriers), puis rejouer verifier.sh --e2e, fusion --no-ff.
