# OH68 — mesures

## Avant

Base : `4f597187` (application construite par `dist-avant.sh` dans `~/.cache/tmp/oh68-dist-avant`, réutilisée en T20) ; tête mesurée : `5b5875f6` (identique à la base pour le code de l'application). Date : 2026-11-30. Charge (`/proc/loadavg`, 1 min) au moment des mesures de temps : 2.38 à 5,2 selon les passes ; `avant` = `après` partout (même code), les écarts de temps sont du bruit.

### SSIM, perte, éléments, temps

| fichier | page | SSIM avant | SSIM après | perte avant | perte après | éléments | tableaux | extraction ms | pose ms |
|---|---|---|---|---|---|---|---|---|---|
| oh68-corpus/degrades.pdf | 1 | 0.8286 | 0.8286 | 0.5283 | 0.5283 | 2 → 2 | — | 17 → 17 | 21 → 22 |
| oh68-corpus/degrades.pdf | 2 | 0.8645 | 0.8645 | 0.2483 | 0.2483 | 1 → 1 | — | 4 → 4 | 1 → 1 |
| oh68-corpus/degrades.pdf | 3 | 0.9623 | 0.9623 | 0.3687 | 0.3687 | 1 → 1 | — | 12 → 11 | 21 → 11 |
| oh68-corpus/degrades.pdf | 4 | 0.9724 | 0.9724 | 1.0000 | 1.0000 | 0 → 0 | — | 1504 → 1503 | 0 → 0 |
| oh68-corpus/degrades.pdf | moyenne | 0.9069 | 0.9069 | 0.5363 | 0.5363 | | | | |
| lo/diapo-fond-degrade.pdf | 1 | 0.9644 | 0.9644 | 0.0043 | 0.0043 | 268 → 268 | — | 53 → 51 | 100 → 104 |
| lo/diapo-fond-degrade.pdf | moyenne | 0.9644 | 0.9644 | 0.0043 | 0.0043 | | | | |
| chrome/diapo-fond-degrade.pdf | 1 | 0.0607 | 0.0607 | 0.1211 | 0.1211 | 3 → 3 | — | 24 → 23 | 24 → 24 |
| chrome/diapo-fond-degrade.pdf | moyenne | 0.0607 | 0.0607 | 0.1211 | 0.1211 | | | | |
| chrome/forme-motif.pdf | 1 | 0.8663 | 0.8663 | 0.2658 | 0.2658 | 1 → 1 | — | 5 → 5 | 18 → 18 |
| chrome/forme-motif.pdf | moyenne | 0.8663 | 0.8663 | 0.2658 | 0.2658 | | | | |
| lo/forme-motif.pdf | 1 | 0.9572 | 0.9572 | 0.3130 | 0.3130 | 0 → 0 | — | — → — | — → — |
| lo/forme-motif.pdf | moyenne | 0.9572 | 0.9572 | 0.3130 | 0.3130 | | | | |
| lo/image-cercle.pdf | 1 | 0.9622 | 0.9622 | 0.3256 | 0.3256 | 0 → 0 | — | — → — | — → — |
| lo/image-cercle.pdf | moyenne | 0.9622 | 0.9622 | 0.3256 | 0.3256 | | | | |
| lo/logo-detourage.pdf | 1 | 0.9549 | 0.9549 | 0.4076 | 0.4076 | 0 → 0 | — | — → — | — → — |
| lo/logo-detourage.pdf | moyenne | 0.9549 | 0.9549 | 0.4076 | 0.4076 | | | | |
| chrome/image-cercle.pdf | 1 | 0.9559 | 0.9559 | 0.5169 | 0.5169 | 0 → 0 | — | — → — | — → — |
| chrome/image-cercle.pdf | moyenne | 0.9559 | 0.9559 | 0.5169 | 0.5169 | | | | |
| chrome/logo-detourage.pdf | 1 | 0.9491 | 0.9491 | 0.5268 | 0.5268 | 0 → 0 | — | — → — | — → — |
| chrome/logo-detourage.pdf | moyenne | 0.9491 | 0.9491 | 0.5268 | 0.5268 | | | | |

Neuf PDF sur neuf mesurés (`OH68 SSIM : OK` pour chacun, un `timeout 300` par fichier ; charge 3,1 à 3,7 selon le fichier ; `avant` = `après` partout, même code : les écarts de temps sont du bruit). Application « après » reconstruite (`vite build`) après la fusion de `main`.

**Cause du blocage (T2b), prouvée** : `lo/forme-motif`, `lo/image-cercle`, `lo/logo-detourage`, `chrome/image-cercle`, `chrome/logo-detourage` n'ont aucun texte visible et au moins une image ; `readEditablePdf` les classe « scan » (D18, `apps/web/src/app/pdf-editable.ts:127`, `scanned()` l. 108) et les ouvre en mode page par `readPdfFile` avec l'avis « Ce PDF est une image scannée… ». Ce chemin n'écrit ni `pdf-extraction` ni `pdf-pose` (journal : onglet ouvert, `performance` sans aucune mesure après 60 s, `data-elements` 0, avis affiché). Ce n'est donc pas une page sans élément (`degrades.pdf` p. 4 pose bien, à 0 ms) ni une panne de l'application : le script attendait des mesures qui n'existent pas. Correction dans le script seulement (`scripts/essais/attente-pdf.mjs`, `waitImported` : fin sur toutes les pages posées ou sur l'avis de scan). Pour ces cinq fichiers, éléments 0 → 0 et temps « — » : mode page, pas d'objets modifiables ; le SSIM mesure la page importée en image.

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
