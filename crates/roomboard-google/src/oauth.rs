//! Connexion d'une application installée : PKCE `S256`, `state`, retour sur 127.0.0.1 ouvert le temps de la connexion.
use std::io::{Read, Write};
use std::net::{TcpListener, TcpStream};
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::{Duration, Instant};

use base64::Engine;
use sha2::{Digest, Sha256};

use crate::{Code, Error};

pub(crate) fn random() -> Result<String, Error> {
    let mut b = [0u8; 32];
    getrandom::fill(&mut b).map_err(|e| Error::new(Code::Server, e))?;
    Ok(base64::engine::general_purpose::URL_SAFE_NO_PAD.encode(b))
}

pub(crate) fn challenge(verifier: &str) -> String {
    base64::engine::general_purpose::URL_SAFE_NO_PAD.encode(Sha256::digest(verifier.as_bytes()))
}

pub(crate) fn escape(s: &str) -> String {
    s.bytes()
        .map(|b| {
            if b.is_ascii_alphanumeric() || b"-._~".contains(&b) {
                (b as char).to_string()
            } else {
                format!("%{b:02X}")
            }
        })
        .collect()
}

fn unescape(s: &str) -> String {
    let b = s.as_bytes();
    let hex = |c: u8| (c as char).to_digit(16);
    let (mut out, mut i) = (Vec::new(), 0);
    while i < b.len() {
        let pair = (b[i] == b'%' && i + 2 < b.len())
            .then(|| hex(b[i + 1]).zip(hex(b[i + 2])))
            .flatten();
        match pair {
            Some((h, l)) => {
                out.push((h * 16 + l) as u8);
                i += 3;
            }
            None => {
                out.push(if b[i] == b'+' { b' ' } else { b[i] });
                i += 1;
            }
        }
    }
    String::from_utf8_lossy(&out).into_owned()
}

const DONE: &str = "Connexion reçue. Vous pouvez fermer cet onglet et revenir à RoomBoard.";
const REFUSED: &str = "La connexion n'a pas abouti. Fermez cet onglet et revenez à RoomBoard.";

// vocabulaire : page de réponse au navigateur ; l'enseignant n'en voit que la phrase
const PAGE_HEAD: &str = "<!doctype html><meta charset=\"utf-8\"><title>RoomBoard</title><p>";
// vocabulaire : type technique, jamais montré
const PAGE_TYPE: &str = "text/html; charset=utf-8";

fn reply(mut s: TcpStream, status: &str, text: &str) {
    let body = format!("{}{text}</p>", PAGE_HEAD);
    let head = format!(
        "HTTP/1.1 {status}\r\nContent-Type: {}\r\nContent-Length: {}\r\nConnection: close\r\n\r\n",
        PAGE_TYPE,
        body.len()
    );
    let _ = s
        .write_all(head.as_bytes())
        .and_then(|()| s.write_all(body.as_bytes()));
}

/// La première ligne de la requête, tous les en-têtes lus (fermer avec des octets non lus couperait la réponse). Deux secondes
/// pour toute la requête : un programme local qui l'égrène ne bloque ni l'annulation ni la limite d'attente.
fn request_line(mut stream: &TcpStream) -> Option<String> {
    let until = Instant::now() + Duration::from_secs(2);
    let (mut got, mut part) = (Vec::new(), [0u8; 2048]);
    while !got.windows(4).any(|w| w == b"\r\n\r\n") {
        if got.len() > 16 * 1024 || Instant::now() >= until {
            return None;
        }
        match stream.read(&mut part) {
            Ok(0) | Err(_) => return None,
            Ok(n) => got.extend_from_slice(&part[..n]),
        }
    }
    String::from_utf8_lossy(&got)
        .lines()
        .next()
        .map(str::to_string)
}

/// Attend le retour du navigateur et rend le code. Une requête sans le bon `state` est refusée sans rien interrompre.
pub(crate) fn wait_for_code(
    listener: &TcpListener,
    state: &str,
    cancel: &AtomicBool,
    wait: Duration,
) -> Result<String, Error> {
    let io = |e: std::io::Error| Error::new(Code::Server, e);
    listener.set_nonblocking(true).map_err(io)?;
    let until = Instant::now() + wait;
    loop {
        if cancel.load(Ordering::SeqCst) || Instant::now() >= until {
            return Err(Error::new(Code::Cancelled, "connexion abandonnée"));
        }
        let stream = match listener.accept() {
            Ok((s, _)) => s,
            Err(e) if e.kind() == std::io::ErrorKind::WouldBlock => {
                std::thread::sleep(Duration::from_millis(50));
                continue;
            }
            Err(e) => return Err(io(e)),
        };
        if stream.set_nonblocking(false).is_err()
            || stream
                .set_write_timeout(Some(Duration::from_secs(2)))
                .is_err()
            || stream
                .set_read_timeout(Some(Duration::from_secs(2)))
                .is_err()
        {
            continue;
        }
        let Some(line) = request_line(&stream) else {
            continue;
        };
        let query = line
            .split_whitespace()
            .nth(1)
            .and_then(|t| t.split_once('?'))
            .map_or("", |x| x.1);
        let value = |k: &str| {
            query
                .split('&')
                .filter_map(|p| p.split_once('='))
                .find(|p| p.0 == k)
                .map(|p| unescape(p.1))
        };
        if value("state").as_deref() != Some(state) {
            reply(stream, "404 Not Found", "");
            continue;
        }
        if let Some(e) = value("error") {
            reply(stream, "200 OK", REFUSED);
            let code = if e == "access_denied" {
                Code::Cancelled
            } else {
                Code::Blocked
            };
            return Err(Error::new(code, e));
        }
        if let Some(code) = value("code") {
            reply(stream, "200 OK", DONE);
            return Ok(code);
        }
        reply(stream, "404 Not Found", "");
    }
}
