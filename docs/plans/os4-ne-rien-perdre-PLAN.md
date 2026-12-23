# Plan — OS4

| id | tâche | dépend de | fichiers touchés | qui |
|----|-------|-----------|------------------|-----|
| T1 | H1 : yrs 0.28.2 et test | — | `Cargo.lock`, `table_links.rs` | session |
| T2 | H2 : saisie ouverte écrite | — | `engine/tools/{text,table}.ts`, `engine.ts`, `workspace.ts`, `controller.ts` | session |
| T3 | H3 : écriture par renommage | — | `roomboard-shell/src/save.rs`, `main.rs`, `host-tauri.ts` | session |
| T4 | H4 : fermeture qui attend | T2 | `controller.ts`, `files.ts`, `host-tauri.ts`, `shell-web.ts`, `workspace.ts` | session |
| T5 | P1-1, X1-4, R7-1, R8-4 | — | `host-repli.ts`, `main.ts`, `ui/crash-notice.ts`, `roomboard-wasm/src/lib.rs`, `apps/cli/src/session.ts` | session |
| T6 | W2-5, R8-7 : réponse tardive | — | `app/annotation.ts`, `workspace.ts`, `main.ts` | session |

Preuve de chaque tâche : test rouge, puis vert ; à la fin `scripts/verifier.sh`, `--e2e`, `cargo check` et tests de la coque.
