# Copie embarquée de `yrs` 0.28.2 (OS12)

- **Origine** : crate publiée `yrs` 0.28.2 (crates.io, somme `66d201de…4804d3`), commit `1c77e8b456828535ed7e71284cd43a14c5d9c237`
  de https://github.com/y-crdt/y-crdt, dossier `yrs`. Licence MIT, conservée dans `LICENSE` (prise au même commit : la crate ne la porte pas).
- **Prise par** `[patch.crates-io]` du `Cargo.toml` racine : le cœur, les deux modules Wasm, donc la page, la CLI et la coque (qui
  charge la même page ; `src-tauri` ne dépend pas de `yrs`).

## Différences

1. `src/undo.rs` (`try_process`) : les morceaux à refaire sont parcourus dans l'ordre des suppressions, plus dans celui d'un `HashSet`.
   Sans cela, un texte modifié revient mélangé après « Annuler ». Test : `edited_text_survives_undo_in_order`.
2. `src/transaction.rs` (`delete`), `src/block.rs` et `src/gc.rs` (`gc`) : pile explicite à la place de la récursion, même ordre de
   parcours. Sans cela, des types emboîtés sur des milliers de niveaux et marqués supprimés débordent la pile.
   Test : `deeply_nested_deleted_types_do_not_overflow_the_stack`.
3. `Cargo.toml` : `[lints.rust] warnings = "allow"` (une dépendance par chemin n'a pas le silence d'une crate publiée). Fichiers
   retirés : `.gitignore`, `.cargo_vcs_info.json`.

Contrôle : `diff -r ~/.cargo/registry/src/*/yrs-0.28.2 vendor/yrs`.

## Retrait

Dès qu'une version publiée corrige le point 1 : retirer ce dossier, le bloc `[patch.crates-io]` et l'exclusion du `Cargo.toml` racine, puis
rejouer `cargo test -p roomboard-core`. Si le point 2 n'y est pas corrigé, son test arrête la suite : le document fabriqué qui le
déclenche n'est écrit par aucune version de RoomBoard, le retrait reste donc permis, avec la limite réécrite dans `decode.rs`.
Signalement prêt, non envoyé : rapport `os12-yrs-signalement.md`.
