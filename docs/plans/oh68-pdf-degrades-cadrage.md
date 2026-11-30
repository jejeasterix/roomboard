# Cadrage — oh68-pdf-degrades

## 1. Demande et gabarit

**Demande** : un PDF importé en éléments modifiables garde ses dégradés, ses motifs et ses détourages (aujourd'hui ils sont
aplatis ou perdus), le cœur porte un dégradé linéaire et radial et un détourage d'image, et ce qu'il ne sait pas porter
arrive en image de repli, jamais perdu (brief OH68, demande de Jérôme du 28/11 : « L'objectif c'est d'avoir des import le
plus fidéle possibles et de permettre l'édition. »).

**Gabarit** : chantier (40 questions au plus ; 34 tranchées ici).

**Mode** : autonome, aucune question à Jérôme. Porte humaine levée par le brief (go « Go pour les gros chantier », 29/11).

**Mesures faites au cadrage** (VM, 2026-11-30) :
- Module Wasm principal sur `main` `4f597187` : **1 509 717 o**, plafond 1 572 864 o (`scripts/verifier.sh:83`), **marge
  63 147 o**. Seuil d'arrêt du brief : 40 960 o. **Budget sur `main` : 22 187 o.** Si OH46 (`oh46-maths`, 1 514 312 o,
  +4 595 o) et OH13 (`oh13-cacher-montrer`, 1 519 746 o, +10 029 o) arrivent avant : 22 187 − 4 595 − 10 029 =
  **7 563 o** ; OG92 (PR 131) non mesurée, à retrancher aussi. Le chantier vise donc **7 000 o au plus** au module principal
  (D34). Script de mesure : `~/.cache/tmp/oh68-mesure/wasm.sh` (cargo wasm32 release, `wasm-bindgen
  --remove-name-section`, `wasm-opt -Oz`, comme `verifier.sh`), hors dépôt.
- Essai LibreOffice 26.2.6.3 (`soffice` présent, `inkscape` absent) : un PDF Draw avec dégradé linéaire, dégradé radial,
  hachures, bitmap en mosaïque et bitmap étiré dans une ellipse, vidé par pdf.js 6.5.438 :
  - **aucun dégradé natif** : 128 bandes pleines (`setFillRGBColor` + `constructPath`) sous un `eoClip` de la forme,
    bandes qui débordent de la forme (boîtes jusqu'à −20,8 pt) ;
  - bitmap en mosaïque : **484 `paintImageXObject`** sous un détourage ;
  - bitmap étiré dans l'ellipse : un `eoClip` (4 Bézier) puis une image.
- Essai Chromium (impression `page.pdf()` de Playwright, déjà sur la VM) : dégradés CSS en **motifs de dégradé natifs**
  (`setFillColorN ["Shading", id, matrice]`, IR `["RadialAxial", "axial" | "radial", bbox, colorStops, p0, p1, r0, r1]`),
  fond répété en `TilingPattern`, `clip-path: circle()` en `clip` + image.
- pdf.js 6.5.438 : `sh` → `shadingFill [id]` ; motif de dégradé → `setFillColorN ["Shading", id, matrice]` ; motif pavé →
  `setFillColorN ["TilingPattern", couleur, listeOps, …]` ; IR rendu par `page.objs.get(id)` ; `colorStops` déjà réduits
  en morceaux linéaires (840 échantillons), arrêts transparents ajoutés sans `Extend` ; `page.render({ operationsFilter })`
  existe (`pdf.mjs:23064`).

## 2. Décisions

| # | point | décision | source | réversible ? |
|---|---|---|---|---|
| D1 | Deux familles de dégradés à lire | (a) **natifs** : `shadingFill` sous un détourage et remplissage par motif de dégradé (`setFillColorN "Shading"`), axial et radial ; (b) **en bandes** : suite de remplissages pleins sous un même détourage (LibreOffice). Les deux mènent au même dégradé du cœur. | essais du § 1 ; brief (corpus LibreOffice) | oui |
| D2 | Où vit le dégradé | Clé facultative `gradient` de l'élément `shape` remplissable (rect, ellipse, losange, ligne fermée) ; absente = aspect d'aujourd'hui. `fill` reste écrit, à la couleur du dégradé en t = 0,5 : un ancien RoomBoard montre une couleur unie, le pot, la collision et le panneau de style gardent leur couleur. | U3 (`usage-cadrage.md:56`) ; `ShapeView` (`element.rs:247`) ; brief | oui jusqu'à la release |
| D3 | Forme stockée | Un seul **tableau positionnel** `Any::Array` : `[kind, a, b, c, d, e, f, x0, y0, r0, x1, y1, r1, o₁, "#c₁", o₂, "#c₂", …]` ; `kind` = `"linear"` ou `"radial"` ; `a…f` = matrice `m` (espace du dégradé → carré unité, identité écrite `1,0,0,1,0,0`) ; linéaire : `r0 = r1 = 0`, ignorés ; puis 2 à 32 paires (offset, couleur). Écrit et comparé comme un scalaire : `same_value` (`fill.rs:48-50`) compare deux `Any` égaux, donc « même valeur : aucune étape » (D38) tient sans code neuf. La vue le rend tel quel à TS (aucune structure sérialisée côté Rust), qui le décode dans `core/gradient.ts`. Jamais `Any::Map`, jamais `Y.Map`. | U3 (`usage-cadrage.md:56`, positionnel permis) ; `crop` (I2) ; `fill.rs:48-50` | oui jusqu'à la release |
| D4 | Repère du dégradé | Carré unité de la **boîte locale du contour rempli** (rect, ellipse, losange : (0,0)-(w,h) ; ligne fermée : boîte de ses sommets), calculée côté TS ; `m` va de l'espace du dégradé à ce carré. Redimensionner, tourner ou bouger un sommet : le dégradé suit la boîte (il s'étire). Le cœur Rust ne calcule rien. | `cmd_shape_to_polygon` (`commands.rs:1444`, ligne fermée : départ = translation, dernier = (w, h)) ; brief (« ce qui peut vivre côté TS y vit ») | oui |
| D5 | Bornes du dégradé | 2 à 32 arrêts, offsets dans [0, 1] croissants, couleurs `#rrggbb` minuscules (`parse_rgb_hex`, `image.rs`), coordonnées finies et \|v\| ≤ 10 000, rayons ≥ 0 et au moins un > 0, `m` par `valid_matrix`. Écriture hors bornes : « style invalide ». Lecture d'un `gradient` illisible : lu absent, gardé tel quel dans le fichier. | U3 ; patron OG91 (décision 0366 : neutre jamais écrit, hors domaine refusé) | oui |
| D6 | Commande d'écriture | `SetStyle` reçoit `gradient` (`Some(Some(g))` pose, `Some(None)` retire) ; mêmes genres que `fill`. **Règle unique, cœur et faux cœur** : (1) le patch porte `gradient` (posé ou retiré) : il s'applique tel quel, et `fill` du même patch s'écrit à côté (la CLI `run` peut poser les deux, D32) ; (2) le patch porte `fill` sans `gradient` : `fill` s'écrit et `gradient` est retiré, dans la même étape ; (3) le pot sur l'intérieur (`cmd_fill`) suit (2). Aucune commande neuve. | `StylePatch` (`style.rs:22`), `writes_for` (`style.rs:116`) ; `cmd_fill` (`fill.rs:103`) | oui |
| D7 | `Extend` du PDF | Non porté : un dégradé sans `Extend` est lu comme étendu ; les arrêts « transparent » de pdf.js sont retirés. | réduction du schéma (budget Wasm, § 1) | oui |
| D8 | Plus de 32 arrêts | Réduits côté TS (réduction en couleur, tolérance qui double jusqu'à 32). | D5 | oui |
| D9 | Fond de page dégradé | Un dégradé qui couvre ≥ 98 % de la page devient un **fond image SVG** de la page (`SetBackdrop`, `fit: "width"`, code 13 du flux) et la couleur de fond la dernière couleur du dégradé — comme les fonds « Dégradés » du pack. Il ne devient pas une forme pleine page qui prendrait chaque clic. | `backgrounds-apply.ts:55` (SVG + `color: b.color`) ; `drawn.ts:120` ; D12 d'OG99 (rect plein page → fond) ; OG93 (code 13) | oui |
| D10 | Où vit le détourage | Clé facultative `clip` de l'élément `image` (coupable selon D34) : contours `Any::Array` d'`Any::Array` de f64, **en pixels source**, extérieur d'abord, trous ensuite, règle pair-impair — même forme que les `contours` d'un `fill`. Écrit par `AddImage` (champ facultatif `clip`) ; jamais touché par `SetImageParams` ni « Rétablir l'original ». | `fill_element.rs:1-3` ; `SetImageParams` = état complet (`api.ts:261`) ; U3 | oui jusqu'à la release |
| D11 | Lecture du détourage | Pas dans la vue (seul `clipped: true` dans `ImageView`) : les contours passent par l'accesseur existant `fillRings(id)`, étendu aux images. Le rendu met le chemin en cache comme `pathOf`. | constat ouvert `document.rs:423` (vue qui alloue les anneaux) ; `fillRings` (`api.ts:527`, `query.rs:73`) | oui |
| D12 | Bornes du détourage | 256 contours au plus, 4 096 sommets au total, ≥ 3 sommets par contour, valeurs finies ; courbes aplaties côté TS à 0,25 unité de page, puis `reducePolygon` (`board-io.ts:240`) si plus de sommets. | D7 d'OG99 (`placePolygon`, `board-io.ts:304`) | oui |
| D13 | Règle `W` (non nul) | Lue pair-impair (écart seulement si deux sous-chemins du même sens se chevauchent). | D10 | oui |
| D14 | Détourage rectangulaire sur une image | Le détourage, ramené **en pixels source** (inverse de la matrice de l'image), est un rectangle d'axes **dans ce repère** (une image tournée dans la page compte, un rectangle tourné par rapport aux pixels non) et chaque bord tombe à 0,5 px source près d'un entier : écrit en `crop` (bords arrondis), la matrice de l'image recalée pour que la partie montrée reste à sa place (patron de `SetImageParams`, `matrix`) ; modifiable à l'outil Rogner. Sinon `clip`. | `crop` (`image.rs`, I2, I8) ; brief (« chaque élément reste modifiable ») | oui |
| D15 | Formes et traits sous un détourage | Contenu entier dans le détourage : détourage ignoré. Détourage convexe qui coupe : polygones et traits coupés côté TS (Sutherland-Hodgman, Liang-Barsky), éléments gardés modifiables. Détourage non convexe qui coupe un vecteur : repli en image (D18). Texte peint sous un détourage : gardé entier, jamais coupé ni rastérisé. | brief (modifiable d'abord) | oui |
| D15b | Détourages imbriqués | L'extracteur garde la pile. Un détourage qui contient l'autre (boîtes, puis tous les sommets dedans) : le plus intérieur seul. Deux convexes : leur intersection (Sutherland-Hodgman, convexe). Un non convexe et un convexe : le non convexe coupé par le convexe (Sutherland-Hodgman accepte un sujet non convexe). Deux non convexes qui se coupent : la zone passe au repli en image (D18). | D15 | oui |
| D15c | Dégradé natif sous un détourage à plusieurs contours | Un contour : une forme (rect, ellipse ou ligne fermée, par `classify`). Plusieurs contours disjoints, aucun dans un autre : un groupe de formes, le dégradé ramené au repère de chacune (exact : il est connu en repère de page). Un contour dans un autre (trou) : repli en image (D18), le cœur n'ayant pas de polygone à trous. | limite d'OG99 (polygones sans trou) ; D4 | oui |
| D15d | Détourage par du texte (`Tr` 4 à 7, `background-clip: text`) | Le texte reste du texte modifiable : ses tronçons deviennent visibles, à la couleur de la peinture qui le traverse (dégradé : t = 0,5 ; image ou motif : couleur moyenne de la zone si connue, sinon noir) ; la peinture sous ce détourage est consommée, pas dessinée. Le texte n'est jamais rastérisé (D15). | D15 ; D20 | oui |
| D16 | Groupe sous un détourage | Ordre : (1) dégradé en bandes reconnu (D17) → une forme ; (2) plus de 64 peintures sous le même détourage (mosaïque de 484 images de LibreOffice) → une image de repli ; (3) sinon élément par élément (D15, D10). | essai LibreOffice § 1 ; piège glisser lent (coffre `roomboard-find-element-lineaire-glisser-quadratique`, OH29) | oui |
| D17 | Dégradé en bandes | Reconnu côté TS (`pdf-steps.ts`) : ≥ 8 remplissages pleins sans trait sous un même détourage, couleurs qui varient pas à pas ; modèle linéaire (bords qui avancent) ou radial (contours emboîtés) ; **vérifié** par échantillonnage (grille 32 × 32 dans le détourage : écart moyen ≤ 6/255, max ≤ 24/255) ; échec : règle (2) ou (3) de D16. Forme = contour du détourage. | essai LibreOffice § 1 | oui |
| D18 | Repli en image (motif pavé, maillage, masque doux, cas D15-D16) | **D6 d'OG99 gardé** : le Worker d'extraction reste sans toile hors écran (`PDF_OBJECTS_OPTIONS`, `pdf-objects-reader.ts:21-30`, `isOffscreenCanvasSupported: false`), aucune `CanvasFactory` ajoutée à son `getDocument` (option d'ouverture partagée avec la CLI, `pdf.mjs:22629`). L'extraction rend, par zone, une **demande** : page, indices des peintures gardées, nombre total d'opérations de la page, codes des opérations aux bornes, boîte, et la forme de remplacement (D19). La page, après l'extraction et avant la pose, fait rendre chaque zone par le **moteur de page** existant (`createPdfEngine`, `pdf-render.ts:94-118` `renderTile`, toile par `PdfDom.tile`), étendu d'un filtre facultatif passé à `page.render({ operationsFilter })` (`pdf.mjs:23064`) qui garde toutes les opérations d'état et les seules peintures de la zone ; échelle de la page × 2, côté ≤ 2 048 px ; bitmap → PNG → média de la zone, posé en image au bon rang, avec le détourage de la zone en `clip`. La liste du moteur de page ne compte pas autant d'opérations, ou un code de borne diffère : la zone prend sa forme de remplacement (D19) et l'avis. | brief (« image de repli à la bonne place, jamais une perte ») ; D6 d'OG99 ; `pdf-render.ts:94-118` | oui |
| D19 | Forme de remplacement d'une zone (CLI, ou rendu refusé) | Aucun canevas dans la CLI (`pdf-node.ts:1-12`, D33 et D39 de cli-lot3) : la zone garde son contour, en couleur unie (première couleur du motif, sinon gris `#808080`), et une ligne d'avis « motif rendu en couleur unie ». Même forme quand le rendu de D18 échoue dans l'application. | `NO_RASTER_SUFFIX` (`pdf-node.ts:31`) | oui |
| D20 | Dégradé sur un trait ou un texte | Couleur du dégradé en t = 0,5. | D2 | oui |
| D21 | Matrice du motif | `setFillColorN` : la matrice du motif part du repère du flux parent (page, ou forme XObject courante), pas du CTM ; `shadingFill` : CTM courant. L'extracteur garde le repère de base de chaque forme XObject. | ISO 32000-1 § 8.7.3 (convention générale) ; `handleColorN` (`pdf.worker.mjs:41172`) | oui |
| D22 | Rendu Canvas du dégradé | `paintShape` : tracé, puis `save` ; `clip` ; `transform(boîte × m)` ; `createLinear/RadialGradient` ; `fillRect` couvrant ; `restore`, puis le trait. Rugosité ou hachures : couleur `fill` (le tracé roughjs ne porte pas de dégradé). Même fonction pour l'écran, la vignette, le PNG et l'export. | D7 de C12 (même code de dessin) ; `paintShape` (`canvas2d.ts:377`) | oui |
| D23 | Rendu Canvas du détourage | `paintImage` : après l'orientation et le rognage, `beginPath` + `traceRings` (en pixels source, décalés du rognage) + `clip("evenodd")`, puis `drawImage`. Le contexte enregistreur le connaît déjà (`clip`). | `paintImage` (`canvas2d.ts:794`) ; `traceRings` (`canvas2d.ts:110`) ; `record-ctx.ts:229` | oui |
| D24 | Export PDF du dégradé | L'enregistreur gagne `createLinearGradient`, `createRadialGradient` et un code d'opération « remplissage dégradé » (matrice, genre, points, arrêts RVBA) ; `pdf.rs` (krilla 0.8.2) l'écrit en dégradé PDF natif. Module `formats` seulement (marge 338 434 o), plafond inchangé. | `record-ctx.ts:1-7` (« méthode absente lève ») ; table T11 (`pdf.rs`) | oui |
| D25 | Export BoardList (`.iwb`, `.ubz`) | Dégradé écrit en couleur `fill` avec l'avis « dégradé exporté en couleur unie » ; image écrite entière avec l'avis « détourage d'image non exporté (image entière écrite) ». | `EXPORT_LABELS` (`board-io.ts:548`) | oui |
| D26 | Flux BoardList | Codes **page seulement** : 16 = suffixe dégradé d'une forme ou d'un polygone ; 17 = suffixe détourage d'une image. `board.rs` ne les lit ni ne les écrit, aucun flux qui les porte ne part vers Rust (comme le code 15 des tableaux). | `BOARD_TABLE_OP` (`board-list.ts:46-49`) | oui |
| D27 | Pose dans le document | Forme : `AddShape` (ou la pose polygone existante) puis `SetStyle { gradient }` ; image : `AddImage { clip }` ; fond : `SetBackdrop`. Refus du cœur : la forme reste en couleur unie, comptée en illisible (D8b d'OG99), jamais un échec du fichier. | `placed`, `placePolygon`, `placeImage` (`board-io.ts:121`, `:304`, `:163`) | oui |
| D28 | Tableaux, flèches, fond plein | Un chemin à dégradé ou à motif n'entre ni dans un tableau (`findPdfTables` l'ignore), ni dans une flèche (`arrowTips`), ni dans `fullPageColor`. Remplissage puis contour du même tracé : un seul objet (règle D12 d'OG99 gardée). | OH67 `pdf-tables.ts` ; `arrowTips` (`pdf-board.ts:65`), `fullPageColor` (`:98`) | oui |
| D29 | Corpus | Trois fabriques, aucun PDF commité : (a) `pdf-lib` (`scripts/essais/fabriques/pdf.mjs`, nouvelle `pdfDegrades()`) pour les tests et `verifier.sh` ; (b) LibreOffice `scripts/essais/fabriques/oh68-corpus.py` (fodp/fodg → `soffice`) ; (c) impression Chromium `scripts/essais/fabriques/oh68-chrome.mjs` (HTML → `page.pdf()`). Corpus du critère : **diapo à fond dégradé**, **forme à motif**, **image détourée en cercle**, **logo à détourage complexe** (image sous un chemin à plusieurs contours avec trou), chacun en (b) et en (c) = 8 PDF, écrits sous `~/.cache/tmp/oh68-corpus/`. `~/telechargements-roomboard/pdf/` : aucun fichier à dégradé repéré, non utilisé. | brief ; précédents `og58-corpus.py`, `oh67-corpus.py` | oui |
| D30 | Mesure « avant » et « après » | `scripts/essais/dist-avant.sh` construit l'application de la base ; `scripts/essais/oh67-pdf-ssim.mjs` étendu (options `--label`, `--sans-identite`, colonne perte) compare avant et après à la page rendue par pdf.js, dans la même passe. Par page : SSIM avant → après, **perte** (part des pixels encrés de la référence restés blancs dans l'import), éléments (`data-elements`) avant → après, temps `pdf-extraction` et `pdf-pose`. Critère : SSIM après ≥ avant par page et en moyenne par fichier ; perte après ≤ avant. Résultats dans `docs/essais/oh68-pdf-degrades.md`. Jamais par `verifier.sh`. | brief (« SSIM au moins égal … mesuré avant et après ») ; `oh67-pdf-ssim.mjs:1-14` | oui |
| D31 | Essai navigateur | `scripts/essais/oh68-pdf-degrades-navigateur.mjs`, joué par `verifier.sh --e2e` sur les PDF `pdf-lib` ; `--corpus` joue les 8 PDF (b) et (c) hors `verifier.sh`. Captures 2x dans `docs/design/captures/imports-pdf-degrades/`. | brief ; précédent `og99-pdf-modifiable-navigateur.mjs` | oui |
| D32 | CLI | `state` montre `shape.gradient` et `image.clipped` ; `run` accepte `SetStyle { gradient }` (avec ou sans `fill`, règle D6) et `AddImage { clip }`. `FORMAT_LOTS` : ligne `.roomboard` (`formats.ts:69`, clés `gradient` et `clip`), ligne `.pdf` (`:72`, dégradés, détourages, forme de remplacement de D19), lignes `.iwb` et `.ubz` (`:73-74`, avis de D25). Tests et `scripts/essais/cli-essai.mjs` mis à jour. | profil, D15 du cadrage cli | oui |
| D33 | Réglage à l'écran | Aucun. Le panneau de style montre la couleur `fill` ; en choisir une retire le dégradé (D6). | brief ; décision 0340 | oui |
| D34 | Taille Wasm | Mesurée après chaque tâche Rust par `~/.cache/tmp/oh68-mesure/wasm.sh`, `main` du jour intégré d'abord. **Budget cible : 7 000 o au module principal** (§ 1) : T2 (dégradé) ≤ 4 000 o, T8 (détourage) ≤ 3 000 o. Le maximum vit en TS : le cœur ne fait que lire, contrôler et écrire deux tableaux positionnels (D3, D10), sans structure de vue sérialisée. **Ordre des coupes** si une mesure dépasse ou si la marge passe sous 40 960 o : (1) le dégradé linéaire reste toujours ; (2) le détourage d'image sort du cœur : il est appliqué aux pixels (alpha mis à 0 hors du contour, côté TS), l'image reste déplaçable et rognable, le critère « détourage enregistré » est alors écrit en reste ; (3) le dégradé radial sort du cœur : `kind` « radial » refusé, la forme radiale passe au repli en image (D18). Sous 40 960 o même après les coupes : arrêt et rapport. Aucun plafond touché, `opt-level = "z"` refusé. | brief ; décision 0329 ; `verifier.sh:83` | — |

## 3. Carte d'impact

Graphe interrogé (deux requêtes du brief) : réponses bruitées (essais de design, fabriques d'images) ; la carte vient de la
recherche texte et de la lecture. Colonne V/S : V lu dans le code, S supposé (« à vérifier par le plan »).

### Cœur Rust (schéma)

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `crates/roomboard-core/src/element.rs:247` (`ShapeView`) | oui | champ `gradient` facultatif, tableau positionnel rendu brut (D3) | V |
| `crates/roomboard-core/src/element.rs:119` (`ImageView`) | oui | `clipped` (`skip_serializing_if` faux) | V |
| `crates/roomboard-core/src/commands.rs:606` (`read_shape`) | oui | lecture tolérante de `gradient` | V |
| `crates/roomboard-core/src/commands.rs:132` (`AddImage`) | oui | champ `clip` facultatif, contrôlé | V |
| `crates/roomboard-core/src/commands.rs:1447` (`cmd_shape_to_polygon`) | non | garde les autres clés (dont `gradient`) | V |
| `crates/roomboard-core/src/style.rs:22`, `:116` | oui | `StylePatch.gradient`, validation, `fill` retire `gradient` | V |
| `crates/roomboard-core/src/fill.rs:103` (`cmd_fill`) | oui | intérieur rempli au pot : retire `gradient` | V |
| `crates/roomboard-core/src/fill_element.rs:44` (`read_fill`) | oui | lecture des contours sortie en aide commune (fill et clip) | V |
| `crates/roomboard-core/src/query.rs:73` (`fill_rings`) | oui | rend aussi le `clip` d'une image | V |
| `crates/roomboard-core/src/image.rs` (`SetImageParams`, `restore`) | non | ne touchent pas `clip` ; test à garder vert | V |
| `crates/roomboard-core/src/copy.rs:1-7` | non | recopie profonde de toutes les clés (copier, `.rbitem`, fragments) | V |
| `crates/roomboard-core/src/gradient.rs` | oui (neuf) | lire, contrôler, écrire `gradient` | V |

### Pont Wasm et faux cœur

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `crates/roomboard-wasm/src/lib.rs:1653-1686` (`set_style`, 32 paramètres) | oui | paramètres `gradient` (forme la moins chère à mesurer : `Vec<f64>` + `Vec<String>`, ou `JsValue`) | V |
| `crates/roomboard-wasm/src/lib.rs:876` (`add_image`) | oui | paramètre `clip` à plat `[n, x, y, …]` | V |
| `crates/roomboard-wasm/src/lib.rs:1819` (`fill_rings`) | non (code) | délègue au cœur | V |
| `apps/web/src/core/api.ts:132`, `:257`, `:274`, image | oui | `AddImage.clip`, `LookPatch.gradient`, `ShapeData.gradient`, `ImageData.clipped`, doc de `fillRings` | V |
| `apps/web/src/core/wasm-core.ts:869` et `set_style`, `add_image` | oui | passage des champs | V |
| `apps/web/src/core/fake-core.ts:356`, `:2787`, `:2921` | oui | parité : `gradient`, retrait par `fill` et pot, `clip`, `fillRings` des images | V |
| `apps/web/src/core/wasm-core.contract.test.ts`, `fake-geometry-parity.test.ts` | oui | contrat vrai/faux cœur | V |

### Import PDF (TS)

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/platform/pdf-objects.ts:330-400` (`extractPdfPage`, `Graphic`) | oui | pile de détourage, peinture (dégradé, motif), `shadingFill`, `setFillColorN`, repère de base des formes XObject, `clips` et `unsupported` remplacés | V |
| `apps/web/src/platform/pdf-objects.ts:388` (`paintPath`, clip compté) | oui | le détourage devient un chemin gardé | V |
| `apps/web/src/platform/pdf-objects.ts:197` (`flatten`, 8 pas) | oui | pas réglable par tolérance pour les détourages | V |
| `apps/web/src/platform/pdf-board.ts:98`, `:111`, `:310` | oui | dégradé et détourage vers le flux, fond SVG, repli, exclusions D28 | V |
| `apps/web/src/platform/pdf-tables.ts` | oui (une garde) | ignore les chemins à peinture (D28) | V |
| `apps/web/src/platform/board-list.ts:18`, `:46` | oui | codes 16 et 17, `BoardObject` (`gradient?`, `clip?`) | V |
| `apps/web/src/platform/pdf-objects-reader.ts:21-30` (`PDF_OBJECTS_OPTIONS`) | non | D6 d'OG99 gardé (D18) ; `PdfPagePart` gagne les demandes de zones | V |
| `apps/web/src/platform/pdf-objects-worker.ts` | non | aucun rendu dans le Worker | V |
| `apps/web/src/platform/pdf-render.ts:94-118` (`renderTile`, `PdfDom.tile`) | oui | filtre d'opérations facultatif pour le repli (D18) | V |
| `apps/web/src/app/board-io.ts:163`, `:304`, `:432` | oui | pose : `SetStyle{gradient}`, `AddImage{clip}`, fond SVG | V |
| `apps/web/src/app/pdf-editable.ts:121` (`readEditablePdf`) | oui | rend les zones par le moteur de page (dépendance facultative, absente de la CLI), sinon forme de remplacement et avis ; médias SVG | V |
| `apps/web/src/platform/image-import.ts:116` (`headerDecode`) | non | lit déjà la taille d'un SVG (`probeSize`) | V |

### Rendu

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/engine/render/canvas2d.ts:377` (`paintShape`) | oui | dégradé (D22) | V |
| `apps/web/src/engine/render/canvas2d.ts:794` (`paintImage`), `:1183` (`pathOf`) | oui | détourage (D23), cache du chemin | V |
| `apps/web/src/engine/render/canvas2d.ts:877` (fantôme de forme) | oui | passer `gradient` au `ShapeData` construit à la main | V |
| `apps/web/src/engine/tools/line-edit.ts:188` (`EditOverlay.shapes`) | oui | le fantôme du glisser d'un sommet porte `gradient`, sinon l'aperçu passe en couleur unie | V |
| `apps/web/src/engine/render/fake-ctx.ts` | oui | `createLinearGradient`, `createRadialGradient` pour les tests du rendu | V |
| `apps/web/src/engine/render/sketch.ts` | non | rugosité : couleur `fill` | V |
| `apps/web/src/engine/render/webgl2.ts` | non | ne dessine aucune forme | V |

### Export

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/engine/render/record-ctx.ts:7`, `:210` | oui | dégradés enregistrés, nouveau code | V |
| `crates/roomboard-formats/src/pdf.rs:193`, `:357` | oui | lecture du code, dégradé krilla (`LinearGradient`, `RadialGradient` avec `transform`, krilla 0.8.2 `graphics/paint.rs:16`, `:54`) | V |
| `apps/web/src/app/pdf-overlay-vector.ts`, `apps/cli/src/pdf-node.ts` | non (code) | passent par l'enregistreur ; la CLI ne fournit pas le rendu des zones (D19) ; tests à garder verts | V |
| `apps/web/src/app/board-io.ts:542` (`EXPORT_LABELS`), `objectOf` | oui | avis D25 | V |
| `apps/web/src/app/pdf-export.ts` | non | n'exporte ni fond de page ni fond image (comportement actuel) | V |

### CLI, essais, documentation

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/cli/src/formats.ts:69`, `:72`, `:73-74` (`.roomboard`, `.pdf`, `.iwb`, `.ubz`) | oui | D32 | V |
| tests de la CLI `pdf-node.test.ts`, `import.test.ts`, `convert.test.ts`, `formats.test.ts` | oui | forme de remplacement (D19), `state`, lignes de formats | S |
| `scripts/essais/cli-essai.mjs` | oui | D32 | V |
| `scripts/essais/fabriques/pdf.mjs`, `oh68-corpus.py`, `oh68-chrome.mjs` | oui | D29 (écriture brute des motifs par pdf-lib : S) | S |
| `scripts/essais/oh67-pdf-ssim.mjs`, `dist-avant.sh` | oui / non | D30 | V |
| `scripts/essais/oh68-pdf-degrades-navigateur.mjs`, `scripts/verifier.sh` (bloc `--e2e`) | oui | D31 | V |
| `docs/essais/taille-wasm.md`, `docs/essais/oh68-pdf-degrades.md` | oui | tailles et mesures | V |

### Tests à garder verts (non touchés)

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/engine/zone-s6-banc.test.ts:111` (empreinte S6) | non | l'aide commune des contours ne change aucun anneau : empreinte identique | V |
| `apps/web/src/platform/pdf-tables.test.ts`, `oh67-tableaux-pdf-navigateur.mjs` | non | OH67 inchangé | V |
| `og99-pdf-modifiable-navigateur.mjs`, `oh73-texte-pdf-navigateur.mjs`, `og91-texte-fidele-navigateur.mjs`, `oh69-imports-word-navigateur.mjs`, `c12-pdf-navigateur.mjs` | non | voies voisines | V |
| `crates/roomboard-core/src/commands.rs:4158` (`image_and_backdrop_reload_keep_bytes`) | non (modèle) | patron du test « recharger garde les octets » des deux clés neuves | V |

### Effets de bord sur l'existant

- Un PDF de LibreOffice (Impress, Draw, et Word par OH69) importé autrement : bandes reconnues en une forme, mosaïques en
  une image, contenu coupé au détourage. Couvert par `pdf-steps.test.ts`, `pdf-board.test.ts` et la mesure D30 ;
  l'essai `oh69-imports-word-navigateur.mjs` reste vert.
- Choisir une couleur de fond ou remplir au pot une forme à dégradé retire le dégradé : tests de `style.rs`, `fill.rs`,
  `fake-core.test.ts`.
- `fillRings(id)` rend aussi les contours d'une image détourée : `canvas2d.test.ts` (aucun fill dessiné pour une image) et
  contrat.
- Export `.iwb`/`.ubz` : deux avis neufs (D25) : `board-io.test.ts`.
- `state` de la CLI : deux champs neufs : tests de la CLI et `cli-essai.mjs`.
- Taille du module principal : +X o (budget 22 187 o) : `docs/essais/taille-wasm.md`, `verifier.sh`.

### Chantiers en cours

- PR 128 `feat/oh46-maths` (worktrees `oh46-maths`, `oh46-formule`) : `api.ts`, `fake-core.ts`, `wasm-core.ts`,
  `canvas2d.ts`, `commands.rs`, `roomboard-wasm/src/lib.rs`, contrat ; +4,6 Ko au module principal.
- PR 131 `feat/og92-classeurs-fideles` : `api.ts`, `fake-core.ts`, `wasm-core.ts`, `commands.rs`, `roomboard-wasm` et
  `roomboard-formats-wasm` ; taille non mesurée.
- Worktree `oh13-cacher-montrer` (sans PR vue) : `board-io.ts`, `board-list.ts`, `canvas2d.ts`, `pdf-tiles.ts`,
  `element.rs`, `document.rs`, `commands.rs`, `lib.rs`, faux cœur ; +10 Ko au module principal.
- Aucun autre worktree ni PR ouverte sur `pdf-objects.ts`, `pdf-board.ts`, `record-ctx.ts`, `pdf.rs`.

### Termes cherchés

- Graphe : `graphify query "remplissage des formes et rendu Canvas"`, `graphify query "PDF modifiable, chemins et
  images"` (`--budget 1500`).
- Texte : `gradient|shading` dans `crates/` (rien) ; `same_value` (`fill.rs`) ; `renderTile|PdfDom` ; `rgbOf|hexOf` ;
  `insidePoly` ; `clipSegment|Liang` ; `EditOverlay|shapes:` (`line-edit.ts`) ; `createLinearGradient` (`fake-ctx.ts`) ; `clip` dans `crates/roomboard-core/src` (seulement `page_clip`) ;
  `dégradé|gradient` dans `apps/web/src` (fonds du pack `backgrounds/svg.ts`, `drawn.ts`) ; `shadingFill|setFillColorN|
  constructPath` ; `unsupported|\.clips` ; `fill_rings|fillRings` ; `SetBackdrop` ; `headerDecode|IMAGE_KIND_OF_EXT` ;
  `plafond|1572864` ; `FIDELITY_MIN|TABLE_FIDELITY` ; `OffscreenCanvas|CanvasFactory|operationsFilter` (pdf.js) ;
  `shape\.fill` ; `locked` (rien) ; `isFillable`.

### Modules à réutiliser ou à étendre

| besoin du chantier | module existant (chemin:ligne) | interface appelée ou étendue | décision |
|---|---|---|---|
| Lire, contrôler et écrire le dégradé (Rust) | aucun (`gradient`, `shading` : rien dans `crates/`) | `crates/roomboard-core/src/gradient.rs` : `read_gradient(txn, e) -> Option<GradientView>`, `GradientInput::check(&self) -> Option<GradientView>`, `gradient_prelim(&GradientView) -> In` | nouveau module (DA1) |
| Patch de style | `style.rs:22` `StylePatch`, `:116` `writes_for` | champ `gradient: Option<Option<GradientInput>>` ; `fill` écrit retire `gradient` | étendre |
| Couleur `#rrggbb` stricte | `image.rs` `parse_rgb_hex` | appel | réutiliser |
| Matrice valide | `commands.rs` `valid_matrix` | appel | réutiliser |
| Contours d'un détourage (lecture, contrôle) | `fill_element.rs:44` `read_fill` (boucle des `contours`) | aide `read_contours(out: Option<Out>) -> Option<Vec<Vec<f64>>>` sortie de `read_fill` | étendre |
| Contours vers TS | `query.rs:73` `fill_rings`, `lib.rs:1819`, `api.ts:527` | rend le `clip` d'une image | étendre |
| Écriture du détourage | `commands.rs:132` `AddImage` | champ `clip: Option<Vec<Vec<f64>>>` | étendre |
| Mathématique du dégradé côté TS (repère, couleur à t, réduction des arrêts, SVG) | aucun (`backgrounds/svg.ts:47` `gradientSvg` : deux couleurs, angle, 1920 × 1080 fixes) | `apps/web/src/core/gradient.ts` : `gradientFrame(s: ShapeData): Matrix`, `colorAt(g, t): string`, `reduceStops(stops, max)`, `gradientSvg(g, w, h): string` | nouveau module (DA2) ; `gradientSvg` du pack gardé (entrées différentes, assets déjà hachés : non net) |
| Tracer des anneaux `[n, x, y…]` | `canvas2d.ts:110` `traceRings` | appel sur `ctx` (chemin courant, connu de l'enregistreur) | réutiliser |
| Dessiner une forme | `canvas2d.ts:377` `paintShape` | branche dégradé | étendre |
| Dessiner une image | `canvas2d.ts:794` `paintImage` | détourage | étendre |
| Export vectoriel | `record-ctx.ts:7`, `pdf.rs:193` | code « remplissage dégradé » | étendre |
| Matrices | `core/shapes.ts` `applyMatrix`, `composeMatrix`, `IDENTITY_MATRIX` | appel | réutiliser |
| Aplatir les courbes | `pdf-objects.ts:197` `flatten` | pas par tolérance | étendre |
| Classer le contour du détourage | `pdf-objects.ts:222` `classify` | appel | réutiliser |
| Réduire un contour | `board-io.ts:240` `reducePolygon` (privé) | export, appel | réutiliser |
| Reconnaître un dégradé en bandes | aucun | `apps/web/src/platform/pdf-steps.ts` : `findSteppedGradients(p: PdfPageObjects): { gradients: SteppedGradient[]; consumed: Set<number> }` (patron `findPdfTables`) | nouveau module (DA3) |
| Couper un polygone ou un trait par un détourage convexe | `clipSegment` (`grid-cache.ts:80`, Liang-Barsky contre un rectangle d'axes, privé : ne coupe pas un convexe quelconque, non net) ; `i_overlay` en Rust (coûteux en Wasm) | `apps/web/src/platform/clip-convex.ts` : `clipPolygon(ring, convex): number[]`, `clipPolyline(points, convex): number[][]`, `isConvex(ring): boolean` | nouveau module (DA4) |
| Repli en image (rendu) | moteur de page `createPdfEngine`, `pdf-render.ts:94-118` (`renderTile`, `PdfDom.tile`) | filtre d'opérations facultatif de `renderTile` | étendre (DA5) |
| Repli en image (pixels → PNG) | `PdfBoardPixels` (`pdf-board.ts:28`), `encodeBoardImages` (`pdf-board.ts:358`), `encodePng` | appel | réutiliser |
| Couleurs `#rrggbb` ↔ RVB | `rgbOf`, `hexOf` (`board-list.ts:86-88`) ; voisins `fading-ink.ts:54`, `pixel-runner.ts:216` | appel de `rgbOf`/`hexOf` | réutiliser |
| Point dans un polygone (échantillonnage de D17) | `insidePoly` (`apps/web/src/instruments/model.ts:188`) | export, appel | réutiliser |
| Fond de page image | `board-io.ts:175` `placeBackdrop`, code 13 | appel avec le SVG | réutiliser |
| Pose polygone | `board-io.ts:225` `placePolygon` | puis `SetStyle{gradient}` | étendre |
| Flux | `board-list.ts:18` `BOARD_OP`, `:46` code 15 | codes 16, 17 | étendre |
| Mesure SSIM | `scripts/essais/oh67-pdf-ssim.mjs`, `ssim.mjs`, `dist-avant.sh` | options `--label`, `--sans-identite`, colonne perte | étendre |
| Fabriques | `fabriques/pdf.mjs`, `og58-corpus.py` (patron) | `pdfDegrades()` ; scripts neufs `oh68-corpus.py`, `oh68-chrome.mjs` | étendre / nouveau script (aucune fabrique de dégradé ni d'impression Chromium) |
| Essai navigateur | `scripts/essais/commun.mjs` (`dropFile`, `choosePdf`, `pdfMeasures`, `serve`) | appel | réutiliser |

## 4. Hypothèses à revoir

**Niveau 1 — difficiles à défaire ou visibles des utilisateurs**

- H1 (D3, D10) : forme stockée de `gradient` et de `clip` dans le fichier ; défaite libre jusqu'à la première release
  (U3), figée ensuite.
- H2 (D4) : le dégradé s'étire avec la boîte quand on redimensionne (comme PowerPoint et LibreOffice), au lieu de garder
  son angle et sa taille.
- H3 (D9) : un fond de diapo dégradé devient un fond image SVG, ni forme ni dégradé modifiable ; l'export PDF ne
  l'écrit pas (il n'écrit aujourd'hui aucun fond de page).
- H4 (D6, D33) : choisir une couleur de fond ou remplir au pot efface le dégradé, sans moyen de le reposer à l'écran.
- H5 (D16, D18) : une mosaïque, un motif pavé, un maillage ou un vecteur coupé par un détourage non convexe arrive en
  **une image** : fidèle, déplaçable, mais plus modifiable forme par forme.
- H6 (D17) : seuils de la reconnaissance des bandes (8 bandes, écart moyen 6/255, max 24/255), réglés sur LibreOffice
  26.2 ; un autre producteur peut rester en bandes.
- H7 (D34) : budget visé de 7 000 o (22 187 o sur `main`, 7 563 o après OH46 et OH13, OG92 non mesurée) ; au-delà,
  ordre des coupes de D34 : le détourage passe aux pixels, puis le radial au repli en image.
- H7b (D15c, D15d) : un dégradé sous un contour à trou part en image ; un texte détourant une image ou un dégradé devient
  un texte de couleur unie.

**Niveau 2**

- H8 (D7) : `Extend` faux lu comme vrai.
- H9 (D5, D8) : 32 arrêts au plus.
- H10 (D13) : `W` lu pair-impair.
- H11 (D14) : détourage rectangulaire d'axes écrit en `crop`.
- H12 (D15) : texte jamais coupé par un détourage.
- H13 (D19) : couleur unie et avis dans la CLI à la place du repli.
- H14 (D20) : dégradé de trait ou de texte en couleur unie.
- H15 (D22) : rugosité ou hachures de RoughJS : couleur unie.
- H16 (D18) : échelle × 2 et 2 048 px au plus pour le repli.
- H17 (D16) : seuil de 64 peintures pour rastériser un groupe sous détourage.
- H18 (D11) : clic sur la partie détourée (transparente) d'une image : l'image se sélectionne encore (boîte rectangle),
  comme ses pixels transparents aujourd'hui.
- H19 (D18) : la liste d'opérations du moteur de page (ouvert avec d'autres options que l'extraction) a les mêmes indices
  que celle de l'extraction : **à vérifier par le plan** en première tâche (comparaison sur le corpus) ; écart : la zone
  prend sa forme de remplacement (D19).
- H20 (D24) : vérifiée par la contre-relecture : krilla 0.8.2 a `LinearGradient` et `RadialGradient` avec `transform`
  (`graphics/paint.rs:16`, `:54`).
- H21 (D29) : écriture par pdf-lib d'un motif de dégradé et d'un motif pavé en opérateurs bruts : à vérifier par le plan ;
  repli : PDF imprimé par Chromium (`page.pdf()`) au moment de l'essai, jamais commité.
- H22 (D29) : fond de diapo d'Impress rendu en bandes sous le détourage de la page, comme Draw : à vérifier par le plan.

## 5. Décisions d'architecture

**DA1 — Dégradé du cœur dans `gradient.rs`.**
Contexte : aucun code de dégradé dans `crates/` ; budget Wasm de 7 000 o (§ 1, D34). Décision : module neuf réduit au
contrôle d'un tableau positionnel (D3) ; lecture, écriture et comparaison passent par `Any` tel quel ; tout calcul (repère,
couleurs, rendu, SVG) en TS. Interface : `valid_gradient(&[Any]) -> bool`, `read_gradient(txn, e) -> Option<Vec<Any>>`
(illisible : `None`) ; `ShapeView.gradient: Option<Vec<Any>>` (ou la forme la moins chère mesurée), `StylePatch.gradient`. Conséquences : parité dans `fake-core.ts` et le
contrat ; test « recharger garde les octets » ; taille mesurée à la tâche.

**DA2 — Mathématique du dégradé dans `apps/web/src/core/gradient.ts`.**
Contexte : rendu, export, import et fond SVG ont besoin du même repère et des mêmes couleurs. Décision : un module pur,
sans DOM, lu par le Worker, la page et la CLI : `gradientFrame`, `colorAt`, `reduceStops`, `gradientSvg`, `toUnit(g,
frame)` (dégradé en repère de page → repère unité de la forme). Conséquences : un seul calcul, testé seul ; le fond du
pack garde sa fonction.

**DA3 — Dégradés en bandes reconnus par `platform/pdf-steps.ts`.**
Contexte : LibreOffice écrit 128 bandes sous un détourage. Décision : module pur au patron de `pdf-tables.ts`, joué par
`pdfPageToBoard` avant les tableaux ; il rend les dégradés reconnus et les chemins consommés ; toute reconnaissance est
vérifiée par échantillonnage, sinon rien n'est consommé. Conséquences : un dégradé LibreOffice devient une forme ; un échec
retombe sur D16.

**DA4 — Coupe convexe côté TS (`platform/clip-convex.ts`).**
Contexte : formes et traits débordent du détourage ; le cœur a `i_overlay`, mais l'appeler depuis le Worker coûterait au
module principal. Décision : Sutherland-Hodgman et Liang-Barsky en TS, détourage convexe seulement. Conséquences : vecteurs
coupés restés modifiables ; un détourage non convexe passe au repli (DA5).

**DA5 — Repli en image rendu par le moteur de page.**
Contexte : motifs pavés, maillages, masques doux ne tiennent pas dans le cœur ; D6 d'OG99 interdit la toile hors écran
dans le Worker d'extraction. Décision : l'extraction rend des demandes `PdfZone { page, keep: number[], total: number,
edges: [number, number], box, fallback: BoardObject }` dans `PdfPagePart.zones` ; `readEditablePdf` reçoit la dépendance
facultative `renderZone?(zone): Promise<Blob | null>`, fournie par la page avec `renderTile(i, scale, tile, signal,
filter?)` de `pdf-render.ts:94-118`, absente de la CLI ; image obtenue : PNG en média de la zone ; sinon `fallback`.
Conséquences : Worker et CLI inchangés dans leurs options ; contrôle `total`/`edges` contre une liste d'opérations
différente ; tâche première de vérification (H19).

**DA6 — Détourage d'image par `clip` et `fillRings`.**
Contexte : une image détourée sort en rectangle ; `SetImageParams` réécrit l'état complet des réglages. Décision : clé
`clip` à part, écrite par `AddImage`, lue par `fillRings(id)`, aide `read_contours` partagée avec `fill`. Conséquences :
outils Rogner, Retourner et Rétablir intacts ; aucun outil pour retirer le détourage (hors périmètre).

**DA7 — Export du dégradé par l'enregistreur et krilla.**
Contexte : l'export vectoriel rejoue le dessin de l'écran (`record-ctx.ts`). Décision : l'enregistreur imite
`createLinearGradient`/`createRadialGradient` ; un code neuf de la liste d'affichage ; `pdf.rs` écrit un dégradé natif.
Conséquences : écran, PNG, export de la page et de la CLI suivent les mêmes valeurs ; module `formats` seul touché côté Rust.

**DA8 — Découpage probable en lots et tâches (pour le plan).**
Contexte : priorité du brief : dégradé linéaire, puis détourage, puis le reste. Décision :
- Lot A (dégradés) : T1 `core/gradient.ts` ; T2 cœur `gradient.rs` + `StylePatch` + `cmd_fill` + vue + pont + faux
  cœur + contrat + mesure Wasm ; T3 rendu Canvas (D22) ; T4 enregistreur + `pdf.rs` (D24) ; T5 extraction des dégradés
  natifs (D1a, D21) + flux code 16 + pose + fond SVG (D9) ; T6 `pdf-steps.ts` (D17) ; T7 export BoardList (D25) + CLI
  (D32).
- Lot B (détourages) : T8 cœur `clip` + `read_contours` + `fill_rings` + pont + faux cœur + mesure Wasm ; T9 rendu du
  détourage ; T10 pile de détourage de l'extracteur, images détourées (D10, D14), coupe convexe (`clip-convex.ts`), flux
  code 17, pose.
- Lot C (le reste) : T11 vérification des indices d'opérations entre extraction et moteur de page (H19), puis repli en
  image par `renderTile` filtré (D16, D18, DA5), forme de remplacement (D19), détourages imbriqués et à trous (D15b, D15c),
  texte détourant (D15d).
- Budget Wasm par tâche : T2 ≤ 4 000 o, T8 ≤ 3 000 o (D34) ; coupe dans l'ordre de D34 dès qu'une mesure dépasse.
- Transverse : T12 fabriques (D29) ; T13 mesure SSIM étendue + mesure « avant » (D30) ; T14 essai navigateur, captures,
  `verifier.sh --e2e`, `docs/essais`.
Conséquences : T1, T12 et T13 partent en parallèle ; T2 et T8 se suivent (mêmes fichiers Rust, un build Rust à la fois) ;
mesure « avant » prise sur la base avant tout code. Si le temps manque : lot C écrit en restes.

## 6. Scénarios d'acceptation

- **S1** — Déposer la diapo LibreOffice à fond dégradé, choisir « Pouvoir modifier le texte et les images » : le fond est
  dégradé comme dans le PDF, le titre se réécrit, un clic dans le fond ne sélectionne rien ; SSIM après ≥ avant.
- **S2** — Déposer le PDF de Chromium à rectangle en dégradé linéaire et rond en dégradé radial : chaque forme est un
  seul élément ; l'agrandir étire le dégradé ; enregistrer, fermer, rouvrir le `.roomboard` : le dégradé est là ;
  exporter en PDF : pdf.js y lit un motif de dégradé.
- **S3** — Sur cette forme, choisir une couleur de fond dans le panneau de style : couleur unie ; Annuler : le dégradé
  revient.
- **S4** — Déposer le PDF à image détourée en cercle et celui du logo à détourage complexe : l'image est ronde, le trou
  du logo reste vide ; la déplacer et la rogner garde le détourage ; export PDF identique à l'écran.
- **S5** — Déposer le PDF à forme à motif (pavé de Chromium, mosaïque de LibreOffice) : une seule image à la bonne place,
  aucun débord ; la même commande `roomboard state --pdf editable` donne la forme en couleur unie et l'avis de la CLI ;
  un `.roomboard` d'avant OH68 s'ouvre à l'identique (empreinte S6 et tests de rechargement verts).

## 7. Hors périmètre

- Réglage ou édition d'un dégradé ou d'un détourage à l'écran (choix des couleurs, angle, retrait du détourage).
- Dégradé de page dans le cœur (fond de page en dégradé natif), et export PDF des fonds de page (absent aujourd'hui).
- Courbes de Bézier dans le cœur ; polygones à trous (limite d'OG99).
- Transparence par masque doux rendue en vecteurs (elle passe au repli en image du lot C).
- Écriture de `gradient` et `clip` dans `board.rs` (`.iwb`, `.ubz`) : couleur unie et image entière avec avis.
- Lots voisins : tableaux (OH67), texte d'une ligne et avis en bulle (OH73), texte fidèle (OG91), import lent (OH29),
  Word (OH69, qui profite de la même voie sans changement à lui), maths (OH46).
- Les dépôts autres que `roomboard`.

## 8. Portes immédiates

Aucune.
