# Cadrage — oh67-tableaux-pdf (tableaux d'un PDF importé en éléments modifiables)

Cadré en mode autonome le 2026-11-29 (étage 1, cadreur, brief OH67), sans question posée à Jérôme : porte humaine levée
par le brief (go du 29/11 08:35 « Go pour les gros chantier »). Base : `origin/main` `466e7baf` (OG99, OH29 fusionnés).
Lu sur le Mac, rien exécuté (aucun build, aucun test). Graphe : `~/.cache/graphes/roomboard/graphify-out/graph.json`
interrogé (requêtes en § 3) ; il ne voit ni les chaînes ni plusieurs symboles (`pdfPageToBoard` : « No unique node
match ») : la recherche texte le complète. Coffre (`~/SecondBrain`, recherche non dégradée) : aucune décision ni piège
sur les tableaux de RoomBoard ou l'import PDF. Étude OG58 § 8 lue (`~/pilotage/etudes/og58-imports/index.html`) : « la
grille ne se déduit que des traits » est une limite constatée, pas une décision. Sources de rang 2 :
`og99-pdf-modifiable-cadrage.md` (D14 : tableaux hors vague), `usage-c10a-tableau-cadrage.md`, `usage-c10b-tableau-cadrage.md`,
`personnalisation-3-tableau-cadrage.md`, description de la PR 109.
Corrigé après la contre-relecture, tour 1 (aucun bloquant ; sept points et les mineurs), sans question nouvelle.

## 1. Demande et gabarit

**Demande.** Un tableau à grille nette d'un PDF ouvert en « Pouvoir modifier le texte et les images » devient un élément
tableau de RoomBoard (C10, cases et texte), un tableau douteux reste en traits et boîtes sans perte, et la fidélité SSIM
de l'import modifiable ne baisse pas (mesurée avant et après sur un corpus d'au moins quatre PDF à tableaux).

**Gabarit.** `chantier` (40 questions au plus) : 34 consommées (D1 à D34). Repli du brief : si tout ne tient pas, la
grille pleine sans fusion part d'abord (lot A, § 5 DA7), jouée par S1, S4 et S5.

## 2. Décisions

| # | point | décision | source | réversible ? |
|---|---|---|---|---|
| D1 | Où vit la reconnaissance | Côté TS, dans le Worker d'extraction et en processus pour la CLI, comme tout OG99. **Aucun Rust changé** : le module Wasm principal reste identique à l'octet (marge actuelle ≈ 100 507 o : 1 472 357 o relevés par la PR 116 sur la base d'OH29, plafond 1 572 864 o ; arrêt sous 40 Ko, non concerné). Taille lue par `scripts/verifier.sh:81` (« module Wasm : N octets »). | brief (« ce qui peut vivre côté TS y vit ») ; PR 109 (« Aucun Rust changé : tout vit côté TS ») ; `verifier.sh:81-83` ; PR 116 (tailles) | oui |
| D2 | Module de reconnaissance | Nouveau module pur `apps/web/src/platform/pdf-tables.ts` : `findPdfTables(p: PdfPageObjects): PdfTables`, lit la page extraite telle quelle (`pdf-objects.ts` n'est pas touché, OH68 y travaillera). Interface en § 5 DA1. | `pdf-objects.ts:32` (`PdfPageObjects`) ; recherche « table », « grid », « cell » dans `platform/pdf-*` : rien | oui |
| D3 | Granularité : le sous-chemin | L'unité lue et consommée est le **sous-chemin** (`PdfPath.subpaths[k]`), pas le chemin entier : un chemin dont une partie seulement sert à la grille garde ses autres sous-chemins, posés comme aujourd'hui. Bords candidats : sous-chemin `line` tracé (`stroke` non nul) d'axe (|dx| ou |dy| ≤ 0,5 pt) ; `rect` plein sans contour dont un côté fait ≤ 3 pt (filet dessiné en rectangle) ; les quatre côtés d'un `rect` tracé. Jamais un bord : `curve`, `ellipse`, ligne oblique, et `poly` — une polyligne d'axe (cadre tracé d'un seul trait de plus de 4 sommets, classée `poly` par `pdf-objects.ts:230-232`) n'est pas lue : un tableau ainsi tracé est douteux (D6), choix accepté. | `pdf-objects.ts:28-30`, `:222-235` (`classify`) ; pdf-lib (`fabriques/pdf.mjs:121-122`, `drawLine`) ; LibreOffice : forme non vérifiée (H7) | oui |
| D4 | Tolérances | Positions à moins de 2 pt (≈ 6,5 unités de page à l'échelle d'un A4) fondues en une même frontière ; un bord élémentaire est **couvert** si les segments le couvrent à 95 % ou plus avec des trous de 2 pt au plus, **absent** sous 5 %, **ambigu** entre les deux ; case élémentaire d'au moins 4 pt de côté. Tolérances en points PDF, avant l'échelle. | défaut raisonnable (moitié d'un filet doublé, épaisseur courante 0,5 à 1 pt) | oui (H8) |
| D5 | Grille nette | Une composante connexe de segments est un tableau si : au moins 2 lignes et 2 colonnes, au plus 64 et 64 ; cadre extérieur entièrement couvert ; aucun bord ambigu ; chaque zone sans bord intérieur est un rectangle ; une seule apparence de trait (couleur, épaisseur à 0,5 pt près) ; garde de fidélité tenue (D28). | C10a T4 (64 × 64, `api.ts:627` `TABLE_MAX_LINES`) ; brief (« grille nette ») | oui (H8, H14) |
| D6 | Douteux | Tout tableau qui manque une condition de D5, D7 ou D13 est **douteux** : aucun de ses sous-chemins ni de ses tronçons n'est consommé, la page sort exactement comme aujourd'hui. Aussi douteux : un tronçon de texte visible à cheval sur deux cases (au-delà de la tolérance) ou tourné ; une image, une courbe, un polygone, une polyligne ou une forme non alignée sur les cases dans la boîte du tableau ; plus de 5 000 segments candidats sur la page (borne de temps du Worker). Tout ou rien par tableau. | brief (« un tableau douteux reste en traits et boîtes, sans perte ») | oui (H12) |
| D7 | Cases fusionnées (lot B) | Deux cases voisines sans bord commun (bord absent) appartiennent à la même zone ; zones réunies par union-find ; zone rectangulaire → fusion `[ligne, colonne, lignes, colonnes]` d'`ImportTable` ; zone non rectangulaire → douteux. Au lot A, toute zone de plus d'une case rend le tableau douteux. | C10b F1, F18 (`api.ts:239-250`, `merges`) ; `html-table.ts:17` (`GridMerge`) ; brief (repli « grille pleine sans fusion ») | oui |
| D8 | Lignes seules | Un tableau à filets horizontaux sans traits verticaux n'a pas de colonnes déductibles des traits : il n'atteint pas 2 colonnes (D5) et **reste en traits et boîtes**. Pas de colonnes déduites du texte dans ce chantier ; une bordure par bord manque au cœur (`border` d'une case vaut pour ses quatre côtés, D16 de personnalisation-3). | OG58 § 8 ; `personnalisation-3-tableau-cadrage.md:69` (D16) | oui (H1) |
| D9 | Tableau sur deux pages | Deux tableaux, un par page : la reconnaissance est par page et un élément appartient à une seule page (`ImportTable.page`). L'en-tête répété par le traitement de texte reste dans les deux. | `api.ts:240-242` (`page`) ; `pdf-objects-reader.ts:133` (une page à la fois) | oui (H2) |
| D10 | Rangement du texte | **Réutilise `p.lines`** (`pdf-objects.ts:668-686` : même ligne si l'écart de ligne de base est sous max(1, 0,3 × taille), tronçons voisins à 1,2 × taille au plus). Une ligne de `p.lines` peut traverser plusieurs cases voisines (deux cases proches sur la même ligne de base) : elle est **coupée par case** — chaque tronçon visible non blanc (`invisible` faux, `angle` 0) va à la case élémentaire qui contient son centre, puis à l'ancre de sa zone ; la ligne de case garde l'ordre des tronçons de `p.lines`. Lignes d'une case dans l'ordre de `p.lines` (tri y puis x, `:688`), jointes par `\n` comme `textOf`. Aucune règle de regroupement neuve. | `pdf-objects.ts:668-688` ; `pdf-board.ts:190-206` (`textOf`, `\n`) ; contre-relecture tour 1 (point 6) | oui |
| D11 | Segments et polices du texte de case | Par `spansOf` existant (`pdf-board.ts:172`), exporté : même couleur, police, gras, italique, taille, mêmes polices vues (`PdfFontSeen`) que les boîtes de texte d'aujourd'hui. `withFonts` (`pdf-editable.ts:49`) réécrit aussi les polices des cases (sinon une police absente resterait dans le tableau). | `pdf-board.ts:172-188` ; `pdf-editable.ts:49-71` | oui |
| D12 | Alignement dans la case (lot A) | `ha` : centré si les marges gauche et droite du texte diffèrent de moins de 2 pt et de moins de 10 % de la largeur ; à droite si la marge droite est sous la gauche et sous 1,5 × la marge gauche médiane du tableau ; sinon gauche (absent). `va` : même règle verticale (milieu, bas, haut absent). Posé par `SetTableLook` (`ha`, `va`). | `api.ts:369-371`, `:383-388` (`CellLook`) ; défaut raisonnable | oui (H9) |
| D13 | Fond de case (lot A) | Un rectangle plein aligné (± 2 pt) sur une case, une zone ou un **rectangle de cases** (tout le tableau compris) devient le `fill` de ces cases (`SetTableFill`, `to` pour une plage). Rectangle **plein et tracé** (un seul chemin à `fill` et `stroke`, `drawRectangle` à `color` et `borderColor`, `fabriques/pdf.mjs:90` ; ou la paire fond puis contour de LibreOffice, `pdf-board.ts:258-262`) : ses côtés servent de bords **et** son fond devient le `fill` de la plage qu'il couvre ; il n'est consommé que si les deux rôles sont repris. Un fond dans la boîte qui n'est aligné sur aucune plage : douteux (rien consommé, le fond reste posé comme aujourd'hui). | `api.ts:217` (`SetTableFill`, `to`) ; `pdf-board.ts:258-262` ; DA4 (sans perte) ; contre-relecture tour 1 (point 5) | oui |
| D14 | Trait du tableau (lot A) | `color` du tableau = couleur des traits (C10a T1 : « traits et texte » ; le texte garde ses couleurs par segment). Épaisseur : si l'épaisseur mise à l'échelle diffère de `TABLE_LINE_WIDTH` (2) de plus de 0,25, une bordure `[couleur, épaisseur, "solid"]` est posée sur toutes les cases (`SetTableLook` `border`, épaisseur ]0, 32]). | C10a T1 ; `table-geom.ts:21` ; DS4 de personnalisation-3 (`:363`) | oui (H10) |
| D15 | Taille du texte du tableau | `size` = taille la plus fréquente des segments du tableau (`mostFrequent`, `pdf-board.ts:141`, exporté), mise à l'échelle ; les segments gardent la leur. | `pdf-board.ts:141-147` ; C10a T1 | oui |
| D16 | Géométrie | Colonnes et lignes aux mesures du PDF mises à l'échelle (`PAGE_WIDTH / p.w`, comme le reste de la page) ; coin haut gauche par la matrice d'`ImportTable` `[1, 0, 0, 1, x, y]`. **Aucune hauteur agrandie à l'import** : le Worker et la CLI n'ont pas de mesure de texte ; la ligne grandit à la première saisie (C10a T5). | `pdf-board.ts:248` ; `api.ts:240-250` ; C10a T5 | oui (H6) |
| D17 | Transport Worker → page | Le flux BoardList gagne l'objet `table`, code **15**, page seulement (OG91 prend le 14 pour l'espacement, PR 120). `BoardObject` gagne `BoardTableObject` (§ 5 DA2). Contrôlé par `decodeBoardList` comme le reste, une feuille par tableau dans le budget de 100 000. `board.rs` n'est pas touché : aucun lecteur Rust n'écrit ce code et aucun flux qui le contient ne part vers Rust (l'export ne produit jamais de tableau, `board-io.ts:446-447`). | `board-list.ts:17`, `:36-43`, `:249`, `:268`, `:340` ; PR 120 (code 14) ; table des codes `usage-c13-lot1-svg-iwb-ubz-PLAN.md:69-89` | oui (H11) |
| D18 | Pose dans le document | `placeTable(ctx, o)` dans `board-io.ts`, appelé par un `case "table"` en tête du `switch` de `place` (`:333`) : `ImportTable` (textes bruts, hauteurs, fusions) ; puis **relecture par `ctx.draft.element(id)`** des ids de colonnes et de lignes (les `SetTable*` prennent des ids, `api.ts:209-235`) ; puis `SetTableLineSizes` (largeurs par id de colonne, si elles diffèrent), `SetTableCell` (`row`, `col` en ids, `spans`) pour chaque case à segments, `SetTableLook` (`ha`, `va`, `border`), `SetTableFill`. Commandes existantes, document jetable, copie sans historique (D7 d'OG99). | `board-io.ts:333`, `:404-440` ; `api.ts:209-250` ; `table.rs:775` ; `table_links.rs:322` | oui |
| D19 | Repli à la pose | Commande refusée par le cœur (cas d'un défaut, pas d'un PDF) : le tableau posé est retiré (`dropQuietly`, `board-io.ts:111`), puis reposés depuis l'objet `table` lui-même, par les chemins existants de `place` : **les fonds de case** (un rectangle plein par case ou plage à `fill`), un trait par bord, un texte par case (à sa boîte intérieure, avec ses segments). Compté dans l'avis des objets illisibles seulement si ce repli échoue aussi. | brief (« sans perte ») ; `board-io.ts:111`, `:120` ; D8b d'OG89 | oui (H13) |
| D20 | Ordre d'empilement | Le tableau prend l'`order` du premier sous-chemin qu'il consomme ; formes et images non consommées gardent le leur ; les textes restants passent au-dessus, comme aujourd'hui. | `pdf-board.ts:279-286` | oui |
| D21 | Textes consommés | `textObjects` (`pdf-board.ts:220`) reçoit l'ensemble des tronçons consommés et les retire des lignes avant de grouper ; un bloc vidé disparaît. `visibleChars` (détection du scan) compte toujours tous les tronçons visibles. | `pdf-board.ts:220-245` ; `pdf-editable.ts:93` (D18 d'OG99) | oui |
| D22 | Aucun nouvel avis | Ni « tableau reconnu », ni « tableau gardé en traits ». Le détail de la boîte (« Le texte, les images et les formes deviennent modifiables… ») ne change pas : libellés fixés par le canal pour OG99. Aucun libellé neuf à l'écran, rien à soumettre à la décision 0340. | PR 109 (« Libellés : tous mot pour mot comme fixés par le canal ») ; `PdfImportDialog.tsx:15-27` | oui (H4) |
| D23 | Tactile et clavier | Aucun contrôle neuf : le tableau importé s'édite avec l'outil Tableau existant (toucher une case ouvre la saisie, « + Ligne » dans la rangée du tableau ; Tab, Maj+Tab, Échap, Entrée, C10a T7, T8, T10). L'essai joue la case au doigt (`hasTouch`, `touchscreen.tap`). | C10a T7, T8, T10 ; PR 109 (« Tactile et clavier ») | oui |
| D24 | CLI (D15 du profil) | Aucune commande ni option neuve : `--pdf editable` (`state`, `import`, `convert`) sort les tableaux, faits par le même code. Mis à jour : note `.pdf` de `FORMAT_LOTS` (`formats.ts:65`, « tableaux à grille nette en tableaux »), test `apps/cli/src/pdf.test.ts` et `scripts/essais/cli-essai.mjs` (bloc OG99 `:333-358`) : page 1 de `pdfTableaux` = un `table` de 4 colonnes et 5 lignes qui contient « Gaz » ; page 4 de `pdfDiapos` (texte à 12 pt du bord) **garde ses traits et ses boîtes** (garde de fidélité, D28), mêmes sortes qu'avant. | profil, § CLI (D15) ; `formats.ts:65` ; `pdf.test.ts:330-360` ; `cli-essai.mjs:333-358` | oui |
| D25 | Corpus LibreOffice | Nouveau `scripts/essais/fabriques/oh67-corpus.py` (modèle `oh29-corpus.py` : écrit les `.fodt`/`.fodp` et les convertit par `soffice --headless --convert-to pdf`, profil LibreOffice dans le dossier de sortie, `nice -n 19`) : `grille-pleine.pdf` (Writer, 4 × 5, marges de case par défaut, en-tête gras sur fond, une colonne de nombres à droite, une case à deux lignes), `lignes-seules.pdf` (Writer, filets horizontaux seuls), `fusions.pdf` (Writer, une fusion de 2 colonnes et une de 2 lignes), `deux-pages.pdf` (Writer, 3 × 60, en-tête répété), `diapo-tableau.pdf` (Impress, tableau à fonds de case, marges de 0,25 cm), `douteux.pdf` (Writer, une image dans une case). Joué par la mesure et par l'option `--corpus` de l'essai, **jamais** par `verifier.sh` ; rien écrit dans le dépôt. `og58-corpus.py` n'est pas touché (OH69 le change). | brief (« fabriqués par LibreOffice en ligne de commande sur la VM… aucun fichier téléchargé ») ; `oh29-corpus.py:1-5` ; PR 109 | oui |
| D26 | Corpus déterministe | `scripts/essais/fabriques/pdf.mjs` gagne `pdfTableaux(lib)` (pdf-lib, en fin de fichier, avec `pdf.d.mts`) et ses repères `TABLEAUX` (comme `DIAPOS`) : p. 1 grille pleine **4 colonnes × 5 lignes**, texte à 3 pt du bord (marge de Writer), en-tête « Gaz », « Entrée », « Sortie », « Débit » gras sur fond `#d9e2f3`, colonne « Débit » en nombres alignés à droite ; p. 2 lignes seules 3 × 5 ; p. 3 fusions 4 × 4 (une de 2 colonnes, une de 2 lignes) ; p. 4 texte à cheval sur deux cases 3 × 3 (douteux) ; p. 5 et 6 un tableau de 3 colonnes coupé (en-tête + 12 lignes, puis en-tête + 8). Lu par les tests unitaires (pdf.js réel), la CLI et l'essai de `verifier.sh --e2e`. | `fabriques/pdf.mjs:53-127` (patron `pdfDiapos`, `DIAPOS`) ; D27 d'OG99 | oui |
| D27 | Mesure de fidélité | Aucun script SSIM de l'import PDF n'existe (OG99 et OH29 mesurent des temps). Nouveau `scripts/essais/oh67-pdf-ssim.mjs` (patron `og93-notebook-ssim.mjs`). **Comparaison retenue** : référence = la page du PDF rendue par pdf.js ; « avant » = import modifiable d'aujourd'hui (application de la base) ; « après » = import modifiable avec tableaux ; on compare SSIM(référence, après) à SSIM(référence, avant), page par page. Le mode « Garder la page telle quelle » n'est **pas** la référence : sa page fait 1920 × 1080 avec un fond calé sur la largeur (`document.rs:1885-1895`), alors qu'un A4 modifiable fait 1920 × 3413 (`pdf-board.ts:286`, portrait) ; zooms et cadres différeraient. **Caméra fixée** : fenêtre 1400 × 1500, échelle d'écran 2 ; en mode modifiable, « Ajuster la page » (`camera.ts:37-46`) puis caméra lue sur `#stage[data-camera]` ; elle doit être la même avant et après (même format de page), sinon ÉCHEC ; îlots masqués. **Découpe** : rectangle de page `(0, 0)–(1920, 1920 × h / w)` (le contenu du PDF, hors bande vide du bas d'un portrait), converti en pixels par la caméra, arrondi. **Référence** : rendue par pdf.js (paquet `pdfjs-dist` d'`apps/web`, même version que l'application) dans un onglet à part, hors application, aux mêmes dimensions en pixels, fond blanc ; fichiers de pdf.js servis par route Playwright depuis `node_modules`. SSIM par `scripts/essais/ssim.mjs` (écrit par ce chantier : `ssimOf` déplacé tel quel d'`og93-notebook-ssim.mjs:35-85`, qui l'importe) ; temps par `pdfMeasures(page)` ajouté à `commun.mjs` (mesures `pdf-extraction p<n>` et `pdf-pose p<n>`, D26 d'OG99). Rien n'est attendu d'OH69 (aucune branche distante ne porte ces fichiers). Sortie : `| fichier | page | SSIM avant | SSIM après | éléments | tableaux | extraction ms | pose ms |`. | brief (« Fidélité SSIM au moins égale à l'import d'aujourd'hui », « SSIM par page, éléments par tableau, temps d'import ») ; `og93-notebook-ssim.mjs:1-11`, `:35-140` ; `dist-avant.sh:1-14` ; contre-relecture tour 1 (point 1) | oui |
| D28 | Garde de fidélité et critère SSIM | **Garde exécutable, à la reconnaissance** : pour chaque case non vide, on calcule où RoomBoard poserait son texte — x attendu = bord gauche + `TABLE_PADDING` (8, `table-geom.ts:20`), ou bord droit − 8 − largeur du texte (`ha` droite), ou centré ; première ligne de base attendue = haut de case + 8 + 0,76 × taille (`TEXT_TOP`, `pdf-board.ts:40`), ou l'équivalent milieu / bas — et l'écart à la position lue dans le PDF (unités de page). Si un écart dépasse `TABLE_FIDELITY` × taille de la case (défaut **0,35**, au moins 6 unités), le tableau est douteux (D6). Cas chiffrés : Writer (0,1 cm ≈ 2,8 pt ≈ 9 unités sur A4) : écart ≈ 1 → tableau ; Impress (0,25 cm ≈ 7,1 pt ≈ 17 unités à 1920 / 793 ; texte de 18 pt ≈ 44 unités, seuil ≈ 15) : écart ≈ 9 → tableau ; `pdfDiapos` p. 4 (12 pt ≈ 29 unités à 1920 / 792 ; texte de 20 pt ≈ 48 unités, seuil ≈ 17) : écart ≈ 21 → **douteux, traits gardés**. **Critère** : par fichier du corpus LibreOffice, SSIM moyen après ≥ avant ; une page sans tableau reconnu identique à 0,001 près. **Repli exécutable** : un fichier sous l'avant → `TABLE_FIDELITY` baisse par pas (0,35 → 0,25 → 0,15 → 0) et la mesure est rejouée jusqu'à ce que tous les fichiers passent ; à 0, aucun tableau à marge différente n'est converti (sortie identique à l'avant). La valeur retenue est écrite dans le code et le rapport. | brief ; `table-geom.ts:20` ; `pdf-board.ts:40` ; `fabriques/pdf.mjs:124` ; contre-relecture tour 1 (point 3) | oui (H3) |
| D29 | Essai navigateur | Nouveau `scripts/essais/oh67-tableaux-pdf-navigateur.mjs`, sur le modèle d'`og99-pdf-modifiable-navigateur.mjs` (dépôt, `choosePdf`, `hasTouch`, CSP de la coque, repli `?fichiers=repli`) et de `c10a-tableau-navigateur.mjs` (oracles `#stage[data-table]`, `data-table-merges`, `#texte-edition`, bouton `table-row-insert`). Joue S1 et S4 (lot A), S2 et S3 (lot B) sur `pdfTableaux` ; `--corpus` ajoute le corpus LibreOffice ; `--captures` seulement à la main (`docs/design/captures/imports-pdf/tableau-*.png`, 2x). Ajouté au bloc `--e2e` de `verifier.sh` (après `og99`, `:148`) et à la garde `scripts/tests/verifier-e2e.test.sh`. | brief ; `og99-pdf-modifiable-navigateur.mjs:1-32` ; `c10a-tableau-navigateur.mjs:6`, `:45`, `:127-130` ; `commun.mjs:141`, `:224` ; `verifier.sh:148` ; `verifier-e2e.test.sh:13`, `:21` | oui |
| D30 | Rapport des mesures | `docs/essais/oh67-tableaux-pdf.md` : tableau avant / après par fichier et page, éléments par tableau (lus par `roomboard state … --pdf editable`), temps d'extraction et de pose, `TABLE_FIDELITY` retenu, commande et sha. | patron `docs/essais/og99-pdf-modifiable.md` | oui |
| D31 | Table des codes | La table des codes du flux (`usage-c13-lot1-svg-iwb-ubz-PLAN.md:69-89`) gagne deux lignes : `13 | fond image de la page courante` (code déjà lu et écrit, `board.rs:42` `OP_BACKDROP`, absent de la table) et `15 | tableau (OH67), page seulement`. `board-list.ts:1-5` le dit. Le flux témoin W1 ne change pas. | `usage-c13-lot1-svg-iwb-ubz-PLAN.md:76-91` ; `board.rs:42` ; `board-list.ts:17` | oui |
| D32 | `board-list.ts` : ajout pur | Rien n'est extrait des lignes que la PR 120 (OG91) change (`:14-20`, `:38-44`, `:196-217`, `:408-423`). Ajouts seulement, hors de ces zones : constante `BOARD_TABLE_OP = 15` après `MAX_INDEX` (`:34`) ; `| BoardTableObject` comme **premier** membre de l'union, juste après `export type BoardObject =` (`:36`) ; borne du code `c.int(13)` → `c.int(15)` (`:268`) ; fonction `readTable(c, …)` après la classe `Cursor` (`:242`) et `case BOARD_TABLE_OP` avant le `default` du lecteur (`:331`) ; `writeTable` et `case "table"` en tête du `switch` de l'écrivain (`:368-369`). Le codage des segments (≈ 20 lignes du code 5, `:179-205`, `:400-410`) est **recopié** dans `readTable` / `writeTable`, choix assumé pour ne pas croiser OG91 ; consigné à la clôture dans `docs/architecture-constats.md` (duplication à réunir une fois OG91 fusionné). | PR 120 (blocs `@@ -14`, `@@ -38`, `@@ -196`, `@@ -408` de `board-list.ts`) ; `anti-refactorisation.md` (critère 3 de « duplication nette ») ; contre-relecture tour 1 (point 4) | oui |
| D33 | Autres fichiers partagés | Ajouts seulement, hors des blocs de la PR 120 : `pdf-board.ts` (`export` devant `spansOf` `:172` et `mostFrequent` `:141` ; `textObjects` `:220` et `pdfPageToBoard` `:247-288` ; OG91 change `:179-200`) ; `board-io.ts` (`case "table"` en tête de `place` `:333`, `placeTable` à part ; OG91 change `:390-398`) ; `pdf-editable.ts` (branche `table` de `obj` `:69` ; OG91 ajoute après `:72`). Non touchés : `pdf-objects.ts`, `pdf-objects-reader.ts` (OH68, OH29), `text-layout.ts`, `table-geom.ts`, `canvas2d.ts` (OG91, OH1), `og58-corpus.py`, `open-export.ts` (OH69). | brief (« fichiers partagés, à ne pas réécrire ») ; PR 120, PR 112 ; branche OH69 (`oh69-imports-word-cadrage.md` D21) | oui |
| D34 | Page douteuse identique | Joué par comparaison des objets : `pdfPageToBoard(p, index, find = findPdfTables)` prend la reconnaissance en paramètre (défaut : la vraie) ; le test compare (`toEqual`) la sortie à celle de `find = () => AUCUN_TABLEAU` sur les pages douteuses de `pdfTableaux` (p. 2, p. 4), sur `pdfDiapos` p. 2 et p. 4 (pdf.js réel), et le flux encodé des deux. Au navigateur et à la CLI : même nombre d'éléments par page qu'avant (S4). | DA4 ; contre-relecture tour 1 (mineur) | oui |

## 3. Carte d'impact

Rubriques déduites (le profil n'a pas de ligne « Surfaces d'impact ») : reconnaissance et extraction, flux BoardList, pose
et lecture modifiable, cœur et Wasm, interface, CLI, essais et fabriques, tests, autres dépôts. Chemins de `466e7baf`.

### Reconnaissance et extraction (`apps/web/src/platform`)

| endroit (chemin:ligne) | touché ? | pourquoi | V/S |
|---|---|---|---|
| `pdf-tables.ts` (nouveau) | oui | `findPdfTables` (D2 à D13, D28) | S |
| `pdf-board.ts:172` (`spansOf`), `:141` (`mostFrequent`) | oui | exportés (D11, D15), ligne de déclaration seule | V |
| `pdf-board.ts:220-245` (`textObjects`) | oui | tronçons consommés retirés (D21) | V |
| `pdf-board.ts:247-288` (`pdfPageToBoard`) | oui | paramètre `find`, sous-chemins consommés filtrés, objet `table` à son ordre (D3, D20, D34) | V |
| `pdf-board.ts:179-218` (`spansOf` corps, `textOf`, `turnedOf`), `:58-112` | non | inchangés (OG91 change `textOf`) | V |
| `pdf-objects.ts` (`classify` `:222`, `p.lines` `:668-688`) | non | lus tels quels ; zone d'OH68 | V |
| `pdf-objects-reader.ts:133-150` (Worker, `PdfPagePart`) | non | le tableau voyage dans `ops` | V |
| `html-table.ts:17` (`GridMerge`) | non | type réutilisé | V |

### Flux BoardList

| endroit (chemin:ligne) | touché ? | pourquoi | V/S |
|---|---|---|---|
| `platform/board-list.ts:34-36` (constante, union), `:242` (`readTable`), `:268`, `:331`, `:368-369` | oui | code 15 par ajout pur (D32) | V |
| `platform/board-list.ts:14-20`, `:38-44`, `:179-217`, `:400-423` | non | blocs d'OG91, laissés | V |
| `crates/roomboard-formats/src/board.rs:42` | non | ne reçoit ni n'écrit le 15 (D17) | V |
| `docs/plans/usage-c13-lot1-svg-iwb-ubz-PLAN.md:76-89` | oui | lignes 13 et 15 (D31) | V |

### Pose et lecture modifiable (`apps/web/src/app`)

| endroit (chemin:ligne) | touché ? | pourquoi | V/S |
|---|---|---|---|
| `board-io.ts:333` (`place`), nouveau `placeTable` | oui | D18, D19 | V |
| `board-io.ts:404-440` (`buildBoardDocument`) | non | appelle `place`, inchangé | V |
| `board-io.ts:446-459` (`EXPORT_LABELS`, `table`) | non | « tableau non exporté » à l'export `.iwb`/`.ubz` (effet de bord) | V |
| `board-files.ts:125` (`countObjects`) | non | un tableau compte 1 | V |
| `pdf-editable.ts:69` (`withFonts`, `obj`) | oui | polices des cases (D11) | V |
| `pdf-editable.ts:79-130` (`readEditablePdf`) | non | inchangé | V |
| `platform/table-insert.ts:56` (`insertTableGrid`) | non | collage et classeur ; non réutilisé (onglet actif, colonnes à 240, `ImageTarget`) | V |

### Cœur et Wasm

| endroit (chemin:ligne) | touché ? | pourquoi | V/S |
|---|---|---|---|
| `crates/roomboard-core/src/table.rs:775` (`cmd_import_table`), `table_links.rs:322` | non | commandes appelées telles quelles | V |
| `crates/roomboard-core/src/document.rs:1885-1895` (pages du mode page) | non | raison de ne pas prendre le mode page pour référence (D27) | V |
| `apps/web/src/core/api.ts:209-250` (commandes de tableau, ids) | non | réutilisées | V |
| `apps/web/src/core/fake-core.ts:2516` (`ImportTable`) | non | parité déjà là ; tests sur fausse liaison et vrai Wasm | V |
| `apps/web/src/engine/table-geom.ts:20-21`, `render/table-paint.ts` | non | marge et trait lus par la garde (D28), dessin inchangé (constat ouvert `table-paint.ts:11` non aggravé) | V |
| `apps/web/src/engine/camera.ts:37-46` (`fitPage`) | non | cadre de la mesure (D27) | V |

### Interface

| endroit (chemin:ligne) | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/ui/PdfImportDialog.tsx:15-27` | non | libellés inchangés (D22) | V |
| `engine/tools/table.ts`, rangée du tableau (`toolbar.ts`) | non | édition existante (D23) | V |

### CLI

| endroit (chemin:ligne) | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/cli/src/formats.ts:65` (ligne `.pdf`) | oui | note OG99 complétée (D24) | V |
| `apps/cli/src/pdf.test.ts:330-360` | oui | `pdfTableaux` p. 1 en `table` ; `pdfDiapos` p. 4 inchangée (D24) | V |
| `scripts/essais/cli-essai.mjs:333-358` | oui | mêmes contrôles (D24) | V |
| `apps/cli/src/session.ts`, `pdf-node.ts` | non | même chemin de lecture | S |

### Essais et fabriques

| endroit (chemin:ligne) | touché ? | pourquoi | V/S |
|---|---|---|---|
| `scripts/essais/fabriques/oh67-corpus.py` (nouveau) | oui | D25 | S |
| `scripts/essais/fabriques/pdf.mjs` (fin), `pdf.d.mts` | oui | `pdfTableaux`, `TABLEAUX` (D26) | V |
| `scripts/essais/oh67-pdf-ssim.mjs` (nouveau), `scripts/essais/ssim.mjs` (nouveau), `og93-notebook-ssim.mjs:35-85` | oui | D27 (`ssimOf` déplacé, importé par OG93) | V |
| `scripts/essais/commun.mjs` (`pdfMeasures`, ajout) | oui | D27 | V |
| `scripts/essais/oh67-tableaux-pdf-navigateur.mjs` (nouveau) | oui | D29 | S |
| `scripts/verifier.sh:148`, `scripts/tests/verifier-e2e.test.sh:13-21` | oui | essai au bloc `--e2e` | V |
| `scripts/essais/dist-avant.sh` | non | réutilisé pour « avant » | V |
| `scripts/essais/og99-pdf-modifiable-navigateur.mjs` | non | à garder vert (page 4 de diapos non lue) | V |
| `scripts/essais/fabriques/og58-corpus.py` | non | OH69 le change | V |
| `docs/essais/oh67-tableaux-pdf.md` (nouveau) | oui | D30 | S |

### Tests

| endroit (chemin:ligne) | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/platform/pdf-tables.test.ts` (nouveau) | oui | pages synthétiques (sous-chemins, rectangle plein et tracé, polyligne d'axe douteuse, garde D28) + pdf.js réel sur `pdfTableaux` | S |
| `apps/web/src/platform/pdf-board.test.ts:155-172` | oui | ajout : page douteuse identique (D34) ; p. 2 de diapos inchangée | V |
| `apps/web/src/platform/board-list.test.ts` | oui | aller-retour du code 15, refus des formes fausses ; W1 inchangé | S |
| `scripts/tests/ssim.test.mjs` (nouveau) | oui | `ssimOf` : images égales → 1, image décalée < 1 | S |
| `apps/web/src/app/board-io.test.ts` | oui | `placeTable` (fausse liaison), relecture des ids, repli D19 avec fonds | S |
| `apps/web/src/app/pdf-editable.test.ts` | oui | polices remplacées dans les cases | S |
| `apps/web/src/platform/pdf-objects.test.ts:103-140`, `fabrique-pdf.test.ts:53-60` | non | à garder verts | V |
| `apps/web/src/platform/table-insert.test.ts`, `html-table` | non | à garder verts | V |
| `c10a-`, `c10b-`, `personnalisation-3-tableau-navigateur.mjs` | non | à garder verts (outil Tableau) | V |

### Autres dépôts

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| aucun (roomboard seul) | non | — | S |

**Effets de bord sur l'existant**

- `pdfDiapos` p. 4 et la page 4 de `diapos.fodp` (OG58) : la première reste en traits et boîtes (garde D28, texte à 12 pt du bord) ; la seconde (Impress, 0,25 cm) peut devenir un tableau. Couvert par `pdf-board.test.ts` (D34), `apps/cli/src/pdf.test.ts`, `cli-essai.mjs`, et la mesure (`diapo-tableau.pdf`).
- Un tableau d'un `.docx` ouvert par la voie d'OH69 devient un tableau (page 2 de `word.fodt` d'OH69, 3 × 4) : l'essai d'OH69 peut compter ses éléments ; à signaler au chantier OH69 (`oh69-imports-word-navigateur.mjs`, hors périmètre).
- Une page sans tableau reconnu sort à l'identique : D34 (`pdf-board.test.ts`) et critère D28.
- Export `.iwb`/`.ubz` d'un document né d'un PDF à tableau : l'avis « tableau non exporté » apparaît, là où les traits partaient avant : test existant d'`EXPORT_LABELS` (`board-io.test.ts`), hypothèse H5.
- Polices remplacées aussi dans les cases : `pdf-editable.test.ts`.
- `og93-notebook-ssim.mjs` importe `ssimOf` de `ssim.mjs` : sortie identique, vérifiée par `ssim.test.mjs` (et par une passe d'OG93 sur un `.notebook` fabriqué si le relecteur le demande).

**Chantiers en cours** (mêmes fichiers)

- PR 120 OG91 (brouillon, `feat/og91-texte-fidele`) : `board-list.ts` (code 14 ; blocs `:14-20`, `:38-44`, `:196-217`, `:408-423`), `board-io.ts` (`:390-398`), `pdf-board.ts` (`:179-200`), `pdf-editable.ts` (après `:72`), `table-geom.ts`, `text-layout.ts`, `canvas2d.ts`, `fabriques/pdf.mjs`, `cli-essai.mjs`, `commun.mjs`, `formats.ts`. Ajouts hors de ces blocs (D32, D33) ; le second fusionné se remet à jour (`rebase-feature-branch`).
- PR 112 OH1 (polices) : `fabriques/pdf.mjs`, `pdf.d.mts`, `canvas2d.ts`, `text-layout.ts`, `verifier.sh`.
- PR 119 OH40 : `board-list.ts` (textes).
- PR 121 OH62, PR 115 OH45, PR 113 OH51 : `verifier.sh`, `verifier-e2e.test.sh` (listes d'essais, ajout d'une ligne).
- Branche OH69 (VM, `~/.cache/tmp/oh69-clone`, sans PR, non poussée) : `scripts/essais/ssim.mjs` et `commun.mjs` (`pdfMeasures`) écrits aussi de son côté — contenu différent possible ; le second fusionné garde un seul `ssim.mjs` et un seul `pdfMeasures`. Aussi `og93-notebook-ssim.mjs`, `og58-corpus.py`, `og99-pdf-modifiable-navigateur.mjs`, `verifier.sh`, `verifier-e2e.test.sh`.
- Worktrees de la VM `~/projets/roomboard-wt/og91-texte-fidele`, `oh1-polices` (branches des PR 120 et 112). Aucun worktree du clone.

**Termes cherchés**

- Graphe : `graphify query "PDF modifiable, traits et boîtes de texte" --budget 1500` ; `graphify query "élément tableau et ses cases" --budget 1500` ; `graphify affected "buildBoardDocument"` ; `affected "decodeBoardList"` ; `affected "insertTableGrid"` ; `affected "pdfPageToBoard"` (aucun nœud unique).
- Texte : `addTable|AddTable|ImportTable|tableFrom|pasteTable|insertTableGrid` (`apps/web/src`) ; `SetTableLineSizes|SetTableLook|CellLook|TableBorder` (`core/api.ts`) ; `table|grid|cell` dans `platform/pdf-*` ; `ssim` (`scripts`, `apps/web/src`, `docs/essais`) ; `pdfDiapos` (`apps`, `scripts`) ; `Pouvoir modifier le texte et les images` ; `BOARD_OP|OP_BACKDROP|c.int(13)` (`board-list.ts`, `board.rs`) ; `case "group"|kind === "text"` (consommateurs de `BoardObject`) ; `tableau` dans `og99-pdf-modifiable-cadrage.md` et l'étude OG58 ; `module Wasm|1572864` (`verifier.sh`) ; `data-camera|fitPage` (`engine`, `scripts/essais`) ; blocs `@@` de la PR 120 (`gh pr diff 120`).

**Modules à réutiliser ou à étendre**

| besoin du chantier | module existant (chemin:ligne) | interface appelée ou étendue | décision |
|---|---|---|---|
| Lire traits, rectangles et tronçons d'une page | `platform/pdf-objects.ts:342` (`extractPdfPage`) | `PdfPageObjects` (`:32`) lu tel quel | réutiliser |
| Regrouper les tronçons en lignes | `platform/pdf-objects.ts:668-688` (`p.lines`) | `PdfTextLine.items`, coupées par case (D10) | réutiliser |
| Reconnaître une grille | aucun (cherché : `table`, `grid`, `cell`, `cellule` dans `platform/pdf-*`, graphe « traits et boîtes ») | `findPdfTables(p: PdfPageObjects): PdfTables` (§ 5 DA1) | nouveau module `platform/pdf-tables.ts` |
| Segments, polices et couleurs du texte de case | `platform/pdf-board.ts:172` (`spansOf`), `:141` (`mostFrequent`) | exportés : `spansOf(p, { items }, s, seen)` | étendre (export) |
| Retirer les tronçons et sous-chemins consommés | `platform/pdf-board.ts:220` (`textObjects`), `:247` (`pdfPageToBoard`) | `textObjects(p, s, skip: ReadonlySet<number>)` ; `pdfPageToBoard(p, index, find = findPdfTables)` | étendre |
| Transporter le tableau | `platform/board-list.ts:36`, `:249`, `:340` | `BoardTableObject`, code 15, `readTable` / `writeTable` par ajout pur (D32) | étendre |
| Fusions en rangs | `platform/html-table.ts:17` (`GridMerge`) | type `{ row, col, rows, cols }` | réutiliser |
| Créer le tableau rempli | `core/api.ts:239-250` (`ImportTable`), `table.rs:775` | commande telle quelle | réutiliser |
| Relire les ids de lignes et colonnes | `CoreDocument.element(id)` (`TableElement`, `api.ts:448`) | `table.cols[].id`, `table.rows[].id` | réutiliser |
| Largeurs de colonnes | `core/api.ts:228` (`SetTableLineSizes`), `table_links.rs:322` | `{ id, cols: [colId, w][], rows: [] }` | réutiliser |
| Segments, alignement, bordure, fond de case | `core/api.ts:209` (`SetTableCell.spans`), `:235` (`SetTableLook`), `:217` (`SetTableFill`, `to`) | commandes telles quelles, ids | réutiliser |
| Poser dans le document jetable | `app/board-io.ts:333` (`place`), `:111` (`dropQuietly`), `:120` (`placed`) | `placeTable(ctx: Ctx, o: BoardTableObject): string[]`, un `case` ; repli par `place` | étendre |
| Polices remplacées | `app/pdf-editable.ts:69` (`withFonts`, `obj`) | branche `table` | étendre |
| Marge et ligne de base attendues | `engine/table-geom.ts:20` (`TABLE_PADDING`), `platform/pdf-board.ts:40` (`TEXT_TOP`) | constantes lues ; `table-geom.ts` importable par le Worker (déjà importé par `platform/table-insert.ts`) | réutiliser |
| SSIM | `scripts/essais/og93-notebook-ssim.mjs:35` (`ssimOf`) | `ssimOf({ a, b, w, h })` déplacé dans `scripts/essais/ssim.mjs`, importé par OG93 | étendre (déplacer) |
| Construire l'application « avant » | `scripts/essais/dist-avant.sh:1-14` | `dist-avant.sh <dossier>` | réutiliser |
| Dépôt, choix du mode, page, serveur | `scripts/essais/commun.mjs:224` (`choosePdf`), `dropFile`, `pageTo` (`:141`), `serve`, `coqueCsp`, `item("fit-page")` | appels | réutiliser |
| Temps d'extraction et de pose | mesures `pdf-extraction p<n>` / `pdf-pose p<n>` (`pdf-editable.ts:36`, D26 d'OG99) | `pdfMeasures(page)` ajouté à `commun.mjs` | étendre |
| PDF de tableaux fabriqués | `scripts/essais/fabriques/pdf.mjs:53-127` (`DIAPOS`, `pdfDiapos`) | `pdfTableaux(lib): Promise<Uint8Array>`, `TABLEAUX` en fin de fichier | étendre |
| Corpus LibreOffice | `scripts/essais/fabriques/oh29-corpus.py:1-5` (patron) ; `og58-corpus.py` (`doc`, `ff`) | `python3 -I oh67-corpus.py <dossier>` ; `og58-corpus.py` non importé (script sans module, fichier qu'OH69 change) | nouveau module (un corpus par chantier, patron d'OH29 ; `doc()` et `ff()`, 15 lignes, recopiés) |
| Essai navigateur | `og99-pdf-modifiable-navigateur.mjs`, `c10a-tableau-navigateur.mjs` (oracles) | patron ; aides de `commun.mjs` | nouveau module (un essai par chantier) |
| Mesure SSIM de l'import PDF | `og93-notebook-ssim.mjs` (patron, vignette `.notebook` seulement) | patron ; `ssim.mjs`, `commun.mjs` | nouveau module `oh67-pdf-ssim.mjs` (aucun script SSIM du PDF ; cherché : `ssim`) |

## 4. Hypothèses à revoir

**Niveau 1 — difficiles à défaire ou visibles des utilisateurs**

- H1 (D8) Un tableau à filets horizontaux seuls reste en traits et boîtes. Autre voie : colonnes déduites des blancs du texte, ou une bordure par bord dans le cœur (Rust, lot à part).
- H2 (D9) Un tableau coupé sur deux pages donne deux tableaux.
- H3 (D28) Garde de fidélité à 0,35 × la taille : un tableau dont le texte est loin du bord de case (pdf-lib, mises en page faites à la main) reste en traits ; le seuil peut descendre à la mesure. Une marge intérieure par tableau (champ du cœur) le convertirait sans perte de fidélité : écrite pour la suite.
- H4 (D22) Le détail de la boîte ne dit pas « tableaux » ; l'ajouter changerait un libellé fixé par le canal.
- H5 Export `.iwb`/`.ubz` d'un document né d'un PDF à tableau : « tableau non exporté », là où les traits partaient avant.
- H6 (D16) Hauteurs du PDF gardées à l'import : si la police de remplacement est plus large, un texte de case peut passer à la ligne et être coupé jusqu'à sa première saisie.

**Niveau 2**

- H7 (D3) Forme des bordures produite par LibreOffice (traits, rectangles fins, polylignes) non vérifiée : traits et rectangles sont pris, une polyligne rend douteux ; la mesure le relève.
- H8 (D4, D5) Tolérances : 2 pt, 95 % / 5 %, case de 4 pt au moins.
- H9 (D12) Seuils d'alignement dans la case.
- H10 (D14) Bordure posée seulement si l'épaisseur diffère de plus de 0,25 du trait par défaut.
- H11 (D17) Code 15 du flux ; à décaler si OG91 change le sien.
- H12 (D6) Borne de 5 000 segments candidats par page.
- H13 (D19) Repli à la pose rebâti depuis l'objet tableau (positions approchées, contenu et fonds entiers).
- H14 (D5) Plusieurs apparences de trait dans un tableau (cadre épais, filet d'en-tête de couleur) : douteux dans ce chantier.
- H15 (D27) Référence de la mesure = rendu pdf.js hors application (fond blanc, mêmes pixels) ; le mode page n'est pas comparé.
- H16 (D32) Codage des segments recopié dans `readTable` / `writeTable` le temps qu'OG91 fusionne.

## 5. Décisions d'architecture

**DA1 — Reconnaissance dans un module pur de la plateforme, au sous-chemin près.**
Contexte : la page extraite (`PdfPageObjects`) est produite dans le Worker et dans la CLI ; aucun module ne lit une grille ; un chemin peut porter plusieurs sous-chemins.
Décision : `platform/pdf-tables.ts`, sans DOM : `findPdfTables(p: PdfPageObjects): { tables: readonly PdfTable[]; subpaths: ReadonlyMap<number, ReadonlySet<number>>; items: ReadonlySet<number> }` (chemin → sous-chemins consommés), avec `PdfTable = { order, xs: number[], ys: number[] (points PDF), merges: GridMerge[], cells: { row, col, items: number[], fill: string | null, ha?, va? }[], stroke: string, width: number }`.
Conséquences : un seul code pour la page et la CLI ; un sous-chemin n'est consommé que si tous ses rôles (bord, fond) sont repris ; `pdf-objects.ts` intact pour OH68.

**DA2 — Le tableau voyage dans le flux BoardList (code 15, page seulement), par ajout pur.**
Contexte : l'objet passe du Worker à la page par le flux contrôlé et compté ; OG91 change ce fichier en même temps.
Décision : `BoardTableObject = { kind: "table"; m: Matrix; cols: number[]; rows: number[]; color: string; width: number; size: number; merges: GridMerge[]; cells: { row, col, spans: TextSpan[], fill: string | null, ha?, va? }[] }` ; flux `15, m×6, r, g, b, épaisseur, taille, nc, largeurs, nr, hauteurs, nf, fusions×4, nk, puis par case : ligne, colonne, ha (0-2), va (0-2), aFond, fr, fg, fb, n, segments (forme du 5)` ; lecture et écriture dans des fonctions neuves hors des blocs d'OG91 (D32).
Conséquences : `board.rs` ignore le 15 ; le flux n'est jamais enregistré, donc réversible ; une recopie de 20 lignes à réunir après OG91.

**DA3 — Pose par les commandes existantes, sans Rust.**
Contexte : `ImportTable` n'a qu'une largeur de colonne ; les `SetTable*` prennent des ids que la page ne connaît qu'après création.
Décision : `placeTable` enchaîne `ImportTable`, relecture `element(id)`, `SetTableLineSizes`, `SetTableCell`, `SetTableLook`, `SetTableFill` sur le document jetable de `buildBoardDocument`.
Conséquences : module principal identique à l'octet ; de quelques dizaines à quelques milliers de commandes par tableau, sans historique gardé ; coût relevé par `pdf-pose p<n>`.

**DA4 — Tout ou rien par tableau ; le douteux suit la voie d'aujourd'hui.**
Contexte : le brief exige « sans perte » pour un tableau douteux.
Décision : la reconnaissance ne consomme sous-chemins et tronçons que d'un tableau qui remplit toutes les conditions (D5 à D7, D13, D28) ; sinon rien n'est retiré ; un rectangle plein et tracé n'est consommé que si son fond est repris.
Conséquences : une page douteuse sort exactement comme avant, prouvé par comparaison des objets (D34).

**DA5 — Fidélité mesurée contre le rendu pdf.js, caméra fixée, avant et après dans la même passe.**
Contexte : aucun script SSIM de l'import PDF ; le mode page n'a pas le format de page du mode modifiable (1920 × 1080 contre 1920 × 3413 pour un A4).
Décision : `oh67-pdf-ssim.mjs` cadre la page modifiable par « Ajuster la page » (caméra lue, égale avant et après), découpe `(0, 0)–(1920, 1920 h / w)`, compare au rendu pdf.js de même taille en pixels ; « avant » = application de la base (`dist-avant.sh`), « après » = tête, mesurés dans la même passe à la fin.
Conséquences : mesure rejouable ; dépend de Playwright et de LibreOffice sur la VM, hors `verifier.sh` ; la base est celle de la tête mesurée.

**DA6 — Deux corpus : fabriqué par pdf-lib pour les tests, par LibreOffice pour la preuve.**
Contexte : `verifier.sh` ne lance pas LibreOffice (OG99) ; le critère de fin veut de vrais PDF de traitement de texte.
Décision : `pdfTableaux` (pdf-lib, déterministe, dimensions de D26) dans les tests et l'essai `--e2e` ; `oh67-corpus.py` (Writer, Impress) pour la mesure et `--corpus`.
Conséquences : aucun PDF commité ; la forme réelle des bordures de LibreOffice est vérifiée par la mesure, pas par la suite.

**DA7 — Ordre de livraison qui tient le repli du brief.**
Contexte : « si tout ne tient pas, livre d'abord la grille pleine sans fusion, et écris le reste ».
Décision : lot A = grille pleine sans fusion, **avec** fonds de case (D13), alignement (D12), bordure (D14), garde de fidélité (D28), flux, pose et repli, CLI, essai (S1, S4) ; lot B = fusions (D7, S2) et tableau coupé vérifié (S3) ; puis la mesure avant / après de toute la branche (S5), une seule passe, à la fin. Le lot A est livrable seul : une fusion y est douteuse, et S1, S4, S5 se jouent sans le lot B.
Conséquences : environ 10 tâches (corpus pdf-lib et LibreOffice ; reconnaissance grille pleine, fonds, alignement, garde ; flux 15 ; intégration `pdf-board` et polices ; pose et repli ; CLI ; essai navigateur et `verifier.sh` ; script SSIM, `ssim.mjs`, `pdfMeasures` ; fusions ; mesure finale et rapport).

## 6. Scénarios d'acceptation

- **S1 — Grille pleine retapée au doigt (lot A).** Déposer le PDF de `pdfTableaux`, garder « Pouvoir modifier le texte et les images », Importer : la page 1 porte un tableau de 4 colonnes et 5 lignes (`data-table` = `4x5@…` sur la case touchée), « Gaz », « Entrée », « Sortie », « Débit » dans l'en-tête gras sur son fond, les nombres de « Débit » alignés à droite. Outil Tableau, toucher une case au doigt, retaper son texte, Échap ; toucher « + Ligne » : `data-table` = `4x6@…`, toutes les colonnes restent alignées. Enregistrer, rouvrir : la ligne et le texte sont là. `roomboard state <pdf> --pdf editable` montre un élément `table` de 4 colonnes et 5 lignes en page 1. Même chose avec `grille-pleine.pdf` (LibreOffice) par `--corpus`.
- **S2 — Cases fusionnées (lot B).** Page 3 de `pdfTableaux` et `fusions.pdf` en mode modifiable : un tableau dont `data-table-merges` vaut 2, le texte de chaque case fusionnée en un seul bloc ; ajouter une ligne sous la fusion verticale : la fusion reste entière.
- **S3 — Tableau sur deux pages (lot B).** Pages 5 et 6 de `pdfTableaux` et `deux-pages.pdf` : chaque page porte un tableau de 3 colonnes ; `pdfTableaux` donne 13 puis 9 lignes (en-tête répété compris) ; aucune ligne perdue ni dédoublée.
- **S4 — Douteux sans perte (lot A).** Pages 2 et 4 de `pdfTableaux`, page 4 de `pdfDiapos`, `lignes-seules.pdf`, `douteux.pdf` : aucun tableau, mêmes éléments que l'import d'avant (même nombre par page), tout le texte présent et modifiable.
- **S5 — Fidélité et temps (fin de branche).** Sur la VM, une seule passe sur la tête : `oh67-pdf-ssim.mjs` sur le corpus LibreOffice, avant (base) et après ; pour chaque fichier, SSIM moyen après ≥ avant, pages sans tableau identiques à 0,001 près ; `TABLE_FIDELITY` retenu, temps d'extraction et de pose écrits dans `docs/essais/oh67-tableaux-pdf.md`.

Commande de mesure retenue (VM, clone `~/.cache/tmp/oh67-clone`, à la fin, après `scripts/verifier.sh` pour les modules Wasm ; avant et après dans la même passe) :

```
export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH
nice -n 19 python3 -I scripts/essais/fabriques/oh67-corpus.py ~/.cache/tmp/oh67-corpus
nice -n 19 bash scripts/essais/dist-avant.sh ~/.cache/tmp/oh67-dist-avant
nice -n 19 node scripts/essais/oh67-pdf-ssim.mjs --avant ~/.cache/tmp/oh67-dist-avant ~/.cache/tmp/oh67-corpus/*.pdf
```

(`--avant <dist>` : chaque page mesurée avec l'application de la base puis avec `apps/web/dist`, même fenêtre, même
caméra contrôlée, même référence pdf.js.)

## 7. Hors périmètre

- Colonnes déduites du texte (tableaux à filets seuls), bordure par bord, marge intérieure par tableau : cœur Rust, lot suivant (H1, H3).
- Tableau à cheval sur deux pages en un seul élément.
- Polyligne d'axe lue comme bords (D3).
- Dégradés, motifs, détourages (OH68, après ce chantier) ; espacement et justification du texte (OG91) ; polices livrées (OH1).
- La voie Word (OH69) : elle reçoit les tableaux sans rien changer ; son essai, s'il compte les éléments de la page 2 de `word.fodt`, est à mettre à jour par OH69.
- Tout changement de `board.rs`, de `pdf-objects.ts` et de la boîte d'import.
- Reconnaissance des tableaux d'un PDF scanné.

## 8. Portes immédiates

Aucune.
