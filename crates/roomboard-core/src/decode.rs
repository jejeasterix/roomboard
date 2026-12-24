//! Décodage d'un état yrs reçu d'un fichier, et son encodage (OS10) : la profondeur des valeurs est bornée. `Any::decode` de yrs se rappelle
//! à chaque niveau sans compteur, comme les parcours du cœur (`document::collect_out`, `AsPrelim`) : un fichier de quelques
//! kilo-octets débordait la pile, donc arrêtait le module Wasm et tous ses onglets.
//!
//! Des types partagés emboîtés sur des milliers de niveaux et marqués supprimés débordaient dans yrs même, pendant
//! l'application, avant `check_types` : corrigé dans la copie embarquée (`vendor/yrs/ROOMBOARD.md`).
use std::collections::HashMap;
use std::sync::Arc;

use yrs::branch::{Branch, BranchPtr};
use yrs::encoding::read::{Cursor, Error, Read};
use yrs::types::text::YChange;
use yrs::updates::decoder::{Decode, Decoder};
use yrs::updates::encoder::{Encoder, EncoderV1};
use yrs::{
    Any, Array, ClientID, Doc, GetString, Map, Number, Out, ReadTxn, StateVector, Text, TextRef,
    Transact, Update, ID,
};

/// Niveaux acceptés, pour les valeurs d'un champ comme pour les types partagés. Un document de RoomBoard en compte moins
/// de dix ; la marge vaut pour les types d'une version plus récente.
const MAX_DEPTH: u32 = 64;

/// Valeurs acceptées dans un document (champs, et contenu des listes et des tables) : 16 octets de mémoire chacune, pour un
/// seul octet de fichier. Au-delà, la mémoire du module Wasm déborderait. Un tableau très chargé en compte un million.
const MAX_VALUES: usize = 1 << 24;

/// État v1, lu par `Bounded`.
fn update_v1(bytes: &[u8]) -> Result<Update, Error> {
    Update::decode(&mut Bounded {
        cursor: Cursor::new(bytes),
        values: MAX_VALUES,
    })
}

/// État complet en mise à jour v1. Même octets que `encode_state_as_update_v1` : celle-ci y ajoute les morceaux en attente
/// d'un état incomplet, qu'`apply` refuse, et lie pour cela un second décodeur (9 Ko de module Wasm).
pub(crate) fn encode_v1<T: ReadTxn>(txn: &T) -> Vec<u8> {
    let mut encoder = EncoderV1::new();
    txn.encode_state_as_update(&StateVector::default(), &mut encoder);
    encoder.to_vec()
}

/// Applique à `doc` un état v1 reçu. Refus : état illisible, incomplet (un morceau dont un autre dépend manque : le
/// document s'ouvrirait amputé sans le dire) ou types que le cœur ne sait pas parcourir (`check_types`).
pub(crate) fn apply(doc: &Doc, bytes: &[u8]) -> Result<(), String> {
    let update = update_v1(bytes).map_err(|e| format!("{e:?}"))?;
    let mut txn = doc.transact_mut();
    txn.apply_update(update).map_err(|e| format!("{e:?}"))?;
    if txn.store().pending_update().is_some() || txn.store().pending_ds().is_some() {
        return Err("état incomplet".into());
    }
    drop(txn);
    check_types(&doc.transact()).map_err(String::from)
}

/// Types partagés que le cœur peut parcourir sans risque : tables, listes et textes, jamais emboîtés au-delà de `MAX_DEPTH`.
/// Les autres genres (XML, sous-document, indéfini) ne sont écrits par aucune version de RoomBoard et leurs parcours dans yrs
/// sont récursifs. Une racine inconnue est laissée : rien ne l'ouvre. Pile explicite : la profondeur du fichier n'est pas
/// celle de l'appel.
fn check_types<T: ReadTxn>(txn: &T) -> Result<(), &'static str> {
    let mut todo: Vec<(Out, u32)> = txn.root_refs().map(|(_, o)| (o, 1)).collect();
    while let Some((o, depth)) = todo.pop() {
        if depth > MAX_DEPTH {
            return Err("valeurs trop emboîtées");
        }
        let mut open = |o: Out| {
            if !matches!(o, Out::Any(_)) {
                todo.push((o, depth + 1));
            }
        };
        match o {
            Out::YMap(m) => m.values(txn).flatten().for_each(open),
            Out::YArray(a) => {
                // Du texte brut dans une liste : jamais écrit, et yrs le parcourt sans fin s'il est accentué.
                if !TextRef::from(BranchPtr::from(AsRef::<Branch>::as_ref(&a)))
                    .get_string(txn)
                    .is_empty()
                {
                    return Err("texte dans une liste");
                }
                a.iter(txn).for_each(open);
            }
            Out::YText(t) => {
                for d in t.diff(txn, YChange::identity) {
                    open(d.insert);
                }
            }
            _ if depth == 1 => {}
            _ => return Err("type partagé inattendu"),
        }
    }
    Ok(())
}

/// `DecoderV1` de yrs (format v1, inchangé), avec des contrôles de plus : la profondeur et le nombre des valeurs, une longueur annoncée
/// au-delà des octets restants (le curseur de yrs l'additionne à sa position : sur 32 bits, en Wasm, la somme déborde et la
/// lecture arrête le module), et les numéros de client, sur 53 bits (yrs ne le contrôle qu'en version de développement).
struct Bounded<'a> {
    cursor: Cursor<'a>,
    /// Valeurs encore acceptées (`MAX_VALUES`).
    values: usize,
}

impl Bounded<'_> {
    /// Décompte `n` valeurs (un octet de JSON en vaut une) ; refus quand il n'en reste plus.
    fn spend(&mut self, n: usize) -> Result<(), Error> {
        self.values = self
            .values
            .checked_sub(n)
            .ok_or_else(|| Error::Custom("trop de valeurs".into()))?;
        Ok(())
    }

    /// `Any::decode` de yrs (mêmes codes), avec un compteur de profondeur et un compteur de valeurs.
    fn any(&mut self, depth: u32) -> Result<Any, Error> {
        self.spend(1)?;
        let tag = self.read_u8()?;
        if depth >= MAX_DEPTH && matches!(tag, 117 | 118) {
            return Err(Error::Custom("valeurs trop emboîtées".into()));
        }
        match tag {
            118 => {
                let len = self.count()?;
                let mut map = HashMap::new();
                map.try_reserve(len)?;
                for _ in 0..len {
                    let key = self.read_string()?.to_owned();
                    map.insert(key, self.any(depth + 1)?);
                }
                Ok(Any::Map(Arc::new(map)))
            }
            117 => {
                let len = self.count()?;
                let mut items = Vec::new();
                items.try_reserve(len)?;
                for _ in 0..len {
                    items.push(self.any(depth + 1)?);
                }
                Ok(Any::Array(items.into()))
            }
            119 => Ok(Any::from(self.read_string()?)),
            116 => Ok(Any::Buffer(self.read_buf()?.into())),
            120 | 121 => Ok(Any::Bool(tag == 120)),
            122 => Ok(Any::Number(Number::Int(self.read_i64()?))),
            123 => Ok(Any::Number(Number::Float(self.read_f64()?))),
            124 => Ok(Any::Number(Number::Float(f64::from(self.read_f32()?)))),
            125 => Ok(Any::Number(Number::Int(self.read_var::<i64>()?))),
            126 => Ok(Any::Null),
            127 => Ok(Any::Undefined),
            _ => Err(Error::UnexpectedValue),
        }
    }

    /// Longueur annoncée d'une liste ou d'une table : jamais plus que les valeurs encore acceptées.
    fn count(&mut self) -> Result<usize, Error> {
        let len: usize = self.read_var()?;
        if len > self.values {
            return Err(Error::Custom("trop de valeurs".into()));
        }
        Ok(len)
    }

    fn id(&mut self) -> Result<ID, Error> {
        let client = self.read_client()?;
        Ok(ID::new(client, self.read_var()?))
    }
}

impl Read for Bounded<'_> {
    fn read_exact(&mut self, len: usize) -> Result<&[u8], Error> {
        if len > self.cursor.buf.len() - self.cursor.next {
            return Err(Error::EndOfBuffer(len));
        }
        self.cursor.read_exact(len)
    }
}

impl Decoder for Bounded<'_> {
    fn read_any(&mut self) -> Result<Any, Error> {
        self.any(0)
    }

    fn read_client(&mut self) -> Result<ClientID, Error> {
        let v: u64 = self.read_var()?;
        if v >> 53 != 0 {
            return Err(Error::UnexpectedValue);
        }
        Ok(ClientID::new(v))
    }

    fn read_left_id(&mut self) -> Result<ID, Error> {
        self.id()
    }

    fn read_right_id(&mut self) -> Result<ID, Error> {
        self.id()
    }

    fn reset_ds_cur_val(&mut self) {}

    fn read_ds_clock(&mut self) -> Result<u32, Error> {
        self.read_var()
    }

    fn read_ds_len(&mut self) -> Result<u32, Error> {
        self.read_var()
    }

    fn read_info(&mut self) -> Result<u8, Error> {
        self.read_u8()
    }

    fn read_parent_info(&mut self) -> Result<bool, Error> {
        Ok(self.read_var::<u32>()? == 1)
    }

    fn read_type_ref(&mut self) -> Result<u8, Error> {
        self.read_u8()
    }

    fn read_len(&mut self) -> Result<u32, Error> {
        self.read_var()
    }

    fn read_json(&mut self) -> Result<Any, Error> {
        let json = self.read_string()?.to_owned();
        self.spend(json.len())?;
        Any::from_json(&json)
    }

    fn read_key(&mut self) -> Result<Arc<str>, Error> {
        Ok(self.read_string()?.into())
    }

    fn read_to_end(&mut self) -> Result<&[u8], Error> {
        let rest = self.cursor.buf.len() - self.cursor.next;
        self.read_exact(rest)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// État v1 fabriqué : `levels` listes emboîtées l'une dans l'autre, la première marquée supprimée.
    fn nested_and_deleted(levels: u32) -> Vec<u8> {
        fn var(out: &mut Vec<u8>, mut n: u32) {
            while n >= 0x80 {
                out.push(n as u8 | 0x80);
                n >>= 7;
            }
            out.push(n as u8);
        }
        let mut b = vec![1];
        var(&mut b, levels);
        b.extend([1, 0]); // client 1, à partir de 0
        for clock in 0..levels {
            b.push(7); // type partagé, sans voisin
            if clock == 0 {
                b.extend([1, 1, b'a']); // parent : la racine « a »
            } else {
                b.extend([0, 1]); // parent : la liste précédente
                var(&mut b, clock - 1);
            }
            b.push(0); // liste
        }
        b.extend([1, 1, 1, 0, 1]); // supprimé : client 1, un intervalle, de 0, long de 1
        b
    }

    /// yrs supprimait puis ramassait les types emboîtés par récursion : un fichier de quelques centaines de kilo-octets
    /// débordait la pile, donc arrêtait le module Wasm (OS10 ; corrigé dans `vendor/yrs`, OS12).
    #[test]
    fn deeply_nested_deleted_types_do_not_overflow_the_stack() {
        for levels in [1, 3, 200_000] {
            let doc = Doc::new();
            apply(&doc, &nested_and_deleted(levels)).expect("lu");
            let txn = doc.transact();
            let list = txn.get_array("a").expect("racine");
            assert_eq!(list.len(&txn), 0);
            // Tout est supprimé, et relu tel quel.
            let again = Doc::new();
            apply(&again, &encode_v1(&txn)).expect("relu");
            assert_eq!(again.transact().state_vector(), txn.state_vector());
        }
    }
}
