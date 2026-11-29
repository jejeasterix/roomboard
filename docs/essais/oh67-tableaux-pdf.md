# OH67 — tableaux d'un PDF importé : mesure avant / après (S5)

Mesuré le 2026-11-29 sur la VM (`vm-bureau`), clone `~/.cache/tmp/oh67-clone`, tête `26875c6e` (03e9eee4 plus la
correction d'un import en double dans `pdf-editable.test.ts`, voir Constats), base `4aee3080` (`git merge-base HEAD
origin/main`, qui contient OG91 : seule la reconnaissance des tableaux diffère). Une seule passe de mesure : avant
(application de la base, `scripts/essais/dist-avant.sh`) et après (`apps/web/dist` de la tête), même fenêtre
(1400 × 1500, 2x), même caméra contrôlée (« Ajuster la page »), même référence : la page rendue par pdf.js hors de
l'application, réduite avec les deux prises à 960 px de large.

Charge de la VM (`/proc/loadavg`, 1 / 5 / 15 min) : début de la passe 5.87 6.81 7.89 ; juste avant la mesure 4.16 5.79
7.33 ; juste après 8.08 6.67 7.53. La VM était chargée par d'autres sessions : les temps sont à lire en ordre de
grandeur. Un second passage (repli D28 essayé à 0,25) a donné les mêmes SSIM au 4e chiffre (charge 6.22 → 8.05).

## Commandes

    python3 -I scripts/essais/fabriques/oh67-corpus.py ~/.cache/tmp/oh67-corpus
    pnpm --filter @roomboard/web build ; pnpm --filter @roomboard/cli build
    bash scripts/essais/dist-avant.sh ~/.cache/tmp/oh67-dist-avant
    node scripts/essais/oh67-pdf-ssim.mjs --avant ~/.cache/tmp/oh67-dist-avant --captures docs/design/captures/imports-pdf-tableaux ~/.cache/tmp/oh67-corpus/*.pdf
    node scripts/essais/oh67-tableaux-pdf-navigateur.mjs --captures --corpus

## Fidélité, éléments, tableaux et temps, page par page (TABLE_FIDELITY 0.35, première passe)

| fichier | page | SSIM avant | SSIM après | éléments | tableaux | extraction ms | pose ms |
|---|---|---|---|---|---|---|---|
| deux-pages.pdf | 1 | 0.6368 | 0.6349 | 157 → 2 | 3×37 (111 cases écrites) | 61 → 76 | 44 → 83 |
| deux-pages.pdf | 2 | 0.7048 | 0.7048 | 104 → 1 | 3×24 (72 cases écrites) | 23 → 37 | 14 → 27 |
| deux-pages.pdf | moyenne | 0.6708 | 0.6698 | | | | |
| diapo-tableau.pdf | 1 | 0.9970 | 0.9788 | 22 → 3 | 3×3 (9 cases écrites) | 33 → 45 | 31 → 48 |
| diapo-tableau.pdf | moyenne | 0.9970 | 0.9788 | | | | |
| douteux.pdf | 1 | 0.9530 | 0.9530 | 18 → 18 | — | 29 → 38 | 56 → 83 |
| douteux.pdf | moyenne | 0.9530 | 0.9530 | | | | |
| fusions.pdf | 1 | 0.9401 | 0.9402 | 25 → 2 | 4×4 (14 cases écrites, 2 fusions) | 29 → 35 | 24 → 39 |
| fusions.pdf | moyenne | 0.9401 | 0.9402 | | | | |
| grille-pleine.pdf | 1 | 0.9226 | 0.9224 | 37 → 2 | 4×5 (20 cases écrites) | 37 → 38 | 28 → 64 |
| grille-pleine.pdf | moyenne | 0.9226 | 0.9224 | | | | |
| lignes-seules.pdf | 1 | 0.9204 | 0.9204 | 22 → 22 | — | 29 → 31 | 24 → 27 |
| lignes-seules.pdf | moyenne | 0.9204 | 0.9204 | | | | |

Sortie du script : `OH67 SSIM : ÉCHEC` pour trois fichiers (code 1) :

- deux-pages.pdf : SSIM moyen après 0.6698 sous l'avant 0.6708 (page 1 : −0.0019 ; page 2 identique) ;
- diapo-tableau.pdf : 0.9788 sous 0.9970 (−0.0182) ;
- grille-pleine.pdf : 0.9224 sous 0.9226 (−0.0002).

Le script compare les moyennes sans marge (`mean(apres) < mean(avant)`) ; seule la page sans tableau a une marge de
0,001. Les pages sans tableau (douteux, lignes-seules) sont identiques. Critère D28 : **non tenu**, voir ci-dessous.

## Garde de fidélité (D28)

`TABLE_FIDELITY` retenu : 0.35 (inchangé). Passe jouée à 0.25 (pdf-tables.test.ts et pdf-board.test.ts : 69 tests
verts, rebuild, mesure complète) : SSIM identiques à ceux de 0.35 sur les 6 fichiers. Raison : la tolérance est
`max(FIDELITY_MIN, TABLE_FIDELITY × taille)` avec `FIDELITY_MIN = 6` ; pour les corps de texte du corpus (≤ 24 pt),
0,25 et 0,15 et 0 donnent tous le plancher 6 : le repli prévu ne change rien et n'a pas été poussé plus loin. Le
repli de D28 ne peut donc pas tenir le critère ; l'écart a une autre cause (voir Constats). Aucun changement de
`pdf-tables.ts`.

## Tailles

| fichier de l'application | avant (o) | après (o) |
|---|---|---|
| module Wasm principal | 1481302 | 1481302 |
| module formats | 2810364 | 2810364 |
| Worker d'extraction PDF | 37200 | 48605 |

Module Wasm principal : marge 91562 o sous le plafond de 1 572 864 o (H2-13) ; module formats : marge 334 980 o sous
3 145 728 o (R9). Aucun Rust changé (`git diff --stat 4aee3080 HEAD -- crates Cargo.toml Cargo.lock apps/desktop/src-tauri`
vide) : les deux modules sont ceux de la base, donc égaux.

## Captures (2x)

Dans `docs/design/captures/imports-pdf-tableaux/` (prises à la seconde passe, TABLE_FIDELITY 0.25, équivalente) :

- `grille-pleine-p1-avant.png` : le relevé des gaz importé aujourd'hui, grille en traits fins et texte en boîtes séparées.
- `grille-pleine-p1-apres.png` : le même relevé en un seul tableau RoomBoard, mêmes places, en-tête bleuté, débit à droite.
- `fusions-p1-avant.png` / `fusions-p1-apres.png` : le tableau à deux cases fusionnées, en traits et boîtes, puis en tableau.
- `deux-pages-p1-avant.png`, `deux-pages-p1-apres.png`, `deux-pages-p2-avant.png`, `deux-pages-p2-apres.png` : les deux pages du fichier à plusieurs tableaux.
- `diapo-tableau-p1-avant.png` : la diapo Impress, tableau en traits dont les extrémités débordent légèrement ; texte à sa place d'origine.
- `diapo-tableau-p1-apres.png` : la même diapo, tableau reconnu 3×3 aux bords nets, texte des cases décalé d'environ 9 px vers la gauche (marge interne de RoomBoard).
- `tableau-importe.png`, `tableau-case-retapee.png`, `tableau-ligne-ajoutee.png` : l'application (outil tableau ouvert) sur le relevé importé, après la saisie « Hélium » dans la case O2 (cadre pointillé) puis une ligne vide ajoutée dessous (barre d'outils tableau visible).

## Constats

- Cause de l'écart de la diapo : le texte posé dans les cases de RoomBoard garde la marge interne du tableau (environ
  9 px à 2x de plus à gauche que dans le PDF d'Impress, qui a 0,25 cm de marge) ; chaque mot décalé coûte du SSIM. Le
  même décalage explique le −0,0019 de deux-pages p1 et le −0,0002 de grille-pleine. Pistes (à l'orchestrateur, hors de
  cette tâche) : poser le texte de la case à sa place relevée dans le PDF, ou admettre une marge de 0,001 / 0,02 sur
  la moyenne, ce que le cadrage ne dit pas pour la moyenne.
- Taille du Worker d'extraction : +11 405 o (37 200 → 48 605), de la reconnaissance en TypeScript ; hors modules Wasm.
- Défaut de la tête corrigé pour pouvoir construire : `apps/web/src/app/pdf-editable.test.ts` portait deux fois
  `import type { BoardObject }` après la fusion d'origin/main (tsc TS2300, `pnpm --filter @roomboard/web build`
  échouait). Une ligne retirée, commit `26875c6e`.
- Les 7 constats du plan sur LibreOffice (H7), OH69 (un tableau d'un `.docx` devient tableau ; `ssim.mjs` et
  `pdfMeasures` écrits aussi sur la branche OH69) restent à reporter par l'orchestrateur ; non mesurés ici.
- Essai navigateur `--captures --corpus` : `OH67 tableaux PDF : OK` (S1 « O2 », data-table="4x5@1,0" ; S2 « Fusion haute »).

## T13 — marge du texte par tableau (mesure du 2026-11-29, tête 887511b3)

Une passe sur la VM (`~/.cache/tmp/oh67-t13/passe.sh`) : `pnpm --filter @roomboard/web build`, `pnpm --filter
@roomboard/cli build`, `pdfTableaux` écrit en `~/.cache/tmp/oh67-corpus/tableaux.pdf`, puis la commande de mesure
ci-dessus sur les 7 fichiers, avant = `~/.cache/tmp/oh67-dist-avant` (base 4aee3080). Module Wasm de `apps/web/src/wasm`
reconstruit à 16:07 après le dernier changement Rust (a936e549, 15:53) : `set_table_look(…, labels, top)` y est.
Charge (1 / 5 / 15 min) : début 5.94 3.98 4.13 ; avant la mesure 6.15 4.61 4.35 ; fin 8.05 5.59 4.72. Mêmes SSIM au 5e
chiffre que la passe de 16:18 (b250f4ca) : la règle de hauteur ne change pas l'import (hauteurs posées du PDF).

| fichier | page | tableaux | éléments | SSIM avant | SSIM après | extraction ms | pose ms |
|---|---|---|---|---|---|---|---|
| deux-pages.pdf | 1 | 3×37 (111 cases) | 157 → 2 | 0.63678 | 0.63662 | 51 → 55 | 42 → 83 |
| deux-pages.pdf | 2 | 3×24 (72 cases) | 104 → 1 | 0.7048 | 0.7049 | 18 → 19 | 13 → 36 |
| diapo-tableau.pdf | 1 | 3×3 (9 cases) | 22 → 3 | 0.99703 | 0.99699 | 23 → 39 | 23 → 34 |
| douteux.pdf | 1 | — | 18 → 18 | 0.9530 | 0.9530 | 31 → 33 | 53 → 83 |
| fusions.pdf | 1 | 4×4 (14 cases, 2 fusions) | 25 → 2 | 0.94009 | 0.94009 (plus bas au 6e chiffre) | 23 → 58 | 36 → 43 |
| grille-pleine.pdf | 1 | 4×5 (20 cases) | 37 → 2 | 0.9226 | 0.9226 | 43 → 66 | 35 → 43 |
| lignes-seules.pdf | 1 | — | 22 → 22 | 0.9204 | 0.9204 | 46 → 49 | 29 → 35 |
| tableaux.pdf | 1 | 4×5 (20 cases) | 71 → 2 | 0.91028 | 0.91028 (plus bas au 6e chiffre) | 33 → 29 | 41 → 41 |
| tableaux.pdf | 2 | — | 22 → 22 | 0.9054 | 0.9054 | 16 → 8 | 3 → 5 |
| tableaux.pdf | 3 | 4×4 (14 cases, 2 fusions) | 53 → 2 | 0.9276 | 0.9277 | 7 → 7 | 4 → 7 |
| tableaux.pdf | 4 | — | 32 → 32 | 0.9311 | 0.9311 | 6 → 6 | 4 → 5 |
| tableaux.pdf | 5 | 3×13 (39 cases) | 133 → 1 | 0.8257 | 0.8257 | 14 → 14 | 12 → 14 |
| tableaux.pdf | 6 | 3×9 (27 cases) | 93 → 1 | 0.87374 | 0.87370 | 9 → 10 | 8 → 9 |

Sortie : `OH67 SSIM : ÉCHEC` (code 1). Cinq pages sous l'avant (critère strict `après < avant`, l. 254 du script) :
deux-pages p. 1 (−0,00016), diapo-tableau p. 1 (−0,00004), tableaux p. 6 (−0,00004), fusions p. 1 et tableaux p. 1
(au 6e chiffre) ; les moyennes de deux-pages, diapo-tableau et fusions aussi. Pages sans tableau identiques. Tableaux
reconnus partout où le corpus en a (T12 : aucun de LibreOffice, tous en traits et boîtes). **Critère S5 non tenu** :
diagnostic de ces cinq pages à faire (étape 3 de T13, non faite).

### Marge retenue

`pdf-tables.ts` (`insetOf`) : une marge par tableau, gauche et haute, médiane des cases au début (gauche) puis en haut
(haut moins `CELL_TEXT_TOP` × taille), bornée à 0 et `INSET_MAX` (24 unités, 3 × TABLE_PADDING), au centième ; égale à
TABLE_PADDING des deux côtés : rien à poser. Au-delà d'`INSET_MAX` (mise en page à la main) : TABLE_PADDING, et la garde
tranche comme avant. Garde de fidélité remontée au pas (0,25 ; 4), mesurée à la marge commune. Posée par une
`SetTableLook` `inset` sur tout le tableau (`placeTable`), clé `[gauche, haut]` du cœur ; droite et bas restent
TABLE_PADDING. Valeur vue sur une rangée de deux-pages.pdf (Writer) : 9,35 et 16,09.

### Règle de hauteur

`cellHeight` = lignes du texte + max(2 × TABLE_PADDING, marge haute) (887511b3). Le cœur n'écrit la hauteur exigée que
plus grande (`SetTableCell`, `commands.rs:186`) : une ligne garde sa hauteur du PDF à la première saisie tant que
`cellHeight` ≤ sa hauteur. À l'import, `placeTable` pose les hauteurs du PDF sans les recalculer. Preuve :
`pdf-tables.test.ts`, « rangée de Writer » (reconnaissance puis hauteur exigée : 60,44 ≤ 60,63), rouge sous l'ancienne
règle « marge haute + texte + TABLE_PADDING » (68,44 > 60,63, commit 1863575c), vert sous la nouvelle.

### Diagnostic T12

Intérieur des cases de l'après remplacé par celui de l'avant (`~/.cache/tmp/oh67-diag` sur la VM) : SSIM de l'avant
retrouvé ; traits, fonds et hors tableau : ±0,00004. Tout l'écart venait du texte des cases, posé à la marge fixe
TABLE_PADDING : Writer ≈ 1,4 unité plus à droite et ≈ 8 plus bas, Impress ≈ 9 plus à droite. D'où la marge par tableau
de T13.

### Tailles (T13)

| fichier de l'application | avant (o) | après (o) |
|---|---|---|
| module Wasm principal | 1481302 | 1482954 |
| module formats | 2810364 | 2810364 |
| Worker d'extraction PDF | 37200 | 49300 |

Module principal : +1 652 o (clé `inset`), marge 89 910 o sous le plafond de 1 572 864 o (≥ 40 Ko exigés). Captures
de cette passe identiques octet pour octet à celles de `docs/design/captures/imports-pdf-tableaux/` (7192116a).

### Vérifications (VM, tête 887511b3, charge 7.23 → 5.45)

`c10a-tableau-navigateur.mjs`, `c10b-tableau-navigateur.mjs`, `personnalisation-3-tableau-navigateur.mjs` : OK ; tests
web ciblés (pdf-tables, pdf-board, board-io, board-list, table-geom, table-paint, fake-core, wasm-core.contract,
pdf-editable) : 997 verts ; `npx tsc --noEmit` : 0 ; CLI `src/pdf.test.ts` (ROOMBOARD_WASM_REQUIRED=1) : 26 verts ;
`cli-essai.mjs` : `CLI : OK` ; `cargo test -p roomboard-core` : 511 verts ; clippy et fmt : 0. Essai
`oh67-tableaux-pdf-navigateur.mjs --corpus` : `TypeError: doc.destroy is not a function` (contrôle de la marge, pdf.js
de cette version), corrigé en détruisant la tâche de chargement.

## T13 — diagnostic des pages sous l'avant (étape 3)

Méthode de T12 (`~/.cache/tmp/oh67-diag` sur la VM, prises de `diag-capture.mjs`, SSIM officiel de `diag-ssim.mjs`),
une partie de l'après remplacée par l'avant : texte (encre de l'intérieur des cases), fonds (intérieur sans encre),
traits (±3 px autour de chaque bord). Tête 4ad95b22, avant et après reproduits au 5e chiffre.

| page | avant | après | texte remplacé | fonds remplacés | traits remplacés | partie qui porte l'écart |
|---|---|---|---|---|---|---|
| deux-pages p. 1 | 0.63678 | 0.63662 | 0.63679 | 0.63662 | 0.63661 | texte |
| diapo-tableau p. 1 | 0.99703 | 0.99699 | 0.99699 (aucun pixel changé) | 0.99699 | 0.99703 | traits |
| fusions p. 1 | 0.94009 | 0.94009 | 0.94008 | 0.94009 | 0.94009 | sous le 5e chiffre |
| tableaux p. 1 | 0.91028 | 0.91028 | 0.91029 | 0.91028 | 0.91027 | texte |
| tableaux p. 6 | 0.87374 | 0.87370 | 0.87375 | 0.87371 | 0.87370 | texte |

Causes et suite :

- **Traits de la diapo (corrigé, 4a8eb932)** : le PDF trace 0,9 pt (2,18 unités) ; à 0,18 de TABLE_LINE_WIDTH (2), sous
  `BORDER_DIFF` 0,25 (D14), aucune bordure n'était posée et le tableau peignait à 2 : traits verticaux plus minces
  (profil 224 / 0 / 0 / 88 contre 194 / 0 / 0 / 57 à la référence). `BORDER_DIFF` = 0,005 : diapo-tableau p. 1 n'échoue plus.
  Valeur de D14 changée : à confirmer par l'orchestrateur.
- **Dérive des pas (corrigé, 4fb81714)** : `steps` arrondissait chaque pas au centième ; la ligne i cumulait i arrondis
  (pdfTableaux p. 6 : −0,005 unité par ligne, −0,039 à la 9e). Pas tirés des positions arrondies : ligne de base de chaque
  case à ±0,005 de celle du PDF. La mesure recule pourtant : deux-pages p. 2 0,70490 → 0,70475 (avant 0,70483),
  tableaux p. 5 0,82570 → 0,82556 (avant 0,82567) ; la dérive compensait en partie la cause suivante.
- **Largeur du texte dessiné (non corrigé, porte tout le reste)** : à place exacte, le centre d'encre de l'après reste
  décalé en x de l'avant : +1,07 px 2x en moyenne (écart-type 1,34) sur tableaux p. 5, +0,86 (0,81) sur p. 6, +0,28 (0,51)
  sur deux-pages p. 2 ; encre de l'après 0,65 % plus faible sur pdfTableaux. Le décalage varie d'une case à l'autre :
  le texte d'une case est dessiné à la largeur naturelle de la police, alors que le texte posé hors tableau suit la
  largeur du PDF. Piste : porter dans les segments de la case l'ajustement de largeur du texte importé (à vérifier dans
  `pdf-board.ts`, `attrsOf`). Writer ajoute un écart propre d'un twip (0,05 pt ≈ 0,16 unité) une ligne sur deux entre
  le haut de ligne et la ligne de base, qu'une marge par tableau ne suit pas (deux-pages p. 1 et 2 : dy 0,00 / 0,17).

Passe finale (tête 4a8eb932, charge 6.13 → 4.49) : `OH67 SSIM : ÉCHEC` sur deux-pages p. 1 (0,63662 / 0,63678) et
p. 2 (0,70475 / 0,70483), fusions p. 1 (6e chiffre), tableaux p. 1 (0,91027 / 0,91028), p. 5 (0,82556 / 0,82567) et
p. 6 (0,87373 / 0,87374) ; diapo-tableau OK ; pages sans tableau identiques. Wasm principal 1 482 954 o (inchangé).
