//! Les seules adresses distantes de RoomBoard (exception nommée de `scripts/controle-hors-ligne.mjs`). Aucune n'est jointe
//! avant que l'enseignant touche « Se connecter avec Google ».

/// Portée unique, non sensible : les fichiers créés par RoomBoard.
pub const SCOPE: &str = "https://www.googleapis.com/auth/drive.file";

#[derive(Clone, Debug)]
pub struct Endpoints {
    pub auth: String,
    pub token: String,
    pub revoke: String,
    pub api: String,
    pub upload: String,
}

impl Endpoints {
    pub fn google() -> Self {
        Endpoints {
            auth: "https://accounts.google.com/o/oauth2/v2/auth".into(),
            token: "https://oauth2.googleapis.com/token".into(),
            revoke: "https://oauth2.googleapis.com/revoke".into(),
            api: "https://www.googleapis.com/drive/v3".into(),
            upload: "https://www.googleapis.com/upload/drive/v3".into(),
        }
    }
}
