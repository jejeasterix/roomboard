# OK25 · Zone quadrillée — PLAN

> Exécution : étage 3 de nouvelle-feature — la session qui a cadré exécute.

**Spec** : `docs/plans/ok25-zone-quadrillee-cadrage.md` · **Gabarit** : chantier · **Branche** : `feat/ok25-zone-quadrillee`

| id | titre | dépend de | fichiers touchés | worktree | qui | preuve | scénario | section |
|----|-------|-----------|------------------|----------|-----|--------|----------|---------|
| T1 | Cœur : vue `zone`, `SetZoneGrid` | — | `crates/roomboard-core/src/{element,commands,document,grid}.rs`, `crates/roomboard-core/tests/zone_grid.rs` | partagé | session | cargo test ≥ 1 test `zone_grid` | S2, S5 | #tache-t1 |
| T2 | Cœur : aimant et lignes d'une zone | T1 | `grid.rs`, `document.rs`, `tests/zone_grid.rs` | partagé | session | cargo test `snap_inside_zone*`, `zone_lines*` | S1, S3, S4 | #tache-t2 |
| T3 | Pont Wasm et types TS | T2 | `crates/roomboard-wasm/src/lib.rs`, `apps/web/src/core/{api,wasm-core}.ts` et tests | partagé | session | vitest `wasm-core`, contrat des miroirs | S2 | #tache-t3 |
| T4 | Rendu écran et PDF | T3 | `apps/web/src/engine/render/canvas2d.ts`, `zone-paint.ts` (+ test) | partagé | session | vitest `zone-paint` | S3, S5 | #tache-t4 |
| T5 | Modèle TS : grille d'un modèle, PNG de repli, pose | T3 | `apps/web/src/grid-zone.ts` (+ test) | partagé | session | vitest `grid-zone` | S1, S2 | #tache-t5 |
| T6 | Outil « Zone quadrillée » (doigt, Entrée) | T5 | `engine/tools/grid-zone.ts`, `tool.ts`, `engine.ts`, `board-session.ts`, `class-tools.ts`, `toolbar.ts`, `keys.ts`, `gesture.ts`, `tool-options.ts`, `stage-focus.ts`, icônes, Aide | partagé | session | vitest `grid-zone-tool`, `class-tools`, `shortcuts` | S1, S2 | #tache-t6 |
| T7 | Barre : « Quadrillage », galerie ; bouton du Créateur | T6 | `object-bar.ts`, `item-state`, `toolbar-host.ts`, `GridPanel.tsx`, popover neuf | partagé | session | vitest `object-bar`, `GridPanel` | S2 | #tache-t7 |
| T8 | CLI : champ `zone` | T3 | `apps/cli/src/…`, `scripts/essais/cli-essai.mjs` | partagé | session | `CLI : OK` | S5 | #tache-t8 |
| T9 | Essai navigateur, captures, `verifier.sh --e2e` | T7 | `scripts/essais/ok25-zone-quadrillee-navigateur.mjs`, `scripts/verifier.sh`, `scripts/tests/verifier-e2e.test.sh`, `docs/design/captures/zone-quadrillee/` | partagé | session | essai local OK, CI `e2e` verte | S1–S5 | #tache-t9 |

Global Constraints : vocabulaire de `apps/web/vocabulaire-interdit.json` ; cibles ≥ 48 px ; aucune dépendance ; marge Wasm
≥ 32 768 o ; tests rouges d'abord ; commandes bornées (`sortie-courte.cjs`, `suite-vm.cjs`).

### Tâche T1 — Cœur : vue `zone`, `SetZoneGrid`
- Interfaces : `ElementView.zone: Option<GridView>` (image seule) ; `Command::SetZoneGrid { id: String, grid: Option<GridInput> }`.
- Réutilise : `grid::read(txn, &MapRef)`, `grid::write(txn, &MapRef, Option<&GridInput>)`, `grid::validate`.
- Tests rouges : pose + lecture ; refus sur un trait (`UnknownElement`/`BadGrid`) ; même grille : aucune étape ; annulation ;
  aller-retour d'enregistrement (`save`/`load`) ; copie (`extract`/`insert`) garde la grille.
- Terminé : tests verts, `cargo clippy -D warnings` propre.

### Tâche T2 — Cœur : aimant et lignes d'une zone
- Interfaces : `grid::snap_delta_with(b, d, snap: impl Fn((f64,f64)) -> Option<(f64,f64)>)` ; `grid::zone_lines(g, m, bw, bh, min_step, min_dot_step) -> Option<GridLines>` ; `Document::snap_point`/`snap_delta` par zone (D5, D6).
- Réutilise : `grid::snap_point(g, clip, p)`, `grid::lines(g, clip, rect, …)`.
- Tests rouges : point dedans aimanté à la zone ; dehors à la grille de page ; zone au-dessus d'une autre ; zone tournée de 90° ; zone agrandie (cases constantes) ; zone exclue de son propre déplacement ; lignes de zone dans la boîte.
- Terminé : tests de grille existants verts sans réécriture.

### Tâche T3 — Pont Wasm et types TS
- Interfaces : wasm `set_zone_grid(id, visible, snap, above, kinds, colors, lines, nums)`, `clear_zone_grid(id)`, `zone_lines(kinds, colors, lines, nums, m, bw, bh, min_step, min_dot)` ; TS `Command` `SetZoneGrid`, `ImageElement.zone?: GridView`, `CoreDocument.zoneLines(grid, matrix, w, h, minStep, minDotStep)`.
- Réutilise : `grid_input` (lib.rs), `gridArgs`, `toGridLines` (wasm-core.ts).
- Tests : `wasm-core` vrai module (contrat D33), miroirs (OJ70).

### Tâche T4 — Rendu écran et PDF
- `paintElement` : image à `zone` → `paintZone` (lignes du cœur, `paintGrid`), matrice provisoire comprise ; cache par clé.
- Réutilise : `paintGrid` (`grid-paint.ts`), `MIN_GRID_PX`, `MIN_DOT_PX`.

### Tâche T5 — Modèle TS
- `zoneTemplates()` (D15), `zoneGrid(t, scale)`, `zoneBox(center, t, scale)` (D16, 8 × 5), `zonePng(grid, w, h, sx, sy)` (PNG de repli), `placeZone`, `replaceZoneGrid` (D17).
- Réutilise : `withTemplate`, `toGrid`, `withSnap`, `draftOf` (`grid-edit.ts`) ; `placeCarrier`, `replaceCarrier` (`web-place.ts`) ; `encodePng`.

### Tâche T6 — Outil « Zone quadrillée »
- Patron `createFrameTool` (`tools/frame.ts`) : glisser → zone au rectangle ; Entrée → zone 8 × 5 au centre ; l'outil rend la main à la Sélection avec la zone choisie.
- Panneau de l'outil : galerie des modèles (D13, D15). Aide : `GRID_GESTURES` + ligne « Zone quadrillée ».

### Tâche T7 — Barre et Créateur
- « Quadrillage » (zone choisie seule) ouvre la galerie ; choix → `replaceZoneGrid`, une étape ; « Image » masquée pour une zone.
- Créateur : bouton « Zone quadrillée » qui ferme la boîte et choisit l'outil avec le modèle montré.

### Tâche T8 — CLI
- `FORMAT_LOTS` et la sortie JSON des éléments portent `zone` ; `cli-essai.mjs` lit une zone posée par `run`.

### Tâche T9 — Essai navigateur
- Bureau 1 600 px et iPad 820 px (`touch`), puis clavier : poser, choisir le quadrillage, tracer dedans (aimant), dehors (brut), déplacer, redimensionner, enregistrer, rouvrir, PDF. Captures 2x. Ligne à part dans `verifier.sh --e2e`.
