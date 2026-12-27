//! OU4 : connexion Google facultative, vue par la page. Rien ne part avant `google_connect`, appelée par un geste de
//! l'enseignant ; la page ne voit ni jeton ni adresse. Sans identifiant à la construction, `google_available` rend faux.
use std::collections::BTreeMap;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Duration;

use roomboard_google::{system_store, Client, Code, Config, DriveFile, Error, Kind};
use roomboard_shell::{links, originals};
use serde::Deserialize;
use tauri::{AppHandle, Manager, Runtime, State};

/// Fichier envoyé : sorte, nom et propriétés en JSON, encodés en pourcentage ; le contenu est le corps brut.
const FILE_HEADER: &str = "x-roomboard-cloud";
/// Temps laissé à l'enseignant pour se connecter dans son navigateur.
const CONNECT_WAIT: Duration = Duration::from_secs(300);

#[derive(Default)]
pub struct Google {
    client: Option<Arc<Client>>,
    /// Un drapeau par tentative : en relancer une arrête la précédente.
    cancel: Mutex<Arc<AtomicBool>>,
}

impl Google {
    pub fn from_build() -> Self {
        Google {
            client: Config::from_build().map(|c| Arc::new(Client::new(c, system_store()))),
            cancel: Mutex::default(),
        }
    }
}

async fn with<T: Send + 'static>(
    google: &Google,
    act: impl FnOnce(&Client) -> Result<T, Error> + Send + 'static,
) -> Result<T, Error> {
    let client = google
        .client
        .clone()
        .ok_or_else(|| Error::new(Code::Blocked, "connexion Google absente de cette version"))?;
    tauri::async_runtime::spawn_blocking(move || act(&client))
        .await
        .map_err(|e| Error::new(Code::Server, e))?
}

#[tauri::command]
pub fn google_available(google: State<'_, Google>) -> bool {
    google.client.is_some()
}

#[tauri::command]
pub async fn google_account(google: State<'_, Google>) -> Result<Option<String>, Error> {
    with(&google, |c| Ok(c.account())).await
}

#[tauri::command]
pub async fn google_connect(google: State<'_, Google>, expected: Option<String>) -> Result<String, Error> {
    let cancel = Arc::new(AtomicBool::new(false));
    std::mem::replace(&mut *google.cancel.lock().expect("annulation"), cancel.clone()).store(true, Ordering::SeqCst);
    with(&google, move |c| {
        c.connect(
            expected.as_deref(),
            &|url| links::open_link(url).map_err(|e| e.to_string()),
            &cancel,
            CONNECT_WAIT,
        )
    })
    .await
}

#[tauri::command]
pub fn google_cancel(google: State<'_, Google>) {
    google.cancel.lock().expect("annulation").store(true, Ordering::SeqCst);
}

/// Déconnexion : jeton révoqué et oublié ; les copies de travail de la coque (originaux, vidéos) partent aussi.
#[tauri::command]
pub async fn google_disconnect<R: Runtime>(
    app: AppHandle<R>,
    google: State<'_, Google>,
) -> Result<bool, Error> {
    if let Ok(cache) = app.path().app_cache_dir() {
        for dir in ["originaux", "videos", "captures", "conversions"] {
            // Absent, ou tenu par un autre programme : la déconnexion continue.
            let _ = std::fs::remove_dir_all(cache.join(dir));
            let _ = std::fs::create_dir_all(cache.join(dir));
        }
    }
    with(&google, |c| Ok(c.disconnect())).await
}

#[tauri::command]
pub async fn google_list(google: State<'_, Google>) -> Result<Vec<DriveFile>, Error> {
    with(&google, Client::list).await
}

#[tauri::command]
pub async fn google_download(
    google: State<'_, Google>,
    id: String,
) -> Result<tauri::ipc::Response, Error> {
    with(&google, move |c| c.download(&id))
        .await
        .map(tauri::ipc::Response::new)
}

#[derive(Deserialize)]
struct Sent {
    kind: Kind,
    name: String,
    props: BTreeMap<String, String>,
}

fn sent(header: Option<&str>) -> Result<Sent, Error> {
    header
        .and_then(originals::decode_name)
        .and_then(|j| serde_json::from_str(&j).ok())
        .ok_or_else(|| Error::new(Code::Server, "description du fichier absente"))
}

#[tauri::command]
pub async fn google_upload(
    google: State<'_, Google>,
    request: tauri::ipc::Request<'_>,
) -> Result<DriveFile, Error> {
    let tauri::ipc::InvokeBody::Raw(bytes) = request.body() else {
        return Err(Error::new(Code::Server, "corps brut attendu"));
    };
    let what = sent(
        request
            .headers()
            .get(FILE_HEADER)
            .and_then(|v| v.to_str().ok()),
    )?;
    let bytes = bytes.clone();
    with(&google, move |c| {
        c.upload(what.kind, &what.name, &what.props, &bytes)
    })
    .await
}

#[tauri::command]
pub async fn google_trash(google: State<'_, Google>, id: String) -> Result<(), Error> {
    with(&google, move |c| c.trash(&id)).await
}

#[tauri::command]
pub async fn google_keep(google: State<'_, Google>, id: String, name: String) -> Result<(), Error> {
    with(&google, move |c| c.keep_aside(&id, &name)).await
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_file_description_comes_percent_encoded() {
        let json = r#"{"kind":"board","name":"Été.roomboard","props":{}}"#;
        let encoded: String = json.bytes().map(|b| format!("%{b:02X}")).collect();
        let what = sent(Some(&encoded)).expect("lue");
        assert_eq!(
            (what.kind, what.name.as_str()),
            (Kind::Board, "Été.roomboard")
        );
        assert!(sent(None).is_err());
        assert!(sent(Some("%7B")).is_err());
    }
}
