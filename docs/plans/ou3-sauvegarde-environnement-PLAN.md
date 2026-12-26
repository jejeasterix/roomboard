# OU3 — sauvegarde complète et restauration : plan

> Exécution : étage 3 de nouvelle-feature — la session qui a cadré exécute.

**Spec** : `docs/plans/ou3-sauvegarde-environnement-cadrage.md`. Écrit au fil du travail, une seule session, tâches couplées.

| id | titre | dépend de | fichiers touchés | preuve | scénario |
|----|-------|-----------|------------------|--------|----------|
| T1 | ZIP par tranches | — | `platform/zip-stored.ts`, `platform/png-encode.ts` | `zip-stored.test` | S1, S4 |
| T2 | Inventaire classé | — | `environment/inventory.ts` | `inventory.test` (code et coque relus) | S1 |
| T3 | Lieu, sauvegarde, restauration, journal | T1, T2 | `environment/{place,content,device-place,backup-file,restore}.ts`, `app/my-{dice,backgrounds}.ts` | `backup.test` | S1 à S5 |
| T4 | Ports de fichiers, coque | T1 | `platform/{backup-files,host-tauri}.ts`, `src-tauri/main.rs` | `backup-files.test`, test Rust de la coque | S1, S6 |
| T5 | Boîtes, Réglages, recherche, Aide | T3, T4 | `ui/*`, `class-tools.ts`, `toolbar.ts`, `main.ts` | `EnvironmentDialogs.test`, captures | S1 à S3, S7 |
| T6 | Essai navigateur, gros volume | T5 | `scripts/essais/ou3-sauvegarde-navigateur.mjs`, `verifier.sh` | S1 à S7 | tous |
| T7 | Ménage : `vendor/yrs/Cargo.lock` | — | `vendor/yrs/` | `cargo metadata --locked`, verrou racine inchangé | — |
