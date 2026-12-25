/// Chaque commande de la coque, sous le même nom que dans `generate_handler!` de `main.rs` : Tauri n'en laisse passer aucune
/// qu'une capacité (`capabilities/*.json`, une par fenêtre) ne cite pas par `allow-<commande>`.
const COMMANDS: &[&str] = &[
    "read_granted_file",
    "granted_file_size",
    "save_document",
    "save_open",
    "save_piece",
    "save_commit",
    "save_abandon",
    "video_open",
    "video_save",
    "link_media",
    "relink_media",
    "same_file",
    "launch_files",
    "quit_app",
    "office_converter",
    "convert_office",
    "release_conversion",
    "open_original",
    "reimport_original",
    "annotation_support",
    "annotation_enter",
    "annotation_exit",
    "annotation_close",
    "annotation_ignore",
    "annotation_cursor",
    "relaunch_compat",
    "annotation_capture",
    "release_capture",
    "open_link",
    "recovery_list",
    "recovery_open",
    "recovery_read",
    "recovery_drop",
    "recovery_target",
    "recovery_restore",
    "recent_add",
    "recent_list",
    "recent_open",
    "recent_clear",
];

fn main() {
    let app = tauri_build::AppManifest::new().commands(COMMANDS);
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(app)).expect("tauri-build");
}
