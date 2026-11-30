# OH68 — PDF importé : dégradés, motifs et détourages — plan d'exécution

> Exécution : étage 3 de nouvelle-feature — l'orchestrateur lit la table, une tâche = sa section.

| id | titre | dépend de | fichiers touchés | worktree | subagent | preuve | scénario | section |
|----|-------|-----------|------------------|----------|----------|--------|----------|---------|
| T1 | Fabriques du corpus (pdf-lib, LibreOffice, Chromium) | — | scripts/essais/fabriques/pdf.mjs, scripts/essais/fabriques/pdf.d.mts, scripts/essais/fabriques/oh68-corpus.py, scripts/essais/fabriques/oh68-chrome.mjs, apps/web/src/platform/fabrique-pdf.test.ts | (partagé) | implementeur-tdd | fabrique-pdf.test.ts ≥ 1 test `OH68 pdfDegrades` ; 8 PDF sous ~/.cache/tmp/oh68-corpus | S1 | #tache-t1 |
| T2 | Mesure « avant » (SSIM, perte, éléments, temps, Wasm) | T1 | scripts/essais/oh67-pdf-ssim.mjs, scripts/essais/ssim.mjs, scripts/tests/ssim.test.mjs, scripts/essais/oh68-ops.mjs, docs/essais/oh68-pdf-degrades.md | (partagé) | implementeur-tdd | ssim.test.mjs ≥ 1 test `lossOf` ; ligne `OH68 SSIM : OK` ; `PRINCIPAL … MARGE …` noté ; H19 tranchée | S1 | #tache-t2 |
| T3 | Mathématique du dégradé côté TS (`core/gradient.ts`) | T2 | apps/web/src/core/api.ts, apps/web/src/core/gradient.ts, apps/web/src/core/gradient.test.ts | (partagé) | implementeur-tdd | gradient.test.ts ≥ 8 tests `OH68` | S2 | #tache-t3 |
| T4 | Cœur Rust : clé `gradient` des formes | T2 | crates/roomboard-core/src/gradient.rs, crates/roomboard-core/src/lib.rs, crates/roomboard-core/src/style.rs, crates/roomboard-core/src/fill.rs, crates/roomboard-core/src/element.rs, crates/roomboard-core/src/document.rs, crates/roomboard-core/src/commands.rs, crates/roomboard-core/tests/degrades.rs, crates/roomboard-wasm/src/lib.rs | (partagé) | implementeur-tdd | cargo test -p roomboard-core --test degrades ≥ 10 tests, `test result: ok` ; clippy `-D warnings` propre | S3 | #tache-t4 |
| T5 | Pont Wasm, api, faux cœur et contrat du dégradé | T3, T4 | crates/roomboard-wasm/src/lib.rs, apps/web/src/core/look.ts, apps/web/src/core/wasm-core.ts, apps/web/src/core/fake-core.ts, apps/web/src/core/wasm-core.contract.test.ts, docs/essais/taille-wasm.md | (partagé) | concepteur-critique | contrat ≥ 6 tests `OH68 dégradé` sur les deux cœurs ; wasm.sh : hausse ≤ 4 000 o, marge ≥ 40 960 o | S3 | #tache-t5 |
| T6 | Rendu Canvas du dégradé | T5 | apps/web/src/engine/render/canvas2d.ts, apps/web/src/engine/render/fake-ctx.ts, apps/web/src/engine/render/overlay.ts, apps/web/src/engine/tools/line-edit.ts, apps/web/src/engine/render/canvas2d.test.ts, apps/web/src/engine/tools/line-edit.test.ts | (partagé) | implementeur-tdd | canvas2d.test.ts ≥ 4 tests `OH68 dégradé` | S2 | #tache-t6 |
| T7 | Export PDF du dégradé (enregistreur + krilla) | T6 | apps/web/src/engine/render/record-ctx.ts, apps/web/src/engine/render/record-ctx.test.ts, crates/roomboard-formats/src/pdf.rs | (partagé) | concepteur-critique | record-ctx.test.ts ≥ 2 tests `G2` ; cargo test -p roomboard-formats `gradient` ≥ 2 tests ; taille formats notée | S2 | #tache-t7 |
| T8 | Extraction : pile de détourage et peintures | T3 | apps/web/src/platform/pdf-objects.ts, apps/web/src/platform/pdf-objects.test.ts, apps/web/src/platform/pdf-tables.test.ts, apps/web/src/platform/pdf-board.test.ts | (partagé) | concepteur-critique | pdf-objects.test.ts ≥ 6 tests `OH68` | S2 | #tache-t8 |
| T9 | Flux code 16 et pose du dégradé | T5 | apps/web/src/platform/board-list.ts, apps/web/src/platform/board-list.test.ts, apps/web/src/app/board-io.ts, apps/web/src/app/board-io.test.ts | (partagé) | implementeur-tdd | board-list.test.ts ≥ 3 tests `code 16` ; board-io.test.ts ≥ 3 tests `OH68 pose` | S2 | #tache-t9 |
| T10 | Dégradés natifs vers la page (formes, groupes, fond SVG) | T8, T9 | apps/web/src/platform/pdf-board.ts, apps/web/src/platform/pdf-board.test.ts, apps/web/src/platform/pdf-tables.ts, apps/web/src/platform/pdf-tables.test.ts, apps/web/src/platform/pdf-objects-reader.ts, apps/web/src/app/pdf-editable.ts, apps/web/src/app/pdf-editable.test.ts | (partagé) | implementeur-tdd | pdf-board.test.ts ≥ 6 tests `OH68` ; pdf-tables.test.ts vert | S1 | #tache-t10 |
| T11 | Dégradés en bandes (`pdf-steps.ts`) | T10 | apps/web/src/platform/pdf-steps.ts, apps/web/src/platform/pdf-steps.test.ts, apps/web/src/platform/pdf-board.ts, apps/web/src/platform/pdf-board.test.ts | (partagé) | concepteur-critique | pdf-steps.test.ts ≥ 6 tests `D17` | S1 | #tache-t11 |
| T12 | Cœur, pont et faux cœur du détourage d'image (`clip`) | T5 | crates/roomboard-core/src/fill_element.rs, crates/roomboard-core/src/commands.rs, crates/roomboard-core/src/element.rs, crates/roomboard-core/src/query.rs, crates/roomboard-core/src/image.rs, crates/roomboard-core/src/document.rs, crates/roomboard-core/src/copy.rs, crates/roomboard-core/src/table_links.rs, crates/roomboard-core/src/zone.rs, crates/roomboard-core/src/media.rs, crates/roomboard-core/src/geometry.rs, crates/roomboard-core/src/model3d.rs, crates/roomboard-core/tests/compat_c6b.rs, crates/roomboard-core/tests/compat_c5.rs, crates/roomboard-core/tests/pot_image.rs, crates/roomboard-core/tests/baguette.rs, crates/roomboard-formats/tests/scenarios.rs, crates/roomboard-core/tests/detourage.rs, crates/roomboard-wasm/src/lib.rs, apps/web/src/core/api.ts, apps/web/src/core/wasm-core.ts, apps/web/src/core/fake-core.ts, apps/web/src/core/wasm-core.contract.test.ts, docs/essais/taille-wasm.md | (partagé) | concepteur-critique | cargo test --test detourage ≥ 7 tests ; clippy `-D warnings` propre ; contrat ≥ 4 tests `OH68 détourage` ; zone-s6-banc.test.ts vert ; wasm.sh : hausse ≤ 3 000 o, marge ≥ 40 960 o | S4 | #tache-t12 |
| T13 | Rendu du détourage d'image | T12, T7 | apps/web/src/engine/render/canvas2d.ts, apps/web/src/engine/render/fake-ctx.ts, apps/web/src/engine/render/canvas2d.test.ts, apps/web/src/engine/render/record-ctx.test.ts | (partagé) | implementeur-tdd | canvas2d.test.ts ≥ 3 tests `OH68 détourage` ; record-ctx.test.ts ≥ 1 test `OH68 détourage` | S4 | #tache-t13 |
| T14 | Coupe convexe (`clip-convex.ts`) | T2 | apps/web/src/platform/clip-convex.ts, apps/web/src/platform/clip-convex.test.ts | (partagé) | implementeur-tdd | clip-convex.test.ts ≥ 7 tests | S4 | #tache-t14 |
| T15 | Images détourées et vecteurs coupés à l'import | T10, T12, T14 | apps/web/src/platform/pdf-clip.ts, apps/web/src/platform/pdf-clip.test.ts, apps/web/src/platform/pdf-board.ts, apps/web/src/platform/pdf-board.test.ts, apps/web/src/platform/board-list.ts, apps/web/src/platform/board-list.test.ts, apps/web/src/app/board-io.ts, apps/web/src/app/board-io.test.ts | (partagé) | concepteur-critique | pdf-clip.test.ts ≥ 6 tests ; board-list.test.ts `code 17` ≥ 2 ; board-io.test.ts `OH68 détourage` ≥ 2 | S4 | #tache-t15 |
| T16 | CLI et export BoardList (dégradé, détourage) | T5, T12, T15 | apps/web/src/app/board-io.ts, apps/web/src/app/board-io.test.ts, apps/cli/src/formats.ts, apps/cli/src/formats.test.ts, apps/cli/src/main.test.ts, scripts/essais/cli-essai.mjs | (partagé) | implementeur-tdd | board-io.test.ts `D25` ≥ 2 ; formats.test.ts `OH68` ≥ 1 ; main.test.ts `OH68` ≥ 2 ; `CLI : OK` | S5 | #tache-t16 |
| T17 | Zones de repli à l'extraction (motifs, trous, masques, texte détourant) | T11, T15 | apps/web/src/platform/pdf-objects.ts, apps/web/src/platform/pdf-objects.test.ts, apps/web/src/platform/pdf-zones.ts, apps/web/src/platform/pdf-zones.test.ts, apps/web/src/platform/pdf-board.ts, apps/web/src/platform/pdf-board.test.ts, apps/web/src/platform/pdf-objects-reader.ts, apps/web/src/platform/pdf-objects-reader.test.ts, apps/web/src/app/pdf-editable.ts, apps/web/src/app/pdf-editable.test.ts, apps/cli/src/pdf.test.ts | (partagé) | concepteur-critique | pdf-zones.test.ts ≥ 8 tests `D16`/`D19`/`D17` ; pdf-editable.test.ts `D19` ≥ 2 ; apps/cli pdf.test.ts `OH68 D19` ≥ 1 | S5 | #tache-t17 |
| T18 | Rendu des zones par le moteur de page | T17 | apps/web/src/engine/render/pdf-port.ts, apps/web/src/platform/pdf-render.ts, apps/web/src/platform/pdf-render.test.ts, apps/web/src/app/pdf-zone-render.ts, apps/web/src/app/pdf-zone-render.test.ts, apps/web/src/app/pdf-editable.ts, apps/web/src/app/pdf-editable.test.ts, apps/web/src/main.ts | (partagé) | concepteur-critique | pdf-zone-render.test.ts ≥ 5 tests `D18` dont `H19` | S5 | #tache-t18 |
| T19 | Essai navigateur et `verifier.sh --e2e` | T11, T13, T16, T18 | scripts/essais/oh68-pdf-degrades-navigateur.mjs, scripts/essais/fabriques/pdf.mjs, apps/web/src/platform/fabrique-pdf.test.ts, scripts/verifier.sh, scripts/tests/verifier-e2e.test.sh | (partagé) | implementeur-tdd | `OH68 PDF dégradés : OK` ; `verifier.sh : e2e OK` | S2 | #tache-t19 |
| T20 | Mesure « après », captures 2x, documentation | T19 | docs/essais/oh68-pdf-degrades.md, docs/essais/taille-wasm.md, docs/design/captures/imports-pdf-degrades/ | (partagé) | implementeur-tdd | `OH68 SSIM : OK` sur les 8 PDF + pdfDegrades ; ≥ 6 captures PNG 2x | S1 | #tache-t20 |

**Goal :** un PDF importé en éléments modifiables garde ses dégradés (forme en dégradé linéaire ou radial, fond de diapo), ses
détourages d'image et rend ce qu'il ne sait pas porter en image de repli à la bonne place, jamais perdu.

**Architecture :** le cœur Rust ne fait que lire, contrôler et écrire deux tableaux positionnels (`gradient` d'une forme,
`clip` d'une image) ; tout calcul (repère, couleurs, SVG, reconnaissance, coupe) vit en TS. L'extraction garde la pile de
détourage et la peinture courante ; la page convertit en formes à dégradé, images détourées, coupes convexes, ou zones de repli
rendues par le moteur de page (`renderTile` filtré).

**Tech Stack :** Rust (yrs 0.28, krilla 0.8.2), wasm-bindgen, TypeScript, pdf.js 6.5.438, pdf-lib, Vitest, Playwright.

**Spec :** `docs/plans/oh68-pdf-degrades-cadrage.md`

## Global Constraints

- GC1 — Travail séquentiel dans le clone `/home/adminjd/.cache/tmp/oh68-clone` même (worktree « (partagé) ») : un seul `target/`, aucun worktree par tâche.
- GC2 — Toute commande : `export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH; export CARGO_BUILD_JOBS=2`, puis `nice -n 19 …`. Ne pas fixer `CARGO_TARGET_DIR` (verifier.sh lit `target/`). Suite complète par `node ~/.claude/scripts/vm/suite-vm.cjs -- <commande>` ; un test isolé s'en passe. Aucun `tauri build`.
- GC3 — Tests rouges d'abord. Aucun seuil ni délai relevé, aucun test désactivé, aucun plafond Wasm baissé ni relevé, pas d'`opt-level = "z"`.
- GC4 — Mesure Wasm après chaque tâche Rust (T4, T5, T7, T12), `main` du jour intégré d'abord : `git -C /home/adminjd/.cache/tmp/oh68-clone fetch origin main && git -C /home/adminjd/.cache/tmp/oh68-clone merge --no-edit origin/main` (conflit : arrêt et rapport, jamais `--force`), puis `bash ~/.cache/tmp/oh68-mesure/wasm.sh 2>&1 | tail -1` (ligne `PRINCIPAL <o> MARGE <o>`). Marge du module principal sous 40 960 o : la tâche s'arrête et le dit (« Arrêt D34 : marge <o> »). Budget D34 : T5 ≤ 4 000 o de hausse, T12 ≤ 3 000 o, cumul ≤ 7 000 o contre la mesure de T2.
- GC5 — `git add` fichier par fichier, jamais `-A`, `.`, ni `commit -a` ; messages en anglais terminés par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; `git push origin feat/oh68-pdf-degrades` après chaque tâche, sans `--force`.
- GC6 — Parité Rust / TS / `fake-core.ts` ; lecture tolérante des anciens fichiers (clé illisible : lue absente, gardée telle quelle) ; empreinte S6 (`apps/web/src/engine/zone-s6-banc.test.ts`) inchangée ou documentée.
- GC7 — CLI mise à jour (D15 du profil) : `FORMAT_LOTS`, tests, `scripts/essais/cli-essai.mjs`.
- GC8 — Aucun fichier téléchargé dans le dépôt ; corpus et mesures hors dépôt (`~/.cache/tmp/oh68-*`), sauf petits PDF de test fabriqués par code.
- GC9 — Aucun réglage neuf à l'écran (D33).
- GC10 — Commandes bornées : Rust `nice -n 19 cargo test -p <paquet> --test <fichier> 2>&1 | tail -20` ; Vitest `cd apps/web && nice -n 19 npx vitest run <fichier> 2>&1 | tail -20` (CLI : `cd apps/cli && …`) ; motif d'échec `test result: FAILED`, `error[`, `FAIL `, code non nul.
- GC11 — Modules Wasm pour le contrat (après une tâche Rust du pont) :
  ```bash
  cd /home/adminjd/.cache/tmp/oh68-clone && nice -n 19 cargo build -p roomboard-wasm --target wasm32-unknown-unknown --release 2>&1 | tail -3 \
   && rm -rf apps/web/src/wasm && wasm-bindgen --target web --remove-name-section --out-dir apps/web/src/wasm target/wasm32-unknown-unknown/release/roomboard_wasm.wasm \
   && pnpm exec wasm-opt -Oz apps/web/src/wasm/roomboard_wasm_bg.wasm -o apps/web/src/wasm/roomboard_wasm_bg.wasm
  ```
- GC12 — Rapport de chaque tâche : une ligne `Réutilisation : appelé <module>` ou `Réutilisation : écart — <pourquoi>` par ligne `Réutilise :` de sa section.

## Review Focus

1. Dégradé linéaire de longueur nulle (p0 = p1) ou matrice non inversible : la forme se peint en couleur `fill`, jamais invisible (D22) → test en T6 (« repli couleur unie »).
2. Fichier d'avant OH68 ou `gradient` / `clip` illisible : vue sans la clé, octets du fichier gardés au rechargement (U3, D5) → tests en T4 et T12.
3. Couleur choisie ou pot sur une forme à dégradé, puis Annuler : le dégradé revient en une étape (S3, D6) → tests en T4 et T5.
4. Coordonnées d'un dégradé PDF au-delà de 10 000 (motif Chromium à grande échelle) : bornées par `toUnit` sans changer le rendu (D5) → test en T3.
5. Deux fonds de page dégradés sur une page : un seul fond image, le second devient une forme (le flux refuse deux fonds) → test en T10.

## Carte des fichiers

| fichier | rôle | tâche |
|---|---|---|
| `scripts/essais/fabriques/pdf.mjs` (+ `pdf.d.mts`) | `pdfDegrades(lib, png)` : 4 pages pdf-lib (dégradé natif, motif pavé, image en cercle, logo à trou) | T1 |
| `scripts/essais/fabriques/oh68-corpus.py`, `oh68-chrome.mjs` | corpus LibreOffice (b) et Chromium (c), hors dépôt | T1 |
| `scripts/essais/oh67-pdf-ssim.mjs`, `ssim.mjs`, `oh68-ops.mjs` | mesure avant / après, perte, relevé d'opérateurs | T2, T20 |
| `apps/web/src/core/gradient.ts` | décodage, repère, couleur à t, arrêts, SVG, `toUnit` | T3 |
| `crates/roomboard-core/src/gradient.rs` | contrôle et lecture du tableau `gradient` | T4 |
| `apps/web/src/platform/pdf-objects.ts` | pile de détourage, peintures, indices d'opérations | T8, T17 |
| `apps/web/src/platform/pdf-steps.ts` | dégradés en bandes | T11 |
| `apps/web/src/platform/clip-convex.ts` | Sutherland-Hodgman, Liang-Barsky convexe | T14 |
| `apps/web/src/platform/pdf-clip.ts` | détourage effectif d'un objet (D15, D15b) et détourage d'image (D10, D14) | T15 |
| `apps/web/src/platform/pdf-zones.ts` | zones de repli (D16, D18, D19) | T17 |
| `apps/web/src/app/pdf-zone-render.ts` | rendu d'une zone par le moteur de page, filtre d'opérations | T18 |
| `scripts/essais/oh68-pdf-degrades-navigateur.mjs` | essai navigateur | T19 |

## Annexe — coupes de D34 (pour l'orchestrateur)

Une tâche qui rend « Arrêt D34 » ne coupe rien elle-même. Ordre de D34 : (1) le linéaire reste ; (2) détourage hors du cœur :
T12 retirée, T15 applique le contour aux pixels côté TS (alpha 0 hors du contour, `PdfBoardPixels`), T13 sans objet,
critère « détourage enregistré » écrit en reste ; (3) radial hors du cœur : `valid_gradient` refuse `"radial"`, T10/T11
envoient le radial en zone (T17). Ces changements demandent une reprise du plan.

---

### Tâche T1 — Fabriques du corpus (pdf-lib, LibreOffice, Chromium)

**Objectif.** D29 : trois fabriques, aucun PDF commité. (a) `pdfDegrades(lib, png)` pour les tests et `verifier.sh` ; (b) LibreOffice ;
(c) impression Chromium. Corpus du critère : diapo à fond dégradé, forme à motif, image détourée en cercle, logo à détourage
complexe (trou), en (b) et en (c) = 8 PDF sous `~/.cache/tmp/oh68-corpus/{lo,chrome}/`. Vérifie H21 (pdf-lib écrit motifs et dégradés bruts).

**Fichiers.** Modifier `scripts/essais/fabriques/pdf.mjs` (ajout en fin), `scripts/essais/fabriques/pdf.d.mts` ; créer
`scripts/essais/fabriques/oh68-corpus.py`, `scripts/essais/fabriques/oh68-chrome.mjs` ; test dans `apps/web/src/platform/fabrique-pdf.test.ts`.

**Interfaces.**
- Produit : `export const DEGRADES = Object.freeze({ w: 612, h: 792, rect: [72, 500, 300, 150], disc: { cx: 420, cy: 250, r: 90 }, photo: [100, 300, 200, 200], logo: [320, 300, 200, 200] })`
  et `export async function pdfDegrades(lib, png): Promise<Uint8Array>` — 4 pages 612 × 792 :
  p1 rectangle `DEGRADES.rect` rempli par motif de dégradé axial (`/Pattern cs /P1 scn … f`, rouge #ff0000 → bleu #0000ff, `Extend [true true]`) et
  disque rempli par `sh` radial (`q <cercle 4 Bézier> W n /Sh2 sh Q`, blanc → #008000) + texte « Dégradés » Helvetica 36 ;
  p2 rectangle rempli par motif pavé coloré (`PatternType 1`, `PaintType 1`, cellule 20 × 20 : carré #ff8800 de 10 × 10) ;
  p3 image `png` dans `DEGRADES.photo` sous un détourage en cercle (4 Bézier, `W n`) ;
  p4 image `png` dans `DEGRADES.logo` sous un détourage pair-impair à deux anneaux (carré extérieur 200, carré intérieur 80 : `W* n`).
- Produit : `oh68-corpus.py <dossier>` (Python, `python3 -I`) écrit `diapo-fond-degrade.pdf`, `forme-motif.pdf`, `image-cercle.pdf`, `logo-detourage.pdf`
  (ODF plat → `soffice --headless --convert-to pdf`, profil `~/.cache/tmp/oh68-lo-profil`, patron `oh67-corpus.py:1-135`).
- Produit : `node scripts/essais/fabriques/oh68-chrome.mjs <dossier>` écrit les mêmes 4 noms par `page.pdf()` de Playwright (`loadPlaywright` de `commun.mjs`).
- Réutilise : `scripts/essais/fabriques/og58-corpus.py` / `oh67-corpus.py` — fonctions `doc()`, `ff()`, `png()` recopiées (scripts non importables, comme oh67).
- Réutilise : `scripts/essais/commun.mjs` — `loadPlaywright()`, `solidPng(w, h, rgb)`.

**Test et commande bornée.** Test `OH68 pdfDegrades : 4 pages, dégradé, motif et deux détourages lus par pdf.js` dans
`fabrique-pdf.test.ts` : extraction par `extractPdfPage` (patron `pdf-objects.test.ts:35-41`) ; attendu p1 `unsupported.pattern ≥ 1`
et `unsupported.shading ≥ 1`, p2 `unsupported.pattern ≥ 1`, p3 et p4 `clips ≥ 1` et `images.length === 1`.
`cd apps/web && nice -n 19 npx vitest run src/platform/fabrique-pdf.test.ts 2>&1 | tail -20` → `Tests  N passed`, N ≥ 1, nom présent.

**Contraintes (recopiées).** GC1 travail séquentiel dans le clone, aucun worktree par tâche. GC2 `export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH; export CARGO_BUILD_JOBS=2`, tout en `nice -n 19`, `CARGO_TARGET_DIR` jamais fixé, suite complète par `suite-vm.cjs`, aucun `tauri build`. GC3 tests rouges d'abord, aucun seuil, délai ni plafond touché, aucun test désactivé. GC5 `git add` fichier par fichier, message anglais + `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, `git push origin feat/oh68-pdf-degrades` sans `--force`. GC8 aucun fichier téléchargé, corpus hors dépôt (`~/.cache/tmp/oh68-*`). GC10 commandes bornées. GC12 ligne `Réutilisation :` au rapport.

**Interdits.** Aucun PDF écrit dans le dépôt ; ne pas toucher au code de l'application.

**Terminé quand.** Test vert ; `ls ~/.cache/tmp/oh68-corpus/lo ~/.cache/tmp/oh68-corpus/chrome` montre 4 PDF chacun ; rapport : nombre d'opérateurs `sh`, `scn`, `W`/`W*` par PDF (relevé par T2) ou « H21 : pdf-lib écrit motifs et dégradés » vérifié par le test.

**Étapes.**
- [ ] 1. Écrire le test rouge (import `pdfDegrades` absent → échec).
- [ ] 2. Écrire `pdfDegrades` dans `pdf.mjs`. Ressources par bas niveau :
  ```js
  export async function pdfDegrades(lib, png) {
    const { PDFDocument, PDFName, PDFOperator, StandardFonts } = lib;
    const d = await PDFDocument.create();
    const font = await d.embedFont(StandardFonts.Helvetica);
    const img = await d.embedPng(png);
    const op = (name, ...args) => PDFOperator.of(name, args.map((a) => (typeof a === "number" ? lib.asPDFNumber(a) : a)));
    const fn = (c0, c1) => d.context.obj({ FunctionType: 2, Domain: [0, 1], C0: c0, C1: c1, N: 1 });
    const res = (page, kind, entries) => page.node.Resources().set(PDFName.of(kind), d.context.obj(entries));
    const K = 0.5523;
    const circle = (cx, cy, r) => [op("m", cx + r, cy), op("c", cx + r, cy + K * r, cx + K * r, cy + r, cx, cy + r), op("c", cx - K * r, cy + r, cx - r, cy + K * r, cx - r, cy),
      op("c", cx - r, cy - K * r, cx - K * r, cy - r, cx, cy - r), op("c", cx + K * r, cy - r, cx + r, cy - K * r, cx + r, cy), op("h")];
    const [x, y, w, h] = DEGRADES.rect;
    // p1 : motif de dégradé axial sur un rectangle, `sh` radial sous un cercle
    const p1 = d.addPage([DEGRADES.w, DEGRADES.h]);
    const axial = d.context.register(d.context.obj({ ShadingType: 2, ColorSpace: "DeviceRGB", Coords: [x, 0, x + w, 0], Function: fn([1, 0, 0], [0, 0, 1]), Extend: [true, true] }));
    res(p1, "Pattern", { P1: d.context.register(d.context.obj({ Type: "Pattern", PatternType: 2, Shading: axial })) });
    const { cx, cy, r } = DEGRADES.disc;
    res(p1, "Shading", { Sh2: d.context.register(d.context.obj({ ShadingType: 3, ColorSpace: "DeviceRGB", Coords: [cx, cy, 0, cx, cy, r], Function: fn([1, 1, 1], [0, 0.5, 0]), Extend: [true, true] })) });
    p1.pushOperators(op("q"), op("cs", PDFName.of("Pattern")), op("scn", PDFName.of("P1")), op("re", x, y, w, h), op("f"), op("Q"),
      op("q"), ...circle(cx, cy, r), op("W"), op("n"), op("sh", PDFName.of("Sh2")), op("Q"));
    p1.drawText("Dégradés", { x: 72, y: 720, size: 36, font });
    // p2 : motif pavé coloré
    const p2 = d.addPage([DEGRADES.w, DEGRADES.h]);
    const cell = d.context.flateStream("1 0.533 0 rg 0 0 10 10 re f", { Type: "Pattern", PatternType: 1, PaintType: 1, TilingType: 1, BBox: [0, 0, 20, 20], XStep: 20, YStep: 20, Resources: {} });
    res(p2, "Pattern", { T1: d.context.register(cell) });
    p2.pushOperators(op("q"), op("cs", PDFName.of("Pattern")), op("scn", PDFName.of("T1")), op("re", x, y, w, h), op("f"), op("Q"));
    // p3 : image sous un cercle ; p4 : image sous deux anneaux pair-impair
    const p3 = d.addPage([DEGRADES.w, DEGRADES.h]);
    const [px, py, pw, ph] = DEGRADES.photo;
    p3.pushOperators(op("q"), ...circle(px + pw / 2, py + ph / 2, pw / 2), op("W"), op("n"));
    p3.drawImage(img, { x: px, y: py, width: pw, height: ph });
    p3.pushOperators(op("Q"));
    const p4 = d.addPage([DEGRADES.w, DEGRADES.h]);
    const [lx, ly, lw, lh] = DEGRADES.logo;
    p4.pushOperators(op("q"), op("re", lx, ly, lw, lh), op("re", lx + 60, ly + 60, 80, 80), op("W*"), op("n"));
    p4.drawImage(img, { x: lx, y: ly, width: lw, height: lh });
    p4.pushOperators(op("Q"));
    return d.save();
  }
  ```
  Si `lib.asPDFNumber` n'existe pas dans la version de pdf-lib, `PDFNumber.of(a)` ; si `context.flateStream` n'accepte pas la chaîne, `d.context.stream(contenu, dict)`. Ajouter la déclaration dans `pdf.d.mts` (patron des autres `export function`).
- [ ] 3. Lancer le test : vert.
- [ ] 4. `oh68-corpus.py` : styles ODF (dans `<office:styles>`) `<draw:gradient draw:name="G1" draw:style="linear" draw:start-color="#1f3864" draw:end-color="#9dc3e6" draw:angle="900" draw:border="0%"/>`,
  `<draw:gradient draw:name="G2" draw:style="radial" draw:cx="50%" draw:cy="50%" draw:start-color="#ffffff" draw:end-color="#008000" draw:border="0%"/>`,
  `<draw:fill-image draw:name="B1"><office:binary-data>{png 8×8 base64}</office:binary-data></draw:fill-image>`. Pages (Impress `.fodp` pour la diapo, Draw `.fodg` pour les trois autres) :
  diapo : `style:drawing-page-properties draw:fill="gradient" draw:fill-gradient-name="G1"`, un titre, un rectangle `draw:fill="gradient" draw:fill-gradient-name="G1"`, une ellipse `G2` ;
  forme-motif : rectangle `draw:fill="bitmap" draw:fill-image-name="B1" style:repeat="repeat"` ; image-cercle : `draw:ellipse` `draw:fill="bitmap" style:repeat="stretch"` (photo 200 × 200) ;
  logo : `draw:path` `svg:d="M0 0 H2000 V2000 H0 Z M600 600 V1400 H1400 V600 Z"` `draw:fill="bitmap" style:repeat="stretch"`. Conversion et contrôle de présence comme `oh67-corpus.py:127-135`.
- [ ] 5. `oh68-chrome.mjs` : quatre pages HTML (taille `612px × 792px`, `page.pdf({ width: "612px", height: "792px", printBackground: true })`) :
  diapo `body{background:linear-gradient(180deg,#1f3864,#9dc3e6)}` + `h1` + `div` 300 × 150 `linear-gradient(90deg,#ff0000,#0000ff)` + `div` rond 180 px `radial-gradient(circle,#ffffff,#008000)` ;
  forme-motif `div{background:url(data:image/png;base64,…) repeat; background-size:20px 20px}` ; image-cercle `<img style="clip-path:circle(50%)">` ;
  logo `<img style="clip-path:path(evenodd,'M0 0 H200 V200 H0 Z M60 60 V140 H140 V60 Z')">`. Image : `solidPng(64, 64, [200, 80, 40])`.
- [ ] 6. Produire le corpus : `python3 -I scripts/essais/fabriques/oh68-corpus.py ~/.cache/tmp/oh68-corpus/lo` et `node scripts/essais/fabriques/oh68-chrome.mjs ~/.cache/tmp/oh68-corpus/chrome`.
- [ ] 7. Commit `test(oh68): PDF factories for gradients, patterns and clips` (fichiers un par un), push.

### Tâche T2 — Mesure « avant » (SSIM, perte, éléments, temps, Wasm)

**Objectif.** D30 : mesure de la base avant tout code. `oh67-pdf-ssim.mjs` gagne `--label <texte>`, `--sans-identite` (retire la règle
« page sans tableau identique à 0,001 près », propre à OH67) et une colonne **perte** (part des pixels encrés de la référence restés
blancs dans l'import). Relevé d'opérateurs par page (H19, H22). Application de la base construite **une fois** dans
`~/.cache/tmp/oh68-dist-avant` (réutilisée par T20 : après T5, `dist-avant.sh` recopierait des modules Wasm d'une autre signature).

**Fichiers.** Modifier `scripts/essais/oh67-pdf-ssim.mjs`, `scripts/essais/ssim.mjs`, `scripts/tests/ssim.test.mjs` ; créer `scripts/essais/oh68-ops.mjs`, `docs/essais/oh68-pdf-degrades.md`.

**Interfaces.**
- Produit : `export function lossOf({ a, b, w, h }): number` dans `ssim.mjs` — `a`, `b` RVBA de même taille ; pixel encré = luma < 250 (luma = 0,299 r + 0,587 g + 0,114 b) ; rend (encrés de `a` dont `b` a luma ≥ 250) / (encrés de `a`), 0 si aucun encré.
- Produit : `oh67-pdf-ssim.mjs --avant <dist> [--label <t>] [--sans-identite] [--captures <d>] <pdf>…` ; tableau Markdown à colonnes `| fichier | page | SSIM avant | SSIM après | perte avant | perte après | éléments | tableaux | extraction ms | pose ms |` ; échec si perte après > perte avant.
- Produit : `node scripts/essais/oh68-ops.mjs [--h19] <pdf>…` : `--h19` ouvre chaque PDF deux fois en Node, avec `PDF_OBJECTS_OPTIONS` (`apps/web/src/platform/pdf-objects-reader.ts:22-31`, valeurs recopiées) et avec les options de `loadPdfjs` (`apps/web/src/platform/pdf-load.ts:57-62` : `cMapPacked`, `standardFontDataUrl`), compare `fnArray` page par page et écrit `H19 : mêmes opérations` ou `H19 : écart p<n> (longueur a / b, premier indice différent k)` ; sans option : par page, comptes `constructPath` (remplissage, trait, `endPath`), `clip`, `eoClip`, `shadingFill`, `setFillColorN` par genre (`Shading`, `TilingPattern`), `paintImageXObject`.
- Réutilise : `scripts/essais/oh67-pdf-ssim.mjs` — options existantes `--avant`, `--captures`, `compare()`, `sizeIn()` (étendre).
- Réutilise : `scripts/essais/dist-avant.sh <dossier>` — appel tel quel.
- Réutilise : `scripts/essais/ssim.mjs` — `ssimOf` (étendre d'un export).

**Test et commande bornée.** `scripts/tests/ssim.test.mjs` : test `lossOf : blanc partout 0 ; référence noire et import blanc 1 ; moitié perdue 0,5`.
`nice -n 19 node --test scripts/tests/ssim.test.mjs 2>&1 | tail -15` → `# pass N`, N ≥ 1, `lossOf` présent.

**Contraintes (recopiées).** GC1 travail séquentiel dans le clone. GC2 PATH, `CARGO_BUILD_JOBS=2`, `nice -n 19`, `CARGO_TARGET_DIR` jamais fixé, suite complète par `node ~/.claude/scripts/vm/suite-vm.cjs -- <commande>`, aucun `tauri build`. GC3 tests rouges d'abord, aucun seuil, délai ou plafond touché. GC4 mesure par `bash ~/.cache/tmp/oh68-mesure/wasm.sh 2>&1 | tail -1`. GC5 `git add` un par un, message anglais + `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, push sans `--force`. GC8 corpus et mesures hors dépôt. GC10 commandes bornées. GC12 lignes `Réutilisation :`.

**Interdits.** Jamais par `verifier.sh` ; ne pas modifier `dist-avant.sh` ; ne pas reconstruire `~/.cache/tmp/oh68-dist-avant` après T5.

**Terminé quand.** `docs/essais/oh68-pdf-degrades.md` contient la section `## Avant` : tableau SSIM / perte / éléments / temps des
8 PDF du corpus + `pdfDegrades` (écrit dans `~/.cache/tmp/oh68-corpus/degrades.pdf`), tailles des deux modules Wasm, ligne `PRINCIPAL … MARGE …` de wasm.sh, relevé d'opérateurs (H22 : le fond de diapo LibreOffice est-il en bandes sous un détourage ?), ligne H19.

**Étapes.**
- [ ] 1. Test rouge `lossOf` dans `ssim.test.mjs` (patron des tests existants du fichier).
- [ ] 2. Écrire `lossOf` dans `ssim.mjs` ; test vert.
- [ ] 3. `oh67-pdf-ssim.mjs` : `args()` lit `--label` (`o.label`, défaut `"OH67 SSIM"`) et `--sans-identite` (`o.identity = false`) ; `LABEL` devient `o.label` ;
  `compare()` rend aussi `perteAvant: lossOf({ a, b: pixels(avant), w: W, h: H })`, `perteApres` ; la règle `t.length === 0 && Math.abs(...) > 0.001` ne joue que si `o.identity` ;
  ajouter `if (s.perteApres > s.perteAvant) failures.push(\`${name} p. ${n} : perte après ${…} au-dessus de l'avant ${…}\`)` ; colonnes ajoutées au tableau.
- [ ] 4. `oh68-ops.mjs` : pdf.js legacy de `apps/web` (patron `readLibs`), `getOperatorList()` par page, comptes ci-dessus, sortie Markdown.
- [ ] 5. Construire la tête (= base) : `node ~/.claude/scripts/vm/suite-vm.cjs -- nice -n 19 pnpm -r build` ; base : `nice -n 19 bash scripts/essais/dist-avant.sh ~/.cache/tmp/oh68-dist-avant`.
- [ ] 6. `node -e` (ou script jetable hors dépôt) : `pdfDegrades` écrit dans `~/.cache/tmp/oh68-corpus/degrades.pdf`.
- [ ] 7. Mesure : `nice -n 19 node scripts/essais/oh67-pdf-ssim.mjs --avant ~/.cache/tmp/oh68-dist-avant --label "OH68 SSIM" --sans-identite ~/.cache/tmp/oh68-corpus/degrades.pdf ~/.cache/tmp/oh68-corpus/lo/*.pdf ~/.cache/tmp/oh68-corpus/chrome/*.pdf 2>&1 | tee ~/.cache/tmp/oh68-mesure/avant.md | tail -40` → `OH68 SSIM : OK`.
- [ ] 8. `nice -n 19 node scripts/essais/oh68-ops.mjs ~/.cache/tmp/oh68-corpus/*/*.pdf | tee ~/.cache/tmp/oh68-mesure/ops.md` ; `nice -n 19 node scripts/essais/oh68-ops.mjs --h19 ~/.cache/tmp/oh68-corpus/degrades.pdf ~/.cache/tmp/oh68-corpus/*/*.pdf | tee ~/.cache/tmp/oh68-mesure/h19.md`. **Si H19 tombe** (un écart) : le noter au rapport par la ligne `H19 : écart — zones rendues par la page impossibles telles quelles` ; T18 garde son contrôle `total`/`edges` (chaque zone prend alors sa forme de remplacement, D19) et l'orchestrateur décide avant T18 d'un repli (indices relus dans la liste du moteur par les codes de peinture) ; `bash ~/.cache/tmp/oh68-mesure/wasm.sh 2>&1 | tail -1` (si le chemin `wasm-opt` du script manque, le remplacer dans le script hors dépôt par `/home/adminjd/.cache/tmp/oh68-clone/node_modules/.bin/wasm-opt` et le dire).
- [ ] 9. Écrire `docs/essais/oh68-pdf-degrades.md` (`# OH68 — mesures`, `## Avant` : sha, date, charge, tableaux recopiés, tailles, relevé, réponses H22 et premier relevé H19 « mêmes opérateurs ? » non vérifié ici).
- [ ] 10. Commit `test(oh68): before measurement with loss column and operator survey`, push.

### Tâche T3 — Mathématique du dégradé côté TS (`core/gradient.ts`)

**Objectif.** DA2 : module pur, sans DOM, lu par le Worker, la page et la CLI. Types dans `core/api.ts` (le flux BoardList, feuille, n'importe que des types de `core/api`).

**Fichiers.** Modifier `apps/web/src/core/api.ts` ; créer `apps/web/src/core/gradient.ts`, `apps/web/src/core/gradient.test.ts`.

**Interfaces.**
- Produit (api.ts) :
  ```ts
  /** OH68 (D3) : tableau positionnel du cœur `[kind, a, b, c, d, e, f, x0, y0, r0, x1, y1, r1, o₁, "#c₁", …]`. */
  export type GradientRaw = readonly (string | number)[];
  export interface GradientStop { readonly offset: number; readonly color: string }
  /** `m` : espace du dégradé → repère cible (carré unité de la forme une fois posé ; page ou tableau pendant l'import). */
  export interface Gradient { readonly kind: "linear" | "radial"; readonly m: Matrix; readonly x0: number; readonly y0: number; readonly r0: number; readonly x1: number; readonly y1: number; readonly r1: number; readonly stops: readonly GradientStop[] }
  ```
  et dans `ShapeData` : `/** OH68 (D2) : dégradé de l'intérieur ; absent : couleur `fill` seule. */ readonly gradient?: GradientRaw;`
- Produit (gradient.ts) :
  `GRADIENT_HEAD = 13`, `GRADIENT_STOPS_MIN = 2`, `GRADIENT_STOPS_MAX = 32`, `GRADIENT_COORD_MAX = 10_000` ;
  `validGradient(raw: unknown): raw is GradientRaw` (miroir exact de `valid_gradient`, T4) ;
  `decodeGradient(raw: GradientRaw | undefined): Gradient | null` ; `encodeGradient(g: Gradient): GradientRaw` ;
  `gradientParts(raw: unknown): { nums: Float64Array; colors: string[] }` (pont, T5) ;
  `gradientFrame(s: ShapeData): Matrix` (carré unité → boîte locale du contour, D4) ;
  `colorAt(g: Gradient, t: number): string` ; `reduceStops(stops: readonly GradientStop[], max?: number): GradientStop[]` (D8) ;
  `toUnit(g: Gradient, unitToTarget: Matrix): Gradient | null` (dégradé du repère cible → carré unité, coordonnées bornées) ;
  `gradientSvg(g: Gradient, w: number, h: number): string` (g dans le carré unité de la boîte w × h, D9).
- Réutilise : `apps/web/src/core/shapes.ts` — `applyMatrix(m, x, y)`, `composeMatrix(m, t)`, `invertMatrix(m)`, `isClosedShape(s)`, `linePath(w, h, inner)`, `IDENTITY_MATRIX`.
- Réutilise : `apps/web/src/platform/board-list.ts:86-88` — `rgbOf`, `hexOf` (import de `../platform/board-list` : feuille sans DOM).

**Test et commande bornée.** `gradient.test.ts`, tests nommés `OH68 …` :
1. `validGradient` : linéaire de 2 arrêts accepté ; `kind` inconnu, 1 arrêt, 33 arrêts, offset décroissant, `#ABCDEF`, matrice de dét. 0, |x0| = 10 001, radial à deux rayons nuls : refusés.
2. `encodeGradient(decodeGradient(raw))` redonne `raw` ; `decodeGradient(["linear"])` → null.
3. `colorAt` : rouge → bleu à t = 0,5 donne `#800080` (arrondi), t < 0 → premier, t > 1 → dernier.
4. `reduceStops` : 840 arrêts linéaires de pdf.js rouge → bleu → 2 arrêts ; arrêts « transparent » retirés en amont (test de T8) ; jamais plus de `max`.
5. `gradientFrame` : rect 200 × 100 → `[200, 0, 0, 100, 0, 0]` ; ligne fermée de sommets (0,0),(50,-20),(100,40) → boîte x 0..100, y -20..40.
6. `toUnit` : point (x0, y0) du résultat mappé par `composeMatrix(frame, m)` = point d'origine ; dégradé de coordonnées 50 000 → toutes ≤ 10 000 et même couleur en tout point (Review Focus 4).
7. `gradientSvg` : contient `<linearGradient`, `gradientTransform="matrix(`, 2 `<stop`, `width="1920"`.
8. `gradientParts` : `nums[0]` 0 linéaire / 1 radial, longueur 13 + n, `colors.length === n` ; entrée non tableau → `nums` = `[NaN]` (refusé par le pont).
`cd apps/web && nice -n 19 npx vitest run src/core/gradient.test.ts 2>&1 | tail -20` → `Tests  N passed`, N ≥ 8.

**Contraintes (recopiées).** GC1, GC2 (`nice -n 19`, `CARGO_BUILD_JOBS=2`, suite complète par `suite-vm.cjs`), GC3 tests rouges d'abord, aucun seuil touché, GC5 `git add` un par un, message anglais + `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, push sans `--force`, GC6 parité Rust/TS/faux cœur (`validGradient` = `valid_gradient`), GC10 commandes bornées, GC12 lignes `Réutilisation :`.

**Interdits.** Aucun DOM ; ne pas toucher `apps/web/src/backgrounds/svg.ts` (`gradientSvg` du pack gardé).

**Terminé quand.** 8 tests verts ; `cd apps/web && nice -n 19 npx tsc --noEmit -p . 2>&1 | tail -5` sans erreur.

**Étapes.**
- [ ] 1. Types dans `api.ts` ; tests rouges.
- [ ] 2. Écrire `gradient.ts` :
  ```ts
  import type { Gradient, GradientRaw, GradientStop, Matrix, ShapeData } from "./api";
  import { applyMatrix, composeMatrix, invertMatrix, isClosedShape, linePath } from "./shapes";
  import { hexOf, rgbOf } from "../platform/board-list";

  export const GRADIENT_HEAD = 13, GRADIENT_STOPS_MIN = 2, GRADIENT_STOPS_MAX = 32, GRADIENT_COORD_MAX = 10_000;
  const HEX = /^#[0-9a-f]{6}$/;
  const fin = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

  export function validGradient(raw: unknown): raw is GradientRaw {
    if (!Array.isArray(raw)) return false;
    const n = raw.length;
    if (n < GRADIENT_HEAD + 2 * GRADIENT_STOPS_MIN || n > GRADIENT_HEAD + 2 * GRADIENT_STOPS_MAX || (n - GRADIENT_HEAD) % 2 !== 0) return false;
    if (raw[0] !== "linear" && raw[0] !== "radial") return false;
    const nums = raw.slice(1, GRADIENT_HEAD);
    if (!nums.every(fin)) return false;
    const [a, b, c, d] = nums as number[];
    if (Math.abs(a! * d! - b! * c!) < 1e-12) return false;
    const geo = nums.slice(6) as number[];
    if (geo.some((v) => Math.abs(v) > GRADIENT_COORD_MAX)) return false;
    if (raw[0] === "radial" && (geo[2]! < 0 || geo[5]! < 0 || (geo[2] === 0 && geo[5] === 0))) return false;
    let last = 0;
    for (let k = GRADIENT_HEAD; k < n; k += 2) {
      const o = raw[k];
      const col = raw[k + 1];
      if (!fin(o) || o < 0 || o > 1 || o < last || typeof col !== "string" || !HEX.test(col)) return false;
      last = o;
    }
    return true;
  }

  export function decodeGradient(raw: GradientRaw | undefined): Gradient | null {
    if (!validGradient(raw)) return null;
    const v = raw as readonly number[];
    const stops: GradientStop[] = [];
    for (let k = GRADIENT_HEAD; k < raw.length; k += 2) stops.push({ offset: raw[k] as number, color: raw[k + 1] as string });
    return { kind: raw[0] as "linear" | "radial", m: [v[1]!, v[2]!, v[3]!, v[4]!, v[5]!, v[6]!], x0: v[7]!, y0: v[8]!, r0: v[9]!, x1: v[10]!, y1: v[11]!, r1: v[12]!, stops };
  }

  export const encodeGradient = (g: Gradient): GradientRaw => [g.kind, ...g.m, g.x0, g.y0, g.r0, g.x1, g.y1, g.r1, ...g.stops.flatMap((s) => [s.offset, s.color])];

  export function gradientParts(raw: unknown): { nums: Float64Array; colors: string[] } {
    if (!Array.isArray(raw) || (raw[0] !== "linear" && raw[0] !== "radial")) return { nums: Float64Array.of(Number.NaN), colors: [] };
    const nums = [raw[0] === "radial" ? 1 : 0];
    const colors: string[] = [];
    for (let k = 1; k < GRADIENT_HEAD; k++) nums.push(typeof raw[k] === "number" ? (raw[k] as number) : Number.NaN);
    for (let k = GRADIENT_HEAD; k < raw.length; k += 2) {
      nums.push(typeof raw[k] === "number" ? (raw[k] as number) : Number.NaN);
      colors.push(typeof raw[k + 1] === "string" ? (raw[k + 1] as string) : "");
    }
    return { nums: Float64Array.from(nums), colors };
  }

  export function gradientFrame(s: ShapeData): Matrix {
    if (!isClosedShape(s)) return [s.w, 0, 0, s.h, 0, 0];
    const pts = linePath(s.w, s.h, s.points ?? []);
    const xs = pts.map((p) => p[0]);
    const ys = pts.map((p) => p[1]);
    const x0 = Math.min(...xs), y0 = Math.min(...ys);
    return [Math.max(Math.max(...xs) - x0, 1e-6), 0, 0, Math.max(Math.max(...ys) - y0, 1e-6), x0, y0];
  }

  export function colorAt(g: Pick<Gradient, "stops">, t: number): string {
    const s = g.stops;
    if (s.length === 0) return "#000000";
    if (t <= s[0]!.offset) return s[0]!.color;
    for (let k = 1; k < s.length; k++) {
      const a = s[k - 1]!, b = s[k]!;
      if (t <= b.offset) {
        const u = b.offset > a.offset ? (t - a.offset) / (b.offset - a.offset) : 1;
        const [r0, g0, b0] = rgbOf(a.color), [r1, g1, b1] = rgbOf(b.color);
        return hexOf(Math.round(r0 + (r1 - r0) * u), Math.round(g0 + (g1 - g0) * u), Math.round(b0 + (b1 - b0) * u));
      }
    }
    return s[s.length - 1]!.color;
  }

  const gap = (c: string, d: string): number => { const x = rgbOf(c), y = rgbOf(d); return Math.max(Math.abs(x[0] - y[0]), Math.abs(x[1] - y[1]), Math.abs(x[2] - y[2])); };
  function simplify(s: readonly GradientStop[], tol: number): GradientStop[] {
    const out = [s[0]!];
    for (let k = 1; k < s.length - 1; k++) {
      const prev = out[out.length - 1]!, next = s[k + 1]!;
      const guess = colorAt({ stops: [prev, next] }, s[k]!.offset);
      if (gap(guess, s[k]!.color) > tol) out.push(s[k]!);
    }
    out.push(s[s.length - 1]!);
    return out;
  }
  export function reduceStops(stops: readonly GradientStop[], max: number = GRADIENT_STOPS_MAX): GradientStop[] {
    if (stops.length <= 2) return [...stops];
    let out = simplify(stops, 0);
    for (let tol = 1; out.length > max; tol *= 2) out = simplify(stops, tol);
    return out;
  }

  export function toUnit(g: Gradient, unitToTarget: Matrix): Gradient | null {
    const inv = invertMatrix(unitToTarget);
    if (inv === null) return null;
    const m = composeMatrix(inv, g.m);
    const big = Math.max(Math.abs(g.x0), Math.abs(g.y0), Math.abs(g.r0), Math.abs(g.x1), Math.abs(g.y1), Math.abs(g.r1));
    if (big <= GRADIENT_COORD_MAX) return { ...g, m };
    const k = GRADIENT_COORD_MAX / big;
    return { ...g, m: composeMatrix(m, [1 / k, 0, 0, 1 / k, 0, 0]), x0: g.x0 * k, y0: g.y0 * k, r0: g.r0 * k, x1: g.x1 * k, y1: g.y1 * k, r1: g.r1 * k };
  }

  const n4 = (v: number): string => String(Math.round(v * 1e4) / 1e4);
  export function gradientSvg(g: Gradient, w: number, h: number): string {
    const [a, b, c, d, e, f] = composeMatrix([w, 0, 0, h, 0, 0], g.m);
    const stops = g.stops.map((s) => `<stop offset="${n4(s.offset)}" stop-color="${s.color}"/>`).join("");
    const t = `gradientUnits="userSpaceOnUse" gradientTransform="matrix(${[a, b, c, d, e, f].map(n4).join(" ")})"`;
    const def = g.kind === "linear"
      ? `<linearGradient id="g" ${t} x1="${n4(g.x0)}" y1="${n4(g.y0)}" x2="${n4(g.x1)}" y2="${n4(g.y1)}">${stops}</linearGradient>`
      : `<radialGradient id="g" ${t} fx="${n4(g.x0)}" fy="${n4(g.y0)}" fr="${n4(g.r0)}" cx="${n4(g.x1)}" cy="${n4(g.y1)}" r="${n4(g.r1)}">${stops}</radialGradient>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${n4(w)}" height="${n4(h)}" viewBox="0 0 ${n4(w)} ${n4(h)}"><defs>${def}</defs><rect width="${n4(w)}" height="${n4(h)}" fill="url(#g)"/></svg>`;
  }
  ```
  (`applyMatrix` sert aux tests de `toUnit` ; s'il n'est pas lu par le module, ne pas l'importer.)
- [ ] 3. Tests verts ; `tsc --noEmit` propre.
- [ ] 4. Commit `feat(oh68): gradient maths module`, push.

### Tâche T4 — Cœur Rust : clé `gradient` des formes

**Objectif.** DA1, D2, D3, D5, D6 : clé facultative `gradient` (tableau positionnel `Any::Array`) des formes remplissables, contrôlée,
lue tolérante, rendue brute par la vue ; `SetStyle` la pose ou la retire ; `fill` sans `gradient` la retire ; le pot (intérieur) la retire.

**Fichiers.** Créer `crates/roomboard-core/src/gradient.rs`, `crates/roomboard-core/tests/degrades.rs` ; modifier `crates/roomboard-core/src/lib.rs` (`pub mod gradient;`),
`style.rs:22-49` (champ), `:61-98` (validation), `:116-139` (`writes_for`), `fill.rs:155-167` (`cmd_fill`), `element.rs:247-266` (`ShapeView.gradient`),
`document.rs:427-436` (vue), `commands.rs:3398`, `:3532` (deux `ShapeView` de tests : `gradient: None`).

**Interfaces.**
- Produit (`gradient.rs`) :
  ```rust
  pub const GRADIENT_HEAD: usize = 13;
  pub const GRADIENT_STOPS_MIN: usize = 2;
  pub const GRADIENT_STOPS_MAX: usize = 32;
  pub const GRADIENT_COORD_MAX: f64 = 10_000.0;
  pub fn valid_gradient(g: &[Any]) -> bool;
  pub fn gradient_from_parts(nums: &[f64], colors: &[String]) -> Option<Vec<Any>>;
  pub(crate) fn read_gradient<T: ReadTxn>(txn: &T, e: &MapRef) -> Option<Vec<Any>>;
  pub(crate) fn ser_flat<S: serde::Serializer>(g: &Option<Vec<Any>>, s: S) -> Result<S::Ok, S::Error>;
  ```
- Produit : `StylePatch.gradient: Option<Option<Vec<Any>>>` ; `ShapeView.gradient: Option<Vec<Any>>` (`#[serde(skip_serializing_if = "Option::is_none", serialize_with = "crate::gradient::ser_flat")]`).
- Réutilise : `crates/roomboard-core/src/image.rs:63` — `parse_rgb_hex(c: &str) -> Option<[u8; 3]>`.
- Réutilise : `crates/roomboard-core/src/commands.rs:778` — `valid_matrix(m: &Transform) -> bool`.
- Réutilise : `crates/roomboard-core/src/element.rs:322` — `any_f64(a: &Any) -> Option<f64>`.
- Réutilise : `crates/roomboard-core/src/style.rs:22` — `StylePatch` (étendre d'un champ) ; `:116` — `writes_for(kind, shape, polygon, p, opacity, seed)` (étendre d'un bloc).
- Réutilise : `crates/roomboard-core/src/fill.rs:17-50` — `set_or_remove`, `differs` (`same_value` compare deux `Any::Array` : « même valeur : aucune étape » sans code neuf).

**Test et commande bornée.** `crates/roomboard-core/tests/degrades.rs` (aides recopiées de `tests/look.rs:56-190` : `blank`, `first_page`, `add_rect`, `raw_doc`, `find_raw`, `with_raw_field`) :
1. `set_style_gradient_writes_one_step_and_view_shows_it` — `SetStyle { gradient: Some(Some(g)), fill: Some(Some("#800080")) }` sur un rect : une étape, `element(id).shape.gradient == Some(g)`, `fill == "#800080"`.
2. `same_gradient_twice_is_no_step` (D38) ; aussi après `save` puis `load` (un `Number::Float(1.0)` relu peut revenir en `Number::Int(1)` : `same_value` doit les dire égaux, `fill.rs:47-50`) : même patch → aucune étape. Si ce cas échoue, normaliser dans `same_value` (comparaison par `any_f64` élément par élément pour un `Any::Array`) et le dire au rapport.
3. `fill_without_gradient_removes_it_in_the_same_step_and_undo_restores` (D6 règle 2, S3) : puis `undo()` → gradient revenu.
4. `pot_inside_removes_gradient` (D6 règle 3) : `Fill { target: Inside { id }, color: Some("#ff0000") }` sur une forme à dégradé **de même `fill`** : une étape, gradient absent.
5. `bad_gradient_is_bad_style` : 1 arrêt, `#ABC`, kind `"conic"`, |x0| = 10 001, radial r0 = r1 = 0 → `CommandError::BadStyle`, rien d'écrit.
6. `gradient_ignored_on_open_line_and_text` : ligne ouverte, texte : aucune étape.
7. `unreadable_gradient_reads_absent_and_is_kept` : `with_raw_field(…, "gradient", In::Any(Any::from("x")))` → vue sans gradient ; `raw_field` toujours présent après `save`/`load`.
8. `gradient_reload_keeps_bytes` : patron `commands.rs:4158-4189` (30 rechargements, `encode_v1` et `save` identiques).
9. `polygon_keeps_gradient_after_shape_to_polygon` : rect à dégradé → `ShapeToPolygon` → gradient gardé.
10. `resize_keeps_gradient` (S2, « l'agrandir étire le dégradé ») : `Transform` d'échelle 2 → même tableau `gradient` (repère unité : le rendu suit la boîte).
`nice -n 19 cargo test -p roomboard-core --test degrades 2>&1 | tail -20` → `test result: ok. N passed`, N ≥ 10 ; `nice -n 19 cargo clippy --workspace --all-targets -- -D warnings 2>&1 | tail -5` sans `error`. Puis `nice -n 19 cargo test -p roomboard-core 2>&1 | tail -20` (tests à garder verts : `tests/look.rs`, `tests/pot.rs`, `tests/formes.rs`).

**Contraintes (recopiées).** GC1 clone partagé, séquentiel. GC2 PATH, `CARGO_BUILD_JOBS=2`, `nice -n 19`, `CARGO_TARGET_DIR` jamais fixé, suite complète par `suite-vm.cjs`, aucun `tauri build`. GC3 tests rouges d'abord, aucun seuil, délai, plafond touché, pas d'`opt-level = "z"`. GC4 en fin de tâche : `main` du jour intégré d'abord (`git -C /home/adminjd/.cache/tmp/oh68-clone fetch origin main && git -C /home/adminjd/.cache/tmp/oh68-clone merge --no-edit origin/main`, conflit : arrêt et rapport), puis `bash ~/.cache/tmp/oh68-mesure/wasm.sh 2>&1 | tail -1` ; marge < 40 960 o : arrêt et rapport. GC5 `git add` un par un, message anglais + `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, push sans `--force`. GC6 lecture tolérante, parité (le faux cœur suit en T5). GC10, GC12.

**Interdits.** Aucune commande neuve ; aucun calcul de repère ni de couleur dans Rust ; jamais `Any::Map` ni `Y.Map` pour `gradient` ; ne pas toucher `copy.rs` (recopie déjà toutes les clés).

**Terminé quand.** 10 tests verts, `cargo clippy --workspace --all-targets -- -D warnings` propre, ligne wasm.sh notée au rapport (le pont n'appelle pas encore le code : hausse attendue ≈ 0).

**Étapes.**
- [ ] 1. Tests rouges dans `tests/degrades.rs`.
- [ ] 2. `gradient.rs` :
  ```rust
  //! OH68 (D3, D5, DA1) : dégradé d'une forme, tableau positionnel `Any::Array`
  //! `[kind, a, b, c, d, e, f, x0, y0, r0, x1, y1, r1, o₁, "#c₁", …]` ; le cœur ne fait que contrôler, lire et écrire.
  use yrs::{Any, Map, MapRef, Out, ReadTxn};
  use crate::commands::valid_matrix;
  use crate::element::any_f64;
  use crate::image::parse_rgb_hex;

  pub const GRADIENT_HEAD: usize = 13;
  pub const GRADIENT_STOPS_MIN: usize = 2;
  pub const GRADIENT_STOPS_MAX: usize = 32;
  pub const GRADIENT_COORD_MAX: f64 = 10_000.0;

  /// D5 : 2 à 32 arrêts, offsets dans [0, 1] croissants, `#rrggbb` minuscules, matrice valide, coordonnées finies
  /// et |v| ≤ 10 000, rayons ≥ 0 dont un > 0 pour un radial.
  pub fn valid_gradient(g: &[Any]) -> bool {
      let n = g.len();
      if n < GRADIENT_HEAD + 2 * GRADIENT_STOPS_MIN || n > GRADIENT_HEAD + 2 * GRADIENT_STOPS_MAX || (n - GRADIENT_HEAD) % 2 != 0 {
          return false;
      }
      let radial = match &g[0] {
          Any::String(s) if &**s == "linear" => false,
          Any::String(s) if &**s == "radial" => true,
          _ => return false,
      };
      let Some(v) = g[1..GRADIENT_HEAD].iter().map(any_f64).collect::<Option<Vec<f64>>>() else {
          return false;
      };
      if !valid_matrix(&[v[0], v[1], v[2], v[3], v[4], v[5]]) {
          return false;
      }
      let geo = &v[6..12];
      if geo.iter().any(|x| !(x.is_finite() && x.abs() <= GRADIENT_COORD_MAX)) {
          return false;
      }
      if radial && (geo[2] < 0.0 || geo[5] < 0.0 || (geo[2] == 0.0 && geo[5] == 0.0)) {
          return false;
      }
      let mut last = 0.0;
      for pair in g[GRADIENT_HEAD..].chunks(2) {
          let Some(o) = any_f64(&pair[0]) else { return false };
          if !(o.is_finite() && (0.0..=1.0).contains(&o) && o >= last) {
              return false;
          }
          last = o;
          if !matches!(&pair[1], Any::String(c) if parse_rgb_hex(c).is_some()) {
              return false;
          }
      }
      true
  }

  /// Pont (T5) : `nums` = `[0 linéaire | 1 radial, a…f, x0, y0, r0, x1, y1, r1, o₁, o₂, …]`, `colors` = une couleur par
  /// offset ; forme fausse : `None` (« style invalide »). Le contenu est contrôlé ensuite par `valid_gradient`.
  pub fn gradient_from_parts(nums: &[f64], colors: &[String]) -> Option<Vec<Any>> {
      let kind = match nums.first()? {
          k if *k == 0.0 => "linear",
          k if *k == 1.0 => "radial",
          _ => return None,
      };
      if nums.len() < GRADIENT_HEAD || nums.len() - GRADIENT_HEAD != colors.len() {
          return None;
      }
      let mut g = Vec::with_capacity(GRADIENT_HEAD + 2 * colors.len());
      g.push(Any::String(kind.into()));
      g.extend(nums[1..GRADIENT_HEAD].iter().map(|x| Any::from(*x)));
      for (o, c) in nums[GRADIENT_HEAD..].iter().zip(colors) {
          g.push(Any::from(*o));
          g.push(Any::String(c.as_str().into()));
      }
      Some(g)
  }

  /// Lecture tolérante (D5, U3) : illisible = absent, gardé tel quel dans le fichier.
  pub(crate) fn read_gradient<T: ReadTxn>(txn: &T, e: &MapRef) -> Option<Vec<Any>> {
      match e.get(txn, "gradient") {
          Some(Out::Any(Any::Array(a))) if valid_gradient(&a) => Some(a.to_vec()),
          _ => None,
      }
  }

  /// Vue (D3) : nombres et chaînes à plat, sans le `Serialize` générique d'`Any` (budget Wasm, D34).
  pub(crate) fn ser_flat<S: serde::Serializer>(g: &Option<Vec<Any>>, s: S) -> Result<S::Ok, S::Error> {
      use serde::ser::SerializeSeq;
      let g = g.as_deref().unwrap_or(&[]);
      let mut q = s.serialize_seq(Some(g.len()))?;
      for a in g {
          match a {
              Any::String(t) => q.serialize_element(&**t)?,
              other => q.serialize_element(&any_f64(other).unwrap_or(f64::NAN))?,
          }
      }
      q.end()
  }
  ```
- [ ] 3. `style.rs` : champ `pub gradient: Option<Option<Vec<Any>>>,` (doc : « OH68 (D6) : `Some(Some(g))` pose, `Some(None)` retire ; formes remplissables ; `fill` seul le retire ») ;
  dans `validate` : `if matches!(&self.gradient, Some(Some(g)) if !crate::gradient::valid_gradient(g)) { return bad; }` ;
  dans `writes_for`, juste après le bloc `fill` :
  ```rust
      if filled {
          match (&p.gradient, &p.fill) {
              (Some(g), _) => w.push(("gradient", g.as_ref().map(|g| In::Any(Any::Array(g.clone().into()))))),
              (None, Some(_)) => w.push(("gradient", None)),
              (None, None) => {}
          }
      }
  ```
- [ ] 4. `fill.rs` `cmd_fill` (lignes 155-167) : lire `had = key == "fill" && map.get(&txn, "gradient").is_some()` dans la même lecture que `current` ;
  `if current == value && !had { return Ok(self.unchanged()); }` ; dans la transaction, après `set_or_remove(… key …)` : `if key == "fill" { set_or_remove(&map, &mut txn, "gradient", None); }`.
- [ ] 5. `element.rs` : champ `gradient` de `ShapeView` (attributs ci-dessus) ; `document.rs:424` (après `let (start, end) = …`, **avant** `Some(ElementView {`, car `style: Some(s.style)` et `fill: s.fill` déplacent des champs de `s`) : `let gradient = if s.fillable() { crate::gradient::read_gradient(&txn, e) } else { None };`, puis `gradient,` dans le littéral ; `commands.rs:3398`, `:3532` : `gradient: None,`.
  `crates/roomboard-wasm/src/lib.rs:1688` (littéral `StylePatch` exhaustif de `set_style`) : `gradient: None,` dès cette tâche (T5 le remplace) ; les autres littéraux (`lib.rs:3794`, `:5091`, `tests/look.rs`, `tests/formes.rs`) finissent par `..Default::default()` : `nice -n 19 cargo build --workspace --all-targets 2>&1 | grep -E '^error' -A5 | head -40` le confirme.
- [ ] 6. Tests verts ; `nice -n 19 cargo clippy -p roomboard-core --all-targets -- -D warnings 2>&1 | tail -5`.
- [ ] 7. Mesure wasm.sh, ligne au rapport.
- [ ] 8. Commit `feat(oh68): core gradient key on fillable shapes`, push.

### Tâche T5 — Pont Wasm, api, faux cœur et contrat du dégradé

**Objectif.** Parité des deux chemins (D6 règle unique) : `set_style` reçoit le dégradé, `toElementView` le relit, `fake-core.ts` le
contrôle, l'écrit, le retire par `fill` et par le pot, le garde illisible tel quel. Mesure D34 : hausse ≤ 4 000 o.

**Fichiers.** `crates/roomboard-wasm/src/lib.rs:1656-1710` (`set_style`), `apps/web/src/core/look.ts:38-63` (`LookPatch.gradient`),
`apps/web/src/core/wasm-core.ts:234-255` (vue de forme), `:657-678` (`SetStyle`), `apps/web/src/core/fake-core.ts:295-322` (`validStyle`), `:331-420` (`restyled`),
`:2786-2802` (pot), `:3219-3230` (écriture), `:3307-3425` (`loadElement`), `apps/web/src/core/wasm-core.contract.test.ts`, `docs/essais/taille-wasm.md`.

**Interfaces.**
- Consomme : T3 `validGradient`, `gradientParts`, `GradientRaw` ; T4 `gradient_from_parts`, `StylePatch.gradient`.
- Produit (pont) : trois paramètres **en fin** de `set_style` : `gradient_set: bool, gradient_nums: Vec<f64>, gradient_colors: Vec<String>` ;
  `gradient: if !gradient_set { None } else if gradient_nums.is_empty() { Some(None) } else { Some(Some(gradient_from_parts(&gradient_nums, &gradient_colors).ok_or(CommandError::BadStyle).map_err(cmd_err)?)) }`.
- Produit (TS) : `LookPatch.gradient?: GradientRaw | null` ; appel `…, "gradient" in p, p.gradient == null ? new Float64Array(0) : gradientParts(p.gradient).nums, p.gradient == null ? [] : gradientParts(p.gradient).colors` ;
  `toElementView` : `gradient` présent et tableau de nombres et chaînes → recopié, autre forme → `ELEMENT` (dérive).
- Produit (faux cœur) : `FakeElement.gradientRaw?: unknown` (clé `gradient` illisible gardée) ; `ShapeData.gradient` valide seulement.
- Réutilise : `apps/web/src/core/fake-core.ts:331` — `restyled(e, p, opacity)` (étendre d'une branche) ; `:2786` — pot `inside` (étendre).
- Réutilise : `apps/web/src/core/gradient.ts` — `validGradient`, `gradientParts` (T3).

**Patron à ne pas reprendre.** Celui de `fill` dans `restyled` (`fake-core.ts:363-370`) : il écrit `fill` sans regarder une autre clé. Ici
`fill` touche **deux** clés dans la même étape, et `gradient` du patch l'emporte. Chemin de référence : `crates/roomboard-core/src/style.rs`
bloc `if filled { match (&p.gradient, &p.fill) … }` (T4) et `fill.rs:155-167` (T4) ; le faux cœur en est le miroir ligne à ligne.

**Test et commande bornée.** Bloc `describe.each(factories)("contrat OH68 dégradé : $name", …)` dans `wasm-core.contract.test.ts` :
1. `OH68 dégradé : SetStyle gradient + fill : vue shape.gradient égale, une étape ; même patch : aucune étape`.
2. `OH68 dégradé : fill seul retire le dégradé ; Annuler le rend` (S3).
3. `OH68 dégradé : pot intérieur de même couleur retire le dégradé, une étape`.
4. `OH68 dégradé : gradient invalide (1 arrêt, kind inconnu, chaîne) → « style invalide », rien d'écrit`.
5. `OH68 dégradé : enregistrer, rouvrir : dégradé gardé ; ligne fermée par ShapeToPolygon : gardé`.
6. `OH68 dégradé : gradient: null retire ; sur un texte : aucune étape`.
Dans le bloc des stubs (`:117-145`), le test d'ordre des arguments de `set_style` (s'il en existe un) gagne les trois valeurs de fin.
GC11, puis `cd apps/web && nice -n 19 npx vitest run src/core/wasm-core.contract.test.ts -t "OH68" 2>&1 | tail -20` → 12 tests (6 × 2 cœurs) passés.
Garder verts : `src/core/fake-core.test.ts`, `src/core/fake-geometry-parity.test.ts`.

**Contraintes (recopiées).** GC1 travail séquentiel dans le clone `/home/adminjd/.cache/tmp/oh68-clone`, aucun worktree par tâche. GC2 `export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH; export CARGO_BUILD_JOBS=2`, tout en `nice -n 19`, `CARGO_TARGET_DIR` jamais fixé, suite complète par `node ~/.claude/scripts/vm/suite-vm.cjs -- <commande>` (un test isolé s'en passe), aucun `tauri build`. GC3 tests rouges d'abord ; aucun seuil ni délai relevé, aucun test désactivé, aucun plafond Wasm touché, pas d'`opt-level = "z"`. GC5 `git add` fichier par fichier, jamais `-A`, `.` ni `commit -a` ; message en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; `git push origin feat/oh68-pdf-degrades` après la tâche, sans `--force`. GC10 commandes bornées (`… 2>&1 | tail -20`), motif d'échec `FAIL `, `error[`, `test result: FAILED`, code non nul. GC12 une ligne `Réutilisation : appelé <module>` ou `Réutilisation : écart — <pourquoi>` par ligne `Réutilise :`. GC6 parité Rust / TS / `fake-core.ts`, lecture tolérante des anciens fichiers, empreinte S6 (`zone-s6-banc.test.ts`) inchangée. Précisions de la tâche : GC1, GC2 (PATH, `CARGO_BUILD_JOBS=2`, `nice -n 19`, `CARGO_TARGET_DIR` jamais fixé, `suite-vm.cjs`, aucun `tauri build`), GC3 tests rouges d'abord, aucun plafond touché, pas d'`opt-level = "z"`. GC4 : `main` du jour intégré d'abord (`git -C /home/adminjd/.cache/tmp/oh68-clone fetch origin main && git -C /home/adminjd/.cache/tmp/oh68-clone merge --no-edit origin/main`, conflit : arrêt et rapport), puis `bash ~/.cache/tmp/oh68-mesure/wasm.sh 2>&1 | tail -1` ; hausse > 4 000 o contre T2 ou marge < 40 960 o : arrêt, rapport « Arrêt D34 ». GC5, GC6 parité Rust/TS/faux cœur, lecture tolérante, GC10, GC11, GC12.

**Interdits.** Aucune structure sérialisée côté Rust autre que `ser_flat` ; ne pas changer l'ordre des 32 paramètres existants.

**Terminé quand.** 12 tests verts ; `fake-core.test.ts` vert ; hausse wasm.sh notée dans `docs/essais/taille-wasm.md` (section `## OH68`, lignes `T5 : <o> (marge <o>)`).

**Étapes.**
- [ ] 1. Tests rouges du contrat.
- [ ] 2. Pont `lib.rs` (paramètres de fin, `use roomboard_core::gradient::gradient_from_parts;`) ; le `gradient: None,` posé par T4 dans le littéral `StylePatch` (`lib.rs:1688`) devient l'expression ci-dessus.
- [ ] 3. `look.ts`, `wasm-core.ts` (appel et vue : `...(Array.isArray(s["gradient"]) ? { gradient: s["gradient"] as GradientRaw } : {})` après contrôle de type des éléments).
- [ ] 4. Faux cœur : `validStyle` : `if ("gradient" in p && !absent(p.gradient) && !validGradient(p.gradient)) badStyle();` ;
  `restyled`, dans le bloc `fill` :
  ```ts
  if (shape && fillable && ("gradient" in p || "fill" in p)) {
    const want = "gradient" in p ? (p.gradient ?? undefined) : undefined;
    const had = shape.gradient !== undefined || e.gradientRaw !== undefined;
    const same = want !== undefined && shape.gradient !== undefined && JSON.stringify(want) === JSON.stringify(shape.gradient);
    if (!same && (want !== undefined || had)) {
      const { gradient: _g, ...bare } = shape;
      shape = want === undefined ? bare : { ...bare, gradient: want };
      dropRaw = true; // retire `gradientRaw` du résultat
      changed = true;
    }
  }
  ```
  (variable `let dropRaw = false` déclarée en tête, appliquée au retour) ; pot intérieur (`:2801`) : même retrait, une étape même si `fill` ne change pas ;
  sauvegarde `:3228` : `shape: { ...e.shape, ...(e.gradientRaw !== undefined ? { gradient: e.gradientRaw } : {}) }` ;
  `loadElement` (fin) : `const sg = e.shape?.gradient; const okG = sg === undefined || validGradient(sg);` → `shape` sans `gradient` et `gradientRaw: sg` si illisible.
- [ ] 5. `nice -n 19 cargo clippy --workspace --all-targets -- -D warnings 2>&1 | tail -5` sans `error` ; GC11 ; contrat vert sur les deux cœurs ; `fake-core.test.ts` vert.
- [ ] 6. wasm.sh ; ligne dans `taille-wasm.md`.
- [ ] 7. Commit `feat(oh68): gradient through the bridge and the fake core`, push.

### Tâche T6 — Rendu Canvas du dégradé

**Objectif.** D22 : `paintShape` : tracé, `save`, `clip`, `transform(boîte × m)`, `createLinear/RadialGradient`, `fillRect` couvrant,
`restore`, puis le trait. Rugosité ou hachures : couleur `fill`. Même fonction pour l'écran, la vignette, le PNG et l'export. Fantômes
(glisser d'un sommet, calque d'édition) gardent le dégradé.

**Fichiers.** `apps/web/src/engine/render/canvas2d.ts:377-405` (`paintShape`), `:877-885` (formes du calque), `apps/web/src/engine/render/overlay.ts:17-32` (`ShapePreview.gradient`),
`apps/web/src/engine/tools/line-edit.ts:188` (fantôme), `apps/web/src/engine/render/fake-ctx.ts`, tests `canvas2d.test.ts`, `line-edit.test.ts`.

**Interfaces.**
- Consomme : T3 `decodeGradient`, `gradientFrame` ; `ShapeData.gradient`.
- Produit : `export function paintGradient(ctx: CanvasRenderingContext2D, g: Gradient, frame: Matrix): boolean` dans `canvas2d.ts` (faux : rien peint, l'appelant remplit en `fill`).
- Produit : `FakeCtx.createLinearGradient(x0, y0, x1, y1)`, `createRadialGradient(x0, y0, r0, x1, y1, r1)` → `FakeGradient { kind; args: number[]; stops: [number, string][]; addColorStop(o, c) }`, journal `gradient linear …` ; `fillStyle` accepte un `FakeGradient` (journal `fillRect gradient-linear`) ; `clip(rule?)` journal `clip` ou `clip evenodd`.
- Réutilise : `apps/web/src/engine/render/canvas2d.ts:377` — `paintShape` (étendre).
- Réutilise : `apps/web/src/core/shapes.ts` — `composeMatrix`, `invertMatrix`, `applyMatrix`.

**Test et commande bornée.** `canvas2d.test.ts`, bloc `Canvas2DRenderer — dégradé (OH68, D22)` :
1. `OH68 dégradé : rect linéaire : save, clip, transform boîte × m, gradient linear, fillRect, restore, puis stroke` (ordre du journal).
2. `OH68 dégradé : radial : createRadialGradient(x0, y0, r0, x1, y1, r1), arrêts dans l'ordre`.
3. `OH68 dégradé : rugosité 1 : aucun createLinearGradient, remplissage à la couleur fill`.
4. `OH68 dégradé : repli couleur unie : linéaire p0 = p1 ou m de dét. 0 → fill #… seul` (Review Focus 1).
5. `OH68 dégradé : ligne fermée : repère = boîte des sommets`.
`line-edit.test.ts` : `OH68 : glisser un sommet d'une ligne fermée à dégradé : la forme du calque porte gradient`.
`cd apps/web && nice -n 19 npx vitest run src/engine/render/canvas2d.test.ts src/engine/tools/line-edit.test.ts 2>&1 | tail -20` → tous passés, noms présents.

**Contraintes (recopiées).** GC1, GC2 (`nice -n 19`, `suite-vm.cjs` pour une suite complète), GC3 tests rouges d'abord, aucun seuil touché, aucun test désactivé, GC5 (`git add` un par un, message anglais + `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, push sans `--force`), GC9 aucun réglage à l'écran, GC10, GC12.

**Interdits.** Ne pas toucher `sketch.ts` ni `webgl2.ts` ; ne jamais remplacer `ctx.fill()` du chemin sans dégradé (appels d'avant à l'identique).

**Terminé quand.** 6 tests verts ; `src/engine/render/canvas2d.test.ts` entier vert.

**Étapes.**
- [ ] 1. `FakeCtx` étendu ; tests rouges.
- [ ] 2. `paintGradient` et branche de `paintShape` :
  ```ts
  export function paintGradient(ctx: CanvasRenderingContext2D, g: Gradient, frame: Matrix): boolean {
    const im = invertMatrix(g.m);
    if (im === null || invertMatrix(frame) === null) return false;
    if (g.kind === "linear" && g.x0 === g.x1 && g.y0 === g.y1) return false;
    const cs = ([[0, 0], [1, 0], [0, 1], [1, 1]] as const).map(([u, v]) => applyMatrix(im, u, v));
    const xs = cs.map((c) => c[0]), ys = cs.map((c) => c[1]);
    const t = composeMatrix(frame, g.m);
    ctx.save();
    ctx.clip();
    ctx.transform(t[0], t[1], t[2], t[3], t[4], t[5]);
    const grad = g.kind === "linear" ? ctx.createLinearGradient(g.x0, g.y0, g.x1, g.y1) : ctx.createRadialGradient(g.x0, g.y0, g.r0, g.x1, g.y1, g.r1);
    for (const s of g.stops) grad.addColorStop(s.offset, s.color);
    ctx.fillStyle = grad;
    const x0 = Math.min(...xs), y0 = Math.min(...ys);
    ctx.fillRect(x0, y0, Math.max(...xs) - x0, Math.max(...ys) - y0);
    ctx.restore();
    return true;
  }
  ```
  dans `paintShape` : `if (s.fill !== null && isFillable(s)) { const g = s.gradient === undefined ? null : decodeGradient(s.gradient); if (g === null || !paintGradient(ctx, g, gradientFrame(s))) { ctx.fillStyle = s.fill; ctx.fill(); } }`.
- [ ] 3. `ShapePreview.gradient?: GradientRaw` ; `canvas2d.ts:883` : `...(s.gradient ? { gradient: s.gradient } : {})` ; `line-edit.ts:188` : `...(isClosedShape(v.shape) && v.shape.gradient ? { gradient: v.shape.gradient } : {})`.
- [ ] 4. Tests verts.
- [ ] 5. Commit `feat(oh68): canvas gradient fill`, push.

### Tâche T7 — Export PDF du dégradé (enregistreur + krilla)

**Objectif.** D24, DA7 : l'enregistreur imite `createLinearGradient` / `createRadialGradient` ; code d'opération 9 « remplissage
dégradé » ; `pdf.rs` l'écrit en dégradé PDF natif (krilla 0.8.2). Module `formats` seul touché côté Rust ; plafond inchangé.

**Fichiers.** `apps/web/src/engine/render/record-ctx.ts:7` (`OP.gradient = 9`), `:111-125` (`State.grad`), `:166-170` (`fillStyle`), `:200-210` (`fill`) ; `record-ctx.test.ts` ;
`crates/roomboard-formats/src/pdf.rs:68-115` (`Op::Gradient`), `:194` (`count(9)`), `:200-284` (lecture), `:328-470` (`draw`), tests `:543-777`.

**Interfaces.**
- Contrat du flux (les deux côtés, identique) : `9, m×6, kind (0 linéaire, 1 radial), x0, y0, r0, x1, y1, r1, n (2..32), (offset, r, g, b, a)×n, pair-impair (0|1), chemin`
  (alpha de chaque arrêt déjà multiplié par `globalAlpha` ; chemin = forme de `RecordingPath.encode()`).
- Produit (TS) : `export type RecordedStop = [number, number, number, number, number];` (offset, r, g, b, a) et `export class RecordingGradient { constructor(kind: 0 | 1, geo: readonly [number, number, number, number, number, number], color: (c: string) => string); addColorStop(offset: number, color: string): void; readonly stops: RecordedStop[] }` (tuples : `noUncheckedIndexedAccess`, `apps/web/tsconfig.json:8`) ; méthodes `createLinearGradient`, `createRadialGradient` de `RecordingContext2D`.
- Produit (Rust) : `Op::Gradient { m: [f32; 6], radial: bool, geo: [f32; 6], stops: Vec<(f32, Rgba)>, even_odd: bool, path: Vec<Seg> }`.
- Flux témoin G2 (joué des deux côtés) : `[1, 100, 100, 9, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 100, 0, 0, 2, 0, 255, 0, 0, 1, 1, 0, 0, 255, 1, 0, 5, 0, 0, 0, 1, 100, 0, 1, 100, 100, 1, 0, 100, 3]`.
- Réutilise : `apps/web/src/engine/render/record-ctx.ts:7` — table `OP`, `RecordingPath`, `rgbaOf` (étendre).
- Réutilise : `crates/roomboard-formats/src/pdf.rs:193` — `parse`, `Reader::{m, path}`, `build`, `rule`, `opacity` (étendre).

**Patron à ne pas reprendre.** Réutiliser `OP.fill` avec la couleur du milieu : l'export perdrait le dégradé. Ne pas non plus
transformer le chemin à l'avance (`build(path, Some(m))`) : la matrice est poussée (`push_transform`), comme `Op::Fill` (`pdf.rs:388-400`).

**Test et commande bornée.** TS : `record-ctx.test.ts` : `G2 : rect 100 × 100 rempli d'un linéaire rouge → bleu = flux témoin G2` ;
`G2 : globalAlpha 0,5 multiplie l'alpha des arrêts ; fillStyle couleur ensuite : retour à OP.fill`.
`cd apps/web && nice -n 19 npx vitest run src/engine/render/record-ctx.test.ts 2>&1 | tail -20`.
Rust : `golden_stream_g2_parses_to_one_gradient_fill`, `gradient_fill_writes_axial_and_radial_shadings` (`write_pages_with` sous `compress_content_streams: false` ; `has(&pdf, "/ShadingType 2")` pour le linéaire, `"/ShadingType 3"` pour le radial), `bad_gradient_streams_are_bad_list` (n = 1, n = 33).
`nice -n 19 cargo test -p roomboard-formats gradient 2>&1 | tail -20` → `test result: ok. N passed`, N ≥ 3.
Taille du module formats après `nice -n 19 cargo build -p roomboard-formats-wasm --target wasm32-unknown-unknown --release` + `wasm-bindgen` + `wasm-opt -Oz` (patron GC11 pour `roomboard_formats_wasm`) : notée, plafond 3 145 728 o.

**Contraintes (recopiées).** GC1 travail séquentiel dans le clone `/home/adminjd/.cache/tmp/oh68-clone`, aucun worktree par tâche. GC2 `export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH; export CARGO_BUILD_JOBS=2`, tout en `nice -n 19`, `CARGO_TARGET_DIR` jamais fixé, suite complète par `node ~/.claude/scripts/vm/suite-vm.cjs -- <commande>` (un test isolé s'en passe), aucun `tauri build`. GC3 tests rouges d'abord ; aucun seuil ni délai relevé, aucun test désactivé, aucun plafond Wasm touché, pas d'`opt-level = "z"`. GC5 `git add` fichier par fichier, jamais `-A`, `.` ni `commit -a` ; message en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; `git push origin feat/oh68-pdf-degrades` après la tâche, sans `--force`. GC10 commandes bornées (`… 2>&1 | tail -20`), motif d'échec `FAIL `, `error[`, `test result: FAILED`, code non nul. GC12 une ligne `Réutilisation : appelé <module>` ou `Réutilisation : écart — <pourquoi>` par ligne `Réutilise :`. Précisions de la tâche : GC1, GC2 (PATH, `CARGO_BUILD_JOBS=2`, `nice -n 19`, `CARGO_TARGET_DIR` jamais fixé, `suite-vm.cjs`, aucun `tauri build`), GC3 (rouge d'abord, aucun plafond touché, pas d'`opt-level = "z"`), GC4 (en fin : `main` du jour intégré d'abord — `git -C /home/adminjd/.cache/tmp/oh68-clone fetch origin main && git -C /home/adminjd/.cache/tmp/oh68-clone merge --no-edit origin/main` — puis `bash ~/.cache/tmp/oh68-mesure/wasm.sh 2>&1 | tail -1` : le module principal ne doit pas bouger ; marge < 40 960 o : arrêt), GC5, GC10, GC12.

**Interdits.** Ne pas toucher `pdf-overlay-vector.ts` ni `apps/cli/src/pdf-node.ts` (ils passent par l'enregistreur) ; tests à garder verts : `pdf-overlay-vector.test.ts`, `apps/cli/src/pdf-node.test.ts`.

**Terminé quand.** Tests TS et Rust verts ; tailles des deux modules notées au rapport.

**Étapes.**
- [ ] 1. Tests rouges TS et Rust (G2).
- [ ] 2. TS : `State.grad: RecordingGradient | null` (initial `null`, copié par `save`) ; `set fillStyle(v: string | RecordingGradient)` : gradient → `st.grad = v`, sinon `st.grad = null` puis couleur ;
  `fill()` : si `st.grad !== null` → `this.ops.push(OP.gradient, ...this.st.m, g.kind, ...g.geo, g.stops.length, ...g.stops.flatMap(([o, r, gg, b, a]) => [o, r, gg, b, a * this.st.alpha]), rule === "evenodd" ? 1 : 0, ...path.encode()); this.count(); return;`.
- [ ] 3. Rust : lecture du code 9 (`n = r.count(32)?`, `n < 2` → `bad`) ; `draw` :
  ```rust
  Op::Gradient { m, radial, geo, stops, even_odd, path } => {
      if let Some(path) = build(path, None) {
          let stops: Vec<Stop> = stops.iter().map(|(o, c)| Stop {
              offset: NormalizedF32::new(o.clamp(0.0, 1.0)).unwrap_or(NormalizedF32::ZERO),
              color: rgb::Color::new(c.r, c.g, c.b).into(),
              opacity: opacity(c.a),
          }).collect();
          let paint: krilla::paint::Paint = if *radial {
              RadialGradient { fx: geo[0], fy: geo[1], fr: geo[2], cx: geo[3], cy: geo[4], cr: geo[5], transform: Transform::identity(), spread_method: SpreadMethod::Pad, stops, anti_alias: false }.into()
          } else {
              LinearGradient { x1: geo[0], y1: geo[1], x2: geo[3], y2: geo[4], transform: Transform::identity(), spread_method: SpreadMethod::Pad, stops, anti_alias: false }.into()
          };
          s.push_transform(&tf(m));
          s.set_stroke(None);
          s.set_fill(Some(Fill { paint, opacity: NormalizedF32::ONE, rule: rule(*even_odd) }));
          s.draw_path(&path);
          s.pop();
      }
  }
  ```
  (`use krilla::paint::{LinearGradient, RadialGradient, SpreadMethod, Stop};`).
- [ ] 4. Tests verts ; `nice -n 19 cargo clippy --workspace --all-targets -- -D warnings 2>&1 | tail -5` sans `error` ; tailles.
- [ ] 5. Commit `feat(oh68): vector PDF export of gradients`, push.

### Tâche T8 — Extraction : pile de détourage et peintures

**Objectif.** `extractPdfPage` garde la pile de détourage (`W`, `W*` → chemins aplatis à 0,25 unité de page), la peinture courante
(motif de dégradé, motif pavé), lit `shadingFill` (D1a), la matrice du motif depuis le repère de base du flux parent (D21), et note
l'indice d'opération de chaque peinture (pour T17, T18). Rien n'est encore converti autrement (T10).

**Fichiers.** `apps/web/src/platform/pdf-objects.ts:24-30` (types), `:189-218` (`flatten`), `:323-330` (`Graphic`), `:332-567` (boucle) ; tests
`pdf-objects.test.ts` ; helpers `pdf-tables.test.ts:32`, `pdf-board.test.ts:26` (ajout `clipPaths: []`).

**Interfaces.**
- Consomme : T3 `Gradient`, `reduceStops`, `colorAt`, `GRADIENT_STOPS_MAX` ; `PAGE_WIDTH` de `core/api`.
- Produit :
  ```ts
  export interface PdfClip { readonly subpaths: readonly PdfSubpath[]; readonly rings: readonly (readonly number[])[]; readonly evenOdd: boolean; readonly box: readonly [number, number, number, number] }
  // PdfPath : + readonly op: number; readonly gradient?: Gradient; readonly pattern?: true; readonly clip?: readonly number[];
  // PdfImage : + readonly op: number; readonly clip?: readonly number[];
  // PdfPageObjects : + readonly clipPaths: readonly PdfClip[];   (clips et unsupported gardés)
  export function gradientOfIr(ir: unknown, m: Matrix): Gradient | null;
  export function paintCodes(ops: PdfjsOps): PdfPaintCodes; // { path: number; paints: readonly number[]; pathPaints: readonly number[] }
  ```
  `Gradient.m` : espace du dégradé → page (points PDF, haut-gauche) ; `clip` = indices dans `clipPaths`, extérieur d'abord ; `op` = indice dans `fnArray`.
- Réutilise : `apps/web/src/platform/pdf-objects.ts:197` — `flatten(sub)` (étendre d'un `tol` facultatif ; sans lui : 8 pas, appels d'avant inchangés).
- Réutilise : `apps/web/src/platform/pdf-objects.ts:222` — `classify(sub)` ; `:102` `subpathsOf` ; `:247` `objectOf(page, id)`.

**Patron à ne pas reprendre.** Composer la matrice du motif avec le CTM courant (comme `toPage()` d'un `shadingFill`) : faux pour
`setFillColorN` (ISO 32000-1 § 8.7.3, D21) ; la bonne base est le CTM au début de la forme XObject (`paintFormXObjectBegin`), identité sur la page.
Chemin de référence : `handleColorN` (`node_modules/.pnpm/pdfjs-dist@6.5.438/node_modules/pdfjs-dist/build/pdf.worker.mjs:35266-35300`).
Autre piège : pdf.js 6 émet `clip` **puis** `constructPath(endPath, chemin)` : le détourage est le chemin de la peinture **suivante**.

**Test et commande bornée.** `pdf-objects.test.ts`, tests `OH68 …` sur `pdfDegrades` (T1) et pages brutes (`rawPage`, `:44-50`) :
1. `OH68 p1 : rectangle à motif de dégradé : gradient linéaire, m en repère page, couleurs #ff0000 → #0000ff, fill = couleur du milieu`.
2. `OH68 p1 : sh radial sous un cercle : un chemin dont les sous-chemins sont le cercle (ellipse), gradient radial`.
3. `OH68 p2 : motif pavé : pattern: true, fill = #ff8800 (première couleur du motif)`.
4. `OH68 p3 : image : clip = [0], clipPaths[0] un anneau fermé, boîte du cercle ; clips === 1 gardé`.
5. `OH68 p4 : W* : evenOdd vrai, deux anneaux`.
6. `OH68 D21 : motif de dégradé dans une forme XObject : matrice composée avec la base de la forme`.
7. `OH68 : save / restore rendent la pile ; op = indice de l'opération dans fnArray`.
8. `OH68 : arrêts « transparent » et non hexadécimaux retirés ; plus de 32 arrêts réduits`.
Le test existant `opérateurs : clip compté …` (`:173`) reste vert tel quel.
`cd apps/web && nice -n 19 npx vitest run src/platform/pdf-objects.test.ts 2>&1 | tail -20` → tous passés ; puis `src/platform/pdf-board.test.ts src/platform/pdf-tables.test.ts` verts.

**Contraintes (recopiées).** GC1 travail séquentiel dans le clone `/home/adminjd/.cache/tmp/oh68-clone`, aucun worktree par tâche. GC2 `export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH; export CARGO_BUILD_JOBS=2`, tout en `nice -n 19`, `CARGO_TARGET_DIR` jamais fixé, suite complète par `node ~/.claude/scripts/vm/suite-vm.cjs -- <commande>` (un test isolé s'en passe), aucun `tauri build`. GC3 tests rouges d'abord ; aucun seuil ni délai relevé, aucun test désactivé, aucun plafond Wasm touché, pas d'`opt-level = "z"`. GC5 `git add` fichier par fichier, jamais `-A`, `.` ni `commit -a` ; message en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; `git push origin feat/oh68-pdf-degrades` après la tâche, sans `--force`. GC10 commandes bornées (`… 2>&1 | tail -20`), motif d'échec `FAIL `, `error[`, `test result: FAILED`, code non nul. GC12 une ligne `Réutilisation : appelé <module>` ou `Réutilisation : écart — <pourquoi>` par ligne `Réutilise :`. GC8 aucun fichier téléchargé dans le dépôt ; corpus et mesures hors dépôt (`~/.cache/tmp/oh68-*`), sauf petits PDF de test fabriqués par code. Précisions de la tâche : GC1, GC2 (`nice -n 19`, `suite-vm.cjs`), GC3 rouge d'abord, aucun seuil ni délai (`IMAGE_WAIT_MS` inchangé), GC5, GC8 (PDF de test fabriqués par code seulement), GC10, GC12.

**Interdits.** `PDF_OBJECTS_OPTIONS` inchangé (D6 d'OG99) ; aucun rendu dans le Worker.

**Terminé quand.** 8 tests verts, suites `pdf-objects`, `pdf-board`, `pdf-tables` vertes.

**Étapes.**
- [ ] 1. Tests rouges.
- [ ] 2. `flatten(sub, tol?)` : pas par courbe `n = tol === undefined ? CURVE_STEPS : Math.min(256, Math.max(1, Math.ceil(Math.sqrt((0.75 * M) / tol))))`, M = max des deux secondes différences des points de contrôle (cubique ; quadratique : `Math.sqrt(M / (4 * tol))`).
- [ ] 3. `Graphic` : `clip: readonly number[]`, `paint: { kind: "gradient"; g: Gradient } | { kind: "pattern"; color: string } | null`, `base: Matrix` ; initial `clip: [], paint: null, base: IDENTITY`.
  `formBegin` : après la composition, `g.base = g.ctm`. `fillRGB` : `g.paint = null`. `pendingClip: boolean | null` : `clip` → `false`, `eoClip` → `true` (et `clips++` gardé).
  `O.path` : `paintPath(a, k)` puis, si `pendingClip !== null`, `addClip(a, pendingClip)` et `pendingClip = null`. `clipTol = 0.25 * vp.width / PAGE_WIDTH`.
  ```ts
  const addClip = (a: readonly unknown[], evenOdd: boolean): void => {
    const raw = a[1];
    const flat = (Array.isArray(raw) ? raw[0] : raw) as ArrayLike<number> | null | undefined;
    if (flat === null || flat === undefined || typeof flat.length !== "number") return;
    const subs = subpathsOf(flat, toPage(), true);
    if (subs.length === 0) return;
    const rings = subs.map((s) => { const r = flatten(s, clipTol); const n = r.length; return n >= 4 && Math.hypot(r[0]! - r[n - 2]!, r[1]! - r[n - 1]!) < 0.01 ? r.slice(0, -2) : r; });
    clipPaths.push({ subpaths: subs.map(classify), rings, evenOdd, box: boxOf(rings.flat()) });
    g.clip = [...g.clip, clipPaths.length - 1];
  };
  ```
- [ ] 4. `gradientOfIr(ir, m)` : `["RadialAxial", "axial" | "radial", bbox, colorStops, p0, p1, r0, r1]` → `Gradient` (arrêts `[t, "#rrggbb"]` seuls, offsets bornés à [0, 1] et rendus croissants, un seul arrêt doublé, aucun → null, puis `reduceStops`) ; `"Mesh"` ou autre → null.
  `fillN` : `a[0] === "Shading"` → `ir = await objectOf(page, a[1])`, `grad = gradientOfIr(ir, then(then(matrixOf(a[2]) ?? IDENTITY, g.base), VT))` → `g.paint = { kind: "gradient", g: grad }`, `g.fill = colorAt(grad, 0.5)` ; null → `g.paint = { kind: "pattern", color: g.fill }` ;
  `a[0] === "TilingPattern"` → couleur `a[1]` si hexadécimale, sinon premier `setFillRGBColor` de `a[2].fnArray/argsArray`, sinon `#808080` ; `g.paint = { kind: "pattern", color }`, `g.fill = color`. `count("pattern")` gardé.
  `strokeN` (`setStrokeColorN`) : `g.stroke` = couleur du milieu ou du motif (D20).
  `shading` : `count("shading")` gardé ; `grad = gradientOfIr(await objectOf(page, a[0]), toPage())` ; sous-chemins = `clipPaths[g.clip.at(-1)].subpaths` ou rectangle de la page ; `paths.push({ op: k, order: order++, subpaths, fill: colorAt(grad, .5), stroke: null, width: 0, fillAlpha: g.fa, strokeAlpha: g.sa, gradient: grad, ...(g.clip.length ? { clip: g.clip } : {}) })` ; IR `"Mesh"` : même chemin avec `pattern: true` et `fill: "#808080"` au lieu du dégradé.
  `paintPath` : `op: k` ; si `doFill && g.paint?.kind === "gradient"` → `gradient: g.paint.g` ; `kind === "pattern"` → `pattern: true` ; `clip` si pile non vide. `addImage` : `op: k`, `clip`.
- [ ] 5. `paintCodes(ops)` : `path` = `constructPath`, `pathPaints` = codes de `FILL ∪ STROKE`, `paints` = images, masques, `shadingFill`, `showText`, `showSpacedText`, `nextLineShowText`, `nextLineSetSpacingShowText`, `paintSolidColorImageMask`.
- [ ] 6. Helpers de tests (`clipPaths: []`) ; tests verts.
- [ ] 7. Commit `feat(oh68): PDF extraction keeps clips, gradient paints and operator indices`, push.

### Tâche T9 — Flux code 16 et pose du dégradé

**Objectif.** D26 : code 16 = suffixe dégradé d'une forme (code 3) ou d'un polygone (code 11), page seulement (`board.rs` ne le
voit jamais). D27 : pose `AddShape` (ou `placePolygon`) puis `SetStyle { fill: couleur à 0,5, gradient }`, le dégradé ramené au carré
unité de la forme posée ; refus du cœur : forme en couleur unie, comptée illisible.

**Fichiers.** `apps/web/src/platform/board-list.ts:17` (`BOARD_GRADIENT_OP = 16`), `:55-65` (`BoardObject.gradient?`), `:162-185` (`Cursor.shape/polygon`), `:451-520` (encodeur), doc `:350-355` ;
`board-list.test.ts` ; `apps/web/src/app/board-io.ts:446-458` (cas `shape`), `:304-330` (`placePolygon`) ; `board-io.test.ts`.

**Interfaces.**
- Consomme : T3 `Gradient`, `colorAt`, `toUnit`, `encodeGradient`, `gradientFrame` ; T5 `SetStyle.patch.gradient`.
- Produit : `export const BOARD_GRADIENT_OP = 16;` ; `BoardObject` `shape` et `polygon` : `readonly gradient?: Gradient` (repère : coordonnées du flux, `m` vers le tableau) ;
  suffixe `16, kind 0|1, m×6, x0, y0, r0, x1, y1, r1, n (2..32), (offset, r, g, b)×n`, écrit après le remplissage.
- Produit : `function applyGradient(ctx: Ctx, id: string, g: Gradient): void` dans `board-io.ts`.
- Réutilise : `apps/web/src/platform/board-list.ts:46` — patron `BOARD_TABLE_OP` (code page seulement) ; `Cursor.take`, `rgb`, `mat`.
- Réutilise : `apps/web/src/app/board-io.ts:121` — `placed(ctx, cmd, m)` ; `:304` `placePolygon(ctx, o)` ; `:101` `run(ctx, cmd)` (refus compté).

**Test et commande bornée.** `board-list.test.ts` : `code 16 : forme et polygone à dégradé : aller-retour exact (f32)` ;
`code 16 : n = 1 ou 33 : « liste de tableau invalide »` ; `code 16 : flux sans suffixe inchangé (octets identiques à avant)`.
`board-io.test.ts` : `OH68 pose : rect à dégradé : SetStyle posé, vue gradient au carré unité, fill = couleur à 0,5` ;
`OH68 pose : polygone à dégradé : repère = boîte des sommets` ; `OH68 pose : forme refusée au SetStyle (dégradé de 33 arrêts, que `toUnit` ne réduit pas) : forme gardée en couleur unie, 1 illisible`.
`cd apps/web && nice -n 19 npx vitest run src/platform/board-list.test.ts src/app/board-io.test.ts 2>&1 | tail -20`.

**Contraintes (recopiées).** GC1 travail séquentiel dans le clone `/home/adminjd/.cache/tmp/oh68-clone`, aucun worktree par tâche. GC2 `export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH; export CARGO_BUILD_JOBS=2`, tout en `nice -n 19`, `CARGO_TARGET_DIR` jamais fixé, suite complète par `node ~/.claude/scripts/vm/suite-vm.cjs -- <commande>` (un test isolé s'en passe), aucun `tauri build`. GC3 tests rouges d'abord ; aucun seuil ni délai relevé, aucun test désactivé, aucun plafond Wasm touché, pas d'`opt-level = "z"`. GC5 `git add` fichier par fichier, jamais `-A`, `.` ni `commit -a` ; message en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; `git push origin feat/oh68-pdf-degrades` après la tâche, sans `--force`. GC10 commandes bornées (`… 2>&1 | tail -20`), motif d'échec `FAIL `, `error[`, `test result: FAILED`, code non nul. GC12 une ligne `Réutilisation : appelé <module>` ou `Réutilisation : écart — <pourquoi>` par ligne `Réutilise :`. GC6 parité Rust / TS / `fake-core.ts`, lecture tolérante des anciens fichiers, empreinte S6 (`zone-s6-banc.test.ts`) inchangée. Précisions de la tâche : GC1, GC2, GC3 (rouge d'abord ; aucun seuil touché), GC5, GC6 parité (la pose passe par `fakeCore` dans les tests et par le vrai cœur dans l'essai T19), GC10, GC12.

**Interdits.** Le module `formats` (Rust) ne lit ni n'écrit 16 ; l'export (`objectOf`) n'émet jamais 16 (D25, T16).

**Terminé quand.** 6 tests verts ; suites `board-list`, `board-io` vertes.

**Étapes.**
- [ ] 1. Tests rouges.
- [ ] 2. Encodeur : en fin d'objet (forme : après `fill(o.fill)` ; polygone : après les sommets) : `if (o.gradient !== undefined) gradient(o.gradient);` où
  `const gradient = (g: Gradient): void => { ops.push(BOARD_GRADIENT_OP, g.kind === "radial" ? 1 : 0, ...g.m, g.x0, g.y0, g.r0, g.x1, g.y1, g.r1, g.stops.length); for (const s of g.stops) { ops.push(s.offset); rgb(s.color); } };`.
- [ ] 3. Décodeur : en fin de `shape()` et de `polygon()` : `const gradient = this.take(BOARD_GRADIENT_OP) ? this.gradient() : undefined;` ; `gradient()` lit dans l'ordre ci-dessus (`int(1)`, `mat()`, six `num()`, `n = int(32)`, `n < 2` → `bad`, arrêts `num()` + `rgb()`).
- [ ] 4. Pose :
  ```ts
  function applyGradient(ctx: Ctx, id: string, g: Gradient): void {
    const el = ctx.draft.element(id);
    if (el?.kind !== "shape") return;
    const unit = toUnit(g, composeMatrix(el.transform, gradientFrame(el.shape)));
    if (unit === null) { ctx.notes.skipped++; return; }
    run(ctx, { type: "SetStyle", ids: [id], patch: { fill: colorAt(g, 0.5), gradient: encodeGradient(unit) } });
  }
  ```
  appelée après `placed(…)` du cas `shape` (premier id) et après `placePolygon` (id rendu) quand `o.gradient !== undefined`.
- [ ] 5. Tests verts ; commit `feat(oh68): board list gradient suffix and gradient pose`, push.

### Tâche T10 — Dégradés natifs vers la page (formes, groupes, fond SVG)

**Objectif.** `pdfPageToBoard` : un chemin à dégradé devient une forme (rect, ellipse, polygone) à dégradé ; plusieurs contours disjoints :
un groupe, le dégradé gardé en repère du tableau pour chacun (D15c) ; un contour dans un autre : laissé tel quel (T17 le prend).
D9 : dégradé couvrant ≥ 98 % de la page → fond image SVG (`backdrop`), couleur de fond = dernière couleur, un seul par page (Review Focus 5).
D28 : un chemin à dégradé ou à motif n'entre ni dans un tableau, ni dans une flèche, ni dans `fullPageColor`.

**Fichiers.** `apps/web/src/platform/pdf-board.ts:60-125` (`arrowTips`, `fullPageColor`, `subpathObjects`), `:290-345` (`pdfPageToBoard`, `PdfBoardPage.svgs`) ; `pdf-board.test.ts` ;
`apps/web/src/platform/pdf-tables.ts:149` (garde) ; `apps/web/src/platform/pdf-objects-reader.ts:129-137` (SVG dans `images`) ; `apps/web/src/app/pdf-editable.ts:148` (type MIME par extension) ; `pdf-editable.test.ts`.

**Interfaces.**
- Consomme : T8 `PdfPath.gradient`, `PdfPath.pattern` ; T9 `BoardObject.gradient`, `BOARD_GRADIENT_OP` ; T3 `gradientSvg`, `toUnit`, `colorAt`.
- Produit : `PdfBoardPage.svgs: readonly PdfBoardImage[]` (chemins `images/p<n>-fond.svg`) ; `function hasHole(subs: readonly PdfSubpath[]): boolean` (un contour dont tous les sommets sont dans un autre).
- Réutilise : `apps/web/src/platform/pdf-board.ts:98` — `fullPageColor` (garde ajoutée) ; `:111` `subpathObjects` (paramètre `gradient: Gradient | null`).
- Réutilise : `apps/web/src/instruments/model.ts:188` — `insidePoly(pts, x, y)` (test de trou).
- Réutilise : `apps/web/src/app/board-io.ts:175` — `placeBackdrop` (code 13, appelé par `buildBoardDocument`, inchangé).

**Test et commande bornée.** `pdf-board.test.ts` (fabrique `page()` de `:26`) :
1. `OH68 : rect à dégradé → shape rect avec gradient en repère tableau (m = échelle ∘ m PDF)`.
2. `OH68 : ellipse à dégradé radial → shape ellipse, fill = couleur à 0,5`.
3. `OH68 D15c : deux contours disjoints → groupe de deux formes, même gradient`.
4. `OH68 D15c : contour à trou → objets d'avant, sans gradient (T17)`.
5. `OH68 D9 : rectangle pleine page à dégradé → backdrop images/p1-fond.svg, background = dernière couleur, aucune forme, svgs[0] commence par <svg`.
6. `OH68 Review Focus 5 : deux dégradés pleine page → un seul backdrop, le second en forme`.
7. `OH68 D28 : triangle à dégradé près du bout d'un trait : pas absorbé en flèche ; rect à motif pleine page : pas de fond plein`.
`pdf-tables.test.ts` : `OH68 D28 : rectangles à dégradé alignés en grille : aucun tableau`.
`pdf-editable.test.ts` : `OH68 D9 : part avec images/p1-fond.svg : fond image de la page posé (asset image/svg+xml)`.
`cd apps/web && nice -n 19 npx vitest run src/platform/pdf-board.test.ts src/platform/pdf-tables.test.ts src/app/pdf-editable.test.ts 2>&1 | tail -20`. Garder verts : `src/platform/pdf-objects-reader.test.ts`.

**Contraintes (recopiées).** GC1 travail séquentiel dans le clone `/home/adminjd/.cache/tmp/oh68-clone`, aucun worktree par tâche. GC2 `export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH; export CARGO_BUILD_JOBS=2`, tout en `nice -n 19`, `CARGO_TARGET_DIR` jamais fixé, suite complète par `node ~/.claude/scripts/vm/suite-vm.cjs -- <commande>` (un test isolé s'en passe), aucun `tauri build`. GC3 tests rouges d'abord ; aucun seuil ni délai relevé, aucun test désactivé, aucun plafond Wasm touché, pas d'`opt-level = "z"`. GC5 `git add` fichier par fichier, jamais `-A`, `.` ni `commit -a` ; message en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; `git push origin feat/oh68-pdf-degrades` après la tâche, sans `--force`. GC10 commandes bornées (`… 2>&1 | tail -20`), motif d'échec `FAIL `, `error[`, `test result: FAILED`, code non nul. GC12 une ligne `Réutilisation : appelé <module>` ou `Réutilisation : écart — <pourquoi>` par ligne `Réutilise :`. GC8 aucun fichier téléchargé dans le dépôt ; corpus et mesures hors dépôt (`~/.cache/tmp/oh68-*`), sauf petits PDF de test fabriqués par code. Précisions de la tâche : GC1, GC2, GC3, GC5, GC8, GC10, GC12.

**Interdits.** Aucun rendu dans le Worker ; `PDF_OBJECTS_OPTIONS` inchangé ; le motif (`pattern`) reste converti comme aujourd'hui (couleur unie : déjà la forme de remplacement de D19).

**Terminé quand.** 9 tests verts ; suites citées vertes.

**Étapes.**
- [ ] 1. Tests rouges.
- [ ] 2. `arrowTips` : `if (sub?.kind !== "line" || q.stroke === null || q.gradient !== undefined) return;` et sauter `t.gradient !== undefined || t.pattern === true` ; `fullPageColor` : `if (q.gradient !== undefined || q.pattern === true) return null;` ;
  `pdf-tables.ts:150` : `if (q.gradient !== undefined || q.pattern === true) continue;` (avant `lonely`).
- [ ] 3. `subpathObjects(sub, fill, stroke, width, s, tip, gradient)` : `rect`/`ellipse` et le polygone rempli reçoivent `...(gradient ? { gradient } : {})` ; trait et ligne jamais.
- [ ] 4. Boucle de `pdfPageToBoard` : `const gb = q.gradient === undefined ? null : { ...q.gradient, m: composeMatrix([s, 0, 0, s, 0, 0], q.gradient.m) };`
  si `gb !== null && hasHole(q.subpaths)` → `gb = null` ; si `gb !== null` et le chemin est un `rect` seul couvrant 98 % de la page et `backdrop === undefined` :
  `const H = p.h * s; svgs.push({ path: \`images/p${index + 1}-fond.svg\`, bytes: new TextEncoder().encode(gradientSvg(toUnit(gb, [PAGE_WIDTH, 0, 0, H, 0, 0])!, PAGE_WIDTH, H)) }); background = gb.stops.at(-1)!.color; backdrop = chemin; continue;`.
  `page` porte `...(backdrop !== undefined ? { backdrop } : {})` ; le rendu `{ page, pixels, svgs, fonts, visibleChars }`.
- [ ] 5. `pdf-objects-reader.ts` : `images: [...r.images, ...board.svgs]`, tampons des SVG ajoutés au `transfer`. `pdf-editable.ts:148` : `type: im.path.endsWith(".svg") ? "image/svg+xml" : "image/png"`.
- [ ] 6. Tests verts ; commit `feat(oh68): native PDF gradients become gradient shapes and gradient backdrops`, push.

### Tâche T11 — Dégradés en bandes (`pdf-steps.ts`)

**Objectif.** D17, DA3 : ≥ 8 remplissages pleins sans trait sous un même détourage, couleurs qui varient pas à pas → un dégradé
linéaire (bandes qui avancent) ou radial (contours emboîtés), **vérifié** par échantillonnage (grille 32 × 32 dans le détourage :
écart moyen ≤ 6/255, max ≤ 24/255) ; échec : rien consommé. Forme = contour du détourage. Joué avant les tableaux.

**Fichiers.** Créer `apps/web/src/platform/pdf-steps.ts`, `pdf-steps.test.ts` ; modifier `apps/web/src/platform/pdf-board.ts:290-300` (appel avant `find(p)`), `pdf-board.test.ts`.

**Interfaces.**
- Consomme : T8 `PdfPath.clip`, `PdfPageObjects.clipPaths` ; T3 `Gradient`, `colorAt`, `reduceStops`.
- Produit :
  ```ts
  export const STEP_MIN = 8, STEP_GRID = 32, STEP_MEAN = 6, STEP_MAX = 24, STEP_JUMP = 32;
  export interface SteppedGradient { readonly order: number; readonly op: number; readonly clip: number; readonly gradient: Gradient; readonly paths: readonly number[] }
  export function findSteppedGradients(p: PdfPageObjects): { readonly gradients: readonly SteppedGradient[]; readonly consumed: ReadonlySet<number> };
  ```
- Réutilise : `apps/web/src/platform/pdf-tables.ts:556` — patron `findPdfTables` (module pur, rend ce qu'il consomme).
- Réutilise : `apps/web/src/instruments/model.ts:188` — `insidePoly` (échantillonnage et peinture du dessus).
- Réutilise : `apps/web/src/platform/board-list.ts:86` — `rgbOf`.

**Patron à ne pas reprendre.** Accepter un modèle sur la seule géométrie des bandes (centres, aires) : la vérification par
échantillonnage est la décision ; le modèle n'est qu'une proposition. Une bande qui déborde du détourage (LibreOffice, § 1 du cadrage) ne compte
que dans le détourage. Chemin de référence : `findPdfTables` (`pdf-tables.ts:556-579`) pour la forme du résultat.

**Test et commande bornée.** `pdf-steps.test.ts` (pages fabriquées en `PdfPageObjects` à la main, patron `pdf-tables.test.ts:20-33`) :
1. `D17 : 16 bandes verticales rouge → bleu sous un rect : un dégradé linéaire, 16 chemins consommés, colorAt(0,5) ≈ milieu`.
2. `D17 : 128 bandes qui débordent du détourage (LibreOffice) : reconnu, forme = contour du détourage`.
3. `D17 : 12 ellipses emboîtées blanc → vert : radial, centre au centre, m elliptique`.
4. `D17 : 7 bandes : rien` ; `D17 : couleurs qui sautent (écart > 32) : rien` ; `D17 : bandes à trait : rien`.
5. `D17 : modèle faux (bandes en damier) : vérification refusée, rien consommé`.
6. `D17 : deux groupes sous deux détourages : deux dégradés`.
`pdf-board.test.ts` : `OH68 D17 : page à bandes → une forme à dégradé à la place des bandes, à leur rang`.
`cd apps/web && nice -n 19 npx vitest run src/platform/pdf-steps.test.ts src/platform/pdf-board.test.ts 2>&1 | tail -20`.

**Contraintes (recopiées).** GC1 travail séquentiel dans le clone `/home/adminjd/.cache/tmp/oh68-clone`, aucun worktree par tâche. GC2 `export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH; export CARGO_BUILD_JOBS=2`, tout en `nice -n 19`, `CARGO_TARGET_DIR` jamais fixé, suite complète par `node ~/.claude/scripts/vm/suite-vm.cjs -- <commande>` (un test isolé s'en passe), aucun `tauri build`. GC3 tests rouges d'abord ; aucun seuil ni délai relevé, aucun test désactivé, aucun plafond Wasm touché, pas d'`opt-level = "z"`. GC5 `git add` fichier par fichier, jamais `-A`, `.` ni `commit -a` ; message en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; `git push origin feat/oh68-pdf-degrades` après la tâche, sans `--force`. GC10 commandes bornées (`… 2>&1 | tail -20`), motif d'échec `FAIL `, `error[`, `test result: FAILED`, code non nul. GC12 une ligne `Réutilisation : appelé <module>` ou `Réutilisation : écart — <pourquoi>` par ligne `Réutilise :`. Précisions de la tâche : GC1, GC2, GC3 (seuils D17 tels que le cadrage les donne, jamais relevés), GC5, GC10, GC12.

**Interdits.** Aucun seuil autre que ceux de D17 ; ne pas toucher `pdf-tables.ts`.

**Terminé quand.** 9 tests verts ; essai sur le corpus LibreOffice de T1 noté au rapport (`node scripts/essais/oh68-ops.mjs` + `roomboard state --pdf editable` : nombre de formes à `gradient` par PDF).

**Étapes.**
- [ ] 1. Tests rouges.
- [ ] 2. Groupes : chemins consécutifs `fill !== null && stroke === null && !gradient && !pattern`, même `clip` non vide (comparé en chaîne), écart de couleur entre voisins ≤ `STEP_JUMP`, pas toutes égales ; taille ≥ `STEP_MIN`.
- [ ] 3. Modèle : centres des bandes (moyenne des sommets de leurs sous-chemins coupés à la boîte du détourage) ; `|c_dernier − c_premier| > 1 % de la diagonale du détourage` → linéaire : direction `d`, projections des sommets du détourage sur `d` → [tmin, tmax], p0, p1 aux extrêmes, arrêts (projection du centre normalisée, couleur), triés, `reduceStops` ; sinon radial : centre = centre de la plus petite bande, demi-axes `hw`, `hh` de la boîte du détourage, `m = [hw, 0, 0, hh, cx, cy]`, `x0 = y0 = x1 = y1 = 0`, `r0 = 0`, `r1 = 1`, arrêts `t = sqrt(aire_i / (π·hw·hh))` (aire par la formule du lacet), triés, `reduceStops`.
- [ ] 4. Vérification : grille 32 × 32 dans la boîte du détourage ; point dans le détourage (`insidePoly` par anneau, pair-impair si `evenOdd`) ; vérité = couleur de la **dernière** bande du groupe qui contient le point ; modèle = `colorAt(g, t(point))` (linéaire : projection ; radial : rayon dans le repère `m⁻¹`) ; écart = max des trois canaux ; moyenne ≤ 6 et max ≤ 24 → reconnu.
- [ ] 5. `pdfPageToBoard` : `const steps = findSteppedGradients(p);` ; chemins consommés vidés de leurs sous-chemins (indices gardés, comme `found.subpaths`) ; pour chaque dégradé, un `PdfPath` synthétique `{ op, order, subpaths: clipPaths[clip].subpaths, fill: colorAt(g, .5), stroke: null, width: 0, fillAlpha: 1, strokeAlpha: 1, gradient: g }` ajouté à `paths` puis trié par `order` (la boucle de T10 le convertit).
- [ ] 6. Tests verts ; commit `feat(oh68): recognise stepped gradients from LibreOffice`, push.

### Tâche T12 — Cœur, pont et faux cœur du détourage d'image (`clip`)

**Objectif.** D10, D11, D12, DA6 : clé facultative `clip` d'une image (contours `Any::Array` d'`Any::Array` de f64, pixels source,
extérieur d'abord, pair-impair), écrite par `AddImage { clip }`, jamais touchée par `SetImageParams` ni « Rétablir l'original » ;
vue : `clipped: true` seulement ; contours par `fillRings(id)`. Aide `read_contours` sortie de `read_fill` (empreinte S6 inchangée). Budget D34 : ≤ 3 000 o.

**Fichiers.** Rust : `fill_element.rs:44-80` (`read_contours`, `valid_clip`, `read_clip`, `clip_from_flat`), `commands.rs:132-138` (`AddImage.clip`), `:979-985` (dispatch), `:1669-1700` (`cmd_add_image`), `:3786-3793` (aide de test),
`element.rs:119-140` (`ImageView.clipped`), `:740-765` (`read_image`), `query.rs:73-85` (`fill_rings`), tests d'`ImageView` littéraux (`image.rs:655`, `:665`, `:1286`, `document.rs:1302` : `..Default::default()` ou `clipped: false`),
toutes les constructions `Command::AddImage { … }` (`copy.rs`, `table_links.rs`, `document.rs`, `zone.rs`, `commands.rs`, `image.rs`, `media.rs`, `geometry.rs`, `model3d.rs`, `tests/compat_c6b.rs`, `tests/compat_c5.rs`, `tests/pot_image.rs`, `tests/baguette.rs`, `crates/roomboard-formats/tests/scenarios.rs` : `clip: None,`),
`crates/roomboard-wasm/src/lib.rs:876-888` (`add_image`), nouveau `tests/detourage.rs` ; TS : `api.ts:131` (`AddImage.clip?`), `:317` (`ImageData.clipped?`), doc `:527` (`fillRings`), `wasm-core.ts:265-275` (vue), `:681-685` (appel), `fake-core.ts:2182-2199`, `:2921-2924`, `:3219`, `:3387-3410`, contrat, `docs/essais/taille-wasm.md`.

**Interfaces.**
- Produit (Rust) :
  ```rust
  pub const MAX_CLIP_RINGS: usize = 256;
  pub const MAX_CLIP_VERTICES: usize = 4096;
  pub(crate) fn read_contours(out: Option<Out>) -> Option<Vec<Vec<f64>>>;   // boucle de read_fill, non vide
  pub fn valid_clip(rings: &[Vec<f64>]) -> bool;                            // 1..=256 anneaux, ≥ 3 sommets, pairs, finis, ≤ 4 096 sommets
  pub(crate) fn read_clip<T: ReadTxn>(txn: &T, e: &MapRef) -> Option<Vec<Vec<f64>>>; // image seulement, valid_clip
  pub fn clip_from_flat(flat: &[f64]) -> Vec<Vec<f64>>;                    // forme [n, x, y…] ; mal formé : anneau vide en fin (refusé)
  ```
  `Command::AddImage { …, clip: Option<Vec<Vec<f64>>> }` ; clip invalide → `CommandError::BadImage` ; `ImageView.clipped: bool` (`#[serde(skip_serializing_if = "std::ops::Not::not")]`).
- Produit (pont) : `add_image(…, matrix: &[f64], clip: &[f64])` (vide = aucun).
- Produit (TS) : `AddImage.clip?: readonly (readonly number[])[]` ; `ImageData.clipped?: true` ; appel `cmd.clip === undefined ? new Float64Array(0) : Float64Array.from(cmd.clip.flatMap((r) => [r.length / 2, ...r]))` ;
  faux cœur : `FakeElement.clip?: readonly (readonly number[])[]`, `validClip(v: unknown): v is number[][]` (miroir), `fillRings` rend aussi `clip` d'une image.
- Réutilise : `crates/roomboard-core/src/fill_element.rs:44` — `read_fill` (étendre : sa boucle devient `read_contours`).
- Réutilise : `crates/roomboard-core/src/query.rs:73` — `fill_rings(id)` (étendre aux images) ; `crates/roomboard-wasm/src/lib.rs:1819` inchangé.
- Réutilise : `crates/roomboard-core/src/commands.rs:132` — `AddImage` (étendre).
- Réutilise : `apps/web/src/core/fake-core.ts:2921` — `fillRings` (étendre).

**Patron à ne pas reprendre.** Ranger `clip` dans les réglages d'image (`ImageParams`, `image::read_params`) : `SetImageParams` réécrit
l'état complet (`api.ts:261`) et l'effacerait. `clip` est une clé à part, que `SetImageParams` et `restore` ne nomment jamais
(chemin de référence : `image.rs` `cmd_set_image_params`, liste `BAKED`, et `sourceAsset` lu à part dans `read_image`, `element.rs:762`).

**Test et commande bornée.** `crates/roomboard-core/tests/detourage.rs` :
1. `add_image_with_clip_writes_contours_and_view_says_clipped`.
2. `fill_rings_returns_image_clip_flat` (`[n, x, y…]` par anneau).
3. `bad_clip_is_bad_image` (anneau de 2 sommets, 257 anneaux, 4 097 sommets, NaN, `clip_from_flat([3.0, 0.0])`).
4. `set_image_params_and_restore_keep_clip`.
5. `unreadable_clip_reads_unclipped_and_is_kept` ; 6. `clip_reload_keeps_bytes` (patron `commands.rs:4158-4189`) ; 7. `copy_and_fragment_keep_clip`.
`nice -n 19 cargo test -p roomboard-core --test detourage 2>&1 | tail -20` → N ≥ 7 ; puis `nice -n 19 cargo test --workspace 2>&1 | tail -20` et `nice -n 19 cargo clippy --workspace --all-targets -- -D warnings 2>&1 | tail -5` sans `error`.
Contrat : `describe.each(factories)("contrat OH68 détourage : $name")` : `AddImage clip → image.clipped, fillRings = anneaux` ; `clip invalide → message BadImage, rien d'écrit` ;
`SetImageParams garde le détourage` ; `enregistrer, rouvrir : clipped gardé`. Le test d'ordre des arguments (`wasm-core.contract.test.ts:179-202`) attend `new Float64Array(0)` en fin d'`add_image`.
GC11 puis `cd apps/web && nice -n 19 npx vitest run src/core/wasm-core.contract.test.ts -t "détourage|AddImage" 2>&1 | tail -20`.
Garder verts : `apps/web/src/engine/zone-s6-banc.test.ts` (empreinte S6 identique), `src/engine/cell-sets.test.ts`, `src/engine/render/canvas2d.test.ts` (« C8 fill »).

**Contraintes (recopiées).** GC1 travail séquentiel dans le clone `/home/adminjd/.cache/tmp/oh68-clone`, aucun worktree par tâche. GC2 `export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH; export CARGO_BUILD_JOBS=2`, tout en `nice -n 19`, `CARGO_TARGET_DIR` jamais fixé, suite complète par `node ~/.claude/scripts/vm/suite-vm.cjs -- <commande>` (un test isolé s'en passe), aucun `tauri build`. GC3 tests rouges d'abord ; aucun seuil ni délai relevé, aucun test désactivé, aucun plafond Wasm touché, pas d'`opt-level = "z"`. GC5 `git add` fichier par fichier, jamais `-A`, `.` ni `commit -a` ; message en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; `git push origin feat/oh68-pdf-degrades` après la tâche, sans `--force`. GC10 commandes bornées (`… 2>&1 | tail -20`), motif d'échec `FAIL `, `error[`, `test result: FAILED`, code non nul. GC12 une ligne `Réutilisation : appelé <module>` ou `Réutilisation : écart — <pourquoi>` par ligne `Réutilise :`. GC6 parité Rust / TS / `fake-core.ts`, lecture tolérante des anciens fichiers, empreinte S6 (`zone-s6-banc.test.ts`) inchangée. Précisions de la tâche : GC1, GC2 (PATH, `CARGO_BUILD_JOBS=2`, `nice -n 19`, `CARGO_TARGET_DIR` jamais fixé, `suite-vm.cjs`, aucun `tauri build`), GC3 (rouge d'abord, aucun plafond touché, pas d'`opt-level = "z"`), GC4 (`main` du jour intégré d'abord : `git -C /home/adminjd/.cache/tmp/oh68-clone fetch origin main && git -C /home/adminjd/.cache/tmp/oh68-clone merge --no-edit origin/main`, conflit : arrêt ; puis `wasm.sh` ; hausse > 3 000 o contre T5 ou marge < 40 960 o : arrêt, « Arrêt D34 »), GC5, GC6 (parité, lecture tolérante, empreinte S6 inchangée), GC10, GC11, GC12.

**Interdits.** Aucun outil pour retirer le détourage (hors périmètre) ; `clip` jamais dans la vue (seul `clipped`, constat `document.rs:423`).

**Terminé quand.** Tests Rust, contrat et S6 verts ; hausse wasm.sh dans `taille-wasm.md` (`T12 : <o> (marge <o>)`).

**Étapes.**
- [ ] 1. Tests rouges Rust.
- [ ] 2. `fill_element.rs` :
  ```rust
  pub(crate) fn read_contours(out: Option<Out>) -> Option<Vec<Vec<f64>>> {
      let Some(Out::Any(Any::Array(items))) = out else { return None };
      let mut rings = Vec::with_capacity(items.len());
      for item in items.iter() {
          let Any::Array(values) = item else { return None };
          if values.len() < 6 || !values.len().is_multiple_of(2) { return None; }
          rings.push(values.iter().map(|v| any_f64(v).filter(|f| f.is_finite())).collect::<Option<Vec<f64>>>()?);
      }
      (!rings.is_empty()).then_some(rings)
  }
  pub fn valid_clip(rings: &[Vec<f64>]) -> bool {
      !rings.is_empty() && rings.len() <= MAX_CLIP_RINGS
          && rings.iter().all(|r| r.len() >= 6 && r.len().is_multiple_of(2) && r.iter().all(|v| v.is_finite()))
          && rings.iter().map(|r| r.len() / 2).sum::<usize>() <= MAX_CLIP_VERTICES
  }
  pub(crate) fn read_clip<T: ReadTxn>(txn: &T, e: &MapRef) -> Option<Vec<Vec<f64>>> {
      if out_string(e.get(txn, "kind"))? != "image" { return None; }
      read_contours(e.get(txn, "clip")).filter(|r| valid_clip(r))
  }
  pub fn clip_from_flat(flat: &[f64]) -> Vec<Vec<f64>> {
      let mut out = Vec::new();
      let mut k = 0;
      while k < flat.len() {
          let n = flat[k];
          if !(n.fract() == 0.0 && (3.0..=MAX_CLIP_VERTICES as f64).contains(&n)) || k + 1 + 2 * n as usize > flat.len() {
              out.push(Vec::new());
              break;
          }
          let len = 2 * n as usize;
          out.push(flat[k + 1..k + 1 + len].to_vec());
          k += 1 + len;
      }
      out
  }
  ```
  `read_fill` : `let rings = read_contours(e.get(txn, "contours"))?;` à la place de sa boucle (comportement identique).
- [ ] 3. `cmd_add_image(page, asset, size, m, clip: Option<&[Vec<f64>]>)` : après `valid_matrix`, `if clip.is_some_and(|c| !valid_clip(c)) { return Err(CommandError::BadImage); }` ;
  champ `("clip", In::Any(Any::Array(c.iter().map(|r| Any::Array(r.iter().map(|v| Any::from(*v)).collect::<Vec<_>>().into())).collect::<Vec<_>>().into())))` ajouté quand `Some`.
  `nice -n 19 cargo build --workspace --all-targets 2>&1 | grep -E "^error" -A5 | head -60` liste chaque construction d'`AddImage` : y ajouter `clip: None,`.
- [ ] 4. `read_image` : `clipped: crate::fill_element::read_clip(txn, e).is_some(),` ; `fill_rings` : `let rings = match read_fill(&txn, &found.element) { Some(f) => f.rings, None => read_clip(&txn, &found.element)? };`.
- [ ] 5. Pont : `clip: &[f64]` en fin ; `let clip = (!clip.is_empty()).then(|| clip_from_flat(clip));` passé à `AddImage`.
- [ ] 6. TS et faux cœur (`AddImage` : `if (cmd.clip !== undefined && !validClip(cmd.clip)) throw new Error(MESSAGES.badImage);` après la boîte ; élément `...(cmd.clip ? { clip: cmd.clip.map((r) => [...r]) } : {})` ; vue `image: { ...e.image, ...(e.clip ? { clipped: true } : {}) }` ;
  sauvegarde `image: { ...e.imageRaw, ...e.image, ...(e.clip ? { clip: e.clip } : {}) }` sans `clipped` ; chargement : `clip` lu par `validClip`, illisible gardé dans `imageRaw`).
- [ ] 7. Tests verts ; GC11 ; contrat ; S6 ; wasm.sh ; `taille-wasm.md`.
- [ ] 8. Commit `feat(oh68): image clip key in core, bridge and fake core`, push.

### Tâche T13 — Rendu du détourage d'image

**Objectif.** D23 : `paintImage` : après l'orientation et le rognage, `beginPath` + `traceRings` (pixels source, décalés du rognage) +
`clip("evenodd")`, puis `drawImage`. Anneaux en cache par id (lus une fois, invalidés comme `paths`). Repère du dessin = repère de l'enregistreur (export compris).

**Fichiers.** `apps/web/src/engine/render/canvas2d.ts:798-822` (`paintImage`), `:1092-1110` (`invalidate`), `fake-ctx.ts` (`clip(rule)` déjà en T6), `canvas2d.test.ts`.

**Interfaces.**
- Consomme : T12 `ImageData.clipped`, `fillRings(id)` d'une image.
- Produit : `private readonly clipRings = new Map<string, Float32Array | null>()` ; `private clipOf(id: string): Float32Array | null`.
- Réutilise : `apps/web/src/engine/render/canvas2d.ts:110` — `traceRings(p, flat)` sur `ctx`.
- Réutilise : `apps/web/src/engine/render/canvas2d.ts:794` — `paintImage` (étendre).

**Test et commande bornée.** `canvas2d.test.ts` bloc `Canvas2DRenderer — détourage (OH68, D23)` :
`OH68 détourage : image plate : beginPath, moveTo/lineTo des anneaux, clip evenodd, drawImage` ;
`OH68 détourage : image rognée [10, 20, …] : anneaux décalés de (−10, −20) sous la matrice d'orientation` ;
`OH68 détourage : anneaux lus une fois (deux dessins), relus après invalidate` ; `OH68 détourage : un rognage (Rogner) garde le détourage, contour décalé` (S4) ;
`record-ctx.test.ts` : `OH68 détourage : image rognée [10, 20, 50, 50] peinte dans RecordingContext2D : OP.clip pair-impair aux sommets décalés de (−10, −20), sous la matrice d'orientation` (S4, export identique à l'écran) ; le test « C8 fill » existant reste vert (aucun fill pour une image).
`cd apps/web && nice -n 19 npx vitest run src/engine/render/canvas2d.test.ts src/engine/render/record-ctx.test.ts 2>&1 | tail -20`.

**Contraintes (recopiées).** GC1 travail séquentiel dans le clone `/home/adminjd/.cache/tmp/oh68-clone`, aucun worktree par tâche. GC2 `export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH; export CARGO_BUILD_JOBS=2`, tout en `nice -n 19`, `CARGO_TARGET_DIR` jamais fixé, suite complète par `node ~/.claude/scripts/vm/suite-vm.cjs -- <commande>` (un test isolé s'en passe), aucun `tauri build`. GC3 tests rouges d'abord ; aucun seuil ni délai relevé, aucun test désactivé, aucun plafond Wasm touché, pas d'`opt-level = "z"`. GC5 `git add` fichier par fichier, jamais `-A`, `.` ni `commit -a` ; message en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; `git push origin feat/oh68-pdf-degrades` après la tâche, sans `--force`. GC10 commandes bornées (`… 2>&1 | tail -20`), motif d'échec `FAIL `, `error[`, `test result: FAILED`, code non nul. GC12 une ligne `Réutilisation : appelé <module>` ou `Réutilisation : écart — <pourquoi>` par ligne `Réutilise :`. GC9 aucun réglage neuf à l'écran.

**Interdits.** Pas de `Path2D` pour la découpe (l'enregistreur ne lit que le chemin courant, `record-ctx.ts:229`) ; aucun `ctx.filter`.

**Terminé quand.** 3 tests verts ; suite `canvas2d.test.ts` verte.

**Étapes.**
- [ ] 1. Tests rouges.
- [ ] 2. `paintImage` : `const rings = i.clipped === true ? this.clipOf(el.id) : null;` ; cas plat : `if (rings) { ctx.save(); ctx.beginPath(); traceRings(ctx, rings); ctx.clip("evenodd"); }` avant `drawImage`, `ctx.restore()` après ;
  cas rogné : après `ctx.clip()` du rognage, `if (rings) { ctx.beginPath(); traceRings(ctx, shiftRings(rings, -cx, -cy)); ctx.clip("evenodd"); }` : les anneaux sont **décalés en TS** avant le tracé. Jamais par `ctx.transform` autour du tracé : l'enregistreur garde les segments bruts et ne lit `st.m` qu'au `clip` (`record-ctx.ts:229-230`), la découpe serait décalée à l'export.
  `function shiftRings(flat: Float32Array, dx: number, dy: number): Float32Array` (copie ; compte `n` gardé, x + dx, y + dy), mis en cache avec la clé du rognage (`${id}|${cx},${cy}`).
  `clipOf` : `this.clipRings.get(id)` sinon `this.source.fillRings?.(id) ?? null`, mis en cache ; `invalidate` : `clipRings.clear()` (complet) / `delete(id)`.
- [ ] 3. Tests verts ; commit `feat(oh68): canvas image clip`, push.

### Tâche T14 — Coupe convexe (`clip-convex.ts`)

**Objectif.** DA4 : Sutherland-Hodgman et Liang-Barsky (Cyrus-Beck) contre un polygone **convexe**, côté TS, pour couper polygones
et traits sous un détourage convexe (D15) et intersecter deux détourages convexes (D15b).

**Fichiers.** Créer `apps/web/src/platform/clip-convex.ts`, `clip-convex.test.ts`.

**Interfaces.**
- Produit :
  ```ts
  export function isConvex(ring: readonly number[]): boolean;                 // x, y à plat, ≥ 3 sommets, sans sommet rentrant (colinéaires admis)
  export function clipPolygon(ring: readonly number[], convex: readonly number[]): number[]; // sujet quelconque, rend [] si vide
  export function clipPolyline(points: readonly number[], convex: readonly number[]): number[][]; // morceaux gardés, x, y à plat
  export function insideRings(rings: readonly (readonly number[])[], evenOdd: boolean, x: number, y: number): boolean;
  ```
- Réutilise : `apps/web/src/instruments/model.ts:188` — `insidePoly(pts, x, y)` (par anneau, dans `insideRings`).
- Écart noté : `clipSegment` (`apps/web/src/engine/grid-cache.ts:80`, privé) ne coupe que contre un rectangle d'axes (cadrage, « non net ») : non réutilisé.

**Test et commande bornée.** `clip-convex.test.ts` : `isConvex` (carré oui, en L non, sens horaire et anti-horaire oui) ; `clipPolygon` carré ∩ carré décalé = carré de recouvrement ;
sujet non convexe (L) par un carré ; aucun recouvrement → [] ; `clipPolyline` trait qui traverse → un morceau aux bords ; trait qui entre et sort deux fois d'un convexe impossible → un morceau ; trait dehors → [] ;
`insideRings` carré à trou pair-impair : point du trou dehors.
`cd apps/web && nice -n 19 npx vitest run src/platform/clip-convex.test.ts 2>&1 | tail -20` → N ≥ 7.

**Contraintes (recopiées).** GC1 travail séquentiel dans le clone `/home/adminjd/.cache/tmp/oh68-clone`, aucun worktree par tâche. GC2 `export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH; export CARGO_BUILD_JOBS=2`, tout en `nice -n 19`, `CARGO_TARGET_DIR` jamais fixé, suite complète par `node ~/.claude/scripts/vm/suite-vm.cjs -- <commande>` (un test isolé s'en passe), aucun `tauri build`. GC3 tests rouges d'abord ; aucun seuil ni délai relevé, aucun test désactivé, aucun plafond Wasm touché, pas d'`opt-level = "z"`. GC5 `git add` fichier par fichier, jamais `-A`, `.` ni `commit -a` ; message en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; `git push origin feat/oh68-pdf-degrades` après la tâche, sans `--force`. GC10 commandes bornées (`… 2>&1 | tail -20`), motif d'échec `FAIL `, `error[`, `test result: FAILED`, code non nul. GC12 une ligne `Réutilisation : appelé <module>` ou `Réutilisation : écart — <pourquoi>` par ligne `Réutilise :`. Précisions de la tâche : GC1, GC2, GC3, GC5, GC10, GC12.

**Interdits.** Aucun appel au cœur (`i_overlay`) ; aucun DOM.

**Terminé quand.** 7 tests verts.

**Étapes.**
- [ ] 1. Tests rouges.
- [ ] 2. Écrire le module :
  ```ts
  import { insidePoly } from "../instruments/model";
  const area2 = (r: readonly number[]): number => { let a = 0; for (let i = 0, n = r.length / 2; i < n; i++) { const j = (i + 1) % n; a += r[2 * i]! * r[2 * j + 1]! - r[2 * j]! * r[2 * i + 1]!; } return a; };
  export function isConvex(ring: readonly number[]): boolean {
    const n = ring.length / 2;
    if (n < 3) return false;
    let sign = 0;
    for (let i = 0; i < n; i++) {
      const [ax, ay, bx, by, cx, cy] = [ring[2 * i]!, ring[2 * i + 1]!, ring[2 * ((i + 1) % n)]!, ring[2 * ((i + 1) % n) + 1]!, ring[2 * ((i + 2) % n)]!, ring[2 * ((i + 2) % n) + 1]!];
      const z = (bx - ax) * (cy - by) - (by - ay) * (cx - bx);
      if (Math.abs(z) < 1e-9) continue;
      if (sign === 0) sign = Math.sign(z); else if (Math.sign(z) !== sign) return false;
    }
    return sign !== 0;
  }
  /** Côté intérieur de l'arête (a → b) d'un convexe de sens `s` (signe de l'aire). */
  const side = (s: number, ax: number, ay: number, bx: number, by: number, x: number, y: number): number => s * ((bx - ax) * (y - ay) - (by - ay) * (x - ax));
  export function clipPolygon(ring: readonly number[], convex: readonly number[]): number[] {
    const s = Math.sign(area2(convex));
    let out = [...ring];
    const n = convex.length / 2;
    for (let i = 0; i < n && out.length >= 6; i++) {
      const ax = convex[2 * i]!, ay = convex[2 * i + 1]!, bx = convex[2 * ((i + 1) % n)]!, by = convex[2 * ((i + 1) % n) + 1]!;
      const input = out;
      out = [];
      const m = input.length / 2;
      for (let k = 0; k < m; k++) {
        const px = input[2 * k]!, py = input[2 * k + 1]!, qx = input[2 * ((k + 1) % m)]!, qy = input[2 * ((k + 1) % m) + 1]!;
        const dp = side(s, ax, ay, bx, by, px, py), dq = side(s, ax, ay, bx, by, qx, qy);
        if (dp >= 0) out.push(px, py);
        if ((dp >= 0) !== (dq >= 0)) { const t = dp / (dp - dq); out.push(px + (qx - px) * t, py + (qy - py) * t); }
      }
    }
    return out.length >= 6 ? out : [];
  }
  export function clipPolyline(points: readonly number[], convex: readonly number[]): number[][] {
    const s = Math.sign(area2(convex));
    const n = convex.length / 2;
    const pieces: number[][] = [];
    let cur: number[] | null = null;
    for (let k = 0; k + 3 < points.length; k += 2) {
      const px = points[k]!, py = points[k + 1]!, qx = points[k + 2]!, qy = points[k + 3]!;
      let t0 = 0, t1 = 1;
      for (let i = 0; i < n && t0 <= t1; i++) {
        const ax = convex[2 * i]!, ay = convex[2 * i + 1]!, bx = convex[2 * ((i + 1) % n)]!, by = convex[2 * ((i + 1) % n) + 1]!;
        const dp = side(s, ax, ay, bx, by, px, py), dq = side(s, ax, ay, bx, by, qx, qy);
        if (dp < 0 && dq < 0) { t0 = 2; break; }
        if (dp < 0) t0 = Math.max(t0, dp / (dp - dq));
        else if (dq < 0) t1 = Math.min(t1, dp / (dp - dq));
      }
      if (t0 > t1) { cur = null; continue; }
      const a = [px + (qx - px) * t0, py + (qy - py) * t0], b = [px + (qx - px) * t1, py + (qy - py) * t1];
      if (cur === null || t0 > 0) { cur = [a[0]!, a[1]!]; pieces.push(cur); }
      cur.push(b[0]!, b[1]!);
      if (t1 < 1) cur = null;
    }
    return pieces.filter((p) => p.length >= 4);
  }
  export function insideRings(rings: readonly (readonly number[])[], evenOdd: boolean, x: number, y: number): boolean {
    const hits = rings.filter((r) => insidePoly(Array.from({ length: r.length / 2 }, (_, i) => [r[2 * i]!, r[2 * i + 1]!] as const), x, y)).length;
    return evenOdd ? hits % 2 === 1 : hits > 0;
  }
  ```
  (`Pt` de `insidePoly` : adapter le type du tableau de paires à sa signature.)
- [ ] 3. Tests verts ; commit `feat(oh68): convex clipping helpers`, push.

### Tâche T15 — Images détourées et vecteurs coupés à l'import

**Objectif.** D10, D14, D15, D15b : détourage effectif d'un objet extrait ; image : contours en pixels source (`clip`), ou `crop`
si rectangle d'axes en pixels source à 0,5 px près ; vecteurs (forme, polygone, trait) sous un détourage convexe : coupés, restés
modifiables ; texte jamais coupé ; non convexe qui coupe un vecteur, deux non convexes : verdict `zone` (laissé à T17). Flux code 17.

**Fichiers.** Créer `apps/web/src/platform/pdf-clip.ts`, `pdf-clip.test.ts` ; modifier `apps/web/src/platform/pdf-board.ts` (chemins et images), `pdf-board.test.ts`,
`apps/web/src/platform/board-list.ts` (`BOARD_CLIP_OP = 17`, `image.clip?`, `image.crop?`), `board-list.test.ts`, `apps/web/src/app/board-io.ts:163-172` (`placeImage`), `board-io.test.ts`.

**Interfaces.**
- Consomme : T8 `PdfClip`, `PdfPath.clip`, `PdfImage.clip` ; T14 `isConvex`, `clipPolygon`, `clipPolyline`, `insideRings` ; T12 `AddImage.clip`.
- Produit :
  ```ts
  export type ClipVerdict = { readonly kind: "none" } | { readonly kind: "convex"; readonly ring: readonly number[] } | { readonly kind: "rings"; readonly rings: readonly (readonly number[])[]; readonly evenOdd: boolean } | { readonly kind: "zone" };
  export function clipVerdict(stack: readonly PdfClip[], subject: readonly number[]): ClipVerdict; // subject : sommets x, y à plat (page PDF)
  export function imageCut(v: ClipVerdict, im: PdfImage): { readonly clip?: number[][]; readonly crop?: [number, number, number, number] } | null; // null : image entière
  export const BOARD_CLIP_OP = 17; // suffixe image : 17, 0, n, (k, x, y × k)×n  |  17, 1, x, y, w, h
  ```
  `BoardObject` image : `readonly clip?: readonly (readonly number[])[]; readonly crop?: readonly [number, number, number, number]`.
- Réutilise : `apps/web/src/platform/clip-convex.ts` (T14) — les quatre fonctions.
- Réutilise : `apps/web/src/app/board-io.ts:240` — `reducePolygon(points, max)` (exporter ; au-delà de 4 096 sommets, D12).
- Réutilise : `apps/web/src/core/image-params.ts:153` — `placeAfter(m, i, next)` (matrice recalée du `crop`, D14).
- Réutilise : `apps/web/src/platform/pdf-objects.ts:142` — `simplifyRing` (rectangle de D14).
- Réutilise : `apps/web/src/core/shapes.ts` — `invertMatrix`, `applyMatrix` (page → pixels source par `im.matrix⁻¹`).

**Patron à ne pas reprendre.** Décider sur la boîte seule : « contenu dans le détourage » = **tous** les sommets du sujet dedans
(`insideRings`), après le test des boîtes (D15b). Et ne pas tester le rectangle de D14 dans le repère de la page : une image tournée
dans la page garde un `crop` ; le test se fait **en pixels source**. Chemin de référence : `pdf-board.ts:335-343` (matrice de l'image, pixels → page).

**Test et commande bornée.** `pdf-clip.test.ts` : `clipVerdict : sujet dans le détourage → none` ; `deux convexes → leur intersection convexe` ; `un contient l'autre → l'intérieur seul` ;
`non convexe + convexe → anneaux coupés` ; `deux non convexes qui se coupent → zone` ; `imageCut : cercle → clip en pixels source (inverse de la matrice)` ; `rectangle d'axes en pixels source (image tournée de 30° dans la page) → crop arrondi` ; `rectangle tourné par rapport aux pixels → clip`.
`pdf-board.test.ts` : `OH68 D15 : rect coupé par un convexe → polygone coupé ; trait → morceaux ; texte jamais coupé` ; `OH68 D10 : image p3 de pdfDegrades → objet image avec clip`.
`board-list.test.ts` : `code 17 : clip et crop, aller-retour` ; `code 17 : 257 anneaux → invalide`.
`board-io.test.ts` : `OH68 détourage : image à clip → AddImage clip, vue clipped` ; `OH68 détourage : crop → SetImageParams crop et matrice placeAfter ; refus → image entière, 1 illisible`.
`cd apps/web && nice -n 19 npx vitest run src/platform/pdf-clip.test.ts src/platform/pdf-board.test.ts src/platform/board-list.test.ts src/app/board-io.test.ts 2>&1 | tail -20`.
Garder verts : `src/platform/pdf-tables.test.ts`, `src/platform/pdf-objects-reader.test.ts`, `src/app/pdf-editable.test.ts`.

**Contraintes (recopiées).** GC1 travail séquentiel dans le clone `/home/adminjd/.cache/tmp/oh68-clone`, aucun worktree par tâche. GC2 `export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH; export CARGO_BUILD_JOBS=2`, tout en `nice -n 19`, `CARGO_TARGET_DIR` jamais fixé, suite complète par `node ~/.claude/scripts/vm/suite-vm.cjs -- <commande>` (un test isolé s'en passe), aucun `tauri build`. GC3 tests rouges d'abord ; aucun seuil ni délai relevé, aucun test désactivé, aucun plafond Wasm touché, pas d'`opt-level = "z"`. GC5 `git add` fichier par fichier, jamais `-A`, `.` ni `commit -a` ; message en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; `git push origin feat/oh68-pdf-degrades` après la tâche, sans `--force`. GC10 commandes bornées (`… 2>&1 | tail -20`), motif d'échec `FAIL `, `error[`, `test result: FAILED`, code non nul. GC12 une ligne `Réutilisation : appelé <module>` ou `Réutilisation : écart — <pourquoi>` par ligne `Réutilise :`. GC6 parité Rust / TS / `fake-core.ts`, lecture tolérante des anciens fichiers, empreinte S6 (`zone-s6-banc.test.ts`) inchangée. GC8 aucun fichier téléchargé dans le dépôt ; corpus et mesures hors dépôt (`~/.cache/tmp/oh68-*`), sauf petits PDF de test fabriqués par code. Précisions de la tâche : GC1, GC2, GC3, GC5, GC6 (la pose passe par le cœur ; parité déjà tenue par T12), GC8, GC10, GC12.

**Interdits.** Aucune coupe d'un texte ; aucune rastérisation ici (T17, T18) ; le module `formats` ne voit jamais le code 17.

**Terminé quand.** Tests cités verts.

**Étapes.**
- [ ] 1. Tests rouges.
- [ ] 2. `clipVerdict` : (1) retirer les détourages qui contiennent le sujet (boîtes, puis tous les sommets par `insideRings`) ; (2) aucun → `none` ;
  (3) parmi les restants, retirer tout détourage qui en contient un autre (tous les sommets de l'autre dedans) ; (4) un seul : un anneau convexe → `convex`, sinon `rings` ;
  (5) plusieurs : tous convexes à un anneau → `clipPolygon` successifs → `convex` (vide : `convex` d'anneau vide = sujet invisible, objet retiré) ; un non convexe et des convexes → chaque anneau du non convexe coupé par chaque convexe → `rings` ; deux non convexes → `zone`.
- [ ] 3. `imageCut` : `none` → null ; `rings`/`convex` → anneaux passés en pixels source (`applyMatrix(invertMatrix(im.matrix), x, y)`) ; un anneau, `simplifyRing` → 4 sommets d'axes, bords à 0,5 près d'entiers → `crop` borné à [0, pxw] × [0, pxh] (image entière → null) ; sinon `clip` (au-delà de 4 096 sommets : `reducePolygon` par anneau au prorata ; plus de 256 anneaux → null) ; `zone` → null.
- [ ] 4. `pdf-board.ts` : chaque chemin (hors dégradé `sh` déjà au détourage) : `clipVerdict(q.clip.map((k) => p.clipPaths[k]), sommets)` ; `convex` → sous-chemins remplis coupés par `clipPolygon` (rect, ellipse : leurs sommets d'abord, polygone ensuite, gradient gardé), traits par `clipPolyline` ; `rings`/`zone` → inchangé (T17). Images : `imageCut` → `clip`/`crop` sur l'objet image.
- [ ] 5. Flux : suffixe 17 en fin d'image (encodeur, décodeur `take(BOARD_CLIP_OP)`, `int(1)`, puis anneaux `int(256)` / `int(MAX_POINTS)` ou `crop` `int(MAX_INDEX)` × 4).
- [ ] 6. `placeImage` : `clip` ramené à la taille décodée (`× w / o.w`, `× h / o.h`) passé à `AddImage` ; `crop` : après `AddImage`, `run(ctx, { type: "SetImageParams", id, params: { crop }, matrix: placeAfter(matrix, { asset: asset.id, w, h }, { crop }) })`.
- [ ] 7. Tests verts ; commit `feat(oh68): clipped images and convex-cut vectors on PDF import`, push.

### Tâche T16 — CLI et export BoardList (dégradé, détourage)

**Objectif.** D25 : export `.iwb`/`.ubz` : dégradé écrit en couleur `fill`, avis « dégradé exporté en couleur unie » ; image écrite
entière, avis « détourage d'image non exporté (image entière écrite) ». D32 : `state` montre `shape.gradient` et `image.clipped` (vues
du cœur, rien à coder) ; `run` accepte `SetStyle { gradient }` et `AddImage { clip }` ; `FORMAT_LOTS` et `cli-essai.mjs` à jour.

**Fichiers.** `apps/web/src/app/board-io.ts:542-555` (`EXPORT_LABELS`), `:574-605` (`objectOf`), `board-io.test.ts` ; `apps/cli/src/formats.ts:69-74`, `formats.test.ts:55` (note `.roomboard` attendue) ; `apps/cli/src/main.test.ts` ; `scripts/essais/cli-essai.mjs` (avant `console.log("CLI : OK")`).

**Interfaces.**
- Consomme : T5, T12 (vues et commandes).
- Produit : lignes `["gradient", "dégradé exporté en couleur unie", "dégradés exportés en couleur unie"]` et `["clip", "détourage d'image non exporté (image entière écrite)", "détourages d'image non exportés (images entières écrites)"]` ajoutées à `EXPORT_LABELS` après `"params"`.
- Produit (`FORMAT_LOTS`) : note ajoutée en fin de `.roomboard` : ``"OH68 : dégradé de forme `gradient` (tableau positionnel, `SetStyle`, `fill` seul le retire), détourage d'image `clip` (pixels source, `AddImage`) ; `state` : `shape.gradient`, `image.clipped`"`` ;
  `.pdf` : ``"OH68 : avec `--pdf editable`, dégradés natifs et en bandes (LibreOffice) en formes à dégradé, fond de diapo dégradé en fond image SVG, images détourées ; motif, maillage, masque doux : couleur unie et avis « motif rendu en couleur unie » (aucun rendu dans la CLI)"`` ;
  `.iwb` et `.ubz` : ``"copie : dégradé en couleur unie, image détourée écrite entière (avis)"``.
- Réutilise : `apps/web/src/app/board-io.ts:548` — `EXPORT_LABELS` (étendre) ; `apps/cli/src/formats.ts:69` — `ROWS` (étendre) ; `scripts/essais/cli-essai.mjs:45` — `cli()`, `verifie()`, `etat()`, `lignesOps()`.

**Test et commande bornée.** `board-io.test.ts` : `D25 : forme à dégradé → shape à fill, avis « 1 dégradé exporté en couleur unie »` ; `D25 : image détourée → image entière, avis du détourage`.
`formats.test.ts` : `OH68 : notes .roomboard, .pdf, .iwb, .ubz` (et l'attendu `:55` gagne la note).
`main.test.ts` : `OH68 : run SetStyle gradient puis state : shape.gradient` ; `OH68 : run AddImage clip : image.clipped ; gradient invalide : code 1`.
`cd apps/web && nice -n 19 npx vitest run src/app/board-io.test.ts 2>&1 | tail -20` ; `cd apps/cli && nice -n 19 npx vitest run src/formats.test.ts src/main.test.ts 2>&1 | tail -20` ;
`nice -n 19 pnpm --filter @roomboard/cli build 2>&1 | tail -3 && nice -n 19 node scripts/essais/cli-essai.mjs 2>&1 | tail -5` → `CLI : OK`.

**Contraintes (recopiées).** GC1 travail séquentiel dans le clone `/home/adminjd/.cache/tmp/oh68-clone`, aucun worktree par tâche. GC2 `export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH; export CARGO_BUILD_JOBS=2`, tout en `nice -n 19`, `CARGO_TARGET_DIR` jamais fixé, suite complète par `node ~/.claude/scripts/vm/suite-vm.cjs -- <commande>` (un test isolé s'en passe), aucun `tauri build`. GC3 tests rouges d'abord ; aucun seuil ni délai relevé, aucun test désactivé, aucun plafond Wasm touché, pas d'`opt-level = "z"`. GC5 `git add` fichier par fichier, jamais `-A`, `.` ni `commit -a` ; message en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; `git push origin feat/oh68-pdf-degrades` après la tâche, sans `--force`. GC10 commandes bornées (`… 2>&1 | tail -20`), motif d'échec `FAIL `, `error[`, `test result: FAILED`, code non nul. GC12 une ligne `Réutilisation : appelé <module>` ou `Réutilisation : écart — <pourquoi>` par ligne `Réutilise :`. GC7 CLI mise à jour : `FORMAT_LOTS`, tests, `scripts/essais/cli-essai.mjs`. Précisions de la tâche : GC1, GC2, GC3, GC5, GC7 (CLI : `FORMAT_LOTS`, tests et `cli-essai.mjs` dans la même tâche), GC10, GC12. Écritures de la CLI sur fichiers temporaires seulement (profil).

**Interdits.** L'export n'émet jamais les codes 16 et 17 ; ne pas toucher `board.rs`.

**Terminé quand.** Tests verts ; `CLI : OK`.

**Étapes.**
- [ ] 1. Tests rouges.
- [ ] 2. `objectOf` : `shape` → `if (el.shape.gradient !== undefined) add("gradient");` ; `image` → `if (el.image.clipped === true) add("clip");`.
- [ ] 3. `FORMAT_LOTS` ; attendu de `formats.test.ts:55`.
- [ ] 4. `cli-essai.mjs` : bloc `OH68` : `run --new --out f` avec `AddShape` rect puis `SetStyle { ids: ["$1"], patch: { fill: "#800080", gradient: ["linear", 1, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, "#ff0000", 1, "#0000ff"] } }` ; `etat(f)` : `shape.gradient` égal ; `SetStyle { fill: "#00ff00" }` : gradient absent ; `export --out x.iwb` : avis du dégradé dans la sortie.
- [ ] 5. Tests verts, CLI construite, `CLI : OK` ; commit `feat(oh68): CLI and board export notes for gradients and clips`, push.

### Tâche T17 — Zones de repli à l'extraction (motifs, trous, masques, texte détourant)

**Objectif.** D16, D18 (côté extraction), D19, D15b, D15c, D15d : l'extraction rend, par zone, une **demande** (page, indices des peintures
gardées, nombre total d'opérations, codes aux bornes, boîte, échelle, forme de remplacement) ; le flux porte à leur rang une image
`zones/p<n>-z<k>.png` ; sans rendu (CLI, ou refus), la zone prend sa forme de remplacement (contour en couleur unie : première couleur
du motif, sinon `#808080`) et une ligne d'avis « motif rendu en couleur unie ».

**Fichiers.** `apps/web/src/platform/pdf-objects.ts` (`smask` du `Graphic`, texte détourant `Tr` 4 à 7 et `endText`), `pdf-objects.test.ts` ; créer `apps/web/src/platform/pdf-zones.ts`, `pdf-zones.test.ts` ;
`apps/web/src/platform/pdf-board.ts` (appel, `PdfBoardPage.zones`), `pdf-board.test.ts` ; `apps/web/src/platform/pdf-objects-reader.ts:45-53` (`PdfPagePart.zones?`), `:156-170` (`partOf`), `pdf-objects-reader.test.ts` ;
`apps/web/src/app/pdf-editable.ts:113-167` (remplacement et avis), `pdf-editable.test.ts`.

**Interfaces.**
- Consomme : T8 `op`, `paintCodes`, `clip`, `pattern` ; T15 `clipVerdict` ; T10 `hasHole`.
- Produit :
  ```ts
  export const ZONE_GROUP_MIN = 65;           // D16 (2) : plus de 64 peintures sous un même détourage
  export const ZONE_SCALE = 2, ZONE_MAX_PX = 2048;
  export interface PdfZone { readonly page: number; readonly path: string; readonly keep: readonly number[]; readonly total: number; readonly edges: readonly [number, number]; readonly box: readonly [number, number, number, number]; readonly scale: number; readonly codes: PdfPaintCodes; readonly fallback: readonly BoardObject[] }
  export function findZones(p: PdfPageObjects, index: number, s: number, skip?: ReadonlySet<number>): { readonly zones: readonly PdfZone[]; readonly paths: ReadonlySet<number>; readonly images: ReadonlySet<number> };
  export const ZONE_FALLBACK_LABEL = ["motif rendu en couleur unie", "motifs rendus en couleur unie"] as const;
  export const zoneFallbackMessage = (page: number, n: number): string => `page ${page} : ${n} ${ZONE_FALLBACK_LABEL[n > 1 ? 1 : 0]}`;
  ```
  `PdfPageObjects` gagne `total: number` (longueur de `fnArray`), `edges: [number, number]`, `codes: PdfPaintCodes` ; `PdfPath`/`PdfImage` gagnent `smask?: true` ; `PdfClip` gagne `text?: readonly number[]` (indices des tronçons) ;
  `PdfPagePart.zones?: readonly PdfZone[]` (facultatif : les parts d'avant et les tests gardent leur forme).
- Réutilise : `apps/web/src/platform/pdf-board.ts:111` — `subpathObjects` (forme de remplacement = conversion d'aujourd'hui, D19).
- Réutilise : `apps/web/src/app/board-files.ts` — `boardWarningsMessage(name, lines)` (avis groupé).

**Patron à ne pas reprendre.** Rastériser dans le Worker (`OffscreenCanvas`, `CanvasFactory`) : interdit par D6 d'OG99 (`pdf-objects-reader.ts:21-30`). L'extraction ne rend que des demandes.
Et une zone par peinture : les peintures **consécutives** de même pile de détourage et de même verdict se regroupent en une zone (une mosaïque de 484 images = une image).

**Test et commande bornée.** `pdf-zones.test.ts` : `D16 : 70 images sous un détourage → une zone, keep = leurs op, images consommées` ; `D19 : motif pavé (p2 de pdfDegrades) → zone, fallback = rect #ff8800` ;
`D15c : dégradé à trou → zone` ; `D15b : deux non convexes → zone` ; `D18 : boîte ∩ détourage, échelle min(2 s, 2048 / côté)` ; `masque doux → zone` ; `D15d : texte en mode 7 qui détoure un dégradé : peinture consommée, tronçon visible à colorAt(0,5)` ; `D17 avant D16 : 128 bandes LibreOffice sous un détourage → une forme à dégradé (pdfPageToBoard), aucune zone image`.
`pdf-objects.test.ts` : `OH68 : total, edges, smask, détourage par texte`. `pdf-objects-reader.test.ts` : `OH68 : part avec zones transmise et contrôlée`.
`pdf-editable.test.ts` : `D19 : sans rendu de zone : forme de remplacement posée, avis « page 1 : 1 motif rendu en couleur unie »` ; `D19 : part sans zones : inchangé`.
`apps/cli/src/pdf.test.ts` (S5, patron des tests `--pdf editable` du fichier) : `OH68 D19 : state --pdf editable sur pdfDegrades : p2 un shape rect fill #ff8800, aucune image zones/, avis « motif rendu en couleur unie » sur stderr ou dans la ligne d'avis ; code 0`.
`cd apps/cli && nice -n 19 npx vitest run src/pdf.test.ts -t "OH68" 2>&1 | tail -20`.
`cd apps/web && nice -n 19 npx vitest run src/platform/pdf-zones.test.ts src/platform/pdf-objects.test.ts src/platform/pdf-objects-reader.test.ts src/app/pdf-editable.test.ts 2>&1 | tail -20`.

**Contraintes (recopiées).** GC1 travail séquentiel dans le clone `/home/adminjd/.cache/tmp/oh68-clone`, aucun worktree par tâche. GC2 `export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH; export CARGO_BUILD_JOBS=2`, tout en `nice -n 19`, `CARGO_TARGET_DIR` jamais fixé, suite complète par `node ~/.claude/scripts/vm/suite-vm.cjs -- <commande>` (un test isolé s'en passe), aucun `tauri build`. GC3 tests rouges d'abord ; aucun seuil ni délai relevé, aucun test désactivé, aucun plafond Wasm touché, pas d'`opt-level = "z"`. GC5 `git add` fichier par fichier, jamais `-A`, `.` ni `commit -a` ; message en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; `git push origin feat/oh68-pdf-degrades` après la tâche, sans `--force`. GC10 commandes bornées (`… 2>&1 | tail -20`), motif d'échec `FAIL `, `error[`, `test result: FAILED`, code non nul. GC12 une ligne `Réutilisation : appelé <module>` ou `Réutilisation : écart — <pourquoi>` par ligne `Réutilise :`. GC8 aucun fichier téléchargé dans le dépôt ; corpus et mesures hors dépôt (`~/.cache/tmp/oh68-*`), sauf petits PDF de test fabriqués par code. Précisions de la tâche : GC1, GC2, GC3 (seuils D16 et D18 tels que le cadrage les donne), GC5, GC8, GC10, GC12.

**Interdits.** `PDF_OBJECTS_OPTIONS` et `pdf-objects-worker.ts` inchangés ; texte jamais rastérisé ni coupé (D15).

**Terminé quand.** Tests verts, dont le test CLI `OH68 D19`.

**Étapes.**
- [ ] 1. Tests rouges.
- [ ] 2. Extraction : `total = list.fnArray.length`, `edges = [fnArray[0], fnArray[total − 1]]`, `codes = paintCodes(ops)` ; `gstate` `SMask` non nul → `g.smask = true` (gardé jusqu'au `restore`) ; peintures sous `smask` marquées ;
  `rmode ≥ 4` : tronçons notés ; op `endText` : s'il y en a, `clipPaths.push({ subpaths: [], rings: boîtes des tronçons, evenOdd: false, box, text: [indices] })` et pile mise à jour.
- [ ] 3. `findZones` : candidats = `pattern`, `smask`, `hasHole` d'un dégradé, verdict `zone` (T15), verdict `rings` d'un vecteur ; groupe D16 (2) : plus de 64 peintures sous un même détourage le plus intérieur ; regroupement des candidats consécutifs de même pile ;
  peinture sous un détourage par texte : consommée, tronçons recolorés (dégradé : `colorAt(.5)`, image : moyenne des pixels, sinon noir) ;
  boîte = union des boîtes ∩ boîte du détourage ; `scale = Math.min(ZONE_SCALE * s, ZONE_MAX_PX / Math.max(w, h))` ; image du flux `{ kind: "image", m: [s / scale, 0, 0, s / scale, x * s, y * s], x: 0, y: 0, w: ceil(w·scale), h: ceil(h·scale), path }` au rang de la première peinture, avec `clip` des anneaux du détourage en pixels de la zone (si ≤ 256 anneaux, ≤ 4 096 sommets).
- [ ] 4. `pdfPageToBoard` : ordre fixe `findSteppedGradients` (T11) → `findZones(p, index, s, consumedBySteps)` → `find(p)` (tableaux) ; `findZones` reçoit l'ensemble des chemins déjà consommés par les bandes et ne les compte jamais (ni candidats, ni dans le seuil de D16 (2)) ; chemins et images consommés retirés, images de zone ajoutées à `drawn`, `zones` rendues ; reader : `part.zones` (transfert inchangé : objets clonés) ; `partOf` accepte `zones` absent ou tableau d'objets à `path` chaîne.
- [ ] 5. `readEditablePdf` : après le décodage, pour chaque zone, si `deps.zones` absent (T18 l'ajoute) : l'objet image de même `path` est remplacé par `fallback` (groupe si plusieurs) dans sa page ; compte par page → `zoneFallbackMessage` ajouté aux lignes de l'avis.
- [ ] 6. Tests verts ; commit `feat(oh68): fallback zones for patterns, holes, soft masks and text clips`, push.

### Tâche T18 — Rendu des zones par le moteur de page

**Objectif.** D18, DA5 : la page, après l'extraction et avant la pose, fait rendre chaque zone par le moteur de page existant
(`renderTile`), étendu d'un filtre `operationsFilter` qui garde toutes les opérations d'état et les seules peintures de la zone, fond
transparent ; bitmap → PNG → média de la zone. La liste du moteur ne compte pas autant d'opérations, ou un code de borne diffère
(H19) : forme de remplacement et avis.

**Fichiers.** `apps/web/src/engine/render/pdf-port.ts:13-20` (`renderTile(…, filter?)`), `apps/web/src/platform/pdf-render.ts:27-30` (`PdfjsPage.render` : `operationsFilter?`, `background?`), `:94-118`, `pdf-render.test.ts` ;
créer `apps/web/src/app/pdf-zone-render.ts`, `pdf-zone-render.test.ts` ; `apps/web/src/app/pdf-editable.ts` (`EditablePdfDeps.zones?`), `pdf-editable.test.ts` ; `apps/web/src/main.ts:412-421` (branchement).

**Interfaces.**
- Consomme : T17 `PdfZone`, `zoneFallbackMessage`.
- Produit :
  ```ts
  export type PdfOpsFilter = (i: number, list: { readonly fnArray: ArrayLike<number>; readonly argsArray: ArrayLike<unknown> }) => boolean;
  // PdfFile.renderTile(index, scale, tile, signal, filter?: PdfOpsFilter): Promise<TileBitmap>  (avec filtre : background "rgba(0,0,0,0)")
  export function zoneFilter(z: PdfZone): { readonly filter: PdfOpsFilter; ok(): boolean };
  export interface PdfZoneRenderer { render(z: PdfZone): Promise<Blob | null>; close(): void }
  export function pdfZoneRenderer(engine: PdfEngine, dom: PdfDom): (pdf: Blob) => Promise<PdfZoneRenderer>;
  // EditablePdfDeps.zones?(pdf: Blob): Promise<PdfZoneRenderer>
  ```
- Réutilise : `apps/web/src/platform/pdf-render.ts:94-118` — `renderTile`, `PdfDom.tile` (étendre d'un filtre facultatif).
- Réutilise : `apps/web/src/platform/pdf-render.ts:126` — `createPdfEngine` (le moteur déjà créé dans `main.ts:151`).
- Réutilise : `apps/web/src/platform/pdf-board.ts:28` — `PdfBoardPixels` ; `:358` — `encodeBoardImages(pixels)` ; `apps/web/src/platform/png-encode.ts` — `encodePng(w, h, channels, data)` : le bitmap de la zone est lu par `getImageData` du canevas de `dom.tile` puis encodé par `encodePng` (même PNG que l'extraction) ; `toBlob` seulement si `getImageData` manque (écart à écrire au rapport).

**Patron à ne pas reprendre.** Contrôler la liste au premier appel du filtre : pdf.js l'appelle pendant que la liste arrive par morceaux
(`pdf.mjs:9979-10010`), sa longueur n'est pas finale. Le contrôle (`total`, `edges`) se fait sur la **dernière** liste vue, après la fin du rendu ; écart : le rendu est jeté.

**Test et commande bornée.** `pdf-zone-render.test.ts` : `D18 : zoneFilter garde les opérations d'état et les seules peintures de keep` ; `D18 : liste de longueur différente → ok() faux, render rend null` ;
`D18 : code de borne différent → null` ; `D18 : tuile = boîte × scale, PNG encodé par encodePng des pixels du canevas` (faux `PdfDom` à `getImageData`) ; `H19 : pdfDegrades ouvert avec PDF_OBJECTS_OPTIONS et avec les options de loadPdfjs (en Node) : mêmes fnArray par page` (garde de non-régression de la vérification faite en T2).
`pdf-render.test.ts` : `renderTile avec filtre : operationsFilter et background transparent passés à render ; sans filtre : appel d'avant identique`.
`pdf-editable.test.ts` : `D18 : zones rendues : média PNG posé à la place de la forme de remplacement, aucun avis` ; `D18 : un rendu null : remplacement et avis`.
`cd apps/web && nice -n 19 npx vitest run src/app/pdf-zone-render.test.ts src/platform/pdf-render.test.ts src/app/pdf-editable.test.ts 2>&1 | tail -20`.

**Contraintes (recopiées).** GC1 travail séquentiel dans le clone `/home/adminjd/.cache/tmp/oh68-clone`, aucun worktree par tâche. GC2 `export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH; export CARGO_BUILD_JOBS=2`, tout en `nice -n 19`, `CARGO_TARGET_DIR` jamais fixé, suite complète par `node ~/.claude/scripts/vm/suite-vm.cjs -- <commande>` (un test isolé s'en passe), aucun `tauri build`. GC3 tests rouges d'abord ; aucun seuil ni délai relevé, aucun test désactivé, aucun plafond Wasm touché, pas d'`opt-level = "z"`. GC5 `git add` fichier par fichier, jamais `-A`, `.` ni `commit -a` ; message en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; `git push origin feat/oh68-pdf-degrades` après la tâche, sans `--force`. GC10 commandes bornées (`… 2>&1 | tail -20`), motif d'échec `FAIL `, `error[`, `test result: FAILED`, code non nul. GC12 une ligne `Réutilisation : appelé <module>` ou `Réutilisation : écart — <pourquoi>` par ligne `Réutilise :`. GC9 aucun réglage neuf à l'écran. Précisions de la tâche : GC1, GC2, GC3 (échelle × 2 et 2 048 px de D18, aucun délai relevé), GC5, GC9, GC10, GC12.

**Interdits.** Aucune toile dans le Worker d'extraction ni dans la CLI (`apps/cli` ne fournit pas `zones`) ; `PDF_OBJECTS_OPTIONS` inchangé.

**Terminé quand.** Tests verts ; rappel au rapport du résultat H19 de T2.

**Étapes.**
- [ ] 1. Tests rouges.
- [ ] 2. `renderTile(i, scale, tile, signal, filter?)` : `p.render({ canvas, viewport, ...(filter ? { operationsFilter: filter, background: "rgba(0,0,0,0)" } : {}) })`.
- [ ] 3. `zoneFilter` :
  ```ts
  export function zoneFilter(z: PdfZone): { readonly filter: PdfOpsFilter; ok(): boolean } {
    const keep = new Set(z.keep), paints = new Set(z.codes.paints), pathPaints = new Set(z.codes.pathPaints);
    let last: { readonly fnArray: ArrayLike<number> } | null = null;
    return {
      filter(i, list) {
        last = list;
        const fn = list.fnArray[i]!;
        const a = list.argsArray[i] as readonly unknown[] | null | undefined;
        const paint = paints.has(fn) || (fn === z.codes.path && pathPaints.has(Number(a?.[0])));
        return !paint || keep.has(i);
      },
      ok: () => last !== null && last.fnArray.length === z.total && last.fnArray[0] === z.edges[0] && last.fnArray[z.total - 1] === z.edges[1],
    };
  }
  ```
- [ ] 4. `pdfZoneRenderer` : `open(pdf)` une fois ; `render(z)` : tuile `{ x: floor(box.x·scale), y: floor(box.y·scale), w, h }`, `renderTile(z.page, z.scale, tuile, signal, f.filter)`, `f.ok()` faux → null ; bitmap dessiné dans `dom.tile(w, h).canvas` (contexte 2d), pixels lus par `getImageData`, PNG par `encodePng(w, h, 4, data)` ; toute erreur → null ; `close()` → `destroy()`.
- [ ] 5. `readEditablePdf` : `deps.zones` présent → un rendu par zone (blob → `media.set(z.path, blob)`, null → remplacement et avis de T17), `close()` en `finally` ; `main.ts` : `zones: pdfZoneRenderer(pdf, browserPdfDom)` dans `editable`.
- [ ] 6. Tests verts ; commit `feat(oh68): render fallback zones with the page PDF engine`, push.

### Tâche T19 — Essai navigateur et `verifier.sh --e2e`

**Objectif.** D31 : `scripts/essais/oh68-pdf-degrades-navigateur.mjs` joué par `verifier.sh --e2e` sur `pdfDegrades` : PDF importé
(« Pouvoir modifier le texte et les images »), forme en dégradé déplacée, image détourée redimensionnée, enregistrement relu par la
CLI ; `--corpus` joue les 8 PDF de T1 hors `verifier.sh` ; `--captures` écrit les captures 2x (T20).

**Fichiers.** Créer `scripts/essais/oh68-pdf-degrades-navigateur.mjs` ; modifier `scripts/essais/fabriques/pdf.mjs` (page 5 de `pdfDegrades`, fond pleine page ; test `OH68 pdfDegrades` de T1 adapté à 5 pages), `apps/web/src/platform/fabrique-pdf.test.ts`, `scripts/verifier.sh:150-157` (ligne après `oh67-tableaux-pdf-navigateur.mjs`, puis `echo "OH68 PDF dégradés : OK"`), `scripts/tests/verifier-e2e.test.sh` (ligne `grep -q … oh68-pdf-degrades-navigateur.mjs`).

**Interfaces.**
- Consomme : T1 `pdfDegrades`, `DEGRADES` ; application et CLI construites.
- Réutilise : `scripts/essais/commun.mjs` — `serve`, `coqueCsp`, `loadPlaywright`, `dropFile`, `choosePdf`, `frames`, `clickItem`, `pageTo`, `stageMouse`, `item`, `TAB`, `VIEWPORT`, `Echec`, `solidPng`.
- Réutilise : `scripts/essais/og99-pdf-modifiable-navigateur.mjs:66-128` — patrons `camera`, `toStage`, `download`, `state`, `drag`, `rewrite` (recopiés).
- Réutilise : `scripts/essais/commun.mjs:236` — `pdfMeasures(page)` (temps d'extraction et de pose, notés dans la sortie).
- Réutilise : `scripts/essais/fabriques/pdf.mjs:17` — `readPdf`, `readLibs` (relecture de l'export).

**Test et commande bornée.** Scénarios (`check(cond, nom)`, code 0 / 1 / 2) :
S1 : PDF Chromium `diapo-fond-degrade` fabriqué par `oh68-chrome.mjs` dans le dossier temporaire (sauté avec la ligne « S1 Chromium sauté » si Playwright ne peut pas imprimer) **et** une page `pdfDegrades` à fond pleine page (ajouter à `pdfDegrades` une page 5 : `re 0 0 612 792` remplie par le motif axial) : `state` : `page.backdrop` présent (fond image SVG), aucun élément pleine page ; un clic au centre de la page vide (outil Sélection) → `#stage[data-selection]` vide ; titre réécrit (patron `rewrite` d'og99) ;
S2 : p1 : `state` du fichier enregistré : un `shape` rect avec `shape.gradient[0] === "linear"`, une ellipse `"radial"` ; glisser le rect de 200 px : déplacé de 200 / zoom à 2 px près, `gradient` inchangé ; poignée d'angle tirée (agrandir) : `w` doublé, `gradient` identique (le rendu s'étire, D4) ; export PDF (menu d'export de la page, patron `c12-pdf-navigateur.mjs`) relu par pdf.js dans Node (`readLibs` de `fabriques/pdf.mjs`, `getOperatorList`) : au moins un `setFillColorN` de genre `"Shading"` ou un `shadingFill` ;
S3 : couleur du panneau de style sur le rect → `gradient` absent ; Ctrl+Z → revenu ;
S4 : p3 : `image.clipped === true` ; poignée de redimensionnement tirée : `clipped` gardé ; outil Rogner (patron `c5-image-navigateur.mjs`) : `crop` posé, `clipped` gardé ; export PDF relu par pdf.js : un `clip` ou `eoClip` avant le `paintImageXObject` de la page ; p4 : `clipped`, pixel du trou (centre de `DEGRADES.logo`) blanc dans une capture (`inkIn` de `commun.mjs` à 0) ;
S5 : p2 : une image `zones/…` posée (élément `image`), aucune erreur de console ; rouvrir le `.roomboard` enregistré : mêmes éléments.
`nice -n 19 node scripts/essais/oh68-pdf-degrades-navigateur.mjs 2>&1 | tail -15` → `OH68 PDF dégradés : OK` ; puis `node ~/.claude/scripts/vm/suite-vm.cjs -- bash scripts/verifier.sh --e2e 2>&1 | tail -30` → `verifier.sh : e2e OK` et `verifier.sh : OK`.

**Contraintes (recopiées).** GC1 travail séquentiel dans le clone `/home/adminjd/.cache/tmp/oh68-clone`, aucun worktree par tâche. GC2 `export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH; export CARGO_BUILD_JOBS=2`, tout en `nice -n 19`, `CARGO_TARGET_DIR` jamais fixé, suite complète par `node ~/.claude/scripts/vm/suite-vm.cjs -- <commande>` (un test isolé s'en passe), aucun `tauri build`. GC3 tests rouges d'abord ; aucun seuil ni délai relevé, aucun test désactivé, aucun plafond Wasm touché, pas d'`opt-level = "z"`. GC5 `git add` fichier par fichier, jamais `-A`, `.` ni `commit -a` ; message en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; `git push origin feat/oh68-pdf-degrades` après la tâche, sans `--force`. GC10 commandes bornées (`… 2>&1 | tail -20`), motif d'échec `FAIL `, `error[`, `test result: FAILED`, code non nul. GC12 une ligne `Réutilisation : appelé <module>` ou `Réutilisation : écart — <pourquoi>` par ligne `Réutilise :`. GC8 aucun fichier téléchargé dans le dépôt ; corpus et mesures hors dépôt (`~/.cache/tmp/oh68-*`), sauf petits PDF de test fabriqués par code. Précisions de la tâche : GC1, GC2 (suite complète par `suite-vm.cjs`, aucun `tauri build`), GC3 (aucun délai relevé, aucun essai retiré de `verifier.sh`), GC5, GC8 (PDF fabriqués par code, dossier temporaire retiré en fin), GC10, GC12.

**Interdits.** `verifier.sh --e2e` n'appelle aucune option de capture ; `--corpus` jamais par `verifier.sh`.

**Terminé quand.** `verifier.sh --e2e` vert (essais voisins `og99`, `oh73`, `og91`, `oh69`, `c12`, `oh67` verts).

**Étapes.**
- [ ] 1. Ajouter la ligne au test `verifier-e2e.test.sh` (rouge : `bash scripts/tests/verifier-e2e.test.sh` échoue).
- [ ] 2. Écrire l'essai (structure `main()` de `og99-pdf-modifiable-navigateur.mjs:405-470`, contexte `deviceScaleFactor: opts.captures ? 2 : 1`, `acceptDownloads: true`).
- [ ] 3. Ligne dans `verifier.sh` ; test du script vert.
- [ ] 4. Essai seul vert, puis la suite e2e.
- [ ] 5. Commit `test(oh68): browser run for PDF gradients, clips and zones`, push.

### Tâche T20 — Mesure « après », captures 2x, documentation

**Objectif.** D30 critère : SSIM après ≥ avant par page et en moyenne par fichier ; perte après ≤ avant ; éléments et temps relevés ;
tailles des deux modules. Captures 2x dans `docs/design/captures/imports-pdf-degrades/`. Documentation des mesures et des tailles.

**Fichiers.** `docs/essais/oh68-pdf-degrades.md` (section `## Après`), `docs/essais/taille-wasm.md` (bilan OH68), `docs/design/captures/imports-pdf-degrades/*.png`.

**Interfaces.**
- Consomme : T2 `~/.cache/tmp/oh68-dist-avant` (jamais reconstruite), `oh67-pdf-ssim.mjs --label --sans-identite` ; T19 `--captures`.
- Réutilise : `scripts/essais/oh67-pdf-ssim.mjs` — appel tel quel.

**Test et commande bornée.** `node ~/.claude/scripts/vm/suite-vm.cjs -- nice -n 19 pnpm -r build` ;
`nice -n 19 node scripts/essais/oh67-pdf-ssim.mjs --avant ~/.cache/tmp/oh68-dist-avant --label "OH68 SSIM" --sans-identite --captures ~/.cache/tmp/oh68-mesure/captures ~/.cache/tmp/oh68-corpus/degrades.pdf ~/.cache/tmp/oh68-corpus/lo/*.pdf ~/.cache/tmp/oh68-corpus/chrome/*.pdf 2>&1 | tee ~/.cache/tmp/oh68-mesure/apres.md | tail -40` → `OH68 SSIM : OK` ;
`nice -n 19 node scripts/essais/oh68-pdf-degrades-navigateur.mjs --captures --corpus 2>&1 | tail -15` → `OH68 PDF dégradés : OK` ; `ls docs/design/captures/imports-pdf-degrades/*.png | wc -l` ≥ 6 ;
`bash ~/.cache/tmp/oh68-mesure/wasm.sh 2>&1 | tail -1`.

**Preuve visuelle.** Lectures d'abord : `state` du fichier enregistré (`shape.gradient[0]="linear"`, `image.clipped=true`, nombre d'images `zones/`) ; puis captures à décrire :
`diapo-fond-degrade-lo.png` (fond dégradé, titre modifiable), `formes-degrades-chrome.png` (rect linéaire, rond radial), `forme-deplacee.png`, `image-cercle.png`, `logo-trou.png` (trou vide), `motif-repli.png` (image de repli à sa place, sans débord).

**Contraintes (recopiées).** GC1 travail séquentiel dans le clone `/home/adminjd/.cache/tmp/oh68-clone`, aucun worktree par tâche. GC2 `export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH; export CARGO_BUILD_JOBS=2`, tout en `nice -n 19`, `CARGO_TARGET_DIR` jamais fixé, suite complète par `node ~/.claude/scripts/vm/suite-vm.cjs -- <commande>` (un test isolé s'en passe), aucun `tauri build`. GC3 tests rouges d'abord ; aucun seuil ni délai relevé, aucun test désactivé, aucun plafond Wasm touché, pas d'`opt-level = "z"`. GC5 `git add` fichier par fichier, jamais `-A`, `.` ni `commit -a` ; message en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; `git push origin feat/oh68-pdf-degrades` après la tâche, sans `--force`. GC10 commandes bornées (`… 2>&1 | tail -20`), motif d'échec `FAIL `, `error[`, `test result: FAILED`, code non nul. GC12 une ligne `Réutilisation : appelé <module>` ou `Réutilisation : écart — <pourquoi>` par ligne `Réutilise :`. GC8 aucun fichier téléchargé dans le dépôt ; corpus et mesures hors dépôt (`~/.cache/tmp/oh68-*`), sauf petits PDF de test fabriqués par code. Précisions de la tâche : GC1, GC2 (`suite-vm.cjs` pour le build et les suites), GC3 (aucun seuil relevé : un SSIM sous l'avant est un échec à rapporter, pas un seuil à changer), GC4 (ligne wasm.sh ; marge < 40 960 o : arrêt), GC5, GC8 (corpus et mesures hors dépôt ; seules les captures et les docs entrent), GC10, GC12.

**Interdits.** Ne pas reconstruire `oh68-dist-avant` ; ne pas commiter le corpus ni les PNG de `~/.cache/tmp`.

**Terminé quand.** `OH68 SSIM : OK` ; `## Après` écrit (tableau, écarts par page, éléments avant → après, temps, tailles, marge Wasm, cumul D34) ; captures commitées.

**Étapes.**
- [ ] 1. Build ; mesure ; essai avec captures.
- [ ] 2. Écrire `## Après` et le bilan de `taille-wasm.md` (`OH68 : principal <o> (+<o> contre T2), formats <o>`).
- [ ] 3. Commit `docs(oh68): after measurement, captures and Wasm sizes` (captures une par une), push.
