//! OS14 : médias liés servis à la page sous le schéma `asset`, à la place du protocole d'assets de Tauri. Celui-ci
//! résout tout chemin demandé avant de le refuser (`scope/fs.rs`, `is_allowed`) : sous Windows, une page web affichée
//! dans l'application joignait ainsi le serveur d'un chemin réseau. Ici un chemin inconnu est refusé sur son seul
//! texte, sans toucher au disque ni au réseau.
use std::fs::File;
use std::io::{ErrorKind, Read, Seek, SeekFrom};

use crate::{originals::decode_name, GrantedPaths};

/// Octets rendus au plus par réponse à une plage (comme Tauri) : le lecteur redemande la suite.
const MAX_RANGE: u64 = 1000 * 1024;

pub struct MediaResponse {
    pub status: u16,
    pub headers: Vec<(&'static str, String)>,
    pub body: Vec<u8>,
}

fn status(status: u16) -> MediaResponse {
    MediaResponse {
        status,
        headers: Vec::new(),
        body: Vec::new(),
    }
}

fn mime_of(path: &std::path::Path) -> &'static str {
    let e = path.extension().and_then(|e| e.to_str()).unwrap_or("");
    match e.to_ascii_lowercase().as_str() {
        "mp4" | "m4v" => "video/mp4",
        "mov" => "video/quicktime",
        "webm" => "video/webm",
        "ogv" => "video/ogg",
        "mp3" => "audio/mpeg",
        "m4a" => "audio/mp4",
        "wav" => "audio/wav",
        "ogg" | "oga" => "audio/ogg",
        _ => "application/octet-stream",
    }
}

/// `bytes=a-b`, `bytes=a-` ou `bytes=-n` (la première plage d'une liste) → début et fin inclus dans `len` octets.
fn range_of(header: &str, len: u64) -> Option<(u64, u64)> {
    let first = header.strip_prefix("bytes=")?.split(',').next()?.trim();
    let (a, b) = first.split_once('-')?;
    let last = len.checked_sub(1)?;
    let (start, end) = if a.is_empty() {
        (len.saturating_sub(b.parse().ok().filter(|n| *n > 0)?), last)
    } else {
        let end = if b.is_empty() { last } else { b.parse().ok()? };
        (a.parse().ok()?, end.min(last))
    };
    (start <= end).then(|| (start, end.min(start.saturating_add(MAX_RANGE - 1))))
}

/// Réponse à `asset://localhost<uri_path>` ; `uri_path` : le chemin du fichier, encodé en pourcentage après `/`.
/// `origin` : celle de la page, seule admise à lire les octets (vignette d'une vidéo).
pub fn respond(
    granted: &GrantedPaths,
    uri_path: &str,
    range: Option<&str>,
    head: bool,
    origin: &str,
) -> MediaResponse {
    let asked = uri_path.strip_prefix('/').unwrap_or(uri_path);
    let mut r = match decode_name(asked).and_then(|p| granted.media(&p)) {
        None => status(403),
        Some(path) => {
            let mut r = serve(&path, range, head).unwrap_or_else(|e| {
                status(if e.kind() == ErrorKind::NotFound {
                    404
                } else {
                    500
                })
            });
            r.headers
                .push(("Access-Control-Allow-Origin", origin.to_string()));
            r
        }
    };
    // Sans effet sur `video`, `audio` et `img` : ne vaut que pour un document chargé depuis ce schéma.
    r.headers
        .push(("Content-Security-Policy", "sandbox".to_string()));
    r.headers
        .push(("X-Content-Type-Options", "nosniff".to_string()));
    r
}

fn serve(
    path: &std::path::Path,
    range: Option<&str>,
    head: bool,
) -> std::io::Result<MediaResponse> {
    let mut file = File::open(path)?;
    let len = file.metadata()?.len();
    let mut r = status(200);
    r.headers.push(("Content-Type", mime_of(path).to_string()));
    r.headers.push(("Accept-Ranges", "bytes".to_string()));
    let mut wanted = len;
    if let Some(header) = range {
        let Some((start, end)) = range_of(header, len) else {
            let mut r = status(416);
            r.headers.push(("Content-Range", format!("bytes */{len}")));
            return Ok(r);
        };
        file.seek(SeekFrom::Start(start))?;
        wanted = end - start + 1;
        r.status = 206;
        r.headers
            .push(("Content-Range", format!("bytes {start}-{end}/{len}")));
        r.headers
            .push(("Access-Control-Expose-Headers", "content-range".to_string()));
    }
    r.headers.push(("Content-Length", wanted.to_string()));
    if !head {
        file.take(wanted).read_to_end(&mut r.body)?;
    }
    Ok(r)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;
    use std::path::PathBuf;

    const ORIGIN: &str = "http://tauri.localhost";

    fn encode(p: &str) -> String {
        p.bytes().map(|b| format!("%{b:02X}")).collect()
    }

    fn setup(name: &str, bytes: &[u8]) -> (GrantedPaths, PathBuf) {
        let d = std::env::temp_dir().join(format!("rb-media-{}-{name}", std::process::id()));
        let _ = fs::remove_dir_all(&d);
        fs::create_dir_all(&d).unwrap();
        let f = d.join("Leçon 1.mp4");
        fs::write(&f, bytes).unwrap();
        let g = GrantedPaths::default();
        g.allow_media(&f, &f.canonicalize().unwrap());
        (g, f)
    }

    fn get(g: &GrantedPaths, p: &str, range: Option<&str>, head: bool) -> MediaResponse {
        respond(g, &format!("/{}", encode(p)), range, head, ORIGIN)
    }

    fn header<'a>(r: &'a MediaResponse, name: &str) -> Option<&'a str> {
        r.headers.iter().find(|h| h.0 == name).map(|h| h.1.as_str())
    }

    /// Un chemin que la coque n'a pas accordé est refusé sur son texte : jamais résolu, même s'il mène au fichier
    /// accordé (un lien, ce que la résolution du protocole de Tauri suivait).
    #[test]
    fn an_unknown_text_is_refused_without_being_resolved() {
        let (g, f) = setup("refus", b"x");
        for p in [
            r"\\127.0.0.1\partage\a.mp4",
            "//serveur/a.mp4",
            "/etc/passwd",
            "",
        ] {
            assert_eq!(get(&g, p, None, false).status, 403, "{p}");
        }
        #[cfg(unix)]
        {
            let alias = f.with_file_name("alias.mp4");
            std::os::unix::fs::symlink(&f, &alias).unwrap();
            assert_eq!(get(&g, alias.to_str().unwrap(), None, false).status, 403);
        }
        assert_eq!(respond(&g, "/%zz", None, false, ORIGIN).status, 403);
        assert_eq!(get(&g, f.to_str().unwrap(), None, false).status, 200);
    }

    #[test]
    fn serves_whole_file_ranges_and_head() {
        let (g, f) = setup("plages", b"0123456789");
        let p = f.to_str().unwrap();
        let all = get(&g, p, None, false);
        assert_eq!((all.status, all.body.as_slice()), (200, &b"0123456789"[..]));
        assert_eq!(header(&all, "Content-Type"), Some("video/mp4"));
        assert_eq!(header(&all, "Content-Length"), Some("10"));
        assert_eq!(header(&all, "Access-Control-Allow-Origin"), Some(ORIGIN));
        for (range, body, content_range) in [
            ("bytes=0-", &b"0123456789"[..], "bytes 0-9/10"),
            ("bytes=2-4", b"234", "bytes 2-4/10"),
            ("bytes=8-99", b"89", "bytes 8-9/10"),
            ("bytes=-3", b"789", "bytes 7-9/10"),
            ("bytes=1-2, 5-6", b"12", "bytes 1-2/10"),
        ] {
            let r = get(&g, p, Some(range), false);
            assert_eq!((r.status, r.body.as_slice()), (206, body), "{range}");
            assert_eq!(header(&r, "Content-Range"), Some(content_range), "{range}");
            assert_eq!(
                header(&r, "Content-Length"),
                Some(body.len().to_string().as_str())
            );
        }
        for bad in ["bytes=10-", "bytes=5-2", "bytes=-0", "octets=0-1"] {
            let r = get(&g, p, Some(bad), false);
            assert_eq!(r.status, 416, "{bad}");
            assert_eq!(header(&r, "Content-Range"), Some("bytes */10"), "{bad}");
        }
        let head = get(&g, p, None, true);
        assert_eq!((head.status, head.body.len()), (200, 0));
        assert_eq!(header(&head, "Content-Length"), Some("10"));
        fs::remove_file(&f).unwrap();
        assert_eq!(get(&g, p, None, false).status, 404);
    }

    /// Toute réponse, refus compris : un document chargé depuis ce schéma n'exécute rien et garde son type annoncé.
    #[test]
    fn every_response_is_sandboxed_and_never_sniffed() {
        let (g, f) = setup("entetes", b"0123456789");
        let p = f.to_str().unwrap();
        for (status, r) in [
            (403, get(&g, "/etc/passwd", None, false)),
            (200, get(&g, p, None, false)),
            (206, get(&g, p, Some("bytes=0-1"), false)),
            (416, get(&g, p, Some("bytes=10-"), false)),
            (404, {
                fs::remove_file(&f).unwrap();
                get(&g, p, None, false)
            }),
        ] {
            assert_eq!(r.status, status);
            assert_eq!(
                header(&r, "Content-Security-Policy"),
                Some("sandbox"),
                "{status}"
            );
            assert_eq!(
                header(&r, "X-Content-Type-Options"),
                Some("nosniff"),
                "{status}"
            );
        }
    }

    #[test]
    fn a_range_is_capped() {
        let (g, f) = setup("plafond", &vec![7u8; MAX_RANGE as usize + 5]);
        let r = get(&g, f.to_str().unwrap(), Some("bytes=0-"), false);
        assert_eq!(r.body.len() as u64, MAX_RANGE);
    }
}
