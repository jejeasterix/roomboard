//! Listes de noms du tableau (OH15, DA-1, DA-2) : racine `meta`, clé `nameLists` : `Y.Array` de `Y.Map { id, title,
//! names }`, `names` en `Any::Array` de chaînes (jamais `Any::Map`, octets stables). Aucune liste : clé absente (un
//! ancien fichier réenregistré garde ses octets). Écrites en bloc par `SetNameLists` (une étape ; mêmes listes : aucune,
//! D38). Les noms sont des données d'élèves : aucun message ne les cite (`BadNames`).
use std::collections::HashSet;

use yrs::{Any, Array, ArrayPrelim, In, Map, MapPrelim, MapRef, Out, ReadTxn, TransactionMut};

use crate::commands::{Change, CommandError};
use crate::document::Document;
use crate::element::out_string;

pub const NAME_LISTS_KEY: &str = "nameLists";
pub const MAX_LISTS: usize = 20;
pub const MAX_NAMES: usize = 200;
pub const MAX_NAME_CHARS: usize = 80;
pub const MAX_TITLE_CHARS: usize = 60;

/// Liste demandée par `SetNameLists`.
#[derive(Debug, Clone, PartialEq)]
pub struct NameListInput {
    pub id: String,
    pub title: String,
    pub names: Vec<String>,
}

/// Liste lue : mêmes champs, dans l'ordre du document.
#[derive(Debug, Clone, PartialEq, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NameListView {
    pub id: String,
    pub title: String,
    pub names: Vec<String>,
}

/// Lecture tolérante : `nameLists` qui n'est pas un `Y.Array` → aucune ; entrée sans `id` non vide → absente de la vue,
/// gardée dans le document ; `title` absent → vide ; nom qui n'est pas une chaîne → absent.
pub(crate) fn read<T: ReadTxn>(txn: &T, meta: &MapRef) -> Vec<NameListView> {
    let Some(Out::YArray(a)) = meta.get(txn, NAME_LISTS_KEY) else {
        return Vec::new();
    };
    a.iter(txn)
        .filter_map(|o| match o {
            Out::YMap(m) => read_one(txn, &m),
            _ => None,
        })
        .collect()
}

fn read_one<T: ReadTxn>(txn: &T, m: &MapRef) -> Option<NameListView> {
    let id = out_string(m.get(txn, "id")).filter(|s| !s.is_empty())?;
    let title = out_string(m.get(txn, "title")).unwrap_or_default();
    let names = match m.get(txn, "names") {
        Some(Out::Any(Any::Array(v))) => v
            .iter()
            .filter_map(|x| match x {
                Any::String(s) => Some(s.to_string()),
                _ => None,
            })
            .collect(),
        _ => Vec::new(),
    };
    Some(NameListView { id, title, names })
}

/// `BadNames` : au plus 20 listes de 200 noms ; nom non vide (`is_empty`, comme le faux cœur), d'au plus 80 caractères
/// (points de code), sans `\n` ni `\r` ; titre d'au plus 60 ; ids non vides et distincts.
pub fn validate(lists: &[NameListInput]) -> Result<(), CommandError> {
    if lists.len() > MAX_LISTS {
        return Err(CommandError::BadNames);
    }
    let mut ids = HashSet::new();
    for l in lists {
        let bad_list = l.id.is_empty()
            || !ids.insert(l.id.as_str())
            || l.title.chars().count() > MAX_TITLE_CHARS
            || l.names.len() > MAX_NAMES;
        let bad_name = l.names.iter().any(|n| {
            n.is_empty() || n.chars().count() > MAX_NAME_CHARS || n.contains(['\n', '\r'])
        });
        if bad_list || bad_name {
            return Err(CommandError::BadNames);
        }
    }
    Ok(())
}

/// Écrit les listes en bloc ; vide : retire la clé.
pub(crate) fn write(txn: &mut TransactionMut, meta: &MapRef, lists: &[NameListInput]) {
    if lists.is_empty() {
        meta.remove(txn, NAME_LISTS_KEY);
        return;
    }
    let items: Vec<In> = lists
        .iter()
        .map(|l| {
            In::Map(MapPrelim::from([
                ("id", In::from(l.id.as_str())),
                ("title", In::from(l.title.as_str())),
                (
                    "names",
                    In::Any(Any::Array(
                        l.names
                            .iter()
                            .map(|s| Any::String(s.as_str().into()))
                            .collect(),
                    )),
                ),
            ]))
        })
        .collect();
    meta.insert(txn, NAME_LISTS_KEY, ArrayPrelim::from(items));
}

fn same(view: &[NameListView], input: &[NameListInput]) -> bool {
    view.len() == input.len()
        && view
            .iter()
            .zip(input)
            .all(|(a, b)| a.id == b.id && a.title == b.title && a.names == b.names)
}

impl Document {
    /// OH15 : listes de noms du tableau, dans l'ordre du document.
    pub fn name_lists(&self) -> Vec<NameListView> {
        let txn = self.read();
        read(&txn, self.meta_ref())
    }

    /// `SetNameLists` : validé sans transaction, comparé à la vue, écrit en une transaction `local` (une étape).
    pub(crate) fn cmd_set_name_lists(
        &mut self,
        lists: &[NameListInput],
    ) -> Result<Change, CommandError> {
        validate(lists)?;
        if same(&self.name_lists(), lists) {
            return Ok(self.unchanged());
        }
        {
            let mut txn = self.transact_local();
            write(&mut txn, self.meta_ref(), lists);
        }
        Ok(self.done(Change::default()))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn l(id: &str, names: &[&str]) -> NameListInput {
        NameListInput {
            id: id.into(),
            title: String::new(),
            names: names.iter().map(|s| s.to_string()).collect(),
        }
    }

    #[test]
    fn validate_accepts_bounds() {
        let names: Vec<String> = (0..MAX_NAMES).map(|i| format!("N{i}")).collect();
        let lists: Vec<NameListInput> = (0..MAX_LISTS)
            .map(|i| NameListInput {
                id: format!("l{i}"),
                title: "t".repeat(MAX_TITLE_CHARS),
                names: names.clone(),
            })
            .collect();
        assert_eq!(validate(&lists), Ok(()));
        assert_eq!(
            validate(&[l("a", &["Lucas", "Lucas"])]),
            Ok(()),
            "doublons gardés"
        );
    }

    #[test]
    fn validate_refuses_empty_name_but_not_spaces() {
        assert_eq!(validate(&[l("a", &[""])]), Err(CommandError::BadNames));
        assert_eq!(
            validate(&[l("a", &[" "])]),
            Ok(()),
            "règle is_empty, comme le faux cœur"
        );
        assert_eq!(validate(&[l("a", &["a\rb"])]), Err(CommandError::BadNames));
    }

    #[test]
    fn read_is_tolerant() {
        let d = Document::blank();
        {
            let mut txn = d.transact_local();
            d.meta_ref()
                .insert(&mut txn, NAME_LISTS_KEY, "pas une liste");
        }
        assert!(d.name_lists().is_empty());
    }
}
