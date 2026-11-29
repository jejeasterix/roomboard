# Plan d'exécution — og73-grille-classe (outils de classe sur la grille : C2, C6, C7, C4)

> Exécution : étage 3 de nouvelle-feature — l'orchestrateur lit la table, une tâche = sa section.

**Goal :** livrer dans `main` quatre outils de classe sur la grille — Colorier des cases (C2), Copier en glissant (C6),
Symétrique (C7), Repère (C4) — chacun jouable au doigt puis au clavier dans `scripts/essais/grille-classe-navigateur.mjs`.

**Architecture :** deux petits ajouts Rust (cible `Fill` `cells` en L1, opacité d'un `fill` en L3) ; tout le reste en TS :
géométrie des cases (`grid-cells.ts`), ensembles (`cell-sets.ts`), miroir (`mirror.ts` + `mirrorPlan`), repère
(`repere.ts`, `axes-paint.ts`), outil Point (`point.ts`, curseur commun `node-cursor.ts`). Une étape d'annulation par geste
(`runAll`, extrait + `insertFragment`, `SetStyle`, `SetGrid`).

**Tech Stack :** Rust (yrs, wasm-bindgen), TypeScript, Solid, Vitest, Playwright (essais), CLI `apps/cli`.

**Spec :** `docs/plans/og73-grille-classe-cadrage.md` (D1 à D40, DA-1 à DA-8, scénarios S1 à S5).

## Table des tâches

| id | titre | dépend de | fichiers touchés | worktree | subagent | preuve | scénario | section |
|----|-------|-----------|------------------|----------|----------|--------|----------|---------|
| T1 | L1 — Cœur Rust : cible `Cells`, champ `cells`, collision des cases en dernier | — | crates/roomboard-core/src/fill.rs, crates/roomboard-core/src/fill_element.rs, crates/roomboard-core/src/query.rs, crates/roomboard-core/src/document.rs, crates/roomboard-core/src/element.rs | isolé | concepteur-critique | `cargo test -p roomboard-core cells -j 2` ≥ 6 tests, noms `cells_` présents, 0 échec | S1 | #tache-t1 |
| T2 | L1 — Export Wasm `fill_cells` et contrat des deux cœurs | T1 | crates/roomboard-wasm/src/lib.rs, apps/web/src/core/api.ts, apps/web/src/core/wasm-core.ts, apps/web/src/core/fake-core.ts, apps/web/src/core/wasm-core.contract.test.ts | isolé | concepteur-critique | `cargo test -p roomboard-wasm fill_cells -j 2` ≥ 1 ; vitest `wasm-core.contract.test.ts -t "OG73"` ≥ 4 tests sur « fausse liaison » ET « vrai module wasm » (ROOMBOARD_WASM_REQUIRED=1) | S1 | #tache-t2 |
| T3 | L1 — Géométrie des cases (`grid-cells.ts`, `finestLevel`) | — | apps/web/src/engine/tools/grid-walk.ts, apps/web/src/engine/tools/grid-cells.ts, apps/web/src/engine/tools/grid-cells.test.ts | isolé | implementeur-tdd | vitest `grid-cells.test.ts` ≥ 8 tests ; `grid-walk.test.ts` et `trace.test.ts` verts | S1, S2 | #tache-t3 |
| T4 | L1 — Ensembles de cases et plan d'un geste (`cell-sets.ts`) | T2, T3 | apps/web/src/engine/cell-sets.ts, apps/web/src/engine/cell-sets.test.ts | isolé | concepteur-critique | vitest `cell-sets.test.ts` ≥ 8 tests | S1 | #tache-t4 |
| T5 | L1 — Rendu : cases sous la grille, aperçu et curseur de case | T2 | apps/web/src/engine/render/canvas2d.ts, apps/web/src/engine/render/overlay.ts, apps/web/src/engine/render/canvas2d.test.ts, apps/web/src/engine/render/overlay.test.ts, apps/web/src/engine/render/record-ctx.test.ts | isolé | implementeur-tdd | vitest `canvas2d.test.ts -t "OG73"` ≥ 3, `overlay.test.ts -t "OG73"` ≥ 1, `record-ctx.test.ts -t "OG73"` ≥ 1 | S1 | #tache-t5 |
| T6 | L1 — Outil Pot en mode cases (toucher, glisser, clavier, une étape) | T4, T5 | apps/web/src/engine/tools/fill.ts, apps/web/src/engine/tools/fill.test.ts, apps/web/src/engine/tools/tool.ts, apps/web/src/engine/fill-target.ts, apps/web/src/app/image-fill.ts, apps/web/src/app/image-fill.test.ts, apps/web/src/app/board-session.ts, apps/web/src/engine/engine.ts, apps/web/src/engine/engine.test.ts | isolé | implementeur-tdd | vitest `fill.test.ts -t "OG73"` ≥ 9, `image-fill.test.ts -t "OG73"` ≥ 1, `engine.test.ts -t "OG73 Pot"` ≥ 2 ; anciens tests de ces fichiers verts | S1, S2 | #tache-t6 |
| T7 | L1 — Barre (Aimant du Pot), Calques, Aide, retour du focus (D40) | T2 | apps/web/src/ui/Toolbar.tsx, apps/web/src/ui/Toolbar.test.tsx, apps/web/src/app/layer-list.ts, apps/web/src/app/layer-list.test.ts, apps/web/src/app/zone-marks.ts, apps/web/src/app/zone-marks.test.ts, apps/web/src/ui/shortcuts.ts, apps/web/src/ui/HelpPanel.tsx, apps/web/src/ui/grid-gestures.test.ts, apps/web/src/ui/stage-focus.ts, apps/web/src/ui/stage-focus.test.ts, apps/web/src/ui/App.tsx, apps/web/src/ui/App.test.tsx | isolé | implementeur-tdd | vitest des 7 fichiers de test cités, `-t "OG73"` ≥ 9 au total ; `shortcuts.test.ts`, `HelpPanel.test.tsx`, `vocabulaire.test.ts` verts | S1, S2 | #tache-t7 |
| T8 | L1 — Preuves : CLI, essai navigateur S1-S2, captures, tailles Wasm, empreinte S6 | T1, T2, T3, T4, T5, T6, T7 | apps/cli/src/formats.ts, apps/cli/src/formats.test.ts, scripts/essais/cli-essai.mjs, scripts/essais/grille-classe-navigateur.mjs, scripts/verifier.sh, scripts/tests/verifier-e2e.test.sh, docs/design/captures/grille-outils-de-classe/, docs/essais/taille-wasm.md | isolé | implementeur-tdd | `CLI : OK` ; `grille classe (OG73) : OK` ; `verifier-e2e.test.sh` code 0 ; `zone-s6-banc.test.ts` vert ; tailles lues, marge principale ≥ 40 Ko | S1, S2 | #tache-t8 |
| T9 | L2 — Appui long qui arme la copie (Sélection) | T8 | apps/web/src/engine/tools/select.ts, apps/web/src/engine/tools/select.test.ts, apps/web/src/engine/render/overlay.ts, apps/web/src/engine/render/overlay.test.ts, apps/web/src/engine/render/canvas2d.ts, apps/web/src/engine/render/canvas2d.test.ts | isolé | implementeur-tdd | vitest `select.test.ts -t "OG73"` ≥ 5, `canvas2d.test.ts -t "OG73 badge"` ≥ 1 | S3 | #tache-t9 |
| T10 | L2 — `Ctrl+D` et flèches aimantés d'une case | T8 | apps/web/src/engine/engine.ts, apps/web/src/engine/engine.test.ts, apps/web/src/ui/shortcuts.ts, apps/web/src/ui/grid-gestures.test.ts | isolé | concepteur-critique | vitest `engine.test.ts -t "OG73 aimant"` ≥ 4 ; `grid-gestures.test.ts` vert | S3 | #tache-t10 |
| T11 | L2 — Essai navigateur S3 et captures | T9, T10 | scripts/essais/gestes.mjs, scripts/essais/grille-classe-navigateur.mjs, docs/design/captures/grille-outils-de-classe/ | isolé | implementeur-tdd | `grille classe (OG73) : OK` avec les lignes `ok — … S3` ; `grille-trace-navigateur.mjs` OK | S3 | #tache-t11 |
| T12 | L3 — Opacité admise sur un `fill` (cœur, vue, faux cœur, CLI) | T11 | crates/roomboard-core/src/style.rs, crates/roomboard-core/src/document.rs, crates/roomboard-core/tests/look.rs, apps/web/src/core/fake-core.ts, apps/web/src/core/wasm-core.contract.test.ts, apps/cli/src/formats.ts, apps/cli/src/formats.test.ts, scripts/essais/cli-essai.mjs | isolé | concepteur-critique | `cargo test -p roomboard-core --test look fill_opacity -j 2` ≥ 2 ; contrat `-t "OG73 opacité"` ≥ 1 sur deux cœurs ; `CLI : OK` | S4 | #tache-t12 |
| T13 | L3 — Miroir : `mirrorPlan` et lignes candidates (`mirror.ts`) | T11 | apps/web/src/core/arrange.ts, apps/web/src/core/arrange.test.ts, apps/web/src/engine/tools/mirror.ts, apps/web/src/engine/tools/mirror.test.ts | isolé | implementeur-tdd | vitest `mirror.test.ts` ≥ 8, `arrange.test.ts -t "OG73"` ≥ 2, anciens `arrange.test.ts` verts | S4 | #tache-t13 |
| T14 | L3 — Mode Axe dans la Sélection, écriture de la symétrique, Cacher | T13 | apps/web/src/engine/tools/select.ts, apps/web/src/engine/tools/select.test.ts, apps/web/src/engine/tools/tool.ts, apps/web/src/engine/engine.ts, apps/web/src/engine/engine.test.ts, apps/web/src/engine/render/overlay.ts, apps/web/src/engine/render/overlay.test.ts, apps/web/src/engine/render/canvas2d.ts, apps/web/src/app/board-session.ts | isolé | concepteur-critique | vitest `select.test.ts -t "OG73 axe"` ≥ 5, `engine.test.ts -t "OG73 symétrique"` ≥ 4 | S4 | #tache-t14 |
| T15 | L3 — Rangée Sélection : « Symétrique », « Cacher » / « Montrer » | T12, T14 | apps/web/src/ui/SelectionRow.tsx, apps/web/src/ui/SelectionRow.test.tsx, apps/web/src/app/toolbar-host.ts, apps/web/src/app/workspace.ts, apps/web/src/ui/item-state.ts, apps/web/src/ui/icons.ts, apps/web/src/ui/App.tsx, apps/web/src/ui/App.test.tsx, apps/web/src/ui/shortcuts.ts, apps/web/src/ui/grid-gestures.test.ts | isolé | implementeur-tdd | vitest `SelectionRow.test.tsx -t "OG73"` ≥ 4, `App.test.tsx -t "OG73"` ≥ 1, `grid-gestures.test.ts` vert | S4 | #tache-t15 |
| T16 | L3 — Essai navigateur S4, captures, tailles Wasm après L3 | T15 | scripts/essais/grille-classe-navigateur.mjs, docs/design/captures/grille-outils-de-classe/, docs/essais/taille-wasm.md | isolé | implementeur-tdd | `grille classe (OG73) : OK` avec `ok — … S4` ; tailles lues, marge ≥ 40 Ko | S4 | #tache-t16 |
| T17 | L4 — Niveau « axes », `repere.ts`, dessin des axes, CLI (ne part qu'avec OG72 (PR 93) dans origin/main) | T16, OG72 dans origin/main | apps/web/src/core/api.ts, apps/web/src/engine/repere.ts, apps/web/src/engine/repere.test.ts, apps/web/src/engine/render/axes-paint.ts, apps/web/src/engine/render/axes-paint.test.ts, apps/web/src/engine/render/canvas2d.ts, apps/web/src/engine/render/canvas2d.test.ts, apps/web/src/engine/render/record-ctx.test.ts, apps/web/src/core/fake-core.ts, apps/web/src/core/wasm-core.contract.test.ts, apps/cli/src/formats.ts, apps/cli/src/formats.test.ts, scripts/essais/cli-essai.mjs | isolé | implementeur-tdd | vitest `repere.test.ts` ≥ 8, `axes-paint.test.ts` ≥ 4, contrat `-t "OG73 axes"` ≥ 1 sur deux cœurs ; `CLI : OK` | S5 | #tache-t17 |
| T18 | L4 — Modèle « Repère » de la galerie (ne part qu'avec OG72 (PR 93) dans origin/main) | T17 | apps/web/src/grid-edit.ts, apps/web/src/grid-edit.test.ts, apps/web/src/ui/GridPanel.tsx, apps/web/src/ui/GridPanel.test.tsx, apps/web/src/ui/rb.css, scripts/essais/grille-ecole-navigateur.mjs | isolé | implementeur-tdd | vitest `grid-edit.test.ts -t "OG73"` ≥ 5, `GridPanel.test.tsx -t "OG73"` ≥ 2 | S5 | #tache-t18 |
| T19 | L4 — Outil Point, origine déplaçable, curseur-nœud commun (ne part qu'avec OG72 (PR 93) dans origin/main) | T17 | apps/web/src/engine/tools/node-cursor.ts, apps/web/src/engine/tools/node-cursor.test.ts, apps/web/src/engine/tools/trace.ts, apps/web/src/engine/tools/point.ts, apps/web/src/engine/tools/point.test.ts, apps/web/src/engine/tools/tool.ts, apps/web/src/engine/engine.ts, apps/web/src/engine/engine.test.ts, apps/web/src/engine/input/gesture.ts, apps/web/src/engine/input/router.ts, apps/web/src/toolbar.ts, apps/web/src/ui/Toolbar.tsx, apps/web/src/ui/Toolbar.test.tsx, apps/web/src/ui/icons.ts, apps/web/src/app/board-session.ts, apps/web/src/ui/App.tsx, apps/web/src/engine/render/overlay.ts, apps/web/src/engine/render/canvas2d.ts, apps/web/src/engine/tools/mirror.ts, apps/web/src/engine/tools/mirror.test.ts, apps/web/src/ui/shortcuts.ts, apps/web/src/ui/grid-gestures.test.ts | isolé | concepteur-critique | vitest `point.test.ts` ≥ 9, `node-cursor.test.ts` ≥ 3, `trace.test.ts` vert sans changement, `Toolbar.test.tsx -t "OG73"` ≥ 2, `mirror.test.ts -t "OG73 repère"` ≥ 1 | S5 | #tache-t19 |
| T20 | L4 — Essai navigateur S5 et captures (ne part qu'avec OG72 (PR 93) dans origin/main) | T18, T19 | scripts/essais/grille-classe-navigateur.mjs, docs/design/captures/grille-outils-de-classe/ | isolé | implementeur-tdd | `grille classe (OG73) : OK` avec `ok — … S5` ; `grille-ecole-navigateur.mjs` OK | S5 | #tache-t20 |

Lots (D1) : **L1** = T1 à T8 (C2) · **L2** = T9 à T11 (C6) · **L3** = T12 à T16 (C7) · **L4** = T17 à T20 (C4), séparable,
**ne part qu'avec OG72 (PR 93) dans origin/main** ; sinon C4 reste au rapport comme reste moyen. Chaque lot se termine par
sa tâche de preuves et peut être fusionné seul, dans l'ordre L1, L2, puis L4 ou L3 (brief : C2, C6, C4, C7). Si L4 passe
avant L3, T19 saute son étape `mirror.ts` (écrite dans la section) et le rapport le dit.

## Global Constraints

- G1 Worktree `/home/adminjd/projets/roomboard-wt/og73-grille-classe`, branche `feat/og73-grille-classe` ; toute commande commence par `cd /home/adminjd/projets/roomboard-wt/og73-grille-classe &&`.
- G2 Cargo : `PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH nice -n 19 cargo … -j 2`, jamais `CARGO_TARGET_DIR` (verifier.sh lit `target/` en dur).
- G3 Build Wasm hors verifier.sh : sous `flock ~/.cache/tmp/roomboard-build-1.lock` (sans `-w`), commande W ci-dessous.
- G4 Preuves bornées : un fichier de test ou un filtre ; jamais `pnpm -r test`, `cargo test --workspace` ni `scripts/verifier.sh` (l'orchestrateur joue `verifier.sh --e2e`).
- G5 TDD : le test rouge est lancé et vu échouer avant le code.
- G6 Textes visibles : vocabulaire OH6 (aucun mot de `apps/web/vocabulaire-interdit.json`, jamais « orthonormé » seul) ; libellés exacts : « Colorier des cases », « Copier en glissant », « Symétrique », « Cacher », « Montrer », « Repère », « Deux axes gradués pour placer des points », « Point », « Touchez une ligne de la grille », « Trop de cases de cette couleur sur cette page ».
- G7 Tactile d'abord, clavier ensuite (règle de Jérôme) : cibles ≥ 48 px ; chaque geste a son équivalent clavier, écrit dans l'Aide (`GRID_GESTURES`).
- G8 Une étape d'annulation par geste ; aucune étape sans effet (D38 du socle).
- G9 Taille Wasm : profil `s` et `-Oz` inchangés, jamais `opt-level = "z"`, aucun plafond ne bouge ; arrêt si la marge du module principal passe sous 40 Ko (40 960 o).
- G10 CLI (D15 du profil) : tout changement de commande, de format ou de champ met à jour `FORMAT_LOTS`, ses tests et `scripts/essais/cli-essai.mjs`.
- G11 Commits : messages en anglais, auteur `jejeasterix <jejeasterix@users.noreply.github.com>` (`git -c user.name=jejeasterix -c user.email=jejeasterix@users.noreply.github.com commit …`), terminés par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- G12 Interdits : `git add -A`, `git add .`, `git commit -a`, tout `--force` ; aucun seuil de test relevé, aucun test désactivé, sauté ou affaibli ; le fichier d'état et ce plan ne sont pas touchés ; un relecteur lancé par un sous-agent est au premier plan (`run_in_background: false`).
- G13 Rapport de tâche en français, avec une ligne `Réutilisation : appelé <module>` ou `Réutilisation : écart — <pourquoi>` par ligne `Réutilise :` de la section.

Commande W (build Wasm borné, réutilisée par T2, T8, T12, T16, T17, T20) :

```bash
cd /home/adminjd/projets/roomboard-wt/og73-grille-classe && export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH && \
flock ~/.cache/tmp/roomboard-build-1.lock nice -n 19 bash -c 'cargo build -p roomboard-wasm --target wasm32-unknown-unknown --release -j 2 && cargo build -p roomboard-formats-wasm --target wasm32-unknown-unknown --release -j 2' && \
rm -rf apps/web/src/wasm apps/web/src/wasm-formats && \
wasm-bindgen --target web --remove-name-section --out-dir apps/web/src/wasm target/wasm32-unknown-unknown/release/roomboard_wasm.wasm && \
wasm-bindgen --target web --remove-name-section --out-dir apps/web/src/wasm-formats target/wasm32-unknown-unknown/release/roomboard_formats_wasm.wasm && \
pnpm exec wasm-opt -Oz apps/web/src/wasm-formats/roomboard_formats_wasm_bg.wasm -o apps/web/src/wasm-formats/roomboard_formats_wasm_bg.wasm && \
pnpm exec wasm-opt -Oz apps/web/src/wasm/roomboard_wasm_bg.wasm -o apps/web/src/wasm/roomboard_wasm_bg.wasm && \
wc -c apps/web/src/wasm/roomboard_wasm_bg.wasm apps/web/src/wasm-formats/roomboard_formats_wasm_bg.wasm
```

Tailles de référence (état, `origin/main` 5652cfcf) : principal 1 459 713 o (plafond 1 572 864, marge 113 151) ; formats
2 802 323 o (plafond 3 145 728). Les modules générés (`apps/web/src/wasm*`) sont ignorés par git, jamais commités.

## Review Focus

1. Ensemble de même couleur en double (copie, symétrique, collage) : le Pot ajoute au premier, retire de celui qui contient la case (D11, H2-2) → test `cell-sets.test.ts` « deux ensembles rouges » (T4).
2. Case dont les sommets relus en f32 diffèrent de 1e-4 (anneaux relus par `fillRings`), et anneau inversé par une symétrique : la case est reconnue (D11) → tests « anneau relu en f32 » et « anneau inversé » (T4).
3. Pot sur une forme posée sur les cases : la forme garde la priorité, même si l'ensemble est monté « Premier plan » (D6, D13) → test Rust `cells_hit_test_tries_cells_last` (T1) et `fill.test.ts` « forme au-dessus » (T6).
4. Appui long puis relâché sans bouger : rien n'est posé ; souris : jamais de copie par appui (D16, D17) → tests `select.test.ts` (T9).
5. Mode Axe : un toucher loin de toute ligne n'écrit rien et le mode reste ; grille invisible : « Symétrique » grisé (D23, D24) → tests `select.test.ts` « loin de toute ligne » et `engine.test.ts` « grille invisible » (T14).

## Carte des fichiers

Neufs : `engine/tools/grid-cells.ts` (cases), `engine/cell-sets.ts` (ensembles, plan d'un geste), `ui/stage-focus.ts`
(focus de la scène, D40), `engine/tools/mirror.ts` (lignes candidates), `engine/repere.ts` (axes, coordonnées, noms),
`engine/render/axes-paint.ts` (dessin des axes), `engine/tools/node-cursor.ts` (curseur-nœud commun),
`engine/tools/point.ts` (outil Point), `ui/grid-gestures.test.ts`, `scripts/essais/grille-classe-navigateur.mjs`.
Étendus : voir la colonne « fichiers touchés ». (Chemins `engine/…`, `ui/…`, `core/…`, `app/…` sous `apps/web/src/`.)

---

## Lot L1 — C2 · Colorier des cases

### Tâche T1 — L1 — Cœur Rust : cible `Cells`, champ `cells`, collision des cases en dernier
<a id="tache-t1"></a>

**Objectif :** un ensemble de cases est un `fill` marqué `cells: true` ; `Command::Fill` gagne la cible
`FillTarget::Cells { id: Option<String>, rings: Vec<Vec<f64>> }` (création au rang 0 ou réécriture sur place) ; la vue porte
`cells` ; `hit_test` essaie les `fill` `cells` après tous les autres éléments. Cadrage : D3, D4, D5, D12, D13, DA-1, DA-2,
effets de bord 8 et 13.

**Fichiers :** `crates/roomboard-core/src/fill.rs`, `fill_element.rs`, `query.rs`, `document.rs`, `element.rs` (tests dans les
modules `tests` de `fill.rs` et `query.rs`).

**Interfaces :**
- Consomme : rien d'une autre tâche.
- Produit :
  - `pub const MAX_CELLS: usize = 16_384;` (`fill_element.rs`)
  - `FillTarget::Cells { id: Option<String>, rings: Vec<Vec<f64>> }` (`fill.rs`, anneaux **monde**, un par case, `[x0, y0, x1, y1, …]`)
  - `FillFields.cells: bool` ; `FillView.cells: Option<bool>` (`#[serde(skip_serializing_if = "Option::is_none")]`, JSON `"cells": true`)
  - `pub(crate) fn fill_fields(rings: &[Vec<f64>], color: &str) -> Option<Vec<(&'static str, In)>>` (transform, w, h, color, contours)
  - `pub(crate) fn fill_prelim(id: &str, rings: &[Vec<f64>], color: &str, cells: bool) -> Option<MapPrelim>`
  - `pub(crate) fn insert_cells(&mut self, page: &str, rings: &[Vec<f64>], color: &str) -> Result<Change, CommandError>` (rang 0)
  - `fn cmd_fill_cells(&mut self, page: &str, id: Option<&str>, rings: &[Vec<f64>], color: Option<&str>) -> Result<Change, CommandError>`
- Réutilise : `crates/roomboard-core/src/fill.rs:62-80`, `fill_element.rs:76-150` — `FillTarget` étendu de `Cells { id, rings }` ; `fill_prelim(id, rings, color)` gagne `cells` ; `insert_fill` garde `push_back`, `insert_cells` insère au rang 0.
- Réutilise : `crates/roomboard-core/src/query.rs:283-299` — `hit_test` : deux tours (autres éléments, puis `fill` `cells`).
- Réutilise : `crates/roomboard-core/src/fill.rs:18-48` — `set_or_remove`, `differs` pour la réécriture sans étape vide.

**Patron à ne pas reprendre :** ne pas monter l'ensemble au rang 0 pour « le faire passer sous les formes » à la collision :
le rang ne garde que l'ordre de Calques ; une copie, un collage ou « Premier plan » poseraient l'ensemble au-dessus. La
collision doit suivre le **dessin** (cases sous tout), donc deux tours dans `hit_test` (`query.rs:283-299`). Ne pas
toucher `zone.rs` (empreinte S6).

**Comportement exact (`cmd_fill_cells`) :** ordre des refus : page inconnue → `UnknownPage` ; `color` absente → `BadFill` ;
`rings` vide, anneau de moins de 3 points, impair, non fini, boîte vide, ou plus de `MAX_CELLS` anneaux → `BadFill` ;
`id` présent mais inconnu, d'une autre page, ou qui n'est pas un `fill` `cells: true` → `BadFill` (précision de D4 :
une zone C8 n'est jamais réécrite en cases). `id` absent : `insert_cells` (nouvel id, rang 0, `cells: true`, une étape,
`Change.ids = [id]`). `id` présent : `transform`, `w`, `h`, `contours`, `color` réécrits sur place si l'un d'eux diffère
(`differs`), sinon `self.unchanged()` (aucune étape, D38). Le texte de `BadFill` ne change pas.

Code piège (aiguillage et réécriture), dans `impl Document` de `fill.rs` :

```rust
        if let FillTarget::Cells { id, rings } = target {
            return self.cmd_fill_cells(page, id.as_deref(), rings, color);
        }
        // … et dans le `match target` existant : `FillTarget::Image { .. } | FillTarget::Zone { .. } | FillTarget::Cells { .. } => return Err(CommandError::BadFill)`

    fn cmd_fill_cells(&mut self, page: &str, id: Option<&str>, rings: &[Vec<f64>], color: Option<&str>) -> Result<Change, CommandError> {
        {
            let txn = self.read();
            if self.find_page(&txn, page).is_none() {
                return Err(CommandError::UnknownPage(page.to_string()));
            }
        }
        let Some(color) = color else { return Err(CommandError::BadFill) };
        if rings.len() > MAX_CELLS {
            return Err(CommandError::BadFill);
        }
        let fields = fill_fields(rings, color).ok_or(CommandError::BadFill)?;
        let Some(id) = id else { return self.insert_cells(page, rings, color) };
        let map = {
            let txn = self.read();
            let found = self.find_element(&txn, id).filter(|f| f.page_id == page).ok_or(CommandError::BadFill)?;
            if !read_fill(&txn, &found.element).is_some_and(|f| f.cells) {
                return Err(CommandError::BadFill);
            }
            if !fields.iter().any(|(k, v)| differs(&txn, &found.element, k, Some(v))) {
                return Ok(self.unchanged());
            }
            found.element
        };
        {
            let mut txn = self.transact_local();
            for (k, v) in fields {
                set_or_remove(&map, &mut txn, k, Some(v));
            }
        }
        Ok(self.done(Change { pages: vec![page.to_string()], ids: vec![id.to_string()], ..Default::default() }))
    }
```

`query.rs` : `Geom` gagne `cells: bool` (`f.cells` dans la branche `FILL_KIND`, `false` dans chacun des autres littéraux
`Geom { … }`), puis :

```rust
    pub fn hit_test(&self, page: &str, x: f64, y: f64, tol: f32) -> Option<String> {
        let geoms = self.geoms(page, false);
        let touched = |g: &&Geom| {
            if g.rings.is_empty() {
                hit_outline(&world_outline(&g.transform, &g.outline), x as f32, y as f32, tol)
            } else {
                fill_hit(&g.transform, &g.rings, x as f32, y as f32, tol)
            }
        };
        // OG73 (D13) : la collision suit le dessin : les cases coloriées, peintes sous tout, sont essayées en dernier.
        geoms.iter().rev().filter(|g| !g.cells).find(touched)
            .or_else(|| geoms.iter().rev().filter(|g| g.cells).find(touched))
            .map(|g| g.id.clone())
    }
```

`read_fill` : `cells: matches!(e.get(txn, "cells"), Some(Out::Any(Any::Bool(true))))`. `fill_prelim` ajoute
`("cells", In::Any(Any::Bool(true)))` si `cells`. `insert_fill` appelle `fill_prelim(&id, rings, color, false)`.
`document.rs:500-508` : `FillView { color, w, h, cells: f.cells.then_some(true) }` ; le test `document.rs:1616` reçoit
`cells: None`.

**Test rouge** (module `tests` de `fill.rs`, aides `cells(p, id, rings, color)` → `Command::Fill { target: FillTarget::Cells { … } }`) :

```rust
    fn sq(x: f64, y: f64) -> Vec<f64> { vec![x, y, x + 40.0, y, x + 40.0, y + 40.0, x, y + 40.0] }
    fn cells(p: &str, id: Option<&str>, rings: Vec<Vec<f64>>, color: Option<&str>) -> Command {
        Command::Fill { page: p.to_string(), target: FillTarget::Cells { id: id.map(str::to_string), rings }, color: color.map(str::to_string) }
    }

    #[test]
    fn cells_new_set_at_rank_zero_with_flag() {
        let mut d = Document::blank();
        let p = d.page_ids()[0].clone();
        d.apply(Command::AddShape { /* rectangle quelconque, patron des tests de query.rs */ ..rect_cmd(&p) }).expect("forme");
        let c = d.apply(cells(&p, None, vec![sq(0.0, 0.0), sq(80.0, 0.0)], Some("#dc2626"))).expect("cases");
        let id = c.ids[0].clone();
        assert_eq!(d.element_ids(&p)[0], id);
        let v = d.element(&id).expect("vue");
        assert_eq!(v.fill.as_ref().map(|f| f.cells), Some(Some(true)));
        assert_eq!(d.fill_rings(&id).map(|r| r.len()), Some(2 * (1 + 8)));
    }

    #[test]
    fn cells_rewrite_keeps_rank_and_id_one_step() { /* créer 2 anneaux, puis Some(id) avec 3 anneaux : même id, rang 0,
       fill_rings 3 anneaux ; d.undo() : 2 anneaux */ }

    #[test]
    fn cells_same_rings_same_color_is_no_step() { /* réécriture identique : d.version() inchangée, c.ids vide */ }

    #[test]
    fn cells_refusals_follow_order() {
        // page inconnue → UnknownPage ; color None → BadFill ; rings vide → BadFill ; anneau de 4 valeurs → BadFill ;
        // MAX_CELLS + 1 anneaux → BadFill ; id d'un rectangle → BadFill ; id d'une zone C8 (insert_fill) → BadFill.
    }

    #[test]
    fn cells_zone_fill_view_has_no_cells() { /* insert_fill : vue fill.cells == None ; JSON sans "cells" */ }
```

et dans `query.rs` :

```rust
    #[test]
    fn cells_hit_test_tries_cells_last() {
        // rectangle (100,100)-(300,300) posé, puis ensemble de cases couvrant (80,80)-(320,320) remonté au sommet par
        // Restack : hit_test(150,150) = le rectangle ; hit_test hors du rectangle mais dans une case = l'ensemble ;
        // une zone C8 (insert_fill) au sommet reste touchée avant le rectangle (comportement d'avant).
    }
```

Les corps marqués `/* … */` se codent sur le patron des tests voisins (`fill_inside_recolors_fill_and_none_is_no_step`,
`hit_test_returns_topmost`) avec les assertions écrites en commentaire, toutes obligatoires.

**Commande bornée :**
`cd /home/adminjd/projets/roomboard-wt/og73-grille-classe && PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH nice -n 19 cargo test -p roomboard-core cells -j 2 2>&1 | tail -20`
Attendu rouge d'abord (`error[` ou `FAILED`), puis `test result: ok`, ≥ 6 tests, noms `cells_` présents. Puis, pour les
zones (à garder verts) : `… cargo test -p roomboard-core zone -j 2 2>&1 | tail -5` et `… cargo test -p roomboard-core hit_test -j 2 2>&1 | tail -5`, 0 échec.
`cargo clippy -p roomboard-core --all-targets -j 2 -- -D warnings 2>&1 | tail -5` sans erreur.

**Contraintes (recopiées) :** G1, G2, G4, G5, G8, G9 (ne pas toucher `zone.rs` ; l'ordre de collision ne change rien sans `cells`), G11, G12, G13 — texte :
- Worktree `/home/adminjd/projets/roomboard-wt/og73-grille-classe` ; toute commande commence par `cd` dans ce dossier.
- Cargo : `PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH nice -n 19 cargo … -j 2`, jamais `CARGO_TARGET_DIR`.
- Tests bornés ; jamais `cargo test --workspace`, `pnpm -r test` ni `scripts/verifier.sh`. TDD : test rouge vu échouer d'abord.
- Une étape par geste, aucune étape sans effet. Profil Wasm inchangé, jamais `opt-level = "z"`.
- Commits en anglais, auteur `jejeasterix <jejeasterix@users.noreply.github.com>`, terminés par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

**Interdits :** `git add -A`, `git add .`, `git commit -a`, tout `--force` ; aucun seuil relevé, aucun test désactivé ou
sauté ; ne pas toucher au fichier d'état ni au plan ; relecteurs au premier plan (`run_in_background: false`).

**Terminé quand :** les 6 tests `cells_` passent, les tests `zone` et `hit_test` restent verts, clippy propre, un commit
`feat(core): fill cells target with cells flag, hit test cells last (OG73 L1)`, rapport avec les lignes `Réutilisation :`.

**Étapes :**
- [ ] Écrire les 6 tests ci-dessus ; lancer la commande : rouge (`error[`).
- [ ] `fill_element.rs` : `MAX_CELLS`, `FillFields.cells`, `fill_fields`, `fill_prelim(…, cells)`, `insert_cells`.
- [ ] `fill.rs` : variante `Cells`, aiguillage, `cmd_fill_cells` (code ci-dessus).
- [ ] `element.rs` / `document.rs` : `FillView.cells` ; test `document.rs:1616` complété de `cells: None`.
- [ ] `query.rs` : `Geom.cells`, `hit_test` à deux tours.
- [ ] Commande : vert ; tests `zone`, `hit_test` verts ; clippy.
- [ ] `git add` des 5 fichiers un par un ; commit.

### Tâche T2 — L1 — Export Wasm `fill_cells` et contrat des deux cœurs
<a id="tache-t2"></a>

**Objectif :** la cible `cells` passe de TS au cœur (Wasm) et la fausse liaison la reproduit à l'identique (création au
rang 0, réécriture, refus, vue `cells`, collision des cases en dernier, enregistrement et relecture). Cadrage : D4, D5,
D13, effet de bord 8.

**Fichiers :** `crates/roomboard-wasm/src/lib.rs`, `apps/web/src/core/api.ts`, `apps/web/src/core/wasm-core.ts`,
`apps/web/src/core/fake-core.ts`, `apps/web/src/core/wasm-core.contract.test.ts`.

**Interfaces :**
- Consomme (T1) : `FillTarget::Cells { id, rings }`, `FillView.cells`, `MAX_CELLS`.
- Produit :
  - Rust : `pub fn fill_cells(&mut self, page: &str, id: Option<String>, rings: Vec<f64>, color: Option<String>) -> Result<JsValue, JsError>` ; `pub fn fill_cells_inner(&mut self, page: &str, id: Option<String>, flat: &[f64], color: Option<String>) -> Result<Change, CommandError>` ; `fn rings_of_flat(flat: &[f64]) -> Option<Vec<Vec<f64>>>` (`[n, x0, y0, …]` par anneau, `n` entier ≥ 3).
  - TS (`api.ts`) : `FillTarget` gagne `| { readonly kind: "cells"; readonly id: string | null; readonly rings: readonly (readonly number[])[] }` ; `FillData` gagne `readonly cells?: true` ; `export const MAX_CELLS = 16_384;`.
- Réutilise : `crates/roomboard-wasm/src/lib.rs:1745-1756` (`fill_zone`) — `fill_cells(page, id, rings à plat, color)` sur ce patron ; `fill_zone_inner` (`:2511`) pour `fill_cells_inner`.
- Réutilise : `core/wasm-core.ts:807-815`, `core/fake-core.ts:2488-2500` — branche `cells` du `case "Fill"`.
- Réutilise : `crates/roomboard-wasm/src/lib.rs:1709-1711` (`fill_rings`) — inchangé, lit les anneaux des cases.

**Patron à ne pas reprendre :** la fausse liaison traite aujourd'hui `zone` comme le fond (écart Q17) ; `cells` ne doit
**pas** suivre cet écart : il est joué à l'identique sur les deux cœurs (même rang 0, mêmes refus, mêmes ids rendus, même
`fillRings`, même ordre de collision). Chemin de référence : `apps/web/src/core/fake-core.ts:2488-2560` (aiguillage),
`:2686-2700` (`hitTest`), `:1092-1103` (`readFill`), `:2613` (vue), `:2992` (enregistrement).

**Comportement :**
- `wasm-core.ts` : `if (t.kind === "cells") return toChange(this.d.fill_cells(cmd.page, t.id ?? undefined, new Float64Array(t.rings.flatMap((r) => [r.length / 2, ...r])), cmd.color ?? undefined));` ; `toElementView` (`case "fill"`) lit `cells` : absent → rien ; `true` → `cells: true` ; autre valeur → `ElementView invalide`.
- `fake-core.ts` : `FakeFill` gagne `readonly cells?: true` ; `readFill` lit `cells === true` ; vue (`:2613`) et enregistrement (`:2992`) recopient `cells: true` ; `case "Fill"` gagne, avant la branche fond/zone, la branche `cells` (mêmes refus et même ordre que T1, boîte calculée par boucles — pas de `Math.min(...xs)` sur 65 536 valeurs —, `transform = [1, 0, 0, 1, x0, y0]`, contours locaux, création par `unshift` d'un `{ id: newId(), transform, style: NO_STYLE, fill }`, réécriture sur place si différente, sinon `this.unchanged()`) ; `hitTest` fait deux tours (autres éléments du haut vers le bas, puis `fill.cells`).

**Test rouge** (`wasm-core.contract.test.ts`, nouveau bloc après « contrat C8 ») :

```ts
const sq = (x: number, y: number): number[] => [x, y, x + 40, y, x + 40, y + 40, x, y + 40];
describe("contrôle de forme OG73 (cells)", () => {
  it("OG73 : Fill cells → fill_cells(page, id ou undefined, anneaux à plat [n, …], couleur) ; vue cells: true gardée", () => {
    const calls: unknown[][] = [];
    const ok = { pages: ["p1"], ids: ["f"], removed: [], full: false, version: 1 };
    const doc = { fill_cells: (...a: unknown[]) => (calls.push(["fill_cells", ...a.map((v) => (v instanceof Float64Array ? [...v] : v))]), ok) };
    const stub = { Document: { blank: () => doc, load: () => doc }, StrokeBuilder: class {}, version: () => "factice" };
    const d = createWasmCore(stub as unknown as WasmModule).blank();
    d.apply({ type: "Fill", page: "p1", target: { kind: "cells", id: null, rings: [[0, 0, 4, 0, 0, 4]] }, color: "#dc2626" });
    expect(calls).toEqual([["fill_cells", "p1", undefined, [3, 0, 0, 4, 0, 0, 4], "#dc2626"]]);
    const t = [1, 0, 0, 1, 0, 0];
    expect(toElementView({ id: "f", kind: "fill", transform: t, fill: { color: "#dc2626", w: 4, h: 4, cells: true } })).toEqual({ id: "f", kind: "fill", transform: t, fill: { color: "#dc2626", w: 4, h: 4, cells: true } });
    expect(() => toElementView({ id: "f", kind: "fill", transform: t, fill: { color: "#dc2626", w: 4, h: 4, cells: 1 } })).toThrow("ElementView invalide");
  });
});
describe.each(factories)("contrat OG73 : $name", ({ f }) => {
  it("OG73 cells : neuf au rang 0, cells: true, une étape ; réécriture : même id, même rang ; identique : aucune étape", () => {
    const d = f.blank();
    const p = first(d);
    commit(d, p, 500);
    const c = d.apply({ type: "Fill", page: p, target: { kind: "cells", id: null, rings: [sq(0, 0), sq(80, 0)] }, color: "#dc2626" });
    const id = c.ids[0] ?? "";
    expect(d.elementIds(p)[0]).toBe(id);
    expect(d.element(id)).toMatchObject({ kind: "fill", fill: { color: "#dc2626", cells: true } });
    d.apply({ type: "Fill", page: p, target: { kind: "cells", id, rings: [sq(0, 0), sq(80, 0), sq(40, 40)] }, color: "#dc2626" });
    expect([d.elementIds(p)[0], d.fillRings(id)?.[0], d.fillRings(id)?.length]).toEqual([id, 4, 27]);
    unchanged(d, () => d.apply({ type: "Fill", page: p, target: { kind: "cells", id, rings: [sq(0, 0), sq(80, 0), sq(40, 40)] }, color: "#dc2626" }));
    d.undo();
    expect(d.fillRings(id)?.length).toBe(18);
  });
  it("OG73 cells : refus (couleur absente, anneau court, id d'une forme) : même message que BadFill", () => {
    const d = f.blank();
    const p = first(d);
    const s = commit(d, p, 500);
    const bad = messageOf(() => d.apply({ type: "Fill", page: p, target: { kind: "cells", id: null, rings: [sq(0, 0)] }, color: null }));
    expect(bad).toContain("remplissage invalide");
    expect(messageOf(() => d.apply({ type: "Fill", page: p, target: { kind: "cells", id: null, rings: [[0, 0, 1, 1]] }, color: "#dc2626" }))).toBe(bad);
    expect(messageOf(() => d.apply({ type: "Fill", page: p, target: { kind: "cells", id: s, rings: [sq(0, 0)] }, color: "#dc2626" }))).toBe(bad);
  });
  it("OG73 cells : collision : un trait posé sur les cases est touché avant elles, même sous l'ensemble remonté", () => {
    const d = f.blank();
    const p = first(d);
    const c = d.apply({ type: "Fill", page: p, target: { kind: "cells", id: null, rings: [sq(80, 480)] }, color: "#dc2626" }).ids[0] ?? "";
    const s = commit(d, p, 500);
    d.apply({ type: "Restack", ids: [c], to: 1 });
    expect(d.hitTest(p, 110, 500, 2)).toBe(s);
    expect(d.hitTest(p, 90, 490, 1)).toBe(c);
  });
  it("OG73 cells : enregistrer, rouvrir : un fill cells avec les mêmes anneaux", () => {
    const d = f.blank();
    const p = first(d);
    const id = d.apply({ type: "Fill", page: p, target: { kind: "cells", id: null, rings: [sq(0, 0)] }, color: "#dc2626" }).ids[0] ?? "";
    const back = f.load(d.save(now, "test"));
    const p2 = back.pageIds()[0] ?? "";
    const id2 = back.elementIds(p2)[0] ?? "";
    expect(id2).toBe(id);
    expect(back.element(id2)).toMatchObject({ kind: "fill", fill: { cells: true } });
    expect([...(back.fillRings(id2) ?? [])]).toEqual([...(d.fillRings(id) ?? [])]);
  });
});
```

(`f.load` : adapter au nom réel de l'ouverture dans `CoreFactory` — lire `api.ts`, `interface CoreFactory`.)

**Commandes bornées :**
1. `cd /home/adminjd/projets/roomboard-wt/og73-grille-classe && PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH nice -n 19 cargo test -p roomboard-wasm fill_cells -j 2 2>&1 | tail -10` (test `fill_cells_inner_creates_then_rewrites` à ajouter sur le patron de `fill_zone_inner_fills_a_square_of_strokes`, `lib.rs:2845` : création, réécriture, anneau `[2.0, …]` refusé `BadFill`) — ≥ 1 test, 0 échec.
2. Commande W (Global Constraints) — les deux tailles lues.
3. `cd /home/adminjd/projets/roomboard-wt/og73-grille-classe && ROOMBOARD_WASM_REQUIRED=1 pnpm --filter @roomboard/web exec vitest run src/core/wasm-core.contract.test.ts -t "OG73" 2>&1 | tail -15` — rouge d'abord, puis ≥ 9 tests (1 + 4 × 2 cœurs), « vrai module wasm » présent dans la sortie (`--reporter verbose` si besoin), 0 échec.
4. `… vitest run src/core/wasm-core.contract.test.ts -t "C8" 2>&1 | tail -5` : vert (à garder).

**Contraintes (recopiées) :**
- Worktree `/home/adminjd/projets/roomboard-wt/og73-grille-classe` ; toute commande commence par `cd` dans ce dossier.
- Cargo : `PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH nice -n 19 cargo … -j 2`, jamais `CARGO_TARGET_DIR` ; build Wasm sous `flock ~/.cache/tmp/roomboard-build-1.lock` (sans `-w`), commande W.
- Tests bornés ; jamais `pnpm -r test`, `cargo test --workspace` ni `scripts/verifier.sh`. TDD : rouge d'abord.
- Une étape par geste, aucune étape sans effet. Profil Wasm inchangé, jamais `opt-level = "z"` ; arrêt si la marge principale < 40 960 o.
- Commits en anglais, auteur `jejeasterix <jejeasterix@users.noreply.github.com>`, terminés par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; modules `apps/web/src/wasm*` jamais commités.

**Interdits :** `git add -A`, `git add .`, `git commit -a`, tout `--force` ; aucun seuil relevé, aucun test désactivé ou
sauté ; ne pas toucher au fichier d'état ni au plan ; relecteurs au premier plan (`run_in_background: false`).

**Terminé quand :** les preuves 1 à 4 passent, la taille du module principal est notée au rapport, commit
`feat(web): fill cells target on both cores (OG73 L1)`, lignes `Réutilisation :` au rapport.

**Étapes :** tests TS rouges → test Rust rouge → `lib.rs` (`fill_cells`, `fill_cells_inner`, `rings_of_flat`) → W →
`api.ts` → `wasm-core.ts` → `fake-core.ts` → preuves → `git add` un par un → commit.

### Tâche T3 — L1 — Géométrie des cases (`grid-cells.ts`, `finestLevel`)
<a id="tache-t3"></a>

**Objectif :** situer la case sous un point (rectangle des carreaux et du pointé, triangle de l'isométrique), les cases
traversées par un segment, le pas d'une case au clavier. Module pur. Cadrage : D7, D9, D14, DA-7, H2-1.

**Fichiers :** `apps/web/src/engine/tools/grid-walk.ts`, `apps/web/src/engine/tools/grid-cells.ts` (neuf),
`apps/web/src/engine/tools/grid-cells.test.ts` (neuf).

**Interfaces :**
- Consomme : `GridView`, `GridLevel` (`core/api.ts`).
- Produit :
  - `grid-walk.ts` : `export function finestLevel(grid: GridView | null | undefined, keep: (l: GridLevel) => boolean): GridLevel | null` (pas de `pitchOf`, le premier à égalité ; ne lit pas `grid.snap`) ; `latticeOf(grid)` = `grid?.snap ? latticeOfLevel(finestLevel(grid, (l) => l.snap)) : null`, comportement inchangé.
  - `grid-cells.ts` :
    - `export type CellLattice = { readonly kind: "rect"; readonly ox: number; readonly oy: number; readonly sx: number; readonly sy: number } | { readonly kind: "tri"; readonly ox: number; readonly oy: number; readonly s: number };`
    - `export interface Cell { readonly key: string; readonly ring: readonly number[] }` (clé `r:i:j` ou `t:u:v:k`, anneau monde : 4 sommets ou 3)
    - `export function cellLatticeOf(grid: GridView | null | undefined): CellLattice | null` — `finestLevel(grid, (l) => l.snap && ["squares", "dots", "isometric"].includes(l.kind))`
    - `export function cellAt(l: CellLattice, x: number, y: number): Cell`
    - `export function cellsAlong(l: CellLattice, a: Pt, b: Pt): Cell[]` (échantillons au tiers du plus petit côté, bouts compris, sans doublon, dans l'ordre)
    - `export function cellStep(l: CellLattice, c: Cell, dir: Dir, n: number): Cell` (centre décalé de `n` pas : rect `sx`/`sy` ; tri `s·√3/2` en x, `s` en y ; puis `cellAt`)
    - `export function cellOfRing(l: CellLattice, ring: readonly number[]): Cell | null`
    - `export function cellCenter(c: Cell): Pt` ; `export function sameRing(a: readonly number[], b: readonly number[], eps: number): boolean` (même nombre de sommets ; chaque sommet de `a` à moins de `eps` d'un sommet de `b`, ordre et sens libres)
- Réutilise : `apps/web/src/engine/tools/grid-walk.ts:30-61` (`pitchOf` privé, `latticeOf`) — `finestLevel(grid, keep)` exporté, `latticeOf` réécrit dessus.
- Réutilise : `grid-walk.ts` — `near`, `Dir`, `Pt`, constante √3/2 (aucune géométrie de nœud recopiée).

**Géométrie exacte (piège : triangle isométrique) :** base du cœur `b1 = (s·√3/2, s/2)`, `b2 = (0, s)` depuis
`(ox, oy)` (`grid.rs:256-290`). Pour (x, y) : `a = (x − ox)/h` (h = s·√3/2), `b = (y − oy − a·s/2)/s`, `u = ⌊a⌋`,
`v = ⌊b⌋`, `k = (a − u) + (b − v) < 1 ? 0 : 1`. `node(u, v) = [ox + u·h, oy + u·s/2 + v·s]`. `k = 0` : anneau
`node(u,v), node(u+1,v), node(u,v+1)` ; `k = 1` : `node(u+1,v), node(u+1,v+1), node(u,v+1)`. Rectangle :
`i = ⌊(x − ox)/sx⌋`, `j = ⌊(y − oy)/sy⌋`, anneau `[x0,y0, x1,y0, x1,y1, x0,y1]`.

**Test rouge** (`grid-cells.test.ts`) :

```ts
import { describe, expect, it } from "vitest";
import type { GridView } from "../../core/api";
import { cellAt, cellCenter, cellLatticeOf, cellOfRing, cellStep, cellsAlong, sameRing } from "./grid-cells";
import { finestLevel, latticeOf } from "./grid-walk";

const level = (kind: string, s: number, snap = true) => ({ kind, spacingX: s, spacingY: s, originX: 0, originY: 0, color: "#cccccc", line: "solid", lineWidth: 1, snap, visible: true });
const grid = (...levels: ReturnType<typeof level>[]): GridView => ({ visible: true, snap: true, above: false, levels });
const H = Math.sqrt(3) / 2;

describe("cases de la grille (OG73, D7)", () => {
  it("carreaux : case (1, 2) de 40, anneau de 4 sommets", () => {
    const l = cellLatticeOf(grid(level("squares", 40)))!;
    expect(cellAt(l, 50, 90)).toEqual({ key: "r:1:2", ring: [40, 80, 80, 80, 80, 120, 40, 120] });
  });
  it("pointé : le carré entre quatre points", () => {
    expect(cellAt(cellLatticeOf(grid(level("dots", 50)))!, 60, 10).key).toBe("r:1:0");
  });
  it("isométrique : deux triangles par maille, sommets sur les nœuds du cœur", () => {
    const l = cellLatticeOf(grid(level("isometric", 40)))!;
    const a = cellAt(l, 40 * H * 0.25, 10);
    const b = cellAt(l, 40 * H * 0.9, 38);
    expect(a.key).toBe("t:0:0:0");
    expect(a.ring).toEqual([0, 0, 40 * H, 20, 0, 40]);
    expect(b.key).toBe("t:0:0:1");
    expect(b.ring.length).toBe(6);
  });
  it("Seyès, lignes, portée, type inconnu, niveau non aimanté : aucune case", () => {
    for (const k of ["seyes", "lines", "music", "axes"]) expect(cellLatticeOf(grid(level(k, 40)))).toBeNull();
    expect(cellLatticeOf(grid(level("squares", 40, false)))).toBeNull();
    expect(cellLatticeOf(null)).toBeNull();
  });
  it("niveau le plus fin parmi les aimantés de type à cases", () => {
    expect(cellLatticeOf(grid(level("squares", 40), level("squares", 10)))).toMatchObject({ sx: 10 });
  });
  it("glisser : cases traversées, sans doublon, dans l'ordre", () => {
    const l = cellLatticeOf(grid(level("squares", 40)))!;
    expect(cellsAlong(l, [10, 10], [150, 10]).map((c) => c.key)).toEqual(["r:0:0", "r:1:0", "r:2:0", "r:3:0"]);
  });
  it("clavier : une case à droite, cinq en bas ; isométrique : centre décalé d'une colonne", () => {
    const l = cellLatticeOf(grid(level("squares", 40)))!;
    const c = cellAt(l, 10, 10);
    expect(cellStep(l, c, "right", 1).key).toBe("r:1:0");
    expect(cellStep(l, c, "down", 5).key).toBe("r:0:5");
    const t = cellLatticeOf(grid(level("isometric", 40)))!;
    const c0 = cellAt(t, 5, 10);
    expect(cellCenter(cellStep(t, c0, "right", 1))[0]).toBeCloseTo(cellCenter(c0)[0] + 40 * H, 6);
  });
  it("anneau relu (f32, ordre inversé) : reconnu ; autre case : non", () => {
    const l = cellLatticeOf(grid(level("squares", 40)))!;
    const ring = cellAt(l, 50, 90).ring;
    const f32 = [...new Float32Array([40, 120, 80, 120, 80, 80, 40, 80])];
    expect(sameRing(ring, f32, 0.04)).toBe(true);
    expect(cellOfRing(l, f32)?.key).toBe("r:1:2");
    expect(cellOfRing(l, [0, 0, 40, 0, 40, 40])).toBeNull();
  });
  it("finestLevel ne lit pas grid.snap ; latticeOf inchangé", () => {
    const g = { ...grid(level("squares", 40)), snap: false };
    expect(finestLevel(g, (x) => x.visible)?.spacingX).toBe(40);
    expect(latticeOf(g)).toBeNull();
  });
});
```

**Commande bornée :** `cd /home/adminjd/projets/roomboard-wt/og73-grille-classe && pnpm --filter @roomboard/web exec vitest run src/engine/tools/grid-cells.test.ts src/engine/tools/grid-walk.test.ts src/engine/tools/trace.test.ts 2>&1 | tail -15` — rouge d'abord ; puis `grid-cells.test.ts` ≥ 8 tests, `grid-walk.test.ts` et `trace.test.ts` verts, 0 échec.

**Contraintes (recopiées) :**
- Worktree `/home/adminjd/projets/roomboard-wt/og73-grille-classe` ; toute commande commence par `cd` dans ce dossier.
- Tests bornés ; jamais `pnpm -r test` ni `scripts/verifier.sh`. TDD : rouge d'abord.
- Module pur : aucune lecture du cœur ; le nœud visé reste celui du cœur ailleurs (`magnetPoint`).
- Commits en anglais, auteur `jejeasterix <jejeasterix@users.noreply.github.com>`, terminés par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

**Interdits :** `git add -A`, `git add .`, `git commit -a`, tout `--force` ; aucun seuil relevé, aucun test désactivé ou
sauté ; ne pas toucher au fichier d'état ni au plan ; relecteurs au premier plan (`run_in_background: false`).

**Terminé quand :** commande verte, commit `feat(web): grid cell geometry (OG73 L1)`, lignes `Réutilisation :` au rapport.

### Tâche T4 — L1 — Ensembles de cases et plan d'un geste (`cell-sets.ts`)
<a id="tache-t4"></a>

**Objectif :** lire les ensembles de cases d'une page et rendre les commandes d'un geste (une par ensemble touché :
`Fill cells` ou `Delete`). Cadrage : D3, D8, D9, D10, D11, D12, H2-2, H2-3, DA-7.

**Fichiers :** `apps/web/src/engine/cell-sets.ts` (neuf), `apps/web/src/engine/cell-sets.test.ts` (neuf).

**Interfaces :**
- Consomme : T2 (`FillTarget` `cells`, `FillData.cells`, `MAX_CELLS`), T3 (`Cell`, `sameRing`).
- Produit :
  - `export interface CellSet { readonly id: string; readonly color: string; readonly rings: readonly (readonly number[])[] }` (couleur telle qu'écrite ; anneaux monde)
  - `export type CellDoc = Pick<CoreDocument, "elementIdsOfKind" | "element" | "fillRings">;`
  - `export function readCellSets(doc: CellDoc, page: string): CellSet[]` (ordre de pile, bas d'abord ; anneaux locaux f32 portés par la `transform`)
  - `export interface CellPlan { readonly commands: readonly Command[]; readonly tooMany: boolean }`
  - `export function planCells(sets: readonly CellSet[], page: string, cells: readonly Cell[], color: string | null, how: "tap" | "paint"): CellPlan`
  - `export const TOO_MANY_CELLS_MESSAGE = "Trop de cases de cette couleur sur cette page";`
- Réutilise : `core/api.ts` `CoreDocument.elementIdsOfKind`, `element`, `fillRings` — lecture sans vue de toute la page (OE23).
- Réutilise : `engine/tools/grid-cells.ts` (T3) — `sameRing(a, b, eps)`, `eps = 1e-3 × plus petit côté de la case`.

**Patron à ne pas reprendre (clé d'agrégation) :** la clé d'un ensemble n'est **pas** la case de la grille du moment
(`Cell.key`) : la grille peut avoir changé, et une symétrique inverse l'ordre des sommets. Une case appartient à un
ensemble si l'un de ses anneaux est `sameRing` à l'anneau de la case. La couleur se compare en minuscules ; on garde celle
qui est écrite pour la réécriture (aucune étape de « recoloriage » de casse).

**Règles exactes :**
- `holder` = premier ensemble (ordre de pile) qui contient la case ; `target(c)` = premier ensemble de la couleur `c`.
- `tap` : « Aucune » (`null`) → retirer de `holder` ; `holder` de même couleur → retirer (vider, D8) ; `holder` d'une autre couleur → retirer, puis ajouter à `target(color)` ; aucun `holder` → ajouter à `target(color)`.
- `paint` : « Aucune » → retirer de `holder` ; `holder` de même couleur → rien (le glisser ne vide jamais, D9) ; autre → retirer puis ajouter ; aucun → ajouter.
- Cases en double dans `cells` : la première seule compte.
- Sortie : par ensemble modifié, `{ type: "Fill", page, target: { kind: "cells", id, rings }, color: set.color }`, ou `{ type: "Delete", ids: [id] }` si vide ; ensemble neuf : `{ … id: null … color }` ; ordre : ensembles existants dans l'ordre de pile, puis le neuf. Un ensemble de plus de `MAX_CELLS` anneaux → `{ commands: [], tooMany: true }`.

**Test rouge** (`cell-sets.test.ts`, fausse liaison + grille carreaux 40) — un test par ligne, tous obligatoires :

```ts
import { describe, expect, it } from "vitest";
import { MAX_CELLS, type Command } from "../core/api";
import { fakeCore } from "../core/fake-core";
import { cellAt, cellLatticeOf } from "./tools/grid-cells";
import { planCells, readCellSets, type CellSet } from "./cell-sets";

const L = cellLatticeOf({ visible: true, snap: true, above: false, levels: [{ kind: "squares", spacingX: 40, spacingY: 40, originX: 0, originY: 0, color: "#ccc", line: "solid", lineWidth: 1, snap: true, visible: true }] })!;
const c = (i: number, j: number) => cellAt(L, i * 40 + 5, j * 40 + 5);
const set = (id: string, color: string, ...cs: ReturnType<typeof c>[]): CellSet => ({ id, color, rings: cs.map((x) => x.ring) });
const fill = (id: string | null, color: string, ...cs: ReturnType<typeof c>[]): Command => ({ type: "Fill", page: "p", target: { kind: "cells", id, rings: cs.map((x) => x.ring) }, color });

describe("ensembles de cases (OG73, D8 à D12)", () => {
  it("toucher une case vide sans ensemble : ensemble neuf de la couleur", () => {
    expect(planCells([], "p", [c(0, 0)], "#dc2626", "tap")).toEqual({ commands: [fill(null, "#dc2626", c(0, 0))], tooMany: false });
  });
  it("toucher une case vide : ajoutée au premier ensemble de la couleur (casse ignorée)", () => {
    expect(planCells([set("a", "#DC2626", c(0, 0))], "p", [c(1, 0)], "#dc2626", "tap").commands).toEqual([fill("a", "#DC2626", c(0, 0), c(1, 0))]);
  });
  it("toucher une case de même couleur : vidée ; dernière case : Delete", () => {
    expect(planCells([set("a", "#dc2626", c(0, 0), c(1, 0))], "p", [c(1, 0)], "#dc2626", "tap").commands).toEqual([fill("a", "#dc2626", c(0, 0))]);
    expect(planCells([set("a", "#dc2626", c(0, 0))], "p", [c(0, 0)], "#dc2626", "tap").commands).toEqual([{ type: "Delete", ids: ["a"] }]);
  });
  it("toucher une case d'une autre couleur : retirée de son ensemble, ajoutée à celui de la couleur courante", () => {
    const plan = planCells([set("a", "#dc2626", c(0, 0), c(1, 0)), set("b", "#1d4ed8", c(5, 5))], "p", [c(0, 0)], "#1d4ed8", "tap");
    expect(plan.commands).toEqual([fill("a", "#dc2626", c(1, 0)), fill("b", "#1d4ed8", c(5, 5), c(0, 0))]);
  });
  it("« Aucune » : vide la case touchée ou glissée", () => {
    expect(planCells([set("a", "#dc2626", c(0, 0), c(1, 0))], "p", [c(0, 0), c(1, 0)], null, "paint").commands).toEqual([{ type: "Delete", ids: ["a"] }]);
  });
  it("glisser : ne vide jamais une case de même couleur ; doublons ignorés", () => {
    expect(planCells([set("a", "#dc2626", c(0, 0))], "p", [c(0, 0), c(1, 0), c(1, 0)], "#dc2626", "paint").commands).toEqual([fill("a", "#dc2626", c(0, 0), c(1, 0))]);
  });
  it("deux ensembles rouges (copie) : on ajoute au premier, on retire de celui qui contient la case (H2-2)", () => {
    const plan = planCells([set("a", "#dc2626", c(0, 0)), set("b", "#dc2626", c(3, 3))], "p", [c(3, 3), c(6, 6)], "#dc2626", "tap");
    // (3, 3) est vidée de b (même couleur, toucher) ; (6, 6) n'a pas de holder : ajoutée au premier rouge, a.
    expect(plan.commands).toEqual([fill("a", "#dc2626", c(0, 0), c(6, 6)), { type: "Delete", ids: ["b"] }]);
  });
  it("anneau inversé (symétrique) et relu en f32 : la case est reconnue", () => {
    const rev = [...c(0, 0).ring].reduceRight<number[]>((acc, _, i, r) => (i % 2 === 0 ? [...acc, r[i]!, r[i + 1]!] : acc), []);
    const f32 = [...new Float32Array(rev)].map((v) => v + 1e-4);
    expect(planCells([{ id: "a", color: "#dc2626", rings: [f32] }], "p", [c(0, 0)], "#dc2626", "tap").commands).toEqual([{ type: "Delete", ids: ["a"] }]);
  });
  it("plafond MAX_CELLS : aucune commande, tooMany", () => {
    const big = { id: "a", color: "#dc2626", rings: Array.from({ length: MAX_CELLS }, (_, k) => c(k % 128, Math.floor(k / 128)).ring) };
    expect(planCells([big], "p", [c(500, 500)], "#dc2626", "tap")).toEqual({ commands: [], tooMany: true });
  });
  it("readCellSets : ensembles cells de la page en monde, zones C8 et autres éléments ignorés", () => {
    const d = fakeCore.blank();
    const p = d.pageIds()[0] ?? "";
    d.apply({ type: "AddShape", page: p, shape: "rect", x0: 0, y0: 0, x1: 10, y1: 10, style: { color: "#000000", width: 2 }, fill: null });
    const id = d.apply({ type: "Fill", page: p, target: { kind: "cells", id: null, rings: [c(2, 1).ring] }, color: "#dc2626" }).ids[0] ?? "";
    const sets = readCellSets(d, p);
    expect(sets.map((s) => [s.id, s.color, s.rings.length])).toEqual([[id, "#dc2626", 1]]);
    expect(sets[0]!.rings[0]).toEqual([...c(2, 1).ring]);
  });
});
```

(Ordre des commandes : ensembles existants dans l'ordre de pile — `a` puis `b` —, puis l'ensemble neuf.)

**Commande bornée :** `cd /home/adminjd/projets/roomboard-wt/og73-grille-classe && pnpm --filter @roomboard/web exec vitest run src/engine/cell-sets.test.ts 2>&1 | tail -15` — rouge, puis ≥ 10 tests, 0 échec.

**Contraintes (recopiées) :**
- Worktree `/home/adminjd/projets/roomboard-wt/og73-grille-classe` ; toute commande commence par `cd` dans ce dossier.
- Tests bornés ; jamais `pnpm -r test` ni `scripts/verifier.sh`. TDD : rouge d'abord. Une étape par geste (les commandes rendues sont jouées ensemble par `runAll`).
- Texte visible exact : « Trop de cases de cette couleur sur cette page » ; vocabulaire OH6.
- Commits en anglais, auteur `jejeasterix <jejeasterix@users.noreply.github.com>`, terminés par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

**Interdits :** `git add -A`, `git add .`, `git commit -a`, tout `--force` ; aucun seuil relevé, aucun test désactivé ou
sauté ; ne pas toucher au fichier d'état ni au plan ; relecteurs au premier plan (`run_in_background: false`).

**Terminé quand :** commande verte, commit `feat(web): cell sets and gesture plan (OG73 L1)`, lignes `Réutilisation :`.

### Tâche T5 — L1 — Rendu : cases sous la grille, aperçu et curseur de case
<a id="tache-t5"></a>

**Objectif :** les `fill` `cells` se peignent avant les lignes de la grille et avant tous les autres éléments, quel que
soit leur rang, à l'écran comme à l'export ; le calque d'édition montre les cases visées pendant le geste et le curseur de
case. Cadrage : D9, D13, D14, effets de bord 7, H1-2.

**Fichiers :** `apps/web/src/engine/render/canvas2d.ts`, `overlay.ts`, `canvas2d.test.ts`, `overlay.test.ts`, `record-ctx.test.ts`.

**Interfaces :**
- Consomme : T2 (`FillData.cells`, cible `cells` dans la fausse liaison).
- Produit : `EditOverlay.cells?: { readonly color: string | null; readonly rings: readonly (readonly number[])[]; readonly cursor: readonly number[] | null }` ; `mergeOverlays` garde le premier `cells` ; `isEmptyOverlay` faux s'il est présent.
- Réutilise : `render/canvas2d.ts:1054-1074` (`pathOf`, `traceRings`) — la passe sous la grille appelle `paintElement` pour les `fill` `cells`.
- Réutilise : `render/overlay.ts:37-86` — `EditOverlay` étendu de `cells`.
- Réutilise : `engine/render/record-ctx.test.ts:132` — `paintContent` sur `RecordingContext`.
- Réutilise : `render/trace-paint.ts` — `TRACE_RING_COLOR` pour le contour du curseur de case.

**Comportement :** `drawScene` et `paintContent` lisent une fois les vues (`[id, el]`), peignent d'abord les `fill` dont
`el.fill.cells === true` (hors `hidden`), puis la grille du dessous, puis les autres éléments (les cases sautées). Aperçu
(`paintOverlayContent`) : chaque anneau de `o.cells.rings` rempli de `color` à `globalAlpha = 0.5` (« Aucune » : contour
en tirets `[4px, 4px]` de `SELECTION_COLOR`) ; curseur (`paintOverlayChrome`) : contour de l'anneau `cursor`, 2 px écran,
`TRACE_RING_COLOR`. Méthodes seules : `beginPath`, `moveTo`, `lineTo`, `closePath`, `fill`, `stroke`, `save`, `restore`,
`setLineDash`.

**Test rouge :**

```ts
// canvas2d.test.ts, describe « Canvas2DRenderer — grille (C9) »
  it("OG73 (D13) : cases coloriées avant la grille et avant les formes, même remontées au sommet ; zone C8 : à son rang", () => {
    const doc = fakeCore.blank();
    const p = doc.pageIds()[0] ?? "";
    const rect = doc.apply({ type: "AddShape", page: p, shape: "rect", x0: 100, y0: 100, x1: 200, y1: 200, style: { color: "#000000", width: 4 }, fill: null }).ids[0] ?? "";
    const cells = doc.apply({ type: "Fill", page: p, target: { kind: "cells", id: null, rings: [[120, 120, 160, 120, 160, 160, 120, 160]] }, color: "#dc2626" }).ids[0] ?? "";
    doc.apply({ type: "Restack", ids: [cells], to: 1 });
    doc.apply({ type: "SetGrid", page: p, grid: gridOf([gridLevel("squares", 40, "#7b68ee")]) });
    const scene = new FakeCtx();
    const r = new Canvas2DRenderer(asCtx(scene), null, doc, { makePath: () => new FakePath() as unknown as Path2D });
    r.resize(800, 600, 1);
    r.drawScene({ id: p, elementIds: doc.elementIds(p) }, IDENTITY, new Set());
    const log = scene.log.filter((l) => l === "fill #dc2626" || l.startsWith("stroke"));
    expect(log).toEqual(["fill #dc2626", "stroke #7b68ee 1", "stroke #000000 4"]);
    expect(doc.elementIds(p)).toEqual([rect, cells]);
  });
  it("OG73 (D13) : export (paintContent) : même ordre", () => { /* même document, paintContent sur FakeCtx ; même ordre attendu */ });
  it("OG73 (D9, D14) : aperçu des cases visées et curseur de case peints dans le calque d'édition", () => {
    /* drawScene avec overlay { ...EMPTY_OVERLAY, cells: { color: "#16a34a", rings: [[0,0,40,0,40,40,0,40]], cursor: [40,0,80,0,80,40,40,40] } } :
       scene.log contient "fill #16a34a" puis "stroke #6044EB 2" (TRACE_RING_COLOR, 2 px à zoom 1) */
  });
// overlay.test.ts
  it("OG73 : mergeOverlays garde cells ; isEmptyOverlay faux avec cells", () => {
    const cells = { color: "#dc2626", rings: [[0, 0, 1, 0, 1, 1]], cursor: null };
    expect(mergeOverlays([EMPTY_OVERLAY, { ...EMPTY_OVERLAY, cells }]).cells).toEqual(cells);
    expect(isEmptyOverlay({ ...EMPTY_OVERLAY, cells })).toBe(false);
  });
// record-ctx.test.ts (patron de :132)
  it("OG73 : paintContent d'une page avec grille et cases coloriées : enregistré sans méthode manquante", () => {
    /* fakeCore, SetGrid carreaux 40, Fill cells de 2 anneaux ; paintContent sur rec() comme à :132 ; l.drawn[0] ≥ 1, aucune levée */
  });
```

**Commande bornée :** `cd /home/adminjd/projets/roomboard-wt/og73-grille-classe && pnpm --filter @roomboard/web exec vitest run src/engine/render/canvas2d.test.ts src/engine/render/overlay.test.ts src/engine/render/record-ctx.test.ts 2>&1 | tail -15` — rouge, puis tout vert (anciens tests compris, dont « ordre des couches (G11) »), `-t "OG73"` ≥ 5.

**Contraintes (recopiées) :**
- Worktree `/home/adminjd/projets/roomboard-wt/og73-grille-classe` ; toute commande commence par `cd` dans ce dossier.
- Tests bornés ; jamais `pnpm -r test` ni `scripts/verifier.sh`. TDD : rouge d'abord.
- Netteté (§ 10 du design) : traits du calque en px d'écran ; aucun texte sur le canevas.
- Commits en anglais, auteur `jejeasterix <jejeasterix@users.noreply.github.com>`, terminés par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

**Interdits :** `git add -A`, `git add .`, `git commit -a`, tout `--force` ; aucun seuil relevé, aucun test désactivé ou
sauté ; ne pas toucher au fichier d'état ni au plan ; relecteurs au premier plan (`run_in_background: false`).

**Terminé quand :** commande verte, commit `feat(web): paint cell sets under the grid, cell preview overlay (OG73 L1)`, lignes `Réutilisation :`.

### Tâche T6 — L1 — Outil Pot en mode cases (toucher, glisser, clavier, une étape)
<a id="tache-t6"></a>

**Objectif :** sur une page aimantée à réseau de cases, le Pot colorie la case touchée, les cases glissées, et au clavier
la case du curseur ; une étape par geste ; ailleurs, rien ne change. Cadrage : D6, D8, D9, D10, D12, D14, D15, H1-1,
H2-12, effet de bord 1, S1, S2.

**Fichiers :** `apps/web/src/engine/tools/fill.ts`, `fill.test.ts`, `apps/web/src/engine/tools/tool.ts`,
`apps/web/src/engine/fill-target.ts`, `apps/web/src/app/image-fill.ts`, `image-fill.test.ts`,
`apps/web/src/app/board-session.ts`, `apps/web/src/engine/engine.ts`, `engine.test.ts`.

**Interfaces :**
- Consomme : T3 (`cellLatticeOf`, `cellAt`, `cellsAlong`, `cellStep`, `cellCenter`), T4 (`readCellSets`, `planCells`, `TOO_MANY_CELLS_MESSAGE`), T5 (`EditOverlay.cells`).
- Produit :
  - `tool.ts` : `export interface FillTool extends GestureTool { key(e: KeyLike): boolean }` ; `ToolContext.notice?(message: string): void` (message dans `#etat`).
  - `fill-target.ts` : `export type FillRequest = { readonly command: Command } | { readonly commands: readonly Command[] } | ImageFillRequest;`
  - `fill.ts` : `FillToolQueue.submit(r: FillRequest, run: (c: Command) => Change | null, runAll?: (cs: readonly Command[]) => Change | null): void` ; `createFillTool(ctx, color, measure, queue?): FillTool`.
  - `image-fill.ts` : `FillQueue.submit(r, run, runAll?)` ; `isImage = (r) => "seed" in r` ; `{ commands }` joué par `runAll`, dans l'ordre de la file.
  - `engine.ts` : `ToolFactories.fill?(…): FillTool` ; repli inerte `{ ...inertTool(), key: () => false }` ; dans `key(e)`, juste après la ligne du Tracé : `if (tool === "fill" && fillTool.key(e)) return true;` ; `ctx.notice = (m) => { error = m; emit(); }`.
- Réutilise : `apps/web/src/engine/tools/magnet.ts:14-21` — `magnetOn(ctx)` (condition a de D6), `magnetPoint` non utilisé ici.
- Réutilise : `apps/web/src/engine/fill-target.ts:93-117` — `fillCommand(...)` inchangé hors mode cases.
- Réutilise : `apps/web/src/engine/tools/fill.ts:29-56` — `createFillTool(ctx, color, measure, queue?)` étendu (mode cases, `key(e)`).
- Réutilise : `apps/web/src/app/image-fill.ts` (`FillRequest`, `fill-target.ts:35`) — `{ commands }` joué par `runAll`.
- Réutilise : `apps/web/src/engine/engine.ts:859-875`, `tool.ts:18-20` — `ctx.runAll(cmds)` (une étape).
- Réutilise : `apps/web/src/engine/tools/table.ts:141-143` — `HOLD_SLOP` (8 px au doigt) ; `shape.ts` `MIN_SHAPE_PX` (souris, stylet).
- Réutilise : `engine/tools/trace.ts` `CURSOR_HOME_PX` ; `engine/input/keys.ts` `nudgeKey`, `isPanKey`, `inControl`, `editAction` (inchangés).

**Comportement :**
- Mode cases au `begin` si (a) `magnetOn(ctx)`, (b) `cellLatticeOf(ctx.doc.page(page)?.grid)` non nul, (c) `ctx.doc.hitTest(page, x, y, FILL_HIT_TOL_PX / zoom)` nul ou un `fill` `cells`. Le réseau est lu au contact et gardé pour le geste. Sinon : chemin d'avant (`fillCommand`, file), à l'identique.
- Contact : `slop = pointerType === "touch" ? HOLD_SLOP : MIN_SHAPE_PX` (px écran) ; `extend` ajoute `cellsAlong(dernier point, point)` une fois le seuil franchi ; Page : une case dont `cellCenter` sort de `pageFrame(page)` est écartée.
- `close("end")` : `how = moved ≥ slop ? "paint" : "tap"` ; `plan = planCells(readCellSets(doc, page), page, how === "tap" ? [première case] : cases, color(), how)` ; `tooMany` → `ctx.notice?.(TOO_MANY_CELLS_MESSAGE)` ; sinon commandes non vides → `queue.submit({ commands }, run, runAll)` (sans file : `ctx.runAll?.(commands)`). `cancel`/`abort` : rien.
- `live()` : pendant le contact, `overlay.cells = { color: color(), rings: cases visées, cursor }` ; curseur montré seul hors contact.
- `key(e)` : si `!magnetOn(ctx)` ou pas de réseau → `false`. Flèche (`nudgeKey`) : curseur caché → montré à la dernière case, sinon à `cellAt` de `screenToWorld(camera, CURSOR_HOME_PX)` ; montré → `cellStep(…, dir, |dx|+|dy|)` (Maj : 5). Espace (`isPanKey`) : seulement curseur montré et cible hors contrôle → toucher (plan `tap`, une étape). Échap (`editAction === "escape"`) : cache le curseur (vrai), sinon faux. Le premier `begin` cache le curseur.

**Test rouge** (`fill.test.ts`, nouveau `describe("OG73 Pot en mode cases")`, `setup` étendu : `SetGrid` carreaux 40 aimantés, caméra zoom 1 sans décalage, `runAll` qui applique en lot et compte les lots, `pointerType`, `alt`) — chaque titre est un test :
1. « aimant allumé, toucher le vide : une case de la couleur, une étape (un lot de 1 commande Fill cells) »
2. « toucher une case de même couleur : vidée (Delete) »
3. « glisser au doigt sur 4 cases : un seul lot, 4 anneaux » (au doigt : 7 px de mouvement = toucher ; 9 px = glisser)
4. « souris : 5 px = glisser (MIN_SHAPE_PX) »
5. « aimant coupé (grid.snap faux) : Fill zone, comme avant » ; « Alt tenue : Fill zone »
6. « page Seyès aimantée : Fill zone, comme avant »
7. « forme au-dessus des cases : Fill inside de la forme (la forme garde la priorité) »
8. « cancel et abort : rien »
9. « clavier : → montre le curseur, → → avance de deux cases, Espace colorie, Espace revide ; Échap cache ; sans réseau : aucune touche prise »
10. « trop de cases : aucune commande, notice « Trop de cases de cette couleur sur cette page » »
11. « avec file : submit reçoit { commands } et runAll »

`image-fill.test.ts` : « OG73 : { commands } joué par runAll, après une image en cours, dans l'ordre des clics » (patron des
tests d'ordre B13 du fichier). `engine.test.ts` : « OG73 Pot : flèche puis Espace jouent la case avant l'espace de
déplacement ; Pot inerte : Espace reste l'espace tenu ».

Exemple de forme attendue (test 1) :

```ts
  it("OG73 : aimant allumé, toucher le vide : une case de la couleur, une étape", () => {
    const s = cellSetup();
    s.tool.begin(1, [at(50, 90)]);
    s.tool.close(1, "end");
    expect(s.lots).toEqual([[{ type: "Fill", page: s.page, target: { kind: "cells", id: null, rings: [[40, 80, 80, 80, 80, 120, 40, 120]] }, color: "#facc15" }]]);
    expect(s.doc.elementIds(s.page)).toHaveLength(2);
  });
```

**Commande bornée :** `cd /home/adminjd/projets/roomboard-wt/og73-grille-classe && pnpm --filter @roomboard/web exec vitest run src/engine/tools/fill.test.ts src/app/image-fill.test.ts src/engine/engine.test.ts 2>&1 | tail -15` — rouge, puis tout vert, `-t "OG73"` ≥ 13 ; `src/app/zone-marks.test.ts` et `src/engine/fill-target.test.ts` (s'il existe) verts.

**Contraintes (recopiées) :**
- Worktree `/home/adminjd/projets/roomboard-wt/og73-grille-classe` ; toute commande commence par `cd` dans ce dossier.
- Tests bornés ; jamais `pnpm -r test` ni `scripts/verifier.sh`. TDD : rouge d'abord. Une étape par geste (`runAll`), aucune étape sans effet.
- Tactile d'abord : seuils 8 px au doigt, 4 px souris et stylet ; équivalent clavier (flèches, Espace, Échap).
- Hors mode cases, le Pot se comporte exactement comme avant (essais C6a, C6b, C8 verts sans réécriture).
- Texte visible exact : « Trop de cases de cette couleur sur cette page ».
- Commits en anglais, auteur `jejeasterix <jejeasterix@users.noreply.github.com>`, terminés par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

**Interdits :** `git add -A`, `git add .`, `git commit -a`, tout `--force` ; aucun seuil relevé, aucun test désactivé ou
sauté ; ne pas toucher au fichier d'état ni au plan ; relecteurs au premier plan (`run_in_background: false`).

**Terminé quand :** commande verte, commit `feat(web): paint bucket colours grid cells (OG73 L1)`, lignes `Réutilisation :`.

### Tâche T7 — L1 — Barre (Aimant du Pot), Calques, Aide, retour du focus (D40)
<a id="tache-t7"></a>

**Objectif :** l'Aimant entre dans la rangée du Pot ; Calques nomme « Cases coloriées » ; `data-zones` ne compte pas les
cases ; l'Aide reçoit la table `GRID_GESTURES` (« Outils de la grille ») ; choisir le Pot met le focus sur la scène, et un
contact sur la scène y ramène un focus resté sur un bouton. Cadrage : D6, D36, D40, H1-10, H2-11, effets de bord 6, 12, 15.

**Fichiers :** `apps/web/src/ui/Toolbar.tsx`, `Toolbar.test.tsx`, `apps/web/src/app/layer-list.ts`, `layer-list.test.ts`,
`apps/web/src/app/zone-marks.ts`, `zone-marks.test.ts`, `apps/web/src/ui/shortcuts.ts`, `HelpPanel.tsx`,
`apps/web/src/ui/grid-gestures.test.ts` (neuf), `apps/web/src/ui/stage-focus.ts` (neuf), `stage-focus.test.ts` (neuf),
`apps/web/src/ui/App.tsx`, `App.test.tsx`.

**Interfaces :**
- Consomme : T2 (`FillData.cells`).
- Produit :
  - `shortcuts.ts` : `export interface GridGesture { readonly id: string; readonly label: string; readonly touch: string; readonly keys: string }` ; `export const GRID_GESTURES: readonly GridGesture[]` — L1 : `{ id: "fill-cells", label: "Colorier des cases", touch: "Pot sur la grille, aimant allumé : toucher ou glisser sur les cases", keys: "Flèches pour choisir la case, puis Espace" }`. `SHORTCUTS` inchangé.
  - `HelpPanel.tsx` : section `<div class="rb-help-group" data-grid-gestures>` titrée « Outils de la grille », une ligne `<li data-gesture-id={g.id}>` par entrée (libellé, geste au doigt, touches) ; **jamais** `data-group` ni `data-shortcut-id` (le test existant compte ces attributs).
  - `stage-focus.ts` : `export function focusStage(stages: HTMLElement): void` (pose `tabIndex = -1` s'il manque, `focus({ preventScroll: true })`) ; `export function watchStageFocus(stages: HTMLElement): () => void` (au `pointerdown` en capture sur `stages`, si `document.activeElement` est hors de `stages`, `focusStage` ; rend la fonction qui retire l'écoute) ; `export const FOCUS_TOOLS: ReadonlySet<string> = new Set(["fill", "point"])`.
  - `App.tsx` : `host.setTool = (tool, preset) => { pick().setTool(tool, preset); if (FOCUS_TOOLS.has(tool)) focusStage(props.stages); }` ; `onMount(() => onCleanup(watchStageFocus(props.stages)))`.
  - `layer-list.ts` : `labelOf` rend « Cases coloriées » pour un `fill` `cells`, « Zone remplie » sinon. `zone-marks.ts` : le compte filtre `element(id)?.kind === "fill" && element.fill.cells !== true` (le type `ZoneDoc.element` est élargi à `{ kind: string; fill?: { cells?: true } } | null`).
  - `Toolbar.tsx` : `MAGNET_TOOLS` reçoit `"fill"`.
- Réutilise : `ui/App.tsx:225-236` — patron `stages.tabIndex = -1 ; stages.focus()`.
- Réutilise : `app/layer-list.ts:31-38`, `app/zone-marks.ts:63` — `KIND_LABELS` / `labelOf` ; filtre `cells`.
- Réutilise : `ui/Toolbar.tsx:309-311` — `MAGNET_TOOLS`, `MagnetRow` (aucun bouton neuf).
- Réutilise : `ui/shortcuts.ts:5-40`, `ui/HelpPanel.tsx:2-9` — table neuve `GRID_GESTURES` à côté de `SHORTCUTS`, montrée par `HelpPanel`.
- Réutilise : `apps/web/src/vocabulaire.test.ts`, `vocabulaire-interdit.json` — essai tel quel.

**Test rouge :**

```ts
// grid-gestures.test.ts (neuf, happy-dom)
import { cleanup, render } from "@solidjs/testing-library";
import { afterEach, describe, expect, it } from "vitest";
import { HelpPanel } from "./HelpPanel";
import { GRID_GESTURES, SHORTCUTS } from "./shortcuts";
afterEach(cleanup);
/** Outils du chantier OG73 livrés à ce lot ; L2 à L4 ajoutent leur id ici. */
const EXPECTED = ["fill-cells"];
describe("Aide — outils de la grille (OG73, D36)", () => {
  it("OG73 : une ligne par outil, geste au doigt et touches non vides, ids uniques, hors de SHORTCUTS", () => {
    expect(GRID_GESTURES.map((g) => g.id)).toEqual(EXPECTED);
    for (const g of GRID_GESTURES) expect([g.label, g.touch, g.keys].every((t) => t.trim() !== "")).toBe(true);
    expect(SHORTCUTS.some((s) => EXPECTED.includes(s.id))).toBe(false);
  });
  it("OG73 : HelpPanel montre « Outils de la grille » avec chaque ligne", () => {
    const { container } = render(() => <HelpPanel close={() => undefined} />);
    const box = container.querySelector("[data-grid-gestures]")!;
    expect(box.textContent).toContain("Outils de la grille");
    expect([...box.querySelectorAll("[data-gesture-id]")].map((r) => r.getAttribute("data-gesture-id"))).toEqual(EXPECTED);
    expect(box.textContent).toContain("Colorier des cases");
  });
});
// stage-focus.test.ts (happy-dom) : « OG73 : focusStage pose tabIndex -1 et donne le focus » ;
//   « OG73 : pointerdown sur la scène, focus sur un bouton hors scène : focus sur la scène » ;
//   « OG73 : pointerdown, focus sur une zone de saisie dans la scène : inchangé » ; « OG73 : l'écoute retirée ne fait plus rien ».
// Toolbar.test.tsx : « OG73 (D6) : Pot actif sur une page à grille : bouton Aimant dans la rangée ; sans grille : absent »
//   (setV({ ...VIEW, tool: "fill", magnet: true }) → button[data-magnet] présent ; magnet absent → null).
// layer-list.test.ts : « OG73 : un fill cells s'appelle « Cases coloriées », une zone « Zone remplie » ».
// zone-marks.test.ts : « OG73 : data-zones ne compte pas les ensembles de cases ».
// App.test.tsx : « OG73 (D40) : choisir le Pot dans la barre met le focus sur la scène » —
//   const { container, stages } = renderApp(); document.body.append(stages);
//   click(container.querySelector('button[data-item="fill"]')); expect(document.activeElement).toBe(stages); stages.remove();
```

**Commande bornée :** `cd /home/adminjd/projets/roomboard-wt/og73-grille-classe && pnpm --filter @roomboard/web exec vitest run src/ui/grid-gestures.test.ts src/ui/stage-focus.test.ts src/ui/Toolbar.test.tsx src/app/layer-list.test.ts src/app/zone-marks.test.ts src/ui/App.test.tsx src/ui/HelpPanel.test.tsx src/ui/shortcuts.test.ts src/vocabulaire.test.ts 2>&1 | tail -15` — rouge, puis tout vert, `-t "OG73"` ≥ 10.

**Contraintes (recopiées) :**
- Worktree `/home/adminjd/projets/roomboard-wt/og73-grille-classe` ; toute commande commence par `cd` dans ce dossier.
- Tests bornés ; jamais `pnpm -r test` ni `scripts/verifier.sh`. TDD : rouge d'abord.
- Textes visibles exacts (D36) et vocabulaire OH6 ; `shortcuts.test.ts` non modifié ; reconnaisseurs de `keys.ts` inchangés.
- Tactile d'abord, clavier ensuite : Tab et Maj+Tab ramènent à la barre ; une saisie de texte dans la scène garde son focus.
- Commits en anglais, auteur `jejeasterix <jejeasterix@users.noreply.github.com>`, terminés par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

**Interdits :** `git add -A`, `git add .`, `git commit -a`, tout `--force` ; aucun seuil relevé, aucun test désactivé ou
sauté ; ne pas toucher au fichier d'état ni au plan ; relecteurs au premier plan (`run_in_background: false`).

**Terminé quand :** commande verte, commit `feat(web): magnet in the bucket row, cell sets in layers, grid help, stage focus (OG73 L1)`, lignes `Réutilisation :`.

### Tâche T8 — L1 — Preuves : CLI, essai navigateur S1-S2, captures, tailles Wasm, empreinte S6
<a id="tache-t8"></a>

**Objectif :** prouver C2 de bout en bout : CLI (D37), essai navigateur au doigt puis au clavier sans `blur()` (D39) en
1 280 × 900 et 820 × 1 180, branché dans `verifier.sh --e2e`, captures 2x, tailles Wasm avant/après L1 (D38), empreinte S6.
Cadrage : D37, D38, D39, S1, S2, effets de bord 11, 12.

**Fichiers :** `apps/cli/src/formats.ts`, `apps/cli/src/formats.test.ts`, `scripts/essais/cli-essai.mjs`,
`scripts/essais/grille-classe-navigateur.mjs` (neuf), `scripts/verifier.sh`, `scripts/tests/verifier-e2e.test.sh`,
`docs/design/captures/grille-outils-de-classe/` (PNG), `docs/essais/taille-wasm.md`.

**Interfaces :**
- Consomme : T1 à T7 (outil Pot en mode cases, `#etat`, Calques, `GRID_GESTURES`, focus).
- Produit : l'essai `grille-classe-navigateur.mjs` (structure reprise par T11, T16, T20) : `scenario(browser, base, tag, size, tmp)` qui appelle dans l'ordre `s1(ctx)`, `s2(ctx)` ; `ctx = { page, cdp, tag, tmp, node, pitch, key, lire, check, shot }` ; les lots suivants ajoutent `s3`, `s4`, `s5`.
- Réutilise : `apps/cli/src/formats.ts:61`, `scripts/essais/cli-essai.mjs` — notes de `.roomboard`, bloc d'essai.
- Réutilise : `scripts/essais/grille-trace-navigateur.mjs:1-140`, `:288-326` — `main`, `serve`, `newPage`, `path`, `tapButton`, `setGrid` (Créateur), `shot`, `check`, `lire` (patron, **sans** `blur`).
- Réutilise : `scripts/essais/gestes.mjs` — `newPage`, `saved`, `readState`, `useTool`, `press`, `waitAttr`, `tapAt`.
- Réutilise : `apps/web/src/vocabulaire.test.ts` — joué tel quel.

**Comportement :**
- `formats.ts:61` : la 2e note de `.roomboard` reçoit en fin « ; cases coloriées : `fill` `cells: true` (`Fill` cible `cells`) » ; `formats.test.ts:36` mis à jour au mot près.
- `cli-essai.mjs` : bloc « OG73 (L1) » sur le patron du bloc « OG33 » : `run --new --out cases.roomboard` avec `Fill { target: { kind: "cells", id: null, rings: [carré 0-40, carré 40-80] }, color: "#dc2626" }` puis `{ op: "state" }` → un `fill` `cells: true` ; `run cases.roomboard --save` avec réécriture (id lu) à 3 anneaux, `state`, `undo`, `state` → 3 puis 2 ; relecture par `etat(f)` : `cells: true` gardé ; `export cases.roomboard cases.pdf` : code 0, `kind: "pdf"`, stderr vide ; `Fill cells` sans couleur : code 1.
- Essai : grille du Créateur (`Control+Shift+Quote`, `squares`, pas 80, aimant allumé d'office), outil Pot (`data-item="fill"`), couleur rouge par la rangée du Pot. **S1 doigt** : toucher une case (état relu : un `fill` `cells` rouge, 1 anneau), glisser sur 4 cases (`path`), toucher une case rouge (vidée), `Control+z` (le glisser revient en entier), enregistrer et relire : un seul `fill` `cells` rouge, rang 0, cases attendues. **S1 clavier** : `Tab` jusqu'au bouton Pot (boucle de `Tab` qui lit `document.activeElement.dataset.item`, 60 essais au plus), `Enter`, vérifier `document.activeElement` = `main.rb-stages`, `ArrowRight` (curseur), `ArrowRight ×2`, `Space` (colorie), `Space` (revide), relecture. **S2** : Créateur isométrique (pas 80) : toucher → anneau de 3 sommets ; glisser → bande ; flèches puis Espace ; Créateur « dots » : toucher → anneau de 4 sommets ; bouton Aimant de la rangée du Pot (`button[data-magnet]`, cible ≥ 48 px vérifiée par `boundingBox`) coupé, toucher le vide → fond de page rouge (`readState` : aucun nouveau `fill` `cells`). Vocabulaire : textes visibles neufs comparés à la liste. Captures (`--captures`, échelle 2) : `avant-pot-<tag>.png` (grille vide, rangée du Pot), `apres-pot-<tag>.png` (cases coloriées), `apres-iso-<tag>.png`, `aide-<tag>.png` (Aide `?` ouverte, section « Outils de la grille »). Sortie : `grille classe (OG73) : OK`. **Aucun `blur()`.**
- `verifier-e2e.test.sh` : `grep -q "scripts/essais/grille-classe-navigateur.mjs" scripts/verifier.sh || ko "grille-classe-navigateur absent de verifier.sh"` (ajouté **avant** la ligne de `verifier.sh` : rouge). `verifier.sh` : après `echo "grille Tracé OG71 : OK"`, `node scripts/essais/grille-classe-navigateur.mjs` puis `echo "grille classe OG73 : OK"`.
- `taille-wasm.md` : section `## OG73 L1 (cases coloriées, 2026-11-29)`, tableau avant (1 459 713 o / 2 802 323 o) et après (valeurs lues par W), écart, marge au plafond ; empreinte S6 inchangée (ou hash relevé et documenté comme la PR 53 si elle bouge).

**Test rouge :** `bash scripts/tests/verifier-e2e.test.sh` après ajout de la ligne `grep` : `ECHEC : grille-classe-navigateur absent de verifier.sh` ; `node scripts/essais/grille-classe-navigateur.mjs` avant l'essai : `index.html absent` ou ÉCHEC ; `formats.test.ts` mis à jour avant `formats.ts` : rouge.

**Commandes bornées :**
1. W (build Wasm, tailles lues ; marge principale = 1 572 864 − taille ≥ 40 960, sinon arrêt et rapport).
2. `cd /home/adminjd/projets/roomboard-wt/og73-grille-classe && ROOMBOARD_WASM_REQUIRED=1 pnpm --filter @roomboard/web exec vitest run src/engine/zone-s6-banc.test.ts src/vocabulaire.test.ts 2>&1 | tail -8` — vert.
3. `cd /home/adminjd/projets/roomboard-wt/og73-grille-classe && pnpm --filter @roomboard/cli exec vitest run src/formats.test.ts 2>&1 | tail -5 && pnpm --filter @roomboard/cli build 2>&1 | tail -3 && node scripts/essais/cli-essai.mjs 2>&1 | tail -5` — `CLI : OK`, lignes `ok — … OG73` présentes.
4. `cd /home/adminjd/projets/roomboard-wt/og73-grille-classe && pnpm --filter @roomboard/web build 2>&1 | tail -3 && node scripts/essais/grille-classe-navigateur.mjs 2>&1 | tail -30` — `grille classe (OG73) : OK`, lignes `ok — … S1` et `S2` pour `desktop` et `ipad-820`, lignes `Lire :`.
5. `… node scripts/essais/grille-classe-navigateur.mjs --captures 2>&1 | tail -10` — captures listées ; décrire chacune au rapport (cases rouges sous les lignes, rangée du Pot avec l'Aimant).
6. `… node scripts/essais/grille-trace-navigateur.mjs 2>&1 | tail -3 && node scripts/essais/c8-pot-zones-navigateur.mjs 2>&1 | tail -3 && node scripts/essais/c6a-pot-navigateur.mjs 2>&1 | tail -3` — OK (à garder verts).
7. `bash scripts/tests/verifier-e2e.test.sh; echo code=$?` — `code=0`.

**Preuve visuelle :** pas de commande de capture au profil (« Aucune automatique ») : lectures d'abord (`Lire : S1.desktop.cells=…`,
`Lire : S1.desktop.focus=main`), puis les captures 2x décrites.

**Contraintes (recopiées) :**
- Worktree `/home/adminjd/projets/roomboard-wt/og73-grille-classe` ; toute commande commence par `cd` dans ce dossier.
- Cargo par W seulement : `nice -n 19 … -j 2` sous `flock ~/.cache/tmp/roomboard-build-1.lock` (sans `-w`), jamais `CARGO_TARGET_DIR`.
- Preuves bornées ; jamais `scripts/verifier.sh` ni `pnpm -r test` (l'orchestrateur joue `verifier.sh --e2e`). TDD : rouge d'abord.
- Essai au doigt (pointeur `touch`, protocole) puis au clavier (Tab, Entrée, touches), **sans `blur()`** ; 1 280 × 900 et 820 × 1 180 ; cibles ≥ 48 px vérifiées.
- CLI (D15) : `FORMAT_LOTS`, ses tests et `cli-essai.mjs` ; écritures sur fichiers temporaires seulement.
- Taille : aucun plafond ne bouge, jamais `opt-level = "z"`, arrêt si marge < 40 Ko.
- Vocabulaire OH6 ; captures commitées seulement par `--captures` (jamais par `verifier.sh --e2e`).
- Commits en anglais, auteur `jejeasterix <jejeasterix@users.noreply.github.com>`, terminés par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

**Interdits :** `git add -A`, `git add .`, `git commit -a`, tout `--force` ; aucun seuil relevé, aucun test désactivé ou
sauté ; ne pas toucher au fichier d'état ni au plan ; relecteurs au premier plan (`run_in_background: false`).

**Terminé quand :** les preuves 1 à 7 passent, captures commitées, tailles et empreinte au rapport, commit
`test(web): grid class tools browser trial and CLI for cell sets (OG73 L1)`, lignes `Réutilisation :`.

---

## Lot L2 — C6 · Copier en glissant

### Tâche T9 — L2 — Appui long qui arme la copie (Sélection)
<a id="tache-t9"></a>

**Objectif :** outil Sélection, doigt ou stylet : un appui sur un dessin tenu 500 ms à moins de 8 px arme la copie ; un
fantôme se pose sur l'original avec le badge « copie » ; le glisser aimanté pose la copie au relâché, une étape ;
l'original reste. Cadrage : D16, D17, D18, H2-5, H2-8, effet de bord 4, S3.

**Fichiers :** `apps/web/src/engine/tools/select.ts`, `select.test.ts`, `apps/web/src/engine/render/overlay.ts`,
`overlay.test.ts`, `apps/web/src/engine/render/canvas2d.ts`, `canvas2d.test.ts`.

**Interfaces :**
- Consomme : T5 (`EditOverlay` étendu, `mergeOverlays`).
- Produit : `Drag.hold?: ReturnType<typeof setTimeout> | null`, `Drag.armed?: boolean` (privés) ; `EditOverlay.copyBadges?: readonly string[]` (ids dont le badge « copie » se peint, fusionnés aux `dragCopy` dans `drawScene`, sans doublon, jamais à l'export).
- Réutilise : `engine/tools/table.ts:141-143` — `HOLD_MS` (500), `HOLD_SLOP` (8 px écran).
- Réutilise : `engine/tools/select.ts:204-208`, `:423-427` ; `engine.ts:1305-1318` — mode `copy`, `moveDelta` (aimanté par `snapDelta`, Alt brute), `ctx.duplicate(ids, dx, dy, true)`.
- Réutilise : `render/canvas2d.ts:594` — `paintCopyBadges`.
- Réutilise : `engine/tools/line-edit.ts:136-152` — patron du minuteur d'appui long (souris exclue, annulé dès le glisser).

**Comportement :** dans `begin`, branche « `hit !== null` » après `startDrag(…, hasDragCopy(selection) ? "copy" : "move", …)` :
si le mode est `move` et que le pointeur n'est pas la souris (`ctx.pointerType?.() ?? pointerTypeOf(s)` ≠ `"mouse"`), poser
`d.hold = setTimeout(…, HOLD_MS)` qui, si `drag === d`, `d.mode === "move"` et `hypot(d.x − d.x0, d.y − d.y0) × d.zoom < HOLD_SLOP`,
passe `d.mode = "copy"`, `d.armed = true`, `ctx.requestFrame?.()`. `extend` : écart ≥ `HOLD_SLOP` → `clearTimeout`. `close`
et `leave` : `clearTimeout`. `live()` : `armed` → fantômes de la sélection posés même à matrice identité, original peint,
`copyBadges: [...selection]`. Exclus (aucun minuteur) : poignées, poignée « Déplacer », `tap-shade`, rectangle de sélection,
lignes par leurs poignées de bouts. Relâché sans mouvement après l'armement : rien (matrice identité, chemin existant).

**Test rouge** (`select.test.ts`, `describe("OG73 copier en glissant")`, `vi.useFakeTimers()`, `setup` étendu d'un
`pointerType`) — un test par ligne :
1. « doigt : appui tenu 500 ms puis glisser : la copie est posée (duplicate), l'original reste » — `begin` à (150,150), `vi.advanceTimersByTime(500)`, `extend` à (250,150), `close` → un appel `duplicate([a], 100, 0, true)`, `doc.bounds([a])` inchangé.
2. « appui de 499 ms puis glisser : déplacement (Transform), comme avant »
3. « bouger de 8 px avant 500 ms : pas d'armement »
4. « souris : jamais d'armement, même après 2 s »
5. « armé puis relâché sans bouger : rien d'écrit »
6. « à l'armement : fantôme sur l'original, original peint, badge copie (overlay.copyBadges) »
7. « aimant : le delta de la copie est celui de snapDelta » (grille carreaux 50 aimantée, glisser de 120 → copie décalée de 100)

`overlay.test.ts` : « OG73 : copyBadges fusionnés ». `canvas2d.test.ts` : « OG73 badge : copyBadges peint le badge copie
d'un objet sans dragCopy, une seule fois s'il l'a déjà » (compter les appels du badge sur le patron des tests OG23 du
fichier).

**Commande bornée :** `cd /home/adminjd/projets/roomboard-wt/og73-grille-classe && pnpm --filter @roomboard/web exec vitest run src/engine/tools/select.test.ts src/engine/render/overlay.test.ts src/engine/render/canvas2d.test.ts src/engine/tools/table.test.ts src/engine/tools/line-edit.test.ts 2>&1 | tail -15` — rouge, puis tout vert (appuis longs existants du Tableau et de « Modifier les points » compris), `-t "OG73"` ≥ 9.

**Contraintes (recopiées) :**
- Worktree `/home/adminjd/projets/roomboard-wt/og73-grille-classe` ; toute commande commence par `cd` dans ce dossier.
- Tests bornés ; jamais `pnpm -r test` ni `scripts/verifier.sh`. TDD : rouge d'abord. Une étape par geste.
- Tactile d'abord : appui long au doigt et au stylet, seuil 500 ms et 8 px, jamais à la souris (souris : `Ctrl+D` et flèches) ; aucune vibration.
- Commits en anglais, auteur `jejeasterix <jejeasterix@users.noreply.github.com>`, terminés par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

**Interdits :** `git add -A`, `git add .`, `git commit -a`, tout `--force` ; aucun seuil relevé, aucun test désactivé ou
sauté ; ne pas toucher au fichier d'état ni au plan ; relecteurs au premier plan (`run_in_background: false`).

**Terminé quand :** commande verte, commit `feat(web): long press arms a snapped drag copy (OG73 L2)`, lignes `Réutilisation :`.

### Tâche T10 — L2 — `Ctrl+D` et flèches aimantés d'une case
<a id="tache-t10"></a>

**Objectif :** aimant allumé, une flèche déplace la sélection d'une case (Maj : 5), `Ctrl+D` copie une case en diagonale ;
aimant coupé : 1 px / 5 px et (10, 10) comme avant. Cadrage : D19, D20, H1-3, effets de bord 2, 3, S3.

**Fichiers :** `apps/web/src/engine/engine.ts`, `engine.test.ts`, `apps/web/src/ui/shortcuts.ts`, `apps/web/src/ui/grid-gestures.test.ts`.

**Interfaces :**
- Consomme : T6 (`engine.ts` à jour), T7 (`GRID_GESTURES`, `grid-gestures.test.ts`).
- Produit (privés au moteur) : `function cellDelta(ids: readonly string[], dir: Dir, n: number): readonly [number, number] | null` ; `function nudgeKeyStep(k: { dx: number; dy: number }): boolean` ; `GRID_GESTURES` gagne `{ id: "drag-copy", label: "Copier en glissant", touch: "Sélection : appui long sur un dessin, puis glisser", keys: "Ctrl+D, puis les flèches (une case par appui)" }` ; `EXPECTED` de `grid-gestures.test.ts` devient `["fill-cells", "drag-copy"]`. `engine.nudge(dx, dy)` public inchangé.
- Réutilise : `engine/tools/grid-walk.ts:13-16`, `:151-170` — `latticeOf(grid)`, `step(p, dir, l, n, row)`, `Dir` (importer `step as gridStep` : `step` est déjà un nom local de `key`).
- Réutilise : `engine/tools/magnet.ts:14-21` — `magnetOn(ctx)`, `magnetPoint(ctx, page, x, y)` (ancre).
- Réutilise : `engine.ts:619-624`, `:1302-1304` ; `api.ts:528` — `nudge`, `duplicateSelection`, `doc.snapDelta(page, ids, dx, dy)`, `doc.snapBox(ids)`.
- Réutilise : `engine/input/keys.ts:96`, `:273-282` — `objectKey`, `nudgeKey` lus tels quels.

**Patron à ne pas reprendre :** un pas fixe `(sx, 0)` puis `snapDelta`. En isométrique, `(s·√3/2, 0)` tombe à égale
distance de deux nœuds et l'arrondi de `snap_lattice` (`crates/roomboard-core/src/grid.rs:283`) choisit au bruit des
calculs. Le pas brut est `gridStep(ancre, dir, latticeOf(grid), n, row) − ancre`, l'ancre étant le coin haut gauche de la
boîte d'accroche aimanté par `magnetPoint`, `row` gardé tant que la sélection ne change pas (zigzag de `step`, comme le
curseur du Tracé, `engine/tools/trace.ts:325-331`) ; puis `snapDelta`.

```ts
  /** OG73 (D20) : rangée du zigzag isométrique, gardée tant que la sélection ne change pas. */
  let nudgeRow: { readonly key: string; row: number } | null = null;
  const magnetCtx = { doc, page: () => pageId, alt: () => altHeld };
  function cellDelta(ids: readonly string[], dir: Dir, n: number): readonly [number, number] | null {
    if (ids.length === 0 || !magnetOn(magnetCtx)) return null;
    const l = latticeOf(doc.page(pageId)?.grid);
    const box = doc.snapBox(ids);
    if (l === null || box === null) return null;
    const anchor = magnetPoint(magnetCtx, pageId, box.x0, box.y0);
    const key = ids.join(",");
    if (nudgeRow === null || nudgeRow.key !== key) nudgeRow = { key, row: anchor[1] };
    const to = gridStep(anchor, dir, l, n, nudgeRow.row);
    if (dir === "up" || dir === "down" || l.kind !== "nodes-iso") nudgeRow.row = to[1];
    return [to[0] - anchor[0], to[1] - anchor[1]];
  }
  function nudgeKeyStep(k: { dx: number; dy: number }): boolean {
    const ids = selectedBlock();
    const dir: Dir = k.dx < 0 ? "left" : k.dx > 0 ? "right" : k.dy < 0 ? "up" : "down";
    const raw = cellDelta(ids, dir, Math.abs(k.dx) + Math.abs(k.dy));
    if (raw === null) return nudge(k.dx, k.dy);
    const [dx, dy] = doc.snapDelta(pageId, ids, raw[0], raw[1]);
    return nudge(dx, dy);
  }
```

`key(e)` : `nudge(step.dx, step.dy)` devient `nudgeKeyStep(step)`. `duplicateSelection` : aimant allumé → delta « droite
puis bas » (`gridStep(gridStep(ancre, "right", l, 1, ancre[1]), "down", l, 1, …) − ancre`) puis `snapDelta`, sans toucher
`nudgeRow` ; sinon `(10, 10)`.

**Test rouge** (`engine.test.ts`, dans le `describe` de `styleSetup`, grille `SetGrid` carreaux 50 aimantés sur la page) :
1. « OG73 aimant : flèche → une case (50) ; Maj+↓ : cinq cases (250) ; une Transform, une étape chacune »
2. « OG73 aimant : aimant coupé (grid.snap faux) : 1 px et 5 px, comme avant » ; « Alt tenue : 1 px »
3. « OG73 aimant : Ctrl+D aimanté : copie à (+50, +50), choisie, une étape ; aimant coupé : (+10, +10) » (le test « duplicateSelection +10/+10 » existant reste vert)
4. « OG73 aimant : après Ctrl+D, → → déplace la copie de deux cases, coins sur les nœuds »
`grid-gestures.test.ts` : `EXPECTED` mis à jour (rouge tant que la ligne n'existe pas).

**Commande bornée :** `cd /home/adminjd/projets/roomboard-wt/og73-grille-classe && pnpm --filter @roomboard/web exec vitest run src/engine/engine.test.ts src/ui/grid-gestures.test.ts src/ui/shortcuts.test.ts src/ui/HelpPanel.test.tsx 2>&1 | tail -15` — rouge, puis vert, `-t "OG73 aimant"` ≥ 5.

**Contraintes (recopiées) :**
- Worktree `/home/adminjd/projets/roomboard-wt/og73-grille-classe` ; toute commande commence par `cd` dans ce dossier.
- Tests bornés ; jamais `pnpm -r test` ni `scripts/verifier.sh`. TDD : rouge d'abord. Une étape par touche.
- L'aimant est le seul état qui fait suivre la grille (coffre 0337) : aucun réglage caché ; Alt coupe l'aimant.
- Textes visibles exacts (« Copier en glissant ») et vocabulaire OH6 ; `SHORTCUTS` et `shortcuts.test.ts` inchangés.
- Commits en anglais, auteur `jejeasterix <jejeasterix@users.noreply.github.com>`, terminés par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

**Interdits :** `git add -A`, `git add .`, `git commit -a`, tout `--force` ; aucun seuil relevé, aucun test désactivé ou
sauté ; ne pas toucher au fichier d'état ni au plan ; relecteurs au premier plan (`run_in_background: false`).

**Terminé quand :** commande verte, commit `feat(web): snapped arrows and Ctrl+D move one grid cell (OG73 L2)`, lignes `Réutilisation :`.

### Tâche T11 — L2 — Essai navigateur S3 et captures
<a id="tache-t11"></a>

**Objectif :** S3 au doigt (appui long de 650 ms puis glisser de trois cases) puis au clavier (`Ctrl+D`, → →), sans
`blur()`, dans `grille-classe-navigateur.mjs`, et captures. Cadrage : D18, D39, D40, S3.

**Fichiers :** `scripts/essais/gestes.mjs`, `scripts/essais/grille-classe-navigateur.mjs`, `docs/design/captures/grille-outils-de-classe/`.

**Interfaces :**
- Consomme : T8 (structure de l'essai, `ctx`), T9, T10.
- Produit : `export async function touchHoldDrag(page, cdp, from, to, { holdMs = 650, steps = 10 } = {})` dans `gestes.mjs` (touchStart, attente `holdMs`, touchMove interpolés, touchEnd, 400 ms, `frames`) ; `s3(ctx)` dans l'essai.
- Réutilise : `scripts/essais/gestes.mjs:44-66` (`touchDrag`) — `touchHoldDrag` sur ce patron.
- Réutilise : `scripts/essais/grille-trace-navigateur.mjs` — `path()` pour tracer la forme fermée 2 × 2 cases par le Tracé (touche 9 ou rangée « Lignes »).

**Comportement S3 :** forme fermée posée au Tracé ; outil Sélection ; `touchHoldDrag` de son centre à +3 cases → état
relu : deux lignes fermées, l'original à sa place, la copie décalée de 3 cases, ses sommets sur des multiples du pas ;
`Control+z` : la copie part en une étape. Glisser sans appui long (`touchDrag`) : la forme se déplace (un seul élément).
Clavier : le focus est sur la scène depuis le toucher (`document.activeElement` = `main.rb-stages`, D40), `Control+d` →
copie à +1 case en diagonale, `ArrowRight` ×2 → +2 cases, coins sur les nœuds. Captures : `avant-copie-<tag>.png` (appui
armé : fantôme et badge, prise pendant l'appui tenu), `apres-copie-<tag>.png`.

**Test rouge :** ajouter `s3` à l'essai avant de lancer : il échoue sur une construction sans T9/T10 ; avec T9/T10, il
passe. Rouge exigé : lancer l'essai **avant** de reconstruire `apps/web/dist` (construction de T8, sans T9/T10) et voir
`ÉCHEC — … S3`.

**Commandes bornées :**
1. `cd /home/adminjd/projets/roomboard-wt/og73-grille-classe && node scripts/essais/grille-classe-navigateur.mjs 2>&1 | tail -8` (rouge sur l'ancienne construction).
2. `cd /home/adminjd/projets/roomboard-wt/og73-grille-classe && pnpm --filter @roomboard/web build 2>&1 | tail -3 && node scripts/essais/grille-classe-navigateur.mjs 2>&1 | tail -30` — `grille classe (OG73) : OK`, lignes `ok — … S3` pour `desktop` et `ipad-820`.
3. `… node scripts/essais/grille-classe-navigateur.mjs --captures 2>&1 | tail -6` ; décrire les captures.
4. `… node scripts/essais/grille-trace-navigateur.mjs 2>&1 | tail -3 && node scripts/essais/personnalisation-2-retours-navigateur.mjs 2>&1 | tail -3` — OK (« Glisser une copie » d'OG23 et appui long de « Modifier les points » intacts).

**Contraintes (recopiées) :**
- Worktree `/home/adminjd/projets/roomboard-wt/og73-grille-classe` ; toute commande commence par `cd` dans ce dossier.
- Preuves bornées ; jamais `scripts/verifier.sh`. L'essai joue le doigt (protocole tactile) puis le clavier, **sans `blur()`**, en 1 280 × 900 et 820 × 1 180.
- Captures commitées seulement par `--captures`. Vocabulaire OH6.
- Commits en anglais, auteur `jejeasterix <jejeasterix@users.noreply.github.com>`, terminés par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

**Interdits :** `git add -A`, `git add .`, `git commit -a`, tout `--force` ; aucun seuil relevé, aucun test désactivé ou
sauté ; ne pas toucher au fichier d'état ni au plan ; relecteurs au premier plan (`run_in_background: false`).

**Terminé quand :** preuves 2 à 4 vertes, captures commitées et décrites, commit `test(web): drag copy browser trial (OG73 L2)`, lignes `Réutilisation :`.

---

## Lot L3 — C7 · Symétrique

### Tâche T12 — L3 — Opacité admise sur un `fill` (cœur, vue, faux cœur, CLI)
<a id="tache-t12"></a>

**Objectif :** « Cacher » doit aussi cacher la symétrique d'un ensemble de cases ou d'une zone : `SetStyle { opacity }`
s'écrit sur un `fill`, la vue d'un `fill` porte `look`, la fausse liaison suit, la CLI le note et l'essaie. Cadrage : D26,
D37, DA-6, H1-9, effet de bord 14.

**Fichiers :** `crates/roomboard-core/src/style.rs`, `crates/roomboard-core/src/document.rs`,
`crates/roomboard-core/tests/look.rs`, `apps/web/src/core/fake-core.ts`, `apps/web/src/core/wasm-core.contract.test.ts`,
`apps/cli/src/formats.ts`, `apps/cli/src/formats.test.ts`, `scripts/essais/cli-essai.mjs`.

**Interfaces :**
- Consomme : T1, T2 (`Fill` `cells` pour créer un `fill` dans les tests ; `insert_fill` reste `pub(crate)`).
- Produit : `writes_for` admet `"fill"` pour `opacity` (seul champ) ; vue `fill` : `look: look_view(&txn, e)` ; fausse liaison : `styleKind` rend `"fill"` pour un `fill` lisible (opacité seule), vue et enregistrement d'un `fill` portent `look`.
- Réutilise : `crates/roomboard-core/src/style.rs:161-163` ; `element.rs:651-653` ; `fake-core.ts:354` — `writes_for` admet `fill` ; vue `look_view`.
- Réutilise : `crates/roomboard-core/src/style.rs:20` (0 à 100, 100 retire), `core/look.ts:15` (`opacityOf`) — inchangés.
- Réutilise : `apps/cli/src/formats.ts:61`, `scripts/essais/cli-essai.mjs` (bloc « personnalisation-2 », `:495-511`) — note et essai.

**Patron à ne pas reprendre :** n'ouvrir au `fill` que l'opacité ; `color`, `width`, `fill`, `strokeStyle`… restent refusés
(sans écriture) sur un `fill` — la couleur d'un ensemble passe par le Pot. Les deux cœurs doivent rendre la même vue
(`look: { opacity: 0 }`) ; `drag_copy_view` des tableaux, médias, 3D est inchangé.

**Test rouge :**
- `crates/roomboard-core/tests/look.rs` : `fill_opacity_written_and_removed` (créer un `fill` par `Command::Fill { target: FillTarget::Cells { … } }`, `SetStyle { opacity: Some(0.0) }` → `look.opacity == Some(0)`, une étape ; `Some(100.0)` → `look == None`, clé brute absente) ; `fill_other_style_fields_ignored` (`SetStyle { color, width }` sur le `fill` : aucune étape, `c.ids` vide).
- `wasm-core.contract.test.ts` : `describe.each(factories)` « OG73 opacité : SetStyle opacity 0 sur un fill : vue look.opacity 0, une étape ; 100 : look absent ; enregistrer et rouvrir : gardée ».
- `formats.test.ts` : note « opacity (aussi sur un `fill`) » attendue.

**Commandes bornées :**
1. `cd /home/adminjd/projets/roomboard-wt/og73-grille-classe && PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH nice -n 19 cargo test -p roomboard-core --test look fill_ -j 2 2>&1 | tail -10` — rouge, puis ≥ 2 tests `fill_`, 0 échec ; puis `… cargo test -p roomboard-core --test look -j 2 2>&1 | tail -3` vert.
2. W ; `cd /home/adminjd/projets/roomboard-wt/og73-grille-classe && ROOMBOARD_WASM_REQUIRED=1 pnpm --filter @roomboard/web exec vitest run src/core/wasm-core.contract.test.ts -t "OG73" 2>&1 | tail -10` — ≥ 2 tests « OG73 opacité » (deux cœurs), 0 échec.
3. `cd /home/adminjd/projets/roomboard-wt/og73-grille-classe && pnpm --filter @roomboard/cli exec vitest run src/formats.test.ts 2>&1 | tail -4 && pnpm --filter @roomboard/cli build 2>&1 | tail -2 && node scripts/essais/cli-essai.mjs 2>&1 | tail -4` — `CLI : OK` avec la ligne `ok — … OG73 (L3) : SetStyle opacity 0 sur un fill, relu caché`.

**Contraintes (recopiées) :**
- Worktree `/home/adminjd/projets/roomboard-wt/og73-grille-classe` ; toute commande commence par `cd` dans ce dossier.
- Cargo : `PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH nice -n 19 cargo … -j 2`, jamais `CARGO_TARGET_DIR` ; build Wasm par W sous `flock ~/.cache/tmp/roomboard-build-1.lock` (sans `-w`).
- Preuves bornées ; jamais `scripts/verifier.sh`, `cargo test --workspace` ni `pnpm -r test`. TDD : rouge d'abord. Aucune étape sans effet.
- CLI (D15) : `FORMAT_LOTS`, ses tests et `cli-essai.mjs`, fichiers temporaires seulement. Taille : jamais `opt-level = "z"`, arrêt si marge < 40 Ko.
- Commits en anglais, auteur `jejeasterix <jejeasterix@users.noreply.github.com>`, terminés par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

**Interdits :** `git add -A`, `git add .`, `git commit -a`, tout `--force` ; aucun seuil relevé, aucun test désactivé ou
sauté ; ne pas toucher au fichier d'état ni au plan ; relecteurs au premier plan (`run_in_background: false`).

**Terminé quand :** preuves 1 à 3 vertes, taille du module principal notée, commit `feat(core): opacity on fill elements (OG73 L3)`, lignes `Réutilisation :`.

### Tâche T13 — L3 — Miroir : `mirrorPlan` et lignes candidates (`mirror.ts`)
<a id="tache-t13"></a>

**Objectif :** une seule règle de réflexion (celle du retournement d'OG23) par rapport à une ligne verticale ou
horizontale ; les lignes candidates de la grille ; la ligne la plus proche ; le pas au clavier. Cadrage : D21, D24, D25,
DA-8, H1-6, H2-9.

**Fichiers :** `apps/web/src/core/arrange.ts`, `arrange.test.ts`, `apps/web/src/engine/tools/mirror.ts` (neuf), `mirror.test.ts` (neuf).

**Interfaces :**
- Consomme : T3 (`finestLevel`).
- Produit :
  - `arrange.ts` : `export type MirrorAxis = { readonly dir: "v"; readonly x: number } | { readonly dir: "h"; readonly y: number };` ; `export function mirrorPlan(units: readonly ArrangeUnit[], axis: MirrorAxis): Array<readonly [string, Matrix]>` = `applyFull(units, axis.dir === "v" ? [-1, 0, 0, 1, 2 * axis.x, 0] : [1, 0, 0, -1, 0, 2 * axis.y], out)`.
  - `mirror.ts` : `export type Axis = MirrorAxis;` ; `export interface AxisLines { readonly v: readonly number[]; readonly h: readonly number[] }` (croissantes) ; `export const AXIS_REACH_TOUCH_PX = 24; export const AXIS_REACH_PX = 12;` ; `export const AXIS_MESSAGE = "Touchez une ligne de la grille";` ; `export function hasAxisLines(grid: GridView | null | undefined): boolean` ; `export function axisLinesOf(grid: GridView | null | undefined, rect: Bounds): AxisLines` ; `export function nearestAxis(lines: AxisLines, x: number, y: number, reach: number): Axis | null` (à égalité : verticale) ; `export function stepAxis(lines: AxisLines, from: Axis | null, box: Bounds, dir: Dir, n: number): Axis | null` ; `export function mirrorMembers(doc: Pick<CoreDocument, "element" | "bounds">, ids: readonly string[]): ArrangeMember[]` (portée : `fill` → `"matrix"`, sinon `reachOfKind`).
- Réutilise : `core/arrange.ts:93-129` (`applyFull` privé), `:155-158` (`reachOfKind`) — `mirrorPlan` exporté.
- Réutilise : `engine/tools/grid-walk.ts` — `finestLevel(grid, (l) => l.visible && GRID_KINDS.includes(l.kind))`, `Dir`.

**Règles :** grille absente ou `grid.visible` faux → aucune ligne. Carreaux, pointé, Seyès : verticales au pas `sx`
(origine `originX`), horizontales au pas `stepY` (`sy`, Seyès `sy/4`). Isométrique : verticales seules au pas `s·√3/2`.
Lignes : horizontales seules au pas `sy`. Portée : horizontales `originY + k·10·sy + {0, sy, 2sy, 3sy, 4sy}`. Au plus 2 048
lignes par famille (au-delà : aucune). Une ligne marquée `// OG73 L4 (D24, D29) : point d'extension des axes du Repère`
précède le `return`. `stepAxis` : flèches ← → → verticales, ↑ ↓ → horizontales ; `from` nul ou d'une autre direction :
référence = la ligne la plus proche de `box.x1` (verticales) ou `box.y1` (horizontales), puis `n` lignes dans le sens de
la flèche ; sinon `n` lignes depuis `from` ; bornée aux extrémités ; famille vide → `null`.

**Test rouge** (`mirror.test.ts`) — un test par ligne :
1. « carreaux 40 : verticales et horizontales dans le rectangle » (`axisLinesOf(g, { x0: 0, y0: 0, x1: 120, y1: 80 })` → `{ v: [0, 40, 80, 120], h: [0, 40, 80] }`)
2. « isométrique : verticales seules au pas s·√3/2 » ; « lignes : horizontales seules » ; « Seyès : horizontales au quart »
3. « grille invisible, niveau invisible, type inconnu : aucune ligne ; hasAxisLines faux »
4. « nearestAxis : la plus proche dans la portée ; hors portée : null ; égalité : verticale »
5. « stepAxis : ← ← depuis rien : deux lignes à gauche de la ligne du bord droit ; Maj : 5 ; borne »
6. « stepAxis : ↑ ↓ : horizontales depuis le bord bas »
7. « mirrorMembers : fill en matrix, texte en place, tableau en place »
`arrange.test.ts` : « OG73 : mirrorPlan vertical x = 100 : rectangle → [-1,0,0,1,200,0] ; texte : translation de son centre » ;
« OG73 : mirrorPlan horizontal ; axe par le centre d'un texte : rien pour lui ».

**Commande bornée :** `cd /home/adminjd/projets/roomboard-wt/og73-grille-classe && pnpm --filter @roomboard/web exec vitest run src/engine/tools/mirror.test.ts src/core/arrange.test.ts 2>&1 | tail -12` — rouge, puis ≥ 10 tests `mirror.test.ts` + `arrange.test.ts` entier vert.

**Contraintes (recopiées) :**
- Worktree `/home/adminjd/projets/roomboard-wt/og73-grille-classe` ; toute commande commence par `cd` dans ce dossier.
- Tests bornés ; jamais `pnpm -r test` ni `scripts/verifier.sh`. TDD : rouge d'abord. Module pur, sans Rust.
- Texte visible exact : « Touchez une ligne de la grille ». Diagonales hors périmètre.
- Commits en anglais, auteur `jejeasterix <jejeasterix@users.noreply.github.com>`, terminés par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

**Interdits :** `git add -A`, `git add .`, `git commit -a`, tout `--force` ; aucun seuil relevé, aucun test désactivé ou
sauté ; ne pas toucher au fichier d'état ni au plan ; relecteurs au premier plan (`run_in_background: false`).

**Terminé quand :** commande verte, commit `feat(web): mirror plan and grid axis lines (OG73 L3)`, lignes `Réutilisation :`.

### Tâche T14 — L3 — Mode Axe dans la Sélection, écriture de la symétrique, Cacher
<a id="tache-t14"></a>

**Objectif :** « Symétrique » ouvre le mode Axe : la ligne la plus proche du doigt s'allume, le fantôme miroir la suit,
relâcher sur une ligne écrit la copie miroir (une étape, choisie) ; au clavier, flèches puis Entrée ; Échap sort. Le moteur
publie si « Symétrique » et « Cacher » sont permis et écrit « Cacher » / « Montrer ». Cadrage : D21, D22, D23, D25, D26,
D40, DA-5, DA-6, H1-4, S4.

**Fichiers :** `apps/web/src/engine/tools/select.ts`, `select.test.ts`, `apps/web/src/engine/tools/tool.ts`,
`apps/web/src/engine/engine.ts`, `engine.test.ts`, `apps/web/src/engine/render/overlay.ts`, `overlay.test.ts`,
`apps/web/src/engine/render/canvas2d.ts`, `apps/web/src/app/board-session.ts`.

**Interfaces :**
- Consomme : T13 (`mirrorPlan`, `MirrorAxis`, `axisLinesOf`, `nearestAxis`, `stepAxis`, `mirrorMembers`, `hasAxisLines`, `AXIS_MESSAGE`, portées), T9 (`select.ts`), T10 (`engine.ts`).
- Produit :
  - `tool.ts` : `ToolContext.reflect?(ids: readonly string[], axis: MirrorAxis): boolean` ; `SelectionTool` gagne `mirrorMode?(on: boolean): boolean`, `mirroring?(): boolean`, `mirrorKey?(e: KeyLike): boolean`.
  - `select.ts` : `createSelectTool(ctx: ToolContext, cellDrop?: CellDrop, hud?: TraceHud): SelectionTool`.
  - `overlay.ts` : `EditOverlay.axis?: readonly [number, number, number, number]` (segment monde), fusionné, non vide.
  - `engine.ts` : `Engine.mirrorSelection(): boolean` (mode fermé : `selectTool.mirrorMode(true)` ; ouvert : `mirrorMode(false)` ; puis `emit()`) ; `Engine.setSelectionHidden(hidden: boolean): boolean` (`SetStyle { opacity: hidden ? 0 : 100 }` sur `selectedBlock()`, une étape) ; `EngineState` gagne `mirrorable?: boolean` (sélection non vide et `hasAxisLines`), `hideable?: boolean` (sélection non vide, aucun tableau, média ni objet 3D), `selectionHidden?: boolean` (tous à `look.opacity === 0`), `mirroring?: boolean` ; `ctx.reflect` ; dans `key(e)`, après le Tracé : `if (tool === "select" && selectTool.mirroring?.() === true && selectTool.mirrorKey?.(e) === true) return true;`.
  - `board-session.ts` : `select: (ctx) => createSelectTool(ctx, cellDrop(ctx), traceHud)`.
- Réutilise : `core/api.ts:534-537` ; `engine.ts:1305-1318` — `doc.extract`, `fragment.apply(Transform)`, `engine.insertFragment(frag, 0, 0)` (pose et choisit), `free()`.
- Réutilise : `ui/trace-hud.ts:12-23` — `TraceHud.show({ at: null, canFinish: false, canRemove: false, label: { text: AXIS_MESSAGE, at } })`, `hide()`.
- Réutilise : `crates/roomboard-core/src/style.rs:20`, `core/look.ts:15` — `SetStyle { opacity: 0 | 100 }`, `opacityOf`.
- Réutilise : `render/overlay.ts:5-10` (`GhostView`) — fantômes miroir par matrice de réflexion.

**Patron à ne pas reprendre (correspondance original → copie) :** ne pas appliquer une seule `Transform` à tous les ids
de l'extrait (le texte, le tableau, le média ne prennent que la place) ni apparier les copies par id d'origine (l'extrait
a des ids neufs). Les copies sont dans l'**ordre de pile** des originaux : ordonner la sélection par
`doc.elementIds(pageId)`, extraire, apparier par rang, vérifier `copies.length === order.length` (sinon rien, `false`).

```ts
  function reflect(ids: readonly string[], axis: MirrorAxis): boolean {
    const order = doc.elementIds(pageId).filter((id) => ids.includes(id));
    if (order.length === 0) return false;
    const plan = mirrorPlan([{ members: mirrorMembers(doc, order) }], axis);
    const fragment = doc.extract(pageId, order);
    try {
      const copies = fragment.elementIds(fragment.pageIds()[0] ?? "");
      if (copies.length !== order.length) return false;
      const copyOf = new Map(order.map((id, k) => [id, copies[k] ?? ""]));
      for (const [id, matrix] of plan) fragment.apply({ type: "Transform", ids: [copyOf.get(id) ?? ""], matrix });
      const change = engine.insertFragment(fragment, 0, 0);
      return change !== null && change.ids.length > 0;
    } finally {
      fragment.free();
    }
  }
```

**Comportement du mode Axe (`select.ts`) :** `mirrorMode(true)` : faux si la sélection est vide ou sans ligne ; sinon
`lines = axisLinesOf(grid, bornes de la sélection élargies de 2000 / zoom)`, `axis = null`, HUD montré (étiquette au-dessus
du centre haut de la sélection, px du conteneur), `requestFrame`. Pendant le mode, `begin` ne change pas la sélection :
`axis = nearestAxis(lines, x, y, (touch ? AXIS_REACH_TOUCH_PX : AXIS_REACH_PX) / zoom)` — un toucher sur la sélection vise
aussi la ligne la plus proche ; `extend` met à jour ; `close("end")` : `axis` non nul → `ctx.reflect(selection, axis)`,
sortie du mode (le moteur choisit la copie) ; nul → rien, le mode reste ; `cancel`/`abort` : rien. `live()` : cadre de la
sélection, fantômes `mirrorPlan` si `axis`, original peint, `overlay.axis` = segment de la ligne sur le rectangle des
lignes. `mirrorKey` : `nudgeKey` → `stepAxis(lines, axis, bornes, dir, |dx|+|dy|)` ; `enterAction` → écrit si `axis`,
sort ; Échap → sort (vrai) ; sinon faux. `leave()` (outil ou page changé) et `mirrorMode(false)` : sortie, HUD caché.
`canvas2d.ts` : `o.axis` tracé en `TRACE_RING_COLOR`, 2 px écran, plein, dans `paintOverlayChrome`.

**Test rouge :**
- `select.test.ts` (`describe("OG73 axe")`, grille carreaux 40 visible, `reflect` simulé qui enregistre ses appels) : 1. « mirrorMode : vrai avec une sélection et une grille ; faux sans sélection ; faux grille invisible » ; 2. « doigt près d'une verticale (20 px) : axe x, fantôme miroir, rien d'écrit avant le relâché » ; 3. « relâché sur la ligne : reflect(sel, { dir: "v", x }) une fois, mode fermé » ; 4. « toucher loin de toute ligne (souris, 13 px) : rien d'écrit, le mode reste » ; 5. « clavier : ← ← puis Entrée : axe deux lignes à gauche du bord droit ; Échap : sort sans écrire » ; 6. « changement d'outil (leave) : sort ».
- `engine.test.ts` (`describe` de `styleSetup`, avec `createSelectTool`) : 1. « OG73 symétrique : reflect d'un rectangle par x = 300 : une copie miroir, choisie, une étape (undo retire la copie) » ; 2. « OG73 symétrique : texte et rectangle : le texte n'est pas inversé, seule sa place suit » ; 3. « OG73 symétrique : setSelectionHidden(true) : opacité 0, une étape ; selectionHidden vrai ; (false) : look absent » ; 4. « OG73 symétrique : état : mirrorable faux grille invisible ; hideable faux avec un tableau ».
- `overlay.test.ts` : « OG73 : axis fusionné ».

**Commande bornée :** `cd /home/adminjd/projets/roomboard-wt/og73-grille-classe && pnpm --filter @roomboard/web exec vitest run src/engine/tools/select.test.ts src/engine/engine.test.ts src/engine/render/overlay.test.ts src/engine/render/canvas2d.test.ts 2>&1 | tail -15` — rouge, puis tout vert, `-t "OG73 axe"` ≥ 6, `-t "OG73 symétrique"` ≥ 4.

**Contraintes (recopiées) :**
- Worktree `/home/adminjd/projets/roomboard-wt/og73-grille-classe` ; toute commande commence par `cd` dans ce dossier.
- Tests bornés ; jamais `pnpm -r test` ni `scripts/verifier.sh`. TDD : rouge d'abord. Une étape par symétrique, par Cacher, par Montrer ; sans Rust.
- Tactile d'abord : portée 24 px au doigt, 12 px souris et stylet ; clavier : flèches, Maj (5 lignes), Entrée, Échap.
- Texte visible exact : « Touchez une ligne de la grille » ; vocabulaire OH6.
- Si la PR 90 (barre d'objet) est déjà dans `origin/main` : `overlayKeepOut` doit compter `overlay.axis` (D27, recoupement).
- Commits en anglais, auteur `jejeasterix <jejeasterix@users.noreply.github.com>`, terminés par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

**Interdits :** `git add -A`, `git add .`, `git commit -a`, tout `--force` ; aucun seuil relevé, aucun test désactivé ou
sauté ; ne pas toucher au fichier d'état ni au plan ; relecteurs au premier plan (`run_in_background: false`).

**Terminé quand :** commande verte, commit `feat(web): mirror axis mode writes the reflected copy, hide selection (OG73 L3)`, lignes `Réutilisation :`.

### Tâche T15 — L3 — Rangée Sélection : « Symétrique », « Cacher » / « Montrer »
<a id="tache-t15"></a>

**Objectif :** deux boutons de la rangée Sélection, atteints au doigt et par Tab ; ouvrir le mode Axe met le focus sur
la scène ; Échap rend le focus au bouton « Symétrique ». Cadrage : D23, D25, D26, D27, D36, D40, effet de bord 5, S4.

**Fichiers :** `apps/web/src/ui/SelectionRow.tsx`, `SelectionRow.test.tsx`, `apps/web/src/app/toolbar-host.ts`,
`apps/web/src/app/workspace.ts`, `apps/web/src/ui/item-state.ts`, `apps/web/src/ui/icons.ts`, `apps/web/src/ui/App.tsx`,
`App.test.tsx`, `apps/web/src/ui/shortcuts.ts`, `apps/web/src/ui/grid-gestures.test.ts`.

**Interfaces :**
- Consomme : T14 (`mirrorSelection`, `setSelectionHidden`, champs d'état), T7 (`focusStage`, `GRID_GESTURES`).
- Produit : `SelectionAction` gagne `"mirror" | "hide"` ; `ToolbarView` gagne `mirrorable?`, `hideable?`, `selectionHidden?`, `mirroring?` ; `DISABLED.mirror = (v) => v.mirrorable !== true`, `DISABLED.hide = (v) => v.hideable !== true` ; boutons `data-selection-action="mirror"` (icône `flip-horizontal`, « Symétrique », `aria-pressed={view.mirroring === true}` : le toucher de nouveau sort du mode) et `data-selection-action="hide"` (icône `eye-off` / `eye`, « Cacher » / « Montrer » selon `selectionHidden`) ; `workspace.selection` : `mirror: () => void engine.mirrorSelection()` (bascule : le moteur ouvre le mode, ou le ferme s'il est ouvert) ; `hide: () => void engine.setSelectionHidden(engine.state().selectionHidden !== true)` ; `GRID_GESTURES` gagne `mirror` (« Symétrique » : « Choisir le dessin, toucher « Symétrique », puis une ligne de la grille » · « Tab jusqu'à « Symétrique », Entrée, flèches, Entrée ») et `hide` (« Cacher » : « Toucher « Cacher », puis « Montrer » » · « Tab jusqu'au bouton, Entrée ») ; `EXPECTED` = `["fill-cells", "drag-copy", "mirror", "hide"]`.
- `icons.ts` (Lucide @7981a0798a, ISC, lus par `gh api`, commentaire d'origine) : `"eye": [["path", { d: "M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" }], ["circle", { cx: "12", cy: "12", r: "3" }]]`, `"eye-off": [["path", { d: "M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49" }], ["path", { d: "M14.084 14.158a3 3 0 0 1-4.242-4.242" }], ["path", { d: "M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143" }], ["path", { d: "m2 2 20 20" }]]`.
- `App.tsx` : `host.selection = (a) => { pick().selection(a); if (a === "mirror" && state().mirroring === true) focusStage(props.stages); }` ; effet : `mirroring` vrai → faux **sans** changement de `version` et focus sur `props.stages` → focus sur `[data-selection-action="mirror"]`.
- Réutilise : `ui/SelectionRow.tsx:8-14`, `app/toolbar-host.ts:9` — `SELECTION_ACTIONS`, `SelectionAction`, `DISABLED`.
- Réutilise : `ui/App.tsx:225-236` — retour du focus (patron) ; `ui/stage-focus.ts` (T7) — `focusStage`.
- Réutilise : `ui/icons.ts:180` — `flip-horizontal`.

**Si la PR 90 est dans `origin/main` avant cette tâche :** chaque bouton devient une ligne d'`OBJECT_ACTIONS`, `SHOWN` et
`PLAY` (D27) au lieu de `SelectionRow` ; les tests ci-dessous visent alors la barre d'objet, mêmes attributs.

**Test rouge :** `SelectionRow.test.tsx` : 1. « OG73 : Symétrique grisé sans ligne candidate, actif sinon ; toucher → host.selection("mirror") » ; 2. « OG73 : Cacher / Montrer suit selectionHidden ; grisé si hideable faux » ; 3. « OG73 : aria-pressed de Symétrique suit mirroring » ; 4. « OG73 : les deux boutons ont la classe de cible ≥ 48 px de la rangée ». `App.test.tsx` : « OG73 (D40) : Symétrique au clavier (Entrée) : focus sur la scène ; mirroring retombé sans écriture : focus rendu au bouton ». `grid-gestures.test.ts` : `EXPECTED` mis à jour.

**Commande bornée :** `cd /home/adminjd/projets/roomboard-wt/og73-grille-classe && pnpm --filter @roomboard/web exec vitest run src/ui/SelectionRow.test.tsx src/ui/App.test.tsx src/ui/grid-gestures.test.ts src/ui/HelpPanel.test.tsx src/vocabulaire.test.ts 2>&1 | tail -12` — rouge, puis vert, `-t "OG73"` ≥ 7.

**Contraintes (recopiées) :**
- Worktree `/home/adminjd/projets/roomboard-wt/og73-grille-classe` ; toute commande commence par `cd` dans ce dossier.
- Tests bornés ; jamais `pnpm -r test` ni `scripts/verifier.sh`. TDD : rouge d'abord.
- Textes visibles exacts : « Symétrique », « Cacher », « Montrer » ; vocabulaire OH6 ; icônes Lucide lues au commit 7981a0798a.
- Tactile d'abord : boutons ≥ 48 px, Tab puis Entrée ; reconnaisseurs de `keys.ts` inchangés.
- Commits en anglais, auteur `jejeasterix <jejeasterix@users.noreply.github.com>`, terminés par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

**Interdits :** `git add -A`, `git add .`, `git commit -a`, tout `--force` ; aucun seuil relevé, aucun test désactivé ou
sauté ; ne pas toucher au fichier d'état ni au plan ; relecteurs au premier plan (`run_in_background: false`).

**Terminé quand :** commande verte, commit `feat(web): mirror and hide buttons in the selection row (OG73 L3)`, lignes `Réutilisation :`.

### Tâche T16 — L3 — Essai navigateur S4, captures, tailles Wasm après L3
<a id="tache-t16"></a>

**Objectif :** S4 au doigt puis au clavier, sans `blur()` ; captures ; tailles Wasm après L3. Cadrage : D38, D39, S4,
effets de bord 5, 11, 14.

**Fichiers :** `scripts/essais/grille-classe-navigateur.mjs`, `docs/design/captures/grille-outils-de-classe/`, `docs/essais/taille-wasm.md`.

**Interfaces :**
- Consomme : T12 à T15 ; structure de l'essai (T8, `ctx`).
- Produit : `s4(ctx)` dans l'essai ; section `## OG73 L3 (opacité du fill, 2026-11-29)` de `taille-wasm.md` (avant = après L1, après = lu).
- Réutilise : `scripts/essais/commun.mjs` — `islandBoxes`, `clashes` (mesure de l'îlot à 820 px, effet de bord 5).
- Réutilise : `scripts/essais/gestes.mjs` — `tapAt`, `saved`, `readState`.

**Comportement S4 :** forme fermée au Tracé, choisie ; toucher « Symétrique » ; toucher une verticale de la grille (nœud
`node([i, j])` sur la ligne) → état relu : une copie miroir (sommets réfléchis par x de la ligne), choisie
(`data-selection` = 1) ; « Cacher » → `look.opacity` 0 ; « Montrer » → `look` absent ; `Control+z` ×3 défait Montrer,
Cacher, puis la symétrique. Une copie de cases posée sous la figure ne la cache pas au toucher : Pot sur la figure →
`Fill inside` de la figure (relu : `shape.fill` posé). Clavier : `Tab` jusqu'à `[data-selection-action="mirror"]`,
`Enter` (focus = `main.rb-stages`), `ArrowLeft` ×2, `Enter` → copie miroir par la verticale à deux lignes à gauche du bord
droit. À 820 px : aucun recouvrement des îlots (`clashes` vide). Captures : `avant-symetrique-<tag>.png` (mode Axe, ligne
allumée, fantôme, étiquette), `apres-symetrique-<tag>.png`.

**Test rouge :** lancer l'essai avec `s4` sur la construction d'avant T12-T15 : `ÉCHEC — … S4`.

**Commandes bornées :**
1. W — tailles lues, marge principale ≥ 40 960 o (sinon arrêt, rapport).
2. `cd /home/adminjd/projets/roomboard-wt/og73-grille-classe && pnpm --filter @roomboard/web build 2>&1 | tail -3 && node scripts/essais/grille-classe-navigateur.mjs 2>&1 | tail -30` — `grille classe (OG73) : OK`, lignes `ok — … S4` (desktop, ipad-820), S1 à S3 toujours OK.
3. `… node scripts/essais/grille-classe-navigateur.mjs --captures 2>&1 | tail -6` ; captures décrites.
4. `cd /home/adminjd/projets/roomboard-wt/og73-grille-classe && ROOMBOARD_WASM_REQUIRED=1 pnpm --filter @roomboard/web exec vitest run src/engine/zone-s6-banc.test.ts src/vocabulaire.test.ts 2>&1 | tail -5` — vert.

**Contraintes (recopiées) :**
- Worktree `/home/adminjd/projets/roomboard-wt/og73-grille-classe` ; toute commande commence par `cd` dans ce dossier.
- Cargo par W seulement (`nice -n 19 … -j 2`, `flock ~/.cache/tmp/roomboard-build-1.lock` sans `-w`, jamais `CARGO_TARGET_DIR`).
- Preuves bornées ; jamais `scripts/verifier.sh`. Essai doigt puis clavier, **sans `blur()`**, deux tailles ; cibles ≥ 48 px.
- Taille : aucun plafond ne bouge, jamais `opt-level = "z"`, arrêt si marge < 40 Ko. Captures par `--captures` seulement.
- Commits en anglais, auteur `jejeasterix <jejeasterix@users.noreply.github.com>`, terminés par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

**Interdits :** `git add -A`, `git add .`, `git commit -a`, tout `--force` ; aucun seuil relevé, aucun test désactivé ou
sauté ; ne pas toucher au fichier d'état ni au plan ; relecteurs au premier plan (`run_in_background: false`).

**Terminé quand :** preuves 1 à 4 vertes, captures et tailles commitées, commit `test(web): mirror browser trial and wasm sizes after L3 (OG73 L3)`, lignes `Réutilisation :`.

---

## Lot L4 — C4 · Repère (ne part qu'avec OG72 (PR 93) dans origin/main)

Prérequis commun aux tâches T17 à T20 : `git -C /home/adminjd/projets/roomboard-wt/og73-grille-classe merge-base --is-ancestor origin/feat/grille-ecole origin/main` rend 0 (ou la PR 93 est marquée fusionnée), et la branche du chantier a intégré `origin/main` (l'orchestrateur la remet à jour). Sinon : **ne pas commencer**, rendre « L4 en attente d'OG72 ». Les numéros de ligne de la galerie sont ceux de la branche OG72 ; relire `apps/web/src/grid-edit.ts` et `ui/GridPanel.tsx` réels avant d'écrire.

### Tâche T17 — L4 — Niveau « axes », `repere.ts`, dessin des axes, CLI (ne part qu'avec OG72 (PR 93) dans origin/main)
<a id="tache-t17"></a>

**Objectif :** un niveau de grille ordinaire `kind: "axes"` (inconnu du Rust, gardé tel quel), les fonctions du repère
(axes d'une grille, coordonnées, texte « A (2 ; 3) », nom suivant), le dessin des axes après les lignes de la grille dans
les deux passes, l'aller-retour sur les deux cœurs et la CLI. Cadrage : D28, D29, D30, D32, D33, D37, DA-3, H2-7, H2-12.

**Fichiers :** `apps/web/src/core/api.ts`, `apps/web/src/engine/repere.ts` (neuf), `repere.test.ts` (neuf),
`apps/web/src/engine/render/axes-paint.ts` (neuf), `axes-paint.test.ts` (neuf), `apps/web/src/engine/render/canvas2d.ts`,
`canvas2d.test.ts`, `record-ctx.test.ts`, `apps/web/src/core/fake-core.ts` (seulement si l'aller-retour y perd le niveau),
`apps/web/src/core/wasm-core.contract.test.ts`, `apps/cli/src/formats.ts`, `apps/cli/src/formats.test.ts`, `scripts/essais/cli-essai.mjs`.

**Interfaces :**
- Consomme : OG72 (galerie dans `main`), T5 (ordre de dessin de `canvas2d.ts`).
- Produit :
  - `api.ts` : `/** OG73 (D28) : niveau « axes » du Repère, inconnu du cœur (gardé, ignoré) ; hors de GRID_KINDS. */ export const AXES_KIND = "axes";`
  - `repere.ts` : `export function axesOf(grid: GridView | null | undefined): GridLevel | null` (premier niveau `kind === AXES_KIND`) ; `export function coordsOf(axes: GridLevel, x: number, y: number): readonly [number, number]` = `[(x − originX)/spacingX, (originY − y)/spacingY]` ; `export function coordText(v: number): string` (centième, virgule, signe « − » U+2212, jamais « −0 ») ; `export function pointLabel(name: string, xy: readonly [number, number] | null): string` (« A (2 ; 3) », sans repère « A ») ; `export function nextPointName(texts: readonly string[]): string` (expression `^([A-Z]\d*)(\s*\(|$)`, A…Z, puis A1…Z1, A2…) ; `export function axesLevel(origin: readonly [number, number], spacing: number, color: string): GridLevel` (`lineWidth: 2`, `line: "solid"`, `snap: false`, `visible: true`) ; `export function withOrigin(grid: GridView, x: number, y: number): GridView` (seul le niveau axes change).
  - `axes-paint.ts` : `export function paintAxes(ctx: CanvasRenderingContext2D, level: GridLevel, camera: Camera, rect: Bounds, scale: number): void` — `scale` = pixels d'appareil par px CSS (`this.sx` à l'écran, 1 à l'export) ; méthodes permises seules : `moveTo`, `lineTo`, `closePath`, `fill`, `stroke`, `fillText`, `measureText`, `save`, `restore`, `setTransform`, `transform`, `beginPath` ; jamais `arc`, `translate`, `rotate`, `strokeText`, `textAlign` (centrage par `measureText`).
- Réutilise : `core/api.ts:660-687` (`GRID_KINDS`, `GridLevel`) — `AXES_KIND` à côté, `GRID_KINDS` inchangé (miroir du Rust).
- Réutilise : `crates/roomboard-core/src/label.rs` — **ne convient pas** (D32 : texte dans la boîte de la forme) ; `nextPointName` dans `repere.ts`.
- Réutilise : `render/canvas2d.ts:556-572`, `:676-684` — appel de `paintAxes` juste après chaque `paintGrid` (dessous et `above`), si `grid.visible` et le niveau visible.
- Réutilise : `engine/render/record-ctx.test.ts:132` — `paintContent` d'une page avec axes et cases.
- Réutilise : `apps/cli/src/formats.ts:61`, `scripts/essais/cli-essai.mjs` — note `kind: "axes"` et essai d'aller-retour.

**Dessin (D30) :** en px CSS `X = x·zoom + tx`, `Y = y·zoom + ty`, `ctx.setTransform(scale, 0, 0, scale, 0, 0)` ;
traits de 2 px, couleur du niveau, coordonnées calées au demi-pixel ; axe des abscisses `y = originY` de `rect.x0` à
`rect.x1`, axe des ordonnées `x = originX` de `rect.y1` à `rect.y0`, chacun seulement s'il coupe `rect` ; flèche pleine
(10 px de long, 6 px de demi-largeur) au bout positif (droite, haut) ; graduation de 8 px (±4) à chaque pas ; un nombre
tous les `k ∈ {1, 2, 5, 10}` pas, le plus petit tel que `k·pas·zoom ≥ 24` ; « 0 » à l'origine, « x » et « y » au bout des
flèches ; police `textFont(12)` de `text-layout.ts`.

**Test rouge :**
- `repere.test.ts` : 1. « axesOf : premier niveau axes ; aucun : null » ; 2. « coordsOf : y vers le haut » ; 3. « coordText : 2 ; −1 ; 0,5 ; −0,25 ; jamais −0 ; arrondi au centième » ; 4. « pointLabel : « A (2 ; 3) », « B (−1 ; 0) », sans repère « A » » ; 5. « nextPointName : [] → A ; [« A (2 ; 3) »] → B ; « Alice » ne prend pas A ; « A1 » pris → suite ; A…Z pris → A1 » ; 6. « axesLevel : snap faux, lineWidth 2 » ; 7. « withOrigin : seul le niveau axes change » ; 8. « AXES_KIND hors de GRID_KINDS ».
- `axes-paint.test.ts` (FakeCtx) : 1. « deux axes, flèches et graduations dans le rectangle » ; 2. « nombres espacés d'au moins 24 px (k = 2 à zoom 0,5 et pas 40) » ; 3. « origine hors du rectangle : aucun axe » ; 4. « méthodes permises seulement (journal sans arc ni translate) ».
- `canvas2d.test.ts` : « OG73 axes : peints après la grille du dessous et avant les éléments ; above : après les éléments ; grille invisible : aucun axe ».
- `record-ctx.test.ts` : « OG73 axes : paintContent d'une page avec axes et cases : enregistré sans méthode manquante ».
- `wasm-core.contract.test.ts` : `describe.each(factories)` « OG73 axes : SetGrid avec un niveau axes, enregistrer, rouvrir : niveau identique ; gridLines ne le dessine pas ».

**Commandes bornées :**
1. `cd /home/adminjd/projets/roomboard-wt/og73-grille-classe && pnpm --filter @roomboard/web exec vitest run src/engine/repere.test.ts src/engine/render/axes-paint.test.ts src/engine/render/canvas2d.test.ts src/engine/render/record-ctx.test.ts 2>&1 | tail -12` — rouge, puis vert (≥ 8 + 4 + 1 + 1 tests neufs).
2. W ; `cd /home/adminjd/projets/roomboard-wt/og73-grille-classe && ROOMBOARD_WASM_REQUIRED=1 pnpm --filter @roomboard/web exec vitest run src/core/wasm-core.contract.test.ts -t "OG73 axes" 2>&1 | tail -6` — 2 tests (deux cœurs).
3. `cd /home/adminjd/projets/roomboard-wt/og73-grille-classe && pnpm --filter @roomboard/cli exec vitest run src/formats.test.ts 2>&1 | tail -4 && pnpm --filter @roomboard/cli build 2>&1 | tail -2 && node scripts/essais/cli-essai.mjs 2>&1 | tail -4` — `CLI : OK`, ligne `ok — … OG73 (L4) : SetGrid avec axes, relu, export .pdf`.

**Contraintes (recopiées) :**
- Ne commencer que si OG72 (PR 93) est dans `origin/main` et intégrée à la branche.
- Worktree `/home/adminjd/projets/roomboard-wt/og73-grille-classe` ; toute commande commence par `cd` dans ce dossier.
- Cargo par W seulement (`nice -n 19 … -j 2`, `flock ~/.cache/tmp/roomboard-build-1.lock` sans `-w`, jamais `CARGO_TARGET_DIR`) ; aucun changement Rust ni Wasm (DA-3).
- Preuves bornées ; jamais `scripts/verifier.sh` ni `pnpm -r test`. TDD : rouge d'abord.
- CLI (D15) : `FORMAT_LOTS`, ses tests, `cli-essai.mjs` ; fichiers temporaires seulement. Netteté (§ 10), police de la charte ; aucun « orthonormé » seul.
- Commits en anglais, auteur `jejeasterix <jejeasterix@users.noreply.github.com>`, terminés par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

**Interdits :** `git add -A`, `git add .`, `git commit -a`, tout `--force` ; aucun seuil relevé, aucun test désactivé ou
sauté ; ne pas toucher au fichier d'état ni au plan ; relecteurs au premier plan (`run_in_background: false`).

**Terminé quand :** preuves 1 à 3 vertes, commit `feat(web): axes grid level and coordinate helpers (OG73 L4)`, lignes `Réutilisation :`.

### Tâche T18 — L4 — Modèle « Repère » de la galerie (ne part qu'avec OG72 (PR 93) dans origin/main)
<a id="tache-t18"></a>

**Objectif :** la galerie gagne la tuile « Repère » (sous-texte « Deux axes gradués pour placer des points ») ; l'appliquer
écrit carreaux 1 cm + niveau axes, origine au centre du cadre posée sur un nœud, en un `SetGrid`. Cadrage : D28, D31,
H1-7, effet de bord 9, S5.

**Fichiers :** `apps/web/src/grid-edit.ts`, `grid-edit.test.ts`, `apps/web/src/ui/GridPanel.tsx`, `GridPanel.test.tsx`,
`apps/web/src/ui/rb.css`, `scripts/essais/grille-ecole-navigateur.mjs`.

**Interfaces :**
- Consomme : T17 (`AXES_KIND`, `axesLevel`, `axesOf`).
- Produit : `GridTemplate` gagne `readonly axes?: true` et `readonly hint?: string` ; modèle `{ id: "repere", label: "Repère", hint: "Deux axes gradués pour placer des points", kind: "squares", mm: 10, sub: 1, color: NEW_GRID_COLOR, axes: true }` en fin de `GRID_TEMPLATES` ; `GridDraft` gagne `readonly axes?: readonly [number, number] | null` (origine) ; `withTemplate(d, t, s)` pose `axes` = centre du cadre (`s.width / 2`, `s.height / 2`) arrondi au nœud du pas de tête, ou `null` pour tout autre modèle ; `draftOf(g)` lit `axes` de `axesOf(g)` ; `toGrid(d)` : retire tout niveau `AXES_KIND` de `rest`, puis l'ajoute en dernier (`axesLevel(d.axes, spacing, color de la charte)`) si `d.axes` ; `templateOf` teste d'abord `axes` (Repère si `d.axes` et valeurs égales ; jamais Repère sans `d.axes` ; « Grands carreaux » jamais avec `d.axes`) ; `ART.repere` (deux axes fléchés, SVG `viewBox` existant) ; `hint` rendu sous le libellé (`<span class="rb-grid-tile-hint">`) ; `rb.css` : `.rb-grid-tile-hint` (jetons de la charte, taille de texte secondaire).
- Réutilise : branche OG72 `grid-edit.ts:347-385`, `GridPanel.tsx:139-207` — `GridTemplate` (+ `axes?`, `hint?`), `withTemplate`, `templateOf`, `toGrid`, `ART`.
- Réutilise : `App.tsx:354-373` (`SetGrid`, `ApplyGrid`) — inchangés.

**Test rouge :** `grid-edit.test.ts` : 1. « OG73 : withTemplate(repere) puis toGrid : carreaux 1 cm + niveau axes en dernier, origine au centre posée sur un nœud » ; 2. « OG73 : autre modèle après Repère : niveau axes retiré » ; 3. « OG73 : templateOf : Repère reconnu ; mêmes valeurs sans axes : Grands carreaux » ; 4. « OG73 : draftOf d'une grille avec axes : origine relue ; toGrid la garde » ; 5. « OG73 : subdivisionOf ignore le niveau axes ». `GridPanel.test.tsx` : 1. « OG73 : 9 tuiles, la dernière « Repère » avec son sous-texte » ; 2. « OG73 : choisir Repère au clavier (flèches) puis Appliquer : un SetGrid avec le niveau axes ». `grille-ecole-navigateur.mjs:107` : compte des rangées ajusté à 9 tuiles (forme, pas fond).

**Commande bornée :** `cd /home/adminjd/projets/roomboard-wt/og73-grille-classe && pnpm --filter @roomboard/web exec vitest run src/grid-edit.test.ts src/ui/GridPanel.test.tsx src/vocabulaire.test.ts 2>&1 | tail -12` — rouge, puis vert, `-t "OG73"` ≥ 7 ; puis `pnpm --filter @roomboard/web build 2>&1 | tail -2 && node scripts/essais/grille-ecole-navigateur.mjs 2>&1 | tail -3` — OK.

**Contraintes (recopiées) :**
- Ne commencer que si OG72 (PR 93) est dans `origin/main` et intégrée à la branche ; relire les fichiers réels de la galerie.
- Worktree `/home/adminjd/projets/roomboard-wt/og73-grille-classe` ; toute commande commence par `cd` dans ce dossier.
- Tests bornés ; jamais `pnpm -r test` ni `scripts/verifier.sh`. TDD : rouge d'abord. Un `SetGrid`, une étape.
- Textes visibles exacts : « Repère », « Deux axes gradués pour placer des points » ; vocabulaire OH6 ; tuiles ≥ 48 px ; galerie au clavier inchangée (flèches).
- Commits en anglais, auteur `jejeasterix <jejeasterix@users.noreply.github.com>`, terminés par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

**Interdits :** `git add -A`, `git add .`, `git commit -a`, tout `--force` ; aucun seuil relevé, aucun test désactivé ou
sauté ; ne pas toucher au fichier d'état ni au plan ; relecteurs au premier plan (`run_in_background: false`).

**Terminé quand :** commandes vertes, commit `feat(web): coordinate grid template in the gallery (OG73 L4)`, lignes `Réutilisation :`.

### Tâche T19 — L4 — Outil Point, origine déplaçable, curseur-nœud commun (ne part qu'avec OG72 (PR 93) dans origin/main)
<a id="tache-t19"></a>

**Objectif :** outil « Point » dans la famille « Lignes » : un toucher pose au nœud visé un disque et son texte
« A (2 ; 3) », groupés, une étape ; une poignée de 48 px sur l'origine la déplace de nœud en nœud (un `SetGrid`) ; au
clavier, le curseur-nœud du Tracé (sorti dans `node-cursor.ts`), Entrée pose, Maj+Entrée pose l'origine ; les axes du
Repère deviennent des lignes candidates de « Symétrique ». Cadrage : D24, D29, D32, D33, D34, D35, D40, DA-4, H1-5, H2-6,
H2-10, effet de bord 10, S5.

**Fichiers :** `apps/web/src/engine/tools/node-cursor.ts` (neuf), `node-cursor.test.ts` (neuf),
`apps/web/src/engine/tools/trace.ts`, `apps/web/src/engine/tools/point.ts` (neuf), `point.test.ts` (neuf),
`apps/web/src/engine/tools/tool.ts`, `apps/web/src/engine/engine.ts`, `engine.test.ts`,
`apps/web/src/engine/input/gesture.ts`, `apps/web/src/engine/input/router.ts`, `apps/web/src/toolbar.ts`,
`apps/web/src/ui/Toolbar.tsx`, `Toolbar.test.tsx`, `apps/web/src/ui/icons.ts`, `apps/web/src/app/board-session.ts`,
`apps/web/src/ui/App.tsx`, `apps/web/src/engine/render/overlay.ts`, `apps/web/src/engine/render/canvas2d.ts`,
`apps/web/src/engine/tools/mirror.ts`, `mirror.test.ts`, `apps/web/src/ui/shortcuts.ts`, `apps/web/src/ui/grid-gestures.test.ts`.

**Interfaces :**
- Consomme : T17 (`axesOf`, `coordsOf`, `pointLabel`, `nextPointName`, `withOrigin`), T13 (`mirror.ts`), T7 (`FOCUS_TOOLS` contient déjà `"point"`).
- Produit :
  - `node-cursor.ts` : `export interface NodeCursor { at(): Pt | null; lattice(): Lattice | null; show(from: Pt | null): void; move(dir: Dir, n: number): void; hide(): void }` ; `export function createNodeCursor(ctx: Pick<ToolContext, "doc" | "page" | "alt" | "camera">, changed: () => void): NodeCursor` (aimant relu à chaque flèche, `from` nul → `screenToWorld(camera, CURSOR_HOME_PX)`, nœud par `magnetPoint`, zigzag par `row` comme `trace.ts:316-331`).
  - `trace.ts` : `cursor`/`row` remplacés par un `NodeCursor` ; survol : `nc.show(hover.at)` si montré ; **comportement inchangé**.
  - `point.ts` : `export interface PointTool extends GestureTool { key(e: KeyLike): boolean; showCursor(): void }` ; `export function createPointTool(ctx: ToolContext, style: () => ItemStyle): PointTool` ; `export const POINT_DISC = 10;` `export const ORIGIN_HANDLE_PX = 48;`.
  - `tool.ts` : `PointTool` exporté ici ou depuis `point.ts` (un seul endroit) ; `gesture.ts` : `DrawTool` gagne `"point"` ; `router.ts` : `SWITCHABLE` gagne `"point"` ; `engine.ts` : `ToolFactories.point?(ctx, style): PointTool`, outil inerte, `key` : `if (tool === "point" && pointTool.key(e)) return true;` après la ligne du Pot ; `toolbar.ts` : `point: { label: "Point", choice: "point" }` ; `Toolbar.tsx` : `SHAPE_FAMILIES = [SHAPE_TOOLS, ["line", "trace", "point"]]`, `MAGNET_TOOLS` gagne `"point"` ; `icons.ts` : `point: "circle-dot"` et `"circle-dot": [["circle", { cx: "12", cy: "12", r: "1" }], ["circle", { cx: "12", cy: "12", r: "10" }]]` (Lucide @7981a0798a) ; `board-session.ts` : `point: (ctx, style) => createPointTool(ctx, style)` ; `overlay.ts` : `EditOverlay.origin?: { readonly x: number; readonly y: number; readonly active: boolean }`, peint par `canvas2d.ts` (anneau de 24 px écran, `TRACE_RING_COLOR`).
  - `mirror.ts` : au point d'extension, `const a = axesOf(grid); if (a !== null && a.visible) { v.push(a.originX) ; h.push(a.originY) }` (dans `rect`, triés, sans doublon) — **à sauter si `mirror.ts` n'existe pas (L3 non fusionné), et le dire au rapport**.
  - `GRID_GESTURES` gagne `point` (« Point » : « Outil Point : toucher un nœud ; glisser l'origine pour la déplacer » · « Flèches pour choisir le nœud, Entrée pose le point, Maj+Entrée pose l'origine ») ; `EXPECTED` complété.
- Réutilise : `engine/tools/trace.ts:109-134`, `:314-332` (interne) — sorti dans `node-cursor.ts` : `createNodeCursor(ctx, changed)`, `NodeCursor`.
- Réutilise : `engine/tools/grid-walk.ts:13-16`, `:151-170` — `latticeOf`, `step`, `Dir`.
- Réutilise : `engine/tools/magnet.ts:14-21` — `magnetOn`, `magnetPoint` (nœud du toucher et de l'origine).
- Réutilise : `render/trace-paint.ts:17`, `overlay.ts:41-46` — `paintTrace`, `TraceOverlay` (anneau, pastille témoin au doigt).
- Réutilise : `api.ts` `AddShape`, `AddText`, `Group` ; `ctx.runAll` — une étape.
- Réutilise : `api.ts` `SetGrid` ; coffre 0337 — `ctx.run({ type: "SetGrid", page, grid: withOrigin(grid, x, y) })`.
- Réutilise : `ui/Toolbar.tsx:309-311`, `:372-375` ; `toolbar.ts:100-115` — `MAGNET_TOOLS`, `SHAPE_FAMILIES`, `TOOL_TABLE`.
- Réutilise : `ui/stage-focus.ts` (T7) — `FOCUS_TOOLS` (focus sur la scène au choix du Point).

**Patron à ne pas reprendre :** recopier le curseur-nœud dans `point.ts` (deux copies divergeraient) ; ou poser le texte
comme `label` de la forme (`label.rs`, illisible dans un disque de 10 unités). Chemin de référence : `trace.ts:309-332`
(curseur), `trace.ts:425-433` (le premier geste cache le curseur). `trace.test.ts` doit rester vert **sans modification**.

**Comportement du Point :** `begin` : à moins de `ORIGIN_HANDLE_PX / 2 / zoom` de l'origine d'un repère → glisser de
l'origine (nœud par `magnetPoint` du niveau de tête, aperçu `overlay.origin`), relâché : un `SetGrid` si l'origine a bougé,
rien sinon (toucher sans glisser : rien, H2-10) ; sinon toucher → `at = magnetPoint(…)`, `runAll([AddShape ellipse
(at ± 5, trait et fond = couleur du trait courant), AddText (texte = pointLabel(nextPointName(textes de la page), axes ?
coordsOf : null), taille du texte courant, coin haut gauche à at + (8, −8 − taille)), Group(ids des deux)])` — les ids
de `AddShape` et `AddText` viennent de leurs `Change` dans le même lot : composer la commande `Group` après les deux
premières (si `runAll` ne le permet pas, composer dans un extrait comme `trace.ts` puis `ctx.insert`, une transaction).
Anneau et pastille témoin au doigt (`TraceOverlay`). Clavier : flèches → `NodeCursor` ; Entrée (`enterAction`) → pose au
curseur ; `e.key === "Enter" && e.shiftKey` hors champ et hors contrôle → origine au curseur (`SetGrid`) ; Échap → cache.
Les points posés gardent place et texte quand l'origine bouge (H1-5).

**Test rouge :** `node-cursor.test.ts` : « show au nœud ; move ×2 → deux nœuds ; isométrique : zigzag ; hide ». `point.test.ts`
(grille carreaux 40 + niveau axes origine (400, 400), fausse liaison) : 1. « toucher (482, 278) : disque au nœud (480, 280) et texte « A (2 ; 3) », groupés, une étape » ; 2. « second point (360, 400) : « B (−1 ; 0) » » ; 3. « sans repère : « A » seul » ; 4. « glisser la poignée d'origine d'une case : un SetGrid, seul le niveau axes change ; les points gardent leur texte » ; 5. « toucher la poignée sans glisser : rien » ; 6. « clavier : → montre le curseur, → → , Entrée pose « A » ; Maj+Entrée pose l'origine ; Échap cache » ; 7. « cancel, abort : rien » ; 8. « aimant coupé : point au point brut, coordonnées au centième » ; 9. « live : anneau et pastille au doigt ». `engine.test.ts` : « OG73 Point : touches du Point avant l'espace de déplacement ». `Toolbar.test.tsx` : « OG73 : rangée « Lignes » : Ligne, Tracé, Point ; Point actif : Aimant affiché sur une page à grille ». `mirror.test.ts` : « OG73 repère : les axes du Repère sont des lignes candidates ».

**Commande bornée :** `cd /home/adminjd/projets/roomboard-wt/og73-grille-classe && pnpm --filter @roomboard/web exec vitest run src/engine/tools/node-cursor.test.ts src/engine/tools/point.test.ts src/engine/tools/trace.test.ts src/engine/engine.test.ts src/ui/Toolbar.test.tsx src/engine/tools/mirror.test.ts src/ui/grid-gestures.test.ts src/engine/input/router.test.ts 2>&1 | tail -15` — rouge, puis vert ; `trace.test.ts` identique (aucun diff sur ce fichier).

**Contraintes (recopiées) :**
- Ne commencer que si OG72 (PR 93) est dans `origin/main` et intégrée à la branche.
- Worktree `/home/adminjd/projets/roomboard-wt/og73-grille-classe` ; toute commande commence par `cd` dans ce dossier.
- Tests bornés ; jamais `pnpm -r test` ni `scripts/verifier.sh`. TDD : rouge d'abord. Une étape par point, une par déplacement d'origine.
- Tactile d'abord : poignée de 48 px, anneau et pastille au doigt ; clavier : flèches, Entrée, Maj+Entrée, Échap ; aucune touche seule pour le Point (H2-6).
- Textes visibles exacts (« Point », « A (2 ; 3) » avec « ; » et « − ») ; vocabulaire OH6 ; icône Lucide au commit 7981a0798a.
- Recoupement PR 102 (OH12, laser) : `DrawTool`, `ToolFactories`, `TOOL_TABLE` — conflit de liste à résoudre en gardant les deux.
- Commits en anglais, auteur `jejeasterix <jejeasterix@users.noreply.github.com>`, terminés par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

**Interdits :** `git add -A`, `git add .`, `git commit -a`, tout `--force` ; aucun seuil relevé, aucun test désactivé ou
sauté ; ne pas toucher au fichier d'état ni au plan ; relecteurs au premier plan (`run_in_background: false`).

**Terminé quand :** commande verte, `trace.test.ts` inchangé et vert, commit `feat(web): point tool with coordinates, movable origin, shared node cursor (OG73 L4)`, lignes `Réutilisation :`.

### Tâche T20 — L4 — Essai navigateur S5 et captures (ne part qu'avec OG72 (PR 93) dans origin/main)
<a id="tache-t20"></a>

**Objectif :** S5 au doigt puis au clavier, sans `blur()`, deux tailles, captures. Cadrage : D39, S5.

**Fichiers :** `scripts/essais/grille-classe-navigateur.mjs`, `docs/design/captures/grille-outils-de-classe/`.

**Interfaces :**
- Consomme : T17 à T19 ; structure de l'essai (T8).
- Produit : `s5(ctx)`.
- Réutilise : `scripts/essais/gestes.mjs` — `touchDrag`, `tapAt`, `saved`, `readState`, `press` ; `scripts/essais/grille-ecole-navigateur.mjs` — ouverture de la galerie et « Appliquer ».

**Comportement S5 :** galerie, modèle « Repère », Appliquer → état relu : niveau `axes`, origine au centre ; outil Point
(rangée « Lignes ») ; toucher le nœud (2 ; 3) → texte « A (2 ; 3) » ; nœud (−1 ; 0) → « B (−1 ; 0) » ; glisser la poignée
d'origine d'une case à droite → un `SetGrid` (une étape : `Control+z` la défait seule) ; enregistrer, rouvrir (`readState`) :
niveau `axes` intact ; si L3 est fusionné : forme choisie, « Symétrique », toucher l'axe des ordonnées → copie miroir ;
export PDF par la CLI (`node apps/cli/dist/roomboard.mjs export <fichier> <tmp>.pdf`, code 0). Clavier : `Tab` jusqu'au Point,
`Enter` (focus sur la scène), flèches, `Enter` → « C … » ; `Shift+Enter` → origine au curseur. Poignée d'origine ≥ 48 px
(lecture `Lire : S5.<tag>.poignee=48`). Captures : `avant-repere-<tag>.png` (galerie, tuile Repère), `apres-repere-<tag>.png`
(axes, points A et B).

**Test rouge :** lancer l'essai avec `s5` sur la construction d'avant T17-T19 : `ÉCHEC — … S5`.

**Commandes bornées :**
1. W, puis `cd /home/adminjd/projets/roomboard-wt/og73-grille-classe && pnpm --filter @roomboard/web build 2>&1 | tail -3 && pnpm --filter @roomboard/cli build 2>&1 | tail -2 && node scripts/essais/grille-classe-navigateur.mjs 2>&1 | tail -30` — `grille classe (OG73) : OK`, lignes `ok — … S5` (desktop, ipad-820), S1 à S4 toujours OK.
2. `… node scripts/essais/grille-classe-navigateur.mjs --captures 2>&1 | tail -6` ; captures décrites.
3. `… node scripts/essais/grille-ecole-navigateur.mjs 2>&1 | tail -3 && node scripts/essais/grille-trace-navigateur.mjs 2>&1 | tail -3` — OK.

**Contraintes (recopiées) :**
- Ne commencer que si OG72 (PR 93) est dans `origin/main` et intégrée à la branche.
- Worktree `/home/adminjd/projets/roomboard-wt/og73-grille-classe` ; toute commande commence par `cd` dans ce dossier.
- Cargo par W seulement (`nice -n 19 … -j 2`, `flock ~/.cache/tmp/roomboard-build-1.lock` sans `-w`, jamais `CARGO_TARGET_DIR`).
- Preuves bornées ; jamais `scripts/verifier.sh`. Essai doigt puis clavier, **sans `blur()`**, 1 280 × 900 et 820 × 1 180 ; cibles ≥ 48 px. Captures par `--captures` seulement. Vocabulaire OH6.
- Commits en anglais, auteur `jejeasterix <jejeasterix@users.noreply.github.com>`, terminés par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

**Interdits :** `git add -A`, `git add .`, `git commit -a`, tout `--force` ; aucun seuil relevé, aucun test désactivé ou
sauté ; ne pas toucher au fichier d'état ni au plan ; relecteurs au premier plan (`run_in_background: false`).

**Terminé quand :** preuves 1 à 3 vertes, captures commitées et décrites, commit `test(web): coordinate grid browser trial (OG73 L4)`, lignes `Réutilisation :`.

---

## Écarts au cadrage (décidés par ce plan)

1. `planCells` rend `CellPlan { commands, tooMany }` (et non `Command[]`) ; `ToolContext.notice?` neuf pour « Trop de cases… » (D12).
2. `cmd_fill_cells` : un `id` doit désigner un `fill` `cells: true` de la page ; id inconnu ou zone C8 : `BadFill` (D4 précisé).
3. Sortie du mode Axe : le HUD du Tracé n'a pas de bouton « Annuler » ; sortie par Échap, nouveau toucher de « Symétrique » (`aria-pressed`), changement d'outil ou de page (D23).
4. Fichiers hors de la carte d'impact : `app/workspace.ts`, `ui/item-state.ts` (T15), `ui/stage-focus.ts` (T7), `engine/input/router.test.ts` lu en T19.
5. Captures « avant / après » : prises dans la même construction, avant puis après chaque geste (pas d'une construction d'`origin/main`).
6. CLI de L1 regroupée dans la tâche de preuves T8 ; CLI de L3 dans T12 ; CLI de L4 dans T17.
7. `paintAxes(…, scale)` : `scale` = pixels d'appareil par px CSS ; lignes du mode Axe calculées sur la sélection élargie de 2000 / zoom.
