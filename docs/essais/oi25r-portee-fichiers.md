# OI25-R : « fichier non accordé » sous `Documents\RoomBoard\Ressources`

Date : 2026-12-03. Installeurs 0.1.1, essai sur le PC le 30/11.

## Verdict

Le refus vient de l'essai par CDP, pas du produit. L'essai a appelé `link_media` sur un fichier jamais choisi dans la
boîte de choix. Ce fichier n'était ni accordé, ni dans la portée d'exécution du greffon fs : la coque l'a refusé, comme
prévu. Aucun code produit ne change.

## Le test de portée de la coque

- `link_media` et `convert_office` (`apps/desktop/src-tauri/src/main.rs`) appellent la même aide :
  `GrantedPaths::grant_if_in_scope(&path, |p| app.fs_scope().is_allowed(p))` (`crates/roomboard-shell/src/lib.rs`).
- L'aide canonicalise le chemin une fois. Elle accepte s'il est déjà accordé (dépôt, lancement), sinon si la portée
  d'exécution le permet. Sinon, `link_media` rend « fichier non accordé » (`ReadError::NotGranted`) et
  `convert_office` rend le code `not-granted` (`ConvertError::NotGranted`).
- L'aide refuse aussi quand `canonicalize` échoue (fichier absent, accès refusé, OneDrive arrêté). Le message est le
  même : il ne distingue pas « hors portée » de « chemin illisible ».
- `GrantedPaths` ne compare que des chemins canoniques, des deux côtés : à l'accord comme à la lecture.

## Pourquoi la capacité `fs:scope` ne suffit pas

- La capacité `default.json` déclare `$DOCUMENT/RoomBoard/Ressources/**`. Cette portée ne vaut que pour les commandes
  du greffon fs appelées par la page (`readFile`, `writeFile`, …), par `GlobalScope`.
- `app.fs_scope()` rend une autre portée, celle d'exécution. Le greffon la crée vide :
  `tauri-plugin-fs` 2.7.1, `src/lib.rs`, `tauri::fs::Scope::new(app, &FsScope::Scope { allow: Vec::new(), .. })`.
- Seules les boîtes y ajoutent une entrée (`tauri-plugin-dialog` 2.8.4, `src/commands.rs`) : chaque fichier choisi
  par « Ouvrir », « Importer » ou « Enregistrer » (`allow_file`), et le dossier choisi pour « Ressources partagées »,
  en entier (`allow_directory`, récursif, `host-tauri.ts`, `pickFolder`). « Importer » passe par la boîte
  (`host-tauri.ts`, `pick()` → `dialog.openMany`). Le crochet de dépôt du greffon fs est coupé
  (`scopeDroppedPaths: false`) : un fichier déposé est accordé par `GrantedPaths`, pas par la portée.
- La page n'envoie à `link_media` et `convert_office` qu'un chemin venu d'une boîte, d'un dépôt ou du lancement. La
  Bibliothèque lit ses fichiers par le greffon fs et n'appelle jamais ces commandes avec un chemin.

## Hypothèses et tests

La prémisse « portée d'exécution vide au départ » est établie par lecture des sources ci-dessus, pas par un test :
src-tauri n'est pas construit sur la VM, et aucun test ne fait tourner `tauri::fs::Scope`.

Tests : `crates/roomboard-shell/tests/portee_oi25.rs`. Ils jouent la conséquence de chaque hypothèse avec un modèle
de la portée d'exécution : les chemins canoniques des fichiers choisis, et ceux sous un dossier choisi. C'est ce que
fait Tauri : `push_pattern` range la forme canonique du motif, `is_allowed` canonicalise le chemin testé (`tauri`
2.12.5, `src/scope/fs.rs`).

| Hypothèse | Test | Résultat |
| --- | --- | --- |
| Fichier jamais choisi (essai par CDP) | `ressources_file_never_picked_is_refused` | refusé, comme sur le PC |
| Fichier choisi dans la boîte | `ressources_file_picked_in_dialog_is_granted` | accordé |
| Un choix de fichier n'accorde pas le voisin | `picking_one_file_does_not_grant_its_neighbour` | refusé |
| Dossier partagé choisi | `shared_folder_picked_grants_only_files_below_it` | accordé dessous, refusé hors du dossier |
| `.` et `..` | `mixed_forms_of_the_picked_path_are_granted` | accordé |
| `Documents` redirigé par OneDrive, ou jonction | `onedrive_redirected_documents_is_granted_both_ways` (Unix, lien de dossier) | accordé dans les deux sens |
| `\\?\C:\…` face à `C:\…`, casse, `/` et `\` mêlés | `verbatim_case_and_separators_are_granted_on_windows` | Windows seulement, non lancé (aucune CI Windows) |
| Une seule aide pour les deux commandes | `link_media_and_convert_office_share_one_scope_check` | vrai |

Le test Windows se lance sur le PC par `cargo test -p roomboard-shell --test portee_oi25`. Sous Windows,
`canonicalize` rend la forme `\\?\C:\…` avec la casse du disque, des deux côtés ; Tauri ajoute aussi la forme sans
`\\?\` (`push_pattern`, `Prefix::VerbatimDisk`).

Les fichiers OneDrive « à la demande » ne sont pas des liens pour Rust : leur balise de point d'analyse (cloud) n'est
pas un substitut de nom, donc `is_symlink()` est faux. Lu dans la source de la bibliothèque standard, non vérifié
sur le PC.

## Pour refaire l'essai sur le PC

Passer par la boîte : « Importer », choisir le fichier sous `Documents\RoomBoard\Ressources`. Un appel direct à
`link_media` ou `convert_office` par CDP sera toujours refusé pour un fichier jamais choisi.
