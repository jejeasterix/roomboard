# OG89 — flux BoardList : polygone rempli, alignement, format de page, `<path>`, coins arrondis — plan d'exécution

> Exécution : étage 3 de nouvelle-feature — l'orchestrateur lit la table, une tâche = sa section.

| id | titre | dépend de | fichiers touchés | worktree | subagent | preuve | scénario | section |
|----|-------|-----------|------------------|----------|----------|--------|----------|---------|
| T1 | Codec, modèle et écrivain Rust (grammaire DA1, W2) | — | `crates/roomboard-formats/src/board.rs`, `crates/roomboard-formats/src/board/write.rs`, `crates/roomboard-formats/src/board/read.rs` (littéraux, bras `finite`), `crates/roomboard-formats/src/flipchart/read.rs` (littéral), `crates/roomboard-formats/tests/board_roundtrip.rs` (littéraux) | isolé | concepteur-critique | `cargo test -p roomboard-formats --lib <nom> \| grep -E '^test .*<nom> \.\.\. ok$\|test result'` : ligne `ok` pour `golden_w2_parses_to_the_expected_pages`, `w2_grammar_accepts_and_refuses_like_the_page`, `iwb_of_w2_keeps_polygon_round_corners_alignment_and_a_tall_frame`, `bad_streams_are_bad_list` ; clippy `-D warnings` propre | S1 | #tache-t1 |
| T2 | Codec TS à parité (grammaire DA1, W2) | — | `apps/web/src/platform/board-list.ts`, `apps/web/src/platform/board-list.test.ts`, `apps/web/src/app/board-io.ts` (bras `polygon` provisoire de `place`, bras de `outsideFrame`) | isolé | concepteur-critique | `vitest run src/platform/board-list.test.ts -t "OG89" --reporter=verbose \| grep -E '✓ .*OG89\|Tests '` : `✓ … OG89 : flux témoin W2`, `Tests  4 passed` ; `-t "W1"` sur `board-io.test.ts` : `✓` ; `tsc --noEmit` sans `error TS` | S1 | #tache-t2 |
| T3 | Lecteur Rust : `<path>`, polygone rempli, alignement, coins, portrait | T1 | `crates/roomboard-formats/src/board/read.rs`, `crates/roomboard-formats/tests/board_roundtrip.rs` | isolé | implementeur-tdd | `cargo test -p roomboard-formats --lib <nom> \| grep -E '^test .*<nom> \.\.\. ok$\|test result'` : ligne `ok` pour `iwb_and_ubz_paths_are_read`, `tall_frame_gives_portrait_pages`, `ubz_pressure_stroke_and_tools_on_page_3` ; `--test board_roundtrip` : ligne `ok` pour `iwb_copy_reads_back_as_w2_with_file_orientation` ; clippy propre | S2 | #tache-t3 |
| T4 | Pose côté page : polygone (trois commandes, réduction itérative), coins, alignement, portrait | T2 | `apps/web/src/app/board-io.ts`, `apps/web/src/app/board-io.test.ts` | isolé | concepteur-critique | `vitest run src/app/board-io.test.ts -t "OG89" --reporter=verbose \| grep -E '✓ .*OG89\|Tests '` : `✓ … OG89 D7 : polygone de 200 000 sommets`, `Tests  6 passed` ; `-t "W1"` : `✓` ; `tsc --noEmit` sans `error TS` | S2 | #tache-t4 |
| T5 | CLI (D15 du profil), fabrique `iwbChemins()`, essai, table des codes | T3, T4 | `apps/cli/src/formats.ts`, `apps/cli/src/formats.test.ts`, `scripts/essais/fabriques/tableaux.mjs`, `scripts/essais/cli-essai.mjs`, `docs/plans/usage-c13-lot1-svg-iwb-ubz-PLAN.md` | isolé | implementeur-tdd | `node scripts/essais/cli-essai.mjs` → `CLI : OK` avec la ligne `chemins.iwb : 4 polygones remplis` ; `vitest run src/formats.test.ts -t "OG89" --reporter=verbose \| grep -E '✓ .*OG89\|Tests '` : `✓`, `Tests  1 passed` | S2 | #tache-t5 |
| T6 | Preuves : prototype OG58 sans `assemble.mjs`, corpus avant/après, suite complète et tailles | T5 | `docs/essais/og89-boardlist.md` (neuf) ; hors dépôt `~/.cache/tmp/og89-*` | isolé | implementeur-tdd | deux `"same":true` (S3) ; `0 écart non expliqué` (S4) ; durées de `convert` avant/après relevées ; `verifier.sh --e2e` → `OK` ; `module Wasm : 1418253 octets` ; `module formats` < 3 145 728 ; `docs/essais/og89-boardlist.md` écrit. Sinon : tâche **bloquée**, remontée à l'orchestrateur | S3, S4, S5 | #tache-t6 |

Vagues : **V1** T1 ∥ T2 · **V2** T3 ∥ T4 · **V3** T5 · **V4** T6. Aucune paire d'une même vague ne partage un fichier.

**Goal :** le flux `BoardList` porte polygone rempli, alignement du texte, format de page, `<path>` hors Notebook et coins arrondis, à parité Rust et TS, pour que les imports PDF et Office arrivent en objets modifiables fidèles.

**Architecture :** des codes **ajoutés** au flux (10 format de page, 11 polygone, 12 suffixe d'alignement, forme 4 rectangle arrondi), jamais modifiés : tout flux d'aujourd'hui reste identique à l'octet (DA1). Le lecteur Rust du module `formats` les produit ; la page les pose par des commandes existantes du cœur (`AddShape` → `ShapeToPolygon` → `SetLinePoints`, `look`, `SetPageMode`, `AddPage.mode`, DA2). Le cœur et le module Wasm principal ne changent pas d'un octet (D1).

**Tech Stack :** Rust (crate `roomboard-formats`, `quick-xml`), TypeScript (Vitest), CLI Node `apps/cli`.

**Spec :** `docs/plans/og89-boardlist-cadrage.md`

## Global Constraints

- Charge VM : builds lourds et `verifier.sh` sous `flock ~/.cache/tmp/roomboard-build-1.lock` ou `-2.lock`, seulement si la charge 5 min (`cut -d' ' -f2 /proc/loadavg`) < 16, en `nice -n 19`, `cargo … -j 2` ; suites complètes (`cargo test`, `npx vitest run`, `pnpm -r test`) par `node ~/.claude/scripts/vm/suite-vm.cjs -- <commande>` ; test isolé ou `tsc` court sans enveloppe. `export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH`. Aucun `tauri build`.
- Preuves bornées : un test ciblé par son nom, dont la sortie filtrée montre le nom. Rust : `cargo test -p roomboard-formats --lib <nom> 2>&1 | grep -E '^test .*<nom> \.\.\. ok$|test result'`. Vitest : `pnpm --filter @roomboard/web exec vitest run <fichier> -t "<motif>" --reporter=verbose 2>&1 | grep -E '✓ .*<motif>|Tests '`. « N tests exécutés, N ≥ 1 », nom attendu présent. Motif d'échec : `test result: FAILED`, `error[`, `FAIL `, code non nul.
- Interdits : pas de `--force`, pas de `git add -A`/`.`/`commit -a`, aucun test désactivé ou sauté, aucun seuil bougé, aucune dépendance GPL/LGPL/AGPL, rien dans `~/.cache/graphes/`, `~/SecondBrain`, `roomboard-prive`.
- Commits : auteur `jejeasterix <jejeasterix@users.noreply.github.com>`, messages en anglais terminés par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, fichiers ajoutés un par un.
- Taille : le module Wasm principal ne doit pas bouger (1 418 253 o) ; module `formats` sous 3 145 728 o.
- Essais existants verts sans réécriture de fond : seuls les tests que le cadrage liste comme figeant l'ancien comportement sont mis à jour, chacun justifié.
- CLI : règle D15 du profil (tout changement de format met à jour la CLI, sa ligne de `FORMAT_LOTS`, ses tests **et** `scripts/essais/cli-essai.mjs`).
- Aucune dépendance nouvelle (D19). `crates/roomboard-core/**` et `crates/roomboard-wasm/**` intouchés (D1).
- Code **9** du flux laissé à `OP_GRID` d'OG70 : nos codes vont de 10 à 12 (D3, H2-7).
- Dépôt public : aucune copie de fichier du corpus ni du prototype dans le dépôt ; copies hors dépôt sous `~/.cache/tmp/og89-*`.
- Interface : aucun élément d'interface ne change (D15) ; preuve visuelle sans objet.

## Review Focus

1. Un polygone énorme (200 000 sommets, jusqu'à 1 000 000 permis par le flux) ne bloque ni ne fait échouer l'import : réduit à 514 sommets au plus, sans récursion (D7) → test `OG89 D7 : polygone de 200 000 sommets…` de **T4**.
2. Une commande du cœur refusée au milieu des trois étapes d'un polygone ne fait pas échouer tout le fichier (`buildBoardDocument` n'a qu'un `try/finally`, D6) → test `OG89 D6 : une commande refusée au milieu de la pose…` de **T4**.
3. Valeurs d'alignement d'un vrai fichier : casse et blancs (`" Center "`, `End`), `justify`, `text-align` d'un `tspan` différent de la boîte (D10) → test `text_align_other_than_start_is_said` de **T3**.
4. Flux mal placé (`10` après un objet, `12` hors d'un texte ou répété, polygone de 2 sommets) refusé **à l'identique** en Rust et en TS (DA1) → `w2_grammar_accepts_and_refuses_like_the_page` de **T1** et `OG89 : grammaire DA1` de **T2**.
5. Une copie `.ubz` qui contient un groupe de polygones à 4 sommets n'est pas relue comme un trait à pression d'OpenBoard (`pressure_stroke`, effet de bord « traits à pression ne changent pas ») → l'écrivain `.ubz` écrit un `<path>` fermé (**T1**, test `ubz_of_w2_writes_a_closed_path…`) et **T3** le relit (`ubz_copy_of_a_group_of_quads_is_not_a_pressure_stroke`).

## Carte des fichiers

| fichier | rôle dans le chantier | tâche |
|---|---|---|
| `crates/roomboard-formats/src/board.rs` | codes 10, 11, 12, forme 4 ; `Item::Polygon`, `Align`, `Page.portrait` ; codage, contrôle ; W2 et grammaire | T1 |
| `crates/roomboard-formats/src/board/write.rs` | écriture `.iwb` / `.ubz` des nouveaux objets, cadre portrait | T1 |
| `crates/roomboard-formats/src/board/read.rs` | littéraux et bras `finite` (T1) ; lecture `<path>`, polygone, alignement, coins, portrait, libellés retirés (T3) | T1, T3 |
| `crates/roomboard-formats/src/flipchart/read.rs` | littéral `Item::Text` (`align`) | T1 |
| `crates/roomboard-formats/tests/board_roundtrip.rs` | littéraux (T1) ; `canon` et aller-retour W2 (T3) | T1, T3 |
| `apps/web/src/platform/board-list.ts`, `board-list.test.ts` | codec TS, W2, grammaire | T2 |
| `apps/web/src/app/board-io.ts` | bras exigés par les `switch` (T2) ; pose (T4) | T2, T4 |
| `apps/web/src/app/board-io.test.ts` | tests de pose | T4 |
| `apps/cli/src/formats.ts`, `formats.test.ts` | notes `.iwb`, `.ubz`, `.notebook` | T5 |
| `scripts/essais/fabriques/tableaux.mjs`, `scripts/essais/cli-essai.mjs` | fabrique `iwbChemins()` et cas `chemins.iwb` | T5 |
| `docs/plans/usage-c13-lot1-svg-iwb-ubz-PLAN.md` | table des codes, W2 | T5 |
| `docs/essais/og89-boardlist.md` | preuves S3, S4, S5 | T6 |

---

<a id="tache-t1"></a>
### Tâche T1 — Codec, modèle et écrivain Rust (grammaire DA1, W2)

**Objectif.** Le module `formats` sait coder, contrôler et écrire les nouveaux objets : polygone (code 11), rectangle arrondi (forme 4), alignement d'un texte (suffixe 12), format de page (10, juste après 1). W1 et tout flux existant restent identiques à l'octet ; le flux témoin W2 et la liste de flux acceptés/fautifs de DA1 sont joués ici (et recopiés tels quels par T2).

**Worktree.** `WT=/home/adminjd/projets/roomboard-wt/og89-boardlist--T1` (si l'orchestrateur en donne un autre, c'est le sien). Toutes les commandes : `cd "$WT" && …`.

**Fichiers.**
- Modifier : `crates/roomboard-formats/src/board.rs` (constantes l. 17-24, `ShapeKind` l. 103-125, `Item` l. 144, `Page` l. 184, `Encoder::item` l. 271, `encode` l. 373, `Cursor` l. 393, `shape` l. 474, `text` l. 532, `parse` l. 599, `fixtures` l. 665, tests).
- Modifier : `crates/roomboard-formats/src/board/write.rs` (`bottom` l. 89, `frame_height` l. 111, `Out::item` l. 233, `write_iwb` l. 397, `write_ubz_pages` l. 427, tests).
- Modifier (mécanique, pour compiler) : `crates/roomboard-formats/src/board/read.rs` (`finite` l. 559, `Page` l. 1147, `Item::Text` l. 1519 et l. 1601, littéral de test l. 2029) ; `crates/roomboard-formats/src/flipchart/read.rs` (import l. 18, `Item::Text` l. 896) ; `crates/roomboard-formats/tests/board_roundtrip.rs` (littéraux `Page`, `Item::Text`, bras `Text` de `canon`).

**Interfaces.**
- Consomme : rien.
- Produit (lu par T3 et, pour les valeurs, par T2) :
  - `pub const OP_PAGE_FORMAT: f32 = 10.0; pub const OP_POLYGON: f32 = 11.0; pub const OP_ALIGN: f32 = 12.0; pub const PORTRAIT_HEIGHT: f32 = PAGE_WIDTH * 16.0 / 9.0;`
  - `pub enum ShapeKind { Rect, Ellipse, Line, Arrow, RoundRect }` (code 4).
  - `#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)] pub enum Align { #[default] Start, Center, Right }`.
  - `Item::Polygon { m: Mat, color: Rgb, width: f32, fill: Option<Rgb>, points: Vec<[f32; 2]> }` (3 sommets au moins, premier non répété) ; `Item::Text { …, align: Align }` ; `Page { background, portrait: bool, items }`.
  - `encode(&[Page]) -> BoardList`, `parse(&BoardList) -> Result<Vec<Page>, BoardError>` : signatures inchangées.
  - Fixtures de test (`pub(crate) mod fixtures`) : `W2_OPS`, `w2_texts()`, `w2_list()`, `w2_pages()`, `TEXT`, `TEXT0`, `RECT`, `POLY_HEAD`, `w2_accepted()`, `w2_refused()`.
  - Écrivain : `.iwb` → `<svg:polygon … fill>`, `rx`/`ry` = rayon du cœur min(¼ du petit côté, 32), `text-align`, un cadre haut de `PORTRAIT_HEIGHT` au moins dès qu'une page est portrait ; `.ubz` → polygone en `<path d="M… L… Z">`, coins, cadre par page, pas d'alignement.
- Réutilise : `crates/roomboard-formats/src/board.rs:251` (`Encoder::item`), `:599` (`parse`), `:393` (`Cursor`) — nouveaux bras ; curseur réutilisé tel quel (le constat ouvert `board.rs:358`, curseur doublé avec `pdf.rs`, ne s'aggrave pas : aucun troisième curseur).
- Rapport : la ligne `Réutilisation : appelé Encoder::item, parse, Cursor (board.rs)` ou `Réutilisation : écart — <pourquoi>`.

**Patron à ne pas reprendre (concepteur-critique).**
- Ne pas faire de `10` et `12` des codes de tête lus dans la boucle de `parse` avec un drapeau « dernier op » ni en regardant `ops[at - 1] == 1.0` (un nombre d'un op précédent peut valoir 1). Le `10` est lu **par le bras de la page** (`1`) qui regarde le nombre suivant ; le `12` est lu **par `text()`** après ses segments. En tête, `10` est une faute explicite ; `12` est refusé par `int(11)`. Chemin de référence du « regarder le suivant » : `crates/roomboard-formats/src/board.rs:445-466` (`negative_ahead`, `opt_rgb`).
- Ne pas écrire le polygone `.ubz` en `<polygon>` : un `g` de `polygon` à 8 nombres est relu comme trait à pression (`crates/roomboard-formats/src/board/read.rs:980-1023`, `pressure_stroke`).
- Ne pas émettre un champ neutre : `Align::Start` et `portrait == false` n'écrivent rien (W1 identique à l'octet).

**Test et commande bornée.**
- Construction des tests sous verrou (lourde la première fois) : `cd "$WT" && export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH && c=$(cut -d' ' -f2 /proc/loadavg) && awk -v c="$c" 'BEGIN{exit !(c<16)}' && flock ~/.cache/tmp/roomboard-build-1.lock nice -n 19 cargo test -p roomboard-formats -j 2 --no-run 2>&1 | tail -5` (charge ≥ 16 : attendre et relancer ; `-2.lock` si le premier est longuement pris).
- Ciblé (tests neufs, puis W1 et contrôles gardés verts) : `cd "$WT" && export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH && for t in golden_w2_parses_to_the_expected_pages encode_of_w2_pages_gives_w2_back w2_grammar_accepts_and_refuses_like_the_page neutral_page_and_text_write_no_new_code iwb_of_w2_keeps_polygon_round_corners_alignment_and_a_tall_frame ubz_of_w2_writes_a_closed_path_and_a_frame_per_page_without_alignment ubz_first_filled_round_rect_without_background_is_guarded golden_w1_parses_to_the_expected_pages encode_of_w1_pages_gives_w1_back bad_streams_are_bad_list board_module_speaks_only_the_flat_stream; do nice -n 19 cargo test -p roomboard-formats -j 2 --lib "$t" 2>&1 | grep -E "^test .*$t \.\.\. ok$|test result"; done`. Motif de réussite : une ligne `test … <nom> ... ok` par nom et `test result: ok. 1 passed` (ou plus) à chaque tour ; un nom sans sa ligne `ok` = test absent ou rouge.
- Crate entière (tests à garder verts : W1, `bad_streams_are_bad_list`, `board_module_speaks_only_the_flat_stream`, `board_roundtrip`) : `cd "$WT" && export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH && node ~/.claude/scripts/vm/suite-vm.cjs -- nice -n 19 cargo test -p roomboard-formats -j 2 2>&1 | tail -20`.
- Lint : `cd "$WT" && export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH && cargo fmt -p roomboard-formats && cargo fmt -p roomboard-formats --check && c=$(cut -d' ' -f2 /proc/loadavg) && awk -v c="$c" 'BEGIN{exit !(c<16)}' && flock ~/.cache/tmp/roomboard-build-1.lock nice -n 19 cargo clippy -p roomboard-formats --all-targets -j 2 -- -D warnings 2>&1 | tail -20` → aucune ligne `error`/`warning`.
- Build Wasm : **non nécessaire** pour cette tâche.

**Preuve visuelle.** Sans objet (D15).

**Contraintes (recopiées).**
- Charge VM : builds lourds sous `flock ~/.cache/tmp/roomboard-build-1.lock` ou `-2.lock`, seulement si la charge 5 min (`cut -d' ' -f2 /proc/loadavg`) < 16, en `nice -n 19`, `cargo … -j 2` ; suites complètes par `node ~/.claude/scripts/vm/suite-vm.cjs -- <commande>` ; test isolé sans enveloppe. `export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH`. Aucun `tauri build`.
- Preuves bornées : test ciblé par son nom, dont la sortie filtrée montre le nom (`cargo test -p roomboard-formats --lib <nom> 2>&1 | grep -E '^test .*<nom> \.\.\. ok$|test result'`) : « N tests exécutés, N ≥ 1 », nom présent. Motif d'échec : `test result: FAILED`, `error[`, `FAIL `, code non nul.
- Commits : auteur `jejeasterix <jejeasterix@users.noreply.github.com>`, messages en anglais terminés par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, fichiers ajoutés un par un.
- Taille : module principal inchangé (1 418 253 o) ; `formats` sous 3 145 728 o (ajouts estimés < 10 Ko, D20).
- Essais existants verts sans réécriture de fond : W1 (`golden_w1_parses_to_the_expected_pages`, `encode_of_w1_pages_gives_w1_back`) et `bad_streams_are_bad_list` ne changent pas ; seuls les littéraux reçoivent le champ neutre.
- Code 9 laissé à OG70 : `&[9.0]` reste un flux fautif.
- Aucune dépendance nouvelle ; `crates/roomboard-core/**`, `crates/roomboard-wasm/**` intouchés.

**Interdits.** Pas de `--force`, pas de `git add -A`/`.`/`commit -a`, aucun test désactivé ou sauté (`#[ignore]` interdit), aucun seuil bougé, aucune dépendance GPL/LGPL/AGPL, rien dans `~/.cache/graphes/`, `~/SecondBrain`, `roomboard-prive`. Ne pas toucher à la lecture (`rect`, `poly`, `path`, `text`, `frame_of` de `read.rs` : T3) ni au TS.

**Terminé quand.** Les quatre tests nommés passent, la crate entière est verte, clippy et fmt propres, commit fait ; rapport avec la ligne `Réutilisation : …`.

**Étapes.**

- [ ] **Étape 1 : fixtures W2 et tests rouges dans `board.rs`.** Dans `pub(crate) mod fixtures` (après `w1_pages`), ajouter :

```rust
    /// Flux témoin W2 (OG89, DA1), recopié dans `apps/web/src/platform/board-list.test.ts` : page 1 portrait (polygone
    /// rouge à contour noir, rectangle arrondi bleu sans fond, texte centré, texte à droite), page 2 paysage vide.
    pub const W2_OPS: &[f32] = &[
        1.0, 10.0, 1.0, //
        11.0, 1.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0, 0.0, 1.0, 1.0, 255.0, 0.0, 0.0, 3.0, 0.0,
        0.0, 100.0, 0.0, 50.0, 80.0, //
        3.0, 4.0, 1.0, 0.0, 0.0, 1.0, 0.0, 0.0, 10.0, 10.0, 110.0, 60.0, 0.0, 0.0, 255.0, 2.0,
        0.0, 0.0, 0.0, 0.0, //
        5.0, 1.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 100.0, 200.0, 40.0, 24.0, 0.0, 0.0, 0.0, 1.0,
        0.0, 0.0, 0.0, -1.0, -1.0, -1.0, -1.0, 12.0, 1.0, //
        5.0, 1.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 200.0, 200.0, 40.0, 24.0, 0.0, 0.0, 0.0, 1.0,
        1.0, 0.0, 0.0, -1.0, -1.0, -1.0, -1.0, 12.0, 2.0, //
        1.0,
    ];

    pub fn w2_texts() -> Vec<String> {
        ["Titre", "Droite"].iter().map(|s| s.to_string()).collect()
    }

    pub fn w2_list() -> BoardList {
        BoardList {
            ops: W2_OPS.to_vec(),
            texts: w2_texts(),
            warnings: Vec::new(),
        }
    }

    pub fn w2_pages() -> Vec<Page> {
        let text = |y: f32, s: &str, align: Align| Item::Text {
            m: IDENTITY,
            x: 0.0,
            y,
            w: 200.0,
            h: 40.0,
            size: 24.0,
            color: [0, 0, 0],
            spans: vec![Span {
                text: s.to_string(),
                ..Span::default()
            }],
            align,
        };
        vec![
            Page {
                background: None,
                portrait: true,
                items: vec![
                    Item::Polygon {
                        m: IDENTITY,
                        color: [0, 0, 0],
                        width: 1.0,
                        fill: Some([255, 0, 0]),
                        points: vec![[0.0, 0.0], [100.0, 0.0], [50.0, 80.0]],
                    },
                    Item::Shape {
                        kind: ShapeKind::RoundRect,
                        m: IDENTITY,
                        x0: 10.0,
                        y0: 10.0,
                        x1: 110.0,
                        y1: 60.0,
                        color: [0, 0, 255],
                        width: 2.0,
                        fill: None,
                    },
                    text(100.0, "Titre", Align::Center),
                    text(200.0, "Droite", Align::Right),
                ],
            },
            Page::default(),
        ]
    }

    /// Morceaux des flux de la grammaire DA1 (recopiés dans `board-list.test.ts`).
    pub const TEXT: &[f32] = &[
        5.0, 1.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0, 10.0, 10.0, 16.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0,
        0.0, -1.0, -1.0, -1.0, -1.0,
    ];
    pub const TEXT0: &[f32] = &[
        5.0, 1.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0, 10.0, 10.0, 16.0, 0.0, 0.0, 0.0, 0.0,
    ];
    pub const RECT: &[f32] = &[
        3.0, 0.0, 1.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0, 10.0, 10.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0,
        0.0, 0.0,
    ];
    pub const POLY_HEAD: &[f32] = &[
        11.0, 1.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0,
    ];

    /// DA1 : flux acceptés.
    pub fn w2_accepted() -> Vec<Vec<f32>> {
        vec![
            W2_OPS.to_vec(),
            vec![1.0, 10.0, 1.0, 2.0, 0.0, 0.0, 0.0],
            [&[1.0][..], TEXT0, &[12.0, 1.0]].concat(),
        ]
    }

    /// DA1 : flux fautifs (`BadList`), dans l'ordre du cadrage.
    pub fn w2_refused() -> Vec<Vec<f32>> {
        let mut shape5 = RECT.to_vec();
        shape5[1] = 5.0;
        vec![
            vec![10.0, 1.0],
            vec![1.0, 2.0, 0.0, 0.0, 0.0, 10.0, 1.0],
            [&[1.0][..], RECT, &[10.0, 1.0]].concat(),
            vec![1.0, 10.0, 1.0, 10.0, 1.0],
            vec![1.0, 10.0, 0.0],
            vec![1.0, 10.0, 2.0],
            vec![1.0, 12.0, 1.0],
            vec![1.0, 7.0, 8.0, 12.0, 1.0],
            [&[1.0][..], RECT, &[12.0, 1.0]].concat(),
            [&[1.0][..], TEXT, &[12.0, 1.0, 12.0, 2.0]].concat(),
            [&[1.0][..], TEXT, &[12.0, 0.0]].concat(),
            [&[1.0][..], TEXT, &[12.0, 3.0]].concat(),
            [&[1.0][..], &shape5[..]].concat(),
            [&[1.0][..], POLY_HEAD, &[0.0]].concat(),
            [&[1.0][..], POLY_HEAD, &[1.0, 0.0, 0.0]].concat(),
            [&[1.0][..], POLY_HEAD, &[2.0, 0.0, 0.0, 10.0, 0.0]].concat(),
            [&[1.0][..], POLY_HEAD, &[1_000_001.0]].concat(),
        ]
    }
```

Dans `mod tests` de `board.rs`, ajouter :

```rust
    /// W2 (OG89, DA1), joué aussi par `board-list.test.ts` : parité du codage.
    #[test]
    fn golden_w2_parses_to_the_expected_pages() {
        assert_eq!(parse(&w2_list()).expect("W2"), w2_pages());
    }

    #[test]
    fn encode_of_w2_pages_gives_w2_back() {
        let l = encode(&w2_pages());
        assert_eq!(l.ops, W2_OPS.to_vec());
        assert_eq!(l.texts, w2_texts());
    }

    /// DA1 : mêmes flux acceptés et fautifs que `board-list.test.ts` (Review Focus 4).
    #[test]
    fn w2_grammar_accepts_and_refuses_like_the_page() {
        let list = |ops: Vec<f32>| BoardList {
            ops,
            texts: w2_texts(),
            warnings: Vec::new(),
        };
        for ops in w2_accepted() {
            assert!(parse(&list(ops.clone())).is_ok(), "{ops:?}");
        }
        for ops in w2_refused() {
            match parse(&list(ops.clone())) {
                Err(e @ BoardError::BadList(_)) => {
                    assert!(e.to_string().starts_with("liste de tableau invalide : "), "{e}")
                }
                other => panic!("{ops:?} : {other:?}"),
            }
        }
        let p = parse(&list(vec![1.0, 10.0, 1.0, 2.0, 0.0, 0.0, 0.0])).expect("portrait et fond");
        assert!(p[0].portrait && p[0].background == Some([0, 0, 0]));
        let t = parse(&list([&[1.0][..], TEXT0, &[12.0, 1.0]].concat())).expect("texte vide centré");
        assert!(matches!(
            &t[0].items[..],
            [Item::Text { spans, align: Align::Center, .. }] if spans.is_empty()
        ));
    }

    /// D3 : une page et un texte neutres s'écrivent comme aujourd'hui (aucun code neuf) ; W1 reste couvert par
    /// `encode_of_w1_pages_gives_w1_back`.
    #[test]
    fn neutral_page_and_text_write_no_new_code() {
        assert_eq!(encode(&[Page::default()]).ops, vec![1.0]);
        let page = Page {
            background: None,
            portrait: false,
            items: vec![Item::Text {
                m: IDENTITY,
                x: 0.0,
                y: 0.0,
                w: 10.0,
                h: 10.0,
                size: 16.0,
                color: [0, 0, 0],
                spans: Vec::new(),
                align: Align::Start,
            }],
        };
        assert_eq!(encode(&[page]).ops, [&[1.0][..], TEXT0].concat());
    }
```

- [ ] **Étape 2 : tests rouges de l'écrivain dans `write.rs`.** Ajouter `w2_list` à l'import `use crate::board::fixtures::{w1_list, w1_pages};` (devient `{w1_list, w1_pages, w2_list}`), puis :

```rust
    /// D13 : `.iwb` garde polygone rempli, coins (rayon du cœur), alignement ; un cadre unique, haut dès qu'une page
    /// est portrait.
    #[test]
    fn iwb_of_w2_keeps_polygon_round_corners_alignment_and_a_tall_frame() {
        let xml = write_iwb(&w2_list()).expect("iwb");
        well_formed(&xml);
        for part in [
            r#"viewBox="0 0 1920 3413.333""#,
            r##"<svg:polygon id="o1" points="0,0 100,0 50,80" stroke="#000000" stroke-width="1" fill="#ff0000"/>"##,
            r##"<svg:rect id="o2" x="10" y="10" width="100" height="50" rx="12.5" ry="12.5" stroke="#0000ff" stroke-width="2" fill="none"/>"##,
            r##"<svg:textarea id="o3" x="0" y="100" width="200" height="40" font-size="24" fill="#000000" text-align="center" xml:space="preserve">"##,
            r##"<svg:textarea id="o4" x="0" y="200" width="200" height="40" font-size="24" fill="#000000" text-align="right" xml:space="preserve">"##,
        ] {
            assert!(xml.contains(part), "{part}\n{xml}");
        }
        assert!(!write_iwb(&w1_list()).expect("iwb").contains("text-align"));
    }

    /// D13, H2-9 : `.ubz` garde polygone (en `path` fermé, jamais relu comme trait à pression), coins et orientation par
    /// page ; l'alignement est perdu (HTML de Qt).
    #[test]
    fn ubz_of_w2_writes_a_closed_path_and_a_frame_per_page_without_alignment() {
        let pages = write_ubz_pages(&w2_list()).expect("ubz");
        for p in &pages {
            well_formed(p);
        }
        assert!(pages[0].contains(r#"viewBox="0 0 1920 3413.333""#), "{}", pages[0]);
        assert!(
            pages[0].contains(r##"<path id="o1" d="M0 0 L100 0 L50 80 Z" stroke="#000000" stroke-width="1" fill="#ff0000"/>"##),
            "{}",
            pages[0]
        );
        assert!(pages[0].contains(r#"rx="12.5" ry="12.5""#), "{}", pages[0]);
        assert!(!pages[0].contains("text-align"));
        assert!(pages[1].contains(r#"viewBox="0 0 1920 1080""#), "{}", pages[1]);
    }

    /// D14 : un premier rectangle arrondi plein, sans fond, serait relu comme fond : il est gardé dans un `g`.
    #[test]
    fn ubz_first_filled_round_rect_without_background_is_guarded() {
        let list = one_page(vec![Item::Shape {
            kind: ShapeKind::RoundRect,
            m: IDENTITY,
            x0: 0.0,
            y0: 0.0,
            x1: PAGE_WIDTH,
            y1: PAGE_HEIGHT,
            color: [0, 0, 0],
            width: 1.0,
            fill: Some([255, 0, 0]),
        }]);
        assert!(write_ubz_pages(&list).expect("ubz")[0].contains(r#"<g id="o1"><rect id="o2""#));
    }
```

Dans les tests existants de `write.rs`, les littéraux `Page { background: None, items }` (`one_page`, `frame_height_ignores_non_finite_bottoms`) reçoivent `portrait: false,`.

- [ ] **Étape 3 : vérifier que ça ne compile pas.** Lancer la commande « Ciblé » : attendu `error[E0599]`/`error[E0063]` (variantes et champs absents).

- [ ] **Étape 4 : modèle et constantes (`board.rs`).** Après `pub const OP_GROUP_END: f32 = 8.0;` :

```rust
/// OG89 (DA1) : format de la page courante, seulement juste après `OP_PAGE`, une fois (`10, 1` = portrait ; absent =
/// paysage). Le code 9 est laissé à `OP_GRID` (OG70).
pub const OP_PAGE_FORMAT: f32 = 10.0;
/// OG89 (DA1) : polygone (ligne fermée, rempli ou non), 3 sommets au moins, premier non répété.
pub const OP_POLYGON: f32 = 11.0;
/// OG89 (DA1) : suffixe d'alignement collé aux segments d'un texte (`12, 1` centre, `12, 2` droite) ; jamais en tête.
pub const OP_ALIGN: f32 = 12.0;
```

Après `pub const PAGE_HEIGHT: f32 = 1080.0;` :

```rust
/// Page portrait (9:16) : hauteur de `PORTRAIT_HEIGHT` du cœur (1920 × 16 / 9).
pub const PORTRAIT_HEIGHT: f32 = PAGE_WIDTH * 16.0 / 9.0;
```

`ShapeKind` : ajouter la variante `RoundRect` (commentaire `/// OG89 (D11) : rectangle aux coins arrondis, rayon du cœur.`), `ShapeKind::RoundRect => 4.0,` dans `code`, `4 => Some(ShapeKind::RoundRect),` dans `of`.

Après `ShapeKind`, ajouter :

```rust
/// OG89 (D10) : alignement d'un texte ; `Start` neutre (jamais écrit dans le flux).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub enum Align {
    #[default]
    Start,
    Center,
    Right,
}
```

`Item` : ajouter après `Stroke` :

```rust
    /// OG89 (D4) : polygone, 3 sommets au moins, le premier n'est pas répété à la fin.
    Polygon {
        m: Mat,
        color: Rgb,
        width: f32,
        fill: Option<Rgb>,
        points: Vec<[f32; 2]>,
    },
```

et le champ `align: Align,` à la fin de `Text { … }`. `Page` :

```rust
#[derive(Debug, Clone, PartialEq, Default)]
pub struct Page {
    pub background: Option<Rgb>,
    /// OG89 (D12) : page portrait (9:16) ; faux = paysage.
    pub portrait: bool,
    pub items: Vec<Item>,
}
```

- [ ] **Étape 5 : codage (`Encoder::item`, `encode`).** Dans `Encoder::item`, ajouter le bras :

```rust
            Item::Polygon {
                m,
                color,
                width,
                fill,
                points,
            } => {
                self.ops.push(OP_POLYGON);
                self.ops.extend_from_slice(m);
                self.rgb(*color);
                self.ops.push(*width);
                match fill {
                    Some(f) => {
                        self.ops.push(1.0);
                        self.rgb(*f);
                    }
                    None => self.ops.extend_from_slice(&[0.0, 0.0, 0.0, 0.0]),
                }
                self.ops.push(points.len() as f32);
                for p in points {
                    self.ops.extend_from_slice(p);
                }
            }
```

Dans le bras `Item::Text`, lier `align` dans le motif et, après la boucle des segments :

```rust
                match align {
                    Align::Start => {}
                    Align::Center => self.ops.extend_from_slice(&[OP_ALIGN, 1.0]),
                    Align::Right => self.ops.extend_from_slice(&[OP_ALIGN, 2.0]),
                }
```

Dans `encode`, remplacer `e.ops.push(OP_PAGE);` par :

```rust
        e.ops.push(OP_PAGE);
        // DA1 : avant le fond (2) et la grille (9 d'OG70).
        if p.portrait {
            e.ops.extend_from_slice(&[OP_PAGE_FORMAT, 1.0]);
        }
```

- [ ] **Étape 6 : contrôle (`Cursor`, `shape`, `text`, `polygon`, `parse`).** Dans `impl Cursor<'_>`, ajouter :

```rust
    /// Consomme le nombre suivant s'il vaut exactement `code` (suffixe ou format de page, DA1).
    fn take(&mut self, code: f32) -> bool {
        if self.v.get(self.i) == Some(&code) {
            self.i += 1;
            true
        } else {
            false
        }
    }
```

`shape` : `let code = c.int(4)?;`. `text` : après la boucle des segments et avant `Ok(Item::Text {`, ajouter :

```rust
    let align = if c.take(OP_ALIGN) {
        match c.int(2)? {
            1 => Align::Center,
            2 => Align::Right,
            a => return Err(bad(format!("alignement {a} refusé à {}", c.i - 1))),
        }
    } else {
        Align::Start
    };
```

et `align,` dans le littéral rendu. Après `stroke`, ajouter :

```rust
fn polygon(c: &mut Cursor<'_>) -> Result<Item, BoardError> {
    let at = c.i;
    let m = c.mat()?;
    let color = c.rgb()?;
    let width = c.num()?;
    let fill = if c.int(1)? == 1 {
        Some(c.rgb()?)
    } else {
        c.num()?;
        c.num()?;
        c.num()?;
        None
    };
    let n = c.int(MAX_POINTS)?;
    if n < 3 {
        return Err(bad(format!("polygone de {n} sommets à {at} (3 au moins)")));
    }
    let mut points = Vec::with_capacity((n as usize).min(PREALLOC));
    for _ in 0..n {
        points.push([c.num()?, c.num()?]);
    }
    Ok(Item::Polygon {
        m,
        color,
        width,
        fill,
        points,
    })
}
```

Dans `parse` : `match c.int(11)? {` ; le bras `1` devient :

```rust
            1 => {
                if !stack.is_empty() {
                    return Err(bad(format!("groupe ouvert à la page suivante ({at})")));
                }
                let mut page = Page::default();
                if c.take(OP_PAGE_FORMAT) {
                    if c.int(1)? != 1 {
                        return Err(bad(format!("format de page 0 refusé à {}", c.i - 1)));
                    }
                    page.portrait = true;
                }
                pages.push(page);
            }
```

et ajouter avant le bras `code =>` :

```rust
            10 => {
                return Err(bad(format!(
                    "format de page ailleurs que juste après une page ({at})"
                )))
            }
            11 => {
                let it = polygon(&mut c)?;
                push(&mut pages, &mut stack, it)?;
            }
```

- [ ] **Étape 7 : littéraux du reste du module.** `fixtures::w1_pages` : `portrait: false,` dans le `Page { … }` et `align: Align::Start,` dans `Item::Text`. `read.rs` : ajouter `Align` à `use super::{…}` ; `align: Align::Start,` aux littéraux `Item::Text` des l. 1519 et 1601 et du test l. 2029 ; `portrait: false,` au `Ok(Page { … })` de la l. 1147 (T3 le remplacera) ; dans `finite` (l. 561), le bras :

```rust
        Item::Polygon {
            m, width, points, ..
        } => ok(m) && width.is_finite() && points.iter().all(|p| ok(p)),
```

(`leaves`, l. 1082, a déjà `_ => 1` : rien à faire.) `flipchart/read.rs` : `Align` dans l'import `use crate::board::{…}` (l. 18) et `align: Align::Start,` au `Item::Text` de la l. 896. `tests/board_roundtrip.rs` : `Align` dans l'import ; `portrait: false,` dans les littéraux `Page { … }` de `w1_pages` et de `escaped_text_survives_both_formats` ; `align: Align::Start,` dans leurs `Item::Text` ; dans `canon`, le bras `Item::Text { …, spans, }` lie aussi `align` et le recopie (`align,`) ; `canon_pages` recopie `portrait: p.portrait`.

- [ ] **Étape 8 : écrivain (`write.rs`).** Import : ajouter `Align, PORTRAIT_HEIGHT` à `use super::{…}`. `bottom`, nouveau bras :

```rust
        Item::Polygon { m, points, .. } => points
            .iter()
            .map(|q| apply(m, q[0], q[1]).1)
            .fold(f32::MIN, f32::max),
```

Après `frame_height` :

```rust
/// D13 : cadre d'une copie ; portrait au moins `PORTRAIT_HEIGHT` (relu portrait, rapport ≥ 1,25). `.iwb` : un seul
/// cadre, portrait dès qu'une page l'est.
fn page_frame(pages: &[Page]) -> f32 {
    let h = frame_height(pages);
    if pages.iter().any(|p| p.portrait) {
        h.max(PORTRAIT_HEIGHT)
    } else {
        h
    }
}
```

`write_iwb` : `let hf = page_frame(&pages);` ; `write_ubz_pages` : `let hf = page_frame(std::slice::from_ref(p));` ; la garde du premier `rect` plein devient `kind: ShapeKind::Rect | ShapeKind::RoundRect,`. Dans `Out::item`, bras `Shape` : remplacer `ShapeKind::Rect => format!(…)` par :

```rust
                    ShapeKind::Rect | ShapeKind::RoundRect => {
                        // D11 : rayon du cœur, min(¼ du petit côté, 32) (`canvas2d.ts:256`).
                        let round = if *kind == ShapeKind::RoundRect {
                            let r = ((x1 - x0).abs().min((y1 - y0).abs()) / 4.0).min(32.0);
                            format!(r#" rx="{0}" ry="{0}""#, num(r))
                        } else {
                            String::new()
                        };
                        format!(
                            r#"<{p}rect id="{id}" x="{}" y="{}" width="{}" height="{}"{round}{paint}{t}/>"#,
                            num(x0.min(*x1) + dx),
                            num(y0.min(*y1) + dy),
                            num((x1 - x0).abs()),
                            num((y1 - y0).abs())
                        )
                    }
```

Nouveau bras après `Stroke` :

```rust
            Item::Polygon {
                m,
                color,
                width,
                fill,
                points,
            } => {
                let id = self.id();
                let (t, dx, dy) = place(m);
                let paint = format!(
                    r#" stroke="{}" stroke-width="{}" fill="{}""#,
                    hex(*color),
                    num(*width),
                    fill.map_or_else(|| "none".to_string(), hex)
                );
                if self.kind == Kind::Iwb {
                    let pts: Vec<String> = points
                        .iter()
                        .map(|q| format!("{},{}", num(q[0] + dx), num(q[1] + dy)))
                        .collect();
                    self.s.push_str(&format!(
                        r#"<svg:polygon id="{id}" points="{}"{paint}{t}/>"#,
                        pts.join(" ")
                    ));
                } else {
                    // Un `g` de `polygon` à 4 sommets serait relu comme trait à pression (`pressure_stroke`) : un
                    // `path` fermé ne l'est jamais, et le lecteur le relit en polygone rempli.
                    let d: Vec<String> = points
                        .iter()
                        .enumerate()
                        .map(|(k, q)| {
                            format!(
                                "{}{} {}",
                                if k == 0 { "M" } else { "L" },
                                num(q[0] + dx),
                                num(q[1] + dy)
                            )
                        })
                        .collect();
                    self.s
                        .push_str(&format!(r#"<path id="{id}" d="{} Z"{paint}{t}/>"#, d.join(" ")));
                }
            }
```

Bras `Text` : lier `align` ; pour `.iwb`, juste avant le `let mut s = format!(…)` :

```rust
                    let al = match align {
                        Align::Start => "",
                        Align::Center => r#" text-align="center""#,
                        Align::Right => r#" text-align="right""#,
                    };
```

et dans la chaîne : `fill="{}"{al} xml:space="preserve"{t}>`. Le `.ubz` ignore `align` (H2-9).

- [ ] **Étape 9 : vérifier.** Commande « Ciblé », puis « Crate entière », puis « Lint ». Attendu : `test result: ok`, aucune ligne `FAILED`, `error`, `warning`.

- [ ] **Étape 10 : commit.**

```bash
cd "$WT" && git add crates/roomboard-formats/src/board.rs && git add crates/roomboard-formats/src/board/write.rs && git add crates/roomboard-formats/src/board/read.rs && git add crates/roomboard-formats/src/flipchart/read.rs && git add crates/roomboard-formats/tests/board_roundtrip.rs && git commit --author="jejeasterix <jejeasterix@users.noreply.github.com>" -m "feat(formats): BoardList codes for polygon, alignment, page format and rounded rect (OG89 T1)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

<a id="tache-t2"></a>
### Tâche T2 — Codec TS à parité (grammaire DA1, W2)

**Objectif.** `decodeBoardList` et `encodeBoardList` lisent et écrivent les codes 10, 11, 12 et la forme 4 avec exactement la grammaire de T1 (mêmes flux acceptés et fautifs, même W2). Les littéraux W1 de TS ne changent pas : les champs neufs sont facultatifs et jamais posés neutres (D5).

**Worktree.** `WT=/home/adminjd/projets/roomboard-wt/og89-boardlist--T2` (si l'orchestrateur en donne un autre, c'est le sien). Worktree neuf : `cd "$WT" && pnpm install --frozen-lockfile` d'abord.

**Fichiers.**
- Modifier : `apps/web/src/platform/board-list.ts` (l. 17-38 types et codes, `Cursor` l. 54, `decodeBoardList` l. 181, `encodeBoardList` l. 245).
- Modifier : `apps/web/src/platform/board-list.test.ts` (ajouts).
- Modifier : `apps/web/src/app/board-io.ts` : bras `polygon` exigés par les `switch` exhaustifs de `place` (l. 154, provisoire, remplacé par T4) et de `outsideFrame` (l. 344, définitif).

**Interfaces.**
- Consomme : la grammaire DA1 et W2 (valeurs recopiées ci-dessous de `crates/roomboard-formats/src/board.rs`, fixtures de T1).
- Produit (lu par T4) :
  - `BOARD_OP = { page: 1, background: 2, shape: 3, stroke: 4, text: 5, image: 6, groupBegin: 7, groupEnd: 8, pageFormat: 10, polygon: 11, align: 12 }`.
  - `BoardObject` : variante `{ readonly kind: "polygon"; readonly m: Matrix; readonly color: string; readonly width: number; readonly fill: string | null; readonly points: readonly number[] }` (x, y à plat, premier sommet non répété) ; `readonly round?: true` sur la variante `shape` (n'a de sens que pour `shape: "rect"`) ; `readonly align?: "center" | "right"` sur la variante `text`.
  - `BoardListPage` : `readonly portrait?: true`.
  - `decodeBoardList(ops, texts, budget?)`, `encodeBoardList(pages)` : signatures inchangées.
- Réutilise : `apps/web/src/platform/board-list.ts:54` (`Cursor`), `:181` (`decodeBoardList`), `:245` (`encodeBoardList`) — étendus, signatures inchangées.
- Rapport : la ligne `Réutilisation : appelé Cursor, decodeBoardList, encodeBoardList (board-list.ts)` ou `Réutilisation : écart — <pourquoi>`.

**Patron à ne pas reprendre (concepteur-critique).** Même piège qu'en Rust : `10` est lu par le bras de la page qui regarde le nombre suivant, `12` par `textObject()` après ses segments ; jamais un drapeau « op précédent » ni `ops[at - 1] === 1`. En tête, `10` est une faute explicite et `12` est refusé par `c.int(11)`. Référence du « regarder le suivant » : `apps/web/src/platform/board-list.ts:83-106` (`optRgb`, `optText`). Ne jamais poser `portrait: false`, `round: false` ni `align` neutre dans un objet décodé : `toEqual(W1_PAGES)` de `board-io.test.ts:84-96` doit rester vert sans retouche.

**Test et commande bornée.**
- Tests neufs : `cd "$WT" && pnpm --filter @roomboard/web exec vitest run src/platform/board-list.test.ts -t "OG89" --reporter=verbose 2>&1 | grep -E '✓ .*OG89|Tests '` → quatre lignes `✓ … OG89 : …` (dont `OG89 : flux témoin W2`), `Tests  4 passed`.
- Gardés verts : `cd "$WT" && pnpm --filter @roomboard/web exec vitest run src/app/board-io.test.ts -t "W1" --reporter=verbose 2>&1 | grep -E '✓ .*W1|Tests '` (W1, l. 84-116) et `cd "$WT" && pnpm --filter @roomboard/web exec vitest run src/app/board-io.test.ts -t "C4a" --reporter=verbose 2>&1 | grep -E '✓ .*C4a|Tests '` (avis `closedFill`, l. 314-321) → lignes `✓`, N ≥ 1. Motif de réussite : une ligne `✓` par test visé et `Tests  N passed`, N ≥ 1 ; une ligne `✗`/`FAIL ` ou N = 0 = échec.
- `cd "$WT" && pnpm --filter @roomboard/web exec tsc --noEmit -p tsconfig.json 2>&1 | tail -20` → aucune ligne `error TS`.
- Build Wasm : **non nécessaire**.

**Preuve visuelle.** Sans objet (D15).

**Contraintes (recopiées).**
- Charge VM : suites complètes (`npx vitest run`, `pnpm -r test`) par `node ~/.claude/scripts/vm/suite-vm.cjs -- <commande>` ; test isolé ou `tsc` court sans enveloppe. `export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH`. Aucun `tauri build`.
- Preuves bornées : test ciblé par son nom, dont la sortie filtrée montre le nom (`vitest run <fichier> -t "<motif>" --reporter=verbose 2>&1 | grep -E '✓ .*<motif>|Tests '`) : « N tests exécutés, N ≥ 1 », nom présent. Motif d'échec : `FAIL `, `✗`, code non nul.
- Commits : auteur `jejeasterix <jejeasterix@users.noreply.github.com>`, messages en anglais terminés par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, fichiers ajoutés un par un.
- Essais existants verts sans réécriture de fond : aucun test existant de `board-list.test.ts` ni de `board-io.test.ts` n'est modifié.
- Feuille : `board-list.ts` n'importe que des types de `../core/api` (test « feuille » existant).
- Code 9 laissé à OG70 : `[9]` reste fautif.
- Aucune dépendance nouvelle.

**Interdits.** Pas de `--force`, pas de `git add -A`/`.`/`commit -a`, aucun test désactivé ou sauté (`it.skip`, `it.todo` interdits), aucun seuil bougé, aucune dépendance GPL/LGPL/AGPL, rien dans `~/.cache/graphes/`, `~/SecondBrain`, `roomboard-prive`. Ne pas implémenter la pose du polygone (T4).

**Terminé quand.** Les tests `OG89 : …` passent, W1 et le reste restent verts, `tsc` propre, commit fait ; rapport avec la ligne `Réutilisation : …`.

**Étapes.**

- [ ] **Étape 1 : tests rouges (`board-list.test.ts`).** Ajouter `import type { Matrix } from "../core/api";` en tête, puis à la fin du fichier :

```ts
/** Flux témoin W2 et grammaire DA1 (OG89), recopiés de `crates/roomboard-formats/src/board.rs` (fixtures) : parité. */
const ID: Matrix = [1, 0, 0, 1, 0, 0];
const W2_OPS = [
  1, 10, 1,
  11, 1, 0, 0, 1, 0, 0, 0, 0, 0, 1, 1, 255, 0, 0, 3, 0, 0, 100, 0, 50, 80,
  3, 4, 1, 0, 0, 1, 0, 0, 10, 10, 110, 60, 0, 0, 255, 2, 0, 0, 0, 0,
  5, 1, 0, 0, 1, 0, 0, 0, 100, 200, 40, 24, 0, 0, 0, 1, 0, 0, 0, -1, -1, -1, -1, 12, 1,
  5, 1, 0, 0, 1, 0, 0, 0, 200, 200, 40, 24, 0, 0, 0, 1, 1, 0, 0, -1, -1, -1, -1, 12, 2,
  1,
];
const W2_TEXTS = ["Titre", "Droite"];
const W2_PAGES: BoardListPage[] = [
  {
    background: null,
    portrait: true,
    objects: [
      { kind: "polygon", m: ID, color: "#000000", width: 1, fill: "#ff0000", points: [0, 0, 100, 0, 50, 80] },
      { kind: "shape", shape: "rect", round: true, m: ID, x0: 10, y0: 10, x1: 110, y1: 60, color: "#0000ff", width: 2, fill: null },
      { kind: "text", m: ID, x: 0, y: 100, boxWidth: 200, boxHeight: 40, size: 24, color: "#000000", spans: [{ text: "Titre", attrs: {} }], align: "center" },
      { kind: "text", m: ID, x: 0, y: 200, boxWidth: 200, boxHeight: 40, size: 24, color: "#000000", spans: [{ text: "Droite", attrs: {} }], align: "right" },
    ],
  },
  { background: null, objects: [] },
];
const TEXT = [5, 1, 0, 0, 1, 0, 0, 0, 0, 10, 10, 16, 0, 0, 0, 1, 0, 0, 0, -1, -1, -1, -1];
const TEXT0 = [5, 1, 0, 0, 1, 0, 0, 0, 0, 10, 10, 16, 0, 0, 0, 0];
const RECT = [3, 0, 1, 0, 0, 1, 0, 0, 0, 0, 10, 10, 0, 0, 0, 1, 0, 0, 0, 0];
const POLY_HEAD = [11, 1, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0];
const SHAPE5 = RECT.map((v, i) => (i === 1 ? 5 : v));
const W2_ACCEPTED = [W2_OPS, [1, 10, 1, 2, 0, 0, 0], [1, ...TEXT0, 12, 1]];
const W2_REFUSED = [
  [10, 1],
  [1, 2, 0, 0, 0, 10, 1],
  [1, ...RECT, 10, 1],
  [1, 10, 1, 10, 1],
  [1, 10, 0],
  [1, 10, 2],
  [1, 12, 1],
  [1, 7, 8, 12, 1],
  [1, ...RECT, 12, 1],
  [1, ...TEXT, 12, 1, 12, 2],
  [1, ...TEXT, 12, 0],
  [1, ...TEXT, 12, 3],
  [1, ...SHAPE5],
  [1, ...POLY_HEAD, 0],
  [1, ...POLY_HEAD, 1, 0, 0],
  [1, ...POLY_HEAD, 2, 0, 0, 10, 0],
  [1, ...POLY_HEAD, 1_000_001],
];

describe("board-list : OG89 (DA1)", () => {
  it("OG89 : flux témoin W2 : decodeBoardList rend les pages attendues (parité avec board.rs)", () => {
    expect(decodeBoardList(W2_OPS, W2_TEXTS)).toEqual(W2_PAGES);
  });
  it("OG89 : flux témoin W2 : encodeBoardList(W2) rend les mêmes nombres et les mêmes textes", () => {
    const l = encodeBoardList(W2_PAGES);
    expect(Array.from(l.ops)).toEqual(W2_OPS);
    expect(l.texts).toEqual(W2_TEXTS);
  });
  it("OG89 : grammaire DA1 : mêmes flux acceptés et fautifs que board.rs", () => {
    for (const ops of W2_ACCEPTED) expect(() => decodeBoardList(ops, W2_TEXTS), JSON.stringify(ops)).not.toThrow();
    for (const ops of W2_REFUSED) expect(() => decodeBoardList(ops, W2_TEXTS), JSON.stringify(ops)).toThrow(/^liste de tableau invalide : /);
    expect(decodeBoardList([1, 10, 1, 2, 0, 0, 0], [])).toEqual([{ background: "#000000", portrait: true, objects: [] }]);
    expect(decodeBoardList([1, ...TEXT0, 12, 1], [])[0]!.objects[0]).toMatchObject({ kind: "text", spans: [], align: "center" });
  });
  it("OG89 : objets neutres : aucun champ neuf décodé, aucun code neuf écrit", () => {
    const back = decodeBoardList(encodeBoardList(pages).ops, encodeBoardList(pages).texts);
    expect(back).toEqual(pages);
    expect(back.some((p) => "portrait" in p)).toBe(false);
    expect(Array.from(encodeBoardList([{ background: null, objects: [] }]).ops)).toEqual([1]);
    expect(Array.from(encodeBoardList([{ background: null, objects: [{ kind: "shape", shape: "ellipse", round: true, m: ID, x0: 0, y0: 0, x1: 1, y1: 1, color: "#000000", width: 1, fill: null }] }]).ops)[2]).toBe(1);
  });
});
```

(Dernière ligne : `round` sur une ellipse est ignoré, code de forme 1.)

- [ ] **Étape 2 : vérifier l'échec.** Commande vitest de la section : attendu `FAIL` sur les tests `OG89` (codes inconnus, types).

- [ ] **Étape 3 : types et codes (`board-list.ts`).** `BOARD_OP` devient :

```ts
export const BOARD_OP = { page: 1, background: 2, shape: 3, stroke: 4, text: 5, image: 6, groupBegin: 7, groupEnd: 8, pageFormat: 10, polygon: 11, align: 12 } as const;
```

Après `SHAPES` : `/** OG89 (D11) : code de forme du rectangle arrondi (`round: true` sur un `rect`). */ const ROUND_RECT = 4;`. `BoardObject` devient :

```ts
export type BoardObject =
  | { readonly kind: "shape"; readonly shape: BoardShape; readonly m: Matrix; readonly x0: number; readonly y0: number; readonly x1: number; readonly y1: number; readonly color: string; readonly width: number; readonly fill: string | null; /** OG89 (D11) : coins arrondis, `rect` seulement ; jamais `false`. */ readonly round?: true }
  | { readonly kind: "stroke"; readonly m: Matrix; readonly color: string; readonly width: number; readonly points: readonly number[] }
  /** OG89 (D5) : polygone, x, y à plat, 3 sommets au moins, premier non répété. */
  | { readonly kind: "polygon"; readonly m: Matrix; readonly color: string; readonly width: number; readonly fill: string | null; readonly points: readonly number[] }
  | { readonly kind: "text"; readonly m: Matrix; readonly x: number; readonly y: number; readonly boxWidth: number; readonly boxHeight: number; readonly size: number; readonly color: string; readonly spans: readonly TextSpan[]; /** OG89 (D10) : absent = neutre. */ readonly align?: "center" | "right" }
  | { readonly kind: "image"; readonly m: Matrix; readonly x: number; readonly y: number; readonly w: number; readonly h: number; readonly path: string }
  | { readonly kind: "group"; readonly children: readonly BoardObject[] };

export interface BoardListPage {
  readonly background: string | null;
  /** OG89 (D12) : page portrait ; absent = paysage (jamais `false`). */
  readonly portrait?: true;
  readonly objects: readonly BoardObject[];
}
```

- [ ] **Étape 4 : décodage.** Dans `class Cursor`, ajouter :

```ts
  /** Consomme le nombre suivant s'il vaut exactement `code` (format de page, suffixe d'alignement : DA1). */
  take(code: number): boolean {
    if (this.v[this.i] !== code) return false;
    this.i++;
    return true;
  }
  polygon(): BoardObject {
    const at = this.i;
    const m = this.mat();
    const color = this.rgb();
    const width = this.num();
    let fill: string | null = null;
    if (this.int(1) === 1) {
      fill = this.rgb();
    } else {
      this.num();
      this.num();
      this.num();
    }
    const n = this.int(MAX_POINTS);
    if (n < 3) throw bad(`polygone de ${n} sommets à ${at} (3 au moins)`);
    const points: number[] = [];
    for (let k = 0; k < 2 * n; k++) points.push(this.num());
    return { kind: "polygon", m, color, width, fill, points };
  }
```

`shape()` : `const k = this.int(4);` et le retour :

```ts
    return { kind: "shape", shape: k === ROUND_RECT ? "rect" : SHAPES[k]!, m, x0, y0, x1, y1, color, width, fill, ...(k === ROUND_RECT ? { round: true as const } : {}) };
```

`textObject()` : après la boucle des segments :

```ts
    let align: "center" | "right" | undefined;
    if (this.take(BOARD_OP.align)) {
      const a = this.int(2);
      if (a === 0) throw bad(`alignement 0 refusé à ${this.i - 1}`);
      align = a === 1 ? "center" : "right";
    }
    return { kind: "text", m, x, y, boxWidth, boxHeight, size, color, spans, ...(align !== undefined ? { align } : {}) };
```

Dans `decodeBoardList` : le type local `pages` devient `Array<{ background: string | null; portrait?: true; objects: BoardObject[] }>` ; `const code = c.int(11);` ; le `case BOARD_OP.page:` devient :

```ts
      case BOARD_OP.page: {
        if (stack.length > 0) throw bad(`groupe ouvert à la page suivante (${at})`);
        const page: { background: string | null; portrait?: true; objects: BoardObject[] } = { background: null, objects: [] };
        if (c.take(BOARD_OP.pageFormat)) {
          if (c.int(1) !== 1) throw bad(`format de page 0 refusé à ${c.i - 1}`);
          page.portrait = true;
        }
        pages.push(page);
        break;
      }
      case BOARD_OP.pageFormat:
        throw bad(`format de page ailleurs que juste après une page (${at})`);
      case BOARD_OP.polygon:
        push(c.polygon());
        break;
```

- [ ] **Étape 5 : codage.** Dans `encodeBoardList`, le bras `shape` : `ops.push(BOARD_OP.shape, o.round === true && o.shape === "rect" ? ROUND_RECT : SHAPE_CODE[o.shape]);`. Nouveau bras :

```ts
      case "polygon":
        ops.push(BOARD_OP.polygon);
        mat(o.m);
        rgb(o.color);
        ops.push(o.width);
        if (o.fill === null) {
          ops.push(0, 0, 0, 0);
        } else {
          ops.push(1);
          rgb(o.fill);
        }
        ops.push(o.points.length / 2);
        for (const v of o.points) ops.push(v);
        return;
```

Bras `text`, après la boucle des segments : `if (o.align === "center") ops.push(BOARD_OP.align, 1); else if (o.align === "right") ops.push(BOARD_OP.align, 2);`. Boucle des pages : `ops.push(BOARD_OP.page); if (p.portrait === true) ops.push(BOARD_OP.pageFormat, 1);` puis le fond comme avant.

- [ ] **Étape 6 : bras exigés dans `board-io.ts`.** Dans `place` (l. 154), avant `case "image":` :

```ts
    case "polygon":
      // OG89 (D6) : pose à trois commandes à venir ; d'ici là, compté illisible (D8b), jamais un échec du fichier.
      ctx.notes.skipped++;
      return [];
```

Dans `outsideFrame` (l. 344), avant `case "text":` :

```ts
    case "polygon":
      pts = [];
      for (let i = 0; i + 1 < o.points.length; i += 2) pts.push(applyMatrix(o.m, o.points[i]!, o.points[i + 1]!));
      break;
```

- [ ] **Étape 7 : vérifier.** Les deux commandes de la section (vitest, tsc). Attendu : tous verts, aucune ligne `error TS`.

- [ ] **Étape 8 : commit.**

```bash
cd "$WT" && git add apps/web/src/platform/board-list.ts && git add apps/web/src/platform/board-list.test.ts && git add apps/web/src/app/board-io.ts && git commit --author="jejeasterix <jejeasterix@users.noreply.github.com>" -m "feat(web): BoardList codec parity for polygon, alignment, page format and rounded rect (OG89 T2)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

<a id="tache-t3"></a>
### Tâche T3 — Lecteur Rust : `<path>`, polygone rempli, alignement, coins, portrait

**Objectif.** `read_svg` produit les nouveaux objets : `<path>` lu dans les trois dialectes (D8) ; `<polygon>` et sous-chemin fermé remplis → polygone rempli, rectangle d'axes → `rect`, contour dégénéré → trait (D9) ; `text-align` / `justification` center, right, end lus, `justify` averti, `tspan` différent signalé (D10) ; `rx`/`ry` > 0 → `RoundRect` (D11) ; cadre de rapport ≥ 1,25 hors `.notebook` → `Page.portrait` (D12). Les avis « coins arrondis non lus » et « remplissage de polygone non lu » disparaissent. L'aller-retour Rust de W2 est prouvé (D13).

**Worktree.** `WT=/home/adminjd/projets/roomboard-wt/og89-boardlist--T3` (si l'orchestrateur en donne un autre, c'est le sien), à partir de la branche intégrée qui contient T1.

**Fichiers.**
- Modifier : `crates/roomboard-formats/src/board/read.rs` (`Sort` et `LABELS` l. 33-160, `Frame` l. 350-363, `element` l. 1217, `page` l. 1134-1151, `rect` l. 1296-1352, `poly` l. 1382-1410, `path` l. 1413-1459, `text` l. 1461-1475, tests).
- Modifier : `crates/roomboard-formats/tests/board_roundtrip.rs` (`canon`, `canon_pages`, `w2_pages`, deux tests d'aller-retour W2, un test `.ubz` de quadrilatères).
- `read.rs:897` (`collect`) n'est pas modifié : le signal du `tspan` (D10) passe par `child_align_differs`, qui lit les mêmes nœuds sans toucher au calcul des segments (écart à la carte d'impact, à reporter).

**Interfaces.**
- Consomme (T1, `crates/roomboard-formats/src/board.rs`) : `Item::Polygon { m, color, width, fill: Option<Rgb>, points: Vec<[f32; 2]> }`, `Align { Start, Center, Right }`, `ShapeKind::RoundRect`, `Page { background, portrait: bool, items }`, `PORTRAIT_HEIGHT`, `write_iwb`, `write_ubz_pages` (polygone `.ubz` en `<path … Z>`).
- Produit : `read_svg(xml: &[u8], dialect: Dialect, first_page: u32) -> Result<BoardList, BoardError>` (signature inchangée) émettant les codes 10, 11, 12, forme 4 ; privées : `const PORTRAIT_RATIO: f32 = 1.25;`, `Frame::portrait(&self, dialect: Dialect) -> bool`, `fn filled(pts: &[[f32; 2]], m: Mat, color: Rgb, width: f32, fill: Rgb) -> Option<Item>`, `fn align_of(v: Option<&str>) -> (Align, bool)`, `fn child_align_differs(n: &Node, boxed: Align) -> bool`.
- Réutilise : `crates/roomboard-formats/src/board/read.rs:1641` (`path_subpaths`), `:1633` (`flatten`) — `path_subpaths(d: &str) -> Option<PathRead>`, inchangées.
- Réutilise : `crates/roomboard-formats/src/board/read.rs:1413` (`State::path`) — même méthode, étendue ; garde `if self.dialect == Dialect::Notebook` retirée en `:1217`.
- Réutilise : `crates/roomboard-formats/src/board.rs:207` (`rect_of`) — `rect_of(&[[f32; 2]]) -> Option<[f32; 4]>`.
- Réutilise : `crates/roomboard-formats/src/board/read.rs:720` (`fill_of`), `:736` (`outline`) — inchangées.
- Réutilise : `crates/roomboard-formats/src/board/read.rs:365` (`frame_of`, `Frame`) — étendu : `Frame::portrait(&self, dialect: Dialect) -> bool { dialect != Dialect::Notebook && self.h >= PORTRAIT_RATIO * self.w }`, `PORTRAIT_RATIO = 1.25`.
- Rapport : la ligne `Réutilisation : appelé path_subpaths, State::path, rect_of, fill_of, outline, Frame` ou `Réutilisation : écart — <pourquoi>`.

**Test et commande bornée.**
- Construction sous verrou : `cd "$WT" && export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH && c=$(cut -d' ' -f2 /proc/loadavg) && awk -v c="$c" 'BEGIN{exit !(c<16)}' && flock ~/.cache/tmp/roomboard-build-1.lock nice -n 19 cargo test -p roomboard-formats -j 2 --no-run 2>&1 | tail -5`.
- Ciblé lecteur (neufs, mis à jour, et `ubz_pressure_stroke_and_tools_on_page_3` gardé vert) : `cd "$WT" && export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH && for t in iwb_and_ubz_paths_are_read path_closed_non_rect_fill_is_a_filled_polygon filled_polygon_is_read_in_all_dialects degenerate_filled_polygon_stays_a_stroke rounded_rect_is_read tall_frame_gives_portrait_pages notebook_tall_page_stays_landscape text_align_other_than_start_is_said notebook_justification_is_text_align notebook_dialect_checks_follow_ubz_background_not_pressure not_read_kinds_become_warnings_per_page ubz_pressure_stroke_and_tools_on_page_3; do nice -n 19 cargo test -p roomboard-formats -j 2 --lib "$t" 2>&1 | grep -E "^test .*$t \.\.\. ok$|test result"; done`. Motif de réussite : une ligne `test … <nom> ... ok` par nom et `test result: ok. 1 passed` (ou plus) à chaque tour ; un nom sans sa ligne `ok` = test absent ou rouge.
- Ciblé aller-retour (W2 neufs, W1 gardés verts) : `cd "$WT" && export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH && for t in iwb_copy_reads_back_as_w2_with_file_orientation ubz_copy_reads_back_as_w2_without_alignment ubz_copy_of_a_group_of_quads_is_not_a_pressure_stroke iwb_copy_reads_back_as_w1 ubz_copy_reads_back_as_w1_with_arrow_as_line; do nice -n 19 cargo test -p roomboard-formats -j 2 --test board_roundtrip "$t" 2>&1 | grep -E "^test .*$t \.\.\. ok$|test result"; done`. Motif de réussite : une ligne `test … <nom> ... ok` par nom et `test result: ok. 1 passed` (ou plus) à chaque tour ; un nom sans sa ligne `ok` = test absent ou rouge.
- Crate entière (flipchart compris) : `cd "$WT" && export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH && node ~/.claude/scripts/vm/suite-vm.cjs -- nice -n 19 cargo test -p roomboard-formats -j 2 2>&1 | tail -20`.
- Lint : `cd "$WT" && export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH && cargo fmt -p roomboard-formats && cargo fmt -p roomboard-formats --check && c=$(cut -d' ' -f2 /proc/loadavg) && awk -v c="$c" 'BEGIN{exit !(c<16)}' && flock ~/.cache/tmp/roomboard-build-1.lock nice -n 19 cargo clippy -p roomboard-formats --all-targets -j 2 -- -D warnings 2>&1 | tail -20` (clippy refuse les variantes `Sort` mortes : `Rounded` et `PolygonFill` doivent être retirées).
- Build Wasm : **non nécessaire**.

**Preuve visuelle.** Sans objet (D15).

**Contraintes (recopiées).**
- Charge VM : builds lourds sous `flock ~/.cache/tmp/roomboard-build-1.lock` ou `-2.lock`, seulement si la charge 5 min (`cut -d' ' -f2 /proc/loadavg`) < 16, en `nice -n 19`, `cargo … -j 2` ; suites complètes par `node ~/.claude/scripts/vm/suite-vm.cjs -- <commande>` ; test isolé sans enveloppe. `export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH`. Aucun `tauri build`.
- Preuves bornées : test ciblé par son nom, dont la sortie filtrée montre le nom (`cargo test -p roomboard-formats --lib <nom> 2>&1 | grep -E '^test .*<nom> \.\.\. ok$|test result'`) : « N tests exécutés, N ≥ 1 », nom présent. Motif d'échec : `test result: FAILED`, `error[`, `FAIL `, code non nul.
- Commits : auteur `jejeasterix <jejeasterix@users.noreply.github.com>`, messages en anglais terminés par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, fichiers ajoutés un par un.
- Taille : module principal inchangé (1 418 253 o) ; `formats` sous 3 145 728 o.
- Essais existants verts sans réécriture de fond. Seuls ces tests, listés par le cadrage (§ 3, Tests), sont mis à jour, chacun pour la raison donnée : `not_read_kinds_become_warnings_per_page` (les avis « coins », « remplissage », « type non lu » du `path` disparaissent, D9, D11, D8), `text_align_other_than_start_is_said` (centre lu, avis gardé pour `justify`, D10), `path_closed_non_rect_fill_warns_polygon_fill` renommé `path_closed_non_rect_fill_is_a_filled_polygon` (D9), `iwb_path_stays_a_warning` renommé `iwb_and_ubz_paths_are_read` (D8), `notebook_justification_is_text_align` (D10), `notebook_dialect_checks_follow_ubz_background_not_pressure` (le groupe de deux `polygon` d'axes devient deux `rect` remplis, sans avis, D9). Tout autre test rouge est un défaut à corriger dans le code, pas dans le test.
- Les traits à pression d'OpenBoard (`pressure_stroke`) ne changent pas : `ubz_pressure_stroke_and_tools_on_page_3` reste vert sans retouche.
- Aucune dépendance nouvelle ; `crates/roomboard-core/**`, `crates/roomboard-wasm/**` intouchés.

**Interdits.** Pas de `--force`, pas de `git add -A`/`.`/`commit -a`, aucun test désactivé ou sauté, aucun seuil bougé (ni 1,25, ni 1e-3, ni `MAX_POINTS`), aucune dépendance GPL/LGPL/AGPL, rien dans `~/.cache/graphes/`, `~/SecondBrain`, `roomboard-prive`. Ne pas lire l'arc `A` (M6), ni `text-anchor`, ni remplir un sous-chemin ouvert ou un `<polyline>` (H2-2, H2-3, H2-5).

**Terminé quand.** Tests nommés verts, crate entière verte, clippy et fmt propres, commit fait ; rapport avec la ligne `Réutilisation : …` et l'écart `collect` signalé.

**Étapes.**

- [ ] **Étape 1 : tests rouges du lecteur (`read.rs`, `mod tests`).** Ajouter `Align` aux imports utilisés par les tests si besoin (`use super::*;` le couvre). Remplacer le test `iwb_path_stays_a_warning` par :

```rust
    /// D8 : `path` lu dans les trois dialectes (fin de l'arbitrage F1) ; courbes aplaties et avouées (H2-6).
    #[test]
    fn iwb_and_ubz_paths_are_read() {
        let (pages, warnings) = read(&iwb(r#"<svg:path d="M0 0 L10 10"/>"#, ""), Dialect::Iwb, 1);
        assert_eq!(
            pages[0].items,
            vec![Item::Stroke {
                m: S2,
                color: [0, 0, 0],
                width: 1.0,
                points: vec![[0.0, 0.0, 1.0], [10.0, 10.0, 1.0]]
            }]
        );
        assert!(warnings.is_empty(), "{warnings:?}");
        let ubz = r##"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080"><path d="M0 0 L10 10" fill="none" stroke="#000000"/><path d="M0 0 C0 10 10 10 10 0 Z" fill="#00ff00"/></svg>"##;
        let (pages, warnings) = read(ubz, Dialect::Ubz, 1);
        assert_eq!(pages[0].items.len(), 2);
        assert!(
            matches!(&pages[0].items[1], Item::Polygon { fill: Some([0, 255, 0]), points, .. } if points.len() == 9),
            "{:?}",
            pages[0].items
        );
        assert_eq!(
            warnings,
            vec!["page 1 : 1 courbe approchée par des segments".to_string()]
        );
    }
```

Remplacer `path_closed_non_rect_fill_warns_polygon_fill` par :

```rust
    /// D9 : sous-chemin fermé rempli → polygone rempli, sans le point de fermeture ; plusieurs contours → groupe (H1-4).
    #[test]
    fn path_closed_non_rect_fill_is_a_filled_polygon() {
        let (pages, warnings) = nb(r##"<path d="M0 0 L10 0 L5 5 Z" fill="#ff0000"/>"##);
        assert_eq!(
            pages[0].items,
            vec![Item::Polygon {
                m: S24,
                color: [255, 0, 0],
                width: 1.0,
                fill: Some([255, 0, 0]),
                points: vec![[0.0, 0.0], [10.0, 0.0], [5.0, 5.0]]
            }]
        );
        assert!(warnings.is_empty(), "{warnings:?}");
        let (pages, warnings) = nb(r##"<path d="M0 0 L10 0 L5 5 Z" fill="none" stroke="#ff0000"/>"##);
        assert_eq!(
            pages[0].items,
            vec![stroke_item(
                &[[0.0, 0.0], [10.0, 0.0], [5.0, 5.0], [0.0, 0.0]],
                [255, 0, 0],
                1.0
            )]
        );
        assert!(warnings.is_empty(), "{warnings:?}");
        let (pages, _) = nb(r##"<path d="M0 0 L10 0 L5 5 Z M20 0 L30 0 L25 5 Z" fill="#ff0000"/>"##);
        assert!(
            matches!(&pages[0].items[..], [Item::Group(g)] if g.len() == 2 && g.iter().all(|i| matches!(i, Item::Polygon { .. }))),
            "{:?}",
            pages[0].items
        );
    }
```

Ajouter :

```rust
    /// D9 : `<polygon>` rempli → polygone rempli dans les trois dialectes ; d'axes → même objet qu'un `<rect>`.
    #[test]
    fn filled_polygon_is_read_in_all_dialects() {
        let tri = |m: Mat, color: Rgb| Item::Polygon {
            m,
            color,
            width: 1.0,
            fill: Some([255, 0, 0]),
            points: vec![[0.0, 0.0], [10.0, 0.0], [5.0, 5.0]],
        };
        let (pages, warnings) = read(
            &iwb(r##"<svg:polygon points="0,0 10,0 5,5" fill="#ff0000" stroke="#000000"/>"##, ""),
            Dialect::Iwb,
            1,
        );
        assert_eq!(pages[0].items, vec![tri(S2, [0, 0, 0])]);
        assert!(warnings.is_empty(), "{warnings:?}");
        let ubz = r##"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 540"><polygon points="0,0 10,0 5,5" fill="#ff0000" stroke="#000000"/></svg>"##;
        let (pages, warnings) = read(ubz, Dialect::Ubz, 1);
        assert_eq!(pages[0].items, vec![tri(S2, [0, 0, 0])]);
        assert!(warnings.is_empty(), "{warnings:?}");
        let (pages, warnings) = nb(r##"<polygon points="0,0 10,0 5,5" fill="#ff0000"/>"##);
        assert_eq!(pages[0].items, vec![tri(S24, [255, 0, 0])]);
        assert!(warnings.is_empty(), "{warnings:?}");
        let (pages, _) = nb(r##"<polygon points="10,20 110,20 110,70 10,70" fill="#ff0000"/>"##);
        let (same, _) = nb(r##"<rect x="10" y="20" width="100" height="50" fill="#ff0000"/>"##);
        assert_eq!(pages[0].items, same[0].items);
    }

    /// D9 : contour rempli dégénéré (moins de 3 sommets distincts, aire nulle) : un trait, sans avis (rien n'est perdu).
    #[test]
    fn degenerate_filled_polygon_stays_a_stroke() {
        let (pages, warnings) = nb(
            r##"<polygon points="0,0 100,0 200,0" fill="#ff0000"/><path d="M0 0 L100 100 Z" fill="#ff0000"/>"##,
        );
        assert_eq!(
            pages[0].items,
            vec![
                stroke_item(&[[0.0, 0.0], [100.0, 0.0], [200.0, 0.0], [0.0, 0.0]], [255, 0, 0], 1.0),
                stroke_item(&[[0.0, 0.0], [100.0, 100.0], [0.0, 0.0]], [255, 0, 0], 1.0),
            ]
        );
        assert!(warnings.is_empty(), "{warnings:?}");
    }

    /// D11 : `rx` ou `ry` > 0 → rectangle arrondi (rayon du cœur à la pose), sans avis.
    #[test]
    fn rounded_rect_is_read() {
        let got = items(&iwb(
            r##"<svg:rect x="10" y="20" width="100" height="50" rx="8" fill="#ff0000" stroke="#000000"/><svg:rect width="5" height="5" ry="2" fill="none" stroke="#000000"/><svg:rect width="5" height="5" rx="0" fill="none" stroke="#000000"/>"##,
            "",
        ));
        let kinds: Vec<ShapeKind> = got
            .iter()
            .map(|i| match i {
                Item::Shape { kind, .. } => *kind,
                other => panic!("{other:?}"),
            })
            .collect();
        assert_eq!(kinds, vec![ShapeKind::RoundRect, ShapeKind::RoundRect, ShapeKind::Rect]);
        let (_, warnings) = read(&iwb(r#"<svg:rect width="5" height="5" rx="2"/>"#, ""), Dialect::Iwb, 1);
        assert!(warnings.is_empty(), "{warnings:?}");
    }

    /// D12, H1-2 : rapport ≥ 1,25 → portrait ; `.iwb` : toutes les pages (un seul cadre) ; `.ubz` : sa page.
    #[test]
    fn tall_frame_gives_portrait_pages() {
        let iwb2 = |vb: &str| {
            format!(
                r#"<iwb xmlns:svg="http://www.w3.org/2000/svg"><svg:svg viewbox="{vb}"><svg:pageset><svg:page/><svg:page/></svg:pageset></svg:svg></iwb>"#
            )
        };
        let portrait = |xml: &str, d: Dialect| -> Vec<bool> {
            read(xml, d, 1).0.iter().map(|p| p.portrait).collect()
        };
        assert_eq!(portrait(&iwb2("0 0 600 1000"), Dialect::Iwb), vec![true, true]);
        assert_eq!(portrait(&iwb2("0 0 1000 1250"), Dialect::Iwb), vec![true, true]);
        assert_eq!(portrait(&iwb2("0 0 1000 1249"), Dialect::Iwb), vec![false, false]);
        assert_eq!(portrait(&iwb2("0 0 1920 1080"), Dialect::Iwb), vec![false, false]);
        // Copie RoomBoard débordant jusqu'à y = 2 400 : portrait, toutes pages (H1-2, Review Focus).
        assert_eq!(portrait(&iwb2("0 0 1920 2400"), Dialect::Iwb), vec![true, true]);
        let ubz = |w: u32, h: u32| {
            format!(
                r#"<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}"><rect width="1" height="1" fill="none" stroke="black"/></svg>"#
            )
        };
        assert_eq!(portrait(&ubz(595, 842), Dialect::Ubz), vec![true]);
        assert_eq!(portrait(&ubz(1280, 720), Dialect::Ubz), vec![false]);
    }

    /// D12 : SMART garde 800 de large et prolonge la page vers le bas : jamais portrait (`History_Ancient_Egypt…`).
    #[test]
    fn notebook_tall_page_stays_landscape() {
        let xml = r#"<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1105" viewBox="0 0 800 1105"><rect width="5" height="5" fill="none" stroke="black"/></svg>"#;
        assert!(!read(xml, Dialect::Notebook, 1).0[0].portrait);
        let xml = r#"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 1000"></svg>"#;
        assert!(!read(xml, Dialect::Notebook, 1).0[0].portrait);
    }
```

Remplacer le corps de `text_align_other_than_start_is_said` par (Review Focus 3) :

```rust
        let aligns = |body: &str| -> (Vec<Align>, Vec<String>) {
            let (pages, warnings) = read(&iwb(body, ""), Dialect::Iwb, 1);
            let a = pages[0]
                .items
                .iter()
                .map(|i| match i {
                    Item::Text { align, .. } => *align,
                    other => panic!("{other:?}"),
                })
                .collect();
            (a, warnings)
        };
        let (a, w) = aligns(
            r#"<svg:textarea x="0" y="0" text-align="center">a</svg:textarea><svg:textarea x="0" y="0" style="text-align: right">b</svg:textarea><svg:textarea x="0" y="0" text-align=" End ">c</svg:textarea><svg:textarea x="0" y="0" text-align=" Center ">d</svg:textarea><svg:textarea x="0" y="0" text-align="left">e</svg:textarea><svg:textarea x="0" y="0" text-align="start">f</svg:textarea>"#,
        );
        assert_eq!(
            a,
            vec![Align::Center, Align::Right, Align::Right, Align::Center, Align::Start, Align::Start]
        );
        assert!(w.is_empty(), "{w:?}");
        let (a, w) = aligns(r#"<svg:textarea x="0" y="0" text-align="justify">a</svg:textarea>"#);
        assert_eq!(a, vec![Align::Start]);
        assert_eq!(w, vec!["page 1 : 1 alignement de texte non lu".to_string()]);
        // D10 : `text-align` d'un `tspan` différent de la boîte : non lu, signalé une fois par texte.
        let (a, w) = aligns(
            r#"<svg:textarea x="0" y="0" text-align="center"><svg:tspan text-align="right">a</svg:tspan><svg:tspan text-align="left">b</svg:tspan></svg:textarea><svg:textarea x="0" y="0" text-align="center"><svg:tspan text-align="center">c</svg:tspan></svg:textarea>"#,
        );
        assert_eq!(a, vec![Align::Center, Align::Center]);
        assert_eq!(w, vec!["page 1 : 1 alignement de texte non lu".to_string()]);
```

Remplacer le corps de `notebook_justification_is_text_align` par :

```rust
        let aligns = |pages: &[Page]| -> Vec<Align> {
            pages[0]
                .items
                .iter()
                .map(|i| match i {
                    Item::Text { align, .. } => *align,
                    other => panic!("{other:?}"),
                })
                .collect()
        };
        let (pages, warnings) = nb(
            r#"<text x="0" y="20" justification="center">a</text><text x="0" y="40" justification="Right">b</text>"#,
        );
        assert_eq!(aligns(&pages), vec![Align::Center, Align::Right]);
        assert!(warnings.is_empty(), "{warnings:?}");
        let (pages, warnings) = nb(
            r#"<text x="0" y="20" justification="left">a</text><text x="0" y="40" text-align="left" justification="right">b</text>"#,
        );
        assert_eq!(aligns(&pages), vec![Align::Start, Align::Start]);
        assert!(warnings.is_empty(), "{warnings:?}");
        let (pages, warnings) = nb(r#"<text x="0" y="20" justification="justify">a</text>"#);
        assert_eq!(aligns(&pages), vec![Align::Start]);
        assert_eq!(warnings, vec!["page 1 : 1 alignement de texte non lu".to_string()]);
        // Propre au dialecte SMART.
        let (pages, warnings) = read(
            &iwb(r#"<svg:textarea x="0" y="0" justification="center">a</svg:textarea>"#, ""),
            Dialect::Iwb,
            1,
        );
        assert_eq!(aligns(&pages), vec![Align::Start]);
        assert!(warnings.is_empty(), "{warnings:?}");
```

Dans `notebook_dialect_checks_follow_ubz_background_not_pressure`, remplacer les deux premières assertions (le `matches!` du groupe et l'avis « 2 remplissages de polygones non lus ») par :

```rust
        assert_eq!(
            pages[0].items,
            vec![Item::Group(vec![
                rect_item(100.0, 100.0, 200.0, 110.0, [255, 255, 255], 1.0, Some([255, 255, 255])),
                rect_item(200.0, 98.0, 300.0, 112.0, [255, 255, 255], 1.0, Some([255, 255, 255])),
            ])]
        );
        assert!(warnings.is_empty(), "{warnings:?}");
```

Dans `not_read_kinds_become_warnings_per_page`, la liste attendue perd `"page 1 : 1 rectangle dont les coins arrondis ne sont pas lus"`, `"page 1 : 1 remplissage de polygone non lu"` et `"page 1 : 1 objet d'un type non lu"` (le `path` est lu), et `assert_eq!(parse(&l).expect("liste")[0].items.len(), 5);` remplace `4` (rect du son, texte du lien, rectangle arrondi, polygone rempli noir par défaut, trait du `path`).

- [ ] **Étape 2 : tests rouges de l'aller-retour (`tests/board_roundtrip.rs`).** Ajouter, après `w1_pages` :

```rust
/// W2 (OG89), recopié de `board.rs` (fixtures) : page 1 portrait, page 2 paysage vide.
fn w2_pages() -> Vec<Page> {
    let text = |y: f32, s: &str, align: Align| Item::Text {
        m: IDENTITY,
        x: 0.0,
        y,
        w: 200.0,
        h: 40.0,
        size: 24.0,
        color: [0, 0, 0],
        spans: vec![Span {
            text: s.to_string(),
            ..Span::default()
        }],
        align,
    };
    vec![
        Page {
            background: None,
            portrait: true,
            items: vec![
                Item::Polygon {
                    m: IDENTITY,
                    color: [0, 0, 0],
                    width: 1.0,
                    fill: Some([255, 0, 0]),
                    points: vec![[0.0, 0.0], [100.0, 0.0], [50.0, 80.0]],
                },
                Item::Shape {
                    kind: ShapeKind::RoundRect,
                    m: IDENTITY,
                    x0: 10.0,
                    y0: 10.0,
                    x1: 110.0,
                    y1: 60.0,
                    color: [0, 0, 255],
                    width: 2.0,
                    fill: None,
                },
                text(100.0, "Titre", Align::Center),
                text(200.0, "Droite", Align::Right),
            ],
        },
        Page::default(),
    ]
}
```

Dans `canon`, ajouter le bras (avant `Item::Group`) :

```rust
        Item::Polygon {
            m,
            color,
            width,
            fill,
            points,
        } if tr(&m) => Item::Polygon {
            m: IDENTITY,
            color,
            width,
            fill,
            points: points.iter().map(|p| [p[0] + m[4], p[1] + m[5]]).collect(),
        },
```

et, dans le bras `Text`, `align: if ubz { Align::Start } else { align },` (D13 : le `.ubz` perd l'alignement). `canon_pages` devient :

```rust
/// D13 : en `.iwb`, l'orientation de chaque page est celle du fichier (un seul cadre) ; en `.ubz`, celle de la page.
fn canon_pages(pages: &[Page], ubz: bool) -> Vec<Page> {
    let file = pages.iter().any(|p| p.portrait);
    pages
        .iter()
        .map(|p| Page {
            background: p.background,
            portrait: if ubz { p.portrait } else { file },
            items: p.items.iter().map(|i| canon(i, ubz)).collect(),
        })
        .collect()
}
```

Ajouter les tests :

```rust
#[test]
fn iwb_copy_reads_back_as_w2_with_file_orientation() {
    let xml = write_iwb(&encode(&w2_pages())).expect("écriture");
    let back = parse(&read_svg(xml.as_bytes(), Dialect::Iwb, 1).expect("lecture")).expect("liste");
    assert!(back.iter().all(|p| p.portrait), "{back:?}");
    assert_eq!(canon_pages(&back, false), canon_pages(&w2_pages(), false));
}

#[test]
fn ubz_copy_reads_back_as_w2_without_alignment() {
    let pages = write_ubz_pages(&encode(&w2_pages())).expect("écriture");
    let mut back = Vec::new();
    for (i, xml) in pages.iter().enumerate() {
        back.extend(
            parse(&read_svg(xml.as_bytes(), Dialect::Ubz, i as u32 + 1).expect("lecture"))
                .expect("liste"),
        );
    }
    assert_eq!(back.iter().map(|p| p.portrait).collect::<Vec<_>>(), vec![true, false]);
    assert_eq!(canon_pages(&back, true), canon_pages(&w2_pages(), true));
}

/// Review Focus 5 : un groupe de polygones à 4 sommets d'une copie `.ubz` n'est pas relu comme trait à pression.
#[test]
fn ubz_copy_of_a_group_of_quads_is_not_a_pressure_stroke() {
    let quad = |x: f32| Item::Polygon {
        m: IDENTITY,
        color: [0, 0, 0],
        width: 1.0,
        fill: Some([0, 128, 0]),
        points: vec![[x + 5.0, 0.0], [x + 10.0, 5.0], [x + 5.0, 10.0], [x, 5.0]],
    };
    let pages = vec![Page {
        background: None,
        portrait: false,
        items: vec![Item::Group(vec![quad(0.0), quad(20.0)])],
    }];
    let xml = &write_ubz_pages(&encode(&pages)).expect("écriture")[0];
    let back = parse(&read_svg(xml.as_bytes(), Dialect::Ubz, 1).expect("lecture")).expect("liste");
    assert_eq!(canon_pages(&back, true), canon_pages(&pages, true));
}
```

- [ ] **Étape 3 : vérifier l'échec.** Commandes « Ciblé lecteur » et « Ciblé aller-retour » : attendu `test result: FAILED` sur les tests neufs et mis à jour.

- [ ] **Étape 4 : sortes d'avis.** Retirer `Rounded` et `PolygonFill` de `enum Sort` et leurs deux entrées de `LABELS`, qui devient `const LABELS: [(Sort, &str, &str); 27]`.

- [ ] **Étape 5 : cadre portrait.** Après `const BAD_FRAME` : `/// D12 : rapport hauteur/largeur à partir duquel une page est portrait (Letter 1,29, A4 1,41, 9:16 1,78). const PORTRAIT_RATIO: f32 = 1.25;`. Dans `impl Frame`, ajouter :

```rust
    /// D12 : portrait si hauteur ≥ 1,25 × largeur, hors `.notebook` (SMART garde 800 de large et prolonge la page vers
    /// le bas : une page prolongée reste paysage, débordement visible).
    fn portrait(&self, dialect: Dialect) -> bool {
        dialect != Dialect::Notebook && self.h >= PORTRAIT_RATIO * self.w
    }
```

Dans `State::page`, `Ok(Page { background, portrait: self.frame.portrait(self.dialect), items: … })`.

- [ ] **Étape 6 : contour fermé rempli.** Après `fn leaves`, ajouter :

```rust
/// Contour sans le point de fermeture que `flush` (`Z`) ajoute (D4).
fn open_ring(pts: &[[f32; 2]]) -> &[[f32; 2]] {
    match pts {
        [first, .., last] if first == last => &pts[..pts.len() - 1],
        _ => pts,
    }
}

/// Trois sommets distincts au moins (arrêt au troisième : linéaire).
fn three_distinct(ring: &[[f32; 2]]) -> bool {
    let mut seen: Vec<[f32; 2]> = Vec::with_capacity(3);
    for p in ring {
        if !seen.contains(p) {
            seen.push(*p);
            if seen.len() == 3 {
                return true;
            }
        }
    }
    false
}

/// Aire signée (formule du lacet), en f64 ; le dernier sommet rejoint le premier.
fn area(ring: &[[f32; 2]]) -> f64 {
    let n = ring.len();
    (0..n)
        .map(|i| {
            let (a, b) = (ring[i], ring[(i + 1) % n]);
            f64::from(a[0]) * f64::from(b[1]) - f64::from(b[0]) * f64::from(a[1])
        })
        .sum::<f64>()
        / 2.0
}

/// D9 : contour fermé rempli. Rectangle d'axes (`rect_of`) : même objet qu'un `<rect>` de même style ; contour
/// dégénéré (moins de 3 sommets distincts, |aire| ≤ 1e-3) : `None`, il reste un trait ; sinon polygone rempli.
fn filled(pts: &[[f32; 2]], m: Mat, color: Rgb, width: f32, fill: Rgb) -> Option<Item> {
    if let Some([x0, y0, x1, y1]) = rect_of(pts) {
        return Some(Item::Shape {
            kind: ShapeKind::Rect,
            m,
            x0,
            y0,
            x1,
            y1,
            color,
            width,
            fill: Some(fill),
        });
    }
    let ring = open_ring(pts);
    if !three_distinct(ring) || area(ring).abs() <= 1e-3 {
        return None;
    }
    Some(Item::Polygon {
        m,
        color,
        width,
        fill: Some(fill),
        points: ring.to_vec(),
    })
}
```

- [ ] **Étape 7 : `poly`, `path`, `element`, `rect`.** `poly` devient :

```rust
    /// D9 : `<polygon>` rempli → `filled` ; non rempli, dégénéré, ou `<polyline>` (jamais rempli, H2-2) : un trait.
    fn poly(&mut self, n: &Node, c: &Ctx) -> Got {
        let v = numbers(n.attr("points").unwrap_or("")).ok_or(Bad)?;
        if v.len() < 2 || v.len() / 2 > MAX_POINTS as usize {
            return Err(Bad);
        }
        let pts: &[[f32; 2]] = v.as_chunks::<2>().0;
        let fill = fill_of(&c.style);
        let (color, width) = outline(&c.style, fill);
        let closed = n.name == "polygon";
        if let Some(f) = fill.filter(|_| closed) {
            if let Some(item) = filled(pts, c.m, color, width, f) {
                return Ok(Some(item));
            }
        }
        let mut points: Vec<[f32; 3]> = pts.iter().map(|&[x, y]| [x, y, 1.0]).collect();
        if closed {
            if let Some(&p) = points.first() {
                points.push(p);
            }
        }
        Ok(Some(Item::Stroke {
            m: c.m,
            color,
            width,
            points,
        }))
    }
```

Dans `path` : retirer `let mut polygon = false;`, le `polygon |= …` et le bloc `if polygon { … PolygonFill … }` ; la boucle devient :

```rust
        for (pts, closed) in read.subs {
            if closed {
                let shape = match fill {
                    Some(f) => filled(&pts, c.m, color, width, f),
                    None => rect_of(&pts).map(|[x0, y0, x1, y1]| Item::Shape {
                        kind: ShapeKind::Rect,
                        m: c.m,
                        x0,
                        y0,
                        x1,
                        y1,
                        color,
                        width,
                        fill: None,
                    }),
                };
                if let Some(item) = shape {
                    items.push(item);
                    continue;
                }
            }
            items.push(Item::Stroke {
                m: c.m,
                color,
                width,
                points: pts.iter().map(|p| [p[0], p[1], 1.0]).collect(),
            });
        }
```

Commentaire de `path` : « `path` (N7, D8 : les trois dialectes) : un objet par sous-chemin ; fermé rempli → `filled` ; fermé d'axes non rempli → `rect` ; un arc : chemin non lu (F2, M6). » Dans `element` : `"path" => self.path(n, &ctx),`. Dans `rect` : supprimer le bloc qui ajoute `Sort::Rounded` et écrire avant `let (color, width) = …` :

```rust
        // D11 : coins arrondis lus ; le rayon est celui du cœur, pas celui du fichier (H1-1).
        let kind = if n.attr("rx").and_then(length).unwrap_or(0.0) > 0.0
            || n.attr("ry").and_then(length).unwrap_or(0.0) > 0.0
        {
            ShapeKind::RoundRect
        } else {
            ShapeKind::Rect
        };
```

puis `kind,` dans le `Item::Shape` rendu.

- [ ] **Étape 8 : alignement.** Après `fn justify`, ajouter :

```rust
/// D10 : `center` → centre ; `right`, `end` → droite ; absent, vide, `left`, `start` → neutre ; toute autre valeur
/// (`justify`…) → neutre et non lue (`true`). Lecture tolérante : minuscules ASCII, blancs autour retirés.
fn align_of(v: Option<&str>) -> (Align, bool) {
    let Some(v) = v else {
        return (Align::Start, false);
    };
    match v.trim().to_ascii_lowercase().as_str() {
        "" | "left" | "start" => (Align::Start, false),
        "center" => (Align::Center, false),
        "right" | "end" => (Align::Right, false),
        _ => (Align::Start, true),
    }
}

/// D10 : un descendant (`tspan`…) qui déclare son propre `text-align`, différent de celui de la boîte : le cœur aligne
/// la boîte entière, ce choix n'est pas lu.
fn child_align_differs(n: &Node, boxed: Align) -> bool {
    n.nodes().any(|k| {
        Style::default()
            .inherit(k)
            .text_align
            .as_deref()
            .is_some_and(|a| align_of(Some(a)) != (boxed, false))
            || child_align_differs(k, boxed)
    })
}
```

Dans `text`, remplacer le bloc `if c.style.text_align … { self.notes.add(c.no, Sort::TextAlign); }` par :

```rust
        let (align, unread) = align_of(c.style.text_align.as_deref());
        if unread || child_align_differs(n, align) {
            self.notes.add(c.no, Sort::TextAlign);
        }
```

et `align,` dans le `Item::Text` rendu (à la place du `align: Align::Start` posé par T1). `foreign` (texte d'OpenBoard) garde `Align::Start`.

- [ ] **Étape 9 : vérifier.** « Ciblé lecteur », « Ciblé aller-retour », « Crate entière », « Lint ». Attendu : `test result: ok` partout, `ubz_pressure_stroke_and_tools_on_page_3` vert sans retouche, aucune ligne `FAILED`/`error`/`warning`.

- [ ] **Étape 10 : commit.**

```bash
cd "$WT" && git add crates/roomboard-formats/src/board/read.rs && git add crates/roomboard-formats/tests/board_roundtrip.rs && git commit --author="jejeasterix <jejeasterix@users.noreply.github.com>" -m "feat(formats): read path, filled polygons, text alignment, rounded corners and portrait frames (OG89 T3)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

<a id="tache-t4"></a>
### Tâche T4 — Pose côté page : polygone, coins, alignement, portrait

**Objectif.** `buildBoardDocument` pose les nouveaux objets par des commandes existantes : polygone rempli par `AddShape rect` → `ShapeToPolygon` → `SetLinePoints` (DA2), réduit à 514 sommets au plus par Ramer-Douglas-Peucker itératif (D7), toute la pose sous un `try/catch` qui compte un illisible (D6) ; `look.roundness = "round"` d'un `rect` arrondi (D11) ; `look.textAlign` d'un texte aligné (D10) ; `SetPageMode` pour la première page portrait et `AddPage { mode: "portrait" }` pour les suivantes (D12). L'export (`boardListOf`) ne change pas (D13).

**Worktree.** `WT=/home/adminjd/projets/roomboard-wt/og89-boardlist--T4` (si l'orchestrateur en donne un autre, c'est le sien), à partir de la branche intégrée qui contient T2. Worktree neuf : `cd "$WT" && pnpm install --frozen-lockfile` d'abord.

**Fichiers.**
- Modifier : `apps/web/src/app/board-io.ts` (imports l. 9-12, bras `polygon` provisoire de `place` posé par T2, bras `shape` l. 175-186 et `text` l. 203-216, `buildBoardDocument` l. 236-246 ; fonctions privées neuves `reducePolygon`, `distinctVertices`, `placePolygon`).
- Modifier : `apps/web/src/app/board-io.test.ts` (ajouts).

**Interfaces.**
- Consomme (T2, `apps/web/src/platform/board-list.ts`) : `{ kind: "polygon"; m; color; width; fill: string | null; points: readonly number[] }`, `round?: true` sur `shape`, `align?: "center" | "right"` sur `text`, `portrait?: true` sur `BoardListPage`.
- Produit : `buildBoardDocument(core, pages, media, deps)` (signature inchangée) ; privées : `const MAX_POLYGON_VERTICES = MAX_INNER_POINTS + 2;` (514), `function reducePolygon(points: readonly number[], max: number): number[]`, `function placePolygon(ctx: Ctx, o: Extract<BoardObject, { kind: "polygon" }>): string[]`.
- Réutilise : `apps/web/src/app/board-io.ts:154` (`place`) — bras `polygon` ; `:95` (`run`) et `:103` (`placed`) restent pour les autres bras. Écart assumé pour le polygone : un seul `try/catch` autour de sa réduction et de ses trois commandes (D6), car `run` compterait un illisible par étape et ne couvre pas une exception du calcul.
- Réutilise : `ShapeToPolygon` (`crates/roomboard-core/src/commands.rs:333`), `SetLinePoints` (`:319`), `AddShape` — commandes de `apps/web/src/core/api.ts:79-100`.
- Réutilise : `look.roundness` (`element.rs:433`, `apps/web/src/core/look.ts:14`) — `AddShape.look = { roundness: "round" }`.
- Réutilise : `look.textAlign` (`element.rs:448`, `apps/web/src/core/look.ts:21`) — `SetText.look = { textAlign }` (boîte neuve, `api.ts:117`).
- Réutilise : `SetPageMode`, `AddPage.mode` (`apps/web/src/core/api.ts:65-67`) — commandes existantes.
- Réutilise : aucun module pour la réduction — `reducePolygon(points: readonly number[], max: number): number[]` est neuve, privée de `board-io.ts` (`simplify` de `linear.rs:441` ne retire que les points confondus ou alignés sur un axe, il est privé et vit dans le module principal ; termes cherchés sans résultat : `douglas`, `simplif`, `decimat`, `ramer`).
- Réutilise : `MAX_INNER_POINTS` (`apps/web/src/core/shapes.ts:8`, 512).
- Rapport : la ligne `Réutilisation : appelé place, AddShape/ShapeToPolygon/SetLinePoints, look.roundness, look.textAlign, SetPageMode/AddPage.mode ; écart — run/placed non appelés pour le polygone (un try/catch unique, D6)`.

**Patron à ne pas reprendre (concepteur-critique).**
- Pas de Ramer-Douglas-Peucker **récursif** (1 000 000 de sommets possibles, `MAX_POINTS` : pile d'appels) : pile explicite. Référence du flux qui autorise ce nombre : `apps/web/src/platform/board-list.ts:22` (`MAX_POINTS`).
- Pas de pose du polygone par `run()` étape par étape (`apps/web/src/app/board-io.ts:93-100`) : une étape refusée laisserait un rectangle orphelin ou compterait deux illisibles ; et `buildBoardDocument` n'a qu'un `try/finally` (`apps/web/src/app/board-io.ts:233-254`) : une exception du calcul ferait échouer tout l'import.
- Pas de garde-fou « 3 sommets distincts » sur le million de points bruts par comparaison deux à deux : il porte sur les sommets réduits (514 au plus).

**Test et commande bornée.**
- Tests neufs : `cd "$WT" && pnpm --filter @roomboard/web exec vitest run src/app/board-io.test.ts -t "OG89" --reporter=verbose 2>&1 | grep -E '✓ .*OG89|Tests '` → six lignes `✓ … OG89 …` (dont `OG89 D7 : polygone de 200 000 sommets`), `Tests  6 passed`.
- Gardés verts : `cd "$WT" && pnpm --filter @roomboard/web exec vitest run src/app/board-io.test.ts -t "W1" --reporter=verbose 2>&1 | grep -E '✓ .*W1|Tests '`, `cd "$WT" && pnpm --filter @roomboard/web exec vitest run src/app/board-io.test.ts -t "C4a" --reporter=verbose 2>&1 | grep -E '✓ .*C4a|Tests '` et la parité T2 `cd "$WT" && pnpm --filter @roomboard/web exec vitest run src/platform/board-list.test.ts -t "OG89" --reporter=verbose 2>&1 | grep -E '✓ .*OG89|Tests '` → lignes `✓`, N ≥ 1. Motif de réussite : une ligne `✓` par test visé et `Tests  N passed`, N ≥ 1 ; une ligne `✗`/`FAIL ` ou N = 0 = échec.
- `cd "$WT" && pnpm --filter @roomboard/web exec tsc --noEmit -p tsconfig.json 2>&1 | tail -20` → aucune ligne `error TS`.
- Build Wasm : **non nécessaire** (le faux cœur porte `ShapeToPolygon`, `SetLinePoints`, `SetPageMode`, `AddPage.mode`, `look`).

**Preuve visuelle.** Sans objet (D15 : aucun élément d'interface ne change).

**Contraintes (recopiées).**
- Charge VM : suites complètes (`npx vitest run`, `pnpm -r test`) par `node ~/.claude/scripts/vm/suite-vm.cjs -- <commande>` ; test isolé ou `tsc` court sans enveloppe. `export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH`. Aucun `tauri build`.
- Preuves bornées : test ciblé par son nom, dont la sortie filtrée montre le nom (`vitest run <fichier> -t "<motif>" --reporter=verbose 2>&1 | grep -E '✓ .*<motif>|Tests '`) : « N tests exécutés, N ≥ 1 », nom présent. Motif d'échec : `FAIL `, `✗`, code non nul.
- Commits : auteur `jejeasterix <jejeasterix@users.noreply.github.com>`, messages en anglais terminés par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, fichiers ajoutés un par un.
- Essais existants verts sans réécriture de fond : aucun test existant de `board-io.test.ts` n'est modifié.
- Aucune commande de cœur neuve (D1, `board-io.ts:6`) ; cœur et module Wasm principal inchangés (1 418 253 o).
- Export inchangé (D13, H2-4) : `objectOf` et `boardListOf` ne sont pas touchés.
- Aucune dépendance nouvelle.

**Interdits.** Pas de `--force`, pas de `git add -A`/`.`/`commit -a`, aucun test désactivé ou sauté, aucun seuil bougé (514, tolérance 0,25), aucune dépendance GPL/LGPL/AGPL, rien dans `~/.cache/graphes/`, `~/SecondBrain`, `roomboard-prive`. Ne pas toucher à `objectOf`, `boardListOf`, ni au faux cœur.

**Terminé quand.** Tests `OG89 …` verts, anciens tests verts, `tsc` propre, commit fait ; rapport avec la ligne `Réutilisation : …`.

**Étapes.**

- [ ] **Étape 1 : tests rouges (`board-io.test.ts`).** Imports : `import type { CoreDocument, CoreFactory, ElementView, Matrix, TextSpan } from "../core/api";`. À la fin du fichier :

```ts
describe("board-io : OG89 (polygone, coins, alignement, portrait)", () => {
  type ShapeView = Extract<ElementView, { kind: "shape" }>;
  const r3 = (v: number): number => Math.round(v * 1000) / 1000;
  /** Sommets monde d'une ligne fermée : départ = translation (0, 0 local), points intérieurs, dernier = (w, h). */
  const worldVertices = (s: ShapeView): number[] => {
    const local = [0, 0, ...(s.shape.points ?? []), s.shape.w, s.shape.h];
    const out: number[] = [];
    for (let i = 0; i < local.length; i += 2) out.push(...applyMatrix(s.transform, local[i]!, local[i + 1]!));
    return out.map(r3);
  };
  const shapeOf = (doc: CoreDocument, k = 0): ShapeView => {
    const v = viewsOf(doc)[k]!;
    if (v.kind !== "shape") throw new Error(v.kind);
    return v;
  };

  it("OG89 D6 : polygone rempli posé par AddShape → ShapeToPolygon → SetLinePoints, points placés par m, épaisseur × √|dét|", async () => {
    const r = await buildBoardDocument(fakeCore, onePage([{ kind: "polygon", m: [2, 0, 0, 2, 10, 0], color: "#000000", width: 1, fill: "#ff0000", points: [0, 0, 100, 0, 50, 80] }]), new Map(), deps());
    expect(viewsOf(r.doc)).toHaveLength(1);
    const s = shapeOf(r.doc);
    expect([s.shape.shape, s.shape.polygon, s.shape.fill, s.style.width]).toEqual(["line", true, "#ff0000", 2]);
    expect(worldVertices(s)).toEqual([10, 0, 210, 0, 110, 160]);
    expect(r.warnings).toEqual([]);
    expect(r.doc.canUndo()).toBe(false);
  });

  it("OG89 D6 : polygone dégénéré, plat ou non fini : objet illisible, le reste posé", async () => {
    const poly = (points: number[], m: Matrix = ID): BoardObject => ({ kind: "polygon", m, color: "#000000", width: 1, fill: "#ff0000", points });
    const r = await buildBoardDocument(fakeCore, onePage([
      poly([0, 0, 10, 10, 0, 0]),
      poly([0, 0, 10, 0, 20, 0]),
      poly([0, 0, Number.NaN, 0, 5, 5]),
      poly([0, 0, 10, 0, 5, 5], [0, 0, 0, 0, 0, 0]),
      { kind: "shape", shape: "rect", m: ID, x0: 0, y0: 0, x1: 10, y1: 10, color: "#000000", width: 1, fill: null },
    ]), new Map(), deps());
    expect(viewsOf(r.doc).map((v) => (v.kind === "shape" ? v.shape.shape : v.kind))).toEqual(["rect"]);
    expect(r.warnings).toEqual(["page 1 : 4 objets illisibles ignorés"]);
  });

  it("OG89 D6 : une commande refusée au milieu de la pose retire l'objet et compte un illisible, sans faire échouer l'import", async () => {
    const core: CoreFactory = {
      ...fakeCore,
      blank: (mode) => {
        const d = fakeCore.blank(mode);
        const real = d.apply.bind(d);
        (d as { apply: CoreDocument["apply"] }).apply = (cmd) => {
          if (cmd.type === "ShapeToPolygon") throw new Error("refus");
          return real(cmd);
        };
        return d;
      },
    };
    const r = await buildBoardDocument(core, onePage([{ kind: "polygon", m: ID, color: "#000000", width: 1, fill: "#ff0000", points: [0, 0, 100, 0, 50, 80] }]), new Map(), deps());
    expect(viewsOf(r.doc)).toEqual([]);
    expect(r.warnings).toEqual(["page 1 : 1 objet illisible ignoré"]);
  });

  it("OG89 D7 : polygone de 200 000 sommets réduit à 514 au plus (Ramer-Douglas-Peucker itératif), posé, sans avis", async () => {
    let seed = 7;
    const noise = (): number => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    const ring = (n: number, radius: () => number): number[] => {
      const p: number[] = [];
      for (let k = 0; k < n; k++) {
        const a = (2 * Math.PI * k) / n;
        const r = radius();
        p.push(1000 + r * Math.cos(a), 1000 + r * Math.sin(a));
      }
      return p;
    };
    for (const points of [ring(200_000, () => 500), ring(200_000, () => 400 + 200 * noise())]) {
      const r = await buildBoardDocument(fakeCore, onePage([{ kind: "polygon", m: ID, color: "#000000", width: 1, fill: "#00ff00", points }]), new Map(), deps());
      const v = worldVertices(shapeOf(r.doc));
      expect(v.length / 2).toBeGreaterThanOrEqual(3);
      expect(v.length / 2).toBeLessThanOrEqual(514);
      expect(v.slice(0, 2)).toEqual([r3(points[0]!), r3(points[1]!)]);
      expect(r.warnings).toEqual([]);
    }
  }, 30_000);

  it("OG89 D11, D10 : rectangle arrondi → look.roundness « round » ; texte centré ou à droite → look.textAlign", async () => {
    const text = (y: number, t: string, align?: "center" | "right"): BoardObject => ({ kind: "text", m: ID, x: 0, y, boxWidth: 200, boxHeight: 40, size: 24, color: "#000000", spans: [{ text: t, attrs: {} }], ...(align ? { align } : {}) });
    const r = await buildBoardDocument(fakeCore, onePage([
      { kind: "shape", shape: "rect", round: true, m: ID, x0: 10, y0: 10, x1: 110, y1: 60, color: "#0000ff", width: 2, fill: null },
      text(100, "Titre", "center"),
      text(200, "Droite", "right"),
      text(300, "Neutre"),
    ]), new Map(), deps());
    expect(viewsOf(r.doc).map((e) => e.look?.roundness ?? e.look?.textAlign ?? null)).toEqual(["round", "center", "right", null]);
    expect(r.warnings).toEqual([]);
  });

  it("OG89 D12 : page portrait posée par SetPageMode (première page) et AddPage.mode (suivantes), paysage sinon", async () => {
    const PORTRAIT = (1920 * 16) / 9;
    const r = await buildBoardDocument(fakeCore, [
      { background: null, portrait: true, objects: [] },
      { background: null, objects: [] },
      { background: null, portrait: true, objects: [] },
    ], new Map(), deps());
    const h = r.doc.pageIds().map((id) => r.doc.page(id)!.height);
    expect(h[0]).toBeCloseTo(PORTRAIT, 3);
    expect(h[1]).toBe(1080);
    expect(h[2]).toBeCloseTo(PORTRAIT, 3);
    expect(r.doc.canUndo()).toBe(false);
  });
});
```

Si `worldVertices` ne reflète pas la représentation des lignes fermées du faux cœur (`withLine` dans `apps/web/src/core/fake-core.ts`), adapter **l'aide** à cette représentation, jamais les valeurs attendues.

- [ ] **Étape 2 : vérifier l'échec.** Commande vitest de `board-io.test.ts` : attendu `FAIL` sur les tests `OG89` (polygone compté illisible par le bras provisoire de T2, `look` absent, pages paysage).

- [ ] **Étape 3 : réduction et pose du polygone (`board-io.ts`).** Import : `import { applyMatrix, composeMatrix, flattenPath, isSegment, lineGeomOf, linePath, MAX_INNER_POINTS } from "../core/shapes";`. Après `placeImage`, ajouter :

```ts
/** D7 : sommets acceptés par `SetLinePoints` pour une ligne fermée (512 intérieurs + 2 bouts, `linear.rs:25`). */
const MAX_POLYGON_VERTICES = MAX_INNER_POINTS + 2;

/** D7 (H2-1) : au plus `max` sommets (x, y à plat), premier sommet gardé, sous-suite des sommets reçus.
 *  Ramer-Douglas-Peucker itératif (pile explicite, jamais de récursion : jusqu'à `MAX_POINTS` sommets), tolérance
 *  partant de 0,25 et doublée tant qu'il reste plus de `max` sommets ; au-delà de la diagonale de la boîte, repli sur
 *  un pas régulier. Ne lève jamais. */
function reducePolygon(points: readonly number[], max: number): number[] {
  const n = points.length >> 1;
  if (n <= max) return points.slice(0, 2 * n);
  const X = (i: number): number => points[2 * i]!;
  const Y = (i: number): number => points[2 * i + 1]!;
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (let i = 0; i < n; i++) {
    x0 = Math.min(x0, X(i));
    x1 = Math.max(x1, X(i));
    y0 = Math.min(y0, Y(i));
    y1 = Math.max(y1, Y(i));
  }
  const diagonal = Math.hypot(x1 - x0, y1 - y0);
  const keep = new Uint8Array(n);
  const stack: number[] = [];
  for (let tol = 0.25; tol <= diagonal; tol *= 2) {
    keep.fill(0);
    keep[0] = 1;
    keep[n - 1] = 1;
    let kept = 2;
    stack.length = 0;
    stack.push(0, n - 1);
    while (stack.length > 0 && kept <= max) {
      const b = stack.pop()!;
      const a = stack.pop()!;
      const dx = X(b) - X(a);
      const dy = Y(b) - Y(a);
      const len = Math.hypot(dx, dy);
      let far = -1;
      let dmax = tol;
      for (let i = a + 1; i < b; i++) {
        const d = len === 0 ? Math.hypot(X(i) - X(a), Y(i) - Y(a)) : Math.abs(dy * (X(i) - X(a)) - dx * (Y(i) - Y(a))) / len;
        if (d > dmax) {
          dmax = d;
          far = i;
        }
      }
      if (far >= 0) {
        keep[far] = 1;
        kept++;
        stack.push(a, far, far, b);
      }
    }
    if (kept <= max) {
      const out: number[] = [];
      for (let i = 0; i < n; i++) if (keep[i] === 1) out.push(X(i), Y(i));
      return out;
    }
  }
  const out: number[] = [];
  for (let k = 0; k < max; k++) {
    const i = Math.floor((k * n) / max);
    out.push(X(i), Y(i));
  }
  return out;
}

const distinctVertices = (p: readonly number[]): number => new Set(Array.from({ length: p.length >> 1 }, (_, i) => `${p[2 * i]},${p[2 * i + 1]}`)).size;

/** D6, DA2 : polygone = AddShape rect (boîte des points monde, style, fond) → ShapeToPolygon → SetLinePoints (points
 *  monde, sans liaison), sur le document jetable. Garde-fou de la page (le lecteur Rust ne les émet pas, D9) : moins de
 *  3 sommets distincts ou boîte plate → illisible. Toute la pose (réduction comprise) sous un seul try/catch : une
 *  étape refusée retire l'objet et compte un illisible (D8b), jamais un échec du fichier. */
function placePolygon(ctx: Ctx, o: Extract<BoardObject, { kind: "polygon" }>): string[] {
  let id: string | null = null;
  try {
    const p = o.points;
    if (!validMatrix(o.m) || p.length < 6 || p.length % 2 !== 0 || !p.every((v) => Number.isFinite(v)) || !positive(o.width)) throw new Error("polygone illisible");
    const raw: number[] = new Array<number>(p.length);
    for (let i = 0; i < p.length; i += 2) {
      const [x, y] = applyMatrix(o.m, p[i]!, p[i + 1]!);
      raw[i] = x;
      raw[i + 1] = y;
    }
    const world = reducePolygon(raw, MAX_POLYGON_VERTICES);
    if (distinctVertices(world) < 3) throw new Error("polygone dégénéré");
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (let i = 0; i < world.length; i += 2) {
      x0 = Math.min(x0, world[i]!);
      x1 = Math.max(x1, world[i]!);
      y0 = Math.min(y0, world[i + 1]!);
      y1 = Math.max(y1, world[i + 1]!);
    }
    if (!(x1 - x0 > 0 && y1 - y0 > 0)) throw new Error("polygone plat");
    const style = { color: o.color, width: o.width * Math.sqrt(Math.abs(det(o.m))) };
    id = ctx.draft.apply({ type: "AddShape", page: ctx.page, shape: "rect", x0, y0, x1, y1, style, fill: o.fill }).ids[0] ?? null;
    if (id === null) throw new Error("forme non posée");
    ctx.draft.apply({ type: "ShapeToPolygon", id });
    ctx.draft.apply({ type: "SetLinePoints", id, points: world, start: null, end: null });
    return [id];
  } catch {
    if (id !== null) {
      try {
        ctx.draft.apply({ type: "Delete", ids: [id] });
      } catch {
        // déjà absent
      }
    }
    ctx.notes.skipped++;
    return [];
  }
}
```

Dans `place`, le bras provisoire de T2 devient : `case "polygon": return placePolygon(ctx, o);`.

- [ ] **Étape 4 : coins, alignement, portrait.** Bras `shape` de `place`, le `return placed(…)` devient :

```ts
      const look = o.round === true && o.shape === "rect" ? { look: { roundness: "round" as const } } : {};
      return placed(ctx, { type: "AddShape", page: ctx.page, shape: o.shape, x0, y0, x1, y1, style, fill: o.fill, ...look }, s === null ? o.m : null);
```

Bras `text` : le `cmd` reçoit `...(o.align !== undefined ? { look: { textAlign: o.align } } : {})` après `spans`. Dans `buildBoardDocument`, la boucle des pages commence par :

```ts
      if (i > 0) {
        const prev: string = page;
        draft.apply({ type: "AddPage", after: prev, ...(p.portrait === true ? { mode: "portrait" as const } : {}) });
        const ids = draft.pageIds();
        page = ids[ids.indexOf(prev) + 1] ?? prev;
      } else if (p.portrait === true) {
        // D12 : la première page existe déjà (`blank`) ; les suivantes naissent portrait par `AddPage.mode`.
        draft.apply({ type: "SetPageMode", page, mode: "portrait" });
      }
```

En tête de fichier, compléter le commentaire de module : « OG89 : polygone (D6, DA2), coins (D11), alignement (D10), portrait (D12), par commandes existantes. »

- [ ] **Étape 5 : vérifier.** Les trois commandes de la section. Attendu : tous verts, le test des 200 000 sommets sous 30 s, aucune ligne `error TS`.

- [ ] **Étape 6 : commit.**

```bash
cd "$WT" && git add apps/web/src/app/board-io.ts && git add apps/web/src/app/board-io.test.ts && git commit --author="jejeasterix <jejeasterix@users.noreply.github.com>" -m "feat(web): place filled polygons, rounded rects, text alignment and portrait pages from BoardList (OG89 T4)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

<a id="tache-t5"></a>
### Tâche T5 — CLI (D15 du profil), fabrique `iwbChemins()`, essai, table des codes

**Objectif.** La CLI annonce ce que les tableaux portent désormais (notes de `FORMAT_LOTS` pour `.iwb`, `.ubz`, `.notebook`), ses tests le vérifient, et `cli-essai.mjs` joue S2 : un SVG en dialecte iwb (cadre 600 × 1000) à quatre chemins `C`/`Q` fermés et remplis, un chemin ouvert, un `rect rx` et un `textarea text-align="center"` devient une page portrait à quatre polygones remplis, un trait, un rectangle arrondi et un texte centré. La table des codes du flux reçoit 10, 11, 12, la forme 4 et W2. La CLI lit par `board-convert.ts` comme la page : aucune commande neuve (D16).

**Worktree.** `WT=/home/adminjd/projets/roomboard-wt/og89-boardlist--T5` (si l'orchestrateur en donne un autre, c'est le sien), à partir de la branche intégrée qui contient T1 à T4. Worktree neuf : `cd "$WT" && pnpm install --frozen-lockfile` d'abord.

**Fichiers.**
- Modifier : `apps/cli/src/formats.ts` (l. 63-65), `apps/cli/src/formats.test.ts` (ajout).
- Modifier : `scripts/essais/fabriques/tableaux.mjs` (ajout de `iwbChemins`), `scripts/essais/cli-essai.mjs` (import l. 20 ; cas `chemins.iwb` après la boucle des tableaux, l. 207).
- Modifier : `docs/plans/usage-c13-lot1-svg-iwb-ubz-PLAN.md` (table des codes l. 69-86, W2).

**Interfaces.**
- Consomme : lecteur T3 et pose T4 (via `node apps/cli/dist/roomboard.mjs convert`, `state`).
- Produit : `export const iwbChemins = (): string` (SVG brut, cadre 600 × 1000) dans `scripts/essais/fabriques/tableaux.mjs` ; notes de `.iwb`, `.ubz`, `.notebook`.
- Réutilise : `scripts/essais/fabriques/tableaux.mjs` (`iwbRaw3`, `IWB_HEAD`) — `iwbChemins(): string` construit sur `IWB_HEAD`, même forme que `iwbRaw3`.
- Réutilise : `apps/cli/src/formats.ts:63-65` (`branched`) — chaînes de notes ajoutées aux entrées existantes.
- Rapport : la ligne `Réutilisation : appelé IWB_HEAD (tableaux.mjs), branched (formats.ts)` ou `Réutilisation : écart — <pourquoi>`.

**Test et commande bornée.**
- Tests de la CLI (ciblé, sans Wasm) : `cd "$WT" && pnpm --filter @roomboard/cli exec vitest run src/formats.test.ts -t "OG89" --reporter=verbose 2>&1 | grep -E '✓ .*OG89|Tests '` → `✓ … OG89 (D16) : notes des tableaux…`, `Tests  1 passed` ; gardés verts : `cd "$WT" && pnpm --filter @roomboard/cli exec vitest run src/formats.test.ts -t "D68" --reporter=verbose 2>&1 | grep -E '✓ .*D68|Tests '` → `✓`. Motif de réussite : une ligne `✓` par test visé et `Tests  N passed`, N ≥ 1 ; une ligne `✗`/`FAIL ` ou N = 0 = échec.
- **Build Wasm nécessaire** (la CLI charge les deux modules ; `apps/web/src/wasm*` et `apps/cli/dist` absents d'un worktree neuf), sous verrou, une seule fois :

```bash
cd "$WT" && export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH && c=$(cut -d' ' -f2 /proc/loadavg) && awk -v c="$c" 'BEGIN{exit !(c<16)}' && flock ~/.cache/tmp/roomboard-build-1.lock sh -c '
  nice -n 19 cargo build -p roomboard-wasm --target wasm32-unknown-unknown --release -j 2 &&
  rm -rf apps/web/src/wasm && wasm-bindgen --target web --remove-name-section --out-dir apps/web/src/wasm target/wasm32-unknown-unknown/release/roomboard_wasm.wasm &&
  nice -n 19 cargo build -p roomboard-formats-wasm --target wasm32-unknown-unknown --release -j 2 &&
  rm -rf apps/web/src/wasm-formats && wasm-bindgen --target web --remove-name-section --out-dir apps/web/src/wasm-formats target/wasm32-unknown-unknown/release/roomboard_formats_wasm.wasm &&
  pnpm exec wasm-opt -Oz apps/web/src/wasm-formats/roomboard_formats_wasm_bg.wasm -o apps/web/src/wasm-formats/roomboard_formats_wasm_bg.wasm &&
  pnpm exec wasm-opt -Oz apps/web/src/wasm/roomboard_wasm_bg.wasm -o apps/web/src/wasm/roomboard_wasm_bg.wasm &&
  nice -n 19 cargo build -p roomboard-shell --bin roomboard-office -j 2 &&
  pnpm --filter @roomboard/cli build' 2>&1 | tail -20
```

  (commandes de `scripts/verifier.sh:37-61`, en `-j 2` ; charge ≥ 16 : attendre et relancer ; `-2.lock` si le premier est longuement pris). Relever `wc -c apps/web/src/wasm-formats/roomboard_formats_wasm_bg.wasm` pour le rapport.
- Essai de bout en bout : `cd "$WT" && nice -n 19 node scripts/essais/cli-essai.mjs 2>&1 | tail -30` → dernière ligne `CLI : OK`, lignes `ok — … chemins.iwb : 4 polygones remplis` et `ok — … chemins.iwb : page portrait (hauteur 3413,33)` présentes ; les tableaux fabriqués existants gardent leurs comptes d'objets (D17 : `lecon.iwb : 8 objets`, `openboard.ubz : 4 objets`, `lecon.notebook : 4 objets`). Office : si LibreOffice manque, `ROOMBOARD_SANS_SOFFICE=1` (ligne « Office sauté »), à dire dans le rapport.
- S2 à la main : `mkdir -p ~/.cache/tmp/og89-s2 && cd "$WT" && node -e 'import("./scripts/essais/fabriques/tableaux.mjs").then((m) => process.stdout.write(m.iwbChemins()))' > ~/.cache/tmp/og89-s2/chemins.iwb && node apps/cli/dist/roomboard.mjs convert ~/.cache/tmp/og89-s2/chemins.iwb ~/.cache/tmp/og89-s2/chemins.roomboard && node apps/cli/dist/roomboard.mjs state ~/.cache/tmp/og89-s2/chemins.roomboard | head -c 3000` → page `height` 3413,33, quatre `shape: line, polygon: true` avec `fill`, un `stroke`, un `rect` avec `look.roundness: "round"`, un texte avec `look.textAlign: "center"` ; avis de `convert` : « courbes approchées par des segments », sans « type non lu » ni « remplissage de polygone non lu ».
- Fumée : `cd "$WT" && node apps/cli/dist/roomboard.mjs --help >/dev/null && echo code $? && node apps/cli/dist/roomboard.mjs formats | grep -E '^\.(iwb|ubz|notebook)'`.

**Preuve visuelle.** Sans objet (D15).

**Contraintes (recopiées).**
- Charge VM : builds lourds sous `flock ~/.cache/tmp/roomboard-build-1.lock` ou `-2.lock`, seulement si la charge 5 min (`cut -d' ' -f2 /proc/loadavg`) < 16, en `nice -n 19`, `cargo … -j 2` ; suites complètes (`pnpm -r test`, `npx vitest run`) par `node ~/.claude/scripts/vm/suite-vm.cjs -- <commande>` ; test isolé sans enveloppe. `export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH`. Aucun `tauri build`.
- Preuves bornées : test ciblé par son nom, dont la sortie filtrée montre le nom (`vitest run <fichier> -t "<motif>" --reporter=verbose 2>&1 | grep -E '✓ .*<motif>|Tests '`) : « N tests exécutés, N ≥ 1 », nom présent. Motif d'échec : `FAIL `, `✗`, `CLI : ÉCHEC`, code non nul.
- CLI : règle D15 du profil (la CLI, sa ligne de `FORMAT_LOTS`, ses tests **et** `scripts/essais/cli-essai.mjs`). Écritures de la CLI seulement sur des fichiers temporaires (`cli-essai.mjs` écrit sous son dossier temporaire ; S2 sous `~/.cache/tmp/og89-s2/`), jamais dans le dépôt.
- Notes de formats : aucune ne cite « lot » (test D68 de `formats.test.ts`).
- Commits : auteur `jejeasterix <jejeasterix@users.noreply.github.com>`, messages en anglais terminés par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, fichiers ajoutés un par un.
- Taille : module principal inchangé (1 418 253 o) ; `formats` sous 3 145 728 o.
- Essais existants verts sans réécriture de fond : les cas existants de `cli-essai.mjs` et de `formats.test.ts` ne changent pas.
- Aucune dépendance nouvelle.

**Interdits.** Pas de `--force`, pas de `git add -A`/`.`/`commit -a` (en particulier ne pas ajouter `apps/web/src/wasm*`, `apps/cli/dist`, `target/`), aucun test désactivé ou sauté, aucun seuil bougé, aucune dépendance GPL/LGPL/AGPL, rien dans `~/.cache/graphes/`, `~/SecondBrain`, `roomboard-prive`. Aucune commande CLI neuve.

**Terminé quand.** `formats.test.ts` vert avec le test `OG89`, `cli-essai.mjs` → `CLI : OK` avec le cas `chemins.iwb`, S2 relevé (sortie dans le rapport, trois lignes), table des codes à jour, commit fait ; rapport avec la ligne `Réutilisation : …` et la taille du module `formats`.

**Étapes.**

- [ ] **Étape 1 : test rouge des notes (`formats.test.ts`).** Dans `describe("FORMAT_LOTS (D9)", …)`, ajouter :

```ts
  it("OG89 (D16) : notes des tableaux : polygone rempli, coins, alignement, portrait", () => {
    const notes = (ext: string): string => formatRows().find((r) => r.ext === ext)?.notes.join(" ") ?? "";
    expect(notes(".iwb")).toContain("polygone rempli");
    expect(notes(".iwb")).toContain("texte centré ou à droite");
    expect(notes(".iwb")).toContain("toutes les pages");
    expect(notes(".ubz")).toContain("polygone rempli");
    expect(notes(".ubz")).toContain("page par page");
    expect(notes(".notebook")).toContain("jamais portrait");
    expect(notes(".notebook")).toContain("lecture seule");
  });
```

Lancer le test de la CLI : attendu `FAIL` sur `OG89`.

- [ ] **Étape 2 : notes (`formats.ts`).** Après `const PDF_EXPORT = …`, ajouter :

```ts
/** OG89 (D16) : objets que le flux BoardList porte à l'import (export inchangé, H2-4). */
const BOARD_SHAPES = "polygone rempli, rectangle aux coins arrondis (rayon du cœur), `<path>` aux courbes aplaties";
```

Les trois lignes deviennent :

```ts
  [".iwb", branched(2, 2, "iwb", { read: true, write: true }, IMAGES_BY_HEADER, `${BOARD_SHAPES}, texte centré ou à droite`, "page portrait si le cadre a une hauteur ≥ 1,25 × la largeur : toutes les pages (un seul cadre)", "copie : ni polygone rempli, ni coins, ni alignement, ni portrait écrits")],
  [".ubz", branched(2, 2, "ubz", { read: true, write: true }, IMAGES_BY_HEADER, BOARD_SHAPES, "page portrait si son cadre a une hauteur ≥ 1,25 × la largeur, page par page", "copie : ni polygone rempli, ni coins, ni portrait écrits")],
  [".notebook", branched(2, null, "notebook", { read: true, write: false }, "lecture seule", IMAGES_BY_HEADER, "chemin fermé rempli en polygone rempli, `justification` centre ou droite lue", "jamais portrait (page prolongée vers le bas)")],
```

Relancer le test : vert.

- [ ] **Étape 3 : fabrique (`tableaux.mjs`).** Après `iwbRaw3`, ajouter :

```js
/** OG89 (S2) : .iwb SVG brut, cadre 600 × 1000 (portrait) : quatre chemins C/Q fermés et remplis, un chemin ouvert, un
 *  rectangle à rx, un texte centré : 7 objets, 5 courbes approchées. */
export const iwbChemins = () =>
  `${IWB_HEAD}<svg:svg viewbox="0 0 600 1000"><svg:pageset><svg:page id="p1">` +
  '<svg:path d="M50 50 C100 0 150 100 200 50 L200 150 L50 150 Z" fill="#ff0000"/>' +
  '<svg:path d="M250 50 Q300 0 350 50 L300 150 Z" fill="#00aa00" stroke="#000000" stroke-width="2"/>' +
  '<svg:path d="M400 50 C450 20 500 80 550 50 Q560 120 480 150 Z" fill="#0000ff"/>' +
  '<svg:path d="M50 200 Q125 170 200 200 L125 300 Z" fill="#ffaa00"/>' +
  '<svg:path d="M250 200 C300 250 350 150 400 200" fill="none" stroke="#333333" stroke-width="3"/>' +
  '<svg:rect x="50" y="350" width="200" height="100" rx="12" fill="#cccccc" stroke="#000000"/>' +
  '<svg:textarea x="50" y="500" width="400" height="60" font-size="24" fill="#000000" text-align="center">Titre centré</svg:textarea>' +
  "</svg:page></svg:pageset></svg:svg></iwb>";
```

- [ ] **Étape 4 : cas de l'essai (`cli-essai.mjs`).** Import : `import { flipPages, iwbChemins, iwbRaw3, iwbZip, notebookZip, olfZip, ubzZip } from "./fabriques/tableaux.mjs";`. Après la ligne `verifie(".olf : fond #ffeecc", …);` :

```js
  // OG89 (S2, D16) : SVG à <path> en dialecte iwb → polygones remplis, trait, coins, alignement, page portrait.
  const chemins = join(dir, "chemins.iwb");
  writeFileSync(chemins, iwbChemins(), "utf8");
  const cheminsOut = join(dir, "chemins.roomboard");
  const cc = cli(["convert", chemins, cheminsOut]);
  verifie("convert chemins.iwb : 1 page", cc.code === 0 && cc.lignes[0].pages === 1, cc.brut);
  const avisC = (cc.lignes[0].notices ?? []).join(" ");
  verifie("chemins.iwb : avis « courbes approchées », ni « type non lu » ni « remplissage de polygone »", avisC.includes("courbes approchées") && !avisC.includes("type non lu") && !avisC.includes("remplissage de polygone"), avisC);
  const pc = etat(cheminsOut).pages[0];
  const elc = pc.elements;
  verifie("chemins.iwb : page portrait (hauteur 3413,33)", Math.abs(pc.page.height - (1920 * 16) / 9) < 0.01, String(pc.page.height));
  verifie("chemins.iwb : 7 objets", elc.length === 7, JSON.stringify(elc.map((x) => x.kind)));
  verifie("chemins.iwb : 4 polygones remplis", elc.filter((x) => x.kind === "shape" && x.shape.shape === "line" && x.shape.polygon === true && x.shape.fill !== null).length === 4, JSON.stringify(elc.map((x) => x.shape ?? x.kind)));
  verifie("chemins.iwb : 1 trait ouvert", elc.filter((x) => x.kind === "stroke").length === 1);
  verifie("chemins.iwb : rectangle aux coins arrondis", elc.some((x) => x.kind === "shape" && x.shape.shape === "rect" && x.look?.roundness === "round"));
  verifie("chemins.iwb : texte centré", elc.some((x) => x.kind === "text" && x.look?.textAlign === "center"));
```

En tête du fichier, après la ligne `// cli-partage …`, ajouter : `// OG89 (cadrage og89-boardlist, S2, D16) : chemins.iwb fabriqué (iwbChemins) → polygones remplis, coins, alignement, page portrait.`

- [ ] **Étape 5 : table des codes (`docs/plans/usage-c13-lot1-svg-iwb-ubz-PLAN.md`).** Dans la table « Table des codes du flux BoardList », la ligne du code 3 devient `| 3 | forme | kind (0 rect, 1 ellipse, 2 line, 3 arrow, 4 rectangle arrondi — OG89), m×6, x0, y0, x1, y1, r, g, b (contour), épaisseur, aRemplissage (0/1), fr, fg, fb (0, 0, 0 sans remplissage) |` ; après la ligne du code 8, ajouter :

```text
| 9 | réservé à la grille de page (OG70) | — |
| 10 | format de la page courante (OG89) : seulement juste après `1`, une fois par page ; écrit avant `2` et `9` | v = 1 (portrait) ; absent = paysage ; 0 et toute autre valeur refusés |
| 11 | polygone (OG89) | m×6, r, g, b (contour), épaisseur, aRemplissage (0/1), fr, fg, fb (0, 0, 0 sans remplissage), n (3 à 1 000 000), puis n paires x, y (premier sommet non répété) ; ni sommets distincts ni aire contrôlés (garde-fou de la page) |
| 12 | suffixe d'alignement d'un texte (OG89), jamais en tête : juste après les segments d'un `5`, une fois | a = 1 (centre) ou 2 (droite) ; absent = neutre ; 0 refusé |
```

Après le bloc du flux témoin W1, ajouter le paragraphe « Flux témoin **W2** (OG89, identique dans `board.rs` et `board-list.test.ts`) » suivi d'un bloc `text` reprenant `W2_OPS` et `texts = ["Titre", "Droite"]`, puis la liste des flux acceptés et fautifs de `docs/plans/og89-boardlist-cadrage.md` § 5, DA1.

- [ ] **Étape 6 : build et essais.** Build Wasm de la section, puis l'essai de bout en bout, S2 à la main et la fumée. Attendu : `CLI : OK`, les lignes `chemins.iwb` en `ok`, S2 conforme.

- [ ] **Étape 7 : commit.**

```bash
cd "$WT" && git add apps/cli/src/formats.ts && git add apps/cli/src/formats.test.ts && git add scripts/essais/fabriques/tableaux.mjs && git add scripts/essais/cli-essai.mjs && git add docs/plans/usage-c13-lot1-svg-iwb-ubz-PLAN.md && git commit --author="jejeasterix <jejeasterix@users.noreply.github.com>" -m "feat(cli): board format notes, chemins.iwb end-to-end case and BoardList code table for OG89 (T5)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

<a id="tache-t6"></a>
### Tâche T6 — Preuves : prototype OG58 sans `assemble.mjs`, corpus avant/après, suite complète et tailles

**Objectif.** Prouver S3, S4 et S5 et les consigner dans `docs/essais/og89-boardlist.md` : (S3) une copie de `pdf2rb.mjs` qui écrit `<svg:polygon fill>` et `text-align` donne, par `roomboard convert`, le même état que `--complement` + `assemble.mjs` ; (S4) les 55 `.iwb` et les pages des 6 `.notebook` du corpus donnent le même flux qu'`origin/main` hors des objets visés, chaque écart expliqué, et deux copies RoomBoard débordantes s'ouvrent paysage puis portrait ; (S5) `verifier.sh --e2e` → `OK`, module principal à 1 418 253 o exactement, `formats` sous 3 145 728 o.

**Worktree.** `WT=/home/adminjd/projets/roomboard-wt/og89-boardlist--T6` (si l'orchestrateur en donne un autre, c'est le sien), à partir de la branche intégrée qui contient T1 à T5. Si `apps/cli/dist/roomboard.mjs` y manque, rejouer d'abord le « Build Wasm » de la tâche T5 (recopié à l'étape 1). Toutes les copies hors dépôt vont sous `~/.cache/tmp/og89-*` ; rien du corpus ni du prototype n'entre dans le dépôt (dépôt public) : le document ne porte que des noms, des nombres, des empreintes et des avis.

**Fichiers.**
- Créer : `docs/essais/og89-boardlist.md`.
- Hors dépôt (jamais ajoutés) : `~/.cache/tmp/og89-proto-T6/`, `~/.cache/tmp/og89-s4/`, `~/.cache/tmp/og89-s5/`.

**Interfaces.**
- Consomme : la CLI construite (`node apps/cli/dist/roomboard.mjs convert|state|run|export`), `read_svg` (T3, `roomboard_formats::board::{read_svg, Dialect}`), `scripts/verifier.sh --e2e`.
- Produit : `docs/essais/og89-boardlist.md` (méthode, tableaux S3, S4, S5, écarts expliqués).
- Réutilise : aucun module du dépôt n'est étendu (tâche de preuve) ; la méthode du banc S4 reprend celle de `docs/essais/c13-fidelite-iwb.md:3-9` (exemple Cargo hors dépôt, `unzip -Cp`).
- Rapport : la ligne `Réutilisation : écart — tâche de preuve, aucun module à appeler`.

**Corpus et entrées absentes.** Relevé le 2026-11-28 sur la VM : `~/telechargements-roomboard/iwb/` porte 55 `.iwb` (`find … -name '*.iwb' | wc -l`), `~/telechargements-roomboard/notebook/` 6 `.notebook`. Les PDF du prototype OG58 (`~/.cache/tmp/og58-corpus/fabriques/diapos.pdf`, `riche.pdf`) et le clone `~/.cache/tmp/og58-roomboard` sont **absents** de la VM : S3 joue sur deux PDF fabriqués (étape 2), et le document le dit. Si au moment de l'exécution un dossier du corpus manque, la section S4 correspondante écrit « non joué : corpus absent de la VM » au lieu d'un tableau, et le rapport le dit.

**Test et commande bornée.** Les commandes sont dans les étapes ; chacune affiche un motif : `"same":true` (S3), `0 écart non expliqué` (S4), lignes `durée … avant … après …` (S4, effet de bord « trois commandes par polygone »), `verifier.sh` → `OK` et `module Wasm : 1418253 octets` (S5). Échec : `"same":false`, ligne `ERREUR` du banc, `FAILED`, `error[`, `FAIL `, code non nul.
- **Build Wasm nécessaire** seulement si la CLI manque (étape 1) ; S5 reconstruit tout par `verifier.sh`.

**Preuve visuelle.** Sans objet (D15 : aucun élément d'interface ne change).

**Contraintes (recopiées).**
- Charge VM : builds lourds et `verifier.sh` sous `flock ~/.cache/tmp/roomboard-build-1.lock` ou `-2.lock`, seulement si la charge 5 min (`cut -d' ' -f2 /proc/loadavg`) < 16, en `nice -n 19`, `cargo … -j 2` (`CARGO_BUILD_JOBS=2` pour `verifier.sh`) ; suites complètes par `node ~/.claude/scripts/vm/suite-vm.cjs -- <commande>`. `export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH`. Aucun `tauri build`.
- Preuves bornées : chaque commande montre son motif ; sorties longues dans un fichier sous `~/.cache/tmp/og89-*`, puis `tail`.
- Commits : auteur `jejeasterix <jejeasterix@users.noreply.github.com>`, messages en anglais terminés par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, fichiers ajoutés un par un.
- Taille : le module Wasm principal ne doit pas bouger (1 418 253 o) ; module `formats` sous 3 145 728 o.
- Essais existants verts : `apps/web/src/engine/zone-s6-banc.test.ts` vert, empreinte `07661146…` inchangée (joué par `verifier.sh`).
- Dépôt public : copies hors dépôt sous `~/.cache/tmp/og89-*`, jamais dans le dépôt ; aucun fichier de Jérôme écrit.
- CLI : écritures seulement sur des fichiers temporaires.

**Interdits.** Pas de `--force`, pas de `git add -A`/`.`/`commit -a`, aucun test désactivé ou sauté, aucun seuil bougé, aucune dépendance GPL/LGPL/AGPL, rien dans `~/.cache/graphes/`, `~/SecondBrain`, `roomboard-prive`. Aucun code du dépôt modifié : un écart constaté est consigné et rapporté, jamais « corrigé » dans cette tâche. Aucun `git worktree add` : `origin/main` est lu par `git archive`.

**Terminé quand.** Deux lignes `"same":true` (S3, `diapos` et `riche`), `0 écart non expliqué` (S4), les durées de `convert` avant/après relevées, `verifier.sh --e2e` → `OK` avec `module Wasm : 1418253 octets` et `module formats` < 3 145 728, `docs/essais/og89-boardlist.md` écrit et commité. **Sinon la tâche est bloquée** : ne pas commiter de conclusion favorable ; consigner les mesures dans `~/.cache/tmp/og89-T6-bloque.md` (hors dépôt) et rendre à l'orchestrateur un rapport « bloquée » avec le `"same":false` (son `avant`/`apres`) ou la liste des écarts non expliqués, sans toucher au code.

**Étapes.**

- [ ] **Étape 1 : CLI disponible.** `cd "$WT" && test -f apps/cli/dist/roomboard.mjs && echo présente`. Sinon, rejouer sous verrou le build de T5 :

```bash
cd "$WT" && pnpm install --frozen-lockfile && export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH && c=$(cut -d' ' -f2 /proc/loadavg) && awk -v c="$c" 'BEGIN{exit !(c<16)}' && flock ~/.cache/tmp/roomboard-build-1.lock sh -c '
  nice -n 19 cargo build -p roomboard-wasm --target wasm32-unknown-unknown --release -j 2 &&
  rm -rf apps/web/src/wasm && wasm-bindgen --target web --remove-name-section --out-dir apps/web/src/wasm target/wasm32-unknown-unknown/release/roomboard_wasm.wasm &&
  nice -n 19 cargo build -p roomboard-formats-wasm --target wasm32-unknown-unknown --release -j 2 &&
  rm -rf apps/web/src/wasm-formats && wasm-bindgen --target web --remove-name-section --out-dir apps/web/src/wasm-formats target/wasm32-unknown-unknown/release/roomboard_formats_wasm.wasm &&
  pnpm exec wasm-opt -Oz apps/web/src/wasm-formats/roomboard_formats_wasm_bg.wasm -o apps/web/src/wasm-formats/roomboard_formats_wasm_bg.wasm &&
  pnpm exec wasm-opt -Oz apps/web/src/wasm/roomboard_wasm_bg.wasm -o apps/web/src/wasm/roomboard_wasm_bg.wasm &&
  nice -n 19 cargo build -p roomboard-shell --bin roomboard-office -j 2 &&
  pnpm --filter @roomboard/cli build' 2>&1 | tail -20
```

- [ ] **Étape 2 : S3, prototype sans `assemble.mjs`.** Copier et repointer le prototype :

```bash
P=~/.cache/tmp/og89-proto-T6 && rm -rf "$P" && cp -r ~/.cache/tmp/og89-proto "$P" && mkdir -p "$P/out" "$P/pdf" && sed -i "s#/home/adminjd/.cache/tmp/og58-roomboard#$WT#g" "$P/pdf2rb.mjs" "$P/assemble.mjs" "$P/pdfjs-extraire.mjs" && grep -c "$WT" "$P/pdf2rb.mjs" "$P/assemble.mjs" "$P/pdfjs-extraire.mjs"
```

Écrire `$P/fabriquer-pdf.mjs` (PDF fabriqués par `pdf-lib`, déjà dépendance d'`apps/web`, MIT) :

```js
// OG89 (S3) : deux PDF fabriqués, les PDF d'OG58 étant absents de la VM. Usage : node fabriquer-pdf.mjs <WT> <dossier>
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
const [WT, out] = process.argv.slice(2);
const { PDFDocument, StandardFonts, rgb } = createRequire(`${WT}/apps/web/package.json`)("pdf-lib");
async function make(size, draw) {
  const d = await PDFDocument.create();
  const f = await d.embedFont(StandardFonts.Helvetica);
  draw(d.addPage(size), f);
  return d.save();
}
const centered = (p, f, lines, y, size) => lines.forEach((t, k) => p.drawText(t, { x: (p.getWidth() - f.widthOfTextAtSize(t, size)) / 2, y: y - k * size * 1.3, size, font: f }));
const right = (p, f, lines, y, size, margin) => lines.forEach((t, k) => p.drawText(t, { x: p.getWidth() - margin - f.widthOfTextAtSize(t, size), y: y - k * size * 1.3, size, font: f }));
writeFileSync(`${out}/diapos.pdf`, await make([960, 540], (p, f) => {
  centered(p, f, ["Titre de la diapositive", "sous-titre plus court"], 470, 32);
  p.drawSvgPath("M 0 0 L 200 0 L 100 -150 Z", { x: 100, y: 350, color: rgb(1, 0, 0) });
  p.drawSvgPath("M 0 0 C 50 -80 150 -80 200 0 L 100 60 Z", { x: 500, y: 250, color: rgb(0, 0.5, 1), borderColor: rgb(0, 0, 0), borderWidth: 2 });
  right(p, f, ["Texte aligné", "à droite, deux lignes"], 120, 20, 60);
}));
writeFileSync(`${out}/riche.pdf`, await make([595.28, 841.89], (p, f) => {
  centered(p, f, ["Page A4 portrait", "titre centré sur deux lignes"], 780, 24);
  p.drawSvgPath("M 0 0 Q 100 -120 200 0 L 150 80 L 50 80 Z", { x: 150, y: 500, color: rgb(0, 0.6, 0) });
  p.drawRectangle({ x: 60, y: 200, width: 200, height: 100, color: rgb(0.9, 0.9, 0.2) });
}));
```

puis `node "$P/fabriquer-pdf.mjs" "$WT" "$P/pdf" && ls -l "$P/pdf"`.

Modifier `$P/pdf2rb.mjs` (copie hors dépôt) avec l'outil d'édition, trois remplacements exacts :
1. Après `const COMPLEMENT = args.includes("--complement");`, ajouter `const OBJETS = args.includes("--objets"); // OG89 : polygone rempli et alignement portés par le flux`.
2. Juste avant la ligne `        if (COMPLEMENT && fill && sub.pts.length >= 3) { // un chemin rempli est fermé en PDF, même sans h {`, insérer :

```js
        if (OBJETS && fill && sub.pts.length >= 3) {
          const pts = sub.pts.map((v) => `${n(v[0] * s)},${n(v[1] * s)}`).join(" ");
          els.push(`<svg:polygon points="${pts}" fill="${fill}" stroke="${stroke ?? fill}" stroke-width="${n(Math.max(width, 0.5) * s)}"/>`); count.chemin++;
          continue;
        }
```

3. Juste après le bloc `if (COMPLEMENT && (g.align === "center" || g.align === "right")) { … }` (fin à la ligne `    }` qui suit `extra.push({ op: "align", … });`), insérer :

```js
    let alignAttr = "";
    if (OBJETS && (g.align === "center" || g.align === "right")) {
      bx = g.align === "center" ? x + w / 2 - bw / 2 : x + w - bw;
      alignAttr = ` text-align="${g.align}"`;
    }
```

et dans la ligne `els.push(\`<svg:textarea …`, remplacer `fill="${all[0].look.color}" xml:space="preserve">` par `fill="${all[0].look.color}"${alignAttr} xml:space="preserve">`.

Écrire `$P/comparer.mjs` :

```js
// OG89 (S3) : même état (sortes, ligne fermée, fond, textAlign, hauteur de page, ordre d'empilement) pour deux .roomboard.
import { execFileSync } from "node:child_process";
const [cli, a, b] = process.argv.slice(2);
const st = (f) => JSON.parse(execFileSync("node", [cli, "state", f], { encoding: "utf8", maxBuffer: 1 << 28 }));
const sig = (s) => s.pages.map((p) => ({
  height: Math.round(p.page.height * 100) / 100,
  elements: p.elements.map((e) => ({ kind: e.kind, shape: e.kind === "shape" ? e.shape.shape : null, polygon: e.kind === "shape" && e.shape.polygon === true, fill: e.kind === "shape" ? e.shape.fill : null, textAlign: e.look?.textAlign ?? null })),
}));
const [x, y] = [sig(st(a)), sig(st(b))];
const same = JSON.stringify(x) === JSON.stringify(y);
console.log(JSON.stringify(same ? { a, b, same } : { a, b, same, avant: x, apres: y }));
process.exit(same ? 0 : 1);
```

Jouer, pour `diapos` puis `riche` :

```bash
cd "$P" && CLI="$WT/apps/cli/dist/roomboard.mjs" && for f in diapos riche; do
  nice -n 19 node pdf2rb.mjs pdf/$f.pdf out/$f-c.iwb --complement >/dev/null && nice -n 19 node assemble.mjs out/$f-c.iwb out/$f-c.roomboard &&
  nice -n 19 node pdf2rb.mjs pdf/$f.pdf out/$f.iwb --objets >/dev/null && node "$CLI" convert out/$f.iwb out/$f.roomboard >/dev/null &&
  node comparer.mjs "$CLI" out/$f-c.roomboard out/$f.roomboard; echo "code $?"
done 2>&1 | tail -20
```

Attendu : deux lignes `"same":true`, `code 0` ; la page de `riche` relue portrait (hauteur 3413,33) dans les deux voies. Relever aussi `node "$CLI" state out/riche.roomboard | head -c 400` et la ligne `assemble.mjs` (`commandes`, `refusees`). Un `"same":false` **bloque la tâche** (voir « Terminé quand ») : consigner son `avant`/`apres` (exemple possible : un sous-chemin d'axes que `--complement` pose en polygone et que le lecteur lit en `rect`, D9) et le remonter à l'orchestrateur, sans corriger.

- [ ] **Étape 3 : S4, banc hors dépôt sur `origin/main` et sur la tête.** Sources et extraction :

```bash
S4=~/.cache/tmp/og89-s4 && rm -rf "$S4" && mkdir -p "$S4/main" "$S4/xml/iwb" "$S4/xml/notebook" &&
git -C "$WT" fetch origin main && git -C "$WT" archive origin/main Cargo.toml Cargo.lock crates | tar -x -C "$S4/main" && git -C "$WT" rev-parse origin/main HEAD &&
find ~/telechargements-roomboard/iwb -name '*.iwb' -print0 | while IFS= read -r -d '' f; do
  d="$S4/xml/iwb/$(basename "$(dirname "$f")")__$(basename "$f" .iwb).xml"
  if unzip -Z1 "$f" >/dev/null 2>&1; then unzip -Cp "$f" content.xml > "$d"; else cp "$f" "$d"; fi
done &&
for f in ~/telechargements-roomboard/notebook/*.notebook; do
  b=$(basename "$f" .notebook)
  for p in $(unzip -Z1 "$f" | grep -E '^page[0-9]+\.svg$'); do unzip -Cp "$f" "$p" > "$S4/xml/notebook/${b}__${p%.svg}.xml"; done
done && ls "$S4/xml/iwb" | wc -l && ls "$S4/xml/notebook" | wc -l
```

Attendu : 55 fichiers `iwb`, le nombre de pages des 6 `.notebook` (31 d'après le cadrage). Banc, deux dossiers `banc-main` et `banc-tete`, même `src/main.rs` :

```rust
// OG89 (S4) : empreinte SHA-256 du flux (ops, texts, avis) de chaque fichier XML. Usage : og89-banc <dialecte> <xml>…
use std::io::Write;

use roomboard_formats::board::{read_svg, Dialect};
use sha2::{Digest, Sha256};

fn main() {
    let mut args = std::env::args().skip(1);
    let dialect = Dialect::parse(&args.next().expect("dialecte")).expect("dialecte connu");
    let stdout = std::io::stdout();
    let mut out = stdout.lock();
    for path in args {
        let xml = std::fs::read(&path).expect("lecture");
        match read_svg(&xml, dialect, 1) {
            Ok(l) => {
                let mut h = Sha256::new();
                for v in &l.ops {
                    h.update(v.to_bits().to_le_bytes());
                }
                for t in &l.texts {
                    h.update(t.as_bytes());
                    h.update([0]);
                }
                for w in &l.warnings {
                    h.update(w.as_bytes());
                    h.update([b'\n']);
                }
                let hex: String = h.finalize().iter().map(|b| format!("{b:02x}")).collect();
                writeln!(out, "{path}\t{hex}\t{}\t{}", l.ops.len(), l.warnings.join(" | ")).unwrap();
            }
            Err(e) => writeln!(out, "{path}\tERREUR\t0\t{e}").unwrap(),
        }
    }
}
```

et `Cargo.toml` (`SRC` = `$S4/main` pour `banc-main`, `$WT` pour `banc-tete`) :

```toml
[package]
name = "og89-banc"
version = "0.0.0"
edition = "2021"

[workspace]

[dependencies]
roomboard-formats = { path = "SRC/crates/roomboard-formats" }
sha2 = "0.10"
```

Pour chaque banc : `cp "$WT/Cargo.lock" <banc>/` puis, sous verrou :

```bash
export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH && for v in main tete; do
  c=$(cut -d' ' -f2 /proc/loadavg); awk -v c="$c" 'BEGIN{exit !(c<16)}' || { echo "charge $c ≥ 16 : attendre"; break; }
  flock ~/.cache/tmp/roomboard-build-1.lock nice -n 19 env CARGO_TARGET_DIR="$S4/target" cargo build --release -j 2 --manifest-path "$S4/banc-$v/Cargo.toml" 2>&1 | tail -3 &&
  "$S4/target/release/og89-banc" iwb "$S4"/xml/iwb/*.xml > "$S4/$v-iwb.tsv" &&
  "$S4/target/release/og89-banc" notebook "$S4"/xml/notebook/*.xml > "$S4/$v-notebook.tsv"
done; grep -c ERREUR "$S4"/*.tsv
```

Écarts : `for d in iwb notebook; do diff <(cut -f1,2 "$S4/main-$d.tsv") <(cut -f1,2 "$S4/tete-$d.tsv") | grep '^>' | cut -f1 | sed 's/^> //'; done > "$S4/ecarts.txt"; wc -l < "$S4/ecarts.txt"`. Pour chaque fichier de `ecarts.txt`, expliquer par ses traits : `grep -cE '<(svg:)?polygon' `, `grep -cE ' rx="[1-9]| ry="[1-9]'`, `grep -cE 'text-align="(center|right|end)'`, `grep -cE 'justification="(center|right)'`, `grep -cE '<(svg:)?path'`, et comparer les colonnes 4 (avis) des deux `.tsv` (avis retirés : « remplissage de polygone », « coins arrondis », « type non lu » ; dont les 94 de la page 5 de `Maths_Introducing_Probability`). Un écart est **expliqué** si le fichier porte au moins un de ces traits et si ses avis ne diffèrent que par ces sortes ; sinon il est « non expliqué », et un seul écart non expliqué **bloque la tâche** (voir « Terminé quand »). Afficher le compte : `echo "<k> écart non expliqué"` (attendu `0 écart non expliqué`). Contrôle D12 : la ligne de `History_Ancient_Egypt_mystery_objects__page3` (800 × 1 105) reste sans `10, 1` : `grep -c 'History_Ancient_Egypt' "$S4/ecarts.txt"` et, pour la page, vérifier par le banc de la tête que l'empreinte ne diffère que si la page porte un des traits ci-dessus.

- [ ] **Étape 4 : S4, deux copies RoomBoard débordantes.**

```bash
D=~/.cache/tmp/og89-s4/copies && mkdir -p "$D" && CLI="$WT/apps/cli/dist/roomboard.mjs" && for y in 2000 3000; do
  printf '%s\n' "{\"type\":\"AddShape\",\"page\":\"\$page:0\",\"shape\":\"rect\",\"x0\":100,\"y0\":$y,\"x1\":300,\"y1\":$((y+100)),\"style\":{\"color\":\"#000000\",\"width\":2},\"fill\":null}" '{"type":"AddPage","after":null}' | node "$CLI" run --new --out "$D/y$y.roomboard" --ops - >/dev/null &&
  node "$CLI" export "$D/y$y.roomboard" "$D/y$y.iwb" >/dev/null && node "$CLI" convert "$D/y$y.iwb" "$D/y$y-relu.roomboard" >/dev/null &&
  node -e 'const s=JSON.parse(require("child_process").execFileSync("node",[process.argv[1],"state",process.argv[2]],{encoding:"utf8"}));console.log(process.argv[3], s.pages.map((p)=>p.page.height))' "$CLI" "$D/y$y-relu.roomboard" "y=$y"
done
```

Attendu : `y=2000 [ 1080, 1080 ]` (cadre 1 920 × 2 100, rapport 1,09 : paysage) et `y=3000 [ 3413.33…, 3413.33… ]` (cadre 1 920 × 3 100, rapport 1,61 : portrait, **toutes** les pages). Si `run` refuse une ligne (syntaxe de page ou de `AddPage`), relever le message, l'adapter à `node "$CLI" --help` et le dire.

- [ ] **Étape 4 bis : S4, durée de `convert` avant et après (effet de bord « un polygone coûte trois commandes », cadrage § 3).** Construire une CLI d'`origin/main` hors dépôt, sous verrou (build lourd ; même suite que le build de T5) :

```bash
M=~/.cache/tmp/og89-s4/cli-main && rm -rf "$M" && mkdir -p "$M" && git -C "$WT" archive origin/main | tar -x -C "$M" && cd "$M" && pnpm install --frozen-lockfile >/dev/null && export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH && c=$(cut -d' ' -f2 /proc/loadavg) && awk -v c="$c" 'BEGIN{exit !(c<16)}' && flock ~/.cache/tmp/roomboard-build-1.lock sh -c '
  nice -n 19 cargo build -p roomboard-wasm --target wasm32-unknown-unknown --release -j 2 &&
  rm -rf apps/web/src/wasm && wasm-bindgen --target web --remove-name-section --out-dir apps/web/src/wasm target/wasm32-unknown-unknown/release/roomboard_wasm.wasm &&
  nice -n 19 cargo build -p roomboard-formats-wasm --target wasm32-unknown-unknown --release -j 2 &&
  rm -rf apps/web/src/wasm-formats && wasm-bindgen --target web --remove-name-section --out-dir apps/web/src/wasm-formats target/wasm32-unknown-unknown/release/roomboard_formats_wasm.wasm &&
  pnpm exec wasm-opt -Oz apps/web/src/wasm-formats/roomboard_formats_wasm_bg.wasm -o apps/web/src/wasm-formats/roomboard_formats_wasm_bg.wasm &&
  pnpm exec wasm-opt -Oz apps/web/src/wasm/roomboard_wasm_bg.wasm -o apps/web/src/wasm/roomboard_wasm_bg.wasm &&
  pnpm --filter @roomboard/cli build' 2>&1 | tail -5
```

Choisir les fichiers les plus chargés en polygones remplis : `Maths_Introducing_Probability.notebook` (121 chemins fermés remplis, cadrage § 3) et les trois `.iwb` du corpus au plus grand nombre de `<polygon>` remplis (`for f in ~/.cache/tmp/og89-s4/xml/iwb/*.xml; do printf '%s\t%s\n' "$(grep -oE '<(svg:)?polygon[^>]*' "$f" | grep -vc 'fill="none"')" "$f"; done | sort -rn | head -3`, puis retrouver le `.iwb` d'origine par son nom). Chronométrer chaque fichier trois fois par CLI, médiane retenue, charge relevée :

```bash
T=~/.cache/tmp/og89-s4/duree && mkdir -p "$T" && for f in <les quatre fichiers, chemins absolus>; do for v in main tete; do
  cli=$([ $v = main ] && echo ~/.cache/tmp/og89-s4/cli-main/apps/cli/dist/roomboard.mjs || echo "$WT/apps/cli/dist/roomboard.mjs")
  for k in 1 2 3; do /usr/bin/time -f '%e' -o "$T/t" nice -n 19 node "$cli" convert "$f" "$T/$v.roomboard" >/dev/null 2>&1; cat "$T/t"; done | sort -n | sed -n 2p | xargs printf 'durée %s %s : %s s\n' "$(basename "$f")" "$v"
done; done; echo "charge $(cut -d' ' -f2 /proc/loadavg)"
```

Attendu : une ligne `durée <fichier> main : X s` et une `durée <fichier> tete : Y s` par fichier (huit lignes), la charge 5 min. Pas de seuil : la mesure est consignée telle quelle (une hausse est attendue, trois commandes par polygone sur un document jetable sans historique) ; un `convert` en échec sur la tête est un défaut qui **bloque la tâche**.

- [ ] **Étape 5 : S5, suite complète et tailles.**

```bash
mkdir -p ~/.cache/tmp/og89-s5 && cd "$WT" && export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH && c=$(cut -d' ' -f2 /proc/loadavg) && awk -v c="$c" 'BEGIN{exit !(c<16)}' && flock ~/.cache/tmp/roomboard-build-1.lock nice -n 19 env CARGO_BUILD_JOBS=2 scripts/verifier.sh --e2e > ~/.cache/tmp/og89-s5/verifier.log 2>&1; echo "code $?"; grep -E '^module (Wasm|formats) :|CLI : |OK$|FAILED|error\[|FAIL ' ~/.cache/tmp/og89-s5/verifier.log | tail -20
```

Attendu : `code 0`, `module Wasm : 1418253 octets` exactement, `module formats : N octets` avec N < 3 145 728 (relever N et l'écart à la taille d'`origin/main` si elle est connue du journal de référence), `CLI : OK`, aucune ligne `FAILED`/`error[`/`FAIL `. `zone-s6-banc.test.ts` est joué par `pnpm -r test` dans `verifier.sh` : `grep -n 'zone-s6-banc' ~/.cache/tmp/og89-s5/verifier.log | tail -3`. Puis `node apps/cli/dist/roomboard.mjs formats | grep -E '^\.(iwb|ubz|notebook)'` (nouvelles notes).

- [ ] **Étape 6 : `docs/essais/og89-boardlist.md`.** Écrire, en français, sans aucun contenu de fichier du corpus (noms, nombres, empreintes tronquées à 8 caractères et avis seulement) :

```text
# OG89 — flux BoardList : preuves (S3, S4, S5)

Verdict : <une à trois lignes : S3 même état oui/non ; S4 N écarts, tous expliqués ou non ; S5 OK, tailles>.

## Méthode
<banc Cargo hors dépôt (~/.cache/tmp/og89-s4, retiré du dépôt), origin/main <sha court> contre la tête <sha court> ;
extraction unzip -Cp ; empreinte SHA-256 de ops (bits f32), texts, avis ; PDF d'OG58 absents de la VM : deux PDF
fabriqués par pdf-lib>

## S3 — prototype OG58 sans assemble.mjs
| PDF | page(s) | voie --complement + assemble.mjs (commandes, refusées) | voie --objets + convert | même état |

## S4 — corpus avant/après
| corpus | fichiers | identiques | écarts | expliqués |
| fichier | polygones remplis | rx | alignements | avis retirés | explication |
Copies RoomBoard : y = 2 000 → <hauteurs> ; y = 3 000 → <hauteurs>.
| durée de `convert` (médiane de 3, charge <c>) | origin/main | tête | écart |
| <fichier> | <X s> | <Y s> | <±%> |
Page 800 × 1 105 de History_Ancient_Egypt… : paysage (<constat>).

## S5 — suite complète et tailles
verifier.sh --e2e : <OK, durée> ; module Wasm : <octets> (attendu 1 418 253) ; module formats : <octets> (< 3 145 728) ;
zone-s6-banc : vert, empreinte 07661146… inchangée ; notes de `roomboard formats` : <trois lignes>.
```

Remplir chaque `<…>` avec la mesure relevée aux étapes 2 à 5 (aucun gabarit ne reste dans le document livré).

- [ ] **Étape 7 : commit.**

```bash
cd "$WT" && git add docs/essais/og89-boardlist.md && git commit --author="jejeasterix <jejeasterix@users.noreply.github.com>" -m "docs(essais): OG89 proofs — prototype without assemble.mjs, corpus before/after, full suite and sizes (T6)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

## Relecture du plan (faite par le planificateur)

- **Couverture du cadrage.** D1 → contraintes de chaque tâche ; D2, D4 → T1 ; D3, DA1 → T1, T2, T5 (table) ; D5 → T2 ; D6, D7, DA2 → T4 ; D8, D9, D10, D11, D12, DA3 → T3 (lecture), T4 (pose) ; D13 → T1 (écrivain), T3 (aller-retour), T4 (export inchangé) ; D14 → aucun champ neuf dans `.roomboard` (T4 n'emploie que des commandes existantes) ; D15 → preuve visuelle sans objet ; D16 → T5 ; D17, D18 → T6 ; D19, D20 → contraintes. S1 → T1, T2 ; S2 → T3, T4, T5 ; S3, S4, S5 → T6.
- **Carte d'impact.** Toutes les entrées « oui » sont dans des `fichiers touchés`, sauf `read.rs:897` (`collect`) : le signal du `tspan` passe par `child_align_differs` (T3, écart déclaré) ; `read.rs:1082` (`leaves`) n'a rien à changer (`_ => 1`, T1). Effets de bord et leurs tests : `path` lu → `iwb_and_ubz_paths_are_read` (T3) ; `<polygon>` rempli → `not_read_kinds_become_warnings_per_page`, `filled_polygon_is_read_in_all_dialects`, pression gardée `ubz_pressure_stroke_and_tools_on_page_3` (T3) ; chemin SMART rempli → `path_closed_non_rect_fill_is_a_filled_polygon` (T3) ; `<polygon>` d'axes → `notebook_dialect_checks_follow_ubz_background_not_pressure` (T3) ; dégénéré → `degenerate_filled_polygon_stays_a_stroke` (T3) ; alignement → `text_align_other_than_start_is_said`, `notebook_justification_is_text_align` (T3) ; `rx` → `rounded_rect_is_read` (T3) ; cadre ≥ 1,25 → `tall_frame_gives_portrait_pages`, `notebook_tall_page_stays_landscape` (T3), « page portrait posée par SetPageMode » (T4) ; `justification` du corpus, coût des trois commandes, ~11 `.iwb` changés → S4 (T6).
- **Écarts au cadrage déclarés.** (1) Le polygone d'une copie `.ubz` est écrit en `<path d="M… L… Z">` fermé, pas en `<polygon>` (T1) : un `g` de `polygon` à 4 sommets serait relu comme trait à pression d'OpenBoard (`pressure_stroke`, `read.rs:980`). Le cadrage (D13) dit seulement « `.ubz` garde polygone » ; l'hypothèse **H2-12** (OpenBoard lit-il `<path>` ?) y est ajoutée, à vérifier avant le chantier `boardListOf` (H2-4) qui rendra ce chemin vivant. (2) `collect` (`read.rs:897`) non modifié (T3). (3) Polygone posé hors de `run`/`placed` (T4, D6).
- **Essais navigateur.** `scripts/essais/design-l1-navigateur.mjs` (joué par `verifier.sh --e2e`) ne cite aucun libellé d'avis de tableau (seul « coins arrondis » apparaît, dans un commentaire sur l'infobulle, l. 114) : il ne rougit pas après T3, aucun ajout à T3. Aucun autre script ni test TS ne cite « remplissage de polygone », « coins arrondis ne sont pas lus » ni « alignement de texte non lu » ; « objet d'un type non lu » n'est cité que par `olf-read.ts` et son test (lecteur `.olf` en TS, inchangé).
- **Noms d'une tâche à l'autre.** `OP_PAGE_FORMAT`/`pageFormat` 10, `OP_POLYGON`/`polygon` 11, `OP_ALIGN`/`align` 12, forme 4 `RoundRect`/`round: true`, `Align::{Start, Center, Right}`/`align?: "center" | "right"`, `Page.portrait`/`portrait?: true`, `PORTRAIT_HEIGHT` : mêmes noms en T1, T2, T3, T4, T5.
- **Review Focus.** Cinq lignes, chacune avec son test dans la tâche propriétaire (T1, T2, T3, T4).
