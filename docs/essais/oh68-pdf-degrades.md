# OH68 — mesures

## Avant

Base : `4f597187` (application construite par `dist-avant.sh` dans `~/.cache/tmp/oh68-dist-avant`, réutilisée en T20) ; tête mesurée : `5b5875f6` (identique à la base pour le code de l'application). Date : 2026-11-30. Charge (`/proc/loadavg`, 1 min) au moment des mesures de temps : 2.38 à 5,2 selon les passes ; `avant` = `après` partout (même code), les écarts de temps sont du bruit.

### SSIM, perte, éléments, temps (méthode étirée, abandonnée)

**Chiffres d'avant le changement de méthode (T15b) : méthode étirée, abandonnée.** Sur une page portrait, la capture ne couvrait que le haut de la page (2660×2704 contre 2660×3762 pour pdf.js) et `compare()` l'étirait à la hauteur de la référence : l'image était décalée, le SSIM sous-estimé. Ces tableaux restent pour la trace ; ils ne se comparent pas à ceux du § Après. (Ici `avant` = `après` : même code.)

| fichier | page | SSIM avant | SSIM après | perte avant | perte après | éléments | tableaux | extraction ms | pose ms |
|---|---|---|---|---|---|---|---|---|---|
| oh68-corpus/degrades.pdf | 1 | 0.8286 | 0.8286 | 0.5283 | 0.5283 | 2 → 2 | — | 17 → 17 | 21 → 21 |
| oh68-corpus/degrades.pdf | 2 | 0.8645 | 0.8645 | 0.2483 | 0.2483 | 1 → 1 | — | 4 → 4 | 1 → 1 |
| oh68-corpus/degrades.pdf | 3 | 0.9623 | 0.9623 | 0.3687 | 0.3687 | 1 → 1 | — | 11 → 11 | 18 → 10 |
| oh68-corpus/degrades.pdf | 4 | 0.9724 | 0.9724 | 1.0000 | 1.0000 | 0 → 0 | — | 1503 → 1503 | 0 → 0 |
| oh68-corpus/degrades.pdf | moyenne | 0.9069 | 0.9069 | 0.5363 | 0.5363 | | | | |
| lo/diapo-fond-degrade.pdf | 1 | 0.9644 | 0.9644 | 0.0043 | 0.0043 | 268 → 268 | — | 51 → 50 | 99 → 98 |
| lo/diapo-fond-degrade.pdf | moyenne | 0.9644 | 0.9644 | 0.0043 | 0.0043 | | | | |
| chrome/diapo-fond-degrade.pdf | 1 | 0.0607 | 0.0607 | 0.1211 | 0.1211 | 3 → 3 | — | 22 → 22 | 23 → 23 |
| chrome/diapo-fond-degrade.pdf | moyenne | 0.0607 | 0.0607 | 0.1211 | 0.1211 | | | | |
| chrome/forme-motif.pdf | 1 | 0.8509 | 0.8509 | 0.2857 | 0.2857 | 2 → 2 | — | 22 → 21 | 21 → 21 |
| chrome/forme-motif.pdf | moyenne | 0.8509 | 0.8509 | 0.2857 | 0.2857 | | | | |
| lo/forme-motif.pdf | 1 | 0.9291 | 0.9291 | 0.1883 | 0.1883 | 239 → 239 | — | 34 → 33 | 739 → 561 |
| lo/forme-motif.pdf | moyenne | 0.9291 | 0.9291 | 0.1883 | 0.1883 | | | | |
| lo/image-cercle.pdf | 1 | 0.9390 | 0.9390 | 0.1421 | 0.1421 | 3 → 3 | — | 23 → 23 | 80 → 86 |
| lo/image-cercle.pdf | moyenne | 0.9390 | 0.9390 | 0.1421 | 0.1421 | | | | |
| lo/logo-detourage.pdf | 1 | 0.9374 | 0.9374 | 0.1934 | 0.1934 | 3 → 3 | — | 23 → 26 | 48 → 80 |
| lo/logo-detourage.pdf | moyenne | 0.9374 | 0.9374 | 0.1934 | 0.1934 | | | | |
| chrome/image-cercle.pdf | 1 | 0.9457 | 0.9457 | 0.3981 | 0.3981 | 2 → 2 | — | 32 → 23 | 36 → 79 |
| chrome/image-cercle.pdf | moyenne | 0.9457 | 0.9457 | 0.3981 | 0.3981 | | | | |
| chrome/logo-detourage.pdf | 1 | 0.9454 | 0.9454 | 0.4439 | 0.4439 | 2 → 2 | — | 22 → 21 | 86 → 82 |
| chrome/logo-detourage.pdf | moyenne | 0.9454 | 0.9454 | 0.4439 | 0.4439 | | | | |

Neuf PDF sur neuf mesurés (`OH68 SSIM : OK` pour chacun, un `timeout 300` par fichier ; charge 3,1 à 3,7 selon le fichier ; `avant` = `après` partout, même code : les écarts de temps sont du bruit). Application « après » reconstruite (`vite build`) après la fusion de `main`.

**Cause du blocage (T2b), prouvée** : `lo/forme-motif`, `lo/image-cercle`, `lo/logo-detourage`, `chrome/image-cercle`, `chrome/logo-detourage` n'ont aucun texte visible et au moins une image ; `readEditablePdf` les classe « scan » (D18, `apps/web/src/app/pdf-editable.ts:127`, `scanned()` l. 108) et les ouvre en mode page par `readPdfFile` avec l'avis « Ce PDF est une image scannée… ». Ce chemin n'écrit ni `pdf-extraction` ni `pdf-pose` (journal : onglet ouvert, `performance` sans aucune mesure après 60 s, `data-elements` 0, avis affiché). Ce n'est donc pas une page sans élément (`degrades.pdf` p. 4 pose bien, à 0 ms) ni une panne de l'application : le script attendait des mesures qui n'existent pas. Correction dans le script seulement (`scripts/essais/attente-pdf.mjs`, `waitImported` : fin sur toutes les pages posées ou sur l'avis de scan). Décision de l'orchestrateur : la règle « scan » reste telle quelle (hors périmètre) ; c'est le corpus qui doit ressembler à un vrai document. Les cinq fabriques (`oh68-corpus.py`, `oh68-chrome.mjs`) portent donc un **titre en texte visible** (« Forme à motif », « Image en cercle », « Logo détouré ») : sans lui, la page n'a qu'une image, l'import modifiable la classe « scan » et la mesure n'a ni `pdf-extraction` ni `pdf-pose`. Corpus régénéré ; mesure « avant » refaite sur les neuf : les neuf prennent la voie modifiable (temps `pdf-pose` présents, aucun avis de scan, éléments ≥ 1). `pdfDegrades` n'est pas touché : sa page 1 porte déjà du texte, le fichier n'est pas un scan. Les lignes SSIM des cinq fichiers ont changé avec le contenu (titre ajouté).

## Après

Date : 2026-11-30. **La méthode change à partir d'ici** : la fenêtre de capture passe de 1400×1500 à 1400×2400, la page portrait est prise en entier, et `compare()` (via `checkRatio`, `scripts/essais/ssim.mjs`) refuse de comparer deux images dont le rapport hauteur/largeur diffère de plus de 1 % au lieu de les étirer en silence. Ici `avant` = application de la base `4f597187` (`~/.cache/tmp/oh68-dist-avant`), `après` = tête (`apps/web/dist` reconstruit par `vite build`). Un `timeout 300` par fichier, charge (`/proc/loadavg`, 1 min) 4,1 à 5,8 selon le fichier.

### Mesure finale (T20, tête `93cdd299`, `vite build` frais)

Neuf PDF, un `timeout 300` par fichier, charge (`/proc/loadavg`, 1 min) 4,0 à 4,5. Verdict du script : `OK` pour six fichiers, `ÉCHEC` sur la seule perte pour trois (explications sous le tableau). **Aucun SSIM après n'est sous le SSIM avant**, ni par page ni en moyenne par fichier. Écarts de temps : bruit de charge (le temps de pose `après` pose plus d'éléments dessinés).

| fichier | page | SSIM avant | SSIM après | perte avant | perte après | éléments | tableaux | extraction ms | pose ms |
|---|---|---|---|---|---|---|---|---|---|
| oh68-corpus/degrades.pdf | 1 | 0.8864 | 0.9944 | 0.3541 | 0.0019 | 2 → 3 | — | 17 → 21 | 21 → 28 |
| oh68-corpus/degrades.pdf | 2 | 0.9018 | 0.9999 | 0.0000 | 0.0109 | 1 → 1 | — | 4 → 5 | 1 → 28 |
| oh68-corpus/degrades.pdf | 3 | 0.9854 | 0.9999 | 0.0000 | 0.0000 | 1 → 1 | — | 12 → 59 | 15 → 2 |
| oh68-corpus/degrades.pdf | 4 | 0.9724 | 0.9724 | 1.0000 | 1.0000 | 0 → 0 | — | 1503 → 1503 | 0 → 0 |
| oh68-corpus/degrades.pdf | moyenne | 0.9365 | 0.9917 | 0.3385 | 0.2532 | | | | |
| lo/diapo-fond-degrade.pdf | 1 | 0.9644 | 0.9924 | 0.0043 | 0.0000 | 268 → 4 | — | 55 → 120 | 98 → 161 |
| lo/diapo-fond-degrade.pdf | moyenne | 0.9644 | 0.9924 | 0.0043 | 0.0000 | | | | |
| lo/forme-motif.pdf | 1 | 0.9790 | 0.9988 | 0.0000 | 0.0000 | 239 → 239 | — | 33 → 79 | 1206 → 864 |
| lo/forme-motif.pdf | moyenne | 0.9790 | 0.9988 | 0.0000 | 0.0000 | | | | |
| lo/image-cercle.pdf | 1 | 0.9848 | 0.9988 | 0.0000 | 0.0000 | 3 → 3 | — | 24 → 83 | 61 → 135 |
| lo/image-cercle.pdf | moyenne | 0.9848 | 0.9988 | 0.0000 | 0.0000 | | | | |
| lo/logo-detourage.pdf | 1 | 0.9929 | 0.9988 | 0.0000 | 0.0000 | 3 → 3 | — | 22 → 72 | 110 → 121 |
| lo/logo-detourage.pdf | moyenne | 0.9929 | 0.9988 | 0.0000 | 0.0000 | | | | |
| chrome/diapo-fond-degrade.pdf | 1 | 0.0384 | 0.9931 | 0.0936 | 0.0003 | 3 → 3 | — | 23 → 31 | 26 → 132 |
| chrome/diapo-fond-degrade.pdf | moyenne | 0.0384 | 0.9931 | 0.0936 | 0.0003 | | | | |
| chrome/forme-motif.pdf | 1 | 0.9034 | 0.9981 | 0.0035 | 0.0035 | 2 → 2 | — | 20 → 26 | 22 → 61 |
| chrome/forme-motif.pdf | moyenne | 0.9034 | 0.9981 | 0.0035 | 0.0035 | | | | |
| chrome/image-cercle.pdf | 1 | 0.9832 | 0.9980 | 0.0059 | 0.0064 | 2 → 2 | — | 22 → 77 | 61 → 71 |
| chrome/image-cercle.pdf | moyenne | 0.9832 | 0.9980 | 0.0059 | 0.0064 | | | | |
| chrome/logo-detourage.pdf | 1 | 0.9917 | 0.9980 | 0.0052 | 0.0052 | 2 → 2 | — | 21 → 83 | 144 → 84 |
| chrome/logo-detourage.pdf | moyenne | 0.9917 | 0.9980 | 0.0052 | 0.0052 | | | | |

Pertes qui montent (explications) :
- `degrades.pdf` p. 2 : 0,0000 → 0,0109. L'avant posait un aplat plein sur la zone du motif (aucune zone vide, donc aucun pixel « perdu ») ; l'après pose les carrés du motif et laisse l'espace entre eux, que le critère de perte compte comme vide. SSIM 0,9018 → 0,9999.
- `lo/image-cercle.pdf` : 0,0000 → 0,0000 affiché, une dizaine de pixels de bord du masque circulaire perdus (l'avant dessinait le carré entier).
- `chrome/image-cercle.pdf` : 0,0059 → 0,0064 : la capture de l'application est plus haute d'un pixel que la référence (3444 contre 3443), décalage d'un pixel de la mesure, +4 pixels perdus.
- `degrades.pdf` p. 4 : SSIM identique, perte 1,0000 des deux côtés (image non rendue par l'avant comme par l'après).

Captures 2x avant/après : `docs/design/captures/imports-pdf-degrades/`.

Mesure intermédiaire (avant les corrections de fin de T15) :

| fichier | page | SSIM avant | SSIM après | perte avant | perte après | éléments | tableaux | extraction ms | pose ms |
|---|---|---|---|---|---|---|---|---|---|
| oh68-corpus/degrades.pdf | 1 | 0.8864 | 0.9944 | 0.3541 | 0.0019 | 2 → 3 | — | 24 → 26 | 23 → 34 |
| oh68-corpus/degrades.pdf | 2 | 0.9018 | 0.9515 | 0.0000 | 0.0000 | 1 → 1 | — | 6 → 6 | 1 → 1 |
| oh68-corpus/degrades.pdf | 3 | 0.9854 | 0.9999 | 0.0000 | 0.0000 | 1 → 1 | — | 24 → 82 | 53 → 46 |
| oh68-corpus/degrades.pdf | 4 | 0.9724 | 0.9724 | 1.0000 | 1.0000 | 0 → 0 | — | 1507 → 1504 | 0 → 0 |
| oh68-corpus/degrades.pdf | moyenne | 0.9365 | 0.9796 | 0.3385 | 0.2505 | | | | |
| lo/diapo-fond-degrade.pdf | 1 | 0.9644 | 0.9924 | 0.0043 | 0.0000 | 268 → 4 | — | 56 → 120 | 122 → 97 |
| lo/diapo-fond-degrade.pdf | moyenne | 0.9644 | 0.9924 | 0.0043 | 0.0000 | | | | |
| lo/forme-motif.pdf | 1 | 0.9790 | 0.9988 | 0.0000 | 0.0000 | 239 → 239 | — | 38 → 93 | 1272 → 1382 |
| lo/forme-motif.pdf | moyenne | 0.9790 | 0.9988 | 0.0000 | 0.0000 | | | | |
| lo/image-cercle.pdf | 1 | 0.9848 | 0.9988 | 0.0000 | 0.0000 | 3 → 3 | — | 25 → 89 | 75 → 50 |
| lo/image-cercle.pdf | moyenne | 0.9848 | 0.9988 | 0.0000 | 0.0000 | | | | |
| lo/logo-detourage.pdf | 1 | 0.9929 | 0.9988 | 0.0000 | 0.0000 | 3 → 3 | — | 26 → 84 | 61 → 151 |
| lo/logo-detourage.pdf | moyenne | 0.9929 | 0.9988 | 0.0000 | 0.0000 | | | | |
| chrome/diapo-fond-degrade.pdf | 1 | 0.0384 | 0.9931 | 0.0936 | 0.0003 | 3 → 3 | — | 24 → 35 | 24 → 91 |
| chrome/diapo-fond-degrade.pdf | moyenne | 0.0384 | 0.9931 | 0.0936 | 0.0003 | | | | |
| chrome/forme-motif.pdf | 1 | 0.9034 | 0.9034 | 0.0035 | 0.0035 | 2 → 2 | — | 21 → 24 | 31 → 22 |
| chrome/forme-motif.pdf | moyenne | 0.9034 | 0.9034 | 0.0035 | 0.0035 | | | | |
| chrome/image-cercle.pdf | 1 | 0.9832 | 0.9980 | 0.0059 | 0.0064 | 2 → 2 | — | 25 → 82 | 76 → 84 |
| chrome/image-cercle.pdf | moyenne | 0.9832 | 0.9980 | 0.0059 | 0.0064 | | | | |
| chrome/logo-detourage.pdf | 1 | 0.9917 | 0.9980 | 0.0052 | 0.0052 | 2 → 2 | — | 26 → 84 | 74 → 135 |
| chrome/logo-detourage.pdf | moyenne | 0.9917 | 0.9980 | 0.0052 | 0.0052 | | | | |

Lignes de `degrades.pdf`, `lo/image-cercle`, `lo/logo-detourage`, `chrome/image-cercle`, `chrome/logo-detourage` remesurées en fin de T15 (tête `04fb8356` : alpha de bord par couverture, cercles aplatis retracés fins), charge 5,5 à 7,8. Verdict de cette remesure : `OK` pour `degrades.pdf`, `lo/logo-detourage`, `chrome/logo-detourage` ; `ÉCHEC` sur la seule perte pour `lo/image-cercle` (11 pixels de bord perdus, 0,00007, affichée 0,0000 ; l'avant dessinait le carré entier) et `chrome/image-cercle` (0,0059 → 0,0064 : capture de l'application plus haute d'un pixel que la référence, 2660×3444 contre 2660×3443, contenu remonté jusqu'à 0,36 px à la réduction ; capture rognée à la hauteur de la référence : 369 → 373 pixels perdus, +4). Aucun SSIM après sous l'avant.

Verdict du script par fichier (mesure précédente) : `OK` pour `lo/diapo-fond-degrade`, `lo/forme-motif`, `lo/logo-detourage`, `chrome/diapo-fond-degrade`, `chrome/forme-motif`, `chrome/logo-detourage` ; `ÉCHEC` sur le seul critère « perte après > perte avant » pour `degrades.pdf` p. 3 (0,0000 → 0,0006), `lo/image-cercle` (0,0000 → 0,0003), `chrome/image-cercle` (0,0059 → 0,0071). Aucun SSIM après n'est sous le SSIM avant. `degrades.pdf` p. 4 : SSIM identique et perte 1,0000 des deux côtés (image non rendue par l'application de la base comme de la tête).

### Modules Wasm (application construite, après `wasm-opt -Oz`)

| module | taille (o) |
|---|---|
| principal `roomboard_wasm_bg.wasm` (dist) | 1509717 |
| formats `roomboard_formats_wasm_bg.wasm` (dist) | 2810455 |
| Worker d'extraction PDF | 50749 |

Mesure `wasm.sh` (`main` du jour 537dee06 fusionné pour la mesure, fusion défaite ensuite pour garder la base 4f597187 de `dist-avant`) : `PRINCIPAL 1518204 MARGE 54660` (marge sur le plafond 1 572 864 ; chemin `wasm-opt` du script remplacé par `/home/adminjd/.cache/tmp/oh68-clone/node_modules/.bin/wasm-opt`, hors dépôt). Marge ≥ 40 960 : pas d'arrêt D34.

### Relevé d'opérateurs (H19, H22)

| fichier | page | remplissages | traits | endPath | clip | eoClip | shadingFill | setFillColorN | images |
|---|---|---|---|---|---|---|---|---|---|
| oh68-corpus/degrades.pdf | 1 | 1 | 0 | 1 | 1 | 0 | 1 | Shading 1 | 0 |
| oh68-corpus/degrades.pdf | 2 | 1 | 0 | 0 | 0 | 0 | 0 | TilingPattern 1 | 0 |
| oh68-corpus/degrades.pdf | 3 | 0 | 0 | 1 | 1 | 0 | 0 | — | 1 |
| oh68-corpus/degrades.pdf | 4 | 0 | 0 | 1 | 0 | 1 | 0 | — | 1 |
| chrome/diapo-fond-degrade.pdf | 1 | 3 | 0 | 3 | 2 | 1 | 0 | trait Shading 3, Shading 3 | 0 |
| chrome/forme-motif.pdf | 1 | 1 | 0 | 1 | 0 | 1 | 0 | trait TilingPattern 1, TilingPattern 1 | 0 |
| chrome/image-cercle.pdf | 1 | 0 | 0 | 1 | 1 | 0 | 0 | — | 1 |
| chrome/logo-detourage.pdf | 1 | 0 | 0 | 2 | 1 | 1 | 0 | — | 1 |
| lo/diapo-fond-degrade.pdf | 1 | 270 | 1 | 5 | 0 | 5 | 0 | — | 0 |
| lo/forme-motif.pdf | 1 | 1 | 0 | 2 | 0 | 2 | 0 | — | 237 |
| lo/image-cercle.pdf | 1 | 1 | 0 | 2 | 0 | 2 | 0 | — | 1 |
| lo/logo-detourage.pdf | 1 | 1 | 0 | 2 | 0 | 2 | 0 | — | 1 |

**H22** : oui. `lo/diapo-fond-degrade.pdf` : 270 remplissages, 0 `shadingFill`, aucun motif ; 5 `eoClip` : le fond est un empilement de bandes unies sous des détourages. `chrome/diapo-fond-degrade.pdf` : dégradés natifs (`setFillColorN` « Shading » × 3, trait aussi), 2 `clip` + 1 `eoClip`.

**H19** : mêmes opérations (`oh68-ops.mjs --h19` sur les 9 PDF : `fnArray` identique page par page avec `PDF_OBJECTS_OPTIONS` et avec les options de `loadPdfjs`). Ligne produite : `H19 : mêmes opérations`.
