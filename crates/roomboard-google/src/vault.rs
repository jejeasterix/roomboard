//! Où dort le jeton de renouvellement : le coffre du système (Windows, macOS), sinon la mémoire. Jamais un fichier.
use std::sync::Mutex;

#[cfg(any(windows, target_os = "macos"))]
use crate::Code;
use crate::Error;

pub trait SecretStore: Send + Sync {
    fn load(&self) -> Option<String>;
    fn save(&self, secret: &str) -> Result<(), Error>;
    fn clear(&self) -> Result<(), Error>;
}

/// Oublié à la fermeture de l'application.
#[derive(Default)]
pub struct MemoryStore(Mutex<Option<String>>);

impl SecretStore for MemoryStore {
    fn load(&self) -> Option<String> {
        self.0.lock().expect("coffre").clone()
    }
    fn save(&self, secret: &str) -> Result<(), Error> {
        *self.0.lock().expect("coffre") = Some(secret.to_string());
        Ok(())
    }
    fn clear(&self) -> Result<(), Error> {
        *self.0.lock().expect("coffre") = None;
        Ok(())
    }
}

impl<T: SecretStore + ?Sized> SecretStore for std::sync::Arc<T> {
    fn load(&self) -> Option<String> {
        (**self).load()
    }
    fn save(&self, secret: &str) -> Result<(), Error> {
        (**self).save(secret)
    }
    fn clear(&self) -> Result<(), Error> {
        (**self).clear()
    }
}

/// Gestionnaire d'identification de Windows, trousseau de macOS. Windows borne une entrée à 2 560 octets : un jeton Google
/// et une adresse y tiennent largement.
#[cfg(any(windows, target_os = "macos"))]
pub struct SystemStore;

#[cfg(any(windows, target_os = "macos"))]
impl SystemStore {
    fn entry() -> Result<keyring::Entry, Error> {
        keyring::Entry::new("org.roomboard.app", "google-drive")
            .map_err(|e| Error::new(Code::Vault, e))
    }
}

#[cfg(any(windows, target_os = "macos"))]
impl SecretStore for SystemStore {
    fn load(&self) -> Option<String> {
        Self::entry().ok()?.get_password().ok()
    }
    fn save(&self, secret: &str) -> Result<(), Error> {
        Self::entry()?
            .set_password(secret)
            .map_err(|e| Error::new(Code::Vault, e))
    }
    fn clear(&self) -> Result<(), Error> {
        match Self::entry()?.delete_credential() {
            Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
            Err(e) => Err(Error::new(Code::Vault, e)),
        }
    }
}

pub fn system_store() -> Box<dyn SecretStore> {
    #[cfg(any(windows, target_os = "macos"))]
    return Box::new(SystemStore);
    #[cfg(not(any(windows, target_os = "macos")))]
    return Box::new(MemoryStore::default());
}
