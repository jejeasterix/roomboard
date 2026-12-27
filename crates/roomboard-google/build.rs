// L'identifiant Google est lu à la construction : le changer doit reconstruire.
fn main() {
    println!("cargo:rerun-if-env-changed=ROOMBOARD_GOOGLE_CLIENT_ID");
    println!("cargo:rerun-if-env-changed=ROOMBOARD_GOOGLE_CLIENT_SECRET");
}
