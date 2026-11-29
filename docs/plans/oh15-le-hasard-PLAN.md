# OH15 — Le hasard (Dés, Tirage au sort, Roue) — plan d'exécution

> Exécution : étage 3 de nouvelle-feature — l'orchestrateur lit la table, une tâche = sa section.

| id | titre | dépend de | fichiers touchés | machine | worktree | subagent | modèle conseillé | preuve | scénario | section |
|----|-------|-----------|------------------|---------|----------|----------|------------------|--------|----------|---------|
| T1 | Cœur Rust : listes de noms `meta.nameLists`, `SetNameLists`, `BadNames` | — | `crates/roomboard-core/src/name_lists.rs` (neuf), `crates/roomboard-core/src/lib.rs`, `crates/roomboard-core/src/commands.rs`, `crates/roomboard-core/tests/compat_listes_oh15.rs` (neuf), `docs/essais/taille-wasm.md` | Mac (écriture) + VM (preuve) | partagé | concepteur-critique | Opus, effort high | VM : `cargo test -p roomboard-core --test compat_listes_oh15` → `test result: ok. 6 passed` (6 ≥ 1, `old_fixture_without_lists_resaves_identically` présent) ; `--test compat_grille_og72` → `1 passed` ; `name_lists::tests` → `test result: ok`, ≥ 3 passed ; `cargo fmt --check` et `clippy -D warnings` muets | S3 | #tache-t1 |
| T2 | Pont Wasm et deux cœurs TS (`nameLists()`, contrat) + `COMMAND_TYPES` | T1 | `crates/roomboard-wasm/src/lib.rs`, `apps/web/src/core/api.ts`, `apps/web/src/core/wasm-core.ts`, `apps/web/src/core/fake-core.ts`, `apps/web/src/core/wasm-core.contract.test.ts`, `apps/cli/src/ops.ts`, `apps/cli/src/ops.test.ts` | Mac + VM (Rust, Wasm) | partagé | concepteur-critique | Opus, effort high | VM : `cargo test -p roomboard-wasm name_lists` → `test result: ok. 2 passed` ; `TAILLES … principal=…` ; Mac : `ROOMBOARD_WASM_REQUIRED=1 npx vitest run src/core/wasm-core.contract.test.ts -t "OH15"` → `Tests  N passed`, N ≥ 7 (3 × 2 cœurs + 1 forme) ; `tsc --noEmit` web et cli sans sortie | S3 | #tache-t2 |
| T3 | Modules purs : hasard sans biais, découpe des noms, séance | T2 | `apps/web/src/chance/random.ts`, `random.test.ts`, `names.ts`, `names.test.ts`, `session.ts`, `session.test.ts` (tous neufs, dans `apps/web/src/chance/`) | Mac | partagé | implementeur-tdd | Sonnet, effort medium | Mac : `npx vitest run src/chance` → `Test Files  3 passed`, `Tests  N passed`, N ≥ 14, `rejette 0xFFFFFFFF pour n = 3` présent | S1, S3 | #tache-t3 |
| T4 | Cadre `ClassWindow`, styles, touches gardées en présentation | T3 | `apps/web/src/ui/ClassWindow.tsx` (neuf), `apps/web/src/ui/ClassWindow.test.tsx` (neuf), `apps/web/src/ui/chance.css` (neuf), `apps/web/src/app/present.ts`, `apps/web/src/app/present.test.ts`, `apps/web/src/ui/PresentLayer.tsx`, `apps/web/src/ui/PresentLayer.test.tsx` | Mac | partagé | implementeur-tdd | Sonnet, effort medium | Mac : `npx vitest run src/ui/ClassWindow.test.tsx src/app/present.test.ts src/ui/PresentLayer.test.tsx` → `Test Files  3 passed`, `ClassWindow` ≥ 7 tests, `OH15` présent dans present et PresentLayer | S2, S5 | #tache-t4 |
| T5 | Les Dés : fenêtre, pose du total, vignette, icônes | T4 | `apps/web/src/chance/place.ts` (neuf), `apps/web/src/chance/place.test.ts` (neuf), `apps/web/src/ui/DiceWindow.tsx` (neuf), `apps/web/src/ui/DiceWindow.test.tsx` (neuf), `apps/web/src/class-tools.ts`, `apps/web/src/class-tools.test.ts`, `apps/web/src/toolbar.ts`, `apps/web/src/app/toolbar-host.ts`, `apps/web/src/app/toolbar-host.test.ts`, `apps/web/src/ui/icons.ts`, `apps/web/src/ui/icons.test.ts`, `THIRD_PARTY_NOTICES.md`, `apps/web/src/ui/App.tsx`, `apps/web/src/profile-edit.test.ts`, `apps/web/src/ui/chance.css` | Mac | partagé | implementeur-tdd | Sonnet, effort medium | Mac : `npx vitest run src/chance/place.test.ts src/ui/DiceWindow.test.tsx src/class-tools.test.ts src/app/toolbar-host.test.ts src/ui/icons.test.ts src/profile-edit.test.ts src/ui/App.test.tsx src/engine/zone-s6-banc.test.ts` → `Test Files  8 passed`, `DiceWindow` ≥ 6 tests ; `tsc --noEmit -p apps/web` sans sortie | S1, S2 | #tache-t5 |
| T6 | Le Tirage au sort : fenêtre, listes écrites, vignette | T5 | `apps/web/src/ui/DrawWindow.tsx` (neuf), `apps/web/src/ui/DrawWindow.test.tsx` (neuf), `apps/web/src/class-tools.ts`, `apps/web/src/class-tools.test.ts`, `apps/web/src/toolbar.ts`, `apps/web/src/app/toolbar-host.ts`, `apps/web/src/app/toolbar-host.test.ts`, `apps/web/src/ui/icons.ts`, `apps/web/src/ui/icons.test.ts`, `apps/web/src/ui/App.tsx`, `apps/web/src/profile-edit.test.ts`, `apps/web/src/ui/chance.css`, `scripts/essais/oh12-outils-classe-navigateur.mjs` | Mac | partagé | concepteur-critique | Opus, effort high | Mac : `npx vitest run src/ui/DrawWindow.test.tsx src/class-tools.test.ts src/app/toolbar-host.test.ts src/ui/icons.test.ts src/profile-edit.test.ts src/ui/App.test.tsx` → `Test Files  6 passed`, `DrawWindow` ≥ 10 tests ; `tsc` sans sortie | S3, S4 | #tache-t6 |
| T7 | La Roue : affichage du tirage | T6 | `apps/web/src/ui/Wheel.tsx` (neuf), `apps/web/src/ui/Wheel.test.tsx` (neuf), `apps/web/src/ui/DrawWindow.tsx`, `apps/web/src/ui/DrawWindow.test.tsx`, `apps/web/src/ui/chance.css` | Mac | partagé | implementeur-tdd | Sonnet, effort medium | Mac : `npx vitest run src/ui/Wheel.test.tsx src/ui/DrawWindow.test.tsx` → `Test Files  2 passed`, `Wheel` ≥ 7 tests, `stopAngle` présent | S3, S4 | #tache-t7 |
| T8 | Aide (`?`), CLI (D15), note du format | T7 | `apps/web/src/ui/shortcuts.ts`, `apps/web/src/ui/shortcuts.test.ts`, `apps/web/src/ui/HelpPanel.tsx`, `apps/web/src/ui/HelpPanel.test.tsx`, `apps/cli/src/ops.ts`, `apps/cli/src/ops.test.ts`, `apps/cli/src/state.ts`, `apps/cli/src/main.ts`, `apps/cli/src/main.test.ts`, `apps/cli/src/formats.ts`, `apps/cli/src/formats.test.ts`, `scripts/essais/cli-essai.mjs` | Mac + VM (essai CLI) | partagé | implementeur-tdd | Sonnet, effort medium | Mac : `npx vitest run src/ui/shortcuts.test.ts src/ui/HelpPanel.test.tsx` → `2 passed` fichiers, `Le hasard` présent ; `cd apps/cli && ROOMBOARD_WASM_REQUIRED=1 npx vitest run src/ops.test.ts src/main.test.ts src/formats.test.ts` → `3 passed`, `OH15` présent ; VM : `node scripts/essais/cli-essai.mjs` → `ok — OH15` puis `CLI : OK` | S3, S5 | #tache-t8 |
| T9 | Essai navigateur, branchement `--e2e`, taille Wasm, captures | T8 | `scripts/essais/oh15-le-hasard-navigateur.mjs` (neuf), `scripts/verifier.sh`, `scripts/tests/verifier-e2e.test.sh`, `docs/essais/taille-wasm.md`, `docs/design/captures/outils-de-classe/le-hasard/` (neuf : `planche.png`, `des.png`, `tirage.png`, `roue.png`, `aide.png`) | VM (build) + Mac (essai) | partagé | implementeur-tdd | Sonnet, effort medium | Mac : `node scripts/essais/oh15-le-hasard-navigateur.mjs --dist … --captures …` → `oh15-le-hasard : OK`, ≥ 30 lignes `ok —`, 5 lignes `capture :` ; `oh12-outils-classe : OK` ; `bash scripts/tests/verifier-e2e.test.sh` → `verifier-e2e.test.sh : OK` ; VM : `TAILLES … principal=…`, marge ≥ 40 960 | S1, S2, S3, S4, S5 | #tache-t9 |

**Goal :** donner au tableau les Dés (O13), le Tirage au sort (O14) et la Roue, affichage du tirage (O15), jouables au
doigt puis au clavier, avec des listes de noms gardées dans le fichier du tableau (`meta.nameLists`).

**Architecture :** le cœur Rust garde les listes dans la racine `meta` (`Y.Array` de `Y.Map`, noms en `Any::Array`) et
les écrit par une commande en bloc `SetNameLists` (une étape d'annulation) ; le pont Wasm et le faux cœur suivent la
même règle, jouée par le contrat. L'interface ajoute deux fenêtres flottantes sur un cadre commun `ClassWindow`, montées
dans `.rb-stages`, nourries de modules purs (`chance/`) : hasard par `crypto.getRandomValues` avec rejet, découpe des
noms, état de séance par onglet (tirés jamais enregistrés).

**Tech Stack :** Rust (yrs 0.28, serde, wasm-bindgen), TypeScript, Solid 1.9, Vitest 4 (happy-dom), Playwright
(Chromium du Mac), CLI Node `apps/cli`.

**Spec :** `docs/plans/oh15-le-hasard-cadrage.md`

## Global Constraints

- GC1 — Les tâches s'exécutent l'une après l'autre : un seul sous-agent à la fois sur le Mac (8 Go).
- GC2 — Le Mac n'a ni `cargo` ni `wasm-pack`. Une tâche Rust s'écrit sur le Mac ; sa preuve se joue sur la VM : pousser la branche, puis `ssh vm-bureau 'cd ~/.cache/tmp/oh15-clone && git fetch -q && git checkout -q feat/oh15-le-hasard && git reset -q --hard origin/feat/oh15-le-hasard && export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH CARGO_BUILD_JOBS=2 CARGO_TARGET_DIR=$HOME/.cache/tmp/oh15-target && nice -n 19 cargo test -p roomboard-core <filtre>'` (même préfixe pour `cargo fmt --check`, `cargo clippy -p <crate> -- -D warnings`). Passages courts et rares : regrouper les commandes d'un même passage dans un seul `ssh`.
- GC3 — Modules Wasm : `ssh vm-bureau 'bash ~/.cache/tmp/oh15-wasm.sh'` les reconstruit dans le clone VM et imprime `TAILLES … principal=… formats=…` ; recopie sur le Mac : `scp -rq vm-bureau:.cache/tmp/oh15-clone/apps/web/src/wasm vm-bureau:.cache/tmp/oh15-clone/apps/web/src/wasm-formats /Users/jeromedenis/.cache/tmp/oh15-clone/apps/web/src/`. Ces dossiers sont ignorés par git : jamais ajoutés à un commit.
- GC4 — Preuve web sur le Mac en `nice -n 19` : `cd /Users/jeromedenis/.cache/tmp/oh15-clone/apps/web && nice -n 19 npx vitest run <fichiers>` ; types : `cd /Users/jeromedenis/.cache/tmp/oh15-clone && nice -n 19 npx tsc --noEmit -p apps/web`. Motif d'échec : `FAIL `, `error TS`, `test result: FAILED`, `error[`, code non nul.
- GC5 — Chaque tâche finit par un commit : fichiers ajoutés **un par un** (`git -C /Users/jeromedenis/.cache/tmp/oh15-clone add <chemin>`), jamais `git add -A`, `.` ni `commit -a` ; auteur `jejeasterix` ; message anglais terminé par la ligne `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; puis `git push` **sans** `--force`. Aucun tag, aucune release.
- GC6 — Données d'élèves (cadrage #23) : aucun nom dans `console.*`, un avis, un message d'erreur (Rust ou TS), un attribut `data-*`, les réglages de l'appareil ni le stockage local. Seul endroit : `meta.nameLists`. La CLI n'imprime les noms que sous `state --names`.
- GC7 — Format (#3, #4) : `formatVersion` 1 et `schema` 1 inchangés ; jamais `Any::Map` ; aucune liste : clé `nameLists` absente.
- GC8 — Hasard (#12) : `crypto.getRandomValues` seul, entier sans biais par rejet ; aucun `Math.random` dans `apps/web/src/chance/` ni dans les fenêtres.
- GC9 — Règle de contact (carte d'impact, « Chantiers en cours ») : ajouts **en fin** de chaque liste ou table (`CLASS_TOOLS`, `ACTION_TABLE`, `ACTIONS`, `HostTargets`, `ICONS`, `ACTION_ICONS`, `COMMAND_TYPES`, union `Command`, `CoreDocument`, bloc `--e2e`, section de `taille-wasm.md`) ; dans `App.tsx`, un seul bloc `<Show>` en fin d'`extra` ; dans `crates/roomboard-wasm/src/lib.rs`, deux méthodes en fin d'`impl`.
- GC10 — Styles (#19, constat `rb.css:203`) : tout dans `apps/web/src/ui/chance.css`, cibles avec `var(--rb-btn-m)`, aucun `48px` en dur, rien dans `rb.css`. Îlot blanc, rayon 12, filet `#E0E0E8`, ombre modale.
- GC11 — Mouvement réduit (#18) : sous `prefers-reduced-motion: reduce`, aucun roulement ni rotation ; le résultat paraît aussitôt.
- GC12 — Libellés à l'écran : ceux du cadrage, mot pour mot (« Dés », « Tirage au sort », « Tirer », « Ne pas tirer deux fois le même », « Tous les noms sont sortis », « Recommencer », « Roue », « Liste », « Poser sur la page », « Nouvelle liste », « Supprimer la liste »).
- GC13 — Rapport de chaque tâche : une ligne `Réutilisation : appelé <module>` par ligne `Réutilise :` de sa section, ou `Réutilisation : écart — <pourquoi>`.

## Review Focus

- RF1 — Liste modifiée puis annulée (Ctrl+Z) : les tirés de cette liste repartent de zéro, aucun rang périmé ne désigne un autre élève (cadrage #9 « une modification de la liste remet les tirés à zéro », effet de bord « Annuler peut défaire une modification de liste »). Test : `session.test.ts` « follow : noms changés … » (T3) et `DrawWindow.test.tsx` « annuler une liste remet les tirés à zéro » (T6).
- RF2 — Ouvrir le Tirage sur un tableau sans liste ne crée aucune étape et ne rend pas l'onglet « modifié » (#7, #10 : la liste « Classe » paraît, rien n'est écrit avant un nom). Test : `DrawWindow.test.tsx` « ouvrir sans liste : aucune écriture » (T6).
- RF3 — Une ligne collée de plus de 80 caractères ou une 201ᵉ ligne : coupée et dite, sans erreur du cœur ; un nom fait d'espaces ou d'un `﻿` seul est retiré (#5, #11, H2-2). Tests : `names.test.ts` « coupe à 200 noms et 80 caractères » et « retire les lignes vides, d'espaces ou de BOM » (T3) ; contrat « refus BadNames » (T2).
- RF4 — Parité des deux cœurs sur les bornes et la longueur en caractères (accents, emoji comptés par point de code) et sur `nom vide` (`is_empty` des deux côtés, jamais `trim`) (#5, #8). Test : contrat « OH15 : refus BadNames … » joué sur les deux cœurs (T2), avec un nom de 80 « é » accepté et 81 refusé.
- RF5 — Fenêtre focalisée : P choisit le Stylo, Ctrl+Z annule, rien n'est collé sur la page par Ctrl+V (#21, S2, S4). Tests : `ClassWindow.test.tsx` « une touche non prise remonte à window » et « collage arrêté à la fenêtre » (T4).

---

<a id="tache-t1"></a>
### Tâche T1 — Cœur Rust : listes de noms `meta.nameLists`, `SetNameLists`, `BadNames`

**Objectif :** le document garde des listes de noms au niveau du tableau, écrites en bloc par `SetNameLists` (une étape,
mêmes listes : aucune), lues par `Document::name_lists()`, refusées sans écriture par `BadNames` ; un ancien fichier se
relit et se réenregistre à l'identique ; `extract` et `extract_page` n'emportent aucune liste (DA-1, DA-2).

**Fichiers :**
- Créer : `crates/roomboard-core/src/name_lists.rs`
- Modifier : `crates/roomboard-core/src/lib.rs` (une ligne `pub mod name_lists;`, ordre alphabétique après `pub mod model3d;`)
- Modifier : `crates/roomboard-core/src/commands.rs` : fin de l'enum `Command` (après `SetModel3dView { … }`, ligne ~412), fin de `CommandError` (après `MixedPages`, ligne ~464), `Display` (après le bras `MixedPages`, ligne ~537), aiguillage de `apply` (après le bras `Command::SetModel3dView`, ligne ~1203)
- Créer : `crates/roomboard-core/tests/compat_listes_oh15.rs`
- Modifier : `docs/essais/taille-wasm.md` (section OH15 neuve en fin de fichier, ligne « avant »)

**Interfaces :**
- Consomme : `Document::meta_ref()` (`document.rs:713`), `read()`, `transact_local()`, `done()`, `unchanged()` (`commands.rs:1783-1793`), `element::out_string`.
- Produit :
  - `pub struct NameListInput { pub id: String, pub title: String, pub names: Vec<String> }`
  - `pub struct NameListView { pub id: String, pub title: String, pub names: Vec<String> }` (`Serialize`, camelCase)
  - `pub const MAX_LISTS: usize = 20; MAX_NAMES: usize = 200; MAX_NAME_CHARS: usize = 80; MAX_TITLE_CHARS: usize = 60; NAME_LISTS_KEY: &str = "nameLists"`
  - `pub fn validate(lists: &[NameListInput]) -> Result<(), CommandError>`
  - `impl Document { pub fn name_lists(&self) -> Vec<NameListView>; pub(crate) fn cmd_set_name_lists(&mut self, lists: &[NameListInput]) -> Result<Change, CommandError> }`
  - `Command::SetNameLists { lists: Vec<NameListInput> }`, `CommandError::BadNames`, message exact : `listes de noms invalides (au plus 20 listes de 200 noms, noms non vides d'au plus 80 caractères sans saut de ligne, titres d'au plus 60 caractères, ids non vides et distincts)`
- Réutilise : `crates/roomboard-core/src/document.rs:713` — `Document::meta_ref(&self) -> &MapRef` (racine `meta`, précédent `meta.grid`).
- Réutilise : `crates/roomboard-core/src/commands.rs:37`, `:1783` — enum `Command`, `Document::done(Change) -> Change`, `Document::unchanged() -> Change`.

**Patron à ne pas reprendre (concepteur-critique) :**
- `transact_untracked` (`crates/roomboard-core/src/document.rs:619-622`) : hors historique ; le cadrage l'écarte (#6) — Annuler doit défaire une liste, et la version doit monter.
- `Any::Map` pour une liste (piège `yrs-any-map-octets-instables-au-rechargement`) : la forme est `Y.Map` par liste, `names` en `Any::Array`, comme `grid.rs:157-175` (écriture en bloc par `MapPrelim`/`ArrayPrelim`).
- `trim()` pour « nom vide » : le faux cœur ne l'enlèverait pas pareil (`﻿`) ; la règle est `is_empty()` exact.
- Chemin de référence : `crates/roomboard-core/src/commands.rs:2305-2333` (`cmd_set_grid` : valider sans transaction, comparer la vue, écrire en une transaction `local`, `done`).

**Test et commande bornée :** (préfixe VM de GC2, abrégé `VM…`)
`VM… nice -n 19 cargo test -p roomboard-core --test compat_listes_oh15 && nice -n 19 cargo test -p roomboard-core --test compat_grille_og72 && nice -n 19 cargo test -p roomboard-core --lib name_lists && cargo fmt -p roomboard-core --check && nice -n 19 cargo clippy -p roomboard-core -- -D warnings'`
Attendu : `test result: ok. 6 passed` (compat_listes_oh15, noms présents dont `old_fixture_without_lists_resaves_identically`), `test result: ok. 1 passed` (compat_grille_og72, à garder vert), `test result: ok. 3 passed` au moins (`name_lists::tests`), fmt et clippy sans sortie.

**Contraintes (recopiées) :**
- GC1 — Les tâches s'exécutent l'une après l'autre : un seul sous-agent à la fois sur le Mac (8 Go).
- GC2 — Le Mac n'a ni `cargo` ni `wasm-pack`. Une tâche Rust s'écrit sur le Mac ; sa preuve se joue sur la VM : pousser la branche, puis `ssh vm-bureau 'cd ~/.cache/tmp/oh15-clone && git fetch -q && git checkout -q feat/oh15-le-hasard && git reset -q --hard origin/feat/oh15-le-hasard && export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH CARGO_BUILD_JOBS=2 CARGO_TARGET_DIR=$HOME/.cache/tmp/oh15-target && nice -n 19 cargo test -p roomboard-core <filtre>'` (même préfixe pour `cargo fmt --check`, `cargo clippy -p <crate> -- -D warnings`). Passages courts et rares : regrouper les commandes d'un même passage dans un seul `ssh`.
- GC3 — Modules Wasm : `ssh vm-bureau 'bash ~/.cache/tmp/oh15-wasm.sh'` imprime `TAILLES … principal=… formats=…`.
- GC5 — Commit : fichiers ajoutés un par un, auteur `jejeasterix`, message anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, `git push` sans `--force`, aucun tag ni release.
- GC6 — Aucun nom d'élève dans un message d'erreur : `BadNames` ne cite rien.
- GC7 — `formatVersion` 1 et `schema` 1 inchangés ; jamais `Any::Map` ; aucune liste : clé `nameLists` absente.
- GC9 — Ajouts en fin d'enum `Command`, de `CommandError`, du `Display` et de l'aiguillage.
- GC13 — Rapport : `Réutilisation : appelé <module>` par ligne `Réutilise :`.

**Interdits :** `transact_untracked` ; monter `SCHEMA` ou `FORMAT_VERSION` ; toucher `copy.rs`, `history.rs`, `format/` ;
citer un nom dans un message, un `assert!` de message ou un `println!`.

**Critère « terminé » :** les cinq commandes VM passent dans un même `ssh` ; la ligne « avant » de `taille-wasm.md`
porte la valeur lue avant tout code ; commit poussé.

**Étapes :**

- [ ] **Étape 1 : taille Wasm avant tout code** (la branche ne porte que des documents)

```bash
git -C /Users/jeromedenis/.cache/tmp/oh15-clone push
ssh vm-bureau 'cd ~/.cache/tmp/oh15-clone && git fetch -q && git checkout -q feat/oh15-le-hasard && git reset -q --hard origin/feat/oh15-le-hasard && bash ~/.cache/tmp/oh15-wasm.sh' | grep TAILLES
```
Attendu : une ligne `TAILLES … principal=<P0> formats=<F0>`. Noter `P0` et `F0`.

- [ ] **Étape 2 : écrire le test d'intégration (rouge)** — `crates/roomboard-core/tests/compat_listes_oh15.rs`

```rust
//! OH15 (DA-1, DA-2) : listes de noms du tableau dans `meta.nameLists`. Un ancien fichier (sans liste) se relit vide et
//! se réenregistre à l'identique ; un fichier avec listes fait l'aller-retour ; `SetNameLists` est une étape ; un refus
//! n'écrit rien et ne cite aucun nom ; copier une page ou des éléments n'emporte aucune liste.
use roomboard_core::commands::{Command, CommandError};
use roomboard_core::document::Document;
use roomboard_core::format::{load, save, SaveMeta};
use roomboard_core::name_lists::NameListInput;

const OLD: &[u8] = include_bytes!("fixtures/grille-og72.roomboard");
const SOCLE: &[u8] = include_bytes!("fixtures/socle-v1.roomboard");

fn meta() -> SaveMeta {
    SaveMeta {
        app_version: "0.1.0".into(),
        now: "2026-11-29T00:00:00Z".into(),
        created: None,
    }
}

fn list(id: &str, title: &str, names: &[&str]) -> NameListInput {
    NameListInput {
        id: id.into(),
        title: title.into(),
        names: names.iter().map(|s| s.to_string()).collect(),
    }
}

fn set(d: &mut Document, lists: Vec<NameListInput>) -> Result<u64, CommandError> {
    d.apply(Command::SetNameLists { lists }).map(|c| c.version)
}

#[test]
fn old_fixture_without_lists_resaves_identically() {
    for bytes in [OLD, SOCLE] {
        let d = load(bytes).expect("load");
        assert!(d.name_lists().is_empty());
        assert!(save(&d, &meta()).expect("resave") == bytes, "ancien fichier réenregistré à l'identique");
    }
}

#[test]
fn lists_round_trip_with_duplicates_and_accents() {
    let mut d = Document::blank();
    let lists = vec![
        list("a", "Classe", &["Alice", "Bruno", "Chloé", "Lucas", "Lucas"]),
        list("b", "CM2 B", &["Zoé", "Élodie 🙂"]),
    ];
    set(&mut d, lists).expect("listes");
    let file = save(&d, &meta()).expect("save");
    let back = load(&file).expect("load");
    let v = back.name_lists();
    assert_eq!(v.len(), 2);
    assert_eq!(v[0].names, vec!["Alice", "Bruno", "Chloé", "Lucas", "Lucas"]);
    assert_eq!((v[1].id.as_str(), v[1].title.as_str()), ("b", "CM2 B"));
    assert!(save(&back, &meta()).expect("resave") == file, "octets stables au rechargement");
}

#[test]
fn set_name_lists_is_one_step_same_is_none_empty_removes() {
    let mut d = Document::blank();
    let v0 = d.version();
    let v1 = set(&mut d, vec![list("a", "Classe", &["Alice"])]).expect("liste");
    assert_eq!(v1, v0 + 1);
    assert!(d.can_undo());
    assert_eq!(set(&mut d, vec![list("a", "Classe", &["Alice"])]).expect("même"), v1, "mêmes listes : aucune étape");
    assert!(d.undo());
    assert!(d.name_lists().is_empty(), "annuler retire la liste");
    assert!(d.redo());
    assert_eq!(d.name_lists()[0].names, vec!["Alice"]);
    set(&mut d, vec![]).expect("vide");
    assert!(d.name_lists().is_empty());
}

#[test]
fn refusals_write_nothing_and_name_nobody() {
    let mut d = Document::blank();
    let v = d.version();
    let long = "é".repeat(81);
    let many: Vec<String> = (0..201).map(|i| format!("N{i}")).collect();
    let bad = vec![
        vec![list("a", "", &["Zoé-secret", ""])],
        vec![list("a", "", &[long.as_str()])],
        vec![list("a", "", &["Zoé-secret\nX"])],
        vec![NameListInput { id: "a".into(), title: String::new(), names: many }],
        vec![list("a", &"t".repeat(61), &["Zoé-secret"])],
        vec![list("a", "", &["Zoé-secret"]), list("a", "", &["Y"])],
        vec![list("", "", &["Zoé-secret"])],
        (0..21).map(|i| list(&format!("l{i}"), "", &[])).collect(),
    ];
    for lists in bad {
        let e = d.apply(Command::SetNameLists { lists }).expect_err("refus");
        assert_eq!(e, CommandError::BadNames);
        assert!(!e.to_string().contains("Zoé"), "le message ne cite aucun nom");
    }
    assert_eq!(d.version(), v);
    assert!(!d.can_undo());
    let ok = "é".repeat(80);
    set(&mut d, vec![list("a", &"t".repeat(60), &[ok.as_str()])]).expect("80 caractères acceptés");
}

#[test]
fn extract_and_extract_page_carry_no_lists() {
    let mut d = Document::blank();
    set(&mut d, vec![list("a", "Classe", &["Alice"])]).expect("liste");
    let p = d.page_ids()[0].clone();
    assert!(d.extract(&p, &[]).expect("extract").name_lists().is_empty());
    assert!(d.extract_page(&p).expect("extract_page").name_lists().is_empty());
}

#[test]
fn page_commands_keep_lists() {
    let mut d = Document::blank();
    set(&mut d, vec![list("a", "Classe", &["Alice"])]).expect("liste");
    let p = d.page_ids()[0].clone();
    d.apply(Command::add_page(Some(p))).expect("page");
    assert_eq!(d.name_lists()[0].names, vec!["Alice"], "une page ajoutée ne touche pas aux listes");
}
```
Note : `Command::add_page` est l'aide déjà employée par `compat_grille_og72.rs` (`Command::add_page(None)`) ; si sa
signature prend `Option<String>`, garder `Some(p)`, sinon passer `None`.

- [ ] **Étape 3 : pousser le test seul et le voir échouer**

```bash
git -C /Users/jeromedenis/.cache/tmp/oh15-clone add crates/roomboard-core/tests/compat_listes_oh15.rs
git -C /Users/jeromedenis/.cache/tmp/oh15-clone commit -m "test(oh15): name lists round trip and refusals (red)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git -C /Users/jeromedenis/.cache/tmp/oh15-clone push
```
Puis `VM… nice -n 19 cargo test -p roomboard-core --test compat_listes_oh15'` : attendu `error[E0432]: unresolved import `roomboard_core::name_lists`` (rouge).

- [ ] **Étape 4 : écrire `crates/roomboard-core/src/name_lists.rs`**

```rust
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
                        l.names.iter().map(|s| Any::String(s.as_str().into())).collect(),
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
            .map(|i| NameListInput { id: format!("l{i}"), title: "t".repeat(MAX_TITLE_CHARS), names: names.clone() })
            .collect();
        assert_eq!(validate(&lists), Ok(()));
        assert_eq!(validate(&[l("a", &["Lucas", "Lucas"])]), Ok(()), "doublons gardés");
    }

    #[test]
    fn validate_refuses_empty_name_but_not_spaces() {
        assert_eq!(validate(&[l("a", &[""])]), Err(CommandError::BadNames));
        assert_eq!(validate(&[l("a", &[" "])]), Ok(()), "règle is_empty, comme le faux cœur");
        assert_eq!(validate(&[l("a", &["a\rb"])]), Err(CommandError::BadNames));
    }

    #[test]
    fn read_is_tolerant() {
        let d = Document::blank();
        {
            let mut txn = d.transact_local();
            d.meta_ref().insert(&mut txn, NAME_LISTS_KEY, "pas une liste");
        }
        assert!(d.name_lists().is_empty());
    }
}
```

- [ ] **Étape 5 : brancher le module et la commande**

`crates/roomboard-core/src/lib.rs`, après `pub mod model3d;` :
```rust
pub mod name_lists;
```

`crates/roomboard-core/src/commands.rs` — fin de l'enum `Command`, juste avant sa `}` (après `SetModel3dView { … },`) :
```rust
    /// OH15 (DA-2) : listes de noms du tableau (`meta.nameLists`), remplacées en bloc ; une étape ; mêmes listes :
    /// aucune (D38) ; refus sans écriture : `BadNames`.
    SetNameLists {
        lists: Vec<crate::name_lists::NameListInput>,
    },
```
Fin de `CommandError` (après `MixedPages,`) :
```rust
    BadNames,
```
`Display`, après le bras `CommandError::MixedPages => …,` :
```rust
            CommandError::BadNames => write!(
                f,
                "listes de noms invalides (au plus 20 listes de 200 noms, noms non vides d'au plus 80 caractères sans saut de ligne, titres d'au plus 60 caractères, ids non vides et distincts)"
            ),
```
Aiguillage de `apply`, après le bras `Command::SetModel3dView { … } => self.cmd_set_model3d_view(…),` :
```rust
            Command::SetNameLists { lists } => self.cmd_set_name_lists(&lists),
```
Si le compilateur signale un `match` non exhaustif ailleurs sur `CommandError` ou `Command` (`git grep -n "CommandError::MixedPages =>" crates/`), ajouter le bras `BadNames` / `SetNameLists` à la même place, en fin.

- [ ] **Étape 6 : pousser et jouer la preuve sur la VM (un seul `ssh`)**

```bash
git -C /Users/jeromedenis/.cache/tmp/oh15-clone add crates/roomboard-core/src/name_lists.rs
git -C /Users/jeromedenis/.cache/tmp/oh15-clone add crates/roomboard-core/src/lib.rs
git -C /Users/jeromedenis/.cache/tmp/oh15-clone add crates/roomboard-core/src/commands.rs
git -C /Users/jeromedenis/.cache/tmp/oh15-clone commit -m "feat(oh15): board name lists in meta.nameLists with SetNameLists

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git -C /Users/jeromedenis/.cache/tmp/oh15-clone push
```
Puis la commande bornée de la section. Attendu : `6 passed`, `1 passed`, `3 passed`, aucune sortie de fmt ni clippy.
Un échec : corriger, commit `fix(oh15): …`, repousser, rejouer (un passage de plus au plus).

- [ ] **Étape 7 : ligne « avant » de la taille Wasm** — fin de `docs/essais/taille-wasm.md` :

```markdown
## OH15 (le hasard : listes de noms, 2026-11-29)

Taille lue par `~/.cache/tmp/oh15-wasm.sh` (VM), sorties `-Oz`, plafonds de `scripts/verifier.sh`.

| Module | Avant (branche sans code, octets) | Après OH15 (octets) | Écart | Plafond | Marge |
|---|---|---|---|---|---|
| Principal | <P0> | à relever (T9) | — | 1 572 864 | — |
| Formats | <F0> | à relever (T9) | — | 3 145 728 | — |
```
(remplacer `<P0>`, `<F0>` par les valeurs de l'étape 1, écrites avec des espaces fines comme les sections voisines).

- [ ] **Étape 8 : commit et push**

```bash
git -C /Users/jeromedenis/.cache/tmp/oh15-clone add docs/essais/taille-wasm.md
git -C /Users/jeromedenis/.cache/tmp/oh15-clone commit -m "docs(oh15): wasm size before the chance tools

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git -C /Users/jeromedenis/.cache/tmp/oh15-clone push
```
Rapport : les sorties `test result:` lues, `TAILLES` avant, et `Réutilisation : appelé document.rs meta_ref`, `Réutilisation : appelé commands.rs done/unchanged`.

---

<a id="tache-t2"></a>
### Tâche T2 — Pont Wasm et deux cœurs TS (`nameLists()`, contrat) + `COMMAND_TYPES`

**Objectif :** `SetNameLists` et `nameLists()` existent sur les deux cœurs (Wasm et faux cœur) avec la même règle, le
même message et le même aller-retour, joués par le contrat ; la CLI connaît la commande (sinon `ALL_COMMANDS` casse `tsc`).

**Fichiers :**
- Modifier : `crates/roomboard-wasm/src/lib.rs` : `use` (en tête), aide `name_lists_input` (après `cell_of`, ligne ~111), deux méthodes en fin du premier `#[wasm_bindgen] impl Document` (après `version()`, ligne ~1906), `set_name_lists_inner` en fin du second `impl Document` (après `redo_inner`, ligne ~2891), deux tests dans `mod tests`
- Modifier : `apps/web/src/core/api.ts` : type `NameList` et constantes (en fin de fichier), union `Command` (dernier membre), `CoreDocument` (dernier membre)
- Modifier : `apps/web/src/core/wasm-core.ts` : cas `SetNameLists` (après `case "Ungroup"`, ligne 628), méthode `nameLists()` (après `saveGridParts`, ligne ~890)
- Modifier : `apps/web/src/core/fake-core.ts` : `State` (ligne 231), `clone` (ligne 448), cas `SetNameLists` (après `case "Ungroup"`), `nameLists()`, `save()` (ligne 2945), `loadFake` (ligne 3396)
- Modifier : `apps/web/src/core/wasm-core.contract.test.ts` (blocs OH15 en fin de fichier)
- Modifier : `apps/cli/src/ops.ts` (`"SetNameLists"` en fin de `COMMAND_TYPES`), `apps/cli/src/ops.test.ts` (49 → 50)

**Interfaces :**
- Consomme (T1) : `roomboard_core::name_lists::NameListInput`, `Document::name_lists() -> Vec<NameListView>`, `Command::SetNameLists { lists }`, `CommandError::BadNames` et son message exact.
- Produit :
  - Wasm : `set_name_lists(&mut self, ids: Vec<String>, titles: Vec<String>, counts: Vec<u32>, names: Vec<String>) -> Result<JsValue, JsError>`, `name_lists(&self) -> Result<JsValue, JsError>`, `set_name_lists_inner(&mut self, lists: Vec<NameListInput>) -> Result<Change, CommandError>`.
  - TS (`api.ts`) : `export interface NameList { readonly id: string; readonly title: string; readonly names: readonly string[] }` ; `MAX_NAME_LISTS = 20`, `MAX_NAMES = 200`, `MAX_NAME_CHARS = 80`, `MAX_LIST_TITLE_CHARS = 60` ; `BAD_NAMES_MESSAGE` (texte exact de T1) ; membre `{ readonly type: "SetNameLists"; readonly lists: readonly NameList[] }` ; `CoreDocument.nameLists(): readonly NameList[]`.
- Réutilise : `apps/web/src/core/api.ts:181`, `:494` — union `Command`, interface `CoreDocument` (étendues en fin).
- Réutilise : `apps/web/src/core/wasm-core.ts:719` — patron `SetGrid` (arguments à plat), `toChange`, `isRecord`.
- Réutilise : `apps/web/src/core/fake-core.ts:2284` — `this.step(mutate, true)`, `this.unchanged()`, `State.pageGrid` (patron d'un champ du document hors page).
- Réutilise : `crates/roomboard-wasm/src/lib.rs:1002`, `:1038` — patron `set_grid` (vecteurs à plat, `change_js`, `cmd_err`, `to_js`).

**Patron à ne pas reprendre (concepteur-critique) :**
- `json()` du faux cœur (`apps/web/src/core/fake-core.ts:2927-2933`) est commun au document **et au fragment** : y mettre les listes les ferait partir dans un `.rbitem`. Les listes vont dans `save()` seul.
- `trim()` côté TS pour « nom vide » : règle `n === ""` exacte (parité avec `is_empty`).
- `l.length` d'une chaîne JS (unités UTF-16) : compter `[...s].length` (points de code, comme `chars().count()`).
- Chemin de référence : `apps/web/src/core/fake-core.ts:2332-2364` (`ApplyGrid` : validation, `unchanged`, `step(…, true)` sans page rendue).

**Test et commande bornée :**
- VM : `VM… nice -n 19 cargo test -p roomboard-wasm name_lists && cargo fmt -p roomboard-wasm --check && nice -n 19 cargo clippy -p roomboard-wasm -- -D warnings' && ssh vm-bureau 'bash ~/.cache/tmp/oh15-wasm.sh' | grep TAILLES` → `test result: ok. 2 passed`, fmt et clippy muets, une ligne `TAILLES`.
- Mac : `cd /Users/jeromedenis/.cache/tmp/oh15-clone/apps/web && ROOMBOARD_WASM_REQUIRED=1 nice -n 19 npx vitest run src/core/wasm-core.contract.test.ts -t "OH15"` → `Tests  N passed`, N ≥ 7 ; `cd /Users/jeromedenis/.cache/tmp/oh15-clone/apps/cli && nice -n 19 npx vitest run src/ops.test.ts` → `passed`, `50 commandes` présent ; `nice -n 19 npx tsc --noEmit -p apps/web && nice -n 19 npx tsc --noEmit -p apps/cli` sans sortie.

**Contraintes (recopiées) :**
- GC1 — Une tâche à la fois, un seul sous-agent sur le Mac (8 Go).
- GC2 — Rust écrit sur le Mac, prouvé sur la VM par `ssh vm-bureau 'cd ~/.cache/tmp/oh15-clone && git fetch -q && git checkout -q feat/oh15-le-hasard && git reset -q --hard origin/feat/oh15-le-hasard && export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH CARGO_BUILD_JOBS=2 CARGO_TARGET_DIR=$HOME/.cache/tmp/oh15-target && nice -n 19 cargo test -p <crate> <filtre>'` ; passages courts et rares, groupés.
- GC3 — `ssh vm-bureau 'bash ~/.cache/tmp/oh15-wasm.sh'` (`TAILLES …`) puis `scp -rq vm-bureau:.cache/tmp/oh15-clone/apps/web/src/wasm vm-bureau:.cache/tmp/oh15-clone/apps/web/src/wasm-formats /Users/jeromedenis/.cache/tmp/oh15-clone/apps/web/src/` ; jamais commités.
- GC4 — Preuve web sur le Mac en `nice -n 19` (`npx vitest run <fichiers>`, `npx tsc --noEmit -p apps/web`).
- GC5 — Commit : fichiers un par un, auteur `jejeasterix`, message anglais + `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, `git push` sans `--force`.
- GC6 — Aucun nom dans un message d'erreur ou un `console.*` (`BAD_NAMES_MESSAGE` ne cite rien).
- GC7 — Format inchangé ; aucune liste : clé absente (`save()` du faux cœur n'écrit `nameLists` que s'il y en a).
- GC9 — Ajouts en fin d'union `Command`, de `CoreDocument`, de `COMMAND_TYPES`, deux méthodes en fin d'`impl` Wasm.
- GC13 — Rapport : `Réutilisation : …` par ligne `Réutilise :`.

**Interdits :** mettre `nameLists` dans `json()` du faux cœur ; `cmd.lists ?? []` (effacerait les listes sur une ligne
brute sans `lists`) ; changer `CHANGE` ou `toChange`.

**Critère « terminé » :** contrat OH15 vert sur les deux cœurs avec `ROOMBOARD_WASM_REQUIRED=1`, tests Rust Wasm verts,
`tsc` web et cli muets, commit poussé.

**Étapes :**

- [ ] **Étape 1 : modules Wasm présents sur le Mac** (pour `tsc` et le contrat)

```bash
test -f /Users/jeromedenis/.cache/tmp/oh15-clone/apps/web/src/wasm/roomboard_wasm.d.ts || scp -rq vm-bureau:.cache/tmp/oh15-clone/apps/web/src/wasm vm-bureau:.cache/tmp/oh15-clone/apps/web/src/wasm-formats /Users/jeromedenis/.cache/tmp/oh15-clone/apps/web/src/
```

- [ ] **Étape 2 : écrire le contrat (rouge)** — fin de `apps/web/src/core/wasm-core.contract.test.ts` ; ajouter `BAD_NAMES_MESSAGE` et `type NameList` à l'import de `./api` en tête.

```ts
// OH15 (DA-1, DA-2) : listes de noms du tableau, à parité, fausse liaison et vrai module.
describe("contrôle de forme OH15 (SetNameLists)", () => {
  it("OH15 : SetNameLists : listes à plat dans l'ordre de la liaison (ids, titres, comptes, noms)", () => {
    const drift = { pages: ["p1"], ids: [], full: false, version: 1 };
    const calls: unknown[][] = [];
    const doc = { set_name_lists: (...args: unknown[]): unknown => { calls.push(args); return drift; } };
    const stub = { Document: { blank: () => doc, load: () => doc }, StrokeBuilder: class {}, version: () => "factice" };
    const d = createWasmCore(stub as unknown as WasmModule).blank();
    expect(() => d.apply({ type: "SetNameLists", lists: [{ id: "a", title: "Classe", names: ["Alice", "Bruno"] }, { id: "b", title: "", names: [] }] })).toThrow("Change invalide");
    expect(calls).toEqual([[["a", "b"], ["Classe", ""], new Uint32Array([2, 0]), ["Alice", "Bruno"]]]);
  });
});

const OH15_LISTS: readonly NameList[] = [
  { id: "a", title: "Classe", names: ["Alice", "Bruno", "Chloé", "Lucas", "Lucas"] },
  { id: "b", title: "CM2 B", names: ["Zoé", "Élodie 🙂"] },
];

describe.each(factories)("contrat OH15 (listes de noms) : $name", ({ f }) => {
  it("OH15 : SetNameLists : une étape ; mêmes listes : aucune ; annuler les retire ; vide les retire", () => {
    const d = f.blank();
    expect(d.nameLists()).toEqual([]);
    const v = d.version();
    const c = d.apply({ type: "SetNameLists", lists: OH15_LISTS });
    expect(c.version).toBe(v + 1);
    expect(d.canUndo()).toBe(true);
    expect(d.nameLists()).toEqual(OH15_LISTS);
    unchanged(d, () => d.apply({ type: "SetNameLists", lists: OH15_LISTS }));
    d.undo();
    expect(d.nameLists()).toEqual([]);
    d.redo();
    expect(d.nameLists()).toEqual(OH15_LISTS);
    d.apply({ type: "SetNameLists", lists: [] });
    expect(d.nameLists()).toEqual([]);
  });

  it("OH15 : aller-retour save/load, doublons et accents gardés ; extract et saveFragment n'emportent rien", () => {
    const d = f.blank();
    d.apply({ type: "SetNameLists", lists: OH15_LISTS });
    const back = f.load(d.save("2026-11-29T08:00:00.000Z", "0.0.0"));
    expect(back.nameLists()).toEqual(OH15_LISTS);
    const p = first(d);
    const frag = d.extract(p, []);
    expect(frag.nameLists()).toEqual([]);
    expect(f.loadFragment(frag.saveFragment("2026-11-29T08:00:00.000Z", "0.0.0", "x")).nameLists()).toEqual([]);
  });

  it("OH15 : refus BadNames sans écriture, message sans nom ; 80 « é » acceptés, 81 refusés", () => {
    const d = f.blank();
    const bad: (readonly NameList[])[] = [
      [{ id: "a", title: "", names: ["Zoé-secret", ""] }],
      [{ id: "a", title: "", names: ["é".repeat(81)] }],
      [{ id: "a", title: "", names: ["Zoé-secret\nX"] }],
      [{ id: "a", title: "", names: Array.from({ length: 201 }, (_, i) => `N${i}`) }],
      [{ id: "a", title: "t".repeat(61), names: ["Zoé-secret"] }],
      [{ id: "a", title: "", names: ["Zoé-secret"] }, { id: "a", title: "", names: [] }],
      [{ id: "", title: "", names: ["Zoé-secret"] }],
      Array.from({ length: 21 }, (_, i) => ({ id: `l${i}`, title: "", names: [] })),
    ];
    unchanged(d, () => {
      for (const lists of bad) {
        const m = messageOf(() => d.apply({ type: "SetNameLists", lists }));
        expect(m).toBe(BAD_NAMES_MESSAGE);
        expect(m).not.toContain("Zoé");
      }
    });
    d.apply({ type: "SetNameLists", lists: [{ id: "a", title: "t".repeat(60), names: ["é".repeat(80), " "] }] });
    expect(d.nameLists()[0]!.names).toEqual(["é".repeat(80), " "]);
  });
});
```
Si `loadFragment` porte une autre signature dans `CoreFactory` (`git grep -n "loadFragment" apps/web/src/core/api.ts`), l'appeler telle quelle.

Run : `cd /Users/jeromedenis/.cache/tmp/oh15-clone/apps/web && nice -n 19 npx vitest run src/core/wasm-core.contract.test.ts -t "OH15"` → attendu FAIL (`nameLists is not a function` ou erreur de type).

- [ ] **Étape 3 : `api.ts`**

Remplacer le dernier membre de l'union :
```ts
  | { readonly type: "Ungroup"; readonly ids: readonly string[] }
  /** OH15 (DA-2) : listes de noms du tableau (`meta.nameLists`), remplacées en bloc ; une étape ; mêmes listes : aucune
   *  (D38) ; refus sans écriture : `BAD_NAMES_MESSAGE`. */
  | { readonly type: "SetNameLists"; readonly lists: readonly NameList[] };
```
Dernier membre de `CoreDocument` (après `saveGridParts(…)`) :
```ts
  /** OH15 (DA-2) : listes de noms du tableau, dans l'ordre du document ; aucune : []. */
  nameLists(): readonly NameList[];
```
Fin de fichier :
```ts
/** OH15 (DA-1) : liste de noms du tableau (`meta.nameLists`) ; noms dans l'ordre, doublons gardés. Données d'élèves :
 *  jamais dans un message, un attribut `data-*` ou un journal. */
export interface NameList { readonly id: string; readonly title: string; readonly names: readonly string[] }
export const MAX_NAME_LISTS = 20;
export const MAX_NAMES = 200;
/** En points de code (`[...s].length`, comme `chars().count()` du cœur). */
export const MAX_NAME_CHARS = 80;
export const MAX_LIST_TITLE_CHARS = 60;
export const BAD_NAMES_MESSAGE =
  "listes de noms invalides (au plus 20 listes de 200 noms, noms non vides d'au plus 80 caractères sans saut de ligne, titres d'au plus 60 caractères, ids non vides et distincts)";
```

- [ ] **Étape 4 : `fake-core.ts`**

`State` (ligne 231) :
```ts
interface State { readonly pages: FakePage[]; readonly assets: Map<string, unknown>; pageGrid?: GridView | null; nameLists?: readonly NameList[] }
```
`clone` (ligne 448), dernière ligne de l'objet :
```ts
  ...(s.nameLists === undefined ? {} : { nameLists: s.nameLists }),
```
Aides, près de `validGrid` (fin de fichier) :
```ts
/** OH15 : même règle que `name_lists::validate` du cœur : `n === ""` (jamais `trim`), longueur en points de code. */
const codePoints = (s: string): number => [...s].length;
export function validNameLists(lists: readonly NameList[]): boolean {
  if (!Array.isArray(lists) || lists.length > MAX_NAME_LISTS) return false;
  const ids = new Set<string>();
  for (const l of lists) {
    if (typeof l?.id !== "string" || typeof l.title !== "string" || !Array.isArray(l.names)) return false;
    if (l.id === "" || ids.has(l.id) || codePoints(l.title) > MAX_LIST_TITLE_CHARS || l.names.length > MAX_NAMES) return false;
    ids.add(l.id);
    for (const n of l.names) if (typeof n !== "string" || n === "" || codePoints(n) > MAX_NAME_CHARS || /[\r\n]/.test(n)) return false;
  }
  return true;
}
const sameNameLists = (a: readonly NameList[], b: readonly NameList[]): boolean =>
  a.length === b.length && a.every((x, i) => x.id === b[i]!.id && x.title === b[i]!.title && x.names.length === b[i]!.names.length && x.names.every((n, k) => n === b[i]!.names[k]));
/** Lecture tolérante (comme `name_lists::read`) : entrée sans id non vide absente ; titre absent vide ; nom non chaîne absent. */
function readNameLists(raw: unknown): NameList[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((x): NameList[] =>
    isRecord(x) && typeof x["id"] === "string" && x["id"] !== ""
      ? [{ id: x["id"], title: typeof x["title"] === "string" ? x["title"] : "", names: Array.isArray(x["names"]) ? x["names"].filter((n): n is string => typeof n === "string") : [] }]
      : [],
  );
}
```
Cas, après `case "Ungroup": { … }` :
```ts
      case "SetNameLists": {
        // Ordre du cœur : BadNames sans écriture, puis mêmes listes : aucune étape (D38) ; une étape sans page rendue.
        if (!validNameLists(cmd.lists)) throw new Error(BAD_NAMES_MESSAGE);
        if (sameNameLists(this.state.nameLists ?? [], cmd.lists)) return this.unchanged();
        const lists = cmd.lists.map((l) => ({ id: l.id, title: l.title, names: [...l.names] }));
        return this.step((s) => {
          if (lists.length === 0) delete s.nameLists;
          else s.nameLists = lists;
          return { pages: [], ids: [], removed: [] };
        }, true);
      }
```
Méthode, près de `saveGridParts` :
```ts
  nameLists(): readonly NameList[] { return (this.state.nameLists ?? []).map((l) => ({ ...l, names: [...l.names] })); }
```
`save()` (le document seul, jamais le fragment) :
```ts
  save(now: string, appVersion: string): Uint8Array {
    const lists = this.state.nameLists;
    return new TextEncoder().encode(JSON.stringify({ ...this.json(now, appVersion), ...(lists === undefined ? {} : { nameLists: lists }) }));
  }
```
`loadFake` (ligne 3396-3397) :
```ts
  const pageGrid = gridView(raw["pageGrid"] ?? null);
  const nameLists = expected === "document" ? readNameLists(raw["nameLists"]) : [];
  return new FakeDocument({ pages, assets, ...(pageGrid === null ? {} : { pageGrid }), ...(nameLists.length === 0 ? {} : { nameLists }) });
```
Importer `BAD_NAMES_MESSAGE`, `MAX_LIST_TITLE_CHARS`, `MAX_NAME_CHARS`, `MAX_NAME_LISTS`, `MAX_NAMES`, `type NameList` depuis `./api`.
Vérifier que `extract`, `extractPage` et `fromPdfPages` construisent un `State` sans `nameLists` (ils le font : `new FakeDocument({ pages, assets })`).

- [ ] **Étape 5 : `wasm-core.ts`**

Après `case "Ungroup": …` :
```ts
      case "SetNameLists": {
        const ls = cmd.lists;
        return toChange(this.d.set_name_lists(ls.map((l) => l.id), ls.map((l) => l.title), new Uint32Array(ls.map((l) => l.names.length)), ls.flatMap((l) => [...l.names])));
      }
```
Après `saveGridParts(…) { … }` :
```ts
  nameLists(): readonly NameList[] {
    const v: unknown = this.d.name_lists();
    if (!Array.isArray(v)) throw new Error("NameList invalide");
    return v.map((x: unknown) => {
      const names = isRecord(x) ? x["names"] : undefined;
      if (!isRecord(x) || typeof x["id"] !== "string" || typeof x["title"] !== "string" || !Array.isArray(names) || !names.every((n: unknown) => typeof n === "string")) {
        throw new Error("NameList invalide");
      }
      return { id: x["id"], title: x["title"], names: names as string[] };
    });
  }
```
Importer `type NameList` depuis `./api`.

- [ ] **Étape 6 : liaison Wasm** — `crates/roomboard-wasm/src/lib.rs`

En tête, après `use roomboard_core::model3d::Model3dFormat;` :
```rust
use roomboard_core::name_lists::NameListInput;
```
Après `fn cell_of(…) { … }` :
```rust
/// OH15 (DA-2) : listes à plat (patron `set_grid`) : la liste `i` a `ids[i]`, `titles[i]` et les `counts[i]` noms pris à
/// la suite dans `names` ; longueurs incohérentes ou somme qui déborde : `BadNames`.
fn name_lists_input(
    ids: Vec<String>,
    titles: Vec<String>,
    counts: &[u32],
    names: Vec<String>,
) -> Result<Vec<NameListInput>, CommandError> {
    let total = counts
        .iter()
        .try_fold(0usize, |a, &c| a.checked_add(c as usize));
    if ids.len() != titles.len() || ids.len() != counts.len() || total != Some(names.len()) {
        return Err(CommandError::BadNames);
    }
    let mut rest = names.into_iter();
    Ok(ids
        .into_iter()
        .zip(titles)
        .zip(counts)
        .map(|((id, title), &n)| NameListInput {
            id,
            title,
            names: rest.by_ref().take(n as usize).collect(),
        })
        .collect())
}
```
Fin du premier `#[wasm_bindgen] impl Document`, après `pub fn version(&self) -> f64 { … }` :
```rust
    /// OH15 (DA-2) : remplace les listes de noms du tableau ; forme : `name_lists_input`.
    pub fn set_name_lists(
        &mut self,
        ids: Vec<String>,
        titles: Vec<String>,
        counts: Vec<u32>,
        names: Vec<String>,
    ) -> Result<JsValue, JsError> {
        let lists = name_lists_input(ids, titles, &counts, names).map_err(cmd_err)?;
        change_js(self.set_name_lists_inner(lists))
    }

    /// OH15 : `[{ id, title, names }]`, dans l'ordre du document.
    pub fn name_lists(&self) -> Result<JsValue, JsError> {
        to_js(&self.core.name_lists())
    }
```
Fin du second `impl Document`, après `pub fn redo_inner(&mut self) -> Change { … }` :
```rust
    pub fn set_name_lists_inner(
        &mut self,
        lists: Vec<NameListInput>,
    ) -> Result<Change, CommandError> {
        self.run(Command::SetNameLists { lists })
    }
```
Dans `mod tests` :
```rust
    #[test]
    fn name_lists_input_reads_counts_and_rejects_inconsistent_lengths() {
        let v = name_lists_input(
            vec!["a".into(), "b".into()],
            vec!["Classe".into(), String::new()],
            &[2, 0],
            vec!["Alice".into(), "Bruno".into()],
        )
        .expect("listes");
        assert_eq!(v[0].names, vec!["Alice", "Bruno"]);
        assert!(v[1].names.is_empty());
        assert_eq!(
            name_lists_input(vec!["a".into()], vec![String::new()], &[3], vec!["A".into()]),
            Err(CommandError::BadNames)
        );
        assert_eq!(
            name_lists_input(vec!["a".into()], vec![], &[0], vec![]),
            Err(CommandError::BadNames)
        );
    }

    #[test]
    fn set_name_lists_inner_round_trip() {
        let mut d = Document::blank();
        let lists = vec![NameListInput { id: "a".into(), title: "Classe".into(), names: vec!["Alice".into()] }];
        let c = d.set_name_lists_inner(lists).expect("listes");
        assert!(c.version > 0);
        assert_eq!(d.core.name_lists()[0].names, vec!["Alice"]);
    }
```

- [ ] **Étape 7 : CLI** — `apps/cli/src/ops.ts`, dernière ligne de `COMMAND_TYPES` :
```ts
  "SetLinePoints", "AddLinked", "ShapeToPolygon", "Rotate", "SetShapeLabel", "SetNameLists",
```
`apps/cli/src/ops.test.ts` (ligne 44-47) :
```ts
  it("COMMAND_TYPES couvre les 50 commandes de Command, sans doublon (Arrange d'OG23, les quatre du Tableau d'OG26, ShapeToPolygon du lot 2a, les deux du Tableau d'OG32, Rotate et SetShapeLabel d'OG33, ApplyGrid d'OG72, SetNameLists d'OH15 comprises)", () => {
    expect(ALL_COMMANDS).toBe(true);
    expect(new Set(COMMAND_TYPES).size).toBe(50);
  });
```

- [ ] **Étape 8 : commit, push, preuve VM, recopie, preuve Mac**

```bash
cd /Users/jeromedenis/.cache/tmp/oh15-clone
for f in crates/roomboard-wasm/src/lib.rs apps/web/src/core/api.ts apps/web/src/core/wasm-core.ts apps/web/src/core/fake-core.ts apps/web/src/core/wasm-core.contract.test.ts apps/cli/src/ops.ts apps/cli/src/ops.test.ts; do git add "$f"; done
git commit -m "feat(oh15): name lists through the wasm bridge and the fake core, at parity

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git push
```
Puis la commande VM de la section, la recopie de GC3 (scp), puis les commandes Mac de la section. Attendu : `2 passed`
(Rust), `TAILLES …` (noter `P1`), `Tests  N passed` N ≥ 7 avec `ROOMBOARD_WASM_REQUIRED=1`, `tsc` muets.
Rapport : sorties lues, `TAILLES`, et une ligne `Réutilisation :` par ligne `Réutilise :`.

---

<a id="tache-t3"></a>
### Tâche T3 — Modules purs : hasard sans biais, découpe des noms, séance

**Objectif :** trois modules sans DOM : `random.ts` (entier sans biais par rejet, source injectable), `names.ts`
(liste tapée ou collée → noms bornés), `session.ts` (tirés, nombre de dés, vue, liste choisie, places : mémoire de
l'onglet, jamais enregistrée) (DA-3, #9, #11, #12, #14).

**Fichiers :**
- Créer : `apps/web/src/chance/random.ts`, `apps/web/src/chance/random.test.ts`
- Créer : `apps/web/src/chance/names.ts`, `apps/web/src/chance/names.test.ts`
- Créer : `apps/web/src/chance/session.ts`, `apps/web/src/chance/session.test.ts`

**Interfaces :**
- Consomme (T2) : `MAX_NAMES`, `MAX_NAME_CHARS` de `apps/web/src/core/api.ts`.
- Produit :
  - `type RandomSource = () => number` ; `cryptoSource(c?: Pick<Crypto, "getRandomValues">): RandomSource` ; `randomInt(n: number, src: RandomSource): number` ; `rollDice(count: number, src: RandomSource): number[]` ; `drawIndex(pool: readonly number[], src: RandomSource): number`
  - `parseNames(text: string): { names: string[]; cut: boolean }` ; `namesText(names: readonly string[]): string` ; `appendNames(current: readonly string[], text: string): { names: string[]; cut: boolean }`
  - `type ChanceKind = "dice" | "draw"` ; `type DrawView = "list" | "wheel"` ; `MIN_DICE = 1`, `MAX_DICE = 6`, `START_DICE = 2` ; `interface ChanceSession { drawn(listId): ReadonlySet<number>; markDrawn(listId, i): void; reset(listId): void; follow(listId, names): void; diceCount(): number; setDiceCount(n): void; view(): DrawView; setView(v): void; listId(): string | null; setListId(id): void; place(kind): Point | null; setPlace(kind, p): void }` ; `createChanceSession(): ChanceSession`
- Réutilise : aucun module existant (« hasard sans biais », « découper une liste collée », « état de séance » : nouveaux modules du cadrage) ; type `Point` de `apps/web/src/ui/island-place.ts:11`.

**Test et commande bornée :** `cd /Users/jeromedenis/.cache/tmp/oh15-clone/apps/web && nice -n 19 npx vitest run src/chance` → `Test Files  3 passed (3)`, `Tests  N passed`, N ≥ 14, nom `rejette 0xFFFFFFFF pour n = 3` présent.

**Contraintes (recopiées) :**
- GC1 — Une tâche à la fois, un seul sous-agent sur le Mac (8 Go).
- GC4 — Preuve sur le Mac en `nice -n 19` (`npx vitest run <fichiers>`).
- GC5 — Commit : fichiers un par un, auteur `jejeasterix`, message anglais + `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, `git push` sans `--force`.
- GC6 — Aucun nom dans un `console.*` ou un message d'erreur (le `RangeError` de `randomInt` ne cite qu'un nombre).
- GC8 — `crypto.getRandomValues` seul, rejet ; aucun `Math.random` dans `apps/web/src/chance/`.
- GC13 — Rapport : `Réutilisation : écart — aucun module existant (nouveaux modules du cadrage)`.

**Interdits :** `Math.random` ; `localStorage` ou réglages pour les tirés ; un import de Solid ailleurs que dans `session.ts`.

**Critère « terminé » :** `npx vitest run src/chance` vert (N ≥ 14) ; `git grep -n "Math.random" apps/web/src/chance` vide ; commit poussé.

**Étapes :**

- [ ] **Étape 1 : tests (rouges)**

`apps/web/src/chance/random.test.ts` :
```ts
import { describe, expect, it } from "vitest";
import { cryptoSource, drawIndex, randomInt, rollDice, type RandomSource } from "./random";

/** Suite injectée ; épuisée : erreur (aucune boucle sans fin dans un test). */
const seq = (...xs: number[]): RandomSource => {
  let i = 0;
  return () => {
    if (i >= xs.length) throw new Error("suite épuisée");
    return xs[i++]!;
  };
};

describe("chance/random (DA-3)", () => {
  it("rejette 0xFFFFFFFF pour n = 3 (au-delà de la limite floor(2^32 / 3) × 3), puis rend x % 3", () => {
    expect(randomInt(3, seq(0xffffffff, 5))).toBe(2);
  });
  it("n = 1 rend 0 ; n = 2^32 n'écarte rien", () => {
    expect(randomInt(1, seq(123))).toBe(0);
    expect(randomInt(2 ** 32, seq(0xffffffff))).toBe(0xffffffff);
  });
  it("n hors de 1..2^32 ou non entier : RangeError", () => {
    for (const n of [0, -1, 1.5, 2 ** 32 + 1, Number.NaN]) expect(() => randomInt(n, seq(0))).toThrow(RangeError);
  });
  it("rollDice : faces de 1 à 6, autant que de dés", () => {
    expect(rollDice(3, seq(0, 5, 11))).toEqual([1, 6, 6]);
  });
  it("drawIndex : un rang du réservoir", () => {
    expect(drawIndex([4, 7, 9], seq(1))).toBe(7);
    expect(() => drawIndex([], seq(0))).toThrow(RangeError);
  });
  it("cryptoSource lit getRandomValues sur un Uint32Array(1)", () => {
    const fake = { getRandomValues: <T extends ArrayBufferView | null>(a: T): T => { (a as unknown as Uint32Array)[0] = 42; return a; } };
    expect(cryptoSource(fake as Pick<Crypto, "getRandomValues">)()).toBe(42);
  });
});
```
`apps/web/src/chance/names.test.ts` :
```ts
import { describe, expect, it } from "vitest";
import { appendNames, namesText, parseNames } from "./names";

describe("chance/names (#11, H2-2)", () => {
  it("une ligne par nom ; tabulation → espace ; bords retirés ; doublons gardés", () => {
    expect(parseNames("Alice\r\n  Bruno \n\nChloé\tMartin\rLucas\nLucas")).toEqual({ names: ["Alice", "Bruno", "Chloé Martin", "Lucas", "Lucas"], cut: false });
  });
  it("retire les lignes vides, d'espaces ou de BOM", () => {
    expect(parseNames("\n   \n﻿\nZoé\n").names).toEqual(["Zoé"]);
  });
  it("coupe à 200 noms et 80 caractères (points de code), et le dit", () => {
    const many = Array.from({ length: 205 }, (_, i) => `N${i}`).join("\n");
    const r = parseNames(many);
    expect(r.names).toHaveLength(200);
    expect(r.cut).toBe(true);
    const long = parseNames("é".repeat(85));
    expect([...long.names[0]!]).toHaveLength(80);
    expect(long.cut).toBe(true);
  });
  it("namesText relie par des sauts de ligne ; appendNames ajoute à la fin", () => {
    expect(namesText(["A", "B"])).toBe("A\nB");
    expect(appendNames(["A", "B"], "C\nD\n")).toEqual({ names: ["A", "B", "C", "D"], cut: false });
  });
});
```
`apps/web/src/chance/session.test.ts` :
```ts
import { describe, expect, it } from "vitest";
import { createChanceSession, MAX_DICE, MIN_DICE, START_DICE } from "./session";

describe("chance/session (#9, #14)", () => {
  it("dés : 2 au départ, bornés de 1 à 6", () => {
    const s = createChanceSession();
    expect(s.diceCount()).toBe(START_DICE);
    s.setDiceCount(9);
    expect(s.diceCount()).toBe(MAX_DICE);
    s.setDiceCount(0);
    expect(s.diceCount()).toBe(MIN_DICE);
  });
  it("tirés par liste ; reset les vide", () => {
    const s = createChanceSession();
    s.markDrawn("a", 1);
    s.markDrawn("a", 3);
    s.markDrawn("b", 0);
    expect([...s.drawn("a")].sort()).toEqual([1, 3]);
    s.reset("a");
    expect(s.drawn("a").size).toBe(0);
    expect(s.drawn("b").has(0)).toBe(true);
  });
  it("follow : noms changés (écriture ou annulation) : tirés remis à zéro ; mêmes noms : gardés", () => {
    const s = createChanceSession();
    s.follow("a", ["Alice", "Bruno"]);
    s.markDrawn("a", 0);
    s.follow("a", ["Alice", "Bruno"]);
    expect(s.drawn("a").has(0)).toBe(true);
    s.follow("a", ["Bruno"]);
    expect(s.drawn("a").size).toBe(0);
  });
  it("vue, liste choisie et places : en mémoire, par séance", () => {
    const s = createChanceSession();
    expect(s.view()).toBe("list");
    s.setView("wheel");
    expect(s.view()).toBe("wheel");
    expect(s.listId()).toBeNull();
    s.setListId("a");
    expect(s.listId()).toBe("a");
    expect(s.place("dice")).toBeNull();
    s.setPlace("dice", { x: 10, y: 20 });
    expect(s.place("dice")).toEqual({ x: 10, y: 20 });
    expect(createChanceSession().place("dice")).toBeNull();
  });
});
```
Run : `nice -n 19 npx vitest run src/chance` → FAIL (`Failed to resolve import "./random"`).

- [ ] **Étape 2 : `apps/web/src/chance/random.ts`**

```ts
// OH15 (DA-3) : hasard équitable sans service distant. `crypto.getRandomValues` sur un Uint32Array(1), entier sans biais
// par rejet : limite = floor(2^32 / n) × n ; on retire tant que x ≥ limite, puis x % n. Source injectable pour les tests.
// Aucun `Math.random` ici ni dans les fenêtres du hasard.
export type RandomSource = () => number;

const RANGE = 2 ** 32;

export function cryptoSource(c: Pick<Crypto, "getRandomValues"> = globalThis.crypto): RandomSource {
  const buf = new Uint32Array(1);
  return () => {
    c.getRandomValues(buf);
    return buf[0]!;
  };
}

/** Entier de 0 à n − 1, n entier de 1 à 2^32. */
export function randomInt(n: number, src: RandomSource): number {
  if (!Number.isInteger(n) || n < 1 || n > RANGE) throw new RangeError(`randomInt : n hors de 1..2^32 (${n})`);
  const limit = Math.floor(RANGE / n) * n;
  for (;;) {
    const x = src() >>> 0;
    if (x < limit) return x % n;
  }
}

/** `count` faces de 1 à 6. */
export function rollDice(count: number, src: RandomSource): number[] {
  return Array.from({ length: count }, () => randomInt(6, src) + 1);
}

/** Un rang du réservoir `pool` (non vide). */
export function drawIndex(pool: readonly number[], src: RandomSource): number {
  return pool[randomInt(pool.length, src)]!;
}
```
Note : `randomInt(0, …)` lève `RangeError`, donc `drawIndex([])` aussi.

- [ ] **Étape 3 : `apps/web/src/chance/names.ts`**

```ts
// OH15 (#11, H2-2) : liste tapée ou collée, une ligne par nom : lignes vides et bords retirés (BOM compris, `trim`) ;
// tabulation (collage d'un tableur) → espace ; doublons gardés ; au plus MAX_NAMES noms de MAX_NAME_CHARS points de
// code ; `cut` vrai si quelque chose a été coupé (dit par la fenêtre, sans citer de nom).
import { MAX_NAME_CHARS, MAX_NAMES } from "../core/api";

export function parseNames(text: string): { names: string[]; cut: boolean } {
  const names: string[] = [];
  let cut = false;
  for (const raw of text.split(/\r\n|\r|\n/)) {
    const line = raw.replaceAll("\t", " ").trim();
    if (line === "") continue;
    if (names.length === MAX_NAMES) {
      cut = true;
      break;
    }
    const chars = [...line];
    if (chars.length > MAX_NAME_CHARS) {
      cut = true;
      names.push(chars.slice(0, MAX_NAME_CHARS).join("").trimEnd());
    } else {
      names.push(line);
    }
  }
  return { names, cut };
}

export const namesText = (names: readonly string[]): string => names.join("\n");

/** Collage hors de la zone de texte (H2-7) : ajoute à la fin, jamais ne remplace. */
export const appendNames = (current: readonly string[], text: string): { names: string[]; cut: boolean } =>
  parseNames(`${namesText(current)}\n${text}`);
```

- [ ] **Étape 4 : `apps/web/src/chance/session.ts`**

```ts
// OH15 (#9, #14, #19) : état de séance d'un onglet : noms déjà tirés (jamais enregistrés : rouvrir le fichier repart d'un
// tirage complet), nombre de dés, vue du tirage, liste choisie, place de chaque fenêtre. Tenu par l'App dans une
// `WeakMap<BoardSession, ChanceSession>`. Signaux Solid : les fenêtres suivent.
import { createSignal, type Accessor } from "solid-js";
import type { Point } from "../ui/island-place";

export type ChanceKind = "dice" | "draw";
export type DrawView = "list" | "wheel";
export const MIN_DICE = 1;
export const MAX_DICE = 6;
export const START_DICE = 2;

export interface ChanceSession {
  drawn(listId: string): ReadonlySet<number>;
  markDrawn(listId: string, i: number): void;
  reset(listId: string): void;
  /** Remet à zéro les tirés de `listId` si ses noms ont changé depuis l'appel précédent (écriture, annulation). */
  follow(listId: string, names: readonly string[]): void;
  readonly diceCount: Accessor<number>;
  setDiceCount(n: number): void;
  readonly view: Accessor<DrawView>;
  setView(v: DrawView): void;
  readonly listId: Accessor<string | null>;
  setListId(id: string | null): void;
  place(kind: ChanceKind): Point | null;
  setPlace(kind: ChanceKind, p: Point): void;
}

const EMPTY: ReadonlySet<number> = new Set();

export function createChanceSession(): ChanceSession {
  const [drawnMap, setDrawnMap] = createSignal<ReadonlyMap<string, ReadonlySet<number>>>(new Map());
  const seen = new Map<string, string>();
  const places = new Map<ChanceKind, Point>();
  const [diceCount, setDice] = createSignal(START_DICE);
  const [view, setView] = createSignal<DrawView>("list");
  const [listId, setListId] = createSignal<string | null>(null);
  const put = (id: string, s: ReadonlySet<number>): void => {
    setDrawnMap((m) => new Map(m).set(id, s));
  };
  return {
    drawn: (id) => drawnMap().get(id) ?? EMPTY,
    markDrawn: (id, i) => put(id, new Set([...(drawnMap().get(id) ?? EMPTY), i])),
    reset: (id) => put(id, EMPTY),
    follow: (id, names) => {
      const key = names.join("\n");
      if (seen.has(id) && seen.get(id) !== key) put(id, EMPTY);
      seen.set(id, key);
    },
    diceCount,
    setDiceCount: (n) => setDice(Math.min(MAX_DICE, Math.max(MIN_DICE, Math.round(n)))),
    view,
    setView: (v) => setView(v),
    listId,
    setListId: (id) => setListId(id),
    place: (k) => places.get(k) ?? null,
    setPlace: (k, p) => {
      places.set(k, p);
    },
  };
}
```

- [ ] **Étape 5 : vert, puis commit**

Run : `nice -n 19 npx vitest run src/chance` → `Test Files  3 passed (3)`, N ≥ 14.
```bash
cd /Users/jeromedenis/.cache/tmp/oh15-clone
for f in apps/web/src/chance/random.ts apps/web/src/chance/random.test.ts apps/web/src/chance/names.ts apps/web/src/chance/names.test.ts apps/web/src/chance/session.ts apps/web/src/chance/session.test.ts; do git add "$f"; done
git commit -m "feat(oh15): unbiased random source, name list parsing and chance session

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git push
```

---

<a id="tache-t4"></a>
### Tâche T4 — Cadre `ClassWindow`, styles, touches gardées en présentation

**Objectif :** un cadre de fenêtre flottante commun (barre-poignée glissée ou déplacée aux flèches, Début : place de
départ, croix, Échap, focus à l'ouverture, place bornée au conteneur, touches et collage arrêtés à la fenêtre, les
autres remontent) ; en présentation, une fenêtre focalisée garde ses touches et Tab (DA-5, #20, #21).

**Fichiers :**
- Créer : `apps/web/src/ui/ClassWindow.tsx`, `apps/web/src/ui/ClassWindow.test.tsx`, `apps/web/src/ui/chance.css`
- Modifier : `apps/web/src/app/present.ts:43-46` (`onInstrument`), `apps/web/src/app/present.test.ts` (un test après celui d'OH45, ligne ~146)
- Modifier : `apps/web/src/ui/PresentLayer.tsx:75`, `apps/web/src/ui/PresentLayer.test.tsx` (un test après celui d'OH45, ligne ~123)

**Interfaces :**
- Produit : `interface ClassWindowProps { readonly kind: string; readonly title: string; readonly mount: HTMLElement; readonly start: Point | null; moved(p: Point): void; close(refocus: boolean): void; key(e: KeyboardEvent): boolean; paste?(text: string): void; initialFocus?(): HTMLElement | null; readonly children: JSX.Element }` ; `ClassWindow(props): null` (racine ajoutée à `mount` à la main, patron `InstrumentLayer`) ; `clampPlace(p: Point, box: Box, area: Box): Point` ; `startPlace(box: Box, area: Box): Point` ; `isControl(t: EventTarget | null): boolean` ; `DEFAULT_TOP = 96`. Racine : `role="dialog"`, `aria-label={title}`, `data-class-window={kind}`, `tabIndex=-1`.
- Réutilise : `apps/web/src/ui/pointer-gesture.ts:19` — `startPointerGesture(e, { move, finish })`.
- Réutilise : `apps/web/src/ui/island-place.ts:165` — `nudge(at: Point, key: string, big: boolean): Point | null` ; `EDGE`, types `Point`, `Box`.
- Réutilise : `apps/web/src/ui/IconButton.tsx:20` — `Icon(props: { name: string })` (icône `close`).
- Réutilise : `apps/web/src/engine/input/keys.ts:27` — `inEditable(target)` (la zone de texte garde son collage natif).
- Réutilise : `apps/web/src/app/present.ts:35`, `apps/web/src/ui/PresentLayer.tsx:75` — sélecteur étendu à `"[data-instrument], [data-class-window]"`.

**Test et commande bornée :** `cd /Users/jeromedenis/.cache/tmp/oh15-clone/apps/web && nice -n 19 npx vitest run src/ui/ClassWindow.test.tsx src/app/present.test.ts src/ui/PresentLayer.test.tsx` → `Test Files  3 passed (3)` ; `ClassWindow` : 8 tests ; `OH15` présent dans les noms de present et PresentLayer.

**Contraintes (recopiées) :**
- GC1 — Une tâche à la fois, un seul sous-agent sur le Mac (8 Go).
- GC3 — Modules Wasm présents (`apps/web/src/wasm*`) pour `tsc` ; sinon la recopie `scp` de GC3 ; jamais commités.
- GC4 — Preuve sur le Mac en `nice -n 19` ; `npx tsc --noEmit -p apps/web` sans sortie.
- GC5 — Commit : fichiers un par un, auteur `jejeasterix`, message anglais + `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, `git push` sans `--force`.
- GC6 — Aucun nom dans un attribut `data-*` (le cadre ne porte que `data-class-window={kind}`).
- GC10 — Styles dans `chance.css`, `var(--rb-btn-m)`, aucun `48px` en dur, rien dans `rb.css` ; îlot blanc, rayon 12, filet `#E0E0E8`, ombre modale.
- GC11 — Sous `prefers-reduced-motion: reduce`, aucune animation (règle CSS en fin de `chance.css`).
- GC13 — Rapport : `Réutilisation : appelé …` pour pointer-gesture, island-place, IconButton, keys, present, PresentLayer.

**Interdits :** écouteur `keydown` sur `window` ou `document` ; `onKeyDown` délégué de Solid sur la racine (il
s'exécuterait au niveau du document, sans arrêter `main.ts:473` à temps) : écouteurs natifs `addEventListener` sur la
racine et la barre ; `Portal` de Solid (`ObjectBar.tsx:4`) ; toucher `SHORTCUTS` ou `keys.ts`.

**Critère « terminé » :** les trois fichiers de test verts ; `tsc` muet ; commit poussé.

**Étapes :**

- [ ] **Étape 1 : tests (rouges)** — `apps/web/src/ui/ClassWindow.test.tsx`

```tsx
// @vitest-environment happy-dom
import { cleanup, render } from "@solidjs/testing-library";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ClassWindow, clampPlace, startPlace, type ClassWindowProps } from "./ClassWindow";

afterEach(cleanup);

function mountWin(over: Partial<ClassWindowProps> = {}) {
  const mount = document.createElement("div");
  Object.defineProperty(mount, "clientWidth", { value: 1000 });
  Object.defineProperty(mount, "clientHeight", { value: 700 });
  document.body.appendChild(mount);
  const moved = vi.fn();
  const close = vi.fn();
  const key = vi.fn((e: KeyboardEvent) => e.key === " ");
  const paste = vi.fn();
  render(() => (
    <ClassWindow kind="dice" title="Dés" mount={mount} start={null} moved={moved} close={close} key={key} paste={paste} {...over}>
      <button data-inner>dedans</button>
    </ClassWindow>
  ));
  const root = mount.querySelector<HTMLElement>("[data-class-window='dice']")!;
  return { mount, root, moved, close, key, paste };
}

describe("ClassWindow (DA-5)", () => {
  it("clampPlace borne au conteneur à EDGE ; startPlace centre en haut", () => {
    expect(clampPlace({ x: -50, y: 9999 }, { w: 200, h: 100 }, { w: 1000, h: 700 })).toEqual({ x: 16, y: 584 });
    expect(startPlace({ w: 200, h: 100 }, { w: 1000, h: 700 })).toEqual({ x: 400, y: 96 });
  });
  it("racine dans le conteneur : dialogue nommé, focus à l'ouverture, retirée au démontage", () => {
    const { root } = mountWin();
    expect(root.getAttribute("role")).toBe("dialog");
    expect(root.getAttribute("aria-label")).toBe("Dés");
    expect(document.activeElement).toBe(root);
    cleanup();
    expect(document.querySelector("[data-class-window]")).toBeNull();
  });
  it("une touche prise est arrêtée avant window", () => {
    const { root, key } = mountWin();
    const seen = vi.fn();
    window.addEventListener("keydown", seen);
    root.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true, cancelable: true }));
    window.removeEventListener("keydown", seen);
    expect(key).toHaveBeenCalled();
    expect(seen).not.toHaveBeenCalled();
  });
  it("une touche non prise remonte à window (P, Ctrl+Z)", () => {
    const { root } = mountWin();
    const seen = vi.fn();
    window.addEventListener("keydown", seen);
    root.dispatchEvent(new KeyboardEvent("keydown", { key: "p", bubbles: true }));
    root.dispatchEvent(new KeyboardEvent("keydown", { key: "z", ctrlKey: true, bubbles: true }));
    window.removeEventListener("keydown", seen);
    expect(seen).toHaveBeenCalledTimes(2);
  });
  it("Échap non pris ferme et rend le focus", () => {
    const { root, close } = mountWin();
    root.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    expect(close).toHaveBeenCalledWith(true);
  });
  it("collage arrêté à la fenêtre : texte remis à paste, rien pour la page", () => {
    const { root, paste } = mountWin();
    const seen = vi.fn();
    window.addEventListener("paste", seen);
    const e = new Event("paste", { bubbles: true, cancelable: true }) as ClipboardEvent;
    Object.defineProperty(e, "clipboardData", { value: { getData: () => "A\nB" } });
    root.dispatchEvent(e);
    window.removeEventListener("paste", seen);
    expect(paste).toHaveBeenCalledWith("A\nB");
    expect(seen).not.toHaveBeenCalled();
  });
  it("barre : flèches déplacent (Maj : grand pas), Début rend la place de départ ; place enregistrée", () => {
    const { mount, moved } = mountWin({ start: { x: 300, y: 200 } });
    const bar = mount.querySelector<HTMLElement>("[data-class-window-bar]")!;
    bar.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true }));
    expect(moved).toHaveBeenCalledTimes(1);
    expect(moved.mock.calls[0]![0].x).toBeGreaterThan(300);
    bar.dispatchEvent(new KeyboardEvent("keydown", { key: "Home", bubbles: true, cancelable: true }));
    expect(moved.mock.calls.at(-1)![0].y).toBe(96);
  });
  it("croix : close(true)", () => {
    const { mount, close } = mountWin();
    mount.querySelector<HTMLButtonElement>("[data-class-window-close]")!.click();
    expect(close).toHaveBeenCalledWith(true);
  });
});
```
`apps/web/src/app/present.test.ts`, après le test « OH45 : focus sur un instrument : Pg suiv … » :
```ts
  it("OH15 (#21) : focus dans une fenêtre du hasard : Espace, Entrée, Échap lui restent ; Pg suiv tourne la page", () => {
    const target = { closest: (sel: string) => (sel.includes("[data-class-window]") ? {} : null) };
    const at = (k: string) => key(k, { target } as unknown as Partial<KeyboardEvent>) as unknown as Parameters<typeof presentKey>[0];
    for (const k of [" ", "Enter", "Escape", "ArrowRight"]) expect(presentKey(at(k), true, false), k).toBeNull();
    expect(presentKey(at("PageDown"), true, false)).toBe("next");
  });
```
`apps/web/src/ui/PresentLayer.test.tsx`, après le test « OH45 (#33) : Tab … » (même `setup()`) :
```tsx
  it("OH15 (#21) : Tab avec le focus dans une fenêtre du hasard : la petite barre ne s'ouvre pas", () => {
    setup();
    const g = document.createElement("div");
    g.setAttribute("data-class-window", "dice");
    g.tabIndex = -1;
    document.body.appendChild(g);
    g.focus();
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true }));
    expect(document.querySelector<HTMLElement>("[data-present-bar]")!.dataset["shown"]).toBe("0");
    g.remove();
  });
```
Run : la commande de la section → FAIL (`ClassWindow` introuvable ; les deux tests OH15 rouges).

- [ ] **Étape 2 : `apps/web/src/ui/ClassWindow.tsx`**

```tsx
/**
 * Cadre des fenêtres de classe (OH15, DA-5) : barre-poignée (glissée au pointeur, flèches, Maj : grand pas, Début : place
 * de départ), croix, Échap, focus à l'ouverture, place bornée au conteneur `.rb-stages`. Les touches s'écoutent sur la
 * racine (écouteur natif, phase de bouillonnement) : une touche prise par `key` est arrêtée avant l'écouteur de
 * `window` (`main.ts:473`) ; les autres remontent (Ctrl+Z, Ctrl+S, lettres d'outil). Le collage est pris sur la racine
 * avant `main.ts:497` : rien ne se colle sur la page. La racine est ajoutée au conteneur à la main (patron
 * `InstrumentLayer`, pas de `Portal`).
 */
import { onCleanup, onMount, type JSX } from "solid-js";
import { inEditable } from "../engine/input/keys";
import { Icon } from "./IconButton";
import { EDGE, nudge, type Box, type Point } from "./island-place";
import { startPointerGesture } from "./pointer-gesture";
import "./chance.css";

export const DEFAULT_TOP = 96;

export interface ClassWindowProps {
  readonly kind: string;
  readonly title: string;
  readonly mount: HTMLElement;
  readonly start: Point | null;
  moved(p: Point): void;
  close(refocus: boolean): void;
  /** Vrai : la touche est prise (arrêtée). */
  key(e: KeyboardEvent): boolean;
  paste?(text: string): void;
  /** Élément focalisé à l'ouverture ; absent ou null : la racine. */
  initialFocus?(): HTMLElement | null;
  readonly children: JSX.Element;
}

export function clampPlace(p: Point, box: Box, area: Box): Point {
  const maxX = Math.max(EDGE, area.w - box.w - EDGE);
  const maxY = Math.max(EDGE, area.h - box.h - EDGE);
  return { x: Math.round(Math.min(maxX, Math.max(EDGE, p.x))), y: Math.round(Math.min(maxY, Math.max(EDGE, p.y))) };
}

export const startPlace = (box: Box, area: Box): Point => clampPlace({ x: (area.w - box.w) / 2, y: DEFAULT_TOP }, box, area);

/** Cible qui garde Espace et Entrée pour elle (bouton, champ, case). */
export function isControl(t: EventTarget | null): boolean {
  const el = t as Element | null;
  return typeof el?.closest === "function" && el.closest("button, input, select, textarea, [role='button']") !== null;
}

const stop = (e: Event): void => {
  e.preventDefault();
  e.stopPropagation();
};

export function ClassWindow(props: ClassWindowProps): null {
  let at: Point = { x: EDGE, y: DEFAULT_TOP };
  const close = (
    <button type="button" class="rb-cw-close" data-class-window-close aria-label="Fermer" onClick={() => props.close(true)}>
      <Icon name="close" />
    </button>
  ) as HTMLButtonElement;
  const bar = (
    <div class="rb-cw-bar" data-class-window-bar tabIndex={0} aria-label={`Déplacer la fenêtre « ${props.title} »`}>
      <span class="rb-cw-title">{props.title}</span>
      {close}
    </div>
  ) as HTMLDivElement;
  const root = (
    <div class="rb-cw" role="dialog" aria-label={props.title} data-class-window={props.kind} tabIndex={-1}>
      {bar}
      <div class="rb-cw-body">{props.children}</div>
    </div>
  ) as HTMLDivElement;
  const sizes = (): { box: Box; area: Box } => ({
    box: { w: root.offsetWidth, h: root.offsetHeight },
    area: { w: props.mount.clientWidth, h: props.mount.clientHeight },
  });
  const put = (p: Point, save: boolean): void => {
    const { box, area } = sizes();
    at = clampPlace(p, box, area);
    root.style.left = `${at.x}px`;
    root.style.top = `${at.y}px`;
    if (save) props.moved(at);
  };
  const onBarDown = (e: PointerEvent): void => {
    if ((e.target as Element | null)?.closest?.("[data-class-window-close]") != null) return;
    const x0 = e.clientX;
    const y0 = e.clientY;
    const from = at;
    startPointerGesture(e, {
      move: (m) => put({ x: from.x + m.clientX - x0, y: from.y + m.clientY - y0 }, false),
      finish: (u) => (u === null ? put(from, false) : props.moved(at)),
    });
  };
  const onBarKey = (e: KeyboardEvent): void => {
    if (e.key === "Home") {
      stop(e);
      put(startPlace(sizes().box, sizes().area), true);
      return;
    }
    const p = nudge(at, e.key, e.shiftKey);
    if (p === null) return;
    stop(e);
    put(p, true);
  };
  const onKey = (e: KeyboardEvent): void => {
    if (e.isComposing) return;
    if (props.key(e)) return stop(e);
    if (e.key === "Escape" && !e.ctrlKey && !e.metaKey && !e.altKey) {
      stop(e);
      props.close(true);
    }
  };
  const onPaste = (e: ClipboardEvent): void => {
    e.stopPropagation(); // jamais sur la page
    if (props.paste === undefined || inEditable(e.target as never)) return; // la zone de texte colle elle-même
    e.preventDefault();
    const text = e.clipboardData?.getData("text/plain") ?? "";
    if (text !== "") props.paste(text);
  };
  const onResize = (): void => put(at, false);
  onMount(() => {
    props.mount.appendChild(root);
    bar.addEventListener("pointerdown", onBarDown);
    bar.addEventListener("keydown", onBarKey);
    root.addEventListener("keydown", onKey);
    root.addEventListener("paste", onPaste);
    window.addEventListener("resize", onResize);
    put(props.start ?? startPlace(sizes().box, sizes().area), false);
    (props.initialFocus?.() ?? root).focus();
  });
  onCleanup(() => {
    window.removeEventListener("resize", onResize);
    root.remove();
  });
  return null;
}
```
Note : sous happy-dom, `offsetWidth` vaut 0 ; les tests de place passent par `clampPlace` et `startPlace` avec des boîtes
données. Si `Box` n'est pas exporté sous ce nom par `island-place.ts` (il l'est, ligne 12), garder `Box`.

- [ ] **Étape 3 : `apps/web/src/ui/chance.css`**

```css
/* OH15 (#19, GC10) : fenêtres du hasard au style d'OH12 : îlot blanc, rayon 12, filet #E0E0E8, ombre modale ; cibles
   var(--rb-btn-m). Rien dans rb.css (constat rb.css:203). */
.rb-cw { position: absolute; z-index: 30; min-inline-size: 320px; max-inline-size: min(560px, calc(100% - 32px)); background: #ffffff; border: 1px solid #e0e0e8; border-radius: 12px; box-shadow: var(--rf-shadow-modal, 0 12px 32px rgb(20 24 60 / 18%)); color: var(--rf-navy-900); outline: none; }
.rb-cw:focus-visible { box-shadow: 0 0 0 3px var(--rf-violet-400), var(--rf-shadow-modal, 0 12px 32px rgb(20 24 60 / 18%)); }
.rb-cw-bar { display: flex; align-items: center; gap: var(--rf-space-sm, 8px); min-block-size: var(--rb-btn-m); padding-inline-start: var(--rf-space-md, 16px); border-block-end: 1px solid #e0e0e8; cursor: grab; touch-action: none; user-select: none; }
.rb-cw-bar:focus-visible { outline: 3px solid var(--rf-violet-400); outline-offset: -3px; }
.rb-cw-title { flex: 1; font-size: 15px; font-weight: 600; }
.rb-cw-close { display: inline-grid; place-items: center; inline-size: var(--rb-btn-m); block-size: var(--rb-btn-m); border: none; border-radius: 12px; background: transparent; color: var(--rf-navy-500); }
.rb-cw-body { display: grid; gap: var(--rf-space-md, 16px); padding: var(--rf-space-md, 16px); }
.rb-cw button:not(.rb-cw-close) { min-block-size: var(--rb-btn-m); min-inline-size: var(--rb-btn-m); padding: 0 var(--rf-space-md, 16px); border: 1px solid #e0e0e8; border-radius: 12px; background: #ffffff; color: var(--rf-navy-700); font: inherit; font-size: 15px; }
.rb-cw button:disabled { color: var(--rf-gray-500); }
@media (prefers-reduced-motion: reduce) { .rb-cw * { animation: none !important; transition: none !important; } }
```
Si `--rf-shadow-modal` n'existe pas (`git grep -n "rf-shadow" apps/web/src/ui/*.css`), prendre le nom de l'ombre
modale lu dans `rb.css` (même jeton que `.rb-class-tools`).

- [ ] **Étape 4 : présentation**

`apps/web/src/app/present.ts`, corps d'`onInstrument` :
```ts
/** OH45 (#33) : focus sur un instrument posé : ses touches lui restent. OH15 (#21) : de même dans une fenêtre du hasard. */
function onInstrument(t: unknown): boolean {
  const closest = (t as { closest?: unknown } | null)?.closest;
  return typeof closest === "function" && closest.call(t, "[data-instrument], [data-class-window]") !== null;
}
```
`apps/web/src/ui/PresentLayer.tsx:75` :
```ts
      if ((doc.activeElement as Element | null)?.closest?.("[data-instrument], [data-class-window]") != null) return;
```
Attention : le test OH45 existant de `present.test.ts` (ligne 138) renvoie `{}` seulement pour le sélecteur exact
`"[data-instrument]"` ; il doit rester vert : le remplacer par `sel.includes("[data-instrument]")` dans ses deux
occurrences (lignes 138 et 147), sans rien changer d'autre.

- [ ] **Étape 5 : vert, `tsc`, commit**

Run : la commande de la section → `3 passed` ; `cd /Users/jeromedenis/.cache/tmp/oh15-clone && nice -n 19 npx tsc --noEmit -p apps/web` muet.
```bash
cd /Users/jeromedenis/.cache/tmp/oh15-clone
for f in apps/web/src/ui/ClassWindow.tsx apps/web/src/ui/ClassWindow.test.tsx apps/web/src/ui/chance.css apps/web/src/app/present.ts apps/web/src/app/present.test.ts apps/web/src/ui/PresentLayer.tsx apps/web/src/ui/PresentLayer.test.tsx; do git add "$f"; done
git commit -m "feat(oh15): shared class window frame; present mode leaves its keys alone

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git push
```

---

<a id="tache-t5"></a>
### Tâche T5 — Les Dés : fenêtre, pose du total, vignette, icônes

**Objectif :** vignette « Dés » dans l'onglet « Classe » de la boîte ; fenêtre « Dés » : 1 à 6 dés (2 au départ), faces
à points, total en grand, taper les dés ou Espace/Entrée les jette, « + » « − » (et les touches), « Poser sur la page »
écrit le total en texte par `SetText` (une étape, texte choisi) ; fenêtre gardée au changement de page, aucune en
annotation (#14, #15, #19, S1, S2).

**Fichiers :**
- Créer : `apps/web/src/chance/place.ts`, `apps/web/src/chance/place.test.ts`, `apps/web/src/ui/DiceWindow.tsx`, `apps/web/src/ui/DiceWindow.test.tsx`
- Modifier : `apps/web/src/toolbar.ts:176` (fin d'`ACTION_TABLE`), `apps/web/src/class-tools.ts:27` (fin de `CLASS_TOOLS`), `apps/web/src/class-tools.test.ts:10-14`, `apps/web/src/app/toolbar-host.ts` (fin de `HostTargets`, `ACTIONS` après `compass`), `apps/web/src/app/toolbar-host.test.ts`, `apps/web/src/ui/icons.ts` (fin d'`ICONS` après `"rotate-ccw"`, fin d'`ACTION_ICONS`), `apps/web/src/ui/icons.test.ts` (après le test OH45, ligne ~110), `THIRD_PARTY_NOTICES.md` (après la ligne 682), `apps/web/src/ui/App.tsx` (après la ligne 285, cibles après `instrument:` ligne 559, un bloc `<Show>` après celui des instruments ligne ~905), `apps/web/src/profile-edit.test.ts:101`, `apps/web/src/ui/chance.css` (fin)

**Interfaces :**
- Consomme : T3 `cryptoSource`, `rollDice`, `createChanceSession`, `ChanceSession`, `ChanceKind`, `MIN_DICE`, `MAX_DICE` ; T4 `ClassWindow`, `isControl`.
- Produit : `placeText(t: PlaceTarget, text: string): string | null` avec `interface PlaceTarget { readonly engine: Pick<Engine, "run" | "select" | "textStyle" | "camera" | "state">; readonly stage: HTMLElement; readonly measure: Measure }` ; `DiceWindow(props: DiceWindowProps): JSX.Element` avec `interface DiceWindowProps { readonly mount: HTMLElement; readonly session: ChanceSession; readonly random: RandomSource; reducedMotion(): boolean; place(text: string): string | null; close(refocus: boolean): void }` ; `ROLL_MS = 600` ; `HostTargets.chance?(kind: ChanceKind): void` ; `ACTION_TABLE.dice`, `ACTIONS.dice`, `ACTION_ICONS.dice = "dices"`, `ICONS.dices`, `ICONS.shuffle`. Dans l'App : `chanceOf(b: BoardSession): ChanceSession`, signal `chanceOpen(): ReadonlySet<ChanceKind>`, `openChance(k)`, `closeChance(k, refocus)`, `random`, `reducedMotion` (T6 les reprend).
- Réutilise : `apps/web/src/class-tools.ts:19` — `CLASS_TOOLS` + `{ item: action("dice") }`.
- Réutilise : `apps/web/src/toolbar.ts:122` — `ACTION_TABLE.dice = { label: "Dés" }`.
- Réutilise : `apps/web/src/app/toolbar-host.ts:37`, `:80` — `HostTargets.chance?(kind)` ; `ACTIONS.dice = (t) => t.chance?.("dice")`.
- Réutilise : `apps/web/src/ui/icons.ts:14`, `:263` — `ICONS.dices`, `ICONS.shuffle` ; `ACTION_ICONS.dice`.
- Réutilise : `apps/web/src/ui/IconButton.tsx` — `Icon` (« + », « − » : icônes `plus`, `minus`).
- Réutilise : `apps/web/src/engine/engine.ts:984` (`run`), `:422` (`textStyle`) ; `apps/web/src/engine/text-layout.ts:292` (`layoutRich`, `richBoxHeight`) ; `apps/web/src/platform/image-import.ts:156` (`anchorOf(rect, camera, null)`) ; `apps/web/src/core/rich-text.ts:9` (`plainSpans`) — chemin de l'outil Texte et de l'étiquette du Point, sans nouveau chemin (DA-4 ; OH46 n'est pas dans `main` : `placeCalculation` absent, `place.ts` créé).

**Test et commande bornée :** `cd /Users/jeromedenis/.cache/tmp/oh15-clone/apps/web && nice -n 19 npx vitest run src/chance/place.test.ts src/ui/DiceWindow.test.tsx src/class-tools.test.ts src/app/toolbar-host.test.ts src/ui/icons.test.ts src/profile-edit.test.ts src/ui/App.test.tsx src/engine/zone-s6-banc.test.ts` → `Test Files  8 passed (8)` ; `DiceWindow` : 6 tests ; `zone-s6-banc` vert (à garder) ; `nice -n 19 npx tsc --noEmit -p apps/web` muet.

**Contraintes (recopiées) :**
- GC1 — Une tâche à la fois, un seul sous-agent sur le Mac (8 Go).
- GC3 — Modules Wasm présents pour `tsc` (sinon `scp` de GC3) ; jamais commités.
- GC4 — Preuve sur le Mac en `nice -n 19`.
- GC5 — Commit : fichiers un par un, auteur `jejeasterix`, message anglais + `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, `git push` sans `--force`.
- GC8 — Hasard par `cryptoSource` seul, aucun `Math.random`.
- GC9 — Ajouts en fin de `CLASS_TOOLS`, `ACTION_TABLE`, `ACTIONS` (bloc OH45), `HostTargets`, `ICONS`, `ACTION_ICONS` ; dans `App.tsx` un seul bloc `<Show>` en fin d'`extra`.
- GC10 — Styles dans `chance.css`, `var(--rb-btn-m)`, aucun `48px` en dur.
- GC11 — Mouvement réduit : aucun roulement ; total aussitôt.
- GC12 — Libellés : « Dés », « Poser sur la page », « Un dé de plus », « Un dé de moins », « Jeter les dés ».
- GC13 — Rapport : une ligne `Réutilisation :` par ligne `Réutilise :`.

**Interdits :** une capacité dans `ACTION_REQUIRES` (constat `toolbar.ts:634`, non aggravé) ; une touche d'ouverture ;
un nouveau chemin de création de texte.

**Critère « terminé » :** les 8 fichiers de test verts, `tsc` muet ; commit poussé.

**Étapes :**

- [ ] **Étape 1 : tests (rouges)**

`apps/web/src/chance/place.test.ts` :
```ts
import { describe, expect, it, vi } from "vitest";
import type { Command } from "../core/api";
import { placeText } from "./place";

const target = (ok = true) => {
  const cmds: Command[] = [];
  const engine = {
    run: vi.fn((c: Command) => { cmds.push(c); return ok ? { pages: ["p1"], ids: ["t1"], removed: [], full: false, version: 2 } : null; }),
    select: vi.fn(),
    textStyle: () => ({ color: "#1e40af", size: 32 }),
    camera: () => ({ x: 0, y: 0, zoom: 1 }),
    state: () => ({ page: "p1" }),
  };
  const stage = { getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 600 }) } as unknown as HTMLElement;
  return { t: { engine: engine as never, stage, measure: (s: string, size: number) => s.length * size * 0.5 }, engine, cmds };
};

describe("chance/place (DA-4)", () => {
  it("SetText id null, contenu = le texte, style courant, centré sur la vue ; texte choisi", () => {
    const { t, engine, cmds } = target();
    expect(placeText(t, "7")).toBe("t1");
    const c = cmds[0]!;
    expect(c).toMatchObject({ type: "SetText", page: "p1", id: null, content: "7", color: "#1e40af", size: 32 });
    if (c.type !== "SetText") throw new Error("SetText attendu");
    expect(c.x + c.boxWidth / 2).toBeCloseTo(400, 0);
    expect(c.boxHeight).toBeGreaterThan(0);
    expect(engine.select).toHaveBeenCalledWith(["t1"]);
  });
  it("refus du moteur ou texte vide : null, rien choisi", () => {
    const { t, engine } = target(false);
    expect(placeText(t, "7")).toBeNull();
    expect(placeText(t, "")).toBeNull();
    expect(engine.select).not.toHaveBeenCalled();
  });
});
```
Si la forme de `Camera` diffère (`git grep -n "export interface Camera" apps/web/src/engine/camera.ts`), donner à
`camera()` l'identité exportée par ce module (`IDENTITY`).

`apps/web/src/ui/DiceWindow.test.tsx` :
```tsx
// @vitest-environment happy-dom
import { cleanup, render } from "@solidjs/testing-library";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createChanceSession } from "../chance/session";
import type { RandomSource } from "../chance/random";
import { DiceWindow } from "./DiceWindow";

afterEach(cleanup);
const cycle = (...xs: number[]): RandomSource => { let i = 0; return () => xs[i++ % xs.length]!; };

function open(reduce = true) {
  const mount = document.createElement("div");
  document.body.appendChild(mount);
  const session = createChanceSession();
  const place = vi.fn(() => "t1");
  const close = vi.fn();
  render(() => <DiceWindow mount={mount} session={session} random={cycle(0, 5)} reducedMotion={() => reduce} place={place} close={close} />);
  const q = <T extends Element>(s: string) => mount.querySelector<T>(s)!;
  return { mount, session, place, close, q, dice: () => mount.querySelectorAll("[data-die]").length };
}

describe("DiceWindow (#14, S1, S2)", () => {
  it("fenêtre « Dés », 2 dés au départ, aucun total, « Poser » grisé", () => {
    const { q, dice } = open();
    expect(q("[data-class-window='dice']").getAttribute("aria-label")).toBe("Dés");
    expect(dice()).toBe(2);
    expect(q("[data-dice-total]").textContent).toBe("");
    expect(q<HTMLButtonElement>("[data-dice-place]").disabled).toBe(true);
  });
  it("« + » jusqu'à 6 puis grisé ; « − » jusqu'à 1 puis grisé", () => {
    const { q, dice } = open();
    for (let i = 0; i < 5; i++) q<HTMLButtonElement>("[data-dice-more]").click();
    expect(dice()).toBe(6);
    expect(q<HTMLButtonElement>("[data-dice-more]").disabled).toBe(true);
    for (let i = 0; i < 6; i++) q<HTMLButtonElement>("[data-dice-less]").click();
    expect(dice()).toBe(1);
    expect(q<HTMLButtonElement>("[data-dice-less]").disabled).toBe(true);
  });
  it("taper les dés les jette : faces lues, total = leur somme", () => {
    const { q, mount } = open();
    q<HTMLButtonElement>("[data-dice-roll]").click();
    const faces = [...mount.querySelectorAll("[data-die]")].map((d) => Number(d.getAttribute("data-die")));
    expect(faces).toEqual([1, 6]);
    expect(q("[data-dice-total]").textContent).toBe("7");
  });
  it("clavier : − et + (aussi = et pavé), Espace et Entrée jettent sur la fenêtre", () => {
    const { q, dice } = open();
    const root = q<HTMLElement>("[data-class-window]");
    const press = (key: string, code = "") => root.dispatchEvent(new KeyboardEvent("keydown", { key, code, bubbles: true, cancelable: true }));
    press("-");
    expect(dice()).toBe(1);
    press("=");
    press("+", "NumpadAdd");
    expect(dice()).toBe(3);
    press(" ");
    expect(q("[data-dice-total]").textContent).not.toBe("");
    press("Enter");
    expect(q("[data-dice-total]").textContent).not.toBe("");
  });
  it("« Poser sur la page » remet le total seul", () => {
    const { q, place } = open();
    q<HTMLButtonElement>("[data-dice-roll]").click();
    q<HTMLButtonElement>("[data-dice-place]").click();
    expect(place).toHaveBeenCalledWith("7");
  });
  it("sans mouvement réduit : roulement marqué puis fini ; total déjà juste", () => {
    vi.useFakeTimers();
    try {
      const { q } = open(false);
      q<HTMLButtonElement>("[data-dice-roll]").click();
      expect(q("[data-dice-faces]").getAttribute("data-rolling")).toBe("1");
      expect(q("[data-dice-total]").textContent).toBe("7");
      vi.advanceTimersByTime(700);
      expect(q("[data-dice-faces]").getAttribute("data-rolling")).toBe("0");
    } finally {
      vi.useRealTimers();
    }
  });
});
```
`apps/web/src/class-tools.test.ts`, lignes 10-14 :
```ts
  it("quatre outils, dans l'ordre de la planche (OH15 : Dés en fin)", () => {
    expect(items("classe").map((i) => i.id)).toEqual(["laser", "ephemeral-pen", "present", "dice"]);
    expect(items("classe").map((i) => i.label)).toEqual(["Pointeur laser", "Stylo éphémère", "Présenter", "Dés"]);
    expect(CLASS_TOOLS.find((c) => c.item.id === "ephemeral-pen")?.hint).toBe("l'encre qui s'efface seule");
  });
```
et, en fin du bloc « OH45 » de ce fichier :
```ts
  it("OH15 : Dés appelle chance(\"dice\") ; hôte partiel sans effet", () => {
    const chance = vi.fn();
    ACTIONS["dice"]!({ chance } as unknown as HostTargets);
    expect(chance).toHaveBeenCalledWith("dice");
    expect(() => ACTIONS["dice"]!({} as unknown as HostTargets)).not.toThrow();
  });
```
`apps/web/src/ui/icons.test.ts`, après le test OH45 :
```ts
  it("OH15 : dices et shuffle recopiées de Lucide (7981a0798a), nommées dans la notice ; Dés → dices", () => {
    expect(ACTION_ICONS["dice"]).toBe("dices");
    for (const n of ["dices", "shuffle"]) {
      expect(Object.hasOwn(ICONS, n), n).toBe(true);
      expect(NOTICE).toContain(`\`${n}\``);
    }
  });
```
`apps/web/src/profile-edit.test.ts:101` : ajouter `"dice"` après `"compass"` dans la liste attendue, et en fin de commentaire `; OH15 : Dés en fin`.
`apps/web/src/app/toolbar-host.test.ts` : si un test énumère les clés d'`ACTIONS` ou de `HostTargets` (`git grep -n "compass" apps/web/src/app/toolbar-host.test.ts`), y ajouter `"dice"` en fin ; sinon ajouter :
```ts
  it("OH15 : ACTIONS.dice ouvre la fenêtre des Dés par chance(\"dice\")", () => {
    const chance = vi.fn();
    ACTIONS["dice"]!({ chance } as unknown as HostTargets);
    expect(chance.mock.calls).toEqual([["dice"]]);
  });
```
Run : la commande de la section → FAIL.

- [ ] **Étape 2 : `apps/web/src/chance/place.ts`**

```ts
// OH15 (DA-4) : pose d'un texte sur la page par le chemin de l'outil Texte (`tools/text.ts:166`) et de l'étiquette du
// Point (`tools/point.ts:89`) : `SetText` id null par `engine.run` (une étape), style de texte courant, boîte d'une ligne
// mesurée (`layoutRich`, `richBoxHeight`), centrée sur la vue (`anchorOf`), puis choisie. Aucun nouveau chemin.
import { plainSpans } from "../core/rich-text";
import type { Engine } from "../engine/engine";
import { layoutRich, richBoxHeight, type Measure } from "../engine/text-layout";
import { anchorOf } from "../platform/image-import";

export interface PlaceTarget {
  readonly engine: Pick<Engine, "run" | "select" | "textStyle" | "camera" | "state">;
  readonly stage: HTMLElement;
  readonly measure: Measure;
}

export function placeText(t: PlaceTarget, text: string): string | null {
  if (text === "") return null;
  const { color, size } = t.engine.textStyle();
  const spans = plainSpans(text);
  const boxWidth = Math.ceil(t.measure(text, size) + size / 2);
  const boxHeight = Math.ceil(richBoxHeight(layoutRich(spans, { size }, boxWidth, t.measure)));
  const [cx, cy] = anchorOf(t.stage.getBoundingClientRect(), t.engine.camera(), null);
  const change = t.engine.run({
    type: "SetText", page: t.engine.state().page, id: null, x: cx - boxWidth / 2, y: cy - boxHeight / 2,
    content: text, color, size, boxWidth, boxHeight, spans,
  });
  const id = change?.ids[0];
  if (id === undefined) return null;
  t.engine.select([id]);
  return id;
}
```

- [ ] **Étape 3 : `apps/web/src/ui/DiceWindow.tsx`**

```tsx
/**
 * Fenêtre des Dés (OH15, O13, #14) : 1 à 6 dés (2 au départ, nombre gardé pour la séance), faces à points, total en grand.
 * Le résultat est tiré avant toute animation (#13) ; le roulement ne fait que l'atteindre, aucun sous mouvement réduit.
 * « Poser sur la page » écrit le total seul (`placeText`).
 */
import { createSignal, For, Index, onCleanup, type JSX } from "solid-js";
import { rollDice, type RandomSource } from "../chance/random";
import { MAX_DICE, MIN_DICE, type ChanceSession } from "../chance/session";
import { ClassWindow, isControl } from "./ClassWindow";
import { Icon } from "./IconButton";

export const ROLL_MS = 600;

export interface DiceWindowProps {
  readonly mount: HTMLElement;
  readonly session: ChanceSession;
  readonly random: RandomSource;
  reducedMotion(): boolean;
  place(text: string): string | null;
  close(refocus: boolean): void;
}

/** Points d'une face sur une grille de 40. */
const PIPS: Readonly<Record<number, readonly (readonly [number, number])[]>> = {
  1: [[20, 20]],
  2: [[11, 11], [29, 29]],
  3: [[11, 11], [20, 20], [29, 29]],
  4: [[11, 11], [29, 11], [11, 29], [29, 29]],
  5: [[11, 11], [29, 11], [20, 20], [11, 29], [29, 29]],
  6: [[11, 11], [29, 11], [11, 20], [29, 20], [11, 29], [29, 29]],
};

function Face(props: { value: number | null }): JSX.Element {
  return (
    <svg class="rb-die" viewBox="0 0 40 40" data-die={props.value ?? 0} aria-hidden="true">
      <rect x="1.5" y="1.5" width="37" height="37" rx="8" />
      <For each={props.value === null ? [] : PIPS[props.value] ?? []}>{([x, y]) => <circle cx={x} cy={y} r="4" />}</For>
    </svg>
  );
}

export function DiceWindow(props: DiceWindowProps): JSX.Element {
  const s = props.session;
  const [faces, setFaces] = createSignal<readonly number[] | null>(null);
  const [rolling, setRolling] = createSignal(false);
  let timer: ReturnType<typeof setTimeout> | undefined;
  onCleanup(() => clearTimeout(timer));
  const total = (): number | null => faces()?.reduce((a, b) => a + b, 0) ?? null;
  const setCount = (n: number): void => {
    s.setDiceCount(n);
    setFaces(null);
  };
  const roll = (): void => {
    setFaces(rollDice(s.diceCount(), props.random));
    clearTimeout(timer);
    if (props.reducedMotion()) return void setRolling(false);
    setRolling(true);
    timer = setTimeout(() => setRolling(false), ROLL_MS);
  };
  const key = (e: KeyboardEvent): boolean => {
    if (e.ctrlKey || e.metaKey || e.altKey) return false;
    if (e.key === "+" || e.key === "=" || e.code === "NumpadAdd") return setCount(s.diceCount() + 1), true;
    if (e.key === "-" || e.key === "−" || e.code === "NumpadSubtract") return setCount(s.diceCount() - 1), true;
    if ((e.key === " " || e.key === "Enter") && !isControl(e.target)) return roll(), true;
    return false;
  };
  return (
    <ClassWindow kind="dice" title="Dés" mount={props.mount} start={s.place("dice")} moved={(p) => s.setPlace("dice", p)} close={props.close} key={key}>
      <div class="rb-dice-count">
        <button type="button" data-dice-less aria-label="Un dé de moins" disabled={s.diceCount() <= MIN_DICE} onClick={() => setCount(s.diceCount() - 1)}>
          <Icon name="minus" />
        </button>
        <span class="rb-dice-n" aria-live="polite">{s.diceCount()} {s.diceCount() > 1 ? "dés" : "dé"}</span>
        <button type="button" data-dice-more aria-label="Un dé de plus" disabled={s.diceCount() >= MAX_DICE} onClick={() => setCount(s.diceCount() + 1)}>
          <Icon name="plus" />
        </button>
      </div>
      <button type="button" class="rb-dice-roll" data-dice-roll aria-label="Jeter les dés" onClick={roll}>
        <span class="rb-dice-faces" data-dice-faces data-rolling={rolling() ? "1" : "0"}>
          <Index each={Array.from({ length: s.diceCount() }, (_, i) => faces()?.[i] ?? null)}>{(v) => <Face value={v()} />}</Index>
        </span>
      </button>
      <output class="rb-dice-total" data-dice-total aria-live="polite">{total() ?? ""}</output>
      <button type="button" data-dice-place disabled={total() === null} onClick={() => { const t = total(); if (t !== null) props.place(String(t)); }}>
        Poser sur la page
      </button>
    </ClassWindow>
  );
}
```
Fin de `apps/web/src/ui/chance.css` :
```css
.rb-dice-count { display: flex; align-items: center; justify-content: center; gap: var(--rf-space-md, 16px); }
.rb-dice-n { min-inline-size: 5ch; text-align: center; font-size: 15px; }
.rb-cw .rb-dice-roll { display: grid; place-items: center; min-block-size: 120px; border: none; background: var(--rf-gray-50); }
.rb-dice-faces { display: flex; flex-wrap: wrap; justify-content: center; gap: 12px; }
.rb-die { inline-size: 64px; block-size: 64px; }
.rb-die rect { fill: #ffffff; stroke: var(--rf-navy-700); stroke-width: 2; }
.rb-die circle { fill: var(--rf-navy-900); }
.rb-dice-faces[data-rolling="1"] .rb-die { animation: rb-dice-shake 600ms ease-out; }
@keyframes rb-dice-shake { 0% { transform: rotate(0); } 25% { transform: rotate(-18deg); } 50% { transform: rotate(14deg); } 75% { transform: rotate(-8deg); } 100% { transform: rotate(0); } }
.rb-dice-total { display: block; min-block-size: 72px; text-align: center; font-size: 64px; font-weight: 700; line-height: 72px; color: var(--rf-navy-900); }
@media (prefers-reduced-motion: reduce) { .rb-dice-faces[data-rolling="1"] .rb-die { animation: none; } }
```

- [ ] **Étape 4 : registre, hôte, icônes, notice**

`apps/web/src/toolbar.ts`, fin d'`ACTION_TABLE` (après `compass: { label: "Compas" },`) :
```ts
  // OH15 : le hasard (chapitre 5, lot D), onglet « Classe » de la boîte.
  dice: { label: "Dés" },
```
Si `ActionId` est une union écrite à la main plutôt que `keyof typeof ACTION_TABLE` (`git grep -n "export type ActionId" apps/web/src/toolbar.ts`), y ajouter `"dice"` en fin (T6 : `"name-draw"`).
`apps/web/src/class-tools.ts`, fin de `CLASS_TOOLS` :
```ts
  // OH15 : le hasard (chapitre 5, lot D), onglet « Classe ».
  { item: action("dice") },
```
`apps/web/src/app/toolbar-host.ts` : `import type { ChanceKind } from "../chance/session";` ; fin de `HostTargets` (après `selection(a: SelectionAction): void;`) :
```ts
  /** OH15 : ouvre (ou ramène le focus sur) la fenêtre des Dés ou du Tirage au sort ; absent (hôte partiel) : sans effet. */
  chance?(kind: ChanceKind): void;
```
`ACTIONS`, après `compass: (t) => t.instrument?.("compass"),` :
```ts
  dice: (t) => t.chance?.("dice"),
```
`apps/web/src/ui/icons.ts`, fin d'`ICONS` (après la ligne `"rotate-ccw"`) :
```ts
  // OH15 : le hasard. Lucide (7981a0798a) : dices, shuffle, recopiées telles quelles.
  "dices": [["rect", { width: "12", height: "12", x: "2", y: "10", rx: "2", ry: "2" }], ["path", { d: "m17.92 14 3.5-3.5a2.24 2.24 0 0 0 0-3l-5-4.92a2.24 2.24 0 0 0-3 0L10 6" }], ["path", { d: "M6 18h.01" }], ["path", { d: "M10 14h.01" }], ["path", { d: "M15 6h.01" }], ["path", { d: "M18 9h.01" }]],
  "shuffle": [["path", { d: "m18 14 4 4-4 4" }], ["path", { d: "m18 2 4 4-4 4" }], ["path", { d: "M2 18h1.973a4 4 0 0 0 3.3-1.7l5.454-8.6a4 4 0 0 1 3.3-1.7H22" }], ["path", { d: "M2 6h1.972a4 4 0 0 1 3.6 2.2" }], ["path", { d: "M22 18h-6.041a4 4 0 0 1-3.3-1.8l-.359-.45" }]],
```
Fin d'`ACTION_ICONS` (dernière ligne avant `});`) :
```ts
  dice: "dices",
```
`THIRD_PARTY_NOTICES.md`, après la ligne 682 (instruments OH45) :
```markdown
- Le hasard (OH15) : `dices` (Dés), `shuffle` (Tirage au sort), lues au même commit `7981a0798a` par `gh api`, recopiées telles quelles.
```

- [ ] **Étape 5 : `apps/web/src/ui/App.tsx`**

Imports : `cryptoSource` (`../chance/random`), `createChanceSession`, `type ChanceKind`, `type ChanceSession` (`../chance/session`), `placeText` (`../chance/place`), `DiceWindow` (`./DiceWindow`).
Après la ligne 285 (`const instruments = createInstrumentHost(…)`) :
```tsx
  // OH15 (#9, #19) : fenêtres du hasard ; état de séance par onglet (jamais enregistré), ouverture commune aux onglets.
  const chanceSessions = new WeakMap<BoardSession, ChanceSession>();
  const chanceOf = (b: BoardSession): ChanceSession => {
    let s = chanceSessions.get(b);
    if (s === undefined) {
      s = createChanceSession();
      chanceSessions.set(b, s);
    }
    return s;
  };
  const [chanceOpen, setChanceOpen] = createSignal<ReadonlySet<ChanceKind>>(new Set());
  const random = cryptoSource();
  const reducedMotion = (): boolean => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
  const openChance = (k: ChanceKind): void => {
    setChanceOpen((s) => new Set(s).add(k));
    queueMicrotask(() => document.querySelector<HTMLElement>(`[data-class-window="${k}"]`)?.focus());
  };
  const closeChance = (k: ChanceKind, refocus: boolean): void => {
    setChanceOpen((s) => {
      const n = new Set(s);
      n.delete(k);
      return n;
    });
    if (refocus) document.querySelector<HTMLElement>('button[data-item="class-tools"]')?.focus();
  };
```
Dans les cibles de l'hôte, après `instrument: (kind) => { … },` :
```tsx
      chance: (kind) => {
        if (!annotating()) leaveEditor(() => openChance(kind));
      },
```
Après le bloc `<Show when={!annotating()}> … <InstrumentBar … /> </Show>` (ligne ~905), un seul bloc :
```tsx
          {/* OH15 (DA-5) : fenêtres du hasard dans .rb-stages ; aucune en annotation ; gardées au changement de page ; une
              séance par onglet (remontées au changement d'onglet, place et tirés de l'onglet). */}
          <Show when={annotating() ? undefined : board()} keyed>
            {(b) => (
              <>
                <Show when={chanceOpen().has("dice")}>
                  <DiceWindow
                    mount={props.stages}
                    session={chanceOf(b)}
                    random={random}
                    reducedMotion={reducedMotion}
                    place={(text) => placeText({ engine: b.engine, stage: b.stage, measure: b.measure }, text)}
                    close={(r) => closeChance("dice", r)}
                  />
                </Show>
              </>
            )}
          </Show>
```
Le fragment `<> … </>` reçoit en T6 la fenêtre du Tirage, dans le même bloc.

- [ ] **Étape 6 : vert, `tsc`, commit**

Run : la commande de la section → `8 passed` ; `tsc` muet.
```bash
cd /Users/jeromedenis/.cache/tmp/oh15-clone
for f in apps/web/src/chance/place.ts apps/web/src/chance/place.test.ts apps/web/src/ui/DiceWindow.tsx apps/web/src/ui/DiceWindow.test.tsx apps/web/src/class-tools.ts apps/web/src/class-tools.test.ts apps/web/src/toolbar.ts apps/web/src/app/toolbar-host.ts apps/web/src/app/toolbar-host.test.ts apps/web/src/ui/icons.ts apps/web/src/ui/icons.test.ts THIRD_PARTY_NOTICES.md apps/web/src/ui/App.tsx apps/web/src/profile-edit.test.ts apps/web/src/ui/chance.css; do git add "$f"; done
git commit -m "feat(oh15): dice window with total placed as text on the page

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git push
```
Rapport : sorties lues, et les lignes `Réutilisation : appelé …` (class-tools, toolbar, toolbar-host, icons, IconButton, engine/text-layout/image-import/rich-text).

---

<a id="tache-t6"></a>
### Tâche T6 — Le Tirage au sort : fenêtre, listes écrites, vignette

**Objectif :** vignette « Tirage au sort » ; fenêtre : zone de texte (une ligne par nom), écrite dans le document à la
sortie du champ, à Échap, à « Tirer » et à la fermeture, jamais à chaque frappe ; « Tirer » (nom en grand,
`aria-live`), case « Ne pas tirer deux fois le même » cochée, « Tous les noms sont sortis » et « Recommencer » ; Ctrl+V
hors zone ajoute à la fin ; plusieurs listes (choix dès deux, « Nouvelle liste », « Supprimer la liste » avec question) ;
ouvrir sans liste n'écrit rien (#7, #9, #10, #11, #16, S3, S4).

**Fichiers :**
- Créer : `apps/web/src/ui/DrawWindow.tsx`, `apps/web/src/ui/DrawWindow.test.tsx`
- Modifier : `apps/web/src/toolbar.ts` (fin d'`ACTION_TABLE`), `apps/web/src/class-tools.ts` (fin de `CLASS_TOOLS`), `apps/web/src/class-tools.test.ts`, `apps/web/src/app/toolbar-host.ts` (`ACTIONS` après `dice`), `apps/web/src/app/toolbar-host.test.ts`, `apps/web/src/ui/icons.ts` (fin d'`ACTION_ICONS`), `apps/web/src/ui/icons.test.ts`, `apps/web/src/ui/App.tsx` (bloc OH15 de T5), `apps/web/src/profile-edit.test.ts:101`, `apps/web/src/ui/chance.css` (fin), `scripts/essais/oh12-outils-classe-navigateur.mjs:86` (compte des vignettes)

**Interfaces :**
- Consomme : T2 `NameList`, `MAX_NAME_LISTS` ; T3 `parseNames`, `namesText`, `appendNames`, `drawIndex`, `randomInt`, `RandomSource`, `ChanceSession` (`drawn`, `markDrawn`, `reset`, `follow`, `listId`, `setListId`) ; T4 `ClassWindow` (`initialFocus`, `paste`), `isControl` ; T5 dans l'App : `chanceOf`, `chanceOpen`, `closeChance`, `random`, `reducedMotion`, bloc `<Show … keyed>`.
- Produit : `DrawWindow(props: DrawWindowProps): JSX.Element` avec `interface DrawWindowProps { readonly mount: HTMLElement; readonly session: ChanceSession; readonly random: RandomSource; reducedMotion(): boolean; lists(): readonly NameList[]; write(lists: readonly NameList[]): boolean; confirm(message: string): Promise<boolean>; close(refocus: boolean): void }` ; constantes `DEFAULT_LIST_TITLE = "Classe"`, `ALL_DRAWN = "Tous les noms sont sortis"`, `CUT_NOTICE`, `removeQuestion(title)` ; fonction interne `picked(i: number): void` (T7 la passe à la Roue) ; attributs `data-draw-names`, `data-draw-go`, `data-draw-unique`, `data-draw-result`, `data-draw-again`, `data-draw-done`, `data-draw-list`, `data-draw-new`, `data-draw-remove`, `data-draw-cut`, `data-draw-count` (nombre seul).
- Réutilise : `apps/web/src/class-tools.ts:19` — `{ item: action("name-draw") }`.
- Réutilise : `apps/web/src/toolbar.ts:122` — `ACTION_TABLE["name-draw"] = { label: "Tirage au sort" }`.
- Réutilise : `apps/web/src/app/toolbar-host.ts:80` — `ACTIONS["name-draw"] = (t) => t.chance?.("draw")` ; `HostTargets.confirm(message)` (question oui / non).
- Réutilise : `apps/web/src/ui/icons.ts:263` — `ACTION_ICONS["name-draw"] = "shuffle"`.
- Réutilise : `apps/web/src/engine/input/keys.ts:27` — `inEditable` (via `ClassWindow`) : la zone de texte garde Entrée et son collage.

**Patron à ne pas reprendre (concepteur-critique) :**
- Écrire la liste à chaque frappe (`onInput` → `SetNameLists`) : une étape par lettre (#7). Écrire au `change`, à Échap, à « Tirer », à la fermeture.
- Lier `value={…}` de la zone de texte à un signal : Solid réaffecte `value` à chaque mise à jour et le curseur saute. Mettre la valeur par un `createEffect` seulement hors saisie.
- Créer la liste « Classe » dans le document à l'ouverture : une étape et un onglet « modifié » pour rien (RF2). Elle reste un brouillon tant qu'aucun nom n'est écrit.
- Garder des rangs tirés après une annulation : `session.follow` remet à zéro dès que les noms changent (RF1).
- Chemin de référence : `apps/web/src/ui/InstrumentLayer.tsx:476-490` (écouteurs posés au montage, retirés au démontage) et `apps/web/src/app/board-io.ts` (l'état Yrs entier part au fichier : rien à ajouter pour l'enregistrement).

**Test et commande bornée :** `cd /Users/jeromedenis/.cache/tmp/oh15-clone/apps/web && nice -n 19 npx vitest run src/ui/DrawWindow.test.tsx src/class-tools.test.ts src/app/toolbar-host.test.ts src/ui/icons.test.ts src/profile-edit.test.ts src/ui/App.test.tsx` → `Test Files  6 passed (6)` ; `DrawWindow` : 11 tests dont `ouvrir sans liste : aucune écriture` et `annuler une liste remet les tirés à zéro` ; `nice -n 19 npx tsc --noEmit -p apps/web` muet.

**Contraintes (recopiées) :**
- GC1 — Une tâche à la fois, un seul sous-agent sur le Mac (8 Go).
- GC3 — Modules Wasm présents pour `tsc` (sinon `scp` de GC3) ; jamais commités.
- GC4 — Preuve sur le Mac en `nice -n 19`.
- GC5 — Commit : fichiers un par un, auteur `jejeasterix`, message anglais + `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, `git push` sans `--force`.
- GC6 — Aucun nom dans `console.*`, un avis, un message, un attribut `data-*`, les réglages ni le stockage local (le nom tiré n'est que du texte de l'`output`).
- GC8 — `drawIndex` et `randomInt` sur `props.random` ; aucun `Math.random`.
- GC9 — Ajouts en fin de tables ; dans `App.tsx`, la fenêtre va dans le bloc `<Show>` d'OH15 (pas de second bloc).
- GC10 — Styles dans `chance.css`, `var(--rb-btn-m)` ; nom tiré d'au moins 64 px.
- GC12 — Libellés : « Tirage au sort », « Tirer », « Ne pas tirer deux fois le même », « Tous les noms sont sortis », « Recommencer », « Nouvelle liste », « Supprimer la liste », « Classe ».
- GC13 — Rapport : une ligne `Réutilisation :` par ligne `Réutilise :`.

**Interdits :** `localStorage` ; enregistrer les tirés ; un nom dans `data-*` ou `aria-label` ; `transact_untracked` ou un
autre chemin que `engine.run`.

**Critère « terminé » :** les 6 fichiers verts, `tsc` muet ; l'essai OH12 compte 5 vignettes ; commit poussé.

**Étapes :**

- [ ] **Étape 1 : tests (rouges)** — `apps/web/src/ui/DrawWindow.test.tsx`

```tsx
// @vitest-environment happy-dom
import { cleanup, render } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { NameList } from "../core/api";
import type { RandomSource } from "../chance/random";
import { createChanceSession } from "../chance/session";
import { ALL_DRAWN, DrawWindow } from "./DrawWindow";

afterEach(cleanup);
const cycle = (...xs: number[]): RandomSource => { let i = 0; return () => xs[i++ % xs.length]!; };
const ALICE = ["Alice", "Bruno", "Chloé", "David"];

function open(initial: readonly NameList[] = [], confirm = true) {
  const mount = document.createElement("div");
  document.body.appendChild(mount);
  const [lists, setLists] = createSignal<readonly NameList[]>(initial);
  const history: (readonly NameList[])[] = [];
  const write = vi.fn((next: readonly NameList[]) => { history.push(lists()); setLists(next); return true; });
  const undo = () => setLists(history.pop() ?? []);
  const session = createChanceSession();
  render(() => (
    <DrawWindow mount={mount} session={session} random={cycle(0)} reducedMotion={() => true} lists={lists} write={write}
      confirm={() => Promise.resolve(confirm)} close={() => undefined} />
  ));
  const q = <T extends Element>(s: string) => mount.querySelector<T>(s)!;
  const area = () => q<HTMLTextAreaElement>("[data-draw-names]");
  const type = (text: string) => {
    area().value = text;
    area().dispatchEvent(new Event("input", { bubbles: true }));
    area().dispatchEvent(new Event("change", { bubbles: true }));
  };
  const root = () => q<HTMLElement>("[data-class-window='draw']");
  const press = (key: string, target: Element = root(), mods: KeyboardEventInit = {}) =>
    target.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...mods }));
  return { mount, q, area, type, root, press, write, lists, undo, session };
}

describe("DrawWindow (O14, #7, #9, #10, #16)", () => {
  it("ouvrir sans liste : aucune écriture ; « Classe » montrée ; Tirer grisé ; focus dans la zone", () => {
    const { q, write, area } = open();
    expect(write).not.toHaveBeenCalled();
    expect(q("[data-class-window='draw']").getAttribute("aria-label")).toBe("Tirage au sort");
    expect(q<HTMLButtonElement>("[data-draw-go]").disabled).toBe(true);
    expect(document.activeElement).toBe(area());
    expect(q<HTMLInputElement>("[data-draw-unique]").checked).toBe(true);
  });
  it("taper puis quitter la zone écrit une fois la liste « Classe »", () => {
    const { type, write, lists } = open();
    type("Alice\nBruno\n\n Chloé \nDavid");
    expect(write).toHaveBeenCalledTimes(1);
    expect(lists()[0]).toMatchObject({ title: "Classe", names: ALICE });
  });
  it("frappe sans sortie : aucune écriture ; Échap dans la zone écrit et rend le focus à la fenêtre", () => {
    const { area, write, press, root } = open();
    area().value = "Alice";
    area().dispatchEvent(new Event("input", { bubbles: true }));
    expect(write).not.toHaveBeenCalled();
    press("Escape", area());
    expect(write).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(root());
  });
  it("case cochée : quatre noms différents, puis « Tous les noms sont sortis » ; Recommencer rend Tirer", () => {
    const { q } = open([{ id: "a", title: "Classe", names: ALICE }]);
    const seen = new Set<string>();
    for (let i = 0; i < 4; i++) {
      q<HTMLButtonElement>("[data-draw-go]").click();
      seen.add(q("[data-draw-result]").textContent ?? "");
    }
    expect([...seen].sort()).toEqual([...ALICE].sort());
    expect(q("[data-draw-done]").textContent).toBe(ALL_DRAWN);
    expect(q<HTMLButtonElement>("[data-draw-go]").disabled).toBe(true);
    q<HTMLButtonElement>("[data-draw-again]").click();
    expect(q<HTMLButtonElement>("[data-draw-go]").disabled).toBe(false);
  });
  it("case décochée : un nom peut ressortir, jamais « tous sortis »", () => {
    const { q } = open([{ id: "a", title: "Classe", names: ["Alice"] }]);
    q<HTMLInputElement>("[data-draw-unique]").click();
    for (let i = 0; i < 3; i++) q<HTMLButtonElement>("[data-draw-go]").click();
    expect(q("[data-draw-result]").textContent).toBe("Alice");
    expect(mountHas(q, "[data-draw-done]")).toBe(false);
  });
  it("clavier : Entrée et Espace hors zone tirent ; Ctrl+Entrée dans la zone écrit puis tire", () => {
    const { q, press, area, write } = open([{ id: "a", title: "Classe", names: ALICE }]);
    press("Enter");
    expect(q("[data-draw-result]").textContent).not.toBe("");
    area().value = "Zoé";
    area().dispatchEvent(new Event("input", { bubbles: true }));
    press("Enter", area(), { ctrlKey: true });
    expect(write).toHaveBeenCalledTimes(1);
    expect(q("[data-draw-result]").textContent).toBe("Zoé");
  });
  it("Ctrl+V hors zone : trois noms ajoutés à la fin, une écriture", () => {
    const { root, lists, write } = open([{ id: "a", title: "Classe", names: ["Alice"] }]);
    const e = new Event("paste", { bubbles: true, cancelable: true }) as ClipboardEvent;
    Object.defineProperty(e, "clipboardData", { value: { getData: () => "Bruno\nChloé\nDavid" } });
    root().dispatchEvent(e);
    expect(write).toHaveBeenCalledTimes(1);
    expect(lists()[0]!.names).toEqual(ALICE);
  });
  it("annuler une liste remet les tirés à zéro", () => {
    const { q, type, undo } = open([{ id: "a", title: "Classe", names: ALICE }]);
    q<HTMLButtonElement>("[data-draw-go]").click();
    expect(q("[data-draw-count]").textContent).toBe("3");
    type("Alice\nBruno\nChloé\nDavid\nEmma");
    undo();
    expect(q("[data-draw-count]").textContent).toBe("4");
  });
  it("collage trop long : coupé et dit, sans nom dans le message", () => {
    const { type, q, lists } = open();
    type(Array.from({ length: 205 }, (_, i) => `N${i}`).join("\n"));
    expect(lists()[0]!.names).toHaveLength(200);
    expect(q("[data-draw-cut]").textContent).not.toContain("N1");
  });
  it("plusieurs listes : choix visible dès deux ; Nouvelle liste ; Supprimer après la question", async () => {
    const { q, mount, lists } = open([{ id: "a", title: "Classe", names: ALICE }]);
    expect(mountHas(q, "[data-draw-list]")).toBe(false);
    q<HTMLButtonElement>("[data-draw-new]").click();
    expect(lists()).toHaveLength(2);
    expect(mount.querySelectorAll("[data-draw-list] option")).toHaveLength(2);
    q<HTMLButtonElement>("[data-draw-remove]").click();
    await Promise.resolve();
    await Promise.resolve();
    expect(lists()).toHaveLength(1);
  });
  it("aucun nom dans un attribut data-*", () => {
    const { q, mount } = open([{ id: "a", title: "Classe", names: ["Zoé-secret"] }]);
    q<HTMLButtonElement>("[data-draw-go]").click();
    const attrs = [...mount.querySelectorAll("*")].flatMap((el) => [...el.attributes].filter((a) => a.name.startsWith("data-")).map((a) => a.value));
    expect(attrs.some((v) => v.includes("Zoé"))).toBe(false);
  });
});

function mountHas(q: (s: string) => Element | null, s: string): boolean {
  return q(s) !== null;
}
```
`class-tools.test.ts` : la liste attendue devient `["laser", "ephemeral-pen", "present", "dice", "name-draw"]` et les
libellés `[…, "Dés", "Tirage au sort"]` (titre : « cinq outils … ») ; ajouter dans le test OH15 de T5 :
`ACTIONS["name-draw"]!({ chance } as unknown as HostTargets);` et attendre `chance.mock.calls` = `[["dice"], ["draw"]]`.
`icons.test.ts` (test OH15) : `expect(ACTION_ICONS["name-draw"]).toBe("shuffle");`.
`profile-edit.test.ts:101` : `"name-draw"` après `"dice"`.
`toolbar-host.test.ts` : `"name-draw"` → `chance("draw")`, à la suite du test OH15 de T5.
Run : la commande de la section → FAIL.

- [ ] **Étape 2 : `apps/web/src/ui/DrawWindow.tsx`**

```tsx
/**
 * Fenêtre du Tirage au sort (OH15, O14) : listes de noms du tableau (`meta.nameLists`), écrites par `SetNameLists` à la
 * sortie du champ, à Échap, à « Tirer » et à la fermeture (une étape par séance d'édition, #7). Sans liste, « Classe »
 * est un brouillon : rien n'est écrit avant un nom (RF2). Tirés en mémoire de l'onglet (`ChanceSession`), remis à zéro
 * dès que les noms changent, annulation comprise (#9). Aucun nom hors du texte de l'`output` (GC6).
 */
import { createEffect, createMemo, createSignal, For, Show, type JSX } from "solid-js";
import { MAX_NAME_LISTS, type NameList } from "../core/api";
import { appendNames, namesText, parseNames } from "../chance/names";
import { drawIndex, randomInt, type RandomSource } from "../chance/random";
import type { ChanceSession } from "../chance/session";
import { ClassWindow, isControl } from "./ClassWindow";

export const DEFAULT_LIST_TITLE = "Classe";
export const ALL_DRAWN = "Tous les noms sont sortis";
export const CUT_NOTICE = "Liste coupée : 200 noms au plus, 80 caractères par nom.";
export const removeQuestion = (title: string): string => `Supprimer la liste « ${title} » ? Ctrl+Z la rétablit.`;

export interface DrawWindowProps {
  readonly mount: HTMLElement;
  readonly session: ChanceSession;
  readonly random: RandomSource;
  reducedMotion(): boolean;
  lists(): readonly NameList[];
  /** `SetNameLists` par `engine.run` ; vrai si la commande est passée. */
  write(lists: readonly NameList[]): boolean;
  confirm(message: string): Promise<boolean>;
  close(refocus: boolean): void;
}

export function DrawWindow(props: DrawWindowProps): JSX.Element {
  const s = props.session;
  const newId = (taken: readonly NameList[]): string => {
    for (;;) {
      const id = `l${randomInt(2 ** 32, props.random).toString(36)}`;
      if (!taken.some((l) => l.id === id)) return id;
    }
  };
  const draft: NameList = { id: newId(props.lists()), title: DEFAULT_LIST_TITLE, names: [] };
  const current = createMemo((): NameList => {
    const ls = props.lists();
    return ls.find((l) => l.id === s.listId()) ?? ls[0] ?? draft;
  });
  const stored = (): boolean => props.lists().some((l) => l.id === current().id);
  const [editing, setEditing] = createSignal<string | null>(null);
  const [unique, setUnique] = createSignal(true);
  const [result, setResult] = createSignal<string | null>(null);
  const [cut, setCut] = createSignal(false);
  let area!: HTMLTextAreaElement;
  createEffect(() => s.follow(current().id, current().names));
  createEffect(() => {
    const t = namesText(current().names);
    if (editing() === null && area.value !== t) area.value = t;
  });
  const pool = (): number[] => {
    const c = current();
    const d = s.drawn(c.id);
    return c.names.map((_, i) => i).filter((i) => !unique() || !d.has(i));
  };
  const done = (): boolean => unique() && current().names.length > 0 && pool().length === 0;
  const save = (names: readonly string[]): void => {
    const c = current();
    if (names.length === c.names.length && names.every((n, i) => n === c.names[i])) return;
    const ls = props.lists();
    const next = stored() ? ls.map((l) => (l.id === c.id ? { ...l, names: [...names] } : l)) : [...ls, { ...c, names: [...names] }];
    if (props.write(next)) {
      s.setListId(c.id);
      setResult(null);
    }
  };
  const commit = (): void => {
    const t = editing();
    if (t === null) return;
    setEditing(null);
    const r = parseNames(t);
    setCut(r.cut);
    save(r.names);
  };
  const picked = (i: number): void => {
    const c = current();
    if (unique()) s.markDrawn(c.id, i);
    setResult(c.names[i] ?? null);
  };
  let spin: (() => void) | null = null; // T7 : la Roue s'y branche
  const draw = (): void => {
    commit();
    if (pool().length === 0) return;
    if (s.view() === "wheel" && spin !== null) return spin();
    picked(drawIndex(pool(), props.random));
  };
  const again = (): void => {
    s.reset(current().id);
    setResult(null);
  };
  const paste = (text: string): void => {
    commit();
    const r = appendNames(current().names, text);
    setCut(r.cut);
    save(r.names);
  };
  const addList = (): void => {
    commit();
    const base = stored() ? props.lists() : [...props.lists(), current()];
    if (base.length >= MAX_NAME_LISTS) return;
    const l: NameList = { id: newId(base), title: `Liste ${base.length + 1}`, names: [] };
    if (props.write([...base, l])) {
      s.setListId(l.id);
      setResult(null);
      area.focus();
    }
  };
  const removeList = (): void => {
    commit();
    const c = current();
    if (!stored()) return;
    void props.confirm(removeQuestion(c.title)).then((ok) => {
      if (!ok) return;
      const rest = props.lists().filter((l) => l.id !== c.id);
      if (props.write(rest)) {
        s.setListId(rest[0]?.id ?? null);
        setResult(null);
      }
    });
  };
  const key = (e: KeyboardEvent): boolean => {
    if (e.target === area) {
      if (e.key === "Escape") {
        commit();
        area.closest<HTMLElement>("[data-class-window]")?.focus();
        return true;
      }
      if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) return draw(), true;
      return false;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return false;
    if ((e.key === "Enter" || e.key === " ") && !isControl(e.target)) return draw(), true;
    return false;
  };
  const close = (r: boolean): void => {
    commit();
    props.close(r);
  };
  return (
    <ClassWindow kind="draw" title="Tirage au sort" mount={props.mount} start={s.place("draw")} moved={(p) => s.setPlace("draw", p)}
      close={close} key={key} paste={paste} initialFocus={() => (current().names.length === 0 ? area : null)}>
      <Show when={props.lists().length >= 2}>
        <select class="rb-draw-list" data-draw-list aria-label="Liste" value={current().id}
          onChange={(e) => { commit(); s.setListId(e.currentTarget.value); setResult(null); }}>
          <For each={props.lists()}>{(l) => <option value={l.id}>{l.title}</option>}</For>
        </select>
      </Show>
      <textarea ref={area} class="rb-draw-names" data-draw-names aria-label="Noms, un par ligne" rows={6} spellcheck={false}
        onInput={(e) => setEditing(e.currentTarget.value)} onChange={commit} />
      <Show when={cut()}><p class="rb-draw-note" data-draw-cut>{CUT_NOTICE}</p></Show>
      <label class="rb-draw-unique">
        <input type="checkbox" data-draw-unique checked={unique()} onChange={(e) => setUnique(e.currentTarget.checked)} />
        Ne pas tirer deux fois le même
      </label>
      <p class="rb-draw-left">Restants : <span data-draw-count>{pool().length}</span></p>
      <output class="rb-draw-result" data-draw-result aria-live="polite">{result() ?? ""}</output>
      <Show when={done()}>
        <p class="rb-draw-note" data-draw-done>{ALL_DRAWN}</p>
        <button type="button" data-draw-again onClick={again}>Recommencer</button>
      </Show>
      <div class="rb-draw-actions">
        <button type="button" class="rb-draw-go" data-draw-go disabled={current().names.length === 0 || done()} onClick={draw}>Tirer</button>
        <button type="button" data-draw-new disabled={props.lists().length >= MAX_NAME_LISTS} onClick={addList}>Nouvelle liste</button>
        <button type="button" data-draw-remove disabled={!stored()} onClick={removeList}>Supprimer la liste</button>
      </div>
    </ClassWindow>
  );
}
```
Note : `ref={area}` est posé à la création des enfants, avant le premier `createEffect` qui lit `area.value` ; si
TypeScript se plaint de `let area!`, garder l'assertion définie. Le test « Tirer grisé quand vide » et le focus initial
passent par `initialFocus`.

Fin de `apps/web/src/ui/chance.css` :
```css
.rb-draw-names { inline-size: 100%; min-block-size: 144px; padding: 12px; border: 1px solid #e0e0e8; border-radius: 12px; font: inherit; font-size: 16px; resize: vertical; }
.rb-draw-list { min-block-size: var(--rb-btn-m); border: 1px solid #e0e0e8; border-radius: 12px; font: inherit; font-size: 15px; }
.rb-draw-unique { display: flex; align-items: center; gap: var(--rf-space-sm, 8px); min-block-size: var(--rb-btn-m); font-size: 15px; }
.rb-draw-unique input { inline-size: 24px; block-size: 24px; }
.rb-draw-left, .rb-draw-note { margin: 0; font-size: 15px; color: var(--rf-gray-800); }
.rb-draw-result { display: block; min-block-size: 80px; text-align: center; font-size: 64px; font-weight: 700; line-height: 80px; overflow-wrap: anywhere; color: var(--rf-navy-900); }
.rb-draw-actions { display: flex; flex-wrap: wrap; gap: var(--rf-space-sm, 8px); }
.rb-cw .rb-draw-go { background: var(--rf-navy-500); border-color: var(--rf-navy-500); color: #ffffff; font-weight: 600; }
```

- [ ] **Étape 3 : registre, hôte, icône, App**

`toolbar.ts`, après `dice: { label: "Dés" },` : `  "name-draw": { label: "Tirage au sort" },`
`class-tools.ts`, après `{ item: action("dice") },` : `  { item: action("name-draw") },`
`toolbar-host.ts`, après `dice: (t) => t.chance?.("dice"),` : `  "name-draw": (t) => t.chance?.("draw"),`
`icons.ts`, après `dice: "dices",` : `  "name-draw": "shuffle",`
`App.tsx` : importer `DrawWindow` ; dans le fragment du bloc OH15, après le `<Show>` des Dés :
```tsx
                <Show when={chanceOpen().has("draw")}>
                  <DrawWindow
                    mount={props.stages}
                    session={chanceOf(b)}
                    random={random}
                    reducedMotion={reducedMotion}
                    lists={() => {
                      state(); // relu à chaque changement du moteur (écriture, annulation)
                      return b.doc.nameLists();
                    }}
                    write={(lists) => b.engine.run({ type: "SetNameLists", lists }) !== null}
                    confirm={(m) => host.confirm?.(m) ?? Promise.resolve(window.confirm(m))}
                    close={(r) => closeChance("draw", r)}
                  />
                </Show>
```
`host.confirm` : la question oui / non que l'App passe déjà à `HostTargets.confirm` (`git grep -n "confirm" apps/web/src/ui/App.tsx`) ; appeler cette même fonction (pas de `window.confirm` si elle existe).

- [ ] **Étape 4 : essai OH12** — `scripts/essais/oh12-outils-classe-navigateur.mjs:86` :
```js
    check((await tiles.count()) === 5, "S1 : cinq vignettes (OH15 : Dés, Tirage au sort en fin)");
```

- [ ] **Étape 5 : vert, `tsc`, commit**

Run : la commande de la section → `6 passed` ; `tsc` muet.
```bash
cd /Users/jeromedenis/.cache/tmp/oh15-clone
for f in apps/web/src/ui/DrawWindow.tsx apps/web/src/ui/DrawWindow.test.tsx apps/web/src/toolbar.ts apps/web/src/class-tools.ts apps/web/src/class-tools.test.ts apps/web/src/app/toolbar-host.ts apps/web/src/app/toolbar-host.test.ts apps/web/src/ui/icons.ts apps/web/src/ui/icons.test.ts apps/web/src/ui/App.tsx apps/web/src/profile-edit.test.ts apps/web/src/ui/chance.css scripts/essais/oh12-outils-classe-navigateur.mjs; do git add "$f"; done
git commit -m "feat(oh15): name draw window with board name lists

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git push
```

---

<a id="tache-t7"></a>
### Tâche T7 — La Roue : affichage du tirage

**Objectif :** bouton « Roue » / « Liste » dans la fenêtre du Tirage ; une part par nom restant (40 au plus, H2-6),
couleurs de la charte en alternance, nom coupé à 12 caractères dans la part (entier dans le résultat) ; lancée d'un tap,
d'un balayage (la force ne change que la durée et les tours, jamais le nom), d'Entrée ou d'Espace ; 3 à 4 s de
ralentissement ; sous mouvement réduit, posée aussitôt sur la part tirée (#13, #17, #18).

**Fichiers :**
- Créer : `apps/web/src/ui/Wheel.tsx`, `apps/web/src/ui/Wheel.test.tsx`
- Modifier : `apps/web/src/ui/DrawWindow.tsx` (bouton de vue, `<Wheel>`, branchement de `spin`), `apps/web/src/ui/DrawWindow.test.tsx` (un test), `apps/web/src/ui/chance.css` (fin)

**Interfaces :**
- Consomme : T3 `drawIndex`, `randomInt`, `RandomSource`, `session.view()`, `session.setView()` ; T6 `picked(i)`, `spin`, `pool()`, `current()`.
- Produit : `Wheel(props: WheelProps): JSX.Element` avec `interface WheelProps { readonly names: readonly string[]; readonly pool: readonly number[]; readonly random: RandomSource; reducedMotion(): boolean; spun(index: number): void; bind?(spin: () => void): void }` ; `MAX_PARTS = 40`, `LABEL_CHARS = 12`, `SPIN_MS = 3500` ; `partLabel(name: string): string` ; `wheelParts(pool: readonly number[], chosen: number | null, src: RandomSource, max?: number): number[]` ; `stopAngle(from: number, parts: number, at: number, turns: number): number`.
- Réutilise : `apps/web/src/ui/pointer-gesture.ts:19` — `startPointerGesture(e, { move, finish(u, dragged) })` (tap ou balayage).

**Test et commande bornée :** `cd /Users/jeromedenis/.cache/tmp/oh15-clone/apps/web && nice -n 19 npx vitest run src/ui/Wheel.test.tsx src/ui/DrawWindow.test.tsx` → `Test Files  2 passed (2)` ; `Wheel` : 7 tests dont `stopAngle met la part tirée sous le repère` ; `tsc` muet.

**Contraintes (recopiées) :**
- GC1 — Une tâche à la fois, un seul sous-agent sur le Mac (8 Go).
- GC4 — Preuve sur le Mac en `nice -n 19`.
- GC5 — Commit : fichiers un par un, auteur `jejeasterix`, message anglais + `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, `git push` sans `--force`.
- GC6 — Aucun nom dans un attribut `data-*` ni un `aria-label` (les parts portent `data-part` = rang).
- GC8 — Résultat tiré par `drawIndex(pool, random)` avant l'animation ; aucun `Math.random`.
- GC10 — Styles dans `chance.css` ; couleurs par jetons de la charte (`--rf-navy-*`, `--rf-violet-*`).
- GC11 — Mouvement réduit : aucune rotation animée, résultat aussitôt.
- GC12 — Libellés : « Roue », « Liste », « Lancer la roue ».
- GC13 — Rapport : `Réutilisation : appelé pointer-gesture startPointerGesture`.

**Interdits :** laisser la vitesse du balayage choisir la part ; reconstruire les parts quand le seul réservoir change
(la part tirée doit rester sous le repère) ; un outil « Roue » dans la boîte (#1).

**Critère « terminé » :** les deux fichiers verts, `tsc` muet ; commit poussé.

**Étapes :**

- [ ] **Étape 1 : tests (rouges)** — `apps/web/src/ui/Wheel.test.tsx`

```tsx
// @vitest-environment happy-dom
import { cleanup, render } from "@solidjs/testing-library";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { RandomSource } from "../chance/random";
import { partLabel, stopAngle, Wheel, wheelParts } from "./Wheel";

afterEach(cleanup);
const cycle = (...xs: number[]): RandomSource => { let i = 0; return () => xs[i++ % xs.length]!; };
const norm = (a: number) => ((a % 360) + 360) % 360;

describe("Wheel (O15, #13, #17)", () => {
  it("stopAngle met la part tirée sous le repère, toujours plus loin que l'angle de départ", () => {
    for (const [from, n, at] of [[0, 4, 0], [725, 7, 3], [10, 40, 39]] as const) {
      const r = stopAngle(from, n, at, 5);
      expect(r).toBeGreaterThan(from);
      expect(norm((at + 0.5) * (360 / n) + r)).toBeCloseTo(0, 6);
    }
  });
  it("partLabel coupe au-delà de 12 caractères", () => {
    expect(partLabel("Alice")).toBe("Alice");
    expect(partLabel("Marie-Charlotte Dupont")).toBe("Marie-Charl…");
  });
  it("wheelParts : 40 parts au plus, dont le nom tiré ; sous 40 : tout le réservoir", () => {
    const pool = Array.from({ length: 60 }, (_, i) => i);
    const parts = wheelParts(pool, 55, cycle(7, 3, 11));
    expect(parts).toHaveLength(40);
    expect(parts).toContain(55);
    expect(new Set(parts).size).toBe(40);
    expect(wheelParts([1, 2, 3], null, cycle(0))).toEqual([1, 2, 3]);
  });
  it("une part par nom restant", () => {
    const { container } = render(() => <Wheel names={["A", "B", "C"]} pool={[0, 2]} random={cycle(0)} reducedMotion={() => true} spun={() => undefined} />);
    expect(container.querySelectorAll("[data-part]")).toHaveLength(2);
  });
  it("Entrée lance ; sous mouvement réduit le nom tiré est rendu aussitôt", () => {
    const spun = vi.fn();
    const { container } = render(() => <Wheel names={["A", "B", "C"]} pool={[0, 1, 2]} random={cycle(1)} reducedMotion={() => true} spun={spun} />);
    container.querySelector("[data-wheel]")!.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    expect(spun).toHaveBeenCalledWith(1);
  });
  it("sans mouvement réduit : rendu à la fin du ralentissement (3 à 4 s)", () => {
    vi.useFakeTimers();
    try {
      const spun = vi.fn();
      const { container } = render(() => <Wheel names={["A", "B"]} pool={[0, 1]} random={cycle(0)} reducedMotion={() => false} spun={spun} />);
      container.querySelector("[data-wheel]")!.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true, cancelable: true }));
      expect(container.querySelector("[data-wheel]")!.getAttribute("data-turning")).toBe("1");
      vi.advanceTimersByTime(2999);
      expect(spun).not.toHaveBeenCalled();
      vi.advanceTimersByTime(1001);
      expect(spun).toHaveBeenCalledWith(0);
    } finally {
      vi.useRealTimers();
    }
  });
  it("réservoir vide : rien ne tourne", () => {
    const spun = vi.fn();
    const { container } = render(() => <Wheel names={["A"]} pool={[]} random={cycle(0)} reducedMotion={() => true} spun={spun} />);
    container.querySelector("[data-wheel]")!.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    expect(spun).not.toHaveBeenCalled();
  });
});
```
`DrawWindow.test.tsx`, nouveau test :
```tsx
  it("Roue / Liste : la roue montre les restants ; Entrée sur la fenêtre la lance, le nom sort en grand", () => {
    const { q, press } = open([{ id: "a", title: "Classe", names: ALICE }]);
    q<HTMLButtonElement>("[data-draw-view]").click();
    expect(q("[data-draw-view]").textContent).toBe("Liste");
    expect(q("[data-wheel]")).not.toBeNull();
    press("Enter");
    expect(ALICE).toContain(q("[data-draw-result]").textContent);
    q<HTMLButtonElement>("[data-draw-view]").click();
    expect(q("[data-draw-view]").textContent).toBe("Roue");
  });
```
Run : la commande de la section → FAIL.

- [ ] **Étape 2 : `apps/web/src/ui/Wheel.tsx`**

```tsx
/**
 * Roue du tirage (OH15, O15, #17) : affichage du Tirage au sort, pas un outil. Une part par nom restant (40 au plus :
 * au-delà, 40 parts prises au hasard parmi les restants, dont le nom tiré, H2-6 ; le tirage reste fait sur tout le
 * réservoir). Le nom est tiré avant l'animation (#13) ; la force d'un balayage ne change que les tours et la durée.
 */
import { createEffect, createSignal, For, on, onCleanup, type JSX } from "solid-js";
import { drawIndex, randomInt, type RandomSource } from "../chance/random";
import { startPointerGesture } from "./pointer-gesture";

export const MAX_PARTS = 40;
export const LABEL_CHARS = 12;
export const SPIN_MS = 3500;
const R = 96;
const COLORS = ["var(--rf-navy-500)", "var(--rf-violet-600)", "var(--rf-navy-700)", "var(--rf-violet-400)"];

export interface WheelProps {
  readonly names: readonly string[];
  readonly pool: readonly number[];
  readonly random: RandomSource;
  reducedMotion(): boolean;
  spun(index: number): void;
  bind?(spin: () => void): void;
}

export const partLabel = (name: string): string => {
  const c = [...name];
  return c.length > LABEL_CHARS ? `${c.slice(0, LABEL_CHARS - 1).join("")}…` : name;
};

export function wheelParts(pool: readonly number[], chosen: number | null, src: RandomSource, max = MAX_PARTS): number[] {
  if (pool.length <= max) return [...pool];
  if (chosen === null) return pool.slice(0, max);
  const others = pool.filter((i) => i !== chosen);
  for (let k = others.length - 1; k > 0; k--) {
    const j = randomInt(k + 1, src);
    [others[k], others[j]] = [others[j]!, others[k]!];
  }
  const parts = [chosen, ...others.slice(0, max - 1)];
  const at = randomInt(max, src);
  [parts[0], parts[at]] = [parts[at]!, parts[0]!];
  return parts;
}

/** Rotation (degrés, sens horaire) qui pose le milieu de la part `at` sous le repère du haut, `turns` tours plus loin. */
export function stopAngle(from: number, parts: number, at: number, turns: number): number {
  const seg = 360 / parts;
  return Math.ceil(from / 360) * 360 + turns * 360 - (at + 0.5) * seg;
}

const pt = (deg: number, r: number): string => {
  const a = (deg * Math.PI) / 180;
  return `${(r * Math.sin(a)).toFixed(3)} ${(-r * Math.cos(a)).toFixed(3)}`;
};

export function Wheel(props: WheelProps): JSX.Element {
  const [parts, setParts] = createSignal<number[]>(wheelParts(props.pool, null, props.random));
  const [angle, setAngle] = createSignal(0);
  const [ms, setMs] = createSignal(0);
  const [turning, setTurning] = createSignal(false);
  let timer: ReturnType<typeof setTimeout> | undefined;
  onCleanup(() => clearTimeout(timer));
  // Noms changés (écriture, annulation, autre liste) : parts refaites. Le seul réservoir qui change (un nom tiré) ne les
  // refait pas : la part tirée reste sous le repère jusqu'au lancer suivant.
  createEffect(on(() => props.names.join("\n"), () => setParts(wheelParts(props.pool, null, props.random)), { defer: true }));
  const spin = (turns = 5, duration = SPIN_MS): void => {
    if (turning() || props.pool.length === 0) return;
    const chosen = drawIndex(props.pool, props.random);
    const ps = wheelParts(props.pool, chosen, props.random);
    const reduce = props.reducedMotion();
    setParts(ps);
    setMs(reduce ? 0 : duration);
    setAngle(stopAngle(angle(), ps.length, ps.indexOf(chosen), reduce ? 1 : turns));
    if (reduce) return props.spun(chosen);
    setTurning(true);
    timer = setTimeout(() => {
      setTurning(false);
      props.spun(chosen);
    }, duration);
  };
  props.bind?.(() => spin());
  const onDown = (e: PointerEvent): void => {
    const t0 = performance.now();
    const x0 = e.clientX;
    const y0 = e.clientY;
    startPointerGesture(e, {
      move: () => undefined,
      finish: (u, dragged) => {
        if (u === null) return;
        if (!dragged) return spin();
        const speed = Math.hypot(u.clientX - x0, u.clientY - y0) / Math.max(1, performance.now() - t0); // px/ms
        spin(4 + Math.min(4, Math.round(speed * 2)), 3000 + Math.min(1000, Math.round(speed * 500)));
      },
    });
  };
  const onKey = (e: KeyboardEvent): void => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    e.stopPropagation();
    spin();
  };
  const seg = (): number => 360 / Math.max(1, parts().length);
  return (
    <svg class="rb-wheel" viewBox="-110 -110 220 220" role="button" tabIndex={0} aria-label="Lancer la roue" data-wheel
      data-turning={turning() ? "1" : "0"} on:pointerdown={onDown} on:keydown={onKey}>
      <g style={{ transform: `rotate(${angle()}deg)`, transition: ms() > 0 ? `transform ${ms()}ms cubic-bezier(0.17, 0.67, 0.21, 1)` : "none" }}>
        <For each={parts()}>
          {(i, k) => (
            <g data-part={k()}>
              {parts().length === 1
                ? <circle r={R} fill={COLORS[0]} />
                : <path d={`M0 0 L${pt(k() * seg(), R)} A${R} ${R} 0 ${seg() > 180 ? 1 : 0} 1 ${pt((k() + 1) * seg(), R)} Z`} fill={COLORS[k() % COLORS.length]} />}
              <text transform={`rotate(${(k() + 0.5) * seg() - 90}) translate(58 0)`} text-anchor="middle" dominant-baseline="middle" fill="#ffffff" font-size={parts().length > 20 ? 7 : 11}>
                {partLabel(props.names[i] ?? "")}
              </text>
            </g>
          )}
        </For>
      </g>
      <path class="rb-wheel-pointer" d="M-9 -108 L9 -108 L0 -90 Z" />
    </svg>
  );
}
```
Note : avec `turns = 1` sous mouvement réduit, l'angle final reste au-delà de l'angle courant, sans transition.

- [ ] **Étape 3 : brancher la Roue dans `DrawWindow.tsx`**

Importer `Wheel`. Dans le corps, `spin` existe déjà (T6). Dans le JSX, remplacer la `textarea` et ce qui la suit
jusqu'au résultat par :
```tsx
      <button type="button" data-draw-view onClick={() => { commit(); s.setView(s.view() === "list" ? "wheel" : "list"); }}>
        {s.view() === "list" ? "Roue" : "Liste"}
      </button>
      <Show when={s.view() === "wheel"} fallback={null}>
        <Wheel names={current().names} pool={pool()} random={props.random} reducedMotion={props.reducedMotion}
          spun={picked} bind={(f) => { spin = f; }} />
      </Show>
      <textarea ref={area} class="rb-draw-names" data-draw-names aria-label="Noms, un par ligne" rows={6} spellcheck={false}
        hidden={s.view() === "wheel"} onInput={(e) => setEditing(e.currentTarget.value)} onChange={commit} />
```
(la zone reste montée, cachée en vue Roue, pour garder `area` et sa valeur). Quand la vue repasse en liste,
`spin = null` n'est pas nécessaire : `draw()` teste `s.view()`.
Fin de `chance.css` :
```css
.rb-wheel { display: block; inline-size: min(320px, 100%); margin-inline: auto; touch-action: none; cursor: pointer; }
.rb-wheel:focus-visible { outline: 3px solid var(--rf-violet-400); outline-offset: 4px; border-radius: 50%; }
.rb-wheel-pointer { fill: var(--rf-navy-900); }
@media (prefers-reduced-motion: reduce) { .rb-wheel g { transition: none !important; } }
```

- [ ] **Étape 4 : vert, `tsc`, commit**

Run : la commande de la section → `2 passed` ; `tsc` muet.
```bash
cd /Users/jeromedenis/.cache/tmp/oh15-clone
for f in apps/web/src/ui/Wheel.tsx apps/web/src/ui/Wheel.test.tsx apps/web/src/ui/DrawWindow.tsx apps/web/src/ui/DrawWindow.test.tsx apps/web/src/ui/chance.css; do git add "$f"; done
git commit -m "feat(oh15): wheel view of the name draw

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git push
```

---

<a id="tache-t8"></a>
### Tâche T8 — Aide (`?`), CLI (D15), note du format

**Objectif :** l'Aide montre « Le hasard » avec chaque geste du cadrage (doigt puis clavier) ; la CLI garde la règle D15 :
`state` ajoute `nameLists: [{ id, title, count }]` (additif, `roomboard-cli/1` gardé), noms sous `--names` seulement,
`run` refuse une ligne `SetNameLists` mal formée (usage, code 2) et un refus du cœur (code 1) ; la ligne `.roomboard` de
`FORMAT_LOTS` dit le champ ; `cli-essai.mjs` joue l'aller-retour (#22, #24, S3, S5).

**Fichiers :**
- Modifier : `apps/web/src/ui/shortcuts.ts` (après `INSTRUMENT_GESTURES`), `apps/web/src/ui/shortcuts.test.ts`, `apps/web/src/ui/HelpPanel.tsx:71`, `apps/web/src/ui/HelpPanel.test.tsx:25`
- Modifier : `apps/cli/src/ops.ts` (`parseOp`, après la garde `Rotate`), `apps/cli/src/ops.test.ts`, `apps/cli/src/state.ts`, `apps/cli/src/main.ts` (`USAGE.state`, commande `state`), `apps/cli/src/main.test.ts`, `apps/cli/src/formats.ts:69`, `apps/cli/src/formats.test.ts:52`, `scripts/essais/cli-essai.mjs` (bloc OH15 avant `console.log("CLI : OK")`)

**Interfaces :**
- Consomme : T2 `CoreDocument.nameLists()`, `SetNameLists`, `BAD_NAMES_MESSAGE` ; type `GridGesture` (`shortcuts.ts:10`).
- Produit : `CHANCE_GESTURES: readonly GridGesture[]` (14 lignes, ids préfixés `chance-`) ; `CliState.nameLists: readonly NameListState[]` avec `interface NameListState { readonly id: string; readonly title: string; readonly count: number; readonly names?: readonly string[] }` ; `stateOf(doc, file, { page?, points?, names? })` ; option `--names` de `state`.
- Réutilise : `apps/web/src/ui/shortcuts.ts:10`, `:133` ; `apps/web/src/ui/HelpPanel.tsx:71` — `<GestureSection title="Le hasard" rows={CHANCE_GESTURES} attrs={{ "data-group": "Le hasard" }} />`.
- Réutilise : `apps/cli/src/ops.ts:12-21` (`COMMAND_TYPES`, déjà étendu en T2), `apps/cli/src/state.ts` (`stateOf`), `apps/cli/src/main.ts:148-156`, `apps/cli/src/formats.ts` (ligne `.roomboard` de `ROWS`), `scripts/essais/cli-essai.mjs:65` (`etat`, `cli`, `lignesOps`, `verifie`).

**Test et commande bornée :**
- Mac : `cd /Users/jeromedenis/.cache/tmp/oh15-clone/apps/web && nice -n 19 npx vitest run src/ui/shortcuts.test.ts src/ui/HelpPanel.test.tsx` → `Test Files  2 passed (2)`, `Le hasard` présent dans les noms.
- Mac : `cd /Users/jeromedenis/.cache/tmp/oh15-clone/apps/cli && ROOMBOARD_WASM_REQUIRED=1 nice -n 19 npx vitest run src/ops.test.ts src/main.test.ts src/formats.test.ts` → `Test Files  3 passed (3)`, tests `OH15` présents (≥ 4), aucun `skipped` sur le bloc OH15 de `main.test.ts`.
- VM : `ssh vm-bureau 'cd ~/.cache/tmp/oh15-clone && git fetch -q && git checkout -q feat/oh15-le-hasard && git reset -q --hard origin/feat/oh15-le-hasard && export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH && bash ~/.cache/tmp/oh15-wasm.sh >/dev/null && nice -n 19 pnpm --filter @roomboard/cli build >/dev/null && nice -n 19 node scripts/essais/cli-essai.mjs | tail -4'` → une ligne `ok — OH15 : SetNameLists, state, --names, refus` puis `CLI : OK`.

**Contraintes (recopiées) :**
- GC1 — Une tâche à la fois, un seul sous-agent sur le Mac (8 Go).
- GC2 — Passage VM court : un seul `ssh` pour le build de la CLI et l'essai.
- GC3 — Modules Wasm présents sur le Mac (sinon `scp` de GC3) ; jamais commités.
- GC4 — Preuve web sur le Mac en `nice -n 19`.
- GC5 — Commit : fichiers un par un, auteur `jejeasterix`, message anglais + `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, `git push` sans `--force`.
- GC6 — La CLI n'imprime les noms que sous `state --names` ; jamais dans un message d'erreur.
- GC9 — `CHANCE_GESTURES` après `INSTRUMENT_GESTURES` ; section de l'Aide en fin ; note en fin de la ligne `.roomboard`.
- GC13 — Rapport : une ligne `Réutilisation :` par ligne `Réutilise :`.

**Interdits :** ajouter une ligne à `SHORTCUTS` ; monter `SCHEMA` (`roomboard-cli/1` gardé, ajout additif) ; écrire
sur un fichier de Jérôme (fichiers temporaires seulement).

**Critère « terminé » :** les deux commandes Mac et la commande VM passent ; commit poussé.

**Étapes :**

- [ ] **Étape 1 : tests (rouges)**

`apps/web/src/ui/HelpPanel.test.tsx` : importer `CHANCE_GESTURES` ; ligne 25 :
```tsx
    expect(groups).toEqual([...new Set(SHORTCUTS.map((s) => s.group)), "Instruments", "Le hasard"]);
```
et un test :
```tsx
  it("OH15 (#22) : section « Le hasard » : une ligne par geste, doigt puis clavier", () => {
    render(() => <HelpPanel close={() => undefined} />);
    const rows = document.querySelectorAll("[data-group='Le hasard'] [data-gesture-id]");
    expect(rows).toHaveLength(CHANCE_GESTURES.length);
    const roll = document.querySelector("[data-gesture-id='chance-roll']")!;
    expect(roll.textContent).toContain("Taper sur les dés");
    expect(roll.textContent).toContain("Espace ou Entrée");
  });
```
`apps/web/src/ui/shortcuts.test.ts` :
```ts
  it("OH15 (#22) : CHANCE_GESTURES : 14 gestes, ids distincts préfixés, hors de SHORTCUTS", () => {
    expect(CHANCE_GESTURES).toHaveLength(14);
    expect(new Set(CHANCE_GESTURES.map((g) => g.id)).size).toBe(14);
    expect(CHANCE_GESTURES.every((g) => g.id.startsWith("chance-") && g.touch !== "" && g.keys !== "")).toBe(true);
    expect(SHORTCUTS.some((s) => s.id.startsWith("chance-"))).toBe(false);
  });
```
`apps/cli/src/ops.test.ts` :
```ts
  it("OH15 : SetNameLists sans liste ou mal formée : usage, avant le cœur", () => {
    for (const bad of [{ type: "SetNameLists" }, { type: "SetNameLists", lists: "a" }, { type: "SetNameLists", lists: [{ id: "a", title: "", names: [1] }] }]) {
      expect(codeOf(() => parseOp(bad, ctx()))).toBe("usage");
    }
    expect(parseOp({ type: "SetNameLists", lists: [{ id: "a", title: "Classe", names: ["Alice"] }] }, ctx()).kind).toBe("command");
  });
```
`apps/cli/src/formats.test.ts` : à la ligne 52, ajouter en fin du tableau `notes` attendu la note exacte de l'étape 3,
et un test :
```ts
  it("OH15 : la note de .roomboard dit le champ meta.nameLists", () => {
    expect(formatRows().find((r) => r.ext === ".roomboard")?.notes.join(" ")).toContain("meta.nameLists");
  });
```
`apps/cli/src/main.test.ts`, nouveau bloc :
```ts
describeWasm("OH15 — listes de noms : run, state, --names", () => {
  beforeAll(warmModules);
  it("OH15 : state compte sans nommer ; --names nomme ; refus du cœur : code 1", async () => {
    const dir = tmpDir("oh15");
    const a = join(dir, "a.roomboard");
    const ops = join(dir, "ops.jsonl");
    writeFileSync(ops, `${JSON.stringify({ type: "SetNameLists", lists: [{ id: "a", title: "Classe", names: ["Alice", "Bruno", "Chloé", "David"] }] })}\n`);
    expect(await main(["run", "--new", "--ops", ops, "--out", a], memoryIO())).toBe(0);
    const st = memoryIO();
    expect(await main(["state", a], st)).toBe(0);
    const [state] = st.json();
    expect(state.schema).toBe("roomboard-cli/1");
    expect(state.nameLists).toEqual([{ id: "a", title: "Classe", count: 4 }]);
    expect(JSON.stringify(state)).not.toContain("Alice");
    const sn = memoryIO();
    expect(await main(["state", a, "--names"], sn)).toBe(0);
    expect(sn.json()[0].nameLists[0].names).toEqual(["Alice", "Bruno", "Chloé", "David"]);
    writeFileSync(ops, `${JSON.stringify({ type: "SetNameLists", lists: [{ id: "a", title: "", names: [""] }] })}\n`);
    const bad = memoryIO();
    expect(await main(["run", a, "--ops", ops], bad)).toBe(1);
  });
});
```
Si `memoryIO`, `tmpDir` ou `warmModules` ont une autre forme (`apps/cli/src/testing.ts`), suivre celle des blocs
`describeWasm` voisins (ligne 80 et suivantes) ; si `run --new --out` n'existe pas sous cette forme, reprendre la ligne
de `USAGE.run`.
Run : les deux commandes Mac de la section → FAIL.

- [ ] **Étape 2 : Aide** — `apps/web/src/ui/shortcuts.ts`, après `INSTRUMENT_GESTURES` :

```ts
/** OH15 (#22) : gestes du hasard (Dés, Tirage au sort, Roue), doigt puis clavier ; même forme que `GRID_GESTURES`. Hors
 *  de `SHORTCUTS` : ces touches n'agissent que dans la fenêtre qui a le focus (doublons voulus). */
export const CHANCE_GESTURES: readonly GridGesture[] = Object.freeze([
  { id: "chance-open", label: "Ouvrir les Dés, le Tirage au sort", touch: "Outils de classe, onglet Classe, vignette", keys: "Ctrl+Maj+O, flèches, Entrée" },
  { id: "chance-roll", label: "Jeter les dés", touch: "Taper sur les dés", keys: "Espace ou Entrée" },
  { id: "chance-count", label: "Un dé de plus, de moins", touch: "« + », « − »", keys: "+ et − (aussi = et le pavé numérique)" },
  { id: "chance-place", label: "Poser le total sur la page", touch: "« Poser sur la page »", keys: "Tab jusqu'au bouton, Entrée" },
  { id: "chance-names", label: "Écrire ou coller la liste", touch: "Taper dans la zone, ou coller", keys: "Dans la zone : Entrée = ligne suivante ; hors zone : Ctrl+V colle à la fin de la liste" },
  { id: "chance-leave", label: "Quitter la zone de texte", touch: "Taper hors de la zone", keys: "Échap (la liste est gardée)" },
  { id: "chance-draw", label: "Tirer un nom", touch: "« Tirer »", keys: "Entrée ou Espace (hors zone) ; Ctrl+Entrée dans la zone" },
  { id: "chance-unique", label: "Ne pas tirer deux fois le même", touch: "La case", keys: "Tab, Espace" },
  { id: "chance-again", label: "Recommencer", touch: "« Recommencer »", keys: "Tab, Entrée" },
  { id: "chance-view", label: "Montrer la roue, la liste", touch: "« Roue » / « Liste »", keys: "Tab, Entrée" },
  { id: "chance-spin", label: "Lancer la roue", touch: "Taper la roue ou la balayer", keys: "Entrée ou Espace" },
  { id: "chance-list", label: "Changer de liste", touch: "Le choix de liste (dès deux listes)", keys: "Tab, flèches" },
  { id: "chance-move", label: "Déplacer la fenêtre", touch: "Glisser sa barre", keys: "Tab jusqu'à la barre, flèches, Maj : grand pas ; Début : place de départ" },
  { id: "chance-close", label: "Fermer", touch: "La croix", keys: "Échap" },
]);
```
`apps/web/src/ui/HelpPanel.tsx`, après la ligne `INSTRUMENT_GESTURES` (et l'import) :
```tsx
      <GestureSection title="Le hasard" rows={CHANCE_GESTURES} attrs={{ "data-group": "Le hasard" }} />
```
Si `macKeys` est appliqué aux gestes par `GestureSection`, « Ctrl » devient « ⌘ » sous macOS sans autre changement.

- [ ] **Étape 3 : CLI**

`apps/cli/src/ops.ts`, après la garde `Rotate` dans `parseOp` :
```ts
    // OH15 : `lists` refusé avant le cœur (code 2) s'il n'a pas la forme [{ id, title, names: [chaînes] }] ; une ligne
    // sans `lists` n'efface jamais les listes. Les bornes restent au cœur (BadNames, code 1).
    if (type === "SetNameLists") {
      const ls = cmd["lists"];
      const ok = Array.isArray(ls) && ls.every((l: unknown) => {
        const r = l as Record<string, unknown> | null;
        return typeof r === "object" && r !== null && typeof r["id"] === "string" && typeof r["title"] === "string" && Array.isArray(r["names"]) && (r["names"] as unknown[]).every((n) => typeof n === "string");
      });
      if (!ok) throw new CliError("usage", "lists : tableau de { id, title, names : [chaînes] } attendu");
    }
```
`apps/cli/src/state.ts` : en-tête du fichier, ajouter à la phrase « seuls `pages` et `assets` décrivent le contenu » : « ,
avec `nameLists` (OH15 : compte seul, noms sous `--names`) » ; puis :
```ts
/** OH15 (#24) : liste de noms du tableau ; les noms (données d'élèves) seulement sous `--names`. */
export interface NameListState {
  readonly id: string;
  readonly title: string;
  readonly count: number;
  readonly names?: readonly string[];
}
```
Ajouter `readonly nameLists: readonly NameListState[];` en fin de `CliState` ; `stateOf` prend
`opts: { readonly page?: string | undefined; readonly points?: boolean; readonly names?: boolean } = {}` et rend, en fin :
```ts
  const nameLists = doc.nameLists().map((l): NameListState => ({ id: l.id, title: l.title, count: l.names.length, ...(opts.names === true ? { names: [...l.names] } : {}) }));
  return { schema: SCHEMA, file, version: doc.version(), canUndo: doc.canUndo(), canRedo: doc.canRedo(), pages, assets: doc.citedAssets(), nameLists };
```
Un fragment `.rbitem` lu par `state` rend `nameLists: []` (aucune liste dans un fragment).
`apps/cli/src/main.ts` : `USAGE.state` se termine par `[--page <id>] [--points] [--names] ${PDF_FLAG}` ; commande
`state` : `parseArgs(args, { "--page": "value", "--points": "bool", "--names": "bool", "--pdf": "value" })` et
`stateOf(read.doc, file, { page: flagStr(p, "--page"), points: p.flags.has("--points"), names: p.flags.has("--names") })`.
Si un test de `main.test.ts` compare `USAGE.state` mot pour mot (`git grep -n "\[--points\]" apps/cli/src/*.test.ts`),
y ajouter ` [--names]`.
`apps/cli/src/formats.ts:69`, dernier argument de la ligne `.roomboard`, une note de plus :
```ts
"listes de noms du tableau `meta.nameLists` (`SetNameLists`, OH15) : facultatives, format 1 et schéma 1 inchangés ; `state` les compte, noms sous `--names`"
```
`apps/cli/src/formats.test.ts:52` : même note ajoutée en fin du tableau `notes` attendu.

- [ ] **Étape 4 : essai de la CLI** — `scripts/essais/cli-essai.mjs`, avant `console.log("CLI : OK");` :

```js
  // OH15 (#24) : SetNameLists, state compte sans nommer, --names nomme, refus BadNames (code 1), ligne sans lists (code 2).
  {
    const f = join(dir, "hasard.roomboard");
    const lists = [{ id: "a", title: "Classe", names: ["Alice", "Bruno", "Chloé", "David"] }];
    const neuf = cli(["run", "--new", "--out", f, "--ops", "-"], lignesOps({ type: "SetNameLists", lists }));
    const st = etat(f);
    const nommes = cli(["state", f, "--names"]);
    const refus = cli(["run", f, "--ops", "-"], lignesOps({ type: "SetNameLists", lists: [{ id: "a", title: "", names: [""] }] }));
    const usage = cli(["run", f, "--ops", "-"], lignesOps({ type: "SetNameLists" }));
    verifie(
      "OH15 : SetNameLists, state, --names, refus",
      neuf.code === 0 && st.schema === "roomboard-cli/1" && JSON.stringify(st.nameLists) === JSON.stringify([{ id: "a", title: "Classe", count: 4 }])
        && !JSON.stringify(st).includes("Alice") && nommes.code === 0 && JSON.stringify(nommes.lignes[0]?.nameLists?.[0]?.names) === JSON.stringify(lists[0].names)
        && refus.code === 1 && !refus.brut.includes("Alice") && usage.code === 2 && etat(f).nameLists[0].count === 4,
      `${neuf.brut} ${refus.code} ${usage.code}`,
    );
    console.log("ok — OH15 : SetNameLists, state, --names, refus");
  }
```
Le message d'échec de `verifie` ne cite que des codes (aucun nom, GC6).

- [ ] **Étape 5 : vert (Mac), commit, push, essai (VM)**

Run : les deux commandes Mac de la section → vertes.
```bash
cd /Users/jeromedenis/.cache/tmp/oh15-clone
for f in apps/web/src/ui/shortcuts.ts apps/web/src/ui/shortcuts.test.ts apps/web/src/ui/HelpPanel.tsx apps/web/src/ui/HelpPanel.test.tsx apps/cli/src/ops.ts apps/cli/src/ops.test.ts apps/cli/src/state.ts apps/cli/src/main.ts apps/cli/src/main.test.ts apps/cli/src/formats.ts apps/cli/src/formats.test.ts scripts/essais/cli-essai.mjs; do git add "$f"; done
git commit -m "feat(oh15): help section, CLI name lists (state --names) and format note

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git push
```
Puis la commande VM de la section → `ok — OH15 …` et `CLI : OK`.

---

<a id="tache-t9"></a>
### Tâche T9 — Essai navigateur, branchement `--e2e`, taille Wasm, captures

**Objectif :** l'essai `oh15-le-hasard-navigateur.mjs` joue S1 à S5 (doigt puis clavier pour chaque outil, liste
retrouvée après enregistrement et réouverture, présentation, Aide, captures 2x, netteté des deux icônes, tailles Wasm) ;
il est branché en fin du bloc `--e2e` de `verifier.sh` avec sa garde ; `taille-wasm.md` porte l'après (§ 6, annexe).

**Fichiers :**
- Créer : `scripts/essais/oh15-le-hasard-navigateur.mjs`
- Modifier : `scripts/verifier.sh` (bloc `--e2e`, après la ligne `oh29-fluidite-navigateur.mjs`, avant `echo "verifier.sh : e2e OK"`), `scripts/tests/verifier-e2e.test.sh` (garde avant `[ "$fail" -eq 0 ]`), `docs/essais/taille-wasm.md` (section OH15 de T1)
- Créer : `docs/design/captures/outils-de-classe/le-hasard/planche.png`, `des.png`, `tirage.png`, `roue.png`, `aide.png`

**Interfaces :**
- Consomme : attributs des tâches T4 à T8 (`[data-class-window="dice"|"draw"]`, `[data-class-window-bar]`, `[data-die]`, `[data-dice-total]`, `[data-dice-roll]`, `[data-dice-more]`, `[data-dice-less]`, `[data-dice-place]`, `[data-draw-names]`, `[data-draw-go]`, `[data-draw-result]`, `[data-draw-done]`, `[data-draw-again]`, `[data-draw-view]`, `[data-wheel]`, `[data-class-tool="dice"|"name-draw"]`, `[data-group="Le hasard"]`), CLI `state --names`.
- Réutilise : `scripts/essais/gestes.mjs:46` (`touchDrag`), `:97` (`tapAt`), `:146` (`saved`), `:153` (`readState`), `:13` (`newPage`), `BIN` ; `scripts/essais/commun.mjs:41` (`serve`, `--dist`), `item`, `islandBoxes`, `frames`, `loadPlaywright`, `Echec`, `DIST`, `TAB` ; `scripts/essais/nettete.mjs` (`pixelsOf`, `edgeRow`) — import, jamais de copie (constat `gestes.mjs:1`).

**Test et commande bornée :**
1. VM (un passage) : `ssh vm-bureau 'cd ~/.cache/tmp/oh15-clone && git fetch -q && git checkout -q feat/oh15-le-hasard && git reset -q --hard origin/feat/oh15-le-hasard && export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH && bash ~/.cache/tmp/oh15-wasm.sh | grep TAILLES && nice -n 19 pnpm --filter @roomboard/web build >/dev/null && nice -n 19 pnpm --filter @roomboard/cli build >/dev/null && echo BUILD-OK'` → `TAILLES … principal=<P2> formats=<F2>` puis `BUILD-OK`.
2. Recopie : `rm -rf /Users/jeromedenis/.cache/tmp/oh15-dist && mkdir -p /Users/jeromedenis/.cache/tmp/oh15-dist && scp -rq vm-bureau:.cache/tmp/oh15-clone/apps/web/dist /Users/jeromedenis/.cache/tmp/oh15-dist/web && scp -rq vm-bureau:.cache/tmp/oh15-clone/apps/cli/dist /Users/jeromedenis/.cache/tmp/oh15-clone/apps/cli/`
3. Mac : `cd /Users/jeromedenis/.cache/tmp/oh15-clone && nice -n 19 node scripts/essais/oh15-le-hasard-navigateur.mjs --dist /Users/jeromedenis/.cache/tmp/oh15-dist/web --captures docs/design/captures/outils-de-classe/le-hasard` → dernière ligne `oh15-le-hasard : OK`, au moins 30 lignes `ok —`, 5 lignes `capture :`, lignes `lu — wasm …`.
4. Mac : `nice -n 19 node scripts/essais/oh12-outils-classe-navigateur.mjs --dist /Users/jeromedenis/.cache/tmp/oh15-dist/web` → `oh12-outils-classe : OK` (zone touchée par T5 et T6).
5. Mac : `bash scripts/tests/verifier-e2e.test.sh` → `verifier-e2e.test.sh : OK`.

**Preuve visuelle :** lectures d'abord, dans la sortie de l'essai : `lu — des=2`, `lu — total=<n>` (6 ≤ n ≤ 36 avec 6 dés),
`lu — vignettes=5`, `lu — netteté dices=…`, `lu — netteté shuffle=…`, puis les captures 2x à décrire dans le rapport :
`planche.png` (5 vignettes, rangée « Classe »), `des.png` (fenêtre, faces, total en grand), `tirage.png` (liste, nom en
grand), `roue.png` (parts, repère), `aide.png` (section « Le hasard »).

**Contraintes (recopiées) :**
- GC1 — Une tâche à la fois, un seul sous-agent sur le Mac (8 Go) ; l'essai Chromium tourne seul.
- GC2 — Un seul passage VM pour les modules et les deux builds.
- GC3 — Modules et `dist` recopiés par `scp`, jamais commités (`apps/web/dist`, `apps/cli/dist` restent hors git).
- GC4 — Commandes Mac en `nice -n 19`.
- GC5 — Commit : fichiers un par un (les 5 captures une par une), auteur `jejeasterix`, message anglais + `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, `git push` sans `--force`.
- GC6 — L'essai vérifie qu'aucun des quatre noms n'apparaît dans les messages de la console de la page.
- GC9 — Une ligne en fin du bloc `--e2e`, une garde en fin de `verifier-e2e.test.sh`, la section OH15 de `taille-wasm.md` complétée (pas une seconde).
- GC11 — S2 émule `prefers-reduced-motion: reduce` et lit le total sans attente.
- GC13 — Rapport : une ligne `Réutilisation :` par module importé (gestes, commun, nettete).

**Interdits :** recopier une aide de `gestes.mjs` ou `commun.mjs` ; fixer le hasard par un paramètre neuf (l'essai lit
des bornes et des comptes, jamais une valeur) ; lancer `verifier.sh --e2e` complet (hors plan, l'orchestrateur le joue).

**Critère « terminé » :** les cinq commandes passent ; marge du module principal `1 572 864 − P2 ≥ 40 960` (sinon arrêt
et rapport) ; captures présentes ; commit poussé.

**Étapes :**

- [ ] **Étape 1 : garde (rouge)** — `scripts/tests/verifier-e2e.test.sh`, avant `[ "$fail" -eq 0 ] && …` :

```bash
# OH15 (le hasard) : ligne à part en fin du bloc --e2e, comme OH12 et OH45.
grep -q "scripts/essais/oh15-le-hasard-navigateur.mjs" scripts/verifier.sh || ko "oh15-le-hasard-navigateur absent de verifier.sh"
```
Run : `bash scripts/tests/verifier-e2e.test.sh` → `oh15-le-hasard-navigateur absent de verifier.sh`, code non nul.

- [ ] **Étape 2 : branchement** — `scripts/verifier.sh`, après `node scripts/essais/oh29-fluidite-navigateur.mjs` :

```bash
  node scripts/essais/oh15-le-hasard-navigateur.mjs
  echo "OH15 le hasard : OK"
```
Run : `bash scripts/tests/verifier-e2e.test.sh` → `verifier-e2e.test.sh : OK`.

- [ ] **Étape 3 : l'essai** — `scripts/essais/oh15-le-hasard-navigateur.mjs`

```js
#!/usr/bin/env node
// OH15 : le hasard (cadrage docs/plans/oh15-le-hasard-cadrage.md, § 6, S1 à S5). Application construite servie en local,
// Chromium sans tête, 1 280 × 900, `deviceScaleFactor` 2 ; au doigt (CDP touch) d'abord, au clavier ensuite. Le hasard
// n'est pas fixé : l'essai lit des bornes et des comptes. Fichiers lus par la CLI construite (`gestes.mjs`, `BIN`).
// `--captures <dossier>` : captures 2x. Code de sortie : 0 réussi, 1 échec, 2 outil absent.
// Usage : node scripts/essais/oh15-le-hasard-navigateur.mjs [--dist <build>] [--captures <dossier>]
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DIST, Echec, frames, item, loadPlaywright, serve, TAB } from "./commun.mjs";
import { BIN, newPage, saved, tapAt, touchDrag } from "./gestes.mjs";
import { edgeRow, pixelsOf } from "./nettete.mjs";

const argv = process.argv.slice(2);
const flag = (name) => { const i = argv.indexOf(name); return i < 0 ? undefined : argv[i + 1]; };
const dist = flag("--dist");
const captures = flag("--captures");
const pw = await loadPlaywright();
if (!pw) { console.error("Playwright absent (cache npx)"); process.exit(2); }
if (captures) mkdirSync(captures, { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), "oh15-"));
const server = await serve(dist ? { dist } : {});
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await pw.chromium.launch({ args: ["--no-sandbox", "--disable-lcd-text", "--force-color-profile=srgb"] });
const NAMES = ["Alice", "Bruno", "Chloé", "David"];
let failed = false;
const check = (cond, msg) => { if (!cond) throw new Echec(`échec — ${msg}`); console.log(`ok — ${msg}`); };
const lire = (label, v) => console.log(`lu — ${label}=${v}`);
const center = async (page, sel) => { const b = await page.locator(sel).first().boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
const tap = async (page, sel) => { await tapAt(page, ...(await center(page, sel))); await frames(page); };
const shot = async (page, sel, name) => {
  if (!captures) return;
  await page.locator(sel).first().screenshot({ path: join(captures, `${name}.png`), animations: "disabled", caret: "hide" });
  console.log(`capture : ${join(captures, `${name}.png`)}`);
};
const text = (page, sel) => page.locator(sel).first().textContent();
const faces = (page) => page.$$eval("[data-die]", (ds) => ds.map((d) => Number(d.getAttribute("data-die"))));
const activeIn = (page, kind) => page.evaluate((k) => document.activeElement?.closest(`[data-class-window="${k}"]`) != null, kind);
const elementCount = (page) => page.evaluate(() => document.querySelectorAll("#stage [data-element]").length);
const state = (file, names = false) => {
  const r = spawnSync("node", [BIN, "state", file, ...(names ? ["--names"] : [])], { encoding: "utf8" });
  if (r.status !== 0) throw new Echec(`roomboard state : code ${r.status}`);
  return JSON.parse(r.stdout.trim().split("\n")[0]);
};
async function sharp(page, sel, label) {
  const loc = page.locator(`${sel} svg.rb-icon`).first();
  const b = await loc.boundingBox();
  const x = Math.floor(b.x), y = Math.floor(b.y);
  const px = await pixelsOf(page, { x, y, width: Math.ceil(b.x + b.width) - x, height: Math.ceil(b.y + b.height) - y });
  const ink = await loc.evaluate((e) => getComputedStyle(e).color.match(/\d+/g).slice(0, 3).map(Number));
  const r = edgeRow(px, Math.floor(px.height * 0.5), 0, px.width, [px.data[0], px.data[1], px.data[2]], ink, 2);
  lire(`netteté ${label}`, JSON.stringify(r));
  check(r !== null && r !== false, `S5 : icône ${label} nette (§ 10)`);
}
async function openTile(page, id) {
  await tap(page, item("class-tools"));
  await page.waitForSelector("[data-class-tools]");
  await tap(page, `[data-class-tool="${id}"]`);
}
async function openTileByKeys(page, id) {
  await page.keyboard.press("Control+Shift+O");
  await page.waitForSelector("[data-class-tools]");
  for (let i = 0; i < 10; i++) {
    if ((await page.evaluate(() => document.activeElement?.getAttribute("data-class-tool"))) === id) break;
    await page.keyboard.press("ArrowRight");
  }
  await page.keyboard.press("Enter");
  await frames(page);
}
async function scenario(name, run, opts = {}) {
  const s = await newPage(browser, base, { scale: 2, ...opts });
  const logs = [];
  s.page.on("console", (m) => logs.push(m.text()));
  try {
    await run(s);
    check(s.errors.length === 0, `${name} : aucune erreur dans la page${s.errors.length ? ` (${s.errors.join(" | ")})` : ""}`);
    check(!logs.some((l) => NAMES.some((n) => l.includes(n))), `${name} : aucun nom d'élève dans la console`);
  } finally {
    await s.ctx.close();
  }
}

try {
  // S1 — les dés au doigt.
  await scenario("S1", async ({ page, cdp }) => {
    await tap(page, item("class-tools"));
    await page.waitForSelector("[data-class-tools]");
    const tiles = await page.locator("[data-class-tool]").count();
    lire("vignettes", tiles);
    check(tiles === 5, "S1 : cinq vignettes dans « Classe »");
    await shot(page, "[data-class-tools]", "planche");
    await sharp(page, '[data-class-tool="dice"]', "dices");
    await sharp(page, '[data-class-tool="name-draw"]', "shuffle");
    await tap(page, '[data-class-tool="dice"]');
    await page.waitForSelector('[data-class-window="dice"]');
    lire("des", (await faces(page)).length);
    check((await faces(page)).length === 2, "S1 : fenêtre « Dés », 2 dés");
    for (let i = 0; i < 3; i++) await tap(page, "[data-dice-more]");
    check((await faces(page)).length === 5, "S1 : « + » trois fois : 5 dés");
    for (let i = 0; i < 2; i++) await tap(page, "[data-dice-more]");
    check((await faces(page)).length === 6 && (await page.locator("[data-dice-more]").isDisabled()), "S1 : 6 dés, « + » grisé");
    await tap(page, "[data-dice-roll]");
    await page.waitForFunction(() => document.querySelector("[data-dice-faces]")?.getAttribute("data-rolling") === "0", null, { timeout: 5000 });
    const f = await faces(page);
    const total = Number(await text(page, "[data-dice-total]"));
    lire("total", total);
    check(total >= 6 && total <= 36 && total === f.reduce((a, b) => a + b, 0), "S1 : total de 6 à 36, somme des faces lues");
    await shot(page, '[data-class-window="dice"]', "des");
    const n0 = await elementCount(page);
    await tap(page, "[data-dice-place]");
    check((await elementCount(page)) === n0 + 1, "S1 : « Poser sur la page » : un texte de plus");
    const { elements } = await saved(page, tmp, "s1.roomboard");
    check(elements.some((e) => e.kind === "text" && e.text?.content === String(total)), "S1 : le texte posé porte le total");
    await page.keyboard.press("ControlOrMeta+z");
    await frames(page);
    check((await elementCount(page)) === n0, "S1 : Annuler retire le texte posé");
    await page.keyboard.press("Control+m");
    await frames(page);
    check((await page.locator('[data-class-window="dice"]').count()) === 1, "S1 : changer de page : la fenêtre reste");
    const bar = await center(page, '[data-class-window="dice"] [data-class-window-bar]');
    const before = await page.locator('[data-class-window="dice"]').boundingBox();
    await touchDrag(page, cdp, bar, [bar[0] - 300, bar[1] + 200]);
    const after = await page.locator('[data-class-window="dice"]').boundingBox();
    const stages = await page.locator(".rb-stages").boundingBox();
    check(after.x < before.x && after.y > before.y, "S1 : glisser la barre : la fenêtre suit");
    check(after.x >= stages.x && after.x + after.width <= stages.x + stages.width + 1, "S1 : la fenêtre reste dans le conteneur");
  });

  // S2 — les dés au clavier, mouvement réduit.
  await scenario("S2", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openTileByKeys(page, "dice");
    check(await activeIn(page, "dice"), "S2 : Entrée sur la vignette : focus dans la fenêtre");
    for (let i = 0; i < 5; i++) await page.keyboard.press("-");
    check((await faces(page)).length === 1, "S2 : − cinq fois : 1 dé");
    await page.keyboard.press(" ");
    const t1 = Number(await text(page, "[data-dice-total]"));
    await page.keyboard.press("Enter");
    const t2 = Number(await text(page, "[data-dice-total]"));
    check([t1, t2].every((t) => t >= 1 && t <= 6), "S2 : Espace puis Entrée : deux jets de 1 à 6, total aussitôt (mouvement réduit)");
    check((await page.locator("[data-dice-faces]").getAttribute("data-rolling")) === "0", "S2 : aucun roulement sous mouvement réduit");
    await page.keyboard.press("p");
    await frames(page);
    check((await page.getAttribute("#stage", "data-tool")) === "pen", "S2 : P avec la fenêtre focalisée : Stylo choisi (touche non volée)");
    await page.keyboard.press("Escape");
    await frames(page);
    check((await page.locator('[data-class-window="dice"]').count()) === 0, "S2 : Échap ferme la fenêtre");
  });

  // S3 — tirage au doigt, liste retrouvée après enregistrement et réouverture.
  let file = "";
  await scenario("S3", async ({ page, cdp }) => {
    await openTile(page, "name-draw");
    await page.waitForSelector('[data-class-window="draw"]');
    await tap(page, "[data-draw-names]");
    await page.keyboard.type(NAMES.join("\n"));
    await tap(page, "[data-draw-unique]");
    await tap(page, "[data-draw-unique]"); // décochée puis recochée au doigt : cochée
    const seen = new Set();
    for (let i = 0; i < 4; i++) { await tap(page, "[data-draw-go]"); seen.add(await text(page, "[data-draw-result]")); }
    check(seen.size === 4 && [...seen].every((n) => NAMES.includes(n)), "S3 : quatre tirages, quatre noms différents");
    check((await text(page, "[data-draw-done]")) === "Tous les noms sont sortis", "S3 : « Tous les noms sont sortis »");
    await tap(page, "[data-draw-again]");
    check(!(await page.locator("[data-draw-go]").isDisabled()), "S3 : « Recommencer » rend « Tirer »");
    await shot(page, '[data-class-window="draw"]', "tirage");
    await tap(page, "[data-draw-view]");
    const w = await center(page, "[data-wheel]");
    await touchDrag(page, cdp, [w[0] - 60, w[1]], [w[0] + 80, w[1] + 40], { steps: 4 });
    await page.waitForFunction(() => document.querySelector("[data-wheel]")?.getAttribute("data-turning") === "0", null, { timeout: 6000 });
    check(NAMES.includes(await text(page, "[data-draw-result]")), "S3 : balayer la roue : un des quatre noms");
    await shot(page, '[data-class-window="draw"]', "roue");
    ({ file } = await saved(page, tmp, "s3.roomboard"));
    const st = state(file);
    check(JSON.stringify(st.nameLists) === JSON.stringify([{ id: st.nameLists[0]?.id, title: "Classe", count: 4 }]), "S3 : roomboard state : nameLists[0].count = 4");
    check(!JSON.stringify(st).includes("Alice"), "S3 : state sans --names : aucun nom");
    check(JSON.stringify(state(file, true).nameLists[0].names) === JSON.stringify(NAMES), "S3 : state --names : les quatre noms");
    const before = await page.locator(TAB).count();
    const chooser = page.waitForEvent("filechooser");
    await page.keyboard.press("Control+o");
    await (await chooser).setFiles(file);
    await page.waitForFunction((n) => document.querySelectorAll('[role="tab"][data-tab]').length === n, before + 1, { timeout: 15000 });
    await frames(page);
    if ((await page.locator('[data-class-window="draw"]').count()) === 0) await openTile(page, "name-draw");
    await page.waitForSelector('[data-class-window="draw"]');
    if ((await text(page, "[data-draw-view]")) === "Liste") await tap(page, "[data-draw-view]");
    const back = await page.locator("[data-draw-names]").inputValue();
    check(back === NAMES.join("\n"), "S3 : rouvert dans un nouvel onglet : les quatre noms");
    check((await text(page, "[data-draw-count]")) === "4", "S3 : aucun nom marqué tiré après réouverture");
  });

  // S4 — tirage au clavier.
  await scenario("S4", async ({ page }) => {
    await openTileByKeys(page, "name-draw");
    await page.keyboard.type("Alice");
    await page.keyboard.press("Escape");
    check(await activeIn(page, "draw") && (await page.evaluate(() => document.activeElement?.matches("[data-class-window]"))), "S4 : Échap dans la zone : focus sur la fenêtre, liste gardée");
    const n0 = await elementCount(page);
    await page.evaluate(async (t) => { try { await navigator.clipboard.writeText(t); } catch { /* repli ci-dessous */ } }, "Bruno\nChloé\nDavid");
    await page.evaluate((t) => {
      const e = new ClipboardEvent("paste", { bubbles: true, cancelable: true, clipboardData: new DataTransfer() });
      e.clipboardData.setData("text/plain", t);
      document.activeElement.dispatchEvent(e);
    }, "Bruno\nChloé\nDavid");
    await frames(page);
    check((await page.locator("[data-draw-names]").inputValue()) === NAMES.join("\n"), "S4 : collage hors zone : 3 noms de plus à la fin");
    check((await elementCount(page)) === n0, "S4 : rien n'est collé sur la page");
    await page.keyboard.press("Enter");
    check(NAMES.includes(await text(page, "[data-draw-result]")), "S4 : Entrée : un nom en grand");
    for (let i = 0; i < 12 && !(await page.evaluate(() => document.activeElement?.hasAttribute("data-draw-view"))); i++) await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    await page.locator("[data-wheel]").focus();
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.querySelector("[data-wheel]")?.getAttribute("data-turning") === "0", null, { timeout: 6000 });
    check(NAMES.includes(await text(page, "[data-draw-result]")), "S4 : la roue tourne et s'arrête sur un nom de la liste");
  });

  // S5 — présentation, Aide, tailles.
  await scenario("S5", async ({ page }) => {
    await openTile(page, "dice");
    await page.locator('[data-class-window="dice"]').focus();
    await page.keyboard.press("Control+Shift+Enter");
    await frames(page);
    const p0 = await page.getAttribute("#stage", "data-page");
    await page.keyboard.press(" ");
    await frames(page);
    check((await page.getAttribute("#stage", "data-page")) === p0 && (await text(page, "[data-dice-total]")) !== "", "S5 : en présentation, Espace jette les dés, la page ne tourne pas");
    await page.keyboard.press("Escape"); // ferme la fenêtre (gardée par la fenêtre)
    await page.keyboard.press("Escape"); // quitte la présentation
    await page.keyboard.press("?");
    await page.waitForSelector("[data-group='Le hasard']");
    const help = (await text(page, "[data-group='Le hasard']")) ?? "";
    for (const t of ["Jeter les dés", "Tirer un nom", "Lancer la roue", "Déplacer la fenêtre", "Ctrl+Entrée"]) check(help.includes(t), `S5 : l'Aide dit « ${t} »`);
    await shot(page, "[data-group='Le hasard']", "aide");
    const wasm = readdirSync(join(dist ?? DIST, "assets"), { recursive: true }).filter((f) => String(f).endsWith(".wasm")).sort();
    for (const f of wasm) lire(`wasm ${f}`, statSync(join(dist ?? DIST, "assets", String(f))).size);
  });
} catch (e) {
  failed = true;
  console.error(e instanceof Echec ? e.message : e);
} finally {
  await browser.close();
  server.close();
  rmSync(tmp, { recursive: true, force: true });
}
console.log(failed ? "oh15-le-hasard : ÉCHEC" : "oh15-le-hasard : OK");
process.exit(failed ? 1 : 0);
```
Ajustements permis, sans toucher au sens des contrôles : le sélecteur des éléments de la scène (`#stage [data-element]`)
et l'attribut de l'outil (`data-tool`) suivent ceux qu'emploient `oh12-outils-classe-navigateur.mjs` et `gestes.mjs`
(`git grep -n "data-tool\|data-element" scripts/essais/gestes.mjs scripts/essais/oh12-outils-classe-navigateur.mjs`) ; la
présentation se quitte comme dans l'essai OH12 ; S3 « Pg suiv tourne la page » est joué par `present.test.ts` (T4).
Une variation de délai du navigateur : rejouer le scénario une fois (patron `once` de l'essai OH12), sans relever.

- [ ] **Étape 4 : jouer la preuve** — commandes 1 à 5 de la section. Un rouge : corriger l'essai (ou la tâche fautive
par un commit `fix(oh15): …`), repousser, refaire 1 et 2 si le code web a changé.

- [ ] **Étape 5 : taille Wasm après** — section OH15 de `docs/essais/taille-wasm.md` : remplacer « à relever (T9) » par
`P2` et `F2`, l'écart (`P2 − P0`, `F2 − F0`), la marge (`1 572 864 − P2`, `3 145 728 − F2`), et une phrase : « La marge
du module principal (… o) dépasse les 40 960 o exigés ; l'ajout vient de `SetNameLists`, de la vue et de `BadNames`. »
Marge sous 40 960 o : ne pas commiter, rapporter l'arrêt.

- [ ] **Étape 6 : commit et push**

```bash
cd /Users/jeromedenis/.cache/tmp/oh15-clone
for f in scripts/essais/oh15-le-hasard-navigateur.mjs scripts/verifier.sh scripts/tests/verifier-e2e.test.sh docs/essais/taille-wasm.md docs/design/captures/outils-de-classe/le-hasard/planche.png docs/design/captures/outils-de-classe/le-hasard/des.png docs/design/captures/outils-de-classe/le-hasard/tirage.png docs/design/captures/outils-de-classe/le-hasard/roue.png docs/design/captures/outils-de-classe/le-hasard/aide.png; do git add "$f"; done
git commit -m "test(oh15): browser trial of the chance tools, wired into verifier --e2e; wasm size after

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git push
```
Rapport : lectures `lu —`, tailles et marges, description des 5 captures, lignes `Réutilisation :`.

---

## Relecture (faite par le planificateur)

- Couverture du cadrage : #1 (T7, pas d'outil Roue) ; #2-#5 (T1) ; #6 (T1, T6 par `engine.run`) ; #7 (T6) ; #8 (T2) ;
  #9 (T3, T6) ; #10 (T6) ; #11 (T3) ; #12-#13 (T3, T7) ; #14-#15 (T5) ; #16 (T6) ; #17 (T7) ; #18 (T4, T5, T7, S2) ;
  #19 (T4, T5, T6) ; #20 (T4) ; #21 (T4, T6) ; #22 (T8) ; #23 (GC6, tests T1, T2, T6, T8, T9) ; #24 (T2, T8) ;
  § 6 S1 à S5 (T9, et les tâches de la colonne « scénario »).
- Carte d'impact, entrées « touché » : 3.1 à 3.7 toutes dans une colonne `fichiers touchés` (`HelpPanel.tsx` T8,
  `App.tsx` T5/T6, `chance.css` T4-T7, `present.ts`/`PresentLayer.tsx` T4, `lib.rs` Wasm T2, `cli-essai.mjs` T8,
  `THIRD_PARTY_NOTICES.md` T5, `taille-wasm.md` T1/T9, captures T9, `verifier.sh`/`verifier-e2e.test.sh` T9).
- Tests à garder verts : `compat_grille_og72.rs` (T1), `zone-s6-banc.test.ts` (T5), essais OH12 (T6 compte, T9 joué) ;
  `instruments-navigateur.mjs` ne compte pas les vignettes de « Classe » (onglet « Maths ») : joué par l'e2e de clôture.
- Effets de bord : 5 vignettes (T5, T6, T9) ; catalogue de profil (T5, T6) ; annuler une liste (T1, T2, T6) ;
  touches en présentation (T4, T9 S5) ; taille Wasm (T1, T2, T9) ; état CLI (T8).
- Noms d'une tâche à l'autre : `ChanceSession.follow`, `picked`, `spin`, `chanceOf`, `chanceOpen`, `closeChance`,
  `placeText`, `NameList`, `BAD_NAMES_MESSAGE`, attributs `data-*` : définis une fois, repris tels quels.
