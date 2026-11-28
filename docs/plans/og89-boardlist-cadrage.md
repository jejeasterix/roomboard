# OG89 — flux BoardList : polygone rempli, alignement, format de page, `<path>`, coins arrondis — cadrage

## 1. Demande et gabarit

**Demande** : le flux `BoardList` (module `formats` ↔ page) porte le polygone rempli, l'alignement du texte, le format
de page (paysage 16:9, portrait 9:16), le `<path>` hors du dialecte Notebook (courbes aplaties) et les coins arrondis,
Rust et TS à parité. Le but : que les imports PDF et Office arrivent en objets modifiables fidèles (lot 2 du plan OG58).

**Gabarit** : `courte`, 10 questions sur 10 consommées. Estimation : **6 tâches** (découpage en fin de section 7), donc
pas de passage au gabarit `chantier`.

Mode autonome : aucune question n'est allée à Jérôme. Le plan OG58 lui-même est absent de cette machine, seules les
notes du prototype ont été lues (`~/.cache/tmp/og89-proto/notes-proto.md`).

## 2. Décisions

| # | point | décision | source | réversible ? |
|---|---|---|---|---|
| D1 | Où vit le travail | Le travail se fait dans le module Wasm `formats` (codec, lecteur, écrivain en Rust) et dans la page (codec et placement en TS). Le cœur `crates/roomboard-core` et le module Wasm principal ne changent pas d'un octet. Aucune commande de cœur n'est ajoutée. | brief (« ce qui peut vivre côté TS y vit », plafonds) ; `apps/web/src/app/board-io.ts:6` (« Aucune commande de cœur neuve ») ; `board.rs:933` (DAU1 : `formats` ne parle que le flux plat) ; coffre `0266` (module principal inchangé à l'octet) | oui |
| D2 | Ce que le cœur sait déjà (V) | **Polygone rempli** : oui. C'est une ligne fermée (`shape: line`, `polygon: true`) avec un `fill` (`commands.rs:333`, `style.rs:118`), créée seulement par `ShapeToPolygon` sur une forme existante puis `SetLinePoints`, avec 514 sommets au plus (`linear.rs:25`, `commands.rs:1311`). **Coins arrondis** : oui, `look.roundness = "round"` sur un `rect` (`element.rs:433`), rendu en Bézier par la page avec un rayon fixe min(¼ du petit côté, 32) (`canvas2d.ts:256`, `sketch.ts:25`) ; pas de rayon libre. **Alignement** : `center` et `right` (`element.rs:484`), gauche neutre ; pas de justification. **Format de page** : paysage 1920 × 1080 et portrait 1920 × 3413,33 (`element.rs:17`, `SetPageMode` `commands.rs:47`, `AddPage.mode` `api.ts:65`). Ce qui manque au cœur, hors de ce chantier : rayon libre, justification, Bézier natif, trous, format libre. | code lu | — |
| D3 | Codage du flux | On **ajoute** des codes, et tout flux d'aujourd'hui reste identique à l'octet. **10** = format de la page courante (`10, 1` = portrait, émis seulement pour une page portrait ; absent = paysage). **11** = polygone. **12** = suffixe d'alignement collé aux segments d'un texte (`12, 1` centre, `12, 2` droite ; 0 refusé, jamais émis). Code de forme **4** = rectangle arrondi dans l'op 3. Le code **9** est laissé à `OP_GRID` d'OG70. W1 ne change pas ; un flux témoin **W2** et la **grammaire** des nouveaux codes (§ 5, DA1 : places, valeurs admises, flux acceptés et fautifs) sont communs aux deux langages. | `board.rs:17-24`, `:609` ; `origin/feat/flipchart-grille:crates/roomboard-formats/src/board.rs` (`OP_GRID = 9`) ; brief (parité, essais verts sans réécriture) | oui (aucun flux n'est enregistré) |
| D4 | Modèle Rust | `Item::Polygon { m, color, width, fill: Option<Rgb>, points: Vec<[f32; 2]> }`, 3 sommets au moins, sans répéter le premier point (le lecteur retire le point de fermeture que `flush` et `poly` ajoutent, `read.rs:1395`, `:1661`). `Item::Text` gagne `align: Align` (`Start` neutre, `Center`, `Right`). `ShapeKind::RoundRect` (code 4). `Page` gagne `portrait: bool`. Les littéraux existants reçoivent le champ neutre (édition mécanique). | `board.rs:103`, `:144`, `:184` | oui |
| D5 | Modèle TS | `BoardObject` gagne `{ kind: "polygon"; m; color; width; fill: string \| null; points: readonly number[] }` (x, y à plat), puis `align?: "center" \| "right"` sur un texte, `round?: true` sur un `rect` et `portrait?: true` sur une page. Ces champs sont facultatifs et jamais posés neutres : les littéraux W1 de TS ne changent pas. | `board-list.ts:29-38` | oui |
| D6 | Polygone dans le document | La page enchaîne trois commandes existantes : `AddShape rect` (boîte des points monde, style, `fill`) → `ShapeToPolygon` → `SetLinePoints` (points monde, sans liaison). Si une étape échoue, l'objet est retiré et compté illisible (D8b). Garde-fou de la page (le lecteur Rust ne les émet pas, D9) : moins de 3 sommets distincts ou boîte plate → objet illisible. Toute la pose d'un polygone (réduction comprise) est dans un `try/catch` qui compte un illisible : `buildBoardDocument` n'a qu'un `try/finally` (`board-io.ts:223-250`), une exception y ferait échouer tout l'import. Points mis en monde par `m` et épaisseur × √\|dét\|, comme un trait. | `assemble.mjs:36-41` (« refusees » : 0 sur tous les fichiers, notes-proto) ; `commands.rs:1302-1340` ; `board-io.ts:95-115`, `:187-201` | oui |
| D7 | Polygone de plus de 514 sommets | La page le réduit à 514 sommets au plus par Ramer-Douglas-Peucker **itératif** (pile explicite, jamais de récursion : 1 000 000 de points possibles, `MAX_POINTS`), tolérance partant de 0,25 et doublée tant qu'il reste plus de 514 sommets ; au-delà de la diagonale de la boîte, repli sur un pas régulier. Sans avis. Testé sur environ 200 000 sommets. | `linear.rs:25` (`MAX_INNER_POINTS` 512 + 2 bouts) ; défaut, H2-1 | oui |
| D8 | `<path>` hors Notebook | Il est lu dans les trois dialectes par `path_subpaths` : `C S Q T` aplaties en 8 segments, avis « courbes approchées par des segments » gardé. L'arc `A` reste non lu, avec son avis (M6). | brief ; `usage-c13-lots2-3-cadrage.md:34` (N7, M6) ; `read.rs:1217`, `:1641` | oui |
| D9 | Remplissage lu | Un sous-chemin fermé (`Z`) rempli et un `<polygon>` rempli deviennent un **polygone rempli**. Un rectangle d'axes (`rect_of`) devient un `rect`, pour `<path>` comme aujourd'hui (N7) **et désormais pour `<polygon>`** : même objet qu'un `<rect>` de même style, modifiable comme un rectangle. **Contour dégénéré** (moins de 3 sommets distincts, ou aire nulle, |aire| ≤ 1e-3) : il reste un `Item::Stroke`, comme aujourd'hui (`read.rs:1382-1410`), sans avis, puisqu'aucun fond n'est perdu (`<polygon points="0,0 100,0 200,0" fill="red">`, `M0 0 L100 100 Z` rempli). Un sous-chemin ouvert et un `<polyline>` restent des traits, comme aujourd'hui. Sans contour, le trait prend la couleur du fond, épaisseur 1 (D9 du lot 1). Un chemin rempli à plusieurs sous-chemins devient un groupe. L'avis « remplissage de polygone non lu » disparaît. Un polygone non rempli reste un trait fermé (inchangé). | `read.rs:1382-1459` ; `read.rs:735` (D9) ; H1-4, H2-2 | oui |
| D10 | Alignement lu | `text-align` (et `justification` de SMART, `read.rs:461`) : `center` donne centre ; `right` et `end` donnent droite ; `left`, `start` et vide restent neutres. `justify` et toute autre valeur restent neutres et gardent l'avis « alignement de texte non lu ». Lecture tolérante : valeur ramenée en minuscules ASCII et sans blancs autour (`" Center "` = centre). Un `text-align` posé sur un `tspan` (ou un enfant) et différent de celui de la boîte n'est pas lu (le cœur aligne la boîte entière) : il est **signalé** par le même avis, une fois par texte. | `element.rs:484` ; `read.rs:1468-1475` | oui |
| D11 | Coins arrondis lus | `rx` ou `ry` > 0 sur un `rect` donne `RoundRect`, donc `look.roundness = "round"` à la pose. Le rayon est celui du cœur, pas celui du fichier. L'avis « coins arrondis non lus » disparaît. | `read.rs:1336-1340` ; `canvas2d.ts:256` ; H1-1 | oui |
| D12 | Format de page lu | `.iwb` et `.ubz` : cadre de rapport hauteur/largeur **≥ 1,25** (`viewBox`, sinon `width`/`height`) → portrait ; sinon paysage (16:9, 4:3, carré, copie RoomBoard débordant jusqu'à y ≈ 2 400 inchangés). Le seuil 1,25 laisse passer les vrais portraits (Letter 1,29, A4 1,41, 9:16 1,78) et sépare les pages paysage débordantes. Un `.iwb` n'a qu'un cadre (`write.rs:397-400`) : **toutes ses pages** prennent la même orientation ; un `.ubz` a un cadre par page. `.notebook` : **jamais portrait**, car SMART garde 800 de large et prolonge la page vers le bas (corpus : 31 pages, toutes larges de 800, hauteurs de 600 à 1 105, `History_Ancient_Egypt…` `page3.svg` en 800 × 1 105) ; une page prolongée reste paysage avec débordement visible (H2 de `0304`). Écarté : un seuil unique de 1,5 (l'A4 du prototype, 1,41, ne serait plus portrait, S3 échouerait) ou de 1,4 (coupe entre 1,38 et 1,41, trop fragile). À la pose, `SetPageMode` s'applique à la première page et `AddPage { mode: "portrait" }` aux suivantes. | coffre `0304` (portrait 1920 × 3413,33, débordement visible) ; `read.rs:365` (`frame_of`) ; `write.rs:397-400` ; `pdf2rb.mjs:226` ; corpus `~/telechargements-roomboard/notebook/` ; H1-2 | oui |
| D13 | Export (`boardListOf`) | L'export ne change pas : il n'émet aucun code neuf. L'écrivain Rust sait écrire les nouveaux objets, pour que l'aller-retour Rust soit testé, honnêtement : **`.iwb`** garde le polygone rempli (`<svg:polygon fill>`, sauf un rectangle d'axes, relu en `rect`), les coins (`rx` = rayon du cœur) et l'alignement (`text-align`) ; l'orientation est **celle du fichier** (un cadre unique, haut de 3 413,33 dès qu'une page est portrait), donc toutes les pages sont relues portrait. **`.ubz`** garde polygone, coins et orientation par page, et perd l'alignement (HTML de Qt, H2-9). `canon` de `board_roundtrip.rs` ramène, pour `.iwb`, l'orientation de chaque page à celle du fichier et, pour `.ubz`, l'alignement au neutre ; W2 fait l'aller-retour sous ces deux règles. | brief (imports) ; `board-io.ts:262-341` ; PR #85 touche `boardListOf` ; H2-4 | oui |
| D14 | Tolérance U3 | Aucun champ neuf n'entre dans `.roomboard` : la ligne fermée, `look` et `mode` existent déjà. Une valeur inconnue d'un `.iwb` devient neutre, avec un avis ; un chemin illisible reste « objet illisible ». | `usage-cadrage.md:56` (U3) ; coffre `0304` | — |
| D15 | Interface | **Aucun élément d'interface ne change.** Le format de page vient du fichier, aucun choix n'est montré. Cibles tactiles et clavier : sans objet. | brief | — |
| D16 | CLI (D15 du profil) | Notes de `FORMAT_LOTS` pour `.iwb`, `.ubz` et `.notebook`. Nouvelle fabrique `iwbChemins()`, un cas dans `cli-essai.mjs`, les tests de la CLI. La CLI lit par `board-convert.ts`, comme la page : aucune commande neuve. | `.claude/chantier.md` § CLI ; `apps/cli/src/formats.ts:63-65` ; `scripts/essais/cli-essai.mjs:187-207` | oui |
| D17 | Preuve « un `.iwb` s'ouvre à l'identique » | **Prémisse démentie** : l'empreinte S6 ne lit aucun `.iwb`. C'est le `fill` d'un pot sur des traits du cœur, et elle ne bouge pas puisque le cœur reste intact. La preuve devient : SHA-256 du flux (`ops`, `texts`, avis) des 55 `.iwb` de `~/telechargements-roomboard/iwb/` et des 6 `.notebook` de `~/telechargements-roomboard/notebook/`, avant et après, plus deux copies RoomBoard (S4). L'écart doit se limiter aux fichiers qui portent un polygone rempli, un `rx` ou un alignement, chacun expliqué. Les fichiers fabriqués de `cli-essai` gardent leurs comptes d'objets. | `zone-s6-banc.test.ts:46-114` ; `docs/essais/c13-fidelite-iwb.md:6` ; relevé du corpus (§ 3, termes cherchés) | — |
| D18 | Critère du prototype | `assemble.mjs` ne sert plus au **PDF**. Une copie de `pdf2rb.mjs` écrit `<svg:polygon fill>`, `text-align` et le cadre de page, puis `roomboard convert` donne le même état que `--complement` + `assemble.mjs`. Les tableaux PPTX (`ImportTable`, `odp2rb.mjs:170`) ne passent pas par le flux et gardent `assemble.mjs` (hors périmètre). | `assemble.mjs:20-42` ; `pdf2rb.mjs:126-131`, `:217-226` | oui |
| D19 | Dépendances | Aucune dépendance nouvelle. L'aplatissement existe déjà (`read.rs:1633`) et la réduction est écrite à la main en TS. Aucune licence GPL, LGPL ou AGPL n'entre. | brief | — |
| D20 | Taille Wasm | Ajouts dans `formats` seulement, estimés à moins de 10 Ko (marge de 350 013 o). Module principal : 0 o, marge de 154 611 o, inchangée, loin du seuil de 40 Ko. `opt-level` ne change pas. | brief ; `scripts/verifier.sh:69`, `:82` ; `crates/roomboard-wasm/Cargo.toml` (sans `roomboard-formats`) | oui |

## 3. Carte d'impact

Le profil n'a pas de ligne « Surfaces d'impact » : les rubriques viennent du graphe (`affected decodeBoardList`,
`affected buildBoardDocument`) et de la recherche texte. Le graphe est présent et frais (2026-11-28 13:50).

### Lecture des fichiers (Rust, module `formats`)

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `crates/roomboard-formats/src/board/read.rs:1217` (`element`) | oui | `"path"` lu dans tous les dialectes | V |
| `read.rs:1382` (`poly`) | oui | `<polygon>` rempli → `Item::Polygon`, rectangle d'axes → `rect`, dégénéré → trait (D9) | V |
| `read.rs:1413` (`path`) | oui | sous-chemin fermé rempli → `Item::Polygon` | V |
| `read.rs:1461` (`text`) | oui | `align` posé, avis gardé pour `justify` | V |
| `read.rs:1296` (`rect`) | oui | `rx`/`ry` > 0 → `RoundRect` | V |
| `read.rs:365` (`frame_of`), `:1134` (`page`) | oui | `portrait` si rapport ≥ 1,25 hors Notebook (D12) | V |
| `read.rs:897` (`collect`) | oui | `text-align` d'un `tspan` signalé (D10) | V |
| `read.rs:33-160` (`Sort`, libellés) | oui | `Rounded` et `PolygonFill` retirés (clippy `-D warnings` refuse les variantes mortes) | V |
| `read.rs:559` (`finite`), `:1082` (`leaves`) | oui | nouveau bras `Polygon` | V |
| `crates/roomboard-formats/src/flipchart/read.rs` | oui (mécanique) | littéraux `Item::Text` : `align: Align::Start` | V |

### Flux (codec Rust et TS)

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `crates/roomboard-formats/src/board.rs:17-24`, `:103`, `:144`, `:184` | oui | codes 10 à 12, forme 4, `Polygon`, `align`, `portrait` | V |
| `board.rs:251` (`Encoder`), `:373` (`encode`), `:534` (`text`), `:599` (`parse`) | oui | codage et contrôle des nouveaux codes ; `int(8)` passe à `int(11)` | V |
| `board.rs:665` (`fixtures`) | oui | W2 ajouté, W1 intact | V |
| `apps/web/src/platform/board-list.ts:17-38`, `:54`, `:181`, `:245` | oui | même extension côté TS | V |

### Pose dans le document (page)

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/app/board-io.ts:154` (`place`) | oui | bras `polygon`, `look` du texte (`textAlign`) et du `rect` (`roundness`) | V |
| `board-io.ts:223` (`buildBoardDocument`) | oui | `SetPageMode` / `AddPage.mode` portrait | V |
| `board-io.ts:344` (`outsideFrame`) | oui | bras `polygon`, exigé par le `switch` exhaustif | V |
| `apps/web/src/app/board-files.ts:125` (`countObjects`) | non | un polygone compte 1 (cas par défaut) | V |
| `apps/web/src/platform/olf-read.ts` | non | produit des objets existants, inchangé | V |

### Écriture d'une copie

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `crates/roomboard-formats/src/board/write.rs:89` (`bottom`), `:111` (`frame_height`), `:233` (`item`) | oui | écrire `Polygon`, `RoundRect`, `text-align`, portrait (D13) | V |
| `board-io.ts:262-341` (`objectOf`, `boardListOf`) | non | export inchangé (D13) | V |

### Cœur, rendu, Wasm

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `crates/roomboard-core/**`, `crates/roomboard-wasm/**` | non | D1 ; module principal identique à l'octet | V |
| `crates/roomboard-formats-wasm/src/lib.rs:194` | non | passe `BoardList` tel quel | V |
| `apps/web/src/engine/render/canvas2d.ts:256`, `:679` | non | rend déjà coins arrondis, polygone, alignement | V |

### CLI et essais

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/cli/src/formats.ts:63-65` | oui | notes des trois formats (D16) | V |
| `scripts/essais/fabriques/tableaux.mjs` | oui | `iwbChemins()` : SVG brut fabriqué (D17) | V |
| `scripts/essais/cli-essai.mjs:187-207` | oui | cas `chemins.iwb` : polygones remplis, alignement, coins, portrait | V |

### Tests

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `read.rs` tests : `not_read_kinds_become_warnings_per_page` (:2146), `text_align_other_than_start_is_said` (:2291), `path_closed_non_rect_fill_warns_polygon_fill` (:2597), `iwb_path_stays_a_warning` (:2698), `notebook_justification_is_text_align` (:2766), `notebook_dialect_checks_follow_ubz_background_not_pressure` (:2729 : le groupe de deux `polygon` d'axes devient deux `rect` remplis, sans avis) | oui | ils figent l'ancien comportement de la zone : on les met à jour, pas de réécriture de fond | V |
| `board.rs` tests W1, `bad_streams_are_bad_list`, `board_module_speaks_only_the_flat_stream` | non | restent verts ; W2 et ses flux fautifs ajoutés | V |
| `crates/roomboard-formats/tests/board_roundtrip.rs` | oui | littéraux ; `canon` : orientation du fichier en `.iwb`, alignement neutre en `.ubz` (D13) ; aller-retour W2 | V |
| `apps/web/src/app/board-io.test.ts:84-96`, `:317-320` | non | W1 et avis d'export `closedFill` restent verts | V |
| `apps/web/src/platform/board-list.test.ts` | oui | parité W2 (ajout) | V |
| `apps/web/src/engine/zone-s6-banc.test.ts:107` | non | empreinte S6 à garder verte (cœur intact) | V |

### Docs

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `docs/plans/usage-c13-lot1-svg-iwb-ubz-PLAN.md:69-86` | oui | table des codes du flux (pointée par `board.rs:4`, `board-list.ts:5`) | V |
| `docs/essais/og89-boardlist.md` | oui (neuf) | corpus avant/après, prototype, tailles | S |

### Effets de bord sur l'existant

- Un `<path>` de `.iwb` ou `.ubz` est lu au lieu d'être compté « objet d'un type non lu ». Test : `iwb_path_stays_a_warning`, renommé `iwb_and_ubz_paths_are_read`.
- Un `<polygon>` rempli (le fond noir par défaut de SVG compris) devient un polygone rempli au lieu d'un trait fermé averti, dans les trois dialectes. Les traits à pression d'OpenBoard (groupe de `polygon`, `pressure_stroke`) ne changent pas. Tests : `not_read_kinds_become_warnings_per_page` (mis à jour) et le test de pression `.ubz` existant, gardé vert.
- Un chemin SMART fermé et rempli devient un polygone rempli. Test : `path_closed_non_rect_fill_warns_polygon_fill`, renommé `path_closed_non_rect_fill_is_a_filled_polygon`. Corpus : 142 chemins fermés remplis, dont 121 dans `Maths_Introducing_Probability` (94 avis en page 5, `docs/essais/c13-fidelite-lots2-3.md:17`).
- Un `<polygon>` d'axes devient un `rect` rempli. Test : `notebook_dialect_checks_follow_ubz_background_not_pressure` (mis à jour) ; en `.ubz`, `pressure_stroke` passe avant et ne change pas.
- Un contour rempli dégénéré reste un trait, mais perd l'avis « remplissage de polygone non lu » (rien n'est perdu). Test : nouveau `degenerate_filled_polygon_stays_a_stroke`.
- `text-align` et `justification` center ou right sont lus. Tests : `text_align_other_than_start_is_said` (garde l'avis pour `justify`) et `notebook_justification_is_text_align`.
- `rx`/`ry` donnent des coins arrondis au rayon du cœur. Test : `not_read_kinds_become_warnings_per_page` et un nouveau test `rounded_rect_is_read`.
- Un cadre `.iwb` ou `.ubz` de rapport ≥ 1,25 ouvre des pages portrait ; en `.iwb`, toutes les pages. Aucun fichier du corpus n'est concerné ; une copie RoomBoard débordant au-delà de y ≈ 2 400 l'est (S4). Tests : nouveaux `tall_frame_gives_portrait_pages`, `notebook_tall_page_stays_landscape` (800 × 1 105), et côté page `board-io.test.ts` « page portrait posée par SetPageMode ».
- `justification="center"` est lu dans 3 `.notebook` du corpus (`History_Romans_Mosaics`, `Maths_Introducing_Probability`, `Maths_Shape_behind_the_box`). Preuve : S4.
- Un polygone rempli coûte trois commandes au lieu d'une à l'import, sur un document jetable sans historique. Durée relevée en S4.
- Une dizaine des 55 `.iwb` du corpus s'ouvrent autrement, comme voulu (polygones remplis, coins, alignements). Preuve : S4.

### Chantiers en cours

- **OG70** `feat/flipchart-grille` (worktree `/home/adminjd/.cache/tmp/og70-wt`, poussé le 2026-11-28, sans PR, `board.rs` modifié non commité) touche `board.rs`, `read.rs`, `write.rs`, `flipchart/read.rs`, `board-list.ts`, `board-io.ts`, `board-io.test.ts`, `board_roundtrip.rs` et la table des codes. **Conflit certain** sur le code 9 (pris par OG70 : nos codes partent de 10), le champ ajouté à `Page`, la ligne `int(8)`, les littéraux de `Page` et la table des codes. Le premier fusionné impose un rebase à l'autre.
- **PR #85** `feat/personnalisation-2-outils-lot2b` (worktree `roomboard-wt/personnalisation-2-outils-lot2b`) touche `board-io.ts` (`boardListOf`, export, hors de notre zone), `board-io.test.ts` et `cli-essai.mjs`.
- `feat/personnalisation-2-outils-m4` (worktree `roomboard-wt/personnalisation-2-outils-m4`, sans PR) touche `board-io.ts`, `board-io.test.ts` et `cli-essai.mjs`.
- **PR #82** `fix/og45-profile-depth` (worktree `~/.cache/tmp/og45-wt`) touche `cli-essai.mjs`.
- PR #84 et #86 : aucun fichier commun.

### Termes cherchés

- Graphe : `graphify affected "decodeBoardList"`, `graphify affected "buildBoardDocument"` (`--graph ~/.cache/graphes/roomboard/graphify-out/graph.json`).
- Texte (`git grep`, `grep -rn`) : `polygon` et `polygon:` dans `crates/roomboard-core/src` ; `text_align|TextAlign` ; `PageMode|page_mode|Portrait` ; `radius|rounded|corner|arrondi` ; `roundness|roundRect` dans `apps/web/src` ; `MAX_INNER_POINTS` ; `douglas|simplif|decimat|ramer` ; `PolygonFill|remplissage de polygone|Rounded|TextAlign|alignement|type non lu` dans `read.rs` ; `Item::Text {`, `Item::Shape {`, `Item::Stroke {`, `Page {`, `Page::default` (nombre de littéraux) ; `BoardObject|decodeBoardList|BoardListPage` dans `apps/` ; `closedFill|exporté sans fond|textAlign|roundness` dans les tests et les essais ; `FORMAT_LOTS` ; `iwb` dans `scripts/essais`, `apps/cli/src` ; `rx=|<path|polygon|text-align|viewbox` dans `scripts/essais/fabriques/tableaux.mjs` ; `U3`, `F1`, `F2`, `M6` dans `docs/plans` ; `1572864|3145728` ; `tiger|tigre|\.svg$` dans `git ls-files` (aucun tigre au dépôt).
- Corpus : `<svg:path|<path`, `<svg:polygon` non `fill="none"`, ` rx="[1-9]`, `text-align` non `left|start`, `viewbox` sur les 55 fichiers de `~/telechargements-roomboard/iwb/` ; `width|height|viewBox` du `<svg>`, `justification=`, `text-align`, `<rect … rx` sur chaque `pageN.svg` des 6 `.notebook` (`unzip -p`). Résultat (relevé grossier par `grep`, à préciser par S4) : aucun `path`, aucun cadre plus haut que large, 11 fichiers avec polygone rempli, `rx` ou alignement.
- Branches : `git diff --name-only origin/main...<branche>` sur les fichiers de la zone, pour chaque `origin/*` ; `git worktree list` ; `gh pr list --state open`.
- Coffre : `chercher.js` « RoomBoard BoardList import PDF objets modifiables », « OG58 import PDF modifiable prototype pdf2rb », « piège lecteur iwb path flux BoardList parité Rust TS ». Notes lues : `0266`, `0304`.

### Modules à réutiliser ou à étendre

| besoin du chantier | module existant | interface appelée ou étendue | décision |
|---|---|---|---|
| Aplatir les Bézier d'un `d` | `read.rs:1641` (`path_subpaths`), `:1633` (`flatten`) | `path_subpaths(d: &str) -> Option<PathRead>` | réutiliser |
| Lire `<path>` hors Notebook | `read.rs:1413` (`State::path`) | même méthode ; garde `if self.dialect == Dialect::Notebook` retirée en `:1217` | étendre |
| Rectangle d'axes d'un contour | `board.rs:207` (`rect_of`) | `rect_of(&[[f32; 2]]) -> Option<[f32; 4]>` | réutiliser |
| Fond et contour SVG | `read.rs:720` (`fill_of`), `:736` (`outline`) | inchangées | réutiliser |
| Cadre → portrait | `read.rs:365` (`frame_of`, `Frame`) | `Frame::portrait(&self, dialect: Dialect) -> bool { dialect != Dialect::Notebook && self.h >= PORTRAIT_RATIO * self.w }`, `PORTRAIT_RATIO = 1.25` | étendre |
| Codage et contrôle du flux | `board.rs:251` (`Encoder::item`), `:599` (`parse`), curseur | nouveaux bras ; curseur réutilisé (le constat ouvert `board.rs:358`, curseur doublé avec `pdf.rs`, ne s'aggrave pas) | étendre |
| Codec TS | `board-list.ts:54` (`Cursor`), `:181`, `:245` | `decodeBoardList`, `encodeBoardList` : signatures inchangées | étendre |
| Pose d'un objet | `board-io.ts:154` (`place`), `:103` (`placed`), `:95` (`run`) | bras `polygon`, sous `try/catch` qui compte un illisible | étendre |
| Polygone rempli dans le cœur | `ShapeToPolygon` (`commands.rs:333`), `SetLinePoints` (`:319`), `AddShape` | commandes `api.ts:79-100` | réutiliser |
| Coins arrondis | `look.roundness` (`element.rs:433`, `look.ts:14`) | `AddShape.look = { roundness: "round" }` | réutiliser |
| Alignement | `look.textAlign` (`element.rs:448`, `look.ts:21`) | `SetText.look = { textAlign }` (boîte neuve, `api.ts:117`) | réutiliser |
| Format de page | `SetPageMode`, `AddPage.mode` (`api.ts:65-67`) | commandes existantes | réutiliser |
| Réduire un polygone à 514 sommets | aucun : `simplify` (`linear.rs:441`) ne retire que les points confondus ou alignés sur un axe, il est privé et vit dans le module principal | `reducePolygon(points: readonly number[], max: number): number[]`, fonction privée de `board-io.ts` (x, y à plat, premier sommet gardé, Ramer-Douglas-Peucker itératif à pile explicite, tolérance doublée à partir de 0,25 jusqu'à `≤ max`, repli sur un pas régulier ; ne lève jamais) ; termes cherchés sans résultat : `douglas`, `simplif`, `decimat`, `ramer` | nouveau module (fonction) |
| Fabrique d'essai | `scripts/essais/fabriques/tableaux.mjs` (`iwbRaw3`, `IWB_HEAD`) | `iwbChemins(): string` (SVG brut, cadre 600 × 1000) | étendre |
| Notes de formats | `apps/cli/src/formats.ts:63-65` (`branched`) | chaîne de note ajoutée | étendre |

## 4. Hypothèses à revoir

**Niveau 1 : visibles des utilisateurs ou difficiles à défaire**

- **H1-1** : le rayon des coins arrondis est celui du cœur (min(¼ du petit côté, 32)), pas le `rx` du fichier. Un rayon
  libre demande un champ dans le cœur, donc un changement du module principal. Repli : garder l'avis « coins arrondis non lus ».
- **H1-2** : la règle portrait est « rapport ≥ 1,25, jamais en `.notebook` ». Un `.iwb` ainsi cadré s'ouvre **toutes
  pages** en portrait (un seul cadre par fichier) ; c'est aussi le cas d'une copie RoomBoard dont un objet descend
  sous y ≈ 2 400 (cadre 1 920 × 2 400). Un `.ubz` change page par page. Une page SMART prolongée (800 × 1 105) reste
  paysage, contenu débordant visible. Aucun fichier du corpus n'est concerné. Autres choix : seuil unique de 1,5 (perd
  l'A4) ou `h > 1,05 w` comme `pdf2rb.mjs:226` (fait passer en portrait les copies et pages prolongées).
- **H1-3** : les fichiers existants qui portent un polygone rempli, un `rx` ou un alignement s'ouvrent autrement : plus
  fidèles, mais différents (environ 11 `.iwb` sur 55 ; 3 `.notebook` sur 6 pour l'alignement, 142 chemins remplis).
  C'est l'objet du chantier ; l'écart est listé par S4.
- **H1-4** : un chemin rempli à plusieurs contours devient un groupe de polygones pleins : un trou est rempli (un « O »
  devient un disque). Le cœur n'a pas de trou.

**Niveau 2**

- **H2-1** : un polygone de plus de 514 sommets est réduit par Ramer-Douglas-Peucker itératif, sans avis.
- **H2-10** : un `<polygon>` d'axes devient un `rect` (comme `<path>`), et un contour rempli dégénéré reste un trait sans
  avis.
- **H2-11** : un `text-align` de `tspan` différent de celui de la boîte est signalé, pas lu ; valeurs lues sans casse ni
  blancs autour.
- **H2-2** : un sous-chemin ouvert et un `<polyline>` ne sont jamais remplis, alors que SVG les remplirait. Cela garde
  le comportement actuel et évite des traits SMART noircis par le fond noir par défaut.
- **H2-3** : l'arc `A` reste non lu (M6). Il peut venir dans un lot suivant ; aucun PDF n'en produit (pdf.js rend des
  Bézier).
- **H2-4** : l'export ne change pas. Une copie `.iwb` ou `.ubz` garde l'avis « losange ou forme libre rempli exporté
  sans fond » et n'écrit ni alignement, ni coins, ni portrait. L'écrivain Rust sait déjà les écrire : il suffira d'un
  chantier court sur `boardListOf`.
- **H2-5** : `text-anchor` d'un `<text>` n'est pas lu (inchangé).
- **H2-6** : l'avis « courbes approchées par des segments » vaut aussi pour `.iwb` et `.ubz`.
- **H2-7** : nos codes vont de 10 à 12, après le 9 d'OG70 ; si OG70 est abandonné, le 9 reste libre.
- **H2-8** : un polygone sans contour prend un trait de la couleur du fond, épaisseur 1. La forme gagne 0,5 unité de
  bord.
- **H2-9** : en `.ubz`, l'écrivain ignore l'alignement (texte en HTML de Qt). C'est un chemin mort tant que l'export ne
  l'émet pas.
- **H2-12** (ajoutée par le plan) : en `.ubz`, l'écrivain écrit un polygone en `<path d="M… L… Z">` fermé, pas en
  `<polygon>`, car un `g` de `polygon` à 4 sommets serait relu comme trait à pression (`pressure_stroke`,
  `read.rs:980`). RoomBoard le relit en polygone rempli ; **OpenBoard lit-il `<path>` ?** Non vérifié. À vérifier avant
  le chantier `boardListOf` (H2-4), qui rendra ce chemin vivant ; repli : `<polygon>` hors d'un groupe de
  quadrilatères.

## 5. Décisions d'architecture

**DA1 — Codes ajoutés au flux, jamais modifiés**
Contexte : le flux est contrôlé à l'identique en Rust et en TS (W1) ; OG70 ajoute le code 9 en parallèle.
Décision : codes 10 (format, après 1), 11 (polygone), 12 (suffixe d'alignement d'un texte), forme 4 (rectangle arrondi) ; un objet neutre s'écrit comme aujourd'hui. **W2** = `ops` `[1, 10, 1, 11, 1,0,0,1,0,0, 0,0,0, 1, 1, 255,0,0, 3, 0,0, 100,0, 50,80, 3, 4, 1,0,0,1,0,0, 10,10,110,60, 0,0,255, 2, 0, 0,0,0, 5, 1,0,0,1,0,0, 0,100,200,40, 24, 0,0,0, 1, 0, 0, 0, -1,-1,-1, -1, 12, 1, 5, 1,0,0,1,0,0, 0,200,200,40, 24, 0,0,0, 1, 1, 0, 0, -1,-1,-1, -1, 12, 2, 1]`, `texts` `["Titre", "Droite"]` : page 1 portrait (polygone rouge à contour noir, rectangle arrondi bleu sans fond, texte centré, texte à droite), page 2 paysage vide. **Grammaire** (identique en Rust et en TS ; codes de tête admis : 1 à 8, 10, 11, et 9 une fois OG70 fusionné ; 12 n'est jamais un code de tête) :
- `10, v` : seulement **juste après** `1`, une fois par page ; `v` = 1 seul (le paysage est l'absence). L'encodeur l'écrit avant `2` (fond) et `9` (grille).
- `11, m×6, r, g, b, épaisseur, aFond (0/1), fr, fg, fb, n, puis n paires x, y` : `n` de **3** à `MAX_POINTS` ; le flux ne contrôle ni sommets distincts ni aire (garde-fou de la page, D6).
- `12, a` : seulement **juste après le dernier segment** d'un op 5, une fois ; `a` = 1 (centre) ou 2 (droite). Lu par le décodeur du texte, qui regarde le nombre suivant.
- forme `4` : rectangle arrondi, même suite de nombres qu'un rectangle.

Acceptés : W2 ; `[1, 10, 1, 2, 0,0,0]` ; un op 5 à 0 segment suivi de `12, 1` (la page l'ignore, contenu vide).
Fautifs (`BadList`) : `[10, 1]` (avant toute page) ; `[1, 2, 0,0,0, 10, 1]` et `[1, 3…, 10, 1]` (pas juste après `1`) ; `[1, 10, 1, 10, 1]` (deux fois) ; `[1, 10, 0]` et `[1, 10, 2]` ; `[1, 12, 1]`, `12` après un `8` ou après une forme (code de tête inconnu) ; `5…, 12, 1, 12, 2` (deux suffixes) ; `5…, 12, 0` et `5…, 12, 3` ; une forme de code 5 ; un polygone de 0, 1 ou 2 sommets ; un polygone de `MAX_POINTS + 1` sommets.
Conséquences : W1 et tout flux existant restent identiques à l'octet ; T1 (Rust) et T2 (TS) travaillent en parallèle sur ce contrat et jouent chacun la même liste de flux acceptés et fautifs ; conflit textuel prévisible avec OG70 (`int(8)`, `Page`).

**DA2 — Polygone posé par trois commandes existantes, côté page**
Contexte : le cœur sait garder et dessiner un polygone rempli, mais seulement par conversion d'une forme.
Décision : `AddShape rect` → `ShapeToPolygon` → `SetLinePoints` dans `place()`, sur le document jetable ; pas de commande `AddPolygon`.
Conséquences : 0 o dans le module principal ; trois commandes par polygone, sans historique gardé ; borne de 514 sommets tenue par `reducePolygon` ; repli : une commande du cœur plus tard, sans toucher au flux.

**DA3 — Format de page déduit du cadre**
Contexte : IWB/CFF ne porte aucune orientation ; seul le cadre (`viewBox`) la dit.
Décision : rapport ≥ 1,25 hors `.notebook` → `Page.portrait` ; `10, 1` dans le flux ; `SetPageMode` à la pose ; pas d'attribut propre à RoomBoard.
Conséquences : le `.iwb` du prototype (A4, 1,41) porte son portrait sans complément, et le futur import PDF (lot 3) écrira `10, 1` lui-même en TS ; en `.iwb` toutes les pages suivent le cadre unique ; une copie très débordante change de mode (H1-2) ; repli : la règle tient dans `Frame::portrait`.

## 6. Scénarios d'acceptation

- **S1 — parité du flux** : `cargo test -p roomboard-formats board::` puis `pnpm --filter @roomboard/web exec vitest run src/platform/board-list.test.ts src/app/board-io.test.ts`. Attendu : W1 et W2 décodés et recodés à l'identique dans les deux langages ; les flux fautifs de DA1 refusés par « liste de tableau invalide : » ; `bad_streams_are_bad_list` vert.
- **S2 — SVG à `<path>` en dialecte iwb** (aucun tigre au dépôt : fabrique `iwbChemins()`, cadre 600 × 1000, quatre chemins `C`/`Q` fermés et remplis, un chemin ouvert, un `rect rx`, un `textarea text-align="center"`) : écrire le fichier dans `/tmp/og89/chemins.iwb`, puis `node apps/cli/dist/roomboard.mjs convert /tmp/og89/chemins.iwb /tmp/og89/chemins.roomboard && node apps/cli/dist/roomboard.mjs state /tmp/og89/chemins.roomboard`. Attendu : page en mode portrait (hauteur 3413,33) ; quatre éléments `shape: line, polygon: true` avec `fill` ; un trait ouvert ; un `rect` avec `look.roundness: "round"` ; un texte avec `look.textAlign: "center"` ; avis « courbes approchées par des segments », sans « type non lu » ni « remplissage de polygone non lu ». Même cas joué par `node scripts/essais/cli-essai.mjs` (sortie `CLI : OK`).
- **S3 — prototype OG58 sans `assemble.mjs`** : copier `~/.cache/tmp/og89-proto/` dans `~/.cache/tmp/og89-proto-T6/`, puis faire écrire à `pdf2rb.mjs` `<svg:polygon fill>` pour tout chemin rempli, `text-align` sur les boîtes centrées ou à droite, le cadre de la page. Jouer `node pdf2rb.mjs diapos.pdf out/diapos.iwb` puis `roomboard convert out/diapos.iwb out/diapos.roomboard`, et comparer `state` à celui de `--complement` + `assemble.mjs` (même fichier, même page) : mêmes sortes, `fill`, `textAlign` et mode de page, ordre d'empilement compris. Idem pour `riche.pdf` (page A4 → portrait).
- **S4 — les fichiers existants s'ouvrent à l'identique hors des objets visés** : un exemple Cargo temporaire, hors dépôt, lit avec `read_svg` (comme `docs/essais/c13-fidelite-iwb.md` et `c13-fidelite-lots2-3.md`) les 55 `.iwb` de `~/telechargements-roomboard/iwb/` et les pages des 6 `.notebook` de `~/telechargements-roomboard/notebook/`, sur `origin/main` et sur la tête. Attendu : SHA-256 de `ops`, `texts` et avis égal pour tout fichier sans polygone rempli, `rx` ni alignement ; pour les autres, écart limité à ces objets et à leurs avis retirés (dont les 94 de la page 5 de `Maths_Introducing_Probability`), listé fichier par fichier dans `docs/essais/og89-boardlist.md` ; la page 800 × 1 105 de `History_Ancient_Egypt…` reste paysage. Deux copies RoomBoard (`roomboard export` d'un document à un rectangle posé à y = 2 000, puis à y = 3 000, `convert` de chaque copie) : la première relue en paysage, la seconde en portrait sur toutes ses pages. `zone-s6-banc.test.ts` vert, hash `07661146…` inchangé.
- **S5 — suite complète et tailles** : `scripts/verifier.sh --e2e` affiche `OK` ; le module principal mesure exactement 1 418 253 o ; `formats` reste sous 3 145 728 o, avec sa taille relevée ; `node apps/cli/dist/roomboard.mjs formats` montre les nouvelles notes de `.iwb`, `.ubz` et `.notebook`.

## 7. Hors périmètre

- Export enrichi (`boardListOf` qui émettrait polygone rempli, coins, alignement, portrait) : H2-4.
- Tableaux dans le flux (`ImportTable` du PPTX), fond de case : `assemble.mjs` reste pour `odp2rb.mjs`.
- L'import PDF en objets lui-même (module `pdf-objects` dans un Worker, choix « fond » ou « objets » au dépôt) : lot 3 d'OG58.
- Dans le cœur : rayon libre, justification, interligne et espacement de paragraphe, polices incluses, Bézier natif, trous, dégradés, format libre (A4).
- Arc `A` (M6), `text-anchor`, remplissage implicite des sous-chemins ouverts.
- Lecteurs `.flipchart` (Rust) et `.olf` (TS) : ils ne produisent pas d'objet neuf.
- Fichiers d'autres dépôts : aucun.

**Découpage indicatif (6 tâches)**

| tâche | contenu | fichiers | dépend de | parallèle avec |
|---|---|---|---|---|
| T1 | Codec et modèle Rust, grammaire DA1, écrivain, `canon` et aller-retour W2 | `crates/roomboard-formats/src/board.rs`, `board/write.rs` ; littéraux dans `board/read.rs`, `flipchart/read.rs`, `tests/board_roundtrip.rs` | — | T2 |
| T2 | Codec TS, grammaire DA1, W2 | `apps/web/src/platform/board-list.ts`, `board-list.test.ts` | — | T1 |
| T3 | Lecteur Rust : `path`, polygone (rect d'axes, dégénéré), alignement (casse, `tspan`), `rx`, portrait ≥ 1,25 hors Notebook ; tests mis à jour | `crates/roomboard-formats/src/board/read.rs` | T1 | T4 |
| T4 | Pose côté page : `polygon` sous `try/catch`, `look`, portrait, `reducePolygon` itératif (test à environ 200 000 sommets) | `apps/web/src/app/board-io.ts`, `board-io.test.ts` | T2 | T3 |
| T5 | CLI (D15) et docs | `apps/cli/src/formats.ts` (+ tests de la CLI), `scripts/essais/fabriques/tableaux.mjs`, `scripts/essais/cli-essai.mjs`, `docs/plans/usage-c13-lot1-svg-iwb-ubz-PLAN.md` | T3, T4 | — |
| T6 | Preuves S3, S4, S5 | `docs/essais/og89-boardlist.md` ; copies hors dépôt | T5 | — |

## 8. Portes immédiates

Aucune.
