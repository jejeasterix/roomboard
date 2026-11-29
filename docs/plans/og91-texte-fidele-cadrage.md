# Cadrage — OG91 « Texte fidèle dans le cœur » (lot 3 de l'étude OG58)

## 1. Demande et gabarit

**Demande** : chaque texte de RoomBoard porte un interligne (multiple de la taille), un espace avant et après ses
paragraphes, et peut être justifié ; l'écran, la zone de saisie et l'export PDF suivent ces valeurs, et l'import PDF
modifiable les remplit pour que tracemonkey s'ouvre en paragraphes sans chevauchement (SSIM ≥ 0,72).

**Gabarit** : `chantier` (40 questions au plus ; 34 tranchées). Budget du brief : environ 6 h plan et exécution compris,
interligne et espacement d'abord, justifié ensuite ; 10 tâches visées (section 3, liste des modules, et § 5).

Paroles de Jérôme retenues (brief OG91, mot pour mot) : « L'objectif c'est d'avoir des import le plus fidéle possibles et
de permettre l'édition. » ; « L'ensemble de nos actions doit toujours prendre en compte l'utlisation tactile first et
clavier second » ; « Oui garde l'interdit, je répète que le vocabulaire doit être explicite pour tout utilisateur ».

## 2. Décisions

| # | point | décision | source | réversible ? |
|---|---|---|---|---|
| D1 | Prérequis | OG89 (flux BoardList), OG90 et OG99 (PDF modifiable) sont dans la base `253675b1` ; on y branche, on ne réécrit pas leur zone. | `docs/sessions/og91-texte-fidele-etat.md` (« Pièges trouvés ») ; `git log` (67b9d2af, PR #109) ; brief point 7 | — |
| D2 | Où vivent les trois valeurs | Dans l'aspect (`Look`) de l'élément texte, comme `textAlign` : clés `lineHeight`, `spaceBefore`, `spaceAfter` du `Y.Map`, posées par `SetStyle` (multi-sélection, valeur mixte, une étape, neutre retiré) et par `SetText.look` à la création. Pas dans `TextData`. | `element.rs:449-451` (`text_align` dans `Look`), `style.rs:185-188` ; DA1 | moyen (format de fichier) : DA1 |
| D3 | Unité | `lineHeight` : multiple de la taille de la ligne (règle actuelle : plus grande taille de la ligne × 1,25, `text-layout.ts:247`). `spaceBefore`, `spaceAfter` : multiples de la taille de l'élément (`size`). Un texte agrandi ou dont la taille change garde ses proportions. | brief (« multiple de la taille ») ; `text-layout.ts:239-248` | oui (lecture) |
| D4 | Neutres | Interligne 1,25 (`TEXT_LINE_HEIGHT`), espaces 0 : jamais écrits (une valeur égale au neutre retire la clé). Un fichier ancien n'a aucune des trois clés : il s'ouvre à l'identique (U3). | `element.rs:422-424` (DA-5 : « un neutre n'est jamais écrit ») ; `text-layout.ts:13` | — |
| D5 | Domaines | `lineHeight` fini dans [0,5 ; 4] ; `spaceBefore`, `spaceAfter` finis dans [0 ; 10], 0 étant le neutre (il retire la clé, D4). Constantes définies une seule fois en TS, dans `core/look.ts` (`LINE_HEIGHT_MIN` 0,5, `LINE_HEIGHT_MAX` 4, `LINE_HEIGHT_NEUTRAL` 1,25, `SPACE_MAX` 10), importables par le Worker ; une fois en Rust, dans `element.rs`. Hors domaine à l'écriture (`SetStyle`, création) : « style invalide » (`BadStyle`), rien d'écrit, comme l'opacité. Cas du contrat joués sur les deux cœurs : `spaceAfter: 0` retire la clé, `spaceAfter: 10.01` et `lineHeight: 0.49` refusés, `lineHeight: 1.25` retire la clé. À la lecture : neutre, la valeur reste dans le `Y.Map`, jamais réécrite (G12). | `wasm/src/lib.rs:118-127` (opacité hors bornes → `BadStyle`) ; `element.rs:614-640` (`read_look` assaini) | oui (élargir) ; H2-1 |
| D6 | Justifié | `justify` entre dans `TEXT_ALIGNS` (Rust `element.rs:489`, TS `look.ts:58`) ; le type `TextAlign` gagne `"justify"`. Jamais écrit par RoomBoard jusqu'ici : un fichier réel n'en contient pas (lecture tolérante inchangée). | `element.rs:489` ; `look.ts:8`, `:58` ; brief | oui |
| D7 | Règle du justifié | Chaque ligne d'un paragraphe est étirée à la largeur de la boîte, sauf la dernière ligne du paragraphe (avant un `\n` ou en fin de texte) et une ligne d'un seul mot ; l'étirement se répartit sur les blancs entre mots. Même règle que CSS `text-align: justify` en `pre-wrap`, donc la zone de saisie et le dessin coupent pareil. | conventions générales (CSS Text 3, traitement de texte) ; `text-editor.ts:130` (`pre-wrap`) | oui |
| D8 | Espacement aux bords | Seul l'écart entre deux paragraphes compte : écart = `spaceAfter` du précédent + `spaceBefore` du suivant ; rien avant le premier ni après le dernier (la boîte épouse le texte). | hypothèse H1-4 | oui (mise en page seule) |
| D9 | Partage Rust / TS | Cœur Rust : schéma, domaines, validation, lecture tolérante, sérialisation de la vue, écriture par `SetStyle` et `SetText`. TS : mise en page (`layoutRich`), dessin, hauteur de boîte, zone de saisie, panneau, reflux de l'import. Le cœur ne met jamais un texte en lignes. | brief point 6 (« Ce qui peut vivre côté TS y vit ») ; `commands.rs:146` (hauteur « mesurée par la page ») ; DA2 | — |
| D10 | Pont Wasm | `set_style` : six arguments de plus (`line_height_set`, `line_height`, `space_before_set`, `space_before`, `space_after_set`, `space_after`, en `f64` contrôlés comme l'opacité). `set_text` : trois de plus (`line_height`, `space_before`, `space_after`), posés sur le `Look` après `look_of` (patron d'`elbowed`, `lib.rs:1532`), avec un contrôle explicite des domaines de D5 dans `set_text` (`look_of` ne les connaît pas) : hors domaine → `BadStyle` avant toute écriture. Même contrôle dans `creationLook` du faux cœur (`fake-core.ts:265`). Cas du contrat : `SetText` d'une boîte neuve avec `look: { lineHeight: 9 }` refusé, rien d'écrit, sur les deux cœurs. `commit_stroke` et `add_shape` inchangés. | `lib.rs:1589-1638`, `:1641-1690`, `:1532` ; `fake-core.ts:265` (`creationLook`) | oui |
| D11 | Taille du module principal | Mesurée avant et après la tâche du cœur (référence 1 451 919 o, plafond 1 572 864 o) ; ajout attendu de quelques Ko ; sous 40 Ko de marge restante, arrêt et retour au cadrage. Aucun plafond ne bouge, `opt-level = "z"` refusé. | brief point 6 | — |
| D12 | Mise en page | `layoutRich(spans, base, boxWidth, measure, spacing = NEUTRAL_SPACING, align: TextAlign = "left")` : `spacing` (interligne, espaces) et `align` facultatifs, l'alignement n'est jamais doublé dans `spacing` ; seul `"justify"` change la mise en lignes. Sans eux, sortie identique à aujourd'hui (cases de tableau, texte de forme, taille de case inchangés). `richBoxHeight` = bas de la dernière ligne (égal à la somme des hauteurs sans écart). `lineShift("justify")` = 0. | `text-layout.ts:251-264`, `:284-288`, `:332` ; DA3 | oui |
| D13 | Dessin | `Canvas2DRenderer.linesOf` passe `spacingOf(el.look)` et `textAlignOf(el.look)` et les ajoute à la clé du cache ; `paintText` dessine chaque morceau à son `x` (le justifié est porté par les segments, aucun nouveau paramètre). Un morceau étiré a pour `width` sa largeur naturelle plus sa part d'étirement : le souligné (`canvas2d.ts:437`, `s.width`) reste continu sous une ligne justifiée. | `canvas2d.ts:706`, `:1020-1027`, `:419-441`, `:437` | oui |
| D14 | Export PDF | Aucun code propre : l'export enregistre le même peintre (`RecordingContext2D`, `fillText` à `x`, `y`) ; un test le vérifie sur un texte justifié à interligne changé. | `record-ctx.ts:1-5`, `:237` ; `pdf-overlay-vector.ts:1-4` (V) | — |
| D15 | Collision du texte (pot sur un mot) | `textCommand` passe `spacingOf(el.look)` et `textAlignOf(el.look)` à `offsetAt` : le mot visé est celui dessiné. Aujourd'hui l'alignement n'y est pas passé (un texte centré vise le mauvais mot) : corrigé au passage. | `fill-target.ts:45-54` ; `text-layout.ts:296` | oui |
| D16 | Hauteur de boîte après un changement | Le geste du panneau part en un seul `runAll` : `SetStyle` puis, par texte touché, `FormatText { start: 0, len: 0, attrs: {}, boxHeight }` (hauteur seule, déjà une étape du cœur). La hauteur est calculée par l'outil Texte, seul détenteur de la mesure : `TextTool.refit`. | `engine.ts:902-919` (`runAll` = une étape) ; `commands.rs:4439` (`format_text_box_height_alone_is_one_step`) ; `board-session.ts:396` ; DA4 | oui |
| D17 | Zone de saisie | La séance porte `spacing` (interligne, espaces) et son `align` existant (`tools/text.ts:51`), étendu au texte libre (aucun doublon) ; la zone applique `line-height` = interligne et `text-align` (dont `justify`) ; `min-height` suit l'interligne. La zone est décalée verticalement de −(interligne − 1,25) × taille ÷ 2 dans sa transformation : le dessin pose le texte en haut de ligne (`canvas2d.ts:431`), la zone en demi-interligne CSS ; à 1,25 rien ne bouge par rapport à aujourd'hui. L'espace entre paragraphes n'y est pas montré (texte continu en `pre-wrap`) : H1-2. `TextEditorHost.restyle(spacing, align)` met la zone à jour quand le panneau change une valeur pendant la saisie. | `text-editor.ts:313-323` ; `rich-dom.ts:1-10` (un seul flot de texte, `<br>` = `\n`) ; `canvas2d.ts:431` | oui |
| D18 | Validation de la saisie | `commit` relit `spacing` et `align` au moment de valider (texte existant : son aspect courant ; boîte neuve : le style courant) et calcule `boxHeight` avec lui ; une boîte neuve reçoit `lineHeight`, `spaceAfter` et l'alignement du style courant dans `look`. | `tools/text.ts:91-95`, `:124-127` (« relu à la validation pour que le panneau agisse pendant la saisie ») | oui |
| D19 | Style courant | `ItemStyle` gagne `lineHeight` (défaut 1,25) et `spaceAfter` (défaut 0), validés ; `textAlign` admet `justify`. Champ absent d'un style gardé : son défaut (lecture tolérante déjà en place). | `item-style.ts:7-35`, `:49`, `:62-63` | oui |
| D20 | Panneau, forme | Deux sections après « Alignement du texte » : « Espace entre les lignes » et « Espace entre les paragraphes », en segments `RadioChoices look="segment"` de quatre pastilles (48 px de haut, `rb.css:462`) ; « Justifié » en 4e segment d'« Alignement du texte », icône Lucide `align-justify`. Pas de − / + : une valeur importée hors liste n'enfonce aucune pastille (comme une police hors liste, `og99` carte d'impact). | brief point 3 (« pastilles ou − / + de 48 px ») ; `OptionsPanel.tsx:105-109`, `:546-548` ; `rb.css:462`, `:566-567` | oui |
| D21 | Panneau, valeurs et mots | Lignes : « Serré » 1, « Normal » 1,25, « Aéré » 1,75, « Double » 2,5. Paragraphes : « Aucun » 0, « Petit » 0,5, « Moyen » 1, « Grand » 1,5 (× taille). « Justifié », infobulle « Aligné à gauche et à droite ». La pastille de paragraphe lit `spaceBefore + spaceAfter` et écrit `{ spaceAfter: v, spaceBefore: null }` : `ItemStyle` ne porte que `spaceAfter`, donc `patchOf` (`engine.ts:1296-1311`) ajoute lui-même `spaceBefore: null` au `SetStyle` quand `spaceAfter` change (sinon la clé ne quitterait jamais `accepted`, `engine.ts:1331`) ; `spaceAfter: 0` part en `null`. | décision 0340 du coffre (vocabulaire explicite) ; `vocabulaire-interdit.json` (aucun mot interdit) ; `engine.ts:1296-1331` ; H1-1 | oui |
| D22 | Clavier, doigt | Chaque pastille au doigt (toucher), à la souris, au clavier (Tab jusqu'au groupe, flèches qui déplacent focus et choix, un seul arrêt de tabulation) ; infobulle par appui long et focus clavier ; le panneau garde le focus de la zone de saisie (`keepFocus`). Aucun raccourci neuf (l'alignement n'en a pas). | `RadioChoices.tsx:1-6` ; `OptionsPanel.tsx:547` (`keepFocus`) ; décision 0294 du coffre | oui |
| D23 | Flux BoardList | Suffixe `12, 3` = justifié ; suffixe neuf `14, interligne, avant, après` après celui d'alignement, écrit seulement si une valeur n'est pas neutre. Le flux est un `Float32Array` (`board-list.ts:445`, `num()` `:84-88`) : les trois valeurs y passent en **millièmes entiers** (`Math.round(v × 1000)`), lues par `int` et divisées par 1 000 à la lecture, en Rust comme en TS (1,2 reste 1,2, S5 en dépend). Lecteur : un entier illisible est refusé comme tout entier du flux (« liste de tableau invalide ») ; une valeur hors des domaines de D5 est **omise** (champ neutre), jamais une erreur : le texte n'est pas perdu par le refus de la commande (`board-io.ts:101`, objet compté illisible). Rust (`board.rs`) et TS (`board-list.ts`) à parité, table des codes mise à jour. | `board.rs:38-39`, `:472-476`, `:739-747` ; `board-list.ts:17`, `:84-88`, `:198-205`, `:409-410`, `:445` ; `board-io.ts:101` ; coffre 0344 ; DA5 | oui (codes neufs) |
| D24 | Lecteurs et écrivain `.iwb`, `.notebook` | Seulement les bras exigés par `Align::Justify` (dont le `match` de `read.rs:1680-1684`, `Justify` placé comme `Start`) et le champ `spacing: Spacing::default()` des constructeurs ; `justify` d'un `.iwb` ou d'un `.notebook` reste lu à gauche, l'écrivain `.iwb` n'écrit rien pour le justifié (SVG Tiny 1.2 n'a pas `justify`). | `read.rs:466-476`, `:602`, `:1680-1684`, `:1700`, `:1793` ; `write.rs:386-391` ; brief point 7 | oui |
| D25 | Pose d'un texte du flux | `buildBoardDocument` passe `textAlign`, `lineHeight`, `spaceBefore`, `spaceAfter` de l'objet dans `SetText.look` (une ligne). | `board-io.ts:393` | oui |
| D26 | Import PDF, interligne | Bloc de 2 lignes ou plus : `lineHeight` = médiane des écarts de lignes de base × échelle ÷ taille du bloc, arrondie au millième et bornée par `LINE_HEIGHT_MIN` et `LINE_HEIGHT_MAX` de `core/look.ts` ; `boxHeight` = somme (plus grande taille de chaque ligne × interligne). Bloc d'une ligne : rien (neutre, hauteur inchangée). | `pdf-board.ts:182-198` (`boxHeight` = lignes × taille × 1,25) ; cadrage OG99 H1-6 (chevauchements attendus « jusqu'au lot 3 ») | oui |
| D27 | Import PDF, espacement | L'import n'écrit pas `spaceBefore` / `spaceAfter` : il pose déjà un texte par paragraphe à sa place réelle (OG99 D9) ; l'écart est porté par la position, l'écrire le doublerait. | cadrage OG99 D9 ; `pdf-board.ts:1-6` | oui |
| D28 | Import PDF, justifié | Le Worker marque un bloc justifié (≥ 3 lignes, déjà détecté) : `align: "justify"`, `boxWidth` = largeur exacte W des lignes, lignes coupées par `\n` comme aujourd'hui. La page (`readEditablePdf`, après le choix des polices) tente le reflux : `\n` → blanc, mise en lignes à W, puis W × 1,01, 1,02, 1,03 ; la première largeur qui redonne exactement les lignes du PDF est gardée (texte reflué, justifié). Sinon : lignes coupées, `boxWidth` = 1,06 × W + taille (règle OG99), alignement neutre. Sans mesure (CLI) : toujours ce repli. | `pdf-objects.ts:734-741` (`justify` détecté) ; `pdf-board.ts:191-193` ; `pdf-editable.ts:107` ; Jérôme (« le plus fidèle possible et de permettre l'édition ») ; DA6 | oui |
| D29 | Empreinte S6 | Inchangée : elle fige les anneaux d'un remplissage sur 303 traits (`zone-s6-banc.test.ts:122-232`), aucun texte ; le test reste vert, rien à relever. | `zone-s6-banc.test.ts` (V) | — |
| D30 | CLI (règle D15 du profil) | S'applique : un champ de l'état change (vue `look` des textes) et `SetStyle` en accepte trois de plus. `run --ops` et `state` passent par le même cœur (`ops.ts:17`) : aucun code de commande neuf ; mise à jour de la note `.pdf` de `FORMAT_LOTS` (« interligne des paragraphes gardé ») et de la note `.roomboard` (`formats.ts:62`, liste des clés d'aspect : ajouter `lineHeight`, `spaceBefore`, `spaceAfter`), figées dans `formats.test.ts:36` et `main.test.ts:17`, des tests, et de `cli-essai.mjs` (cas `SetStyle` relu par `state`, valeur hors domaine refusée, `convert --pdf editable` d'un PDF de paragraphes). | `.claude/chantier.md` § CLI ; `formats.ts:62`, `:65` ; `formats.test.ts:36` ; `main.test.ts:17` ; `cli-essai.mjs:334-355`, `:580` | oui |
| D31 | Mesure tracemonkey | Mesurable sur la VM : `~/telechargements-roomboard/pdf/tracemonkey.pdf` existe. Script neuf `scripts/essais/og91-pdf-mesure.mjs` : page 1 importée « Pouvoir modifier » et « Garder la page telle quelle » dans le même navigateur, SSIM sur la luminance (`ssimOf` sorti d'`og93-notebook-ssim.mjs` vers `commun.mjs`), et contrôle de chevauchement sur l'état. Fichier passé en argument, jamais copié ; hors `verifier.sh` (fichier hors dépôt). SSIM sous 0,72 ou chevauchement restant : relevé chiffré dans la PR et reste écrit de gravité « moyen », non bloquant pour la fusion, sans retour au cadrage. | `og93-notebook-ssim.mjs:34-91` ; fichier lu sur la VM ; décision de l'orchestrateur (contre-relecture, tour 1) ; DA7 ; H1-5 | oui |
| D32 | Essai navigateur | Essai neuf `scripts/essais/og91-texte-fidele-navigateur.mjs` (patrons `gestes.mjs`, `personnalisation-2-navigateur.mjs` S7), ajouté à `verifier.sh --e2e` et à `scripts/tests/verifier-e2e.test.sh`. | brief point 5 ; `verifier.sh:146` ; `gestes.mjs:85-104`, `:125-138` | oui |
| D33 | Design | Design existant : segments du panneau (`rb.css:447-467`), jetons `docs/design/charte.md`, icône Lucide au calage `ICON_VIEWBOX` (netteté § 10 de `design-cadrage.md`). Choix signalé pour la porte visuelle de fin de lot : captures avant / après dans `docs/design/captures/og91/`. | `design-cadrage.md` D-DS3, D-DS4, § 10 ; `icons.ts:10-12` | oui |
| D34 | Ordre et repli du budget | Interligne et espacement d'abord (tâches 1 à 5), justifié ensuite (6), import (7, 8), CLI et essais (9, 10). Si le budget manque : le reflux de l'import justifié (D28) devient un reste écrit, le reste du justifié reste livré. | brief point 8 | — |

## 3. Carte d'impact

Le profil n'a pas de ligne « Surfaces d'impact » : rubriques déduites du graphe (`graphify query` sur la mise en page,
`affected`) et de la recherche texte. Graphe présent (`~/.cache/graphes/roomboard/graphify-out/graph.json`, 17 180
nœuds, 29/11 07:27).

### Cœur Rust (`crates/roomboard-core`)

| endroit (chemin:ligne) | touché ? | pourquoi | V/S |
|---|---|---|---|
| `src/element.rs:427-465` (`Look`) | oui | trois champs `f64` facultatifs (D2) | V |
| `src/element.rs:489` (`TEXT_ALIGNS`) | oui | `justify` (D6) | V |
| `src/element.rs:517-531` (`LOOK_KEYS`) | non | clés des morceaux de trait gommé (`commands.rs:2072`) ; un texte n'est jamais gommé en morceaux | V |
| `src/element.rs:534-569` (`sanitized`) | oui | domaines (D5) | V |
| `src/element.rs:573-608` (`look_fields`) | oui | écriture des trois nombres à la création | V |
| `src/element.rs:614-640` (`read_look`) | oui | lecture tolérante | V |
| `src/style.rs:22-46`, `:51-89`, `:185-188` (`StylePatch`, `validate`, `writes_for`) | oui | trois champs, `BadStyle`, texte seul, neutre retiré | V |
| `src/commands.rs:116-131`, `:1625-1650` (`SetText`, `insert_text`) | non | le `Look` neuf passe déjà par `look_fields` | V |
| `src/commands.rs:2258-2300` (`cmd_format_text`) | non | hauteur seule déjà permise (D16) | V |
| `src/copy.rs:135-150` (`copy_elements`) | non | les prélims gardent toutes les clés : copier, coller, `.rbitem` gardent les valeurs | V |
| `src/rich_text.rs` | non | segments seuls ; aucune mise en lignes dans le cœur | V |
| `tests/look.rs:936-1110`, `:1200-1262` | oui | `justify` passe de « hors domaine » à admis ; cas neufs | V |
| `tests/compat_socle.rs:99-150` | non | garde U3 : à garder vert (texte de `socle-v1` sans aspect) | V |

### Pont Wasm et cœurs TS

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `crates/roomboard-wasm/src/lib.rs:1589-1638` (`set_style`) | oui | six arguments (D10) | V |
| `crates/roomboard-wasm/src/lib.rs:1641-1690` (`set_text`) | oui | trois arguments (D10) | V |
| `crates/roomboard-wasm/src/lib.rs:118-145` (`look_of`) | non | inchangé ; `set_text` complète le `Look` après lui | V |
| `apps/web/src/core/look.ts:8`, `:21`, `:44`, `:58`, `:104-105`, `:123`, `:130-145` | oui | types, `toLook`, `lookFrom`, `TEXT_ALIGNS` | V |
| `apps/web/src/core/api.ts:94`, `:125` (`look?: Look`) | non | le type `Look` porte les champs | V |
| `apps/web/src/core/wasm-core.ts:192-197`, `:642`, `:658` | oui | arguments du pont | V |
| `apps/web/src/core/fake-core.ts:280-300`, `:376`, `:1754-1760` (`creationLook`) | oui | parité des domaines et des écritures | V |
| `apps/web/src/core/wasm-core.contract.test.ts:4773` | oui | `justify` admis ; cas neufs joués sur les deux cœurs | V |
| `apps/web/src/core/look.test.ts:51` | oui | `textAlign: "justify"` devient lisible | V |

### Mise en page, dessin, export PDF

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/engine/text-layout.ts:13`, `:105-112`, `:239-264`, `:284-288`, `:296-321`, `:332` | oui | `TextSpacing`, `NEUTRAL_SPACING`, `spacingOf`, `layoutRich` (`spacing`, `align`), justifié, `lineShift`, `offsetAt`, `richBoxHeight` (D12) | V |
| `apps/web/src/engine/render/canvas2d.ts:706`, `:1020-1027` | oui | `spacingOf(el.look)`, `textAlignOf(el.look)` et clé du cache (D13) | V |
| `apps/web/src/engine/render/canvas2d.ts:419-441` (`paintText`) | non | dessine déjà chaque segment à son `x` ; le souligné (`:437`) suit `s.width`, étiré en justifié (D13) | V |
| `apps/web/src/engine/render/canvas2d.ts:733-737`, `:1030-1050` (texte de forme, cases) | non | `layoutRich` sans `spacing` ni `align` : sortie identique | V |
| `apps/web/src/engine/render/record-ctx.ts:237-248` | non | enregistre le même peintre (D14) ; un test neuf | V |
| `apps/web/src/app/pdf-overlay-vector.ts` | non | même chemin d'export | V |
| `apps/web/src/engine/fill-target.ts:45-54` | oui | `offsetAt` avec `spacing` et alignement (D15) | V |
| `apps/web/src/engine/fill-target.ts:73-78` (cases) | non | cases sans `spacing` | V |
| `apps/web/src/engine/table-geom.ts:301-314`, `:486` | non | cases : `layoutRich` sans `spacing` ; `lineShift("justify")` = 0 | V |
| `apps/web/src/engine/table-geom.ts:435-445` (`contentBounds`) | oui (test, et `spacing`/`align` du texte passés à `layoutRich`) | texte logé justifié : une ligne étirée finit à `bw`, le bord droit vaut `bw` ; test neuf dans `table-geom.test.ts` | V |
| `apps/web/src/engine/text-layout.test.ts:35`, `:75` | non | hauteurs à 1,25 : à garder vertes (neutre) | V |

### Zone de saisie et outil Texte

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/engine/tools/text.ts:20-52` (`TextStyle`, `TextEditSession`, `TextEditorHost`) | oui | `spacing`, `align` du texte libre, `restyle`, `refit` (D16-D18) | V |
| `apps/web/src/engine/tools/text.ts:89-127` (`currentLook`, `commit`) | oui | hauteur et `look` avec `spacing` et `align` | V |
| `apps/web/src/engine/tools/text.ts:179` (texte de forme) | non | hauteur minimale de l'étiquette inchangée | V |
| `apps/web/src/app/text-editor.ts:313-323` | oui | `line-height`, `text-align`, `min-height`, `restyle` | V |
| `apps/web/src/app/rich-dom.ts` | non | texte continu, aucune structure de paragraphe (H1-2) | V |
| `apps/web/src/app/board-session.ts:396` | non | crée l'outil avec la mesure ; inchangé | V |

### Panneau et style courant

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/engine/item-style.ts:7-35`, `:49` | oui | `lineHeight`, `spaceAfter`, `justify` (D19) | V |
| `apps/web/src/engine/engine.ts:1012-1014` (`textStyle`, `textToolStyle`) | oui | style courant vers l'outil Texte | V |
| `apps/web/src/engine/engine.ts:1296-1311` (`patchOf`), `:1316-1350` (`setItem`) | oui | champs du `SetStyle` (dont `spaceBefore: null` ajouté par `patchOf`, D21), `refit`, `runAll` | V |
| `apps/web/src/ui/tool-options.ts:10-20`, `:56` | oui | deux clés de section, ordre, liste de l'outil Texte et des textes | V |
| `apps/web/src/ui/OptionsPanel.tsx:62-90`, `:105-109`, `:170-173`, `:253`, `:270`, `:546-548` | oui | libellés, segments, lecteurs, replis, corps des sections | V |
| `apps/web/src/ui/icons.ts:158-160` | oui | icône `align-justify` (Lucide) | V |
| `apps/web/src/ui/rb.css:447-467`, `:566-567` | non | segments de 48 px, quatre pastilles sans retour à la ligne | V |
| `apps/web/src/ui/RadioChoices.tsx` | non | réutilisé tel quel | V |
| `apps/web/src/vocabulaire.test.ts` | non | garde du vocabulaire : à garder vert avec les mots neufs | V |
| `apps/web/src/ui/OptionsPanel.test.tsx`, `apps/web/src/ui/tool-options.test.ts` | oui | sections neuves ; listes figées des sections du texte | S |

### Flux BoardList (Rust et TS)

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/platform/board-list.ts:17`, `:41`, `:198-205`, `:409-410` | oui | codes `12, 3` et `14` (D23) | V |
| `crates/roomboard-formats/src/board.rs:38-39`, `:153-159`, `:202-212`, `:438-476`, `:714-760` | oui | `Align::Justify`, `Spacing`, lecture et écriture en millièmes (D23) | V |
| `crates/roomboard-formats/src/board.rs:1053-1170` (flux témoin `W2_OPS`) | oui (ajout) | témoin étendu ou témoin neuf avec `12, 3` et `14`, recopié dans `board-list.test.ts:88` (parité) | V |
| `crates/roomboard-formats/src/board/read.rs:602`, `:1700`, `:1793` | oui (une ligne chacun) | `spacing: Spacing::default()` (D24) | V |
| `crates/roomboard-formats/src/board/read.rs:1680-1684` (`match align`) | oui (un bras) | `Align::Justify` placé comme `Start` (D24) | V |
| `crates/roomboard-formats/src/board/read.rs:466-476` (`align_of`) | non | `justify` lu à gauche, comme avant | V |
| `crates/roomboard-formats/src/board/write.rs:386-391` | oui (un bras) | `Align::Justify` n'écrit rien | V |
| `crates/roomboard-formats/src/board/qt_html.rs` | non | aucun texte construit ici avec `Item::Text` (constructeurs relevés par `git grep`) | V |
| `apps/web/src/platform/board-list.test.ts:88-139` | oui (ajout) | recopie du témoin Rust de `board.rs:1053-1170` avec les deux suffixes ; valeur hors domaine omise, texte gardé | V |
| `apps/web/src/app/board-io.ts:393` | oui | `look` posé (D25) | V |
| `apps/web/src/app/board-io.ts:507`, `:607-610` | non | extraction pour l'écriture `.iwb` et étiquettes : hors périmètre | V |
| `docs/plans/usage-c13-lot1-svg-iwb-ubz-PLAN.md:69` (table des codes) | oui | codes `12, 3` et `14` | V |

### Import PDF

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/platform/pdf-board.ts:182-198` (`textOf`) | oui | interligne mesuré, bloc justifié (D26, D28) | V |
| `apps/web/src/platform/pdf-board.ts:37-38` (`LINE_HEIGHT`, copie de 1,25) | non | reste le neutre du Worker (copie déjà documentée) | V |
| `apps/web/src/platform/pdf-board.ts:201-210` (`turnedOf`) | non | texte tourné d'une ligne : neutre | V |
| `apps/web/src/platform/pdf-objects.ts:734-741` | non | détection du justifié réutilisée | V |
| `apps/web/src/app/pdf-editable.ts:26-38`, `:107` | oui | `measureText?` et reflux après `withFonts` (D28) | V |
| `apps/web/src/main.ts:401-409` | oui (une ligne) | `measureText` passé à l'import | V |
| `apps/cli/src/session.ts:433` | non | la CLI ne passe pas de mesure : repli « lignes coupées » | V |
| `apps/web/src/platform/pdf-board.test.ts:56-61` | non | bloc d'une ligne marqué `justify` → toujours neutre : à garder vert | V |
| `scripts/essais/og99-pdf-modifiable-navigateur.mjs` | non | à garder vert (`verifier.sh:146`) | V |

### CLI

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/cli/src/ops.ts:17` | non | `SetStyle` déjà accepté, champs passés au cœur | V |
| `apps/cli/src/formats.ts:62` | oui | note `.roomboard` : clés d'aspect `lineHeight`, `spaceBefore`, `spaceAfter` (D30) | V |
| `apps/cli/src/formats.ts:65` | oui | note `.pdf` (D30) | V |
| `apps/cli/src/formats.test.ts:36` | oui | note `.roomboard` figée | V |
| `apps/cli/src/main.test.ts:17` | oui | note `.roomboard` figée dans la sortie `formats` | V |
| `scripts/essais/cli-essai.mjs:334-355`, `:580-611` | oui (ajout) | cas `SetStyle` et `--pdf editable` | V |
| `scripts/essais/fabriques/pdf.mjs:139-185` | oui (ajout) | fabrique `pdfParagraphes` (paragraphe justifié de 4 lignes, interligne 1,2) | V |
| `scripts/essais/cli-comparer.mjs` | non | défaut `page` : sorties égales | V |

### Essais navigateur et mesures

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `scripts/essais/og91-texte-fidele-navigateur.mjs` (neuf) | oui | S1, S2 (D32) | S |
| `scripts/essais/og91-pdf-mesure.mjs` (neuf) | oui | S4 (D31) | S |
| `scripts/essais/og93-notebook-ssim.mjs:34-91` | oui | `ssimOf` importé de `commun.mjs` | V |
| `scripts/essais/commun.mjs:224` (`choosePdf`) | oui (ajout de `ssimOf`) | réutilisé | V |
| `scripts/verifier.sh:146`, `scripts/tests/verifier-e2e.test.sh` | oui (une ligne chacun) | essai e2e neuf | V |
| `scripts/essais/personnalisation-2-navigateur.mjs:734-750` (S7, alignement) | non | à garder vert : trois alignements toujours là | V |
| `scripts/essais/c7b-texte-riche-navigateur.mjs` | non | saisie riche : à garder verte | V |
| `apps/web/src/engine/zone-s6-banc.test.ts` | non | empreinte S6 inchangée (D29) | V |
| `docs/essais/og91-texte-fidele.md` (neuf) | oui | relevés (taille Wasm, SSIM, chevauchements, captures) | S |

### Effets de bord sur l'existant

- `textAlign: "justify"` écrit à la main dans un `Y.Map` devient lisible (avant : neutre). Tests : `look.rs:1257-1260` et
  `look.test.ts:51` réécrits ; contrat `wasm-core.contract.test.ts:4773`.
- `richBoxHeight` devient « bas de la dernière ligne » : égal à l'ancienne somme sans écart. Test : `text-layout.test.ts`
  (cas neutre identique, champ par champ, à `layoutRich` sans `spacing`).
- Le pot sur un mot d'un texte centré ou à droite vise désormais le mot dessiné. Test neuf dans `fill-target.test.ts`.
- La zone de saisie d'un texte libre aligné montre son alignement (avant : la règle de la feuille) ; à interligne changé elle est décalée de −(interligne − 1,25) × taille ÷ 2. Test : `text-editor.test.ts`.
- `formats` de la CLI : la note `.roomboard` liste trois clés d'aspect de plus. Tests : `formats.test.ts:36`, `main.test.ts:17`.
- Bord droit du contenu d'un texte logé justifié = `bw`. Test : `table-geom.test.ts` (`contentBounds`).
- Le cache de lignes du dessin prend l'aspect dans sa clé : changer l'interligne redessine. Test : `canvas2d.test.ts`.
- Un bloc justifié d'un PDF qui se reflue devient un texte à lignes libres (édition qui recoupe naturellement) ; sinon,
  sortie d'OG99 inchangée. Tests : `pdf-editable.test.ts` (reflux réussi, repli, sans mesure) et `pdf-board.test.ts`.
- La hauteur de boîte d'un texte importé de plusieurs lignes change (interligne réel au lieu de 1,25). Test :
  `pdf-board.test.ts` (bloc de 3 lignes à écart 1,2 × taille → `lineHeight` 1,2, `boxHeight` = 3 × 1,2 × taille).
- `ItemStyle` gardé sur l'appareil gagne deux champs ; un style gardé ancien se lit avec leurs défauts. Test :
  `item-style.test.ts`.

### Chantiers en cours

- **PR #112 `feat/oh1-polices`** (worktree `~/projets/roomboard-wt/oh1-polices`) : `text-layout.ts` (`textFont`),
  `canvas2d.ts` (`linesOf` : clé du cache et mesure, **mêmes lignes que D13**), `rich-dom.ts`, `rb.css`. Conflit de ligne
  certain dans `linesOf` ; garder les deux ajouts à la clé (`fontEpoch` puis `spacing` et `align`). Polices livrées chargées à la
  demande : une police pas encore chargée fait échouer le reflux de D28 (repli sûr, H2-4).
- **PR #111 `feat/og73-grille-classe`** (worktree `~/projets/roomboard-wt/og73-grille-classe`) : `style.rs`
  (`writes_for`, opacité du `fill`), `element.rs` (`FillView`), `wasm/src/lib.rs`, `wasm-core.ts`, `fake-core.ts`,
  `engine.ts`, `canvas2d.ts`, `icons.ts`, `rb.css`, `formats.ts`. Conflits de ligne possibles, aucun de fond (champs
  différents).
- **PR #113 `oh51-gomme-h18`** (worktree `~/.cache/tmp/oh51-wt`) : `api.ts`, `fake-core.ts`, `wasm-core.ts`,
  `wasm/src/lib.rs` (gomme). Conflits de ligne possibles.
- Worktree `~/.cache/tmp/oh45-wt` (`feat/oh45-instruments`) : aucun fichier commun relevé (pas de PR ouverte).
- Aucun worktree d'une autre machine transmis par l'orchestrateur.

### Termes cherchés

- Graphe : `graphify query "text layout line height rendering canvas text element" --budget 1500` ; nœuds lus :
  `TEXT_LINE_HEIGHT`, `layoutRich`, `richBoxHeight`, `fittedTextWidth`, `TextElement`, `text-editor.ts`.
- `git grep` : `TEXT_LINE_HEIGHT|textBoxHeight|richBoxHeight|layoutRich|lineShift|1\.25` ; `boxHeight` (TS) ;
  `formatText|FormatText` ; `textAlign` (TS et crates) ; `TEXT_ALIGNS|text_align` ; `justify` ; `LOOK_KEYS|look_fields(` ;
  `Item::Text {` ; `Align::|match align` ; `OP_ALIGN` ; `offsetAt(` ; `paintText|linesOf(` ; `runAll` ; `measure` dans
  `engine.ts` ; `TextAlign` ; `ssim` ; `tracemonkey` (dépôt et disque) ; `item-style` ; `encodeBoardList|decodeBoardList` ;
  `choosePdf|^export` dans `commun.mjs` et `gestes.mjs` ; `align-justify` (Lucide) ; `vocabulaire-interdit.json`.
- Coffre : `chercher.js "RoomBoard texte interligne justifié paragraphe"`, `"OG58 import PDF fidèle texte"` ; notes lues :
  0340, 0344, journal OG89, OG93, OG99.
- PR et worktrees : `git worktree list`, `gh pr list --state open --json files`.

### Modules à réutiliser ou à étendre

| besoin du chantier | module existant (chemin:ligne) | interface appelée ou étendue | décision |
|---|---|---|---|
| Porter, valider, lire et écrire les trois valeurs et le justifié | `Look` et sa famille, `crates/roomboard-core/src/element.rs:427-640` | `Look { line_height, space_before, space_after: Option<f64> }`, `sanitized`, `look_fields`, `read_look` ; `TEXT_ALIGNS = ["center", "right", "justify"]` | étendre |
| Écrire sur une sélection en une étape, neutre retiré | `StylePatch` / `cmd_set_style`, `crates/roomboard-core/src/style.rs:22-46`, `:116-206` | `line_height`, `space_before`, `space_after: Option<Option<f64>>` (texte seul) | étendre |
| Passer les valeurs par le pont | `set_style`, `set_text`, `crates/roomboard-wasm/src/lib.rs:1589`, `:1641` ; `apps/web/src/core/wasm-core.ts:642`, `:658` | arguments de D10 | étendre |
| Parité du faux cœur | `apps/web/src/core/fake-core.ts:280-300`, `:376`, `creationLook` | mêmes domaines, mêmes écritures | étendre |
| Lire la vue en TS | `toLook`, `lookFrom`, `textAlignOf`, `apps/web/src/core/look.ts:84-145` | `lineHeight?`, `spaceBefore?`, `spaceAfter?`, `textAlign?: "center" \| "right" \| "justify"` ; `LINE_HEIGHT_MIN`, `LINE_HEIGHT_MAX`, `LINE_HEIGHT_NEUTRAL`, `SPACE_MAX` (seule définition TS des domaines) | étendre |
| Mettre en lignes (hauteur, dessin, collision) | `layoutRich`, `apps/web/src/engine/text-layout.ts:251` | `interface TextSpacing { lineHeight: number; spaceBefore: number; spaceAfter: number }` ; `NEUTRAL_SPACING` ; `spacingOf(look?: Look): TextSpacing` ; `layoutRich(spans, base, boxWidth, measure, spacing = NEUTRAL_SPACING, align: TextAlign = "left")` ; bornes importées de `core/look.ts` | étendre |
| Décaler une ligne alignée | `lineShift`, `text-layout.ts:284` | `"justify"` → 0 | étendre |
| Hauteur d'une boîte | `richBoxHeight`, `text-layout.ts:332` | même signature, bas de la dernière ligne | étendre |
| Dessiner (écran, image, PDF) | `paintText` et `Canvas2DRenderer.linesOf`, `canvas2d.ts:419`, `:1020` | `linesOf` passe `spacingOf(el.look)` et `textAlignOf(el.look)` | réutiliser `paintText`, étendre `linesOf` |
| Exporter en PDF | `RecordingContext2D`, `record-ctx.ts:137` | aucune | réutiliser |
| Recalculer la hauteur après un `SetStyle` | `FormatText` hauteur seule, `commands.rs:2258` ; `runAll`, `engine.ts:902` | `TextTool.refit(ids: readonly string[], patch: LookPatch): Command[]` (aspect courant de chaque texte + `patch`, puis mise en lignes) (un `FormatText { start: 0, len: 0, attrs: {}, boxHeight }` par texte dont la hauteur change) | réutiliser `FormatText` et `runAll`, étendre `TextTool` |
| Zone de saisie | `createTextEditor`, `apps/web/src/app/text-editor.ts:313` ; `TextEditorHost`, `tools/text.ts:55` | `TextEditSession.spacing?: TextSpacing` (et `align` existant, étendu au texte libre) ; `TextEditorHost.restyle?(spacing, align)` | étendre |
| Style courant | `ItemStyle`, `parseItemStyle`, `mergeItemStyle`, `item-style.ts:7-75` | `lineHeight: number`, `spaceAfter: number` | étendre |
| Pastilles accessibles au doigt et au clavier | `RadioChoices`, `apps/web/src/ui/RadioChoices.tsx` | `look="segment"`, `keepFocus`, `tip` | réutiliser |
| Sections du panneau | `OptionKey`, `OPTION_ORDER`, `BY_TOOL.text`, `tool-options.ts:10-56` ; `OptionsPanel.tsx` `readers`, `fallbacks`, `SUMMARY`, `bodies` | clés `lineSpacing`, `paragraphSpacing` | étendre |
| Icône du justifié | `ICONS`, `apps/web/src/ui/icons.ts:158-160` | `"align-justify"` (Lucide, `M3 5h18`, `M3 12h18`, `M3 19h18`) | étendre |
| Transporter les valeurs de l'import | flux BoardList, `board-list.ts:17`, `:198`, `:409` ; `board.rs:739`, `:472` | `BoardObject` texte : `align?: "center" \| "right" \| "justify"`, `lineHeight?`, `spaceBefore?`, `spaceAfter?` ; Rust : `Align::Justify`, `Item::Text { spacing: Spacing }`, `pub struct Spacing { pub line_height: Option<f32>, pub before: f32, pub after: f32 }` (`Default`) ; flux en millièmes entiers | étendre |
| Poser un texte du flux | `buildBoardDocument`, `board-io.ts:393` | `SetText.look` | étendre (une ligne) |
| Détecter un paragraphe justifié | `extractPdfPage`, `pdf-objects.ts:734-741` | `PdfTextBlock.align` | réutiliser |
| Reflux d'un bloc justifié | `readEditablePdf` / `withFonts`, `pdf-editable.ts:48-73`, `:107` | `EditablePdfDeps.measureText?: Measure` ; `softenJustified(pages: readonly BoardListPage[], measure: Measure \| undefined): BoardListPage[]` (même fichier, à côté de `withFonts`) | étendre |
| Mesurer la fidélité (SSIM) | `ssimOf`, `scripts/essais/og93-notebook-ssim.mjs:35` (fonction locale) | `export function ssimOf({ a, b, w, h })` déplacée dans `commun.mjs`, importée par les deux scripts | étendre (la recopier serait une duplication nette) |
| Gestes au doigt et lecture de l'état dans l'essai | `scripts/essais/gestes.mjs:85-138` (`press`, `choose`, `saved`, `readState`) ; `commun.mjs:224` (`choosePdf`) | tels quels | réutiliser |

Nouveaux modules : deux scripts d'essai seulement (`og91-texte-fidele-navigateur.mjs`, `og91-pdf-mesure.mjs`), aucun
module de code. Constats ouverts des zones touchées (`docs/architecture-constats.md`) : `board.rs:358` (curseur du flux
recopié de `pdf.rs`) — le chantier n'y ajoute que `take(14)`, sans l'aggraver ; `table-paint.ts:11` (`CellTextBox`) —
non touché. Aucune demande « Constats à fermer ».

## 4. Hypothèses à revoir

**Niveau 1 — difficiles à défaire ou visibles des utilisateurs**

- H1-1 Mots et valeurs du panneau (D21) : « Espace entre les lignes » (Serré 1 · Normal 1,25 · Aéré 1,75 · Double 2,5),
  « Espace entre les paragraphes » (Aucun 0 · Petit 0,5 · Moyen 1 · Grand 1,5), « Justifié » (infobulle « Aligné à gauche
  et à droite »). « Interligne » écarté comme titre : mot de traitement de texte, moins clair que « Espace entre les lignes ».
- H1-2 Pendant la saisie, l'espace entre paragraphes n'apparaît pas (zone en texte continu) ; il apparaît à la validation.
  Interligne et justifié, eux, sont montrés dans la zone.
- H1-3 Import : un bloc justifié n'est reflué que si RoomBoard en redonne exactement les lignes (largeur W à W + 3 %) ;
  sinon il garde ses lignes coupées et s'aligne à gauche (fidélité de position d'abord). La CLI garde toujours les lignes
  coupées (pas de mesure de police) : son `.roomboard` diffère alors de celui de l'application pour ces blocs.
- H1-4 Espacement aux bords exclu (D8) : l'espace avant du premier paragraphe et après du dernier ne comptent pas.
- H1-5 Méthode du SSIM (D31) : référence = la même page ouverte « Garder la page telle quelle » (pdf.js) dans RoomBoard,
  page 1, luminance, fenêtre gaussienne 11 × 11 (celle d'OG93), images réduites à la taille de la page en points PDF
  (612 × 792). Le 0,72 de l'étude OG58 a pu être mesuré contre un autre rendu (prototype absent de la VM).
- H1-6 Le justifié garde la règle CSS (D7) : une ligne terminée par un retour à la ligne n'est pas étirée, même au milieu
  d'un paragraphe saisi avec des retours forcés.

**Niveau 2 — les autres**

- H2-1 Domaines (D5) : interligne [0,5 ; 4], espaces [0 ; 10] × taille ; élargir plus tard ne casse aucun fichier.
- H2-2 La zone de saisie compense l'interligne par un décalage de −(interligne − 1,25) × taille ÷ 2 (D17) ; l'écart
  résiduel actuel à 1,25 (police, demi-interligne CSS) reste celui d'aujourd'hui.
- H2-3 Reflux : une coupure de mot en fin de ligne (« con- ») est rejointe par un blanc (« con- tinue ») ; l'aspect est
  identique, l'édition laisse le tiret.
- H2-4 Le reflux mesure avec les polices disponibles à l'instant de l'import ; une police livrée (OH1) pas encore chargée
  fait échouer l'essai : repli sûr, lignes coupées.
- H2-5 `run --ops` de la CLI ne recalcule pas la hauteur après un `SetStyle` (commande brute) ; seul le panneau le fait.
- H2-6 Interligne importé = médiane des écarts du bloc, arrondie au millième ; un bloc aux écarts irréguliers garde la
  médiane.
- H2-7 `.iwb` et `.notebook` : `justify` reste lu à gauche ; l'écriture `.iwb` n'écrit ni interligne ni justifié (lot à
  part, zone d'OG89).
- H2-8 Le style courant retient l'interligne et l'espace entre paragraphes choisis : un nouveau texte les prend, comme
  l'alignement.
- H2-9 Contrôle de chevauchement de l'essai : deux textes d'une page se chevauchent si leurs boîtes se recouvrent de plus
  de 2 unités en hauteur et de plus de la moitié de la plus étroite en largeur (la marge de 1,06 × W + taille d'OG99 fait
  se toucher des colonnes voisines sans chevauchement visible).
- H2-10 La taille de police changée par le panneau (`formatAll`, `OptionsPanel.tsx:661-668`) ne recalcule toujours pas la
  hauteur de boîte (comportement actuel, hors périmètre) ; `refit` pourrait la servir plus tard.

## 5. Décisions d'architecture

**DA1 — Trois clés d'aspect du texte, neutres jamais écrites.**
Contexte : `textAlign` vit déjà dans `Look` (OG11) et profite de `SetStyle` (multi-sélection, mixte, une étape).
Décision : `lineHeight`, `spaceBefore`, `spaceAfter` (nombres, multiples de la taille) dans le `Y.Map` du texte, à côté de
`textAlign` ; `justify` admis. Neutres absents. Lecture tolérante, hors domaine lu neutre et gardé.
Conséquences : un ancien fichier s'ouvre à l'identique ; une version ancienne de RoomBoard ignore les clés (interligne
1,25, boîte plus haute) ; supprimer les clés plus tard resterait lisible. Le format de fichier n'a pas de version à monter.

**DA2 — Le cœur garde la donnée, la page garde la géométrie.**
Contexte : marge de 121 Ko sur le module principal ; la mise en lignes dépend des polices de la page (Canvas 2D).
Décision : Rust = schéma, domaines, validation, lecture, écriture, vue sérialisée. TS = `layoutRich`, dessin, hauteur,
zone de saisie, panneau, reflux. La hauteur arrive au cœur mesurée, comme aujourd'hui (`SetText`, `FormatText`).
Conséquences : quelques Ko de Wasm ; parité Rust / TS testée par le contrat des deux cœurs ; aucune mise en page Rust.

**DA3 — Un paramètre de paragraphe facultatif pour la seule mise en lignes.**
Contexte : `layoutRich` sert le texte, les cases, le texte de forme, la hauteur, le dessin et la collision.
Décision : `layoutRich(…, spacing = NEUTRAL_SPACING, align = "left")` ; `spacingOf(look)` dans `text-layout.ts` ; le justifié découpe la ligne en
mots aux `x` étirés (la concaténation des segments reste le texte de la ligne, `offsetAt` inchangé dans son principe).
Conséquences : sans `spacing` ni `align`, sortie identique (cases, formes) ; `paintText` et l'export PDF n'ont rien à apprendre.

**DA4 — `TextTool.refit` et un seul `runAll`.**
Contexte : changer l'interligne change la hauteur ; seul l'outil Texte détient la mesure ; le cœur ne mesure pas.
Décision : `refit(ids, patch)` rend un `FormatText` de hauteur seule par texte qui change ; `setItem` envoie
`[SetStyle, ...refit]` par `runAll` (une étape). Sans outil Texte (faux d'essai) : liste vide.
Conséquences : cadre de sélection juste dès le geste ; Ctrl+Z défait l'aspect et la hauteur ensemble.

**DA5 — Deux suffixes du flux, à parité.**
Contexte : le Worker PDF passe ses pages par le flux (`pdf-objects-reader.ts:126`), et Rust et TS en partagent la grammaire.
Décision : `12, 3` (justifié) ; `14, interligne, avant, après` en millièmes entiers après l'alignement, écrit si non
neutre ; hors domaine omis (champ neutre), entier illisible refusé.
Conséquences : un flux ancien se lit pareil ; les écrivains de fichiers tiers ignorent ces valeurs (H2-7).

**DA6 — Reflux vérifié d'un bloc justifié.**
Contexte : OG99 coupe chaque ligne par `\n` ; une ligne coupée n'est jamais étirée (D7) ; refluer sans contrôle chevauche.
Décision : le Worker transmet W et le marquage ; `softenJustified(pages, measure)` reflue à W … W × 1,03 et ne garde le
reflux que s'il redonne les lignes du PDF ; sinon sortie d'OG99. Sans mesure : sortie d'OG99.
Conséquences : justifié réel et texte éditable là où c'est fidèle ; jamais de chevauchement créé ; CLI déterministe.

**DA7 — Mesure tracemonkey hors de la suite.**
Contexte : le fichier est sur la VM, hors dépôt ; le calcul SSIM existe dans un script d'OG93.
Décision : `ssimOf` exporté de `commun.mjs` ; `og91-pdf-mesure.mjs <pdf>` rend le SSIM page 1 et la liste des
chevauchements, relevés dans `docs/essais/og91-texte-fidele.md` ; non joué par `verifier.sh`.
Conséquences : le critère de l'étude est mesuré, pas seulement écrit en reste ; rejouable par tout relecteur de la VM.

## 6. Scénarios d'acceptation

- **S1 — Au doigt.** Outil Texte, toucher la page, taper deux paragraphes (Entrée entre eux), chacun sur trois lignes ;
  toucher ailleurs pour valider. Outil Sélection, toucher le texte pour le choisir. Dans le panneau, toucher « Justifié », « Aéré », puis « Moyen » : les deux premières lignes de chaque paragraphe
  touchent les deux bords de la boîte, la dernière non ; les lignes s'écartent ; un espace d'une taille sépare les
  paragraphes ; le cadre de sélection suit la nouvelle hauteur. Trois Ctrl+Z : chaque geste est défait en une étape,
  hauteur comprise.
- **S2 — Au clavier, enregistrer, exporter.** Poser un texte neuf de deux paragraphes, Échap pour valider, le choisir
  (outil Sélection) : Tab jusqu'à « Espace entre les lignes », flèche droite deux
  fois : « Double » est enfoncée et le texte s'écarte ; Tab, flèche droite : « Petit ». Enregistrer, fermer l'onglet,
  rouvrir : mêmes valeurs dans le panneau, mêmes lignes à l'écran. Double toucher sur le texte : la zone de saisie le
  montre à l'interligne choisi, à la même hauteur que le dessin ; taper un mot : les lignes se recoupent. Exporter en PDF : les lignes du PDF
  sont aux mêmes places qu'à l'écran.
- **S3 — Ancien fichier.** Ouvrir `crates/roomboard-core/tests/fixtures/socle-v1.roomboard` (écrit par `main` d71eda3) :
  le texte « Bonjour RoomBoard » a les mêmes lignes et la même hauteur qu'avant ; le panneau montre « À gauche »,
  « Normal », « Aucun ». Enregistrer sans rien toucher : aucune des trois clés n'apparaît dans le fichier.
- **S4 — tracemonkey.** Glisser `tracemonkey.pdf`, garder « Pouvoir modifier le texte et les images » : aucun paragraphe
  de la page 1 ne chevauche le suivant (contrôle de l'essai, H2-9) ; les paragraphes justifiés qui se refluent restent
  justifiés et se recoupent quand on y tape ; `og91-pdf-mesure.mjs` relève un SSIM page 1 ≥ 0,72 contre « Garder la page
  telle quelle ». Sous 0,72 ou avec un chevauchement restant : relevé chiffré dans la PR et reste écrit « moyen », non
  bloquant pour la fusion (D31).
- **S5 — En ligne de commande.** `run` avec `SetStyle { lineHeight: 1.5, spaceAfter: 0.5, textAlign: "justify" }` sur un
  texte puis `state` : les trois valeurs sont relues ; `lineHeight: 9` : code 1, « style invalide », rien d'écrit ;
  `convert paragraphes.pdf p.roomboard --pdf editable` puis `state` : le texte du paragraphe porte `lineHeight` 1,2 et ses
  lignes coupées.

## 7. Hors périmètre

- Interligne, espacement et justifié dans les cases de tableau et le texte des formes.
- Lecture du `justify` et de l'interligne des `.iwb`, `.notebook`, `.flipchart` ; écriture `.iwb` de ces valeurs (zone
  d'OG89, `read.rs`, `write.rs`, `board-io.ts:507`).
- Regrouper plusieurs blocs d'un PDF en un seul texte à espacement de paragraphe ; retrait de première ligne.
- Recalcul de la hauteur de boîte après un changement de taille de police par le panneau (H2-10).
- Correction de l'écart résiduel zone de saisie / dessin à l'interligne 1,25 (H2-2).
- Polices livrées et leur chargement (OH1, PR #112).
- Tout changement des autres dépôts.

## 8. Portes immédiates

Aucune.
