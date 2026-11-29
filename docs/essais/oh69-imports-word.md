# OH69 — Documents Word modifiables dans la coque : mesures

Relevés par `node scripts/essais/oh69-imports-word-navigateur.mjs --libreoffice [--avant] --rapport`, joués par coque simulée (`scripts/essais/coque-simulee.mjs`, D30) : Chromium headless, CSP de la coque, conversion par le vrai `roomboard-office`. SSIM : la page en « Pouvoir modifier le texte et les images » contre la même page en « Garder la page telle quelle » (PDF de LibreOffice dessiné par pdf.js), même caméra « Ajuster la page », îlots masqués, prise 2x réduite à 960 de large (D26). Seuil : moyenne ≥ 0,76 par fichier du corpus (D27). Les sections « Tailles Wasm » et « Coque » sont écrites à la main (D31).

<!-- avant -->
## Mesure avant (sha 32bea6f3, 2026-11-29, charge sur 5 min 5.4, dist `/home/adminjd/.cache/tmp/oh69-clone/apps/web/dist`)

Joué par coque simulée. Avant : le PDF converti par roomboard-office est déposé (voie du PDF modifiable d'OG99, boîte « Comment importer ce PDF ? »).

Avant, « dépôt → onglet prêt » ne contient pas la conversion (le PDF déposé est déjà converti) ; « conversion + dépôt → prêt » l'y ajoute, comparable à l'après.

Corpus : word.docx 0,978 ≥ 0,76 (page la plus basse 0,976) ; word.doc 0,978 ≥ 0,76 (page la plus basse 0,978) ; word.odt 0,978 ≥ 0,76 (page la plus basse 0,976).

### Corpus (word.fodt converti par LibreOffice)

| fichier | pages | SSIM par page | moyenne | plus basse | éléments par page | conversion (ms) | dépôt → onglet prêt (ms) | dépôt → boîte (ms) | Importer → prêt (ms) | conversion + dépôt → prêt (ms) |
|---|---|---|---|---|---|---|---|---|---|---|
| word.docx | 2 | 0,980 ; 0,976 | 0,978 | 0,976 | 10 ; 24 | 1194 | 998 | 44 | 899 | 2192 |
| word.doc | 2 | 0,979 ; 0,978 | 0,978 | 0,978 | 12 ; 26 | 823 | 1242 | 98 | 1077 | 2065 |
| word.odt | 2 | 0,981 ; 0,976 | 0,978 | 0,976 | 10 ; 24 | 1093 | 1047 | 52 | 912 | 2140 |

Le Word dans la coque aujourd'hui (`state` de la CLI, sans `--pdf`) : word.docx : 0 élément modifiable, fonds pdf-page ; word.doc : 0 élément modifiable, fonds pdf-page ; word.odt : 0 élément modifiable, fonds pdf-page (SSIM contre sa propre référence : 1 par construction, non écrit).

### Fichiers en argument (sans seuil)

| fichier | pages | SSIM par page | moyenne | plus basse | éléments par page | conversion (ms) | dépôt → onglet prêt (ms) | dépôt → boîte (ms) | Importer → prêt (ms) | conversion + dépôt → prêt (ms) |
|---|---|---|---|---|---|---|---|---|---|---|
| 22EasyStepstoGetGoing-2.docx | 28 | 0,956 ; 0,830 ; 0,970 ; 0,909 ; 0,970 ; 0,940 ; 0,974 ; 0,997 ; 0,891 ; 0,955 ; 0,945 ; 0,981 ; 0,905 ; 0,896 ; 0,998 ; 0,998 ; 0,935 ; 0,962 ; 0,950 ; 1,000 ; 0,950 ; 0,894 ; 0,977 ; 0,936 ; 0,902 ; 0,982 ; 0,997 ; 0,914 | 0,947 | 0,830 | 53 ; 25 ; 39 ; 53 ; 38 ; 28 ; 18 ; 10 ; 78 ; 37 ; 44 ; 20 ; 36 ; 40 ; 26 ; 18 ; 28 ; 32 ; 24 ; 4 ; 25 ; 44 ; 24 ; 64 ; 40 ; 13 ; 25 ; 36 | 1558 | 2184 | 144 | 1987 | 3742 |
| poi-chartex.docx | 3 | 0,993 ; 0,967 ; 0,994 | 0,985 | 0,967 | 71 ; 20 ; 36 | 1686 | 1259 | 150 | 1060 | 2945 |
| poi-bug65649.docx | 178 | dépasse 10 min dans l'essai (deux imports et 356 prises) | — | — | — | — | — | — | — | — |

Un fichier par lancement (`flock … timeout 600 nice -n 19`, sans `--rapport`, relevé recopié de la ligne `ok — S2`). `poi-bug65649.docx` n'est pas figé, il est long : 178 pages A4 une fois converti ; l'essai fait deux imports et 356 prises et dépasse 10 min (arrêté à 600 s pendant l'import modifiable, après les 178 prises en mode page). Mesure d'après, non d'avant : la CLI (`convert … --pdf editable`, conversion LibreOffice comprise, code produit de 32bea6f3) l'importe en modifiable en 28,8 s, 178 pages, aucun avis, pic 452 Mo (charge 5,5).

### Mesures pdf-extraction et pdf-pose (ms)

- word.docx : pdf-extraction p1 75, pdf-extraction p2 22, pdf-pose p1 42, pdf-pose p2 14
- word.doc : pdf-extraction p1 119, pdf-extraction p2 30, pdf-pose p1 24, pdf-pose p2 31
- word.odt : pdf-extraction p1 116, pdf-extraction p2 27, pdf-pose p1 18, pdf-pose p2 5

### Coque aujourd'hui

Un Word s'ouvre en fond figé : 0 élément modifiable, et sa page est identique au rendu LibreOffice par construction (cadrage, prémisse 6) ; la mesure avant utile est donc celle de la voie OG99 sur le PDF converti, relevée ci-dessus. La voie PDF mesurée est intacte depuis la base : `git diff 5d664c32..HEAD -- apps/web/src/app/pdf-editable.ts apps/web/src/app/pdf-board.ts apps/web/src/platform/pdf-*` est vide. OG93 rejoué : `| History_Romans_Mosaics.notebook | 0.830 |`.

### Tailles

- Module Wasm principal : 1473761 o.
- Module formats : 2809543 o.
<!-- /avant -->

<!-- apres -->
<!-- /apres -->

<!-- wasm -->
<!-- /wasm -->

<!-- coque -->
<!-- /coque -->
