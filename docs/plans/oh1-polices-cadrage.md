# OH1 — Polices livrées de même largeur (imports, lot 4 du plan OG58) — cadrage

## 1. Demande et gabarit

**Demande** : un texte importé dont la police manque garde sa mise en page : RoomBoard livre des polices libres de même
largeur (Carlito, Caladea, Liberation…), les charge à la demande, les substitue d'elles-mêmes au dessin et le dit par
un avis discret (« Police Calibri absente : remplacée par Carlito, de même largeur. »).

**Gabarit** : `chantier` (40 questions) ; 39 consommées. Mode autonome : aucune question n'est allée à Jérôme.
Révision 2 : contre-relecture du 2026-11-28 et décisions de l'orchestrateur (A à D, citées en source « orchestrateur »).
Graphe présent (`~/.cache/graphes/roomboard`), interrogé avant les lectures (`query`, `affected`) ; recherche texte
(`git grep`) pour les chaînes, styles et noms de fichiers. Sources web lues (licences, dépôts) ; rien téléchargé.

Décisions de Jérôme citées (brief OH1, 28/11, mot pour mot) : « L'objectif c'est d'avoir des import le plus fidéle
possibles et de permettre l'édition. Je me fout de savoir la taille du fichier d'installation,ce qui compte et la
fluidité et légèreté d'utilisation. » ; « C'est valable pour tout les former sauf la 3d. »

## 2. Décisions

| # | point | décision | source | réversible ? |
|---|---|---|---|---|
| D1 | Base et séquencement | Base d'OH1 : `origin/main` **plus la fusion du seul commit OG99 T1 `fe132635`** (`core/fonts.ts`, `platform/font-probe.ts`, terminés, isolés). Aucun autre fichier d'OG99 n'est repris ni réécrit ; les commits étant identiques, la fusion d'OG99 plus tard ne crée aucun conflit sur ces deux fichiers. La partie PDF (branchement sur l'import modifiable, S1) est la **dernière vague**, jouée seulement quand OG99 est dans `origin/main` ; tout le reste avance avant (DA5). | orchestrateur, décision A (OG99 T8 commité à 23:54, branche locale non poussée) ; `git show --stat fe132635` (2 fichiers, 112 lignes) | oui |
| D2 | Où la police est choisie (V) | Une seule fonction donne la famille CSS : `textFont` (`engine/text-layout.ts:28`), appelée par la mesure (`measureWith`, `:38`), le dessin (`canvas2d.ts:426`, `:433`) et la zone d'édition (`text-editor.ts:320`). **Une recopie** : `rich-dom.ts:43` écrit sa propre pile (`"<police>", Atkinson…`, sans le repli Georgia/Courier). Rust : les lecteurs gardent le nom de la source (`board/read.rs:667` `family`, `qt_html.rs:139`, `flipchart/read.rs:1135`) ; `.olf` en TS (`olf-read.ts:156`) ; aucune mesure de texte en Rust. CLI : repli `0,6 × taille` sans toile (`text-layout.ts:49`). Trois peintres : écran (`board-session.ts`), vignettes et superposition PNG (`main.ts:163`, `:343`), superposition vectorielle (`pdf-overlay-vector.ts:85`, page et CLI). | graphe `affected textFont` ; code lu | — |
| D3 | Nom gardé dans le document | OH1 n'impose rien à OG99. Les lecteurs de tableaux blancs gardent le nom de la source (`Calibri`) ; le PDF modifiable garde la règle d'OG99 (police posée, `Carlito` si Calibri manque). **Les deux se dessinent avec la face livrée** : `fontStack("Calibri")` mène à Carlito, `fontStack("Carlito")` aussi. | orchestrateur, décision B ; OG99 D16 ; D2 | oui (DA1) |
| D4 | Où vit la table | TS, `core/fonts.ts` (commit OG99 T1), étendu par ajouts seulement ; aucune table en Rust : rien n'y mesure ni n'y dessine du texte. Module principal et module `formats` : 0 o. | brief (« ce qui peut vivre côté TS y vit ») ; OG99 DA3 ; D2 | oui |
| D5 | Équivalences livrées | Table minimale (Calibri → Carlito ; Cambria → Caladea ; Arial, Helvetica → Liberation Sans ; Times New Roman, Times → Liberation Serif ; Courier New, Courier → Liberation Mono) **plus** Comic Sans MS → Comic Relief et Georgia → Gelasio. Écartés : Arial Narrow → Liberation Sans Narrow (GPL-2 avec exception, non livrée, reste dans la pile si installée) ; Segoe UI → Selawik (« open source replacement », aucune phrase écrite de même largeur) ; Verdana, Tahoma (aucune libre sûre ; Wine Tahoma est LGPL). | Comic Relief : README de `loudifier/Comic-Relief` (« designed to be metrically equivalent to the popular Comic Sans MS ») ; Gelasio : README de `SorkinType/Gelasio` (« metrics compatible with Georgia in its Regular, Bold, Italic and Bold Italic weights ») ; corpus réel : Comic Sans MS 350 fois, Times New Roman 172, Arial 61 dans les `.iwb` et `.notebook` de `~/telechargements-roomboard` | oui |
| D6 | Sources et versions | Liberation **2.1.5** (release `liberationfonts/liberation-fonts`, `liberation-fonts-ttf-2.1.5.tar.gz`, 2021-09-30) ; Carlito : `google/fonts` `ofl/carlito/` (le dépôt `googlefonts/carlito` n'a plus que des sources à sa tête : « The fonts they were converted from remain in the git history ») ; Caladea : `huertatipografica/Caladea` `fonts/ttf/` (`googlefonts/caladea` est archivé) ; Gelasio : `SorkinType/Gelasio` `fonts/ttf/` ; Comic Relief : release `v1.300` de `loudifier/Comic-Relief` (`Comic-Relief-v1.300.zip`). URL exacte, version et SHA-256 de chaque fichier écrites **dans `SOURCES.json` seulement** (D9). | `gh api repos/<dépôt>` et `releases/latest`, arbres lus le 2026-11-28 | oui |
| D7 | Licences | Toutes les polices livrées sont en **OFL-1.1** (Liberation 2.x : `LICENSE` du dépôt, « Reserved Font Name Liberation » ; Carlito, Caladea, Gelasio, Comic Relief : `OFL.txt`, SPDX `OFL-1.1` lu par l'API). Aucune police GPL : les `LiberationSans-*.ttf` de `pdfjs-dist` (Liberation 1.07.4, GPL-2 avec exception, `THIRD_PARTY_NOTICES.md:226-233`) ne servent pas au dessin. Le texte de licence de chaque famille est posé à côté de ses fichiers sous le nom `OFL.txt` ; section « Polices livrées » dans `THIRD_PARTY_NOTICES.md` ; liste dans la PR. | brief étape 2 ; `pdfjs-dist/standard_fonts/LICENSE_LIBERATION` lu ; `controle-licences.mjs:15` (« OFL-1.1 (polices seulement) ») | — |
| D8 | Format des fichiers | TTF **tels que publiés**, sans retouche (ni WOFF2, ni sous-ensemble) : la conversion demanderait un outil hors du dépôt, et la taille d'installation ne compte pas. | brief (« la taille d'installation ne compte pas ») ; interdit « aucun paquet système » | oui |
| D9 | Emplacement et provenance | Fichiers : `apps/web/public/fonts/<famille>/` (`carlito/`, `caladea/`, `liberation/`, `gelasio/`, `comic-relief/`), chacun avec son `OFL.txt`. Provenance : **une seule source JSON**, `apps/web/fonts/SOURCES.json` (format `roomboard-font-sources`, schéma 1 : par face `family`, `bold`, `italic`, `fichier`, `url`, `version`, `sha256`, `licence`, `preuve`, `lu_le`), hors de `dist` comme `apps/web/backgrounds/SOURCES.json`. Vite copie `public/` dans `dist/` ; la coque sert `dist/` (CSP `font-src 'self'`, `tauri.conf.json:18`). Le contrôle hors ligne lit les `.txt` de `dist` (`controle-hors-ligne.mjs:11`) : chaque hôte des `OFL.txt` (`scripts.sil.org`, `openfontlicense.org`, relevés au téléchargement) entre dans `NON_FETCHED_HOSTS` (`:13`) avec sa raison, et `controle-hors-ligne.test.sh` gagne un cas (`.txt` de licence avec ces hôtes → 0). | orchestrateur, constats C2 et C8 ; `apps/web/backgrounds/SOURCES.json`, `src/backgrounds/sources.test.ts`, `pack.test.ts:39` (patron) | oui |
| D10 | Faces livrées | 4 faces (normal, gras, italique, gras italique) pour Carlito, Caladea, Liberation Sans, Serif, Mono, Gelasio ; 2 pour Comic Relief (pas d'italique publié) : **22 fichiers**. Graisses Medium et SemiBold de Gelasio non livrées (le cœur ne porte que gras oui/non, `api.ts:641`). | READMEs (D5) ; `rich_text.rs:16-22` | oui |
| D11 | Chargement | Rien au démarrage, pas même une déclaration. À la première demande d'une face `{ family, bold, italic }` : `new FontFace(famille, url(…), { weight, style })`, `load()`, ajout à `document.fonts` ; promesse gardée par face (cache de la session ; entre deux sessions : cache HTTP sur le web, fichiers embarqués dans la coque). Pas d'`unicode-range` : la face est chargée entière, les glyphes absents passent au repli de la pile. | brief étape 4 ; Jérôme (« fluidité et légèreté d'utilisation ») | oui |
| D12 | « Disponible » | Une famille est **disponible** si elle est installée (sonde d'OG99, `createFontProbe`) **ou si elle est elle-même livrée** (`Carlito` oui, `Calibri` non). C'est la réponse passée à `pickFont` d'OG99 (`installed`) et à l'avis des tableaux blancs. Une famille installée n'entraîne aucun chargement. | orchestrateur, constat C7 ; `font-probe.ts:10` (OG99) ; `pdf-editable.ts:29` (OG99 T8 : `installed(family)`) | oui |
| D13 | Branchement au dessin | `Canvas2DOptions` gagne `fonts?: FontGate` ; le moteur appelle `want({ family, bold, italic })` pour chaque segment mis en lignes, et `epoch()` entre dans la clé des trois caches de lignes (`canvas2d.ts:1020`, `:1030`, `:1041`). Face prête : époque + 1 ; **l'espace de travail** reçoit `onReady` et redessine chaque onglet (`redraw` de la session, `board-session.ts:334`, patron des images `:228-234`) ; `App.tsx` ne gagne qu'un abonnement (`ws.onFontsReady`) pour invalider les vignettes de ses caches (`thumbsFor`, `App.tsx:128-131`). La zone d'édition DOM suit seule (`document.fonts`). Les peintres d'export (`exportPainterOptions`, `canvas2d.ts:67`, dont `vectorPainter`, `pdf-overlay-vector.ts:85`) ne reçoivent pas de porte : ils mesurent avec les faces déjà chargées. | brief étape 4 (« attendre la police puis remesurer/redessiner ») ; orchestrateur, constat C3 ; code lu | oui |
| D14 | Premier dessin d'un import | Tableaux blancs : l'espace de travail attend `fonts.load(opened.faces, 2000)` (faces `{ family, bold, italic }` vues dans les pages, pas des familles) avant d'ouvrir l'onglet : le premier dessin a déjà la bonne largeur. PDF modifiable et `.roomboard` : pas d'attente (le retour d'OG99 n'est pas touché) ; le texte est redessiné à l'arrivée de la face (D13). | brief étape 4 ; orchestrateur, constat C4 ; `workspace.ts:598-616` | oui |
| D15 | Quand l'avis paraît | **Tableaux blancs** (`.iwb`, `.ubz`, `.notebook`, `.olf`, `.flipchart`, tous par `readBoardFile`, `board-convert.ts:28`) : une ligne par famille non disponible, `fontReplacedMessage` d'OG99 (`core/fonts.ts:81`) : équivalent livré → « Police <source> absente : remplacée par <livrée>, de même largeur. » ; aucun → « … remplacée par la police par défaut. ». **PDF modifiable** : les lignes et le canal d'OG99 (D17 d'OG99), tels quels. **PDF « page » et fichiers Office** : aucun avis. Raison : RoomBoard n'y dessine aucun texte (pdf.js dessine les glyphes du PDF, ou sa propre substitution réglée sur les largeurs du fichier) et le PDF d'un fichier Office contient déjà les polices que LibreOffice a prises ; savoir lesquelles manquaient demanderait de lire le `.pptx` ou le journal de LibreOffice, pour un message qui ne décrit rien de ce que fait RoomBoard. Ni à l'ouverture d'un `.roomboard`, ni au collage, ni à l'insertion d'un `.rbitem`. | libellé imposé (brief étape 5) ; orchestrateur, décision B et constat C6 ; OG99 D17 ; `pdf-editable.ts:50` (OG99 T8) | oui |
| D16 | Où l'avis paraît | Pour les tableaux blancs : le bandeau non modal existant (`ui/Toasts.tsx:39`, `role="status"`, en bas à droite de la scène, `rb.css:152-155`), variante « info » : icône `text`, pastille grise ; une ligne par police, **3 au plus**, puis « Et <n> autres polices remplacées. » ; durée `TOAST_MS` + 2 s par ligne au-delà de la première. Le PDF modifiable garde la boîte des avis d'OG99. | brief (« endroit discret (pas de modale bloquante) ») ; `toast.ts:12`, `:26` ; orchestrateur, décision B | oui |
| D17 | Tactile et clavier | Le bandeau ne se touche pas et ne prend pas le focus (`pointer-events: none`) : rien à faire au doigt ni au clavier ; lu par les lecteurs d'écran (`role="status"`) ; masqué en annotation (`rb.css:93`). La règle « tactile d'abord » est sans objet ici. | règle de Jérôme (tactile first, clavier second) ; `rb.css:93`, `:152` | oui |
| D18 | Vocabulaire | Libellés fixés ci-dessus ; aucun mot de `vocabulaire-interdit.json` (« métrique », « rendu », « objet »…) ni « police de substitution », « OCR », « BoardList », « wasm » à l'écran ; noms de fichiers de police dispensés s'ils tombaient sur un mot (aucun aujourd'hui). Les deux essais du vocabulaire restent verts, aucune dette neuve. | décision 0340 (coffre) ; `apps/web/src/vocabulaire.test.ts`, `vocabulaire-rust.test.ts` (PR #103) | — |
| D19 | Pile CSS, sans cycle | `fontStack(family, fallback)` dans `core/fonts.ts` rend `"<family>", <équivalents de la table dans l'ordre>, <fallback>` ; le **repli est passé par l'appelant** (`text-layout.ts` donne `TEXT_FONT_FAMILY`) : `core/fonts.ts` n'importe rien d'`engine/`, aucun cycle. Georgia et Courier New portent dans la table leur générique (`serif`, `monospace`), qui remplace le repli (règle d'OG11). Clé sans casse ni espaces (`arial` = `Arial`, table `KNOWN` d'OG99). Ex. `"Calibri", "Carlito", "Atkinson Hyperlegible", system-ui, sans-serif` ; `"Georgia", "Gelasio", serif`. `GENERIC_FALLBACK` (`text-layout.ts:24`) passe dans la table. | orchestrateur, constat C9 ; `text-layout.ts:24-31` ; `core/fonts.ts:25` (OG99) | oui |
| D20 | Police posée par l'utilisateur | Georgia et Courier New du panneau (`tool-options.ts:38-42`) profitent de la même pile : sur un appareil qui ne les a pas (Linux, Android), Gelasio et Liberation Mono au lieu du générique. | D19 | oui |
| D21 | Office (`.pptx`, `.docx`) | Un fichier Office est converti en PDF et posé en fond, en lecture seule (C16 ; OG99 H1-8 : pas de mode modifiable avant le lot 8) : **ses coupures sont décidées par le convertisseur**. OH1 donne les polices livrées à LibreOffice par son profil jetable (`<profil>/user/fonts/`, DA4). Windows avec PowerPoint (COM) : inchangé, Calibri y est. LibreOffice pour Windows livre déjà Carlito et Caladea ; les paquets Linux non (VM : `fc-match Calibri` → Noto Sans). | `office.rs:310`, `:511` ; `fc-list`, `fc-match` sur la VM ; rapport de bug LibreOffice 136170 (table de l'installeur : `Carlito-Regular.ttf` sous `share/fonts/truetype`) | oui (DA4) |
| D22 | Dossier des polices hors de la page | Coque : `bundle.resources` copie `apps/web/public/fonts/` sous `fonts/` des ressources, résolu une fois au lancement (`Office.fonts`) ; binaire `roomboard-office` : variable `ROOMBOARD_FONTS` ; CLI : `office-node.ts` la pose sur `apps/web/public/fonts` du dépôt (lu sur place, jamais copié, comme `standard_fonts`, décision 0284). | `apps/desktop/src-tauri/src/main.rs:169` ; `office-node.ts:33` ; coffre `0284` | oui |
| D23 | CLI (D15 du profil) | Aucune commande, opération, format ni champ de l'état neuf : `FORMAT_LOTS`, l'aide et `cli-essai.mjs` restent tels quels. Seul `office-node.ts` passe `ROOMBOARD_FONTS`. | `.claude/chantier.md` § CLI ; `formats.ts:81` | oui |
| D24 | Rust et Wasm | `roomboard-core`, `roomboard-formats`, `roomboard-wasm`, `roomboard-formats-wasm` non touchés ; seul `roomboard-shell` (natif) change. Tailles « avant » : celles d'`origin/main` actuel, données par la référence de l'orchestrateur ; les chiffres du brief sont périmés (après OG89 : principal 1 459 681 o, formats 2 802 323 o). « Après » : égales à l'octet. | orchestrateur, décision D ; `docs/essais/og89-boardlist.md:79-80` | — |
| D25 | polices.pdf | Aucun `polices.pdf` sur la VM hors fabriques (`find ~`, `~/telechargements-roomboard` : rien). La fabrique `pdfPolices` d'OG99 n'écrit ni `Widths` ni `FontDescriptor` : pdf.js y prend des largeurs à lui, la ligne « Calibri » n'a donc pas forcément les largeurs de Calibri. OH1 utilise sa propre fabrique `pdfPolicesLargeurs` (D38) ; `pdfPolices` reste intacte. | orchestrateur, constat C1 (bloquant) ; `fabriques/pdf.mjs:128-160` (branche OG99) | oui |
| D26 | `.pptx` en Calibri | Fabriqué par script : `scripts/essais/fabriques/office.mjs`, `pptxCalibri(zip, paragraphs)`, port de la fabrique Rust des tests (`office.rs:1012`) avec, par zone de texte, `<a:bodyPr wrap="square" lIns="0" rIns="0" tIns="0" bIns="0"><a:noAutofit/></a:bodyPr>` (retour automatique à la largeur de la boîte, sans réduction du texte), `<a:latin typeface="Calibri"/>`, langue `fr-FR`, aucune césure. Les paragraphes sont composés dans Chromium avec la face Carlito livrée (`measureText`, crénage par défaut, comme LibreOffice) : chaque ligne prévue remplit **90 à 95 %** de la boîte et le premier mot de la suivante n'y tient pas. Aucun fichier téléchargé, aucun `.pptx` suivi. | brief étape 10 ; `cli-lot3-cadrage.md` D43 ; orchestrateur, point non couvert « vérifie D26/D28 » | oui |
| D27 | Mesure, PDF modifiable | Essai `scripts/essais/oh1-polices-navigateur.mjs` : espion de `fillText` posé par `addInitScript`. Sur `pdfPolicesLargeurs` importé en mode modifiable : (a) **coupures** : la ligne Calibri est écrite pour que Liberation Sans (seul remplaçant installé sur la VM avant OH1, `FONT_REPLACEMENTS.sans`) dépasse la boîte d'OG99 (1,06 × largeur + taille) d'au moins 3 % — un test de la fabrique le vérifie sur les largeurs lues dans les fichiers — : **avant**, elle doit être dessinée en au moins deux morceaux (sinon l'essai échoue : mesure non probante) ; **après**, entière ; (b) **largeurs** : pour Calibri, Cambria et Comic Sans MS, rapport largeur dessinée / largeur du PDF dans [0,98 ; 1,02] après, relevé avant. Ce que la mesure ne prouve pas, écrit tel quel dans `docs/essais/oh1-polices.md` : pour Arial, Times New Roman et Courier New, avant et après sont égaux sur la VM (Liberation y est installée) ; leur preuve est le test de la pile et le rapport de largeur. « Avant » : `dist-avant.sh` (base) ; « après » : `dist`. | orchestrateur, constat C1 ; `scripts/essais/dist-avant.sh` ; OG99 D9 (boîte) | oui |
| D28 | Mesure, `.pptx` | `roomboard-office` convertit `pptxCalibri` **sans** `ROOMBOARD_FONTS`, puis **avec** ; pdf.js (`getTextContent`, regroupé par ligne de base) rend les lignes de chaque PDF. Après : lignes égales aux lignes prévues **et** police du texte nommée `Carlito` dans le PDF (`styles[fontName].fontFamily` ou `BaseFont`). Avant : au moins un paragraphe aux lignes différentes, sinon l'essai échoue (mesure non probante). Option `--office` de l'essai, hors `verifier.sh`, comme `--corpus-og58` d'OG99. | orchestrateur, constat C1 ; OG99 DA6 | oui |
| D29 | Mesure du premier et du second dessin | Entrées `PerformanceResourceTiming` des fichiers `fonts/…` et temps du dépôt à l'onglet dessiné : premier import d'un tableau en Calibri, puis second fichier en Calibri (aucune requête neuve attendue). Vérifié aussi : aucune requête `fonts/` au démarrage. Chiffres dans `docs/essais/oh1-polices.md`, aucun à l'écran. | brief étape 4 | oui |
| D30 | Un test par équivalence | Vitest : (1) `fontStack`, `shippedFace`, `fontNotices` pour chaque ligne de la table ; (2) `fonts-sources.test.ts` : pour chaque face de `SOURCES.json`, fichier présent, SHA-256 égal, `OFL.txt` dans son dossier, famille de la table `name` (ID 1) égale à `family`, licence `OFL-1.1` ; `SHIPPED_FACES` de `core/fonts.ts` égale à la projection de `SOURCES.json` (famille, gras, italique, fichier) ; aucun `.ttf` de `public/fonts` hors `SOURCES.json`. | brief étape 3 ; patron `pack.test.ts:39` | oui |
| D31 | Captures | 2x dans `docs/design/captures/imports-polices/` : `.iwb` en Comic Sans MS avant et après, bandeau d'avis, polices.pdf modifiable avant et après (dernière vague) ; par `--captures` de l'essai, jamais par `verifier.sh`. | brief étape 7 ; patron `--captures` (OG99 D31) | oui |
| D32 | Design | Bandeau existant (design-l4, L4-16), variante info : pastille `--rf-gray-100`, icône `text` en `--rf-gray-800`, texte 16 px, lignes en bloc, largeur bornée à 560 px avec retour. **Porte visuelle** de fin de lot. | `docs/plans/design-cadrage.md` ; `docs/design/charte.md` ; `rb.css:153-155` | oui |
| D33 | Exports | Export PDF : glyphes toujours en Liberation Sans de `pdfjs-dist` (décision 0284, Jérôme : « Garde ») : hors périmètre ; ses lignes viennent de `vectorPainter` (`pdf-overlay-vector.ts:85`), qui mesure avec le vrai contexte de la page (`:36-37`), donc avec les faces chargées. Export PNG et vignettes : même règle. | coffre `0284` ; `pdf-overlay-vector.ts:27`, `:85` ; `main.ts:163`, `:343` | — |
| D34 | Fenêtre d'annotation | Non branchée : elle dessine avec la pile CSS, donc avec les faces déjà chargées par la page, jamais les autres. | `annotate-start.ts:34` | oui |
| D35 | Zones voisines | Ni `layoutRich` ni l'interligne (OG91) ; ni `board-io.ts`, `board-list.ts`, `board.rs`, `board/read.rs` (OG89, OG93, OG70) ; ni `select.ts`, filtre Importer, SVG (OG90) ; ni `pdf-editable.ts`, `open-export.ts:57-68` (`openPdfDocument`), messages d'OG99. `text-layout.ts` ne change qu'aux lignes 24-31 (famille). | brief étape 6 ; orchestrateur, décisions A et B ; `git diff --name-only` des branches (§ 3) | — |
| D36 | Constats | Aucun constat ouvert sur les fichiers touchés, sauf `open-export.ts:57` (`openPdfDocument` peu profond), que traite OG99. La recopie de pile de `rich-dom.ts:43` (duplication nette, non listée) est fermée par OH1. Pas de « Constats à fermer » dans la demande. | `docs/architecture-constats.md` | — |
| D37 | Source absente | Le rapport d'OG58 (état des lieux des polices des `.iwb`, Comic Sans MS, et des `.flipchart`, Blackadder ITC) n'est ni dans `docs/`, ni dans `~/etudes`, ni dans `~/pilotage`. Remplacé par `~/.cache/tmp/og99-proto/notes-proto.md:133-138` et le relevé du corpus (D5). | recherche (§ 3, termes) | — |
| D38 | Fabrique polices.pdf d'OH1 | `pdfPolicesLargeurs(lib, faces)` dans `fabriques/pdf.mjs` (ajout) : par police citée (Calibri, Cambria, Arial, Times New Roman, Courier New, Comic Sans MS), dictionnaire `TrueType` WinAnsi avec `FirstChar 32`, `LastChar 255`, `Widths` lues dans la police livrée équivalente (Carlito, Caladea, Liberation…, par la table `cmap` et `hmtx`, en millièmes d'em), et `FontDescriptor` **sans** `FontFile2` (police non incluse) ; une ligne par police, la ligne Calibri assez longue pour D27 (a). Test (`fabrique-pdf.test.ts`, ajout) : la largeur de la ligne Calibri rendue par `getTextContent` égale la somme des avances Carlito à 0,5 % près. | orchestrateur, constat C1 | oui |
| D39 | Lecture des fichiers de police en script | Un seul lecteur minimal en JS, `scripts/essais/fabriques/ttf.mjs` (`name`, `head`, `hhea`, `hmtx`, `cmap` format 4), sert à `pdfPolicesLargeurs` (largeurs), au test des fichiers (D30, famille de la table `name`) et au contrôle de D27 (a). Aucune dépendance neuve (`@pdf-lib/fontkit` absent). | `apps/web/package.json` (aucun `fontkit`) ; D30, D38 | oui |

## 3. Carte d'impact

Le profil n'a pas de ligne « Surfaces d'impact » : rubriques déduites du graphe (`affected` de `textFont`,
`openBoardDocument`, `write_profile`, `showToast`) et de la recherche texte. Fichiers d'OG99 : `core/fonts.ts` et
`font-probe.ts` entrent dans la base par le commit T1 (D1) ; les autres sont cités au chemin de sa branche locale.

### Fichiers de police (neufs)

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/public/fonts/<famille>/*.ttf` (22) | oui | polices livrées (D9, D10) | S |
| `apps/web/public/fonts/<famille>/OFL.txt` | oui | licence à côté (D7) | S |
| `apps/web/fonts/SOURCES.json` | oui | seule source des URL, versions, SHA-256, licences (D9) | S |
| `THIRD_PARTY_NOTICES.md:226-237` | oui (ajout) | section « Polices livrées », renvoie à `SOURCES.json` ; le paragraphe pdfjs-dist reste | V |
| `scripts/controle-hors-ligne.mjs:13` (`NON_FETCHED_HOSTS`) | oui (ajout) | hôtes des `OFL.txt`, avec raison (D9) | V |
| `scripts/tests/controle-hors-ligne.test.sh` | oui (ajout) | cas `.txt` de licence | V |
| `apps/web/node_modules/pdfjs-dist/standard_fonts/` | non | GPL, servent à pdf.js et à l'export seulement (D7, D33) | V |
| `crates/roomboard-formats/tests/fixtures/LiberationSans-Regular.ttf` | non | donnée de test Rust | V |

### Table et choix de la police

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/core/fonts.ts` (commit OG99 T1) | oui (ajouts) | `SHIPPED_FACES`, `fontStack`, `shippedFace`, `isShipped`, `fontNotices` ; existant inchangé (D3) | V |
| `apps/web/src/core/fonts.test.ts` (commit OG99 T1) | oui (ajouts) | un test par équivalence (D30) ; cas d'OG99 inchangés | V |
| `apps/web/src/platform/font-probe.ts` (commit OG99 T1) | non | réutilisée (D12) | V |
| `apps/web/src/engine/text-layout.ts:24-31` | oui | `textFont` appelle `fontStack(f, TEXT_FONT_FAMILY)` ; `GENERIC_FALLBACK` part dans la table | V |
| `apps/web/src/engine/text-layout.ts:38-50`, `layoutRich` | non | mesure et mise en lignes inchangées (OG91) | V |
| `apps/web/src/app/rich-dom.ts:43` | oui | pile recopiée → `fontStack` | V |
| `apps/web/src/app/text-editor.ts:320` | non | passe déjà par `textFont` | V |
| `apps/web/src/ui/tool-options.ts:38-42` (`FONTS`) | non | liste du panneau inchangée (D20) | V |

### Chargement et dessin

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/platform/font-loader.ts` (neuf) | oui | chargeur de faces à la demande (DA2) | S |
| `apps/web/src/engine/render/canvas2d.ts:39` (`Canvas2DOptions`) | oui | `fonts?: FontGate` | V |
| `apps/web/src/engine/render/canvas2d.ts:1020`, `:1030`, `:1041` | oui | `want` + époque dans la clé des caches de lignes | V |
| `apps/web/src/engine/render/canvas2d.ts:67` (`exportPainterOptions`) | non | peintres d'export sans porte (D13) | V |
| `apps/web/src/engine/render/canvas2d.ts:151`, `:180`, `:231`, `:656` | non | textes du socle (repères, cartes), police par défaut | V |
| `apps/web/src/engine/render/select.ts:47-90` | non | passe les options telles quelles | V |
| `apps/web/src/app/board-session.ts:228-234`, `:334`, `:413` | oui | porte passée au moteur (`SessionShared.fonts`) ; `redraw` réutilisé | V |
| `apps/web/src/app/workspace.ts` (dépendances, `onFontsReady`) | oui | `onReady` → `redraw` de chaque onglet ; abonnement offert à `App` (D13) | V |
| `apps/web/src/ui/App.tsx:128-131` (`thumbsFor`) | oui (une ligne) | abonnement `ws.onFontsReady` : vignettes invalidées | V |
| `apps/web/src/ui/App.tsx:646` | non | effet de version inchangé | V |
| `apps/web/src/ui/page-thumbs.ts:96` (`invalidate`) | non | réutilisé | V |
| `apps/web/src/app/pdf-overlay-vector.ts:85` (`vectorPainter`) | non | mesure avec le vrai contexte (D33) | V |
| `apps/web/src/main.ts:209-210` | oui | un chargeur pour la page, disponibilité (D12) passée aux sessions et à l'espace de travail | V |
| `apps/web/src/main.ts:163`, `:343` | non | peintres d'export (D13) | V |
| `apps/web/src/main.ts` (`installed: installedFont`, OG99 T9, l. 381-402 de sa branche) | oui, dernière vague | remplacé par la disponibilité (D12) | S |
| `apps/web/src/annotate-start.ts:34` | non | D34 | V |
| `apps/web/vite.config.ts:14` | non | `public/` copié par défaut ; `PDFJS_ASSETS` inchangé | V |
| `apps/desktop/src-tauri/tauri.conf.json:18` (CSP) | non | `font-src 'self'` suffit | V |

### Import et avis

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/app/open-export.ts:19-25` (`OpenedDocument`) | oui | `faces` et `fontNotices` facultatifs (absents : comportement actuel) | V |
| `apps/web/src/app/open-export.ts:42-55` (`openBoardDocument`) | oui | remplit les deux champs | V |
| `apps/web/src/app/open-export.ts:57-68` (`openPdfDocument`) | non | zone d'OG99 (D35) | V |
| `apps/web/src/app/board-convert.ts:28`, `:66` (`readBoardFile`) | oui | faces des pages décodées ; `BoardReadDeps.available?` (absent : aucun avis, CLI) | V |
| `apps/web/src/app/pdf-editable.ts` (OG99 T8) | non | lignes et canal d'OG99 gardés (D15) | V |
| `apps/web/src/app/workspace.ts:598-616` (`openBoard`) | oui | attente bornée des faces (D14), bandeau (D16) | V |
| `apps/web/src/app/workspace.ts:530`, `:543-559` | non | `.roomboard` et PDF : aucun avis neuf (D15) | V |
| `apps/web/src/app/board-io.ts`, `platform/board-list.ts` | non | zone OG89 (D35) | V |
| `apps/web/src/platform/olf-read.ts:156` | non | garde le nom de la source | V |
| `apps/web/src/ui/toast.ts:5-12`, `:26` | oui | `ToastMessage` gagne `tone?: "info"` et `lines?` | V |
| `apps/web/src/ui/Toasts.tsx:10-35` | oui | variante info (icône, lignes) | V |
| `apps/web/src/ui/rb.css:152-155` | oui (ajout) | styles de la variante | V |
| `apps/web/src/platform/shell-web.ts:26` (`alert`) | non | les autres avis d'import y restent | V |

### Rust et Wasm

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `crates/roomboard-core`, `roomboard-formats`, `roomboard-wasm`, `roomboard-formats-wasm` | non | D4, D24 | V |
| `crates/roomboard-formats/src/board/read.rs:667`, `qt_html.rs:139`, `flipchart/read.rs:1135` | non | gardent le nom de la source (D3) | V |
| `crates/roomboard-shell/src/office.rs:310` (`write_profile`) | oui | copie les `.ttf` du dossier donné sous `<profil>/user/fonts/` | V |
| `crates/roomboard-shell/src/office.rs:511`, `:571` | oui | dossier des polices passé jusqu'au profil | V |
| `crates/roomboard-shell/src/office.rs:245` (`libreoffice_args`) | non | liste fixe inchangée (`:793`) | V |
| `crates/roomboard-shell/src/office/com.rs` | non | PowerPoint a Calibri | V |
| `crates/roomboard-shell/src/bin/roomboard-office.rs:56` | oui | lit `ROOMBOARD_FONTS` | V |
| `apps/desktop/src-tauri/src/main.rs:169` | oui | passe `Office.fonts` | V |
| `apps/desktop/src-tauri/tauri.conf.json` (`bundle.resources`) | oui | polices dans les ressources (D22) | S |

### CLI

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/cli/src/office-node.ts:33`, `:61` (`childEnv`) | oui | `ROOMBOARD_FONTS` (D22) | V |
| `apps/cli/src/main.ts:59` (aide) | non | aucune variable montrée de plus (D23) | V |
| `apps/cli/src/formats.ts:81` (`FORMAT_LOTS`) | non | aucun format neuf | V |
| `apps/cli/src/session.ts:181` (`openBoardDocument`) | non | champs facultatifs ignorés | V |
| `scripts/essais/cli-essai.mjs`, `cli-comparer.mjs` | non | sorties inchangées (D23) | V |

### Essais et fabriques

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `scripts/essais/oh1-polices-navigateur.mjs` (neuf) | oui | S1 à S5, `--captures`, `--office` | S |
| `scripts/essais/fabriques/ttf.mjs` (+ `.d.mts`, neufs) | oui | lecteur minimal des fichiers de police (D39) | S |
| `scripts/essais/fabriques/office.mjs` (+ `.d.mts`, neufs) | oui | `pptxCalibri` (D26) | S |
| `scripts/essais/fabriques/pdf.mjs` (+ `.d.mts`) | oui (ajout) | `pdfPolicesLargeurs` (D38) ; `pdfPolices` d'OG99 intacte | S |
| `scripts/essais/fabriques/tableaux.mjs` | oui (ajout) | `iwbPolices` : textes en Comic Sans MS, Times New Roman, Arial, Calibri | V |
| `scripts/essais/commun.mjs:201` (`dropFile`), `choosePdf` (OG99) | non | réutilisés | V |
| `scripts/essais/dist-avant.sh` | non | réutilisé pour « avant » | V |
| `scripts/verifier.sh:124-145` (liste e2e) | oui | essai neuf (sans `--office`) | V |

### Tests

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `platform/font-loader.test.ts`, `core/fonts-sources.test.ts` (neufs) | oui | chargeur, fichiers et provenance (D30) | S |
| `platform/fabrique-pdf.test.ts` (OG99) | oui (ajout), dernière vague | largeur de la ligne Calibri (D38) | S |
| `engine/text-layout.test.ts:95`, `:203-204` | oui | piles attendues : Comic Relief, Gelasio, Liberation Mono ajoutées | V |
| `app/text-editor.test.ts:554` | oui | `Georgia, serif` → `"Georgia", "Gelasio", serif` | V |
| `app/text-editor.test.ts:97`, `:559`, `engine/render/canvas2d.test.ts` (Atkinson) | non | police par défaut inchangée | V |
| `app/rich-dom.test.ts:31` | non | `toContain("Georgia")` reste vrai | V |
| `ui/Toasts.test.tsx`, `ui/toast.test.ts` | non (ajouts) | variante par défaut inchangée ; cas info ajoutés | V |
| `app/open-export.test.ts`, `app/workspace.test.ts` | non (ajouts) | sans chargeur ni `available` : comportement actuel | V |
| `app/pdf-editable.test.ts` (OG99) | non | règle d'OG99 inchangée (D3) | S |
| `crates/roomboard-shell/src/office.rs:873`, `:793`, `:1177` | non (ajout) | profil sans polices inchangé ; cas « avec polices » ajouté | V |
| `vocabulaire.test.ts`, `vocabulaire-rust.test.ts` | non | à garder verts (D18) | V |
| `engine/zone-s6-banc.test.ts` | non | empreinte inchangée | V |
| `ui/rb-css.test.ts` | non | littéraux du bandeau existant inchangés | V |
| `scripts/controle-licences.mjs` | non | npm et cargo inchangés | V |

### Documentation

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `docs/essais/oh1-polices.md` (neuf) | oui | mesures avant/après, ce qu'elles prouvent et ne prouvent pas, tailles, licences | S |
| `docs/design/captures/imports-polices/` (neuf) | oui | captures 2x | S |

### Effets de bord sur l'existant

- Un texte en Calibri, Cambria, Arial, Helvetica, Times, Courier, Comic Sans MS ou Georgia se dessine, sur un appareil
  qui n'a pas la police, avec sa police livrée au lieu d'Atkinson ou du générique : ses lignes changent (pour le mieux).
  Tests : `core/fonts.test.ts` (piles), essai S2.
- Un PDF modifiable d'OG99 dont la police posée est `Carlito` (ou `Liberation Sans`) se dessine avec la face livrée.
  Tests : `core/fonts.test.ts` (`fontStack("Carlito")`), essai S1 (dernière vague).
- Avec la disponibilité (D12), `pickFont` d'OG99 choisit Carlito même sur un appareil qui ne l'a pas installé (avant :
  Liberation Sans sur la VM) : le message d'OG99 devient « … remplacée par Carlito, de même largeur. ». Tests :
  `pdf-editable.test.ts` d'OG99 (faux `installed`), essai S1.
- Georgia et Courier New choisis dans le panneau : Gelasio et Liberation Mono sur Linux et Android. Tests :
  `text-layout.test.ts:203-204`, `text-editor.test.ts:554` (attendus mis à jour, aucun seuil changé).
- Un import de tableau blanc montre désormais un bandeau quand une police manque. Test : essai S2, `open-export.test.ts`.
- L'onglet d'un import de tableau blanc attend au plus 2 s les faces livrées. Test : `workspace.test.ts` (faux chargeur
  lent), essai S3.
- Une conversion LibreOffice voit Carlito, Caladea et Liberation : sur Linux, le PDF d'un `.docx`/`.pptx` en Calibri
  change de coupures. Tests : `office.rs` (profil avec polices), essai S4 (`--office`).
- La `dist` grossit des 22 fichiers (taille relevée dans `docs/essais/oh1-polices.md`).

### Chantiers en cours

- **OG99** `feat/og99-pdf-modifiable` (worktree `~/.cache/tmp/og99-wt`, branche locale non poussée, T1 à T10 commités,
  sans PR) : `core/fonts.ts`, `font-probe.ts` (repris par le commit T1, D1), `pdf-editable.ts`, `open-export.ts`,
  `workspace.ts`, `main.ts`, `App.tsx`, `rb.css`, `fabriques/pdf.mjs`, `fabrique-pdf.test.ts`, `commun.mjs`, `verifier.sh`.
  Conflits attendus seulement sur `workspace.ts`, `main.ts`, `App.tsx`, `rb.css`, `fabriques/pdf.mjs`, `verifier.sh`
  (ajouts de part et d'autre).
- **PR #99** `oh22-vocabulaire` : `canvas2d.ts`, `App.tsx`, `vocabulaire-dette.json` (conflits de ligne possibles).
- **PR #102** `feat/oh12-outils-classe` : `main.ts`, `App.tsx`, `rb.css`, `tool-options.ts`, `THIRD_PARTY_NOTICES.md`, `verifier.sh`.
- **PR #93** `feat/grille-ecole` : `App.tsx`, `rb.css`, `commun.mjs`, `THIRD_PARTY_NOTICES.md`, `verifier.sh`.
- **PR #90** `feat/gomme-et-barre-objet--T9` : `workspace.ts`, `App.tsx`, `rb.css`, `rb-css.test.ts`, `THIRD_PARTY_NOTICES.md`, `verifier.sh`.
- **PR #92** `og90-imports-lot5` : `formats.ts`, `verifier.sh` (aucun fichier OH1 d'autre).
- **PR #88** `feat/flipchart-grille` et branche `feat/og93-notebook-fidelite` (worktree `~/.cache/tmp/og93-wt`) :
  `board/read.rs`, `flipchart/read.rs` — non touchés par OH1.
- **PR #100** `og40-geometrie-coeur` : aucun fichier commun.
- Autre machine : aucun worktree donné par l'orchestrateur.

### Termes cherchés

- Graphe (`--graph ~/.cache/graphes/roomboard/graphify-out/graph.json`) : `query "where is the font family chosen when
  rendering and measuring text" --budget 1500` ; `affected textFont`, `affected openBoardDocument`,
  `affected write_profile`, `affected showToast`.
- Texte (`git grep`) : `font-face|FontFace|woff|\.ttf|standard_fonts|Atkinson` ; `font-family` ; `measureWith|measureOrFallback|textFont(` ;
  `fontFamily|TEXT_FONT_FAMILY` ; `font` dans `crates/` ; `pptx` ; `aria-live|role="status"|toast|notice` ;
  `UserInstallation|Command::new|write_profile` ; `ROOMBOARD_OFFICE|spawn|execFile` dans `apps/cli/src` ; `Georgia|Courier` dans les tests ;
  `thumbsFor` ; `measureText` dans `record-ctx.ts`, `pdf-overlay-vector.ts` ; `SOURCES.json` ; `fontkit` ; `NON_FETCHED_HOSTS`, `TEXT` dans
  `controle-hors-ligne.mjs` ; `OG58` dans le dépôt ; `Blackadder` dans `~/pilotage`, `~/etudes`, le coffre et OG99 (rien) ;
  `polices.pdf` (`find ~`, rien).
- OG99 : `git log`, `git show --stat fe132635`, `grep installed|fontReplacedMessage|notices` dans `pdf-editable.ts` et `main.ts` de sa branche.
- Branches : `git diff --name-only origin/main...origin/<branche>` pour chaque PR ouverte et `feat/og93-notebook-fidelite` ;
  `git diff --stat origin/main...HEAD` dans `~/.cache/tmp/og99-wt` ; `git worktree list` ; `gh pr list --state open`.
- Machine : `fc-list : family`, `fc-match Calibri` (Noto Sans), `soffice --version` (26.2.6.3).
- Corpus : `font-family` dans les `.iwb` et `.notebook` de `~/telechargements-roomboard` (D5).
- Web et API : `gh api repos/{liberationfonts/liberation-fonts, googlefonts/carlito, googlefonts/caladea,
  huertatipografica/Caladea, SorkinType/Gelasio, loudifier/Comic-Relief, google/fonts (ofl/carlito, ofl/comicrelief)}` ;
  pages GitHub de Liberation, Carlito, Caladea, Gelasio, Selawik, Comic Relief ; recherches « Caladea metric-compatible
  Cambria », « liberation-narrow-fonts license », « Comic Relief metric compatible », « LibreOffice bundled fonts Windows Carlito ».
- Coffre : `chercher.js` « RoomBoard polices substitution import Carlito », « OG58 import PDF modifiable fidèle polices »,
  « vocabulaire écran décision 0340 ». Notes lues : `0340`, `0284`, journal OG89 du 2026-11-28.

### Modules à réutiliser ou à étendre

| besoin du chantier | module existant (chemin:ligne) | interface appelée ou étendue | décision |
|---|---|---|---|
| Table des équivalences, message | `core/fonts.ts:25`, `:81` (OG99 T1) | `FONT_EQUIVALENTS`, `fontReplacedMessage(from, to, same)` | réutiliser |
| Choix de la police d'un PDF | `core/fonts.ts:73` (`pickFont`, OG99 T1) | `pickFont(family, genre, installed)` appelé avec la disponibilité (D12) | réutiliser |
| Faces livrées et pile CSS | `core/fonts.ts` (OG99 T1) | ajout `SHIPPED_FACES: readonly ShippedFace[]` (`{ family: string; bold: boolean; italic: boolean; file: string }`), `isShipped(family: string): boolean`, `shippedFace(face: FaceKey): ShippedFace \| null`, `fontStack(family: string, fallback: string): string` ; `FaceKey = { family: string; bold: boolean; italic: boolean }` | étendre |
| Lignes de l'avis des tableaux | `core/fonts.ts` (OG99 T1) | ajout `fontNotices(families: readonly string[], available: (f: string) => boolean): string[]` (appelle `fontReplacedMessage`) | étendre |
| Police installée | `platform/font-probe.ts:10` (OG99 T1) | `createFontProbe(ctx)` | réutiliser |
| Famille CSS au dessin | `engine/text-layout.ts:28` | `textFont(size, face)` appelle `fontStack(face.font, TEXT_FONT_FAMILY)` | étendre |
| Famille CSS de la zone riche | `app/rich-dom.ts:43` | remplace sa pile par `fontStack(face.font, TEXT_FONT_FAMILY)` | réutiliser |
| Charger une face à la demande | aucun (termes : `FontFace`, `font-face`, `document.fonts`, `woff` : rien dans `apps/web/src`) | — | nouveau `platform/font-loader.ts` : `createFontLoader(env: { set: Pick<FontFaceSet, "add">; face(family: string, url: string, d: { weight: string; style: string }): { load(): Promise<unknown> }; base: string; installed(f: string): boolean }): FontLoader` ; `FontLoader = { want(face: FaceKey): void; load(faces: readonly FaceKey[], ms: number): Promise<void>; epoch(): number; available(family: string): boolean; onReady(cb: () => void): () => void }` |
| Redessiner à l'arrivée | `board-session.ts:228-234`, `:334` (`redraw`) | même patron, appelé par l'espace de travail | réutiliser |
| Porte du moteur | `canvas2d.ts:39` (`Canvas2DOptions`) | ajout `fonts?: { want(face: FaceKey): void; epoch(): number }` | étendre |
| Prévenir l'interface | `app/workspace.ts` (`createWorkspace`) | ajout `onFontsReady(cb: () => void): () => void` ; dépendance facultative `fonts?: FontLoader` | étendre |
| Vignettes à refaire | `ui/page-thumbs.ts:96`, `ui/App.tsx:128` | `invalidate(pages)` depuis un abonnement `ws.onFontsReady` | réutiliser |
| Avis d'ouverture | `app/open-export.ts:19` (`OpenedDocument`) | ajout facultatif `faces?: readonly FaceKey[]`, `fontNotices?: readonly string[]` | étendre |
| Faces d'un tableau blanc | `app/board-convert.ts:28` (`readBoardFile`) | rend aussi `faces` ; `BoardReadDeps.available?: (f: string) => boolean` | étendre |
| Avis non modal | `ui/toast.ts:26` (`showToast`), `ui/Toasts.tsx:39` | `ToastMessage` gagne `tone?: "info"`, `lines?: readonly string[]` ; `showToast(m, ms)` inchangé | étendre |
| Provenance des fichiers | `apps/web/backgrounds/SOURCES.json` + `src/backgrounds/sources.test.ts` (patron) | même forme pour `apps/web/fonts/SOURCES.json` + `core/fonts-sources.test.ts` | réutiliser (patron) |
| Hôtes cités jamais chargés | `scripts/controle-hors-ligne.mjs:13` | entrées de `NON_FETCHED_HOSTS` | étendre |
| Profil LibreOffice | `crates/roomboard-shell/src/office.rs:310` | `write_profile(profile: &Path, fonts: Option<&Path>) -> Result<(), ConvertError>` ; `convert_granted(g, path, c, work_root, fonts: Option<&Path>, timeout)` | étendre |
| Binaire de la CLI | `bin/roomboard-office.rs:56`, `apps/cli/src/office-node.ts:33` | `ROOMBOARD_FONTS` lu par le binaire, posé par `childEnv` | étendre |
| PDF à largeurs de police | `scripts/essais/fabriques/pdf.mjs` (`pdfPolices`, OG99) | n'écrit pas de `Widths` (D25) | étendre : ajout `pdfPolicesLargeurs(lib, faces: Readonly<Record<string, Uint8Array>>): Promise<Uint8Array>` |
| Lire un fichier de police en script | aucun en JS (`fontkit` absent ; `read-fonts` en Rust seulement) | — | nouveau `scripts/essais/fabriques/ttf.mjs` : `ttfFace(bytes: Uint8Array): { family: string; unitsPerEm: number; advance(codePoint: number): number }` |
| `.iwb` d'essai | `scripts/essais/fabriques/tableaux.mjs:8` (`iwbZip`) | ajout `iwbPolices(zip): Buffer` | étendre |
| `.pptx` d'essai | `office.rs:1012` (fabrique Rust, tests seulement, non appelable en JS) | — | nouveau `scripts/essais/fabriques/office.mjs` : `pptxCalibri(zip: (files: Record<string, Uint8Array>) => Uint8Array, paragraphs: readonly (readonly string[])[]): Uint8Array` |
| « Avant » des captures et mesures | `scripts/essais/dist-avant.sh` | `dist-avant.sh <dossier>` | réutiliser |
| Dépôt et choix du mode PDF | `commun.mjs:201` (`dropFile`), `choosePdf` (OG99) | tels quels | réutiliser |

## 4. Hypothèses à revoir

**Niveau 1 — difficiles à défaire ou visibles des utilisateurs**

- H1-1 Deux règles de nom dans le document (D3) : un tableau blanc importé garde `Calibri`, un PDF modifiable porte
  `Carlito` ; un `.iwb` réexporté écrit donc l'un ou l'autre. Le panneau du texte montre « aucune » pour une police
  importée, comme aujourd'hui.
- H1-2 Les lignes de police d'un PDF modifiable restent dans la boîte des avis d'OG99 (`say`, `alert` sur le web) : pas
  l'endroit discret voulu par le brief, pour ne pas réécrire OG99 (décision B). À revoir avec Jérôme après la fusion d'OG99.
- H1-3 Aucun avis pour les PDF « page » ni pour les fichiers Office (D15).
- H1-4 Bandeau : 3 lignes au plus, puis « Et <n> autres polices remplacées. » (texte neuf) ; durée 4 s + 2 s par ligne.
- H1-5 Les tableaux blancs disent aussi les polices sans équivalent (« … remplacée par la police par défaut. »),
  silencieuses aujourd'hui.
- H1-6 Aucun avis à l'ouverture d'un `.roomboard`, au collage, à l'insertion d'un `.rbitem`.
- H1-7 macOS (WKWebView) ne montre à la page que les polices du système : un Mac qui a Calibri par Office verra
  l'avis et Carlito (même largeur). Non vérifié sur Mac.
- H1-8 Comic Relief n'a pas d'italique : le navigateur penche la face droite.
- H1-9 Georgia et Courier New du panneau passent à Gelasio et Liberation Mono là où ils manquent (D20).
- H1-10 LibreOffice 26.2 lit `<profil>/user/fonts/` sous Linux (à prouver d'abord sur la VM, tâche de tête de la vague
  0) ; s'il ne le lit pas, le critère `.pptx` n'est pas atteint et le cadrage revient avec la mesure.
- H1-11 Icône `text` et pastille grise du bandeau : à juger à la porte visuelle.
- H1-12 Source absente : rapport d'OG58 sur les polices conservées (D37).

**Niveau 2**

- H2-1 TTF non modifiés, sans WOFF2 ni `unicode-range`.
- H2-2 Attente bornée à 2 s avant l'onglet d'un import de tableau blanc.
- H2-3 Carlito pris dans `google/fonts` (`ofl/carlito`), publication de Google Fonts, plutôt que dans l'historique de
  `googlefonts/carlito`.
- H2-4 Liberation 2.1.5 (2021) reste la dernière version.
- H2-5 L'essai attend `document.fonts.ready` puis deux images ; aucun attribut `data-fonts` sur `#stage`.
- H2-6 Fenêtre d'annotation non branchée (D34).
- H2-7 Toutes les vignettes sont invalidées à chaque face prête.
- H2-8 Ressources Tauri et dossier des polices de la coque non vérifiés sur la VM (aucun build Tauri) : essai PC et Mac.
- H2-9 Copie des 22 fichiers (≈ 10 Mo) dans chaque profil de conversion : coût jugé faible devant la conversion.
- H2-10 Exports PNG et PDF : faces déjà chargées par la page ; une page jamais montrée peut sortir avec le repli.
- H2-11 LibreOffice coupe ses lignes comme Chromium avec la même face (crénage compris) dans une marge de 5 à 10 % ;
  sinon les paragraphes prévus de `pptxCalibri` sont élargis à 85-92 %.
- H2-12 Le moteur appelle `want` à chaque mise en lignes non servie par le cache : une recherche dans un ensemble, sans
  coût mesurable (relevé dans l'essai S5).
- H2-13 Les `OFL.txt` ne citent que `scripts.sil.org` ou `openfontlicense.org` ; tout autre hôte trouvé au
  téléchargement entre aussi dans `NON_FETCHED_HOSTS`, avec sa raison.

## 5. Décisions d'architecture

**DA1 — Le document garde le nom que lui donne son lecteur ; le dessin trouve la face livrée.**
Contexte : les lecteurs de tableaux gardent le nom de la source ; OG99 pose le nom de la police choisie ; OH1 ne réécrit pas OG99.
Décision : `fontStack(famille, repli)` construit `"<famille>", <équivalents>, <repli>` pour la mesure, le dessin et la zone d'édition ; une face livrée sert aussi bien `Calibri` que `Carlito`.
Conséquences : aucun changement au contrat d'OG99 ; l'information d'origine n'est jamais perdue pour les tableaux ; deux règles de nom coexistent (H1-1).
Écarté : forcer un seul nom (réécrit OG99) ; une `FontFace` nommée `Calibri` servant Carlito (la sonde ne verrait plus l'absence).

**DA2 — Un chargeur de faces dans `platform/`, une porte injectée au moteur, l'espace de travail comme relais.**
Contexte : le dessin est synchrone ; une face pas encore chargée fausse la mesure, et les lignes sont gardées en cache.
Décision : `platform/font-loader.ts` déclare et charge une face `{ family, bold, italic }` à sa première demande ; le moteur reçoit `{ want, epoch }` ; l'époque entre dans la clé des caches ; l'espace de travail relaie `onReady` (redessin des onglets, abonnement des vignettes).
Conséquences : rien au démarrage ; aucun import d'`engine/` vers `core/fonts.ts` ni l'inverse ; `App.tsx` ne gagne qu'un abonnement.
Écarté : `@font-face` dans `rb.css` (rien pour redessiner la toile) ; tout charger au démarrage.

**DA3 — Les avis de police des tableaux blancs vont au bandeau.**
Contexte : les avis d'import passent par `say`, une boîte qui arrête l'utilisateur ; Jérôme veut un endroit discret.
Décision : `OpenedDocument.fontNotices` (facultatif) séparé de `notices`, rempli par `openBoardDocument` ; l'espace de travail le montre dans le bandeau `role="status"`, variante info. Le PDF modifiable garde le canal d'OG99.
Conséquences : les avis graves gardent leur boîte ; la CLI ignore les champs facultatifs ; un seul gabarit de phrase (`fontReplacedMessage`).
Écarté : une ligne de plus dans la boîte des avis (bloquante) ; réécrire le canal d'OG99 (décision B).

**DA4 — LibreOffice reçoit les polices livrées par son profil jetable.**
Contexte : un `.pptx` est mis en page par le convertisseur ; LibreOffice de Linux n'a ni Carlito ni Caladea.
Décision : `write_profile` copie les `.ttf` d'un dossier donné sous `<profil>/user/fonts/` ; la coque le prend dans ses ressources, `roomboard-office` dans `ROOMBOARD_FONTS`.
Conséquences : rien n'est installé sur l'appareil ; le dossier disparaît avec le profil ; PowerPoint (COM) n'est pas touché.
Écarté : installer des polices dans le système (interdit) ; passer le `.pptx` en mode modifiable (lot 8).

**DA5 — Base `origin/main` + OG99 T1, PDF en dernière vague.**
Contexte : OG99 avance (T10 commité, branche locale non poussée) ; ses deux fichiers de police sont finis et isolés dans `fe132635`.
Décision : base = `origin/main` + fusion de `fe132635`, rien d'autre d'OG99 ; vagues : (1) polices, `SOURCES.json`, licences, contrôle hors ligne, `ttf.mjs`, pré-essai LibreOffice ; (2) table, pile, chargeur, porte du moteur, relais ; (3) tableaux blancs et bandeau, profil LibreOffice, `.pptx` ; (4, quand OG99 est dans `origin/main`) disponibilité passée à `pickFont`, `pdfPolicesLargeurs`, S1.
Conséquences : même commit des deux côtés, aucun conflit sur `core/fonts.ts` à la fusion d'OG99 ; « avant » de S1 = `main` avec OG99.
Écarté : attendre toute la fusion d'OG99 (rien n'avance) ; partir de sa branche locale (rebase à chaque tâche) ; recopier la table.

## 6. Scénarios d'acceptation

- **S1** (dernière vague) — Démarrer RoomBoard : aucune requête `fonts/`. Glisser `polices.pdf` fabriqué par
  `pdfPolicesLargeurs`, garder « Pouvoir modifier le texte et les images », Importer. Le message d'OG99 dit « Police
  Calibri absente : remplacée par Carlito, de même largeur. ». La ligne Calibri est dessinée **entière** (avant : en au
  moins deux morceaux, sinon l'essai échoue) ; Calibri, Cambria et Comic Sans MS ont la largeur du PDF à 2 % près.
  Enregistrer, rouvrir : le texte se dessine en Carlito sans avis.
- **S2** — Glisser `polices.iwb` (fabriqué : Comic Sans MS, Calibri, Times New Roman, Arial) : le bandeau dit, sans rien
  arrêter, « Police Comic Sans MS absente : remplacée par Comic Relief, de même largeur. » et la ligne Calibri ; les faces
  Comic Relief et Carlito sont chargées avant l'onglet ; `state` garde `Comic Sans MS` et `Calibri` ; captures avant et après.
- **S3** — Mesure : premier import d'un tableau en Calibri, temps du dépôt à l'onglet dessiné et durée de chargement de
  chaque face ; second fichier en Calibri : aucune requête neuve, temps relevé. Un `.roomboard` en Calibri ouvert dans un
  onglet neuf : redessiné juste dès que la face est là ; sa vignette aussi.
- **S4** — `--office` : `pptxCalibri` converti par `roomboard-office` sans `ROOMBOARD_FONTS` (au moins un paragraphe aux
  lignes différentes des lignes prévues, sinon échec), puis avec (lignes égales, police `Carlito` dans le PDF). Le profil
  jetable a disparu après chaque conversion.
- **S5** — Toucher un texte en Calibri importé avec l'outil Texte et écrire au doigt : la zone d'édition est en Carlito,
  les lignes ne sautent pas à la sortie ; changer de page et revenir : aucune requête neuve.

## 7. Hors périmètre

- Réécrire les messages ou le canal d'avis d'OG99 ; tout fichier d'OG99 autre que le commit T1.
- Mode modifiable des fichiers Office (lot 8) et lecture directe des `.pptx` (lot 7).
- Police du texte dans le PDF exporté (Liberation Sans de `pdfjs-dist`, décision 0284 : « Garde »).
- Atkinson Hyperlegible (police par défaut) et Inter (interface) ne sont pas embarquées (`rb.css:26`, design-cadrage
  Q6) : remarque pour un lot de l'interface, pas pour celui-ci.
- Interligne, justifié, espacement de paragraphe (OG91, lot 3).
- Polices incluses dans un PDF (faces du fichier) ; polices sans équivalent libre (Verdana, Tahoma, Segoe UI, Arial
  Narrow, Blackadder ITC, SassoonPrimaryInfant…).
- Liste des polices du panneau du texte.
- Rien dans un autre dépôt.

## 8. Portes immédiates

Aucune.
