# OG91 — Texte fidèle dans le cœur (lot 3 de l'étude OG58) — plan d'exécution

> Exécution : étage 3 de nouvelle-feature — l'orchestrateur lit la table, une tâche = sa section.

| id | titre | dépend de | fichiers touchés | worktree | subagent | preuve | scénario | section |
|----|-------|-----------|------------------|----------|----------|--------|----------|---------|
| T1 | Cœur Rust : trois clés d'aspect, justifié, `SetStyle` | — | crates/roomboard-core/src/element.rs, crates/roomboard-core/src/style.rs, crates/roomboard-core/tests/look.rs (+ constructeurs exhaustifs de `Look`/`StylePatch` signalés par le compilateur dans crates/roomboard-core/tests/*.rs) | (partagé) | implementeur-tdd | `cargo test -p roomboard-core --test look og91` : ≥ 5 passed, noms `og91_` ; `--test look` et `--test compat_socle` : `test result: ok` | S3, S5 | #tache-t1 |
| T2 | Pont Wasm, cœurs TS à parité, vue TS, taille du module | T1 | crates/roomboard-wasm/src/lib.rs, apps/web/src/core/look.ts, apps/web/src/core/look.test.ts, apps/web/src/core/wasm-core.ts, apps/web/src/core/fake-core.ts, apps/web/src/core/wasm-core.contract.test.ts, apps/web/src/engine/tools/text.ts (type `TextStyle.textAlign` seul), docs/essais/og91-texte-fidele.md | (partagé) | concepteur-critique | contrat `-t OG91` avec `ROOMBOARD_WASM_REQUIRED=1` : ≥ 12 passed, « fausse liaison » et « vrai module wasm » présents ; `look.test.ts` vert ; `tsc --noEmit` muet ; taille Wasm relevée < 1 531 904 o | S3, S5 | #tache-t2 |
| T3 | Mise en page à interligne et espacement, dessin, pot sur un mot | T2 | apps/web/src/engine/text-layout.ts, apps/web/src/engine/text-layout.test.ts, apps/web/src/engine/render/canvas2d.ts, apps/web/src/engine/render/canvas2d.test.ts, apps/web/src/engine/fill-target.ts, apps/web/src/engine/fill-target.test.ts | (partagé) | implementeur-tdd | vitest des 3 fichiers `-t OG91` : ≥ 8 passed ; fichiers entiers verts (`text-layout.test.ts:35`, `:75` compris) ; `zone-s6-banc.test.ts` vert | S2 | #tache-t3 |
| T4 | Style courant, outil Texte et zone de saisie | T3 | apps/web/src/engine/item-style.ts, apps/web/src/engine/item-style.test.ts, apps/web/src/engine/tools/text.ts, apps/web/src/engine/tools/text.test.ts, apps/web/src/app/text-editor.ts, apps/web/src/app/text-editor.test.ts, apps/web/src/engine/engine.ts (`textToolStyle` seul) | (partagé) | implementeur-tdd | vitest des 3 fichiers de test `-t OG91` : ≥ 9 passed ; `engine.test.ts` vert ; `tsc --noEmit` muet | S2 | #tache-t4 |
| T5 | Panneau : deux sections, hauteur recalculée en une étape | T3, T4 | apps/web/src/ui/tool-options.ts, apps/web/src/ui/tool-options.test.ts, apps/web/src/ui/OptionsPanel.tsx, apps/web/src/ui/OptionsPanel.test.tsx, apps/web/src/engine/engine.ts (`patchOf`, `setItem`), apps/web/src/engine/engine.test.ts, apps/web/src/engine/tools/text.ts (`refit`) | (partagé) | concepteur-critique | vitest des 3 fichiers de test `-t OG91` : ≥ 7 passed ; `vocabulaire.test.ts`, `RadioChoices.test.tsx` verts ; `tsc --noEmit` muet | S1 | #tache-t5 |
| T6 | Justifié : mise en lignes, souligné, export, case logée, 4e segment | T5 | apps/web/src/engine/text-layout.ts, apps/web/src/engine/text-layout.test.ts, apps/web/src/engine/render/canvas2d.test.ts, apps/web/src/engine/render/record-ctx.test.ts, apps/web/src/engine/table-geom.ts, apps/web/src/engine/table-geom.test.ts, apps/web/src/engine/item-style.ts, apps/web/src/engine/item-style.test.ts, apps/web/src/ui/OptionsPanel.tsx, apps/web/src/ui/OptionsPanel.test.tsx, apps/web/src/ui/icons.ts, apps/web/src/ui/icons.test.ts | (partagé) | implementeur-tdd | vitest des 6 fichiers de test `-t OG91` : ≥ 9 passed ; fichiers entiers verts ; `vocabulaire.test.ts` vert | S1 | #tache-t6 |
| T7 | Flux BoardList Rust et TS à parité (`12, 3` et `14`) | T2 | crates/roomboard-formats/src/board.rs, crates/roomboard-formats/src/board/read.rs, crates/roomboard-formats/src/board/write.rs, crates/roomboard-formats/src/flipchart/read.rs, crates/roomboard-formats/tests/board_roundtrip.rs, apps/web/src/platform/board-list.ts, apps/web/src/platform/board-list.test.ts, apps/web/src/app/board-io.ts, apps/web/src/app/board-io.test.ts, docs/plans/usage-c13-lot1-svg-iwb-ubz-PLAN.md | (partagé) | concepteur-critique | `cargo test -p roomboard-formats og91` : ≥ 3 passed ; `cargo test -p roomboard-formats board` ok ; vitest `board-list.test.ts board-io.test.ts -t OG91` : ≥ 5 passed, fichiers entiers verts | S4 | #tache-t7 |
| T8 | Import PDF : interligne mesuré, bloc justifié marqué, fabrique de paragraphes | T7 | apps/web/src/platform/pdf-board.ts, apps/web/src/platform/pdf-board.test.ts, scripts/essais/fabriques/pdf.mjs, scripts/essais/fabriques/pdf.d.mts | (partagé) | implementeur-tdd | vitest `pdf-board.test.ts -t OG91` : ≥ 5 passed dont l'intégration pdf.js ; `pdf-board.test.ts:56-61`, `pdf-objects.test.ts`, `fabrique-pdf.test.ts` verts | S4, S5 | #tache-t8 |
| T9 | Reflux vérifié d'un bloc justifié, branchement page, CLI | T6, T8 | apps/web/src/app/pdf-editable.ts, apps/web/src/app/pdf-editable.test.ts, apps/web/src/main.ts, apps/cli/src/formats.ts, apps/cli/src/formats.test.ts, apps/cli/src/main.test.ts, apps/cli/src/ops.test.ts, scripts/essais/cli-essai.mjs | (partagé) | concepteur-critique | vitest web `pdf-editable.test.ts -t OG91` : ≥ 5 passed ; vitest cli `formats.test.ts main.test.ts ops.test.ts` verts, ≥ 2 tests `OG91` ; `node --check scripts/essais/cli-essai.mjs` ; `tsc --noEmit` muet | S4, S5 | #tache-t9 |
| T10 | Essai navigateur (doigt, clavier), mesure tracemonkey, captures 2x | T5, T6, T9 | scripts/essais/og91-texte-fidele-navigateur.mjs, scripts/essais/og91-pdf-mesure.mjs, scripts/essais/commun.mjs, scripts/essais/og93-notebook-ssim.mjs, scripts/verifier.sh, scripts/tests/verifier-e2e.test.sh, docs/essais/og91-texte-fidele.md, docs/design/captures/imports-texte/ | (partagé) | implementeur-tdd | `node scripts/essais/og91-texte-fidele-navigateur.mjs` : `OG91 texte fidèle : OK` ; `bash scripts/tests/verifier-e2e.test.sh` code 0 ; `og91-pdf-mesure.mjs` : ligne SSIM et chevauchements relevée ; ≥ 6 captures | S1, S2, S3, S4 | #tache-t10 |

**Ordre** : une tâche à la fois, dans le même worktree, dans l'ordre de la table (interligne et espacement T1 à T5, justifié T6, flux et import T7 à T9, essais T10). Repli du budget (D34) : si le temps manque, T9 se réduit à son repli (`softenJustified` sans reflux, lignes coupées partout) et le reflux devient un reste écrit ; le reste du justifié reste livré.

**Goal** : chaque texte porte un interligne, un espace avant et après ses paragraphes et peut être justifié ; écran, zone de saisie et export PDF suivent ; l'import PDF modifiable remplit ces valeurs.

**Architecture** : le cœur Rust garde la donnée (trois clés `f64` du `Look`, domaines, `SetStyle`, `SetText`) ; la page garde la géométrie (`layoutRich(…, spacing, align)`, dessin, hauteur, zone, panneau, reflux) ; la hauteur arrive au cœur mesurée (`FormatText` hauteur seule dans le même `runAll`).

**Tech Stack** : Rust (yrs, wasm-bindgen), TypeScript, SolidJS, Vitest, pdf.js, pdf-lib, Playwright.

**Spec** : `docs/plans/og91-texte-fidele-cadrage.md` (fait foi : décisions D1 à D34, DA1 à DA7).

## Global Constraints

- GC1 — Tests rapides bornés : `cd /home/adminjd/projets/roomboard-wt/og91-texte-fidele && export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH && nice -n 19 cargo test -p <crate> -j 2 <filtre> 2>&1 | tail -15` ; `nice -n 19 pnpm --filter @roomboard/web exec vitest run <fichiers> [-t OG91] 2>&1 | tail -15` (CLI : `--filter @roomboard/cli`). Jamais `CARGO_TARGET_DIR` différent (verifier.sh lit `target/`). Une suite complète passe par `node ~/.claude/scripts/vm/suite-vm.cjs -- <commande>`. Aucun `verifier.sh` dans les tâches (l'orchestrateur le joue). Contrôle de types : `nice -n 19 pnpm --filter @roomboard/web exec tsc --noEmit 2>&1 | tail -20` (sortie vide attendue).
- GC2 — Taille : module Wasm principal mesuré à 1 468 404 o sur main (plafond 1 572 864 o, marge 104 460 o) ; ce qui peut vivre en TS y vit ; aucun plafond touché ; `opt-level = "z"` refusé ; marge restante sous 40 960 o : arrêt et retour au cadrage (D11).
- GC3 — Commits : auteur `jejeasterix <jejeasterix@users.noreply.github.com>` (`git -C <worktree> -c user.name=jejeasterix -c user.email=jejeasterix@users.noreply.github.com commit …`), messages en anglais, fin `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Fichiers ajoutés un par un (jamais `git add -A`/`.`, jamais `commit -a`). Pas de `--force`. Rust : `cargo fmt -p <crate>` avant le commit.
- GC4 — Tactile d'abord (cibles ≥ 48 px, appui long, événements de pointeur), clavier ensuite ; vocabulaire à l'écran en mots de tous les jours, aucun terme technique ; icônes Lucide, jetons `docs/design/charte.md`.
- GC5 — Aucun test désactivé, sauté, ni seuil relevé ; les essais existants restent verts sans réécriture de fond (une attente figée qui liste les champs ou les notes se complète, elle ne se réécrit pas).
- GC6 — Zones voisines (OG89, OG90, OG99) : brancher, ne pas réécrire.
- GC7 — Worktree partagé `/home/adminjd/projets/roomboard-wt/og91-texte-fidele` : toutes les commandes le visent ; ne pas toucher `docs/sessions/og91-texte-fidele-etat.md`.
- GC8 — Le rapport de chaque tâche porte, par ligne `Réutilise :` de sa section, `Réutilisation : appelé <module>` ou `Réutilisation : écart — <pourquoi>`. Aucun module neuf hors des deux scripts d'essai de T10.

## Review Focus

1. Fichier ancien sans aucune des trois clés (S3, D4, U3) : mêmes lignes, même hauteur, réenregistré sans clé — T1 (`compat_socle` vert), T2 (contrat « texte sans valeur : aucune clé »), T10 (S3 au navigateur).
2. Valeur illisible ou hors domaine écrite par un autre client dans le `Y.Map` (D5, G12) : lue neutre, gardée, jamais réécrite — T1 `og91_unreadable_kept_and_justify_read`.
3. Flux BoardList avec une valeur hors domaine (D23) : valeur omise, texte gardé (jamais « liste de tableau invalide ») — T7 `OG91 hors domaine omis`.
4. Justifié sur des lignes particulières (D7, H1-6) : dernière ligne, ligne avant `\n`, mot seul coupé par graphème, ligne vide : jamais étirées — T6 `OG91 lignes jamais étirées`.
5. Le panneau change l'interligne pendant une saisie ouverte (D17, D18) : la zone, la validation et la hauteur suivent — T4 `OG91 restyle`, T5 `OG91 saisie ouverte`.

---

### Tâche T1 — Cœur Rust : trois clés d'aspect, justifié, `SetStyle`

**Objectif** : D2 à D6 côté cœur. `Look` porte `line_height`, `space_before`, `space_after` ; `justify` admis ; `SetStyle` les écrit sur le texte seul, neutre retiré.

**Fichiers** : `crates/roomboard-core/src/element.rs` (`Look`, `TEXT_ALIGNS`, `sanitized`, `look_fields`, `read_look`), `crates/roomboard-core/src/style.rs` (`StylePatch`, `validate`, `writes_for`), `crates/roomboard-core/tests/look.rs`. Tout constructeur exhaustif de `Look` ou `StylePatch` que le compilateur signale reçoit les champs neufs à `None`.

**Réutilise** :
- Réutilise : `Look` et sa famille, `crates/roomboard-core/src/element.rs:427-640` — `Look { line_height, space_before, space_after: Option<f64> }`, `sanitized`, `look_fields`, `read_look` ; `TEXT_ALIGNS = ["center", "right", "justify"]` (étendre).
- Réutilise : `StylePatch` / `cmd_set_style`, `crates/roomboard-core/src/style.rs:22-46`, `:116-206` — `line_height, space_before, space_after: Option<Option<f64>>`, texte seul (étendre).

**Interfaces (produit)** :
```rust
pub const LINE_HEIGHT_MIN: f64 = 0.5;
pub const LINE_HEIGHT_MAX: f64 = 4.0;
pub const LINE_HEIGHT_NEUTRAL: f64 = 1.25;
pub const SPACE_MAX: f64 = 10.0;
pub const TEXT_ALIGNS: [&str; 3] = ["center", "right", "justify"];
// Look (serde camelCase, skip_serializing_if = "Option::is_none") : lineHeight, spaceBefore, spaceAfter
pub line_height: Option<f64>, pub space_before: Option<f64>, pub space_after: Option<f64>,
// StylePatch :
pub line_height: Option<Option<f64>>, pub space_before: Option<Option<f64>>, pub space_after: Option<Option<f64>>,
```
Contrat délicat (bornes, écrit tel quel) :
- `sanitized` : `line_height` gardé si fini, dans `[0,5 ; 4]` et `≠ 1,25` ; `space_*` gardé si fini, `> 0` et `≤ 10`.
- `validate` : `Some(Some(x))` hors `[0,5 ; 4]` (interligne) ou hors `[0 ; 10]` (espaces), ou non fini → `BadStyle`, avant toute lecture.
- `writes_for`, `kind == "text"` seul : `lineHeight` → `x.filter(|v| *v != LINE_HEIGHT_NEUTRAL)` ; `spaceBefore`/`spaceAfter` → `x.filter(|v| *v != 0.0)` ; `None` retire la clé.
- `look_fields` : les trois nombres non neutres écrits en `In::Any(Any::from(x))`, après `elbowed`. `read_look` : `out_f64` des trois clés, puis `sanitized`.

**Tests rouges (tests/look.rs)** :
- `og91_set_style_spacing_and_justify_on_text_only` : rectangle + texte, patch `{1,5 ; 0,5 ; 1,0 ; justify}` → `c.ids == [t]`, vue `(Some(1.5), Some(0.5), Some(1.0), Some("justify"))`, `raw_field(t, "lineHeight") == "1.5"`, aucune des trois clés sur le rectangle.
- `og91_neutral_removes_key` : pose puis `Some(Some(1.25))`, `Some(None)`, `Some(Some(0.0))` → aucune clé, vue `None` ; redonner les neutres : `ids` vide, version inchangée.
- `og91_out_of_domain_refused_bounds_admitted` : `0.49`, `4.01`, `NaN`, espace `-0.1`, `10.01`, `INFINITY` → `BadStyle`, version inchangée ; `0.5`, `4.0`, `10.0` admis.
- `og91_creation_writes_only_non_neutral` : `SetText` avec `{1,2 ; après 0,5 ; justify}` → trois clés brutes ; avec `{1,25 ; avant 0 ; après 10,5}` → aucune clé, vue `None`.
- `og91_unreadable_kept_and_justify_read` (Review Focus 2) : `lineHeight` brut `9.0` et `spaceAfter` brut `"grand"` → vue `None`, bruts gardés (`"9"`, `"grand"`) ; `textAlign` brut `"justify"` lu `justify`.
- Réécrits (effet de bord « justify devient lisible ») : `look.rs:~1208` `text_align: s("justify")` → `s("start")` ; `look.rs:~1257` `"justify"` → `"start"` (attendu brut `"start"`).

**Preuve** : `nice -n 19 cargo test -p roomboard-core -j 2 --test look og91 2>&1 | tail -5` → `test result: ok. N passed`, N ≥ 5 ; puis `--test look` et `--test compat_socle` → `test result: ok` ; `nice -n 19 cargo clippy -p roomboard-core -j 2 -- -D warnings 2>&1 | tail -5` sans `error`.

**Contraintes** : GC1, GC2 (rien de plus dans le cœur que schéma, domaines, écriture), GC3, GC5, GC7, GC8.
**Interdits** : aucune mise en lignes dans le cœur ; ne pas toucher `LOOK_KEYS` (traits gommés), `commands.rs`, `copy.rs`.
**Terminé** : 5 tests `og91_` verts, `look` et `compat_socle` verts, clippy propre, commit `feat(core): line height, paragraph spacing and justify in text look`.

### Tâche T2 — Pont Wasm, cœurs TS à parité, vue TS, taille du module

**Objectif** : D5, D6, D10, D11. Le pont passe les valeurs ; le faux cœur rend les mêmes réponses ; la vue TS les lit ; taille mesurée.

**Fichiers** : `crates/roomboard-wasm/src/lib.rs` (`look_of` : trois `None` ; `set_style`, `set_text`), `apps/web/src/core/look.ts`, `look.test.ts`, `wasm-core.ts`, `fake-core.ts`, `wasm-core.contract.test.ts`, `apps/web/src/engine/tools/text.ts` (seulement `TextStyle.textAlign?: TextAlign`, sinon `tsc` refuse `item.textAlign`), `docs/essais/og91-texte-fidele.md` (neuf, section « Taille du module principal »).

**Réutilise** :
- Réutilise : `set_style`, `set_text`, `crates/roomboard-wasm/src/lib.rs:1589`, `:1641` ; `apps/web/src/core/wasm-core.ts:642`, `:658` — arguments de D10 (étendre).
- Réutilise : faux cœur, `apps/web/src/core/fake-core.ts:280-300`, `:376`, `creationLook` — mêmes domaines, mêmes écritures (étendre).
- Réutilise : `toLook`, `lookFrom`, `textAlignOf`, `apps/web/src/core/look.ts:84-145` — `lineHeight?`, `spaceBefore?`, `spaceAfter?`, `textAlign?: "center" | "right" | "justify"` ; seule définition TS des bornes (étendre).

**Interfaces** :
- Consomme : T1 (`LINE_HEIGHT_MIN`, `LINE_HEIGHT_MAX`, `SPACE_MAX`, `StylePatch` étendu).
- Produit (Rust) : `set_style(…, elbowed_set, elbowed, line_height_set: bool, line_height: Option<f64>, space_before_set: bool, space_before: Option<f64>, space_after_set: bool, space_after: Option<f64>)` ; `set_text(…, variability, line_height: Option<f64>, space_before: Option<f64>, space_after: Option<f64>)` : après `look_of`, `look.line_height = ranged(line_height, LINE_HEIGHT_MIN, LINE_HEIGHT_MAX)?`, espaces `ranged(v, 0.0, SPACE_MAX)?` (`ranged` : `None` → `Ok(None)` ; fini dans les bornes → `Ok(Some)` ; sinon `BadStyle`), avant `spans_arg`.
- Produit (TS, `core/look.ts`) : `type TextAlign = "left" | "center" | "right" | "justify"` ; `Look.lineHeight?/spaceBefore?/spaceAfter?: number` ; `LookPatch.lineHeight?/spaceBefore?/spaceAfter?: number | null`, `LookPatch.textAlign?: "center" | "right" | "justify" | null` ; `export const LINE_HEIGHT_MIN = 0.5, LINE_HEIGHT_MAX = 4, LINE_HEIGHT_NEUTRAL = 1.25, SPACE_MAX = 10` ; `TEXT_ALIGNS = ["center", "right", "justify"]` ; `lineHeightKept(v: unknown): number | undefined`, `spaceKept(v: unknown): number | undefined` (mêmes règles que `sanitized`), lus par `toLook`.
- `wasm-core.ts` : `SetText` → `...lookArgs(l), num(l?.lineHeight), num(l?.spaceBefore), num(l?.spaceAfter)` ; `SetStyle` → après `elbowed` : `"lineHeight" in p, num(p.lineHeight), "spaceBefore" in p, num(p.spaceBefore), "spaceAfter" in p, num(p.spaceAfter)`. Ne jamais ajouter les trois à `lookArgs` (il sert `add_shape` et `commit_stroke`).
- `fake-core.ts` : `creationLook(l, text = false)` : `text` (SetText seul) contrôle les trois par `rangeArg` (« style invalide ») ; sinon elles sont retirées (parité : `add_shape`, `commit_stroke` ne les reçoivent pas) ; `validStyle` : mêmes bornes ; `restyled`, `kind === "text"` seul : `put(k, v ?? undefined)` avec neutre (1,25 ; 0) → `undefined`.

**Patron à ne pas reprendre** : valider dans le seul cœur Rust (le cœur assainit en silence, `SetText { lineHeight: 9 }` passerait d'un côté et pas de l'autre) ou étendre `lookArgs`. Référence : `crates/roomboard-wasm/src/lib.rs:1532` (`elbowed` posé après `look_of`), `:118-127` (opacité hors bornes → `BadStyle`), `apps/web/src/core/fake-core.ts:266-272` (`creationLook`).

**Tests rouges** :
- `look.test.ts` : « OG91 toLook » : `{justify, 1.5, 0.5, 10}` gardés ; `{1.25, 0, 0}` → `undefined` ; `{0.49, 10.01, -1}` → `undefined` ; `lineHeight: "2"`, `NaN` → `undefined` ; bornes `0.5`, `4` gardées. « OG91 bornes » : `[0.5, 4, 1.25, 10]`. Réécrits : `:51` `textAlign: "justify"` → `"start"` ; `:72` `TEXT_ALIGNS` → `["center", "right", "justify"]`.
- `wasm-core.contract.test.ts`, bloc neuf `describe.each(factories)("contrat OG91 : $name", …)` après « contrat OG11 lot 2 » :
  - « OG91 SetStyle sur le texte seul, une étape » : `restyle([r, t], {1.5, 0.5, 1, justify}).ids == [t]`, `version == v + 1`, vue exacte, rectangle sans look.
  - « OG91 neutre retire la clé » : `1.25`, `0`, `null` → look `undefined`.
  - « OG91 hors domaine : style invalide, rien d'écrit » : `lineHeight 0.49, 4.01, NaN, "2"`, `spaceBefore -0.1`, `spaceAfter 10.01` → `"style invalide"`, version inchangée.
  - « OG91 bornes admises » : `0.5`, `4`, `10`.
  - « OG91 SetText » : boîte neuve `look {1.2, après 0.5, justify}` écrit ; `look { lineHeight: 9 }` → `"style invalide"`, rien d'écrit ; `AddShape` avec `look { lineHeight: 2 }` → look de la forme `undefined`.
  - « OG91 enregistrer, recharger » (Review Focus 1) : valeurs gardées par `f.load(d.save(now, "0.1.0"))` ; texte sans valeur → look `undefined`.
  - Réécrit : `:4773` `odd<"center">("justify")` → `odd<"center">("start")`.

**Construction et taille (D11)** :
```bash
cd /home/adminjd/projets/roomboard-wt/og91-texte-fidele && export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH
wc -c < apps/web/src/wasm/roomboard_wasm_bg.wasm   # avant (référence main : 1 468 404)
bash -c 'source scripts/regle-charge.sh && regle_de_charge && nice -n 19 cargo build -p roomboard-wasm --target wasm32-unknown-unknown --release -j 2; regle_charge_rendre'
rm -rf apps/web/src/wasm && wasm-bindgen --target web --remove-name-section --out-dir apps/web/src/wasm target/wasm32-unknown-unknown/release/roomboard_wasm.wasm
pnpm exec wasm-opt -Oz apps/web/src/wasm/roomboard_wasm_bg.wasm -o apps/web/src/wasm/roomboard_wasm_bg.wasm
wc -c < apps/web/src/wasm/roomboard_wasm_bg.wasm   # après : marge = 1 572 864 − taille, ≥ 40 960 sinon arrêt
```
Les deux tailles et la marge vont dans `docs/essais/og91-texte-fidele.md` (section « Taille du module principal », date, sha).

**Preuve** : `ROOMBOARD_WASM_REQUIRED=1 nice -n 19 pnpm --filter @roomboard/web exec vitest run src/core/wasm-core.contract.test.ts -t OG91 2>&1 | tail -15` → ≥ 12 passed, noms « fausse liaison » et « vrai module wasm » ; `vitest run src/core/look.test.ts src/core/wasm-core.contract.test.ts` entiers verts ; `tsc --noEmit` muet ; `nice -n 19 cargo clippy -p roomboard-wasm -j 2 -- -D warnings` propre.

**Contraintes** : GC1, GC2, GC3, GC5, GC7, GC8.
**Interdits** : ne pas toucher `commit_stroke`, `add_shape`, `look_of` au-delà des trois `None` ; aucun plafond de taille modifié.
**Terminé** : contrat OG91 vert sur les deux cœurs, taille relevée sous le seuil, commit `feat(wasm): pass line height and paragraph spacing through both cores`.

### Tâche T3 — Mise en page à interligne et espacement, dessin, pot sur un mot

**Objectif** : D3, D8, D12, D13, D15 (hors justifié). Sans `spacing`, sortie identique à aujourd'hui.

**Fichiers** : `apps/web/src/engine/text-layout.ts`, `text-layout.test.ts`, `render/canvas2d.ts` (`linesOf`), `render/canvas2d.test.ts`, `fill-target.ts` (`textCommand`), `fill-target.test.ts`.

**Réutilise** :
- Réutilise : `layoutRich`, `apps/web/src/engine/text-layout.ts:251` — `interface TextSpacing { lineHeight: number; spaceBefore: number; spaceAfter: number }`, `NEUTRAL_SPACING`, `spacingOf(look?: Look): TextSpacing`, `layoutRich(spans, base, boxWidth, measure, spacing = NEUTRAL_SPACING, align: TextAlign = "left")`, bornes importées de `core/look.ts` (étendre).
- Réutilise : `richBoxHeight`, `text-layout.ts:332` — même signature, bas de la dernière ligne (étendre).
- Réutilise : `paintText` et `Canvas2DRenderer.linesOf`, `canvas2d.ts:419`, `:1020` — `linesOf` passe `spacingOf(el.look)` et `textAlignOf(el.look)` (réutiliser `paintText` tel quel, étendre `linesOf`).

**Interfaces (produit)** :
- `export const TEXT_LINE_HEIGHT = LINE_HEIGHT_NEUTRAL` (importé de `core/look.ts`) ; `export const NEUTRAL_SPACING: TextSpacing` (gelé, `{1.25, 0, 0}`) ; `spacingOf(look)` rend `NEUTRAL_SPACING` lui-même (même objet) quand les trois sont neutres.
- `layoutRich` : hauteur de ligne = plus grande taille × `spacing.lineHeight` ; avant chaque paragraphe sauf le premier, `top += (spacing.spaceAfter + spacing.spaceBefore) × base.size` (D8 : rien aux bords). `align` reçu, non utilisé ici (T6).
- `richBoxHeight(lines) = last.top + last.height` (0 sans ligne).
- `offsetAt(spans, base, boxWidth, measure, lx, ly, align = "left", spacing = NEUTRAL_SPACING)`.
- `linesOf(ctx, id, t: TextData, look: Look | undefined)` : clé `${size}|${boxWidth}|${lh},${before},${after}|${align}|${JSON spans}` (garder la place pour `fontEpoch` d'OH1 si elle arrive : conflit de ligne connu, garder les deux ajouts) ; appel `this.linesOf(ctx, el.id, el.text, el.look)`.
- `textCommand` : `offsetAt(…, textAlignOf(el.look), spacingOf(el.look))` (corrige aussi le pot d'un texte centré).

**Tests rouges** (mesure `narrow = s.length * 10`) :
- `text-layout.test.ts` « OG91 sans espacement : sortie identique, champ par champ » (`toEqual` entre l'appel sans et avec `NEUTRAL_SPACING, "left"` ; `richBoxHeight` = somme des hauteurs).
- « OG91 interligne 2 » : `"aaa bbb"`, taille 20, largeur 30 → `[[0,40],[40,40]]`, hauteur 80.
- « OG91 espace entre paragraphes » : `"a\nb\nc"`, taille 20, `{1.25, avant 0,5, après 1}` → tops `[0, 55, 110]`, hauteur 135.
- « OG91 une ligne repliée n'est pas un paragraphe » : tops `[0, 25]` malgré des espaces 1.
- « OG91 spacingOf » : `undefined` et `{textAlign: "center"}` → `toBe(NEUTRAL_SPACING)` ; `{2, après 0,5}` → `{2, 0, 0.5}`.
- « OG91 offsetAt suit l'interligne » : `(5, 55)` sur `"aaa bbb"`, largeur 30, `{2,0,0}` → 4 ; sans espacement → `null`.
- `canvas2d.test.ts` « OG91 interligne de l'aspect : lignes écartées, cache par clé » : vue `t` de `VIEWS` sans look → `["fillText un deux 0,0", "fillText trois 0,25"]` ; même renderer, look `{2, après 0,5}` sans `invalidate` → `"fillText trois 0,50"`.
- `fill-target.test.ts` « OG91 (D15) texte centré : le pot vise le mot dessiné ; interligne 2 : mot de la 2e ligne » : `"aa bb"` 20 / 200 centré, point (80, 10) → `FormatText start 0 len 2` ; `"aaa bbb"` largeur 30 interligne 2 posé en y 300, point (5, 355) → `start 4 len 3`.

**Preuve** : `nice -n 19 pnpm --filter @roomboard/web exec vitest run src/engine/text-layout.test.ts src/engine/render/canvas2d.test.ts src/engine/fill-target.test.ts -t OG91 2>&1 | tail -8` → ≥ 8 passed ; sans `-t` : tout vert ; `vitest run src/engine/zone-s6-banc.test.ts src/engine/table-geom.test.ts` vert.

**Contraintes** : GC1, GC2 (tout en TS), GC3, GC5, GC7, GC8.
**Interdits** : ne pas toucher `paintText`, les cases (`table-geom.ts`, `fill-target.ts:73-78`), le texte de forme ; aucun paramètre neuf à `paintText`.
**Terminé** : tests OG91 verts, fichiers entiers verts, commit `feat(web): lay out text with line height and paragraph spacing`.

### Tâche T4 — Style courant, outil Texte et zone de saisie

**Objectif** : D17, D18, D19. Le style courant porte interligne et espace après ; une boîte neuve les reçoit ; la zone de saisie montre interligne et alignement, au bon décalage.

**Fichiers** : `apps/web/src/engine/item-style.ts`, `item-style.test.ts`, `engine/tools/text.ts`, `engine/tools/text.test.ts`, `apps/web/src/app/text-editor.ts`, `app/text-editor.test.ts`, `engine/engine.ts` (`textToolStyle` seul).

**Réutilise** :
- Réutilise : `ItemStyle`, `parseItemStyle`, `mergeItemStyle`, `apps/web/src/engine/item-style.ts:7-75` — `lineHeight: number`, `spaceAfter: number` (étendre).
- Réutilise : `createTextEditor`, `apps/web/src/app/text-editor.ts:313` ; `TextEditorHost`, `engine/tools/text.ts:55` — `TextEditSession.spacing?: TextSpacing` (et `align` existant, étendu au texte libre) ; `TextEditorHost.restyle?(spacing, align)` (étendre).

**Interfaces** :
- Consomme : T3 (`TextSpacing`, `NEUTRAL_SPACING`, `spacingOf`, `layoutRich` à 6 arguments), T2 (`TextAlign`, bornes).
- `ItemStyle.lineHeight` (défaut 1,25, valide si fini dans `[0,5 ; 4]`), `ItemStyle.spaceAfter` (défaut 0, fini dans `[0 ; 10]`) ; champ absent d'un style gardé : son défaut.
- `TextStyle.lineHeight?: number`, `TextStyle.spaceAfter?: number` ; `textToolStyle` ne les pose que s'ils ne sont pas neutres.
- `TextEditSession.spacing?: TextSpacing` ; `align` posé seulement s'il n'est pas `left` (la zone garde sinon la règle de la feuille).
- `TextEditorHost.restyle?(spacing: TextSpacing, align: TextAlign): void` ; `TextTool.restyle?(): void` (séance ouverte hors forme : relit l'aspect, met la séance à jour, appelle `host.restyle`).
- Dans `createTextTool` : `currentLook()` ajoute `lineHeight`/`spaceAfter` non neutres du style ; `layoutOf(s)` = aspect courant du texte rouvert (`ctx.doc.element(s.id).look`), sinon `currentLook()` ; `commit` calcule `boxHeight` avec `layoutOf(s)` (lu avant `session = null`) ; `reopen` et `open` posent `spacing`/`align`.
- `text-editor.ts` : `export function editorMatrix(session: TextEditSession): Matrix` : `dy = −(lh − 1,25) × size ÷ 2`, matrice `[a, b, c, d, e + c·dy, f + d·dy]`, la matrice de la séance telle quelle quand `dy === 0` ; `line-height = lh`, `min-height = size × lh px`, `text-align = align ?? ""` ; `follow` et `restyle` réappliquent (caméra gardée de `open`/`follow`).

**Tests rouges** :
- `item-style.test.ts` « OG91 défauts 1,25 et 0 ; style ancien » (`parseItemStyle('{"color":"#ff0000"}')` → `lineHeight 1.25, spaceAfter 0`) ; « OG91 bornes » (`merge {2.5, 1.5}` gardés, `{9, -1}` ignorés ; `parse {lineHeight: 0.4}` et `{spaceAfter: 10.5}` → `null`).
- `text.test.ts` (FakeHost gagne `restyled: Array<[TextSpacing, TextAlign]>`) : « OG91 boîte neuve » : style `{taille 20, 2, après 0,5}`, `"a\nb"` → séance `spacing {2,0,0.5}`, `SetText boxHeight 90`, `look {lineHeight 2, spaceAfter 0.5}` ; « OG91 texte rouvert : son aspect donne la hauteur » : texte posé `look {1.75}` taille 20, rouvert, `"x\ny"` → `boxHeight 70`, pas de `look` ; « OG91 restyle » (Review Focus 5) : sans séance rien ; séance neuve, style passé à 2,5 → `restyled == [[{2.5,0,0}, "right"]]`, séance `align "right"`.
- `text-editor.test.ts` « OG91 interligne 2 » : séance taille 48, matrice `[1,0,0,1,100,50]` → `lineHeight "2"`, `minHeight "96px"`, `textAlign "justify"`, `transform "matrix(1, 0, 0, 1, 100, 32)"` ; « OG91 neutre : rien ne bouge » (`"1.25"`, `"60px"`, `""`, `matrix(…, 100, 50)`) ; « OG91 restyle pendant la saisie » (caméra zoom 2, tx 10, ty 20 ; `{2.5}`, `right` → `"matrix(2, 0, 0, 2, 210, 60)"`, texte gardé ; fermée : sans effet) ; « OG91 editorMatrix tournée » (`[0,1,-1,0,100,50]`, lh 2 → `[0,1,-1,0,118,50]`).

**Preuve** : `nice -n 19 pnpm --filter @roomboard/web exec vitest run src/engine/item-style.test.ts src/engine/tools/text.test.ts src/app/text-editor.test.ts -t OG91 2>&1 | tail -8` → ≥ 9 passed ; sans `-t` + `src/engine/engine.test.ts src/engine/tools/table.test.ts` : verts ; `tsc --noEmit` muet.

**Contraintes** : GC1, GC3, GC4 (zone utilisable au doigt comme avant, focus gardé), GC5, GC7, GC8.
**Interdits** : l'espace entre paragraphes n'est pas montré dans la zone (H1-2) ; `rich-dom.ts`, texte de forme, outil Tableau inchangés.
**Terminé** : tests OG91 verts, suites des fichiers vertes, commit `feat(web): text tool and editor follow line height and alignment`.

### Tâche T5 — Panneau : deux sections, hauteur recalculée en une étape

**Objectif** : D16, D20, D21, D22, DA4. « Espace entre les lignes » et « Espace entre les paragraphes » ; un geste = `SetStyle` + `FormatText` de hauteur, une étape.

**Fichiers** : `apps/web/src/ui/tool-options.ts`, `tool-options.test.ts`, `ui/OptionsPanel.tsx`, `ui/OptionsPanel.test.tsx`, `engine/engine.ts` (`patchOf`, `setItem`), `engine/engine.test.ts`, `engine/tools/text.ts` (`refit`).

**Réutilise** :
- Réutilise : `FormatText` hauteur seule, `crates/roomboard-core/src/commands.rs:2258` ; `runAll`, `apps/web/src/engine/engine.ts:902` — `TextTool.refit(ids: readonly string[], patch: LookPatch): Command[]` (réutiliser `FormatText` et `runAll`, étendre `TextTool`).
- Réutilise : `RadioChoices`, `apps/web/src/ui/RadioChoices.tsx` — `look="segment"`, `keepFocus`, `tip` (réutiliser).
- Réutilise : sections du panneau, `OptionKey`, `OPTION_ORDER`, `BY_TOOL.text`, `apps/web/src/ui/tool-options.ts:10-56` ; `OptionsPanel.tsx` `readers`, `fallbacks`, `SUMMARY`, `bodies` — clés `lineSpacing`, `paragraphSpacing` (étendre).

**Interfaces** :
- Consomme : T4 (`ItemStyle.lineHeight/spaceAfter`, `TextTool.restyle`), T3 (`layoutRich`, `richBoxHeight`, `spacingOf`).
- `OptionKey` += `"lineSpacing" | "paragraphSpacing"`, placées juste après `textAlign` dans `OPTION_ORDER` et `BY_TOOL.text` ; non grisées en saisie.
- `TextTool.refit?(ids, patch): Command[]` : par texte de `ids`, aspect = `patchedLook(look, patch)` (clés `lineHeight`, `spaceBefore`, `spaceAfter`, `textAlign` du patch ; `null` retire ; puis `toLook`), hauteur `richBoxHeight(layoutRich(spans, {size}, boxWidth, measure, spacingOf(a), textAlignOf(a)))` ; un `{ type: "FormatText", id, start: 0, len: 0, attrs: {}, boxHeight }` seulement si elle change.
- `patchOf` (contrat délicat, écrit tel quel) :
```ts
...(p.lineHeight !== undefined ? { lineHeight: p.lineHeight === LINE_HEIGHT_NEUTRAL ? null : p.lineHeight } : {}),
// D21 : le style courant ne porte que l'espace après ; l'espace avant (texte importé) part dans la même commande.
...(p.spaceAfter !== undefined ? { spaceAfter: p.spaceAfter === 0 ? null : p.spaceAfter, spaceBefore: null } : {}),
```
- `setItem` : après le `SetStyle`, si le patch touche `lineHeight`, `spaceAfter` ou `textAlign` : `cmds.push(...(textTool.refit?.(ids, patch) ?? []))` (le chemin existant `cmds.length > 1 → runAll` fait une étape) ; puis, si ces clés sont dans `kept` et l'outil est `text` : `textTool.restyle?.()` sur les deux chemins (avec et sans commande).
- Panneau : `LINE_SPACINGS` = `"1"` Serré, `"1.25"` Normal, `"1.75"` Aéré, `"2.5"` Double ; `PARAGRAPH_SPACINGS` = `"0"` Aucun, `"0.5"` Petit, `"1"` Moyen, `"1.5"` Grand ; lecteurs `String(look?.lineHeight ?? LINE_HEIGHT_NEUTRAL)` et `String((look?.spaceBefore ?? 0) + (look?.spaceAfter ?? 0))` (texte seul) ; replis `String(s.lineHeight)`, `String(s.spaceAfter)` ; `choose` → `write({ lineHeight: Number(v) })` / `write({ spaceAfter: Number(v) })` ; libellés « Espace entre les lignes », « Espace entre les paragraphes » ; `SUMMARY` étendu. Valeur hors liste (1,2 importé) : aucune pastille enfoncée.

**Patron à ne pas reprendre** : `run(SetStyle)` puis une hauteur posée à part (deux étapes, Ctrl+Z en deux fois, cadre faux entre les deux), ou une hauteur calculée dans le cœur. Référence : `apps/web/src/engine/engine.ts:902-919` (`runAll`), `:1338-1346` (envoi des commandes de `setItem`), `crates/roomboard-core/src/commands.rs:4439` (`format_text_box_height_alone_is_one_step`), `:1331` (`accepted`).

**Tests rouges** :
- `tool-options.test.ts` « OG91 sections » : `lineSpacing` = `textAlign + 1`, `paragraphSpacing` = `lineSpacing + 1` dans `OPTION_ORDER` ; présentes pour l'outil Texte, avant `opacity`, absentes du rectangle ; `disabledIn(…, true) === false`.
- `OptionsPanel.test.tsx` « OG91 quatre pastilles par section » (textes `Serré, Normal, Aéré, Double` et `Aucun, Petit, Moyen, Grand`, libellés présents) ; « OG91 texte importé (1,2 ; 0,5 + 0,5) » : aucune pastille `aria-checked` en interligne, `"1"` en paragraphes ; clic `1.75` → `calls ∋ {lineHeight: 1.75}`, clic `"1"` → `{spaceAfter: 1}` ; « OG91 clavier » : `"1.25"` a `tabIndex 0`, `"1"` `-1` ; `ArrowRight` → `{lineHeight: 1.75}`.
- `engine.test.ts`, describe neuf « moteur — OG91 » (montage copié d'`og90`, hôte avec `restyle` journalisé, taille 20, `"a\nb"`, hauteur 50) : « OG91 Aéré : interligne et hauteur en une étape » (`setItemStyle({lineHeight: 1.75})` → look `{1.75}`, `boxHeight 70` ; un `undo` → look `undefined` et `boxHeight 50`) ; « OG91 Moyen retire l'espace avant » (texte à `spaceBefore 0.5` posé directement ; `{spaceAfter: 1}` → look exactement `{spaceAfter: 1}`, `boxHeight 70` ; `{spaceAfter: 0}` → look `undefined`, `boxHeight 50`) ; « OG91 saisie ouverte » (Review Focus 5 : outil Texte, `sink.begin(1, "text", …)` ; `{lineHeight: 2.5}` → `restyled == [[{2.5,0,0}, "left"]]`, version inchangée).

**Preuve** : `nice -n 19 pnpm --filter @roomboard/web exec vitest run src/ui/tool-options.test.ts src/ui/OptionsPanel.test.tsx src/engine/engine.test.ts -t OG91 2>&1 | tail -8` → ≥ 7 passed ; sans `-t` + `src/vocabulaire.test.ts src/ui/RadioChoices.test.tsx` : verts ; `tsc --noEmit` muet.

**Contraintes** : GC1, GC3, GC4 (pastilles de 48 px, appui long pour l'infobulle, flèches au clavier, `keepFocus`, aucun raccourci neuf), GC5, GC7, GC8.
**Interdits** : ni − / + ni saisie libre ; `rb.css` inchangé ; la taille de police (`formatAll`) ne recalcule pas la hauteur (H2-10).
**Terminé** : tests OG91 verts, commit `feat(ui): line and paragraph spacing in the options panel, one undo step`.

### Tâche T6 — Justifié : mise en lignes, souligné, export, case logée, 4e segment

**Objectif** : D6, D7, D12 à D14, D20 (Justifié). Même règle que CSS : la dernière ligne d'un paragraphe et une ligne d'un seul mot ne s'étirent pas.

**Fichiers** : `apps/web/src/engine/text-layout.ts` (`layoutRich` justifié, `lineShift`, `offsetAt`), `text-layout.test.ts`, `render/canvas2d.test.ts`, `render/record-ctx.test.ts`, `engine/table-geom.ts` (`contentBounds`), `table-geom.test.ts`, `engine/item-style.ts` (`textAlign` admet `justify`), `item-style.test.ts`, `ui/OptionsPanel.tsx` (`ALIGNS`), `OptionsPanel.test.tsx`, `ui/icons.ts`, `icons.test.ts`.

**Réutilise** :
- Réutilise : `lineShift`, `apps/web/src/engine/text-layout.ts:284` — `"justify"` → 0 (étendre).
- Réutilise : `RecordingContext2D`, `apps/web/src/engine/render/record-ctx.ts:137` — aucune interface (réutiliser).
- Réutilise : `ICONS`, `apps/web/src/ui/icons.ts:158-160` — `"align-justify"` (Lucide, `M3 5h18`, `M3 12h18`, `M3 19h18`) (étendre).

**Interfaces** :
- Consomme : T3 (`layoutRich` à 6 arguments, `linesOf` qui passe déjà l'alignement), T5 (panneau).
- `layoutRich(…, align)` : si `align === "justify"` et la ligne n'est pas la dernière de son paragraphe, la ligne est recoupée en mots et blancs (`split(/(\s+)/)`, concaténation = texte de la ligne) ; étirement = `boxWidth − somme des largeurs naturelles` des morceaux, réparti à parts égales sur les blancs qui suivent le premier mot ; un blanc étiré a pour `width` sa largeur naturelle + sa part ; aucun blanc ou étirement ≤ 0 : ligne inchangée.
- `lineShift(…, "justify") === 0` (explicite).
- `offsetAt` : le dernier graphème d'un segment couvre jusqu'à `seg.x + seg.width` (le blanc étiré se touche).
- `contentBounds` : `layoutRich(t.spans, {size}, bw, measure, spacingOf(v.look), align)`.
- `ALIGNS` += `{ value: "justify", label: "Justifié", icon: "align-justify", tip: "Aligné à gauche et à droite" }` ; `ok.textAlign` admet `"justify"`.

**Tests rouges** :
- `text-layout.test.ts` « OG91 justifié : bord droit sauf la dernière ligne, mêmes coupures » : `"aa bb cc dd ee"`, taille 20, largeur 85 → lignes `["aa bb cc", "dd ee"]` comme à gauche, fins `[85, 50]`, segments `[["aa",0],[" ",20],["bb",32.5],[" ",52.5],["cc",65]]`.
- « OG91 lignes jamais étirées » (Review Focus 4) : `"aa bb\ncc dd ee ff\nabcdefghijkl"` → fins `[50, 85, 20, 80, 40]`.
- « OG91 lineShift et offsetAt du justifié » : `lineShift === 0` ; `offsetAt(x 63)` → 5, `x 31` → 2 (à gauche : 6 et 3).
- `canvas2d.test.ts` « OG91 (D13) souligné continu » : `paintText` d'une ligne justifiée soulignée → rectangles de la 1re ligne `[[0,20],[20,12.5],[32.5,20],[52.5,12.5],[65,20]]`.
- `record-ctx.test.ts` « OG91 (D14) export d'un texte justifié à interligne 2 » : `paintContent` à l'échelle 1, `fillText` espionné → `[["aa",0,0],[" ",20,0],["bb",32.5,0],[" ",52.5,0],["cc",65,0],["dd ee",0,40]]`.
- `table-geom.test.ts` « OG91 texte logé justifié : bord droit = bw » : `x1 ≈ 85` ; même texte à gauche : `80`.
- `item-style.test.ts` « OG91 justify admis » ; `OptionsPanel.test.tsx` « OG91 Justifié en 4e segment » (`data-choice` `["left","center","right","justify"]`, clic → `{textAlign: "justify"}`) ; `icons.test.ts` « OG91 align-justify » (trois chemins exacts).

**Preuve** : `nice -n 19 pnpm --filter @roomboard/web exec vitest run src/engine/text-layout.test.ts src/engine/render/canvas2d.test.ts src/engine/render/record-ctx.test.ts src/engine/table-geom.test.ts src/engine/item-style.test.ts src/ui/OptionsPanel.test.tsx src/ui/icons.test.ts -t OG91 2>&1 | tail -8` → ≥ 9 passed ; sans `-t` + `src/vocabulaire.test.ts src/app/pdf-overlay-vector.test.ts` : verts.

**Contraintes** : GC1, GC2, GC3, GC4 (icône Lucide au calage `ICON_VIEWBOX`, infobulle par appui long et focus), GC5, GC7, GC8.
**Interdits** : aucun paramètre neuf à `paintText` ni à l'export ; cases et texte de forme sans justifié (hors périmètre).
**Terminé** : tests OG91 verts, commit `feat(web): justified text on screen, in the editor panel and in PDF export`.

### Tâche T7 — Flux BoardList Rust et TS à parité (`12, 3` et `14`)

**Objectif** : D23, D24, D25, DA5. Le flux porte le justifié et l'espacement en millièmes entiers ; un texte du flux pose ces valeurs.

**Fichiers** : `crates/roomboard-formats/src/board.rs` (`Align::Justify`, `Spacing`, `OP_SPACING`, codeur, lecteur, fixtures W3), `board/read.rs` (constructeurs : `spacing: Spacing::default()` ; `match align` : `Align::Start | Align::Justify => x`), `board/write.rs` (`Align::Start | Align::Justify => ""`, destructuration), `flipchart/read.rs` (constructeur, absent de la carte d'impact), `tests/board_roundtrip.rs` (constructeurs), `apps/web/src/platform/board-list.ts`, `board-list.test.ts`, `apps/web/src/app/board-io.ts:393`, `board-io.test.ts`, `docs/plans/usage-c13-lot1-svg-iwb-ubz-PLAN.md` (table des codes : `12` a = 3 justifié ; ligne `14`).

**Réutilise** :
- Réutilise : flux BoardList, `apps/web/src/platform/board-list.ts:17`, `:198`, `:409` ; `crates/roomboard-formats/src/board.rs:739`, `:472` — `BoardObject` texte `align?: "center" | "right" | "justify"`, `lineHeight?`, `spaceBefore?`, `spaceAfter?` ; Rust `Align::Justify`, `Item::Text { spacing: Spacing }`, `pub struct Spacing { pub line_height: Option<f32>, pub before: f32, pub after: f32 }` (`Default`) ; millièmes entiers (étendre).
- Réutilise : `buildBoardDocument`, `apps/web/src/app/board-io.ts:393` — `SetText.look` (étendre, une ligne).

**Interfaces et contrat délicat (millièmes)** :
- Rust : `pub const OP_SPACING: f32 = 14.0;` suffixe après celui d'alignement : `14, interligne, avant, après`, chacun `(v × 1000).round()`, interligne absent écrit `1250` ; écrit seulement si `spacing != Spacing::default()`.
- Lecture (Rust et TS, à l'identique) : alignement `int(3)` (0 refusé, 3 = justifié) ; après `take(14)`, trois `int(MAX_INDEX)` (non entier, négatif, flux coupé : « liste de tableau invalide ») ; interligne gardé si `500 ≤ v ≤ 4000` et `v ≠ 1250` → `v / 1000` ; espace gardé si `1 ≤ v ≤ 10000` → `v / 1000` ; sinon champ omis (neutre), jamais une erreur.
- TS : `BOARD_OP.spacing = 14` ; `export const SPACING_MILLI = { lineMin: 500, lineMax: 4000, lineNeutral: 1250, spaceMax: 10000 } as const` recopié de `core/look.ts` (la feuille n'importe que des types : test « feuille » `board-list.test.ts:82`) ; codeur : `ops.push(14, lineHeight === undefined ? 1250 : Math.round(lineHeight * 1000), Math.round((spaceBefore ?? 0) * 1000), Math.round((spaceAfter ?? 0) * 1000))` si l'un des trois est défini.
- `board-io.ts:393` : `look` = `textAlign`, `lineHeight`, `spaceBefore`, `spaceAfter` de l'objet, posés s'ils sont définis ; aucun `look` sinon.

**Patron à ne pas reprendre** : écrire les `f32` bruts (1,2 relu 1,2000000476837158, S5 casse) ou refuser une valeur hors domaine (le texte est perdu, compté illisible). Référence : `crates/roomboard-formats/src/board.rs:739-747` (suffixe d'alignement), `apps/web/src/platform/board-list.ts:198-205`, `apps/web/src/app/board-io.ts:101`.

**Tests rouges** :
- Flux témoin W3 (dans `board.rs` fixtures et recopié dans `board-list.test.ts`), textes `["Titre", "Droite"]` :
```
1,
5, 1,0,0,1,0,0, 0,100,200,40,24, 0,0,0, 1, 0,0,0,-1,-1,-1,-1, 12,3, 14,1200,0,500,
5, 1,0,0,1,0,0, 0,200,200,40,24, 0,0,0, 1, 1,0,0,-1,-1,-1,-1, 12,1, 14,1250,1000,0
```
  pages : texte « Titre » justifié `lineHeight 1.2, spaceAfter 0.5` ; texte « Droite » centré `spaceBefore 1`.
- Acceptés : W3 ; `[1, …TEXT, 12, 3]` ; `[1, …TEXT, 14, 1250, 0, 0]` ; `[1, …TEXT0, 14, 9000, 20000, 0]` ; `[1, …TEXT, 12, 2, 14, 500, 10000, 1]`. Refusés : `[1, …TEXT, 12, 4]` ; `[1, …TEXT, 14, 1.5, 0, 0]` ; `[1, …TEXT, 14, 1250, 0]` ; `[1, …TEXT, 14, -1, 0, 0]` ; `[1, 14, 1250, 0, 0]` ; `[1, …TEXT, 14, 1250, 0, 0, 12, 1]` ; `[1, …TEXT, 14, 1250, 0, 0, 14, 1250, 0, 0]` ; `[1, …RECT, 14, 1250, 0, 0]`. Retirer `[1, …TEXT, 12, 3]` des refusés W2 (Rust et TS).
- Rust : `og91_golden_w3_parses_and_encodes_back`, `og91_w3_grammar_like_the_page`, `og91_spacing_out_of_domain_omitted_text_kept` (`[1, TEXT, 14, 9000, 20000, 0]` → un texte, `spacing == Spacing::default()`).
- TS `board-list.test.ts` : « OG91 témoin W3 à parité » (décodage `toEqual`, codage mêmes nombres et textes) ; « OG91 grammaire » ; « OG91 hors domaine omis » (Review Focus 3 : texte gardé, aucune clé `lineHeight`/`spaceBefore`) ; « OG91 neutre jamais écrit » (texte sans les trois champs → `[1, …TEXT]` exactement) ; « OG91 bornes recopiées » (`SPACING_MILLI` = bornes de `core/look.ts` × 1000).
- `board-io.test.ts` « OG91 (D25) texte du flux » : `{justify, 1.2, 0.5, 1}` → vue `look` exacte ; texte sans champ → pas de look.

**Preuve** : `nice -n 19 cargo test -p roomboard-formats -j 2 og91 2>&1 | tail -5` → ≥ 3 passed ; `cargo test -p roomboard-formats -j 2 board 2>&1 | tail -5` et `--test board_roundtrip` : ok ; clippy `-p roomboard-formats` propre ; `nice -n 19 pnpm --filter @roomboard/web exec vitest run src/platform/board-list.test.ts src/app/board-io.test.ts -t OG91 2>&1 | tail -8` → ≥ 5 passed ; sans `-t` : verts.

**Contraintes** : GC1, GC3, GC5, GC6 (lecteurs et écrivain `.iwb`, `.notebook`, `.flipchart` : un bras et un champ par défaut, rien d'autre ; `justify` de ces formats reste lu à gauche), GC7, GC8.
**Interdits** : aucune écriture `.iwb` de l'interligne ni du justifié ; `qt_html.rs`, `board-io.ts:507` inchangés ; le curseur `board.rs:358` ne gagne que `take(14)`.
**Terminé** : parité W3 verte des deux côtés, commit `feat(formats): justify and spacing suffixes in the BoardList stream`.

### Tâche T8 — Import PDF : interligne mesuré, bloc justifié marqué, fabrique de paragraphes

**Objectif** : D26, D27, D28 (côté Worker). Un bloc de 2 lignes ou plus porte son interligne réel ; un paragraphe justifié de 3 lignes ou plus garde la largeur exacte de ses lignes et `align: "justify"`.

**Fichiers** : `apps/web/src/platform/pdf-board.ts` (`textOf`), `pdf-board.test.ts`, `scripts/essais/fabriques/pdf.mjs` (`PARAGRAPHES`, `pdfParagraphes`), `scripts/essais/fabriques/pdf.d.mts`.

**Réutilise** :
- Réutilise : `extractPdfPage`, `apps/web/src/platform/pdf-objects.ts:734-741` — `PdfTextBlock.align` (réutiliser la détection, aucune ligne changée).

**Interfaces** :
- Consomme : T7 (`BoardObject.align` justifié, `lineHeight`), T2 (`LINE_HEIGHT_MIN`, `LINE_HEIGHT_MAX` importés de `core/look.ts`).
- `export function measuredLineHeight(baselines: readonly number[], s: number, size: number): number | undefined` : moins de 2 lignes → `undefined` ; sinon médiane des écarts de lignes de base × `s` ÷ `size`, arrondie au millième, bornée à `[0,5 ; 4]`.
- `textOf` : interligne défini → `boxHeight = Σ (plus grande taille de la ligne × interligne)`, champ `lineHeight` posé s'il diffère de 1,25 ; une ligne → hauteur d'OG99 inchangée ; `justify` si `align === "justify"` et 3 lignes ou plus : `boxWidth = r2(W)` (largeur exacte), `align: "justify"`, lignes coupées par `\n` comme aujourd'hui ; sinon règle d'OG99. Aucun `spaceBefore`/`spaceAfter` (D27).
- Fabrique : `PARAGRAPHES = { x: 72, top: 100, size: 12, leading: 14.4, width: 300, lines: [4 lignes] }` ; `pdfParagraphes(lib)` : Helvetica 12, une ligne par `showText`, `setWordSpacing(tw)` avec `tw = (300 − largeur naturelle) / nombre de blancs` pour les 3 premières, 0 pour la dernière (`page.node.newFontDictionary`, `font.encodeText`). Si pdf.js ne compte pas `Tw` dans la largeur (la détection ne rend pas `justify`), poser chaque mot à son `x` calculé, blanc final compris.

**Tests rouges** (`pdf-board.test.ts`, describe « OG91 ») :
- « OG91 3 lignes à écart 1,2 × taille » : bases 200, 224, 248, taille 20 pt → `lineHeight 1.2`, `boxHeight 144`, `size 40`.
- « OG91 écart 1,25 et une ligne : aucun champ » (hauteur d'OG99 pour une ligne).
- « OG91 médiane et bornes » (H2-6) : écarts 24, 24, 52 → 1,2 ; écart de 200 → 4.
- « OG91 (D28) paragraphe justifié de 3 lignes » : `align "justify"`, `boxWidth 400`, deux `\n`.
- « OG91 intégration pdf.js : pdfParagraphes » : un texte `align "justify"`, `lineHeight 1.2`, 4 lignes, `boxWidth ≈ 300 × 1920 / 612` (`toBeCloseTo(…, -1)`).
- À garder vert : `pdf-board.test.ts:56-61` (bloc d'une ligne marqué `justify` → neutre).

**Preuve** : `nice -n 19 pnpm --filter @roomboard/web exec vitest run src/platform/pdf-board.test.ts -t OG91 2>&1 | tail -8` → ≥ 5 passed ; `vitest run src/platform/pdf-board.test.ts src/platform/pdf-objects.test.ts src/platform/fabrique-pdf.test.ts src/platform/board-list.test.ts` : verts.

**Contraintes** : GC1, GC2, GC3, GC5, GC6 (zone OG99 : on branche dans `textOf`, `turnedOf` et la copie `LINE_HEIGHT` restent), GC7, GC8.
**Interdits** : aucune fabrique de PDF suivie dans le dépôt ; aucun regroupement de blocs ; texte tourné inchangé.
**Terminé** : tests OG91 verts, commit `feat(pdf): measured line height and justified paragraphs on editable import`.

### Tâche T9 — Reflux vérifié d'un bloc justifié, branchement page, CLI

**Objectif** : D28 (page), D30, DA6, S5. La page reflue un paragraphe justifié seulement s'il redonne les lignes du PDF ; sinon, et toujours dans la CLI, sortie d'OG99. La CLI documente et essaie les valeurs neuves.

**Fichiers** : `apps/web/src/app/pdf-editable.ts`, `pdf-editable.test.ts`, `apps/web/src/main.ts` (une ligne : `measureText: measure` dans `editable`), `apps/cli/src/formats.ts` (`:62` note `.roomboard` : `…, dragCopy, lineHeight, spaceBefore, spaceAfter` ; `:65` note `.pdf` OG99 : ajouter « interligne des paragraphes gardé »), `formats.test.ts:36`, `main.test.ts:17` (notes figées complétées), `ops.test.ts`, `scripts/essais/cli-essai.mjs` (bloc OG91 après le bloc OG99, import de `pdfParagraphes`).

**Réutilise** :
- Réutilise : `readEditablePdf` / `withFonts`, `apps/web/src/app/pdf-editable.ts:48-73`, `:107` — `EditablePdfDeps.measureText?: Measure` ; `softenJustified(pages: readonly BoardListPage[], measure: Measure | undefined): BoardListPage[]` à côté de `withFonts` (étendre).

**Interfaces** :
- Consomme : T6 (`layoutRich(…, NEUTRAL_SPACING, "justify")`), T8 (Worker : `align "justify"`, `boxWidth = W`), `TEXT_WIDTH` de `platform/pdf-board.ts`.
- `export const REFLOW_WIDTHS = [1, 1.01, 1.02, 1.03]` ; `softenJustified` : texte `justify` (groupes parcourus) ; sans mesure → repli ; sinon `\n` → blanc dans chaque segment, mise en lignes à `ceil2(W × k)` (`Math.ceil(v * 100 - 1e-6) / 100`) ; lignes obtenues (`trim`) égales aux lignes du PDF (`split("\n")`, `trim`) → texte reflué, `boxWidth` essayée, `justify` et `lineHeight` gardés ; aucune → repli `{ …sans align, boxWidth: r2(W × TEXT_WIDTH + size) }`, segments inchangés.
- `readEditablePdf` : `pages = softenJustified(pages, deps.measureText)` juste après `withFonts`.

**Patron à ne pas reprendre** : refluer tout bloc justifié sans contrôle (chevauchements créés), ou garder `justify` sur des lignes coupées (aucune ligne étirée, D7). Référence : `apps/web/src/app/pdf-editable.ts:48-73` (réécriture des pages par `withFonts`), `apps/web/src/platform/pdf-board.ts:191-193` (largeur d'OG99).

**Tests rouges** :
- `pdf-editable.test.ts` (mesure `s.length * 10`, taille 20) : « OG91 reflux à W » (`["aa bb cc","dd ee ff","gg"]`, W 80 → un segment `"aa bb cc dd ee ff gg"`, `boxWidth 80`, `justify`, `lineHeight 1.2` gardés) ; « OG91 reflux à W × 1,03 » (`["aaa bb cc","dd ee ff","gg"]`, W 88 → `boxWidth 90.64`) ; « OG91 repli » (`["aa","bb cc dd"]`, W 80 → `\n` gardés, `boxWidth 104.8`, aucun `align`) ; « OG91 sans mesure (CLI) : repli ; non justifiés et groupes » ; « OG91 readEditablePdf » (part encodée d'un bloc justifié : avec `measureText` → texte sans `\n`, look `{textAlign: "justify", lineHeight: 1.2}` ; sans → `\n` gardés, look `{lineHeight: 1.2}`, `boxWidth 104.8`).
- `formats.test.ts` « OG91 note .pdf : interligne des paragraphes gardé » ; notes `.roomboard` figées complétées des trois clés (`formats.test.ts:36`, `main.test.ts:17`).
- `ops.test.ts` « OG91 SetStyle lineHeight, spaceBefore null, spaceAfter, justify passent tels quels ».
- `cli-essai.mjs`, bloc OG91 : texte posé ; `SetStyle {lineHeight 1.5, spaceAfter 0.5, textAlign "justify"}` puis `state` → trois valeurs relues ; `lineHeight 9` avec `--save` → code 1, « style invalide », empreinte du fichier inchangée ; `convert paragraphes.pdf p.roomboard --pdf editable` → code 0, stderr vide, texte `lineHeight 1.2`, 4 lignes coupées, aucun `textAlign`.

**Preuve** : `nice -n 19 pnpm --filter @roomboard/web exec vitest run src/app/pdf-editable.test.ts -t OG91 2>&1 | tail -8` → ≥ 5 passed ; sans `-t` + `src/app/board-io.test.ts` : verts ; `nice -n 19 pnpm --filter @roomboard/cli exec vitest run src/formats.test.ts src/main.test.ts src/ops.test.ts 2>&1 | tail -8` → verts, ≥ 2 tests `OG91` ; `node --check scripts/essais/cli-essai.mjs` code 0 ; `tsc --noEmit` muet. `cli-essai.mjs` entier (`CLI : OK`) est joué par l'orchestrateur avec `verifier.sh`.

**Contraintes** : GC1, GC2, GC3, GC5, GC6 (zone OG99 : branchement après `withFonts`, `apps/cli/src/session.ts:433` inchangé), GC7, GC8.
**Interdits** : la CLI ne reçoit aucune mesure de police (H1-3) ; aucun code de commande neuf (`ops.ts:17` inchangé).
**Terminé** : tests OG91 verts web et CLI, commit `feat(pdf): verified reflow of justified paragraphs; CLI notes and checks`. Si le budget manque (D34) : seul le repli est livré (`softenJustified` rend toujours le repli), le reflux devient un reste écrit « moyen ».

### Tâche T10 — Essai navigateur (doigt, clavier), mesure tracemonkey, captures 2x

**Objectif** : D31, D32, D33 ; S1 à S4 joués dans Chromium, intégrés à `verifier.sh --e2e` ; SSIM de tracemonkey relevé.

**Fichiers** : `scripts/essais/og91-texte-fidele-navigateur.mjs` (neuf), `scripts/essais/og91-pdf-mesure.mjs` (neuf), `scripts/essais/commun.mjs` (`export function ssimOf({ a, b, w, h })` déplacée d'`og93-notebook-ssim.mjs` ; `openOptionSections` gagne `lineSpacing`, `paragraphSpacing`), `scripts/essais/og93-notebook-ssim.mjs` (importe `ssimOf`), `scripts/verifier.sh` (après la ligne d'OG99 : `node scripts/essais/og91-texte-fidele-navigateur.mjs` puis `echo "OG91 texte fidèle : OK"`), `scripts/tests/verifier-e2e.test.sh` (un `grep -q` de la ligne), `docs/essais/og91-texte-fidele.md` (sections essai et mesure), `docs/design/captures/imports-texte/` (captures, brief ; le cadrage D33 disait `og91/`).

**Réutilise** :
- Réutilise : `ssimOf`, `scripts/essais/og93-notebook-ssim.mjs:35` — `export function ssimOf({ a, b, w, h })` déplacée dans `commun.mjs`, importée par les deux scripts (étendre).
- Réutilise : `scripts/essais/gestes.mjs:85-138` (`press`, `choose`, `pressed`, `saved`, `readState`, `newPage`, `tapStage`, `doubleTouch`, `waitAttr`) ; `commun.mjs:224` (`choosePdf`) — tels quels (réutiliser).

**Interfaces** : essai `node scripts/essais/og91-texte-fidele-navigateur.mjs [--captures]` : 0 réussi, 1 échec, 2 outil absent, dernière ligne `OG91 texte fidèle : OK` ; mesure `node scripts/essais/og91-pdf-mesure.mjs [--captures <dossier>] <fichier.pdf>` (fichier jamais copié, hors `verifier.sh`), sortie `| fichier | SSIM page 1 | textes | justifiés refluées | chevauchements |`. Patrons : `imports-lot5-navigateur.mjs` (saisie, double toucher, `data-*` de `#stage`), `og99-pdf-modifiable-navigateur.mjs` (main, CSP, `--captures`), `og93-notebook-ssim.mjs` (prise de page, réduction dans le navigateur).

**Scénarios à jouer (vérifications à écrire)** :
- S1 au doigt : outil Texte, toucher, deux fois le même paragraphe (≈ 85 caractères, Entrée entre) ; toucher ailleurs ; hauteur lue `h0`, lignes par paragraphe ≥ 2 ; outil Sélection, toucher le texte ; « Justifié » → `textAlign justify`, hauteur inchangée ; rien sélectionné : encre près du bord droit (bande `[x1 − 14, x1 − 3] × zoom`) dans la 1re ligne de chaque paragraphe ; capture de la dernière ligne du 1er paragraphe identique octet pour octet à celle d'avant (non étirée) ; « Aéré » → `lineHeight 1.75`, hauteur `h0 × 1,4` (± 0,5), hauteur de `data-bounds` égale ; « Moyen » → `spaceAfter 1`, sans `spaceBefore`, hauteur `+ 36` ; trois `ControlOrMeta+z` : chaque geste défait en une étape, hauteur comprise (état lu par `saved` à chaque fois).
- S2 au clavier : outil Texte par le clavier, deux paragraphes d'une ligne, Échap ; outil Sélection, texte choisi ; focus sur la pastille tabulable de `lineSpacing`, deux flèches droite → « Double » enfoncée ; Tab (jusqu'à un `role="radio"` de `paragraphSpacing`, 6 Tab au plus), flèche droite → « Petit » ; enregistré : `2.5`, `0.5`, hauteur `2 × 36 × 2,5 + 18` ; fichier déposé dans un onglet neuf : mêmes pastilles ; double clic : `line-height` calculé `90px`, haut de la zone à `haut du texte − 22,5 × zoom` (± 3 px), un mot tapé en tête puis Échap → contenu changé ; `roomboard export` du fichier enregistré → écart pdf.js des deux lignes = `(2,5 × 36 + 0,5 × 36) × largeur PDF ÷ 1920` (± 1 pt).
- S3 : `crates/roomboard-core/tests/fixtures/socle-v1.roomboard` déposé (lecture seule) ; texte choisi : « À gauche », « Normal », « Aucun » enfoncées ; enregistré sans rien toucher : même hauteur, aucun `look`.
- S4 : `pdfParagraphes` déposé, « Pouvoir modifier le texte et les images » : un texte `lineHeight 1.2` ; reflux constaté (justifié, sans `\n`, un mot tapé → contenu changé, justifié gardé) ou repli (4 lignes coupées, neutre) — l'un des deux, relevé dans la sortie.
- Mesure tracemonkey : `~/telechargements-roomboard/pdf/tracemonkey.pdf`, les deux modes dans le même navigateur, page 1 réduite à la taille de la page en points, SSIM sur la luminance, chevauchements selon H2-9 (recouvrement > 2 en hauteur et > moitié de la plus étroite en largeur, textes non tournés). SSIM < 0,72 ou chevauchement restant : relevé chiffré dans `docs/essais/og91-texte-fidele.md`, reste « moyen », non bloquant (D31).
- Captures 2x (`--captures`, 1280 × 900) : `og91-s1-gauche.png`, `og91-s1-justifie.png`, `og91-s1-aere-moyen.png`, `og91-s2-double-petit.png`, `og91-s4-paragraphe.png`, et tracemonkey modifiable / telle quelle par la mesure.

**Preuve visuelle** : lectures d'abord (`#stage[data-bounds]`, `data-selection`, `data-tool`, état relu par `roomboard state`, `aria-checked` des pastilles, `getComputedStyle(#texte-edition).lineHeight`), puis les captures ci-dessus décrites dans le rapport (bords droits alignés, écarts visibles, cadre de sélection ajusté).

**Construction préalable** (une fois, après T9) : `node ~/.claude/scripts/vm/suite-vm.cjs -- bash -c 'cd /home/adminjd/projets/roomboard-wt/og91-texte-fidele && pnpm --filter @roomboard/web build && pnpm --filter @roomboard/cli build'` (le Wasm de T2 est déjà dans `apps/web/src/wasm`).

**Preuve** : `node scripts/essais/og91-texte-fidele-navigateur.mjs 2>&1 | tail -25` → lignes `ok — S1 …` à `ok — S4 …` et `OG91 texte fidèle : OK`, code 0 ; `node scripts/essais/og91-texte-fidele-navigateur.mjs --captures` écrit ≥ 5 fichiers ; `bash scripts/tests/verifier-e2e.test.sh` code 0 ; `node scripts/essais/og93-notebook-ssim.mjs` sans argument → message d'usage, code 1 (import de `ssimOf` sain) ; `node scripts/essais/og91-pdf-mesure.mjs ~/telechargements-roomboard/pdf/tracemonkey.pdf` → une ligne de mesure, recopiée dans `docs/essais/og91-texte-fidele.md`. À garder vert (joué par l'orchestrateur avec `verifier.sh --e2e`) : `og99-pdf-modifiable-navigateur.mjs`, `personnalisation-2-navigateur.mjs` (S7, alignement), `c7b-texte-riche-navigateur.mjs`, `imports-lot5-navigateur.mjs`.

**Contraintes** : GC1, GC3 (captures ajoutées une par une), GC4 (S1 entièrement au doigt par événements tactiles, S2 au clavier), GC5, GC6, GC7, GC8.
**Interdits** : tracemonkey jamais copié dans le dépôt ni dans `verifier.sh` ; aucune écriture dans un fichier de Jérôme ; pas de `page.clock.setFixedTime`.
**Terminé** : essai vert, ligne e2e déclarée et contrôlée, mesure relevée, captures commitées, commit `test(e2e): OG91 browser check at finger and keyboard, tracemonkey measure`.
