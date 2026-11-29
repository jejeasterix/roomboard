# OH69 — Documents Word modifiables dans la coque : mesures

Relevés par `node scripts/essais/oh69-imports-word-navigateur.mjs --libreoffice [--avant] --rapport`, joués par coque simulée (`scripts/essais/coque-simulee.mjs`, D30) : Chromium headless, CSP de la coque, conversion par le vrai `roomboard-office`. SSIM : la page en « Pouvoir modifier le texte et les images » contre la même page en « Garder la page telle quelle » (PDF de LibreOffice dessiné par pdf.js), même caméra « Ajuster la page », îlots masqués, prise 2x réduite à 960 de large (D26). Seuil : moyenne ≥ 0,76 par fichier du corpus (D27). Les sections « Tailles Wasm » et « Coque » sont écrites à la main (D31).

<!-- avant -->
## Mesure avant (sha e36e0897, 2026-11-29, charge sur 5 min 4.5, dist `/home/adminjd/.cache/tmp/oh69-clone/apps/web/dist`)

Mesure avant rejouée sur la base intégrée `e36e0897` (OG91, OH29, OH40, OH65 dans main) : mes changements ne touchent pas la voie d'un PDF déposé, donc `--avant` sur cette tête mesure exactement la voie de `main`. Les valeurs de la base d'origine (5d664c32) sont gardées ci-dessous pour la trace.

Joué par coque simulée. Avant : le PDF converti par roomboard-office est déposé (voie du PDF modifiable d'OG99, boîte « Comment importer ce PDF ? »).

Avant, « dépôt → onglet prêt » ne contient pas la conversion (le PDF déposé est déjà converti) ; « conversion + dépôt → prêt » l'y ajoute, comparable à l'après.

Corpus : word.docx 0,992 ≥ 0,76 (page la plus basse 0,990) ; word.doc 0,992 ≥ 0,76 (page la plus basse 0,991) ; word.odt 0,992 ≥ 0,76 (page la plus basse 0,990).

### Corpus (word.fodt converti par LibreOffice)

| fichier | pages | SSIM par page | moyenne | plus basse | éléments par page | conversion (ms) | dépôt → onglet prêt (ms) | dépôt → boîte (ms) | Importer → prêt (ms) | conversion + dépôt → prêt (ms) |
|---|---|---|---|---|---|---|---|---|---|---|
| word.docx | 2 | 0,993 ; 0,990 | 0,992 | 0,990 | 10 ; 24 | 1079 | 1014 | 40 | 894 | 2093 |
| word.doc | 2 | 0,993 ; 0,991 | 0,992 | 0,991 | 12 ; 26 | 821 | 938 | 35 | 866 | 1759 |
| word.odt | 2 | 0,994 ; 0,990 | 0,992 | 0,990 | 10 ; 24 | 922 | 869 | 36 | 794 | 1791 |

Le Word dans la coque aujourd'hui (`state` de la CLI, sans `--pdf`) : word.docx : 0 élément modifiable, fonds pdf-page ; word.doc : 0 élément modifiable, fonds pdf-page ; word.odt : 0 élément modifiable, fonds pdf-page (SSIM contre sa propre référence : 1 par construction, non écrit).

### Fichiers en argument (sans seuil)

| fichier | pages | SSIM par page | moyenne | plus basse | éléments par page | conversion (ms) | dépôt → onglet prêt (ms) | dépôt → boîte (ms) | Importer → prêt (ms) | conversion + dépôt → prêt (ms) |
|---|---|---|---|---|---|---|---|---|---|---|
| 22EasyStepstoGetGoing-2.docx | 28 | 0,956 ; 0,848 ; 0,970 ; 0,909 ; 0,970 ; 0,940 ; 0,974 ; 0,997 ; 0,891 ; 0,955 ; 0,945 ; 0,981 ; 0,905 ; 0,896 ; 0,998 ; 0,998 ; 0,935 ; 0,962 ; 0,950 ; 1,000 ; 0,950 ; 0,894 ; 0,977 ; 0,936 ; 0,902 ; 0,982 ; 0,997 ; 0,914 | 0,948 | 0,848 | 53 ; 25 ; 39 ; 53 ; 38 ; 28 ; 18 ; 10 ; 78 ; 37 ; 44 ; 20 ; 36 ; 40 ; 26 ; 18 ; 28 ; 32 ; 24 ; 4 ; 25 ; 44 ; 24 ; 64 ; 40 ; 13 ; 25 ; 36 | 1390 | 2302 | 284 | 1868 | 3692 |
| poi-chartex.docx | 3 | 0,993 ; 0,967 ; 0,994 | 0,985 | 0,967 | 71 ; 20 ; 36 | 1476 | 1279 | 124 | 1032 | 2755 |
| poi-bug65649.docx | 178 | dépasse 10 min dans l'essai (deux imports et 356 prises) | — | — | — | — | — | — | — | — |

Un fichier par lancement (`flock … timeout 600 nice -n 19`, sans `--rapport`, relevé recopié de la ligne `ok — S2`). `poi-bug65649.docx` n'est pas rejoué : 178 pages une fois converti, l'essai dépasse 10 min ; son temps CLI est dans la section avant d'origine. Les lignes du corpus (word.*) sont répétées à chaque lancement, seule celle du fichier d'argument est recopiée.

### Mesures pdf-extraction et pdf-pose (ms)

- word.docx : pdf-extraction p1 77, pdf-extraction p2 21, pdf-pose p1 49, pdf-pose p2 15
- word.doc : pdf-extraction p1 85, pdf-extraction p2 22, pdf-pose p1 17, pdf-pose p2 14
- word.odt : pdf-extraction p1 73, pdf-extraction p2 19, pdf-pose p1 17, pdf-pose p2 5

### Tailles

- Module Wasm principal : 1481302 o.
- Module formats : 2810364 o.

### Avant, base d'origine (sha 32bea6f3, 2026-11-29, charge sur 5 min 5.4, dist `/home/adminjd/.cache/tmp/oh69-clone/apps/web/dist`)

Joué par coque simulée. Avant : le PDF converti par roomboard-office est déposé (voie du PDF modifiable d'OG99, boîte « Comment importer ce PDF ? »).

Avant, « dépôt → onglet prêt » ne contient pas la conversion (le PDF déposé est déjà converti) ; « conversion + dépôt → prêt » l'y ajoute, comparable à l'après.

Corpus : word.docx 0,978 ≥ 0,76 (page la plus basse 0,976) ; word.doc 0,978 ≥ 0,76 (page la plus basse 0,978) ; word.odt 0,978 ≥ 0,76 (page la plus basse 0,976).

#### Corpus (word.fodt converti par LibreOffice)

| fichier | pages | SSIM par page | moyenne | plus basse | éléments par page | conversion (ms) | dépôt → onglet prêt (ms) | dépôt → boîte (ms) | Importer → prêt (ms) | conversion + dépôt → prêt (ms) |
|---|---|---|---|---|---|---|---|---|---|---|
| word.docx | 2 | 0,980 ; 0,976 | 0,978 | 0,976 | 10 ; 24 | 1194 | 998 | 44 | 899 | 2192 |
| word.doc | 2 | 0,979 ; 0,978 | 0,978 | 0,978 | 12 ; 26 | 823 | 1242 | 98 | 1077 | 2065 |
| word.odt | 2 | 0,981 ; 0,976 | 0,978 | 0,976 | 10 ; 24 | 1093 | 1047 | 52 | 912 | 2140 |

Le Word dans la coque aujourd'hui (`state` de la CLI, sans `--pdf`) : word.docx : 0 élément modifiable, fonds pdf-page ; word.doc : 0 élément modifiable, fonds pdf-page ; word.odt : 0 élément modifiable, fonds pdf-page (SSIM contre sa propre référence : 1 par construction, non écrit).

#### Fichiers en argument (sans seuil)

| fichier | pages | SSIM par page | moyenne | plus basse | éléments par page | conversion (ms) | dépôt → onglet prêt (ms) | dépôt → boîte (ms) | Importer → prêt (ms) | conversion + dépôt → prêt (ms) |
|---|---|---|---|---|---|---|---|---|---|---|
| 22EasyStepstoGetGoing-2.docx | 28 | 0,956 ; 0,830 ; 0,970 ; 0,909 ; 0,970 ; 0,940 ; 0,974 ; 0,997 ; 0,891 ; 0,955 ; 0,945 ; 0,981 ; 0,905 ; 0,896 ; 0,998 ; 0,998 ; 0,935 ; 0,962 ; 0,950 ; 1,000 ; 0,950 ; 0,894 ; 0,977 ; 0,936 ; 0,902 ; 0,982 ; 0,997 ; 0,914 | 0,947 | 0,830 | 53 ; 25 ; 39 ; 53 ; 38 ; 28 ; 18 ; 10 ; 78 ; 37 ; 44 ; 20 ; 36 ; 40 ; 26 ; 18 ; 28 ; 32 ; 24 ; 4 ; 25 ; 44 ; 24 ; 64 ; 40 ; 13 ; 25 ; 36 | 1558 | 2184 | 144 | 1987 | 3742 |
| poi-chartex.docx | 3 | 0,993 ; 0,967 ; 0,994 | 0,985 | 0,967 | 71 ; 20 ; 36 | 1686 | 1259 | 150 | 1060 | 2945 |
| poi-bug65649.docx | 178 | dépasse 10 min dans l'essai (deux imports et 356 prises) | — | — | — | — | — | — | — | — |

Un fichier par lancement (`flock … timeout 600 nice -n 19`, sans `--rapport`, relevé recopié de la ligne `ok — S2`). `poi-bug65649.docx` n'est pas figé, il est long : 178 pages A4 une fois converti ; l'essai fait deux imports et 356 prises et dépasse 10 min (arrêté à 600 s pendant l'import modifiable, après les 178 prises en mode page). Mesure d'après, non d'avant : la CLI (`convert … --pdf editable`, conversion LibreOffice comprise, code produit de 32bea6f3) l'importe en modifiable en 28,8 s, 178 pages, aucun avis, pic 452 Mo (charge 5,5).

#### Mesures pdf-extraction et pdf-pose (ms)

- word.docx : pdf-extraction p1 75, pdf-extraction p2 22, pdf-pose p1 42, pdf-pose p2 14
- word.doc : pdf-extraction p1 119, pdf-extraction p2 30, pdf-pose p1 24, pdf-pose p2 31
- word.odt : pdf-extraction p1 116, pdf-extraction p2 27, pdf-pose p1 18, pdf-pose p2 5

#### Coque aujourd'hui

Un Word s'ouvre en fond figé : 0 élément modifiable, et sa page est identique au rendu LibreOffice par construction (cadrage, prémisse 6) ; la mesure avant utile est donc celle de la voie OG99 sur le PDF converti, relevée ci-dessus. La voie PDF mesurée est intacte depuis la base : `git diff 5d664c32..HEAD -- apps/web/src/app/pdf-editable.ts apps/web/src/app/pdf-board.ts apps/web/src/platform/pdf-*` est vide. OG93 rejoué : `| History_Romans_Mosaics.notebook | 0.830 |`.

#### Tailles

- Module Wasm principal : 1473761 o.
- Module formats : 2809543 o.
<!-- /avant -->

<!-- apres -->
## Mesure après (sha e36e0897, 2026-11-29, charge sur 5 min 3.6, dist `/home/adminjd/.cache/tmp/oh69-clone/apps/web/dist`)

Joué par coque simulée. Après : le document Word est déposé (boîte « Comment importer ce document ? »).

Après, « dépôt → onglet prêt » contient la conversion (faite au dépôt) ; « conversion + dépôt → prêt » lui est égal, comparable à l'avant.

Corpus : word.docx 0,992 ≥ 0,76 (page la plus basse 0,990) ; word.doc 0,992 ≥ 0,76 (page la plus basse 0,991) ; word.odt 0,992 ≥ 0,76 (page la plus basse 0,990).

### Corpus (word.fodt converti par LibreOffice)

| fichier | pages | SSIM par page | moyenne | plus basse | éléments par page | conversion (ms) | dépôt → onglet prêt (ms) | dépôt → boîte (ms) | Importer → prêt (ms) | conversion + dépôt → prêt (ms) |
|---|---|---|---|---|---|---|---|---|---|---|
| word.docx | 2 | 0,993 ; 0,990 | 0,992 | 0,990 | 10 ; 24 | 1018 | 1906 | 1095 | 777 | 1906 |
| word.doc | 2 | 0,993 ; 0,991 | 0,992 | 0,991 | 12 ; 26 | 819 | 1717 | 910 | 776 | 1717 |
| word.odt | 2 | 0,994 ; 0,990 | 0,992 | 0,990 | 10 ; 24 | 917 | 1810 | 998 | 779 | 1810 |

S1 sur word.docx : titre réécrit, image glissée de 288.8 (attendu 288.6) en 1702 ms, enregistré puis rouvert.

### Fichiers en argument (sans seuil)

| fichier | pages | SSIM par page | moyenne | plus basse | éléments par page | conversion (ms) | dépôt → onglet prêt (ms) | dépôt → boîte (ms) | Importer → prêt (ms) | conversion + dépôt → prêt (ms) |
|---|---|---|---|---|---|---|---|---|---|---|
| 22EasyStepstoGetGoing-2.docx | 28 | 0,956 ; 0,848 ; 0,970 ; 0,909 ; 0,970 ; 0,940 ; 0,974 ; 0,997 ; 0,891 ; 0,955 ; 0,945 ; 0,981 ; 0,905 ; 0,896 ; 0,998 ; 0,998 ; 0,935 ; 0,962 ; 0,950 ; 1,000 ; 0,950 ; 0,894 ; 0,977 ; 0,936 ; 0,902 ; 0,982 ; 0,997 ; 0,914 | 0,948 | 0,848 | 53 ; 25 ; 39 ; 53 ; 38 ; 28 ; 18 ; 10 ; 78 ; 37 ; 44 ; 20 ; 36 ; 40 ; 26 ; 18 ; 28 ; 32 ; 24 ; 4 ; 25 ; 44 ; 24 ; 64 ; 40 ; 13 ; 25 ; 36 | 1522 | 3880 | 2107 | 1740 | 3880 |
| poi-chartex.docx | 3 | 0,993 ; 0,967 ; 0,994 | 0,985 | 0,967 | 71 ; 20 ; 36 | 1418 | 2708 | 1690 | 964 | 2708 |
| poi-bug65649.docx | 178 | dépasse 10 min dans l'essai (deux imports et 356 prises) | — | — | — | — | — | — | — | — |

Un fichier par lancement (`flock … timeout 600 nice -n 19`, sans `--rapport`, relevé recopié de la ligne `ok — S2`). `poi-bug65649.docx` n'est pas rejoué : 178 pages une fois converti, l'essai dépasse 10 min ; son temps CLI est dans la section avant d'origine. Les lignes du corpus (word.*) sont répétées à chaque lancement, seule celle du fichier d'argument est recopiée.

### Mesures pdf-extraction et pdf-pose (ms)

- word.docx : pdf-extraction p1 77, pdf-extraction p2 20, pdf-pose p1 5, pdf-pose p2 4
- word.doc : pdf-extraction p1 76, pdf-extraction p2 20, pdf-pose p1 6, pdf-pose p2 3
- word.odt : pdf-extraction p1 73, pdf-extraction p2 19, pdf-pose p1 5, pdf-pose p2 3

### Tailles

- Module Wasm principal : 1481302 o.
- Module formats : 2810364 o.
<!-- /apres -->

<!-- wasm -->
<!-- /wasm -->

<!-- coque -->
<!-- /coque -->
