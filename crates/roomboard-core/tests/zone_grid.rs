//! OK25 (C8) : zone quadrillée = image qui porte une grille (clé `grid`, même `Y.Map` que la grille de page). Vue
//! `zone`, commande `SetZoneGrid`, aimant limité à la zone (la zone gagne en elle, la grille de page garde son aimant
//! dehors), lignes dans le repère de la zone, enregistrement et copie.
use roomboard_core::asset::AssetRef;
use roomboard_core::commands::{Command, CommandError};
use roomboard_core::document::Document;
use roomboard_core::element::{Look, StrokeStyle, Transform};
use roomboard_core::format::{load, save, SaveMeta};
use roomboard_core::grid::{self, GridLevelView, GridView};

fn meta() -> SaveMeta {
    SaveMeta {
        app_version: "0.1.0".into(),
        now: "2026-12-08T00:00:00Z".into(),
        created: None,
    }
}

fn level(kind: &str, step: f64) -> GridLevelView {
    GridLevelView {
        kind: kind.into(),
        spacing_x: step,
        spacing_y: step,
        origin_x: 0.0,
        origin_y: 0.0,
        color: "#94a3b8".into(),
        line: "solid".into(),
        line_width: 1.0,
        snap: true,
        visible: true,
    }
}

fn grid_of(kind: &str, step: f64) -> GridView {
    GridView {
        visible: true,
        snap: true,
        above: false,
        levels: vec![level(kind, step)],
    }
}

fn doc() -> (Document, String) {
    let mut d = Document::new();
    d.apply(Command::AddPage {
        after: None,
        mode: None,
    })
    .expect("page");
    let p = d.page_ids()[0].clone();
    (d, p)
}

/// Image de `w` × `h` pixels placée par `m` ; rend son id.
fn image(d: &mut Document, p: &str, w: f64, h: f64, m: Transform) -> String {
    d.apply(Command::AddImage {
        page: p.into(),
        asset: AssetRef {
            id: "a".repeat(64),
            name: "zone-quadrillee.png".into(),
            mime: "image/png".into(),
            size: 9.0,
        },
        w,
        h,
        matrix: m,
    })
    .expect("image")
    .ids[0]
        .clone()
}

/// Zone de 400 × 300 unités en (100, 100), carreaux de 40.
fn zone(d: &mut Document, p: &str) -> String {
    let id = image(d, p, 400.0, 300.0, [1.0, 0.0, 0.0, 1.0, 100.0, 100.0]);
    d.apply(Command::SetZoneGrid {
        id: id.clone(),
        grid: Some(grid_of("squares", 40.0)),
    })
    .expect("zone");
    id
}

fn near(a: (f64, f64), b: (f64, f64)) -> bool {
    (a.0 - b.0).abs() < 1e-9 && (a.1 - b.1).abs() < 1e-9
}

#[test]
fn zone_grid_view_command_and_undo() {
    let (mut d, p) = doc();
    let id = image(&mut d, &p, 400.0, 300.0, [1.0, 0.0, 0.0, 1.0, 100.0, 100.0]);
    assert_eq!(
        d.element(&id).expect("vue").zone,
        None,
        "image ordinaire : pas de zone"
    );
    let before = d.version();
    d.apply(Command::SetZoneGrid {
        id: id.clone(),
        grid: Some(grid_of("squares", 40.0)),
    })
    .expect("zone");
    assert_eq!(
        d.element(&id).expect("vue").zone,
        Some(grid_of("squares", 40.0))
    );
    assert!(d.version() > before);
    // Même grille : aucune étape (D38).
    let v = d.version();
    d.apply(Command::SetZoneGrid {
        id: id.clone(),
        grid: Some(grid_of("squares", 40.0)),
    })
    .expect("même grille");
    assert_eq!(d.version(), v, "même grille : rien d'écrit");
    // Une étape d'annulation, puis retrait par `None`.
    assert!(d.undo());
    assert_eq!(d.element(&id).expect("vue").zone, None);
    assert!(d.redo());
    d.apply(Command::SetZoneGrid {
        id: id.clone(),
        grid: None,
    })
    .expect("retrait");
    assert_eq!(d.element(&id).expect("vue").zone, None);
}

#[test]
fn zone_grid_refuses_other_kinds_and_bad_grids() {
    let (mut d, p) = doc();
    let stroke = d
        .apply(Command::CommitStroke {
            page: p.clone(),
            points: vec![0.0, 0.0, 0.5, 10.0, 10.0, 0.5],
            style: StrokeStyle {
                color: "#000000".into(),
                width: 2.0,
            },
            look: Look::default(),
            cell: None,
        })
        .expect("trait")
        .ids[0]
        .clone();
    assert!(matches!(
        d.apply(Command::SetZoneGrid {
            id: stroke,
            grid: Some(grid_of("squares", 40.0)),
        }),
        Err(CommandError::UnknownElement(_))
    ));
    assert!(matches!(
        d.apply(Command::SetZoneGrid {
            id: "nulle-part".into(),
            grid: Some(grid_of("squares", 40.0)),
        }),
        Err(CommandError::UnknownElement(_))
    ));
    let id = image(&mut d, &p, 10.0, 10.0, [1.0, 0.0, 0.0, 1.0, 0.0, 0.0]);
    assert_eq!(
        d.apply(Command::SetZoneGrid {
            id,
            grid: Some(grid_of("squares", 0.0)),
        }),
        Err(CommandError::BadGrid)
    );
}

#[test]
fn zone_grid_survives_save_load_and_copy() {
    let (mut d, p) = doc();
    let id = zone(&mut d, &p);
    let bytes = save(&d, &meta()).expect("save");
    let back = load(&bytes).expect("load");
    assert_eq!(
        back.element(&id).expect("vue").zone,
        Some(grid_of("squares", 40.0))
    );
    // Copier puis coller : la copie est une zone.
    let frag = d.extract(&p, std::slice::from_ref(&id)).expect("extract");
    let c = d.insert_fragment(&frag, &p, 20.0, 20.0).expect("insert");
    let copy = c.ids.iter().find(|i| **i != id).expect("copie").clone();
    assert_eq!(
        d.element(&copy).expect("vue").zone,
        Some(grid_of("squares", 40.0))
    );
}

#[test]
fn snap_inside_zone_uses_zone_grid_outside_uses_page_grid() {
    let (mut d, p) = doc();
    // Grille de page : carreaux de 100 ; zone : carreaux de 40 depuis (100, 100).
    d.apply(Command::SetGrid {
        page: p.clone(),
        grid: Some(grid_of("squares", 100.0)),
    })
    .expect("grille");
    zone(&mut d, &p);
    // Dedans : nœuds de la zone (100 + 40·k).
    assert_eq!(d.snap_point(&p, 158.0, 183.0), Some((140.0, 180.0)));
    // Dehors : grille de page.
    assert_eq!(d.snap_point(&p, 640.0, 40.0), Some((600.0, 0.0)));
    // Bord bas droit de la zone (500, 400) : dedans, borné à la dernière ligne de la zone.
    assert_eq!(d.snap_point(&p, 499.0, 399.0), Some((500.0, 380.0)));
}

#[test]
fn snap_without_page_grid_is_raw_outside_zone() {
    let (mut d, p) = doc();
    zone(&mut d, &p);
    assert_eq!(d.snap_point(&p, 158.0, 183.0), Some((140.0, 180.0)));
    assert_eq!(
        d.snap_point(&p, 900.0, 900.0),
        None,
        "hors zone, sans grille de page : brut"
    );
}

#[test]
fn snap_inside_zone_with_snap_off_is_raw() {
    let (mut d, p) = doc();
    d.apply(Command::SetGrid {
        page: p.clone(),
        grid: Some(grid_of("squares", 100.0)),
    })
    .expect("grille");
    let id = zone(&mut d, &p);
    let mut g = grid_of("squares", 40.0);
    g.snap = false;
    d.apply(Command::SetZoneGrid { id, grid: Some(g) })
        .expect("aimant coupé");
    assert_eq!(
        d.snap_point(&p, 158.0, 183.0),
        None,
        "la zone gagne : rien en elle"
    );
}

#[test]
fn snap_topmost_zone_wins() {
    let (mut d, p) = doc();
    zone(&mut d, &p);
    let top = image(&mut d, &p, 100.0, 100.0, [1.0, 0.0, 0.0, 1.0, 150.0, 150.0]);
    d.apply(Command::SetZoneGrid {
        id: top,
        grid: Some(grid_of("squares", 30.0)),
    })
    .expect("zone du dessus");
    // (150 + 30·k) dans la zone du dessus.
    assert_eq!(d.snap_point(&p, 178.0, 211.0), Some((180.0, 210.0)));
}

#[test]
fn snap_inside_scaled_zone_keeps_cell_size() {
    let (mut d, p) = doc();
    // Image de 200 × 150 pixels agrandie deux fois : même boîte de 400 × 300 ; cases de 40 unités de page.
    let id = image(&mut d, &p, 200.0, 150.0, [2.0, 0.0, 0.0, 2.0, 100.0, 100.0]);
    d.apply(Command::SetZoneGrid {
        id,
        grid: Some(grid_of("squares", 40.0)),
    })
    .expect("zone");
    assert_eq!(d.snap_point(&p, 158.0, 183.0), Some((140.0, 180.0)));
}

#[test]
fn snap_inside_rotated_zone_follows_rotation() {
    let (mut d, p) = doc();
    // Quart de tour : x local = y de page, y local = −x de page ; origine (500, 100).
    let id = image(
        &mut d,
        &p,
        300.0,
        400.0,
        [0.0, 1.0, -1.0, 0.0, 500.0, 100.0],
    );
    d.apply(Command::SetZoneGrid {
        id,
        grid: Some(grid_of("squares", 40.0)),
    })
    .expect("zone");
    let q = d.snap_point(&p, 458.0, 183.0).expect("aimanté");
    assert!(near(q, (460.0, 180.0)), "{q:?}");
}

#[test]
fn snap_delta_excludes_moved_zone_and_snaps_into_other_zone() {
    let (mut d, p) = doc();
    d.apply(Command::SetGrid {
        page: p.clone(),
        grid: Some(grid_of("squares", 100.0)),
    })
    .expect("grille");
    let id = zone(&mut d, &p);
    // La zone déplacée s'aligne sur la grille de page, jamais sur elle-même.
    assert_eq!(
        d.snap_delta(&p, std::slice::from_ref(&id), 13.0, 7.0),
        (0.0, 0.0)
    );
    assert_eq!(
        d.snap_delta(&p, std::slice::from_ref(&id), 63.0, 7.0),
        (100.0, 0.0)
    );
    // Un petit carré posé dans la zone suit ses carreaux de 40.
    let sq = image(&mut d, &p, 10.0, 10.0, [1.0, 0.0, 0.0, 1.0, 141.0, 141.0]);
    let (dx, dy) = d.snap_delta(&p, std::slice::from_ref(&sq), 17.0, 0.0);
    // Le coin haut droit (151, 141) déplacé tombe à (168, 141) : nœud (180, 140) de la zone.
    assert!(near((dx, dy), (29.0, -1.0)), "{dx} {dy}");
}

#[test]
fn zone_lines_stay_inside_the_zone() {
    let g = grid_of("squares", 40.0);
    let lines = grid::zone_lines(
        &g,
        &[1.0, 0.0, 0.0, 1.0, 100.0, 100.0],
        400.0,
        300.0,
        0.0,
        0.0,
    )
    .expect("lignes");
    let segs = &lines.levels[0].segments;
    // 11 verticales (100..500) et 8 horizontales (100..380).
    assert_eq!(segs.len() / 4, 11 + 8);
    let inside = |x: f64, y: f64| {
        (100.0 - 1e-9..=500.0 + 1e-9).contains(&x) && (100.0 - 1e-9..=400.0 + 1e-9).contains(&y)
    };
    for s in segs.chunks(4) {
        assert!(inside(s[0], s[1]) && inside(s[2], s[3]), "{s:?}");
    }
    // Agrandie deux fois (image 200 × 150) : mêmes lignes.
    let scaled = grid::zone_lines(
        &g,
        &[2.0, 0.0, 0.0, 2.0, 100.0, 100.0],
        200.0,
        150.0,
        0.0,
        0.0,
    )
    .expect("lignes");
    assert_eq!(scaled.levels[0].segments.len(), segs.len());
}

/// M2 de la relecture : zone tournée de 30° puis étirée deux fois le long de l'axe x de la page (matrice cisaillée). Le
/// centre est dedans, et il s'aimante au nœud du repère de la zone le plus proche.
#[test]
fn snap_inside_rotated_then_stretched_zone() {
    let (mut d, p) = doc();
    let (c, s) = (30f64.to_radians().cos(), 30f64.to_radians().sin());
    let m = [2.0 * c, s, -2.0 * s, c, 600.0, 200.0];
    let id = image(&mut d, &p, 400.0, 300.0, m);
    d.apply(Command::SetZoneGrid {
        id,
        grid: Some(grid_of("squares", 40.0)),
    })
    .expect("zone");
    let at = |u: f64, v: f64| (m[0] * u + m[2] * v + m[4], m[1] * u + m[3] * v + m[5]);
    let (sx, sy) = (m[0].hypot(m[1]), m[2].hypot(m[3]));
    // Point local (300, 150) de l'image : repère (300·sx, 150·sy), nœud le plus proche, ramené sur la page.
    let node = |v: f64| (v / 40.0).round() * 40.0;
    let want = at(node(300.0 * sx) / sx, node(150.0 * sy) / sy);
    let got = d
        .snap_point(&p, at(300.0, 150.0).0, at(300.0, 150.0).1)
        .expect("dedans, aimanté");
    assert!(near(got, want), "{got:?} ≠ {want:?}");
}

/// M1 de la relecture : une zone cachée (« Cacher », opacité 0) n'aimante plus ; montrée, de nouveau.
#[test]
fn hidden_zone_does_not_snap() {
    let (mut d, p) = doc();
    let id = zone(&mut d, &p);
    d.apply(Command::SetStyle {
        ids: vec![id.clone()],
        patch: roomboard_core::style::StylePatch {
            opacity: Some(0.0),
            ..Default::default()
        },
    })
    .expect("cachée");
    assert_eq!(d.snap_point(&p, 158.0, 183.0), None);
    assert!(d.undo());
    assert_eq!(d.snap_point(&p, 158.0, 183.0), Some((140.0, 180.0)));
}
