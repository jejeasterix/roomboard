//! Pot de peinture (C6a, DA1, DA2) : commande `Fill` (contour, intérieur, fond de page), une transaction, aucune étape
//! sans effet (D38), et requête `edge_hit` (bord d'un rectangle ou d'une ellipse, mesuré comme `hit_test`). Mots et
//! cellules gardent `FormatText`, `SetTableCell`, `SetTableFill` (D6, D8, D9). C6b : zone d'une image
//! (`FillTarget::Image`, écrite par `image.rs`, `cmd_fill_image`) ; C8 : zone fermée (`FillTarget::Zone`,
//! `cmd_fill_zone`, `zone.rs`) ; un `fill` se recolore par `color`.
use yrs::{In, Map, MapRef, Out, ReadTxn, TransactionMut};

use crate::asset::AssetRef;
use crate::commands::{read_shape, Change, CommandError};
use crate::document::Document;
use crate::element::{out_string, out_transform, DEFAULT_BACKGROUND};
use crate::fill_element::{fill_fields, read_fill, FILL_KIND, MAX_CELLS};
use crate::geometry::world_outline;
use crate::ink::hit::dist_to_edges;
use crate::rich_text::valid_color;
use crate::shape::shape_polygon;

/// Pose `v` sous `key` (ou retire la clé si `None`) ; faux si la valeur lue dans `txn` est déjà celle-là (aucune
/// écriture, D38). Partagée par `cmd_fill` et `cmd_set_style` (OG11, T2).
pub(crate) fn set_or_remove(
    map: &MapRef,
    txn: &mut TransactionMut,
    key: &str,
    v: Option<In>,
) -> bool {
    if !differs(txn, map, key, v.as_ref()) {
        return false;
    }
    match v {
        None => {
            map.remove(txn, key);
        }
        Some(next) => {
            map.insert(txn, key, next);
        }
    }
    true
}

/// Vrai si écrire `v` sous `key` changerait l'élément (règle de `set_or_remove`).
pub(crate) fn differs<T: ReadTxn>(txn: &T, e: &MapRef, key: &str, v: Option<&In>) -> bool {
    match (e.get(txn, key), v) {
        (None, None) => false,
        (Some(_), None) | (None, Some(_)) => true,
        (Some(cur), Some(next)) => !same_value(&cur, next),
    }
}

/// Même scalaire : `Any` comparé par yrs (un `Number::Int` relu d'un fichier égale le `Number::Float` du même nombre).
fn same_value(cur: &Out, next: &In) -> bool {
    matches!((cur, next), (Out::Any(a), In::Any(b)) if a == b)
}

/// Cible du pot (D12) : contour d'une forme ou d'un trait (`color`), intérieur d'un rectangle ou d'une ellipse (`fill`),
/// fond de la page (`background`) ; C6b (B2) : image, avec le nouvel asset calculé par la page (pixels remplis ou effacés).
#[derive(Debug, Clone, PartialEq)]
pub enum FillTarget {
    Edge {
        id: String,
    },
    Inside {
        id: String,
    },
    Background,
    Image {
        id: String,
        asset: AssetRef,
    },
    /// C8 (Q10, DA-Z3) : zone fermée au point (x, y) monde, tolérance de fermeture `tol` monde (2 px de la vue / zoom) ;
    /// décidée à l'écriture par le cœur, sinon le fond.
    Zone {
        x: f64,
        y: f64,
        tol: f64,
    },
    /// OG73 (D3, D4, DA-2) : ensemble de cases coloriées, un anneau **monde** par case (`[x0, y0, x1, y1, …]`) ; `id`
    /// absent : `fill` neuf marqué `cells` au rang 0 ; présent : ce `fill` `cells` réécrit sur place.
    Cells {
        id: Option<String>,
        rings: Vec<Vec<f64>>,
    },
}

/// Clé écrite pour une cible d'élément ; `None` si la cible ne convient pas (intérieur d'une ligne ouverte, d'une flèche,
/// d'un trait ; texte, image, tableau, élément inconnu ou mal formé). Intérieur : `ShapeFields::fillable` (C4a).
fn field_for<T: ReadTxn>(txn: &T, e: &MapRef, inside: bool) -> Option<&'static str> {
    match out_string(e.get(txn, "kind")).as_deref() {
        Some("stroke") if !inside => Some("color"),
        Some("shape") => {
            let s = read_shape(txn, e)?;
            if inside {
                s.fillable().then_some("fill")
            } else {
                Some("color")
            }
        }
        Some(FILL_KIND) => Some("color"),
        _ => None,
    }
}

impl Document {
    /// Ordre des refus (PC2) : couleur, page, élément cherché sur cette page (PC3), cible ; puis même valeur : aucune
    /// étape. « Aucune » : intérieur retiré, fond à `#ffffff`, contour ou trait sans effet (D11).
    pub(crate) fn cmd_fill(
        &mut self,
        page: &str,
        target: &FillTarget,
        color: Option<&str>,
    ) -> Result<Change, CommandError> {
        if color.is_some_and(|c| !valid_color(c)) {
            return Err(CommandError::BadFill);
        }
        if let FillTarget::Image { id, asset } = target {
            return self.cmd_fill_image(page, id, asset);
        }
        if let FillTarget::Zone { x, y, tol } = target {
            return self.cmd_fill_zone(page, *x, *y, *tol, color);
        }
        if let FillTarget::Cells { id, rings } = target {
            return self.cmd_fill_cells(page, id.as_deref(), rings, color);
        }
        let (map, key, value, ids) = {
            let txn = self.read();
            let (_, page_map) = self
                .find_page(&txn, page)
                .ok_or_else(|| CommandError::UnknownPage(page.to_string()))?;
            match target {
                FillTarget::Background => (
                    page_map,
                    "background",
                    Some(color.unwrap_or(DEFAULT_BACKGROUND).to_string()),
                    Vec::new(),
                ),
                FillTarget::Edge { id } | FillTarget::Inside { id } => {
                    let found = self
                        .find_element(&txn, id)
                        .filter(|f| f.page_id == page)
                        .ok_or_else(|| CommandError::UnknownElement(id.clone()))?;
                    let inside = matches!(target, FillTarget::Inside { .. });
                    let key =
                        field_for(&txn, &found.element, inside).ok_or(CommandError::BadFill)?;
                    if key == "color" && color.is_none() {
                        return Ok(self.unchanged());
                    }
                    (
                        found.element,
                        key,
                        color.map(str::to_string),
                        vec![id.clone()],
                    )
                }
                FillTarget::Image { .. } | FillTarget::Zone { .. } | FillTarget::Cells { .. } => {
                    return Err(CommandError::BadFill)
                }
            }
        };
        let current = {
            let txn = self.read();
            out_string(map.get(&txn, key))
        };
        if current == value {
            return Ok(self.unchanged());
        }
        {
            let mut txn = self.transact_local();
            set_or_remove(&map, &mut txn, key, value.as_deref().map(In::from));
        }
        Ok(self.done(Change {
            pages: vec![page.to_string()],
            ids,
            ..Default::default()
        }))
    }

    /// C8 (Q10, DA-Z3) : page, puis `x`, `y`, `tol` finis et `tol` > 0, sinon `BadFill`. Zone fermée : nouvel élément
    /// `fill` en haut de la page (« Aucune » : fond `#ffffff`, HC8-6) ; clic sur un mur dilaté : aucune étape ; hors de
    /// la boîte des murs, zone ouverte, ou cœur sans `zone` : `Background` (C6a).
    fn cmd_fill_zone(
        &mut self,
        page: &str,
        x: f64,
        y: f64,
        tol: f64,
        color: Option<&str>,
    ) -> Result<Change, CommandError> {
        {
            let txn = self.read();
            if self.find_page(&txn, page).is_none() {
                return Err(CommandError::UnknownPage(page.to_string()));
            }
        }
        if !(tol.is_finite() && tol > 0.0 && x.is_finite() && y.is_finite()) {
            return Err(CommandError::BadFill);
        }
        #[cfg(feature = "zone")]
        {
            use crate::zone::{closed_zone, Zone};
            match closed_zone(&self.zone_walls(page), x, y, tol) {
                Zone::OnWall => return Ok(self.unchanged()),
                Zone::Closed(rings) => {
                    if let Some(c) = color {
                        return self.insert_fill(page, &rings, c);
                    }
                }
                Zone::Outside | Zone::Open => {}
            }
        }
        self.cmd_fill(page, &FillTarget::Background, color)
    }

    /// OG73 (D4, D12, DA-2) : ordre des refus : page, couleur absente, anneaux illisibles ou plus de `MAX_CELLS`, puis
    /// `id` qui n'est pas un `fill` `cells` de cette page (une zone C8 n'est jamais réécrite en cases) : `BadFill`. `id`
    /// absent : `insert_cells` (rang 0). Présent : `transform`, `w`, `h`, `color`, `contours` réécrits sur place, même
    /// rang, même id, une étape ; rien ne diffère : aucune étape (D38).
    fn cmd_fill_cells(
        &mut self,
        page: &str,
        id: Option<&str>,
        rings: &[Vec<f64>],
        color: Option<&str>,
    ) -> Result<Change, CommandError> {
        {
            let txn = self.read();
            if self.find_page(&txn, page).is_none() {
                return Err(CommandError::UnknownPage(page.to_string()));
            }
        }
        let Some(color) = color else {
            return Err(CommandError::BadFill);
        };
        if rings.len() > MAX_CELLS {
            return Err(CommandError::BadFill);
        }
        let fields = fill_fields(rings, color).ok_or(CommandError::BadFill)?;
        let Some(id) = id else {
            return self.insert_cells(page, rings, color);
        };
        let map = {
            let txn = self.read();
            let found = self
                .find_element(&txn, id)
                .filter(|f| f.page_id == page)
                .ok_or(CommandError::BadFill)?;
            if !read_fill(&txn, &found.element).is_some_and(|f| f.cells) {
                return Err(CommandError::BadFill);
            }
            if !fields
                .iter()
                .any(|(k, v)| differs(&txn, &found.element, k, Some(v)))
            {
                return Ok(self.unchanged());
            }
            found.element
        };
        {
            let mut txn = self.transact_local();
            for (k, v) in fields {
                set_or_remove(&map, &mut txn, k, Some(v));
            }
        }
        Ok(self.done(Change {
            pages: vec![page.to_string()],
            ids: vec![id.to_string()],
            ..Default::default()
        }))
    }

    /// Bord d'une forme remplissable (D5, DA2 ; C4a : ligne fermée comprise) : distance du point (monde) au tracé
    /// `shape_polygon(geom, 0.0)` porté en monde comme `hit_test`, au plus `tol` + demi-épaisseur × échelle de la matrice
    /// (similitude : son facteur ; sinon racine du déterminant). Faux pour une ligne ouverte, une flèche, un trait, tout
    /// autre élément, un id inconnu.
    pub fn edge_hit(&self, id: &str, x: f64, y: f64, tol: f32) -> bool {
        let txn = self.read();
        let Some(found) = self.find_element(&txn, id) else {
            return false;
        };
        let e = &found.element;
        let (Some(s), Some(t)) = (read_shape(&txn, e), out_transform(e.get(&txn, "transform")))
        else {
            return false;
        };
        if !s.fillable() {
            return false;
        }
        let scale = (t[0] * t[3] - t[1] * t[2]).abs().sqrt();
        let band = f64::from(tol) + f64::from(s.style.width) / 2.0 * scale;
        let outline = world_outline(&t, &shape_polygon(&s.geom(), 0.0));
        f64::from(dist_to_edges(&outline, x as f32, y as f32)) <= band
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::commands::Command;

    fn zone(p: &str, x: f64, y: f64, tol: f64, color: Option<&str>) -> Command {
        Command::Fill {
            page: p.to_string(),
            target: FillTarget::Zone { x, y, tol },
            color: color.map(str::to_string),
        }
    }
    fn background(d: &Document, p: &str) -> String {
        d.page(p).expect("page").background
    }

    /// Q10, effet de bord 1 : page sans mur : `Zone` = `Background` (une étape) ; même valeur : aucune étape (D38).
    #[test]
    fn zone_on_empty_page_is_background_one_step() {
        let mut d = Document::blank();
        let p = d.page_ids()[0].clone();
        let c = d
            .apply(zone(&p, 300.0, 300.0, 2.0, Some("#1d4ed8")))
            .expect("zone");
        assert_eq!((c.pages.clone(), c.ids.len()), (vec![p.clone()], 0));
        assert_eq!(background(&d, &p), "#1d4ed8");
        let v = d.version();
        d.apply(zone(&p, 300.0, 300.0, 2.0, Some("#1d4ed8")))
            .expect("même");
        assert_eq!(d.version(), v);
    }

    /// PC2, Q10 : couleur, puis page, puis `tol` non fini ou ≤ 0 (et `x`, `y` non finis) → `BadFill`.
    #[test]
    fn zone_refusals_follow_pc2_order() {
        let mut d = Document::blank();
        let p = d.page_ids()[0].clone();
        assert_eq!(
            d.apply(zone("nope", 1.0, 1.0, 0.0, Some("#12"))),
            Err(CommandError::BadFill)
        );
        assert_eq!(
            d.apply(zone("nope", 1.0, 1.0, 0.0, Some("#facc15"))),
            Err(CommandError::UnknownPage("nope".into()))
        );
        for (x, tol) in [
            (1.0, 0.0),
            (1.0, -2.0),
            (1.0, f64::NAN),
            (1.0, f64::INFINITY),
            (f64::NAN, 2.0),
        ] {
            assert_eq!(
                d.apply(zone(&p, x, 1.0, tol, Some("#facc15"))),
                Err(CommandError::BadFill)
            );
        }
    }

    /// Q14 : `Fill Inside { id }` et `Edge { id }` d'un `fill` écrivent `color` (une étape) ; « Aucune » : aucune étape.
    #[test]
    fn fill_inside_recolors_fill_and_none_is_no_step() {
        let mut d = Document::blank();
        let p = d.page_ids()[0].clone();
        let id = d
            .insert_fill(
                &p,
                &[vec![100.0, 100.0, 500.0, 100.0, 500.0, 500.0, 100.0, 500.0]],
                "#facc15",
            )
            .expect("fill")
            .ids[0]
            .clone();
        let color = |d: &Document| {
            let txn = d.read();
            let f = d.find_element(&txn, &id).expect("élément");
            read_fill(&txn, &f.element).expect("fill lisible").color
        };
        let c = d
            .apply(Command::Fill {
                page: p.clone(),
                target: FillTarget::Inside { id: id.clone() },
                color: Some("#dc2626".into()),
            })
            .expect("recolorer");
        assert_eq!(c.ids, vec![id.clone()]);
        assert_eq!(color(&d), "#dc2626");
        let v = d.version();
        d.apply(Command::Fill {
            page: p.clone(),
            target: FillTarget::Inside { id: id.clone() },
            color: None,
        })
        .expect("aucune");
        assert_eq!((d.version(), color(&d)), (v, "#dc2626".to_string()));
        d.apply(Command::Fill {
            page: p.clone(),
            target: FillTarget::Edge { id: id.clone() },
            color: Some("#16a34a".into()),
        })
        .expect("contour");
        assert_eq!(color(&d), "#16a34a");
    }

    /// OG73 (D3, D4) : case carrée de 40 en monde, coin haut gauche (x, y).
    fn sq(x: f64, y: f64) -> Vec<f64> {
        vec![x, y, x + 40.0, y, x + 40.0, y + 40.0, x, y + 40.0]
    }
    fn cells(p: &str, id: Option<&str>, rings: Vec<Vec<f64>>, color: Option<&str>) -> Command {
        Command::Fill {
            page: p.to_string(),
            target: FillTarget::Cells {
                id: id.map(str::to_string),
                rings,
            },
            color: color.map(str::to_string),
        }
    }
    fn rect(d: &mut Document, p: &str) -> String {
        d.apply(Command::AddShape {
            page: p.into(),
            shape: crate::shape::ShapeKind::Rect,
            x0: 300.0,
            y0: 300.0,
            x1: 400.0,
            y1: 400.0,
            style: crate::element::StrokeStyle {
                color: "#000000".into(),
                width: 4.0,
            },
            fill: None,
            look: crate::element::Look::default(),
            line: crate::linear::LineInit::default(),
        })
        .expect("forme")
        .ids[0]
            .clone()
    }

    /// OG73 (D3, D4, D5) : ensemble neuf au rang 0, sous la forme déjà posée, marqué `cells`, un anneau par case.
    #[test]
    fn cells_new_set_at_rank_zero_with_flag() {
        let mut d = Document::blank();
        let p = d.page_ids()[0].clone();
        let r = rect(&mut d, &p);
        let c = d
            .apply(cells(
                &p,
                None,
                vec![sq(0.0, 0.0), sq(80.0, 0.0)],
                Some("#dc2626"),
            ))
            .expect("cases");
        let id = c.ids[0].clone();
        assert_eq!(c.ids, vec![id.clone()]);
        assert_eq!(d.element_ids(&p), vec![id.clone(), r]);
        let v = d.element(&id).expect("vue");
        assert_eq!(v.kind, "fill");
        assert_eq!(v.fill.as_ref().map(|f| f.cells), Some(Some(true)));
        assert_eq!(
            v.fill.as_ref().map(|f| f.color.clone()),
            Some("#dc2626".into())
        );
        assert_eq!(d.fill_rings(&id).map(|r| r.len()), Some(2 * (1 + 8)));
    }

    /// OG73 (D4) : réécriture sur place : même id, même rang, anneaux remplacés, une seule étape.
    #[test]
    fn cells_rewrite_keeps_rank_and_id_one_step() {
        let mut d = Document::blank();
        let p = d.page_ids()[0].clone();
        let r = rect(&mut d, &p);
        let id = d
            .apply(cells(
                &p,
                None,
                vec![sq(0.0, 0.0), sq(80.0, 0.0)],
                Some("#dc2626"),
            ))
            .expect("cases")
            .ids[0]
            .clone();
        let v = d.version();
        let c = d
            .apply(cells(
                &p,
                Some(&id),
                vec![sq(0.0, 0.0), sq(80.0, 0.0), sq(0.0, 80.0)],
                Some("#dc2626"),
            ))
            .expect("réécrire");
        assert_eq!(c.ids, vec![id.clone()]);
        assert_ne!(d.version(), v);
        assert_eq!(d.element_ids(&p), vec![id.clone(), r.clone()]);
        assert_eq!(d.fill_rings(&id).map(|r| r.len()), Some(3 * (1 + 8)));
        let view = d.element(&id).expect("vue");
        assert_eq!(view.fill.as_ref().map(|f| (f.w, f.h)), Some((120.0, 120.0)));
        assert!(d.undo());
        assert_eq!(d.element_ids(&p), vec![id.clone(), r]);
        assert_eq!(d.fill_rings(&id).map(|r| r.len()), Some(2 * (1 + 8)));
        let view = d.element(&id).expect("vue");
        assert_eq!(view.fill.as_ref().map(|f| (f.w, f.h)), Some((120.0, 40.0)));
    }

    /// OG73 (D4, D38) : mêmes anneaux, même couleur : aucune étape ; couleur seule changée : une étape.
    #[test]
    fn cells_same_rings_same_color_is_no_step() {
        let mut d = Document::blank();
        let p = d.page_ids()[0].clone();
        let rings = vec![sq(0.0, 0.0), sq(80.0, 0.0)];
        let id = d
            .apply(cells(&p, None, rings.clone(), Some("#dc2626")))
            .expect("cases")
            .ids[0]
            .clone();
        let v = d.version();
        let c = d
            .apply(cells(&p, Some(&id), rings.clone(), Some("#dc2626")))
            .expect("même");
        assert!(c.ids.is_empty());
        assert_eq!(d.version(), v);
        let c = d
            .apply(cells(&p, Some(&id), rings, Some("#16a34a")))
            .expect("recolorer");
        assert_eq!(c.ids, vec![id.clone()]);
        let view = d.element(&id).expect("vue");
        assert_eq!(
            view.fill.as_ref().map(|f| f.color.clone()),
            Some("#16a34a".into())
        );
        assert_eq!(view.fill.as_ref().map(|f| f.cells), Some(Some(true)));
    }

    /// OG73 (D4, D12) : page, couleur, anneaux, plafond, puis id ; un refus n'écrit rien. Une zone C8 n'est jamais
    /// réécrite en cases.
    #[test]
    fn cells_refusals_follow_order() {
        use crate::fill_element::MAX_CELLS;
        let mut d = Document::blank();
        let p = d.page_ids()[0].clone();
        let r = rect(&mut d, &p);
        let zone_id = d
            .insert_fill(&p, &[sq(500.0, 500.0)], "#facc15")
            .expect("zone")
            .ids[0]
            .clone();
        let v = d.version();
        let bad = |d: &mut Document, c: Command| assert_eq!(d.apply(c), Err(CommandError::BadFill));
        assert_eq!(
            d.apply(cells("nope", None, vec![], None)),
            Err(CommandError::UnknownPage("nope".into()))
        );
        assert_eq!(
            d.apply(cells("nope", None, vec![sq(0.0, 0.0)], Some("#dc2626"))),
            Err(CommandError::UnknownPage("nope".into()))
        );
        bad(&mut d, cells(&p, None, vec![sq(0.0, 0.0)], None));
        bad(&mut d, cells(&p, None, vec![], Some("#dc2626")));
        bad(
            &mut d,
            cells(&p, None, vec![vec![0.0, 0.0, 40.0, 0.0]], Some("#dc2626")),
        );
        bad(
            &mut d,
            cells(
                &p,
                None,
                vec![vec![0.0, 0.0, 40.0, 0.0, 40.0, 40.0, 0.0]],
                Some("#dc2626"),
            ),
        );
        bad(
            &mut d,
            cells(
                &p,
                None,
                vec![vec![0.0, 0.0, f64::NAN, 0.0, 40.0, 40.0]],
                Some("#dc2626"),
            ),
        );
        bad(
            &mut d,
            cells(
                &p,
                None,
                vec![vec![0.0, 0.0, 20.0, 0.0, 40.0, 0.0]],
                Some("#dc2626"),
            ),
        );
        let too_many: Vec<Vec<f64>> = (0..=MAX_CELLS).map(|k| sq(k as f64 * 40.0, 0.0)).collect();
        bad(&mut d, cells(&p, None, too_many, Some("#dc2626")));
        bad(
            &mut d,
            cells(&p, Some("inconnu"), vec![sq(0.0, 0.0)], Some("#dc2626")),
        );
        bad(
            &mut d,
            cells(&p, Some(&r), vec![sq(0.0, 0.0)], Some("#dc2626")),
        );
        bad(
            &mut d,
            cells(&p, Some(&zone_id), vec![sq(0.0, 0.0)], Some("#dc2626")),
        );
        assert_eq!(d.version(), v);
        assert_eq!(d.element_ids(&p), vec![r, zone_id]);
        let max: Vec<Vec<f64>> = (0..MAX_CELLS).map(|k| sq(k as f64 * 40.0, 0.0)).collect();
        assert!(d.apply(cells(&p, None, max, Some("#dc2626"))).is_ok());
    }

    /// OG73 (D5, effet de bord 8) : une zone C8 garde sa vue d'avant, sans `cells` (ni en JSON) ; un ensemble porte
    /// `"cells":true`.
    #[test]
    fn cells_zone_fill_view_has_no_cells() {
        let mut d = Document::blank();
        let p = d.page_ids()[0].clone();
        let zone_id = d
            .insert_fill(&p, &[sq(500.0, 500.0)], "#facc15")
            .expect("zone")
            .ids[0]
            .clone();
        let zone_view = d.element(&zone_id).expect("vue").fill.expect("fill");
        assert_eq!(zone_view.cells, None);
        let json = serde_json::to_string(&zone_view).expect("json");
        assert!(!json.contains("cells"), "{json}");
        let id = d
            .apply(cells(&p, None, vec![sq(0.0, 0.0)], Some("#dc2626")))
            .expect("cases")
            .ids[0]
            .clone();
        let view = d.element(&id).expect("vue").fill.expect("fill");
        let json = serde_json::to_string(&view).expect("json");
        assert!(json.contains("\"cells\":true"), "{json}");
    }

    /// Q10 : cœur construit sans `zone` (pour `formats`, qui n'envoie jamais de commande) : `Zone` = `Background`.
    #[cfg(not(feature = "zone"))]
    #[test]
    fn zone_without_feature_is_background() {
        let mut d = Document::blank();
        let p = d.page_ids()[0].clone();
        let id = d
            .insert_fill(
                &p,
                &[vec![100.0, 100.0, 500.0, 100.0, 500.0, 500.0, 100.0, 500.0]],
                "#facc15",
            )
            .expect("fill")
            .ids[0]
            .clone();
        let c = d
            .apply(zone(&p, 300.0, 300.0, 2.0, Some("#1d4ed8")))
            .expect("zone");
        assert!(c.ids.is_empty());
        assert_eq!(background(&d, &p), "#1d4ed8");
        assert_eq!(d.element_ids(&p), vec![id]);
    }
}
