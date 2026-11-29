# OH67 — tableaux d'un PDF importé en éléments modifiables : plan d'exécution

> Exécution : étage 3 de nouvelle-feature — l'orchestrateur lit la table, une tâche = sa section.

**Goal :** un tableau à grille nette d'un PDF ouvert en « Pouvoir modifier le texte et les images » devient un élément
tableau de RoomBoard (cases, texte, fonds, alignement) ; un tableau douteux reste en traits et boîtes, sans perte ; la
fidélité SSIM de l'import modifiable ne baisse pas.

**Architecture :** reconnaissance pure côté TS (`apps/web/src/platform/pdf-tables.ts`), jouée par `pdfPageToBoard` dans le
Worker d'extraction et en processus par la CLI ; le tableau voyage dans le flux BoardList (objet `table`, code 15, page
seulement) et se pose par les commandes de tableau existantes (`ImportTable`, puis `SetTable*` sur les ids relus), avec
un repli sans perte. Aucun Rust changé : les deux modules Wasm restent identiques à l'octet.

**Tech Stack :** TypeScript (apps/web, apps/cli), Vitest, pdf.js (pdfjs-dist 6.5.438), pdf-lib 1.17.1, Playwright
(Chromium de la VM), Python 3 et LibreOffice (corpus, VM), `node --test`.

**Spec :** `docs/plans/oh67-tableaux-pdf-cadrage.md`

## Table des tâches

| id | titre | dépend de | fichiers touchés | worktree | subagent | preuve | scénario | section |
|----|-------|-----------|------------------|----------|----------|--------|----------|---------|
| T1 | [lot A] Reconnaissance des tableaux (grille, fonds, alignement, garde de fidélité) et fabrique `pdfTableaux` | — | `apps/web/src/platform/pdf-tables.ts` (nouveau), `apps/web/src/platform/pdf-tables.test.ts` (nouveau), `scripts/essais/fabriques/pdf.mjs`, `scripts/essais/fabriques/pdf.d.mts` | (partagé) | concepteur-critique | web `src/platform/pdf-tables.test.ts` : 24 tests passés, 0 `FAIL`, nom `brief : une grille de 3 × 4` présent ; `fabrique-pdf.test.ts`, `pdf-objects.test.ts`, `pdf-board.test.ts` verts ; `tsc --noEmit` sans `error TS` | S1, S4 | #tache-t1 |
| T2 | [lot A] Flux BoardList : objet `table`, code 15 | T1 | `apps/web/src/platform/board-list.ts`, `apps/web/src/platform/board-list.test.ts`, `apps/web/src/app/board-io.ts`, `docs/plans/usage-c13-lot1-svg-iwb-ubz-PLAN.md`, `docs/architecture-constats.md` | (partagé) | concepteur-critique | web `src/platform/board-list.test.ts` : ≥ 5 tests `OH67` passés, 0 `FAIL` ; `board-io.test.ts` vert (flux témoin W1) ; `tsc --noEmit` sans `error TS` | S1 | #tache-t2 |
| T3 | [lot A] Pose du tableau (`placeTable`) et repli sans perte | T2 | `apps/web/src/app/board-io.ts`, `apps/web/src/app/board-io.test.ts` | (partagé) | implementeur-tdd | web `src/app/board-io.test.ts` : ≥ 5 tests `OH67` passés, nom `D19 : commande refusée` présent, 0 `FAIL` ; `tsc --noEmit` sans `error TS` | S1, S4 | #tache-t3 |
| T4 | [lot A] Intégration dans la page extraite et polices des cases | T1, T3 | `apps/web/src/platform/pdf-board.ts`, `apps/web/src/platform/pdf-board.test.ts`, `apps/web/src/app/pdf-editable.ts`, `apps/web/src/app/pdf-editable.test.ts` | (partagé) | implementeur-tdd | web `src/platform/pdf-board.test.ts` : ≥ 6 tests `OH67` dont `D34 : pages douteuses` ; `src/app/pdf-editable.test.ts` : ≥ 1 test `OH67` ; 0 `FAIL` ; `pnpm --filter @roomboard/web build` sans `error TS` | S1, S4 | #tache-t4 |
| T5 | [lot A] CLI : tableaux en `--pdf editable` (D15 du profil) | T4 | `apps/cli/src/formats.ts`, `apps/cli/src/formats.test.ts`, `apps/cli/src/pdf.test.ts`, `scripts/essais/cli-essai.mjs` | (partagé) | implementeur-tdd | cli `src/pdf.test.ts` (`ROOMBOARD_WASM_REQUIRED=1`) : ≥ 2 tests `OH67` passés ; `src/formats.test.ts` : ≥ 1 test `OH67` ; 0 `FAIL` ; `node scripts/essais/cli-essai.mjs` → `CLI : OK` avec 2 lignes `ok — … OH67` | S1, S4 | #tache-t5 |
| T6 | [lot A] Outillage de mesure : `ssim.mjs`, `pdfMeasures`, `oh67-pdf-ssim.mjs` | T5 | `scripts/essais/ssim.mjs` (nouveau), `scripts/essais/og93-notebook-ssim.mjs`, `scripts/tests/ssim.test.mjs` (nouveau), `scripts/essais/commun.mjs`, `scripts/essais/oh67-pdf-ssim.mjs` (nouveau), `scripts/verifier.sh`, `scripts/tests/verifier-e2e.test.sh` | (partagé) | implementeur-tdd | `node --test scripts/tests/ssim.test.mjs` : `# pass 3`, `# fail 0` ; essai à blanc `oh67-pdf-ssim.mjs --avant apps/web/dist` → `OH67 SSIM : OK` et une ligne de mesure par page (6) pour `oh67-tableaux.pdf` ; `verifier-e2e.test.sh : OK` | S5 | #tache-t6 |
| T7 | [lot A] Corpus LibreOffice `oh67-corpus.py` | T5 | `scripts/essais/fabriques/oh67-corpus.py` (nouveau) | (partagé) | implementeur-tdd | VM : `oh67-corpus.py : 6 PDF` ; relevé `state --pdf editable` : `grille-pleine.pdf p1: 4x5` | S5, S1 | #tache-t7 |
| T8 | [lot A] Essai navigateur (S1, S4) et inscription dans `verifier.sh --e2e` | T6, T7 | `scripts/essais/oh67-tableaux-pdf-navigateur.mjs` (nouveau), `scripts/verifier.sh`, `scripts/tests/verifier-e2e.test.sh` | (partagé) | implementeur-tdd | `oh67-tableaux-pdf-navigateur.mjs` → `OH67 tableaux PDF : OK`, ≥ 15 lignes `ok —`, ligne `S1 : la case touchée au doigt` présente ; avec `--corpus` → OK ; `og99-pdf-modifiable-navigateur.mjs` et `c10a-tableau-navigateur.mjs` → OK ; `verifier-e2e.test.sh : OK` | S1, S4 | #tache-t8 |
| T9 | [lot B] Fusions de cases et tableau coupé sur deux pages | T4 | `apps/web/src/platform/pdf-tables.ts`, `apps/web/src/platform/pdf-tables.test.ts` | (partagé) | implementeur-tdd | web `src/platform/pdf-tables.test.ts` : 29 tests passés dont 5 noms `lot B`, noms `S2 (pdf.js)` et `S3 (pdf.js, D9)` présents, aucun nom `lot A (D7)`, 0 `FAIL` ; `pdf-board.test.ts` vert ; `tsc --noEmit` sans `error TS` | S2, S3 | #tache-t9 |
| T10 | [lot B] Essai navigateur S2, S3 | T8, T9 | `scripts/essais/oh67-tableaux-pdf-navigateur.mjs` | (partagé) | implementeur-tdd | essai → `OH67 tableaux PDF : OK` avec lignes `ok — S2 :` (≥ 4) et `ok — S3 :` (≥ 2) ; `--corpus` → OK ; `c10b-tableau-navigateur.mjs`, `personnalisation-3-tableau-navigateur.mjs` → OK | S2, S3 | #tache-t10 |
| T11 | Mesure avant / après en une passe (S5), captures 2x, rapport | T6, T7, T10 | `docs/essais/oh67-tableaux-pdf.md` (nouveau), `docs/design/captures/imports-pdf-tableaux/*.png` (nouveaux), `apps/web/src/platform/pdf-tables.ts` (seulement si `TABLE_FIDELITY` baisse) | (partagé) | implementeur-tdd | `scripts/verifier.sh` → `verifier.sh : OK` ; `oh67-pdf-ssim.mjs` sur les 6 PDF du corpus → `OH67 SSIM : OK` ; rapport avec tailles des deux modules Wasm avant et après | S5 | #tache-t11 |

Lots : le lot A (T1 à T8) est livrable seul (une fusion y est douteuse, S1, S4 et S5 se jouent sans le lot B) ; le lot B
(T9, T10) suit ; T11 mesure la branche entière à la fin, en une seule passe. Un seul plan (11 tâches).

## Carte des fichiers

| fichier | rôle | tâche |
|---|---|---|
| `apps/web/src/platform/pdf-tables.ts` (nouveau) | `findPdfTables` : bords au sous-chemin près, grille nette ou douteuse, fonds, texte par case, alignement, garde D28 ; fusions au lot B | T1, T9, T11 (constante) |
| `apps/web/src/platform/pdf-tables.test.ts` (nouveau) | pages synthétiques et pdf.js réel sur `pdfTableaux`, `pdfDiapos` | T1, T9 |
| `scripts/essais/fabriques/pdf.mjs`, `pdf.d.mts` | `TABLEAUX`, `pdfTableaux` (six pages, pdf-lib) | T1 |
| `apps/web/src/platform/board-list.ts` | `BOARD_TABLE_OP = 15`, `BoardTableObject`, `readTable`, écrivain du tableau (ajouts purs, D32) | T2 |
| `apps/web/src/app/board-io.ts` | T2 : `case "table"` (provisoire) et `outsideFrame` ; T3 : `placeTable`, `tableFallback` | T2, T3 |
| `apps/web/src/platform/pdf-board.ts` | `find` en paramètre, sous-chemins et tronçons consommés retirés, `tableObject` | T4 |
| `apps/web/src/app/pdf-editable.ts` | polices des cases (`withFonts`) | T4 |
| `apps/cli/src/formats.ts`, `formats.test.ts`, `pdf.test.ts`, `scripts/essais/cli-essai.mjs` | note `.pdf`, tests, essai de la CLI | T5 |
| `scripts/essais/ssim.mjs` (nouveau), `og93-notebook-ssim.mjs`, `scripts/tests/ssim.test.mjs` (nouveau) | `ssimOf` déplacé, importé par OG93 | T6 |
| `scripts/essais/commun.mjs` | `pdfMeasures(page)` | T6 |
| `scripts/essais/oh67-pdf-ssim.mjs` (nouveau) | mesure avant / après contre le rendu pdf.js | T6 |
| `scripts/essais/fabriques/oh67-corpus.py` (nouveau) | six PDF LibreOffice | T7 |
| `scripts/essais/oh67-tableaux-pdf-navigateur.mjs` (nouveau) | essai S1, S4 (T8), S2, S3 (T10) | T8, T10 |
| `scripts/verifier.sh`, `scripts/tests/verifier-e2e.test.sh` | `ssim.test.mjs` hors e2e (T6), essai au bloc `--e2e` (T8) | T6, T8 |
| `docs/plans/usage-c13-lot1-svg-iwb-ubz-PLAN.md`, `docs/architecture-constats.md` | codes 13 et 15 (D31) ; recopie des segments (D32) | T2 |
| `docs/essais/oh67-tableaux-pdf.md` (nouveau), `docs/design/captures/imports-pdf-tableaux/` | rapport S5, captures 2x avant / après | T11 |

## Global Constraints

- Édition sur le Mac, dans `/Users/jeromedenis/.cache/tmp/oh67-clone` (branche `feat/oh67-tableaux-pdf`). Aucun build, test, wasm-pack ni mesure sur le Mac (8 Go) : tout ce qui s'exécute tourne sur la VM, après synchronisation. `CARGO_BUILD_JOBS=2`, `nice -n 19` ; `CARGO_TARGET_DIR=~/.cache/tmp/oh67-target` pour un cargo lancé à la main.
- Test rouge d'abord. Le brief impose : sur des traits synthétiques, une grille de 3 × 4 donne un tableau de 3 × 4 avec le bon texte dans chaque case ; des traits qui ne ferment pas une grille ne donnent pas de tableau (T1).
- Ce qui peut vivre côté TS y vit ; aucun Rust changé ; aucun plafond Wasm baissé ni relevé ; `opt-level = "z"` refusé ; marge du module principal sous 40 Ko : arrêt. Tailles des deux modules Wasm avant et après au rapport final (T11).
- Aucun seuil ni délai de test relevé, aucun test désactivé ni sauté.
- Git : pas de `git add -A`, `.`, `commit -a`, ni `--force` ; auteur `jejeasterix <jejeasterix@users.noreply.github.com>` ; message en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; `git push` de la branche (sans `--force`) après chaque tâche.
- Corpus : PDF fabriqués par LibreOffice en ligne de commande sur la VM, ou par pdf-lib dans les fabriques ; aucun fichier téléchargé dans le dépôt ; aucun service distant, aucun modèle d'IA, aucune dépendance GPL/LGPL/AGPL.
- Tactile d'abord (cibles ≥ 48 px, équivalent clavier), vocabulaire à l'écran en mots de tous les jours ; aucun libellé neuf (D22).
- Chantiers voisins (PR 120 OG91, PR 112 OH1, PR 119, 121, 115, 113, branche OH69) : ajouts seulement, hors de leurs blocs (D32, D33).
- Un seul sous-agent à la fois sur le Mac : tâches en séquence, dans le même clone.

## Review Focus

1. Un chemin qui porte toute la grille et d'autres sous-chemins (LibreOffice trace souvent plusieurs bords d'un seul chemin) : seuls les sous-chemins de la grille partent, le reste est posé comme avant (D3). Test : T1, `D3 : un chemin qui porte toute la grille et un trait hors du tableau`.
2. Deux tableaux sur une page, l'un net, l'autre douteux : le net devient tableau, le douteux reste entier en traits et boîtes (DA4, D6). Test : T1, `DA4 : deux tableaux sur la page`.
3. Le cœur refuse une commande en pleine pose : le tableau partiel est retiré, fonds, traits et textes reviennent, rien n'est compté illisible (D19, H13). Test : T3, `D19 : commande refusée`.
4. Une police vue seulement dans les cases d'un tableau : remplacée et annoncée comme ailleurs (D11, effet de bord « polices remplacées aussi dans les cases »). Test : T4, `OH67 (D11) : withFonts réécrit aussi les polices des cases`.
5. Page sans tableau reconnu : objets et flux identiques à l'import d'avant (D34, effet de bord « page sans tableau identique »). Test : T4, `D34 : pages douteuses`.

---

<a id="tache-t1"></a>
### Tâche T1 — [lot A] Reconnaissance des tableaux (grille, fonds, alignement, garde de fidélité) et fabrique `pdfTableaux`

**Objectif.** Nouveau module pur `findPdfTables(p)` : lit la page extraite telle quelle, trouve les grilles nettes au
sous-chemin près, range le texte par case, lit fonds et alignements, applique la garde de fidélité ; rend aussi ce qu'il
consomme. Au lot A, une zone de plus d'une case (fusion) rend le tableau douteux. Fabrique `pdfTableaux` (six pages,
pdf-lib) et ses repères `TABLEAUX`, lus par ces tests, la CLI et l'essai. Cadrage : D2 à D8, D10, D12, D13, D26, D28,
DA1, DA4.

**Fichiers.**
- Créer : `apps/web/src/platform/pdf-tables.ts`, `apps/web/src/platform/pdf-tables.test.ts`
- Modifier : `scripts/essais/fabriques/pdf.mjs` (ajout en fin de fichier), `scripts/essais/fabriques/pdf.d.mts` (ajout en fin de fichier)

**Interfaces.**
- Consomme : `PdfPageObjects`, `PdfPath`, `PdfSubpath`, `PdfTextItem`, `PdfImage` (`apps/web/src/platform/pdf-objects.ts:27-33`) ; `PAGE_WIDTH = 1920`, `TABLE_MAX_LINES = 64` (`apps/web/src/core/api.ts:613`, `:627`) ; `applyMatrix(m, x, y): [number, number]` (`core/shapes.ts:202`) ; `TABLE_PADDING = 8` (`engine/table-geom.ts:20`) ; `TEXT_LINE_HEIGHT = 1.25` (`engine/text-layout.ts:13`) ; `GridMerge` (`platform/html-table.ts:17`, type seul).
- Produit (lu par T4, T9, T11) :
  ```ts
  export const TABLE_TOL = 2; export const EDGE_COVERED = 0.95; export const EDGE_ABSENT = 0.05; export const MIN_CELL = 4;
  export const MAX_TABLE_SEGMENTS = 5000; export const TABLE_FIDELITY = 0.35; export const FIDELITY_MIN = 6; export const CELL_TEXT_TOP = 0.76;
  export interface PdfTableCell { readonly row: number; readonly col: number; readonly lines: readonly (readonly number[])[]; readonly fill: string | null; readonly ha?: "center" | "right"; readonly va?: "middle" | "bottom" }
  export interface PdfTable { readonly order: number; readonly xs: readonly number[]; readonly ys: readonly number[]; readonly merges: readonly GridMerge[]; readonly cells: readonly PdfTableCell[]; readonly stroke: string; readonly width: number }
  export interface PdfTables { readonly tables: readonly PdfTable[]; readonly subpaths: ReadonlyMap<number, ReadonlySet<number>>; readonly items: ReadonlySet<number> }
  export const NO_PDF_TABLES: PdfTables;
  export function alignOn(start: number, end: number, length: number, med: number): "center" | "end" | null;
  export function findPdfTables(p: PdfPageObjects): PdfTables;
  ```
  Fabriques (`scripts/essais/fabriques/pdf.mjs`) : `export const TABLEAUX` (forme dans `pdf.d.mts`, étape 3) et
  `export async function pdfTableaux(lib): Promise<Uint8Array>`.
  Précision de DA1 : `PdfTableCell.lines` (tronçons par ligne, ordre de `p.lines`) remplace `items: number[]`, pour que
  T4 joigne les lignes par `\n` comme `textOf` (D10).
- Réutilise : `apps/web/src/platform/pdf-objects.ts:342` (`extractPdfPage`) — `PdfPageObjects` (`:32`) lu tel quel, jamais modifié.
- Réutilise : `apps/web/src/platform/pdf-objects.ts:668-688` (`p.lines`) — `PdfTextLine.items`, coupées par case (D10).
- Réutilise : aucun module existant pour « reconnaître une grille » (cherché : `table`, `grid`, `cell`, `cellule` dans `platform/pdf-*`, graphe « traits et boîtes ») — nouveau module `apps/web/src/platform/pdf-tables.ts`.
- Réutilise : `apps/web/src/platform/html-table.ts:17` (`GridMerge`) — type `{ row, col, rows, cols }` des fusions.
- Réutilise : `apps/web/src/engine/table-geom.ts:20` (`TABLE_PADDING`) et `apps/web/src/platform/pdf-board.ts:41` (`TEXT_TOP`) — marge importée ; `TEXT_TOP` recopié en `CELL_TEXT_TOP` (`pdf-board` importera ce module : cycle évité), égalité testée.
- Réutilise : `scripts/essais/fabriques/pdf.mjs:53-127` (`DIAPOS`, `pdfDiapos`, `hex`) — patron de `TABLEAUX`, `pdfTableaux` en fin de fichier.

**Patron à ne pas reprendre (concepteur-critique).** Raisonner au chemin entier comme la pose d'aujourd'hui
(`apps/web/src/platform/pdf-board.ts:252-272` : `q.subpaths.flatMap(...)` d'un chemin entier) : ici l'unité est le
sous-chemin (D3), et un chemin peut porter la grille et autre chose. Et lire la paire « fond puis contour » de
LibreOffice autrement que `pdf-board.ts:257-263` (`sameGeometry`, `:84-88`) : sinon un fond survit sans son contour, ou
l'inverse, et la page n'est plus « sans perte ». Chemins de référence : `apps/web/src/platform/pdf-board.ts:84-95`,
`:257-263` ; `apps/web/src/platform/pdf-objects.ts:222-235` (`classify` : `rect`, `line`, `poly`).

**Test et commande bornée.** `cd apps/web && npx vitest run src/platform/pdf-tables.test.ts` sur la VM ; motif de
réussite : `Test Files  1 passed (1)` et `Tests  N passed (N)` avec N = 24, nom `brief : une grille de 3 × 4` dans la
sortie (`--reporter=verbose`) ; motif d'échec : `FAIL `.

**Preuve visuelle.** Aucune (aucun écran touché).

**Contraintes** (recopiées de « Global Constraints ») :
- Édition sur le Mac, dans `/Users/jeromedenis/.cache/tmp/oh67-clone` (branche `feat/oh67-tableaux-pdf`). Aucun build, test, wasm-pack ni mesure sur le Mac (8 Go) : tout ce qui s'exécute tourne sur la VM, après synchronisation (bloc « Commandes »). `CARGO_BUILD_JOBS=2`, `nice -n 19` ; `CARGO_TARGET_DIR=~/.cache/tmp/oh67-target` pour un cargo lancé à la main (aucun ici).
- Test rouge d'abord. Le brief impose : sur des traits synthétiques, une grille de 3 × 4 donne un tableau de 3 × 4 avec le bon texte dans chaque case ; des traits qui ne ferment pas une grille ne donnent pas de tableau (tests `brief : …` de l'étape 4).
- Ce qui peut vivre côté TS y vit : aucun Rust changé, aucun plafond Wasm baissé ni relevé, `opt-level = "z"` refusé ; marge du module principal sous 40 Ko : arrêt et rapport.
- Aucun seuil ni délai de test relevé ; aucun test désactivé, sauté (`.skip`, `.only`, `describe.skip`) ni retiré.
- Git : `git add` fichier par fichier ; jamais `git add -A`, `git add .`, `--all`, `commit -a`, `--force`, `git tag`, `gh release`. Auteur `jejeasterix <jejeasterix@users.noreply.github.com>`, message en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, puis `git push origin feat/oh67-tableaux-pdf` sans `--force`.
- Corpus : PDF fabriqués par pdf-lib dans les fabriques, ou par LibreOffice en ligne de commande sur la VM ; aucun fichier téléchargé dans le dépôt ; aucun service distant, aucun modèle d'IA, aucune dépendance neuve (ni GPL, LGPL, AGPL).
- Tactile d'abord (cibles ≥ 48 px, équivalent clavier) ; mots de tous les jours à l'écran ; aucun libellé neuf (D22).
- Chantiers voisins (PR 120 OG91, PR 112 OH1 ; aussi PR 119, 121, 115, 113 et la branche OH69) : ajouts seulement. Blocs à ne pas réécrire : `board-list.ts:14-20`, `:38-44`, `:179-217`, `:400-423` ; `board-io.ts:390-398` ; `pdf-board.ts:179-200` ; `pdf-editable.ts` après `:72`. Fichiers à ne pas toucher : `table-geom.ts`, `text-layout.ts`, `canvas2d.ts`, `pdf-objects.ts`, `pdf-objects-reader.ts`, `og58-corpus.py`, `open-export.ts`, `crates/**`. Ici : `fabriques/pdf.mjs` et `pdf.d.mts` (PR 120, PR 112) ne reçoivent que des ajouts en fin de fichier.
- Un seul sous-agent à la fois sur le Mac : les tâches passent en séquence, dans le même clone.

**Interdits.** Toucher `pdf-objects.ts` (OH68), `pdf-board.ts` (T4), `table-geom.ts`, `text-layout.ts` ; modifier
`pdfDiapos` ou `DIAPOS` ; importer `pdf-board.ts` depuis `pdf-tables.ts` (cycle) ; un `PdfPath` consommé en entier
quand une partie seulement sert la grille.

**Terminé quand.** Les 24 tests de l'étape 4 passent sur la VM, `fabrique-pdf.test.ts`, `pdf-objects.test.ts` et
`pdf-board.test.ts` restent verts, `tsc --noEmit` ne rend aucun `error TS`, le commit est poussé. Rapport : la ligne
`Réutilisation : appelé pdf-objects.ts (PdfPageObjects, p.lines), html-table.ts (GridMerge), table-geom.ts
(TABLE_PADDING), fabriques/pdf.mjs (hex)` ou `Réutilisation : écart — <pourquoi>`.

**Commandes.**
```bash
# 1. Synchroniser le Mac vers la VM (avant chaque commande qui s'exécute) ; .git, node_modules, target, dist et
#    modules Wasm de la VM sont exclus, donc ni écrasés ni effacés par --delete.
rsync -a --delete --exclude .git --exclude node_modules --exclude target --exclude dist --exclude dist-proto \
  --exclude /apps/web/src/wasm/ --exclude /apps/web/src/wasm-formats/ --exclude /apps/desktop/src-tauri/gen/ \
  /Users/jeromedenis/.cache/tmp/oh67-clone/ vm-bureau:.cache/tmp/oh67-clone/
# 2. Lancer sur la VM (forme générale ; <dossier> = vide pour la racine, apps/web ou apps/cli)
ssh vm-bureau 'export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH CARGO_BUILD_JOBS=2; cd ~/.cache/tmp/oh67-clone/<dossier> && nice -n 19 <commande> 2>&1 | tail -40'
# 3. Commit et push (Mac)
git -C /Users/jeromedenis/.cache/tmp/oh67-clone add <chemin> …
git -C /Users/jeromedenis/.cache/tmp/oh67-clone -c user.name=jejeasterix -c user.email=jejeasterix@users.noreply.github.com commit -m "<message>" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git -C /Users/jeromedenis/.cache/tmp/oh67-clone push origin feat/oh67-tableaux-pdf
```
Motif d'échec (profil) : `FAIL `, `error TS`, `test result: FAILED`, `error[`, code de sortie non nul.
Dans les étapes, les blocs de code sont indentés de deux espaces par la liste : retirer cette indentation avant de lancer (une fin de heredoc, `VM` ou `TS`, commence sa ligne).

**Étapes.**

- [ ] **Étape 1 : préparer la VM (une fois, première tâche du chantier).** Synchroniser (commande 1), puis vérifier que la
  VM a ses dépendances et ses modules construits :
  ```bash
  ssh vm-bureau 'cd ~/.cache/tmp/oh67-clone && ls apps/web/src/wasm/roomboard_wasm_bg.wasm apps/web/src/wasm-formats/roomboard_formats_wasm_bg.wasm apps/web/dist/index.html apps/cli/dist/roomboard.mjs target/debug/roomboard-office node_modules/.modules.yaml 2>&1 | tail -8; git rev-parse --short HEAD; git merge-base HEAD origin/main | cut -c1-8'
  ```
  Attendu : six chemins listés sans `No such file`, et `466e7baf` sur la dernière ligne. Si un chemin manque :
  `ssh vm-bureau 'export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH CARGO_BUILD_JOBS=2; cd ~/.cache/tmp/oh67-clone && nice -n 19 bash scripts/verifier.sh 2>&1 | tail -25'`
  (attendu : `verifier.sh : OK` ; il construit modules Wasm, dépendances, application et CLI ; relever au rapport ses
  lignes `module Wasm : N octets` et `module formats : N octets`, tailles d'avant). Si la base n'est pas `466e7baf` :
  arrêt, le dire au rapport.

- [ ] **Étape 2 : ajouter la fabrique en fin de `scripts/essais/fabriques/pdf.mjs`** (après `pdfDense`, sans rien changer au-dessus) :
  ```js
  // ---- OH67 (cadrage oh67-tableaux-pdf, D26) : tableaux à grille de traits, fabriqués par pdf-lib, aucun PDF suivi ----

  /** Mise en page de `pdfTableaux` (points PDF, repère haut-gauche) ; texte à 3 pt du bord de case (marge de Writer),
   *  ligne de base à haut de case + 3 + 0,76 × taille. Les essais y lisent où toucher (S1 à S4). */
  export const TABLEAUX = Object.freeze({
    w: 612,
    h: 792,
    pad: 3,
    size: 12,
    trait: 0.75,
    titre: Object.freeze({ text: "Relevé des gaz", x: 72, top: 80, size: 18 }),
    /** p. 1 : grille pleine 4 colonnes × 5 lignes ; en-tête gras sur fond ; « Débit » en nombres alignés à droite. */
    x: 72,
    top: 120,
    cols: Object.freeze([120, 110, 110, 100]),
    row: 24,
    fill: "#d9e2f3",
    header: Object.freeze(["Gaz", "Entrée", "Sortie", "Débit"]),
    rows: Object.freeze([["O2", "oui", "non", "12,5"], ["CO2", "non", "oui", "8"], ["N2", "oui", "oui", "140"], ["Ar", "non", "non", "0,9"]].map((r) => Object.freeze(r))),
    /** p. 2 : filets horizontaux seuls, 3 colonnes × 5 lignes (douteux, D8). */
    seules: Object.freeze({ cols: Object.freeze([150, 150, 150]), rows: Object.freeze([["Jour", "Matin", "Soir"], ["Lundi", "Maths", "Sport"], ["Mardi", "Français", "Musique"], ["Mercredi", "Histoire", "Dessin"], ["Jeudi", "Anglais", "Sciences"]].map((r) => Object.freeze(r))) }),
    /** p. 3 : 4 × 4, fusion de 2 colonnes (ligne 0, colonnes 1-2) et de 2 lignes (lignes 1-2, colonne 0). */
    fusions: Object.freeze({ cols: Object.freeze([110, 110, 110, 110]), row: 30, rows: Object.freeze([["Gaz", "Fusion large", "", "Débit"], ["Fusion haute", "a", "b", "c"], ["", "d", "e", "f"], ["Ar", "g", "h", "i"]].map((r) => Object.freeze(r))) }),
    /** p. 4 : 3 × 3, un texte à cheval sur deux cases (douteux, D6). */
    cheval: Object.freeze({ cols: Object.freeze([150, 150, 150]), row: 30, rows: Object.freeze([["Nom", "Rôle", "Salle"], ["Texte beaucoup trop long pour sa case", "", ""], ["Léa", "Aide", "B2"]].map((r) => Object.freeze(r))) }),
    /** p. 5 et 6 : 3 colonnes, en-tête répété ; 12 lignes puis 8 (D9, S3). */
    coupe: Object.freeze({ cols: Object.freeze([150, 150, 150]), row: 20, header: Object.freeze(["Élève", "Classe", "Note"]), first: 12, second: 8 }),
  });

  /**
   * Six pages 612 × 792, Helvetica 12, traits noirs de 0,75 pt, chaque bord élémentaire tracé à part : 1. grille pleine
   * 4 × 5 sous un titre ; 2. filets horizontaux seuls ; 3. deux fusions ; 4. texte à cheval sur deux cases ; 5 et 6. un
   * tableau de 3 colonnes coupé (en-tête + 12 lignes, puis en-tête + 8).
   */
  export async function pdfTableaux(lib) {
    const d = await lib.PDFDocument.create();
    const regular = await d.embedFont(lib.StandardFonts.Helvetica);
    const bold = await d.embedFont(lib.StandardFonts.HelveticaBold);
    const { w, h, pad, size, trait } = TABLEAUX;
    const black = hex(lib, "#000000");
    const sum = (a, n) => a.slice(0, n).reduce((s, v) => s + v, 0);
    const hline = (page, x0, x1, top) => page.drawLine({ start: { x: x0, y: h - top }, end: { x: x1, y: h - top }, thickness: trait, color: black });
    const vline = (page, x, top0, top1) => page.drawLine({ start: { x, y: h - top0 }, end: { x, y: h - top1 }, thickness: trait, color: black });
    /** Texte de case : à `pad` du bord gauche (ou droit si `right`), ligne de base à top + pad + 0,76 × taille. */
    const put = (page, s, x0, x1, top, font, right = false) => {
      const tw = font.widthOfTextAtSize(s, size);
      page.drawText(s, { x: right ? x1 - pad - tw : x0 + pad, y: h - (top + pad + 0.76 * size), size, font, color: black });
    };
    /** Grille de colonnes `cols` et de `n` lignes de `row` : chaque bord élémentaire tracé, sauf ceux que `skip` retire
     *  (`skip("h", ligne, colonne)`, `skip("v", colonne, ligne)`). Rend les frontières x. */
    const grid = (page, x0, top0, cols, n, row, skip = () => false) => {
      const xs = cols.map((_, k) => x0 + sum(cols, k)).concat(x0 + sum(cols, cols.length));
      for (let j = 0; j <= n; j++) for (let i = 0; i < cols.length; i++) if (!skip("h", j, i)) hline(page, xs[i], xs[i + 1], top0 + j * row);
      for (let i = 0; i <= cols.length; i++) for (let j = 0; j < n; j++) if (!skip("v", i, j)) vline(page, xs[i], top0 + j * row, top0 + (j + 1) * row);
      return xs;
    };
    const title = (page, s) => page.drawText(s, { x: TABLEAUX.titre.x, y: h - TABLEAUX.titre.top - TABLEAUX.titre.size, size: TABLEAUX.titre.size, font: bold, color: black });

    const p1 = d.addPage([w, h]);
    title(p1, TABLEAUX.titre.text);
    p1.drawRectangle({ x: TABLEAUX.x, y: h - TABLEAUX.top - TABLEAUX.row, width: sum(TABLEAUX.cols, 4), height: TABLEAUX.row, color: hex(lib, TABLEAUX.fill) });
    const xs1 = grid(p1, TABLEAUX.x, TABLEAUX.top, TABLEAUX.cols, 5, TABLEAUX.row);
    TABLEAUX.header.forEach((s, i) => put(p1, s, xs1[i], xs1[i + 1], TABLEAUX.top, bold));
    TABLEAUX.rows.forEach((r, j) => r.forEach((s, i) => put(p1, s, xs1[i], xs1[i + 1], TABLEAUX.top + (j + 1) * TABLEAUX.row, regular, i === 3)));

    const p2 = d.addPage([w, h]);
    title(p2, "Emploi du temps");
    const xs2 = TABLEAUX.seules.cols.map((_, k) => TABLEAUX.x + sum(TABLEAUX.seules.cols, k)).concat(TABLEAUX.x + sum(TABLEAUX.seules.cols, 3));
    for (let j = 0; j <= 5; j++) hline(p2, xs2[0], xs2[3], TABLEAUX.top + j * TABLEAUX.row);
    TABLEAUX.seules.rows.forEach((r, j) => r.forEach((s, i) => put(p2, s, xs2[i], xs2[i + 1], TABLEAUX.top + j * TABLEAUX.row, j === 0 ? bold : regular)));

    const p3 = d.addPage([w, h]);
    title(p3, "Fusions");
    const f = TABLEAUX.fusions;
    const xs3 = grid(p3, TABLEAUX.x, TABLEAUX.top, f.cols, 4, f.row, (axe, a, b) => (axe === "v" && a === 2 && b === 0) || (axe === "h" && a === 2 && b === 0));
    f.rows.forEach((r, j) => r.forEach((s, i) => { if (s !== "") put(p3, s, xs3[i], xs3[i + 1], TABLEAUX.top + j * f.row, regular); }));

    const p4 = d.addPage([w, h]);
    title(p4, "Texte à cheval");
    const c = TABLEAUX.cheval;
    const xs4 = grid(p4, TABLEAUX.x, TABLEAUX.top, c.cols, 3, c.row);
    c.rows.forEach((r, j) => r.forEach((s, i) => { if (s !== "") put(p4, s, xs4[i], xs4[i + 1], TABLEAUX.top + j * c.row, j === 0 ? bold : regular); }));

    const k = TABLEAUX.coupe;
    let n = 0;
    for (const count of [k.first, k.second]) {
      const pg = d.addPage([w, h]);
      const xs = grid(pg, TABLEAUX.x, TABLEAUX.top, k.cols, count + 1, k.row);
      k.header.forEach((s, i) => put(pg, s, xs[i], xs[i + 1], TABLEAUX.top, bold));
      for (let j = 1; j <= count; j++) {
        n++;
        [`Élève ${n}`, "6e A", String(10 + (n % 10))].forEach((s, i) => put(pg, s, xs[i], xs[i + 1], TABLEAUX.top + j * k.row, regular, i === 2));
      }
    }
    return d.save();
  }
  ```

- [ ] **Étape 3 : ajouter les types en fin de `scripts/essais/fabriques/pdf.d.mts`** :
  ```ts
  // OH67 (D26) : tableaux à grille de traits (points PDF, repère haut-gauche).
  export const TABLEAUX: {
    readonly w: number;
    readonly h: number;
    readonly pad: number;
    readonly size: number;
    readonly trait: number;
    readonly titre: { readonly text: string; readonly x: number; readonly top: number; readonly size: number };
    readonly x: number;
    readonly top: number;
    readonly cols: readonly number[];
    readonly row: number;
    readonly fill: string;
    readonly header: readonly string[];
    readonly rows: readonly (readonly string[])[];
    readonly seules: { readonly cols: readonly number[]; readonly rows: readonly (readonly string[])[] };
    readonly fusions: { readonly cols: readonly number[]; readonly row: number; readonly rows: readonly (readonly string[])[] };
    readonly cheval: { readonly cols: readonly number[]; readonly row: number; readonly rows: readonly (readonly string[])[] };
    readonly coupe: { readonly cols: readonly number[]; readonly row: number; readonly header: readonly string[]; readonly first: number; readonly second: number };
  };
  /** Six pages 612 × 792 : grille pleine, filets seuls, fusions, texte à cheval, tableau coupé sur deux pages. */
  export function pdfTableaux(lib: PdfDrawLib): Promise<Uint8Array>;
  ```

- [ ] **Étape 4 : écrire le test qui échoue, `apps/web/src/platform/pdf-tables.test.ts`** :
  ```ts
  import * as pdfLib from "pdf-lib";
  import { beforeAll, describe, expect, it } from "vitest";
  import { pdfDiapos, pdfTableaux, TABLEAUX } from "../../../../scripts/essais/fabriques/pdf.mjs";
  import { TABLE_PADDING } from "../engine/table-geom";
  import { TEXT_TOP } from "./pdf-board";
  import { extractPdfPage, type PdfImage, type PdfjsObjectsPage, type PdfjsOps, type PdfPageObjects, type PdfPath, type PdfSubpath, type PdfTextItem } from "./pdf-objects";
  import { alignOn, CELL_TEXT_TOP, FIDELITY_MIN, findPdfTables, MAX_TABLE_SEGMENTS, NO_PDF_TABLES, TABLE_FIDELITY, type PdfTable } from "./pdf-tables";

  const SIZE = 12;
  /** Tronçon : 0,5 × taille par caractère, boîte de 1,1 × taille dont 0,9 au-dessus de la ligne de base. */
  function word(str: string, x: number, baseline: number, o: Partial<PdfTextItem> = {}): PdfTextItem {
    const size = o.size ?? SIZE;
    return { x, y: baseline - 0.9 * size, w: str.length * 0.5 * size, h: 1.1 * size, str, font: "Helvetica", generic: "sans-serif", size, color: "#000000", bold: false, italic: false, angle: 0, ox: x, oy: baseline, length: str.length * 0.5 * size, baseline, invisible: false, ...o };
  }
  const seg = (x0: number, y0: number, x1: number, y1: number): PdfSubpath => ({ kind: "line", points: [x0, y0, x1, y1], closed: false, box: [Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0)] });
  const rectSub = (x: number, y: number, w: number, h: number): PdfSubpath => ({ kind: "rect", points: [x, y, x + w, y + h], closed: true, box: [x, y, w, h] });
  const path = (subpaths: PdfSubpath[], o: Partial<PdfPath> = {}): PdfPath => ({ order: 0, subpaths, fill: null, stroke: "#000000", width: 0.75, fillAlpha: 1, strokeAlpha: 1, ...o });
  /** Page `w` × `h` ; `lines` : tronçons par ligne (défaut : une ligne par tronçon), triées comme `pdf-objects` (y puis x). */
  function page(items: PdfTextItem[], paths: PdfPath[], o: { lines?: number[][]; images?: PdfImage[]; w?: number; h?: number } = {}): PdfPageObjects {
    const groups = o.lines ?? items.map((_, i) => [i]);
    const lines = groups
      .map((ids) => {
        const ts = ids.map((i) => items[i]!);
        const x = Math.min(...ts.map((t) => t.x));
        const y = Math.min(...ts.map((t) => t.y));
        return { x, y, w: Math.max(...ts.map((t) => t.x + t.w)) - x, h: Math.max(...ts.map((t) => t.y + t.h)) - y, baseline: ts[0]!.baseline, size: ts[0]!.size, angle: ts[0]!.angle, items: ids };
      })
      .sort((a, b) => a.y - b.y || a.x - b.x);
    return { w: o.w ?? 612, h: o.h ?? 792, items, lines, blocks: [], paths, images: o.images ?? [], clips: 0, unsupported: {} };
  }
  /** Grille de largeurs `cols` × hauteurs `rows` au coin (x0, y0) : un chemin par bord élémentaire (ordre 1, 2, …), sauf
   *  ceux que `skip("h", ligne, colonne)` ou `skip("v", colonne, ligne)` retire. */
  function grid(x0: number, y0: number, cols: number[], rows: number[], skip: (axis: "h" | "v", line: number, k: number) => boolean = () => false, o: Partial<PdfPath> = {}): { paths: PdfPath[]; xs: number[]; ys: number[] } {
    const xs = cols.reduce((a, w) => [...a, a.at(-1)! + w], [x0]);
    const ys = rows.reduce((a, h) => [...a, a.at(-1)! + h], [y0]);
    const paths: PdfPath[] = [];
    ys.forEach((y, j) => cols.forEach((_, i) => { if (!skip("h", j, i)) paths.push(path([seg(xs[i]!, y, xs[i + 1]!, y)], { order: paths.length + 1, ...o })); }));
    xs.forEach((x, i) => rows.forEach((_, j) => { if (!skip("v", i, j)) paths.push(path([seg(x, ys[j]!, x, ys[j + 1]!)], { order: paths.length + 1, ...o })); }));
    return { paths, xs, ys };
  }
  /** Texte de case comme Writer : 3 pt du bord gauche, ligne de base à haut de case + 3 + 0,76 × taille. */
  const inCell = (s: string, xs: number[], ys: number[], r: number, c: number, o: Partial<PdfTextItem> = {}): PdfTextItem => word(s, xs[c]! + 3, ys[r]! + 3 + 0.76 * (o.size ?? SIZE), o);
  const textOf = (p: PdfPageObjects, t: PdfTable, r: number, c: number): string => (t.cells.find((x) => x.row === r && x.col === c)?.lines ?? []).map((l) => l.map((k) => p.items[k]!.str).join("")).join("\n");
  const cellOf = (t: PdfTable, r: number, c: number) => t.cells.find((x) => x.row === r && x.col === c);
  const none = (p: PdfPageObjects): void => {
    expect(findPdfTables(p)).toEqual(NO_PDF_TABLES);
  };
  const G = (): { paths: PdfPath[]; xs: number[]; ys: number[] } => grid(72, 100, [100, 100, 100], [24, 24, 24, 24]);

  describe("OH67 : reconnaissance des tableaux (D2 à D8, D10, D12, D13, D28)", () => {
    it("brief : une grille de 3 × 4 sur traits synthétiques donne un tableau de 3 colonnes × 4 lignes, le bon texte dans chaque case", () => {
      const g = G();
      const items: PdfTextItem[] = [];
      for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) items.push(inCell(`L${r}C${c}`, g.xs, g.ys, r, c));
      const p = page(items, g.paths);
      const f = findPdfTables(p);
      expect(f.tables).toHaveLength(1);
      const t = f.tables[0]!;
      expect([t.xs.length - 1, t.ys.length - 1]).toEqual([3, 4]);
      expect([t.xs, t.ys]).toEqual([g.xs, g.ys]);
      for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) expect(textOf(p, t, r, c)).toBe(`L${r}C${c}`);
      expect([t.merges, t.stroke, t.width, t.order]).toEqual([[], "#000000", 0.75, 1]);
      expect([...f.items].sort((a, b) => a - b)).toEqual(items.map((_, i) => i));
      expect([...f.subpaths.keys()].sort((a, b) => a - b)).toEqual(g.paths.map((_, i) => i));
    });
    it("brief : des traits qui ne ferment pas une grille (bord droit absent, bord du bas coupé) ne donnent aucun tableau, rien consommé", () => {
      const open = grid(72, 100, [100, 100, 100], [24, 24, 24, 24], (axis, line) => axis === "v" && line === 3);
      none(page([inCell("A", open.xs, open.ys, 0, 0)], open.paths));
      const cut = grid(72, 100, [100, 100, 100], [24, 24, 24, 24], (axis, line, k) => axis === "h" && line === 4 && k === 1);
      none(page([inCell("A", cut.xs, cut.ys, 0, 0)], cut.paths));
    });
    it("D8 : filets horizontaux seuls (aucun trait vertical) : aucun tableau", () => {
      const g = grid(72, 100, [100, 100, 100], [24, 24, 24, 24], (axis) => axis === "v");
      none(page([inCell("A", g.xs, g.ys, 0, 0)], g.paths));
    });
    it("D3 : un chemin qui porte toute la grille et un trait hors du tableau : seuls les sous-chemins de la grille sont consommés", () => {
      const g = grid(72, 100, [100, 100], [24, 24]);
      const all = path([...g.paths.flatMap((q) => q.subpaths), seg(72, 400, 300, 400)], { order: 1 });
      const f = findPdfTables(page([inCell("A", g.xs, g.ys, 0, 0)], [all]));
      expect(f.tables).toHaveLength(1);
      expect([...f.subpaths.get(0)!].sort((a, b) => a - b)).toEqual(g.paths.map((_, k) => k));
    });
    it("D3 : cadre tracé en polyligne (`poly`) : jamais un bord, le tableau est douteux", () => {
      const g = grid(72, 100, [100, 100, 100], [24, 24], (axis, line) => (axis === "h" && (line === 0 || line === 2)) || (axis === "v" && (line === 0 || line === 3)));
      const frame = path([{ kind: "poly", points: [72, 100, 372, 100, 372, 148, 72, 148, 72, 100], closed: true, box: [72, 100, 300, 48] }], { order: 0 });
      none(page([inCell("A", g.xs, g.ys, 0, 0)], [frame, ...g.paths]));
    });
    it("D3, D13 : rectangle plein et tracé pour cadre : ses côtés servent de bords et son fond va à toutes les cases ; consommé", () => {
      const inner = grid(72, 100, [100, 100], [24, 24], (axis, line) => (axis === "h" && line !== 1) || (axis === "v" && line !== 1));
      const frame = path([rectSub(72, 100, 200, 48)], { order: 0, fill: "#d9e2f3" });
      const f = findPdfTables(page([inCell("A", inner.xs, inner.ys, 0, 0)], [frame, ...inner.paths]));
      expect(f.tables).toHaveLength(1);
      const t = f.tables[0]!;
      expect([0, 1].flatMap((r) => [0, 1].map((c) => cellOf(t, r, c)?.fill))).toEqual(["#d9e2f3", "#d9e2f3", "#d9e2f3", "#d9e2f3"]);
      expect(f.subpaths.get(0)).toEqual(new Set([0]));
      expect(t.order).toBe(0);
    });
    it("D13 : paire de LibreOffice (fond plein, puis contour du même rectangle) : bords et fond repris, les deux chemins consommés", () => {
      const inner = grid(72, 100, [100, 100], [24, 24], (axis, line) => (axis === "h" && line !== 1) || (axis === "v" && line !== 1));
      const fond = path([rectSub(72, 100, 200, 48)], { order: 0, fill: "#ffe699", stroke: null });
      const contour = path([rectSub(72, 100, 200, 48)], { order: 1, fill: null });
      const f = findPdfTables(page([inCell("A", inner.xs, inner.ys, 0, 0)], [fond, contour, ...inner.paths]));
      expect(f.tables).toHaveLength(1);
      expect(cellOf(f.tables[0]!, 1, 1)?.fill).toBe("#ffe699");
      expect([f.subpaths.get(0), f.subpaths.get(1)]).toEqual([new Set([0]), new Set([0])]);
    });
    it("D13 : fond d'une ligne de cases (en-tête) et d'une case seule : fonds repris ; fond plus grand que le tableau : laissé", () => {
      const g = G();
      const header = path([rectSub(72, 100, 300, 24)], { order: 0, fill: "#d9e2f3", stroke: null });
      const one = path([rectSub(172, 124, 100, 24)], { order: 0, fill: "#c00000", stroke: null });
      const behind = path([rectSub(40, 60, 400, 200)], { order: 0, fill: "#eeeeee", stroke: null });
      const p = page([inCell("Gaz", g.xs, g.ys, 0, 0)], [behind, header, one, ...g.paths]);
      const f = findPdfTables(p);
      const t = f.tables[0]!;
      expect([0, 1, 2].map((c) => cellOf(t, 0, c)?.fill)).toEqual(["#d9e2f3", "#d9e2f3", "#d9e2f3"]);
      expect(cellOf(t, 1, 1)?.fill).toBe("#c00000");
      expect(cellOf(t, 2, 2)).toBeUndefined();
      expect([f.subpaths.has(0), f.subpaths.has(1), f.subpaths.has(2)]).toEqual([false, true, true]);
    });
    it("D13 : fond posé dans une case sans être aligné sur elle : douteux, rien consommé", () => {
      const g = G();
      none(page([inCell("A", g.xs, g.ys, 0, 0)], [path([rectSub(182, 128, 30, 10)], { fill: "#c00000", stroke: null }), ...g.paths]));
    });
    it("D6 : image, ellipse ou trait oblique dans la boîte : douteux", () => {
      const g = G();
      const image: PdfImage = { order: 0, key: "im", matrix: [1, 0, 0, 1, 190, 128], pxw: 20, pxh: 10, channels: 3, data: new Uint8Array(600) };
      none(page([inCell("A", g.xs, g.ys, 0, 0)], g.paths, { images: [image] }));
      none(page([inCell("A", g.xs, g.ys, 0, 0)], [...g.paths, path([{ kind: "ellipse", points: [190, 128, 210, 140], closed: true, box: [190, 128, 20, 12] }], { fill: "#ed7d31", stroke: null })]));
      none(page([inCell("A", g.xs, g.ys, 0, 0)], [...g.paths, path([seg(180, 126, 260, 146)])]));
    });
    it("D6 : tronçon à cheval sur deux cases, ou texte tourné dans une case : douteux", () => {
      const g = G();
      none(page([word("Un texte bien trop long pour sa case", g.xs[0]! + 3, g.ys[1]! + 12.12)], g.paths));
      none(page([inCell("Tourné", g.xs, g.ys, 1, 1, { angle: Math.PI / 2 })], g.paths));
    });
    it("D6 : plus de 5 000 segments candidats sur la page : aucun tableau", () => {
      const g = G();
      const noise = Array.from({ length: MAX_TABLE_SEGMENTS }, (_, k) => path([seg(10, 500 + (k % 50) * 5, 20, 500 + (k % 50) * 5)], { order: 1000 + k }));
      none(page([inCell("A", g.xs, g.ys, 0, 0)], [...g.paths, ...noise]));
    });
    it("H14 (D5) : deux épaisseurs de trait (cadre de 2 pt, filets de 0,75) : douteux", () => {
      const g = grid(72, 100, [100, 100, 100], [24, 24, 24, 24]);
      const thick = g.paths.map((q) => {
        const [x0, y0, x1, y1] = q.subpaths[0]!.points as [number, number, number, number];
        const outer = (y0 === y1 && (y0 === 100 || y0 === 196)) || (x0 === x1 && (x0 === 72 || x0 === 372));
        return outer ? { ...q, width: 2 } : q;
      });
      none(page([inCell("A", g.xs, g.ys, 0, 0)], thick));
    });
    it("DA4 : deux tableaux sur la page, l'un net, l'autre douteux : seul le net est repris, le douteux reste entier", () => {
      const a = grid(72, 100, [100, 100], [24, 24]);
      const b = grid(72, 400, [100, 100], [24, 24]);
      const shifted = b.paths.map((q) => ({ ...q, order: q.order + 100 }));
      const items = [inCell("Net", a.xs, a.ys, 0, 0), word("Texte à cheval sur deux cases du bas", b.xs[0]! + 3, b.ys[0]! + 12.12)];
      const f = findPdfTables(page(items, [...a.paths, ...shifted]));
      expect(f.tables).toHaveLength(1);
      expect(f.tables[0]!.ys[0]).toBe(100);
      expect([...f.subpaths.keys()].every((i) => i < a.paths.length)).toBe(true);
      expect([...f.items]).toEqual([0]);
    });
    it("D10 : deux lignes dans une case (ordre de p.lines) ; une ligne de p.lines qui traverse deux cases est coupée par case", () => {
      const g = grid(72, 100, [100, 100], [40, 24]);
      const items = [inCell("Gaz", g.xs, g.ys, 0, 0), word("froid", g.xs[0]! + 3, g.ys[0]! + 12.12 + 14), inCell("A", g.xs, g.ys, 1, 0), inCell("B", g.xs, g.ys, 1, 1)];
      const p = page(items, g.paths, { lines: [[0], [1], [2, 3]] });
      const t = findPdfTables(p).tables[0]!;
      expect([textOf(p, t, 0, 0), textOf(p, t, 1, 0), textOf(p, t, 1, 1)]).toEqual(["Gaz\nfroid", "A", "B"]);
    });
    it("D12 : alignOn : centré si les marges diffèrent de moins de 2 pt et de 10 % ; à la fin si la marge de fin est la plus petite et sous 1,5 × la médiane", () => {
      expect(alignOn(40, 41, 120, 3)).toBe("center");
      expect(alignOn(3, 4.5, 12, 3)).toBe(null);
      expect(alignOn(80, 3, 120, 3)).toBe("end");
      expect(alignOn(80, 5, 120, 3)).toBe(null);
      expect(alignOn(3, 80, 120, 3)).toBe(null);
    });
    it("D12 : case centrée (ha center), nombres à droite (ha right), texte au milieu d'une ligne haute (va middle)", () => {
      const g = grid(72, 100, [120, 120, 120], [24, 40]);
      const center = word("Milieu", 0, g.ys[0]! + 12.12);
      const items = [
        inCell("Gauche", g.xs, g.ys, 0, 0),
        { ...center, x: g.xs[1]! + (120 - center.w) / 2, ox: g.xs[1]! + (120 - center.w) / 2 },
        word("12,5", g.xs[3]! - 3 - 24, g.ys[0]! + 12.12),
        word("Haut", g.xs[0]! + 3, g.ys[1]! + 24.2),
      ];
      const t = findPdfTables(page(items, g.paths)).tables[0]!;
      expect([cellOf(t, 0, 0)?.ha, cellOf(t, 0, 1)?.ha, cellOf(t, 0, 2)?.ha]).toEqual([undefined, "center", "right"]);
      expect([cellOf(t, 0, 0)?.va, cellOf(t, 1, 0)?.va]).toEqual([undefined, "middle"]);
    });
    it("D28 : texte à 3 pt du bord (Writer) : tableau ; à 12 pt du bord en 20 pt sur 792 (pdfDiapos p. 4) : douteux", () => {
      const g = G();
      expect(findPdfTables(page([inCell("Gaz", g.xs, g.ys, 0, 0)], g.paths)).tables).toHaveLength(1);
      const d = grid(85, 113, [207, 207, 207], [57, 57, 57]);
      none(page([word("Gaz", 85 + 12, 113 + 38, { size: 20 })], d.paths, { w: 792, h: 445.5 }));
    });
    it("D28 : marge d'Impress (0,25 cm, 18 pt sur 793) : tableau si l'écart tient sous TABLE_FIDELITY × taille", () => {
      const s = 1920 / 793;
      const d = grid(85, 113, [200, 200], [40, 40]);
      const baseline = 113 + (TABLE_PADDING + CELL_TEXT_TOP * 18 * s) / s;
      const found = findPdfTables(page([word("Gaz", 85 + 7.09, baseline, { size: 18 })], d.paths, { w: 793, h: 446 })).tables.length === 1;
      expect(found).toBe(Math.abs(7.09 * s - TABLE_PADDING) <= Math.max(FIDELITY_MIN, TABLE_FIDELITY * 18 * s));
    });
    it("lot A (D7) : une zone de plus d'une case (fusion) rend le tableau douteux", () => {
      const g = grid(72, 100, [100, 100, 100], [24, 24], (axis, line, k) => axis === "v" && line === 1 && k === 0);
      none(page([inCell("Large", g.xs, g.ys, 0, 0)], g.paths));
    });
    it("CELL_TEXT_TOP reprend TEXT_TOP de pdf-board ; marge de case TABLE_PADDING = 8", () => {
      expect([CELL_TEXT_TOP, TABLE_PADDING]).toEqual([TEXT_TOP, 8]);
    });
  });

  /** Pages `nums` d'un PDF extraites par pdf.js réel (`extractPdfPage`). */
  async function extract(bytes: Uint8Array, nums: number[]): Promise<PdfPageObjects[]> {
    const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
    const task = pdfjs.getDocument({ data: bytes, fontExtraProperties: true, isOffscreenCanvasSupported: false, verbosity: 0 });
    try {
      const doc = await task.promise;
      const out: PdfPageObjects[] = [];
      for (const n of nums) out.push(await extractPdfPage((await doc.getPage(n)) as unknown as PdfjsObjectsPage, pdfjs.OPS as unknown as PdfjsOps));
      return out;
    } finally {
      await task.destroy();
    }
  }
  const PNG1 = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="), (c) => c.charCodeAt(0));

  describe("OH67 : pdf.js réel sur pdfTableaux et pdfDiapos (D26)", () => {
    let tab: PdfPageObjects[] = [];
    let diapos: PdfPageObjects[] = [];
    beforeAll(async () => {
      tab = await extract(await pdfTableaux(pdfLib), [1, 2, 3, 4, 5, 6]);
      diapos = await extract(await pdfDiapos(pdfLib, PNG1), [4]);
    }, 60_000);
    it("S1 : tableaux p. 1 → un tableau 4 × 5 aux frontières du PDF, en-tête sur son fond, « Débit » à droite ; le titre reste hors du tableau", () => {
      const p = tab[0]!;
      const f = findPdfTables(p);
      expect(f.tables).toHaveLength(1);
      const t = f.tables[0]!;
      expect([t.xs.length - 1, t.ys.length - 1]).toEqual([4, 5]);
      t.xs.forEach((x, k) => expect(x).toBeCloseTo(TABLEAUX.x + TABLEAUX.cols.slice(0, k).reduce((a, b) => a + b, 0), 1));
      expect(TABLEAUX.header.map((_, c) => textOf(p, t, 0, c))).toEqual([...TABLEAUX.header]);
      expect(TABLEAUX.rows.map((row, r) => row.map((_, c) => textOf(p, t, r + 1, c)))).toEqual(TABLEAUX.rows.map((r) => [...r]));
      expect([0, 1, 2, 3].map((c) => cellOf(t, 0, c)?.fill)).toEqual(Array(4).fill(TABLEAUX.fill));
      expect([1, 2, 3, 4].map((r) => cellOf(t, r, 3)?.ha)).toEqual(["right", "right", "right", "right"]);
      expect([1, 2, 3, 4].map((r) => cellOf(t, r, 0)?.ha)).toEqual([undefined, undefined, undefined, undefined]);
      expect(p.items.filter((_, k) => !f.items.has(k)).map((i) => i.str).join("")).toBe(TABLEAUX.titre.text);
    });
    it("S4 : tableaux p. 2 (filets seuls) et p. 4 (texte à cheval), diapos p. 4 (texte à 12 pt du bord, D28) : aucun tableau", () => {
      none(tab[1]!);
      none(tab[3]!);
      none(diapos[0]!);
    });
    it("lot A (D7) : tableaux p. 3 (fusions) reste en traits tant que les fusions ne sont pas lues", () => {
      none(tab[2]!);
    });
  });
  ```

- [ ] **Étape 5 : lancer le test, constater l'échec.** Synchroniser (commande 1), puis
  `ssh vm-bureau 'export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH; cd ~/.cache/tmp/oh67-clone/apps/web && nice -n 19 npx vitest run src/platform/pdf-tables.test.ts 2>&1 | tail -20'`
  Attendu : `FAIL ` avec `Failed to resolve import "./pdf-tables"` (ou `Cannot find module`).

- [ ] **Étape 6 : écrire l'en-tête, les constantes et les types de `apps/web/src/platform/pdf-tables.ts`** :
  ```ts
  /**
   * Tableaux d'une page PDF extraite (OH67, D2 à D8, D10, D12, D13, D28, DA1, DA4). Bords lus au sous-chemin près : trait
   * d'axe tracé, filet en rectangle plein (côté ≤ 3 pt), côtés d'un rectangle tracé, paire « fond puis contour » de
   * LibreOffice lue comme `pdf-board.ts:257-263`. Segments réunis en composantes ; une composante est une grille nette
   * (frontières fondues à 2 pt, bords couverts à 95 % ou absents sous 5 %, cadre fermé, une seule apparence de trait, 2 à
   * 64 lignes et colonnes, cases de 4 pt au moins) ou elle est douteuse. Fonds alignés sur une plage de cases, texte rangé
   * par case dans l'ordre de `p.lines`, alignement lu sur les marges, garde de fidélité (D28). Tout ou rien par tableau :
   * un tableau douteux ne consomme ni sous-chemin ni tronçon (DA4). Lot A : une zone de plus d'une case (fusion, D7) rend
   * le tableau douteux. Points PDF, repère haut-gauche ; la garde compare en unités de page. Pur : aucun DOM ; joué dans
   * le Worker d'extraction et en processus par la CLI.
   */
  import { PAGE_WIDTH, TABLE_MAX_LINES } from "../core/api";
  import { applyMatrix } from "../core/shapes";
  import { TABLE_PADDING } from "../engine/table-geom";
  import { TEXT_LINE_HEIGHT } from "../engine/text-layout";
  import type { GridMerge } from "./html-table";
  import type { PdfPageObjects, PdfPath, PdfSubpath } from "./pdf-objects";

  /** D4 : positions fondues en une frontière à 2 pt près ; trous de 2 pt au plus dans un bord couvert. */
  export const TABLE_TOL = 2;
  /** D4 : bord couvert à 95 % ou plus, absent sous 5 %, ambigu entre les deux. */
  export const EDGE_COVERED = 0.95;
  export const EDGE_ABSENT = 0.05;
  /** D4 : case élémentaire d'au moins 4 pt de côté. */
  export const MIN_CELL = 4;
  /** D6 : au-delà, aucun tableau sur la page (borne de temps du Worker). */
  export const MAX_TABLE_SEGMENTS = 5000;
  /** D28 : écart admis entre le texte du PDF et sa place dans la case = TABLE_FIDELITY × taille du texte, FIDELITY_MIN au
   *  moins (unités de page). Valeur retenue par la mesure S5 (docs/essais/oh67-tableaux-pdf.md). */
  export const TABLE_FIDELITY = 0.35;
  export const FIDELITY_MIN = 6;
  /** `TEXT_TOP` de `pdf-board.ts:41`, recopié : `pdf-board` importe ce module (cycle évité) ; l'égalité est testée. */
  export const CELL_TEXT_TOP = 0.76;
  /** D3 : un rectangle plein dont un côté fait au plus 3 pt est un filet. */
  const THIN = 3;
  /** D3 : un trait est d'axe si |dx| ou |dy| ≤ 0,5 pt. */
  const AXIS = 0.5;
  const BLANK = /^\s*$/;

  export interface PdfTableCell {
    readonly row: number;
    readonly col: number;
    /** Tronçons de `p.items` par ligne : lignes dans l'ordre de `p.lines`, tronçons dans l'ordre de leur ligne (D10). */
    readonly lines: readonly (readonly number[])[];
    readonly fill: string | null;
    readonly ha?: "center" | "right";
    readonly va?: "middle" | "bottom";
  }
  export interface PdfTable {
    /** `order` du premier sous-chemin consommé (D20). */
    readonly order: number;
    /** Frontières en points PDF : colonnes + 1 valeurs, lignes + 1 valeurs. */
    readonly xs: readonly number[];
    readonly ys: readonly number[];
    readonly merges: readonly GridMerge[];
    /** Ancres non vides (texte ou fond), par ligne puis par colonne. */
    readonly cells: readonly PdfTableCell[];
    readonly stroke: string;
    /** Épaisseur du trait, points PDF. */
    readonly width: number;
  }
  export interface PdfTables {
    readonly tables: readonly PdfTable[];
    /** Indice de chemin → indices des sous-chemins consommés. */
    readonly subpaths: ReadonlyMap<number, ReadonlySet<number>>;
    /** Indices des tronçons de `p.items` consommés. */
    readonly items: ReadonlySet<number>;
  }
  export const NO_PDF_TABLES: PdfTables = { tables: [], subpaths: new Map(), items: new Set() };

  type Box = readonly [x0: number, y0: number, x1: number, y1: number];
  type Edge = "covered" | "absent" | "ambiguous";
  interface Seg { readonly h: boolean; readonly pos: number; readonly a: number; readonly b: number; readonly unit: number; readonly color: string; readonly width: number }
  /** Sous-chemins pris ou laissés ensemble (un trait, un rectangle, la paire de LibreOffice) : leurs bords, leur fond. */
  interface Unit { readonly members: readonly (readonly [path: number, sub: number])[]; readonly segs: readonly number[]; readonly fill: string | null; readonly box: Box; readonly order: number }
  interface Zone { readonly r0: number; readonly c0: number; readonly r1: number; readonly c1: number }
  interface Candidates { readonly segs: readonly Seg[]; readonly units: readonly Unit[]; readonly obstacles: readonly Box[] }

  const boxOf = (s: PdfSubpath): Box => [s.box[0], s.box[1], s.box[0] + s.box[2], s.box[1] + s.box[3]];
  const lonely = (q: PdfPath | undefined): PdfSubpath | undefined => (q !== undefined && q.subpaths.length === 1 ? q.subpaths[0] : undefined);
  /** `sameGeometry` de `pdf-board.ts:84` : même sorte, même nombre de points, boîtes à 0,01 près. */
  const sameGeometry = (a: PdfSubpath, b: PdfSubpath): boolean => a.kind === b.kind && a.points.length === b.points.length && a.box.every((v, k) => Math.abs(v - b.box[k]!) < 0.01);
  const segBox = (s: Seg): Box => (s.h ? [s.a, s.pos, s.b, s.pos] : [s.pos, s.a, s.pos, s.b]);
  const at = (lines: readonly number[], v: number): number => lines.findIndex((x) => Math.abs(x - v) <= TABLE_TOL);
  /** Rang i de la bande [lines[i], lines[i + 1]) qui contient v. */
  const slot = (lines: readonly number[], v: number): number => {
    let i = 0;
    while (i < lines.length - 2 && v >= lines[i + 1]!) i++;
    return i;
  };
  const median = (v: readonly number[]): number => {
    const s = [...v].sort((a, b) => a - b);
    return s.length === 0 ? 0 : s[(s.length - 1) >> 1]!;
  };

  /** D12 : place d'un texte sur un axe d'après ses deux marges (début, fin), la longueur de la case et la marge de début
   *  médiane du tableau : centré, à la fin, ou au début (null). */
  export function alignOn(start: number, end: number, length: number, med: number): "center" | "end" | null {
    if (Math.abs(start - end) < 2 && Math.abs(start - end) < 0.1 * length) return "center";
    return end < start && end < 1.5 * med ? "end" : null;
  }
  ```

- [ ] **Étape 7 : écrire la collecte des candidats (même fichier, à la suite)** :
  ```ts
  /** D3, D6, D13 : bords candidats, unités consommables, et boîtes qui rendent douteux un tableau qu'elles touchent. */
  function collect(p: PdfPageObjects): Candidates {
    const segs: Seg[] = [];
    const units: Unit[] = [];
    const obstacles: Box[] = [];
    const full = (b: Box): boolean => b[2] - b[0] >= 0.98 * p.w && b[3] - b[1] >= 0.98 * p.h;
    const add = (members: Unit["members"], fill: string | null, box: Box, order: number, edges: readonly Omit<Seg, "unit">[]): void => {
      const u = units.length;
      units.push({ members, segs: edges.map((_, k) => segs.length + k), fill, box, order });
      for (const e of edges) segs.push({ ...e, unit: u });
    };
    const sides = (b: Box, color: string, width: number): Omit<Seg, "unit">[] => [
      { h: true, pos: b[1], a: b[0], b: b[2], color, width },
      { h: true, pos: b[3], a: b[0], b: b[2], color, width },
      { h: false, pos: b[0], a: b[1], b: b[3], color, width },
      { h: false, pos: b[2], a: b[1], b: b[3], color, width },
    ];
    const axis = (b: Box, color: string, width: number): Omit<Seg, "unit"> =>
      b[3] - b[1] <= b[2] - b[0] ? { h: true, pos: (b[1] + b[3]) / 2, a: b[0], b: b[2], color, width } : { h: false, pos: (b[0] + b[2]) / 2, a: b[1], b: b[3], color, width };
    for (let i = 0; i < p.paths.length; i++) {
      const q = p.paths[i]!;
      const next = p.paths[i + 1];
      const a = lonely(q);
      const b = lonely(next);
      // D13 : remplissage puis contour du même rectangle (LibreOffice, pdf-board.ts:257-263) : une unité, fond et bords.
      if (a?.kind === "rect" && b !== undefined && next !== undefined && q.fill !== null && q.stroke === null && next.fill === null && next.stroke !== null && sameGeometry(a, b)) {
        const box = boxOf(a);
        if (!full(box)) add([[i, 0], [i + 1, 0]], q.fill, box, q.order, sides(box, next.stroke, next.width));
        i++;
        continue;
      }
      q.subpaths.forEach((sub, k) => {
        const box = boxOf(sub);
        const dx = box[2] - box[0];
        const dy = box[3] - box[1];
        if (sub.kind === "line") {
          if (q.stroke === null || (dx <= AXIS && dy <= AXIS)) return; // non dessiné (pdf-board.ts:106), ou point
          if (dx <= AXIS || dy <= AXIS) add([[i, k]], null, box, q.order, [axis(box, q.stroke, q.width)]);
          else obstacles.push(box); // trait oblique (D6)
        } else if (sub.kind === "rect") {
          if (full(box)) return; // fond de page (pdf-board.ts:91)
          if (q.stroke !== null) add([[i, k]], q.fill, box, q.order, sides(box, q.stroke, q.width));
          else if (q.fill !== null && Math.min(dx, dy) <= THIN) add([[i, k]], null, box, q.order, [axis(box, q.fill, Math.min(dx, dy))]);
          else if (q.fill !== null) add([[i, k]], q.fill, box, q.order, []);
        } else if (q.fill !== null || q.stroke !== null) obstacles.push(box); // courbe, ellipse, polygone, polyligne (D3, D6)
      });
    }
    for (const im of p.images) {
      const pts = ([[0, 0], [im.pxw, 0], [0, im.pxh], [im.pxw, im.pxh]] as const).map(([x, y]) => applyMatrix(im.matrix, x, y));
      obstacles.push([Math.min(...pts.map((v) => v[0])), Math.min(...pts.map((v) => v[1])), Math.max(...pts.map((v) => v[0])), Math.max(...pts.map((v) => v[1]))]);
    }
    return { segs, units, obstacles };
  }
  ```

- [ ] **Étape 8 : écrire composantes, frontières, bords et zones (à la suite)** :
  ```ts
  /** Ensembles disjoints ; `join` garde le plus petit indice pour racine. */
  function unionFind(n: number): { root(i: number): number; join(a: number, b: number): void } {
    const parent = Array.from({ length: n }, (_, i) => i);
    const root = (i: number): number => {
      let r = i;
      while (parent[r] !== r) r = parent[r]!;
      for (let k = i; parent[k] !== r; ) {
        const up = parent[k]!;
        parent[k] = r;
        k = up;
      }
      return r;
    };
    return {
      root,
      join: (a, b) => {
        const x = root(a);
        const y = root(b);
        if (x !== y) parent[Math.max(x, y)] = Math.min(x, y);
      },
    };
  }

  /** Segments qui se touchent (2 pt près) : même axe et chevauchement, ou croisement d'un horizontal et d'un vertical. */
  function components(segs: readonly Seg[]): number[][] {
    const uf = unionFind(segs.length);
    const touch = (s: Seg, t: Seg): boolean => {
      if (s.h === t.h) return Math.abs(s.pos - t.pos) <= TABLE_TOL && s.a <= t.b + TABLE_TOL && t.a <= s.b + TABLE_TOL;
      const [h, v] = s.h ? [s, t] : [t, s];
      return v.pos >= h.a - TABLE_TOL && v.pos <= h.b + TABLE_TOL && h.pos >= v.a - TABLE_TOL && h.pos <= v.b + TABLE_TOL;
    };
    for (let i = 0; i < segs.length; i++) for (let j = i + 1; j < segs.length; j++) if (touch(segs[i]!, segs[j]!)) uf.join(i, j);
    const groups = new Map<number, number[]>();
    for (let i = 0; i < segs.length; i++) {
      const r = uf.root(i);
      const g = groups.get(r);
      if (g === undefined) groups.set(r, [i]);
      else g.push(i);
    }
    return [...groups.values()];
  }

  /** D4 : positions fondues en frontières (écart ≤ 2 pt entre voisines), moyenne de chaque groupe. */
  function cluster(values: readonly number[]): number[] {
    const v = [...values].sort((a, b) => a - b);
    const out: number[] = [];
    let start = 0;
    for (let i = 1; i <= v.length; i++) {
      if (i < v.length && v[i]! - v[i - 1]! <= TABLE_TOL) continue;
      const g = v.slice(start, i);
      out.push(g.reduce((a, b) => a + b, 0) / g.length);
      start = i;
    }
    return out;
  }

  /** D4 : bord élémentaire [a, b] à la frontière `pos` : couvert (≥ 95 %, trous ≤ 2 pt), absent (< 5 %), ambigu sinon. */
  function edgeOf(segs: readonly Seg[], pos: number, a: number, b: number): Edge {
    const parts = segs
      .filter((s) => Math.abs(s.pos - pos) <= TABLE_TOL && s.b > a && s.a < b)
      .map((s) => [Math.max(a, s.a), Math.min(b, s.b)] as const)
      .sort((p, q) => p[0] - q[0]);
    let cur = a;
    let covered = 0;
    let gap = 0;
    for (const [x0, x1] of parts) {
      if (x0 > cur) gap = Math.max(gap, x0 - cur);
      if (x1 > cur) {
        covered += x1 - Math.max(cur, x0);
        cur = x1;
      }
    }
    gap = Math.max(gap, b - cur);
    const share = covered / (b - a);
    return share >= EDGE_COVERED && gap <= TABLE_TOL ? "covered" : share < EDGE_ABSENT ? "absent" : "ambiguous";
  }

  /** D7 : cases voisines sans bord commun réunies ; zone non rectangulaire, ou bord présent dedans : null (douteux). */
  function zonesOf(nr: number, nc: number, hEdge: readonly (readonly Edge[])[], vEdge: readonly (readonly Edge[])[]): { readonly anchor: readonly number[]; readonly zones: ReadonlyMap<number, Zone>; readonly merges: readonly GridMerge[] } | null {
    const uf = unionFind(nr * nc);
    for (let r = 0; r < nr; r++)
      for (let c = 0; c < nc; c++) {
        if (c + 1 < nc && vEdge[c + 1]![r] === "absent") uf.join(r * nc + c, r * nc + c + 1);
        if (r + 1 < nr && hEdge[r + 1]![c] === "absent") uf.join(r * nc + c, (r + 1) * nc + c);
      }
    const spans = new Map<number, { r0: number; c0: number; r1: number; c1: number; n: number }>();
    for (let i = 0; i < nr * nc; i++) {
      const r = Math.floor(i / nc);
      const c = i % nc;
      const k = uf.root(i);
      const s = spans.get(k);
      if (s === undefined) spans.set(k, { r0: r, c0: c, r1: r, c1: c, n: 1 });
      else {
        s.r0 = Math.min(s.r0, r);
        s.c0 = Math.min(s.c0, c);
        s.r1 = Math.max(s.r1, r);
        s.c1 = Math.max(s.c1, c);
        s.n++;
      }
    }
    const anchor = new Array<number>(nr * nc).fill(0);
    const zones = new Map<number, Zone>();
    const merges: GridMerge[] = [];
    for (const { r0, c0, r1, c1, n } of spans.values()) {
      if (n !== (r1 - r0 + 1) * (c1 - c0 + 1)) return null;
      for (let r = r0; r <= r1; r++)
        for (let c = c0; c <= c1; c++) {
          anchor[r * nc + c] = r0 * nc + c0;
          if (c < c1 && vEdge[c + 1]![r] !== "absent") return null;
          if (r < r1 && hEdge[r + 1]![c] !== "absent") return null;
        }
      zones.set(r0 * nc + c0, { r0, c0, r1, c1 });
      if (n > 1) merges.push({ row: r0, col: c0, rows: r1 - r0 + 1, cols: c1 - c0 + 1 });
    }
    merges.sort((a, b) => a.row - b.row || a.col - b.col);
    return { anchor, zones, merges };
  }
  ```

- [ ] **Étape 9 : écrire la garde de fidélité (à la suite)** :
  ```ts
  /** D28 : la première ligne de la case, posée par RoomBoard (marge TABLE_PADDING, ligne de base à haut de cadre +
   *  CELL_TEXT_TOP × taille, `ha` et `va` appliqués comme `cellTextFrame`), reste à TABLE_FIDELITY × taille près
   *  (FIDELITY_MIN au moins) de sa place dans le PDF, en unités de page (échelle `s`). */
  function faithful(p: PdfPageObjects, lines: readonly (readonly number[])[], rect: Box, ha: "center" | "right" | undefined, va: "middle" | "bottom" | undefined, s: number): boolean {
    const first = lines[0]!.filter((k) => !BLANK.test(p.items[k]!.str)).map((k) => p.items[k]!);
    const size = Math.max(...first.map((t) => t.size)) * s;
    const x = Math.min(...first.map((t) => t.x)) * s;
    const w = Math.max(...first.map((t) => t.x + t.w)) * s - x;
    const [left, top, right, bottom] = rect.map((v) => v * s) as [number, number, number, number];
    const pad = TABLE_PADDING;
    const wantX = ha === "right" ? right - pad - w : ha === "center" ? left + pad + (right - left - 2 * pad - w) / 2 : left + pad;
    const free = Math.max(0, bottom - top - 2 * pad - lines.length * size * TEXT_LINE_HEIGHT);
    const wantBase = top + pad + (va === "middle" ? free / 2 : va === "bottom" ? free : 0) + CELL_TEXT_TOP * size;
    const tol = Math.max(FIDELITY_MIN, TABLE_FIDELITY * size);
    return Math.abs(x - wantX) <= tol && Math.abs(first[0]!.baseline * s - wantBase) <= tol;
  }
  ```

- [ ] **Étape 10 : écrire `tableOf` et `findPdfTables` (à la suite, fin du fichier)** :
  ```ts
  interface Found { readonly table: PdfTable; readonly units: readonly number[]; readonly items: readonly number[] }

  /** Une composante → tableau net, ou null (douteux : rien consommé). */
  function tableOf(p: PdfPageObjects, cand: Candidates, comp: readonly number[]): Found | null {
    const segs = comp.map((i) => cand.segs[i]!);
    const xs = cluster(segs.filter((s) => !s.h).map((s) => s.pos));
    const ys = cluster(segs.filter((s) => s.h).map((s) => s.pos));
    const nc = xs.length - 1;
    const nr = ys.length - 1;
    // D5 : 2 à 64 colonnes et lignes ; D4 : cases de 4 pt au moins.
    if (nc < 2 || nr < 2 || nc > TABLE_MAX_LINES || nr > TABLE_MAX_LINES) return null;
    if (xs.some((x, k) => k > 0 && x - xs[k - 1]! < MIN_CELL) || ys.some((y, k) => k > 0 && y - ys[k - 1]! < MIN_CELL)) return null;
    const X0 = xs[0]!;
    const X1 = xs[nc]!;
    const Y0 = ys[0]!;
    const Y1 = ys[nr]!;
    // D5 : une seule apparence de trait (couleur, épaisseur à 0,5 pt près) ; aucun segment ne sort du cadre.
    const first = segs[0]!;
    if (segs.some((s) => s.color !== first.color || Math.abs(s.width - first.width) > 0.5)) return null;
    if (segs.some((s) => (s.h ? s.a < X0 - TABLE_TOL || s.b > X1 + TABLE_TOL : s.a < Y0 - TABLE_TOL || s.b > Y1 + TABLE_TOL))) return null;
    const hs = segs.filter((s) => s.h);
    const vs = segs.filter((s) => !s.h);
    const hEdge = ys.map((y) => Array.from({ length: nc }, (_, c) => edgeOf(hs, y, xs[c]!, xs[c + 1]!)));
    const vEdge = xs.map((x) => Array.from({ length: nr }, (_, r) => edgeOf(vs, x, ys[r]!, ys[r + 1]!)));
    // D5 : aucun bord ambigu ; cadre extérieur entièrement couvert.
    if ([...hEdge.flat(), ...vEdge.flat()].includes("ambiguous")) return null;
    if ([...hEdge[0]!, ...hEdge[nr]!, ...vEdge[0]!, ...vEdge[nc]!].some((e) => e !== "covered")) return null;
    const z = zonesOf(nr, nc, hEdge, vEdge);
    if (z === null) return null;
    if (z.merges.length > 0) return null; // lot A (D7) : une zone de plus d'une case rend le tableau douteux
    const zoneAt = (r: number, c: number): Zone => z.zones.get(z.anchor[r * nc + c]!)!;
    const inside = (b: Box): boolean => b[2] > X0 + TABLE_TOL && b[0] < X1 - TABLE_TOL && b[3] > Y0 + TABLE_TOL && b[1] < Y1 - TABLE_TOL;
    // D6 : image, courbe, polygone, trait oblique ou segment d'une autre composante dans la boîte du tableau.
    if (cand.obstacles.some(inside)) return null;
    const mine = new Set(comp);
    if (cand.segs.some((s, i) => !mine.has(i) && inside(segBox(s)))) return null;
    const own = new Set(segs.map((s) => s.unit));
    const used = new Set(own);
    // D13 : fond aligné sur une case, une zone ou un rectangle de cases ; fond plus grand que le tableau : laissé.
    const fill = new Map<number, string>();
    const fills = cand.units
      .map((u, k) => ({ u, k }))
      .filter((x) => x.u.fill !== null && (own.has(x.k) || inside(x.u.box)))
      .sort((a, b) => a.u.order - b.u.order);
    for (const { u, k } of fills) {
      const [bx0, by0, bx1, by1] = u.box;
      const c0 = at(xs, bx0);
      const c1 = at(xs, bx1);
      const r0 = at(ys, by0);
      const r1 = at(ys, by1);
      if (c0 < 0 || r0 < 0 || c1 <= c0 || r1 <= r0) {
        const around = bx0 <= X0 + TABLE_TOL && by0 <= Y0 + TABLE_TOL && bx1 >= X1 - TABLE_TOL && by1 >= Y1 - TABLE_TOL;
        if (around && !own.has(k)) continue;
        return null;
      }
      for (let r = r0; r < r1; r++)
        for (let c = c0; c < c1; c++) {
          const zr = zoneAt(r, c);
          if (zr.r0 < r0 || zr.c0 < c0 || zr.r1 >= r1 || zr.c1 >= c1) return null; // la plage coupe une zone
          fill.set(zr.r0 * nc + zr.c0, u.fill!);
        }
      used.add(k);
    }
    // D10 : tronçon visible au centre dans la boîte → l'ancre de sa zone ; D6 : à cheval, tourné, ou entré sans son centre.
    const byCell = new Map<number, number[]>();
    const taken: number[] = [];
    for (let k = 0; k < p.items.length; k++) {
      const t = p.items[k]!;
      if (t.invisible) continue;
      const blank = BLANK.test(t.str);
      const cx = t.x + t.w / 2;
      const cy = t.y + t.h / 2;
      if (cx <= X0 || cx >= X1 || cy <= Y0 || cy >= Y1) {
        if (!blank && t.x < X1 - TABLE_TOL && t.x + t.w > X0 + TABLE_TOL && t.baseline > Y0 + TABLE_TOL && t.y < Y1 - TABLE_TOL) return null;
        continue;
      }
      if (t.angle !== 0) return null;
      const zr = zoneAt(slot(ys, cy), slot(xs, cx));
      if (!blank && (t.x < xs[zr.c0]! - TABLE_TOL || t.x + t.w > xs[zr.c1 + 1]! + TABLE_TOL || t.baseline < ys[zr.r0]! || t.baseline > ys[zr.r1 + 1]! + TABLE_TOL)) return null;
      const key = zr.r0 * nc + zr.c0;
      const list = byCell.get(key);
      if (list === undefined) byCell.set(key, [k]);
      else list.push(k);
      taken.push(k);
    }
    const visible = (k: number): boolean => !BLANK.test(p.items[k]!.str);
    const rectOf = (key: number): Box => {
      const zr = z.zones.get(key)!;
      return [xs[zr.c0]!, ys[zr.r0]!, xs[zr.c1 + 1]!, ys[zr.r1 + 1]!];
    };
    const keys = [...new Set([...byCell.keys(), ...fill.keys()])].sort((a, b) => a - b);
    const linesOf = new Map(
      keys.map((key) => {
        const its = new Set(byCell.get(key) ?? []);
        return [key, p.lines.map((l) => l.items.filter((k) => its.has(k))).filter((l) => l.length > 0)] as const;
      }),
    );
    const boxes = new Map<number, Box>();
    for (const [key, ls] of linesOf) {
      const ts = ls.flat().filter(visible).map((k) => p.items[k]!);
      if (ts.length > 0) boxes.set(key, [Math.min(...ts.map((t) => t.x)), Math.min(...ts.map((t) => t.y)), Math.max(...ts.map((t) => t.x + t.w)), Math.max(...ts.map((t) => t.y + t.h))]);
    }
    const medLeft = median([...boxes].map(([key, b]) => b[0] - rectOf(key)[0]));
    const medTop = median([...boxes].map(([key, b]) => b[1] - rectOf(key)[1]));
    const s = PAGE_WIDTH / p.w;
    const cells: PdfTableCell[] = [];
    for (const key of keys) {
      const ls = linesOf.get(key)!;
      const tb = boxes.get(key);
      let ha: "center" | "right" | undefined;
      let va: "middle" | "bottom" | undefined;
      if (tb !== undefined) {
        const rect = rectOf(key);
        const h = alignOn(tb[0] - rect[0], rect[2] - tb[2], rect[2] - rect[0], medLeft);
        const v = alignOn(tb[1] - rect[1], rect[3] - tb[3], rect[3] - rect[1], medTop);
        ha = h === "center" ? "center" : h === "end" ? "right" : undefined;
        va = v === "center" ? "middle" : v === "end" ? "bottom" : undefined;
        if (!faithful(p, ls.filter((l) => l.some(visible)), rect, ha, va, s)) return null;
      }
      cells.push({ row: Math.floor(key / nc), col: key % nc, lines: ls, fill: fill.get(key) ?? null, ...(ha !== undefined ? { ha } : {}), ...(va !== undefined ? { va } : {}) });
    }
    const order = Math.min(...[...used].map((k) => cand.units[k]!.order));
    return { table: { order, xs, ys, merges: z.merges, cells, stroke: first.color, width: first.width }, units: [...used], items: taken };
  }

  /** Tableaux nets de la page et ce qu'ils consomment (DA1) ; aucun : `NO_PDF_TABLES`. */
  export function findPdfTables(p: PdfPageObjects): PdfTables {
    const cand = collect(p);
    if (cand.segs.length === 0 || cand.segs.length > MAX_TABLE_SEGMENTS) return NO_PDF_TABLES;
    const tables: PdfTable[] = [];
    const subpaths = new Map<number, Set<number>>();
    const items = new Set<number>();
    for (const comp of components(cand.segs)) {
      const f = tableOf(p, cand, comp);
      if (f === null) continue;
      tables.push(f.table);
      for (const k of f.units)
        for (const [i, j] of cand.units[k]!.members) {
          let set = subpaths.get(i);
          if (set === undefined) subpaths.set(i, (set = new Set()));
          set.add(j);
        }
      for (const k of f.items) items.add(k);
    }
    if (tables.length === 0) return NO_PDF_TABLES;
    tables.sort((a, b) => a.order - b.order);
    return { tables, subpaths, items };
  }
  ```

- [ ] **Étape 11 : lancer les tests de la tâche et ceux de la zone.** Synchroniser (commande 1), puis
  `ssh vm-bureau 'export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH; cd ~/.cache/tmp/oh67-clone/apps/web && nice -n 19 npx vitest run src/platform/pdf-tables.test.ts --reporter=verbose 2>&1 | tail -45'`
  Attendu : `Tests  24 passed (24)`, nom `brief : une grille de 3 × 4` présent, aucun `FAIL `. Puis
  `ssh vm-bureau 'export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH; cd ~/.cache/tmp/oh67-clone/apps/web && nice -n 19 npx vitest run src/platform/fabrique-pdf.test.ts src/platform/pdf-objects.test.ts src/platform/pdf-board.test.ts 2>&1 | tail -12 && nice -n 19 npx tsc --noEmit 2>&1 | tail -15'`
  Attendu : `Test Files  3 passed (3)`, aucune ligne `error TS`. Un test qui échoue : corriger le code, jamais le
  test (le test traduit le cadrage) ; si un chiffre du cadrage est en cause (tolérance, seuil), arrêt et rapport.

- [ ] **Étape 12 : commit et push.**
  ```bash
  git -C /Users/jeromedenis/.cache/tmp/oh67-clone add apps/web/src/platform/pdf-tables.ts apps/web/src/platform/pdf-tables.test.ts scripts/essais/fabriques/pdf.mjs scripts/essais/fabriques/pdf.d.mts
  git -C /Users/jeromedenis/.cache/tmp/oh67-clone -c user.name=jejeasterix -c user.email=jejeasterix@users.noreply.github.com commit -m "feat(oh67): recognise clean PDF table grids per subpath, with fills, alignment and fidelity guard" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
  git -C /Users/jeromedenis/.cache/tmp/oh67-clone push origin feat/oh67-tableaux-pdf
  ```

---

<a id="tache-t2"></a>
### Tâche T2 — [lot A] Flux BoardList : objet `table`, code 15

**Objectif.** Le flux BoardList (Worker → page, contrôlé par `decodeBoardList`) transporte un tableau reconnu : nouvel
objet `table`, code 15, page seulement ; lecture et écriture par ajout pur, hors des blocs que la PR 120 (OG91) change ;
table des codes complétée (13 et 15). La pose réelle vient en T3 : d'ici là, `place` compte un `table` comme objet
illisible (cas provisoire, remplacé en T3). Cadrage : D17, D31, D32, DA2.

**Fichiers.**
- Modifier : `apps/web/src/platform/board-list.ts` (après `:34`, `:36`, `:242`, `:268`, avant `:331`, après `:367`, en tête du `switch` de `:369`), `apps/web/src/platform/board-list.test.ts` (ajout en fin de fichier), `apps/web/src/app/board-io.ts` (`place` `:333`, `outsideFrame` `:541-560`), `docs/plans/usage-c13-lot1-svg-iwb-ubz-PLAN.md` (table des codes, après la ligne `| 12 |`), `docs/architecture-constats.md` (une ligne en fin de tableau)

**Interfaces.**
- Consomme : `Cursor` (`board-list.ts:69-242` : `i`, `num`, `int`, `mat`, `rgb`, `optRgb`, `text`, `optText`, `fill`) ; `TextSpan`, `Matrix` (`core/api`, types).
- Produit (lu par T3, T4, T9) :
  ```ts
  export const BOARD_TABLE_OP = 15;
  export interface BoardTableMerge { readonly row: number; readonly col: number; readonly rows: number; readonly cols: number }
  export interface BoardTableCell { readonly row: number; readonly col: number; readonly spans: readonly TextSpan[]; readonly fill: string | null; readonly ha?: "center" | "right"; readonly va?: "middle" | "bottom" }
  export interface BoardTableObject { readonly kind: "table"; readonly m: Matrix; readonly cols: readonly number[]; readonly rows: readonly number[]; readonly color: string; readonly width: number; readonly size: number; readonly merges: readonly BoardTableMerge[]; readonly cells: readonly BoardTableCell[] }
  export type BoardObject = | BoardTableObject | …;   // premier membre de l'union
  ```
  Flux du code 15 : `15, m×6, r, g, b, épaisseur, taille, nc (1 à 64), largeurs×nc, nr (1 à 64), hauteurs×nr, nf, puis
  nf × (ligne, colonne, lignes, colonnes), nk, puis nk × (ligne, colonne, ha 0/1/2, va 0/1/2, aFond, r, g, b, n,
  n segments à la forme du code 5)`. `BoardTableMerge` a la forme de `GridMerge` (la feuille n'importe que des types
  de `core/api`, test « feuille » de `board-list.test.ts:82`).
- Réutilise : `apps/web/src/platform/board-list.ts:36`, `:249`, `:340` (`BoardObject`, `decodeBoardList`, `encodeBoardList`) — étendus par ajout pur (`readTable` après la classe `Cursor`, écrivain `table` avant `obj`), codage des segments du code 5 recopié (D32).

**Patron à ne pas reprendre (concepteur-critique).** Extraire le codage des segments du code 5 en une aide commune, ou
ajouter `table: 15` à `BOARD_OP` : les blocs `board-list.ts:14-20` (`BOARD_OP`, ligne 17), `:179-217` (lecture du 5)
et `:400-423` (écriture du 5) sont réécrits par la PR 120 (OG91 y prend le 14) ; la recopie est voulue (D32), consignée
dans `docs/architecture-constats.md`. Chemins de référence : `apps/web/src/platform/board-list.ts:170-206` (lecture du
5, ordre texte, drapeaux, taille, couleur, police), `:395-411` (écriture du 5, texte interné avant sa police), `:130-136`
et `:360-367` (`fill` lu et écrit).

**Test et commande bornée.** `cd apps/web && npx vitest run src/platform/board-list.test.ts src/app/board-io.test.ts`
sur la VM ; réussite : `Test Files  2 passed (2)`, 5 tests de plus qu'avant dans `board-list.test.ts`, noms `OH67 :`
présents (`--reporter=verbose`) ; échec : `FAIL `.

**Preuve visuelle.** Aucune.

**Contraintes** (recopiées de « Global Constraints ») :
- Édition sur le Mac, dans `/Users/jeromedenis/.cache/tmp/oh67-clone` (branche `feat/oh67-tableaux-pdf`). Aucun build, test, wasm-pack ni mesure sur le Mac (8 Go) : tout ce qui s'exécute tourne sur la VM, après synchronisation (bloc « Commandes »). `CARGO_BUILD_JOBS=2`, `nice -n 19` ; `CARGO_TARGET_DIR=~/.cache/tmp/oh67-target` pour un cargo lancé à la main (aucun ici).
- Test rouge d'abord : le test écrit échoue avant le code, pour la raison annoncée.
- Ce qui peut vivre côté TS y vit : aucun Rust changé, aucun plafond Wasm baissé ni relevé, `opt-level = "z"` refusé ; marge du module principal sous 40 Ko : arrêt et rapport.
- Aucun seuil ni délai de test relevé ; aucun test désactivé, sauté (`.skip`, `.only`, `describe.skip`) ni retiré.
- Git : `git add` fichier par fichier ; jamais `git add -A`, `git add .`, `--all`, `commit -a`, `--force`, `git tag`, `gh release`. Auteur `jejeasterix <jejeasterix@users.noreply.github.com>`, message en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, puis `git push origin feat/oh67-tableaux-pdf` sans `--force`.
- Corpus : PDF fabriqués par pdf-lib dans les fabriques, ou par LibreOffice en ligne de commande sur la VM ; aucun fichier téléchargé dans le dépôt ; aucun service distant, aucun modèle d'IA, aucune dépendance neuve (ni GPL, LGPL, AGPL).
- Tactile d'abord (cibles ≥ 48 px, équivalent clavier) ; mots de tous les jours à l'écran ; aucun libellé neuf (D22).
- Chantiers voisins (PR 120 OG91, PR 112 OH1 ; aussi PR 119, 121, 115, 113 et la branche OH69) : ajouts seulement. Blocs à ne pas réécrire (lignes de la base `466e7baf`) : `board-list.ts:14-20`, `:38-44`, `:179-217`, `:400-423` ; `board-io.ts:390-398` ; `pdf-board.ts:179-200` ; `pdf-editable.ts` après `:72`. Fichiers à ne pas toucher : `table-geom.ts`, `text-layout.ts`, `canvas2d.ts`, `pdf-objects.ts`, `pdf-objects-reader.ts`, `og58-corpus.py`, `open-export.ts`, `crates/**`.
- Un seul sous-agent à la fois sur le Mac : les tâches passent en séquence, dans le même clone.

**Interdits.** Toucher `board.rs` ou tout `crates/**` ; modifier `BOARD_OP`, `textObject`, l'écrivain du code 5 ou
`MAX_*` ; changer le flux témoin W1 ; importer autre chose que des types de `../core/api` dans `board-list.ts` ; poser
le tableau dans `board-io.ts` (T3).

**Terminé quand.** Les deux fichiers de test passent sur la VM, `tsc --noEmit` ne rend aucun `error TS`, les deux
documents sont à jour, le commit est poussé. Rapport : `Réutilisation : appelé board-list.ts (Cursor, decodeBoardList,
encodeBoardList)` ou `Réutilisation : écart — <pourquoi>`.

**Commandes.**
```bash
# 1. Synchroniser le Mac vers la VM (avant chaque commande qui s'exécute) ; .git, node_modules, target, dist et
#    modules Wasm de la VM sont exclus, donc ni écrasés ni effacés par --delete.
rsync -a --delete --exclude .git --exclude node_modules --exclude target --exclude dist --exclude dist-proto \
  --exclude /apps/web/src/wasm/ --exclude /apps/web/src/wasm-formats/ --exclude /apps/desktop/src-tauri/gen/ \
  /Users/jeromedenis/.cache/tmp/oh67-clone/ vm-bureau:.cache/tmp/oh67-clone/
# 2. Lancer sur la VM (forme générale ; <dossier> = vide pour la racine, apps/web ou apps/cli)
ssh vm-bureau 'export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH CARGO_BUILD_JOBS=2; cd ~/.cache/tmp/oh67-clone/<dossier> && nice -n 19 <commande> 2>&1 | tail -40'
# 3. Commit et push (Mac)
git -C /Users/jeromedenis/.cache/tmp/oh67-clone add <chemin> …
git -C /Users/jeromedenis/.cache/tmp/oh67-clone -c user.name=jejeasterix -c user.email=jejeasterix@users.noreply.github.com commit -m "<message>" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git -C /Users/jeromedenis/.cache/tmp/oh67-clone push origin feat/oh67-tableaux-pdf
```
Motif d'échec (profil) : `FAIL `, `error TS`, `test result: FAILED`, `error[`, code de sortie non nul.
Dans les étapes, les blocs de code sont indentés de deux espaces par la liste : retirer cette indentation avant de lancer (une fin de heredoc, `VM` ou `TS`, commence sa ligne).

**Étapes.**

- [ ] **Étape 1 : écrire le test qui échoue, en fin de `apps/web/src/platform/board-list.test.ts`** (les imports en tête,
  sur des lignes à part, sans toucher l'import existant) :
  ```ts
  import { BOARD_TABLE_OP, type BoardTableMerge } from "./board-list";
  import type { GridMerge } from "./html-table";
  ```
  ```ts
  describe("board-list : tableau (OH67, D17, D31, D32, DA2)", () => {
    // Valeurs exactes en f32 : le flux passe par un Float32Array.
    const TABLE: BoardObject = {
      kind: "table", m: [1, 0, 0, 1, 225.5, 376.25], cols: [376.5, 345], rows: [75.25, 75.25], color: "#1f3864", width: 2.25, size: 37.5,
      merges: [{ row: 0, col: 0, rows: 1, cols: 2 }],
      cells: [
        { row: 0, col: 0, spans: [{ text: "Gaz\n", attrs: { bold: true, color: "#000000", size: 37.5, font: "Helvetica" } }, { text: "froid", attrs: { italic: true, underline: true } }], fill: "#d9e2f3", ha: "center", va: "middle" },
        { row: 1, col: 0, spans: [{ text: "8", attrs: {} }], fill: null },
        { row: 1, col: 1, spans: [], fill: null, ha: "right", va: "bottom" },
      ],
    };
    const flow = (): BoardListData => encodeBoardList([{ background: null, objects: [TABLE] }]);
    it("OH67 : aller-retour encode → decode identique (fusion, fond, ha, va, segments à drapeaux, taille, couleur, police)", () => {
      const pages: BoardListPage[] = [{ background: null, portrait: true, objects: [TABLE] }];
      const d = encodeBoardList(pages);
      expect(decodeBoardList(d.ops, d.texts)).toEqual(pages);
    });
    it("OH67 : code 15 en tête de l'objet ; texte d'un segment interné avant sa police", () => {
      const d = flow();
      expect(BOARD_TABLE_OP).toBe(15);
      expect(Array.from(d.ops.slice(0, 2))).toEqual([BOARD_OP.page, BOARD_TABLE_OP]);
      expect(d.texts).toEqual(["Gaz\n", "Helvetica", "froid", "8"]);
    });
    it("OH67 : un tableau compte une feuille dans le budget d'objets", () => {
      const d = encodeBoardList([{ background: null, objects: [TABLE, TABLE] }]);
      expect(() => decodeBoardList(d.ops, d.texts, 1)).toThrow(BOARD_OBJECTS_MESSAGE);
      expect(decodeBoardList(d.ops, d.texts, 2)[0]!.objects).toHaveLength(2);
    });
    it("OH67 : flux fautifs refusés : sans colonne, fusion hors du tableau ou vide, case hors du tableau, ha hors de 0 à 2 ; code 14 inconnu", () => {
      const d = flow();
      // [0] page, [1] 15, [2-7] m, [8-10] trait, [11] épaisseur, [12] taille, [13] nc, [14-15] largeurs, [16] nr,
      // [17-18] hauteurs, [19] nf, [20-23] fusion, [24] nk, [25] ligne, [26] colonne, [27] ha, [28] va de la case 0.
      const at = (k: number, v: number): number[] => {
        const o = Array.from(d.ops);
        o[k] = v;
        return o;
      };
      for (const [k, v] of [[13, 0], [20, 2], [22, 0], [23, 3], [25, 2], [26, 2], [27, 3]] as const) expect(() => decodeBoardList(at(k, v), d.texts), `ops[${k}] = ${v}`).toThrow(BOARD_BAD_LIST_PREFIX);
      expect(() => decodeBoardList([1, 14], [])).toThrow(`${BOARD_BAD_LIST_PREFIX}code inconnu 14 à 1`);
    });
    it("OH67 : BoardTableMerge a la forme de GridMerge (html-table.ts:17)", () => {
      const same: Same<BoardTableMerge, GridMerge> = true;
      expect(same).toBe(true);
    });
  });
  ```

- [ ] **Étape 2 : lancer le test, constater l'échec.** Synchroniser (commande 1), puis
  `ssh vm-bureau 'export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH; cd ~/.cache/tmp/oh67-clone/apps/web && nice -n 19 npx vitest run src/platform/board-list.test.ts 2>&1 | tail -25'`
  Attendu : `FAIL ` sur les tests `OH67 :` (aller-retour vide, `BOARD_TABLE_OP` indéfini).

- [ ] **Étape 3 : types et constante, `apps/web/src/platform/board-list.ts`.** Après `const MAX_INDEX = 16_777_216;` (`:34`) :
  ```ts
  /** OH67 (D17, D31, DA2) : code du tableau dans le flux, page seulement ; `board.rs` ne le lit ni ne l'écrit, et aucun
   *  flux qui le contient ne part vers Rust (l'export ne produit jamais de tableau). */
  export const BOARD_TABLE_OP = 15;
  /** `TABLE_MAX_LINES` de `core/api`, recopié : cette feuille n'importe que des types. */
  const TABLE_FLOW_LINES = 64;
  /** OH67 : zone fusionnée en rangs ; même forme que `GridMerge` (`html-table.ts:17`), écrite ici (feuille). */
  export interface BoardTableMerge { readonly row: number; readonly col: number; readonly rows: number; readonly cols: number }
  /** OH67 : case d'ancre non vide (texte ou fond) ; `ha`, `va` absents : gauche, haut. */
  export interface BoardTableCell { readonly row: number; readonly col: number; readonly spans: readonly TextSpan[]; readonly fill: string | null; readonly ha?: "center" | "right"; readonly va?: "middle" | "bottom" }
  /** OH67 (DA2) : tableau reconnu d'un PDF ; coin haut gauche par `m`, largeurs, hauteurs et épaisseur en unités de page. */
  export interface BoardTableObject { readonly kind: "table"; readonly m: Matrix; readonly cols: readonly number[]; readonly rows: readonly number[]; readonly color: string; readonly width: number; readonly size: number; readonly merges: readonly BoardTableMerge[]; readonly cells: readonly BoardTableCell[] }
  ```
  Puis l'union (`:36`) gagne son premier membre, la ligne `| { readonly kind: "shape"; …` restant telle quelle dessous :
  ```ts
  export type BoardObject =
    | BoardTableObject
    | { readonly kind: "shape"; …   // inchangé
  ```

- [ ] **Étape 4 : lecture, `board-list.ts`.** Après l'accolade fermante de la classe `Cursor` (`:242`) :
  ```ts
  const TABLE_HA = [undefined, "center", "right"] as const;
  const TABLE_VA = [undefined, "middle", "bottom"] as const;
  /** OH67 (DA2) : `15, m×6, r, g, b, épaisseur, taille, nc, largeurs, nr, hauteurs, nf, fusions (ligne, colonne, lignes,
   *  colonnes), nk, cases (ligne, colonne, ha 0-2, va 0-2, aFond, r, g, b, n, segments)`. Segments : forme du code 5,
   *  recopiée de `textObject` (D32 : la PR 120 change ce bloc ; à réunir une fois OG91 fusionné). */
  function readTable(c: Cursor): BoardTableObject {
    const at = c.i;
    const m = c.mat();
    const color = c.rgb();
    const width = c.num();
    const size = c.num();
    const sizes = (): number[] => {
      const v: number[] = [];
      for (let k = 0, n = c.int(TABLE_FLOW_LINES); k < n; k++) v.push(c.num());
      return v;
    };
    const cols = sizes();
    const rows = sizes();
    const nc = cols.length;
    const nr = rows.length;
    if (nc === 0 || nr === 0) throw bad(`tableau sans ligne ou sans colonne à ${at}`);
    const merges: BoardTableMerge[] = [];
    for (let k = 0, n = c.int(nr * nc); k < n; k++) {
      const row = c.int(nr - 1);
      const col = c.int(nc - 1);
      const zr = c.int(nr - row);
      const zc = c.int(nc - col);
      if (zr === 0 || zc === 0) throw bad(`fusion vide à ${c.i - 1}`);
      merges.push({ row, col, rows: zr, cols: zc });
    }
    const cells: BoardTableCell[] = [];
    for (let k = 0, n = c.int(nr * nc); k < n; k++) {
      const row = c.int(nr - 1);
      const col = c.int(nc - 1);
      const ha = TABLE_HA[c.int(2)];
      const va = TABLE_VA[c.int(2)];
      const fill = c.fill();
      const spans: TextSpan[] = [];
      for (let j = 0, ns = c.int(MAX_SPANS); j < ns; j++) {
        const text = c.text();
        const flags = c.int(7);
        const z = c.num();
        if (z < 0) throw bad(`taille de segment négative à ${c.i - 1}`);
        const tint = c.optRgb();
        const font = c.optText();
        spans.push({
          text,
          attrs: {
            ...(flags & 1 ? { bold: true as const } : {}),
            ...(flags & 2 ? { italic: true as const } : {}),
            ...(flags & 4 ? { underline: true as const } : {}),
            ...(tint !== undefined ? { color: tint } : {}),
            ...(z > 0 ? { size: z } : {}),
            ...(font !== undefined ? { font } : {}),
          },
        });
      }
      cells.push({ row, col, spans, fill, ...(ha !== undefined ? { ha } : {}), ...(va !== undefined ? { va } : {}) });
    }
    return { kind: "table", m, cols, rows, color, width, size, merges, cells };
  }
  ```
  Dans `decodeBoardList` : `const code = c.int(13);` (`:268`) devient `const code = c.int(BOARD_TABLE_OP);`, et avant
  `default:` (`:331`) :
  ```ts
        case BOARD_TABLE_OP:
          push(readTable(c));
          break;
  ```

- [ ] **Étape 5 : écriture, `board-list.ts`.** Dans `encodeBoardList`, après la fonction `fill` (`:360-367`) et avant
  `const obj` :
  ```ts
    /** OH67 (DA2) : tableau, code 15 ; segments à la forme du code 5 (recopiée, D32). */
    const table = (o: BoardTableObject): void => {
      ops.push(BOARD_TABLE_OP);
      mat(o.m);
      rgb(o.color);
      ops.push(o.width, o.size, o.cols.length, ...o.cols, o.rows.length, ...o.rows, o.merges.length);
      for (const g of o.merges) ops.push(g.row, g.col, g.rows, g.cols);
      ops.push(o.cells.length);
      for (const c of o.cells) {
        ops.push(c.row, c.col, c.ha === "center" ? 1 : c.ha === "right" ? 2 : 0, c.va === "middle" ? 1 : c.va === "bottom" ? 2 : 0);
        fill(c.fill);
        ops.push(c.spans.length);
        for (const s of c.spans) {
          const t = text(s.text);
          const a = s.attrs;
          ops.push(t, (a.bold ? 1 : 0) + (a.italic ? 2 : 0) + (a.underline ? 4 : 0), a.size ?? 0);
          if (a.color === undefined) ops.push(-1, -1, -1);
          else rgb(a.color);
          ops.push(a.font === undefined ? -1 : text(a.font));
        }
      }
    };
  ```
  En tête du `switch (o.kind)` de `obj` (`:369`), avant `case "shape":` :
  ```ts
        case "table":
          table(o);
          return;
  ```

- [ ] **Étape 6 : garder `board-io.ts` compilable (cas provisoire, remplacé en T3).** En tête du `switch (o.kind)` de
  `place` (`apps/web/src/app/board-io.ts:333`), avant `case "group":` :
  ```ts
      case "table":
        // OH67 : posé par `placeTable` (tâche suivante du chantier) ; d'ici là, compté comme objet illisible (D8b).
        ctx.notes.skipped++;
        return [];
  ```
  Dans `outsideFrame` (`:541-560`), après `case "image": … break;` :
  ```ts
      case "table":
        pts = box(o.m, 0, 0, o.cols.reduce((a, b) => a + b, 0), o.rows.reduce((a, b) => a + b, 0));
        break;
  ```

- [ ] **Étape 7 : documents.** Dans `docs/plans/usage-c13-lot1-svg-iwb-ubz-PLAN.md`, sous la ligne `| 12 | suffixe
  d'alignement …` de la table des codes :
  ```
  | 13 | fond image de la page courante (OG93 ; `board.rs:42`, `OP_BACKDROP`), au plus un par page | indiceChemin |
  | 15 | tableau (OH67), page seulement : ni lu ni écrit par `board.rs`, jamais envoyé vers Rust | m×6, r, g, b (trait), épaisseur, taille, nc (1 à 64), nc largeurs, nr (1 à 64), nr hauteurs, nf, puis nf fusions : ligne, colonne, lignes, colonnes (≥ 1, dans le tableau), nk, puis nk cases : ligne, colonne, ha (0 gauche, 1 centre, 2 droite), va (0 haut, 1 milieu, 2 bas), aFond (0/1), fr, fg, fb, n, puis n segments à la forme du `5` |
  ```
  En fin du tableau de `docs/architecture-constats.md` (ligne `<L>` = celle que rend
  `grep -n "^function readTable" apps/web/src/platform/board-list.ts`) :
  ```
  | 2026-11-29 | oh67-tableaux-pdf | apps/web/src/platform | duplication | apps/web/src/platform/board-list.ts:<L> | Le codage des segments du code 5 (lecture de `textObject`, écriture du `case "text"`) est recopié dans `readTable` et l'écrivain du tableau (code 15), le temps que la PR 120 (OG91), qui réécrit ces blocs, soit fusionnée ; à réunir ensuite en une aide de segments commune. |
  ```

- [ ] **Étape 8 : lancer les tests.** Synchroniser, puis
  `ssh vm-bureau 'export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH; cd ~/.cache/tmp/oh67-clone/apps/web && nice -n 19 npx vitest run src/platform/board-list.test.ts src/app/board-io.test.ts --reporter=verbose 2>&1 | grep -E "OH67|Test Files|Tests |FAIL" | tail -20 && nice -n 19 npx tsc --noEmit 2>&1 | tail -15'`
  Attendu : cinq lignes `✓ … OH67 :`, `Test Files  2 passed (2)`, aucun `FAIL `, aucune ligne `error TS`.

- [ ] **Étape 9 : commit et push.**
  ```bash
  git -C /Users/jeromedenis/.cache/tmp/oh67-clone add apps/web/src/platform/board-list.ts apps/web/src/platform/board-list.test.ts apps/web/src/app/board-io.ts docs/plans/usage-c13-lot1-svg-iwb-ubz-PLAN.md docs/architecture-constats.md
  git -C /Users/jeromedenis/.cache/tmp/oh67-clone -c user.name=jejeasterix -c user.email=jejeasterix@users.noreply.github.com commit -m "feat(oh67): carry recognised tables in the BoardList stream (code 15, page only)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
  git -C /Users/jeromedenis/.cache/tmp/oh67-clone push origin feat/oh67-tableaux-pdf
  ```

---

<a id="tache-t3"></a>
### Tâche T3 — [lot A] Pose du tableau (`placeTable`) et repli sans perte

**Objectif.** Un objet `table` du flux devient un élément tableau du document jetable de `buildBoardDocument`, par les
commandes existantes : `ImportTable` (textes bruts, hauteurs, fusions), relecture des ids de lignes et de colonnes,
`SetTableLineSizes`, `SetTableCell` (segments), `SetTableLook` (`ha`, `va`, bordure), `SetTableFill`. Si le cœur refuse
une commande, le tableau partiel est retiré et le tableau revient en fonds, traits et textes par les chemins existants
de `place` ; rien n'est compté illisible tant que ce repli tient. Remplace le cas provisoire de T2. Cadrage : D14, D16,
D18, D19, DA3, H5, H13.

**Fichiers.**
- Modifier : `apps/web/src/app/board-io.ts` (import en tête, `placeTable` et `tableFallback` juste avant `place` `:332`, cas `table` de `place`), `apps/web/src/app/board-io.test.ts` (import en tête, `describe` en fin de fichier)

**Interfaces.**
- Consomme (T2) : `BoardObject` avec `{ kind: "table"; m; cols; rows; color; width; size; merges: { row, col, rows, cols }[]; cells: { row, col, spans, fill, ha?, va? }[] }` (`Extract<BoardObject, { kind: "table" }>`).
- Consomme : `Ctx`, `dropQuietly(ctx, ids)`, `validMatrix`, `positive`, `place(ctx, o): Promise<string[]>` (`board-io.ts:88-120`, `:332`) ; `TABLE_LINE_WIDTH = 2`, `TABLE_PADDING = 8` (`engine/table-geom.ts:20-21`).
- Produit : `async function placeTable(ctx: Ctx, o: Extract<BoardObject, { kind: "table" }>): Promise<string[]>` et `function tableFallback(o: Extract<BoardObject, { kind: "table" }>): BoardObject[]`, privés au module ; `case "table": return placeTable(ctx, o);` dans `place`.
- Réutilise : `apps/web/src/core/api.ts:239-250` (`ImportTable`), `crates/roomboard-core/src/table.rs:775` — commande telle quelle (`colWidth` = première largeur, `rowHeights`, `cells` rangées, `merges` en `[ligne, colonne, lignes, colonnes]`).
- Réutilise : `CoreDocument.element(id)` (`core/api.ts:504`, `TableElement` `:448`) — `table.cols[].id`, `table.rows[].id` relus après `ImportTable`.
- Réutilise : `apps/web/src/core/api.ts:228` (`SetTableLineSizes`), `table_links.rs:322` — `{ id, cols: [colId, largeur][], rows: [] }`, seulement les largeurs qui diffèrent de la première.
- Réutilise : `apps/web/src/core/api.ts:209` (`SetTableCell.spans`), `:235` (`SetTableLook`), `:217` (`SetTableFill`) — commandes telles quelles, par ids.
- Réutilise : `apps/web/src/app/board-io.ts:332` (`place`), `:111` (`dropQuietly`), `:120` (`placed`) — un `case`, repli par `place` sur des objets `shape`, `text`.

**Test et commande bornée.** `cd apps/web && npx vitest run src/app/board-io.test.ts` sur la VM ; réussite :
`Tests  N passed (N)` dont 6 noms `OH67` (`--reporter=verbose`), nom `OH67 D19 : commande refusée (SetTableCell)`
présent ; échec : `FAIL `.

**Preuve visuelle.** Aucune.

**Contraintes** (recopiées de « Global Constraints ») :
- Édition sur le Mac, dans `/Users/jeromedenis/.cache/tmp/oh67-clone` (branche `feat/oh67-tableaux-pdf`). Aucun build, test, wasm-pack ni mesure sur le Mac (8 Go) : tout ce qui s'exécute tourne sur la VM, après synchronisation (bloc « Commandes »). `CARGO_BUILD_JOBS=2`, `nice -n 19` ; `CARGO_TARGET_DIR=~/.cache/tmp/oh67-target` pour un cargo lancé à la main (aucun ici).
- Test rouge d'abord : le test écrit échoue avant le code, pour la raison annoncée.
- Ce qui peut vivre côté TS y vit : aucun Rust changé, aucun plafond Wasm baissé ni relevé, `opt-level = "z"` refusé ; marge du module principal sous 40 Ko : arrêt et rapport.
- Aucun seuil ni délai de test relevé ; aucun test désactivé, sauté (`.skip`, `.only`, `describe.skip`) ni retiré.
- Git : `git add` fichier par fichier ; jamais `git add -A`, `git add .`, `--all`, `commit -a`, `--force`, `git tag`, `gh release`. Auteur `jejeasterix <jejeasterix@users.noreply.github.com>`, message en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, puis `git push origin feat/oh67-tableaux-pdf` sans `--force`.
- Corpus : PDF fabriqués par pdf-lib dans les fabriques, ou par LibreOffice en ligne de commande sur la VM ; aucun fichier téléchargé dans le dépôt ; aucun service distant, aucun modèle d'IA, aucune dépendance neuve (ni GPL, LGPL, AGPL).
- Tactile d'abord (cibles ≥ 48 px, équivalent clavier) ; mots de tous les jours à l'écran ; aucun libellé neuf (D22).
- Chantiers voisins (PR 120 OG91, PR 112 OH1 ; aussi PR 119, 121, 115, 113 et la branche OH69) : ajouts seulement. Blocs à ne pas réécrire (lignes de la base `466e7baf`) : `board-list.ts:14-20`, `:38-44`, `:179-217`, `:400-423` ; `board-io.ts:390-398` ; `pdf-board.ts:179-200` ; `pdf-editable.ts` après `:72`. Fichiers à ne pas toucher : `table-geom.ts`, `text-layout.ts`, `canvas2d.ts`, `pdf-objects.ts`, `pdf-objects-reader.ts`, `og58-corpus.py`, `open-export.ts`, `crates/**`.
- Un seul sous-agent à la fois sur le Mac : les tâches passent en séquence, dans le même clone.

**Interdits.** Une commande de cœur neuve, un Rust changé ; toucher `buildBoardDocument` (`:404-440`) ou le bloc
`:390-398` (PR 120) ; compter un objet illisible quand le repli a posé le tableau ; passer par `insertTableGrid`
(`platform/table-insert.ts`, onglet actif, colonnes à 240).

**Terminé quand.** Les 6 tests `OH67` passent avec le reste de `board-io.test.ts`, `tsc --noEmit` sans `error TS`, le
commit est poussé. Rapport : `Réutilisation : appelé ImportTable, element(id), SetTableLineSizes, SetTableCell,
SetTableLook, SetTableFill, place/dropQuietly` ou `Réutilisation : écart — <pourquoi>`.

**Commandes.**
```bash
# 1. Synchroniser le Mac vers la VM (avant chaque commande qui s'exécute) ; .git, node_modules, target, dist et
#    modules Wasm de la VM sont exclus, donc ni écrasés ni effacés par --delete.
rsync -a --delete --exclude .git --exclude node_modules --exclude target --exclude dist --exclude dist-proto \
  --exclude /apps/web/src/wasm/ --exclude /apps/web/src/wasm-formats/ --exclude /apps/desktop/src-tauri/gen/ \
  /Users/jeromedenis/.cache/tmp/oh67-clone/ vm-bureau:.cache/tmp/oh67-clone/
# 2. Lancer sur la VM (forme générale ; <dossier> = vide pour la racine, apps/web ou apps/cli)
ssh vm-bureau 'export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH CARGO_BUILD_JOBS=2; cd ~/.cache/tmp/oh67-clone/<dossier> && nice -n 19 <commande> 2>&1 | tail -40'
# 3. Commit et push (Mac)
git -C /Users/jeromedenis/.cache/tmp/oh67-clone add <chemin> …
git -C /Users/jeromedenis/.cache/tmp/oh67-clone -c user.name=jejeasterix -c user.email=jejeasterix@users.noreply.github.com commit -m "<message>" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git -C /Users/jeromedenis/.cache/tmp/oh67-clone push origin feat/oh67-tableaux-pdf
```
Motif d'échec (profil) : `FAIL `, `error TS`, `test result: FAILED`, `error[`, code de sortie non nul.
Dans les étapes, les blocs de code sont indentés de deux espaces par la liste : retirer cette indentation avant de lancer (une fin de heredoc, `VM` ou `TS`, commence sa ligne).

**Étapes.**

- [ ] **Étape 1 : écrire le test qui échoue, en fin de `apps/web/src/app/board-io.test.ts`** (import en tête, ligne à part) :
  ```ts
  import type { ShapeElement, TableElement, TextElement } from "../core/api";
  ```
  ```ts
  describe("board-io : tableau posé (OH67, D14, D18, D19)", () => {
    type Table = Extract<BoardObject, { kind: "table" }>;
    const TABLE: Table = {
      kind: "table", m: [1, 0, 0, 1, 200, 300], cols: [100, 150, 120], rows: [40, 50], color: "#1f3864", width: 2, size: 24, merges: [],
      cells: [
        { row: 0, col: 0, spans: [{ text: "Gaz", attrs: { bold: true, size: 24, color: "#000000" } }], fill: "#d9e2f3" },
        { row: 1, col: 2, spans: [{ text: "12,5", attrs: { size: 24, color: "#000000" } }], fill: null, ha: "right", va: "middle" },
      ],
    };
    const tableIn = (doc: CoreDocument): TableElement | undefined => viewsOf(doc).find((v): v is TableElement => v.kind === "table");
    const cellIn = (t: TableElement["table"], r: number, c: number) => t.cells.find((x) => x.row === t.rows[r]!.id && x.col === t.cols[c]!.id);
    /** Fausse liaison qui refuse la commande `type` (défaut du cœur, D19). */
    const refusing = (type: string): CoreFactory => ({
      ...fakeCore,
      blank: (mode) => {
        const d = fakeCore.blank(mode);
        const apply = d.apply.bind(d);
        d.apply = (cmd) => {
          if (cmd.type === type) throw new Error("refusé");
          return apply(cmd);
        };
        return d;
      },
    });
    it("OH67 D18 : ImportTable puis largeurs, segments, alignements et fond posés par ids relus ; aucune étape gardée", async () => {
      const r = await buildBoardDocument(fakeCore, onePage([TABLE]), new Map(), deps());
      expect(viewsOf(r.doc).map((v) => v.kind)).toEqual(["table"]);
      const el = tableIn(r.doc)!;
      const t = el.table;
      expect(t.cols.map((c) => c.width)).toEqual([100, 150, 120]);
      expect(t.rows.map((x) => x.height)).toEqual([40, 50]);
      expect(el.transform).toEqual([1, 0, 0, 1, 200, 300]);
      expect([t.color, t.size]).toEqual(["#1f3864", 24]);
      expect(cellIn(t, 0, 0)).toMatchObject({ text: "Gaz", fill: "#d9e2f3" });
      expect(cellIn(t, 0, 0)!.spans[0]!.attrs.bold).toBe(true);
      expect(cellIn(t, 1, 2)).toMatchObject({ text: "12,5", ha: "right", va: "middle" });
      expect(cellIn(t, 0, 0)!.border).toBeUndefined();
      expect(r.doc.canUndo()).toBe(false);
      expect(r.warnings).toEqual([]);
    });
    it("OH67 D14 : trait de 2,35 (0,75 pt d'un A4) : bordure [couleur, 2,35, solid] sur les cases ; fusion passée à ImportTable", async () => {
      const r = await buildBoardDocument(fakeCore, onePage([{ ...TABLE, width: 2.35, merges: [{ row: 0, col: 1, rows: 1, cols: 2 }] }]), new Map(), deps());
      const t = tableIn(r.doc)!.table;
      expect(t.merges).toHaveLength(1);
      expect(t.merges[0]).toMatchObject({ rows: 1, cols: 2 });
      expect([cellIn(t, 0, 0)!.border, cellIn(t, 1, 2)!.border]).toEqual([["#1f3864", 2.35, "solid"], ["#1f3864", 2.35, "solid"]]);
    });
    it("OH67 D19 : commande refusée (SetTableCell) : tableau retiré, repli en fonds, traits et textes à segments, rien compté", async () => {
      const r = await buildBoardDocument(refusing("SetTableCell"), onePage([TABLE]), new Map(), deps());
      const views = viewsOf(r.doc);
      expect(views.some((v) => v.kind === "table")).toBe(false);
      const shapes = views.filter((v): v is ShapeElement => v.kind === "shape");
      expect(shapes.filter((s) => s.shape.shape === "rect" && s.shape.fill === "#d9e2f3")).toHaveLength(1);
      expect(shapes.filter((s) => s.shape.shape === "line")).toHaveLength(3 * 3 + 4 * 2);
      const texts = views.filter((v): v is TextElement => v.kind === "text");
      expect(texts.map((t) => t.text.content).sort()).toEqual(["12,5", "Gaz"]);
      expect(texts.find((t) => t.text.content === "Gaz")!.text.spans[0]!.attrs.bold).toBe(true);
      expect(r.warnings).toEqual([]);
    });
    it("OH67 D19 : repli d'un tableau à fusion : aucun trait dans la zone, texte de la zone à sa largeur intérieure", async () => {
      const merged: Table = { ...TABLE, merges: [{ row: 0, col: 0, rows: 1, cols: 2 }] };
      const r = await buildBoardDocument(refusing("SetTableLineSizes"), onePage([merged]), new Map(), deps());
      const lines = viewsOf(r.doc).filter((v): v is ShapeElement => v.kind === "shape" && v.shape.shape === "line");
      expect(lines).toHaveLength(3 * 3 + 4 * 2 - 1);
      const gaz = viewsOf(r.doc).find((v): v is TextElement => v.kind === "text" && v.text.content === "Gaz")!;
      expect(gaz.text.boxWidth).toBe(100 + 150 - 16);
      expect(r.warnings).toEqual([]);
    });
    it("OH67 D8b : tableau sans colonne, ou d'épaisseur nulle : compté illisible", async () => {
      const r = await buildBoardDocument(fakeCore, onePage([{ ...TABLE, cols: [], cells: [] }, { ...TABLE, width: 0 }]), new Map(), deps());
      expect(viewsOf(r.doc)).toEqual([]);
      expect(r.warnings).toEqual(["page 1 : 2 objets illisibles ignorés"]);
    });
    it("OH67 H5 : copie .iwb d'un document né d'un tableau importé : « 1 tableau non exporté »", async () => {
      const r = await buildBoardDocument(fakeCore, onePage([TABLE]), new Map(), deps());
      expect((await boardListOf(r.doc, r.assets, "iwb")).warnings).toEqual(["1 tableau non exporté"]);
    });
  });
  ```

- [ ] **Étape 2 : lancer le test, constater l'échec.** Synchroniser (commande 1), puis
  `ssh vm-bureau 'export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH; cd ~/.cache/tmp/oh67-clone/apps/web && nice -n 19 npx vitest run src/app/board-io.test.ts 2>&1 | tail -25'`
  Attendu : `FAIL ` sur les tests `OH67 D18`, `D14`, `D19`, `H5` (le cas provisoire de T2 compte le tableau illisible :
  `page 1 : 1 objet illisible ignoré`) ; `OH67 D8b` passe déjà.

- [ ] **Étape 3 : import, `apps/web/src/app/board-io.ts`.** Ligne neuve après `import { layoutRich, measureOrFallback, richBoxHeight } from "../engine/text-layout";` :
  ```ts
  import { TABLE_LINE_WIDTH, TABLE_PADDING } from "../engine/table-geom";
  ```

- [ ] **Étape 4 : repli, juste avant `/** Ids écrits pour \`o\` …` (`place`, `:331`)** :
  ```ts
  type BoardTable = Extract<BoardObject, { kind: "table" }>;
  /** D14 : écart d'épaisseur au-delà duquel le trait du PDF devient une bordure de case. */
  const BORDER_DIFF = 0.25;

  /** OH67 (D19, H13) : repli d'un tableau refusé par le cœur, par les chemins de `place`, dans le repère du tableau (`m`) :
   *  fonds de case en rectangles pleins, un trait par bord hors zone fusionnée, un texte par case à sa boîte intérieure,
   *  avec ses segments et son alignement horizontal. */
  function tableFallback(o: BoardTable): BoardObject[] {
    const xs = [0];
    for (const w of o.cols) xs.push(xs.at(-1)! + w);
    const ys = [0];
    for (const h of o.rows) ys.push(ys.at(-1)! + h);
    const nc = o.cols.length;
    const nr = o.rows.length;
    const zone = new Array<number>(nr * nc).fill(-1);
    o.merges.forEach((g, k) => {
      for (let r = g.row; r < g.row + g.rows; r++) for (let c = g.col; c < g.col + g.cols; c++) zone[r * nc + c] = k;
    });
    const same = (r0: number, c0: number, r1: number, c1: number): boolean => r1 < nr && c1 < nc && zone[r0 * nc + c0]! >= 0 && zone[r0 * nc + c0] === zone[r1 * nc + c1];
    const rect = (c: { readonly row: number; readonly col: number }): [number, number, number, number] => {
      const g = o.merges.find((x) => x.row === c.row && x.col === c.col);
      return [xs[c.col]!, ys[c.row]!, xs[c.col + (g?.cols ?? 1)]!, ys[c.row + (g?.rows ?? 1)]!];
    };
    const out: BoardObject[] = [];
    for (const c of o.cells) {
      if (c.fill === null) continue;
      const [x0, y0, x1, y1] = rect(c);
      out.push({ kind: "shape", shape: "rect", m: o.m, x0, y0, x1, y1, color: c.fill, width: 1, fill: c.fill });
    }
    const line = (x0: number, y0: number, x1: number, y1: number): void => {
      out.push({ kind: "shape", shape: "line", m: o.m, x0, y0, x1, y1, color: o.color, width: o.width, fill: null });
    };
    for (let r = 0; r <= nr; r++) for (let c = 0; c < nc; c++) if (!(r > 0 && same(r - 1, c, r, c))) line(xs[c]!, ys[r]!, xs[c + 1]!, ys[r]!);
    for (let c = 0; c <= nc; c++) for (let r = 0; r < nr; r++) if (!(c > 0 && same(r, c - 1, r, c))) line(xs[c]!, ys[r]!, xs[c]!, ys[r + 1]!);
    for (const c of o.cells) {
      if (c.spans.length === 0) continue;
      const [x0, y0, x1, y1] = rect(c);
      out.push({
        kind: "text", m: o.m, x: x0 + TABLE_PADDING, y: y0 + TABLE_PADDING, boxWidth: Math.max(1, x1 - x0 - 2 * TABLE_PADDING), boxHeight: Math.max(1, y1 - y0 - 2 * TABLE_PADDING),
        size: o.size, color: c.spans[0]!.attrs.color ?? o.color, spans: c.spans, ...(c.ha !== undefined ? { align: c.ha } : {}),
      });
    }
    return out;
  }

  /** OH67 (D18, DA3) : `ImportTable` (textes bruts, hauteurs, fusions), ids relus par `element`, puis largeurs, segments,
   *  alignements, fonds et bordure par les commandes existantes. Refus du cœur : tableau retiré, repli (D19) ; forme
   *  impossible (aucune ligne, taille ou épaisseur nulle, matrice refusée) : objet illisible (D8b). */
  async function placeTable(ctx: Ctx, o: BoardTable): Promise<string[]> {
    const nc = o.cols.length;
    const nr = o.rows.length;
    if (!validMatrix(o.m) || nc === 0 || nr === 0 || !o.cols.every(positive) || !o.rows.every(positive) || !positive(o.size) || !positive(o.width)) {
      ctx.notes.skipped++;
      return [];
    }
    const cells = new Array<string>(nr * nc).fill("");
    for (const c of o.cells) cells[c.row * nc + c.col] = c.spans.map((sp) => sp.text).join("");
    let id: string | null = null;
    try {
      id = ctx.draft.apply({ type: "ImportTable", page: ctx.page, matrix: o.m, colWidth: o.cols[0]!, rowHeights: o.rows, cols: nc, cells, merges: o.merges.map((g) => [g.row, g.col, g.rows, g.cols] as const), color: o.color, size: o.size }).ids[0] ?? null;
      if (id === null) throw new Error("tableau non posé");
      const tid = id;
      const el = ctx.draft.element(tid);
      if (el?.kind !== "table") throw new Error("tableau illisible");
      const colIds = el.table.cols.map((c) => c.id);
      const rowIds = el.table.rows.map((r) => r.id);
      const widths = o.cols.flatMap((w, j) => (w === o.cols[0] ? [] : [[colIds[j]!, w] as const]));
      if (widths.length > 0) ctx.draft.apply({ type: "SetTableLineSizes", id: tid, cols: widths, rows: [] });
      for (const c of o.cells) {
        const at = { row: rowIds[c.row]!, col: colIds[c.col]! };
        const content = cells[c.row * nc + c.col]!;
        if (content !== "") ctx.draft.apply({ type: "SetTableCell", id: tid, ...at, content, spans: c.spans });
        if (c.ha !== undefined) ctx.draft.apply({ type: "SetTableLook", id: tid, from: at, to: at, look: { key: "ha", value: c.ha } });
        if (c.va !== undefined) ctx.draft.apply({ type: "SetTableLook", id: tid, from: at, to: at, look: { key: "va", value: c.va } });
        if (c.fill !== null) ctx.draft.apply({ type: "SetTableFill", id: tid, ...at, fill: c.fill });
      }
      if (Math.abs(o.width - TABLE_LINE_WIDTH) > BORDER_DIFF) {
        ctx.draft.apply({ type: "SetTableLook", id: tid, from: { row: rowIds[0]!, col: colIds[0]! }, to: { row: rowIds[nr - 1]!, col: colIds[nc - 1]! }, look: { key: "border", value: [o.color, Math.min(32, o.width), "solid"] as const } });
      }
      return [tid];
    } catch {
      if (id !== null) dropQuietly(ctx, [id]);
      const ids: string[] = [];
      for (const f of tableFallback(o)) ids.push(...(await place(ctx, f)));
      return ids;
    }
  }
  ```

- [ ] **Étape 5 : brancher `place`.** Le cas provisoire de T2 en tête du `switch` de `place` devient :
  ```ts
      case "table":
        return placeTable(ctx, o);
  ```

- [ ] **Étape 6 : lancer les tests.** Synchroniser, puis
  `ssh vm-bureau 'export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH; cd ~/.cache/tmp/oh67-clone/apps/web && nice -n 19 npx vitest run src/app/board-io.test.ts src/platform/board-list.test.ts --reporter=verbose 2>&1 | grep -E "OH67|Test Files|Tests |FAIL" | tail -20 && nice -n 19 npx tsc --noEmit 2>&1 | tail -15'`
  Attendu : onze lignes `✓ … OH67` (6 ici, 5 de T2), `Test Files  2 passed (2)`, aucun `FAIL `, aucune ligne `error TS`.

- [ ] **Étape 7 : commit et push.**
  ```bash
  git -C /Users/jeromedenis/.cache/tmp/oh67-clone add apps/web/src/app/board-io.ts apps/web/src/app/board-io.test.ts
  git -C /Users/jeromedenis/.cache/tmp/oh67-clone -c user.name=jejeasterix -c user.email=jejeasterix@users.noreply.github.com commit -m "feat(oh67): place recognised tables with existing table commands, lossless fallback when refused" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
  git -C /Users/jeromedenis/.cache/tmp/oh67-clone push origin feat/oh67-tableaux-pdf
  ```

---

<a id="tache-t4"></a>
### Tâche T4 — [lot A] Intégration dans la page extraite et polices des cases

**Objectif.** `pdfPageToBoard` reçoit la reconnaissance en paramètre (défaut : `findPdfTables`), retire les
sous-chemins et les tronçons consommés, et pose chaque tableau en objet `table` à l'ordre de son premier sous-chemin ;
les textes restants passent au-dessus comme aujourd'hui. Les segments de case viennent de `spansOf` (mêmes couleur,
police, gras, italique, taille, polices vues). `withFonts` réécrit aussi les polices des cases. Une page sans tableau
sort à l'identique. Cadrage : D3, D10, D11, D15, D16, D20, D21, D34, DA4.

**Fichiers.**
- Modifier : `apps/web/src/platform/pdf-board.ts` (en-tête, import, déclaration de `spansOf` `:172`, constante après `:44`, `textObjects` `:220-245`, `tableObject` neuve avant `pdfPageToBoard`, `pdfPageToBoard` `:247-288`), `apps/web/src/platform/pdf-board.test.ts` (imports en tête, `describe` en fin), `apps/web/src/app/pdf-editable.ts` (`obj` de `withFonts`, `:69`), `apps/web/src/app/pdf-editable.test.ts` (import en tête, un `it` en fin)

**Interfaces.**
- Consomme (T1) : `findPdfTables(p: PdfPageObjects): PdfTables`, `NO_PDF_TABLES`, `PdfTable` (`order`, `xs`, `ys` en points, `merges`, `cells[].lines`, `cells[].fill`, `ha`, `va`, `stroke`, `width`), `PdfTables` (`tables`, `subpaths`, `items`).
- Consomme (T2) : objet `table` de `BoardObject` (`m`, `cols`, `rows`, `color`, `width`, `size`, `merges`, `cells[]` `{ row, col, spans, fill, ha?, va? }`).
- Produit (lu par T5, la CLI, le Worker) : `export function pdfPageToBoard(p: PdfPageObjects, index: number, find: (p: PdfPageObjects) => PdfTables = findPdfTables): PdfBoardPage` ; `function spansOf(p: PdfPageObjects, piece: { readonly items: readonly number[] }, s: number, seen: Map<string, PdfFontSeen>)` (privée) ; `function textObjects(p, s, skip: ReadonlySet<number> = new Set(), seen: Map<string, PdfFontSeen> = new Map())` (privée).
- Réutilise : `apps/web/src/platform/pdf-board.ts:172` (`spansOf`), `:141` (`mostFrequent`) — appelés dans le module par `tableObject` ; seule la déclaration de `spansOf` s'élargit à `{ readonly items: readonly number[] }`. Écart à D33 assumé : aucun `export` ajouté, `tableObject` vivant dans ce fichier.
- Réutilise : `apps/web/src/platform/pdf-board.ts:220` (`textObjects`), `:247` (`pdfPageToBoard`) — étendus : `textObjects(p, s, skip, seen)`, `pdfPageToBoard(p, index, find = findPdfTables)`.
- Réutilise : `apps/web/src/app/pdf-editable.ts:69` (`withFonts`, `obj`) — branche `table` ajoutée.

**Test et commande bornée.** `cd apps/web && npx vitest run src/platform/pdf-board.test.ts src/app/pdf-editable.test.ts`
sur la VM ; réussite : `Test Files  2 passed (2)`, 6 noms `OH67` dans `pdf-board.test.ts` dont `OH67 D34 : pages
douteuses`, 1 nom `OH67 (D11)` dans `pdf-editable.test.ts` (`--reporter=verbose`) ; échec : `FAIL `. Puis
`pnpm --filter @roomboard/web build` : `✓ built in`, aucune ligne `error TS`.

**Preuve visuelle.** Aucune ici (l'essai navigateur est T8).

**Contraintes** (recopiées de « Global Constraints ») :
- Édition sur le Mac, dans `/Users/jeromedenis/.cache/tmp/oh67-clone` (branche `feat/oh67-tableaux-pdf`). Aucun build, test, wasm-pack ni mesure sur le Mac (8 Go) : tout ce qui s'exécute tourne sur la VM, après synchronisation (bloc « Commandes »). `CARGO_BUILD_JOBS=2`, `nice -n 19` ; `CARGO_TARGET_DIR=~/.cache/tmp/oh67-target` pour un cargo lancé à la main (aucun ici).
- Test rouge d'abord : le test écrit échoue avant le code, pour la raison annoncée.
- Ce qui peut vivre côté TS y vit : aucun Rust changé, aucun plafond Wasm baissé ni relevé, `opt-level = "z"` refusé ; marge du module principal sous 40 Ko : arrêt et rapport.
- Aucun seuil ni délai de test relevé ; aucun test désactivé, sauté (`.skip`, `.only`, `describe.skip`) ni retiré.
- Git : `git add` fichier par fichier ; jamais `git add -A`, `git add .`, `--all`, `commit -a`, `--force`, `git tag`, `gh release`. Auteur `jejeasterix <jejeasterix@users.noreply.github.com>`, message en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, puis `git push origin feat/oh67-tableaux-pdf` sans `--force`.
- Corpus : PDF fabriqués par pdf-lib dans les fabriques, ou par LibreOffice en ligne de commande sur la VM ; aucun fichier téléchargé dans le dépôt ; aucun service distant, aucun modèle d'IA, aucune dépendance neuve (ni GPL, LGPL, AGPL).
- Tactile d'abord (cibles ≥ 48 px, équivalent clavier) ; mots de tous les jours à l'écran ; aucun libellé neuf (D22).
- Chantiers voisins (PR 120 OG91, PR 112 OH1 ; aussi PR 119, 121, 115, 113 et la branche OH69) : ajouts seulement. Blocs à ne pas réécrire (lignes de la base `466e7baf`) : `board-list.ts:14-20`, `:38-44`, `:179-217`, `:400-423` ; `board-io.ts:390-398` ; `pdf-board.ts:179-200` ; `pdf-editable.ts` après `:72`. Fichiers à ne pas toucher : `table-geom.ts`, `text-layout.ts`, `canvas2d.ts`, `pdf-objects.ts`, `pdf-objects-reader.ts`, `og58-corpus.py`, `open-export.ts`, `crates/**`.
- Un seul sous-agent à la fois sur le Mac : les tâches passent en séquence, dans le même clone.

**Interdits.** Toucher le corps de `spansOf`, `textOf`, `turnedOf` (`pdf-board.ts:173-218`, bloc de la PR 120) ;
changer l'échelle, le portrait, les flèches ou le fond de page ; réécrire le corps de `withFonts` au-delà de la ligne
`obj` ; filtrer les chemins vidés hors du tableau `paths` (ils gardent leur indice : aucune paire « fond puis contour »
neuve, D34).

**Terminé quand.** Les tests nommés passent avec le reste des deux fichiers et `pdf-tables.test.ts`, le build web passe,
le commit est poussé. Rapport : `Réutilisation : appelé spansOf, mostFrequent, textObjects, pdfPageToBoard, withFonts`
ou `Réutilisation : écart — <pourquoi>`.

**Commandes.**
```bash
# 1. Synchroniser le Mac vers la VM (avant chaque commande qui s'exécute) ; .git, node_modules, target, dist et
#    modules Wasm de la VM sont exclus, donc ni écrasés ni effacés par --delete.
rsync -a --delete --exclude .git --exclude node_modules --exclude target --exclude dist --exclude dist-proto \
  --exclude /apps/web/src/wasm/ --exclude /apps/web/src/wasm-formats/ --exclude /apps/desktop/src-tauri/gen/ \
  /Users/jeromedenis/.cache/tmp/oh67-clone/ vm-bureau:.cache/tmp/oh67-clone/
# 2. Lancer sur la VM (forme générale ; <dossier> = vide pour la racine, apps/web ou apps/cli)
ssh vm-bureau 'export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH CARGO_BUILD_JOBS=2; cd ~/.cache/tmp/oh67-clone/<dossier> && nice -n 19 <commande> 2>&1 | tail -40'
# 3. Commit et push (Mac)
git -C /Users/jeromedenis/.cache/tmp/oh67-clone add <chemin> …
git -C /Users/jeromedenis/.cache/tmp/oh67-clone -c user.name=jejeasterix -c user.email=jejeasterix@users.noreply.github.com commit -m "<message>" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git -C /Users/jeromedenis/.cache/tmp/oh67-clone push origin feat/oh67-tableaux-pdf
```
Motif d'échec (profil) : `FAIL `, `error TS`, `test result: FAILED`, `error[`, code de sortie non nul.
Dans les étapes, les blocs de code sont indentés de deux espaces par la liste : retirer cette indentation avant de lancer (une fin de heredoc, `VM` ou `TS`, commence sa ligne).

**Étapes.**

- [ ] **Étape 1 : écrire les tests qui échouent.** En tête de `apps/web/src/platform/pdf-board.test.ts`, lignes à part :
  ```ts
  import { beforeAll } from "vitest";
  import { pdfTableaux, TABLEAUX } from "../../../../scripts/essais/fabriques/pdf.mjs";
  import { NO_PDF_TABLES } from "./pdf-tables";
  ```
  En fin du même fichier :
  ```ts
  type TableObj = Extract<BoardObject, { kind: "table" }>;
  const tablesIn = (objs: readonly BoardObject[]): TableObj[] => objs.filter((o): o is TableObj => o.kind === "table");
  const r2 = (v: number): number => Math.round(v * 100) / 100;
  const lineSub = (x0: number, y0: number, x1: number, y1: number) => ({ kind: "line" as const, points: [x0, y0, x1, y1], closed: false, box: [Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0)] as const });
  /** Grille 2 × 2 de cases 100 × 24 au coin (72, 100) d'une page 612 × 792 : un chemin par trait, ordres first, first + 1… */
  function grid2(first: number): PdfPath[] {
    const out: PdfPath[] = [];
    for (const y of [100, 124, 148]) out.push(path({ order: first + out.length, stroke: "#000000", width: 0.75, subpaths: [lineSub(72, y, 272, y)] }));
    for (const x of [72, 172, 272]) out.push(path({ order: first + out.length, stroke: "#000000", width: 0.75, subpaths: [lineSub(x, 100, x, 148)] }));
    return out;
  }
  const S612 = 1920 / 612;

  describe("OH67 : tableaux dans la page (D15, D17, D20, D21, D34)", () => {
    it("OH67 D20, D21 : grille synthétique → un objet table à l'ordre de son premier trait, entre la forme d'avant et celle d'après ; tronçon repris retiré des textes", () => {
      const before = path({ order: 0, fill: "#ff0000", subpaths: [rect(300, 300, 20, 20)] });
      const after = path({ order: 50, fill: "#00ff00", subpaths: [rect(300, 400, 20, 20)] });
      const items = [item({ str: "Gaz", x: 75, baseline: 112.12, size: 12 }), item({ str: "Hors", x: 400, baseline: 112.12, size: 12 })];
      const r = pdfPageToBoard(page(items, [[0], [1]], [{ lines: [0] }, { lines: [1] }], { paths: [before, ...grid2(1), after] }, 612, 792), 0);
      expect(r.page.objects.map((o) => (o.kind === "shape" ? o.fill : o.kind))).toEqual(["#ff0000", "table", "#00ff00", "text"]);
      const [t] = tablesIn(r.page.objects);
      expect([t!.cols, t!.rows, t!.m]).toEqual([[r2(100 * S612), r2(100 * S612)], [r2(24 * S612), r2(24 * S612)], [1, 0, 0, 1, r2(72 * S612), r2(100 * S612)]]);
      expect([t!.color, t!.width]).toEqual(["#000000", r2(0.75 * S612)]);
      expect(t!.cells).toEqual([{ row: 0, col: 0, spans: [{ text: "Gaz", attrs: { color: "#000000", size: r2(12 * S612), font: "Helvetica" } }], fill: null }]);
      expect(texts(r.page.objects).map((x) => x.spans.map((sp) => sp.text).join(""))).toEqual(["Hors"]);
    });
    it("OH67 D15 : tableau sans texte : taille de 12 pt mise à l'échelle ; cases à fond seul gardées ; le fond est repris", () => {
      const fond = path({ order: 0, fill: "#d9e2f3", subpaths: [rect(72, 100, 200, 24)] });
      const r = pdfPageToBoard(page([], [], [], { paths: [fond, ...grid2(1)] }, 612, 792), 0);
      expect(r.page.objects).toHaveLength(1);
      const [t] = tablesIn(r.page.objects);
      expect(t!.size).toBe(r2(12 * S612));
      expect(t!.cells).toEqual([{ row: 0, col: 0, spans: [], fill: "#d9e2f3" }, { row: 0, col: 1, spans: [], fill: "#d9e2f3" }]);
    });
    it("OH67 D11 : police vue seulement dans une case : rendue dans les polices de la page", () => {
      const r = pdfPageToBoard(page([item({ str: "Gaz", x: 75, baseline: 112.12, size: 12, font: "Calibri" })], [[0]], [{ lines: [0] }], { paths: grid2(1) }, 612, 792), 0);
      expect(tablesIn(r.page.objects)).toHaveLength(1);
      expect(r.fonts.map((f) => f.family)).toEqual(["Calibri"]);
    });
  });

  describe("OH67 : pdf.js réel (D17, D34, S1, S4)", () => {
    let tab: PdfPageObjects[] = [];
    let diapos: PdfPageObjects[] = [];
    beforeAll(async () => {
      const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
      const read = async (bytes: Uint8Array, nums: number[]): Promise<PdfPageObjects[]> => {
        const task = pdfjs.getDocument({ data: bytes, fontExtraProperties: true, isOffscreenCanvasSupported: false, verbosity: 0 });
        try {
          const doc = await task.promise;
          const out: PdfPageObjects[] = [];
          for (const n of nums) out.push(await extractPdfPage((await doc.getPage(n)) as unknown as PdfjsObjectsPage, pdfjs.OPS as unknown as PdfjsOps));
          return out;
        } finally {
          await task.destroy();
        }
      };
      const png1 = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="), (c) => c.charCodeAt(0));
      tab = await read(await pdfTableaux(pdfLib), [1, 2, 3, 4]);
      diapos = await read(await pdfDiapos(pdfLib, png1), [2, 4]);
    }, 60_000);
    it("OH67 D34 : pages douteuses (tableaux p. 2 et 4, diapos p. 2 et 4) : sortie et flux identiques à la page sans reconnaissance", () => {
      for (const [p, i] of [[tab[1]!, 1], [tab[3]!, 3], [diapos[0]!, 1], [diapos[1]!, 3]] as const) {
        const a = pdfPageToBoard(p, i);
        const b = pdfPageToBoard(p, i, () => NO_PDF_TABLES);
        expect(a).toEqual(b);
        expect(encodeBoardList([a.page])).toEqual(encodeBoardList([b.page]));
      }
    });
    it("OH67 S1 : tableaux p. 1 → un objet table 4 × 5 : « Gaz » gras sur son fond, « Débit » à droite ; plus aucun trait ni texte de la grille", () => {
      const r = pdfPageToBoard(tab[0]!, 0);
      const S = 1920 / TABLEAUX.w;
      const tables = tablesIn(r.page.objects);
      expect(tables).toHaveLength(1);
      const t = tables[0]!;
      t.cols.forEach((w, j) => expect(w).toBeCloseTo(TABLEAUX.cols[j]! * S, 0));
      expect(t.rows).toHaveLength(5);
      expect(t.m[4]).toBeCloseTo(TABLEAUX.x * S, 0);
      expect(t.m[5]).toBeCloseTo(TABLEAUX.top * S, 0);
      const at = (row: number, col: number) => t.cells.find((c) => c.row === row && c.col === col);
      expect(at(0, 0)!.spans.map((sp) => sp.text).join("")).toBe("Gaz");
      expect(at(0, 0)!.spans[0]!.attrs.bold).toBe(true);
      expect(at(0, 0)!.fill).toBe(TABLEAUX.fill);
      expect([1, 2, 3, 4].map((row) => at(row, 3)!.ha)).toEqual(["right", "right", "right", "right"]);
      expect(t.size).toBe(r2(TABLEAUX.size * S));
      expect(r.page.objects.filter((o) => o.kind === "shape")).toEqual([]);
      expect(texts(r.page.objects).map((x) => x.spans.map((sp) => sp.text).join(""))).toEqual([TABLEAUX.titre.text]);
      expect(r.fonts.some((f) => f.family === "Helvetica")).toBe(true);
    });
    it("OH67 D17 : le flux de la page 1 se relit : un objet table, mêmes cases, mêmes textes, mêmes fonds", () => {
      const r = pdfPageToBoard(tab[0]!, 0);
      const d = encodeBoardList([r.page]);
      const back = decodeBoardList(d.ops, d.texts)[0]!;
      expect(back.objects.map((o) => o.kind)).toEqual(r.page.objects.map((o) => o.kind));
      const shape = (t: TableObj) => t.cells.map((c) => [c.row, c.col, c.spans.map((sp) => sp.text).join(""), c.fill, c.ha ?? null]);
      expect(shape(tablesIn(back.objects)[0]!)).toEqual(shape(tablesIn(r.page.objects)[0]!));
    });
  });
  ```
  En tête de `apps/web/src/app/pdf-editable.test.ts`, ligne à part : `import type { BoardObject } from "../platform/board-list";`.
  En fin du `describe` qui contient `withFonts : une police vue sur plusieurs pages` (`:156`), juste après ce test :
  ```ts
    it("OH67 (D11) : withFonts réécrit aussi les polices des cases d'un tableau, un seul avis", () => {
      const table: BoardObject = { kind: "table", m: [1, 0, 0, 1, 0, 0], cols: [200, 200], rows: [60], color: "#000000", width: 2, size: 24, merges: [], cells: [{ row: 0, col: 0, spans: [{ text: "Gaz", attrs: { size: 24, font: "Calibri" } }], fill: null }] };
      const r = withFonts([{ background: null, objects: [table] }], [{ family: "Calibri", genre: "sans" }], (f) => f === "Carlito");
      const out = r.pages[0]!.objects[0]!;
      expect(out.kind === "table" ? out.cells[0]!.spans[0]!.attrs.font : null).toBe("Carlito");
      expect(r.lines).toHaveLength(1);
    });
  ```

- [ ] **Étape 2 : lancer les tests, constater l'échec.** Synchroniser (commande 1), puis
  `ssh vm-bureau 'export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH; cd ~/.cache/tmp/oh67-clone/apps/web && nice -n 19 npx vitest run src/platform/pdf-board.test.ts src/app/pdf-editable.test.ts 2>&1 | tail -30'`
  Attendu : `FAIL ` sur `OH67 D20, D21`, `OH67 D15`, `OH67 D11`, `OH67 S1`, `OH67 D17` et `OH67 (D11)` (aucun
  objet `table` ; police non réécrite) ; `OH67 D34` passe déjà (garde).

- [ ] **Étape 3 : `apps/web/src/platform/pdf-board.ts`, en-tête et import.** À la fin du commentaire d'en-tête (avant
  ` */`, ligne 7), ajouter la ligne :
  ```ts
   * OH67 : tableaux reconnus (`findPdfTables`) posés en objets `table` ; leurs sous-chemins et tronçons quittent la page.
  ```
  Ligne neuve après l'import de `./pdf-objects` (`:13`) :
  ```ts
  import { findPdfTables, type PdfTable, type PdfTables } from "./pdf-tables";
  ```
  Après `export const PIECE_GAP = 1.5;` (`:44`) :
  ```ts
  /** OH67 (D15) : taille d'un tableau sans texte, 12 pt mis à l'échelle. */
  const EMPTY_TABLE_SIZE = 12;
  ```

- [ ] **Étape 4 : déclaration de `spansOf` (`:172`, ligne seule).**
  ```ts
  function spansOf(p: PdfPageObjects, piece: { readonly items: readonly number[] }, s: number, seen: Map<string, PdfFontSeen>): Array<{ text: string; look: Look }> {
  ```

- [ ] **Étape 5 : `textObjects` (`:220-245`).** La signature et la première ligne deviennent :
  ```ts
  function textObjects(p: PdfPageObjects, s: number, skip: ReadonlySet<number> = new Set(), seen: Map<string, PdfFontSeen> = new Map()): { objects: BoardObject[]; fonts: PdfFontSeen[]; visible: number } {
    // OH67 (D21) : tronçons repris par un tableau retirés des lignes avant le groupement ; un bloc vidé disparaît.
    const pieces = p.lines.map((l) => piecesOf(p, skip.size === 0 ? l : { ...l, items: l.items.filter((k) => !skip.has(k)) }));
  ```
  et la ligne `const seen = new Map<string, PdfFontSeen>();` (`:235`) est retirée (le paramètre la remplace). Le reste
  de la fonction ne change pas (`visible` compte toujours tous les tronçons visibles, D21).

- [ ] **Étape 6 : `tableObject`, juste avant `export function pdfPageToBoard`.**
  ```ts
  /** OH67 (D10, D11, D15, D16) : tableau reconnu → objet `table` du flux : frontières × `s`, coin par `m`, segments de
   *  chaque case par `spansOf` (lignes jointes par `\n` comme `textOf`), taille la plus fréquente des segments. */
  function tableObject(p: PdfPageObjects, t: PdfTable, s: number, seen: Map<string, PdfFontSeen>): BoardObject {
    const sizes: number[] = [];
    const cells = t.cells.flatMap((c) => {
      const ls = c.lines.map((items) => spansOf(p, { items }, s, seen)).filter((l) => l.some((sp) => !BLANK.test(sp.text)));
      const spans: TextSpan[] = [];
      ls.forEach((l, k) =>
        l.forEach((sp, j) => {
          sizes.push(sp.look.size);
          spans.push({ text: k < ls.length - 1 && j === l.length - 1 ? `${sp.text}\n` : sp.text, attrs: attrsOf(sp.look) });
        }),
      );
      if (spans.length === 0 && c.fill === null) return [];
      return [{ row: c.row, col: c.col, spans, fill: c.fill, ...(c.ha !== undefined ? { ha: c.ha } : {}), ...(c.va !== undefined ? { va: c.va } : {}) }];
    });
    const steps = (v: readonly number[]): number[] => v.slice(1).map((x, k) => r2((x - v[k]!) * s));
    return {
      kind: "table", m: [1, 0, 0, 1, r2(t.xs[0]! * s), r2(t.ys[0]! * s)], cols: steps(t.xs), rows: steps(t.ys), color: t.stroke,
      width: r2(Math.max(t.width, 0.5) * s), size: sizes.length === 0 ? r2(EMPTY_TABLE_SIZE * s) : mostFrequent(sizes), merges: t.merges, cells,
    };
  }
  ```

- [ ] **Étape 7 : `pdfPageToBoard` (`:247-288`), en entier.**
  ```ts
  export function pdfPageToBoard(p: PdfPageObjects, index: number, find: (p: PdfPageObjects) => PdfTables = findPdfTables): PdfBoardPage {
    const s = PAGE_WIDTH / p.w;
    const found = find(p);
    // OH67 (D3, DA4) : sous-chemins repris par un tableau retirés ; un chemin vidé garde son indice (aucune paire neuve, D34).
    const paths =
      found.subpaths.size === 0
        ? p.paths
        : p.paths.map((q, i) => {
            const gone = found.subpaths.get(i);
            return gone === undefined ? q : { ...q, subpaths: q.subpaths.filter((_, k) => !gone.has(k)) };
          });
    const drawn: Array<{ readonly order: number; readonly o: BoardObject }> = [];
    let background: string | null = null;
    const arrows = arrowTips(paths);
    for (let i = 0; i < paths.length; i++) {
      if (arrows.absorbed.has(i)) continue;
      const q = paths[i]!;
      if (q.subpaths.length === 0) continue;
      let stroke = q.stroke;
      let width = q.width;
      const next = paths[i + 1];
      // D12 : remplissage puis contour du même tracé (LibreOffice) : un seul objet.
      if (q.fill !== null && q.stroke === null && next !== undefined && !arrows.absorbed.has(i + 1) && next.fill === null && next.stroke !== null && sameGeometry(q, next)) {
        stroke = next.stroke;
        width = next.width;
        i++;
      }
      const full = fullPageColor(q, p);
      if (full !== null) {
        if (full !== "#ffffff") background = full;
        continue;
      }
      const objs = q.subpaths.flatMap((sub) => subpathObjects(sub, q.fill, stroke, width, s, arrows.tip.get(i) ?? null));
      if (objs.length === 1) drawn.push({ order: q.order, o: objs[0]! });
      else if (objs.length > 1) drawn.push({ order: q.order, o: { kind: "group", children: objs } });
    }
    const seen = new Map<string, PdfFontSeen>();
    // OH67 (D20) : un tableau prend l'ordre du premier sous-chemin qu'il consomme.
    for (const tb of found.tables) drawn.push({ order: tb.order, o: tableObject(p, tb, s, seen) });
    const files = new Map<string, string>();
    const pixels: PdfBoardPixels[] = [];
    for (const im of p.images) {
      let path = files.get(im.key);
      if (path === undefined) {
        path = `images/p${index + 1}-${im.key.replace(/[^A-Za-z0-9_-]/g, "_")}.png`;
        files.set(im.key, path);
        pixels.push({ path, w: im.pxw, h: im.pxh, channels: im.channels, data: im.data });
      }
      drawn.push({ order: im.order, o: { kind: "image", m: composeMatrix([s, 0, 0, s, 0, 0], im.matrix), x: 0, y: 0, w: im.pxw, h: im.pxh, path } });
    }
    drawn.sort((a, b) => a.order - b.order);
    const t = textObjects(p, s, found.items, seen);
    const page: BoardListPage = { background, ...(p.h / p.w >= PORTRAIT_RATIO ? { portrait: true as const } : {}), objects: [...drawn.map((d) => d.o), ...t.objects] };
    return { page, pixels, fonts: t.fonts, visibleChars: t.visible };
  }
  ```

- [ ] **Étape 8 : `apps/web/src/app/pdf-editable.ts:69`, ligne `obj` de `withFonts`.**
  ```ts
    const obj = (o: BoardObject): BoardObject =>
      o.kind === "text" ? { ...o, spans: o.spans.map(span) } : o.kind === "table" ? { ...o, cells: o.cells.map((c) => ({ ...c, spans: c.spans.map(span) })) } : o.kind === "group" ? { kind: "group", children: o.children.map(obj) } : o;
  ```

- [ ] **Étape 9 : lancer les tests et le build.** Synchroniser, puis
  `ssh vm-bureau 'export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH; cd ~/.cache/tmp/oh67-clone/apps/web && nice -n 19 npx vitest run src/platform/pdf-board.test.ts src/app/pdf-editable.test.ts src/platform/pdf-tables.test.ts src/app/board-io.test.ts --reporter=verbose 2>&1 | grep -E "OH67|Test Files|Tests |FAIL" | tail -25'`
  Attendu : `Test Files  4 passed (4)`, six lignes `✓ … OH67` de `pdf-board.test.ts` dont `OH67 D34 : pages douteuses`,
  une `✓ … OH67 (D11) : withFonts`, aucun `FAIL `. Puis
  `ssh vm-bureau 'export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH; cd ~/.cache/tmp/oh67-clone && nice -n 19 pnpm --filter @roomboard/web build 2>&1 | tail -15'`
  Attendu : `✓ built in`, aucune ligne `error TS`.

- [ ] **Étape 10 : commit et push.**
  ```bash
  git -C /Users/jeromedenis/.cache/tmp/oh67-clone add apps/web/src/platform/pdf-board.ts apps/web/src/platform/pdf-board.test.ts apps/web/src/app/pdf-editable.ts apps/web/src/app/pdf-editable.test.ts
  git -C /Users/jeromedenis/.cache/tmp/oh67-clone -c user.name=jejeasterix -c user.email=jejeasterix@users.noreply.github.com commit -m "feat(oh67): turn recognised PDF tables into table objects, untouched pages unchanged" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
  git -C /Users/jeromedenis/.cache/tmp/oh67-clone push origin feat/oh67-tableaux-pdf
  ```

---

<a id="tache-t5"></a>
### Tâche T5 — [lot A] CLI : tableaux en `--pdf editable` (D15 du profil)

**Objectif.** Aucune commande ni option neuve : `--pdf editable` (`state`, `import`, `convert`) sort déjà les tableaux,
par le même code que la page (T4). Mettre à jour ce que la règle D15 du profil exige : la note `.pdf` de `FORMAT_LOTS`,
ses tests, un test de bout en bout au vrai module et `scripts/essais/cli-essai.mjs`. Cadrage : D24, S1 (dernier pas),
S4 ; effet de bord `pdfDiapos` p. 4.

**Fichiers.**
- Modifier : `apps/cli/src/formats.ts` (ligne `.pdf`, `:65`), `apps/cli/src/formats.test.ts` (un `describe` en fin), `apps/cli/src/pdf.test.ts` (un import en tête, un `describeWasm` en fin), `scripts/essais/cli-essai.mjs` (un bloc après le bloc OG99, `:333-358`)

**Interfaces.**
- Consomme (T1) : `pdfTableaux(lib): Promise<Uint8Array>` (`scripts/essais/fabriques/pdf.mjs`).
- Consomme (T4) : `roomboard state <fichier.pdf> --pdf editable` rend, par page, des éléments `{ kind: "table", table: { cols: { id, width }[], rows: { id, height }[], cells: { row, col, text, spans, fill, ha?, va? }[], merges } }` (vue `TableElement`, `core/api.ts:448`).
- Consomme (CLI existante) : `main(argv, io)`, `memoryIO()`, `tmpDir()`, `pngBytes(w, h)`, `describeWasm`, `loadNodePdfjs()`, `nodeSession(io).deps.formats()` (`apps/cli/src/testing.ts`, `pdf-node.ts`, `session.ts`), `loadPdfLib()` (`web/src/platform/pdf-load`) ; dans l'essai : `cli(args)`, `verifie(nom, cond, détail)`, `pdfLib`, `dir`, `solidPng`.
- Produit : note `.pdf` de `formatRows()` contenant « tableaux à grille nette en tableaux » ; deux contrôles `OH67 :` dans `cli-essai.mjs`.

**Test et commande bornée.** `cd apps/cli && ROOMBOARD_WASM_REQUIRED=1 npx vitest run src/pdf.test.ts src/formats.test.ts`
sur la VM ; réussite : `Test Files  2 passed (2)`, noms `OH67 S1 —`, `OH67 S4 —`, `OH67 (D24)` présents
(`--reporter=verbose`), aucun test sauté (`skipped` absent) ; échec : `FAIL `. Puis `node scripts/essais/cli-essai.mjs` :
`CLI : OK`, deux lignes `ok — … OH67 :`.

**Preuve visuelle.** Aucune.

**Contraintes** (recopiées de « Global Constraints ») :
- Édition sur le Mac, dans `/Users/jeromedenis/.cache/tmp/oh67-clone` (branche `feat/oh67-tableaux-pdf`). Aucun build, test, wasm-pack ni mesure sur le Mac (8 Go) : tout ce qui s'exécute tourne sur la VM, après synchronisation (bloc « Commandes »). `CARGO_BUILD_JOBS=2`, `nice -n 19` ; `CARGO_TARGET_DIR=~/.cache/tmp/oh67-target` pour un cargo lancé à la main (aucun ici).
- Test rouge d'abord : le test écrit échoue avant le code, pour la raison annoncée.
- Ce qui peut vivre côté TS y vit : aucun Rust changé, aucun plafond Wasm baissé ni relevé, `opt-level = "z"` refusé ; marge du module principal sous 40 Ko : arrêt et rapport.
- Aucun seuil ni délai de test relevé ; aucun test désactivé, sauté (`.skip`, `.only`, `describe.skip`) ni retiré.
- Git : `git add` fichier par fichier ; jamais `git add -A`, `git add .`, `--all`, `commit -a`, `--force`, `git tag`, `gh release`. Auteur `jejeasterix <jejeasterix@users.noreply.github.com>`, message en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, puis `git push origin feat/oh67-tableaux-pdf` sans `--force`.
- Corpus : PDF fabriqués par pdf-lib dans les fabriques, ou par LibreOffice en ligne de commande sur la VM ; aucun fichier téléchargé dans le dépôt ; aucun service distant, aucun modèle d'IA, aucune dépendance neuve (ni GPL, LGPL, AGPL).
- Tactile d'abord (cibles ≥ 48 px, équivalent clavier) ; mots de tous les jours à l'écran ; aucun libellé neuf (D22).
- Chantiers voisins (PR 120 OG91, PR 112 OH1 ; aussi PR 119, 121, 115, 113 et la branche OH69) : ajouts seulement. Blocs à ne pas réécrire (lignes de la base `466e7baf`) : `board-list.ts:14-20`, `:38-44`, `:179-217`, `:400-423` ; `board-io.ts:390-398` ; `pdf-board.ts:179-200` ; `pdf-editable.ts` après `:72`. Fichiers à ne pas toucher : `table-geom.ts`, `text-layout.ts`, `canvas2d.ts`, `pdf-objects.ts`, `pdf-objects-reader.ts`, `og58-corpus.py`, `open-export.ts`, `crates/**`.
- Un seul sous-agent à la fois sur le Mac : les tâches passent en séquence, dans le même clone.
- Tests au vrai module sous `ROOMBOARD_WASM_REQUIRED=1` (un `describeWasm` sauté faute de `.wasm` est un échec, pas un succès).
- Écritures de la CLI seulement sur des fichiers temporaires (`tmpDir()`, `dir` de l'essai), jamais sur un fichier de Jérôme.

**Interdits.** Une commande, une option ou un code de sortie neufs ; toucher `session.ts`, `pdf-node.ts` ; modifier
l'import existant de la ligne 24 de `cli-essai.mjs` ou de la ligne 9 de `pdf.test.ts` (PR 120 : ajouts seulement) ;
relever le délai d'un test (les chargements vont dans des `beforeAll`, un par chargement, OH44).

**Terminé quand.** Les tests nommés passent au vrai module, `cli-essai.mjs` rend `CLI : OK`, le commit est poussé.
Rapport : `Réutilisation : appelé main/memoryIO/describeWasm de la CLI, cli()/verifie() de l'essai` ou
`Réutilisation : écart — <pourquoi>`.

**Commandes.**
```bash
# 1. Synchroniser le Mac vers la VM (avant chaque commande qui s'exécute) ; .git, node_modules, target, dist et
#    modules Wasm de la VM sont exclus, donc ni écrasés ni effacés par --delete.
rsync -a --delete --exclude .git --exclude node_modules --exclude target --exclude dist --exclude dist-proto \
  --exclude /apps/web/src/wasm/ --exclude /apps/web/src/wasm-formats/ --exclude /apps/desktop/src-tauri/gen/ \
  /Users/jeromedenis/.cache/tmp/oh67-clone/ vm-bureau:.cache/tmp/oh67-clone/
# 2. Lancer sur la VM (forme générale ; <dossier> = vide pour la racine, apps/web ou apps/cli)
ssh vm-bureau 'export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH CARGO_BUILD_JOBS=2; cd ~/.cache/tmp/oh67-clone/<dossier> && nice -n 19 <commande> 2>&1 | tail -40'
# 3. Commit et push (Mac)
git -C /Users/jeromedenis/.cache/tmp/oh67-clone add <chemin> …
git -C /Users/jeromedenis/.cache/tmp/oh67-clone -c user.name=jejeasterix -c user.email=jejeasterix@users.noreply.github.com commit -m "<message>" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git -C /Users/jeromedenis/.cache/tmp/oh67-clone push origin feat/oh67-tableaux-pdf
```
Motif d'échec (profil) : `FAIL `, `error TS`, `test result: FAILED`, `error[`, code de sortie non nul.
Dans les étapes, les blocs de code sont indentés de deux espaces par la liste : retirer cette indentation avant de lancer (une fin de heredoc, `VM` ou `TS`, commence sa ligne).

**Étapes.**

- [ ] **Étape 1 : écrire les tests qui échouent.** En fin de `apps/cli/src/formats.test.ts` :
  ```ts
  describe("FORMAT_LOTS : OH67", () => {
    it("OH67 (D24) : la note .pdf dit que --pdf editable rend les tableaux à grille nette en tableaux", () => {
      expect(formatRows().find((r) => r.ext === ".pdf")?.notes.join(" ")).toContain("tableaux à grille nette en tableaux");
    });
  });
  ```
  En tête de `apps/cli/src/pdf.test.ts`, ligne à part après l'import des fabriques : `import { pdfTableaux } from "../../../scripts/essais/fabriques/pdf.mjs";`
  En fin du même fichier :
  ```ts
  describeWasm("OH67 — tableaux d'un PDF dans la CLI (D24)", () => {
    // OH44 : un chargement par hook, hors du délai des tests.
    beforeAll(async () => {
      await loadNodePdfjs();
    });
    beforeAll(async () => {
      await import("pdfjs-dist/legacy/build/pdf.mjs");
    });
    beforeAll(async () => {
      await (await nodeSession(memoryIO())).deps.formats();
    });
    beforeAll(async () => {
      await loadPdfLib();
    });
    const stateOf = async (file: string): Promise<Json> => {
      const st = memoryIO();
      expect(await main(["state", file, "--pdf", "editable"], st)).toBe(0);
      return st.json()[0];
    };
    const tablesOf = (s: Json, i: number): Json[] => s.pages[i].elements.filter((e: Json) => e.kind === "table");
    it("OH67 S1 — state tableaux.pdf --pdf editable : page 1 = un tableau 4 × 5 qui contient « Gaz » ; pages 2 et 4 sans tableau", async () => {
      const src = join(tmpDir(), "tableaux.pdf");
      writeFileSync(src, await pdfTableaux(await loadPdfLib()));
      const s = await stateOf(src);
      expect(tablesOf(s, 0)).toHaveLength(1);
      const t = tablesOf(s, 0)[0].table;
      expect([t.cols.length, t.rows.length]).toEqual([4, 5]);
      expect(t.cells.some((c: Json) => c.text === "Gaz")).toBe(true);
      expect([tablesOf(s, 1), tablesOf(s, 3)]).toEqual([[], []]);
    });
    it("OH67 S4 — state diapos.pdf --pdf editable : page 4 garde ses 8 traits et ses textes (garde de fidélité, D28), aucun tableau", async () => {
      const src = join(tmpDir(), "diapos.pdf");
      writeFileSync(src, await pdfDiapos(await loadPdfLib(), pngBytes(20, 15)));
      const s = await stateOf(src);
      const els = s.pages[3].elements;
      expect(tablesOf(s, 3)).toEqual([]);
      expect(els.filter((e: Json) => e.kind === "shape" && e.shape.shape === "line")).toHaveLength(8);
      const words = els.filter((e: Json) => e.kind === "text").map((e: Json) => String(e.text.content)).join(" ");
      expect(["Gaz", "Entrée", "Sortie", "O2", "CO2", "oui", "non"].every((w) => words.includes(w))).toBe(true);
    });
  });
  ```

- [ ] **Étape 2 : lancer, constater l'échec.** Synchroniser (commande 1), puis
  `ssh vm-bureau 'export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH; cd ~/.cache/tmp/oh67-clone/apps/cli && ROOMBOARD_WASM_REQUIRED=1 nice -n 19 npx vitest run src/formats.test.ts src/pdf.test.ts --reporter=verbose 2>&1 | grep -E "OH67|Test Files|Tests |FAIL|skipped" | tail -15'`
  Attendu : `FAIL ` sur `OH67 (D24)` (note absente) ; `OH67 S1 —` et `OH67 S4 —` passent déjà (T4) : ils gardent le
  comportement de bout en bout.

- [ ] **Étape 3 : la note, `apps/cli/src/formats.ts:65`.** Dans la ligne `.pdf`, juste après la chaîne
  `"OG99 : \`--pdf editable\` (state, import, convert) : textes à segments, formes et images modifiables, PDF scanné lu tel quel avec un avis ; \`--pdf page\` par défaut", `
  insérer la chaîne :
  ```ts
  "OH67 : avec `--pdf editable`, tableaux à grille nette en tableaux (cases, texte, fonds, alignement) ; tableau douteux gardé en traits et boîtes", 
  ```

- [ ] **Étape 4 : l'essai, `scripts/essais/cli-essai.mjs`.** Juste après l'accolade fermante du bloc
  `// ---- OG99 (D30) : --pdf editable …` (`:358`), avant `// ---- cli-partage …` :
  ```js
    // ---- OH67 (D24) : --pdf editable : tableaux à grille nette en tableaux ; page douteuse gardée en traits et boîtes ----
    {
      const { pdfTableaux } = await import("./fabriques/pdf.mjs");
      const tabPdf = join(dir, "tableaux.pdf");
      writeFileSync(tabPdf, await pdfTableaux(pdfLib));
      const st = cli(["state", tabPdf, "--pdf", "editable"]);
      const tables = (i) => (st.lignes[0]?.pages?.[i]?.elements ?? []).filter((e) => e.kind === "table");
      const t = tables(0)[0]?.table;
      verifie("OH67 : state tableaux.pdf --pdf editable : page 1 = un tableau 4 × 5 qui contient « Gaz », pages 2 et 4 sans tableau", st.code === 0 && tables(0).length === 1 && t.cols.length === 4 && t.rows.length === 5 && t.cells.some((c) => c.text === "Gaz") && tables(1).length === 0 && tables(3).length === 0, st.brut.slice(0, 400));
      const dpdf = join(dir, "diapos-oh67.pdf");
      writeFileSync(dpdf, await pdfDiapos(pdfLib, solidPng(200, 150, [40, 120, 200])));
      const sd = cli(["state", dpdf, "--pdf", "editable"]);
      const p4 = sd.lignes[0]?.pages?.[3]?.elements ?? [];
      verifie("OH67 : diapos p. 4 (texte à 12 pt du bord) : 8 traits gardés, aucun tableau", sd.code === 0 && p4.every((e) => e.kind !== "table") && p4.filter((e) => e.kind === "shape" && e.shape.shape === "line").length === 8, sd.brut.slice(0, 400));
    }
  ```

- [ ] **Étape 5 : lancer les tests, construire la CLI, jouer l'essai.** Synchroniser, puis
  `ssh vm-bureau 'export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH; cd ~/.cache/tmp/oh67-clone/apps/cli && ROOMBOARD_WASM_REQUIRED=1 nice -n 19 npx vitest run src/formats.test.ts src/pdf.test.ts --reporter=verbose 2>&1 | grep -E "OH67|Test Files|Tests |FAIL|skipped" | tail -15'`
  Attendu : trois lignes `✓ … OH67`, `Test Files  2 passed (2)`, ni `FAIL ` ni `skipped`. Puis
  `ssh vm-bureau 'export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH; cd ~/.cache/tmp/oh67-clone && nice -n 19 pnpm --filter @roomboard/web build 2>&1 | tail -4 && nice -n 19 pnpm --filter @roomboard/cli build 2>&1 | tail -4 && nice -n 19 node scripts/essais/cli-essai.mjs 2>&1 | grep -E "OH67|CLI :|ÉCHEC|Ecart" | tail -8'`
  Attendu : deux lignes `ok — … OH67 :` et `CLI : OK`.

- [ ] **Étape 6 : commit et push.**
  ```bash
  git -C /Users/jeromedenis/.cache/tmp/oh67-clone add apps/cli/src/formats.ts apps/cli/src/formats.test.ts apps/cli/src/pdf.test.ts scripts/essais/cli-essai.mjs
  git -C /Users/jeromedenis/.cache/tmp/oh67-clone -c user.name=jejeasterix -c user.email=jejeasterix@users.noreply.github.com commit -m "feat(oh67): document and test tables in the CLI editable PDF import" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
  git -C /Users/jeromedenis/.cache/tmp/oh67-clone push origin feat/oh67-tableaux-pdf
  ```

---

<a id="tache-t6"></a>
### Tâche T6 — [lot A] Outillage de mesure : `ssim.mjs`, `pdfMeasures`, `oh67-pdf-ssim.mjs`

**Objectif.** Pouvoir mesurer S5 en une seule passe à la fin (T11) : `ssimOf` sort d'`og93-notebook-ssim.mjs` vers
`scripts/essais/ssim.mjs` (tel quel, OG93 l'importe), testé par `node --test` et joué par `verifier.sh` hors du bloc
`--e2e` ; `pdfMeasures(page)` rejoint `commun.mjs` ; nouveau script `oh67-pdf-ssim.mjs` : pour chaque PDF et chaque
page, SSIM de l'import modifiable « avant » (application de la base) et « après » (tête) contre la page rendue par
pdf.js, caméra contrôlée, éléments, tableaux, temps. Essai à blanc avec la même application des deux côtés. Cadrage :
D27, D30 (colonnes), DA5, H15.

**Fichiers.**
- Créer : `scripts/essais/ssim.mjs`, `scripts/tests/ssim.test.mjs`, `scripts/essais/oh67-pdf-ssim.mjs`
- Modifier : `scripts/essais/og93-notebook-ssim.mjs` (lignes `:33-86` retirées, un import ajouté), `scripts/essais/commun.mjs` (ajout en fin de fichier), `scripts/verifier.sh` (une ligne après `node --test scripts/tests/nettete.test.mjs`, `:51`), `scripts/tests/verifier-e2e.test.sh` (une ligne avant `[ "$fail" -eq 0 ] && echo …`)

**Interfaces.**
- Consomme : `choosePdf(page, "editable")`, `clickItem(page, "fit-page")`, `coqueCsp()`, `DIST`, `dropFile`, `frames`, `gitSha`, `loadPlaywright`, `pageTo(page, n)`, `ROOT`, `serve({ headers, dist })`, `TAB` (`scripts/essais/commun.mjs`) ; mesures `pdf-extraction p<n>`, `pdf-pose p<n>` posées par l'application (`apps/web/src/app/pdf-editable.ts:36`, D26 d'OG99) ; `#stage[data-camera]` = `zoom,tx,ty`, `#stage[data-elements]` ; CLI `apps/cli/dist/roomboard.mjs state <pdf> --pdf editable` (T5) ; `pdfTableaux` (T1) pour l'essai à blanc.
- Produit (lu par T8, T11) :
  - `scripts/essais/ssim.mjs` : `export function ssimOf({ a, b, w, h }): number` (RVBA, luminance BT.601, gaussienne 11 × 11, σ 1,5) ; aucun import : se charge aussi dans un onglet.
  - `scripts/essais/commun.mjs` : `export function pdfMeasures(page): Promise<{ name: string; ms: number }[]>`.
  - `node scripts/essais/oh67-pdf-ssim.mjs --avant <dist> [--captures <dossier>] <fichier.pdf>…` ; sortie : en-tête `sha …`, lignes `| fichier | page | SSIM avant | SSIM après | éléments | tableaux | extraction ms | pose ms |`, une ligne `moyenne` par fichier, un tableau des tailles (`module Wasm principal`, `module formats`, `Worker d'extraction PDF`, avant et après) ; dernière ligne `OH67 SSIM : OK` ; code 1 si un fichier a un SSIM moyen après sous l'avant ou si une page sans tableau change de plus de 0,001 ; 2 si Playwright manque. `--captures` écrit `<pdf>-p<n>-avant.png` et `-apres.png` (2x) des pages où la CLI voit un tableau.
- Réutilise : `scripts/essais/og93-notebook-ssim.mjs:33-85` (`ssimOf`) — déplacé tel quel dans `scripts/essais/ssim.mjs`, importé par OG93.
- Réutilise : `scripts/essais/commun.mjs:224` (`choosePdf`), `dropFile`, `pageTo` (`:141`), `serve`, `coqueCsp`, `clickItem(page, "fit-page")` — appels.
- Réutilise : mesures `pdf-extraction p<n>` / `pdf-pose p<n>` (`pdf-editable.ts:36`, D26 d'OG99) — lues par `pdfMeasures(page)`, ajouté à `commun.mjs` (relevé avant dans `og99-pdf-modifiable-navigateur.mjs`, `measures`).
- Réutilise : `scripts/essais/og93-notebook-ssim.mjs` (patron : dépôt, « Ajuster la page », îlots masqués, prise 2x, réduction dans le navigateur) — nouveau script `oh67-pdf-ssim.mjs` (aucun script SSIM du PDF n'existe ; cherché : `ssim`).

**Test et commande bornée.** `node --test scripts/tests/ssim.test.mjs` sur la VM : `# pass 3`, `# fail 0`. Essai à
blanc : `node scripts/essais/oh67-pdf-ssim.mjs --avant apps/web/dist ~/.cache/tmp/oh67-tableaux.pdf` : six lignes
`| oh67-tableaux.pdf | <n> |`, colonnes SSIM avant et après égales, dernière ligne `OH67 SSIM : OK`.
`bash scripts/tests/verifier-e2e.test.sh` : `verifier-e2e.test.sh : OK`.

**Preuve visuelle.** Aucune (l'outillage produit les captures en T11).

**Contraintes** (recopiées de « Global Constraints ») :
- Édition sur le Mac, dans `/Users/jeromedenis/.cache/tmp/oh67-clone` (branche `feat/oh67-tableaux-pdf`). Aucun build, test, wasm-pack ni mesure sur le Mac (8 Go) : tout ce qui s'exécute tourne sur la VM, après synchronisation (bloc « Commandes »). `CARGO_BUILD_JOBS=2`, `nice -n 19` ; `CARGO_TARGET_DIR=~/.cache/tmp/oh67-target` pour un cargo lancé à la main (aucun ici).
- Test rouge d'abord : le test écrit échoue avant le code, pour la raison annoncée.
- Ce qui peut vivre côté TS y vit : aucun Rust changé, aucun plafond Wasm baissé ni relevé, `opt-level = "z"` refusé ; marge du module principal sous 40 Ko : arrêt et rapport.
- Aucun seuil ni délai de test relevé ; aucun test désactivé, sauté (`.skip`, `.only`, `describe.skip`) ni retiré.
- Git : `git add` fichier par fichier ; jamais `git add -A`, `git add .`, `--all`, `commit -a`, `--force`, `git tag`, `gh release`. Auteur `jejeasterix <jejeasterix@users.noreply.github.com>`, message en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, puis `git push origin feat/oh67-tableaux-pdf` sans `--force`.
- Corpus : PDF fabriqués par pdf-lib dans les fabriques, ou par LibreOffice en ligne de commande sur la VM ; aucun fichier téléchargé dans le dépôt ; aucun service distant, aucun modèle d'IA, aucune dépendance neuve (ni GPL, LGPL, AGPL).
- Tactile d'abord (cibles ≥ 48 px, équivalent clavier) ; mots de tous les jours à l'écran ; aucun libellé neuf (D22).
- Chantiers voisins (PR 120 OG91, PR 112 OH1 ; aussi PR 119, 121, 115, 113 et la branche OH69) : ajouts seulement. Blocs à ne pas réécrire (lignes de la base `466e7baf`) : `board-list.ts:14-20`, `:38-44`, `:179-217`, `:400-423` ; `board-io.ts:390-398` ; `pdf-board.ts:179-200` ; `pdf-editable.ts` après `:72`. Fichiers à ne pas toucher : `table-geom.ts`, `text-layout.ts`, `canvas2d.ts`, `pdf-objects.ts`, `pdf-objects-reader.ts`, `og58-corpus.py`, `open-export.ts`, `crates/**`.
- Un seul sous-agent à la fois sur le Mac : les tâches passent en séquence, dans le même clone.
- Le SSIM d'OG93 ne change pas : `ssimOf` est déplacé à l'octet près, seul le mot `export` s'ajoute.

**Interdits.** Récrire `ssimOf` ; changer le reste d'`og93-notebook-ssim.mjs` ; placer la mesure dans `verifier.sh`
(elle dépend de LibreOffice et de la base, DA5) ; servir pdf.js depuis un réseau (route Playwright depuis
`node_modules` seulement) ; prendre le mode « Garder la page telle quelle » pour référence (D27).

**Terminé quand.** `ssim.test.mjs` passe, l'essai à blanc rend `OH67 SSIM : OK` avec avant = après, `og93-notebook-ssim.mjs`
se charge (message d'usage), `verifier-e2e.test.sh : OK`, le commit est poussé. Rapport :
`Réutilisation : appelé ssimOf (déplacé), commun.mjs (choosePdf, dropFile, pageTo, serve, coqueCsp, clickItem), pdfMeasures`
ou `Réutilisation : écart — <pourquoi>`.

**Commandes.**
```bash
# 1. Synchroniser le Mac vers la VM (avant chaque commande qui s'exécute) ; .git, node_modules, target, dist et
#    modules Wasm de la VM sont exclus, donc ni écrasés ni effacés par --delete.
rsync -a --delete --exclude .git --exclude node_modules --exclude target --exclude dist --exclude dist-proto \
  --exclude /apps/web/src/wasm/ --exclude /apps/web/src/wasm-formats/ --exclude /apps/desktop/src-tauri/gen/ \
  /Users/jeromedenis/.cache/tmp/oh67-clone/ vm-bureau:.cache/tmp/oh67-clone/
# 2. Lancer sur la VM (forme générale ; <dossier> = vide pour la racine, apps/web ou apps/cli)
ssh vm-bureau 'export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH CARGO_BUILD_JOBS=2; cd ~/.cache/tmp/oh67-clone/<dossier> && nice -n 19 <commande> 2>&1 | tail -40'
# 3. Commit et push (Mac)
git -C /Users/jeromedenis/.cache/tmp/oh67-clone add <chemin> …
git -C /Users/jeromedenis/.cache/tmp/oh67-clone -c user.name=jejeasterix -c user.email=jejeasterix@users.noreply.github.com commit -m "<message>" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git -C /Users/jeromedenis/.cache/tmp/oh67-clone push origin feat/oh67-tableaux-pdf
```
Motif d'échec (profil) : `FAIL `, `error TS`, `test result: FAILED`, `error[`, code de sortie non nul.
Dans les étapes, les blocs de code sont indentés de deux espaces par la liste : retirer cette indentation avant de lancer (une fin de heredoc, `VM` ou `TS`, commence sa ligne).

**Étapes.**

- [ ] **Étape 1 : écrire le test qui échoue, `scripts/tests/ssim.test.mjs`.**
  ```js
  // Tests de `ssimOf` (scripts/essais/ssim.mjs ; déplacé d'og93-notebook-ssim.mjs par OH67, D27) sur des images
  // fabriquées. Joué par scripts/verifier.sh hors du bloc --e2e (aucun navigateur).
  import { test } from "node:test";
  import assert from "node:assert/strict";
  import { ssimOf } from "../essais/ssim.mjs";

  const W = 40;
  const H = 30;
  /** Image RVBA grise W × H, valeur f(x, y). */
  const gray = (f) => {
    const d = new Uint8ClampedArray(4 * W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) d.set([f(x, y), f(x, y), f(x, y), 255], 4 * (y * W + x));
    return d;
  };
  /** Damier de cases de 4 px. */
  const motif = (x, y) => (((x >> 2) + (y >> 2)) % 2 === 0 ? 30 : 220);

  test("ssimOf : deux images égales → 1", () => {
    const a = gray(motif);
    assert.ok(Math.abs(ssimOf({ a, b: a, w: W, h: H }) - 1) < 1e-12);
  });
  test("ssimOf : image décalée de deux pixels → sous 0,99 ; image inversée → plus bas encore", () => {
    const a = gray(motif);
    const shifted = ssimOf({ a, b: gray((x, y) => motif(x + 2, y)), w: W, h: H });
    const inverted = ssimOf({ a, b: gray((x, y) => 250 - motif(x, y)), w: W, h: H });
    assert.ok(shifted < 0.99, `décalée : ${shifted}`);
    assert.ok(inverted < shifted, `inversée ${inverted}, décalée ${shifted}`);
  });
  test("ssimOf : image unie contre elle-même → 1 (constantes C1, C2)", () => {
    const a = gray(() => 255);
    assert.equal(Math.round(ssimOf({ a, b: a, w: W, h: H }) * 1e9) / 1e9, 1);
  });
  ```

- [ ] **Étape 2 : lancer, constater l'échec.** Synchroniser (commande 1), puis
  `ssh vm-bureau 'cd ~/.cache/tmp/oh67-clone && nice -n 19 node --test scripts/tests/ssim.test.mjs 2>&1 | tail -12'`
  Attendu : `# fail 1` ou plus avec `Cannot find module` (`scripts/essais/ssim.mjs` absent).

- [ ] **Étape 3 : déplacer `ssimOf` (Mac, édition).** Les lignes `:33-85` d'`og93-notebook-ssim.mjs` sont le
  commentaire `/** SSIM moyen de deux images … */` et la fonction `function ssimOf({ a, b, w, h }) { … return total / (w * h); }` ;
  la ligne `:86` est vide. Vérifier d'abord ces bornes, puis déplacer à l'octet près :
  ```bash
  cd /Users/jeromedenis/.cache/tmp/oh67-clone
  sed -n '33p;34p;85p;86p' scripts/essais/og93-notebook-ssim.mjs   # attendu : le commentaire, « function ssimOf({ a, b, w, h }) { », « } », ligne vide
  { printf '%s\n' \
      "// SSIM moyen de deux images (OG93 ; déplacé d'og93-notebook-ssim.mjs par OH67, D27) : luminance BT.601, fenêtre" \
      "// gaussienne 11 × 11, σ 1,5, K1 0,01, K2 0,03 (Wang et al. 2004). Aucun import : lu par Node et par l'onglet de" \
      "// référence de oh67-pdf-ssim.mjs, qui le sert par route." \
      ""; \
    sed -n '33,85p' scripts/essais/og93-notebook-ssim.mjs | sed '2s/^function ssimOf/export function ssimOf/'; } > scripts/essais/ssim.mjs
  sed -i '' '33,86d' scripts/essais/og93-notebook-ssim.mjs
  ```
  Puis, dans `og93-notebook-ssim.mjs`, ligne neuve après
  `import { DIST, TAB, coqueCsp, dropFile, frames, gitSha, item, loadPlaywright, serve, zipEntries } from "./commun.mjs";` :
  ```js
  import { ssimOf } from "./ssim.mjs";
  ```
  Contrôle : `grep -c "ssimOf" scripts/essais/og93-notebook-ssim.mjs` rend `2` (l'import et l'appel) ;
  `grep -n "^export function ssimOf" scripts/essais/ssim.mjs` rend la ligne 5.

- [ ] **Étape 4 : `pdfMeasures`, en fin de `scripts/essais/commun.mjs`.**
  ```js
  /** OH67 (D27) : mesures `pdf-extraction p<n>` et `pdf-pose p<n>` de l'onglet (D26 d'OG99), en millisecondes arrondies. */
  export function pdfMeasures(page) {
    return page.evaluate(() =>
      performance
        .getEntriesByType("measure")
        .filter((m) => /^pdf-(extraction|pose) p\d+$/.test(m.name))
        .map((m) => ({ name: m.name, ms: Math.round(m.duration) })),
    );
  }
  ```

- [ ] **Étape 5 : `verifier.sh` et sa garde.** Dans `scripts/verifier.sh`, ligne neuve juste après
  `node --test scripts/tests/nettete.test.mjs` (`:51`) :
  ```bash
  node --test scripts/tests/ssim.test.mjs
  ```
  Dans `scripts/tests/verifier-e2e.test.sh`, ligne neuve juste avant `[ "$fail" -eq 0 ] && echo "verifier-e2e.test.sh : OK"` :
  ```bash
  # OH67 : SSIM partagé (ssim.mjs) testé hors du bloc --e2e, comme nettete.test.mjs.
  grep -q "node --test scripts/tests/ssim.test.mjs" scripts/verifier.sh || ko "ssim.test.mjs absent de verifier.sh"
  ```

- [ ] **Étape 6 : écrire `scripts/essais/oh67-pdf-ssim.mjs`.**
  ```js
  #!/usr/bin/env node
  // OH67 (cadrage oh67-tableaux-pdf, D27, DA5, S5) : fidélité de l'import modifiable d'un PDF, mesurée contre la page
  // rendue par pdf.js, avant (application de la base, `--avant <dist>`, par dist-avant.sh) et après (apps/web/dist), dans
  // la même passe. Usage, depuis la racine du dépôt :
  //   node scripts/essais/oh67-pdf-ssim.mjs --avant <dist> [--captures <dossier>] <fichier.pdf>…
  // Chaque PDF est déposé dans un onglet neuf de chaque application, « Pouvoir modifier le texte et les images » ; chaque
  // page est cadrée par « Ajuster la page » (caméra lue sur #stage[data-camera], la même avant et après, sinon ÉCHEC),
  // îlots masqués, découpe (0, 0)–(1920, 1920 h / w) prise en 2x. Référence : la page rendue par pdf.js (pdfjs-dist
  // d'apps/web, même version que l'application) dans un onglet hors application, fond blanc, à la largeur de la prise ;
  // les trois images y sont réduites à MESURE_W px et comparées par `ssimOf` (ssim.mjs). Éléments par page
  // (#stage[data-elements]) avant → après ; tableaux et cases écrites par `roomboard state --pdf editable` (CLI de la
  // tête) ; temps `pdf-extraction p<n>` et `pdf-pose p<n>` avant → après. Critère (D28) : par fichier, SSIM moyen après ≥
  // avant ; page sans tableau identique à 0,001 près. Code : 0 réussi, 1 échec, 2 outil absent. Jamais par verifier.sh.
  import { spawnSync } from "node:child_process";
  import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
  import { readFile } from "node:fs/promises";
  import { createRequire } from "node:module";
  import { basename, dirname, join, resolve } from "node:path";
  import { choosePdf, clickItem, coqueCsp, DIST, dropFile, frames, gitSha, loadPlaywright, pageTo, pdfMeasures, ROOT, serve, TAB } from "./commun.mjs";

  const LABEL = "OH67 SSIM";
  /** Fenêtre haute : un A4 portrait (1920 × 3413) tient en entier une fois « Ajuster la page » fait. */
  const VIEWPORT = { width: 1400, height: 1500 };
  const PAGE_W = 1920;
  /** Largeur (px) à laquelle référence, avant et après sont réduites avant le SSIM. */
  const MESURE_W = 960;
  /** Onglet de référence : origine fictive servie par route Playwright (aucun réseau, aucun service worker). */
  const REF = "http://ref.oh67.test/";
  const CLI = join(ROOT, "apps", "cli", "dist", "roomboard.mjs");
  const web = createRequire(join(ROOT, "apps", "web", "package.json"));
  const PDFJS = dirname(web.resolve("pdfjs-dist/package.json"));
  const b64 = (bytes) => Buffer.from(bytes).toString("base64");

  function args(argv) {
    const o = { avant: null, captures: null, files: [] };
    for (let i = 0; i < argv.length; i++) {
      const a = argv[i];
      if (a === "--avant") o.avant = resolve(argv[++i]);
      else if (a === "--captures") o.captures = resolve(argv[++i]);
      else o.files.push(resolve(a));
    }
    return o;
  }

  /** Valeur de TABLE_FIDELITY écrite dans le code de la tête (rapport D28). */
  function fidelity() {
    const m = /export const TABLE_FIDELITY = ([0-9.]+)/.exec(readFileSync(join(ROOT, "apps", "web", "src", "platform", "pdf-tables.ts"), "utf8"));
    return m === null ? "?" : m[1];
  }

  /** Somme des tailles des fichiers de `<dist>/assets` dont le nom vérifie `re`, ou « absent ». */
  function sizeIn(dist, re) {
    const dir = join(dist, "assets");
    const files = existsSync(dir) ? readdirSync(dir).filter((f) => re.test(f)) : [];
    return files.length === 0 ? "absent" : String(files.reduce((n, f) => n + statSync(join(dir, f)).size, 0));
  }

  /** Par page : tableaux vus par la CLI de la tête, « colonnes×lignes (cases écrites[, fusions]) ». */
  function tablesByPage(file) {
    const r = spawnSync("node", [CLI, "state", file, "--pdf", "editable"], { encoding: "utf8", maxBuffer: 1 << 28 });
    if (r.status !== 0) throw new Error(`state ${basename(file)} : code ${r.status} ; ${r.stderr}`);
    const st = JSON.parse(r.stdout.split("\n")[0]);
    return st.pages.map((p) =>
      p.elements
        .filter((e) => e.kind === "table")
        .map((e) => `${e.table.cols.length}×${e.table.rows.length} (${e.table.cells.filter((c) => c.text !== "").length} cases écrites${e.table.merges.length > 0 ? `, ${e.table.merges.length} fusions` : ""})`),
    );
  }

  /** Onglet de référence hors application : page vide, pdf.js (legacy) et son worker, polices standard, ssim.mjs. */
  async function routeRef(context) {
    const fixed = {
      "index.html": ["text/html", Buffer.from('<!doctype html><meta charset="utf-8"><title>référence</title><body style="margin:0;background:#fff"></body>')],
      "pdf.mjs": ["text/javascript", await readFile(join(PDFJS, "legacy", "build", "pdf.mjs"))],
      "pdf.worker.mjs": ["text/javascript", await readFile(join(PDFJS, "legacy", "build", "pdf.worker.mjs"))],
      "ssim.mjs": ["text/javascript", await readFile(join(ROOT, "scripts", "essais", "ssim.mjs"))],
    };
    await context.route(`${REF}**`, async (route) => {
      const name = decodeURIComponent(new URL(route.request().url()).pathname.slice(1));
      if (fixed[name] !== undefined) return route.fulfill({ status: 200, contentType: fixed[name][0], body: fixed[name][1] });
      const font = join(PDFJS, "standard_fonts", basename(name));
      if (name.startsWith("standard_fonts/") && existsSync(font)) return route.fulfill({ status: 200, contentType: "application/octet-stream", body: await readFile(font) });
      return route.fulfill({ status: 404, body: "" });
    });
  }

  /** Onglet de référence ouvert : `window.openPdf(base64)` y charge pdf.js ; le worker importé d'abord pose
   *  globalThis.pdfjsWorker, et pdf.js travaille dans l'onglet même (aucun Worker à servir). */
  async function prepareRef(ref) {
    await ref.goto(`${REF}index.html`);
    await ref.evaluate((REF) => {
      window.openPdf = async (data) => {
        await import(`${REF}pdf.worker.mjs`);
        const pdfjs = await import(`${REF}pdf.mjs`);
        pdfjs.GlobalWorkerOptions.workerSrc = `${REF}pdf.worker.mjs`;
        return pdfjs.getDocument({ data: Uint8Array.from(atob(data), (c) => c.charCodeAt(0)), standardFontDataUrl: `${REF}standard_fonts/`, verbosity: 0 }).promise;
      };
    }, REF);
  }

  /** Tailles des pages (points PDF) lues par pdf.js. */
  function pageSizes(ref, bytes) {
    return ref.evaluate(async (data) => {
      const doc = await window.openPdf(data);
      const out = [];
      for (let i = 1; i <= doc.numPages; i++) {
        const v = (await doc.getPage(i)).getViewport({ scale: 1 });
        out.push({ w: v.width, h: v.height });
      }
      await doc.destroy();
      return out;
    }, b64(bytes));
  }

  /** Page `n` rendue par pdf.js à `w` px de large, fond blanc ; PNG en base64. */
  function reference(ref, bytes, n, w) {
    return ref.evaluate(
      async ({ data, n, w }) => {
        const doc = await window.openPdf(data);
        const pg = await doc.getPage(n);
        const viewport = pg.getViewport({ scale: w / pg.getViewport({ scale: 1 }).width });
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = Math.round(viewport.height);
        const g = canvas.getContext("2d");
        g.fillStyle = "#ffffff";
        g.fillRect(0, 0, canvas.width, canvas.height);
        await pg.render({ canvas, viewport, background: "#ffffff" }).promise;
        await doc.destroy();
        return canvas.toDataURL("image/png").split(",")[1];
      },
      { data: b64(bytes), n, w },
    );
  }

  /** SSIM d'« avant » et d'« après » contre la référence (PNG base64), réduits à MESURE_W px dans l'onglet de référence. */
  function compare(ref, shots) {
    return ref.evaluate(
      async ({ shots, W, REF }) => {
        const { ssimOf } = await import(`${REF}ssim.mjs`);
        const bitmap = (data) => createImageBitmap(new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))]));
        const r = await bitmap(shots.ref);
        const H = Math.round((W * r.height) / r.width);
        const pixels = (bmp) => {
          const c = new OffscreenCanvas(W, H);
          const g = c.getContext("2d");
          g.imageSmoothingEnabled = true;
          g.imageSmoothingQuality = "high";
          g.fillStyle = "#ffffff";
          g.fillRect(0, 0, W, H);
          g.drawImage(bmp, 0, 0, W, H);
          return g.getImageData(0, 0, W, H).data;
        };
        const a = pixels(r);
        return { avant: ssimOf({ a, b: pixels(await bitmap(shots.avant)), w: W, h: H }), apres: ssimOf({ a, b: pixels(await bitmap(shots.apres)), w: W, h: H }) };
      },
      { shots, W: MESURE_W, REF },
    );
  }

  /** Onglet neuf de l'application `url`, PDF déposé en mode modifiable, toutes les pages posées. */
  async function opened(context, url, name, bytes, pages) {
    const page = await context.newPage();
    page.on("dialog", (d) => d.accept());
    await page.goto(url);
    await page.waitForSelector("#stage");
    await frames(page);
    const n0 = await page.locator(TAB).count();
    await dropFile(page, "#stage", name, bytes, "application/pdf");
    await choosePdf(page, "editable");
    await page.waitForFunction((n) => document.querySelectorAll('[role="tab"][data-tab]').length === n + 1, n0, { timeout: 120000 });
    await page.waitForFunction((n) => performance.getEntriesByType("measure").filter((m) => /^pdf-pose p\d+$/.test(m.name)).length >= n, pages, { timeout: 600000 });
    return page;
  }

  /** Page `n` cadrée par « Ajuster la page », îlots masqués le temps de la prise : PNG 2x, caméra, éléments de la page. */
  async function shotOf(page, n, ratio) {
    if (n > 1) await pageTo(page, n);
    await clickItem(page, "fit-page");
    await frames(page);
    const hide = await page.addStyleTag({ content: ".rb-island { visibility: hidden !important; }" });
    await frames(page);
    await frames(page);
    const camera = (await page.getAttribute("#stage", "data-camera")).split(",").map(Number);
    const st = await page.locator("#stage").boundingBox();
    const w = PAGE_W * camera[0];
    const png = await page.screenshot({ clip: { x: st.x + camera[1], y: st.y + camera[2], width: w, height: w * ratio }, animations: "disabled", caret: "hide" });
    const elements = Number(await page.getAttribute("#stage", "data-elements"));
    await hide.evaluate((e) => e.remove());
    await frames(page);
    return { png, camera, elements };
  }

  async function main() {
    const o = args(process.argv.slice(2));
    if (o.avant === null || o.files.length === 0 || o.files.some((f) => !existsSync(f))) {
      console.error(`${LABEL} : ÉCHEC — usage : node scripts/essais/oh67-pdf-ssim.mjs --avant <dist> [--captures <dossier>] <fichier.pdf>…`);
      return 1;
    }
    for (const d of [o.avant, DIST]) {
      if (!existsSync(join(d, "index.html"))) {
        console.error(`${LABEL} : ÉCHEC — ${d}/index.html absent : construire l'application d'abord`);
        return 1;
      }
    }
    if (!existsSync(CLI)) {
      console.error(`${LABEL} : ÉCHEC — apps/cli/dist absent : construire la CLI d'abord`);
      return 1;
    }
    const pw = await loadPlaywright();
    if (!pw) {
      console.error(`${LABEL} : outil absent — Playwright introuvable (PLAYWRIGHT_MODULE=…)`);
      return 2;
    }
    const headers = { "Content-Security-Policy": coqueCsp() };
    const before = await serve({ headers, dist: o.avant });
    const after = await serve({ headers, dist: DIST });
    const urlOf = (s) => `http://127.0.0.1:${s.address().port}/?fichiers=repli`;
    const failures = [];
    let browser = null;
    try {
      browser = await pw.chromium.launch({ args: ["--no-sandbox"] });
      const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 2 });
      // Ordre des routes : la dernière posée l'emporte ; la référence est servie, tout autre hôte que 127.0.0.1 refusé.
      await context.route("**/*", (route) => (new URL(route.request().url()).hostname === "127.0.0.1" ? route.continue() : route.abort()));
      await routeRef(context);
      const ref = await context.newPage();
      await prepareRef(ref);
      console.log(`sha ${gitSha()} ; avant ${o.avant} ; après ${DIST} ; TABLE_FIDELITY ${fidelity()}`);
      console.log("| fichier | page | SSIM avant | SSIM après | éléments | tableaux | extraction ms | pose ms |");
      console.log("|---|---|---|---|---|---|---|---|");
      for (const file of o.files) {
        const name = basename(file);
        const bytes = await readFile(file);
        const sizes = await pageSizes(ref, bytes);
        const tables = tablesByPage(file);
        const a = await opened(context, urlOf(before), name, bytes, sizes.length);
        const b = await opened(context, urlOf(after), name, bytes, sizes.length);
        const [ma, mb] = [await pdfMeasures(a), await pdfMeasures(b)];
        const ms = (list, kind, n) => list.find((m) => m.name === `pdf-${kind} p${n}`)?.ms ?? "—";
        const scores = [];
        for (let n = 1; n <= sizes.length; n++) {
          const ratio = sizes[n - 1].h / sizes[n - 1].w;
          const sa = await shotOf(a, n, ratio);
          const sb = await shotOf(b, n, ratio);
          const same = Math.abs(sa.camera[0] - sb.camera[0]) <= 1e-6 && Math.abs(sa.camera[1] - sb.camera[1]) <= 0.5 && Math.abs(sa.camera[2] - sb.camera[2]) <= 0.5;
          if (!same) throw new Error(`${name} p. ${n} : caméras différentes avant (${sa.camera.join(",")}) et après (${sb.camera.join(",")})`);
          const r = await reference(ref, bytes, n, sb.png.readUInt32BE(16));
          const s = await compare(ref, { ref: r, avant: sa.png.toString("base64"), apres: sb.png.toString("base64") });
          scores.push(s);
          const t = tables[n - 1] ?? [];
          if (t.length === 0 && Math.abs(s.apres - s.avant) > 0.001) failures.push(`${name} p. ${n} : page sans tableau changée (${s.avant.toFixed(4)} → ${s.apres.toFixed(4)})`);
          if (o.captures !== null && t.length > 0) {
            mkdirSync(o.captures, { recursive: true });
            const stem = name.replace(/\.pdf$/i, "");
            writeFileSync(join(o.captures, `${stem}-p${n}-avant.png`), sa.png);
            writeFileSync(join(o.captures, `${stem}-p${n}-apres.png`), sb.png);
          }
          console.log(`| ${name} | ${n} | ${s.avant.toFixed(4)} | ${s.apres.toFixed(4)} | ${sa.elements} → ${sb.elements} | ${t.join(", ") || "—"} | ${ms(ma, "extraction", n)} → ${ms(mb, "extraction", n)} | ${ms(ma, "pose", n)} → ${ms(mb, "pose", n)} |`);
        }
        const mean = (k) => scores.reduce((x, s) => x + s[k], 0) / scores.length;
        console.log(`| ${name} | moyenne | ${mean("avant").toFixed(4)} | ${mean("apres").toFixed(4)} | | | | |`);
        if (mean("apres") < mean("avant")) failures.push(`${name} : SSIM moyen après ${mean("apres").toFixed(4)} sous l'avant ${mean("avant").toFixed(4)}`);
        await a.close();
        await b.close();
      }
      console.log("");
      console.log("| fichier de l'application | avant (o) | après (o) |");
      console.log("|---|---|---|");
      for (const [label, re] of [["module Wasm principal", /^roomboard_wasm_bg.*\.wasm$/], ["module formats", /^roomboard_formats_wasm_bg.*\.wasm$/], ["Worker d'extraction PDF", /^pdf-objects-worker.*\.js$/]]) {
        console.log(`| ${label} | ${sizeIn(o.avant, re)} | ${sizeIn(DIST, re)} |`);
      }
      if (failures.length > 0) {
        for (const f of failures) console.error(`${LABEL} : ÉCHEC — ${f}`);
        return 1;
      }
      console.log(`${LABEL} : OK`);
      return 0;
    } catch (e) {
      console.error(`${LABEL} : ÉCHEC — ${e instanceof Error ? e.message : e}`);
      return 1;
    } finally {
      await browser?.close();
      before.close();
      after.close();
    }
  }

  process.exit(await main());
  ```
  Note : l'onglet de référence n'a pas la CSP de la coque (origine fictive, aucune en-tête) : pdf.js et le SSIM y
  tournent ; l'application garde sa CSP (OG93 calcule de même hors de l'application).

- [ ] **Étape 7 : lancer le test, la garde et l'essai à blanc.** Synchroniser, puis
  `ssh vm-bureau 'cd ~/.cache/tmp/oh67-clone && nice -n 19 node --test scripts/tests/ssim.test.mjs 2>&1 | grep -E "^# (pass|fail)" && bash scripts/tests/verifier-e2e.test.sh 2>&1 | tail -3 && node scripts/essais/og93-notebook-ssim.mjs 2>&1 | tail -2'`
  Attendu : `# pass 3`, `# fail 0`, `verifier-e2e.test.sh : OK`, puis `OG93 SSIM : ÉCHEC — usage : …` (le module se charge).
  Puis l'essai à blanc (construire d'abord application et CLI de la tête) :
  ```bash
  ssh vm-bureau 'bash -s' <<'VM'
  export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH
  cd ~/.cache/tmp/oh67-clone
  nice -n 19 pnpm --filter @roomboard/web build 2>&1 | tail -2
  nice -n 19 pnpm --filter @roomboard/cli build 2>&1 | tail -2
  node --input-type=module -e 'import { createRequire } from "node:module"; import { writeFileSync } from "node:fs"; import { pdfTableaux } from "./scripts/essais/fabriques/pdf.mjs"; const web = createRequire(process.cwd() + "/apps/web/package.json"); writeFileSync(process.env.HOME + "/.cache/tmp/oh67-tableaux.pdf", await pdfTableaux(web("pdf-lib")));'
  nice -n 19 node scripts/essais/oh67-pdf-ssim.mjs --avant apps/web/dist ~/.cache/tmp/oh67-tableaux.pdf 2>&1 | tail -16
  VM
  ```
  Attendu : six lignes `| oh67-tableaux.pdf | 1 |` à `| 6 |` où SSIM avant = SSIM après, la ligne de la page 1 montre
  `4×5 (…)` dans la colonne des tableaux, le tableau des tailles, et `OH67 SSIM : OK`. Un SSIM avant ≠ après ici
  (même application des deux côtés) est un défaut du script : le corriger, jamais le critère.

- [ ] **Étape 8 : commit et push.**
  ```bash
  git -C /Users/jeromedenis/.cache/tmp/oh67-clone add scripts/essais/ssim.mjs scripts/essais/og93-notebook-ssim.mjs scripts/tests/ssim.test.mjs scripts/essais/commun.mjs scripts/essais/oh67-pdf-ssim.mjs scripts/verifier.sh scripts/tests/verifier-e2e.test.sh
  git -C /Users/jeromedenis/.cache/tmp/oh67-clone -c user.name=jejeasterix -c user.email=jejeasterix@users.noreply.github.com commit -m "test(oh67): shared SSIM helper and before/after fidelity measure of the editable PDF import" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
  git -C /Users/jeromedenis/.cache/tmp/oh67-clone push origin feat/oh67-tableaux-pdf
  ```

---

<a id="tache-t7"></a>
### Tâche T7 — [lot A] Corpus LibreOffice `oh67-corpus.py`

**Objectif.** Six vrais PDF de traitement de texte et de présentation, fabriqués sur la VM par LibreOffice en ligne de
commande, jamais écrits dans le dépôt : la preuve de S1 (`--corpus` de l'essai) et de S5 (mesure). Relever comment
LibreOffice dessine les bordures (H7) par la CLI de la tête, sans toucher à la reconnaissance. Cadrage : D25, DA6, H7.

**Fichiers.**
- Créer : `scripts/essais/fabriques/oh67-corpus.py`

**Interfaces.**
- Consomme : `soffice` (LibreOffice) et `python3` de la VM ; CLI `apps/cli/dist/roomboard.mjs state <pdf> --pdf editable` (T5) pour le relevé.
- Produit (lu par T8, T10, T11) : `python3 -I scripts/essais/fabriques/oh67-corpus.py <dossier>` écrit dans `<dossier>` :
  `grille-pleine.pdf` (Writer, 4 × 5, en-tête gras sur fond `#d9e2f3`, « Débit » à droite, une case à deux lignes ;
  première colonne `Gaz`, `O2`, `CO2`, `N2`, `Ar`), `lignes-seules.pdf` (Writer, filets horizontaux seuls, 3 × 5),
  `fusions.pdf` (Writer, 4 × 4, une fusion de 2 colonnes et une de 2 lignes), `deux-pages.pdf` (Writer, 3 colonnes,
  en-tête `Élève`, `Classe`, `Note` répété, 59 lignes `Ligne 1` à `Ligne 59`), `diapo-tableau.pdf` (Impress, 3 × 3, fond
  d'en-tête, marges de case par défaut de 0,25 cm), `douteux.pdf` (Writer, 3 × 3, une image dans une case) ; sources
  dans `<dossier>/sources/`. Dernière ligne : `oh67-corpus.py : 6 PDF dans <dossier>` ; code non nul si un PDF manque.
- Réutilise : `scripts/essais/fabriques/oh29-corpus.py:1-5` (patron) et `og58-corpus.py` (`doc`, `ff`) — nouveau module (un corpus par chantier, patron d'OH29) ; `doc()` et `ff()` (15 lignes) recopiés : `og58-corpus.py` est un script sans module, qu'OH69 change.

**Test et commande bornée.** Sur la VM : `python3 -I scripts/essais/fabriques/oh67-corpus.py ~/.cache/tmp/oh67-corpus`,
réussite : `oh67-corpus.py : 6 PDF dans …` et 6 fichiers `.pdf` ; relevé par la CLI (étape 3) : ligne
`grille-pleine.pdf p1: 4x5` attendue.

**Preuve visuelle.** Aucune.

**Contraintes** (recopiées de « Global Constraints ») :
- Édition sur le Mac, dans `/Users/jeromedenis/.cache/tmp/oh67-clone` (branche `feat/oh67-tableaux-pdf`). Aucun build, test, wasm-pack ni mesure sur le Mac (8 Go) : tout ce qui s'exécute tourne sur la VM, après synchronisation (bloc « Commandes »). `CARGO_BUILD_JOBS=2`, `nice -n 19` ; `CARGO_TARGET_DIR=~/.cache/tmp/oh67-target` pour un cargo lancé à la main (aucun ici).
- Test rouge d'abord : le test écrit échoue avant le code, pour la raison annoncée.
- Ce qui peut vivre côté TS y vit : aucun Rust changé, aucun plafond Wasm baissé ni relevé, `opt-level = "z"` refusé ; marge du module principal sous 40 Ko : arrêt et rapport.
- Aucun seuil ni délai de test relevé ; aucun test désactivé, sauté (`.skip`, `.only`, `describe.skip`) ni retiré.
- Git : `git add` fichier par fichier ; jamais `git add -A`, `git add .`, `--all`, `commit -a`, `--force`, `git tag`, `gh release`. Auteur `jejeasterix <jejeasterix@users.noreply.github.com>`, message en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, puis `git push origin feat/oh67-tableaux-pdf` sans `--force`.
- Corpus : PDF fabriqués par pdf-lib dans les fabriques, ou par LibreOffice en ligne de commande sur la VM ; aucun fichier téléchargé dans le dépôt ; aucun service distant, aucun modèle d'IA, aucune dépendance neuve (ni GPL, LGPL, AGPL).
- Tactile d'abord (cibles ≥ 48 px, équivalent clavier) ; mots de tous les jours à l'écran ; aucun libellé neuf (D22).
- Chantiers voisins (PR 120 OG91, PR 112 OH1 ; aussi PR 119, 121, 115, 113 et la branche OH69) : ajouts seulement. Blocs à ne pas réécrire (lignes de la base `466e7baf`) : `board-list.ts:14-20`, `:38-44`, `:179-217`, `:400-423` ; `board-io.ts:390-398` ; `pdf-board.ts:179-200` ; `pdf-editable.ts` après `:72`. Fichiers à ne pas toucher : `table-geom.ts`, `text-layout.ts`, `canvas2d.ts`, `pdf-objects.ts`, `pdf-objects-reader.ts`, `og58-corpus.py`, `open-export.ts`, `crates/**`.
- Un seul sous-agent à la fois sur le Mac : les tâches passent en séquence, dans le même clone.
- Aucun PDF n'est commité ; le dossier de sortie est sous `~/.cache/tmp/` de la VM.

**Interdits.** Toucher `og58-corpus.py` ou `oh29-corpus.py` ; télécharger une police, une image ou un document ;
importer un paquet Python hors de la bibliothèque standard ; changer `pdf-tables.ts` pour faire passer le relevé (si
`grille-pleine.pdf` ne donne pas de tableau 4 × 5 : relever la forme des bords, étape 4, et le rapporter : décision de
l'orchestrateur).

**Terminé quand.** Les six PDF sortent sur la VM, le relevé est au rapport (une ligne par fichier, tableaux par page),
le commit est poussé. Rapport : `Réutilisation : écart — patron d'oh29-corpus.py suivi, doc() et ff() d'og58-corpus.py
recopiés (script non importable, changé par OH69)`.

**Commandes.**
```bash
# 1. Synchroniser le Mac vers la VM (avant chaque commande qui s'exécute) ; .git, node_modules, target, dist et
#    modules Wasm de la VM sont exclus, donc ni écrasés ni effacés par --delete.
rsync -a --delete --exclude .git --exclude node_modules --exclude target --exclude dist --exclude dist-proto \
  --exclude /apps/web/src/wasm/ --exclude /apps/web/src/wasm-formats/ --exclude /apps/desktop/src-tauri/gen/ \
  /Users/jeromedenis/.cache/tmp/oh67-clone/ vm-bureau:.cache/tmp/oh67-clone/
# 2. Lancer sur la VM (forme générale ; <dossier> = vide pour la racine, apps/web ou apps/cli)
ssh vm-bureau 'export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH CARGO_BUILD_JOBS=2; cd ~/.cache/tmp/oh67-clone/<dossier> && nice -n 19 <commande> 2>&1 | tail -40'
# 3. Commit et push (Mac)
git -C /Users/jeromedenis/.cache/tmp/oh67-clone add <chemin> …
git -C /Users/jeromedenis/.cache/tmp/oh67-clone -c user.name=jejeasterix -c user.email=jejeasterix@users.noreply.github.com commit -m "<message>" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git -C /Users/jeromedenis/.cache/tmp/oh67-clone push origin feat/oh67-tableaux-pdf
```
Motif d'échec (profil) : `FAIL `, `error TS`, `test result: FAILED`, `error[`, code de sortie non nul.
Dans les étapes, les blocs de code sont indentés de deux espaces par la liste : retirer cette indentation avant de lancer (une fin de heredoc, `VM` ou `TS`, commence sa ligne).

**Étapes.**

- [ ] **Étape 1 : écrire `scripts/essais/fabriques/oh67-corpus.py`.**
  ```python
  #!/usr/bin/env python3
  """Corpus d'OH67 (cadrage oh67-tableaux-pdf, D25, DA6) : six documents à tableaux écrits en ODF plat, convertis en PDF
  par LibreOffice en ligne de commande : grille-pleine.pdf (Writer, 4 × 5, en-tête gras sur fond, colonne de nombres à
  droite, une case à deux lignes), lignes-seules.pdf (Writer, filets horizontaux seuls), fusions.pdf (Writer, une fusion
  de 2 colonnes et une de 2 lignes), deux-pages.pdf (Writer, 3 colonnes, 59 lignes, en-tête répété), diapo-tableau.pdf
  (Impress, fond d'en-tête, marges de case de 0,25 cm), douteux.pdf (Writer, une image dans une case). Lu par
  oh67-pdf-ssim.mjs et par l'option --corpus d'oh67-tableaux-pdf-navigateur.mjs, jamais par verifier.sh. Aucun fichier
  n'est écrit dans le dépôt. Usage : python3 -I oh67-corpus.py <dossier_sortie>"""
  import base64
  import os
  import struct
  import subprocess
  import sys
  import zlib

  out = sys.argv[1]
  os.makedirs(out, exist_ok=True)
  work = os.path.join(out, 'sources')
  os.makedirs(work, exist_ok=True)

  NS = ('xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" '
        'xmlns:style="urn:oasis:names:tc:opendocument:xmlns:style:1.0" '
        'xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0" '
        'xmlns:table="urn:oasis:names:tc:opendocument:xmlns:table:1.0" '
        'xmlns:draw="urn:oasis:names:tc:opendocument:xmlns:drawing:1.0" '
        'xmlns:fo="urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0" '
        'xmlns:xlink="http://www.w3.org/1999/xlink" '
        'xmlns:svg="urn:oasis:names:tc:opendocument:xmlns:svg-compatible:1.0" '
        'xmlns:presentation="urn:oasis:names:tc:opendocument:xmlns:presentation:1.0" '
        'office:version="1.3"')


  def doc(mime, fonts, styles, auto, body, master=''):
      """Document ODF plat (`doc` d'og58-corpus.py, recopié : ce script n'est pas importable et OH69 le change)."""
      return (f'<?xml version="1.0" encoding="UTF-8"?>\n<office:document {NS} office:mimetype="{mime}">'
              f'<office:font-face-decls>{fonts}</office:font-face-decls><office:styles>{styles}</office:styles>'
              f'<office:automatic-styles>{auto}</office:automatic-styles>{master}<office:body>{body}</office:body></office:document>')


  def ff(*names):
      return ''.join(f'<style:font-face style:name="{n}" svg:font-family="\'{n}\'"/>' for n in names)


  def png(w, h, rgb):
      """PNG RVB uni `w × h`, écrit à la main (zlib) : aucune dépendance."""
      raw = b''.join(b'\x00' + bytes(rgb) * w for _ in range(h))

      def chunk(kind, data):
          return struct.pack('>I', len(data)) + kind + data + struct.pack('>I', zlib.crc32(kind + data) & 0xffffffff)
      return (b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0))
              + chunk(b'IDAT', zlib.compress(raw)) + chunk(b'IEND', b''))


  FONTS = ff('Liberation Sans')
  STYLES = ('<style:default-style style:family="paragraph"><style:text-properties style:font-name="Liberation Sans" fo:font-size="11pt"/></style:default-style>'
            '<style:style style:name="Standard" style:family="paragraph"/>')
  CELL = 'fo:padding="0.1cm" fo:border="0.5pt solid #000000"'
  ONLY_BOTTOM = 'fo:padding="0.1cm" fo:border-left="none" fo:border-right="none" fo:border-bottom="0.5pt solid #000000"'
  AUTO = ('<style:style style:name="T" style:family="table"><style:table-properties style:width="16cm" table:align="left"/></style:style>'
          f'<style:style style:name="C" style:family="table-cell"><style:table-cell-properties {CELL}/></style:style>'
          f'<style:style style:name="H" style:family="table-cell"><style:table-cell-properties {CELL} fo:background-color="#d9e2f3"/></style:style>'
          f'<style:style style:name="S1" style:family="table-cell"><style:table-cell-properties {ONLY_BOTTOM} fo:border-top="0.5pt solid #000000"/></style:style>'
          f'<style:style style:name="S" style:family="table-cell"><style:table-cell-properties {ONLY_BOTTOM} fo:border-top="none"/></style:style>'
          '<style:style style:name="PB" style:family="paragraph" style:parent-style-name="Standard"><style:text-properties fo:font-weight="bold"/></style:style>'
          '<style:style style:name="PR" style:family="paragraph" style:parent-style-name="Standard"><style:paragraph-properties fo:text-align="end"/></style:style>')
  COVERED = '<table:covered-table-cell/>'


  def cell(text, style='C', para='Standard', extra=''):
      paras = ''.join(f'<text:p text:style-name="{para}">{t}</text:p>' for t in text.split('\n'))
      return f'<table:table-cell table:style-name="{style}" office:value-type="string"{extra}>{paras}</table:table-cell>'


  def table(name, ncols, rows, header=None):
      head = '' if header is None else f'<table:table-header-rows><table:table-row>{header}</table:table-row></table:table-header-rows>'
      body = ''.join(f'<table:table-row>{r}</table:table-row>' for r in rows)
      return (f'<table:table table:name="{name}" table:style-name="T"><table:table-column table:number-columns-repeated="{ncols}"/>'
              f'{head}{body}</table:table>')


  def writer(name, title, content):
      path = os.path.join(work, f'{name}.fodt')
      body = f'<office:text><text:p text:style-name="PB">{title}</text:p>{content}<text:p/></office:text>'
      with open(path, 'w', encoding='utf-8') as f:
          f.write(doc('application/vnd.oasis.opendocument.text', FONTS, STYLES, AUTO, body))
      return path


  GAZ = [('O2', 'oui', 'non', '12,5'), ('CO2', 'non', 'oui', '8'), ('N2', 'oui\nà froid', 'oui', '140'), ('Ar', 'non', 'non', '0,9')]
  JOURS = [('Jour', 'Matin', 'Soir'), ('Lundi', 'Maths', 'Sport'), ('Mardi', 'Français', 'Musique'), ('Mercredi', 'Histoire', 'Dessin'), ('Jeudi', 'Anglais', 'Sciences')]
  IMAGE = (f'<draw:frame svg:width="1.5cm" svg:height="1cm" text:anchor-type="as-char"><draw:image><office:binary-data>'
           f'{base64.b64encode(png(30, 20, (40, 120, 200))).decode()}</office:binary-data></draw:image></draw:frame>')
  sources = [
      writer('grille-pleine', 'Relevé des gaz', table('T1', 4, [''.join(cell(h, 'H', 'PB') for h in ('Gaz', 'Entrée', 'Sortie', 'Débit'))]
                                                       + [''.join(cell(v) for v in r[:3]) + cell(r[3], para='PR') for r in GAZ])),
      writer('lignes-seules', 'Emploi du temps', table('T2', 3, [''.join(cell(v, 'S1' if j == 0 else 'S', 'PB' if j == 0 else 'Standard') for v in r)
                                                                for j, r in enumerate(JOURS)])),
      writer('fusions', 'Fusions', table('T3', 4, [
          cell('Gaz') + cell('Fusion large', extra=' table:number-columns-spanned="2" table:number-rows-spanned="1"') + COVERED + cell('Débit'),
          cell('Fusion haute', extra=' table:number-columns-spanned="1" table:number-rows-spanned="2"') + cell('a') + cell('b') + cell('c'),
          COVERED + cell('d') + cell('e') + cell('f'),
          cell('Ar') + cell('g') + cell('h') + cell('i')])),
      writer('deux-pages', 'Notes de la classe', table('T4', 3, [cell(f'Ligne {k}') + cell('6e A') + cell(str(10 + k % 10), para='PR') for k in range(1, 60)],
                                                        header=''.join(cell(h, 'H', 'PB') for h in ('Élève', 'Classe', 'Note')))),
      writer('douteux', 'Matériel', table('T5', 3, [
          cell('Nom') + cell('Image') + cell('Salle'),
          cell('Loupe') + f'<table:table-cell table:style-name="C" office:value-type="string"><text:p>{IMAGE}</text:p></table:table-cell>' + cell('B2'),
          cell('Règle') + cell('Rien') + cell('B3')])),
  ]

  # Présentation : un titre et un tableau 3 × 3, fond d'en-tête, bordures fines ; marges de case par défaut (0,25 cm).
  IMPRESS = ('<style:style style:name="ce" style:family="table-cell"><style:graphic-properties draw:fill="none"/>'
             '<style:paragraph-properties fo:border="0.5pt solid #000000"/><style:text-properties fo:font-size="18pt"/></style:style>'
             '<style:style style:name="ceH" style:family="table-cell"><style:graphic-properties draw:fill="solid" draw:fill-color="#d9e2f3"/>'
             '<style:paragraph-properties fo:border="0.5pt solid #000000"/><style:text-properties fo:font-size="18pt" fo:font-weight="bold"/></style:style>')
  ROWS = [('Gaz', 'Entrée', 'Sortie'), ('O2', 'oui', 'non'), ('CO2', 'non', 'oui')]
  CELLS = ''.join('<table:table-row>' + ''.join(f'<table:table-cell table:style-name="{"ceH" if j == 0 else "ce"}" office:value-type="string"><text:p>{v}</text:p></table:table-cell>' for v in r)
                  + '</table:table-row>' for j, r in enumerate(ROWS))
  SLIDE = ('<office:presentation><draw:page draw:name="d1" draw:master-page-name="Default">'
           '<draw:frame svg:x="1.5cm" svg:y="0.6cm" svg:width="25cm" svg:height="2cm"><draw:text-box><text:p>Tableau des échanges</text:p></draw:text-box></draw:frame>'
           f'<draw:frame svg:x="3cm" svg:y="4cm" svg:width="20cm" svg:height="6cm"><table:table><table:table-column table:number-columns-repeated="3"/>{CELLS}</table:table></draw:frame>'
           '</draw:page></office:presentation>')
  impress = os.path.join(work, 'diapo-tableau.fodp')
  with open(impress, 'w', encoding='utf-8') as f:
      f.write(doc('application/vnd.oasis.opendocument.presentation', FONTS, '', IMPRESS, SLIDE,
                  '<office:master-styles><style:master-page style:name="Default"/></office:master-styles>'))
  sources.append(impress)

  subprocess.run(['nice', '-n', '19', 'soffice', '--headless', f'-env:UserInstallation=file://{work}/profil', '--convert-to', 'pdf',
                  '--outdir', out, *sources], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=1200)
  missing = [s for s in sources if not os.path.exists(os.path.join(out, os.path.basename(s).rsplit('.', 1)[0] + '.pdf'))]
  if missing:
      sys.exit(f'oh67-corpus.py : PDF absents pour {", ".join(missing)}')
  print(f'oh67-corpus.py : {len(sources)} PDF dans {out}')
  ```

- [ ] **Étape 2 : fabriquer le corpus sur la VM.** Synchroniser (commande 1), puis
  `ssh vm-bureau 'cd ~/.cache/tmp/oh67-clone && rm -rf ~/.cache/tmp/oh67-corpus && nice -n 19 python3 -I scripts/essais/fabriques/oh67-corpus.py ~/.cache/tmp/oh67-corpus 2>&1 | tail -3; ls ~/.cache/tmp/oh67-corpus/*.pdf | wc -l'`
  Attendu : `oh67-corpus.py : 6 PDF dans /home/…/oh67-corpus` et `6`. Un code non nul de `soffice` : relire le message,
  corriger le XML (jamais en retirant un document du corpus).

- [ ] **Étape 3 : relever ce que la CLI de la tête en tire (tableaux par page).** CLI construite en T5 ; sinon
  `pnpm --filter @roomboard/cli build` d'abord.
  ```bash
  ssh vm-bureau 'bash -s' <<'VM'
  cd ~/.cache/tmp/oh67-clone
  for f in ~/.cache/tmp/oh67-corpus/*.pdf; do
    node apps/cli/dist/roomboard.mjs state "$f" --pdf editable | node -e 'let s = ""; process.stdin.on("data", (d) => (s += d)).on("end", () => { const st = JSON.parse(s.split("\n")[0]); console.log(process.argv[1], st.pages.map((p, i) => `p${i + 1}: ` + (p.elements.filter((e) => e.kind === "table").map((e) => `${e.table.cols.length}x${e.table.rows.length}` + (e.table.merges.length ? `/${e.table.merges.length} fusions` : "")).join(",") || "aucun")).join(" | ")); });' "$(basename "$f")"
  done
  VM
  ```
  Attendu au lot A : `grille-pleine.pdf p1: 4x5` ; `lignes-seules.pdf p1: aucun` ; `douteux.pdf p1: aucun` ;
  `fusions.pdf p1: aucun` (fusions lues au lot B) ; `deux-pages.pdf` : un `3x…` par page ; `diapo-tableau.pdf` : relevé
  tel quel. Recopier ces six lignes au rapport.

- [ ] **Étape 4 (seulement si `grille-pleine.pdf p1` n'est pas `4x5`) : relever la forme des bords (H7).** Fichier de
  diagnostic écrit sur la VM seulement (jamais sur le Mac ni dans un commit ; la synchronisation suivante l'efface) :
  ```bash
  ssh vm-bureau 'bash -s' <<'VM'
  export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH
  cd ~/.cache/tmp/oh67-clone/apps/web
  cat > src/platform/oh67-bords.diag.test.ts <<'TS'
  import { readFileSync } from "node:fs";
  import { homedir } from "node:os";
  import { it } from "vitest";
  import { extractPdfPage, type PdfjsObjectsPage, type PdfjsOps } from "./pdf-objects";
  it("bords de grille-pleine.pdf", async () => {
    const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
    const doc = await pdfjs.getDocument({ data: new Uint8Array(readFileSync(`${homedir()}/.cache/tmp/oh67-corpus/grille-pleine.pdf`)), fontExtraProperties: true, isOffscreenCanvasSupported: false, verbosity: 0 }).promise;
    const p = await extractPdfPage((await doc.getPage(1)) as unknown as PdfjsObjectsPage, pdfjs.OPS as unknown as PdfjsOps);
    for (const q of p.paths) console.log(JSON.stringify({ order: q.order, fill: q.fill, stroke: q.stroke, width: q.width, subs: q.subpaths.map((s) => [s.kind, s.box.map((v) => Math.round(v * 10) / 10)]) }));
    for (const t of p.items) console.log(JSON.stringify({ str: t.str, x: Math.round(t.x * 10) / 10, baseline: Math.round(t.baseline * 10) / 10, size: t.size }));
  }, 60_000);
  TS
  nice -n 19 npx vitest run src/platform/oh67-bords.diag.test.ts 2>&1 | grep '^{' | head -80
  rm -f src/platform/oh67-bords.diag.test.ts
  VM
  ```
  Recopier ces lignes au rapport ; ne rien changer au code de reconnaissance ; l'orchestrateur décide.

- [ ] **Étape 5 : commit et push.**
  ```bash
  git -C /Users/jeromedenis/.cache/tmp/oh67-clone add scripts/essais/fabriques/oh67-corpus.py
  git -C /Users/jeromedenis/.cache/tmp/oh67-clone -c user.name=jejeasterix -c user.email=jejeasterix@users.noreply.github.com commit -m "test(oh67): LibreOffice corpus of six table PDFs, built on the VM" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
  git -C /Users/jeromedenis/.cache/tmp/oh67-clone push origin feat/oh67-tableaux-pdf
  ```

---

<a id="tache-t8"></a>
### Tâche T8 — [lot A] Essai navigateur (S1, S4) et inscription dans `verifier.sh --e2e`

**Objectif.** Jouer S1 et S4 dans l'application construite, comme un enseignant au doigt : déposer le PDF de
`pdfTableaux`, garder « Pouvoir modifier le texte et les images », toucher « Importer » ; la page 1 porte un tableau
4 × 5 ; outil Tableau touché, case touchée et retapée, Échap, « + Ligne » ; enregistré, relu, rouvert, relu ; la CLI
voit le même tableau ; les pages douteuses gardent leur texte, modifiable. `--corpus` rejoue le dépôt et la case retapée
sur `grille-pleine.pdf` de LibreOffice. `--captures` (à la main seulement) écrit trois captures 2x. L'essai entre au
bloc `--e2e` de `verifier.sh` et dans sa garde. Cadrage : D23, D29, S1, S4.

**Fichiers.**
- Créer : `scripts/essais/oh67-tableaux-pdf-navigateur.mjs`
- Modifier : `scripts/verifier.sh` (deux lignes après `echo "OG99 PDF modifiable : OK"`, `:149`), `scripts/tests/verifier-e2e.test.sh` (deux lignes après le contrôle d'OG99, `:21`)

**Interfaces.**
- Consomme : `clickItem`, `coqueCsp`, `DIST`, `dropFile`, `Echec`, `foldOptions`, `frames`, `gitSha`, `item`, `loadPlaywright`, `pageTo`, `ROOT`, `serve`, `solidPng`, `stageBox`, `stageMouse`, `TAB` (`scripts/essais/commun.mjs`) ; `pdfTableaux`, `TABLEAUX`, `pdfDiapos` (`fabriques/pdf.mjs`, T1) ; oracles de l'application : `#stage[data-tool|data-table|data-page|data-camera|data-elements]`, `#texte-edition`, `button[data-table-action="table-row-insert"]`, `[data-panel="pdf-import"]`, `[data-choice="editable"]`, `[data-pdf-action="import"]`, mesures `pdf-pose p<n>` ; CLI `state … --pdf editable` (T5) ; `oh67-corpus.py` (T7).
- Produit (lu par T10, T11) : `node scripts/essais/oh67-tableaux-pdf-navigateur.mjs [--captures] [--corpus]` ; code 0, 1 (échec), 2 (outil absent) ; dernière ligne `OH67 tableaux PDF : OK`. Fonctions du module que T10 appelle sans les changer : `helpers(page, tmp)` qui rend `h = { page, errors, check, attr, waitAttr, tabs, waitTabs, fit, tapAt, editorValue, shot, download, state, tablesOf, textsOf, cellText, centerOf, importPdf, openText, tmp }` ; `cellCenter(x, top, cols, row, r, c): [number, number]` (unités de page) ; `s1s4(h)` écrit `<tmp>/tableaux.pdf` ; `corpusA(h)` écrit `<tmp>/corpus/` ; `scenario(page, url, tmp)` les appelle dans cet ordre.
- Réutilise : `scripts/essais/commun.mjs:224` (`choosePdf` : non appelé ici, la boîte est jouée au doigt), `dropFile`, `pageTo` (`:141`), `serve`, `coqueCsp`, `item`, `clickItem("fit-page")` — appels.
- Réutilise : `og99-pdf-modifiable-navigateur.mjs` (dépôt, `hasTouch`, CSP de la coque, repli `?fichiers=repli`, `main`) et `c10a-tableau-navigateur.mjs` (oracles `data-table`, `#texte-edition`, « + Ligne » par le DOM) — nouveau module, un essai par chantier.

**Test et commande bornée.** Sur la VM, application et CLI construites :
`node scripts/essais/oh67-tableaux-pdf-navigateur.mjs` ; réussite : lignes `ok — S1 : …` (≥ 11) et `ok — S4 : …` (≥ 4),
ligne `ok — S1 : la case touchée au doigt s'ouvre en saisie`, dernière ligne `OH67 tableaux PDF : OK`, code 0 ; échec :
`OH67 tableaux PDF : ÉCHEC`. Puis `--corpus` : lignes `ok — corpus :` (≥ 4) et OK. Tests à garder verts (zone de l'import
PDF et de l'outil Tableau) : `og99-pdf-modifiable-navigateur.mjs` → `OG99 PDF modifiable : OK`,
`c10a-tableau-navigateur.mjs` → `C10a tableau : OK`. `bash scripts/tests/verifier-e2e.test.sh` → `verifier-e2e.test.sh : OK`.

**Preuve visuelle.** Lectures d'abord, dans l'essai : `data-tool="table"`, `data-table="4x5@1,0"` à la case touchée,
`#texte-edition` = « O2 », puis `data-table="4x6@1,0"` après « + Ligne ». Captures (à la main, `--captures`, T11) :
`docs/design/captures/imports-pdf-tableaux/tableau-importe.png` (page 1 cadrée : grille à sa place, en-tête bleuté,
nombres à droite), `tableau-case-retapee.png` (case « Hélium » active), `tableau-ligne-ajoutee.png` (6 lignes, colonnes
alignées).

**Contraintes** (recopiées de « Global Constraints ») :
- Édition sur le Mac, dans `/Users/jeromedenis/.cache/tmp/oh67-clone` (branche `feat/oh67-tableaux-pdf`). Aucun build, test, wasm-pack ni mesure sur le Mac (8 Go) : tout ce qui s'exécute tourne sur la VM, après synchronisation (bloc « Commandes »). `CARGO_BUILD_JOBS=2`, `nice -n 19` ; `CARGO_TARGET_DIR=~/.cache/tmp/oh67-target` pour un cargo lancé à la main (aucun ici).
- Test rouge d'abord : le test écrit échoue avant le code, pour la raison annoncée.
- Ce qui peut vivre côté TS y vit : aucun Rust changé, aucun plafond Wasm baissé ni relevé, `opt-level = "z"` refusé ; marge du module principal sous 40 Ko : arrêt et rapport.
- Aucun seuil ni délai de test relevé ; aucun test désactivé, sauté (`.skip`, `.only`, `describe.skip`) ni retiré.
- Git : `git add` fichier par fichier ; jamais `git add -A`, `git add .`, `--all`, `commit -a`, `--force`, `git tag`, `gh release`. Auteur `jejeasterix <jejeasterix@users.noreply.github.com>`, message en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, puis `git push origin feat/oh67-tableaux-pdf` sans `--force`.
- Corpus : PDF fabriqués par pdf-lib dans les fabriques, ou par LibreOffice en ligne de commande sur la VM ; aucun fichier téléchargé dans le dépôt ; aucun service distant, aucun modèle d'IA, aucune dépendance neuve (ni GPL, LGPL, AGPL).
- Tactile d'abord (cibles ≥ 48 px, équivalent clavier) ; mots de tous les jours à l'écran ; aucun libellé neuf (D22).
- Chantiers voisins (PR 120 OG91, PR 112 OH1 ; aussi PR 119, 121, 115, 113 et la branche OH69) : ajouts seulement. Blocs à ne pas réécrire (lignes de la base `466e7baf`) : `board-list.ts:14-20`, `:38-44`, `:179-217`, `:400-423` ; `board-io.ts:390-398` ; `pdf-board.ts:179-200` ; `pdf-editable.ts` après `:72`. Fichiers à ne pas toucher : `table-geom.ts`, `text-layout.ts`, `canvas2d.ts`, `pdf-objects.ts`, `pdf-objects-reader.ts`, `og58-corpus.py`, `open-export.ts`, `crates/**`.
- Un seul sous-agent à la fois sur le Mac : les tâches passent en séquence, dans le même clone.
- Aucune option de capture dans `verifier.sh` : un `verifier.sh --e2e` ne réécrit jamais une capture commitée.
- Aucune requête hors de 127.0.0.1 (route Playwright qui refuse le reste).

**Interdits.** Un clic souris là où le geste doit être au doigt (case du tableau, outil Tableau, « Importer ») ;
`page.clock.setFixedTime` (il vide la chronologie des mesures) ; LibreOffice ou `--corpus` dans `verifier.sh` ; toucher
`og99-pdf-modifiable-navigateur.mjs` ou `c10a-tableau-navigateur.mjs`.

**Terminé quand.** L'essai passe avec et sans `--corpus`, les deux essais voisins passent, la garde passe, le commit est
poussé. Rapport : `Réutilisation : appelé commun.mjs (dropFile, pageTo, serve, coqueCsp, item, clickItem, stageBox,
stageMouse, foldOptions)` ou `Réutilisation : écart — <pourquoi>`.

**Commandes.**
```bash
# 1. Synchroniser le Mac vers la VM (avant chaque commande qui s'exécute) ; .git, node_modules, target, dist et
#    modules Wasm de la VM sont exclus, donc ni écrasés ni effacés par --delete.
rsync -a --delete --exclude .git --exclude node_modules --exclude target --exclude dist --exclude dist-proto \
  --exclude /apps/web/src/wasm/ --exclude /apps/web/src/wasm-formats/ --exclude /apps/desktop/src-tauri/gen/ \
  /Users/jeromedenis/.cache/tmp/oh67-clone/ vm-bureau:.cache/tmp/oh67-clone/
# 2. Lancer sur la VM (forme générale ; <dossier> = vide pour la racine, apps/web ou apps/cli)
ssh vm-bureau 'export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH CARGO_BUILD_JOBS=2; cd ~/.cache/tmp/oh67-clone/<dossier> && nice -n 19 <commande> 2>&1 | tail -40'
# 3. Commit et push (Mac)
git -C /Users/jeromedenis/.cache/tmp/oh67-clone add <chemin> …
git -C /Users/jeromedenis/.cache/tmp/oh67-clone -c user.name=jejeasterix -c user.email=jejeasterix@users.noreply.github.com commit -m "<message>" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git -C /Users/jeromedenis/.cache/tmp/oh67-clone push origin feat/oh67-tableaux-pdf
```
Motif d'échec (profil) : `FAIL `, `error TS`, `test result: FAILED`, `error[`, code de sortie non nul.
Dans les étapes, les blocs de code sont indentés de deux espaces par la liste : retirer cette indentation avant de lancer (une fin de heredoc, `VM` ou `TS`, commence sa ligne).

**Étapes.**

- [ ] **Étape 1 : écrire l'essai, `scripts/essais/oh67-tableaux-pdf-navigateur.mjs`** (il échoue tant que l'application
  construite n'a pas les tableaux : c'est son test rouge, joué à l'étape 2 sur la base si besoin).
  ```js
  #!/usr/bin/env node
  // Essai OH67 au navigateur (cadrage oh67-tableaux-pdf, S1 et S4 ; S2 et S3 au lot B ; D23, D29) : PDF de tableaux
  // fabriqué ici (`pdfTableaux`, fabriques/pdf.mjs) déposé et importé en « Pouvoir modifier le texte et les images » ; la
  // page 1 porte un tableau 4 × 5 ; outil Tableau touché au doigt, case touchée et retapée, « + Ligne », colonnes restées
  // alignées, enregistré, rouvert ; la CLI voit le même tableau ; pages douteuses gardées en traits et boîtes, texte
  // modifiable. Application construite servie avec la CSP de la coque, Chromium headless, repli (`?fichiers=repli`),
  // écran tactile (`hasTouch`). Code : 0 réussi, 1 échec, 2 outil absent.
  // Options : --captures (captures 2x dans docs/design/captures/imports-pdf-tableaux/, à la main seulement), --corpus
  // (corpus LibreOffice d'oh67-corpus.py : critère de fin, jamais par verifier.sh).
  import { spawnSync } from "node:child_process";
  import { existsSync, mkdirSync } from "node:fs";
  import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
  import { createRequire } from "node:module";
  import { tmpdir } from "node:os";
  import { join } from "node:path";
  import { clickItem, coqueCsp, DIST, dropFile, Echec, foldOptions, frames, gitSha, item, loadPlaywright, pageTo, ROOT, serve, solidPng, stageBox, stageMouse, TAB } from "./commun.mjs";
  import { pdfDiapos, pdfTableaux, TABLEAUX } from "./fabriques/pdf.mjs";

  const LABEL = "OH67 tableaux PDF";
  const web = createRequire(join(ROOT, "apps", "web", "package.json"));
  const lib = web("pdf-lib");
  const CLI = join(ROOT, "apps", "cli", "dist", "roomboard.mjs");
  const CORPUS = join(ROOT, "scripts", "essais", "fabriques", "oh67-corpus.py");
  const CAPTURES = join(ROOT, "docs", "design", "captures", "imports-pdf-tableaux");
  const DIALOG = '[data-panel="pdf-import"]';
  const ROW_INSERT = 'button[data-table-action="table-row-insert"]';
  /** Fenêtre large : la rangée contextuelle du tableau tient à côté des îlots. */
  const VIEW = { width: 1600, height: 1000 };
  const S = 1920 / TABLEAUX.w;
  const args = process.argv.slice(2);
  const opts = { captures: args.includes("--captures"), corpus: args.includes("--corpus") };
  const sum = (v, n) => v.slice(0, n).reduce((a, b) => a + b, 0);
  /** Centre (unités de page) de la case (r, c) d'une grille de `pdfTableaux` au coin (x, top), en points PDF. */
  const cellCenter = (x, top, cols, row, r, c) => [(x + sum(cols, c) + cols[c] / 2) * S, (top + r * row + row / 2) * S];

  function helpers(page, tmp) {
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    page.on("dialog", (d) => d.accept());
    const check = (cond, msg) => {
      if (!cond) throw new Echec(msg);
      console.log(`ok — ${msg}`);
    };
    const attr = (name) => page.getAttribute("#stage", name);
    const waitAttr = (name, v) =>
      page.waitForFunction(([n, v]) => document.querySelector("#stage")?.getAttribute(n) === v, [name, v], { timeout: 60000 }).catch(async () => {
        throw new Echec(`${name} attendu « ${v} », lu « ${await attr(name)} »`);
      });
    const tabs = () => page.locator(TAB).count();
    const waitTabs = (n) =>
      page.waitForFunction((n) => document.querySelectorAll('[role="tab"][data-tab]').length === n, n, { timeout: 60000 }).catch(async () => {
        throw new Echec(`onglets attendus ${n}, lus ${await tabs()}`);
      });
    const poses = () => page.evaluate(() => performance.getEntriesByType("measure").filter((m) => /^pdf-pose p\d+$/.test(m.name)).length);
    const camera = async () => {
      const [zoom, tx, ty] = ((await attr("data-camera")) ?? "").split(",").map(Number);
      return { zoom, tx, ty };
    };
    const fit = async () => {
      await clickItem(page, "fit-page").catch(() => undefined);
      await frames(page);
    };
    const toStage = async (x, y) => {
      const c = await camera();
      return [x * c.zoom + c.tx, y * c.zoom + c.ty];
    };
    /** Toucher au doigt le point monde (x, y). */
    const tapAt = async (x, y) => {
      const [sx, sy] = await toStage(x, y);
      const b = await stageBox(page);
      await page.touchscreen.tap(b.x + sx, b.y + sy);
      await frames(page);
    };
    const mouse = stageMouse(page);
    const editorValue = () => page.$eval("#texte-edition", (z) => ("value" in z ? z.value : z.textContent) ?? "");
    const shot = async (name) => {
      if (!opts.captures) return;
      mkdirSync(CAPTURES, { recursive: true });
      const path = join(CAPTURES, name);
      await frames(page);
      await page.screenshot({ path });
      console.log(`capture : ${path}`);
    };
    const download = async (press, name) => {
      const dl = page.waitForEvent("download");
      await press();
      const file = join(tmp, name);
      await (await dl).saveAs(file);
      return file;
    };
    const state = (file, extra = []) => {
      const r = spawnSync("node", [CLI, "state", file, ...extra], { encoding: "utf8", maxBuffer: 1 << 28 });
      if (r.status !== 0) throw new Echec(`state ${file} : code ${r.status} ; ${r.stderr}`);
      return JSON.parse(r.stdout.split("\n")[0]);
    };
    const tablesOf = (st, i) => st.pages[i].elements.filter((e) => e.kind === "table");
    const textsOf = (st, i) => st.pages[i].elements.filter((e) => e.kind === "text").map((e) => String(e.text.content));
    /** Texte de la case (r, c) d'une vue de tableau lue par `state` (ids de lignes et de colonnes). */
    const cellText = (t, r, c) => t.cells.find((x) => x.row === t.rows[r].id && x.col === t.cols[c].id)?.text ?? "";
    /** Centre (unités de page) de la case (r, c) d'un élément tableau lu par `state`. */
    const centerOf = (el, r, c) => [
      el.transform[4] + sum(el.table.cols.map((x) => x.width), c) + el.table.cols[c].width / 2,
      el.transform[5] + sum(el.table.rows.map((x) => x.height), r) + el.table.rows[r].height / 2,
    ];
    /** Dépôt d'un PDF, choix 1 vérifié, « Importer » touché au doigt ; attend l'onglet, la page 1 et les `pages` poses. */
    const importPdf = async (name, bytes, pages) => {
      const n0 = await tabs();
      const p0 = await poses();
      await dropFile(page, "#stage", name, bytes, "application/pdf");
      await page.waitForSelector(DIALOG, { state: "visible", timeout: 30000 });
      check((await page.getAttribute(`${DIALOG} [data-choice="editable"]`, "aria-checked")) === "true", `${name} : « Pouvoir modifier le texte et les images » choisi à l'ouverture`);
      await page.tap(`${DIALOG} [data-pdf-action="import"]`);
      await page.waitForSelector(DIALOG, { state: "detached", timeout: 30000 });
      await waitTabs(n0 + 1);
      await waitAttr("data-page", `1/${pages}`);
      await page
        .waitForFunction(([p0, n]) => performance.getEntriesByType("measure").filter((m) => /^pdf-pose p\d+$/.test(m.name)).length >= p0 + n, [p0, pages], { timeout: 120000 })
        .catch(() => {
          throw new Echec(`${name} : ${pages} poses attendues`);
        });
    };
    /** Outil Texte, clic au point monde (x, y) : la saisie s'ouvre ; rend son texte, Échap, retour à Sélection. */
    const openText = async (x, y) => {
      await page.click(item("text"));
      const [sx, sy] = await toStage(x, y);
      await mouse.click(sx, sy);
      await page.waitForSelector("#texte-edition", { state: "visible", timeout: 5000 });
      const v = await editorValue();
      await page.keyboard.press("Escape");
      await frames(page);
      await page.click(item("select"));
      return v;
    };
    return { page, errors, check, attr, waitAttr, tabs, waitTabs, fit, tapAt, editorValue, shot, download, state, tablesOf, textsOf, cellText, centerOf, importPdf, openText, tmp };
  }

  /** S1 et S4 sur `pdfTableaux` (et S4 sur `pdfDiapos` p. 4). Écrit `<tmp>/tableaux.pdf`, relu par le lot B. */
  async function s1s4(h) {
    const { page, check, attr, waitAttr } = h;
    const bytes = await pdfTableaux(lib);
    const pdfFile = join(h.tmp, "tableaux.pdf");
    await writeFile(pdfFile, bytes);

    // ---- S1 : dépôt, « Importer » touché, page 1 = un tableau 4 × 5 ; case touchée et retapée, « + Ligne » ----
    await h.importPdf("tableaux.pdf", bytes, 6);
    await h.fit();
    await h.shot("tableau-importe.png");
    await page.tap(item("table"));
    await frames(page);
    check((await attr("data-tool")) === "table", 'S1 : outil Tableau touché au doigt (data-tool="table")');
    const toolH = await page.$eval(item("table"), (b) => Math.round(b.getBoundingClientRect().height));
    check(toolH >= 48, `S1 : bouton Tableau de ${toolH} px (48 au moins)`);
    await h.tapAt(...cellCenter(TABLEAUX.x, TABLEAUX.top, TABLEAUX.cols, TABLEAUX.row, 1, 0));
    await waitAttr("data-table", "4x5@1,0");
    const before = await h.editorValue();
    check(before === TABLEAUX.rows[0][0], `S1 : la case touchée au doigt s'ouvre en saisie (« ${before} », data-table="4x5@1,0")`);
    await page.keyboard.press("Control+a");
    await page.keyboard.type("Hélium");
    await page.keyboard.press("Escape");
    await frames(page);
    check((await page.$eval("#texte-edition", (z) => z.hidden)) && (await attr("data-table")) === "4x5@1,0", "S1 : « Hélium » tapé, Échap : saisie fermée, la case reste active");
    await h.shot("tableau-case-retapee.png");
    const rowH = await page.$eval(ROW_INSERT, (b) => Math.round(b.getBoundingClientRect().height));
    check(rowH >= 48, `S1 : bouton « + Ligne » de ${rowH} px (48 au moins)`);
    // « + Ligne » par le DOM, comme c10a-tableau-navigateur.mjs (la rangée contextuelle peut passer sous un îlot).
    await page.$eval(ROW_INSERT, (b) => b.click());
    await waitAttr("data-table", "4x6@1,0");
    check(true, 'S1 : « + Ligne » : data-table="4x6@1,0"');
    await h.shot("tableau-ligne-ajoutee.png");
    const saved = await h.download(() => page.keyboard.press("Control+s"), "tableaux.roomboard");
    const st = h.state(saved);
    const [t] = h.tablesOf(st, 0);
    check(h.tablesOf(st, 0).length === 1 && t.table.cols.length === 4 && t.table.rows.length === 6, "S1 : enregistré : page 1 = un tableau de 4 colonnes et 6 lignes");
    const widths = t.table.cols.map((c) => c.width);
    check(
      widths.every((w, j) => Math.abs(w - TABLEAUX.cols[j] * S) < 0.5) && Math.abs(t.transform[4] - TABLEAUX.x * S) < 0.5 && Math.abs(t.transform[5] - TABLEAUX.top * S) < 0.5,
      `S1 : colonnes restées alignées sur le PDF (${widths.map((w) => w.toFixed(1)).join(", ")})`,
    );
    check(h.cellText(t.table, 1, 0) === "Hélium", "S1 : enregistré : la case retapée garde « Hélium »");
    const head = t.table.cells.find((x) => x.row === t.table.rows[0].id && x.col === t.table.cols[0].id);
    check(head?.text === "Gaz" && head.spans.some((s) => s.attrs.bold === true) && head.fill === TABLEAUX.fill, `S1 : en-tête « Gaz » en gras sur son fond ${TABLEAUX.fill}`);
    const debit = t.table.cells.filter((x) => x.col === t.table.cols[3].id && x.row !== t.table.rows[0].id && x.text !== "");
    check(debit.length === 4 && debit.every((x) => x.ha === "right"), "S1 : les nombres de « Débit » restent alignés à droite");
    const n1 = await h.tabs();
    await dropFile(page, "#stage", "tableaux.roomboard", await readFile(saved), "application/x-roomboard");
    await h.waitTabs(n1 + 1);
    await waitAttr("data-page", "1/6");
    const again = h.state(await h.download(() => page.keyboard.press("Control+s"), "tableaux-rouvert.roomboard"));
    const [t2] = h.tablesOf(again, 0);
    check(t2 !== undefined && t2.table.rows.length === 6 && h.cellText(t2.table, 1, 0) === "Hélium", "S1 : rouvert : la ligne ajoutée et « Hélium » sont là");
    const cli = h.state(pdfFile, ["--pdf", "editable"]);
    const [ct] = h.tablesOf(cli, 0);
    check(ct !== undefined && ct.table.cols.length === 4 && ct.table.rows.length === 5 && ct.table.cells.some((c) => c.text === "Gaz"), "S1 : roomboard state tableaux.pdf --pdf editable : page 1 = un tableau 4 × 5 qui contient « Gaz »");

    // ---- S4 : pages douteuses en traits et boîtes, sans perte, texte modifiable ----
    for (const [i, rows] of [[1, TABLEAUX.seules.rows], [3, TABLEAUX.cheval.rows]]) {
      const words = rows.flat().filter((w) => w !== "");
      const texts = h.textsOf(st, i).join(" ");
      check(h.tablesOf(st, i).length === 0 && h.tablesOf(cli, i).length === 0 && words.every((w) => texts.includes(w)), `S4 : page ${i + 1} : aucun tableau, tout le texte présent (${words.length} mots)`);
    }
    await pageTo(page, 2);
    await h.fit();
    const jour = await h.openText((TABLEAUX.x + TABLEAUX.pad + 8) * S, (TABLEAUX.top + TABLEAUX.row / 2) * S);
    check(jour.includes(TABLEAUX.seules.rows[0][0]), `S4 : page 2 : outil Texte, clic sur « ${TABLEAUX.seules.rows[0][0]} » : il s'ouvre en saisie (« ${jour} »)`);
    const diaposPdf = join(h.tmp, "diapos.pdf");
    await writeFile(diaposPdf, await pdfDiapos(lib, solidPng(200, 150, [40, 120, 200])));
    const dst = h.state(diaposPdf, ["--pdf", "editable"]);
    const lines = dst.pages[3].elements.filter((e) => e.kind === "shape" && e.shape.shape === "line").length;
    const dwords = ["Gaz", "Entrée", "Sortie", "O2", "CO2", "oui", "non"];
    check(h.tablesOf(dst, 3).length === 0 && lines === 8 && dwords.every((w) => h.textsOf(dst, 3).join(" ").includes(w)), `S4 : diapos p. 4 (texte à 12 pt du bord, D28) : aucun tableau, ${lines} traits, textes gardés`);
  }

  /** --corpus (lot A) : grille-pleine.pdf de Writer en tableau, case touchée, « + Ligne » ; filets seuls et image : aucun tableau. */
  async function corpusA(h) {
    const { page, check, waitAttr } = h;
    const dir = join(h.tmp, "corpus");
    const py = spawnSync("nice", ["-n", "19", "python3", "-I", CORPUS, dir], { encoding: "utf8", timeout: 1_200_000 });
    if (py.status !== 0) throw new Echec(`oh67-corpus.py : code ${py.status} ; ${py.stderr}`);
    const pdf = (name) => join(dir, name);
    const grille = h.state(pdf("grille-pleine.pdf"), ["--pdf", "editable"]);
    const [t] = h.tablesOf(grille, 0);
    check(t !== undefined && t.table.cols.length === 4 && t.table.rows.length === 5 && t.table.cells.some((c) => c.text === "Gaz"), "corpus : grille-pleine.pdf (Writer) : page 1 = un tableau 4 × 5 qui contient « Gaz »");
    await h.importPdf("grille-pleine.pdf", await readFile(pdf("grille-pleine.pdf")), grille.pages.length);
    await h.fit();
    await page.tap(item("table"));
    await frames(page);
    await h.tapAt(...h.centerOf(t, 1, 0));
    await waitAttr("data-table", "4x5@1,0");
    check((await h.editorValue()) === "O2", "corpus : grille-pleine.pdf : la case touchée au doigt s'ouvre sur « O2 »");
    await page.keyboard.press("Escape");
    await page.$eval(ROW_INSERT, (b) => b.click());
    await waitAttr("data-table", "4x6@1,0");
    check(true, 'corpus : grille-pleine.pdf : « + Ligne » : data-table="4x6@1,0"');
    for (const name of ["lignes-seules.pdf", "douteux.pdf"]) {
      const st = h.state(pdf(name), ["--pdf", "editable"]);
      check(st.pages.every((_, i) => h.tablesOf(st, i).length === 0) && h.textsOf(st, 0).length > 0, `corpus : ${name} : aucun tableau, texte gardé`);
    }
    const diapo = h.state(pdf("diapo-tableau.pdf"), ["--pdf", "editable"]);
    console.log(`relevé — corpus : diapo-tableau.pdf (Impress) : ${h.tablesOf(diapo, 0).length} tableau(x) en page 1`);
  }

  async function scenario(page, url, tmp) {
    const h = helpers(page, tmp);
    await foldOptions(page);
    await page.goto(url);
    await page.waitForSelector("#stage");
    await frames(page);
    await s1s4(h);
    if (opts.corpus) await corpusA(h);
    h.check(h.errors.length === 0, `aucune erreur dans la page${h.errors.length > 0 ? ` : ${h.errors.join(" | ")}` : ""}`);
  }

  async function main() {
    console.log(`sha ${gitSha()}`);
    if (!existsSync(join(DIST, "index.html"))) {
      console.error(`${LABEL} : ÉCHEC — apps/web/dist absent : lancer d'abord scripts/verifier.sh (Wasm et application)`);
      return 1;
    }
    if (!existsSync(CLI)) {
      console.error(`${LABEL} : ÉCHEC — apps/cli/dist absent : lancer d'abord scripts/verifier.sh (CLI construite)`);
      return 1;
    }
    const pw = await loadPlaywright();
    if (!pw) {
      console.error(`${LABEL} : outil absent — Playwright introuvable (npx -y playwright@1.65.1 --version, ou PLAYWRIGHT_MODULE=…)`);
      return 2;
    }
    const server = await serve({ headers: { "Content-Security-Policy": coqueCsp() } });
    const port = server.address().port;
    const tmp = await mkdtemp(join(tmpdir(), "roomboard-oh67-"));
    let browser = null;
    try {
      try {
        browser = await pw.chromium.launch({ args: ["--no-sandbox"] });
      } catch (e) {
        console.error(`${LABEL} : outil absent — Chromium de Playwright : ${e instanceof Error ? e.message.split("\n")[0] : e}`);
        return 2;
      }
      const context = await browser.newContext({ viewport: VIEW, deviceScaleFactor: opts.captures ? 2 : 1, hasTouch: true, acceptDownloads: true });
      const external = [];
      await context.route("**/*", (route) => {
        const u = new URL(route.request().url());
        if (u.hostname === "127.0.0.1") return route.continue();
        external.push(u.href);
        return route.abort();
      });
      const page = await context.newPage();
      // pas de page.clock.setFixedTime : il vide la chronologie de performance (poses attendues)
      await scenario(page, `http://127.0.0.1:${port}/?fichiers=repli`, tmp);
      if (external.length > 0) throw new Echec(`requêtes hors de 127.0.0.1 : ${external.join(", ")}`);
      console.log(`${LABEL} : OK`);
      return 0;
    } catch (e) {
      console.error(`${LABEL} : ÉCHEC — ${e instanceof Echec ? e.message : e instanceof Error ? e.stack : e}`);
      return 1;
    } finally {
      await browser?.close();
      server.close();
      await rm(tmp, { recursive: true, force: true });
    }
  }

  process.exitCode = await main();
  ```

- [ ] **Étape 2 : construire et jouer l'essai.** Synchroniser (commande 1), puis
  ```bash
  ssh vm-bureau 'bash -s' <<'VM'
  export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH
  cd ~/.cache/tmp/oh67-clone
  nice -n 19 pnpm --filter @roomboard/web build 2>&1 | tail -2
  nice -n 19 pnpm --filter @roomboard/cli build 2>&1 | tail -2
  nice -n 19 node scripts/essais/oh67-tableaux-pdf-navigateur.mjs 2>&1 | tail -40
  VM
  ```
  Attendu : lignes `ok — S1 : …` et `ok — S4 : …`, dernière ligne `OH67 tableaux PDF : OK`. Un échec sur un oracle :
  lire `data-table` ou `#texte-edition` dans le message, corriger l'essai s'il se trompe de point (repères `TABLEAUX`),
  jamais l'oracle. Un échec qui vient de l'application (tableau absent, case qui ne s'ouvre pas au doigt) : arrêt et
  rapport, c'est un défaut des tâches T1 à T4.

- [ ] **Étape 3 : jouer `--corpus` et les deux essais voisins.**
  `ssh vm-bureau 'export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH; cd ~/.cache/tmp/oh67-clone && nice -n 19 node scripts/essais/oh67-tableaux-pdf-navigateur.mjs --corpus 2>&1 | grep -E "corpus|relevé|OH67" | tail -12 && nice -n 19 node scripts/essais/og99-pdf-modifiable-navigateur.mjs 2>&1 | tail -2 && nice -n 19 node scripts/essais/c10a-tableau-navigateur.mjs 2>&1 | tail -2'`
  Attendu : lignes `ok — corpus : …` (4), `relevé — corpus : diapo-tableau.pdf …`, `OH67 tableaux PDF : OK`,
  `OG99 PDF modifiable : OK`, `C10a tableau : OK`.

- [ ] **Étape 4 : `verifier.sh` et sa garde.** Dans `scripts/verifier.sh`, après la ligne `  echo "OG99 PDF modifiable : OK"` (`:149`) :
  ```bash
    node scripts/essais/oh67-tableaux-pdf-navigateur.mjs
    echo "OH67 tableaux PDF : OK"
  ```
  Dans `scripts/tests/verifier-e2e.test.sh`, après la ligne qui contrôle `og99-pdf-modifiable-navigateur.mjs` (`:21`) :
  ```bash
  # OH67 (tableaux d'un PDF importé) : ligne à part, comme OG99.
  grep -q "scripts/essais/oh67-tableaux-pdf-navigateur.mjs" scripts/verifier.sh || ko "oh67-tableaux-pdf-navigateur absent de verifier.sh"
  ```
  Synchroniser, puis `ssh vm-bureau 'cd ~/.cache/tmp/oh67-clone && bash -n scripts/verifier.sh && bash scripts/tests/verifier-e2e.test.sh 2>&1 | tail -3'`
  Attendu : aucune erreur de syntaxe, `verifier-e2e.test.sh : OK`.

- [ ] **Étape 5 : commit et push.**
  ```bash
  git -C /Users/jeromedenis/.cache/tmp/oh67-clone add scripts/essais/oh67-tableaux-pdf-navigateur.mjs scripts/verifier.sh scripts/tests/verifier-e2e.test.sh
  git -C /Users/jeromedenis/.cache/tmp/oh67-clone -c user.name=jejeasterix -c user.email=jejeasterix@users.noreply.github.com commit -m "test(oh67): browser run of an imported PDF table edited by touch, added to verifier.sh --e2e" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
  git -C /Users/jeromedenis/.cache/tmp/oh67-clone push origin feat/oh67-tableaux-pdf
  ```

---

<a id="tache-t9"></a>
### Tâche T9 — [lot B] Fusions de cases et tableau coupé sur deux pages

**Objectif.** Au lot B, une zone rectangulaire de plusieurs cases (bords communs absents) devient une fusion
`{ row, col, rows, cols }` du tableau, son texte à l'ancre, même s'il passe sur un bord absent ; une zone non
rectangulaire, une zone coupée par un bord présent, ou un fond qui ne couvre qu'une partie d'une zone, rendent le
tableau douteux. Le tableau coupé par le traitement de texte donne un tableau par page, en-tête répété compris, aucune
ligne perdue ni dédoublée. La pose des fusions (T3) et le flux (T2) les portent déjà. Cadrage : D7, D9, D13, S2, S3.

**Fichiers.**
- Modifier : `apps/web/src/platform/pdf-tables.ts` (en-tête ; une ligne retirée dans `tableOf`), `apps/web/src/platform/pdf-tables.test.ts` (deux tests du lot A remplacés, cinq ajoutés)

**Interfaces.**
- Consomme (T1) : `zonesOf` (zones, ancres, `merges` triées par ligne puis colonne), garde « à cheval » par zone, contrôle « la plage coupe une zone » des fonds — déjà écrits en T1 pour toutes les zones.
- Produit : `PdfTable.merges` non vide quand le PDF a des cases fusionnées ; signatures inchangées (`findPdfTables(p): PdfTables`).
- Réutilise : `apps/web/src/platform/html-table.ts:17` (`GridMerge`) — type des fusions rendues, en rangs.

**Test et commande bornée.** `cd apps/web && npx vitest run src/platform/pdf-tables.test.ts --reporter=verbose` sur la
VM ; réussite : `Tests  29 passed (29)`, cinq noms `lot B (D7)` / `lot B (D13)`, et `S2 (pdf.js)`, `S3 (pdf.js, D9)`
présents, plus aucun nom `lot A (D7)` ; échec : `FAIL `.

**Preuve visuelle.** Aucune ici (l'essai S2 est T10).

**Contraintes** (recopiées de « Global Constraints ») :
- Édition sur le Mac, dans `/Users/jeromedenis/.cache/tmp/oh67-clone` (branche `feat/oh67-tableaux-pdf`). Aucun build, test, wasm-pack ni mesure sur le Mac (8 Go) : tout ce qui s'exécute tourne sur la VM, après synchronisation (bloc « Commandes »). `CARGO_BUILD_JOBS=2`, `nice -n 19` ; `CARGO_TARGET_DIR=~/.cache/tmp/oh67-target` pour un cargo lancé à la main (aucun ici).
- Test rouge d'abord : le test écrit échoue avant le code, pour la raison annoncée.
- Ce qui peut vivre côté TS y vit : aucun Rust changé, aucun plafond Wasm baissé ni relevé, `opt-level = "z"` refusé ; marge du module principal sous 40 Ko : arrêt et rapport.
- Aucun seuil ni délai de test relevé ; aucun test désactivé, sauté (`.skip`, `.only`, `describe.skip`) ni retiré.
- Git : `git add` fichier par fichier ; jamais `git add -A`, `git add .`, `--all`, `commit -a`, `--force`, `git tag`, `gh release`. Auteur `jejeasterix <jejeasterix@users.noreply.github.com>`, message en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, puis `git push origin feat/oh67-tableaux-pdf` sans `--force`.
- Corpus : PDF fabriqués par pdf-lib dans les fabriques, ou par LibreOffice en ligne de commande sur la VM ; aucun fichier téléchargé dans le dépôt ; aucun service distant, aucun modèle d'IA, aucune dépendance neuve (ni GPL, LGPL, AGPL).
- Tactile d'abord (cibles ≥ 48 px, équivalent clavier) ; mots de tous les jours à l'écran ; aucun libellé neuf (D22).
- Chantiers voisins (PR 120 OG91, PR 112 OH1 ; aussi PR 119, 121, 115, 113 et la branche OH69) : ajouts seulement. Blocs à ne pas réécrire (lignes de la base `466e7baf`) : `board-list.ts:14-20`, `:38-44`, `:179-217`, `:400-423` ; `board-io.ts:390-398` ; `pdf-board.ts:179-200` ; `pdf-editable.ts` après `:72`. Fichiers à ne pas toucher : `table-geom.ts`, `text-layout.ts`, `canvas2d.ts`, `pdf-objects.ts`, `pdf-objects-reader.ts`, `og58-corpus.py`, `open-export.ts`, `crates/**`.
- Un seul sous-agent à la fois sur le Mac : les tâches passent en séquence, dans le même clone.
- Les deux tests `lot A (D7)` sont remplacés, non retirés : leur attendu (« une fusion rend douteux ») est le contrat du
  lot A que DA7 lève au lot B ; chacun est remplacé par le test du même cas au lot B (`lot B (D7) : fusion de 2 colonnes
  et de 2 lignes`, `S2 (pdf.js)`). Aucun autre test existant ne change.

**Interdits.** Toucher la reconnaissance hors de la ligne du lot A et de l'en-tête ; changer une tolérance ; toucher
`pdf-board.ts`, `board-io.ts`, `board-list.ts`.

**Terminé quand.** Les 29 tests passent, `pdf-board.test.ts` et `board-io.test.ts` restent verts, `tsc --noEmit` sans
`error TS`, le commit est poussé. Rapport : `Réutilisation : appelé GridMerge (html-table.ts)` ou
`Réutilisation : écart — <pourquoi>`.

**Commandes.**
```bash
# 1. Synchroniser le Mac vers la VM (avant chaque commande qui s'exécute) ; .git, node_modules, target, dist et
#    modules Wasm de la VM sont exclus, donc ni écrasés ni effacés par --delete.
rsync -a --delete --exclude .git --exclude node_modules --exclude target --exclude dist --exclude dist-proto \
  --exclude /apps/web/src/wasm/ --exclude /apps/web/src/wasm-formats/ --exclude /apps/desktop/src-tauri/gen/ \
  /Users/jeromedenis/.cache/tmp/oh67-clone/ vm-bureau:.cache/tmp/oh67-clone/
# 2. Lancer sur la VM (forme générale ; <dossier> = vide pour la racine, apps/web ou apps/cli)
ssh vm-bureau 'export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH CARGO_BUILD_JOBS=2; cd ~/.cache/tmp/oh67-clone/<dossier> && nice -n 19 <commande> 2>&1 | tail -40'
# 3. Commit et push (Mac)
git -C /Users/jeromedenis/.cache/tmp/oh67-clone add <chemin> …
git -C /Users/jeromedenis/.cache/tmp/oh67-clone -c user.name=jejeasterix -c user.email=jejeasterix@users.noreply.github.com commit -m "<message>" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git -C /Users/jeromedenis/.cache/tmp/oh67-clone push origin feat/oh67-tableaux-pdf
```
Motif d'échec (profil) : `FAIL `, `error TS`, `test result: FAILED`, `error[`, code de sortie non nul.
Dans les étapes, les blocs de code sont indentés de deux espaces par la liste : retirer cette indentation avant de lancer (une fin de heredoc, `VM` ou `TS`, commence sa ligne).

**Étapes.**

- [ ] **Étape 1 : remplacer et ajouter les tests (ils échouent).** Dans `apps/web/src/platform/pdf-tables.test.ts`,
  remplacer le test `it("lot A (D7) : une zone de plus d'une case (fusion) rend le tableau douteux", …)` par :
  ```ts
    it("lot B (D7) : fusion de 2 colonnes et de 2 lignes → merges en rangs, texte de chaque zone à son ancre", () => {
      const g = grid(72, 100, [100, 100, 100, 100], [24, 24, 24, 24], (axis, line, k) => (axis === "v" && line === 2 && k === 0) || (axis === "h" && line === 2 && k === 0));
      const items = [inCell("Large", g.xs, g.ys, 0, 1), inCell("Haute", g.xs, g.ys, 1, 0), inCell("a", g.xs, g.ys, 1, 1)];
      const p = page(items, g.paths);
      const t = findPdfTables(p).tables[0]!;
      expect(t.merges).toEqual([{ row: 0, col: 1, rows: 1, cols: 2 }, { row: 1, col: 0, rows: 2, cols: 1 }]);
      expect([textOf(p, t, 0, 1), textOf(p, t, 1, 0), textOf(p, t, 1, 1)]).toEqual(["Large", "Haute", "a"]);
    });
    it("lot B (D7) : texte d'une zone fusionnée qui passe sur le bord absent : gardé à son ancre", () => {
      const g = grid(72, 100, [100, 100, 100], [24, 24], (axis, line, k) => axis === "v" && line === 1 && k === 0);
      const p = page([word("Un titre assez long", g.xs[0]! + 3, g.ys[0]! + 12.12)], g.paths);
      const t = findPdfTables(p).tables[0]!;
      expect(t.merges).toEqual([{ row: 0, col: 0, rows: 1, cols: 2 }]);
      expect(textOf(p, t, 0, 0)).toBe("Un titre assez long");
    });
    it("lot B (D7) : zone en L (non rectangulaire) → douteux", () => {
      const g = grid(72, 100, [100, 100, 100], [24, 24], (axis, line, k) => (axis === "v" && line === 2 && k === 0) || (axis === "h" && line === 1 && k === 1));
      none(page([inCell("A", g.xs, g.ys, 0, 0)], g.paths));
    });
    it("lot B (D7) : zone rectangulaire coupée par un bord présent à l'intérieur → douteux", () => {
      const g = grid(72, 100, [100, 100, 100], [24, 24], (axis, line, k) => (axis === "v" && line === 1 && k === 0) || (axis === "h" && line === 1 && (k === 0 || k === 1)));
      none(page([inCell("A", g.xs, g.ys, 0, 0)], g.paths));
    });
    it("lot B (D13) : fond qui ne couvre qu'une partie d'une zone fusionnée → douteux", () => {
      const g = grid(72, 100, [100, 100, 100], [24, 24], (axis, line, k) => axis === "v" && line === 1 && k === 0);
      const fond = path([rectSub(72, 100, 100, 24)], { order: 0, fill: "#d9e2f3", stroke: null });
      none(page([inCell("A", g.xs, g.ys, 0, 0)], [fond, ...g.paths]));
    });
  ```
  Remplacer le test `it("lot A (D7) : tableaux p. 3 (fusions) reste en traits tant que les fusions ne sont pas lues", …)` par :
  ```ts
    it("S2 (pdf.js) : tableaux p. 3 → 4 × 4, deux fusions, « Fusion large » et « Fusion haute » à leurs ancres", () => {
      const p = tab[2]!;
      const t = findPdfTables(p).tables[0]!;
      expect([t.xs.length - 1, t.ys.length - 1]).toEqual([4, 4]);
      expect(t.merges).toEqual([{ row: 0, col: 1, rows: 1, cols: 2 }, { row: 1, col: 0, rows: 2, cols: 1 }]);
      expect([textOf(p, t, 0, 1), textOf(p, t, 1, 0)]).toEqual([TABLEAUX.fusions.rows[0]![1], TABLEAUX.fusions.rows[1]![0]]);
    });
    it("S3 (pdf.js, D9) : tableaux p. 5 et 6 → un tableau de 3 colonnes par page, 13 puis 9 lignes ; en-tête dans les deux, chaque élève une seule fois", () => {
      const [a] = findPdfTables(tab[4]!).tables;
      const [b] = findPdfTables(tab[5]!).tables;
      const k = TABLEAUX.coupe;
      expect([a!.xs.length - 1, a!.ys.length - 1, b!.xs.length - 1, b!.ys.length - 1]).toEqual([3, k.first + 1, 3, k.second + 1]);
      const col0 = (p: PdfPageObjects, t: PdfTable): string[] => Array.from({ length: t.ys.length - 1 }, (_, r) => textOf(p, t, r, 0));
      const all = [...col0(tab[4]!, a!), ...col0(tab[5]!, b!)];
      expect(all.filter((s) => s === k.header[0])).toHaveLength(2);
      expect(all.filter((s) => s !== k.header[0])).toEqual(Array.from({ length: k.first + k.second }, (_, i) => `Élève ${i + 1}`));
    });
  ```

- [ ] **Étape 2 : lancer, constater l'échec.** Synchroniser (commande 1), puis
  `ssh vm-bureau 'export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH; cd ~/.cache/tmp/oh67-clone/apps/web && nice -n 19 npx vitest run src/platform/pdf-tables.test.ts --reporter=verbose 2>&1 | grep -E "lot B|S2 |S3 |Tests |FAIL" | tail -15'`
  Attendu : `FAIL ` sur `lot B (D7) : fusion de 2 colonnes…`, `lot B (D7) : texte d'une zone…` et `S2 (pdf.js)` (aucun
  tableau rendu au lot A) ; les trois cas douteux et `S3` passent déjà.

- [ ] **Étape 3 : lever la règle du lot A, `apps/web/src/platform/pdf-tables.ts`.** Dans `tableOf`, retirer la ligne :
  ```ts
    if (z.merges.length > 0) return null; // lot A (D7) : une zone de plus d'une case rend le tableau douteux
  ```
  Dans le commentaire d'en-tête, remplacer la phrase « Lot A : une zone de plus d'une case (fusion, D7) rend le tableau
  douteux. » par :
  ```ts
   * D7 : une zone rectangulaire de plusieurs cases devient une fusion, son texte à l'ancre ; une zone non rectangulaire,
   * coupée par un bord, ou un fond qui n'en couvre qu'une partie, rend le tableau douteux.
  ```

- [ ] **Étape 4 : lancer les tests de la zone.** Synchroniser, puis
  `ssh vm-bureau 'export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH; cd ~/.cache/tmp/oh67-clone/apps/web && nice -n 19 npx vitest run src/platform/pdf-tables.test.ts src/platform/pdf-board.test.ts src/app/board-io.test.ts 2>&1 | tail -8 && nice -n 19 npx tsc --noEmit 2>&1 | tail -10'`
  Attendu : `Test Files  3 passed (3)`, `pdf-tables.test.ts` à 29 tests, aucun `FAIL `, aucune ligne `error TS`.

- [ ] **Étape 5 : commit et push.**
  ```bash
  git -C /Users/jeromedenis/.cache/tmp/oh67-clone add apps/web/src/platform/pdf-tables.ts apps/web/src/platform/pdf-tables.test.ts
  git -C /Users/jeromedenis/.cache/tmp/oh67-clone -c user.name=jejeasterix -c user.email=jejeasterix@users.noreply.github.com commit -m "feat(oh67): read merged cells from missing inner edges; one table per page for split tables" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
  git -C /Users/jeromedenis/.cache/tmp/oh67-clone push origin feat/oh67-tableaux-pdf
  ```

---

<a id="tache-t10"></a>
### Tâche T10 — [lot B] Essai navigateur S2, S3

**Objectif.** Ajouter à l'essai de T8 les scénarios du lot B : page 3 de `pdfTableaux` en tableau à deux fusions,
touchée au doigt, ligne ajoutée sous la ligne 2 (dans la fusion verticale), fusion restée entière après
enregistrement ; pages 5 et 6 en deux tableaux de 3 colonnes, 13 puis 9 lignes, chaque élève une fois ; avec
`--corpus`, `fusions.pdf` à deux fusions et `deux-pages.pdf` à un tableau par page sans ligne perdue. Cadrage : D7, D9,
D29, S2, S3.

**Fichiers.**
- Modifier : `scripts/essais/oh67-tableaux-pdf-navigateur.mjs` (deux fonctions neuves avant `scenario`, deux appels dans `scenario`, en-tête)

**Interfaces.**
- Consomme (T8) : `helpers(page, tmp)` → `h` (`page`, `check`, `attr`, `waitAttr`, `fit`, `tapAt`, `editorValue`, `download`, `state`, `tablesOf`, `cellText`, `tmp`), `cellCenter(x, top, cols, row, r, c)`, `<tmp>/tableaux.pdf` écrit par `s1s4`, `<tmp>/corpus/` écrit par `corpusA` ; `TABLEAUX.fusions`, `TABLEAUX.coupe` (T1) ; vue `TableMerge` de `state` : `{ row: <id>, col: <id>, rows, cols }`.
- Produit : `async function s2s3(h)`, `async function corpusB(h)` ; `scenario` appelle `s1s4`, `s2s3`, puis, avec `--corpus`, `corpusA`, `corpusB`.
- Réutilise : `scripts/essais/oh67-tableaux-pdf-navigateur.mjs` (T8) — étendu, aides `h` appelées telles quelles ; `pageTo`, `item`, `frames` de `scripts/essais/commun.mjs`.

**Test et commande bornée.** Sur la VM, application et CLI de la tête construites :
`node scripts/essais/oh67-tableaux-pdf-navigateur.mjs` ; réussite : lignes `ok — S2 :` (4) et `ok — S3 :` (2) en plus de
celles de T8, `OH67 tableaux PDF : OK` ; avec `--corpus` : deux lignes `ok — corpus : fusions.pdf …`,
`ok — corpus : deux-pages.pdf …`. Essais voisins à garder verts : `c10b-tableau-navigateur.mjs` → `C10b tableau : OK`,
`personnalisation-3-tableau-navigateur.mjs` → `personnalisation-3 tableau : OK`.

**Preuve visuelle.** Lectures dans l'essai : `data-table="4x4@1,0"` et `data-table-merges="2"` sur la case fusionnée
touchée, `#texte-edition` = « Fusion haute », puis `data-table="4x5@1,1"` et toujours `data-table-merges="2"` après
« + Ligne ».

**Contraintes** (recopiées de « Global Constraints ») :
- Édition sur le Mac, dans `/Users/jeromedenis/.cache/tmp/oh67-clone` (branche `feat/oh67-tableaux-pdf`). Aucun build, test, wasm-pack ni mesure sur le Mac (8 Go) : tout ce qui s'exécute tourne sur la VM, après synchronisation (bloc « Commandes »). `CARGO_BUILD_JOBS=2`, `nice -n 19` ; `CARGO_TARGET_DIR=~/.cache/tmp/oh67-target` pour un cargo lancé à la main (aucun ici).
- Test rouge d'abord : le test écrit échoue avant le code, pour la raison annoncée.
- Ce qui peut vivre côté TS y vit : aucun Rust changé, aucun plafond Wasm baissé ni relevé, `opt-level = "z"` refusé ; marge du module principal sous 40 Ko : arrêt et rapport.
- Aucun seuil ni délai de test relevé ; aucun test désactivé, sauté (`.skip`, `.only`, `describe.skip`) ni retiré.
- Git : `git add` fichier par fichier ; jamais `git add -A`, `git add .`, `--all`, `commit -a`, `--force`, `git tag`, `gh release`. Auteur `jejeasterix <jejeasterix@users.noreply.github.com>`, message en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, puis `git push origin feat/oh67-tableaux-pdf` sans `--force`.
- Corpus : PDF fabriqués par pdf-lib dans les fabriques, ou par LibreOffice en ligne de commande sur la VM ; aucun fichier téléchargé dans le dépôt ; aucun service distant, aucun modèle d'IA, aucune dépendance neuve (ni GPL, LGPL, AGPL).
- Tactile d'abord (cibles ≥ 48 px, équivalent clavier) ; mots de tous les jours à l'écran ; aucun libellé neuf (D22).
- Chantiers voisins (PR 120 OG91, PR 112 OH1 ; aussi PR 119, 121, 115, 113 et la branche OH69) : ajouts seulement. Blocs à ne pas réécrire (lignes de la base `466e7baf`) : `board-list.ts:14-20`, `:38-44`, `:179-217`, `:400-423` ; `board-io.ts:390-398` ; `pdf-board.ts:179-200` ; `pdf-editable.ts` après `:72`. Fichiers à ne pas toucher : `table-geom.ts`, `text-layout.ts`, `canvas2d.ts`, `pdf-objects.ts`, `pdf-objects-reader.ts`, `og58-corpus.py`, `open-export.ts`, `crates/**`.
- Un seul sous-agent à la fois sur le Mac : les tâches passent en séquence, dans le même clone.
- Aucune option de capture dans `verifier.sh` ; aucune requête hors de 127.0.0.1.

**Interdits.** Changer `s1s4`, `corpusA`, `helpers` ou `main` ; un clic souris sur une case (le geste est au doigt) ;
toucher `verifier.sh` (l'essai y est déjà, T8).

**Terminé quand.** L'essai passe avec et sans `--corpus`, les deux essais voisins passent, le commit est poussé.
Rapport : `Réutilisation : appelé helpers()/cellCenter() d'oh67-tableaux-pdf-navigateur.mjs, pageTo/item/frames` ou
`Réutilisation : écart — <pourquoi>`.

**Commandes.**
```bash
# 1. Synchroniser le Mac vers la VM (avant chaque commande qui s'exécute) ; .git, node_modules, target, dist et
#    modules Wasm de la VM sont exclus, donc ni écrasés ni effacés par --delete.
rsync -a --delete --exclude .git --exclude node_modules --exclude target --exclude dist --exclude dist-proto \
  --exclude /apps/web/src/wasm/ --exclude /apps/web/src/wasm-formats/ --exclude /apps/desktop/src-tauri/gen/ \
  /Users/jeromedenis/.cache/tmp/oh67-clone/ vm-bureau:.cache/tmp/oh67-clone/
# 2. Lancer sur la VM (forme générale ; <dossier> = vide pour la racine, apps/web ou apps/cli)
ssh vm-bureau 'export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH CARGO_BUILD_JOBS=2; cd ~/.cache/tmp/oh67-clone/<dossier> && nice -n 19 <commande> 2>&1 | tail -40'
# 3. Commit et push (Mac)
git -C /Users/jeromedenis/.cache/tmp/oh67-clone add <chemin> …
git -C /Users/jeromedenis/.cache/tmp/oh67-clone -c user.name=jejeasterix -c user.email=jejeasterix@users.noreply.github.com commit -m "<message>" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git -C /Users/jeromedenis/.cache/tmp/oh67-clone push origin feat/oh67-tableaux-pdf
```
Motif d'échec (profil) : `FAIL `, `error TS`, `test result: FAILED`, `error[`, code de sortie non nul.
Dans les étapes, les blocs de code sont indentés de deux espaces par la liste : retirer cette indentation avant de lancer (une fin de heredoc, `VM` ou `TS`, commence sa ligne).

**Étapes.**

- [ ] **Étape 1 : écrire les scénarios (rouges tant que T9 n'est pas construit dans l'application).** Dans l'en-tête de
  l'essai, la première ligne de commentaire devient
  `// Essai OH67 au navigateur (cadrage oh67-tableaux-pdf, S1 à S4 ; D23, D29) : PDF de tableaux`. Avant `async function scenario` :
  ```js
  /** Lot B : S2 (page 3, deux fusions, ligne ajoutée dans la fusion verticale) et S3 (pages 5 et 6). Lit `<tmp>/tableaux.pdf` (s1s4). */
  async function s2s3(h) {
    const { page, check, attr, waitAttr } = h;
    const cli = h.state(join(h.tmp, "tableaux.pdf"), ["--pdf", "editable"]);
    const f = TABLEAUX.fusions;
    // ---- S2 : page 3 en tableau à deux fusions ; « + Ligne » sous la ligne 2 : la fusion verticale reste entière ----
    const [t3] = h.tablesOf(cli, 2);
    check(t3 !== undefined && t3.table.merges.length === 2 && h.cellText(t3.table, 0, 1) === f.rows[0][1] && h.cellText(t3.table, 1, 0) === f.rows[1][0], `S2 : state --pdf editable : page 3 = un tableau à 2 fusions, « ${f.rows[0][1]} » et « ${f.rows[1][0]} » d'un bloc`);
    await pageTo(page, 3);
    await h.fit();
    await page.tap(item("table"));
    await frames(page);
    await h.tapAt(...cellCenter(TABLEAUX.x, TABLEAUX.top, f.cols, f.row, 1, 0));
    await waitAttr("data-table", "4x4@1,0");
    const v = await h.editorValue();
    check((await attr("data-table-merges")) === "2" && v === f.rows[1][0], `S2 : la case fusionnée touchée au doigt s'ouvre sur « ${v} » (data-table-merges="2")`);
    await page.keyboard.press("Escape");
    await h.tapAt(...cellCenter(TABLEAUX.x, TABLEAUX.top, f.cols, f.row, 1, 1));
    await waitAttr("data-table", "4x4@1,1");
    await page.keyboard.press("Escape");
    await page.$eval('button[data-table-action="table-row-insert"]', (b) => b.click());
    await waitAttr("data-table", "4x5@1,1");
    check((await attr("data-table-merges")) === "2", 'S2 : « + Ligne » sous la ligne 2 : data-table="4x5@1,1", toujours 2 fusions');
    const st = h.state(await h.download(() => page.keyboard.press("Control+s"), "fusions.roomboard"));
    const [t] = h.tablesOf(st, 2);
    const tall = t?.table.merges.find((m) => m.col === t.table.cols[0].id);
    check(t !== undefined && t.table.merges.length === 2 && tall !== undefined && tall.rows >= 2 && h.cellText(t.table, 1, 0) === f.rows[1][0], `S2 : enregistré : la fusion verticale reste entière (${tall?.rows} lignes), son texte d'un bloc`);
    // ---- S3 : pages 5 et 6, un tableau de 3 colonnes par page, en-tête répété, aucune ligne perdue ni dédoublée ----
    const k = TABLEAUX.coupe;
    const [a] = h.tablesOf(cli, 4);
    const [b] = h.tablesOf(cli, 5);
    check(a?.table.cols.length === 3 && b?.table.cols.length === 3 && a.table.rows.length === k.first + 1 && b.table.rows.length === k.second + 1, `S3 : pages 5 et 6 : tableaux de 3 colonnes, ${a?.table.rows.length} puis ${b?.table.rows.length} lignes`);
    const col0 = (el) => el.table.rows.map((_, r) => h.cellText(el.table, r, 0));
    const all = [...col0(a), ...col0(b)];
    const eleves = Array.from({ length: k.first + k.second }, (_, i) => `Élève ${i + 1}`);
    check(all.filter((s) => s === k.header[0]).length === 2 && JSON.stringify(all.filter((s) => s !== k.header[0])) === JSON.stringify(eleves), "S3 : en-tête répété sur les deux pages, chaque élève une seule fois");
  }

  /** --corpus (lot B) : fusions.pdf à deux fusions ; deux-pages.pdf à un tableau de 3 colonnes par page. Lit `<tmp>/corpus/` (corpusA). */
  async function corpusB(h) {
    const dir = join(h.tmp, "corpus");
    const fus = h.state(join(dir, "fusions.pdf"), ["--pdf", "editable"]);
    const [t] = h.tablesOf(fus, 0);
    h.check(t !== undefined && t.table.merges.length === 2, `corpus : fusions.pdf (Writer) : un tableau à 2 fusions (${t?.table.merges.length ?? 0})`);
    const two = h.state(join(dir, "deux-pages.pdf"), ["--pdf", "editable"]);
    const tables = two.pages.flatMap((_, i) => h.tablesOf(two, i));
    const first = tables.flatMap((el) => el.table.rows.map((_, r) => h.cellText(el.table, r, 0)));
    const lignes = Array.from({ length: 59 }, (_, i) => `Ligne ${i + 1}`);
    h.check(two.pages.length >= 2 && tables.length === two.pages.length && tables.every((el) => el.table.cols.length === 3) && JSON.stringify(first.filter((s) => s !== "Élève")) === JSON.stringify(lignes), `corpus : deux-pages.pdf : un tableau de 3 colonnes par page (${tables.length} pages), chaque ligne une seule fois`);
  }
  ```
  Dans `scenario`, `await s1s4(h);` devient `await s1s4(h);` suivi de `await s2s3(h);`, et
  `if (opts.corpus) await corpusA(h);` devient :
  ```js
    if (opts.corpus) {
      await corpusA(h);
      await corpusB(h);
    }
  ```

- [ ] **Étape 2 : construire et jouer.** Synchroniser (commande 1), puis
  ```bash
  ssh vm-bureau 'bash -s' <<'VM'
  export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH
  cd ~/.cache/tmp/oh67-clone
  nice -n 19 pnpm --filter @roomboard/web build 2>&1 | tail -2
  nice -n 19 pnpm --filter @roomboard/cli build 2>&1 | tail -2
  nice -n 19 node scripts/essais/oh67-tableaux-pdf-navigateur.mjs 2>&1 | grep -E "S2 :|S3 :|OH67" | tail -10
  nice -n 19 node scripts/essais/oh67-tableaux-pdf-navigateur.mjs --corpus 2>&1 | grep -E "corpus|OH67" | tail -10
  nice -n 19 node scripts/essais/c10b-tableau-navigateur.mjs 2>&1 | tail -2
  nice -n 19 node scripts/essais/personnalisation-3-tableau-navigateur.mjs 2>&1 | tail -2
  VM
  ```
  Attendu : quatre lignes `ok — S2 :`, deux `ok — S3 :`, `OH67 tableaux PDF : OK` (deux fois), lignes `ok — corpus :
  fusions.pdf …` et `ok — corpus : deux-pages.pdf …`, `C10b tableau : OK`, `personnalisation-3 tableau : OK`.
  `deux-pages.pdf` qui ne donne pas un tableau par page : relever par l'étape 3 de T7 et rapporter (forme des bords de
  LibreOffice, H7), sans changer la reconnaissance.

- [ ] **Étape 3 : commit et push.**
  ```bash
  git -C /Users/jeromedenis/.cache/tmp/oh67-clone add scripts/essais/oh67-tableaux-pdf-navigateur.mjs
  git -C /Users/jeromedenis/.cache/tmp/oh67-clone -c user.name=jejeasterix -c user.email=jejeasterix@users.noreply.github.com commit -m "test(oh67): browser run of merged cells and a table split over two pages" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
  git -C /Users/jeromedenis/.cache/tmp/oh67-clone push origin feat/oh67-tableaux-pdf
  ```

---

<a id="tache-t11"></a>
### Tâche T11 — Mesure avant / après en une passe (S5), captures 2x, rapport

**Objectif.** Sur la VM, à la tête de la branche (lots A et B), une seule passe : construire tout (`verifier.sh`),
fabriquer le corpus LibreOffice, construire l'application de la base, mesurer chaque page avant et après contre le
rendu pdf.js ; tenir le critère D28 (SSIM moyen après ≥ avant par fichier, page sans tableau identique à 0,001 près),
au besoin par le repli exécutable de `TABLE_FIDELITY` ; prendre les captures 2x avant / après et celles de l'essai ;
écrire le rapport avec les tailles des deux modules Wasm avant et après. Cadrage : S5, D27, D28, D30, DA5 ; effets de
bord (diapo Impress, OH69, `ssim.mjs` et `pdfMeasures` en double avec OH69).

**Fichiers.**
- Créer : `docs/essais/oh67-tableaux-pdf.md`, `docs/design/captures/imports-pdf-tableaux/*.png` (captures du script de mesure et de l'essai)
- Modifier, seulement si le repli de D28 joue : `apps/web/src/platform/pdf-tables.ts` (ligne `export const TABLE_FIDELITY = …` et son commentaire)

**Interfaces.**
- Consomme : `scripts/verifier.sh` (lignes `module Wasm : N octets`, `module formats : N octets`, `verifier.sh : OK`) ; `scripts/essais/dist-avant.sh <dossier>` ; `python3 -I scripts/essais/fabriques/oh67-corpus.py <dossier>` (T7) ; `node scripts/essais/oh67-pdf-ssim.mjs --avant <dist> [--captures <dossier>] <pdf>…` (T6 : tableau Markdown, `OH67 SSIM : OK` ou `ÉCHEC`, tableau des tailles) ; `node scripts/essais/oh67-tableaux-pdf-navigateur.mjs --captures --corpus` (T8, T10).
- Produit : le rapport `docs/essais/oh67-tableaux-pdf.md` (patron de `docs/essais/og99-pdf-modifiable.md`) et les captures, lus par l'orchestrateur (relecture, PR).
- Réutilise : `scripts/essais/dist-avant.sh:1-14` — `dist-avant.sh <dossier>` construit l'application de `git merge-base HEAD origin/main` (modules Wasm recopiés du clone).

**Test et commande bornée.** Pas de code neuf (sauf le repli de D28) : la preuve est la sortie des commandes. Réussite :
`verifier.sh : OK` ; `oh67-pdf-ssim.mjs` → une ligne par page des six PDF, une ligne `moyenne` par fichier, le tableau
des tailles, `OH67 SSIM : OK` ; essai `--captures --corpus` → `OH67 tableaux PDF : OK`. Si `TABLE_FIDELITY` baisse :
`pdf-tables.test.ts` (29 tests) et `pdf-board.test.ts` rejoués verts.

**Preuve visuelle.** Lectures d'abord : colonnes « SSIM avant / après », « éléments », « tableaux » de la mesure ;
lignes `ok — S1 : la case touchée au doigt s'ouvre en saisie (« O2 », data-table="4x5@1,0")` et `ok — S2 : la case
fusionnée touchée au doigt…` de l'essai. Puis captures 2x à décrire au rapport, une phrase chacune :
`<pdf>-p<n>-avant.png` (grille en traits fins, texte en boîtes), `<pdf>-p<n>-apres.png` (tableau RoomBoard, mêmes
places, en-tête bleuté, nombres à droite), `tableau-importe.png`, `tableau-case-retapee.png`, `tableau-ligne-ajoutee.png`.

**Contraintes** (recopiées de « Global Constraints ») :
- Édition sur le Mac, dans `/Users/jeromedenis/.cache/tmp/oh67-clone` (branche `feat/oh67-tableaux-pdf`). Aucun build, test, wasm-pack ni mesure sur le Mac (8 Go) : tout ce qui s'exécute tourne sur la VM, après synchronisation (bloc « Commandes »). `CARGO_BUILD_JOBS=2`, `nice -n 19` ; `CARGO_TARGET_DIR=~/.cache/tmp/oh67-target` pour un cargo lancé à la main (aucun ici).
- Test rouge d'abord : le test écrit échoue avant le code, pour la raison annoncée.
- Ce qui peut vivre côté TS y vit : aucun Rust changé, aucun plafond Wasm baissé ni relevé, `opt-level = "z"` refusé ; marge du module principal sous 40 Ko : arrêt et rapport.
- Aucun seuil ni délai de test relevé ; aucun test désactivé, sauté (`.skip`, `.only`, `describe.skip`) ni retiré.
- Git : `git add` fichier par fichier ; jamais `git add -A`, `git add .`, `--all`, `commit -a`, `--force`, `git tag`, `gh release`. Auteur `jejeasterix <jejeasterix@users.noreply.github.com>`, message en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, puis `git push origin feat/oh67-tableaux-pdf` sans `--force`.
- Corpus : PDF fabriqués par pdf-lib dans les fabriques, ou par LibreOffice en ligne de commande sur la VM ; aucun fichier téléchargé dans le dépôt ; aucun service distant, aucun modèle d'IA, aucune dépendance neuve (ni GPL, LGPL, AGPL).
- Tactile d'abord (cibles ≥ 48 px, équivalent clavier) ; mots de tous les jours à l'écran ; aucun libellé neuf (D22).
- Chantiers voisins (PR 120 OG91, PR 112 OH1 ; aussi PR 119, 121, 115, 113 et la branche OH69) : ajouts seulement. Blocs à ne pas réécrire (lignes de la base `466e7baf`) : `board-list.ts:14-20`, `:38-44`, `:179-217`, `:400-423` ; `board-io.ts:390-398` ; `pdf-board.ts:179-200` ; `pdf-editable.ts` après `:72`. Fichiers à ne pas toucher : `table-geom.ts`, `text-layout.ts`, `canvas2d.ts`, `pdf-objects.ts`, `pdf-objects-reader.ts`, `og58-corpus.py`, `open-export.ts`, `crates/**`.
- Un seul sous-agent à la fois sur le Mac : les tâches passent en séquence, dans le même clone.
- Tailles des deux modules Wasm avant et après au rapport final ; marge du module principal (1 572 864 − taille) sous
  40 960 o : arrêt et rapport.
- Mesure jamais dans `verifier.sh` ; avant et après dans la même passe ; aucun seuil de la mesure assoupli.

**Interdits.** Relever un plafond, un seuil (0,001, « après ≥ avant ») ou un délai ; baisser `TABLE_FIDELITY` d'autre
chose que du pas prévu (0,35 → 0,25 → 0,15 → 0) ; mesurer avec un autre « avant » que la base de la branche ;
synchroniser le Mac vers la VM entre la prise des captures et leur rapatriement (le `--delete` les effacerait) ;
commiter un PDF du corpus.

**Terminé quand.** Le critère D28 est tenu sur les six PDF (ou l'arrêt est rapporté avec la sortie), le rapport et les
captures sont commités et poussés. Rapport de la tâche : les deux tailles Wasm avant et après, la valeur de
`TABLE_FIDELITY` retenue, le tableau de la mesure, et `Réutilisation : appelé dist-avant.sh` ou
`Réutilisation : écart — <pourquoi>`.

**Commandes.**
```bash
# 1. Synchroniser le Mac vers la VM (avant chaque commande qui s'exécute) ; .git, node_modules, target, dist et
#    modules Wasm de la VM sont exclus, donc ni écrasés ni effacés par --delete.
rsync -a --delete --exclude .git --exclude node_modules --exclude target --exclude dist --exclude dist-proto \
  --exclude /apps/web/src/wasm/ --exclude /apps/web/src/wasm-formats/ --exclude /apps/desktop/src-tauri/gen/ \
  /Users/jeromedenis/.cache/tmp/oh67-clone/ vm-bureau:.cache/tmp/oh67-clone/
# 2. Lancer sur la VM (forme générale ; <dossier> = vide pour la racine, apps/web ou apps/cli)
ssh vm-bureau 'export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH CARGO_BUILD_JOBS=2; cd ~/.cache/tmp/oh67-clone/<dossier> && nice -n 19 <commande> 2>&1 | tail -40'
# 3. Commit et push (Mac)
git -C /Users/jeromedenis/.cache/tmp/oh67-clone add <chemin> …
git -C /Users/jeromedenis/.cache/tmp/oh67-clone -c user.name=jejeasterix -c user.email=jejeasterix@users.noreply.github.com commit -m "<message>" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git -C /Users/jeromedenis/.cache/tmp/oh67-clone push origin feat/oh67-tableaux-pdf
```
Motif d'échec (profil) : `FAIL `, `error TS`, `test result: FAILED`, `error[`, code de sortie non nul.
Dans les étapes, les blocs de code sont indentés de deux espaces par la liste : retirer cette indentation avant de lancer (une fin de heredoc, `VM` ou `TS`, commence sa ligne).

**Étapes.**

- [ ] **Étape 1 : tout construire et vérifier sur la VM.** Synchroniser (commande 1), puis
  `ssh vm-bureau 'export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH CARGO_BUILD_JOBS=2; cd ~/.cache/tmp/oh67-clone && nice -n 19 bash scripts/verifier.sh 2>&1 | grep -E "module Wasm|module formats|verifier.sh|CLI : OK|ECHEC|FAIL" | tail -12'`
  Attendu : `module Wasm : N octets`, `module formats : M octets`, `CLI : OK`, `verifier.sh : OK`. Calculer
  `1572864 − N` : sous 40960, arrêt et rapport. Puis, sur le Mac :
  `git -C /Users/jeromedenis/.cache/tmp/oh67-clone diff --stat 466e7baf HEAD -- crates Cargo.toml Cargo.lock apps/desktop/src-tauri`
  Attendu : aucune ligne (aucun Rust changé : les modules sont identiques à ceux de la base).

- [ ] **Étape 2 : base, corpus, application d'avant.**
  ```bash
  ssh vm-bureau 'bash -s' <<'VM'
  export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH
  cd ~/.cache/tmp/oh67-clone
  git merge-base HEAD origin/main | cut -c1-8
  rm -rf ~/.cache/tmp/oh67-corpus
  nice -n 19 python3 -I scripts/essais/fabriques/oh67-corpus.py ~/.cache/tmp/oh67-corpus 2>&1 | tail -1
  nice -n 19 bash scripts/essais/dist-avant.sh ~/.cache/tmp/oh67-dist-avant 2>&1 | tail -2
  uptime
  VM
  ```
  Attendu : `466e7baf`, `oh67-corpus.py : 6 PDF dans …`, `dist-avant : /home/…/oh67-dist-avant (base 466e7baf…)`.
  Une autre base : arrêt et rapport (la mesure compare à la base de la branche).

- [ ] **Étape 3 : la mesure, une seule passe, avec captures.**
  ```bash
  ssh vm-bureau 'bash -s' <<'VM'
  export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH
  cd ~/.cache/tmp/oh67-clone
  rm -rf docs/design/captures/imports-pdf-tableaux
  nice -n 19 node scripts/essais/oh67-pdf-ssim.mjs --avant ~/.cache/tmp/oh67-dist-avant --captures docs/design/captures/imports-pdf-tableaux ~/.cache/tmp/oh67-corpus/*.pdf > ~/.cache/tmp/oh67-ssim.txt 2>&1; echo "code $?"
  tail -30 ~/.cache/tmp/oh67-ssim.txt
  VM
  ```
  Attendu : `code 0`, une ligne par page, une ligne `moyenne` par fichier, le tableau des tailles, `OH67 SSIM : OK`.

- [ ] **Étape 4 (seulement si l'étape 3 rend `ÉCHEC — <fichier> : SSIM moyen après … sous l'avant …`) : repli de D28.**
  Sur le Mac, dans `apps/web/src/platform/pdf-tables.ts`, passer `export const TABLE_FIDELITY = 0.35;` à la valeur
  suivante du pas (0,35 → 0,25 → 0,15 → 0) et la phrase du commentaire « Valeur retenue par la mesure S5 » garde son
  renvoi au rapport. Synchroniser, puis rejouer les tests de la zone et reconstruire :
  `ssh vm-bureau 'export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH; cd ~/.cache/tmp/oh67-clone/apps/web && nice -n 19 npx vitest run src/platform/pdf-tables.test.ts src/platform/pdf-board.test.ts 2>&1 | tail -5 && cd ../.. && nice -n 19 pnpm --filter @roomboard/web build 2>&1 | tail -2 && nice -n 19 pnpm --filter @roomboard/cli build 2>&1 | tail -2'`
  (attendu : `Test Files  2 passed (2)`), puis rejouer l'étape 3. Recommencer jusqu'au premier pas qui passe. À 0 sans
  succès, ou un `ÉCHEC` d'une autre sorte (page sans tableau changée, caméras différentes) : arrêt, rapport avec la
  sortie complète ; aucun autre changement.

- [ ] **Étape 5 : captures de l'essai (même passe, avant tout rapatriement).**
  `ssh vm-bureau 'export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH; cd ~/.cache/tmp/oh67-clone && nice -n 19 node scripts/essais/oh67-tableaux-pdf-navigateur.mjs --captures --corpus 2>&1 | grep -E "capture|S1 : la case|S2 : la case|OH67" | tail -10'`
  Attendu : trois lignes `capture : …/imports-pdf-tableaux/tableau-*.png` et `OH67 tableaux PDF : OK`.

- [ ] **Étape 6 : rapatrier sur le Mac (sans `--delete`), avant toute synchronisation Mac → VM.**
  ```bash
  mkdir -p /Users/jeromedenis/.cache/tmp/oh67-clone/docs/design/captures/imports-pdf-tableaux
  rsync -a vm-bureau:.cache/tmp/oh67-clone/docs/design/captures/imports-pdf-tableaux/ /Users/jeromedenis/.cache/tmp/oh67-clone/docs/design/captures/imports-pdf-tableaux/
  ssh vm-bureau 'cat ~/.cache/tmp/oh67-ssim.txt'
  ls /Users/jeromedenis/.cache/tmp/oh67-clone/docs/design/captures/imports-pdf-tableaux/
  ```
  Regarder chaque capture (outil de lecture d'image) pour la phrase qui la décrit au rapport.

- [ ] **Étape 7 : écrire `docs/essais/oh67-tableaux-pdf.md`** (chiffres recopiés des sorties, jamais arrondis à la main) :
  ```markdown
  # OH67 — tableaux d'un PDF importé : mesure avant / après (S5)

  Mesuré le <date du jour> sur la VM (`vm-bureau`), clone `~/.cache/tmp/oh67-clone`, tête `<sha de la ligne « sha » de
  la mesure>`, base `466e7baf` (`git merge-base HEAD origin/main`), charge sur 5 min `<uptime>`. Une seule passe : avant
  (application de la base, `scripts/essais/dist-avant.sh`) et après (`apps/web/dist` de la tête), même fenêtre
  (1400 × 1500, 2x), même caméra contrôlée (« Ajuster la page »), même référence : la page rendue par pdf.js
  (pdfjs-dist 6.5.438) hors de l'application, réduite avec les deux prises à 960 px de large.

  ## Commandes

      nice -n 19 bash scripts/verifier.sh
      nice -n 19 python3 -I scripts/essais/fabriques/oh67-corpus.py ~/.cache/tmp/oh67-corpus
      nice -n 19 bash scripts/essais/dist-avant.sh ~/.cache/tmp/oh67-dist-avant
      nice -n 19 node scripts/essais/oh67-pdf-ssim.mjs --avant ~/.cache/tmp/oh67-dist-avant --captures docs/design/captures/imports-pdf-tableaux ~/.cache/tmp/oh67-corpus/*.pdf
      nice -n 19 node scripts/essais/oh67-tableaux-pdf-navigateur.mjs --captures --corpus

  ## Fidélité, éléments, tableaux et temps, page par page

  <le tableau Markdown de ~/.cache/tmp/oh67-ssim.txt, de la ligne « | fichier | page | … » à la dernière ligne
  « moyenne », recopié tel quel>

  Critère (D28) : par fichier, SSIM moyen après ≥ avant ; page sans tableau identique à 0,001 près : tenu.

  ## Garde de fidélité (D28)

  `TABLE_FIDELITY` retenu : <valeur>. Passes jouées : <0,35 seule, ou la suite des pas et le fichier qui a fait baisser>.

  ## Tailles

  <le tableau « fichier de l'application | avant (o) | après (o) » de la mesure, recopié tel quel>

  Module Wasm principal : marge <1572864 − après> o sous le plafond de 1 572 864 o (H2-13) ; module formats : plafond
  3 145 728 o (R9). Aucun Rust changé (`git diff --stat 466e7baf HEAD -- crates Cargo.toml Cargo.lock` vide) : les deux
  modules sont ceux de la base.

  ## Captures (2x)

  - `docs/design/captures/imports-pdf-tableaux/<nom>.png` : <une phrase : ce que la capture montre>.
  (une ligne par fichier du dossier)

  ## Constats

  - Forme des bordures de LibreOffice (H7) : <relevé de l'étape 3 de T7 ; « traits et rectangles lus », ou ce qui manque>.
  - `diapo-tableau.pdf` (Impress, marges de 0,25 cm) : <tableau reconnu ou gardé en traits, et son SSIM>.
  - À signaler au chantier OH69 : un tableau d'un `.docx` ouvert par sa voie devient désormais un tableau (page 2 de
    `word.fodt`) ; son essai peut compter ses éléments.
  - `scripts/essais/ssim.mjs` et `pdfMeasures` (`commun.mjs`) sont aussi écrits sur la branche OH69 (non poussée) : le
    second chantier fusionné n'en garde qu'un.
  ```

- [ ] **Étape 8 : commit et push.**
  ```bash
  git -C /Users/jeromedenis/.cache/tmp/oh67-clone add docs/essais/oh67-tableaux-pdf.md docs/design/captures/imports-pdf-tableaux/*.png
  # seulement si le repli de D28 a joué :
  git -C /Users/jeromedenis/.cache/tmp/oh67-clone add apps/web/src/platform/pdf-tables.ts
  git -C /Users/jeromedenis/.cache/tmp/oh67-clone -c user.name=jejeasterix -c user.email=jejeasterix@users.noreply.github.com commit -m "docs(oh67): before/after SSIM, element and timing measure of PDF tables, 2x captures" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
  git -C /Users/jeromedenis/.cache/tmp/oh67-clone push origin feat/oh67-tableaux-pdf
  ```

## Corrections de la relecture du plan (tour 1, orchestrateur)
- T2 dépend de T1 (T1 prépare la VM : modules Wasm et dist).
- Sha mesuré : avant chaque rsync, la VM se cale sur la branche poussée (`git -C ~/.cache/tmp/oh67-clone fetch -q origin feat/oh67-tableaux-pdf && git -C ~/.cache/tmp/oh67-clone checkout -q -B feat/oh67-tableaux-pdf FETCH_HEAD`), puis le rsync pose les changements non commités ; `gitSha()` lit alors la tête réelle. Le rapport écrit aussi `git -C <clone du Mac> rev-parse --short HEAD`.
- T7 : critère unique, celui de la table (`grille-pleine.pdf p1: 4x5`). S'il ne tient pas, T7 rend le relevé exact des traits produits par LibreOffice ; l'orchestrateur ouvre une tâche de correction de `pdf-tables.ts` avant T8.
- Captures : `docs/design/captures/imports-pdf-tableaux/` au lieu de `imports-pdf/tableau-*.png` (D29) : le `rm -rf` de T11 aurait effacé les captures d'OG99.
- T11 : si `TABLE_FIDELITY` doit baisser, les tests de T1 qui supposent 0,35 sont mis à jour avec la nouvelle valeur et sa raison, jamais sautés.
