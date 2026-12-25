# ot57-deux-doigts — Plan
> Exécution : étage 3 de nouvelle-feature — la session qui a cadré exécute.

**Spec** : `docs/plans/ot57-deux-doigts-cadrage.md`. Tests : `npx vitest run <fichiers>` dans `apps/web`.

| id | titre | dépend de | fichiers touchés | worktree | qui | preuve | scénario | section |
|----|-------|-----------|------------------|----------|-----|--------|----------|---------|
| T1 | Calcul et reconnaissance | — | engine/tools/object-pinch(.test).ts, engine/maths/{fractions,number-line}(.test).ts | partagé | session | object-pinch.test | S1 S2 | #t1 |
| T2 | Routeur et moteur | T1 | input/router(.test).ts, engine(.test).ts, app/board-session.ts | partagé | session | router.test, engine.test | S1 S3 S4 | #t2 |
| T3 | Paume et Solides | T2 | input/router(.test).ts | partagé | session | router.test | S3 | #t3 |
| T4 | Aimant à la pose | — | tools/{magnet,maths}.ts, session-solids.ts, model3d-handlers.ts, tests | partagé | session | maths.test, board-session.test | S6 | #t4 |
| T5 | Instruments | — | instruments/model.ts, ui/InstrumentLayer.tsx, tests | partagé | session | InstrumentLayer.test | S5 | #t5 |
| T6 | Restes d'OT35 | T2 | engine(.test).ts | partagé | session | engine.test | S1 | #t6 |
| T7 | Essai navigateur et captures | T1-T6 | scripts/essais/ot57-deux-doigts-navigateur.mjs, scripts/verifier.sh | partagé | session | essai OK | S1-S6 | #t7 |
| T8 | Aide, note oh49 | OT58 | ui/shortcuts(.test).ts, oh49-espace-cadrage.md | partagé | session | shortcuts.test | S1 | #t8 |

### Tâche T1 — Calcul et reconnaissance
Réutilise : `planRotateAbout`, `mirrorMembers`, `composeMatrix`, `snapAngle`, lecteurs des maths. Produit
`createObjectPinch(deps): ObjectPinch`. Terminé : chaque famille a son mode ; bornes, zones mortes et aimant testés.
### Tâche T2 — Routeur et moteur
Produit `RouterDeps.object`. Terminé : une étape, annulation, stylet, doigt levé, page protégée ; anciens tests du solide portés.
### Tâche T3 — Paume et Solides
Reproduire d'abord (rouge), puis `SWITCHABLE`.
### Tâche T4 — Aimant à la pose
Produit `magnetBox(ctx, page, box)`. Terminé : six familles aimantées, une étape ; aimant éteint inchangé.
### Tâche T5 — Instruments
Produit `nearShapes(shapes, x, y, reach)`. Terminé : second doigt à côté pris, stylet et doigt tardif non.
### Tâche T6 — Restes d'OT35
Encre éphémère sans l'opacité du surligneur ; page défilée réajustée au redimensionnement.
### Tâche T7 — Essai navigateur et captures
Appuis CDP à deux doigts, chaque famille, contre-épreuves, trois tailles.
### Tâche T8 — Aide, note oh49
Une ligne par famille, après intégration de `main`.
