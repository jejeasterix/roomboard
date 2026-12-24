# OS8 — Dispositif d'essai : cadrage et plan

**Demande.** Les tests auraient trouvé H1 et H5, et un essai navigateur rejoué ou sauté ne passe plus en silence. Gabarit : courte.
Sources : brief OS8 (Jérôme, 23/12/2026), revue OR90 (`T1.md`, §§ 1, 5, 6). Le test de charge (H5) est fait par OR91.

## Décisions

| # | point | décision | source |
|---|---|---|---|
| D1 | H19, rejeux internes | retirés des cinq essais et de trois autres (`clic-fantome`, `restes-og23`, `personnalisation-2-retours`) : un seul rejeu, `ROOMBOARD_E2E_REJOUER`, dit et compté | T1-1 ; quatre passes de la CI relues : aucun rejeu interne ; 27 passages sur la VM, tous verts |
| D2 | T1-3 | la preuve par la CI exige « e2e OK » et exactement les essais sautés prévus | T1-3 |
| D3 | T1-4 | la garde de départ compte par motif, pas par ligne exacte | T1-4 |
| D4 | T1-5 | nom inconnu refusé avant toute étape, code 2 | T1-5 |
| D5 | T1-6 | une boucle sur le dossier remplace 90 `grep` | T1-6 |
| D6 | T1-2 | `cargo test` de `src-tauri` sous Linux et Windows dans `ci.yml` ; manifeste de `build.rs`, `allow-…` par fenêtre | T1-2 ; limite écrite dans `annotate.json` |
| D7 | banc | greffé sur `apply` en `cfg(test)` : les tests existants fournissent les cas ; joué sur une copie pour ne pas troubler les tests qui comptent transactions et octets ; plus une séance de tous les genres dans un même historique | revue § 5 |
| D8 | yrs dans les tests | profil `dev` sans ses `debug_assert!`, optimisé : ce que la version livrée exécute | mesure : `ClientID::new` ne panique qu'en débogage |
| D9 | panique pendant une écriture | `Rescue` garde le `Doc` yrs hors de l'emprunt ; `WasmCoreDocument.write` rouvre le document à sa dernière écriture finie, historique vide | reste d'OS4 |
| D10 | accessibilité | arbre de Chromium, une règle (un contrôle a un nom), aucune dépendance | § 6, trou 10 ; `ok61-modale` |
| D11 | seuil de 2 s de `table_links.rs` | rapport de durées 1 000 / 8 000 ids ; la garde de charge Rust n'a plus d'appelant, retirée | § 6, fragile |

## Modules réutilisés
`isCorePanic` (`core/panic.ts`), `newPage`, `useTool`, `marquee` (`gestes.mjs`), `serve` (`commun.mjs`), `mock_builder` et `get_ipc_response` de Tauri (patron
d'OS4). Nouveau module : `undo_reload.rs` (`twin`, `check_step`) ; rien d'existant ne compare un document à sa relecture.

## Scénarios
S1 un nom d'essai mal écrit, un essai oublié, un rejeu interne : refusés. S2 `yrs` 0.28.1 remis : le banc rougit sans le test dédié à H1. S3 une
commande oubliée dans le manifeste : refusée par le contrôle et par la coque. S4 fichier coupé ou octet changé : jamais une panique. S5 panique
du cœur pendant une écriture : l'enregistrement marche. S6 un bouton sans nom : essai rouge.

## Hors périmètre
H12 (flèche coudée aux bouts confondus) panique encore : sert ici de preuve réelle, non corrigé. Boucle sans fin de yrs sur un `Y.Array` qui porte une
chaîne accentuée (fichier fabriqué). `oi68-cadres` : un toucher perdu, rouge deux fois de suite sur `main` le 24/12.
