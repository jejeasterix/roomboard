# Copie embarquée de `yrs` 0.28.2 (OS12)

- **Origine** : crate publiée `yrs` 0.28.2 (crates.io, somme `66d201de…4804d3`), commit `1c77e8b456828535ed7e71284cd43a14c5d9c237`
  de https://github.com/y-crdt/y-crdt, dossier `yrs`. Licence MIT, conservée dans `LICENSE` (prise au même commit : la crate ne la porte pas).
- **Prise par** `[patch.crates-io]` du `Cargo.toml` racine : le cœur, les deux modules Wasm, donc la page, la CLI et la coque (qui
  charge la même page ; `src-tauri` ne dépend pas de `yrs`).

## Différences

1. Un texte modifié revenait mélangé après « Annuler ». Deux causes, deux correctifs :
   - `src/undo.rs` (`try_process`) : les morceaux à refaire sont parcourus dans l'ordre où `yrs` les range (client, puis horloge), plus
     dans celui d'un `HashSet`. Test : `edited_text_survives_undo_in_order` ;
   - `src/block.rs` (`redo`, `replaced_in_place`) : un morceau déjà remplacé dans sa liste ne sert plus de repère. Son remplaçant a pu
     être coupé depuis, et seul son premier fragment était trouvé. Tests : `text_split_after_a_redo_survives_delete_and_undo`,
     `random_text_sessions_survive_undo`.
2. `src/transaction.rs` (`delete`), `src/block.rs` et `src/gc.rs` (`gc`) : pile explicite à la place de la récursion. `delete`
   garde l'ordre de parcours ; `gc` marque les mêmes blocs dans un autre ordre, sans effet. Sans cela, des types emboîtés sur des milliers de niveaux et marqués supprimés débordent la pile.
   Test : `deeply_nested_deleted_types_do_not_overflow_the_stack`.
3. `Cargo.toml` : `[lints.rust] warnings = "allow"` (une dépendance par chemin n'a pas le silence d'une crate publiée). Fichiers
   retirés : `.gitignore`, `.cargo_vcs_info.json`, `Cargo.lock` (Cargo ne le lit pas pour une dépendance par chemin ; il faisait lever trois fausses alertes de sécurité).

## Limite connue, non corrigée

Un texte supprimé puis récupéré, puis annulé **au-delà de sa récupération**, le plus souvent après une retouche, revient encore mélangé,
garde un bout de la retouche ou, rarement, perd des lettres. À chaque fois avec cette suite : « le petit chat dort » → « le petit chat » → supprimer, annuler → « le tout petit chat » → annuler deux fois. Même résultat
avec `yrs` 0.28.2 sans correctif. Sur 12 000 séances au hasard, contrôlées à chaque annulation : 648 fausses avec la crate publiée, 366 avec
cette copie. Un essai plus profond ramène ce nombre à 6, mais réécrit une partie de l'annulation : non retenu ici. Test prêt, ignoré :
`text_undone_past_its_recovery_keeps_its_order`.

Contrôle : `diff -r ~/.cargo/registry/src/*/yrs-0.28.2 vendor/yrs`.

## Retrait

Dès qu'une version publiée passe les trois tests du point 1 : retirer ce dossier, le bloc `[patch.crates-io]` et l'exclusion du `Cargo.toml` racine, puis
rejouer `cargo test -p roomboard-core`. Si le point 2 n'y est pas corrigé, son test arrête la suite : le document fabriqué qui le
déclenche n'est écrit par aucune version de RoomBoard, le retrait reste donc permis, avec la limite réécrite dans `decode.rs`.
Rien n'a été signalé à y-crdt : le texte est prêt, l'envoi est une décision de Jérôme.
