# État — og89-boardlist

Statut : en cours
Gabarit : courte
Objectif : Le flux BoardList porte polygone rempli, alignement du texte, format de page, `<path>` et coins arrondis, pour que les imports PDF et Office arrivent en objets éditables fidèles.
Avancement : 4/6 tâches terminées
Étage : 3 (vague 3) — depuis 2026-11-28
Lot : —
Tâche : —
Questions à Jérôme : —
Worktree : /home/adminjd/projets/roomboard-wt/og89-boardlist   Branche : feat/og89-boardlist   Base : origin/main @ dcc93ce1
Branche principale locale au lancement : (dossier principal derrière de 4, non touché)
Cadrage : docs/plans/og89-boardlist-cadrage.md   Plan(s) : docs/plans/og89-boardlist-PLAN.md

## Référence
Rapide : incluse dans la complète
Complète (origin/main dcc93ce1, `verifier.sh --e2e`, tâche de fond) : non jouée : lanceur arrêté à 90 min sans jamais obtenir un verrou (OG70, OG87, lot2b) ; un rouge de la tête intégrée sera rejoué sur origin/main

## Compteurs
contre-relecture cadrage 1/2 (aucun bloquant, 7 constats intégrés) · relecture plan 1/3 (aucun bloquant, 4 constats intégrés) · vagues sans progrès 0/2 · correctifs de fin 0/2

## Tâches
| id | dépend | fichiers touchés | worktree | état | essais | dernier commit vert | preuve rejouée |
|----|--------|------------------|----------|------|--------|---------------------|----------------|
| T1 | — | board.rs, board/write.rs, board/read.rs (littéraux), flipchart/read.rs, tests/board_roundtrip.rs | (retiré) | terminée | 1/3 | c5750e79 | 4 tests ciblés ok, revue parité : 56 flux identiques |
| T2 | — | platform/board-list.ts(+test), app/board-io.ts (bras provisoire) | (retiré) | terminée | 1/3 | 6be31656 | 36 tests board-list+board-io |
| T3 | T1 | board/read.rs, tests/board_roundtrip.rs | (retiré) | terminée | 1/3 | e6ed0383 | fmt, clippy, 4 ciblés, crate 172+19+4+6 |
| T4 | T2 | app/board-io.ts(+test) | (retiré) | terminée | 1/3 | 3fcc98f9 | 44 tests, 1 M sommets 289 ms |
| T5 | T3,T4 | apps/cli/src/formats.ts(+test), fabriques/tableaux.mjs, cli-essai.mjs, docs usage-c13 PLAN | og89-boardlist--T5 | en cours (build Wasm en attente de verrou) | 0/3 | — | — |
| T6 | T5 | docs/essais/og89-boardlist.md, hors dépôt ~/.cache/tmp/og89-* | — | à faire | 0/3 | — | — |

## Terminé quand
toutes les tâches terminées · double relecture sans bloquant · `verifier.sh --e2e : OK` sur la tête intégrée · prototype OG58 sans `assemble.mjs` · tigre SVG en dialecte iwb → polygones remplis · empreinte S6 inchangée ou documentée · PR fusionnée par `git merge --no-ff` + push

## Décisions prises en route
- Écrivain .iwb : `text-align="end"` (SVG Tiny 1.2) au lieu de `right` ; le lecteur accepte les deux.
- reducePolygon : pré-décimation par paquets O(n) avant RDP itératif (revue T4 : 50 s à 1 M sommets sinon).

## Hypothèses à revoir
15 hypothèses dont 4 de niveau 1 (H1-1 rayon du cœur, H1-2 portrait si h/l ≥ 1,25 hors .notebook, H1-3 ~11 .iwb changent, H1-4 trous remplis) — voir cadrage
Scénarios : S1 parité flux · S2 SVG à path → state · S3 pdf2rb + convert sans assemble · S4 corpus 55 .iwb + 6 .notebook avant/après · S5 verifier --e2e et tailles

## Hors périmètre
—

## Portes
porte humaine levée par le brief (aucune question ne parvient à Jérôme)

## Pièges trouvés
- Prémisses démenties : cœur déjà prêt (polygone rempli, coins fixes, alignement, portrait) ; S6 ne prouve rien sur les .iwb (preuve = corpus S4) ; assemble.mjs reste pour les tableaux PPTX ; pas de tigre au dépôt.
- Chantiers sur les mêmes fichiers : OG70 (feat/flipchart-grille, code 9 du flux, board.rs/read.rs/write.rs/board-list.ts/board-io.ts), PR #85 et personnalisation-2-outils-m4 (board-io.ts, cli-essai.mjs), PR #82 (cli-essai.mjs).
- Verrous de build souvent pris par OG70/OG87.

## Notes du coffre à poser
—
