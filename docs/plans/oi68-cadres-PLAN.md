# Plan d'exécution OI68 · cadres (diapositives), cadre A4, export PDF par cadre

> Exécution : étage 3 de nouvelle-feature — l'orchestrateur lit la table, une tâche = sa section.

**Spec :** `docs/plans/oi68-cadres-cadrage.md` (v2, commit 89211fb9) · demande : `~/.cache/tmp/oi68-brief.md`
**But :** l'outil Cadre (W) dessine des diapositives qui gardent et coupent leur contenu ; un cadre A4 portrait ou paysage se pose en un geste ; l'export PDF (web et CLI) donne une page par cadre ; le mode Présenter défile les cadres.
**Architecture :** un cadre est un élément `kind: "frame"` que le cœur garde comme inconnu, sans forme pour lui (DA1, D27) ; tout le reste vit côté TS dans `apps/web/src/engine/frames.ts` (DA3) : ordre, membres calculés (DA2), chevauchement, A4, création par gabarit `.rbitem` (D29). Export par unités (DA5), présentateur existant étendu (DA4).
**Pile :** Rust (`roomboard-core`, yrs), TypeScript + Solid (`apps/web`), CLI Node (`apps/cli`), Playwright (essai), pdf-lib.
**Dossier de travail :** `/home/adminjd/.cache/tmp/oi68-clone` (branche `feat/oi68-cadres`). Toutes les tâches y travaillent l'une après l'autre (colonne worktree = `clone`).

## Table des tâches

| tâche | titre | fichiers touchés | worktree | subagent | preuve | scénario | section | dépend de |
|---|---|---|---|---|---|---|---|---|
| T1 | Cœur Rust : cadre sans forme, nom, gabarit, mesure Wasm | `crates/roomboard-core/src/{geometry.rs,label.rs,element.rs,media.rs,model3d.rs}`, `crates/roomboard-core/tests/cadres.rs`, `crates/roomboard-core/tests/fixtures/cadre-modele.rbitem`, `docs/essais/taille-wasm.md` (+ fusion `origin/main`) | clone | implementeur-tdd | `cargo test -p roomboard-core --test cadres` ≥ 7 tests dont `cadre_sans_forme_pour_le_coeur` ; `element_inconnu`, `etiquettes` verts ; tailles des 2 modules relevées, marge principal ≥ 33 091 o | S5 | #tache-t1 | — |
| T2 | Pont TS : `label` des inconnus, faux cœur, gabarit embarqué | `apps/web/src/core/{api.ts,wasm-core.ts,fake-core.ts,wasm-core.contract.test.ts,fake-core.test.ts}`, `apps/web/src/engine/{frame-template.ts,frame-template.test.ts}` | clone | concepteur-critique | vitest `wasm-core.contract.test.ts` ≥ 1 test `OI68 cadre` par cœur (faux et wasm), `frame-template.test.ts` ≥ 2 tests | S5 | #tache-t2 | T1 |
| T3 | Module `frames.ts` (ordre, membres, chevauchement, A4, création, collage) | `apps/web/src/engine/{frames.ts,frames.test.ts}`, `apps/web/src/grid-edit.ts`, `apps/web/src/grid-edit.test.ts` | clone | concepteur-critique | vitest `frames.test.ts` ≥ 14 tests dont `addFrame : un lot, rang au-dessus du dernier cadre` | S1, S2, S3 | #tache-t3 | T2 |
| T4 | Outil Cadre, touche W, Cadre A4 (options), bouton par données | `apps/web/src/engine/tools/{frame.ts,frame.test.ts,tool.ts}`, `apps/web/src/engine/{engine.ts,engine-frames.test.ts}`, `apps/web/src/engine/input/{gesture.ts,keys.ts,keys.test.ts}`, `apps/web/src/app/board-session.ts`, `apps/web/src/main.ts`, `apps/web/src/toolbar.ts`, `apps/web/src/toolbar.test.ts`, `apps/web/src/class-tools.ts`, `apps/web/src/class-tools.test.ts`, `apps/web/src/ui/{icons.ts,tool-options.ts,OptionsPanel.tsx,stage-focus.ts,ClassToolsSheet.test.tsx}` | clone | implementeur-tdd | vitest `frame.test.ts` ≥ 5, `engine-frames.test.ts` ≥ 4 (`W choisit le Cadre`), `keys.test.ts`, `class-tools.test.ts`, `toolbar.test.ts` verts | S1, S3 | #tache-t4 | T3 |
| T5 | Sélection et moteur : emporter les membres, refuser le chevauchement, A4 proportionné, ordre, copie | `apps/web/src/engine/tools/{frame-drop.ts,frame-drop.test.ts,select.ts,select.test.ts}`, `apps/web/src/engine/render/overlay.ts`, `apps/web/src/engine/{engine.ts,engine-frames.test.ts}`, `apps/web/src/app/{board-session.ts,fragments.ts}` | clone | concepteur-critique | vitest `frame-drop.test.ts` ≥ 5, `select.test.ts` ≥ 4 tests `OI68`, `engine-frames.test.ts` ≥ 4 tests T5 ; `zone-s6-banc.test.ts` vert | S1, S2, S3 | #tache-t5 | T4 |
| T6 | Rendu : coupe au bord, habillage (bord, nom), rien à l'export | `apps/web/src/engine/render/{canvas2d.ts,canvas2d.test.ts}` | clone | implementeur-tdd | vitest `canvas2d.test.ts` ≥ 6 tests `OI68` | S1, S3 | #tache-t6 | T5 |
| T7 | Actions de cadre : barre d'objet, renommer, Calques, marques de scène, Aide | `apps/web/src/engine/{engine.ts,engine-frames.test.ts}`, `apps/web/src/ui/{object-bar.ts,object-bar.test.ts,item-state.ts,FrameNamePopover.tsx,FrameNamePopover.test.tsx,OptionsPanel.tsx,shortcuts.ts,shortcuts.test.ts,rb.css}`, `apps/web/src/app/{toolbar-host.ts,toolbar-host.test.ts,workspace.ts,layer-list.ts,layer-list.test.ts,stage-tags.ts,stage-tags.test.ts}`, `apps/web/src/toolbar.ts` | clone | implementeur-tdd | vitest `object-bar.test.ts`, `FrameNamePopover.test.tsx` ≥ 3, `layer-list.test.ts`, `stage-tags.test.ts`, `shortcuts.test.ts`, `vocabulaire.test.ts` verts | S1, S2 | #tache-t7 | T6 |
| T8 | Export PDF web : une page par cadre, A4 exact, pages entières | `apps/web/src/app/{pdf-export.ts,pdf-export.test.ts,pdf-convert.ts,pdf-convert.test.ts,workspace.ts,toolbar-host.ts}`, `apps/web/src/toolbar.ts`, `apps/web/src/ui/icons.ts`, `apps/web/src/ui/App.tsx` | clone | concepteur-critique | vitest `pdf-export.test.ts` ≥ 5 tests `OI68` (595,28 × 841,89), `pdf-convert.test.ts` ≥ 1 | S3 | #tache-t8 | T7 |
| T9 | CLI : opération `frame`, `--pages-entieres`, FORMAT_LOTS, `cli-essai.mjs` | `apps/cli/src/{ops.ts,ops.test.ts,session.ts,exporter.ts,main.ts,args.ts,formats.ts,export.test.ts}`, `scripts/essais/cli-essai.mjs` | clone | implementeur-tdd | vitest `apps/cli` `export.test.ts` ≥ 2 tests `OI68`, `ops.test.ts` ≥ 1 ; `node scripts/essais/cli-essai.mjs` → `CLI : OK` | S3, S5 | #tache-t9 | T8 |
| T10 | Présenter les cadres | `apps/web/src/app/{present.ts,present.test.ts}`, `apps/web/src/engine/{engine.ts,engine-frames.test.ts}`, `apps/web/src/engine/render/canvas2d.ts`, `apps/web/src/ui/{App.tsx,object-bar.ts}`, `apps/web/src/app/toolbar-host.ts`, `apps/web/src/ui/shortcuts.ts` | clone | implementeur-tdd | vitest `present.test.ts` ≥ 5 tests `OI68`, `present-keys.test.ts` vert | S4 | #tache-t10 | T9 |
| T11 | Essai navigateur, branchement `--e2e`, captures, documents | `scripts/essais/oi68-cadres-navigateur.mjs`, `scripts/verifier.sh`, `scripts/tests/verifier-e2e.test.sh`, `docs/design/captures/cadres/*.png`, `docs/essais/cadres.md` | clone | implementeur-tdd | `node scripts/essais/oi68-cadres-navigateur.mjs` code 0, ≥ 20 lignes `ok —`, PDF 2 pages 841,89 × 595,28 puis 595,28 × 841,89 ; `bash scripts/tests/verifier-e2e.test.sh` vert ; 4 captures 2x | S1, S2, S3, S4, S5 | #tache-t11 | T10 |

11 tâches, un lot. Ordre = priorités du brief : 1 (T1 à T7), 2 (T3, T4), 3 (T8, T9), 4 (T10), essai (T11).

## Global Constraints

- G1 TDD : test rouge d'abord, lancé et vu rouge, puis le code.
- G2 Aucun seuil, délai ou test relevé, désactivé ou sauté (`skip`, `only`, `todo` interdits).
- G3 Aucune dépendance nouvelle.
- G4 Aucun code copié d'Excalidraw (principe seulement).
- G5 Vocabulaire : aucun mot de `apps/web/vocabulaire-interdit.json` à l'écran, jamais « frame » à l'écran, rien ajouté à `apps/web/vocabulaire-dette.json` ; libellés exacts de D35 : « Cadre », « Cadre A4 portrait », « Cadre A4 paysage », « Diapo N », « Mettre dans un cadre », « Retirer du cadre », « Présenter les cadres », « Exporter en PDF (pages entières) », « Deux cadres ne peuvent pas se chevaucher. », « du contenu hors des cadres n'est pas exporté ».
- G6 Tactile d'abord (cibles ≥ 48 px, appui long, événements de pointeur, jamais de glisser HTML5), clavier ensuite ; chaque geste a sa touche.
- G7 Bouton ajouté par les données des outils (`TOOL_TABLE`, `CLASS_TOOLS`, `ACTION_TABLE`, `tool-options`), jamais par la mise en page des barres (`toolbar-profiles.ts` inchangé).
- G8 Icônes Lucide, trait 1,5.
- G9 Git : `git add <fichier>` fichier par fichier (jamais `-A`, `--all`, `.`), jamais `commit -a` ; message en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; `git push` sans `--force` après chaque tâche.
- G10 Suites complètes par `node ~/.claude/scripts/vm/suite-vm.cjs -- <commande>` ; build lourd hors `verifier.sh` sous `flock ~/.cache/tmp/roomboard-build-1.lock`, `nice -n 19`, `-j 2` ; aucun `tauri build`.
- G11 Wasm : marge du module principal ≥ 35 139 − 2 048 = 33 091 o (taille ≤ 1 539 773 o sous le plafond 1 572 864 o), jamais sous `MARGE_MIN_PRINCIPAL` 32 768 o ; aucun plafond changé ; `opt-level = "z"` refusé.
- G12 Comportement inchangé hors zone ; un fichier sans cadre s'ouvre et s'exporte à l'identique.
- G13 Design : bord au repos 1 px d'écran `#888888` (`--rf-gray-500`), cadre choisi 2 px `#6044EB` (`--rf-violet-600`), nom Inter 14 px graisse 500 `#6B7280` (`--rf-text-muted-aa`), chevauchement `#E74C3C` (`--rf-danger`), masque de présentation `#F5F5F8` (`--rf-gray-50`) ; aucun littéral `48px` neuf dans `rb.css`.
- G14 Rapport de tâche : une ligne `Réutilisation : appelé <module>` ou `Réutilisation : écart — <pourquoi>` par ligne `Réutilise :` de la section.

Commandes bornées (préfixe commun) : `cd /home/adminjd/.cache/tmp/oi68-clone &&`. Vitest d'un fichier web : `cd /home/adminjd/.cache/tmp/oi68-clone/apps/web && pnpm exec vitest run <fichier> 2>&1 | tail -15` (motif de réussite : `Tests  N passed`, N ≥ le nombre attendu, aucun `FAIL `). CLI : même forme depuis `apps/cli`. Rust : `cd /home/adminjd/.cache/tmp/oi68-clone && flock ~/.cache/tmp/roomboard-build-1.lock nice -n 19 cargo test -j 2 -p roomboard-core --test <nom> 2>&1 | tail -25` (motif : `test result: ok. N passed`). Motif d'échec du profil : `test result: FAILED`, `error[`, `FAIL `, code non nul.

## Review Focus

1. Cadre qui chevaucherait un autre après glisser, redimensionnement, dessin, « Mettre dans un cadre », A4, collage ou duplication : jamais deux cadres qui se recouvrent (D5, D19, D31) → tests T3 `overlaps`, `placeRect`, `settleInserted`, T5 `frame-drop clash`, T5 `select : lâcher refusé`.
2. Ancien lecteur et aller-retour : un cadre lu, gardé, réécrit à l'identique ; les autres inconnus inchangés (D3, S5) → T1 `aller_retour_cadre`, `set_shape_label_refuse_un_autre_inconnu`, T2 contrat.
3. Annulation d'une création, d'un enveloppement, d'un collage de cadre en un seul geste (lots T37, D29) → T4 `engine-frames : Ctrl+Z une fois retire le cadre`, T7 `wrapInFrame : une étape`, T5 `duplication : un lot`.
4. Export : page sans cadre inchangée, page à fond PDF inchangée, A4 exact en points, ordre des diapos, avis hors cadres (D20 à D22) → T8.
5. Membre à cheval : élément dont le centre est dehors jamais coupé ni emporté ; élément « retiré » qui ne tombe pas dans le cadre voisin (D4, D12) → T3 `frameMembers`, `unwrapDelta`, T6 `coupe`.

## Carte des fichiers

- Créés : `crates/roomboard-core/tests/cadres.rs`, `crates/roomboard-core/tests/fixtures/cadre-modele.rbitem`, `apps/web/src/engine/frame-template.ts`, `apps/web/src/engine/frames.ts`, `apps/web/src/engine/tools/frame.ts`, `apps/web/src/engine/tools/frame-drop.ts`, `apps/web/src/ui/FrameNamePopover.tsx`, `apps/web/src/engine/engine-frames.test.ts`, `scripts/essais/oi68-cadres-navigateur.mjs`, `docs/essais/cadres.md`, captures.
- Modifiés : voir la colonne « fichiers touchés ». Non touchés (à garder verts) : `toolbar-profiles.ts`, `cell-drop.ts`, `eraser.ts`, `camera.ts`, `thumbnail.ts`, `pdf-overlay*.ts`, `crates/roomboard-wasm/src/lib.rs`, `commands.rs`, `KNOWN_KINDS`.

---

<a id="tache-t1"></a>
### Tâche T1 — Cœur Rust : cadre sans forme, nom, gabarit, mesure Wasm

**Objectif :** le cœur garde `kind: "frame"` comme inconnu, sans forme (ni toucher, ni rectangle, ni boîte, ni mur du pot) ; `SetShapeLabel` accepte un cadre ; `UnknownView.label` ; fixture-gabarit `cadre-modele.rbitem` ; mesure Wasm.

**Fichiers :** `crates/roomboard-core/src/geometry.rs:145-165` (`read_form`), `crates/roomboard-core/src/label.rs:21-62` (`read_label`, `cmd_set_shape_label`), `crates/roomboard-core/src/element.rs:170-176, 792-803` (`UnknownView`, `unknown_view`), `crates/roomboard-core/src/media.rs:824`, `crates/roomboard-core/src/model3d.rs:792` (`label: None` dans les `UnknownView { … }` existants), créés `crates/roomboard-core/tests/cadres.rs`, `crates/roomboard-core/tests/fixtures/cadre-modele.rbitem` ; `docs/essais/taille-wasm.md` (relevé OI68).

**Interfaces :**
- Produit : `pub const FRAME_KIND: &str = "frame";` (`element.rs`) ; `UnknownView { source_kind, w, h, #[serde(skip_serializing_if = "Option::is_none")] label: Option<String> }` (JSON : `unknown.label`, absent si vide) ; `pub(crate) fn label_of<T: ReadTxn>(txn: &T, e: &MapRef) -> Option<String>` (`label.rs`, la chaîne non vide de la clé `label`, appelée par `read_label` et `unknown_view`) ; `read_form` : bras `Some(FRAME_KIND) => None` avant le bras générique.
- Produit : fixture `cadre-modele.rbitem` = fragment d'une page, trois éléments `kind: "frame"`, matrice identité, ids fixes `cadre` (w 1, h 1), `cadre-a4-portrait` (210 × 297), `cadre-a4-paysage` (297 × 210). Lue par T2 (`FRAME_TEMPLATE_IDS`).
- Réutilise : `crates/roomboard-core/src/element.rs:792` `unknown_view` et `commands.rs:1532` `cmd_transform` — chemin des inconnus (`Transform`, `Delete`, `Restack`, `extract`, `insert_fragment`, `undo`) sans code neuf.
- Réutilise : `crates/roomboard-core/src/format/mod.rs:446,480` — `save_fragment(&doc, &meta, name)`, `load_fragment(bytes)` ; `crates/roomboard-core/src/copy.rs:241,308` — `extract(page, &[String])`, `insert_fragment(&src, page, dx, dy)`.
- Réutilise : `crates/roomboard-core/src/label.rs:34` `cmd_set_shape_label` — étendu (un cadre accepté, refus inchangés ailleurs).
- Réutilise : `crates/roomboard-core/tests/element_inconnu.rs:31-89` — patron de fixture (`Doc::with_client_id`, `MapPrelim`, `Document::from_update_v1`, `ROOMBOARD_REGENERER_FIXTURES`).

**Étapes :**
- [ ] 0. Fusionner `main` (la PR 147 réécrit `pdf-export.ts`, D20) : `cd /home/adminjd/.cache/tmp/oi68-clone && git fetch -q origin main && git merge --no-edit origin/main && git push` (merge, jamais rebase : la branche est poussée). Puis mesure de départ : `cd /home/adminjd/.cache/tmp/oi68-clone && flock ~/.cache/tmp/roomboard-build-1.lock nice -n 19 bash -c 'cargo build -j 2 -p roomboard-wasm --target wasm32-unknown-unknown --release && cargo build -j 2 -p roomboard-formats-wasm --target wasm32-unknown-unknown --release' 2>&1 | tail -3 && rm -rf apps/web/src/wasm apps/web/src/wasm-formats && wasm-bindgen --target web --remove-name-section --out-dir apps/web/src/wasm target/wasm32-unknown-unknown/release/roomboard_wasm.wasm && wasm-bindgen --target web --remove-name-section --out-dir apps/web/src/wasm-formats target/wasm32-unknown-unknown/release/roomboard_formats_wasm.wasm && pnpm exec wasm-opt -Oz apps/web/src/wasm/roomboard_wasm_bg.wasm -o apps/web/src/wasm/roomboard_wasm_bg.wasm && pnpm exec wasm-opt -Oz apps/web/src/wasm-formats/roomboard_formats_wasm_bg.wasm -o apps/web/src/wasm-formats/roomboard_formats_wasm_bg.wasm && stat -c '%n %s' apps/web/src/wasm/roomboard_wasm_bg.wasm apps/web/src/wasm-formats/roomboard_formats_wasm_bg.wasm` (commande Wasm de `verifier.sh:40-69`). Noter les deux tailles « départ après fusion ».
- [ ] 1. Écrire `tests/cadres.rs` (rouge). Aides : `fn frame_ybin(kind: &str) -> Vec<u8>` (une page `p1` 1920 × 1080, trois éléments ci-dessus ; `kind` paramètre pour fabriquer aussi un `hologram` de même boîte), `fn cadre_bytes() -> Vec<u8>` (écrit la fixture par `save_fragment(&Document::from_update_v1(&frame_ybin("frame"))?, &meta(), "Cadre")` si `ROOMBOARD_REGENERER_FIXTURES=1`, sinon la lit ; message d'absence avec la commande), `fn posed(kind) -> (Document, String, String)` (document blanc, `extract` de `cadre` puis `insert_fragment`, `Transform` `[400,0,0,300,100,100]` ; rend doc, page, id). Tests et assertions :
  - `cadre_modele_lu_comme_fragment` : `load_fragment(&cadre_bytes())` Ok ; `element_ids(page) == ["cadre","cadre-a4-portrait","cadre-a4-paysage"]` ; vue `kind == "unknown"`, `unknown.source_kind == "frame"`, (w, h) = (1,1), (210,297), (297,210) ; `label == None`.
  - `cadre_sans_forme_pour_le_coeur` : sur `posed` : `bounds(&[id]) == None` ; `hit_test(&page, 200.0, 200.0, 4.0) == None` ; `ids_in_rect(&page, Bounds{x0:0,y0:0,x1:2000,y1:2000})` ne contient pas `id` ; avec un rectangle `AddShape` (150,150)-(250,250) posé ensuite, `hit_test(…, 200, 200, 4)` rend le rectangle.
  - `pot_ignore_le_cadre_mais_pas_un_autre_inconnu` (D40) : document `from_update_v1(&frame_ybin("frame"))` : `zone_cells(&page, 2.0) == 0` ; même boîte en `hologram` : `zone_cells(&page, 2.0) > 0`.
  - `set_shape_label_accepte_un_cadre` : `SetShapeLabel { id, label: "Fractions" }` Ok, vue `unknown.label == Some("Fractions")` ; même texte : `version()` inchangée ; `""` : `label == None` ; `undo()` rend « Fractions ».
  - `set_shape_label_refuse_un_autre_inconnu` : sur `hologram` : `Err(CommandError::BadShape)` ; `etiquettes.rs` inchangé.
  - `cadre_suit_transform_restack_delete` : `Transform` Ok (transform = `[400,0,0,300,100,100]` composé), `Restack { ids: [id], to: 0 }` Ok, `Delete { ids: [id] }` Ok puis `element(id) == None`.
  - `aller_retour_cadre` : `save` puis `load` : vue du cadre égale (label compris) ; resave octet pour octet égal ; `load_fragment` de la fixture puis `save_fragment` = mêmes octets.
- [ ] 2. Rouge : `ROOMBOARD_REGENERER_FIXTURES=1` d'abord pour écrire la fixture (un seul fil : `-- --test-threads=1`), puis la commande bornée : `cd /home/adminjd/.cache/tmp/oi68-clone && flock ~/.cache/tmp/roomboard-build-1.lock nice -n 19 cargo test -j 2 -p roomboard-core --test cadres 2>&1 | tail -25` → au moins `cadre_sans_forme_pour_le_coeur`, `set_shape_label_accepte_un_cadre`, `pot_ignore…` rouges ; `cadre_modele_lu_comme_fragment` vert prouve H17 (sinon : repli `AddFrame` de D29, arrêter et le dire au rapport).
- [ ] 3. Code : `FRAME_KIND` ; bras `read_form` ; `label_of` + `read_label` qui l'appelle ; `cmd_set_shape_label` : si `kind == FRAME_KIND`, `current = label_of(...)`, sinon le chemin `read_shape`/`boxed` actuel (ordre des refus inchangé) ; `UnknownView.label` lu par `unknown_view` (tout inconnu, chaîne non vide) ; `label: None` dans `media.rs:824`, `model3d.rs:792`.
- [ ] 4. Vert : même commande, `test result: ok. 7 passed` au moins, noms présents ; puis `--test element_inconnu` et `--test etiquettes` et `--test pot` : `test result: ok`.
- [ ] 5. Mesure : rejouer la commande Wasm de l'étape 0, relever les deux tailles. Arrêt si la taille du principal dépasse 1 539 773 o (marge < 33 091 o) : regagner d'abord (pistes `docs/essais/taille-wasm.md:459`), sinon rapport « question au canal », jamais un plafond changé. Écrire dans `docs/essais/taille-wasm.md` un paragraphe « OI68 (T1) » : tête, tailles avant/après des deux modules, marge du principal, hausse.
- [ ] 6. `cargo fmt -p roomboard-core` puis `flock ~/.cache/tmp/roomboard-build-1.lock nice -n 19 cargo clippy -j 2 -p roomboard-core --all-targets -- -D warnings 2>&1 | tail -5` (aucun `error`).
- [ ] 7. Commit : `git add` de chaque fichier listé, message `feat(core): frame elements have no shape, accept SetShapeLabel, expose unknown label (OI68 T1)`, push.

**Preuve :** sortie `cargo test --test cadres` (≥ 7 passed, `cadre_sans_forme_pour_le_coeur` nommé), `element_inconnu` et `etiquettes` verts ; ligne `principal <taille> o, marge <m> o ; formats <taille> o`.

**Contraintes (recopiées) :** G1, G2, G3, G4, G9, G10, G11, G12.
**Interdits :** aucune variante de `Command`, aucun export Wasm neuf, `KNOWN_KINDS` inchangé, aucune édition de `crates/roomboard-wasm/src/lib.rs` ; ne pas toucher au fichier d'état.
**Terminé quand :** les tests nommés passent, la marge tient (G11), le relevé est écrit, poussé. Rapport : lignes `Réutilisation : …` pour les 4 `Réutilise :`.

---

<a id="tache-t2"></a>
### Tâche T2 — Pont TS : `label` des inconnus, faux cœur, gabarit embarqué

**Objectif :** parité Rust/TS (D27, D29) : `UnknownData.label`, faux cœur qui ne donne aucune forme à un cadre et accepte `SetShapeLabel`, gabarit du cadre chargé par chaque cœur.

**Fichiers :** `apps/web/src/core/api.ts:410` (`UnknownData`), `apps/web/src/core/wasm-core.ts:356-370` (projection `unknown` et repli), `apps/web/src/core/fake-core.ts:150-159` (`FakeUnknown`), `:1176-1181` (`localPolygon`), `:1763-1780` (`SetShapeLabel`), `:2996` et `:3093`, `:3120-3133` (`topHit`, `bounds`), créés `apps/web/src/engine/frame-template.ts`, `apps/web/src/engine/frame-template.test.ts` ; tests `wasm-core.contract.test.ts`, `fake-core.test.ts`.

**Interfaces :**
- Consomme (T1) : JSON `unknown.label?` ; fixture `crates/roomboard-core/tests/fixtures/cadre-modele.rbitem`, ids `cadre`, `cadre-a4-portrait`, `cadre-a4-paysage`.
- Produit : `export interface UnknownData { readonly sourceKind: string; readonly w: number; readonly h: number; readonly label?: string }`.
- Produit (`frame-template.ts`) : `export const FRAME_TEMPLATE_IDS = { free: "cadre", portrait: "cadre-a4-portrait", landscape: "cadre-a4-paysage" } as const;` · `export const FRAME_RBITEM_BASE64: string` (sortie de `base64 -w0` de la fixture, ligne précédée de `// vocabulaire : octets du gabarit, jamais montrés` si le contrôle la lit) · `export function frameTemplateFor(core: CoreFactory): CoreDocument` (mis en cache par `WeakMap<CoreFactory, CoreDocument>` ; `core.version() === "fake"` → `core.loadFragment` d'un JSON `{ kind: "fragment", name: "Cadre", pages: [{ id: "modele", elements: [{ id, kind: "frame", transform: [1,0,0,1,0,0], raw: { w, h } } ×3] }] }` ; sinon `core.loadFragment(Uint8Array.from(atob(FRAME_RBITEM_BASE64), c => c.charCodeAt(0)))`).
- Réutilise : `apps/web/src/core/api.ts:653` — `CoreFactory.loadFragment(bytes)` ; `:626-628` `extract`, `insertFragment`.
- Réutilise : `apps/web/src/core/fake-core.ts:3478` — chemin `FakeUnknown` (raw gardé) ; `label` lu dans `raw.label`.

**Étapes :**
- [ ] 1. Tests rouges. `frame-template.test.ts` : `FRAME_RBITEM_BASE64 décode les octets de cadre-modele.rbitem` (lecture du fichier par `node:fs` dynamique, patron `wasm-core.contract.test.ts:20-22`) ; `frameTemplateFor(fakeCore) : trois cadres aux ids fixes, boîtes 1×1, 210×297, 297×210, même objet au second appel`. Dans `wasm-core.contract.test.ts`, un `describe.each([["faux", () => fakeCore], ["wasm", () => need().core]])("OI68 cadre (%s)")` (le cas wasm sous le `skipIf` existant `:819`) : extraire `cadre` du gabarit, `insertFragment` dans `blank()`, `Transform [400,0,0,300,100,100]` → `element(id)` = `{ kind: "unknown", unknown: { sourceKind: "frame", w: 1, h: 1 } }` sans `label` ; `bounds([id]) === null` ; `hitTest(page, 200, 200, 4) === null` ; `idsInRect(page, {0,0,2000,2000})` sans `id` ; `elementIdsOfKind(page, "frame")` = `[id]` ; `SetShapeLabel "Fractions"` → `unknown.label === "Fractions"` ; même texte → `unchanged` (aide `:56`) ; `""` → pas de clé `label` ; `undo()` → « Fractions » ; `SetShapeLabel` sur un `hologram` (fixture `element-inconnu`) lève le même message dans les deux cœurs ; `save` puis `load` : vue égale. Dans `fake-core.test.ts` : `OI68 : un cadre n'a ni boîte ni toucher, un autre inconnu les garde`.
- [ ] 2. Rouge : `cd /home/adminjd/.cache/tmp/oi68-clone/apps/web && pnpm exec vitest run src/core/wasm-core.contract.test.ts src/engine/frame-template.test.ts src/core/fake-core.test.ts 2>&1 | tail -15` → `FAIL` sur les tests `OI68`.
- [ ] 3. Code : `UnknownData.label` ; `wasm-core.ts` recopie `label` s'il est une chaîne non vide (sinon refus `ELEMENT` seulement si de type non chaîne) dans `case "unknown"` et le repli `default` ; faux cœur : `const isFrame = (e: FakeElement): boolean => e.unknown?.sourceKind === "frame";` ; `localPolygon` rend `null`, `topHit` et `bounds` sautent un cadre ; vue `unknown` porte `label` de `raw.label` (chaîne non vide) ; `SetShapeLabel` : un cadre écrit ou retire `raw.label` (refus et `unchanged` comme `label.rs`), autre élément : chemin actuel ; `frame-template.ts`.
- [ ] 4. Vert : même commande, `Tests  N passed`, tests `OI68 cadre (faux)` et `OI68 cadre (wasm)` présents (le module de T1 est dans `apps/web/src/wasm`) ; `src/core/fixtures` (`element-inconnu.fake.json`) vert.
- [ ] 5. Commit `feat(core): unknown label in both cores, frames have no shape in the fake core, frame template (OI68 T2)`, push.

**Contraintes (recopiées) :** G1, G2, G3, G4, G9, G10, G12.
**Patron à ne pas reprendre :** donner au faux cœur une sorte connue `frame` (champ `e.frame`) : la parité exige le chemin `FakeUnknown` (raw gardé, réécrit tel quel), comme `fake-core.ts:3478-3486`. Chemin de référence : `crates/roomboard-core/src/geometry.rs:145-165` et `fake-core.ts:1171-1182`.
**Interdits :** ni `KNOWN_KINDS` du faux cœur modifié, ni `fixtures/element-inconnu.fake.json`.
**Terminé quand :** contrat vert sur les deux cœurs, poussé, lignes `Réutilisation :`.

---

<a id="tache-t3"></a>
### Tâche T3 — Module `frames.ts`

**Objectif :** DA3 : ordre des diapos, noms, membres calculés, chevauchement, A4, création en lot, enveloppe, retrait, rangs, collage ; sans DOM.

**Fichiers :** créés `apps/web/src/engine/frames.ts`, `apps/web/src/engine/frames.test.ts` ; `apps/web/src/grid-edit.ts:305-306` (exporter `A4_PT` et `PT_PER_MM`), `apps/web/src/grid-edit.test.ts` (un test d'export des deux constantes).

**Interfaces (produites, noms exacts, lus par T4 à T10) :**
```ts
export const FRAME_KIND = "frame";
export const FRAME_GAP = 32;
export const SLIDE_PREFIX = "Diapo";
export const A4_MM: readonly [number, number] = [210, 297];
export const FRAME_OVERLAP_MESSAGE = "Deux cadres ne peuvent pas se chevaucher.";
export const FRAME_EDGE_TOUCH_PX = 24; export const FRAME_EDGE_MOUSE_PX = 8; export const FRAME_NAME_PX = 24;
export type FrameShape = "free" | "portrait" | "landscape";
export type A4Orientation = "portrait" | "landscape";
export interface SlideFrame { readonly id: string; readonly rect: Bounds; readonly name: string | null; readonly label: string; readonly a4: A4Orientation | null }
export interface Tally { steps: number }
export interface FrameWrite { readonly change: Change; readonly id: string }
export function isFrameView(v: ElementView | null | undefined): v is UnknownElement;      // kind unknown, sourceKind "frame"
export function frameRectOf(v: UnknownElement): Bounds;                                   // transformBounds(transform, 0,0,w,h)
export function a4Of(v: UnknownElement): A4Orientation | null;                            // w,h exactement 210×297 ou 297×210
export function slideFramesOfViews(views: readonly ElementView[]): readonly SlideFrame[]; // ordre des vues ; label = name ?? `Diapo ${rang}`
export function slideFrames(doc: Pick<CoreDocument, "elementIdsOfKind" | "element">, page: string): readonly SlideFrame[];
export function frameAt(frames: readonly SlideFrame[], x: number, y: number): SlideFrame | null;
export function frameMembers(doc: Pick<CoreDocument, "elementIds" | "element" | "bounds">, page: string, frames: readonly SlideFrame[]): ReadonlyMap<string, string>; // élément → cadre, centre de bounds([id])
export function carriedIds(doc: Pick<CoreDocument, "elementIdsOfKind" | "element" | "elementIds" | "bounds">, page: string, ids: readonly string[]): string[]; // ids ∪ membres de leurs cadres, ordre de la page
export function overlaps(frames: readonly SlideFrame[], rect: Bounds, except?: ReadonlySet<string>): boolean; // recouvrement strict (bords qui se touchent : non)
export function frameAwareBounds(doc: Pick<CoreDocument, "bounds" | "element">): CoreDocument["bounds"]; // D39
export function frameHit(frames: readonly SlideFrame[], x: number, y: number, zoom: number, touch: boolean): string | null; // D16 : nom (bande FRAME_NAME_PX au-dessus du bord haut) ou bord (± 24 px au doigt, ± 8 px souris), jamais l'intérieur ; le plus haut d'abord
export function frameAwareDoc(doc: CoreDocument, view: () => { readonly zoom: number; readonly touch: boolean }): CoreDocument; // Proxy : bounds, hitTest (frameHit puis cœur), idsInRect (+ cadres contenus entiers) ; le reste délégué (méthodes liées à la cible)
export function a4Size(page: PageView | null, o: A4Orientation): readonly [number, number];  // mmToWorld(scaleOf(page, null), 210|297)
export function placeRect(w: number, h: number, center: readonly [number, number], frames: readonly SlideFrame[]): Bounds; // centré ; s'il chevauche : x0 = max(x1 des cadres) + FRAME_GAP, y0 = y0 du dernier cadre de l'ordre
export function wrapRect(b: Bounds): Bounds;                                              // b ± FRAME_GAP
export function unwrapDelta(member: Bounds, frame: Bounds, frames: readonly SlideFrame[]): readonly [number, number]; // à droite du cadre (+32) ; si le centre visé tombe dans un cadre : à droite du cadre le plus à droite
export function rankAfterFrames(stack: readonly string[], id: string, before: readonly SlideFrame[]): number; // `to` de Restack : juste au-dessus du dernier de `before` ; 0 sans cadre
export function frameStepTo(stack: readonly string[], frames: readonly SlideFrame[], id: string, dir: "up" | "down"): number | null; // un cran parmi les cadres ; null au bout
export function mergeChanges(a: Change, b: Change): Change;
export function addFrame(doc: CoreDocument, template: CoreDocument, page: string, shape: FrameShape, rect: Bounds, tally: Tally): FrameWrite; // extract(gabarit, [FRAME_TEMPLATE_IDS[shape]]) → insertFragment → Transform [rw/w,0,0,rh/h,x0,y0] → Restack rankAfterFrames ; tally.steps += 1 par écriture qui change la version ; extrait libéré (finally)
export function settleInserted(doc: CoreDocument, page: string, inserted: readonly string[], tally: Tally): Change | null; // D31 : cadres arrivés qui chevauchent → Transform [1,0,0,1,dx,0] de tout `inserted` ; puis chaque cadre arrivé rangé à la suite des diapos ; null sans cadre arrivé
```
- Consomme (T2) : `FRAME_TEMPLATE_IDS`, `UnknownData.label`.
- Réutilise : `apps/web/src/core/api.ts:576` — `elementIdsOfKind(page, "frame")` puis `element(id)` pour confirmer.
- Réutilise : `apps/web/src/instruments/units.ts:21,50` — `scaleOf(page, null)`, `mmToWorld(scale, mm)`.
- Réutilise : `apps/web/src/grid-edit.ts:305-306` — `A4_PT`, `PT_PER_MM` exportées (étendre : deux `export`, aucune copie).
- Réutilise : `apps/web/src/engine/tools/handles.ts:125` — `transformBounds(m, b)`.
- Réutilise : `apps/web/src/engine/engine.ts:1155-1163` — patron `mergeChange` (recopié en `mergeChanges` exporté ; T5 peut faire pointer le moteur dessus).

**Tests à écrire (`frames.test.ts`, faux cœur + `frameTemplateFor(fakeCore)`) :**
- `slideFrames : ordre de la page, « Diapo 1 », « Diapo 2 », nom gardé, renumérotation après Restack` (D6, D7).
- `a4Of : 210×297 portrait, 297×210 paysage, 1×1 null`.
- `frameMembers : centre dedans membre, centre dehors non, cadre jamais membre` (Review Focus 5, D4).
- `carriedIds : cadre + membres, ordre de la page ; sans cadre : ids inchangés`.
- `overlaps : recouvrement vrai, bords qui se touchent faux, except ignoré` (Review Focus 1).
- `frameAwareBounds : boîte d'un cadre seul = rect, union avec un rectangle`.
- `frameHit : bord au doigt à 20 px d'écran oui, intérieur non, nom au-dessus oui, souris à 12 px non`.
- `frameAwareDoc : hitTest rend le cadre par son bord puis le cœur ; idsInRect ajoute un cadre contenu entier ; version() délégué`.
- `a4Size : page par défaut = 210 × 1920/297 et 297 × 1920/297` (D19).
- `placeRect : centré sans cadre ; à droite du plus à droite (+32) si chevauchement` (D19).
- `unwrapDelta : à droite du cadre ; jamais dans le cadre voisin` (D12, Review Focus 5).
- `rankAfterFrames et frameStepTo : rangs de Restack, null au bout`.
- `addFrame : un lot, rang au-dessus du dernier cadre` : 2 cadres puis du contenu ; `tally.steps === 3` (ou 2 si Restack sans effet) ; nouveau cadre dernier dans `slideFrames`, sous le contenu ; boîte = rect ; A4 `a4 === "portrait"`.
- `settleInserted : copie collée sur un cadre → décalée à droite, dernière diapo ; sans cadre arrivé : null` (D31, Review Focus 1).

**Étapes :** [ ] 1 tests rouges · [ ] 2 `cd /home/adminjd/.cache/tmp/oi68-clone/apps/web && pnpm exec vitest run src/engine/frames.test.ts src/grid-edit.test.ts 2>&1 | tail -15` → FAIL · [ ] 3 code · [ ] 4 même commande : `Tests  ≥ 15 passed`, nom `addFrame : un lot, rang au-dessus du dernier cadre` présent · [ ] 5 commit `feat(engine): frames module — slide order, computed members, overlap, A4, creation lot (OI68 T3)`, push.

**Contraintes (recopiées) :** G1, G2, G3, G4, G5 (messages exacts), G9, G10, G12.
**Patron à ne pas reprendre :** un champ d'appartenance par élément (patron `cell` de 0322) ou une liste de membres tenue en mémoire : l'appartenance est recalculée du document (DA2) ; cache seulement par version et page, comme `cell-drop.ts:38-56`. Aucune copie d'`A4_PT`.
**Terminé quand :** tests verts, aucune dépendance au DOM (`frames.ts` n'importe rien de `ui/` ni `app/`), poussé, lignes `Réutilisation :`.

---

<a id="tache-t4"></a>
### Tâche T4 — Outil Cadre, touche W, Cadre A4, bouton par données

**Objectif :** S1 (dessiner au doigt, W, Entrée) et S3 (A4 portrait, paysage, au doigt et au clavier) ; bouton « Cadre » dans Outils de classe (D18), options A4 (D19).

**Fichiers :** créés `apps/web/src/engine/tools/frame.ts`, `apps/web/src/engine/tools/frame.test.ts`, `apps/web/src/engine/engine-frames.test.ts` ; `apps/web/src/engine/tools/tool.ts:18-68, 176-180` (contexte, `FrameTool`), `apps/web/src/engine/input/gesture.ts:6` (`DrawTool` + `"frame"`), `apps/web/src/engine/input/keys.ts:300-305` (`ToolKeyChoice` + `"frame"`, `TOOL_KEYS` `w: "frame"`), `keys.test.ts:503`, `apps/web/src/engine/engine.ts` (`ToolFactories` `:150-162`, `EngineDeps` `:180-197`, `EngineState` `:80-110`, `Engine` `:395-430`, `inertPolygon` `:480`, `ctx` `:1360-1395`, outils `:1401-1434`, touches `:2032-2040`, état publié `:804-872`), `apps/web/src/app/board-session.ts:60-90, 376-418` (`SessionShared.frameTemplate`, `frame: (ctx) => createFrameTool(ctx)`, `frameTemplate` passé au moteur), `apps/web/src/main.ts:233-234` (`frameTemplate: () => frameTemplateFor(core)`), `apps/web/src/toolbar.ts:103-124` (`frame: { label: "Cadre", choice: "frame" }`), `toolbar.test.ts`, `apps/web/src/class-tools.ts:19-22` (`{ item: tool("frame") }` juste après `action("present")`), `class-tools.test.ts`, `apps/web/src/ui/ClassToolsSheet.test.tsx`, `apps/web/src/ui/icons.ts` (tracé `frame` de Lucide : quatre lignes `M22 6H2`, `M22 18H2`, `M6 2v20`, `M18 2v20` ; `TOOL_ICONS.frame = "frame"`), `apps/web/src/ui/tool-options.ts:12-29, 50-60` (`OptionKey` `"frameA4"`, `OPTION_ORDER` après `"elastic"`, `OPEN_BY_DEFAULT`, `BY_TOOL.frame = ["frameA4"]`), `apps/web/src/ui/OptionsPanel.tsx:64, 549-573` (libellé `frameA4: "Cadre A4"`, corps : deux boutons `data-frame-a4="portrait|landscape"`, icônes `rectangle-vertical` / `rectangle-horizontal`, libellés « Cadre A4 portrait » / « Cadre A4 paysage », `onClick={() => props.engine().placeA4(o)}`, `placeA4` ajouté au type de `props.engine`), `apps/web/src/ui/stage-focus.ts:4` (`"frame"` dans `FOCUS_TOOLS`).

**Interfaces :**
- Consomme (T3) : `slideFrames`, `overlaps`, `FRAME_OVERLAP_MESSAGE`, `a4Size`, `placeRect`, `addFrame`, `Tally`, `FrameShape`, `A4Orientation`, `SlideFrame` ; (T2) `frameTemplateFor`.
- Produit (`tool.ts`) : `ToolContext.addFrame?(shape: FrameShape, rect: Bounds): string | null` ; `ToolContext.placeA4?(o: A4Orientation): string | null` ; `export interface FrameTool extends GestureTool { key(e: KeyLike): boolean }`.
- Produit (`frame.ts`) : `export function createFrameTool(ctx: ToolContext): FrameTool` — glisser : aperçu `ShapePreview` rectangle `#888888`, largeur `1 / zoom`, `fill: null` ; relâché sous `MIN_SHAPE_PX` (`shape.ts:19`) sur un axe : rien ; chevauchement : `ctx.notice(FRAME_OVERLAP_MESSAGE)`, rien d'écrit ; sinon `ctx.addFrame("free", rect)` ; l'outil reste choisi. `key` : Entrée (`enterAction`) → `placeA4("portrait")`, Maj+Entrée (même garde, Maj permise) → `"landscape"`, répétition prise sans effet, puis `ctx.labelDone(id)` (Sélection, cadre choisi).
- Produit (moteur) : `ToolFactories.frame?(ctx: ToolContext): FrameTool` ; `EngineDeps.frameTemplate?: () => CoreDocument` ; `Engine.placeA4(o: A4Orientation): string | null` (rect = `placeRect(...a4Size(page, o), viewCenter, frames)`, lot `addFrame`, cadre choisi) ; `EngineState.frames?: readonly SlideFrame[]` (page montrée) ; fonction interne `writeLot<T extends { readonly change: Change }>(write: (t: Tally) => T): T | null` = `commit(() => { try { return write(t).change } finally { lotWidth = Math.max(1, t.steps) } }, false)` (patron `runAll`, `engine.ts:1166-1180`).
- Réutilise : `apps/web/src/engine/tools/polygon.ts:116-243` — patron de l'outil (brouillons par pointeur, `live`, `key` Entrée au centre, `labelDone`).
- Réutilise : `apps/web/src/engine/engine.ts:1378` — `viewCenter()` ; `:1045` `commit` et `:1086-1106` lots T37.
- Réutilise : `apps/web/src/toolbar.ts:103` `TOOL_TABLE`, `apps/web/src/class-tools.ts:19` `CLASS_TOOLS`, `apps/web/src/ui/tool-options.ts:50` `BY_TOOL`, `apps/web/src/ui/icons.ts:283` `TOOL_ICONS` — entrées de table.

**Tests à écrire :**
- `frame.test.ts` : `glisser pose un cadre libre au rectangle (addFrame appelé une fois, rect normalisé)` ; `geste minuscule : rien` ; `chevauchement : notice « Deux cadres ne peuvent pas se chevaucher. », addFrame jamais appelé` ; `Entrée : placeA4("portrait") puis labelDone(id)` ; `Maj+Entrée : landscape ; Ctrl+Entrée : non prise`.
- `engine-frames.test.ts` (nouveau fichier ; doublures `Frames`, `FakeRenderer` recopiées de `engine.test.ts:42-110`, `fakeCore`, `frameTemplate: () => frameTemplateFor(fakeCore)`, `tools.frame: createFrameTool`) : `W choisit le Cadre` (`engine.key(key("w"))` vrai, `state().tool === "frame"`) ; `placeA4("portrait") : un cadre A4 au centre de la vue, choisi, state().frames[0].label === "Diapo 1"` ; `Ctrl+Z une fois retire le cadre posé` (Review Focus 3) ; `placeA4 deux fois : le second à droite du premier, sans chevauchement`.
- `keys.test.ts` : `W → frame ; F reste polygon`. `toolbar.test.ts` : `TOOL_TABLE.frame.label === "Cadre"`. `class-tools.test.ts` et `ClassToolsSheet.test.tsx` : la ligne Cadre est la dernière de l'onglet Classe (révisé au tour 5, voir D18).

**Étapes :** [ ] 1 tests rouges · [ ] 2 `cd /home/adminjd/.cache/tmp/oi68-clone/apps/web && pnpm exec vitest run src/engine/tools/frame.test.ts src/engine/engine-frames.test.ts src/engine/input/keys.test.ts src/class-tools.test.ts src/toolbar.test.ts src/ui/ClassToolsSheet.test.tsx src/ui/icons.test.ts 2>&1 | tail -15` → FAIL · [ ] 3 code · [ ] 4 même commande verte (`frame.test.ts` ≥ 5, `engine-frames.test.ts` ≥ 4 passés, `W choisit le Cadre` nommé) ; plus `src/engine/engine.test.ts src/vocabulaire.test.ts` verts · [ ] 5 `pnpm exec tsc --noEmit -p . 2>&1 | tail -5` sans erreur · [ ] 6 commit `feat(frames): frame tool, W key, A4 frame from the options panel (OI68 T4)`, push.

**Contraintes (recopiées) :** G1, G2, G3, G4, G5, G6 (W et Entrée / Maj+Entrée pour chaque geste du doigt), G7 (barre par défaut inchangée), G8, G9, G10, G12, G13.
**Interdits :** `toolbar-profiles.ts`, `Toolbar.tsx`, `router.ts` (bascule à la paume) non touchés.
**Terminé quand :** tests verts, poussé, lignes `Réutilisation :`.

---

<a id="tache-t5"></a>
### Tâche T5 — Sélection et moteur : membres, chevauchement, A4, ordre, copie

**Objectif :** D8, D9, D5, D16, D31, D32, D6 (Ctrl+↑/↓) : choisir un cadre par son nom ou son bord ; le glisser emporte ses membres (une `Transform`) ; refus d'un chevauchement au lâcher et au redimensionnement ; A4 proportionné ; cible surlignée ; Ctrl+↑/↓ un cran parmi les cadres ; copier, dupliquer, glisser une copie emportent le contenu et posent la copie à droite.

**Fichiers :** créés `apps/web/src/engine/tools/frame-drop.ts`, `apps/web/src/engine/tools/frame-drop.test.ts` ; `apps/web/src/engine/tools/select.ts:176` (5e paramètre `frameDrop?: FrameDrop`), `:350-361` (`matrixOf` : `keep = shift || frameDrop?.keepsRatio(selection)`), `:491-508` (fantômes et `hidden` sur `carried` en `move`/`copy`, `target` = `cellDrop?.target ?? frameDrop?.target(selection, m)`, `clash`), `:770-780` (relâché : `clash` → `ctx.notice(FRAME_OVERLAP_MESSAGE)` et rien ; copie : `ctx.duplicate(frameDrop?.carried(selection) ?? selection, …)` ; `Transform` sur `carried` en `move`), `select.test.ts` ; `apps/web/src/engine/render/overlay.ts:54-80` (`clash?: Bounds | null`) ; `apps/web/src/engine/engine.ts` (`selectTool` créé avec `{ ...ctx, doc: frameAwareDoc(doc, () => ({ zoom: camera.zoom, touch: lastPointer === "touch" })) }` `:1399` ; `reorder` `:725-729` ; `duplicate` `:1888-1902` sur `carriedIds` ; `insertFragment` `:1980-1990` en `writeLot` + `settleInserted` ; `selectionWithMembers()`), `engine-frames.test.ts` ; `apps/web/src/app/board-session.ts:401` (`createSelectTool(ctx, cellDrop(ctx), traceHud, cellMenu, createFrameDrop(ctx))`) ; `apps/web/src/app/fragments.ts:196-198` (`encodeSelection` : `carriedIds(v.doc, page, selection)`).

**Interfaces :**
- Consomme (T3) : `frameAwareDoc`, `slideFrames`, `frameMembers`, `frameAt`, `overlaps`, `carriedIds`, `frameStepTo`, `settleInserted`, `mergeChanges`, `FRAME_OVERLAP_MESSAGE` ; (T4) `writeLot`.
- Produit (`frame-drop.ts`) :
```ts
export interface FrameDrop {
  carried(selection: readonly string[]): string[];                 // D8 : sélection ∪ membres de ses cadres, ordre de la page
  target(selection: readonly string[], m: Matrix): Bounds | null;  // D32 : cadre qui contiendra le centre (sélection sans cadre)
  clash(selection: readonly string[], m: Matrix): Bounds | null;   // D5, D9 : boîte transformée d'un cadre qui en chevaucherait un autre
  keepsRatio(selection: readonly string[]): boolean;               // D9 : un cadre A4 seul
}
export function createFrameDrop(ctx: ToolContext): FrameDrop;      // cadres et membres lus une fois par version et par page
```
- Produit (moteur) : `Engine.selectionWithMembers(): readonly string[]` ; `EditOverlay.clash?: Bounds | null`.
- Réutilise : `apps/web/src/engine/tools/cell-drop.ts:20-56` — patron `CellDrop` (4 points d'appel, cache par version), composé : `widen` (`select.ts:338`) reste appliqué au clic, `carried` au glisser.
- Réutilise : `apps/web/src/engine/tools/handles.ts:109` — `resizeMatrix(b, h, x, y, keepRatio)` (via `keep`).
- Réutilise : `apps/web/src/engine/input/keys.ts:177-184` — `orderKey` tel quel ; `apps/web/src/engine/engine.ts:718` `restack(ids, to)`.
- Réutilise : `apps/web/src/ui/toast.ts` — avis existant par `ctx.notice` (bandeau `#etat`).

**Tests à écrire :**
- `frame-drop.test.ts` : `carried : cadre + membres, sans cadre : sélection` ; `target : centre dans un cadre → son rect ; sélection contenant un cadre → null` ; `clash : déplacé sur un autre cadre → boîte ; à côté → null` ; `keepsRatio : A4 seul vrai, libre faux, A4 + forme faux` ; `cache : relu après une écriture (version)`.
- `select.test.ts` (patron des tests existants, `createSelectTool(ctx, undefined, undefined, undefined, createFrameDrop(ctx))` avec `ctx.doc = frameAwareDoc(...)`) : `OI68 glisser un cadre par son nom : une Transform sur cadre + membres, sélection = le cadre seul` ; `OI68 lâcher sur un autre cadre : aucune commande, notice` (Review Focus 1) ; `OI68 poignée d'un A4 : proportions gardées sans Maj` ; `OI68 rectangle de sélection : un cadre contenu entier est choisi`.
- `engine-frames.test.ts` : `Ctrl+↑ sur Diapo 1 : elle devient Diapo 2 (un Restack) ; au bout : touche prise, rien` ; `duplication d'un cadre : un lot, copie à droite du dernier cadre, ses formes copiées, Ctrl+Z une fois tout retiré` (D31, Review Focus 3) ; `insertFragment d'un extrait de cadre sur lui-même : décalé, dernière diapo` ; `selectionWithMembers : cadre + membres`.

**Étapes :** [ ] 1 tests rouges · [ ] 2 `cd /home/adminjd/.cache/tmp/oi68-clone/apps/web && pnpm exec vitest run src/engine/tools/frame-drop.test.ts src/engine/tools/select.test.ts src/engine/engine-frames.test.ts 2>&1 | tail -15` → FAIL · [ ] 3 code · [ ] 4 même commande verte (≥ 13 tests nouveaux passés) ; puis à garder verts : `src/engine/engine.test.ts src/engine/tools/cell-drop.test.ts src/engine/zone-s6-banc.test.ts src/app/fragments.test.ts` (S6 égal ; s'il bouge : relever et documenter comme la PR 53, `docs/essais/c8-porte-s6.md`) · [ ] 5 commit `feat(frames): frames carry their members, refuse overlaps, keep A4 ratio, order and copy (OI68 T5)`, push.

**Contraintes (recopiées) :** G1, G2, G3, G4, G5, G6 (choix au doigt ≥ 48 px : bande ± 24 px), G9, G10, G12.
**Patron à ne pas reprendre :** élargir la *sélection* aux membres (comme `widen` le fait pour les groupes, `select.ts:607-608`) : la sélection montrée reste le cadre seul (D8) ; les membres n'entrent qu'au calcul du glisser (`carried`). Chemin de référence : `select.ts:338, 458, 777-780` et `cell-drop.ts:20-25`.
**Interdits :** `cell-drop.ts`, `eraser.ts` non touchés ; aucune écriture hors `commit`/`writeLot`.
**Terminé quand :** tests verts, S6 égal, poussé, lignes `Réutilisation :`.

---

<a id="tache-t6"></a>
### Tâche T6 — Rendu : coupe, habillage, rien à l'export

**Objectif :** D14, D15, D32, D36 : membres coupés au bord de leur cadre (écran et `paintContent`) ; un cadre n'est jamais peint en remplaçant gris ; bord et nom en dernière passe à taille d'écran constante ; jamais à l'export ni dans la miniature ; bord rouge en `clash`, violet 2 px s'il est choisi.

**Fichiers :** `apps/web/src/engine/render/canvas2d.ts:660-690` (boucle d'écran : `frames = slideFramesOfViews(views)` ; membre (centre de `source.bounds([id])` dans un cadre) peint sous `ctx.save(); rect; clip` ; cadre sauté dans la peinture des éléments ; passe d'habillage après `paintRotateHandle`), `:818-835` (`paintContent` : cadres sautés, membres coupés), `:873-874` (bras `unknown` : rien pour un cadre), `canvas2d.test.ts`. Constantes exportées dans `canvas2d.ts` : `FRAME_EDGE = "#888888"`, `FRAME_PICKED = "#6044EB"`, `FRAME_NAME_COLOR = "#6B7280"`, `FRAME_CLASH = "#E74C3C"`, `FRAME_NAME_FONT = "500 14px Inter"`.

**Interfaces :**
- Consomme (T3) : `slideFramesOfViews`, `frameAt`, `isFrameView` ; (T5) `EditOverlay.clash` ; overlay `picked?: readonly string[]` et `framesHidden?: boolean` ajoutés à `EditOverlay` ici (`overlay.ts`), le moteur pose `picked` = sélection (outil Sélection) ; `framesHidden` posé par T10.
- Produit : rien de nouveau pour les autres tâches que les champs `picked`, `framesHidden` d'`EditOverlay`.
- Réutilise : `apps/web/src/engine/render/canvas2d.ts:686-699` — patron `paintLinkBadges` (px d'écran, `forExport` exclu) pour l'habillage.
- Réutilise : `apps/web/src/engine/render/renderer.ts:70` — `SceneSource.bounds` facultatif (absent : aucune coupe, rendu inchangé).

**Tests à écrire (`canvas2d.test.ts`, contexte d'enregistrement existant du fichier) :**
- `OI68 un cadre n'est jamais peint en remplaçant gris (aucun fillRect PLACEHOLDER_FILL)`.
- `OI68 un membre est peint sous un clip au rectangle du cadre ; un élément au centre dehors sans clip` (Review Focus 5).
- `OI68 habillage : strokeRect FRAME_EDGE à 1 px d'écran et fillText « Diapo 1 » au-dessus du coin`.
- `OI68 cadre choisi (picked) : FRAME_PICKED, 2 px ; clash : FRAME_CLASH`.
- `OI68 framesHidden : ni bord ni nom`.
- `OI68 paintContent : ni bord, ni nom, ni remplaçant ; membre coupé`.

**Étapes :** [ ] 1 tests rouges · [ ] 2 `cd /home/adminjd/.cache/tmp/oi68-clone/apps/web && pnpm exec vitest run src/engine/render/canvas2d.test.ts 2>&1 | tail -15` → FAIL · [ ] 3 code (nom coupé par « … » à la largeur du cadre à l'écran) · [ ] 4 même commande verte (≥ 6 tests `OI68`), puis `src/app/thumbnail.test.ts src/app/pdf-overlay.test.ts src/engine/render/overlay.test.ts` verts · [ ] 5 commit `feat(render): clip frame members, paint frame edge and name on top, never in exports (OI68 T6)`, push.

**Contraintes (recopiées) :** G1, G2, G3, G4, G5, G9, G10, G12, G13.
**Terminé quand :** tests verts, poussé, lignes `Réutilisation :`.

---

<a id="tache-t7"></a>
### Tâche T7 — Actions de cadre : barre d'objet, renommer, Calques, marques, Aide

**Objectif :** D7, D12, D13, D26, D33, D34 : « Mettre dans un cadre », « Retirer du cadre », renommer (Entrée sur un cadre seul, double-toucher sur le nom, bouton « Renommer »), liste Calques, marques `#stage[data-frames]`, Aide.

**Fichiers :** `apps/web/src/engine/engine.ts` (méthodes ci-dessous ; `editText` `:1382` : `enterTextEdit(id) || editShapeText(id) || openFrameName(id)` ; Entrée `:2163-2166` : un cadre seul → `openFrameName`), `engine-frames.test.ts` ; `apps/web/src/ui/object-bar.ts:7-100` (ids `frame-wrap`, `frame-unwrap`, `frame-rename` ; `SHOWN` par `v.frameSelected`, `v.canWrap`, `v.inFrame` ; `PLAY` → `h.runAction(id)`), `object-bar.test.ts`, `apps/web/src/ui/item-state.ts:40-60` (`frameSelected?`, `canWrap?`, `inFrame?`), créés `apps/web/src/ui/FrameNamePopover.tsx`, `FrameNamePopover.test.tsx`, `apps/web/src/ui/OptionsPanel.tsx:821-831` (montage `<Show when={props.state().frameNaming ?? null} keyed>` sur le patron `LinkPopover`), `apps/web/src/ui/rb.css` (îlot du nom, jetons, sans `48px` littéral), `apps/web/src/ui/shortcuts.ts:5-190` (lignes D34), `shortcuts.test.ts`, `apps/web/src/app/toolbar-host.ts:43, 94-140` (`HostTargets.engine` gagne `wrapInFrame | unwrapFromFrame | openFrameName` ; `ACTIONS` `frame-wrap`, `frame-unwrap`, `frame-rename`), `toolbar-host.test.ts`, `apps/web/src/toolbar.ts:127-140` (`ACTION_TABLE` : `"frame-wrap": { label: "Mettre dans un cadre" }`, `"frame-unwrap": { label: "Retirer du cadre" }`), `apps/web/src/ui/icons.ts` (`ACTION_ICONS` : `frame-wrap: "frame"`, `frame-unwrap: "square-arrow-up-right-exit"`), `apps/web/src/app/workspace.ts:931-946` si une action y passe, `apps/web/src/app/layer-list.ts:42-90` (nom « Diapo N » ou nom, icône `frame` : `labelOf`/`iconOf` reçoivent les noms de `slideFrames(doc, page)` calculés une fois dans `units`), `layer-list.test.ts`, `apps/web/src/app/stage-tags.ts:34-75` (clés `frames` = labels joints par `|`, `frameRects` = rects `x0,y0,x1,y1` au dixième joints par `;`), `stage-tags.test.ts`.

**Interfaces :**
- Consomme (T3) : `wrapRect`, `unwrapDelta`, `addFrame`, `overlaps`, `frameAwareBounds`, `slideFrames`, `frameMembers`, `isFrameView` ; (T4) `writeLot`, `EngineState.frames`.
- Produit (moteur) : `wrapInFrame(): string | null` (D13 : sélection non vide et pas que des cadres ; rect = `wrapRect(bounds des non-cadres)` ; chevauchement : notice, null ; sinon un lot, cadre choisi) ; `unwrapFromFrame(): boolean` (D12 : membres choisis, une `Transform` par cadre via `runAll`, `unwrapDelta`) ; `openFrameName(id?: string): boolean` ; `renameFrame(id: string, label: string): boolean` (`SetShapeLabel`, retours à la ligne remplacés par une espace, vide = nom automatique) ; `closeFrameName(): void` ; `EngineState.frameNaming?: { readonly id: string; readonly label: string; readonly at: { readonly x: number; readonly y: number } } | null` (point d'écran du coin haut gauche) ; `EngineState.frameSelected?`, `canWrap?`, `inFrame?`.
- Produit (UI) : `FrameNamePopover(props: { value: string; submit(label: string): boolean | void; close(): void; style?: JSX.CSSProperties })` — champ une ligne, `maxLength` 10 000, Entrée valide, Échap ferme sans écrire, appui hors de l'îlot ferme, focus rendu ; `aria-label="Nom de la diapo"` ; `data-frame-name`.
- Réutilise : `apps/web/src/ui/LinkPopover.tsx:42-110` — patron de l'îlot (focus, Entrée, Échap, appui dehors), sans `checkLink`.
- Réutilise : `apps/web/src/app/layer-list.ts:107-135` — `dropTarget`, `stepTarget` (ordre au doigt dans Calques, inchangés) ; `apps/web/src/ui/sort-drag.ts`.
- Réutilise : `apps/web/src/ui/object-bar.ts:18-100` — tables `OBJECT_ACTIONS`, `SHOWN`, `PLAY` (entrées ajoutées, aucun `switch`).
- Réutilise : `apps/web/src/ui/shortcuts.ts:186` — format `{ id, label, touch, keys }`.

**Tests à écrire :**
- `engine-frames.test.ts` : `wrapInFrame : un cadre entoure 3 formes (+32), une étape, Ctrl+Z l'efface` (S2, Review Focus 3) ; `wrapInFrame sur cadres seuls : null` ; `unwrapFromFrame : la forme passe à droite du cadre, n'est plus membre` ; `Entrée sur un cadre seul ouvre frameNaming ; renameFrame("Fractions") : state().frames[0].label === "Fractions", une étape` ; `double toucher sur le nom (editText) ouvre frameNaming`.
- `FrameNamePopover.test.tsx` : `Entrée valide le texte` ; `Échap ferme sans submit` ; `appui dehors ferme`.
- `object-bar.test.ts` : `frame-rename montré pour un cadre seul ; frame-wrap si canWrap ; frame-unwrap si inFrame ; aucun grisé`.
- `layer-list.test.ts` : `un cadre s'appelle « Diapo 1 » ou son nom, icône frame`.
- `stage-tags.test.ts` : `frames et frameRects`.
- `shortcuts.test.ts` : lignes `frame`, `frame-a4`, `frame-rename`, `frame-order`, `frame-wrap`, `frame-unwrap`, `frame-present` présentes, chacune avec `touch` et `keys` non vides ; textes : outil Cadre « Outils de classe, onglet Classe, « Cadre », puis glisser un rectangle » / « W » ; Cadre A4 « options de l'outil Cadre » / « Entrée (portrait), Maj+Entrée (paysage) » ; renommer « toucher deux fois le nom » / « Entrée sur le cadre choisi » ; ordre « Calques : glisser, ou toucher puis Monter / Descendre » / « Ctrl+↑, Ctrl+↓ » ; mettre dans un cadre et retirer « barre de l'élément » / « barre de l'élément au clavier (Tab) » ; présenter « barre du cadre, « Présenter les cadres » » / « Ctrl+Maj+Entrée, F5 ».

**Étapes :** [ ] 1 tests rouges · [ ] 2 `cd /home/adminjd/.cache/tmp/oi68-clone/apps/web && pnpm exec vitest run src/engine/engine-frames.test.ts src/ui/FrameNamePopover.test.tsx src/ui/object-bar.test.ts src/app/layer-list.test.ts src/app/stage-tags.test.ts src/ui/shortcuts.test.ts src/app/toolbar-host.test.ts src/ui/icons.test.ts 2>&1 | tail -15` → FAIL · [ ] 3 code · [ ] 4 même commande verte, plus `src/vocabulaire.test.ts src/ui/ObjectBar.test.tsx src/ui/OptionsPanel.link.test.tsx src/ui/App.test.tsx` verts · [ ] 5 commit `feat(frames): wrap, unwrap and rename frames, layer names, stage tags, help lines (OI68 T7)`, push.

**Contraintes (recopiées) :** G1, G2, G3, G4, G5, G6, G7, G8, G9, G10, G12, G13.
**Terminé quand :** tests verts, `vocabulaire.test.ts` vert sans dette neuve, poussé, lignes `Réutilisation :`.

---

<a id="tache-t8"></a>
### Tâche T8 — Export PDF web : une page par cadre

**Objectif :** D20, D21, D22, DA5 : sur une page qui a des cadres, une page PDF par cadre dans l'ordre des diapos ; A4 = `A4_PT` (595,28 × 841,89 pt portrait, l'inverse en paysage) ; autre cadre : 842 pt de large ; page sans cadre et page à fond `pdf-page` inchangées ; avis hors cadres ; action « Exporter en PDF (pages entières) ».

**Fichiers :** `apps/web/src/app/pdf-export.ts` (après la fusion de T1 : `ExportSource` `:34-50` gagne `elementIdsOfKind?` et `element?` facultatifs ; `Snapshot` gagne `frameRect: Bounds | null`, `size: readonly [number, number] | null` ; `snapshot(doc, wholePages)` rend `{ units, outside }` ; boucle `:266-300` : `rect = p.frameRect ?? …`, page neuve `p.size ?? [NEW_PAGE_WIDTH, …]`, couleur de page OI75 peinte à la même taille ; `ExportDeps.wholePages?: boolean` ; `ExportResult.outsideFrames: boolean` ; `export const PDF_OUTSIDE_FRAMES_MESSAGE = "du contenu hors des cadres n'est pas exporté";`), `pdf-export.test.ts`, `apps/web/src/app/pdf-convert.ts:95-135` (`PdfWriteDeps.wholePages?`, avis `PDF_OUTSIDE_FRAMES_MESSAGE`), `pdf-convert.test.ts`, `apps/web/src/app/workspace.ts:620-650` (`exportPdf(opts?: { readonly wholePages?: boolean })`), `apps/web/src/app/toolbar-host.ts:72, 117` (`exportPdf?(wholePages?: boolean)`, `"export-pdf-pages": (t) => t.exportPdf?.(true)`), `apps/web/src/toolbar.ts:138` (`"export-pdf-pages": { label: "Exporter en PDF (pages entières)" }`), `apps/web/src/ui/icons.ts:298` (`"export-pdf-pages": "pdf"`), `apps/web/src/ui/App.tsx:637` (`exportPdf: (whole) => void ws.exportPdf({ wholePages: whole === true })`).

**Interfaces :**
- Consomme (T3) : `slideFrames`, `frameMembers` ; `A4_PT` (`grid-edit.ts`).
- Produit : `PDF_OUTSIDE_FRAMES_MESSAGE`, `ExportResult.outsideFrames`, `ExportDeps.wholePages`, `PdfWriteDeps.wholePages` (lus par T9).
- Réutilise : `apps/web/src/app/pdf-export.ts:166` — `exportPdf`, `OverlayRequest` (une requête par cadre, `rect` = cadre), patron `PDF_CUT_MESSAGE` `:26`.
- Réutilise : `apps/web/src/app/pdf-convert.ts:102` — `writePdfFile` (option ajoutée, chemin partagé avec la CLI).

**Tests à écrire (`pdf-export.test.ts`, patron des tests existants, pdf-lib réel) :**
- `OI68 deux cadres A4 : 2 pages, 841,89 × 595,28 puis 595,28 × 841,89 (ordre des diapos, tolérance 0,01)`.
- `OI68 cadre libre 400 × 300 : page 842 × 631,5`.
- `OI68 requêtes de superposition : rect = rect de chaque cadre`.
- `OI68 élément hors des cadres : outsideFrames vrai ; tout dedans : faux`.
- `OI68 wholePages : 1 page comme avant` ; `OI68 page sans cadre : octets de requêtes et tailles identiques à avant` ; `OI68 page à fond pdf-page : cadres ignorés` (Review Focus 4).
- `pdf-convert.test.ts` : `OI68 avis « du contenu hors des cadres n'est pas exporté »`.

**Étapes :** [ ] 1 tests rouges · [ ] 2 `cd /home/adminjd/.cache/tmp/oi68-clone/apps/web && pnpm exec vitest run src/app/pdf-export.test.ts src/app/pdf-convert.test.ts 2>&1 | tail -15` → FAIL · [ ] 3 code · [ ] 4 même commande verte (≥ 8 tests `OI68`), plus `src/app/workspace.test.ts src/app/toolbar-host.test.ts src/ui/icons.test.ts src/toolbar.test.ts` verts · [ ] 5 commit `feat(export): one PDF page per frame, exact A4, whole-page export kept (OI68 T8)`, push.

**Contraintes (recopiées) :** G1, G2, G3, G4, G5, G7, G9, G10, G12.
**Patron à ne pas reprendre :** recalculer la taille par `pageExportRect` pour un cadre, ou tirer la hauteur A4 de 842 pt de large : la page d'un cadre A4 prend `A4_PT` exact ; la clé d'une unité est (page, cadre), jamais la page seule (sinon la couleur de page et `requestOf` se mélangent). Chemin de référence : `pdf-export.ts:177-190, 266-300` (après fusion de la PR 147).
**Interdits :** `pdf-overlay.ts`, `pdf-overlay-vector.ts`, `thumbnail.ts` non touchés ; libellé de `export-pdf` inchangé (pages sans cadre).
**Terminé quand :** tests verts, poussé, lignes `Réutilisation :`.

---

<a id="tache-t9"></a>
### Tâche T9 — CLI : opération `frame`, `--pages-entieres`

**Objectif :** D23, D22 : poser un cadre en CLI, `state` le montre, `export x.pdf` suit D20-D21, `--pages-entieres` ; `FORMAT_LOTS`, tests, `cli-essai.mjs`.

**Fichiers :** `apps/cli/src/ops.ts:18` (`CLI_OPS` + `"frame"`), `ops.test.ts`, `apps/cli/src/session.ts:320-360` (cas `"frame"` : `page` (défaut : première page), soit `rect: [x0, y0, x1, y1]`, soit `a4: "portrait" | "landscape"` + `at: [x, y]` ; chevauchement → `CliError("command", FRAME_OVERLAP_MESSAGE)` ; `addFrame(tab.doc, frameTemplateFor(deps.core), page, shape, rect, { steps: 0 })` ; rend `{ change }` (ids = `[id]`, donc `$n`) ; cas `"export"` : `wholePages?: boolean`), `apps/cli/src/exporter.ts:71-98` (`exportPdfFile(session, to, wholePages = false)`, `exportWhole(session, to, wholePages?)`, avis hors cadres par `r.notices`), `apps/cli/src/main.ts:48, 217-235` (usage `[--pages-entieres]`, `parseArgs` `"--pages-entieres": "bool"`, refusé (code 2) hors `.pdf`), `apps/cli/src/args.ts` si la table des drapeaux y vit, `apps/cli/src/formats.ts:74` (note « OI68 : cadres (diapositives) : genre `frame` gardé, `state` : `unknown.sourceKind: "frame"`, `label` ; `export .pdf` : une page par cadre, `--pages-entieres` pour la page entière ; opération `{"op":"frame"}` »), `apps/cli/src/export.test.ts`, `scripts/essais/cli-essai.mjs:1012-1030` (bloc OI68 avant `CLI : OK`).

**Interfaces :**
- Consomme (T3) : `addFrame`, `slideFrames`, `overlaps`, `placeRect`, `a4Size`, `FRAME_OVERLAP_MESSAGE` ; (T2) `frameTemplateFor` ; (T8) `PdfWriteDeps.wholePages`, `PDF_OUTSIDE_FRAMES_MESSAGE`.
- Produit : opération `{"op":"frame","page":"$page:0","rect":[0,0,400,300]}` · `{"op":"frame","a4":"landscape","at":[960,540]}` ; option `export <fichier> <sortie.pdf> --pages-entieres`.
- Réutilise : `apps/cli/src/ops.ts:18` `CLI_OPS` (étendre) ; `COMMAND_TYPES` inchangé (`SetShapeLabel` déjà connue).
- Réutilise : `apps/web/src/app/pdf-convert.ts:102` `writePdfFile` (via `exporter.ts:71-93`).

**Tests à écrire :**
- `ops.test.ts` : `OI68 CLI_OPS contient frame ; ALL_COMMANDS inchangé`.
- `export.test.ts` (`describeWasm`, `warmModules`) : `OI68 frame a4 paysage puis portrait, SetShapeLabel, state : deux unknown sourceKind frame, label lu` ; `OI68 export .pdf : 2 pages 841,89 × 595,28 puis 595,28 × 841,89 ; trait hors cadre : notice « du contenu hors des cadres n'est pas exporté » ; --pages-entieres : 1 page ; --pages-entieres vers .rbitem : code 2` ; `OI68 frame qui chevauche : code 1, message exact`.
- `cli-essai.mjs` : `verifie("OI68 : cadres posés, state, export 2 pages A4, --pages-entieres 1 page", …)` — tailles lues par `pdfLib.PDFDocument.load(bytes).getPages().map((p) => p.getSize())`.

**Étapes :** [ ] 1 tests rouges · [ ] 2 `cd /home/adminjd/.cache/tmp/oi68-clone/apps/cli && pnpm exec vitest run src/ops.test.ts src/export.test.ts src/formats.test.ts 2>&1 | tail -15` → FAIL · [ ] 3 code · [ ] 4 même commande verte (≥ 4 tests `OI68`), puis `pnpm --filter @roomboard/cli build 2>&1 | tail -3 && node scripts/essais/cli-essai.mjs 2>&1 | tail -3` depuis la racine → `CLI : OK` et la ligne `OI68` · [ ] 5 commit `feat(cli): frame operation, one PDF page per frame, --pages-entieres (OI68 T9)`, push.

**Contraintes (recopiées) :** G1, G2, G3, G4, G5 (messages identiques à la page), G9, G10, G12. Écritures de la CLI seulement dans des fichiers temporaires.
**Terminé quand :** tests verts, `CLI : OK`, poussé, lignes `Réutilisation :`.

---

<a id="tache-t10"></a>
### Tâche T10 — Présenter les cadres

**Objectif :** D24, D25, DA4, S4 : le présentateur existant montre un cadre à la fois, ajusté à l'écran (avant et après le plein écran), suivant/précédent par cadre puis par page ; masque hors du cadre ; pas d'habillage en présentation ; entrée par « Présenter les cadres » (barre d'un cadre), Ctrl+Maj+Entrée, F5, « Présenter ».

**Fichiers :** `apps/web/src/app/present.ts:7-21, 73-125` (`PresentEngine` + `"slideFrames" | "fitBounds" | "presentFrame"` ; `Presenter.enter(from?: string)`, `Presenter.shown(): string | null` ; `go` par cadre ; `exit` inchangé puis `presentFrame(false, null)`), `present.test.ts` ; `apps/web/src/engine/engine.ts` (`slideFrames(): readonly SlideFrame[]` page montrée ; `fitBounds(rect: Bounds): void` = `setCamera(fitFrame(viewW, viewH, rect, fitTop()))` (`camera.ts:84`) ; `presentFrame(on: boolean, id: string | null): void` → l'overlay de `drawScene` `:1477-1499` reçoit `framesHidden: on` et `frameMask` = rect du cadre montré), `engine-frames.test.ts` ; `apps/web/src/engine/render/overlay.ts` (`frameMask?: Bounds | null`) et `canvas2d.ts` (masque `#F5F5F8` hors de `frameMask`, en dernière passe) ; `apps/web/src/ui/App.tsx:559-565, 646-648` (`present: (from) => leaveEditor(() => presenter.enter(from))`) ; `apps/web/src/app/toolbar-host.ts:52` (`present?(from?: string)` ; `ACTIONS["frame-present"]` = `t.present?.(selection du cadre seul)`) ; `apps/web/src/toolbar.ts` (`"frame-present": { label: "Présenter les cadres" }`), `apps/web/src/ui/icons.ts` (`"frame-present": "presentation"`) ; `apps/web/src/ui/object-bar.ts` (`frame-present` montré pour un cadre seul, `PLAY` → `runAction`) ; `apps/web/src/ui/shortcuts.ts` (ligne `frame-present` vérifiée).

**Interfaces :**
- Consomme (T3) `SlideFrame` ; (T6) `framesHidden`.
- Produit : `Presenter.enter(from?: string): void`, `Presenter.shown(): string | null` ; `Engine.slideFrames()`, `Engine.fitBounds(rect)`, `Engine.presentFrame(on, id)`.
- Réutilise : `apps/web/src/app/present.ts:73` — `createPresenter`, `presentKey`, `swipeDir` (touches et glisser inchangés, coffre 0353).
- Réutilise : `apps/web/src/engine/camera.ts:84` — `fitFrame(viewW, viewH, frame, top, margin)`.

**Tests à écrire (`present.test.ts`, doublure `PresentEngine` existante étendue) :**
- `OI68 enter() sur une page à cadres : fitBounds(Diapo 1), puis de nouveau après le plein écran ; shown() === id`.
- `OI68 enter(id de Diapo 2) : démarre sur Diapo 2`.
- `OI68 → : Diapo 2 ; ← : Diapo 1 ; après la dernière : nextPage puis premier cadre de la page, sinon fitPage`.
- `OI68 ← depuis la première : prevPage puis son dernier cadre`.
- `OI68 exit : outil et encre rendus, fitPage, presentFrame(false, null)`.
- `OI68 page sans cadre : comportement d'avant (fitPage)`.
- `engine-frames.test.ts` : `presentFrame(true, id) : overlay framesHidden et frameMask = rect`.

**Étapes :** [ ] 1 tests rouges · [ ] 2 `cd /home/adminjd/.cache/tmp/oi68-clone/apps/web && pnpm exec vitest run src/app/present.test.ts src/engine/engine-frames.test.ts 2>&1 | tail -15` → FAIL · [ ] 3 code · [ ] 4 même commande verte (≥ 6 tests `OI68`), plus `src/app/present-keys.test.ts src/ui/PresentLayer.test.tsx src/engine/render/canvas2d.test.ts src/ui/object-bar.test.ts src/app/toolbar-host.test.ts` verts · [ ] 5 commit `feat(present): present frames one by one in the existing presenter (OI68 T10)`, push.

**Contraintes (recopiées) :** G1, G2, G3, G4, G5, G6 (glisser et flèches, Échap), G7, G8, G9, G10, G12, G13.
**Interdits :** aucun second mode de présentation ; `PresentLayer.tsx` reste tel quel si le masque est peint par le rendu.
**Terminé quand :** tests verts, poussé, lignes `Réutilisation :`.

---

<a id="tache-t11"></a>
### Tâche T11 — Essai navigateur, `--e2e`, captures, documents

**Objectif :** D37, critère de fin : S1 à S5 joués au doigt (CDP touch) puis au clavier, bureau 1 280 × 800 et iPad 820 × 1 180, PDF relu, CLI, captures 2x.

**Fichiers :** créé `scripts/essais/oi68-cadres-navigateur.mjs` ; `scripts/verifier.sh` (ligne `node scripts/essais/oi68-cadres-navigateur.mjs` dans le bloc `--e2e`, juste après `geometrie-navigateur.mjs`, `:247` après fusion) ; `scripts/tests/verifier-e2e.test.sh` (ligne `grep -q "scripts/essais/oi68-cadres-navigateur.mjs" scripts/verifier.sh || ko "oi68-cadres-navigateur absent de verifier.sh"` après `:122`) ; `docs/design/captures/cadres/{bureau-diapos,bureau-export,ipad-diapos,ipad-presenter}.png` ; `docs/essais/cadres.md` (gestes et touches, pour la PR et l'Aide).

**Interfaces :**
- Consomme : marques `#stage[data-tool]`, `[data-frames]`, `[data-frameRects]` (T7), `data-selection`, `data-elements`, `data-camera` ; boutons `button[data-item="frame"]` (planche), `[data-frame-a4="portrait"]` (T4), `[data-selection-action="frame-wrap"]` etc. (T7), `[data-frame-name] input` (T7) ; CLI `apps/cli/dist/roomboard.mjs`.
- Réutilise : `scripts/essais/geometrie-navigateur.mjs:1-115` — en-tête, `check`, `lire`, `shot`, `touch`, `drag`, `longPress`, `toPage`, `camera` (patron recopié dans le nouveau fichier, rien d'importé de lui).
- Réutilise : `scripts/essais/commun.mjs` — `serve`, `loadPlaywright`, `frames`, `item`, `clickItem`, `watchToasts`, `toastsSince` ; `scripts/essais/gestes.mjs` — `newPage`, `attr`, `waitAttr`, `tapAt`, `saved`, `readState` ; `scripts/essais/fabriques/pdf.mjs` — `readLibs`, `readPdf`.

**Contenu de l'essai (chaque `check` lit une valeur, `lire —` imprimée avant la capture) :**
- S1 doigt : page Infini ; planche Outils de classe › Cadre ; deux glissers → `data-frames == "Diapo 1|Diapo 2"` ; texte et image posés dans Diapo 1 ; image glissée à moitié dehors → pixel hors du cadre = couleur de page (`pixelAt`) ; glisser Diapo 1 par son nom → `frameRects` et boîte du texte décalées du même vecteur ; Ctrl+Z une fois → revenues ; glisser Diapo 2 sur Diapo 1 → `frameRects` inchangé, bulle « Deux cadres ne peuvent pas se chevaucher. ». Clavier : W (`data-tool == "frame"`), Entrée → 3 cadres, le dernier à droite ; Entrée, taper « Fractions », Entrée → `data-frames` contient `Fractions`.
- S2 : rectangle de sélection sur 3 formes, « Mettre dans un cadre » → un cadre de plus ; Ctrl+Z → un de moins ; « Retirer du cadre » → la forme à droite ; Ctrl+D sur un cadre → copie à droite, formes copiées (`data-elements`) ; Suppr d'un cadre → ses formes restent.
- S3 : « Cadre A4 portrait » puis « Cadre A4 paysage » au doigt (puis Entrée, Maj+Entrée sur une page neuve) ; coin du portrait glissé → rapport w/h = 210/297 ± 0,5 % ; Ctrl+↓ sur le portrait → paysage en Diapo 1 ; trait hors cadres ; export PDF (`page.waitForEvent("download")`) → `readPdf` : 2 pages ; tailles `PDFDocument.load(bytes).getPages().map(p => p.getSize())` = 841,89 × 595,28 puis 595,28 × 841,89 (± 0,01) ; contenu coupé : texte d'un membre à cheval absent de la page voisine ; bulle « du contenu hors des cadres n'est pas exporté » ; « Exporter en PDF (pages entières) » → 1 page. CLI : fichier enregistré (`saved`) puis `node apps/cli/dist/roomboard.mjs export <f> <tmp>/out.pdf` → 2 pages, `--pages-entieres` → 1.
- S4 : Diapo 1 choisie, « Présenter les cadres » → `data-camera` ajustée sur le cadre ; glisser vers la gauche → Diapo 2 ; ← → Diapo 1 ; Échap → outil rendu. Ctrl+Maj+Entrée → premier cadre.
- S5 : enregistrer, rouvrir (`readState`) : cadres, noms, ordre identiques ; fichier sans cadre exporté → 1 page comme avant ; pot dans un cadre vide → fond de page coloré.
- `--captures <dossier>` : `bureau-diapos`, `bureau-export`, `ipad-diapos`, `ipad-presenter` (jamais sous `verifier.sh --e2e`).

**Étapes :** [ ] 1 écrire l'essai ; le lancer avant la dernière retouche éventuelle pour le voir échouer sur un contrôle connu (rouge) · [ ] 2 construire : `cd /home/adminjd/.cache/tmp/oi68-clone && flock ~/.cache/tmp/roomboard-build-1.lock nice -n 19 pnpm --filter @roomboard/web build 2>&1 | tail -3 && pnpm --filter @roomboard/cli build 2>&1 | tail -3` · [ ] 3 `node scripts/essais/oi68-cadres-navigateur.mjs 2>&1 | tail -40` → code 0, ≥ 20 lignes `ok —`, lignes `lu — pdf=2 pages 841.89x595.28 595.28x841.89` · [ ] 4 `node scripts/essais/oi68-cadres-navigateur.mjs --captures docs/design/captures/cadres` puis regarder les 4 images (bord fin, nom lisible, coupe nette, masque) · [ ] 5 `bash scripts/tests/verifier-e2e.test.sh 2>&1 | tail -3` vert ; `node scripts/essais/oh12-outils-classe-navigateur.mjs` et `node scripts/essais/geometrie-navigateur.mjs` verts · [ ] 6 `docs/essais/cadres.md` (gestes et touches, relevés) · [ ] 7 commit `test(e2e): OI68 frames browser trial, wired into verifier.sh --e2e, 2x captures (OI68 T11)`, push. La suite complète (`node ~/.claude/scripts/vm/suite-vm.cjs -- bash scripts/verifier.sh --e2e`, l'e2e attend seul sa place) est lancée par l'orchestrateur à l'étage 4.

**Preuve visuelle :** lectures d'abord (`lu — frames=Diapo 1|Diapo 2`, `lu — pdf=…`, `lu — rapport=0.7071`), puis les 4 captures décrites au rapport.
**Contraintes (recopiées) :** G2 (aucun délai relevé ; essai sans seuil de temps), G3, G4, G5, G6, G9, G10, G13.
**Terminé quand :** essai vert, branché, captures écrites, poussé, lignes `Réutilisation :`.
