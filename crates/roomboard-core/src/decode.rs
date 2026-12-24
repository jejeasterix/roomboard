//! Décodage d'un état yrs reçu d'un fichier (OS10) : la profondeur des valeurs est bornée. `Any::decode` de yrs se rappelle
//! à chaque niveau sans compteur, comme les parcours du cœur (`document::collect_out`, `AsPrelim`) : un fichier de quelques
//! kilo-octets débordait la pile, donc arrêtait le module Wasm et tous ses onglets.
//!
//! Limite connue : des types partagés emboîtés sur des milliers de niveaux et marqués supprimés débordent dans yrs même
//! (`TransactionMut::delete`), pendant l'application, avant `too_deep`. Aucun document de RoomBoard n'en porte.
use std::collections::HashMap;
use std::sync::Arc;

use yrs::encoding::read::{Cursor, Error, Read};
use yrs::updates::decoder::{Decode, Decoder};
use yrs::{Any, Array, ClientID, Map, Out, ReadTxn, Update, ID};

/// Niveaux acceptés, pour les valeurs d'un champ comme pour les types partagés. Un document de RoomBoard en compte moins
/// de dix ; la marge vaut pour les types d'une version plus récente.
const MAX_DEPTH: u32 = 64;

/// État v1, lu par `Bounded`.
pub(crate) fn update_v1(bytes: &[u8]) -> Result<Update, Error> {
    Update::decode(&mut Bounded(Cursor::new(bytes)))
}

/// Un type partagé est-il emboîté au-delà de `MAX_DEPTH` ? Pile explicite : la profondeur du fichier n'est pas celle de
/// l'appel. Les textes ne sont pas ouverts : ils ne portent que des embeds, relus un par un.
pub(crate) fn too_deep<T: ReadTxn>(txn: &T) -> bool {
    let mut todo: Vec<(Out, u32)> = txn.root_refs().map(|(_, o)| (o, 1)).collect();
    while let Some((o, depth)) = todo.pop() {
        if depth > MAX_DEPTH {
            return true;
        }
        let shared = |o: &Out| matches!(o, Out::YMap(_) | Out::YArray(_));
        match o {
            Out::YMap(m) => todo.extend(
                m.values(txn)
                    .flatten()
                    .filter(shared)
                    .map(|v| (v, depth + 1)),
            ),
            Out::YArray(a) => todo.extend(a.iter(txn).filter(shared).map(|v| (v, depth + 1))),
            _ => {}
        }
    }
    false
}

/// `Any::decode` de yrs (mêmes codes), avec un compteur de profondeur. Aucune place réservée d'après la longueur annoncée :
/// la mémoire suit les octets vraiment lus.
fn any<R: Read>(r: &mut R, depth: u32) -> Result<Any, Error> {
    let tag = r.read_u8()?;
    if depth >= MAX_DEPTH && matches!(tag, 117 | 118) {
        return Err(Error::Custom("valeurs trop emboîtées".into()));
    }
    match tag {
        118 => {
            let len: usize = r.read_var()?;
            let mut map = HashMap::new();
            for _ in 0..len {
                let key = r.read_string()?.to_owned();
                map.insert(key, any(r, depth + 1)?);
            }
            Ok(Any::Map(Arc::new(map)))
        }
        117 => {
            let len: usize = r.read_var()?;
            let mut items = Vec::new();
            for _ in 0..len {
                items.push(any(r, depth + 1)?);
            }
            Ok(Any::Array(items.into()))
        }
        _ => Any::decode(&mut Tagged(Some(tag), r)),
    }
}

/// Rend un octet déjà lu (le code d'une valeur simple), puis la suite de `R`.
struct Tagged<'a, R>(Option<u8>, &'a mut R);

impl<R: Read> Read for Tagged<'_, R> {
    fn read_u8(&mut self) -> Result<u8, Error> {
        match self.0.take() {
            Some(tag) => Ok(tag),
            None => self.1.read_u8(),
        }
    }

    fn read_exact(&mut self, len: usize) -> Result<&[u8], Error> {
        self.1.read_exact(len)
    }
}

/// `DecoderV1` de yrs (format v1, inchangé), avec trois contrôles de plus : la profondeur des valeurs, une longueur annoncée
/// au-delà des octets restants (le curseur de yrs l'additionne à sa position : sur 32 bits, en Wasm, la somme déborde et la
/// lecture arrête le module), et les numéros de client, sur 53 bits (yrs ne le contrôle qu'en version de développement).
struct Bounded<'a>(Cursor<'a>);

impl Bounded<'_> {
    fn id(&mut self) -> Result<ID, Error> {
        let client = self.read_client()?;
        Ok(ID::new(client, self.read_var()?))
    }
}

impl Read for Bounded<'_> {
    fn read_exact(&mut self, len: usize) -> Result<&[u8], Error> {
        if len > self.0.buf.len() - self.0.next {
            return Err(Error::EndOfBuffer(len));
        }
        self.0.read_exact(len)
    }
}

impl Decoder for Bounded<'_> {
    fn read_any(&mut self) -> Result<Any, Error> {
        any(self, 0)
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
        Any::from_json(self.read_string()?)
    }

    fn read_key(&mut self) -> Result<Arc<str>, Error> {
        Ok(self.read_string()?.into())
    }

    fn read_to_end(&mut self) -> Result<&[u8], Error> {
        let rest = self.0.buf.len() - self.0.next;
        self.read_exact(rest)
    }
}
