# OT73 — plan
> Exécution : étage 3 de nouvelle-feature — la session qui a cadré exécute.

**Spec** : docs/plans/ot73-deux-doigts-selection-cadrage.md

| id | titre | dépend de | fichiers touchés | worktree | qui | preuve | scénario | section |
|----|-------|-----------|------------------|----------|-----|--------|----------|---------|
| T1 | tout objet en Sélection | — | object-pinch(.test).ts | partagé | session | vitest object-pinch | S1 | #t1 |
| T2 | la Sélection dit ce qu'elle tient, rend la sélection | — | select(.test).ts, tool.ts | partagé | session | vitest select | S3 | #t2 |
| T3 | routeur : doigt tardif, outil temporaire | T2 | router(.test).ts, gesture.ts | partagé | session | vitest router | S2, S3 | #t3 |
| T4 | moteur : choix, reprise, `acting` | T1, T2, T3 | engine(.test).ts, board-session.ts | partagé | session | vitest engine | S1 à S4 | #t4 |
| T5 | barre | T4 | item-state(.test).ts, App(.test).tsx | partagé | session | vitest item-state, App | S4 | #t5 |
| T6 | annotation fixe et avis | T3 | board-session.ts, annotate-start.ts, annotation-page(.test).ts, rb.css | partagé | session | vitest annotation-page | S5 | #t6 |
| T7 | restes d'OT70 | — | guides(.test).ts, engine.ts, cli backgrounds | partagé | session | vitest guides, cli | S1 | #t7 |
| T8 | aide, essai navigateur, captures, docs | T1 à T7 | shortcuts.ts, scripts/essais/ot73-*, verifier.sh, docs | partagé | session | essai navigateur | S1 à S5 | #t8 |

### Tâche T1 — tout objet en Sélection
Produit : `ObjectPinchDeps.everything()`, `.selection()`, `begin(a, b, hold?)`, `chosen()`. Réutilise : `planRotateAbout`, `mirrorMembers`, `splitCellGuests`, `carriedIds`, `overlaps`.
### Tâche T2 — ce que la Sélection tient
Produit : `SelectionTool.held(): { kind: "band" | "object" | "other"; moved; ids; from; by } | null`.
### Tâche T3 — routeur
Produit : `ObjectPinchSink.yields(pointerId, at, soon)`, `RouterDeps.acting(tool | null)`.
### Tâche T4 — moteur
Produit : `Engine.setActing`, `EngineState.acting`. Réutilise : `planCommands` pour les flèches liées.
### Tâche T5 — barre
`itemState` lit `acting` ; `App.view()` le retire si aucune barre montrée n'a ce bouton.
### Tâche T6 — annotation
`SessionShared.fixedPage`. Réutilise : `mountAnnotationNotice`.
### Tâche T7 — restes d'OT70
Réutilise : `keepingMagnet`.
### Tâche T8 — aide et preuves
Deux lignes d'aide, essai `ot73-deux-doigts-selection-navigateur.mjs`, captures.
