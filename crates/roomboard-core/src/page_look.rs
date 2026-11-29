//! Aspect complet d'une page (personnalisation-1b, Q1 à Q4, Q35, DA1) : couleur, grille et fond image de N pages en une
//! transaction `"local"`, donc une seule étape d'annulation ; seules les pages qui changent sont écrites et rendues
//! (D38). Une page à fond `pdf-page` garde son fond : elle ne reçoit que la couleur et la grille (Q35).
use std::collections::BTreeSet;

use yrs::{In, Map, MapRef, ReadTxn};

use crate::commands::{check_backdrop, BackdropInput, BackdropWrite, Change, CommandError};
use crate::document::Document;
use crate::element::{
    backdrop_view, finite_positive, out_f64, out_string, read_backdrop, DEFAULT_BACKGROUND,
    INFINITE_MODE, PAGE_WIDTH, PDF_PAGE_KIND,
};
use crate::grid::{self, GridInput, GridLevelView};
use crate::rich_text::valid_color;

/// Ce qu'une page reçoit ; une page sans rien à écrire n'a pas de plan.
struct PagePlan {
    id: String,
    map: MapRef,
    color: bool,
    grid: bool,
    /// Fond à écrire (`Meta` : même fond, métadonnée d'asset seule) ; `None` : rien (page PDF ou inchangé).
    backdrop: Option<BackdropWrite>,
}

impl Document {
    /// Refus, sans transaction, dans cet ordre : couleur (`BadFill`), fond (`BadAsset`, `BadImage`), grille (`BadGrid`),
    /// pages (liste vide, doublon ou page absente : `UnknownPage`). Puis une transaction `"local"` pour toutes les pages
    /// qui changent ; aucune si rien ne change (D38). Le genre du fond est lu page par page : une page `pdf-page` garde
    /// son fond (Q35).
    pub(crate) fn cmd_apply_background(
        &mut self,
        pages: &[String],
        color: &str,
        backdrop: Option<&BackdropInput>,
        grid: Option<&GridInput>,
    ) -> Result<Change, CommandError> {
        if !valid_color(color) {
            return Err(CommandError::BadFill);
        }
        if let Some(b) = backdrop {
            check_backdrop(b)?;
        }
        if let Some(g) = grid {
            grid::validate(g)?;
        }
        if pages.is_empty() {
            return Err(CommandError::UnknownPage(String::new()));
        }
        let mut plans: Vec<PagePlan> = Vec::with_capacity(pages.len());
        {
            let txn = self.read();
            let mut seen = BTreeSet::new();
            for id in pages {
                if !seen.insert(id.as_str()) {
                    return Err(CommandError::UnknownPage(id.clone()));
                }
                let (_, map) = self
                    .find_page(&txn, id)
                    .ok_or_else(|| CommandError::UnknownPage(id.clone()))?;
                let current_color = out_string(map.get(&txn, "background"));
                let color_same = current_color.as_deref().unwrap_or(DEFAULT_BACKGROUND) == color;
                let grid_same = grid::read(&txn, &map).as_ref() == grid;
                let current = read_backdrop(&txn, &map);
                let pdf = current
                    .as_ref()
                    .is_some_and(|r| r.kind.as_deref() == Some(PDF_PAGE_KIND));
                let backdrop_plan = if pdf {
                    None
                } else {
                    self.backdrop_plan(&txn, backdrop, current.as_ref())
                };
                if color_same && grid_same && backdrop_plan.is_none() {
                    continue;
                }
                plans.push(PagePlan {
                    id: id.clone(),
                    map,
                    color: !color_same,
                    grid: !grid_same,
                    backdrop: backdrop_plan,
                });
            }
        }
        if plans.is_empty() {
            return Ok(self.unchanged());
        }
        {
            let mut txn = self.transact_local();
            for p in &plans {
                if p.color {
                    p.map.insert(&mut txn, "background", In::from(color));
                }
                if p.grid {
                    grid::write(&mut txn, &p.map, grid);
                }
                if let Some(write) = p.backdrop {
                    self.write_backdrop(&mut txn, &p.map, backdrop, write);
                }
            }
        }
        Ok(self.done(Change {
            pages: plans.into_iter().map(|p| p.id).collect(),
            ..Default::default()
        }))
    }
}

const PT_PER_MM: f64 = 72.0 / 25.4;
/// Largeur d'une page exportée sans page PDF d'origine : 842 pt, 297 mm (`EXPORT_PAGE_MM`, `grid-edit.ts`).
const EXPORT_PAGE_MM: f64 = 297.0;
/// Une page neuve est blanche, de 1920 de large (`insert_page`).
const NEW_PAGE_PER_MM: f64 = PAGE_WIDTH / EXPORT_PAGE_MM;

/// OH62 : unités de page par millimètre, comme `gridScaleOf` (`grid-edit.ts`) : une page à fond PDF suit sa page PDF
/// (largeur de la page pour la largeur de la page PDF, gardée à l'export) ; toute autre page, l'export (largeur du
/// cadre pour 297 mm ; Infini, ou largeur illisible : 1920). Une page neuve est blanche, de 1920 de large.
fn per_mm<T: ReadTxn>(txn: &T, page: &MapRef) -> f64 {
    let width = out_f64(page.get(txn, "width")).filter(|w| finite_positive(*w));
    let pdf = width
        .and_then(|width| read_backdrop(txn, page).and_then(|r| backdrop_view(r, width)))
        .filter(|b| b.kind == PDF_PAGE_KIND);
    if let Some((w, rect)) = pdf.and_then(|b| b.w.zip(b.rect)) {
        return (rect.x1 - rect.x0) / (w / PT_PER_MM);
    }
    let infinite = out_string(page.get(txn, "mode")).as_deref() == Some(INFINITE_MODE);
    width
        .filter(|_| !infinite)
        .map_or(NEW_PAGE_PER_MM, |w| w / EXPORT_PAGE_MM)
}

/// Même grille, aux arrondis près des pas et origines convertis (1e-9 relatif) : un aller-retour d'une échelle à
/// l'autre n'est pas exact en flottant, et ne doit pas réécrire une page (D38).
fn same_grid(a: Option<&GridInput>, b: Option<&GridInput>) -> bool {
    let close = |x: f64, y: f64| x == y || (x - y).abs() <= 1e-9 * x.abs().max(y.abs());
    let same_level = |l: &GridLevelView, m: &GridLevelView| {
        close(l.spacing_x, m.spacing_x)
            && close(l.spacing_y, m.spacing_y)
            && close(l.origin_x, m.origin_x)
            && close(l.origin_y, m.origin_y)
            && (&l.kind, &l.color, &l.line, l.line_width, l.snap, l.visible)
                == (&m.kind, &m.color, &m.line, m.line_width, m.snap, m.visible)
    };
    match (a, b) {
        (Some(a), Some(b)) => {
            (a.visible, a.snap, a.above, a.levels.len())
                == (b.visible, b.snap, b.above, b.levels.len())
                && a.levels
                    .iter()
                    .zip(&b.levels)
                    .all(|(l, m)| same_level(l, m))
        }
        (a, b) => a.is_none() && b.is_none(),
    }
}

/// Grille `g` (échelle `from`) à l'échelle `to` : pas et origines multipliés ; même échelle : telle quelle.
fn scaled(g: Option<&GridInput>, from: f64, to: f64) -> Option<GridInput> {
    let mut g = g?.clone();
    if from != to {
        let r = to / from;
        for l in &mut g.levels {
            l.spacing_x *= r;
            l.spacing_y *= r;
            l.origin_x *= r;
            l.origin_y *= r;
        }
    }
    Some(g)
}

impl Document {
    /// OG72 (G10) : refus sans transaction, grille (`BadGrid`) puis pages (liste vide, doublon, page absente :
    /// `UnknownPage`), puis `from` (`UnknownPage`) ; puis une transaction `"local"` pour les pages dont la grille change
    /// et, si `new_pages`, pour `meta.grid` (grille des pages neuves) ; aucune si rien ne change (D38). Couleur et fond
    /// ne sont jamais écrits. OH62 : chaque page reçoit la grille convertie de l'échelle de `from` à la sienne ;
    /// `meta.grid` est à l'échelle d'une page neuve.
    pub(crate) fn cmd_apply_grid(
        &mut self,
        pages: &[String],
        grid: Option<&GridInput>,
        new_pages: bool,
        from: &str,
    ) -> Result<Change, CommandError> {
        if let Some(g) = grid {
            grid::validate(g)?;
        }
        if pages.is_empty() {
            return Err(CommandError::UnknownPage(String::new()));
        }
        let meta = self.meta_ref().clone();
        let (writes, meta_grid) = {
            let txn = self.read();
            let mut seen = BTreeSet::new();
            let mut maps: Vec<(String, MapRef)> = Vec::new();
            for id in pages {
                if !seen.insert(id.as_str()) {
                    return Err(CommandError::UnknownPage(id.clone()));
                }
                let (_, map) = self
                    .find_page(&txn, id)
                    .ok_or_else(|| CommandError::UnknownPage(id.clone()))?;
                maps.push((id.clone(), map));
            }
            let (_, source) = self
                .find_page(&txn, from)
                .ok_or_else(|| CommandError::UnknownPage(from.to_string()))?;
            let base = per_mm(&txn, &source);
            let writes: Vec<(String, MapRef, Option<GridInput>)> = maps
                .into_iter()
                .filter_map(|(id, map)| {
                    let g = scaled(grid, base, per_mm(&txn, &map));
                    (!same_grid(grid::read(&txn, &map).as_ref(), g.as_ref()))
                        .then_some((id, map, g))
                })
                .collect();
            let meta_grid = scaled(grid, base, NEW_PAGE_PER_MM);
            let meta_grid = (new_pages
                && !same_grid(grid::read(&txn, &meta).as_ref(), meta_grid.as_ref()))
            .then_some(meta_grid);
            (writes, meta_grid)
        };
        if writes.is_empty() && meta_grid.is_none() {
            return Ok(self.unchanged());
        }
        {
            let mut txn = self.transact_local();
            for (_, map, g) in &writes {
                grid::write(&mut txn, map, g.as_ref());
            }
            if let Some(g) = &meta_grid {
                grid::write(&mut txn, &meta, g.as_ref());
            }
        }
        Ok(self.done(Change {
            pages: writes.into_iter().map(|(id, _, _)| id).collect(),
            ..Default::default()
        }))
    }
}

#[cfg(test)]
mod tests {
    use crate::asset::AssetRef;
    use crate::commands::tests::writes;
    use crate::commands::{BackdropInput, Command, CommandError};
    use crate::document::Document;
    use crate::grid::{GridInput, GridLevelView};

    const ABC: &str = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";
    const PDF: &str = "cdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcd";

    fn png() -> AssetRef {
        AssetRef {
            id: ABC.into(),
            name: "fond.png".into(),
            mime: "image/png".into(),
            size: 3.0,
        }
    }

    fn pdf() -> AssetRef {
        AssetRef {
            id: PDF.into(),
            name: "cours.pdf".into(),
            mime: "application/pdf".into(),
            size: 1234.0,
        }
    }

    fn image() -> Option<BackdropInput> {
        Some(BackdropInput {
            asset: png(),
            w: 3840.0,
            h: 2160.0,
            fit: "width".into(),
        })
    }

    fn seyes() -> GridInput {
        GridInput {
            visible: true,
            snap: false,
            above: false,
            levels: vec![GridLevelView {
                kind: "seyes".into(),
                spacing_x: 30.24,
                spacing_y: 30.24,
                origin_x: 0.0,
                origin_y: 0.0,
                color: "#8f9ad6".into(),
                line: "solid".into(),
                line_width: 1.0,
                snap: true,
                visible: true,
            }],
        }
    }

    fn look(
        pages: &[String],
        color: &str,
        b: Option<BackdropInput>,
        g: Option<GridInput>,
    ) -> Command {
        Command::ApplyBackground {
            pages: pages.to_vec(),
            color: color.into(),
            backdrop: b,
            grid: g,
        }
    }

    fn three() -> (Document, Vec<String>) {
        let mut d = Document::blank();
        d.add_page();
        d.add_page();
        let p = d.page_ids();
        (d, p)
    }

    /// S2, DA1 : trois pages, une transaction, une étape ; un seul asset cité ; annuler rend les trois pages blanches.
    /// Discrimine le patron écarté : `SetBackdrop`, `SetGrid` et `Fill` enchaînés page par page feraient 9 étapes
    /// (`history.rs`, `capture_timeout_millis: 0`), et une seule annulation laisserait 8 écritures en place.
    #[test]
    fn apply_background_three_pages_is_one_step() {
        let (mut d, pages) = three();
        let c = d
            .apply(look(&pages, "#fbf7ec", image(), Some(seyes())))
            .expect("fond");
        assert_eq!(c.pages, pages);
        for p in &pages {
            let v = d.page(p).expect("page");
            assert_eq!(v.background, "#fbf7ec");
            assert_eq!(v.grid, Some(seyes()));
            let b = v.backdrop.expect("fond");
            assert_eq!((b.asset.as_str(), b.kind.as_str()), (ABC, "image"));
        }
        assert_eq!(d.cited_assets(), vec![png()]);
        assert!(d.undo());
        for p in &pages {
            let v = d.page(p).expect("page");
            assert_eq!(
                (
                    v.background.as_str(),
                    v.grid.is_none(),
                    v.backdrop.is_none()
                ),
                ("#ffffff", true, true)
            );
        }
        assert_eq!(
            d.page_ids(),
            pages,
            "les pages ajoutées restent : leurs étapes sont à part"
        );
    }

    /// D38 : même aspect, aucune transaction ; seules les pages qui changent sont écrites et rendues.
    #[test]
    fn apply_background_same_value_is_no_step() {
        let (mut d, pages) = three();
        let first = vec![pages[0].clone()];
        d.apply(look(&first, "#2f3e46", None, None))
            .expect("ardoise");
        let w = writes(&d);
        let v = d.version();
        let c = d.apply(look(&first, "#2f3e46", None, None)).expect("même");
        assert_eq!((c.version, c.pages.len(), w.since()), (v, 0, 0));
        let c = d
            .apply(look(&pages, "#2f3e46", None, None))
            .expect("toutes");
        assert_eq!(c.pages, pages[1..].to_vec());
    }

    /// Q35 : page PDF : fond gardé, couleur et grille écrites, une étape ; annuler rend la page telle quelle.
    #[test]
    fn apply_background_keeps_pdf_page_backdrop() {
        let mut d =
            Document::from_pdf_pages(&pdf(), &[(612.0, 792.0), (792.0, 612.0)], None).expect("pdf");
        let pages = d.page_ids();
        let c = d
            .apply(look(&pages, "#fbf7ec", image(), Some(seyes())))
            .expect("fond");
        assert_eq!(c.pages, pages);
        for p in &pages {
            let v = d.page(p).expect("page");
            assert_eq!(v.background, "#fbf7ec");
            assert_eq!(v.grid, Some(seyes()));
            let b = v.backdrop.expect("fond pdf");
            assert_eq!((b.asset.as_str(), b.kind.as_str()), (PDF, "pdf-page"));
        }
        assert!(d.undo());
        assert!(!d.can_undo(), "une seule étape");
        for p in &pages {
            let v = d.page(p).expect("page");
            assert_eq!((v.background.as_str(), v.grid.is_none()), ("#ffffff", true));
            assert_eq!(v.backdrop.expect("fond pdf").kind, "pdf-page");
        }
    }

    /// Q35, page par page : dans un même document, la page PDF garde son fond et la page simple reçoit l'image, en une
    /// étape. Discrimine une lecture du genre de fond faite une fois pour toutes plutôt que pour chaque page.
    #[test]
    fn apply_background_mixed_pdf_and_plain_pages() {
        let mut d = Document::from_pdf_pages(&pdf(), &[(612.0, 792.0)], None).expect("pdf");
        let plain = d.add_page();
        let pages = d.page_ids();
        assert_eq!(pages.len(), 2);
        let steps_before = {
            let mut n = 0;
            while d.can_undo() && d.undo() {
                n += 1;
            }
            for _ in 0..n {
                assert!(d.redo());
            }
            n
        };
        let c = d
            .apply(look(&pages, "#fbf7ec", image(), Some(seyes())))
            .expect("fond");
        assert_eq!(c.pages, pages);
        for p in &pages {
            let v = d.page(p).expect("page");
            assert_eq!(
                (v.background.as_str(), v.grid.clone()),
                ("#fbf7ec", Some(seyes()))
            );
            let b = v.backdrop.expect("fond");
            let want = if *p == plain {
                (ABC, "image")
            } else {
                (PDF, "pdf-page")
            };
            assert_eq!((b.asset.as_str(), b.kind.as_str()), want);
        }
        assert!(d.undo());
        let mut left = 0;
        while d.can_undo() && d.undo() {
            left += 1;
        }
        assert_eq!(left, steps_before, "ApplyBackground ne fait qu'une étape");
    }

    /// Q4 : refus avant toute transaction, dans l'ordre couleur, fond, grille, pages.
    #[test]
    fn apply_background_refusals_write_nothing() {
        let (mut d, pages) = three();
        let p = pages[0].clone();
        let w = writes(&d);
        let one = vec![p.clone()];
        let bad_asset = Some(BackdropInput {
            asset: AssetRef {
                mime: String::new(),
                ..png()
            },
            w: 1.0,
            h: 1.0,
            fit: "width".into(),
        });
        let bad_fit = Some(BackdropInput {
            fit: "contain".into(),
            ..image().expect("fond")
        });
        let mut bad_grid = seyes();
        bad_grid.levels[0].spacing_x = 0.0;
        assert!(matches!(
            d.apply(look(&one, "", None, None)),
            Err(CommandError::BadFill)
        ));
        assert!(matches!(
            d.apply(look(&one, "", bad_asset.clone(), None)),
            Err(CommandError::BadFill)
        ));
        assert!(matches!(
            d.apply(look(&one, "#ffffff", bad_asset, Some(bad_grid.clone()))),
            Err(CommandError::BadAsset)
        ));
        assert!(matches!(
            d.apply(look(&one, "#ffffff", bad_fit, None)),
            Err(CommandError::BadImage)
        ));
        assert!(matches!(
            d.apply(look(&[], "#ffffff", None, Some(bad_grid.clone()))),
            Err(CommandError::BadGrid)
        ));
        assert!(matches!(
            d.apply(look(&one, "#ffffff", None, Some(bad_grid))),
            Err(CommandError::BadGrid)
        ));
        assert!(matches!(
            d.apply(look(&[], "#ffffff", None, None)),
            Err(CommandError::UnknownPage(id)) if id.is_empty()
        ));
        assert!(matches!(
            d.apply(look(&[p.clone(), p.clone()], "#ffffff", None, None)),
            Err(CommandError::UnknownPage(id)) if id == p
        ));
        assert!(matches!(
            d.apply(look(&["nulle-part".into()], "#ffffff", None, None)),
            Err(CommandError::UnknownPage(id)) if id == "nulle-part"
        ));
        assert_eq!(w.since(), 0);
    }

    /// Q1 : « Blanc (aucun fond) » remet blanc, sans grille ni image, en une étape.
    #[test]
    fn apply_background_white_clears_grid_and_image() {
        let (mut d, pages) = three();
        let one = vec![pages[0].clone()];
        d.apply(look(&one, "#fbf7ec", image(), Some(seyes())))
            .expect("fond");
        let c = d.apply(look(&one, "#ffffff", None, None)).expect("blanc");
        assert_eq!(c.pages, one);
        let v = d.page(&one[0]).expect("page");
        assert_eq!(
            (
                v.background.as_str(),
                v.grid.is_none(),
                v.backdrop.is_none()
            ),
            ("#ffffff", true, true)
        );
        assert!(d.undo());
        let v = d.page(&one[0]).expect("page");
        assert_eq!(
            (v.background.as_str(), v.grid, v.backdrop.is_some()),
            ("#fbf7ec", Some(seyes()), true)
        );
    }

    #[test]
    fn apply_background_undo_then_redo() {
        let (mut d, pages) = three();
        d.apply(look(&pages, "#2f3e46", None, Some(seyes())))
            .expect("fond");
        assert!(d.undo());
        assert!(d.redo());
        for p in &pages {
            let v = d.page(p).expect("page");
            assert_eq!(
                (v.background.as_str(), v.grid.clone()),
                ("#2f3e46", Some(seyes()))
            );
        }
    }

    /// S4, G4 : trente rechargements gardent les octets et la vue (fond, grille, couleur, métadonnée d'asset). La couleur
    /// remplace la valeur `background` déjà écrite : l'historique du document d'origine garde l'ancienne (comme
    /// `Fill { Background }`), donc les octets se comparent au premier rechargement, et la vue à l'original.
    #[test]
    fn apply_background_reload_keeps_bytes() {
        use crate::format::{load, save, SaveMeta};
        let meta = SaveMeta {
            app_version: "0.1.0".into(),
            now: "2026-11-27T00:00:00Z".into(),
            created: None,
        };
        let (mut d, pages) = three();
        d.apply(look(&pages, "#fbf7ec", image(), Some(seyes())))
            .expect("fond");
        let reloaded = load(&save(&d, &meta).expect("save")).expect("load");
        let file = save(&reloaded, &meta).expect("save du rechargé");
        let ybin = reloaded.encode_v1();
        for i in 0..30 {
            let r = load(&file).expect("load");
            for p in &pages {
                assert_eq!(r.page(p), d.page(p), "vue au rechargement {i}");
            }
            assert_eq!(r.cited_assets(), d.cited_assets());
            assert!(r.encode_v1() == ybin, "ybin différent au rechargement {i}");
            assert!(
                save(&r, &meta).expect("resave") == file,
                "fichier différent au rechargement {i}"
            );
        }
    }

    /// Même fond, métadonnée d'asset absente : `ApplyBackground` l'écrit en une étape annulable (comme `SetBackdrop`).
    #[test]
    fn apply_background_same_backdrop_writes_missing_asset_meta() {
        let mut d = Document::blank();
        let p = d.page_ids();
        d.apply(look(&p, "#ffffff", image(), None)).expect("fond");
        // Retire `assets/<id>` dans un Doc brut, puis recharge : fond sans métadonnée, historique neuf.
        use yrs::updates::decoder::Decode;
        use yrs::{Map, Transact, Update};
        let raw = yrs::Doc::new();
        raw.transact_mut()
            .apply_update(Update::decode_v1(&d.encode_v1()).expect("décodage"))
            .expect("mise à jour");
        let assets = raw.get_or_insert_map("assets");
        assets.remove(&mut raw.transact_mut(), ABC);
        let bytes =
            yrs::ReadTxn::encode_state_as_update_v1(&raw.transact(), &yrs::StateVector::default());
        let mut d = Document::from_update_v1(&bytes).expect("rechargé");
        let p = d.page_ids();
        assert_eq!(
            d.asset(ABC).map(|a| a.mime),
            Some("application/octet-stream".into())
        );
        assert!(!d.can_undo());
        d.apply(look(&p, "#ffffff", image(), None))
            .expect("même fond");
        assert_eq!(d.asset(ABC).map(|a| a.mime), Some(png().mime));
        assert!(d.undo());
        assert_eq!(
            d.asset(ABC).map(|a| a.mime),
            Some("application/octet-stream".into())
        );
        assert!(!d.can_undo(), "métadonnée seule : une seule étape");
    }

    /// OG72 (G10) : `ApplyGrid` pose la grille sur N pages en une étape, sans toucher la couleur ni le fond de chacune.
    #[test]
    fn apply_grid_keeps_each_page_look_in_one_step() {
        let (mut d, pages) = three();
        d.apply(look(&pages[..1], "#2f3e46", image(), None))
            .expect("ardoise");
        let c = d
            .apply(Command::ApplyGrid {
                pages: pages.clone(),
                grid: Some(seyes()),
                new_pages: false,
                from: pages[0].clone(),
            })
            .expect("grille");
        assert_eq!(c.pages, pages);
        let v0 = d.page(&pages[0]).expect("page");
        assert_eq!(v0.background, "#2f3e46");
        assert!(v0.backdrop.is_some(), "le fond image reste");
        for p in &pages {
            assert_eq!(d.page(p).expect("page").grid, Some(seyes()));
        }
        assert!(d.undo());
        for p in &pages {
            assert!(d.page(p).expect("page").grid.is_none());
        }
        assert_eq!(d.page(&pages[0]).expect("page").background, "#2f3e46");
    }

    /// Carreaux de `step` unités, origine (`step` / 2, 0), aimantés.
    fn squares(step: f64) -> GridInput {
        let mut g = seyes();
        g.levels[0].kind = "squares".into();
        g.levels[0].spacing_x = step;
        g.levels[0].spacing_y = step;
        g.levels[0].origin_x = step / 2.0;
        g
    }

    fn assert_step(d: &Document, page: &str, step: f64) {
        let l = d.page(page).expect("page").grid.expect("grille").levels[0].clone();
        for (got, want) in [
            (l.spacing_x, step),
            (l.spacing_y, step),
            (l.origin_x, step / 2.0),
        ] {
            assert!(
                (got - want).abs() <= 1e-9 * want,
                "{page} : {got} au lieu de {want}"
            );
        }
    }

    /// OH62 : la grille est donnée à l'échelle de la page `from` et convertie pour chaque page cible ; 8 mm restent
    /// 8 mm sur la fiche A4 (1920 unités pour 210 mm) et sur les pages blanches (1920 unités pour 297 mm, l'export),
    /// pages neuves comprises ; une seule étape.
    #[test]
    fn apply_grid_converts_step_to_each_page_scale() {
        let mut d = Document::from_pdf_pages(&pdf(), &[(595.28, 841.89)], None).expect("pdf");
        let a4 = d.page_ids()[0].clone();
        d.add_page();
        d.add_page();
        let pages = d.page_ids();
        let a4_mm = 1920.0 / (595.28 * 25.4 / 72.0);
        let blank_mm = 1920.0 / 297.0;
        d.apply(Command::ApplyGrid {
            pages: pages.clone(),
            grid: Some(squares(8.0 * a4_mm)),
            new_pages: true,
            from: a4.clone(),
        })
        .expect("grille");
        assert_eq!(
            d.page(&a4).expect("a4").grid,
            Some(squares(8.0 * a4_mm)),
            "page de départ telle quelle"
        );
        for p in &pages[1..] {
            assert_step(&d, p, 8.0 * blank_mm);
        }
        let n = d.apply(Command::add_page(None)).expect("page").pages[0].clone();
        assert_step(&d, &n, 8.0 * blank_mm);
        assert!(d.undo(), "annuler la page neuve");
        assert!(d.undo(), "annuler la grille, une étape");
        for p in &pages {
            assert!(d.page(p).expect("page").grid.is_none());
        }
        // Dans l'autre sens : 8 mm d'une page blanche donnent 8 mm sur la fiche A4.
        d.apply(Command::ApplyGrid {
            pages: pages.clone(),
            grid: Some(squares(8.0 * blank_mm)),
            new_pages: false,
            from: pages[1].clone(),
        })
        .expect("grille");
        assert_step(&d, &a4, 8.0 * a4_mm);
        assert_eq!(
            d.page(&pages[2]).expect("blanche").grid,
            Some(squares(8.0 * blank_mm))
        );
        // Relecture : réappliquer depuis une page blanche la grille qu'elle a reçue (5 mm, aller-retour inexact en
        // flottant) ne réécrit pas la fiche A4 : aucune étape.
        d.apply(Command::ApplyGrid {
            pages: pages.clone(),
            grid: Some(squares(5.0 * a4_mm)),
            new_pages: true,
            from: a4.clone(),
        })
        .expect("5 mm");
        let back = d.page(&pages[1]).expect("blanche").grid;
        let w = writes(&d);
        let c = d
            .apply(Command::ApplyGrid {
                pages: pages.clone(),
                grid: back,
                new_pages: true,
                from: pages[1].clone(),
            })
            .expect("même grille");
        assert!(c.pages.is_empty(), "aucune page réécrite : {:?}", c.pages);
        assert_eq!(w.since(), 0);
        // Fiche PDF Letter (612 pt, 215,9 mm) : convertie à sa largeur PDF, gardée à l'export.
        let mut l = Document::from_pdf_pages(&pdf(), &[(595.28, 841.89), (612.0, 792.0)], None)
            .expect("pdf");
        let lp = l.page_ids();
        l.apply(Command::ApplyGrid {
            pages: lp.clone(),
            grid: Some(squares(8.0 * a4_mm)),
            new_pages: false,
            from: lp[0].clone(),
        })
        .expect("grille");
        assert_step(&l, &lp[1], 8.0 * 1920.0 / (612.0 * 25.4 / 72.0));
        let bad = d.apply(Command::ApplyGrid {
            pages: pages.clone(),
            grid: None,
            new_pages: false,
            from: "absente".into(),
        });
        assert_eq!(bad, Err(CommandError::UnknownPage("absente".into())));
    }

    /// OG72 (G10, D38) : même grille partout, aucune étape ; pages inconnues ou liste vide refusées.
    #[test]
    fn apply_grid_same_value_is_no_step_and_refuses_unknown() {
        let (mut d, pages) = three();
        let g = || Command::ApplyGrid {
            pages: pages.clone(),
            grid: Some(seyes()),
            new_pages: false,
            from: pages[0].clone(),
        };
        d.apply(g()).expect("grille");
        let w = writes(&d);
        let c = d.apply(g()).expect("même grille");
        assert!(c.pages.is_empty());
        assert_eq!(w.since(), 0);
        let bad = d.apply(Command::ApplyGrid {
            pages: vec!["absente".into()],
            grid: None,
            new_pages: false,
            from: pages[0].clone(),
        });
        assert!(matches!(bad, Err(CommandError::UnknownPage(_))));
        let mut broken = seyes();
        broken.levels[0].spacing_x = 0.0;
        let bad = d.apply(Command::ApplyGrid {
            pages: pages.clone(),
            grid: Some(broken),
            new_pages: true,
            from: pages[0].clone(),
        });
        assert_eq!(bad, Err(CommandError::BadGrid));
    }

    /// OG72 (G10) : « les nouvelles » : la grille va à la page et à chaque page ajoutée ensuite par `AddPage` ; une
    /// seule étape ; retirer la grille avec `new_pages` rend des pages neuves sans grille.
    #[test]
    fn apply_grid_new_pages_reaches_added_pages() {
        let mut d = Document::blank();
        let p = d.page_ids()[0].clone();
        d.apply(Command::ApplyGrid {
            pages: vec![p.clone()],
            grid: Some(seyes()),
            new_pages: true,
            from: p.clone(),
        })
        .expect("grille");
        let n = d
            .apply(Command::add_page(Some(p.clone())))
            .expect("page")
            .pages[0]
            .clone();
        assert_eq!(d.page(&n).expect("neuve").grid, Some(seyes()));
        assert!(d.undo(), "annuler la page neuve");
        assert!(d.undo(), "annuler la grille, une étape");
        assert!(d.page(&p).expect("page").grid.is_none());
        let n = d
            .apply(Command::add_page(Some(p.clone())))
            .expect("page")
            .pages[0]
            .clone();
        assert!(
            d.page(&n).expect("neuve").grid.is_none(),
            "grille des pages neuves annulée aussi"
        );
        d.apply(Command::ApplyGrid {
            pages: vec![p.clone()],
            grid: Some(seyes()),
            new_pages: true,
            from: p.clone(),
        })
        .expect("grille");
        d.apply(Command::ApplyGrid {
            pages: vec![p.clone()],
            grid: None,
            new_pages: true,
            from: p.clone(),
        })
        .expect("retrait");
        let n = d.apply(Command::add_page(Some(p))).expect("page").pages[0].clone();
        assert!(d.page(&n).expect("neuve").grid.is_none());
    }
}
