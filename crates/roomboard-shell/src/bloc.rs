//! Page hôte du bloc de code (OI69, DA-3, DA-5) : un seul chemin servi, CSP du bloc en en-tête.
// vocabulaire : nom de fichier ou type technique, jamais montré
pub const BLOC_PATH: &str = "/bloc-hote.html";
// vocabulaire : identifiant technique ou directive de sécurité, jamais montré
pub const BLOC_CSP: &str = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src data: blob:; connect-src 'none'; frame-src 'none'; worker-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'";
/// Origines de l'application (macOS et Linux ; Windows et Android).
pub const BLOC_FRAME_ANCESTORS: &str = "tauri://localhost http://tauri.localhost";
/// Marque écrite dans `bloc-hote.html` : `asset_resolver().get` retombe sur `index.html` pour un chemin absent ;
/// des octets sans cette marque ne sont jamais servis.
pub const BLOC_MARKER: &str = "<meta name=\"roomboard-page\" content=\"bloc-hote-v1\">";

#[derive(Debug, PartialEq, Eq)]
pub struct BlocResponse {
    pub status: u16,
    pub headers: Vec<(&'static str, String)>,
    pub body: Vec<u8>,
}

/// `path` : chemin de la requête (sans requête ni fragment) ; `body` : octets de `bloc-hote.html` du `frontendDist`.
pub fn bloc_response(path: &str, body: Option<Vec<u8>>) -> BlocResponse {
    let not_found = || BlocResponse {
        status: 404,
        headers: vec![("content-type", "text/plain".into())],
        body: Vec::new(),
    };
    if path != BLOC_PATH {
        return not_found();
    }
    let Some(body) = body else { return not_found() };
    if !body
        .windows(BLOC_MARKER.len())
        .any(|w| w == BLOC_MARKER.as_bytes())
    {
        return not_found();
    }
    BlocResponse {
        status: 200,
        headers: vec![
            // vocabulaire : nom de fichier ou type technique, jamais montré
            ("content-type", "text/html; charset=utf-8".into()),
            (
                "content-security-policy",
                format!(
                    // vocabulaire : identifiant technique ou directive de sécurité, jamais montré
                    "sandbox allow-scripts; frame-ancestors {BLOC_FRAME_ANCESTORS}; {BLOC_CSP}"
                ),
            ),
            ("x-content-type-options", "nosniff".into()),
            ("referrer-policy", "no-referrer".into()),
            ("cache-control", "no-store".into()),
        ],
        body,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const INDEX_SANS_MARQUE: &[u8] =
        b"<!doctype html><html lang=\"fr\"><head><meta charset=\"utf-8\"><title>RoomBoard</title></head><body><div id=\"app\"></div></body></html>";

    fn avec_marque() -> Vec<u8> {
        format!("<!doctype html><html><head>{BLOC_MARKER}</head><body></body></html>").into_bytes()
    }

    fn entete<'a>(r: &'a BlocResponse, nom: &str) -> Option<&'a str> {
        r.headers
            .iter()
            .find(|(k, _)| *k == nom)
            .map(|(_, v)| v.as_str())
    }

    /// Texte entre la première occurrence de `debut` (après `ancre`) et le `"` suivant.
    fn chaine_apres(texte: &str, ancre: &str, debut: &str) -> String {
        let a = texte
            .find(ancre)
            .unwrap_or_else(|| panic!("ancre absente : {ancre}"));
        let reste = &texte[a..];
        let i = reste.find(debut).expect("début absent") + debut.len();
        let j = reste[i..].find('"').expect("fin absente") + i;
        reste[i..j].to_string()
    }

    #[test]
    fn seul_chemin_servi() {
        assert_eq!(
            bloc_response(BLOC_PATH, Some(avec_marque())).status,
            200,
            "témoin : le seul chemin est servi"
        );
        for p in [
            "/autre.html",
            "/",
            "/bloc-hote.html/..",
            "/index.html",
            "bloc-hote.html",
            "/BLOC-HOTE.html",
            "/x/bloc-hote.html",
        ] {
            let r = bloc_response(p, Some(avec_marque()));
            assert_eq!(r.status, 404, "chemin {p}");
            assert!(r.body.is_empty(), "chemin {p} : aucun octet");
            assert!(
                entete(&r, "content-security-policy").is_none(),
                "chemin {p} : aucune CSP de bloc"
            );
        }
    }

    #[test]
    fn entetes_du_bloc() {
        let corps = avec_marque();
        let r = bloc_response("/bloc-hote.html", Some(corps.clone()));
        assert_eq!(r.status, 200);
        assert_eq!(r.body, corps);
        let csp = entete(&r, "content-security-policy").expect("CSP en en-tête");
        assert!(
            csp.starts_with("sandbox allow-scripts; frame-ancestors tauri://localhost http://tauri.localhost; default-src 'none'"),
            "{csp}"
        );
        assert_eq!(
            csp,
            format!("sandbox allow-scripts; frame-ancestors {BLOC_FRAME_ANCESTORS}; {BLOC_CSP}")
        );
        assert!(
            !csp.contains("allow-same-origin")
                && !csp.contains("allow-top-navigation")
                && !csp.contains("allow-popups")
        );
        assert!(!csp.contains("allow-forms"));
        assert_eq!(entete(&r, "content-type"), Some("text/html; charset=utf-8"));
        assert_eq!(entete(&r, "x-content-type-options"), Some("nosniff"));
        assert_eq!(entete(&r, "cache-control"), Some("no-store"));
    }

    #[test]
    fn fichier_absent_404() {
        let r = bloc_response(BLOC_PATH, None);
        assert_eq!(r.status, 404);
        assert!(r.body.is_empty());
        // Repli de Tauri : `asset_resolver().get` rend `index.html` pour un chemin absent ; jamais servi ici.
        let r = bloc_response(BLOC_PATH, Some(INDEX_SANS_MARQUE.to_vec()));
        assert_eq!(r.status, 404);
        assert!(r.body.is_empty());
        assert!(entete(&r, "content-security-policy").is_none());
    }

    #[test]
    fn bloc_csp_meme_texte_que_ts() {
        let ts = std::fs::read_to_string(concat!(
            env!("CARGO_MANIFEST_DIR"),
            "/../../apps/web/src/web/bloc-csp.ts"
        ))
        .expect("bloc-csp.ts lisible");
        assert_eq!(chaine_apres(&ts, "BLOC_CSP =", "\""), BLOC_CSP);
        assert_eq!(
            chaine_apres(&ts, "BLOC_HOST_PATH =", "\""),
            BLOC_PATH.trim_start_matches('/')
        );
    }

    #[test]
    fn meta_de_la_page_hote_egale() {
        let html = std::fs::read_to_string(concat!(
            env!("CARGO_MANIFEST_DIR"),
            "/../../apps/web/public/bloc-hote.html"
        ))
        .expect("bloc-hote.html lisible");
        let meta = chaine_apres(
            &html,
            "<meta http-equiv=\"Content-Security-Policy\"",
            "content=\"",
        );
        assert_eq!(meta, BLOC_CSP);
        assert!(html.contains(BLOC_MARKER), "la page hôte porte la marque");
        assert_eq!(
            bloc_response(BLOC_PATH, Some(html.into_bytes())).status,
            200,
            "la vraie page est servie"
        );
    }

    #[test]
    fn regle_sans_reseau_ni_eval() {
        for bad in [
            "'unsafe-eval'",
            "https:",
            "http:",
            "*",
            "sandbox",
            "frame-ancestors",
        ] {
            assert!(!BLOC_CSP.contains(bad), "{bad}");
        }
        for d in [
            "default-src 'none'",
            "connect-src 'none'",
            "frame-src 'none'",
            "form-action 'none'",
            "base-uri 'none'",
        ] {
            assert!(BLOC_CSP.contains(d), "{d}");
        }
    }
}
