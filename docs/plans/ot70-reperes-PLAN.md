# Plan — ot70-reperes

**Spec** : docs/plans/ot70-reperes-cadrage.md
> Exécution : étage 3 de nouvelle-feature — la session qui a cadré exécute.

| id | titre | dépend de | fichiers touchés | worktree | qui | preuve | scénario |
|----|-------|-----------|------------------|----------|-----|--------|----------|
| T1 | Repères lus par le cœur | — | `query.rs`, `tests/guides.rs`, `roomboard-wasm`, `core/api.ts`, `core/wasm-core.ts` | partagé | session | `cargo test --test guides` | S5 |
| T2 | Accroche et lignes | T1 | `engine/tools/guides.ts`, `handles.ts`, `frames.ts` | partagé | session | `guides.test.ts` | S1, S2 |
| T3 | Sélection et deux doigts | T2 | `select.ts`, `object-pinch.ts`, `engine.ts` | partagé | session | `select.test.ts`, `object-pinch.test.ts` | S1, S4 |
| T4 | Peinture | T2 | `overlay.ts`, `canvas2d.ts` | partagé | session | `overlay.test.ts`, `canvas2d.test.ts` | S1 |
| T5 | Pose | T2 | `maths.ts`, `shape.ts`, `text.ts`, `frame.ts`, `session-solids.ts` | partagé | session | tests de ces outils | S4 |
| T6 | Grille et aimant indépendants | — | `grid-edit.ts`, `backgrounds-apply.ts`, `BackgroundsWindow.tsx`, `fill.ts` | partagé | session | leurs tests | S3 |
| T7 | Bouton, aide, restes d'OT58 et OT37 | T6 | `toolbar.ts`, `shortcuts.ts`, `settings.ts`, `ClassToolsSheet.tsx` | partagé | session | leurs tests | S2 |
| T8 | Essai navigateur et fluidité | T1 à T7 | `scripts/essais/ot70-*`, `verifier.sh` | partagé | session | essai vert, mesures | S1 à S5 |
