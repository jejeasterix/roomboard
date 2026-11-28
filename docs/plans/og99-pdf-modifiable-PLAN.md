# OG99 — PDF modifiable (imports lot 1, vague 1) — plan d'exécution

> Exécution : étage 3 de nouvelle-feature — l'orchestrateur lit la table, une tâche = sa section.

| id | titre | dépend de | fichiers touchés | worktree | subagent | preuve | scénario | section |
|----|-------|-----------|------------------|----------|----------|--------|----------|---------|
| T1 | Table des polices et sonde « installée » | — | apps/web/src/core/fonts.ts, apps/web/src/core/fonts.test.ts, apps/web/src/platform/font-probe.ts, apps/web/src/platform/font-probe.test.ts | isolé | implementeur-tdd | web vitest `src/core/fonts.test.ts src/platform/font-probe.test.ts` : Tests ≥ 14 passed, `pickFont` présent ; `vocabulaire.test.ts` et `import-graph.test.ts` verts | S2 | #tache-t1 |
| T2 | Encodeur PNG | — | apps/web/src/platform/png-encode.ts, apps/web/src/platform/png-encode.test.ts | isolé | implementeur-tdd | web vitest `src/platform/png-encode.test.ts` : Tests ≥ 5 passed, `encodePng` présent | S1 | #tache-t2 |
| T3 | Fabriques des PDF d'essai et corpus OG58 porté | — | scripts/essais/fabriques/pdf.mjs, scripts/essais/fabriques/pdf.d.mts, scripts/essais/fabriques/og58-corpus.py, apps/web/src/platform/fabrique-pdf.test.ts | isolé | implementeur-tdd | web vitest `src/platform/fabrique-pdf.test.ts` : Tests ≥ 6 passed, `pdfDiapos` présent ; `python3 -I og58-corpus.py` écrit 2 fichiers | S1, S2, S4, S5 | #tache-t3 |
| T4 | Boîte « Comment importer ce PDF ? » | — | apps/web/src/app/pdf-mode.ts, apps/web/src/ui/PdfImportDialog.tsx, apps/web/src/ui/PdfImportDialog.test.tsx, apps/web/src/ui/rb.css | isolé | implementeur-tdd | web vitest `src/ui/PdfImportDialog.test.tsx` : Tests ≥ 10 passed, `D20` présent ; `RadioChoices.test.tsx`, `rb-css.test.ts`, `vocabulaire.test.ts` verts | S1, S3 | #tache-t4 |
| T5 | Extraction d'une page (pdf.js → textes, chemins, images) | T3 | apps/web/src/platform/pdf-objects.ts, apps/web/src/platform/pdf-objects.test.ts | isolé | concepteur-critique | web vitest `src/platform/pdf-objects.test.ts` : Tests ≥ 9 passed, `setTextMatrix` présent ; `import-graph.test.ts`, `vocabulaire.test.ts` verts | S1 | #tache-t5 |
| T6 | Page extraite vers le flux BoardList | T1, T2, T5 | apps/web/src/platform/pdf-board.ts, apps/web/src/platform/pdf-board.test.ts | isolé | implementeur-tdd | web vitest `src/platform/pdf-board.test.ts` : Tests ≥ 15 passed, `D12` présent ; `board-list.test.ts`, `import-graph.test.ts`, `vocabulaire.test.ts` verts | S1 | #tache-t6 |
| T7 | Worker d'extraction et `runStream` | T5, T6 | apps/web/src/platform/one-shot-worker.ts, apps/web/src/platform/one-shot-worker.test.ts, apps/web/src/platform/pdf-objects-reader.ts, apps/web/src/platform/pdf-objects-reader.test.ts, apps/web/src/platform/pdf-objects-worker.ts, apps/web/src/platform/pdfjs-worker.d.ts, apps/web/src/platform/pdf-render.ts | isolé | concepteur-critique | web vitest `src/platform/one-shot-worker.test.ts src/platform/pdf-objects-reader.test.ts` : Tests ≥ 19 passed, `runStream` et `parité` présents ; `board-reader.test.ts`, `pdf-render.test.ts`, `import-graph.test.ts` verts | S5 | #tache-t7 |
| T8 | Lecture modifiable et ouverture d'un PDF | T1, T4, T6, T7 | apps/web/src/app/pdf-editable.ts, apps/web/src/app/pdf-editable.test.ts, apps/web/src/app/open-export.ts, apps/web/src/app/open-export.test.ts, apps/web/src/app/board-io.ts, apps/web/src/app/board-io.test.ts | isolé | concepteur-critique | web vitest `src/app/pdf-editable.test.ts src/app/open-export.test.ts src/app/board-io.test.ts` : Tests ≥ 12 nouveaux passed, `PDF_SCAN_MESSAGE` présent ; `pdf-convert.test.ts` vert | S2, S4 | #tache-t8 |
| T9 | Branchement de la page (pont, espace de travail, App, amorce) | T1, T4, T7, T8 | apps/web/src/app/pdf-choice.ts, apps/web/src/app/pdf-choice.test.ts, apps/web/src/app/workspace.ts, apps/web/src/app/workspace.test.ts, apps/web/src/ui/App.tsx, apps/web/src/main.ts | isolé | implementeur-tdd | web vitest `src/app/pdf-choice.test.ts src/app/workspace.test.ts` : Tests ≥ 9 nouveaux passed, `askPdfMode` présent ; `import.test.ts`, `App.test.tsx`, `vocabulaire.test.ts` verts ; `tsc --noEmit` sans sortie | S1, S3 | #tache-t9 |
| T10 | CLI : option `--pdf editable \| page` | T3, T4, T7, T8 | apps/cli/src/main.ts, apps/cli/src/main.test.ts, apps/cli/src/session.ts, apps/cli/src/formats.ts, apps/cli/src/pdf.test.ts, scripts/essais/cli-essai.mjs | isolé | implementeur-tdd | cli vitest `src/pdf.test.ts src/main.test.ts src/formats.test.ts` (Wasm exigé) : Tests ≥ 3 nouveaux passed, `OG99` présent ; `node scripts/essais/cli-essai.mjs` : `CLI : OK` | S3 | #tache-t10 |
| T11 | Essai navigateur, mesures, captures, liste e2e | T3, T9, T10 | scripts/essais/og99-pdf-modifiable-navigateur.mjs, scripts/essais/commun.mjs, scripts/essais/c12-pdf-navigateur.mjs, scripts/essais/fonds-navigateur.mjs, scripts/essais/restes-og19-og14-og24-navigateur.mjs, scripts/essais/c16-office-navigateur.mjs, scripts/verifier.sh, scripts/tests/verifier-e2e.test.sh, docs/essais/og99-pdf-modifiable.md, docs/design/captures/imports-pdf/ | isolé | implementeur-tdd | `node scripts/essais/og99-pdf-modifiable-navigateur.mjs` : `OG99 PDF modifiable : OK` ; `verifier.sh --e2e` : `verifier.sh : e2e OK` | S1, S2, S3, S4, S5 | #tache-t11 |

**Vagues** (fichiers disjoints dans chaque vague) : V1 = T1, T2, T3, T4 · V2 = T5 · V3 = T6 · V4 = T7 · V5 = T8 · V6 = T9, T10 · V7 = T11. Un seul lot (11 tâches).

**Goal :** au dépôt ou à « Importer » d'un PDF, RoomBoard demande « Comment importer ce PDF ? » ; « Pouvoir modifier le texte et les images » (choisi d'office) pose chaque page en textes à segments, images déplaçables et formes simples par le flux BoardList d'OG89 ; « Garder la page telle quelle » garde l'import actuel.

**Architecture :** extraction pure côté TypeScript (`platform/pdf-objects.ts` puis `platform/pdf-board.ts`), jouée dans un Worker jetable à réponses multiples (`pdf-objects-worker.ts`, `runStream`) sur la page et en processus dans la CLI ; la page contrôle chaque flux par `decodeBoardList`, choisit les polices installées (`core/fonts.ts`, `platform/font-probe.ts`) et pose par `buildBoardDocument`. `openPdfDocument` porte le mode ; la boîte (`ui/PdfImportDialog.tsx`) est montée par `App` à travers le pont `app/pdf-choice.ts`. Aucun changement Rust.

**Tech Stack :** TypeScript, SolidJS 1.9, pdf.js 6.5.438 (`pdfjs-dist`), fflate 0.8.3, pdf-lib 1.17.1 (fabriques), Vitest 4, Playwright (essais), Node 22.

**Spec :** `docs/plans/og99-pdf-modifiable-cadrage.md` (fait foi) ; brief `~/pilotage/lancements/og99-roomboard-imports-pdf-modifiable.md` (libellés) ; prototype `~/.cache/tmp/og99-proto/`.

## Carte des fichiers

| fichier | rôle | tâche |
|---|---|---|
| `apps/web/src/core/fonts.ts` (neuf) | table des polices : nom PostScript → famille et genre, équivalents de même largeur, remplaçants par genre, choix de la police posée, message de remplacement (D15, D17, DA3) | T1 |
| `apps/web/src/platform/font-probe.ts` (neuf) | sonde « police installée » par mesure sur une toile injectée, avec cache (D16) | T1 |
| `apps/web/src/platform/png-encode.ts` (neuf) | PNG 8 bits gris, RVB ou RVBA par fflate (D11) | T2 |
| `scripts/essais/fabriques/pdf.mjs` (+ `.d.mts`) | quatre fabriques pdf-lib `pdfDiapos`, `pdfPolices`, `pdfScan`, `pdfDense`, et la mise en page `DIAPOS` lue par les essais (D27) | T3 |
| `scripts/essais/fabriques/og58-corpus.py` (neuf) | `fabriquer.py` porté (parties diapos et polices) pour `--corpus-og58` (D27, DA6) | T3 |
| `apps/web/src/app/pdf-mode.ts` (neuf) | type `PdfImportMode` partagé par la boîte, l'ouverture, la page et la CLI | T4 |
| `apps/web/src/ui/PdfImportDialog.tsx` (neuf) + `ui/rb.css` (ajout) | la boîte, ses gestes et son clavier (D19, D20) | T4 |
| `apps/web/src/platform/pdf-objects.ts` (neuf) | `extractPdfPage` : opérateurs et texte de pdf.js → textes, lignes, paragraphes, chemins classés, images (D8, D9, D11, D12) | T5 |
| `apps/web/src/platform/pdf-board.ts` (neuf) | `pdfPageToBoard` : page extraite → `BoardListPage`, PNG, polices vues, caractères visibles (D9 à D13) | T6 |
| `apps/web/src/platform/one-shot-worker.ts` (ajout) | `runStream` à côté de `runOnce` (D7) | T7 |
| `apps/web/src/platform/pdf-objects-reader.ts` (neuf) | corps du Worker (`pdfObjectsJob`, pré-passe du scan), contrôle des messages, client de la page, extraction en processus (D6, D7, D18, DA1, DA2) | T7 |
| `apps/web/src/platform/pdf-objects-worker.ts` (neuf) + `pdfjs-worker.d.ts` (neuf) | coquille du Worker : pdf.js joué dans le Worker | T7 |
| `apps/web/src/platform/pdf-render.ts` (une ligne) | `encryptedInfo` exporté pour la règle du PDF chiffré | T7 |
| `apps/web/src/app/pdf-editable.ts` (neuf) | `readEditablePdf` : extraction, contrôle, polices, pose, scan, refus, avis (D16 à D18, D24, D25, D26, DA5) | T8 |
| `apps/web/src/app/open-export.ts` (`openPdfDocument`) | paramètre `mode` (D24) | T8 |
| `apps/web/src/app/board-io.ts` (`BoardBuildDeps`, boucle des pages) | `yieldPage?` (D25) | T8 |
| `apps/web/src/app/pdf-choice.ts` (neuf) | pont page ↔ interface, file des questions (D22, D23) | T9 |
| `apps/web/src/app/workspace.ts` (`WorkspaceDeps`, `openPdf`) | `askPdfMode?`, `editable?` (D21) | T9 |
| `apps/web/src/ui/App.tsx`, `apps/web/src/main.ts` | montage de la boîte ; Worker, sonde, marque d'attente, mesures, pont | T9 |
| `apps/cli/src/main.ts`, `session.ts`, `formats.ts` (+ tests), `scripts/essais/cli-essai.mjs` | `--pdf editable \| page` sur `state`, `import`, `convert` (D30) | T10 |
| `scripts/essais/og99-pdf-modifiable-navigateur.mjs` (neuf), `commun.mjs` (`choosePdf`), 4 essais (une ligne chacun), `verifier.sh`, `scripts/tests/verifier-e2e.test.sh` | essai S1 à S5, réponse « telle quelle » des essais existants, liste e2e (D28, D29, D31) | T11 |
| `docs/essais/og99-pdf-modifiable.md` (neuf), `docs/design/captures/imports-pdf/` (neuf) | mesures, tailles, corpus OG58 ; captures 2x (D26, D31, D34) | T11 |

## Global Constraints

- G1 — Libellés mot pour mot (brief, D17, D18, D19) : titre « Comment importer ce PDF ? » ; choix 1 « Pouvoir modifier le texte et les images », sous-texte « Le texte, les images et les formes deviennent modifiables. La mise en page peut un peu changer. » ; choix 2 « Garder la page telle quelle », sous-texte « Chaque page arrive comme une image fidèle. Vous écrivez et dessinez par-dessus. » ; boutons « Importer » et « Annuler » ; « Police Calibri absente : remplacée par Carlito, de même largeur. » (gabarit `Police <PDF> absente : remplacée par <posée>, de même largeur.`, sans « , de même largeur » pour un remplaçant de genre, « Police <PDF> absente : remplacée par la police par défaut. » en dernier recours) ; « Ce PDF est une image scannée : son texte ne peut pas devenir modifiable. Il est importé tel quel. »
- G2 — Aucun mot interdit visible : « objets », « BoardList », « vectoriel », « métrique », « wasm », « OCR » ; aucune chaîne de `apps/web/src` hors tests ne contient un mot de `apps/web/vocabulaire-interdit.json` (objet, rendu, pixel, asset, …) sans la dispense `// vocabulaire : <raison>` sur la ligne d'avant, et seulement pour une chaîne jamais montrée ; `vocabulaire-dette.json` inchangé (D32).
- G3 — Tactile d'abord, clavier ensuite : cibles d'au moins 48 px, glisser aux événements de pointeur, aucun clic droit ni appui long nécessaire, chaque geste a son équivalent clavier (D20).
- G4 — Jetons de `docs/design/charte.md` (`--rf-*`, `--rb-*` définis dans `ui/rb.css`) et icônes Lucide du jeu `ui/icons.ts` (`text`, `wallpaper`, `check`) ; aucune couleur hors charte (D19).
- G5 — Vitest hors verrou ; un délai dépassé sous charge (pdf.js au-delà de 5 s) se rejoue seul avant de chercher un défaut ; aucun délai relevé ; aucun test désactivé, sauté ni seuil changé.
- G6 — Aucun PDF téléchargé ni commité : PDF fabriqués par `scripts/essais/fabriques/pdf.mjs` seulement (D27, D43 de cli-lot3).
- G7 — Aucune dépendance neuve (pdfjs-dist 6.5.438, fflate 0.8.3, pdf-lib 1.17.1) ; aucune dépendance GPL, AGPL ou LGPL (D33).
- G8 — Aucun changement Rust (`crates/**`) : les deux modules Wasm restent identiques à l'octet (D3, D34) ; empreinte S6 (`apps/web/src/engine/zone-s6-banc.test.ts`) : si elle bouge, relever le nouveau hash et l'écrire comme la PR 53 (D35).
- G9 — Couches : aucun fichier non-test de `platform/` n'importe `app/` ; aucun cycle dans `platform/` (garde `platform/import-graph.test.ts`) ; `core/` reste pur, sans DOM (DA3).
- G10 — Mesures du temps d'extraction et de pose par page et du glisser d'une page dense écrites dans `docs/essais/og99-pdf-modifiable.md` ; aucun chiffre à l'écran (D26).
- G11 — Captures 2x dans `docs/design/captures/imports-pdf/`, par `--captures` de l'essai, jamais par `verifier.sh` (D31).
- G12 — Commits : fichiers ajoutés un par un (jamais `git add -A`, `git add .` ni `git commit -a`) ; auteur `jejeasterix <jejeasterix@users.noreply.github.com>` ; message en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; aucun push forcé, tag ni release.
- G13 — CLI (D15 du profil, D30) : toute option neuve met à jour la CLI, sa ligne de `FORMAT_LOTS`, ses tests et `scripts/essais/cli-essai.mjs`.
- G14 — Charge de la VM : aucun build lourd hors de la règle de charge (`scripts/regle-charge.sh`) ; aucun `tauri build` ; `scripts/verifier.sh --e2e` seulement à T11, lancé détaché (`setsid nohup nice -n 19 bash scripts/verifier.sh --e2e > ~/.cache/tmp/og99-e2e.log 2>&1 &`).

## Review Focus

1. Page tournée (`/Rotate 90`) : les boîtes des textes et la taille de page suivent la rotation (largeur 792, hauteur 612), rien ne sort de la page. Test : T5 « Review Focus 1 », découle de D10 (échelle et format).
2. Une même image dessinée deux fois sur une page : un seul PNG, deux images posées au même chemin. Test : T6 « Review Focus 2 », découle de D11 (un fichier par image du PDF).
3. Nom de police avec `" \ ; { }` ou de plus de 48 caractères : nettoyé avant d'entrer dans un segment, jamais refusé par le cœur. Test : T6 « Review Focus 3 », découle de D4 (contraintes de `font`).
4. PDF chiffré, illisible ou sans page en mode modifiable : même message que le mode page, aucun onglet. Test : T8 « Review Focus 4 », découle de D24 (mêmes refus que `readPdfFile`).
5. Deux PDF déposés ensemble, ou le même nom deux fois : une boîte par fichier, dans l'ordre, choix 1 présélectionné à chaque fois. Test : T9 « Review Focus 5 », découle de D23.

## Commandes communes

- Dossier : `WT=~/.cache/tmp/og99-wt` (ou le worktree isolé que l'orchestrateur donne à la tâche ; toutes les commandes partent de `$WT`).
- Environnement : `export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH` ; worktree neuf : `pnpm install --frozen-lockfile` à la racine.
- Tests web, forme bornée : `cd "$WT" && pnpm --filter @roomboard/web exec vitest run <fichiers> --reporter=verbose 2>&1 | tail -60`. Motif de réussite : `Test Files  N passed (N)` et `Tests  M passed (M)` ; motif d'échec : `FAIL `, `failed`, code non nul.
- Types web : `cd "$WT" && pnpm --filter @roomboard/web exec tsc --noEmit 2>&1 | tail -20` (aucune ligne attendue).
- Tests CLI : `cd "$WT" && ROOMBOARD_WASM_REQUIRED=1 pnpm --filter @roomboard/cli exec vitest run <fichiers> --reporter=verbose 2>&1 | tail -60`.

---
<a id="tache-t1"></a>
### Tâche T1 — Table des polices et sonde « installée »

**Objectif.** Une table unique des polices (nom PostScript d'un PDF → famille et genre ; équivalents de même largeur ; remplaçants par genre ; choix de la police posée ; message de remplacement) et une sonde qui dit si une famille est installée sur ce poste. Sert S2 (les lignes de `polices.pdf` gardent leurs polices installées, un avis dit chaque police remplacée).

**Subagent :** implementeur-tdd. **Dossier :** `WT=~/.cache/tmp/og99-wt` (ou le worktree isolé donné par l'orchestrateur).

**Fichiers**
- Créer : `apps/web/src/core/fonts.ts`
- Créer : `apps/web/src/core/fonts.test.ts`
- Créer : `apps/web/src/platform/font-probe.ts`
- Créer : `apps/web/src/platform/font-probe.test.ts`

**Interfaces**
- Consomme : rien.
- Produit (utilisé par T6, T8, T9) :
  - `export type FontGenre = "sans" | "serif" | "mono";`
  - `export function pdfFontFamily(psName: string): { family: string; genre: FontGenre | null }`
  - `export function genreOfGeneric(generic: string | null | undefined): FontGenre | null`
  - `export function pickFont(family: string, genre: FontGenre | null, installed: (f: string) => boolean): { font: string | null; same: boolean; replaced: boolean }`
  - `export function fontReplacedMessage(from: string, to: string | null, same: boolean): string`
  - `export const FONT_EQUIVALENTS: ReadonlyMap<string, readonly string[]>` et `export const FONT_REPLACEMENTS: Readonly<Record<FontGenre, readonly string[]>>`
  - `export function createFontProbe(ctx: Pick<CanvasRenderingContext2D, "font" | "measureText">): (family: string) => boolean` (dans `platform/font-probe.ts`)
- Réutilise : aucun module existant (cadrage, « Table des polices » : `engine/text-layout.ts:24` suit une autre règle ; « Savoir si une police est installée » : `measureWith` passe par le repli Atkinson, inutilisable pour une sonde) — modules neufs `core/fonts.ts` et `platform/font-probe.ts` aux signatures du cadrage.

**Contraintes (recopiées de Global Constraints)**
- G1 — « Police Calibri absente : remplacée par Carlito, de même largeur. » ; gabarit `Police <PDF> absente : remplacée par <posée>, de même largeur.` ; sans « , de même largeur » pour un remplaçant de genre ; « Police <PDF> absente : remplacée par la police par défaut. » en dernier recours.
- G2 — aucune chaîne de `apps/web/src` hors tests ne contient un mot de `vocabulaire-interdit.json` sans dispense `// vocabulaire : <raison>` ; `vocabulaire-dette.json` inchangé.
- G5 — vitest hors verrou ; délai dépassé sous charge : rejouer seul ; aucun délai relevé ; aucun test désactivé ni seuil changé.
- G7 — aucune dépendance neuve.
- G9 — `core/fonts.ts` pur (aucun DOM) ; `platform/font-probe.ts` n'importe rien de `app/`.
- G12 — fichiers ajoutés un par un, auteur jejeasterix, message anglais avec `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

**Interdits.** Ne pas toucher `engine/text-layout.ts` ni `ui/tool-options.ts` (OH1 y branchera la table). Aucune police livrée (OH1). Aucun accès à `document` dans `core/`.

**Test et commande bornée**
`cd "$WT" && pnpm --filter @roomboard/web exec vitest run src/core/fonts.test.ts src/platform/font-probe.test.ts src/vocabulaire.test.ts src/platform/import-graph.test.ts --reporter=verbose 2>&1 | tail -60`
Preuve : `Test Files  4 passed (4)`, au moins 14 tests nouveaux, noms `pickFont` et `createFontProbe` présents.

**Critère « terminé ».** Les deux fichiers de test passent, `vocabulaire.test.ts` et `import-graph.test.ts` restent verts, `tsc --noEmit` ne sort rien. Le rapport porte : `Réutilisation : écart — aucun module existant (cadrage : modules neufs core/fonts.ts et platform/font-probe.ts)`.

**Étapes**

- [ ] **Étape 1 : écrire le test de la table (rouge)** — `apps/web/src/core/fonts.test.ts`

```ts
import { describe, expect, it } from "vitest";
import { FONT_EQUIVALENTS, FONT_REPLACEMENTS, fontReplacedMessage, genreOfGeneric, pdfFontFamily, pickFont } from "./fonts";

describe("table des polices (OG99, D15)", () => {
  it("pdfFontFamily : préfixe ABCDEF+, graisse et style, MT/PS retirés, CamelCase séparé", () => {
    expect(pdfFontFamily("ABCDEF+TimesNewRomanPS-BoldMT")).toEqual({ family: "Times New Roman", genre: "serif" });
    expect(pdfFontFamily("Calibri-Bold")).toEqual({ family: "Calibri", genre: "sans" });
    expect(pdfFontFamily("ArialMT")).toEqual({ family: "Arial", genre: "sans" });
    expect(pdfFontFamily("Arial,Bold")).toEqual({ family: "Arial", genre: "sans" });
    expect(pdfFontFamily("CourierNewPSMT")).toEqual({ family: "Courier New", genre: "mono" });
    expect(pdfFontFamily("ComicSansMS-Italic")).toEqual({ family: "Comic Sans MS", genre: "sans" });
    expect(pdfFontFamily("Lato-Bold")).toEqual({ family: "Lato", genre: "sans" });
    expect(pdfFontFamily("Helvetica-Oblique")).toEqual({ family: "Helvetica", genre: "sans" });
    expect(pdfFontFamily("ArialNarrow")).toEqual({ family: "Arial Narrow", genre: "sans" });
    expect(pdfFontFamily("NimbusMonoPS-Regular")).toEqual({ family: "Nimbus Mono PS", genre: "mono" });
    expect(pdfFontFamily("DejaVuSans-Bold")).toEqual({ family: "DejaVu Sans", genre: "sans" });
    expect(pdfFontFamily("XYZABC+MyriadPro-Regular")).toEqual({ family: "Myriad Pro", genre: null });
  });
  it("genreOfGeneric : repli de pdf.js → genre ; inconnu → null", () => {
    expect([genreOfGeneric("sans-serif"), genreOfGeneric("serif"), genreOfGeneric("monospace"), genreOfGeneric("cursive"), genreOfGeneric(null)]).toEqual(["sans", "serif", "mono", null, null]);
  });
  it("équivalents de même largeur (D15)", () => {
    expect(FONT_EQUIVALENTS.get("Calibri")).toEqual(["Carlito"]);
    expect(FONT_EQUIVALENTS.get("Cambria")).toEqual(["Caladea"]);
    expect(FONT_EQUIVALENTS.get("Arial")).toEqual(["Liberation Sans", "Arimo"]);
    expect(FONT_EQUIVALENTS.get("Helvetica")).toEqual(["Liberation Sans", "Arimo"]);
    expect(FONT_EQUIVALENTS.get("Times New Roman")).toEqual(["Liberation Serif", "Tinos"]);
    expect(FONT_EQUIVALENTS.get("Times")).toEqual(["Liberation Serif", "Tinos"]);
    expect(FONT_EQUIVALENTS.get("Courier New")).toEqual(["Liberation Mono", "Cousine"]);
    expect(FONT_EQUIVALENTS.get("Courier")).toEqual(["Liberation Mono", "Cousine"]);
    expect(FONT_EQUIVALENTS.get("Arial Narrow")).toEqual(["Liberation Sans Narrow"]);
    expect(Object.keys(FONT_REPLACEMENTS).sort()).toEqual(["mono", "sans", "serif"]);
  });
});

describe("pickFont (OG99, D16)", () => {
  const only = (...fs: string[]) => (f: string): boolean => fs.includes(f);
  it("police du PDF installée : gardée, rien de remplacé", () => {
    expect(pickFont("Lato", "sans", only("Lato"))).toEqual({ font: "Lato", same: true, replaced: false });
  });
  it("sinon le premier équivalent installé, de même largeur", () => {
    expect(pickFont("Calibri", "sans", only("Carlito", "Liberation Sans"))).toEqual({ font: "Carlito", same: true, replaced: true });
    expect(pickFont("Times New Roman", "serif", only("Tinos"))).toEqual({ font: "Tinos", same: true, replaced: true });
  });
  it("sinon le premier remplaçant de son genre installé", () => {
    expect(pickFont("Calibri", "sans", only("Liberation Sans"))).toEqual({ font: "Liberation Sans", same: false, replaced: true });
    expect(pickFont("Comic Sans MS", "sans", only("DejaVu Sans"))).toEqual({ font: "DejaVu Sans", same: false, replaced: true });
    expect(pickFont("Courier New", "mono", only("DejaVu Sans Mono"))).toEqual({ font: "DejaVu Sans Mono", same: false, replaced: true });
  });
  it("sinon aucune police (défaut) ; genre inconnu : pas de remplaçant de genre", () => {
    expect(pickFont("Myriad Pro", null, only("Arial"))).toEqual({ font: null, same: false, replaced: true });
    expect(pickFont("Lato", "sans", () => false)).toEqual({ font: null, same: false, replaced: true });
  });
});

describe("fontReplacedMessage (OG99, D17)", () => {
  it("libellés mot pour mot", () => {
    expect(fontReplacedMessage("Calibri", "Carlito", true)).toBe("Police Calibri absente : remplacée par Carlito, de même largeur.");
    expect(fontReplacedMessage("Lato", "Liberation Sans", false)).toBe("Police Lato absente : remplacée par Liberation Sans.");
    expect(fontReplacedMessage("Myriad Pro", null, false)).toBe("Police Myriad Pro absente : remplacée par la police par défaut.");
  });
});
```

- [ ] **Étape 2 : lancer, constater l'échec**
`cd "$WT" && pnpm --filter @roomboard/web exec vitest run src/core/fonts.test.ts 2>&1 | tail -20` — attendu : `FAIL`, « Failed to resolve import "./fonts" ».

- [ ] **Étape 3 : écrire `apps/web/src/core/fonts.ts`**

```ts
/**
 * Table des polices (OG99, D15 à D17, DA3) : nom PostScript d'un PDF → famille et genre, équivalents de même largeur,
 * remplaçants par genre, choix de la police posée et message de remplacement. Pur (aucun DOM) : la réponse « installée »
 * vient de l'appelant (`platform/font-probe.ts` sur la page ; toujours vrai dans la CLI, H2-9). Table unique qu'OH1
 * étendra pour les autres lecteurs d'import et le rendu.
 */
export type FontGenre = "sans" | "serif" | "mono";

/** Familles connues, écrites comme le système les nomme, et leur genre. */
const KNOWN: ReadonlyArray<readonly [string, FontGenre]> = [
  ["Arial", "sans"], ["Arial Narrow", "sans"], ["Helvetica", "sans"], ["Calibri", "sans"], ["Carlito", "sans"],
  ["Verdana", "sans"], ["Tahoma", "sans"], ["Segoe UI", "sans"], ["Lato", "sans"], ["Comic Sans MS", "sans"],
  ["Liberation Sans", "sans"], ["Liberation Sans Narrow", "sans"], ["Arimo", "sans"], ["DejaVu Sans", "sans"],
  ["Noto Sans", "sans"], ["Nimbus Sans", "sans"], ["Nimbus Sans Narrow", "sans"], ["Open Sans", "sans"], ["Roboto", "sans"],
  ["Times New Roman", "serif"], ["Times", "serif"], ["Cambria", "serif"], ["Caladea", "serif"], ["Georgia", "serif"],
  ["Garamond", "serif"], ["Palatino", "serif"], ["Liberation Serif", "serif"], ["Tinos", "serif"], ["DejaVu Serif", "serif"],
  ["Noto Serif", "serif"], ["Nimbus Roman", "serif"], ["C059", "serif"], ["P052", "serif"],
  ["Courier New", "mono"], ["Courier", "mono"], ["Consolas", "mono"], ["Liberation Mono", "mono"], ["Cousine", "mono"],
  ["DejaVu Sans Mono", "mono"], ["Noto Sans Mono", "mono"], ["Nimbus Mono PS", "mono"],
];
const compact = (s: string): string => s.toLowerCase().replace(/[\s_-]+/g, "");
const KNOWN_BY_KEY: ReadonlyMap<string, readonly [string, FontGenre]> = new Map(KNOWN.map((k) => [compact(k[0]), k]));

/** D15 : équivalents de même largeur, dans l'ordre de préférence. */
export const FONT_EQUIVALENTS: ReadonlyMap<string, readonly string[]> = new Map<string, readonly string[]>([
  ["Calibri", ["Carlito"]],
  ["Cambria", ["Caladea"]],
  ["Arial", ["Liberation Sans", "Arimo"]],
  ["Helvetica", ["Liberation Sans", "Arimo"]],
  ["Times New Roman", ["Liberation Serif", "Tinos"]],
  ["Times", ["Liberation Serif", "Tinos"]],
  ["Courier New", ["Liberation Mono", "Cousine"]],
  ["Courier", ["Liberation Mono", "Cousine"]],
  ["Arial Narrow", ["Liberation Sans Narrow"]],
]);

/** D15 : remplaçants par genre, des plus répandus (Windows, macOS) aux polices libres (Linux). */
export const FONT_REPLACEMENTS: Readonly<Record<FontGenre, readonly string[]>> = {
  sans: ["Arial", "Liberation Sans", "Arimo", "Helvetica", "DejaVu Sans", "Noto Sans"],
  serif: ["Times New Roman", "Liberation Serif", "Tinos", "Times", "DejaVu Serif", "Noto Serif"],
  mono: ["Courier New", "Liberation Mono", "Cousine", "Courier", "DejaVu Sans Mono", "Noto Sans Mono"],
};

const STYLE_SUFFIX = /(?:Bold|Italic|Oblique|Regular|Light|Medium|Semibold|SemiBold|Black|Book|Roman)+$/;

/** Genre lu dans le nom ; mono d'abord (DejaVuSansMono), puis sans (DejaVuSans), puis serif. */
function genreOfName(name: string): FontGenre | null {
  const low = name.toLowerCase();
  if (/mono|courier|consol|typewriter|cmtt/.test(low)) return "mono";
  if (/sans|arial|helvet|calibri|verdana|tahoma|segoe|lato|gothic|grotesk/.test(low)) return "sans";
  if (/serif|times|roman|georgia|garamond|cambria|caslon|palatino|minion|cmr/.test(low)) return "serif";
  return null;
}

/** D15 : `TimesNewRomanPS-BoldMT` → `Times New Roman` ; préfixe de sous-ensemble retiré. */
export function pdfFontFamily(psName: string): { family: string; genre: FontGenre | null } {
  const bare = psName.replace(/^[A-Z]{6}\+/, "").trim();
  const base = (bare.split(/[-,]/)[0] ?? bare).trim();
  const stripped = base.replace(/(?:PS|MT)+$/, "");
  const known = KNOWN_BY_KEY.get(compact(base)) ?? KNOWN_BY_KEY.get(compact(stripped)) ?? KNOWN_BY_KEY.get(compact(stripped.replace(STYLE_SUFFIX, "")));
  if (known !== undefined) return { family: known[0], genre: known[1] };
  const family = (stripped || base || bare).replace(/([a-z])([A-Z])/g, "$1 $2").replace(/\s+/g, " ").trim();
  return { family, genre: genreOfName(bare) };
}

/** Repli générique de pdf.js (`sans-serif`, `serif`, `monospace`) → genre. */
export function genreOfGeneric(generic: string | null | undefined): FontGenre | null {
  return generic === "sans-serif" ? "sans" : generic === "serif" ? "serif" : generic === "monospace" ? "mono" : null;
}

/** D16 : police du PDF si installée ; sinon premier équivalent installé ; sinon premier remplaçant de son genre ; sinon
 *  aucune (segment sans `font`, police par défaut). `same` : même largeur (police du PDF ou équivalent). */
export function pickFont(family: string, genre: FontGenre | null, installed: (f: string) => boolean): { font: string | null; same: boolean; replaced: boolean } {
  if (installed(family)) return { font: family, same: true, replaced: false };
  for (const f of FONT_EQUIVALENTS.get(family) ?? []) if (installed(f)) return { font: f, same: true, replaced: true };
  if (genre !== null) for (const f of FONT_REPLACEMENTS[genre]) if (f !== family && installed(f)) return { font: f, same: false, replaced: true };
  return { font: null, same: false, replaced: true };
}

/** D17 : une ligne par police remplacée, dans le message des avis de l'import. */
export function fontReplacedMessage(from: string, to: string | null, same: boolean): string {
  if (to === null) return `Police ${from} absente : remplacée par la police par défaut.`;
  return same ? `Police ${from} absente : remplacée par ${to}, de même largeur.` : `Police ${from} absente : remplacée par ${to}.`;
}
```

- [ ] **Étape 4 : lancer, constater la réussite**
`cd "$WT" && pnpm --filter @roomboard/web exec vitest run src/core/fonts.test.ts --reporter=verbose 2>&1 | tail -30` — attendu : `Tests  8 passed (8)`.

- [ ] **Étape 5 : écrire le test de la sonde (rouge)** — `apps/web/src/platform/font-probe.test.ts`

```ts
import { describe, expect, it } from "vitest";
import { createFontProbe } from "./font-probe";

/** Toile simulée : largeur 100 (monospace), 110 (serif), 120 (sans-serif), + 7 si la famille demandée est « installée ». */
function fakeCtx(installed: readonly string[]) {
  const fonts: string[] = [];
  const ctx = {
    font: "",
    measureText(_text: string): TextMetrics {
      fonts.push(this.font);
      const generic = this.font.includes("monospace") ? 100 : this.font.includes("sans-serif") ? 120 : 110;
      const hit = installed.some((f) => this.font.includes(`"${f}"`));
      return { width: hit ? generic + 7 : generic } as TextMetrics;
    },
  };
  return { ctx, fonts };
}

describe("sonde des polices installées (OG99, D16)", () => {
  it("createFontProbe : vraie si la largeur change pour un des trois génériques, fausse sinon", () => {
    const { ctx } = fakeCtx(["Lato"]);
    const installed = createFontProbe(ctx);
    expect([installed("Lato"), installed("Calibri")]).toEqual([true, false]);
  });
  it("createFontProbe : famille entre guillemets, suivie du générique (aucune autre forme essayée)", () => {
    const { ctx, fonts } = fakeCtx([]);
    createFontProbe(ctx)("Liberation Sans");
    expect(fonts).toContain('40px "Liberation Sans", monospace');
    expect(fonts).toContain('40px "Liberation Sans", serif');
    expect(fonts).toContain('40px "Liberation Sans", sans-serif');
  });
  it("createFontProbe : réponse gardée en cache (une seule mesure par famille et par générique)", () => {
    const { ctx, fonts } = fakeCtx(["Lato"]);
    const installed = createFontProbe(ctx);
    installed("Lato");
    const n = fonts.length;
    expect(installed("Lato")).toBe(true);
    expect(fonts.length).toBe(n);
  });
  it("createFontProbe : nom vide faux ; guillemets et barres obliques retirés du nom mesuré", () => {
    const { ctx, fonts } = fakeCtx(["Lato"]);
    const installed = createFontProbe(ctx);
    expect(installed("  ")).toBe(false);
    expect(installed('La"to\\')).toBe(true);
    expect(fonts.some((f) => f.includes('"Lato"'))).toBe(true);
  });
});
```

- [ ] **Étape 6 : lancer, constater l'échec**
`cd "$WT" && pnpm --filter @roomboard/web exec vitest run src/platform/font-probe.test.ts 2>&1 | tail -20` — attendu : `FAIL`, import `./font-probe` introuvable.

- [ ] **Étape 7 : écrire `apps/web/src/platform/font-probe.ts`**

```ts
/**
 * Sonde « police installée » (OG99, D16, DA3) : une famille est absente si la largeur d'un texte témoin reste celle du
 * générique seul pour `monospace`, `serif` et `sans-serif`. Toile injectée (page : contexte 2D d'une toile hors document) ;
 * réponse gardée par famille. Non vérifiée hors Chromium (H2-2).
 */
const SAMPLE = "mmmmmmmmmmlli WWW 0123456789";
const GENERICS = ["monospace", "serif", "sans-serif"] as const;
const SIZE = 40;

export function createFontProbe(ctx: Pick<CanvasRenderingContext2D, "font" | "measureText">): (family: string) => boolean {
  const cache = new Map<string, boolean>();
  let base: number[] | null = null;
  const width = (font: string): number => {
    ctx.font = font;
    return ctx.measureText(SAMPLE).width;
  };
  return (family) => {
    const name = family.replace(/["\\]/g, "").trim();
    if (name === "") return false;
    const known = cache.get(name);
    if (known !== undefined) return known;
    base ??= GENERICS.map((g) => width(`${SIZE}px ${g}`));
    const seen = base;
    const found = GENERICS.some((g, i) => width(`${SIZE}px "${name}", ${g}`) !== seen[i]);
    cache.set(name, found);
    return found;
  };
}
```

- [ ] **Étape 8 : lancer la preuve bornée**
`cd "$WT" && pnpm --filter @roomboard/web exec vitest run src/core/fonts.test.ts src/platform/font-probe.test.ts src/vocabulaire.test.ts src/platform/import-graph.test.ts --reporter=verbose 2>&1 | tail -60` — attendu : `Test Files  4 passed (4)` ; puis `cd "$WT" && pnpm --filter @roomboard/web exec tsc --noEmit 2>&1 | tail -20` : aucune ligne.

- [ ] **Étape 9 : commit**

```bash
cd "$WT" && git add apps/web/src/core/fonts.ts && git add apps/web/src/core/fonts.test.ts && git add apps/web/src/platform/font-probe.ts && git add apps/web/src/platform/font-probe.test.ts && git commit --author="jejeasterix <jejeasterix@users.noreply.github.com>" -m "feat(fonts): font table for PDF imports and installed-font probe (OG99 T1)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
<a id="tache-t2"></a>
### Tâche T2 — Encodeur PNG

**Objectif.** Encoder en PNG 8 bits (gris, RVB, RVBA) les images que pdf.js décode, pour qu'une image du PDF devienne un fichier `images/p<n>-<id>.png` déplaçable. Sert S1 (la photo de la page 3 suit le doigt).

**Subagent :** implementeur-tdd. **Dossier :** `WT=~/.cache/tmp/og99-wt` (ou le worktree isolé donné par l'orchestrateur).

**Fichiers**
- Créer : `apps/web/src/platform/png-encode.ts`
- Créer : `apps/web/src/platform/png-encode.test.ts`

**Interfaces**
- Consomme : `fflate` 0.8.3 (`zlibSync`), déjà dépendance d'`apps/web`.
- Produit (utilisé par T6) : `export function encodePng(w: number, h: number, channels: 1 | 3 | 4, data: Uint8Array): Uint8Array`
- Réutilise : aucun module existant (cadrage, « Encoder un PNG » : `image-import.ts:105` ne lit qu'un en-tête, `apps/cli/src/testing.ts:128` est un outil de test) — module neuf `platform/png-encode.ts` à la signature du cadrage.

**Contraintes (recopiées de Global Constraints)**
- G2 — aucune chaîne hors tests ne contient un mot de `vocabulaire-interdit.json` (« pixel » compris) sans dispense.
- G5 — vitest hors verrou ; aucun délai relevé ; aucun test désactivé ni seuil changé.
- G7 — aucune dépendance neuve (fflate 0.8.3 seulement).
- G9 — aucun import de `app/` depuis `platform/`.
- G12 — fichiers ajoutés un par un, auteur jejeasterix, `Co-Authored-By` en fin de message.

**Interdits.** Pas de `node:zlib` ni de `Buffer` dans `png-encode.ts` (il tourne dans le Worker de la page). Ne pas toucher `image-import.ts`.

**Test et commande bornée**
`cd "$WT" && pnpm --filter @roomboard/web exec vitest run src/platform/png-encode.test.ts src/vocabulaire.test.ts src/platform/import-graph.test.ts --reporter=verbose 2>&1 | tail -40`
Preuve : `Test Files  3 passed (3)`, au moins 5 tests `encodePng`.

**Critère « terminé ».** Tests verts, `tsc --noEmit` muet. Rapport : `Réutilisation : écart — aucun encodeur existant (cadrage : module neuf platform/png-encode.ts)`.

**Étapes**

- [ ] **Étape 1 : écrire le test (rouge)** — `apps/web/src/platform/png-encode.test.ts`

```ts
import { unzlibSync } from "fflate";
import { crc32 } from "node:zlib";
import { describe, expect, it } from "vitest";
import { encodePng } from "./png-encode";

interface Chunk { readonly type: string; readonly data: Uint8Array; readonly crcOk: boolean }
function chunks(png: Uint8Array): Chunk[] {
  const out: Chunk[] = [];
  const v = new DataView(png.buffer, png.byteOffset, png.byteLength);
  for (let at = 8; at < png.length; ) {
    const len = v.getUint32(at);
    const type = String.fromCharCode(...png.subarray(at + 4, at + 8));
    const data = png.subarray(at + 8, at + 8 + len);
    const crc = v.getUint32(at + 8 + len);
    out.push({ type, data, crcOk: crc32(png.subarray(at + 4, at + 8 + len)) === crc });
    at += 12 + len;
  }
  return out;
}

describe("encodePng (OG99, D11)", () => {
  it("encodePng : signature PNG, IHDR, IDAT, IEND ; CRC justes", () => {
    const png = encodePng(2, 2, 3, Uint8Array.from([255, 0, 0, 0, 255, 0, 0, 0, 255, 255, 255, 255]));
    expect([...png.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
    const cs = chunks(png);
    expect(cs.map((c) => c.type)).toEqual(["IHDR", "IDAT", "IEND"]);
    expect(cs.every((c) => c.crcOk)).toBe(true);
  });
  it("encodePng : IHDR = largeur, hauteur, 8 bits, type 0 (gris), 2 (RVB) ou 6 (RVBA), sans entrelacement", () => {
    const ihdr = (ch: 1 | 3 | 4) => chunks(encodePng(3, 2, ch, new Uint8Array(3 * 2 * ch)))[0]!.data;
    for (const [ch, type] of [[1, 0], [3, 2], [4, 6]] as const) {
      const d = ihdr(ch);
      const v = new DataView(d.buffer, d.byteOffset, d.byteLength);
      expect([v.getUint32(0), v.getUint32(4), d[8], d[9], d[10], d[11], d[12]]).toEqual([3, 2, 8, type, 0, 0, 0]);
    }
  });
  it("encodePng : IDAT redonne chaque ligne précédée du filtre 0", () => {
    const data = Uint8Array.from([1, 2, 3, 4, 5, 6, 7, 8]); // 2 × 1, RVBA
    const idat = chunks(encodePng(2, 1, 4, data)).find((c) => c.type === "IDAT")!.data;
    expect([...unzlibSync(idat)]).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
  });
  it("encodePng : taille nulle, négative ou non entière refusée", () => {
    expect(() => encodePng(0, 2, 3, new Uint8Array(0))).toThrow("image de 0 × 2 : taille invalide");
    expect(() => encodePng(2.5, 2, 3, new Uint8Array(30))).toThrow("taille invalide");
  });
  it("encodePng : données trop courtes refusées", () => {
    expect(() => encodePng(2, 2, 4, new Uint8Array(15))).toThrow("image de 2 × 2 : 15 octets pour 16 attendus");
  });
});
```

- [ ] **Étape 2 : lancer, constater l'échec**
`cd "$WT" && pnpm --filter @roomboard/web exec vitest run src/platform/png-encode.test.ts 2>&1 | tail -20` — attendu : `FAIL`, import `./png-encode` introuvable.

- [ ] **Étape 3 : écrire `apps/web/src/platform/png-encode.ts`**

```ts
/**
 * Encodeur PNG (OG99, D11) : 8 bits par canal, gris (type 0), RVB (2) ou RVBA (6), filtre 0, sans entrelacement, IDAT
 * compressé par fflate. Feuille sans DOM : appelé dans le Worker d'extraction des PDF (`pdf-board.ts`).
 */
import { zlibSync } from "fflate";

const SIGNATURE = Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10);
const COLOR_TYPE: Readonly<Record<1 | 3 | 4, number>> = { 1: 0, 3: 2, 4: 6 };

let table: Uint32Array | null = null;
function crcTable(): Uint32Array {
  if (table !== null) return table;
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  table = t;
  return t;
}
function crc32(bytes: Uint8Array): number {
  const t = crcTable();
  let c = 0xffffffff;
  for (const b of bytes) c = t[(c ^ b) & 255]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const v = new DataView(out.buffer);
  v.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  v.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}

export function encodePng(w: number, h: number, channels: 1 | 3 | 4, data: Uint8Array): Uint8Array {
  if (!Number.isInteger(w) || !Number.isInteger(h) || w <= 0 || h <= 0) throw new Error(`image de ${w} × ${h} : taille invalide`);
  const row = w * channels;
  if (data.length < row * h) throw new Error(`image de ${w} × ${h} : ${data.length} octets pour ${row * h} attendus`);
  const raw = new Uint8Array((row + 1) * h);
  for (let y = 0; y < h; y++) raw.set(data.subarray(y * row, (y + 1) * row), y * (row + 1) + 1);
  const ihdr = new Uint8Array(13);
  const v = new DataView(ihdr.buffer);
  v.setUint32(0, w);
  v.setUint32(4, h);
  ihdr[8] = 8;
  ihdr[9] = COLOR_TYPE[channels];
  const parts = [SIGNATURE, chunk("IHDR", ihdr), chunk("IDAT", zlibSync(raw, { level: 6 })), chunk("IEND", new Uint8Array(0))];
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}
```

- [ ] **Étape 4 : lancer la preuve bornée**
`cd "$WT" && pnpm --filter @roomboard/web exec vitest run src/platform/png-encode.test.ts src/vocabulaire.test.ts src/platform/import-graph.test.ts --reporter=verbose 2>&1 | tail -40` — attendu : `Test Files  3 passed (3)` ; `tsc --noEmit` muet.

- [ ] **Étape 5 : commit**

```bash
cd "$WT" && git add apps/web/src/platform/png-encode.ts && git add apps/web/src/platform/png-encode.test.ts && git commit --author="jejeasterix <jejeasterix@users.noreply.github.com>" -m "feat(pdf): 8-bit PNG encoder for extracted PDF images (OG99 T2)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
<a id="tache-t3"></a>
### Tâche T3 — Fabriques des PDF d'essai et corpus OG58 porté

**Objectif.** Quatre PDF fabriqués par pdf-lib, au contenu de `fabriquer.py` d'OG58 (diapositives à formes, photo et tableau ; polices citées sans être incluses ; scan ; page dense), la mise en page `DIAPOS` que les essais lisent pour savoir où toucher, et `fabriquer.py` porté (parties diapos et polices) pour la preuve du corpus d'OG58. Aucun PDF suivi. Sert S1, S2, S4, S5.

**Subagent :** implementeur-tdd. **Dossier :** `WT=~/.cache/tmp/og99-wt` (ou le worktree isolé donné par l'orchestrateur).

**Fichiers**
- Modifier : `scripts/essais/fabriques/pdf.mjs` (ajout à la fin ; `pdfPages`, `readPdf`, `readLibs` inchangés)
- Modifier : `scripts/essais/fabriques/pdf.d.mts` (ajout à la fin)
- Créer : `scripts/essais/fabriques/og58-corpus.py`
- Modifier : `apps/web/src/platform/fabrique-pdf.test.ts` (nouveau `describe` ; les deux tests actuels inchangés)

**Interfaces**
- Consomme : pdf-lib 1.17.1 (module entier, `import * as pdfLib from "pdf-lib"` ou `web("pdf-lib")`).
- Produit (utilisé par T5, T6, T7, T10, T11) :
  - `export const DIAPOS` (mise en page, points PDF, repère haut-gauche) : `{ w: 792, h: 445.5, title: { x: 42, top: 28, size: 36 }, rect: { x: 57, top: 113, w: 198, h: 99 }, ellipse: { cx: 595, cy: 162.5, rx: 99, ry: 49.5 }, arrow: { x0: 264, x1: 440, y: 162.5, tip: 14 }, star: { cx: 396, cy: 330, r: 70 }, photo: { x: 42, top: 99, w: 340, h: 255 } }`
  - `export const POLICES` : six lignes `{ base, family, size, color }` (BaseFont `Calibri`, `Lato-Bold`, `ComicSansMS-Italic`, `ArialMT`, `TimesNewRomanPSMT`, `CourierNewPSMT`)
  - `export function pdfDiapos(lib: PdfDrawLib, png: Uint8Array): Promise<Uint8Array>` — 4 pages 792 × 445,5
  - `export function pdfPolices(lib: PdfDrawLib): Promise<Uint8Array>` — 1 page 612 × 792, six polices citées non incluses
  - `export function pdfScan(lib: PdfDrawLib, png: Uint8Array): Promise<Uint8Array>` — 1 page 612 × 792, une image pleine page, aucun texte
  - `export function pdfDense(lib: PdfDrawLib): Promise<Uint8Array>` — 1 page 612 × 792, deux colonnes, 200 éléments (60 textes, 60 carrés, 60 traits, 20 ellipses)
  - `og58-corpus.py <dossier> <png>` écrit `diapos.fodp` et `polices.fodt` (contenu de `fabriquer.py`, sections 3 et 4)
- Réutilise : `scripts/essais/fabriques/pdf.mjs:5` — fabrique `pdfPages(lib, n, label)` et sa forme de `lib` injectée (étendue par quatre fabriques, cadrage « Fabriquer des PDF »).

**Contraintes (recopiées de Global Constraints)**
- G6 — aucun PDF téléchargé ni commité ; fabriques seulement.
- G7 — aucune dépendance neuve (pdf-lib 1.17.1 déjà là).
- G5 — vitest hors verrou ; aucun délai relevé ; aucun test désactivé ni seuil changé (aucun `skipIf`).
- G12 — fichiers ajoutés un par un, auteur jejeasterix, `Co-Authored-By`.

**Interdits.** Ne pas modifier `pdfPages`, `readPdf`, `readLibs`. Aucun caractère hors WinAnsi dans les textes dessinés (pas de « → », « ₂ ») : pdf-lib lèverait. Ne pas appeler Python ni LibreOffice depuis vitest (le corpus est joué par T11, option `--corpus-og58`).

**Test et commande bornée**
`cd "$WT" && pnpm --filter @roomboard/web exec vitest run src/platform/fabrique-pdf.test.ts --reporter=verbose 2>&1 | tail -40`
Preuve : `Tests  6 passed (6)` (2 actuels + 4 nouveaux), noms `pdfDiapos`, `pdfPolices`, `pdfScan`, `pdfDense` présents.
Puis `cd "$WT" && d=$(mktemp -d) && python3 -c "import base64,sys;open(sys.argv[1],'wb').write(base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='))" "$d/p.png" && python3 -I scripts/essais/fabriques/og58-corpus.py "$d" "$d/p.png" && ls "$d" && rm -r "$d"` — attendu : `ok` puis `diapos.fodp  p.png  polices.fodt`.

**Critère « terminé ».** Les six tests passent ; la commande Python écrit les deux fichiers. Rapport : `Réutilisation : appelé scripts/essais/fabriques/pdf.mjs (forme de lib de pdfPages étendue)`.

**Étapes**

- [ ] **Étape 1 : écrire les tests (rouge)** — ajouter à la fin de `apps/web/src/platform/fabrique-pdf.test.ts` (et compléter l'import de la fabrique en tête : `import { DIAPOS, pdfDense, pdfDiapos, pdfPages, pdfPolices, pdfScan, readPdf } from "../../../../scripts/essais/fabriques/pdf.mjs";`, plus `import * as pdfLib from "pdf-lib";` et `import { crc32, deflateSync } from "node:zlib";`)

```ts
/** PNG RVB 8 bits `w × h` d'une seule couleur (essai seulement). */
function png(w: number, h: number, rgb: readonly [number, number, number]): Uint8Array {
  const chunk = (type: string, data: Buffer): Buffer => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type, "latin1"), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body));
    return Buffer.concat([len, body, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const row = Buffer.alloc(1 + 3 * w);
  for (let x = 0; x < w; x++) row.set(rgb, 1 + 3 * x);
  const raw = Buffer.concat(Array.from({ length: h }, () => row));
  return new Uint8Array(Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]));
}
const libs = async () => ({ pdfjs: await import("pdfjs-dist/legacy/build/pdf.mjs"), PDFDocument, PDFName, PDFDict, PDFStream, standardFontDataUrl: FONTS });

describe("fabriques PDF d'OG99 (D27)", () => {
  it("pdfDiapos : 4 pages 792 × 445,5, un titre par page, la photo en page 3 seule", async () => {
    const bytes = await pdfDiapos(pdfLib, png(200, 150, [40, 120, 200]));
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBe(4);
    expect(doc.getPage(0).getSize()).toEqual({ width: DIAPOS.w, height: DIAPOS.h });
    const r = await readPdf(bytes, await libs());
    expect(r.texts.map((t, i) => t.includes(["La respiration cellulaire", "Schéma du cycle", "Photo et légende", "Tableau des échanges"][i]!))).toEqual([true, true, true, true]);
    expect(r.texts[2]).toContain("Note en italique vert.");
    expect(r.overlays.map((o) => o.includes("/Image"))).toEqual([false, false, true, false]);
  });
  it("pdfPolices : six polices citées par leur nom, aucune incluse (ni FontFile ni FontFile2)", async () => {
    const bytes = await pdfPolices(pdfLib);
    const page = (await PDFDocument.load(bytes)).getPage(0);
    const fonts = page.node.Resources()!.lookup(PDFName.of("Font"), PDFDict);
    const dicts = fonts.keys().map((k) => fonts.lookup(k, PDFDict));
    expect(dicts.map((d) => String(d.get(PDFName.of("BaseFont"))))).toEqual(["/Calibri", "/Lato-Bold", "/ComicSansMS-Italic", "/ArialMT", "/TimesNewRomanPSMT", "/CourierNewPSMT"]);
    expect(dicts.every((d) => d.get(PDFName.of("FontDescriptor")) === undefined)).toBe(true);
    const r = await readPdf(bytes, await libs());
    expect(r.texts[0]).toContain("Police Calibri");
    expect(r.texts[0]).toContain("Police Courier New");
  });
  it("pdfScan : une page, aucun texte, une image", async () => {
    const bytes = await pdfScan(pdfLib, png(30, 40, [200, 200, 190]));
    const r = await readPdf(bytes, await libs());
    expect([r.pages, r.texts[0], r.overlays[0]]).toEqual([1, "", ["/Image"]]);
  });
  it("pdfDense : une page 612 × 792, 60 lignes de texte sur deux colonnes", async () => {
    const bytes = await pdfDense(pdfLib);
    expect((await PDFDocument.load(bytes)).getPage(0).getSize()).toEqual({ width: 612, height: 792 });
    const r = await readPdf(bytes, await libs());
    expect((r.texts[0]!.match(/texte dense de la page/g) ?? []).length).toBe(60);
    expect(r.texts[0]).toContain("Colonne 2, ligne 30");
  });
});
```

- [ ] **Étape 2 : lancer, constater l'échec**
`cd "$WT" && pnpm --filter @roomboard/web exec vitest run src/platform/fabrique-pdf.test.ts 2>&1 | tail -20` — attendu : `FAIL`, « does not provide an export named 'DIAPOS' » (ou `pdfDiapos is not a function`).

- [ ] **Étape 3 : ajouter à la fin de `scripts/essais/fabriques/pdf.mjs`**

```js
// ---- OG99 (cadrage og99-pdf-modifiable, D27) : contenu de fabriquer.py d'OG58, fabriqué par pdf-lib, aucun PDF suivi ----

/** `#rrggbb` → couleur pdf-lib. */
const hex = (lib, c) => {
  const n = parseInt(c.slice(1), 16);
  return lib.rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
};

/** Mise en page de `pdfDiapos` (points PDF, repère haut-gauche, comme diapos.fodp d'OG58 : 28 × 15,75 cm) ; les essais
 *  y lisent où toucher (S1, D29). */
export const DIAPOS = Object.freeze({
  w: 792,
  h: 445.5,
  title: Object.freeze({ x: 42, top: 28, size: 36 }),
  rect: Object.freeze({ x: 57, top: 113, w: 198, h: 99 }),
  ellipse: Object.freeze({ cx: 595, cy: 162.5, rx: 99, ry: 49.5 }),
  arrow: Object.freeze({ x0: 264, x1: 440, y: 162.5, tip: 14 }),
  star: Object.freeze({ cx: 396, cy: 330, r: 70 }),
  photo: Object.freeze({ x: 42, top: 99, w: 340, h: 255 }),
});

/**
 * Quatre diapositives 792 × 445,5 : 1. titre (Helvetica-Bold 40, #1f3864), trois puces (24), une ligne verte (#2e7d32) ;
 * 2. « Schéma du cycle », rectangle #4472c4 bordé #1f3864, ellipse #ed7d31, flèche #c00000 (trait puis pointe pleine
 * de même couleur), étoile remplie #4472c4 ; 3. « Photo et légende », la photo `png` (340 × 255), deux légendes et une
 * note en italique vert ; 4. « Tableau des échanges », tableau 3 × 3 en traits fins.
 */
export async function pdfDiapos(lib, png) {
  const d = await lib.PDFDocument.create();
  const regular = await d.embedFont(lib.StandardFonts.Helvetica);
  const bold = await d.embedFont(lib.StandardFonts.HelveticaBold);
  const oblique = await d.embedFont(lib.StandardFonts.HelveticaOblique);
  const { w, h } = DIAPOS;
  // y de pdf-lib : ligne de base ; `top` : haut du texte depuis le haut de la page (ligne de base à top + size).
  const text = (page, s, x, top, size, font, color) => page.drawText(s, { x, y: h - top - size, size, font, color: hex(lib, color) });
  const title = (page, s) => text(page, s, DIAPOS.title.x, DIAPOS.title.top, DIAPOS.title.size, bold, "#1f3864");

  const p1 = d.addPage([w, h]);
  text(p1, "La respiration cellulaire", 42, 28, 40, bold, "#1f3864");
  ["• Glucose + oxygène : énergie", "• Se produit dans les mitochondries", "• Rejette du dioxyde de carbone et de l'eau"].forEach((s, i) => text(p1, s, 42, 130 + 36 * i, 24, regular, "#000000"));
  text(p1, "Texte en Lato vert", 42, 260, 28, regular, "#2e7d32");

  const p2 = d.addPage([w, h]);
  title(p2, "Schéma du cycle");
  const r = DIAPOS.rect;
  p2.drawRectangle({ x: r.x, y: h - r.top - r.h, width: r.w, height: r.h, color: hex(lib, "#4472c4"), borderColor: hex(lib, "#1f3864"), borderWidth: 2.3 });
  text(p2, "Glucose", r.x + 60, r.top + 38, 20, regular, "#ffffff");
  const e = DIAPOS.ellipse;
  p2.drawEllipse({ x: e.cx, y: h - e.cy, xScale: e.rx, yScale: e.ry, color: hex(lib, "#ed7d31") });
  text(p2, "Énergie", e.cx - 36, e.cy - 10, 18, regular, "#000000");
  const a = DIAPOS.arrow;
  p2.drawLine({ start: { x: a.x0, y: h - a.y }, end: { x: a.x1, y: h - a.y }, thickness: 3.4, color: hex(lib, "#c00000") });
  p2.drawSvgPath(`M 0 -7 L ${a.tip} 0 L 0 7 Z`, { x: a.x1, y: h - a.y, color: hex(lib, "#c00000") });
  const s = DIAPOS.star;
  const star = Array.from({ length: 10 }, (_, k) => {
    const ang = -Math.PI / 2 + (k * Math.PI) / 5;
    const rad = k % 2 === 0 ? s.r : s.r * 0.4;
    return `${k === 0 ? "M" : "L"} ${(rad * Math.cos(ang)).toFixed(2)} ${(rad * Math.sin(ang)).toFixed(2)}`;
  }).join(" ");
  p2.drawSvgPath(`${star} Z`, { x: s.cx, y: h - s.cy, color: hex(lib, "#4472c4") });

  const p3 = d.addPage([w, h]);
  title(p3, "Photo et légende");
  const ph = DIAPOS.photo;
  p3.drawImage(await d.embedPng(png), { x: ph.x, y: h - ph.top - ph.h, width: ph.w, height: ph.h });
  text(p3, "Image posée à gauche.", 420, 140, 24, regular, "#000000");
  text(p3, "Légende verte", 420, 190, 28, regular, "#2e7d32");
  text(p3, "Note en italique vert.", 420, 240, 20, oblique, "#2e7d32");

  const p4 = d.addPage([w, h]);
  title(p4, "Tableau des échanges");
  const rows = [["Gaz", "Entrée", "Sortie"], ["O2", "oui", "non"], ["CO2", "non", "oui"]];
  const x0 = 85;
  const top0 = 113;
  const cw = 207;
  const ch = 57;
  const black = hex(lib, "#000000");
  for (let i = 0; i <= 3; i++) p4.drawLine({ start: { x: x0, y: h - top0 - i * ch }, end: { x: x0 + 3 * cw, y: h - top0 - i * ch }, thickness: 0.75, color: black });
  for (let j = 0; j <= 3; j++) p4.drawLine({ start: { x: x0 + j * cw, y: h - top0 }, end: { x: x0 + j * cw, y: h - top0 - 3 * ch }, thickness: 0.75, color: black });
  rows.forEach((row, i) => row.forEach((c, j) => text(p4, c, x0 + j * cw + 12, top0 + i * ch + 18, 20, i === 0 ? bold : regular, "#000000")));
  return d.save();
}

/** Polices de `pdfPolices` : nom écrit dans le PDF (BaseFont), famille lue par l'utilisateur, taille, couleur. */
export const POLICES = Object.freeze([
  Object.freeze({ base: "Calibri", family: "Calibri", size: 24, color: "#000000" }),
  Object.freeze({ base: "Lato-Bold", family: "Lato", size: 22, color: "#1f4e79" }),
  Object.freeze({ base: "ComicSansMS-Italic", family: "Comic Sans MS", size: 20, color: "#2e7d32" }),
  Object.freeze({ base: "ArialMT", family: "Arial", size: 18, color: "#000000" }),
  Object.freeze({ base: "TimesNewRomanPSMT", family: "Times New Roman", size: 16, color: "#c00000" }),
  Object.freeze({ base: "CourierNewPSMT", family: "Courier New", size: 14, color: "#000000" }),
]);

/** Une page 612 × 792, une ligne par police de `POLICES`, polices citées (TrueType, WinAnsi) sans être incluses. */
export async function pdfPolices(lib) {
  const d = await lib.PDFDocument.create();
  const page = d.addPage([612, 792]);
  POLICES.forEach((f, i) => {
    const ref = d.context.register(d.context.obj({ Type: "Font", Subtype: "TrueType", BaseFont: f.base, Encoding: "WinAnsiEncoding" }));
    const key = page.node.newFontDictionary(`F${i + 1}`, ref);
    const n = parseInt(f.color.slice(1), 16);
    page.pushOperators(
      lib.pushGraphicsState(),
      lib.beginText(),
      lib.setFillingRgbColor(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255),
      lib.setFontAndSize(key, f.size),
      lib.moveText(56, 720 - 60 * i),
      lib.showText(lib.PDFString.of(`Police ${f.family} : le vif renard brun 0123`)),
      lib.endText(),
      lib.popGraphicsState(),
    );
  });
  return d.save();
}

/** PDF « scanné » : une page 612 × 792, l'image `png` sur toute la page, aucun texte (D18). */
export async function pdfScan(lib, png) {
  const d = await lib.PDFDocument.create();
  const page = d.addPage([612, 792]);
  page.drawImage(await d.embedPng(png), { x: 0, y: 0, width: 612, height: 792 });
  return d.save();
}

/** Page dense (S5, H2-12) : 612 × 792, deux colonnes de 30 lignes (carré, texte Helvetica 9, trait gris dessous),
 *  20 ellipses en bas : 200 éléments. */
export async function pdfDense(lib) {
  const d = await lib.PDFDocument.create();
  const font = await d.embedFont(lib.StandardFonts.Helvetica);
  const page = d.addPage([612, 792]);
  const blue = hex(lib, "#1f4e79");
  const grey = hex(lib, "#bfbfbf");
  const orange = hex(lib, "#ed7d31");
  const black = hex(lib, "#000000");
  for (const [c, x] of [[0, 40], [1, 320]]) {
    for (let i = 0; i < 30; i++) {
      const y = 750 - 24 * i;
      page.drawRectangle({ x, y, width: 5, height: 5, color: blue });
      page.drawText(`Colonne ${c + 1}, ligne ${i + 1} : texte dense de la page`, { x: x + 10, y, size: 9, font, color: black });
      page.drawLine({ start: { x, y: y - 4 }, end: { x: x + 250, y: y - 4 }, thickness: 0.5, color: grey });
    }
  }
  for (let k = 0; k < 20; k++) page.drawEllipse({ x: 40 + 27 * k, y: 24, xScale: 8, yScale: 6, color: orange });
  return d.save();
}
```

- [ ] **Étape 4 : ajouter à la fin de `scripts/essais/fabriques/pdf.d.mts`**

```ts
// OG99 (D27) : fabriques au contenu de fabriquer.py d'OG58. Module pdf-lib entier passé (`import * as lib from "pdf-lib"`).
export interface PdfDrawLib extends PdfMakeLib {
  readonly StandardFonts: { readonly Helvetica: unknown; readonly HelveticaBold: unknown; readonly HelveticaOblique: unknown };
  readonly PDFString: { of(value: string): unknown };
  rgb(r: number, g: number, b: number): unknown;
  pushGraphicsState(): unknown;
  popGraphicsState(): unknown;
  beginText(): unknown;
  endText(): unknown;
  setFillingRgbColor(r: number, g: number, b: number): unknown;
  setFontAndSize(name: never, size: number): unknown;
  moveText(x: number, y: number): unknown;
  showText(text: never): unknown;
}
/** Mise en page de `pdfDiapos` (points PDF, repère haut-gauche). */
export const DIAPOS: {
  readonly w: number;
  readonly h: number;
  readonly title: { readonly x: number; readonly top: number; readonly size: number };
  readonly rect: { readonly x: number; readonly top: number; readonly w: number; readonly h: number };
  readonly ellipse: { readonly cx: number; readonly cy: number; readonly rx: number; readonly ry: number };
  readonly arrow: { readonly x0: number; readonly x1: number; readonly y: number; readonly tip: number };
  readonly star: { readonly cx: number; readonly cy: number; readonly r: number };
  readonly photo: { readonly x: number; readonly top: number; readonly w: number; readonly h: number };
};
export const POLICES: readonly { readonly base: string; readonly family: string; readonly size: number; readonly color: string }[];
/** Quatre diapositives 792 × 445,5 (texte, formes, photo, tableau). */
export function pdfDiapos(lib: PdfDrawLib, png: Uint8Array): Promise<Uint8Array>;
/** Une page, six polices citées non incluses. */
export function pdfPolices(lib: PdfDrawLib): Promise<Uint8Array>;
/** Une page, une image pleine page, aucun texte. */
export function pdfScan(lib: PdfDrawLib, png: Uint8Array): Promise<Uint8Array>;
/** Une page dense de 200 éléments sur deux colonnes. */
export function pdfDense(lib: PdfDrawLib): Promise<Uint8Array>;
```

- [ ] **Étape 5 : lancer, constater la réussite**
`cd "$WT" && pnpm --filter @roomboard/web exec vitest run src/platform/fabrique-pdf.test.ts --reporter=verbose 2>&1 | tail -40` — attendu : `Tests  6 passed (6)`. Si `newFontDictionary` manque (pdf-lib), le remplacer par `page.node.setFontDictionary(lib.PDFName.of(\`F${i + 1}\`), ref)` avec `const key = lib.PDFName.of(\`F${i + 1}\`)`, et ajouter `PDFName` à `PdfDrawLib` ; rien d'autre ne change.

- [ ] **Étape 6 : écrire `scripts/essais/fabriques/og58-corpus.py`** (portage des sections 3 et 4 de `~/.cache/tmp/og99-proto/fabriquer.py`)

```python
#!/usr/bin/env python3
"""Corpus d'OG58 porté (cadrage og99-pdf-modifiable, D27, DA6) : diapos.fodp et polices.fodt au contenu de fabriquer.py
d'OG58 (sections « Polices non standard » et « Présentation »). Converti en PDF par LibreOffice dans l'essai
og99-pdf-modifiable-navigateur.mjs --corpus-og58, jamais par verifier.sh. Aucun PDF n'est écrit ici.
Usage : python3 -I og58-corpus.py <dossier_sortie> <png_a_integrer>"""
import base64
import os
import sys

out, png = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
img = base64.b64encode(open(png, 'rb').read()).decode()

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


def doc(mime, fonts, styles, auto, body):
    return f'''<?xml version="1.0" encoding="UTF-8"?>
<office:document {NS} office:mimetype="{mime}">
<office:font-face-decls>{fonts}</office:font-face-decls>
<office:styles>{styles}</office:styles>
<office:automatic-styles>{auto}</office:automatic-styles>
<office:body>{body}</office:body>
</office:document>'''


def ff(*names):
    return ''.join(f'<style:font-face style:name="{n}" svg:font-family="\'{n}\'"/>' for n in names)


def par_style(name, font, size, align='start', bold=False, color='#000000'):
    b = ' fo:font-weight="bold"' if bold else ''
    return (f'<style:style style:name="{name}" style:family="paragraph"><style:paragraph-properties fo:text-align="{align}" '
            f'fo:margin-bottom="0.2cm"/><style:text-properties style:font-name="{font}" fo:font-size="{size}pt" fo:color="{color}"{b}/></style:style>')


def frame_img(name, w, h, extra=''):
    return (f'<draw:frame draw:name="{name}" svg:width="{w}cm" svg:height="{h}cm" {extra}>'
            f'<draw:image><office:binary-data>{img}</office:binary-data></draw:image></draw:frame>')


def tb(x, y, w, h, paras, st='gt'):
    return (f'<draw:frame draw:style-name="{st}" svg:x="{x}cm" svg:y="{y}cm" svg:width="{w}cm" svg:height="{h}cm"><draw:text-box>'
            + ''.join(f'<text:p text:style-name="{s}">{t}</text:p>' for s, t in paras) + '</draw:text-box></draw:frame>')


# Polices non standard (fabriquer.py, section 3).
fonts = ['Lato', 'Bitstream Charter', 'Courier 10 Pitch', 'C059', 'Nimbus Sans Narrow', 'Comic Sans MS']
auto = ''.join(par_style(f'F{i}', f, 16 + 2 * i) for i, f in enumerate(fonts))
body = '<office:text>' + ''.join(f'<text:p text:style-name="F{i}">Police {f} : Le vif renard brun saute par-dessus le chien paresseux 0123456789.</text:p>' for i, f in enumerate(fonts)) + '</office:text>'
open(f'{out}/polices.fodt', 'w').write(doc('application/vnd.oasis.opendocument.text', ff(*fonts), '', auto, body))

# Présentation : formes, image, texte, tableau (fabriquer.py, section 4).
ps = ('<style:style style:name="pr" style:family="presentation"><style:graphic-properties draw:stroke="none" draw:fill="none"/></style:style>'
      '<style:style style:name="g1" style:family="graphic"><style:graphic-properties draw:fill="solid" draw:fill-color="#4472c4" draw:stroke="solid" svg:stroke-color="#1f3864" svg:stroke-width="0.08cm"/><style:paragraph-properties fo:text-align="center"/><style:text-properties fo:color="#ffffff" fo:font-size="20pt" style:font-name="Liberation Sans"/></style:style>'
      '<style:style style:name="g2" style:family="graphic"><style:graphic-properties draw:fill="solid" draw:fill-color="#ed7d31" draw:stroke="none"/><style:text-properties fo:color="#000000" fo:font-size="18pt"/></style:style>'
      '<style:style style:name="g3" style:family="graphic"><style:graphic-properties draw:stroke="solid" svg:stroke-color="#c00000" svg:stroke-width="0.12cm" draw:marker-end="Arrow" draw:marker-end-width="0.5cm" draw:fill="none"/></style:style>'
      '<style:style style:name="gt" style:family="graphic"><style:graphic-properties draw:stroke="none" draw:fill="none"/></style:style>'
      + par_style('PT', 'Liberation Sans', 40, 'start', True, '#1f3864') + par_style('PB', 'Liberation Sans', 24) + par_style('PL', 'Lato', 28, 'start', False, '#2e7d32')
      + '<style:style style:name="dp" style:family="drawing-page"><style:drawing-page-properties draw:fill="solid" draw:fill-color="#ffffff"/></style:style>')
styles = ('<draw:marker draw:name="Arrow" svg:viewBox="0 0 20 30" svg:d="M10 0l-10 30h20z"/>'
          '<style:style style:name="Std" style:family="graphic"/>')
master = '<office:master-styles><style:master-page style:name="M" style:page-layout-name="PL"/></office:master-styles>'
pl = '<style:page-layout style:name="PL"><style:page-layout-properties fo:page-width="28cm" fo:page-height="15.75cm" style:print-orientation="landscape"/></style:page-layout>'

s1 = tb(1.5, 1, 25, 2.5, [('PT', 'La respiration cellulaire')]) + tb(1.5, 4, 25, 9, [('PB', '• Glucose + oxygène → énergie'), ('PB', '• Se produit dans les mitochondries'), ('PB', '• Rejette du dioxyde de carbone et de l\'eau'), ('PL', 'Texte en Lato vert')])
s2 = (tb(1.5, 0.6, 25, 2, [('PT', 'Schéma du cycle')])
      + '<draw:rect draw:style-name="g1" svg:x="2cm" svg:y="4cm" svg:width="7cm" svg:height="3.5cm"><text:p>Glucose</text:p></draw:rect>'
      + '<draw:ellipse draw:style-name="g2" svg:x="17cm" svg:y="4cm" svg:width="7cm" svg:height="3.5cm"><text:p>Énergie</text:p></draw:ellipse>'
      + '<draw:line draw:style-name="g3" svg:x1="9.3cm" svg:y1="5.75cm" svg:x2="16.7cm" svg:y2="5.75cm"/>'
      + '<draw:custom-shape draw:style-name="g1" svg:x="10cm" svg:y="9.5cm" svg:width="6cm" svg:height="4cm"><text:p>Étoile</text:p><draw:enhanced-geometry draw:type="star5" svg:viewBox="0 0 21600 21600"/></draw:custom-shape>')
s3 = tb(1.5, 0.6, 25, 2, [('PT', 'Photo et légende')]) + frame_img('Img', 12, 9, 'svg:x="1.5cm" svg:y="3.5cm"') + tb(15, 5, 11, 6, [('PB', 'Image intégrée au format PNG avec transparence, posée à gauche.'), ('PL', 'Légende verte')])
trows = [['Gaz', 'Entrée', 'Sortie'], ['O₂', 'oui', 'non'], ['CO₂', 'non', 'oui']]
s4 = tb(1.5, 0.6, 25, 2, [('PT', 'Tableau des échanges')]) + ('<draw:frame svg:x="3cm" svg:y="4cm" svg:width="20cm" svg:height="6cm"><table:table>'
      '<table:table-column table:number-columns-repeated="3"/>' + ''.join('<table:table-row>' + ''.join(f'<table:table-cell office:value-type="string"><text:p>{c}</text:p></table:table-cell>' for c in r) + '</table:table-row>' for r in trows)
      + '</table:table></draw:frame>')
body = '<office:presentation>' + ''.join(f'<draw:page draw:name="D{i+1}" draw:style-name="dp" draw:master-page-name="M">{s}</draw:page>' for i, s in enumerate([s1, s2, s3, s4])) + '</office:presentation>'
pres = doc('application/vnd.oasis.opendocument.presentation', ff('Liberation Sans', 'Lato'), styles, pl + ps, body).replace('</office:automatic-styles>', '</office:automatic-styles>' + master)
open(f'{out}/diapos.fodp', 'w').write(pres)
print('ok')
```

- [ ] **Étape 7 : jouer le script Python** — commande de la section « Test et commande bornée » ; attendu : `ok` puis `diapos.fodp  p.png  polices.fodt`.

- [ ] **Étape 8 : commit**

```bash
cd "$WT" && git add scripts/essais/fabriques/pdf.mjs && git add scripts/essais/fabriques/pdf.d.mts && git add scripts/essais/fabriques/og58-corpus.py && git add apps/web/src/platform/fabrique-pdf.test.ts && git commit --author="jejeasterix <jejeasterix@users.noreply.github.com>" -m "test(essais): pdf-lib fixtures for slides, fonts, scan and dense pages; OG58 corpus port (OG99 T3)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
<a id="tache-t4"></a>
### Tâche T4 — Boîte « Comment importer ce PDF ? »

**Objectif.** La boîte du choix au dépôt ou à « Importer » d'un PDF : deux cartes, « Pouvoir modifier le texte et les images » choisie d'office, « Importer » et « Annuler » de 48 px, au doigt et au clavier ; et le type `PdfImportMode` partagé. Sert S1 (la boîte s'ouvre, choix 1 choisi, toucher « Importer ») et S3 (flèche bas, Entrée ; Échap annule).

**Subagent :** implementeur-tdd. **Dossier :** `WT=~/.cache/tmp/og99-wt` (ou le worktree isolé donné par l'orchestrateur).

**Fichiers**
- Créer : `apps/web/src/app/pdf-mode.ts`
- Créer : `apps/web/src/ui/PdfImportDialog.tsx`
- Créer : `apps/web/src/ui/PdfImportDialog.test.tsx`
- Modifier : `apps/web/src/ui/rb.css` (ajout en fin de fichier ; aucune règle existante changée)

**Interfaces**
- Consomme : rien des autres tâches.
- Produit :
  - `app/pdf-mode.ts` : `export type PdfImportMode = "editable" | "page";` · `export const PDF_IMPORT_MODES: readonly PdfImportMode[]` · `export const isPdfImportMode = (v: unknown): v is PdfImportMode` (utilisés par T8, T9, T10)
  - `ui/PdfImportDialog.tsx` : `export function PdfImportDialog(props: PdfImportDialogProps): JSX.Element` avec `interface PdfImportDialogProps { readonly name?: string; choose(mode: PdfImportMode): void; cancel(): void }` ; constantes `PDF_DIALOG_TITLE`, `PDF_MODE_OPTIONS`, `PDF_IMPORT_LABEL`, `PDF_CANCEL_LABEL` (utilisés par T9). Sélecteurs d'essai (T11) : `[data-panel="pdf-import"]`, `[data-choice="editable"]`, `[data-choice="page"]`, `[data-pdf-action="import"]`, `[data-pdf-action="cancel"]`.
  - Écart à la signature du cadrage : `name?` ajouté (le nom du PDF montré sous le titre, une boîte par fichier quand plusieurs sont déposés, D23) ; `choose` et `cancel` inchangés.
- Réutilise : `apps/web/src/ui/RadioChoices.tsx:52` — `RadioChoices<T>({ name, label, look: "card", options, value, choose })` (cartes, flèches, un seul arrêt de tabulation).
- Réutilise : `apps/web/src/ui/BackgroundsDialog.tsx:41`, `:121-142`, `:214` — patron de modale (`role="dialog"`, `aria-modal`, piège du focus `FOCUSABLE`, `stopPropagation` des touches du moteur) ; aucune modale générique n'existe, module neuf `ui/PdfImportDialog.tsx` (cadrage, « Boîte modale »).

**Contraintes (recopiées de Global Constraints)**
- G1 — libellés mot pour mot : « Comment importer ce PDF ? » ; « Pouvoir modifier le texte et les images » / « Le texte, les images et les formes deviennent modifiables. La mise en page peut un peu changer. » ; « Garder la page telle quelle » / « Chaque page arrive comme une image fidèle. Vous écrivez et dessinez par-dessus. » ; « Importer » ; « Annuler ».
- G2 — aucun mot interdit visible (« objets », « BoardList », « vectoriel », « métrique », « wasm », « OCR ») ; aucun mot de `vocabulaire-interdit.json` ; dette inchangée.
- G3 — cibles d'au moins 48 px ; aucun clic droit ni appui long nécessaire ; chaque geste a son équivalent clavier (flèches, Entrée, Échap, Tab).
- G4 — jetons de la charte (`--rf-*`, `--rb-btn-m`) et icônes Lucide `text`, `wallpaper` (déjà dans `ui/icons.ts`).
- G5 — vitest hors verrou ; aucun délai relevé ; aucun test désactivé ni seuil changé.
- G11 — captures faites par T11 seulement.
- G12 — fichiers ajoutés un par un, auteur jejeasterix, `Co-Authored-By`.

**Interdits.** Ne pas modifier `RadioChoices.tsx`, `BackgroundsDialog.tsx`, `backgrounds.css` ni les règles `.rb-radios[data-look="card"]` (cadrage : cartes réutilisées telles quelles, `rb-css.test.ts` vert). Toucher le voile ne ferme pas (D20, H1-4).

**Test et commande bornée**
`cd "$WT" && pnpm --filter @roomboard/web exec vitest run src/ui/PdfImportDialog.test.tsx src/ui/RadioChoices.test.tsx src/ui/rb-css.test.ts src/vocabulaire.test.ts --reporter=verbose 2>&1 | tail -60`
Preuve : `Test Files  4 passed (4)`, au moins 10 tests de `PdfImportDialog` (noms `D19`, `D20` présents).

**Preuve visuelle.** Lectures d'abord, dans le test : `h2` = « Comment importer ce PDF ? », `[data-choice="editable"][aria-checked="true"]`, `document.activeElement === [data-choice="editable"]`. La capture 2x de la boîte (clair, focus clavier) est faite par T11 (`boite-clair.png`, `boite-focus-clavier.png`).

**Critère « terminé ».** Tests verts, `tsc --noEmit` muet. Rapport : `Réutilisation : appelé ui/RadioChoices.tsx (look card) ; patron ui/BackgroundsDialog.tsx repris (piège du focus, touches gardées)`.

**Étapes**

- [ ] **Étape 1 : écrire `apps/web/src/app/pdf-mode.ts`** (type seul, sans test propre : il est lu par le test de l'étape 2)

```ts
/** OG99 (D21, D30) : mode d'import d'un PDF — « editable » (texte, images et formes modifiables) ou « page » (chaque page
 *  en fond, l'import d'avant). Partagé par la boîte, l'ouverture (`open-export.ts`), l'espace de travail et la CLI. */
export type PdfImportMode = "editable" | "page";
export const PDF_IMPORT_MODES: readonly PdfImportMode[] = ["editable", "page"];
export const isPdfImportMode = (v: unknown): v is PdfImportMode => v === "editable" || v === "page";
```

- [ ] **Étape 2 : écrire le test (rouge)** — `apps/web/src/ui/PdfImportDialog.test.tsx`

```tsx
// @vitest-environment happy-dom
import { cleanup, fireEvent, render } from "@solidjs/testing-library";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { isPdfImportMode } from "../app/pdf-mode";
import { PdfImportDialog } from "./PdfImportDialog";

afterEach(cleanup);
const tick = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
function setup(name?: string) {
  const choose = vi.fn();
  const cancel = vi.fn();
  const r = render(() => <PdfImportDialog {...(name === undefined ? {} : { name })} choose={choose} cancel={cancel} />);
  const q = <T extends Element = HTMLElement>(s: string): T => r.container.querySelector<T>(s)!;
  return { ...r, choose, cancel, q };
}

describe("boîte « Comment importer ce PDF ? » (OG99, D19, D20)", () => {
  it("D19 : titre, deux cartes, libellés et sous-textes mot pour mot, icônes text et wallpaper", () => {
    const { q, container } = setup();
    expect(q('[data-panel="pdf-import"]').getAttribute("role")).toBe("dialog");
    expect(q('[data-panel="pdf-import"]').getAttribute("aria-modal")).toBe("true");
    expect(q("h2").textContent).toBe("Comment importer ce PDF ?");
    expect([...container.querySelectorAll(".rb-radio-label")].map((e) => e.textContent)).toEqual(["Pouvoir modifier le texte et les images", "Garder la page telle quelle"]);
    expect([...container.querySelectorAll(".rb-radio-detail")].map((e) => e.textContent)).toEqual([
      "Le texte, les images et les formes deviennent modifiables. La mise en page peut un peu changer.",
      "Chaque page arrive comme une image fidèle. Vous écrivez et dessinez par-dessus.",
    ]);
    expect(q('[data-choice="editable"] [data-icon="text"]')).not.toBeNull();
    expect(q('[data-choice="page"] [data-icon="wallpaper"]')).not.toBeNull();
    expect([q('[data-pdf-action="import"]').textContent, q('[data-pdf-action="cancel"]').textContent]).toEqual(["Importer", "Annuler"]);
  });
  it("D19 : nom du PDF montré sous le titre ; absent sans nom", () => {
    expect(setup("Cours.pdf").q(".rb-pdf-name").textContent).toBe("Cours.pdf");
    cleanup();
    expect(setup().q(".rb-pdf-name")).toBeNull();
  });
  it("D19 : « Pouvoir modifier le texte et les images » choisie et focalisée à l'ouverture", async () => {
    const { q } = setup();
    await tick();
    expect(q('[data-choice="editable"]').getAttribute("aria-checked")).toBe("true");
    expect(document.activeElement).toBe(q('[data-choice="editable"]'));
  });
  it("D20 : toucher « Importer » sans changer : choose('editable') une fois", () => {
    const { q, choose, cancel } = setup();
    fireEvent.click(q('[data-pdf-action="import"]'));
    expect(choose.mock.calls).toEqual([["editable"]]);
    expect(cancel).not.toHaveBeenCalled();
  });
  it("D20 : toucher « Garder la page telle quelle » la choisit ; « Importer » : choose('page')", () => {
    const { q, choose } = setup();
    fireEvent.click(q('[data-choice="page"]'));
    expect(q('[data-choice="page"]').getAttribute("aria-checked")).toBe("true");
    fireEvent.click(q('[data-pdf-action="import"]'));
    expect(choose.mock.calls).toEqual([["page"]]);
  });
  it("D20 : flèche bas sur la carte : l'autre carte choisie ; Entrée : choose('page')", async () => {
    const { q, choose } = setup();
    await tick();
    fireEvent.keyDown(q('[data-choice="editable"]'), { key: "ArrowDown" });
    await tick();
    expect(q('[data-choice="page"]').getAttribute("aria-checked")).toBe("true");
    fireEvent.keyDown(q('[data-choice="page"]'), { key: "Enter" });
    expect(choose.mock.calls).toEqual([["page"]]);
  });
  it("D20 : Entrée sur « Annuler » ou « Importer » : la boîte laisse faire le bouton (aucun choose sur le keydown)", () => {
    const { q, choose } = setup();
    fireEvent.keyDown(q('[data-pdf-action="cancel"]'), { key: "Enter" });
    fireEvent.keyDown(q('[data-pdf-action="import"]'), { key: "Enter" });
    expect(choose).not.toHaveBeenCalled();
  });
  it("D20 : Échap : cancel ; toucher le voile ne ferme pas", () => {
    const { q, cancel, choose } = setup();
    fireEvent.pointerDown(q(".rb-pdf-veil"));
    fireEvent.click(q(".rb-pdf-veil"));
    expect(cancel).not.toHaveBeenCalled();
    fireEvent.keyDown(q('[data-choice="editable"]'), { key: "Escape" });
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(choose).not.toHaveBeenCalled();
  });
  it("D20 : Tab sur « Importer » revient à la carte choisie ; Maj+Tab sur la carte va à « Importer »", async () => {
    const { q } = setup();
    await tick();
    q('[data-pdf-action="import"]').focus();
    fireEvent.keyDown(q('[data-pdf-action="import"]'), { key: "Tab" });
    expect(document.activeElement).toBe(q('[data-choice="editable"]'));
    fireEvent.keyDown(q('[data-choice="editable"]'), { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(q('[data-pdf-action="import"]'));
  });
  it("D20 : Entrée, Échap, flèches et Tab ne remontent pas au moteur ; Ctrl+S remonte", () => {
    const { q } = setup();
    const seen: string[] = [];
    const up = (e: KeyboardEvent): void => void seen.push(e.ctrlKey ? `Ctrl+${e.key}` : e.key);
    window.addEventListener("keydown", up);
    try {
      for (const key of ["Enter", "Escape", "ArrowDown", "Tab", " "]) fireEvent.keyDown(q('[data-choice="editable"]'), { key });
      fireEvent.keyDown(q('[data-choice="editable"]'), { key: "s", ctrlKey: true });
    } finally {
      window.removeEventListener("keydown", up);
    }
    expect(seen).toEqual(["Ctrl+s"]);
  });
  it("D19 : boutons de 48 px au moins, jetons de la charte (rb.css)", () => {
    const css = readFileSync(join(__dirname, "rb.css"), "utf8").replace(/\s+/g, " ");
    expect(css).toMatch(/\.rb-pdf-actions button \{[^}]*min-block-size: var\(--rb-btn-m\);/);
    expect(css).toMatch(/\.rb-pdf-import \{[^}]*background: var\(--rf-violet-600\);/);
    expect(css).toMatch(/\.rb-pdf-dialog \{[^}]*border-radius: var\(--rf-radius-xl\);[^}]*box-shadow: var\(--rf-shadow-modal\);/);
  });
  it("isPdfImportMode : editable et page seulement", () => {
    expect(["editable", "page", "objets", "", null].map(isPdfImportMode)).toEqual([true, true, false, false, false]);
  });
});
```

- [ ] **Étape 3 : lancer, constater l'échec**
`cd "$WT" && pnpm --filter @roomboard/web exec vitest run src/ui/PdfImportDialog.test.tsx 2>&1 | tail -20` — attendu : `FAIL`, import `./PdfImportDialog` introuvable.

- [ ] **Étape 4 : écrire `apps/web/src/ui/PdfImportDialog.tsx`**

```tsx
/**
 * Boîte « Comment importer ce PDF ? » (OG99, D19, D20, DA4) : deux cartes (`RadioChoices look="card"`), « Pouvoir modifier
 * le texte et les images » choisie à l'ouverture, « Annuler » et « Importer » de 48 px au moins. Toucher une carte la
 * choisit ; toucher le voile ne ferme pas (H1-4). Clavier : focus sur la carte choisie à l'ouverture, flèches = autre
 * choix (`RadioChoices`), Entrée = Importer (sur « Annuler » ou « Importer », le bouton fait son clic), Échap = Annuler,
 * Tab reste dans la boîte ; ces touches ne remontent pas au moteur, Ctrl et Méta si. Patron : `BackgroundsDialog.tsx`.
 * Composant pur : le choix part par `choose`, l'abandon par `cancel`.
 */
import { createSignal, onMount, Show, type JSX } from "solid-js";
import type { PdfImportMode } from "../app/pdf-mode";
import { RadioChoices, type RadioOption } from "./RadioChoices";

export const PDF_DIALOG_TITLE = "Comment importer ce PDF ?";
export const PDF_MODE_OPTIONS: readonly RadioOption<PdfImportMode>[] = [
  {
    value: "editable",
    label: "Pouvoir modifier le texte et les images",
    icon: "text",
    detail: "Le texte, les images et les formes deviennent modifiables. La mise en page peut un peu changer.",
  },
  {
    value: "page",
    label: "Garder la page telle quelle",
    icon: "wallpaper",
    detail: "Chaque page arrive comme une image fidèle. Vous écrivez et dessinez par-dessus.",
  },
];
export const PDF_IMPORT_LABEL = "Importer";
export const PDF_CANCEL_LABEL = "Annuler";
const FOCUSABLE = 'button:not([disabled]):not([tabindex="-1"])';
/** Touches gardées par la boîte : le moteur derrière ne les reçoit pas (Ctrl et Méta remontent, Ctrl+S compris). */
const KEPT: ReadonlySet<string> = new Set(["Enter", "Escape", "Tab", " ", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Backspace", "Delete"]);

export interface PdfImportDialogProps {
  /** Nom du PDF, montré sous le titre (plusieurs PDF déposés : une boîte par fichier, D23). */
  readonly name?: string;
  choose(mode: PdfImportMode): void;
  cancel(): void;
}

export function PdfImportDialog(props: PdfImportDialogProps): JSX.Element {
  const [mode, setMode] = createSignal<PdfImportMode>("editable");
  let dialog: HTMLDivElement | undefined;
  onMount(() => queueMicrotask(() => dialog?.querySelector<HTMLElement>('[role="radio"][aria-checked="true"]')?.focus()));
  const stops = (): HTMLElement[] => [...(dialog?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])];
  const onKey = (e: KeyboardEvent): void => {
    if (e.ctrlKey || e.metaKey) return;
    if (KEPT.has(e.key)) e.stopPropagation();
    if (e.key === "Escape") {
      e.preventDefault();
      props.cancel();
    } else if (e.key === "Enter") {
      if (e.target instanceof Element && e.target.closest("[data-pdf-action]") !== null) return; // le bouton fait son clic
      e.preventDefault();
      props.choose(mode());
    } else if (e.key === "Tab") {
      const all = stops();
      const first = all[0];
      const last = all[all.length - 1];
      if (first === undefined || last === undefined) return;
      const at = document.activeElement;
      if (e.shiftKey && (at === first || at === dialog)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && at === last) {
        e.preventDefault();
        first.focus();
      }
    }
  };
  return (
    <div class="rb-pdf-veil">
      <div ref={dialog} class="rb-pdf-dialog" role="dialog" aria-modal="true" aria-labelledby="rb-pdf-title" data-panel="pdf-import" tabIndex={-1} onKeyDown={onKey}>
        <h2 id="rb-pdf-title" class="rb-pdf-title">{PDF_DIALOG_TITLE}</h2>
        <Show when={props.name}>{(n) => <p class="rb-pdf-name">{n()}</p>}</Show>
        <RadioChoices name="pdf-mode" label={PDF_DIALOG_TITLE} look="card" options={PDF_MODE_OPTIONS} value={mode()} choose={(v) => setMode(() => v)} />
        <div class="rb-pdf-actions">
          <button type="button" class="rb-pdf-cancel" data-pdf-action="cancel" onClick={() => props.cancel()}>
            {PDF_CANCEL_LABEL}
          </button>
          <button type="button" class="rb-pdf-import" data-pdf-action="import" onClick={() => props.choose(mode())}>
            {PDF_IMPORT_LABEL}
          </button>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Étape 5 : ajouter à la fin de `apps/web/src/ui/rb.css`**

```css
/* OG99 (D19, D20) : boîte « Comment importer ce PDF ? » — voile de la fenêtre des fonds (aucun geste ne le ferme), carte
   blanche au rayon xl et à l'ombre modale de la charte, deux cartes de choix (.rb-radios[data-look="card"], inchangées),
   « Annuler » en contour et « Importer » violet 600, 48 px au moins ; une colonne de cartes sous 560 px. */
.rb-pdf-veil { position: fixed; inset: 0; z-index: 60; display: grid; place-items: center; box-sizing: border-box; padding: var(--rf-space-md); background: rgba(13, 27, 42, 0.32); }
.rb-pdf-dialog { box-sizing: border-box; display: flex; flex-direction: column; gap: var(--rf-space-md); inline-size: min(720px, 100%); max-block-size: 100%; overflow-y: auto; padding: var(--rf-space-lg); background: var(--rf-white); border-radius: var(--rf-radius-xl); box-shadow: var(--rf-shadow-modal); color: var(--rf-navy-500); }
.rb-pdf-dialog:focus { outline: none; }
.rb-pdf-title { margin: 0; font-size: 20px; font-weight: 600; line-height: 28px; }
.rb-pdf-name { margin: calc(-1 * var(--rf-space-sm)) 0 0; font-size: 14px; line-height: 20px; color: var(--rf-text-muted-aa); overflow-wrap: anywhere; }
.rb-pdf-actions { display: flex; justify-content: flex-end; gap: var(--rf-space-sm); }
.rb-pdf-actions button { box-sizing: border-box; min-inline-size: 128px; min-block-size: var(--rb-btn-m); padding: 0 var(--rf-space-md); border-radius: var(--rf-radius-lg); font: inherit; font-size: 15px; cursor: pointer; }
.rb-pdf-cancel { border: 1px solid var(--rf-gray-300); background: var(--rf-white); font-weight: 500; color: var(--rf-navy-500); }
.rb-pdf-cancel:hover { background: var(--rf-gray-50); }
.rb-pdf-import { border: 0; background: var(--rf-violet-600); font-weight: 600; color: var(--rf-white); }
.rb-pdf-import:hover { background: var(--rf-violet-700); }
.rb-pdf-dialog button:focus-visible { outline: 2px solid var(--rf-violet-600); outline-offset: 2px; }
@media (max-width: 560px) { .rb-pdf-dialog .rb-radios[data-look="card"] { grid-template-columns: 1fr; } }
```

- [ ] **Étape 6 : lancer la preuve bornée**
`cd "$WT" && pnpm --filter @roomboard/web exec vitest run src/ui/PdfImportDialog.test.tsx src/ui/RadioChoices.test.tsx src/ui/rb-css.test.ts src/vocabulaire.test.ts --reporter=verbose 2>&1 | tail -60` — attendu : `Test Files  4 passed (4)` ; `tsc --noEmit` muet.

- [ ] **Étape 7 : commit**

```bash
cd "$WT" && git add apps/web/src/app/pdf-mode.ts && git add apps/web/src/ui/PdfImportDialog.tsx && git add apps/web/src/ui/PdfImportDialog.test.tsx && git add apps/web/src/ui/rb.css && git commit --author="jejeasterix <jejeasterix@users.noreply.github.com>" -m "feat(ui): PDF import choice dialog, touch and keyboard (OG99 T4)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
<a id="tache-t5"></a>
### Tâche T5 — Extraction d'une page (pdf.js → textes, chemins, images)

**Objectif.** `extractPdfPage` : d'une page ouverte par pdf.js, son texte (`getTextContent`) et ses opérateurs (`getOperatorList`), tirer en points PDF, repère haut-gauche, après la rotation de la page : les tronçons de texte (police, taille, couleur, gras, italique, angle, invisible), les lignes, les paragraphes, les chemins classés (rectangle, trait, polygone, ellipse, courbe aplatie) et les images avec leur matrice. Pur, sans DOM : joué par le Worker de la page et en processus par la CLI. Sert S1 (formes séparées, texte modifiable, photo).

**Subagent :** concepteur-critique. **Dossier :** `WT=~/.cache/tmp/og99-wt` (ou le worktree isolé donné par l'orchestrateur).

**Patron à ne pas reprendre.** L'extracteur d'origine d'OG58, `~/.cache/tmp/og99-proto/pdfjs-extraire-original.mjs` : `:266` (`Tm = a.slice()` sur l'argument `[Float32Array(6)]` de pdf.js 6 : positions perdues, couleur du texte perdue), `:298` (tronçon candidat filtré à `3 × taille` du début du tronçon : un tronçon justifié commence en début de ligne, la couleur prend celle du voisin), `:323` (italique sans le biais de la matrice). Ne pas non plus écrire de JSON, de SVG ni de fichiers (`pdfjs-extraire.mjs:54-63`, `:381-392`) : la sortie est un objet en mémoire.

**Chemin de référence.** `~/.cache/tmp/og99-proto/pdfjs-extraire.mjs:96-118` (tronçons et avance), `:120-136` (sous-chemins), `:154-178` (classement), `:239-279` (opérateurs, dont `:266` corrigé), `:283-324` (tronçons de texte, couleur `:298-309`, italique `:323`), `:326-347` (lignes), `:349-379` (paragraphes) ; notes `~/.cache/tmp/og99-proto/notes-proto.md` § « Extracteur » ; pdf.js 6.5.438 : `constructPath` reçoit `[op, [Float32Array], minMax]` (codes `DrawOPS` 0 à 4, `node_modules/pdfjs-dist/legacy/build/pdf.mjs:6377`), polices de `commonObjs` avec `name` sous `fontExtraProperties: true`.

**Fichiers**
- Créer : `apps/web/src/platform/pdf-objects.ts`
- Créer : `apps/web/src/platform/pdf-objects.test.ts`

**Interfaces**
- Consomme : T3 — `pdfDiapos(lib, png)`, `pdfPolices(lib)`, `pdfScan(lib, png)`, `pdfPages(lib, n)`, `DIAPOS` de `scripts/essais/fabriques/pdf.mjs` (tests seulement).
- Produit (utilisé par T6, T7) :

```ts
export interface PdfjsTextItem { readonly str: string; readonly transform: readonly number[]; readonly width: number; readonly height: number; readonly fontName: string }
export interface PdfjsTextStyle { readonly fontFamily?: string; readonly ascent?: number; readonly descent?: number }
export interface PdfjsTextContent { readonly items: readonly unknown[]; readonly styles: Readonly<Record<string, PdfjsTextStyle>> }
export interface PdfjsObjs { has(id: string): boolean; get(id: string, callback?: (o: unknown) => void): unknown }
export interface PdfjsObjectsPage {
  getViewport(p: { scale: number }): { readonly width: number; readonly height: number; readonly transform: readonly number[] };
  getTextContent(): Promise<PdfjsTextContent>;
  getOperatorList(): Promise<{ readonly fnArray: readonly number[]; readonly argsArray: readonly (readonly unknown[] | null | undefined)[] }>;
  readonly objs: PdfjsObjs;
  readonly commonObjs: PdfjsObjs;
}
export type PdfjsOps = Readonly<Record<string, number>>;
export interface PdfTextItem { readonly x: number; readonly y: number; readonly w: number; readonly h: number; readonly str: string; readonly font: string; readonly generic: string | null; readonly size: number; readonly color: string | null; readonly bold: boolean; readonly italic: boolean; readonly angle: number; readonly ox: number; readonly oy: number; readonly length: number; readonly baseline: number; readonly invisible: boolean }
export interface PdfTextLine { readonly x: number; readonly y: number; readonly w: number; readonly h: number; readonly baseline: number; readonly size: number; readonly angle: number; readonly items: readonly number[] }
export interface PdfTextBlock { readonly x: number; readonly y: number; readonly w: number; readonly h: number; readonly size: number; readonly lines: readonly number[]; readonly align: "left" | "justify" | "center" | "right" }
export type PdfSubpathKind = "rect" | "line" | "poly" | "ellipse" | "curve";
export interface PdfSubpath { readonly kind: PdfSubpathKind; readonly points: readonly number[]; readonly closed: boolean; readonly box: readonly [number, number, number, number] }
export interface PdfPath { readonly order: number; readonly subpaths: readonly PdfSubpath[]; readonly fill: string | null; readonly stroke: string | null; readonly width: number; readonly fillAlpha: number; readonly strokeAlpha: number }
export interface PdfImage { readonly order: number; readonly key: string; readonly matrix: Matrix; readonly pxw: number; readonly pxh: number; readonly channels: 1 | 3 | 4; readonly data: Uint8Array }
export interface PdfPageObjects { readonly w: number; readonly h: number; readonly items: readonly PdfTextItem[]; readonly lines: readonly PdfTextLine[]; readonly blocks: readonly PdfTextBlock[]; readonly paths: readonly PdfPath[]; readonly images: readonly PdfImage[]; readonly clips: number; readonly unsupported: Readonly<Record<string, number>> }
export async function extractPdfPage(page: PdfjsObjectsPage, ops: PdfjsOps): Promise<PdfPageObjects>
export function simplifyRing(points: readonly number[]): number[]
```

  Conventions : points à plat `x, y, …` ; `rect` et `ellipse` : `[x0, y0, x1, y1]` (coin haut-gauche, coin bas-droit) ; `line` : 2 points ; `poly` fermé : sommets simplifiés, premier non répété ; `curve` : courbes aplaties en 8 segments ; `box` : `[x, y, w, h]` ; `angle` : radians, repère de la page, 0 pour un texte horizontal ; `ox, oy` : origine de la ligne de base ; `length` : avance le long de la ligne de base ; image : `matrix` envoie le pixel `(0, 0)` (coin haut-gauche de l'image) et `(pxw, pxh)` dans la page (`[1/pxw, 0, 0, −1/pxh, 0, 1]` puis la matrice courante puis la vue, D11) ; `key` : id pdf.js de l'XObject (même image dessinée deux fois = même clé), `inline-<n>` ou `mask-<n>` sinon.
- Réutilise : `apps/web/src/core/shapes.ts:207` — `composeMatrix(m, t)` (applique `t` puis `m`) pour toutes les compositions de matrices.
- Réutilise : aucune Bézier aplatie en TS n'existe (cadrage, « Aplatir une Bézier » : `core/shapes.ts:38` est du Catmull-Rom, `read.rs:1633` du Rust) — fonction interne de `platform/pdf-objects.ts`.

**Contraintes (recopiées de Global Constraints)**
- G2 — aucune chaîne hors tests ne contient un mot de `vocabulaire-interdit.json` sans dispense (les clés de `unsupported` sont des identifiants : `pattern`, `shading`, `softMask`, `imageWithoutData`).
- G5 — vitest hors verrou ; un délai dépassé sous charge (pdf.js) se rejoue seul ; aucun délai relevé ; aucun test désactivé ni seuil changé.
- G6 — PDF fabriqués par T3 seulement.
- G7 — aucune dépendance neuve ; pdf.js n'est pas importé par `pdf-objects.ts` (types locaux, module passé par l'appelant).
- G9 — aucun import de `app/` ; aucun DOM.
- G12 — fichiers ajoutés un par un, auteur jejeasterix, `Co-Authored-By`.

**Interdits.** Aucun accès à `document`, `OffscreenCanvas`, `fetch`. Ne pas importer `pdfjs-dist` dans `pdf-objects.ts`. Dégradés, motifs, détourages, transparences : comptés (`unsupported`, `clips`), jamais rendus (D14).

**Test et commande bornée**
`cd "$WT" && pnpm --filter @roomboard/web exec vitest run src/platform/pdf-objects.test.ts src/platform/import-graph.test.ts src/vocabulaire.test.ts --reporter=verbose 2>&1 | tail -60`
Preuve : `Test Files  3 passed (3)`, au moins 9 tests de `pdf-objects`, noms `setTextMatrix` et `Review Focus 1` présents.

**Critère « terminé ».** Tests verts, `tsc --noEmit` muet. Rapport : `Réutilisation : appelé core/shapes.ts composeMatrix` ; les trois corrections du prototype citées avec le test qui les prouve.

**Étapes**

- [ ] **Étape 1 : écrire le test (rouge)** — `apps/web/src/platform/pdf-objects.test.ts`

```ts
import * as pdfLib from "pdf-lib";
import { crc32, deflateSync } from "node:zlib";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { DIAPOS, pdfDiapos, pdfPages, pdfPolices, pdfScan } from "../../../../scripts/essais/fabriques/pdf.mjs";
import { extractPdfPage, simplifyRing, type PdfjsObjectsPage, type PdfjsOps, type PdfPageObjects, type PdfPath } from "./pdf-objects";

const FONTS = new URL("../../node_modules/pdfjs-dist/standard_fonts/", import.meta.url).href;
function png(w: number, h: number, rgb: readonly [number, number, number]): Uint8Array {
  const chunk = (type: string, data: Buffer): Buffer => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type, "latin1"), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body));
    return Buffer.concat([len, body, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const row = Buffer.alloc(1 + 3 * w);
  for (let x = 0; x < w; x++) row.set(rgb, 1 + 3 * x);
  return new Uint8Array(Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(Buffer.concat(Array.from({ length: h }, () => row)))), chunk("IEND", Buffer.alloc(0))]));
}

type Pdfjs = typeof import("pdfjs-dist/legacy/build/pdf.mjs");
let pdfjs: Pdfjs;
const opened: Array<{ destroy(): Promise<void> }> = [];
beforeAll(async () => {
  pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs"); // premier chargement hors du délai des tests
});
afterAll(async () => {
  for (const t of opened) await t.destroy();
});
async function extract(bytes: Uint8Array, n: number): Promise<PdfPageObjects> {
  const task = pdfjs.getDocument({ data: bytes.slice(), fontExtraProperties: true, isEvalSupported: false, isOffscreenCanvasSupported: false, verbosity: 0, standardFontDataUrl: FONTS });
  opened.push(task);
  const doc = await task.promise;
  return extractPdfPage((await doc.getPage(n)) as unknown as PdfjsObjectsPage, pdfjs.OPS as unknown as PdfjsOps);
}
const one = (paths: readonly PdfPath[], kind: string, fill: string | null, stroke?: string | null): PdfPath | undefined =>
  paths.find((q) => q.subpaths.length === 1 && q.subpaths[0]!.kind === kind && q.fill === fill && (stroke === undefined || q.stroke === stroke));
const close = (a: number, b: number, tol = 1): boolean => Math.abs(a - b) <= tol;

describe("extraction d'une page PDF (OG99, D8, D9, D11, D12)", () => {
  it("diapos p. 2 : taille de page, rectangle bordé, ellipse, trait et pointe de même couleur, étoile remplie", async () => {
    const p = await extract(await pdfDiapos(pdfLib, png(20, 15, [40, 120, 200])), 2);
    expect([p.w, p.h]).toEqual([DIAPOS.w, DIAPOS.h]);
    const rect = one(p.paths, "rect", "#4472c4", "#1f3864");
    expect(rect).toBeDefined();
    const [x0, y0, x1, y1] = rect!.subpaths[0]!.points;
    expect([close(x0!, DIAPOS.rect.x), close(y0!, DIAPOS.rect.top), close(x1!, DIAPOS.rect.x + DIAPOS.rect.w), close(y1!, DIAPOS.rect.top + DIAPOS.rect.h)]).toEqual([true, true, true, true]);
    const ell = one(p.paths, "ellipse", "#ed7d31", null);
    expect(ell).toBeDefined();
    expect(close(ell!.subpaths[0]!.box[2], 2 * DIAPOS.ellipse.rx) && close(ell!.subpaths[0]!.box[3], 2 * DIAPOS.ellipse.ry)).toBe(true);
    const line = one(p.paths, "line", null, "#c00000");
    expect(line).toBeDefined();
    const head = p.paths.find((q) => q.fill === "#c00000" && q.subpaths.length === 1 && simplifyRing(q.subpaths[0]!.points).length === 6);
    expect(head).toBeDefined();
    const star = p.paths.find((q) => q.fill === "#4472c4" && q.stroke === null && q.subpaths[0]?.kind === "poly");
    expect(star && simplifyRing(star.subpaths[0]!.points).length).toBe(20);
    expect(p.paths.map((q) => q.order)).toEqual([...p.paths.map((q) => q.order)].sort((a, b) => a - b));
  });
  it("diapos p. 2 : texte — titre gras #1f3864 taille 36, « Glucose » blanc (couleur par le tronçon, correction setTextMatrix)", async () => {
    const p = await extract(await pdfDiapos(pdfLib, png(20, 15, [40, 120, 200])), 2);
    const title = p.items.find((t) => t.str.startsWith("Schéma du cycle"));
    expect(title && [title.bold, title.color, close(title.size, 36), title.angle, title.invisible]).toEqual([true, "#1f3864", true, 0, false]);
    expect(close(title!.baseline, DIAPOS.title.top + DIAPOS.title.size)).toBe(true);
    expect(p.items.find((t) => t.str === "Glucose")?.color).toBe("#ffffff");
    expect(p.items.find((t) => t.str.startsWith("Énergie"))?.color).toBe("#000000");
  });
  it("diapos p. 1 : trois puces en un paragraphe de trois lignes ; la ligne verte de 28 à part", async () => {
    const p = await extract(await pdfDiapos(pdfLib, png(20, 15, [40, 120, 200])), 1);
    const strOf = (li: number): string => p.lines[li]!.items.map((k) => p.items[k]!.str).join("");
    const bullets = p.blocks.find((b) => b.lines.some((li) => strOf(li).includes("Glucose")));
    expect(bullets?.lines.map(strOf).map((s) => s.slice(0, 4))).toEqual(["• Gl", "• Se", "• Re"]);
    const green = p.blocks.find((b) => b.lines.some((li) => strOf(li).includes("Lato vert")));
    expect(green?.lines).toHaveLength(1);
    expect(p.items.find((t) => t.str.includes("Lato vert"))?.color).toBe("#2e7d32");
  });
  it("diapos p. 3 : une image, sa matrice envoie le coin haut-gauche et le coin bas-droit sur la photo ; italique et couleur de la note", async () => {
    const p = await extract(await pdfDiapos(pdfLib, png(20, 15, [40, 120, 200])), 3);
    expect(p.images).toHaveLength(1);
    const im = p.images[0]!;
    expect([im.pxw, im.pxh, [3, 4].includes(im.channels), im.data.length >= im.pxw * im.pxh * 3]).toEqual([20, 15, true, true]);
    const at = (x: number, y: number): [number, number] => [im.matrix[0] * x + im.matrix[2] * y + im.matrix[4], im.matrix[1] * x + im.matrix[3] * y + im.matrix[5]];
    const [ax, ay] = at(0, 0);
    const [bx, by] = at(im.pxw, im.pxh);
    expect([close(ax, DIAPOS.photo.x), close(ay, DIAPOS.photo.top), close(bx, DIAPOS.photo.x + DIAPOS.photo.w), close(by, DIAPOS.photo.top + DIAPOS.photo.h)]).toEqual([true, true, true, true]);
    const note = p.items.find((t) => t.str.startsWith("Note en italique"));
    expect(note && [note.italic, note.color]).toEqual([true, "#2e7d32"]);
  });
  it("polices : nom PostScript de chaque ligne gardé (préfixe retiré), gras et italique lus dans le nom, couleurs", async () => {
    const p = await extract(await pdfPolices(pdfLib), 1);
    const byLine = (s: string) => p.items.find((t) => t.str.includes(s));
    expect(["Calibri", "Lato", "Comic Sans MS", "Arial", "Times New Roman", "Courier New"].map((f) => byLine(`Police ${f} `)?.font)).toEqual(["Calibri", "Lato-Bold", "ComicSansMS-Italic", "ArialMT", "TimesNewRomanPSMT", "CourierNewPSMT"]);
    expect([byLine("Police Lato")?.bold, byLine("Police Comic")?.italic, byLine("Police Lato")?.color, byLine("Police Times")?.color]).toEqual([true, true, "#1f4e79", "#c00000"]);
    expect(new Set(p.items.map((t) => Math.round(t.size))).size).toBe(6);
  });
  it("scan : aucun texte, une image pleine page", async () => {
    const p = await extract(await pdfScan(pdfLib, png(30, 40, [200, 200, 190])), 1);
    expect([p.items.length, p.images.length, p.images[0]!.pxw, p.images[0]!.pxh]).toEqual([0, 1, 30, 40]);
  });
  it("Review Focus 1 (D10) : page tournée de 90° : largeur 792, hauteur 612, textes dans la page tournée", async () => {
    const d = await pdfLib.PDFDocument.load(await pdfPages(pdfLib, 1));
    d.getPage(0).setRotation(pdfLib.degrees(90));
    const p = await extract(await d.save(), 1);
    expect([p.w, p.h]).toEqual([792, 612]);
    expect(p.items.length).toBeGreaterThan(0);
    expect(p.items.every((t) => t.x >= -1 && t.y >= -1 && t.x + t.w <= p.w + 1 && t.y + t.h <= p.h + 1)).toBe(true);
    expect(p.items.every((t) => t.angle !== 0)).toBe(true);
  });
  it("simplifyRing : doublons, retour au départ et sommets alignés retirés", () => {
    expect(simplifyRing([0, 0, 5, 0, 10, 0, 10, 10, 10, 10, 0, 10, 0, 0])).toEqual([0, 0, 10, 0, 10, 10, 0, 10]);
    expect(simplifyRing([0, 0, 10, 0, 5, 8])).toEqual([0, 0, 10, 0, 5, 8]);
  });
  it("opérateurs : clip compté, motif et dégradé comptés, rien de rendu pour eux", async () => {
    const d = await pdfLib.PDFDocument.create();
    const page = d.addPage([200, 200]);
    page.pushOperators(pdfLib.pushGraphicsState(), pdfLib.rectangle(10, 10, 50, 50), pdfLib.clip(), pdfLib.endPath(), pdfLib.popGraphicsState());
    const p = await extract(await d.save(), 1);
    expect([p.clips, p.paths.length]).toEqual([1, 0]);
  });
});
```

- [ ] **Étape 2 : lancer, constater l'échec**
`cd "$WT" && pnpm --filter @roomboard/web exec vitest run src/platform/pdf-objects.test.ts 2>&1 | tail -20` — attendu : `FAIL`, import `./pdf-objects` introuvable.

- [ ] **Étape 3 : écrire `apps/web/src/platform/pdf-objects.ts` — types, outils de matrice, polices**

```ts
/**
 * Extraction d'une page PDF (OG99, D8, D9, D11, D12, DA2) : texte (`getTextContent`) et opérateurs (`getOperatorList`)
 * de pdf.js → tronçons de texte, lignes, paragraphes, chemins classés et images, en points PDF, repère haut-gauche (y vers
 * le bas), après la rotation de la page. Pur : aucun DOM, pdf.js passé par l'appelant (Worker de la page, processus de la
 * CLI). Port de `pdfjs-extraire.mjs` (prototype OG58) avec ses trois corrections : `setTextMatrix` reçu en
 * `[Float32Array(6)]` (pdf.js 6), couleur d'un tronçon de texte par le tronçon dessiné le plus proche sur la même ligne,
 * italique synthétique (biais |c| > 0,1·|d|). Dégradés, motifs, détourages, transparences : comptés, jamais rendus (D14).
 */
import type { Matrix } from "../core/api";
import { composeMatrix } from "../core/shapes";

// … (bloc « Interfaces » de la tâche T5 recopié ici tel quel : PdfjsTextItem à PdfPageObjects)

const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];
/** `first` puis `second` (convention PDF [a b c d e f] : x' = a·x + c·y + e). */
const then = (first: Matrix, second: Matrix): Matrix => composeMatrix(second, first);
const at = (m: Matrix, x: number, y: number): [number, number] => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
const r2 = (v: number): number => Math.round(v * 100) / 100;
const num = (v: unknown, d: number): number => (typeof v === "number" && Number.isFinite(v) ? v : d);
/** Six nombres finis (un `Array` ou le `Float32Array` de pdf.js 6), sinon null. */
function matrixOf(v: unknown): Matrix | null {
  if (!(Array.isArray(v) || ArrayBuffer.isView(v))) return null;
  const a = Array.from(v as ArrayLike<unknown>);
  if (a.length < 6 || !a.slice(0, 6).every((x) => typeof x === "number" && Number.isFinite(x))) return null;
  const n = a as number[];
  return [n[0]!, n[1]!, n[2]!, n[3]!, n[4]!, n[5]!];
}
const hexColor = (v: unknown, keep: string): string => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : keep);

interface FontInfo {
  readonly name: string;
  readonly bold: boolean;
  readonly italic: boolean;
  readonly generic: string | null;
  readonly ascent: number;
  readonly descent: number;
}
const BOLD = /bold|black|heavy|semibold|demi|-bd\b|bd$|-b$/;
const ITALIC = /ital|oblique|slant|-it\b|kursiv|\bit$/;

/** Nom PostScript (préfixe `ABCDEF+` retiré), graisse et style lus dans le nom, repli générique et hauteurs de pdf.js. */
function fontInfoOf(page: PdfjsObjectsPage, styles: PdfjsTextContent["styles"], id: string, cache: Map<string, FontInfo>): FontInfo {
  const known = cache.get(id);
  if (known !== undefined) return known;
  let f: { name?: unknown; bold?: unknown; italic?: unknown } | null = null;
  try {
    f = page.commonObjs.has(id) ? (page.commonObjs.get(id) as typeof f) : null;
  } catch {
    f = null;
  }
  const style = styles[id];
  const raw = typeof f?.name === "string" && f.name !== "" ? f.name : (style?.fontFamily ?? id);
  const name = raw.replace(/^[A-Z]{6}\+/, "");
  const low = name.toLowerCase();
  const ascent = num(style?.ascent, 0.9);
  const info: FontInfo = {
    name,
    bold: BOLD.test(low) || f?.bold === true,
    italic: ITALIC.test(low) || f?.italic === true,
    generic: typeof style?.fontFamily === "string" ? style.fontFamily : null,
    ascent: ascent > 0 ? ascent : 0.9,
    descent: num(style?.descent, -0.2),
  };
  cache.set(id, info);
  return info;
}
```

- [ ] **Étape 4 : ajouter les chemins (sous-chemins, classement, aplatissement)**

```ts
interface RawSub {
  readonly pts: number[];
  readonly segs: ("L" | "C" | "Q")[];
  closed: boolean;
}
const CURVE_STEPS = 8;

/** Codes `DrawOPS` de pdf.js 6 (0 moveTo, 1 lineTo, 2 curveTo, 3 quadraticCurveTo, 4 closePath), mis dans la page par `m`. */
function subpathsOf(flat: ArrayLike<number>, m: Matrix, closeAll: boolean): RawSub[] {
  const subs: RawSub[] = [];
  let cur: RawSub | null = null;
  let i = 0;
  const P = (k: number): [number, number] => at(m, flat[k]!, flat[k + 1]!);
  while (i < flat.length) {
    const c = flat[i++];
    if (c === 0) {
      cur = { pts: [...P(i)], segs: [], closed: false };
      subs.push(cur);
      i += 2;
    } else if (c === 1 && cur !== null) {
      cur.pts.push(...P(i));
      cur.segs.push("L");
      i += 2;
    } else if (c === 2 && cur !== null) {
      cur.pts.push(...P(i), ...P(i + 2), ...P(i + 4));
      cur.segs.push("C");
      i += 6;
    } else if (c === 3 && cur !== null) {
      cur.pts.push(...P(i), ...P(i + 2));
      cur.segs.push("Q");
      i += 4;
    } else if (c === 4 && cur !== null) cur.closed = true;
    else break;
  }
  if (closeAll) for (const s of subs) s.closed = true;
  return subs.filter((s) => s.pts.length >= 4);
}

function boxOf(pts: readonly number[]): [number, number, number, number] {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (let i = 0; i + 1 < pts.length; i += 2) {
    x0 = Math.min(x0, pts[i]!);
    x1 = Math.max(x1, pts[i]!);
    y0 = Math.min(y0, pts[i + 1]!);
    y1 = Math.max(y1, pts[i + 1]!);
  }
  return [x0, y0, x1 - x0, y1 - y0];
}

/** Sommets d'un anneau (x, y à plat) sans doublons consécutifs, sans retour au départ, sans sommet aligné sur ses voisins
 *  (un rectangle de LibreOffice part du milieu d'un côté : 6 points → 4). */
export function simplifyRing(points: readonly number[]): number[] {
  const p: Array<[number, number]> = [];
  for (let i = 0; i + 1 < points.length; i += 2) {
    const q: [number, number] = [points[i]!, points[i + 1]!];
    const last = p[p.length - 1];
    if (last === undefined || Math.hypot(q[0] - last[0], q[1] - last[1]) > 0.01) p.push(q);
  }
  if (p.length > 1 && Math.hypot(p[0]![0] - p[p.length - 1]![0], p[0]![1] - p[p.length - 1]![1]) < 0.01) p.pop();
  let changed = true;
  while (changed && p.length > 3) {
    changed = false;
    for (let i = 0; i < p.length; i++) {
      const a = p[(i + p.length - 1) % p.length]!;
      const b = p[i]!;
      const c = p[(i + 1) % p.length]!;
      if (Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) < 0.01) {
        p.splice(i, 1);
        changed = true;
        break;
      }
    }
  }
  return p.flat();
}

const axisAligned = (ring: readonly number[]): boolean => {
  const n = ring.length / 2;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const dx = Math.abs(ring[2 * i]! - ring[2 * j]!);
    const dy = Math.abs(ring[2 * i + 1]! - ring[2 * j + 1]!);
    if (dx >= 0.05 && dy >= 0.05) return false;
  }
  return true;
};

/** Ellipse : 4 Bézier fermées dont les ancres tombent au milieu des côtés du cadre (tolérance 3 % du grand côté). */
function isEllipse(pts: readonly number[], box: readonly [number, number, number, number]): boolean {
  const [x, y, w, h] = box;
  if (w <= 0 || h <= 0) return false;
  const anchors = [0, 3, 6, 9].map((k) => [pts[2 * k]!, pts[2 * k + 1]!] as const);
  const mids = [[x + w / 2, y], [x + w, y + h / 2], [x + w / 2, y + h], [x, y + h / 2]] as const;
  const tol = Math.max(0.5, 0.03 * Math.max(w, h));
  return mids.every(([mx, my]) => anchors.some(([ax, ay]) => Math.hypot(ax - mx, ay - my) < tol));
}

/** Courbes aplaties en `CURVE_STEPS` segments (D12). */
function flatten(sub: RawSub): number[] {
  const p = sub.pts;
  const out = [p[0]!, p[1]!];
  let k = 2;
  for (const s of sub.segs) {
    const ax = out[out.length - 2]!;
    const ay = out[out.length - 1]!;
    if (s === "L") {
      out.push(p[k]!, p[k + 1]!);
      k += 2;
    } else if (s === "C") {
      const [c1x, c1y, c2x, c2y, ex, ey] = [p[k]!, p[k + 1]!, p[k + 2]!, p[k + 3]!, p[k + 4]!, p[k + 5]!];
      for (let n = 1; n <= CURVE_STEPS; n++) {
        const t = n / CURVE_STEPS;
        const u = 1 - t;
        out.push(u ** 3 * ax + 3 * u * u * t * c1x + 3 * u * t * t * c2x + t ** 3 * ex, u ** 3 * ay + 3 * u * u * t * c1y + 3 * u * t * t * c2y + t ** 3 * ey);
      }
      k += 6;
    } else {
      const [cx, cy, ex, ey] = [p[k]!, p[k + 1]!, p[k + 2]!, p[k + 3]!];
      for (let n = 1; n <= CURVE_STEPS; n++) {
        const t = n / CURVE_STEPS;
        const u = 1 - t;
        out.push(u * u * ax + 2 * u * t * cx + t * t * ex, u * u * ay + 2 * u * t * cy + t * t * ey);
      }
      k += 4;
    }
  }
  return out;
}

/** Fermé : `closePath` reçu, ou dernier point revenu sur le premier (l'ellipse de pdf-lib n'a pas de `closePath`). */
function classify(sub: RawSub): PdfSubpath {
  const box = boxOf(sub.pts);
  const corners = [box[0], box[1], box[0] + box[2], box[1] + box[3]];
  const n = sub.pts.length;
  const back = n >= 6 && Math.hypot(sub.pts[0]! - sub.pts[n - 2]!, sub.pts[1]! - sub.pts[n - 1]!) < 0.01;
  const closed = sub.closed || back;
  if (sub.segs.every((s) => s === "L")) {
    const ring = simplifyRing(sub.pts);
    if (closed && ring.length === 8 && axisAligned(ring)) return { kind: "rect", points: corners, closed: true, box };
    if (n === 4) return { kind: "line", points: sub.pts.slice(), closed: false, box };
    return { kind: "poly", points: closed ? ring : sub.pts.slice(), closed, box };
  }
  if (closed && sub.segs.length === 4 && sub.segs.every((s) => s === "C") && isEllipse(sub.pts, box)) return { kind: "ellipse", points: corners, closed: true, box };
  return { kind: "curve", points: flatten(sub), closed, box };
}
```

- [ ] **Étape 5 : ajouter les images (pixels, masques, attente de l'objet)**

```ts
interface Pixels {
  readonly w: number;
  readonly h: number;
  readonly channels: 1 | 3 | 4;
  readonly data: Uint8Array;
}
/** Attente d'une image que pdf.js n'a pas encore livrée (`objs.get` avec rappel), au plus 1,5 s. */
const IMAGE_WAIT_MS = 1500;

async function objectOf(page: PdfjsObjectsPage, id: string): Promise<unknown> {
  for (const store of [page.objs, page.commonObjs]) {
    try {
      if (store.has(id)) return store.get(id);
    } catch {
      // magasin suivant
    }
  }
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), IMAGE_WAIT_MS);
    try {
      page.objs.get(id, (o) => {
        clearTimeout(timer);
        resolve(o);
      });
    } catch {
      clearTimeout(timer);
      resolve(null);
    }
  });
}

/** Données d'image de pdf.js (`kind` 1 gris 1 bit, 2 RVB, 3 RVBA) → pixels 8 bits ; toute autre forme : null. */
function pixelsOf(v: unknown): Pixels | null {
  const img = v as { width?: unknown; height?: unknown; kind?: unknown; data?: unknown } | null;
  const w = num(img?.width, 0);
  const h = num(img?.height, 0);
  const d = img?.data;
  if (!(w > 0 && h > 0) || !(d instanceof Uint8Array || d instanceof Uint8ClampedArray)) return null;
  const bytes = new Uint8Array(d.buffer, d.byteOffset, d.byteLength);
  if (img?.kind === 3 || bytes.length === w * h * 4) return { w, h, channels: 4, data: bytes.subarray(0, w * h * 4) };
  if (img?.kind === 2 || bytes.length === w * h * 3) return { w, h, channels: 3, data: bytes.subarray(0, w * h * 3) };
  if (img?.kind === 1) {
    const out = new Uint8Array(w * h);
    const bpr = (w + 7) >> 3;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out[y * w + x] = (bytes[y * bpr + (x >> 3)]! >> (7 - (x & 7))) & 1 ? 255 : 0;
    return { w, h, channels: 1, data: out };
  }
  if (bytes.length === w * h) return { w, h, channels: 1, data: bytes };
  return null;
}

/** Masque de pochoir (1 bit) peint de la couleur de remplissage `color` ; bit à 1 : transparent (D11). */
function maskPixels(v: unknown, color: string): Pixels | null {
  const img = v as { width?: unknown; height?: unknown; data?: unknown } | null;
  const w = num(img?.width, 0);
  const h = num(img?.height, 0);
  const d = img?.data;
  if (!(w > 0 && h > 0) || !(d instanceof Uint8Array || d instanceof Uint8ClampedArray)) return null;
  const c = parseInt(color.slice(1), 16);
  const out = new Uint8Array(w * h * 4);
  const bpr = (w + 7) >> 3;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const bit = (d[y * bpr + (x >> 3)]! >> (7 - (x & 7))) & 1;
      const k = (y * w + x) * 4;
      out[k] = (c >> 16) & 255;
      out[k + 1] = (c >> 8) & 255;
      out[k + 2] = c & 255;
      out[k + 3] = bit ? 0 : 255;
    }
  }
  return { w, h, channels: 4, data: out };
}
```

- [ ] **Étape 6 : ajouter `extractPdfPage` — parcours des opérateurs**

```ts
interface Run {
  readonly fontId: string;
  readonly ox: number;
  readonly oy: number;
  readonly adv: number;
  readonly scale: number;
  readonly ang: number;
  readonly color: string;
  readonly invisible: boolean;
}
interface Graphic {
  ctm: Matrix;
  fill: string;
  stroke: string;
  lw: number;
  fa: number;
  sa: number;
}

export async function extractPdfPage(page: PdfjsObjectsPage, ops: PdfjsOps): Promise<PdfPageObjects> {
  const vp = page.getViewport({ scale: 1 });
  const VT = matrixOf(vp.transform) ?? IDENTITY;
  const tc = await page.getTextContent();
  const list = await page.getOperatorList();
  const op = (name: string): number => ops[name] ?? -1;
  const O = {
    save: op("save"), restore: op("restore"), transform: op("transform"),
    formBegin: op("paintFormXObjectBegin"), formEnd: op("paintFormXObjectEnd"),
    fillRGB: op("setFillRGBColor"), strokeRGB: op("setStrokeRGBColor"), fillN: op("setFillColorN"), shading: op("shadingFill"),
    lineWidth: op("setLineWidth"), gstate: op("setGState"), clip: op("clip"), eoClip: op("eoClip"), path: op("constructPath"),
    beginText: op("beginText"), font: op("setFont"), charSpacing: op("setCharSpacing"), wordSpacing: op("setWordSpacing"),
    hScale: op("setHScale"), leading: op("setLeading"), renderMode: op("setTextRenderingMode"), moveText: op("moveText"),
    leadingMoveText: op("setLeadingMoveText"), textMatrix: op("setTextMatrix"), nextLine: op("nextLine"),
    showText: op("showText"), showSpaced: op("showSpacedText"), nextLineShow: op("nextLineShowText"), nextLineSpacingShow: op("nextLineSetSpacingShowText"),
    image: op("paintImageXObject"), imageRepeat: op("paintImageXObjectRepeat"), inline: op("paintInlineImageXObject"),
    mask: op("paintImageMaskXObject"), maskRepeat: op("paintImageMaskXObjectRepeat"), solidMask: op("paintSolidColorImageMask"),
  };
  const paint = (names: readonly string[]): ReadonlySet<number> => new Set(names.map(op).filter((v) => v >= 0));
  const FILL = paint(["fill", "eoFill", "fillStroke", "eoFillStroke", "closeFillStroke", "closeEOFillStroke", "rawFillPath"]);
  const STROKE = paint(["stroke", "closeStroke", "fillStroke", "eoFillStroke", "closeFillStroke", "closeEOFillStroke"]);
  const CLOSE = paint(["closeStroke", "closeFillStroke", "closeEOFillStroke"]);

  let g: Graphic = { ctm: IDENTITY, fill: "#000000", stroke: "#000000", lw: 1, fa: 1, sa: 1 };
  const stack: Graphic[] = [];
  let Tm: Matrix = IDENTITY;
  let Tlm: Matrix = IDENTITY;
  let fontId: string | null = null;
  let fsz = 1;
  let leading = 0;
  let cs = 0;
  let ws = 0;
  let hs = 1;
  let rmode = 0;
  const runs: Run[] = [];
  const paths: PdfPath[] = [];
  const images: PdfImage[] = [];
  const unsupported: Record<string, number> = {};
  let clips = 0;
  let order = 0;
  let anonymous = 0;
  const count = (k: string): void => void (unsupported[k] = (unsupported[k] ?? 0) + 1);
  const toPage = (): Matrix => then(g.ctm, VT);
  const show = (glyphs: unknown): void => {
    if (fontId === null || !Array.isArray(glyphs)) return;
    const start = then(Tm, g.ctm);
    let adv = 0;
    for (const gl of glyphs as unknown[]) {
      if (typeof gl === "number") {
        adv += (-gl / 1000) * fsz * hs;
        continue;
      }
      const o = gl as { width?: unknown; isSpace?: unknown } | null;
      adv += ((num(o?.width, 0) / 1000) * fsz + cs + (o?.isSpace === true ? ws : 0)) * hs;
    }
    runs.push({ fontId, ox: start[4], oy: start[5], adv, scale: Math.hypot(start[0], start[1]), ang: Math.atan2(start[1], start[0]), color: g.fill, invisible: rmode === 3 });
    Tm = then([1, 0, 0, 1, adv, 0], Tm);
  };
  const addImage = (key: string, px: Pixels): void => {
    images.push({ order: order++, key, matrix: then([1 / px.w, 0, 0, -1 / px.h, 0, 1], toPage()), pxw: px.w, pxh: px.h, channels: px.channels, data: px.data });
  };
  const paintPath = (a: readonly unknown[]): void => {
    const code = a[0];
    const raw = a[1];
    const flat = (Array.isArray(raw) ? raw[0] : raw) as ArrayLike<number> | undefined;
    if (typeof code !== "number" || flat === undefined || typeof flat.length !== "number") return;
    if (code === O.clip || code === O.eoClip) {
      clips++; // détourage passé comme peinture du chemin : compté, jamais rendu (D14)
      return;
    }
    const doFill = FILL.has(code);
    const doStroke = STROKE.has(code);
    if (!doFill && !doStroke) return;
    const m = toPage();
    const subs = subpathsOf(flat, m, CLOSE.has(code));
    if (subs.length === 0) return;
    const sc = Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])) || 1;
    paths.push({ order: order++, subpaths: subs.map(classify), fill: doFill ? g.fill : null, stroke: doStroke ? g.stroke : null, width: r2(g.lw * sc), fillAlpha: g.fa, strokeAlpha: g.sa });
  };

  for (let k = 0; k < list.fnArray.length; k++) {
    const fn = list.fnArray[k]!;
    const a = list.argsArray[k] ?? [];
    switch (fn) {
      case O.save:
        stack.push({ ...g });
        break;
      case O.restore:
        g = stack.pop() ?? g;
        break;
      case O.transform: {
        const m = matrixOf(a);
        if (m !== null) g.ctm = then(m, g.ctm);
        break;
      }
      case O.formBegin: {
        stack.push({ ...g });
        const m = matrixOf(a[0]);
        if (m !== null) g.ctm = then(m, g.ctm);
        break;
      }
      case O.formEnd:
        g = stack.pop() ?? g;
        break;
      case O.fillRGB:
        g.fill = hexColor(a[0], g.fill);
        break;
      case O.strokeRGB:
        g.stroke = hexColor(a[0], g.stroke);
        break;
      case O.fillN:
        count("pattern");
        break;
      case O.shading:
        count("shading");
        break;
      case O.lineWidth:
        g.lw = num(a[0], g.lw);
        break;
      case O.gstate:
        for (const pair of Array.isArray(a[0]) ? (a[0] as unknown[]) : []) {
          if (!Array.isArray(pair)) continue;
          const [key, v] = pair as [unknown, unknown];
          if (key === "LW") g.lw = num(v, g.lw);
          else if (key === "CA") g.sa = num(v, g.sa);
          else if (key === "ca") g.fa = num(v, g.fa);
          else if (key === "SMask" && v) count("softMask");
        }
        break;
      case O.clip:
      case O.eoClip:
        clips++;
        break;
      case O.path:
        paintPath(a);
        break;
      case O.beginText:
        Tm = IDENTITY;
        Tlm = IDENTITY;
        break;
      case O.font:
        fontId = typeof a[0] === "string" ? a[0] : null;
        fsz = num(a[1], 1);
        break;
      case O.charSpacing:
        cs = num(a[0], 0);
        break;
      case O.wordSpacing:
        ws = num(a[0], 0);
        break;
      case O.hScale:
        hs = num(a[0], 100) / 100;
        break;
      case O.leading:
        leading = num(a[0], 0);
        break;
      case O.renderMode:
        rmode = num(a[0], 0);
        break;
      case O.moveText:
        Tlm = then([1, 0, 0, 1, num(a[0], 0), num(a[1], 0)], Tlm);
        Tm = Tlm;
        break;
      case O.leadingMoveText:
        leading = -num(a[1], 0);
        Tlm = then([1, 0, 0, 1, num(a[0], 0), num(a[1], 0)], Tlm);
        Tm = Tlm;
        break;
      case O.textMatrix: {
        // Correction 1 du prototype : pdf.js 6 passe `[Float32Array(6)]`, plus anciennement six nombres.
        const m = matrixOf(a.length === 1 ? a[0] : a);
        if (m !== null) {
          Tm = m;
          Tlm = m;
        }
        break;
      }
      case O.nextLine:
        Tlm = then([1, 0, 0, 1, 0, -leading], Tlm);
        Tm = Tlm;
        break;
      case O.showText:
      case O.showSpaced:
        show(a[0]);
        break;
      case O.nextLineShow:
        Tlm = then([1, 0, 0, 1, 0, -leading], Tlm);
        Tm = Tlm;
        show(a[0]);
        break;
      case O.nextLineSpacingShow:
        ws = num(a[0], ws);
        cs = num(a[1], cs);
        Tlm = then([1, 0, 0, 1, 0, -leading], Tlm);
        Tm = Tlm;
        show(a[2]);
        break;
      case O.image:
      case O.imageRepeat: {
        const id = typeof a[0] === "string" ? a[0] : null;
        const px = id === null ? null : pixelsOf(await objectOf(page, id));
        if (id !== null && px !== null) addImage(id, px);
        else count("imageWithoutData");
        break;
      }
      case O.inline: {
        const px = pixelsOf(a[0]);
        if (px !== null) addImage(`inline-${++anonymous}`, px);
        break;
      }
      case O.mask:
      case O.maskRepeat: {
        const px = maskPixels(a[0], g.fill);
        if (px !== null) addImage(`mask-${++anonymous}`, px);
        break;
      }
      case O.solidMask: {
        const m = toPage();
        const [x0, y0] = at(m, 0, 0);
        const [x1, y1] = at(m, 1, 1);
        const box: [number, number, number, number] = [Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0)];
        paths.push({ order: order++, subpaths: [{ kind: "rect", points: [box[0], box[1], box[0] + box[2], box[1] + box[3]], closed: true, box }], fill: g.fill, stroke: null, width: 0, fillAlpha: g.fa, strokeAlpha: g.sa });
        break;
      }
      default:
        break;
    }
  }
  const { items, lines, blocks } = textOf(page, tc, runs, VT);
  return { w: r2(vp.width), h: r2(vp.height), items, lines, blocks, paths, images, clips, unsupported };
}
```

- [ ] **Étape 7 : ajouter `textOf` — tronçons, couleur, lignes, paragraphes**

```ts
function textOf(page: PdfjsObjectsPage, tc: PdfjsTextContent, runs: readonly Run[], VT: Matrix): { items: PdfTextItem[]; lines: PdfTextLine[]; blocks: PdfTextBlock[] } {
  const fonts = new Map<string, FontInfo>();
  const items: PdfTextItem[] = [];
  for (const raw of tc.items) {
    const it = raw as Partial<PdfjsTextItem> | null;
    if (typeof it?.str !== "string" || it.str === "" || typeof it.fontName !== "string") continue;
    const tr = matrixOf(it.transform);
    if (tr === null) continue;
    const [a, b, c, d, e, f] = tr;
    const fi = fontInfoOf(page, tc.styles, it.fontName, fonts);
    const size = Math.hypot(a, b) || num(it.height, 0);
    if (!(size > 0)) continue;
    // Correction 2 du prototype : le tronçon dessiné de même police le plus proche sur la même ligne, avant l'item.
    let best: Run | null = null;
    let bd = Infinity;
    for (const r of runs) {
      if (r.fontId !== it.fontName || !Number.isFinite(r.ox)) continue;
      const dx = e - r.ox;
      const dy = f - r.oy;
      const along = dx * Math.cos(r.ang) + dy * Math.sin(r.ang);
      const perp = Math.abs(-dx * Math.sin(r.ang) + dy * Math.cos(r.ang));
      if (perp > 1.5 || along < -1.5 || (along > r.adv * Math.abs(r.scale || 1) + 1.5 && along > Math.abs(r.adv) + 1.5)) continue;
      const dd = perp * 10 + Math.abs(along);
      if (dd < bd) {
        bd = dd;
        best = r;
      }
    }
    if (best === null) {
      for (const r of runs) {
        if (r.fontId !== it.fontName || Math.abs(r.oy - f) >= 1.5) continue;
        const dd = Math.hypot(r.ox - e, r.oy - f);
        if (dd < bd) {
          bd = dd;
          best = r;
        }
      }
    }
    const base = at(VT, e, f);
    const dirX = VT[0] * a + VT[2] * b;
    const dirY = VT[1] * a + VT[3] * b;
    const dl = Math.hypot(dirX, dirY) || 1;
    const ux = dirX / dl;
    const uy = dirY / dl;
    const turned = Math.atan2(uy, ux);
    const angle = Math.abs(turned) < 1e-3 ? 0 : turned;
    const length = num(it.width, 0);
    const desc = Math.abs(fi.descent);
    const end = [base[0] + ux * length, base[1] + uy * length] as const;
    const top = [base[0] + uy * fi.ascent * size, base[1] - ux * fi.ascent * size] as const;
    const box =
      angle === 0
        ? { x: Math.min(base[0], end[0]), y: base[1] - fi.ascent * size, w: Math.abs(end[0] - base[0]), h: (fi.ascent + desc) * size }
        : (() => {
            const xs = [base[0], end[0], top[0]];
            const ys = [base[1], end[1], top[1]];
            return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
          })();
    items.push({
      x: r2(box.x), y: r2(box.y), w: r2(box.w), h: r2(box.h), str: it.str, font: fi.name, generic: fi.generic, size: r2(size),
      color: best?.color ?? null, bold: fi.bold,
      italic: fi.italic || (Math.abs(b) < 1e-3 && Math.abs(c) > 0.1 * Math.abs(d)), // correction 3 : biais de la matrice
      angle, ox: r2(base[0]), oy: r2(base[1]), length: r2(length), baseline: r2(base[1]), invisible: best?.invisible ?? false,
    });
  }

  const lineOf = (seg: readonly number[]): PdfTextLine => {
    const ts = seg.map((i) => items[i]!);
    const x = Math.min(...ts.map((t) => t.x));
    const y = Math.min(...ts.map((t) => t.y));
    const r = Math.max(...ts.map((t) => t.x + t.w));
    const bt = Math.max(...ts.map((t) => t.y + t.h));
    return { x: r2(x), y: r2(y), w: r2(r - x), h: r2(bt - y), baseline: ts[0]!.baseline, size: Math.max(...ts.map((t) => t.size)), angle: ts[0]!.angle, items: [...seg] };
  };
  const flatIds = items.map((_, i) => i).filter((i) => items[i]!.angle === 0).sort((i, j) => items[i]!.baseline - items[j]!.baseline || items[i]!.x - items[j]!.x);
  const used = new Set<number>();
  const lines: PdfTextLine[] = [];
  for (const i of flatIds) {
    if (used.has(i)) continue;
    const t = items[i]!;
    const seg = [i];
    used.add(i);
    let right = t.x + t.w;
    for (const j of flatIds) {
      if (used.has(j)) continue;
      const u = items[j]!;
      if (Math.abs(u.baseline - t.baseline) > Math.max(1, 0.3 * Math.min(t.size, u.size))) continue;
      if (u.x < right - 1 || u.x - right > 1.2 * Math.max(t.size, u.size)) continue;
      seg.push(j);
      used.add(j);
      right = Math.max(right, u.x + u.w);
    }
    lines.push(lineOf(seg));
  }
  for (const i of items.keys()) if (items[i]!.angle !== 0) lines.push(lineOf([i])); // texte tourné : une ligne par tronçon
  lines.sort((p, q) => p.y - q.y || p.x - q.x);

  const blocks: PdfTextBlock[] = [];
  const taken = new Set<number>();
  for (let i = 0; i < lines.length; i++) {
    if (taken.has(i)) continue;
    const grp = [i];
    taken.add(i);
    while (lines[i]!.angle === 0) {
      const last = lines[grp[grp.length - 1]!]!;
      let next = -1;
      let nd = Infinity;
      for (let j = 0; j < lines.length; j++) {
        if (taken.has(j)) continue;
        const n = lines[j]!;
        if (n.angle !== 0) continue;
        const dy = n.baseline - last.baseline;
        if (dy <= 0 || dy > 2 * Math.max(last.size, n.size)) continue;
        if (Math.abs(n.size - last.size) > 1.2) continue;
        if (grp.length >= 2) {
          const prev = last.baseline - lines[grp[grp.length - 2]!]!.baseline;
          if (dy > 1.12 * prev + 0.5) continue; // interligne plus grand : nouveau paragraphe
          const bx = Math.min(...grp.map((k) => lines[k]!.x));
          if (n.x - bx > 0.8 * n.size && last.x - bx < 0.5 * n.size) continue; // retrait de première ligne
        } else if (dy > 1.6 * Math.max(last.size, n.size)) continue;
        const overlap = Math.min(last.x + last.w, n.x + n.w) - Math.max(last.x, n.x);
        if (overlap < 0.3 * Math.min(last.w, n.w)) continue;
        const left = Math.abs(n.x - last.x) < 2 || (grp.length === 1 && n.x - last.x < 3 * last.size && n.x >= last.x - 2) || (grp.length === 1 && last.x - n.x < 3 * last.size && last.x >= n.x - 2);
        const rightAligned = Math.abs(n.x + n.w - (last.x + last.w)) < 2;
        const centered = Math.abs(n.x + n.w / 2 - (last.x + last.w / 2)) < 2;
        if (!(left || rightAligned || centered)) continue;
        if (dy < nd) {
          nd = dy;
          next = j;
        }
      }
      if (next < 0) break;
      grp.push(next);
      taken.add(next);
    }
    const L = grp.map((k) => lines[k]!);
    const x = Math.min(...L.map((l) => l.x));
    const y = Math.min(...L.map((l) => l.y));
    const r = Math.max(...L.map((l) => l.x + l.w));
    const bt = Math.max(...L.map((l) => l.y + l.h));
    let align: PdfTextBlock["align"] = "left";
    if (L.length > 1) {
      const mid = L.slice(0, -1);
      const sameL = mid.every((l) => Math.abs(l.x - x) < 2.5 || l === L[0]);
      const sameR = mid.every((l) => Math.abs(l.x + l.w - r) < 2.5);
      const ctr = L.every((l) => Math.abs(l.x + l.w / 2 - (x + r) / 2) < 3);
      if (sameL && sameR && mid.length >= 2) align = "justify";
      else if (ctr && !sameL) align = "center";
      else if (!sameL && sameR) align = "right";
    }
    blocks.push({ x: r2(x), y: r2(y), w: r2(r - x), h: r2(bt - y), size: L[0]!.size, lines: grp, align });
  }
  return { items, lines, blocks };
}
```

  Note : recopier sous les imports le bloc « Produit » de la section Interfaces (les types `PdfjsTextItem` … `PdfPageObjects`) tel quel, avec `export`.

- [ ] **Étape 8 : lancer, corriger jusqu'au vert**
`cd "$WT" && pnpm --filter @roomboard/web exec vitest run src/platform/pdf-objects.test.ts --reporter=verbose 2>&1 | tail -60` — attendu : `Tests  9 passed (9)`. Un écart de forme de pdf.js 6.5 (argument d'un opérateur) se corrige dans `extractPdfPage` en lisant `node_modules/pdfjs-dist/legacy/build/pdf.mjs` (méthode de même nom de `CanvasGraphics`), jamais en affaiblissant une assertion. Un délai dépassé sous charge se rejoue seul.

- [ ] **Étape 9 : preuve bornée et types**
`cd "$WT" && pnpm --filter @roomboard/web exec vitest run src/platform/pdf-objects.test.ts src/platform/import-graph.test.ts src/vocabulaire.test.ts --reporter=verbose 2>&1 | tail -60` — attendu : `Test Files  3 passed (3)` ; `tsc --noEmit` muet.

- [ ] **Étape 10 : commit**

```bash
cd "$WT" && git add apps/web/src/platform/pdf-objects.ts && git add apps/web/src/platform/pdf-objects.test.ts && git commit --author="jejeasterix <jejeasterix@users.noreply.github.com>" -m "feat(pdf): pure PDF page extraction to text runs, lines, blocks, paths and images (OG99 T5)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
<a id="tache-t6"></a>
### Tâche T6 — Page extraite vers le flux BoardList

**Objectif.** `pdfPageToBoard` : d'une page extraite (T5), une `BoardListPage` (échelle 1920 / largeur, portrait si h/w ≥ 1,25 ; formes et images dans l'ordre du PDF, textes au-dessus ; un texte par paragraphe, lignes gardées par `\n`, coupé là où un blanc dépasse 1,5 × la taille ; segments police, taille, couleur, gras, italique), les PNG des images (un fichier par image du PDF), les polices vues et le compte des caractères visibles. Sert S1.

**Subagent :** implementeur-tdd. **Dossier :** `WT=~/.cache/tmp/og99-wt` (ou le worktree isolé donné par l'orchestrateur).

**Fichiers**
- Créer : `apps/web/src/platform/pdf-board.ts`
- Créer : `apps/web/src/platform/pdf-board.test.ts`

**Interfaces**
- Consomme :
  - T5 : `PdfPageObjects`, `PdfTextItem`, `PdfTextLine`, `PdfTextBlock`, `PdfPath`, `PdfSubpath`, `PdfImage`, `simplifyRing(points)`, `extractPdfPage(page, ops)` de `platform/pdf-objects.ts`.
  - T1 : `pdfFontFamily(psName)`, `genreOfGeneric(generic)`, `type FontGenre` de `core/fonts.ts`.
  - T2 : `encodePng(w, h, channels, data)` de `platform/png-encode.ts`.
  - T3 : `pdfDiapos`, `DIAPOS` (test d'intégration).
- Produit (utilisé par T7, T8) :

```ts
export interface PdfFontSeen { readonly family: string; readonly genre: FontGenre | null }
export interface PdfBoardImage { readonly path: string; readonly bytes: Uint8Array }
export interface PdfBoardPage { readonly page: BoardListPage; readonly images: readonly PdfBoardImage[]; readonly fonts: readonly PdfFontSeen[]; readonly visibleChars: number }
export const PORTRAIT_RATIO = 1.25;
export const TEXT_TOP = 0.76;
export const TEXT_WIDTH = 1.06;
export const PIECE_GAP = 1.5;
export function pdfPageToBoard(p: PdfPageObjects, index: number): PdfBoardPage
```

  Écart à la signature du cadrage : `fonts` est `readonly PdfFontSeen[]` (famille et genre) au lieu de `readonly string[]` — le genre est nécessaire au choix du remplaçant (`pickFont`, D16) et ne se relit pas sur la page (le repli de pdf.js n'y est plus). Chemins des images : `images/p<index + 1>-<clé>.png` (clé pdf.js, caractères hors `[A-Za-z0-9_-]` remplacés par `_`).
- Réutilise : `apps/web/src/platform/board-list.ts:39` — types `BoardListPage`, `BoardObject` (aucun code de flux neuf, D5) ; `apps/web/src/core/shapes.ts:207` — `composeMatrix` ; `apps/web/src/core/api.ts:598` — `PAGE_WIDTH` (1920).
- Réutilise : la réduction d'un polygone de plus de 514 sommets reste à `placePolygon` (`app/board-io.ts:222`, `:286`), appelée par `buildBoardDocument` : `pdf-board.ts` ne réduit rien.

**Contraintes (recopiées de Global Constraints)**
- G2 — aucune chaîne hors tests ne contient un mot de `vocabulaire-interdit.json` sans dispense.
- G5 — vitest hors verrou ; délai dépassé sous charge : rejouer seul ; aucun délai relevé ; aucun test désactivé ni seuil changé.
- G6 — PDF fabriqués par T3 seulement.
- G9 — `platform/pdf-board.ts` n'importe rien de `app/` ; aucun cycle (`pdf-board` → `pdf-objects`, `png-encode`, `board-list`, `core/*`).
- G12 — fichiers ajoutés un par un, auteur jejeasterix, `Co-Authored-By`.

**Interdits.** Ne pas modifier `board-list.ts` ni `board-io.ts`. Aucun `.iwb`, aucun XML (voie 1 du prototype écartée, DA2). Aucun alignement `justify` émis (le cœur ne le porte pas, D9). Dégradés, motifs, détourages, transparences : ignorés (D14).

**Test et commande bornée**
`cd "$WT" && pnpm --filter @roomboard/web exec vitest run src/platform/pdf-board.test.ts src/platform/board-list.test.ts src/platform/import-graph.test.ts src/vocabulaire.test.ts --reporter=verbose 2>&1 | tail -60`
Preuve : `Test Files  4 passed (4)`, au moins 15 tests de `pdf-board`, noms `D12` et `Review Focus 2` présents.

**Critère « terminé ».** Tests verts, `tsc --noEmit` muet. Rapport : `Réutilisation : appelé platform/board-list.ts (types), core/shapes.ts composeMatrix ; écart — fonts en PdfFontSeen[] (genre requis par pickFont)`.

**Étapes**

- [ ] **Étape 1 : écrire le test (rouge)** — `apps/web/src/platform/pdf-board.test.ts`

```ts
import * as pdfLib from "pdf-lib";
import { unzlibSync } from "fflate";
import { describe, expect, it } from "vitest";
import { DIAPOS, pdfDiapos } from "../../../../scripts/essais/fabriques/pdf.mjs";
import { decodeBoardList, encodeBoardList, type BoardObject } from "./board-list";
import { pdfPageToBoard } from "./pdf-board";
import { extractPdfPage, type PdfImage, type PdfjsObjectsPage, type PdfjsOps, type PdfPageObjects, type PdfPath, type PdfTextItem } from "./pdf-objects";

const ID = [1, 0, 0, 1, 0, 0];
type Text = Extract<BoardObject, { kind: "text" }>;
function item(o: Partial<PdfTextItem> & { readonly str: string; readonly x: number; readonly baseline: number }): PdfTextItem {
  const size = o.size ?? 20;
  return { y: o.baseline - 0.9 * size, w: o.str.length * 0.5 * size, h: 1.1 * size, font: "Helvetica", generic: "sans-serif", size, color: "#000000", bold: false, italic: false, angle: 0, ox: o.x, oy: o.baseline, length: o.str.length * 0.5 * size, invisible: false, ...o };
}
/** Page de `w` × `h` points ; `lines` : indices des tronçons par ligne ; `blocks` : indices des lignes par paragraphe. */
function page(items: PdfTextItem[], lines: number[][], blocks: Array<{ lines: number[]; align?: "left" | "justify" | "center" | "right" }>, extra: Partial<PdfPageObjects> = {}, w = 960, h = 540): PdfPageObjects {
  const L = lines.map((ids) => {
    const ts = ids.map((i) => items[i]!);
    const x = Math.min(...ts.map((t) => t.x));
    return { x, y: Math.min(...ts.map((t) => t.y)), w: Math.max(...ts.map((t) => t.x + t.w)) - x, h: ts[0]!.h, baseline: ts[0]!.baseline, size: ts[0]!.size, angle: ts[0]!.angle, items: ids };
  });
  return { w, h, items, lines: L, blocks: blocks.map((b) => ({ x: 0, y: 0, w: 0, h: 0, size: 20, lines: b.lines, align: b.align ?? "left" })), paths: [], images: [], clips: 0, unsupported: {}, ...extra };
}
const path = (o: Partial<PdfPath> & Pick<PdfPath, "subpaths">): PdfPath => ({ order: 0, fill: null, stroke: null, width: 1, fillAlpha: 1, strokeAlpha: 1, ...o });
const rect = (x: number, y: number, w: number, h: number) => ({ kind: "rect" as const, points: [x, y, x + w, y + h], closed: true, box: [x, y, w, h] as const });
const texts = (objs: readonly BoardObject[]): Text[] => objs.filter((o): o is Text => o.kind === "text");

describe("page extraite → flux BoardList (OG99, D9 à D13)", () => {
  it("D10 : échelle 1920 / largeur ; A4 portrait (h/w ≥ 1,25), 16:9 paysage", () => {
    expect(pdfPageToBoard(page([], [], [], {}, 612, 792), 0).page.portrait).toBe(true);
    expect(pdfPageToBoard(page([], [], [], {}, 960, 540), 0).page.portrait).toBeUndefined();
    const r = pdfPageToBoard(page([], [], [], { paths: [path({ subpaths: [rect(10, 20, 30, 40)], fill: "#ff0000" })] }), 0);
    expect(r.page.objects[0]).toMatchObject({ kind: "shape", shape: "rect", x0: 20, y0: 40, x1: 80, y1: 120, fill: "#ff0000" });
  });
  it("D9 : un paragraphe de deux lignes → un texte, lignes séparées par \\n, segments famille, taille × échelle, couleur, gras, italique", () => {
    const items = [item({ str: "Bonjour", x: 100, baseline: 200, font: "TimesNewRomanPS-BoldMT", bold: true, color: "#c00000" }), item({ str: "le monde", x: 100, baseline: 225, font: "ABCDEF+Lato-Italic", italic: true })];
    const r = pdfPageToBoard(page(items, [[0], [1]], [{ lines: [0, 1] }]), 0);
    const [t] = texts(r.page.objects);
    expect(t!.spans).toEqual([
      { text: "Bonjour\n", attrs: { bold: true, color: "#c00000", size: 40, font: "Times New Roman" } },
      { text: "le monde", attrs: { italic: true, color: "#000000", size: 40, font: "Lato" } },
    ]);
    expect(r.fonts).toEqual([{ family: "Times New Roman", genre: "serif" }, { family: "Lato", genre: "sans" }]);
  });
  it("D9 : haut de boîte = ligne de base − 0,76 × taille ; largeur = 1,06 × w + taille ; hauteur = lignes × taille × 1,25", () => {
    const r = pdfPageToBoard(page([item({ str: "Bonjour", x: 100, baseline: 200, w: 70 })], [[0]], [{ lines: [0] }]), 0);
    const [t] = texts(r.page.objects);
    expect([t!.x, t!.y, t!.boxWidth, t!.boxHeight, t!.size, t!.m]).toEqual([200, 369.6, 188.4, 50, 40, ID]);
  });
  it("D9 : un blanc de plus de 1,5 × la taille coupe la ligne en deux textes", () => {
    const items = [item({ str: "Gauche", x: 100, baseline: 200, w: 60 }), item({ str: " ", x: 160, baseline: 200, w: 200 }), item({ str: "Droite", x: 360, baseline: 200, w: 60 })];
    const r = pdfPageToBoard(page(items, [[0, 1, 2]], [{ lines: [0] }]), 0);
    expect(texts(r.page.objects).map((t) => t.spans.map((s) => s.text).join(""))).toEqual(["Gauche", "Droite"]);
  });
  it("D9 : titre seul centré sur la page → align center ; paragraphe justify → aucun alignement ; right gardé", () => {
    const items = [item({ str: "Corps", x: 50, baseline: 300, w: 100 }), item({ str: "Titre", x: 430, baseline: 100, w: 100 }), item({ str: "Droite", x: 700, baseline: 400, w: 100 }), item({ str: "Droite 2", x: 700, baseline: 425, w: 100 })];
    const r = pdfPageToBoard(page(items, [[0], [1], [2], [3]], [{ lines: [0], align: "justify" }, { lines: [1] }, { lines: [2, 3], align: "right" }]), 0);
    const [corps, titre, droite] = texts(r.page.objects);
    expect([corps!.align, titre!.align, droite!.align]).toEqual([undefined, "center", "right"]);
    expect(titre!.x).toBeCloseTo(960 - (200 * 1.06 + 40) / 2, 5);
  });
  it("D9 : texte invisible (mode 3) ignoré, ni posé ni compté dans visibleChars", () => {
    const items = [item({ str: "vu", x: 100, baseline: 200 }), item({ str: "caché par une reconnaissance", x: 100, baseline: 300, invisible: true })];
    const r = pdfPageToBoard(page(items, [[0], [1]], [{ lines: [0] }, { lines: [1] }]), 0);
    expect(texts(r.page.objects).map((t) => t.spans[0]!.text)).toEqual(["vu"]);
    expect(r.visibleChars).toBe(2);
  });
  it("D9 : texte tourné de 90° : un texte, matrice de rotation, coin à la ligne de base − 0,76 × taille", () => {
    const items = [item({ str: "Vertical", x: 100, baseline: 300, ox: 100, oy: 300, angle: Math.PI / 2, length: 80 })];
    const [t] = texts(pdfPageToBoard(page(items, [[0]], [{ lines: [0] }]), 0).page.objects);
    expect(t!.m.map((v) => Math.round(v * 1000) / 1000)).toEqual([0, 1, -1, 0, 200 + 0.76 * 40, 600]);
    expect([t!.x, t!.y, t!.boxWidth, t!.boxHeight]).toEqual([0, 0, 209.6, 50]);
  });
  it("D12 : rectangle, ellipse, trait, flèche (trait + pointe pleine de même couleur), polygone rempli, tracé seul, sous-chemins en groupe", () => {
    const tri = { kind: "poly" as const, points: [100, 95, 114, 100, 100, 105], closed: true, box: [100, 95, 14, 10] as const };
    const paths = [
      path({ order: 1, subpaths: [{ kind: "ellipse", points: [0, 0, 20, 10], closed: true, box: [0, 0, 20, 10] }], fill: "#00ff00" }),
      path({ order: 2, subpaths: [{ kind: "line", points: [0, 100, 100, 100], closed: false, box: [0, 100, 100, 0] }], stroke: "#c00000", width: 3 }),
      path({ order: 3, subpaths: [tri], fill: "#c00000" }),
      path({ order: 4, subpaths: [{ kind: "line", points: [0, 200, 50, 200], closed: false, box: [0, 200, 50, 0] }], stroke: "#000000" }),
      path({ order: 5, subpaths: [{ kind: "poly", points: [0, 0, 10, 0, 5, 9], closed: true, box: [0, 0, 10, 9] }], fill: "#4472c4" }),
      path({ order: 6, subpaths: [{ kind: "curve", points: [0, 0, 5, 5, 10, 0], closed: false, box: [0, 0, 10, 5] }], stroke: "#333333" }),
      path({ order: 7, subpaths: [rect(0, 0, 5, 5), rect(10, 0, 5, 5)], fill: "#111111" }),
    ];
    const objs = pdfPageToBoard(page([], [], [], { paths }), 0).page.objects;
    const kinds = objs.map((o) => (o.kind === "shape" ? o.shape : o.kind));
    expect(kinds).toEqual(["ellipse", "arrow", "line", "polygon", "stroke", "group"]);
    expect(objs[1]).toMatchObject({ kind: "shape", shape: "arrow", x0: 0, y0: 200, x1: 228, y1: 200, color: "#c00000", width: 6, fill: null });
    expect(objs[4]).toMatchObject({ kind: "stroke", color: "#333333", points: [0, 0, 0.5, 10, 10, 0.5, 20, 0, 0.5] });
    const g5 = objs[5];
    expect(g5?.kind === "group" ? g5.children.length : 0).toBe(2);
  });
  it("D12 : remplissage puis contour du même tracé → un seul objet, fond et contour", () => {
    const paths = [path({ order: 1, subpaths: [rect(10, 10, 20, 20)], fill: "#ffff00" }), path({ order: 2, subpaths: [rect(10, 10, 20, 20)], stroke: "#000000", width: 2 })];
    const objs = pdfPageToBoard(page([], [], [], { paths }), 0).page.objects;
    expect(objs).toHaveLength(1);
    expect(objs[0]).toMatchObject({ kind: "shape", shape: "rect", fill: "#ffff00", color: "#000000", width: 4 });
  });
  it("D12 : rectangle blanc pleine page ignoré ; rectangle bleu pleine page → fond de la page", () => {
    const white = pdfPageToBoard(page([], [], [], { paths: [path({ subpaths: [rect(0, 0, 960, 540)], fill: "#ffffff" })] }), 0).page;
    expect([white.background, white.objects.length]).toEqual([null, 0]);
    const blue = pdfPageToBoard(page([], [], [], { paths: [path({ subpaths: [rect(0, 0, 960, 540)], fill: "#1f3864" })] }), 0).page;
    expect([blue.background, blue.objects.length]).toEqual(["#1f3864", 0]);
  });
  it("D11 : image : matrice × échelle, x = y = 0, w × h en pixels, PNG lisible au chemin images/p<n>-<clé>.png", () => {
    const im: PdfImage = { order: 1, key: "img_p1_1", matrix: [20, 0, 0, 15, 42, 99], pxw: 2, pxh: 1, channels: 3, data: Uint8Array.from([1, 2, 3, 4, 5, 6]) };
    const r = pdfPageToBoard(page([], [], [], { images: [im] }), 2);
    expect(r.page.objects[0]).toEqual({ kind: "image", m: [40, 0, 0, 30, 84, 198], x: 0, y: 0, w: 2, h: 1, path: "images/p3-img_p1_1.png" });
    expect(r.images.map((i) => i.path)).toEqual(["images/p3-img_p1_1.png"]);
    expect([...r.images[0]!.bytes.subarray(1, 4)].map((c) => String.fromCharCode(c)).join("")).toBe("PNG");
    expect(unzlibSync(r.images[0]!.bytes.subarray(41, r.images[0]!.bytes.length - 16)).length).toBe(7);
  });
  it("Review Focus 2 (D11) : la même image dessinée deux fois → un seul PNG, deux images au même chemin", () => {
    const base: PdfImage = { order: 1, key: "img/1", matrix: [10, 0, 0, 10, 0, 0], pxw: 1, pxh: 1, channels: 4, data: Uint8Array.from([0, 0, 0, 255]) };
    const r = pdfPageToBoard(page([], [], [], { images: [base, { ...base, order: 2, matrix: [10, 0, 0, 10, 50, 0] }] }), 0);
    expect(r.images).toHaveLength(1);
    expect(r.page.objects.map((o) => (o.kind === "image" ? o.path : ""))).toEqual(["images/p1-img_1.png", "images/p1-img_1.png"]);
  });
  it("D13 : formes et images dans l'ordre du PDF, textes au-dessus", () => {
    const im: PdfImage = { order: 1, key: "a", matrix: [1, 0, 0, 1, 0, 0], pxw: 1, pxh: 1, channels: 1, data: Uint8Array.from([0]) };
    const r = pdfPageToBoard(page([item({ str: "T", x: 0, baseline: 50 })], [[0]], [{ lines: [0] }], { images: [im], paths: [path({ order: 0, subpaths: [rect(0, 0, 5, 5)], fill: "#000000" }), path({ order: 2, subpaths: [rect(9, 9, 5, 5)], fill: "#000000" })] }), 0);
    expect(r.page.objects.map((o) => o.kind)).toEqual(["shape", "image", "shape", "text"]);
  });
  it("Review Focus 3 (D4) : police au nom interdit ou trop long nettoyée (sans \" \\ ; { }, 48 caractères au plus)", () => {
    const items = [item({ str: "a", x: 0, baseline: 50, font: 'Bad"Fo;nt{x}' }), item({ str: "b", x: 0, baseline: 150, font: "A".repeat(60) })];
    const [a, b] = texts(pdfPageToBoard(page(items, [[0], [1]], [{ lines: [0] }, { lines: [1] }]), 0).page.objects);
    expect(a!.spans[0]!.attrs.font).toBe("BadFontx");
    expect(b!.spans[0]!.attrs.font!.length).toBe(48);
  });
  it("D9 : paragraphe fait d'espaces seulement : aucun texte", () => {
    const r = pdfPageToBoard(page([item({ str: "   ", x: 0, baseline: 50 })], [[0]], [{ lines: [0] }]), 0);
    expect(texts(r.page.objects)).toEqual([]);
  });
  it("intégration : diapos p. 2 (pdf.js réel) — titre, rectangle, ellipse, flèche, polygone ; le flux encodé se relit (mêmes sortes, mêmes textes)", async () => {
    const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
    const png1 = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="), (c) => c.charCodeAt(0));
    const task = pdfjs.getDocument({ data: await pdfDiapos(pdfLib, png1), fontExtraProperties: true, isEvalSupported: false, isOffscreenCanvasSupported: false, verbosity: 0 });
    try {
      const doc = await task.promise;
      const p = await extractPdfPage((await doc.getPage(2)) as unknown as PdfjsObjectsPage, pdfjs.OPS as unknown as PdfjsOps);
      const r = pdfPageToBoard(p, 1);
      const kinds = r.page.objects.map((o) => (o.kind === "shape" ? o.shape : o.kind));
      expect(["rect", "ellipse", "arrow", "polygon", "text"].every((k) => kinds.includes(k))).toBe(true);
      const title = texts(r.page.objects).find((t) => t.spans[0]!.text.startsWith("Schéma du cycle"));
      expect(title && [title.spans[0]!.attrs.bold, title.spans[0]!.attrs.color, title.size]).toEqual([true, "#1f3864", Math.round(DIAPOS.title.size * (1920 / DIAPOS.w) * 100) / 100]);
      const data = encodeBoardList([r.page]);
      const back = decodeBoardList(data.ops, data.texts)[0]!; // flux en Float32 : on compare la forme, pas les décimales
      expect(back.objects.map((o) => o.kind)).toEqual(r.page.objects.map((o) => o.kind));
      expect(texts(back.objects).map((t) => t.spans.map((sp) => sp.text).join(""))).toEqual(texts(r.page.objects).map((t) => t.spans.map((sp) => sp.text).join("")));
    } finally {
      await task.destroy();
    }
  });
});
```

  Note sur les attentes : `size: 40` = 20 × (1920 / 960) ; flèche `width: 6` = 3 × 2, `x1 = 114 × 2` (pointe du triangle, sommet le plus loin du départ) ; `y` du texte = 200 × 2 − 0,76 × 40 ; `boxWidth` = 70 × 2 × 1,06 + 40 ; texte tourné : origine (200, 600), coin = (200 + 0,76 × 40 × sin 90°, 600 − 0,76 × 40 × cos 90°). L'assertion `Bad"Fo;nt{x}` → `BadFontx` (caractères interdits retirés sans espace) ; `boxWidth` du texte tourné = 80 × 2 × 1,06 + 40 = 209,6 (arrondi au centième par `r2`) ; titre centré : x = 860 + 100 − 126 = 834.

- [ ] **Étape 2 : lancer, constater l'échec**
`cd "$WT" && pnpm --filter @roomboard/web exec vitest run src/platform/pdf-board.test.ts 2>&1 | tail -20` — attendu : `FAIL`, import `./pdf-board` introuvable.

- [ ] **Étape 3 : écrire `apps/web/src/platform/pdf-board.ts` — en-tête, chemins, images**

```ts
/**
 * Page extraite → page du flux BoardList (OG99, D9 à D13, DA2) : échelle 1920 / largeur de page (comme le fond actuel),
 * portrait si hauteur / largeur ≥ 1,25 ; formes et images dans l'ordre du PDF, textes au-dessus ; un texte par paragraphe,
 * lignes gardées par `\n`, coupé en morceaux là où un blanc dépasse 1,5 × la taille ; images en PNG, un fichier par image
 * du PDF. Pur : aucun DOM ; joué dans le Worker d'extraction et en processus par la CLI. Port de `pdf2rb.mjs` (prototype
 * OG58), sans le détour par le `.iwb`. Polygones de plus de 514 sommets : réduits à la pose (`placePolygon`).
 */
import { PAGE_WIDTH, type Matrix, type TextAttrs, type TextSpan } from "../core/api";
import { genreOfGeneric, pdfFontFamily, type FontGenre } from "../core/fonts";
import { composeMatrix } from "../core/shapes";
import type { BoardListPage, BoardObject } from "./board-list";
import { simplifyRing, type PdfPageObjects, type PdfPath, type PdfSubpath, type PdfTextBlock, type PdfTextLine } from "./pdf-objects";
import { encodePng } from "./png-encode";

export interface PdfFontSeen {
  readonly family: string;
  readonly genre: FontGenre | null;
}
export interface PdfBoardImage {
  readonly path: string;
  readonly bytes: Uint8Array;
}
export interface PdfBoardPage {
  readonly page: BoardListPage;
  readonly images: readonly PdfBoardImage[];
  readonly fonts: readonly PdfFontSeen[];
  readonly visibleChars: number;
}
/** D10 (règle d'OG89) : page portrait au-delà de ce rapport hauteur / largeur. */
export const PORTRAIT_RATIO = 1.25;
/** D9 (H2-1) : haut de boîte = ligne de base − 0,76 × taille ; largeur = 1,06 × largeur + taille. */
export const TEXT_TOP = 0.76;
export const TEXT_WIDTH = 1.06;
/** D9 : un blanc de plus de 1,5 × la taille coupe la ligne. */
export const PIECE_GAP = 1.5;
/** `TEXT_LINE_HEIGHT` du cœur (`engine/text-layout.ts:13`), recopié : le Worker n'embarque pas le moteur de rendu. */
const LINE_HEIGHT = 1.25;
const ID: Matrix = [1, 0, 0, 1, 0, 0];
const BLANK = /^\s*$/;
const r2 = (v: number): number => Math.round(v * 100) / 100;
/** D4 : `font` de 1 à 48 caractères, sans `" \ ; { }`. */
const fontName = (family: string): string | null => {
  const f = family.replace(/["\\;{}]/g, "").trim().slice(0, 48).trim();
  return f === "" ? null : f;
};

/** Flèche (D12) : trait de 2 points + triangle plein de la couleur du trait, un sommet près de son bout ; la pointe est
 *  le sommet le plus loin du départ ; le triangle est absorbé. */
function arrowTips(paths: readonly PdfPath[]): { readonly absorbed: Set<number>; readonly tip: Map<number, readonly [number, number]> } {
  const absorbed = new Set<number>();
  const tip = new Map<number, readonly [number, number]>();
  paths.forEach((q, i) => {
    const sub = q.subpaths.length === 1 ? q.subpaths[0] : undefined;
    if (sub?.kind !== "line" || q.stroke === null) return;
    const [sx, sy, ex, ey] = sub.points as [number, number, number, number];
    for (let j = 0; j < paths.length; j++) {
      const t = paths[j]!;
      if (j === i || absorbed.has(j) || t.fill !== q.stroke || t.subpaths.length !== 1) continue;
      const tri = simplifyRing(t.subpaths[0]!.points);
      if (tri.length !== 6) continue;
      const vs = [0, 1, 2].map((k) => [tri[2 * k]!, tri[2 * k + 1]!] as const);
      const near = Math.min(...vs.map(([x, y]) => Math.hypot(x - ex, y - ey)));
      if (near >= Math.max(8, q.width * 6)) continue;
      const far = vs.reduce((best, v) => (Math.hypot(v[0] - sx, v[1] - sy) > Math.hypot(best[0] - sx, best[1] - sy) ? v : best));
      absorbed.add(j);
      tip.set(i, far);
      return;
    }
  });
  return { absorbed, tip };
}

const sameGeometry = (a: PdfPath, b: PdfPath): boolean => {
  const x = a.subpaths.length === 1 ? a.subpaths[0] : undefined;
  const y = b.subpaths.length === 1 ? b.subpaths[0] : undefined;
  return x !== undefined && y !== undefined && x.kind === y.kind && x.points.length === y.points.length && x.box.every((v, k) => Math.abs(v - y.box[k]!) < 0.01);
};

/** D12 : rectangle d'axes blanc pleine page : ignoré (rendu « blanc ») ; d'une autre couleur : fond de la page. */
function fullPageColor(q: PdfPath, p: PdfPageObjects): string | null {
  const sub = q.subpaths.length === 1 ? q.subpaths[0] : undefined;
  if (sub?.kind !== "rect" || q.fill === null || q.stroke !== null) return null;
  return sub.box[2] >= 0.98 * p.w && sub.box[3] >= 0.98 * p.h ? q.fill : null;
}

function subpathObjects(sub: PdfSubpath, fill: string | null, stroke: string | null, width: number, s: number, tip: readonly [number, number] | null): BoardObject[] {
  const color = stroke ?? fill ?? "#000000";
  const w = Math.max(width, 0.5) * s;
  const P = sub.points.map((v) => v * s);
  switch (sub.kind) {
    case "rect":
    case "ellipse":
      return [{ kind: "shape", shape: sub.kind, m: ID, x0: P[0]!, y0: P[1]!, x1: P[2]!, y1: P[3]!, color, width: w, fill }];
    case "line": {
      if (stroke === null) return [];
      const end = tip ?? [sub.points[2]!, sub.points[3]!];
      return [{ kind: "shape", shape: tip === null ? "line" : "arrow", m: ID, x0: P[0]!, y0: P[1]!, x1: end[0] * s, y1: end[1] * s, color: stroke, width: w, fill: null }];
    }
    default: {
      if (fill !== null && P.length >= 6) {
        const n = P.length;
        const pts = Math.hypot(P[0]! - P[n - 2]!, P[1]! - P[n - 1]!) < 0.01 ? P.slice(0, -2) : P; // premier sommet non répété
        return pts.length >= 6 ? [{ kind: "polygon", m: ID, color, width: w, fill, points: pts }] : [];
      }
      if (stroke === null || P.length < 4) return [];
      const ring = sub.closed ? [...P, P[0]!, P[1]!] : P;
      const points: number[] = [];
      for (let k = 0; k + 1 < ring.length; k += 2) points.push(ring[k]!, ring[k + 1]!, 0.5);
      return [{ kind: "stroke", m: ID, color: stroke, width: w, points }];
    }
  }
}
```

- [ ] **Étape 4 : ajouter les textes**

```ts
interface Look {
  readonly font: string | null;
  readonly size: number;
  readonly color: string;
  readonly bold: boolean;
  readonly italic: boolean;
}
interface Piece {
  readonly x: number;
  w: number;
  readonly baseline: number;
  readonly items: number[];
}
const sameLook = (a: Look, b: Look): boolean => a.font === b.font && a.size === b.size && a.color === b.color && a.bold === b.bold && a.italic === b.italic;
const attrsOf = (l: Look): TextAttrs => ({ ...(l.bold ? { bold: true as const } : {}), ...(l.italic ? { italic: true as const } : {}), color: l.color, size: l.size, ...(l.font !== null ? { font: l.font } : {}) });
/** Taille la plus fréquente ; à égalité, la première rencontrée. */
function mostFrequent(sizes: readonly number[]): number {
  const n = new Map<number, number>();
  for (const v of sizes) n.set(v, (n.get(v) ?? 0) + 1);
  let best = sizes[0] ?? 0;
  for (const v of sizes) if ((n.get(v) ?? 0) > (n.get(best) ?? 0)) best = v;
  return best;
}

/** D9 : une ligne coupée là où un blanc dépasse 1,5 × la taille ; tronçons invisibles laissés. */
function piecesOf(p: PdfPageObjects, line: PdfTextLine): Piece[] {
  const ids = line.items.filter((k) => !p.items[k]!.invisible).sort((a, b) => p.items[a]!.x - p.items[b]!.x);
  const out: Piece[] = [];
  let cut = true;
  for (const k of ids) {
    const t = p.items[k]!;
    const prev = out[out.length - 1];
    if (BLANK.test(t.str)) {
      if (t.w > PIECE_GAP * t.size) cut = true;
      else prev?.items.push(k);
      continue;
    }
    const pt = prev === undefined ? undefined : p.items[prev.items[prev.items.length - 1]!];
    if (!cut && prev !== undefined && pt !== undefined && t.x - (pt.x + pt.w) <= PIECE_GAP * Math.max(t.size, pt.size)) {
      prev.items.push(k);
      prev.w = Math.max(prev.w, t.x + t.w - prev.x);
    } else out.push({ x: t.x, w: t.w, baseline: line.baseline, items: [k] });
    cut = false;
  }
  return out;
}

function spansOf(p: PdfPageObjects, piece: Piece, s: number, seen: Map<string, PdfFontSeen>): Array<{ text: string; look: Look }> {
  const spans: Array<{ text: string; look: Look }> = [];
  let color = "#000000";
  for (const k of piece.items) {
    const t = p.items[k]!;
    if (t.invisible || t.str === "") continue;
    if (t.color !== null) color = t.color;
    const fam = pdfFontFamily(t.font);
    const font = fontName(fam.family);
    if (font !== null && !seen.has(font)) seen.set(font, { family: font, genre: fam.genre ?? genreOfGeneric(t.generic) });
    const look: Look = { font, size: r2(t.size * s), color, bold: t.bold, italic: t.italic };
    const last = spans[spans.length - 1];
    if (last !== undefined && (sameLook(last.look, look) || BLANK.test(t.str))) last.text += t.str;
    else spans.push({ text: t.str, look });
  }
  return spans;
}

function textOf(p: PdfPageObjects, pieces: readonly Piece[], align: PdfTextBlock["align"], s: number, seen: Map<string, PdfFontSeen>): BoardObject | null {
  const ls = pieces.map((q) => ({ q, spans: spansOf(p, q, s, seen) })).filter((l) => l.spans.some((sp) => !BLANK.test(sp.text)));
  if (ls.length === 0) return null;
  ls.sort((a, b) => a.q.baseline - b.q.baseline);
  const spans: TextSpan[] = [];
  ls.forEach((l, k) => l.spans.forEach((sp, j) => spans.push({ text: k < ls.length - 1 && j === l.spans.length - 1 ? `${sp.text}\n` : sp.text, attrs: attrsOf(sp.look) })));
  const size = mostFrequent(ls.flatMap((l) => l.spans.map((sp) => sp.look.size)));
  const firstSize = Math.max(...ls[0]!.spans.map((sp) => sp.look.size));
  const x = Math.min(...ls.map((l) => l.q.x)) * s;
  const w = Math.max(...ls.map((l) => l.q.x + l.q.w)) * s - x;
  const boxWidth = w * TEXT_WIDTH + size;
  const bx = align === "center" ? x + w / 2 - boxWidth / 2 : align === "right" ? x + w - boxWidth : x;
  return {
    kind: "text", m: ID, x: r2(bx), y: r2(ls[0]!.q.baseline * s - TEXT_TOP * firstSize), boxWidth: r2(boxWidth), boxHeight: r2(ls.length * size * LINE_HEIGHT), size,
    color: ls[0]!.spans[0]!.look.color, spans, ...(align === "center" || align === "right" ? { align } : {}),
  };
}

/** D9 : texte tourné : un texte par tronçon, matrice de rotation, coin haut-gauche à la ligne de base − 0,76 × taille. */
function turnedOf(p: PdfPageObjects, piece: Piece, s: number, seen: Map<string, PdfFontSeen>): BoardObject | null {
  const spans = spansOf(p, piece, s, seen);
  if (!spans.some((sp) => !BLANK.test(sp.text))) return null;
  const t = p.items[piece.items[0]!]!;
  const size = mostFrequent(spans.map((sp) => sp.look.size));
  const cos = Math.cos(t.angle);
  const sin = Math.sin(t.angle);
  const m: Matrix = [cos, sin, -sin, cos, t.ox * s + TEXT_TOP * size * sin, t.oy * s - TEXT_TOP * size * cos];
  return { kind: "text", m, x: 0, y: 0, boxWidth: r2(t.length * s * TEXT_WIDTH + size), boxHeight: r2(size * LINE_HEIGHT), size, color: spans[0]!.look.color, spans: spans.map((sp) => ({ text: sp.text, attrs: attrsOf(sp.look) })) };
}

function textObjects(p: PdfPageObjects, s: number): { objects: BoardObject[]; fonts: PdfFontSeen[]; visible: number } {
  const pieces = p.lines.map((l) => piecesOf(p, l));
  const minX = p.lines.length === 0 ? 0 : Math.min(...p.lines.map((l) => l.x));
  const groups: Array<{ pieces: Piece[]; align: PdfTextBlock["align"] }> = [];
  for (const b of p.blocks) {
    const ls = b.lines.map((li) => pieces[li] ?? []);
    if (ls.some((ps) => ps.length > 1)) {
      for (const ps of ls) for (const q of ps) groups.push({ pieces: [q], align: "left" });
      continue;
    }
    const g = ls.flat();
    const one = g.length === 1 ? g[0] : undefined;
    const centered = one !== undefined && Math.abs(one.x + one.w / 2 - p.w / 2) < 0.02 * p.w && one.x > minX + 0.05 * p.w;
    groups.push({ pieces: g, align: centered ? "center" : b.align });
  }
  const seen = new Map<string, PdfFontSeen>();
  const objects: BoardObject[] = [];
  for (const g of groups) {
    const first = g.pieces[0];
    if (first === undefined) continue;
    const o = p.items[first.items[0]!]!.angle !== 0 ? turnedOf(p, first, s, seen) : textOf(p, g.pieces, g.align, s, seen);
    if (o !== null) objects.push(o);
  }
  const visible = p.items.reduce((n, t) => (t.invisible ? n : n + t.str.replace(/\s/g, "").length), 0);
  return { objects, fonts: [...seen.values()], visible };
}
```

- [ ] **Étape 5 : ajouter `pdfPageToBoard`**

```ts
export function pdfPageToBoard(p: PdfPageObjects, index: number): PdfBoardPage {
  const s = PAGE_WIDTH / p.w;
  const drawn: Array<{ readonly order: number; readonly o: BoardObject }> = [];
  let background: string | null = null;
  const arrows = arrowTips(p.paths);
  for (let i = 0; i < p.paths.length; i++) {
    if (arrows.absorbed.has(i)) continue;
    const q = p.paths[i]!;
    let stroke = q.stroke;
    let width = q.width;
    const next = p.paths[i + 1];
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
  const files = new Map<string, string>();
  const images: PdfBoardImage[] = [];
  for (const im of p.images) {
    let path = files.get(im.key);
    if (path === undefined) {
      path = `images/p${index + 1}-${im.key.replace(/[^A-Za-z0-9_-]/g, "_")}.png`;
      files.set(im.key, path);
      images.push({ path, bytes: encodePng(im.pxw, im.pxh, im.channels, im.data) });
    }
    drawn.push({ order: im.order, o: { kind: "image", m: composeMatrix([s, 0, 0, s, 0, 0], im.matrix), x: 0, y: 0, w: im.pxw, h: im.pxh, path } });
  }
  drawn.sort((a, b) => a.order - b.order);
  const t = textObjects(p, s);
  const page: BoardListPage = { background, ...(p.h / p.w >= PORTRAIT_RATIO ? { portrait: true as const } : {}), objects: [...drawn.map((d) => d.o), ...t.objects] };
  return { page, images, fonts: t.fonts, visibleChars: t.visible };
}
```

  Attention à l'arrow et au remplissage fusionné : la pointe de la flèche est cherchée avant la fusion ; une flèche n'est jamais fusionnée (un trait n'a pas de remplissage).

- [ ] **Étape 6 : lancer, corriger jusqu'au vert**
`cd "$WT" && pnpm --filter @roomboard/web exec vitest run src/platform/pdf-board.test.ts --reporter=verbose 2>&1 | tail -60` — attendu : `Tests  16 passed (16)`. Une attente fausse d'arithmétique se corrige par le calcul de la note de l'étape 1, jamais en élargissant une tolérance.

- [ ] **Étape 7 : preuve bornée et types**
`cd "$WT" && pnpm --filter @roomboard/web exec vitest run src/platform/pdf-board.test.ts src/platform/board-list.test.ts src/platform/import-graph.test.ts src/vocabulaire.test.ts --reporter=verbose 2>&1 | tail -60` — attendu : `Test Files  4 passed (4)` ; `tsc --noEmit` muet.

- [ ] **Étape 8 : commit**

```bash
cd "$WT" && git add apps/web/src/platform/pdf-board.ts && git add apps/web/src/platform/pdf-board.test.ts && git commit --author="jejeasterix <jejeasterix@users.noreply.github.com>" -m "feat(pdf): extracted PDF page to BoardList page, PNG images and seen fonts (OG99 T6)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
<a id="tache-t7"></a>
### Tâche T7 — Worker d'extraction et `runStream`

**Objectif.** Extraire un PDF page par page hors de la page : un Worker jetable par import charge pdf.js dans son propre fil (voie de la CLI), fait la pré-passe du scan, poste une page à la fois (flux BoardList codé, PNG, polices vues, caractères visibles, millisecondes), puis `done` ; la page reçoit par `runStream`, délai d'inactivité de 60 s remis à zéro à chaque page, Worker arrêté en `finally`. Le même corps se joue en processus (CLI, tests) : parité Worker / processus. Sert S5 (l'interface répond pendant l'import).

**Subagent :** concepteur-critique. **Dossier :** `WT=~/.cache/tmp/og99-wt` (ou le worktree isolé donné par l'orchestrateur).

**Patron à ne pas reprendre.**
- `apps/web/src/platform/one-shot-worker.ts:19-45` (`runOnce`) : une seule réponse et un délai global — 500 pages ne tiennent dans aucun délai juste (DA1, écarté). `runOnce` reste inchangé ; `runStream` est une fonction sœur dans le même module.
- `apps/web/src/platform/pdf-load.ts:60-71` (`loadPdfjs`) et `apps/web/src/platform/pdf-worker.ts:1-5` : le worker de rendu de pdf.js, piloté depuis la page — l'analyse resterait sur la page et la figerait (D6, écarté). Ne pas créer de `GlobalWorkerOptions.workerPort` dans le Worker d'extraction.
- Ne pas prendre pour une part la poignée de main que le worker de pdf.js poste seul à son import dans un Worker (`{ sourceName: "worker", targetName: "main", action: "ready" }`, amorce `WorkerMessageHandler.initializeFromPort(self)`, `node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs:71010-71013`) : elle est ignorée, jamais comptée.

**Chemin de référence.** `apps/cli/src/pdf-node.ts:33-38` (`globalThis.pdfjsWorker ??= await import(…pdf.worker.mjs)` puis `pdf.mjs`) ; `apps/web/src/platform/board-worker.ts:14-23` (coquille d'un Worker : corps, `postMessage` avec `transfer`, `{ error }`) ; `apps/web/src/platform/board-reader.ts:202-212` (client : copie des octets, transfert, contrôle de la réponse) ; `apps/web/src/platform/pdf-load.ts:43-48` (`pdfjsBinding`) ; `apps/web/src/platform/pdf-render.ts:62-63` (règle du PDF chiffré).

**Fichiers**
- Modifier : `apps/web/src/platform/one-shot-worker.ts` (ajout de `runStream` après `runOnce`)
- Modifier : `apps/web/src/platform/one-shot-worker.test.ts` (nouveau `describe`)
- Créer : `apps/web/src/platform/pdf-objects-reader.ts`
- Créer : `apps/web/src/platform/pdf-objects-reader.test.ts`
- Créer : `apps/web/src/platform/pdf-objects-worker.ts`
- Créer : `apps/web/src/platform/pdfjs-worker.d.ts`
- Modifier : `apps/web/src/platform/pdf-render.ts` (une ligne : `export const encryptedInfo = encrypted;` après `const encrypted`)

  Écart à la carte du cadrage (T7 n'y nommait que le Worker et `one-shot-worker.ts`) : `pdf-objects-reader.ts` porte le corps du Worker et le client, parce qu'une entrée de Worker (`self.onmessage`) ne s'importe pas dans un test ni dans la CLI (patron `board-worker.ts` / `board-reader.ts`) ; `pdfjs-worker.d.ts` donne le type de `pdf.worker.mjs` à l'import dynamique (pdfjs-dist n'en livre pas ; même déclaration que `apps/cli/src/pdfjs-worker.d.ts`) ; `pdf-render.ts` exporte sa règle du PDF chiffré pour qu'elle ne soit pas écrite deux fois.

**Interfaces**
- Consomme :
  - T5 : `extractPdfPage(page, ops)`, `PdfjsObjectsPage`, `PdfjsOps` de `platform/pdf-objects.ts`.
  - T6 : `pdfPageToBoard(p, index)`, `PdfFontSeen`, `PdfBoardImage` de `platform/pdf-board.ts`.
  - T3 : `pdfPages`, `pdfScan` (tests).
- Produit (utilisé par T8, T9, T10) :

```ts
// one-shot-worker.ts
export async function runStream(spawn: () => WorkerLike, message: unknown, transfer: Transferable[], idleMs: number, onPart: (d: unknown) => "more" | "done", failure: string): Promise<void>
// pdf-objects-reader.ts
export const PDF_OBJECTS_IDLE_MS = 60_000;
export const PDF_OBJECTS_FAILED_MESSAGE = "lecture du PDF interrompue";
export const PDF_OBJECTS_OPTIONS: Readonly<Record<string, unknown>>;
export interface PdfObjectsUrls { readonly cMapUrl: string; readonly standardFontDataUrl: string; readonly wasmUrl: string }
export interface PdfObjectsJob { readonly bytes: Uint8Array; readonly urls: PdfObjectsUrls | null }
export interface PdfPagePart { readonly index: number; readonly ops: Float32Array; readonly texts: readonly string[]; readonly images: readonly PdfBoardImage[]; readonly fonts: readonly PdfFontSeen[]; readonly visibleChars: number; readonly ms: number }
export type PdfObjectsResult = { readonly kind: "scan"; readonly total: number } | { readonly kind: "pages"; readonly total: number; readonly pages: readonly PdfPagePart[] };
export type PdfObjectsMessage =
  | { readonly kind: "start"; readonly total: number; readonly pages: number }
  | { readonly kind: "scan"; readonly total: number }
  | { readonly kind: "page"; readonly part: PdfPagePart }
  | { readonly kind: "done" }
  | { readonly kind: "error"; readonly code: "encrypted" | "unreadable"; readonly message: string };
export interface PdfjsObjectsModule extends PdfjsModule { readonly OPS: PdfjsOps }
export async function pdfObjectsJob(pdfjs: PdfjsObjectsModule, job: PdfObjectsJob, emit: (m: PdfObjectsMessage, transfer: Transferable[]) => void): Promise<void>
export function collectPdfObjects(): { onPart(d: unknown): "more" | "done"; result(): PdfObjectsResult }
export interface PdfObjectsReader { extract(bytes: Uint8Array, urls: PdfObjectsUrls | null): Promise<PdfObjectsResult> }
export function createPdfObjectsReader(spawn: () => WorkerLike, idleMs?: number): PdfObjectsReader
export async function extractPdfObjectsInProcess(pdfjs: PdfjsObjectsModule, bytes: Uint8Array, urls?: PdfObjectsUrls | null): Promise<PdfObjectsResult>
// pdf-render.ts
export const encryptedInfo: (info: unknown) => boolean;
```

  Écart à la signature du cadrage : `runStream` sans paramètre de type (le `<T>` du cadrage n'était porté par aucun argument). Un PDF chiffré rejette `PdfEncryptedError` (`collectPdfObjects`) ; illisible : `Error(message de pdf.js)` ; Worker muet 60 s, planté ou réponse mal formée : `Error("lecture du PDF interrompue")`.
- Réutilise : `apps/web/src/platform/one-shot-worker.ts:19` — étendu par `runStream(spawn, message, transfer, idleMs, onPart, failure)` (même module, même arrêt en `finally`).
- Réutilise : `apps/web/src/platform/pdf-load.ts:43` — `pdfjsBinding(pdfjs, options)` avec les options de D6 (`fontExtraProperties: true`, `disableFontFace: true`, `useSystemFonts: false`, `isOffscreenCanvasSupported: false`, `isImageDecoderSupported: false`, `isEvalSupported: false`, `verbosity: 0`, `cMapUrl` + `cMapPacked`, `standardFontDataUrl`, `wasmUrl` du message).
- Réutilise : `apps/cli/src/pdf-node.ts:33` — patron `globalThis.pdfjsWorker ??= await import("pdfjs-dist/legacy/build/pdf.worker.mjs")` (dans `pdf-objects-worker.ts`).
- Réutilise : `apps/web/src/platform/board-list.ts:286` — `encodeBoardList(pages)` (une page par part) ; `apps/web/src/core/api.ts:603` — `PDF_MAX_PAGES` (500).

**Contraintes (recopiées de Global Constraints)**
- G2 — aucune chaîne hors tests ne contient un mot de `vocabulaire-interdit.json` sans dispense (« lecture du PDF interrompue » : permis).
- G5 — vitest hors verrou ; un délai dépassé sous charge (pdf.js) se rejoue seul ; aucun délai relevé ; aucun test désactivé ni seuil changé.
- G6 — PDF fabriqués par T3 seulement.
- G7 — aucune dépendance neuve.
- G9 — aucun fichier de `platform/` n'importe `app/` ; aucun cycle (`pdf-objects-reader` → `pdf-board` → `pdf-objects`, `png-encode`, `board-list` ; → `pdf-load`, `pdf-render`, `one-shot-worker`).
- G12 — fichiers ajoutés un par un, auteur jejeasterix, `Co-Authored-By`.

**Interdits.** Ne pas modifier `runOnce`, `inlineWorker`, `pdf-worker.ts`, `pdf-load.ts`, `board-reader.ts`. Aucun délai global. Le Worker n'est jamais gardé entre deux imports. `pdf-objects-worker.ts` n'est importé par aucun test (créé par `main.ts`, T9).

**Test et commande bornée**
`cd "$WT" && pnpm --filter @roomboard/web exec vitest run src/platform/one-shot-worker.test.ts src/platform/pdf-objects-reader.test.ts src/platform/board-reader.test.ts src/platform/pdf-render.test.ts src/platform/import-graph.test.ts src/vocabulaire.test.ts --reporter=verbose 2>&1 | tail -80`
Preuve : `Test Files  6 passed (6)` ; `one-shot-worker` + `pdf-objects-reader` : au moins 19 tests, noms `runStream` et `parité` présents.

**Critère « terminé ».** Tests verts, `tsc --noEmit` muet, `import-graph.test.ts` vert. Rapport : `Réutilisation : appelé platform/one-shot-worker.ts (runStream ajouté), platform/pdf-load.ts pdfjsBinding, patron apps/cli/src/pdf-node.ts:33, platform/board-list.ts encodeBoardList` ; écarts de la carte (trois fichiers) rappelés.

**Étapes**

- [ ] **Étape 1 : écrire le test de `runStream` (rouge)** — ajouter à la fin de `apps/web/src/platform/one-shot-worker.test.ts` (et `runStream` à l'import de `./one-shot-worker`)

```ts
describe("Worker à plusieurs réponses (OG99, D7, DA1)", () => {
  const until = (d: unknown): "more" | "done" => {
    if (d === "fin") return "done";
    if (typeof d !== "number") throw new Error("part mal formée");
    return "more";
  };
  it("runStream : parts lues jusqu'à « done », rien après, Worker arrêté une fois", async () => {
    const seen: unknown[] = [];
    const f = fake((w) => queueMicrotask(() => { for (const data of [1, 2, "fin", 3]) w.onmessage?.({ data }); }));
    await runStream(() => f.w, { a: 1 }, [], 1000, (d) => { seen.push(d); return until(d); }, "interrompu");
    expect([seen, f.posted, f.terminate.mock.calls.length]).toEqual([[1, 2, "fin"], [{ a: 1 }], 1]);
  });
  it("runStream : délai d'inactivité remis à zéro à chaque part, aucun délai global", async () => {
    vi.useFakeTimers();
    const f = fake((w) => {
      let n = 0;
      const next = (): void => {
        n++;
        w.onmessage?.({ data: n < 4 ? n : "fin" });
        if (n < 4) setTimeout(next, 400);
      };
      setTimeout(next, 400);
    });
    const p = runStream(() => f.w, {}, [], 500, until, "interrompu");
    await vi.advanceTimersByTimeAsync(1600);
    await expect(p).resolves.toBeUndefined();
    expect(f.terminate).toHaveBeenCalledTimes(1);
  });
  it("runStream : silence au-delà du délai → failure, Worker arrêté", async () => {
    vi.useFakeTimers();
    const f = fake((w) => setTimeout(() => w.onmessage?.({ data: 1 }), 100));
    const p = runStream(() => f.w, {}, [], 500, until, "interrompu");
    const seen = p.catch((e: unknown) => e);
    await vi.advanceTimersByTimeAsync(599);
    expect(f.terminate).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(((await seen) as Error).message).toBe("interrompu");
    expect(f.terminate).toHaveBeenCalledTimes(1);
  });
  it("runStream : onPart qui lève → son message ; onerror → failure ; Worker arrêté chaque fois", async () => {
    const bad = fake((w) => queueMicrotask(() => w.onmessage?.({ data: "x" })));
    await expect(runStream(() => bad.w, {}, [], 1000, until, "interrompu")).rejects.toThrow("part mal formée");
    const crash = fake((w) => queueMicrotask(() => w.onerror?.(new Error("unreachable"))));
    await expect(runStream(() => crash.w, {}, [], 1000, until, "interrompu")).rejects.toThrow("interrompu");
    expect([bad.terminate.mock.calls.length, crash.terminate.mock.calls.length]).toEqual([1, 1]);
  });
});
```

- [ ] **Étape 2 : lancer, constater l'échec**
`cd "$WT" && pnpm --filter @roomboard/web exec vitest run src/platform/one-shot-worker.test.ts 2>&1 | tail -20` — attendu : `FAIL`, `runStream is not a function` (ou export absent).

- [ ] **Étape 3 : ajouter `runStream` dans `apps/web/src/platform/one-shot-worker.ts`, juste après `runOnce`**

```ts
/**
 * Worker à plusieurs réponses (OG99, D7, DA1) : un message, puis des réponses lues par `onPart` jusqu'à « done » ; délai
 * d'inactivité `idleMs` remis à zéro à chaque réponse (aucun délai global) ; une réponse après « done » est ignorée.
 * `onPart` qui lève : rejet avec son message ; `onerror` ou délai dépassé : rejet en `failure`. Worker arrêté en
 * `finally`, comme `runOnce`.
 */
export async function runStream(
  spawn: () => WorkerLike,
  message: unknown,
  transfer: Transferable[],
  idleMs: number,
  onPart: (d: unknown) => "more" | "done",
  failure: string,
): Promise<void> {
  const worker = spawn();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await new Promise<void>((resolve, reject) => {
      let finished = false;
      const stop = (err: Error | null): void => {
        finished = true;
        clearTimeout(timer);
        if (err === null) resolve();
        else reject(err);
      };
      const arm = (): void => {
        clearTimeout(timer);
        timer = setTimeout(() => stop(new Error(failure)), idleMs);
      };
      arm();
      worker.onmessage = (e) => {
        if (finished) return;
        try {
          if (onPart(e.data) === "done") stop(null);
          else arm();
        } catch (err) {
          stop(err instanceof Error ? err : new Error(failure));
        }
      };
      worker.onerror = () => {
        if (!finished) stop(new Error(failure));
      };
      worker.postMessage(message, transfer);
    });
  } finally {
    clearTimeout(timer);
    worker.terminate();
  }
}
```

  Et compléter la phrase d'en-tête du module : « OG99 : `runStream`, plusieurs réponses (extraction des PDF, `pdf-objects-reader.ts`). »

- [ ] **Étape 4 : lancer, constater la réussite**
`cd "$WT" && pnpm --filter @roomboard/web exec vitest run src/platform/one-shot-worker.test.ts --reporter=verbose 2>&1 | tail -30` — attendu : `Tests  13 passed (13)`.

- [ ] **Étape 5 : exporter la règle du PDF chiffré** — dans `apps/web/src/platform/pdf-render.ts`, juste après la définition de `const encrypted = (info: unknown): boolean => …;`, ajouter :

```ts
/** OG99 : même règle pour le Worker d'extraction des PDF (`pdf-objects-reader.ts`). */
export const encryptedInfo = encrypted;
```

- [ ] **Étape 6 : écrire le test du lecteur (rouge)** — `apps/web/src/platform/pdf-objects-reader.test.ts`

```ts
import * as pdfLib from "pdf-lib";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { pdfPages, pdfScan } from "../../../../scripts/essais/fabriques/pdf.mjs";
import { decodeBoardList } from "./board-list";
import type { WorkerLike } from "./one-shot-worker";
import {
  collectPdfObjects,
  createPdfObjectsReader,
  extractPdfObjectsInProcess,
  PDF_OBJECTS_FAILED_MESSAGE,
  pdfObjectsJob,
  type PdfjsObjectsModule,
  type PdfObjectsJob,
  type PdfObjectsMessage,
  type PdfObjectsResult,
  type PdfPagePart,
} from "./pdf-objects-reader";
import { PdfEncryptedError } from "./pdf-render";

const dir = (name: string): string => new URL(`../../node_modules/pdfjs-dist/${name}/`, import.meta.url).href;
const URLS = { cMapUrl: dir("cmaps"), standardFontDataUrl: dir("standard_fonts"), wasmUrl: dir("wasm") };
const PNG_1PX = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="), (c) => c.charCodeAt(0));
let pdfjs: PdfjsObjectsModule;
beforeAll(async () => {
  pdfjs = (await import("pdfjs-dist/legacy/build/pdf.mjs")) as unknown as PdfjsObjectsModule; // hors du délai des tests
});
async function onePage(): Promise<Uint8Array> {
  const d = await pdfLib.PDFDocument.create();
  const p = d.addPage([612, 792]);
  p.drawText("Titre de la page", { x: 72, y: 700, size: 30, font: await d.embedFont(pdfLib.StandardFonts.HelveticaBold) });
  p.drawImage(await d.embedPng(PNG_1PX), { x: 72, y: 400, width: 200, height: 150 });
  return d.save();
}
async function play(bytes: Uint8Array): Promise<PdfObjectsMessage[]> {
  const out: PdfObjectsMessage[] = [];
  await pdfObjectsJob(pdfjs, { bytes, urls: URLS }, (m) => void out.push(m));
  return out;
}
const pageOf = (ms: readonly PdfObjectsMessage[], k = 0): PdfPagePart => (ms.filter((m) => m.kind === "page")[k] as Extract<PdfObjectsMessage, { kind: "page" }>).part;
const PART: PdfPagePart = { index: 0, ops: new Float32Array([1]), texts: [], images: [], fonts: [], visibleChars: 0, ms: 1 };

describe("corps du Worker d'extraction (OG99, D7, D18)", () => {
  it("pdfObjectsJob : deux pages → start (2, 2), deux pages, done ; flux décodable, texte retrouvé", async () => {
    const ms = await play(await pdfPages(pdfLib, 2));
    expect(ms.map((m) => m.kind)).toEqual(["start", "page", "page", "done"]);
    expect(ms[0]).toEqual({ kind: "start", total: 2, pages: 2 });
    const part = pageOf(ms);
    const pages = decodeBoardList(part.ops, part.texts);
    expect(pages).toHaveLength(1);
    expect(pages[0]!.objects.some((o) => o.kind === "text" && o.spans.map((s) => s.text).join("").includes("RoomBoard page 1"))).toBe(true);
    expect([part.index, pageOf(ms, 1).index, part.visibleChars > 0, part.ms >= 0, part.fonts.map((f) => f.family)]).toEqual([0, 1, true, true, ["Helvetica"]]);
  });
  it("pdfObjectsJob : une page avec image → PNG au chemin images/p1-….png, cité par le flux", async () => {
    const part = pageOf(await play(await onePage()));
    expect(part.images).toHaveLength(1);
    expect(part.images[0]!.path).toMatch(/^images\/p1-[A-Za-z0-9_-]+\.png$/);
    expect(part.texts).toContain(part.images[0]!.path);
  });
  it("D18 : scan (aucun caractère, une image en page 1) → start puis scan, rien d'extrait", async () => {
    expect(await play(await pdfScan(pdfLib, PNG_1PX))).toEqual([{ kind: "start", total: 1, pages: 1 }, { kind: "scan", total: 1 }]);
  });
  it("pdfObjectsJob : PDF illisible → error unreadable avec le message de pdf.js", async () => {
    const ms = await play(new TextEncoder().encode("pas un PDF"));
    expect(ms).toHaveLength(1);
    expect(ms[0]).toMatchObject({ kind: "error", code: "unreadable" });
  });
  it("pdfObjectsJob : mot de passe demandé → error encrypted, « PDF chiffré, non pris en charge »", async () => {
    class PasswordException extends Error {}
    const fake = { OPS: {}, PasswordException, getDocument: () => ({ promise: Promise.reject(new PasswordException("x")), destroy: async () => undefined }) } as unknown as PdfjsObjectsModule;
    const out: PdfObjectsMessage[] = [];
    await pdfObjectsJob(fake, { bytes: new Uint8Array(4), urls: null }, (m) => void out.push(m));
    expect(out).toEqual([{ kind: "error", code: "encrypted", message: "PDF chiffré, non pris en charge" }]);
  });
});

describe("contrôle des messages (OG99, D7)", () => {
  it("collectPdfObjects : poignée de main de pdf.js ignorée ; start, page, done → pages", () => {
    const c = collectPdfObjects();
    expect([c.onPart({ sourceName: "worker", targetName: "main", action: "ready", data: null }), c.onPart({ kind: "start", total: 3, pages: 1 }), c.onPart({ kind: "page", part: PART }), c.onPart({ kind: "done" })]).toEqual(["more", "more", "more", "done"]);
    expect(c.result()).toEqual({ kind: "pages", total: 3, pages: [PART] });
  });
  it("collectPdfObjects : start puis scan → scan", () => {
    const c = collectPdfObjects();
    c.onPart({ kind: "start", total: 2, pages: 2 });
    expect(c.onPart({ kind: "scan", total: 2 })).toBe("done");
    expect(c.result()).toEqual({ kind: "scan", total: 2 });
  });
  it("collectPdfObjects : error encrypted → PdfEncryptedError ; unreadable → son message ; page mal formée → échec de lecture", () => {
    expect(() => collectPdfObjects().onPart({ kind: "error", code: "encrypted", message: "x" })).toThrow(PdfEncryptedError);
    expect(() => collectPdfObjects().onPart({ kind: "error", code: "unreadable", message: "Invalid PDF structure." })).toThrow("Invalid PDF structure.");
    const c = collectPdfObjects();
    c.onPart({ kind: "start", total: 1, pages: 1 });
    expect(() => c.onPart({ kind: "page", part: { ...PART, ops: [1] } })).toThrow(PDF_OBJECTS_FAILED_MESSAGE);
    expect(() => collectPdfObjects().onPart({ kind: "page", part: PART })).toThrow(PDF_OBJECTS_FAILED_MESSAGE); // page avant start
  });
  it("collectPdfObjects : résultat demandé avant la fin → échec de lecture", () => {
    const c = collectPdfObjects();
    c.onPart({ kind: "start", total: 1, pages: 1 });
    expect(() => c.result()).toThrow(PDF_OBJECTS_FAILED_MESSAGE);
  });
});

describe("client du Worker et parité processus (OG99, DA1, DA2)", () => {
  it("createPdfObjectsReader : un Worker par appel, octets copiés et transférés, Worker arrêté", async () => {
    const posted: Array<{ m: unknown; t: Transferable[] }> = [];
    const terminate = vi.fn();
    const spawn = (): WorkerLike => {
      const w: WorkerLike = {
        onmessage: null,
        onerror: null,
        postMessage: (m, t) => {
          posted.push({ m, t });
          queueMicrotask(() => {
            for (const data of [{ sourceName: "worker", action: "ready" }, { kind: "start", total: 1, pages: 1 }, { kind: "page", part: PART }, { kind: "done" }]) w.onmessage?.({ data });
          });
        },
        terminate,
      };
      return w;
    };
    const bytes = new Uint8Array([1, 2, 3]);
    const reader = createPdfObjectsReader(spawn);
    expect(await reader.extract(bytes, URLS)).toEqual({ kind: "pages", total: 1, pages: [PART] });
    await reader.extract(bytes, null);
    const job = posted[0]!.m as PdfObjectsJob;
    expect([job.bytes === bytes, [...job.bytes], job.urls, posted[0]!.t.length, posted.length, terminate.mock.calls.length]).toEqual([false, [1, 2, 3], URLS, 1, 2, 2]);
  });
  it("parité (DA2) : le corps joué comme un Worker et extractPdfObjectsInProcess rendent le même résultat", async () => {
    const bytes = await pdfPages(pdfLib, 2);
    const spawn = (): WorkerLike => {
      const w: WorkerLike = {
        onmessage: null,
        onerror: null,
        postMessage: (m) => void pdfObjectsJob(pdfjs, m as PdfObjectsJob, (data) => w.onmessage?.({ data })).catch((e: unknown) => w.onerror?.(e)),
        terminate() {},
      };
      return w;
    };
    const shape = (r: PdfObjectsResult): unknown => (r.kind === "scan" ? r : { ...r, pages: r.pages.map((p) => ({ ...p, ms: 0, ops: Array.from(p.ops) })) });
    expect(shape(await createPdfObjectsReader(spawn).extract(bytes, URLS))).toEqual(shape(await extractPdfObjectsInProcess(pdfjs, bytes, URLS)));
  });
  it("extractPdfObjectsInProcess : PDF illisible → son message ; mot de passe → PdfEncryptedError", async () => {
    await expect(extractPdfObjectsInProcess(pdfjs, new TextEncoder().encode("pas un PDF"))).rejects.toThrow(/./);
    class PasswordException extends Error {}
    const fake = { OPS: {}, PasswordException, getDocument: () => ({ promise: Promise.reject(new PasswordException("x")), destroy: async () => undefined }) } as unknown as PdfjsObjectsModule;
    await expect(extractPdfObjectsInProcess(fake, new Uint8Array(4))).rejects.toBeInstanceOf(PdfEncryptedError);
  });
});
```

- [ ] **Étape 7 : lancer, constater l'échec**
`cd "$WT" && pnpm --filter @roomboard/web exec vitest run src/platform/pdf-objects-reader.test.ts 2>&1 | tail -20` — attendu : `FAIL`, import `./pdf-objects-reader` introuvable.

- [ ] **Étape 8 : écrire `apps/web/src/platform/pdf-objects-reader.ts`**

```ts
/**
 * Extraction d'un PDF page par page (OG99, D6, D7, D18, DA1, DA2) : `pdfObjectsJob`, corps du Worker d'extraction (aussi
 * joué en processus par la CLI et les tests) ; `collectPdfObjects`, contrôle des messages reçus ; `createPdfObjectsReader`,
 * client de la page (un Worker jetable par import, `runStream`, délai d'inactivité de 60 s par page) ;
 * `extractPdfObjectsInProcess`, même corps et mêmes contrôles sans Worker. Pré-passe du scan : texte des pages (500 au
 * plus) jusqu'au premier caractère non blanc ; aucun et une image en page 1 → « scan », rien d'autre n'est extrait.
 * La poignée de main que le worker de pdf.js poste seul à son import (`sourceName`) est ignorée.
 */
import { PDF_MAX_PAGES } from "../core/api";
import { encodeBoardList } from "./board-list";
import { runStream, type WorkerLike } from "./one-shot-worker";
import { pdfPageToBoard, type PdfBoardImage, type PdfFontSeen } from "./pdf-board";
import { pdfjsBinding, type PdfjsModule } from "./pdf-load";
import { extractPdfPage, type PdfjsObjectsPage, type PdfjsOps } from "./pdf-objects";
import { encryptedInfo, PDF_ENCRYPTED_MESSAGE, PdfEncryptedError, type PdfjsDocument } from "./pdf-render";

export const PDF_OBJECTS_IDLE_MS = 60_000;
export const PDF_OBJECTS_FAILED_MESSAGE = "lecture du PDF interrompue";
/** D6 : polices et images lues sans DOM (aucune police chargée, aucune toile hors écran, aucun décodeur du navigateur). */
export const PDF_OBJECTS_OPTIONS: Readonly<Record<string, unknown>> = Object.freeze({
  fontExtraProperties: true,
  disableFontFace: true,
  useSystemFonts: false,
  isOffscreenCanvasSupported: false,
  isImageDecoderSupported: false,
  isEvalSupported: false,
  verbosity: 0,
});

// … (bloc « Produit » de la section Interfaces recopié ici : PdfObjectsUrls, PdfObjectsJob, PdfPagePart, PdfObjectsResult,
//    PdfObjectsMessage, PdfjsObjectsModule, PdfObjectsReader)

const messageOf = (e: unknown): string => (e instanceof Error ? e.message : String(e));
const ENCRYPTED: PdfObjectsMessage = { kind: "error", code: "encrypted", message: PDF_ENCRYPTED_MESSAGE };
const PAINT_IMAGE = ["paintImageXObject", "paintImageXObjectRepeat", "paintInlineImageXObject", "paintImageMaskXObject"] as const;
type ObjectsDocument = PdfjsDocument;
/** Le type local `PdfjsPage` (rendu) ne dit pas ce que l'extraction lit : la page réelle de pdf.js porte les deux. */
const pageOf = async (doc: ObjectsDocument, n: number): Promise<PdfjsObjectsPage & { cleanup?(): unknown }> => (await doc.getPage(n)) as unknown as PdfjsObjectsPage & { cleanup?(): unknown };

/** D18 : aucun caractère non blanc sur les `pages` premières pages et une image peinte en page 1. */
async function looksScanned(doc: ObjectsDocument, ops: PdfjsOps, pages: number): Promise<boolean> {
  for (let n = 1; n <= pages; n++) {
    const tc = await (await pageOf(doc, n)).getTextContent();
    if (tc.items.some((it) => typeof (it as { str?: unknown }).str === "string" && /\S/.test((it as { str: string }).str))) return false;
  }
  const paint = new Set(PAINT_IMAGE.map((k) => ops[k]).filter((v): v is number => v !== undefined));
  return (await (await pageOf(doc, 1)).getOperatorList()).fnArray.some((f) => paint.has(f));
}

export async function pdfObjectsJob(pdfjs: PdfjsObjectsModule, job: PdfObjectsJob, emit: (m: PdfObjectsMessage, transfer: Transferable[]) => void): Promise<void> {
  const urls = job.urls === null ? {} : { cMapUrl: job.urls.cMapUrl, cMapPacked: true, standardFontDataUrl: job.urls.standardFontDataUrl, wasmUrl: job.urls.wasmUrl };
  const binding = pdfjsBinding(pdfjs, { ...PDF_OBJECTS_OPTIONS, ...urls });
  let doc: ObjectsDocument;
  try {
    doc = await binding.open(job.bytes);
  } catch (e) {
    emit(binding.isPasswordError(e) ? ENCRYPTED : { kind: "error", code: "unreadable", message: messageOf(e) }, []);
    return;
  }
  try {
    const meta = await doc.getMetadata().catch(() => null);
    if (meta !== null && encryptedInfo(meta.info)) {
      emit(ENCRYPTED, []);
      return;
    }
    const total = doc.numPages;
    const pages = Math.min(total, PDF_MAX_PAGES);
    emit({ kind: "start", total, pages }, []);
    if (pages === 0) {
      emit({ kind: "done" }, []);
      return;
    }
    if (await looksScanned(doc, pdfjs.OPS, pages)) {
      emit({ kind: "scan", total }, []);
      return;
    }
    for (let n = 1; n <= pages; n++) {
      const t0 = performance.now();
      const page = await pageOf(doc, n);
      const board = pdfPageToBoard(await extractPdfPage(page, pdfjs.OPS), n - 1);
      const data = encodeBoardList([board.page]);
      const part: PdfPagePart = { index: n - 1, ops: data.ops, texts: data.texts, images: board.images, fonts: board.fonts, visibleChars: board.visibleChars, ms: Math.round(performance.now() - t0) };
      emit({ kind: "page", part }, [data.ops.buffer as ArrayBuffer, ...board.images.map((im) => im.bytes.buffer as ArrayBuffer)]);
      page.cleanup?.();
    }
    emit({ kind: "done" }, []);
  } finally {
    await doc.destroy().catch(() => undefined);
  }
}

const isStrings = (v: unknown): v is string[] => Array.isArray(v) && v.every((s) => typeof s === "string");
const count = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v) && v >= 0;
function partOf(v: unknown): PdfPagePart | null {
  const p = v as Partial<Record<keyof PdfPagePart, unknown>> | null;
  if (p === null || typeof p !== "object") return null;
  const images = p.images;
  const fonts = p.fonts;
  const ok =
    count(p.index) && p.ops instanceof Float32Array && isStrings(p.texts) && count(p.visibleChars) && typeof p.ms === "number" &&
    Array.isArray(images) && images.every((im) => typeof (im as PdfBoardImage)?.path === "string" && (im as PdfBoardImage).bytes instanceof Uint8Array) &&
    Array.isArray(fonts) && fonts.every((f) => typeof (f as PdfFontSeen)?.family === "string");
  return ok ? (p as unknown as PdfPagePart) : null;
}

/** Contrôle des messages, dans l'ordre : `start`, des `page`, puis `done` ; ou `start` puis `scan` ; ou `error`. */
export function collectPdfObjects(): { onPart(d: unknown): "more" | "done"; result(): PdfObjectsResult } {
  let total: number | null = null;
  let scan = false;
  let finished = false;
  const pages: PdfPagePart[] = [];
  const fail = (): never => {
    throw new Error(PDF_OBJECTS_FAILED_MESSAGE);
  };
  return {
    onPart(d) {
      if (d !== null && typeof d === "object" && "sourceName" in d) return "more"; // poignée de main du worker de pdf.js
      const m = d as { kind?: unknown; total?: unknown; pages?: unknown; part?: unknown; code?: unknown; message?: unknown } | null;
      switch (m?.kind) {
        case "start":
          if (total !== null || !count(m.total) || !count(m.pages)) return fail();
          total = m.total;
          return "more";
        case "page": {
          const part = partOf(m.part);
          if (total === null || part === null) return fail();
          pages.push(part);
          return "more";
        }
        case "scan":
          if (total === null) return fail();
          scan = true;
          finished = true;
          return "done";
        case "done":
          if (total === null) return fail();
          finished = true;
          return "done";
        case "error":
          if (m.code === "encrypted") throw new PdfEncryptedError();
          throw new Error(typeof m.message === "string" && m.message !== "" ? m.message : PDF_OBJECTS_FAILED_MESSAGE);
        default:
          return fail();
      }
    },
    result() {
      if (!finished || total === null) return fail();
      return scan ? { kind: "scan", total } : { kind: "pages", total, pages };
    },
  };
}

export function createPdfObjectsReader(spawn: () => WorkerLike, idleMs: number = PDF_OBJECTS_IDLE_MS): PdfObjectsReader {
  return {
    async extract(bytes, urls) {
      const copy = bytes.slice(); // le tampon de l'appelant n'est jamais détaché
      const c = collectPdfObjects();
      await runStream(spawn, { bytes: copy, urls } satisfies PdfObjectsJob, [copy.buffer as ArrayBuffer], idleMs, (d) => c.onPart(d), PDF_OBJECTS_FAILED_MESSAGE);
      return c.result();
    },
  };
}

export async function extractPdfObjectsInProcess(pdfjs: PdfjsObjectsModule, bytes: Uint8Array, urls: PdfObjectsUrls | null = null): Promise<PdfObjectsResult> {
  const c = collectPdfObjects();
  let done = false;
  await pdfObjectsJob(pdfjs, { bytes: bytes.slice(), urls }, (m) => {
    if (!done && c.onPart(m) === "done") done = true;
  });
  return c.result();
}
```

- [ ] **Étape 9 : écrire `apps/web/src/platform/pdfjs-worker.d.ts`**

```ts
// Types du module de worker de pdf.js (pdfjs-dist 6.5.438 n'en livre pas) : le Worker d'extraction des PDF le pose sur
// `globalThis.pdfjsWorker` (OG99, D6), comme la CLI (`apps/cli/src/pdfjs-worker.d.ts`, cli-lot3 D32).
declare module "pdfjs-dist/legacy/build/pdf.worker.mjs" {
  export const WorkerMessageHandler: unknown;
}
```

- [ ] **Étape 10 : écrire `apps/web/src/platform/pdf-objects-worker.ts`**

```ts
/**
 * Entrée du Worker d'extraction des PDF (OG99, D6, DA1) : pdf.js joué dans ce Worker (`globalThis.pdfjsWorker`, voie de
 * la CLI, `apps/cli/src/pdf-node.ts`), un message par page puis `done` (`pdfObjectsJob`) ; toute exception devient
 * `{ kind: "error", code: "unreadable" }`. Le worker de pdf.js s'amorce seul sur `self` à son import et poste une poignée
 * de main que la page ignore (`collectPdfObjects`). Créé par `main.ts`, jamais par un test ; arrêté par `runStream`.
 */
import { pdfObjectsJob, type PdfjsObjectsModule, type PdfObjectsJob } from "./pdf-objects-reader";

async function loadPdfjs(): Promise<PdfjsObjectsModule> {
  const g = globalThis as { pdfjsWorker?: unknown };
  g.pdfjsWorker ??= await import("pdfjs-dist/legacy/build/pdf.worker.mjs");
  return (await import("pdfjs-dist/legacy/build/pdf.mjs")) as unknown as PdfjsObjectsModule;
}

self.onmessage = async (e: MessageEvent<PdfObjectsJob>): Promise<void> => {
  try {
    await pdfObjectsJob(await loadPdfjs(), e.data, (m, transfer) => self.postMessage(m, { transfer }));
  } catch (err) {
    self.postMessage({ kind: "error", code: "unreadable", message: err instanceof Error ? err.message : String(err) });
  }
};
```

- [ ] **Étape 11 : lancer, corriger jusqu'au vert**
`cd "$WT" && pnpm --filter @roomboard/web exec vitest run src/platform/pdf-objects-reader.test.ts --reporter=verbose 2>&1 | tail -40` — attendu : `Tests  12 passed (12)`. Un délai dépassé sous charge se rejoue seul.

- [ ] **Étape 12 : preuve bornée et types**
Commande de la section « Test et commande bornée » — attendu : `Test Files  6 passed (6)` ; `cd "$WT" && pnpm --filter @roomboard/web exec tsc --noEmit 2>&1 | tail -20` : aucune ligne.

- [ ] **Étape 13 : commit**

```bash
cd "$WT" && git add apps/web/src/platform/one-shot-worker.ts && git add apps/web/src/platform/one-shot-worker.test.ts && git add apps/web/src/platform/pdf-objects-reader.ts && git add apps/web/src/platform/pdf-objects-reader.test.ts && git add apps/web/src/platform/pdf-objects-worker.ts && git add apps/web/src/platform/pdfjs-worker.d.ts && git add apps/web/src/platform/pdf-render.ts && git commit --author="jejeasterix <jejeasterix@users.noreply.github.com>" -m "feat(pdf): page-by-page extraction worker with idle timeout (runStream), in-process parity (OG99 T7)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
<a id="tache-t8"></a>
### Tâche T8 — Lecture modifiable et ouverture d'un PDF

**Objectif.** `readEditablePdf` : extraire (Worker ou processus), contrôler chaque page par `decodeBoardList` avec le budget du fichier, choisir les polices installées et écrire un avis par police remplacée, poser par `buildBoardDocument` avec une attente rendue entre deux pages, mesurer extraction et pose par page ; un PDF scanné s'ouvre tel quel par `readPdfFile` avec son avis ; mêmes refus et même avis des 500 pages que le mode page. `openPdfDocument` gagne `mode` : un seul point d'entrée pour la page et la CLI (DA5). Sert S2 (avis des polices) et S4 (PDF scanné).

**Subagent :** concepteur-critique. **Dossier :** `WT=~/.cache/tmp/og99-wt` (ou le worktree isolé donné par l'orchestrateur).

**Patron à ne pas reprendre.** Une fonction sœur appelée par chaque appelant (DA5, écarté) : ne rien écrire du mode, du scan ni des polices dans `apps/web/src/app/workspace.ts:543-559` (`openPdf`) ni dans `apps/cli/src/session.ts:184-186` (`readPdfNoticed`) — ils appellent `openPdfDocument` et rien d'autre ; la règle du scan n'existe qu'ici. Ne pas recopier non plus les refus de `readPdfFile` (`app/pdf-convert.ts:49-86`) : le mode modifiable rend les mêmes messages par les mêmes fonctions (`openFailedMessage`, `PDF_ENCRYPTED_MESSAGE`, `PDF_NO_PAGE_MESSAGE`, `pdfFirstPagesMessage`).

**Chemin de référence.** `apps/web/src/app/board-convert.ts:62-78` (décodage part par part avec le budget restant, puis `buildBoardDocument`) ; `apps/web/src/app/open-export.ts:57-61` (`openPdfDocument`) ; `apps/web/src/app/pdf-convert.ts:49-86` (`readPdfFile`, ses refus) ; `apps/web/src/app/board-files.ts:118` (`boardWarningsMessage`).

**Fichiers**
- Créer : `apps/web/src/app/pdf-editable.ts`
- Créer : `apps/web/src/app/pdf-editable.test.ts`
- Modifier : `apps/web/src/app/open-export.ts` (`openPdfDocument`, l. 57-61, et ses imports)
- Modifier : `apps/web/src/app/open-export.test.ts` (un test ajouté dans `describe("openPdfDocument …")`)
- Modifier : `apps/web/src/app/board-io.ts` (`BoardBuildDeps` l. 44-50 ; une ligne dans la boucle des pages de `buildBoardDocument`, l. 398-416)
- Modifier : `apps/web/src/app/board-io.test.ts` (un test ajouté)

**Interfaces**
- Consomme :
  - T1 : `pickFont(family, genre, installed)`, `fontReplacedMessage(from, to, same)` de `core/fonts.ts`.
  - T4 : `type PdfImportMode` de `app/pdf-mode.ts`.
  - T6 : `type PdfFontSeen` de `platform/pdf-board.ts`.
  - T7 : `type PdfObjectsResult`, `type PdfPagePart` de `platform/pdf-objects-reader.ts`.
- Produit (utilisé par T9, T10) :

```ts
// app/pdf-editable.ts
export const PDF_SCAN_MESSAGE = "Ce PDF est une image scannée : son texte ne peut pas devenir modifiable. Il est importé tel quel.";
export interface EditablePdfDeps {
  /** Extraction (page : Worker `createPdfObjectsReader` ; CLI : `extractPdfObjectsInProcess`) ; PDF chiffré : PdfEncryptedError. */
  extract(bytes: Uint8Array): Promise<PdfObjectsResult>;
  /** Police installée sur ce poste (page : `createFontProbe` ; CLI : toujours vrai, H2-9). */
  installed(family: string): boolean;
  readonly decode: ImageDecoder;
  /** D25 : attente rendue entre deux pages posées ; absent : aucune. */
  yieldPage?(): Promise<void>;
  /** D25 : curseur d'attente pendant toute la lecture (`withConversionMark`) ; absent : aucun. */
  busy?<T>(run: () => Promise<T>): Promise<T>;
  /** D26 : « pdf-extraction p<n> » et « pdf-pose p<n> » en millisecondes ; absent : rien. */
  measure?(name: string, ms: number): void;
  now(): string;
}
export async function readEditablePdf(file: PdfSource, deps: PdfReadDeps & EditablePdfDeps): Promise<PdfRead>
export function withFonts(pages: readonly BoardListPage[], fonts: readonly PdfFontSeen[], installed: (f: string) => boolean): { pages: BoardListPage[]; lines: string[] }
// app/open-export.ts
export async function openPdfDocument(file: PdfSource, deps: PdfReadDeps & { readonly editable?: EditablePdfDeps }, mode: PdfImportMode = "page"): Promise<OpenedDocument>
// app/board-io.ts
export interface BoardBuildDeps { …; /** OG99 (D25) */ yieldPage?(): Promise<void> }
```

  Écart à la signature du cadrage : `extract(bytes)` rend `Promise<PdfObjectsResult>` (`{ kind: "scan" }` ou `{ kind: "pages", total, pages }`) au lieu de `AsyncIterable<PdfPagePart> | PdfScan` — le scan n'est connu qu'après la pré-passe, donc après une attente, et la pose demande toutes les pages (`buildBoardDocument`). `busy`, `measure` et `now` ajoutés (D25, D26, manifeste de la copie). Un PDF converti d'Office (`file.original`) reste en mode page même si `mode` vaut `editable` (H1-8).
- Réutilise : `apps/web/src/app/board-io.ts:387` — `buildBoardDocument(core, pages, media, deps)`, `BoardBuildDeps` étendu par `yieldPage?: () => Promise<void>` (une ligne dans la boucle, rien quand absent).
- Réutilise : `apps/web/src/app/board-io.ts:222`, `:286` — réduction des polygones de plus de 514 sommets, par `buildBoardDocument` (rien d'écrit ici).
- Réutilise : `apps/web/src/platform/board-list.ts:211` — `decodeBoardList(ops, texts, budget)`, budget `BOARD_MAX_OBJECTS` restant ; `apps/web/src/app/board-files.ts` — `boardObjectCount(pages)`.
- Réutilise : `apps/web/src/app/pdf-convert.ts:49` — `readPdfFile(file, deps)` (mode page, PDF scanné).
- Réutilise : `apps/web/src/app/open-export.ts:58` — `openPdfDocument` étendu par `mode`.
- Réutilise : `apps/web/src/app/board-files.ts:118` — `boardWarningsMessage(name, lines)` ; `apps/web/src/app/board-io.ts:52` — `skippedMessage` (via `buildBoardDocument`) ; `apps/web/src/app/pdf-convert.ts:22` — `pdfFirstPagesMessage`, `PDF_NO_PAGE_MESSAGE` ; `apps/web/src/platform/pdf-render.ts:9` — `PDF_ENCRYPTED_MESSAGE`, `PdfEncryptedError` ; `apps/web/src/platform/messages.ts:12` — `openFailedMessage`.

**Contraintes (recopiées de Global Constraints)**
- G1 — « Ce PDF est une image scannée : son texte ne peut pas devenir modifiable. Il est importé tel quel. » ; « Police <PDF> absente : remplacée par <posée>, de même largeur. », sans « , de même largeur » pour un remplaçant de genre, « … remplacée par la police par défaut. » en dernier recours, une ligne par police dans le message unique des avis.
- G2 — aucune chaîne hors tests ne contient un mot de `vocabulaire-interdit.json` sans dispense (les noms de mesure « pdf-extraction p<n> », « pdf-pose p<n> » ne sont jamais montrés et n'ont aucun mot interdit).
- G5 — vitest hors verrou ; aucun délai relevé ; aucun test désactivé ni seuil changé.
- G8 — aucun changement Rust ; zone d'OG89 (`board-io.ts`) seulement étendue par `yieldPage?` (D35).
- G9 — `app/` peut importer `platform/` et `core/` ; rien de `platform/` n'importe `app/pdf-editable.ts`.
- G10 — mesures par page données à `measure` ; aucun chiffre à l'écran.
- G12 — fichiers ajoutés un par un, auteur jejeasterix, `Co-Authored-By`.

**Interdits.** Ne pas toucher `pdf-convert.ts`, `workspace.ts`, `session.ts` (T9, T10). Aucun nouveau message de refus. `buildBoardDocument` sans `yieldPage` : strictement inchangé (`board-io.test.ts` vert sans retouche). Le PDF d'origine n'est pas gardé en asset en mode modifiable (hors périmètre).

**Test et commande bornée**
`cd "$WT" && pnpm --filter @roomboard/web exec vitest run src/app/pdf-editable.test.ts src/app/open-export.test.ts src/app/board-io.test.ts src/app/pdf-convert.test.ts src/app/board-convert.test.ts src/vocabulaire.test.ts --reporter=verbose 2>&1 | tail -80`
Preuve : `Test Files  6 passed (6)` ; au moins 12 tests nouveaux (`pdf-editable` : 11, `open-export` : 1, `board-io` : 1), noms `PDF_SCAN_MESSAGE`, `Review Focus 4`, `yieldPage` présents.

**Critère « terminé ».** Tests verts, `tsc --noEmit` muet, `pdf-convert.test.ts` et `board-convert.test.ts` verts sans retouche. Rapport : `Réutilisation : appelé app/board-io.ts buildBoardDocument (yieldPage ajouté), platform/board-list.ts decodeBoardList, app/pdf-convert.ts readPdfFile, app/open-export.ts openPdfDocument (mode ajouté), app/board-files.ts boardWarningsMessage et boardObjectCount ; écart — extract rend Promise<PdfObjectsResult>`.

**Étapes**

- [ ] **Étape 1 : écrire le test de `yieldPage` (rouge)** — ajouter à la fin de `apps/web/src/app/board-io.test.ts`

```ts
describe("board-io : attente entre deux pages (OG99, D25)", () => {
  it("yieldPage : appelé une fois par page posée, après ses éléments ; le document est le même qu'sans", async () => {
    const pages: BoardListPage[] = [
      { background: null, objects: [{ kind: "shape", shape: "rect", m: ID, x0: 10, y0: 10, x1: 50, y1: 50, color: "#000000", width: 2, fill: null }] },
      { background: null, objects: [] },
      { background: "#ff0000", objects: [] },
    ];
    const seen: number[] = [];
    let placed = 0;
    const yieldPage = vi.fn(async () => void seen.push(placed++));
    const r = await buildBoardDocument(fakeCore, pages, new Map(), { ...deps(), yieldPage });
    expect([yieldPage.mock.calls.length, seen]).toEqual([3, [0, 1, 2]]);
    const plain = await buildBoardDocument(fakeCore, pages, new Map(), deps());
    expect(r.doc.pageIds().map((id) => r.doc.elementIds(id).length)).toEqual(plain.doc.pageIds().map((id) => plain.doc.elementIds(id).length));
    expect(r.warnings).toEqual(plain.warnings);
  });
});
```

- [ ] **Étape 2 : lancer, constater l'échec**
`cd "$WT" && pnpm --filter @roomboard/web exec vitest run src/app/board-io.test.ts -t "attente entre deux pages" 2>&1 | tail -20` — attendu : `FAIL`, `expected [ +0, [] ] to deeply equal [ 3, [ 0, 1, 2 ] ]`.

- [ ] **Étape 3 : étendre `apps/web/src/app/board-io.ts`**
  - Dans `export interface BoardBuildDeps { … }` (l. 44-50), après `readonly appVersion: string;`, ajouter :

```ts
  /** OG99 (D25) : attente rendue entre deux pages posées (la page reste fluide) ; absent : aucune. */
  yieldPage?(): Promise<void>;
```

  - Dans la boucle `for (const [i, p] of pages.entries())` de `buildBoardDocument`, juste après `if (notes.missing > 0) warnings.push(missingImagesMessage(i + 1, notes.missing));`, ajouter la ligne :

```ts
      await deps.yieldPage?.();
```

- [ ] **Étape 4 : lancer `board-io.test.ts`**
`cd "$WT" && pnpm --filter @roomboard/web exec vitest run src/app/board-io.test.ts 2>&1 | tail -15` — attendu : tous verts (le nouveau compris).

- [ ] **Étape 5 : écrire le test de la lecture modifiable (rouge)** — `apps/web/src/app/pdf-editable.test.ts`

```ts
import { describe, expect, it, vi } from "vitest";
import type { CoreDocument, TextSpan } from "../core/api";
import { createAssetStore } from "../core/asset-store";
import { fakeCore } from "../core/fake-core";
import type { PdfEngine, PdfFile, TileBitmap } from "../engine/render/pdf-port";
import { encodeBoardList, type BoardListPage } from "../platform/board-list";
import type { PdfObjectsResult, PdfPagePart } from "../platform/pdf-objects-reader";
import { PdfEncryptedError } from "../platform/pdf-render";
import { boardWarningsMessage } from "./board-files";
import { pdfFirstPagesMessage } from "./pdf-convert";
import { PDF_SCAN_MESSAGE, readEditablePdf, withFonts, type EditablePdfDeps } from "./pdf-editable";

const ID = [1, 0, 0, 1, 0, 0] as const;
const PNG_1PX = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="), (c) => c.charCodeAt(0));
const textPage = (font?: string, text = "Titre"): BoardListPage => ({
  background: null,
  objects: [{ kind: "text", m: ID, x: 100, y: 100, boxWidth: 400, boxHeight: 60, size: 48, color: "#000000", spans: [{ text, attrs: { size: 48, ...(font === undefined ? {} : { font }) } }] }],
});
function part(page: BoardListPage, o: Partial<PdfPagePart> = {}): PdfPagePart {
  const d = encodeBoardList([page]);
  return { index: 0, ops: d.ops, texts: d.texts, images: [], fonts: [], visibleChars: 5, ms: 7, ...o };
}
function fakePdf(pages = 1): PdfEngine & { opened: number } {
  const e = {
    opened: 0,
    async open(): Promise<PdfFile> {
      e.opened++;
      return { pageCount: pages, pageSize: async () => ({ w: 612, h: 792 }), renderTile: async () => ({}) as TileBitmap, destroy: () => {} };
    },
  };
  return e;
}
function deps(result: PdfObjectsResult | Error, o: Partial<EditablePdfDeps> & { pdf?: PdfEngine } = {}) {
  return {
    core: fakeCore,
    pdf: fakePdf(),
    makeAssets: () => createAssetStore(),
    extract: vi.fn(async (_b: Uint8Array): Promise<PdfObjectsResult> => {
      if (result instanceof Error) throw result;
      return result;
    }),
    installed: (f: string): boolean => f === "Carlito" || f === "Lato",
    decode: async () => ({ bitmap: { close() {} } as unknown as ImageBitmap, w: 1, h: 1 }),
    now: () => "2026-11-28T00:00:00.000Z",
    ...o,
  };
}
const file = (name = "cours.pdf") => ({ name, blob: new Blob([new Uint8Array([37, 80, 68, 70, 45])]) });
const spansOf = (doc: CoreDocument): TextSpan[] =>
  doc.pageIds().flatMap((p) => doc.elementIds(p).flatMap((id) => {
    const v = doc.element(id);
    return v?.kind === "text" ? [...v.text.spans] : [];
  }));

describe("lecture modifiable d'un PDF (OG99, D16 à D18, D24 à D26)", () => {
  it("D24 : une page modifiable par part, onglet « cours.roomboard », aucun fond de page ; octets du fichier extraits", async () => {
    const d = deps({ kind: "pages", total: 2, pages: [part(textPage()), part(textPage(undefined, "Deux"), { index: 1 })] });
    const r = await readEditablePdf(file(), d);
    expect(r.doc.pageIds()).toHaveLength(2);
    expect(r.doc.pageIds().map((id) => r.doc.page(id)?.backdrop ?? null)).toEqual([null, null]);
    expect([r.tabName, r.warnings]).toEqual(["cours.roomboard", []]);
    expect([...d.extract.mock.calls[0]![0]]).toEqual([37, 80, 68, 70, 45]);
    expect(spansOf(r.doc).map((s) => s.text)).toEqual(["Titre", "Deux"]);
  });
  it("D16, D17 : Calibri absente → Carlito posée (le document garde la police posée), avis dans le message unique", async () => {
    const d = deps({ kind: "pages", total: 1, pages: [part(textPage("Calibri"), { fonts: [{ family: "Calibri", genre: "sans" }] })] });
    const r = await readEditablePdf(file(), d);
    expect(spansOf(r.doc)[0]!.attrs.font).toBe("Carlito");
    expect(r.warnings).toEqual([boardWarningsMessage("cours.pdf", ["Police Calibri absente : remplacée par Carlito, de même largeur."])]);
  });
  it("D16 : police installée gardée sans avis ; aucune police posable → segment sans police, « … par la police par défaut. »", async () => {
    const kept = await readEditablePdf(file(), deps({ kind: "pages", total: 1, pages: [part(textPage("Lato"), { fonts: [{ family: "Lato", genre: "sans" }] })] }));
    expect([spansOf(kept.doc)[0]!.attrs.font, kept.warnings]).toEqual(["Lato", []]);
    const none = await readEditablePdf(file(), deps({ kind: "pages", total: 1, pages: [part(textPage("Myriad Pro"), { fonts: [{ family: "Myriad Pro", genre: null }] })] }));
    expect(spansOf(none.doc)[0]!.attrs.font).toBeUndefined();
    expect(none.warnings).toEqual([boardWarningsMessage("cours.pdf", ["Police Myriad Pro absente : remplacée par la police par défaut."])]);
  });
  it("PDF_SCAN_MESSAGE (D18) : scan → ouvert tel quel par readPdfFile (fond pdf-page), avis du scan en tête", async () => {
    const pdf = fakePdf(2);
    const r = await readEditablePdf(file(), deps({ kind: "scan", total: 2 }, { pdf }));
    expect(r.doc.pageIds().map((id) => r.doc.page(id)?.backdrop?.kind)).toEqual(["pdf-page", "pdf-page"]);
    expect([r.warnings, pdf.opened]).toEqual([[PDF_SCAN_MESSAGE], 1]);
  });
  it("D18 : aucun texte visible et au moins une image (texte invisible d'une reconnaissance) → scan ; dessin seul → modifiable", async () => {
    const img = part({ background: null, objects: [] }, { visibleChars: 0, images: [{ path: "images/p1-a.png", bytes: PNG_1PX }] });
    const scan = await readEditablePdf(file(), deps({ kind: "pages", total: 1, pages: [img] }));
    expect(scan.warnings[0]).toBe(PDF_SCAN_MESSAGE);
    const drawing = part({ background: null, objects: [{ kind: "shape", shape: "rect", m: ID, x0: 0, y0: 0, x1: 10, y1: 10, color: "#000000", width: 1, fill: null }] }, { visibleChars: 0 });
    const r = await readEditablePdf(file(), deps({ kind: "pages", total: 1, pages: [drawing] }));
    expect([r.warnings, r.doc.elementIds(r.doc.pageIds()[0]!).length, r.doc.page(r.doc.pageIds()[0]!)?.backdrop ?? null]).toEqual([[], 1, null]);
  });
  it("Review Focus 4 (D24) : chiffré, illisible, sans page → mêmes messages que le mode page, rien d'ouvert", async () => {
    await expect(readEditablePdf(file(), deps(new PdfEncryptedError()))).rejects.toThrow("cours.pdf : PDF chiffré, non pris en charge");
    await expect(readEditablePdf(file(), deps(new Error("Invalid PDF structure.")))).rejects.toThrow("Ouverture impossible (cours.pdf) : Invalid PDF structure.");
    await expect(readEditablePdf(file(), deps({ kind: "pages", total: 0, pages: [] }))).rejects.toThrow("Ouverture impossible (cours.pdf) : PDF sans page");
  });
  it("D24 : 501 pages → avis « cours.pdf : 500 premières pages importées sur 501 », avant celui des polices", async () => {
    const r = await readEditablePdf(file(), deps({ kind: "pages", total: 501, pages: [part(textPage("Calibri"), { fonts: [{ family: "Calibri", genre: "sans" }] })] }));
    expect(r.warnings).toEqual([pdfFirstPagesMessage("cours.pdf", 501), boardWarningsMessage("cours.pdf", ["Police Calibri absente : remplacée par Carlito, de même largeur."])]);
  });
  it("D25, D26 : yieldPage une fois par page ; mesures pdf-extraction et pdf-pose par page ; busy enveloppe toute la lecture", async () => {
    const order: string[] = [];
    const yieldPage = vi.fn(async () => void order.push("attente"));
    const measure = vi.fn((name: string, ms: number) => void order.push(`${name} ${ms >= 0}`));
    const busy = vi.fn(async <T,>(run: () => Promise<T>): Promise<T> => {
      order.push("début");
      try {
        return await run();
      } finally {
        order.push("fin");
      }
    });
    await readEditablePdf(file(), deps({ kind: "pages", total: 2, pages: [part(textPage(), { ms: 11 }), part(textPage(), { index: 1, ms: 13 })] }, { yieldPage, measure, busy }));
    expect(order).toEqual(["début", "pdf-extraction p1 true", "pdf-extraction p2 true", "pdf-pose p1 true", "attente", "pdf-pose p2 true", "attente", "fin"]);
    expect(measure.mock.calls.slice(0, 2)).toEqual([["pdf-extraction p1", 11], ["pdf-extraction p2", 13]]);
  });
  it("D5 : flux mal formé → « Ouverture impossible (cours.pdf) : liste de tableau invalide : … »", async () => {
    const broken = { ...part(textPage()), ops: Float32Array.of(99) };
    await expect(readEditablePdf(file(), deps({ kind: "pages", total: 1, pages: [broken] }))).rejects.toThrow(/^Ouverture impossible \(cours\.pdf\) : liste de tableau invalide : /);
  });
  it("images : PNG des parts posés, asset image/png au magasin", async () => {
    const page: BoardListPage = { background: null, objects: [{ kind: "image", m: ID, x: 0, y: 0, w: 1, h: 1, path: "images/p1-a.png" }] };
    const r = await readEditablePdf(file(), deps({ kind: "pages", total: 1, pages: [part(page, { images: [{ path: "images/p1-a.png", bytes: PNG_1PX }] })] }));
    const asset = r.doc.citedAssets()[0];
    expect([asset?.mime, r.assets.get(asset?.id ?? "")?.type]).toEqual(["image/png", "image/png"]);
  });
  it("withFonts : une police vue sur plusieurs pages n'a qu'un avis ; groupes parcourus", () => {
    const grouped: BoardListPage = { background: null, objects: [{ kind: "group", children: textPage("Calibri").objects }] };
    const r = withFonts([grouped, textPage("Calibri")], [{ family: "Calibri", genre: "sans" }, { family: "Calibri", genre: "sans" }], (f) => f === "Carlito");
    expect(r.lines).toEqual(["Police Calibri absente : remplacée par Carlito, de même largeur."]);
    const g = r.pages[0]!.objects[0]!;
    const child = g.kind === "group" ? g.children[0] : undefined;
    expect(child?.kind === "text" ? child.spans[0]!.attrs.font : null).toBe("Carlito");
  });
});
```

- [ ] **Étape 6 : lancer, constater l'échec**
`cd "$WT" && pnpm --filter @roomboard/web exec vitest run src/app/pdf-editable.test.ts 2>&1 | tail -20` — attendu : `FAIL`, import `./pdf-editable` introuvable.

- [ ] **Étape 7 : écrire `apps/web/src/app/pdf-editable.ts`**

```ts
/**
 * Lecture modifiable d'un PDF (OG99, D5, D16 à D18, D24 à D26, DA5) : extraction (Worker de la page ou processus de la
 * CLI), contrôle de chaque page par `decodeBoardList` avec le budget du fichier, polices choisies sur ce poste
 * (`pickFont`, le document garde la police posée, H1-1), pose par `buildBoardDocument` avec une attente rendue entre deux
 * pages. Un PDF scanné (aucun texte visible, au moins une image) s'ouvre tel quel par `readPdfFile`, avec son avis.
 * Mêmes refus que `readPdfFile` (chiffré, illisible, sans page) et même avis des 500 premières pages ; avis des polices
 * et des éléments illisibles dans un seul message (`boardWarningsMessage`). Aucun DOM.
 */
import { PDF_MAX_PAGES, type TextSpan } from "../core/api";
import { fontReplacedMessage, pickFont } from "../core/fonts";
import { BOARD_MAX_OBJECTS, decodeBoardList, type BoardListPage, type BoardObject } from "../platform/board-list";
import { APP_VERSION, messageOf } from "../platform/controller";
import { PDF_EXTENSION, ROOMBOARD_EXTENSION } from "../platform/files";
import type { ImageDecoder } from "../platform/image-import";
import { openFailedMessage } from "../platform/messages";
import type { PdfFontSeen } from "../platform/pdf-board";
import type { PdfObjectsResult } from "../platform/pdf-objects-reader";
import { PDF_ENCRYPTED_MESSAGE, PdfEncryptedError } from "../platform/pdf-render";
import { boardObjectCount, boardWarningsMessage, stem } from "./board-files";
import { buildBoardDocument } from "./board-io";
import { PDF_NO_PAGE_MESSAGE, pdfFirstPagesMessage, readPdfFile, type PdfRead, type PdfReadDeps, type PdfSource } from "./pdf-convert";

export const PDF_SCAN_MESSAGE = "Ce PDF est une image scannée : son texte ne peut pas devenir modifiable. Il est importé tel quel.";

// … (interface EditablePdfDeps de la section Interfaces recopiée ici telle quelle, avec `export`)

const failed = (name: string, why: unknown): Error => new Error(openFailedMessage(name, why));

/** D16, D17 : police choisie une fois par famille ; segments réécrits (groupes compris) ; une ligne d'avis par police remplacée. */
export function withFonts(pages: readonly BoardListPage[], fonts: readonly PdfFontSeen[], installed: (f: string) => boolean): { pages: BoardListPage[]; lines: string[] } {
  const chosen = new Map<string, string | null>();
  const lines: string[] = [];
  for (const f of fonts) {
    if (chosen.has(f.family)) continue;
    const c = pickFont(f.family, f.genre, installed);
    chosen.set(f.family, c.font);
    if (c.replaced) lines.push(fontReplacedMessage(f.family, c.font, c.same));
  }
  const span = (sp: TextSpan): TextSpan => {
    const from = sp.attrs.font;
    if (from === undefined || !chosen.has(from)) return sp;
    const to = chosen.get(from) ?? null;
    if (to === from) return sp;
    const { font: _gone, ...rest } = sp.attrs;
    return { text: sp.text, attrs: to === null ? rest : { ...rest, font: to } };
  };
  const obj = (o: BoardObject): BoardObject => (o.kind === "text" ? { ...o, spans: o.spans.map(span) } : o.kind === "group" ? { kind: "group", children: o.children.map(obj) } : o);
  return { pages: pages.map((p) => ({ ...p, objects: p.objects.map(obj) })), lines };
}

async function scanned(file: PdfSource, deps: PdfReadDeps): Promise<PdfRead> {
  const r = await readPdfFile(file, deps);
  return { ...r, warnings: [PDF_SCAN_MESSAGE, ...r.warnings] };
}

export async function readEditablePdf(file: PdfSource, deps: PdfReadDeps & EditablePdfDeps): Promise<PdfRead> {
  const run = <T,>(f: () => Promise<T>): Promise<T> => (deps.busy === undefined ? f() : deps.busy(f));
  return run(async () => {
    const name = file.name;
    let result: PdfObjectsResult;
    try {
      result = await deps.extract(new Uint8Array(await file.blob.arrayBuffer()));
    } catch (e) {
      throw e instanceof PdfEncryptedError ? new Error(`${name} : ${PDF_ENCRYPTED_MESSAGE}`) : failed(name, messageOf(e));
    }
    if (result.kind === "scan") return scanned(file, deps);
    if (result.total === 0 || result.pages.length === 0) throw failed(name, PDF_NO_PAGE_MESSAGE);
    const parts = result.pages;
    // D18 : contrôle final — aucun texte visible posé et au moins une image : scan.
    if (parts.every((p) => p.visibleChars === 0) && parts.some((p) => p.images.length > 0)) return scanned(file, deps);
    let pages: BoardListPage[];
    let fontLines: string[];
    try {
      const decoded: BoardListPage[] = [];
      let left = BOARD_MAX_OBJECTS;
      for (const part of parts) {
        const got = decodeBoardList(part.ops, part.texts, left);
        left -= boardObjectCount(got);
        decoded.push(...got);
        deps.measure?.(`pdf-extraction p${part.index + 1}`, part.ms);
      }
      ({ pages, lines: fontLines } = withFonts(decoded, parts.flatMap((p) => p.fonts), (f) => deps.installed(f)));
    } catch (e) {
      throw failed(name, messageOf(e));
    }
    const media = new Map<string, Blob>();
    for (const part of parts) for (const im of part.images) media.set(im.path, new Blob([im.bytes as BlobPart], { type: "image/png" }));
    let since = performance.now();
    let posed = 0;
    const yieldPage = async (): Promise<void> => {
      deps.measure?.(`pdf-pose p${++posed}`, performance.now() - since);
      await deps.yieldPage?.();
      since = performance.now();
    };
    let built: Awaited<ReturnType<typeof buildBoardDocument>>;
    try {
      built = await buildBoardDocument(deps.core, pages, media, { makeAssets: () => deps.makeAssets(), decode: deps.decode, now: deps.now(), appVersion: APP_VERSION, yieldPage });
    } catch (e) {
      throw failed(name, messageOf(e));
    }
    const warnings: string[] = [];
    if (result.total > PDF_MAX_PAGES) warnings.push(pdfFirstPagesMessage(name, result.total));
    const lines = [...fontLines, ...built.warnings];
    if (lines.length > 0) warnings.push(boardWarningsMessage(name, lines));
    return { doc: built.doc, assets: built.assets, tabName: `${stem(name, PDF_EXTENSION)}${ROOMBOARD_EXTENSION}`, warnings };
  });
}
```

- [ ] **Étape 8 : lancer, corriger jusqu'au vert**
`cd "$WT" && pnpm --filter @roomboard/web exec vitest run src/app/pdf-editable.test.ts --reporter=verbose 2>&1 | tail -40` — attendu : `Tests  11 passed (11)`.

- [ ] **Étape 9 : écrire le test de `openPdfDocument` (rouge)** — dans `apps/web/src/app/open-export.test.ts`, à la fin de `describe("openPdfDocument (cli-partage, R2)", …)`, ajouter (et `encodeBoardList` à l'import de `./board-io`) :

```ts
  it("OG99 (D24) : mode absent → page ; « editable » avec deps.editable → lecture modifiable ; PDF converti d'Office → page", async () => {
    const d = encodeBoardList([{ background: null, objects: [{ kind: "text", m: [1, 0, 0, 1, 0, 0], x: 10, y: 10, boxWidth: 200, boxHeight: 50, size: 40, color: "#000000", spans: [{ text: "Titre", attrs: {} }] }] }]);
    const extract = vi.fn(async () => ({ kind: "pages" as const, total: 1, pages: [{ index: 0, ops: d.ops, texts: d.texts, images: [], fonts: [], visibleChars: 5, ms: 1 }] }));
    const editable = { extract, installed: () => true, decode: async () => ({ bitmap: { close() {} } as unknown as ImageBitmap, w: 1, h: 1 }), now: () => T1 };
    const src = { name: "a.pdf", blob: new Blob([PDF_HEAD]) };
    const page = await openPdfDocument(src, { ...pdfDeps(fakePdf({ pages: 1 })), editable });
    expect([page.doc.page(page.doc.pageIds()[0]!)?.backdrop?.kind, extract.mock.calls.length]).toEqual(["pdf-page", 0]);
    const mod = await openPdfDocument(src, { ...pdfDeps(fakePdf({ pages: 1 })), editable }, "editable");
    expect([mod.doc.page(mod.doc.pageIds()[0]!)?.backdrop ?? null, mod.doc.elementIds(mod.doc.pageIds()[0]!).length, mod.tabName, mod.notices]).toEqual([null, 1, "a.roomboard", []]);
    const office = await openPdfDocument({ ...src, original: new Blob([new Uint8Array([80, 75, 3, 4])]) }, { ...pdfDeps(fakePdf({ pages: 1 })), editable }, "editable");
    expect([office.doc.page(office.doc.pageIds()[0]!)?.backdrop?.kind, extract.mock.calls.length]).toEqual(["pdf-page", 1]);
    for (const o of [page, mod, office]) o.doc.free();
  });
```

- [ ] **Étape 10 : lancer, constater l'échec**
`cd "$WT" && pnpm --filter @roomboard/web exec vitest run src/app/open-export.test.ts -t "OG99" 2>&1 | tail -20` — attendu : `FAIL` (le mode est ignoré : backdrop `pdf-page` au second appel).

- [ ] **Étape 11 : étendre `openPdfDocument` dans `apps/web/src/app/open-export.ts`** — remplacer la fonction (l. 57-61) par :

```ts
/**
 * `readPdfFile` (mode page, défaut) ou, OG99 (D24, DA5), `readEditablePdf` en mode « editable » quand `deps.editable` est
 * donné ; un PDF converti d'Office (`original`) reste en mode page (H1-8). Rejette avec le message complet du produit,
 * tel quel (un seul préfixe, déjà mis).
 */
export async function openPdfDocument(file: PdfSource, deps: PdfReadDeps & { readonly editable?: EditablePdfDeps }, mode: PdfImportMode = "page"): Promise<OpenedDocument> {
  const editable = deps.editable;
  const read = mode === "editable" && editable !== undefined && file.original === undefined ? await readEditablePdf(file, { ...deps, ...editable }) : await readPdfFile(file, deps);
  return { doc: read.doc, assets: read.assets, tabName: read.tabName, notices: read.warnings };
}
```

  et ajouter aux imports : `import type { PdfImportMode } from "./pdf-mode";` et `import { readEditablePdf, type EditablePdfDeps } from "./pdf-editable";`. Dans l'en-tête du module, ajouter : « OG99 : `openPdfDocument` porte le mode d'import (page ou modifiable), seul point d'entrée de la page et de la CLI. »

- [ ] **Étape 12 : preuve bornée et types**
Commande de la section « Test et commande bornée » — attendu : `Test Files  6 passed (6)` ; `cd "$WT" && pnpm --filter @roomboard/web exec tsc --noEmit 2>&1 | tail -20` : aucune ligne.

- [ ] **Étape 13 : commit**

```bash
cd "$WT" && git add apps/web/src/app/pdf-editable.ts && git add apps/web/src/app/pdf-editable.test.ts && git add apps/web/src/app/open-export.ts && git add apps/web/src/app/open-export.test.ts && git add apps/web/src/app/board-io.ts && git add apps/web/src/app/board-io.test.ts && git commit --author="jejeasterix <jejeasterix@users.noreply.github.com>" -m "feat(pdf): editable PDF read with font choice, scan fallback and per-page yield; openPdfDocument mode (OG99 T8)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
<a id="tache-t9"></a>
### Tâche T9 — Branchement de la page (pont, espace de travail, App, amorce)

**Objectif.** Au dépôt, à « Importer » ou au lancement d'un PDF, l'espace de travail demande le mode par un pont (`app/pdf-choice.ts`) que `App` lit pour monter la boîte ; Annuler ne laisse aucun onglet ; un PDF converti d'Office ne pose aucune question. L'amorce crée le Worker d'extraction, la sonde des polices, la marque d'attente et les mesures. Sert S1 (dépôt, choix 1, Importer) et S3 (« Garder la page telle quelle », Échap).

**Subagent :** implementeur-tdd. **Dossier :** `WT=~/.cache/tmp/og99-wt` (ou le worktree isolé donné par l'orchestrateur).

**Fichiers**
- Créer : `apps/web/src/app/pdf-choice.ts`
- Créer : `apps/web/src/app/pdf-choice.test.ts`
- Modifier : `apps/web/src/app/workspace.ts` (`WorkspaceDeps`, l. 86-191 ; `openPdf`, l. 543-559 ; en-tête)
- Modifier : `apps/web/src/app/workspace.test.ts` (`SetupOptions` l. 16-275, `setupWorkspace` l. 278-334, six tests à la fin de `describe("espace de travail : PDF (C12)")`, juste avant `describe("espace de travail : médias (C14)")`)
- Modifier : `apps/web/src/ui/App.tsx` (`AppProps`, l. 66-90 ; fin du rendu d'`App`, l. 868-876 ; imports)
- Modifier : `apps/web/src/main.ts` (imports ; avant `createWorkspace`, l. 369 ; objet de `createWorkspace`, l. 371-431 ; `mountApp`, l. 524)

**Interfaces**
- Consomme :
  - T1 : `createFontProbe(ctx)` de `platform/font-probe.ts`.
  - T4 : `type PdfImportMode` de `app/pdf-mode.ts` ; `PdfImportDialog({ name?, choose, cancel })` de `ui/PdfImportDialog.tsx` (sélecteurs `[data-panel="pdf-import"]`).
  - T7 : `createPdfObjectsReader(spawn)`, `type PdfObjectsUrls`, `type PdfPagePart` de `platform/pdf-objects-reader.ts` ; `apps/web/src/platform/pdf-objects-worker.ts` (entrée du Worker).
  - T8 : `type EditablePdfDeps` de `app/pdf-editable.ts` ; `openPdfDocument(file, deps, mode)` de `app/open-export.ts`.
- Produit (lu par T11) :

```ts
// app/pdf-choice.ts
export interface PdfChoice {
  ask(name: string): Promise<PdfImportMode | null>;
  pending(): string | null;
  answer(mode: PdfImportMode | null): void;
}
export function createPdfChoice(): PdfChoice
// app/workspace.ts — WorkspaceDeps
askPdfMode?(name: string): Promise<PdfImportMode | null>;
readonly editable?: EditablePdfDeps;
// ui/App.tsx — AppProps
readonly pdfChoice?: Pick<PdfChoice, "pending" | "answer">;
```

  Comportement fixé : une question à la fois, dans l'ordre des PDF (file) ; après une réponse, `pending()` passe à `null`, puis au nom suivant à la micro-tâche suivante (la boîte se démonte et se remonte : choix 1 présélectionné à chaque fois, même nom compris, D23). Mesures de la page : `performance.measure("pdf-extraction p<n>" | "pdf-pose p<n>", { start: performance.now() - ms, duration: ms })`, lues par l'essai (T11), jamais montrées.
- Réutilise : `apps/web/src/app/workspace.ts:543` — `openPdf` étendu par `WorkspaceDeps.askPdfMode?: (name: string) => Promise<PdfImportMode | null>` et `editable?: EditablePdfDeps` ; dépendance absente (tests, CLI) : mode page, aucune question (D21).
- Réutilise : `apps/web/src/platform/office-import.ts:203` — `withConversionMark(root)` déjà monté (`main.ts:369`, `markConversion`) : passé en `editable.busy` (curseur d'attente, D25).
- Réutilise : `apps/web/src/platform/import.ts:209` — `pdfHandler` inchangé : « Importer », glisser-déposer et lancement passent tous par `ws.openPdf`, donc par le même choix.
- Réutilise : patron des panneaux d'`App` (`App.tsx:92`, `:850`, `<Show when={…}>`) pour monter la boîte ; aucune modale générique.
- Réutilise : `apps/web/src/platform/pdf-load.ts:50-58` (URL absolues de `./pdfjs/…` depuis `document.baseURI`, `PDFJS_BASE`) pour les `PdfObjectsUrls` du Worker.

**Contraintes (recopiées de Global Constraints)**
- G1 — libellés de la boîte mot pour mot (portés par T4) ; aucun texte neuf montré par cette tâche.
- G2 — aucun mot interdit visible ; aucune chaîne de `apps/web/src` hors tests avec un mot de `vocabulaire-interdit.json` sans dispense ; dette inchangée.
- G3 — le même choix pour le dépôt, « Importer » et le lancement ; chaque geste de la boîte a son équivalent clavier (T4).
- G5 — vitest hors verrou ; aucun délai relevé ; aucun test désactivé ni seuil changé.
- G9 — `app/pdf-choice.ts` n'importe rien de `ui/` ; `platform/` n'importe rien de `app/`.
- G10 — mesures données à `performance.measure`, aucun chiffre à l'écran.
- G12 — fichiers ajoutés un par un, auteur jejeasterix, `Co-Authored-By`.
- G14 — aucun build lourd : `tsc --noEmit` et vitest seulement ; le build web (`vite build`) est joué par T11.

**Interdits.** Ne pas toucher `platform/import.ts` (`pdfHandler`), `pdf-convert.ts`, `office-import.ts`. Ne pas poser de question pour un PDF converti d'Office (`original`) ni quand `askPdfMode` ou `editable` manque. Aucun `window.confirm`.

**Test et commande bornée**
`cd "$WT" && pnpm --filter @roomboard/web exec vitest run src/app/pdf-choice.test.ts src/app/workspace.test.ts src/platform/import.test.ts src/ui/App.test.tsx src/vocabulaire.test.ts src/platform/import-graph.test.ts --reporter=verbose 2>&1 | tail -80`
Preuve : `Test Files  6 passed (6)` ; au moins 9 tests nouveaux (`pdf-choice` : 5, `workspace` : 6), noms `askPdfMode` et `Review Focus 5` présents. Puis `cd "$WT" && pnpm --filter @roomboard/web exec tsc --noEmit 2>&1 | tail -20` : aucune ligne.

**Preuve visuelle.** Faite par T11 (essai navigateur : `[data-panel="pdf-import"] h2` = « Comment importer ce PDF ? », `[data-choice="editable"][aria-checked="true"]`, puis captures `boite-clair.png`, `boite-focus-clavier.png`).

**Critère « terminé ».** Tests verts, types muets. Rapport : `Réutilisation : appelé app/workspace.ts openPdf (askPdfMode, editable ajoutés), platform/office-import.ts withConversionMark (busy), platform/import.ts pdfHandler inchangé`.

**Étapes**

- [ ] **Étape 1 : écrire le test du pont (rouge)** — `apps/web/src/app/pdf-choice.test.ts`

```ts
import { describe, expect, it } from "vitest";
import { createPdfChoice } from "./pdf-choice";

const tick = (): Promise<void> => new Promise((r) => queueMicrotask(r));

describe("pont du choix d'import d'un PDF (OG99, D22, D23)", () => {
  it("ask : pending rend le nom ; answer('page') résout « page », pending repasse à null", async () => {
    const c = createPdfChoice();
    const p = c.ask("Cours.pdf");
    expect(c.pending()).toBe("Cours.pdf");
    c.answer("page");
    expect(await p).toBe("page");
    expect(c.pending()).toBeNull();
  });
  it("answer(null) : Annuler résout null", async () => {
    const c = createPdfChoice();
    const p = c.ask("a.pdf");
    c.answer(null);
    expect(await p).toBeNull();
  });
  it("Review Focus 5 (D23) : deux PDF : une question à la fois, dans l'ordre ; la seconde après la réponse à la première", async () => {
    const c = createPdfChoice();
    const a = c.ask("a.pdf");
    const b = c.ask("b.pdf");
    expect(c.pending()).toBe("a.pdf");
    c.answer("editable");
    expect(c.pending()).toBeNull();
    await tick();
    expect(c.pending()).toBe("b.pdf");
    c.answer("page");
    expect([await a, await b]).toEqual(["editable", "page"]);
  });
  it("Review Focus 5 (D23) : même nom deux fois : pending repasse par null (la boîte est remontée, choix 1 présélectionné)", async () => {
    const c = createPdfChoice();
    const seen: Array<string | null> = [];
    void c.ask("x.pdf");
    void c.ask("x.pdf");
    seen.push(c.pending());
    c.answer("page");
    seen.push(c.pending());
    await tick();
    seen.push(c.pending());
    expect(seen).toEqual(["x.pdf", null, "x.pdf"]);
  });
  it("answer sans question : sans effet", () => {
    const c = createPdfChoice();
    c.answer("editable");
    expect(c.pending()).toBeNull();
  });
});
```

- [ ] **Étape 2 : lancer, constater l'échec**
`cd "$WT" && pnpm --filter @roomboard/web exec vitest run src/app/pdf-choice.test.ts 2>&1 | tail -20` — attendu : `FAIL`, import `./pdf-choice` introuvable.

- [ ] **Étape 3 : écrire `apps/web/src/app/pdf-choice.ts`**

```ts
/**
 * Pont page ↔ interface du choix d'import d'un PDF (OG99, D22, D23, DA4) : l'espace de travail, créé avant `App`, demande
 * le mode par `ask` (promesse) ; `App` lit `pending()` (signal Solid) et monte la boîte ; la boîte répond par `answer`
 * (null : Annuler). Une question à la fois, dans l'ordre des PDF ; entre deux questions, `pending()` repasse à null le
 * temps d'une micro-tâche : la boîte est remontée, choix 1 présélectionné à chaque fois, sans mémoire (H1-3).
 */
import { createSignal } from "solid-js";
import type { PdfImportMode } from "./pdf-mode";

export interface PdfChoice {
  ask(name: string): Promise<PdfImportMode | null>;
  pending(): string | null;
  answer(mode: PdfImportMode | null): void;
}

export function createPdfChoice(): PdfChoice {
  const [pending, setPending] = createSignal<string | null>(null);
  const queue: Array<{ readonly name: string; readonly resolve: (m: PdfImportMode | null) => void }> = [];
  const show = (): void => void setPending(queue[0]?.name ?? null);
  return {
    ask(name) {
      return new Promise((resolve) => {
        queue.push({ name, resolve });
        if (queue.length === 1) show();
      });
    },
    pending,
    answer(mode) {
      const head = queue.shift();
      if (head === undefined) return;
      setPending(null);
      head.resolve(mode);
      if (queue.length > 0) queueMicrotask(show);
    },
  };
}
```

- [ ] **Étape 4 : lancer, constater la réussite**
`cd "$WT" && pnpm --filter @roomboard/web exec vitest run src/app/pdf-choice.test.ts --reporter=verbose 2>&1 | tail -20` — attendu : `Tests  5 passed (5)`.

- [ ] **Étape 5 : écrire les tests de l'espace de travail (rouge)** — dans `apps/web/src/app/workspace.test.ts` :
  - `interface SetupOptions`, après `readonly pdf?: WorkspaceDeps["pdf"];` :

```ts
  readonly askPdfMode?: WorkspaceDeps["askPdfMode"];
  readonly editable?: WorkspaceDeps["editable"];
```

  - dans `setupWorkspace`, après `...(o.pdf ? { pdf: o.pdf } : {}),` :

```ts
    ...(o.askPdfMode ? { askPdfMode: o.askPdfMode } : {}),
    ...(o.editable ? { editable: o.editable } : {}),
```

  - à la fin de `describe("espace de travail : PDF (C12)", …)` :

```ts
  const textPart = () => {
    const d = encodeBoardList([{ background: null, objects: [{ kind: "text", m: [1, 0, 0, 1, 0, 0], x: 100, y: 100, boxWidth: 400, boxHeight: 60, size: 48, color: "#000000", spans: [{ text: "Titre", attrs: { size: 48 } }] }] }]);
    return { index: 0, ops: d.ops, texts: d.texts, images: [], fonts: [], visibleChars: 5, ms: 2 };
  };
  const editableDeps = () => ({
    extract: vi.fn(async (_b: Uint8Array) => ({ kind: "pages" as const, total: 1, pages: [textPart()] })),
    installed: () => true,
    decode: async () => ({ bitmap: { close() {} } as unknown as ImageBitmap, w: 1, h: 1 }),
    now: () => "2026-11-20T00:00:00Z",
  });

  it("OG99 askPdfMode (D21) : « editable » : question posée avec le nom de base, onglet aux textes modifiables, aucun fond", async () => {
    const askPdfMode = vi.fn(async (_n: string) => "editable" as const);
    const editable = editableDeps();
    const ws = await setupWorkspace({ pdf: fakePdf().engine, askPdfMode, editable });
    const r = await ws.importFiles([drop("/home/u/Cours.pdf")], null);
    expect([r.opened, askPdfMode.mock.calls]).toEqual([["/home/u/Cours.pdf"], [["Cours.pdf"]]]);
    const doc = ws.active().board.doc;
    const page = doc.pageIds()[0]!;
    expect([doc.page(page)?.backdrop ?? null, doc.elementIds(page).length, ws.active().files.name(), editable.extract.mock.calls.length]).toEqual([null, 1, "Cours.roomboard", 1]);
    expect(shell.notify).not.toHaveBeenCalled();
  });
  it("OG99 askPdfMode (D21) : « page » : fonds pdf-page comme avant, rien d'extrait", async () => {
    const editable = editableDeps();
    const ws = await setupWorkspace({ pdf: fakePdf().engine, askPdfMode: async () => "page", editable });
    expect(await ws.openPdf({ name: "Cours.pdf", blob: new Blob([PDF_HEAD]) })).toBe(true);
    const doc = ws.active().board.doc;
    expect(doc.pageIds().map((id) => doc.page(id)?.backdrop?.kind)).toEqual(["pdf-page", "pdf-page", "pdf-page"]);
    expect(editable.extract).not.toHaveBeenCalled();
  });
  it("OG99 askPdfMode (D21, H2-8) : Annuler (null) : aucun onglet, aucun avis, fichier compté en échec, PDF jamais ouvert", async () => {
    const pdf = fakePdf();
    const ws = await setupWorkspace({ pdf: pdf.engine, askPdfMode: async () => null, editable: editableDeps() });
    const r = await ws.importFiles([drop("Cours.pdf")], null);
    expect([r.opened, r.failed, ws.tabs.list().length, pdf.open.mock.calls.length]).toEqual([[], ["Cours.pdf"], 1, 0]);
    expect(shell.notify).not.toHaveBeenCalled();
  });
  it("OG99 askPdfMode (D21, H1-8) : PDF converti d'Office (original) : aucune question, mode page", async () => {
    const askPdfMode = vi.fn(async () => "editable" as const);
    const ws = await setupWorkspace({ pdf: fakePdf().engine, askPdfMode, editable: editableDeps() });
    expect(await ws.openPdf({ name: "cours.docx", blob: new Blob([PDF_HEAD]), original: new Blob([new Uint8Array([80, 75, 3, 4])]) })).toBe(true);
    expect(askPdfMode).not.toHaveBeenCalled();
    expect(ws.active().board.doc.page(ws.active().board.doc.pageIds()[0]!)?.backdrop?.kind).toBe("pdf-page");
  });
  it("OG99 askPdfMode (D21) : sans editable : aucune question, mode page", async () => {
    const askPdfMode = vi.fn(async () => "editable" as const);
    const ws = await setupWorkspace({ pdf: fakePdf().engine, askPdfMode });
    expect(await ws.openPdf({ name: "Cours.pdf", blob: new Blob([PDF_HEAD]) })).toBe(true);
    expect(askPdfMode).not.toHaveBeenCalled();
  });
  it("OG99 askPdfMode (D21) : onglets pleins : TOO_MANY_TABS, aucune question", async () => {
    const askPdfMode = vi.fn(async () => "editable" as const);
    const ws = await setupWorkspace({ pdf: fakePdf().engine, askPdfMode, editable: editableDeps() });
    for (let i = 1; i < MAX_TABS; i++) await ws.newBlank();
    await ws.importFiles([drop("a.pdf")], null);
    expect(shell.notify).toHaveBeenCalledWith(TOO_MANY_TABS);
    expect(askPdfMode).not.toHaveBeenCalled();
  });
```

- [ ] **Étape 6 : lancer, constater l'échec**
`cd "$WT" && pnpm --filter @roomboard/web exec vitest run src/app/workspace.test.ts -t "OG99" 2>&1 | tail -20` — attendu : `FAIL` (question jamais posée : `askPdfMode` non appelé, fonds `pdf-page`).

- [ ] **Étape 7 : étendre `apps/web/src/app/workspace.ts`**
  - Imports : ajouter `import type { EditablePdfDeps } from "./pdf-editable";` et `import type { PdfImportMode } from "./pdf-mode";`.
  - En-tête du module, ajouter la phrase : « OG99 (D21) : `openPdf` demande le mode d'import (`askPdfMode`) avant d'ouvrir un PDF qui n'est pas converti d'Office ; sans la dépendance, mode page. »
  - Dans `export interface WorkspaceDeps`, après `readonly pdf?: PdfEngine;` :

```ts
  /** OG99 (D21) : mode d'import d'un PDF déposé, importé ou passé au lancement (boîte « Comment importer ce PDF ? ») ;
   *  null : Annuler. Absent (tests, CLI) : mode page, aucune question. */
  askPdfMode?(name: string): Promise<PdfImportMode | null>;
  /** OG99 (D24, D25) : extraction, sonde des polices, décodeur, attente entre deux pages, marque d'attente et mesures du
   *  mode modifiable ; absent : mode page, aucune question. */
  readonly editable?: EditablePdfDeps;
```

  - Remplacer le corps de `async openPdf(file) { … }` (l. 543-559) par :

```ts
    async openPdf(file) {
      const name = baseName(file.name);
      const pdf = deps.pdf;
      if (pdf === undefined) return false;
      if (tabs.full()) {
        await say(TOO_MANY_TABS);
        return false;
      }
      // OG99 (D21) : question seulement pour un PDF déposé ou importé (jamais converti d'Office, H1-8), avec ses deux ports.
      const editable = deps.editable;
      let mode: PdfImportMode = "page";
      if (file.original === undefined && editable !== undefined && deps.askPdfMode !== undefined) {
        const asked = await deps.askPdfMode(name);
        if (asked === null) return false; // Annuler : compté en échec, sans message (H2-8)
        mode = asked;
      }
      let opened: OpenedDocument;
      try {
        opened = await openPdfDocument({ name, blob: file.blob, original: file.original }, { core, pdf, makeAssets, ...(editable === undefined ? {} : { editable }) }, mode);
      } catch (e) {
        await say(messageOf(e)); // message complet du produit (chiffré, illisible, sans page) : rien à préfixer
        return false;
      }
      for (const n of opened.notices) await say(n); // avant l'onglet, comme avant (D4)
      return (await addTab(opened.doc, { name: opened.tabName, target: null }, opened.assets)) !== null;
    },
```

- [ ] **Étape 8 : lancer les tests de l'espace de travail**
`cd "$WT" && pnpm --filter @roomboard/web exec vitest run src/app/workspace.test.ts 2>&1 | tail -15` — attendu : tous verts (les six nouveaux compris, les tests PDF actuels inchangés).

- [ ] **Étape 9 : monter la boîte dans `apps/web/src/ui/App.tsx`**
  - Imports : ajouter `import type { PdfChoice } from "../app/pdf-choice";` et `import { PdfImportDialog } from "./PdfImportDialog";`.
  - Dans `export interface AppProps`, après `readonly sidebar?: { toggle?: (tab: "pages" | "calques") => void };` :

```ts
  /** OG99 (D22) : choix du mode d'import d'un PDF ; la boîte est montée tant qu'une question attend ; absent : jamais. */
  readonly pdfChoice?: Pick<PdfChoice, "pending" | "answer">;
```

  - À la fin du rendu d'`App`, remplacer le texte exact

```tsx
              say={(m) => ws.say(m)}
              close={() => setPanel(null)}
            />
          </div>
        )}
      </Show>
    </div>
  );
}
```

  par

```tsx
              say={(m) => ws.say(m)}
              close={() => setPanel(null)}
            />
          </div>
        )}
      </Show>
      <Show when={props.pdfChoice?.pending() ?? null}>
        {(name) => <PdfImportDialog name={name()} choose={(m) => props.pdfChoice?.answer(m)} cancel={() => props.pdfChoice?.answer(null)} />}
      </Show>
    </div>
  );
}
```

- [ ] **Étape 10 : brancher l'amorce `apps/web/src/main.ts`**
  - Imports : ajouter `import { createPdfChoice } from "./app/pdf-choice";`, `import { createFontProbe } from "./platform/font-probe";`, `import { createPdfObjectsReader, type PdfObjectsUrls } from "./platform/pdf-objects-reader";`.
  - Juste après la ligne `const markConversion = withConversionMark(document.documentElement);`, ajouter :

```ts
  // OG99 (D6, D16, D22, D25, D26) : Worker d'extraction jetable par import, ressources de pdf.js en URL absolues (le
  // Worker n'a pas `document.baseURI`, pdf-load.ts:50-58), sonde des polices sur une toile hors document, pont de la
  // boîte « Comment importer ce PDF ? », mesures par page (lues par l'essai, jamais montrées).
  const spawnPdfObjectsWorker = (): WorkerLike => asWorkerLike(new Worker(new URL("./platform/pdf-objects-worker.ts", import.meta.url), { type: "module" }));
  const pdfObjects = createPdfObjectsReader(spawnPdfObjectsWorker);
  const pdfjsDir = (name: string): string => new URL(`${PDFJS_BASE}${name}/`, document.baseURI).href;
  const pdfObjectsUrls: PdfObjectsUrls = { cMapUrl: pdfjsDir("cmaps"), standardFontDataUrl: pdfjsDir("standard_fonts"), wasmUrl: pdfjsDir("wasm") };
  const probeCtx = document.createElement("canvas").getContext("2d");
  const installedFont = probeCtx === null ? () => true : createFontProbe(probeCtx);
  const pdfChoice = createPdfChoice();
```

  - Dans l'objet passé à `createWorkspace({ … })`, juste après `    pdf,` (avant `    pdfFiles,`), ajouter :

```ts
    askPdfMode: (name: string) => pdfChoice.ask(name),
    editable: {
      extract: (bytes: Uint8Array) => pdfObjects.extract(bytes, pdfObjectsUrls),
      installed: installedFont,
      decode: decodeImage,
      yieldPage: () => new Promise<void>((resolve) => setTimeout(resolve, 0)),
      busy: (run) => markConversion(run),
      measure: (name: string, ms: number) => void performance.measure(name, { start: performance.now() - ms, duration: ms }),
      now: () => new Date().toISOString(),
    },
```

  - Dans `mountApp(root, { … })`, juste après `    workspace,` :

```ts
    pdfChoice,
```

- [ ] **Étape 11 : preuve bornée et types**
Commandes de la section « Test et commande bornée » — attendu : `Test Files  6 passed (6)`, `tsc --noEmit` muet. Si `busy: (run) => markConversion(run)` ne se type pas (méthode générique), écrire `busy: <T,>(run: () => Promise<T>): Promise<T> => markConversion(run),`.

- [ ] **Étape 12 : commit**

```bash
cd "$WT" && git add apps/web/src/app/pdf-choice.ts && git add apps/web/src/app/pdf-choice.test.ts && git add apps/web/src/app/workspace.ts && git add apps/web/src/app/workspace.test.ts && git add apps/web/src/ui/App.tsx && git add apps/web/src/main.ts && git commit --author="jejeasterix <jejeasterix@users.noreply.github.com>" -m "feat(app): ask the PDF import mode on drop, import and launch; wire extraction worker, font probe and timings (OG99 T9)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
<a id="tache-t10"></a>
### Tâche T10 — CLI : option `--pdf editable | page`

**Objectif.** `state`, `import` et `convert` gagnent `--pdf editable | page` (défaut `page`, sorties inchangées ; autre valeur : code 2). Le mode modifiable joue dans le processus la même extraction que le Worker de la page (`extractPdfObjectsInProcess`), toute police dite installée (H2-9), tailles d'image lues dans l'en-tête. Ligne `.pdf` de `FORMAT_LOTS`, usage, tests et `cli-essai.mjs` mis à jour (D15 du profil). Sert S3 (`convert diapos.pdf d.roomboard` : même fond qu'avant ; `--pdf editable` : textes à segments, formes, images).

**Subagent :** implementeur-tdd. **Dossier :** `WT=~/.cache/tmp/og99-wt` (ou le worktree isolé donné par l'orchestrateur).

**Fichiers**
- Modifier : `apps/cli/src/main.ts` (`USAGE` l. 36-48 ; `state` l. 135-143 ; `import` l. 181-200 ; `convert` l. 225-236 ; une fonction `pdfModeOf`)
- Modifier : `apps/cli/src/main.test.ts` (l'attente de l'usage de `convert`, l. 38)
- Modifier : `apps/cli/src/session.ts` (`SessionDeps`, `readPdfNoticed` l. 184-186, `nodeSession` l. 417-452, `nodeEditablePdf` ajoutée)
- Modifier : `apps/cli/src/formats.ts` (ligne `.pdf` de `ROWS`, l. 65)
- Modifier : `apps/cli/src/pdf.test.ts` (nouveau `describeWasm`)
- Modifier : `scripts/essais/cli-essai.mjs` (import des fabriques ; cas OG99 avant le bloc « cli-partage »)

**Interfaces**
- Consomme :
  - T3 : `pdfDiapos(lib, png)`, `pdfScan(lib, png)` (`scripts/essais/fabriques/pdf.mjs`).
  - T4 : `isPdfImportMode(v)`, `type PdfImportMode` (`apps/web/src/app/pdf-mode.ts`).
  - T7 : `extractPdfObjectsInProcess(pdfjs, bytes)`, `type PdfjsObjectsModule` (`apps/web/src/platform/pdf-objects-reader.ts`).
  - T8 : `type EditablePdfDeps`, `PDF_SCAN_MESSAGE` (`apps/web/src/app/pdf-editable.ts`) ; `openPdfDocument(file, deps, mode)` (`apps/web/src/app/open-export.ts`).
- Produit :
  - `apps/cli/src/session.ts` : `SessionDeps` gagne `readonly pdfMode?: PdfImportMode; readonly editable?: EditablePdfDeps;` ; `export function nodeEditablePdf(now: () => string): EditablePdfDeps` ; `export async function nodeSession(io: TestableIO, opts: { readonly pdfMode?: PdfImportMode } = {}): Promise<Session>`.
  - `apps/cli/src/main.ts` : `function pdfModeOf(p: ParsedArgs): PdfImportMode` (usage « --pdf : « editable » ou « page » attendu, lu « <v> » », code 2).
- Réutilise : `apps/cli/src/main.ts:124` (`parseArgs`) — spécification d'option `"--pdf": "value"` ; `apps/cli/src/session.ts:187` (`readDoc`) et `:184` (`readPdfNoticed`) — mode porté par la session (`deps.pdfMode`), jamais par chaque commande.
- Réutilise : `apps/cli/src/pdf-node.ts:33` — `loadNodePdfjs()` (pose `globalThis.pdfjsWorker`), puis `import("pdfjs-dist/legacy/build/pdf.mjs")` pour `OPS`.
- Réutilise : `apps/web/src/app/open-export.ts:58` — `openPdfDocument(…, mode)` ; `apps/cli/src/importer.ts:43` — `nodeDecode`.

**Contraintes (recopiées de Global Constraints)**
- G1 — avis du scan mot pour mot : « Ce PDF est une image scannée : son texte ne peut pas devenir modifiable. Il est importé tel quel. »
- G5 — vitest hors verrou ; un délai dépassé sous charge (pdf.js de la CLI au-delà de 5 s) se rejoue seul avant de chercher un défaut ; aucun délai relevé ; aucun test désactivé, sauté ni seuil changé.
- G6 — PDF fabriqués par T3 dans des dossiers temporaires ; jamais un fichier de Jérôme.
- G8 — aucun changement Rust.
- G12 — fichiers ajoutés un par un, auteur jejeasterix, `Co-Authored-By`.
- G13 — option neuve : CLI, ligne de `FORMAT_LOTS`, tests et `scripts/essais/cli-essai.mjs` mis à jour ensemble.
- G14 — modules Wasm construits sous la règle de charge (`scripts/regle-charge.sh`) seulement s'ils manquent ; aucun `tauri build`.

**Interdits.** `run` et `apply` ne prennent pas `--pdf` (D30 : `state`, `import`, `convert`). Le défaut reste `page` (H1-9). Aucune sortie actuelle ne change sans `--pdf` (`scripts/essais/cli-comparer.mjs` inchangé). Un fichier Office converti reste en mode page.

**Préalable.** Les tests de la CLI exigent les deux modules Wasm (`ROOMBOARD_WASM_REQUIRED=1`). S'ils manquent (`ls "$WT"/apps/web/src/wasm/roomboard_wasm_bg.wasm "$WT"/apps/web/src/wasm-formats/roomboard_formats_wasm_bg.wasm`), les construire comme `scripts/verifier.sh:41-65`, sous la règle de charge :

```bash
cd "$WT" && export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH && source scripts/regle-charge.sh && regle_de_charge \
  && cargo build -p roomboard-wasm --target wasm32-unknown-unknown --release \
  && cargo build -p roomboard-formats-wasm --target wasm32-unknown-unknown --release \
  && cargo build -p roomboard-shell --bin roomboard-office && regle_charge_rendre \
  && rm -rf apps/web/src/wasm apps/web/src/wasm-formats \
  && wasm-bindgen --target web --remove-name-section --out-dir apps/web/src/wasm target/wasm32-unknown-unknown/release/roomboard_wasm.wasm \
  && wasm-bindgen --target web --remove-name-section --out-dir apps/web/src/wasm-formats target/wasm32-unknown-unknown/release/roomboard_formats_wasm.wasm \
  && pnpm exec wasm-opt -Oz apps/web/src/wasm-formats/roomboard_formats_wasm_bg.wasm -o apps/web/src/wasm-formats/roomboard_formats_wasm_bg.wasm \
  && pnpm exec wasm-opt -Oz apps/web/src/wasm/roomboard_wasm_bg.wasm -o apps/web/src/wasm/roomboard_wasm_bg.wasm
```

**Test et commande bornée**
`cd "$WT" && ROOMBOARD_WASM_REQUIRED=1 pnpm --filter @roomboard/cli exec vitest run src/pdf.test.ts src/main.test.ts src/formats.test.ts src/convert.test.ts src/import.test.ts --reporter=verbose 2>&1 | tail -80`
Preuve : `Test Files  5 passed (5)`, aucun `skipped` dans `pdf.test.ts`, au moins 3 tests nouveaux aux noms commençant par `OG99`.
Puis `cd "$WT" && pnpm --filter @roomboard/cli exec tsc --noEmit 2>&1 | tail -20` (aucune ligne), `cd "$WT" && pnpm --filter @roomboard/cli build 2>&1 | tail -5 && ROOMBOARD_SANS_SOFFICE=1 node scripts/essais/cli-essai.mjs 2>&1 | tail -25` — attendu : lignes `ok — … OG99 : …` et `CLI : OK`.

**Critère « terminé ».** Tests verts sans saut, `cli-essai.mjs` : `CLI : OK`, `node apps/cli/dist/roomboard.mjs --help` code 0. Rapport : `Réutilisation : appelé apps/cli/src/main.ts parseArgs, session.ts readPdfNoticed (mode de session), pdf-node.ts loadNodePdfjs, app/open-export.ts openPdfDocument`.

**Étapes**

- [ ] **Étape 1 : écrire les tests (rouge)** — `apps/cli/src/pdf.test.ts` : ajouter aux imports `import { PDF_SCAN_MESSAGE } from "../../web/src/app/pdf-editable";`, `import { pdfDiapos, pdfScan } from "../../../scripts/essais/fabriques/pdf.mjs";` et `pngBytes` à l'import de `./testing` ; puis à la fin du fichier :

```ts
describeWasm("OG99 — PDF modifiable dans la CLI (D30)", () => {
  beforeAll(async () => {
    await loadNodePdfjs(); // premier chargement hors du délai des tests (T8 de cli-lot3)
    await import("pdfjs-dist/legacy/build/pdf.mjs");
    await (await nodeSession(memoryIO())).deps.formats();
  });
  const diapos = async (dir: string): Promise<string> => {
    const p = join(dir, "diapos.pdf");
    writeFileSync(p, await pdfDiapos(await loadPdfLib(), pngBytes(20, 15)));
    return p;
  };
  it("OG99 S3 — convert diapos.pdf --pdf editable : textes à segments, formes, image, aucun fond ; sans --pdf : fonds pdf-page", async () => {
    const dir = tmpDir();
    const src = await diapos(dir);
    const out = join(dir, "d.roomboard");
    const cv = memoryIO();
    expect(await main(["convert", src, out, "--pdf", "editable"], cv)).toBe(0);
    expect(cv.json()[0]).toMatchObject({ file: out, from: src, pages: 4 });
    expect(cv.stderr).toEqual([]);
    const st = memoryIO();
    expect(await main(["state", out], st)).toBe(0);
    const s = st.json()[0];
    expect(s.pages.every((p: Json) => p.page.backdrop === null)).toBe(true);
    const kinds = s.pages[1].elements.map((e: Json) => (e.kind === "shape" ? (e.shape.polygon === true ? "polygone" : e.shape.shape) : e.kind));
    expect(["text", "rect", "ellipse", "arrow", "polygone"].every((k) => kinds.includes(k))).toBe(true);
    const title = s.pages[1].elements.find((e: Json) => e.kind === "text" && String(e.text.content).startsWith("Schéma du cycle"));
    expect(title.text.spans[0].attrs).toMatchObject({ bold: true, color: "#1f3864", font: "Helvetica" });
    expect(s.pages[2].elements.some((e: Json) => e.kind === "image")).toBe(true);
    const page = join(dir, "p.roomboard");
    expect(await main(["convert", src, page], memoryIO())).toBe(0);
    expect((await backdropsOf(page)).map((b: Json) => b.kind)).toEqual(["pdf-page", "pdf-page", "pdf-page", "pdf-page"]);
  });
  it("OG99 — state scan.pdf --pdf editable : avis du scan, fond pdf-page ; import --pdf editable : onglet ouvert", async () => {
    const dir = tmpDir();
    const scan = join(dir, "scan.pdf");
    writeFileSync(scan, await pdfScan(await loadPdfLib(), pngBytes(30, 40)));
    const io = memoryIO();
    expect(await main(["state", scan, "--pdf", "editable"], io)).toBe(0);
    const s = io.json()[0];
    expect([s.notices, s.pages.map((p: Json) => p.page.backdrop.kind)]).toEqual([[PDF_SCAN_MESSAGE], ["pdf-page"]]);
    const a = join(dir, "a.roomboard");
    expect(await main(["new", a], memoryIO())).toBe(0);
    const im = memoryIO();
    expect(await main(["import", a, await diapos(dir), "--pdf", "editable"], im)).toBe(0);
    expect(im.json()[0]).toMatchObject({ opened: ["diapos.pdf"], inserted: [], refused: [], failed: [] });
  });
  it("OG99 — --pdf d'une autre valeur : code 2, rien d'écrit ; run ne prend pas --pdf", async () => {
    const dir = tmpDir();
    const src = await diapos(dir);
    const out = join(dir, "x.roomboard");
    const io = memoryIO();
    expect(await main(["convert", src, out, "--pdf", "autre"], io)).toBe(2);
    expect(io.stderr.join(" ")).toContain("--pdf : « editable » ou « page » attendu, lu « autre »");
    expect(existsSync(out)).toBe(false);
    expect(await main(["run", "--new", "--pdf", "editable"], memoryIO())).toBe(2);
  });
});
```

  Et dans `apps/cli/src/main.test.ts`, remplacer l'attente de la ligne 38 par :

```ts
      expect(out.usage).toContain("roomboard convert <source .roomboard | .pdf | tableau | Office> <sortie.roomboard | .iwb | .ubz | .pdf> [--pdf editable | page]");
```

- [ ] **Étape 2 : lancer, constater l'échec**
`cd "$WT" && ROOMBOARD_WASM_REQUIRED=1 pnpm --filter @roomboard/cli exec vitest run src/pdf.test.ts -t "OG99" 2>&1 | tail -20` — attendu : `FAIL`, « option inconnue : --pdf ».

- [ ] **Étape 3 : porter le mode par la session — `apps/cli/src/session.ts`**
  - Imports : ajouter

```ts
import type { EditablePdfDeps } from "../../web/src/app/pdf-editable";
import type { PdfImportMode } from "../../web/src/app/pdf-mode";
import { extractPdfObjectsInProcess, type PdfjsObjectsModule } from "../../web/src/platform/pdf-objects-reader";
```

    et `loadNodePdfjs` à l'import de `./pdf-node` (`import { loadNodePdfjs, nodePdfEngine, nodePdfWriter } from "./pdf-node";`).
  - En-tête du module : ajouter « OG99 (D30) : mode des PDF lus (`--pdf`), porté par la session ; le mode modifiable joue l'extraction de la page dans le processus. »
  - Dans `export interface SessionDeps`, après `readonly pdfWriter: PdfWriter;` :

```ts
  /** OG99 (D30) : mode des PDF lus par la session (`--pdf`) ; absent : « page » (sorties inchangées, H1-9). */
  readonly pdfMode?: PdfImportMode;
  /** OG99 (D30, H2-9) : extraction en processus, toute police dite installée, tailles d'image lues dans l'en-tête. */
  readonly editable?: EditablePdfDeps;
```

  - Remplacer `readPdfNoticed` (l. 184-186) par :

```ts
  /** Lit un PDF (D35, D40) ; avis d'ouverture (500 pages, scan, polices) dans les notices (D31). OG99 : mode de la
   *  session pour un PDF lu ; un PDF converti d'Office (`original`) reste en mode page. */
  const readPdfNoticed = (name: string, blob: Blob, original?: Blob): Promise<OpenedDocument> =>
    noticed(() =>
      openPdfDocument(
        { name, blob, ...(original === undefined ? {} : { original }) },
        { core: deps.core, pdf: deps.pdf, makeAssets: () => createAssetStore(), ...(deps.editable === undefined ? {} : { editable: deps.editable }) },
        original === undefined ? (deps.pdfMode ?? "page") : "page",
      ),
    );
```

  - Juste avant `export interface TestableIO`, ajouter :

```ts
/** OG99 (D30, DA2) : mode modifiable dans le processus — pdf.js posé par `loadNodePdfjs` (worker dans le processus, D32),
 *  module chargé une fois ; toute police dite installée (H2-9) ; tailles d'image lues dans l'en-tête (`nodeDecode`). */
export function nodeEditablePdf(now: () => string): EditablePdfDeps {
  let loaded: Promise<PdfjsObjectsModule> | null = null;
  const load = (): Promise<PdfjsObjectsModule> =>
    (loaded ??= (async () => {
      await loadNodePdfjs();
      return (await import("pdfjs-dist/legacy/build/pdf.mjs")) as unknown as PdfjsObjectsModule;
    })());
  return { extract: async (bytes) => extractPdfObjectsInProcess(await load(), bytes), installed: () => true, decode: nodeDecode, now };
}
```

  - `nodeSession` : signature `export async function nodeSession(io: TestableIO, opts: { readonly pdfMode?: PdfImportMode } = {}): Promise<Session>` ; dans l'objet passé à `createSession({ … })`, après `pdfWriter: nodePdfWriter(io.formats ?? formats, onPanic),` :

```ts
    pdfMode: opts.pdfMode ?? "page",
    editable: nodeEditablePdf(now),
```

- [ ] **Étape 4 : lire l'option — `apps/cli/src/main.ts`**
  - Imports : `import { isPdfImportMode, type PdfImportMode } from "../../web/src/app/pdf-mode";` et `type ParsedArgs` à l'import de `./args` (`import { flagStr, parseArgs, type ParsedArgs } from "./args";`).
  - En-tête : ajouter « OG99 (D30) : `--pdf editable | page` sur `state`, `import` et `convert` (défaut `page`). »
  - `USAGE` : remplacer les trois lignes par

```ts
  state: `state <fichier.roomboard | fichier.rbitem | fichier.pdf | fichier Office ${CONVERTED_OFFICE} | tableau .iwb .ubz .notebook .olf .flipchart> [--page <id>] [--points] [--pdf editable | page]`,
  import: "import <fichier.roomboard> <source>… [--page <id>] [--at x,y] [--out <fichier>] [--pdf editable | page]",
  convert: "convert <source .roomboard | .pdf | tableau | Office> <sortie.roomboard | .iwb | .ubz | .pdf> [--pdf editable | page]",
```

  - Après la fonction `none`, ajouter :

```ts
/** OG99 (D30) : `--pdf editable | page` ; absent : page ; autre valeur : usage (code 2), avant tout chargement. */
function pdfModeOf(p: ParsedArgs): PdfImportMode {
  const v = flagStr(p, "--pdf");
  if (v === undefined) return "page";
  if (!isPdfImportMode(v)) throw new CliError("usage", `--pdf : « editable » ou « page » attendu, lu « ${v} »`);
  return v;
}
```

  - `state` : `parseArgs(args, { "--page": "value", "--points": "bool", "--pdf": "value" })` ; après le contrôle du positionnel, `const pdfMode = pdfModeOf(p);` ; `const session = await nodeSession(io, { pdfMode });`.
  - `import` : `parseArgs(args, { "--page": "value", "--at": "value", "--out": "value", "--pdf": "value" })` ; `const pdfMode = pdfModeOf(p);` juste après `const at = …` ; `const session = await nodeSession(io, { pdfMode });`.
  - `convert` : `parseArgs(args, { "--pdf": "value" })` ; `const pdfMode = pdfModeOf(p);` juste après `await checkNotSource(from, to);` ; `const session = await nodeSession(io, { pdfMode });`.

- [ ] **Étape 5 : ligne `.pdf` de `FORMAT_LOTS` — `apps/cli/src/formats.ts`** : dans la ligne `[".pdf", branched(3, 3, "pdf", { read: true, write: true }, …)]`, ajouter après la note `"fond \`pdf-page\`, PDF d'origine gardé en asset"` la note :

```ts
"OG99 : `--pdf editable` (state, import, convert) : textes à segments, formes et images modifiables, PDF scanné lu tel quel avec un avis ; `--pdf page` par défaut"
```

- [ ] **Étape 6 : lancer les tests de la CLI**
`cd "$WT" && ROOMBOARD_WASM_REQUIRED=1 pnpm --filter @roomboard/cli exec vitest run src/pdf.test.ts src/main.test.ts src/formats.test.ts src/convert.test.ts src/import.test.ts --reporter=verbose 2>&1 | tail -80` — attendu : `Test Files  5 passed (5)`, aucun `skipped`.

- [ ] **Étape 7 : `scripts/essais/cli-essai.mjs`**
  - Remplacer l'import `import { pdfPages, readLibs, readPdf } from "./fabriques/pdf.mjs";` par `import { pdfDiapos, pdfPages, pdfScan, readLibs, readPdf } from "./fabriques/pdf.mjs";` et ajouter à l'en-tête la ligne « OG99 (cadrage og99-pdf-modifiable, D30) : `--pdf editable` sur convert et state, PDF fabriqués (diapos, scan), défaut page inchangé. »
  - Juste avant la ligne `  // ---- cli-partage (cadrage cli-partage, S2, D12) : ouverture par le module partagé, fichiers fabriqués ici ----`, ajouter :

```js
  // ---- OG99 (D30) : --pdf editable sur convert et state ; sans --pdf, sorties inchangées ----
  const diaposPdf = join(dir, "diapos.pdf");
  writeFileSync(diaposPdf, await pdfDiapos(pdfLib, solidPng(200, 150, [40, 120, 200])));
  const dm = join(dir, "diapos-m.roomboard");
  const cm = cli(["convert", diaposPdf, dm, "--pdf", "editable"]);
  verifie("OG99 : convert diapos.pdf --pdf editable, 4 pages", cm.code === 0 && cm.lignes[0]?.pages === 4, cm.brut);
  verifie("stderr vide : convert --pdf editable", cm.stderr === "", cm.stderr);
  const em = etat(dm);
  const sortes = em.pages[1].elements.map((e) => (e.kind === "shape" ? (e.shape.polygon === true ? "polygone" : e.shape.shape) : e.kind));
  verifie("OG99 : page 2 modifiable : texte, rectangle, ellipse, flèche, polygone", ["text", "rect", "ellipse", "arrow", "polygone"].every((k) => sortes.includes(k)), JSON.stringify(sortes));
  verifie("OG99 : page 3 : une image", em.pages[2].elements.some((e) => e.kind === "image"), JSON.stringify(em.pages[2].elements.map((e) => e.kind)));
  verifie("OG99 : aucun fond pdf-page en mode modifiable", em.pages.every((pg) => pg.page.backdrop === null), fondsDe(em));
  const dp = join(dir, "diapos-p.roomboard");
  const cp = cli(["convert", diaposPdf, dp]);
  verifie("OG99 : sans --pdf, fonds pdf-page comme avant", cp.code === 0 && fondsPdf(etat(dp)), cp.brut);
  const scanPdf = join(dir, "scan.pdf");
  writeFileSync(scanPdf, await pdfScan(pdfLib, solidPng(300, 400, [200, 200, 190])));
  const ss = cli(["state", scanPdf, "--pdf", "editable"]);
  const avisScan = "Ce PDF est une image scannée : son texte ne peut pas devenir modifiable. Il est importé tel quel.";
  verifie("OG99 : state scan.pdf --pdf editable : avis du scan, fond pdf-page", ss.code === 0 && ss.lignes[0]?.notices?.[0] === avisScan && fondsPdf(ss.lignes[0]), ss.brut);
  const autre = join(dir, "autre.roomboard");
  verifie("OG99 : --pdf autre : code 2, rien d'écrit", cli(["convert", diaposPdf, autre, "--pdf", "autre"]).code === 2 && !existsSync(autre));
```

- [ ] **Étape 8 : preuve bornée** — commandes de la section « Test et commande bornée » (vitest, `tsc --noEmit`, build de la CLI, `cli-essai.mjs`) ; attendu : `Test Files  5 passed (5)`, aucune ligne de `tsc`, `CLI : OK`. Fumée : `node apps/cli/dist/roomboard.mjs --help` code 0.

- [ ] **Étape 9 : commit**

```bash
cd "$WT" && git add apps/cli/src/main.ts && git add apps/cli/src/main.test.ts && git add apps/cli/src/session.ts && git add apps/cli/src/formats.ts && git add apps/cli/src/pdf.test.ts && git add scripts/essais/cli-essai.mjs && git commit --author="jejeasterix <jejeasterix@users.noreply.github.com>" -m "feat(cli): --pdf editable|page on state, import and convert (OG99 T10)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
<a id="tache-t11"></a>
### Tâche T11 — Essai navigateur, mesures, captures, liste e2e

**Objectif.** Un essai navigateur qui joue S1 à S5 sur l'application construite (boîte au dépôt et à « Importer », deux modes, formes séparées, texte réécrit, photo glissée, enregistrement et réouverture, avis des polices, PDF scanné, page dense : tâches longues et glisser en 20 pas), écrit les mesures dans `docs/essais/og99-pdf-modifiable.md`, fait les captures 2x, joue le corpus d'OG58 par LibreOffice sur option ; les essais existants qui déposent un PDF répondent « Garder la page telle quelle » ; l'essai entre dans `verifier.sh --e2e`. Sert S1, S2, S3, S4, S5 et le critère de fin (diapos.pdf et polices.pdf du corpus d'OG58 importés en mode modifiable, un texte réécrit, une image déplacée).

**Subagent :** implementeur-tdd. **Dossier :** `WT=~/.cache/tmp/og99-wt` (ou le worktree isolé donné par l'orchestrateur ; il doit porter T1 à T10).

**Fichiers**
- Créer : `scripts/essais/og99-pdf-modifiable-navigateur.mjs`
- Modifier : `scripts/essais/commun.mjs` (ajout de `choosePdf` après `dropFiles`, l. 213-224)
- Modifier : `scripts/essais/c12-pdf-navigateur.mjs` (une ligne après chacun des deux dépôts de PDF, l. 67 et l. 110 ; import)
- Modifier : `scripts/essais/fonds-navigateur.mjs` (une ligne après le dépôt de l. 171 ; import)
- Modifier : `scripts/essais/restes-og19-og14-og24-navigateur.mjs` (une ligne après le dépôt de l. 108 ; import)
- Modifier : `scripts/essais/c16-office-navigateur.mjs` (une ligne après le dépôt de l. 105 ; import)
- Modifier : `scripts/verifier.sh` (bloc `--e2e`, après `node scripts/essais/c12-pdf-navigateur.mjs`, l. 143)
- Modifier : `scripts/tests/verifier-e2e.test.sh` (une ligne de contrôle)
- Créer : `docs/essais/og99-pdf-modifiable.md` (écrit par `--rapport`)
- Créer : `docs/design/captures/imports-pdf/` (`boite-clair.png`, `boite-focus-clavier.png`, `diapos-modifiable.png`, `texte-reecrit.png`, `diapos-page.png`, `dense-modifiable.png`, écrits par `--captures`)

  Écart à la carte du cadrage : `scripts/tests/verifier-e2e.test.sh` reçoit la ligne qui vérifie que l'essai neuf est dans la liste e2e (patron des lignes C16, C11a, design L1…).

**Interfaces**
- Consomme :
  - T3 : `DIAPOS`, `pdfDiapos(lib, png)`, `pdfPolices(lib)`, `pdfScan(lib, png)`, `pdfDense(lib)` ; `scripts/essais/fabriques/og58-corpus.py <dossier> <png>`.
  - T4 : sélecteurs `[data-panel="pdf-import"]`, `h2`, `.rb-radio-label`, `[data-choice="editable"]`, `[data-choice="page"]`, `[data-pdf-action="import"]`, `[data-pdf-action="cancel"]`.
  - T9 : mesures `performance.getEntriesByType("measure")` nommées `pdf-extraction p<n>` et `pdf-pose p<n>`.
  - T10 : `node apps/cli/dist/roomboard.mjs state <fichier.roomboard>` (lecture des segments enregistrés).
- Produit : `export async function choosePdf(page, mode)` dans `scripts/essais/commun.mjs` (attend la boîte, touche la carte `mode`, touche « Importer », attend la fermeture).
- Réutilise : `scripts/essais/commun.mjs:201` — `dropFile(page, selector, name, bytes, type, at)` ; étendu par `choosePdf(page, mode)` ; et `clickItem`, `pageTo`, `stageBox`, `stageMouse`, `frames`, `foldOptions`, `serve`, `coqueCsp`, `loadPlaywright`, `solidPng`, `gitSha`, `TAB`, `item`, `Echec`, `DIST`, `ROOT`.
- Réutilise : patrons `scripts/essais/c12-pdf-navigateur.mjs:20-186` (serveur, CSP de la coque, Chromium, codes 0/1/2) et `~/.cache/tmp/og99-proto/essai-proto.mjs:118-243` (gestes 3a, 3b, 3c : outil Texte puis clic, glisser de 200 px, sélection entière en 20 pas).

**Contraintes (recopiées de Global Constraints)**
- G1 — l'essai vérifie les libellés mot pour mot (titre, deux cartes) et l'avis du scan « Ce PDF est une image scannée : son texte ne peut pas devenir modifiable. Il est importé tel quel. », et le début de l'avis de police « Police Calibri absente : remplacée par ».
- G3 — l'essai vérifie les cibles de 48 px de la boîte, touche « Importer » au doigt (`tap`), répond au clavier seul (flèche bas, Entrée, Échap) ; le glisser passe par les événements de pointeur.
- G5 — vitest hors verrou ; un délai dépassé sous charge se rejoue seul ; aucun délai relevé (les attentes de l'essai restent à 30 s ou 60 s) ; aucun test désactivé ni seuil changé (seuil de 200 ms des tâches longues, H2-13).
- G6 — PDF fabriqués dans un dossier temporaire, jamais commités.
- G8 — `scripts/verifier.sh --e2e` relève les deux tailles Wasm (avant : 1 451 919 o et 2 795 715 o ; plafonds 1 572 864 o et 3 145 728 o, jamais changés) ; empreinte S6 (`zone-s6-banc.test.ts`) : si elle bouge, relever le hash et l'écrire comme la PR 53.
- G10 — mesures par page (extraction, pose) et glisser de la page dense écrits dans `docs/essais/og99-pdf-modifiable.md` ; aucun chiffre à l'écran.
- G11 — captures 2x par `--captures`, jamais par `verifier.sh` (qui joue l'essai sans option).
- G12 — fichiers ajoutés un par un, auteur jejeasterix, `Co-Authored-By`.
- G14 — `verifier.sh --e2e` lancé détaché (`setsid nohup nice -n 19 bash scripts/verifier.sh --e2e > ~/.cache/tmp/og99-e2e.log 2>&1 &`), journal relu par SSH toutes les 5 min ; aucun processus laissé en marche à la fin ; aucun `tauri build`.

**Interdits.** Ne rien changer d'autre dans les quatre essais existants que l'import de `choosePdf` et la ligne après le dépôt (D28). Aucune capture écrite par `verifier.sh`. Aucune installation de paquet (Carlito absent de la VM : l'avis attendu y est « … remplacée par Liberation Sans. », H1-10). LibreOffice seulement sous `--corpus-og58`.

**Test et commande bornée**
- Prérequis : application et CLI construites par `scripts/verifier.sh` (Wasm, `apps/web/dist`, `apps/cli/dist`) ; sinon, après les modules Wasm (préalable de T10) : `cd "$WT" && pnpm --filter @roomboard/web build 2>&1 | tail -5 && pnpm --filter @roomboard/cli build 2>&1 | tail -5`.
- Essai seul : `cd "$WT" && nice -n 19 node scripts/essais/og99-pdf-modifiable-navigateur.mjs 2>&1 | tail -60` — preuve : lignes `ok — S1 …` à `ok — S5 …`, puis `OG99 PDF modifiable : OK`, code 0.
- Mesures, captures, corpus (une seule fois, résultats commités) : `cd "$WT" && nice -n 19 node scripts/essais/og99-pdf-modifiable-navigateur.mjs --captures --rapport --corpus-og58 2>&1 | tail -80` — preuve : `capture : …/imports-pdf/boite-clair.png` (six captures), `rapport : …/docs/essais/og99-pdf-modifiable.md`, `ok — corpus OG58 : …`, `OG99 PDF modifiable : OK`.
- Liste e2e : `cd "$WT" && bash scripts/tests/verifier-e2e.test.sh 2>&1 | tail -5` — aucune ligne `ECHEC`.
- Complet (détaché) : `cd "$WT" && setsid nohup nice -n 19 bash scripts/verifier.sh --e2e > ~/.cache/tmp/og99-e2e.log 2>&1 &` puis `tail -30 ~/.cache/tmp/og99-e2e.log` toutes les 5 min — preuve : `OG99 PDF modifiable : OK`, `C12` et `personnalisation 1b fonds : OK`, `C16 Office : OK`, `restes OG19 OG14 OG24 : OK`, puis `verifier.sh : e2e OK` ; lignes `module Wasm : … octets` et `module formats : … octets` relevées.

**Preuve visuelle.** Lectures d'abord (faites par l'essai, imprimées en `ok — …`) : `[data-panel="pdf-import"] h2` = « Comment importer ce PDF ? » ; `[data-choice="editable"]` `aria-checked="true"` ; libellés des deux cartes ; hauteurs des boutons ≥ 48 ; `#stage[data-page]` = `1/4` ; `#stage[data-elements]` de la page 2 ≥ 6 ; `#stage[data-selection]` = `1` pour chaque forme ; `#stage[data-fond]` = `pret` en mode page ; `data-elements="0"` en mode page. Puis les captures 2x de `docs/design/captures/imports-pdf/`, à décrire dans le rapport (boîte claire, focus clavier visible sur « Annuler », page 2 modifiable, titre réécrit, page 2 en mode page, page dense) et à juger avec le skill `impeccable` (netteté des traits et des icônes). Les avis (polices, scan) sont des boîtes du navigateur (`alert`, H1-2) que la capture ne voit pas : leur texte est écrit dans le rapport des mesures.

**Critère « terminé ».** L'essai rend `OG99 PDF modifiable : OK` seul et dans `verifier.sh --e2e` (`verifier.sh : e2e OK`) ; les quatre essais retouchés restent verts ; `docs/essais/og99-pdf-modifiable.md` et les six captures commités ; le corpus d'OG58 joué une fois (diapos.pdf et polices.pdf de LibreOffice, mode modifiable, un texte réécrit, une image déplacée). Rapport : `Réutilisation : appelé scripts/essais/commun.mjs dropFile (choosePdf ajouté)` ; tailles Wasm avant et après ; empreinte S6 inchangée ou relevée.

**Étapes**

- [ ] **Étape 1 : ajouter `choosePdf` à `scripts/essais/commun.mjs`**, juste après `dropFiles` :

```js
/** OG99 (D28) : la boîte « Comment importer ce PDF ? » qu'ouvre un dépôt de PDF : touche la carte `mode` (« editable »
 *  ou « page »), puis « Importer », et attend la fermeture. Les essais qui déposent un PDF y répondent « page » (import
 *  d'avant) ; l'essai OG99 joue aussi le clavier. */
export async function choosePdf(page, mode) {
  const dialog = '[data-panel="pdf-import"]';
  await page.waitForSelector(dialog, { state: "visible", timeout: 30000 });
  await page.click(`${dialog} [data-choice="${mode}"]`);
  await page.click(`${dialog} [data-pdf-action="import"]`);
  await page.waitForSelector(dialog, { state: "detached", timeout: 30000 });
}
```

- [ ] **Étape 2 : répondre « telle quelle » dans les quatre essais (D28)**
  - `scripts/essais/c12-pdf-navigateur.mjs` : ajouter `choosePdf` à l'import de `./commun.mjs` ; ajouter `  await choosePdf(page, "page");` juste après la ligne `  await dropFile(page, "#stage", "essai-3-pages.pdf", await pdfPages({ PDFDocument, StandardFonts }), "application/pdf");` et juste après `  await dropFile(page, "#stage", "essai-3-pages annoté.pdf", await readFile(exported), "application/pdf");`.
  - `scripts/essais/fonds-navigateur.mjs` : import ; `  await choosePdf(page, "page");` juste après `  await dropFile(page, "#stage", "essai-2-pages.pdf", await pdfPages({ PDFDocument, StandardFonts }, 2), "application/pdf");`.
  - `scripts/essais/restes-og19-og14-og24-navigateur.mjs` : import ; `  await choosePdf(page, "page");` juste après `  await dropFile(page, "#stage", "a4.pdf", await a4Pdf(), "application/pdf");`.
  - `scripts/essais/c16-office-navigateur.mjs` : import ; `    await choosePdf(page, "page");` juste après `    await dropFile(page, "#stage", "diapos.pdf", pdf, "application/pdf");` (même indentation que la ligne du dépôt).

- [ ] **Étape 3 : écrire l'essai** — `scripts/essais/og99-pdf-modifiable-navigateur.mjs`

```js
#!/usr/bin/env node
// Essai OG99 au navigateur (cadrage og99-pdf-modifiable, S1 à S5, D26 à D31) : la boîte « Comment importer ce PDF ? » au
// dépôt et à « Importer », les deux modes, les formes séparées, le titre réécrit, la photo glissée, l'enregistrement et la
// réouverture, l'avis des polices, le PDF scanné, la page dense (tâches longues pendant l'extraction, sélection entière
// glissée en 20 pas). PDF fabriqués ici (fabriques/pdf.mjs, D27) ; application construite servie avec la CSP de la coque,
// Chromium headless, repli (`?fichiers=repli`), écran tactile (`hasTouch`). Code : 0 réussi, 1 échec, 2 outil absent.
// Options : --captures (captures 2x dans docs/design/captures/imports-pdf/), --rapport (mesures dans
// docs/essais/og99-pdf-modifiable.md), --corpus-og58 (diapos et polices d'OG58 par og58-corpus.py et LibreOffice : critère
// de fin, jamais par verifier.sh). Geste d'édition : outil Texte puis clic (D29).
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { loadavg, tmpdir } from "node:os";
import { join } from "node:path";
import { choosePdf, clickItem, coqueCsp, DIST, dropFile, Echec, foldOptions, frames, gitSha, item, loadPlaywright, pageTo, ROOT, serve, solidPng, stageBox, stageMouse, TAB, VIEWPORT } from "./commun.mjs";
import { DIAPOS, pdfDense, pdfDiapos, pdfPolices, pdfScan } from "./fabriques/pdf.mjs";

const LABEL = "OG99 PDF modifiable";
const FIXED = new Date("2026-11-28T08:00:00.000Z");
const web = createRequire(join(ROOT, "apps", "web", "package.json"));
const lib = web("pdf-lib");
const CLI = join(ROOT, "apps", "cli", "dist", "roomboard.mjs");
const CAPTURES = join(ROOT, "docs", "design", "captures", "imports-pdf");
const RAPPORT = join(ROOT, "docs", "essais", "og99-pdf-modifiable.md");
const DIALOG = '[data-panel="pdf-import"]';
const LABELS = ["Pouvoir modifier le texte et les images", "Garder la page telle quelle"];
const SCAN_MESSAGE = "Ce PDF est une image scannée : son texte ne peut pas devenir modifiable. Il est importé tel quel.";
const S = 1920 / DIAPOS.w;
const CM = 72 / 2.54;
const args = process.argv.slice(2);
const opts = { captures: args.includes("--captures"), rapport: args.includes("--rapport"), corpus: args.includes("--corpus-og58") };

async function scenario(page, url, { tmp, report }) {
  const errors = [];
  const dialogs = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("dialog", (d) => {
    dialogs.push(d.message());
    return d.accept();
  });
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
  const shot = async (name) => {
    if (!opts.captures) return;
    mkdirSync(CAPTURES, { recursive: true });
    const path = join(CAPTURES, name);
    await frames(page);
    await page.screenshot({ path });
    console.log(`capture : ${path}`);
  };
  const mouse = stageMouse(page);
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
  const download = async (press, name) => {
    const dl = page.waitForEvent("download");
    await press();
    const file = join(tmp, name);
    await (await dl).saveAs(file);
    return file;
  };
  const measures = () =>
    page.evaluate(() => performance.getEntriesByType("measure").filter((m) => /^pdf-(extraction|pose) p\d+$/.test(m.name)).map((m) => ({ name: m.name, ms: Math.round(m.duration) })));
  const state = (file) => {
    const r = spawnSync("node", [CLI, "state", file], { encoding: "utf8" });
    if (r.status !== 0) throw new Echec(`state ${file} : code ${r.status} ; ${r.stderr}`);
    return JSON.parse(r.stdout.split("\n")[0]);
  };
  const editorText = () => page.$eval("#texte-edition", (z) => ("value" in z ? z.value : z.textContent) ?? "");
  /** Outil Texte puis clic au point monde (x, y) ; « MODIFIE » écrit en fin de texte ; Échap. Rend le texte avant. */
  const rewrite = async (x, y) => {
    await page.click(item("text"));
    const [sx, sy] = await toStage(x, y);
    await mouse.click(sx, sy);
    await page.waitForSelector("#texte-edition", { state: "visible", timeout: 5000 });
    const before = await editorText();
    await page.keyboard.press("Control+End");
    await page.keyboard.type(" MODIFIE");
    await page.keyboard.press("Escape");
    await frames(page);
    await page.click(item("select"));
    return before;
  };
  /** Clic sur l'élément au point monde (x, y), puis glisser de 200 px en 20 pas : déplacement monde et durée. */
  const drag = async (x, y) => {
    await page.click(item("select"));
    const [sx, sy] = await toStage(x, y);
    await mouse.click(sx, sy);
    await frames(page);
    const b0 = ((await attr("data-bounds")) ?? "").split(",").map(Number);
    const c = await camera();
    const t0 = Date.now();
    await mouse.move(sx, sy);
    await mouse.down();
    await mouse.move(sx + 200, sy, { steps: 20 });
    await mouse.up();
    await frames(page);
    const ms = Date.now() - t0;
    const b1 = ((await attr("data-bounds")) ?? "").split(",").map(Number);
    return { moved: b1[0] - b0[0], expected: 200 / c.zoom, ms, selection: await attr("data-selection") };
  };

  await page.addInitScript(() => {
    window.__longues = [];
    try {
      new PerformanceObserver((l) => {
        for (const e of l.getEntries()) window.__longues.push({ start: e.startTime, ms: e.duration });
      }).observe({ type: "longtask", buffered: true });
    } catch {
      // longtask absent : aucune tâche relevée, le contrôle S5 le dit
    }
  });
  await foldOptions(page);
  await page.goto(url);
  await page.waitForSelector("#stage");
  await frames(page);

  // ---- S1 : dépôt, boîte, choix 1 touché au doigt, formes séparées, titre réécrit, photo glissée, enregistré, rouvert ----
  const diapos = await pdfDiapos(lib, solidPng(200, 150, [40, 120, 200]));
  const n0 = await tabs();
  await dropFile(page, "#stage", "diapos.pdf", diapos, "application/pdf");
  await page.waitForSelector(DIALOG, { state: "visible", timeout: 30000 });
  check((await page.textContent(`${DIALOG} h2`)) === "Comment importer ce PDF ?", "S1 : la boîte « Comment importer ce PDF ? » s'ouvre au dépôt");
  check((await page.getAttribute(`${DIALOG} [data-choice="editable"]`, "aria-checked")) === "true", "S1 : « Pouvoir modifier le texte et les images » choisi à l'ouverture");
  const labels = await page.$$eval(`${DIALOG} .rb-radio-label`, (els) => els.map((e) => e.textContent));
  check(JSON.stringify(labels) === JSON.stringify(LABELS), `S1 : libellés mot pour mot (${labels.join(" | ")})`);
  const heights = await page.$$eval(`${DIALOG} button`, (els) => els.map((e) => Math.round(e.getBoundingClientRect().height)));
  check(heights.every((h) => h >= 48), `S1 : cibles de 48 px au moins (${heights.join(", ")})`);
  await shot("boite-clair.png");
  await page.keyboard.press("Tab");
  await shot("boite-focus-clavier.png");
  await page.keyboard.press("Shift+Tab");
  await page.tap(`${DIALOG} [data-pdf-action="import"]`);
  await page.waitForSelector(DIALOG, { state: "detached", timeout: 30000 });
  await waitTabs(n0 + 1);
  await waitAttr("data-page", "1/4");
  const m1 = await measures();
  check(m1.filter((m) => m.name.startsWith("pdf-extraction")).length === 4 && m1.filter((m) => m.name.startsWith("pdf-pose")).length === 4, `S1 : extraction et pose relevées pour les 4 pages (${m1.map((m) => `${m.name} ${m.ms}`).join(", ")})`);
  report.diapos = m1;
  await pageTo(page, 2);
  await fit();
  const els2 = Number(await attr("data-elements"));
  check(els2 >= 6, `S1 : page 2 : ${els2} éléments (titre, rectangle, ellipse, flèche, étoile, textes)`);
  await shot("diapos-modifiable.png");
  await page.click(item("select"));
  const { rect, ellipse, arrow, star, title, photo } = DIAPOS;
  for (const [nom, x, y] of [["rectangle", rect.x + 8, rect.top + 8], ["ellipse", ellipse.cx + ellipse.rx - 12, ellipse.cy], ["flèche", (arrow.x0 + arrow.x1) / 2, arrow.y], ["étoile", star.cx, star.cy + 12]]) {
    await page.keyboard.press("Escape");
    const [sx, sy] = await toStage(x * S, y * S);
    await mouse.click(sx, sy);
    await frames(page);
    check((await attr("data-selection")) === "1", `S1 : ${nom} sélectionnable seul (data-selection="1")`);
  }
  await page.keyboard.press("Escape");
  const before = await rewrite((title.x + 40) * S, (title.top + title.size / 2) * S);
  check(before.startsWith("Schéma du cycle"), `S1 : outil Texte puis clic : le titre s'ouvre (« ${before} »)`);
  await shot("texte-reecrit.png");
  await pageTo(page, 3);
  await fit();
  const g = await drag((photo.x + photo.w / 2) * S, (photo.top + photo.h / 2) * S);
  check(g.selection === "1" && Math.abs(g.moved - g.expected) < 2, `S1 : la photo suit le pointeur (${g.moved.toFixed(1)} pour ${g.expected.toFixed(1)} attendus, ${g.ms} ms en 20 pas)`);
  report.photo = g;
  const saved = await download(() => page.keyboard.press("Control+s"), "diapos.roomboard");
  const st = state(saved);
  const kinds = st.pages[1].elements.map((e) => (e.kind === "shape" ? (e.shape.polygon === true ? "polygone" : e.shape.shape) : e.kind));
  check(["text", "rect", "ellipse", "arrow", "polygone"].every((k) => kinds.includes(k)), `S1 : enregistré : page 2 ${kinds.join(", ")}`);
  check(st.pages[1].elements.some((e) => e.kind === "text" && String(e.text.content).includes("MODIFIE")), "S1 : enregistré : le titre garde « MODIFIE »");
  const n1 = await tabs();
  await dropFile(page, "#stage", "diapos.roomboard", await readFile(saved), "application/x-roomboard");
  await waitTabs(n1 + 1);
  await waitAttr("data-page", "1/4");
  const again = state(await download(() => page.keyboard.press("Control+s"), "diapos-rouvert.roomboard"));
  const img0 = st.pages[2].elements.find((e) => e.kind === "image");
  const img1 = again.pages[2].elements.find((e) => e.kind === "image");
  check(again.pages[1].elements.some((e) => e.kind === "text" && String(e.text.content).includes("MODIFIE")) && img1 !== undefined && Math.abs(img1.transform[4] - img0.transform[4]) < 0.5 && Math.abs(img0.transform[4] - (photo.x * S + g.moved)) < 2, "S1 : rouvert : le mot et la photo déplacée sont là");

  // ---- S3 : flèche bas, Entrée : « Garder la page telle quelle » ; Échap : aucun onglet ----
  const n3 = await tabs();
  await dropFile(page, "#stage", "diapos.pdf", diapos, "application/pdf");
  await page.waitForSelector(DIALOG, { state: "visible", timeout: 30000 });
  await page.keyboard.press("ArrowDown");
  check((await page.getAttribute(`${DIALOG} [data-choice="page"]`, "aria-checked")) === "true", "S3 : flèche bas : « Garder la page telle quelle » choisie");
  await page.keyboard.press("Enter");
  await waitTabs(n3 + 1);
  await waitAttr("data-page", "1/4");
  await waitAttr("data-fond", "pret");
  check((await attr("data-elements")) === "0", 'S3 : Entrée : la page en fond, aucun élément (data-elements="0")');
  await pageTo(page, 2);
  await waitAttr("data-fond", "pret");
  await fit();
  await shot("diapos-page.png");
  const n4 = await tabs();
  await dropFile(page, "#stage", "diapos.pdf", diapos, "application/pdf");
  await page.waitForSelector(DIALOG, { state: "visible", timeout: 30000 });
  await page.keyboard.press("Escape");
  await page.waitForSelector(DIALOG, { state: "detached", timeout: 30000 });
  await page.waitForTimeout(1000);
  check((await tabs()) === n4, "S3 : Échap : aucun onglet ne s'ouvre");

  // ---- S2 : « Importer » (boîte du système au clic), boîte du PDF au clavier seul ; polices gardées ou remplacées ----
  const polices = join(tmp, "polices.pdf");
  await writeFile(polices, await pdfPolices(lib));
  const n5 = await tabs();
  const d0 = dialogs.length;
  const chooser = page.waitForEvent("filechooser");
  await clickItem(page, "file-import");
  await (await chooser).setFiles(polices);
  await page.waitForSelector(DIALOG, { state: "visible", timeout: 30000 });
  await page.keyboard.press("Enter");
  await waitTabs(n5 + 1);
  const avis = dialogs.slice(d0).join("\n");
  check(avis.includes("Police Calibri absente : remplacée par "), `S2 : avis des polices (${avis.replace(/\n/g, " | ")})`);
  report.avisPolices = avis;
  const spans = state(await download(() => page.keyboard.press("Control+s"), "polices.roomboard")).pages[0].elements.filter((e) => e.kind === "text").flatMap((e) => e.text.spans);
  check(spans.some((s) => s.attrs.bold === true) && spans.some((s) => s.attrs.italic === true), "S2 : gras et italique gardés");
  check(new Set(spans.map((s) => s.attrs.size)).size === 6, "S2 : six tailles gardées");
  check(["#1f4e79", "#2e7d32", "#c00000"].every((c) => spans.some((s) => s.attrs.color === c)), "S2 : couleurs gardées");
  report.polices = [...new Set(spans.map((s) => s.attrs.font ?? "(police par défaut)"))];

  // ---- S4 : PDF scanné, choix 1 gardé, avis, la page en fond ----
  const n6 = await tabs();
  const d1 = dialogs.length;
  await dropFile(page, "#stage", "scan.pdf", await pdfScan(lib, solidPng(300, 400, [200, 200, 190])), "application/pdf");
  await page.waitForSelector(DIALOG, { state: "visible", timeout: 30000 });
  await page.tap(`${DIALOG} [data-pdf-action="import"]`);
  await waitTabs(n6 + 1);
  await waitAttr("data-fond", "pret");
  check(dialogs.slice(d1).includes(SCAN_MESSAGE), `S4 : avis du scan (${dialogs.slice(d1).join(" | ")}), la page en fond`);
  report.avisScan = dialogs.slice(d1);

  // ---- S5 : page dense : aucune tâche longue de plus de 200 ms pendant l'extraction ; sélection entière en 20 pas ----
  await page.evaluate(() => {
    window.__longues = [];
    performance.clearMeasures();
  });
  const n7 = await tabs();
  await dropFile(page, "#stage", "dense.pdf", await pdfDense(lib), "application/pdf");
  await page.waitForSelector(DIALOG, { state: "visible", timeout: 30000 });
  const a0 = await page.evaluate(() => performance.now());
  await page.tap(`${DIALOG} [data-pdf-action="import"]`);
  await waitTabs(n7 + 1);
  report.dense = await measures();
  const poseStart = await page.evaluate(() => performance.getEntriesByName("pdf-pose p1")[0]?.startTime ?? null);
  const longues = await page.evaluate(() => window.__longues);
  const pendant = longues.filter((l) => l.start >= a0 && (poseStart === null || l.start < poseStart) && l.ms > 200);
  check(pendant.length === 0, `S5 : aucune tâche longue de plus de 200 ms pendant l'extraction (${longues.length} tâches longues relevées en tout)`);
  report.longues = { pendantExtraction: pendant.length, total: longues.length, plusLongueMs: Math.round(Math.max(0, ...longues.map((l) => l.ms))) };
  await fit();
  await shot("dense-modifiable.png");
  await page.click(item("select"));
  const c5 = await camera();
  const bb = await stageBox(page, 300);
  const pageH = 1920 * (792 / 612);
  await mouse.move(Math.max(2, c5.tx - 15), Math.max(2, c5.ty - 15));
  await mouse.down();
  await mouse.move(Math.min(bb.width - 2, c5.tx + 1920 * c5.zoom + 10), Math.min(bb.height - 2, c5.ty + pageH * c5.zoom + 10), { steps: 10 });
  await mouse.up();
  await frames(page);
  const sel = Number(await attr("data-selection"));
  check(sel >= 150, `S5 : page dense sélectionnée en entier (${sel} éléments)`);
  const [gx, gy] = await toStage(40 * (1920 / 612), (792 - 24) * (1920 / 612)); // première ellipse du bas
  const t0 = Date.now();
  await mouse.move(gx, gy);
  await mouse.down();
  await mouse.move(gx + 100, gy - 60, { steps: 20 });
  await mouse.up();
  await frames(page);
  const ms = Date.now() - t0;
  report.glisser = { elements: sel, ms, msParPas: Math.round((ms / 20) * 10) / 10 };
  check(true, `S5 : sélection entière glissée en 20 pas : ${ms} ms (${report.glisser.msParPas} ms par pas)`);

  if (opts.corpus) await corpus(page, { tmp, report, check, dialogs, tabs, waitTabs, waitAttr, attr, fit, rewrite, drag });
  check(errors.length === 0, `aucune erreur dans la page${errors.length > 0 ? ` : ${errors.join(" | ")}` : ""}`);
}

/** Critère de fin (D27, DA6) : diapos.fodp et polices.fodt d'OG58 (og58-corpus.py), convertis par LibreOffice, importés
 *  en mode modifiable ; un texte réécrit dans chacun, la photo de diapos glissée. */
async function corpus(page, { tmp, report, check, tabs, waitTabs, attr, fit, rewrite, drag }) {
  const png = join(tmp, "photo.png");
  await writeFile(png, solidPng(400, 300, [40, 120, 200]));
  const py = spawnSync("python3", ["-I", join(ROOT, "scripts", "essais", "fabriques", "og58-corpus.py"), tmp, png], { encoding: "utf8" });
  if (py.status !== 0) throw new Echec(`og58-corpus.py : code ${py.status} ; ${py.stderr}`);
  const lo = spawnSync("nice", ["-n", "19", "soffice", `-env:UserInstallation=file://${join(tmp, "lo")}`, "--headless", "--convert-to", "pdf", "--outdir", tmp, join(tmp, "diapos.fodp"), join(tmp, "polices.fodt")], { encoding: "utf8", timeout: 1_200_000 });
  if (lo.status !== 0 || !existsSync(join(tmp, "diapos.pdf")) || !existsSync(join(tmp, "polices.pdf"))) throw new Echec(`LibreOffice : code ${lo.status} ; ${lo.stderr}`);
  const out = {};
  for (const name of ["diapos.pdf", "polices.pdf"]) {
    const n = await tabs();
    const t0 = Date.now();
    await dropFile(page, "#stage", name, await readFile(join(tmp, name)), "application/pdf");
    await choosePdf(page, "editable");
    await waitTabs(n + 1);
    await fit();
    const els = Number(await attr("data-elements"));
    // Titre de la diapositive 1 (tb 1,5 cm × 1 cm, 40 pt) ; première ligne de polices.fodt (marges de 2 cm).
    const [x, y] = name === "diapos.pdf" ? [(1.5 * CM + 40) * S, (1 * CM + 24) * S] : [(2 * CM + 40) * (1920 / 595.3), (2 * CM + 10) * (1920 / 595.3)];
    const before = await rewrite(x, y);
    out[name] = { ms: Date.now() - t0, elementsPage1: els, texteAvant: before.slice(0, 60) };
    check(els > 0 && before.length > 0, `corpus OG58 : ${name} modifiable (${els} éléments en page 1), texte réécrit (« ${before.slice(0, 40)} »)`);
    if (name === "diapos.pdf") {
      await pageTo(page, 3);
      await fit();
      const g = await drag((1.5 * CM + 6 * CM) * S, (3.5 * CM + 4.5 * CM) * S);
      out[name].photo = g;
      check(g.selection === "1" && Math.abs(g.moved - g.expected) < 2, `corpus OG58 : photo de diapos glissée (${g.moved.toFixed(1)} pour ${g.expected.toFixed(1)})`);
    }
  }
  report.corpus = out;
}

function sizeOf(pattern) {
  const dir = join(DIST, "assets");
  if (!existsSync(dir)) return null;
  return readdirSync(dir).filter((f) => pattern.test(f)).reduce((n, f) => n + statSync(join(dir, f)).size, 0);
}

function writeReport(r) {
  const rows = (ms) => (ms ?? []).map((m) => `| ${m.name} | ${m.ms} |`).join("\n");
  const corpusText = r.corpus === undefined ? "Non joué dans ce relevé (option `--corpus-og58`)." : Object.entries(r.corpus).map(([k, v]) => `- ${k} : ${v.elementsPage1} éléments en page 1, ${v.ms} ms du dépôt au texte réécrit${v.photo ? ` ; photo glissée de ${v.photo.moved.toFixed(1)} (attendu ${v.photo.expected.toFixed(1)}), ${v.photo.ms} ms en 20 pas` : ""}`).join("\n");
  const md = `# OG99 — PDF modifiable : mesures

Relevé par \`node scripts/essais/og99-pdf-modifiable-navigateur.mjs --rapport\` (sha ${r.sha}, ${r.date}), Chromium headless sur la VM, charge sur 5 min ${r.charge}. Temps en millisecondes ; extraction : Worker, pose : page. Aucun chiffre n'est montré dans l'application (D26).

## diapos.pdf (4 pages, fabriqué)

| mesure | ms |
|---|---|
${rows(r.diapos)}

Photo de la page 3 glissée de 200 px en 20 pas : ${r.photo?.ms} ms (déplacement ${r.photo?.moved.toFixed(1)}, attendu ${r.photo?.expected.toFixed(1)}).

## dense.pdf (1 page, 200 éléments, fabriqué)

| mesure | ms |
|---|---|
${rows(r.dense)}

- Tâches longues de plus de 200 ms pendant l'extraction : ${r.longues?.pendantExtraction} (seuil H2-13) ; tâches longues relevées en tout : ${r.longues?.total}, la plus longue ${r.longues?.plusLongueMs} ms.
- Sélection entière (${r.glisser?.elements} éléments) glissée en 20 pas : ${r.glisser?.ms} ms, soit ${r.glisser?.msParPas} ms par pas (sans seuil, H2-13).
- tracemonkey p. 1 : non mesuré (fichier hors dépôt, D26 ; page dense fabriquée à la place, H2-12).

## Avis

- Polices (polices.pdf) : ${String(r.avisPolices ?? "").replace(/\n/g, " ⏎ ")}
- Polices posées : ${(r.polices ?? []).join(", ")}
- Scan (scan.pdf) : ${(r.avisScan ?? []).join(" ⏎ ")}

Les avis sont des boîtes du navigateur (\`alert\`, H1-2) : aucune capture ne les montre, leur texte est recopié ici.

## Tailles

- Worker d'extraction et pdf.js qu'il embarque (\`assets/pdf-objects-worker*\`) : ${r.worker ?? "dist absente"} o.
- Module Wasm principal : ${r.wasm ?? "dist absente"} o (avant OG99 : 1 451 919 o ; plafond 1 572 864 o).
- Module formats : ${r.formats ?? "dist absente"} o (avant OG99 : 2 795 715 o ; plafond 3 145 728 o).

## Corpus d'OG58 (LibreOffice)

${corpusText}
`;
  writeFileSync(RAPPORT, md);
  console.log(`rapport : ${RAPPORT}`);
}

async function main() {
  const sha = gitSha();
  console.log(`sha ${sha}`);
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
  const tmp = await mkdtemp(join(tmpdir(), "roomboard-og99-"));
  const report = { sha, date: FIXED.toISOString().slice(0, 10), charge: loadavg()[1].toFixed(1) };
  let browser = null;
  try {
    try {
      browser = await pw.chromium.launch({ args: ["--no-sandbox"] });
    } catch (e) {
      console.error(`${LABEL} : outil absent — Chromium de Playwright : ${e instanceof Error ? e.message.split("\n")[0] : e}`);
      return 2;
    }
    const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: opts.captures ? 2 : 1, hasTouch: true, acceptDownloads: true });
    const external = [];
    await context.route("**/*", (route) => {
      const u = new URL(route.request().url());
      if (u.hostname === "127.0.0.1") return route.continue();
      external.push(u.href);
      return route.abort();
    });
    const page = await context.newPage();
    await page.clock.setFixedTime(FIXED);
    await scenario(page, `http://127.0.0.1:${port}/?fichiers=repli`, { tmp, report });
    if (external.length > 0) throw new Echec(`requêtes hors de 127.0.0.1 : ${external.join(", ")}`);
    report.worker = sizeOf(/^pdf-objects-worker.*\.js$/);
    report.wasm = sizeOf(/^roomboard_wasm_bg.*\.wasm$/);
    report.formats = sizeOf(/^roomboard_formats_wasm_bg.*\.wasm$/);
    if (opts.rapport) writeReport(report);
    console.log(`mesures ${JSON.stringify({ diapos: report.diapos, dense: report.dense, longues: report.longues, glisser: report.glisser })}`);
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

  Note : `page.clock.setFixedTime` fige `Date` (comme `c12`) ; `performance.now()` et les tâches longues restent réels. La taille du Worker se lit sur le nom de son morceau dans `apps/web/dist/assets/` ; s'il porte un autre nom, prendre celui que `vite build` imprime pour `pdf-objects-worker` et corriger le motif.

- [ ] **Étape 4 : lancer l'essai seul, corriger jusqu'au vert**
Prérequis et commande « Essai seul » de la section « Test et commande bornée » — attendu : lignes `ok — S1 …` à `ok — S5 …`, `OG99 PDF modifiable : OK`. Un point de toucher qui tombe à côté (forme, titre, photo) se corrige par les coordonnées de `DIAPOS` et la caméra (`data-camera`), jamais en retirant le contrôle ; un échec de l'application remonte à la tâche qui possède le code (T4 à T9).

- [ ] **Étape 5 : ajouter l'essai à `scripts/verifier.sh`** — dans le bloc `if [ "$E2E" = 1 ]; then`, juste après la ligne `  node scripts/essais/c12-pdf-navigateur.mjs` :

```bash
  node scripts/essais/og99-pdf-modifiable-navigateur.mjs
  echo "OG99 PDF modifiable : OK"
```

  et dans `scripts/tests/verifier-e2e.test.sh`, juste après la ligne du contrôle de `c16-office-navigateur` :

```bash
# OG99 (PDF modifiable) : ligne à part, comme C16.
grep -q "scripts/essais/og99-pdf-modifiable-navigateur.mjs" scripts/verifier.sh || ko "og99-pdf-modifiable-navigateur absent de verifier.sh"
```

  Puis `cd "$WT" && bash scripts/tests/verifier-e2e.test.sh 2>&1 | tail -5` : aucune ligne `ECHEC`.

- [ ] **Étape 6 : mesures, captures, corpus (une fois)**
Commande « Mesures, captures, corpus » de la section « Test et commande bornée » ; vérifier que `docs/essais/og99-pdf-modifiable.md` porte des nombres dans chaque tableau et que les six PNG existent (`ls -l docs/design/captures/imports-pdf/`, largeur 2560 px : `file docs/design/captures/imports-pdf/boite-clair.png`). Juger les captures avec le skill `impeccable` (traits fins et nets, icônes `text` et `wallpaper`, contraste du focus) ; un défaut visuel remonte à T4.

- [ ] **Étape 7 : `verifier.sh --e2e` complet, détaché**
Commande « Complet (détaché) » ; relire `tail -30 ~/.cache/tmp/og99-e2e.log` toutes les 5 min jusqu'à `verifier.sh : e2e OK` ou un échec. Relever les deux lignes `module Wasm : … octets` et `module formats : … octets` (identiques à l'octet aux valeurs d'avant : aucun Rust touché) et l'empreinte S6 de `zone-s6-banc.test.ts` ; si l'empreinte bouge, écrire le nouveau hash dans `docs/essais/og99-pdf-modifiable.md` (section « Tailles »), comme la PR 53. Aucun processus détaché laissé en marche à la fin (`pgrep -f verifier.sh` vide).

- [ ] **Étape 8 : commit**

```bash
cd "$WT" && git add scripts/essais/og99-pdf-modifiable-navigateur.mjs && git add scripts/essais/commun.mjs && git add scripts/essais/c12-pdf-navigateur.mjs && git add scripts/essais/fonds-navigateur.mjs && git add scripts/essais/restes-og19-og14-og24-navigateur.mjs && git add scripts/essais/c16-office-navigateur.mjs && git add scripts/verifier.sh && git add scripts/tests/verifier-e2e.test.sh && git add docs/essais/og99-pdf-modifiable.md && git add docs/design/captures/imports-pdf/boite-clair.png && git add docs/design/captures/imports-pdf/boite-focus-clavier.png && git add docs/design/captures/imports-pdf/diapos-modifiable.png && git add docs/design/captures/imports-pdf/texte-reecrit.png && git add docs/design/captures/imports-pdf/diapos-page.png && git add docs/design/captures/imports-pdf/dense-modifiable.png && git commit --author="jejeasterix <jejeasterix@users.noreply.github.com>" -m "test(e2e): editable PDF import browser test, timings, 2x captures; existing PDF tests keep the page mode (OG99 T11)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```
