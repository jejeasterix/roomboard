# Plan — OS5, PR 1

Décisions et raisons : `os5-resultats-faux-cadrage.md`. Chaque tâche : test rouge sur `main`, correction, test vert.

| id | tâche | fichiers | dépend de | qui |
|----|-------|----------|-----------|-----|
| T1 | R2-1, X1-3 | `expr.rs`, `calc-state.ts` et test | — | session |
| T2 | R3-4 | `arrange.rs`, `tests/arrange.rs` | — | session |
| T3 | E2-3 | `tools/table.ts` et test | — | session |
| T4 | R5-1, R5-2 | `board/read.rs`, `board/qt_html.rs` | — | session |
| T5 | R5-3 | `board.rs`, `board/*.rs`, `board-list.ts`, `board-io.ts` et test | T4 | session |
