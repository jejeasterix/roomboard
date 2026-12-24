//! Coque C16 (O29) : src-tauri est hors du workspace et n'est pas construit sur la VM ; sa configuration est prouvée
//! par lecture : commandes Office enregistrées et minces, aucun plugin opener, aucune permission opener ni fs:*watch,
//! corps brut pour l'original, `open` en Rust avec ShellExecuteW sous Windows.
const MAIN_RS: &str = include_str!("../../../apps/desktop/src-tauri/src/main.rs");
const DESKTOP_TOML: &str = include_str!("../../../apps/desktop/src-tauri/Cargo.toml");
const CAPABILITIES: &str =
    include_str!("../../../apps/desktop/src-tauri/capabilities/default.json");
const SHELL_TOML: &str = include_str!("../Cargo.toml");
const COMMANDS: [&str; 5] = [
    "office_converter",
    "convert_office",
    "release_conversion",
    "open_original",
    "reimport_original",
];

#[test]
fn office_commands_are_registered_and_thin() {
    let handler = MAIN_RS
        .split("generate_handler![")
        .nth(1)
        .and_then(|s| s.split(']').next())
        .expect("generate_handler!");
    for c in COMMANDS {
        assert!(
            handler.split(',').any(|x| x.trim() == c),
            "{c} absente de generate_handler!"
        );
        assert!(
            MAIN_RS.contains(&format!("fn {c}(")),
            "fonction {c} absente"
        );
    }
    for needle in [
        "office::convert_with(",
        "office::release_conversion(",
        "office::purge_conversions(",
        "originals::purge(",
        "spawn_blocking",
        "app_cache_dir",
    ] {
        assert!(MAIN_RS.contains(needle), "{needle} absent de main.rs");
    }
    for forbidden in ["Command::new", "safe_name", "\"sh\"", "powershell"] {
        assert!(
            !MAIN_RS.contains(forbidden),
            "{forbidden} dans main.rs (la logique vit dans roomboard-shell)"
        );
    }
}

#[test]
fn no_opener_plugin_nor_watch_permission() {
    assert!(!DESKTOP_TOML.contains("tauri-plugin-opener"));
    assert!(!DESKTOP_TOML.contains("\"watch\""));
    let caps: serde_json::Value = serde_json::from_str(CAPABILITIES).expect("default.json lisible");
    for p in caps["permissions"].as_array().expect("permissions") {
        let id = p
            .as_str()
            .or_else(|| p["identifier"].as_str())
            .unwrap_or("");
        assert!(!id.starts_with("opener:"), "{id}");
        assert!(!id.ends_with("watch"), "{id}");
    }
}

/// OS14 : le protocole d'assets de Tauri (qui résout un chemin avant de le refuser) n'est ni activé ni compilé ; le
/// schéma `asset` est servi par `media_serve`.
#[test]
fn asset_scheme_is_served_by_the_shell_not_by_tauri() {
    assert!(!DESKTOP_TOML.contains("protocol-asset"));
    assert!(
        !include_str!("../../../apps/desktop/src-tauri/tauri.conf.json").contains("assetProtocol")
    );
    for needle in [
        "register_asynchronous_uri_scheme_protocol(\"asset\"",
        "media_serve::respond(",
        "granted.allow_media(",
    ] {
        assert!(MAIN_RS.contains(needle), "{needle} absent de main.rs");
    }
}

#[test]
fn open_original_takes_a_raw_body_and_opens_from_rust() {
    for needle in [
        "InvokeBody::Raw",
        "x-roomboard-name",
        "originals::decode_name",
        "originals::open_detached",
        "originals::check_word_consent",
        "x-roomboard-word",
        "grant_and_emit(&app, &[path], None, false)",
        "roomboard://original-changed",
    ] {
        assert!(MAIN_RS.contains(needle), "{needle} absent de main.rs");
    }
}

#[test]
fn open_crate_uses_shellexecute_on_windows() {
    let line = SHELL_TOML
        .lines()
        .find(|l| l.trim_start().starts_with("open "))
        .expect("dépendance open");
    assert!(line.contains("default-features = false"), "{line}");
    assert!(line.contains("shellexecute-on-windows"), "{line}");
}

/// Source sans commentaires ni littéraux (chaînes, caractères) : reste le code.
fn code_only(src: &str) -> String {
    let b: Vec<char> = src.chars().collect();
    let mut out = String::new();
    let mut i = 0;
    while i < b.len() {
        if b[i] == '/' && b.get(i + 1) == Some(&'/') {
            while i < b.len() && b[i] != '\n' {
                i += 1;
            }
        } else if b[i] == '"' {
            i += 1;
            while i < b.len() && b[i] != '"' {
                i += if b[i] == '\\' { 2 } else { 1 };
            }
            i += 1;
            out.push(' ');
        } else {
            out.push(b[i]);
            i += 1;
        }
    }
    out
}

fn is_ident(c: char) -> bool {
    c.is_alphanumeric() || c == '_'
}

/// `src-tauri` est hors du workspace : un chemin `xxx::` de premier niveau dans `main.rs` doit être une dépendance
/// de son manifeste, `std`/`core`/`crate`/`super`/`self`, ou un nom importé ou déclaré dans le fichier ; le premier
/// segment de chaque `use` doit lui-même être une dépendance, un mot réservé ou un module déclaré (`use open::x;` échoue).
/// Rend les racines refusées.
fn undeclared_roots(main_rs: &str, toml: &str) -> Vec<String> {
    let mut allowed: Vec<String> = ["std", "core", "alloc", "crate", "super", "self"]
        .iter()
        .map(|s| s.to_string())
        .collect();
    let mut in_deps = false;
    for line in toml.lines() {
        let t = line.trim();
        if t.starts_with('[') {
            // OS9 : une dépendance d'une seule plateforme est déclarée aussi.
            in_deps = t == "[dependencies]"
                || (t.starts_with("[target.") && t.ends_with(".dependencies]"));
        } else if in_deps {
            if let Some((name, _)) = t.split_once('=') {
                allowed.push(name.trim().replace('-', "_"));
            }
        }
    }
    let code = code_only(main_rs);
    let words = |text: &str| -> Vec<String> {
        text.split(|c: char| !is_ident(c))
            .filter(|w| !w.is_empty())
            .map(String::from)
            .collect()
    };
    let toks = words(&code.replace("::", " :: "));
    for (i, w) in toks.iter().enumerate() {
        if matches!(
            w.as_str(),
            "fn" | "mod" | "struct" | "enum" | "const" | "static" | "type" | "trait"
        ) {
            if let Some(n) = toks.get(i + 1) {
                allowed.push(n.clone());
            }
        }
    }
    let mut bad = Vec::new();
    let mut imported = Vec::new();
    for stmt in code.split(';') {
        let t = stmt.trim_start();
        let t = t.strip_prefix("pub ").unwrap_or(t);
        if let Some(path) = t.strip_prefix("use ") {
            let root = words(path).into_iter().next().unwrap_or_default();
            if !allowed.contains(&root) {
                bad.push(root);
            }
            imported.extend(words(t));
        }
    }
    allowed.extend(imported);
    let chars: Vec<char> = code.chars().collect();
    let mut i = 0;
    while i < chars.len() {
        if is_ident(chars[i]) && (i == 0 || (!is_ident(chars[i - 1]) && chars[i - 1] != ':')) {
            let start = i;
            while i < chars.len() && is_ident(chars[i]) {
                i += 1;
            }
            let word: String = chars[start..i].iter().collect();
            let first_lower = word.chars().next().is_some_and(|c| c.is_lowercase());
            if first_lower
                && chars.get(i) == Some(&':')
                && chars.get(i + 1) == Some(&':')
                && chars.get(i + 2) != Some(&'<')
                && !allowed.contains(&word)
            {
                bad.push(word);
            }
        } else {
            i += 1;
        }
    }
    bad
}

#[test]
fn main_rs_paths_use_only_declared_crates() {
    let bad = undeclared_roots(MAIN_RS, DESKTOP_TOML);
    assert!(
        bad.is_empty(),
        "chemins de main.rs hors des dépendances de src-tauri/Cargo.toml : {bad:?}"
    );
}

#[test]
fn undeclared_roots_rejects_use_of_an_undeclared_crate() {
    let toml = "[dependencies]\ntauri = \"2\"\n";
    let ok = "use tauri::Manager;\nfn main() {}\n";
    assert!(undeclared_roots(ok, toml).is_empty());
    let bad = "use tauri::Manager;\nuse open::that_detached;\nfn main() {}\n";
    assert_eq!(undeclared_roots(bad, toml), vec!["open".to_string()]);
}

/// T35 (correctif de T18, H5) : lien d'élément par une commande mince `open_link` ; schéma contrôlé et ouverture dans
/// `roomboard_shell::links` (crate `open`), jamais par tauri-plugin-opener ; la page l'appelle par `invoke`.
#[test]
fn open_link_is_a_thin_command_checked_in_rust() {
    let handler = MAIN_RS
        .split("generate_handler![")
        .nth(1)
        .and_then(|s| s.split(']').next())
        .expect("generate_handler!");
    assert!(
        handler.split(',').any(|x| x.trim() == "open_link"),
        "open_link absente de generate_handler!"
    );
    let body = MAIN_RS
        .split("fn open_link(")
        .nth(1)
        .and_then(|s| s.split("\n}\n").next())
        .expect("fonction open_link absente");
    assert!(
        body.contains("links::open_link("),
        "open_link ne passe pas par links::open_link"
    );
    for forbidden in [
        "starts_with",
        "http",
        "mailto",
        "that_detached",
        "Command::new",
    ] {
        assert!(
            !body.contains(forbidden),
            "{forbidden} dans open_link de main.rs (la règle vit dans roomboard-shell)"
        );
    }
    assert!(!MAIN_RS.contains("tauri_plugin_opener"));
    let host = include_str!("../../../apps/web/src/platform/host-tauri.ts");
    assert!(
        !host.contains("plugin:opener"),
        "plugin:opener dans host-tauri.ts"
    );
    assert!(
        host.contains("invoke<void>(\"open_link\", { url })"),
        "open_link non appelée par host-tauri.ts"
    );
}

/// OH1 (D22) : la coque donne ses polices livrées à la conversion ; src-tauri n'est pas compilée sur la VM, donc
/// main.rs est relu : champ `fonts` de l'état Office, ressource `fonts`, passage à `convert_granted`, trace si absente.
#[test]
fn office_state_carries_the_shipped_fonts() {
    for needle in [
        "fonts: Option<PathBuf>,",
        ".resolve(\"fonts\", tauri::path::BaseDirectory::Resource)",
        "office.fonts.as_deref(),",
        "polices livrées introuvables",
    ] {
        assert!(MAIN_RS.contains(needle), "{needle} absent de main.rs");
    }
    let call = MAIN_RS
        .split("office::convert_with(")
        .nth(1)
        .and_then(|s| s.split("CONVERT_TIMEOUT").next())
        .expect("appel de convert_with");
    assert!(
        call.trim_end().ends_with("office.fonts.as_deref(),"),
        "les polices ne précèdent pas le délai dans convert_with"
    );
}

/// OH1 (D22) : `bundle.resources` emporte les polices du dépôt sous `fonts/`, et le dossier source existe.
#[test]
fn bundle_ships_the_fonts_folder() {
    const CONF: &str = include_str!("../../../apps/desktop/src-tauri/tauri.conf.json");
    let conf: serde_json::Value = serde_json::from_str(CONF).expect("tauri.conf.json lisible");
    let resources = conf["bundle"]["resources"]
        .as_object()
        .expect("bundle.resources");
    let (from, to) = resources
        .iter()
        .find(|(_, v)| v.as_str() == Some("fonts/"))
        .expect("entrée vers fonts/");
    assert!(
        from.ends_with("web/public/fonts/"),
        "source inattendue : {from}"
    );
    let tauri_dir =
        std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../apps/desktop/src-tauri");
    let src = tauri_dir.join(from);
    assert!(src.is_dir(), "{} introuvable ({to})", src.display());
    assert!(src.join("carlito").join("Carlito-Regular.ttf").is_file());
}

/// OI25-R : `link_media` et `convert_office` passent par la même aide de portée, `grant_if_in_scope`, avec la portée
/// fs d'exécution (docs/essais/oi25r-portee-fichiers.md).
#[test]
fn link_media_and_convert_office_share_one_scope_check() {
    for c in ["fn link_media(", "fn convert_office("] {
        let body = MAIN_RS
            .split(c)
            .nth(1)
            // « \n} » et non « \n}\n » : une copie en CRLF (Git pour Windows) coupe au même endroit.
            .and_then(|s| s.split("\n}").next())
            .expect(c);
        assert!(
            body.contains(".grant_if_in_scope(") && body.contains(".fs_scope().is_allowed("),
            "{c} ne passe pas par grant_if_in_scope et fs_scope"
        );
    }
}
