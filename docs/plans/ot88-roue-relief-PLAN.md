# Plan — ot88-roue-relief

> Exécution : étage 3 de nouvelle-feature — la session qui a cadré exécute.

**Spec** : `docs/plans/ot88-roue-relief-cadrage.md`. Toutes les tâches : `session`, worktree partagé, TDD.

| id | titre | dépend de | fichiers touchés | preuve | scénario |
|----|-------|-----------|------------------|--------|----------|
| T1 | calcul de la roue et de sa place | — | `chance/wheel.ts`, `ui/wheel-place.ts`, `chance/dice/words.ts`, tests | vitest | S1, S4 |
| T2 | roue en relief, lumière commune avec les dés | T1 | `platform/relief-three.ts`, `wheel-three.ts`, `wheel-3d.ts`, `dice-three.ts` | navigateur | S1, S5 |
| T3 | roue sur le tableau, une seule chose à la fois | T1 | `ui/board-show.ts`, `ui/dice-table.ts`, `ui/Wheel.tsx`, `chance/session.ts`, tests | `Wheel.test`, `dice-table` | S2, S3, S5 |
| T4 | fenêtre, nom en gros, Aide | T3 | `ui/DrawWindow.tsx`, `ui/chance.css`, `App.tsx`, `main.ts`, `shortcuts.ts`, `help/`, tests | `DrawWindow.test` | S1, S4 |
| T5 | essai navigateur et captures | T4 | `scripts/essais/ot88-roue-navigateur.mjs`, `scripts/verifier.sh` | essai S1 à S5 | tous |

### Tâche T1 — calcul
`partTurn(k, n)` (milieu de la part, en degrés), `stopAngle`, `partUnder(angle, n)`, `partTone(k, n)`, `wheelParts` ; `largestDisc(area, zones): { x, y, r }` ; `fitText(text, w, h)`.
Réutilise : `chance/random.ts` — `drawIndex`, `randomInt`.
### Tâche T2 — relief
`Wheel3d.draw(labels, angle, px): { under, disc, over } | null`. Réutilise : `ModelView.shared()`.
### Tâche T3 — tableau
`takeBoard(mount, show)`, `leaveBoard(mount, show)`, `boardTaken(mount)`, `shieldPage(layer)`.
### Tâche T4 — fenêtre
Réutilise : `ClassWindow` — `bindFit`.
### Tâche T5 — essai
Réutilise : `scripts/essais/commun.mjs`, `gestes.mjs`.
