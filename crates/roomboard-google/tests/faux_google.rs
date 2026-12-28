//! Le client contre un faux serveur Google sur 127.0.0.1 : aucune requête ne sort de la machine.
mod support;

use std::sync::atomic::AtomicBool;
use std::time::Duration;

use roomboard_google::{Client, Code, Kind, MemoryStore, SecretStore};
use support::{fake, query_of, Fake};

const WAIT: Duration = Duration::from_secs(10);

fn client(f: &Fake) -> (Client, std::sync::Arc<MemoryStore>) {
    let store = std::sync::Arc::new(MemoryStore::default());
    (Client::new(f.config(), Box::new(store.clone())), store)
}

fn sign_in(c: &Client, f: &Fake) -> Result<String, roomboard_google::Error> {
    c.connect(None, &|url| f.browse(url), &AtomicBool::new(false), WAIT)
}

#[test]
fn connecting_uses_pkce_state_and_drive_file_only() {
    let f = fake();
    let (c, store) = client(&f);
    assert_eq!(sign_in(&c, &f).unwrap(), "prof@exemple.test");
    let auth = f.seen_auth();
    let q = query_of(&auth);
    assert_eq!(q["scope"], "https://www.googleapis.com/auth/drive.file");
    assert_eq!(q["code_challenge_method"], "S256");
    assert_eq!(q["response_type"], "code");
    assert!(q["redirect_uri"].starts_with("http://127.0.0.1:"));
    assert!(q["state"].len() >= 32);
    assert!(q["prompt"].contains("select_account"));
    // Le faux serveur refuse un vérificateur qui ne donne pas le défi annoncé.
    assert!(store.load().unwrap().contains("refresh-1"));
}

#[test]
fn a_wrong_state_is_refused_and_the_right_one_still_passes() {
    let f = fake();
    f.forge_state_first();
    let (c, _) = client(&f);
    assert_eq!(sign_in(&c, &f).unwrap(), "prof@exemple.test");
}

#[test]
fn refusal_by_a_school_account_is_named() {
    for (error, code) in [
        ("admin_policy_enforced", Code::Blocked),
        ("access_denied", Code::Cancelled),
    ] {
        let f = fake();
        f.refuse_with(error);
        let (c, store) = client(&f);
        assert_eq!(sign_in(&c, &f).unwrap_err().code, code);
        assert_eq!(store.load(), None);
    }
}

#[test]
fn cancelling_stops_the_wait() {
    let f = fake();
    let (c, _) = client(&f);
    let cancel = AtomicBool::new(true);
    assert_eq!(
        c.connect(None, &|_| Ok(()), &cancel, WAIT)
            .unwrap_err()
            .code,
        Code::Cancelled
    );
}

#[test]
fn files_go_up_come_back_and_go_to_the_bin() {
    let f = fake();
    let (c, _) = client(&f);
    sign_in(&c, &f).unwrap();
    let props = [("key".to_string(), "abc".to_string())].into();
    let up = c
        .upload(Kind::Env, "Profil - Maths", &props, b"contenu")
        .unwrap();
    let listed = c.list().unwrap();
    assert_eq!(
        listed.len(),
        1,
        "les dossiers ne sont pas des fichiers : {listed:?}"
    );
    assert_eq!(listed[0].kind, Kind::Env);
    assert_eq!(listed[0].props["key"], "abc");
    assert_eq!(c.download(&up.id).unwrap(), b"contenu");
    c.upload(Kind::Board, "Cours.roomboard", &Default::default(), b"x")
        .unwrap();
    assert_eq!(f.folder_names(), ["Environnement", "RoomBoard", "Tableaux"]);
    c.trash(&up.id).unwrap();
    assert_eq!(c.list().unwrap().len(), 1);
    c.keep_aside(&c.list().unwrap()[0].id, "Réglages (autre poste)")
        .unwrap();
    assert_eq!(c.list().unwrap()[0].kind, Kind::Kept);
}

#[test]
fn a_cut_upload_leaves_nothing() {
    let f = fake();
    let (c, _) = client(&f);
    sign_in(&c, &f).unwrap();
    f.cut_next_upload();
    assert_eq!(
        c.upload(Kind::Env, "a", &Default::default(), b"123")
            .unwrap_err()
            .code,
        Code::Offline
    );
    assert!(c.list().unwrap().is_empty());
}

#[test]
fn quota_revoked_access_and_proxy_are_told_apart() {
    let f = fake();
    let (c, _) = client(&f);
    sign_in(&c, &f).unwrap();
    f.fill_quota();
    assert_eq!(
        c.upload(Kind::Env, "a", &Default::default(), b"1")
            .unwrap_err()
            .code,
        Code::Quota
    );
    f.revoke_access();
    assert_eq!(c.list().unwrap_err().code, Code::Revoked);
    let gone = Client::new(f.unreachable_config(), Box::new(MemoryStore::default()));
    assert_eq!(
        gone.list().unwrap_err().code,
        Code::Revoked,
        "sans jeton : reconnexion"
    );
}

#[test]
fn disconnecting_revokes_and_forgets_even_offline() {
    let f = fake();
    let (c, store) = client(&f);
    sign_in(&c, &f).unwrap();
    assert!(c.disconnect());
    assert_eq!(store.load(), None);
    assert_eq!(f.revoked(), ["refresh-1"]);
    sign_in(&c, &f).unwrap();
    f.go_down();
    assert!(!c.disconnect(), "révocation impossible : dite");
    assert_eq!(store.load(), None);
}

#[test]
fn an_identifier_from_the_page_cannot_reach_another_address() {
    let f = fake();
    let (c, _) = client(&f);
    sign_in(&c, &f).unwrap();
    for bad in ["../about", "a/b", "a?x=1", ""] {
        assert_eq!(c.download(bad).unwrap_err().code, Code::NotFound);
        assert_eq!(c.trash(bad).unwrap_err().code, Code::NotFound);
    }
}

/// Le faux serveur parle en clair : sans cet essai, une pile TLS mal branchée ne se verrait qu'avec le vrai Google.
#[test]
fn an_https_address_really_starts_a_tls_handshake() {
    use std::io::Read;
    let listener = std::net::TcpListener::bind("127.0.0.1:0").unwrap();
    let url = format!(
        "https://127.0.0.1:{}/token",
        listener.local_addr().unwrap().port()
    );
    let first = std::thread::spawn(move || {
        let mut byte = [0u8];
        listener
            .accept()
            .ok()
            .and_then(|(mut s, _)| s.read_exact(&mut byte).ok())
            .map(|()| byte[0])
    });
    let f = fake();
    let mut config = f.config();
    config.endpoints.token = url;
    let store = std::sync::Arc::new(MemoryStore::default());
    store.save("r").unwrap();
    let error = Client::new(config, Box::new(store)).list().unwrap_err();
    assert!(
        !error.detail.contains("requires feature"),
        "{}",
        error.detail
    );
    assert_eq!(
        first.join().unwrap(),
        Some(0x16),
        "salut TLS attendu : {}",
        error.detail
    );
}

#[test]
fn another_account_is_refused_before_anything_is_kept() {
    let f = fake();
    let (c, store) = client(&f);
    sign_in(&c, &f).unwrap();
    let kept = store.load();
    let refused = c
        .connect(
            Some("autre@exemple.test"),
            &|url| f.browse(url),
            &AtomicBool::new(false),
            WAIT,
        )
        .unwrap_err();
    assert_eq!(refused.code, Code::OtherAccount);
    assert_eq!(store.load(), kept);
    assert_eq!(f.revoked(), ["refresh-1"]);
}

#[test]
fn cancelling_after_the_browser_came_back_keeps_nothing() {
    let f = fake();
    let (c, store) = client(&f);
    let cancel = std::sync::Arc::new(AtomicBool::new(false));
    f.cancel_at_about(cancel.clone());
    let error = c
        .connect(None, &|url| f.browse(url), &cancel, WAIT)
        .unwrap_err();
    assert_eq!(error.code, Code::Cancelled);
    assert_eq!(store.load(), None);
    assert_eq!(f.revoked(), ["refresh-1"]);
}
