# Plan — OS9, coque Windows

> Exécution : étage 3 de nouvelle-feature — la session qui a cadré exécute.

Spec : `docs/plans/os9-coque-windows-cadrage.md`. Aucune release, aucun tag, aucune publication.

| id | titre | dépend de | fichiers touchés | worktree | qui | preuve | scénario | section |
|----|-------|-----------|------------------|----------|-----|--------|----------|---------|
| T1 | Chemins réseau (H11) | — | shell `lib.rs`, `media_path.rs` ; `main.rs` ; `host-tauri.ts`, `workspace.ts`, `main.ts` | partagé | session | `media_path::tests` ; vitest `host-tauri`, `workspace` | S1 | #t1 |
| T2 | Cadre du bloc non local (H10) | — | `web-frames.ts`, `tauri.conf.json`, `main.rs` (test), essais `rbbloc` | partagé | session | vitest `web-frames` ; test Rust sous Windows ; WebView2 réel | S2 | #t2 |
| T3 | Liens externes Office (R8-5) | — | `office.rs`, `office/liens.rs`, `office/com.rs` | partagé | session | `liens::tests` ; conversion LibreOffice réelle | S3 | #t3 |
| T4 | Instance unique (R8-6) | — | `main.rs`, `Cargo.toml`, `Cargo.lock` | partagé | session | test Rust ; deux lancements réels sur GitHub | S4 | #t4 |
| T5 | Écriture sûre partout (reste OS4) | — | `save.rs`, `main.rs`, `host-tauri.ts`, `capabilities/default.json` | partagé | session | `save::tests` ; test IPC ; vitest `platform` | S5 | #t5 |
| T6 | Essais PC | T1 à T5 | `docs/essais/os9-coque-pc.md`, `docs/essais/oi69-coque.md`, `docs/plans/oi69-cadrage.md` | partagé | session | relecture | S1 à S5 | #t6 |

### Tâche T1 — Chemins réseau
`media_path::may_open(path, trusted, local_drive) -> bool`, pure ; `check_linked_media(granted, path, doc, size)`.
### Tâche T2 — Cadre du bloc non local
`blocHostUrlFor` rend `http://rbbloc.cadre.localhost/bloc-hote.html` sous Windows ; `frame-src` suit.
### Tâche T3 — Liens externes Office
`liens::cut_external_links(path)` sur la copie, avant le convertisseur. Réutilise : `guarded` (com.rs).
### Tâche T4 — Instance unique
`open_files(app, paths)` partagée avec le Finder. Réutilise : `launch_paths`, `grant_and_emit`.
### Tâche T5 — Écriture sûre partout
Réutilise : `save::save_document`. `save::in_own_folders(target, documents)`.
### Tâche T6 — Essais PC
PC-A, PC-B, PC-E, instance unique, écriture sûre.
