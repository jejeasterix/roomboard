# OG93 — fidélité des `.notebook` : preuves

Verdict : SSIM contre la vignette en hausse sur les 3 fichiers (0,557 → 0,638 ; 0,605 → 0,646 ; 0,784 → 0,830). Le critère d'OG58 (≥ 0,7 partout) est tenu sur 1 fichier sur 3. Le reste de l'écart vient surtout de la hauteur de page : une page SMART (800 × 600) fait 1 920 × 1 440 dans RoomBoard, et le fond s'arrête à 1 080.

## Méthode

- Commande, depuis la racine du dépôt, application web construite :
  `node scripts/essais/og93-notebook-ssim.mjs [--dist <dossier>] [--captures <dossier> --nom <suffixe>] <fichier.notebook>…`
- Le fichier est déposé dans un onglet neuf. La page 1 est cadrée par « Ajuster la page », îlots masqués, prise en 2x (fenêtre 1 400 × 1 500), sur 1 920 × 1 440 unités de page (le rapport 4:3 de la vignette).
- La prise et `preview.png` sont réduites à 200 × 150 dans Chromium. Le SSIM est calculé sur la luminance (BT.601), fenêtre gaussienne 11 × 11, σ 1,5, K1 0,01, K2 0,03 (Wang et al. 2004), moyenne sur l'image.
- « Avant » : build de `apps/web/dist` d'un worktree dont le code d'import et de rendu (`crates/roomboard-formats`, `crates/roomboard-wasm`, `crates/roomboard-core`, `apps/web/src/app/board-*`, `apps/web/src/platform`, `apps/web/src/engine`) est identique à `origin/main` `877c5334` (`git diff --stat` vide sur ces chemins) ; seuls des fichiers de profils diffèrent. « Après » : tête de la branche.
- Corpus : `~/telechargements-roomboard/notebook/` (`Maths_Shape_behind_the_box`, `Science_bottle_of_truth`, `History_Romans_Mosaics`, les trois de `docs/etudes/usage-formats-tableaux.md`), lus sur place, jamais copiés. Leurs captures et vignettes restent hors du dépôt : ce sont des contenus tiers à licence incertaine.

## Résultats

| fichier | SSIM avant | SSIM après |
|---|---|---|
| Maths_Shape_behind_the_box.notebook | 0,557 | 0,638 |
| Science_bottle_of_truth.notebook | 0,605 | 0,646 |
| History_Romans_Mosaics.notebook | 0,784 | 0,830 |

Ce qui change sur ces pages :

- Plus de groupe de page : le calque `g class="foreground"` donnait un seul groupe de 11 objets (`Shape_behind_the_box`) ou de 7 (`bottle_of_truth`). Chaque élément est maintenant un objet ; les groupes faits dans SMART (`g class="group"`) restent des groupes.
- Textes : « it has nostraightsides » sur une ligne, taille 16 → « it has no / straight / sides » sur trois lignes, taille 24,17, centré, dans la boîte `editwidth` × `editheight`. Les titres ne se replient plus (« The Bottle of Truth », « Lesson 1 »).

## Écarts restants (non corrigés ici)

- Hauteur de page : le fond s'arrête à 1 080, la page SMART descend à 1 440 (bande grise sur le bas de la prise, soit 25 % de l'image). Le cœur n'a que trois hauteurs (1 080, portrait, infinie) ; OG89 (D12) garde les `.notebook` en paysage avec débordement visible. Un format 4:3 dans le cœur est un autre lot : fait par OH72 (`docs/essais/oh72-notebook-4-3.md`).
- Polices : Comic Sans MS et SassoonPrimaryInfant absentes, police de repli plus large ou plus étroite.
- Vignettes : SMART y dessine le texte en barres grises ; celle de `History_Romans_Mosaics` est périmée (images placées ailleurs que sur la page).
- Fond image : aucun des 6 fichiers du corpus n'en porte. La lecture (image à 100 %, ou image du calque `background` qui couvre la page) n'est prouvée que sur des fichiers fabriqués (tests `read.rs`, scénario OG93 de `c13-tableaux-navigateur.mjs`).

## Captures

`docs/design/captures/imports-notebook/fidele-avant.png`, `fidele-apres.png` : le `.notebook` fabriqué du scénario OG93 (`smartNotebookZip`), 2x. Avant : « ligne unligne deux » collées et repliées ; après : deux lignes. Le fond image orange est posé dans les deux cas, mais avant comme une image modifiable couvrant la page, après comme fond de page.

## Tailles des modules Wasm

| module | avant (`origin/main`) | après |
|---|---|---|
| principal (`roomboard_wasm_bg`) | 1 459 713 o | 1 459 713 o (même empreinte de fichier) |
| `formats` | 2 802 323 o | 2 805 164 o (+2 841 o) |
