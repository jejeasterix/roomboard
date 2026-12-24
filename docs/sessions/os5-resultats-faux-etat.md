# État — os5-resultats-faux

Statut : en cours
Gabarit : chantier
Objectif : les calculs, alignements, exports et imports signalés par la revue OR90 rendent un résultat juste, ou le disent.
Avancement : 1/2 lots codés
Étage : 3 (vague 1) — depuis 2026-12-24 01:21
Questions à Jérôme : —
Worktree : ~/projets/roomboard-wt/os5-resultats-faux   Branche : feat/os5-resultats-faux   Base : origin/main @ 6bc925f2
Second lot : ~/projets/roomboard-wt/os5-pdf, branche feat/os5-pdf
Cadrage : docs/plans/os5-resultats-faux-cadrage.md   Plan(s) : docs/plans/os5-resultats-faux-PLAN.md

## Compteurs
vagues sans progrès 0/2 · correctifs de fin 0/2

## Tâches
| id | état | rouge sur `main` | preuve |
|----|------|------------------|--------|
| T1 | terminée | `left: Ok(5.551115123125783e-17)` ; `Received: "−5^2"` | `cancellation_residue_is_zero`, « OS5 (X1-3) » verts |
| T2 | terminée | flèche absente de `Change.ids` | `arrange_bound_arrow_follows` vert |
| T3 | terminée | tableau à 1200 au lieu de 3000 | « OS5 (E2-3) » vert |
| T4 | terminée | `fill: Some([0, 0, 0])` ; `"A\n\n\nB"` | `unreadable_fill_is_never_black`, `qt_empty_paragraph_is_one_blank_line` verts |
| T5 | terminée | opacité absente du flux | `opacity_is_read`, « OS5 (R5-3) » verts ; 60 exemples locaux comparés à `main` |

## Terminé quand
toutes les tâches terminées · relecture unique sans `blocker` ni `major` ouvert · suite complète sans régression · scénarios
S1 à S4 réussis · PR mergée · CI verte
