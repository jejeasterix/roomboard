# OH1 — Polices livrées de même largeur — plan d'exécution

> Exécution : étage 3 de nouvelle-feature — l'orchestrateur lit la table, une tâche = sa section.

**But :** un texte importé dont la police manque garde sa mise en page : RoomBoard livre Carlito, Caladea, Liberation,
Gelasio et Comic Relief, les charge à la demande, les substitue au dessin et le dit par un bandeau discret.

**Architecture :** une table pure (`core/fonts.ts`, étendue) donne la pile CSS unique et la face livrée d'une famille ;
un chargeur de faces (`platform/font-loader.ts`) déclare une `FontFace` à la première demande ; le moteur reçoit une
porte `{ want, epoch }` (époque dans la clé des caches de lignes) ; l'espace de travail relaie l'arrivée d'une face
(redessin des onglets, vignettes). LibreOffice reçoit les mêmes fichiers par son profil jetable. Le PDF modifiable
d'OG99 n'est branché qu'en dernière vague.

**Pile :** TypeScript, Solid, Vitest, Canvas 2D ; Rust (`roomboard-shell`, coque Tauri) ; essais Playwright.

**Spec :** `docs/plans/oh1-polices-cadrage.md`

## Table des tâches

| id | titre | dépend de | fichiers touchés | worktree | subagent | preuve | scénario | section |
|----|-------|-----------|------------------|----------|----------|--------|----------|---------|
| T1 | Polices livrées, provenance et licences | — | `apps/web/public/fonts/**` (26 `.ttf`, 5 `OFL.txt`), `apps/web/fonts/SOURCES.json`, `apps/web/src/core/fonts-sources.test.ts`, `THIRD_PARTY_NOTICES.md`, `scripts/controle-hors-ligne.mjs`, `scripts/tests/controle-hors-ligne.test.sh` | isolé | implementeur-tdd | web vitest `src/core/fonts-sources.test.ts` : 6 tests, `SOURCES.json : 26 faces` présent ; `controle-hors-ligne.test.sh : 32 cas OK` | S2, S4 | #tache-t1 |
| T2 | Table des faces et pile CSS unique | — | `apps/web/src/core/fonts.ts`, `apps/web/src/core/fonts.test.ts`, `apps/web/src/engine/text-layout.ts`, `apps/web/src/engine/text-layout.test.ts`, `apps/web/src/app/rich-dom.ts`, `apps/web/src/app/text-editor.test.ts` | isolé | concepteur-critique | web vitest `fonts.test.ts` ≥ 13 tests dont `fontStack`, `shippedFace`, `fontNotices` ; `text-layout`, `text-editor`, `rich-dom` verts | S2, S5 | #tache-t2 |
| T3 | Lecteur TTF et contrôle croisé des faces | T1, T2 | `scripts/essais/fabriques/ttf.mjs`, `scripts/essais/fabriques/ttf.d.mts`, `apps/web/src/platform/fabrique-ttf.test.ts`, `apps/web/src/core/fonts-sources.test.ts` | isolé | implementeur-tdd | web vitest `fabrique-ttf.test.ts` 2 tests ; `fonts-sources.test.ts` 8 tests dont `SHIPPED_FACES` et `table name` | S2 | #tache-t3 |
| T4 | Fabrique `pptxCalibri` et pré-essai LibreOffice (H1-10) | — | `scripts/essais/fabriques/office.mjs`, `scripts/essais/fabriques/office.d.mts`, `apps/web/src/platform/fabrique-office.test.ts`, `docs/essais/oh1-polices.md` | isolé | implementeur-tdd | web vitest `fabrique-office.test.ts` 1 test `pptxCalibri` ; ligne `avec : … +Carlito` du pré-essai | S4 | #tache-t4 |
| T5 | Chargeur de faces à la demande | T2 | `apps/web/src/platform/font-loader.ts`, `apps/web/src/platform/font-loader.test.ts` | isolé | implementeur-tdd | web vitest `font-loader.test.ts` 9 tests dont `aucune nouvelle tentative` | S3 | #tache-t5 |
| T6 | Porte des polices du moteur | T2 | `apps/web/src/engine/render/canvas2d.ts`, `apps/web/src/engine/render/canvas2d.test.ts` | isolé | concepteur-critique | web vitest `canvas2d.test.ts` vert, 2 tests `OH1 (D13)` présents | S3, S5 | #tache-t6 |
| T7 | Avis de police des tableaux blancs, variante info du bandeau | T2 | `apps/web/src/app/board-convert.ts`, `apps/web/src/app/board-convert.test.ts`, `apps/web/src/app/open-export.ts`, `apps/web/src/app/open-export.test.ts`, `apps/web/src/ui/toast.ts`, `apps/web/src/ui/toast.test.ts`, `apps/web/src/ui/Toasts.tsx`, `apps/web/src/ui/Toasts.test.tsx`, `apps/web/src/ui/rb.css` | isolé | implementeur-tdd | web vitest des 4 fichiers de test, 5 tests `OH1` présents ; vocabulaire vert ; CLI `boards.test.ts` vert | S2 | #tache-t7 |
| T8 | LibreOffice reçoit les polices livrées | T1, T4 | `crates/roomboard-shell/src/office.rs`, `crates/roomboard-shell/src/bin/roomboard-office.rs`, `apps/desktop/src-tauri/src/main.rs`, `apps/desktop/src-tauri/tauri.conf.json`, `apps/cli/src/office-node.ts`, `apps/cli/src/office-node.test.ts` | isolé | implementeur-tdd | `cargo test -p roomboard-shell office::tests` : `test result: ok`, 4 tests `profile_*`/`conversion_profile_holds_the_fonts` ; CLI vitest `office-node.test.ts` 2 tests `OH1` | S4 | #tache-t8 |
| T9 | Branchement : page, sessions, espace de travail, vignettes | T5, T6, T7 | `apps/web/src/main.ts`, `apps/web/src/app/board-session.ts`, `apps/web/src/app/workspace.ts`, `apps/web/src/app/workspace.test.ts`, `apps/web/src/ui/App.tsx`, `apps/web/src/ui/App.test.tsx` | isolé | implementeur-tdd | web vitest `workspace.test.ts` 3 tests `OH1`, `App.test.tsx` 1 test `OH1` ; `tsc --noEmit` sans sortie | S2, S3, S5 | #tache-t9 |
| T10 | Essai navigateur S2 à S5 et relevés | T3, T4, T8, T9 | `scripts/essais/oh1-polices-navigateur.mjs`, `scripts/essais/fabriques/tableaux.mjs`, `scripts/essais/fabriques/tableaux.d.mts`, `apps/web/src/platform/fabrique-tableaux.test.ts`, `scripts/verifier.sh`, `docs/essais/oh1-polices.md` | isolé | implementeur-tdd | `node scripts/essais/oh1-polices-navigateur.mjs --office` → `OH1 polices : OK` ; vitest `fabrique-tableaux.test.ts` 1 test `iwbPolices` | S2, S3, S4, S5 | #tache-t10 |
| T11 | Captures 2x avant/après | T10 | `scripts/essais/oh1-polices-navigateur.mjs`, `docs/design/captures/imports-polices/avant-iwb.png`, `docs/design/captures/imports-polices/apres-iwb.png`, `docs/design/captures/imports-polices/bandeau.png`, `docs/essais/oh1-polices.md` | isolé | implementeur-tdd | essai `--captures` → `OH1 polices : OK` ; 3 PNG 2x présents | S2 | #tache-t11 |
| T12 | PDF modifiable — attend OG99 dans origin/main | T11, fusion d'OG99 dans `origin/main` | `apps/web/src/main.ts`, `scripts/essais/fabriques/pdf.mjs`, `scripts/essais/fabriques/pdf.d.mts`, `apps/web/src/platform/fabrique-pdf.test.ts`, `scripts/essais/oh1-polices-navigateur.mjs`, `docs/essais/oh1-polices.md`, `docs/design/captures/imports-polices/pdf-avant.png`, `docs/design/captures/imports-polices/pdf-apres.png` | isolé | concepteur-critique | vitest `fabrique-pdf.test.ts` 1 test `pdfPolicesLargeurs` ; essai → `S1 : ligne Calibri dessinée entière`, `OH1 polices : OK` ; `--pdf-avant` → `coupée en ≥ 2 morceaux` | S1 | #tache-t12 |

**Vagues** (fichiers disjoints dans chaque vague) : V1 = T1, T2, T4 · V2 = T3, T5, T6, T7, T8 · V3 = T9 · V4 = T10 ·
V5 = T11 · V6 = T12 (**attend OG99 dans origin/main**).

## Carte des fichiers

| fichier | responsabilité | tâche |
|---|---|---|
| `apps/web/public/fonts/<famille>/*.ttf`, `OFL.txt` | polices livrées telles que publiées, licence à côté | T1 |
| `apps/web/fonts/SOURCES.json` | seule source des URL, versions, SHA-256, licences (D9) | T1 |
| `apps/web/src/core/fonts-sources.test.ts` | fichiers, empreintes, licences, projection vers `SHIPPED_FACES` | T1, T3 |
| `scripts/controle-hors-ligne.mjs`, `scripts/tests/controle-hors-ligne.test.sh` | hôtes des licences cités jamais chargés | T1 |
| `THIRD_PARTY_NOTICES.md` | section « Polices livrées (OH1) » | T1 |
| `apps/web/src/core/fonts.ts` (+ test) | `SHIPPED_FACES`, `isShipped`, `shippedFace`, `fontStack`, `fontNotices` (ajouts) | T2 |
| `apps/web/src/engine/text-layout.ts`, `apps/web/src/app/rich-dom.ts` | appellent la pile unique `fontStack` | T2 |
| `scripts/essais/fabriques/ttf.mjs` (+ `.d.mts`) | lecteur minimal TTF (`name`, `head`, `hhea`, `hmtx`, `cmap` 4) | T3 |
| `scripts/essais/fabriques/office.mjs` (+ `.d.mts`) | `pptxCalibri` | T4 |
| `apps/web/src/platform/font-loader.ts` (+ test) | chargeur de faces à la demande | T5 |
| `apps/web/src/engine/render/canvas2d.ts` (+ test) | porte `FontGate`, époque dans les clés de cache | T6 |
| `apps/web/src/app/board-convert.ts`, `open-export.ts` (+ tests) | faces et lignes d'avis d'un tableau blanc | T7 |
| `apps/web/src/ui/toast.ts`, `Toasts.tsx`, `rb.css` (+ tests) | variante info du bandeau, `fontNoticeToast` | T7 |
| `crates/roomboard-shell/src/office.rs`, `bin/roomboard-office.rs` | profil LibreOffice avec polices, `ROOMBOARD_FONTS` | T8 |
| `apps/desktop/src-tauri/src/main.rs`, `tauri.conf.json` | polices dans les ressources de la coque | T8 |
| `apps/cli/src/office-node.ts` (+ test) | `ROOMBOARD_FONTS` posé pour le binaire | T8 |
| `apps/web/src/main.ts`, `app/board-session.ts`, `app/workspace.ts`, `ui/App.tsx` (+ tests) | branchement du chargeur | T9 (main.ts aussi T12) |
| `scripts/essais/oh1-polices-navigateur.mjs` | essai S1 à S5, `--office`, `--captures`, `--avant`, `--pdf-avant` | T10, T11, T12 |
| `scripts/essais/fabriques/tableaux.mjs` (+ `.d.mts`, test) | `POLICES_IWB`, `iwbPolices` | T10 |
| `scripts/essais/fabriques/pdf.mjs` (+ `.d.mts`, test) | `POLICES_LARGEURS`, `pdfPolicesLargeurs` | T12 |
| `docs/essais/oh1-polices.md` | pré-essai, mesures, ce qu'elles ne prouvent pas, tailles, licences, captures | T4, T10, T11, T12 |
| `docs/design/captures/imports-polices/` | captures 2x | T11, T12 |

## Global Constraints

- **C-ordre** — Budget temps serré : 12 tâches, la plupart parallélisables par fichiers disjoints ; la partie PDF (S1,
  branchement de pdf-editable d'OG99) est la DERNIÈRE vague, marquée « attend OG99 dans origin/main ».
- **C-charge** — Charge de la VM : aucune suite complète dans une tâche ; tests ciblés seulement
  (`pnpm --filter @roomboard/web exec vitest run <fichiers>`, `cargo test -p <crate> <filtre>` en `nice -n 19`, `-j 2`).
  Aucun `tauri build`, aucun build Android. `scripts/verifier.sh` reste à l'orchestrateur.
- **C-dl** — Téléchargement des polices : depuis les sources officielles du cadrage (D6), dans un dossier temporaire
  neuf `~/.cache/tmp/oh1-dl/` hors dépôt, licence lue, SHA-256 notée, puis copie des seuls TTF et fichiers de licence
  dans le dépôt. Aucun paquet système, aucune dépendance GPL/LGPL/AGPL.
- **C-zones** — Ne touche pas la mise en lignes du texte (`layoutRich`, OG91), ni la zone OG89/OG90 (`board-io.ts`,
  `board-list.ts`, `board.rs`, `board/read.rs`, `select.ts`, filtre Importer, SVG) ; ne réécris pas les fichiers d'OG99
  au-delà de ce que le cadrage décide.
- **C-texte** — Texte visible : libellés imposés mot pour mot (« Police Calibri absente : remplacée par Carlito, de même
  largeur. ») ; aucun « objet(s) », « vectoriel », « métrique », « police de substitution », « OCR », « BoardList »,
  « wasm » à l'écran ; l'essai du vocabulaire (PR 103) doit rester vert.
- **C-seuils** — Aucun seuil de test ou de taille changé, aucun test désactivé ou sauté. Rien dans le Wasm.
- **C-tactile** — Tactile first (cibles ≥ 48 px, appui long), clavier second, si un élément interactif apparaît.
- **C-commit** — Commits : auteur `jejeasterix <jejeasterix@users.noreply.github.com>`, messages en anglais terminés
  par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; jamais `git add -A`, `.`, `commit -a` ; jamais de
  `git stash` nu (pile partagée entre worktrees).
- **C-cli** — CLI (D15 du profil) : si une commande ou un rapport change, mise à jour de `apps/cli`, `FORMAT_LOTS`,
  ses tests et `scripts/essais/cli-essai.mjs`.
- **C-captures** — Captures 2x avant/après dans `docs/design/captures/imports-polices/` (tâche dédiée, outil de capture
  du dépôt : option `--captures` de l'essai Playwright).
- **C-plan** — Ne commite pas `docs/plans/oh1-polices-PLAN.md` ; n'écris jamais `docs/sessions/oh1-polices-etat.md`.

Dossier de chaque commande : `$WT`, le worktree absolu de la tâche donné par l'orchestrateur (à défaut
`/home/adminjd/projets/roomboard-wt/oh1-polices`). Dans un worktree neuf : `cd "$WT" && pnpm install --frozen-lockfile
--prefer-offline`, puis, si `apps/web/src/wasm` ou `apps/web/src/wasm-formats` manquent, `cp -r
/home/adminjd/projets/roomboard-wt/oh1-polices/apps/web/src/wasm /home/adminjd/projets/roomboard-wt/oh1-polices/apps/web/src/wasm-formats "$WT/apps/web/src/"`
(même geste que `scripts/essais/dist-avant.sh`).

Forme du commit, pour toutes les tâches :

```bash
cd "$WT"
git add <chaque fichier, un par un>
git -c user.name=jejeasterix -c user.email=jejeasterix@users.noreply.github.com commit -m "<message anglais>" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

## Review Focus

1. Famille vide, de blancs ou générique CSS (`sans-serif`, `serif`, `monospace`, `system-ui`) lue dans un tableau :
   aucune ligne d'avis, aucune face chargée (S2) — tests T2 (`fontNotices`) et T5 (`want`).
2. Casse et espaces différents (`calibri`, ` Calibri `, `comic sans ms`) : même pile, même face livrée, une seule ligne
   d'avis (D19) — tests T2 et T7 (`boardFaces`).
3. Face livrée qui ne se charge pas (404, fichier abîmé) : aucune nouvelle tentative, aucune époque changée, l'import
   s'ouvre quand même (attente bornée, D14) — tests T5 et T9.
4. Comic Relief demandée en italique (aucun italique publié, H1-8) : une seule face droite chargée, aucune erreur
   (D10) — tests T2 (`shippedFace`) et T5.
5. Plus de trois polices manquantes, et exactement quatre (« Et 1 autre police remplacée. ») (D16, H1-4) — test T7.

Écarts relevés au cadrage, tranchés ici : D10 écrit « 22 fichiers » pour 6 × 4 + 2 faces, soit **26** fichiers ; le
plan en livre 26. DA2 dit « aucun import d'`engine/` vers `core/fonts.ts` », D19 fait appeler `fontStack` par
`text-layout.ts` : le plan suit D19 (`engine/` importe `core/fonts.ts`, l'inverse jamais). Le reste « Et <n> autres
polices remplacées. » prend le singulier pour n = 1 (« Et 1 autre police remplacée. »).

---

<a id="tache-t1"></a>
### Tâche T1 — Polices livrées, provenance et licences

**Objectif :** livrer les 26 fichiers TTF tels que publiés (D8, D10) et leurs 5 licences, la provenance unique
`SOURCES.json` (D9), la section des notices (D7), et les hôtes des licences dans le contrôle hors ligne (D9).

**Fichiers :**
- Créer : `apps/web/public/fonts/carlito/{Carlito-Regular,Carlito-Bold,Carlito-Italic,Carlito-BoldItalic}.ttf`, `OFL.txt`
- Créer : `apps/web/public/fonts/caladea/{Caladea-Regular,Caladea-Bold,Caladea-Italic,Caladea-BoldItalic}.ttf`, `OFL.txt`
- Créer : `apps/web/public/fonts/liberation/{LiberationSans,LiberationSerif,LiberationMono}-{Regular,Bold,Italic,BoldItalic}.ttf`, `OFL.txt`
- Créer : `apps/web/public/fonts/gelasio/{Gelasio-Regular,Gelasio-Bold,Gelasio-Italic,Gelasio-BoldItalic}.ttf`, `OFL.txt`
- Créer : `apps/web/public/fonts/comic-relief/{ComicRelief-Regular,ComicRelief-Bold}.ttf`, `OFL.txt`
- Créer : `apps/web/fonts/SOURCES.json`, `apps/web/src/core/fonts-sources.test.ts`
- Modifier : `THIRD_PARTY_NOTICES.md` (ajout après le paragraphe pdfjs-dist, avant « ## Paquets npm de l'application (C15, objets 3D) »)
- Modifier : `scripts/controle-hors-ligne.mjs:13` (`NON_FETCHED_HOSTS`), `scripts/tests/controle-hors-ligne.test.sh`

**Interfaces :**
- Consomme : rien.
- Produit : les chemins `apps/web/public/fonts/<dir>/<fichier>` exactement comme `SHIPPED_FACES` de T2
  (`carlito/Carlito-Regular.ttf`, …, `comic-relief/ComicRelief-Bold.ttf`) ; `SOURCES.json` au format
  `{ "format": "roomboard-font-sources", "schema": 1, "faces": FontSource[] }`, `FontSource = { family: string; bold:
  boolean; italic: boolean; fichier: string; url: string; version: string; sha256: string; licence: "OFL-1.1"; preuve:
  string; lu_le: string }`, `fichier` relatif à `apps/web/public/fonts/`.
- Réutilise : `apps/web/backgrounds/SOURCES.json` + `apps/web/src/backgrounds/sources.test.ts` — même forme (format,
  schéma, une entrée par fichier, preuve lue, `lu_le`), test qui relit le JSON et `THIRD_PARTY_NOTICES.md`.
- Réutilise : `scripts/controle-hors-ligne.mjs:13` — `NON_FETCHED_HOSTS: Map<string, string>` (entrées ajoutées, avec raison).

**Test et commande bornée :**
`cd "$WT" && pnpm --filter @roomboard/web exec vitest run src/core/fonts-sources.test.ts --reporter=verbose 2>&1 | tail -n 30`
→ `Tests  6 passed (6)`, nom `SOURCES.json : 26 faces` présent.
`cd "$WT" && bash scripts/tests/controle-hors-ligne.test.sh 2>&1 | tail -n 3` → `controle-hors-ligne.test.sh : 32 cas OK`.
À garder vert : `cd "$WT" && node scripts/controle-licences.mjs 2>&1 | tail -n 5` (code 0 ; npm et cargo inchangés).

**Preuve visuelle :** aucune (aucune interface).

**Contraintes (recopiées) :**
- C-dl — Téléchargement des polices : depuis les sources officielles du cadrage (D6), dans un dossier temporaire neuf
  `~/.cache/tmp/oh1-dl/` hors dépôt, licence lue, SHA-256 notée, puis copie des seuls TTF et fichiers de licence dans le
  dépôt. Aucun paquet système, aucune dépendance GPL/LGPL/AGPL.
- C-charge — Charge de la VM : aucune suite complète ; tests ciblés seulement. `scripts/verifier.sh` reste à l'orchestrateur.
- C-seuils — Aucun seuil de test ou de taille changé, aucun test désactivé ou sauté. Rien dans le Wasm.
- C-commit — auteur `jejeasterix <jejeasterix@users.noreply.github.com>`, message anglais terminé par
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; jamais `git add -A`, `.`, `commit -a` ; pas de `git stash` nu.
- C-plan — Ne commite pas le plan ; n'écris pas le fichier d'état.

**Interdits :** retoucher un fichier de police (ni WOFF2, ni sous-ensemble, ni renommage interne) ; prendre les
`LiberationSans-*.ttf` de `pdfjs-dist` (GPL) ; Arial Narrow, Selawik, Wine Tahoma ; lancer un interpréteur depuis un
dossier de téléchargement ; copier autre chose que les TTF et les licences.

**Terminé quand :** 26 TTF + 5 `OFL.txt` sous `apps/web/public/fonts/`, `SOURCES.json` à 26 entrées aux empreintes
vraies, 6 tests verts, 32 cas du contrôle hors ligne verts, notices écrites, commit fait. Rapport : liste des fichiers
avec version et SHA-256, phrase de licence lue par famille, hôtes trouvés dans les licences, nom d'origine des deux
fichiers Comic Relief dans l'archive, ligne `Réutilisation : appelé apps/web/backgrounds/SOURCES.json (patron)` et
`Réutilisation : appelé scripts/controle-hors-ligne.mjs:13` (ou `Réutilisation : écart — <pourquoi>`).

**Étapes :**

- [ ] **1. Écrire le test qui échoue** — `apps/web/src/core/fonts-sources.test.ts` :

```ts
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// OH1 (D7, D9, D30) : fichiers de police livrés, empreintes, licences, provenance unique.
interface FontSource {
  readonly family: string; readonly bold: boolean; readonly italic: boolean; readonly fichier: string; readonly url: string;
  readonly version: string; readonly sha256: string; readonly licence: string; readonly preuve: string; readonly lu_le: string;
}
const FONTS = fileURLToPath(new URL("../../public/fonts/", import.meta.url));
const raw = JSON.parse(readFileSync(new URL("../../fonts/SOURCES.json", import.meta.url), "utf8")) as { format: string; schema: number; faces: FontSource[] };
const NOTICE = readFileSync(new URL("../../../../THIRD_PARTY_NOTICES.md", import.meta.url), "utf8");
const FAMILIES = ["Carlito", "Caladea", "Liberation Sans", "Liberation Serif", "Liberation Mono", "Gelasio", "Comic Relief"];
const DIRS = ["carlito", "caladea", "liberation", "gelasio", "comic-relief"];
const walk = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)).map((f) => `${e.name}/${f}`) : [e.name]));

describe("polices livrées (OH1, D9, D30)", () => {
  it("SOURCES.json : 26 faces, format et schéma, fichiers uniques, 4 faces par famille sauf Comic Relief (2, sans italique)", () => {
    expect([raw.format, raw.schema, raw.faces.length]).toEqual(["roomboard-font-sources", 1, 26]);
    expect(new Set(raw.faces.map((f) => f.fichier)).size).toBe(26);
    expect([...new Set(raw.faces.map((f) => f.family))].sort()).toEqual([...FAMILIES].sort());
    for (const fam of FAMILIES) {
      const styles = raw.faces.filter((f) => f.family === fam).map((f) => `${f.bold}|${f.italic}`).sort();
      expect(styles, fam).toEqual(fam === "Comic Relief" ? ["false|false", "true|false"] : ["false|false", "false|true", "true|false", "true|true"]);
    }
  });
  it("chaque face : fichier présent, SHA-256 égal, licence OFL-1.1, adresse https, version, preuve et date de lecture", () => {
    for (const f of raw.faces) {
      expect(f.fichier, f.fichier).toMatch(/^(carlito|caladea|liberation|gelasio|comic-relief)\/[A-Za-z]+-(Regular|Bold|Italic|BoldItalic)\.ttf$/);
      const path = join(FONTS, f.fichier);
      expect(existsSync(path), f.fichier).toBe(true);
      expect(createHash("sha256").update(readFileSync(path)).digest("hex"), f.fichier).toBe(f.sha256);
      expect(f.licence, f.fichier).toBe("OFL-1.1");
      expect(f.url, f.fichier).toMatch(/^https:\/\//);
      expect(f.version.trim().length, f.fichier).toBeGreaterThan(0);
      expect(f.preuve, f.fichier).toMatch(/Open Font License/i);
      expect(f.lu_le, f.fichier).toMatch(/^2026-\d\d-\d\d$/);
    }
  });
  it("un OFL.txt par dossier, texte de l'OFL 1.1, aucune licence GNU", () => {
    for (const d of DIRS) {
      const t = readFileSync(join(FONTS, d, "OFL.txt"), "utf8");
      expect(t, d).toMatch(/SIL OPEN FONT LICENSE/i);
      expect(t, d).toMatch(/Version 1\.1/);
      expect(t, d).not.toMatch(/GNU (General|Lesser|Affero) Public License/i);
    }
  });
  it("public/fonts ne contient que les 26 TTF de SOURCES.json et les 5 OFL.txt", () => {
    expect(walk(FONTS).sort()).toEqual([...raw.faces.map((f) => f.fichier), ...DIRS.map((d) => `${d}/OFL.txt`)].sort());
  });
  it("taille livrée relevée : moins de 16 Mio au total (garde-fou, aucune police oubliée en double)", () => {
    const total = raw.faces.reduce((s, f) => s + readFileSync(join(FONTS, f.fichier)).byteLength, 0);
    expect(total).toBeLessThan(16 * 1024 * 1024);
  });
  it("THIRD_PARTY_NOTICES : section « Polices livrées (OH1) », SOURCES.json et chaque famille nommés", () => {
    expect(NOTICE).toContain("## Polices livrées (OH1)");
    expect(NOTICE).toContain("apps/web/fonts/SOURCES.json");
    for (const fam of ["Carlito", "Caladea", "Liberation", "Gelasio", "Comic Relief"]) expect(NOTICE, fam).toContain(fam);
  });
});
```

- [ ] **2. Lancer le test** : `cd "$WT" && pnpm --filter @roomboard/web exec vitest run src/core/fonts-sources.test.ts 2>&1 | tail -n 15`
  → ÉCHEC attendu `ENOENT` sur `SOURCES.json`.

- [ ] **3. Télécharger dans un dossier neuf** (aucun interpréteur dans ces dossiers) :

```bash
D=~/.cache/tmp/oh1-dl/t1
test ! -e "$D" || { echo "dossier déjà présent : en choisir un neuf (t1-2)"; exit 1; }
mkdir -p "$D"/liberation "$D"/carlito "$D"/caladea "$D"/gelasio "$D"/comic-relief
# Liberation 2.1.5 (release, D6)
curl -fsSL -o "$D/liberation/liberation-fonts-ttf-2.1.5.tar.gz" https://github.com/liberationfonts/liberation-fonts/files/7261482/liberation-fonts-ttf-2.1.5.tar.gz
tar -tzf "$D/liberation/liberation-fonts-ttf-2.1.5.tar.gz" | grep -E '^/|(^|/)\.\.(/|$)' && { echo "membre hostile"; exit 1; }
mkdir "$D/liberation/x" && tar -xzf "$D/liberation/liberation-fonts-ttf-2.1.5.tar.gz" -C "$D/liberation/x" --no-same-owner --no-same-permissions
ls "$D/liberation/x/liberation-fonts-ttf-2.1.5/"
# Carlito : google/fonts ofl/carlito, commit figé
SHA_CARLITO=$(gh api 'repos/google/fonts/commits?path=ofl/carlito&per_page=1' --jq '.[0].sha'); echo "$SHA_CARLITO"
for s in Regular Bold Italic BoldItalic; do curl -fsSL -o "$D/carlito/Carlito-$s.ttf" "https://raw.githubusercontent.com/google/fonts/$SHA_CARLITO/ofl/carlito/Carlito-$s.ttf"; done
curl -fsSL -o "$D/carlito/OFL.txt" "https://raw.githubusercontent.com/google/fonts/$SHA_CARLITO/ofl/carlito/OFL.txt"
# Caladea : huertatipografica/Caladea fonts/ttf
SHA_CALADEA=$(gh api repos/huertatipografica/Caladea/commits/HEAD --jq .sha); echo "$SHA_CALADEA"
for s in Regular Bold Italic BoldItalic; do curl -fsSL -o "$D/caladea/Caladea-$s.ttf" "https://raw.githubusercontent.com/huertatipografica/Caladea/$SHA_CALADEA/fonts/ttf/Caladea-$s.ttf"; done
curl -fsSL -o "$D/caladea/OFL.txt" "https://raw.githubusercontent.com/huertatipografica/Caladea/$SHA_CALADEA/OFL.txt"
# Gelasio : SorkinType/Gelasio fonts/ttf (Medium et SemiBold non livrées, D10)
SHA_GELASIO=$(gh api repos/SorkinType/Gelasio/commits/HEAD --jq .sha); echo "$SHA_GELASIO"
for s in Regular Bold Italic BoldItalic; do curl -fsSL -o "$D/gelasio/Gelasio-$s.ttf" "https://raw.githubusercontent.com/SorkinType/Gelasio/$SHA_GELASIO/fonts/ttf/Gelasio-$s.ttf"; done
curl -fsSL -o "$D/gelasio/OFL.txt" "https://raw.githubusercontent.com/SorkinType/Gelasio/$SHA_GELASIO/OFL.txt"
# Comic Relief : release v1.300
curl -fsSL -o "$D/comic-relief/Comic-Relief-v1.300.zip" https://github.com/loudifier/Comic-Relief/releases/download/v1.300/Comic-Relief-v1.300.zip
unzip -Z1 "$D/comic-relief/Comic-Relief-v1.300.zip" | grep -E '^/|(^|/)\.\.(/|$)' && { echo "membre hostile"; exit 1; }
mkdir "$D/comic-relief/x" && unzip -q "$D/comic-relief/Comic-Relief-v1.300.zip" -d "$D/comic-relief/x"
find "$D/comic-relief/x" -iname '*.ttf' -o -iname '*ofl*' -o -iname '*licen*'
```

  Si l'archive Comic Relief ne contient pas de licence : `curl -fsSL -o "$D/comic-relief/OFL.txt"
  https://raw.githubusercontent.com/loudifier/Comic-Relief/v1.300/OFL.txt`.

- [ ] **4. Lire chaque licence et chaque fichier** (arrêt si une ligne GNU sort, ou si une famille diffère) :

```bash
for l in "$D"/carlito/OFL.txt "$D"/caladea/OFL.txt "$D"/gelasio/OFL.txt "$D"/liberation/x/liberation-fonts-ttf-2.1.5/LICENSE "$D"/comic-relief/OFL.txt $(find "$D/comic-relief/x" -iname 'ofl*.txt'); do
  echo "== $l"; head -n 12 "$l"; grep -n "Reserved Font Name" "$l"; grep -c "SIL OPEN FONT LICENSE Version 1.1" "$l"; grep -Ein "GNU (General|Lesser|Affero)" "$l"
done
grep -Eoh 'https?://[A-Za-z0-9.-]+' "$D"/*/OFL.txt "$D"/liberation/x/liberation-fonts-ttf-2.1.5/LICENSE $(find "$D/comic-relief/x" -iname 'ofl*.txt') | sort -u
find "$D" -name '*.ttf' -exec fc-scan --format '%{file}|%{family[0]}|%{style[0]}\n' {} \;
```

  Attendu : chaque licence porte `SIL OPEN FONT LICENSE Version 1.1` (compte ≥ 1), aucune ligne GNU ; familles `Carlito`,
  `Caladea`, `Liberation Sans/Serif/Mono`, `Gelasio`, `Comic Relief`. Noter les hôtes sortis (au moins
  `scripts.sil.org` ou `openfontlicense.org`, H2-13).

- [ ] **5. Copier les seuls TTF et licences** :

```bash
F="$WT/apps/web/public/fonts"
mkdir -p "$F/carlito" "$F/caladea" "$F/liberation" "$F/gelasio" "$F/comic-relief"
cp "$D"/carlito/Carlito-{Regular,Bold,Italic,BoldItalic}.ttf "$F/carlito/" && cp "$D/carlito/OFL.txt" "$F/carlito/OFL.txt"
cp "$D"/caladea/Caladea-{Regular,Bold,Italic,BoldItalic}.ttf "$F/caladea/" && cp "$D/caladea/OFL.txt" "$F/caladea/OFL.txt"
cp "$D"/gelasio/Gelasio-{Regular,Bold,Italic,BoldItalic}.ttf "$F/gelasio/" && cp "$D/gelasio/OFL.txt" "$F/gelasio/OFL.txt"
L="$D/liberation/x/liberation-fonts-ttf-2.1.5"
for fam in Sans Serif Mono; do for s in Regular Bold Italic BoldItalic; do cp "$L/Liberation$fam-$s.ttf" "$F/liberation/"; done; done
cp "$L/LICENSE" "$F/liberation/OFL.txt"
# Comic Relief : membres de l'archive copiés sous les noms de la table (octets inchangés) ; noms d'origine notés.
CR=$(find "$D/comic-relief/x" -iname '*.ttf' | grep -vi bold | head -n 1); CB=$(find "$D/comic-relief/x" -iname '*bold*.ttf' | head -n 1); echo "$CR | $CB"
cp "$CR" "$F/comic-relief/ComicRelief-Regular.ttf" && cp "$CB" "$F/comic-relief/ComicRelief-Bold.ttf"
cp "$(find "$D/comic-relief" -maxdepth 3 -iname 'ofl*.txt' | head -n 1)" "$F/comic-relief/OFL.txt"
find "$F" -type f | sort && du -sb "$F"
```

- [ ] **6. Écrire `SOURCES.json` par un script hors des dossiers de téléchargement** — `~/.cache/tmp/oh1-t1-scripts/sources.mjs` :

```js
// Écrit apps/web/fonts/SOURCES.json (OH1, D9) depuis les fichiers copiés : empreintes calculées, phrase de licence lue.
// Usage : node sources.mjs <WT> <SHA_CARLITO> <SHA_CALADEA> <SHA_GELASIO> <membre Regular Comic Relief> <membre Bold Comic Relief>
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
const [WT, carlito, caladea, gelasio, comicR, comicB] = process.argv.slice(2);
const F = `${WT}/apps/web/public/fonts`;
const LU = new Date().toISOString().slice(0, 10);
const STYLES = [["Regular", false, false], ["Bold", true, false], ["Italic", false, true], ["BoldItalic", true, true]];
const proof = (dir, extra) => {
  const lines = readFileSync(`${F}/${dir}/OFL.txt`, "utf8").split(/\r?\n/).map((l) => l.trim());
  const lic = lines.find((l) => /licensed under the SIL Open Font License/i.test(l)) ?? lines.find((l) => /SIL OPEN FONT LICENSE Version 1\.1/i.test(l));
  if (lic === undefined) throw new Error(`${dir} : phrase de licence introuvable`);
  const rfn = lines.filter((l) => /Reserved Font Name/i.test(l)).map((l) => `« ${l} »`);
  return [`${dir}/OFL.txt : « ${lic} »`, ...rfn, extra].filter(Boolean).join(" ; ");
};
const sha = (f) => createHash("sha256").update(readFileSync(`${F}/${f}`)).digest("hex");
const faces = [];
const add = (family, fichier, bold, italic, url, version, extra) => faces.push({ family, bold, italic, fichier, url, version, sha256: sha(fichier), licence: "OFL-1.1", preuve: proof(fichier.split("/")[0], extra), lu_le: LU });
for (const [s, b, i] of STYLES) {
  add("Carlito", `carlito/Carlito-${s}.ttf`, b, i, `https://raw.githubusercontent.com/google/fonts/${carlito}/ofl/carlito/Carlito-${s}.ttf`, `git:${carlito.slice(0, 7)}`);
  add("Caladea", `caladea/Caladea-${s}.ttf`, b, i, `https://raw.githubusercontent.com/huertatipografica/Caladea/${caladea}/fonts/ttf/Caladea-${s}.ttf`, `git:${caladea.slice(0, 7)}`);
  for (const fam of ["Sans", "Serif", "Mono"]) add(`Liberation ${fam}`, `liberation/Liberation${fam}-${s}.ttf`, b, i, "https://github.com/liberationfonts/liberation-fonts/files/7261482/liberation-fonts-ttf-2.1.5.tar.gz", "2.1.5", `membre liberation-fonts-ttf-2.1.5/Liberation${fam}-${s}.ttf de l'archive`);
  add("Gelasio", `gelasio/Gelasio-${s}.ttf`, b, i, `https://raw.githubusercontent.com/SorkinType/Gelasio/${gelasio}/fonts/ttf/Gelasio-${s}.ttf`, `git:${gelasio.slice(0, 7)}`);
}
const zip = "https://github.com/loudifier/Comic-Relief/releases/download/v1.300/Comic-Relief-v1.300.zip";
add("Comic Relief", "comic-relief/ComicRelief-Regular.ttf", false, false, zip, "1.300", `membre ${comicR} de l'archive`);
add("Comic Relief", "comic-relief/ComicRelief-Bold.ttf", true, false, zip, "1.300", `membre ${comicB} de l'archive`);
faces.sort((a, b) => a.fichier.localeCompare(b.fichier));
writeFileSync(`${WT}/apps/web/fonts/SOURCES.json`, `${JSON.stringify({ format: "roomboard-font-sources", schema: 1, faces }, null, 2)}\n`);
console.log(`SOURCES.json : ${faces.length} faces`);
```

  Lancer : `mkdir -p "$WT/apps/web/fonts" && node ~/.cache/tmp/oh1-t1-scripts/sources.mjs "$WT" "$SHA_CARLITO" "$SHA_CALADEA" "$SHA_GELASIO" "${CR#$D/comic-relief/x/}" "${CB#$D/comic-relief/x/}"`
  → `SOURCES.json : 26 faces`.

- [ ] **7. Notices** — dans `THIRD_PARTY_NOTICES.md`, après le paragraphe qui finit par « … reste à décider. » et
  avant « ## Paquets npm de l'application (C15, objets 3D) », insérer :

```markdown
## Polices livrées (OH1)

Polices libres de même largeur que des polices de Windows, copiées telles que publiées (fichiers TTF non retouchés) dans
`apps/web/public/fonts/<famille>/`, chacune avec le texte de sa licence (`OFL.txt`) à côté. Provenance de chaque
fichier (adresse, version, empreinte SHA-256, phrase de licence lue) : `apps/web/fonts/SOURCES.json`.

| famille | remplace | version | licence | source |
|---|---|---|---|---|
| Carlito | Calibri | google/fonts `ofl/carlito` | OFL-1.1 | https://github.com/google/fonts/tree/main/ofl/carlito |
| Caladea | Cambria | huertatipografica/Caladea | OFL-1.1 | https://github.com/huertatipografica/Caladea |
| Liberation Sans, Liberation Serif, Liberation Mono | Arial et Helvetica, Times New Roman et Times, Courier New et Courier | 2.1.5 | OFL-1.1 (Reserved Font Name Liberation) | https://github.com/liberationfonts/liberation-fonts |
| Gelasio | Georgia | SorkinType/Gelasio | OFL-1.1 | https://github.com/SorkinType/Gelasio |
| Comic Relief | Comic Sans MS | 1.300 | OFL-1.1 | https://github.com/loudifier/Comic-Relief |

Elles servent au dessin du texte dans la page et à la conversion des fichiers Office par LibreOffice (profil jetable).
Les polices Liberation 1.07.4 de `pdfjs-dist` (GPL-2.0 avec exception de police) restent réservées à pdf.js et à
l'export PDF.
```

- [ ] **8. Contrôle hors ligne** — dans `scripts/controle-hors-ligne.mjs`, à la fin de `NON_FETCHED_HOSTS`, une entrée
  par hôte relevé à l'étape 4 ; au moins :

```js
  ["scripts.sil.org", "adresse de la licence SIL OFL citée dans les OFL.txt des polices livrées (OH1, D9), jamais chargée"],
  ["openfontlicense.org", "adresse de la licence SIL OFL citée dans les OFL.txt des polices livrées (OH1, D9), jamais chargée"],
```

  Tout autre hôte relevé (H2-13) reçoit sa ligne au même modèle, raison écrite. Dans
  `scripts/tests/controle-hors-ligne.test.sh`, juste avant la ligne `node "$script" "$tmp/propre"
  "$racine/apps/desktop/src-tauri/tauri.conf.json" …` (cas 23), insérer :

```bash
# 31. OH1 (D9) : OFL.txt d'une police livrée (hôtes de la licence cités, jamais chargés) → 0.
mkdir -p "$tmp/polices/fonts/carlito" && cp -r "$tmp/propre/." "$tmp/polices/"
printf 'This Font Software is licensed under the SIL Open Font License, Version 1.1.\nhttps://openfontlicense.org\nhttp://scripts.sil.org/OFL\n' > "$tmp/polices/fonts/carlito/OFL.txt"
node "$script" "$tmp/polices" "$tmp/bonne.json" > "$tmp/out" 2>&1 || echec "cas 31 : OFL.txt des polices refusé ($(cat "$tmp/out"))"
cas=$((cas + 1))
# 32. OH1 (D9) : les vraies licences de apps/web/public/fonts dans un faux dist → 0.
mkdir -p "$tmp/polices-vraies" && cp -r "$tmp/propre/." "$tmp/polices-vraies/" && cp -r "$racine/apps/web/public/fonts" "$tmp/polices-vraies/fonts"
node "$script" "$tmp/polices-vraies" "$tmp/bonne.json" > "$tmp/out" 2>&1 || echec "cas 32 : licences livrées refusées ($(cat "$tmp/out"))"
cas=$((cas + 1))
```

- [ ] **9. Lancer les preuves** : les deux commandes de « Test et commande bornée » et `node scripts/controle-licences.mjs`.
  Attendu : `Tests  6 passed (6)`, `controle-hors-ligne.test.sh : 32 cas OK`, code 0.

- [ ] **10. Commit** — fichiers un par un (26 TTF, 5 `OFL.txt`, `apps/web/fonts/SOURCES.json`,
  `apps/web/src/core/fonts-sources.test.ts`, `THIRD_PARTY_NOTICES.md`, `scripts/controle-hors-ligne.mjs`,
  `scripts/tests/controle-hors-ligne.test.sh`) : `git add "$F"/carlito/Carlito-Regular.ttf` … ; message
  `feat(fonts): ship same-width OFL fonts with sources and licences (OH1 T1)`.

---

<a id="tache-t2"></a>
### Tâche T2 — Table des faces et pile CSS unique

**Objectif :** une seule fonction donne la famille CSS (D2, D19) : `fontStack(famille, repli)` dans `core/fonts.ts`,
appelée par `textFont` (mesure, dessin, zone d'édition) et par `rich-dom.ts` ; la table des faces livrées
(`SHIPPED_FACES`, D10), `isShipped`, `shippedFace`, et les lignes d'avis `fontNotices` (D15) ; équivalents Comic Sans MS
→ Comic Relief et Georgia → Gelasio (D5).

**Patron à ne pas reprendre :** la pile recopiée de `apps/web/src/app/rich-dom.ts:43` (`"<police>", Atkinson…` sans le
repli Georgia/Courier) et la table locale `GENERIC_FALLBACK` de `apps/web/src/engine/text-layout.ts:24-31` : deux chemins
qui divergent dès qu'une équivalence change. **Chemin de référence :** `apps/web/src/core/fonts.ts:24-35`
(`FONT_EQUIVALENTS`) et `:73-78` (`pickFont`) : une table unique, des fonctions pures qui la lisent. Après la tâche,
`grep -n "GENERIC_FALLBACK\|Atkinson" apps/web/src/app/rich-dom.ts apps/web/src/engine/text-layout.ts` ne montre que la
constante `TEXT_FONT_FAMILY`.

**Fichiers :**
- Modifier : `apps/web/src/core/fonts.ts` (ajouts : entrées de `KNOWN` et `FONT_EQUIVALENTS`, nouveau code en fin de fichier ; existant inchangé)
- Modifier : `apps/web/src/core/fonts.test.ts` (ajouts ; cas d'OG99 inchangés)
- Modifier : `apps/web/src/engine/text-layout.ts:24-31` seulement
- Modifier : `apps/web/src/engine/text-layout.test.ts:95`, `:203-204`
- Modifier : `apps/web/src/app/rich-dom.ts:43` (et son import)
- Modifier : `apps/web/src/app/text-editor.test.ts:554`

**Interfaces :**
- Consomme : rien (T1 n'est pas lu ici : les noms de fichiers sont fixés par ce plan).
- Produit (dans `apps/web/src/core/fonts.ts`) :
  - `export interface FaceKey { readonly family: string; readonly bold: boolean; readonly italic: boolean }`
  - `export interface ShippedFace { readonly family: string; readonly bold: boolean; readonly italic: boolean; readonly file: string }`
  - `export const SHIPPED_FACES: readonly ShippedFace[]` (26 entrées, `file` relatif à `fonts/`)
  - `export function isShipped(family: string): boolean`
  - `export function shippedFace(face: FaceKey): ShippedFace | null`
  - `export function fontStack(family: string, fallback: string): string`
  - `export function fontNotices(families: readonly string[], available: (f: string) => boolean): string[]`
- Réutilise : `apps/web/src/core/fonts.ts:25`, `:81` — `FONT_EQUIVALENTS: ReadonlyMap<string, readonly string[]>`,
  `fontReplacedMessage(from: string, to: string | null, same: boolean): string`.
- Réutilise (étendre) : `apps/web/src/core/fonts.ts` — ajouts `SHIPPED_FACES`, `isShipped`, `shippedFace`, `fontStack`, `FaceKey`.
- Réutilise (étendre) : `apps/web/src/core/fonts.ts` — ajout `fontNotices(families, available)` qui appelle `fontReplacedMessage`.
- Réutilise (étendre) : `apps/web/src/engine/text-layout.ts:28` — `textFont(size, face)` appelle `fontStack(face.font, TEXT_FONT_FAMILY)`.
- Réutilise : `apps/web/src/app/rich-dom.ts:43` — remplace sa pile par `fontStack(face.font, TEXT_FONT_FAMILY)`.

**Test et commande bornée :**
`cd "$WT" && pnpm --filter @roomboard/web exec vitest run src/core/fonts.test.ts src/engine/text-layout.test.ts src/app/text-editor.test.ts src/app/rich-dom.test.ts --reporter=verbose 2>&1 | tail -n 40`
→ `Test Files  4 passed (4)` ; dans la liste : `fontStack`, `shippedFace`, `fontNotices`, `SHIPPED_FACES`.
À garder verts (zone touchée) : `src/engine/render/canvas2d.test.ts`, `src/vocabulaire.test.ts` :
`cd "$WT" && pnpm --filter @roomboard/web exec vitest run src/engine/render/canvas2d.test.ts src/vocabulaire.test.ts 2>&1 | tail -n 8` → `Test Files  2 passed (2)`.
Types : `cd "$WT" && nice -n 19 pnpm --filter @roomboard/web exec tsc --noEmit 2>&1 | tail -n 20` → aucune sortie.

**Preuve visuelle :** aucune (vue par l'essai de T10).

**Contraintes (recopiées) :**
- C-zones — Ne touche pas la mise en lignes du texte (`layoutRich`, OG91) ; `text-layout.ts` ne change qu'aux lignes
  24-31 (famille) ; ne réécris pas les fichiers d'OG99 au-delà de ce que le cadrage décide (dans `core/fonts.ts` :
  ajouts seulement, D4).
- C-texte — libellés mot pour mot (« Police Calibri absente : remplacée par Carlito, de même largeur. ») ; aucun mot
  interdit à l'écran ; l'essai du vocabulaire reste vert.
- C-seuils — Aucun seuil changé, aucun test désactivé ou sauté (les attendus de `text-layout.test.ts:95`, `:203-204`,
  `text-editor.test.ts:554` suivent la pile neuve, sans assouplir l'égalité). Rien dans le Wasm.
- C-charge — tests ciblés seulement ; `verifier.sh` à l'orchestrateur.
- C-commit — auteur jejeasterix, message anglais + `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; fichiers un par un ; pas de `git stash` nu.

**Interdits :** modifier `pickFont`, `fontReplacedMessage`, `pdfFontFamily`, `FONT_REPLACEMENTS` ou un test d'OG99 ;
importer quoi que ce soit d'`engine/` dans `core/fonts.ts` ; toucher `layoutRich`, `measureWith`, `measureOrFallback`.

**Terminé quand :** 4 fichiers de test verts, `tsc` muet, `GENERIC_FALLBACK` disparu, `rich-dom.ts` sans pile écrite à
la main, commit fait. Rapport : lignes `Réutilisation : appelé apps/web/src/core/fonts.ts:25` (FONT_EQUIVALENTS,
fontReplacedMessage), `… text-layout.ts:28`, `… rich-dom.ts:43`, ou `Réutilisation : écart — <pourquoi>`.

**Étapes :**

- [ ] **1. Écrire les tests qui échouent** — ajouter à `apps/web/src/core/fonts.test.ts` (import complété :
  `import { FONT_EQUIVALENTS, FONT_REPLACEMENTS, fontNotices, fontReplacedMessage, fontStack, genreOfGeneric, isShipped, pdfFontFamily, pickFont, SHIPPED_FACES, shippedFace } from "./fonts";`) :

```ts
const F = '"Atkinson Hyperlegible", system-ui, sans-serif';

describe("faces livrées et pile CSS (OH1, D5, D10, D19)", () => {
  it("SHIPPED_FACES : 26 faces, 7 familles, fichiers uniques sous carlito, caladea, liberation, gelasio, comic-relief", () => {
    expect(SHIPPED_FACES).toHaveLength(26);
    expect(new Set(SHIPPED_FACES.map((f) => f.file)).size).toBe(26);
    expect([...new Set(SHIPPED_FACES.map((f) => f.family))]).toEqual(["Carlito", "Caladea", "Liberation Sans", "Liberation Serif", "Liberation Mono", "Gelasio", "Comic Relief"]);
    expect(SHIPPED_FACES.filter((f) => f.family === "Comic Relief").map((f) => [f.bold, f.italic, f.file])).toEqual([[false, false, "comic-relief/ComicRelief-Regular.ttf"], [true, false, "comic-relief/ComicRelief-Bold.ttf"]]);
    expect(SHIPPED_FACES.find((f) => f.family === "Liberation Mono" && f.bold && f.italic)?.file).toBe("liberation/LiberationMono-BoldItalic.ttf");
  });
  it("équivalents ajoutés (D5) : Comic Sans MS → Comic Relief, Georgia → Gelasio ; table d'OG99 intacte", () => {
    expect(FONT_EQUIVALENTS.get("Comic Sans MS")).toEqual(["Comic Relief"]);
    expect(FONT_EQUIVALENTS.get("Georgia")).toEqual(["Gelasio"]);
    expect(FONT_EQUIVALENTS.get("Calibri")).toEqual(["Carlito"]);
    expect(pdfFontFamily("ComicRelief-Bold")).toEqual({ family: "Comic Relief", genre: "sans" });
    expect(pdfFontFamily("Gelasio-Italic")).toEqual({ family: "Gelasio", genre: "serif" });
  });
  it("fontStack : une ligne par équivalence, le repli de l'appelant, générique de Georgia et Courier New", () => {
    expect(fontStack("Calibri", F)).toBe(`"Calibri", "Carlito", ${F}`);
    expect(fontStack("Cambria", F)).toBe(`"Cambria", "Caladea", ${F}`);
    expect(fontStack("Arial", F)).toBe(`"Arial", "Liberation Sans", "Arimo", ${F}`);
    expect(fontStack("Helvetica", F)).toBe(`"Helvetica", "Liberation Sans", "Arimo", ${F}`);
    expect(fontStack("Times New Roman", F)).toBe(`"Times New Roman", "Liberation Serif", "Tinos", ${F}`);
    expect(fontStack("Times", F)).toBe(`"Times", "Liberation Serif", "Tinos", ${F}`);
    expect(fontStack("Courier New", F)).toBe('"Courier New", "Liberation Mono", "Cousine", monospace');
    expect(fontStack("Courier", F)).toBe(`"Courier", "Liberation Mono", "Cousine", ${F}`);
    expect(fontStack("Comic Sans MS", F)).toBe(`"Comic Sans MS", "Comic Relief", ${F}`);
    expect(fontStack("Georgia", F)).toBe('"Georgia", "Gelasio", serif');
    expect(fontStack("Arial Narrow", F)).toBe(`"Arial Narrow", "Liberation Sans Narrow", ${F}`);
    expect(fontStack("Carlito", F)).toBe(`"Carlito", ${F}`);
    expect(fontStack("Myriad Pro", F)).toBe(`"Myriad Pro", ${F}`);
  });
  it("fontStack : clé sans casse ni espaces, guillemets et barres retirés, nom vide → repli seul (Review Focus 1, 2)", () => {
    expect(fontStack(" calibri ", F)).toBe(`"calibri", "Carlito", ${F}`);
    expect(fontStack("comic sans ms", F)).toBe(`"comic sans ms", "Comic Relief", ${F}`);
    expect(fontStack('"Bad\\Name"', F)).toBe(`"BadName", ${F}`);
    expect(fontStack("   ", F)).toBe(F);
  });
  it("isShipped et shippedFace : face exacte, italique absent → droite (H1-8), famille ou équivalent, sinon null", () => {
    expect([isShipped("Carlito"), isShipped("carlito"), isShipped("Liberation Sans"), isShipped("Calibri"), isShipped("Liberation Sans Narrow"), isShipped("")]).toEqual([true, true, true, false, false, false]);
    expect(shippedFace({ family: "Calibri", bold: false, italic: false })).toEqual({ family: "Carlito", bold: false, italic: false, file: "carlito/Carlito-Regular.ttf" });
    expect(shippedFace({ family: "Calibri", bold: true, italic: true })?.file).toBe("carlito/Carlito-BoldItalic.ttf");
    expect(shippedFace({ family: "Cambria", bold: true, italic: false })?.file).toBe("caladea/Caladea-Bold.ttf");
    expect(shippedFace({ family: "helvetica", bold: false, italic: false })?.file).toBe("liberation/LiberationSans-Regular.ttf");
    expect(shippedFace({ family: "Times New Roman", bold: false, italic: true })?.file).toBe("liberation/LiberationSerif-Italic.ttf");
    expect(shippedFace({ family: "Courier New", bold: true, italic: false })?.file).toBe("liberation/LiberationMono-Bold.ttf");
    expect(shippedFace({ family: "Georgia", bold: false, italic: true })?.file).toBe("gelasio/Gelasio-Italic.ttf");
    expect(shippedFace({ family: "Comic Sans MS", bold: false, italic: true })?.file).toBe("comic-relief/ComicRelief-Regular.ttf");
    expect(shippedFace({ family: "Comic Sans MS", bold: true, italic: true })?.file).toBe("comic-relief/ComicRelief-Bold.ttf");
    expect(shippedFace({ family: "Carlito", bold: true, italic: false })?.file).toBe("carlito/Carlito-Bold.ttf");
    for (const family of ["Arial Narrow", "Verdana", "Myriad Pro", "", "sans-serif"]) expect(shippedFace({ family, bold: false, italic: false }), family).toBeNull();
  });
  it("fontNotices : une ligne par famille non disponible, équivalent disponible ou police par défaut ; doublons, génériques et vides ignorés", () => {
    const shipped = (f: string): boolean => isShipped(f);
    expect(fontNotices(["Comic Sans MS", "Calibri", "Times New Roman", "Arial", "Cambria", "Georgia", "Courier New"], shipped)).toEqual([
      "Police Comic Sans MS absente : remplacée par Comic Relief, de même largeur.",
      "Police Calibri absente : remplacée par Carlito, de même largeur.",
      "Police Times New Roman absente : remplacée par Liberation Serif, de même largeur.",
      "Police Arial absente : remplacée par Liberation Sans, de même largeur.",
      "Police Cambria absente : remplacée par Caladea, de même largeur.",
      "Police Georgia absente : remplacée par Gelasio, de même largeur.",
      "Police Courier New absente : remplacée par Liberation Mono, de même largeur.",
    ]);
    expect(fontNotices(["Arial", "Calibri"], (f) => f === "Arial" || shipped(f))).toEqual(["Police Calibri absente : remplacée par Carlito, de même largeur."]);
    expect(fontNotices(["Blackadder ITC"], shipped)).toEqual(["Police Blackadder ITC absente : remplacée par la police par défaut."]);
    expect(fontNotices(["Arial Narrow"], (f) => f === "Liberation Sans Narrow")).toEqual(["Police Arial Narrow absente : remplacée par Liberation Sans Narrow, de même largeur."]);
    expect(fontNotices(["Calibri", "calibri", " Calibri "], shipped)).toEqual(["Police Calibri absente : remplacée par Carlito, de même largeur."]);
    expect(fontNotices(["sans-serif", "serif", "monospace", "cursive", "system-ui", "", "   ", "Carlito"], shipped)).toEqual([]);
  });
});
```

  Dans `apps/web/src/engine/text-layout.test.ts`, remplacer les trois attendus :

```ts
    expect(textFont(48, { bold: true, italic: true, font: "Comic Sans MS" })).toBe('italic bold 48px "Comic Sans MS", "Comic Relief", "Atkinson Hyperlegible", system-ui, sans-serif');
```
```ts
    expect(textFont(24, { font: "Georgia" })).toBe('24px "Georgia", "Gelasio", serif');
    expect(textFont(24, { font: "Courier New" })).toBe('24px "Courier New", "Liberation Mono", "Cousine", monospace');
```

  Dans `apps/web/src/app/text-editor.test.ts:554`, remplacer la ligne par :

```ts
    expect(zone.style.fontFamily.replace(/"/g, "")).toBe("Georgia, Gelasio, serif");
```

- [ ] **2. Lancer** : la commande de « Test et commande bornée » → ÉCHEC attendu (`fontStack is not a function`,
  attendus de `textFont` différents).

- [ ] **3. Implémenter dans `apps/web/src/core/fonts.ts`** — dans `KNOWN`, ajouter `["Comic Relief", "sans"]` après
  `["Comic Sans MS", "sans"]` et `["Gelasio", "serif"]` après `["Georgia", "serif"]` ; dans `FONT_EQUIVALENTS`, ajouter
  après `["Arial Narrow", ["Liberation Sans Narrow"]],` :

```ts
  ["Comic Sans MS", ["Comic Relief"]],
  ["Georgia", ["Gelasio"]],
```

  Puis, en fin de fichier :

```ts
// ---- OH1 : polices livrées de même largeur (cadrage oh1-polices, D4, D5, D10, D12, D15, D19) ----

/** OH1 (D11) : face demandée par le dessin. */
export interface FaceKey {
  readonly family: string;
  readonly bold: boolean;
  readonly italic: boolean;
}
/** OH1 (D10) : face livrée ; `file` sous `fonts/` de l'application (`apps/web/public/fonts/`, provenance `SOURCES.json`). */
export interface ShippedFace {
  readonly family: string;
  readonly bold: boolean;
  readonly italic: boolean;
  readonly file: string;
}

const four = (family: string, dir: string, stem: string): ShippedFace[] => [
  { family, bold: false, italic: false, file: `${dir}/${stem}-Regular.ttf` },
  { family, bold: true, italic: false, file: `${dir}/${stem}-Bold.ttf` },
  { family, bold: false, italic: true, file: `${dir}/${stem}-Italic.ttf` },
  { family, bold: true, italic: true, file: `${dir}/${stem}-BoldItalic.ttf` },
];

/** OH1 (D10) : 4 faces par famille, 2 pour Comic Relief (aucun italique publié) : 26 fichiers. */
export const SHIPPED_FACES: readonly ShippedFace[] = Object.freeze([
  ...four("Carlito", "carlito", "Carlito"),
  ...four("Caladea", "caladea", "Caladea"),
  ...four("Liberation Sans", "liberation", "LiberationSans"),
  ...four("Liberation Serif", "liberation", "LiberationSerif"),
  ...four("Liberation Mono", "liberation", "LiberationMono"),
  ...four("Gelasio", "gelasio", "Gelasio"),
  { family: "Comic Relief", bold: false, italic: false, file: "comic-relief/ComicRelief-Regular.ttf" },
  { family: "Comic Relief", bold: true, italic: false, file: "comic-relief/ComicRelief-Bold.ttf" },
]);

/** Nom tel que la pile l'écrit : guillemets et barres retirés, blancs du bord retirés. */
const cleanFamily = (family: string): string => family.replace(/["\\]/g, "").trim();
const EQUIVALENTS_BY_KEY: ReadonlyMap<string, readonly string[]> = new Map([...FONT_EQUIVALENTS].map(([k, v]) => [compact(k), v]));
const SHIPPED_BY_KEY: ReadonlyMap<string, readonly ShippedFace[]> = (() => {
  const m = new Map<string, ShippedFace[]>();
  for (const f of SHIPPED_FACES) {
    const k = compact(f.family);
    m.set(k, [...(m.get(k) ?? []), f]);
  }
  return m;
})();
/** D19 (règle d'OG11) : générique qui remplace le repli de l'appelant. */
const STACK_GENERIC: ReadonlyMap<string, string> = new Map([["georgia", "serif"], ["couriernew", "monospace"]]);
/** Review Focus 1 : familles génériques CSS, toujours disponibles : jamais d'avis ni de face livrée. */
const CSS_GENERICS: ReadonlySet<string> = new Set(["serif", "sansserif", "monospace", "cursive", "fantasy", "systemui", "uisansserif", "uiserif", "uimonospace", "uirounded", "math", "emoji", "fangsong"]);

/** D12 : la famille est elle-même livrée (`Carlito` oui, `Calibri` non). */
export function isShipped(family: string): boolean {
  return SHIPPED_BY_KEY.has(compact(cleanFamily(family)));
}

/** D19 : `"<famille>", <équivalents de la table dans l'ordre>, <repli>` ; Georgia et Courier New : leur générique au lieu
 *  du repli ; nom vide : le repli seul. Le repli vient de l'appelant (`TEXT_FONT_FAMILY`) : aucun import d'`engine/`. */
export function fontStack(family: string, fallback: string): string {
  const name = cleanFamily(family);
  if (name === "") return fallback;
  const key = compact(name);
  const tail = STACK_GENERIC.get(key) ?? fallback;
  return [`"${name}"`, ...(EQUIVALENTS_BY_KEY.get(key) ?? []).map((e) => `"${e}"`), tail].join(", ");
}

/** D10, D11 : face livrée qui sert `face` : sa famille si elle est livrée, sinon le premier équivalent livré ; graisse et
 *  style exacts, sinon même graisse droite (Comic Relief, H1-8), sinon la face normale ; aucune : null. */
export function shippedFace(face: FaceKey): ShippedFace | null {
  const key = compact(cleanFamily(face.family));
  if (key === "" || CSS_GENERICS.has(key)) return null;
  let faces = SHIPPED_BY_KEY.get(key);
  for (const e of faces === undefined ? (EQUIVALENTS_BY_KEY.get(key) ?? []) : []) {
    faces = SHIPPED_BY_KEY.get(compact(e));
    if (faces !== undefined) break;
  }
  if (faces === undefined) return null;
  const found = faces;
  const pick = (bold: boolean, italic: boolean): ShippedFace | undefined => found.find((f) => f.bold === bold && f.italic === italic);
  return pick(face.bold, face.italic) ?? pick(face.bold, false) ?? pick(false, false) ?? null;
}

/** D15 : une ligne par famille non disponible (premier nom écrit gardé ; doublons sans casse ni espaces, génériques et
 *  vides ignorés) ; premier équivalent disponible → « … de même largeur. », aucun → « … la police par défaut. ». */
export function fontNotices(families: readonly string[], available: (f: string) => boolean): string[] {
  const seen = new Set<string>();
  const lines: string[] = [];
  for (const raw of families) {
    const name = cleanFamily(raw);
    const key = compact(name);
    if (key === "" || seen.has(key) || CSS_GENERICS.has(key)) continue;
    seen.add(key);
    if (available(name)) continue;
    const to = (EQUIVALENTS_BY_KEY.get(key) ?? []).find((f) => available(f)) ?? null;
    lines.push(fontReplacedMessage(name, to, to !== null));
  }
  return lines;
}
```

- [ ] **4. Brancher les deux appelants** — `apps/web/src/engine/text-layout.ts` : ajouter
  `import { fontStack } from "../core/fonts";` aux imports, supprimer `GENERIC_FALLBACK` et son commentaire (l. 23-24),
  et écrire `textFont` ainsi (commentaire mis à jour) :

```ts
/** `[italic ][bold ]<taille>px <famille>` ; une police nommée passe par la pile unique `fontStack` (OH1, D19) : nom,
 *  équivalents de même largeur, puis Atkinson (ou le générique de Georgia et Courier New) ; sans police : inchangé. */
export const textFont = (size: number, face?: Face): string => {
  const f = face?.font;
  const family = f ? fontStack(f, TEXT_FONT_FAMILY) : TEXT_FONT_FAMILY;
  return `${face?.italic ? "italic " : ""}${face?.bold ? "bold " : ""}${size}px ${family}`;
};
```

  `apps/web/src/app/rich-dom.ts:43` : `if (face?.font !== undefined) el.style.fontFamily = fontStack(face.font, TEXT_FONT_FAMILY);`
  et `import { fontStack } from "../core/fonts";`.

- [ ] **5. Lancer** les commandes de « Test et commande bornée » (tests, verts à garder, `tsc`) → tout vert, `tsc` muet.

- [ ] **6. Commit** — `apps/web/src/core/fonts.ts`, `apps/web/src/core/fonts.test.ts`, `apps/web/src/engine/text-layout.ts`,
  `apps/web/src/engine/text-layout.test.ts`, `apps/web/src/app/rich-dom.ts`, `apps/web/src/app/text-editor.test.ts` ;
  message `feat(fonts): shipped faces table and a single CSS font stack (OH1 T2)`.

---

<a id="tache-t3"></a>
### Tâche T3 — Lecteur TTF et contrôle croisé des faces

**Objectif :** un lecteur minimal des fichiers TrueType en JS, sans dépendance (D39), et le contrôle croisé de D30 :
`SHIPPED_FACES` égale la projection de `SOURCES.json`, et la famille lue dans la table `name` (ID 1) de chaque fichier
égale `family`.

**Fichiers :**
- Créer : `scripts/essais/fabriques/ttf.mjs`, `scripts/essais/fabriques/ttf.d.mts`, `apps/web/src/platform/fabrique-ttf.test.ts`
- Modifier : `apps/web/src/core/fonts-sources.test.ts` (ajout d'un `describe`)

**Interfaces :**
- Consomme : T1 — `apps/web/fonts/SOURCES.json` (`faces[].family`, `bold`, `italic`, `fichier`) et les fichiers sous
  `apps/web/public/fonts/` ; T2 — `SHIPPED_FACES: readonly ShippedFace[]` de `apps/web/src/core/fonts.ts`.
- Produit : `ttfFace(bytes: Uint8Array): TtfFace`, `TtfFace = { readonly family: string; readonly unitsPerEm: number;
  readonly bold: boolean; readonly italic: boolean; glyph(codePoint: number): number; advance(codePoint: number): number }`
  (avance en unités de la police) — lu par T10 et T12.
- Réutilise : aucun module existant (cadrage : `fontkit` absent, `read-fonts` en Rust seulement) — nouveau
  `scripts/essais/fabriques/ttf.mjs` : `ttfFace(bytes: Uint8Array): { family: string; unitsPerEm: number; advance(codePoint: number): number }` (plus `bold`, `italic`, `glyph`).

**Test et commande bornée :**
`cd "$WT" && pnpm --filter @roomboard/web exec vitest run src/platform/fabrique-ttf.test.ts src/core/fonts-sources.test.ts --reporter=verbose 2>&1 | tail -n 30`
→ `Tests  10 passed (10)` ; noms `ttfFace` et `SHIPPED_FACES de core/fonts.ts` présents.

**Preuve visuelle :** aucune.

**Contraintes (recopiées) :**
- C-dl — aucune dépendance neuve (ni paquet npm ni système), aucune licence GPL/LGPL/AGPL.
- C-seuils — aucun seuil changé, aucun test sauté.
- C-charge — tests ciblés seulement.
- C-commit — auteur jejeasterix, message anglais + `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; fichiers un par un.

**Interdits :** ajouter `fontkit` ou toute dépendance ; retirer l'assertion `bold`/`italic` si un fichier publié ne
porte pas le bit `macStyle` (le rapporter en `écart`, l'orchestrateur tranche) ; toucher les tests de T1.

**Terminé quand :** 10 tests verts, commit fait. Rapport : ligne `Réutilisation : écart — aucun lecteur TTF en JS dans
le dépôt (cadrage D39), module neuf` ; les familles lues pour les 26 fichiers.

**Étapes :**

- [ ] **1. Écrire les tests qui échouent** — `apps/web/src/platform/fabrique-ttf.test.ts` :

```ts
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ttfFace } from "../../../../scripts/essais/fabriques/ttf.mjs";

const LIB = new Uint8Array(readFileSync(new URL("../../../../crates/roomboard-formats/tests/fixtures/LiberationSans-Regular.ttf", import.meta.url)));

describe("lecteur TTF (OH1, D39)", () => {
  it("ttfFace : famille (name ID 1), unités par em, style, avances de hmtx par cmap format 4", () => {
    const f = ttfFace(LIB);
    expect([f.family, f.unitsPerEm, f.bold, f.italic]).toEqual(["Liberation Sans", 2048, false, false]);
    expect(["A", " ", "i", "m", "é", "€"].map((c) => f.advance(c.codePointAt(0)!))).toEqual([1366, 569, 455, 1706, 1139, 1139]);
  });
  it("ttfFace : point de code absent ou hors du plan de base → glyphe 0 ; fichier sans table → erreur nommée", () => {
    const f = ttfFace(LIB);
    expect([f.glyph(0x4e2d), f.glyph(0x10ffff), f.glyph(-1)]).toEqual([0, 0, 0]);
    expect(f.advance(0x10ffff)).toBe(f.advance(0x4e2d));
    expect(() => ttfFace(new Uint8Array(12))).toThrow(/police : table head absente/);
  });
});
```

  Ajouter à `apps/web/src/core/fonts-sources.test.ts` (imports `import { SHIPPED_FACES } from "./fonts";` et
  `import { ttfFace } from "../../../../scripts/essais/fabriques/ttf.mjs";`) :

```ts
describe("faces livrées : table du code et fichiers (OH1, D30)", () => {
  it("SHIPPED_FACES de core/fonts.ts = projection de SOURCES.json (famille, gras, italique, fichier)", () => {
    const key = (f: { family: string; bold: boolean; italic: boolean; file: string }) => `${f.file}|${f.family}|${f.bold}|${f.italic}`;
    expect(SHIPPED_FACES.map(key).sort()).toEqual(raw.faces.map((f) => key({ ...f, file: f.fichier })).sort());
  });
  it("famille de la table name (ID 1) et bits gras/italique de head.macStyle de chaque fichier = SOURCES.json", () => {
    for (const f of raw.faces) {
      const t = ttfFace(new Uint8Array(readFileSync(join(FONTS, f.fichier))));
      expect([t.family, t.bold, t.italic], f.fichier).toEqual([f.family, f.bold, f.italic]);
    }
  });
});
```

- [ ] **2. Lancer** la commande bornée → ÉCHEC attendu `Failed to load url ../../../../scripts/essais/fabriques/ttf.mjs`.

- [ ] **3. Implémenter `scripts/essais/fabriques/ttf.mjs`** :

```js
// Lecteur minimal des fichiers TrueType (OH1, D39) : tables name, head, hhea, hmtx, cmap (format 4). Aucune dépendance.
// Lu par pdfPolicesLargeurs (largeurs), le contrôle des fichiers livrés (D30) et l'essai OH1. Ni TTC, ni CFF.

/** Tables du fichier : étiquette → début. */
function tables(dv) {
  const out = new Map();
  if (dv.byteLength < 12) return out;
  const n = dv.getUint16(4);
  for (let i = 0; i < n; i++) {
    const at = 12 + 16 * i;
    const tag = String.fromCharCode(dv.getUint8(at), dv.getUint8(at + 1), dv.getUint8(at + 2), dv.getUint8(at + 3));
    out.set(tag, dv.getUint32(at + 8));
  }
  return out;
}

function need(t, tag) {
  const at = t.get(tag);
  if (at === undefined) throw new Error(`police : table ${tag} absente`);
  return at;
}

/** Nom `id` de la table name : Windows Unicode (3, 1 ou 10) d'abord, sinon Mac Roman (1, 0). */
function nameOf(dv, base, id) {
  const count = dv.getUint16(base + 2);
  const strings = base + dv.getUint16(base + 4);
  let mac = null;
  for (let i = 0; i < count; i++) {
    const r = base + 6 + 12 * i;
    const [platform, encoding, , nameId, length, offset] = [0, 2, 4, 6, 8, 10].map((k) => dv.getUint16(r + k));
    if (nameId !== id) continue;
    const at = strings + offset;
    if (platform === 3 && (encoding === 1 || encoding === 10)) {
      let s = "";
      for (let k = 0; k + 1 < length; k += 2) s += String.fromCharCode(dv.getUint16(at + k));
      return s;
    }
    if (platform === 1 && encoding === 0 && mac === null) {
      let s = "";
      for (let k = 0; k < length; k++) s += String.fromCharCode(dv.getUint8(at + k));
      mac = s;
    }
  }
  if (mac === null) throw new Error(`police : nom ${id} absent`);
  return mac;
}

/** Glyphe d'un point de code par la sous-table cmap format 4 (3, 1) ou (0, *) ; 0 si absent. */
function cmap4(dv, base) {
  const n = dv.getUint16(base + 2);
  let sub = -1;
  for (let i = 0; i < n && sub < 0; i++) {
    const r = base + 4 + 8 * i;
    const platform = dv.getUint16(r);
    const encoding = dv.getUint16(r + 2);
    const at = base + dv.getUint32(r + 4);
    if (dv.getUint16(at) === 4 && ((platform === 3 && encoding === 1) || platform === 0)) sub = at;
  }
  if (sub < 0) throw new Error("police : cmap format 4 absente");
  const segX2 = dv.getUint16(sub + 6);
  const ends = sub + 14;
  const starts = ends + segX2 + 2;
  const deltas = starts + segX2;
  const ranges = deltas + segX2;
  return (cp) => {
    if (!Number.isInteger(cp) || cp < 0 || cp > 0xffff) return 0;
    for (let s = 0; s < segX2; s += 2) {
      if (dv.getUint16(ends + s) < cp) continue;
      const start = dv.getUint16(starts + s);
      if (start > cp) return 0;
      const delta = dv.getInt16(deltas + s);
      const range = dv.getUint16(ranges + s);
      if (range === 0) return (cp + delta) & 0xffff;
      const g = dv.getUint16(ranges + s + range + 2 * (cp - start));
      return g === 0 ? 0 : (g + delta) & 0xffff;
    }
    return 0;
  };
}

/** Face lue : famille (name ID 1), unités par em, bits gras et italique (head.macStyle), glyphe et avance (hmtx). */
export function ttfFace(bytes) {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const t = tables(dv);
  const head = need(t, "head");
  const unitsPerEm = dv.getUint16(head + 18);
  const macStyle = dv.getUint16(head + 44);
  const metrics = dv.getUint16(need(t, "hhea") + 34);
  const hmtx = need(t, "hmtx");
  const glyph = cmap4(dv, need(t, "cmap"));
  const family = nameOf(dv, need(t, "name"), 1);
  const advanceOf = (g) => dv.getUint16(hmtx + 4 * Math.min(g, metrics - 1));
  return { family, unitsPerEm, bold: (macStyle & 1) !== 0, italic: (macStyle & 2) !== 0, glyph, advance: (cp) => advanceOf(glyph(cp)) };
}
```

  `scripts/essais/fabriques/ttf.d.mts` :

```ts
// Types du lecteur minimal de fichiers TrueType (OH1, D39), `ttf.mjs`.
export interface TtfFace {
  /** Famille (table name, ID 1). */
  readonly family: string;
  readonly unitsPerEm: number;
  /** Bits gras et italique de head.macStyle. */
  readonly bold: boolean;
  readonly italic: boolean;
  /** Glyphe du point de code (cmap format 4) ; 0 si absent. */
  glyph(codePoint: number): number;
  /** Avance du glyphe du point de code, en unités de la police (hmtx). */
  advance(codePoint: number): number;
}
export function ttfFace(bytes: Uint8Array): TtfFace;
```

- [ ] **4. Lancer** la commande bornée → `Tests  10 passed (10)`.

- [ ] **5. Commit** — `scripts/essais/fabriques/ttf.mjs`, `scripts/essais/fabriques/ttf.d.mts`,
  `apps/web/src/platform/fabrique-ttf.test.ts`, `apps/web/src/core/fonts-sources.test.ts` ; message
  `test(fonts): minimal TTF reader and shipped faces cross-check (OH1 T3)`.

---

<a id="tache-t4"></a>
### Tâche T4 — Fabrique `pptxCalibri` et pré-essai LibreOffice (H1-10)

**Objectif :** la fabrique du `.pptx` en Calibri (D26), puis la preuve, sur la VM, que LibreOffice 26.2 lit
`<profil>/user/fonts/` (H1-10). Si la preuve échoue, la tâche s'arrête et le rapport le dit : le cadrage revient avec la
mesure (H1-10), T8 ne démarre pas.

**Fichiers :**
- Créer : `scripts/essais/fabriques/office.mjs`, `scripts/essais/fabriques/office.d.mts`, `apps/web/src/platform/fabrique-office.test.ts`
- Créer : `docs/essais/oh1-polices.md` (titre et section « Pré-essai H1-10 »)

**Interfaces :**
- Consomme : rien.
- Produit : `PPTX_BOX: { x: number; y: number; cx: number; cy: number }` (EMU), `PPTX_BOX_WIDTH_PT = 648`,
  `PPTX_FONT_PT = 24`, `pptxCalibri(zip: (files: Record<string, Uint8Array>) => Uint8Array, paragraphs: readonly (readonly string[])[]): Uint8Array`
  (un paragraphe = ses lignes prévues, jointes par une espace) — lus par T10.
- Réutilise : `crates/roomboard-shell/src/office.rs:1012` (fabrique Rust des tests, non appelable en JS) — écart : port
  en JS, nouveau `scripts/essais/fabriques/office.mjs` : `pptxCalibri(zip, paragraphs)`.

**Test et commande bornée :**
`cd "$WT" && pnpm --filter @roomboard/web exec vitest run src/platform/fabrique-office.test.ts --reporter=verbose 2>&1 | tail -n 15`
→ `Tests  1 passed (1)`, nom `pptxCalibri` présent.
Pré-essai : sortie `sans : …` sans `Carlito`, `avec : … /BaseFont/<6 lettres>+Carlito …`.

**Preuve visuelle :** aucune.

**Contraintes (recopiées) :**
- C-dl — Téléchargement de Carlito pour le pré-essai : depuis `google/fonts` `ofl/carlito` (D6), dans un dossier
  temporaire neuf `~/.cache/tmp/oh1-dl/spike/` hors dépôt, licence lue, SHA-256 notée ; rien de téléchargé n'entre dans
  le dépôt. Aucun paquet système.
- C-charge — tests ciblés ; LibreOffice lancé en `nice -n 19`, `timeout 180` ; aucun `tauri build`.
- C-commit — auteur jejeasterix, message anglais + `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; fichiers un par un.
- C-plan — ne commite pas le plan ; n'écris pas le fichier d'état.

**Interdits :** installer une police dans le système (`~/.fonts`, `~/.local/share/fonts`, `fc-cache`) ; suivre un
`.pptx` dans le dépôt ; lancer un script depuis le dossier de téléchargement.

**Terminé quand :** test vert, pré-essai joué et écrit dans `docs/essais/oh1-polices.md`, commit fait. Rapport :
verdict H1-10 (`confirmée` ou `démentie`, variante qui marche), lignes `sans :` / `avec :` copiées,
`Réutilisation : écart — fabrique Rust non appelable en JS (office.rs:1012), port`.

**Étapes :**

- [ ] **1. Écrire le test qui échoue** — `apps/web/src/platform/fabrique-office.test.ts` :

```ts
import { unzipSync, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { PPTX_BOX_WIDTH_PT, PPTX_FONT_PT, pptxCalibri } from "../../../../scripts/essais/fabriques/office.mjs";

const dec = (b: Uint8Array) => new TextDecoder().decode(b);

describe("fabrique Office (OH1, D26)", () => {
  it("pptxCalibri : 11 parties, une diapositive, zone sans marge ni réduction, Calibri 24 pt fr-FR, un <a:p> par paragraphe", () => {
    const z = unzipSync(pptxCalibri(zipSync, [["un deux", "trois"], ["a < b & c"]]));
    expect(Object.keys(z).sort()).toEqual([
      "[Content_Types].xml", "_rels/.rels", "ppt/_rels/presentation.xml.rels", "ppt/presentation.xml",
      "ppt/slideLayouts/_rels/slideLayout1.xml.rels", "ppt/slideLayouts/slideLayout1.xml",
      "ppt/slideMasters/_rels/slideMaster1.xml.rels", "ppt/slideMasters/slideMaster1.xml",
      "ppt/slides/_rels/slide1.xml.rels", "ppt/slides/slide1.xml", "ppt/theme/theme1.xml",
    ]);
    const slide = dec(z["ppt/slides/slide1.xml"]!);
    expect(slide).toContain('<a:bodyPr wrap="square" lIns="0" rIns="0" tIns="0" bIns="0"><a:noAutofit/></a:bodyPr>');
    expect(slide.match(/<a:latin typeface="Calibri"\/>/g)).toHaveLength(2);
    expect(slide.match(/<a:p>/g)).toHaveLength(2);
    expect(slide).toContain("<a:t>un deux trois</a:t>");
    expect(slide).toContain("<a:t>a &lt; b &amp; c</a:t>");
    expect(slide).toContain('lang="fr-FR" sz="2400"');
    expect(dec(z["ppt/theme/theme1.xml"]!)).toContain('<a:minorFont><a:latin typeface="Calibri"/>');
    expect([PPTX_BOX_WIDTH_PT, PPTX_FONT_PT]).toEqual([648, 24]);
  });
});
```

- [ ] **2. Lancer** la commande bornée → ÉCHEC attendu `Failed to load url ../../../../scripts/essais/fabriques/office.mjs`.

- [ ] **3. Implémenter `scripts/essais/fabriques/office.mjs`** :

```js
// Fabrique du .pptx d'essai d'OH1 (D26) : port de la fabrique Rust des tests (`office.rs`, `pptx()`), une diapositive,
// une zone de texte à retour automatique sans réduction (`noAutofit`), marges nulles, Calibri 24 pt, langue fr-FR,
// aucune césure. ZIP injecté (zipSync de fflate). Aucun fichier suivi, aucun téléchargement.
const enc = (s) => new TextEncoder().encode(s);
const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const CT = "http://schemas.openxmlformats.org/package/2006/content-types";
const PR = "http://schemas.openxmlformats.org/package/2006/relationships";
const R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const A = "http://schemas.openxmlformats.org/drawingml/2006/main";
const P = "http://schemas.openxmlformats.org/presentationml/2006/main";
const NS = `xmlns:a="${A}" xmlns:r="${R}" xmlns:p="${P}"`;
const DEFAULTS = '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>';

/** Zone de texte, en EMU (12 700 par point) : à 0,5 pouce du bord, 9 pouces de large. */
export const PPTX_BOX = Object.freeze({ x: 457200, y: 457200, cx: 8229600, cy: 5943600 });
/** Largeur de la zone en points (648), à laquelle l'essai compose les lignes. */
export const PPTX_BOX_WIDTH_PT = PPTX_BOX.cx / 12700;
export const PPTX_FONT_PT = 24;

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const rels = (items) => `${XML}<Relationships xmlns="${PR}">${items.map(([id, kind, target]) => `<Relationship Id="${id}" Type="${R}/${kind}" Target="${target}"/>`).join("")}</Relationships>`;
const types = (o) => `${XML}<Types xmlns="${CT}">${DEFAULTS}${o.map(([part, ct]) => `<Override PartName="${part}" ContentType="${ct}"/>`).join("")}</Types>`;
const tree = (shapes) => `<p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>${shapes}</p:spTree></p:cSld>`;
const pml = (kind) => `application/vnd.openxmlformats-officedocument.presentationml.${kind}+xml`;

/** Thème minimal exigé par PowerPoint et LibreOffice Impress ; polices du thème : Calibri. */
function theme() {
  const scheme = '<a:clrScheme name="C"><a:dk1><a:srgbClr val="000000"/></a:dk1><a:lt1><a:srgbClr val="FFFFFF"/></a:lt1><a:dk2><a:srgbClr val="1F497D"/></a:dk2><a:lt2><a:srgbClr val="EEECE1"/></a:lt2><a:accent1><a:srgbClr val="4F81BD"/></a:accent1><a:accent2><a:srgbClr val="C0504D"/></a:accent2><a:accent3><a:srgbClr val="9BBB59"/></a:accent3><a:accent4><a:srgbClr val="8064A2"/></a:accent4><a:accent5><a:srgbClr val="4BACC6"/></a:accent5><a:accent6><a:srgbClr val="F79646"/></a:accent6><a:hlink><a:srgbClr val="0000FF"/></a:hlink><a:folHlink><a:srgbClr val="800080"/></a:folHlink></a:clrScheme>';
  const fonts = '<a:fontScheme name="F"><a:majorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont><a:minorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont></a:fontScheme>';
  const fill = '<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>';
  const line = `<a:ln w="9525">${fill}</a:ln>`;
  const effect = "<a:effectStyle><a:effectLst/></a:effectStyle>";
  return `${XML}<a:theme xmlns:a="${A}" name="T"><a:themeElements>${scheme}${fonts}<a:fmtScheme name="M"><a:fillStyleLst>${fill}${fill}${fill}</a:fillStyleLst><a:lnStyleLst>${line}${line}${line}</a:lnStyleLst><a:effectStyleLst>${effect}${effect}${effect}</a:effectStyleLst><a:bgFillStyleLst>${fill}${fill}${fill}</a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>`;
}

/** Une diapositive 9 144 000 × 6 858 000 EMU ; une zone `PPTX_BOX` ; un paragraphe par élément de `paragraphs`, ses
 *  lignes prévues jointes par une espace, en Calibri `PPTX_FONT_PT`. */
export function pptxCalibri(zip, paragraphs) {
  const runs = paragraphs.map((lines) => `<a:p><a:pPr algn="l"/><a:r><a:rPr lang="fr-FR" sz="${PPTX_FONT_PT * 100}" dirty="0"><a:latin typeface="Calibri"/></a:rPr><a:t>${esc(lines.join(" "))}</a:t></a:r></a:p>`).join("");
  const box = `<p:sp><p:nvSpPr><p:cNvPr id="2" name="T"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="${PPTX_BOX.x}" y="${PPTX_BOX.y}"/><a:ext cx="${PPTX_BOX.cx}" cy="${PPTX_BOX.cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr><p:txBody><a:bodyPr wrap="square" lIns="0" rIns="0" tIns="0" bIns="0"><a:noAutofit/></a:bodyPr><a:lstStyle/>${runs}</p:txBody></p:sp>`;
  const slide = `${XML}<p:sld ${NS}>${tree(box)}<p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`;
  const master = `${XML}<p:sldMaster ${NS}>${tree("")}<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst></p:sldMaster>`;
  const layout = `${XML}<p:sldLayout ${NS} type="blank">${tree("")}<p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>`;
  const presentation = `${XML}<p:presentation ${NS}><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst><p:sldId id="256" r:id="rId2"/></p:sldIdLst><p:sldSz cx="9144000" cy="6858000"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>`;
  return zip({
    "[Content_Types].xml": enc(types([
      ["/ppt/presentation.xml", pml("presentation.main")],
      ["/ppt/slideMasters/slideMaster1.xml", pml("slideMaster")],
      ["/ppt/slideLayouts/slideLayout1.xml", pml("slideLayout")],
      ["/ppt/theme/theme1.xml", "application/vnd.openxmlformats-officedocument.theme+xml"],
      ["/ppt/slides/slide1.xml", pml("slide")],
    ])),
    "_rels/.rels": enc(rels([["rId1", "officeDocument", "ppt/presentation.xml"]])),
    "ppt/presentation.xml": enc(presentation),
    "ppt/_rels/presentation.xml.rels": enc(rels([["rId1", "slideMaster", "slideMasters/slideMaster1.xml"], ["rId2", "slide", "slides/slide1.xml"], ["rId3", "theme", "theme/theme1.xml"]])),
    "ppt/slideMasters/slideMaster1.xml": enc(master),
    "ppt/slideMasters/_rels/slideMaster1.xml.rels": enc(rels([["rId1", "slideLayout", "../slideLayouts/slideLayout1.xml"], ["rId2", "theme", "../theme/theme1.xml"]])),
    "ppt/slideLayouts/slideLayout1.xml": enc(layout),
    "ppt/slideLayouts/_rels/slideLayout1.xml.rels": enc(rels([["rId1", "slideMaster", "../slideMasters/slideMaster1.xml"]])),
    "ppt/theme/theme1.xml": enc(theme()),
    "ppt/slides/slide1.xml": enc(slide),
    "ppt/slides/_rels/slide1.xml.rels": enc(rels([["rId1", "slideLayout", "../slideLayouts/slideLayout1.xml"]])),
  });
}
```

  `scripts/essais/fabriques/office.d.mts` :

```ts
// Types de la fabrique du .pptx d'essai d'OH1 (D26), `office.mjs`.
export type Zip = (files: Record<string, Uint8Array>) => Uint8Array;
export const PPTX_BOX: { readonly x: number; readonly y: number; readonly cx: number; readonly cy: number };
export const PPTX_BOX_WIDTH_PT: number;
export const PPTX_FONT_PT: number;
/** Une diapositive, une zone de texte en Calibri ; un paragraphe par élément, ses lignes jointes par une espace. */
export function pptxCalibri(zip: Zip, paragraphs: readonly (readonly string[])[]): Uint8Array;
```

- [ ] **4. Lancer** la commande bornée → `Tests  1 passed (1)`.

- [ ] **5. Pré-essai H1-10** — script hors du dépôt et hors du dossier de téléchargement,
  `~/.cache/tmp/oh1-spike/make-pptx.mjs` :

```js
// Pré-essai H1-10 (OH1) : écrit un .pptx en Calibri par la fabrique du worktree. Usage : node make-pptx.mjs <WT> <sortie>
import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";
const [WT, out] = process.argv.slice(2);
const { zipSync } = createRequire(`${WT}/apps/web/package.json`)("fflate");
const { pptxCalibri } = await import(`${WT}/scripts/essais/fabriques/office.mjs`);
writeFileSync(out, pptxCalibri(zipSync, [["Bonjour la classe, voici un texte en Calibri pour le pré-essai."]]));
console.log(`pptx : ${out}`);
```

```bash
DL=~/.cache/tmp/oh1-dl/spike; S=~/.cache/tmp/oh1-spike
test ! -e "$DL" || { echo "dossier déjà présent"; exit 1; }
mkdir -p "$DL" "$S"
SHA=$(gh api 'repos/google/fonts/commits?path=ofl/carlito&per_page=1' --jq '.[0].sha')
curl -fsSL -o "$DL/Carlito-Regular.ttf" "https://raw.githubusercontent.com/google/fonts/$SHA/ofl/carlito/Carlito-Regular.ttf"
curl -fsSL -o "$DL/OFL.txt" "https://raw.githubusercontent.com/google/fonts/$SHA/ofl/carlito/OFL.txt"
grep -c "SIL OPEN FONT LICENSE Version 1.1" "$DL/OFL.txt"; sha256sum "$DL/Carlito-Regular.ttf"
fc-scan --format '%{family[0]}|%{style[0]}\n' "$DL/Carlito-Regular.ttf"      # attendu : Carlito|Regular
node "$S/make-pptx.mjs" "$WT" "$S/calibri.pptx"
for c in sans avec; do
  rm -rf "$S/$c"; mkdir -p "$S/$c/profil/user" "$S/$c/out"
  if [ "$c" = avec ]; then mkdir -p "$S/$c/profil/user/fonts" && cp "$DL/Carlito-Regular.ttf" "$S/$c/profil/user/fonts/"; fi
  timeout 180 nice -n 19 soffice "-env:UserInstallation=file://$S/$c/profil" --headless --invisible --norestore --nolockcheck --nodefault --nologo --convert-to pdf --outdir "$S/$c/out" "$S/calibri.pptx" > "$S/$c/soffice.log" 2>&1
  echo "$c : $(grep -a -o '/BaseFont */[A-Za-z0-9+_-]*' "$S/$c/out/calibri.pdf" | sort -u | tr '\n' ' ')"
done
```

  Attendu : `avec :` contient `+Carlito`, `sans :` ne le contient pas. Si `avec :` ne contient pas Carlito, rejouer
  `avec` une seconde fois en gardant le profil déjà créé (profil initialisé par le premier lancement, puis polices
  recopiées dans `user/fonts/`) ; si les deux échouent : **H1-10 démentie**, écrire la mesure dans le document, commit,
  arrêter et le dire au rapport.

- [ ] **6. Écrire `docs/essais/oh1-polices.md`** :

```markdown
# OH1 — Polices livrées de même largeur : essais et mesures

Cadrage : `docs/plans/oh1-polices-cadrage.md`. Essai : `scripts/essais/oh1-polices-navigateur.mjs`.

## Pré-essai H1-10 (LibreOffice lit `<profil>/user/fonts/`)

Machine : VM, `soffice --version` → <sortie copiée>. Carlito-Regular.ttf de `google/fonts` (commit <SHA court>,
SHA-256 <empreinte>), dans un profil jetable, jamais installée dans le système.

| profil | polices du PDF (`/BaseFont`) |
|---|---|
| sans `user/fonts/` | <ligne `sans :` copiée> |
| avec `user/fonts/Carlito-Regular.ttf` | <ligne `avec :` copiée> |

Verdict : H1-10 <confirmée | démentie> (<variante : profil neuf | profil initialisé puis polices copiées>).
```

  Remplacer chaque `<…>` par la valeur lue à l'étape 5 (sorties copiées telles quelles).

- [ ] **7. Commit** — `scripts/essais/fabriques/office.mjs`, `scripts/essais/fabriques/office.d.mts`,
  `apps/web/src/platform/fabrique-office.test.ts`, `docs/essais/oh1-polices.md` ; message
  `test(office): pptxCalibri factory and LibreOffice profile fonts pre-check (OH1 T4)`.

---

<a id="tache-t5"></a>
### Tâche T5 — Chargeur de faces à la demande

**Objectif :** `platform/font-loader.ts` (DA2, D11, D12) : rien au démarrage ; à la première demande d'une face
`{ family, bold, italic }`, une `FontFace` de la face livrée, `load()`, ajout au jeu de polices ; une promesse par
fichier ; époque + 1 et abonnés prévenus à chaque face prête ; attente bornée ; disponibilité = installée ou livrée.

**Fichiers :**
- Créer : `apps/web/src/platform/font-loader.ts`, `apps/web/src/platform/font-loader.test.ts`

**Interfaces :**
- Consomme : T2 — `shippedFace(face: FaceKey): ShippedFace | null`, `isShipped(family: string): boolean`, `FaceKey`.
- Produit :

```ts
export interface LoadableFace { load(): Promise<unknown> }
export interface FontLoaderEnv<F extends LoadableFace = LoadableFace> {
  readonly set: { add(face: F): unknown };
  face(family: string, url: string, d: { readonly weight: string; readonly style: string }): F;
  readonly base: string;
  installed(family: string): boolean;
}
export interface FontLoader {
  want(face: FaceKey): void;
  load(faces: readonly FaceKey[], ms: number): Promise<void>;
  epoch(): number;
  available(family: string): boolean;
  onReady(cb: () => void): () => void;
}
export function createFontLoader<F extends LoadableFace>(env: FontLoaderEnv<F>): FontLoader;
```

  (`FontLoader` satisfait `FontGate` de T6 par sa forme : `want`, `epoch`.)
- Réutilise : aucun module existant (cadrage : `FontFace`, `font-face`, `document.fonts`, `woff` absents de
  `apps/web/src`) — nouveau `platform/font-loader.ts` : `createFontLoader(env: { set: Pick<FontFaceSet, "add">; face(family: string, url: string, d: { weight: string; style: string }): { load(): Promise<unknown> }; base: string; installed(f: string): boolean }): FontLoader` ;
  `FontLoader = { want(face: FaceKey): void; load(faces: readonly FaceKey[], ms: number): Promise<void>; epoch(): number; available(family: string): boolean; onReady(cb: () => void): () => void }`
  (le jeu de polices est typé `{ add(face: F): unknown }`, que `document.fonts` satisfait).

**Test et commande bornée :**
`cd "$WT" && pnpm --filter @roomboard/web exec vitest run src/platform/font-loader.test.ts --reporter=verbose 2>&1 | tail -n 25`
→ `Tests  9 passed (9)`, noms `aucune nouvelle tentative` et `attente bornée` présents.
À garder vert : `cd "$WT" && pnpm --filter @roomboard/web exec vitest run src/vocabulaire.test.ts 2>&1 | tail -n 6` → `1 passed`.
Types : `cd "$WT" && nice -n 19 pnpm --filter @roomboard/web exec tsc --noEmit 2>&1 | tail -n 20` → aucune sortie.

**Preuve visuelle :** aucune.

**Contraintes (recopiées) :**
- C-texte — aucun mot interdit dans une chaîne ; le journal de console ne montre rien à l'écran ; vocabulaire vert.
- C-seuils — aucun seuil changé, aucun test sauté.
- C-charge — tests ciblés seulement.
- C-commit — auteur jejeasterix, message anglais + `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; fichiers un par un.

**Interdits :** `@font-face` dans `rb.css` ; charger quoi que ce soit au démarrage ; `unicode-range` ; une `FontFace`
nommée `Calibri` (DA1 : la sonde ne verrait plus l'absence) ; relancer une face en échec.

**Terminé quand :** 9 tests verts, `tsc` muet, commit fait. Rapport : `Réutilisation : écart — aucun chargeur dans le
dépôt (cadrage), module neuf platform/font-loader.ts`.

**Étapes :**

- [ ] **1. Écrire les tests qui échouent** — `apps/web/src/platform/font-loader.test.ts` :

```ts
import { afterEach, describe, expect, it, vi } from "vitest";
import { createFontLoader, type LoadableFace } from "./font-loader";

interface Made extends LoadableFace { readonly family: string; readonly url: string; readonly d: { readonly weight: string; readonly style: string }; ok(): void; ko(e: unknown): void }
function fakeEnv(installed: readonly string[] = []) {
  const made: Made[] = [];
  const added: Made[] = [];
  const env = {
    set: { add: (f: Made) => { added.push(f); } },
    face: (family: string, url: string, d: { readonly weight: string; readonly style: string }): Made => {
      let ok!: () => void;
      let ko!: (e: unknown) => void;
      const p = new Promise<void>((a, b) => { ok = a; ko = b; });
      const f: Made = { family, url, d, load: () => p, ok: () => ok(), ko: (e) => ko(e) };
      made.push(f);
      return f;
    },
    base: "http://h/fonts/",
    installed: (f: string) => installed.includes(f),
  };
  return { env, made, added };
}
const flush = () => new Promise((r) => setTimeout(r, 0));
const face = (family: string, bold = false, italic = false) => ({ family, bold, italic });

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("chargeur de faces (OH1, D11, D12, DA2)", () => {
  it("rien au démarrage : aucune face, époque 0", () => {
    const { env, made } = fakeEnv();
    const l = createFontLoader(env);
    expect([made.length, l.epoch()]).toEqual([0, 0]);
  });
  it("première demande de Calibri : une FontFace Carlito 400 normal à l'adresse de base ; redemandes (casse, Carlito) : aucune de plus", async () => {
    const { env, made, added } = fakeEnv();
    const l = createFontLoader(env);
    const ready = vi.fn();
    l.onReady(ready);
    l.want(face("Calibri"));
    l.want(face("Calibri"));
    l.want(face(" calibri "));
    l.want(face("Carlito"));
    expect(made.map((m) => [m.family, m.url, m.d])).toEqual([["Carlito", "http://h/fonts/carlito/Carlito-Regular.ttf", { weight: "400", style: "normal" }]]);
    made[0]!.ok();
    await flush();
    expect([added.length, l.epoch(), ready.mock.calls.length]).toEqual([1, 1, 1]);
  });
  it("gras italique : 700 italic ; Comic Sans MS italique → Comic Relief droite, une seule face pour les deux styles (H1-8)", () => {
    const { env, made } = fakeEnv();
    const l = createFontLoader(env);
    l.want(face("Times New Roman", true, true));
    l.want(face("Comic Sans MS", false, true));
    l.want(face("Comic Sans MS", false, false));
    expect(made.map((m) => [m.url, m.d])).toEqual([
      ["http://h/fonts/liberation/LiberationSerif-BoldItalic.ttf", { weight: "700", style: "italic" }],
      ["http://h/fonts/comic-relief/ComicRelief-Regular.ttf", { weight: "400", style: "normal" }],
    ]);
  });
  it("famille installée (ou son équivalent livré installé) : aucun chargement ; available = installée ou livrée (D12)", () => {
    const { env, made } = fakeEnv(["Calibri", "Liberation Sans"]);
    const l = createFontLoader(env);
    l.want(face("Calibri"));
    l.want(face("Arial"));
    expect(made).toHaveLength(0);
    expect([l.available("Calibri"), l.available("Carlito"), l.available("Comic Relief"), l.available("Verdana")]).toEqual([true, true, true, false]);
  });
  it("famille sans face livrée, vide ou générique : rien (Review Focus 1)", () => {
    const { env, made } = fakeEnv();
    const l = createFontLoader(env);
    for (const f of ["Verdana", "Arial Narrow", "", "   ", "sans-serif", "Myriad Pro"]) l.want(face(f));
    expect(made).toHaveLength(0);
  });
  it("face en échec : aucune nouvelle tentative, époque inchangée, aucun abonné prévenu, un avertissement (Review Focus 3)", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { env, made, added } = fakeEnv();
    const l = createFontLoader(env);
    const ready = vi.fn();
    l.onReady(ready);
    l.want(face("Calibri"));
    made[0]!.ko(new Error("404"));
    await flush();
    l.want(face("Calibri"));
    expect([made.length, added.length, l.epoch(), ready.mock.calls.length, warn.mock.calls.length]).toEqual([1, 0, 0, 0, 1]);
  });
  it("load : résolue quand toutes les faces demandées sont prêtes ; aucune face à charger : résolue tout de suite", async () => {
    const { env, made } = fakeEnv();
    const l = createFontLoader(env);
    await l.load([face("Verdana")], 2000);
    let done = false;
    const p = l.load([face("Calibri"), face("Comic Sans MS", true)], 2000).then(() => { done = true; });
    made[0]!.ok();
    await flush();
    expect(done).toBe(false);
    made[1]!.ok();
    await p;
    expect([done, l.epoch()]).toEqual([true, 2]);
  });
  it("load : attente bornée à ms quand la face n'arrive jamais (D14)", async () => {
    vi.useFakeTimers();
    const { env } = fakeEnv();
    const l = createFontLoader(env);
    let done = false;
    void l.load([face("Calibri")], 2000).then(() => { done = true; });
    await vi.advanceTimersByTimeAsync(1999);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(done).toBe(true);
  });
  it("onReady : le désabonnement rendu arrête les appels", async () => {
    const { env, made } = fakeEnv();
    const l = createFontLoader(env);
    const ready = vi.fn();
    const stop = l.onReady(ready);
    stop();
    l.want(face("Cambria"));
    made[0]!.ok();
    await flush();
    expect([ready.mock.calls.length, l.epoch()]).toEqual([0, 1]);
  });
});
```

- [ ] **2. Lancer** la commande bornée → ÉCHEC attendu `Failed to resolve import "./font-loader"`.

- [ ] **3. Implémenter `apps/web/src/platform/font-loader.ts`** :

```ts
/**
 * Chargeur des polices livrées (cadrage oh1-polices, D11, D12, DA2) : rien au démarrage, pas même une déclaration. À la
 * première demande d'une face `{ family, bold, italic }`, la face livrée qui la sert (`shippedFace`) est déclarée
 * (`FontFace`), chargée, puis ajoutée au jeu de polices de la page ; une promesse par fichier, gardée pour la session
 * (une face en échec n'est jamais relancée). Chaque face prête avance l'époque et prévient les abonnés (redessin).
 * Une famille installée, ou dont la face livrée est installée, n'entraîne aucun chargement. Pur : jeu de polices,
 * fabrique de faces, adresse de base et sonde injectés (page : `document.fonts`, `new FontFace`, sonde d'OG99).
 */
import { isShipped, shippedFace, type FaceKey } from "../core/fonts";

export interface LoadableFace {
  load(): Promise<unknown>;
}
export interface FontLoaderEnv<F extends LoadableFace = LoadableFace> {
  /** Jeu de polices de la page (`document.fonts`). */
  readonly set: { add(face: F): unknown };
  /** Fabrique de faces (`new FontFace(family, url("…"), d)`). */
  face(family: string, url: string, d: { readonly weight: string; readonly style: string }): F;
  /** Adresse du dossier `fonts/` de l'application, terminée par « / ». */
  readonly base: string;
  /** Sonde « installée » (OG99, `createFontProbe`). */
  installed(family: string): boolean;
}
export interface FontLoader {
  /** Demande la face (dessin, mise en lignes) ; sans effet si elle est déjà demandée, installée ou non livrée. */
  want(face: FaceKey): void;
  /** Demande les faces et attend qu'elles soient prêtes, au plus `ms` (D14) ; ne rejette jamais. */
  load(faces: readonly FaceKey[], ms: number): Promise<void>;
  /** Nombre de faces prêtes : entre dans la clé des caches de lignes du moteur (D13). */
  epoch(): number;
  /** D12 : installée ou livrée. */
  available(family: string): boolean;
  /** Appelé à chaque face prête ; rend le désabonnement. */
  onReady(cb: () => void): () => void;
}

export function createFontLoader<F extends LoadableFace>(env: FontLoaderEnv<F>): FontLoader {
  const byFile = new Map<string, Promise<void>>();
  const byFace = new Map<string, Promise<void> | null>();
  const listeners = new Set<() => void>();
  let epoch = 0;

  const start = (face: FaceKey): Promise<void> | null => {
    const key = `${face.family.trim().toLowerCase()}|${face.bold}|${face.italic}`;
    const known = byFace.get(key);
    if (known !== undefined) return known;
    const s = shippedFace(face);
    let p: Promise<void> | null = null;
    if (s !== null && !env.installed(face.family.trim()) && !env.installed(s.family)) {
      p = byFile.get(s.file) ?? null;
      if (p === null) {
        const ff = env.face(s.family, env.base + s.file, { weight: s.bold ? "700" : "400", style: s.italic ? "italic" : "normal" });
        p = ff.load().then(
          () => {
            env.set.add(ff);
            epoch += 1;
            for (const cb of [...listeners]) cb();
          },
          (e: unknown) => {
            console.warn(`RoomBoard : police ${s.family} non chargée (${e instanceof Error ? e.message : String(e)})`);
          },
        );
        byFile.set(s.file, p);
      }
    }
    byFace.set(key, p);
    return p;
  };

  return {
    want(face) {
      void start(face);
    },
    async load(faces, ms) {
      const waits = faces.map(start).filter((p): p is Promise<void> => p !== null);
      if (waits.length === 0) return;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const late = new Promise<void>((ok) => {
        timer = setTimeout(ok, ms);
      });
      try {
        await Promise.race([Promise.all(waits).then(() => undefined), late]);
      } finally {
        clearTimeout(timer);
      }
    },
    epoch: () => epoch,
    available: (family) => env.installed(family) || isShipped(family),
    onReady(cb) {
      listeners.add(cb);
      return () => {
        listeners.delete(cb);
      };
    },
  };
}
```

- [ ] **4. Lancer** la commande bornée, le vocabulaire et `tsc` → verts, `tsc` muet.

- [ ] **5. Commit** — `apps/web/src/platform/font-loader.ts`, `apps/web/src/platform/font-loader.test.ts` ; message
  `feat(fonts): on-demand loader for shipped font faces (OH1 T5)`.

---

<a id="tache-t6"></a>
### Tâche T6 — Porte des polices du moteur

**Objectif :** `Canvas2DOptions` gagne `fonts?: FontGate` (D13) ; la mesure du moteur appelle `want` pour chaque
segment nommé mis en lignes, et l'époque entre dans la clé des **trois** caches de lignes (`canvas2d.ts:1020`, `:1030`,
`:1041`). Sans porte : comportement identique.

**Patron à ne pas reprendre :** vider les caches de lignes (`textLines.clear()` …, `canvas2d.ts:988-990`) à l'arrivée
d'une face, ou ajouter l'époque à un seul des trois caches : les étiquettes de formes et les cellules de tableau
garderaient des lignes mesurées avec le repli. **Chemin de référence :** la clé composée déjà en place,
`apps/web/src/engine/render/canvas2d.ts:1020-1048` (`linesOf`, `labelLinesOf`, `cellLinesOf`) : l'époque y entre en
tête de chaque clé, rien d'autre ne change.

**Fichiers :**
- Modifier : `apps/web/src/engine/render/canvas2d.ts:14` (import), `:39-60` (`Canvas2DOptions`), champs et constructeur
  (`:462-504`), `:1020-1048` (trois caches)
- Modifier : `apps/web/src/engine/render/canvas2d.test.ts` (ajouts)

**Interfaces :**
- Consomme : T2 — `type FaceKey` de `apps/web/src/core/fonts.ts` ; `textFont` qui écrit la pile unique.
- Produit : `export interface FontGate { want(face: FaceKey): void; epoch(): number }` dans
  `apps/web/src/engine/render/canvas2d.ts` ; `Canvas2DOptions.fonts?: FontGate` — lus par T9.
- Réutilise (étendre) : `apps/web/src/engine/render/canvas2d.ts:39` (`Canvas2DOptions`) — ajout `fonts?: { want(face: FaceKey): void; epoch(): number }`.

**Test et commande bornée :**
`cd "$WT" && pnpm --filter @roomboard/web exec vitest run src/engine/render/canvas2d.test.ts --reporter=verbose 2>&1 | tail -n 30`
→ `Test Files  1 passed (1)`, deux noms `OH1 (D13)` présents.
À garder verts : `cd "$WT" && pnpm --filter @roomboard/web exec vitest run src/engine/zone-s6-banc.test.ts src/engine/render/select.test.ts 2>&1 | tail -n 6`
(si `select.test.ts` n'existe pas, `zone-s6-banc.test.ts` seul) → passés.
Types : `cd "$WT" && nice -n 19 pnpm --filter @roomboard/web exec tsc --noEmit 2>&1 | tail -n 20` → aucune sortie.

**Preuve visuelle :** aucune (vue par l'essai de T10).

**Contraintes (recopiées) :**
- C-zones — Ne touche pas la mise en lignes du texte (`layoutRich`, OG91), ni `select.ts` (OG90) : il passe les options
  telles quelles ; peintres d'export (`exportPainterOptions`, `canvas2d.ts:67`) sans porte (D13).
- C-seuils — aucun seuil changé, aucun test sauté ; les tests existants du moteur restent tels quels.
- C-charge — tests ciblés seulement.
- C-commit — auteur jejeasterix, message anglais + `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; fichiers un par un.

**Interdits :** importer `platform/font-loader.ts` dans `engine/` ; appeler `want` depuis `paintText` ou les textes du
socle (`:151`, `:180`, `:231`, `:656`) ; changer `exportPainterOptions`.

**Terminé quand :** tests du moteur verts, `tsc` muet, commit fait. Rapport : `Réutilisation : appelé
apps/web/src/engine/render/canvas2d.ts:39 (Canvas2DOptions étendu)`.

**Étapes :**

- [ ] **1. Écrire les tests qui échouent** — dans `canvas2d.test.ts`, ajouter `import type { FaceKey } from "../../core/fonts";`
  puis, dans le `describe("Canvas2DRenderer — C7 (texte par segments)"…)`, après le test « cache : un changement de
  segments seul refait la mise en lignes » :

```ts
  it("OH1 (D13) : porte des polices : want pour chaque segment nommé, avec graisse et style ; segment sans police : aucun", () => {
    const wants: FaceKey[] = [];
    const fonts = { want: (f: FaceKey) => void wants.push(f), epoch: () => 0 };
    const view: TextElement = { ...RICH, text: { ...RICH.text, spans: [{ text: "Le ", attrs: {} }, { text: "chat", attrs: { font: "Calibri", bold: true } }, { text: " noir", attrs: { font: "Comic Sans MS", italic: true } }] } };
    const scene = new FakeCtx();
    new Canvas2DRenderer(asCtx(scene), null, { element: () => view, outline: () => null }, { fonts }).drawScene({ id: "p", elementIds: ["rt"] }, IDENTITY, new Set());
    expect(wants).toContainEqual({ family: "Calibri", bold: true, italic: false });
    expect(wants).toContainEqual({ family: "Comic Sans MS", bold: false, italic: true });
    expect(wants.every((w) => w.family !== "")).toBe(true);
    expect(scene.texts.find((t) => t.text === "chat")?.font).toBe('bold 36px "Calibri", "Carlito", "Atkinson Hyperlegible", system-ui, sans-serif');
  });

  it("OH1 (D13) : l'époque des polices entre dans la clé du cache : même époque, aucune mesure ; époque changée, mise en lignes refaite", () => {
    let epoch = 0;
    const fonts = { want: () => undefined, epoch: () => epoch };
    const view: TextElement = { ...RICH, text: { ...RICH.text, spans: [{ text: "Le chat noir", attrs: { font: "Calibri" } }] } };
    const scene = new FakeCtx();
    const r = new Canvas2DRenderer(asCtx(scene), null, { element: () => view, outline: () => null }, { fonts });
    const page = { id: "p", elementIds: ["rt"] };
    r.drawScene(page, IDENTITY, new Set());
    const first = scene.measures;
    r.drawScene(page, IDENTITY, new Set());
    expect(scene.measures).toBe(first);
    epoch = 1;
    r.drawScene(page, IDENTITY, new Set());
    expect(scene.measures).toBeGreaterThan(first);
  });
```

- [ ] **2. Lancer** la commande bornée → ÉCHEC attendu (option `fonts` inconnue : `want` jamais appelé ; mesures égales après l'époque).

- [ ] **3. Implémenter** dans `apps/web/src/engine/render/canvas2d.ts` :
  - import : `import { faceOf, layoutRich, lineShift, measureWith, richBoxHeight, textFont, type Measure, type RichLine } from "../text-layout";`
    et `import type { FaceKey } from "../../core/fonts";` ;
  - avant `export interface Canvas2DOptions` :

```ts
/** OH1 (D13, DA2) : porte des polices livrées : `want` à chaque segment nommé mis en lignes ; `epoch` avance quand une
 *  face arrive et entre dans la clé des caches de lignes. Donnée par la page (`platform/font-loader.ts`). */
export interface FontGate {
  want(face: FaceKey): void;
  epoch(): number;
}
```

  - dernier champ de `Canvas2DOptions` :

```ts
  /** OH1 (D13) : porte des polices livrées ; absente (exports, vignettes, annotation) : faces déjà chargées seules. */
  readonly fonts?: FontGate;
```

  - champ de classe `private readonly fonts: FontGate | null;` (après `private readonly transparent: boolean;`), et dans
    le constructeur `this.fonts = opts.fonts ?? null;` ;
  - avant `private linesOf(` :

```ts
  /** Mesure du moteur ; avec la porte (OH1, D13), chaque segment nommé demande sa face. */
  private measureOf(ctx: CanvasRenderingContext2D): Measure {
    const m = measureWith(ctx);
    const gate = this.fonts;
    if (gate === null) return m;
    return (text, size, face) => {
      if (face?.font) gate.want({ family: face.font, bold: face.bold === true, italic: face.italic === true });
      return m(text, size, face);
    };
  }

  /** OH1 (D13) : époque des polices, en tête de la clé des trois caches de lignes. */
  private fontEpoch(): number {
    return this.fonts?.epoch() ?? 0;
  }
```

  - les trois caches :

```ts
    const key = `${this.fontEpoch()}|${t.size}|${t.boxWidth}|${JSON.stringify(t.spans)}`;
    …
    const lines = layoutRich(t.spans, { size: t.size }, t.boxWidth, this.measureOf(ctx));
```
```ts
    const key = `${this.fontEpoch()}|${w}|${label}`;
    …
    const lines = layoutRich(plainSpans(label), { size: LABEL_SIZE }, w, this.measureOf(ctx));
```
```ts
    const key = `${this.fontEpoch()}|${t.size}|${JSON.stringify(boxes.map((b) => [b.w, b.spans]))}`;
    …
    const measure = this.measureOf(ctx);
```

- [ ] **4. Lancer** la commande bornée, les verts à garder et `tsc` → verts, `tsc` muet.

- [ ] **5. Commit** — `apps/web/src/engine/render/canvas2d.ts`, `apps/web/src/engine/render/canvas2d.test.ts` ; message
  `feat(render): font gate and font epoch in the text line caches (OH1 T6)`.

---

<a id="tache-t7"></a>
### Tâche T7 — Avis de police des tableaux blancs, variante info du bandeau

**Objectif :** `readBoardFile` rend les faces des pages et, avec `available`, les lignes d'avis (D14, D15) ;
`openBoardDocument` remplit `faces` et `fontNotices` (DA3) ; le bandeau gagne la variante « info » (D16, D32) et
`fontNoticeToast` (3 lignes au plus, puis le reste ; durée `TOAST_MS` + 2 s par ligne au-delà de la première).

**Fichiers :**
- Modifier : `apps/web/src/app/board-convert.ts:20-27` (`BoardReadDeps`), `:28` et fin de `readBoardFile`, ajout de `boardFaces`
- Modifier : `apps/web/src/app/open-export.ts:19-25`, `:42-55`
- Modifier : `apps/web/src/ui/toast.ts:5-12` et ajout de `fontNoticeToast`
- Modifier : `apps/web/src/ui/Toasts.tsx:1-35`
- Modifier : `apps/web/src/ui/rb.css` (ajout après la ligne `.rb-toast b { … }`, l. 155)
- Modifier : `apps/web/src/app/board-convert.test.ts`, `apps/web/src/app/open-export.test.ts`, `apps/web/src/ui/toast.test.ts`, `apps/web/src/ui/Toasts.test.tsx` (ajouts)

**Interfaces :**
- Consomme : T2 — `fontNotices(families, available): string[]`, `isShipped`, `type FaceKey`.
- Produit :
  - `BoardReadDeps.available?: (family: string) => boolean` ;
  - `export function boardFaces(pages: readonly BoardListPage[]): FaceKey[]` (board-convert.ts) ;
  - `readBoardFile(file, deps): Promise<{ doc: CoreDocument; assets: AssetStore; warnings: string[]; faces: FaceKey[]; fontNotices: string[] }>` ;
  - `OpenedDocument.faces?: readonly FaceKey[]`, `OpenedDocument.fontNotices?: readonly string[]` (présents seulement non vides) ;
  - `ToastMessage.tone?: "info"`, `ToastMessage.lines?: readonly string[]` ; `TOAST_MAX_LINES = 3`, `TOAST_LINE_MS = 2000` ;
  - `export function fontNoticeToast(lines: readonly string[]): { readonly message: ToastMessage; readonly ms: number } | null`
  — lus par T9.
- Réutilise (étendre) : `apps/web/src/app/open-export.ts:19` (`OpenedDocument`) — ajout facultatif `faces?: readonly FaceKey[]`, `fontNotices?: readonly string[]`.
- Réutilise (étendre) : `apps/web/src/app/board-convert.ts:28` (`readBoardFile`) — rend aussi `faces` ; `BoardReadDeps.available?: (f: string) => boolean`.
- Réutilise (étendre) : `apps/web/src/ui/toast.ts:26` (`showToast`), `apps/web/src/ui/Toasts.tsx:39` — `ToastMessage` gagne `tone?: "info"`, `lines?: readonly string[]` ; `showToast(m, ms)` inchangé.

**Test et commande bornée :**
`cd "$WT" && pnpm --filter @roomboard/web exec vitest run src/app/board-convert.test.ts src/app/open-export.test.ts src/ui/toast.test.ts src/ui/Toasts.test.tsx --reporter=verbose 2>&1 | tail -n 40`
→ `Test Files  4 passed (4)`, cinq noms commençant par `OH1` présents.
À garder verts (zone touchée) : `cd "$WT" && pnpm --filter @roomboard/web exec vitest run src/ui/rb-css.test.ts src/vocabulaire.test.ts 2>&1 | tail -n 6` → `2 passed` ;
CLI : `cd "$WT" && pnpm --filter @roomboard/cli exec vitest run src/boards.test.ts 2>&1 | tail -n 8` → `passed`, aucun `FAIL`.
Types : `cd "$WT" && nice -n 19 pnpm --filter @roomboard/web exec tsc --noEmit 2>&1 | tail -n 20` et
`cd "$WT" && nice -n 19 pnpm --filter @roomboard/cli exec tsc --noEmit 2>&1 | tail -n 20` → aucune sortie.

**Preuve visuelle :** l'interface change (variante du bandeau) : lectures d'abord, par l'essai de T10
(`.rb-toast[data-tone="info"] [data-toast-text]` = « Police Comic Sans MS absente : remplacée par Comic Relief, de même
largeur. » ; pastille `rgb(250, 250, 254)` ; icône `text`), puis la capture `bandeau.png` de T11, à décrire.

**Contraintes (recopiées) :**
- C-texte — Texte visible : libellés imposés mot pour mot (« Police Calibri absente : remplacée par Carlito, de même
  largeur. ») ; aucun « objet(s) », « vectoriel », « métrique », « police de substitution », « OCR », « BoardList »,
  « wasm » à l'écran ; l'essai du vocabulaire (PR 103) doit rester vert.
- C-zones — ni `board-io.ts`, ni `platform/board-list.ts` (OG89) ; `openPdfDocument` (`open-export.ts:57-68`) et les
  messages d'OG99 inchangés.
- C-tactile — le bandeau ne se touche pas et ne prend pas le focus (`pointer-events: none`, D17) : aucun élément
  interactif neuf ; si un élément interactif apparaissait, tactile d'abord (cibles ≥ 48 px, appui long), clavier ensuite.
- C-cli — aucune commande ni aucun rapport de la CLI ne change (champs facultatifs ignorés, D23) : `FORMAT_LOTS`, l'aide
  et `cli-essai.mjs` restent tels quels.
- C-seuils — aucun seuil changé, aucun test sauté ; `rb-css.test.ts` reste tel quel (règles existantes du bandeau inchangées).
- C-charge — tests ciblés seulement.
- C-commit — auteur jejeasterix, message anglais + `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; fichiers un par un.

**Interdits :** passer les lignes de police par `say` ou `notices` ; modifier une règle CSS existante du bandeau ;
toucher `workspace.ts` (T9).

**Terminé quand :** 4 fichiers de test verts, verts à garder verts, `tsc` web et CLI muets, commit fait. Rapport :
`Réutilisation : appelé apps/web/src/app/open-export.ts:19`, `… board-convert.ts:28`, `… ui/toast.ts:26`.

**Étapes :**

- [ ] **1. Écrire les tests qui échouent.** `board-convert.test.ts` (imports ajoutés : `import type { TextSpan } from "../core/api";`,
  `import { isShipped } from "../core/fonts";`, `import { encodeBoardList, type BoardListPage, type BoardObject } from "./board-io";`) :

```ts
  it("OH1 (D14, D15) : faces des segments nommés (groupes compris) une fois chacune, sans casse ; lignes d'avis avec available, aucune sans", async () => {
    const text = (spans: TextSpan[]): BoardObject => ({ kind: "text", m: [1, 0, 0, 1, 0, 0], x: 0, y: 0, boxWidth: 100, boxHeight: 20, size: 20, color: "#000000", spans });
    const page: BoardListPage = { background: null, objects: [
      text([{ text: "a", attrs: { font: "Calibri" } }, { text: "b", attrs: { font: "Calibri", bold: true } }, { text: "c", attrs: {} }]),
      { kind: "group", children: [text([{ text: "d", attrs: { font: "calibri" } }, { text: "e", attrs: { font: "Comic Sans MS", italic: true } }, { text: "f", attrs: { font: "  " } }])] },
    ] };
    const p = ports({ read: async () => [{ ...encodeBoardList([page]), warnings: [] }] });
    const file = { name: "x.iwb", blob: new Blob([enc("<iwb/>")]), format: "iwb" as const };
    const bare = await readBoardFile(file, deps(p));
    expect(bare.faces).toEqual([{ family: "Calibri", bold: false, italic: false }, { family: "Calibri", bold: true, italic: false }, { family: "Comic Sans MS", bold: false, italic: true }]);
    expect(bare.fontNotices).toEqual([]);
    const told = await readBoardFile(file, { ...deps(p), available: (f: string) => isShipped(f) });
    expect(told.fontNotices).toEqual(["Police Calibri absente : remplacée par Carlito, de même largeur.", "Police Comic Sans MS absente : remplacée par Comic Relief, de même largeur."]);
    bare.doc.free();
    told.doc.free();
  });
```

  `open-export.test.ts` (imports : `import { isShipped } from "../core/fonts";` ; l'import de `./board-io` devient
  `import { BOARD_OP, encodeBoardList, type BoardListPage, type BoardPorts } from "./board-io";`) :

```ts
  it("OH1 (D15, DA3) : faces et lignes de police remplies ; sans police : champs absents (comportement d'avant)", async () => {
    const page: BoardListPage = { background: null, objects: [{ kind: "text", m: [1, 0, 0, 1, 0, 0], x: 0, y: 0, boxWidth: 100, boxHeight: 20, size: 20, color: "#000000", spans: [{ text: "a", attrs: { font: "Calibri" } }] }] };
    const withFont = ports({ read: async () => [{ ...encodeBoardList([page]), warnings: [] }] });
    const file = { name: "Cours.iwb", blob: new Blob([enc("<iwb/>")]), format: "iwb" as const };
    const r = await openBoardDocument(file, { ...readDeps(withFont), available: (f: string) => isShipped(f) });
    expect(r.faces).toEqual([{ family: "Calibri", bold: false, italic: false }]);
    expect(r.fontNotices).toEqual(["Police Calibri absente : remplacée par Carlito, de même largeur."]);
    expect(r.notices).toEqual([]);
    const plain = await openBoardDocument(file, readDeps(onePage([])));
    expect(["faces" in plain, "fontNotices" in plain]).toEqual([false, false]);
    r.doc.free();
    plain.doc.free();
  });
```

  `toast.test.ts` (import complété : `fontNoticeToast, TOAST_LINE_MS, TOAST_MAX_LINES`) :

```ts
  it("OH1 (D16, H1-4) : fontNoticeToast : 3 lignes au plus, puis le reste ; durée TOAST_MS + 2 s par ligne au-delà de la première", () => {
    expect([TOAST_MAX_LINES, TOAST_LINE_MS]).toEqual([3, 2000]);
    expect(fontNoticeToast([])).toBeNull();
    expect(fontNoticeToast(["a"])).toEqual({ message: { tone: "info", text: "a", lines: [] }, ms: 4000 });
    expect(fontNoticeToast(["a", "b", "c"])).toEqual({ message: { tone: "info", text: "a", lines: ["b", "c"] }, ms: 8000 });
    expect(fontNoticeToast(["a", "b", "c", "d"])).toEqual({ message: { tone: "info", text: "a", lines: ["b", "c", "Et 1 autre police remplacée."] }, ms: 10000 });
    expect(fontNoticeToast(["a", "b", "c", "d", "e", "f"])?.message.lines).toEqual(["b", "c", "Et 3 autres polices remplacées."]);
  });
```

  `Toasts.test.tsx` :

```tsx
  it("OH1 (D16, D32) : variante info : data-tone, icône text, une ligne par police, aucun <b>", () => {
    const { container } = render(() => <Toasts />);
    showToast({ tone: "info", text: "Police Calibri absente : remplacée par Carlito, de même largeur.", lines: ["Police Comic Sans MS absente : remplacée par Comic Relief, de même largeur."] });
    const t = container.querySelector(".rb-toast")!;
    expect(t.getAttribute("data-tone")).toBe("info");
    expect(t.querySelector(".rb-toast-ok svg.rb-icon")?.getAttribute("data-icon")).toBe("text");
    expect(t.querySelector("[data-toast-text]")?.textContent).toBe("Police Calibri absente : remplacée par Carlito, de même largeur.");
    expect([...t.querySelectorAll("[data-toast-line]")].map((l) => l.textContent)).toEqual(["Police Comic Sans MS absente : remplacée par Comic Relief, de même largeur."]);
    expect(t.querySelector("b")).toBeNull();
  });
  it("OH1 : variante par défaut inchangée : ni data-tone ni ligne, icône check", () => {
    const { container } = render(() => <Toasts />);
    showToast({ text: "Envoyé au tableau :", strong: "page 2" });
    const t = container.querySelector(".rb-toast")!;
    expect([t.getAttribute("data-tone"), t.querySelectorAll("[data-toast-line]").length, t.querySelector(".rb-toast-ok svg.rb-icon")?.getAttribute("data-icon")]).toEqual([null, 0, "check"]);
  });
```

- [ ] **2. Lancer** la commande bornée → ÉCHEC attendu (`faces` indéfini, `fontNoticeToast is not a function`, `data-tone` absent).

- [ ] **3. Implémenter `board-convert.ts`** — imports : `import { fontNotices, type FaceKey } from "../core/fonts";` et
  `type BoardObject` ajouté à l'import de `./board-io`. Dans `BoardReadDeps`, dernier champ :

```ts
  /** OH1 (D12, D15) : famille disponible (installée ou livrée) ; absent (CLI) : aucune ligne de police. */
  readonly available?: (family: string) => boolean;
```

  Avant `readBoardFile` :

```ts
/** OH1 (D14) : faces `{ family, bold, italic }` distinctes des segments nommés des pages (groupes compris), dans l'ordre
 *  de lecture ; la clé ignore la casse et les blancs du bord ; nom vide ignoré. */
export function boardFaces(pages: readonly BoardListPage[]): FaceKey[] {
  const seen = new Map<string, FaceKey>();
  const walk = (objects: readonly BoardObject[]): void => {
    for (const o of objects) {
      if (o.kind === "group") walk(o.children);
      else if (o.kind === "text") {
        for (const s of o.spans) {
          const family = s.attrs.font?.trim() ?? "";
          if (family === "") continue;
          const face: FaceKey = { family, bold: s.attrs.bold === true, italic: s.attrs.italic === true };
          const key = `${family.toLowerCase()}|${face.bold}|${face.italic}`;
          if (!seen.has(key)) seen.set(key, face);
        }
      }
    }
  };
  for (const p of pages) walk(p.objects);
  return [...seen.values()];
}
```

  Type de retour de `readBoardFile` : `Promise<{ doc: CoreDocument; assets: AssetStore; warnings: string[]; faces: FaceKey[]; fontNotices: string[] }>` ;
  fin de la fonction :

```ts
  const faces = boardFaces(pages);
  const available = deps.available;
  const fontLines = available === undefined ? [] : fontNotices(faces.map((f) => f.family), available);
  return { doc: built.doc, assets: built.assets, warnings, faces, fontNotices: fontLines };
```

- [ ] **4. Implémenter `open-export.ts`** — `import type { FaceKey } from "../core/fonts";` ; dans `OpenedDocument` :

```ts
  /** OH1 (D14) : faces à charger avant l'onglet (tableaux blancs) ; absent : aucune. */
  readonly faces?: readonly FaceKey[];
  /** OH1 (D15, DA3) : lignes du bandeau des polices remplacées ; absent : aucune. La CLI les ignore. */
  readonly fontNotices?: readonly string[];
```

  Retour de `openBoardDocument` :

```ts
  return {
    doc: read.doc,
    assets: read.assets,
    tabName: boardTabName(file.name, file.format),
    notices: read.warnings.length > 0 ? [boardWarningsMessage(file.name, read.warnings)] : [],
    ...(read.faces.length > 0 ? { faces: read.faces } : {}),
    ...(read.fontNotices.length > 0 ? { fontNotices: read.fontNotices } : {}),
  };
```

- [ ] **5. Implémenter `toast.ts`** — `ToastMessage` :

```ts
export interface ToastMessage {
  readonly text: string;
  /** Partie en gras après le texte (« page N »). */
  readonly strong?: string;
  /** OH1 (D16, D32) : variante « info » (polices remplacées : pastille grise, icône text) ; absente : « envoyé ». */
  readonly tone?: "info";
  /** OH1 (D16) : lignes suivantes, une par police, en bloc sous `text`. */
  readonly lines?: readonly string[];
}
```

  Après `TOAST_MS` :

```ts
/** OH1 (D16, H1-4) : lignes de police montrées au plus, avant la ligne de reste. */
export const TOAST_MAX_LINES = 3;
/** OH1 (D16) : durée ajoutée par ligne au-delà de la première. */
export const TOAST_LINE_MS = 2000;

/** OH1 (D16) : bandeau des polices remplacées : 3 lignes au plus, puis « Et <n> autres polices remplacées. » (singulier
 *  pour une) ; durée `TOAST_MS` + 2 s par ligne au-delà de la première ; aucune ligne : null. */
export function fontNoticeToast(lines: readonly string[]): { readonly message: ToastMessage; readonly ms: number } | null {
  const first = lines[0];
  if (first === undefined) return null;
  const rest = lines.length - TOAST_MAX_LINES;
  const tail = rest <= 0 ? [] : [rest === 1 ? "Et 1 autre police remplacée." : `Et ${rest} autres polices remplacées.`];
  const shown = [...lines.slice(0, TOAST_MAX_LINES), ...tail];
  return { message: { tone: "info", text: first, lines: shown.slice(1) }, ms: TOAST_MS + TOAST_LINE_MS * (shown.length - 1) };
}
```

- [ ] **6. Implémenter `Toasts.tsx`** — import `For` ajouté (`import { For, Show, onMount, type JSX } from "solid-js";`) ;
  après `TOAST_ICON` : `/** OH1 (D16, D32) : icône de la variante info (Lucide text). */ const INFO_ICON = "text";` ;
  rendu du composant `Toast` (le `onMount` reste tel quel) :

```tsx
  const info = (): boolean => props.message.tone === "info";
  return (
    <div class="rb-toast" ref={el} data-tone={info() ? "info" : undefined}>
      <span class="rb-toast-ok" aria-hidden="true">
        <Icon name={info() ? INFO_ICON : TOAST_ICON} />
      </span>
      <span class="rb-toast-text">
        <span data-toast-text>{props.message.text}</span>
        <Show when={props.message.strong}>
          {(s) => (
            <>
              {" "}
              <b>{s()}</b>
            </>
          )}
        </Show>
        <For each={props.message.lines ?? []}>{(line) => <span data-toast-line>{line}</span>}</For>
      </span>
    </div>
  );
```

- [ ] **7. CSS** — dans `apps/web/src/ui/rb.css`, juste après `.rb-toast b { font-weight: 600; color: var(--rf-violet-700); }` :

```css
/* OH1 (D16, D32) : variante info du bandeau (polices remplacées) : pastille --rf-gray-100, icône text en --rf-gray-800,
   une ligne par police en bloc, 560 px au plus avec retour. */
.rb-toast[data-tone="info"] { align-items: flex-start; white-space: normal; max-inline-size: 560px; }
.rb-toast[data-tone="info"] .rb-toast-ok { background: var(--rf-gray-100); color: var(--rf-gray-800); }
.rb-toast[data-tone="info"] [data-toast-text],
.rb-toast[data-tone="info"] [data-toast-line] { display: block; }
```

- [ ] **8. Lancer** la commande bornée, les verts à garder (web et CLI) et les deux `tsc` → verts, muets.

- [ ] **9. Commit** — les 9 fichiers de la liste, un par un ; message
  `feat(import): board font notices and the info variant of the toast (OH1 T7)`.

---

<a id="tache-t8"></a>
### Tâche T8 — LibreOffice reçoit les polices livrées

**Objectif :** `write_profile` copie à plat les `.ttf` d'un dossier donné sous `<profil>/user/fonts/` (DA4, D21) ; le
dossier passe par `convert_granted` ; `roomboard-office` le lit dans `ROOMBOARD_FONTS` ; la coque le prend dans ses
ressources ; la CLI pose `ROOMBOARD_FONTS` sur `apps/web/public/fonts` du dépôt (D22). Démarre seulement si T4 a rendu
« H1-10 confirmée ».

**Fichiers :**
- Modifier : `crates/roomboard-shell/src/office.rs:310` (`write_profile`), `:511` (`run_libreoffice`), `:571`
  (`convert_granted`), tests `:873` et chaque appel de `convert_granted` des tests, tests ajoutés
- Modifier : `crates/roomboard-shell/src/bin/roomboard-office.rs:1-12` (commentaire), `:56`
- Modifier : `apps/desktop/src-tauri/src/main.rs:134-139` (`Office`), `:169`, `:602-607`
- Modifier : `apps/desktop/src-tauri/tauri.conf.json` (`bundle.resources`)
- Modifier : `apps/cli/src/office-node.ts:43`, `apps/cli/src/office-node.test.ts` (ajouts)

**Interfaces :**
- Consomme : T1 — dossier `apps/web/public/fonts/<famille>/*.ttf` ; T4 — verdict H1-10.
- Produit : `pub fn write_profile(profile: &Path, fonts: Option<&Path>) -> Result<(), ConvertError>` ;
  `pub fn convert_granted(g: &GrantedPaths, path: &Path, c: Option<&Converter>, work_root: &Path, fonts: Option<&Path>, timeout: Duration) -> Result<Converted, ConvertError>` ;
  variable `ROOMBOARD_FONTS` du binaire ; `export const FONTS_DIR: string` et `export const childEnv = (env: Env): NodeJS.ProcessEnv`
  dans `apps/cli/src/office-node.ts` — lus par T10.
- Réutilise (étendre) : `crates/roomboard-shell/src/office.rs:310` — `write_profile(profile: &Path, fonts: Option<&Path>) -> Result<(), ConvertError>` ;
  `convert_granted(g, path, c, work_root, fonts: Option<&Path>, timeout)`.
- Réutilise (étendre) : `crates/roomboard-shell/src/bin/roomboard-office.rs:56`, `apps/cli/src/office-node.ts:33` — `ROOMBOARD_FONTS` lu par le binaire, posé par `childEnv`.

**Test et commande bornée :**
`cd "$WT" && nice -n 19 cargo test -p roomboard-shell -j 2 --lib office::tests 2>&1 | grep -E "^test .*(profile|conversion_profile)|test result" | tail -n 12`
→ `test office::tests::profile_copies_shipped_fonts_flat ... ok`, `profile_without_fonts_has_no_fonts_dir ... ok`,
`profile_fonts_skip_symlinks ... ok`, `conversion_profile_holds_the_fonts ... ok`, `profile_has_the_six_values ... ok`,
`test result: ok.` (0 failed).
À garder verts : `libreoffice_args_are_a_fixed_list` (`:793`), `real_libreoffice_converts_docx_pptx_xlsx` (`:1177`), dans la même sortie.
Lint : `cd "$WT" && cargo fmt --all --check && nice -n 19 cargo clippy -p roomboard-shell -j 2 --all-targets -- -D warnings 2>&1 | tail -n 5`
→ `Finished`, aucun `error[`/`warning:`.
Binaire : `cd "$WT" && nice -n 19 cargo build -p roomboard-shell -j 2 --bin roomboard-office 2>&1 | tail -n 2` → `Finished`.
CLI : `cd "$WT" && pnpm --filter @roomboard/cli exec vitest run src/office-node.test.ts --reporter=verbose 2>&1 | tail -n 25`
→ `passed`, deux noms `OH1` présents ; `cd "$WT" && nice -n 19 pnpm --filter @roomboard/cli exec tsc --noEmit 2>&1 | tail -n 10` → muet.
Vocabulaire Rust : `cd "$WT" && pnpm --filter @roomboard/web exec vitest run src/vocabulaire-rust.test.ts 2>&1 | tail -n 6` → `passed`.

**Preuve visuelle :** aucune.

**Contraintes (recopiées) :**
- C-charge — Charge de la VM : aucune suite complète ; `cargo test -p roomboard-shell <filtre>` en `nice -n 19`, `-j 2`.
  Aucun `tauri build`, aucun build Android ; **la coque (`apps/desktop/src-tauri`) n'est pas compilée sur la VM** (hors
  workspace, H2-8) : sa modification reste mécanique et sa vérification va au PC et au Mac. `scripts/verifier.sh` reste à l'orchestrateur.
- C-seuils — Rien dans le Wasm (`roomboard-core`, `roomboard-formats`, `roomboard-wasm`, `roomboard-formats-wasm` non
  touchés) ; aucun seuil changé (`CONVERT_TIMEOUT`, `OFFICE_MAX_BYTES` inchangés), aucun test sauté.
- C-cli — CLI (D15 du profil) : aucune commande, aucune opération, aucun format ni champ ne change (D23) ; seul
  `office-node.ts` passe `ROOMBOARD_FONTS` ; `FORMAT_LOTS`, l'aide (`main.ts:59`) et `scripts/essais/cli-essai.mjs` restent tels quels.
- C-texte — aucune chaîne Rust montrée nouvelle ; `vocabulaire-rust.test.ts` vert.
- C-dl — aucune police installée dans le système ; les fichiers sont copiés dans le profil jetable, qui disparaît avec lui.
- C-commit — auteur jejeasterix, message anglais + `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; fichiers un par un.

**Interdits :** changer `libreoffice_args` (`:245`, liste fixe), `office/com.rs`, la ligne `racine :` de `--check` ;
suivre un lien symbolique du dossier des polices ; copier autre chose que des `.ttf`.

**Terminé quand :** tests Rust et CLI verts, fmt/clippy propres, binaire construit, commit fait. Rapport : sortie de la
commande bornée, `Réutilisation : appelé crates/roomboard-shell/src/office.rs:310 (étendu)`, `… bin/roomboard-office.rs:56`,
`… apps/cli/src/office-node.ts:33`, et la phrase « coque non compilée sur la VM (H2-8) : à vérifier sur PC et Mac ».

**Étapes :**

- [ ] **1. Écrire les tests Rust qui échouent** — dans `mod tests` de `office.rs`, après `profile_has_the_six_values` :

```rust
    /// OH1 (DA4, D21) : les `.ttf` du dossier donné sont copiés à plat sous `<profil>/user/fonts/` ; licences et autres
    /// fichiers laissés ; le profil garde ses six valeurs.
    #[test]
    fn profile_copies_shipped_fonts_flat() {
        let d = dir("polices");
        let src = d.join("fonts");
        fs::create_dir_all(src.join("carlito")).unwrap();
        fs::create_dir_all(src.join("liberation")).unwrap();
        fs::write(src.join("carlito").join("Carlito-Regular.ttf"), b"ttf-a").unwrap();
        fs::write(src.join("carlito").join("OFL.txt"), b"licence").unwrap();
        fs::write(src.join("liberation").join("LiberationSans-Bold.ttf"), b"ttf-b").unwrap();
        let p = d.join("profil");
        write_profile(&p, Some(&src)).expect("profil");
        let fonts = p.join("user").join("fonts");
        let mut names: Vec<String> = fs::read_dir(&fonts)
            .expect("dossier")
            .map(|e| e.expect("entrée").file_name().to_string_lossy().into_owned())
            .collect();
        names.sort();
        assert_eq!(names, ["Carlito-Regular.ttf", "LiberationSans-Bold.ttf"]);
        assert_eq!(fs::read(fonts.join("Carlito-Regular.ttf")).expect("copie"), b"ttf-a");
        assert!(p.join("user").join("registrymodifications.xcu").is_file());
    }

    /// OH1 : sans dossier, ou dossier absent, aucun `user/fonts/` (profil d'avant OH1).
    #[test]
    fn profile_without_fonts_has_no_fonts_dir() {
        let d = dir("sans-polices");
        write_profile(&d.join("a"), None).expect("profil");
        assert!(!d.join("a").join("user").join("fonts").exists());
        write_profile(&d.join("b"), Some(&d.join("absent"))).expect("profil");
        assert!(!d.join("b").join("user").join("fonts").exists());
    }

    /// OH1 : un lien symbolique du dossier des polices (fichier ou dossier) n'est jamais suivi.
    #[cfg(unix)]
    #[test]
    fn profile_fonts_skip_symlinks() {
        let d = dir("polices-lien");
        let src = d.join("fonts");
        fs::create_dir_all(&src).unwrap();
        fs::write(d.join("secret.ttf"), b"s").unwrap();
        std::os::unix::fs::symlink(d.join("secret.ttf"), src.join("lien.ttf")).unwrap();
        std::os::unix::fs::symlink(&d, src.join("boucle")).unwrap();
        write_profile(&d.join("profil"), Some(&src)).expect("profil");
        assert_eq!(fs::read_dir(d.join("profil").join("user").join("fonts")).expect("dossier").count(), 0);
    }

    /// OH1 (S4) : la conversion lance LibreOffice avec les polices dans son profil ; le profil disparaît ensuite.
    #[cfg(unix)]
    #[test]
    fn conversion_profile_holds_the_fonts() {
        let d = dir("conv-polices");
        let fonts = d.join("fonts");
        fs::create_dir_all(fonts.join("carlito")).unwrap();
        fs::write(fonts.join("carlito").join("Carlito-Regular.ttf"), b"ttf").unwrap();
        let conv = fake_converter(
            &d,
            "ls \"$(pwd)/profil/user/fonts\" > \"$d/polices.txt\"\nprintf '%%PDF-1.4' > \"$(pwd)/source.pdf\"",
        );
        let (g, src) = granted(&d, "diapos.pptx", b"PK\x03\x04x");
        let work = d.join("travail");
        let c = convert_granted(&g, &src, Some(&conv), &work, Some(&fonts), CONVERT_TIMEOUT).expect("converti");
        assert_eq!(fs::read_to_string(d.join("polices.txt")).expect("liste").trim(), "Carlito-Regular.ttf");
        assert!(!c.pdf.parent().expect("dossier").join("profil").exists());
        release_conversion(&g, &work, &c.id);
        assert_eq!(left_in(&work), 0);
    }
```

  Dans `profile_has_the_six_values` : `write_profile(&d.join("profil"), None).expect("profil");`. Chaque appel de
  `convert_granted(` des tests (liste : `grep -n "convert_granted(" crates/roomboard-shell/src/office.rs`) gagne `None,`
  juste avant son délai (`CONVERT_TIMEOUT` ou `Duration::from_secs(2)`).

- [ ] **2. Lancer** la commande bornée → ÉCHEC de compilation attendu (`this function takes 1 argument but 2 arguments were supplied`).

- [ ] **3. Implémenter dans `office.rs`** :

```rust
/// Écrit le profil jetable `<profil>/user/registrymodifications.xcu` (O10) avant le lancement ; OH1 (DA4) : avec
/// `fonts`, copie à plat ses `.ttf` (un niveau de sous-dossiers, liens jamais suivis) sous `<profil>/user/fonts/`, que
/// LibreOffice lit au démarrage. Dossier absent : aucune police, comme avant.
pub fn write_profile(profile: &Path, fonts: Option<&Path>) -> Result<(), ConvertError> {
    let user = profile.join("user");
    fs::create_dir_all(&user).map_err(io)?;
    fs::write(user.join("registrymodifications.xcu"), PROFILE_XCU).map_err(io)?;
    if let Some(src) = fonts.filter(|p| p.is_dir()) {
        let dest = user.join("fonts");
        fs::create_dir_all(&dest).map_err(io)?;
        copy_fonts(src, &dest, 0)?;
    }
    Ok(())
}

/// `.ttf` de `src` et de ses sous-dossiers directs, copiés à plat dans `dest` ; `file_type` ne suit pas les liens.
fn copy_fonts(src: &Path, dest: &Path, depth: u32) -> Result<(), ConvertError> {
    for entry in fs::read_dir(src).map_err(io)? {
        let entry = entry.map_err(io)?;
        let kind = entry.file_type().map_err(io)?;
        let path = entry.path();
        if kind.is_dir() && depth == 0 {
            copy_fonts(&path, dest, 1)?;
        } else if kind.is_file()
            && path
                .extension()
                .is_some_and(|e| e.eq_ignore_ascii_case("ttf"))
        {
            fs::copy(&path, dest.join(entry.file_name())).map_err(io)?;
        }
    }
    Ok(())
}
```

  `run_libreoffice` gagne `fonts: Option<&Path>` entre `dir: &Path` et `timeout: Duration`, et appelle
  `write_profile(&profile, fonts)?;`. `convert_granted` gagne `fonts: Option<&Path>` entre `work_root: &Path` et
  `timeout: Duration` (commentaire : `/// … OH1 (D22) : fonts : polices livrées copiées dans le profil LibreOffice ; ignoré par PowerPoint (COM).`)
  et appelle `run_libreoffice(program, &input, &dir, fonts, timeout)?`.

- [ ] **4. Binaire** — `roomboard-office.rs` : ajouter au commentaire de tête
  `//! \`ROOMBOARD_FONTS=<dossier>\` (OH1, D22) : polices copiées dans le profil LibreOffice de chaque conversion ; absent ou pas un dossier : aucune.` ;
  avant `fn describe` :

```rust
/// OH1 (D22) : dossier des polices livrées (`ROOMBOARD_FONTS`) ; absent ou pas un dossier : aucune.
fn fonts_dir() -> Option<PathBuf> {
    std::env::var_os("ROOMBOARD_FONTS")
        .map(PathBuf::from)
        .filter(|p| p.is_dir())
}
```

  et dans `convert` : `match convert_granted(&granted, input, c, root, fonts_dir().as_deref(), CONVERT_TIMEOUT) {`.

- [ ] **5. Coque** — `apps/desktop/src-tauri/src/main.rs` : champ de `Office` après `converter` :

```rust
    /// OH1 (D22) : polices livrées des ressources (`fonts/`), copiées dans chaque profil LibreOffice ; absent : aucune.
    fonts: Option<PathBuf>,
```

  dans `app.manage(Office { … })`, après `converter: …,` :

```rust
                fonts: app
                    .path()
                    .resolve("fonts", tauri::path::BaseDirectory::Resource)
                    .ok()
                    .filter(|p| p.is_dir()),
```

  dans `convert_office`, l'appel devient `office::convert_granted(&granted, &PathBuf::from(path), office.converter.as_ref(), &office.root, office.fonts.as_deref(), CONVERT_TIMEOUT)`.
  `tauri.conf.json`, dans `bundle`, après la ligne `"icon": […],` :

```json
    "resources": { "../../web/public/fonts/": "fonts/" },
```

  Contrôle sans compiler la coque : `cd "$WT" && node scripts/controle-hors-ligne.mjs /nonexistent apps/desktop/src-tauri/tauri.conf.json 2>&1 | tail -n 3`
  ne doit citer aucune erreur de CSP (seule l'absence du dist est attendue) ; `node -e 'JSON.parse(require("fs").readFileSync("apps/desktop/src-tauri/tauri.conf.json","utf8"))'` → code 0.

- [ ] **6. CLI** — tests qui échouent dans `apps/cli/src/office-node.test.ts` (import complété : `childEnv, FONTS_DIR`) :

```ts
describe("polices livrées (OH1, D22)", () => {
  it("OH1 : childEnv pose ROOMBOARD_FONTS sur apps/web/public/fonts du dépôt ; une valeur donnée l'emporte", () => {
    expect(FONTS_DIR.endsWith(join("apps", "web", "public", "fonts"))).toBe(true);
    expect(existsSync(join(FONTS_DIR, "carlito", "Carlito-Regular.ttf"))).toBe(true);
    expect(childEnv({})["ROOMBOARD_FONTS"]).toBe(process.env["ROOMBOARD_FONTS"] ?? FONTS_DIR);
    expect(childEnv({ ROOMBOARD_FONTS: "/ailleurs" })["ROOMBOARD_FONTS"]).toBe("/ailleurs");
  });
  it("OH1 : le binaire reçoit ROOMBOARD_FONTS à la conversion", async () => {
    const dir = tmpDir();
    const env = { ROOMBOARD_OFFICE: fakeBinary(dir, { check: 0, convert: `printf '%%PDF-1.7 %s' "$ROOMBOARD_FONTS" > "$2"; exit 0` }) };
    const pdf = await convertOfficeFile(join(dir, "x.pptx"), env);
    expect(new TextDecoder().decode(await pdf.arrayBuffer())).toBe(`%PDF-1.7 ${process.env["ROOMBOARD_FONTS"] ?? FONTS_DIR}`);
  });
});
```

  Puis dans `office-node.ts`, remplacer la ligne `const childEnv = …` (l. 43) par :

```ts
/** OH1 (D22) : polices livrées lues sur place par roomboard-office (profil LibreOffice jetable), jamais copiées ici. */
export const FONTS_DIR = fileURLToPath(new URL("apps/web/public/fonts", REPO));
/** Environnement du binaire : `ROOMBOARD_FONTS` par défaut, puis celui du processus, puis `env` (l'appelant l'emporte). */
export const childEnv = (env: Env): NodeJS.ProcessEnv => ({ ROOMBOARD_FONTS: FONTS_DIR, ...process.env, ...env });
```

- [ ] **7. Lancer** toutes les commandes de « Test et commande bornée » → vertes.

- [ ] **8. Commit** — `crates/roomboard-shell/src/office.rs`, `crates/roomboard-shell/src/bin/roomboard-office.rs`,
  `apps/desktop/src-tauri/src/main.rs`, `apps/desktop/src-tauri/tauri.conf.json`, `apps/cli/src/office-node.ts`,
  `apps/cli/src/office-node.test.ts` ; message `feat(office): give the shipped fonts to the LibreOffice profile (OH1 T8)`.

---

<a id="tache-t9"></a>
### Tâche T9 — Branchement : page, sessions, espace de travail, vignettes

**Objectif :** la page crée un chargeur (D11, D12) ; chaque session passe la porte au moteur (`SessionShared.fonts`,
D13) ; l'espace de travail attend au plus 2 s les faces d'un tableau blanc avant l'onglet (D14), montre le bandeau des
polices (D16), redessine chaque onglet à l'arrivée d'une face et prévient ses abonnés (`onFontsReady`) ; `App.tsx` ne
gagne qu'un abonnement qui refait les vignettes.

**Fichiers :**
- Modifier : `apps/web/src/main.ts:209-226` (chargeur, `shared`), `:371-410` (`createWorkspace`)
- Modifier : `apps/web/src/app/board-session.ts:70-108` (`SessionShared`), `:337-347` (`chooseRenderer`)
- Modifier : `apps/web/src/app/workspace.ts:87-160` (`WorkspaceDeps`), `:161-250` (`Workspace`), `:264-270`, `:598-616` (`openBoard`), `:866`, `:898-905` (`dispose`)
- Modifier : `apps/web/src/app/workspace.test.ts` (`fakeSession` : `redraw`, `SetupOptions.fonts`, `describe` ajouté)
- Modifier : `apps/web/src/ui/App.tsx:126-139` (abonnement), `apps/web/src/ui/App.test.tsx` (faux espace de travail, test ajouté)

**Interfaces :**
- Consomme : T5 — `createFontLoader`, `FontLoader` ; T6 — `FontGate`, `Canvas2DOptions.fonts` ; T7 — `OpenedDocument.faces`,
  `OpenedDocument.fontNotices`, `BoardReadDeps.available`, `fontNoticeToast`, `showToast` ; T2 — `isShipped` (tests).
- Produit : `WorkspaceDeps.fonts?: FontLoader` ; `Workspace.onFontsReady(cb: () => void): () => void` ;
  `export const FONT_WAIT_MS = 2000` (workspace.ts) ; `SessionShared.fonts?: FontGate` ; dans `main.ts`, la constante
  `fonts` (le chargeur de la page) — lue par T12.
- Réutilise : `apps/web/src/platform/font-probe.ts:10` — `createFontProbe(ctx)` (sonde « installée » passée au chargeur).
- Réutilise : `apps/web/src/app/board-session.ts:228-234`, `:334` — même patron que les images (redessin à l'arrivée),
  appelé par l'espace de travail : `engine.redraw()` de chaque onglet.
- Réutilise (étendre) : `apps/web/src/app/workspace.ts` (`createWorkspace`) — ajout `onFontsReady(cb: () => void): () => void` ; dépendance facultative `fonts?: FontLoader`.
- Réutilise : `apps/web/src/ui/page-thumbs.ts:96`, `apps/web/src/ui/App.tsx:128` — `invalidate(pages)` depuis un abonnement `ws.onFontsReady`.

**Test et commande bornée :**
`cd "$WT" && pnpm --filter @roomboard/web exec vitest run src/app/workspace.test.ts src/ui/App.test.tsx --reporter=verbose 2>&1 | grep -E "OH1|Test Files|Tests " | tail -n 10`
→ trois lignes `OH1` de `workspace.test.ts`, une de `App.test.tsx`, `Test Files  2 passed (2)`.
À garder vert (zone touchée) : `cd "$WT" && pnpm --filter @roomboard/web exec vitest run src/app/board-session.test.ts src/vocabulaire.test.ts 2>&1 | tail -n 6` → `2 passed`.
Types : `cd "$WT" && nice -n 19 pnpm --filter @roomboard/web exec tsc --noEmit 2>&1 | tail -n 20` → aucune sortie.

**Preuve visuelle :** l'interface change (bandeau à l'import) : lectures et captures par T10 et T11.

**Contraintes (recopiées) :**
- C-zones — `workspace.ts` : `.roomboard` et PDF (`:530`, `:543-559`) sans avis neuf (D15) ; ni `board-io.ts` ni
  `board-list.ts` ; `openPdfDocument` inchangé ; fenêtre d'annotation non branchée (D34, `annotate-start.ts:34`) ;
  peintres d'export de `main.ts:163`, `:343` sans porte (D13).
- C-texte — aucun texte visible neuf hors des libellés de T7 ; vocabulaire vert.
- C-tactile — aucun élément interactif neuf (bandeau non interactif, D17).
- C-cli — aucune commande ni aucun rapport de la CLI ne change.
- C-seuils — aucun seuil changé, aucun test sauté.
- C-charge — tests ciblés seulement ; `verifier.sh` à l'orchestrateur.
- C-commit — auteur jejeasterix, message anglais + `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; fichiers un par un.

**Interdits :** abonner chaque session au chargeur (le relais est l'espace de travail, D13) ; passer le chargeur à
`exportPainterOptions` ; attendre les faces pour un PDF ou un `.roomboard` (D14) ; toucher les lignes `installed` d'OG99
(elles ne sont pas dans cette base ; T12).

**Terminé quand :** tests verts, `tsc` muet, commit fait. Rapport : `Réutilisation : appelé
apps/web/src/platform/font-probe.ts:10`, `… board-session.ts:334 (redraw)`, `… workspace.ts (étendu)`,
`… page-thumbs.ts:96`.

**Étapes :**

- [ ] **1. Écrire les tests qui échouent** — `workspace.test.ts` : `afterEach` ajouté à l'import existant de `vitest`
  (`import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";`), imports ajoutés `import { isShipped, type FaceKey } from "../core/fonts";`,
  `import type { FontLoader } from "../platform/font-loader";`, `import { clearToast, currentToast } from "../ui/toast";`,
  et `FONT_WAIT_MS` ajouté à l'import de `./workspace`. Dans `fakeSession`, dans `engine`, ajouter `redraw: vi.fn(),`.
  Dans `SetupOptions` : `readonly fonts?: WorkspaceDeps["fonts"];` ; dans `setupWorkspace` :
  `...(o.fonts ? { fonts: o.fonts } : {}),`. Puis :

```ts
describe("espace de travail : polices livrées (OH1, D13 à D16)", () => {
  afterEach(() => clearToast());
  const fontPage = (): BoardListPage => ({ background: null, objects: [{ kind: "text", m: [1, 0, 0, 1, 0, 0], x: 0, y: 0, boxWidth: 200, boxHeight: 30, size: 24, color: "#000000", spans: [{ text: "Bonjour", attrs: { font: "Calibri" } }, { text: " classe", attrs: { font: "Comic Sans MS", bold: true } }] }] });
  const boardPorts = (pages: BoardListPage[]): BoardPorts => ({
    unzip: async () => [],
    unbamboo: async () => [],
    zip: async () => new Uint8Array(),
    read: async (files) => files.map(() => ({ ...encodeBoardList(pages), warnings: [] })),
    readFlipchart: async () => ({ ...encodeBoardList(pages), warnings: [] }),
    readOlf: async () => ({ ...encodeBoardList(pages), warnings: [], total: 1 }),
    write: async () => [],
  });
  function fakeFonts() {
    const loads: { faces: readonly FaceKey[]; ms: number }[] = [];
    const ready = new Set<() => void>();
    let release = (): void => undefined;
    const loader: FontLoader = {
      want: vi.fn(),
      load: vi.fn((faces: readonly FaceKey[], ms: number) => {
        loads.push({ faces, ms });
        return new Promise<void>((ok) => {
          release = ok;
        });
      }),
      epoch: () => 0,
      available: (f: string) => isShipped(f),
      onReady: (cb: () => void) => {
        ready.add(cb);
        return () => {
          ready.delete(cb);
        };
      },
    };
    return { loader, loads, release: () => release(), fire: () => { for (const cb of [...ready]) cb(); }, listeners: () => ready.size };
  }
  const iwb = { name: "Cours.iwb", blob: new Blob(['<?xml version="1.0"?><iwb/>']), format: "iwb" as const };

  it("OH1 (D14, D16) : .iwb aux polices absentes : faces attendues (2000 ms au plus) avant l'onglet, puis bandeau info, aucune boîte", async () => {
    const f = fakeFonts();
    const ws = await setupWorkspace({ board: boardPorts([fontPage()]), fonts: f.loader });
    const opening = ws.openBoard(iwb);
    await vi.waitFor(() => expect(f.loads).toHaveLength(1));
    expect(FONT_WAIT_MS).toBe(2000);
    expect(f.loads[0]).toEqual({ faces: [{ family: "Calibri", bold: false, italic: false }, { family: "Comic Sans MS", bold: true, italic: false }], ms: FONT_WAIT_MS });
    expect(ws.tabs.list()).toHaveLength(1);
    f.release();
    expect(await opening).toBe(true);
    expect(ws.tabs.list()).toHaveLength(2);
    expect(currentToast()).toEqual({ tone: "info", text: "Police Calibri absente : remplacée par Carlito, de même largeur.", lines: ["Police Comic Sans MS absente : remplacée par Comic Relief, de même largeur."] });
    expect(shell.notify).not.toHaveBeenCalled();
  });
  it("OH1 (D15) : sans chargeur : onglet ouvert sans attente ni bandeau (comportement d'avant)", async () => {
    const ws = await setupWorkspace({ board: boardPorts([fontPage()]) });
    expect(await ws.openBoard(iwb)).toBe(true);
    expect(currentToast()).toBeNull();
  });
  it("OH1 (D13) : face prête : chaque onglet redessiné avant les abonnés de onFontsReady ; désabonné et dispose : plus d'écoute", async () => {
    const f = fakeFonts();
    const ws = await setupWorkspace({ fonts: f.loader });
    await ws.newBlank();
    const order: boolean[] = [];
    const stop = ws.onFontsReady(() => order.push(boards.every((b) => vi.mocked(b.board.engine.redraw).mock.calls.length === 1)));
    f.fire();
    expect([boards.length, order]).toEqual([2, [true]]);
    stop();
    f.fire();
    expect(order).toHaveLength(1);
    ws.dispose();
    expect(f.listeners()).toBe(0);
  });
});
```

  `App.test.tsx` : dans `fakeWorkspace`, après `onClipboard: …,` ajouter
  `onFontsReady: vi.fn((_cb: () => void) => fontsStop),` et, en tête de `fakeWorkspace`, `const fontsStop = vi.fn();`.
  Test ajouté dans le `describe` principal :

```tsx
  it("OH1 (D13) : App s'abonne une fois à onFontsReady ; l'appel refait les vignettes sans erreur ; démontage : désabonné", () => {
    const { workspace } = renderApp();
    const sub = vi.mocked(workspace.onFontsReady);
    expect(sub).toHaveBeenCalledTimes(1);
    expect(() => sub.mock.calls[0]![0]()).not.toThrow();
    const stop = sub.mock.results[0]!.value as ReturnType<typeof vi.fn>;
    for (const d of disposers.splice(0)) d();
    expect(stop).toHaveBeenCalledTimes(1);
  });
```

- [ ] **2. Lancer** la commande bornée → ÉCHEC attendu (`FONT_WAIT_MS` indéfini, `onFontsReady` absent, aucun bandeau).

- [ ] **3. `board-session.ts`** — `import type { FontGate } from "../engine/render/canvas2d";` ; dernier champ de `SessionShared` :

```ts
  /** OH1 (D13, DA2) : porte des polices livrées passée au moteur ; absente : faces déjà chargées seules. */
  readonly fonts?: FontGate;
```

  Dans l'appel de `chooseRenderer` (l. 337), après `...(shared.transparent === true ? { transparent: true } : {}),` :
  `...(shared.fonts === undefined ? {} : { fonts: shared.fonts }),`.

- [ ] **4. `workspace.ts`** — imports : `import type { FontLoader } from "../platform/font-loader";` et
  `import { fontNoticeToast, showToast } from "../ui/toast";`. Avant `export interface WorkspaceDeps` :

```ts
/** OH1 (D14, H2-2) : attente au plus, avant l'onglet d'un tableau blanc, des faces livrées qu'il cite. */
export const FONT_WAIT_MS = 2000;
```

  Dernier champ de `WorkspaceDeps` :

```ts
  /** OH1 (D11 à D16) : chargeur des polices livrées de la page ; absent (tests) : ni attente, ni bandeau des polices. */
  readonly fonts?: FontLoader;
```

  Dans `Workspace`, après `onClipboard(cb: () => void): () => void;` :

```ts
  /** OH1 (D13) : une face livrée est arrivée, tous les onglets déjà redessinés ; rend le désabonnement. */
  onFontsReady(cb: () => void): () => void;
```

  Dans `createWorkspace`, juste après `let shown: TabSession | null = null;` :

```ts
  // OH1 (D13, DA2) : une face livrée arrivée redessine chaque onglet, puis prévient les abonnés (vignettes de l'interface).
  const fontWatchers = new Set<() => void>();
  const stopFonts =
    deps.fonts?.onReady(() => {
      for (const t of tabs.list()) t.session.board.engine.redraw();
      for (const cb of [...fontWatchers]) cb();
    }) ?? ((): void => undefined);
```

  `openBoard` (l. 598-616) devient :

```ts
    async openBoard(file) {
      const name = baseName(file.name);
      const board = deps.board;
      if (board === undefined) return false;
      if (tabs.full()) {
        await say(TOO_MANY_TABS);
        return false;
      }
      const fonts = deps.fonts;
      let opened: OpenedDocument;
      try {
        opened = await openBoardDocument(
          { ...file, name },
          { core, ports: board, makeAssets, decode: deps.decode ?? ((b, k) => decodeImage(b, k)), now: deps.now, appVersion: APP_VERSION, ...(fonts === undefined ? {} : { available: (f: string) => fonts.available(f) }) },
        );
      } catch (e) {
        await say(messageOf(e)); // « Ouverture impossible (<nom>) : … », composé par openBoardDocument
        return false;
      }
      // OH1 (D14) : premier dessin à la bonne largeur : faces livrées attendues au plus FONT_WAIT_MS.
      if (fonts !== undefined && opened.faces !== undefined) await fonts.load(opened.faces, FONT_WAIT_MS);
      if ((await addTab(opened.doc, { name: opened.tabName, target: null }, opened.assets)) === null) return false;
      // OH1 (D16, DA3) : polices remplacées dans le bandeau, sans rien arrêter.
      const fontToast = fontNoticeToast(opened.fontNotices ?? []);
      if (fontToast !== null) showToast(fontToast.message, fontToast.ms);
      for (const n of opened.notices) await say(n); // après l'onglet, comme avant (D4)
      return true;
    },
```

  Après `onClipboard: (cb) => clipboard.onChange(cb),` :

```ts
    onFontsReady(cb) {
      fontWatchers.add(cb);
      return () => {
        fontWatchers.delete(cb);
      };
    },
```

  Dans `dispose()`, après `stopTabs();` : `stopFonts();` puis `fontWatchers.clear();`.

- [ ] **5. `main.ts`** — imports : `import { createFontLoader } from "./platform/font-loader";` et
  `import { createFontProbe } from "./platform/font-probe";`. Juste après `const measure = measureOrFallback(measureCtx);` :

```ts
  // OH1 (D11, D12, DA2) : polices livrées chargées à la demande ; disponible = installée (sonde d'OG99) ou livrée.
  const fontProbe = measureCtx === null ? (): boolean => false : createFontProbe(measureCtx);
  const fonts = createFontLoader({
    set: document.fonts,
    face: (family, url, d) => new FontFace(family, `url("${url}")`, d),
    // vocabulaire : dossier des fichiers de l'application, jamais montré
    base: new URL("fonts/", document.baseURI).href,
    installed: fontProbe,
  });
```

  Dans `shared`, après `measure,` : `fonts,`. Dans l'objet passé à `createWorkspace`, après `pdf,` : `fonts,`.

- [ ] **6. `App.tsx`** — juste après le `onCleanup` qui libère `thumbsOf` (l. 136-139) :

```ts
  // OH1 (D13, H2-7) : une face livrée arrivée refait toutes les miniatures ; l'état relu relance leur demande.
  const stopFonts = ws.onFontsReady(() => {
    for (const [t, c] of thumbsOf) c.invalidate(t.board.doc.pageIds());
    const shownTab = ws.tabs.active()?.session;
    if (shownTab !== undefined) setState(shownTab.board.engine.state());
  });
  onCleanup(stopFonts);
```

- [ ] **7. Lancer** la commande bornée, les verts à garder et `tsc` → verts, muet.

- [ ] **8. Commit** — `apps/web/src/main.ts`, `apps/web/src/app/board-session.ts`, `apps/web/src/app/workspace.ts`,
  `apps/web/src/app/workspace.test.ts`, `apps/web/src/ui/App.tsx`, `apps/web/src/ui/App.test.tsx` ; message
  `feat(app): wire the font loader to sessions, workspace and thumbnails (OH1 T9)`.

---

<a id="tache-t10"></a>
### Tâche T10 — Essai navigateur S2 à S5 et relevés

**Objectif :** l'essai `scripts/essais/oh1-polices-navigateur.mjs` prouve S2, S3, S5 dans Chromium sur l'application
construite, et S4 avec `--office` (D27 à D29) ; la fabrique `iwbPolices` ; l'essai entre dans la liste e2e de
`verifier.sh` (sans `--office`) ; les relevés vont dans `docs/essais/oh1-polices.md`.

**Fichiers :**
- Créer : `scripts/essais/oh1-polices-navigateur.mjs`
- Modifier : `scripts/essais/fabriques/tableaux.mjs` (ajout de `POLICES_IWB`, `iwbPolices`), `scripts/essais/fabriques/tableaux.d.mts`
- Modifier : `apps/web/src/platform/fabrique-tableaux.test.ts` (ajout)
- Modifier : `scripts/verifier.sh:158-159` (après la ligne `echo "C13 tableaux : OK"`)
- Modifier : `docs/essais/oh1-polices.md` (sections ajoutées)

**Interfaces :**
- Consomme : T4 — `pptxCalibri`, `PPTX_BOX_WIDTH_PT`, `PPTX_FONT_PT` ; T8 — binaire `target/debug/roomboard-office` et
  `ROOMBOARD_FONTS` ; T9 — application branchée (bandeau `.rb-toast[data-tone="info"]`, `[data-toast-text]`,
  `[data-toast-line]`) ; T1 — `apps/web/public/fonts/` copié dans `dist/fonts/`.
- Produit : `POLICES_IWB: readonly { family: string; text: string; x: number; y: number }[]`, `iwbPolices(zip: Zip): Uint8Array`
  (tableaux.mjs) ; l'essai, ses fonctions `spy`, `scenario(context, base, o)`, `officeScenario(page)`, `shippedWidth`,
  `download`, la constante `LINE` — étendus par T11 et T12.
- Réutilise (étendre) : `scripts/essais/fabriques/tableaux.mjs:8` (`iwbZip`) — ajout `iwbPolices(zip): Buffer`.
- Réutilise : `scripts/essais/commun.mjs:201` (`dropFile`) — tel quel (`choosePdf` d'OG99 : T12).

**Test et commande bornée :**
`cd "$WT" && pnpm --filter @roomboard/web exec vitest run src/platform/fabrique-tableaux.test.ts --reporter=verbose 2>&1 | tail -n 12`
→ `passed`, nom `iwbPolices` présent.
Construction (une fois) : `cd "$WT" && nice -n 19 pnpm --filter @roomboard/web build 2>&1 | tail -n 5` → `built in`, et
`ls apps/web/dist/fonts/carlito/Carlito-Regular.ttf` existe ; `cd "$WT" && nice -n 19 cargo build -p roomboard-shell -j 2 --bin roomboard-office 2>&1 | tail -n 2` → `Finished`.
Essai : `cd "$WT" && node scripts/essais/oh1-polices-navigateur.mjs --office 2>&1 | tail -n 45` → lignes `ok — S2 …`,
`ok — S3 …`, `ok — S4 …`, `ok — S5 …`, dernière ligne `OH1 polices : OK` (code 0). Sans `--office` : même fin.

**Preuve visuelle :** lectures d'abord, faites par l'essai : texte du bandeau = « Police Comic Sans MS absente : remplacée
par Comic Relief, de même largeur. » et « Police Calibri absente : remplacée par Carlito, de même largeur. » ;
`.rb-toasts` `role="status"`, `pointer-events: none` ; pastille `rgb(250, 250, 254)`, icône `text` ; largeur dessinée =
largeur de la face livrée à 0,5 px près. Captures : T11.

**Contraintes (recopiées) :**
- C-charge — aucune suite complète ; une construction web en `nice -n 19` et le binaire `roomboard-office` seulement ;
  aucun `tauri build`, aucun build Android ; `--office` hors `verifier.sh` ; `scripts/verifier.sh` reste à l'orchestrateur
  (la tâche n'ajoute qu'une ligne à sa liste e2e).
- C-texte — l'essai lit les libellés imposés mot pour mot.
- C-seuils — aucun seuil changé dans un autre essai ; aucun essai retiré de `verifier.sh`.
- C-zones — ni `board-io.ts`, ni `board-list.ts`, ni lecteurs Rust ; `commun.mjs` tel quel.
- C-tactile — le geste de S5 est un toucher (`touchscreen.tap`), clavier ensuite.
- C-commit — auteur jejeasterix, message anglais + `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; fichiers un par un.

**Interdits :** écrire une capture (T11) ; suivre un `.pptx`, un `.iwb` ou un PDF dans le dépôt ; assouplir une
vérification de l'essai pour le faire passer (un écart se rapporte) ; toucher la partie PDF (T12).

**Terminé quand :** test de la fabrique vert, essai `--office` → `OH1 polices : OK`, `verifier.sh` cite l'essai, relevés
écrits dans le document, commit fait. Rapport : sortie complète de l'essai (lignes `ok —` et `relevé —`),
`Réutilisation : appelé scripts/essais/fabriques/tableaux.mjs:8 (étendu)`, `… commun.mjs:201 (dropFile)`.

**Étapes :**

- [ ] **1. Test de la fabrique qui échoue** — `fabrique-tableaux.test.ts` (import complété : `iwbPolices, POLICES_IWB`) :

```ts
  it("OH1 : iwbPolices : 2 pages ; page 1 : Comic Sans MS, Calibri, Times New Roman, Arial ; Calibri aussi en page 2", () => {
    const xml = dec(unzipSync(iwbPolices(zipSync))["content.xml"]!);
    expect(xml.match(/<svg:page /g)).toHaveLength(2);
    expect(POLICES_IWB.map((f) => f.family)).toEqual(["Comic Sans MS", "Calibri", "Times New Roman", "Arial"]);
    for (const f of POLICES_IWB) expect(xml).toContain(`font-family="${f.family}">${f.text}</svg:textarea>`);
    expect(xml.match(/font-family="Calibri"/g)).toHaveLength(2);
  });
```

- [ ] **2. Lancer** la commande de la fabrique → ÉCHEC attendu `iwbPolices is not a function`.

- [ ] **3. Fabrique** — à la fin de `scripts/essais/fabriques/tableaux.mjs` :

```js
/** OH1 (S2, S3, S5) : textes du .iwb des polices (unités du viewbox 960 × 540, échelle 2 à l'import). */
export const POLICES_IWB = Object.freeze([
  Object.freeze({ family: "Comic Sans MS", text: "Comic Sans MS : le vif renard brun saute", x: 200, y: 150 }),
  Object.freeze({ family: "Calibri", text: "Calibri : maman mange un melon mûr", x: 200, y: 220 }),
  Object.freeze({ family: "Times New Roman", text: "Times New Roman : le vif renard brun", x: 200, y: 290 }),
  Object.freeze({ family: "Arial", text: "Arial : le vif renard brun saute", x: 200, y: 360 }),
]);

/** OH1 : .iwb ZIP de 2 pages : page 1, les quatre textes de `POLICES_IWB` (28 px) ; page 2, un texte en Calibri. */
export function iwbPolices(zip) {
  const area = (f) => `<svg:textarea x="${f.x}" y="${f.y}" width="700" height="50" font-size="28" fill="black" font-family="${f.family}">${f.text}</svg:textarea>`;
  const xml = `${IWB_HEAD}<svg:svg viewbox="0 0 960 540"><svg:pageset><svg:page id="p1">${POLICES_IWB.map(area).join("")}</svg:page><svg:page id="p2">${area({ family: "Calibri", text: "Calibri, page 2 : retour sans requête", x: 200, y: 150 })}</svg:page></svg:pageset></svg:svg></iwb>`;
  return Buffer.from(zip({ "content.xml": enc(xml) }));
}
```

  Dans `tableaux.d.mts` :

```ts
export const POLICES_IWB: readonly { readonly family: string; readonly text: string; readonly x: number; readonly y: number }[];
export function iwbPolices(zip: Zip): Uint8Array;  // OH1 : 2 pages, Comic Sans MS, Calibri, Times New Roman, Arial
```

- [ ] **4. Lancer** la commande de la fabrique → verte.

- [ ] **5. Écrire l'essai** `scripts/essais/oh1-polices-navigateur.mjs` :

```js
#!/usr/bin/env node
// Essai OH1 au navigateur (cadrage oh1-polices, S2 à S5) : polices livrées de même largeur, chargées à la demande.
// S2 : polices.iwb (Comic Sans MS, Calibri, Times New Roman, Arial) déposé : bandeau d'avis non bloquant, faces Comic
// Relief et Carlito chargées avant le premier dessin de l'onglet, largeurs dessinées = largeurs des faces livrées, noms
// de la source gardés dans le document. S3 : aucune requête fonts/ au démarrage ; temps du dépôt à l'onglet dessiné ;
// second fichier sans requête neuve ; .roomboard en Calibri ouvert dans une page neuve (face retardée de 3 s) : texte et
// miniature refaits à l'arrivée de la face. S5 : outil Texte au doigt sur le texte en Calibri : zone en Carlito, ligne
// à sa place à la sortie ; page 2 puis page 1 : aucune requête neuve. --office (S4, hors verifier.sh) : pptxCalibri
// converti par roomboard-office sans puis avec ROOMBOARD_FONTS. Application construite servie avec la CSP de la coque,
// Chromium headless, repli (`?fichiers=repli`), heure figée ; toute requête hors de 127.0.0.1 est comptée et coupée.
// Usage : node scripts/essais/oh1-polices-navigateur.mjs [--office]   Code : 0 réussi, 1 échec, 2 outil absent.
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { coqueCsp, DIST, dropFile, Echec, foldOptions, frames, gitSha, item, loadPlaywright, openSideOf, pageTo, ROOT, serve, stageBox, TAB, VIEWPORT, zipEntries } from "./commun.mjs";
import { PPTX_BOX_WIDTH_PT, PPTX_FONT_PT, pptxCalibri } from "./fabriques/office.mjs";
import { iwbPolices, POLICES_IWB } from "./fabriques/tableaux.mjs";

const LABEL = "OH1 polices";
const FIXED = new Date("2026-11-29T08:00:00.000Z");
const WEB = createRequire(join(ROOT, "apps", "web", "package.json"));
const { zipSync } = WEB("fflate");
const FONTS = join(ROOT, "apps", "web", "public", "fonts");
/** Échelle des .iwb fabriqués : viewbox 960 × 540 → page de 1920 × 1080. */
const IWB_SCALE = 2;
const LINE = Object.freeze({
  comic: "Police Comic Sans MS absente : remplacée par Comic Relief, de même largeur.",
  calibri: "Police Calibri absente : remplacée par Carlito, de même largeur.",
  times: "Police Times New Roman absente : remplacée par Liberation Serif, de même largeur.",
  arial: "Police Arial absente : remplacée par Liberation Sans, de même largeur.",
});
const COMIC = POLICES_IWB.find((f) => f.family === "Comic Sans MS");
const CALIBRI = POLICES_IWB.find((f) => f.family === "Calibri");
/** S4 : texte sans ligature fi/fl, découpé en mots pour composer les paragraphes de pptxCalibri. */
const TEXTE = "Le matin la classe ouvre le grand cahier de sciences et chacun note ce qu il observe dans le jardin de l ecole les graines poussent sous la pluie douce les enfants mesurent chaque tige avec une regle rouge puis dessinent les feuilles sur une page blanche le maitre explique pourquoi la lumiere aide la plante a grandir et pourquoi l eau descend vers les racines profondes ensuite chaque groupe compare ses mesures avec celles des autres groupes et cherche une raison aux differences observees la cloche sonne et tout le monde range calmement le materiel dans la grande armoire du couloir avant de sortir dans la cour pour jouer au ballon sous le soleil revenu apres la pluie du matin le lendemain les enfants reviennent voir les tiges et constatent avec joie que certaines ont encore pousse pendant la nuit tandis que d autres restent petites et vertes au bord du chemin de terre";

/** Espion posé avant tout script de la page : chaque fillText non vide (texte, police, largeur mesurée, position,
 *  translation, heure, toile de scène ou non, familles chargées à cet instant). */
function spy() {
  const log = [];
  window.__oh1 = log;
  const proto = CanvasRenderingContext2D.prototype;
  const fill = proto.fillText;
  proto.fillText = function (text, x, y, ...rest) {
    const s = String(text);
    if (s !== "") {
      const loaded = [];
      for (const f of document.fonts) if (f.status === "loaded") loaded.push(f.family.replace(/"/g, ""));
      const m = this.getTransform();
      log.push({ text: s, font: this.font, width: this.measureText(s).width, x, y, e: m.e, f: m.f, t: performance.now(), scene: this.canvas.id === "scene", loaded });
    }
    return fill.call(this, text, x, y, ...rest);
  };
}

/** Largeur de `text` dans la face livrée `family`, au style et à la taille de `font` (police lue sur la toile). */
const shippedWidth = (page, font, text, family) =>
  page.evaluate(([font, text, family]) => {
    const m = /^(.*?)(\d+(?:\.\d+)?)px\s/.exec(font);
    const ctx = document.createElement("canvas").getContext("2d");
    ctx.font = `${m[1]}${m[2]}px "${family}"`;
    return ctx.measureText(text).width;
  }, [font, text, family]);

const fontEntries = (page) =>
  page.evaluate(() => performance.getEntriesByType("resource").filter((e) => e.name.includes("/fonts/")).map((e) => ({ file: e.name.split("/fonts/")[1], start: Math.round(e.startTime), ms: Math.round(e.duration) })));
const drawn = (page, text) => page.evaluate((t) => window.__oh1.filter((e) => e.scene && e.text === t), text);
const waitDrawn = (page, text, family = null) =>
  page.waitForFunction(([t, f]) => window.__oh1.some((e) => e.scene && e.text === t && (f === null || e.loaded.includes(f))), [text, family], { timeout: 30000 }).catch(() => {
    throw new Echec(`« ${text} » jamais dessiné${family === null ? "" : ` avec ${family} chargée`}`);
  });
async function download(page, act, file) {
  const dl = page.waitForEvent("download");
  await act();
  await (await dl).saveAs(file);
  return file;
}
const camera = async (page) => {
  const [zoom, tx, ty] = ((await page.getAttribute("#stage", "data-camera")) ?? "").split(",").map(Number);
  return { zoom, tx, ty };
};

async function scenario(context, base, o) {
  const page = await context.newPage();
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
    if (!cond) throw new Echec(`${msg} ; avis : ${JSON.stringify(dialogs)} ; erreurs : ${errors.join(" | ")}`);
    console.log(`ok — ${msg}`);
  };
  const releve = (msg) => console.log(`relevé — ${msg}`);
  const tabs = () => page.locator(TAB).count();

  // S3 : démarrage sans requête fonts/.
  await foldOptions(page);
  await page.goto(base);
  await page.waitForSelector("#stage");
  await frames(page);
  await page.waitForTimeout(500);
  check((await fontEntries(page)).length === 0, "S3 : démarrage : aucune requête fonts/");

  // S2 : polices.iwb.
  const t0 = await page.evaluate(() => performance.now());
  await dropFile(page, "#stage", "polices.iwb", iwbPolices(zipSync));
  await waitDrawn(page, CALIBRI.text);
  await waitDrawn(page, COMIC.text);
  check((await tabs()) === 2, "S2 : polices.iwb ouvert dans un nouvel onglet");
  const firstCal = (await drawn(page, CALIBRI.text))[0];
  const firstComic = (await drawn(page, COMIC.text))[0];
  check(firstComic.loaded.includes("Comic Relief") && firstCal.loaded.includes("Carlito"), "S2 : Comic Relief et Carlito chargées avant le premier dessin de l'onglet (D14)");
  releve(`S3 : premier import : dépôt → onglet dessiné : ${Math.round(firstCal.t - t0)} ms`);
  for (const e of await fontEntries(page)) releve(`S3 : ${e.file} : ${e.ms} ms (début ${e.start} ms)`);
  const toast = page.locator('.rb-toast[data-tone="info"]');
  await toast.waitFor({ state: "visible", timeout: 10000 });
  const lines = await toast.locator("[data-toast-text], [data-toast-line]").allTextContents();
  releve(`S2 : bandeau : ${JSON.stringify(lines)}`);
  check(lines.includes(LINE.comic) && lines.includes(LINE.calibri), `S2 : bandeau : « ${LINE.comic} » et « ${LINE.calibri} »`);
  check(lines.every((l) => Object.values(LINE).includes(l)), `S2 : bandeau : seulement des lignes attendues (${lines.length})`);
  const style = await page.evaluate(() => {
    const box = document.querySelector(".rb-toasts");
    const ok = document.querySelector('.rb-toast[data-tone="info"] .rb-toast-ok');
    return { role: box.getAttribute("role"), pe: getComputedStyle(box).pointerEvents, bg: getComputedStyle(ok).backgroundColor, icon: ok.querySelector("svg")?.getAttribute("data-icon") };
  });
  check(style.role === "status" && style.pe === "none", "S2 : bandeau non bloquant (role=status, pointer-events: none)");
  check(style.bg === "rgb(250, 250, 254)" && style.icon === "text", `S2 : variante info : pastille --rf-gray-100, icône text (${style.bg}, ${style.icon})`);
  check(dialogs.length === 0, "S2 : aucune boîte : rien n'arrête l'utilisateur");
  if (o.onToast) await o.onToast(page);
  await frames(page);
  for (const [f, family] of [[COMIC, "Comic Relief"], [CALIBRI, "Carlito"]]) {
    const last = (await drawn(page, f.text)).at(-1);
    const want = await shippedWidth(page, last.font, f.text, family);
    check(Math.abs(last.width - want) < 0.5, `S2 : ${f.family} dessinée avec ${family} (${last.width.toFixed(1)} px, attendu ${want.toFixed(1)})`);
  }
  if (o.onDrawn) await o.onDrawn(page);
  const saved = await download(page, () => page.keyboard.press("Control+s"), join(o.tmp, "polices.roomboard"));
  const bytes = await readFile(saved);
  const all = Buffer.concat([...zipEntries(bytes).values()]);
  check(all.includes("Comic Sans MS") && all.includes("Calibri") && !all.includes("Comic Relief"), "S2 : le document garde « Comic Sans MS » et « Calibri » (D3)");

  // S3 : second fichier.
  const n1 = (await fontEntries(page)).length;
  const before = (await drawn(page, CALIBRI.text)).length;
  const t1 = await page.evaluate(() => performance.now());
  await dropFile(page, "#stage", "polices-2.iwb", iwbPolices(zipSync));
  await page.waitForFunction(([t, n]) => window.__oh1.filter((e) => e.scene && e.text === t).length > n, [CALIBRI.text, before], { timeout: 30000 });
  check((await tabs()) === 3, "S3 : second fichier en Calibri ouvert");
  releve(`S3 : second fichier : dépôt → onglet dessiné : ${Math.round((await drawn(page, CALIBRI.text))[before].t - t1)} ms`);
  check((await fontEntries(page)).length === n1, "S3 : second fichier : aucune requête fonts/ neuve");

  // S5 : outil Texte au doigt sur le texte en Calibri.
  await frames(page);
  const cal0 = (await drawn(page, CALIBRI.text)).at(-1);
  await page.click(item("text"));
  const c = await camera(page);
  const box = await stageBox(page);
  const [wx, wy] = [(CALIBRI.x + 20) * IWB_SCALE, (CALIBRI.y + 12) * IWB_SCALE];
  await page.touchscreen.tap(box.x + wx * c.zoom + c.tx, box.y + wy * c.zoom + c.ty);
  await page.waitForSelector("#texte-edition", { state: "visible", timeout: 5000 });
  const zoneFonts = await page.$eval("#texte-edition", (z) => [z, ...z.querySelectorAll("span")].map((e) => getComputedStyle(e).fontFamily).join(" | "));
  check(zoneFonts.includes("Carlito"), `S5 : zone d'édition en Carlito (${zoneFonts})`);
  await page.keyboard.press("End");
  await page.keyboard.type(" ok");
  await page.keyboard.press("Escape");
  await frames(page);
  const cal1 = await page.evaluate((p) => window.__oh1.filter((e) => e.scene && e.text.startsWith(p)).at(-1), CALIBRI.text.slice(0, 12));
  check(cal1.x === cal0.x && cal1.y === cal0.y && cal1.e === cal0.e && cal1.f === cal0.f, "S5 : à la sortie de la zone, la ligne reste à sa place");
  const w1 = await shippedWidth(page, cal1.font, cal1.text, "Carlito");
  check(Math.abs(cal1.width - w1) < 0.5, `S5 : texte dessiné en Carlito après l'écriture (« ${cal1.text} »)`);
  await page.click(item("select"));
  const n2 = (await fontEntries(page)).length;
  await pageTo(page, 2);
  await frames(page);
  await pageTo(page, 1);
  await frames(page);
  check((await fontEntries(page)).length === n2, "S5 : page 2 puis page 1 : aucune requête fonts/ neuve");

  // S3 : .roomboard en Calibri, page neuve, face retardée de 3 s : texte et miniature refaits à l'arrivée.
  const fresh = await context.newPage();
  await fresh.route("**/fonts/**", async (route) => {
    await new Promise((ok) => setTimeout(ok, 3000));
    await route.continue();
  });
  await foldOptions(fresh);
  await fresh.goto(base);
  await fresh.waitForSelector("#stage");
  await openSideOf(fresh, ".rb-pages-list");
  await dropFile(fresh, "#stage", "polices.roomboard", bytes);
  await waitDrawn(fresh, CALIBRI.text);
  const early = await drawn(fresh, CALIBRI.text);
  check(!early[0].loaded.includes("Carlito"), "S3 : .roomboard ouvert sans attendre la face (D14)");
  await fresh.waitForFunction(() => document.querySelectorAll(".rb-pages-list img").length >= 2, null, { timeout: 15000 });
  const src0 = await fresh.locator(".rb-pages-list img").first().getAttribute("src");
  await waitDrawn(fresh, CALIBRI.text, "Carlito");
  await frames(fresh);
  const late = (await drawn(fresh, CALIBRI.text)).at(-1);
  const w2 = await shippedWidth(fresh, late.font, late.text, "Carlito");
  check(Math.abs(late.width - w2) < 0.5, "S3 : texte du .roomboard redessiné en Carlito dès l'arrivée de la face (D13)");
  await fresh.waitForFunction((s) => document.querySelector(".rb-pages-list img")?.getAttribute("src") !== s, src0, { timeout: 15000 }).catch(() => {
    throw new Echec("S3 : miniature non refaite à l'arrivée de Carlito");
  });
  check(true, "S3 : miniature refaite à l'arrivée de la face (D13)");
  await fresh.close();
  return page;
}

/** S4 (--office) : paragraphes composés dans la page avec Carlito livrée, pptxCalibri converti sans puis avec polices. */
async function officeScenario(page, tmp) {
  const check = (cond, msg) => {
    if (!cond) throw new Echec(msg);
    console.log(`ok — ${msg}`);
  };
  const bin = join(ROOT, "target", "debug", process.platform === "win32" ? "roomboard-office.exe" : "roomboard-office");
  if (!existsSync(bin)) throw new Echec("S4 : roomboard-office absent (cargo build -p roomboard-shell --bin roomboard-office)");
  const words = TEXTE.split(/\s+/);
  const paragraphs = await page.evaluate(async ({ words, W, size }) => {
    const f = new FontFace("Carlito", 'url("fonts/carlito/Carlito-Regular.ttf")');
    await f.load();
    document.fonts.add(f);
    const ctx = document.createElement("canvas").getContext("2d");
    ctx.font = `${size}px Carlito`;
    const m = (s) => ctx.measureText(s).width;
    const greedy = (i) => {
      let line = words[i];
      let j = i + 1;
      while (j < words.length && m(`${line} ${words[j]}`) <= W) line = `${line} ${words[j++]}`;
      return { line, next: j };
    };
    const ok = (l, next) => {
      const w = m(l);
      return w >= 0.9 * W && w <= 0.95 * W && (next >= words.length || m(`${l} ${words[next]}`) > 1.02 * W);
    };
    const out = [];
    for (let i = 0; i < words.length && out.length < 3; ) {
      const a = greedy(i);
      const b = a.next < words.length ? greedy(a.next) : null;
      if (b !== null && ok(a.line, a.next) && ok(b.line, b.next)) {
        out.push([a.line, b.line]);
        i = b.next;
      } else i++;
    }
    return out;
  }, { words, W: PPTX_BOX_WIDTH_PT, size: PPTX_FONT_PT });
  check(paragraphs.length === 3, "S4 : 3 paragraphes de 2 lignes à 90-95 % de la zone, composés avec Carlito livrée");
  const expected = paragraphs.flat();
  const dir = join(tmp, "office");
  const input = join(dir, "calibri.pptx");
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });
  await writeFile(input, pptxCalibri(zipSync, paragraphs));
  const pdfjs = await import(pathToFileURL(WEB.resolve("pdfjs-dist/legacy/build/pdf.mjs")).href);
  const linesOf = async (bytes) => {
    const doc = await pdfjs.getDocument({ data: new Uint8Array(bytes), isEvalSupported: false, verbosity: 0 }).promise;
    const tc = await (await doc.getPage(1)).getTextContent();
    const rows = new Map();
    for (const it of tc.items) {
      if (!("str" in it) || it.str === "") continue;
      const y = Math.round(it.transform[5]);
      if (!rows.has(y)) rows.set(y, []);
      rows.get(y).push(it);
    }
    const out = [...rows.entries()].sort((a, b) => b[0] - a[0]).map(([, items]) => {
      items.sort((a, b) => a.transform[4] - b.transform[4]);
      let s = "";
      let end = null;
      for (const it of items) {
        if (end !== null && it.transform[4] - end > 0.1 * PPTX_FONT_PT) s += " ";
        s += it.str;
        end = it.transform[4] + it.width;
      }
      return s.replace(/\s+/g, " ").trim();
    }).filter((l) => l !== "");
    await doc.destroy();
    return out;
  };
  const convert = async (tag, fonts) => {
    const out = join(dir, `${tag}.pdf`);
    const cache = join(dir, `cache-${tag}`);
    const env = { ...process.env, XDG_CACHE_HOME: cache, ROOMBOARD_FONTS: fonts ? FONTS : "" };
    execFileSync(bin, [input, out], { env, encoding: "utf8", timeout: 240000 });
    const conv = join(cache, "roomboard-office", "conversions");
    check(!existsSync(conv) || readdirSync(conv).length === 0, `S4 ${tag} : profil jetable et dossier de conversion disparus`);
    const bytes = await readFile(out);
    return { lines: await linesOf(bytes), carlito: /\/BaseFont\s*\/[A-Z]{6}\+Carlito/.test(bytes.toString("latin1")) };
  };
  const before = await convert("sans", false);
  console.log(`relevé — S4 sans polices : ${JSON.stringify(before.lines)}`);
  check(JSON.stringify(before.lines) !== JSON.stringify(expected), "S4 : sans ROOMBOARD_FONTS, au moins un paragraphe aux lignes différentes (sinon mesure non probante)");
  const after = await convert("avec", true);
  console.log(`relevé — S4 avec polices : ${JSON.stringify(after.lines)}`);
  check(JSON.stringify(after.lines) === JSON.stringify(expected), "S4 : avec ROOMBOARD_FONTS, lignes égales aux lignes prévues");
  check(after.carlito, "S4 : police du texte nommée Carlito dans le PDF");
}

async function main() {
  console.log(`sha ${gitSha()}`);
  const office = process.argv.includes("--office");
  if (!existsSync(join(DIST, "index.html"))) {
    console.error(`${LABEL} : ÉCHEC — apps/web/dist absent : lancer d'abord pnpm --filter @roomboard/web build`);
    return 1;
  }
  if (!existsSync(join(DIST, "fonts", "carlito", "Carlito-Regular.ttf"))) {
    console.error(`${LABEL} : ÉCHEC — polices livrées absentes de apps/web/dist/fonts`);
    return 1;
  }
  const pw = await loadPlaywright();
  if (!pw) {
    console.error(`${LABEL} : outil absent — Playwright introuvable (npx -y playwright@1.65.1 --version, ou PLAYWRIGHT_MODULE=…)`);
    return 2;
  }
  const server = await serve({ headers: { "Content-Security-Policy": coqueCsp() } });
  const base = `http://127.0.0.1:${server.address().port}/?fichiers=repli`;
  const tmp = await mkdtemp(join(tmpdir(), "roomboard-oh1-"));
  let browser = null;
  try {
    try {
      browser = await pw.chromium.launch({ args: ["--no-sandbox"] });
    } catch (e) {
      console.error(`${LABEL} : outil absent — Chromium de Playwright : ${e instanceof Error ? e.message.split("\n")[0] : e}`);
      return 2;
    }
    const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 1, hasTouch: true, acceptDownloads: true });
    const external = [];
    await context.route("**/*", (route) => {
      const u = new URL(route.request().url());
      if (u.hostname === "127.0.0.1") return route.continue();
      external.push(u.href);
      return route.abort();
    });
    await context.addInitScript(spy);
    await context.clock.setFixedTime(FIXED);
    const page = await scenario(context, base, { tmp });
    if (office) await officeScenario(page, tmp);
    if (external.length > 0) throw new Echec(`requêtes hors de 127.0.0.1 : ${external.join(", ")}`);
    console.log("ok — zéro requête hors de 127.0.0.1 pendant tout l'essai");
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

  Si le texte importé ne tient pas sur une ligne (l'espion ne voit pas le texte entier), élargir `width` de `iwbPolices`
  jusqu'à 740 au plus et le dire au rapport ; si `#texte-edition` ne s'ouvre pas au toucher, décaler le point touché à
  l'intérieur du texte (`+ 20`, `+ 12`) et le dire ; aucune vérification ne s'assouplit.

- [ ] **6. Construire et lancer** : construction web, binaire, puis `node scripts/essais/oh1-polices-navigateur.mjs --office`
  → `OH1 polices : OK`.

- [ ] **7. `verifier.sh`** — après `  echo "C13 tableaux : OK"` :

```bash
  node scripts/essais/oh1-polices-navigateur.mjs
  echo "OH1 polices : OK"
```

- [ ] **8. Relevés** — ajouter à `docs/essais/oh1-polices.md` :

```markdown
## Mesures S2 à S5 (VM, Chromium headless, `scripts/essais/oh1-polices-navigateur.mjs --office`)

Commit mesuré : <sha de la ligne `sha`>.

| mesure | valeur |
|---|---|
| requêtes `fonts/` au démarrage | 0 |
| premier import (polices.iwb) : dépôt → onglet dessiné | <ms> |
| chargement de `comic-relief/ComicRelief-Regular.ttf` | <ms> |
| chargement de `carlito/Carlito-Regular.ttf` | <ms> |
| second fichier : dépôt → onglet dessiné | <ms> ; requêtes neuves : 0 |
| lignes du bandeau | <tableau JSON de la ligne `relevé — S2 : bandeau`> |
| S4 sans polices | <lignes> |
| S4 avec polices | <lignes> (= lignes prévues, police Carlito) |

## Ce que les mesures ne prouvent pas

Arial, Times New Roman et Courier New : sur la VM, Liberation est déjà installée (alias de fontconfig) ; avant et après
OH1 sont égaux, le bandeau peut ne pas les citer. Leur preuve est le test de la pile (`core/fonts.test.ts`) et le
rapport de largeur du PDF (S1). Windows et macOS (WKWebView, H1-7) ne sont pas mesurés ici ; la coque (ressources
`fonts/`, H2-8) se vérifie sur le PC et le Mac.

## Taille livrée

`du -sb apps/web/public/fonts` : <octets> octets, 26 fichiers TTF et 5 licences (OFL-1.1 seulement).
```

  Remplacer chaque `<…>` par la ligne `relevé —` correspondante de la sortie, et `du -sb` lancé à ce moment.

- [ ] **9. Commit** — `scripts/essais/oh1-polices-navigateur.mjs`, `scripts/essais/fabriques/tableaux.mjs`,
  `scripts/essais/fabriques/tableaux.d.mts`, `apps/web/src/platform/fabrique-tableaux.test.ts`, `scripts/verifier.sh`,
  `docs/essais/oh1-polices.md` ; message `test(e2e): OH1 fonts browser test, S2 to S5, and measurements (OH1 T10)`.

---

<a id="tache-t11"></a>
### Tâche T11 — Captures 2x avant/après

**Objectif :** captures 2x (D31) dans `docs/design/captures/imports-polices/` : `.iwb` en Comic Sans MS avant et après,
bandeau d'avis ; par les options `--captures` et `--avant <dist>` de l'essai, jamais par `verifier.sh`.

**Fichiers :**
- Modifier : `scripts/essais/oh1-polices-navigateur.mjs` (commentaire de tête, `main`, fonction `before` ajoutée)
- Créer : `docs/design/captures/imports-polices/avant-iwb.png`, `apres-iwb.png`, `bandeau.png`
- Modifier : `docs/essais/oh1-polices.md` (section « Captures »)

**Interfaces :**
- Consomme : T10 — `scenario(context, base, o)` avec ses crochets `o.onToast(page)` et `o.onDrawn(page)`, `spy`,
  `CALIBRI`, `POLICES_IWB`, `iwbPolices`.
- Produit : constante `OUT` (dossier des captures) et options `--captures`, `--avant <dist>` — lues par T12.
- Réutilise : `scripts/essais/dist-avant.sh` — `dist-avant.sh <dossier>` (construction « avant » = base du morceau).

**Test et commande bornée :**
`cd "$WT" && bash scripts/essais/dist-avant.sh ~/.cache/tmp/oh1-avant 2>&1 | tail -n 2` → `dist-avant : …` ;
`cd "$WT" && nice -n 19 pnpm --filter @roomboard/web build 2>&1 | tail -n 3` → `built in` ;
`cd "$WT" && node scripts/essais/oh1-polices-navigateur.mjs --captures --avant ~/.cache/tmp/oh1-avant 2>&1 | tail -n 12`
→ lignes `relevé — avant : …` puis `OH1 polices : OK` ;
`file docs/design/captures/imports-polices/*.png` → 3 PNG, `apres-iwb.png` et `avant-iwb.png` en 2560 × 1800.

**Preuve visuelle :** lectures d'abord (faites par l'essai, voir T10 : libellés du bandeau, pastille `rgb(250, 250, 254)`,
icône `text`, largeurs = faces livrées), puis les trois captures, à décrire au rapport : `avant-iwb.png` (Comic Sans MS
et Calibri dans le repli, largeurs autres), `apres-iwb.png` (Comic Relief et Carlito, bandeau en bas à droite),
`bandeau.png` (pastille grise, icône `text`, une ligne par police, 16 px, ≤ 560 px de large). La porte visuelle de fin
de lot (D32) reste à l'orchestrateur.

**Contraintes (recopiées) :**
- C-captures — Captures 2x avant/après dans `docs/design/captures/imports-polices/` (outil de capture du dépôt : option
  `--captures` de l'essai) ; aucune capture écrite sans l'option.
- C-charge — une construction web et `dist-avant.sh` en `nice` ; aucun `tauri build` ; `verifier.sh` à l'orchestrateur
  et sans option de capture.
- C-texte — l'essai relit les libellés imposés mot pour mot.
- C-commit — auteur jejeasterix, message anglais + `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; fichiers un par un (les PNG compris).

**Interdits :** réécrire une capture d'un autre chantier ; capturer à 1x ; changer une vérification de T10.

**Terminé quand :** 3 PNG 2x commités, essai `--captures` → `OH1 polices : OK`, section écrite, commit fait. Rapport :
description des trois captures, lignes `relevé — avant`, `Réutilisation : appelé scripts/essais/dist-avant.sh`.

**Étapes :**

- [ ] **1. Options** — dans l'essai : ajouter `resolve` à l'import de `node:path` (`import { join, resolve } from "node:path";`) ;
  après `const FONTS = …` : `const OUT = join(ROOT, "docs", "design", "captures", "imports-polices");` ; compléter la
  ligne `// Usage :` du commentaire de tête : `[--office] [--captures] [--avant <dist>]` et ajouter
  `// --captures : captures 2x dans docs/design/captures/imports-polices/ ; --avant <dist> : capture 2x « avant » d'une autre construction (dist-avant.sh), sans vérification.`
- [ ] **2. Capture « avant »** — avant `async function main()` :

```js
/** Capture « avant » (D31) : polices.iwb déposé dans une construction sans OH1, à 2x, sans vérification ; relève les
 *  largeurs dessinées. */
async function before(browser, dist) {
  const server = await serve({ dist, headers: { "Content-Security-Policy": coqueCsp() } });
  try {
    const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 2, acceptDownloads: true });
    await context.route("**/*", (r) => (new URL(r.request().url()).hostname === "127.0.0.1" ? r.continue() : r.abort()));
    await context.addInitScript(spy);
    await context.clock.setFixedTime(FIXED);
    const page = await context.newPage();
    await foldOptions(page);
    await page.goto(`http://127.0.0.1:${server.address().port}/?fichiers=repli`);
    await page.waitForSelector("#stage");
    await dropFile(page, "#stage", "polices.iwb", iwbPolices(zipSync));
    await page.waitForFunction(() => document.querySelectorAll('[role="tab"][data-tab]').length === 2, null, { timeout: 30000 });
    await page.waitForTimeout(1500);
    await frames(page);
    await page.screenshot({ path: join(OUT, "avant-iwb.png") });
    for (const f of POLICES_IWB) {
      const e = (await drawn(page, f.text)).at(-1);
      console.log(`relevé — avant : ${f.family} : ${e ? `${e.width.toFixed(1)} px (${e.font})` : "ligne coupée"}`);
    }
    await context.close();
  } finally {
    server.close();
  }
}
```

- [ ] **3. `main`** — après `const office = …` :

```js
  const captures = process.argv.includes("--captures");
  const avantAt = process.argv.indexOf("--avant");
  const avant = avantAt === -1 ? null : resolve(process.argv[avantAt + 1] ?? "");
  if (avant !== null && !existsSync(join(avant, "index.html"))) {
    console.error(`${LABEL} : ÉCHEC — --avant attend un dist construit (scripts/essais/dist-avant.sh <dossier>)`);
    return 1;
  }
  if (captures || avant !== null) await mkdir(OUT, { recursive: true });
```

  Le contexte devient `deviceScaleFactor: captures ? 2 : 1` ; juste après le lancement de Chromium :
  `if (avant !== null) await before(browser, avant);` ; l'appel du scénario devient :

```js
    const page = await scenario(context, base, {
      tmp,
      ...(captures
        ? {
            onToast: (p) => p.locator(".rb-toast").screenshot({ path: join(OUT, "bandeau.png") }),
            onDrawn: (p) => p.screenshot({ path: join(OUT, "apres-iwb.png") }),
          }
        : {}),
    });
```

- [ ] **4. Lancer** les commandes de « Test et commande bornée » → `OH1 polices : OK`, 3 PNG. Relancer aussi l'essai sans
  option → `OH1 polices : OK` et `git status --short docs/design/captures` inchangé par cette seconde passe.
- [ ] **5. Section du document** — ajouter à `docs/essais/oh1-polices.md` :

```markdown
## Captures (2x, `--captures --avant <dist>`)

| fichier | ce qu'on voit |
|---|---|
| `docs/design/captures/imports-polices/avant-iwb.png` | <description> |
| `docs/design/captures/imports-polices/apres-iwb.png` | <description> |
| `docs/design/captures/imports-polices/bandeau.png` | <description> |

Largeurs dessinées avant OH1 : <lignes `relevé — avant` copiées>.
```

  Chaque `<description>` : une phrase écrite en regardant l'image (police vue, place du bandeau, lignes).

- [ ] **6. Commit** — `scripts/essais/oh1-polices-navigateur.mjs`, les 3 PNG, `docs/essais/oh1-polices.md` ; message
  `docs(design): 2x before and after captures of imported fonts (OH1 T11)`.

---

<a id="tache-t12"></a>
### Tâche T12 — PDF modifiable (attend OG99 dans origin/main)

**Objectif :** dernière vague (D1, DA5). La disponibilité (D12) passe à `pickFont` d'OG99 (`installed`) ; la fabrique
`pdfPolicesLargeurs` (D38) écrit des `Widths` et un `FontDescriptor` sans police incluse ; l'essai prouve S1 (D27) :
ligne Calibri entière après, coupée avant ; largeurs de Calibri, Cambria, Comic Sans MS à 2 % près ; enregistré puis
rouvert en Carlito sans avis ; captures `pdf-avant.png` et `pdf-apres.png`.

**Précondition (arrêt sinon) :** `cd "$WT" && git merge-base --is-ancestor origin/main HEAD && test -f apps/web/src/app/pdf-editable.ts && grep -q "installed: installedFont" apps/web/src/main.ts && grep -q "export async function pdfPolices" scripts/essais/fabriques/pdf.mjs && echo PRET`
→ `PRET`. Sinon : aucun changement, rapport « attend OG99 dans origin/main ».

**Patron à ne pas reprendre :** `pdfPolices` d'OG99 (`scripts/essais/fabriques/pdf.mjs`, fonction `pdfPolices`, sur la
branche d'OG99 `~/.cache/tmp/og99-wt/scripts/essais/fabriques/pdf.mjs:139-160`) : police citée sans `Widths` ni
`FontDescriptor`, pdf.js y prend ses propres largeurs (D25) — ni la modifier, ni s'en servir pour S1. Ne pas réécrire
`pickFont`, `withFonts` ni les messages d'OG99 (`apps/web/src/app/pdf-editable.ts:43-50`). **Chemin de référence :** le
même patron d'écriture que `pdfPolices` (dictionnaire `TrueType` WinAnsi, `newFontDictionary`, `pushOperators`), avec
`FirstChar 32`, `LastChar 255`, `Widths` lues par `ttfFace` (T3) et un `FontDescriptor` sans `FontFile2`.

**Fichiers :**
- Modifier : `apps/web/src/main.ts` (ligne `installed: installedFont,` d'OG99 et, s'ils deviennent inutiles, `installedFont` et son contexte)
- Modifier : `scripts/essais/fabriques/pdf.mjs` (ajout), `scripts/essais/fabriques/pdf.d.mts` (ajout)
- Modifier : `apps/web/src/platform/fabrique-pdf.test.ts` (ajout)
- Modifier : `scripts/essais/oh1-polices-navigateur.mjs` (S1, `--pdf-avant <dist>`)
- Modifier : `docs/essais/oh1-polices.md` (section S1)
- Créer : `docs/design/captures/imports-polices/pdf-avant.png`, `pdf-apres.png`

**Interfaces :**
- Consomme : T3 — `ttfFace(bytes): TtfFace` ; T9 — constante `fonts` (chargeur) de `main.ts`, `fonts.available(f)` ;
  T10/T11 — `spy`, `drawn`, `shippedWidth`, `download`, `LINE`, `OUT`, `--captures` ; OG99 — `choosePdf(page, mode)` de
  `commun.mjs`, `PdfDrawLib` de `pdf.d.mts`, le message `fontReplacedMessage` dit par `say`.
- Produit : `POLICES_LARGEURS: readonly { base: string; family: string; fichier: string; size: number; text: string }[]`,
  `pdfPolicesLargeurs(lib: PdfDrawLib, faces: Readonly<Record<string, Uint8Array>>): Promise<Uint8Array>` (clés de
  `faces` = `fichier`).
- Réutilise : `apps/web/src/core/fonts.ts:73` — `pickFont(family, genre, installed)` appelé avec la disponibilité (D12) :
  `installed: (f) => fonts.available(f)`.
- Réutilise (étendre) : `scripts/essais/fabriques/pdf.mjs` (`pdfPolices`, OG99) — n'écrit pas de `Widths` (D25) ;
  ajout `pdfPolicesLargeurs(lib, faces: Readonly<Record<string, Uint8Array>>): Promise<Uint8Array>`.
- Réutilise : `scripts/essais/dist-avant.sh` — « avant » = `main` avec OG99.
- Réutilise : `scripts/essais/commun.mjs:201` (`dropFile`), `choosePdf` (OG99) — tels quels.

**Test et commande bornée :**
`cd "$WT" && pnpm --filter @roomboard/web exec vitest run src/platform/fabrique-pdf.test.ts --reporter=verbose 2>&1 | tail -n 20`
→ `passed`, nom `pdfPolicesLargeurs` présent.
À garder verts (effet de bord : `pickFont` choisit Carlito, D12) : `cd "$WT" && pnpm --filter @roomboard/web exec vitest run src/app/pdf-editable.test.ts src/core/fonts.test.ts 2>&1 | tail -n 6` → `2 passed`.
Types : `cd "$WT" && nice -n 19 pnpm --filter @roomboard/web exec tsc --noEmit 2>&1 | tail -n 20` → muet.
Essai : `cd "$WT" && bash scripts/essais/dist-avant.sh ~/.cache/tmp/oh1-avant-pdf 2>&1 | tail -n 1 && nice -n 19 pnpm --filter @roomboard/web build 2>&1 | tail -n 2 && node scripts/essais/oh1-polices-navigateur.mjs --captures --pdf-avant ~/.cache/tmp/oh1-avant-pdf 2>&1 | tail -n 30`
→ `ok — S1 avant : ligne Calibri coupée en N morceaux` (N ≥ 2), `ok — S1 : ligne Calibri dessinée entière`, trois
`ok — S1 : … à 2 % près`, `ok — S1 : enregistré puis rouvert : Carlito, aucun avis`, `OH1 polices : OK`.

**Preuve visuelle :** lectures d'abord (essai : message d'OG99 « Police Calibri absente : remplacée par Carlito, de même
largeur. » reçu ; ligne Calibri d'un seul `fillText` ; rapports de largeur dans [0,98 ; 1,02]), puis `pdf-avant.png`
(ligne Calibri coupée en deux) et `pdf-apres.png` (ligne entière), à décrire.

**Contraintes (recopiées) :**
- C-ordre — partie PDF : dernière vague, **attend OG99 dans origin/main** ; ne démarre pas sans la précondition.
- C-zones — ne réécris pas les fichiers d'OG99 au-delà de ce que le cadrage décide : dans `main.ts`, seule la valeur de
  `installed` change (D12) ; `pdf-editable.ts`, `open-export.ts:57-68`, les messages et le canal d'avis d'OG99
  (`say`) restent tels quels ; `pdfPolices` intacte.
- C-texte — libellés mot pour mot (« Police Calibri absente : remplacée par Carlito, de même largeur. ») ; vocabulaire vert.
- C-seuils — bornes de l'essai fixées par le cadrage (≥ 3 %, 0,5 %, 2 %) ; aucune ne change ; aucun test sauté. Rien dans le Wasm.
- C-captures — captures 2x dans `docs/design/captures/imports-polices/` par `--captures`.
- C-charge — tests ciblés ; une construction web et `dist-avant.sh` en `nice` ; aucun `tauri build` ; `verifier.sh` à l'orchestrateur.
- C-commit — auteur jejeasterix, message anglais + `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; fichiers un par un.

**Interdits :** changer une borne pour faire passer un test : seule la phrase de la ligne Calibri de `POLICES_LARGEURS`
peut être remplacée (mots riches en `s`, `a`, `e`, `c`, `g`, espaces), si l'assertion D27 (a) échoue sur les largeurs
lues ; modifier `pickFont` ou `FONT_REPLACEMENTS`.

**Terminé quand :** précondition `PRET`, test de la fabrique vert, verts à garder verts, essai complet → `OH1 polices :
OK`, deux captures, section S1 écrite, commit fait. Rapport : sortie de l'essai (lignes `ok —` et `relevé — S1`),
`Réutilisation : appelé apps/web/src/core/fonts.ts:73 (pickFont avec la disponibilité)`, `… pdf.mjs (étendu)`,
`… dist-avant.sh`, `… commun.mjs:201, choosePdf`.

**Étapes :**

- [ ] **1. Précondition** : la commande de la section → `PRET`.

- [ ] **2. Test qui échoue** — dans `fabrique-pdf.test.ts` (imports complétés : `POLICES_LARGEURS, pdfPolicesLargeurs`
  de `pdf.mjs`, `import { ttfFace } from "../../../../scripts/essais/fabriques/ttf.mjs";`, `import { readFileSync } from "node:fs";`) :

```ts
  it("OH1 (D38, D27 a) : pdfPolicesLargeurs : Widths des faces livrées, aucune police incluse ; ligne Calibri : largeur pdf.js = avances Carlito à 0,5 % ; en Liberation Sans elle dépasse la boîte d'OG99 d'au moins 3 %", async () => {
    const read = (f: string) => new Uint8Array(readFileSync(new URL(`../../public/fonts/${f}`, import.meta.url)));
    const faces = Object.fromEntries(POLICES_LARGEURS.map((f) => [f.fichier, read(f.fichier)]));
    const bytes = await pdfPolicesLargeurs(pdfLib, faces);
    const page = (await PDFDocument.load(bytes)).getPage(0);
    const fonts = page.node.Resources()!.lookup(PDFName.of("Font"), PDFDict);
    const dicts = fonts.keys().map((k) => fonts.lookup(k, PDFDict));
    expect(dicts.map((d) => String(d.get(PDFName.of("BaseFont"))))).toEqual(POLICES_LARGEURS.map((f) => `/${f.base}`));
    for (const d of dicts) {
      expect(d.get(PDFName.of("Widths"))).toBeDefined();
      const fd = d.lookup(PDFName.of("FontDescriptor"), PDFDict);
      expect([fd.get(PDFName.of("FontFile")), fd.get(PDFName.of("FontFile2")), fd.get(PDFName.of("FontFile3"))]).toEqual([undefined, undefined, undefined]);
    }
    const cal = POLICES_LARGEURS.find((f) => f.family === "Calibri")!;
    const sum = (bytes: Uint8Array, text: string, size: number) => {
      const t = ttfFace(bytes);
      return ([...text].reduce((s, c) => s + t.advance(c.codePointAt(0)!), 0) * size) / t.unitsPerEm;
    };
    const carlito = sum(faces[cal.fichier]!, cal.text, cal.size);
    const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
    const doc = await pdfjs.getDocument({ data: new Uint8Array(bytes), isEvalSupported: false, verbosity: 0, standardFontDataUrl: FONTS }).promise;
    const items = (await (await doc.getPage(1)).getTextContent()).items.filter((it): it is { str: string; width: number } & typeof it => "str" in it);
    const line = items.find((it) => it.str === cal.text)!;
    expect(Math.abs(line.width / carlito - 1)).toBeLessThan(0.005);
    const liberation = sum(read("liberation/LiberationSans-Regular.ttf"), cal.text, cal.size);
    expect(liberation).toBeGreaterThanOrEqual(1.03 * (1.06 * carlito + cal.size));
    await doc.destroy();
  });
```

- [ ] **3. Lancer** la commande bornée → ÉCHEC attendu `pdfPolicesLargeurs is not a function`.

- [ ] **4. Fabrique** — en tête de `pdf.mjs` : `import { ttfFace } from "./ttf.mjs";` ; après `pdfPolices` :

```js
/** OH1 (D38) : caractères WinAnsi 32 à 255, en points de code. */
const WIN_ANSI = new TextDecoder("windows-1252").decode(Uint8Array.from({ length: 224 }, (_, i) => 32 + i));

/** OH1 (D38) : polices de `pdfPolicesLargeurs` : nom écrit (BaseFont), famille lue, face livrée dont viennent les
 *  largeurs (clé de `faces`), taille, texte. La ligne Calibri est assez longue pour D27 (a). */
export const POLICES_LARGEURS = Object.freeze([
  Object.freeze({ base: "Calibri", family: "Calibri", fichier: "carlito/Carlito-Regular.ttf", size: 16, text: "Police Calibri : ses cages sages, ces gazes casses, ces cases sages" }),
  Object.freeze({ base: "Cambria", family: "Cambria", fichier: "caladea/Caladea-Regular.ttf", size: 16, text: "Police Cambria : le vif renard brun saute" }),
  Object.freeze({ base: "ArialMT", family: "Arial", fichier: "liberation/LiberationSans-Regular.ttf", size: 16, text: "Police Arial : le vif renard brun saute" }),
  Object.freeze({ base: "TimesNewRomanPSMT", family: "Times New Roman", fichier: "liberation/LiberationSerif-Regular.ttf", size: 16, text: "Police Times New Roman : le vif renard brun" }),
  Object.freeze({ base: "CourierNewPSMT", family: "Courier New", fichier: "liberation/LiberationMono-Regular.ttf", size: 14, text: "Police Courier New : le vif renard" }),
  Object.freeze({ base: "ComicSansMS", family: "Comic Sans MS", fichier: "comic-relief/ComicRelief-Regular.ttf", size: 16, text: "Police Comic Sans MS : le vif renard brun saute" }),
]);

/** OH1 (D38) : une page 612 × 792, une ligne par police de `POLICES_LARGEURS` ; dictionnaire TrueType WinAnsi avec
 *  `FirstChar 32`, `LastChar 255`, `Widths` lues dans la face livrée (millièmes d'em) et `FontDescriptor` sans
 *  `FontFile2` (police citée, non incluse). `faces` : octets des fichiers, par `fichier`. */
export async function pdfPolicesLargeurs(lib, faces) {
  const d = await lib.PDFDocument.create();
  const page = d.addPage([612, 792]);
  POLICES_LARGEURS.forEach((f, i) => {
    const bytes = faces[f.fichier];
    if (bytes === undefined) throw new Error(`pdfPolicesLargeurs : ${f.fichier} absent`);
    const t = ttfFace(bytes);
    const widths = Array.from(WIN_ANSI, (c) => Math.round((t.advance(c.codePointAt(0)) * 1000) / t.unitsPerEm));
    const descriptor = d.context.register(d.context.obj({ Type: "FontDescriptor", FontName: f.base, Flags: 32, FontBBox: [-600, -300, 1600, 1000], ItalicAngle: 0, Ascent: 750, Descent: -250, CapHeight: 650, StemV: 80 }));
    const ref = d.context.register(d.context.obj({ Type: "Font", Subtype: "TrueType", BaseFont: f.base, Encoding: "WinAnsiEncoding", FirstChar: 32, LastChar: 255, Widths: widths, FontDescriptor: descriptor }));
    const key = page.node.newFontDictionary(`F${i + 1}`, ref);
    page.pushOperators(
      lib.pushGraphicsState(),
      lib.beginText(),
      lib.setFillingRgbColor(0, 0, 0),
      lib.setFontAndSize(key, f.size),
      lib.moveText(56, 720 - 60 * i),
      lib.showText(lib.PDFString.of(f.text)),
      lib.endText(),
      lib.popGraphicsState(),
    );
  });
  return d.save();
}
```

  `pdf.d.mts` :

```ts
export const POLICES_LARGEURS: readonly { readonly base: string; readonly family: string; readonly fichier: string; readonly size: number; readonly text: string }[];
/** OH1 (D38) : une page, six polices citées non incluses, Widths des faces livrées. */
export function pdfPolicesLargeurs(lib: PdfDrawLib, faces: Readonly<Record<string, Uint8Array>>): Promise<Uint8Array>;
```

- [ ] **5. Lancer** la commande bornée → verte. Si seule la dernière assertion (D27 a) échoue, remplacer la phrase de la
  ligne Calibri (règle des Interdits) et relancer ; noter la phrase retenue au rapport.

- [ ] **6. `main.ts`** — la ligne `installed: installedFont,` devient :

```ts
      // OH1 (D12) : disponible = installée ou livrée : pickFont choisit Carlito même sans Carlito installé.
      installed: (f: string) => fonts.available(f),
```

  Si `installedFont` (et le contexte qui ne sert qu'à lui) n'est plus lu, supprimer leurs lignes ; la constante `fonts`
  de T9 doit être déclarée avant cet usage (la déplacer au-dessus si l'ordre l'exige). Lancer les verts à garder et `tsc`.

- [ ] **7. Essai S1** — dans `oh1-polices-navigateur.mjs` : imports `readFileSync` (de `node:fs`), `choosePdf` (de
  `./commun.mjs`), `import { POLICES_LARGEURS, pdfPolicesLargeurs } from "./fabriques/pdf.mjs";`,
  `import { ttfFace } from "./fabriques/ttf.mjs";` ; commentaire de tête : ajouter
  `// S1 (OG99) : polices.pdf de pdfPolicesLargeurs importé en mode modifiable ; --pdf-avant <dist> : même dépôt dans la construction de base (ligne Calibri coupée exigée).` ;
  avant `main` :

```js
/** S1 (D27) : polices.pdf importé en mode modifiable. `o.avant` : construction de base, la ligne Calibri doit être
 *  coupée (sinon mesure non probante) ; sinon : ligne entière, largeurs à 2 %, message d'OG99, réouverture sans avis. */
async function pdfScenario(context, base, o) {
  const page = await context.newPage();
  const dialogs = [];
  const errors = [];
  page.on("dialog", (d) => {
    dialogs.push(d.message());
    return d.accept();
  });
  page.on("pageerror", (e) => errors.push(String(e)));
  const check = (cond, msg) => {
    if (!cond) throw new Echec(`${msg} ; avis : ${JSON.stringify(dialogs)} ; erreurs : ${errors.join(" | ")}`);
    console.log(`ok — ${msg}`);
  };
  const faces = Object.fromEntries(POLICES_LARGEURS.map((f) => [f.fichier, new Uint8Array(readFileSync(join(FONTS, f.fichier)))]));
  const bytes = await pdfPolicesLargeurs(WEB("pdf-lib"), faces);
  const em = (f) => {
    const t = ttfFace(faces[f.fichier]);
    return [...f.text].reduce((s, c) => s + t.advance(c.codePointAt(0)), 0) / t.unitsPerEm;
  };
  const cal = POLICES_LARGEURS.find((f) => f.family === "Calibri");
  await foldOptions(page);
  await page.goto(base);
  await page.waitForSelector("#stage");
  await frames(page);
  const k = dialogs.length;
  await dropFile(page, "#stage", "polices.pdf", bytes, "application/pdf");
  await choosePdf(page, "editable");
  await page.waitForFunction((t) => window.__oh1.some((e) => e.scene && e.text.trim().length > 3 && t.includes(e.text.trim())), cal.text, { timeout: 30000 });
  await page.waitForTimeout(3000); // D13 : faces livrées arrivées, onglet redessiné
  await frames(page);
  const entries = await page.evaluate(() => window.__oh1.filter((e) => e.scene));
  const ratio = (f) => {
    const last = entries.filter((e) => e.text === f.text).at(-1);
    if (last === undefined) return null;
    return last.width / Number(/(\d+(?:\.\d+)?)px/.exec(last.font)[1]) / em(f);
  };
  for (const f of POLICES_LARGEURS) console.log(`relevé — S1 ${o.avant ? "avant" : "après"} : ${f.family} : rapport ${ratio(f)?.toFixed(3) ?? "ligne coupée"}`);
  const whole = entries.some((e) => e.text === cal.text);
  const pieces = [...new Set(entries.filter((e) => e.text !== cal.text && e.text.trim() !== "" && cal.text.includes(e.text.trim())).map((e) => e.text.trim()))];
  if (o.avant) {
    check(!whole && pieces.length >= 2, `S1 avant : ligne Calibri coupée en ${pieces.length} morceaux (sinon mesure non probante)`);
    if (o.captures) await page.screenshot({ path: join(OUT, "pdf-avant.png") });
    return;
  }
  check(dialogs.slice(k).some((d) => d.includes(LINE.calibri)), `S1 : message d'OG99 « ${LINE.calibri} »`);
  check(whole, "S1 : ligne Calibri dessinée entière");
  for (const fam of ["Calibri", "Cambria", "Comic Sans MS"]) {
    const r = ratio(POLICES_LARGEURS.find((f) => f.family === fam));
    check(r !== null && r >= 0.98 && r <= 1.02, `S1 : ${fam} : largeur du PDF à 2 % près (${r?.toFixed(3)})`);
  }
  if (o.captures) await page.screenshot({ path: join(OUT, "pdf-apres.png") });
  const saved = await download(page, () => page.keyboard.press("Control+s"), join(o.tmp, "polices-pdf.roomboard"));
  const n = await page.evaluate(() => window.__oh1.length);
  const k2 = dialogs.length;
  await dropFile(page, "#stage", "polices-pdf.roomboard", await readFile(saved));
  await page.waitForFunction(([t, n]) => window.__oh1.slice(n).some((e) => e.scene && e.text === t), [cal.text, n], { timeout: 30000 });
  await frames(page);
  const again = await page.evaluate(([t, n]) => window.__oh1.slice(n).filter((e) => e.scene && e.text === t).at(-1), [cal.text, n]);
  const w = await shippedWidth(page, again.font, again.text, "Carlito");
  check(dialogs.length === k2 && again.font.includes("Carlito") && Math.abs(again.width - w) < 0.5, "S1 : enregistré puis rouvert : Carlito, aucun avis");
  await page.close();
}
```

  Dans `main` : après le traitement de `--avant`,

```js
  const pdfAt = process.argv.indexOf("--pdf-avant");
  const pdfAvant = pdfAt === -1 ? null : resolve(process.argv[pdfAt + 1] ?? "");
  if (pdfAvant !== null && !existsSync(join(pdfAvant, "index.html"))) {
    console.error(`${LABEL} : ÉCHEC — --pdf-avant attend un dist construit (scripts/essais/dist-avant.sh <dossier>)`);
    return 1;
  }
```

  après le scénario des tableaux (et `--office`) : `await pdfScenario(context, base, { tmp, captures });` ; puis, si
  `pdfAvant !== null` :

```js
      const pdfServer = await serve({ dist: pdfAvant, headers: { "Content-Security-Policy": coqueCsp() } });
      try {
        await pdfScenario(context, `http://127.0.0.1:${pdfServer.address().port}/?fichiers=repli`, { tmp, captures, avant: true });
      } finally {
        pdfServer.close();
      }
```

- [ ] **8. Lancer** l'essai de « Test et commande bornée » → `OH1 polices : OK` ; puis l'essai sans option → `OH1 polices : OK`.

- [ ] **9. Section du document** — ajouter à `docs/essais/oh1-polices.md` :

```markdown
## S1 — PDF modifiable (polices.pdf de `pdfPolicesLargeurs`)

Avant : `main` avec OG99 (`dist-avant.sh`) ; après : cette branche. Rapport = largeur dessinée / largeur du PDF (em).

| police | avant | après |
|---|---|---|
| Calibri | <rapport ou « ligne coupée »> | <rapport> |
| Cambria | <…> | <…> |
| Arial | <…> | <…> |
| Times New Roman | <…> | <…> |
| Courier New | <…> | <…> |
| Comic Sans MS | <…> | <…> |

Ligne Calibri : avant, <N> morceaux ; après, entière. Message d'OG99 reçu : « Police Calibri absente : remplacée par
Carlito, de même largeur. ». Pour Arial, Times New Roman et Courier New, avant et après sont égaux sur la VM (Liberation
installée) : la mesure ne prouve rien pour elles. Captures : `pdf-avant.png` (<description>), `pdf-apres.png` (<description>).
```

  Chaque `<…>` reçoit la ligne `relevé — S1` correspondante ; chaque `<description>`, une phrase écrite en regardant l'image.

- [ ] **10. Commit** — `apps/web/src/main.ts`, `scripts/essais/fabriques/pdf.mjs`, `scripts/essais/fabriques/pdf.d.mts`,
  `apps/web/src/platform/fabrique-pdf.test.ts`, `scripts/essais/oh1-polices-navigateur.mjs`, `docs/essais/oh1-polices.md`,
  `docs/design/captures/imports-polices/pdf-avant.png`, `docs/design/captures/imports-polices/pdf-apres.png` ; message
  `feat(pdf): shipped fonts for the editable PDF import, S1 measurement (OH1 T12)`.
