# OG99 — PDF modifiable (imports lot 1, vague 1) — cadrage

## 1. Demande et gabarit

**Demande** : au dépôt ou à l'« Importer » d'un PDF, RoomBoard demande « Comment importer ce PDF ? » ; « Pouvoir modifier
le texte et les images » (présélectionné) pose chaque page en textes modifiables (paragraphes, police, taille, couleur,
gras, italique), images déplaçables et formes simples par le flux `BoardList` d'OG89 ; « Garder la page telle quelle »
garde l'import actuel.

**Gabarit** : `chantier` (40 questions) ; 35 consommées. Mode autonome : aucune question n'est allée à Jérôme.
Graphe présent et frais (`~/.cache/graphes/roomboard`, 2026-11-28 21:53), interrogé avant les lectures.

## 2. Décisions

| # | point | décision | source | réversible ? |
|---|---|---|---|---|
| D1 | Prérequis | OG89 est fusionnée dans la base (`f1f25f6d` contient `3d312270`) : le flux porte polygone rempli, alignement, portrait. | `docs/sessions/og99-pdf-modifiable-etat.md:7` ; coffre `0344` | — |
| D2 | Voie d'extraction | **pdf.js 6.5.438** (déjà dépendance) côté TS, regroupement maison porté du prototype OG58. pdfcraft écarté : il ne rend aucun tracé coloré et ne dépasse pdf.js que sur les paragraphes, déjà reconstruits par le prototype. | `apps/web/package.json:18` ; `notes-pdf-candidats.md` (verdict) ; comparaison faite à part, relayée par l'orchestrateur le 2026-11-28 | oui (extraction derrière `PdfPageObjects`, DA2) |
| D3 | Rust et Wasm | Aucun changement Rust : module principal et module `formats` identiques à l'octet (0 o). Tout vit côté TS. | brief (« ce qui peut vivre côté TS y vit ») ; OG89 D1 | oui |
| D4 | Ce que le cœur porte déjà (V) | Segments : `font` (1 à 48 caractères, sans `" \ ; { }`), `size`, `color`, `bold`, `italic`, `underline` (`api.ts:641`, `rich_text.rs:63`). Alignement `center`/`right` (`board-list.ts:37`). Image à matrice libre (`board-io.ts:128`, `AddImage.matrix`). Formes `rect`, `ellipse`, `line`, `arrow`, coins (`board-list.ts:33`). Polygone rempli (`board-io.ts:286`). Trait (`stroke`). Page portrait (`board-io.ts:398-405`). Texte tourné : matrice non uniforme passée par `Transform` (`board-io.ts:363-366`). **Manque, hors vague** : interligne (1,25 fixe, `text-layout.ts:13`), justifié, Bézier natif, format libre, polices incluses. | code lu | — |
| D5 | Représentation | Chaque page sort en `BoardListPage` (`board-list.ts:39`), codée par `encodeBoardList` (`:286`) dans le Worker, contrôlée sur la page par `decodeBoardList(ops, texts, budget)` (`:211`, budget `BOARD_MAX_OBJECTS` restant), posée par `buildBoardDocument` (`board-io.ts:387`). **Aucun code de flux neuf**, aucune commande de cœur neuve. | brief (« par le flux BoardList d'OG89 ») ; `notes-proto.md` « Coût estimé » | oui |
| D6 | Où vit l'extraction | **Worker neuf** `platform/pdf-objects-worker.ts`, qui charge pdf.js en processus dans le Worker (`globalThis.pdfjsWorker`, voie de la CLI `pdf-node.ts:33`). Pas le worker pdf.js existant (`pdf-worker.ts`) : il n'analyse que pour le rendu, et le parcours des opérateurs, le regroupement et l'encodage PNG tourneraient alors sur la page et la figeraient. Options : `fontExtraProperties: true`, `disableFontFace: true`, `isOffscreenCanvasSupported: false`, `isEvalSupported: false`, `verbosity: 0`, URLs `cmaps`, `standard_fonts`, `wasm` passées dans le message (le Worker n'a pas `document.baseURI`, cf. `pdf-load.ts:50-58`). | brief (« import en tâche de fond sans figer l'interface ») | oui |
| D7 | Protocole du Worker | Un message par page (flux de la page, images, polices vues, compte de caractères visibles, ms), puis `done` ; délai **d'inactivité** de 60 s remis à zéro à chaque page (`BOARD_WORKER_TIMEOUT_MS`, `board-reader.ts:31`), pas de délai global. `runOnce` ne rend qu'une réponse : `one-shot-worker.ts` gagne `runStream` (même module, même arrêt en `finally`). | `one-shot-worker.ts:19` | oui |
| D8 | Cœur d'extraction partagé | `extractPdfPage` et `pdfPageToBoard` sont purs (sans DOM) : joués par le Worker dans la page, en processus par la CLI (pdf.js déjà en processus), sur de vrais PDF fabriqués dans vitest. | `pdf-node.ts:33` ; `fabrique-pdf.test.ts:11` (pdf.js chargé en test) | oui |
| D9 | Texte | Un texte par paragraphe (blocs de `pdfjs-extraire.mjs`), lignes gardées par `\n` ; ligne coupée en morceaux là où un blanc dépasse 1,5 × la taille ; segments : police, taille, couleur, gras, italique (biais `|c| > 0,1·|d|` compris) ; texte invisible (mode 3) ignoré ; texte tourné : un texte par tronçon, matrice de rotation ; un titre seul centré sur la page reçoit `align: center` ; `justify` reste neutre. Haut de boîte = ligne de base − 0,76 × taille ; largeur = 1,06 × largeur + taille. Les trois corrections du prototype à l'extracteur sont reprises (`setTextMatrix` en `Float32Array`, rapprochement item ↔ run sur la même ligne, italique synthétique). | brief ; `pdf2rb.mjs:186-246` ; `notes-proto.md` « Extracteur » | oui |
| D10 | Échelle et format | Échelle = 1920 / largeur de page, comme le fond actuel (`fit: width`, `document.rs:207`). Page portrait si hauteur / largeur ≥ 1,25 (règle d'OG89) ; sinon paysage, débordement visible comme aujourd'hui. | coffre `0344` ; `document.rs:197-217` | oui |
| D11 | Images | Une image par dessin, matrice complète (rotation, échelle, miroir) : `m = [1/pxw, 0, 0, −1/pxh, 0, 1] ∘ ctm ∘ vue ∘ échelle`, `x = y = 0`, `w = pxw`, `h = pxh`. PNG encodé dans le Worker (fflate 0.8.3, déjà dépendance) ; un seul fichier par image du PDF (même XObject = même chemin `images/p<n>-<id>.png`) ; masque de pochoir peint de la couleur de remplissage ; masque doux : RGBA rendu par pdf.js. | `pdfjs-extraire.mjs` (`addImage`, `maskToRgba`) ; `apps/web/package.json:16` | oui |
| D12 | Formes | Rectangle d'axes → `shape rect` ; 4 Bézier fermées dont les ancres tombent sur l'ellipse inscrite → `shape ellipse` ; trait de 2 points → `shape line` ; trait + triangle plein de même couleur à son bout → `shape arrow` ; autre chemin rempli → `polygon` (courbes aplaties en 8 segments) ; chemin seulement tracé → `stroke` ; plusieurs sous-chemins → `group`. Plus de 514 sommets : réduits par `placePolygon` existant. Rectangle blanc pleine page ignoré ; rectangle d'une autre couleur pleine page → couleur de fond de la page. | `pdfjs-extraire.mjs` (`classify`) ; `pdf2rb.mjs:84-150` ; coffre `0345` | oui |
| D13 | Ordre d'empilement | Formes et images dans l'ordre du PDF, puis les textes au-dessus. | `notes-proto.md` « Limites » (ordre approché) ; défaut | oui |
| D14 | Hors vague | Dégradés, motifs, détourages, transparence des polygones, tableaux : non repris, sans avis dans cette vague (le sous-texte du choix 1 prévient). Comptés dans l'essai. | brief (hors vague) | oui |
| D15 | Table des polices | Module neuf `core/fonts.ts`, table unique qu'OH1 étendra (il la veut « réutilisable par tous les lecteurs d'import et par le rendu ») : nom PostScript → famille (préfixe `ABCDEF+` retiré, suffixes de graisse et de style retirés, `MT`/`PS` retirés, CamelCase séparé : `TimesNewRomanPS-BoldMT` → `Times New Roman`) ; équivalents de même largeur : Calibri → Carlito ; Cambria → Caladea ; Arial, Helvetica → Liberation Sans, Arimo ; Times New Roman, Times → Liberation Serif, Tinos ; Courier New, Courier → Liberation Mono, Cousine ; Arial Narrow → Liberation Sans Narrow ; puis remplaçants par genre (sans, serif, mono). | brief OH1 (table minimale) ; `pdf2rb.mjs:30-38` (`MAP`) | oui |
| D16 | Police « installée » | Sonde par mesure sur une toile de la page (`platform/font-probe.ts`) : absente si la largeur d'un texte témoin est égale avec et sans la police pour `monospace`, `serif` et `sans-serif`. Choix : police du PDF si installée ; sinon premier équivalent installé ; sinon premier remplaçant de son genre installé ; sinon segment sans `font` (police par défaut). Le document garde le nom de la **police posée**. Les polices livrées (OH1) ne sont pas faites ici. | brief étape 4 | oui |
| D17 | Avis de police | « Police Calibri absente : remplacée par Carlito, de même largeur. » (gabarit `Police <PDF> absente : remplacée par <posée>, de même largeur.`) pour un équivalent ; sans « , de même largeur » pour un remplaçant de genre ; « Police <PDF> absente : remplacée par la police par défaut. » en dernier recours. Une ligne par police, dans le message unique des avis de l'import (`boardWarningsMessage`, `board-files.ts:118`), dit par `say` comme les avis d'import actuels. | brief (libellé fixé) ; `workspace.ts:558` | oui |
| D18 | PDF scanné | Pré-passe `getTextContent` de toutes les pages (500 au plus) : aucun caractère non blanc et une image en page 1 → scan, arrêt sans extraire le reste. Contrôle final : aucun texte visible posé (texte invisible d'une reconnaissance) et au moins une image → scan. Alors message fixé « Ce PDF est une image scannée : son texte ne peut pas devenir modifiable. Il est importé tel quel. » et import « telle quelle » (`readPdfFile`). Un PDF sans texte ni image (dessin seul) s'importe modifiable. | brief ; `notes-pdf-candidats.md` (scan : 0 texte, 1 image) | oui |
| D19 | Modale | Composant neuf `ui/PdfImportDialog.tsx`, sur le patron de `BackgroundsDialog.tsx:214` (`role="dialog"`, `aria-modal`, piège du focus `FOCUSABLE` `:41`, styles du dialogue) avec `RadioChoices look="card"` (deux cartes, `min-block-size: 104px`, `rb.css:406-414`) ; boutons « Importer » (primaire, `--rf-violet-600`) et « Annuler », 48 px de haut au moins ; libellés mot pour mot ; icônes Lucide `text` (choix 1) et `wallpaper` (choix 2, la page en fond). **Porte visuelle** de fin de lot. | brief étape 3 ; `docs/design/charte.md` ; `design-cadrage.md:78` (48 px) ; coffre `0340` | oui |
| D20 | Gestes et clavier | Tactile : toucher une carte la choisit, toucher « Importer » importe, toucher le voile ne ferme pas. Clavier : focus sur la carte choisie à l'ouverture ; flèches = autre choix (`RadioChoices`) ; Entrée = Importer (sauf focus sur « Annuler ») ; Échap = Annuler ; Tab reste dans la boîte. Aucun clic droit ni appui long nécessaire. | règle de Jérôme (« tactile first et clavier second ») ; `RadioChoices.tsx:52` | oui |
| D21 | Branchement | `ws.openPdf` (`workspace.ts:543`) demande le mode par une dépendance facultative `askPdfMode?(name)` avant d'ouvrir, seulement sans `original` (PDF converti d'Office : inchangé). `pdfHandler` (`import.ts:209`) ne change pas : « Importer », glisser-déposer et lancement passent tous par lui, donc par le même choix. Annuler → `false`. Dépendance absente (tests, CLI) → mode page. | `import.ts:209-219`, `:288-307` ; graphe `affected pdfHandler` | oui |
| D22 | Pont page ↔ interface | Module neuf `app/pdf-choice.ts` : `createPdfChoice()` → `{ ask(name), pending(), answer(mode \| null) }` (signal Solid). `main.ts` passe `ask` à `createWorkspace` (`:371`) et l'objet à `App`, qui monte la boîte quand `pending()` n'est pas nul (patron des panneaux, `App.tsx:92`, `:850`). | code lu | oui |
| D23 | Plusieurs PDF d'un coup | Une question par PDF, dans l'ordre ; le choix 1 est présélectionné à chaque fois, sans mémoire. | brief (présélection) ; défaut | oui |
| D24 | Ouverture | `openPdfDocument(file, deps)` (`open-export.ts:58`) gagne `mode` (`"page"` par défaut) ; `"editable"` → `readEditablePdf` (`app/pdf-editable.ts`, neuf) ; scan → `readPdfFile` + avis. Mêmes refus que `readPdfFile` (chiffré, sans page, illisible) et même avis des 500 premières pages (`pdfFirstPagesMessage`, `pdf-convert.ts:22`). Approfondit le constat ouvert `architecture-constats.md:50` (`openPdfDocument` peu profond). | `pdf-convert.ts:49-86` ; `open-export.ts:57-61` | oui |
| D25 | Fluidité | Extraction dans le Worker ; pose par `buildBoardDocument` sur la page, avec une attente rendue entre deux pages (`BoardBuildDeps.yieldPage?`, facultatif, une ligne dans la boucle `board-io.ts:398`, rien quand absent) ; curseur d'attente par `withConversionMark` (`office-import.ts:203`, déjà monté `main.ts:369`). | brief étape 5 | oui |
| D26 | Mesures | Ms d'extraction par page (Worker), ms de pose par page, tâches longues de la page (`PerformanceObserver` `longtask`) et glisser de la sélection entière d'une page dense en 20 pas, relevés par l'essai et écrits dans `docs/essais/og99-pdf-modifiable.md`. Aucun chiffre à l'écran. Page dense : fabriquée (D27) ; tracemonkey p. 1 mesuré à la main si le fichier existe hors dépôt. | brief étape 5 ; `essai-proto.mjs` (gestes 3b, 3c) | oui |
| D27 | Fichiers d'essai | Fabriques pdf-lib dans `scripts/essais/fabriques/pdf.mjs` (+ `.d.mts`) : `pdfDiapos`, `pdfPolices`, `pdfScan`, `pdfDense`, qui reprennent le contenu de `fabriquer.py` (textes, couleurs, gras, italique, rectangle, ellipse, flèche, étoile remplie, image ; polices citées sans être incluses : Calibri, Lato, Comic Sans MS, Arial, Times New Roman, Courier New). Aucun PDF suivi (D43 de cli-lot3). `fabriquer.py` est **porté** (parties diapos et polices) dans `scripts/essais/fabriques/og58-corpus.py` ; l'essai `--corpus-og58` le joue avec LibreOffice pour le critère de fin, hors `verifier.sh`. | brief étape 6 ; `cli-lot3-cadrage.md:48` (D43) ; `fabriques/pdf.mjs:1-10` | oui |
| D28 | Essai e2e | Essai neuf `scripts/essais/og99-pdf-modifiable-navigateur.mjs` (patrons `essai-proto.mjs`, `c12-pdf-navigateur.mjs`), ajouté à `verifier.sh --e2e` ; aide `choosePdf(page, mode)` dans `commun.mjs`. Les essais qui déposent un PDF (`c12-pdf:67`, `:110`, `fonds:171`, `restes-og19-og14-og24:108`, `c16-office:105`) répondent « Garder la page telle quelle » par cette aide : une ligne chacun, rien d'autre ne change. | brief ; `verifier.sh:143`, `:144`, `:183`, `:190` | oui |
| D29 | Geste d'édition de l'essai | Outil Texte puis clic sur le texte (le double-clic de l'outil Sélection n'ouvre pas un texte tant que la PR #92 d'OG90 n'est pas fusionnée). | `notes-proto.md` « Geste d'édition » ; PR #92 (`select.ts`) | oui |
| D30 | CLI (D15 du profil) | Option neuve `--pdf <editable\|page>` sur `convert`, `state` et `import` ; défaut `page` (sorties inchangées) ; valeur inconnue → code 2. Ligne `.pdf` de `FORMAT_LOTS` (`formats.ts:65`), usage (`main.ts:36-48`), tests et `cli-essai.mjs` (cas `convert --pdf editable` sur `pdfDiapos` et sur `pdfScan`) mis à jour. | `.claude/chantier.md` § CLI ; `main.ts:135`, `:181`, `:225` ; `session.ts:184-210` | oui |
| D31 | Captures | 2x dans `docs/design/captures/imports-pdf/` : boîte (clair), focus clavier, diapos page puis modifiable, texte réécrit, avis de police, avis de scan ; par `--captures` de l'essai, jamais par `verifier.sh`. | brief étape 7 | oui |
| D32 | Vocabulaire | Libellés fixés mot pour mot ; aucun texte neuf ne dit un mot de `vocabulaire-interdit.json` (objet, rendu, pixel, asset…) ; aucune dette nouvelle dans `vocabulaire-dette.json`. Les chaînes internes du Worker ne sont jamais montrées (ou portent la dispense écrite). | coffre `0340` ; `apps/web/vocabulaire-interdit.json` | — |
| D33 | Dépendances | Aucune neuve (pdfjs-dist 6.5.438, fflate 0.8.3, pdf-lib 1.17.1 pour les fabriques). | brief (interdits) | — |
| D34 | Taille | Wasm : 0 o sur les deux modules (relevé avant et après). JS : le Worker embarque son pdf.js, la `dist` grossit ; chiffre relevé. | brief ; Jérôme : « Je me fout de savoir la taille du fichier d'installation » | oui |
| D35 | Hors zone | Empreinte S6 inchangée (cœur intact) ; lecture `.iwb`, `.ubz`, `.notebook` inchangée ; zone d'OG89 seulement étendue par `yieldPage?`. | `zone-s6-banc.test.ts` ; brief | — |

## 3. Carte d'impact

Le profil n'a pas de ligne « Surfaces d'impact » : rubriques déduites du graphe (`affected` de `buildBoardDocument`,
`readPdfFile`, `pdfHandler`, `encodeBoardList`, `withConversionMark`) et de la recherche texte.

### Extraction (neuf, `apps/web/src/platform`)

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `platform/pdf-objects.ts` (neuf) | oui | `extractPdfPage` : opérateurs, textes, lignes, blocs, chemins, images (DA2) | S |
| `platform/pdf-board.ts` (neuf) | oui | `pdfPageToBoard` : vers `BoardListPage` + images (DA2) | S |
| `platform/png-encode.ts` (neuf) | oui | PNG des images (fflate) | S |
| `platform/pdf-objects-worker.ts` (neuf) | oui | Worker : pdf.js en processus, pré-passe du scan, un message par page (DA1) | S |
| `platform/one-shot-worker.ts:19` | oui | `runStream` ajouté à côté de `runOnce` (D7) | V |
| `platform/pdf-load.ts:43` (`pdfjsBinding`) | non | réutilisé avec les options de D6 | V |
| `platform/pdf-worker.ts` | non | worker de rendu, inchangé (D6) | V |
| `platform/import-graph.test.ts` | non | garde : aucun import `platform/` → `app/` ; les nouveaux fichiers la respectent | V |

### Polices

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `core/fonts.ts` (neuf) | oui | table unique et choix de la police (DA3) | S |
| `platform/font-probe.ts` (neuf) | oui | sonde « installée » (D16) | S |
| `engine/text-layout.ts:24-31` (`GENERIC_FALLBACK`, `textFont`) | non | rendu inchangé ; OH1 y branchera la table | V |
| `ui/tool-options.ts:38-42` (`FONTS`) | non | une police importée hors liste montre « aucune » dans le panneau, comme pour un `.iwb` | V |

### Pose dans le document

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `app/board-io.ts:44` (`BoardBuildDeps`), `:398` (boucle des pages) | oui | `yieldPage?` facultatif (D25) | V |
| `app/board-io.ts:315` (`place`), `:286` (`placePolygon`) | non | réutilisés tels quels | V |
| `platform/board-list.ts:211`, `:286` | non | réutilisés (D5) | V |

### Ouverture d'un PDF

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `app/pdf-editable.ts` (neuf) | oui | `readEditablePdf` (DA5) | S |
| `app/open-export.ts:58` (`openPdfDocument`) | oui | `mode` (D24) | V |
| `app/pdf-convert.ts:49` (`readPdfFile`) | non | réutilisé (mode page, scan) | V |
| `app/workspace.ts:120`, `:543-559` (`openPdf`) | oui | `askPdfMode?`, `editable?` (D21) | V |
| `platform/import.ts:209-219` (`pdfHandler`) | non | inchangé, même chemin pour Importer, glisser, lancement | V |
| `platform/office-import.ts:203` (`withConversionMark`) | non | réutilisé | V |

### Interface

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `ui/PdfImportDialog.tsx` (neuf) | oui | la boîte (D19, D20) | S |
| `app/pdf-choice.ts` (neuf) | oui | pont (D22) | S |
| `ui/App.tsx:92`, `:850` | oui | montage de la boîte | V |
| `ui/rb.css:406-414` | oui (ajout) | styles de la boîte, cartes réutilisées | V |
| `ui/RadioChoices.tsx` | non | réutilisé (`look="card"`) | V |
| `main.ts:146`, `:369`, `:371` | oui | Worker, sonde, marque d'attente, pont | V |
| `vite.config.ts:47-60` | non | Worker en `format: "es"`, pdf.js copié dans son morceau | V |

### CLI

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/cli/src/main.ts:36-48`, `:135`, `:181`, `:225` | oui | `--pdf` (D30) | V |
| `apps/cli/src/session.ts:184-210` (`readPdfNoticed`, `readDoc`) | oui | mode porté par la session | V |
| `apps/cli/src/pdf-node.ts:33` | non | patron réutilisé | V |
| `apps/cli/src/formats.ts:65` | oui | note du `.pdf` | V |
| `scripts/essais/cli-essai.mjs:266-290` | oui (ajout) | cas `--pdf editable` ; cas actuels inchangés | V |
| `scripts/essais/cli-comparer.mjs` | non | défaut `page` : sorties égales | V |

### Essais et fabriques

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `scripts/essais/fabriques/pdf.mjs` (+ `.d.mts`) | oui | quatre fabriques (D27) | V |
| `scripts/essais/fabriques/og58-corpus.py` (neuf) | oui | `fabriquer.py` porté | S |
| `scripts/essais/og99-pdf-modifiable-navigateur.mjs` (neuf) | oui | S1 à S5 | S |
| `scripts/essais/commun.mjs:201` | oui (ajout) | `choosePdf` | V |
| `c12-pdf-navigateur.mjs:67`, `:110` ; `fonds-navigateur.mjs:171` ; `restes-og19-og14-og24-navigateur.mjs:108` ; `c16-office-navigateur.mjs:105` | oui | réponse « telle quelle » après le dépôt (D28) | V |
| `scripts/verifier.sh:143` (liste e2e) | oui | essai neuf ajouté | V |

### Tests

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `platform/pdf-objects.test.ts`, `pdf-board.test.ts`, `png-encode.test.ts`, `font-probe.test.ts`, `core/fonts.test.ts`, `app/pdf-editable.test.ts`, `app/pdf-choice.test.ts`, `ui/PdfImportDialog.test.tsx` (neufs) | oui | unités du chantier | S |
| `app/workspace.test.ts` (tests `openPdf`) | non | verts : `askPdfMode` absent = mode page | V |
| `app/open-export.test.ts`, `app/pdf-convert.test.ts` | non | verts : `mode` absent = page | V |
| `app/board-io.test.ts` | non | verts : `yieldPage` absent | V |
| `platform/import.test.ts`, `platform/one-shot-worker.test.ts` | non | verts (ajout seulement) | V |
| `apps/cli/src/pdf.test.ts`, `convert.test.ts`, `import.test.ts` | non (ajouts) | verts sans `--pdf` ; cas `--pdf` ajoutés | V |
| `vocabulaire.test.ts` | non | à garder vert (D32) | V |
| `engine/zone-s6-banc.test.ts` | non | empreinte S6 inchangée | V |
| `ui/rb-css.test.ts` | non | cartes inchangées | V |

### Documentation

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `docs/essais/og99-pdf-modifiable.md` (neuf) | oui | mesures, corpus OG58, tailles | S |
| `docs/design/captures/imports-pdf/` (neuf) | oui | captures 2x | S |

### Rust et Wasm

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `crates/**` | non | D3 | V |

### Effets de bord sur l'existant

- Déposer ou importer un PDF ouvre maintenant la boîte avant l'onglet (lancement compris). Tests : `PdfImportDialog.test.tsx`, `workspace.test.ts` (nouveau cas `askPdfMode`), essai S1 et S3.
- Entrée sur la boîte importe en mode modifiable : le PDF ne s'ouvre plus en fond par défaut. Test : essai S1.
- Les essais e2e qui déposent un PDF répondent « telle quelle » (une ligne chacun). Test : leurs contrôles actuels restent verts (`verifier.sh --e2e`).
- `workspace.openPdf` sans `askPdfMode`, `openPdfDocument` sans `mode`, `buildBoardDocument` sans `yieldPage`, CLI sans `--pdf` : inchangés. Tests : `workspace.test.ts`, `open-export.test.ts`, `board-io.test.ts`, `cli-essai.mjs` lot 3 existants.
- Un PDF converti d'Office ne pose aucune question. Test : `c16-office-navigateur.mjs` et `office-import.test.ts`.
- La `dist` grossit du pdf.js du Worker. Preuve : taille relevée dans `docs/essais/og99-pdf-modifiable.md`.
- Annuler compte le fichier en échec, sans message. Test : `workspace.test.ts` (nouveau cas « Annuler »).

### Chantiers en cours

- **PR #99** `oh22-vocabulaire` : `board-io.ts`, `board-list.ts`, `import.ts`, `App.tsx`, `vocabulaire-dette.json` (réécriture de textes visibles). Conflits de ligne possibles ; aucun de fond.
- **PR #92** `og90-imports-lot5` : `import.ts`, `office-import.ts`, `select.ts` (double-clic texte), `formats.ts`, `verifier.sh`.
- **PR #88** `feat/flipchart-grille` (OG70) : `board-io.ts`, `board-list.ts`, `verifier.sh`.
- Branche `feat/og93-notebook-fidelite` (worktree `~/.cache/tmp/og93-wt`, sans PR vue) : `board-io.ts` (`placeImage` → `loadImage`, fond image), `board-list.ts`. Conflit possible près de la boucle de `buildBoardDocument` (D25).
- **PR #102** `feat/oh12-outils-classe` : `main.ts`, `App.tsx`, `rb.css`, `verifier.sh`.
- **PR #93** `feat/grille-ecole` : `App.tsx`, `rb.css`, `commun.mjs`, `verifier.sh`.
- **PR #90** `feat/gomme-et-barre-objet--T9` : `workspace.ts`, `App.tsx`, `rb.css`, `verifier.sh`.
- **PR #82** `fix/og45-profile-depth` : `cli-essai.mjs`.
- **PR #103** `oh21-vocabulaire-rust` : `vocabulaire-dette.json`.
- PR #100 (`og40-geometrie-coeur`) : aucun fichier commun.
- Autre machine : aucun worktree donné par l'orchestrateur.

### Termes cherchés

- Graphe (`~/.local/bin/graphify`, `--graph ~/.cache/graphes/roomboard/graphify-out/graph.json`) : `query "import PDF pdf-worker import-handler BoardList board-io" --budget 1500` ; `affected` de `buildBoardDocument`, `readPdfFile`, `pdfHandler`, `encodeBoardList`, `withConversionMark` ; `affected importPdf` (aucun nœud).
- Texte (`git grep`) : `pdf` dans `platform/import.ts` ; `"pdf"|pdfHandler|openPdf|importPdf|PdfImport` dans `apps/web/src`, `apps/cli/src` ; `aria-modal|role="dialog"|showModal` ; `look="card"` ; `confirm(|alert(` ; `data-conversion` ; `BUSY_MESSAGE|aria-busy|progress` ; `atkinson|font-face|woff|FONT_CHOICES|Georgia` ; `IHDR|zlibSync|encodePng|crc32` ; `cubic|bezier` ; `pdfPages|\.pdf"` dans `scripts/essais` ; `dropFile|filechooser` ; `page-insert-file|insertPages|"file-import"` ; `\.failed\b` ; `kind === "info"|showToast(` ; `MAX_\w* =` ; `D43|aucun PDF suivi` dans `docs/plans` ; `*.pdf`, `*.py` dans `git ls-files` (rien).
- Machine : `fc-list : family` (Liberation présentes, **Carlito et Caladea absentes de la VM**) ; `which soffice python3` (présents).
- Branches : `git diff --name-only origin/main...origin/<branche>` sur les fichiers visés, pour chaque PR ouverte et `feat/og93-notebook-fidelite` ; `git worktree list` ; `gh pr list --state open`.
- Coffre : `chercher.js` « RoomBoard import PDF modifiable », « pdf.js polices repli Carlito », « RoomBoard BoardList import », « RoomBoard tactile d'abord appui long clavier », « RoomBoard polices livrées OH1 », « pdf.js worker piège import ». Notes lues : `0340`, `0344`, `0345`, `0339`, `0350`.

### Modules à réutiliser ou à étendre

| besoin du chantier | module existant (chemin:ligne) | interface appelée ou étendue | décision |
|---|---|---|---|
| Ouvrir un PDF avec pdf.js | `platform/pdf-load.ts:43` | `pdfjsBinding(pdfjs, options)` | réutiliser |
| pdf.js sans worker séparé | `apps/cli/src/pdf-node.ts:33` | patron `globalThis.pdfjsWorker ??= import(pdf.worker.mjs)` | réutiliser (Worker et CLI) |
| Coder et contrôler le flux | `platform/board-list.ts:286`, `:211` | `encodeBoardList(pages)`, `decodeBoardList(ops, texts, budget)` | réutiliser |
| Poser pages et éléments | `app/board-io.ts:387` | `buildBoardDocument(core, pages, media, deps)` ; `BoardBuildDeps` gagne `yieldPage?: () => Promise<void>` | étendre |
| Réduire un polygone > 514 sommets | `app/board-io.ts:222`, `:286` | par `buildBoardDocument` | réutiliser |
| Mode page, refus, scan | `app/pdf-convert.ts:49` | `readPdfFile(file, deps)` | réutiliser |
| Ouvrir sans onglet | `app/open-export.ts:58` | `openPdfDocument(file: PdfSource, deps: PdfReadDeps & { readonly editable?: EditablePdfDeps }, mode: PdfImportMode = "page"): Promise<OpenedDocument>` | étendre |
| Avis groupés, illisibles, 500 pages, chiffré | `app/board-files.ts:118` ; `app/board-io.ts:52` ; `app/pdf-convert.ts:22` ; `platform/pdf-render.ts:9` | `boardWarningsMessage`, `skippedMessage`, `pdfFirstPagesMessage`, `PDF_ENCRYPTED_MESSAGE` | réutiliser |
| Worker à plusieurs réponses | `platform/one-shot-worker.ts:19` | ajout `runStream<T>(spawn, message, transfer, idleMs, onPart: (d: unknown) => "more" \| "done", failure): Promise<void>` | étendre |
| Demander le mode à l'ouverture | `app/workspace.ts:543` | `WorkspaceDeps.askPdfMode?: (name: string) => Promise<PdfImportMode \| null>` et `editable?: EditablePdfDeps` | étendre |
| Choix exclusif à cartes | `ui/RadioChoices.tsx:52` | `RadioChoices look="card"` | réutiliser |
| Boîte modale, piège du focus | `ui/BackgroundsDialog.tsx:41`, `:214` | patron ; aucune modale générique (`aria-modal` : une seule) | nouveau module `ui/PdfImportDialog.tsx` : `PdfImportDialog(props: { choose(mode: PdfImportMode): void; cancel(): void }): JSX.Element` |
| Curseur d'attente | `platform/office-import.ts:203` | `withConversionMark(root)` (`main.ts:369`) | réutiliser |
| Encoder un PNG | aucun (`IHDR` : lecture d'en-tête `image-import.ts:105`, tests `apps/cli/src/testing.ts:128`) | — | nouveau `platform/png-encode.ts` : `encodePng(w: number, h: number, channels: 1 \| 3 \| 4, data: Uint8Array): Uint8Array` |
| Aplatir une Bézier | aucun en TS (`core/shapes.ts:38` est du Catmull-Rom ; `read.rs:1633` est en Rust, module `formats`) | — | dans `platform/pdf-objects.ts` (fonction interne) |
| Extraire une page | aucun (termes : `getOperatorList`, `getTextContent` hors `fabriques/pdf.mjs`) | — | nouveau `platform/pdf-objects.ts` : `extractPdfPage(page: PdfjsObjectsPage, ops: PdfjsOps): Promise<PdfPageObjects>` |
| Vers le flux | aucun | — | nouveau `platform/pdf-board.ts` : `pdfPageToBoard(p: PdfPageObjects, index: number): { page: BoardListPage; images: readonly { path: string; bytes: Uint8Array }[]; fonts: readonly string[]; visibleChars: number }` |
| Table des polices | `engine/text-layout.ts:24` (`GENERIC_FALLBACK`, rendu de Georgia et Courier New seulement) | autre règle | nouveau `core/fonts.ts` : `pdfFontFamily(psName: string): { family: string; genre: "sans" \| "serif" \| "mono" \| null }` ; `pickFont(family: string, genre: FontGenre \| null, installed: (f: string) => boolean): { font: string \| null; same: boolean; replaced: boolean }` ; `fontReplacedMessage(from: string, to: string \| null, same: boolean): string` |
| Savoir si une police est installée | `engine/text-layout.ts:37` (`measureWith` passe par `textFont`, repli Atkinson : inutilisable pour une sonde) | — | nouveau `platform/font-probe.ts` : `createFontProbe(ctx: Pick<CanvasRenderingContext2D, "font" \| "measureText">): (family: string) => boolean` (cache) |
| Pont page ↔ interface | aucun (`shell.confirm` passe par `window.confirm`, `platform/files.ts:131`) | — | nouveau `app/pdf-choice.ts` : `createPdfChoice(): { ask(name: string): Promise<PdfImportMode \| null>; pending(): string \| null; answer(mode: PdfImportMode \| null): void }` |
| Lecture modifiable | aucun | — | nouveau `app/pdf-editable.ts` : `readEditablePdf(file: PdfSource, deps: PdfReadDeps & EditablePdfDeps): Promise<PdfRead>` ; `EditablePdfDeps = { extract(bytes: Uint8Array): AsyncIterable<PdfPagePart> \| PdfScan; installed(f: string): boolean; decode: ImageDecoder; yieldPage?(): Promise<void> }` |
| Fabriquer des PDF | `scripts/essais/fabriques/pdf.mjs:5` | ajout `pdfDiapos(lib, png)`, `pdfPolices(lib)`, `pdfScan(lib, png)`, `pdfDense(lib)` | étendre |
| Déposer un fichier dans l'essai | `scripts/essais/commun.mjs:201` | `dropFile` ; ajout `choosePdf(page, mode)` | étendre |
| Options de la CLI | `apps/cli/src/main.ts:124` (`parseArgs`), `session.ts:187` (`readDoc`) | `"--pdf": "value"` ; mode porté par la session | étendre |

Constat ouvert de la zone : `architecture-constats.md:50` (`openPdfDocument` peu profond) : le chantier l'approfondit (D24) ;
la clôture peut fermer la ligne si l'interface finale le confirme. Aucun autre constat ouvert sur les fichiers touchés.

## 4. Hypothèses à revoir

**Niveau 1 — difficiles à défaire ou visibles des utilisateurs**

- H1-1 Le document garde le nom de la **police posée** (Carlito), pas celle du PDF (Calibri) : rouvert sur un poste qui a Calibri mais pas Carlito, il tombe sur la police par défaut. Autre voie : garder le nom du PDF et choisir le remplaçant au rendu (lot OH1, qui livrera les polices).
- H1-2 Les avis (police, scan) passent par `say`, en un seul message groupé, comme les avis d'import actuels : sur le web c'est une boîte (`shell-web.ts:26`, `alert`). OH1 doit les mettre « à un endroit discret ».
- H1-3 Une question par PDF déposé, sans mémoire du dernier choix.
- H1-4 Toucher le voile ne ferme pas la boîte ; seuls « Annuler » et Échap annulent.
- H1-5 Icônes `text` et `wallpaper` : à juger à la porte visuelle.
- H1-6 Paragraphes à sauts de ligne durs et interligne du cœur (1,25) : les pages denses dérivent (chevauchements vus sur tracemonkey dans OG58) ; attendu jusqu'au lot 3 (texte fidèle).
- H1-7 Règle du scan (aucun texte visible et au moins une image) : un PDF à texte invisible de reconnaissance est traité en scan.
- H1-8 Un PDF converti d'Office n'affiche pas la boîte (lot 8).
- H1-9 La CLI garde `page` par défaut, alors que la page présélectionne le mode modifiable.
- H1-10 Sur la VM, Carlito est absent : l'essai montre « … remplacée par Liberation Sans. » ; la phrase exacte « … par Carlito, de même largeur. » n'est prouvée que par test unitaire (aucune installation de paquet permise).

**Niveau 2**

- H2-1 Calages du prototype : haut de boîte à 0,76 × taille, largeur 1,06 × w + taille.
- H2-2 La sonde à trois génériques marche dans WebView2 et WKWebView (non vérifié hors Chromium de la VM).
- H2-3 pdf.js « en processus » dans un Worker du navigateur (vérifié sous Node seulement, `pdf-node.ts`), polices et `cMaps` lus par URL absolue.
- H2-4 Les JPEG du PDF deviennent des PNG (document plus lourd).
- H2-5 Dégradés, motifs, détourages : sans avis.
- H2-6 Textes posés au-dessus des formes et des images.
- H2-7 Délai d'inactivité de 60 s par page.
- H2-8 Annuler compte le fichier en échec, sans message.
- H2-9 La sonde de la CLI répond « installée » à tout : noms du PDF gardés, aucun avis de police.
- H2-10 Rectangle pleine page coloré → couleur de fond de la page.
- H2-11 Les fabriques pdf-lib reproduisent assez `fabriquer.py` ; le corpus LibreOffice ne tourne que par `--corpus-og58`.
- H2-12 Page dense fabriquée à la place de tracemonkey p. 1.
- H2-13 Seuil de l'essai : aucune tâche longue de la page de plus de 200 ms pendant l'extraction ; glisser de la page dense relevé sans seuil.

## 5. Décisions d'architecture

**DA1 — Worker d'extraction à réponses multiples.**
Contexte : l'extraction (opérateurs, regroupement, PNG) prend 0,5 à 1,3 s par page et figerait la page.
Décision : `pdf-objects-worker.ts` charge pdf.js en processus, fait la pré-passe du scan, poste une page à la fois ; `runStream` (dans `one-shot-worker.ts`) reçoit, remet le délai d'inactivité à zéro, arrête le Worker en `finally`.
Conséquences : la page ne fait que décoder le flux et poser ; un Worker par import, jamais gardé ; un plantage ne coûte que l'import.
Écarté : le worker de rendu pdf.js (le travail resterait sur la page) ; une réponse unique (aucun délai juste pour 500 pages).

**DA2 — Cœur d'extraction pur, partagé page et CLI.**
Contexte : la CLI lit déjà les PDF en processus ; la parité page/CLI est une règle du profil (D15).
Décision : `extractPdfPage` (pdf.js → `PdfPageObjects`, unités de page) puis `pdfPageToBoard` (→ `BoardListPage` + images + polices), sans DOM, appelés par le Worker et par la CLI.
Conséquences : testés sur de vrais PDF fabriqués dans vitest ; une autre extraction (hayro) pourrait remplacer `extractPdfPage` sans toucher au reste.
Écarté : sortir un `.iwb` (voie 1 du prototype : `path`, fond de polygone et alignement perdus, et un ZIP de plus).

**DA3 — Table des polices dans `core/`, sonde dans `platform/`.**
Contexte : OH1 veut une table unique pour les imports et le rendu ; la sonde a besoin d'une toile.
Décision : `core/fonts.ts` (pur : nom PostScript → famille, équivalents, remplaçants, message) ; `platform/font-probe.ts` (toile injectée, cache).
Conséquences : `engine/text-layout.ts` pourra lire la même table (OH1) ; la CLI passe sa propre réponse « installée ».
Écarté : la table dans `pdf-board.ts` (OH1 la recopierait).

**DA4 — Pont de choix et boîte.**
Contexte : l'espace de travail est créé avant `App` et ne connaît pas l'interface.
Décision : `app/pdf-choice.ts` (`ask` rend une promesse, `pending` est lu par `App`, `answer` la résout) ; `ui/PdfImportDialog.tsx` monté par `App` ; `askPdfMode` facultatif dans `WorkspaceDeps`.
Conséquences : tests de l'espace de travail inchangés ; la boîte se teste seule ; Annuler rend `null`.
Écarté : `window.confirm` (deux choix et sous-textes impossibles) ; une question dans `pdfHandler` (la CLI et les tests du registre seraient touchés).

**DA5 — `openPdfDocument` porte le mode.**
Contexte : page et CLI ouvrent un PDF par `openPdfDocument` (constat 50 : interface peu profonde).
Décision : `openPdfDocument(file, deps, mode = "page")` ; `"editable"` → `readEditablePdf` (Worker ou extraction en processus, `decodeBoardList`, polices, `buildBoardDocument`) ; scan → `readPdfFile` et avis.
Conséquences : un seul point d'entrée pour la page et la CLI ; mêmes refus et mêmes avis dans les deux modes.
Écarté : une fonction sœur appelée par chaque appelant (la règle du scan serait écrite deux fois).

**DA6 — Fichiers d'essai fabriqués en pdf-lib, `fabriquer.py` porté pour la preuve.**
Contexte : D43 interdit tout PDF suivi ; LibreOffice est lent sous la charge de la VM et dépend des polices installées.
Décision : `verifier.sh` joue des fabriques pdf-lib au contenu de `fabriquer.py` ; `og58-corpus.py` et `--corpus-og58` (LibreOffice) prouvent le critère de fin, hors `verifier.sh`.
Conséquences : e2e déterministe ; la preuve du corpus d'OG58 est jouée une fois et écrite dans `docs/essais/og99-pdf-modifiable.md`.
Écarté : LibreOffice dans `verifier.sh` (attente de verrou, dépendance aux polices) ; PDF commités (D43).

## 6. Scénarios d'acceptation

- **S1** — Glisser `diapos.pdf` (fabriqué) sur la page : la boîte « Comment importer ce PDF ? » s'ouvre, « Pouvoir modifier le texte et les images » est choisi ; toucher « Importer ». Page 2 : rectangle, ellipse, flèche et étoile remplie sont là, séparément sélectionnables. Outil Texte, toucher le titre, écrire « MODIFIE », Échap : le titre garde le mot. Page 3 : glisser la photo de 200 px : elle suit le doigt. Enregistrer, rouvrir : le mot et la photo déplacée sont là. Temps d'extraction et de pose par page relevés.
- **S2** — Au clavier seul : menu « Importer », choisir `polices.pdf` ; la boîte s'ouvre, Entrée. Les lignes gardent leurs polices installées (Lato, Liberation…), leur taille, leur couleur, leur gras et leur italique ; un message dit chaque police remplacée avec son vrai nom (« Police Calibri absente : remplacée par … »).
- **S3** — Glisser `diapos.pdf`, flèche bas, Entrée : « Garder la page telle quelle » ouvre l'onglet comme aujourd'hui (fond de la page, aucun élément). Glisser de nouveau, Échap : aucun onglet ne s'ouvre. En ligne de commande, `convert diapos.pdf d.roomboard` donne le même fond qu'avant ; `--pdf editable` donne des textes à segments, des formes et des images (`state`).
- **S4** — Glisser `scan.pdf` (une image pleine page, aucun texte), garder le choix 1, Importer : le message « Ce PDF est une image scannée : son texte ne peut pas devenir modifiable. Il est importé tel quel. » s'affiche, l'onglet s'ouvre avec la page en fond.
- **S5** — Glisser `dense.pdf` (deux colonnes, environ 200 éléments) en mode modifiable : l'interface répond pendant l'import (aucune tâche longue de plus de 200 ms pendant l'extraction) ; sélectionner toute la page et la glisser en 20 pas : durée par pas relevée.

## 7. Hors périmètre

- Tableaux retrouvés depuis les traits, dégradés, motifs, détourages, transparence des polygones (bloc final du lot 1).
- Interligne, justifié, espacement de paragraphe, Bézier natif, format de page libre (lot 3, cœur).
- Polices livrées et substitution au rendu (OH1) ; endroit discret de l'avis de police (OH1).
- Word et Office en modifiable par la coque (lot 8) ; PPTX (lot 7) ; reconnaissance de texte d'un scan (lot 10).
- Double-clic sur un texte avec l'outil Sélection (OG90, PR #92).
- Garder le PDF d'origine dans un document modifiable.

## 8. Portes immédiates

Aucune.

## Estimation du découpage

Onze tâches. Indépendantes dès le départ (fichiers disjoints) : T1, T2, T3, T4.

| tâche | contenu | fichiers | dépend de |
|---|---|---|---|
| T1 | table des polices et sonde | `core/fonts.ts`, `platform/font-probe.ts` (+ tests) | — |
| T2 | encodeur PNG | `platform/png-encode.ts` (+ test) | — |
| T3 | fabriques et `fabriquer.py` porté | `scripts/essais/fabriques/pdf.mjs`, `pdf.d.mts`, `og58-corpus.py`, `platform/fabrique-pdf.test.ts` | — |
| T4 | boîte seule | `ui/PdfImportDialog.tsx` (+ test), ajout à `ui/rb.css` | — |
| T5 | extraction | `platform/pdf-objects.ts` (+ test) | T3 |
| T6 | vers le flux | `platform/pdf-board.ts` (+ test) | T5 (contrat), T2 |
| T7 | Worker et `runStream` | `platform/pdf-objects-worker.ts`, `platform/one-shot-worker.ts` (+ test) | T5, T6 |
| T8 | lecture modifiable et ouverture | `app/pdf-editable.ts`, `app/open-export.ts`, `app/board-io.ts` (`yieldPage`) (+ tests) | T1, T6, T7 |
| T9 | branchement de la page | `app/pdf-choice.ts`, `app/workspace.ts`, `ui/App.tsx`, `main.ts` (+ tests) | T4, T8 |
| T10 | CLI | `apps/cli/src/main.ts`, `session.ts`, `formats.ts`, tests de la CLI, `scripts/essais/cli-essai.mjs` | T8 |
| T11 | e2e, preuves, captures | `scripts/essais/og99-pdf-modifiable-navigateur.mjs`, `commun.mjs`, `c12-pdf`, `fonds`, `restes-og19-og14-og24`, `c16-office`, `verifier.sh`, `docs/essais/og99-pdf-modifiable.md`, `docs/design/captures/imports-pdf/` | T9, T10 |

Deuxième vague parallèle possible : T9 et T10 (fichiers disjoints) après T8.
