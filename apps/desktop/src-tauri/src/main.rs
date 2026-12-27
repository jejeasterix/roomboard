#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod google;

use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use std::time::Duration;

use roomboard_shell::annotation::{self as ann, Rect as AnnRect, RestoreStep};
use roomboard_shell::capture;
use roomboard_shell::links;
use roomboard_shell::media_path::Access;
use roomboard_shell::media_serve;
use roomboard_shell::office::{self, Converter, Search, CONVERT_TIMEOUT};
use roomboard_shell::originals::{self, Originals};
use roomboard_shell::recents::{Found, Recents};
use roomboard_shell::recovery::{self, Recovery};
use roomboard_shell::save::{self, Draft, Drafts};
use roomboard_shell::{
    check_linked_media, is_document, launch_paths, read_granted, sha256_granted, size_granted,
    GrantedPaths, ReadError, ASSOCIATED_EXTENSIONS,
};
use serde::Serialize;
use tauri::menu::{Menu, MenuItem, MenuItemKind};
use tauri::{AppHandle, DragDropEvent, Emitter, Manager, RunEvent, Runtime, State, WindowEvent};
use tauri::{PhysicalPosition, PhysicalSize, WebviewUrl, WebviewWindowBuilder};
use tauri_plugin_fs::FsExt;

const DROPPED_EVENT: &str = "roomboard://dropped";
/// C11a (P13) : fenêtre d'annotation, créée à la première entrée.
const ANNOTATE: &str = "annotate";
/// Étiquette de la fenêtre principale.
const MAIN: &str = "main";
/// C11a (P13) : `CloseRequested` de `annotate` (Alt+F4, Cmd+W) traité comme Échap.
const EXIT_REQUEST_EVENT: &str = "roomboard://annotation-exit-request";
/// C16 (O21) : une copie d'original a été enregistrée dans l'application d'origine.
const ORIGINAL_CHANGED_EVENT: &str = "roomboard://original-changed";
/// C16 (O20) : nom de l'original, encodé en pourcentage par la page.
const NAME_HEADER: &str = "x-roomboard-name";
/// OS4 (H3) : chemin du document à enregistrer, encodé en pourcentage par la page.
const PATH_HEADER: &str = "x-roomboard-path";
/// OS14 : présent quand l'utilisateur accepte d'ouvrir un original que Word lirait sans coupure des liens.
const WORD_HEADER: &str = "x-roomboard-word";
/// OS14 : origine de la page, seule admise à lire les octets d'un média (celle que le protocole de Tauri annonçait).
const APP_ORIGIN: &str = if cfg!(windows) {
    "http://tauri.localhost"
} else {
    "tauri://localhost"
};
/// OS12 : numéro du fichier envoyé par morceaux (`save_open`).
const DRAFT_HEADER: &str = "x-roomboard-draft";
/// OS12 : dossier des vidéos provisoires, dans le cache de l'application.
const VIDEOS: &str = "videos";
/// C16 (O23) : copies d'originaux gardées 7 jours.
const ORIGINALS_KEEP: Duration = Duration::from_secs(7 * 24 * 3600);
const QUIT_EVENT: &str = "roomboard://quit-requested";

#[derive(Clone, Copy, Serialize)]
struct Point {
    x: f64,
    y: f64,
}

#[derive(Clone, Serialize)]
struct DropPayload {
    paths: Vec<String>,
    position: Option<Point>,
    /// OS14 : ouvert par le système (second lancement, Finder), pas déposé.
    opened: bool,
}

/// Fichiers du lancement : rendus une fois à la page (`launch_files`) ; après, une ouverture passe par l'événement.
struct Launch(Mutex<(Vec<String>, bool)>);

fn strings(paths: &[PathBuf]) -> Vec<String> {
    paths
        .iter()
        .map(|p| p.to_string_lossy().into_owned())
        .collect()
}

/// `async` : la lecture d'un morceau (8 Mio au plus) ne bloque pas le fil principal de la fenêtre.
#[tauri::command]
async fn read_granted_file(
    granted: State<'_, GrantedPaths>,
    path: String,
    offset: u64,
    len: u64,
) -> Result<tauri::ipc::Response, String> {
    read_granted(&granted, &PathBuf::from(path), offset, len)
        .map(tauri::ipc::Response::new)
        .map_err(|e| e.to_string())
}

/// OU3 : un chemin choisi par le sélecteur de fichiers est dans la portée fs : il devient accordé ici, pour être lu par morceaux
/// (une sauvegarde de plusieurs centaines de Mo ne passe pas en un appel).
#[tauri::command]
async fn granted_file_size<R: Runtime>(
    app: AppHandle<R>,
    granted: State<'_, GrantedPaths>,
    path: String,
) -> Result<u64, String> {
    let path = PathBuf::from(path);
    granted.grant_if_in_scope(&path, |p| app.fs_scope().is_allowed(p));
    size_granted(&granted, &path).map_err(|e| e.to_string())
}

/// OS4 (H3) : document en corps brut, chemin dans l'en-tête `x-roomboard-path` ; écrit par `roomboard_shell::save`
/// (temporaire puis renommage), seulement si la cible réelle est dans la portée donnée par la boîte de fichiers ou, OS9,
/// dans les dossiers de la bibliothèque et des fonds. Seule écriture de fichier de la page.
#[tauri::command]
async fn save_document<R: Runtime>(
    app: AppHandle<R>,
    request: tauri::ipc::Request<'_>,
) -> Result<(), String> {
    let tauri::ipc::InvokeBody::Raw(bytes) = request.body() else {
        return Err("corps brut attendu".into());
    };
    let path = request
        .headers()
        .get(PATH_HEADER)
        .and_then(|v| v.to_str().ok())
        .and_then(originals::decode_name)
        .ok_or_else(|| "chemin absent".to_string())?;
    save::save_document(&PathBuf::from(path), bytes, |p| may_write(&app, p)).map_err(err)
}

fn may_write<R: Runtime>(app: &AppHandle<R>, p: &std::path::Path) -> bool {
    app.fs_scope().is_allowed(p)
        || app
            .path()
            .document_dir()
            .is_ok_and(|d| save::in_own_folders(p, &d))
}

/// OS12 (H16) : gros fichier envoyé par morceaux (un seul appel de 453 Mo reste sans réponse sous Windows, OS16). Même
/// portée et même remplacement sûr que `save_document` : la cible ne change qu'à `save_commit`. Rend le numéro du fichier.
#[tauri::command]
async fn save_open<R: Runtime>(
    app: AppHandle<R>,
    drafts: State<'_, Drafts>,
    path: String,
) -> Result<u64, String> {
    let draft = Draft::open(&PathBuf::from(path), |p| may_write(&app, p)).map_err(err)?;
    Ok(drafts.add(draft))
}

/// Morceau suivant, en corps brut ; numéro dans l'en-tête `x-roomboard-draft`.
#[tauri::command]
async fn save_piece(
    drafts: State<'_, Drafts>,
    request: tauri::ipc::Request<'_>,
) -> Result<(), String> {
    let tauri::ipc::InvokeBody::Raw(bytes) = request.body() else {
        return Err("corps brut attendu".into());
    };
    let id = request
        .headers()
        .get(DRAFT_HEADER)
        .and_then(|v| v.to_str().ok())
        .and_then(|v| v.parse().ok())
        .ok_or_else(|| "numéro absent".to_string())?;
    drafts.write(id, bytes).map_err(err)
}

#[tauri::command]
async fn save_commit(drafts: State<'_, Drafts>, id: u64) -> Result<(), String> {
    drafts.commit(id).map_err(err)
}

#[tauri::command]
async fn save_abandon(drafts: State<'_, Drafts>, id: u64) -> Result<(), String> {
    drafts.abandon(id);
    Ok(())
}

/// OS12 (E3-6) : vidéo du tableau écrite au fil de l'eau (`save_piece`) dans un fichier provisoire du cache.
#[tauri::command]
async fn video_open<R: Runtime>(
    app: AppHandle<R>,
    drafts: State<'_, Drafts>,
) -> Result<u64, String> {
    let dir = app.path().app_cache_dir().map_err(err)?.join(VIDEOS);
    Ok(drafts.add(Draft::scratch(&dir).map_err(err)?))
}

/// Range la vidéo finie au chemin choisi par la boîte ; en échec, elle reste pour un autre essai.
#[tauri::command]
async fn video_save<R: Runtime>(
    app: AppHandle<R>,
    drafts: State<'_, Drafts>,
    id: u64,
    path: String,
) -> Result<(), String> {
    drafts
        .save_scratch(id, &PathBuf::from(path), |p| may_write(&app, p))
        .map_err(err)
}

/// OT34 (C1) : copies de reprise ; `None` : dossier de données inaccessible, RoomBoard marche sans elles et la page le dit.
struct Reprise(Option<Recovery>);

impl Reprise {
    fn get(&self) -> Result<&Recovery, String> {
        self.0
            .as_ref()
            .ok_or_else(|| "dossier de données inaccessible".to_string())
    }
}

#[derive(Serialize)]
struct RecoveryCopy {
    id: String,
    saved: u64,
    bytes: u64,
}

#[derive(Serialize)]
struct RecoveryList {
    /// Nom de cette instance : la page numérote ses copies dessous (`<own>/<numéro>`).
    own: String,
    copies: Vec<RecoveryCopy>,
}

/// Copies laissées par un RoomBoard mort, prises par celui-ci, et celles de cette instance (page rechargée).
#[tauri::command]
async fn recovery_list(reprise: State<'_, Reprise>) -> Result<RecoveryList, String> {
    let r = reprise.get()?;
    let copies = r.orphans().map_err(err)?;
    Ok(RecoveryList {
        own: r.own().to_string(),
        copies: copies
            .into_iter()
            .map(|c| RecoveryCopy {
                id: c.id,
                saved: c.saved,
                bytes: c.bytes,
            })
            .collect(),
    })
}

/// Fichier `name` de la copie, écrit ensuite par `save_piece`, puis `save_commit` ou `save_abandon`. Jamais un chemin.
#[tauri::command]
async fn recovery_open(
    reprise: State<'_, Reprise>,
    drafts: State<'_, Drafts>,
    copy: String,
    name: String,
) -> Result<u64, String> {
    Ok(drafts.add(reprise.get()?.write(&copy, &name).map_err(err)?))
}

#[tauri::command]
async fn recovery_read(
    reprise: State<'_, Reprise>,
    copy: String,
    name: String,
    offset: u64,
    len: u64,
) -> Result<tauri::ipc::Response, String> {
    let bytes = reprise
        .get()?
        .read(&copy, &name, offset, len)
        .map_err(err)?;
    Ok(tauri::ipc::Response::new(bytes))
}

#[tauri::command]
async fn recovery_drop(reprise: State<'_, Reprise>, copy: String) -> Result<(), String> {
    reprise.get()?.remove(&copy).map_err(err)
}

/// Retient le fichier du document copié : seulement un document déjà choisi par l'utilisateur (portée fs). Sans `path` : aucun.
#[tauri::command]
async fn recovery_target<R: Runtime>(
    app: AppHandle<R>,
    reprise: State<'_, Reprise>,
    copy: String,
    path: Option<String>,
    stamp: String,
) -> Result<(), String> {
    let Some(path) = path else {
        return reprise.get()?.clear_target(&copy).map_err(err);
    };
    let path = chosen(&app, path)?;
    reprise.get()?.set_target(&copy, &path, &stamp).map_err(err)
}

/// Fichier du document repris, rendu à la portée d'écriture s'il n'a pas changé ; le chemin vient de la coque.
#[tauri::command]
async fn recovery_restore<R: Runtime>(
    app: AppHandle<R>,
    reprise: State<'_, Reprise>,
    copy: String,
) -> Result<Option<String>, String> {
    let Some(path) = reprise.get()?.target(&copy).filter(|p| is_document(p)) else {
        return Ok(None);
    };
    app.fs_scope().allow_file(&path).map_err(err)?;
    Ok(Some(path.to_string_lossy().into_owned()))
}

/// Document que l'utilisateur a choisi dans une boîte ou ouvert depuis le système pendant cette séance.
fn chosen<R: Runtime>(app: &AppHandle<R>, path: String) -> Result<PathBuf, String> {
    let path = PathBuf::from(path);
    if is_document(&path) && app.fs_scope().is_allowed(&path) {
        Ok(path)
    } else {
        Err(ReadError::NotGranted.to_string())
    }
}

/// OT34 (S5) : le document vient d'être ouvert ou enregistré ; rend l'état de son fichier (`recovery::stamp`).
#[tauri::command]
async fn recent_add<R: Runtime>(
    app: AppHandle<R>,
    recents: State<'_, Recents>,
    path: String,
) -> Result<String, String> {
    let path = chosen(&app, path)?;
    if let Err(e) = recents.add(&path) {
        eprintln!("RoomBoard : liste des derniers fichiers non écrite ({e})");
    }
    recovery::stamp(&path).map_err(err)
}

#[tauri::command]
async fn recent_list(recents: State<'_, Recents>) -> Result<Vec<String>, String> {
    Ok(recents.list())
}

/// Rend `path` lisible et enregistrable s'il est dans la liste. Rejet : `gone` (disparu, retiré), `away` (dossier absent),
/// `unknown` (jamais choisi : rien n'est ouvert).
#[tauri::command]
async fn recent_open<R: Runtime>(
    app: AppHandle<R>,
    recents: State<'_, Recents>,
    path: String,
) -> Result<(), String> {
    match recents.find(&path).map_err(err)? {
        Found::Ready if is_document(std::path::Path::new(&path)) => {
            app.fs_scope().allow_file(&path).map_err(err)
        }
        Found::Gone => Err("gone".into()),
        Found::Away => Err("away".into()),
        _ => Err("unknown".into()),
    }
}

#[tauri::command]
async fn recent_clear(recents: State<'_, Recents>) -> Result<(), String> {
    recents.clear().map_err(err)
}

/// Retire les temporaires à la sortie. Un disque qui ne répond plus ne la retient pas : 2 s au plus.
fn clear_drafts<R: Runtime>(app: &AppHandle<R>) {
    let (done, wait) = std::sync::mpsc::channel();
    let app = app.clone();
    std::thread::spawn(move || {
        app.state::<Drafts>().clear();
        if let Some(r) = app
            .try_state::<Reprise>()
            .as_ref()
            .and_then(|r| r.0.as_ref())
        {
            r.close();
        }
        let _ = done.send(());
    });
    let _ = wait.recv_timeout(Duration::from_secs(2));
}

/// OS76 : deux chemins d'onglets ouverts nomment-ils le même fichier ?
#[tauri::command]
async fn same_file(granted: State<'_, GrantedPaths>, a: String, b: String) -> Result<bool, String> {
    Ok(granted.same_file(Path::new(&a), Path::new(&b)))
}

/// Lie une vidéo : empreinte SHA-256 par morceaux (M27), puis accord du seul fichier au schéma `asset` (M28, OS14).
/// Un chemin choisi par le sélecteur de fichiers est dans la portée fs : il devient accordé ici.
#[tauri::command]
async fn link_media(
    app: AppHandle,
    granted: State<'_, GrantedPaths>,
    path: String,
) -> Result<String, String> {
    let p = PathBuf::from(path);
    let c = granted
        .grant_if_in_scope(&p, |p| app.fs_scope().is_allowed(p))
        .ok_or_else(|| ReadError::NotGranted.to_string())?;
    let hash = sha256_granted(&granted, &c).map_err(|e| e.to_string())?;
    granted.remember(&p);
    granted.allow_media(&p, &c);
    Ok(hash)
}

/// Retrouve une vidéo liée à l'ouverture (M29) : même taille, extension de média ; introuvable : `false`.
/// OS9 (H11) : sur un serveur jamais joint par un geste, rien n'est ouvert et le code `server` est rendu ; la page demande
/// à l'utilisateur, puis rappelle avec `confirmed`.
#[tauri::command]
async fn relink_media(
    app: AppHandle,
    granted: State<'_, GrantedPaths>,
    path: String,
    doc: Option<String>,
    size: u64,
    confirmed: bool,
) -> Result<bool, String> {
    let path = PathBuf::from(path);
    // OS76 : document ouvert par la boîte en `Z:` : sa forme de partage est retenue, un média nommé par elle n'est pas
    // redemandé.
    if let Some(doc) = doc.as_deref() {
        granted.grant_if_in_scope(Path::new(doc), |p| app.fs_scope().is_allowed(p));
    }
    match granted.access(&path, doc.as_deref()) {
        Access::Refused => return Ok(false),
        Access::Ask if !confirmed => return Err("server".into()),
        Access::Ask | Access::Open => {}
    }
    let canonical = match check_linked_media(&path, size) {
        Ok(c) => c,
        Err(ReadError::Io(_)) => return Ok(false),
        Err(e) => return Err(e.to_string()),
    };
    granted.remember(&path);
    granted.grant([canonical.clone()]);
    granted.allow_media(&path, &canonical);
    Ok(true)
}

#[tauri::command]
fn launch_files<R: Runtime>(app: AppHandle<R>, launch: State<'_, Launch>) -> Vec<String> {
    let mut l = launch.0.lock().unwrap_or_else(|e| e.into_inner());
    l.1 = true;
    let files = std::mem::take(&mut l.0);
    allow_documents(&app, &files.iter().map(PathBuf::from).collect::<Vec<_>>());
    files
}

/// OS14 : un document ouvert par le système (double-clic, lancement) est un choix de l'utilisateur : « Enregistrer » le
/// réécrit. La portée d'écriture ne gagne que ce fichier (chemin canonique déjà accordé), jamais son dossier.
fn allow_documents<R: Runtime>(app: &AppHandle<R>, paths: &[PathBuf]) {
    for p in paths.iter().filter(|p| is_document(p)) {
        if let Err(e) = app.fs_scope().allow_file(p) {
            eprintln!(
                "RoomBoard : {} s'enregistrera sous un autre nom ({e})",
                p.display()
            );
        }
    }
}

#[tauri::command]
fn quit_app(app: AppHandle) {
    app.exit(0);
}

/// OH1 (D22) : dossier `fonts/` des ressources ; introuvable ou illisible : une trace au journal, aucune police.
fn resolve_fonts(app: &AppHandle) -> Option<PathBuf> {
    let dir = app
        .path()
        .resolve("fonts", tauri::path::BaseDirectory::Resource)
        .map_err(|e| eprintln!("RoomBoard : polices livrées introuvables ({e})"))
        .ok()?;
    if dir.is_dir() {
        Some(dir)
    } else {
        eprintln!(
            "RoomBoard : polices livrées introuvables ({} n'est pas un dossier)",
            dir.display()
        );
        None
    }
}

/// État Office de la coque (C16) : racine de travail privée (cache de l'application, jamais `/tmp` partagé, O9),
/// convertisseur trouvé au lancement (O24), copies d'originaux surveillées (O21).
struct Office {
    root: PathBuf,
    converter: Option<Converter>,
    /// OH1 (D22) : polices livrées des ressources (`fonts/`), copiées dans chaque profil LibreOffice ; absent : aucune.
    fonts: Option<PathBuf>,
    originals: Originals,
    watching: AtomicBool,
}

#[derive(Serialize)]
struct ConvertedPayload {
    id: String,
    pdf: String,
    size: u64,
}

#[derive(Clone, Serialize)]
struct OriginalChanged {
    id: String,
    path: String,
    name: String,
}

/// O24 : vrai si LibreOffice ou Microsoft Office a été trouvé au lancement.
#[tauri::command]
fn office_converter(office: State<'_, Office>) -> bool {
    office.converter.is_some()
}

/// O8 à O12, O35 : conversion hors du fil principal (jusqu'à 120 s, une à la fois) ; le PDF accordé est lu ensuite par
/// `read_granted_file`, puis libéré par `release_conversion`. Rejet : code stable (`no-program`, `timeout`, …).
/// OS14 : `word` : l'utilisateur accepte de confier à Word un `.doc`, un `.rtf` ou un document qui en inclut un (code `word-consent` sinon).
#[tauri::command]
async fn convert_office(
    app: AppHandle,
    path: String,
    word: Option<bool>,
) -> Result<ConvertedPayload, String> {
    let handle = app.clone();
    let done = tauri::async_runtime::spawn_blocking(move || {
        let office = handle.state::<Office>();
        let granted = handle.state::<GrantedPaths>();
        // Un chemin choisi par le sélecteur de fichiers est dans la portée fs : il devient accordé ici.
        let path = PathBuf::from(path);
        let path = granted
            .grant_if_in_scope(&path, |p| handle.fs_scope().is_allowed(p))
            .unwrap_or(path);
        office::convert_with(
            &granted,
            &path,
            office.converter.as_ref(),
            &office.root,
            office.fonts.as_deref(),
            CONVERT_TIMEOUT,
            word == Some(true),
        )
    })
    .await
    .map_err(|e| e.to_string())?;
    if let Err(e) = &done {
        eprintln!("convert_office : {e}");
    }
    done.map(|c| ConvertedPayload {
        id: c.id,
        pdf: c.pdf.to_string_lossy().into_owned(),
        size: c.size,
    })
    .map_err(|e| e.code().to_string())
}

/// O35 : retire l'accord du PDF converti et supprime son dossier.
#[tauri::command]
fn release_conversion(office: State<'_, Office>, granted: State<'_, GrantedPaths>, id: String) {
    office::release_conversion(&granted, &office.root, &id);
}

/// T35 (correctif de T18, H5) : lien d'élément ouvert par l'application du système ; schéma contrôlé et ouverture dans
/// `roomboard_shell::links` (crate `open`, ShellExecuteW sous Windows), jamais par un plugin opener ; aucune
/// permission pour la page.
#[tauri::command]
async fn open_link(url: String) -> Result<(), String> {
    links::open_link(&url).map_err(|e| e.to_string())
}

/// O20 : octets de l'original en corps brut, nom dans l'en-tête `x-roomboard-name` ; copie contrôlée par
/// `roomboard_shell::originals`, ouverte depuis Rust (`open`, ShellExecuteW sous Windows) ; aucune permission pour la
/// page. Le fil de relevé part au premier appel. Rend l'id de la copie.
#[tauri::command]
async fn open_original(
    app: AppHandle,
    office: State<'_, Office>,
    request: tauri::ipc::Request<'_>,
) -> Result<String, String> {
    let tauri::ipc::InvokeBody::Raw(bytes) = request.body() else {
        return Err("corps brut attendu".into());
    };
    let name = request
        .headers()
        .get(NAME_HEADER)
        .and_then(|v| v.to_str().ok())
        .and_then(originals::decode_name)
        .ok_or_else(|| "nom absent".to_string())?;
    let word_ok = request.headers().contains_key(WORD_HEADER);
    originals::check_word_consent(&name, bytes, word_ok).map_err(|e| e.code().to_string())?;
    let (id, path) = office
        .originals
        .write(&name, bytes)
        .map_err(|e| e.code().to_string())?;
    originals::open_detached(&path).map_err(|e| e.to_string())?;
    if !office.watching.swap(true, Ordering::SeqCst) {
        spawn_watch(app.clone());
    }
    Ok(id)
}

/// O21 : relevé chaque seconde des seules copies écrites par `open_original` ; un changement stable est émis.
fn spawn_watch(app: AppHandle) {
    std::thread::spawn(move || loop {
        std::thread::sleep(Duration::from_secs(1));
        let office = app.state::<Office>();
        for (id, path) in office.originals.changed() {
            let name = office.originals.name_of(&id).unwrap_or_default();
            let payload = OriginalChanged {
                id,
                path: path.to_string_lossy().into_owned(),
                name,
            };
            if let Err(e) = app.emit(ORIGINAL_CHANGED_EVENT, payload) {
                eprintln!("RoomBoard : modification de l'original non transmise ({e})");
            }
        }
    });
}

/// O22 : la coque accorde la copie et émet un dépôt (patron `grant_and_emit`) : nouvel onglet par `importFiles` ; la
/// page ne nomme jamais un chemin.
#[tauri::command]
fn reimport_original(app: AppHandle, office: State<'_, Office>, id: String) -> Result<(), String> {
    let path = office
        .originals
        .path_of(&id)
        .ok_or_else(|| "original inconnu".to_string())?;
    grant_and_emit(&app, &[path], None, false);
    Ok(())
}

/// Accorde d'abord, émet ensuite (CL5b-13) : la page ne lit jamais un chemin pas encore accordé.
fn grant_and_emit<R: Runtime>(
    app: &AppHandle<R>,
    paths: &[PathBuf],
    position: Option<Point>,
    opened: bool,
) {
    let kept = app.state::<GrantedPaths>().grant(paths.iter().cloned());
    if kept.is_empty() {
        return;
    }
    if opened {
        allow_documents(app, &kept);
    }
    let payload = DropPayload {
        paths: strings(&kept),
        position,
        opened,
    };
    if let Err(e) = app.emit(DROPPED_EVENT, payload) {
        eprintln!("RoomBoard : dépôt non transmis ({e})");
    }
}

/// Fichiers que le système demande d'ouvrir pendant que l'application tourne : émis à la page, ou gardés pour
/// `launch_files` si elle ne les a pas encore demandés.
fn open_files<R: Runtime>(app: &AppHandle<R>, paths: Vec<PathBuf>) {
    let launch = app.state::<Launch>();
    let mut l = launch.0.lock().unwrap_or_else(|e| e.into_inner());
    if l.1 {
        drop(l);
        grant_and_emit(app, &paths, None, true);
    } else {
        let kept = app.state::<GrantedPaths>().grant(paths);
        l.0.extend(strings(&kept));
    }
}

/// OS9 (R8-6) : un second lancement s'arrête et passe ici ses arguments (programme en tête) et son dossier : ses fichiers
/// s'ouvrent dans la fenêtre existante, ramenée devant.
#[cfg(any(windows, target_os = "linux"))]
fn on_second_launch<R: Runtime>(app: &AppHandle<R>, args: Vec<String>, cwd: String) {
    let cwd = PathBuf::from(cwd);
    let paths = launch_paths(args.into_iter().skip(1), ASSOCIATED_EXTENSIONS);
    open_files(app, paths.into_iter().map(|p| cwd.join(p)).collect());
    if let Some(w) = app.get_webview_window(MAIN) {
        if let Err(e) = w.unminimize().and_then(|()| w.set_focus()) {
            eprintln!("RoomBoard : fenêtre non ramenée devant ({e})");
        }
    }
}

/// OS12 : toute sortie passe par `Exit` (dernière fenêtre fermée, `quit_app`, Cmd+Q) : les temporaires partent là.
fn on_event<R: Runtime>(app: &AppHandle<R>, event: RunEvent) {
    if let RunEvent::Exit = event {
        clear_drafts(app);
    }
    on_run_event(app, event);
}

/// macOS : fichiers ouverts par le Finder (association), et sortie demandée par Tauri gardée (CL5b-15) : la page demande
/// si un onglet est modifié, puis appelle `quit_app`. Cmd+Q ne passe pas par ici : voir `mac_menu` et `on_menu`. Sans fenêtre `main` (dernière fenêtre fermée), personne ne répondrait :
/// la sortie n'est pas empêchée.
#[cfg(target_os = "macos")]
fn on_run_event<R: Runtime>(app: &AppHandle<R>, event: RunEvent) {
    match event {
        RunEvent::Opened { urls } => {
            open_files(
                app,
                urls.iter().filter_map(|u| u.to_file_path().ok()).collect(),
            );
        }
        RunEvent::ExitRequested {
            code: None, api, ..
        } if app.get_webview_window(MAIN).is_some() => {
            api.prevent_exit();
            if let Err(e) = app.emit(QUIT_EVENT, ()) {
                eprintln!("RoomBoard : demande de sortie non transmise ({e})");
            }
        }
        _ => {}
    }
}

/// Linux et Windows : rien ne change (empêcher la sortie laisserait l'application sans fenêtre, CL5b-15).
#[cfg(not(target_os = "macos"))]
fn on_run_event<R: Runtime>(_app: &AppHandle<R>, _event: RunEvent) {}

/// OS18 : sur macOS, le « Quitter » prédéfini du menu par défaut envoie `terminate:` (muda 0.20.0) : AppKit termine le
/// processus sans `RunEvent::ExitRequested` (tao 0.37.2 n'a pas `applicationShouldTerminate:`), donc sans la question de
/// `on_run_event`. Une entrée à nous le remplace. « Quitter » du Dock et la fermeture de session passent encore par là.
const QUIT_ID: &str = "quit";

fn mac_menu<R: Runtime>(app: &AppHandle<R>) -> tauri::Result<Menu<R>> {
    let menu = Menu::default(app)?;
    // Premier sous-menu : celui de l'application, « Quitter » en dernier (tauri 2.12.5, `menu/menu.rs`).
    if let Some(MenuItemKind::Submenu(own)) = menu.items()?.first() {
        own.remove_at(own.items()?.len() - 1)?;
        let text = format!("Quit {}", app.package_info().name);
        own.append(&MenuItem::with_id(app, QUIT_ID, text, true, Some("Cmd+Q"))?)?;
    }
    Ok(menu)
}

/// Comme `ExitRequested` : sans fenêtre `main`, personne ne répondrait.
fn on_menu<R: Runtime>(app: &AppHandle<R>, id: &str) {
    if id != QUIT_ID {
        return;
    }
    if app.get_webview_window(MAIN).is_none() {
        app.exit(0);
    } else if let Err(e) = app.emit(QUIT_EVENT, ()) {
        eprintln!("RoomBoard : demande de sortie non transmise ({e})");
    }
}

/// C11a (P1) : position et taille de `main` avant l'annotation, rendues à la sortie.
#[derive(Default)]
struct SavedGeometry(Mutex<Option<Saved>>);

struct Saved {
    pos: PhysicalPosition<i32>,
    size: PhysicalSize<u32>,
    maximized: bool,
}

#[derive(Serialize)]
struct AnnotationSupport {
    supported: bool,
    reason: Option<&'static str>,
    screens: usize,
    transparent: bool,
}

fn err(e: impl std::fmt::Display) -> String {
    e.to_string()
}

fn main_window(app: &AppHandle) -> Result<tauri::WebviewWindow, String> {
    app.get_webview_window(MAIN)
        .ok_or_else(|| "fenêtre principale absente".to_string())
}

/// Écrans de la géométrie d'annotation : rectangle physique et échelle de chacun.
fn screens_of(monitors: &[tauri::Monitor]) -> Vec<(AnnRect, f64)> {
    monitors
        .iter()
        .map(|m| (rect_of(m), m.scale_factor()))
        .collect()
}

/// Centre de la fenêtre principale (position externe, taille intérieure), en pixels physiques.
fn center_of(pos: PhysicalPosition<i32>, size: PhysicalSize<u32>) -> (i32, i32) {
    (
        pos.x + (size.width / 2) as i32,
        pos.y + (size.height / 2) as i32,
    )
}

fn rect_of(m: &tauri::Monitor) -> AnnRect {
    let (p, s) = (m.position(), m.size());
    AnnRect {
        x: p.x,
        y: p.y,
        w: s.width,
        h: s.height,
    }
}

/// C11a (P16) : session détectée par l'environnement ; nombre d'écrans pour « Écran suivant » (P15). C11b (P18) :
/// transparence peinte ou non (compositeur X11 sondé par `capture::composited`).
#[tauri::command]
fn annotation_support(app: AppHandle) -> AnnotationSupport {
    let session = ann::detect_session(std::env::consts::OS, |k| std::env::var(k).ok());
    let screens = app
        .available_monitors()
        .map(|m| m.len())
        .unwrap_or(1)
        .max(1);
    let transparent = ann::transparency(session, capture::composited());
    match ann::supported(session) {
        Ok(()) => AnnotationSupport {
            supported: true,
            reason: None,
            screens,
            transparent,
        },
        Err(ann::Unsupported::Wayland) => AnnotationSupport {
            supported: false,
            reason: Some("wayland"),
            screens,
            transparent,
        },
    }
}

/// C11a (P1, P10, P11, P13, P15) : crée ou montre `annotate`, réduit `main` à la bande de la barre ; rend l'écran retenu.
/// `async` : un `WebviewWindowBuilder` dans une commande synchrone interbloque sous Windows (`webview_window.rs:58, 115`).
#[tauri::command]
async fn annotation_enter(
    app: AppHandle,
    saved: State<'_, SavedGeometry>,
    screen: Option<usize>,
    dock: String,
    thickness: f64,
) -> Result<usize, String> {
    let main = main_window(&app)?;
    let monitors = main.available_monitors().map_err(err)?;
    if monitors.is_empty() {
        return Err("aucun écran".into());
    }
    let screens = screens_of(&monitors);
    // Déjà réduite à la barre (réentrée) : la géométrie mémorisée reste celle d'avant la première entrée.
    let already = saved.0.lock().unwrap_or_else(|e| e.into_inner()).is_some();
    let maximized = main.is_maximized().map_err(err)?;
    if maximized && !already {
        main.unmaximize().map_err(err)?;
    }
    let pos = main.outer_position().map_err(err)?;
    let size = main.inner_size().map_err(err)?;
    {
        let mut s = saved.0.lock().unwrap_or_else(|e| e.into_inner());
        if s.is_none() {
            *s = Some(Saved {
                pos,
                size,
                maximized,
            });
        }
    }
    let center = center_of(pos, size);
    // C11b (P22) : même géométrie que `annotation_capture`, par la fonction pure partagée.
    let ann::Placement {
        index: i,
        bar,
        area,
        ..
    } = ann::placement(&screens, screen, center, &dock, thickness);
    let annotate = match app.get_webview_window(ANNOTATE) {
        Some(w) => w,
        None => {
            // vocabulaire : nom de fichier ou type technique, jamais montré
            let builder = WebviewWindowBuilder::new(
                &app,
                ANNOTATE,
                WebviewUrl::App("index.html?fenetre=annotation".into()),
            )
            .title("RoomBoard — annotation")
            .transparent(true)
            .decorations(false)
            .always_on_top(true)
            .skip_taskbar(true)
            .focused(false)
            .visible(false);
            #[cfg(windows)]
            let builder = builder.drag_and_drop(false);
            builder.build().map_err(err)?
        }
    };
    main.set_decorations(false).map_err(err)?;
    main.set_always_on_top(true).map_err(err)?;
    main.set_position(PhysicalPosition::new(bar.x, bar.y))
        .map_err(err)?;
    main.set_size(PhysicalSize::new(bar.w, bar.h))
        .map_err(err)?;
    annotate
        .set_position(PhysicalPosition::new(area.x, area.y))
        .map_err(err)?;
    annotate
        .set_size(PhysicalSize::new(area.w, area.h))
        .map_err(err)?;
    annotate.show().map_err(err)?;
    Ok(i)
}

fn restore_main(app: &AppHandle, saved: &SavedGeometry) -> Result<(), String> {
    let Some(Saved {
        pos,
        size,
        maximized,
    }) = saved.0.lock().unwrap_or_else(|e| e.into_inner()).take()
    else {
        return Ok(());
    };
    let main = main_window(app)?;
    for step in ann::restore_steps(maximized) {
        match step {
            RestoreStep::AlwaysOnTop(on) => main.set_always_on_top(on),
            RestoreStep::Decorations(on) => main.set_decorations(on),
            RestoreStep::Position => main.set_position(pos),
            RestoreStep::Size => main.set_size(size),
            RestoreStep::Maximize => main.maximize(),
        }
        .map_err(err)?;
    }
    Ok(())
}

/// C11a (P5) : `annotate` cachée (gardée pour la réentrée), `main` rendue à sa géométrie d'avant.
#[tauri::command]
fn annotation_exit(app: AppHandle, saved: State<'_, SavedGeometry>) -> Result<(), String> {
    if let Some(w) = app.get_webview_window(ANNOTATE) {
        w.set_ignore_cursor_events(false).map_err(err)?;
        w.hide().map_err(err)?;
    }
    restore_main(&app, &saved)
}

/// C11a (P13) : onglet d'annotation fermé : `annotate` détruite (sans `CloseRequested`).
#[tauri::command]
fn annotation_close(app: AppHandle, saved: State<'_, SavedGeometry>) -> Result<(), String> {
    if let Some(w) = app.get_webview_window(ANNOTATE) {
        w.destroy().map_err(err)?;
    }
    restore_main(&app, &saved)
}

/// C11a (P8, P9) : clic à travers `annotate` (tout ou rien par fenêtre).
#[tauri::command]
fn annotation_ignore(app: AppHandle, ignore: bool) -> Result<(), String> {
    match app.get_webview_window(ANNOTATE) {
        Some(w) => w.set_ignore_cursor_events(ignore).map_err(err),
        None => Ok(()),
    }
}

/// C11a (P9, DA5) : curseur en px CSS relatifs à la fenêtre appelante (`annotate`), ou `null` hors d'elle.
#[tauri::command]
fn annotation_cursor(window: tauri::WebviewWindow) -> Option<(f64, f64)> {
    let c = window.cursor_position().ok()?;
    let p = window.inner_position().ok()?;
    let s = window.inner_size().ok()?;
    let scale = window.scale_factor().ok()?;
    ann::cursor_in(
        (c.x, c.y),
        AnnRect {
            x: p.x,
            y: p.y,
            w: s.width,
            h: s.height,
        },
        scale,
    )
}

/// C11a (P16) : même exécutable, mêmes arguments, `GDK_BACKEND=x11` ; puis sortie (rien n'est modifié au démarrage).
#[tauri::command]
fn relaunch_compat(app: AppHandle) -> Result<(), String> {
    // `$APPIMAGE` sous AppImage : `current_exe()` pointerait dans un montage temporaire qui disparaît à la sortie.
    let exe = tauri::process::current_binary(&app.env()).map_err(err)?;
    let args = ann::relaunch_args(std::env::args_os());
    // OS9 (R8-6) : sans cela, la relance trouverait cette instance encore là et s'arrêterait.
    #[cfg(any(windows, target_os = "linux"))]
    tauri_plugin_single_instance::destroy(&app);
    ann::relaunch(&exe, &args, &ann::compat_env())
        .map_err(|e| format!("relance impossible : {e}"))?;
    app.exit(0);
    Ok(())
}

/// C11b (P27) : PNG accordé à la page, lu par `read_granted_file` puis libéré par `release_capture`.
#[derive(Serialize)]
struct CapturedPayload {
    id: String,
    path: String,
    size: u64,
    width: u32,
    height: u32,
}

/// C11b : échec technique (fenêtre, écran, fil) : journalisé, rendu à la page sous le code stable `failed`.
fn capture_failed(e: impl std::fmt::Display) -> String {
    eprintln!("annotation_capture : {e}");
    "failed".to_string()
}

/// C11b (P21 à P24, P27) : capture de l'écran de l'annotation (même géométrie que `annotation_enter`) sans nos
/// fenêtres : Wayland refusé avant tout, `annotate` (si montrée) et `main` cachées, 250 ms puis capture hors du fil
/// principal, fenêtres remontrées quoi qu'il arrive ; zone découpée, PNG écrit et accordé. Rejet : `denied`, `wayland`
/// ou `failed`. La logique vit dans `roomboard_shell::capture`.
#[tauri::command]
async fn annotation_capture(
    app: AppHandle,
    screen: Option<usize>,
    dock: String,
    thickness: f64,
) -> Result<CapturedPayload, String> {
    let session = ann::detect_session(std::env::consts::OS, |k| std::env::var(k).ok());
    capture::allowed(session).map_err(|e| e.code().to_string())?;
    // Avant de cacher quoi que ce soit : sans autorisation (macOS), la barre et l'annotation restent visibles.
    if !capture::authorized() {
        return Err(capture::CaptureError::Denied.code().to_string());
    }
    let main = main_window(&app).map_err(capture_failed)?;
    let monitors = main.available_monitors().map_err(capture_failed)?;
    if monitors.is_empty() {
        return Err(capture_failed("aucun écran"));
    }
    let screens = screens_of(&monitors);
    let pos = main.outer_position().map_err(capture_failed)?;
    let size = main.inner_size().map_err(capture_failed)?;
    let center = center_of(pos, size);
    let place = ann::placement(&screens, screen, center, &dock, thickness);
    let annotate = app
        .get_webview_window(ANNOTATE)
        .filter(|w| w.is_visible().unwrap_or(false));
    // Aucun `?` entre cacher et remontrer : un échec de `hide()` n'empêche pas de remontrer les deux fenêtres.
    let hidden = main
        .hide()
        .and_then(|()| annotate.as_ref().map_or(Ok(()), |w| w.hide()));
    let done = if hidden.is_ok() {
        let handle = app.clone();
        Some(
            tauri::async_runtime::spawn_blocking(move || {
                std::thread::sleep(Duration::from_millis(capture::HIDDEN_SETTLE_MS));
                let office = handle.state::<Office>();
                let granted = handle.state::<GrantedPaths>();
                capture::capture_area(&granted, &office.root, session, place.monitor, place.area)
            })
            .await,
        )
    } else {
        None
    };
    // Remontrées quoi qu'il arrive : la principale (barre), puis l'annotation (chacune tentée).
    let shown_main = main.show();
    let shown_annotate = annotate.as_ref().map_or(Ok(()), |w| w.show());
    if let Err(e) = shown_main.and(shown_annotate) {
        eprintln!("annotation_capture : fenêtres non remontrées ({e})");
    }
    hidden.map_err(capture_failed)?;
    let captured = done
        .ok_or_else(|| capture_failed("capture non lancée"))?
        .map_err(capture_failed)?
        .map_err(|e| {
            eprintln!("annotation_capture : {e}");
            e.code().to_string()
        })?;
    Ok(CapturedPayload {
        id: captured.id,
        path: captured.path.to_string_lossy().into_owned(),
        size: captured.size,
        width: captured.width,
        height: captured.height,
    })
}

/// C11b (P24) : accord du PNG retiré et fichier supprimé, que la lecture ait réussi ou non.
#[tauri::command]
fn release_capture(office: State<'_, Office>, granted: State<'_, GrantedPaths>, id: String) {
    capture::release(&granted, &office.root, &id);
}

fn main() {
    let granted = GrantedPaths::default();
    // Arguments non UTF-8 ignorés (`args()` paniquerait) : ils ne pourraient pas être relus par la page.
    let args = std::env::args_os()
        .skip(1)
        .filter_map(|a| a.into_string().ok());
    let at_launch = granted.grant(launch_paths(args, ASSOCIATED_EXTENSIONS));
    let builder = tauri::Builder::default();
    // OS9 (R8-6) : en premier, pour qu'un second lancement s'arrête avant tout le reste (macOS : le Finder s'en charge).
    #[cfg(any(windows, target_os = "linux"))]
    let builder = builder.plugin(tauri_plugin_single_instance::init(on_second_launch));
    // OS18 : macOS seulement ; compilé partout pour que Linux et Windows le vérifient.
    let builder = if cfg!(target_os = "macos") {
        builder
            .menu(mac_menu)
            .on_menu_event(|app, event| on_menu(app, event.id().as_ref()))
    } else {
        builder
    };
    let app = builder
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .manage(granted)
        .manage(Launch(Mutex::new((strings(&at_launch), false))))
        .manage(SavedGeometry::default())
        .manage(Drafts::default())
        .manage(google::Google::from_build())
        // C16 (O9, O23, O24) : racine privée dans le cache de l'application ; restes purgés ; convertisseur cherché une fois.
        // OS14 : le schéma `asset` des médias liés, à la place du protocole de Tauri (`media_serve`) : un chemin non
        // accordé est refusé sans être résolu, donc sans joindre le serveur d'un chemin réseau.
        // vocabulaire : nom de schéma technique, jamais montré
        .register_asynchronous_uri_scheme_protocol("asset", |ctx, request, responder| {
            let app = ctx.app_handle().clone();
            tauri::async_runtime::spawn_blocking(move || {
                let range = request.headers().get("range").and_then(|v| v.to_str().ok());
                let r = media_serve::respond(
                    &app.state::<GrantedPaths>(),
                    request.uri().path(),
                    range,
                    request.method() == tauri::http::Method::HEAD,
                    APP_ORIGIN,
                );
                let mut b = tauri::http::Response::builder().status(r.status);
                for (k, v) in r.headers {
                    b = b.header(k, v);
                }
                responder.respond(
                    b.body(r.body)
                        .unwrap_or_else(|_| tauri::http::Response::new(Vec::new())),
                );
            });
        })
        // OI69 (DA-3, DA-5) : page hôte du bloc de code, d'origine opaque (`sandbox allow-scripts` en en-tête), servie
        // depuis le frontendDist sous `rbbloc://localhost/bloc-hote.html` (Windows : `http://rbbloc.cadre.localhost/…`, OS9).
        // Un seul chemin ; tout autre, ou des octets sans la marque de la page (repli de Tauri sur index.html) : 404.
        .register_uri_scheme_protocol("rbbloc", |ctx, request| {
            let path = request.uri().path().to_string();
            // vocabulaire : nom de fichier ou type technique, jamais montré
            let body = ctx
                .app_handle()
                .asset_resolver()
                .get("bloc-hote.html".to_string())
                .map(|a| a.bytes);
            let r = roomboard_shell::bloc::bloc_response(&path, body);
            let mut b = tauri::http::Response::builder().status(r.status);
            for (k, v) in r.headers {
                b = b.header(k, v);
            }
            b.body(std::borrow::Cow::Owned(r.body)).unwrap_or_else(|_| {
                tauri::http::Response::builder()
                    .status(500)
                    .body(std::borrow::Cow::Owned(Vec::new()))
                    .expect("réponse vide")
            })
        })
        .setup(|app| {
            let root = app.path().app_cache_dir()?;
            std::fs::create_dir_all(&root)?;
            office::purge_conversions(&root);
            originals::purge(&root.join("originaux"), ORIGINALS_KEEP);
            capture::purge(&root);
            // Vidéos provisoires d'une session arrêtée net.
            let _ = std::fs::remove_dir_all(root.join(VIDEOS));
            // OT34 : données locales, jamais le profil itinérant : une copie peut peser des centaines de Mo.
            let local = app.path().app_local_data_dir()?;
            let reprise = Recovery::open(local.join("reprise"))
                .map_err(|e| eprintln!("RoomBoard : aucune copie de reprise ({e})"))
                .ok();
            app.manage(Reprise(reprise));
            app.manage(Recents::new(local.join("derniers-fichiers")));
            app.manage(Office {
                converter: office::find_converter(&Search::from_env()),
                fonts: resolve_fonts(app.handle()),
                originals: Originals::new(root.join("originaux")),
                root,
                watching: AtomicBool::new(false),
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            read_granted_file,
            granted_file_size,
            save_document,
            save_open,
            save_piece,
            save_commit,
            save_abandon,
            video_open,
            video_save,
            link_media,
            relink_media,
            same_file,
            launch_files,
            quit_app,
            office_converter,
            convert_office,
            release_conversion,
            open_original,
            reimport_original,
            annotation_support,
            annotation_enter,
            annotation_exit,
            annotation_close,
            annotation_ignore,
            annotation_cursor,
            relaunch_compat,
            annotation_capture,
            release_capture,
            open_link,
            recovery_list,
            recovery_open,
            recovery_read,
            recovery_drop,
            recovery_target,
            recovery_restore,
            recent_add,
            recent_list,
            recent_open,
            recent_clear,
            google::google_available,
            google::google_account,
            google::google_connect,
            google::google_cancel,
            google::google_disconnect,
            google::google_list,
            google::google_download,
            google::google_upload,
            google::google_trash,
            google::google_keep
        ])
        .on_window_event(|window, event| match event {
            // C11a (P18) : seuls les dépôts de `main` (réduite à la barre en annotation) sont accordés et émis.
            WindowEvent::DragDrop(DragDropEvent::Drop { paths, position })
                if window.label() == MAIN =>
            {
                let at = Point {
                    x: position.x,
                    y: position.y,
                };
                grant_and_emit(window.app_handle(), paths, Some(at), false);
            }
            // C11a (P13) : Alt+F4 ou Cmd+W sur `annotate` : comme Échap, la page principale sort de l'annotation.
            WindowEvent::CloseRequested { api, .. } if window.label() == ANNOTATE => {
                api.prevent_close();
                if let Err(e) = window.app_handle().emit_to(MAIN, EXIT_REQUEST_EVENT, ()) {
                    eprintln!("RoomBoard : demande de sortie de l'annotation non transmise ({e})");
                }
            }
            // C11a (P13) : `main` détruite : `annotate` aussi, aucun processus caché ne reste.
            WindowEvent::Destroyed if window.label() == MAIN => {
                if let Some(w) = window.app_handle().get_webview_window(ANNOTATE) {
                    let _ = w.destroy();
                }
            }
            _ => {}
        })
        .build(tauri::generate_context!())
        .expect("error while building RoomBoard");
    app.run(on_event);
}

/// OS4 (H3) : la commande jouée par le vrai canal de Tauri (corps brut, en-tête, portée du plugin fs), sans fenêtre.
#[cfg(test)]
mod tests {
    use super::*;
    use tauri::ipc::{CallbackFn, InvokeBody, InvokeResponseBody};
    use tauri::test::{get_ipc_response, mock_builder, mock_context, noop_assets, INVOKE_KEY};

    #[test]
    fn save_document_writes_only_what_the_dialog_allowed() {
        let dir = std::env::temp_dir().join(format!("roomboard-coque-{}", std::process::id()));
        std::fs::create_dir_all(&dir).expect("dossier");
        let app = mock_builder()
            .plugin(tauri_plugin_fs::init())
            .invoke_handler(tauri::generate_handler![save_document])
            .build(mock_context(noop_assets()))
            .expect("application");
        let window = WebviewWindowBuilder::new(&app, MAIN, WebviewUrl::default())
            .build()
            .expect("fenêtre");
        let save = |encoded: &str, bytes: &[u8]| {
            let mut headers = tauri::http::HeaderMap::new();
            headers.insert(PATH_HEADER, encoded.parse().expect("en-tête"));
            get_ipc_response(
                &window,
                tauri::webview::InvokeRequest {
                    cmd: "save_document".into(),
                    callback: CallbackFn(0),
                    error: CallbackFn(1),
                    url: if cfg!(any(windows, target_os = "android")) {
                        "http://tauri.localhost"
                    } else {
                        "tauri://localhost"
                    }
                    .parse()
                    .expect("url"),
                    body: InvokeBody::Raw(bytes.to_vec()),
                    headers,
                    invoke_key: INVOKE_KEY.to_string(),
                },
            )
        };
        // Comme `encodeURIComponent`, en plus large : chaque octet du chemin en pourcentage.
        let encode = |p: &std::path::Path| -> String {
            p.to_str()
                .expect("chemin UTF-8")
                .bytes()
                .map(|b| format!("%{b:02X}"))
                .collect()
        };
        let allowed = dir.join("Leçon 3.roomboard");
        let other = dir.join("autre.roomboard");
        std::fs::write(&other, b"ancien").expect("autre");
        // Ce que fait la boîte de fichiers (plugin dialog) quand l'utilisateur choisit un fichier neuf.
        app.fs_scope().allow_file(&allowed).expect("portée");
        save(&encode(&allowed), b"un").expect("fichier neuf");
        save(&encode(&allowed), b"deux").expect("remplacement");
        assert_eq!(std::fs::read(&allowed).expect("lu"), b"deux");
        assert_eq!(
            save(&encode(&other), b"x").err(),
            Some("fichier non accordé".into())
        );
        assert_eq!(std::fs::read(&other).expect("lu"), b"ancien");
        assert_eq!(std::fs::read_dir(&dir).expect("dossier").count(), 2);
        std::fs::remove_dir_all(&dir).expect("retiré");
    }

    /// OS12 (H16) : un gros fichier par morceaux, à la même portée ; la cible ne change qu'à la fin.
    #[test]
    fn a_file_sent_in_pieces_replaces_its_target_at_the_end() {
        let dir = std::env::temp_dir().join(format!("roomboard-morceaux-{}", std::process::id()));
        std::fs::create_dir_all(&dir).expect("dossier");
        let app = mock_builder()
            .plugin(tauri_plugin_fs::init())
            .manage(Drafts::default())
            .invoke_handler(tauri::generate_handler![
                save_open,
                save_piece,
                save_commit,
                save_abandon
            ])
            .build(mock_context(noop_assets()))
            .expect("application");
        let window = WebviewWindowBuilder::new(&app, MAIN, WebviewUrl::default())
            .build()
            .expect("fenêtre");
        let call = |cmd: &str, body: InvokeBody, id: Option<u64>| {
            let mut headers = tauri::http::HeaderMap::new();
            if let Some(id) = id {
                headers.insert(DRAFT_HEADER, id.into());
            }
            let request = tauri::webview::InvokeRequest {
                cmd: cmd.into(),
                callback: CallbackFn(0),
                error: CallbackFn(1),
                url: window.url().expect("adresse"),
                body,
                headers,
                invoke_key: INVOKE_KEY.to_string(),
            };
            get_ipc_response(&window, request)
        };
        let json = |v: serde_json::Value| InvokeBody::Json(v);
        let target = dir.join("Leçon 3.roomboard");
        std::fs::write(&target, b"ancien").expect("ancien");
        let open = || {
            call(
                "save_open",
                json(serde_json::json!({ "path": target })),
                None,
            )
        };
        assert_eq!(open().err(), Some("fichier non accordé".into()));
        app.fs_scope().allow_file(&target).expect("portée");
        let id: u64 = open().expect("ouvert").deserialize().expect("numéro");
        for piece in ["un, ", "deux"] {
            call("save_piece", InvokeBody::Raw(piece.into()), Some(id)).expect("morceau");
        }
        assert_eq!(std::fs::read(&target).expect("lu"), b"ancien");
        call("save_commit", json(serde_json::json!({ "id": id })), None).expect("fini");
        assert_eq!(std::fs::read(&target).expect("lu"), b"un, deux");
        assert!(call("save_piece", InvokeBody::Raw(vec![1]), Some(id)).is_err());
        let id: u64 = open().expect("ouvert").deserialize().expect("numéro");
        call("save_abandon", json(serde_json::json!({ "id": id })), None).expect("abandonné");
        assert_eq!(std::fs::read_dir(&dir).expect("dossier").count(), 1);
        open().expect("ouvert");
        on_event(app.handle(), RunEvent::Exit);
        assert_eq!(std::fs::read_dir(&dir).expect("dossier").count(), 1);
        std::fs::remove_dir_all(&dir).expect("retiré");
    }

    /// OT34 : la page écrit et relit une copie sans nommer de chemin, et ne rouvre qu'un fichier que la coque a retenu.
    #[test]
    fn copies_and_recent_files_never_open_a_path_from_the_page() {
        let dir =
            std::env::temp_dir().join(format!("roomboard-reprise-coque-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).expect("dossier");
        let app = mock_builder()
            .plugin(tauri_plugin_fs::init())
            .manage(Drafts::default())
            .manage(Reprise(Recovery::open(dir.join("reprise")).ok()))
            .manage(Recents::new(dir.join("derniers-fichiers")))
            .manage(GrantedPaths::default())
            .invoke_handler(tauri::generate_handler![
                save_piece,
                save_commit,
                recovery_list,
                recovery_open,
                recovery_read,
                recovery_drop,
                recovery_target,
                recovery_restore,
                recent_add,
                recent_list,
                recent_open,
                recent_clear,
                granted_file_size,
                read_granted_file
            ])
            .build(mock_context(noop_assets()))
            .expect("application");
        let window = WebviewWindowBuilder::new(&app, MAIN, WebviewUrl::default())
            .build()
            .expect("fenêtre");
        let send = |cmd: &str, body: InvokeBody, id: Option<u64>| {
            let mut headers = tauri::http::HeaderMap::new();
            if let Some(id) = id {
                headers.insert(DRAFT_HEADER, id.into());
            }
            let request = tauri::webview::InvokeRequest {
                cmd: cmd.into(),
                callback: CallbackFn(0),
                error: CallbackFn(1),
                url: window.url().expect("adresse"),
                body,
                headers,
                invoke_key: INVOKE_KEY.to_string(),
            };
            get_ipc_response(&window, request)
        };
        let call = |cmd: &str, v: serde_json::Value| send(cmd, InvokeBody::Json(v), None);
        let value = |r: Result<InvokeResponseBody, serde_json::Value>| {
            r.expect("accepté")
                .deserialize::<serde_json::Value>()
                .expect("JSON")
        };
        let list = value(call("recovery_list", serde_json::json!({})));
        assert_eq!(list["copies"], serde_json::json!([]));
        let copy = format!("{}/1", list["own"].as_str().expect("instance"));
        let id = value(call(
            "recovery_open",
            serde_json::json!({ "copy": copy, "name": "document" }),
        ))
        .as_u64()
        .expect("numéro");
        send("save_piece", InvokeBody::Raw(b"trait".to_vec()), Some(id)).expect("morceau");
        call("save_commit", serde_json::json!({ "id": id })).expect("rangé");
        let read = call(
            "recovery_read",
            serde_json::json!({ "copy": copy, "name": "document", "offset": 0, "len": 99 }),
        );
        assert!(matches!(read, Ok(InvokeResponseBody::Raw(b)) if b == b"trait"));
        assert!(call(
            "recovery_open",
            serde_json::json!({ "copy": "../x", "name": "document" })
        )
        .is_err());
        assert!(call(
            "recovery_open",
            serde_json::json!({ "copy": copy, "name": "../../secret" })
        )
        .is_err());

        let file = dir.join("cours.roomboard");
        std::fs::write(&file, b"lundi").expect("fichier");
        let refused = Some(serde_json::json!("fichier non accordé"));
        assert_eq!(
            call("recent_add", serde_json::json!({ "path": file })).err(),
            refused
        );
        assert_eq!(
            call(
                "recovery_target",
                serde_json::json!({ "copy": copy, "path": file, "stamp": "" })
            )
            .err(),
            refused
        );
        assert_eq!(
            call("recent_open", serde_json::json!({ "path": file })).err(),
            Some("unknown".into())
        );
        // OU3 : `granted_file_size` n'accorde qu'un fichier déjà dans la portée de la boîte.
        assert_eq!(
            call("granted_file_size", serde_json::json!({ "path": file })).err(),
            refused
        );
        let piece = || {
            call(
                "read_granted_file",
                serde_json::json!({ "path": file, "offset": 1, "len": 3 }),
            )
        };
        assert_eq!(piece().err(), refused);
        assert!(!app.fs_scope().is_allowed(&file), "un refus n'ouvre rien");

        app.fs_scope().allow_file(&file).expect("boîte");
        assert_eq!(
            value(call(
                "granted_file_size",
                serde_json::json!({ "path": file })
            )),
            serde_json::json!(5)
        );
        assert!(matches!(piece(), Ok(InvokeResponseBody::Raw(b)) if b == b"und"));
        let stamp = value(call("recent_add", serde_json::json!({ "path": file })));
        call(
            "recovery_target",
            serde_json::json!({ "copy": copy, "path": file, "stamp": stamp }),
        )
        .expect("retenue");
        assert_eq!(
            value(call(
                "recovery_restore",
                serde_json::json!({ "copy": copy })
            )),
            serde_json::json!(file)
        );
        std::fs::write(&file, b"mardi, ailleurs").expect("fichier");
        assert_eq!(
            value(call(
                "recovery_restore",
                serde_json::json!({ "copy": copy })
            )),
            serde_json::Value::Null
        );
        assert_eq!(
            value(call("recent_list", serde_json::json!({}))),
            serde_json::json!([file])
        );
        call("recent_open", serde_json::json!({ "path": file })).expect("dans la liste");
        std::fs::remove_file(&file).expect("retiré");
        assert_eq!(
            call("recent_open", serde_json::json!({ "path": file })).err(),
            Some("gone".into())
        );
        assert_eq!(
            value(call("recent_list", serde_json::json!({}))),
            serde_json::json!([])
        );

        call("recovery_drop", serde_json::json!({ "copy": copy })).expect("retirée");
        on_event(app.handle(), RunEvent::Exit);
        assert_eq!(
            std::fs::read_dir(dir.join("reprise"))
                .expect("base")
                .count(),
            1,
            "seul le verrou commun reste"
        );
        std::fs::remove_dir_all(&dir).expect("retiré");
    }

    /// OS8 (T1-2) : la vraie configuration (capacités et manifeste de `build.rs`), chaque commande de `generate_handler!`, les
    /// deux fenêtres. Une commande oubliée dans `build.rs` ou dans une capacité est refusée à la page : ce test la nomme.
    #[test]
    fn each_window_reaches_only_its_own_commands() {
        let app = mock_builder()
            .plugin(tauri_plugin_dialog::init())
            .plugin(tauri_plugin_fs::init())
            .invoke_handler(|invoke| {
                invoke.resolver.resolve(());
                true
            })
            .build(tauri::generate_context!())
            .expect("application");
        let window = |label: &str| {
            app.get_webview_window(label).unwrap_or_else(|| {
                WebviewWindowBuilder::new(&app, label, WebviewUrl::default())
                    .build()
                    .expect("fenêtre")
            })
        };
        let (main, annotate) = (window(MAIN), window(ANNOTATE));
        let reaches = |window: &tauri::WebviewWindow<tauri::test::MockRuntime>, cmd: &str| {
            let request = tauri::webview::InvokeRequest {
                cmd: cmd.into(),
                callback: CallbackFn(0),
                error: CallbackFn(1),
                url: window.url().expect("adresse"),
                body: InvokeBody::default(),
                headers: Default::default(),
                invoke_key: INVOKE_KEY.to_string(),
            };
            get_ipc_response(window, request).is_ok()
        };
        let commands: Vec<&str> = include_str!("main.rs")
            .split("generate_handler![\n")
            .nth(1)
            .and_then(|s| s.split(']').next())
            .expect("generate_handler!")
            .split(',')
            .map(|c| c.trim().trim_start_matches("google::"))
            .collect();
        assert!(commands.len() > 20, "{commands:?}");
        for c in commands {
            let own = ["annotation_cursor", "annotation_ignore"].contains(&c);
            assert_eq!(
                reaches(&main, c),
                c != "annotation_cursor",
                "{c}, fenêtre principale"
            );
            assert_eq!(reaches(&annotate, c), own, "{c}, fenêtre d'annotation");
        }
    }

    /// OS18 : l'entrée « Quitter » du menu de macOS (Cmd+Q) pose la question à la page au lieu de terminer l'application.
    #[test]
    fn the_quit_menu_entry_asks_the_page() {
        use tauri::Listener;
        let app = mock_builder()
            .build(mock_context(noop_assets()))
            .expect("application");
        WebviewWindowBuilder::new(&app, MAIN, WebviewUrl::default())
            .build()
            .expect("fenêtre");
        let (tx, rx) = std::sync::mpsc::channel();
        app.listen_any(QUIT_EVENT, move |_| {
            let _ = tx.send(());
        });
        on_menu(app.handle(), QUIT_ID);
        rx.recv_timeout(Duration::from_secs(5))
            .expect("question posée");
    }

    /// OS9 (R8-6) : fichiers d'un second lancement gardés tant que la page ne les a pas demandés, émis ensuite.
    #[cfg(any(windows, target_os = "linux"))]
    #[test]
    fn second_launch_opens_its_files_in_the_running_app() {
        use tauri::Listener;
        let dir = std::env::temp_dir().join(format!("roomboard-second-{}", std::process::id()));
        std::fs::create_dir_all(&dir).expect("dossier");
        std::fs::write(dir.join("a.roomboard"), b"x").expect("fichier");
        let file = strings(&[dir.join("a.roomboard").canonicalize().expect("canonique")]);
        std::fs::write(dir.join("voisin.roomboard"), b"v").expect("voisin");
        let app = mock_builder()
            .plugin(tauri_plugin_fs::init())
            .manage(GrantedPaths::default())
            .manage(Launch(Mutex::new((Vec::new(), false))))
            .build(mock_context(noop_assets()))
            .expect("application");
        let args = || {
            [
                "roomboard.exe",
                "--option",
                "a.roomboard",
                "note.txt",
                "absent.roomboard",
            ]
            .map(String::from)
            .to_vec()
        };
        let cwd = dir.to_string_lossy().into_owned();
        on_second_launch(app.handle(), args(), cwd.clone());
        assert_eq!(
            launch_files(app.handle().clone(), app.state::<Launch>()),
            file
        );
        let (tx, rx) = std::sync::mpsc::channel();
        app.listen_any(DROPPED_EVENT, move |e| {
            let _ = tx.send(e.payload().to_string());
        });
        on_second_launch(app.handle(), args(), cwd);
        let payload: serde_json::Value =
            serde_json::from_str(&rx.recv_timeout(Duration::from_secs(5)).expect("émis"))
                .expect("JSON");
        assert_eq!(payload["paths"], serde_json::json!(file));
        std::fs::remove_dir_all(&dir).expect("retiré");
    }

    /// OS14 : un `.roomboard` ouvert par le système s'enregistre sur place : lui seul, ni son voisin ni son dossier ;
    /// un dépôt n'ouvre aucun droit d'écriture (CL5b-4).
    #[test]
    fn only_a_document_opened_by_the_system_becomes_writable() {
        let dir = std::env::temp_dir().join(format!("roomboard-ecriture-{}", std::process::id()));
        std::fs::create_dir_all(&dir).expect("dossier");
        for name in [
            "lance.roomboard",
            "second.roomboard",
            "depose.roomboard",
            "voisin.roomboard",
            "cible.txt",
            "item.rbitem",
        ] {
            std::fs::write(dir.join(name), b"x").expect("fichier");
        }
        let app = mock_builder()
            .plugin(tauri_plugin_fs::init())
            .manage(GrantedPaths::default())
            .manage(Launch(Mutex::new((Vec::new(), false))))
            .build(mock_context(noop_assets()))
            .expect("application");
        let writable = |name: &str| app.fs_scope().is_allowed(dir.join(name));
        open_files(
            app.handle(),
            vec![dir.join("lance.roomboard"), dir.join("item.rbitem")],
        );
        #[cfg(unix)]
        {
            std::os::unix::fs::symlink(dir.join("cible.txt"), dir.join("lien.roomboard"))
                .expect("lien");
            open_files(app.handle(), vec![dir.join("lien.roomboard")]);
        }
        launch_files(app.handle().clone(), app.state::<Launch>());
        open_files(app.handle(), vec![dir.join("second.roomboard")]);
        grant_and_emit(app.handle(), &[dir.join("depose.roomboard")], None, false);
        assert!(writable("lance.roomboard") && writable("second.roomboard"));
        for name in [
            "depose.roomboard",
            "voisin.roomboard",
            "cible.txt",
            "item.rbitem",
            "neuf.roomboard",
        ] {
            assert!(!writable(name), "{name}");
        }
        std::fs::remove_dir_all(&dir).expect("retiré");
    }

    /// OS9 (H10) : même message, même clé ; seule l'adresse du cadre change. Sous `rbbloc.localhost` (jusqu'à la 0.1.3),
    /// Tauri exécuterait la commande.
    #[cfg(windows)]
    #[test]
    fn a_code_block_frame_commands_nothing() {
        #[tauri::command]
        fn ping() -> bool {
            true
        }
        let app = mock_builder()
            .plugin(tauri_plugin_fs::init())
            .register_uri_scheme_protocol("rbbloc", |_, _| tauri::http::Response::new(Vec::new()))
            .invoke_handler(tauri::generate_handler![ping])
            .build(mock_context(noop_assets()))
            .expect("application");
        let window = WebviewWindowBuilder::new(&app, MAIN, WebviewUrl::default())
            .build()
            .expect("fenêtre");
        let call = |url: &str| {
            get_ipc_response(
                &window,
                tauri::webview::InvokeRequest {
                    cmd: "ping".into(),
                    callback: CallbackFn(0),
                    error: CallbackFn(1),
                    url: url.parse().expect("url"),
                    body: InvokeBody::default(),
                    headers: Default::default(),
                    invoke_key: INVOKE_KEY.to_string(),
                },
            )
            .is_ok()
        };
        assert!(call("http://tauri.localhost"));
        assert!(call("http://rbbloc.localhost/bloc-hote.html"));
        assert!(!call("http://rbbloc.cadre.localhost/bloc-hote.html"));
    }
}
