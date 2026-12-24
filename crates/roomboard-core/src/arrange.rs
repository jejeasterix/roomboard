//! OG23 (DA-2) : aligner, répartir, retourner, tourner. Répartir adapte `distributeElements` d'Excalidraw
//! (packages/element/src/distribute.ts), Copyright (c) 2020 Excalidraw, licence MIT ; le retournement suit `actionFlip.ts`
//! (le texte n'est pas inversé : seule sa place suit).
use std::collections::BTreeSet;

use yrs::{Array, Map, MapRef, Out};

use crate::commands::{read_shape, valid_matrix, Change, CommandError};
use crate::document::Document;
use crate::element::{
    compose, out_string, out_transform, read_cell_link, read_group, transform_to_any, Transform,
};
use crate::media::MEDIA_KIND;
use crate::model3d::MODEL3D_KIND;
use crate::query::Bounds;
use crate::table::TABLE_KIND;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ArrangeHow {
    AlignLeft,
    AlignCenter,
    AlignRight,
    AlignTop,
    AlignMiddle,
    AlignBottom,
    DistributeH,
    DistributeV,
    FlipH,
    FlipV,
    RotateCw,
    RotateCcw,
}

const NAMES: [(&str, ArrangeHow); 12] = [
    ("align-left", ArrangeHow::AlignLeft),
    ("align-center", ArrangeHow::AlignCenter),
    ("align-right", ArrangeHow::AlignRight),
    ("align-top", ArrangeHow::AlignTop),
    ("align-middle", ArrangeHow::AlignMiddle),
    ("align-bottom", ArrangeHow::AlignBottom),
    ("distribute-h", ArrangeHow::DistributeH),
    ("distribute-v", ArrangeHow::DistributeV),
    ("flip-h", ArrangeHow::FlipH),
    ("flip-v", ArrangeHow::FlipV),
    ("rotate-cw", ArrangeHow::RotateCw),
    ("rotate-ccw", ArrangeHow::RotateCcw),
];

impl ArrangeHow {
    pub fn parse(s: &str) -> Option<Self> {
        NAMES.iter().find(|(n, _)| *n == s).map(|(_, h)| *h)
    }

    pub fn name(self) -> &'static str {
        NAMES
            .iter()
            .find(|(_, h)| *h == self)
            .map_or("", |(n, _)| n)
    }
}

/// `Matrix` : trait, forme, image (la matrice entière) ; `Place` : texte, tableau, média, objet 3D (translation seule, H5).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Reach {
    Matrix,
    Place,
}

#[derive(Debug, Clone, PartialEq)]
pub(crate) struct Member {
    pub id: String,
    pub reach: Reach,
    pub bounds: Bounds,
}

#[derive(Debug, Clone, PartialEq)]
pub(crate) struct Unit {
    pub members: Vec<Member>,
}

fn box_of(u: &Unit) -> Option<Bounds> {
    u.members.iter().fold(None, |acc, m| {
        Some(acc.map_or(m.bounds, |a| a.union(m.bounds)))
    })
}

const fn shift(dx: f64, dy: f64) -> Transform {
    [1.0, 0.0, 0.0, 1.0, dx, dy]
}

/// Translation d'une unité entière (tous ses membres du même pas) ; pas nul omis.
fn push_unit(u: &Unit, dx: f64, dy: f64, out: &mut Vec<(String, Transform)>) {
    if dx != 0.0 || dy != 0.0 {
        for m in &u.members {
            out.push((m.id.clone(), shift(dx, dy)));
        }
    }
}

/// Matrice à composer à gauche de la transformation de chaque élément ; identité omise. Vide : rien ne bouge (D38).
pub(crate) fn plan(units: &[Unit], how: ArrangeHow) -> Planned {
    let boxes: Vec<Bounds> = units.iter().filter_map(box_of).collect();
    if boxes.len() != units.len() || boxes.is_empty() {
        return (Vec::new(), None);
    }
    let sel = boxes.iter().skip(1).fold(boxes[0], |a, b| a.union(*b));
    let (cx, cy) = ((sel.x0 + sel.x1) / 2.0, (sel.y0 + sel.y1) / 2.0);
    let mut out: Vec<(String, Transform)> = Vec::new();
    use ArrangeHow::*;
    match how {
        AlignLeft | AlignCenter | AlignRight | AlignTop | AlignMiddle | AlignBottom => {
            if units.len() < 2 {
                return (Vec::new(), None);
            }
            for (u, b) in units.iter().zip(&boxes) {
                let (dx, dy) = match how {
                    AlignLeft => (sel.x0 - b.x0, 0.0),
                    AlignCenter => (cx - (b.x0 + b.x1) / 2.0, 0.0),
                    AlignRight => (sel.x1 - b.x1, 0.0),
                    AlignTop => (0.0, sel.y0 - b.y0),
                    AlignMiddle => (0.0, cy - (b.y0 + b.y1) / 2.0),
                    _ => (0.0, sel.y1 - b.y1),
                };
                push_unit(u, dx, dy, &mut out);
            }
        }
        DistributeH | DistributeV => {
            if units.len() < 3 {
                return (Vec::new(), None);
            }
            let h = how == DistributeH;
            let start = |b: &Bounds| if h { b.x0 } else { b.y0 };
            let end = |b: &Bounds| if h { b.x1 } else { b.y1 };
            let mid = |b: &Bounds| (start(b) + end(b)) / 2.0;
            let order = crate::order::sorted_indices(units.len(), &|a, b| {
                mid(&boxes[a]).total_cmp(&mid(&boxes[b]))
            });
            let span: f64 = boxes.iter().map(|b| end(b) - start(b)).sum();
            let n = units.len() as f64;
            let step = (end(&sel) - start(&sel) - span) / (n - 1.0);
            let mv = |d: f64| if h { (d, 0.0) } else { (0.0, d) };
            if step < 0.0 {
                // Excalidraw : écart négatif, répartition par les centres ; les boîtes des deux extrêmes ne bougent pas.
                let Some(i0) = order.iter().position(|&i| start(&boxes[i]) == start(&sel)) else {
                    return (Vec::new(), None);
                };
                let Some(i1) = order.iter().position(|&i| end(&boxes[i]) == end(&sel)) else {
                    return (Vec::new(), None);
                };
                let s = (mid(&boxes[order[i1]]) - mid(&boxes[order[i0]])) / (n - 1.0);
                let mut pos = mid(&boxes[order[i0]]);
                for (k, &i) in order.iter().enumerate() {
                    if k != i0 && k != i1 {
                        pos += s;
                        let (dx, dy) = mv(pos - mid(&boxes[i]));
                        push_unit(&units[i], dx, dy, &mut out);
                    }
                }
            } else {
                let mut pos = start(&sel);
                for &i in &order {
                    let (dx, dy) = mv(pos - start(&boxes[i]));
                    push_unit(&units[i], dx, dy, &mut out);
                    pos += step + end(&boxes[i]) - start(&boxes[i]);
                }
            }
        }
        FlipH | FlipV | RotateCw | RotateCcw => {
            let full: Transform = match how {
                FlipH => [-1.0, 0.0, 0.0, 1.0, 2.0 * cx, 0.0],
                FlipV => [1.0, 0.0, 0.0, -1.0, 0.0, 2.0 * cy],
                // Écran à y vers le bas : (x, y) → (cx − (y − cy), cy + (x − cx)).
                RotateCw => [0.0, 1.0, -1.0, 0.0, cx + cy, cy - cx],
                _ => [0.0, -1.0, 1.0, 0.0, cx - cy, cy + cx],
            };
            apply_full(units, full, &mut out);
            return (out, Some(full));
        }
    }
    (out, None)
}

/// Matrice `full` aux membres de portée `Matrix`, translation de leur centre aux membres `Place` (H5).
fn apply_full(units: &[Unit], full: Transform, out: &mut Vec<(String, Transform)>) {
    for m in units.iter().flat_map(|u| &u.members) {
        match m.reach {
            Reach::Matrix => out.push((m.id.clone(), full)),
            Reach::Place => {
                let (px, py) = (
                    (m.bounds.x0 + m.bounds.x1) / 2.0,
                    (m.bounds.y0 + m.bounds.y1) / 2.0,
                );
                let (nx, ny) = (
                    full[0] * px + full[2] * py + full[4],
                    full[1] * px + full[3] * py + full[5],
                );
                // C5 : résidu d'arrondi (rotation sur son centre) de moins de 1e-9 omis, comme `applyFull`.
                if (nx - px).abs() >= 1e-9 || (ny - py).abs() >= 1e-9 {
                    out.push((m.id.clone(), shift(nx - px, ny - py)));
                }
            }
        }
    }
}

/// OG33 (lot 2b) : rotation de `deg` degrés, sens horaire à l'écran (y vers le bas), autour de (cx, cy) ; le centre,
/// comme `rotateSingleElement` d'Excalidraw (packages/element/src/resizeElements.ts, Copyright (c) 2020 Excalidraw,
/// licence MIT). Cosinus et sinus ramenés à 0 ou ±1 à 1e-12 près : un quart de tour donne la matrice exacte de
/// `RotateCw`.
pub(crate) fn rotation(cx: f64, cy: f64, deg: f64) -> Transform {
    let snap = |v: f64| {
        if v.abs() < 1e-12 {
            0.0
        } else if (v.abs() - 1.0).abs() < 1e-12 {
            v.signum()
        } else {
            v
        }
    };
    let (s, c) = deg.to_radians().sin_cos();
    let (s, c) = (snap(s), snap(c));
    [c, s, -s, c, cx - c * cx + s * cy, cy - s * cx - c * cy]
}

/// Plan d'une disposition : matrices à composer, et matrice pleine passée à `linear::follow` (suivi des flèches liées).
pub(crate) type Planned = (Vec<(String, Transform)>, Option<Transform>);

/// OG33 : plan d'une rotation autour du centre des boîtes réunies ; angle nul modulo 360 ou matrice arrondie à
/// l'identité : rien (D38). La matrice pleine
/// est rendue aussi : `Rotate` suit les flèches liées comme `cmd_transform` (n° 7).
pub(crate) fn plan_rotate(units: &[Unit], deg: f64) -> Planned {
    let boxes: Vec<Bounds> = units.iter().filter_map(box_of).collect();
    if boxes.len() != units.len() || boxes.is_empty() || deg.rem_euclid(360.0) == 0.0 {
        return (Vec::new(), None);
    }
    let sel = boxes.iter().skip(1).fold(boxes[0], |a, b| a.union(*b));
    let full = rotation((sel.x0 + sel.x1) / 2.0, (sel.y0 + sel.y1) / 2.0, deg);
    // C5 : matrice arrondie à l'identité (angle quasi nul) : rien à faire (D38), comme `rotationOf`.
    if full == [1.0, 0.0, 0.0, 1.0, 0.0, 0.0] {
        return (Vec::new(), None);
    }
    let mut out = Vec::new();
    apply_full(units, full, &mut out);
    (out, Some(full))
}

/// Genre lu : trait, forme, image → matrice entière ; texte, tableau, média, objet 3D → place seule ; tout autre genre
/// (`fill`, inconnu) n'est jamais bougé.
fn reach_of(kind: Option<&str>) -> Option<Reach> {
    match kind? {
        "stroke" | "shape" | "image" => Some(Reach::Matrix),
        k if k == "text" || k == TABLE_KIND || k == MEDIA_KIND || k == MODEL3D_KIND => {
            Some(Reach::Place)
        }
        _ => None,
    }
}

/// Élément retenu à la lecture : id, groupe extérieur, portée, `Y.Map`, transformation lue.
struct Picked {
    id: String,
    outer: Option<String>,
    reach: Reach,
    element: MapRef,
    transform: Transform,
    /// Ligne ou flèche : jamais comptée comme bougée si elle ne l'est pas (ses liaisons se rompraient).
    segment: bool,
    /// Ligne liée aux deux bouts : les cibles.
    ends: Option<[String; 2]>,
    /// Tableau : emporte les objets logés dans ses cases.
    table: bool,
}

impl Document {
    pub fn cmd_arrange(&mut self, ids: &[String], how: ArrangeHow) -> Result<Change, CommandError> {
        self.arrange_with(ids, &|units| plan(units, how))
    }

    /// OG33 (lot 2b) : `Rotate` ; angle non fini : `BadMatrix` avant toute lecture ; sinon les règles de `cmd_arrange`,
    /// plus le suivi des flèches liées dans la même transaction (une étape).
    pub fn cmd_rotate(&mut self, ids: &[String], deg: f64) -> Result<Change, CommandError> {
        if !deg.is_finite() {
            return Err(CommandError::BadMatrix);
        }
        self.arrange_with(ids, &|units| plan_rotate(units, deg))
    }

    /// OG23 (DA-2, déc. 21-22) : une disposition sur les `ids` (une même page), groupes extérieurs touchés en partie
    /// étendus à tous leurs membres de la page (règle de `cmd_group`), en une transaction : une étape. Ids dédoublonnés ;
    /// premier id inconnu : `UnknownElement` ; aucun id : aucune étape ; pages mêlées : `MixedPages` ; composée
    /// invalide : `BadMatrix` avant toute écriture (règle de `cmd_transform`). `Change.ids` : les ids bougés, triés.
    /// OG33, OS5 (R3-4) : les flèches liées suivent dans la même transaction et leurs ids s'ajoutent après, comme dans
    /// `cmd_transform` ; `planner` rend la matrice pleine si tout bouge en bloc (`Rotate`), pour leurs points intérieurs.
    /// OS14 : les objets logés dans un tableau bougé le suivent (`with_linked`, comme `Transform`).
    /// `&dyn Fn` : le corps n'est compilé qu'une fois (marge Wasm).
    fn arrange_with(
        &mut self,
        ids: &[String],
        planner: &dyn Fn(&[Unit]) -> Planned,
    ) -> Result<Change, CommandError> {
        // 1-2. Lecture, fermée avant toute écriture.
        let (page, picked) = {
            let txn = self.read();
            let mut seen = BTreeSet::new();
            let mut found = Vec::with_capacity(ids.len());
            for id in ids.iter().filter(|id| seen.insert(id.as_str())) {
                let f = self
                    .find_element(&txn, id)
                    .ok_or_else(|| CommandError::UnknownElement(id.clone()))?;
                found.push(f);
            }
            let Some(head) = found.first() else {
                return Ok(self.unchanged());
            };
            let page = head.page_id.clone();
            if found.iter().any(|f| f.page_id != page) {
                return Err(CommandError::MixedPages);
            }
            let outers = crate::order::string_set(
                found
                    .iter()
                    .filter_map(|f| read_group(&txn, &f.element)?.into_iter().next()),
            );
            let mut picked = Vec::new();
            // Un seul passage sur la page, dans l'ordre de la pile (patron de `cmd_group`).
            if let Some(els) = self.page_elements(&txn, &page) {
                for o in els.iter(&txn) {
                    let Out::YMap(element) = o else { continue };
                    let Some(id) = out_string(element.get(&txn, "id")) else {
                        continue;
                    };
                    let outer = read_group(&txn, &element).and_then(|p| p.into_iter().next());
                    let touched = outer.as_ref().is_some_and(|o| outers.contains(o));
                    if !seen.contains(id.as_str()) && !touched {
                        continue;
                    }
                    let Some(reach) = reach_of(out_string(element.get(&txn, "kind")).as_deref())
                    else {
                        continue;
                    };
                    let Some(transform) = out_transform(element.get(&txn, "transform")) else {
                        continue;
                    };
                    let table =
                        out_string(element.get(&txn, "kind")).as_deref() == Some(TABLE_KIND);
                    let shape = read_shape(&txn, &element);
                    let segment = shape.as_ref().is_some_and(|s| s.kind.is_segment());
                    let ends = shape
                        .filter(|_| segment)
                        .and_then(|s| Some([s.start?.id, s.end?.id]));
                    picked.push(Picked {
                        segment,
                        ends,
                        table,
                        id,
                        outer,
                        reach,
                        element,
                        transform,
                    });
                }
            }
            (page, picked)
        };
        // Un objet logé dans un tableau sélectionné suit ce tableau (5) : jamais disposé pour son compte.
        let lodged: BTreeSet<&str> = {
            let txn = self.read();
            let tables: BTreeSet<&str> = picked
                .iter()
                .filter(|p| p.table)
                .map(|p| p.id.as_str())
                .collect();
            picked
                .iter()
                .filter(|p| !p.table)
                .filter(|p| {
                    read_cell_link(&txn, &p.element).is_some_and(|l| tables.contains(l[0].as_str()))
                })
                .map(|p| p.id.as_str())
                .collect()
        };
        // 3. Boîtes d'accroche, puis unités par groupe extérieur (sinon l'id seul), dans l'ordre de première apparition.
        let mut units: Vec<(String, Unit)> = Vec::new();
        // OS14 : une flèche dont les deux cibles sont sélectionnées les suit (5) sans être disposée : son tracé coudé
        // serait déformé (une translation commune des cibles, plus bas, ne déforme rien).
        let held = |p: &Picked| {
            p.ends
                .as_ref()
                .is_some_and(|e| e.iter().all(|id| picked.iter().any(|q| &q.id == id)))
        };
        for p in picked
            .iter()
            .filter(|p| !lodged.contains(p.id.as_str()) && !held(p))
        {
            let Some(bounds) = self.snap_box(std::slice::from_ref(&p.id)) else {
                continue;
            };
            let key = p.outer.clone().unwrap_or_else(|| p.id.clone());
            let member = Member {
                id: p.id.clone(),
                reach: p.reach,
                bounds,
            };
            match units.iter_mut().find(|(k, _)| *k == key) {
                Some((_, u)) => u.members.push(member),
                None => units.push((
                    key,
                    Unit {
                        members: vec![member],
                    },
                )),
            }
        }
        let units: Vec<Unit> = units.into_iter().map(|(_, u)| u).collect();
        // 4. Plan, composées contrôlées avant toute écriture.
        let (mut moves, full) = planner(&units);
        // Cibles d'une flèche tenue translatées ensemble : elle l'est aussi, points intérieurs compris.
        if full.is_none() {
            let of = |id: &String| moves.iter().find(|(i, _)| i == id).map(|(_, m)| *m);
            let carried: Vec<(String, Transform)> = picked
                .iter()
                .filter(|p| held(p) && !lodged.contains(p.id.as_str()))
                .filter_map(|p| {
                    let [a, b] = p.ends.as_ref()?;
                    let m = of(a)?;
                    (of(b) == Some(m)).then(|| (p.id.clone(), m))
                })
                .collect();
            moves.extend(carried);
        }
        if moves.is_empty() {
            return Ok(self.unchanged());
        }
        let mut writes: Vec<(MapRef, String, Transform)> = Vec::with_capacity(moves.len());
        for (id, m) in &moves {
            let Some(p) = picked.iter().find(|p| p.id == *id) else {
                continue;
            };
            let mut targets = vec![(p.element.clone(), p.transform, page.clone(), p.id.clone())];
            // Un tableau ne fait que se translater (H5) : ses objets logés prennent la même matrice.
            self.with_linked(&self.read(), &mut targets);
            for (element, transform, _, id) in targets {
                let c = compose(m, &transform);
                if !valid_matrix(&c) {
                    return Err(CommandError::BadMatrix);
                }
                writes.push((element, id, c));
            }
        }
        // 5. Une seule transaction : une étape ; OG33 : suivi des flèches liées dedans, jamais après (n° 7, S1).
        let mut moved: Vec<String> = writes.iter().map(|(_, id, _)| id.clone()).collect();
        let followed = {
            let mut txn = self.transact_local();
            for (element, _, c) in &writes {
                element.insert(&mut txn, "transform", transform_to_any(c));
            }
            // Une forme de la sélection déjà en place (référence de l'alignement) compte comme bougée : une flèche de la
            // sélection lui reste liée.
            let mut with = moved.clone();
            with.extend(picked.iter().filter(|p| !p.segment).map(|p| p.id.clone()));
            crate::linear::follow(self, &mut txn, &with, full.as_ref())
        };
        crate::order::sort_stable_by(&mut moved, String::cmp);
        moved.dedup();
        for f in followed {
            if !moved.contains(&f) {
                moved.push(f);
            }
        }
        Ok(self.done(Change {
            pages: vec![page],
            ids: moved,
            ..Default::default()
        }))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Toute variante a son nom : la liste ci-dessous est exhaustive par construction (le `match` ne compile plus si
    /// une variante s'ajoute), et `NAMES` doit la suivre dans le même ordre, sans doublon.
    #[test]
    fn names_cover_every_variant() {
        use ArrangeHow::*;
        let all = [
            AlignLeft,
            AlignCenter,
            AlignRight,
            AlignTop,
            AlignMiddle,
            AlignBottom,
            DistributeH,
            DistributeV,
            FlipH,
            FlipV,
            RotateCw,
            RotateCcw,
        ];
        for h in all {
            match h {
                AlignLeft | AlignCenter | AlignRight | AlignTop | AlignMiddle | AlignBottom
                | DistributeH | DistributeV | FlipH | FlipV | RotateCw | RotateCcw => {}
            }
        }
        assert_eq!(NAMES.len(), all.len());
        for (i, h) in all.iter().enumerate() {
            assert_eq!(NAMES[i].1, *h, "variante {i}");
        }
        let mut names: Vec<&str> = NAMES.iter().map(|(n, _)| *n).collect();
        names.sort_unstable();
        names.dedup();
        assert_eq!(names.len(), NAMES.len(), "noms uniques");
    }
}
