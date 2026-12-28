# Plan — OT90

| id | dépend | fichiers touchés | qui | preuve |
|---|---|---|---|---|
| T1 | — | cœur, pont, `look.ts`, `wasm-core.ts`, CLI | session | `cargo test`, contrat Wasm, `cli-essai` |
| T2 | T1 | `relief.ts`, `canvas2d.ts` | session | vitest `relief`, `canvas2d` |
| T3 | T2 | `base-ten.ts`, `fractions.ts` | session | vitest des outils |
| T4 | T2 | `pdf-export.ts`, `thumbnail.ts` | session | vitest, PDF réel |
| T5 | T3, T4 | essai navigateur, Aide, captures, mesures, 0.1.4 | session | `ot90-relief-navigateur.mjs` |
