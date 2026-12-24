//! Cœur de RoomBoard : modèle du document, sans dépendance au navigateur.
pub mod arrange;
pub mod asset;
pub mod capabilities;
pub mod commands;
pub mod copy;
pub mod cover;
mod decode;
pub mod document;
pub mod element;
pub mod expr;
pub mod fill;
pub mod fill_element;
pub mod format;
pub(crate) mod geometry;
pub mod gradient;
pub mod grid;
pub mod history;
pub mod image;
pub mod ink;
pub mod label;
pub mod linear;
pub mod media;
pub mod model3d;
pub mod name_lists;
pub(crate) mod order;
pub mod page_look;
pub mod query;
pub mod rich_text;
pub mod shape;
pub mod style;
pub mod table;
pub mod table_links;
pub mod table_look;
#[cfg(test)]
mod undo_reload;
#[cfg(feature = "zone")]
pub mod zone;
