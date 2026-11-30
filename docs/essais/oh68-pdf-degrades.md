# OH68 — mesures

## Avant

Base : `4f597187` (application construite par `dist-avant.sh` dans `~/.cache/tmp/oh68-dist-avant`, réutilisée en T20) ; tête mesurée : `5b5875f6` (identique à la base pour le code de l'application). Date : 2026-11-30. Charge (`/proc/loadavg`, 1 min) au moment des mesures de temps : 2.38 à 5,2 selon les passes ; `avant` = `après` partout (même code), les écarts de temps sont du bruit.

### SSIM, perte, éléments, temps

| fichier | page | SSIM avant | SSIM après | perte avant | perte après | éléments | tableaux | extraction ms | pose ms |
|---|---|---|---|---|---|---|---|---|---|
| oh68-corpus/degrades.pdf | 1 | 0.8286 | 0.8286 | 0.5283 | 0.5283 | 2 → 2 | — | 18 → 26 | 22 → 22 |
| oh68-corpus/degrades.pdf | 2 | 0.8645 | 0.8645 | 0.2483 | 0.2483 | 1 → 1 | — | 4 → 6 | 1 → 1 |
| oh68-corpus/degrades.pdf | 3 | 0.9623 | 0.9623 | 0.3687 | 0.3687 | 1 → 1 | — | 12 → 25 | 20 → 11 |
| oh68-corpus/degrades.pdf | 4 | 0.9724 | 0.9724 | 1.0000 | 1.0000 | 0 → 0 | — | 1503 → 1507 | 1 → 0 |
| oh68-corpus/degrades.pdf | moyenne | 0.9069 | 0.9069 | 0.5363 | 0.5363 | | | | |
| lo/diapo-fond-degrade.pdf | 1 | 0.9644 | 0.9644 | 0.0043 | 0.0043 | 268 → 268 | — | 87 → 61 | 158 → 111 |
| lo/diapo-fond-degrade.pdf | moyenne | 0.9644 | 0.9644 | 0.0043 | 0.0043 | | | | |
| chrome/diapo-fond-degrade.pdf | 1 | 0.0607 | 0.0607 | 0.1211 | 0.1211 | 3 → 3 | — | 24 → 23 | 43 → 23 |
| chrome/diapo-fond-degrade.pdf | moyenne | 0.0607 | 0.0607 | 0.1211 | 0.1211 | | | | |
| chrome/forme-motif.pdf | 1 | 0.8663 | 0.8663 | 0.2658 | 0.2658 | 1 → 1 | — | 5 → 5 | 18 → 18 |
| chrome/forme-motif.pdf | moyenne | 0.8663 | 0.8663 | 0.2658 | 0.2658 | | | | |
| lo/forme-motif.pdf | — | import bloqué | import bloqué | — | — | — | — | — | — |
| lo/image-cercle.pdf | — | import bloqué | import bloqué | — | — | — | — | — | — |
| lo/logo-detourage.pdf | — | import bloqué | import bloqué | — | — | — | — | — | — |
| chrome/image-cercle.pdf | — | import bloqué | import bloqué | — | — | — | — | — | — |
| chrome/logo-detourage.pdf | — | import bloqué | import bloqué | — | — | — | — | — | — |

Cinq PDF sur neuf : **import bloqué** dans la mesure (`timeout 300` atteint, aucune ligne écrite, trois fois pour `lo/forme-motif`, `lo/image-cercle`, `lo/logo-detourage`). `oh67-pdf-ssim.mjs` attend les mesures `pdf-pose p<n>` de toutes les pages (600 s) ; la CLI de la tête lit ces PDF sans erreur (`state --pdf editable` : une page, aucun élément pour `lo/image-cercle`, `lo/logo-detourage`, `chrome/image-cercle`). Cause probable, non vérifiée : une page sans élément extrait ne pose rien et n'écrit pas `pdf-pose`, donc l'attente ne finit pas (`degrades.pdf` p. 4 : 0 élément, 0 ms de pose, mais ses autres pages posent). Rien corrigé ; à trancher avant T20 (la mesure « après » rencontrera la même attente). Pas de ligne `OH68 SSIM : OK` globale : une passe sur les quatre fichiers qui s'achèvent (`degrades`, `lo/diapo`, `chrome/diapo`, `chrome/forme-motif`) donne `OH68 SSIM : OK` fichier par fichier pour les deux derniers, `degrades` + `lo/diapo` arrêtés avant la ligne finale par le fichier suivant.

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
