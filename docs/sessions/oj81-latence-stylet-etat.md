# État — oj81-latence-stylet

Statut : en cours
Gabarit : courte
Objectif : Le trait du stylet suit la pointe d'aussi près que la plateforme le permet dans l'application RoomBoard (coque Windows comprise), sans dégrader la qualité du trait.
Avancement : 0/3 tâches terminées
Étage : 3 (vague 1) — depuis 2026-12-07 07:40
Tâche : T1 — scène : un trait ajouté peint seul — depuis 2026-12-07 07:40
Questions à Jérôme : —
Worktree : /home/adminjd/.cache/tmp/OJ81-roomboard   Branche : feat/oj81-latence-stylet   Base : origin/main @ 5bc79a69
Cadrage : docs/plans/oj81-latence-stylet-cadrage.md   Plan(s) : même fichier (gabarit courte, table des tâches en tête)

## Référence
Mesure avant (banc `scripts/essais/oj81-latence-stylet.mjs`, Chromium headless, VM) : voir docs/essais/latence-stylet.md.
Tailles Wasm avant : principal 1 531 346 o, formats 3 036 853 o.

## Compteurs
vagues sans progrès 0/2 · correctifs de fin 0/2

## Tâches
| id | dépend | fichiers touchés | qui | état | essais | preuve |
|----|--------|------------------|-----|------|--------|--------|
| T1 | — | engine/render/canvas2d.ts (+test), renderer.ts, webgl2.ts, engine.ts | session | en cours | 1/3 | — |
| T2 | — | engine/input/predict.ts (+test) | session | à faire | 0/3 | — |
| T3 | T1,T2 | docs/essais/latence-stylet.md, captures, banc | session | à faire | 0/3 | — |

## Terminé quand
Mesures avant/après écrites sur les trois tableaux ; captures 2x ; tests verts ; relecture sans bloquant ni majeur ; fusion faite.
