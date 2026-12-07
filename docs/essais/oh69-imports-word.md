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
## Tailles Wasm

| module | avant (base 5d664c32) | après (tête intégrée, `verifier.sh` de T11) | plafond | marge |
|---|---|---|---|---|
| principal | 1 473 761 o | 1 481 302 o | 1 572 864 o | 91 562 o |
| formats | 2 809 543 o | 2 810 364 o | | |

L'écart vient de `main` intégré (OG91, OH29) : aucun fichier des crates du Wasm n'est changé par ce chantier. `git diff origin/main..HEAD -- crates/roomboard-core crates/roomboard-wasm crates/roomboard-formats crates/roomboard-formats-wasm` est vide (vérifié le 2026-11-29 sur la tête 2a6ce81e).
<!-- /wasm -->

<!-- coque -->
## Coque (Broadway)

Joué dans la coque (Broadway), au deuxième essai. S2 est joué par coque simulée. Les captures sont à l'échelle 1x de Broadway : Chromium `devicePixelRatio` 1, fenêtre agrandie à 1400 × 1000.

Build : binaire debug (`--features tauri/custom-protocol`, sans `tauri build` ni `--release`). Essai 1 sur la tête 32bea6f3 (`Finished` en 3 min 22, pic RSS 1 140 236 Ko). Essai 2 sur le binaire reconstruit à 12:56 avec 92769843 et fb63efbc.

### Essai 1 (12:45 à 12:52) : écart

- Démarrage : `SIGSEGV` dans `XCloseDisplay`. Dans `capture.rs:364`, `(!d.is_null()).then_some(Conn { x, d })` construit `Conn` même quand `XOpenDisplay` rend NULL (aucun X11 sous Broadway). Son `Drop` appelle alors `XCloseDisplay(NULL)`. L'appel vient de `annotation_support` (`main.rs:360`), au chargement de la page. Contournement hors dépôt : shim `x11nul.so`. Corrigé par 92769843.
- ☰ → Importer → `word.docx` : avis « Import impossible (word.docx) : la conversion en PDF a échoué » ; `coque.log` : `convert_office : not-granted`. `convert_granted` exigeait un chemin accordé ; un chemin choisi dans la boîte restait seulement dans la portée `fs`. Corrigé par fb63efbc (patron de `link_media`).

### Essai 2 (12:58 à 13:08) : réussi, avec une réserve sur Writer

- Démarrage sans `x11nul.so` (shim DPI 96 seul) : conforme, la coque tient.
- Profil « Par défaut » choisi (☰ absent du profil « Simple » de la VM), puis remis à « Simple » à la fin.
- ☰ → Importer → boîte GTK « Open File » (filtre « Images, vidéos, sons, 3D, PDF, Office, tableaux et documents RoomBoard ») → Ctrl+L → `/home/adminjd/.cache/tmp/oh69-corpus/word.docx` → Entrée : conforme. La boîte « Comment importer ce document ? » s'ouvre, avec `word.docx` et le choix « Pouvoir modifier le texte et les images » coché par défaut. Capture `coque-boite-document.png`.
- Importer (modifiable) : conforme. Onglet `word.roomboard`, 1 / 2, titre « La cellule, unité du vivant », paragraphe, rectangle bleu, « Ce que fait une cellule ».
- Outil Texte, clic sur le titre, Fin, ` MODIFIE`, Échap : conforme. Le titre devient « La cellule, unité du vivant MODIFIE » et le document est marqué modifié (« • word.roomboard »). Réserve : `MODIFIE` passe à la ligne (boîte de largeur fixe) et chevauche la première ligne du paragraphe. Capture `coque-docx-modifiable.png`.
- `word.doc` en modifiable : conforme. Boîte « Comment importer ce document ? » avec `word.doc`, puis un nouvel onglet `word.roomboard` (1 / 2) : titre, paragraphe, rectangle et intertitre vus.
- `word.odt` en modifiable : conforme. Boîte avec `word.odt`, puis un nouvel onglet aux mêmes éléments.
- `word.docx` en « Garder la page telle quelle » : conforme. La page arrive en image fidèle (positions légèrement décalées du rendu modifiable).
- ☰ → « Modifier dans l'application d'origine » : en partie conforme. La coque lance `oosplash --writer` / `soffice.bin --writer file:///home/adminjd/.cache/org.roomboard.app/originaux/3900752-0/word.docx` (copie de l'original). La fenêtre de Writer n'apparaît pas sous Broadway : Writer n'est pas client de `broadwayd` (seule connexion : D-Bus). Il n'y a donc rien à fermer par ✕. La réimportation après modification n'a pas été jouée.
- Fermeture par ✕ : question « Le document a des modifications non enregistrées. Les abandonner ? » → Yes → la coque sort. Cinq onglets étaient vus avant la fermeture.

Réutilisation : `convert_granted` appelé (coque réelle).

Charge pendant l'essai 2 : 6,9 au lancement, 1,8 à l'arrêt.

Commandes servies :

```bash
cd ~/.cache/tmp/oh69-broadway
nice -n 19 broadwayd :5 > broadwayd.log 2>&1 &
GDK_BACKEND=broadway BROADWAY_DISPLAY=:5 LD_PRELOAD=$PWD/dpi96.so \
  nice -n 19 ~/.cache/tmp/oh69-coque-target/debug/roomboard-desktop > coque.log 2>&1 &
nice -n 19 node suite.mjs derniere.png clic:44,81 clic:110,249 …   # pilote Playwright du client http://127.0.0.1:8085/
```

Arrêt : fenêtre fermée par son ✕, puis `broadwayd` arrêté par son PID. Writer reste vivant (PID 3920310 `oosplash`, 3920332 `soffice.bin`) : la coque l'a détaché (parent 1), et la garde `garde-arret` refuse de l'arrêter (« parent disparu, propriétaire inconnu »). Il vient pourtant de l'essai : son chemin contient `3900752`, le PID de la coque, et aucun `soffice` ne tournait avant l'essai. Son arrêt est laissé à l'orchestrateur ou au pilote.
<!-- /coque -->

<!-- ok17 -->
## OK17 : lot RTF (base cf0dfa68 + OK17, mesure sur l'arbre de travail du commit de6d9a4f, 2026-12-07, coque simulée, vrai LibreOffice, `--libreoffice --captures`)

Le `.rtf` entre par la voie de `.docx`, `.doc` et `.odt` : conversion en PDF par LibreOffice (ou Word par COM sous Windows), puis lecture modifiable. Aucun lecteur nouveau, aucune dépendance. Corpus : `word.fodt` d'OH69 converti en `word.rtf` par `soffice --convert-to rtf` (titres, gras, couleurs, liste numérotée, image). Fichier écrit par Word : `~/.cache/tmp/OK17-annexe/word.rtf` n'a pas été déposé, donc non mesuré (reste).

| fichier | pages | SSIM par page | moyenne | plus basse | éléments par page | conversion (ms) | dépôt → onglet prêt (ms) | dépôt → boîte (ms) | Importer → prêt (ms) | conversion + dépôt → prêt (ms) |
|---|---|---|---|---|---|---|---|---|---|---|
| word.rtf | 2 | 0,931 ; 0,995 | 0,963 | 0,931 | 10 ; 5 | 819 | 1903 | 908 | 955 | 1903 |

Seuil d'OH69 : 0,963 ≥ 0,76. Un texte et une image modifiables dans le fichier enregistré ; aucun fond `pdf-page` en mode modifiable. Mesures sur la même passe : word.docx 0,994, word.doc 0,994, word.odt 0,995. La page 1 du RTF est plus basse que celle du docx (0,931 contre 0,993) ; cause non cherchée, elle reste loin du seuil. Capture : `docs/design/captures/imports-word/rtf-modifiable.png`.

### Défauts de `craft-rtf` relevés par OH36, sur cette voie

C'est LibreOffice qui lit le RTF, pas `craft-rtf` : les trois défauts ne se reproduisent pas sur le corpus (capture).
- Titres sans gras ni bonne taille : non vu. Le titre est en gras et plus grand que le titre 2 (vert).
- Listes renumérotées : non vu. La liste garde 1, 2, 3, 4.
- Image d'une forme ignorée : non mesuré. Le corpus a une image ancrée, pas une forme remplie d'une image.

### Tailles Wasm

Aucun fichier des crates Wasm n'est touché. Avant et après : principal 1 504 687 o, formats 3 036 853 o (construits aux étapes de `verifier.sh`, sur la base `cf0dfa68` ; `git diff origin/main -- crates/roomboard-core crates/roomboard-formats crates/roomboard-wasm crates/roomboard-formats-wasm` est vide).
<!-- /ok17 -->
