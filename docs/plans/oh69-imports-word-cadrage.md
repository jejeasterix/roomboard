# OH69 — Documents Word modifiables dans la coque (imports lot 8) — cadrage

## 1. Demande et gabarit

**Demande** : dans la coque, un document Word (`.docx`, `.doc`, `.odt`), déjà converti en PDF par LibreOffice
(`roomboard-office`), passe par la voie du PDF modifiable d'OG99 avec la même boîte de choix ; il arrive en textes
réécrivables et images déplaçables, le fond figé restant l'autre choix et le repli ; le web ne change pas.

**Gabarit** : `chantier` (40 questions) ; 34 consommées (contre-relecture tour 1 : réponses corrigées, aucune question
neuve). Mode autonome : aucune question n'est allée à Jérôme (go
« Go pour les gros chantier », 29/11 08:35). Graphe présent et frais (`~/.cache/graphes/roomboard`, 2026-11-29 09:29),
interrogé avant les lectures. Coffre lu : décisions 0265, 0286, 0340, 0344, 0350, 0360, 0361 ; journaux OG99, OH36,
OG93, C16 ; pièges `pdfjs-6-document-sans-destroy`, `roomboard-mesure-performance-inclut-le-rendu-synchrone`.
L'étude OG58 n'est pas sur cette machine : son lot 8 n'est connu que par la citation mot pour mot du brief.

## 2. Décisions

| # | point | décision | source | réversible ? |
|---|---|---|---|---|
| D1 | Prérequis | OG99 est dans la base (`67b9d2af`, PR #109, ancêtre de `5d664c32`). OG91 n'a pas fusionné (worktree seul, aucune PR) ; OH1 (PR #112) et OH29 (PR #116) sont ouvertes. | `git log origin/main` ; `gh pr list` | — |
| D2 | Formats | Seuls `.docx`, `.doc`, `.odt` changent. `.xlsx`, `.xlsm`, `.xls`, `.ods`, `.pptx`, `.ppt`, `.odp` restent comme aujourd'hui dans la coque : conversion, fond figé, original gardé, aucune question. | brief (« DOCX, DOC, ODT ») ; coffre 0350 (PowerPoint par DeckCraft, lot 7) ; `og99-pdf-modifiable-cadrage.md:235` (H1-8) | oui |
| D3 | Voie | LibreOffice → PDF par `convert_granted` (`office.rs:571`), inchangé ; puis `readEditablePdf` (`pdf-editable.ts:79`), inchangé. Aucun lecteur Word en Wasm : craft-docx (OH36) reste à un autre lot. | brief (plan OG58, lot 8, mot pour mot) ; coffre journal OH36 (les suites attendent un go) | oui |
| D4 | Rust, Wasm, dépendances | Amendé par T15 : le Rust change à trois endroits de la coque, `roomboard-shell` (`grant_if_in_scope`, `capture.rs`) et `apps/desktop/src-tauri/src/main.rs` (`convert_office`, `link_media`), pour qu'un chemin choisi dans la boîte « Importer » soit accordé quand la portée fs le permet. Les modules Wasm (principal et `formats`) ne changent pas (`roomboard-shell` n'en dépend pas) : tailles relevées avant et après par `verifier.sh`. Aucune dépendance neuve ; LibreOffice reste un programme externe, jamais lié. | brief (interdits, « ce qui peut vivre côté TS y vit ») ; coffre 0265 (DA-O1) ; essai de la coque (T12) | oui |
| D5 | Ce que la page reçoit | Un PDF (`Blob`) : `convertOffice` lit le PDF accordé par morceaux puis libère le dossier (`host-tauri.ts:143-155`) ; `openOffice` appelle `ws.openPdf({ name, blob, original })` (`workspace.ts:512`). Pas d'images : le fond `pdf-page` est dessiné par pdf.js à l'affichage. | code lu | — |
| D6 | Où se pose la question | Dans `ws.openPdf` (`workspace.ts:568`), **après** la conversion, quand `editableOffered(file)` est vrai (prédicat unique de D7). La question porte le drapeau « document Word » : `askPdfMode(name, isWordConverted(file))`. `officeHandler` ne change pas ; `pdf-choice.ts` (`ask(name, word)`, `pending()` rend `{ name, word }`), `App.tsx:1026` (une ligne) et `main.ts:400` (une ligne, transmet `word`) suivent. | `og99-pdf-modifiable-cadrage.md:37` (D21 : un seul point de question) ; DA3 | oui |
| D7 | Où se décide le mode | `open-export.ts` exporte deux prédicats : `isWordConverted(file)` = original présent **et** `isWordName(file.name)` ; `editableOffered(file)` = original absent **ou** `isWordConverted(file)`. `openPdfDocument` (`:65`) lit en modifiable si `mode === "editable"`, `deps.editable` donné et `editableOffered(file)` ; `workspace.ts:568` appelle le même prédicat au lieu de réécrire la condition. `openPdfDocument` porte aussi le repli (D14), le nom d'onglet (D17) et les avis propres au Word (D15). | `open-export.ts:67` ; `og99-pdf-modifiable-cadrage.md:40` (D24, seul point d'entrée page et CLI) ; DA1 | oui |
| D8 | Reconnaître un Word | `WORD_EXTENSIONS = [".docx", ".doc", ".odt"]` et `isWordName(name)` dans `platform/office-import.ts`, à côté d'`OFFICE_EXTENSIONS` et d'`extensionOf` (`:12`, `:45`). Le Word n'est reconnu qu'avec un original (`isWordConverted`, D7) : un PDF nommé `x.docx` est pris par l'en-tête (`pdfHandler`, `import.ts:211-218`), arrive sans original et reste un PDF partout, titre compris (D11). | code lu ; défaut | oui |
| D9 | Original en mode modifiable | **Non gardé.** Le cœur ne cite l'original que sur un fond `pdf-page` (`document.rs:182-228`) ; le porter ailleurs demande Rust, Wasm et un champ du format. En « Garder la page telle quelle », l'original est gardé comme aujourd'hui (C16). | `document.rs:182` ; coffre 0265 (DA-O2) ; DA2 | oui |
| D10 | « Modifier dans l'application d'origine » sur une page modifiable | L'avis actuel « cette page ne vient pas d'un fichier Word, Excel ou PowerPoint » deviendrait faux : il devient « cette page n'est pas liée à un fichier Word, Excel ou PowerPoint » (`NOT_OFFICE_PAGE_MESSAGE`, `office-import.ts:26`), pour toute page sans original. | `workspace.ts:909-917` ; coffre 0340 (dire vrai, mots de tous les jours) | oui |
| D11 | Boîte : titre | « Comment importer ce document ? » seulement quand la question porte `word: true` (original Word présent, D6, D7) ; « Comment importer ce PDF ? » sinon (`PDF_DIALOG_TITLE` inchangé), donc aussi pour un PDF nommé `x.docx`. `PdfImportDialog` gagne la prop `word?: boolean`. Boîte inchangée pour le reste : cartes de 104 px, boutons de 48 px, toucher une carte la choisit, flèches, Entrée, Échap, Tab gardé (OG99 D19, D20). **Porte visuelle** de fin de lot. | brief (« même choix », aucun « PDF intermédiaire » à l'écran) ; `PdfImportDialog.tsx:14`, `:83` ; `import.ts:211-218` ; `og99-pdf-modifiable-cadrage.md:35-36` | oui |
| D12 | Boîte : cartes | Libellés et détails des deux cartes gardés mot pour mot (décision 0361, `PdfImportDialog.tsx:15-28`), « Pouvoir modifier le texte et les images » présélectionné. Pour un Word seulement, le détail de « Garder la page telle quelle » reçoit une phrase de plus : « Chaque page arrive comme une image fidèle. Vous écrivez et dessinez par-dessus. « Modifier dans l'application d'origine » reste possible. » | coffre 0361, 0340 ; D9 | oui |
| D13 | Annuler | Aucun onglet, aucun message ; le PDF converti est déjà libéré par `convertOffice` (`finally`). | `workspace.ts:569-570` (H2-8 d'OG99) ; `host-tauri.ts:153-154` | oui |
| D14 | Repli | Word en modifiable : si `readEditablePdf` rejette (extraction, plus de 100 000 éléments, pose), `openPdfDocument` ouvre par `readPdfFile` (fond figé, original gardé) avec l'avis « <nom> : le texte et les images n'ont pas pu devenir modifiables. Le document est importé tel quel. » Un échec de `readPdfFile` garde son message. Échec de LibreOffice : messages actuels (`convertFailureMessage`, `office-import.ts:79`), aucun fond possible. Un PDF déposé garde son refus actuel (OG99). | brief (« fond figé gardé en repli ») ; `pdf-convert.ts:50` ; `pdf-editable.ts:43` | oui |
| D15 | Document fait d'images | La voie du scan d'OG99 (`pdf-editable.ts:74`) ouvre déjà par `readPdfFile`, original gardé. Pour un Word, l'avis `PDF_SCAN_MESSAGE` est remplacé dans `openPdfDocument` par « Ce document est fait d'images : son texte ne peut pas devenir modifiable. Il est importé tel quel. » | `pdf-editable.ts:23`, `:74-77` ; coffre 0340 | oui |
| D16 | Avis des polices et des 500 pages | Ceux de la voie PDF, au nom du document (`boardWarningsMessage`, `pdfFirstPagesMessage`), sans changement. | `pdf-editable.ts:120-127` ; OG99 D17 | oui |
| D17 | Nom de l'onglet | `<racine>.roomboard` par `officeStemOf` (`office-import.ts:73`) : `Cours 3.docx` → `Cours 3.roomboard`, comme en mode page (`pdf-convert.ts:68`). `readEditablePdf` donnerait `Cours 3.docx.roomboard` (`stem` ne retire que `.pdf`) : `openPdfDocument` le corrige. | C16 O5 ; `board-files.ts:113` | oui |
| D18 | Plusieurs documents d'un coup | Une question par fichier, dans l'ordre (`pdf-choice.ts`) ; une conversion à la fois côté Rust (O12). | OG99 D23 ; coffre 0265 | oui |
| D19 | Original modifié, puis réimport | Seul un onglet en mode page a un original, donc une surveillance. Le réimport émet un dépôt : conversion, puis la boîte à nouveau. | `workspace.ts:1000-1015` | oui |
| D20 | Web et coque sans convertisseur | Inchangés : `officeWebHandler` (« exportez en PDF depuis Office ») et `officeNoConverterHandler` (« installez LibreOffice ou Microsoft Office »). | brief (« refus gardé ») ; `office-import.ts:152`, `:168` | — |
| D21 | Zones voisines | Aucun changement dans `pdf-editable.ts`, `pdf-board.ts`, `pdf-objects*.ts`, `board-list.ts`, `text-layout.ts`, `font-*.ts`, `office.rs`, `roomboard-office.rs` (OG91, OH1, OH29). L'adaptation au Word vit dans `open-export.ts`. Seules exceptions, une ligne chacune pour porter `word` (D6) : `main.ts:400` (bloc aussi modifié par OH1 et OH29 : conflit attendu au rebase, garder les deux côtés) et `App.tsx:1026`. | brief (« ne cadre rien dans leur zone ») ; diffs des PR #112, #116 et du worktree OG91 | oui |
| D22 | Champs d'OG91, fusions voisines | OG91 n'a pas fusionné. Ses champs (interligne, justifié) sortiront de `pdf-board.ts` et `board-list.ts` : le Word les recevra sans code d'OH69. Si OG91, OH1 (PR #112, polices dans le profil de LibreOffice) ou OH29 (PR #116, touche `document.rs`, donc la taille du module principal) fusionne avant la clôture, la branche est rebasée et la **mesure avant est rejouée sur la base rebasée** (build de la base dans un dossier propre, `--dist`), puis la mesure après et les tailles Wasm : avant et après comparent la même base. | brief (« si OG91 a fusionné, prévois de brancher ses champs ») ; diff du worktree `og91-texte-fidele` ; `gh pr view 116` (`crates/roomboard-core/src/document.rs`) | oui |
| D23 | CLI (D15 du profil) | `--pdf editable` (`main.ts:53`) s'applique aussi aux `.docx`, `.doc`, `.odt` convertis (`state`, `import`, `convert`), par `openPdfDocument` : aucun code neuf dans `session.ts` (commentaire `:189-191` corrigé). Défaut `page`, sorties inchangées. Les autres fichiers Office ignorent l'option. `FORMAT_LOTS` : les trois Word sortent de la ligne commune (`formats.ts:81`) avec leur note ; usage (`main.ts:42-47`), tests (`office.test.ts`) et `cli-essai.mjs` mis à jour. | `.claude/chantier.md` § CLI ; coffre 0361 (la CLI garde le mode page sans `--pdf`) | oui |
| D24 | Test rouge d'abord | (1) `workspace.test.ts` : `cours.docx` déposé dans la coque (`convertOffice` factice qui rend un PDF), la boîte est demandée avec (« cours.docx », `word: true`), « editable » → onglet `cours.roomboard`, au moins un texte et une image, aucun fond `pdf-page`. (2) `workspace.test.ts`, S3 : même dépôt, « page » → fond `pdf-page`, puis « Modifier dans l'application d'origine » : le faux `openOriginal` reçoit le nom `cours.docx` et les octets de l'original ; sur l'onglet modifiable, il n'est pas appelé et l'avis de D10 est dit. (3) `open-export.test.ts` : `editableOffered`, `isWordConverted`, repli, nom, avis ; un PDF `x.docx` sans original reste un PDF. (4) `office.test.ts` de la CLI (`itReal`, vrai LibreOffice) : `convert cours.docx x.roomboard --pdf editable` → un texte « RoomBoard cours », aucun fond `pdf-page`. Tous montrés rouges avant le code. | brief (étape « test rouge d'abord ») ; `office.test.ts:50` ; `workspace.test.ts:2033`, `:2065` | oui |
| D25 | Corpus | `og58-corpus.py` gagne `word.fodt` : titres de deux niveaux, section à deux colonnes, tableau bordé de 3 × 4, deux images PNG, paragraphes ; Liberation Serif et Liberation Sans (présentes sur la VM) ; deux pages A4. L'essai le convertit par `soffice --convert-to docx`, `doc` et `odt` dans `~/.cache/tmp/oh69-corpus/` (dossier fixe, recréé à chaque passe, hors dépôt), puis chacun en PDF par `roomboard-office`. Ce dossier est celui que l'essai de la coque ouvre dans la boîte GTK sous Broadway (chemin tapé par Ctrl+L, le dossier `.cache` étant caché). Aucun fichier binaire suivi. Fichiers en argument (`~/telechargements-roomboard/docx/*.docx`) mesurés sans seuil, jamais copiés. | brief (corpus) ; `og58-corpus.py:1-5` ; `cli-lot3-cadrage.md` D43 (aucun PDF suivi) ; `fc-list` | oui |
| D26 | Mesure SSIM | `ssimOf` sort d'`og93-notebook-ssim.mjs:35` vers `scripts/essais/ssim.mjs` (déplacé tel quel) ; OG93 l'importe, sa sortie ne change pas. Référence : la page en « Garder la page telle quelle » (le PDF de LibreOffice dessiné par pdf.js). Mesure : la même page en modifiable. Même caméra (« Ajuster la page »), même rectangle de la page source, îlots masqués, prise 2x, réduite à 960 de large ; SSIM par page. | brief (« SSIM de chaque page contre le rendu LibreOffice ») ; `og93-notebook-ssim.mjs:35-85` ; DA4 | oui |
| D27 | Seuil du critère de fin | Chacun des trois fichiers du corpus (DOCX, DOC, ODT) a une moyenne de pages d'au moins 0,76 ; la page la plus basse est écrite à côté. | brief (« au moins 0,76 sur le corpus Word ») ; étude OG58 (0,76 à 0,88, citée) | oui |
| D28 | Mesure avant | Première tâche, avant tout code : (a) le Word dans la coque aujourd'hui, par `state` de la CLI sans `--pdf` : 0 élément modifiable, fond `pdf-page` (le SSIM contre sa propre référence vaut 1 par construction, non écrit) ; (b) le PDF converti déposé en modifiable (voie OG99 telle quelle) : SSIM, éléments par page, temps. Si (b) est sous 0,76, la cause est cherchée : correction seulement hors des zones d'OG91, d'OH1 et d'OH29, sinon « critère non tenu » au rapport, sans porte. | brief (mesure avant) ; D21 | oui |
| D29 | Temps d'import | Du dépôt à l'onglet prêt (ms) ; `pdf-extraction p<n>` et `pdf-pose p<n>` (performance, OG99 D26) ; conversion par `roomboard-office` chronométrée à part. Aucun chiffre à l'écran. | OG99 D26 ; piège `roomboard-mesure-performance-inclut-le-rendu-synchrone` | oui |
| D30 | Essai et rapport | Essai neuf `scripts/essais/oh69-imports-word-navigateur.mjs` (Chromium, CSP de la coque, `hasTouch`) qui **simule la coque** par `scripts/essais/coque-simulee.mjs` (DA6) : un faux `__TAURI_INTERNALS__` injecté avant la page (`addInitScript`), qui fait choisir l'hôte `tauri` (`files.ts:167-185`). Le Word est déposé par l'événement `roomboard://dropped` (`host-tauri.ts:77`, `:202-215`) avec son vrai chemin ; `granted_file_size`, `read_granted_file` (morceaux), `office_converter`, `convert_office` (`{ id, pdf, size }`, `host-tauri.ts:143-155`) et `release_conversion` sont servis par Node (`exposeFunction`) ; `convert_office` lance le vrai `roomboard-office` (même `convert_granted` que la coque). `open_original` est relevé (S3). Deux modes : par défaut, `convert_office` rend un PDF fabriqué (`pdfDiapos`, aucun LibreOffice) ; `--libreoffice` : vraie conversion du corpus et mesures. Options `--rapport` (écrit `docs/essais/oh69-imports-word.md`), `--captures`, `--dist <dossier>` (mesure avant), fichiers en argument. Le rapport sépare « joué par coque simulée » et « joué dans la coque (Broadway) ». | `files.ts:167-185` ; `host-tauri.ts:77-155`, `:202-215` ; `main.ts:136-140`, `:445-452` ; `og93-notebook-ssim.mjs:4-6` (`--dist`) ; DA5, DA6 | oui |
| D31 | Coque | Non lançable sans build : aucun écran (`DISPLAY` vide, aucun Xvfb), binaire de la coque absent. Essai de l'orchestrateur, **sans `tauri build` ni bundle** : (1) `scripts/verifier.sh` d'abord (il construit `apps/web/dist` ; `beforeBuildCommand` ne tourne pas hors `tauri build`) ; (2) sous la règle de charge du dépôt (`source scripts/regle-charge.sh` puis `regle_de_charge`, `regle_charge_rendre` après), `CARGO_TARGET_DIR=~/.cache/tmp/oh69-coque-target CARGO_BUILD_JOBS=2 nice -n 19 /usr/bin/time -v cargo build --manifest-path apps/desktop/src-tauri/Cargo.toml --features tauri/custom-protocol` (debug, sans CLI tauri, sans `--release`), pic de mémoire relevé ; (3) lancement du binaire debug sous Broadway (`broadwayd`, shim DPI 96 hors dépôt) ; au premier lancement, vérifier que la page vient du `dist` embarqué (barre visible, aucune tentative vers une `devUrl`) ; (4) « Importer » → boîte GTK → `~/.cache/tmp/oh69-corpus/word.docx`, `.doc`, `.odt` → « Comment importer ce document ? » → modifiable → titre réécrit ; « Garder la page telle quelle » → « Modifier dans l'application d'origine » ; captures. Si le build ou Broadway échoue : la coque simulée (D30) reste la preuve, l'écart est écrit au rapport. | `tauri.conf.json:7-8` ; `apps/desktop/src-tauri/Cargo.toml` (hors du workspace, `Cargo.toml:5`) ; `scripts/regle-charge.sh:120`, `:199` ; `docs/sessions/socle-etat.md:57-99` ; `.claude/chantier.md` (un build Tauri à la fois) ; consigne de la contre-relecture | oui |
| D32 | `verifier.sh --e2e` | Une ligne à part neuve : `node scripts/essais/oh69-imports-word-navigateur.mjs` (mode par défaut : coque simulée, PDF fabriqué, déterministe, aucun LibreOffice), avec sa garde dans `scripts/tests/verifier-e2e.test.sh` (comme C16 et OG99). Les essais existants restent verts, dont `c16-office-navigateur.mjs` (refus du web) et `og99-pdf-modifiable-navigateur.mjs` (titre « Comment importer ce PDF ? »). Le cas `--pdf editable` sur `cours.docx` de `cli-essai.mjs` est joué par `verifier.sh` hors `--e2e`, LibreOffice compris (sauté sous `ROOMBOARD_SANS_SOFFICE=1`). `scripts/tests/ssim.test.mjs` est ajouté à côté de `nettete.test.mjs` (`verifier.sh:49`). Le mode `--libreoffice` reste hors `verifier.sh` (DA5). | `verifier.sh:40`, `:49`, `:104-105`, `:148-151` ; `verifier-e2e.test.sh:21-22` | oui |
| D33 | Captures | 2x dans `docs/design/captures/imports-word/` par `--captures --libreoffice` (coque simulée) : `boite-document.png`, `docx-page.png` (fond figé), `docx-modifiable.png`, `doc-modifiable.png`, `odt-modifiable.png`, `texte-reecrit.png` ; de la coque sous Broadway : `coque-boite-document.png` et `coque-docx-modifiable.png`, à l'échelle que Broadway permet (1x si 2x impossible, dit au rapport). Jamais par `verifier.sh`. | brief (captures 2x) ; OG99 D31 | oui |
| D34 | Vocabulaire et constats | Textes neufs sans mot de `vocabulaire-interdit.json` ni « PDF » dans les textes du Word ; aucune dette nouvelle. Le constat ouvert `architecture-constats.md:50` (`openPdfDocument` peu profond) est approfondi par D7, D14, D15, D17 : à fermer en 4.3 (`--zone apps/web/src/app --seulement apps/web/src/app/open-export.ts --nature peu-profond`). | coffre 0340 ; `apps/web/vocabulaire-interdit.json` ; `anti-refactorisation.md` (fermeture par une décision du cadrage) | — |

## 3. Carte d'impact

Le profil n'a pas de ligne « Surfaces d'impact » : rubriques déduites du graphe (`affected` de `openPdfDocument`,
`PdfImportDialog`, `officeHandler`, `ssimOf`) et de la recherche texte, plus les zones nommées par le brief.

### Conversion (coque, Rust)

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `crates/roomboard-shell/src/office.rs:571` (`convert_granted`) | non | conversion réutilisée telle quelle (D3) ; OH1 y ajoute les polices livrées | V |
| `crates/roomboard-shell/src/bin/roomboard-office.rs:56` | non | même code que la coque, lancé par la CLI et l'essai | V |
| `apps/desktop/src-tauri/src/main.rs:164-188` (`convert_office`, `link_media`) | oui (T15) | accorde le fichier choisi dans la boîte quand la portée fs le permet, puis rend `{ id, pdf, size }` à la page ; effet : « Importer » d'un Excel ou d'un PowerPoint par la boîte marche aussi désormais, en mode page | V |
| `crates/roomboard-shell/src/lib.rs` (`grant_if_in_scope`) | oui (T15) | accorde un chemin de la portée fs, résolu une seule fois (chemin canonique) | V |
| `crates/roomboard-shell/src/capture.rs:364` | oui (T15) | la connexion X11 n'est plus construite quand `XOpenDisplay` rend NULL (coque sous Broadway) | V |
| `apps/web/src/platform/host-tauri.ts:143-155` (`convertOffice`) | non | PDF lu par morceaux, dossier libéré (D5, D13) | V |
| `crates/roomboard-core/src/document.rs:182` (`from_pdf_pages`) | non | seul porteur de l'original (D9) | V |

### Ouverture dans la page

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/platform/office-import.ts:12`, `:45-47` | oui (ajout) | `WORD_EXTENSIONS`, `isWordName` (D8) | V |
| `apps/web/src/platform/office-import.ts:26` (`NOT_OFFICE_PAGE_MESSAGE`) | oui | texte rendu vrai (D10) | V |
| `apps/web/src/platform/office-import.ts:119-150` (`officeHandler`) | non | conversion puis `open`, inchangés (D6) | V |
| `apps/web/src/platform/office-import.ts:152-198` (web, sans convertisseur) | non | refus gardés (D20) | V |
| `apps/web/src/platform/import.ts:317-321` (registre) | non | mêmes entrées | V |
| `apps/web/src/app/open-export.ts:65-68` (`openPdfDocument`) | oui | mode Word, repli, nom, avis (D7, D14, D15, D17) | V |
| `apps/web/src/app/pdf-editable.ts:79` (`readEditablePdf`) | non | réutilisé ; fichier d'OH29 (D21) | V |
| `apps/web/src/app/pdf-convert.ts:50` (`readPdfFile`) | non | réutilisé pour le mode page et le repli | V |
| `apps/web/src/app/open-export.ts` (`editableOffered`, `isWordConverted`, neufs) | oui (ajout) | prédicat unique de la page et de la CLI (D7) | S |
| `apps/web/src/app/workspace.ts:125-127` (`askPdfMode`), `:568` (`openPdf`) | oui | `editableOffered(file)` et drapeau `word` (D6) | V |
| `apps/web/src/app/workspace.ts:512` (`openOffice`) | non | passe déjà `original` | V |
| `apps/web/src/app/workspace.ts:909-917` (`editOriginal`) | non | lit le nouveau texte de D10 par la constante | V |
| `apps/web/src/app/pdf-choice.ts` (`ask`, `pending`) | oui | `ask(name, word)`, `pending(): { name, word } \| null` (D6) | V |
| `apps/web/src/app/pdf-mode.ts` | non | réutilisé (D18) | V |
| `apps/web/src/platform/import.ts:211-218` (`pdfHandler`) | non | un PDF nommé `x.docx` y arrive sans original (D8, D11) | V |

### Interface

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/ui/PdfImportDialog.tsx:14-28`, `:83`, `:85` | oui | prop `word`, titre et détail du Word (D11, D12) | V |
| `apps/web/src/ui/App.tsx:1025-1026` | oui (une ligne) | passe `name` et `word` de `pending()` (D6) | V |
| `apps/web/src/ui/RadioChoices.tsx`, `rb.css` (cartes de la boîte) | non | réutilisés | V |
| `apps/web/src/main.ts:400` (`askPdfMode`) | oui (une ligne) | transmet `word` à `pdfChoice.ask` (D6, D21) | V |
| `apps/web/src/main.ts:383`, `:401`, `:448` | non | pont, mode modifiable et conversion déjà branchés dans la coque | V |
| `apps/web/src/platform/files.ts:167-185` (`detectHostEnvironment`, `chooseHostKind`) | non | lu par la coque simulée : `__TAURI_INTERNALS__` présent → hôte `tauri` (D30) | V |
| `apps/web/src/toolbar-profiles.ts:66` (`edit-original`) | non | bouton gardé (`requires: officeConverter`) | V |

### CLI

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/cli/src/session.ts:189-198` (`readPdfNoticed`) | oui (commentaire) | le mode passe déjà ; « reste en mode page » devient faux pour un Word (D23) | V |
| `apps/cli/src/session.ts:204-218` (`readDoc`, branche Office) | non | passe déjà `original` | V |
| `apps/cli/src/main.ts:42-47` (usage) | oui | `--pdf` vaut aussi pour un Word | V |
| `apps/cli/src/main.ts:53` (`pdfModeOf`) | non | réutilisé | V |
| `apps/cli/src/formats.ts:81` (`FORMAT_LOTS`, Office) | oui | trois Word sur leur ligne, note `--pdf editable` (D23) | V |
| `apps/cli/src/office.test.ts:50-80` | oui (ajout) | cas `--pdf editable` (D24) ; cas actuels inchangés | V |
| `scripts/essais/cli-essai.mjs:441-465` | oui (ajout) | `convert cours.docx --pdf editable` (D23) | V |
| `scripts/essais/cli-comparer.mjs` | non | défaut `page` : sorties égales | V |

### Essais, mesures, fabriques

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `scripts/essais/ssim.mjs` (neuf) | oui | `ssimOf` déplacé (D26, DA4) | S |
| `scripts/tests/ssim.test.mjs` (neuf) | oui | images égales → 1 ; motif fixe → valeur figée avant le déplacement | S |
| `scripts/essais/og93-notebook-ssim.mjs:35-85` | oui | importe `ssimOf` ; sortie inchangée | V |
| `scripts/essais/fabriques/og58-corpus.py` | oui (ajout) | `word.fodt` (D25) | V |
| `scripts/essais/oh69-imports-word-navigateur.mjs` (neuf) | oui | S1 à S4 par coque simulée, mesures avant et après, captures (D30) | S |
| `scripts/essais/coque-simulee.mjs` (neuf) | oui | faux `__TAURI_INTERNALS__` servi par Node (DA6) | S |
| `scripts/essais/commun.mjs:224` (`choosePdf`), `dropFile`, `serve`, `coqueCsp` | oui (ajout) | `pdfMeasures(page)` ajouté ; le reste réutilisé | V |
| `scripts/essais/og99-pdf-modifiable-navigateur.mjs:87-88` (`measures`) | oui | appelle `pdfMeasures` de `commun.mjs` (une ligne) | V |
| `scripts/essais/c16-office-navigateur.mjs:68-73` | non | S3 du web : refus gardé, à garder vert | V |
| `scripts/verifier.sh:49` | oui (ajout) | `node --test scripts/tests/ssim.test.mjs` (D32) | V |
| `scripts/verifier.sh:148-151` | oui (ajout) | ligne à part `oh69-imports-word-navigateur.mjs`, coque simulée sans LibreOffice (D32) | V |
| `scripts/tests/verifier-e2e.test.sh:21` | oui (ajout) | garde de la ligne neuve, comme OG99 | V |

### Tests de la page

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/app/workspace.test.ts:1417` | oui | « PDF converti d'Office : aucune question » devient : Word → question ; `.pptx` → aucune question | V |
| `apps/web/src/app/workspace.test.ts:2033-2160` (S5 de C16) | non | sans `askPdfMode` ni `editable` : mode page, original gardé ; à garder vert | V |
| `apps/web/src/app/workspace.test.ts:2075` | oui | nouveau texte de D10 (par la constante, intitulé du test) | V |
| `apps/web/src/app/open-export.test.ts:125` | oui (ajout) | cas Word, repli, nom ; le cas `a.pdf` avec original reste en page | V |
| `apps/web/src/platform/office-import.test.ts:30-37` | oui | liste des messages figés : D10 | V |
| `apps/web/src/ui/PdfImportDialog.test.tsx:24` | oui (ajout) | titre Word ; titre PDF inchangé | V |
| `apps/web/src/app/pdf-choice.test.ts` | oui | `pending()` rend `{ name, word }` | V |
| `apps/web/src/app/pdf-editable.test.ts` | non | à garder vert | V |
| `apps/web/src/app/workspace.test.ts:2065` (« Modifier dans l'application d'origine ») | oui (ajout) | S3 : après « Garder la page », le faux `openOriginal` reçoit `cours.docx` (D24) | V |
| `apps/web/src/vocabulaire.test.ts` | non | garde des mots interdits, à garder vert | V |

### Documentation

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `docs/essais/oh69-imports-word.md` (neuf) | oui | mesures avant, après, tailles Wasm, coque | S |
| `docs/design/captures/imports-word/` (neuf) | oui | captures (D33) | S |
| `docs/essais/og99-pdf-modifiable.md` | non | mesures d'OG99, intactes | V |
| `docs/essais/coque-windows.md:102-110` (C16-1, C16-4, C16-6, C16-7, C16-9) | oui | C16-1, -4, -7, -9 : `cours.docx` ouvre maintenant la boîte « Comment importer ce document ? » ; ces gestes répondent « Garder la page telle quelle » (attendus inchangés ensuite) ; C16-6 inchangé (aucun convertisseur, aucune question), précisé | V |
| `docs/essais/coque-windows.md` § 8 (lignes neuves) | oui (ajout) | OH69-1 LibreOffice : `word.docx`, `.doc`, `.odt` en modifiable, titre réécrit ; OH69-2 Word seul (COM) : même chose ; OH69-3 page modifiable → « Modifier dans l'application d'origine » dit l'avis de D10 ; OH69-4 « Garder la page telle quelle » → Word ouvre l'original | V |
| `docs/essais/coque-macos.md:107-109` (C16-1 à C16-3) | non | `diapos.pptx` seul : aucune question | V |
| `docs/essais/coque-macos.md` § 8 (ligne neuve) | oui (ajout) | OH69-1 : `word.docx` en modifiable avec `LibreOffice.app` | V |

**Effets de bord sur l'existant**
- Un `.docx`, `.doc` ou `.odt` converti dans la coque pose désormais la question au lieu d'ouvrir le fond figé :
  `workspace.test.ts:1417` réécrit (Word → question, `.pptx` → aucune), test neuf D24 (1).
- En mode modifiable, un document Word n'a plus d'original : « Modifier dans l'application d'origine » dit l'avis de
  D10 ; test neuf de `workspace.test.ts` (page modifiable → avis, rien envoyé).
- `NOT_OFFICE_PAGE_MESSAGE` change de texte pour toute page sans original : `office-import.test.ts:30-37`,
  `workspace.test.ts:2075`.
- `--pdf editable` change la sortie de la CLI sur un Word (fond `pdf-page` avant, éléments après) : `office.test.ts`
  (cas neuf), `cli-essai.mjs` (cas neuf) ; sans `--pdf`, `office.test.ts:50-80` reste vert.
- Le titre de la boîte change pour un Word converti seulement : `PdfImportDialog.test.tsx:24` et
  `og99-pdf-modifiable-navigateur.mjs:153` gardent « Comment importer ce PDF ? » ; un PDF nommé `x.docx` aussi
  (`open-export.test.ts`, cas neuf de D24 (3)).
- `pdf-choice.ts` rend `{ name, word }` au lieu du nom : `pdf-choice.test.ts` mis à jour, `App.tsx:1026` suit ;
  `App.test.tsx` (montage de la boîte) à garder vert.
- Les fiches de Jérôme `coque-windows.md` C16-1, -4, -7, -9 attendaient un onglet sans question pour `cours.docx` :
  réécrites (réponse « Garder la page telle quelle »), lignes OH69 ajoutées ; vérifiées au prochain passage du PC.
- `ssimOf` change de fichier : `scripts/tests/ssim.test.mjs` (valeur figée avant le déplacement) et une passe
  d'`og93-notebook-ssim.mjs` sur un `.notebook` de `~/telechargements-roomboard/notebook/`, valeur égale à
  `docs/essais/og93-notebook.md`.

**Chantiers en cours** (aucun autre worktree sur la machine ; aucun de l'autre machine donné par l'orchestrateur)
- PR #116 `perf/oh29-import-glisser` (OH29) : `pdf-editable.ts`, `pdf-board.ts`, `pdf-objects-reader.ts`,
  `apps/cli/src/session.ts` (autre bloc que le commentaire de D23), `main.ts:401-410` (bloc voisin de la ligne 400
  d'OH69 : conflit attendu), `crates/roomboard-core/src/document.rs` (taille du module principal), `verifier.sh`,
  `verifier-e2e.test.sh` ; OH69 ne touche pas `pdf-editable.ts` (D21).
- PR #112 `feat/oh1-polices` (OH1) : `open-export.ts` (champs `faces`, `fontNotices` d'`OpenedDocument`, autre bloc
  qu'`openPdfDocument`), `workspace.ts` (`openDocument`, autre bloc qu'`openPdf`), `office.rs`, `roomboard-office.rs`
  (polices dans le profil de LibreOffice : change la mesure), `main.ts:397-410` (même bloc que la ligne 400 d'OH69),
  `App.tsx:151` (autre bloc que `:1026`), `fabriques/pdf.mjs`, `verifier.sh`.
- Worktree `~/projets/roomboard-wt/og91-texte-fidele` (OG91, sans PR) : `pdf-board.ts`, `board-list.ts`,
  `cli-essai.mjs` (autre bloc que l'Office), `fabriques/pdf.mjs`.
- PR #115 (OH45, instruments) et PR #113 (OH51, gomme) : `App.tsx`, `verifier.sh` ; aucun fichier d'OH69 hors de
  `verifier.sh`.

**Termes cherchés**
- Graphe : `graphify query "import Word par LibreOffice et PDF modifiable" --budget 1500` ; `affected
  "apps/web/src/app/open-export.ts::openPdfDocument()"`, `affected "PdfImportDialog()"`, `affected "officeHandler()"`,
  `affected "ssimOf()"` (tous avec `--graph ~/.cache/graphes/roomboard/graphify-out/graph.json`).
- Texte : `askPdfMode|openPdf|original|editable|office` (`workspace.ts`) ; `office|Office|pdfHandler|openPdf`
  (`import.ts`) ; `original` (`crates/roomboard-core/src/*.rs`, `core/api.ts`) ; `SetBackdrop|set_backdrop` ;
  `edit-original|editOriginal|NOT_OFFICE_PAGE` ; `cette page ne vient pas` ; `WORD_|isWord|wordprocessing` ;
  `OFFICE_IMPORT_EXTENSIONS|odt` ; `PDF_DIALOG_TITLE|Comment importer ce PDF` ; `ssim|SSIM` (`scripts/`) ;
  `__TAURI|tauri|ipc` (`scripts/essais/`) ; `soffice|roomboard-office|corpus|measure` (essai OG99) ;
  `office|pdfMode|--pdf|editable` (`apps/cli/src`) ; `SANS_SOFFICE|cours.docx` (`cli-essai.mjs`) ;
  `Xvfb|broadway|tauri dev` (`docs/`) ; `ASSOCIATED_EXTENSIONS` ; `fc-list : family` ;
  `__TAURI|isTauri|ipc ===` (`main.ts`, `host-tauri.ts`), `invoke<…>("…")` (commandes appelées par la page),
  `__TAURI_INTERNALS__|mockIPC|@tauri-apps/api/mocks` (`apps/`, `scripts/` : aucune simulation existante) ;
  `beforeBuildCommand|frontendDist|devUrl` (`tauri.conf.json`) ; `members|exclude` (`Cargo.toml`) ;
  `regle_de_charge|regle_charge_rendre` (`scripts/regle-charge.sh`) ; `docx|C16|Office` (`docs/essais/coque-*.md`).

**Modules à réutiliser ou à étendre**

| besoin du chantier | module existant (chemin:ligne) | interface appelée ou étendue | décision |
|---|---|---|---|
| convertir le Word en PDF (coque) | `crates/roomboard-shell/src/office.rs:571` | `convert_granted(g, path, c, root, timeout)` par `convertOffice(ipc, path)` (`host-tauri.ts:143`) | réutiliser |
| convertir le Word en PDF (CLI, essai) | `crates/roomboard-shell/src/bin/roomboard-office.rs` | `roomboard-office <entrée> <sortie.pdf>` ; CLI : `convertOfficeFile(path, env)` (`office-node.ts`) | réutiliser |
| PDF → textes et images | `apps/web/src/app/pdf-editable.ts:79` | `readEditablePdf(file, deps)` | réutiliser |
| fond figé et original (mode page, repli) | `apps/web/src/app/pdf-convert.ts:50` | `readPdfFile(file, deps)` | réutiliser |
| choisir le mode et adapter au Word | `apps/web/src/app/open-export.ts:65` | `openPdfDocument(file, deps, mode)` : signature inchangée, règle Word, repli, nom, avis ; ajout `editableOffered(file: Pick<PdfSource, "name" \| "original">): boolean` et `isWordConverted(file): boolean`, appelés aussi par `workspace.ts:568` | étendre |
| reconnaître un Word | `apps/web/src/platform/office-import.ts:45` | `WORD_EXTENSIONS: readonly string[]`, `isWordName(name: string): boolean` ajoutés à côté d'`extensionOf`, `isOfficeName` | étendre |
| racine du nom | `apps/web/src/platform/office-import.ts:73` | `officeStemOf(name)` | réutiliser |
| poser la question | `apps/web/src/app/workspace.ts:568` + `app/pdf-choice.ts` | `deps.askPdfMode(name, word?: boolean)` ; `PdfChoice.ask(name, word = false)`, `pending(): { name: string; word: boolean } \| null` | étendre |
| boîte de choix | `apps/web/src/ui/PdfImportDialog.tsx:42` | `PdfImportDialog({ name, word?, choose, cancel })` ; ajout `PDF_DIALOG_WORD_TITLE`, `WORD_PAGE_DETAIL`, choisis par `props.word === true` | étendre |
| simuler la coque dans Chromium | aucun (termes `__TAURI_INTERNALS__`, `mockIPC`, `@tauri-apps/api/mocks`, `tauri` dans `scripts/essais/` : rien) | `installerCoqueSimulee(context, page, { convert(path): Promise<string>, originals: string[] }): Promise<{ deposer(paths: string[]): Promise<void> }>` dans `scripts/essais/coque-simulee.mjs` (DA6) | nouveau module |
| avis des polices et des pages | `apps/web/src/app/board-files.ts` (`boardWarningsMessage`), `pdf-convert.ts` (`pdfFirstPagesMessage`) | appelés par `readEditablePdf` | réutiliser |
| curseur d'attente | `apps/web/src/platform/office-import.ts:204` | `withConversionMark` (déjà monté, `main.ts:448`) | réutiliser |
| mode de la CLI | `apps/cli/src/main.ts:53`, `session.ts:191` | `pdfModeOf(p)`, `readPdfNoticed(name, blob, original)` | réutiliser |
| note de format de la CLI | `apps/cli/src/formats.ts:81` | `FORMAT_LOTS` : `each([".docx", ".doc", ".odt"], lot4("office", …))` à part | étendre |
| SSIM | `scripts/essais/og93-notebook-ssim.mjs:35` | `ssimOf({ a, b, w, h }): number`, déplacé dans `scripts/essais/ssim.mjs` (DA4) | étendre |
| capture d'une page entière | `scripts/essais/og93-notebook-ssim.mjs:87-120` (patron) ; `commun.mjs` | `dropFile`, `choosePdf`, `frames`, `item("fit-page")`, `serve`, `coqueCsp`, `loadPlaywright`, `gitSha` | réutiliser |
| mesures `pdf-extraction` / `pdf-pose` | `scripts/essais/og99-pdf-modifiable-navigateur.mjs:87-88` | `pdfMeasures(page): Promise<{ name, ms }[]>` ajouté à `commun.mjs`, OG99 l'appelle | étendre |
| fabriquer le corpus | `scripts/essais/fabriques/og58-corpus.py` | `doc()`, `ff()`, `par_style()`, `frame_img()` ; `word.fodt` ajouté | étendre |

## 4. Hypothèses à revoir

**Niveau 1 — difficiles à défaire ou visibles des utilisateurs**
- H1-1 La question vient **après** la conversion : l'utilisateur attend LibreOffice (curseur d'attente) avant de voir
  la boîte ; Annuler jette une conversion faite (D6, DA3).
- H1-2 En « Pouvoir modifier le texte et les images », le document Word n'est pas gardé dans le tableau :
  « Modifier dans l'application d'origine » et la surveillance n'existent qu'en « Garder la page telle quelle » (D9, DA2).
- H1-3 Titre « Comment importer ce document ? » pour un Word converti seulement, porté par un drapeau `word` jusqu'à la
  boîte (D6, D11).
- H1-4 Pour un Word, une phrase ajoutée au détail existant de « Garder la page telle quelle », qui annonce « Modifier
  dans l'application d'origine » (D12).
- H1-5 « cette page n'est pas liée à un fichier Word, Excel ou PowerPoint » remplace l'avis actuel, pour toute page (D10).
- H1-6 Avis du repli et du document fait d'images (D14, D15).
- H1-7 Seuil : moyenne par fichier ≥ 0,76 sur chacun des trois fichiers du corpus fabriqué ; fichiers téléchargés sans
  seuil (D27).

**Niveau 2**
- H2-1 Référence du SSIM : le fond figé dessiné par pdf.js, réduit à 960 de large ; la méthode exacte d'OG58 n'est pas
  sur cette machine (D26).
- H2-2 Corpus fabriqué en `.fodt` puis converti par LibreOffice, polices Liberation : il mesure la voie, pas les polices
  (D25).
- H2-3 Essai de la coque sous Broadway avec un binaire debug (`cargo build --features tauri/custom-protocol`, sans
  `tauri build`) ; si la page ne charge pas le `dist` embarqué ou si Broadway échoue, la coque simulée reste la preuve (D31).
- H2-4 Captures de la coque à l'échelle de Broadway (D33).
- H2-5 Les champs d'OG91 et les polices d'OH1 arriveront par leurs fichiers ; si OG91, OH1 ou OH29 fusionne avant la
  clôture, mesure avant rejouée sur la base rebasée, puis mesure après (D22).
- H2-6 Mesure avant sous 0,76 : arrêt sur « critère non tenu » si la cause est dans une zone voisine (D28).
- H2-7 `--pdf` garde son nom pour un Word dans la CLI (D23).
- H2-8 La coque simulée sert les seules commandes relevées dans le code ; toute autre commande fait échouer l'essai avec
  son nom (pas de réponse inventée). Elle ne prouve ni la boîte GTK, ni le vrai dépôt, ni le processus Rust de la coque
  (D30, DA6).
- H2-10 Le mode par défaut de l'essai (PDF fabriqué à la place de LibreOffice) entre dans `verifier.sh --e2e` ; la vraie
  conversion reste hors e2e (D32).
- H2-9 Avec OH29 non fusionnée, le temps d'import d'un document à nombreuses images (22EasySteps, 27 images) est celui
  d'OG99 ; écrit sans seuil (D29).

## 5. Décisions d'architecture

**DA1 — La règle du Word vit dans `openPdfDocument`.**
Contexte : `openPdfDocument` est déjà le seul point d'entrée du PDF pour la page et la CLI (OG99 D24) ; `pdf-editable.ts` est
en travaux dans OH29. Décision : mode, repli, nom d'onglet et avis du Word sont tranchés là, autour de `readEditablePdf` et
`readPdfFile` appelés par leur interface. Conséquences : la CLI hérite du Word sans code ; aucun fichier d'OH29 ni d'OG91
touché ; le constat `architecture-constats.md:50` (module peu profond) se ferme. Écarté : un mode `word` dans `readEditablePdf`.

**DA2 — L'original n'est gardé qu'en mode page.**
Contexte : le cœur ne cite l'original que sur un fond `pdf-page` (`document.rs:182`) ; un document modifiable n'a pas ce
fond. Décision : en modifiable, l'original n'est pas écrit. Conséquences : 0 octet de Wasm, aucun champ de format, aucune
CLI à changer ; « Modifier dans l'application d'origine » se limite au mode page et l'avis devient vrai (D10). Réversible :
un champ d'original par page pourra s'ajouter plus tard sans casser les fichiers.

**DA3 — La question est posée après la conversion, dans `ws.openPdf`.**
Contexte : `officeHandler` (couche `platform/`) convertit puis ouvre ; la boîte est un port de l'espace de travail
(`askPdfMode`). Décision : `ws.openPdf` appelle `editableOffered(file)` et passe `isWordConverted(file)` à la question ;
le gestionnaire ne change pas ; `pdf-choice.ts`, `App.tsx:1026` et `main.ts:400` portent le drapeau (une ligne chacun hors
`pdf-choice.ts`). Conséquences : une règle, un drapeau ; l'attente de LibreOffice précède la boîte (H1-1) ; conflit d'une
ligne à résoudre avec OH1 et OH29 dans `main.ts`. Écarté : question avant la conversion (port neuf dans
`OfficeHandlerDeps`, mode porté sur trois couches) ; titre déduit du nom seul (faux pour un PDF nommé `x.docx`).

**DA4 — Un module SSIM partagé par les essais.**
Contexte : `ssimOf` existe dans `og93-notebook-ssim.mjs`, qui lance son `main` au chargement (même défaut que le constat
`architecture-constats.md:56`). Décision : `scripts/essais/ssim.mjs` exporte `ssimOf({ a, b, w, h }): number`, déplacé tel
quel ; OG93 et OH69 l'importent. Conséquences : une seule formule de fidélité ; test figé avant le déplacement. Écarté :
recopier la fonction.

**DA5 — La mesure de fidélité reste hors de l'e2e.**
Contexte : LibreOffice est lent sous la charge de la VM et dépend des polices (OG99 DA6). Décision : `--libreoffice`
convertit le corpus et mesure, joué par l'orchestrateur avant et après, rapport écrit ; l'e2e joue le même essai avec un
PDF fabriqué à la place de la conversion. Conséquences : le chemin du Word dans la page est couvert par `verifier.sh --e2e`,
la fidélité par `--rapport`. Écarté : LibreOffice dans le bloc `--e2e`.

**DA6 — Une coque simulée pour les essais Chromium.**
Contexte : dans Chromium, un `.docx` tombe sur `officeWebHandler` ; la page choisit l'hôte `tauri` dès que
`__TAURI_INTERNALS__` existe (`files.ts:167-185`) et ne parle à la coque que par `invoke` et `listen` (`host-tauri.ts`).
Décision : `scripts/essais/coque-simulee.mjs` injecte (`addInitScript`) `invoke`, `transformCallback`, `metadata` et l'écoute
d'événements ; les commandes relevées sont servies par Node (`exposeFunction`), `convert_office` par le vrai
`roomboard-office`. Conséquences : S1 à S4 jouent un vrai Word déposé jusqu'aux éléments ; inventaire des commandes du
démarrage fait à la première tâche de l'essai. Écarté : `@tauri-apps/api/mocks` en module (non chargeable avant la page).

## 6. Scénarios d'acceptation

- **S1 — Un .docx modifiable dans la coque.** Joué par coque simulée (déposer `word.docx`) et dans la coque sous
  Broadway (« Importer », boîte GTK, `~/.cache/tmp/oh69-corpus/word.docx`), chacun dit au rapport. Le document du
  corpus (titres, deux colonnes, tableau, deux images) ouvre la boîte « Comment importer ce document ? »
  s'ouvre avec « Pouvoir modifier le texte et les images » choisi ; toucher « Importer » : un onglet `word.roomboard`,
  le titre est un texte qu'on réécrit, une image se déplace seule ; enregistrer, rouvrir : le titre réécrit et l'image
  déplacée sont là.
- **S2 — Les trois formats, mesurés.** Le corpus en `.docx`, `.doc` et `.odt`, converti par `roomboard-office`, s'ouvre
  en éléments modifiables par coque simulée ; `oh69-imports-word-navigateur.mjs --libreoffice --rapport` écrit, avant et
  après (même base, D22), le SSIM de chaque page
  (moyenne ≥ 0,76 par fichier), le nombre d'éléments par page et le temps d'import ; tailles Wasm identiques.
- **S3 — Garder la page, ou annuler.** Sur le même `.docx`, choisir « Garder la page telle quelle » : chaque page en fond
  figé, « Modifier dans l'application d'origine » envoie `word.docx` et ses octets à la coque (`open_original` relevé
  par la coque simulée ; vitest D24 (2)) ; recommencer et toucher « Annuler » : aucun onglet,
  aucun message ; sur une page modifiable, « Modifier dans l'application d'origine » dit « cette page n'est pas liée à un
  fichier Word, Excel ou PowerPoint ».
- **S4 — Le repli.** Un Word dont la lecture modifiable échoue (test : extraction qui rejette ; document fait d'images)
  arrive en fond figé, original gardé, avec l'avis de D14 ou de D15 ; un `.pptx` dans la coque s'ouvre comme avant, sans
  question ; un PDF nommé `x.docx` déposé garde le titre « Comment importer ce PDF ? ».
- **S5 — Web et CLI inchangés par défaut.** Sur le web, déposer `cours.docx` : « cours.docx : exportez en PDF depuis
  Office », rien d'ajouté (`c16-office-navigateur.mjs` vert) ; dans la CLI, `convert cours.docx x.roomboard` donne des
  fonds `pdf-page` comme avant, `convert cours.docx x.roomboard --pdf editable` donne un texte « RoomBoard cours » et
  aucun fond ; `verifier.sh --e2e : OK`.

## 7. Hors périmètre

- Lecteur Word sur le web (craft-docx d'OH36, autre lot, attend un go) ; le web garde son refus.
- PowerPoint modifiable (lot 7, DeckCraft, décision 0350), Excel et OpenDocument tableur ou présentation.
- Texte qui se recompose d'une page à l'autre : chaque bloc reste une boîte (plan OG58, lot 8).
- Interligne, espacement, justifié (OG91) ; polices livrées et polices du profil de LibreOffice (OH1) ; vitesse d'import
  avec images et glisser d'une page dense (OH29).
- Original gardé en mode modifiable (champ du cœur, Rust et format : DA2).
- Repli automatique d'un PDF déposé (comportement d'OG99 gardé).
- Essais Windows (Microsoft Office par COM, même code de page) et macOS : fiches de Jérôme, après la fusion.
- Fichiers téléchargés de `~/telechargements-roomboard/` : mesurés, jamais commités.
- Aucun endroit touché dans un autre dépôt.

## 8. Portes immédiates

Aucune.
