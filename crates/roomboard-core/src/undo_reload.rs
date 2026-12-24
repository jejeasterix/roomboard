//! Banc « annuler puis relire » (OS8, revue OR90 § 5). Compilé avec les tests seulement : chaque commande qu'un test du cœur
//! joue par `Document::apply` est aussi annulée, encodée, relue, comparée, puis rétablie,
//! encodée, relue, comparée. Un test d'annulation qui ne relit pas ne prouve rien sur le fichier (H1 : yrs 0.28.1).
//! La comparaison porte sur le contenu entier des racines, pas sur les vues : un champ qu'aucune vue ne lit compte aussi.
use std::cell::Cell;
use std::fmt::Write;

use yrs::types::text::YChange;
use yrs::{Any, Array, Map, Out, ReadTxn, Text};

use crate::commands::CommandError;
use crate::document::Document;
use crate::element::any_f64;

/// Au-delà, la commande n'est pas rejouée : une boucle de mille commandes ou un document de charge n'apprend rien de plus.
const MAX_BYTES: usize = 16 * 1024;
/// Commandes rejouées par test (un test, un fil).
const MAX_REPLAYS: u32 = 60;

thread_local! {
    /// Vrai pendant que le banc joue lui-même une commande : elle n'est pas rejouée à son tour.
    static REPLAYING: Cell<bool> = const { Cell::new(false) };
    static REPLAYS: Cell<u32> = const { Cell::new(0) };
}

struct Roots {
    /// `pages`, `meta`, `assets` : la portée de l'historique.
    undoable: String,
    /// `covers` : hors annulation (OH13), relue comme le reste.
    covers: String,
}

fn any(out: &mut String, a: &Any) {
    match a {
        Any::Map(m) => {
            let mut keys: Vec<_> = m.keys().collect();
            keys.sort();
            out.push('{');
            for k in keys {
                let _ = write!(out, "{k}:");
                any(out, &m[k]);
                out.push(',');
            }
            out.push('}');
        }
        Any::Array(l) => {
            out.push('[');
            for v in l.iter() {
                any(out, v);
                out.push(',');
            }
            out.push(']');
        }
        other => {
            let _ = write!(out, "{other:?}");
        }
    }
}

fn dump<T: ReadTxn>(out: &mut String, txn: &T, v: &Out, depth: usize) {
    let pad = |out: &mut String| {
        let _ = write!(out, "\n{:1$}", "", depth * 2);
    };
    match v {
        Out::Any(a) => any(out, a),
        Out::YMap(m) => {
            let mut keys: Vec<_> = m.keys(txn).collect();
            keys.sort_unstable();
            out.push_str("Map");
            for k in keys {
                pad(out);
                let _ = write!(out, "{k} = ");
                dump(out, txn, &m.get(txn, k).expect("clé lue"), depth + 1);
            }
        }
        Out::YArray(l) => {
            out.push_str("Array");
            for v in l.iter(txn) {
                pad(out);
                out.push_str("- ");
                dump(out, txn, &v, depth + 1);
            }
        }
        Out::YText(t) => {
            out.push_str("Text");
            for d in t.diff(txn, YChange::identity) {
                let mut attrs: Vec<_> = d.attributes.iter().flat_map(|a| a.iter()).collect();
                attrs.sort_by_key(|(k, _)| k.to_string());
                pad(out);
                for (k, v) in attrs {
                    // yrs encode un attribut de texte en JSON : le dernier bit d'un f64 peut bouger. Le cœur les lit en f32.
                    let _ = match any_f64(v) {
                        Some(n) => write!(out, "{k}:{:?} ", n as f32),
                        None => write!(out, "{k}:{v:?} "),
                    };
                }
                dump(out, txn, &d.insert, depth + 1);
            }
        }
        other => panic!("type partagé inattendu dans un document : {other:?}"),
    }
}

fn roots(d: &Document) -> Roots {
    let txn = d.read();
    let text = |name: &str, root: Out| {
        let mut out = format!("{name} : ");
        dump(&mut out, &txn, &root, 1);
        out + "\n"
    };
    Roots {
        undoable: text("pages", Out::YArray(d.pages_ref().clone()))
            + &text("meta", Out::YMap(d.meta_ref().clone()))
            // vocabulaire : clé du document, jamais montrée (la renommer casserait les fichiers)
            + &text("assets", Out::YMap(d.assets_ref().clone())),
        covers: text("covers", Out::YMap(d.covers_ref().clone())),
    }
}

/// Première ligne qui diffère, avec les trois qui la précèdent : un document entier est illisible dans un échec.
fn first_difference(a: &str, b: &str) -> String {
    let (a, b): (Vec<_>, Vec<_>) = (a.lines().collect(), b.lines().collect());
    let i = (0..a.len().max(b.len()))
        .find(|&i| a.get(i) != b.get(i))
        .unwrap_or(0);
    format!(
        "ligne {i}, après {:#?}\n  attendu : {:?}\n  obtenu  : {:?}",
        &a[i.saturating_sub(3)..i.min(a.len())],
        a.get(i),
        b.get(i)
    )
}

fn same(what: &str, step: &str, expected: &str, got: &str) {
    assert!(
        expected == got,
        "{step} : {what}\n{}",
        first_difference(expected, got)
    );
}

fn reloads(d: &Document, step: &str) {
    let back = roots(&Document::from_update_v1(&d.encode_v1()).expect("relu"));
    let mem = roots(d);
    let what = "le document relu n'est pas celui de la mémoire";
    same(what, step, &mem.undoable, &back.undoable);
    same(what, step, &mem.covers, &back.covers);
}

impl Document {
    /// Copie relue du document, avec son propre historique : le test qui appelle garde ses transactions et ses octets.
    pub(crate) fn twin(&self) -> Option<Document> {
        if REPLAYING.get() || REPLAYS.get() == MAX_REPLAYS {
            return None;
        }
        REPLAYS.set(REPLAYS.get() + 1);
        let bytes = self.encode_v1();
        (bytes.len() <= MAX_BYTES).then(|| Document::from_update_v1(&bytes).expect("copie"))
    }

    /// Joue `act` (acceptée par l'original) puis : relire, annuler, relire, rétablir, relire.
    pub(crate) fn check_step<T>(
        &mut self,
        step: &str,
        act: impl FnOnce(&mut Document) -> Result<T, CommandError>,
    ) -> T {
        let (steps, old) = (self.history().undo_steps(), roots(self));
        REPLAYING.set(true);
        let done = act(self);
        REPLAYING.set(false);
        let done = done.unwrap_or_else(|e| panic!("{step} : refusée ({e:?})"));
        let new = roots(self);
        if self.history().undo_steps() == steps {
            same(
                "aucune étape, mais le contenu annulable a changé",
                step,
                &old.undoable,
                &new.undoable,
            );
            return done;
        }
        assert_eq!(self.history().undo_steps(), steps + 1, "{step} : une étape");
        reloads(self, &format!("{step}, appliquée"));
        assert!(self.undo(), "{step} : annuler");
        same(
            "annuler ne rend pas l'état d'avant",
            step,
            &old.undoable,
            &roots(self).undoable,
        );
        reloads(self, &format!("{step}, annulée"));
        assert!(self.redo(), "{step} : rétablir");
        same(
            "rétablir ne rend pas l'état d'après",
            step,
            &new.undoable,
            &roots(self).undoable,
        );
        reloads(self, &format!("{step}, rétablie"));
        done
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::arrange::ArrangeHow;
    use crate::asset::AssetRef;
    use crate::commands::{BackdropInput, Change, Command, EraseMode};
    use crate::cover::{Curtain, SpotShape, Spotlight};
    use crate::element::{Look, PageLayout, StrokeStyle};
    use crate::fill::FillTarget;
    use crate::grid::{GridInput, GridLevelView};
    use crate::image::ImageParamsInput;
    use crate::linear::{BindInput, LineInit, LinkDir};
    use crate::media::MediaType;
    use crate::model3d::Model3dFormat;
    use crate::name_lists::NameListInput;
    use crate::rich_text::{SpanAttrs, SpanInput, TextAttr};
    use crate::shape::ShapeKind;
    use crate::style::StylePatch;
    use crate::table::{TableAxis, TableView};
    use crate::table_links::LineSize;
    use crate::table_look::CellLook;

    /// Nom de chaque genre de commande et leur liste ; `match` sans `_` : un genre ajouté au cœur ne compile plus ici tant
    /// que la leçon ci-dessous ne le joue pas.
    macro_rules! kinds {
        ($($k:ident),* $(,)?) => {
            fn kind(c: &Command) -> &'static str {
                match c { $(Command::$k { .. } => stringify!($k)),* }
            }
            const ALL: &[&str] = &[$(stringify!($k)),*];
        };
    }
    kinds!(
        AddPage,
        RemovePage,
        SetPageMode,
        MovePage,
        DuplicatePage,
        Restack,
        CommitStroke,
        Erase,
        Delete,
        AddShape,
        Transform,
        Arrange,
        Rotate,
        SetText,
        AddImage,
        SetBackdrop,
        FormatText,
        SetGrid,
        SetZoneGrid,
        SetCurtain,
        SetSpotlight,
        ApplyBackground,
        ApplyGrid,
        AddTable,
        SetTableCell,
        InsertTableLine,
        RemoveTableLine,
        SetTableSizes,
        Group,
        Ungroup,
        SetTableFill,
        MergeTableCells,
        SplitTableCell,
        SetTableShade,
        ImportTable,
        PlaceInCell,
        SetTableLineSizes,
        SetTableOptions,
        SetCellImage,
        SetTableLook,
        ReorderTableLines,
        Fill,
        SetStyle,
        SetLinePoints,
        AddLinked,
        ShapeToPolygon,
        SetShapeLabel,
        AddMedia,
        SetMedia,
        SetImageParams,
        AddModel3d,
        SetModel3dView,
        SetNameLists,
    );
    /// Hors annulation (OH13) : jamais une étape.
    const NO_STEP: [&str; 2] = ["SetCurtain", "SetSpotlight"];

    /// Un seul document, un seul historique : l'inverse des copies de `check_step`, qui repartent d'un fichier relu.
    struct Lesson {
        d: Document,
        played: Vec<(&'static str, Roots)>,
    }

    impl Lesson {
        fn play(&mut self, cmd: Command) -> String {
            let (kind, step) = (kind(&cmd), format!("{cmd:?}"));
            self.step(kind, &step, |d| d.apply(cmd))
        }
        fn step(
            &mut self,
            kind: &'static str,
            step: &str,
            act: impl FnOnce(&mut Document) -> Result<Change, CommandError>,
        ) -> String {
            let steps = self.d.history().undo_steps();
            let before = roots(&self.d);
            let change = self.d.check_step(step, act);
            let made = self.d.history().undo_steps() - steps;
            assert_eq!(
                made,
                usize::from(!NO_STEP.contains(&kind)),
                "{step} : nombre d'étapes"
            );
            if made == 1 {
                self.played.push((kind, before));
            }
            change.ids.into_iter().next().unwrap_or_default()
        }
        fn table(&self, id: &str) -> TableView {
            self.d.element(id).and_then(|e| e.table).expect("tableau")
        }
        /// Case (`row`, `col`) : ids de la ligne et de la colonne.
        fn cell(&self, id: &str, row: usize, col: usize) -> (String, String) {
            let t = self.table(id);
            (t.rows[row].id.clone(), t.cols[col].id.clone())
        }
    }

    fn asset(c: char, name: &str, mime: &str) -> AssetRef {
        AssetRef {
            id: c.to_string().repeat(64),
            name: name.into(),
            mime: mime.into(),
            size: 3.0,
        }
    }
    fn png(c: char) -> AssetRef {
        asset(c, "photo.png", "image/png")
    }
    fn at(x: f64, y: f64) -> [f64; 6] {
        [1.0, 0.0, 0.0, 1.0, x, y]
    }
    fn pen() -> StrokeStyle {
        StrokeStyle {
            color: "#1e40af".into(),
            width: 4.0,
        }
    }
    fn grid(spacing: f64) -> Option<GridInput> {
        Some(GridInput {
            visible: true,
            snap: false,
            above: false,
            levels: vec![GridLevelView {
                kind: "seyes".into(),
                spacing_x: spacing,
                spacing_y: spacing,
                origin_x: 0.0,
                origin_y: 0.0,
                color: "#8f9ad6".into(),
                line: "solid".into(),
                line_width: 1.0,
                snap: true,
                visible: true,
            }],
        })
    }
    fn stroke(page: &str, y: f32) -> Command {
        Command::CommitStroke {
            page: page.into(),
            points: (0..=40)
                .flat_map(|i| [100.0 + i as f32 * 10.0, y, 0.5])
                .collect(),
            style: pen(),
            look: Look::default(),
            cell: None,
        }
    }
    fn shape(page: &str, shape: ShapeKind, x: f64, y: f64) -> Command {
        Command::AddShape {
            page: page.into(),
            shape,
            x0: x,
            y0: y,
            x1: x + 120.0,
            y1: y + 80.0,
            style: pen(),
            fill: None,
            look: Look::default(),
            line: LineInit::default(),
        }
    }
    fn text(page: &str, id: Option<String>, content: &str) -> Command {
        Command::SetText {
            page: page.into(),
            id,
            x: 200.0,
            y: 900.0,
            content: content.into(),
            color: "#000000".into(),
            size: 48.0,
            box_width: 600.0,
            box_height: 60.0,
            spans: None,
            look: Look::default(),
        }
    }

    /// Défaut de yrs 0.28.2 (`undo.rs`, `try_process`), corrigé dans la copie embarquée (`vendor/yrs/ROOMBOARD.md`, OS12) : les
    /// morceaux à refaire étaient parcourus dans l'ordre d'un `HashSet`, donc au hasard. Un texte modifié revenait mélangé : à l'écran après « supprimer, annuler » (deux fois sur cinq), ou
    /// seulement dans le fichier relu après « tout annuler, tout rétablir » (trois fois sur cent). Il décide du retrait
    /// de la copie avec `text_split_after_a_redo_survives_delete_and_undo` et `random_text_sessions_survive_undo` : tous trois
    /// doivent rester verts avec une yrs publiée.
    #[test]
    fn edited_text_survives_undo_in_order() {
        for _ in 0..200 {
            let mut d = Document::blank();
            let p = d.page_ids()[0].clone();
            let made = d.apply(text(&p, None, "Le chat dort")).expect("texte");
            let t = made.ids[0].clone();
            d.apply(text(&p, Some(t.clone()), "Le grand chat dort"))
                .expect("modifié");
            assert!(d.undo() && d.redo());
            d.apply(Command::FormatText {
                id: t.clone(),
                start: 3,
                len: 5,
                attrs: vec![TextAttr::Bold(true)],
                box_height: None,
            })
            .expect("gras");
            let before = roots(&d).undoable;
            d.apply(Command::Delete { ids: vec![t] }).expect("supprimé");
            assert!(d.undo());
            same(
                "texte mélangé",
                "Delete, annulée",
                &before,
                &roots(&d).undoable,
            );
            while d.undo() {}
            while d.can_redo() && d.redo() {
                reloads(&d, "tout annulé, puis rétabli");
            }
        }
    }

    /// Même défaut par une autre voie (OS12) : un morceau rétabli puis coupé par une modification servait de repère à la place
    /// de ses voisins. Avec un ordre fixe mais sans ce second correctif, ce texte revenait mélangé à chaque fois.
    #[test]
    fn text_split_after_a_redo_survives_delete_and_undo() {
        let mut d = Document::blank();
        let p = d.page_ids()[0].clone();
        let write = |d: &mut Document, id: Option<String>, s: &str| {
            d.apply(text(&p, id, s)).expect("texte").ids[0].clone()
        };
        let t = write(&mut d, None, "le chat dort");
        write(&mut d, Some(t.clone()), "le chat noir dort");
        assert!(d.undo() && d.redo());
        write(&mut d, Some(t.clone()), "le chat noir et blanc dort");
        write(&mut d, Some(t.clone()), "le chat noXYZir et blanc dort");
        let before = roots(&d).undoable;
        d.apply(Command::Delete { ids: vec![t] }).expect("supprimé");
        assert!(d.undo());
        same(
            "texte mélangé",
            "Delete, annulée",
            &before,
            &roots(&d).undoable,
        );
        reloads(&d, "supprimé, annulé");
        // « Supprimer » reste à rétablir : seules les étapes d'avant reviennent.
        let steps = std::iter::repeat(()).take_while(|_| d.undo()).count();
        assert!((0..steps).all(|_| d.redo()));
        same(
            "texte mélangé",
            "tout annulé, tout rétabli",
            &before,
            &roots(&d).undoable,
        );
    }

    /// Limite connue de yrs 0.28.2, laissée telle quelle dans la copie embarquée (`vendor/yrs/ROOMBOARD.md`) : un texte supprimé
    /// puis récupéré, retouché, puis annulé plus loin que sa récupération revient mélangé.
    #[test]
    #[ignore = "limite connue de yrs 0.28.2 : annuler au-delà d'une récupération retouchée"]
    fn text_undone_past_its_recovery_keeps_its_order() {
        let mut d = Document::blank();
        let p = d.page_ids()[0].clone();
        let made = d
            .apply(text(&p, None, "le petit chat dort"))
            .expect("texte");
        let t = made.ids[0].clone();
        let before = roots(&d).undoable;
        let write = |s: &str| text(&p, Some(t.clone()), s);
        d.apply(write("le petit chat")).expect("raccourci");
        d.apply(Command::Delete {
            ids: vec![t.clone()],
        })
        .expect("supprimé");
        assert!(d.undo());
        d.apply(write("le tout petit chat")).expect("retouché");
        assert!(d.undo() && d.undo());
        same(
            "texte mélangé",
            "annulé deux fois",
            &before,
            &roots(&d).undoable,
        );
    }

    /// Séances au hasard, à graine fixe : un texte écrit, raccourci, annulé puis rétabli d'autant, ou supprimé puis récupéré
    /// revient tel qu'il était. L'état entre deux annulations n'est pas comparé (limite ci-dessus).
    #[test]
    fn random_text_sessions_survive_undo() {
        let mut seed: u64 = 0x9E37_79B9_7F4A_7C15;
        let mut pick = move |n: usize| {
            seed ^= seed << 13;
            seed ^= seed >> 7;
            seed ^= seed << 17;
            (seed % n as u64) as usize
        };
        for session in 0..1000 {
            let mut d = Document::blank();
            let p = d.page_ids()[0].clone();
            let mut now: Vec<char> = "abcdef".chars().collect();
            let made = d.apply(text(&p, None, "abcdef")).expect("texte");
            let t = made.ids[0].clone();
            let mut log = format!("séance {session}");
            for _ in 0..10 {
                let kind = pick(6);
                let before = roots(&d).undoable;
                match kind {
                    0 | 1 => {
                        let at = pick(now.len() + 1);
                        now.splice(at..at, "XYZ".chars());
                    }
                    2 if now.len() > 4 => {
                        let at = pick(now.len() - 2);
                        now.drain(at..at + 2);
                    }
                    3 | 4 => {
                        let steps = (0..=pick(3)).take_while(|_| d.undo()).count();
                        assert!((0..steps).all(|_| d.redo()));
                        log += &format!(" ; annulé et rétabli {steps} fois");
                    }
                    _ => {
                        d.apply(Command::Delete {
                            ids: vec![t.clone()],
                        })
                        .expect("supprimé");
                        assert!(d.undo());
                        log += " ; supprimé, annulé";
                    }
                }
                if kind < 2 || (kind == 2 && before == roots(&d).undoable) {
                    let s: String = now.iter().collect();
                    log += &format!(" ; {s}");
                    d.apply(text(&p, Some(t.clone()), &s)).expect("modifié");
                } else {
                    same("texte mélangé", &log, &before, &roots(&d).undoable);
                }
            }
            reloads(&d, &log);
        }
    }

    /// Chaque commande du cœur dans une même séance : chacune est annulée, relue, rétablie, relue ; puis toute la séance est
    /// annulée étape par étape, et rétablie, avec une relecture à chaque pas.
    #[test]
    fn every_command_undone_or_redone_reads_back_the_same() {
        let mut l = Lesson {
            d: Document::blank(),
            played: Vec::new(),
        };
        let p = l.d.page_ids()[0].clone();
        let ids = |l: &[&String]| l.iter().map(|s| s.to_string()).collect::<Vec<_>>();

        // Traits, formes, liaisons.
        l.play(stroke(&p, 100.0));
        let s2 = l.play(stroke(&p, 140.0));
        l.play(Command::Erase {
            page: p.clone(),
            path: vec![300.0, 50.0, 300.0, 120.0],
            radius: 10.0,
            mode: EraseMode::Partial,
        });
        let r = l.play(shape(&p, ShapeKind::Rect, 700.0, 100.0));
        let e = l.play(shape(&p, ShapeKind::Ellipse, 1000.0, 300.0));
        let bind = |id: &str| {
            Some(BindInput {
                id: id.into(),
                fx: 0.5,
                fy: 0.5,
            })
        };
        let a = l.play(shape(&p, ShapeKind::Arrow, 820.0, 180.0));
        l.play(Command::SetLinePoints {
            id: a.clone(),
            points: vec![820.0, 180.0, 1000.0, 300.0],
            start: bind(&r),
            end: bind(&e),
        });
        l.play(Command::Transform {
            ids: ids(&[&r]),
            matrix: at(-40.0, 30.0),
        });
        l.play(Command::Arrange {
            ids: ids(&[&r, &e]),
            how: ArrangeHow::AlignTop,
        });
        l.play(Command::Rotate {
            ids: ids(&[&r]),
            angle: 30.0,
        });
        l.play(Command::AddLinked {
            id: e.clone(),
            dir: LinkDir::Down,
        });
        l.play(Command::SetShapeLabel {
            id: e.clone(),
            label: "Bastille".into(),
        });
        l.play(Command::SetStyle {
            ids: ids(&[&r, &e, &s2]),
            patch: StylePatch {
                color: Some("#dc2626".into()),
                opacity: Some(50.0),
                ..Default::default()
            },
        });
        l.play(Command::Fill {
            page: p.clone(),
            target: FillTarget::Inside { id: r.clone() },
            color: Some("#fde68a".into()),
        });
        l.play(Command::ShapeToPolygon { id: r.clone() });
        l.play(Command::Group {
            ids: ids(&[&r, &s2]),
        });
        l.play(Command::Ungroup { ids: ids(&[&r]) });
        l.play(Command::Restack {
            ids: ids(&[&s2, &e]),
            to: 0,
        });

        // Texte.
        let t = l.play(text(&p, None, "Le chat dort"));
        l.play(text(&p, Some(t.clone()), "Le grand chat dort"));
        l.play(Command::FormatText {
            id: t.clone(),
            start: 3,
            len: 5,
            attrs: vec![TextAttr::Bold(true), TextAttr::Size(Some(60.0))],
            box_height: Some(80.0),
        });

        // Images, média, objet 3D.
        let img = l.play(Command::AddImage {
            page: p.clone(),
            asset: png('a'),
            w: 400.0,
            h: 300.0,
            matrix: at(50.0, 400.0),
        });
        l.play(Command::SetImageParams {
            id: img.clone(),
            params: ImageParamsInput {
                crop: Some([10.0, 10.0, 200.0, 150.0]),
                flip_x: true,
                brightness: 10.0,
                ..Default::default()
            },
            matrix: at(60.0, 420.0),
            restore: false,
        });
        let zone = l.play(Command::AddImage {
            page: p.clone(),
            asset: png('b'),
            w: 400.0,
            h: 300.0,
            matrix: at(500.0, 400.0),
        });
        l.play(Command::SetZoneGrid {
            id: zone,
            grid: grid(40.0),
        });
        let v = l.play(Command::AddMedia {
            page: p.clone(),
            asset: asset('c', "cours.webm", "video/webm"),
            linked: None,
            media_type: MediaType::Video,
            w: 320.0,
            h: 180.0,
            duration: 12.0,
            poster: Some(png('d')),
            matrix: at(900.0, 600.0),
        });
        l.play(Command::SetMedia {
            id: v,
            trim_start: 1.0,
            trim_end: Some(8.0),
            looped: true,
            volume: 0.5,
        });
        let m = l.play(Command::AddModel3d {
            page: p.clone(),
            asset: asset('e', "cube.glb", "model/gltf-binary"),
            format: Model3dFormat::Glb,
            files: vec![],
            w: 640.0,
            h: 480.0,
            yaw: 0.0,
            pitch: 0.0,
            snapshot: None,
            matrix: at(1200.0, 600.0),
        });
        l.play(Command::SetModel3dView {
            id: m,
            yaw: 0.8,
            pitch: 0.4,
            snapshot: Some(png('f')),
        });

        // Tableau, objets logés.
        let tb = l.play(Command::AddTable {
            page: p.clone(),
            x: 100.0,
            y: 700.0,
            cols: 3,
            rows: 3,
            col_width: 240.0,
            row_height: 64.0,
            color: "#000000".into(),
            size: 32.0,
        });
        let (r0, c0) = l.cell(&tb, 0, 0);
        l.play(Command::SetTableCell {
            id: tb.clone(),
            row: r0.clone(),
            col: c0.clone(),
            content: "Nom".into(),
            row_height: Some(80.0),
            spans: Some(vec![SpanInput {
                text: "Nom".into(),
                attrs: SpanAttrs {
                    bold: true,
                    ..Default::default()
                },
            }]),
        });
        l.play(Command::InsertTableLine {
            id: tb.clone(),
            axis: TableAxis::Row,
            at: 1,
        });
        l.play(Command::SetTableFill {
            id: tb.clone(),
            row: r0.clone(),
            col: c0.clone(),
            to: Some(l.cell(&tb, 0, 2)),
            fill: Some("#fde68a".into()),
        });
        let cell = |l: &Lesson, row, col| {
            let (r, c) = l.cell(&tb, row, col);
            Some([tb.clone(), r, c])
        };
        let place = |l: &Lesson, id: &str, row, col| Command::PlaceInCell {
            ids: vec![id.into()],
            matrix: at(5.0, 5.0),
            cell: cell(l, row, col),
            sizes: vec![LineSize {
                table: tb.clone(),
                axis: TableAxis::Col,
                line: l.cell(&tb, row, col).1,
                size: 420.0,
            }],
            box_width: None,
        };
        l.play(place(&l, &s2, 1, 1));
        l.play(place(&l, &img, 2, 2));
        let (r2, c2) = l.cell(&tb, 2, 2);
        l.play(Command::SetCellImage {
            id: tb.clone(),
            row: r2,
            col: c2,
            from: Some(img),
        });
        l.play(Command::SetTableLineSizes {
            id: tb.clone(),
            cols: vec![(l.cell(&tb, 0, 1).1, 300.0)],
            rows: vec![(l.cell(&tb, 1, 0).0, 90.0)],
        });
        l.play(Command::SetTableOptions {
            id: tb.clone(),
            fit: Some("shrink".into()),
            header: Some(true),
            rows: vec![],
        });
        l.play(Command::SetTableLook {
            id: tb.clone(),
            from: l.cell(&tb, 0, 0),
            to: l.cell(&tb, 0, 1),
            look: CellLook::Ha(Some("center".into())),
        });
        let order = l
            .table(&tb)
            .rows
            .iter()
            .rev()
            .map(|r| r.id.clone())
            .collect();
        l.play(Command::ReorderTableLines {
            id: tb.clone(),
            axis: TableAxis::Row,
            order,
        });
        l.play(Command::SetTableShade {
            id: tb.clone(),
            from: l.cell(&tb, 3, 0),
            to: l.cell(&tb, 3, 0),
            shade: Some("#000000".into()),
        });
        l.play(Command::MergeTableCells {
            id: tb.clone(),
            from: l.cell(&tb, 0, 0),
            to: l.cell(&tb, 0, 1),
        });
        let (r0, c0) = l.cell(&tb, 0, 0);
        l.play(Command::SplitTableCell {
            id: tb.clone(),
            row: r0.clone(),
            col: c0,
        });
        l.play(Command::RemoveTableLine {
            id: tb.clone(),
            axis: TableAxis::Row,
            line: r0,
            to: None,
        });
        l.play(Command::SetTableSizes {
            id: tb.clone(),
            col_width: 200.0,
            row_height: 70.0,
        });
        l.play(Command::ImportTable {
            page: p.clone(),
            matrix: at(1000.0, 100.0),
            col_width: 100.0,
            row_heights: vec![40.0, 40.0],
            cols: 2,
            cells: ["a", "", "c", "d"].map(String::from).to_vec(),
            merges: vec![[0, 0, 1, 2]],
            color: "#1d4ed8".into(),
            size: 24.0,
            col_widths: vec![],
            looks: vec![],
        });

        // Coller et insérer des pages : des étapes sans `Command`.
        let part = l.d.extract(&p, &[e.clone(), tb.clone()]).expect("extrait");
        l.step("insert_fragment", "insert_fragment", |d| {
            d.insert_fragment(&part, &p, 24.0, 24.0)
        });
        l.step("insert_pages", "insert_pages", |d| {
            d.insert_pages(&part, &p)
        });

        // Pages, fonds, grilles, listes, caches.
        l.play(Command::SetNameLists {
            lists: vec![NameListInput {
                id: "l1".into(),
                title: "CE1".into(),
                names: vec!["Ana".into(), "Bo".into()],
            }],
        });
        l.play(Command::SetGrid {
            page: p.clone(),
            grid: grid(60.0),
        });
        l.play(Command::ApplyGrid {
            pages: vec![p.clone()],
            grid: grid(50.0),
            new_pages: true,
            from: p.clone(),
        });
        l.play(Command::SetPageMode {
            page: p.clone(),
            mode: PageLayout::Portrait,
        });
        l.play(Command::DuplicatePage { page: p.clone() });
        let copy = l.d.page_ids()[1].clone();
        l.play(Command::add_page(Some(p.clone())));
        let new = l.d.page_ids()[1].clone();
        let backdrop = |c| {
            Some(BackdropInput {
                asset: png(c),
                w: 1920.0,
                h: 1080.0,
                fit: "width".into(),
            })
        };
        l.play(Command::SetBackdrop {
            page: new.clone(),
            backdrop: backdrop('1'),
        });
        l.play(Command::ApplyBackground {
            pages: vec![p.clone(), new.clone()],
            color: "#fef3c7".into(),
            backdrop: backdrop('2'),
            grid: grid(45.0),
        });
        l.play(Command::SetCurtain {
            page: copy.clone(),
            curtain: Some(Curtain {
                top: Some(200.0),
                bottom: None,
                left: None,
                right: None,
            }),
        });
        l.play(Command::SetSpotlight {
            page: copy.clone(),
            spotlight: Some(Spotlight {
                shape: SpotShape::Round,
                x: 10.0,
                y: 10.0,
                w: 300.0,
                h: 200.0,
                shade: 0.6,
            }),
        });
        l.play(Command::MovePage {
            page: copy.clone(),
            to: 0,
        });
        l.play(Command::RemovePage { page: copy });
        l.play(Command::Delete {
            ids: ids(&[&t, &e, &tb]),
        });

        let missing: Vec<_> = ALL
            .iter()
            .filter(|k| !NO_STEP.contains(k) && l.played.iter().all(|(p, _)| p != *k))
            .collect();
        assert!(
            missing.is_empty(),
            "commandes jamais jouées avec une étape : {missing:?}"
        );

        // Toute la séance, dans un sens puis dans l'autre.
        let mut after = vec![roots(&l.d)];
        for (kind, before) in l.played.iter().rev() {
            assert!(l.d.undo(), "{kind} : annuler la séance");
            let now = roots(&l.d);
            same(
                "annuler la séance ne rend pas l'état d'avant",
                kind,
                &before.undoable,
                &now.undoable,
            );
            reloads(&l.d, &format!("séance annulée jusqu'à {kind}"));
            after.push(now);
        }
        assert!(!l.d.can_undo());
        after.pop();
        for (kind, _) in &l.played {
            assert!(l.d.redo(), "{kind} : rétablir la séance");
            let expected = after.pop().expect("état");
            same(
                "rétablir la séance ne rend pas l'état d'après",
                kind,
                &expected.undoable,
                &roots(&l.d).undoable,
            );
            reloads(&l.d, &format!("séance rétablie jusqu'à {kind}"));
        }
        assert!(!l.d.can_redo());
    }
}
