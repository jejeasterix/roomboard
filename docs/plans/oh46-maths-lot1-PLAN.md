# OH46 · Écrire les maths — lot 1 (M1, M2, M3) — plan d'exécution

> Exécution : étage 3 de nouvelle-feature — l'orchestrateur lit la table, une tâche = sa section.

**Spec** : `docs/plans/oh46-maths-cadrage.md` (cadrage, lot 1 : décisions 2 à 25, 34 à 38 ; DA-1, DA-2, DA-4, DA-5 ; S1 à S6).
**But** : exposant et indice dans tout texte (M1), rangée de 16 symboles pendant l'écriture (M2), calculatrice qui pose
son calcul comme un texte ordinaire (M3), au doigt puis au clavier, prouvés par `ecrire-les-maths-navigateur.mjs`.
**Architecture** : une clé Yrs `script` (`"super"`/`"sub"`) du texte riche, lue par la même mise en page et le même
peintre (`paintText`) que l'écran, le PDF et la CLI ; une rangée Solid placée par `placeObjectBar` dans la zone visible ;
un lecteur d'expressions Rust `expr.rs` exposé par une fonction libre du module Wasm, une calculatrice en calque DOM.
**Pile** : Rust (yrs, wasm-bindgen), TypeScript + Solid, Vitest (happy-dom), Playwright (Chromium sans tête).

| id | titre | dépend de | fichiers touchés | worktree | subagent | preuve | scénario | section |
|----|-------|-----------|------------------|----------|----------|--------|----------|---------|
| T1 | Clé `script` du cœur à la liaison TS | — | crates/roomboard-core/src/rich_text.rs, crates/roomboard-core/src/commands.rs, crates/roomboard-core/tests/texte_riche.rs, crates/roomboard-wasm/src/lib.rs, apps/web/src/core/api.ts, apps/web/src/core/rich-text.ts, apps/web/src/core/rich-text.test.ts, apps/web/src/core/wasm-core.ts, apps/web/src/core/fake-core.ts, apps/web/src/core/fake-core.test.ts, apps/web/src/core/wasm-core.contract.test.ts | (partagé) | concepteur-critique | cargo roomboard-core ≥ 3 tests `script` + roomboard-wasm `read_patch_reads_script` ; vitest contrat ≥ 1 test `script` sur les deux liaisons | S6 | #tache-t1 |
| T2 | Dessin de l'exposant et de l'indice | T1 | apps/web/src/engine/text-layout.ts, apps/web/src/engine/text-layout.test.ts, apps/web/src/engine/render/canvas2d.ts, apps/web/src/engine/render/canvas2d.test.ts, apps/web/src/app/rich-dom.ts, apps/web/src/app/rich-dom.test.ts, apps/web/src/engine/table-geom.test.ts | (partagé) | concepteur-critique | vitest text-layout ≥ 3 tests `OH46`, canvas2d ≥ 2, rich-dom ≥ 1, table-geom ≥ 1 | S1 | #tache-t2 |
| T3 | Boutons x² x₂ et touches Ctrl+= / Ctrl+Maj+= | T2 | apps/web/src/engine/rich-edit.ts, apps/web/src/engine/rich-edit.test.ts, apps/web/src/app/text-editor.ts, apps/web/src/app/text-editor.test.ts, apps/web/src/ui/FormatRow.tsx, apps/web/src/ui/FormatRow.test.tsx, apps/web/src/ui/Toolbar.test.tsx, apps/web/src/engine/tools/text.test.ts, apps/web/src/engine/tools/table.test.ts, apps/web/src/engine/engine.test.ts, apps/web/src/ui/rb.css | (partagé) | implementeur-tdd | vitest rich-edit ≥ 2 tests `OH46`, text-editor ≥ 2, FormatRow ≥ 1 | S1, S2 | #tache-t3 |
| T4 | Rangée de symboles de maths | T3 | apps/web/src/ui/math-symbols.ts, apps/web/src/ui/math-symbols.test.ts, apps/web/src/ui/MathSymbolsRow.tsx, apps/web/src/ui/MathSymbolsRow.test.tsx, apps/web/src/app/text-editor.ts, apps/web/src/app/text-editor.test.ts, apps/web/src/app/board-session.ts, apps/web/src/ui/App.tsx, apps/web/src/ui/rb.css | (partagé) | concepteur-critique | vitest math-symbols ≥ 5 tests, MathSymbolsRow ≥ 3, text-editor ≥ 2 `OH46 (M2)` | S3 | #tache-t4 |
| T5 | Lecteur d'expressions du cœur et port Wasm | T1 | crates/roomboard-core/src/expr.rs, crates/roomboard-core/src/lib.rs, crates/roomboard-wasm/src/lib.rs, apps/web/src/core/calculator.ts, apps/web/src/core/calculator.test.ts, apps/web/src/core/calculator.wasm.test.ts, docs/essais/taille-wasm.md | (partagé) | implementeur-tdd | cargo `expr` ≥ 12 tests ; vitest calculator ≥ 3 + calculator.wasm ≥ 2 ; marge Wasm ≥ 40 960 o | S5 | #tache-t5 |
| T6 | Calculatrice : nombres, saisie, touches (logique pure) | T5 | apps/web/src/calculator/format.ts, apps/web/src/calculator/format.test.ts, apps/web/src/calculator/calc-state.ts, apps/web/src/calculator/calc-state.test.ts | (partagé) | implementeur-tdd | vitest format ≥ 6 tests, calc-state ≥ 6 | S4, S5 | #tache-t6 |
| T7 | Calculatrice : calque, rangement, pose sur la page | T4, T6 | apps/web/src/ui/CalculatorLayer.tsx, apps/web/src/ui/CalculatorLayer.test.tsx, apps/web/src/calculator/place.ts, apps/web/src/calculator/place.test.ts, apps/web/src/ui/resource-drag.ts, apps/web/src/ui/resource-drag.test.ts, apps/web/src/class-tools.ts, apps/web/src/class-tools.test.ts, apps/web/src/ui/ClassToolsSheet.test.tsx, apps/web/src/toolbar.ts, apps/web/src/app/toolbar-host.ts, apps/web/src/ui/icons.ts, apps/web/src/ui/icons.test.ts, apps/web/src/profile-edit.test.ts, apps/web/src/engine/input/keys.ts, apps/web/src/engine/input/keys.test.ts, apps/web/src/ui/App.tsx, apps/web/src/main.ts, apps/web/src/ui/rb.css, THIRD_PARTY_NOTICES.md, scripts/essais/instruments-navigateur.mjs | (partagé) | implementeur-tdd | vitest CalculatorLayer ≥ 5 tests, place ≥ 2, resource-drag ≥ 1 neuf, class-tools/icons/profile-edit/ClassToolsSheet verts | S4 | #tache-t7 |
| T8 | Aide (raccourcis, gestes) et CLI | T7 | apps/web/src/ui/shortcuts.ts, apps/web/src/ui/shortcuts.test.ts, apps/web/src/ui/HelpPanel.tsx, apps/web/src/ui/HelpPanel.test.tsx, apps/cli/src/formats.ts, apps/cli/src/formats.test.ts, scripts/essais/cli-essai.mjs | (partagé) | implementeur-tdd | vitest shortcuts + HelpPanel ≥ 2 tests `OH46` ; cli formats ≥ 1 ; `node scripts/essais/cli-essai.mjs` → `CLI : OK` avec lignes `OH46` | S6, S2 | #tache-t8 |
| T9 | Essai navigateur, captures, table des gestes | T8 | scripts/essais/ecrire-les-maths-navigateur.mjs, scripts/verifier.sh, scripts/tests/verifier-e2e.test.sh, docs/design/captures/ecrire-les-maths/*.png, docs/essais/ecrire-les-maths.md | (partagé) | implementeur-tdd | `ecrire-les-maths-navigateur : OK` (S1 à S6, ≥ 40 lignes `ok —`), captures ≥ 12 fichiers, `verifier.sh --e2e : OK` | S1, S2, S3, S4, S5, S6 | #tache-t9 |

## Global Constraints

- TDD : test rouge d'abord, vu rouge, puis le code.
- Une seule branche (`feat/oh46-maths`), tâches l'une après l'autre dans le worktree `/home/adminjd/projets/roomboard-wt/oh46-maths` ; chaque tâche est livrable et commitée seule.
- Builds Rust hors `verifier.sh` : `export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH`, `flock ~/.cache/tmp/roomboard-build-1.lock nice -n 19 cargo … -j 2` ; tests ciblés seulement ; suites complètes par `node ~/.claude/scripts/vm/suite-vm.cjs -- <commande>` ; pas de `CARGO_TARGET_DIR` externe.
- Wasm de l'interface reconstruit comme `scripts/verifier.sh:38-66` (bloc **W** ci-dessous).
- Commits : `git add <fichier>` un par un (jamais `-A`, `.`, `commit -a`) ; auteur `jejeasterix <jejeasterix@users.noreply.github.com>` (configuré) ; message anglais, ligne vide, `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Aucun seuil, délai ou plafond relevé ; aucun test désactivé ou sauté ; rien dans `apps/web/vocabulaire-dette.json` ; aucun mot de `apps/web/vocabulaire-interdit.json` à l'écran (objet, vectoriel, vecteur, matriciel, raster, métrique, OCR, métadonnée, instance, asset, payload, rendu, pixel ; ni « LaTeX », « MathML »).
- CLI : toute opération ou champ nouveau met à jour `apps/cli`, sa ligne `FORMAT_LOTS`, ses tests et `scripts/essais/cli-essai.mjs`.
- Tactile d'abord, clavier ensuite : cibles ≥ 48 px (64 px pour les touches de la calculatrice), Pointer Events (jamais le glisser HTML5), chaque geste a son équivalent clavier.
- Ne pas réécrire la zone des autres chantiers (PR 112, 113, 121, 122, 124, 126) : ajouts en fin de liste dans `verifier.sh`, `FORMAT_LOTS`, `CLASS_TOOLS`.
- Marge du module Wasm principal : arrêt écrit si elle passe sous 40 960 o (plafond 1 572 864 o) ; `opt-level = "z"` refusé.

**Bloc W (reconstruire le Wasm de l'interface)** :
```bash
export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH
cd /home/adminjd/projets/roomboard-wt/oh46-maths
flock ~/.cache/tmp/roomboard-build-1.lock nice -n 19 cargo build -p roomboard-wasm --target wasm32-unknown-unknown --release -j 2 2>&1 | tail -5
rm -rf apps/web/src/wasm
wasm-bindgen --target web --remove-name-section --out-dir apps/web/src/wasm target/wasm32-unknown-unknown/release/roomboard_wasm.wasm
pnpm exec wasm-opt -Oz apps/web/src/wasm/roomboard_wasm_bg.wasm -o apps/web/src/wasm/roomboard_wasm_bg.wasm
stat -c %s apps/web/src/wasm/roomboard_wasm_bg.wasm
```
**Vitest borné** : `cd /home/adminjd/projets/roomboard-wt/oh46-maths && pnpm --filter @roomboard/web exec vitest run <fichier> 2>&1 | tail -20` ; motif de réussite `Tests  N passed`, échec `FAIL ` ou code non nul.
**Types** : `cd /home/adminjd/projets/roomboard-wt/oh46-maths && pnpm --filter @roomboard/web exec tsc --noEmit 2>&1 | tail -20` (sortie vide, code 0).

## Review Focus

1. Fichier d'avant et version d'avant (cadrage #3, #4, S6) : aucune clé `script` → vue, lignes et dessin identiques octet pour octet ; une valeur `script` inconnue (`"haut"`) est ignorée de la vue et **jamais réécrite** → T1 `unknown_script_value_is_ignored_and_kept`, T2 `OH46 : texte sans script, lignes égales`.
2. Hauteur de ligne inchangée par un exposant, même une ligne d'exposants seuls, et cases de tableau (effet de bord « case de tableau… hauteur inchangée ») → T2 `OH46 : hauteur de ligne nominale`, `table-geom` cas neuf.
3. Échap pendant une saisie avec la rangée armée : désarme sans valider ; un second Échap valide (effet de bord, S3) → T4 `OH46 (M2) : Échap désarme d'abord`.
4. Ctrl+= hors saisie n'est pas pris par la page (zoom du navigateur intact, S2) → T3 `formatKey` ne voit que la zone ; T9 lit `defaultPrevented` false hors saisie.
5. Calcul : division par zéro, expression incomplète, `−2^2`, `0,1 + 0,2`, signe inconnu, 257 caractères (#24, #25, H4, H10) → T5 tests `expr::tests::*`, T6 `formatNumber`.

---

### Tâche T1 — Clé `script` du cœur à la liaison TS

**Objectif** : attribut de plage `script` (`"super"`/`"sub"`, exclusifs, absent = ligne normale) lu, écrit, normalisé et contrôlé à l'identique par le cœur, la liaison Wasm et la fausse liaison (DA-1, #2 à #6).

**Fichiers** : `crates/roomboard-core/src/rich_text.rs:15-45, :70-90, :173-195, :357-392` ; `crates/roomboard-core/src/commands.rs:504, :4178` ; `crates/roomboard-core/tests/texte_riche.rs` (fin) ; `crates/roomboard-wasm/src/lib.rs:27, :407-451, :3990-4040` ; `apps/web/src/core/api.ts:656-672` ; `apps/web/src/core/rich-text.ts:7, :106-125` ; `apps/web/src/core/rich-text.test.ts` ; `apps/web/src/core/wasm-core.ts:76-100` ; `apps/web/src/core/fake-core.ts:242` ; `apps/web/src/core/fake-core.test.ts:329` ; `apps/web/src/core/wasm-core.contract.test.ts:1014`, bloc `describe.each(factories)("contrat C7 : $name"` (`:1048`).

**Interfaces**
- Consomme : rien.
- Produit (Rust) : `pub enum Script { Super, Sub }` (`#[derive(Debug, Clone, Copy, PartialEq, Eq, serde::Serialize)] #[serde(rename_all = "lowercase")]`), `impl Script { pub fn as_str(self) -> &'static str; pub fn parse(s: &str) -> Option<Script> }` ; `TextAttr::Script(Option<Script>)` ; `SpanAttrs.script: Option<Script>` (`#[serde(skip_serializing_if = "Option::is_none")]`) ; `entries(&SpanAttrs) -> [TextAttr; 7]`.
- Produit (Wasm) : `PATCH_KEYS: [&str; 7] = ["bold", "color", "font", "italic", "script", "size", "underline"]` ; `type PatchSlots = [Option<Option<WireValue>>; 7]` ; `wire_attr` : `("script", None) => Script(None)`, `("script", Some(WireValue::Text(s))) => Script(Some(Script::parse(&s).ok_or(CommandError::BadFormat)?))`.
- Produit (TS) : `TextAttrs.script?: "super" | "sub"` ; `TextAttrsPatch.script?: "super" | "sub" | null` ; `TEXT_ATTR_KEYS = ["bold", "italic", "underline", "color", "size", "font", "script"] as const` ; `validPatch` : `case "script": return v === "super" || v === "sub";` ; `toAttrs` (`wasm-core.ts:76`) : `case "script": if (v !== "super" && v !== "sub") throw new Error(ELEMENT); out.script = v;`.
- Message `BadFormat` neuf, même chaîne aux quatre endroits : `mise en forme invalide (attributs bold, italic, underline, color, size, font, script aux valeurs permises, plage du texte hors paire de substitution, hauteur finie > 0 attendus)`.
- Réutilise : `crates/roomboard-core/src/rich_text.rs:15` — `TextAttr`, `SpanAttrs`, `normalize`, `entries` + `Script { Super, Sub }` (étendre).
- Réutilise : `crates/roomboard-wasm/src/lib.rs:424` — `wire_attrs`, `PATCH_KEYS` (étendre).
- Réutilise : `apps/web/src/core/rich-text.ts:7` ; `apps/web/src/core/fake-core.ts:242` — `TEXT_ATTR_KEYS`, `patched` (étendre).

**Patron à ne pas reprendre** (`concepteur-critique`) : normaliser une valeur `script` inconnue puis la réécrire « au défaut » (comparaison des valeurs brutes de `format_changes`), ou la traiter comme un booléen : une version future ou étrangère perdrait sa clé. Chemin de référence : `crates/roomboard-core/src/rich_text.rs:410-425` (`differing` compare la vue normalisée, jamais la valeur brute) et le test `apply_spans_keeps_raw_out_of_domain_and_unknown_keys` (`rich_text.rs:1260-1310`). Autre piège : l'ordre de `PATCH_KEYS` est celui d'une `BTreeMap` (alphabétique) : `script` entre `italic` et `size`.

**Test et commande bornée**
- Rust (dans `rich_text.rs`, module de tests) : `script_round_trips_through_format_text` (FormatText `[TextAttr::Script(Some(Script::Super))]` sur « 2 » de « x2 » → `view_spans` = `[x, 2 {script: Super}]` ; puis `Script(Some(Sub))` → `Sub` seul, exclusivité par valeur unique de la clé) ; `script_none_removes_the_key` ; `entries_lists_seven_keys` (`entries(&SpanAttrs::default()).len() == 7`).
- Rust (`tests/texte_riche.rs`) : `unknown_script_value_is_ignored_and_kept` — patron de `foreign_size_outside_f32_domain_is_absent_from_view_and_view_round_trips` (`:611`) avec `c.format(&mut txn, 0, 1, [(Arc::from("script"), Any::from("haut"))].into())` : vue = `view("abc", none())`, puis `SetText` des segments relus + « d » : `Ok`, et la valeur brute `"haut"` toujours lue dans le `Y.Text` rechargé (scénario S6, cadrage #4) ; `set_text_spans_with_script_is_one_step` (SetText avec `SpanAttrs { script: Some(Script::Super), ..SpanAttrs::default() }`, `undo` rend l'avant).
- Wasm (`lib.rs`, tests natifs, à côté de `read_patch_takes_null_as_removal_and_checks_types`) : `read_patch_reads_script` : `read(vec![("script", Js::Str("super"))]) == Ok(vec![TextAttr::Script(Some(Script::Super))])`, `("script", Js::Null)` → `Script(None)`, `("script", Js::Str("haut"))` et `("script", Js::Bool(true))` → `Err(BadFormat)`.
- TS (`rich-text.test.ts`) : `OH46 : validPatch accepte script super, sub, null ; refuse true, "haut"`.
- TS (`wasm-core.contract.test.ts`, dans `describe.each(factories)("contrat C7 : $name")`) : `OH46 : script super puis sub, exclusifs ; null retire ; "haut" et true : message BadFormat, aucune étape` — mêmes spans sur les deux liaisons (`chat({ script: "sub" })`), et `toElementView` accepte `attrs: { script: "super" }`, refuse `{ script: "haut" }`.
- Commandes : `export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH; cd /home/adminjd/projets/roomboard-wt/oh46-maths && flock ~/.cache/tmp/roomboard-build-1.lock nice -n 19 cargo test -p roomboard-core script -j 2 2>&1 | tail -20` (attendu : `test result: ok. N passed` avec N ≥ 3, noms `script_round_trips_through_format_text` et `unknown_script_value_is_ignored_and_kept` présents) ; `… cargo test -p roomboard-core --test texte_riche -j 2 2>&1 | tail -5` et `--test compat_socle` (verts : `socle_fixture_resaves_identically` garde S6) ; `… cargo test -p roomboard-wasm read_patch -j 2 2>&1 | tail -10` (N ≥ 2, `read_patch_reads_script`) ; bloc W ; vitest `src/core/rich-text.test.ts`, `src/core/fake-core.test.ts`, `src/core/wasm-core.contract.test.ts` avec `ROOMBOARD_WASM_REQUIRED=1` devant (`OH46` présent) ; types.

**Contraintes** (recopiées) : TDD ; une seule branche, worktree partagé, commit seul ; builds Rust sous `flock … nice -n 19 … -j 2`, PATH exporté, pas de `CARGO_TARGET_DIR` externe ; Wasm par le bloc W ; commits fichier par fichier, auteur et `Co-Authored-By` ; aucun seuil relevé, aucun test sauté ; marge Wasm ≥ 40 960 o.

**Interdits** : aucune migration ni écriture à l'ouverture (#3) ; ne pas toucher `history.rs`, `shape.rs`, `element.rs`, `roomboard-formats` ; ne pas changer `apps/cli/src/ops.ts`.

**Étapes**
- [ ] 1. Avant tout changement : `git -C /home/adminjd/projets/roomboard-wt/oh46-maths status --short apps crates` vide et `git rev-parse HEAD` = `dfff1df3…` ; copier la construction de départ pour les captures « avant » de T9 : `mkdir -p ~/.cache/tmp/oh46-avant && cp -a apps/web/dist ~/.cache/tmp/oh46-avant/dist` ; relever `stat -c %s apps/web/src/wasm/roomboard_wasm_bg.wasm` (H17 : taille de départ, à reporter au rapport).
- [ ] 2. Écrire les tests Rust du cœur ci-dessus ; les voir rouges (`cargo test -p roomboard-core script`, erreur de compilation `Script` absent).
- [ ] 3. Ajouter `Script`, `TextAttr::Script`, `SpanAttrs.script`, la branche de `entry` (`("script", s.map_or(Any::Null, |v| Any::from(v.as_str())))`), de `normalize` (`script: match a.get("script") { Some(Any::String(s)) => Script::parse(s), _ => None }`), `entries` à 7 et `from_entries` ; message `BadFormat` (`commands.rs:504`, constante `:4178`). Tests verts.
- [ ] 4. Test Wasm `read_patch_reads_script` rouge, puis `PATCH_KEYS`/`PatchSlots`/`wire_attr` ; vert.
- [ ] 5. Tests TS rouges (rich-text, contrat), puis `api.ts`, `rich-text.ts`, `wasm-core.ts`, message de `fake-core.ts` et des deux tests qui le citent ; bloc W ; verts ; types.
- [ ] 6. Commit `feat(core): rich-text script attribute (superscript, subscript)`.

**Terminé quand** : les commandes ci-dessus sont vertes avec les noms attendus, `compat_socle` vert, la taille Wasm après est relevée (rapport : avant, après, marge). Rapport : `Réutilisation : appelé rich_text.rs, wasm PATCH_KEYS, rich-text.ts` ou `Réutilisation : écart — <pourquoi>`.

---

### Tâche T2 — Dessin de l'exposant et de l'indice

**Objectif** : un segment `script` est mesuré et dessiné à 0,62 de sa taille nominale, ligne de base montée de 0,36 × taille (exposant) ou descendue de 0,16 × taille (indice) ; hauteur de ligne inchangée (#7, H5) ; même style dans la zone de saisie (`rich-dom.ts`). Export PDF, image et CLI suivent sans code (#8).

**Fichiers** : `apps/web/src/engine/text-layout.ts:108-140` (`SegmentStyle`, `styleOf`, `sameStyle`), `:179-181` (`widthOf`), `:255-265` (`toLine`), `:369-374` (`offsetAt`) ; `apps/web/src/engine/render/canvas2d.ts:420-450` (`paintText`) ; `apps/web/src/engine/render/canvas2d.test.ts:1840` (littéral `SegmentStyle` : ajouter `script: null`) ; `apps/web/src/app/rich-dom.ts:32-50` ; tests `text-layout.test.ts`, `rich-dom.test.ts`, `table-geom.test.ts`.

**Interfaces**
- Consomme (T1) : `TextAttrs.script?: "super" | "sub"`, `TEXT_ATTR_KEYS` à 7 clés.
- Produit : dans `text-layout.ts` : `export type TextScript = "super" | "sub";` ; `SegmentStyle.script: TextScript | null` (requis) ; `export const SCRIPT_SCALE = 0.62; export const SUPER_RISE = 0.36; export const SUB_DROP = 0.16;` ; `export const shownSize = (s: SegmentStyle): number => (s.script === null ? s.size : s.size * SCRIPT_SCALE);` ; `styleOf` ajoute `script: attrs.script ?? null`. `SegmentStyle.size` reste **nominale** ; `widthOf`, `toLine` (largeur) et `offsetAt` mesurent avec `shownSize(style)` ; `toLine` garde `Math.max(...pieces.map((p) => p.style.size))` (nominale) pour la hauteur.
- `paintText` (corps de la boucle des segments) :
```ts
const st = s.style;
const y0 = st.size === line.size ? line.top : line.top + (line.size - st.size) * BASELINE_SHIFT;
const shown = shownSize(st);
const y = st.script === null ? y0 : y0 + (st.size - shown) * BASELINE_SHIFT + (st.script === "super" ? -SUPER_RISE : SUB_DROP) * st.size;
ctx.font = textFont(shown, faceOf(st));
// couleur inchangée (deux affectations de fillStyle)
ctx.fillText(s.text, s.x + dx, y);
if (st.underline) ctx.fillRect(s.x + dx, y + shown * UNDERLINE_OFFSET, s.width, shown / 16);
```
- `rich-dom.ts` `renderSpans` : `el.style.fontSize = \`${shownSize(st)}px\`` ; si `st.script === "super"` : `el.style.verticalAlign = \`${SUPER_RISE * st.size}px\`` ; `"sub"` : `\`${-SUB_DROP * st.size}px\`` ; `attrsKey` suit `TEXT_ATTR_KEYS` sans autre changement.
- Réutilise : `apps/web/src/engine/text-layout.ts:131` ; `apps/web/src/engine/render/canvas2d.ts:428` — `styleOf`, `SegmentStyle`, `paintText` (étendre).

**Patron à ne pas reprendre** (`concepteur-critique`) : ranger la taille affichée dans `SegmentStyle.size` (`styleOf` rendant `size × 0,62`) : la hauteur de ligne (`text-layout.ts:263`) et le décalage `BASELINE_SHIFT` (`canvas2d.ts:441`) bougeraient, l'exposant tomberait sous la ligne et la boîte rétrécirait. Invariant partagé : mesure (`widthOf`, `toLine`, `offsetAt`) et dessin (`paintText`) lisent la même `shownSize`. Référence : `text-layout.ts:255-265`, `canvas2d.ts:436-447`.

**Test et commande bornée**
- `text-layout.test.ts` : `OH46 : texte sans script, lignes égales à l'avant` (mêmes `layoutRich` qu'avec `{ ...attrs }` sans clé, `toEqual` sur toutes les lignes, Review Focus 1) ; `OH46 : hauteur de ligne nominale avec un exposant, et d'une ligne d'exposants seuls` (`[{x}, {2 super}]` taille 36 → `height` 45, `size` 36 ; `[{2 super}]` seul → 45) ; `OH46 : largeur mesurée à 0,62` (mesure `(s, size) => s.length * size` : segment « 2 » super de taille 36 → `width` 22.32) ; `OH46 : offsetAt touche l'exposant à sa largeur réduite`.
- `canvas2d.test.ts` : `OH46 : exposant dessiné plus petit et plus haut` (ligne top 0 size 36, segment « 2 » `script: "super"` → `texts[1].font` contient `22.32px`, `y` ≈ −2.016 à 1e-9) ; `OH46 : indice` (`y` ≈ 16.704).
- `rich-dom.test.ts` : `OH46 : span d'exposant : font-size réduite, vertical-align 12.96px`.
- `table-geom.test.ts` : `OH46 : case avec exposant : hauteur inchangée` (effet de bord « case de tableau… hauteur inchangée », Review Focus 2).
- Commandes : vitest `src/engine/text-layout.test.ts`, `src/engine/render/canvas2d.test.ts`, `src/app/rich-dom.test.ts`, `src/engine/table-geom.test.ts` (N ≥ 1 test `OH46` chacun, tous verts) ; à garder verts : `src/engine/zone-s6-banc.test.ts` (empreinte S6 inchangée, #10), `src/app/pdf-overlay-vector.test.ts`, `src/app/pdf-overlay.test.ts` ; types.

**Contraintes** (recopiées) : TDD ; une seule branche, worktree partagé, commit seul ; commits fichier par fichier, auteur et `Co-Authored-By` ; aucun seuil relevé, aucun test sauté ; aucun mot interdit à l'écran.

**Interdits** : rien dans `pdf-overlay*.ts`, `pdf-export.ts`, `apps/cli/src/pdf-node.ts` (#8 : ils suivent) ; ne pas toucher `board-list.ts` (#38).

**Étapes**
- [ ] 1. Tests rouges ci-dessus ; vitest des quatre fichiers : FAIL attendus `OH46`.
- [ ] 2. `text-layout.ts` (type, constantes, `shownSize`, `styleOf`, mesures) ; `canvas2d.test.ts:1840` reçoit `script: null`.
- [ ] 3. `paintText` ; `rich-dom.ts`.
- [ ] 4. Verts, types ; commit `feat(web): draw superscript and subscript at 0.62 size on the nominal baseline`.

**Terminé quand** : tests `OH46` verts, `zone-s6-banc` vert (empreinte inchangée). Rapport : `Réutilisation : appelé text-layout styleOf / paintText`.

---

### Tâche T3 — Boutons x² x₂ et touches Ctrl+= / Ctrl+Maj+=

**Objectif** : bascule exclusive exposant/indice sur la sélection ou en format en attente (#11, #12) ; boutons « x² » (Exposant) et « x₂ » (Indice) de 48 px dans la rangée Format après G I S ; touches prises **dans la zone seulement**.

**Fichiers** : `apps/web/src/engine/rich-edit.ts:10-26, :94-102, :199-210` ; `apps/web/src/app/text-editor.ts:61-68` ; `apps/web/src/ui/FormatRow.tsx:31-70` ; `apps/web/src/ui/rb.css:520-526` ; tests `rich-edit.test.ts:147-151`, `text-editor.test.ts:473`, `FormatRow.test.tsx:12`, `Toolbar.test.tsx:292`, `tools/text.test.ts:316`, `tools/table.test.ts:705`, `engine.test.ts:1593` (littéraux `FormatState` : ajouter `script: null`).

**Interfaces**
- Consomme (T1) : `TextAttrsPatch.script`.
- Produit : `FormatAction` + `| { readonly type: "script"; readonly script: "super" | "sub" }` ; `FormatState.script: "super" | "sub" | null` (null : aucun, ou sélection mêlée) ; `patchFor` : `if (a.type === "script") return { script: list.length > 0 && list.every((x) => x.script === a.script) ? null : a.script };` ; `formatState` : `script: list.every((x) => x.script === "super") ? "super" : list.every((x) => x.script === "sub") ? "sub" : null`.
- `formatKey(e)` (`text-editor.ts:62`) : avec Ctrl/⌘ sans Alt, **avant** la lecture des lettres : `if (e.key === "+") return { type: "script", script: "super" }; if (e.key === "=") return { type: "script", script: e.shiftKey ? "super" : "sub" }; if (e.code === "Equal" && e.key.length !== 1) return { type: "script", script: e.shiftKey ? "super" : "sub" };` (patron `gridKey`, `keys.ts:240-256`) ; le type d'argument gagne `readonly code?: string; readonly shiftKey?: boolean`. L'écoute `keydown` (`text-editor.ts:278`) fait déjà `preventDefault` : le zoom du navigateur n'a lieu que hors saisie.
- `FormatRow` : deux entrées après `TOGGLES` : `{ id: "super", label: "x²", name: "Exposant" }`, `{ id: "sub", label: "x₂", name: "Indice" }` → `data-format="super"|"sub"`, `aria-pressed={st()?.script === id}`, `onClick={() => props.act({ type: "script", script: id })}`, `onPointerDown={keep} onMouseDown={keep}`. CSS : `.rb-format[data-format="super"], .rb-format[data-format="sub"] { min-inline-size: var(--rb-btn-m); min-block-size: var(--rb-btn-m); }` (jamais un littéral : constat `rb.css:203`).
- Réutilise : `apps/web/src/engine/rich-edit.ts:94` — `patchFor`, `FormatAction`, `formatState` (étendre).
- Réutilise : `apps/web/src/app/text-editor.ts:62` — `formatKey` (+ `=`, `+`) (étendre).
- Réutilise : `apps/web/src/ui/FormatRow.tsx:43` — `keep` (`pointerdown`/`mousedown` empêchés) (réutiliser).

**Test et commande bornée**
- `rich-edit.test.ts` : `OH46 : script super sur la sélection, puis sub la remplace, puis sub l'ôte` ; `OH46 : curseur seul : format en attente, le caractère tapé est en exposant (S1 : x, x², 2, x², « + 1 » → spans [x][2 super][ + 1])`.
- `text-editor.test.ts` : `OH46 : formatKey : Ctrl+= indice, Ctrl+Maj+= et Ctrl++ exposant, code Equal en repli, jamais avec Alt ni sans Ctrl` ; `OH46 : Ctrl+= dans la zone : defaultPrevented et H₂O` (fire `key("=", { ctrlKey: true })` → `e.defaultPrevented === true`, puis `formatState().script === "sub"` au curseur).
- `FormatRow.test.tsx` : `OH46 : x² et x₂ après G I S, aria-pressed suit script, clic → act({ type: "script", script })`.
- Commandes : vitest `src/engine/rich-edit.test.ts`, `src/app/text-editor.test.ts`, `src/ui/FormatRow.test.tsx`, puis à garder verts `src/ui/Toolbar.test.tsx`, `src/engine/tools/text.test.ts`, `src/engine/tools/table.test.ts`, `src/engine/engine.test.ts` ; types.

**Contraintes** (recopiées) : TDD ; une seule branche, worktree partagé, commit seul ; commits fichier par fichier, auteur et `Co-Authored-By` ; aucun test sauté ; cibles ≥ 48 px ; aucun mot interdit à l'écran.

**Interdits** : aucune écoute de Ctrl+= hors de la zone (`App.tsx`, `main.ts`, `keys.ts` intouchés ici).

**Étapes**
- [ ] 1. Tests rouges (trois fichiers) ; FAIL `OH46`.
- [ ] 2. `rich-edit.ts`, puis littéraux `FormatState` des tests existants (`script: null`).
- [ ] 3. `formatKey` ; `FormatRow.tsx`, `rb.css`.
- [ ] 4. Verts, types ; commit `feat(web): superscript and subscript buttons and Ctrl+= keys while typing`.

**Terminé quand** : les sept fichiers de tests verts, `OH46` présents. Rapport : `Réutilisation : appelé rich-edit patchFor, formatKey, keep`.

---

### Tâche T4 — Rangée de symboles de maths

**Objectif** : pendant toute saisie riche (texte, case, texte de forme), une rangée de 16 touches de 48 px (× ÷ − ± ≤ ≥ ≠ ≈ π √ ° ∠ ∥ ⊥ ∞ €) au-dessus de la zone, dans la zone visible (clavier du système exclu), défilable au doigt ; un toucher insère ; clavier : Ctrl+. arme, ← → Début Fin, Entrée insère, Échap désarme (#15 à #19, DA-4).

**Fichiers** : neufs `apps/web/src/ui/math-symbols.ts` (+ test), `apps/web/src/ui/MathSymbolsRow.tsx` (+ test happy-dom) ; `apps/web/src/app/text-editor.ts:91-104` (interface `TextEditor`), `:270-275` (début de `keydown`), `:340-385` (`open`, `close`, objet rendu) ; `apps/web/src/app/board-session.ts:142-178` (champ `textEditor`), objet rendu ; `apps/web/src/ui/App.tsx:872-880` (montage à côté d'`ObjectBar`) ; `apps/web/src/ui/rb.css` (fin).

**Interfaces**
- Consomme : `TextEditor`, `placeObjectBar(frame, bar, area, keepOut, obstacles)` (`island-place.ts:215`), `visibleRects` (`island-place.ts:191`), `OBJECT_BAR_GAP`.
- Produit (`math-symbols.ts`, pur) :
  - `export interface MathSymbol { readonly char: string; readonly label: string }` ; `export const MATH_SYMBOLS: readonly MathSymbol[]` dans l'ordre : × « Multiplié par », ÷ « Divisé par », − « Moins », ± « Plus ou moins », ≤ « Inférieur ou égal », ≥ « Supérieur ou égal », ≠ « Différent de », ≈ « Environ égal », π « Pi », √ « Racine carrée », ° « Degré », ∠ « Angle », ∥ « Parallèle à », ⊥ « Perpendiculaire à », ∞ « Infini », € « Euro ».
  - `export interface SymbolsKeys { readonly armed: boolean; readonly active: number }` ; `export const IDLE_KEYS: SymbolsKeys = { armed: false, active: -1 }`.
  - `export function isSymbolsKey(e: { key: string; code?: string; ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean }): boolean` — Ctrl/⌘ sans Alt et (`key === "."` ou `code === "Period" && key.length !== 1`).
  - `export function symbolsKey(s: SymbolsKeys, e): { readonly state: SymbolsKeys; readonly insert: string | null; readonly taken: boolean }` — `isSymbolsKey` : bascule (`armed` inversé, `active` −1) ; désarmée : rien de pris ; armée : `ArrowRight` `min(n−1, active+1)`, `ArrowLeft` `max(0, active−1)`, `Home` 0, `End` n−1, `Enter` insère `MATH_SYMBOLS[active].char` (rien si `active < 0`, prise quand même), `Escape` → `IDLE_KEYS` ; autre touche : non prise (la frappe continue). Avec `active` −1 à l'armement, « → → Entrée » insère « ÷ » (S3).
  - `export function visibleArea(m: { top: number; width: number; height: number }, vv: { offsetTop: number; height: number } | null): { oy: number; area: Box }` — DA-4 : `oy = max(0, vv.offsetTop − m.top)`, `area = { w: m.width, h: max(0, min(m.height, vv.offsetTop + vv.height − m.top) − oy) }` ; `vv` nul : `{ oy: 0, area: { w, h } }`.
- Produit (`text-editor.ts`, `TextEditor`) : `isOpen(): boolean` ; `onSession(cb: (open: boolean) => void): () => void` (appelé à `open` après le focus, à `close`) ; `setKeyHook(hook: ((e: KeyboardEvent) => boolean) | null): void` — lu dans `keydown` juste après le test de composition, **avant** `Escape` : `if (keyHook?.(e) === true) { e.preventDefault(); return; }` ; `insertText(text: string): void` — fermée ou composition : rien ; sinon `insert(text)` (une étape, format en attente compris).
- Produit (`board-session.ts`) : `BoardSession.textEditor: TextEditor` (l'`editor` de `:356`).
- Produit (`MathSymbolsRow.tsx`) : `export const MATH_SYMBOLS_LABEL = "Symboles de maths";` ; `export function MathSymbolsRow(props: { editor: Accessor<TextEditor>; engine: Accessor<Pick<Engine, "onCamera">>; mount: HTMLElement; obstacles: Accessor<readonly Rect[]> }): JSX.Element` (rend `null`, racine ajoutée à la main à `props.mount`, patron `ObjectBar.tsx:288-373`). Racine : `<div class="rb-math-symbols" role="toolbar" aria-label="Symboles de maths" data-math-symbols data-armed={armed ? "1" : undefined} hidden={!open}>` ; boutons `id="rb-math-symbol-<k>" data-math-symbol={char} aria-label={label} data-active` (touche active), `tabIndex={-1}`, `onPointerDown={keep} onMouseDown={keep} onClick={() => props.editor().insertText(char)}`. Effet par éditeur : `setKeyHook(hook)`, `onSession` (remet `IDLE_KEYS`, montre/cache), nettoyage (`setKeyHook(null)`, retrait de `aria-activedescendant`). Armée avec `active ≥ 0` : `zone.setAttribute("aria-activedescendant", "rb-math-symbol-<k>")` et `button.scrollIntoView({ inline: "nearest", block: "nearest" })`. Placement : `frame` = `zone.getBoundingClientRect()` ramené au conteneur et décalé de `−oy`, obstacles = `props.obstacles()` + `visibleRects(doc, "[data-object-bar]:not([hidden])")` décalés pareil, `max-inline-size` = `area.w − 2 × OBJECT_BAR_GAP`, `top` rendu `+ oy` ; replacé à l'ouverture, au `ResizeObserver` de la zone et de la rangée, à `engine.onCamera` (une image par `requestAnimationFrame`), à `visualViewport` `resize`/`scroll` et à `window` `resize`.
- CSS : `.rb-math-symbols { position: absolute; z-index: 4; display: flex; gap: 4px; padding: 4px; overflow-x: auto; touch-action: pan-x; overscroll-behavior: contain; background: var(--rf-white); border-radius: var(--rf-radius-xl); box-shadow: 0 0 0 1px var(--rf-gray-300), var(--rf-shadow-hover); }` ; `.rb-math-symbols[hidden] { display: none; }` ; boutons `flex: none; inline-size: var(--rb-btn-m); block-size: var(--rb-btn-m);` ; `[data-active]` : `background: var(--rf-violet-100); color: var(--rf-violet-700)`.
- App : `<MathSymbolsRow editor={() => board().textEditor} engine={() => board().engine} mount={props.stages} obstacles={() => [...islands(), ...popoverRects()]} />` dans `extra`, juste après `<ObjectBar …/>`.
- Réutilise : `apps/web/src/app/text-editor.ts:270` — écoute `keydown` (rangée), étendre.
- Réutilise : `apps/web/src/engine/rich-edit.ts:49` — `RichEdit.insert(text)` (par `insertText`), réutiliser.
- Réutilise : `apps/web/src/ui/island-place.ts:215` — `placeObjectBar(frame, bar, area, keepOut, obstacles)` avec `area` = `visualViewport`, réutiliser.
- Réutilise : `apps/web/src/ui/FormatRow.tsx:43` — `keep` (même règle, recopiée en une ligne locale ou exportée), réutiliser.

**Patron à ne pas reprendre** (`concepteur-critique`) : une barre à tabindex itinérant qui prend le focus (patron `ObjectBar.tsx:181-190`, `focusAt`) : la perte du focus de la zone valide le texte (`text-editor.ts:303-312`). Ici le focus reste toujours dans la zone ; la touche active passe par `aria-activedescendant`. Autre piège : brancher l'interception après l'Échap de la zone (`text-editor.ts:273`) : Échap validerait au lieu de désarmer. Aucun module de placement neuf (DA-4).

**Test et commande bornée**
- `math-symbols.test.ts` : `16 symboles, ordre et libellés` ; `Ctrl+. arme et désarme ; désarmée rien n'est pris` ; `→ → Entrée insère ÷ (S3)` ; `Début, Fin, bornes sans bouclage` ; `Échap désarme (Review Focus 3)` ; `visibleArea : clavier simulé de 360 px` (`m = { top: 50, width: 820, height: 1130 }`, `vv = { offsetTop: 0, height: 820 }` → `{ oy: 0, area: { w: 820, h: 770 } }`) ; `isSymbolsKey refuse Alt et l'absence de Ctrl`.
- `text-editor.test.ts` : `OH46 (M2) : Échap désarme d'abord, un second Échap valide` (crochet qui prend Échap une fois : `calls` ne contient `commit` qu'au second) ; `OH46 (M2) : insertText insère à la sélection en une étape, format en attente compris` ; `OH46 (M2) : onSession appelé à l'ouverture et à la fermeture`.
- `MathSymbolsRow.test.tsx` : `montrée à l'ouverture, cachée à la fermeture` ; `toucher π : insertText("π") et pointerdown empêché (focus gardé)` ; `armée, → : aria-activedescendant sur la zone = rb-math-symbol-0`.
- Commandes : vitest `src/ui/math-symbols.test.ts`, `src/ui/MathSymbolsRow.test.tsx`, `src/app/text-editor.test.ts` ; à garder verts `src/app/board-session.test.ts`, `src/ui/App.test.tsx`, `src/ui/ObjectBar.test.tsx` ; types.

**Contraintes** (recopiées) : TDD ; une seule branche, worktree partagé, commit seul ; commits fichier par fichier, auteur et `Co-Authored-By` ; aucun test sauté, aucun délai relevé ; cibles ≥ 48 px, Pointer Events, équivalent clavier ; aucun mot interdit à l'écran.

**Interdits** : aucun crochet de test dans le code livré (le faux `visualViewport` est posé par l'essai, DA-4) ; pas de focus dans la rangée ; pas de deuxième module de placement.

**Étapes**
- [ ] 1. `math-symbols.test.ts` rouge, puis `math-symbols.ts` ; vert.
- [ ] 2. Tests `OH46 (M2)` de `text-editor.test.ts` rouges, puis `isOpen`, `onSession`, `setKeyHook`, `insertText` ; verts.
- [ ] 3. `BoardSession.textEditor` ; `MathSymbolsRow.test.tsx` rouge ; composant, CSS, montage dans `App.tsx` ; verts ; types.
- [ ] 4. Commit `feat(web): math symbols row while typing (Ctrl+. keyboard)`.

**Terminé quand** : trois fichiers neufs ou étendus verts, App et ObjectBar verts. Rapport : `Réutilisation : appelé placeObjectBar, RichEdit.insert, keep, keydown de la zone`. Limite à écrire au rapport : la fenêtre d'annotation (`annotate-start.ts`) n'a pas la rangée.

---

### Tâche T5 — Lecteur d'expressions du cœur et port Wasm

**Objectif** : `crates/roomboard-core/src/expr.rs`, sans dépendance ni `eval` (DA-2, H4, H10), exposé par `evaluate_expression` du module Wasm, lu en TS par un port `Calculator` testé sur le vrai module en Node ; tailles Wasm relevées.

**Fichiers** : neufs `crates/roomboard-core/src/expr.rs`, `apps/web/src/core/calculator.ts`, `apps/web/src/core/calculator.test.ts`, `apps/web/src/core/calculator.wasm.test.ts` ; `crates/roomboard-core/src/lib.rs:2-31` (`pub mod expr;`) ; `crates/roomboard-wasm/src/lib.rs` (après `version`, `:36-40`) ; `docs/essais/taille-wasm.md` (section `## OH46 lot 1`).

**Interfaces**
- Produit (Rust) : `pub const MAX_CHARS: usize = 256;` ; `#[derive(Debug, Clone, Copy, PartialEq)] pub enum ExprError { Empty, Incomplete, UnclosedParen, StrayParen, DivByZero, NegativeRoot, TooBig, BadPower, UnknownSign(char), TooLong }` ; `impl ExprError { pub fn code(&self) -> String }` (`"empty"`, `"incomplete"`, `"unclosed-paren"`, `"stray-paren"`, `"div-by-zero"`, `"negative-root"`, `"too-big"`, `"bad-power"`, `format!("unknown-sign:{c}")`, `"too-long"`) ; `pub fn evaluate(src: &str) -> Result<f64, ExprError>`.
- **Écart au cadrage DA-2, assumé** : l'erreur traverse la frontière en **chaîne** (`code()`), pas en nombre : elle doit porter le signe inconnu pour « Ce signe n'est pas compris : « x ». » sans recopier en TS la liste des signes admis.
- Produit (Wasm) : `#[wasm_bindgen] pub fn evaluate_expression(src: &str) -> Result<f64, JsValue> { roomboard_core::expr::evaluate(src).map_err(|e| JsValue::from_str(&e.code())) }`.
- Produit (TS, `core/calculator.ts`) : `export type ExprErrorCode = "empty" | "incomplete" | "unclosed-paren" | "stray-paren" | "div-by-zero" | "negative-root" | "too-big" | "bad-power" | "unknown-sign" | "too-long";` ; `export type CalcResult = { readonly ok: true; readonly value: number } | { readonly ok: false; readonly error: ExprErrorCode; readonly sign?: string };` ; `export interface Calculator { evaluate(src: string): CalcResult }` ; `export interface ExprModule { evaluate_expression(src: string): number }` ; `export function readExprError(e: unknown): Extract<CalcResult, { ok: false }>` (chaîne inconnue ou non-chaîne : relance) ; `export function createWasmCalculator(mod: ExprModule): Calculator` ; `export function calcMessage(r: { readonly error: ExprErrorCode; readonly sign?: string }): string` — `empty` : `""` ; puis, mot pour mot (DA-2) : « Le calcul n'est pas fini : il manque un nombre. », « Il manque une parenthèse fermante. », « Une parenthèse fermante est en trop. », « On ne peut pas diviser par zéro. », « Pas de racine carrée d'un nombre négatif. », « Résultat trop grand pour la calculatrice. », « Puissance impossible avec ces nombres. », `Ce signe n'est pas compris : « ${sign} ».`, « Calcul trop long. ». Aucun jumeau dans la fausse liaison (DA-2).
- Réutilise : aucun module existant (`expression`, `tokeni`, `fn .*number`, `eval` cherchés au cadrage) — `expr::evaluate(src: &str) -> Result<f64, ExprError>` (nouveau module, DA-2).

**Code de `expr.rs`** (grammaire fixée par H4, H10 ; blancs ignorés, U+202F compris : « 1 024 » se relit) :
```rust
//! Lecteur d'expressions de la calculatrice (OH46, DA-2) : + − × ÷ (et + - * /), parenthèses, `%` (÷ 100), racine `√`,
//! puissance `^` ; descente récursive sur `f64`, sans dépendance ni `eval` ; servira au traceur (M15). Virgule ou point
//! décimal ; blancs ignorés. −2^2 = −4 ; 2^−1 = 0,5 ; √9^2 = (√9)^2 ; multiplication sous-entendue devant `(` et `√`, et
//! d'un nombre après `)` (« 2√9 » = 6, « (2)3 » = 6).
pub const MAX_CHARS: usize = 256;

#[derive(Debug, Clone, Copy, PartialEq)]
pub enum ExprError { Empty, Incomplete, UnclosedParen, StrayParen, DivByZero, NegativeRoot, TooBig, BadPower, UnknownSign(char), TooLong }

impl ExprError {
    /// Code lu par la page (`apps/web/src/core/calculator.ts`).
    pub fn code(&self) -> String {
        match self {
            ExprError::Empty => "empty".into(),
            ExprError::Incomplete => "incomplete".into(),
            ExprError::UnclosedParen => "unclosed-paren".into(),
            ExprError::StrayParen => "stray-paren".into(),
            ExprError::DivByZero => "div-by-zero".into(),
            ExprError::NegativeRoot => "negative-root".into(),
            ExprError::TooBig => "too-big".into(),
            ExprError::BadPower => "bad-power".into(),
            ExprError::UnknownSign(c) => format!("unknown-sign:{c}"),
            ExprError::TooLong => "too-long".into(),
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq)]
enum Tok { Num(f64), Plus, Minus, Times, Divide, Power, Percent, Root, Open, Close }

fn finite(v: f64) -> Result<f64, ExprError> {
    if v.is_finite() { Ok(v) } else { Err(ExprError::TooBig) }
}

/// Nombre commençant en `chars[start]` : chiffres et au plus un séparateur (`,` ou `.`) ; valeur et indice suivant.
fn number(chars: &[char], start: usize) -> Result<(f64, usize), ExprError> {
    let mut text = String::new();
    let mut sep = None;
    let mut i = start;
    while let Some(&c) = chars.get(i) {
        if c.is_ascii_digit() {
            text.push(c);
        } else if c == '.' || c == ',' {
            if sep.is_some() { return Err(ExprError::UnknownSign(c)); }
            sep = Some(c);
            text.push('.');
        } else {
            break;
        }
        i += 1;
    }
    if !text.bytes().any(|b| b.is_ascii_digit()) {
        return Err(ExprError::UnknownSign(sep.unwrap_or(',')));
    }
    let v: f64 = text.parse().map_err(|_| ExprError::Incomplete)?;
    Ok((finite(v)?, i))
}

fn tokens(src: &str) -> Result<Vec<Tok>, ExprError> {
    let chars: Vec<char> = src.chars().filter(|c| !c.is_whitespace()).collect();
    let mut out = Vec::new();
    let mut i = 0;
    while let Some(&c) = chars.get(i) {
        if c.is_ascii_digit() || c == '.' || c == ',' {
            let (v, next) = number(&chars, i)?;
            out.push(Tok::Num(v));
            i = next;
            continue;
        }
        out.push(match c {
            '+' => Tok::Plus,
            '-' | '−' => Tok::Minus,
            '*' | '×' => Tok::Times,
            '/' | '÷' => Tok::Divide,
            '^' => Tok::Power,
            '%' => Tok::Percent,
            '√' => Tok::Root,
            '(' => Tok::Open,
            ')' => Tok::Close,
            other => return Err(ExprError::UnknownSign(other)),
        });
        i += 1;
    }
    Ok(out)
}

struct Parser { toks: Vec<Tok>, at: usize }

impl Parser {
    fn peek(&self) -> Option<Tok> { self.toks.get(self.at).copied() }
    fn bump(&mut self) -> Option<Tok> { let t = self.peek(); self.at += 1; t }
    fn after_close(&self) -> bool {
        matches!(self.at.checked_sub(1).and_then(|i| self.toks.get(i)), Some(Tok::Close))
    }
    fn expr(&mut self) -> Result<f64, ExprError> {
        let mut v = self.term()?;
        loop {
            match self.peek() {
                Some(Tok::Plus) => { self.at += 1; v = finite(v + self.term()?)?; }
                Some(Tok::Minus) => { self.at += 1; v = finite(v - self.term()?)?; }
                _ => return Ok(v),
            }
        }
    }
    fn term(&mut self) -> Result<f64, ExprError> {
        let mut v = self.unary()?;
        loop {
            match self.peek() {
                Some(Tok::Times) => { self.at += 1; v = finite(v * self.unary()?)?; }
                Some(Tok::Divide) => {
                    self.at += 1;
                    let d = self.unary()?;
                    if d == 0.0 { return Err(ExprError::DivByZero); }
                    v = finite(v / d)?;
                }
                Some(Tok::Open | Tok::Root) => v = finite(v * self.power()?)?,
                Some(Tok::Num(_)) if self.after_close() => v = finite(v * self.power()?)?,
                _ => return Ok(v),
            }
        }
    }
    fn unary(&mut self) -> Result<f64, ExprError> {
        match self.peek() {
            Some(Tok::Minus) => { self.at += 1; Ok(-self.unary()?) }
            Some(Tok::Plus) => { self.at += 1; self.unary() }
            _ => self.power(),
        }
    }
    fn power(&mut self) -> Result<f64, ExprError> {
        let base = self.postfix()?;
        if self.peek() != Some(Tok::Power) { return Ok(base); }
        self.at += 1;
        let exp = self.unary()?;
        let r = base.powf(exp);
        if r.is_nan() || (base == 0.0 && exp < 0.0) { return Err(ExprError::BadPower); }
        finite(r)
    }
    fn postfix(&mut self) -> Result<f64, ExprError> {
        let mut v = self.primary()?;
        while self.peek() == Some(Tok::Percent) { self.at += 1; v /= 100.0; }
        Ok(v)
    }
    fn primary(&mut self) -> Result<f64, ExprError> {
        match self.bump() {
            Some(Tok::Num(v)) => Ok(v),
            Some(Tok::Open) => {
                let v = self.expr()?;
                match self.bump() { Some(Tok::Close) => Ok(v), _ => Err(ExprError::UnclosedParen) }
            }
            Some(Tok::Root) => {
                let v = self.signed()?;
                if v < 0.0 { return Err(ExprError::NegativeRoot); }
                Ok(v.sqrt())
            }
            _ => Err(ExprError::Incomplete),
        }
    }
    /// Opérande de `√` : signes, puis nombre, parenthèse ou racine, `%` compris.
    fn signed(&mut self) -> Result<f64, ExprError> {
        match self.peek() {
            Some(Tok::Minus) => { self.at += 1; Ok(-self.signed()?) }
            Some(Tok::Plus) => { self.at += 1; self.signed() }
            _ => self.postfix(),
        }
    }
}

/// Valeur de `src` (DA-2) ; −0 rendu 0.
pub fn evaluate(src: &str) -> Result<f64, ExprError> {
    if src.chars().count() > MAX_CHARS { return Err(ExprError::TooLong); }
    let toks = tokens(src)?;
    if toks.is_empty() { return Err(ExprError::Empty); }
    let mut p = Parser { toks, at: 0 };
    let v = p.expr()?;
    match p.peek() {
        None => Ok(if v == 0.0 { 0.0 } else { v }),
        Some(Tok::Close) => Err(ExprError::StrayParen),
        Some(_) => Err(ExprError::Incomplete),
    }
}
```

**Test et commande bornée** (module `#[cfg(test)] mod tests` de `expr.rs`, valeurs du cadrage S4, S5, H4, H10) :
`four_operations_and_parens` (`"(2+3)*4"` = 20, `"12 × 7"` = 84, `"7 ÷ 2"` = 3.5, `"5 − 8"` = −3) ; `decimal_comma_and_point` (`"0,1 + 0,2"` ≈ 0.3 à 1e-12, `"1.5"`, `".5"`) ; `blanks_and_thousands_ignored` (`"1\u{202F}024"` = 1024) ; `percent_is_hundredth` (`"200 × 15 %"` = 30, `"50 + 10 %"` = 50.1) ; `root_and_implicit_product` (`"√16"` = 4, `"2√9"` = 6, `"√9^2"` = 9, `"√(9+16)"` = 5, `"(2)3"` = 6) ; `power_is_right_and_below_unary_minus` (`"2^10"` = 1024, `"−2^2"` = −4, `"2^−1"` = 0.5, `"2^3^2"` = 512) ; `div_by_zero` (`"1 ÷ 0"`, `"1/(2−2)"`) ; `incomplete` (`"2+"`, `"*3"`, `"()"`) ; `parens` (`"(2"` → `UnclosedParen`, `"2)"` → `StrayParen`) ; `negative_root` (`"√−4"`) ; `too_big_and_bad_power` (`"10^400"` → `TooBig`, `"(−8)^(1/3)"` et `"0^−1"` → `BadPower`) ; `unknown_sign_and_lengths` (`"2x3"` → `UnknownSign('x')`, `"1,2,3"` → `UnknownSign(',')`, `""` et `"   "` → `Empty`, 257 × `"1"` → `TooLong`, 256 × `"1"` → `Ok`) ; `codes` (`ExprError::UnknownSign('x').code() == "unknown-sign:x"`, `DivByZero.code() == "div-by-zero"`) ; `minus_zero_is_zero` (`"−0"` → `0.0` et `.is_sign_negative() == false`).
- `calculator.test.ts` : `readExprError lit les dix codes et le signe` ; `calcMessage : messages mot pour mot` ; `createWasmCalculator sur un faux module qui lance "div-by-zero"`.
- `calculator.wasm.test.ts` (patron `zone-s6-banc.test.ts:13-33`, `initSync`, présence exigée sous `ROOMBOARD_WASM_REQUIRED=1`) : `vrai module : (2+3)*4 = 20, 2^10 = 1024` ; `vrai module : 1 ÷ 0 → div-by-zero, 2x → unknown-sign x`.
- Commandes : `export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH; cd /home/adminjd/projets/roomboard-wt/oh46-maths && flock ~/.cache/tmp/roomboard-build-1.lock nice -n 19 cargo test -p roomboard-core expr -j 2 2>&1 | tail -20` (attendu `test result: ok. N passed`, N ≥ 12, `expr::tests::percent_is_hundredth` présent) ; bloc W (taille relevée) ; `ROOMBOARD_WASM_REQUIRED=1` + vitest `src/core/calculator.test.ts`, `src/core/calculator.wasm.test.ts` ; types.
- Taille : `docs/essais/taille-wasm.md`, section `## OH46 lot 1 (exposant, lecteur d'expressions, 2026-11-29)`, tableau `Module | Avant (dfff1df3) | Après T5 | Écart | Plafond | Marge` (avant = relevé de T1 étape 1) ; marge < 40 960 o : **arrêt**, écrit au rapport, rien d'autre.

**Contraintes** (recopiées) : TDD ; une seule branche, worktree partagé, commit seul ; builds Rust sous `flock … nice -n 19 … -j 2`, PATH exporté, pas de `CARGO_TARGET_DIR` externe ; Wasm par le bloc W ; commits fichier par fichier, auteur et `Co-Authored-By` ; aucun seuil ni plafond relevé ; `opt-level = "z"` refusé ; marge ≥ 40 960 o ; aucune dépendance ajoutée.

**Interdits** : aucune crate neuve dans `Cargo.toml`, aucun `eval` ni `Function` côté TS, pas de jumeau dans `fake-core.ts`.

**Étapes**
- [ ] 1. Tests Rust rouges (`expr.rs` avec `evaluate` qui rend `Err(ExprError::Empty)`, `pub mod expr;`) ; `cargo test -p roomboard-core expr` : FAIL.
- [ ] 2. Corps ci-dessus ; verts.
- [ ] 3. `evaluate_expression` ; bloc W ; tests TS rouges puis `calculator.ts` ; verts ; types.
- [ ] 4. Section de `taille-wasm.md` ; commit `feat(core): expression reader for the calculator, exposed to the page`.

**Terminé quand** : N ≥ 12 tests `expr` verts, deux fichiers vitest verts, marge écrite ≥ 40 960 o. Rapport : `Réutilisation : écart — aucun lecteur existant (nouveau module, DA-2)` et l'écart « code en chaîne ».

---

### Tâche T6 — Calculatrice : nombres, saisie, touches (logique pure)

**Objectif** : format du résultat (#24, H3), forme du calcul à l'écran et du texte posé (« 12 × 7 = 84 »), saisie des touches et lecture du clavier (DA-5), sans DOM.

**Fichiers** : neufs `apps/web/src/calculator/format.ts`, `format.test.ts`, `calc-state.ts`, `calc-state.test.ts`.

**Interfaces**
- Consomme (T5) : `Calculator`, `CalcResult`.
- Produit (`format.ts`) :
```ts
const NNBSP = " ";
const MINUS = "−";
const SUP: Readonly<Record<string, string>> = { "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹", "-": "⁻" };
/** #24 : 10 chiffres significatifs, virgule, U+202F par milliers ; hors [10⁻⁶, 10¹⁰[ : « 1,5 × 10¹² ». Sans Intl (même texte partout). */
export function formatNumber(x: number): string {
  const n = Number(x.toPrecision(10));
  if (n === 0) return "0";
  const sign = n < 0 ? MINUS : "";
  const a = Math.abs(n);
  if (a >= 1e-6 && a < 1e10) {
    const [int = "0", frac] = String(a).split(".");
    return sign + int.replace(/\B(?=(\d{3})+(?!\d))/g, NNBSP) + (frac ? `,${frac}` : "");
  }
  const [m = "0", e = "0"] = a.toExponential(9).split("e");
  const mant = m.replace(/\.?0+$/, "").replace(".", ",");
  return `${sign}${mant} × 10${String(Number(e)).replace(/./g, (c) => SUP[c] ?? c)}`;
}
/** Calcul à l'écran et dans le texte posé : espaces autour de + − × ÷ binaires, aucune autour de ^ (« 2^10 »). */
export function displayExpr(input: string): string
/** Résultat repris comme début d'un calcul : `formatNumber` sans U+202F, si dans [10⁻⁶, 10¹⁰[ ou 0 ; sinon null. */
export function reusable(value: number): string | null
```
  `displayExpr` : pour chaque caractère `c` de `+−×÷` dont le précédent (non vide) n'est pas dans `(+−×÷^√`, écrire ` c ` ; sinon `c` ; `.trim()`.
- Produit (`calc-state.ts`) :
  - `export interface CalcState { readonly input: string; readonly result: CalcResult | null }` ; `export const EMPTY_CALC: CalcState = { input: "", result: null };`
  - `export type CalcKey = { readonly kind: "char"; readonly char: string } | { readonly kind: "back" } | { readonly kind: "clear" } | { readonly kind: "equals" };`
  - `export type CalcCommand = CalcKey | { readonly kind: "place" } | { readonly kind: "close" };`
  - `export function pressKey(s: CalcState, k: CalcKey, calc: Calculator): CalcState` — `char` : après un résultat juste, un opérateur `+ − × ÷ ^ %` continue depuis `reusable(value)` (sinon depuis rien), tout autre caractère repart de rien ; sans résultat, ajoute ; `result` remis à null. `back` : retire le dernier point de code, `result` null. `clear` : `EMPTY_CALC`. `equals` : `result = calc.evaluate(s.input)`.
  - `export function placedText(s: CalcState): string | null` — `result?.ok` : `` `${displayExpr(s.input)} = ${formatNumber(result.value)}` `` ; sinon null.
  - `export function calcKeyOf(e: { readonly key: string; readonly ctrlKey: boolean; readonly metaKey: boolean; readonly altKey: boolean }): CalcCommand | null` — Échap `close` ; Entrée : Ctrl/⌘ → `place`, sinon `equals` ; avec Ctrl/⌘/Alt : null ; `=` `equals` ; Retour arrière `back` ; Suppr `clear` ; chiffres ; `+` ; `-`→`−` ; `*` et `x`→`×` ; `/`→`÷` ; `^` ; `%` ; `(` `)` ; `,` et `.`→`,` ; `r`/`R`→`√` ; `×`, `÷`, `−`, `√` tels quels ; autre : null.
  - `export const CALC_KEYS: readonly { readonly key: CalcKey; readonly label: string; readonly name: string }[]` — 6 rangées de 4 (la dernière : `0`, `,`, `=` sur deux colonnes) : `C` « Tout effacer », `⌫` « Effacer le dernier », `(` « Parenthèse ouvrante », `)` « Parenthèse fermante » / `√` « Racine carrée », `^` « Puissance », `%` « Pour cent », `÷` « Divisé par » / `7 8 9` `×` « Multiplié par » / `4 5 6` `−` « Moins » / `1 2 3` `+` « Plus » / `0`, `,` « Virgule », `=` « Égal ».
- Réutilise : `apps/web/src/engine/table-geom.ts:550` — `frenchNumber` (contrôle de format du test de `formatNumber`).
- Réutilise : `apps/web/src/engine/repere.ts:18`, `tools/grid-walk.ts:242` (remplacements locaux) — écart, nouveau module `formatNumber(x): string` dans `apps/web/src/calculator/format.ts` (règle différente : 10 chiffres, milliers, puissances de 10) ; `number_text` de `roomboard-formats/src/sheet.rs:80` non dupliqué (#24).

**Test et commande bornée**
- `format.test.ts` : `84, 1 024 (U+202F), 0,3 (0,1 + 0,2), −3, 0 et −0` ; `arrondi à 10 chiffres : 2/3 → 0,6666666667` ; `bornes : 1e-6 → 0,000001 ; 9 999 999 999 ; 1e10 → 1 × 10¹⁰ ; 1,5e12 → 1,5 × 10¹² ; 2,5e-7 → 2,5 × 10⁻⁷` ; `frenchNumber relit « 1 024 » et « 0,3 »` (import de `table-geom.ts`) ; `displayExpr : 12×7 → 12 × 7 ; (2+3)×4 → (2 + 3) × 4 ; 2^10 ; −2+3 → −2 + 3 ; 2×−3 → 2 × −3` ; `reusable : 1 024 → "1024" ; 1,5e12 → null`.
- `calc-state.test.ts` (faux `Calculator` qui délègue à une table `{ "12×7": 84, … }`) : `touches 1 2 × 7 = : result 84, placedText "12 × 7 = 84" (S4)` ; `après un résultat, + continue depuis 84 ; un chiffre repart de rien` ; `back et clear` ; `erreur : placedText null (« Poser sur la page » grisé, S4)` ; `calcKeyOf : chiffres, * / - . r, Entrée, Ctrl+Entrée, Échap, Retour arrière, Suppr ; Alt ou Ctrl+lettre : null (S5)` ; `CALC_KEYS : 22 touches, libellés sans mot interdit`.
- Commandes : vitest `src/calculator/format.test.ts`, `src/calculator/calc-state.test.ts` (N ≥ 6 chacun) ; types.

**Contraintes** (recopiées) : TDD ; une seule branche, worktree partagé, commit seul ; commits fichier par fichier, auteur et `Co-Authored-By` ; aucun test sauté ; aucun mot interdit à l'écran.

**Interdits** : pas d'`Intl.NumberFormat` (texte différent selon l'ICU du moteur) ; aucun calcul en TS (le cœur seul calcule).

**Étapes**
- [ ] 1. Tests rouges des deux fichiers ; FAIL.
- [ ] 2. `format.ts`, puis `calc-state.ts` ; verts ; types.
- [ ] 3. Commit `feat(web): calculator number format and key handling`.

**Terminé quand** : deux fichiers verts. Rapport : `Réutilisation : appelé frenchNumber (contrôle)` et `écart — formatNumber neuf (règle différente)`.

---

### Tâche T7 — Calculatrice : calque, rangement, pose sur la page

**Objectif** : action « Calculatrice » dans l'onglet Maths de la boîte et offerte à l'éditeur de profil (barres du tableau), touche N ; calque DOM déplaçable par sa barre (doigt et clavier) ; « Poser sur la page », Ctrl+Entrée ou glisser l'affichage : un `SetText` ordinaire, une étape, texte choisi (#14, #20 à #23b, DA-5).

**Fichiers** : neufs `apps/web/src/ui/CalculatorLayer.tsx` (+ test happy-dom), `apps/web/src/calculator/place.ts` (+ test) ; `apps/web/src/ui/resource-drag.ts:14-55` (+ `resource-drag.test.ts`) ; `apps/web/src/class-tools.ts:19-28` ; `apps/web/src/toolbar.ts:171-176` ; `apps/web/src/app/toolbar-host.ts:47-53, :113-116` ; `apps/web/src/ui/icons.ts:232-238, :293` ; `apps/web/src/engine/input/keys.ts:313-321` (+ `keys.test.ts`) ; `apps/web/src/ui/App.tsx:552-554` (cible), `:637-643` (touche), `:881-904` (montage) ; `apps/web/src/main.ts:119, :548-570` ; `apps/web/src/ui/rb.css` (fin, `--rb-key-l` près de `:29`) ; `THIRD_PARTY_NOTICES.md:664` ; tests `class-tools.test.ts:44-50`, `ClassToolsSheet.test.tsx:85-86`, `icons.test.ts:101-108`, `profile-edit.test.ts:101` ; `scripts/essais/instruments-navigateur.mjs:206-213, :310`.

**Interfaces**
- Consomme : `Calculator` (T5), `CalcState`, `pressKey`, `placedText`, `calcKeyOf`, `CALC_KEYS`, `EMPTY_CALC` (T6), `displayExpr`, `formatNumber` (T6), `calcMessage` (T5).
- Produit :
  - `ACTION_TABLE` + `calculator: { label: "Calculatrice" }` (fin, après `compass`) ; `ACTIONS` + `calculator: (t) => t.calculator?.()` ; `HostTargets.calculator?(): void` ; `ACTION_ICONS.calculator = "calculator"` ; `ICONS.calculator` recopiée de Lucide au commit `7981a0798a` par `gh api repos/lucide-icons/lucide/contents/icons/calculator.svg?ref=7981a0798a` (attendu : `rect` 16×20 en (4, 2) rx 2, puis `M8 6h8`, `M16 14v4`, et les points `M16 10h.01`, `M12 10h.01`, `M8 10h.01`, `M12 14h.01`, `M8 14h.01`, `M12 18h.01`, `M8 18h.01` ; les `line` en `path`) ; notice : « Calculatrice (OH46) : `calculator`, lue au même commit `7981a0798a` par `gh api`, recopiée telle quelle. » ; `CLASS_TOOLS` + `{ item: action("calculator"), tab: "maths" }` en fin.
  - `keys.ts` : `export const CALCULATOR_KEY = "n";` et `export function calculatorKey(e: KeyLike): boolean` (mêmes refus qu'`instrumentKey` : IME, Ctrl, ⌘, Alt, Maj, champ).
  - `resource-drag.ts` : `DragOptions.accept?: (dx: number, dy: number, pointerType: string) => boolean;` ; `startPointerGesture(e, { accept: opts.accept ?? ((dx, dy, pointerType) => !(pointerType === "touch" && dy >= dx)), … })`.
  - `place.ts` : `export interface PlaceTarget { readonly engine: Pick<Engine, "run" | "select" | "textStyle" | "camera" | "state">; readonly stage: HTMLElement; readonly measure: Measure }` ; `export function placeCalculation(t: PlaceTarget, text: string, at: Point | null): string | null` — style `t.engine.textStyle()` ; `boxWidth = Math.ceil(t.measure(text, size) + size / 8)` ; `boxHeight = richBoxHeight(layoutRich(plainSpans(text), { size }, boxWidth, t.measure))` ; centre `anchorOf(t.stage.getBoundingClientRect(), t.engine.camera(), at)` ; `run({ type: "SetText", page: t.engine.state().page, id: null, x: cx − boxWidth / 2, y: cy − boxHeight / 2, content: text, color, size, boxWidth, boxHeight })` ; id rendu → `t.engine.select([id])` ; rend l'id ou null.
  - `CalculatorLayer.tsx` : `export const CALCULATOR_LABEL = "Calculatrice"; export const CALC_GRIP_LABEL = "Déplacer la calculatrice"; export const PLACE_LABEL = "Poser sur la page"; export const CLOSE_LABEL = "Fermer";` ; `export interface CalculatorLayerProps { readonly calculator: Calculator; readonly mount: HTMLElement; readonly start: Point | null; moved(p: Point): void; place(text: string, at: { x: number; y: number } | null): boolean; close(refocus: boolean): void }` ; `export function CalculatorLayer(props): JSX.Element` (rend `null`, racine ajoutée à `props.mount`, patron `ObjectBar.tsx:288-373`). Racine `<div class="rb-calculator" role="dialog" aria-label="Calculatrice" data-calculator tabIndex={-1} style={{ left, top }}>` focalisée au montage ; enfants : bouton barre `data-calc-grip` (`aria-label` « Déplacer la calculatrice », `onPointerDown` → `startPointerGesture`, `on:keydown` → `nudge(pos, e.key, e.shiftKey)` d'`island-place.ts:165`, `Home` → place de départ), bouton Fermer `data-calc-close` ; affichage `data-calc-display` (calcul `data-calc-expr` = `displayExpr(input)`, résultat `data-calc-result` `role="status"` = `formatNumber(value)` ou `calcMessage(r)`, `data-error="1"` en erreur ; `onPointerDown` → `startResourceDrag(e, (at) => props.place(text, at), { label: text, accept: () => true })` si `placedText` non nul) ; touches `data-calc-key={label}` (`aria-label={name}`) ; bouton `data-calc-place` « Poser sur la page », `disabled` si `placedText` nul. Clavier : `on:keydown` natif sur la racine (pas la délégation de Solid) : `calcKeyOf` → `pressKey` / `place(text, null)` / `close(true)` ; toute touche sans Ctrl ni ⌘ : `stopPropagation` (les chiffres ne choisissent pas d'outil) ; Entrée sur un bouton focalisé laissée au bouton. Place : `start` ou centre du conteneur à l'ouverture, bornée au conteneur, remontée par `moved`. Touches CSS : `--rb-key-l: 64px;` à côté de `--rb-btn-m` ; `.rb-calculator [data-calc-key] { inline-size: var(--rb-key-l); block-size: var(--rb-key-l); }` (la touche `=` sur deux colonnes) ; barre, Fermer, affichage, « Poser sur la page » : `min-block-size: var(--rb-btn-m)` ; jetons de la charte (`--rf-white`, `--rf-radius-xl`, `--rf-shadow-hover`, `--rf-navy-500`).
  - App : signal `calcOpen` ; cible `calculator: () => { if (!annotating()) leaveEditor(() => setCalcOpen((o) => !o)); }` ; touche : après `instrumentKey` (`:637-643`), `if (!annotating() && calculatorKey(key)) { e.preventDefault(); if (!e.repeat) host.runAction("calculator"); return; }` ; place par onglet : `const calcPlaces = new WeakMap<object, Point>()`, oubliée à la fermeture (H14) ; montage dans `<Show when={!annotating()}>` près d'`InstrumentLayer` : `<Show when={calcOpen() && props.calculator !== undefined}><CalculatorLayer calculator={props.calculator!} mount={props.stages} start={calcPlaces.get(board()) ?? null} moved={(p) => calcPlaces.set(board(), p)} place={(text, at) => placeCalculation(board(), text, at) !== null} close={…} /></Show>` ; `AppProps.calculator?: Calculator` ; `main.ts` : `calculator: createWasmCalculator(wasm)` dans `mountApp`.
- Réutilise : `apps/web/src/class-tools.ts:19` ; `toolbar.ts:171` ; `toolbar-host.ts:113` ; `ui/icons.ts:284` — une ligne `CLASS_TOOLS`, `ACTION_TABLE`, `ACTIONS`, `ACTION_ICONS` (décision 0352).
- Réutilise : `apps/web/src/ui/pointer-gesture.ts:18` ; `Island.tsx:303`, `:320` — `startPointerGesture(e, { move, finish })` ; règle clavier de `onGripKey`/`nudge`.
- Réutilise : `apps/web/src/ui/resource-drag.ts:21` ; `platform/image-import.ts:156` — `startResourceDrag(e, onDrop, { label, accept? })` (option ajoutée) ; `anchorOf(rect, camera, at)`.
- Réutilise : `apps/web/src/ui/InstrumentLayer.tsx:52`, `:296` ; `app/instrument-host.ts:21` — patron de calque, `WeakMap` par session.
- Réutilise : `apps/web/src/core/api.ts:115` ; `engine/text-layout.ts:333` — `engine.run({ type: "SetText", id: null, … })`, mesure de la boîte (`fittedTextWidth` n'a pas de boîte de départ ici : largeur = mesure + taille ÷ 8, même marge qu'OG79).

**Test et commande bornée**
- `CalculatorLayer.test.tsx` (faux `Calculator` sur une table) : `OH46 : touches 1 2 × 7 = : affichage 84 ; Poser sur la page → place("12 × 7 = 84", null)` ; `OH46 : 1 ÷ 0 = : message « On ne peut pas diviser par zéro. », Poser grisé` ; `OH46 : clavier (2+3)*4 Entrée → 20 ; Ctrl+Entrée pose ; un chiffre ne remonte pas (stopPropagation)` ; `OH46 : barre au clavier : → × 3 = +48 px, Maj+→ = +64 px, Début revient` ; `OH46 : Échap → close(true)` ; `OH46 : chaque touche porte data-calc-key et la classe à 64 px`.
- `place.test.ts` : `SetText id null centré sur le point, une commande, texte choisi` ; `at nul : centre de la vue`.
- `resource-drag.test.ts` : `OH46 : accept fourni remplace le refus vertical au doigt` (existant : `accept` absent inchangé).
- `keys.test.ts` : `OH46 : N seule ouvre la calculatrice ; Ctrl+N, Maj+N, dans un champ : non`.
- Mises à jour (effets de bord) : `class-tools.test.ts:44` (cinquième ligne `["calculator", "Calculatrice"]`), `ClassToolsSheet.test.tsx:85-86` (`calculator` en fin), `icons.test.ts:101-102` (169 icônes, `calculator` nommée dans la notice), `profile-edit.test.ts:101` (`"calculator"` en fin du catalogue) ; `instruments-navigateur.mjs:206, :310` : compter `[data-class-tool]:not([data-class-tool="calculator"])` (**entrée absente de la carte d'impact** : l'essai OH45 compte quatre vignettes ; seule retouche, aucun fond changé).
- Commandes : vitest `src/ui/CalculatorLayer.test.tsx`, `src/calculator/place.test.ts`, `src/ui/resource-drag.test.ts`, `src/engine/input/keys.test.ts`, `src/class-tools.test.ts`, `src/ui/ClassToolsSheet.test.tsx`, `src/ui/icons.test.ts`, `src/profile-edit.test.ts`, `src/ui/App.test.tsx`, `src/vocabulaire.test.ts` ; types.

**Contraintes** (recopiées) : TDD ; une seule branche, worktree partagé, commit seul ; commits fichier par fichier, auteur et `Co-Authored-By` ; aucun test sauté ou désactivé ; touches ≥ 64 px, autres cibles ≥ 48 px, Pointer Events (jamais le glisser HTML5), chaque geste a sa touche ; aucun mot interdit à l'écran ; ajout en fin de `CLASS_TOOLS` ; icônes Lucide trait 1,5.

**Interdits** : rien dans le document hors du texte posé (décision 0368) ; pas de deuxième boîte ni d'onglet ; calculatrice jamais proposée à une barre d'annotation (filtre `CATALOG_ACTIONS` inchangé).

**Étapes**
- [ ] 1. Tests rouges `place`, `resource-drag`, `keys` ; code ; verts.
- [ ] 2. Registre (`toolbar`, `toolbar-host`, `class-tools`, icône, notice) et tests existants mis à jour ; verts.
- [ ] 3. `CalculatorLayer.test.tsx` rouge ; composant, CSS ; vert.
- [ ] 4. `App.tsx`, `main.ts` ; `instruments-navigateur.mjs` ; vitest App et vocabulaire ; types.
- [ ] 5. Commit `feat(web): calculator in the Maths tab, places its calculation as text`.

**Terminé quand** : dix fichiers de tests verts. Rapport : une ligne `Réutilisation : appelé …` par module ci-dessus.

---

### Tâche T8 — Aide (raccourcis, gestes) et CLI

**Objectif** : Aide (`?`) : lignes de raccourcis et section « Maths » doigt puis clavier (#34) ; CLI : `state` montre `script`, `run` accepte `FormatText` avec `script`, note `.roomboard` de `FORMAT_LOTS`, essai de bout en bout (#9, S6).

**Fichiers** : `apps/web/src/ui/shortcuts.ts:74, :107-111, :152-154` ; `apps/web/src/ui/shortcuts.test.ts:20-27, :45-90` ; `apps/web/src/ui/HelpPanel.tsx:70-71` ; `apps/web/src/ui/HelpPanel.test.tsx:35` ; `apps/cli/src/formats.ts:60` ; `apps/cli/src/formats.test.ts:39` ; `scripts/essais/cli-essai.mjs:384` (bloc neuf après OG91).

**Interfaces**
- Consomme : `formatKey` (T3), `isSymbolsKey` (T4), `calculatorKey` (T7).
- Produit : `SHORTCUTS` + `s("superscript", "Texte", "Exposant", "Ctrl+Maj+=")`, `s("subscript", "Texte", "Indice", "Ctrl+=")`, `s("math-symbols", "Texte", "Symboles de maths", "Ctrl+.")` (après `bold`) ; `s("calculator", "Outils", "Calculatrice", "N")` (après `compass`) ; `export const MATHS_GESTURES: readonly GridGesture[]` : Exposant (« x² dans la rangée Format, avant d'écrire ou sur la sélection » · « Ctrl+Maj+= ») ; Indice (« x₂ » · « Ctrl+= ») ; Symbole (« Toucher un symbole de la rangée au-dessus du texte » · « Ctrl+., ← →, Entrée ; Échap range la rangée ») ; Calculatrice (« Outils de classe, onglet Maths » · « N ») ; Calculer (« Touche = » · « Entrée ») ; Poser sur la page (« Bouton, ou glisser le calcul sur la page » · « Ctrl+Entrée ») ; Déplacer la calculatrice (« Glisser sa barre » · « Tab jusqu'à la barre, flèches, Maj : 64 px ») ; Fermer (« Fermer » · « Échap »). `HelpPanel` : `<GestureSection title="Maths" rows={MATHS_GESTURES} attrs={{ "data-group": "Maths" }} />` après « Instruments ».
- `shortcuts.test.ts` `EXPECT` : `superscript: ["script", "super"]`, `subscript: ["script", "sub"]`, `"math-symbols": ["symbols", "."]`, `calculator: ["calculator", "n"]` ; branches : `by === "script"` → `formatKey(e)` vaut `{ type: "script", script: value }` (avec `key: "+"` quand la ligne a Maj, comme le clavier réel) ; `"symbols"` → `isSymbolsKey(e)` vrai ; `"calculator"` → `calculatorKey(e)` vrai.
- CLI : 5ᵉ note de la ligne `.roomboard` : « texte riche : `script` `"super"` (exposant) ou `"sub"` (indice) dans les attributs d'un segment (`FormatText`, `SetText`) ; une version d'avant l'écrit en ligne ; `.iwb` et `.ubz` : écrit en ligne (OH46) ».
- Réutilise : `apps/web/src/ui/shortcuts.ts:156` ; `HelpPanel.tsx:10` — `GridGesture`, `GestureSection`.

**Test et commande bornée**
- `shortcuts.test.ts` : la boucle « chaque raccourci a son reconnaisseur » couvre les quatre lignes ; `OH46 : shortcutText("calculator") = "N" ; ariaShortcut("subscript") = "Control+="`.
- `HelpPanel.test.tsx` : `OH46 : section « Maths » : Exposant, Indice, Symbole, Calculatrice, Déplacer la calculatrice, doigt puis clavier`.
- `formats.test.ts` : ligne `:39` mise à jour, et `OH46 : la note de .roomboard dit script super et sub`.
- `cli-essai.mjs`, bloc `// ---- OH46 (S6) : exposant et indice par FormatText, relus par state, PDF ----` : `new` → `SetText` « H2O x2 » → `FormatText` `{ start: 1, len: 1, attrs: { script: "sub" } }` puis `{ start: 5, len: 1, attrs: { script: "super" } }` (`--save`) → `etat(...)` : `spans` = `[H][2 sub][O x][2 super]` ; `FormatText` `{ script: "haut" }` avec `--save` : code 1, message contient « mise en forme invalide », fichier inchangé (`empreinte`) ; `export <f> <out.pdf>` : code 0, stderr vide, `readPdf(…).texts[0].replace(/\s/g, "")` contient « H2O ». Lignes `verifie("OH46 : …")`.
- Commandes : vitest `src/ui/shortcuts.test.ts`, `src/ui/HelpPanel.test.tsx` ; `cd /home/adminjd/projets/roomboard-wt/oh46-maths && pnpm --filter @roomboard/cli exec vitest run src/formats.test.ts 2>&1 | tail -10` ; `pnpm --filter @roomboard/cli build 2>&1 | tail -5 && node scripts/essais/cli-essai.mjs 2>&1 | grep -E "OH46|CLI :"` (attendu : ≥ 4 lignes `ok — … OH46`, puis `CLI : OK`) ; à garder verts : `apps/cli/src/pdf-node.test.ts`, `apps/cli/src/export.test.ts`.

**Contraintes** (recopiées) : TDD ; une seule branche, worktree partagé, commit seul ; commits fichier par fichier, auteur et `Co-Authored-By` ; aucun test sauté, aucun délai relevé ; CLI : opération ou champ nouveau → `apps/cli`, ligne `FORMAT_LOTS`, tests et `cli-essai.mjs` ; écritures de la CLI sur fichiers temporaires seulement ; aucun mot interdit à l'écran.

**Interdits** : `apps/cli/src/ops.ts` (`COMMAND_TYPES`) inchangé ; aucune commande neuve.

**Étapes**
- [ ] 1. Tests rouges (shortcuts, HelpPanel, formats) ; FAIL.
- [ ] 2. `shortcuts.ts`, `HelpPanel.tsx`, `formats.ts` ; verts.
- [ ] 3. Bloc de `cli-essai.mjs` ; CLI construite ; `CLI : OK`.
- [ ] 4. Commit `feat: help rows for maths writing, CLI note and end-to-end check of script`.

**Terminé quand** : quatre fichiers de tests verts et `CLI : OK` avec les lignes `OH46`. Rapport : `Réutilisation : appelé GridGesture, GestureSection`.

---

### Tâche T9 — Essai navigateur, captures, table des gestes

**Objectif** : `scripts/essais/ecrire-les-maths-navigateur.mjs` joue S1 à S6 au doigt (CDP touch) puis au clavier, `deviceScaleFactor` 2, bureau 1 280 × 800 et iPad 820 × 1 180 ; joué par `verifier.sh --e2e` ; captures 2x avant et après dans `docs/design/captures/ecrire-les-maths/` (par `--captures`, jamais par `--e2e`) ; table des gestes et touches écrite (#35, #36).

**Fichiers** : neufs `scripts/essais/ecrire-les-maths-navigateur.mjs`, `docs/essais/ecrire-les-maths.md`, `docs/design/captures/ecrire-les-maths/*.png` ; `scripts/verifier.sh:204` (après `instruments-navigateur.mjs`, ligne `echo "OH46 écrire les maths : OK"`) ; `scripts/tests/verifier-e2e.test.sh:86` (ligne `grep -q "scripts/essais/ecrire-les-maths-navigateur.mjs" … || ko …`).

**Interfaces**
- Consomme : sélecteurs posés par T3 (`button[data-format="super"]`, `[data-format="sub"]`), T4 (`[data-math-symbols]`, `[data-math-symbol]`, `data-armed`, `#texte-edition[aria-activedescendant]`), T7 (`[data-class-tool="calculator"]`, `[data-calculator]`, `[data-calc-key]`, `[data-calc-grip]`, `[data-calc-display]`, `[data-calc-result]`, `[data-calc-place]`), T8 (`[data-group="Maths"]`) ; `#stage` `data-elements`, `data-selection`, `data-camera`, `data-tool`.
- Réutilise : `scripts/essais/commun.mjs:41`, `gestes.mjs:13-153`, `instruments-navigateur.mjs` — `serve`, `newPage`, `tapAt`, `press`, `touchDrag`, `saved`, `readState`, `frames`, `item`, `dropFile`, `Echec`, `loadPlaywright` ; `nettete.mjs:6` `pixelsOf` ; `fabriques/pdf.mjs` `readLibs`, `readPdf`.

**Contenu de l'essai** (en-tête, `check`, `lire`, `shot`, `scenario(name, size, run)` recopiés d'`instruments-navigateur.mjs:1-40, :190-198` ; options `--dist`, `--captures`, `--avant` ; code 0, 1, 2) :
- `--avant` (avec `--dist ~/.cache/tmp/oh46-avant/dist`) : aucune vérification des nouveautés ; captures `avant-texte-bureau.png`, `avant-texte-ipad.png` (outil Texte, saisie ouverte, rangée Format), `avant-maths-bureau.png`, `avant-maths-ipad.png` (boîte, onglet Maths) ; sortie `ecrire-les-maths-navigateur (avant) : OK`.
- **S1** (doigt, bureau) : outil Texte (`tap item("text")`), toucher la page en `TEXT_AT`, taper « x », toucher x², « 2 », toucher x², « + 1 », toucher hors du texte (puis Échap si une zone neuve s'ouvre) ; `pixelsOf` sur la boîte du texte : groupes de colonnes d'encre (gris < 128) → 4 groupes, `haut(2) < haut(x)`, `bas(2) < bas(x) − 4` px de l'appareil, `hauteur(2) < 0,8 × hauteur(1)` ; `saved()` puis `readState` : segment « 2 » avec `attrs.script === "super"` ; `node BIN export <fichier> <tmp>/s1.pdf` code 0, `readPdf` : texte de la page sans blancs contient « x2+1 ». Capture `exposant-bureau.png`.
- **S2** (clavier, bureau) : écouteur de page `window.addEventListener("keydown", (e) => window.__keys.push([e.key, e.ctrlKey, e.defaultPrevented]))` ; `t`, toucher la page, « H », `Control+Equal`, « 2 », `Control+Equal`, « O » → spans `[H][2 sub][O]` ; Entrée, « 103 », `Shift+ArrowLeft`, `Control+Shift+Equal` → « 3 » `super` ; chaque Ctrl+= ou Ctrl+Maj+= lu `defaultPrevented === true` ; Échap ; focus sur la scène, `Control+Equal` : `defaultPrevented === false` (Review Focus 4).
- **S3** (doigt, bureau puis iPad ; puis clavier) : saisie ouverte : `[data-math-symbols]` visible, son bas ≤ haut de `#texte-edition` (au-dessus, sans la couvrir) ; 16 boutons de ≥ 48 × 48 (`getBoundingClientRect`) ; iPad : `scrollWidth > clientWidth`, glisser au doigt vers la gauche (`touchDrag` sur la rangée) jusqu'à ce que `[data-math-symbol="€"]` soit dans la rangée ; toucher π puis ≤ : texte de la zone se termine par « π≤ » ; faux `visualViewport` (`ctx.addInitScript` puis `page.reload()` : `EventTarget` portant `width`, `height`, `offsetTop`, `offsetLeft`, `scale`, et `__setHeight(h)` qui émet `resize`), hauteur réduite de 360 px : la rangée reste entière au-dessus de `innerHeight − 360` et ne coupe pas la zone ; capture `symboles-ipad-clavier.png` ; clavier : `Control+Period` → `data-armed="1"`, `ArrowRight` × 2 → `aria-activedescendant="rb-math-symbol-1"`, Entrée → « ÷ » inséré, Échap → `data-armed` absent, zone visible, second Échap → zone cachée (Review Focus 3).
- **S4** (doigt, bureau puis iPad) : boîte ▸ Maths ▸ Calculatrice ; chaque `[data-calc-key]` ≥ 64 × 64 ; toucher 1 2 × 7 = : `[data-calc-result]` = « 84 » ; glisser la barre de (+100, +60) : la calculatrice a bougé de ±2 px près ; glisser `[data-calc-display]` jusqu'à un point P de la scène : `data-elements` + 1, texte « 12 × 7 = 84 » centré sur P à 2 unités près (`readState`, `data-camera`) ; « Poser sur la page » : `data-elements` + 1 et `data-selection` non vide ; Ctrl+Z : − 1 ; C, 1 ÷ 0 = : message « On ne peut pas diviser par zéro. », `[data-calc-place]` désactivé ; C, 0 , 1 + 0 , 2 = : « 0,3 ». Captures `calculatrice-bureau.png`, `calculatrice-ipad.png`.
- **S5** (clavier, bureau) : focus scène, `n` → `[data-calculator]` contient le focus ; « (2+3)*4 » Entrée → « 20 » ; Suppr, « r16 » Entrée → « 4 » ; Suppr, « 2+ » Entrée → « Le calcul n'est pas fini : il manque un nombre. » ; Suppr, « 2^10 » Entrée, `Control+Enter` → texte « 2^10 = 1 024 » (U+202F) centré sur la vue ; Tab jusqu'à `[data-calc-grip]` (au plus 10), `ArrowRight` × 3 → `left` + 48 ; Échap → calculatrice fermée, focus hors d'elle. Aide (`?`) : `[data-group="Maths"]` dit Exposant, Indice, Symbole, Calculatrice ; capture `aide-maths-bureau.png`.
- **S6** : `dropFile(page, "#stage", "socle-v1.roomboard", …, "application/x-roomboard")` (`crates/roomboard-core/tests/fixtures/socle-v1.roomboard`) ; enregistrer (`saved`) : `readState` égal (`deepStrictEqual`) à `readState` de la fixture, aucun segment avec `script`.
- Fin : tailles Wasm lues dans `dist/assets` (comme `instruments-navigateur.mjs:722-729`, module principal ≤ 1 572 864 − 40 960) ; mots de `vocabulaire-interdit.json` absents des textes de la rangée, de la calculatrice et de l'Aide ; `ecrire-les-maths-navigateur : OK`.
- `docs/essais/ecrire-les-maths.md` : table « geste au doigt · touche » (les huit lignes de `MATHS_GESTURES` plus Exposant et Indice au clavier), tailles Wasm avant/après (T1, T5), liste des captures, choix tranchés (lettre N, 16 symboles, code d'erreur en chaîne, place de la calculatrice oubliée à la fermeture), limite : rangée absente de la fenêtre d'annotation, ⌘. et Ctrl+. en coque (H11, H12) aux essais du Mac et du PC.

**Test et commande bornée**
- `cd /home/adminjd/projets/roomboard-wt/oh46-maths && pnpm --filter @roomboard/web build 2>&1 | tail -3 && pnpm --filter @roomboard/cli build 2>&1 | tail -3 && nice -n 19 node scripts/essais/ecrire-les-maths-navigateur.mjs 2>&1 | tail -40` — attendu : ≥ 40 lignes `ok —`, aucune `échec —`, dernière ligne `ecrire-les-maths-navigateur : OK`.
- Captures : `nice -n 19 node scripts/essais/ecrire-les-maths-navigateur.mjs --avant --dist ~/.cache/tmp/oh46-avant/dist --captures docs/design/captures/ecrire-les-maths` puis `… --captures docs/design/captures/ecrire-les-maths` ; `ls docs/design/captures/ecrire-les-maths | wc -l` ≥ 12. Preuve visuelle : décrire au rapport `exposant-bureau.png` (le 2 petit et haut), `symboles-ipad-clavier.png` (rangée au-dessus du clavier simulé), `calculatrice-ipad.png` (touches de 64 px), avec les valeurs lues qui les précèdent (`lu — …`).
- `bash scripts/tests/verifier-e2e.test.sh 2>&1 | tail -3` → `verifier-e2e.test.sh : OK`.
- Suite complète : `cd /home/adminjd/projets/roomboard-wt/oh46-maths && node ~/.claude/scripts/vm/suite-vm.cjs -- bash scripts/verifier.sh --e2e 2>&1 | tail -30` → `verifier.sh : e2e OK` puis `verifier.sh : OK` (essais gardés verts sans réécriture : `c7b-texte-riche`, `og91-texte-fidele`, `instruments`, `oh12-outils-classe` ; Vitest complet ; `zone-s6-banc`).

**Contraintes** (recopiées) : TDD (l'essai est écrit avant d'être vu vert ; chaque `check` vu rouge au moins une fois en le faussant localement, puis rétabli) ; une seule branche, worktree partagé, commit seul ; suites complètes par `suite-vm.cjs` ; commits fichier par fichier (chaque capture nommée), auteur et `Co-Authored-By` ; aucun seuil, délai ou plafond relevé ; aucun test sauté ; aucun mot interdit à l'écran ; ajout en fin de liste dans `verifier.sh` ; captures jamais écrites par `--e2e`.

**Interdits** : pas de `tauri build` ; pas de capture dans `verifier.sh` ; ne pas réécrire les essais existants.

**Étapes**
- [ ] 1. Écrire l'essai (S1 à S6, `--avant`), le jouer sur la construction neuve jusqu'à `OK`.
- [ ] 2. Captures avant puis après ; les relire.
- [ ] 3. Lignes de `verifier.sh` et `verifier-e2e.test.sh` ; `docs/essais/ecrire-les-maths.md`.
- [ ] 4. `verifier.sh --e2e` par `suite-vm.cjs` : `OK`.
- [ ] 5. Commit `test(e2e): maths writing browser check, captures and gesture table`.

**Terminé quand** : `ecrire-les-maths-navigateur : OK`, ≥ 12 captures commitées, `verifier.sh --e2e : OK` (sortie gardée pour la `## Preuve` de la PR). Rapport : `Réutilisation : appelé commun.mjs, gestes.mjs, nettete.mjs`.
