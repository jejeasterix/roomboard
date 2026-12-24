//! OS10 : lecteurs SVG (`.iwb`, `.ubz`), flux plat et conteneur face à des fichiers abîmés ou fabriqués : jamais une panique
//! ni un gel, et un flux rendu est toujours relu par `board::parse`. Le `.flipchart` est dans `flipchart/read.rs` (son
//! écrivain de test y vit). Bornes et recherche longue : `roomboard-core/tests/aide/hasard.rs`.
#[path = "../../roomboard-core/tests/aide/hasard.rs"]
mod hasard;

use hasard::{mutate_bytes, run, Rng};
use roomboard_formats::board::{
    notebook_order, parse, read_svg, write_iwb, write_ubz_pages, BoardList, Dialect,
};
use roomboard_formats::container;

const IWB: &str = r##"<?xml version="1.0" encoding="UTF-8"?><iwb xmlns:iwb="http://www.becta.org.uk/iwb" xmlns:svg="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" version="1.0"><svg:svg viewbox="0 0 960 540"><svg:pageset><svg:page id="p1"><svg:rect id="r" x="10" y="20" width="100" height="50" fill="red" stroke="black" stroke-width="2" opacity="0.5"/><svg:circle cx="50" cy="60" r="10" fill="none" stroke="blue"/><svg:line id="l" x1="0" y1="0" x2="30" y2="40" stroke="green" stroke-width="3"/><svg:polyline points="1,2 3,4 5,6" stroke="black" stroke-width="4" fill="none"/><svg:polygon points="0,0 10,0 5,5"/><svg:g transform="translate(10,0) rotate(30 5 5) scale(2)"><svg:rect width="1" height="1"/></svg:g><svg:textarea x="10" y="20" width="300" height="80" font-size="30" fill="rgb(128,0,128)" text-align="center">Magic <svg:tspan font-weight="bold" font-size="32">Square</svg:tspan><svg:tbreak/>suite</svg:textarea><svg:image xlink:href="images/a.png" x="0" y="0" width="5" height="5"/></svg:page></svg:pageset></svg:svg><iwb:element ref="r" background="true"/><iwb:element ref="l" locked="true"/></iwb>"##;
const UBZ: &str = r##"<svg xmlns="http://www.w3.org/2000/svg" xmlns:ub="http://uniboard.mnemis.com/document" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="-640 -360 1280 720"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff0000"/><stop offset="1" stop-color="#0000ff"/></linearGradient><pattern id="m" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M0 0 L20 20"/></pattern></defs><rect x="0" y="0" width="1280" height="720" fill="url(#g)"/><rect x="5" y="5" width="50" height="50" fill="url(#m)"/><g fill="#ffffff"><polygon points="100,100 200,100 200,110 100,110" transform="matrix(1,0,0,1,5,5)"/><polygon points="200,98 300,98 300,112 200,112"/></g><path d="M0 0 L10 10 C 1 2 3 4 5 6 A 5 5 0 0 1 20 20 Q 1 1 2 2 Z" stroke="#00ff00" fill="none"/><foreignObject x="0" y="0" width="200" height="50" ub:type="text"><p style="font-size:24px">Bonjour <b>gras</b></p></foreignObject><ub:ruler x="10" y="10" width="100" height="20"/></svg>"##;

/// Un nombre du texte remplacé par une valeur aberrante, ou un morceau recopié ailleurs ; sinon des octets abîmés.
fn mutate_xml(xml: &str, r: &mut Rng) -> Vec<u8> {
    let b = xml.as_bytes();
    match r.below(4) {
        0 | 1 => {
            let starts: Vec<usize> = (1..b.len())
                .filter(|&i| b[i].is_ascii_digit() && !b[i - 1].is_ascii_alphanumeric())
                .collect();
            let at = *r.pick(&starts);
            let end = at + b[at..].iter().take_while(|c| c.is_ascii_digit()).count();
            let new = *r.pick(&[
                "0",
                "-1",
                "1e38",
                "1e39",
                "-1e300",
                "1e-320",
                "NaN",
                "inf",
                "999999999999",
                "",
                "0.0000001",
            ]);
            [&b[..at], new.as_bytes(), &b[end..]].concat()
        }
        2 => {
            // Entre deux balises : la copie garde souvent un document bien formé.
            let tags: Vec<usize> = (0..b.len()).filter(|&i| b[i] == b'<').collect();
            let (i, j) = (r.below(tags.len()), r.below(tags.len()));
            let (from, to) = (tags[i.min(j)], tags[i.max(j)]);
            let at = *r.pick(&tags);
            [&b[..at], &b[from..to], &b[at..]].concat()
        }
        _ => mutate_bytes(b, r),
    }
}

#[test]
fn damaged_svg_never_panics() {
    for (xml, dialect) in [(IWB, Dialect::Iwb), (UBZ, Dialect::Ubz)] {
        let list = read_svg(xml.as_bytes(), dialect, 1).expect("fichier de départ");
        assert!(list.ops.len() > 40, "{:?}", list.warnings);
    }
    run("svg", |r| {
        let (xml, dialect) = *r.pick(&[(IWB, Dialect::Iwb), (UBZ, Dialect::Ubz)]);
        if let Ok(list) = read_svg(&mutate_xml(xml, r), dialect, 1) {
            parse(&list).expect("flux rendu relisible");
        }
    });
}

/// Flux plat : codes, longueurs et rangs aberrants ; ce que `parse` accepte s'écrit dans les deux formats.
#[test]
fn damaged_flow_never_panics() {
    let good: Vec<BoardList> = [(IWB, Dialect::Iwb), (UBZ, Dialect::Ubz)]
        .map(|(x, d)| read_svg(x.as_bytes(), d, 1).expect("fichier de départ"))
        .to_vec();
    let values = [
        0.0,
        1.0,
        2.0,
        3.0,
        7.0,
        8.0,
        11.0,
        19.0,
        -1.0,
        0.5,
        1e6,
        16_777_216.0,
        1e30,
        f32::MAX,
        f32::NAN,
        f32::INFINITY,
    ];
    run("flux", |r| {
        let mut list = r.pick(&good).clone();
        for _ in 0..1 + r.below(3) {
            if list.ops.is_empty() {
                break;
            }
            let at = r.below(list.ops.len());
            match r.below(4) {
                0 => {
                    list.ops.remove(at);
                }
                1 => list.ops.insert(at, *r.pick(&values)),
                2 => list.ops.truncate(at + 1),
                _ => list.ops[at] = *r.pick(&values),
            }
        }
        if parse(&list).is_ok() {
            let _ = write_iwb(&list);
            let _ = write_ubz_pages(&list);
        }
    });
}

#[test]
fn damaged_container_never_panics() {
    let file: &[u8] = include_bytes!("fixtures/element-inconnu-avec-asset.roomboard");
    let manifest: &[u8] = br#"<manifest xmlns:adlcp="x"><resources><resource identifier="group0_pages"><file href="page0.svg"/><file href="page1.svg"/></resource></resources></manifest>"#;
    run("conteneur", |r| {
        let _ = container::read(&mutate_bytes(file, r));
        let _ = notebook_order(&mutate_bytes(manifest, r));
    });
}
