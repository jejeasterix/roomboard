# Plan — ot76-des-3d

> Exécution : étage 3 de nouvelle-feature — la session qui a cadré exécute.

**Spec** : `docs/plans/ot76-des-3d-cadrage.md`. **But** : jet de dés en 3D, juste, sonore, sur tout le tableau.
**Contraintes** : aucune dépendance sauf une physique permise ; `three` chargé par `import()` ; aucun `Math.random` ;
chaînes en français simple ; couleurs de la charte ; styles dans `ui/dice.css`.
**À surveiller** : fenêtre redimensionnée pendant un jet ; onglet changé pendant un jet ; contexte WebGL perdu ; deuxième doigt ; très petite fenêtre.

| id | titre | dépend de | fichiers touchés | worktree | qui | preuve | scénario | section |
|----|-------|-----------|------------------|----------|-----|--------|----------|---------|
| T1 | Sortes, tirage, séance | — | chance/dice/kinds.ts, chance/random.ts, chance/session.ts, tests | partagé | session | `kinds.test`, `random.test`, `session.test` | S3 | T1 |
| T2 | Formes et symétries | T1 | chance/dice/shapes.ts, test | partagé | session | `shapes.test` | S1 | T2 |
| T3 | Physique, jet valable, 1 000 jets, comparaison | T2 | chance/dice/physics.ts, throw.ts, tests, cadrage | partagé | session | `throw.test` 1 000 jets par sorte et mélange | S1, S2, S3 | T3 |
| T4 | Rendu | T2 | platform/model-view.ts, model-view-three.ts, dice-view-three.ts, dice-mesh.ts, tests | partagé | session | `dice-mesh.test`, essai navigateur | S1, S5 | T4 |
| T5 | Son | — | platform/audio-context.ts, chime.ts, dice-sound.ts, device-settings.ts, tests | partagé | session | `dice-sound.test`, `chime.test` | S4, S5 | T5 |
| T6 | Table et fenêtre | T3, T4, T5 | ui/dice-table.ts, DieFace.tsx, DiceWindow.tsx, dice.css, chance.css, App.tsx, main.ts, shortcuts.ts, tests | partagé | session | `DiceWindow.test`, `dice-table.test` | S1 à S5 | T6 |
| T7 | Essai navigateur, captures, mesures | T6 | scripts/essais/ot76-des-3d-navigateur.mjs, oh15, verifier.sh | partagé | session | essai vert, captures | S1 à S5 | T7 |

### Tâche T1 — Sortes, tirage, séance
`DieKind` ; `DIE_KINDS: Record<DieKind, DieSpec>` (`sides`, `label`, `marks`) ; `rollDice(sides: readonly number[], src): number[]`.
Séance : `dice(): readonly DieKind[]`, `addDie(k)`, `removeDie(k)`, `current()`. Réutilise : `chance/random.ts` — `randomInt`.
### Tâche T2 — Formes et symétries
`shapeOf(kind): DieShape` (sommets du noyau, rayon d'arrondi, faces, arêtes, inertie, repères de lecture, rotations).
Tests : comptes, opposées, planéité, groupe de rotations, chaque valeur atteignable sur chaque face.
### Tâche T3 — Physique et jet
`simulate(world, bodies)` ; `planThrow(req): ThrowPlan | null`. 1 000 jets par sorte et un mélange.
### Tâche T4 — Rendu
Réutilise : `platform/model-view-three.ts` — `shared()`. `createDiceView(shared): DiceView`.
### Tâche T5 — Son
Réutilise : `platform/chime.ts` — `audioOpener(win)`. `webDiceSound(win): DiceSoundPort`.
### Tâche T6 — Table et fenêtre
Réutilise : `ui/ClassWindow.tsx` — `ClassWindow` ; `platform/model-view.ts` — `drawSize`.
### Tâche T7 — Essai navigateur
Réutilise : `scripts/essais/commun.mjs`, `gestes.mjs`.
