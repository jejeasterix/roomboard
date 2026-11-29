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
