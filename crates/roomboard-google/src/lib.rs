//! OU4 : connexion Google facultative. La seule partie de RoomBoard qui parle au réseau, et seulement après un geste de
//! l'enseignant. La page ne voit ni jeton ni adresse : elle nomme des fichiers par leur identifiant Drive.
mod endpoints;
mod oauth;
mod vault;

use std::collections::BTreeMap;
use std::net::TcpListener;
use std::sync::atomic::AtomicBool;
use std::sync::Mutex;
use std::time::{Duration, Instant};

use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

pub use endpoints::{Endpoints, SCOPE};
#[cfg(any(windows, target_os = "macos"))]
pub use vault::SystemStore;
pub use vault::{system_store, MemoryStore, SecretStore};

/// Envoi et réception bornés : la page tient le fichier en mémoire.
pub const FILE_MAX: u64 = 100 * 1024 * 1024;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "kebab-case")]
pub enum Code {
    Offline,
    Revoked,
    Quota,
    Blocked,
    Cancelled,
    TooBig,
    NotFound,
    OtherAccount,
    Vault,
    Server,
}

#[derive(Debug, Serialize)]
pub struct Error {
    pub code: Code,
    pub detail: String,
}

impl Error {
    pub fn new(code: Code, detail: impl std::fmt::Display) -> Self {
        Error {
            code,
            detail: detail.to_string(),
        }
    }
}

#[derive(Clone, Debug)]
pub struct Config {
    pub client_id: String,
    /// Une application installée ne peut pas le tenir secret ; Google l'accepte comme tel.
    pub client_secret: Option<String>,
    pub endpoints: Endpoints,
}

impl Config {
    /// L'identifiant donné à la construction ; `None` : la connexion n'existe pas dans cette version.
    pub fn from_build() -> Option<Config> {
        let id = option_env!("ROOMBOARD_GOOGLE_CLIENT_ID")
            .unwrap_or("")
            .trim();
        let secret = option_env!("ROOMBOARD_GOOGLE_CLIENT_SECRET")
            .unwrap_or("")
            .trim();
        (!id.is_empty()).then(|| Config {
            client_id: id.into(),
            client_secret: (!secret.is_empty()).then(|| secret.into()),
            endpoints: Endpoints::google(),
        })
    }
}

/// Ce qu'est un fichier de RoomBoard dans le Drive (`appProperties.rb`) ; il le reste si l'enseignant le déplace.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Kind {
    Env,
    Board,
    Export,
    /// Une version mise de côté (réglages d'un autre poste) : gardée, jamais relue.
    Kept,
}

impl Kind {
    fn tag(self) -> &'static str {
        match self {
            Kind::Env => "env",
            Kind::Board => "board",
            Kind::Export => "export",
            Kind::Kept => "kept",
        }
    }
    fn of(tag: &str) -> Option<Kind> {
        [Kind::Env, Kind::Board, Kind::Export, Kind::Kept]
            .into_iter()
            .find(|k| k.tag() == tag)
    }
    /// Dossier visible, sous « RoomBoard ».
    fn folder(self) -> (&'static str, &'static str) {
        match self {
            Kind::Env | Kind::Kept => ("dir-env", "Environnement"),
            Kind::Board => ("dir-board", "Tableaux"),
            Kind::Export => ("dir-export", "Exports"),
        }
    }
}

#[derive(Debug, Serialize)]
pub struct DriveFile {
    pub id: String,
    pub name: String,
    pub kind: Kind,
    pub props: BTreeMap<String, String>,
    pub modified: String,
    pub size: u64,
}

#[derive(Serialize, Deserialize)]
struct Secret {
    refresh: String,
    email: String,
}

// vocabulaire : type technique des requêtes, jamais montré
const JSON: &str = "application/json";
const MIME_FOLDER: &str = "application/vnd.google-apps.folder";
const FIELDS: &str = "id,name,mimeType,appProperties,modifiedTime,size";

pub struct Client {
    config: Config,
    store: Box<dyn SecretStore>,
    agent: ureq::Agent,
    access: Mutex<Option<(String, Instant)>>,
    /// Un seul à la fois : deux envois ne créeraient pas deux fois le même dossier.
    folders: Mutex<BTreeMap<String, String>>,
}

type Response = ureq::http::Response<ureq::Body>;

fn offline(e: ureq::Error) -> Error {
    Error::new(Code::Offline, e)
}

fn text(r: &mut Response) -> Result<String, Error> {
    r.body_mut().read_to_string().map_err(offline)
}

/// Le corps d'une réponse réussie, sinon la raison. Le corps d'un refus n'est pas répété : il peut citer un jeton.
fn checked(mut r: Response) -> Result<Response, Error> {
    let status = r.status().as_u16();
    if (200..300).contains(&status) {
        return Ok(r);
    }
    let body = text(&mut r).unwrap_or_default();
    let code = if body.contains("storageQuotaExceeded") {
        Code::Quota
    } else if status == 401 || body.contains("invalid_grant") {
        Code::Revoked
    } else if body.contains("admin_policy")
        || body.contains("org_internal")
        || body.contains("domainPolicy")
        || body.contains("appNotAuthorizedToFile")
    {
        Code::Blocked
    } else if status == 404 {
        Code::NotFound
    } else if status == 407 {
        Code::Offline
    } else {
        Code::Server
    };
    Err(Error::new(code, format!("réponse {status}")))
}

fn parsed(r: Response) -> Result<Value, Error> {
    let mut r = checked(r)?;
    serde_json::from_str(&text(&mut r)?).map_err(|e| Error::new(Code::Server, e))
}

fn safe_id(id: &str) -> Result<&str, Error> {
    if !id.is_empty()
        && id
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_')
    {
        Ok(id)
    } else {
        Err(Error::new(Code::NotFound, "identifiant refusé"))
    }
}

impl Client {
    pub fn new(config: Config, store: Box<dyn SecretStore>) -> Self {
        let agent = ureq::Agent::config_builder()
            .http_status_as_error(false)
            .max_redirects(0)
            .timeout_connect(Some(Duration::from_secs(15)))
            .timeout_global(Some(Duration::from_secs(600)))
            .https_only(config.endpoints.api.starts_with("https://"))
            .tls_config(
                ureq::tls::TlsConfig::builder()
                    .provider(ureq::tls::TlsProvider::NativeTls)
                    .root_certs(ureq::tls::RootCerts::PlatformVerifier)
                    .build(),
            )
            .build()
            .into();
        Client {
            config,
            store,
            agent,
            access: Mutex::default(),
            folders: Mutex::default(),
        }
    }

    fn secret(&self) -> Option<Secret> {
        serde_json::from_str(&self.store.load()?).ok()
    }

    pub fn account(&self) -> Option<String> {
        self.secret().map(|s| s.email)
    }

    fn token_call(&self, fields: &[(&str, &str)]) -> Result<Value, Error> {
        let mut form = vec![("client_id", self.config.client_id.as_str())];
        if let Some(s) = &self.config.client_secret {
            form.push(("client_secret", s.as_str()));
        }
        form.extend_from_slice(fields);
        parsed(
            self.agent
                .post(&self.config.endpoints.token)
                .send_form(form)
                .map_err(offline)?,
        )
    }

    fn keep_access(&self, v: &Value) -> Result<String, Error> {
        let token = v["access_token"]
            .as_str()
            .ok_or_else(|| Error::new(Code::Server, "jeton absent"))?
            .to_string();
        let life = v["expires_in"].as_u64().unwrap_or(0).saturating_sub(60);
        *self.access.lock().expect("jeton") =
            Some((token.clone(), Instant::now() + Duration::from_secs(life)));
        Ok(token)
    }

    fn bearer(&self) -> Result<String, Error> {
        if let Some((t, until)) = &*self.access.lock().expect("jeton") {
            if Instant::now() < *until {
                return Ok(format!("Bearer {t}"));
            }
        }
        let secret = self
            .secret()
            .ok_or_else(|| Error::new(Code::Revoked, "non connecté"))?;
        let v = self.token_call(&[
            ("grant_type", "refresh_token"),
            ("refresh_token", &secret.refresh),
        ])?;
        Ok(format!("Bearer {}", self.keep_access(&v)?))
    }

    /// Ouvre le navigateur du système (`open`), attend son retour et range le jeton. Rend l'adresse du compte.
    pub fn connect(
        &self,
        expected: Option<&str>,
        open: &dyn Fn(&str) -> Result<(), String>,
        cancel: &AtomicBool,
        wait: Duration,
    ) -> Result<String, Error> {
        let listener = TcpListener::bind("127.0.0.1:0").map_err(|e| Error::new(Code::Server, e))?;
        let port = listener
            .local_addr()
            .map_err(|e| Error::new(Code::Server, e))?
            .port();
        let redirect = format!("http://127.0.0.1:{port}");
        let (verifier, state) = (oauth::random()?, oauth::random()?);
        let query: Vec<String> = [
            ("client_id", self.config.client_id.as_str()),
            ("redirect_uri", &redirect),
            ("response_type", "code"),
            ("scope", SCOPE),
            ("code_challenge", &oauth::challenge(&verifier)),
            ("code_challenge_method", "S256"),
            ("state", &state),
            // Poste partagé : toujours demander quel compte.
            ("prompt", "select_account consent"),
            ("access_type", "offline"),
        ]
        .iter()
        .map(|(k, v)| format!("{k}={}", oauth::escape(v)))
        .collect();
        open(&format!(
            "{}?{}",
            self.config.endpoints.auth,
            query.join("&")
        ))
        .map_err(|e| Error::new(Code::Server, e))?;
        let code = oauth::wait_for_code(&listener, &state, cancel, wait)?;
        drop(listener);
        let v = self.token_call(&[
            ("grant_type", "authorization_code"),
            ("code", &code),
            ("code_verifier", &verifier),
            ("redirect_uri", &redirect),
        ])?;
        let refresh = v["refresh_token"]
            .as_str()
            .ok_or_else(|| Error::new(Code::Server, "jeton de renouvellement absent"))?
            .to_string();
        let token = v["access_token"]
            .as_str()
            .ok_or_else(|| Error::new(Code::Server, "jeton absent"))?
            .to_string();
        let about = parsed(
            self.agent
                .get(format!("{}/about", self.config.endpoints.api))
                .query("fields", "user(emailAddress)")
                .header("authorization", format!("Bearer {token}"))
                .call()
                .map_err(offline)?,
        )?;
        // Le compte est contrôlé avant de garder quoi que ce soit : aucun envoi ne peut partir chez un autre.
        let email = about["user"]["emailAddress"]
            .as_str()
            .ok_or_else(|| Error::new(Code::Server, "compte sans adresse"))?
            .to_string();
        if expected.is_some_and(|e| e != email) {
            self.revoke(&refresh);
            return Err(Error::new(Code::OtherAccount, "autre compte"));
        }
        self.folders.lock().expect("dossiers").clear();
        self.keep_access(&v)?;
        self.store.save(
            &serde_json::to_string(&Secret {
                refresh,
                email: email.clone(),
            })
            .map_err(|e| Error::new(Code::Server, e))?,
        )?;
        Ok(email)
    }

    fn revoke(&self, refresh: &str) -> bool {
        let request = self
            .agent
            .post(&self.config.endpoints.revoke)
            .config()
            .timeout_global(Some(Duration::from_secs(10)))
            .build();
        request
            .send_form([("token", refresh)])
            .is_ok_and(|r| r.status().is_success())
    }

    /// Oublie le jeton, quoi qu'il arrive ; rend `false` si Google n'a pas confirmé la révocation.
    pub fn disconnect(&self) -> bool {
        let secret = self.secret();
        *self.access.lock().expect("jeton") = None;
        self.folders.lock().expect("dossiers").clear();
        // Le coffre d'abord : un réseau lent ne laisse pas le jeton sur le poste.
        let cleared = self.store.clear().is_ok();
        secret.is_none_or(|s| self.revoke(&s.refresh)) && cleared
    }

    /// Tous les fichiers que RoomBoard a créés et qui ne sont pas à la corbeille, dossiers compris.
    fn raw_list(&self) -> Result<Vec<Value>, Error> {
        let mut out = Vec::new();
        let mut page: Option<String> = None;
        loop {
            let mut req = self
                .agent
                .get(format!("{}/files", self.config.endpoints.api))
                .query("q", "trashed=false and 'me' in owners")
                .query("pageSize", "1000")
                .query("fields", format!("nextPageToken,files({FIELDS})"));
            if let Some(p) = &page {
                req = req.query("pageToken", p);
            }
            let v = parsed(
                req.header("authorization", self.bearer()?)
                    .call()
                    .map_err(offline)?,
            )?;
            out.extend(v["files"].as_array().cloned().unwrap_or_default());
            page = v["nextPageToken"].as_str().map(str::to_string);
            if page.is_none() {
                return Ok(out);
            }
        }
    }

    pub fn list(&self) -> Result<Vec<DriveFile>, Error> {
        Ok(self.raw_list()?.iter().filter_map(drive_file).collect())
    }

    fn create_folder(&self, tag: &str, name: &str, parent: Option<&str>) -> Result<String, Error> {
        let mut meta = json!({"name": name, "mimeType": MIME_FOLDER, "appProperties": {"rb": tag}});
        if let Some(p) = parent {
            meta["parents"] = json!([p]);
        }
        let v = parsed(
            self.agent
                .post(format!("{}/files", self.config.endpoints.api))
                .header("authorization", self.bearer()?)
                .header("content-type", JSON)
                .send(meta.to_string())
                .map_err(offline)?,
        )?;
        v["id"]
            .as_str()
            .map(str::to_string)
            .ok_or_else(|| Error::new(Code::Server, "dossier sans identifiant"))
    }

    fn folder(&self, kind: Kind) -> Result<String, Error> {
        let (tag, name) = kind.folder();
        let mut known = self.folders.lock().expect("dossiers");
        if let Some(id) = known.get(tag) {
            return Ok(id.clone());
        }
        let listed = self.raw_list()?;
        let found = |tag: &str| {
            listed
                .iter()
                .filter(|f| f["mimeType"] == MIME_FOLDER && f["appProperties"]["rb"] == tag)
                .filter_map(|f| f["id"].as_str())
                .min()
                .map(str::to_string)
        };
        let root = match found("dir-root") {
            Some(id) => id,
            None => self.create_folder("dir-root", "RoomBoard", None)?,
        };
        let id = match found(tag) {
            Some(id) => id,
            None => self.create_folder(tag, name, Some(&root))?,
        };
        known.insert(tag.to_string(), id.clone());
        Ok(id)
    }

    /// Toujours un fichier neuf : rien n'est réécrit, donc rien d'un autre poste n'est recouvert. Coupé en route, le
    /// fichier n'existe pas.
    pub fn upload(
        &self,
        kind: Kind,
        name: &str,
        props: &BTreeMap<String, String>,
        data: &[u8],
    ) -> Result<DriveFile, Error> {
        if data.len() as u64 > FILE_MAX {
            return Err(Error::new(Code::TooBig, name));
        }
        let parent = self.folder(kind)?;
        let mut all = props.clone();
        all.insert("rb".into(), kind.tag().into());
        let meta = json!({"name": name, "parents": [parent], "appProperties": all});
        let start = checked(
            self.agent
                .post(format!("{}/files", self.config.endpoints.upload))
                .query("uploadType", "resumable")
                .query("fields", FIELDS)
                .header("authorization", self.bearer()?)
                .header("content-type", JSON)
                .header("x-upload-content-length", data.len().to_string())
                .send(meta.to_string())
                .map_err(offline)?,
        );
        // Un dossier supprimé à la main : relu au prochain essai.
        if start.is_err() {
            self.folders.lock().expect("dossiers").clear();
        }
        let start = start?;
        let session = start
            .headers()
            .get("location")
            .and_then(|h| h.to_str().ok())
            .ok_or_else(|| Error::new(Code::Server, "session d'envoi absente"))?;
        // La session ne sort pas du serveur d'envoi : le contenu n'est jamais envoyé ailleurs.
        if !session.starts_with(origin(&self.config.endpoints.upload)) {
            return Err(Error::new(Code::Server, "adresse d'envoi inattendue"));
        }
        let v = parsed(
            self.agent
                .put(session)
                .header("authorization", self.bearer()?)
                .send(data)
                .map_err(offline)?,
        )?;
        drive_file(&v).ok_or_else(|| Error::new(Code::Server, "envoi sans fichier"))
    }

    pub fn download(&self, id: &str) -> Result<Vec<u8>, Error> {
        let url = format!("{}/files/{}", self.config.endpoints.api, safe_id(id)?);
        let mut r = checked(
            self.agent
                .get(url)
                .query("alt", "media")
                .header("authorization", self.bearer()?)
                .call()
                .map_err(offline)?,
        )?;
        r.body_mut()
            .with_config()
            .limit(FILE_MAX)
            .read_to_vec()
            .map_err(|e| match e {
                ureq::Error::BodyExceedsLimit(_) => Error::new(Code::TooBig, "fichier trop gros"),
                e => offline(e),
            })
    }

    fn patch(&self, id: &str, body: Value) -> Result<(), Error> {
        let url = format!("{}/files/{}", self.config.endpoints.api, safe_id(id)?);
        checked(
            self.agent
                .patch(url)
                .header("authorization", self.bearer()?)
                .header("content-type", JSON)
                .send(body.to_string())
                .map_err(offline)?,
        )?;
        Ok(())
    }

    /// À la corbeille du Drive, jamais effacé : Google le garde 30 jours.
    pub fn trash(&self, id: &str) -> Result<(), Error> {
        self.patch(id, json!({"trashed": true}))
    }

    /// Garde le fichier sous un nom parlant, hors de la synchronisation.
    pub fn keep_aside(&self, id: &str, name: &str) -> Result<(), Error> {
        self.patch(
            id,
            json!({"name": name, "appProperties": {"rb": Kind::Kept.tag()}}),
        )
    }
}

/// « https://hôte:port » d'une adresse.
fn origin(url: &str) -> &str {
    let after = url.find("://").map_or(0, |i| i + 3);
    let end = url[after..].find('/').map_or(url.len(), |i| after + i + 1);
    &url[..end]
}

fn drive_file(v: &Value) -> Option<DriveFile> {
    if v["mimeType"] == MIME_FOLDER {
        return None;
    }
    let mut props: BTreeMap<String, String> = v["appProperties"]
        .as_object()?
        .iter()
        .filter_map(|(k, x)| Some((k.clone(), x.as_str()?.to_string())))
        .collect();
    let kind = Kind::of(&props.remove("rb")?)?;
    Some(DriveFile {
        id: v["id"].as_str()?.into(),
        name: v["name"].as_str().unwrap_or("").into(),
        kind,
        props,
        modified: v["modifiedTime"].as_str().unwrap_or("").into(),
        size: v["size"].as_str().and_then(|s| s.parse().ok()).unwrap_or(0),
    })
}
