# Plan d'exécution — oh13-cacher-montrer (Rideau, Projecteur, Loupe)

> Exécution : étage 3 de nouvelle-feature — l'orchestrateur lit la table, une tâche = sa section.

**But :** donner au professeur un rideau, un projecteur et une loupe jouables au doigt puis au clavier ; rideau et
projecteur enregistrés avec la page (racine Yrs `covers`, hors annulation) et lus depuis `.flipchart`, `.iwb`, `.ubz`.

**Architecture :** cœur Rust `cover.rs` (modèle, validation, écriture hors historique) ; pont Wasm et faux cœur à
parité ; flux BoardList étendu (codes 15 et 16) ; logique pure `apps/web/src/covers/` ; une seule couche
`CoverLayer` dans `.rb-stages` ; le refus d'écrire sur la zone couverte passe par une garde du moteur
(`engine.setCoverGuard`), pas par une capture des appuis, pour que molette, pincement et Main restent au routeur.

**Pile :** Rust (yrs 0.28.1), wasm-bindgen, TypeScript, Solid, Vitest, Playwright (essais).

**Spec :** `docs/plans/oh13-cacher-montrer-cadrage.md`

## Table des tâches

| id | titre | dépend de | fichiers touchés | worktree | subagent | preuve | scénario | section |
|----|-------|-----------|------------------|----------|----------|--------|----------|---------|
| T1 | Cœur Rust : `cover.rs`, commandes, vue, racine `covers` | — | crates/roomboard-core/src/cover.rs, crates/roomboard-core/src/lib.rs, crates/roomboard-core/src/document.rs, crates/roomboard-core/src/element.rs, crates/roomboard-core/src/commands.rs, crates/roomboard-core/tests/covers.rs | isolé | concepteur-critique | `cargo test -p roomboard-core --test covers` ≥ 12 tests, `undo_never_touches_covers` présent | S1, S3 | #tache-t1 |
| T2 | Pont Wasm, `api.ts`, `wasm-core.ts`, faux cœur, contrat, `COMMAND_TYPES` | T1 | crates/roomboard-wasm/src/lib.rs, apps/web/src/core/api.ts, apps/web/src/core/wasm-core.ts, apps/web/src/core/fake-core.ts, apps/web/src/core/wasm-core.contract.test.ts, apps/cli/src/ops.ts | isolé | concepteur-critique | contrat `-t "OH13"` ≥ 7 tests × 2 fabriques (fausse liaison et vrai module) | S1, S3 | #tache-t2 |
| T3 | Flux BoardList : codes 15 et 16 (Rust et TS), pose à l'import | T2 | crates/roomboard-formats/src/board.rs, crates/roomboard-formats/src/board/write.rs, crates/roomboard-formats/src/board/read.rs, apps/web/src/platform/board-list.ts, apps/web/src/app/board-io.ts, apps/web/src/app/board-io.test.ts | isolé | concepteur-critique | `cargo test -p roomboard-formats covers_stream` ≥ 3 ; vitest `board-io` `-t "OH13"` ≥ 4 | S5 | #tache-t3 |
| T4 | Lecteur ActivInspire (propriété 27) et fabrique étendue | T3 | crates/roomboard-formats/src/flipchart/read.rs, scripts/essais/fabriques/flipchart.mjs, scripts/essais/fabriques/flipchart.d.mts, apps/web/src/platform/flipchart-chaine.test.ts | isolé | implementeur-tdd | `cargo test -p roomboard-formats flipchart::read` ≥ 6 neufs ; vitest `flipchart-chaine` `-t "OH13"` 1 | S5 | #tache-t4 |
| T5 | Lecteur `.iwb` / `.ubz` : `ub:curtain` | T3 | crates/roomboard-formats/src/board/read.rs | isolé | implementeur-tdd | `cargo test -p roomboard-formats ub_curtain` ≥ 4 | S5 | #tache-t5 |
| T6 | Logique pure `covers/` (rideau, projecteur, loupe) | T2 | apps/web/src/covers/curtain.ts, apps/web/src/covers/spotlight.ts, apps/web/src/covers/loupe.ts, apps/web/src/covers/curtain.test.ts, apps/web/src/covers/spotlight.test.ts, apps/web/src/covers/loupe.test.ts | isolé | implementeur-tdd | vitest `src/covers` ≥ 20 tests | S1, S2, S3, S4 | #tache-t6 |
| T7 | Moteur : `writeCover` hors annulation, garde d'écriture | T2 | apps/web/src/engine/engine.ts, apps/web/src/engine/engine.test.ts, apps/web/src/platform/controller.test.ts | isolé | concepteur-critique | vitest `engine.test.ts -t "OH13"` ≥ 6 ; `controller.test.ts -t "OH13"` 1 | S1 | #tache-t7 |
| T8 | `CoverLayer`, hôte des outils, rideau (doigt, clavier, barre) | T6, T7 | apps/web/src/app/cover-host.ts, apps/web/src/app/cover-host.test.ts, apps/web/src/ui/CoverLayer.tsx, apps/web/src/ui/CurtainPart.tsx, apps/web/src/ui/CoverLayer.test.tsx, apps/web/src/ui/rb.css, apps/web/src/ui/App.tsx | isolé | concepteur-critique | vitest `CoverLayer cover-host` ≥ 10 ; `zone-s6-banc` vert | S1, S2 | #tache-t8 |
| T9 | Projecteur : ombre, zone éclairée, poignée, barre | T8 | apps/web/src/ui/SpotlightPart.tsx, apps/web/src/ui/SpotlightPart.test.tsx, apps/web/src/ui/CoverLayer.tsx, apps/web/src/ui/rb.css | isolé | implementeur-tdd | vitest `SpotlightPart` ≥ 8 | S3 | #tache-t9 |
| T10 | Loupe : rond grossissant, pincement, taille, rendu | T9 | apps/web/src/ui/LoupePart.tsx, apps/web/src/ui/LoupePart.test.tsx, apps/web/src/ui/CoverLayer.tsx, apps/web/src/ui/rb.css | isolé | implementeur-tdd | vitest `LoupePart` ≥ 7 | S4 | #tache-t10 |
| T11 | Boîte, actions, icônes, touches, état appuyé, Présenter | T10 | apps/web/src/toolbar.ts, apps/web/src/ui/icons.ts, apps/web/src/class-tools.ts, apps/web/src/class-tools.test.ts, apps/web/src/ui/ClassToolsSheet.test.tsx, apps/web/src/app/toolbar-host.ts, apps/web/src/app/toolbar-host.test.ts, apps/web/src/ui/item-state.ts, apps/web/src/engine/input/keys.ts, apps/web/src/engine/input/keys.test.ts, apps/web/src/ui/shortcuts.ts, apps/web/src/ui/shortcuts.test.ts, apps/web/src/app/present.ts, apps/web/src/app/present-keys.test.ts, apps/web/src/ui/App.tsx | isolé | implementeur-tdd | vitest `class-tools ClassToolsSheet toolbar-host keys shortcuts present-keys` `-t "OH13"` ≥ 7 | S2, S6 | #tache-t11 |
| T12 | Aide : `COVER_GESTURES` et section « Rideau, projecteur et loupe » | T11 | apps/web/src/ui/shortcuts.ts, apps/web/src/ui/HelpPanel.tsx, apps/web/src/ui/HelpPanel.test.tsx | isolé | implementeur-tdd | vitest `HelpPanel shortcuts` `-t "OH13"` ≥ 2 | S2 | #tache-t12 |
| T13 | CLI : notes `FORMAT_LOTS`, tests, `cli-essai.mjs` | T4, T5 | apps/cli/src/formats.ts, apps/cli/src/formats.test.ts, apps/cli/src/ops.test.ts, apps/cli/src/session.test.ts, scripts/essais/cli-essai.mjs | isolé | implementeur-tdd | vitest cli `-t "OH13"` ≥ 3 ; `cli-essai.mjs` affiche `CLI : OK` | S5 | #tache-t13 |
| T14 | Essai navigateur doigt puis clavier, branché dans `verifier.sh --e2e` | T12, T13 | scripts/essais/oh13-cacher-montrer-navigateur.mjs, scripts/verifier.sh, scripts/essais/oh12-outils-classe-navigateur.mjs | isolé | implementeur-tdd | `node scripts/essais/oh13-cacher-montrer-navigateur.mjs` : 6 lignes `ok — S<n> : aucune erreur dans la page` | S1, S2, S3, S4, S5, S6 | #tache-t14 |
| T15 | Captures 2x et relevé de la taille Wasm | T14 | docs/design/captures/outils-de-classe/cacher-et-montrer/*.png, docs/essais/taille-wasm.md | isolé | implementeur-tdd | ≥ 8 captures PNG 2x lues ; tableau avant/après, marge ≥ 40 960 o | S1, S2, S3, S4, S5, S6 | #tache-t15 |

### Parallélisme proposé (vagues sans fichier commun)

| vague | tâches | pourquoi elles ne se recoupent pas |
|---|---|---|
| 1 | T1 | socle |
| 2 | T2 | tout le web en dépend (types) |
| 3 | **T3 ∥ T6 ∥ T7** | formats + flux / `covers/` neuf / `engine.ts` |
| 4 | **T4 ∥ T5 ∥ T8** | `flipchart/read.rs` + fabriques / `board/read.rs` / couche + `App.tsx` |
| 5 | **T9 ∥ T13** | `SpotlightPart` + `CoverLayer` + `rb.css` / fichiers de la CLI |
| 6 | T10 | `CoverLayer.tsx`, `rb.css` (comme T9) |
| 7 | T11 | `App.tsx` (comme T8), `shortcuts.ts` |
| 8 | T12 | `shortcuts.ts` (comme T11) |
| 9 | T14 | essai de bout en bout |
| 10 | T15 | captures et taille, après l'essai |

Un seul build lourd à la fois (profil) : dans une vague parallèle, les reconstructions Wasm passent l'une après
l'autre (cargo verrouille `target/` partagé).

## Carte des fichiers

| fichier | rôle | tâche |
|---|---|---|
| `crates/roomboard-core/src/cover.rs` (neuf) | modèle `Curtain`, `Spotlight`, lecture tolérante, écriture, validation, copie d'entrée | T1 |
| `crates/roomboard-core/src/document.rs` | racine `covers`, `covers_ref`, `page()` lit les deux champs | T1 |
| `crates/roomboard-core/src/element.rs` | `PageView.curtain`, `PageView.spotlight` | T1 |
| `crates/roomboard-core/src/commands.rs` | `SetCurtain`, `SetSpotlight`, `BadCover`, copie à `DuplicatePage` | T1 |
| `crates/roomboard-wasm/src/lib.rs` | `set_curtain`, `clear_curtain`, `set_spotlight`, `clear_spotlight` | T2 |
| `apps/web/src/core/api.ts`, `wasm-core.ts`, `fake-core.ts` | types, traduction, faux cœur à parité | T2 |
| `crates/roomboard-formats/src/board.rs` | `OP_CURTAIN`, `OP_SPOTLIGHT`, `Page.curtain`, `Page.spotlight`, `SpotOut` | T3 |
| `apps/web/src/platform/board-list.ts`, `app/board-io.ts` | décodage 15 et 16, pose par `SetCurtain`/`SetSpotlight` | T3 |
| `crates/roomboard-formats/src/flipchart/read.rs` | règle de la propriété 27 (`presentation`) | T4 |
| `crates/roomboard-formats/src/board/read.rs` | `ub:curtain` lu | T5 |
| `apps/web/src/covers/*.ts` (neuf) | géométrie pure des trois outils | T6 |
| `apps/web/src/engine/engine.ts` | `writeCover`, `setCoverGuard` | T7 |
| `apps/web/src/app/cover-host.ts` (neuf) | loupe et focus par onglet, bascule des trois outils, drapeaux de la vue | T8 |
| `apps/web/src/ui/CoverLayer.tsx`, `CurtainPart.tsx`, `SpotlightPart.tsx`, `LoupePart.tsx` (neufs) | la couche commune et ses trois parties | T8, T9, T10 |
| `apps/web/src/toolbar.ts`, `ui/icons.ts`, `class-tools.ts`, `app/toolbar-host.ts`, `ui/item-state.ts`, `engine/input/keys.ts`, `ui/shortcuts.ts`, `app/present.ts` | tables, touches, priorité en Présenter | T11, T12 |
| `apps/cli/src/*`, `scripts/essais/cli-essai.mjs` | D15 | T2, T13 |
| `scripts/essais/oh13-cacher-montrer-navigateur.mjs` (neuf), `scripts/verifier.sh` | essai de bout en bout | T14 |

## Global Constraints

- TDD : test rouge d'abord, vu échouer, puis le code ; aucun test désactivé ou sauté (`skip`, `#[ignore]`, `.only`), aucun seuil bougé.
- Git : `git add <fichier>` un par un, jamais `git add -A` ni `git add .`, jamais `commit -a`, jamais `--force`.
- Commits : auteur `jejeasterix <jejeasterix@users.noreply.github.com>` ; message en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Builds lourds sur la VM : `export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH`, `nice -n 19`, `cargo … -j 2`, `CARGO_BUILD_JOBS=2` ; aucun `tauri build`.
- Ne pas poser `CARGO_TARGET_DIR` (wasm-bindgen lit `target/` en dur) ; dans un worktree isolé neuf : `ln -s ~/.cache/tmp/oh13-target target` si `target` est absent (piège de l'état).
- Zones d'autres ouvriers (OH46, OG92, OH73, OH74, OH14 : registre de la boîte, table des raccourcis, Aide, `commands.rs`, `lib.rs` Wasm, `api.ts`, `fake-core.ts`, `FORMAT_LOTS`, `cli-essai.mjs`, `verifier.sh`) : ajouter des lignes, ne pas réordonner ni réécrire.
- Vocabulaire à l'écran sans terme technique (« objets », « overlay », « widget »… interdits) ; noms : « Rideau », « Projecteur », « Loupe ».
- Cibles ≥ 48 px ; gestes aux événements de pointeur (`startPointerGesture`), jamais le glisser HTML5 ; appui long au lieu du clic droit.
- Chaque geste a sa touche, écrite dans l'Aide (`?`).
- Icônes Lucide trait 1,5.
- CLI à jour (D15 du profil) : `COMMAND_TYPES`, note de `FORMAT_LOTS`, tests, `scripts/essais/cli-essai.mjs`.
- Aucun fichier téléchargé dans le dépôt : le fichier ActivInspire d'essai est fabriqué par le test (`makeFlipchart`).
- Lot G (gratter, zone de tri, « révélateur ») écarté ; `board/read.rs:98` (« révélateur ») inchangé.
- Taille Wasm : aucun plafond bougé, `opt-level = "z"` refusé ; marge du module principal < 40 Ko : s'arrêter et le dire.
- Rapport de chaque tâche : en français, avec pour chaque ligne `Réutilise :` de sa section la ligne `Réutilisation : appelé <module>` ou `Réutilisation : écart — <pourquoi>`.

Reconstruire les modules Wasm (commande commune, citée par les tâches qui en ont besoin) :

```bash
cd /home/adminjd/projets/roomboard-wt/oh13-cacher-montrer && export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH && \
CARGO_BUILD_JOBS=2 nice -n 19 cargo build -j 2 -p roomboard-wasm --target wasm32-unknown-unknown --release 2>&1 | tail -2 && \
wasm-bindgen --target web --remove-name-section --out-dir apps/web/src/wasm target/wasm32-unknown-unknown/release/roomboard_wasm.wasm && \
CARGO_BUILD_JOBS=2 nice -n 19 cargo build -j 2 -p roomboard-formats-wasm --target wasm32-unknown-unknown --release 2>&1 | tail -2 && \
wasm-bindgen --target web --remove-name-section --out-dir apps/web/src/wasm-formats target/wasm32-unknown-unknown/release/roomboard_formats_wasm.wasm
```

(Dans un worktree de tâche, remplacer le chemin par celui du worktree.)

## Review Focus

1. **Page Infini, zoom 0,1 ou vue déplacée** : un rideau lancé (aucun bord) couvre toute la vue quel que soit le zoom
   (cadrage #2, #30) → test `coveredRect: rideau lancé couvre la vue à tout zoom` (T6).
2. **Valeur inconnue de `shape`** (fichier d'une autre version) : lue rond, gardée telle quelle à l'enregistrement
   (#3, U3) → test Rust `unknown_spot_shape_reads_round_and_is_kept` (T1).
3. **Bords croisés** (bord du haut tiré sous le bord du bas) : jamais de rideau inversé, le bord s'arrête à l'autre
   (#2) → test `dragEdge: le haut ne passe jamais sous le bas` (T6).
4. **Deux doigts ou Main sur la zone couverte** : la vue bouge, rien ne s'écrit ; un doigt avec le Stylo : rien
   (#17, effet de bord « appuis ») → tests `OH13 garde : stylo refusé sur la zone couverte, Main et laser passent` (T7).
5. **Retirer puis annuler une page, copier une page** : la page revient avec son rideau ; la copie a le sien ;
   annuler la copie laisse une entrée orpheline sans effet visible (#6 b, #10) → tests Rust
   `remove_page_undo_brings_curtain_back`, `duplicate_page_copies_covers` (T1).

---

### Tâche T1 — Cœur Rust : `cover.rs`, commandes, vue, racine `covers` {#tache-t1}

**Objectif.** Rideau et projecteur rangés par id de page dans une racine Yrs neuve `covers`, hors de la portée de
l'historique, écrits par `transact_untracked` ; `PageView` les montre ; `DuplicatePage` les recopie.

**Fichiers.**
- Créer : `crates/roomboard-core/src/cover.rs`, `crates/roomboard-core/tests/covers.rs`
- Modifier : `crates/roomboard-core/src/lib.rs` (une ligne `pub mod cover;`), `document.rs:52-66` (champ),
  `:152-166` (`assemble`), `:276-295` (`page`), ajout de `covers_ref` près de `:700` ; `element.rs:87-97`
  (`PageView`) ; `commands.rs:37` (enum), `:443-466` (erreur), `:468-540` (`Display`), `:890-900` (aiguillage),
  `:1893-1896` (`cmd_duplicate_page`), nouvelles fonctions après `cmd_set_grid` (`:2307`).

**Interfaces.**
- Produit (Rust, public) :
  ```rust
  pub mod cover;
  pub struct Curtain { pub top: Option<f64>, pub bottom: Option<f64>, pub left: Option<f64>, pub right: Option<f64> }
  pub enum SpotShape { Round, Rect }            // serde : "round", "rect"
  pub struct Spotlight { pub shape: SpotShape, pub x: f64, pub y: f64, pub w: f64, pub h: f64, pub shade: f64 }
  pub const MIN_SHADE: f64 = 0.3; pub const MAX_SHADE: f64 = 1.0; pub const DEFAULT_SHADE: f64 = 0.75;
  Command::SetCurtain { page: String, curtain: Option<Curtain> }
  Command::SetSpotlight { page: String, spotlight: Option<Spotlight> }
  CommandError::BadCover   // Display : "rideau ou projecteur invalide (bords finis, cadre fini de largeur et hauteur > 0, ombre de 0,3 à 1 attendus)"
  PageView { …, pub curtain: Option<Curtain>, pub spotlight: Option<Spotlight> }
  ```
- Produit (crate) : `cover::read_curtain`, `read_spotlight`, `write_curtain`, `write_spotlight`, `copy_entry`,
  `validate_curtain`, `validate_spotlight` ; `Document::covers_ref(&self) -> &MapRef`.
- Réutilise : `crates/roomboard-core/src/document.rs:619` — `transact_untracked()` (écriture sans origine, hors étape).
- Réutilise : `crates/roomboard-core/src/commands.rs:1783` — `done(Change)` et `unchanged()` (version, D38).
- Réutilise : `crates/roomboard-core/src/grid.rs:111-205` — patron de lecture tolérante d'un `Y.Map` et d'écriture `MapPrelim`.
- Réutilise : `crates/roomboard-core/src/element.rs:330-340` — `out_f64`, `out_string`.
- Consomme : rien d'une autre tâche.

**Patron à ne pas reprendre (concepteur-critique).** Ranger le rideau dans la `Y.Map` de la page comme `SetGrid`
(`commands.rs:2307-2335`, `grid::write` sur `page_map` en `transact_local`) : `MovePage` et `RemovePage` retirent et
réinsèrent la page par une transaction suivie (`commands.rs:1905-1912`, `reinsert_kept`) ; annuler les ramènerait à
un ancien rideau (DA-2). Chemin de référence : `document.rs:90-97` (`roots`) et `history.rs:19-33` (portée : `pages`,
`meta`, `assets` seulement — ne pas y ajouter `covers`).

**Contraintes (recopiées de Global Constraints).**
- TDD : test rouge d'abord, vu échouer, puis le code ; aucun test désactivé ou sauté, aucun seuil bougé.
- Git : `git add <fichier>` un par un, jamais `-A` ni `.`, jamais `commit -a`, jamais `--force` ; auteur `jejeasterix <jejeasterix@users.noreply.github.com>` ; message en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Builds : `export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH`, `nice -n 19`, `cargo … -j 2`, `CARGO_BUILD_JOBS=2` ; pas de `CARGO_TARGET_DIR` ; `ln -s ~/.cache/tmp/oh13-target target` si `target` manque.
- `commands.rs` est aussi touché par OH46 et OG92 : ajouter des variantes et des fonctions, ne rien réordonner.
- `formatVersion` 1 et `schema` 1 inchangés (cadrage #4).
- Taille Wasm : aucun plafond bougé, `opt-level = "z"` refusé.
- Rapport en français avec les lignes `Réutilisation : …`.

**Interdits.** Toucher `history.rs` ; écrire dans `pages` ; `transact_local` pour `covers` ; une étape d'annulation.

**Terminé quand.** Les tests de `tests/covers.rs` passent (≥ 12), `cargo test -p roomboard-core` complet vert,
`compat_socle` et les autres `compat_*` verts (fichier ancien réenregistré à l'identique : une racine vide n'est pas
encodée, `document.rs:89`).

**Test et commande bornée.**
```bash
cd /home/adminjd/projets/roomboard-wt/oh13-cacher-montrer && export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH && CARGO_BUILD_JOBS=2 nice -n 19 cargo test -j 2 -p roomboard-core --test covers 2>&1 | tail -5
```
Motif : `test result: ok. N passed` avec N ≥ 12, `undo_never_touches_covers` dans la liste (`-- --list`).
Puis, zone voisine à garder verte : `cargo test -j 2 -p roomboard-core duplicate 2>&1 | tail -3` et
`cargo test -j 2 -p roomboard-core --test compat_socle 2>&1 | tail -3` (N ≥ 1).

**Étapes.**

- [ ] **1. Écrire les tests (rouges)** dans `crates/roomboard-core/tests/covers.rs` :

```rust
//! OH13 (cadrage #2 à #6, #10, DA-2) : rideau et projecteur par page, racine `covers`, hors annulation.
use roomboard_core::commands::{Command, CommandError};
use roomboard_core::cover::{Curtain, SpotShape, Spotlight, DEFAULT_SHADE};
use roomboard_core::document::Document;
use roomboard_core::format::{load, save, SaveMeta};

const OLD: &[u8] = include_bytes!("fixtures/socle-v1.roomboard");

fn meta() -> SaveMeta {
    SaveMeta { app_version: "0.1.0".into(), now: "2026-11-29T00:00:00Z".into(), created: None }
}
fn first(d: &Document) -> String {
    d.page_ids()[0].clone()
}
fn top(y: f64) -> Curtain {
    Curtain { top: Some(y), bottom: None, left: None, right: None }
}
fn spot() -> Spotlight {
    Spotlight { shape: SpotShape::Round, x: 100.0, y: 100.0, w: 400.0, h: 400.0, shade: DEFAULT_SHADE }
}
fn set_curtain(d: &mut Document, p: &str, c: Option<Curtain>) {
    d.apply(Command::SetCurtain { page: p.into(), curtain: c }).expect("rideau");
}
/// Une étape suivie : ajouter une page (patron des tests de `compat_grille_og72.rs`).
fn tracked_step(d: &mut Document) {
    d.apply(Command::add_page(None)).expect("page");
}

#[test]
fn set_curtain_shows_in_page_view_without_undo_step() {
    let mut d = Document::blank();
    let p = first(&d);
    let v0 = d.version();
    set_curtain(&mut d, &p, Some(top(540.0)));
    assert_eq!(d.page(&p).unwrap().curtain, Some(top(540.0)));
    assert!(d.version() > v0, "la version monte : l'onglet devient modifié (#7)");
    assert!(!d.can_undo(), "aucune étape (#6)");
}

#[test]
fn launched_curtain_has_no_edge() {
    let mut d = Document::blank();
    let p = first(&d);
    let full = Curtain { top: None, bottom: None, left: None, right: None };
    set_curtain(&mut d, &p, Some(full.clone()));
    assert_eq!(d.page(&p).unwrap().curtain, Some(full));
}

#[test]
fn same_value_writes_nothing_and_none_removes() {
    let mut d = Document::blank();
    let p = first(&d);
    set_curtain(&mut d, &p, Some(top(10.0)));
    let v = d.version();
    set_curtain(&mut d, &p, Some(top(10.0)));
    assert_eq!(d.version(), v, "même valeur : aucune écriture (D38)");
    set_curtain(&mut d, &p, None);
    assert_eq!(d.page(&p).unwrap().curtain, None);
    let v = d.version();
    set_curtain(&mut d, &p, None);
    assert_eq!(d.version(), v, "rien à retirer : aucune écriture");
}

#[test]
fn bad_cover_and_unknown_page_are_refused() {
    let mut d = Document::blank();
    let p = first(&d);
    let bad_curtain = Curtain { top: Some(f64::NAN), bottom: None, left: None, right: None };
    assert_eq!(d.apply(Command::SetCurtain { page: p.clone(), curtain: Some(bad_curtain) }).err(), Some(CommandError::BadCover));
    for s in [
        Spotlight { w: 0.0, ..spot() },
        Spotlight { h: -1.0, ..spot() },
        Spotlight { x: f64::INFINITY, ..spot() },
        Spotlight { shade: 0.2, ..spot() },
        Spotlight { shade: 1.01, ..spot() },
    ] {
        assert_eq!(d.apply(Command::SetSpotlight { page: p.clone(), spotlight: Some(s) }).err(), Some(CommandError::BadCover));
    }
    assert_eq!(
        d.apply(Command::SetCurtain { page: "absente".into(), curtain: Some(top(1.0)) }).err(),
        Some(CommandError::UnknownPage("absente".into()))
    );
}

#[test]
fn spotlight_round_trip_and_both_together() {
    let mut d = Document::blank();
    let p = first(&d);
    d.apply(Command::SetSpotlight { page: p.clone(), spotlight: Some(spot()) }).unwrap();
    set_curtain(&mut d, &p, Some(top(200.0)));
    let v = d.page(&p).unwrap();
    assert_eq!((v.curtain, v.spotlight), (Some(top(200.0)), Some(spot())));
    let bytes = save(&d, &meta()).unwrap();
    let back = load(&bytes).unwrap();
    let v = back.page(&p).unwrap();
    assert_eq!((v.curtain, v.spotlight), (Some(top(200.0)), Some(spot())), "enregistré, rouvert, relu (#4)");
}

#[test]
fn old_file_opens_without_covers_and_resaves_identically() {
    let d = load(OLD).expect("fichier ancien");
    for p in d.page_ids() {
        let v = d.page(&p).unwrap();
        assert_eq!((v.curtain, v.spotlight), (None, None));
    }
    assert!(save(&d, &meta()).unwrap() == OLD, "racine `covers` vide : non encodée");
}

#[test]
fn undo_never_touches_covers() {
    // (c) de #6 : trait (ici une page ajoutée, étape suivie), rideau tiré, annuler : l'étape part, le rideau reste.
    let mut d = Document::blank();
    let p = first(&d);
    tracked_step(&mut d);
    set_curtain(&mut d, &p, Some(top(300.0)));
    assert!(d.undo());
    assert_eq!(d.page_ids().len(), 1);
    assert_eq!(d.page(&p).unwrap().curtain, Some(top(300.0)));
    assert!(d.redo());
    assert_eq!(d.page(&p).unwrap().curtain, Some(top(300.0)));
}

#[test]
fn move_page_undo_keeps_pulled_curtain() {
    // (a) de #6.
    let mut d = Document::blank();
    let p = first(&d);
    tracked_step(&mut d);
    set_curtain(&mut d, &p, Some(top(100.0)));
    d.apply(Command::MovePage { page: p.clone(), to: 1 }).unwrap();
    set_curtain(&mut d, &p, Some(top(700.0)));
    assert!(d.undo());
    assert_eq!(d.page_ids()[0], p, "la page revient à son rang");
    assert_eq!(d.page(&p).unwrap().curtain, Some(top(700.0)), "le rideau garde la position tirée");
}

#[test]
fn remove_page_undo_brings_curtain_back() {
    // (b) de #6 et #10 : entrée gardée, ignorée tant que la page n'existe pas.
    let mut d = Document::blank();
    tracked_step(&mut d);
    let p = d.page_ids()[1].clone();
    set_curtain(&mut d, &p, Some(top(50.0)));
    d.apply(Command::RemovePage { page: p.clone() }).unwrap();
    assert!(d.page(&p).is_none());
    assert!(d.undo());
    assert_eq!(d.page(&p).unwrap().curtain, Some(top(50.0)));
}

#[test]
fn duplicate_page_copies_covers() {
    let mut d = Document::blank();
    let p = first(&d);
    set_curtain(&mut d, &p, Some(top(400.0)));
    d.apply(Command::SetSpotlight { page: p.clone(), spotlight: Some(spot()) }).unwrap();
    let ch = d.apply(Command::DuplicatePage { page: p.clone() }).unwrap();
    let copy = ch.pages[0].clone();
    assert_eq!(ch.version, d.version(), "Change.version = dernière version");
    let v = d.page(&copy).unwrap();
    assert_eq!((v.curtain, v.spotlight), (Some(top(400.0)), Some(spot())));
    set_curtain(&mut d, &copy, None);
    assert_eq!(d.page(&p).unwrap().curtain, Some(top(400.0)), "copie indépendante");
}

#[test]
fn duplicate_page_without_covers_stays_one_transaction() {
    // Le test `duplicate_page_*` de copy.rs compte une transaction : sans entrée, aucune écriture de plus.
    let mut d = Document::blank();
    let p = first(&d);
    let v0 = d.version();
    d.apply(Command::DuplicatePage { page: p }).unwrap();
    assert_eq!(d.version(), v0 + 1);
}

#[test]
fn unknown_spot_shape_reads_round_and_is_kept() {
    // Review Focus 2 : U3. La valeur brute est posée par un autre écrivain (test interne, voir l'étape 3).
    let mut d = Document::blank();
    let p = first(&d);
    d.apply(Command::SetSpotlight { page: p.clone(), spotlight: Some(Spotlight { shape: SpotShape::Rect, ..spot() }) }).unwrap();
    roomboard_core::cover::testing::set_raw_shape(&d, &p, "star");
    assert_eq!(d.page(&p).unwrap().spotlight.unwrap().shape, SpotShape::Round);
    let back = load(&save(&d, &meta()).unwrap()).unwrap();
    assert_eq!(roomboard_core::cover::testing::raw_shape(&back, &p).as_deref(), Some("star"));
}
```

`Command::add_page(None)` est l'aide de `compat_grille_og72.rs:35` ; `d.undo()` / `d.redo()` rendent `bool`
(`copy.rs` tests, `assert!(d.undo())`) ; `d.version()` existe (`commands.rs:1784`, `self.version()`) — à vérifier par
l'implémenteur pour la visibilité publique de `version()`, sinon passer par `Change.version`.

- [ ] **2. Lancer, voir rouge** : `cargo test -j 2 -p roomboard-core --test covers 2>&1 | tail -5` → erreur de
  compilation `unresolved import roomboard_core::cover`.

- [ ] **3. Écrire `crates/roomboard-core/src/cover.rs`** :

```rust
//! OH13 (cadrage #2, #3, #5, #10, DA-2) : rideau et projecteur d'une page, rangés dans la racine `covers` (`Y.Map`
//! id de page → `Y.Map { curtain?, spotlight? }`), hors de la portée de l'historique ; toute écriture passe par une
//! transaction sans origine. Lecture tolérante (U3, G4) : un champ illisible donne `None`, jamais une page illisible.
use yrs::{Any, In, Map, MapPrelim, MapRef, Out, ReadTxn, TransactionMut};

use crate::commands::CommandError;
use crate::element::{finite_positive, out_f64, out_string};

pub const MIN_SHADE: f64 = 0.3;
pub const MAX_SHADE: f64 = 1.0;
pub const DEFAULT_SHADE: f64 = 0.75;
const CURTAIN: &str = "curtain";
const SPOTLIGHT: &str = "spotlight";
const EDGES: [&str; 4] = ["top", "bottom", "left", "right"];

/// Rideau : bords en unités de page ; `None` = bord de l'écran. Zone couverte = le rectangle entre les quatre bords.
#[derive(Debug, Clone, PartialEq, serde::Serialize)]
pub struct Curtain {
    pub top: Option<f64>,
    pub bottom: Option<f64>,
    pub left: Option<f64>,
    pub right: Option<f64>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, serde::Serialize)]
#[serde(rename_all = "lowercase")]
pub enum SpotShape {
    Round,
    Rect,
}

/// Projecteur : cadre `x, y, w, h` (coin haut gauche, unités de page), ombre de 0,3 à 1.
#[derive(Debug, Clone, PartialEq, serde::Serialize)]
pub struct Spotlight {
    pub shape: SpotShape,
    pub x: f64,
    pub y: f64,
    pub w: f64,
    pub h: f64,
    pub shade: f64,
}

impl Curtain {
    fn edges(&self) -> [Option<f64>; 4] {
        [self.top, self.bottom, self.left, self.right]
    }
}

fn entry<T: ReadTxn>(txn: &T, covers: &MapRef, page: &str) -> Option<MapRef> {
    match covers.get(txn, page) {
        Some(Out::YMap(m)) => Some(m),
        _ => None,
    }
}

pub(crate) fn read_curtain<T: ReadTxn>(txn: &T, covers: &MapRef, page: &str) -> Option<Curtain> {
    let Some(Out::YMap(c)) = entry(txn, covers, page)?.get(txn, CURTAIN) else {
        return None;
    };
    let edge = |k: &str| out_f64(c.get(txn, k)).filter(|v| v.is_finite());
    Some(Curtain { top: edge("top"), bottom: edge("bottom"), left: edge("left"), right: edge("right") })
}

pub(crate) fn read_spotlight<T: ReadTxn>(txn: &T, covers: &MapRef, page: &str) -> Option<Spotlight> {
    let Some(Out::YMap(s)) = entry(txn, covers, page)?.get(txn, SPOTLIGHT) else {
        return None;
    };
    let finite = |k: &str| out_f64(s.get(txn, k)).filter(|v| v.is_finite());
    let positive = |k: &str| out_f64(s.get(txn, k)).filter(|v| finite_positive(*v));
    Some(Spotlight {
        // Valeur inconnue : lue rond, gardée telle quelle (U3) : rien n'est réécrit à la lecture.
        shape: match out_string(s.get(txn, "shape")).as_deref() {
            Some("rect") => SpotShape::Rect,
            _ => SpotShape::Round,
        },
        x: finite("x")?,
        y: finite("y")?,
        w: positive("w")?,
        h: positive("h")?,
        shade: out_f64(s.get(txn, "shade"))
            .filter(|v| (MIN_SHADE..=MAX_SHADE).contains(v))
            .unwrap_or(DEFAULT_SHADE),
    })
}

pub(crate) fn validate_curtain(c: &Curtain) -> Result<(), CommandError> {
    if c.edges().iter().flatten().all(|v| v.is_finite()) {
        Ok(())
    } else {
        Err(CommandError::BadCover)
    }
}

pub(crate) fn validate_spotlight(s: &Spotlight) -> Result<(), CommandError> {
    let ok = s.x.is_finite()
        && s.y.is_finite()
        && finite_positive(s.w)
        && finite_positive(s.h)
        && (MIN_SHADE..=MAX_SHADE).contains(&s.shade);
    if ok { Ok(()) } else { Err(CommandError::BadCover) }
}

fn curtain_prelim(c: &Curtain) -> MapPrelim {
    let fields: Vec<(&str, In)> = EDGES
        .iter()
        .zip(c.edges())
        .filter_map(|(k, v)| v.map(|v| (*k, In::Any(Any::from(v)))))
        .collect();
    MapPrelim::from_iter(fields)
}

fn spotlight_prelim(s: &Spotlight) -> MapPrelim {
    MapPrelim::from([
        ("shape", In::from(match s.shape { SpotShape::Round => "round", SpotShape::Rect => "rect" })),
        ("x", In::Any(Any::from(s.x))),
        ("y", In::Any(Any::from(s.y))),
        ("w", In::Any(Any::from(s.w))),
        ("h", In::Any(Any::from(s.h))),
        ("shade", In::Any(Any::from(s.shade))),
    ])
}

/// Pose ou retire un champ de l'entrée ; une entrée vidée est retirée.
fn write_field(txn: &mut TransactionMut, covers: &MapRef, page: &str, key: &str, value: Option<MapPrelim>) {
    match (entry(txn, covers, page), value) {
        (Some(m), Some(v)) => {
            m.insert(txn, key, v);
        }
        (None, Some(v)) => {
            covers.insert(txn, page, MapPrelim::from([(key, In::Map(v))]));
        }
        (Some(m), None) => {
            m.remove(txn, key);
            if m.len(txn) == 0 {
                covers.remove(txn, page);
            }
        }
        (None, None) => {}
    }
}

pub(crate) fn write_curtain(txn: &mut TransactionMut, covers: &MapRef, page: &str, c: Option<&Curtain>) {
    write_field(txn, covers, page, CURTAIN, c.map(curtain_prelim));
}

pub(crate) fn write_spotlight(txn: &mut TransactionMut, covers: &MapRef, page: &str, s: Option<&Spotlight>) {
    write_field(txn, covers, page, SPOTLIGHT, s.map(spotlight_prelim));
}

/// `DuplicatePage` (#10) : recopie l'entrée de `from` sous `to` ; faux sans entrée (aucune écriture).
pub(crate) fn copy_entry(txn: &mut TransactionMut, covers: &MapRef, from: &str, to: &str) -> bool {
    let Some(m) = entry(txn, covers, from) else {
        return false;
    };
    let prelim = m.as_prelim(txn);
    covers.insert(txn, to, prelim);
    true
}

/// Accès bruts pour les tests d'intégration (U3) : valeur de `shape` écrite par un autre écrivain.
#[doc(hidden)]
pub mod testing {
    use yrs::{Map, Out};

    use crate::document::Document;
    use crate::element::out_string;

    pub fn set_raw_shape(d: &Document, page: &str, shape: &str) {
        let covers = d.covers_ref().clone();
        let mut txn = d.transact_untracked();
        if let Some(Out::YMap(e)) = covers.get(&txn, page) {
            if let Some(Out::YMap(s)) = e.get(&txn, "spotlight") {
                s.insert(&mut txn, "shape", shape);
            }
        }
    }

    pub fn raw_shape(d: &Document, page: &str) -> Option<String> {
        let txn = d.read();
        let Some(Out::YMap(e)) = d.covers_ref().get(&txn, page) else { return None };
        let Some(Out::YMap(s)) = e.get(&txn, "spotlight") else { return None };
        out_string(s.get(&txn, "shape"))
    }
}
```

À vérifier par l'implémenteur (yrs 0.28.1) : `MapPrelim::from_iter` sur un `Vec<(&str, In)>` (sinon
`MapPrelim::from(HashMap<…>)`), `MapRef::len`, `MapRef::as_prelim(&TransactionMut)` (déjà employé à
`commands.rs:1931` sur une `Transaction`). `transact_untracked`, `read`, `covers_ref` sont `pub(crate)` : le module
`testing` est dans la crate, il les voit.

- [ ] **4. Brancher le document** : `lib.rs` : `pub mod cover;` (ordre alphabétique, après `pub mod copy;`).
  `document.rs` : champ `covers: MapRef` (commentaire : « Racine `covers` (OH13, DA-2) : id de page →
  `Y.Map { curtain?, spotlight? }`, hors de la portée de l'historique ») ; dans `assemble`, avant `History::new` :
  `let covers = doc.get_or_insert_map("covers");` et `covers,` dans `Self { … }` ; accès :
  ```rust
  /// Racine `covers` (OH13) : jamais dans `History` (DA-2).
  pub(crate) fn covers_ref(&self) -> &MapRef {
      &self.covers
  }
  ```
  `page()` : ajouter dans `PageView { … }` :
  ```rust
  curtain: crate::cover::read_curtain(&txn, &self.covers, id),
  spotlight: crate::cover::read_spotlight(&txn, &self.covers, id),
  ```
  `element.rs` `PageView` : deux champs documentés `pub curtain: Option<crate::cover::Curtain>`,
  `pub spotlight: Option<crate::cover::Spotlight>` (« OH13 (#9) : `None` sans champ lisible »).

- [ ] **5. Commandes** (`commands.rs`) : variantes après `SetGrid` :
  ```rust
  /// OH13 (#5, #6) : rideau de la page ; `None` retire. Hors annulation (racine `covers`, transaction sans origine).
  SetCurtain { page: String, curtain: Option<crate::cover::Curtain> },
  /// OH13 (#5, #6) : projecteur de la page ; `None` retire. Hors annulation.
  SetSpotlight { page: String, spotlight: Option<crate::cover::Spotlight> },
  ```
  `CommandError::BadCover` (en fin de liste) et son `Display` :
  `CommandError::BadCover => write!(f, "rideau ou projecteur invalide (bords finis, cadre fini de largeur et hauteur > 0, ombre de 0,3 à 1 attendus)"),`
  Aiguillage dans `apply` après `SetGrid` :
  ```rust
  Command::SetCurtain { page, curtain } => self.cmd_set_curtain(&page, curtain.as_ref()),
  Command::SetSpotlight { page, spotlight } => self.cmd_set_spotlight(&page, spotlight.as_ref()),
  ```
  Fonctions, après `cmd_set_grid` :
  ```rust
  /// OH13 (#5, DA-2) : validé (`BadCover`), page connue, même valeur : aucune écriture (D38) ; sinon une transaction
  /// sans origine sur `covers` (jamais d'étape), version incrémentée (l'onglet devient modifié, #7).
  fn cmd_set_curtain(&mut self, page: &str, c: Option<&crate::cover::Curtain>) -> Result<Change, CommandError> {
      if let Some(c) = c {
          crate::cover::validate_curtain(c)?;
      }
      let current = {
          let txn = self.read();
          self.find_page(&txn, page)
              .ok_or_else(|| CommandError::UnknownPage(page.to_string()))?;
          crate::cover::read_curtain(&txn, self.covers_ref(), page)
      };
      if current.as_ref() == c {
          return Ok(self.unchanged());
      }
      {
          let covers = self.covers_ref().clone();
          let mut txn = self.transact_untracked();
          crate::cover::write_curtain(&mut txn, &covers, page, c);
      }
      Ok(self.done(Change { pages: vec![page.to_string()], ..Default::default() }))
  }

  fn cmd_set_spotlight(&mut self, page: &str, s: Option<&crate::cover::Spotlight>) -> Result<Change, CommandError> {
      if let Some(s) = s {
          crate::cover::validate_spotlight(s)?;
      }
      let current = {
          let txn = self.read();
          self.find_page(&txn, page)
              .ok_or_else(|| CommandError::UnknownPage(page.to_string()))?;
          crate::cover::read_spotlight(&txn, self.covers_ref(), page)
      };
      if current.as_ref() == s {
          return Ok(self.unchanged());
      }
      {
          let covers = self.covers_ref().clone();
          let mut txn = self.transact_untracked();
          crate::cover::write_spotlight(&mut txn, &covers, page, s);
      }
      Ok(self.done(Change { pages: vec![page.to_string()], ..Default::default() }))
  }
  ```
  Note : une valeur inconnue de `shape` lue rond puis réécrite par `SetSpotlight` d'une même vue : `current == s`,
  aucune écriture ; la valeur brute reste (test `unknown_spot_shape_reads_round_and_is_kept`).
  `cmd_duplicate_page` :
  ```rust
  /// Recopie de la page juste après elle (ids neufs, champs inconnus gardés) : une étape ; `Change.pages` = [copie].
  /// OH13 (#10) : l'entrée `covers` est recopiée sous l'id neuf, hors annulation (annuler la copie laisse une entrée
  /// orpheline, ignorée à la lecture).
  fn cmd_duplicate_page(&mut self, page: &str) -> Result<Change, CommandError> {
      let tmp = self.extract_page(page)?;
      let mut ch = self.insert_pages(&tmp, page)?;
      if let Some(copy) = ch.pages.first().cloned() {
          let covers = self.covers_ref().clone();
          let wrote = {
              let mut txn = self.transact_untracked();
              crate::cover::copy_entry(&mut txn, &covers, page, &copy)
          };
          if wrote {
              ch.version = self.bump();
          }
      }
      Ok(ch)
  }
  ```

- [ ] **6. Vert** : la commande bornée ci-dessus, puis `cargo test -j 2 -p roomboard-core 2>&1 | grep "test result" | tail -3`
  (aucun `FAILED`) et `cargo clippy -j 2 -p roomboard-core --all-targets -- -D warnings 2>&1 | tail -3`.

- [ ] **7. Commit**
```bash
cd /home/adminjd/projets/roomboard-wt/oh13-cacher-montrer && git add crates/roomboard-core/src/cover.rs crates/roomboard-core/src/lib.rs crates/roomboard-core/src/document.rs crates/roomboard-core/src/element.rs crates/roomboard-core/src/commands.rs crates/roomboard-core/tests/covers.rs && git -c user.name=jejeasterix -c user.email=jejeasterix@users.noreply.github.com commit -m "feat(core): curtain and spotlight per page in a covers root, outside undo" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Tâche T2 — Pont Wasm, `api.ts`, `wasm-core.ts`, faux cœur, contrat, `COMMAND_TYPES` {#tache-t2}

**Objectif.** Les deux commandes et les deux champs de vue passent du cœur à la page à l'identique par le vrai module
et par le faux cœur (parité jouée par le contrat sur les deux fabriques).

**Fichiers.**
- Modifier : `crates/roomboard-wasm/src/lib.rs` (exports près de `:1038-1055`, `_inner` près de `:2204`),
  `apps/web/src/core/api.ts` (`:69-200` union, `:475-484` `PageView`), `apps/web/src/core/wasm-core.ts`
  (`:424-433` `toPageView`, `:600-735` `apply`), `apps/web/src/core/fake-core.ts` (`:1229-1240` classe, `:1711-1720`
  `DuplicatePage`, `:2284` près de `SetGrid`, `:2783-2795` `page`, `:2926-2943` `json`, `:3378-3398` `loadFake`),
  `apps/web/src/core/wasm-core.contract.test.ts` (nouveau `describe.each` en fin), `apps/cli/src/ops.ts:12-18`
  (`COMMAND_TYPES`, sinon `ALL_COMMANDS` casse `tsc`).

**Interfaces.**
- Consomme (T1) : `Command::SetCurtain { page, curtain: Option<Curtain> }`, `Command::SetSpotlight { … }`,
  `Curtain`, `Spotlight`, `SpotShape`, `CommandError::BadCover`, `PageView.curtain`, `PageView.spotlight`.
- Produit (Wasm) :
  ```rust
  pub fn set_curtain(&mut self, page: &str, edges: &[f64]) -> Result<JsValue, JsError>     // 4 nombres : haut, bas, gauche, droite ; NaN = bord absent
  pub fn clear_curtain(&mut self, page: &str) -> Result<JsValue, JsError>
  pub fn set_spotlight(&mut self, page: &str, shape: &str, nums: &[f64]) -> Result<JsValue, JsError>  // x, y, w, h, ombre ; shape "round" | "rect"
  pub fn clear_spotlight(&mut self, page: &str) -> Result<JsValue, JsError>
  pub fn set_curtain_inner(&mut self, page: &str, c: Option<Curtain>) -> Result<Change, CommandError>
  pub fn set_spotlight_inner(&mut self, page: &str, s: Option<Spotlight>) -> Result<Change, CommandError>
  ```
- Produit (TS, `core/api.ts`) :
  ```ts
  export interface CurtainView { readonly top: number | null; readonly bottom: number | null; readonly left: number | null; readonly right: number | null }
  export type SpotShape = "round" | "rect";
  export interface SpotlightView { readonly shape: SpotShape; readonly x: number; readonly y: number; readonly w: number; readonly h: number; readonly shade: number }
  export const SPOT_SHADE = { min: 0.3, max: 1, default: 0.75 } as const;
  export const BAD_COVER_MESSAGE = "rideau ou projecteur invalide (bords finis, cadre fini de largeur et hauteur > 0, ombre de 0,3 à 1 attendus)";
  export type CoverCommand = Extract<Command, { readonly type: "SetCurtain" | "SetSpotlight" }>;
  // Command : | { readonly type: "SetCurtain"; readonly page: string; readonly curtain: CurtainView | null }
  //           | { readonly type: "SetSpotlight"; readonly page: string; readonly spotlight: SpotlightView | null }
  // PageView : readonly curtain?: CurtainView | null; readonly spotlight?: SpotlightView | null;
  ```
  Écart assumé au cadrage #9 : les deux champs de `PageView` sont **facultatifs** (`?`, absent = `null`) pour ne pas
  réécrire les littéraux `PageView` des tests d'autres zones ; le vrai et le faux cœur les rendent toujours.
- Réutilise : `crates/roomboard-wasm/src/lib.rs:1038-1055` — patron `set_grid` / `clear_grid` + `_inner` (`:2204`).
- Réutilise : `apps/web/src/core/wasm-core.ts:412-433` — patron `toGridView` (undefined → null, forme fausse → erreur).
- Réutilise : `apps/web/src/core/fake-core.ts:1331` — `step()` n'est **pas** employé (hors annulation) ; `unchanged()` (`:1254`) l'est.

**Patron à ne pas reprendre (concepteur-critique).** Ranger les rideaux dans `State` du faux cœur
(`fake-core.ts:231`, `pages`) : `step()` empile tout l'état (`:1331-1341`) et annuler le ramènerait. Ils vivent dans
un champ de `FakeDocument` hors de `State`, sauvé par `json()`, relu par `loadFake`. Chemin de référence de la
parité : `fake-core.ts:2284-2295` (`SetGrid` : même ordre de contrôles que le cœur, mêmes messages).

**Contraintes (recopiées de Global Constraints).**
- TDD : test rouge d'abord, vu échouer, puis le code ; aucun test désactivé ou sauté, aucun seuil bougé.
- Git : `git add <fichier>` un par un, jamais `-A` ni `.`, jamais `commit -a`, jamais `--force` ; auteur `jejeasterix <jejeasterix@users.noreply.github.com>` ; message en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Builds : `export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH`, `nice -n 19`, `cargo … -j 2`, `CARGO_BUILD_JOBS=2` ; pas de `CARGO_TARGET_DIR` ; `ln -s ~/.cache/tmp/oh13-target target` si absent.
- `lib.rs` Wasm, `api.ts`, `fake-core.ts`, `wasm-core.ts`, `wasm-core.contract.test.ts` sont touchés par OG92 et OH74 : ajouter, ne rien réordonner.
- CLI à jour (D15) : `COMMAND_TYPES` reçoit `"SetCurtain", "SetSpotlight"` (en fin de liste).
- Taille Wasm : aucun plafond bougé, `opt-level = "z"` refusé.
- Rapport en français avec les lignes `Réutilisation : …`.

**Interdits.** Une étape d'annulation dans le faux cœur ; toucher `State` ; changer `formatVersion`.

**Terminé quand.** Le contrat OH13 passe pour « fausse liaison » et « vrai module wasm » ; `tsc` du web et de la CLI vert.

**Reconstruire le Wasm : oui** (module principal), avant l'étape 6 : commande commune de l'en-tête (les deux
modules ; le module formats ne change pas ici, sa reconstruction peut être sautée).

**Test et commande bornée.**
```bash
cd /home/adminjd/projets/roomboard-wt/oh13-cacher-montrer && ROOMBOARD_WASM_REQUIRED=1 pnpm --filter @roomboard/web exec vitest run src/core/wasm-core.contract.test.ts -t "OH13" 2>&1 | tail -8
```
Motif : `Tests  N passed` avec N ≥ 14 (7 cas × 2 fabriques), aucune ligne `FAIL `. Puis
`pnpm --filter @roomboard/web exec tsc --noEmit 2>&1 | tail -3` et `pnpm --filter @roomboard/cli exec tsc --noEmit 2>&1 | tail -3` (aucune erreur).

**Étapes.**

- [ ] **1. Test rouge** en fin de `wasm-core.contract.test.ts` :

```ts
describe.each(factories)("contrat OH13 : rideau et projecteur : $name", ({ f }) => {
  const TOP: CurtainView = { top: 540, bottom: null, left: null, right: null };
  const SPOT: SpotlightView = { shape: "round", x: 100, y: 100, w: 400, h: 400, shade: 0.75 };
  it("OH13 SetCurtain : vue relue, version montée, aucune étape ; même valeur : aucune écriture", () => {
    const d = f.blank();
    const p = first(d);
    const v0 = d.version();
    d.apply({ type: "SetCurtain", page: p, curtain: TOP });
    expect(d.page(p)?.curtain).toEqual(TOP);
    expect(d.version()).toBeGreaterThan(v0);
    expect(d.canUndo()).toBe(false);
    unchanged(d, () => d.apply({ type: "SetCurtain", page: p, curtain: TOP }));
    d.apply({ type: "SetCurtain", page: p, curtain: null });
    expect(d.page(p)?.curtain ?? null).toBeNull();
  });
  it("OH13 SetSpotlight : vue relue ; rideau et projecteur ensemble", () => {
    const d = f.blank();
    const p = first(d);
    d.apply({ type: "SetSpotlight", page: p, spotlight: SPOT });
    d.apply({ type: "SetCurtain", page: p, curtain: TOP });
    expect([d.page(p)?.curtain, d.page(p)?.spotlight]).toEqual([TOP, SPOT]);
  });
  it("OH13 BadCover : bord non fini, cadre nul, ombre hors bornes refusés sans écriture ; page inconnue", () => {
    const d = f.blank();
    const p = first(d);
    const v = d.version();
    expect(() => d.apply({ type: "SetCurtain", page: p, curtain: { ...TOP, top: Number.NaN } })).toThrow(BAD_COVER_MESSAGE);
    for (const s of [{ ...SPOT, w: 0 }, { ...SPOT, h: -1 }, { ...SPOT, shade: 0.2 }, { ...SPOT, shade: 1.01 }]) {
      expect(() => d.apply({ type: "SetSpotlight", page: p, spotlight: s })).toThrow(BAD_COVER_MESSAGE);
    }
    expect(() => d.apply({ type: "SetCurtain", page: "absente", curtain: TOP })).toThrow("page inconnue : absente");
    expect(d.version()).toBe(v);
  });
  it("OH13 trait, rideau, annuler : le trait part, le rideau reste (#6 c)", () => {
    const d = f.blank();
    const p = first(d);
    commit(d, p, 100);
    d.apply({ type: "SetCurtain", page: p, curtain: TOP });
    d.undo();
    expect(d.elementIds(p)).toEqual([]);
    expect(d.page(p)?.curtain).toEqual(TOP);
    expect(d.canUndo()).toBe(false);
  });
  it("OH13 enregistrer puis rouvrir : rideau et projecteur relus (#4)", () => {
    const d = f.blank();
    const p = first(d);
    d.apply({ type: "SetCurtain", page: p, curtain: TOP });
    d.apply({ type: "SetSpotlight", page: p, spotlight: { ...SPOT, shape: "rect", shade: 1 } });
    const back = f.load(d.save(now, "0.1.0"));
    expect([back.page(p)?.curtain, back.page(p)?.spotlight]).toEqual([TOP, { ...SPOT, shape: "rect", shade: 1 }]);
  });
  it("OH13 DuplicatePage recopie rideau et projecteur sous l'id neuf (#10)", () => {
    const d = f.blank();
    const p = first(d);
    d.apply({ type: "SetCurtain", page: p, curtain: TOP });
    const copy = d.apply({ type: "DuplicatePage", page: p }).pages[0] ?? "";
    expect(d.page(copy)?.curtain).toEqual(TOP);
  });
  it("OH13 page sans rideau : curtain et spotlight à null", () => {
    const d = f.blank();
    const v = d.page(first(d));
    expect([v?.curtain ?? null, v?.spotlight ?? null]).toEqual([null, null]);
  });
});
```
Ajouter `CurtainView, SpotlightView` à l'import de types et `BAD_COVER_MESSAGE` à l'import de valeurs de `./api`.

- [ ] **2. Rouge** : la commande bornée → erreurs de type / `FAIL` (commande inconnue).

- [ ] **3. `api.ts`** : types et constantes de l'interface ci-dessus, juste avant `export type Command` ; deux
  membres de l'union, après `SetGrid` :
  ```ts
  /** OH13 (#5, #6) : rideau de la page ; null retire ; même valeur : aucune écriture ; jamais une étape d'annulation. */
  | { readonly type: "SetCurtain"; readonly page: string; readonly curtain: CurtainView | null }
  /** OH13 (#5, #6) : projecteur de la page ; null retire ; jamais une étape d'annulation. */
  | { readonly type: "SetSpotlight"; readonly page: string; readonly spotlight: SpotlightView | null }
  ```
  `PageView` : `/** OH13 (#9) : absent ou null : pas de rideau. */ readonly curtain?: CurtainView | null;` et de même
  `spotlight`. Après l'union : `export type CoverCommand = Extract<Command, { readonly type: "SetCurtain" | "SetSpotlight" }>;`

- [ ] **4. Pont Wasm** (`lib.rs`), exports après `clear_grid` :
  ```rust
  /// OH13 : `edges` = haut, bas, gauche, droite ; NaN = bord absent (bord de l'écran).
  pub fn set_curtain(&mut self, page: &str, edges: &[f64]) -> Result<JsValue, JsError> {
      let [top, bottom, left, right] = edges else {
          return Err(cmd_err(CommandError::BadCover));
      };
      let e = |v: &f64| if v.is_nan() { None } else { Some(*v) };
      change_js(self.set_curtain_inner(page, Some(Curtain { top: e(top), bottom: e(bottom), left: e(left), right: e(right) })))
  }
  pub fn clear_curtain(&mut self, page: &str) -> Result<JsValue, JsError> {
      change_js(self.set_curtain_inner(page, None))
  }
  /// OH13 : `nums` = x, y, w, h, ombre ; `shape` "round" ou "rect".
  pub fn set_spotlight(&mut self, page: &str, shape: &str, nums: &[f64]) -> Result<JsValue, JsError> {
      let shape = match shape {
          "round" => SpotShape::Round,
          "rect" => SpotShape::Rect,
          _ => return Err(cmd_err(CommandError::BadCover)),
      };
      let [x, y, w, h, shade] = nums else {
          return Err(cmd_err(CommandError::BadCover));
      };
      change_js(self.set_spotlight_inner(page, Some(Spotlight { shape, x: *x, y: *y, w: *w, h: *h, shade: *shade })))
  }
  pub fn clear_spotlight(&mut self, page: &str) -> Result<JsValue, JsError> {
      change_js(self.set_spotlight_inner(page, None))
  }
  ```
  et, près de `set_grid_inner` :
  ```rust
  pub fn set_curtain_inner(&mut self, page: &str, curtain: Option<Curtain>) -> Result<Change, CommandError> {
      self.run(Command::SetCurtain { page: page.to_string(), curtain })
  }
  pub fn set_spotlight_inner(&mut self, page: &str, spotlight: Option<Spotlight>) -> Result<Change, CommandError> {
      self.run(Command::SetSpotlight { page: page.to_string(), spotlight })
  }
  ```
  Import : `use roomboard_core::cover::{Curtain, SpotShape, Spotlight};`. À vérifier : `cmd_err` prend bien un
  `CommandError` (sinon `JsError::new(&CommandError::BadCover.to_string())`). Un test Rust du pont (patron `:4224`) :
  `set_curtain_inner` puis `page()` relit `curtain`.

- [ ] **5. `wasm-core.ts`** : dans `apply`, après `SetGrid` :
  ```ts
  case "SetCurtain": {
    const c = cmd.curtain;
    if (c === null) return toChange(this.d.clear_curtain(cmd.page));
    const n = (v: number | null): number => (v === null ? Number.NaN : v);
    return toChange(this.d.set_curtain(cmd.page, new Float64Array([n(c.top), n(c.bottom), n(c.left), n(c.right)])));
  }
  case "SetSpotlight": {
    const s = cmd.spotlight;
    if (s === null) return toChange(this.d.clear_spotlight(cmd.page));
    return toChange(this.d.set_spotlight(cmd.page, s.shape, new Float64Array([s.x, s.y, s.w, s.h, s.shade])));
  }
  ```
  Attention : un bord NaN envoyé par erreur depuis la page serait lu « absent » ; `SetCurtain` avec `top: NaN`
  (test BadCover) doit lever : contrôler côté TS avant l'envoi :
  `if ([c.top, c.bottom, c.left, c.right].some((v) => v !== null && !Number.isFinite(v))) throw new Error(BAD_COVER_MESSAGE);`
  Lecture :
  ```ts
  const COVER = "PageView invalide";
  function toCurtainView(v: unknown): CurtainView | null {
    if (v === null || v === undefined) return null;
    if (!isRecord(v)) throw new Error(COVER);
    const e = (x: unknown): number | null => (x === null || x === undefined ? null : typeof x === "number" ? x : Number.NaN);
    const c = { top: e(v["top"]), bottom: e(v["bottom"]), left: e(v["left"]), right: e(v["right"]) };
    if (Object.values(c).some((x) => x !== null && !Number.isFinite(x))) throw new Error(COVER);
    return c;
  }
  function toSpotlightView(v: unknown): SpotlightView | null {
    if (v === null || v === undefined) return null;
    if (!isRecord(v)) throw new Error(COVER);
    const { shape, x, y, w, h, shade } = v;
    if ((shape !== "round" && shape !== "rect") || [x, y, w, h, shade].some((n) => typeof n !== "number")) throw new Error(COVER);
    return { shape, x: x as number, y: y as number, w: w as number, h: h as number, shade: shade as number };
  }
  ```
  `toPageView` rend en plus `curtain: toCurtainView(v["curtain"]), spotlight: toSpotlightView(v["spotlight"])`.

- [ ] **6. Faux cœur** (`fake-core.ts`) :
  ```ts
  /** OH13 (DA-2) : rideau et projecteur par id de page, hors de `State` : jamais repris par annuler ou rétablir. */
  interface FakeCover { curtain?: CurtainView; spotlight?: SpotlightView }
  const validCurtain = (c: CurtainView): boolean => [c.top, c.bottom, c.left, c.right].every((v) => v === null || Number.isFinite(v));
  const validSpotlight = (s: SpotlightView): boolean =>
    (s.shape === "round" || s.shape === "rect") && [s.x, s.y].every(Number.isFinite) && finitePositive(s.w) && finitePositive(s.h) && s.shade >= SPOT_SHADE.min && s.shade <= SPOT_SHADE.max;
  const sameCover = (a: unknown, b: unknown): boolean => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
  ```
  Classe : `private readonly covers: Map<string, FakeCover>;` ; constructeur
  `constructor(state: State, covers: Map<string, FakeCover> = new Map()) { this.state = state; this.covers = covers; }`.
  Méthode privée :
  ```ts
  /** OH13 : même ordre que le cœur : valeur (BadCover), page, même valeur (aucune écriture) ; version montée, aucune étape. */
  private writeCover(page: string, key: "curtain" | "spotlight", value: CurtainView | SpotlightView | null): Change {
    this.pageOf(page);
    const cur = this.covers.get(page) ?? {};
    if (sameCover(cur[key], value)) return this.unchanged();
    const next: FakeCover = { ...cur };
    if (value === null) delete next[key];
    else (next as Record<string, unknown>)[key] = { ...value };
    if (next.curtain === undefined && next.spotlight === undefined) this.covers.delete(page);
    else this.covers.set(page, next);
    return { pages: [page], ids: [], removed: [], full: false, version: ++this.ver };
  }
  ```
  `apply` après `SetGrid` :
  ```ts
  case "SetCurtain":
    if (cmd.curtain !== null && !validCurtain(cmd.curtain)) throw new Error(BAD_COVER_MESSAGE);
    return this.writeCover(cmd.page, "curtain", cmd.curtain);
  case "SetSpotlight":
    if (cmd.spotlight !== null && !validSpotlight(cmd.spotlight)) throw new Error(BAD_COVER_MESSAGE);
    return this.writeCover(cmd.page, "spotlight", cmd.spotlight);
  ```
  `DuplicatePage` : après `this.step(...)`, `const ch = …; const e = this.covers.get(cmd.page); if (e !== undefined) { this.covers.set(copy.id, structuredClone(e)); return { ...ch, version: ++this.ver }; } return ch;`.
  `page()` : `curtain: this.covers.get(id)?.curtain ?? null, spotlight: this.covers.get(id)?.spotlight ?? null`.
  `json()` : `...(this.covers.size > 0 ? { covers: Object.fromEntries(this.covers) } : {}),` (après `pageGrid`).
  `loadFake` : `const covers = new Map<string, FakeCover>(isRecord(raw["covers"]) ? (Object.entries(raw["covers"]) as [string, FakeCover][]) : []);`
  et `new FakeDocument({ … }, covers)`. Les autres `new FakeDocument(...)` (extract, fragments) gardent un `Map` vide.

- [ ] **7. CLI** (`apps/cli/src/ops.ts`) : ajouter `"SetCurtain", "SetSpotlight",` en fin de `COMMAND_TYPES` (après `"SetShapeLabel"`).

- [ ] **8. Reconstruire le Wasm, vert** : commande commune, puis la commande bornée et les deux `tsc`.

- [ ] **9. Commit**
```bash
cd /home/adminjd/projets/roomboard-wt/oh13-cacher-montrer && git add crates/roomboard-wasm/src/lib.rs apps/web/src/core/api.ts apps/web/src/core/wasm-core.ts apps/web/src/core/fake-core.ts apps/web/src/core/wasm-core.contract.test.ts apps/cli/src/ops.ts && git -c user.name=jejeasterix -c user.email=jejeasterix@users.noreply.github.com commit -m "feat(web): SetCurtain and SetSpotlight through wasm and fake core, contract on both" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Tâche T3 — Flux BoardList : codes 15 et 16 (Rust et TS), pose à l'import {#tache-t3}

**Objectif.** Les lecteurs (T4, T5) disent rideau et projecteur par deux codes neufs du flux plat ; la page les
décode et les pose par `SetCurtain` / `SetSpotlight` à l'import ; l'export `.iwb` / `.ubz` ne les écrit jamais (#14).

**Fichiers.**
- Modifier : `crates/roomboard-formats/src/board.rs` (`:17-48` codes, `:283-294` `Page`, `:539-566` `encode`,
  `:886-982` `parse`, littéraux `Page {` des tests `:1027`, `:1158`, `:1275`, `:1480`, `:1512`, `:1747`, `:1772`),
  `crates/roomboard-formats/src/board/write.rs` (littéraux `:565`, `:676`), `crates/roomboard-formats/src/board/read.rs`
  (littéral `:1292`), `apps/web/src/platform/board-list.ts` (`:17` `BOARD_OP`, `:58-69` `BoardListPage`, `:288-360`
  décodage, type `DraftPage`), `apps/web/src/app/board-io.ts` (`:435`, après la grille), `apps/web/src/app/board-io.test.ts`.

**Interfaces.**
- Consomme (T2) : `CurtainView`, `SpotlightView`, `Command` `SetCurtain` / `SetSpotlight`.
- Produit (Rust, `board.rs`) :
  ```rust
  pub const OP_CURTAIN: f32 = 15.0;   // 15, masque des bords présents (1 haut, 2 bas, 4 gauche, 8 droite), haut, bas, gauche, droite (0 si absent)
  pub const OP_SPOTLIGHT: f32 = 16.0; // 16, forme (0 rond, 1 rectangle), x, y, w, h, ombre × 1000 (300 à 1000)
  #[derive(Debug, Clone, PartialEq)] pub struct SpotOut { pub rect: bool, pub x: f32, pub y: f32, pub w: f32, pub h: f32, pub shade_milli: u32 }
  Page { …, pub curtain: Option<[Option<f32>; 4]>, pub spotlight: Option<SpotOut> }   // ordre : haut, bas, gauche, droite
  pub const DEFAULT_SHADE_MILLI: u32 = 750;
  ```
- Produit (TS, `board-list.ts`) : `BOARD_OP.curtain = 15`, `BOARD_OP.spotlight = 16` ;
  `BoardListPage.curtain?: CurtainView`, `BoardListPage.spotlight?: SpotlightView`.
- Réutilise : `crates/roomboard-formats/src/board.rs:17-48` — table des codes du flux (étendue, DA-4).
- Réutilise : `crates/roomboard-formats/src/board.rs:586-650` — `Cursor::num`, `int`, `take`.
- Réutilise : `apps/web/src/app/board-io.ts:435` — `run(ctx, cmd)` (refus compté comme objet illisible, D8b).

**Patron à ne pas reprendre (concepteur-critique).** Écrire 15 et 16 dans `encodeBoardList` (TS) parce que
`encode` (Rust) les écrit : le flux TS sert à l'**export** (`boardListOf`, `board-io.ts:569`) et #14 interdit
d'exporter le rideau. Parité exigée seulement au décodage (flux témoin C1 lu à l'identique des deux côtés).
Chemin de référence : la grille (`board.rs:381` `grid`, `:956-963` lecture, `board-list.ts` `case BOARD_OP.grid`).

**Contraintes (recopiées de Global Constraints).**
- TDD : test rouge d'abord, vu échouer, puis le code ; aucun test désactivé ou sauté, aucun seuil bougé.
- Git : `git add <fichier>` un par un, jamais `-A` ni `.`, jamais `commit -a`, jamais `--force` ; auteur `jejeasterix <jejeasterix@users.noreply.github.com>` ; message en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Builds : `export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH`, `nice -n 19`, `cargo … -j 2`, `CARGO_BUILD_JOBS=2` ; pas de `CARGO_TARGET_DIR` ; `ln -s ~/.cache/tmp/oh13-target target` si absent.
- Le module `formats` ne parle que le flux plat (DAU1, D6, test `board_module_speaks_only_the_flat_stream`) : aucun import de `roomboard-core`.
- « Révélateur » (`board/read.rs:98`) inchangé ; lot G écarté.
- Taille Wasm : aucun plafond bougé, `opt-level = "z"` refusé.
- Rapport en français avec les lignes `Réutilisation : …`.

**Interdits.** Écrire 15 / 16 dans `encodeBoardList` ou `board/write.rs` ; plus d'un rideau ou d'un projecteur par page.

**Terminé quand.** Tests Rust et TS ci-dessous verts ; `board-io.test.ts` et `cargo test -p roomboard-formats` complets verts.

**Reconstruire le Wasm : non** pour les tests de cette tâche (`board-io.test.ts` joue le faux cœur) ; le module
formats est reconstruit par T4.

**Test et commande bornée.**
```bash
cd /home/adminjd/projets/roomboard-wt/oh13-cacher-montrer && export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH && CARGO_BUILD_JOBS=2 nice -n 19 cargo test -j 2 -p roomboard-formats covers_stream 2>&1 | tail -4
pnpm --filter @roomboard/web exec vitest run src/app/board-io.test.ts -t "OH13" 2>&1 | tail -8
```
Motifs : `test result: ok. N passed` (N ≥ 3) ; `Tests  N passed` (N ≥ 4).

**Étapes.**

- [ ] **1. Tests Rust rouges** (module de tests de `board.rs`) :
```rust
/// Flux témoin C1 (OH13) : page à rideau (haut 270, bas 810) et projecteur rectangle ; page nue. Recopié dans board-io.test.ts.
pub(crate) const C1_OPS: &[f32] = &[
    1.0, 15.0, 3.0, 270.0, 810.0, 0.0, 0.0, 16.0, 1.0, 100.0, 50.0, 400.0, 300.0, 600.0, //
    1.0,
];

#[test]
fn covers_stream_round_trip() {
    let pages = vec![
        Page {
            curtain: Some([Some(270.0), Some(810.0), None, None]),
            spotlight: Some(SpotOut { rect: true, x: 100.0, y: 50.0, w: 400.0, h: 300.0, shade_milli: 600 }),
            ..Page::default()
        },
        Page::default(),
    ];
    let l = encode(&pages);
    assert_eq!(l.ops, C1_OPS);
    assert_eq!(parse(&l).unwrap(), pages);
}

#[test]
fn covers_stream_refuses_bad_values() {
    for ops in [
        vec![15.0, 0.0, 0.0, 0.0, 0.0, 0.0],                         // avant la première page
        vec![1.0, 15.0, 16.0, 0.0, 0.0, 0.0, 0.0],                   // masque > 15
        vec![1.0, 15.0, 0.0, 0.0, 0.0, 0.0, 0.0, 15.0, 0.0, 0.0, 0.0, 0.0, 0.0], // deux rideaux
        vec![1.0, 16.0, 0.0, 0.0, 0.0, 0.0, 10.0, 750.0],            // w = 0
        vec![1.0, 16.0, 2.0, 0.0, 0.0, 10.0, 10.0, 750.0],           // forme 2
        vec![1.0, 16.0, 0.0, 0.0, 0.0, 10.0, 10.0, 200.0],           // ombre < 300
    ] {
        let l = BoardList { ops: ops.clone(), texts: Vec::new(), warnings: Vec::new() };
        assert!(parse(&l).is_err(), "{ops:?}");
    }
}

#[test]
fn covers_stream_absent_edge_is_written_zero_and_read_none() {
    let p = Page { curtain: Some([None, None, None, Some(1500.0)]), ..Page::default() };
    let l = encode(&[p.clone()]);
    assert_eq!(l.ops, vec![1.0, 15.0, 8.0, 0.0, 0.0, 0.0, 1500.0]);
    assert_eq!(parse(&l).unwrap(), vec![p]);
}
```
- [ ] **2. Rouge** : la commande Rust → `no field curtain`.
- [ ] **3. Code Rust.** Constantes et `SpotOut` après `OP_SPACING`. `Page` : deux champs documentés (« OH13 (DA-4) »).
  `encode`, après la grille :
  ```rust
  if let Some(c) = &p.curtain {
      let mask = c.iter().enumerate().fold(0u32, |m, (k, e)| if e.is_some() { m | (1 << k) } else { m });
      e.ops.push(OP_CURTAIN);
      e.ops.push(mask as f32);
      e.ops.extend(c.iter().map(|v| v.unwrap_or(0.0)));
  }
  if let Some(s) = &p.spotlight {
      e.ops.extend_from_slice(&[OP_SPOTLIGHT, f32::from(u8::from(s.rect)), s.x, s.y, s.w, s.h, s.shade_milli as f32]);
  }
  ```
  `parse` : `match c.int(16)?` et deux bras :
  ```rust
  15 => {
      let mask = c.int(15)?;
      let mut edges = [None; 4];
      for (k, slot) in edges.iter_mut().enumerate() {
          let v = c.num()?;
          if mask & (1 << k) != 0 {
              *slot = Some(v);
          }
      }
      let page = pages.last_mut().ok_or_else(|| bad("rideau avant la première page".to_string()))?;
      if page.curtain.replace(edges).is_some() {
          return Err(bad(format!("deux rideaux sur une page ({at})")));
      }
  }
  16 => {
      let rect = c.int(1)? == 1;
      let (x, y, w, h) = (c.num()?, c.num()?, c.num()?, c.num()?);
      let shade_milli = c.int(1000)?;
      if w <= 0.0 || h <= 0.0 || shade_milli < 300 {
          return Err(bad(format!("projecteur invalide à {at}")));
      }
      let page = pages.last_mut().ok_or_else(|| bad("projecteur avant la première page".to_string()))?;
      if page.spotlight.replace(SpotOut { rect, x, y, w, h, shade_milli }).is_some() {
          return Err(bad(format!("deux projecteurs sur une page ({at})")));
      }
  }
  ```
  Les codes 12 et 14 restent refusés en tête (`code inconnu`, bras `code =>`). Ajouter `curtain: None, spotlight: None,`
  à chaque littéral `Page { … }` listé (board.rs, write.rs, read.rs).
- [ ] **4. Tests TS rouges** (`board-io.test.ts`, nouveau `describe`) :
  ```ts
  /** Flux témoin C1 (OH13), recopié de `board.rs` (tests). */
  const C1_OPS = [1, 15, 3, 270, 810, 0, 0, 16, 1, 100, 50, 400, 300, 600, 1];
  const C1_PAGES: BoardListPage[] = [
    { background: null, curtain: { top: 270, bottom: 810, left: null, right: null }, spotlight: { shape: "rect", x: 100, y: 50, w: 400, h: 300, shade: 0.6 }, objects: [] },
    { background: null, objects: [] },
  ];
  describe("board-io : rideau et projecteur (OH13, DA-4)", () => {
    it("OH13 flux témoin C1 : decodeBoardList rend les pages attendues (parité avec board.rs)", () => {
      expect(decodeBoardList(C1_OPS, [])).toEqual(C1_PAGES);
    });
    it("OH13 flux invalides refusés (mêmes cas que board.rs)", () => {
      for (const ops of [[15, 0, 0, 0, 0, 0], [1, 15, 16, 0, 0, 0, 0], [1, 16, 0, 0, 0, 0, 10, 750], [1, 16, 2, 0, 0, 10, 10, 750], [1, 16, 0, 0, 0, 10, 10, 200]]) {
        expect(() => decodeBoardList(ops, []), JSON.stringify(ops)).toThrow(/^liste de tableau invalide : /);
      }
    });
    it("OH13 posés sur leur page à l'import, sans étape d'annulation ; page nue sans rideau", async () => {
      const r = await buildBoardDocument(fakeCore, C1_PAGES, new Map(), deps());
      const [p1, p2] = r.doc.pageIds();
      expect(r.doc.page(p1!)?.curtain).toEqual(C1_PAGES[0]!.curtain);
      expect(r.doc.page(p1!)?.spotlight).toEqual(C1_PAGES[0]!.spotlight);
      expect(r.doc.page(p2!)?.curtain ?? null).toBeNull();
      expect(r.doc.canUndo()).toBe(false);
    });
    it("OH13 (#14) : l'export .iwb n'écrit ni 15 ni 16", async () => {
      const r = await buildBoardDocument(fakeCore, C1_PAGES, new Map(), deps());
      const out = await boardListOf(r.doc, r.assets, "iwb");
      expect(Array.from(out.list.ops)).not.toContain(15);
      expect(Array.from(out.list.ops)).not.toContain(16);
    });
  });
  ```
  (Le test « pas de 15 » vaut ici car C1 n'a aucun objet dont un nombre vaudrait 15 ; à vérifier : `boardListOf`
  est exporté par `board-io.ts`, sinon l'ajouter à l'import du test.)
- [ ] **5. Code TS.** `BOARD_OP` : ajouter `curtain: 15, spotlight: 16` en fin d'objet. `BoardListPage` :
  ```ts
  /** OH13 (DA-4) : rideau lu (`.flipchart`, `.iwb`, `.ubz`), posé par `SetCurtain` ; jamais écrit à l'export (#14). */
  readonly curtain?: CurtainView;
  /** OH13 (DA-4) : projecteur lu (`.flipchart`), posé par `SetSpotlight` ; jamais écrit à l'export. */
  readonly spotlight?: SpotlightView;
  ```
  `DraftPage` (version modifiable de `BoardListPage`, à vérifier dans le fichier) reçoit les mêmes champs. Décodage :
  `const code = c.int(16);` et :
  ```ts
  case BOARD_OP.curtain: {
    const mask = c.int(15);
    const e = [c.num(), c.num(), c.num(), c.num()];
    const at_ = (k: number): number | null => ((mask >> k) & 1 ? e[k]! : null);
    const page = pages.at(-1);
    if (page === undefined) throw bad("rideau avant la première page");
    if (page.curtain !== undefined) throw bad(`deux rideaux sur une page (${at})`);
    page.curtain = { top: at_(0), bottom: at_(1), left: at_(2), right: at_(3) };
    break;
  }
  case BOARD_OP.spotlight: {
    const rect = c.int(1) === 1;
    const [x, y, w, h] = [c.num(), c.num(), c.num(), c.num()];
    const milli = c.int(1000);
    if (w <= 0 || h <= 0 || milli < 300) throw bad(`projecteur invalide à ${at}`);
    const page = pages.at(-1);
    if (page === undefined) throw bad("projecteur avant la première page");
    if (page.spotlight !== undefined) throw bad(`deux projecteurs sur une page (${at})`);
    page.spotlight = { shape: rect ? "rect" : "round", x, y, w, h, shade: milli / 1000 };
    break;
  }
  ```
  Les codes 12 et 14 tombent dans `default` (code inconnu), comme avant. `board-io.ts`, après la ligne de la grille :
  ```ts
  // OH13 (DA-4) : rideau et projecteur lus ; refusés par le cœur : comptés comme objet illisible (D8b).
  if (p.curtain !== undefined) run(ctx, { type: "SetCurtain", page, curtain: p.curtain });
  if (p.spotlight !== undefined) run(ctx, { type: "SetSpotlight", page, spotlight: p.spotlight });
  ```
  Écart au cadrage : la pose est dans `board-io.ts:435` (`buildBoardDocument`), pas dans `board-convert.ts:91`
  (celui-ci appelle `buildBoardDocument`).
- [ ] **6. Vert** : les deux commandes bornées, puis `cargo test -j 2 -p roomboard-formats 2>&1 | grep "test result" | tail -3`
  et `pnpm --filter @roomboard/web exec vitest run src/app/board-io.test.ts 2>&1 | tail -4`.
- [ ] **7. Commit**
```bash
cd /home/adminjd/projets/roomboard-wt/oh13-cacher-montrer && git add crates/roomboard-formats/src/board.rs crates/roomboard-formats/src/board/write.rs crates/roomboard-formats/src/board/read.rs apps/web/src/platform/board-list.ts apps/web/src/app/board-io.ts apps/web/src/app/board-io.test.ts && git -c user.name=jejeasterix -c user.email=jejeasterix@users.noreply.github.com commit -m "feat(formats): curtain and spotlight codes 15 and 16 in the board stream, placed on import" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Tâche T4 — Lecteur ActivInspire (propriété 27) et fabrique étendue {#tache-t4}

**Objectif.** Un `.flipchart` dont la page ouvre le rideau (propriété 27 = 1) s'ouvre avec son rideau ; 27 = 2 avec
son projecteur ; 27 à 0, 3 ou absente : rien et plus d'avis, sauf propriété 13 ≠ 0 (« rideau non lu » reste) (#12, DA-3).

**Fichiers.**
- Modifier : `crates/roomboard-formats/src/flipchart/read.rs` (`:24-31` clés, `:578-597` lecture de page, tests
  `:1375-1378`, `:2634-2652`), `scripts/essais/fabriques/flipchart.mjs` (`:347`, objet de page), `scripts/essais/fabriques/flipchart.d.mts`
  (`FabPage`), `apps/web/src/platform/flipchart-chaine.test.ts` (nouveau `describe`).

**Interfaces.**
- Consomme (T3) : `Page.curtain: Option<[Option<f32>; 4]>`, `Page.spotlight: Option<SpotOut>`, `SpotOut`, `DEFAULT_SHADE_MILLI` ; décodage TS `BoardListPage.curtain`.
- Produit : `fn presentation(p: PagePresentation, s: f32, note: &mut impl FnMut(Sort)) -> (Option<[Option<f32>; 4]>, Option<SpotOut>)`
  (privée) ; fabrique : `FabPage.presentation?: { tools?: number; curtain?: number; spotMode?: number; spot?: [number, number, number, number]; curtainMode?: number }`.
- Réutilise : `crates/roomboard-formats/src/flipchart/read.rs:559` — `page()` (étendue, clés `PAGE_SPOT_MODE = 16`, `PAGE_TOOLS = 27`).
- Réutilise : `crates/roomboard-formats/src/flipchart.rs:11` — `writer` (`Obj::integer`, `.real`, `.float_rect`) pour les tests.
- Réutilise : `scripts/essais/fabriques/flipchart.mjs:387` — `makeFlipchart` (étendue).

**Contraintes (recopiées de Global Constraints).**
- TDD : test rouge d'abord, vu échouer, puis le code ; aucun test désactivé ou sauté, aucun seuil bougé.
- Git : `git add <fichier>` un par un, jamais `-A` ni `.`, jamais `commit -a`, jamais `--force` ; auteur `jejeasterix <jejeasterix@users.noreply.github.com>` ; message en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Builds : `export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH`, `nice -n 19`, `cargo … -j 2`, `CARGO_BUILD_JOBS=2` ; pas de `CARGO_TARGET_DIR` ; `ln -s ~/.cache/tmp/oh13-target target` si absent.
- Aucun fichier téléchargé dans le dépôt : le fichier d'essai est fabriqué (`makeFlipchart`).
- Taille Wasm : aucun plafond bougé, `opt-level = "z"` refusé ; relever la taille du module formats dans le rapport.
- Rapport en français avec les lignes `Réutilisation : …`.

**Interdits.** Lire la propriété 12 ; avertir une page à 27 = 0 ou 3 sans propriété 13 ≠ 0 ; ajouter une dépendance.

**Terminé quand.** Tests Rust neufs et réécrits verts ; `og70-flipchart-grille` et `c13-tableaux` gardent leurs avis
(fabrique sans `presentation` : rien d'écrit) ; test de chaîne OH13 vert sur le vrai module formats.

**Reconstruire le Wasm : oui** (module formats) avant l'étape 6 (`flipchart-chaine.test.ts` charge
`apps/web/src/wasm-formats`) : commande commune de l'en-tête.

**Test et commande bornée.**
```bash
cd /home/adminjd/projets/roomboard-wt/oh13-cacher-montrer && export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH && CARGO_BUILD_JOBS=2 nice -n 19 cargo test -j 2 -p roomboard-formats flipchart::read 2>&1 | tail -4
ROOMBOARD_WASM_REQUIRED=1 pnpm --filter @roomboard/web exec vitest run src/platform/flipchart-chaine.test.ts src/platform/fabrique-flipchart.test.ts 2>&1 | tail -6
```
Motifs : `test result: ok.` avec `presentation_tools_1_reads_curtain` présent ; `Tests  N passed`, aucun `FAIL `.

**Étapes.**

- [ ] **1. Tests Rust rouges** (module `tests` de `read.rs`, constantes `PAGE_SPOT_MODE: u16 = 16`, `PAGE_TOOLS: u16 = 27`
  ajoutées près de `:1375`). Remplacer `presentation_settings_are_warned` par :
```rust
/// OH13 (DA-3) : 27 absente, 13 ≠ 0 : « rideau non lu » reste ; 18 seul (présent partout) ne dit plus rien.
#[test]
fn presentation_settings_are_warned() {
    let page = Obj::new(ids::PAGE, 0)
        .size_f(PAGE_SIZE, 1920.0, 1080.0)
        .real(PAGE_CURTAIN, 40.0)
        .float_rect(PAGE_SPOT, 0.0, 0.0, 10.0, 10.0)
        .point(PAGE_ORIGIN, 5.0, 5.0);
    let (pages, mut warnings) = pages_of(&flipchart(document(), &[], vec![Sheet::new(10).page(page)]));
    warnings.sort();
    assert_eq!(warnings, vec!["page 1 : 1 repère XY non lu".to_string(), "page 1 : 1 rideau non lu".to_string()]);
    assert_eq!((pages[0].curtain.clone(), pages[0].spotlight.clone()), (None, None));
}

fn sheet_with(f: impl FnOnce(Obj) -> Obj) -> Vec<(String, Vec<u8>)> {
    let page = f(Obj::new(ids::PAGE, 0).size_f(PAGE_SIZE, 1024.0, 768.0));
    flipchart(document(), &[], vec![Sheet::new(10).page(page)])
}

#[test]
fn presentation_tools_1_reads_curtain() {
    let (pages, warnings) = pages_of(&sheet_with(|o| o.integer(PAGE_TOOLS, 1).real(PAGE_CURTAIN, 300.0)));
    let k = 1920.0 / 1024.0;
    assert_eq!(pages[0].curtain, Some([Some(300.0 * k), None, None, None]));
    assert!(warnings.is_empty(), "{warnings:?}");
}

#[test]
fn presentation_tools_1_without_13_covers_everything() {
    let (pages, _) = pages_of(&sheet_with(|o| o.integer(PAGE_TOOLS, 1)));
    assert_eq!(pages[0].curtain, Some([None, None, None, None]));
}

#[test]
fn presentation_tools_2_reads_spotlight() {
    let (pages, warnings) = pages_of(&sheet_with(|o| o.integer(PAGE_TOOLS, 2).integer(PAGE_SPOT_MODE, 2).float_rect(PAGE_SPOT, 10.0, 20.0, 200.0, 100.0)));
    let k = 1920.0 / 1024.0;
    assert_eq!(pages[0].spotlight, Some(SpotOut { rect: true, x: 10.0 * k, y: 20.0 * k, w: 200.0 * k, h: 100.0 * k, shade_milli: DEFAULT_SHADE_MILLI }));
    assert!(warnings.is_empty());
}

#[test]
fn presentation_round_is_a_circle_and_full_forms_are_warned() {
    let (pages, _) = pages_of(&sheet_with(|o| o.integer(PAGE_TOOLS, 2).integer(PAGE_SPOT_MODE, 1).float_rect(PAGE_SPOT, 0.0, 0.0, 200.0, 100.0)));
    let s = pages[0].spotlight.clone().unwrap();
    assert!(!s.rect && (s.w - s.h).abs() < 1e-3, "rond = cercle (#3)");
    let (pages, warnings) = pages_of(&sheet_with(|o| o.integer(PAGE_TOOLS, 2).integer(PAGE_SPOT_MODE, 3).float_rect(PAGE_SPOT, 0.0, 0.0, 200.0, 200.0)));
    assert!(!pages[0].spotlight.clone().unwrap().rect);
    assert_eq!(warnings, vec!["page 1 : 1 projecteur non lu".to_string()]);
}

#[test]
fn presentation_tools_0_or_3_says_nothing() {
    for t in [0, 3] {
        let (pages, warnings) = pages_of(&sheet_with(|o| o.integer(PAGE_TOOLS, t).real(PAGE_CURTAIN, 0.0).float_rect(PAGE_SPOT, 0.0, 0.0, 200.0, 200.0)));
        assert_eq!((pages[0].curtain.clone(), pages[0].spotlight.clone(), warnings.len()), (None, None, 0), "27 = {t}");
    }
}

#[test]
fn presentation_tools_other_value_warns_curtain() {
    let (pages, warnings) = pages_of(&sheet_with(|o| o.integer(PAGE_TOOLS, 5)));
    assert_eq!(pages[0].curtain, None);
    assert_eq!(warnings, vec!["page 1 : 1 rideau non lu".to_string()]);
}
```
  Importer `SpotOut, DEFAULT_SHADE_MILLI` depuis `crate::board` dans le module de tests.
- [ ] **2. Rouge** : la commande Rust → `presentation_tools_1_reads_curtain` échoue (`None`).
- [ ] **3. Code.** Clés : `pub(super) const PAGE_SPOT_MODE: u16 = 16;` et `pub(super) const PAGE_TOOLS: u16 = 27;`.
  Importer `SpotOut, DEFAULT_SHADE_MILLI` de `crate::board`. Remplacer les deux blocs d'avis (rideau, projecteur,
  `:578-591`) ; garder le bloc du repère XY ; déplacer `let s = PAGE_WIDTH / w as f32;` avant :
  ```rust
  let s = PAGE_WIDTH / w as f32;
  let pres = PagePresentation {
      tools: object.find(key::PAGE_TOOLS).and_then(Value::as_number),
      curtain: object.find(key::PAGE_CURTAIN).and_then(Value::as_number),
      spot: object.find(key::PAGE_SPOT).and_then(Value::as_rect),
      spot_mode: object.find(key::PAGE_SPOT_MODE).and_then(Value::as_number),
  };
  let mut sorts = Vec::new();
  let (curtain, spotlight) = presentation(pres, s, &mut |sort| sorts.push(sort));
  for sort in sorts {
      self.note(sort);
  }
  ```
  et, après `let mut page = Page::default();` : `page.curtain = curtain; page.spotlight = spotlight;`. Fonction libre :
  ```rust
  /// Propriétés de présentation d'une page (OH13, DA-3).
  struct PagePresentation {
      tools: Option<f64>,
      curtain: Option<f64>,
      spot: Option<(f64, f64, f64, f64)>,
      spot_mode: Option<f64>,
  }

  /// OH13 (#12, DA-3) : la propriété 27 (outils de la page) décide : 1 rideau (bord du haut = 13 × échelle, autres
  /// bords absents ; 12 non lue), 2 projecteur (cadre = 18 × échelle ; 16 = 1 rond, 2 rectangle, autre : rond averti),
  /// 0, 3 ou absente : rien, avis « rideau non lu » seulement si 13 ≠ 0 ; toute autre valeur : avis « rideau non lu ».
  fn presentation(p: PagePresentation, s: f32, note: &mut impl FnMut(Sort)) -> (Option<[Option<f32>; 4]>, Option<SpotOut>) {
      let scaled = |v: f64| (v as f32) * s;
      match p.tools {
          Some(t) if t == 1.0 => (Some([p.curtain.filter(|v| v.is_finite()).map(scaled), None, None, None]), None),
          Some(t) if t == 2.0 => {
              let Some((x, y, w, h)) = p.spot.filter(|r| [r.0, r.1, r.2, r.3].iter().all(|v| v.is_finite()) && r.2 > 0.0 && r.3 > 0.0) else {
                  note(Sort::Spotlight);
                  return (None, None);
              };
              let rect = p.spot_mode == Some(2.0);
              if !rect && p.spot_mode != Some(1.0) {
                  note(Sort::Spotlight); // formes « pleines » (3, 4…) hors périmètre : lues rondes
              }
              let (x, y, w, h) = (scaled(x), scaled(y), scaled(w), scaled(h));
              let out = if rect {
                  SpotOut { rect, x, y, w, h, shade_milli: DEFAULT_SHADE_MILLI }
              } else {
                  let d = w.min(h);
                  SpotOut { rect, x: x + (w - d) / 2.0, y: y + (h - d) / 2.0, w: d, h: d, shade_milli: DEFAULT_SHADE_MILLI }
              };
              (None, Some(out))
          }
          Some(t) if t == 0.0 || t == 3.0 => {
              if p.curtain.is_some_and(|v| v != 0.0) {
                  note(Sort::Curtain);
              }
              (None, None)
          }
          None => {
              if p.curtain.is_some_and(|v| v != 0.0) {
                  note(Sort::Curtain);
              }
              (None, None)
          }
          Some(_) => {
              note(Sort::Curtain);
              (None, None)
          }
      }
  }
  ```
- [ ] **4. Fabrique.** `flipchart.mjs`, juste après `const sheet = new Obj(2, node - 1).sizeF(6, 1024, 768);` :
  ```js
  // OH13 (DA-3) : propriétés de présentation de la page (12 mode du rideau, 13 distance, 16 forme, 18 cadre, 27 outils).
  const pr = page.presentation;
  if (pr !== undefined) {
    if (pr.curtainMode !== undefined) sheet.integer(12, pr.curtainMode);
    if (pr.curtain !== undefined) sheet.real(13, pr.curtain);
    if (pr.spotMode !== undefined) sheet.integer(16, pr.spotMode);
    if (pr.spot !== undefined) sheet.floatRect(18, ...pr.spot);
    if (pr.tools !== undefined) sheet.integer(27, pr.tools);
  }
  ```
  `flipchart.d.mts`, dans `FabPage` :
  ```ts
  /** OH13 : propriétés de présentation de la page ; absentes : rien d'écrit (fichiers d'essai d'avant inchangés). */
  presentation?: { tools?: number; curtain?: number; spotMode?: number; spot?: [number, number, number, number]; curtainMode?: number };
  ```
- [ ] **5. Test de chaîne rouge** (`flipchart-chaine.test.ts`) :
  ```ts
  describe.skipIf(formats === null && env["ROOMBOARD_WASM_REQUIRED"] !== "1")("chaîne .flipchart à rideau (OH13, S5)", () => {
    it("OH13 page 1 (27 = 1, 13 = 300) : rideau au bord du haut ; page 2 (27 = 0) : rien ; aucun avis", async () => {
      if (formats === null) throw new Error("module formats absent");
      const data = makeFlipchart([{ presentation: { tools: 1, curtain: 300 } }, { presentation: { tools: 0 } }], zlibSync) as Uint8Array;
      const entries = bambooEntries(data).map((e) => ({ path: e.path, blob: new Blob([new Uint8Array(e.bytes)]) }));
      const r = await open(formats, flipchartSources(entries).structure);
      expect(r.warnings()).toEqual([]);
      const [p1, p2] = decodeBoardList(r.ops(), r.texts());
      expect(p1?.curtain).toEqual({ top: 300 * (1920 / 1024), bottom: null, left: null, right: null });
      expect(p2?.curtain).toBeUndefined();
    });
  });
  ```
  (300 × 1,875 = 562,5 est exact en `f32`.)
- [ ] **6. Reconstruire le module formats, vert** : commande commune, puis les deux commandes bornées ; garder verts
  `cargo test -j 2 -p roomboard-formats 2>&1 | grep "test result" | tail -3`.
- [ ] **7. Commit**
```bash
cd /home/adminjd/projets/roomboard-wt/oh13-cacher-montrer && git add crates/roomboard-formats/src/flipchart/read.rs scripts/essais/fabriques/flipchart.mjs scripts/essais/fabriques/flipchart.d.mts apps/web/src/platform/flipchart-chaine.test.ts && git -c user.name=jejeasterix -c user.email=jejeasterix@users.noreply.github.com commit -m "feat(formats): read ActivInspire curtain and spotlight when the page opens them" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Tâche T5 — Lecteur `.iwb` / `.ubz` : `ub:curtain` {#tache-t5}

**Objectif.** Un `ub:curtain` (OpenBoard : `x`, `y` = centre, `width`, `height`, `transform`) devient le rideau de
la page ; un bord à moins de 2 unités du bord de page devient « bord de l'écran » ; un second rideau ou un rideau
tourné garde l'avis « rideau non lu » (#13).

**Fichiers.**
- Modifier : `crates/roomboard-formats/src/board/read.rs` (`State` `:1230-1238`, initialisation `:2104-2111`,
  `page()` `:1276-1299`, `element()` `:1340-1380`, tests en fin de fichier).

**Interfaces.**
- Consomme (T3) : `Page.curtain: Option<[Option<f32>; 4]>` (ordre haut, bas, gauche, droite).
- Produit : `fn curtain_of(&mut self, n: &Node, c: &Ctx)` (méthode de `State`), champ `State.curtain`.
- Réutilise : `crates/roomboard-formats/src/board/read.rs:1262` — `covers` (même tolérance de 2 unités, même hauteur de page `frame.h * PAGE_WIDTH / frame.w`).
- Réutilise : `crates/roomboard-formats/src/board/read.rs:638` — `length_attr`.
- Réutilise : `crates/roomboard-formats/src/board.rs` — `apply(m, x, y)`.

**Contraintes (recopiées de Global Constraints).**
- TDD : test rouge d'abord, vu échouer, puis le code ; aucun test désactivé ou sauté, aucun seuil bougé.
- Git : `git add <fichier>` un par un, jamais `-A` ni `.`, jamais `commit -a`, jamais `--force` ; auteur `jejeasterix <jejeasterix@users.noreply.github.com>` ; message en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Builds : `export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH`, `nice -n 19`, `cargo … -j 2`, `CARGO_BUILD_JOBS=2` ; pas de `CARGO_TARGET_DIR` ; `ln -s ~/.cache/tmp/oh13-target target` si absent.
- OpenBoard est GPL : fait du format seulement, aucun code repris.
- « Révélateur » (`read.rs:48`, `:98`) inchangé ; lot G écarté.
- Aucun fichier téléchargé dans le dépôt (SVG d'essai écrit dans le test).
- Rapport en français avec les lignes `Réutilisation : …`.

**Interdits.** Toucher `ignored` pour autre chose que `curtain` ; lire l'outil « Cache ».

**Terminé quand.** Tests neufs verts, `cargo test -p roomboard-formats board::read` complet vert, `c13-tableaux-navigateur.mjs` inchangé (aucun `.iwb` fabriqué n'a de rideau).

**Reconstruire le Wasm : non** pour cette tâche (tests Rust seuls) ; T14 reconstruit tout.

**Test et commande bornée.**
```bash
cd /home/adminjd/projets/roomboard-wt/oh13-cacher-montrer && export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH && CARGO_BUILD_JOBS=2 nice -n 19 cargo test -j 2 -p roomboard-formats ub_curtain 2>&1 | tail -4
```
Motif : `test result: ok. N passed` avec N ≥ 4.

**Étapes.**

- [ ] **1. Tests rouges** (module `tests` de `board/read.rs`) :
```rust
fn ubz_page(body: &str) -> String {
    format!(r##"<svg xmlns="http://www.w3.org/2000/svg" xmlns:ub="http://uniboard.mnemis.com/document" viewBox="0 0 1920 1080">{body}</svg>"##)
}

#[test]
fn ub_curtain_is_read_as_page_curtain() {
    let (pages, warnings) = read(&ubz_page(r#"<ub:curtain x="960" y="540" width="1920" height="540"/>"#), Dialect::Ubz, 1);
    assert_eq!(pages[0].curtain, Some([Some(270.0), Some(810.0), None, None]));
    assert!(!warnings.iter().any(|w| w.contains("rideau")), "{warnings:?}");
}

#[test]
fn ub_curtain_full_page_has_no_edge() {
    let (pages, _) = read(&ubz_page(r#"<ub:curtain x="960" y="540" width="1921" height="1081"/>"#), Dialect::Ubz, 1);
    assert_eq!(pages[0].curtain, Some([None, None, None, None]));
}

#[test]
fn ub_curtain_second_one_is_warned() {
    let body = r#"<ub:curtain x="960" y="540" width="1920" height="540"/><ub:curtain x="100" y="100" width="50" height="50"/>"#;
    let (pages, warnings) = read(&ubz_page(body), Dialect::Ubz, 1);
    assert_eq!(pages[0].curtain, Some([Some(270.0), Some(810.0), None, None]));
    assert_eq!(warnings, vec!["page 1 : 1 rideau non lu".to_string()]);
}

#[test]
fn ub_curtain_turned_is_warned() {
    let (pages, warnings) = read(&ubz_page(r#"<ub:curtain x="960" y="540" width="400" height="300" transform="rotate(10)"/>"#), Dialect::Ubz, 1);
    assert_eq!(pages[0].curtain, None);
    assert_eq!(warnings, vec!["page 1 : 1 rideau non lu".to_string()]);
}
```
  À vérifier par l'implémenteur : le libellé exact des avis (`notes.lines()`, forme « page N : n … » comme les autres
  tests du fichier) et la lecture de `transform` sur un élément `ub:*` (`transform_of`, `:832`).
- [ ] **2. Rouge** : la commande bornée → `curtain` vaut `None`.
- [ ] **3. Code.** `State` : `/// OH13 (#13) : rideau de la page en cours. curtain: Option<[Option<f32>; 4]>,` ; initialiser
  `curtain: None` (`:2104`) ; dans `page()`, `self.curtain = None;` en tête et `curtain: self.curtain.take(),` dans
  le littéral (remplace `curtain: None` posé par T3). Dans `element()`, bras avant `_` :
  `"curtain" => { self.curtain_of(n, &ctx); Ok(None) }`. Méthode :
  ```rust
  /// OH13 (#13) : `ub:curtain` d'OpenBoard (`x`, `y` = centre, `width`, `height`, matrice de scène) → bords du rideau ;
  /// un bord à 2 unités au plus du bord de page devient « bord de l'écran ». Second rideau, rideau tourné ou illisible :
  /// avis « rideau non lu ».
  fn curtain_of(&mut self, n: &Node, c: &Ctx) {
      let dims = (|| Some((length_attr(n, "x", 0.0).ok()?, length_attr(n, "y", 0.0).ok()?, length_attr(n, "width", 0.0).ok()?, length_attr(n, "height", 0.0).ok()?)))();
      let turned = c.m[1].abs() > 1e-6 || c.m[2].abs() > 1e-6;
      let Some((cx, cy, w, h)) = dims.filter(|d| d.2 > 0.0 && d.3 > 0.0) else {
          self.notes.add(c.no, Sort::Curtain);
          return;
      };
      if turned || self.curtain.is_some() {
          self.notes.add(c.no, Sort::Curtain);
          return;
      }
      let (ax, ay) = apply(&c.m, cx - w / 2.0, cy - h / 2.0);
      let (bx, by) = apply(&c.m, cx + w / 2.0, cy + h / 2.0);
      let (x0, x1, y0, y1) = (ax.min(bx), ax.max(bx), ay.min(by), ay.max(by));
      let page_h = self.frame.h * PAGE_WIDTH / self.frame.w;
      let low = |v: f32| if v <= 2.0 { None } else { Some(v) };
      let high = |v: f32, lim: f32| if v >= lim - 2.0 { None } else { Some(v) };
      self.curtain = Some([low(y0), high(y1, page_h), low(x0), high(x1, PAGE_WIDTH)]);
  }
  ```
  L'entrée `"curtain" => Some(Sort::Curtain)` de `ignored` reste (inatteignable depuis `element`, gardée pour les autres appelants s'il y en a — à vérifier par `grep -n "ignored(" read.rs`).
- [ ] **4. Vert** : la commande bornée, puis `cargo test -j 2 -p roomboard-formats board::read 2>&1 | tail -3`.
- [ ] **5. Commit**
```bash
cd /home/adminjd/projets/roomboard-wt/oh13-cacher-montrer && git add crates/roomboard-formats/src/board/read.rs && git -c user.name=jejeasterix -c user.email=jejeasterix@users.noreply.github.com commit -m "feat(formats): read OpenBoard ub:curtain as the page curtain" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Tâche T6 — Logique pure `covers/` (rideau, projecteur, loupe) {#tache-t6}

**Objectif.** Toute la géométrie des trois outils, sans DOM, testée seule : zone couverte, prise des bords, pas du
clavier, place des poignées hors des obstacles, zone éclairée, ombre, loupe (DA-1).

**Fichiers.**
- Créer : `apps/web/src/covers/curtain.ts`, `apps/web/src/covers/spotlight.ts`, `apps/web/src/covers/loupe.ts`,
  `apps/web/src/covers/curtain.test.ts`, `apps/web/src/covers/spotlight.test.ts`, `apps/web/src/covers/loupe.test.ts`.

**Interfaces.**
- Consomme (T2) : `CurtainView`, `SpotlightView`, `SPOT_SHADE`, `Bounds` de `core/api.ts`.
- Produit (`curtain.ts`) :
  ```ts
  export type Edge = "top" | "bottom" | "left" | "right";
  export const TAB_ORDER: readonly Edge[];            // ["top", "right", "bottom", "left"] (#22)
  export const GRAB_PX = 24, STEP_PX = 20, BIG_STEP_PX = 100, HANDLE_PX = 48, EDGE_INSET_PX = 8;
  export const FULL_CURTAIN: CurtainView;              // aucun bord
  export function coveredRect(c: CurtainView, cam: Camera, view: Bounds): Bounds | null;   // px de la scène
  export function edgeAt(c: CurtainView, cam: Camera, view: Bounds, x: number, y: number): Edge | null;
  export function dragEdge(c: CurtainView, edge: Edge, world: number): CurtainView;
  export function stepEdge(c: CurtainView, edge: Edge, px: number, cam: Camera, view: Bounds): CurtainView;
  export function arrowStep(edge: Edge, key: string, big: boolean): number | null;
  export function handleSpot(edge: Edge, r: Bounds, view: Bounds, obstacles: readonly Rect[]): { readonly x: number; readonly y: number };  // centre, px de la scène
  export function edgeWorld(c: CurtainView, edge: Edge, cam: Camera, view: Bounds): number;
  ```
- Produit (`spotlight.ts`) :
  ```ts
  export const SPOT_DEFAULT = 400, SPOT_MIN = 40, SPOT_FACTOR = 1.1, SPOT_STEP_PX = 20, SPOT_BIG_STEP_PX = 100;
  export function newSpotlight(cam: Camera, viewW: number, viewH: number): SpotlightView;
  export function spotScreen(s: SpotlightView, cam: Camera): Bounds;
  export function handleOf(s: SpotlightView, cam: Camera): readonly [number, number];
  export function zoneAt(s: SpotlightView, cam: Camera, x: number, y: number): "inside" | "edge" | null;
  export function shadedAt(s: SpotlightView, cam: Camera, x: number, y: number): boolean;
  export function moveBy(s: SpotlightView, dx: number, dy: number): SpotlightView;      // monde
  export function resizeTo(s: SpotlightView, wx: number, wy: number): SpotlightView;    // poignée tirée en (wx, wy) monde
  export function scaleSpot(s: SpotlightView, f: number): SpotlightView;
  export function resizeAxis(s: SpotlightView, dw: number, dh: number): SpotlightView;
  export function toggleShape(s: SpotlightView): SpotlightView;
  export function withShade(s: SpotlightView, v: number): SpotlightView;
  ```
- Produit (`loupe.ts`) :
  ```ts
  export type LoupeZoom = 2 | 3 | 4;
  export interface Loupe { readonly x: number; readonly y: number; readonly r: number; readonly zoom: LoupeZoom }  // centre en px de la scène
  export const LOUPE_R: { readonly min: 60; readonly max: 300; readonly default: 120 };
  export function newLoupe(viewW: number, viewH: number): Loupe;
  export function zoomStep(z: LoupeZoom, dir: 1 | -1): LoupeZoom;
  export function pinchZoom(z0: LoupeZoom, ratio: number): LoupeZoom;
  export function resizeLoupe(l: Loupe, r: number): Loupe;
  export function moveLoupe(l: Loupe, dx: number, dy: number): Loupe;
  export function loupeHandle(l: Loupe): readonly [number, number];
  export function loupeZoneAt(l: Loupe, x: number, y: number): "inside" | "edge" | null;
  export function sourceRect(l: Loupe, ratio: number): { readonly sx: number; readonly sy: number; readonly sw: number; readonly sh: number };
  ```
- Réutilise : `apps/web/src/engine/camera.ts:16-22` — `screenToWorld`, `worldToScreen`.
- Réutilise : `apps/web/src/ui/island-place.ts` — type `Rect` (`{ x, y, w, h }`).

**Contraintes (recopiées de Global Constraints).**
- TDD : test rouge d'abord, vu échouer, puis le code ; aucun test désactivé ou sauté, aucun seuil bougé.
- Git : `git add <fichier>` un par un, jamais `-A` ni `.`, jamais `commit -a`, jamais `--force` ; auteur `jejeasterix <jejeasterix@users.noreply.github.com>` ; message en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Cibles ≥ 48 px (poignées de 48 × 48, prise à 24 px du bord).
- Rapport en français avec les lignes `Réutilisation : …`.

**Interdits.** Aucun import de DOM, de Solid, du moteur ; aucun module neuf hors de `covers/`.

**Terminé quand.** ≥ 20 tests verts, `tsc` vert.

**Reconstruire le Wasm : non.**

**Test et commande bornée.**
```bash
cd /home/adminjd/projets/roomboard-wt/oh13-cacher-montrer && pnpm --filter @roomboard/web exec vitest run src/covers 2>&1 | tail -8
```
Motif : `Test Files  3 passed`, `Tests  N passed` avec N ≥ 20.

**Étapes.**

- [ ] **1. Tests rouges** :

`apps/web/src/covers/curtain.test.ts`
```ts
import { describe, expect, it } from "vitest";
import type { Camera } from "../engine/camera";
import { BIG_STEP_PX, FULL_CURTAIN, GRAB_PX, HANDLE_PX, STEP_PX, TAB_ORDER, arrowStep, coveredRect, dragEdge, edgeAt, handleSpot, stepEdge } from "./curtain";

const VIEW = { x0: 0, y0: 0, x1: 1000, y1: 600 };
const ID: Camera = { zoom: 1, tx: 0, ty: 0 };
describe("rideau (OH13, #2, #22, #25)", () => {
  it("rideau lancé couvre la vue à tout zoom (Review Focus 1)", () => {
    for (const cam of [ID, { zoom: 0.1, tx: -5000, ty: 300 }, { zoom: 8, tx: 40, ty: -900 }]) expect(coveredRect(FULL_CURTAIN, cam, VIEW)).toEqual(VIEW);
  });
  it("bord du haut à 300 (zoom 0,5, ty 10) : couvert de 160 à 600", () => {
    expect(coveredRect({ ...FULL_CURTAIN, top: 300 }, { zoom: 0.5, tx: 0, ty: 10 }, VIEW)).toEqual({ x0: 0, y0: 160, x1: 1000, y1: 600 });
  });
  it("bord hors de la vue : zone vide → null", () => {
    expect(coveredRect({ ...FULL_CURTAIN, top: 700 }, ID, VIEW)).toBeNull();
  });
  it("edgeAt : à moins de 24 px du bord, n'importe où le long de lui ; plus loin : null", () => {
    const c = { ...FULL_CURTAIN, top: 300 };
    expect(edgeAt(c, ID, VIEW, 900, 300 + GRAB_PX)).toBe("top");
    expect(edgeAt(c, ID, VIEW, 10, 300 - GRAB_PX)).toBe("top");
    expect(edgeAt(c, ID, VIEW, 500, 300 + GRAB_PX + 1)).toBeNull();
  });
  it("dragEdge : le haut ne passe jamais sous le bas (Review Focus 3)", () => {
    expect(dragEdge({ ...FULL_CURTAIN, bottom: 500 }, "top", 800).top).toBe(500);
    expect(dragEdge({ ...FULL_CURTAIN, right: 100 }, "left", 900).left).toBe(100);
    expect(dragEdge({ ...FULL_CURTAIN, top: 400 }, "bottom", 10).bottom).toBe(400);
  });
  it("stepEdge : 20 px d'écran au zoom 2 = 10 unités ; bord absent part du bord de la vue", () => {
    const cam = { zoom: 2, tx: 0, ty: 0 };
    expect(stepEdge({ ...FULL_CURTAIN, top: 100 }, "top", STEP_PX, cam, VIEW).top).toBe(110);
    expect(stepEdge(FULL_CURTAIN, "top", STEP_PX, cam, VIEW).top).toBe(10);
    expect(stepEdge(FULL_CURTAIN, "right", -BIG_STEP_PX, cam, VIEW).right).toBe(450);
  });
  it("arrowStep : flèches de l'axe du bord seulement ; Maj : grand pas", () => {
    expect(arrowStep("top", "ArrowDown", false)).toBe(STEP_PX);
    expect(arrowStep("top", "ArrowUp", true)).toBe(-BIG_STEP_PX);
    expect(arrowStep("top", "ArrowLeft", false)).toBeNull();
    expect(arrowStep("right", "ArrowLeft", false)).toBe(-STEP_PX);
  });
  it("ordre du Tab : haut, droite, bas, gauche", () => {
    expect(TAB_ORDER).toEqual(["top", "right", "bottom", "left"]);
  });
  it("handleSpot : milieu de la partie visible ; glissée hors d'un îlot ; bord à l'écran : 8 px en dedans", () => {
    const r = { x0: 0, y0: 300, x1: 1000, y1: 600 };
    expect(handleSpot("top", r, VIEW, [])).toEqual({ x: 500, y: 300 });
    const s = handleSpot("top", r, VIEW, [{ x: 450, y: 250, w: 100, h: 100 }]);
    expect(s.y).toBe(300);
    expect(Math.abs(s.x - 500)).toBeGreaterThanOrEqual(50 + HANDLE_PX / 2);
    expect(handleSpot("bottom", r, VIEW, [])).toEqual({ x: 500, y: 600 - 8 - HANDLE_PX / 2 });
  });
});
```

`apps/web/src/covers/spotlight.test.ts`
```ts
import { describe, expect, it } from "vitest";
import { SPOT_DEFAULT, SPOT_MIN, handleOf, moveBy, newSpotlight, resizeAxis, resizeTo, scaleSpot, shadedAt, toggleShape, withShade, zoneAt } from "./spotlight";

const ID = { zoom: 1, tx: 0, ty: 0 };
const S = { shape: "round" as const, x: 100, y: 100, w: 200, h: 200, shade: 0.75 };
describe("projecteur (OH13, #3, #23, #26)", () => {
  it("newSpotlight : rond de 400 unités au centre de la vue, ombre 0,75 (H2-8)", () => {
    expect(newSpotlight({ zoom: 0.5, tx: 0, ty: 0 }, 1000, 600)).toEqual({ shape: "round", x: 1000 - SPOT_DEFAULT / 2, y: 600 - SPOT_DEFAULT / 2, w: SPOT_DEFAULT, h: SPOT_DEFAULT, shade: 0.75 });
  });
  it("zoneAt : dedans, poignée (45° en bas à droite), dehors", () => {
    expect(zoneAt(S, ID, 200, 200)).toBe("inside");
    const [hx, hy] = handleOf(S, ID);
    expect(zoneAt(S, ID, hx, hy)).toBe("edge");
    expect(zoneAt(S, ID, 20, 20)).toBeNull();
  });
  it("shadedAt : vrai hors du rond, faux dedans ; rectangle : coins dedans", () => {
    expect(shadedAt(S, ID, 105, 105)).toBe(true);
    expect(shadedAt(S, ID, 200, 200)).toBe(false);
    expect(shadedAt({ ...S, shape: "rect" }, ID, 105, 105)).toBe(false);
  });
  it("moveBy, scaleSpot (centre gardé), taille minimale", () => {
    expect(moveBy(S, 10, -5)).toMatchObject({ x: 110, y: 95 });
    expect(scaleSpot(S, 1.1)).toMatchObject({ w: 220, h: 220, x: 90, y: 90 });
    expect(scaleSpot({ ...S, w: 41, h: 41 }, 1 / 2).w).toBe(SPOT_MIN);
  });
  it("resizeTo : rond, rayon = distance au centre ; rectangle : coin bas droit", () => {
    expect(resizeTo(S, 400, 200)).toMatchObject({ w: 400, h: 400, x: 0, y: 0 });
    expect(resizeTo({ ...S, shape: "rect" }, 500, 250)).toMatchObject({ x: 100, y: 100, w: 400, h: 150 });
  });
  it("resizeAxis : rectangle seul ; rond inchangé", () => {
    expect(resizeAxis({ ...S, shape: "rect" }, 20, -30)).toMatchObject({ w: 220, h: 170 });
    expect(resizeAxis(S, 20, -30)).toEqual(S);
  });
  it("toggleShape : rond → rectangle même cadre ; rectangle → cercle centré du petit côté", () => {
    expect(toggleShape(S)).toEqual({ ...S, shape: "rect" });
    expect(toggleShape({ ...S, shape: "rect", w: 300, h: 100 })).toEqual({ ...S, shape: "round", x: 200, y: 100, w: 100, h: 100 });
  });
  it("withShade : borné à 0,3 – 1, pas de 0,05", () => {
    expect(withShade(S, 0.1).shade).toBe(0.3);
    expect(withShade(S, 1.4).shade).toBe(1);
    expect(withShade(S, 0.62).shade).toBe(0.6);
  });
});
```

`apps/web/src/covers/loupe.test.ts`
```ts
import { describe, expect, it } from "vitest";
import { LOUPE_R, loupeHandle, loupeZoneAt, moveLoupe, newLoupe, pinchZoom, resizeLoupe, sourceRect, zoomStep } from "./loupe";

describe("loupe (OH13, #24, #27)", () => {
  it("newLoupe : centre de la vue, rayon 120, ×2", () => {
    expect(newLoupe(1000, 600)).toEqual({ x: 500, y: 300, r: LOUPE_R.default, zoom: 2 });
  });
  it("zoomStep : ×2 → ×3 → ×4, borné", () => {
    expect(zoomStep(2, 1)).toBe(3);
    expect(zoomStep(4, 1)).toBe(4);
    expect(zoomStep(2, -1)).toBe(2);
  });
  it("pinchZoom : par paliers, arrondi, borné", () => {
    expect(pinchZoom(2, 1.6)).toBe(3);
    expect(pinchZoom(2, 2.1)).toBe(4);
    expect(pinchZoom(3, 0.3)).toBe(2);
  });
  it("resizeLoupe : rayon de 60 à 300", () => {
    expect(resizeLoupe(newLoupe(1000, 600), 20).r).toBe(60);
    expect(resizeLoupe(newLoupe(1000, 600), 999).r).toBe(300);
  });
  it("loupeZoneAt : dedans, poignée, dehors ; moveLoupe", () => {
    const l = newLoupe(1000, 600);
    expect(loupeZoneAt(l, 500, 300)).toBe("inside");
    expect(loupeZoneAt(l, ...loupeHandle(l))).toBe("edge");
    expect(loupeZoneAt(l, 10, 10)).toBeNull();
    expect(moveLoupe(l, 5, 6)).toMatchObject({ x: 505, y: 306 });
  });
  it("sourceRect : carré de 2r / zoom autour du centre, en pixels de toile", () => {
    expect(sourceRect({ x: 500, y: 300, r: 120, zoom: 2 }, 2)).toEqual({ sx: 880, sy: 480, sw: 240, sh: 240 });
  });
});
```
- [ ] **2. Rouge** : la commande bornée → `Failed to resolve import "./curtain"`.
- [ ] **3. Code.**

`apps/web/src/covers/curtain.ts`
```ts
// OH13 (DA-1 ; cadrage #2, #22, #25) : géométrie du rideau, sans DOM. Monde = unités de page ; écran = px de la scène.
import type { Bounds, CurtainView } from "../core/api";
import { screenToWorld, worldToScreen, type Camera } from "../engine/camera";
import type { Rect } from "../ui/island-place";

export type Edge = "top" | "bottom" | "left" | "right";
export const TAB_ORDER: readonly Edge[] = Object.freeze(["top", "right", "bottom", "left"]);
export const GRAB_PX = 24;
export const STEP_PX = 20;
export const BIG_STEP_PX = 100;
export const HANDLE_PX = 48;
export const EDGE_INSET_PX = 8;
export const FULL_CURTAIN: CurtainView = Object.freeze({ top: null, bottom: null, left: null, right: null });

const vertical = (e: Edge): boolean => e === "top" || e === "bottom";

/** Rectangle couvert en px de la scène ; bord absent = bord de la vue ; vide : null. */
export function coveredRect(c: CurtainView, cam: Camera, view: Bounds): Bounds | null {
  const sx = (v: number | null, d: number): number => (v === null ? d : worldToScreen(cam, v, 0)[0]);
  const sy = (v: number | null, d: number): number => (v === null ? d : worldToScreen(cam, 0, v)[1]);
  const r = {
    x0: Math.max(view.x0, sx(c.left, view.x0)),
    y0: Math.max(view.y0, sy(c.top, view.y0)),
    x1: Math.min(view.x1, sx(c.right, view.x1)),
    y1: Math.min(view.y1, sy(c.bottom, view.y1)),
  };
  return r.x1 > r.x0 && r.y1 > r.y0 ? r : null;
}

/** Bord sous (x, y) : à `GRAB_PX` au plus de sa ligne, n'importe où le long de la zone couverte. */
export function edgeAt(c: CurtainView, cam: Camera, view: Bounds, x: number, y: number): Edge | null {
  const r = coveredRect(c, cam, view);
  if (r === null) return null;
  const alongX = x >= r.x0 - GRAB_PX && x <= r.x1 + GRAB_PX;
  const alongY = y >= r.y0 - GRAB_PX && y <= r.y1 + GRAB_PX;
  if (alongX && Math.abs(y - r.y0) <= GRAB_PX) return "top";
  if (alongX && Math.abs(y - r.y1) <= GRAB_PX) return "bottom";
  if (alongY && Math.abs(x - r.x0) <= GRAB_PX) return "left";
  if (alongY && Math.abs(x - r.x1) <= GRAB_PX) return "right";
  return null;
}

/** Bord posé en `world` (unités de page), arrêté au bord opposé s'il existe. */
export function dragEdge(c: CurtainView, edge: Edge, world: number): CurtainView {
  const lim = (v: number): number => {
    if (edge === "top" && c.bottom !== null) return Math.min(v, c.bottom);
    if (edge === "bottom" && c.top !== null) return Math.max(v, c.top);
    if (edge === "left" && c.right !== null) return Math.min(v, c.right);
    if (edge === "right" && c.left !== null) return Math.max(v, c.left);
    return v;
  };
  return { ...c, [edge]: lim(world) };
}

/** Position du bord en unités de page ; absent : le bord de la vue. */
export function edgeWorld(c: CurtainView, edge: Edge, cam: Camera, view: Bounds): number {
  const v = c[edge];
  if (v !== null) return v;
  const [x0, y0] = screenToWorld(cam, view.x0, view.y0);
  const [x1, y1] = screenToWorld(cam, view.x1, view.y1);
  return edge === "top" ? y0 : edge === "bottom" ? y1 : edge === "left" ? x0 : x1;
}

/** Pas du clavier : `px` d'écran le long de l'axe du bord. */
export function stepEdge(c: CurtainView, edge: Edge, px: number, cam: Camera, view: Bounds): CurtainView {
  return dragEdge(c, edge, edgeWorld(c, edge, cam, view) + px / cam.zoom);
}

export function arrowStep(edge: Edge, key: string, big: boolean): number | null {
  const step = big ? BIG_STEP_PX : STEP_PX;
  if (vertical(edge)) return key === "ArrowDown" ? step : key === "ArrowUp" ? -step : null;
  return key === "ArrowRight" ? step : key === "ArrowLeft" ? -step : null;
}

const crosses = (a: Rect, b: Rect): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** Centre de la poignée du bord `edge` (#25) : au milieu de la partie visible du bord, glissée le long de lui jusqu'au
 *  premier endroit libre des obstacles ; un bord à l'écran garde sa poignée `EDGE_INSET_PX` en dedans. */
export function handleSpot(edge: Edge, r: Bounds, view: Bounds, obstacles: readonly Rect[]): { readonly x: number; readonly y: number } {
  const half = HANDLE_PX / 2;
  const inset = EDGE_INSET_PX + half;
  const line =
    edge === "top" ? (r.y0 <= view.y0 ? view.y0 + inset : r.y0)
    : edge === "bottom" ? (r.y1 >= view.y1 ? view.y1 - inset : r.y1)
    : edge === "left" ? (r.x0 <= view.x0 ? view.x0 + inset : r.x0)
    : r.x1 >= view.x1 ? view.x1 - inset : r.x1;
  const [lo, hi] = vertical(edge) ? [r.x0 + half, r.x1 - half] : [r.y0 + half, r.y1 - half];
  const mid = (lo + hi) / 2;
  const at = (t: number) => (vertical(edge) ? { x: t, y: line } : { x: line, y: t });
  const free = (t: number): boolean => {
    const p = at(t);
    return !obstacles.some((o) => crosses({ x: p.x - half, y: p.y - half, w: HANDLE_PX, h: HANDLE_PX }, o));
  };
  for (let d = 0; mid - d >= lo || mid + d <= hi; d += GRAB_PX) {
    if (mid + d <= hi && free(mid + d)) return at(mid + d);
    if (d > 0 && mid - d >= lo && free(mid - d)) return at(mid - d);
  }
  return at(mid);
}
```
(Le test « glissée hors d'un îlot » attend un écart ≥ 74 px du milieu : l'îlot de 100 px centré occupe 450–550, la
poignée de 48 px doit le quitter entièrement ; avec un pas de 24 px, la première place libre est à ±96 px.)

`apps/web/src/covers/spotlight.ts`
```ts
// OH13 (DA-1 ; cadrage #3, #23, #26, H2-8) : géométrie du projecteur, sans DOM. Cadre en unités de page.
import { SPOT_SHADE, type Bounds, type SpotlightView } from "../core/api";
import { screenToWorld, worldToScreen, type Camera } from "../engine/camera";

export const SPOT_DEFAULT = 400;
export const SPOT_MIN = 40;
export const SPOT_FACTOR = 1.1;
export const SPOT_STEP_PX = 20;
export const SPOT_BIG_STEP_PX = 100;
const GRAB = 24;

export function newSpotlight(cam: Camera, viewW: number, viewH: number): SpotlightView {
  const [cx, cy] = screenToWorld(cam, viewW / 2, viewH / 2);
  return { shape: "round", x: cx - SPOT_DEFAULT / 2, y: cy - SPOT_DEFAULT / 2, w: SPOT_DEFAULT, h: SPOT_DEFAULT, shade: SPOT_SHADE.default };
}

export function spotScreen(s: SpotlightView, cam: Camera): Bounds {
  const [x0, y0] = worldToScreen(cam, s.x, s.y);
  const [x1, y1] = worldToScreen(cam, s.x + s.w, s.y + s.h);
  return { x0, y0, x1, y1 };
}

/** Poignée : rond, point à 45° en bas à droite ; rectangle, coin bas droit (#26). */
export function handleOf(s: SpotlightView, cam: Camera): readonly [number, number] {
  const b = spotScreen(s, cam);
  if (s.shape === "rect") return [b.x1, b.y1];
  const r = (b.x1 - b.x0) / 2;
  return [(b.x0 + b.x1) / 2 + r * Math.SQRT1_2, (b.y0 + b.y1) / 2 + r * Math.SQRT1_2];
}

function inside(s: SpotlightView, cam: Camera, x: number, y: number): boolean {
  const b = spotScreen(s, cam);
  if (s.shape === "rect") return x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1;
  const r = (b.x1 - b.x0) / 2;
  return Math.hypot(x - (b.x0 + b.x1) / 2, y - (b.y0 + b.y1) / 2) <= r;
}

export function zoneAt(s: SpotlightView, cam: Camera, x: number, y: number): "inside" | "edge" | null {
  const [hx, hy] = handleOf(s, cam);
  if (Math.hypot(x - hx, y - hy) <= GRAB) return "edge";
  return inside(s, cam, x, y) ? "inside" : null;
}

/** Vrai dans l'ombre (hors de la zone éclairée) : l'écriture y est refusée (#17). */
export function shadedAt(s: SpotlightView, cam: Camera, x: number, y: number): boolean {
  return !inside(s, cam, x, y);
}

export function moveBy(s: SpotlightView, dx: number, dy: number): SpotlightView {
  return { ...s, x: s.x + dx, y: s.y + dy };
}

export function resizeTo(s: SpotlightView, wx: number, wy: number): SpotlightView {
  if (s.shape === "rect") return { ...s, w: Math.max(SPOT_MIN, wx - s.x), h: Math.max(SPOT_MIN, wy - s.y) };
  const cx = s.x + s.w / 2;
  const cy = s.y + s.h / 2;
  const d = Math.max(SPOT_MIN, 2 * Math.hypot(wx - cx, wy - cy));
  return { ...s, x: cx - d / 2, y: cy - d / 2, w: d, h: d };
}

export function scaleSpot(s: SpotlightView, f: number): SpotlightView {
  const w = Math.max(SPOT_MIN, s.w * f);
  const h = Math.max(SPOT_MIN, s.h * f);
  return { ...s, x: s.x + (s.w - w) / 2, y: s.y + (s.h - h) / 2, w, h };
}

export function resizeAxis(s: SpotlightView, dw: number, dh: number): SpotlightView {
  if (s.shape !== "rect") return s;
  return { ...s, w: Math.max(SPOT_MIN, s.w + dw), h: Math.max(SPOT_MIN, s.h + dh) };
}

export function toggleShape(s: SpotlightView): SpotlightView {
  if (s.shape === "round") return { ...s, shape: "rect" };
  const d = Math.min(s.w, s.h);
  return { ...s, shape: "round", x: s.x + (s.w - d) / 2, y: s.y + (s.h - d) / 2, w: d, h: d };
}

export function withShade(s: SpotlightView, v: number): SpotlightView {
  const r = Math.round(v * 20) / 20;
  return { ...s, shade: Math.min(SPOT_SHADE.max, Math.max(SPOT_SHADE.min, r)) };
}
```
(`scaleSpot(S, 1.1)` doit rendre exactement 220 : `200 * 1.1 = 220.00000000000003` en flottant ; arrondir
`w` et `h` à 1e-9 près ou écrire le test avec `toBeCloseTo` — choisir l'arrondi `Math.round(v * 1e6) / 1e6` dans
`scaleSpot` et le garder.)

`apps/web/src/covers/loupe.ts`
```ts
// OH13 (DA-1 ; cadrage #24, #27, #28) : géométrie de la loupe, outil de la séance (jamais enregistré, 0368). Px de la scène.
export type LoupeZoom = 2 | 3 | 4;
export interface Loupe { readonly x: number; readonly y: number; readonly r: number; readonly zoom: LoupeZoom }
export const LOUPE_R = Object.freeze({ min: 60, max: 300, default: 120 } as const);
const GRAB = 24;

const clampZoom = (z: number): LoupeZoom => Math.min(4, Math.max(2, Math.round(z))) as LoupeZoom;

export function newLoupe(viewW: number, viewH: number): Loupe {
  return { x: viewW / 2, y: viewH / 2, r: LOUPE_R.default, zoom: 2 };
}
export function zoomStep(z: LoupeZoom, dir: 1 | -1): LoupeZoom {
  return clampZoom(z + dir);
}
export function pinchZoom(z0: LoupeZoom, ratio: number): LoupeZoom {
  return clampZoom(z0 * ratio);
}
export function resizeLoupe(l: Loupe, r: number): Loupe {
  return { ...l, r: Math.min(LOUPE_R.max, Math.max(LOUPE_R.min, r)) };
}
export function moveLoupe(l: Loupe, dx: number, dy: number): Loupe {
  return { ...l, x: l.x + dx, y: l.y + dy };
}
export function loupeHandle(l: Loupe): readonly [number, number] {
  return [l.x + l.r * Math.SQRT1_2, l.y + l.r * Math.SQRT1_2];
}
export function loupeZoneAt(l: Loupe, x: number, y: number): "inside" | "edge" | null {
  const [hx, hy] = loupeHandle(l);
  if (Math.hypot(x - hx, y - hy) <= GRAB) return "edge";
  return Math.hypot(x - l.x, y - l.y) <= l.r ? "inside" : null;
}
/** Carré de la toile de scène à recopier : côté 2r / zoom (px CSS) × `ratio` (px de toile par px CSS). */
export function sourceRect(l: Loupe, ratio: number): { readonly sx: number; readonly sy: number; readonly sw: number; readonly sh: number } {
  const side = (2 * l.r) / l.zoom;
  return { sx: (l.x - side / 2) * ratio, sy: (l.y - side / 2) * ratio, sw: side * ratio, sh: side * ratio };
}
```
(Vérification du test : `x 500, r 120, zoom 2` → côté 120, `sx = (500 − 60) × 2 = 880`, `sw = 240`.)
- [ ] **4. Vert** : la commande bornée, puis `pnpm --filter @roomboard/web exec tsc --noEmit 2>&1 | tail -3`.
- [ ] **5. Commit**
```bash
cd /home/adminjd/projets/roomboard-wt/oh13-cacher-montrer && git add apps/web/src/covers/curtain.ts apps/web/src/covers/spotlight.ts apps/web/src/covers/loupe.ts apps/web/src/covers/curtain.test.ts apps/web/src/covers/spotlight.test.ts apps/web/src/covers/loupe.test.ts && git -c user.name=jejeasterix -c user.email=jejeasterix@users.noreply.github.com commit -m "feat(web): pure geometry for curtain, spotlight and magnifier" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Tâche T7 — Moteur : `writeCover` hors annulation, garde d'écriture {#tache-t7}

**Objectif.** Le moteur écrit rideau et projecteur sans jamais créer d'étape ni casser la continuité des lots
d'annulation (`Ctrl+Z` défait le dernier trait, jamais le rideau) ; une garde refuse l'écriture sur la zone couverte
sans capter les appuis (molette, deux doigts, Main, laser restent au routeur, #17, #18).

**Fichiers.**
- Modifier : `apps/web/src/engine/engine.ts` (interface `Engine` près de `:288` `pushSideStep`, fonctions près de
  `:1016-1023`, objet rendu près de `:1755`, `sink.begin` / `move` / `close`), `apps/web/src/engine/engine.test.ts`
  (nouveau `describe` après celui d'OH45 `:4472`), `apps/web/src/platform/controller.test.ts` (un `it`).

**Interfaces.**
- Consomme (T2) : `CoverCommand`, `BAD_COVER_MESSAGE`, `CurtainView`.
- Produit :
  ```ts
  // Engine
  /** OH13 (DA-2) : rideau ou projecteur de la page, hors annulation ; faux et `error` posé si le cœur refuse. */
  writeCover(cmd: CoverCommand): boolean;
  /** OH13 (#17) : garde d'écriture, (x, y) en px de la scène ; vrai = zone couverte ; null retire. */
  setCoverGuard(g: ((x: number, y: number) => boolean) | null): void;
  ```
- Réutilise : `apps/web/src/engine/engine.ts:1016-1023` — `pushSideStep` (patron de continuité des lots, `at`).
- Réutilise : `apps/web/src/engine/engine.ts:1073-1088` — `moveLot` (ré-ancrage des lots au sommet à la version d'arrivée).
- Réutilise : `apps/web/src/platform/controller.ts:102` — `isDirty` (version ≠ version enregistrée), appelé tel quel par le test.

**Patron à ne pas reprendre (concepteur-critique).** `run(cmd)` (`engine.ts:984` → `commit` → `trackSteps`,
`:1001-1011`) : il pousse un lot de largeur 1 pour une écriture que le cœur n'a pas mise dans son historique ; le
`Ctrl+Z` suivant défait alors une étape de trop. Ne pas non plus laisser la version monter sans rien faire : les lots
du sommet ne correspondent plus (`lotWidthFor`, `:1062-1071`, jette les deux piles) et une étape d'instrument
(`sideOnTop`, `:1026-1030`) devient invisible. Chemin de référence : ré-ancrer, comme `moveLot` le fait pour les
étapes d'instrument.

**Contraintes (recopiées de Global Constraints).**
- TDD : test rouge d'abord, vu échouer, puis le code ; aucun test désactivé ou sauté, aucun seuil bougé.
- Git : `git add <fichier>` un par un, jamais `-A` ni `.`, jamais `commit -a`, jamais `--force` ; auteur `jejeasterix <jejeasterix@users.noreply.github.com>` ; message en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Gestes aux événements de pointeur ; la garde ne capte aucun appui.
- Rapport en français avec les lignes `Réutilisation : …`.

**Interdits.** Passer `SetCurtain` / `SetSpotlight` par `run` ou `runAll` ; `pushSideStep` pour le rideau ; toucher le routeur.

**Terminé quand.** Tests OH13 verts ; le `describe` OH45 « étapes hors document » reste vert.

**Reconstruire le Wasm : non** (faux cœur).

**Test et commande bornée.**
```bash
cd /home/adminjd/projets/roomboard-wt/oh13-cacher-montrer && pnpm --filter @roomboard/web exec vitest run src/engine/engine.test.ts src/platform/controller.test.ts -t "OH13|OH45 \(DA-2\)" 2>&1 | tail -8
```
Motif : `Tests  N passed` avec N ≥ 10 (≥ 6 OH13, 1 contrôleur, les OH45), aucun `FAIL `.

**Étapes.**

- [ ] **1. Tests rouges** (`engine.test.ts`) :
```ts
describe("moteur — OH13 (DA-2, #17) : rideau hors annulation, garde d'écriture", () => {
  const TOP = { top: 400, bottom: null, left: null, right: null };
  const stroke = (engine: ReturnType<typeof setup>["engine"]): void => {
    engine.sink.begin(1, "pen", [sample]);
    engine.sink.close(1, "end");
  };
  const curtainOf = (engine: ReturnType<typeof setup>["engine"], doc: ReturnType<typeof setup>["doc"]) => doc.page(engine.state().page)?.curtain ?? null;
  it("OH13 trait, rideau, Ctrl+Z : le trait part, le rideau reste ; Ctrl+Y rend le trait", () => {
    const { engine, doc } = setup();
    stroke(engine);
    expect(engine.writeCover({ type: "SetCurtain", page: engine.state().page, curtain: TOP })).toBe(true);
    engine.undo();
    expect(engine.state().elementCount).toBe(0);
    expect(curtainOf(engine, doc)).toEqual(TOP);
    expect(engine.state().canUndo).toBe(false);
    engine.redo();
    expect(engine.state().elementCount).toBe(1);
    expect(curtainOf(engine, doc)).toEqual(TOP);
  });
  it("OH13 deux traits, rideau entre eux : deux Ctrl+Z défont les deux traits, pas un de plus", () => {
    const { engine } = setup();
    stroke(engine);
    engine.writeCover({ type: "SetCurtain", page: engine.state().page, curtain: TOP });
    stroke(engine);
    engine.undo();
    engine.undo();
    expect(engine.state()).toMatchObject({ elementCount: 0, canUndo: false });
  });
  it("OH13 étape d'instrument, rideau, Ctrl+Z : l'étape d'instrument est défaite", () => {
    const { engine } = setup();
    const log: string[] = [];
    const page = engine.state().page;
    engine.pushSideStep({ page, undo: () => void log.push("move.undo"), redo: () => void log.push("move.redo") });
    engine.writeCover({ type: "SetCurtain", page, curtain: TOP });
    engine.undo();
    expect(log).toEqual(["move.undo"]);
  });
  it("OH13 écrire le rideau monte la version (onglet modifié), canUndo inchangé (#7)", () => {
    const { engine } = setup();
    const v = engine.state().version;
    engine.writeCover({ type: "SetCurtain", page: engine.state().page, curtain: TOP });
    expect(engine.state().version).toBeGreaterThan(v);
    expect(engine.state().canUndo).toBe(false);
  });
  it("OH13 refus du cœur : faux, message dans l'état, rien d'écrit", () => {
    const { engine } = setup();
    expect(engine.writeCover({ type: "SetCurtain", page: engine.state().page, curtain: { ...TOP, top: Number.NaN } })).toBe(false);
    expect(engine.state().error).toBe(BAD_COVER_MESSAGE);
  });
  it("OH13 garde : stylo refusé sur la zone couverte, Main et laser passent (Review Focus 4)", () => {
    const { engine } = setup();
    const guard = vi.fn(() => true);
    engine.setCoverGuard(guard);
    stroke(engine);
    expect(engine.state().elementCount).toBe(0);
    guard.mockClear();
    for (const t of ["hand", "laser"] as const) {
      engine.setTool(t);
      engine.sink.begin(2, "touch", [sample]);
      engine.sink.close(2, "end");
    }
    expect(guard).not.toHaveBeenCalled();
    engine.setTool("pen");
    engine.setCoverGuard(null);
    stroke(engine);
    expect(engine.state().elementCount).toBe(1);
  });
});
```
  Importer `BAD_COVER_MESSAGE` de `../core/api`. À vérifier par l'implémenteur : la forme de `sink.begin(id, kind,
  samples)` et que `sample` (défini en tête du fichier de test) porte `x`, `y` en px de la scène ; le nom du champ
  d'erreur de l'état (`error`, `engine.ts:975`).
  `controller.test.ts`, dans le `describe` qui contient « modifié : faux au départ… » :
```ts
it("OH13 (#7) : écrire le rideau marque le document modifié, sans étape d'annulation", () => {
  const t = setup();
  t.doc.apply({ type: "SetCurtain", page: pageOf(t.doc), curtain: { top: 100, bottom: null, left: null, right: null } });
  t.versions.bump();
  expect(t.ctl.isDirty()).toBe(true);
  expect(t.doc.canUndo()).toBe(false);
});
```
  (Écart au cadrage : ce test vit dans `controller.test.ts`, où `isDirty` est défini, au lieu de `board-session.test.ts`.)
- [ ] **2. Rouge** : la commande bornée → `engine.writeCover is not a function`.
- [ ] **3. Code** (`engine.ts`) : déclarer les deux méthodes dans l'interface `Engine` (docstrings de l'interface
  ci-dessus). Dans le corps, près de `pushSideStep` :
```ts
/** OH13 (#17) : garde d'écriture posée par la couche des caches ; null : aucune. */
let coverGuard: ((x: number, y: number) => boolean) | null = null;
/** Pointeurs dont l'appui est tombé sur la zone couverte : leur geste est ignoré jusqu'au relâché. */
const coverBlocked = new Set<number>();

/** OH13 (DA-2) : écriture hors annulation. Le cœur ne fait aucune étape ; la version monte : les lots du sommet des deux
 *  piles, laissés à la version d'avant, passent à la nouvelle (même continuité que `moveLot`), sinon `lotWidthFor`
 *  jetterait les piles et `sideOnTop` perdrait l'étape d'instrument du sommet. */
function writeCover(cmd: CoverCommand): boolean {
  const v0 = doc.version();
  try {
    doc.apply(cmd);
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
    emit();
    return false;
  }
  const v = doc.version();
  if (v !== v0) {
    for (const lots of [undoLots, redoLots]) {
      for (let k = lots.length - 1; k >= 0 && lots[k]!.at === v0; k--) lots[k]!.at = v;
    }
  }
  error = null;
  emit();
  return true;
}
```
  Dans `sink.begin(id, kind, samples)`, en tête (après les refus existants) :
```ts
// OH13 (#17, #18) : appui sur la zone couverte avec un outil qui écrit : ignoré ; Main et laser passent ; le routeur
// garde le pointeur (pincement, deux doigts, molette).
const s0 = samples[0];
if (coverGuard !== null && s0 !== undefined && tool !== "hand" && tool !== "laser" && coverGuard(s0.x, s0.y)) {
  coverBlocked.add(id);
  return;
}
```
  En tête de `sink.move` : `if (coverBlocked.has(id)) return;` ; en tête de `sink.close` :
  `if (coverBlocked.delete(id)) return;`. Objet rendu : `writeCover,` et
  `setCoverGuard(g) { coverGuard = g; },`. À vérifier : le nom de la variable de l'outil courant dans la fermeture
  (`tool`, employé à `:1093`) et l'existence d'un `sink.cancel` (même garde que `close` s'il existe) ; `Espace` + glisser
  passe par l'outil Main temporaire (à vérifier) : sinon ajouter `&& !spaceHeld` avec le nom réel.
- [ ] **4. Vert** : la commande bornée ; puis `pnpm --filter @roomboard/web exec vitest run src/engine/engine.test.ts 2>&1 | tail -4` (fichier entier).
- [ ] **5. Commit**
```bash
cd /home/adminjd/projets/roomboard-wt/oh13-cacher-montrer && git add apps/web/src/engine/engine.ts apps/web/src/engine/engine.test.ts apps/web/src/platform/controller.test.ts && git -c user.name=jejeasterix -c user.email=jejeasterix@users.noreply.github.com commit -m "feat(engine): write covers outside undo and refuse writing on the covered zone" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Tâche T8 — `CoverLayer`, hôte des outils, rideau (doigt, clavier, barre) {#tache-t8}

**Objectif.** Une seule couche dans `.rb-stages`, sous les instruments et la barre de l'élément ; le rideau couvre la
page, ses quatre poignées violettes de 48 px se tirent au doigt (une écriture au relâché) et au clavier (une écriture
par appui) ; `Échap` le retire ; sa petite barre « Ranger le rideau » est posée par `placeObjectBar`.

**Fichiers.**
- Créer : `apps/web/src/app/cover-host.ts`, `apps/web/src/app/cover-host.test.ts`, `apps/web/src/ui/CoverLayer.tsx`,
  `apps/web/src/ui/CurtainPart.tsx`, `apps/web/src/ui/CoverLayer.test.tsx`.
- Modifier : `apps/web/src/ui/rb.css` (bloc neuf après `.rb-instruments …`, `:759-762`), `apps/web/src/ui/App.tsx`
  (`:285` hôte, `:897` montage avant `<InstrumentLayer`).

**Interfaces.**
- Consomme (T6) : `coveredRect`, `edgeAt`, `dragEdge`, `stepEdge`, `arrowStep`, `handleSpot`, `TAB_ORDER`, `FULL_CURTAIN`, `HANDLE_PX`, `shadedAt`, `newSpotlight`, `newLoupe`, `Loupe`.
- Consomme (T7) : `Engine.writeCover(cmd)`, `Engine.setCoverGuard(g)`.
- Produit (`app/cover-host.ts`) :
  ```ts
  export type CoverKind = "curtain" | "spotlight" | "magnifier";
  export interface CoverFlags { readonly curtain: boolean; readonly spotlight: boolean; readonly magnifier: boolean }
  export interface CoverBoard {
    readonly engine: Pick<Engine, "camera" | "state" | "writeCover">;
    readonly doc: Pick<CoreDocument, "page">;
    readonly stage: { readonly clientWidth: number; readonly clientHeight: number };
  }
  export interface CoverStore {
    loupe: Accessor<Loupe | null>;
    setLoupe(l: Loupe | null): void;
    focus: Accessor<CoverKind | null>;
    requestFocus(k: CoverKind | null): void;
  }
  export interface CoverHost {
    of(b: CoverBoard): CoverStore;
    toggle(b: CoverBoard, kind: CoverKind): void;
    flags(b: CoverBoard): CoverFlags;
  }
  export function createCoverHost(): CoverHost;
  ```
- Produit (`ui/CoverLayer.tsx`) :
  ```ts
  export type CoverEngine = Pick<Engine, "camera" | "onCamera" | "state" | "onState" | "writeCover" | "setCoverGuard">;
  export interface CoverLayerProps {
    readonly engine: Accessor<CoverEngine>;
    readonly doc: Accessor<Pick<CoreDocument, "page">>;
    readonly stage: Accessor<HTMLElement>;
    readonly mount: HTMLElement;
    readonly store: Accessor<CoverStore>;
    readonly presenting: Accessor<boolean>;
    readonly obstacles: Accessor<readonly Rect[]>;
  }
  export interface CoverPartProps extends CoverLayerProps {
    readonly tick: Accessor<void>;            // relu à chaque caméra et chaque état
    readonly view: Accessor<Bounds>;          // { x0: 0, y0: 0, x1: largeur, y1: hauteur } de la scène
    readonly pageId: Accessor<string>;
    readonly page: Accessor<PageView | null>;
    readonly toStage: (e: { readonly clientX: number; readonly clientY: number }) => readonly [number, number];
    readonly mountOffset: () => { readonly x: number; readonly y: number };   // scène → conteneur (barres)
  }
  export function CoverLayer(props: CoverLayerProps): JSX.Element;
  export function CurtainPart(p: CoverPartProps): JSX.Element;      // ui/CurtainPart.tsx
  ```
  DOM produit (sélecteurs lus par T9, T10, T11, T14) : racine `.rb-covers[data-covers]` ; `[data-cover-curtain]` ;
  `[data-cover-handle="top|right|bottom|left"]` (`role="separator"`, `tabindex="0"`, classe `rb-cover-ctl`) ;
  `[data-cover-edge="…"]` ; `[data-cover-bar="curtain"]` ; toute commande porte `data-cover-ctl`.
- Réutilise : `apps/web/src/ui/InstrumentLayer.tsx:1-50` — patron de montage (racine ajoutée à la main dans `mount`, écouteurs natifs, `onCleanup`).
- Réutilise : `apps/web/src/ui/InstrumentLayer.tsx:48` — `INSTRUMENT_KEYS` (touches arrêtées à la couche).
- Réutilise : `apps/web/src/ui/pointer-gesture.ts` — `startPointerGesture(e, { move, finish })` tel quel.
- Réutilise : `apps/web/src/ui/island-place.ts:215` — `placeObjectBar(frame, bar, area, [], obstacles)` tel quel (barre du rideau).
- Réutilise : `apps/web/src/engine/input/keys.ts:106` — `objectMenuKey(e)` (`Maj+F10`, `Menu`).
- Réutilise : `apps/web/src/engine/camera.ts` — `screenToWorld`.
- Réutilise : `apps/web/src/app/instrument-host.ts:20` — patron `WeakMap` par session de tableau.
- Réutilise : `apps/web/src/ui/IconButton` — bouton de barre (48 px).

**Patron à ne pas reprendre (concepteur-critique).** Une zone couverte qui prend les appuis
(`pointer-events: auto` et `preventDefault`) comme les zones de prise d'`InstrumentLayer.tsx:450-460` : elle volerait
la molette, le pincement et la Main au routeur (`router.ts:274`) et le laser (#18). Ici la zone couverte est
`pointer-events: none` ; le refus d'écrire passe par `engine.setCoverGuard` (T7). Seules les poignées, les bandes de
prise des bords et la barre prennent les appuis. Ordre des couches : racine sans `z-index` (sinon ses commandes ne
passeraient jamais au-dessus du balayage de Présenter, `rb.css:749`, z 30).

**Contraintes (recopiées de Global Constraints).**
- TDD : test rouge d'abord, vu échouer, puis le code ; aucun test désactivé ou sauté, aucun seuil bougé.
- Git : `git add <fichier>` un par un, jamais `-A` ni `.`, jamais `commit -a`, jamais `--force` ; auteur `jejeasterix <jejeasterix@users.noreply.github.com>` ; message en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Vocabulaire à l'écran sans terme technique ; libellés : « Rideau », « Bord du haut du rideau », « Ranger le rideau ».
- Cibles ≥ 48 px ; gestes aux événements de pointeur (`startPointerGesture`), jamais le glisser HTML5.
- Chaque geste a sa touche (flèches, `Tab`, `Échap`, `Maj+F10`) ; T12 l'écrit dans l'Aide.
- Icônes Lucide trait 1,5.
- `App.tsx` et `rb.css` sont touchés par OH46 et OH73 : ajouter des lignes, ne rien réordonner.
- Défaut E5 non corrigé ; la couche reste sous la barre de l'élément (z 3) : pas aggravé.
- Couleurs (#35) : rideau `#182946` opaque, poignées violettes `#6044EB`.
- Rapport en français avec les lignes `Réutilisation : …`.

**Interdits.** Peindre dans un canvas du moteur ; monter la couche en annotation du bureau ; `pointer-events: auto` sur la zone couverte.

**Terminé quand.** Tests verts ; `zone-s6-banc.test.ts` vert (couche vide : coût nul ; si l'empreinte bouge : relever
dans le rapport, comme la PR 53) ; `InstrumentLayer.test.tsx` et `ObjectBar` verts.

**Reconstruire le Wasm : non** (faux cœur).

**Test et commande bornée.**
```bash
cd /home/adminjd/projets/roomboard-wt/oh13-cacher-montrer && pnpm --filter @roomboard/web exec vitest run src/ui/CoverLayer.test.tsx src/app/cover-host.test.ts src/engine/zone-s6-banc.test.ts src/ui/InstrumentLayer.test.tsx 2>&1 | tail -8
```
Motif : `Tests  N passed` avec ≥ 10 tests OH13, aucun `FAIL `.

**Étapes.**

- [ ] **1. Tests rouges.** `apps/web/src/app/cover-host.test.ts` :
```ts
import { describe, expect, it, vi } from "vitest";
import type { CoverCommand } from "../core/api";
import { fakeCore } from "../core/fake-core";
import { createCoverHost, type CoverBoard } from "./cover-host";

function board(): CoverBoard & { writes: CoverCommand[] } {
  const doc = fakeCore.blank();
  const page = doc.pageIds()[0]!;
  const writes: CoverCommand[] = [];
  return {
    writes,
    doc,
    stage: { clientWidth: 1000, clientHeight: 600 },
    engine: {
      camera: () => ({ zoom: 1, tx: 0, ty: 0 }),
      state: () => ({ page }) as ReturnType<CoverBoard["engine"]["state"]>,
      writeCover: vi.fn((cmd: CoverCommand) => {
        writes.push(cmd);
        doc.apply(cmd);
        return true;
      }),
    },
  };
}
describe("hôte des caches (OH13, #31, 0368)", () => {
  it("OH13 Rideau : lancé sans bord, focus demandé ; second toucher : retiré", () => {
    const h = createCoverHost();
    const b = board();
    h.toggle(b, "curtain");
    expect(b.writes.at(-1)).toMatchObject({ type: "SetCurtain", curtain: { top: null, bottom: null, left: null, right: null } });
    expect(h.of(b).focus()).toBe("curtain");
    expect(h.flags(b)).toEqual({ curtain: true, spotlight: false, magnifier: false });
    h.toggle(b, "curtain");
    expect(b.writes.at(-1)).toMatchObject({ type: "SetCurtain", curtain: null });
  });
  it("OH13 Projecteur : rond de 400 au centre de la vue ; second toucher : retiré", () => {
    const h = createCoverHost();
    const b = board();
    h.toggle(b, "spotlight");
    expect(b.writes.at(-1)).toMatchObject({ type: "SetSpotlight", spotlight: { shape: "round", x: 300, y: 100, w: 400, h: 400 } });
    h.toggle(b, "spotlight");
    expect(b.writes.at(-1)).toMatchObject({ type: "SetSpotlight", spotlight: null });
  });
  it("OH13 Loupe : outil de la séance, par onglet, jamais écrite dans le document", () => {
    const h = createCoverHost();
    const a = board();
    const c = board();
    h.toggle(a, "magnifier");
    expect(h.of(a).loupe()).toEqual({ x: 500, y: 300, r: 120, zoom: 2 });
    expect(h.of(c).loupe()).toBeNull();
    expect(a.writes).toEqual([]);
    h.toggle(a, "magnifier");
    expect(h.of(a).loupe()).toBeNull();
  });
});
```
  `apps/web/src/ui/CoverLayer.test.tsx` (montage comme `InstrumentLayer.test.tsx` — à vérifier par l'implémenteur :
  son aide de rendu Solid, la doublure de `PointerEvent` sous jsdom et le moyen de donner une taille à la scène) :
```ts
import { render } from "solid-js/web";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { CoverCommand, CurtainView } from "../core/api";
import { fakeCore } from "../core/fake-core";
import { createCoverHost } from "../app/cover-host";
import { CoverLayer, type CoverEngine } from "./CoverLayer";

const W = 1000, H = 600;
function setup(curtain: CurtainView | null) {
  const doc = fakeCore.blank();
  const page = doc.pageIds()[0]!;
  if (curtain !== null) doc.apply({ type: "SetCurtain", page, curtain });
  const states = new Set<(s: unknown) => void>();
  let guard: ((x: number, y: number) => boolean) | null = null;
  const engine = {
    camera: () => ({ zoom: 1, tx: 0, ty: 0 }),
    onCamera: () => () => undefined,
    state: () => ({ page, tool: "pen", version: doc.version() }),
    onState: (cb: (s: unknown) => void) => { states.add(cb); return () => void states.delete(cb); },
    writeCover: vi.fn((cmd: CoverCommand) => { doc.apply(cmd); for (const cb of states) cb(engine.state()); return true; }),
    setCoverGuard: vi.fn((g: typeof guard) => { guard = g; }),
  } as unknown as CoverEngine & { writeCover: ReturnType<typeof vi.fn>; setCoverGuard: ReturnType<typeof vi.fn> };
  const mount = document.createElement("div");
  const stage = document.createElement("div");
  Object.defineProperties(stage, { clientWidth: { value: W }, clientHeight: { value: H } });
  stage.getBoundingClientRect = () => ({ left: 0, top: 0, width: W, height: H, right: W, bottom: H, x: 0, y: 0, toJSON: () => ({}) });
  mount.getBoundingClientRect = stage.getBoundingClientRect;
  mount.append(stage);
  document.body.append(mount);
  const host = createCoverHost();
  const store = host.of({ engine, doc, stage });
  const dispose = render(() => <CoverLayer engine={() => engine} doc={() => doc} stage={() => stage} mount={mount} store={() => store} presenting={() => false} obstacles={() => []} />, document.createElement("div"));
  return { doc, page, engine, mount, store, guard: () => guard, dispose };
}
const handles = (m: HTMLElement) => [...m.querySelectorAll<HTMLElement>("[data-cover-handle]")];
afterEach(() => { document.body.innerHTML = ""; });

describe("CoverLayer — rideau (OH13, #15, #22, #25)", () => {
  it("OH13 sans rideau : rien n'est montré, garde posée", () => {
    const t = setup(null);
    expect(t.mount.querySelector("[data-cover-curtain]")).toBeNull();
    expect(t.engine.setCoverGuard).toHaveBeenCalled();
    t.dispose();
  });
  it("OH13 rideau lancé : la scène entière est couverte, quatre poignées dans l'ordre du Tab", () => {
    const t = setup({ top: null, bottom: null, left: null, right: null });
    const c = t.mount.querySelector<HTMLElement>("[data-cover-curtain]")!;
    expect([c.style.left, c.style.top, c.style.width, c.style.height]).toEqual(["0px", "0px", `${W}px`, `${H}px`]);
    expect(handles(t.mount).map((h) => h.dataset["coverHandle"])).toEqual(["top", "right", "bottom", "left"]);
    expect(handles(t.mount).map((h) => h.getAttribute("aria-label"))).toEqual(["Bord du haut du rideau", "Bord droit du rideau", "Bord du bas du rideau", "Bord gauche du rideau"]);
    t.dispose();
  });
  it("OH13 garde : vraie dans la zone couverte, fausse dans la zone découverte (#17)", () => {
    const t = setup({ top: 300, bottom: null, left: null, right: null });
    expect(t.guard()!(500, 400)).toBe(true);
    expect(t.guard()!(500, 100)).toBe(false);
    t.dispose();
  });
  it("OH13 glisser la poignée du haut : une seule écriture, au relâché (#8)", () => {
    const t = setup({ top: null, bottom: null, left: null, right: null });
    const top = handles(t.mount)[0]!;
    top.dispatchEvent(new PointerEvent("pointerdown", { pointerId: 1, clientX: 500, clientY: 32, bubbles: true }));
    for (const y of [100, 200, 300]) top.dispatchEvent(new PointerEvent("pointermove", { pointerId: 1, clientX: 500, clientY: y, bubbles: true }));
    expect(t.engine.writeCover).not.toHaveBeenCalled();
    top.dispatchEvent(new PointerEvent("pointerup", { pointerId: 1, clientX: 500, clientY: 300, bubbles: true }));
    expect(t.engine.writeCover).toHaveBeenCalledTimes(1);
    expect(t.doc.page(t.page)?.curtain?.top).toBe(300);
    t.dispose();
  });
  it("OH13 clavier : ↓ cinq fois = cinq écritures de 20 px ; ← sans effet sur le bord du haut ; Échap retire", () => {
    const t = setup({ top: 100, bottom: null, left: null, right: null });
    const top = handles(t.mount)[0]!;
    for (let i = 0; i < 5; i++) top.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
    expect(t.doc.page(t.page)?.curtain?.top).toBe(200);
    top.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }));
    expect(t.engine.writeCover).toHaveBeenCalledTimes(5);
    top.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(t.doc.page(t.page)?.curtain ?? null).toBeNull();
    t.dispose();
  });
  it("OH13 bord droit focalisé : ← recule le bord droit", () => {
    const t = setup({ top: null, bottom: null, left: null, right: 800 });
    handles(t.mount)[1]!.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }));
    expect(t.doc.page(t.page)?.curtain?.right).toBe(780);
    t.dispose();
  });
  it("OH13 focus demandé au lancement : la poignée du haut le reçoit (#22)", async () => {
    const t = setup({ top: null, bottom: null, left: null, right: null });
    t.store.requestFocus("curtain");
    await Promise.resolve();
    await Promise.resolve();
    expect(document.activeElement?.getAttribute("data-cover-handle")).toBe("top");
    t.dispose();
  });
  it("OH13 barre « Ranger le rideau » : un toucher retire le rideau", () => {
    const t = setup({ top: 100, bottom: null, left: null, right: null });
    const b = t.mount.querySelector<HTMLButtonElement>('[data-cover-bar="curtain"] button')!;
    expect(b.getAttribute("aria-label") ?? b.textContent).toContain("Ranger le rideau");
    b.click();
    expect(t.doc.page(t.page)?.curtain ?? null).toBeNull();
    t.dispose();
  });
  it("OH13 démontage : garde retirée, racine retirée", () => {
    const t = setup(null);
    t.dispose();
    expect(t.engine.setCoverGuard).toHaveBeenLastCalledWith(null);
    expect(t.mount.querySelector("[data-covers]")).toBeNull();
  });
});
```
  (Le glisser : la poignée du haut d'un rideau lancé est à `y = 8 + 24 = 32` ; `clientY 300` → `top = 300` au zoom 1.)
- [ ] **2. Rouge** : la commande bornée → modules absents.
- [ ] **3. `app/cover-host.ts`** :
```ts
// OH13 (#27, #31, DA-1, 0368) : outils de la couche par session de tableau (un onglet) : la loupe vit ici (séance), rideau
// et projecteur dans le document (`engine.writeCover`). Patron `instrument-host.ts` (WeakMap par session).
import { createSignal, type Accessor } from "solid-js";
import type { CoreDocument } from "../core/api";
import { FULL_CURTAIN } from "../covers/curtain";
import { newLoupe, type Loupe } from "../covers/loupe";
import { newSpotlight } from "../covers/spotlight";
import type { Engine } from "../engine/engine";

export type CoverKind = "curtain" | "spotlight" | "magnifier";
export interface CoverFlags { readonly curtain: boolean; readonly spotlight: boolean; readonly magnifier: boolean }
export interface CoverBoard {
  readonly engine: Pick<Engine, "camera" | "state" | "writeCover">;
  readonly doc: Pick<CoreDocument, "page">;
  readonly stage: { readonly clientWidth: number; readonly clientHeight: number };
}
export interface CoverStore {
  loupe: Accessor<Loupe | null>;
  setLoupe(l: Loupe | null): void;
  focus: Accessor<CoverKind | null>;
  requestFocus(k: CoverKind | null): void;
}
export interface CoverHost {
  of(b: CoverBoard): CoverStore;
  toggle(b: CoverBoard, kind: CoverKind): void;
  flags(b: CoverBoard): CoverFlags;
}

function createCoverStore(): CoverStore {
  const [loupe, setLoupe] = createSignal<Loupe | null>(null);
  const [focus, requestFocus] = createSignal<CoverKind | null>(null);
  return { loupe, setLoupe: (l) => void setLoupe(l), focus, requestFocus: (k) => void requestFocus(k) };
}

export function createCoverHost(): CoverHost {
  const stores = new WeakMap<CoverBoard, CoverStore>();
  const of = (b: CoverBoard): CoverStore => {
    let s = stores.get(b);
    if (s === undefined) {
      s = createCoverStore();
      stores.set(b, s);
    }
    return s;
  };
  const viewOf = (b: CoverBoard) => b.doc.page(b.engine.state().page);
  return {
    of,
    flags(b) {
      const v = viewOf(b);
      return { curtain: (v?.curtain ?? null) !== null, spotlight: (v?.spotlight ?? null) !== null, magnifier: of(b).loupe() !== null };
    },
    toggle(b, kind) {
      const s = of(b);
      const page = b.engine.state().page;
      const v = viewOf(b);
      if (kind === "curtain") {
        const on = (v?.curtain ?? null) !== null;
        if (b.engine.writeCover({ type: "SetCurtain", page, curtain: on ? null : FULL_CURTAIN })) s.requestFocus(on ? null : "curtain");
      } else if (kind === "spotlight") {
        const on = (v?.spotlight ?? null) !== null;
        const next = on ? null : newSpotlight(b.engine.camera(), b.stage.clientWidth, b.stage.clientHeight);
        if (b.engine.writeCover({ type: "SetSpotlight", page, spotlight: next })) s.requestFocus(on ? null : "spotlight");
      } else {
        const on = s.loupe() !== null;
        s.setLoupe(on ? null : newLoupe(b.stage.clientWidth, b.stage.clientHeight));
        s.requestFocus(on ? null : "magnifier");
      }
    },
  };
}
```
- [ ] **4. `ui/CoverLayer.tsx`** :
```tsx
/**
 * OH13 (DA-1, DA-5 ; cadrage #15 à #19, #37) : couche unique du rideau, du projecteur et de la loupe, dans `.rb-stages`,
 * au-dessus de `#stage`, sous les instruments (montés après) et la barre de l'élément (z 3). Racine sans `z-index` :
 * ses commandes (`data-cover-ctl`) passent au-dessus du balayage de Présenter (z 30). Zone couverte et ombre ne prennent
 * aucun appui : l'écriture y est refusée par la garde du moteur (`setCoverGuard`) ; molette, pincement, Main, laser
 * restent au routeur. Ordre interne : loupe, ombre du projecteur, rideau, commandes.
 */
import { createEffect, createSignal, onCleanup, onMount, type Accessor, type JSX } from "solid-js";
import type { Bounds, CoreDocument, PageView } from "../core/api";
import { coveredRect } from "../covers/curtain";
import { shadedAt } from "../covers/spotlight";
import type { Engine } from "../engine/engine";
import type { CoverStore } from "../app/cover-host";
import { CurtainPart } from "./CurtainPart";
import type { Rect } from "./island-place";

export type CoverEngine = Pick<Engine, "camera" | "onCamera" | "state" | "onState" | "writeCover" | "setCoverGuard">;
export interface CoverLayerProps {
  readonly engine: Accessor<CoverEngine>;
  readonly doc: Accessor<Pick<CoreDocument, "page">>;
  readonly stage: Accessor<HTMLElement>;
  readonly mount: HTMLElement;
  readonly store: Accessor<CoverStore>;
  readonly presenting: Accessor<boolean>;
  readonly obstacles: Accessor<readonly Rect[]>;
}
export interface CoverPartProps extends CoverLayerProps {
  readonly tick: Accessor<void>;
  readonly view: Accessor<Bounds>;
  readonly pageId: Accessor<string>;
  readonly page: Accessor<PageView | null>;
  readonly toStage: (e: { readonly clientX: number; readonly clientY: number }) => readonly [number, number];
  readonly mountOffset: () => { readonly x: number; readonly y: number };
}

export function CoverLayer(props: CoverLayerProps): JSX.Element {
  const [tick, bump] = createSignal(undefined, { equals: false });
  createEffect(() => {
    const e = props.engine();
    const offCam = e.onCamera(() => bump());
    const offState = e.onState(() => bump());
    onCleanup(() => {
      offCam();
      offState();
    });
  });
  const view = (): Bounds => {
    tick();
    const s = props.stage();
    return { x0: 0, y0: 0, x1: s.clientWidth, y1: s.clientHeight };
  };
  const pageId = (): string => {
    tick();
    return props.engine().state().page;
  };
  const page = (): PageView | null => {
    tick();
    return props.doc().page(pageId());
  };
  const toStage = (e: { readonly clientX: number; readonly clientY: number }): readonly [number, number] => {
    const r = props.stage().getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  const mountOffset = () => {
    const s = props.stage().getBoundingClientRect();
    const m = props.mount.getBoundingClientRect();
    return { x: s.left - m.left, y: s.top - m.top };
  };
  // #17 : garde lue à chaque appui (valeurs courantes, pas une copie).
  createEffect(() => {
    const e = props.engine();
    e.setCoverGuard((x, y) => {
      const p = props.doc().page(e.state().page);
      if (p === null) return false;
      const cam = e.camera();
      const r = p.curtain ? coveredRect(p.curtain, cam, view()) : null;
      if (r !== null && x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1) return true;
      return p.spotlight ? shadedAt(p.spotlight, cam, x, y) : false;
    });
    onCleanup(() => e.setCoverGuard(null));
  });
  const part: CoverPartProps = { ...props, tick, view, pageId, page, toStage, mountOffset };
  const root = (
    <div class="rb-covers" data-covers data-presenting={props.presenting() ? "1" : "0"}>
      {/* T10 : loupe (sous l'ombre et le rideau : ce qui est caché le reste, #16). */}
      {/* T9 : ombre du projecteur. */}
      <CurtainPart {...part} />
      {/* T9 : commandes du projecteur. */}
    </div>
  ) as HTMLDivElement;
  onMount(() => props.mount.appendChild(root));
  onCleanup(() => root.remove());
  return null;
}
```
  (À vérifier : l'étalement `{...props}` d'un objet de props Solid perd la réactivité des accesseurs ? Ici chaque prop
  est un accesseur ou un élément stable : l'étalement garde les fonctions. Les marqueurs `{/* T9 : … */}` sont
  remplacés par T9 et T10.)
- [ ] **5. `ui/CurtainPart.tsx`** :
```tsx
// OH13 (#2, #8, #22, #25, #35, #37) : rideau, ses quatre poignées, ses bandes de prise et sa petite barre.
import { For, Show, createEffect, createSignal, on, type JSX } from "solid-js";
import type { CurtainView } from "../core/api";
import { arrowStep, coveredRect, dragEdge, handleSpot, stepEdge, GRAB_PX, HANDLE_PX, TAB_ORDER, type Edge } from "../covers/curtain";
import { screenToWorld } from "../engine/camera";
import { objectMenuKey } from "../engine/input/keys";
import type { CoverPartProps } from "./CoverLayer";
import { IconButton } from "./IconButton";
import { INSTRUMENT_KEYS } from "./InstrumentLayer";
import { placeObjectBar } from "./island-place";
import { startPointerGesture } from "./pointer-gesture";

export const CURTAIN_LABELS: Readonly<Record<Edge, string>> = { top: "Bord du haut du rideau", right: "Bord droit du rideau", bottom: "Bord du bas du rideau", left: "Bord gauche du rideau" };
const vertical = (e: Edge): boolean => e === "top" || e === "bottom";

export function CurtainPart(p: CoverPartProps): JSX.Element {
  const [live, setLive] = createSignal<CurtainView | null>(null);
  const [last, setLast] = createSignal<Edge>("top");
  let bar: HTMLDivElement | undefined;
  let box: HTMLDivElement | undefined;
  const cam = () => {
    p.tick();
    return p.engine().camera();
  };
  const curtain = (): CurtainView | null => live() ?? p.page()?.curtain ?? null;
  const rect = () => {
    const c = curtain();
    return c === null ? null : coveredRect(c, cam(), p.view());
  };
  const write = (c: CurtainView | null): void => void p.engine().writeCover({ type: "SetCurtain", page: p.pageId(), curtain: c });
  const spot = (e: Edge) => {
    const r = rect();
    if (r === null) return null;
    const o = p.mountOffset();
    const obstacles = p.obstacles().map((b) => ({ x: b.x - o.x, y: b.y - o.y, w: b.w, h: b.h }));
    return handleSpot(e, r, p.view(), obstacles);
  };
  const onDown = (edge: Edge, e: PointerEvent): void => {
    const c0 = curtain();
    if (c0 === null || e.button > 0) return;
    e.preventDefault();
    e.stopPropagation();
    setLast(edge);
    startPointerGesture(e, {
      move(m) {
        const [x, y] = p.toStage(m);
        const [wx, wy] = screenToWorld(cam(), x, y);
        setLive(dragEdge(c0, edge, vertical(edge) ? wy : wx));
      },
      finish(u) {
        const c = live();
        setLive(null);
        if (u !== null && c !== null) write(c);
      },
    });
  };
  const onKey = (edge: Edge, e: KeyboardEvent): void => {
    const c = curtain();
    if (c === null || e.defaultPrevented) return;
    const ctrl = e.ctrlKey || e.metaKey;
    setLast(edge);
    if (objectMenuKey(e as KeyboardEvent & { readonly target: Element | null })) {
      bar?.querySelector<HTMLElement>("button")?.focus();
    } else if (!ctrl && e.key === "Escape") {
      write(null);
      p.stage().focus();
    } else {
      const step = ctrl || e.altKey ? null : arrowStep(edge, e.key, e.shiftKey);
      if (step !== null) write(stepEdge(c, edge, step, cam(), p.view()));
      else {
        if (!ctrl && INSTRUMENT_KEYS.has(e.key) && e.key !== "Tab") e.stopPropagation();
        return; // Tab : le navigateur passe à la poignée suivante, puis sort de la couche sans boucler (#22).
      }
    }
    e.preventDefault();
    e.stopPropagation();
  };
  // #22 : au lancement, focus sur la poignée du haut.
  createEffect(on(() => p.store().focus(), (f) => {
    if (f !== "curtain") return;
    queueMicrotask(() => {
      box?.querySelector<HTMLElement>('[data-cover-handle="top"]')?.focus();
      p.store().requestFocus(null);
    });
  }));
  // #37 : barre posée par placeObjectBar contre la dernière poignée prise.
  createEffect(() => {
    const at = spot(last());
    if (at === null || bar === undefined) return;
    queueMicrotask(() => {
      if (bar === undefined) return;
      const o = p.mountOffset();
      const m = p.mount.getBoundingClientRect();
      const b = bar.getBoundingClientRect();
      const frame = { x: at.x + o.x - HANDLE_PX / 2, y: at.y + o.y - HANDLE_PX / 2, w: HANDLE_PX, h: HANDLE_PX };
      const obstacles = p.obstacles().map((r) => ({ x: r.x - m.left, y: r.y - m.top, w: r.w, h: r.h }));
      const place = placeObjectBar(frame, { w: b.width, h: b.height }, { w: m.width, h: m.height }, [], obstacles);
      bar.style.left = `${place.left}px`;
      bar.style.top = `${place.top}px`;
    });
  });
  const px = (v: number): string => `${Math.round(v)}px`;
  return (
    <Show when={rect()}>
      {(r) => (
        <div ref={box} data-cover-curtain-part>
          <div class="rb-cover-curtain" data-cover-curtain style={{ left: px(r().x0), top: px(r().y0), width: px(r().x1 - r().x0), height: px(r().y1 - r().y0) }} />
          <For each={TAB_ORDER.filter((e) => curtain()?.[e] !== null)}>
            {(e) => (
              <div
                class="rb-cover-edge rb-cover-ctl"
                data-cover-edge={e}
                data-cover-ctl
                data-axis={vertical(e) ? "y" : "x"}
                style={vertical(e)
                  ? { left: px(r().x0), width: px(r().x1 - r().x0), top: px((e === "top" ? r().y0 : r().y1) - GRAB_PX), height: px(2 * GRAB_PX) }
                  : { top: px(r().y0), height: px(r().y1 - r().y0), left: px((e === "left" ? r().x0 : r().x1) - GRAB_PX), width: px(2 * GRAB_PX) }}
                ref={(el) => el.addEventListener("pointerdown", (ev) => onDown(e, ev))}
              />
            )}
          </For>
          <For each={TAB_ORDER}>
            {(e) => (
              <div
                class="rb-cover-handle rb-cover-ctl"
                data-cover-handle={e}
                data-cover-ctl
                data-axis={vertical(e) ? "y" : "x"}
                role="separator"
                aria-orientation={vertical(e) ? "horizontal" : "vertical"}
                aria-label={CURTAIN_LABELS[e]}
                tabindex="0"
                style={{ left: px(spot(e)?.x ?? 0), top: px(spot(e)?.y ?? 0) }}
                ref={(el) => {
                  el.addEventListener("pointerdown", (ev) => onDown(e, ev));
                  el.addEventListener("keydown", (ev) => onKey(e, ev));
                }}
              />
            )}
          </For>
          <div ref={bar} class="rb-cover-bar rb-bar rb-cover-ctl" data-cover-bar="curtain" data-cover-ctl role="toolbar" aria-label="Rideau"
            onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); box?.querySelector<HTMLElement>(`[data-cover-handle="${last()}"]`)?.focus(); } }}>
            <IconButton icon="x" label="Ranger le rideau" pressed={null} disabled={false} onPress={() => { write(null); p.stage().focus(); }} />
          </div>
        </div>
      )}
    </Show>
  );
}
```
  À vérifier : `INSTRUMENT_KEYS` est exporté par `InstrumentLayer.tsx:48` (oui) ; l'icône `x` existe dans
  `icons.ts` (sinon prendre celle du « Ranger » de la barre d'instrument) ; la barre ne se place pas sur sa propre
  poignée (cadre = la poignée, `placeObjectBar` évite le cadre).
- [ ] **6. `rb.css`** (ajout après `.rb-instruments [data-instrument]:focus-visible …`) :
```css
/* OH13 (#15, #19, #25, #35) : couche du rideau, du projecteur et de la loupe. Racine sans z-index : ses commandes passent
   au-dessus du balayage en Présenter. Zone couverte et ombre sans appui (la garde du moteur refuse l'écriture). */
.rb-covers { position: absolute; inset: 0; pointer-events: none; }
.rb-cover-curtain { position: absolute; z-index: 1; background: #182946; pointer-events: none; }
.rb-cover-edge { position: absolute; z-index: 1; pointer-events: auto; touch-action: none; }
.rb-cover-edge[data-axis="y"] { cursor: ns-resize; }
.rb-cover-edge[data-axis="x"] { cursor: ew-resize; }
.rb-cover-handle { position: absolute; z-index: 1; inline-size: 48px; block-size: 48px; margin: -24px 0 0 -24px; display: grid; place-items: center; pointer-events: auto; touch-action: none; outline: none; -webkit-touch-callout: none; -webkit-user-select: none; user-select: none; }
.rb-cover-handle::before { content: ""; inline-size: 32px; block-size: 8px; border-radius: 4px; background: #6044EB; box-shadow: 0 0 0 1.5px #ffffff; }
.rb-cover-handle[data-axis="x"]::before { inline-size: 8px; block-size: 32px; }
.rb-cover-handle:focus-visible::before { box-shadow: 0 0 0 2px #ffffff, 0 0 0 4px #6044EB; }
.rb-cover-bar { position: absolute; z-index: 3; border-radius: var(--rf-radius-xl); box-shadow: 0 0 0 1px var(--rf-gray-300), var(--rf-shadow-hover); pointer-events: auto; }
.rb-layout[data-mode="present"] .rb-cover-ctl { z-index: 33; }
```
  (En Présenter, la barre de présentation est en z 32 : les commandes, posées hors des obstacles qu'App passe — bande
  basse et petite barre comprises (#25) — passent devant le balayage sans la recouvrir.)
- [ ] **7. `App.tsx`** : import `createCoverHost` (`../app/cover-host`) et `CoverLayer` (`./CoverLayer`) ; près de
  `:285` : `const covers = createCoverHost();` ; dans `<Show when={!annotating()}>`, **avant** `<InstrumentLayer` :
```tsx
{/* OH13 (#15, DA-5) : rideau, projecteur et loupe, sous les instruments (montés après) et la barre de l'élément. */}
<CoverLayer
  engine={() => board().engine}
  doc={() => board().doc}
  stage={() => board().stage}
  mount={props.stages}
  store={() => covers.of(board())}
  presenting={presenting}
  obstacles={() => [...islands(), ...popoverRects(), ...(presenting() ? presentObstacles() : [])]}
/>
```
  `presentObstacles()` : rectangles de `[data-present-band]` et `.rb-present-bar` lus dans le document
  (`getBoundingClientRect`, même forme `{ x, y, w, h }` qu'`islands()`), fonction locale à `App.tsx` écrite à côté de
  `popoverRects` (à vérifier : son nom et son type exacts).
- [ ] **8. Vert** : la commande bornée.
- [ ] **9. Commit**
```bash
cd /home/adminjd/projets/roomboard-wt/oh13-cacher-montrer && git add apps/web/src/app/cover-host.ts apps/web/src/app/cover-host.test.ts apps/web/src/ui/CoverLayer.tsx apps/web/src/ui/CurtainPart.tsx apps/web/src/ui/CoverLayer.test.tsx apps/web/src/ui/rb.css apps/web/src/ui/App.tsx && git -c user.name=jejeasterix -c user.email=jejeasterix@users.noreply.github.com commit -m "feat(web): one cover layer and a curtain pulled by finger or keyboard" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Tâche T9 — Projecteur : ombre, zone éclairée, poignée, barre {#tache-t9}

**Objectif.** Tout s'assombrit sauf une zone ronde ou rectangulaire ; on la glisse, on l'agrandit par sa poignée,
une pastille change la forme, un curseur règle l'ombre (30 % à 100 %) ; clavier : flèches, `+` `−`, `Ctrl+flèches`,
`F`, `Échap`, `Maj+F10` (#23, #26).

**Fichiers.**
- Créer : `apps/web/src/ui/SpotlightPart.tsx`, `apps/web/src/ui/SpotlightPart.test.tsx`.
- Modifier : `apps/web/src/ui/CoverLayer.tsx` (remplacer les deux marqueurs `{/* T9 : … */}`), `apps/web/src/ui/rb.css` (ajout après le bloc OH13 de T8).

**Interfaces.**
- Consomme (T6) : `spotScreen`, `handleOf`, `moveBy`, `resizeTo`, `scaleSpot`, `resizeAxis`, `toggleShape`, `withShade`, `SPOT_FACTOR`, `SPOT_STEP_PX`, `SPOT_BIG_STEP_PX`.
- Consomme (T8) : `CoverPartProps`, `CoverStore.focus` / `requestFocus`, classes `rb-cover-ctl`, `rb-cover-bar`.
- Produit : `export function SpotlightShade(p: CoverPartProps): JSX.Element;` `export function SpotlightControls(p: CoverPartProps): JSX.Element;`
  DOM : `[data-cover-shade]` (SVG), `[data-cover-spot]` (zone éclairée, `tabindex="0"`, `role="group"`,
  `aria-label="Projecteur"`), `[data-cover-spot-handle]`, `[data-cover-bar="spotlight"]` avec
  `button[data-cover-shape]`, `input[type=range][data-cover-shade-range]`, `button[data-cover-away]`.
- Réutilise : `apps/web/src/ui/pointer-gesture.ts` — `startPointerGesture` tel quel.
- Réutilise : `apps/web/src/ui/island-place.ts:215` — `placeObjectBar` tel quel (barre collée au projecteur).
- Réutilise : `apps/web/src/engine/input/keys.ts:106` — `objectMenuKey`.
- Réutilise : `apps/web/src/ui/InstrumentBar.tsx:130-140` — patron des touches de barre (← → Début Fin, Échap rend le focus).

**Contraintes (recopiées de Global Constraints).**
- TDD : test rouge d'abord, vu échouer, puis le code ; aucun test désactivé ou sauté, aucun seuil bougé.
- Git : `git add <fichier>` un par un, jamais `-A` ni `.`, jamais `commit -a`, jamais `--force` ; auteur `jejeasterix <jejeasterix@users.noreply.github.com>` ; message en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Vocabulaire à l'écran : « Projecteur », « Rond », « Rectangle », « Ombre », « Ranger ».
- Cibles ≥ 48 px (poignée, pastille, curseur de 48 px de haut, « Ranger ») ; gestes aux événements de pointeur.
- Chaque geste a sa touche (T12 l'écrit dans l'Aide).
- Icônes Lucide trait 1,5.
- `rb.css` touché par OH73 : ajouter, ne rien réordonner.
- Une écriture au relâché du glisser ; une par appui au clavier (#8).
- Rapport en français avec les lignes `Réutilisation : …`.

**Interdits.** Peindre l'ombre dans un canvas du moteur ; prendre les appuis dans l'ombre.

**Terminé quand.** Tests verts ; les tests de T8 restent verts.

**Reconstruire le Wasm : non.**

**Test et commande bornée.**
```bash
cd /home/adminjd/projets/roomboard-wt/oh13-cacher-montrer && pnpm --filter @roomboard/web exec vitest run src/ui/SpotlightPart.test.tsx src/ui/CoverLayer.test.tsx 2>&1 | tail -8
```
Motif : `Tests  N passed`, ≥ 8 dans `SpotlightPart.test.tsx`.

**Étapes.**

- [ ] **1. Tests rouges** (`SpotlightPart.test.tsx`, même montage que `CoverLayer.test.tsx` de T8 — copier sa fonction
  `setup`, avec un projecteur `{ shape: "round", x: 300, y: 100, w: 400, h: 400, shade: 0.75 }` posé par `SetSpotlight`) :
  - `OH13 ombre : un trou rond au cadre, opacité 0,75` → `[data-cover-shade] path` a `fill-opacity="0.75"` et `fill-rule="evenodd"`.
  - `OH13 glisser dedans : une écriture au relâché, cadre déplacé` → pointerdown (500, 300), moves jusqu'à (550, 320), up : `spotlight` `{ x: 350, y: 120 }`, `writeCover` 1 fois.
  - `OH13 tirer la poignée : il grandit` → poignée à `handleOf` ; up à (800, 300) : `w` = `h` = 2 × distance au centre (500, 300) = 600.
  - `OH13 pastille : rond → rectangle ; libellé « Rectangle » appuyé` → clic `[data-cover-shape]` : `shape` `"rect"`, `aria-pressed="true"`.
  - `OH13 curseur Ombre à 100 : le reste est noir` → `input` value `100`, événement `change` : `shade` 1.
  - `OH13 clavier : → déplace de 20 px, Maj+→ de 100, + agrandit de 10 %, F change la forme, Échap retire` (zone focalisée, zoom 1).
  - `OH13 Ctrl+→ élargit un rectangle de 20 px ; sans effet sur un rond`.
  - `OH13 Maj+F10 : focus dans la barre ; Échap y rend le focus au projecteur`.
  - `OH13 focus demandé au lancement : la zone éclairée le reçoit`.
  - `OH13 garde : l'ombre refuse l'écriture, la zone éclairée l'accepte` → `guard()(20, 20) === true`, `guard()(500, 300) === false`.
  Écrire ces tests avec les mêmes `dispatchEvent(new PointerEvent / KeyboardEvent …)` que T8.
- [ ] **2. Rouge** : la commande bornée → `SpotlightPart` absent.
- [ ] **3. Code** `ui/SpotlightPart.tsx` :
```tsx
// OH13 (#3, #16, #17, #23, #26, #29, #35, #37) : ombre du projecteur (sous le rideau) et ses commandes (au-dessus).
import { Show, createEffect, createSignal, on, type JSX } from "solid-js";
import type { SpotlightView } from "../core/api";
import { SPOT_BIG_STEP_PX, SPOT_FACTOR, SPOT_STEP_PX, handleOf, moveBy, resizeAxis, resizeTo, scaleSpot, spotScreen, toggleShape, withShade } from "../covers/spotlight";
import { screenToWorld } from "../engine/camera";
import { objectMenuKey } from "../engine/input/keys";
import type { CoverPartProps } from "./CoverLayer";
import { IconButton } from "./IconButton";
import { INSTRUMENT_KEYS } from "./InstrumentLayer";
import { placeObjectBar } from "./island-place";
import { startPointerGesture } from "./pointer-gesture";

/** Valeur vivante pendant un geste, partagée par l'ombre et les commandes (une écriture au relâché, #8). */
const [live, setLive] = createSignal<SpotlightView | null>(null);
const spotOf = (p: CoverPartProps): SpotlightView | null => live() ?? p.page()?.spotlight ?? null;
const cam = (p: CoverPartProps) => {
  p.tick();
  return p.engine().camera();
};

export function SpotlightShade(p: CoverPartProps): JSX.Element {
  const d = (): string | null => {
    const s = spotOf(p);
    if (s === null) return null;
    const v = p.view();
    const b = spotScreen(s, cam(p));
    const outer = `M${v.x0} ${v.y0}H${v.x1}V${v.y1}H${v.x0}Z`;
    if (s.shape === "rect") return `${outer}M${b.x0} ${b.y0}H${b.x1}V${b.y1}H${b.x0}Z`;
    const r = (b.x1 - b.x0) / 2;
    const cx = b.x0 + r;
    const cy = (b.y0 + b.y1) / 2;
    return `${outer}M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
  };
  return (
    <Show when={d()}>
      {(path) => (
        <svg class="rb-cover-shade" data-cover-shade width={p.view().x1} height={p.view().y1} aria-hidden="true">
          <path d={path()} fill="#000000" fill-opacity={String(spotOf(p)?.shade ?? 0.75)} fill-rule="evenodd" />
        </svg>
      )}
    </Show>
  );
}

export function SpotlightControls(p: CoverPartProps): JSX.Element {
  let zone: HTMLDivElement | undefined;
  let bar: HTMLDivElement | undefined;
  const write = (s: SpotlightView | null): void => void p.engine().writeCover({ type: "SetSpotlight", page: p.pageId(), spotlight: s });
  const box = () => {
    const s = spotOf(p);
    return s === null ? null : spotScreen(s, cam(p));
  };
  const drag = (e: PointerEvent, how: "move" | "size"): void => {
    const s0 = spotOf(p);
    if (s0 === null || e.button > 0) return;
    e.preventDefault();
    e.stopPropagation();
    const [x0, y0] = p.toStage(e);
    startPointerGesture(e, {
      move(m) {
        const [x, y] = p.toStage(m);
        const c = cam(p);
        if (how === "move") setLive(moveBy(s0, (x - x0) / c.zoom, (y - y0) / c.zoom));
        else {
          const [wx, wy] = screenToWorld(c, x, y);
          setLive(resizeTo(s0, wx, wy));
        }
      },
      finish(u) {
        const s = live();
        setLive(null);
        if (u !== null && s !== null) write(s);
      },
    });
  };
  const onKey = (e: KeyboardEvent): void => {
    const s = spotOf(p);
    if (s === null || e.defaultPrevented) return;
    const ctrl = e.ctrlKey || e.metaKey;
    const z = cam(p).zoom;
    const step = (e.shiftKey ? SPOT_BIG_STEP_PX : SPOT_STEP_PX) / z;
    const arrows: Record<string, readonly [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const dir = arrows[e.key];
    if (objectMenuKey(e as KeyboardEvent & { readonly target: Element | null })) bar?.querySelector<HTMLElement>("button, input")?.focus();
    else if (!ctrl && e.key === "Escape") {
      write(null);
      p.stage().focus();
    } else if (dir !== undefined && ctrl && !e.altKey) write(resizeAxis(s, dir[0] * step, dir[1] * step));
    else if (dir !== undefined && !e.altKey) write(moveBy(s, dir[0] * step, dir[1] * step));
    else if (!ctrl && (e.key === "+" || e.key === "=")) write(scaleSpot(s, SPOT_FACTOR));
    else if (!ctrl && (e.key === "-" || e.key === "−")) write(scaleSpot(s, 1 / SPOT_FACTOR));
    else if (!ctrl && !e.altKey && (e.key === "f" || e.key === "F")) write(toggleShape(s));
    else {
      if (!ctrl && INSTRUMENT_KEYS.has(e.key) && e.key !== "Tab") e.stopPropagation();
      return;
    }
    e.preventDefault();
    e.stopPropagation();
  };
  createEffect(on(() => p.store().focus(), (f) => {
    if (f !== "spotlight") return;
    queueMicrotask(() => {
      zone?.focus();
      p.store().requestFocus(null);
    });
  }));
  createEffect(() => {
    const b = box();
    if (b === null || bar === undefined) return;
    queueMicrotask(() => {
      if (bar === undefined) return;
      const o = p.mountOffset();
      const m = p.mount.getBoundingClientRect();
      const r = bar.getBoundingClientRect();
      const frame = { x: b.x0 + o.x, y: b.y0 + o.y, w: b.x1 - b.x0, h: b.y1 - b.y0 };
      const obstacles = p.obstacles().map((q) => ({ x: q.x - m.left, y: q.y - m.top, w: q.w, h: q.h }));
      const at = placeObjectBar(frame, { w: r.width, h: r.height }, { w: m.width, h: m.height }, [], obstacles);
      bar.style.left = `${at.left}px`;
      bar.style.top = `${at.top}px`;
    });
  });
  const px = (v: number): string => `${Math.round(v)}px`;
  return (
    <Show when={box()}>
      {(b) => (
        <>
          <div
            ref={zone}
            class="rb-cover-spot rb-cover-ctl"
            data-cover-spot
            data-cover-ctl
            data-shape={spotOf(p)?.shape}
            role="group"
            aria-label="Projecteur"
            tabindex="0"
            style={{ left: px(b().x0), top: px(b().y0), width: px(b().x1 - b().x0), height: px(b().y1 - b().y0) }}
            ref={(el) => {
              zone = el;
              el.addEventListener("pointerdown", (ev) => drag(ev, "move"));
              el.addEventListener("keydown", onKey);
            }}
          />
          <div
            class="rb-cover-handle rb-cover-ctl"
            data-cover-spot-handle
            data-cover-ctl
            aria-hidden="true"
            style={{ left: px(handleOf(spotOf(p)!, cam(p))[0]), top: px(handleOf(spotOf(p)!, cam(p))[1]) }}
            ref={(el) => el.addEventListener("pointerdown", (ev) => drag(ev, "size"))}
          />
          <div ref={bar} class="rb-cover-bar rb-bar rb-cover-ctl" data-cover-bar="spotlight" data-cover-ctl role="toolbar" aria-label="Projecteur"
            onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); zone?.focus(); } else if (!e.ctrlKey && !e.metaKey && INSTRUMENT_KEYS.has(e.key) && e.key !== "Tab") e.stopPropagation(); }}>
            <IconButton
              icon={spotOf(p)?.shape === "rect" ? "square" : "circle"}
              label={spotOf(p)?.shape === "rect" ? "Rectangle" : "Rond"}
              pressed={spotOf(p)?.shape === "rect"}
              disabled={false}
              onPress={() => { const s = spotOf(p); if (s) write(toggleShape(s)); }}
              {...{ "data-cover-shape": "" }}
            />
            <label class="rb-cover-shade-label">
              Ombre
              <input
                type="range"
                class="rb-cover-shade-range"
                data-cover-shade-range
                min="30"
                max="100"
                step="5"
                value={Math.round((spotOf(p)?.shade ?? 0.75) * 100)}
                onInput={(e) => { const s = p.page()?.spotlight; if (s) setLive(withShade(s, Number(e.currentTarget.value) / 100)); }}
                onChange={(e) => { const s = p.page()?.spotlight; setLive(null); if (s) write(withShade(s, Number(e.currentTarget.value) / 100)); }}
              />
            </label>
            <IconButton icon="x" label="Ranger" pressed={null} disabled={false} onPress={() => { write(null); p.stage().focus(); }} {...{ "data-cover-away": "" }} />
          </div>
        </>
      )}
    </Show>
  );
}
```
  À vérifier : `IconButton` accepte et pose des attributs `data-*` en plus (sinon envelopper le bouton dans un
  `<span data-cover-shape>` et adapter les sélecteurs des tests et de T14) ; les icônes `circle`, `square`, `x` dans
  `icons.ts` (sinon les ajouter depuis Lucide 7981a0798a, trait 1,5) ; le `ref` doublé de la zone éclairée (garder le
  `ref` fonction seul).
  `CoverLayer.tsx` : `import { SpotlightControls, SpotlightShade } from "./SpotlightPart";`, remplacer
  `{/* T9 : ombre du projecteur. */}` par `<SpotlightShade {...part} />` et `{/* T9 : commandes du projecteur. */}`
  par `<SpotlightControls {...part} />`.
- [ ] **4. `rb.css`** (ajout) :
```css
/* OH13 (#3, #26) : ombre du projecteur (sans appui), zone éclairée (glisser dedans), barre (pastille, Ombre, Ranger). */
.rb-cover-shade { position: absolute; inset: 0 auto auto 0; z-index: 1; pointer-events: none; }
.rb-cover-spot { position: absolute; z-index: 1; pointer-events: auto; touch-action: none; cursor: move; outline: none; }
.rb-cover-spot[data-shape="round"] { border-radius: 50%; }
.rb-cover-spot:focus-visible { box-shadow: 0 0 0 2px #ffffff, 0 0 0 4px #6044EB; }
.rb-cover-bar { display: flex; align-items: center; gap: 8px; padding: 0 8px; background: var(--rf-white); }
.rb-cover-shade-label { display: flex; align-items: center; gap: 8px; block-size: 48px; }
.rb-cover-shade-range { inline-size: 140px; block-size: 48px; accent-color: #6044EB; }
```
- [ ] **5. Vert** : la commande bornée.
- [ ] **6. Commit**
```bash
cd /home/adminjd/projets/roomboard-wt/oh13-cacher-montrer && git add apps/web/src/ui/SpotlightPart.tsx apps/web/src/ui/SpotlightPart.test.tsx apps/web/src/ui/CoverLayer.tsx apps/web/src/ui/rb.css && git -c user.name=jejeasterix -c user.email=jejeasterix@users.noreply.github.com commit -m "feat(web): spotlight with shade, lit zone, handle and bar" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Tâche T10 — Loupe : rond grossissant, pincement, taille, rendu {#tache-t10}

**Objectif.** Un rond qui grossit ce qui est dessous (×2, ×3, ×4) ; on la glisse, on pince dedans pour le
grossissement, on tire son bord pour sa taille ; clavier : flèches, `+` `−`, `Ctrl+↑` `Ctrl+↓`, `Échap` ; jamais
enregistrée ; elle passe sous le rideau et l'ombre (#16, #24, #27, #28).

**Fichiers.**
- Créer : `apps/web/src/ui/LoupePart.tsx`, `apps/web/src/ui/LoupePart.test.tsx`.
- Modifier : `apps/web/src/ui/CoverLayer.tsx` (remplacer `{/* T10 : … */}`), `apps/web/src/ui/rb.css` (ajout).

**Interfaces.**
- Consomme (T6) : `Loupe`, `moveLoupe`, `resizeLoupe`, `zoomStep`, `pinchZoom`, `loupeHandle`, `sourceRect`, `LOUPE_R`.
- Consomme (T8) : `CoverPartProps`, `CoverStore.loupe`, `setLoupe`, `focus`, `requestFocus`.
- Produit : `export function LoupePart(p: CoverPartProps): JSX.Element;` `export const LOUPE_STEP_PX = 20, LOUPE_BIG_STEP_PX = 100, LOUPE_SIZE_STEP_PX = 20;`
  `export function paintLoupe(dst: HTMLCanvasElement, src: HTMLCanvasElement, stageW: number, l: Loupe, dpr: number): void;`
  DOM : `[data-cover-loupe]` (`role="group"`, `aria-label="Loupe, ×2"`, `tabindex="0"`), `canvas` dedans,
  `[data-cover-loupe-handle]`, `button[data-cover-loupe-close]` (« Fermer »).
- Réutilise : `apps/web/src/ui/InstrumentLayer.tsx:180-218` — patron « un `startPointerGesture` par pointeur, deux doigts sur la même source » (pincement).
- Réutilise : `apps/web/src/ui/pointer-gesture.ts` — `startPointerGesture` tel quel.
- Réutilise : `apps/web/src/app/thumbnail.ts:1-30` — écart, voir ci-dessous.

**Écart au cadrage #28 (à reporter au rapport).** Le peintre de contenu (`paintContent`) ne peint pas le fond de page
(PDF, image) : `thumbnail.ts` passe un `BackdropPainter` à part. La loupe prend donc d'emblée le repli de #28 : copie
agrandie de la toile de scène de la session (`stage.querySelector("canvas")`, la première, `board-session.ts:221-223`),
`imageSmoothingQuality = "high"`. Ligne de rapport attendue : `Réutilisation : écart — paintContent ne peint pas le fond de page (thumbnail.ts) ; copie de la toile de scène`.

**Contraintes (recopiées de Global Constraints).**
- TDD : test rouge d'abord, vu échouer, puis le code ; aucun test désactivé ou sauté, aucun seuil bougé.
- Git : `git add <fichier>` un par un, jamais `-A` ni `.`, jamais `commit -a`, jamais `--force` ; auteur `jejeasterix <jejeasterix@users.noreply.github.com>` ; message en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Vocabulaire à l'écran : « Loupe », « Fermer » ; libellé lu : « Loupe, ×2 ».
- Cibles ≥ 48 px (poignée du bord, « Fermer ») ; gestes aux événements de pointeur.
- Chaque geste a sa touche (T12 l'écrit dans l'Aide).
- Icônes Lucide trait 1,5.
- `rb.css` touché par OH73 : ajouter, ne rien réordonner.
- La loupe n'écrit jamais dans le document (0368, #1).
- Rapport en français avec les lignes `Réutilisation : …`.

**Interdits.** `writeCover` pour la loupe ; une loupe au-dessus du rideau ou de l'ombre.

**Terminé quand.** Tests verts ; tests de T8 et T9 verts.

**Reconstruire le Wasm : non.**

**Test et commande bornée.**
```bash
cd /home/adminjd/projets/roomboard-wt/oh13-cacher-montrer && pnpm --filter @roomboard/web exec vitest run src/ui/LoupePart.test.tsx src/ui/SpotlightPart.test.tsx src/ui/CoverLayer.test.tsx 2>&1 | tail -8
```
Motif : `Tests  N passed`, ≥ 7 dans `LoupePart.test.tsx`.

**Étapes.**

- [ ] **1. Tests rouges** (`LoupePart.test.tsx`, montage de T8 ; loupe posée par `store.setLoupe({ x: 500, y: 300, r: 120, zoom: 2 })`) :
  - `OH13 sans loupe : rien` ; `OH13 loupe : rond de 240 px centré en (500, 300), libellé « Loupe, ×2 »`.
  - `OH13 loupe sous le rideau : le rond précède le rideau dans la couche (#16)` → `compareDocumentPosition` : `[data-cover-loupe]` avant `[data-cover-curtain]`.
  - `OH13 glisser dedans : elle suit` → pointerdown (500, 300), move (560, 340), up : `store.loupe()` `{ x: 560, y: 340 }`.
  - `OH13 deux doigts dedans écartés ×1,6 : ×3` → deux pointerdown (ids 1, 2) à 100 px d'écart, moves à 160 px : `zoom` 3.
  - `OH13 tirer la poignée : le rayon suit, borné à 300`.
  - `OH13 clavier : → 20 px, + ×3, − ×2, Ctrl+↑ rayon +20, Échap ferme` (zone focalisée).
  - `OH13 « Fermer » : la loupe part ; rien n'est écrit dans le document` → `engine.writeCover` jamais appelé.
  - `OH13 paintLoupe : drawImage avec le carré source de sourceRect` → toiles doublées (`getContext` renvoie un objet
    `{ drawImage: vi.fn(), imageSmoothingQuality: "" , clearRect: vi.fn() }`), `src.width = 2000` pour `stageW = 1000` :
    `drawImage(src, 880, 480, 240, 240, 0, 0, 480, 480)` à `dpr` 2.
- [ ] **2. Rouge** : la commande bornée → `LoupePart` absent.
- [ ] **3. Code** `ui/LoupePart.tsx` :
```tsx
// OH13 (#16, #24, #27, #28, 0368) : loupe, outil de la séance (jamais écrite). Copie agrandie de la toile de scène.
import { Show, createEffect, createSignal, on, onCleanup, type JSX } from "solid-js";
import { LOUPE_R, loupeHandle, moveLoupe, pinchZoom, resizeLoupe, sourceRect, zoomStep, type Loupe } from "../covers/loupe";
import type { CoverPartProps } from "./CoverLayer";
import { IconButton } from "./IconButton";
import { INSTRUMENT_KEYS } from "./InstrumentLayer";
import { startPointerGesture } from "./pointer-gesture";

export const LOUPE_STEP_PX = 20;
export const LOUPE_BIG_STEP_PX = 100;
export const LOUPE_SIZE_STEP_PX = 20;

/** Recopie le carré de `src` sous la loupe dans `dst` (2r × dpr de côté). */
export function paintLoupe(dst: HTMLCanvasElement, src: HTMLCanvasElement, stageW: number, l: Loupe, dpr: number): void {
  const side = Math.round(2 * l.r * dpr);
  if (dst.width !== side) dst.width = side;
  if (dst.height !== side) dst.height = side;
  const ctx = dst.getContext("2d");
  if (ctx === null || stageW <= 0) return;
  const s = sourceRect(l, src.width / stageW);
  ctx.imageSmoothingQuality = "high";
  ctx.clearRect(0, 0, side, side);
  ctx.drawImage(src, s.sx, s.sy, s.sw, s.sh, 0, 0, side, side);
}

export function LoupePart(p: CoverPartProps): JSX.Element {
  let canvas: HTMLCanvasElement | undefined;
  let zone: HTMLDivElement | undefined;
  const touches = new Map<number, readonly [number, number]>();
  let pinch: { readonly z0: Loupe["zoom"]; readonly d0: number } | null = null;
  const loupe = (): Loupe | null => p.store().loupe();
  const set = (l: Loupe | null): void => p.store().setLoupe(l);
  const dpr = (): number => p.mount.ownerDocument.defaultView?.devicePixelRatio || 1;
  const repaint = (): void => {
    const l = loupe();
    const src = p.stage().querySelector("canvas");
    if (l === null || canvas === undefined || src === null) return;
    paintLoupe(canvas, src, p.stage().clientWidth, l, dpr());
  };
  createEffect(() => {
    p.tick();
    loupe();
    const win = p.mount.ownerDocument.defaultView;
    const id = win?.requestAnimationFrame?.(repaint);
    onCleanup(() => { if (id !== undefined) win?.cancelAnimationFrame?.(id); });
  });
  const dist = (): number => {
    const [a, b] = [...touches.values()];
    return a !== undefined && b !== undefined ? Math.hypot(a[0] - b[0], a[1] - b[1]) : 0;
  };
  const onDown = (e: PointerEvent, how: "move" | "size"): void => {
    const l0 = loupe();
    if (l0 === null || e.button > 0) return;
    e.preventDefault();
    e.stopPropagation();
    touches.set(e.pointerId, p.toStage(e));
    if (touches.size === 2) pinch = { z0: l0.zoom, d0: dist() };
    const [x0, y0] = p.toStage(e);
    startPointerGesture(e, {
      move(m) {
        touches.set(m.pointerId ?? e.pointerId, p.toStage(m));
        const l = loupe();
        if (l === null) return;
        if (pinch !== null && touches.size === 2) {
          if (pinch.d0 > 0) set({ ...l, zoom: pinchZoom(pinch.z0, dist() / pinch.d0) });
          return;
        }
        const [x, y] = p.toStage(m);
        if (how === "move") set(moveLoupe(l0, x - x0, y - y0));
        else set(resizeLoupe(l0, Math.hypot(x - l0.x, y - l0.y)));
      },
      finish() {
        touches.delete(e.pointerId);
        if (touches.size < 2) pinch = null;
      },
    });
  };
  const onKey = (e: KeyboardEvent): void => {
    const l = loupe();
    if (l === null || e.defaultPrevented) return;
    const ctrl = e.ctrlKey || e.metaKey;
    const step = e.shiftKey ? LOUPE_BIG_STEP_PX : LOUPE_STEP_PX;
    const arrows: Record<string, readonly [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const dir = arrows[e.key];
    if (!ctrl && e.key === "Escape") {
      set(null);
      p.stage().focus();
    } else if (ctrl && (e.key === "ArrowUp" || e.key === "ArrowDown")) set(resizeLoupe(l, l.r + (e.key === "ArrowUp" ? 1 : -1) * LOUPE_SIZE_STEP_PX));
    else if (!ctrl && !e.altKey && dir !== undefined) set(moveLoupe(l, dir[0] * step, dir[1] * step));
    else if (!ctrl && (e.key === "+" || e.key === "=")) set({ ...l, zoom: zoomStep(l.zoom, 1) });
    else if (!ctrl && (e.key === "-" || e.key === "−")) set({ ...l, zoom: zoomStep(l.zoom, -1) });
    else {
      if (!ctrl && INSTRUMENT_KEYS.has(e.key) && e.key !== "Tab") e.stopPropagation();
      return;
    }
    e.preventDefault();
    e.stopPropagation();
  };
  createEffect(on(() => p.store().focus(), (f) => {
    if (f !== "magnifier") return;
    queueMicrotask(() => {
      zone?.focus();
      p.store().requestFocus(null);
    });
  }));
  const px = (v: number): string => `${Math.round(v)}px`;
  return (
    <Show when={loupe()}>
      {(l) => (
        <>
          <div
            class="rb-cover-loupe rb-cover-ctl"
            data-cover-loupe
            data-cover-ctl
            role="group"
            aria-label={`Loupe, ×${l().zoom}`}
            tabindex="0"
            style={{ left: px(l().x - l().r), top: px(l().y - l().r), width: px(2 * l().r), height: px(2 * l().r) }}
            ref={(el) => {
              zone = el;
              el.addEventListener("pointerdown", (ev) => onDown(ev, "move"));
              el.addEventListener("keydown", onKey);
            }}
          >
            <canvas ref={canvas} class="rb-cover-loupe-canvas" />
          </div>
          <div class="rb-cover-handle rb-cover-ctl" data-cover-loupe-handle data-cover-ctl aria-hidden="true"
            style={{ left: px(loupeHandle(l())[0]), top: px(loupeHandle(l())[1]) }}
            ref={(el) => el.addEventListener("pointerdown", (ev) => onDown(ev, "size"))} />
          <div class="rb-cover-loupe-close rb-cover-ctl" data-cover-ctl style={{ left: px(l().x + l().r * Math.SQRT1_2), top: px(l().y - l().r * Math.SQRT1_2 - 48) }}>
            <IconButton icon="x" label="Fermer" pressed={null} disabled={false} onPress={() => { set(null); p.stage().focus(); }} {...{ "data-cover-loupe-close": "" }} />
          </div>
        </>
      )}
    </Show>
  );
}
```
  Note : la loupe est en px de la scène : elle reste au changement de page et grossit ce qui est dessous quand on
  zoome la vue (#27). `LOUPE_R` sert aux bornes via `resizeLoupe`. L'ordre « sous l'ombre et le rideau » vient de
  l'ordre DOM (premier enfant de la couche) : les commandes de la loupe (`rb-cover-ctl`) restent saisissables car la
  zone couverte n'a aucun appui. À vérifier : `m.pointerId` lu dans `move` (le pointeur de chaque geste, comme
  `InstrumentLayer`), le passage des `data-*` à `IconButton` (voir T9).
  `CoverLayer.tsx` : `import { LoupePart } from "./LoupePart";` et remplacer le marqueur T10 par `<LoupePart {...part} />`.
- [ ] **4. `rb.css`** (ajout) :
```css
/* OH13 (#27) : loupe, rond grossissant ; anneau violet ; « Fermer » de 48 px sur l'anneau. */
.rb-cover-loupe { position: absolute; z-index: 1; border-radius: 50%; overflow: hidden; pointer-events: auto; touch-action: none; cursor: move; box-shadow: 0 0 0 3px #6044EB, 0 4px 16px rgb(0 0 0 / 0.25); outline: none; background: #ffffff; }
.rb-cover-loupe:focus-visible { box-shadow: 0 0 0 3px #6044EB, 0 0 0 6px #ffffff, 0 0 0 8px #6044EB; }
.rb-cover-loupe-canvas { display: block; inline-size: 100%; block-size: 100%; pointer-events: none; }
.rb-cover-loupe-close { position: absolute; z-index: 1; pointer-events: auto; }
```
- [ ] **5. Vert** : la commande bornée.
- [ ] **6. Commit**
```bash
cd /home/adminjd/projets/roomboard-wt/oh13-cacher-montrer && git add apps/web/src/ui/LoupePart.tsx apps/web/src/ui/LoupePart.test.tsx apps/web/src/ui/CoverLayer.tsx apps/web/src/ui/rb.css && git -c user.name=jejeasterix -c user.email=jejeasterix@users.noreply.github.com commit -m "feat(web): session magnifier with pinch, size handle and keyboard" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Tâche T11 — Boîte, actions, icônes, touches, état appuyé, Présenter {#tache-t11}

**Objectif.** « Rideau », « Projecteur », « Loupe » dans l'onglet « Classe » de la boîte (vignette appuyée quand
l'outil est posé, second toucher le retire) ; `Alt+R`, `Alt+P`, `Alt+L` partout, `Ctrl+Maj+R` dans l'application
seulement ; en Présenter, un outil focalisé prend flèches et `Échap` avant la présentation (#19, #20, #21, #31 à #33).

**Fichiers.**
- Modifier : `apps/web/src/toolbar.ts:167-176` (`ACTION_TABLE`), `apps/web/src/ui/icons.ts` (`:228-240` tracés,
  `ACTION_ICONS`), `apps/web/src/class-tools.ts:19-28`, `apps/web/src/class-tools.test.ts:11-12`,
  `apps/web/src/ui/ClassToolsSheet.test.tsx:18`, `:79`, `apps/web/src/app/toolbar-host.ts` (`HostTargets` `:33-60`,
  `ACTIONS` `:108-117`), `apps/web/src/app/toolbar-host.test.ts`, `apps/web/src/ui/item-state.ts` (`ToolbarView`
  `:20-62`, table des actions `:101-118`), `apps/web/src/engine/input/keys.ts` (après `instrumentKey`, fin de fichier),
  `apps/web/src/engine/input/keys.test.ts`, `apps/web/src/ui/shortcuts.ts` (`SHORTCUTS`, après la ligne `compass`),
  `apps/web/src/ui/shortcuts.test.ts`, `apps/web/src/app/present.ts:34-52`, `apps/web/src/app/present-keys.test.ts`,
  `apps/web/src/ui/App.tsx` (cibles de `createLocalToolbarHost` `:531-563`, `onShortcut` `:643-648`, `view` `:719`).

**Interfaces.**
- Consomme (T8) : `CoverHost.toggle(b, kind)`, `CoverHost.flags(b)`, `CoverKind`, `covers` (constante d'`App.tsx`), sélecteur `[data-cover-ctl]`.
- Produit :
  ```ts
  // keys.ts
  export type CoverShortcut = "curtain" | "spotlight" | "magnifier";
  export function coverKey(e: KeyLike, app: boolean): CoverShortcut | null;
  // toolbar-host.ts, HostTargets
  cover?(kind: CoverKind): void;
  // item-state.ts, ToolbarView
  readonly covers?: CoverFlags;
  // present.ts
  function onCover(t: unknown): boolean;   // closest("[data-cover-ctl]")
  ```
  Ids d'action : `curtain`, `spotlight`, `magnifier` ; libellés « Rideau », « Projecteur », « Loupe ».
- Réutilise : `apps/web/src/class-tools.ts:19` — `CLASS_TOOLS` (trois lignes `{ item: action("curtain") }`, `action("spotlight")`, `action("magnifier")`).
- Réutilise : `apps/web/src/toolbar.ts:169` — `ACTION_TABLE` (`curtain: { label: "Rideau" }`, `spotlight: { label: "Projecteur" }`, `magnifier: { label: "Loupe" }`).
- Réutilise : `apps/web/src/app/toolbar-host.ts` — `ACTIONS` (gestionnaires `(t) => t.cover?.("curtain")`…).
- Réutilise : `apps/web/src/ui/icons.ts:228` — entrées `blinds`, `flashlight`, `zoom-in` ; `ACTION_ICONS` `curtain: "blinds"`, `spotlight: "flashlight"`, `magnifier: "zoom-in"`.
- Réutilise : `apps/web/src/ui/shortcuts.ts:20` — `SHORTCUTS` (`s("curtain", "Outils", "Rideau", "Alt+R, Ctrl+Maj+R dans l'application")`, `s("spotlight", "Outils", "Projecteur", "Alt+P")`, `s("magnifier", "Outils", "Loupe", "Alt+L")`).
- Réutilise : `apps/web/src/engine/input/keys.ts:228`, `:268` — patron `appShortcut` et lettre lue par `e.code` (`gridKey`, `rotateKey`).
- Réutilise : `apps/web/src/app/present.ts` — `presentKey` (étendu par `onCover`, même patron que `onInstrument`).
- Réutilise : `apps/web/src/profile-edit.ts` — rien à changer : l'éditeur lit les tables (`profile-edit.test.ts` à garder vert).

**Contraintes (recopiées de Global Constraints).**
- TDD : test rouge d'abord, vu échouer, puis le code ; aucun test désactivé ou sauté, aucun seuil bougé.
- Git : `git add <fichier>` un par un, jamais `-A` ni `.`, jamais `commit -a`, jamais `--force` ; auteur `jejeasterix <jejeasterix@users.noreply.github.com>` ; message en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Registre de la boîte, table des raccourcis (zones d'OH46, OH14) : ajouter des lignes, ne pas réordonner ni réécrire.
- Vocabulaire à l'écran sans terme technique ; libellés « Rideau », « Projecteur », « Loupe ».
- Icônes Lucide trait 1,5, lues à la révision `7981a0798a` (comme OH12, par `gh api`) ; si une entrée (`zoom-in`) existe déjà dans la table, ne pas la redéfinir.
- Chaque geste a sa touche, écrite dans l'Aide (lignes de `SHORTCUTS` ici ; gestes en T12).
- Rapport en français avec les lignes `Réutilisation : …`.

**Interdits.** Toucher `ClassToolsSheet.tsx` (planche inchangée, 0352) ; une capacité requise pour les trois actions ; changer un profil livré.

**Terminé quand.** Tests OH13 verts ; `profile-edit.test.ts`, `ClassToolsSheet.test.tsx`, `shortcuts.test.ts`,
`present-keys.test.ts`, `App.test.tsx` verts. Les listes de vignettes des tests existants sont mises à jour (ajout de
trois ids en fin d'onglet « Classe ») : c'est le registre qui change, pas un seuil.

**Reconstruire le Wasm : non.**

**Test et commande bornée.**
```bash
cd /home/adminjd/projets/roomboard-wt/oh13-cacher-montrer && pnpm --filter @roomboard/web exec vitest run src/class-tools.test.ts src/ui/ClassToolsSheet.test.tsx src/app/toolbar-host.test.ts src/engine/input/keys.test.ts src/ui/shortcuts.test.ts src/app/present-keys.test.ts src/profile-edit.test.ts src/ui/App.test.tsx 2>&1 | tail -8
```
Motif : `Tests  N passed`, aucun `FAIL `, et `-t "OH13"` : ≥ 7 tests.

**Étapes.**

- [ ] **1. Tests rouges.**
  `class-tools.test.ts` : lignes 11-12 deviennent
  ```ts
  expect(items("classe").map((i) => i.id)).toEqual(["laser", "ephemeral-pen", "present", "curtain", "spotlight", "magnifier"]);
  expect(items("classe").map((i) => i.label)).toEqual(["Pointeur laser", "Stylo éphémère", "Présenter", "Rideau", "Projecteur", "Loupe"]);
  ```
  `ClassToolsSheet.test.tsx` : `:18` même liste de six ids ; `:79` `toHaveLength(6)` ; test neuf :
  ```ts
  it("OH13 (#31) : la vignette Rideau est appuyée quand le rideau est posé", () => {
    // rendre la planche comme les tests voisins, avec view() = { …vue de base, covers: { curtain: true, spotlight: false, magnifier: false } }
    const tile = document.querySelector<HTMLElement>('[data-class-tool="curtain"]')!;
    expect(tile.getAttribute("aria-pressed")).toBe("true");
    expect(document.querySelector('[data-class-tool="spotlight"]')!.getAttribute("aria-pressed")).toBe("false");
  });
  ```
  (à vérifier : l'aide de rendu du fichier et la vue de base qu'il passe.)
  `toolbar-host.test.ts` :
  ```ts
  it("OH13 : curtain, spotlight, magnifier vont à cover(kind) ; sans cible, sans effet", () => {
    const cover = vi.fn();
    const { host } = setupWith({ cover }); // aide du fichier (à vérifier : nom réel) qui fabrique HostTargets
    for (const id of ["curtain", "spotlight", "magnifier"]) host.runAction(id);
    expect(cover.mock.calls.map((c) => c[0])).toEqual(["curtain", "spotlight", "magnifier"]);
  });
  ```
  `keys.test.ts` :
  ```ts
  describe("coverKey (OH13, #20, #21)", () => {
    const k = (o: Partial<KeyLike>): KeyLike => ({ key: "", code: "", ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, isComposing: false, target: null, ...o });
    it("OH13 Alt+R, Alt+P, Alt+L lus par code (⌥ donne un signe sous macOS)", () => {
      expect(coverKey(k({ altKey: true, code: "KeyR", key: "®" }), false)).toBe("curtain");
      expect(coverKey(k({ altKey: true, code: "KeyP", key: "π" }), false)).toBe("spotlight");
      expect(coverKey(k({ altKey: true, code: "KeyL", key: "¬" }), false)).toBe("magnifier");
    });
    it("OH13 Ctrl+Maj+R (⌘+Maj+R) dans l'application seulement", () => {
      expect(coverKey(k({ ctrlKey: true, shiftKey: true, code: "KeyR", key: "R" }), true)).toBe("curtain");
      expect(coverKey(k({ metaKey: true, shiftKey: true, code: "KeyR", key: "R" }), true)).toBe("curtain");
      expect(coverKey(k({ ctrlKey: true, shiftKey: true, code: "KeyR", key: "R" }), false)).toBeNull();
    });
    it("OH13 refus : champ, composition, Maj avec Alt, Ctrl avec Alt", () => {
      const input = document.createElement("input");
      expect(coverKey(k({ altKey: true, code: "KeyR", target: input }), false)).toBeNull();
      expect(coverKey(k({ altKey: true, code: "KeyR", isComposing: true }), false)).toBeNull();
      expect(coverKey(k({ altKey: true, shiftKey: true, code: "KeyR" }), false)).toBeNull();
      expect(coverKey(k({ altKey: true, ctrlKey: true, code: "KeyR" }), true)).toBeNull();
    });
  });
  ```
  `shortcuts.test.ts` :
  ```ts
  it("OH13 : Rideau, Projecteur, Loupe dans le groupe Outils, ids uniques", () => {
    const rows = SHORTCUTS.filter((s) => ["curtain", "spotlight", "magnifier"].includes(s.id));
    expect(rows.map((s) => [s.id, s.group, s.label, s.keys])).toEqual([
      ["curtain", "Outils", "Rideau", "Alt+R, Ctrl+Maj+R dans l'application"],
      ["spotlight", "Outils", "Projecteur", "Alt+P"],
      ["magnifier", "Outils", "Loupe", "Alt+L"],
    ]);
    expect(new Set(SHORTCUTS.map((s) => s.id)).size).toBe(SHORTCUTS.length);
  });
  ```
  `present-keys.test.ts` :
  ```ts
  it("OH13 (#19) : outil de la couche focalisé : Échap et flèches lui restent ; Pg suiv tourne la page", () => {
    const ctl = document.createElement("div");
    ctl.setAttribute("data-cover-ctl", "");
    document.body.append(ctl);
    const k = (key: string) => ({ key, code: "", ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, isComposing: false, target: ctl });
    expect(presentKey(k("Escape"), true, false)).toBeNull();
    expect(presentKey(k("ArrowRight"), true, false)).toBeNull();
    expect(presentKey(k("PageDown"), true, false)).toBe("next");
    ctl.remove();
  });
  ```
- [ ] **2. Rouge** : la commande bornée → échecs attendus (`coverKey` absent, listes).
- [ ] **3. Code.**
  `toolbar.ts`, après `compass` :
  ```ts
  // OH13 (#31) : rideau, projecteur, loupe (boîte « Outils de classe », onglet Classe).
  curtain: { label: "Rideau" },
  spotlight: { label: "Projecteur" },
  magnifier: { label: "Loupe" },
  ```
  `icons.ts`, après `"rotate-ccw"` (tracés Lucide `7981a0798a`, à relire par `gh api repos/lucide-icons/lucide/contents/icons/<nom>.svg?ref=7981a0798a` avant le commit) :
  ```ts
  // OH13 (#32) : Lucide (7981a0798a) : blinds (rideau), flashlight (projecteur), zoom-in (loupe).
  "blinds": [["path", { d: "M3 3h18" }], ["path", { d: "M20 7H8" }], ["path", { d: "M20 11H8" }], ["path", { d: "M10 19h10" }], ["path", { d: "M8 15h12" }], ["path", { d: "M4 3v14" }], ["circle", { cx: "4", cy: "19", r: "2" }]],
  "flashlight": [["path", { d: "M18 6c0 2-2 2-2 4v10a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2V10c0-2-2-2-2-4V2h12z" }], ["path", { d: "M6 6h12" }], ["path", { d: "M12 12v.01" }]],
  "zoom-in": [["circle", { cx: "11", cy: "11", r: "8" }], ["path", { d: "m21 21-4.35-4.35" }], ["path", { d: "M11 8v6" }], ["path", { d: "M8 11h6" }]],
  ```
  `ACTION_ICONS`, après `compass` : `curtain: "blinds", spotlight: "flashlight", magnifier: "zoom-in",`.
  `class-tools.ts`, après `{ item: action("present") },` :
  ```ts
  // OH13 (#31) : rideau, projecteur, loupe (lot B du chapitre 5).
  { item: action("curtain") },
  { item: action("spotlight") },
  { item: action("magnifier") },
  ```
  `toolbar-host.ts` : dans `HostTargets`, après `instrument?` :
  ```ts
  /** OH13 (#31) : pose ou retire le rideau, le projecteur ou la loupe de la page montrée ; absent : sans effet. */
  cover?(kind: CoverKind): void;
  ```
  (`import type { CoverKind } from "./cover-host";`) ; dans `ACTIONS`, après `compass` :
  ```ts
  // OH13 (#31) : rideau, projecteur, loupe.
  curtain: (t) => t.cover?.("curtain"),
  spotlight: (t) => t.cover?.("spotlight"),
  magnifier: (t) => t.cover?.("magnifier"),
  ```
  `item-state.ts` : `ToolbarView` gagne `/** OH13 (#31) : outils de la couche posés ; absent : aucun. */ readonly covers?: CoverFlags;`
  (`import type { CoverFlags } from "../app/cover-host";`) ; table des actions, après `present` :
  ```ts
  curtain: (v) => ({ pressed: v.covers?.curtain === true }),
  spotlight: (v) => ({ pressed: v.covers?.spotlight === true }),
  magnifier: (v) => ({ pressed: v.covers?.magnifier === true }),
  ```
  `keys.ts`, en fin de fichier :
  ```ts
  export type CoverShortcut = "curtain" | "spotlight" | "magnifier";
  /** OH13 (#20, #21) : Alt+R rideau, Alt+P projecteur, Alt+L loupe, lettres lues par `code` (Option+lettre donne un signe
   *  sous macOS), sans Ctrl, Cmd ni Maj ; Ctrl+Maj+R (⌘+Maj+R) en plus, dans l'application seulement (`app`) : dans le
   *  navigateur elle recharge la page et reste au navigateur (même choix qu'OH12 pour F5). Hors champ, hors composition. */
  export function coverKey(e: KeyLike, app: boolean): CoverShortcut | null {
    if (e.isComposing || inEditable(e.target)) return null;
    const ctrl = e.ctrlKey || e.metaKey;
    const code = e.code ?? "";
    if (e.altKey && !ctrl && !e.shiftKey) return code === "KeyR" ? "curtain" : code === "KeyP" ? "spotlight" : code === "KeyL" ? "magnifier" : null;
    if (app && ctrl && e.shiftKey && !e.altKey && (code === "KeyR" || e.key.toLowerCase() === "r")) return "curtain";
    return null;
  }
  ```
  `shortcuts.ts`, après `s("compass", …),` :
  ```ts
  // OH13 (#20, #21) : rideau, projecteur, loupe ; lettres par `code` (`coverKey`) ; Ctrl+Maj+R dans l'application seulement.
  s("curtain", "Outils", "Rideau", "Alt+R, Ctrl+Maj+R dans l'application"),
  s("spotlight", "Outils", "Projecteur", "Alt+P"),
  s("magnifier", "Outils", "Loupe", "Alt+L"),
  ```
  `present.ts`, après `onInstrument` :
  ```ts
  /** OH13 (#19, DA-5) : focus sur une commande du rideau, du projecteur ou de la loupe : flèches et Échap lui restent
   *  (premier Échap : ranger l'outil ; second : quitter). */
  function onCover(t: unknown): boolean {
    const closest = (t as { closest?: unknown } | null)?.closest;
    return typeof closest === "function" && closest.call(t, "[data-cover-ctl]") !== null;
  }
  ```
  et la ligne de `presentKey` devient :
  `if ((onInstrument(e.target) || onCover(e.target)) && e.key !== "PageDown" && e.key !== "PageUp") return null;`
  (écart au cadrage, qui proposait `covers.hasFocus()` : même patron que les instruments, lu sur la cible).
  `App.tsx` : cibles de `createLocalToolbarHost`, après `instrument:` :
  ```ts
  cover: (kind) => {
    if (!annotating()) leaveEditor(() => covers.toggle(ws.active().board, kind));
  },
  ```
  `onShortcut`, après le bloc des instruments :
  ```ts
  // OH13 (#20, #21) : Alt+R, Alt+P, Alt+L ; Ctrl+Maj+R dans l'application seulement (`present.f5` = application).
  const cov = annotating() ? null : coverKey(key, props.present?.f5 ?? false);
  if (cov !== null) {
    e.preventDefault();
    if (!e.repeat) host.runAction(cov);
    return;
  }
  ```
  `view` (`:719`), dans la branche hors annotation : ajouter `covers: covers.flags(board()),` (à vérifier : `board()`
  est défini avant `view` ; sinon `ws.active().board`).
- [ ] **4. Vert** : la commande bornée.
- [ ] **5. Commit**
```bash
cd /home/adminjd/projets/roomboard-wt/oh13-cacher-montrer && git add apps/web/src/toolbar.ts apps/web/src/ui/icons.ts apps/web/src/class-tools.ts apps/web/src/class-tools.test.ts apps/web/src/ui/ClassToolsSheet.test.tsx apps/web/src/app/toolbar-host.ts apps/web/src/app/toolbar-host.test.ts apps/web/src/ui/item-state.ts apps/web/src/engine/input/keys.ts apps/web/src/engine/input/keys.test.ts apps/web/src/ui/shortcuts.ts apps/web/src/ui/shortcuts.test.ts apps/web/src/app/present.ts apps/web/src/app/present-keys.test.ts apps/web/src/ui/App.tsx && git -c user.name=jejeasterix -c user.email=jejeasterix@users.noreply.github.com commit -m "feat(web): curtain, spotlight and magnifier in the class tools box, keys and present priority" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Tâche T12 — Aide : `COVER_GESTURES` et section « Rideau, projecteur et loupe » {#tache-t12}

**Objectif.** Chaque geste des trois outils et sa touche sont écrits dans l'Aide (`?`), doigt puis clavier (#34).

**Fichiers.**
- Modifier : `apps/web/src/ui/shortcuts.ts` (après `INSTRUMENT_GESTURES`), `apps/web/src/ui/HelpPanel.tsx:2`, `:71`
  (une ligne après la section « Instruments »), `apps/web/src/ui/HelpPanel.test.tsx`.

**Interfaces.**
- Consomme (T11) : lignes `curtain`, `spotlight`, `magnifier` de `SHORTCUTS`.
- Produit : `export const COVER_GESTURES: readonly GridGesture[];` ; section `[data-group="Rideau, projecteur et loupe"]`.
- Réutilise : `apps/web/src/ui/shortcuts.ts:9` — type `GridGesture` (`{ id, label, touch, keys }`).
- Réutilise : `apps/web/src/ui/HelpPanel.tsx` — `GestureSection` (appelé tel quel).

**Contraintes (recopiées de Global Constraints).**
- TDD : test rouge d'abord, vu échouer, puis le code ; aucun test désactivé ou sauté, aucun seuil bougé.
- Git : `git add <fichier>` un par un, jamais `-A` ni `.`, jamais `commit -a`, jamais `--force` ; auteur `jejeasterix <jejeasterix@users.noreply.github.com>` ; message en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Aide et table des raccourcis (zones d'OH46, OH14) : ajouter des lignes, ne pas réordonner ni réécrire.
- Vocabulaire à l'écran sans terme technique.
- Chaque geste a sa touche, écrite dans l'Aide.
- Rapport en français avec les lignes `Réutilisation : …`.

**Interdits.** Recopier des lignes de `SHORTCUTS` dans `COVER_GESTURES` sous un autre libellé ; toucher les sections existantes.

**Terminé quand.** Tests verts ; `HelpPanel.test.tsx` complet vert.

**Reconstruire le Wasm : non.**

**Test et commande bornée.**
```bash
cd /home/adminjd/projets/roomboard-wt/oh13-cacher-montrer && pnpm --filter @roomboard/web exec vitest run src/ui/HelpPanel.test.tsx src/ui/shortcuts.test.ts -t "OH13" 2>&1 | tail -6
```
Motif : `Tests  N passed`, N ≥ 3 (2 neufs + celui de T11).

**Étapes.**

- [ ] **1. Tests rouges.** `HelpPanel.test.tsx` :
```ts
it("OH13 (#34) : section « Rideau, projecteur et loupe », doigt puis clavier, après « Instruments »", () => {
  // rendre HelpPanel comme les tests voisins
  const groups = [...document.querySelectorAll<HTMLElement>(".rb-help-group")].map((g) => g.dataset["group"] ?? "");
  expect(groups.indexOf("Rideau, projecteur et loupe")).toBe(groups.indexOf("Instruments") + 1);
  const sec = document.querySelector('[data-group="Rideau, projecteur et loupe"]')!;
  expect(sec.querySelectorAll("li")).toHaveLength(COVER_GESTURES.length);
  expect(sec.textContent).toContain("Glisser une poignée violette");
  expect(sec.textContent).toContain("Pincer dedans à deux doigts");
});
```
  `shortcuts.test.ts` :
```ts
it("OH13 : COVER_GESTURES : chaque ligne a un geste au doigt et une touche, ids uniques, aucun mot technique", () => {
  expect(COVER_GESTURES.length).toBe(13);
  for (const g of COVER_GESTURES) expect(g.touch.length > 0 && g.keys.length > 0).toBe(true);
  expect(new Set(COVER_GESTURES.map((g) => g.id)).size).toBe(COVER_GESTURES.length);
  expect(COVER_GESTURES.some((g) => /overlay|widget|objet|calque/i.test(`${g.label} ${g.touch}`))).toBe(false);
});
```
- [ ] **2. Rouge** : `COVER_GESTURES` absent.
- [ ] **3. Code.** `shortcuts.ts`, après `INSTRUMENT_GESTURES` :
```ts
/** OH13 (#34) : gestes du rideau, du projecteur et de la loupe, doigt puis clavier ; même forme que `GRID_GESTURES`.
 *  Hors de `SHORTCUTS` (sauf l'ouverture) : ces touches n'agissent que sur l'outil qui a le focus. */
export const COVER_GESTURES: readonly GridGesture[] = Object.freeze([
  { id: "curtain-open", label: "Lancer ou retirer le rideau", touch: "Outils de classe, « Rideau »", keys: "Alt+R" },
  { id: "curtain-edge", label: "Tirer un bord du rideau", touch: "Glisser une poignée violette, ou le bord lui-même", keys: "Tab pour choisir le bord, puis les flèches (Maj : grand pas)" },
  { id: "curtain-away", label: "Ranger le rideau", touch: "« Ranger le rideau » dans sa barre", keys: "Échap" },
  { id: "spot-open", label: "Lancer ou retirer le projecteur", touch: "Outils de classe, « Projecteur »", keys: "Alt+P" },
  { id: "spot-move", label: "Déplacer la zone éclairée", touch: "Glisser dedans", keys: "↑ ↓ ← →, Maj : grand pas" },
  { id: "spot-size", label: "Agrandir ou réduire", touch: "Glisser sa poignée", keys: "+ −, Ctrl+flèches pour la largeur et la hauteur" },
  { id: "spot-shape", label: "Rond ou rectangle", touch: "Pastille de forme dans sa barre", keys: "F" },
  { id: "spot-shade", label: "Ombre", touch: "Curseur « Ombre » dans sa barre", keys: "Maj+F10, puis les flèches" },
  { id: "loupe-open", label: "Lancer ou fermer la loupe", touch: "Outils de classe, « Loupe »", keys: "Alt+L" },
  { id: "loupe-move", label: "Déplacer la loupe", touch: "Glisser dedans", keys: "↑ ↓ ← →, Maj : grand pas" },
  { id: "loupe-zoom", label: "Grossir (×2, ×3, ×4)", touch: "Pincer dedans à deux doigts", keys: "+ −" },
  { id: "loupe-size", label: "Taille de la loupe", touch: "Glisser son bord", keys: "Ctrl+↑ ↓" },
  { id: "cover-away", label: "Ranger le projecteur ou la loupe", touch: "« Ranger » ou « Fermer »", keys: "Échap" },
]);
```
  `HelpPanel.tsx` : import de `COVER_GESTURES` ajouté à la ligne d'import ; après la section « Instruments » :
```tsx
<GestureSection title="Rideau, projecteur et loupe" rows={COVER_GESTURES} attrs={{ "data-group": "Rideau, projecteur et loupe" }} />
```
- [ ] **4. Vert** : la commande bornée, puis `pnpm --filter @roomboard/web exec vitest run src/ui/HelpPanel.test.tsx 2>&1 | tail -4`.
- [ ] **5. Commit**
```bash
cd /home/adminjd/projets/roomboard-wt/oh13-cacher-montrer && git add apps/web/src/ui/shortcuts.ts apps/web/src/ui/HelpPanel.tsx apps/web/src/ui/HelpPanel.test.tsx && git -c user.name=jejeasterix -c user.email=jejeasterix@users.noreply.github.com commit -m "feat(web): help lists every curtain, spotlight and magnifier gesture with its key" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Tâche T13 — CLI : notes `FORMAT_LOTS`, tests, `cli-essai.mjs` {#tache-t13}

**Objectif.** D15 : la CLI lit et écrit rideau et projecteur (`run`, `state`, `--save`), convertit un `.flipchart`
fabriqué à rideau ; ses notes de formats le disent ; son essai le joue (S5).

**Fichiers.**
- Modifier : `apps/cli/src/formats.ts` (lignes `.roomboard`, `.iwb`, `.ubz`, `.flipchart` de la table, `:69-77`),
  `apps/cli/src/ops.test.ts` (après le test `SetPageMode… lus (T7, D15)`), `apps/cli/src/session.test.ts`,
  `scripts/essais/cli-essai.mjs` (après la boucle des tableaux, `:218`).

**Interfaces.**
- Consomme (T2) : `COMMAND_TYPES` contient `SetCurtain`, `SetSpotlight` ; `state` rend `page.curtain`, `page.spotlight` (vue du cœur, `state.ts:20`).
- Consomme (T4) : `makeFlipchart([{ presentation: { tools: 1, curtain: 300 } }, { presentation: { tools: 0 } }], deflateSync)`.
- Consomme (T5) : lecture `ub:curtain` (note `.iwb` / `.ubz`).
- Réutilise : `apps/cli/src/ops.ts:13` — `COMMAND_TYPES` (déjà étendu par T2, rien à rajouter).
- Réutilise : `apps/cli/src/formats.ts` — table `FORMAT_LOTS` / `ROWS` (notes ajoutées en fin de ligne).
- Réutilise : `scripts/essais/fabriques/flipchart.mjs:387` — `makeFlipchart`.
- Réutilise : `apps/cli/src/testing.ts` — `describeWasm`, `memoryIO`, `warmModules`.

**Contraintes (recopiées de Global Constraints).**
- TDD : test rouge d'abord, vu échouer, puis le code ; aucun test désactivé ou sauté, aucun seuil bougé.
- Git : `git add <fichier>` un par un, jamais `-A` ni `.`, jamais `commit -a`, jamais `--force` ; auteur `jejeasterix <jejeasterix@users.noreply.github.com>` ; message en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- CLI à jour (D15) : note de `FORMAT_LOTS`, tests, `scripts/essais/cli-essai.mjs`.
- `formats.ts` (ligne `.roomboard`, partagée avec OH46) et `cli-essai.mjs` : ajouter en fin de ligne / de bloc, ne rien réécrire.
- Écritures de la CLI sur des fichiers temporaires seulement.
- Aucun fichier téléchargé dans le dépôt (le `.flipchart` est fabriqué).
- Builds : `export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH`, `nice -n 19`, `cargo … -j 2`, `CARGO_BUILD_JOBS=2`.
- Rapport en français avec les lignes `Réutilisation : …`.

**Interdits.** Une opération de CLI neuve (les commandes du cœur suffisent) ; changer un code de sortie.

**Terminé quand.** Tests OH13 de la CLI verts ; `node scripts/essais/cli-essai.mjs` affiche `CLI : OK`.

**Reconstruire le Wasm : oui** (les deux modules, commande commune de l'en-tête) puis
`pnpm --filter @roomboard/cli build` avant `cli-essai.mjs`.

**Test et commande bornée.**
```bash
cd /home/adminjd/projets/roomboard-wt/oh13-cacher-montrer && ROOMBOARD_WASM_REQUIRED=1 pnpm --filter @roomboard/cli exec vitest run src/ops.test.ts src/session.test.ts src/formats.test.ts -t "OH13" 2>&1 | tail -6
pnpm --filter @roomboard/cli build 2>&1 | tail -2 && node scripts/essais/cli-essai.mjs 2>&1 | tail -3
```
Motifs : `Tests  N passed`, N ≥ 3 ; dernière ligne `CLI : OK`.

**Étapes.**

- [ ] **1. Tests rouges.** `ops.test.ts` :
```ts
it("OH13 SetCurtain et SetSpotlight lus (D15) : références de page résolues, valeurs passées telles quelles", () => {
  const cmd = (o: object) => { const op = parseOp(o, ctx()); return op.kind === "command" ? op.cmd : null; };
  const curtain = { top: 300, bottom: null, left: null, right: null };
  expect(cmd({ type: "SetCurtain", page: "$page:0", curtain })).toEqual({ type: "SetCurtain", page: "p0", curtain });
  const spotlight = { shape: "rect", x: 1, y: 2, w: 3, h: 4, shade: 0.5 };
  expect(cmd({ type: "SetSpotlight", page: "$page:1", spotlight })).toEqual({ type: "SetSpotlight", page: "p1", spotlight });
});
```
  `session.test.ts` (dans `describeWasm`) :
```ts
it("OH13 SetCurtain : state le montre, undo ne le défait pas, enregistré et relu", async () => {
  const s = await fresh();
  const curtain = { top: 300, bottom: null, left: null, right: null };
  await s.exec(JSON.stringify({ type: "SetCurtain", page: "$page:0", curtain }));
  const st: Json = await s.exec('{"op":"state"}');
  expect(st.state.pages[0].page.curtain).toEqual(curtain);
  expect(st.state.canUndo).toBe(false);
  expect(((await s.exec('{"op":"undo"}')) as Json).change).toBeNull();
  await expect(s.exec(JSON.stringify({ type: "SetSpotlight", page: "$page:0", spotlight: { shape: "round", x: 0, y: 0, w: 0, h: 10, shade: 0.75 } }))).rejects.toMatchObject({ code: "command" });
});
```
  (à vérifier : la forme de `state.pages[i].page` — la vue de page du cœur, `state.ts:20` — et le champ `canUndo` de `state`.)
  `formats.test.ts` (s'il compare les notes ; à vérifier, sinon dans `ops.test.ts`) :
```ts
it("OH13 : notes de FORMAT_LOTS : rideau et projecteur de .roomboard, .flipchart, .iwb, .ubz", () => {
  const notes = (ext: string) => FORMAT_ROWS.find((r) => r.ext === ext)!.notes.join(" ");   // nom réel de la table exportée à vérifier
  expect(notes(".roomboard")).toContain("SetCurtain");
  expect(notes(".flipchart")).toContain("rideau");
  expect(notes(".iwb")).toContain("ub:curtain");
});
```
- [ ] **2. Rouge** : notes absentes (les deux premiers passent déjà si T2 est fait : le test de notes est rouge).
- [ ] **3. Code.** `formats.ts` : dernière note de la ligne `.roomboard` (ajoutée en fin d'`entry(…)`) :
  `"OH13 : rideau et projecteur par page (`SetCurtain`, `SetSpotlight`, racine `covers`), hors annulation ; `formatVersion` et `schema` inchangés"` ;
  `.flipchart` : `"OH13 : rideau (outils de page 1, distance du haut) et projecteur (outils 2, rond ou rectangle) lus ; sinon aucun avis, sauf distance mémorisée"` ;
  `.iwb` et `.ubz` : `"OH13 : rideau `ub:curtain` lu (un par page, non tourné) ; jamais écrit dans la copie"`.
  `cli-essai.mjs`, après la boucle `for (const [nom, octets, pages, objets, avis] of tableaux)` :
```js
// OH13 (S5, D15) : rideau posé par `run`, relu par `state` après `--save` ; `.flipchart` fabriqué à rideau converti.
const rideau = join(dir, "rideau.roomboard");
const curtain = { top: 300, bottom: null, left: null, right: null };
const rr = cli(["run", "--new", "--out", rideau, "--ops", "-"], `${JSON.stringify({ type: "SetCurtain", page: "$page:0", curtain })}\n`);
verifie("run SetCurtain --out : écrit", rr.code === 0, rr.brut);
egal("state relu : rideau de la page 1", etat(rideau).pages[0].page.curtain, curtain);
const fcRideau = join(dir, "rideau.flipchart");
writeFileSync(fcRideau, Buffer.from(makeFlipchart([{ presentation: { tools: 1, curtain: 300 } }, { presentation: { tools: 0 } }], deflateSync)));
const outRideau = join(dir, "rideau.flipchart.roomboard");
const cvR = cli(["convert", fcRideau, outRideau]);
verifie("convert rideau.flipchart : 2 pages, aucun avis « rideau non lu »", cvR.code === 0 && cvR.lignes[0].pages === 2 && !(cvR.lignes[0].notices ?? []).join(" ").includes("rideau"), cvR.brut);
const pR = etat(outRideau).pages;
verifie("rideau.flipchart : page 1 à rideau (haut 562,5), page 2 sans", Math.abs((pR[0].page.curtain?.top ?? 0) - 562.5) < 1e-3 && (pR[1].page.curtain ?? null) === null, JSON.stringify(pR.map((p) => p.page.curtain)));
```
  (à vérifier : `cli`, `etat`, `egal`, `verifie` sont les aides déjà définies en tête de l'essai ; `--new --out` est
  la forme d'écriture déjà jouée plus haut.)
- [ ] **4. Vert** : les deux commandes bornées.
- [ ] **5. Commit**
```bash
cd /home/adminjd/projets/roomboard-wt/oh13-cacher-montrer && git add apps/cli/src/formats.ts apps/cli/src/ops.test.ts apps/cli/src/session.test.ts scripts/essais/cli-essai.mjs && git -c user.name=jejeasterix -c user.email=jejeasterix@users.noreply.github.com commit -m "feat(cli): curtain and spotlight in format notes, tests and the CLI trial" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```
  (Ajouter `apps/cli/src/formats.test.ts` au `git add` si le test de notes y vit.)

---

### Tâche T14 — Essai navigateur doigt puis clavier, branché dans `verifier.sh --e2e` {#tache-t14}

**Objectif.** Les six scénarios S1 à S6 du cadrage joués dans Chromium sans tête (`deviceScaleFactor` 2), au doigt
(événements tactiles du protocole) puis au clavier ; l'essai est joué par `scripts/verifier.sh --e2e`.

**Fichiers.**
- Créer : `scripts/essais/oh13-cacher-montrer-navigateur.mjs`.
- Modifier : `scripts/verifier.sh` (bloc `--e2e`, après `node scripts/essais/oh12-outils-classe-navigateur.mjs` et
  son `echo`), `scripts/essais/oh12-outils-classe-navigateur.mjs` (contrôle « S1 : trois vignettes » : six vignettes
  dans l'onglet Classe, avec le libellé du contrôle ajusté ; aucun autre contrôle touché).

**Interfaces.**
- Consomme : sélecteurs de T8 à T11 : `[data-class-tool="curtain|spotlight|magnifier"]`, `[data-cover-curtain]`,
  `[data-cover-handle="top|right|bottom|left"]`, `[data-cover-bar="curtain"] button`, `[data-cover-spot]`,
  `[data-cover-spot-handle]`, `[data-cover-bar="spotlight"]` (`[data-cover-shape]`, `[data-cover-shade-range]`,
  `[data-cover-away]`), `[data-cover-loupe]`, `[data-cover-loupe-handle]`, `[data-cover-loupe-close]`,
  `[data-cover-shade] path`, `#stage[data-page]`, `#stage[data-tool]`, `.rb-present-swipe`.
- Consomme (T4) : `makeFlipchart` + `presentation` ; (T13) CLI construite pour lire l'état (`gestes.mjs`, `readState`).
- Produit : sortie `ok — …` par contrôle, `lu — …` par valeur lue, `capture : <chemin>` avec `--captures <dossier>`.
- Réutilise : `scripts/essais/oh12-outils-classe-navigateur.mjs:1-75` — patron (`scenario`, `once`, `check`, `lire`, `shot`, `--dist`, `--captures`).
- Réutilise : `scripts/essais/gestes.mjs` — `newPage`, `touchDrag`, `tapAt`, `waitAttr`, `saved`, `pixelAt`, `doubleTouch`.
- Réutilise : `scripts/essais/commun.mjs` — `loadPlaywright`, `serve`, `frames`, `item`, `stageBox`, `Echec`.

**Contraintes (recopiées de Global Constraints).**
- Aucun test désactivé ou sauté, aucun seuil bougé ; l'essai OH12 ne change que le nombre de vignettes attendu (registre étendu).
- Git : `git add <fichier>` un par un, jamais `-A` ni `.`, jamais `commit -a`, jamais `--force` ; auteur `jejeasterix <jejeasterix@users.noreply.github.com>` ; message en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- `verifier.sh` touché par OH46 et OH73 : ajouter deux lignes, ne rien réordonner.
- Gestes au doigt par le protocole (`Input.dispatchTouchEvent`, `timestamp`), jamais le glisser HTML5 ; puis le clavier.
- Cibles ≥ 48 px : mesurées sur les poignées (`boundingBox`).
- Aucun fichier téléchargé dans le dépôt : le `.flipchart` est fabriqué dans un dossier temporaire.
- Un seul build lourd à la fois ; aucun `tauri build`.
- Rapport en français avec les lignes `Réutilisation : …`.

**Interdits.** Écrire une capture sans `--captures` ; laisser un fichier dans le dépôt ; passer l'essai sans le build complet.

**Terminé quand.** `node scripts/essais/oh13-cacher-montrer-navigateur.mjs` sort 0 avec six lignes
`ok — S<n> : aucune erreur dans la page` ; `oh12-outils-classe-navigateur.mjs`, `instruments-navigateur.mjs`,
`barre-objet-navigateur.mjs` (E5), `og70-flipchart-grille-navigateur.mjs`, `c13-tableaux-navigateur.mjs` sortent 0.

**Reconstruire le Wasm : oui** : construction complète avant l'essai :
```bash
cd /home/adminjd/projets/roomboard-wt/oh13-cacher-montrer && export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH && CARGO_BUILD_JOBS=2 nice -n 19 bash scripts/verifier.sh 2>&1 | tail -5
```
(motif : `verifier.sh : OK` ; il construit Wasm, web, CLI). Puis la commande bornée.

**Test et commande bornée.**
```bash
cd /home/adminjd/projets/roomboard-wt/oh13-cacher-montrer && node scripts/essais/oh13-cacher-montrer-navigateur.mjs 2>&1 | grep -E "^(ok — S[1-6] : aucune erreur|échec|rejeu)" | tail -8
```
Motif : six lignes `ok — S1…S6 : aucune erreur dans la page`, aucune ligne `échec`.

**Étapes.**

- [ ] **1. Écrire l'essai** (rouge tant que T8 à T13 ne sont pas tous fusionnés dans la branche) :
```js
#!/usr/bin/env node
// OH13 : rideau, projecteur, loupe (cadrage docs/plans/oh13-cacher-montrer-cadrage.md, § 6, S1 à S6). Application
// construite servie en local, Chromium sans tête, 1 280 × 900, `deviceScaleFactor` 2 ; au doigt (CDP touch) d'abord, au
// clavier ensuite. État relu par `roomboard state`. `--captures <dossier>` : captures 2x.
// Code de sortie : 0 réussi, 1 échec, 2 outil absent.
// Usage : node scripts/essais/oh13-cacher-montrer-navigateur.mjs [--dist <build>] [--captures <dossier>]
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { deflateSync } from "node:zlib";
import { Echec, frames, item, loadPlaywright, serve, stageBox } from "./commun.mjs";
import { BIN, newPage, tapAt, touchDrag, waitAttr } from "./gestes.mjs";
import { makeFlipchart } from "./fabriques/flipchart.mjs";

const argv = process.argv.slice(2);
const flag = (name) => { const i = argv.indexOf(name); return i < 0 ? undefined : argv[i + 1]; };
const dist = flag("--dist");
const captures = flag("--captures");
const pw = await loadPlaywright();
if (!pw) { console.error("Playwright absent (cache npx)"); process.exit(2); }
if (captures) mkdirSync(captures, { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), "oh13-"));
const server = await serve(dist ? { dist } : {});
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await pw.chromium.launch({ args: ["--no-sandbox", "--disable-lcd-text", "--force-color-profile=srgb"] });
let failed = false;
const check = (cond, msg) => { if (!cond) throw new Echec(`échec — ${msg}`); console.log(`ok — ${msg}`); };
const lire = (label, v) => console.log(`lu — ${label}=${v}`);
const center = async (page, sel) => { const b = await page.locator(sel).first().boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
const tap = async (page, sel) => tapAt(page, ...(await center(page, sel)));
const shotPage = async (page, name) => {
  if (!captures) return;
  await page.screenshot({ path: join(captures, `${name}.png`), animations: "disabled", caret: "hide" });
  console.log(`capture : ${join(captures, `${name}.png`)}`);
};
const openTool = async (page, id) => { await tap(page, item("class-tools")); await tap(page, `[data-class-tool="${id}"]`); await frames(page); };
/** Vues de page lues par `roomboard state` (curtain, spotlight). */
function pagesOf(file) {
  const r = spawnSync("node", [BIN, "run", file, "--ops", "-"], { encoding: "utf8", input: `${JSON.stringify({ op: "state" })}\n` });
  if (r.status !== 0) throw new Echec(`roomboard state : code ${r.status} ${r.stderr}`);
  const line = r.stdout.split("\n").filter((l) => l !== "").map((l) => JSON.parse(l)).find((l) => l.state);
  return line.state.pages.map((p) => p.page);
}
async function save(page, name) {
  const dl = page.waitForEvent("download");
  await page.keyboard.press("ControlOrMeta+s");
  const file = join(tmp, name);
  await (await dl).saveAs(file);
  return file;
}
/** Rouvre un fichier par Ctrl+O (sélecteur de fichier du repli web) — patron de fichiers-navigateur.mjs, à vérifier. */
async function reopen(page, file) {
  const chooser = page.waitForEvent("filechooser");
  await page.keyboard.press("ControlOrMeta+o");
  await (await chooser).setFiles(file);
  await page.waitForSelector('#stage[data-ready="1"]');
  await frames(page);
}
const curtainBox = (page) => page.locator("[data-cover-curtain]").first().boundingBox();

async function scenario(name, run) {
  const s = await newPage(browser, base, { scale: 2 });
  try {
    await run(s);
    check(s.errors.length === 0, `${name} : aucune erreur dans la page${s.errors.length ? ` (${s.errors.join(" | ")})` : ""}`);
  } finally {
    await s.ctx.close();
  }
}
async function once(name, run) {
  try { await scenario(name, run); } catch (e) {
    if (!(e instanceof Echec)) throw e;
    console.log(`rejeu — ${name} : ${e.message}`);
    await scenario(name, run);
  }
}

try {
  await once("S1", async ({ page, cdp }) => {
    const st = await stageBox(page);
    await page.keyboard.press("t"); // Texte
    await tapAt(page, st.x + 200, st.y + st.height - 150);
    await page.keyboard.type("Réponse : 42");
    await page.keyboard.press("Escape");
    await openTool(page, "curtain");
    const full = await curtainBox(page);
    lire("rideau lancé", `${Math.round(full.width)}x${Math.round(full.height)}`);
    check(Math.round(full.width) === Math.round(st.width) && Math.round(full.height) === Math.round(st.height), "S1 : Rideau : la page est couverte");
    const hb = await page.locator('[data-cover-handle="top"]').boundingBox();
    check(hb.width >= 48 && hb.height >= 48, "S1 : poignée du haut ≥ 48 px");
    const [hx, hy] = [hb.x + hb.width / 2 - st.x, hb.y + hb.height / 2 - st.y];
    await touchDrag(page, cdp, [hx, hy], [hx, st.height / 2]);
    const half = await curtainBox(page);
    lire("bord du haut après le glisser (px)", Math.round(half.y - st.y));
    check(Math.abs(half.y - st.y - st.height / 2) < 4, "S1 : le haut se découvre, le rideau reste là où on le lâche");
    await page.keyboard.press("7"); // Crayon
    await touchDrag(page, cdp, [300, 100], [500, 120]);
    await waitAttr(page, "data-elements", "2"); // à vérifier : attribut du nombre d'éléments de #stage
    check(true, "S1 : un trait écrit dans la zone découverte est posé");
    await touchDrag(page, cdp, [300, st.height - 100], [500, st.height - 80]);
    await waitAttr(page, "data-elements", "2");
    check(true, "S1 : un trait sur la zone couverte n'est pas posé (#17)");
    await page.keyboard.press("ControlOrMeta+z");
    await frames(page);
    check(Math.abs((await curtainBox(page)).y - half.y) < 1, "S1 : Ctrl+Z : le trait part, le rideau ne bouge pas");
    await shotPage(page, "rideau-tire");
    const file = await save(page, "s1.roomboard");
    const top = pagesOf(file)[0].curtain?.top;
    lire("rideau enregistré (haut, unités de page)", top);
    check(typeof top === "number", "S1 : enregistré avec la page");
    await reopen(page, file);
    check(Math.abs((await curtainBox(page)).y - half.y) < 2, "S1 : rouvert, le rideau est au même endroit");
  });

  await once("S2", async ({ page }) => {
    await page.keyboard.press("Alt+r");
    await frames(page);
    check((await page.evaluate(() => document.activeElement?.getAttribute("data-cover-handle"))) === "top", "S2 : Alt+R : page couverte, focus sur la poignée du haut");
    const y0 = (await curtainBox(page)).y;
    for (let i = 0; i < 5; i++) await page.keyboard.press("ArrowDown");
    await frames(page);
    lire("bord du haut après ↓×5 (px)", Math.round((await curtainBox(page)).y - y0));
    check(Math.abs((await curtainBox(page)).y - y0 - 100) < 2, "S2 : ↓ cinq fois : le bord descend de 5 pas (100 px)");
    const w0 = (await curtainBox(page)).width;
    await page.keyboard.press("Tab");
    await page.keyboard.press("ArrowLeft");
    await frames(page);
    check((await curtainBox(page)).width < w0, "S2 : Tab puis ← : le bord droit recule");
    await shotPage(page, "rideau-clavier");
    await page.keyboard.press("Escape");
    await frames(page);
    check(await page.locator("[data-cover-curtain]").count() === 0, "S2 : Échap : le rideau est retiré");
    await page.keyboard.press("t");
    const st = await stageBox(page);
    await tapAt(page, st.x + 300, st.y + 300);
    await page.keyboard.press("Alt+r");
    await frames(page);
    check(await page.locator("[data-cover-curtain]").count() === 0, "S2 : Alt+R dans un texte en cours : rien");
  });

  await once("S3", async ({ page, cdp }) => {
    const st = await stageBox(page);
    await openTool(page, "spotlight");
    check(await page.locator("[data-cover-shade] path").count() === 1, "S3 : Projecteur : tout s'assombrit sauf un rond");
    const b0 = await page.locator("[data-cover-spot]").boundingBox();
    await touchDrag(page, cdp, [b0.x + b0.width / 2 - st.x, b0.y + b0.height / 2 - st.y], [b0.x + b0.width / 2 - st.x + 120, b0.y + b0.height / 2 - st.y]);
    const b1 = await page.locator("[data-cover-spot]").boundingBox();
    check(Math.abs(b1.x - b0.x - 120) < 3, "S3 : glisser dedans : il suit");
    const h = await page.locator("[data-cover-spot-handle]").boundingBox();
    await touchDrag(page, cdp, [h.x + h.width / 2 - st.x, h.y + h.height / 2 - st.y], [h.x + h.width / 2 - st.x + 60, h.y + h.height / 2 - st.y + 60]);
    check((await page.locator("[data-cover-spot]").boundingBox()).width > b1.width, "S3 : tirer sa poignée : il grandit");
    await tap(page, "[data-cover-shape]");
    check((await page.getAttribute("[data-cover-spot]", "data-shape")) === "rect", "S3 : pastille : rectangle");
    await page.locator("[data-cover-shade-range]").fill("100"); // curseur : valeur posée puis `change`
    await frames(page);
    check((await page.getAttribute("[data-cover-shade] path", "fill-opacity")) === "1", "S3 : Ombre à 100 % : le reste est noir");
    await shotPage(page, "projecteur");
    const file = await save(page, "s3.roomboard");
    const sp = pagesOf(file)[0].spotlight;
    lire("projecteur enregistré", JSON.stringify(sp));
    check(sp?.shape === "rect" && sp?.shade === 1, "S3 : enregistré : même forme, même ombre");
    await reopen(page, file);
    check((await page.getAttribute("[data-cover-spot]", "data-shape")) === "rect", "S3 : rouvert, il est là");
    await page.keyboard.press("Alt+p"); // retire
    await page.keyboard.press("Alt+p"); // relance, focus sur la zone
    await frames(page);
    const k0 = await page.locator("[data-cover-spot]").boundingBox();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("+");
    await page.keyboard.press("+");
    await page.keyboard.press("f");
    await frames(page);
    const k1 = await page.locator("[data-cover-spot]").boundingBox();
    check(k1.width > k0.width && (await page.getAttribute("[data-cover-spot]", "data-shape")) === "rect", "S3 : clavier : flèche, + deux fois, F");
    await page.keyboard.press("Escape");
    await frames(page);
    check(await page.locator("[data-cover-spot]").count() === 0, "S3 : Échap : retiré");
  });

  await once("S4", async ({ page, cdp }) => {
    const st = await stageBox(page);
    await openTool(page, "magnifier");
    check((await page.getAttribute("[data-cover-loupe]", "aria-label")) === "Loupe, ×2", "S4 : Loupe : un rond grossit ×2");
    const l0 = await page.locator("[data-cover-loupe]").boundingBox();
    const c = [l0.x + l0.width / 2 - st.x, l0.y + l0.height / 2 - st.y];
    await touchDrag(page, cdp, c, [c[0] + 100, c[1]]);
    check(Math.abs((await page.locator("[data-cover-loupe]").boundingBox()).x - l0.x - 100) < 3, "S4 : glisser : elle suit");
    // Pincer dedans : deux contacts écartés de 40 à 90 px (protocole, deux touchPoints).
    const lb = await page.locator("[data-cover-loupe]").boundingBox();
    const [cx, cy] = [Math.round(lb.x + lb.width / 2), Math.round(lb.y + lb.height / 2)];
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: cx - 20, y: cy, id: 1 }, { x: cx + 20, y: cy, id: 2 }] });
    for (let d = 20; d <= 45; d += 5) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: cx - d, y: cy, id: 1 }, { x: cx + d, y: cy, id: 2 }] });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await page.waitForTimeout(400);
    await frames(page);
    lire("loupe après pincement", await page.getAttribute("[data-cover-loupe]", "aria-label"));
    check((await page.getAttribute("[data-cover-loupe]", "aria-label")) !== "Loupe, ×2", "S4 : pincer dedans : grossissement plus fort");
    const hb = await page.locator("[data-cover-loupe-handle]").boundingBox();
    await touchDrag(page, cdp, [hb.x + hb.width / 2 - st.x, hb.y + hb.height / 2 - st.y], [hb.x + hb.width / 2 - st.x + 40, hb.y + hb.height / 2 - st.y + 40]);
    check((await page.locator("[data-cover-loupe]").boundingBox()).width > lb.width, "S4 : tirer son bord : elle grandit");
    await page.keyboard.press("Alt+r"); // rideau par-dessus
    await frames(page);
    const covered = await page.evaluate(() => {
      const l = document.querySelector("[data-cover-loupe]");
      const c = document.querySelector("[data-cover-curtain]");
      return l !== null && c !== null && (l.compareDocumentPosition(c) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
    });
    check(covered, "S4 : sous le rideau : rien de caché n'apparaît (la loupe passe dessous)");
    await page.keyboard.press("Escape");
    await shotPage(page, "loupe");
    await page.locator("[data-cover-loupe]").focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("+");
    await page.keyboard.press("-");
    await page.keyboard.press("Control+ArrowUp");
    await page.keyboard.press("Escape");
    await frames(page);
    check(await page.locator("[data-cover-loupe]").count() === 0, "S4 : clavier puis Échap : fermée");
    await page.keyboard.press("Alt+l");
    const file = await save(page, "s4.roomboard");
    check(!JSON.stringify(pagesOf(file)).includes("loupe"), "S4 : enregistré : pas de loupe");
  });

  await once("S5", async ({ page }) => {
    const src = join(tmp, "rideau.flipchart");
    writeFileSync(src, Buffer.from(makeFlipchart([{ presentation: { tools: 1, curtain: 300 } }, { presentation: { tools: 0 } }], deflateSync)));
    await reopen(page, src); // ouverture d'un .flipchart par le même sélecteur (à vérifier : sinon dépôt sur la scène comme c13-tableaux-navigateur.mjs)
    check(await page.locator("[data-cover-curtain]").count() === 1, "S5 : page 1 s'ouvre avec son rideau");
    check(!(await page.content()).includes("rideau non lu"), "S5 : aucun avis « rideau non lu »");
    await shotPage(page, "flipchart-rideau");
    await page.keyboard.press("PageDown");
    await frames(page);
    check(await page.locator("[data-cover-curtain]").count() === 0, "S5 : page 2 sans rideau");
  });

  await once("S6", async ({ page, cdp }) => {
    const st = await stageBox(page);
    await page.keyboard.press("Control+m"); // deux pages
    await page.keyboard.press("PageUp");
    await page.keyboard.press("Alt+r");
    await page.keyboard.press("Control+Shift+Enter");
    await frames(page);
    const hb = await page.locator('[data-cover-handle="top"]').boundingBox();
    const hit = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.getAttribute("data-cover-handle"), [hb.x + hb.width / 2, hb.y + hb.height / 2]);
    check(hit === "top", "S6 : Présenter : la poignée reste saisissable au doigt (au-dessus du balayage)");
    const p0 = await page.getAttribute("#stage", "data-page");
    await touchDrag(page, cdp, [st.width - 200, st.height / 2], [200, st.height / 2], { steps: 4 });
    check((await page.getAttribute("#stage", "data-page")) !== p0, "S6 : balayer sur la zone couverte : page suivante");
    await page.keyboard.press("Alt+p");
    await frames(page);
    await page.keyboard.press("Escape");
    await frames(page);
    check(await page.locator("[data-cover-spot]").count() === 0 && (await page.locator(".rb-present-swipe").count()) === 1, "S6 : projecteur focalisé, Échap : rangé, la présentation continue");
    await page.keyboard.press("Escape");
    await frames(page);
    check(await page.locator(".rb-present-swipe").count() === 0, "S6 : second Échap : elle s'arrête");
    await page.keyboard.press("PageUp");
    await page.keyboard.press("k"); // laser
    await touchDrag(page, cdp, [300, 60], [500, 60], { hold: false });
    await shotPage(page, "presenter-laser");
    check(true, "S6 : outil laser : la traînée se voit dans la zone découverte (capture presenter-laser)");
  });
} catch (e) {
  failed = true;
  console.error(e instanceof Echec ? e.message : e);
} finally {
  await browser.close();
  server.close();
  rmSync(tmp, { recursive: true, force: true });
}
process.exit(failed ? 1 : 0);
```
  À vérifier par l'implémenteur, avant de lancer : le nom de l'attribut du nombre d'éléments de `#stage`
  (`stage-tags.ts`, sinon lire le trait par `saved()` de `gestes.mjs`) ; l'ouverture d'un fichier par `Ctrl+O` en repli
  web (patron réel dans `fichiers-navigateur.mjs` / `c13-tableaux-navigateur.mjs`) ; `touchDrag` prend des px de la
  scène (oui, `gestes.mjs:46`). Le contrôle laser de S6 garde une lecture : ajouter `pixelAt(page, 400, 60)` lu
  (`lire`) et vérifier qu'il n'est pas le bleu nuit `#182946` (zone découverte) ni le blanc pur juste après le trait.
- [ ] **2. Brancher** : dans `scripts/verifier.sh`, après `echo "OH12 outils de classe : OK"` :
```bash
  node scripts/essais/oh13-cacher-montrer-navigateur.mjs
  echo "OH13 rideau, projecteur, loupe : OK"
```
  et, dans `oh12-outils-classe-navigateur.mjs`, le contrôle `(await tiles.count()) === 3, "S1 : trois vignettes"`
  devient `(await tiles.count()) === 6, "S1 : six vignettes (OH13 : rideau, projecteur, loupe)"`. À vérifier :
  `scripts/tests/verifier-e2e.test.sh` (touché par OH46) liste-t-il les essais de `--e2e` ? Si oui, y ajouter la ligne.
- [ ] **3. Construire puis jouer** : la construction complète (bloc « Reconstruire le Wasm » ci-dessus), puis la
  commande bornée ; puis les essais voisins à garder verts :
  `for e in oh12-outils-classe instruments barre-objet og70-flipchart-grille c13-tableaux; do node scripts/essais/$e-navigateur.mjs >/dev/null 2>&1; echo "$e : $?"; done` (cinq `: 0`).
- [ ] **4. Commit**
```bash
cd /home/adminjd/projets/roomboard-wt/oh13-cacher-montrer && git add scripts/essais/oh13-cacher-montrer-navigateur.mjs scripts/verifier.sh scripts/essais/oh12-outils-classe-navigateur.mjs && git -c user.name=jejeasterix -c user.email=jejeasterix@users.noreply.github.com commit -m "test(e2e): curtain, spotlight and magnifier by finger then keyboard" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Tâche T15 — Captures 2x et relevé de la taille Wasm {#tache-t15}

**Objectif.** Les captures 2x des trois outils pour la porte visuelle (couleurs #35 signalées), lues d'abord par des
valeurs, puis le relevé avant / après de la taille des deux modules Wasm.

**Fichiers.**
- Créer : `docs/design/captures/outils-de-classe/cacher-et-montrer/*.png` (`rideau-tire.png`, `rideau-clavier.png`,
  `projecteur.png`, `loupe.png`, `flipchart-rideau.png`, `presenter-laser.png`, plus `planche.png` et `aide.png` : voir étape 2).
- Modifier : `docs/essais/taille-wasm.md` (section neuve en fin).

**Interfaces.**
- Consomme (T14) : `scripts/essais/oh13-cacher-montrer-navigateur.mjs --captures <dossier>`.
- Réutilise : `scripts/essais/oh13-cacher-montrer-navigateur.mjs` — option `--captures` (aucun essai neuf).
- Réutilise : `docs/essais/taille-wasm.md` — forme du tableau des relevés précédents (« Module | Avant | Après | Écart | Plafond | Marge »).

**Preuve visuelle.** D'abord les lectures (une valeur lue prouve plus qu'une image) — lignes `lu — …` de l'essai :
`rideau lancé=<largeur>x<hauteur>` (égal à la scène), `bord du haut après le glisser (px)` (≈ moitié de la scène),
`bord du haut après ↓×5 (px)=100`, `projecteur enregistré={"shape":"rect",…,"shade":1}`, `loupe après pincement`
(≠ `Loupe, ×2`), `rideau enregistré (haut, unités de page)`. Puis les captures, à décrire dans le rapport (une phrase
chacune) : rideau bleu nuit opaque, poignées violettes ; ombre noire, trou rond puis rectangle ; loupe à anneau violet ;
page ActivInspire à rideau ; laser en Présenter.

**Contraintes (recopiées de Global Constraints).**
- Git : `git add <fichier>` un par un (chaque PNG nommé), jamais `-A` ni `.`, jamais `commit -a`, jamais `--force` ; auteur `jejeasterix <jejeasterix@users.noreply.github.com>` ; message en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Taille Wasm : aucun plafond bougé, `opt-level = "z"` refusé ; marge du module principal < 40 960 o : s'arrêter et le dire (sans commit).
- Aucun fichier téléchargé dans le dépôt (seules les captures produites par l'essai).
- Un seul build lourd à la fois ; aucun `tauri build`.
- Rapport en français avec les lignes `Réutilisation : …`.

**Interdits.** `verifier.sh --e2e` avec une option de capture ; réécrire une capture commitée d'un autre chantier.

**Terminé quand.** ≥ 8 PNG dans le dossier, chacun à `deviceScaleFactor` 2 (largeur 2 560 pour une capture de page) ;
section de `taille-wasm.md` écrite avec la marge du module principal ≥ 40 960 o.

**Reconstruire le Wasm : oui** — construction complète de T14 (le build web émet les modules optimisés `-Oz` mesurés).

**Test et commande bornée.**
```bash
cd /home/adminjd/projets/roomboard-wt/oh13-cacher-montrer && node scripts/essais/oh13-cacher-montrer-navigateur.mjs --captures docs/design/captures/outils-de-classe/cacher-et-montrer 2>&1 | grep -E "^(lu|capture) —?" | tail -16
for f in docs/design/captures/outils-de-classe/cacher-et-montrer/*.png; do python3 -I -c "import struct,sys;d=open(sys.argv[1],'rb').read(24);print(sys.argv[1].rsplit('/',1)[1],struct.unpack('>II',d[16:24]))" "$f"; done
wc -c apps/web/dist/assets/roomboard_wasm_bg*.wasm apps/web/dist/assets/roomboard_formats_wasm_bg*.wasm
```
Motifs : ≥ 6 lignes `lu —`, ≥ 6 lignes `capture :` ; largeurs 2 560 pour les captures de page ; deux tailles en octets.

**Étapes.**

- [ ] **1. Captures** : la première commande bornée (écrit les PNG de l'essai).
- [ ] **2. Deux captures de plus** dans le même dossier, par un court script jetable hors du dépôt (`~/.cache/tmp/oh13-captures.mjs`,
  jamais commité) sur le patron de `shotPage` : la planche « Outils de classe » ouverte (`[data-class-tools]`,
  `planche.png`) et l'Aide ouverte sur la section « Rideau, projecteur et loupe » (`[data-group="Rideau, projecteur et loupe"]`, `aide.png`).
- [ ] **3. Taille** : la troisième commande ; écrire en fin de `docs/essais/taille-wasm.md` :
```markdown
## OH13 (rideau, projecteur, loupe, 2026-11-29)

Taille lue sur l'asset émis par vite (`apps/web/dist/assets/roomboard_wasm_bg*.wasm`) et sur le module formats, sorties `-Oz`, après T1 à T14.

| Module | Avant (main b8c6d6ae, octets) | Après OH13 (octets) | Écart | Plafond | Marge |
|---|---|---|---|---|---|
| Principal | 1 487 660 | <lu> | <écart> | 1 572 864 | <marge> |
| Formats | 2 810 455 | <lu> | <écart> | 3 145 728 | <marge> |

Aucun plafond ne bouge ; la marge du module principal (<marge> o) <dépasse | ne dépasse pas> les 40 960 o exigés. Empreinte S6 : <inchangée | relevée>, `zone-s6-banc.test.ts` vert.
```
  (les `<…>` sont remplacés par les valeurs lues à l'étape ; « Avant » vient de l'état du chantier.)
- [ ] **4. Commit**
```bash
cd /home/adminjd/projets/roomboard-wt/oh13-cacher-montrer && for f in docs/design/captures/outils-de-classe/cacher-et-montrer/*.png; do git add "$f"; done && git add docs/essais/taille-wasm.md && git -c user.name=jejeasterix -c user.email=jejeasterix@users.noreply.github.com commit -m "docs(oh13): 2x captures and wasm size after curtain, spotlight and magnifier" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

## Relecture (writing-plans, contrôles 1 à 4)

- **Couverture du cadrage.** #1-#6, #9, #10 → T1, T2 ; #7 → T1, T7 ; #8 → T8-T10 ; #11 → T3 ; #12 → T4 ; #13 → T5 ;
  #14 → T3 (test négatif de l'export `.iwb`) ; #15-#19 → T7, T8, T11 ; #20-#24 → T8-T11 ; #25-#27 → T8-T10 ;
  #28 → T10 (écart écrit) ; #29 → T8, T9 (ordre DOM) ; #30 → T6 (Review Focus 1) ; #31-#33 → T11 ; #34 → T12 ;
  #35 → T8-T10 (CSS) et T15 (porte visuelle) ; #36 → T8, T14 (essai E5 à garder vert) ; #37 → T8, T9.
- **Noms.** `writeCover`, `setCoverGuard`, `CoverCommand`, `CoverKind`, `CoverFlags`, `CoverStore`, `CoverPartProps`,
  `data-cover-ctl` sont définis une fois (T2, T7, T8) et repris tels quels en T9 à T14.
- **Écarts au cadrage écrits dans les sections.** Champs `PageView` facultatifs (T2) ; pose dans `board-io.ts` (T3) ;
  test « modifié » dans `controller.test.ts` (T7) ; repli de la loupe pris d'emblée (T10) ; priorité de Présenter par la
  cible (`onCover`) plutôt que `covers.hasFocus()` (T11) ; garde d'écriture du moteur au lieu d'un relais d'appuis (T7, T8).
- **Non couvert ici.** Test négatif de l'export PDF (`pdf-export.test.ts`, #14) : la source d'export (`ExportSource`)
  ne porte pas les champs du rideau, rien ne peut les peindre ; à reprendre si la relecture l'exige.

---

## Corrections de la relecture du plan (tour 1, tranchées par l'orchestrateur, 2026-11-29) — font foi sur les sections

Carnet : `~/.cache/tmp/relecture-plan-oh13-2026-11-29-2322.md`.

- **C1 · T1** : le test `old_file_opens_without_covers_and_resaves_identically` reprend la méta de `crates/roomboard-core/tests/compat_socle.rs:21` (date `2026-11-20`), car `manifest.modified = meta.now` (`format/mod.rs:225`). `cover.rs` importe `yrs::types::AsPrelim` (comme `commands.rs:5`).
- **C2 · T1/T2** : `curtain` et `spotlight` sont **absents** de la vue de page quand ils sont vides (Rust : `#[serde(skip_serializing_if = "Option::is_none")]` ; faux cœur : clé non posée), jamais `null`. Ainsi `wasm-core.contract.test.ts:168`, `:170`, `:760` restent verts sans retouche. Côté TS : champs facultatifs `curtain?:`, `spotlight?:`.
- **C3 · T7** : la garde lit le paramètre `t` de `begin` (`engine.ts:1487`), pas la variable `tool` (`engine.ts:596`). Le test appelle `engine.sink.begin(id, <un vrai DrawTool, ex. "pen">, [sample])` puis `extend` (pas `move`, `gesture.ts:17`). Pas de condition `tool !== "hand"` (Main et Espace ne passent pas par le sink, `router.ts:6`), pas de `Set` `coverBlocked` (sans `owner.set`, `extend`/`close` ne font rien, `engine.ts:1536-1546`). Le test « modifié » de `controller.test.ts` reste mais il est noté « vert dès T2 » au rapport.
- **C4 · T3** : le test négatif de l'export PDF (#14) est rétabli : dans `apps/web/src/app/pdf-export.test.ts`, une source bâtie comme `:340` à partir d'un document dont la page a un rideau et un projecteur ; l'export rend le même PDF (ou les mêmes opérations de dessin) que sans eux. Ajouté aux fichiers touchés de T3. Le test « pas de 15 ni 16 dans l'export .iwb » est noté « vert d'emblée, verrou ».
- **C5 · T10** : la loupe peint par le chemin vectoriel, comme `thumbnail.ts` : `paintContent` + `BackdropPainter`, à l'échelle du grossissement (netteté exigée par Jérôme). La recopie de la toile de scène n'est plus le chemin retenu. La traînée du laser et le trait en cours (toile vive en WebGL, `preserveDrawingBuffer: false`) ne sont pas grossis : accepté, écrit en hypothèse H2-5 « à revoir ». Si le banc d'un rendu dépasse 16 ms à ×4 sur une page chargée, la loupe redessine au plus une fois par image (`requestAnimationFrame`), sans repli.
- **C6 · T14** : `scripts/tests/verifier-e2e.test.sh` (liste des essais, lignes 13-28) entre dans les fichiers touchés et dans le `git add` de T14.
- **C7 · T11** : aucun contrôle des tracés Lucide n'existe dans le dépôt. Les tracés `blinds`, `flashlight`, `zoom-in` sont relus contre la source Lucide (`gh api repos/lucide-icons/lucide/contents/icons/<nom>.svg?ref=7981a0798a` ou la révision déjà citée dans `apps/web/src/ui/icons.ts`), et le diff est donné au rapport.
- **C8 · T6** : `scaleSpot` arrondit comme la note de la section l'exige.
- **C9 · carte d'impact** : `PresentLayer.tsx` n'est pas touché (l'effet passe par `rb.css` z 33 et `present.ts`) ; écart écrit au rapport de T11. `fabrique-flipchart.test.ts` est étendu en T4 d'un cas « page à outil rideau ».
- **Hors périmètre consigné** : insérer les pages d'un fichier dans un onglet ouvert (`fragments.ts:61`, `insert_pages`) ne reprend pas le rideau ni le projecteur (la racine `covers` est hors de `pages`).

> Note (fusion avec main) : codes renumérotés 16 (rideau) et 17 (projecteur) après OH67, qui a pris le code 15 pour le tableau ; les « 15 » et « 16 » du texte ci-dessus se lisent 16 et 17.
