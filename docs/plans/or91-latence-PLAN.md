# OR91 — plan

> Exécution : étage 3 de nouvelle-feature — la session qui a cadré exécute.

Spec : `docs/plans/or91-latence-cadrage.md`.

| id | titre | dépend de | fichiers touchés | worktree | qui | preuve | scénario | section |
|----|-------|-----------|------------------|----------|-----|--------|----------|---------|
| T1 | A1, test M14 | — | core/wasm-core.ts, app/board-session.ts, curves, select.ts, SideBar.tsx, tests | partagé | session | suite web, vues gelées | S1, S2, S4 | #t1 |
| T2 | A3 gomme | — | ink/erase.rs, ink/hit.rs | partagé | session | `box_rejection_changes_nothing` | S3 | #t2 |
| T3 | A7, A8, A9 | T1 | canvas2d.ts, fill.ts, layer-list.ts, App.tsx, graphics.ts, banc.ts, SettingsPanel.tsx | partagé | session | tests `OR91` | S1, S4, S5 | #t3 |
| T4 | banc et essai de charge | T1 | scripts/essais/or91-*, fabriques/traits.mjs, verifier.sh | partagé | session | rouge sur `main` | S1, S2 | #t4 |
| T5 | A2 (seconde PR) | T1 à T4 fusionnées | document.rs, query.rs | partagé | session | index = parcours complet | S2 | #t5 |
| T6 | A4, A5, A6 (seconde PR) | T5 | canvas2d.ts, media-players.ts, pdf-tiles.ts | partagé | session | mesure avant et après ; abandon sinon | S1 | #t6 |
| T7 | essais du PC | T4 | docs/essais/or91-latence-pc.md | partagé | session | commandes jouées sur la VM | S5 | #t7 |

Chaque tâche : test rouge, code, test vert, mesure dos à dos. Le détail des changements est dans le cadrage (D1 à D9).
