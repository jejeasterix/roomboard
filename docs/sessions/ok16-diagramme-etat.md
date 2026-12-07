# État — ok16-diagramme

Statut : en cours
Gabarit : courte
Objectif : Transformer un tableau de la page en diagramme en barres ou en camembert qui suit le tableau quand on change un nombre.
Avancement : 0/6 tâches terminées
Étage : 3 — depuis 2026-12-07 22:10
Tâche : T1 — PNG et empreinte synchrones — depuis 2026-12-07 22:10
Questions à Jérôme : —
Worktree : /home/adminjd/.cache/tmp/OK16-m16   Branche : feat/ok16-diagramme   Base : origin/main @ cf0dfa68
Cadrage : docs/plans/ok16-diagramme-cadrage.md   Plan(s) : docs/plans/ok16-diagramme-PLAN.md

## Référence
Wasm avant : en cours (build de fond)

## Compteurs
vagues sans progrès 0/2 · correctifs de fin 0/2

## Tâches
| id | dépend | fichiers touchés | qui | état | preuve |
|----|--------|------------------|-----|-------|--------|
| T1 | — | platform/png-encode.ts, platform/sha256.ts (+ tests) | session | à faire | — |
| T2 | — | charts/chart-data.ts, charts/chart-file.ts (+ tests) | session | à faire | — |
| T3 | T1,T2 | charts/chart-paint.ts (+ tests) | session | à faire | — |
| T4 | T3 | charts/chart-links.ts, engine/engine.ts, ui/item-state.ts, app/board-session.ts (+ tests) | session | à faire | — |
| T5 | T4 | ui/object-bar.ts, ui/icons.ts, ui/shortcuts.ts, app/toolbar-host.ts, app/workspace.ts (+ tests) | session | à faire | — |
| T6 | T5 | scripts/essais/ok16-diagramme-navigateur.mjs, scripts/verifier.sh, scripts/tests/verifier-e2e.test.sh, captures | session | à faire | — |

## Terminé quand
T1-T6 terminées · relecture unique sans blocker ni major · simplify · CI de la PR verte · fusion dans main par le tour

## Hypothèses à revoir
H1-H4 du cadrage (2 de niveau 1).

## Hors périmètre
voir cadrage § 7

## Pièges trouvés
- Profil : dossier des worktrees ~/projets/roomboard-wt/, mais le brief impose ~/.cache/tmp/OK16-* : le brief l'emporte.
