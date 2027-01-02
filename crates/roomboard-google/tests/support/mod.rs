//! Faux Google : autorisation, jetons, révocation et le peu de Drive que RoomBoard emploie.
use std::collections::{BTreeMap, HashMap};
use std::io::{BufRead, BufReader, Read, Write};
use std::net::{TcpListener, TcpStream};
use std::sync::{Arc, Mutex};

use base64::Engine;
use roomboard_google::{Config, Endpoints};
use serde_json::{json, Value};
use sha2::{Digest, Sha256};

#[derive(Default)]
struct State {
    auth_url: String,
    challenge: String,
    forge_state: bool,
    refuse: Option<String>,
    files: Vec<Value>,
    bytes: HashMap<String, Vec<u8>>,
    pending: HashMap<String, Value>,
    revoked: Vec<String>,
    next: u32,
    cut: bool,
    full: bool,
    denied: bool,
    down: bool,
    cancel: Option<Arc<std::sync::atomic::AtomicBool>>,
}

#[derive(Clone)]
pub struct Fake {
    base: String,
    state: Arc<Mutex<State>>,
}

fn unescape(s: &str) -> String {
    let b = s.as_bytes();
    let (mut out, mut i) = (Vec::new(), 0);
    while i < b.len() {
        if b[i] == b'%' && i + 2 < b.len() {
            out.push(u8::from_str_radix(&s[i + 1..i + 3], 16).unwrap());
            i += 3;
        } else {
            out.push(if b[i] == b'+' { b' ' } else { b[i] });
            i += 1;
        }
    }
    String::from_utf8(out).unwrap()
}

pub fn query_of(url: &str) -> BTreeMap<String, String> {
    let q = url.split_once('?').map_or(url, |x| x.1);
    q.split('&')
        .filter_map(|p| p.split_once('='))
        .map(|(k, v)| (unescape(k), unescape(v)))
        .collect()
}

pub fn fake() -> Fake {
    let listener = TcpListener::bind("127.0.0.1:0").unwrap();
    let base = format!("http://127.0.0.1:{}", listener.local_addr().unwrap().port());
    let f = Fake {
        base,
        state: Arc::default(),
    };
    let server = f.clone();
    std::thread::spawn(move || {
        for s in listener.incoming().flatten() {
            server.serve(s);
        }
    });
    f
}

impl Fake {
    pub fn config(&self) -> Config {
        let at = |p: &str| format!("{}{p}", self.base);
        Config {
            client_id: "essai".into(),
            client_secret: Some("secret-essai".into()),
            endpoints: Endpoints {
                auth: at("/auth"),
                token: at("/token"),
                revoke: at("/revoke"),
                api: at("/drive/v3"),
                upload: at("/upload/drive/v3"),
            },
        }
    }
    pub fn unreachable_config(&self) -> Config {
        let mut c = self.config();
        c.endpoints.api = "http://127.0.0.1:1/drive/v3".into();
        c
    }
    fn s(&self) -> std::sync::MutexGuard<'_, State> {
        self.state.lock().unwrap()
    }
    pub fn seen_auth(&self) -> String {
        self.s().auth_url.clone()
    }
    pub fn forge_state_first(&self) {
        self.s().forge_state = true;
    }
    pub fn refuse_with(&self, e: &str) {
        self.s().refuse = Some(e.into());
    }
    pub fn cut_next_upload(&self) {
        self.s().cut = true;
    }
    pub fn fill_quota(&self) {
        self.s().full = true;
    }
    pub fn revoke_access(&self) {
        self.s().denied = true;
    }
    pub fn go_down(&self) {
        self.s().down = true;
    }
    /// L'enseignant annule pendant que le compte est demandé à Google.
    pub fn cancel_at_about(&self, flag: Arc<std::sync::atomic::AtomicBool>) {
        self.s().cancel = Some(flag);
    }
    pub fn revoked(&self) -> Vec<String> {
        self.s().revoked.clone()
    }
    pub fn folder_names(&self) -> Vec<String> {
        let mut n: Vec<String> = self
            .s()
            .files
            .iter()
            .filter(|f| f["mimeType"] == "application/vnd.google-apps.folder")
            .map(|f| f["name"].as_str().unwrap().into())
            .collect();
        n.sort();
        n
    }

    /// Le navigateur de l'enseignant : ouvre l'adresse d'autorisation et suit le retour vers 127.0.0.1.
    pub fn browse(&self, url: &str) -> Result<(), String> {
        let q = query_of(url);
        let (refuse, forge) = {
            let mut s = self.s();
            s.auth_url = url.into();
            s.challenge = q["code_challenge"].clone();
            (s.refuse.clone(), s.forge_state)
        };
        let back = q["redirect_uri"]
            .strip_prefix("http://")
            .unwrap()
            .trim_end_matches('/')
            .to_string();
        let state = q["state"].clone();
        std::thread::spawn(move || {
            let go = |target: String| {
                let mut c = TcpStream::connect(&back).unwrap();
                write!(c, "GET {target} HTTP/1.1\r\nHost: {back}\r\n\r\n").unwrap();
                let mut out = String::new();
                let _ = c.read_to_string(&mut out);
            };
            go("/favicon.ico".into());
            if forge {
                go("/?code=pirate&state=faux".into());
            }
            match refuse {
                Some(e) => go(format!("/?error={e}&state={state}")),
                None => go(format!("/?code=code-1&state={state}")),
            }
        });
        Ok(())
    }

    fn serve(&self, stream: TcpStream) {
        let mut r = BufReader::new(stream.try_clone().unwrap());
        let mut line = String::new();
        if r.read_line(&mut line).unwrap_or(0) == 0 {
            return;
        }
        let mut parts = line.split_whitespace();
        let (method, target) = (
            parts.next().unwrap_or("").to_string(),
            parts.next().unwrap_or("").to_string(),
        );
        let mut headers = HashMap::new();
        loop {
            let mut h = String::new();
            r.read_line(&mut h).unwrap();
            let Some((k, v)) = h.trim().split_once(':') else {
                break;
            };
            headers.insert(k.to_ascii_lowercase(), v.trim().to_string());
        }
        let len = headers
            .get("content-length")
            .and_then(|l| l.parse().ok())
            .unwrap_or(0);
        let mut body = vec![0; len];
        r.read_exact(&mut body).unwrap();
        let Some((status, extra, out)) = self.answer(&method, &target, &headers, body) else {
            return;
        };
        let mut w = stream;
        let _ = write!(
            w,
            "HTTP/1.1 {status} X\r\n{extra}Content-Length: {}\r\nConnection: close\r\n\r\n",
            out.len()
        );
        let _ = w.write_all(&out);
    }

    /// `None` : la liaison est coupée sans réponse.
    fn answer(
        &self,
        method: &str,
        target: &str,
        headers: &HashMap<String, String>,
        body: Vec<u8>,
    ) -> Option<(u16, String, Vec<u8>)> {
        let mut s = self.s();
        if s.down {
            return None;
        }
        let ok = |v: Value| Some((200, String::new(), v.to_string().into_bytes()));
        let (path, query) = target.split_once('?').unwrap_or((target, ""));
        let form = || query_of(std::str::from_utf8(&body).unwrap());
        if path == "/token" {
            let f = form();
            assert_eq!(f["client_id"], "essai");
            assert_eq!(f["client_secret"], "secret-essai");
            if s.denied {
                return Some((400, String::new(), br#"{"error":"invalid_grant"}"#.to_vec()));
            }
            if f["grant_type"] == "authorization_code" {
                let challenge = base64::engine::general_purpose::URL_SAFE_NO_PAD
                    .encode(Sha256::digest(f["code_verifier"].as_bytes()));
                assert_eq!(challenge, s.challenge, "PKCE");
                assert_eq!(f["code"], "code-1");
                return ok(
                    json!({"access_token": "acces", "expires_in": 3600, "refresh_token": "refresh-1"}),
                );
            }
            return ok(json!({"access_token": "acces", "expires_in": 3600}));
        }
        if path == "/revoke" {
            let t = form()["token"].clone();
            s.revoked.push(t);
            return ok(json!({}));
        }
        if headers.get("authorization").map(String::as_str) != Some("Bearer acces") || s.denied {
            return Some((401, String::new(), b"{}".to_vec()));
        }
        let id = path.rsplit('/').next().unwrap().to_string();
        match (method, path) {
            ("GET", "/drive/v3/about") => {
                if let Some(flag) = &s.cancel {
                    flag.store(true, std::sync::atomic::Ordering::SeqCst);
                }
                ok(json!({"user": {"emailAddress": "prof@exemple.test"}}))
            }
            ("GET", "/drive/v3/files") => ok(
                json!({"files": s.files.iter().filter(|f| f["trashed"] != true).collect::<Vec<_>>()}),
            ),
            ("POST", "/drive/v3/files") => {
                let mut meta: Value = serde_json::from_slice(&body).unwrap();
                s.next += 1;
                meta["id"] = json!(format!("d{}", s.next));
                s.files.push(meta.clone());
                ok(meta)
            }
            ("POST", "/upload/drive/v3/files") => {
                assert!(query.contains("uploadType=resumable"));
                if s.full {
                    return Some((
                        403,
                        String::new(),
                        br#"{"error":{"errors":[{"reason":"storageQuotaExceeded"}]}}"#.to_vec(),
                    ));
                }
                s.next += 1;
                let id = format!("u{}", s.next);
                s.pending
                    .insert(id.clone(), serde_json::from_slice(&body).unwrap());
                Some((
                    200,
                    format!("Location: {}/session/{id}\r\n", self.base),
                    Vec::new(),
                ))
            }
            ("PUT", p) if p.starts_with("/session/") => {
                if std::mem::take(&mut s.cut) {
                    return None;
                }
                let mut meta = s.pending.remove(&id).unwrap();
                meta["id"] = json!(id);
                meta["size"] = json!(body.len().to_string());
                s.bytes.insert(id, body);
                s.files.push(meta.clone());
                ok(meta)
            }
            ("GET", _) => s
                .bytes
                .get(&id)
                .map(|b| (200, String::new(), b.clone()))
                .or(Some((404, String::new(), b"{}".to_vec()))),
            ("PATCH", _) => {
                let patch: Value = serde_json::from_slice(&body).unwrap();
                let file = s.files.iter_mut().find(|f| f["id"] == id.as_str()).unwrap();
                for (k, v) in patch.as_object().unwrap() {
                    if k == "appProperties" {
                        for (pk, pv) in v.as_object().unwrap() {
                            file[k][pk] = pv.clone();
                        }
                    } else {
                        file[k] = v.clone();
                    }
                }
                ok(file.clone())
            }
            _ => Some((404, String::new(), b"{}".to_vec())),
        }
    }
}
