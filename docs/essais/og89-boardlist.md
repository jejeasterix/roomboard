# OG89 — flux BoardList : preuves (S3, S4, S5)

Verdict : S3 joué, même état pour les deux PDF (`"same":true` deux fois). S4 joué : 13 écarts sur 86 fichiers lus, 0 écart non expliqué ; les deux copies débordantes s'ouvrent paysage puis portrait. S5 : voir la section « Suite complète et tailles ».

## Méthode

- Banc Cargo hors dépôt (`~/.cache/tmp/og89-s4`), une seule crate qui appelle `read_svg` : `origin/main` (`0f7cc393`, extrait par `git archive`) contre la tête T1–T4 (`21ed174c`). Le banc écrit, par fichier, l'empreinte SHA-256 du flux (bits des `f32` de `ops`, `texts`, avis) et le nombre d'`ops`.
- Extraction comme `docs/essais/c13-fidelite-iwb.md` : `unzip -Cp content.xml` pour chaque `.iwb` (ou copie d'un `.iwb` en SVG brut), `unzip -Cp pageN.svg` pour chaque page des `.notebook`.
- Durées de lecture : banc `--release`, `nice -n 19`, médiane de 3 mesures de la moyenne de 10 passes sur tout le corpus. Durées de pose : `roomboard convert` de la CLI de la tête (construite dans le worktree T5, T1–T5), médiane de 3, charge 5 min relevée.
- La CLI d'`origin/main` n'a pas été construite (verrous de build de la VM saturés) : la pose d'`origin/main` ne posait **aucun** polygone rempli (les polygones remplis n'étaient que des avis « remplissage de polygone non lu »), donc la comparaison de durée de pose est sans objet ; seule la charge de la tête est relevée.
- Les PDF du prototype OG58 sont absents de la VM : S3 joue sur deux PDF fabriqués par `pdf-lib` (MIT).

## S3 — prototype OG58 sans `assemble.mjs`

Copie du prototype hors dépôt, avec un mode `--objets` : `pdf2rb.mjs` écrit `<svg:polygon fill>` et `text-align` dans le flux `.iwb`, `roomboard convert` pose le tout. Voie de référence : `--complement` puis `assemble.mjs` (commandes du cœur). Comparaison : sortes, polygone, remplissage, hauteur de page, `textAlign`, ordre d'empilement ; contrôle complémentaire strict (état complet sans identifiants, au centième).

| PDF | page(s) | voie `--complement` + `assemble.mjs` | voie `--objets` + `convert` | même état |
|---|---|---|---|---|
| `diapos` (960 × 540 pt, 2 polygones remplis, titre centré, texte à droite) | 1, hauteur 1 080 | 8 commandes, 0 refusée | 0 avis | `"same":true` ; strict : identique |
| `riche` (A4 portrait, 1 polygone rempli, 1 rectangle, titre centré) | 1, hauteur 3 413,33 (portrait) | 5 commandes, 0 refusée | 0 avis | `"same":true` ; strict : identique |

Les polygones posés sont des `line` à `polygon: true`, `rect` pour le rectangle. Remarque : `comparer.mjs` du plan lisait l'alignement à un chemin que l'état ne remplit pas ; l'alignement est donc contrôlé par le contrôle strict (position et largeur des boîtes de texte identiques) et, côté CLI, par `cli-essai.mjs` (`look.textAlign: "center"`, cas `chemins.iwb`).

## S4 — corpus avant/après

Lus : 55 `.iwb` (dont `suite-test` et `lecons`) et 31 pages des 6 `.notebook`. Un fichier (`suite-test/rectangle2`) est refusé par les deux versions, de la même façon (XML mal formé volontaire). Identiques : 45 `.iwb`, 28 pages. Écarts : 10 `.iwb`, 3 pages, soit 13, tous expliqués. **0 écart non expliqué.** La page 800 × 1 105 de `History_Ancient_Egypt_mystery_objects` (page 3) n'est pas dans les écarts : elle ne porte aucun des traits visés, son flux reste identique (D12).

| fichier | polygones | alignements | avis avant → après |
|---|---|---|---|
| `lecons/14-16 Biology` | 0 | 2 `center` | « 2 alignements de texte non lus » retirés |
| `lecons/7-11 geography` | 8 | 3 | alignements retirés (2 + 1) ; polygones lus |
| `lecons/History 11-14` | 2 | 4 | « 2 remplissages de polygones non lus » et alignements retirés |
| `suite-test/container` | 3 | 0 | « 3 remplissages » retirés |
| `suite-test/fill` | 1 | 0 | « 1 remplissage » retiré |
| `suite-test/groups` | 2 | 0 | « 2 remplissages » retirés (+ coins arrondis lus) |
| `suite-test/polygon` | 24 | 0 | « 23 remplissages » retirés |
| `suite-test/text` | 0 | `center`, `end`, `justify` | 3 → 1 avis : `justify` reste non lu |
| `suite-test/viewbox_offscreen_object`, `viewbox_partial_object` | 1 chacun | 0 | « 1 remplissage » retiré |
| `Maths_Introducing_Probability` page 5 (fichier `page9`) | 0 (chemins fermés) | 0 | « 94 remplissages » retirés |
| `Maths_Introducing_Probability` page 10 | 0 (2 chemins) | `justification="center"` | « 2 remplissages » retirés |
| `Science_bottle_of_truth` page 1 | 0 (1 chemin) | 0 | « 4 remplissages » retirés |

Chaque écart porte au moins un des traits visés (polygone, chemin rempli, coins arrondis, alignement) et ses avis ne diffèrent que par ces sortes.

Copies RoomBoard débordantes (`run --new`, un rectangle puis une page, `export` en `.iwb`, `convert`) :

| rectangle y | cadre | pages relues (hauteurs) |
|---|---|---|
| 2 000 | 1 920 × 2 100 (rapport 1,09) | 1 080 ; 1 080 : paysage |
| 3 000 | 1 920 × 3 100 (rapport 1,61) | 3 413,33 ; 3 413,33 : portrait, toutes les pages |

### Durées

Lecteur (`read_svg`, tout le corpus par passe, charge 5 min 10) :

| | origin/main | tête |
|---|---|---|
| passe (55 `.iwb` + 31 pages) | 51,9 ms | 48,0 ms |

Écart dans le bruit de mesure : la lecture ne ralentit pas.

Pose (`roomboard convert`, CLI de la tête, médiane de 3, charge 5 min 7,3) :

| fichier | polygones posés | durée |
|---|---|---|
| `Maths_Introducing_Probability.notebook` | 95 | 1,50 s |
| `suite-test/polygon.iwb` | 23 | 1,19 s |
| `lecons/7-11 geography.iwb` | 8 | 1,36 s |
| `suite-test/container.iwb` | 0 (3 polygones d'axes lus en `rect`, D9) | 0,90 s |

Pas de seuil : la mesure est consignée telle quelle. `origin/main` : aucune pose de polygone, comparaison sans objet.

## Suite complète et tailles

`scripts/verifier.sh --e2e` sur la tête intégrée `cc90496b` (T1–T8 + `origin/main` `35d4646d`) : `verifier.sh : e2e OK`, `verifier.sh : OK`, code 0 (18 h 51). Tests : Rust 1 851 réussis, CLI 295, web 5 120, 2 588 lignes `ok —` d'essais navigateur et CLI.

| module | `origin/main` | tête | plafond | marge |
|---|---|---|---|---|
| principal (`roomboard_wasm_bg`) | 1 459 681 o | 1 459 681 o | 1 572 864 o | 113 183 o |
| formats (`roomboard_formats_wasm_bg`) | 2 795 715 o | 2 802 323 o (+6 608) | 3 145 728 o | 343 405 o |

Le module principal ne bouge pas : le chantier ne touche ni `roomboard-core`, ni `roomboard-wasm`, ni `Cargo.lock` (`git diff origin/main..HEAD -- crates/roomboard-core crates/roomboard-wasm Cargo.lock` vide). Valeurs `origin/main` relevées par les vérifications voisines du même jour (OG33, 18 h 01 ; OG90) ; le 1 418 253 o du brief date d'une base plus ancienne. Rejeu après l'intégration suivante de `main` : voir la PR.
