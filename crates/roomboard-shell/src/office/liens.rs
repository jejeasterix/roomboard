//! OS9 (R8-5) : liens externes coupés dans la copie d'un document, avant Microsoft Office. Word demande une image liée dès
//! l'ouverture, avant tout réglage : la seule coupure sûre est dans le fichier. OOXML : la cible de chaque relation
//! externe, sauf un lien hypertexte ; ODF : chaque adresse externe, sauf celle d'un lien (`text:a`). La cible devient un
//! fichier absent : le document reste lisible, un cadre vide remplace l'image. Une partie illisible refuse la conversion.
//! `doc` et `rtf` ne passent pas ici : trop d'écritures équivalentes s'y cachent (essai de coupure retiré, OS9).
use std::fs::{self, File};
use std::io::{Cursor, Read, Seek};
use std::path::Path;

use quick_xml::events::attributes::Attribute;
use quick_xml::events::{BytesStart, Event};
use quick_xml::{Reader, Writer, XmlVersion};
use zip::write::SimpleFileOptions;
use zip::{ZipArchive, ZipWriter};

use super::{io, ConvertError};

/// Cible absente du dossier de conversion. ODF : `..` sort du paquet ; sans lui, une partie manquante empêche l'ouverture.
fn cut_target(kind: Kind) -> &'static str {
    match kind {
        Kind::Relations => "lien-coupe",
        Kind::Odf => "../lien-coupe",
    }
}
/// Plafond d'une partie XML décompressée.
const PART_MAX: u64 = 256 * 1024 * 1024;

fn failed(e: impl std::fmt::Display) -> ConvertError {
    ConvertError::Failed(format!("liens externes : {e}"))
}

#[derive(Clone, Copy)]
enum Kind {
    Relations,
    Odf,
}

/// Règle d'une partie, d'après son nom seul : un ODF renommé en `.docx` est traité comme un ODF.
fn kind_of(name: &str) -> Option<Kind> {
    let name = name.replace('\\', "/").to_ascii_lowercase();
    let last = name.rsplit('/').next().unwrap_or_default();
    if last.ends_with(".rels") {
        Some(Kind::Relations)
    } else {
        matches!(last, "content.xml" | "styles.xml" | "meta.xml").then_some(Kind::Odf)
    }
}

/// Vrai si une adresse ODF sort du paquet : schéma (`http:`, `file:`, `C:`), chemin absolu, réseau ou parent.
fn leaves_package(href: &str) -> bool {
    let h = href.trim();
    h.contains(':') || h.starts_with(['/', '\\']) || h.starts_with("..")
}

/// Vrai si la relation est externe et n'est pas un lien hypertexte. Noms entiers : un `x:Type` ajouté ne compte pas.
fn cut_relation(e: &BytesStart) -> Result<bool, ConvertError> {
    let (mut external, mut link) = (false, false);
    for a in e.attributes() {
        let a = a.map_err(failed)?;
        let value = a
            .normalized_value(XmlVersion::Implicit1_0)
            .map_err(failed)?;
        match a.key.as_ref() {
            "TargetMode" => external = value.trim().eq_ignore_ascii_case("external"),
            "Type" => link = value.trim().ends_with("/hyperlink"),
            _ => {}
        }
    }
    Ok(external && !link)
}

fn cut_element<'a>(e: BytesStart<'a>, kind: Kind) -> Result<BytesStart<'a>, ConvertError> {
    let cut = match kind {
        Kind::Relations => cut_relation(&e)?,
        Kind::Odf => e.local_name().as_ref() != "a",
    };
    if !cut {
        return Ok(e);
    }
    let mut out = BytesStart::new(e.name().as_ref().to_string());
    for a in e.attributes() {
        let a = a.map_err(failed)?;
        let hit = match kind {
            Kind::Relations => a.key.as_ref() == "Target",
            Kind::Odf => {
                a.key.local_name().as_ref() == "href"
                    && leaves_package(
                        &a.normalized_value(XmlVersion::Implicit1_0)
                            .map_err(failed)?,
                    )
            }
        };
        if hit {
            out.push_attribute((a.key.as_ref(), cut_target(kind)));
        } else {
            // quick-xml recopie la valeur entre guillemets doubles sans la protéger : `z:a='" href="http://…'` y deviendrait
            // un vrai lien.
            out.push_attribute(Attribute {
                key: a.key,
                value: a.value.replace('"', "&quot;").into(),
            });
        }
    }
    Ok(out)
}

/// Réécrit une partie XML, liens externes coupés. UTF-8 seulement, sans DTD : un autre codage cacherait un lien.
fn cut_part(xml: &[u8], kind: Kind) -> Result<Vec<u8>, ConvertError> {
    let text = std::str::from_utf8(xml).map_err(failed)?;
    if text.contains('\0') {
        return Err(failed("codage inattendu"));
    }
    let mut reader = Reader::from_str(text.trim_start_matches('\u{feff}'));
    let mut out = Writer::new(Vec::with_capacity(xml.len()));
    loop {
        let event = match reader.read_event().map_err(failed)? {
            Event::Eof => return Ok(out.into_inner()),
            Event::DocType(_) => return Err(failed("DTD refusée")),
            Event::Decl(d) => {
                if let Some(enc) = d.encoding() {
                    let enc = enc.map_err(failed)?;
                    if !enc.eq_ignore_ascii_case("utf-8") && !enc.eq_ignore_ascii_case("us-ascii") {
                        return Err(failed("codage inattendu"));
                    }
                }
                Event::Decl(d)
            }
            Event::Start(e) => Event::Start(cut_element(e, kind)?),
            Event::Empty(e) => Event::Empty(cut_element(e, kind)?),
            other => other,
        };
        out.write_event(event).map_err(failed)?;
    }
}

/// Vrai si une relation inclut un autre document (`w:altChunk`, type `…/aFChunk`) : Word lit ce RTF, `.doc` ou HTML
/// sans que ses liens soient coupés ici. Mêmes refus que la coupure sur une partie illisible.
pub fn has_alt_chunk(docx: impl Read + Seek) -> Result<bool, ConvertError> {
    any_element(docx, false, |_, e| {
        for a in e.attributes() {
            let a = a.map_err(failed)?;
            let value = a
                .normalized_value(XmlVersion::Implicit1_0)
                .map_err(failed)?;
            if a.key.as_ref() == "Type" && value.trim().ends_with("/aFChunk") {
                return Ok(true);
            }
        }
        Ok(false)
    })
}

/// OS76 : vrai si le document, ouvert tel quel, irait chercher une cible hors de lui (image liée, objet, modèle joint) ;
/// un lien hypertexte ne compte pas, ni un modèle joint sur un disque à lettre (`Normal.dotm`, présent partout).
pub fn has_outside_link(doc: impl Read + Seek) -> Result<bool, ConvertError> {
    any_element(doc, true, |kind, e| match kind {
        Kind::Relations => Ok(cut_relation(e)? && !local_template(e)?),
        Kind::Odf => {
            // `meta:template` (modèle d'origine, sur disque ou relatif) comme `attachedTemplate` d'un `.docx`.
            if e.local_name().as_ref() == "a" || local_odf_template(e)? {
                return Ok(false);
            }
            for a in e.attributes() {
                let a = a.map_err(failed)?;
                if a.key.local_name().as_ref() == "href"
                    && leaves_package(
                        &a.normalized_value(XmlVersion::Implicit1_0)
                            .map_err(failed)?,
                    )
                {
                    return Ok(true);
                }
            }
            Ok(false)
        }
    })
}

/// `meta:template` dont l'adresse est relative ou sur un disque à lettre.
fn local_odf_template(e: &BytesStart) -> Result<bool, ConvertError> {
    // vocabulaire : nom de balise XML, jamais montré
    if e.local_name().as_ref() != "template" {
        return Ok(false);
    }
    for a in e.attributes() {
        let a = a.map_err(failed)?;
        if a.key.local_name().as_ref() != "href" {
            continue;
        }
        let value = a
            .normalized_value(XmlVersion::Implicit1_0)
            .map_err(failed)?;
        let v = value.trim();
        let path = v.strip_prefix("file:///").unwrap_or(v).as_bytes();
        let drive = path.len() > 2 && path[0].is_ascii_alphabetic() && path[1] == b':';
        return Ok(drive || v.starts_with(".."));
    }
    Ok(false)
}

/// Relation `attachedTemplate` dont la cible est un fichier d'un disque à lettre.
fn local_template(e: &BytesStart) -> Result<bool, ConvertError> {
    let (mut template, mut drive) = (false, false);
    for a in e.attributes() {
        let a = a.map_err(failed)?;
        let value = a
            .normalized_value(XmlVersion::Implicit1_0)
            .map_err(failed)?;
        let value = value.trim();
        match a.key.as_ref() {
            "Type" => template = value.ends_with("/attachedTemplate"),
            "Target" => {
                let path = value.strip_prefix("file:///").unwrap_or(value).as_bytes();
                drive = path.len() > 2 && path[0].is_ascii_alphabetic() && path[1] == b':';
            }
            _ => {}
        }
    }
    Ok(template && drive)
}

/// Vrai dès qu'un élément d'une partie à liens répond `hit`. Mêmes refus que la coupure sur une partie illisible.
fn any_element(
    doc: impl Read + Seek,
    odf: bool,
    hit: impl Fn(Kind, &BytesStart) -> Result<bool, ConvertError>,
) -> Result<bool, ConvertError> {
    let mut zip = ZipArchive::new(doc).map_err(failed)?;
    for i in 0..zip.len() {
        let part = zip.by_index(i).map_err(failed)?;
        let Some(kind) = kind_of(&part.name().map_err(failed)?) else {
            continue;
        };
        if !odf && !matches!(kind, Kind::Relations) {
            continue;
        }
        let mut xml = Vec::new();
        part.take(PART_MAX + 1).read_to_end(&mut xml).map_err(io)?;
        if xml.len() as u64 > PART_MAX {
            return Err(ConvertError::TooLarge);
        }
        // La coupure refuse DTD et codage inattendu ; la lecture porte sur la partie telle quelle.
        cut_part(&xml, kind)?;
        let xml = String::from_utf8(xml).map_err(failed)?;
        let mut reader = Reader::from_str(xml.trim_start_matches('\u{feff}'));
        loop {
            let e = match reader.read_event().map_err(failed)? {
                Event::Eof => break,
                Event::Start(e) | Event::Empty(e) => e,
                _ => continue,
            };
            if hit(kind, &e)? {
                return Ok(true);
            }
        }
    }
    Ok(false)
}

/// Réécrit le ZIP `path` sur place, liens externes coupés ; les autres entrées sont recopiées sans être décompressées.
/// Toujours réécrit : l'application ne voit que ce qui a été lu ici (entrées en double comprises).
pub fn cut_external_links(path: &Path) -> Result<(), ConvertError> {
    let mut zip = ZipArchive::new(File::open(path).map_err(io)?).map_err(failed)?;
    let tmp = path.with_extension("tmp");
    let mut out = ZipWriter::new(File::create(&tmp).map_err(io)?);
    for i in 0..zip.len() {
        let kind = kind_of(
            &zip.by_index_raw(i)
                .map_err(failed)?
                .name()
                .map_err(failed)?,
        );
        let Some(kind) = kind else {
            out.raw_copy_file(zip.by_index_raw(i).map_err(failed)?)
                .map_err(failed)?;
            continue;
        };
        let part = zip.by_index(i).map_err(failed)?;
        let name = part.name().map_err(failed)?.into_owned();
        let mut xml = Vec::new();
        part.take(PART_MAX + 1).read_to_end(&mut xml).map_err(io)?;
        if xml.len() as u64 > PART_MAX {
            return Err(ConvertError::TooLarge);
        }
        let cut = cut_part(&xml, kind)?;
        out.start_file(name, SimpleFileOptions::default())
            .map_err(failed)?;
        std::io::copy(&mut Cursor::new(cut), &mut out).map_err(io)?;
    }
    out.finish().map_err(failed)?;
    drop(zip);
    fs::rename(&tmp, path).map_err(io)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;

    const R: &str = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";

    fn rels(body: &str) -> String {
        format!("<?xml version=\"1.0\" encoding=\"UTF-8\"?><Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\">{body}</Relationships>")
    }

    fn cut(xml: &str, kind: Kind) -> String {
        String::from_utf8(cut_part(xml.as_bytes(), kind).expect("lisible")).expect("UTF-8")
    }

    #[test]
    fn every_external_relation_but_hyperlinks_is_cut() {
        for target in [
            "http://p.example/x.png",
            r"\\p.example\s\x.png",
            "file:///C:/x.png",
        ] {
            for mode in [
                "TargetMode=\"External\"",
                "TargetMode = 'External'",
                "TargetMode=\"Extern&#97;l\"",
            ] {
                let x = cut(
                    &rels(&format!(
                        "<Relationship Id=\"i\" Type=\"{R}/image\" Target=\"{target}\" {mode}/>"
                    )),
                    Kind::Relations,
                );
                assert!(
                    !x.contains(target)
                        && x.contains("Target=\"lien-coupe\"")
                        && x.contains("Id=\"i\""),
                    "{x}"
                );
            }
        }
        let prefixed = cut(&format!("<p:Relationships xmlns:p=\"x\"><p:Relationship Id=\"i\" Type=\"{R}/attachedTemplate\" Target=\"http://p.example/m.dotm\" TargetMode=\"External\"></p:Relationship></p:Relationships>"), Kind::Relations);
        assert!(!prefixed.contains("p.example"), "{prefixed}");
    }

    /// Attributs d'un autre espace de noms : ils ne cachent ni le type, ni la cible, ni le mode.
    #[test]
    fn foreign_attributes_do_not_hide_a_link() {
        for extra in [
            "x:Type=\"a/hyperlink\"",
            "x:Target=\"b\"",
            "x:TargetMode=\"Internal\"",
        ] {
            let x = cut(&rels(&format!("<Relationship Id=\"i\" Type=\"{R}/image\" Target=\"http://p.example/x.png\" TargetMode=\"External\" {extra}/>")), Kind::Relations);
            assert!(!x.contains("p.example"), "{x}");
        }
        let x = cut(
            "<d:image xlink:href=\"http://p.example/x.png\" z:href=\"http://p.example/y.png\"/>",
            Kind::Odf,
        );
        assert!(!x.contains("p.example"), "{x}");
    }

    /// Valeur entre apostrophes qui porte des guillemets : elle reste une valeur.
    #[test]
    fn quotes_inside_a_value_never_become_attributes() {
        let odf = cut(
            "<d:image z:a='\" xlink:href=\"http://p.example/x.png'/>",
            Kind::Odf,
        );
        assert_eq!(
            odf,
            "<d:image z:a=\"&quot; xlink:href=&quot;http://p.example/x.png\"/>"
        );
        let x = cut(&rels(&format!("<Relationship Id=\"i\" Type=\"{R}/image\" TargetMode=\"External\" z='\" Target=\"http://p.example/x.png'/>")), Kind::Relations);
        assert!(
            x.contains("z=\"&quot; Target=&quot;http://p.example/x.png\""),
            "{x}"
        );
        let title = cut("<s:style s:display-name='Titre \"A\"'/>", Kind::Odf);
        assert_eq!(title, "<s:style s:display-name=\"Titre &quot;A&quot;\"/>");
    }

    #[test]
    fn hyperlinks_and_internal_parts_are_kept() {
        let x = rels(&format!("<Relationship Id=\"a\" Type=\"{R}/hyperlink\" Target=\"https://e.example/?a=1&amp;b=2\" TargetMode=\"External\"/><Relationship Id=\"b\" Type=\"{R}/image\" Target=\"media/image1.png\"/>"));
        assert_eq!(cut(&x, Kind::Relations), x);
    }

    #[test]
    fn odf_addresses_leaving_the_package_are_cut() {
        for href in [
            "http://p.example/x.png",
            "//p.example/s/x.png",
            "../x.png",
            "file:///C:/x.png",
        ] {
            let x = cut(
                &format!("<d:frame xmlns:d=\"d\"><d:image xlink:href=\"{href}\"/></d:frame>"),
                Kind::Odf,
            );
            assert!(
                !x.contains(href) && x.contains("xlink:href=\"../lien-coupe\""),
                "{x}"
            );
        }
        let kept = "<t:p xmlns:t=\"t\"><t:a xlink:href=\"https://e.example/\">x</t:a><d:image xlink:href=\"Pictures/1.png\"/></t:p>";
        assert_eq!(cut(kept, Kind::Odf), kept);
    }

    /// Ce qui ne se lit pas ici se lirait peut-être dans Word : la conversion est refusée.
    #[test]
    fn unreadable_part_is_refused() {
        let utf16: Vec<u8> = rels("").encode_utf16().flat_map(u16::to_le_bytes).collect();
        let bad: [&[u8]; 5] = [
            &utf16,
            b"<!DOCTYPE r [<!ENTITY e \"External\">]><r/>",
            b"<?xml version=\"1.0\" encoding=\"utf-7\"?><r/>",
            b"<r a=\"&inconnue;\"/>",
            b"<r></s>",
        ];
        for b in bad {
            assert!(
                cut_part(b, Kind::Relations).is_err(),
                "{}",
                String::from_utf8_lossy(b)
            );
        }
    }

    #[test]
    fn archive_is_rewritten_and_other_entries_kept() {
        let d = std::env::temp_dir().join(format!("rb-liens-{}", std::process::id()));
        let _ = fs::remove_dir_all(&d);
        fs::create_dir_all(&d).unwrap();
        let f = d.join("source.docx");
        let mut z = ZipWriter::new(File::create(&f).unwrap());
        let external = rels(&format!("<Relationship Id=\"i\" Type=\"{R}/image\" Target=\"http://p.example/x.png\" TargetMode=\"External\"/>"));
        for (name, body) in [
            ("[Content_Types].xml", "<Types/>"),
            ("word/_rels/document.xml.RELS", external.as_str()),
            ("word/document.xml", "<w>é</w>"),
        ] {
            z.start_file(name, SimpleFileOptions::default()).unwrap();
            z.write_all(body.as_bytes()).unwrap();
        }
        z.finish().unwrap();
        cut_external_links(&f).unwrap();
        let mut z = ZipArchive::new(File::open(&f).unwrap()).unwrap();
        let mut read = |name: &str| {
            let mut s = String::new();
            z.by_name(name).unwrap().read_to_string(&mut s).unwrap();
            s
        };
        assert_eq!(read("word/document.xml"), "<w>é</w>");
        assert!(!read("word/_rels/document.xml.RELS").contains("p.example"));
        assert_eq!(fs::read_dir(&d).unwrap().count(), 1);
        fs::remove_dir_all(&d).unwrap();
    }
}
