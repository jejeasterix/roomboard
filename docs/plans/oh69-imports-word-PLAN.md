# OH69 — Documents Word modifiables dans la coque (imports lot 8) — plan d'exécution

> Exécution : étage 3 de nouvelle-feature — l'orchestrateur lit la table, une tâche = sa section.

| id | titre | dépend de | fichiers touchés | worktree | subagent | preuve | scénario | section |
|----|-------|-----------|------------------|----------|----------|--------|----------|---------|
| T1 | Module SSIM partagé | — | scripts/essais/ssim.mjs (créé), scripts/tests/ssim.test.mjs (créé), scripts/essais/og93-notebook-ssim.mjs, scripts/verifier.sh, scripts/tests/verifier-e2e.test.sh | (partagé) | implementeur-tdd | `node --test scripts/tests/ssim.test.mjs` : 4 tests, `# fail 0`, nom `valeur figée` présent ; `verifier-e2e.test.sh : OK` | S2 | #tache-t1 |
| T2 | Corpus Word `word.fodt` | T1 | scripts/essais/fabriques/og58-corpus.py | (partagé) | implementeur-tdd | `word.fodt` écrit ; `.docx`, `.doc`, `.odt` convertis : `Pages: 2` et 2 images chacun ; `diapos.fodp`, `polices.fodt` à l'octet | S2 | #tache-t2 |
| T3 | Coque simulée et `pdfMeasures` | T2 | scripts/essais/coque-simulee.mjs (créé), scripts/essais/commun.mjs, scripts/essais/og99-pdf-modifiable-navigateur.mjs | (partagé) | concepteur-critique | `verifier.sh : OK` (base) ; `coque simulée : OK` ; `OG99 PDF modifiable : OK` | S1 | #tache-t3 |
| T4 | Essai OH69 (coque simulée, mesures, captures) | T3 | scripts/essais/oh69-imports-word-navigateur.mjs (créé), scripts/verifier.sh, scripts/tests/verifier-e2e.test.sh | (partagé) | concepteur-critique | mode par défaut rouge à S1 (`boîte « Comment importer ce document ? » attendue`) ; `--libreoffice --avant` : `OH69 imports Word : OK` ; `verifier-e2e.test.sh : OK` | S2 | #tache-t4 |
| T5 | Mesure avant | T4 | docs/essais/oh69-imports-word.md (créé), scripts/essais/oh69-imports-word-navigateur.mjs (correction seulement si l'essai ne tourne pas) | (partagé) | implementeur-tdd | section `<!-- avant -->` écrite, 3 fichiers du corpus + 3 en argument ; og93 `History_Romans_Mosaics.notebook` `0.830` ; aucun changement sous `apps/` ni `crates/` | S2 | #tache-t5 |
| T6 | Reconnaître un Word, avis vrai | T5 | apps/web/src/platform/office-import.ts, apps/web/src/platform/office-import.test.ts, apps/web/src/app/workspace.test.ts | (partagé) | implementeur-tdd | web vitest `office-import.test.ts` ≥ 1 test `OH69 (D8)` passé, 0 FAIL ; `workspace.test.ts -t "O19"` passé | S3 | #tache-t6 |
| T7 | `openPdfDocument` : règle du Word, repli, nom, avis | T6 | apps/web/src/app/open-export.ts, apps/web/src/app/open-export.test.ts, apps/cli/src/office.test.ts | (partagé) | concepteur-critique | web vitest `open-export.test.ts` ≥ 9 tests `OH69`, 0 FAIL ; CLI `office.test.ts -t "OH69"` ≥ 2 tests passés (vrai LibreOffice) | S4 | #tache-t7 |
| T8 | Boîte « Comment importer ce document ? » et pont | T7 | apps/web/src/app/pdf-choice.ts, apps/web/src/app/pdf-choice.test.ts, apps/web/src/ui/PdfImportDialog.tsx, apps/web/src/ui/PdfImportDialog.test.tsx, apps/web/src/ui/App.tsx, apps/web/src/main.ts | (partagé) | implementeur-tdd | web vitest `PdfImportDialog.test.tsx` ≥ 3 tests `OH69`, `pdf-choice.test.ts` ≥ 1 `OH69`, `App.test.tsx`, `vocabulaire.test.ts` verts ; `tsc --noEmit` sans sortie | S1 | #tache-t8 |
| T9 | Espace de travail : question du Word, fiches des coques | T8 | apps/web/src/app/workspace.ts, apps/web/src/app/workspace.test.ts, docs/essais/coque-windows.md, docs/essais/coque-macos.md | (partagé) | implementeur-tdd | web vitest `workspace.test.ts` entier vert, ≥ 6 tests `OH69` ; `tsc --noEmit` sans sortie | S1 | #tache-t9 |
| T10 | CLI : `--pdf` dit pour le Word, `FORMAT_LOTS`, `cli-essai` | T9 | apps/cli/src/formats.ts, apps/cli/src/formats.test.ts, apps/cli/src/main.ts, apps/cli/src/main.test.ts, apps/cli/src/session.ts, scripts/essais/cli-essai.mjs | (partagé) | implementeur-tdd | CLI vitest `formats.test.ts`, `main.test.ts` ≥ 1 test `OH69` chacun ; `CLI : OK` avec 3 lignes `ok — … OH69` | S5 | #tache-t10 |
| T11 | Mesure après et captures 2x | T10 | docs/essais/oh69-imports-word.md, docs/design/captures/imports-word/boite-document.png, docx-page.png, docx-modifiable.png, doc-modifiable.png, odt-modifiable.png, texte-reecrit.png (créés) | (partagé) | implementeur-tdd | `verifier.sh : OK` ; `--libreoffice --rapport --captures` : `OH69 imports Word : OK`, 3 lignes `S2 : word.* : moyenne … ≥ 0.76` ; mode par défaut `OH69 imports Word : OK` | S2 | #tache-t11 |
| T12 | Coque sous Broadway | T11 | docs/essais/oh69-imports-word.md, docs/design/captures/imports-word/coque-boite-document.png, coque-docx-modifiable.png (créés) | (partagé) | orchestrateur | build debug `Finished`, pic RSS relevé ; boîte « Comment importer ce document ? » vue, titre réécrit ; section `<!-- coque -->` écrite | S1 | #tache-t12 |
| T13 | Tailles Wasm avant et après | T11 | docs/essais/oh69-imports-word.md | (partagé) | orchestrateur | module principal et module formats : mêmes octets avant et après ; section `<!-- wasm -->` écrite | S2 | #tache-t13 |
| T14 | `verifier.sh --e2e` final | T12, T13 | — | (partagé) | orchestrateur | `OH69 imports Word : OK`, `C16 Office : OK`, `OG99 PDF modifiable : OK`, `verifier.sh : e2e OK`, `verifier.sh : OK` | S5 | #tache-t14 |

**Objectif :** dans la coque, un document Word (`.docx`, `.doc`, `.odt`), converti en PDF par LibreOffice comme
aujourd'hui, ouvre la boîte de choix d'OG99 sous le titre « Comment importer ce document ? » et arrive en textes
réécrivables et images déplaçables ; « Garder la page telle quelle » reste l'autre choix et le repli ; le web ne change pas.

**Architecture :** la règle du Word vit dans `openPdfDocument` (`open-export.ts`, DA1), seul point d'entrée du PDF pour la
page et la CLI : deux prédicats (`isWordConverted`, `editableOffered`), le repli, le nom d'onglet et les avis. `ws.openPdf`
pose la question après la conversion avec le drapeau `word` (DA3), porté par `pdf-choice.ts` jusqu'à `PdfImportDialog`.
Aucun changement Rust ni Wasm (D4). Les essais Chromium passent par une coque simulée (faux `__TAURI_INTERNALS__`, DA6) ;
la mesure de fidélité (SSIM contre « Garder la page telle quelle ») reste hors de l'e2e (DA5).

**Pile :** TypeScript 5, SolidJS 1.9, Vitest, pdf.js (Worker d'extraction d'OG99), CLI Node (`apps/cli`), Playwright
Chromium, Python 3 (fabrique du corpus), LibreOffice (programme externe), `roomboard-office` (Rust, inchangé).

**Spec :** `docs/plans/oh69-imports-word-cadrage.md`

**Dossier de travail (toutes les commandes) :** `/home/adminjd/.cache/tmp/oh69-clone` (clone, branche
`feat/oh69-imports-word`, base `5d664c32`). Tâches séquentielles dans ce même clone.

## Global Constraints

Chaque ligne qui concerne une tâche est recopiée dans la section de cette tâche.

- GC1 — `export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH` avant toute commande.
- GC2 — `CARGO_BUILD_JOBS=2`, tout en `nice -n 19`, `CARGO_TARGET_DIR` sous `~/.cache/tmp/oh69-*` (le `target/` du clone,
  `~/.cache/tmp/oh69-clone/target`, y est déjà : ne pas fixer `CARGO_TARGET_DIR` pour `scripts/verifier.sh`, qui lit
  `target/` en dur, `verifier.sh:53`).
- GC3 — Une suite complète (vitest de tout `apps/web`, `cargo test`, `scripts/verifier.sh`) passe par
  `node ~/.claude/scripts/vm/suite-vm.cjs -- <commande>` ; un test isolé (un fichier vitest, un `node --test`) s'en passe.
- GC4 — Une conversion LibreOffice en lot passe par `flock ~/.cache/tmp/roomboard-build-1.lock`, charge sur 5 min sous 6
  (`awk '{print $2}' /proc/loadavg`).
- GC5 — Aucun `tauri build`, aucun bundle.
- GC6 — Aucun plafond Wasm changé, aucun seuil ni délai relevé, aucun test désactivé.
- GC7 — Aucune dépendance GPL/LGPL/AGPL ; aucune dépendance neuve (D4).
- GC8 — Aucun fichier téléchargé commité (`~/telechargements-roomboard/`, corpus converti, PDF).
- GC9 — `git add` fichier par fichier (jamais `-A`, `.`, `commit -a`) ; commit en anglais terminé par
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- GC10 — Vocabulaire de tous les jours à l'écran : aucun mot de `apps/web/vocabulaire-interdit.json`, aucun « PDF » dans
  les textes propres au Word (D34).
- GC11 — Cibles tactiles ≥ 48 px et équivalent clavier.
- GC12 — Ne touche pas la zone d'OG91, OH29, OH1 au-delà du cadrage : aucun changement dans `pdf-editable.ts`,
  `pdf-board.ts`, `pdf-objects*.ts`, `board-list.ts`, `text-layout.ts`, `font-*.ts`, `office.rs`, `roomboard-office.rs`,
  `document.rs` ; `apps/web/src/main.ts:400` et `apps/web/src/ui/App.tsx:1026` : une ligne chacun (D21).
- GC13 — Aucun processus laissé (Chromium, `soffice`, `broadwayd`, binaire de la coque) : à la fin de la tâche,
  `pgrep -af "soffice|chrome-headless|chromium|broadwayd|roomboard-desktop"` ne montre rien que la tâche a lancé.
- GC14 — Aucun changement Rust (D4) : `git diff --stat 5d664c32 -- crates apps/desktop` vide à toute tâche.
  Amendé par T15 : voir D4 et la carte d'impact du cadrage (`roomboard-shell` `grant_if_in_scope` et `capture.rs`, `main.rs` `convert_office` et `link_media`) ; les modules Wasm restent intacts.

## Review Focus

1. Nom Word en majuscules ou en casse mêlée (`COURS.DOCX`, `Cours 3.Doc`) : reconnu comme Word (question, titre du
   document). Test : T6 `OH69 (D8) : WORD_EXTENSIONS, isWordName`.
2. Autre fichier Office converti (`.pptx`, `.xlsx` en pages) quand le mode modifiable est disponible : aucune question,
   fond figé, original gardé (D2). Tests : T7 `OH69 (D2)`, T9 `OH69 D2, S4`.
3. PDF nommé `x.docx` déposé (aucun original) : reste un PDF partout, titre « Comment importer ce PDF ? », onglet
   `x.docx.roomboard` (D8, D11). Tests : T7 `OH69 (D8)`, T4 essai S4.
4. Plusieurs documents Word déposés ensemble : une question par fichier, dans l'ordre, chacune avec `word: true` (D18).
   Tests : T8 `OH69 (D6) : ask(nom, true)`, T9 `OH69 D18`.
5. Repli dont la lecture en fond figé échoue aussi : son seul message, aucun avis de repli, aucun onglet (D14). Test : T7
   `OH69 (D14) : repli dont readPdfFile échoue`.

## Carte des fichiers

| fichier | rôle | tâche |
|---|---|---|
| `scripts/essais/ssim.mjs` (créé) | `ssimOf` partagé, déplacé tel quel d'OG93 (DA4) | T1 |
| `scripts/tests/ssim.test.mjs` (créé) | valeurs figées de `ssimOf` | T1 |
| `scripts/essais/og93-notebook-ssim.mjs` | importe `ssimOf` | T1 |
| `scripts/verifier.sh` | `node --test` de `ssim.test.mjs` (T1) ; ligne e2e de l'essai OH69 (T4) | T1, T4 |
| `scripts/tests/verifier-e2e.test.sh` | gardes des deux lignes | T1, T4 |
| `scripts/essais/fabriques/og58-corpus.py` | `word.fodt` (D25) | T2 |
| `scripts/essais/coque-simulee.mjs` (créé) | faux `__TAURI_INTERNALS__` servi par Node (DA6) | T3 |
| `scripts/essais/commun.mjs` | `pdfMeasures(page)` | T3 |
| `scripts/essais/og99-pdf-modifiable-navigateur.mjs` | appelle `pdfMeasures` | T3 |
| `scripts/essais/oh69-imports-word-navigateur.mjs` (créé) | S1 à S4 par coque simulée, mesures, captures, rapport | T4 |
| `docs/essais/oh69-imports-word.md` (créé) | mesures avant, après, tailles Wasm, coque | T5, T11, T12, T13 |
| `apps/web/src/platform/office-import.ts` | `WORD_EXTENSIONS`, `isWordName`, texte de D10 | T6 |
| `apps/web/src/app/open-export.ts` | `isWordConverted`, `editableOffered`, repli, nom, avis | T7 |
| `apps/web/src/app/pdf-choice.ts` | `ask(name, word)`, `pending(): PdfQuestion \| null` | T8 |
| `apps/web/src/ui/PdfImportDialog.tsx` | prop `word`, titre et détail du Word | T8 |
| `apps/web/src/ui/App.tsx:1026`, `apps/web/src/main.ts:400` | une ligne chacun : `word` porté | T8 |
| `apps/web/src/app/workspace.ts` | `askPdfMode(name, word?)`, question par `editableOffered` | T9 |
| `docs/essais/coque-windows.md`, `docs/essais/coque-macos.md` | fiches C16 réécrites, lignes OH69 | T9 |
| `apps/cli/src/formats.ts`, `main.ts`, `session.ts`, `scripts/essais/cli-essai.mjs` | `--pdf` pour le Word (D23) | T10 |
| `docs/design/captures/imports-word/` (créé) | captures 2x (D33) | T11, T12 |

---

<a id="tache-t1"></a>
### Tâche T1 — Module SSIM partagé

**Objectif :** sortir `ssimOf` d'`og93-notebook-ssim.mjs` vers `scripts/essais/ssim.mjs`, tel quel (DA4, D26), avec un
test aux valeurs figées relevées sur l'ancienne fonction, joué par `verifier.sh` hors du bloc `--e2e`.

**Fichiers :**
- Créer : `scripts/essais/ssim.mjs`, `scripts/tests/ssim.test.mjs`
- Modifier : `scripts/essais/og93-notebook-ssim.mjs:15`, `:34-85` ; `scripts/verifier.sh:49` ; `scripts/tests/verifier-e2e.test.sh:28`

**Interfaces :**
- Consomme : rien d'une autre tâche.
- Produit : `ssimOf({ a, b, w, h }): number` dans `scripts/essais/ssim.mjs` — `a`, `b` : données RVBA indexables (tableau,
  `Uint8Array`, `Buffer`) de `w × h` pixels ; rend le SSIM moyen sur la luminance BT.601. Utilisé par T4.
- Réutilise : `scripts/essais/og93-notebook-ssim.mjs:35` — `ssimOf({ a, b, w, h }): number`, déplacé tel quel (corps
  identique, caractère pour caractère).
- Rapport de la tâche : une ligne `Réutilisation : appelé scripts/essais/og93-notebook-ssim.mjs (ssimOf déplacé)` ou
  `Réutilisation : écart — <pourquoi>`.

**Test et commande bornée :**
`cd /home/adminjd/.cache/tmp/oh69-clone && nice -n 19 node --test scripts/tests/ssim.test.mjs 2>&1 | tail -15` →
`# tests 4`, `# pass 4`, `# fail 0`, le nom `damier décalé d'un pixel : valeur figée` présent.
Garde : `cd /home/adminjd/.cache/tmp/oh69-clone && bash scripts/tests/verifier-e2e.test.sh 2>&1 | tail -5` →
`verifier-e2e.test.sh : OK`.

**Preuve visuelle :** aucune (aucune interface).

**Contraintes (recopiées) :**
- GC1 — `export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH` avant toute commande.
- GC2 — tout en `nice -n 19`.
- GC3 — un test isolé (`node --test` d'un fichier) se passe de `suite-vm.cjs`.
- GC6 — aucun seuil ni délai relevé, aucun test désactivé.
- GC9 — `git add` fichier par fichier ; commit en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- GC13 — aucun processus laissé.

**Interdits :** changer une ligne du corps de `ssimOf` ; changer la sortie d'`og93-notebook-ssim.mjs` ; toucher le bloc
`--e2e` de `verifier.sh`.

**Terminé quand :** les 4 tests passent, `verifier-e2e.test.sh : OK`, `og93-notebook-ssim.mjs` n'a plus de `function ssimOf`
et importe `./ssim.mjs`, commit fait.

**Étapes :**

- [ ] **1. Écrire le test qui échoue** — `scripts/tests/ssim.test.mjs`. Les valeurs figées ont été relevées sur l'ancienne
  fonction (corps de `og93-notebook-ssim.mjs:35-85` évalué tel quel sur ces images, sha `5d664c32`) : `0.451174285155` et
  `0.009855961556`.

```js
// OH69 (cadrage oh69-imports-word, D26, DA4) : `ssimOf` déplacé tel quel d'og93-notebook-ssim.mjs vers ssim.mjs. Valeurs
// figées relevées sur l'ancienne fonction avant le déplacement (sha 5d664c32). Joué par scripts/verifier.sh hors du bloc
// --e2e (aucun navigateur).
import { test } from "node:test";
import assert from "node:assert/strict";
import { ssimOf } from "../essais/ssim.mjs";

/** Données RVBA de `w × h` pixels, `f(i, j)` rend [r, g, b]. */
const image = (w, h, f) => {
  const d = [];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) d.push(...f(i, j), 255);
  return d;
};
const W = 24;
const H = 16;
const damier = image(W, H, (i, j) => ((Math.floor(i / 4) + Math.floor(j / 4)) % 2 === 0 ? [255, 255, 255] : [24, 41, 70]));
const decale = image(W, H, (i, j) => ((Math.floor((i + 1) / 4) + Math.floor(j / 4)) % 2 === 0 ? [255, 255, 255] : [24, 41, 70]));
const degrade = image(W, H, (i, j) => [i * 10, j * 15, 128]);

test("images égales → 1", () => {
  assert.equal(ssimOf({ a: damier, b: damier, w: W, h: H }), 1);
});
test("damier décalé d'un pixel : valeur figée avant le déplacement", () => {
  assert.equal(ssimOf({ a: damier, b: decale, w: W, h: H }).toFixed(12), "0.451174285155");
});
test("damier contre dégradé : valeur figée avant le déplacement", () => {
  assert.equal(ssimOf({ a: damier, b: degrade, w: W, h: H }).toFixed(12), "0.009855961556");
});
test("symétrie et octets : ssim(a, b) = ssim(b, a), Uint8Array comme tableau", () => {
  assert.equal(ssimOf({ a: degrade, b: damier, w: W, h: H }).toFixed(12), "0.009855961556");
  assert.equal(ssimOf({ a: Uint8Array.from(damier), b: Uint8Array.from(decale), w: W, h: H }).toFixed(12), "0.451174285155");
});
```

- [ ] **2. Le voir échouer** — `cd /home/adminjd/.cache/tmp/oh69-clone && nice -n 19 node --test scripts/tests/ssim.test.mjs 2>&1 | tail -8`
  → échec `Cannot find module '…/scripts/essais/ssim.mjs'` (ERR_MODULE_NOT_FOUND).

- [ ] **3. Créer `scripts/essais/ssim.mjs`** — la fonction coupée d'`og93-notebook-ssim.mjs:34-85` (commentaire compris),
  `export` ajouté devant `function ssimOf`, corps inchangé caractère pour caractère :

```js
// SSIM partagé par les essais (cadrage oh69-imports-word, D26, DA4) : déplacé tel quel d'og93-notebook-ssim.mjs (OG93).
// Luminance BT.601, fenêtre gaussienne 11 × 11, σ 1,5, K1 0,01, K2 0,03 (Wang et al. 2004), moyenne sur l'image.
// Importé par og93-notebook-ssim.mjs et oh69-imports-word-navigateur.mjs ; testé par scripts/tests/ssim.test.mjs.

/** SSIM moyen de deux images de même taille (données RVBA), sur la luminance (BT.601). */
export function ssimOf({ a, b, w, h }) {
  const luma = (d) => {
    const y = new Float64Array(w * h);
    for (let i = 0; i < w * h; i++) y[i] = 0.299 * d[4 * i] + 0.587 * d[4 * i + 1] + 0.114 * d[4 * i + 2];
    return y;
  };
  const x = luma(a);
  const z = luma(b);
  const R = 5;
  const g = [];
  let s = 0;
  for (let k = -R; k <= R; k++) {
    const v = Math.exp(-(k * k) / (2 * 1.5 * 1.5));
    g.push(v);
    s += v;
  }
  for (let k = 0; k < g.length; k++) g[k] /= s;
  const blur = (src) => {
    const t = new Float64Array(w * h);
    const out = new Float64Array(w * h);
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        let acc = 0;
        for (let k = -R; k <= R; k++) acc += g[k + R] * src[j * w + Math.min(w - 1, Math.max(0, i + k))];
        t[j * w + i] = acc;
      }
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        let acc = 0;
        for (let k = -R; k <= R; k++) acc += g[k + R] * t[Math.min(h - 1, Math.max(0, j + k)) * w + i];
        out[j * w + i] = acc;
      }
    return out;
  };
  const mul = (p, q) => p.map((v, i) => v * q[i]);
  const mx = blur(x);
  const mz = blur(z);
  const sxx = blur(mul(x, x));
  const szz = blur(mul(z, z));
  const sxz = blur(mul(x, z));
  const C1 = (0.01 * 255) ** 2;
  const C2 = (0.03 * 255) ** 2;
  let total = 0;
  for (let i = 0; i < w * h; i++) {
    const vx = sxx[i] - mx[i] * mx[i];
    const vz = szz[i] - mz[i] * mz[i];
    const cxz = sxz[i] - mx[i] * mz[i];
    total += ((2 * mx[i] * mz[i] + C1) * (2 * cxz + C2)) / ((mx[i] ** 2 + mz[i] ** 2 + C1) * (vx + vz + C2));
  }
  return total / (w * h);
}
```

  Contrôle du déplacement : `diff <(git show 5d664c32:scripts/essais/og93-notebook-ssim.mjs | sed -n 35,85p) <(sed -n '/^export function ssimOf/,/^}/p' scripts/essais/ssim.mjs | sed 's/^export //')`
  → aucune sortie.

  Dans `og93-notebook-ssim.mjs` : supprimer les lignes 34 à 85 (commentaire et fonction) et ajouter, après la ligne 15 :

```js
import { ssimOf } from "./ssim.mjs";
```

- [ ] **4. Le voir passer** — même commande qu'à l'étape 2 → `# tests 4`, `# pass 4`, `# fail 0`. Puis
  `cd /home/adminjd/.cache/tmp/oh69-clone && nice -n 19 node --check scripts/essais/og93-notebook-ssim.mjs && grep -c "function ssimOf" scripts/essais/og93-notebook-ssim.mjs`
  → `0`.

- [ ] **5. Brancher dans `verifier.sh` et sa garde** — dans `scripts/verifier.sh`, après la ligne 49
  (`node --test scripts/tests/nettete.test.mjs`) :

```bash
node --test scripts/tests/ssim.test.mjs
```

  Dans `scripts/tests/verifier-e2e.test.sh`, après la ligne 28 :

```bash
# OH69 (D26, DA4) : test du module SSIM partagé, hors du bloc --e2e comme celui de la netteté.
grep -q "node --test scripts/tests/ssim.test.mjs" scripts/verifier.sh || ko "ssim.test.mjs absent de verifier.sh"
```

  Puis `cd /home/adminjd/.cache/tmp/oh69-clone && bash scripts/tests/verifier-e2e.test.sh 2>&1 | tail -5` → `verifier-e2e.test.sh : OK`.

- [ ] **6. Commit**

```bash
cd /home/adminjd/.cache/tmp/oh69-clone
git add scripts/essais/ssim.mjs
git add scripts/tests/ssim.test.mjs
git add scripts/essais/og93-notebook-ssim.mjs
git add scripts/verifier.sh
git add scripts/tests/verifier-e2e.test.sh
git commit -m "test(oh69): move ssimOf to a shared essay module, frozen values

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

<a id="tache-t2"></a>
### Tâche T2 — Corpus Word `word.fodt`

**Objectif :** `og58-corpus.py` écrit aussi `word.fodt` (D25) : deux pages A4, titres de deux niveaux, section à deux
colonnes, tableau bordé de 3 colonnes × 4 lignes, deux images PNG ancrées à la page, paragraphes ; Liberation Serif
(texte) et Liberation Sans (titres). Les fichiers existants (`polices.fodt`, `diapos.fodp`) ne changent pas d'un octet.

**Fichiers :**
- Modifier : `scripts/essais/fabriques/og58-corpus.py:1-8` (docstring et imports), `:88-89` (ajout avant `print('ok')`)

**Interfaces :**
- Consomme : rien.
- Produit : `python3 -I scripts/essais/fabriques/og58-corpus.py <dossier> <png>` écrit `<dossier>/word.fodt` en plus de
  `polices.fodt` et `diapos.fodp`. Repères lus par T4 : titre de niveau 1 « La cellule, unité du vivant » en haut de la
  page 1 (marges de 2 cm, 26 pt) ; image 1 ancrée à la page 1 à `x = 11 cm`, `y = 5 cm`, `8 × 6 cm` ; image 2 ancrée à la
  page 2 à `x = 2 cm`, `y = 14 cm`, `8 × 6 cm`.
- Réutilise : `scripts/essais/fabriques/og58-corpus.py` — `doc(mime, fonts, styles, auto, body)`, `ff(*names)`,
  `par_style(name, font, size, align, bold, color)`, variable `img` (PNG en argument).
- Rapport de la tâche : `Réutilisation : appelé og58-corpus.py (doc, ff, par_style)` ou `Réutilisation : écart — <pourquoi>`.

**Test et commande bornée :** voir étapes 1, 2 et 5 : `word.fodt` présent ; chaque conversion `.docx`, `.doc`, `.odt` puis
PDF donne `Pages: 2` (`pdfinfo`), 2 lignes de type `image` (`pdfimages -list`, lignes `smask` exclues), `LiberationSerif` et `LiberationSans`
(`pdffonts`) ; empreintes de `polices.fodt` et `diapos.fodp` égales avant et après.

**Preuve visuelle :** aucune.

**Contraintes (recopiées) :**
- GC1 — `export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH` avant toute commande.
- GC2 — tout en `nice -n 19`.
- GC4 — une conversion LibreOffice en lot passe par `flock ~/.cache/tmp/roomboard-build-1.lock`, charge sur 5 min sous 6.
- GC7 — aucune dépendance neuve (bibliothèque standard de Python seulement : `struct`, `zlib`).
- GC8 — aucun fichier converti commité (tout sous `~/.cache/tmp/oh69-t2/`).
- GC9 — `git add` fichier par fichier ; commit en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- GC13 — aucun `soffice` laissé.

**Interdits :** changer le contenu de `polices.fodt` ou `diapos.fodp` ; écrire un PDF ou un binaire dans le dépôt.

**Terminé quand :** les contrôles de l'étape 5 passent pour les trois formats, empreintes inchangées, commit fait.

**Étapes :**

- [ ] **1. Relever l'état d'avant** —

```bash
cd /home/adminjd/.cache/tmp/oh69-clone && export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH
D=$HOME/.cache/tmp/oh69-t2 && rm -rf "$D" && mkdir -p "$D/avant" "$D/apres"
python3 -I -c "import base64,sys; open(sys.argv[1],'wb').write(base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='))" "$D/photo.png"
nice -n 19 python3 -I scripts/essais/fabriques/og58-corpus.py "$D/avant" "$D/photo.png"
sha256sum "$D/avant/polices.fodt" "$D/avant/diapos.fodp"; test -f "$D/avant/word.fodt" && echo "word.fodt présent" || echo "word.fodt absent"
```

  Attendu : `ok`, deux empreintes, `word.fodt absent` (le contrôle qui échoue).

- [ ] **2. Ajouter les imports et la docstring** — remplacer les lignes 2 à 8 par :

```python
"""Corpus d'OG58 porté (cadrage og99-pdf-modifiable, D27, DA6) : diapos.fodp et polices.fodt au contenu de fabriquer.py
d'OG58 (sections « Polices non standard » et « Présentation »). Converti en PDF par LibreOffice dans l'essai
og99-pdf-modifiable-navigateur.mjs --corpus-og58, jamais par verifier.sh. Aucun PDF n'est écrit ici.
OH69 (cadrage oh69-imports-word, D25) : word.fodt, document de deux pages A4, converti en .docx, .doc et .odt par
oh69-imports-word-navigateur.mjs --libreoffice.
Usage : python3 -I og58-corpus.py <dossier_sortie> <png_a_integrer>"""
import base64
import os
import struct
import sys
import zlib
```

- [ ] **3. Ajouter `word.fodt`** — insérer avant la dernière ligne (`print('ok')`) :

```python
# OH69 (D25) : document Word de deux pages A4. Page 1 : titre de niveau 1, paragraphe, image 1 ancrée à la page
# (11 cm × 5 cm, 8 × 6 cm, texte au-dessus et au-dessous), titre de niveau 2, paragraphes, section à deux colonnes.
# Page 2 (saut de page) : titre de niveau 2, tableau bordé de 3 colonnes × 4 lignes, paragraphe, image 2 ancrée à la page
# (2 cm × 14 cm). Liberation Serif pour le texte, Liberation Sans pour les titres. Repères lus par l'essai OH69.


def solid_png(w, h, rgb):
    raw = b''.join(b'\x00' + bytes(rgb) * w for _ in range(h))

    def chunk(kind, data):
        return struct.pack('>I', len(data)) + kind + data + struct.pack('>I', zlib.crc32(kind + data) & 0xffffffff)

    return (b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0))
            + chunk(b'IDAT', zlib.compress(raw)) + chunk(b'IEND', b''))


img2 = base64.b64encode(solid_png(300, 200, (200, 80, 40))).decode()
LOREM = ('La cellule est la plus petite unité capable de vivre seule. Elle se nourrit, grandit, se divise et réagit à '
         'son milieu. Chaque être vivant est fait d\'une ou de plusieurs cellules.')


def wp(t, s='WP'):
    return f'<text:p text:style-name="{s}">{t}</text:p>'


def frame_page(name, data, page, x, y, w, h):
    return (f'<draw:frame draw:style-name="fr" draw:name="{name}" text:anchor-type="page" text:anchor-page-number="{page}" '
            f'svg:x="{x}cm" svg:y="{y}cm" svg:width="{w}cm" svg:height="{h}cm">'
            f'<draw:image><office:binary-data>{data}</office:binary-data></draw:image></draw:frame>')


wauto = (par_style('WP', 'Liberation Serif', 12)
         + par_style('WT', 'Liberation Sans', 26, 'start', True, '#1f3864')
         + par_style('WS', 'Liberation Sans', 18, 'start', True, '#2e7d32')
         + '<style:style style:name="WB" style:family="paragraph"><style:paragraph-properties fo:break-before="page" '
           'fo:margin-bottom="0.2cm"/><style:text-properties style:font-name="Liberation Sans" fo:font-size="18pt" '
           'fo:color="#2e7d32" fo:font-weight="bold"/></style:style>'
         + '<style:style style:name="Cols" style:family="section"><style:section-properties>'
           '<style:columns fo:column-count="2" fo:column-gap="0.8cm"/></style:section-properties></style:style>'
         + '<style:style style:name="Tab" style:family="table"><style:table-properties style:width="17cm" table:align="left"/></style:style>'
         + '<style:style style:name="TC" style:family="table-cell"><style:table-cell-properties fo:border="0.06cm solid #000000" '
           'fo:padding="0.15cm"/></style:style>'
         + '<style:style style:name="fr" style:family="graphic"><style:graphic-properties style:wrap="none" '
           'style:vertical-pos="from-top" style:vertical-rel="page" style:horizontal-pos="from-left" style:horizontal-rel="page"/></style:style>'
         + '<style:page-layout style:name="WL"><style:page-layout-properties fo:page-width="21cm" fo:page-height="29.7cm" '
           'fo:margin-top="2cm" fo:margin-bottom="2cm" fo:margin-left="2cm" fo:margin-right="2cm"/></style:page-layout>')
wmaster = '<office:master-styles><style:master-page style:name="Standard" style:page-layout-name="WL"/></office:master-styles>'
cells = [['Organite', 'Rôle', 'Présent chez'], ['Noyau', 'garde l\'information', 'animaux, végétaux'],
         ['Mitochondrie', 'produit l\'énergie', 'animaux, végétaux'], ['Chloroplaste', 'capte la lumière', 'végétaux']]
table = ('<table:table table:name="Organites" table:style-name="Tab"><table:table-column table:number-columns-repeated="3"/>'
         + ''.join('<table:table-row>' + ''.join(f'<table:table-cell table:style-name="TC" office:value-type="string">{wp(c)}</table:table-cell>' for c in r)
                   + '</table:table-row>' for r in cells)
         + '</table:table>')
section = '<text:section text:style-name="Cols" text:name="Deux colonnes">' + ''.join(wp(f'{n}. {LOREM}') for n in range(1, 5)) + '</text:section>'
wbody = ('<office:text>'
         + frame_page('Image 1', img, 1, 11, 5, 8, 6) + frame_page('Image 2', img2, 2, 2, 14, 8, 6)
         + '<text:h text:style-name="WT" text:outline-level="1">La cellule, unité du vivant</text:h>'
         + wp(LOREM)
         + '<text:h text:style-name="WS" text:outline-level="2">Ce que fait une cellule</text:h>'
         + wp(LOREM) + wp(LOREM)
         + section
         + '<text:h text:style-name="WB" text:outline-level="2">Les organites</text:h>'
         + wp('Le tableau range trois organites selon leur rôle.')
         + table
         + wp(LOREM)
         + '</office:text>')
word = doc('application/vnd.oasis.opendocument.text', ff('Liberation Serif', 'Liberation Sans'), '', wauto, wbody)
open(f'{out}/word.fodt', 'w', encoding='utf-8').write(word.replace('</office:automatic-styles>', '</office:automatic-styles>' + wmaster))
```

- [ ] **4. Écrire le corpus d'après** —
  `cd /home/adminjd/.cache/tmp/oh69-clone && D=$HOME/.cache/tmp/oh69-t2 && nice -n 19 python3 -I scripts/essais/fabriques/og58-corpus.py "$D/apres" "$D/photo.png" && sha256sum "$D/apres/polices.fodt" "$D/apres/diapos.fodp" && ls "$D/apres"`
  → `ok` ; empreintes égales à celles de l'étape 1 ; `diapos.fodp polices.fodt word.fodt`.

- [ ] **5. Convertir et contrôler** (sous verrou, charge sous 6) —

```bash
cd /home/adminjd/.cache/tmp/oh69-clone && export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH
D=$HOME/.cache/tmp/oh69-t2
timeout 3600 bash -c 'until [ "$(awk "{print int(\$2)}" /proc/loadavg)" -lt 6 ]; do sleep 30; done'
flock "$HOME/.cache/tmp/roomboard-build-1.lock" bash -c '
  D='"$D"'
  for f in docx doc odt; do
    nice -n 19 soffice -env:UserInstallation=file://$D/lo --headless --convert-to $f --outdir $D/apres $D/apres/word.fodt >/dev/null 2>&1 || exit 1
    mkdir -p $D/pdf-$f
    nice -n 19 soffice -env:UserInstallation=file://$D/lo --headless --convert-to pdf --outdir $D/pdf-$f $D/apres/word.$f >/dev/null 2>&1 || exit 1
  done'
for f in docx doc odt; do
  echo "== $f"; pdfinfo "$D/pdf-$f/word.pdf" | grep '^Pages:'
  echo "images : $(pdfimages -list "$D/pdf-$f/word.pdf" | tail -n +3 | awk '$3=="image"' | wc -l)"  # les lignes smask (alpha) ne comptent pas
  pdffonts "$D/pdf-$f/word.pdf" | grep -oE 'Liberation(Serif|Sans)[A-Za-z-]*' | sort -u | tr '\n' ' '; echo
done
pgrep -af soffice || echo "aucun soffice"
```

  Attendu, pour chacun de `docx`, `doc`, `odt` : `Pages: 2`, `images : 2`, au moins `LiberationSerif` et
  `LiberationSans-Bold` ; puis `aucun soffice`. Si `Pages:` vaut 3 : réduire la section à 3 paragraphes
  (`range(1, 4)`) et rejouer les étapes 4 et 5 ; si 1 : passer à 5 paragraphes (`range(1, 6)`).

- [ ] **6. Commit**

```bash
cd /home/adminjd/.cache/tmp/oh69-clone
git add scripts/essais/fabriques/og58-corpus.py
git commit -m "test(oh69): add a two-page Word document to the OG58 corpus factory

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

<a id="tache-t3"></a>
### Tâche T3 — Coque simulée et `pdfMeasures`

**Objectif :** un module `scripts/essais/coque-simulee.mjs` qui fait croire à la page qu'elle tourne dans la coque
(D30, DA6) : faux `__TAURI_INTERNALS__` injecté avant la page, commandes servies par Node avec la forme de leur réponse
Rust, `roomboard://dropped` émis comme la coque ; toute commande non relevée fait échouer avec son nom (H2-8). Son
propre essai (`--essai`) prouve qu'il marche sur l'application d'aujourd'hui (dépôt d'un `.pptx`). En plus, `pdfMeasures`
entre dans `commun.mjs` et l'essai d'OG99 l'appelle.

**Patron à ne pas reprendre :** `mockIPC` de `@tauri-apps/api/mocks` (`node_modules/@tauri-apps/api/mocks.js:120-170`,
version 2.12.5) — un gestionnaire unique qui répond à toute commande, `undefined` compris : une commande oubliée passe
en silence et l'essai prouve une coque qui n'existe pas. Pas non plus l'hôte de repli (`?fichiers=repli`,
`og99-pdf-modifiable-navigateur.mjs:446`) : il ne passe jamais par `officeHandler`.
**Chemin de référence :** `apps/web/src/platform/host-tauri.ts:92-156` (`grantedFile`, `convertOffice`, `openOriginal`),
`:191-221` (`onDrop`), `:311-374` (`loadTauriPorts`) ; `apps/web/src/platform/files.ts:167-185` ;
`apps/desktop/src-tauri/src/main.rs:60-76`, `:121`, `:157-196`, `:205-215`, `:357-366`.

**Fichiers :**
- Créer : `scripts/essais/coque-simulee.mjs`
- Modifier : `scripts/essais/commun.mjs:230` (ajout après `choosePdf`) ; `scripts/essais/og99-pdf-modifiable-navigateur.mjs:16`, `:87-88`

**Interfaces :**
- Consomme : rien d'une tâche (application construite par l'étape 1).
- Produit :
  - `installerCoqueSimulee(context, page, o): Promise<CoqueSimulee>` dans `scripts/essais/coque-simulee.mjs`, appelé avant
    `page.goto` ; `o = { convert(path: string): Promise<string>, originals: string[], octets?: Buffer[], dir: string }` —
    `convert` rend le chemin du PDF converti ; `originals` reçoit le nom de chaque original envoyé par « Modifier dans
    l'application d'origine », `octets` ses octets ; `dir` reçoit les enregistrements.
    `CoqueSimulee = { deposer(paths: string[]): Promise<void>, messages: string[], ecrits: string[], commandes: Set<string>, ecoutes: Set<string>, inconnues: string[] }`
    — `messages` : textes des boîtes de la coque (avis, questions) ; `ecrits` : chemins écrits par `plugin:fs|write_file`.
  - `DROPPED_EVENT = "roomboard://dropped"` et `K8_NOTICE = "Bibliothèque : dossier Documents introuvable"` exportés.
    `plugin:path|resolve_directory` (appelé au démarrage par `main.ts:331`, `:341`) est servi par un rejet
    (`"unknown path"`, comme le greffon sans dossier Documents) : repli K8, deux avis K8 dans `messages` au démarrage.
  - `pdfMeasures(page): Promise<Array<{ name: string, ms: number }>>` dans `scripts/essais/commun.mjs`.
- Réutilise : `scripts/essais/og99-pdf-modifiable-navigateur.mjs:87-88` — `measures()` devient `pdfMeasures(page)` de
  `commun.mjs` (même filtre `^pdf-(extraction|pose) p\d+$`, même arrondi).
- Réutilise : `scripts/essais/commun.mjs` — `serve({ headers, dist })`, `coqueCsp()`, `loadPlaywright()`, `frames(page)`,
  `solidPng(w, h, rgb)`, `TAB`, `VIEWPORT`, `DIST`, `ROOT` ; `scripts/essais/fabriques/pdf.mjs` — `pdfDiapos(lib, png)`.
- Rapport de la tâche : `Réutilisation : appelé commun.mjs (serve, coqueCsp, loadPlaywright, frames), fabriques/pdf.mjs (pdfDiapos)` ou `Réutilisation : écart — <pourquoi>`,
  et la liste des commandes et écoutes relevées au démarrage (sortie de l'étape 5).

**Test et commande bornée :**
- `cd /home/adminjd/.cache/tmp/oh69-clone && export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH && nice -n 19 node scripts/essais/coque-simulee.mjs --essai 2>&1 | tail -8`
  → lignes `commandes du démarrage : …` (contient `plugin:path|resolve_directory`), `écoutes : …` (contient
  `roomboard://dropped`), `avis du démarrage : Bibliothèque : dossier Documents introuvable (unknown path) : … | …` (deux
  avis K8), puis `coque simulée : OK`.
- Test à garder vert (zone touchée : `commun.mjs`, essai OG99) :
  `cd /home/adminjd/.cache/tmp/oh69-clone && nice -n 19 node scripts/essais/og99-pdf-modifiable-navigateur.mjs 2>&1 | tail -4` → `OG99 PDF modifiable : OK`.

**Preuve visuelle :** aucune (outil d'essai ; aucune interface du produit change).

**Contraintes (recopiées) :**
- GC1 — `export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH` avant toute commande.
- GC2 — `CARGO_BUILD_JOBS=2`, tout en `nice -n 19` ; `verifier.sh` avec le `target/` du clone (ne pas fixer `CARGO_TARGET_DIR`).
- GC3 — `scripts/verifier.sh` passe par `node ~/.claude/scripts/vm/suite-vm.cjs -- <commande>`.
- GC5 — aucun `tauri build`, aucun bundle.
- GC6 — aucun délai relevé dans les essais existants, aucun test désactivé.
- GC7 — aucune dépendance neuve (`@tauri-apps/api/mocks` n'est pas importé : DA6).
- GC9 — `git add` fichier par fichier ; commit en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- GC12 — aucun fichier sous `apps/` touché.
- GC13 — aucun Chromium laissé.
- GC14 — aucun changement Rust.

**Interdits :** répondre à une commande par une valeur générique (`null` pour tout, `undefined`) ; servir une commande sans
la forme de sa réponse Rust ou de son plugin ; changer la page pour l'essai.

**Terminé quand :** `verifier.sh : OK` à l'étape 1, `coque simulée : OK`, `OG99 PDF modifiable : OK`, commit fait.

**Étapes :**

- [ ] **1. Construire la base** (application, Wasm, CLI, `roomboard-office` : requis par T3 à T5 ; aucun code du produit
  n'a changé) — `cd /home/adminjd/.cache/tmp/oh69-clone && export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH && git diff --stat 5d664c32 -- apps crates && node ~/.claude/scripts/vm/suite-vm.cjs -- nice -n 19 bash scripts/verifier.sh 2>&1 | tail -25`
  → `git diff` vide ; `module Wasm : <N> octets`, `module formats : <M> octets`, `CLI : OK`, `verifier.sh : OK`.
  Recopier les deux tailles dans le rapport de la tâche (« tailles de la base »).

- [ ] **2. Écrire le test qui échoue** — l'essai du module est sa propre preuve :
  `nice -n 19 node scripts/essais/coque-simulee.mjs --essai` → échec `Cannot find module` (fichier absent).

- [ ] **3. Écrire `scripts/essais/coque-simulee.mjs`** —

```js
#!/usr/bin/env node
// Coque simulée des essais Chromium (cadrage oh69-imports-word, D30, DA6, H2-8). Un faux `__TAURI_INTERNALS__` posé avant
// la page (`addInitScript`) fait choisir l'hôte `tauri` (`files.ts:167-185`) ; la page parle à la coque par `invoke` et
// `listen` (`host-tauri.ts`), servis ici par Node (`exposeFunction`). Seules les commandes relevées dans le code sont
// servies, avec la forme de leur réponse Rust (`apps/desktop/src-tauri/src/main.rs`) ou de leur plugin ; toute autre est
// refusée avec son nom et relevée dans `inconnues`, sans réponse inventée (H2-8). `convert_office` appelle
// `o.convert(path)` (vrai roomboard-office, ou PDF fabriqué) et accorde le PDF rendu, comme `convert_granted`. Ne prouve
// ni la boîte GTK, ni le vrai dépôt (`WindowEvent::DragDrop`), ni le processus Rust de la coque.
//   node scripts/essais/coque-simulee.mjs --essai : démarrage dans la coque simulée (commandes et écoutes relevées), puis
//   dépôt de diapos.pptx (PDF fabriqué) → onglet diapos.roomboard, sans question. Code : 0 réussi, 1 échec, 2 outil absent.
import { existsSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { coqueCsp, DIST, frames, loadPlaywright, ROOT, serve, solidPng, TAB, VIEWPORT } from "./commun.mjs";
import { pdfDiapos } from "./fabriques/pdf.mjs";

export const DROPPED_EVENT = "roomboard://dropped";
/** K8 (library.ts:408-409, `mineMemoryMessage`) : début de l'avis du repli en mémoire, dit deux fois au démarrage. */
export const K8_NOTICE = "Bibliothèque : dossier Documents introuvable";
/** `host-tauri.ts:83` : nom de l'original, encodé en pourcentage. */
const NAME_HEADER = "x-roomboard-name";

/** Contexte de la page, sérialisé par `addInitScript` : aucune variable extérieure. */
function coquePage() {
  const callbacks = new Map();
  const listeners = new Map();
  let next = 1;
  const enBase64 = (u8) => {
    let s = "";
    for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000));
    return btoa(s);
  };
  const deBase64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  window.__TAURI_INTERNALS__ = {
    metadata: { currentWindow: { label: "main" }, currentWebview: { windowLabel: "main", label: "main" } },
    plugins: { path: { sep: "/", delimiter: ":" } },
    callbacks,
    transformCallback(cb, once = false) {
      const id = next++;
      callbacks.set(id, (data) => {
        if (once) callbacks.delete(id);
        return cb?.(data);
      });
      return id;
    },
    unregisterCallback(id) {
      callbacks.delete(id);
    },
    runCallback(id, data) {
      callbacks.get(id)?.(data);
    },
    convertFileSrc: (path, protocol = "asset") => `${protocol}://localhost/${encodeURIComponent(path)}`,
    async invoke(cmd, args = {}, options) {
      // api event.js:134 : `listen` rend un id d'écoute ; la coque appelle ensuite le rappel `handler`.
      if (cmd === "plugin:event|listen") {
        const eventId = next++;
        if (!listeners.has(args.event)) listeners.set(args.event, new Map());
        listeners.get(args.event).set(eventId, args.handler);
        await window.__coqueCommande(cmd, { event: args.event }, null);
        return eventId;
      }
      if (cmd === "plugin:event|unlisten") {
        listeners.get(args.event)?.delete(args.eventId);
        return null;
      }
      const body = args instanceof Uint8Array ? { __octets: enBase64(args) } : args;
      const r = await window.__coqueCommande(cmd, body, options?.headers ?? null);
      if ("erreur" in r) throw r.erreur;
      if ("octets" in r) return deBase64(r.octets).buffer;
      return r.valeur;
    },
  };
  window.__TAURI_EVENT_PLUGIN_INTERNALS__ = {
    unregisterListener(event, eventId) {
      listeners.get(event)?.delete(eventId);
    },
  };
  window.__coqueEmettre = (event, payload) => {
    const seen = [...(listeners.get(event) ?? new Map())];
    for (const [eventId, handler] of seen) callbacks.get(handler)?.({ event, id: eventId, payload });
    return seen.length;
  };
}

/**
 * Pose la coque simulée sur `page` (qui appartient à `context`), avant `page.goto`.
 * @param {import("playwright").BrowserContext} context
 * @param {import("playwright").Page} page
 * @param {{ convert(path: string): Promise<string>, originals: string[], octets?: Buffer[], dir: string }} o
 * @returns {Promise<{ deposer(paths: string[]): Promise<void>, messages: string[], ecrits: string[], commandes: Set<string>, ecoutes: Set<string>, inconnues: string[] }>}
 */
export async function installerCoqueSimulee(context, page, o) {
  if (page.context() !== context) throw new Error("coque simulée : la page n'appartient pas au contexte donné");
  const accordes = new Set();
  const conversions = new Map();
  const messages = [];
  const ecrits = [];
  const commandes = new Set();
  const ecoutes = new Set();
  const inconnues = [];
  let n = 0;
  const accorde = (path) => (accordes.has(path) ? null : { erreur: `chemin non accordé : ${path}` });
  // Une ligne par commande relevée (démarrage, dépôt, conversion, enregistrement, original) ; forme de la réponse Rust.
  const table = {
    // main.rs:157 : vrai si LibreOffice ou Microsoft Office a été trouvé au lancement.
    office_converter: () => ({ valeur: true }),
    // main.rs:121 : fichiers passés au lancement.
    launch_files: () => ({ valeur: [] }),
    // main.rs:357 : annotation non prise en charge ici (aucun écran).
    annotation_support: () => ({ valeur: { supported: false, reason: null, screens: 1, transparent: true } }),
    // main.rs:74 : taille d'un chemin accordé.
    granted_file_size: ({ path }) => accorde(path) ?? { valeur: statSync(path).size },
    // main.rs:62 : morceau brut (`ipc::Response` : ArrayBuffer côté page).
    read_granted_file: ({ path, offset, len }) => accorde(path) ?? { octets: readFileSync(path).subarray(offset, offset + len).toString("base64") },
    // main.rs:164 : `{ id, pdf, size }`, le PDF accordé ; rejet : code stable (chaîne).
    convert_office: async ({ path }) => {
      const refus = accorde(path);
      if (refus !== null) return refus;
      let pdf;
      try {
        pdf = await o.convert(path);
      } catch (e) {
        return { erreur: typeof e === "string" ? e : "failed" };
      }
      const id = `c${++n}`;
      conversions.set(id, pdf);
      accordes.add(pdf);
      return { valeur: { id, pdf, size: statSync(pdf).size } };
    },
    // main.rs:192 : accord retiré, PDF supprimé.
    release_conversion: ({ id }) => {
      const pdf = conversions.get(id);
      if (pdf !== undefined) {
        accordes.delete(pdf);
        rmSync(pdf, { force: true });
        conversions.delete(id);
      }
      return { valeur: null };
    },
    // main.rs:208 : corps brut, nom dans l'en-tête `x-roomboard-name` ; rend l'id de la copie.
    open_original: (args, headers) => {
      o.originals.push(decodeURIComponent(headers?.[NAME_HEADER] ?? ""));
      o.octets?.push(Buffer.from(args.__octets ?? "", "base64"));
      return { valeur: `copie-${o.originals.length}` };
    },
    // api event.js:134 : l'écoute est tenue dans la page ; Node la relève.
    "plugin:event|listen": ({ event }) => {
      ecoutes.add(event);
      return { valeur: null };
    },
    // plugin-dialog 2.8.4 : `message` sert aussi `ask` (boutons `YesNo` ou `OkCancelCustom`) ; réponse : premier bouton.
    "plugin:dialog|message": ({ message, buttons }) => {
      messages.push(String(message));
      if (buttons === "YesNo") return { valeur: "Yes" };
      if (buttons !== null && typeof buttons === "object" && Array.isArray(buttons.OkCancelCustom)) return { valeur: buttons.OkCancelCustom[0] };
      return { valeur: "Ok" };
    },
    // plugin-dialog 2.8.4 `save` : le fichier proposé, rangé dans `o.dir`.
    "plugin:dialog|save": ({ options }) => ({ valeur: join(o.dir, basename(String(options?.defaultPath ?? "sans-nom.roomboard"))) }),
    // plugin-fs 2.7.1 `writeFile` : corps brut, chemin encodé dans l'en-tête `path`.
    "plugin:fs|write_file": (args, headers) => {
      const path = decodeURIComponent(headers?.path ?? "");
      writeFileSync(path, Buffer.from(args.__octets ?? "", "base64"));
      ecrits.push(path);
      return { valeur: null };
    },
    // api window.js : titre de la fenêtre.
    "plugin:window|set_title": () => ({ valeur: null }),
    // api path.js:345 (`documentDir`) : appelé au démarrage par main.ts:331 et :341 (host-tauri.ts:372). Rejet, comme le
    // vrai greffon quand le dossier Documents manque (`Error::UnknownPath`, « unknown path ») : la page passe par le repli
    // K8 (`mineOrMemory`, library.ts:411-418), « Mes ressources » et « Mes fonds » en mémoire, avis dans `messages`.
    "plugin:path|resolve_directory": () => ({ erreur: "unknown path" }),
  };
  await page.exposeFunction("__coqueCommande", async (cmd, args, headers) => {
    commandes.add(cmd);
    const f = Object.hasOwn(table, cmd) ? table[cmd] : undefined;
    if (f === undefined) {
      inconnues.push(cmd);
      return { erreur: `coque simulée : commande inconnue ${cmd}` };
    }
    try {
      return await f(args ?? {}, headers);
    } catch (e) {
      return { erreur: `coque simulée : ${cmd} : ${e instanceof Error ? e.message : String(e)}` };
    }
  });
  await page.addInitScript(coquePage);
  return {
    async deposer(paths) {
      for (const p of paths) accordes.add(p); // la coque accorde les chemins avant d'émettre (CL5b-13)
      const seen = await page.evaluate(([event, payload]) => window.__coqueEmettre(event, payload), [DROPPED_EVENT, { paths, position: null }]);
      if (seen === 0) throw new Error(`coque simulée : aucune écoute de ${DROPPED_EVENT}`);
    },
    messages,
    ecrits,
    commandes,
    ecoutes,
    inconnues,
  };
}

/** `--essai` : démarrage dans la coque simulée, puis dépôt de diapos.pptx (aucune question avant et après OH69). */
async function essai(argv) {
  const LABEL = "coque simulée";
  if (!argv.includes("--essai")) {
    console.error(`${LABEL} : ÉCHEC — usage : node scripts/essais/coque-simulee.mjs --essai`);
    return 1;
  }
  if (!existsSync(join(DIST, "index.html"))) {
    console.error(`${LABEL} : ÉCHEC — apps/web/dist absent : lancer d'abord scripts/verifier.sh`);
    return 1;
  }
  const pw = await loadPlaywright();
  if (!pw) {
    console.error(`${LABEL} : outil absent — Playwright introuvable (PLAYWRIGHT_MODULE=…)`);
    return 2;
  }
  const lib = createRequire(join(ROOT, "apps", "web", "package.json"))("pdf-lib");
  const server = await serve({ headers: { "Content-Security-Policy": coqueCsp() } });
  const tmp = await mkdtemp(join(tmpdir(), "roomboard-coque-simulee-"));
  let browser = null;
  try {
    browser = await pw.chromium.launch({ args: ["--no-sandbox"] });
    const context = await browser.newContext({ viewport: VIEWPORT });
    await context.route("**/*", (r) => (new URL(r.request().url()).hostname === "127.0.0.1" ? r.continue() : r.abort()));
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    let k = 0;
    const servis = [];
    const coque = await installerCoqueSimulee(context, page, {
      convert: async () => {
        const p = join(tmp, `conv-${++k}.pdf`);
        writeFileSync(p, await pdfDiapos(lib, solidPng(200, 150, [40, 120, 200])));
        servis.push(p);
        return p;
      },
      originals: [],
      dir: tmp,
    });
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    await page.waitForSelector("#stage");
    await frames(page);
    const kind = await page.getAttribute("#stage", "data-fichiers");
    // K8 (main.ts:327-345) : dossier Documents refusé → deux avis « Bibliothèque : dossier Documents introuvable (…) ».
    for (let i = 0; i < 100 && coque.messages.filter((m) => m.startsWith(K8_NOTICE)).length < 2; i++) await new Promise((r) => setTimeout(r, 100));
    console.log(`commandes du démarrage : ${[...coque.commandes].sort().join(", ")}`);
    console.log(`écoutes : ${[...coque.ecoutes].sort().join(", ")}`);
    console.log(`avis du démarrage : ${coque.messages.join(" | ")}`);
    if (kind !== "tauri") throw new Error(`hôte attendu « tauri », lu « ${kind} »`);
    if (coque.messages.length !== 2 || !coque.messages.every((m) => m.startsWith(K8_NOTICE))) throw new Error(`avis du démarrage attendus : les deux avis K8 ; lus : ${coque.messages.join(" | ")}`);
    if (coque.inconnues.length > 0) throw new Error(`commandes inconnues au démarrage : ${coque.inconnues.join(", ")}`);
    if (!coque.ecoutes.has(DROPPED_EVENT)) throw new Error(`aucune écoute de ${DROPPED_EVENT}`);
    const n0 = await page.locator(TAB).count();
    await coque.deposer([join(ROOT, "crates", "roomboard-shell", "tests", "fixtures", "diapos.pptx")]);
    await page.waitForFunction((n) => document.querySelectorAll('[role="tab"][data-tab]').length === n + 1, n0, { timeout: 60000 });
    const fichier = await page.getAttribute("#stage", "data-fichier");
    if (fichier !== "diapos.roomboard") throw new Error(`onglet attendu « diapos.roomboard », lu « ${fichier} »`);
    if ((await page.locator('[data-panel="pdf-import"]').count()) !== 0) throw new Error("diapos.pptx : une boîte de choix s'est ouverte");
    if (!coque.commandes.has("convert_office") || !coque.commandes.has("release_conversion")) throw new Error(`conversion non servie : ${[...coque.commandes].join(", ")}`);
    if (servis.some((p) => existsSync(p))) throw new Error("release_conversion n'a pas retiré le PDF converti");
    if (coque.inconnues.length > 0) throw new Error(`commandes inconnues : ${coque.inconnues.join(", ")}`);
    if (errors.length > 0) throw new Error(`erreurs de la page : ${errors.join(" | ")}`);
    console.log(`${LABEL} : OK`);
    return 0;
  } catch (e) {
    console.error(`${LABEL} : ÉCHEC — ${e instanceof Error ? e.message : e}`);
    return 1;
  } finally {
    await browser?.close();
    server.close();
    await rm(tmp, { recursive: true, force: true });
  }
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = await essai(process.argv.slice(2));
```

- [ ] **4. Ajouter `pdfMeasures` à `commun.mjs`** — après la fonction `choosePdf` (ligne 230) :

```js
/** OG99 (D26), OH69 (D29) : mesures « pdf-extraction p<n> » et « pdf-pose p<n> » de la chronologie de performance, en
 *  millisecondes arrondies, dans l'ordre de la chronologie. */
export function pdfMeasures(page) {
  return page.evaluate(() => performance.getEntriesByType("measure").filter((m) => /^pdf-(extraction|pose) p\d+$/.test(m.name)).map((m) => ({ name: m.name, ms: Math.round(m.duration) })));
}
```

  Dans `og99-pdf-modifiable-navigateur.mjs` : ajouter `pdfMeasures` à l'import de la ligne 16 (ordre alphabétique, après
  `pageTo`) et remplacer les lignes 87-88 par :

```js
  const measures = () => pdfMeasures(page);
```

- [ ] **5. Le voir passer, inventaire compris** —
  `cd /home/adminjd/.cache/tmp/oh69-clone && export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH && nice -n 19 node scripts/essais/coque-simulee.mjs --essai 2>&1 | tail -8`
  → `coque simulée : OK`. Si la sortie dit `commandes inconnues au démarrage : X` : servir chaque `X` d'après sa commande
  Rust (`apps/desktop/src-tauri/src/main.rs`, `generate_handler!` ligne 610) ou son plugin (`node_modules/.pnpm/@tauri-apps+…`,
  versions de `apps/web/package.json:13-15`), une ligne dans `table` avec un commentaire `fichier:ligne`, jamais une
  réponse générique ; puis rejouer. Recopier les lignes `commandes du démarrage` et `écoutes` dans le rapport.

- [ ] **6. Garder OG99 vert** —
  `cd /home/adminjd/.cache/tmp/oh69-clone && nice -n 19 node scripts/essais/og99-pdf-modifiable-navigateur.mjs 2>&1 | tail -4`
  → `OG99 PDF modifiable : OK`. Puis `pgrep -af "chrome-headless|chromium" || echo "aucun navigateur"` → `aucun navigateur`.

- [ ] **7. Commit**

```bash
cd /home/adminjd/.cache/tmp/oh69-clone
git add scripts/essais/coque-simulee.mjs
git add scripts/essais/commun.mjs
git add scripts/essais/og99-pdf-modifiable-navigateur.mjs
git commit -m "test(oh69): simulated shell for Chromium essays, shared pdfMeasures

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

<a id="tache-t4"></a>
### Tâche T4 — Essai OH69 (coque simulée, mesures, captures)

**Objectif :** `scripts/essais/oh69-imports-word-navigateur.mjs` (D30) : par défaut, S1, S3 et S4 dans la coque simulée
avec un PDF fabriqué à la place de LibreOffice (déterministe, branché dans `verifier.sh --e2e`, D32) ; avec
`--libreoffice`, le corpus Word converti par le vrai `roomboard-office`, S1 sur `word.docx` et les mesures de S2 (SSIM par
page, éléments, temps) ; `--avant` mesure la voie d'aujourd'hui sur les mêmes fichiers ; `--rapport` écrit sa section
de `docs/essais/oh69-imports-word.md` ; `--captures` les captures 2x. À ce stade (aucun code du produit changé), le mode
par défaut doit échouer à S1, et `--libreoffice --avant` réussir.

**Patron à ne pas reprendre :** la prise d'OG93 en rapport fixe `height: (w * 3) / 4` (`og93-notebook-ssim.mjs:111`) :
ici chaque page a sa hauteur (lue par `state` de la CLI). Une mesure avant et une mesure après prises autrement (autre
caméra, autre réduction, autre rectangle) : interdit, une seule fonction `mesurer` sert les deux. Pas de
`page.clock.setFixedTime` (vide la chronologie de performance, `og99-pdf-modifiable-navigateur.mjs:444`). Pas de temps
d'import lu avant la fin des poses (piège `roomboard-mesure-performance-inclut-le-rendu-synchrone`).
**Chemin de référence :** `scripts/essais/og93-notebook-ssim.mjs:87-150` (prise, réduction dans le navigateur, SSIM dans
Node) ; `scripts/essais/og99-pdf-modifiable-navigateur.mjs:35-125` (outils : `waitAttr`, `rewrite`, `drag`, `state`),
`:148-200` (S1), `:248-270` (corpus par LibreOffice).

**Fichiers :**
- Créer : `scripts/essais/oh69-imports-word-navigateur.mjs`
- Modifier : `scripts/verifier.sh:150-151` (ligne e2e) ; `scripts/tests/verifier-e2e.test.sh:21` (garde)

**Interfaces :**
- Consomme : T1 `ssimOf({ a, b, w, h })` (`scripts/essais/ssim.mjs`) ; T2 `og58-corpus.py <dossier> <png>` → `word.fodt`,
  repères (titre en haut de page 1, image 1 à 11 cm × 5 cm, 8 × 6 cm) ; T3 `installerCoqueSimulee(context, page, o)`,
  `pdfMeasures(page)`.
- Produit : `node scripts/essais/oh69-imports-word-navigateur.mjs [--libreoffice [--avant] [--rapport] [--captures] [--dist <dossier>] [fichier…]]`,
  code 0 / 1 / 2 ; dernière ligne `OH69 imports Word : OK` ; lignes `ok — S2 : <fichier> : SSIM …` ; rapport à sections
  balisées `<!-- avant -->`, `<!-- apres -->`, `<!-- wasm -->`, `<!-- coque -->` (seule la section du mode joué est
  réécrite ; `wasm` et `coque` sont tenues à la main par T13 et T12).
- Réutilise : `crates/roomboard-shell/src/bin/roomboard-office.rs` — `roomboard-office <entrée Office> <sortie.pdf>`
  (binaire `target/debug/roomboard-office`, ou `ROOMBOARD_OFFICE`), lancé par `convert` de la coque simulée.
- Réutilise : `scripts/essais/ssim.mjs` — `ssimOf({ a, b, w, h }): number`.
- Réutilise : `scripts/essais/commun.mjs` — `clickItem`, `coqueCsp`, `DIST`, `Echec`, `frames`, `gitSha`, `item`,
  `loadPlaywright`, `pageTo`, `pdfMeasures`, `ROOT`, `serve`, `sha256`, `solidPng`, `stageMouse`, `TAB` ;
  `scripts/essais/fabriques/pdf.mjs` — `DIAPOS`, `pdfDiapos`, `pdfScan`.
- Rapport de la tâche : `Réutilisation : appelé ssim.mjs, coque-simulee.mjs, commun.mjs, fabriques/pdf.mjs, roomboard-office`
  ou `Réutilisation : écart — <pourquoi>` (les fonctions locales `rewrite` et `drag` reprennent celles, non exportées,
  d'OG99 : l'écrire tel quel en écart).

**Test et commande bornée :**
- Rouge attendu (mode par défaut, code du produit d'avant) :
  `cd /home/adminjd/.cache/tmp/oh69-clone && export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH && nice -n 19 node scripts/essais/oh69-imports-word-navigateur.mjs 2>&1 | tail -6`
  → `ok — coque simulée : hôte tauri choisi`, puis `OH69 imports Word : ÉCHEC — boîte « Comment importer ce document ? » attendue ; aucune boîte`, code 1.
- Vert attendu (voie d'aujourd'hui, corpus seul, sans rapport), sous verrou :
  `cd /home/adminjd/.cache/tmp/oh69-clone && flock ~/.cache/tmp/roomboard-build-1.lock nice -n 19 node scripts/essais/oh69-imports-word-navigateur.mjs --libreoffice --avant 2>&1 | tail -8`
  → 3 lignes `ok — S2 : word.docx|word.doc|word.odt : SSIM …`, `OH69 imports Word : OK`.
- Garde : `bash scripts/tests/verifier-e2e.test.sh 2>&1 | tail -3` → `verifier-e2e.test.sh : OK`.

**Preuve visuelle :** aucune dans cette tâche (captures en T11).

**Contraintes (recopiées) :**
- GC1 — `export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH` avant toute commande.
- GC2 — tout en `nice -n 19`.
- GC4 — une conversion LibreOffice en lot passe par `flock ~/.cache/tmp/roomboard-build-1.lock`, charge sur 5 min sous 6.
- GC6 — aucun seuil ni délai relevé (`0,76` fixe, D27), aucun test désactivé.
- GC8 — aucun fichier converti ni téléchargé commité ; corpus dans `~/.cache/tmp/oh69-corpus/` (D25).
- GC9 — `git add` fichier par fichier ; commit en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- GC10 — l'essai lit les textes de l'écran mot pour mot (aucun texte du produit écrit ici).
- GC11 — l'essai contrôle les cibles de 48 px et joue le clavier (flèche bas, Entrée, Échap).
- GC12 — aucun fichier sous `apps/` touché.
- GC13 — aucun Chromium ni `soffice` laissé.

**Interdits :** passer une option à la ligne de `verifier.sh` (DA5) ; LibreOffice dans le mode par défaut ; copier un
fichier en argument ; écrire le rapport sans `--rapport` ; écrire une capture sans `--captures`.

**Terminé quand :** le rouge et le vert ci-dessus sont observés tels quels, la garde passe, commit fait.

**Étapes :**

- [ ] **1. Écrire l'essai** — `scripts/essais/oh69-imports-word-navigateur.mjs` :

```js
#!/usr/bin/env node
// Essai OH69 (cadrage oh69-imports-word, S1 à S4, D25 à D30, D32, D33) : un document Word dans la coque simulée
// (coque-simulee.mjs, DA6) — faux `__TAURI_INTERNALS__`, hôte `tauri` choisi par la page, dépôt émis comme la coque
// (`roomboard://dropped`). Application construite servie avec la CSP de la coque, Chromium headless, `hasTouch`.
// Par défaut (verifier.sh --e2e, aucune option) : `convert_office` rend un PDF fabriqué (fabriques/pdf.mjs), aucun
// LibreOffice — S1 boîte « Comment importer ce document ? », titre réécrit, photo glissée, enregistré, rouvert ; S3 page
// modifiable sans original, « Garder la page telle quelle » puis « Modifier dans l'application d'origine », Échap ; S4
// document fait d'images, .pptx sans question, PDF nommé x.docx.
// --libreoffice : word.fodt (og58-corpus.py) converti en .docx, .doc, .odt dans ~/.cache/tmp/oh69-corpus/, puis par le vrai
// roomboard-office ; S1 sur word.docx ; S2 : SSIM de chaque page en modifiable contre la même page en « Garder la page
// telle quelle » (même caméra « Ajuster la page », îlots masqués, prise 2x réduite à 960 de large, D26), éléments par
// page, temps (D29) ; moyenne ≥ 0,76 par fichier du corpus (D27). --avant : voie d'aujourd'hui (le PDF converti déposé,
// boîte « Comment importer ce PDF ? » ; `state` de la CLI du Word sans --pdf), sans seuil. --rapport : section de
// docs/essais/oh69-imports-word.md. --captures : captures 2x dans docs/design/captures/imports-word/ (D33). --dist :
// application servie (défaut apps/web/dist). Fichiers en argument : mesurés sans seuil, jamais copiés.
// Code : 0 réussi, 1 échec, 2 outil absent.
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { homedir, loadavg, tmpdir } from "node:os";
import { basename, extname, join, resolve } from "node:path";
import { installerCoqueSimulee, K8_NOTICE } from "./coque-simulee.mjs";
import { clickItem, coqueCsp, DIST, Echec, frames, gitSha, item, loadPlaywright, pageTo, pdfMeasures, ROOT, serve, sha256, solidPng, stageMouse, TAB } from "./commun.mjs";
import { DIAPOS, pdfDiapos, pdfScan } from "./fabriques/pdf.mjs";
import { ssimOf } from "./ssim.mjs";

const LABEL = "OH69 imports Word";
const lib = createRequire(join(ROOT, "apps", "web", "package.json"))("pdf-lib");
const CLI = join(ROOT, "apps", "cli", "dist", "roomboard.mjs");
const OFFICE = process.env.ROOMBOARD_OFFICE || join(ROOT, "target", "debug", "roomboard-office");
const FIX = join(ROOT, "crates", "roomboard-shell", "tests", "fixtures");
const CORPUS = join(homedir(), ".cache", "tmp", "oh69-corpus");
const CAPTURES = join(ROOT, "docs", "design", "captures", "imports-word");
const RAPPORT = join(ROOT, "docs", "essais", "oh69-imports-word.md");
const DIALOG = '[data-panel="pdf-import"]';
const WORD_TITLE = "Comment importer ce document ?";
const PDF_TITLE = "Comment importer ce PDF ?";
const NOT_LINKED = "cette page n'est pas liée à un fichier Word, Excel ou PowerPoint";
const WORD_SCAN = "Ce document est fait d'images : son texte ne peut pas devenir modifiable. Il est importé tel quel.";
const SEUIL = 0.76;
const VIEWPORT = { width: 1400, height: 1500 };
const CM = 72 / 2.54;
const SW = 1920 / (21 * CM);
const SD = 1920 / DIAPOS.w;
/** S1 par défaut : PDF fabriqué de 4 pages (DIAPOS) ; titre de la page 2, photo de la page 3. */
const S1_DEFAUT = {
  onglet: "cours.roomboard",
  pages: 4,
  titre: { page: 2, x: (DIAPOS.title.x + 40) * SD, y: (DIAPOS.title.top + DIAPOS.title.size / 2) * SD, debut: "Schéma du cycle" },
  image: { page: 3, x: (DIAPOS.photo.x + DIAPOS.photo.w / 2) * SD, y: (DIAPOS.photo.top + DIAPOS.photo.h / 2) * SD },
};
/** S1 avec LibreOffice : repères de word.fodt (og58-corpus.py, D25) — titre en haut de page 1, image 1 à 11 × 5 cm. */
const S1_WORD = {
  onglet: "word.roomboard",
  pages: 2,
  titre: { page: 1, x: (2 * CM + 40) * SW, y: (2 * CM + 13) * SW, debut: "La cellule" },
  image: { page: 1, x: 15 * CM * SW, y: 8 * CM * SW },
};
const ENTETE = `# OH69 — Documents Word modifiables dans la coque : mesures

Relevés par \`node scripts/essais/oh69-imports-word-navigateur.mjs --libreoffice [--avant] --rapport\`, joués par coque simulée (\`scripts/essais/coque-simulee.mjs\`, D30) : Chromium headless, CSP de la coque, conversion par le vrai \`roomboard-office\`. SSIM : la page en « Pouvoir modifier le texte et les images » contre la même page en « Garder la page telle quelle » (PDF de LibreOffice dessiné par pdf.js), même caméra « Ajuster la page », îlots masqués, prise 2x réduite à 960 de large (D26). Seuil : moyenne ≥ 0,76 par fichier du corpus (D27). Les sections « Tailles Wasm » et « Coque » sont écrites à la main (D31).

<!-- avant -->
<!-- /avant -->

<!-- apres -->
<!-- /apres -->

<!-- wasm -->
<!-- /wasm -->

<!-- coque -->
<!-- /coque -->
`;

function options(argv) {
  const o = { libreoffice: false, avant: false, rapport: false, captures: false, dist: DIST, fichiers: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--libreoffice") o.libreoffice = true;
    else if (a === "--avant") o.avant = true;
    else if (a === "--rapport") o.rapport = true;
    else if (a === "--captures") o.captures = true;
    else if (a === "--dist") o.dist = resolve(argv[++i]);
    else o.fichiers.push(resolve(a));
  }
  return o;
}

const attendre = async (cond, ms, quoi) => {
  for (const t0 = Date.now(); Date.now() - t0 < ms; ) {
    if (await cond()) return;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Echec(`${quoi} : rien après ${ms} ms`);
};

function etat(file, env = process.env) {
  const r = spawnSync("node", [CLI, "state", file], { encoding: "utf8", env });
  if (r.status !== 0) throw new Echec(`state ${basename(file)} : code ${r.status} ; ${r.stderr}`);
  return JSON.parse(r.stdout.split("\n")[0]);
}

/** D28 (a) : le Word dans la coque d'aujourd'hui, par `state` de la CLI sans --pdf. */
function etatWord(fichier) {
  const st = etat(fichier, { ...process.env, ROOMBOARD_OFFICE: OFFICE });
  return { elements: st.pages.reduce((n, p) => n + p.elements.length, 0), fonds: [...new Set(st.pages.map((p) => p.page.backdrop?.kind ?? "aucun"))].join(", ") };
}

/** Conversion par le vrai roomboard-office (même `convert_granted` que la coque), chronométrée (D29). */
function convertir(fichier, dossier) {
  mkdirSync(dossier, { recursive: true });
  const out = join(dossier, `${basename(fichier)}.pdf`);
  const t0 = Date.now();
  const r = spawnSync("nice", ["-n", "19", OFFICE, fichier, out], { encoding: "utf8", timeout: 600_000 });
  if (r.status !== 0 || !existsSync(out)) throw new Echec(`roomboard-office ${basename(fichier)} : code ${r.status} ; ${r.stderr}`);
  return { pdf: out, ms: Date.now() - t0 };
}

/** D25 : corpus recréé à chaque passe dans ~/.cache/tmp/oh69-corpus/ (hors dépôt). */
function fabriquerCorpus(tmp) {
  rmSync(CORPUS, { recursive: true, force: true });
  mkdirSync(CORPUS, { recursive: true });
  const png = join(tmp, "photo.png");
  writeFileSync(png, solidPng(400, 300, [40, 120, 200]));
  const py = spawnSync("python3", ["-I", join(ROOT, "scripts", "essais", "fabriques", "og58-corpus.py"), CORPUS, png], { encoding: "utf8" });
  if (py.status !== 0) throw new Echec(`og58-corpus.py : code ${py.status} ; ${py.stderr}`);
  for (const fmt of ["docx", "doc", "odt"]) {
    const lo = spawnSync("nice", ["-n", "19", "soffice", `-env:UserInstallation=file://${join(tmp, "lo")}`, "--headless", "--convert-to", fmt, "--outdir", CORPUS, join(CORPUS, "word.fodt")], { encoding: "utf8", timeout: 1_200_000 });
    if (lo.status !== 0 || !existsSync(join(CORPUS, `word.${fmt}`))) throw new Echec(`LibreOffice (${fmt}) : code ${lo.status} ; ${lo.stderr}`);
  }
  return ["docx", "doc", "odt"].map((e) => join(CORPUS, `word.${e}`));
}

async function shot(page, name) {
  mkdirSync(CAPTURES, { recursive: true });
  const path = join(CAPTURES, name);
  await frames(page);
  await page.screenshot({ path });
  console.log(`capture : ${path}`);
}

function outils(page, coque, attente) {
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  const check = (cond, msg) => {
    if (!cond) throw new Echec(msg);
    console.log(`ok — ${msg}`);
  };
  const attr = (n) => page.getAttribute("#stage", n);
  const waitAttr = (n, v) =>
    page.waitForFunction(([n, v]) => document.querySelector("#stage")?.getAttribute(n) === v, [n, v], { timeout: attente }).catch(async () => {
      throw new Echec(`${n} attendu « ${v} », lu « ${await attr(n)} »`);
    });
  const tabs = () => page.locator(TAB).count();
  const waitTabs = (n) =>
    page.waitForFunction((n) => document.querySelectorAll('[role="tab"][data-tab]').length === n, n, { timeout: attente }).catch(async () => {
      throw new Echec(`onglets attendus ${n}, lus ${await tabs()} ; avis : ${coque.messages.join(" | ")} ; erreurs : ${errors.join(" | ")}`);
    });
  const waitPoses = (n) =>
    page.waitForFunction((n) => performance.getEntriesByType("measure").filter((m) => /^pdf-pose p\d+$/.test(m.name)).length >= n, n, { timeout: attente }).catch(() => {
      throw new Echec(`poses attendues ${n}`);
    });
  const camera = async () => {
    const [zoom, tx, ty] = ((await attr("data-camera")) ?? "").split(",").map(Number);
    return { zoom, tx, ty };
  };
  const fit = async () => {
    await clickItem(page, "fit-page");
    await frames(page);
  };
  const toStage = async (x, y) => {
    const c = await camera();
    return [x * c.zoom + c.tx, y * c.zoom + c.ty];
  };
  const mouse = stageMouse(page);
  const editorText = () => page.$eval("#texte-edition", (z) => ("value" in z ? z.value : z.textContent) ?? "");
  /** Outil Texte puis clic au point monde (x, y) ; « MODIFIE » écrit en fin de texte ; Échap. Rend le texte d'avant. */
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
  /** Clic sur l'élément au point monde (x, y), puis glisser de 200 px en 20 pas. */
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
  /** Attend la boîte de choix et contrôle son titre mot pour mot. */
  const dialogue = async (titre) => {
    await page.waitForSelector(DIALOG, { state: "visible", timeout: attente }).catch(() => {
      throw new Echec(`boîte « ${titre} » attendue ; aucune boîte ; avis : ${coque.messages.join(" | ")}`);
    });
    const h = await page.textContent(`${DIALOG} h2`);
    check(h === titre, `boîte « ${titre} » (lue « ${h} »)`);
  };
  /** Ctrl+S : la coque simulée écrit le fichier ; rend son chemin. */
  const enregistrer = async () => {
    const n = coque.ecrits.length;
    await page.keyboard.press("Control+s");
    await attendre(async () => coque.ecrits.length > n, 30000, "enregistrement");
    return coque.ecrits[coque.ecrits.length - 1];
  };
  return { errors, check, attr, waitAttr, tabs, waitTabs, waitPoses, camera, fit, toStage, rewrite, drag, dialogue, enregistrer };
}

/** S1 : dépôt, boîte du document, choix 1 touché au doigt, titre réécrit, image glissée, enregistré, rouvert. */
async function s1(page, coque, t, { fichier, onglet, pages, titre, image, captures }) {
  const n0 = await t.tabs();
  await page.evaluate(() => performance.clearMeasures());
  await coque.deposer([fichier]);
  await t.dialogue(WORD_TITLE);
  t.check((await page.textContent(`${DIALOG} .rb-pdf-name`)) === basename(fichier), `S1 : « ${basename(fichier)} » sous le titre`);
  t.check((await page.getAttribute(`${DIALOG} [data-choice="editable"]`, "aria-checked")) === "true", "S1 : « Pouvoir modifier le texte et les images » choisi à l'ouverture");
  const heights = await page.$$eval(`${DIALOG} button`, (els) => els.map((e) => Math.round(e.getBoundingClientRect().height)));
  t.check(heights.every((h) => h >= 48), `S1 : cibles de 48 px au moins (${heights.join(", ")})`);
  if (captures) await shot(page, "boite-document.png");
  await page.tap(`${DIALOG} [data-pdf-action="import"]`);
  await page.waitForSelector(DIALOG, { state: "detached", timeout: 30000 });
  await t.waitTabs(n0 + 1);
  await t.waitAttr("data-fichier", onglet);
  await t.waitPoses(pages);
  await pageTo(page, titre.page);
  await t.fit();
  const els = Number(await t.attr("data-elements"));
  t.check(els > 0, `S1 : onglet ${onglet}, page ${titre.page} : ${els} éléments`);
  if (captures) await shot(page, "docx-modifiable.png");
  const before = await t.rewrite(titre.x, titre.y);
  t.check(before.startsWith(titre.debut), `S1 : outil Texte puis clic : le titre s'ouvre (« ${before.slice(0, 40)} »)`);
  if (captures) await shot(page, "texte-reecrit.png");
  await pageTo(page, image.page);
  await t.fit();
  const g = await t.drag(image.x, image.y);
  t.check(g.selection === "1" && Math.abs(g.moved - g.expected) < 2, `S1 : l'image suit le pointeur seule (${g.moved.toFixed(1)} pour ${g.expected.toFixed(1)} attendus, ${g.ms} ms en 20 pas)`);
  const saved = await t.enregistrer();
  const st = etat(saved);
  t.check(st.pages.every((p) => p.page.backdrop === null), "S1 : enregistré : aucun fond pdf-page");
  t.check(st.pages[titre.page - 1].elements.some((e) => e.kind === "text" && String(e.text.content).includes("MODIFIE")), "S1 : enregistré : le titre garde « MODIFIE »");
  t.check(st.pages[image.page - 1].elements.some((e) => e.kind === "image"), "S1 : enregistré : l'image est là");
  t.check(!st.assets.some((a) => a.name === basename(fichier)), "S1 : enregistré : aucun original du document en mode modifiable (D9)");
  const n1 = await t.tabs();
  await coque.deposer([saved]);
  await t.waitTabs(n1 + 1);
  await pageTo(page, titre.page);
  await t.fit();
  const again = await t.rewrite(titre.x, titre.y);
  t.check(again.includes("MODIFIE"), `S1 : rouvert : le titre réécrit est là (« ${again.slice(0, 40)} »)`);
  await pageTo(page, image.page);
  await t.fit();
  const moved = await t.drag(image.x + g.moved, image.y);
  t.check(moved.selection === "1", "S1 : rouvert : l'image déplacée est à sa nouvelle place");
  return g;
}

/** Mode par défaut : S1, S3, S4 avec un PDF fabriqué (aucun LibreOffice). */
async function parDefaut(page, coque, t, { tmp, originals, octets }) {
  const cours = join(FIX, "cours.docx");
  await s1(page, coque, t, { fichier: cours, ...S1_DEFAUT, captures: false });
  // S3 : sur la page modifiable (onglet rouvert de S1), « Modifier dans l'application d'origine » dit l'avis de D10.
  const m0 = coque.messages.length;
  await clickItem(page, "edit-original");
  await attendre(async () => coque.messages.length > m0, 10000, "avis de « Modifier dans l'application d'origine »");
  t.check(coque.messages.slice(m0).some((m) => m.includes(NOT_LINKED)) && originals.length === 0, `S3 : page modifiable : « ${NOT_LINKED} », rien envoyé`);
  // S3 : « Garder la page telle quelle » au clavier, puis « Modifier dans l'application d'origine ».
  let n = await t.tabs();
  await coque.deposer([cours]);
  await t.dialogue(WORD_TITLE);
  await page.keyboard.press("ArrowDown");
  t.check((await page.getAttribute(`${DIALOG} [data-choice="page"]`, "aria-checked")) === "true", "S3 : flèche bas : « Garder la page telle quelle » choisie");
  await page.keyboard.press("Enter");
  await t.waitTabs(n + 1);
  await t.waitAttr("data-fond", "pret");
  t.check((await t.attr("data-elements")) === "0", 'S3 : Entrée : chaque page en fond figé, aucun élément (data-elements="0")');
  await clickItem(page, "edit-original");
  await attendre(async () => originals.length === 1, 10000, "open_original de cours.docx");
  t.check(originals[0] === "cours.docx" && sha256(octets[0]) === sha256(readFileSync(cours)), "S3 : « Modifier dans l'application d'origine » envoie cours.docx et ses octets à la coque");
  // S3 : Échap : aucun onglet, aucun message.
  n = await t.tabs();
  const m1 = coque.messages.length;
  await coque.deposer([cours]);
  await t.dialogue(WORD_TITLE);
  await page.keyboard.press("Escape");
  await page.waitForSelector(DIALOG, { state: "detached", timeout: 30000 });
  await page.waitForTimeout(1000);
  t.check((await t.tabs()) === n && coque.messages.length === m1, "S3 : Échap : aucun onglet, aucun message");
  // S4 : document fait d'images : avis de D15, fond figé, original gardé.
  const images = join(tmp, "images.docx");
  copyFileSync(cours, images);
  n = await t.tabs();
  const m2 = coque.messages.length;
  await coque.deposer([images]);
  await t.dialogue(WORD_TITLE);
  await page.tap(`${DIALOG} [data-pdf-action="import"]`);
  await t.waitTabs(n + 1);
  await t.waitAttr("data-fond", "pret");
  t.check(coque.messages.slice(m2).includes(WORD_SCAN), `S4 : document fait d'images : « ${WORD_SCAN} » (${coque.messages.slice(m2).join(" | ")})`);
  await clickItem(page, "edit-original");
  await attendre(async () => originals.length === 2, 10000, "open_original de images.docx");
  t.check(originals[1] === "images.docx", "S4 : original gardé : « Modifier dans l'application d'origine » envoie images.docx");
  // S4 : un .pptx s'ouvre comme avant, sans question.
  n = await t.tabs();
  await coque.deposer([join(FIX, "diapos.pptx")]);
  await t.waitTabs(n + 1);
  t.check((await page.locator(DIALOG).count()) === 0, "S4 : diapos.pptx : aucune question, onglet ouvert");
  await t.waitAttr("data-fond", "pret");
  // S4 : un PDF nommé x.docx garde le titre du PDF.
  const x = join(tmp, "x.docx");
  writeFileSync(x, await pdfDiapos(lib, solidPng(200, 150, [40, 120, 200])));
  n = await t.tabs();
  await coque.deposer([x]);
  await t.dialogue(PDF_TITLE);
  await page.keyboard.press("Escape");
  await page.waitForSelector(DIALOG, { state: "detached", timeout: 30000 });
  t.check((await t.tabs()) === n, "S4 : PDF nommé x.docx : boîte « Comment importer ce PDF ? », Échap : aucun onglet");
}

/** SSIM d'une page (D26) : les deux prises réduites à 960 de large dans le navigateur, SSIM calculé dans Node. */
async function ssimPage(page, a, b) {
  const px = await page.evaluate(
    async ({ a, b, W }) => {
      const img = (s) => createImageBitmap(new Blob([Uint8Array.from(atob(s), (c) => c.charCodeAt(0))]));
      const [x, y] = await Promise.all([img(a), img(b)]);
      const H = Math.round((x.height * W) / x.width);
      const raw = (bmp) => {
        const c = new OffscreenCanvas(W, H);
        const g = c.getContext("2d");
        g.imageSmoothingEnabled = true;
        g.imageSmoothingQuality = "high";
        g.fillStyle = "#ffffff";
        g.fillRect(0, 0, W, H);
        g.drawImage(bmp, 0, 0, W, H);
        const d = g.getImageData(0, 0, W, H).data;
        let s = "";
        for (let i = 0; i < d.length; i += 0x8000) s += String.fromCharCode(...d.subarray(i, i + 0x8000));
        return btoa(s);
      };
      return { a: raw(x), b: raw(y), w: W, h: H };
    },
    { a: a.toString("base64"), b: b.toString("base64"), W: 960 },
  );
  return ssimOf({ a: Buffer.from(px.a, "base64"), b: Buffer.from(px.b, "base64"), w: px.w, h: px.h });
}

/**
 * S2 : une passe de mesure d'un fichier, la même avant et après (D26, D28, D29). Après : le document déposé (boîte du
 * document) ; avant : le PDF converti déposé (boîte du PDF, voie d'OG99). Référence : le même dépôt en « Garder la page
 * telle quelle ». `dims` : [largeur, hauteur] monde de chaque page (state du PDF converti).
 */
async function mesurer(page, coque, t, { fichier, pdf, dims, avant, captures }) {
  const depot = avant ? pdf : fichier;
  const titre = avant ? PDF_TITLE : WORD_TITLE;
  const importer = async (mode) => {
    const n0 = await t.tabs();
    await page.evaluate(() => performance.clearMeasures());
    const t0 = Date.now();
    await coque.deposer([depot]);
    await t.dialogue(titre);
    const boiteMs = Date.now() - t0;
    await page.click(`${DIALOG} [data-choice="${mode}"]`);
    const t1 = Date.now();
    await page.click(`${DIALOG} [data-pdf-action="import"]`);
    await t.waitTabs(n0 + 1);
    if (mode === "editable") await t.waitPoses(dims.length);
    const fin = Date.now();
    // D29 : dépôt → onglet prêt (conversion et boîte comprises), puis ses deux parts.
    return { totalMs: fin - t0, boiteMs, importMs: fin - t1, mesures: await pdfMeasures(page) };
  };
  const prises = async (mode) => {
    const out = [];
    for (let p = 1; p <= dims.length; p++) {
      await pageTo(page, p);
      await t.fit();
      if (mode === "page") await t.waitAttr("data-fond", "pret");
      await page.waitForTimeout(1000);
      const voile = await page.addStyleTag({ content: ".rb-island { visibility: hidden !important; }" });
      await frames(page);
      await frames(page);
      const c = await t.camera();
      const st = await page.locator("#stage").boundingBox();
      const clip = { x: st.x + c.tx, y: st.y + c.ty, width: dims[p - 1][0] * c.zoom, height: dims[p - 1][1] * c.zoom };
      const png = await page.screenshot({ clip, animations: "disabled", caret: "hide" });
      await voile.evaluate((e) => e.remove());
      out.push({ png, elements: Number(await t.attr("data-elements")) });
    }
    await pageTo(page, 1);
    await t.fit();
    return out;
  };
  const ext = extname(fichier).slice(1).toLowerCase();
  await importer("page");
  const refs = await prises("page");
  if (captures && ext === "docx") await shot(page, "docx-page.png");
  const mod = await importer("editable");
  const mods = await prises("editable");
  if (captures && ext !== "docx") await shot(page, `${ext}-modifiable.png`);
  const ssim = [];
  for (let i = 0; i < dims.length; i++) ssim.push(await ssimPage(page, refs[i].png, mods[i].png));
  const moyenne = ssim.reduce((a, b) => a + b, 0) / ssim.length;
  return { fichier: basename(fichier), pages: dims.length, ssim, moyenne, plusBasse: Math.min(...ssim), elements: mods.map((m) => m.elements), totalMs: mod.totalMs, boiteMs: mod.boiteMs, importMs: mod.importMs, mesures: mod.mesures };
}

/** --libreoffice : corpus converti, S1 sur word.docx (après), S2 sur le corpus et les fichiers en argument. */
async function avecLibreOffice(page, coque, t, o, { tmp, conv, report }) {
  const corpus = fabriquerCorpus(tmp);
  if (!o.avant) report.s1 = await s1(page, coque, t, { fichier: corpus[0], ...S1_WORD, captures: o.captures });
  report.fichiers = [];
  for (const f of [...corpus, ...o.fichiers]) {
    const { pdf, ms } = convertir(f, join(tmp, "pdf"));
    const dims = etat(pdf).pages.map((p) => [p.page.width, p.page.height]);
    const ligne = await mesurer(page, coque, t, { fichier: f, pdf, dims, avant: o.avant, captures: o.captures && corpus.includes(f) });
    ligne.conversionMs = o.avant ? ms : (conv.get(basename(f)) ?? ms);
    ligne.corpus = corpus.includes(f);
    if (o.avant && ligne.corpus) ligne.cli = etatWord(f);
    report.fichiers.push(ligne);
    console.log(`ok — S2 : ${ligne.fichier} : SSIM ${ligne.ssim.map((s) => s.toFixed(3)).join(", ")} (moyenne ${ligne.moyenne.toFixed(3)}), éléments ${ligne.elements.join(", ")}`);
  }
  if (!o.avant) for (const l of report.fichiers.filter((l) => l.corpus)) t.check(l.moyenne >= SEUIL, `S2 : ${l.fichier} : moyenne ${l.moyenne.toFixed(3)} ≥ ${SEUIL}`);
}

function sizeOf(dist, pattern) {
  const dir = join(dist, "assets");
  if (!existsSync(dir)) return null;
  return readdirSync(dir).filter((f) => pattern.test(f)).reduce((n, f) => n + statSync(join(dir, f)).size, 0);
}

function section(r, o) {
  const fr = (x) => x.toFixed(3).replace(".", ",");
  const tete = "| fichier | pages | SSIM par page | moyenne | plus basse | éléments par page | conversion (ms) | dépôt → onglet prêt (ms) | dépôt → boîte (ms) | Importer → prêt (ms) |\n|---|---|---|---|---|---|---|---|---|---|";
  const ligne = (l) => `| ${l.fichier} | ${l.pages} | ${l.ssim.map(fr).join(" ; ")} | ${fr(l.moyenne)} | ${fr(l.plusBasse)} | ${l.elements.join(" ; ")} | ${l.conversionMs} | ${l.totalMs} | ${l.boiteMs} | ${l.importMs} |`;
  const corpus = r.fichiers.filter((l) => l.corpus);
  const autres = r.fichiers.filter((l) => !l.corpus);
  return [
    `## ${o.avant ? "Mesure avant" : "Mesure après"} (sha ${r.sha}, ${r.date}, charge sur 5 min ${r.charge}, dist \`${o.dist}\`)`,
    "",
    `Joué par coque simulée. ${o.avant ? "Avant : le PDF converti par roomboard-office est déposé (voie du PDF modifiable d'OG99, boîte « Comment importer ce PDF ? »)." : "Après : le document Word est déposé (boîte « Comment importer ce document ? »)."}`,
    "",
    `Corpus : ${corpus.map((l) => `${l.fichier} ${fr(l.moyenne)} ${l.moyenne >= SEUIL ? "≥" : "<"} 0,76 (page la plus basse ${fr(l.plusBasse)})`).join(" ; ")}.`,
    "",
    "### Corpus (word.fodt converti par LibreOffice)",
    "",
    tete,
    ...corpus.map(ligne),
    ...(o.avant ? ["", `Le Word dans la coque aujourd'hui (\`state\` de la CLI, sans \`--pdf\`) : ${corpus.map((l) => `${l.fichier} : ${l.cli.elements} élément modifiable, fonds ${l.cli.fonds}`).join(" ; ")} (SSIM contre sa propre référence : 1 par construction, non écrit).`] : []),
    ...(r.s1 ? ["", `S1 sur word.docx : titre réécrit, image glissée de ${r.s1.moved.toFixed(1)} (attendu ${r.s1.expected.toFixed(1)}) en ${r.s1.ms} ms, enregistré puis rouvert.`] : []),
    "",
    "### Fichiers en argument (sans seuil)",
    "",
    autres.length === 0 ? "Aucun." : [tete, ...autres.map(ligne)].join("\n"),
    "",
    "### Mesures pdf-extraction et pdf-pose (ms)",
    "",
    ...r.fichiers.map((l) => `- ${l.fichier} : ${l.mesures.map((m) => `${m.name} ${m.ms}`).join(", ")}`),
    "",
    "### Tailles",
    "",
    `- Module Wasm principal : ${r.wasm ?? "dist absente"} o.`,
    `- Module formats : ${r.formats ?? "dist absente"} o.`,
  ].join("\n");
}

function ecrireSection(nom, texte) {
  const debut = `<!-- ${nom} -->`;
  const fin = `<!-- /${nom} -->`;
  let md = existsSync(RAPPORT) ? readFileSync(RAPPORT, "utf8") : ENTETE;
  if (!md.includes(debut)) md += `\n${debut}\n${fin}\n`;
  const i = md.indexOf(debut);
  const j = md.indexOf(fin, i);
  writeFileSync(RAPPORT, `${md.slice(0, i + debut.length)}\n${texte}\n${md.slice(j)}`);
  console.log(`rapport : ${RAPPORT} (section ${nom})`);
}

async function main() {
  const o = options(process.argv.slice(2));
  const usage = "usage : node scripts/essais/oh69-imports-word-navigateur.mjs [--libreoffice [--avant] [--rapport] [--captures] [--dist <dossier>] [fichier…]]";
  if (!o.libreoffice && (o.avant || o.rapport || o.captures || o.fichiers.length > 0)) {
    console.error(`${LABEL} : ÉCHEC — ${usage}`);
    return 1;
  }
  if (o.avant && o.captures) {
    console.error(`${LABEL} : ÉCHEC — les captures sont celles d'après (D33) : --captures sans --avant`);
    return 1;
  }
  const absents = o.fichiers.filter((f) => !existsSync(f));
  if (absents.length > 0) {
    console.error(`${LABEL} : ÉCHEC — fichiers absents : ${absents.join(", ")}`);
    return 1;
  }
  if (!existsSync(join(o.dist, "index.html"))) {
    console.error(`${LABEL} : ÉCHEC — ${o.dist}/index.html absent : lancer d'abord scripts/verifier.sh`);
    return 1;
  }
  if (!existsSync(CLI)) {
    console.error(`${LABEL} : ÉCHEC — apps/cli/dist absent : lancer d'abord scripts/verifier.sh (CLI construite)`);
    return 1;
  }
  if (o.libreoffice && !existsSync(OFFICE)) {
    console.error(`${LABEL} : outil absent — ${OFFICE} (cargo build -p roomboard-shell --bin roomboard-office, ou ROOMBOARD_OFFICE=…)`);
    return 2;
  }
  const pw = await loadPlaywright();
  if (!pw) {
    console.error(`${LABEL} : outil absent — Playwright introuvable (PLAYWRIGHT_MODULE=…)`);
    return 2;
  }
  const server = await serve({ headers: { "Content-Security-Policy": coqueCsp() }, dist: o.dist });
  const tmp = await mkdtemp(join(tmpdir(), "roomboard-oh69-"));
  const report = { sha: gitSha(), date: new Date().toISOString().slice(0, 10), charge: loadavg()[1].toFixed(1) };
  console.log(`sha ${report.sha} ; dist ${o.dist}`);
  let browser = null;
  try {
    try {
      browser = await pw.chromium.launch({ args: ["--no-sandbox"] });
    } catch (e) {
      console.error(`${LABEL} : outil absent — Chromium de Playwright : ${e instanceof Error ? e.message.split("\n")[0] : e}`);
      return 2;
    }
    const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: o.libreoffice ? 2 : 1, hasTouch: true });
    const external = [];
    await context.route("**/*", (route) => {
      const u = new URL(route.request().url());
      if (u.hostname === "127.0.0.1") return route.continue();
      external.push(u.href);
      return route.abort();
    });
    const page = await context.newPage();
    const originals = [];
    const octets = [];
    const conv = new Map();
    let k = 0;
    const convert = o.libreoffice
      ? async (path) => {
          const r = convertir(path, join(tmp, `conv-${++k}`));
          conv.set(basename(path), r.ms);
          return r.pdf;
        }
      : async (path) => {
          const out = join(tmp, `conv-${++k}.pdf`);
          writeFileSync(out, basename(path) === "images.docx" ? await pdfScan(lib, solidPng(300, 400, [200, 200, 190])) : await pdfDiapos(lib, solidPng(200, 150, [40, 120, 200])));
          return out;
        };
    const coque = await installerCoqueSimulee(context, page, { convert, originals, octets, dir: tmp });
    const t = outils(page, coque, o.libreoffice ? 180000 : 30000);
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    await page.waitForSelector("#stage");
    await frames(page);
    t.check((await t.attr("data-fichiers")) === "tauri", 'coque simulée : hôte tauri choisi (data-fichiers="tauri")');
    // K8 : les deux avis du dossier Documents refusé arrivent au démarrage ; attendus ici pour que les comptes d'avis des
    // scénarios (Échap : aucun message) ne les voient pas arriver en retard.
    await attendre(async () => coque.messages.filter((m) => m.startsWith(K8_NOTICE)).length >= 2, 10000, "avis K8 du démarrage");
    t.check(coque.messages.every((m) => m.startsWith(K8_NOTICE)), `démarrage : seuls les avis K8 (${coque.messages.length})`);
    if (o.libreoffice) await avecLibreOffice(page, coque, t, o, { tmp, conv, report });
    else await parDefaut(page, coque, t, { tmp, originals, octets });
    t.check(coque.inconnues.length === 0, `aucune commande inconnue de la coque simulée${coque.inconnues.length > 0 ? ` : ${coque.inconnues.join(", ")}` : ""}`);
    t.check(t.errors.length === 0, `aucune erreur dans la page${t.errors.length > 0 ? ` : ${t.errors.join(" | ")}` : ""}`);
    if (external.length > 0) throw new Echec(`requêtes hors de 127.0.0.1 : ${external.join(", ")}`);
    report.wasm = sizeOf(o.dist, /^roomboard_wasm_bg.*\.wasm$/);
    report.formats = sizeOf(o.dist, /^roomboard_formats_wasm_bg.*\.wasm$/);
    if (o.rapport) ecrireSection(o.avant ? "avant" : "apres", section(report, o));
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

- [ ] **2. Le voir échouer (mode par défaut)** — commande « Rouge attendu » ci-dessus → `ok — coque simulée : hôte tauri choisi`
  puis `OH69 imports Word : ÉCHEC — boîte « Comment importer ce document ? » attendue ; aucune boîte` (aujourd'hui, un
  Word converti s'ouvre sans question : c'est le comportement que T7 à T9 changent). Tout autre échec (commande inconnue,
  erreur de page, hôte `repli`) est un défaut de l'essai à corriger ici.

- [ ] **3. Le voir passer (`--libreoffice --avant`)** — attendre la charge, puis la commande « Vert attendu » :

```bash
cd /home/adminjd/.cache/tmp/oh69-clone && export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH
timeout 3600 bash -c 'until [ "$(awk "{print int(\$2)}" /proc/loadavg)" -lt 6 ]; do sleep 30; done'
flock ~/.cache/tmp/roomboard-build-1.lock nice -n 19 node scripts/essais/oh69-imports-word-navigateur.mjs --libreoffice --avant 2>&1 | tail -8
pgrep -af "soffice|chrome-headless|chromium" || echo "aucun processus"
```

  → 3 lignes `ok — S2 : word.docx|word.doc|word.odt : SSIM …`, `OH69 imports Word : OK`, `aucun processus`. Aucun
  `docs/essais/oh69-imports-word.md` écrit (`git status --short docs/` vide).

- [ ] **4. Brancher dans `verifier.sh --e2e` et sa garde** — dans `scripts/verifier.sh`, après la ligne 151
  (`echo "C16 Office : OK"`) :

```bash
  node scripts/essais/oh69-imports-word-navigateur.mjs
  echo "OH69 imports Word : OK"
```

  Dans `scripts/tests/verifier-e2e.test.sh`, après la ligne 21 :

```bash
# OH69 (documents Word dans la coque simulée) : ligne à part, comme OG99 ; mode par défaut seulement (DA5).
grep -q "scripts/essais/oh69-imports-word-navigateur.mjs" scripts/verifier.sh || ko "oh69-imports-word-navigateur absent de verifier.sh"
if grep -E 'oh69-imports-word-navigateur\.mjs .*--' scripts/verifier.sh >/dev/null; then ko "oh69-imports-word-navigateur ne prend aucune option dans verifier.sh (DA5)"; fi
```

  Puis `cd /home/adminjd/.cache/tmp/oh69-clone && bash scripts/tests/verifier-e2e.test.sh 2>&1 | tail -3` → `verifier-e2e.test.sh : OK`.

- [ ] **5. Commit**

```bash
cd /home/adminjd/.cache/tmp/oh69-clone
git add scripts/essais/oh69-imports-word-navigateur.mjs
git add scripts/verifier.sh
git add scripts/tests/verifier-e2e.test.sh
git commit -m "test(oh69): Word import essay in the simulated shell, SSIM measure, e2e line

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

<a id="tache-t5"></a>
### Tâche T5 — Mesure avant

**Objectif :** relever, avant tout changement du code du produit, la voie d'aujourd'hui sur le corpus et les trois
`.docx` téléchargés (D28, D29) : section `<!-- avant -->` de `docs/essais/oh69-imports-word.md`. Mêmes fichiers que la
mesure après (T11).

**Fichiers :**
- Créer : `docs/essais/oh69-imports-word.md` (écrit par l'essai, `--rapport`)
- Modifier seulement si l'essai ne tourne pas : `scripts/essais/oh69-imports-word-navigateur.mjs` (méthode de mesure
  inchangée : rectangle, caméra, 960, SSIM)

**Interfaces :**
- Consomme : T4 `oh69-imports-word-navigateur.mjs --libreoffice --avant --rapport <fichiers>` ; T3 build de la base
  (`apps/web/dist`, `apps/cli/dist`, `target/debug/roomboard-office`) ; T1 `og93-notebook-ssim.mjs` qui importe `ssim.mjs`.
- Produit : section `<!-- avant -->` (SSIM par page, moyenne, page la plus basse, éléments, temps, tailles, état de la CLI
  du Word sans `--pdf`), lue par T11 et T13.
- Réutilise : `scripts/essais/oh69-imports-word-navigateur.mjs` — mode `--libreoffice --avant --rapport`.
- Rapport de la tâche : `Réutilisation : appelé oh69-imports-word-navigateur.mjs` ou `Réutilisation : écart — <pourquoi>`.

**Test et commande bornée :** étapes 2 et 3. Motifs : `OH69 imports Word : OK`, 6 lignes `ok — S2 :` (3 du corpus,
3 en argument), `rapport : …/docs/essais/oh69-imports-word.md (section avant)` ; og93 :
`| History_Romans_Mosaics.notebook | 0.830 |`.

**Preuve visuelle :** aucune (mesure).

**Contraintes (recopiées) :**
- GC1 — `export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH` avant toute commande.
- GC2 — tout en `nice -n 19`.
- GC4 — une conversion LibreOffice en lot passe par `flock ~/.cache/tmp/roomboard-build-1.lock`, charge sur 5 min sous 6.
- GC6 — aucun seuil relevé.
- GC8 — aucun fichier téléchargé commité ; les fichiers de `~/telechargements-roomboard/docx/` sont lus en place.
- GC9 — `git add` fichier par fichier ; commit en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- GC12 — aucun fichier sous `apps/` ni `crates/` touché.
- GC13 — aucun Chromium ni `soffice` laissé.

**Interdits :** changer le code du produit ; corriger une moyenne sous 0,76 dans cette tâche (D28 : la cause est dite au
rapport, l'orchestrateur décide) ; changer la méthode de mesure.

**Terminé quand :** la section `avant` est écrite pour les 6 fichiers, la ligne og93 est relevée, commit fait.

**Étapes :**

- [ ] **1. Vérifier la base** — `cd /home/adminjd/.cache/tmp/oh69-clone && git diff --stat 5d664c32 -- apps crates && ls apps/web/dist/index.html apps/cli/dist/roomboard.mjs target/debug/roomboard-office`
  → `git diff` vide, trois chemins listés. Sinon : arrêt, rapport `BLOQUÉ — base non construite ou code du produit changé`.

- [ ] **2. Mesurer** —

```bash
cd /home/adminjd/.cache/tmp/oh69-clone && export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH
timeout 3600 bash -c 'until [ "$(awk "{print int(\$2)}" /proc/loadavg)" -lt 6 ]; do sleep 30; done'
flock ~/.cache/tmp/roomboard-build-1.lock nice -n 19 node scripts/essais/oh69-imports-word-navigateur.mjs --libreoffice --avant --rapport \
  ~/telechargements-roomboard/docx/22EasyStepstoGetGoing-2.docx ~/telechargements-roomboard/docx/poi-bug65649.docx ~/telechargements-roomboard/docx/poi-chartex.docx 2>&1 | tail -14
pgrep -af "soffice|chrome-headless|chromium" || echo "aucun processus"
```

  → 6 lignes `ok — S2 :`, `rapport : … (section avant)`, `OH69 imports Word : OK`, `aucun processus`.

- [ ] **3. Rejouer OG93 (effet de bord du déplacement de `ssimOf`, carte d'impact)** —
  `cd /home/adminjd/.cache/tmp/oh69-clone && nice -n 19 node scripts/essais/og93-notebook-ssim.mjs ~/telechargements-roomboard/notebook/History_Romans_Mosaics.notebook 2>&1 | tail -3`
  → `| History_Romans_Mosaics.notebook | 0.830 |` (valeur « après » de `docs/essais/og93-notebook.md:20`). Autre valeur :
  l'écrire au rapport de la tâche (`og93 : <valeur> au lieu de 0,830`) ; `ssim.test.mjs` prouve déjà que la fonction est
  identique.

- [ ] **4. Lire la section** — `sed -n '/<!-- avant -->/,/<!-- \/avant -->/p' docs/essais/oh69-imports-word.md | head -40`.
  Recopier au rapport de la tâche la ligne `Corpus : …`. Si une moyenne du corpus est sous 0,76 : ajouter au rapport
  `Mesure avant : <fichier> <moyenne> sous 0,76 — pages basses : <n°> ; cause probable : <ce que montrent les éléments par page>`.

- [ ] **5. Commit**

```bash
cd /home/adminjd/.cache/tmp/oh69-clone
git add docs/essais/oh69-imports-word.md
git commit -m "docs(oh69): measure the Word import before the change

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

<a id="tache-t6"></a>
### Tâche T6 — Reconnaître un Word, avis vrai

**Objectif :** `WORD_EXTENSIONS` et `isWordName` dans `platform/office-import.ts` (D8) ; l'avis de « Modifier dans
l'application d'origine » sur une page sans original devient vrai pour une page modifiable venue d'un Word (D10).

**Fichiers :**
- Modifier : `apps/web/src/platform/office-import.ts:26`, `:45-47` (ajout après `isOfficeName`)
- Test : `apps/web/src/platform/office-import.test.ts:4-8`, `:30-38` ; `apps/web/src/app/workspace.test.ts:2075` (intitulé)

**Interfaces :**
- Consomme : rien.
- Produit (lu par T7) : `WORD_EXTENSIONS: readonly string[]` (`[".docx", ".doc", ".odt"]`, gelé) ;
  `isWordName(name: string): boolean` (extension Word, casse ignorée, par `hasExtension`) ;
  `NOT_OFFICE_PAGE_MESSAGE = "cette page n'est pas liée à un fichier Word, Excel ou PowerPoint"`.
- Réutilise : `apps/web/src/platform/import-handler.ts:86` — `hasExtension(name, ext): boolean` ;
  `apps/web/src/platform/office-import.ts:45` — à côté d'`extensionOf` et `isOfficeName`, étendu.
- Rapport de la tâche : `Réutilisation : appelé office-import.ts (hasExtension, à côté d'isOfficeName)` ou
  `Réutilisation : écart — <pourquoi>`.

**Test et commande bornée :**
`cd /home/adminjd/.cache/tmp/oh69-clone/apps/web && export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH && nice -n 19 npx vitest run src/platform/office-import.test.ts --reporter=verbose 2>&1 | tail -30`
→ `Tests  N passed (N)`, N ≥ 1, `OH69 (D8) : WORD_EXTENSIONS, isWordName` présent, aucun `FAIL`.
Tests à garder verts (zone touchée) :
`cd /home/adminjd/.cache/tmp/oh69-clone/apps/web && nice -n 19 npx vitest run src/app/workspace.test.ts -t "O19" --reporter=verbose 2>&1 | tail -20`
→ aucun `FAIL`, le test `page sans original : avis « cette page n'est pas liée … (O19, OH69 D10)` passé (même filtre
que la table).

**Preuve visuelle :** aucune (texte d'un avis ; lu par l'essai T4 en T11).

**Contraintes (recopiées) :**
- GC1 — `export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH` avant toute commande.
- GC2 — tout en `nice -n 19`.
- GC3 — un fichier vitest isolé se passe de `suite-vm.cjs`.
- GC6 — aucun test désactivé.
- GC9 — `git add` fichier par fichier ; commit en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- GC10 — vocabulaire de tous les jours : le texte de D10 tel quel.
- GC12 — aucun autre fichier de `platform/` touché.

**Interdits :** reconnaître un Word par le nom seul ailleurs que par `isWordName` ; changer `OFFICE_EXTENSIONS`,
`officeHandler` ou les gestionnaires du web (D20).

**Terminé quand :** les deux commandes sont vertes, commit fait.

**Étapes :**

- [ ] **1. Écrire les tests qui échouent** — dans `office-import.test.ts`, ajouter `isWordName` et `WORD_EXTENSIONS` à
  l'import des lignes 4-8 (ordre alphabétique : `isWordName` après `isOfficeName`, `WORD_EXTENSIONS` après
  `withConversionMark`). Dans la liste figée des lignes 31-38, remplacer
  `"cette page ne vient pas d'un fichier Word, Excel ou PowerPoint",` par
  `"cette page n'est pas liée à un fichier Word, Excel ou PowerPoint",`. Puis, après le test « libellés figés » :

```ts
  it("OH69 (D8) : WORD_EXTENSIONS, isWordName : .docx, .doc, .odt seulement, casse ignorée", () => {
    expect([...WORD_EXTENSIONS]).toEqual([".docx", ".doc", ".odt"]);
    expect(Object.isFrozen(WORD_EXTENSIONS)).toBe(true);
    expect(["cours.docx", "COURS.DOCX", "Cours 3.Doc", "a.odt"].map(isWordName)).toEqual([true, true, true, true]);
    expect(["diapos.pptx", "notes.xlsx", "x.ods", "y.odp", "z.ppt", "w.xls", "cours.pdf", "docx", "cours.docx.pdf"].map(isWordName)).toEqual([false, false, false, false, false, false, false, false, false]);
  });
```

  Dans `workspace.test.ts:2075`, l'intitulé devient
  `"page sans original : avis « cette page n'est pas liée à un fichier Word, Excel ou PowerPoint », rien envoyé (O19, OH69 D10)"`.

- [ ] **2. Les voir échouer** — commande du test → `FAIL` : `isWordName is not a function` (ou export absent) et la liste
  figée diffère sur le dernier libellé.

- [ ] **3. Écrire le code** — dans `office-import.ts`, ligne 26 :

```ts
/** OH69 (D10) : vrai pour toute page sans original, page modifiable d'un document Word comprise (l'original n'est gardé
 *  qu'en « Garder la page telle quelle », D9). */
export const NOT_OFFICE_PAGE_MESSAGE = "cette page n'est pas liée à un fichier Word, Excel ou PowerPoint";
```

  Après `export const isOfficeName = …` (ligne 47) :

```ts
/** OH69 (D8) : documents Word, les seuls lus en éléments modifiables après conversion. */
export const WORD_EXTENSIONS: readonly string[] = Object.freeze([".docx", ".doc", ".odt"]);

/** OH69 (D8) : extension Word, casse ignorée. Le nom seul ne fait pas un Word : `isWordConverted` (open-export.ts) exige
 *  aussi l'original (un PDF nommé `x.docx` reste un PDF). */
export const isWordName = (name: string): boolean => WORD_EXTENSIONS.some((e) => hasExtension(name, e));
```

- [ ] **4. Les voir passer** — les deux commandes de la section → vertes.

- [ ] **5. Commit**

```bash
cd /home/adminjd/.cache/tmp/oh69-clone
git add apps/web/src/platform/office-import.ts
git add apps/web/src/platform/office-import.test.ts
git add apps/web/src/app/workspace.test.ts
git commit -m "feat(oh69): recognise Word documents, truthful notice on pages without an original

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

<a id="tache-t7"></a>
### Tâche T7 — `openPdfDocument` : règle du Word, repli, nom, avis

**Objectif :** dans `open-export.ts` (DA1), deux prédicats exportés (`isWordConverted`, `editableOffered`, D7) et la
règle du Word dans `openPdfDocument` : lecture modifiable d'un document Word converti, onglet `<racine>.roomboard` (D17),
avis du document fait d'images (D15), repli en fond figé avec l'original et un avis si la lecture modifiable rejette
(D14). Un autre fichier Office converti reste en mode page (D2). La CLI en hérite sans code (D23) : son test réel est
écrit ici, rouge d'abord (D24 (4)).

**Patron à ne pas reprendre :** un mode « word » dans `readEditablePdf` (`apps/web/src/app/pdf-editable.ts:79-131`,
zone d'OH29, D21) ; la condition recopiée dans `workspace.ts:568` (elle y est aujourd'hui en double de
`open-export.ts:67`) ; un `try/catch` qui avale aussi l'échec du repli.
**Chemin de référence :** `apps/web/src/app/open-export.ts:60-69` ; `apps/web/src/app/pdf-editable.ts:73-77` (le scan
passe par `readPdfFile`, original gardé) ; `apps/web/src/app/pdf-convert.ts:66-77` (nom et original en mode page).

**Fichiers :**
- Modifier : `apps/web/src/app/open-export.ts:1-19` (en-tête, imports), `:60-69`
- Test : `apps/web/src/app/open-export.test.ts:1-14` (imports), ajout après le `describe("openPdfDocument (cli-partage, R2)")` (fermé ligne 138) ;
  `apps/cli/src/office.test.ts` (ajout dans `describeWasm("S1 — …")`, après le cas `RF2`)

**Interfaces :**
- Consomme : T6 `isWordName(name: string): boolean` (`apps/web/src/platform/office-import.ts`).
- Produit (lu par T9, T10) :
  - `isWordConverted(file: Pick<PdfSource, "name" | "original">): boolean` — original présent et `isWordName(file.name)` ;
  - `editableOffered(file: Pick<PdfSource, "name" | "original">): boolean` — original absent, ou `isWordConverted` ;
  - `wordFallbackMessage(name: string): string` →
    `"<nom> : le texte et les images n'ont pas pu devenir modifiables. Le document est importé tel quel."` ;
  - `WORD_SCAN_MESSAGE = "Ce document est fait d'images : son texte ne peut pas devenir modifiable. Il est importé tel quel."` ;
  - `openPdfDocument(file, deps, mode = "page"): Promise<OpenedDocument>` — signature inchangée.
- Réutilise : `apps/web/src/app/open-export.ts:65` — `openPdfDocument(file, deps, mode)`, étendu (signature inchangée).
- Réutilise : `apps/web/src/app/pdf-editable.ts:79` — `readEditablePdf(file, deps)` ; `PDF_SCAN_MESSAGE` (`:23`).
- Réutilise : `apps/web/src/app/pdf-convert.ts:50` — `readPdfFile(file, deps)` (mode page et repli).
- Réutilise : `apps/web/src/platform/office-import.ts:73` — `officeStemOf(name)`.
- Réutilise : `apps/web/src/app/board-files.ts` (`boardWarningsMessage`), `apps/web/src/app/pdf-convert.ts:21`
  (`pdfFirstPagesMessage`) — appelés par `readEditablePdf`, rendus tels quels (D16).
- Réutilise : `apps/cli/src/office-node.ts` — `convertOfficeFile(path, env)`, par `main(["convert", …, "--pdf", "editable"])`.
- Rapport de la tâche : `Réutilisation : appelé readEditablePdf, readPdfFile, officeStemOf, PDF_SCAN_MESSAGE` ou
  `Réutilisation : écart — <pourquoi>`.

**Test et commande bornée :**
- `cd /home/adminjd/.cache/tmp/oh69-clone/apps/web && export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH && nice -n 19 npx vitest run src/app/open-export.test.ts --reporter=verbose 2>&1 | tail -40`
  → `Tests  N passed (N)`, au moins 9 tests dont l'intitulé commence par `OH69`, aucun `FAIL`.
- CLI, vrai LibreOffice, sous verrou :
  `cd /home/adminjd/.cache/tmp/oh69-clone/apps/cli && flock ~/.cache/tmp/roomboard-build-1.lock nice -n 19 npx vitest run src/office.test.ts -t "OH69" --reporter=verbose 2>&1 | tail -20`
  → 2 tests `OH69` passés, aucun `FAIL`, aucun `skipped` (sinon `ROOMBOARD_SANS_SOFFICE` est posé : le retirer).
- Tests à garder verts (zone touchée) :
  `cd /home/adminjd/.cache/tmp/oh69-clone/apps/web && nice -n 19 npx vitest run src/app/pdf-editable.test.ts 2>&1 | tail -5` ;
  `cd /home/adminjd/.cache/tmp/oh69-clone/apps/cli && nice -n 19 npx vitest run src/pdf.test.ts 2>&1 | tail -5` ;
  `cd /home/adminjd/.cache/tmp/oh69-clone/apps/cli && flock ~/.cache/tmp/roomboard-build-1.lock nice -n 19 npx vitest run src/office.test.ts 2>&1 | tail -5`
  → aucun `FAIL`.
- Typage : `cd /home/adminjd/.cache/tmp/oh69-clone/apps/web && nice -n 19 npx tsc --noEmit 2>&1 | tail -10` → aucune sortie.

**Preuve visuelle :** aucune (aucune interface ; l'essai T4 le joue en T11).

**Contraintes (recopiées) :**
- GC1 — `export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH` avant toute commande.
- GC2 — tout en `nice -n 19`.
- GC3 — un fichier vitest isolé se passe de `suite-vm.cjs`.
- GC4 — le test réel de la CLI (LibreOffice) passe par `flock ~/.cache/tmp/roomboard-build-1.lock`.
- GC6 — aucun délai relevé (`SLOW` = 180 000 ms existant), aucun test désactivé.
- GC9 — `git add` fichier par fichier ; commit en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- GC10 — textes des avis de D14 et D15 mot pour mot, sans « PDF ».
- GC12 — aucun changement dans `pdf-editable.ts`, `pdf-convert.ts`, `pdf-board.ts`, `board-list.ts` ; le bloc
  `OpenedDocument` d'`open-export.ts` (zone d'OH1) inchangé.
- GC14 — aucun changement Rust.

**Interdits :** importer dans `open-export.ts` un module absent du fichier construit de la CLI (D9 de cli-partage) ;
garder l'original en mode modifiable (D9) ; dire un avis dans `open-export.ts` (il est rendu, `notices`).

**Terminé quand :** les commandes ci-dessus sont vertes, le test CLI montré rouge à l'étape 2, commit fait.

**Étapes :**

- [ ] **1. Écrire les tests qui échouent** — dans `open-export.test.ts` : à l'import de la ligne 14 ajouter
  `editableOffered, isWordConverted, WORD_SCAN_MESSAGE, wordFallbackMessage` ; ajouter
  `import { PDF_SCAN_MESSAGE, type EditablePdfDeps } from "./pdf-editable";` et
  `import type { BoardObject } from "../platform/board-list";`. Après le `describe("openPdfDocument (cli-partage, R2)")` :

```ts
describe("openPdfDocument : document Word converti (OH69, D2, D7, D8, D14 à D17)", () => {
  const DOCX = new Blob([new Uint8Array([80, 75, 3, 4])]);
  const PNG_1PX = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="), (c) => c.charCodeAt(0));
  const TEXT: BoardObject = { kind: "text", m: [1, 0, 0, 1, 0, 0], x: 10, y: 10, boxWidth: 200, boxHeight: 50, size: 40, color: "#000000", spans: [{ text: "Titre", attrs: {} }] };
  const IMAGE: BoardObject = { kind: "image", m: [1, 0, 0, 1, 0, 0], x: 10, y: 100, w: 1, h: 1, path: "images/p1-a.png" };
  const part = (ops?: Float32Array) => {
    const d = encodeBoardList([{ background: null, objects: [TEXT, IMAGE] }]);
    return { index: 0, ops: ops ?? d.ops, texts: d.texts, images: [{ path: "images/p1-a.png", bytes: PNG_1PX }], fonts: [], visibleChars: 5, ms: 1 };
  };
  const editable = (extract: EditablePdfDeps["extract"]): EditablePdfDeps => ({ extract, installed: () => true, decode: async () => ({ bitmap: { close() {} } as unknown as ImageBitmap, w: 1, h: 1 }), now: () => T1 });
  const pages = (total = 1, ops?: Float32Array) => vi.fn(async (_b: Uint8Array) => ({ kind: "pages" as const, total, pages: [part(ops)] }));
  const deps = (extract: EditablePdfDeps["extract"], pdf: PdfEngine = fakePdf({ pages: 1 })) => ({ ...pdfDeps(pdf), editable: editable(extract) });
  const word = (name = "cours.docx") => ({ name, blob: new Blob([PDF_HEAD]), original: DOCX });
  const backdrop = (r: { doc: CoreDocument }) => r.doc.page(r.doc.pageIds()[0]!)?.backdrop ?? null;

  it("OH69 (D7) : isWordConverted et editableOffered : original et nom Word ; PDF déposé ; autre Office", () => {
    expect([isWordConverted({ name: "cours.docx", original: DOCX }), isWordConverted({ name: "COURS.ODT", original: DOCX }), isWordConverted({ name: "cours.docx" }), isWordConverted({ name: "diapos.pptx", original: DOCX })]).toEqual([true, true, false, false]);
    expect([editableOffered({ name: "a.pdf" }), editableOffered({ name: "x.docx" }), editableOffered({ name: "cours.doc", original: DOCX }), editableOffered({ name: "diapos.pptx", original: DOCX }), editableOffered({ name: "notes.xlsx", original: DOCX })]).toEqual([true, true, true, false, false]);
  });
  it("OH69 (D7, D9, D17) : Word converti en « editable » : texte et image, aucun fond, onglet <racine>.roomboard, aucun original", async () => {
    const extract = pages();
    const r = await openPdfDocument(word("Cours d'été 2.docx"), deps(extract), "editable");
    const p = r.doc.pageIds()[0]!;
    expect([backdrop(r), r.doc.elementIdsOfKind(p, "text").length, r.doc.elementIdsOfKind(p, "image").length, r.tabName, r.notices, extract.mock.calls.length]).toEqual([null, 1, 1, "Cours d'été 2.roomboard", [], 1]);
    expect(r.doc.citedAssets().some((a) => a.name === "Cours d'été 2.docx")).toBe(false);
    r.doc.free();
  });
  it("OH69 (D2) : diapos.pptx converti en « editable » : mode page, original gardé, rien d'extrait", async () => {
    const extract = pages();
    const r = await openPdfDocument({ name: "diapos.pptx", blob: new Blob([PDF_HEAD]), original: DOCX }, deps(extract), "editable");
    expect([backdrop(r)?.kind, backdrop(r)?.original !== null, r.tabName, extract.mock.calls.length]).toEqual(["pdf-page", true, "diapos.roomboard", 0]);
    r.doc.free();
  });
  it("OH69 (D8) : PDF nommé x.docx sans original, « editable » : lu comme un PDF déposé, onglet x.docx.roomboard", async () => {
    const r = await openPdfDocument({ name: "x.docx", blob: new Blob([PDF_HEAD]) }, deps(pages()), "editable");
    expect([backdrop(r), r.tabName, r.notices]).toEqual([null, "x.docx.roomboard", []]);
    r.doc.free();
  });
  it("OH69 (D14) : extraction qui rejette : fond figé, original gardé, onglet cours.roomboard, avis du repli seul", async () => {
    const extract = vi.fn(async (_b: Uint8Array): Promise<never> => {
      throw new Error("extraction cassée");
    });
    const r = await openPdfDocument(word(), deps(extract), "editable");
    expect([backdrop(r)?.kind, backdrop(r)?.original !== null, r.tabName, r.notices]).toEqual(["pdf-page", true, "cours.roomboard", [wordFallbackMessage("cours.docx")]]);
    expect(wordFallbackMessage("cours.docx")).toBe("cours.docx : le texte et les images n'ont pas pu devenir modifiables. Le document est importé tel quel.");
    r.doc.free();
  });
  it("OH69 (D14) : pose refusée (liste invalide) : même repli", async () => {
    const r = await openPdfDocument(word(), deps(pages(1, Float32Array.of(99))), "editable");
    expect([backdrop(r)?.kind, r.notices]).toEqual(["pdf-page", [wordFallbackMessage("cours.docx")]]);
    r.doc.free();
  });
  it("OH69 (D14) : repli dont readPdfFile échoue : son message tel quel, aucun avis de repli", async () => {
    const extract = vi.fn(async (_b: Uint8Array): Promise<never> => {
      throw new Error("extraction cassée");
    });
    await expect(openPdfDocument(word(), deps(extract, fakePdf({ fail: "cassé" })), "editable")).rejects.toMatchObject({ message: "Ouverture impossible (cours.docx) : cassé" });
  });
  it("OH69 (D15) : document fait d'images : WORD_SCAN_MESSAGE à la place de PDF_SCAN_MESSAGE, fond figé, original gardé", async () => {
    const extract = vi.fn(async (_b: Uint8Array) => ({ kind: "scan" as const, total: 1 }));
    const r = await openPdfDocument(word(), deps(extract), "editable");
    expect([backdrop(r)?.kind, backdrop(r)?.original !== null, r.tabName, r.notices]).toEqual(["pdf-page", true, "cours.roomboard", [WORD_SCAN_MESSAGE]]);
    expect(WORD_SCAN_MESSAGE).toBe("Ce document est fait d'images : son texte ne peut pas devenir modifiable. Il est importé tel quel.");
    r.doc.free();
  });
  it("OH69 (D15) : PDF déposé fait d'images : PDF_SCAN_MESSAGE inchangé (OG99)", async () => {
    const extract = vi.fn(async (_b: Uint8Array) => ({ kind: "scan" as const, total: 1 }));
    const r = await openPdfDocument({ name: "a.pdf", blob: new Blob([PDF_HEAD]) }, deps(extract), "editable");
    expect(r.notices).toEqual([PDF_SCAN_MESSAGE]);
    r.doc.free();
  });
  it("OH69 (D16) : 501 pages en Word modifiable : avis des 500 premières pages au nom du document", async () => {
    const r = await openPdfDocument(word(), deps(pages(501)), "editable");
    expect(r.notices).toEqual([pdfFirstPagesMessage("cours.docx", 501)]);
    r.doc.free();
  });
  it("OH69 : Word converti sans mode, ou sans deps.editable : mode page, original gardé (C16)", async () => {
    const a = await openPdfDocument(word(), deps(pages()));
    const b = await openPdfDocument(word(), pdfDeps(fakePdf({ pages: 1 })), "editable");
    expect([backdrop(a)?.kind, backdrop(b)?.kind, a.tabName]).toEqual(["pdf-page", "pdf-page", "cours.roomboard"]);
    a.doc.free();
    b.doc.free();
  });
});
```

  Dans `apps/cli/src/office.test.ts`, dans `describeWasm("S1 — Office converti, puis chemin PDF (convert, state)")`, après
  le cas `RF2` :

```ts
  itReal("OH69 (D23, D24 (4)) — convert cours.docx --pdf editable : un texte « RoomBoard cours », aucun fond pdf-page, aucun original", SLOW, async () => {
    const { dir, cache, env } = scratch();
    const out = join(dir, "cours.roomboard");
    const cv = memoryIO([], env);
    expect(await main(["convert", join(FIX, "cours.docx"), out, "--pdf", "editable"], cv)).toBe(0);
    expect(cv.json()[0]).toMatchObject({ file: out, from: join(FIX, "cours.docx") });
    const st = memoryIO();
    expect(await main(["state", out], st)).toBe(0);
    const s = st.json()[0];
    expect(s.pages.every((p: Json) => p.page.backdrop === null)).toBe(true);
    expect(s.pages.flatMap((p: Json) => p.elements).some((e: Json) => e.kind === "text" && String(e.text.content).includes("RoomBoard cours"))).toBe(true);
    expect(s.assets.some((a: Json) => a.name === "cours.docx")).toBe(false);
    cleanAfter(cache);
  });
  itReal("OH69 (D2) — convert diapos.pptx --pdf editable : fonds pdf-page, original gardé (aucun mode modifiable hors Word)", SLOW, async () => {
    const { dir, cache, env } = scratch();
    const out = join(dir, "diapos.roomboard");
    expect(await main(["convert", join(FIX, "diapos.pptx"), out, "--pdf", "editable"], memoryIO([], env))).toBe(0);
    const st = memoryIO();
    expect(await main(["state", out], st)).toBe(0);
    const s = st.json()[0];
    expect(s.pages.map((p: Json) => p.page.backdrop?.kind)).toEqual(["pdf-page", "pdf-page"]);
    expect(s.assets.some((a: Json) => a.name === "diapos.pptx" && a.mime === PPTX_MIME)).toBe(true);
    cleanAfter(cache);
  });
```

- [ ] **2. Les voir échouer** — commande web → `FAIL` (exports absents : `isWordConverted is not a function`, etc.) ;
  commande CLI → `OH69 (D23, D24 (4))` en `FAIL` (`expected false to be true` : fonds `pdf-page` aujourd'hui), le cas
  `OH69 (D2)` passe déjà (garde-fou). Recopier les deux lignes `FAIL` au rapport.

- [ ] **3. Écrire le code** — dans `open-export.ts`, à la fin du commentaire d'en-tête (ligne 7), ajouter :
  ` * OH69 (DA1) : la règle du document Word converti (mode, repli, nom d'onglet, avis) vit dans \`openPdfDocument\`, avec les
 * prédicats \`isWordConverted\` et \`editableOffered\` que la page appelle aussi (D7).`. Imports (remplacer les lignes 17-18
  et ajouter deux lignes après la ligne 12) :

```ts
import { ROOMBOARD_EXTENSION } from "../platform/files";
import { isWordName, officeStemOf } from "../platform/office-import";
import { readPdfFile, type PdfRead, type PdfReadDeps, type PdfSource } from "./pdf-convert";
import { PDF_SCAN_MESSAGE, readEditablePdf, type EditablePdfDeps } from "./pdf-editable";
```

  Remplacer les lignes 60-69 par :

```ts
/** OH69 (D14) : avis du repli d'un document Word dont la lecture modifiable a échoué. */
export const wordFallbackMessage = (name: string): string => `${name} : le texte et les images n'ont pas pu devenir modifiables. Le document est importé tel quel.`;
/** OH69 (D15) : document Word fait d'images, dit à la place de `PDF_SCAN_MESSAGE`. */
export const WORD_SCAN_MESSAGE = "Ce document est fait d'images : son texte ne peut pas devenir modifiable. Il est importé tel quel.";

/** OH69 (D7, D8) : PDF converti d'un document Word — original présent ET nom `.docx`, `.doc` ou `.odt`. Un PDF nommé
 *  `x.docx`, sans original, n'en est pas un. */
export function isWordConverted(file: Pick<PdfSource, "name" | "original">): boolean {
  return file.original !== undefined && isWordName(file.name);
}

/** OH69 (D7) : prédicat unique du mode modifiable, pour la page (question) et pour `openPdfDocument` : PDF déposé (sans
 *  original) ou document Word converti ; jamais un autre fichier Office converti (D2). */
export function editableOffered(file: Pick<PdfSource, "name" | "original">): boolean {
  return file.original === undefined || isWordConverted(file);
}

const openedOf = (read: PdfRead, tabName: string = read.tabName, notices: readonly string[] = read.warnings): OpenedDocument => ({ doc: read.doc, assets: read.assets, tabName, notices });

/**
 * `readPdfFile` (mode page, défaut) ou, OG99 (D24, DA5), `readEditablePdf` en mode « editable » quand `deps.editable` est
 * donné et que `editableOffered(file)`. OH69 (D14 à D17) : pour un document Word converti, onglet `<racine>.roomboard`,
 * avis du document fait d'images, et repli en fond figé, original gardé, avec son avis, si la lecture modifiable rejette ;
 * un échec du repli garde son propre message. Rejette avec le message complet du produit, tel quel (un seul préfixe).
 */
export async function openPdfDocument(file: PdfSource, deps: PdfReadDeps & { readonly editable?: EditablePdfDeps }, mode: PdfImportMode = "page"): Promise<OpenedDocument> {
  const editable = deps.editable;
  if (mode !== "editable" || editable === undefined || !editableOffered(file)) return openedOf(await readPdfFile(file, deps));
  if (!isWordConverted(file)) return openedOf(await readEditablePdf(file, { ...deps, ...editable }));
  let read: PdfRead;
  try {
    read = await readEditablePdf(file, { ...deps, ...editable });
  } catch {
    const page = await readPdfFile(file, deps); // D14 : rejette avec son propre message, sans avis de repli
    return openedOf(page, page.tabName, [wordFallbackMessage(file.name), ...page.warnings]);
  }
  return openedOf(read, `${officeStemOf(file.name)}${ROOMBOARD_EXTENSION}`, read.warnings.map((w) => (w === PDF_SCAN_MESSAGE ? WORD_SCAN_MESSAGE : w)));
}
```

- [ ] **4. Les voir passer** — commandes web, CLI, tests à garder verts et typage de la section → vertes, aucune sortie de `tsc`.

- [ ] **5. Commit**

```bash
cd /home/adminjd/.cache/tmp/oh69-clone
git add apps/web/src/app/open-export.ts
git add apps/web/src/app/open-export.test.ts
git add apps/cli/src/office.test.ts
git commit -m "feat(oh69): open converted Word documents as editable elements, page fallback

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

<a id="tache-t8"></a>
### Tâche T8 — Boîte « Comment importer ce document ? » et pont

**Objectif :** la question porte `word` (D6) : `pdf-choice.ts` la garde et la rend (`pending(): { name, word }`) ;
`PdfImportDialog` prend la prop `word` : titre « Comment importer ce document ? » et une phrase de plus dans le détail
de « Garder la page telle quelle » (D11, D12) ; `App.tsx:1026` et `main.ts:400` portent le drapeau (une ligne chacun).
Le reste de la boîte ne change pas (cartes de 104 px, boutons de 48 px, flèches, Entrée, Échap, Tab gardé).

**Fichiers :**
- Modifier : `apps/web/src/app/pdf-choice.ts` (entier, 36 lignes) ; `apps/web/src/ui/PdfImportDialog.tsx:1-8`, `:14-30`, `:35-40`, `:83`, `:85` ;
  `apps/web/src/ui/App.tsx:1026` ; `apps/web/src/main.ts:400`
- Test : `apps/web/src/app/pdf-choice.test.ts` ; `apps/web/src/ui/PdfImportDialog.test.tsx:7`, `:11-17`, ajout en fin de `describe`

**Interfaces :**
- Consomme : rien des tâches précédentes (T9 le branche).
- Produit (lu par T9) : `interface PdfQuestion { readonly name: string; readonly word: boolean }` ;
  `PdfChoice.ask(name: string, word?: boolean): Promise<PdfImportMode | null>` (`word` vaut `false` par défaut) ;
  `PdfChoice.pending(): PdfQuestion | null` ; `PdfImportDialogProps.word?: boolean` ;
  `PDF_DIALOG_WORD_TITLE = "Comment importer ce document ?"` ;
  `WORD_PAGE_DETAIL = "Chaque page arrive comme une image fidèle. Vous écrivez et dessinez par-dessus. « Modifier dans l'application d'origine » reste possible."`
  (espaces ordinaires dans les guillemets, comme `pdf-editable.ts:43`) ; `WORD_MODE_OPTIONS`.
  `main.ts:400` : `askPdfMode: (name: string, word?: boolean) => pdfChoice.ask(name, word)`.
- Réutilise : `apps/web/src/app/pdf-choice.ts` — `createPdfChoice()`, étendu (`ask(name, word = false)`, file d'attente inchangée).
- Réutilise : `apps/web/src/ui/PdfImportDialog.tsx:42` — `PdfImportDialog({ name, word?, choose, cancel })`, étendu ;
  `PDF_MODE_OPTIONS` repris (libellés mot pour mot, décision 0361).
- Réutilise : `apps/web/src/platform/office-import.ts:204` — `withConversionMark` (déjà monté par `main.ts:448`, curseur
  d'attente pendant la conversion avant la boîte, H1-1) : aucun changement.
- Rapport de la tâche : `Réutilisation : appelé createPdfChoice, PdfImportDialog (PDF_MODE_OPTIONS), RadioChoices` ou
  `Réutilisation : écart — <pourquoi>`.

**Test et commande bornée :**
- `cd /home/adminjd/.cache/tmp/oh69-clone/apps/web && export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH && nice -n 19 npx vitest run src/ui/PdfImportDialog.test.tsx src/app/pdf-choice.test.ts --reporter=verbose 2>&1 | tail -40`
  → aucun `FAIL`, au moins 3 tests `OH69` dans `PdfImportDialog.test.tsx` et 1 dans `pdf-choice.test.ts`.
- Tests à garder verts (zone touchée) :
  `cd /home/adminjd/.cache/tmp/oh69-clone/apps/web && nice -n 19 npx vitest run src/ui/App.test.tsx src/vocabulaire.test.ts 2>&1 | tail -6` → aucun `FAIL`.
- Typage : `cd /home/adminjd/.cache/tmp/oh69-clone/apps/web && nice -n 19 npx tsc --noEmit 2>&1 | tail -10` → aucune sortie.

**Preuve visuelle :** l'interface change (titre, détail). Lectures d'abord, par l'essai T4 en T11 :
`h2` = « Comment importer ce document ? », `[data-choice="editable"][aria-checked="true"]`, hauteurs des boutons ≥ 48 ;
puis capture `docs/design/captures/imports-word/boite-document.png` à décrire (T11). Rien à capturer ici.

**Contraintes (recopiées) :**
- GC1 — `export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH` avant toute commande.
- GC2 — tout en `nice -n 19`.
- GC3 — fichiers vitest isolés, sans `suite-vm.cjs`.
- GC6 — aucun test désactivé.
- GC9 — `git add` fichier par fichier ; commit en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- GC10 — aucun mot de `apps/web/vocabulaire-interdit.json`, aucun « PDF » dans `PDF_DIALOG_WORD_TITLE` ni `WORD_PAGE_DETAIL`.
- GC11 — cibles de 48 px et clavier de la boîte inchangés.
- GC12 — `App.tsx` : la seule ligne 1026 ; `main.ts` : la seule ligne 400 (bloc voisin d'OH1 et OH29 : conflit attendu au
  rebase, garder les deux côtés).

**Interdits :** déduire le titre du nom du fichier (DA3 : faux pour un PDF nommé `x.docx`) ; changer les libellés des
cartes, `rb.css`, `RadioChoices.tsx`.

**Terminé quand :** les trois commandes sont vertes, commit fait.

**Étapes :**

- [ ] **1. Écrire les tests qui échouent** — `pdf-choice.test.ts` : dans les quatre premiers tests, chaque
  `expect(c.pending()).toBe("<nom>")` devient `expect(c.pending()).toEqual({ name: "<nom>", word: false })`, et
  `expect(seen).toEqual(["x.pdf", null, "x.pdf"])` devient
  `expect(seen).toEqual([{ name: "x.pdf", word: false }, null, { name: "x.pdf", word: false }])` (avec
  `const seen: Array<{ name: string; word: boolean } | null> = [];`). Puis ajouter :

```ts
  it("OH69 (D6, D18) : ask(nom, true) : pending rend { name, word: true } ; sans drapeau : word false ; ordre gardé", async () => {
    const c = createPdfChoice();
    const a = c.ask("cours.docx", true);
    const b = c.ask("a.pdf");
    expect(c.pending()).toEqual({ name: "cours.docx", word: true });
    c.answer("editable");
    await tick();
    expect(c.pending()).toEqual({ name: "a.pdf", word: false });
    c.answer("page");
    expect([await a, await b]).toEqual(["editable", "page"]);
  });
```

  `PdfImportDialog.test.tsx` : l'import de la ligne 7 devient
  `import { PDF_DIALOG_WORD_TITLE, PdfImportDialog, WORD_PAGE_DETAIL } from "./PdfImportDialog";` ; `setup` devient :

```tsx
function setup(name?: string, word?: boolean) {
  const choose = vi.fn();
  const cancel = vi.fn();
  const r = render(() => <PdfImportDialog {...(name === undefined ? {} : { name })} {...(word === undefined ? {} : { word })} choose={choose} cancel={cancel} />);
  const q = <T extends Element = HTMLElement>(s: string): T => r.container.querySelector<T>(s)!;
  return { ...r, choose, cancel, q };
}
```

  Puis, en fin de `describe` :

```tsx
  it("OH69 (D11, D12) : word : titre « Comment importer ce document ? », nom dessous, libellés gardés, détail de « Garder la page telle quelle » allongé", async () => {
    const { q, container } = setup("cours.docx", true);
    expect(q("h2").textContent).toBe("Comment importer ce document ?");
    expect(q(".rb-pdf-name").textContent).toBe("cours.docx");
    expect([...container.querySelectorAll(".rb-radio-label")].map((e) => e.textContent)).toEqual(["Pouvoir modifier le texte et les images", "Garder la page telle quelle"]);
    expect([...container.querySelectorAll(".rb-radio-detail")].map((e) => e.textContent)).toEqual([
      "Le texte, les images et les formes deviennent modifiables. La mise en page peut un peu changer.",
      "Chaque page arrive comme une image fidèle. Vous écrivez et dessinez par-dessus. « Modifier dans l'application d'origine » reste possible.",
    ]);
    await tick();
    expect(q('[data-choice="editable"]').getAttribute("aria-checked")).toBe("true");
    expect(document.activeElement).toBe(q('[data-choice="editable"]'));
  });
  it("OH69 (D11) : word absent ou faux : titre et détails du PDF inchangés", () => {
    for (const w of [undefined, false]) {
      const { q, container } = setup("x.docx", w);
      expect(q("h2").textContent).toBe("Comment importer ce PDF ?");
      expect([...container.querySelectorAll(".rb-radio-detail")].map((e) => e.textContent)[1]).toBe("Chaque page arrive comme une image fidèle. Vous écrivez et dessinez par-dessus.");
      cleanup();
    }
  });
  it("OH69 (D20) : word : clavier et boutons comme le PDF — flèche bas puis Entrée : choose('page') ; Échap : cancel", async () => {
    const { q, choose, cancel } = setup("cours.docx", true);
    await tick();
    fireEvent.keyDown(q('[data-choice="editable"]'), { key: "ArrowDown" });
    await tick();
    fireEvent.keyDown(q('[data-choice="page"]'), { key: "Enter" });
    expect(choose.mock.calls).toEqual([["page"]]);
    fireEvent.keyDown(q('[data-choice="page"]'), { key: "Escape" });
    expect(cancel).toHaveBeenCalledTimes(1);
  });
  it("OH69 (D34) : textes du Word sans « PDF »", () => {
    expect([PDF_DIALOG_WORD_TITLE, WORD_PAGE_DETAIL].some((t) => t.includes("PDF"))).toBe(false);
  });
```

- [ ] **2. Les voir échouer** — première commande de la section → `FAIL` (`pending()` rend une chaîne ; exports
  `PDF_DIALOG_WORD_TITLE`, `WORD_PAGE_DETAIL` absents ; titre lu « Comment importer ce PDF ? »).

- [ ] **3. Écrire `pdf-choice.ts`** — contenu entier :

```ts
/**
 * Pont page ↔ interface du choix d'import d'un PDF (OG99, D22, D23, DA4) : l'espace de travail, créé avant `App`, demande
 * le mode par `ask` (promesse) ; `App` lit `pending()` (signal Solid) et monte la boîte ; la boîte répond par `answer`
 * (null : Annuler). Une question à la fois, dans l'ordre des PDF ; entre deux questions, `pending()` repasse à null le
 * temps d'une micro-tâche : la boîte est remontée, choix 1 présélectionné à chaque fois, sans mémoire (H1-3).
 * OH69 (D6) : la question porte `word` (document Word converti) ; la boîte en tire son titre (D11).
 */
import { createSignal } from "solid-js";
import type { PdfImportMode } from "./pdf-mode";

/** Question montrée par la boîte : nom du fichier ; `word` vrai pour un document Word converti (OH69, D6). */
export interface PdfQuestion {
  readonly name: string;
  readonly word: boolean;
}

export interface PdfChoice {
  ask(name: string, word?: boolean): Promise<PdfImportMode | null>;
  pending(): PdfQuestion | null;
  answer(mode: PdfImportMode | null): void;
}

export function createPdfChoice(): PdfChoice {
  const [pending, setPending] = createSignal<PdfQuestion | null>(null);
  const queue: Array<{ readonly question: PdfQuestion; readonly resolve: (m: PdfImportMode | null) => void }> = [];
  const show = (): void => void setPending(queue[0]?.question ?? null);
  return {
    ask(name, word = false) {
      return new Promise((resolve) => {
        queue.push({ question: { name, word }, resolve });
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

- [ ] **4. Étendre `PdfImportDialog.tsx`** — à la fin du commentaire d'en-tête (ligne 7), ajouter
  ` * OH69 (D11, D12) : \`word\` (document Word converti) : titre « Comment importer ce document ? », libellés gardés, une
 * phrase de plus au détail de « Garder la page telle quelle ».`. Après `PDF_MODE_OPTIONS` (ligne 28) :

```tsx
/** OH69 (D11) : titre pour un document Word converti (aucun « PDF » à l'écran, D34). */
export const PDF_DIALOG_WORD_TITLE = "Comment importer ce document ?";
/** OH69 (D12, D9) : détail de « Garder la page telle quelle » pour un Word : l'original n'est gardé que dans ce mode. */
export const WORD_PAGE_DETAIL = "Chaque page arrive comme une image fidèle. Vous écrivez et dessinez par-dessus. « Modifier dans l'application d'origine » reste possible.";
/** Cartes d'un document Word : libellés mot pour mot (décision 0361) ; seul le détail de « page » change. */
export const WORD_MODE_OPTIONS: readonly RadioOption<PdfImportMode>[] = Object.freeze(PDF_MODE_OPTIONS.map((o) => (o.value === "page" ? { ...o, detail: WORD_PAGE_DETAIL } : o)));
```

  Dans `PdfImportDialogProps`, après `name` :

```tsx
  /** OH69 (D11) : document Word converti : titre et détail du Word ; absent ou faux : boîte du PDF. */
  readonly word?: boolean;
```

  Dans le composant, après `const [mode, setMode] = …` :

```tsx
  const title = (): string => (props.word === true ? PDF_DIALOG_WORD_TITLE : PDF_DIALOG_TITLE);
```

  Ligne 83 : `<h2 id="rb-pdf-title" class="rb-pdf-title">{title()}</h2>` ; ligne 85 :

```tsx
        <RadioChoices name="pdf-mode" label={title()} look="card" options={props.word === true ? WORD_MODE_OPTIONS : PDF_MODE_OPTIONS} value={mode()} choose={(v) => setMode(() => v)} />
```

- [ ] **5. Porter le drapeau (une ligne chacun)** — `App.tsx:1026` devient :

```tsx
        {(q) => <PdfImportDialog name={q().name} word={q().word} choose={(m) => props.pdfChoice?.answer(m)} cancel={() => props.pdfChoice?.answer(null)} />}
```

  `main.ts:400` devient :

```ts
    askPdfMode: (name: string, word?: boolean) => pdfChoice.ask(name, word),
```

- [ ] **6. Les voir passer** — les trois commandes de la section → vertes.

- [ ] **7. Commit**

```bash
cd /home/adminjd/.cache/tmp/oh69-clone
git add apps/web/src/app/pdf-choice.ts
git add apps/web/src/app/pdf-choice.test.ts
git add apps/web/src/ui/PdfImportDialog.tsx
git add apps/web/src/ui/PdfImportDialog.test.tsx
git add apps/web/src/ui/App.tsx
git add apps/web/src/main.ts
git commit -m "feat(oh69): import dialog titled for Word documents, word flag through the choice bridge

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

<a id="tache-t9"></a>
### Tâche T9 — Espace de travail : question du Word, fiches des coques

**Objectif :** `ws.openPdf` pose la question quand `editableOffered(file)` (D6, D7), avec `isWordConverted(file)` en
drapeau ; « Annuler » ne laisse rien (D13) ; un `.pptx` converti ne pose aucune question (D2) ; les fiches de Jérôme
(`coque-windows.md`, `coque-macos.md`) suivent : C16 répond « Garder la page telle quelle », lignes OH69 ajoutées.

**Fichiers :**
- Modifier : `apps/web/src/app/workspace.ts:7-8`, `:56`, `:125-127`, `:565-572`
- Test : `apps/web/src/app/workspace.test.ts:1379`, `:1410`, `:1417-1423` (réécrit), ajout en fin du `describe("espace de travail : Office (C16)")`
- Docs : `docs/essais/coque-windows.md:97-111` (§ 8), `docs/essais/coque-macos.md:103-111` (§ 8)

**Interfaces :**
- Consomme : T7 `editableOffered(file)`, `isWordConverted(file)` (`apps/web/src/app/open-export.ts`) ; T6
  `NOT_OFFICE_PAGE_MESSAGE` ; T8 `askPdfMode: (name, word?) => pdfChoice.ask(name, word)` (main.ts).
- Produit : `WorkspaceDeps.askPdfMode?(name: string, word?: boolean): Promise<PdfImportMode | null>` ; `openPdf` appelle
  toujours `askPdfMode(name, <booléen>)` (le second argument est `false` pour un PDF déposé).
- Réutilise : `apps/web/src/app/workspace.ts:568` — `deps.askPdfMode`, étendu (`word`) ; `openPdfDocument` y reste appelé
  tel quel (`:575`) ; `editOriginal` (`:909-917`) inchangé, lit `NOT_OFFICE_PAGE_MESSAGE`.
- Rapport de la tâche : `Réutilisation : appelé editableOffered, isWordConverted, openPdfDocument` ou
  `Réutilisation : écart — <pourquoi>`.

**Test et commande bornée :**
`cd /home/adminjd/.cache/tmp/oh69-clone/apps/web && export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH && nice -n 19 npx vitest run src/app/workspace.test.ts --reporter=verbose 2>&1 | grep -E "OH69|FAIL|Tests " | tail -30`
→ au moins 6 lignes `✓ … OH69`, aucune `FAIL`, `Tests  N passed (N)`. Ce fichier entier est aussi le test à garder vert
(S5 de C16, `:2033-2160` ; OG99, `:1374-1437`).
Typage : `cd /home/adminjd/.cache/tmp/oh69-clone/apps/web && nice -n 19 npx tsc --noEmit 2>&1 | tail -10` → aucune sortie.

**Preuve visuelle :** aucune ici (l'essai T4 la porte en T11).

**Contraintes (recopiées) :**
- GC1 — `export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH` avant toute commande.
- GC2 — tout en `nice -n 19`.
- GC3 — un fichier vitest isolé se passe de `suite-vm.cjs`.
- GC6 — aucun test désactivé ; les deux attentes OG99 changées (`:1379`, `:1410`) ne gagnent que le second argument `false`.
- GC9 — `git add` fichier par fichier ; commit en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- GC10 — fiches : vocabulaire de tous les jours.
- GC12 — `workspace.ts` : seulement le bloc `openPdf`, la dépendance `askPdfMode`, l'import et l'en-tête (le bloc
  `openDocument` est celui d'OH1).

**Interdits :** recopier la condition du mode dans `workspace.ts` au lieu d'appeler `editableOffered` ; dire un message
à « Annuler » ; changer `officeHandler`, `openOffice` (`:512`) ou `editOriginal`.

**Terminé quand :** la commande est verte, les fiches sont réécrites, commit fait.

**Étapes :**

- [ ] **1. Écrire les tests qui échouent** — dans `workspace.test.ts` :
  - ligne 1379 : `[["Cours.pdf"]]` devient `[["Cours.pdf", false]]` ; ligne 1410 : idem ;
  - remplacer le test des lignes 1417-1423 par :

```ts
  it("OG99 askPdfMode (D21), OH69 (D6) : PDF converti d'un Word (original) : question avec word: true ; converti d'un .pptx : aucune question, mode page", async () => {
    const askPdfMode = vi.fn(async (_n: string, _w?: boolean) => "page" as const);
    const ws = await setupWorkspace({ pdf: fakePdf().engine, askPdfMode, editable: editableDeps() });
    expect(await ws.openPdf({ name: "cours.docx", blob: new Blob([PDF_HEAD]), original: new Blob([new Uint8Array([80, 75, 3, 4])]) })).toBe(true);
    expect(askPdfMode.mock.calls).toEqual([["cours.docx", true]]);
    expect(await ws.openPdf({ name: "diapos.pptx", blob: new Blob([PDF_HEAD]), original: new Blob([new Uint8Array([80, 75, 3, 4])]) })).toBe(true);
    expect(askPdfMode.mock.calls).toHaveLength(1);
    expect(ws.active().board.doc.page(ws.active().board.doc.pageIds()[0]!)?.backdrop?.kind).toBe("pdf-page");
  });
```

  - en fin du `describe("espace de travail : Office (C16)")` :

```ts
  // OH69 : document Word converti, lu en éléments modifiables (D6, D7, D13, D18, D24 (1), (2)).
  const PNG_1PX = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="), (c) => c.charCodeAt(0));
  const wordPart = () => {
    const d = encodeBoardList([
      {
        background: null,
        objects: [
          { kind: "text", m: [1, 0, 0, 1, 0, 0], x: 100, y: 100, boxWidth: 400, boxHeight: 60, size: 48, color: "#000000", spans: [{ text: "RoomBoard cours", attrs: { size: 48 } }] },
          { kind: "image", m: [1, 0, 0, 1, 0, 0], x: 100, y: 300, w: 1, h: 1, path: "images/p1-a.png" },
        ],
      },
    ]);
    return { index: 0, ops: d.ops, texts: d.texts, images: [{ path: "images/p1-a.png", bytes: PNG_1PX }], fonts: [], visibleChars: 15, ms: 2 };
  };
  const wordEditable = () => ({
    extract: vi.fn(async (_b: Uint8Array) => ({ kind: "pages" as const, total: 1, pages: [wordPart()] })),
    installed: () => true,
    decode: async () => ({ bitmap: { close() {} } as unknown as ImageBitmap, w: 1, h: 1 }),
    now: () => "2026-11-20T00:00:00Z",
  });

  it("OH69 D24 (1) : cours.docx déposé dans la coque : question (« cours.docx », word: true) ; « editable » : onglet cours.roomboard, un texte et une image, aucun fond, aucun original", async () => {
    const askPdfMode = vi.fn(async (_n: string, _w?: boolean) => "editable" as const);
    const editable = wordEditable();
    const ws = await setupWorkspace({ kind: "tauri", pdf: engine(1), convertOffice: converting(), askPdfMode, editable });
    const r = await ws.importFiles([office("cours.docx")], null);
    expect([r.opened, askPdfMode.mock.calls]).toEqual([["cours.docx"], [["cours.docx", true]]]);
    const tab = ws.active();
    const doc = tab.board.doc;
    const page = doc.pageIds()[0]!;
    expect([tab.files.name(), doc.page(page)?.backdrop ?? null, doc.elementIdsOfKind(page, "text").length, doc.elementIdsOfKind(page, "image").length]).toEqual(["cours.roomboard", null, 1, 1]);
    expect(doc.citedAssets().some((a) => a.name === "cours.docx")).toBe(false);
    expect(shell.notify).not.toHaveBeenCalled();
  });
  it("OH69 D24 (2), S3 : même dépôt, « page » : fonds pdf-page, rien d'extrait ; « Modifier dans l'application d'origine » envoie cours.docx et ses octets", async () => {
    const openOriginal = vi.fn(async (_f: { readonly name: string; readonly blob: Blob }) => undefined);
    const editable = wordEditable();
    const ws = await setupWorkspace({ kind: "tauri", pdf: engine(), convertOffice: converting(), askPdfMode: async () => "page", editable, openOriginal });
    await ws.importFiles([office("cours.docx")], null);
    const doc = ws.active().board.doc;
    expect(doc.pageIds().map((id) => doc.page(id)?.backdrop?.kind)).toEqual(["pdf-page", "pdf-page"]);
    expect(editable.extract).not.toHaveBeenCalled();
    expect(await ws.editOriginal()).toBe(true);
    const arg = openOriginal.mock.calls[0]![0];
    expect(arg.name).toBe("cours.docx");
    expect(Array.from(new Uint8Array(await arg.blob.arrayBuffer()))).toEqual(Array.from(DOCX));
  });
  it("OH69 D10, S3 : page modifiable d'un Word : « Modifier dans l'application d'origine » dit l'avis, rien envoyé", async () => {
    const openOriginal = vi.fn(async () => undefined);
    const ws = await setupWorkspace({ kind: "tauri", pdf: engine(1), convertOffice: converting(), askPdfMode: async () => "editable", editable: wordEditable(), openOriginal });
    await ws.importFiles([office("cours.docx")], null);
    expect(await ws.editOriginal()).toBe(false);
    expect(shell.notify).toHaveBeenCalledWith(NOT_OFFICE_PAGE_MESSAGE);
    expect(openOriginal).not.toHaveBeenCalled();
  });
  it("OH69 D13 : Annuler sur un Word : aucun onglet, aucun avis, fichier compté en échec", async () => {
    const ws = await setupWorkspace({ kind: "tauri", pdf: engine(), convertOffice: converting(), askPdfMode: async () => null, editable: wordEditable() });
    const r = await ws.importFiles([office("cours.docx")], null);
    expect([r.opened, r.failed, ws.tabs.list().length]).toEqual([[], ["cours.docx"], 1]);
    expect(shell.notify).not.toHaveBeenCalled();
  });
  it("OH69 D2, S4 : diapos.pptx converti : aucune question, rien d'extrait, original sur chaque fond", async () => {
    const askPdfMode = vi.fn(async () => "editable" as const);
    const editable = wordEditable();
    const ws = await setupWorkspace({ kind: "tauri", pdf: engine(), convertOffice: converting(), askPdfMode, editable });
    await ws.importFiles([office("diapos.pptx")], null);
    expect(askPdfMode).not.toHaveBeenCalled();
    expect(editable.extract).not.toHaveBeenCalled();
    expect(originals(ws.active().board.doc).every((id) => id !== null)).toBe(true);
  });
  it("OH69 D18 : deux Word déposés ensemble : une question par fichier, dans l'ordre, chacune avec word: true", async () => {
    const askPdfMode = vi.fn(async (_n: string, _w?: boolean) => "page" as const);
    const ws = await setupWorkspace({ kind: "tauri", pdf: engine(), convertOffice: converting(), askPdfMode, editable: wordEditable() });
    await ws.importFiles([office("a.docx"), office("b.odt")], null);
    expect(askPdfMode.mock.calls).toEqual([["a.docx", true], ["b.odt", true]]);
  });
```

- [ ] **2. Les voir échouer** — commande de la section → `FAIL` sur les tests `OH69` (aucune question pour un original)
  et sur `:1379`, `:1410` (second argument absent). Le test `D2, S4` passe déjà (garde-fou).

- [ ] **3. Écrire le code** — `workspace.ts` :
  - lignes 7-8 :

```ts
 * OG99 (D21), OH69 (D6, D7) : `openPdf` demande le mode d'import (`askPdfMode`) avant d'ouvrir un PDF déposé ou un document
 * Word converti (`editableOffered`), avec le drapeau `word` ; un autre fichier Office converti, ou sans la dépendance : mode page.
```

  - ligne 56 devient :

```ts
import { editableOffered, exportBlocked, exportBoardDocument, exportFailedMessage, isWordConverted, openBoardDocument, openFailedMessage, openPdfDocument, type OpenedDocument } from "./open-export";
```

  - lignes 125-127 :

```ts
  /** OG99 (D21) : mode d'import d'un PDF déposé, importé ou passé au lancement (boîte « Comment importer ce PDF ? ») ;
   *  OH69 (D6) : aussi d'un document Word converti, `word` vrai (boîte « Comment importer ce document ? »).
   *  null : Annuler. Absent (tests, CLI) : mode page, aucune question. */
  askPdfMode?(name: string, word?: boolean): Promise<PdfImportMode | null>;
```

  - lignes 565-572 (de l'ancien commentaire « OG99 (D21) : question seulement pour un PDF déposé ou importé (jamais
    converti d'Office, H1-8)… » jusqu'à `mode = asked; }` compris) :

```ts
      // OG99 (D21), OH69 (D6, D7) : question pour un PDF déposé ou importé et pour un document Word converti
      // (`editableOffered`, le prédicat d'`openPdfDocument`), avec ses deux ports ; jamais pour un autre fichier Office (D2).
      const editable = deps.editable;
      const source = { name, original: file.original };
      let mode: PdfImportMode = "page";
      if (editable !== undefined && deps.askPdfMode !== undefined && editableOffered(source)) {
        const asked = await deps.askPdfMode(name, isWordConverted(source));
        if (asked === null) return false; // Annuler : compté en échec, sans message (H2-8, OH69 D13)
        mode = asked;
      }
```

- [ ] **4. Le voir passer** — commande et typage de la section → verts.

- [ ] **5. Réécrire les fiches** — `docs/essais/coque-windows.md`, § 8 : remplacer les lignes des gestes C16-1, C16-4,
  C16-6, C16-7, C16-9 par :

```md
| C16-1 | LibreOffice installé : déposer `cours.docx`, `notes.xlsx`, `diapos.pptx` | curseur d'attente pendant chaque conversion ; pour `cours.docx`, la boîte « Comment importer ce document ? » : répondre « Garder la page telle quelle », puis « Importer » ; trois onglets `cours.roomboard`, `notes.roomboard`, `diapos.roomboard` (2 pages) |
| C16-4 | désinstaller LibreOffice (ou le retirer du PATH et de `%ProgramFiles%`), Office seul, relancer | mêmes conversions par Word, Excel, PowerPoint (COM), aucune fenêtre Office visible ; `cours.docx` : même boîte, répondre « Garder la page telle quelle » ; une instance de PowerPoint ouverte avant reste ouverte |
| C16-6 | ni LibreOffice ni Office, relancer | `cours.docx` : « cours.docx : installez LibreOffice ou Microsoft Office », aucune boîte de choix ; `notes.xlsx` : un tableau et « notes.xlsx : importé en valeurs ; installez LibreOffice ou Microsoft Office pour ses pages » ; bouton « Modifier… » absent |
| C16-7 | chemins `\\?\` (issus de `canonicalize`) : convertir un fichier déposé avec LibreOffice, puis avec Office seul (pour `cours.docx`, répondre « Garder la page telle quelle » à la boîte) | `--outdir`, l'entrée de `soffice` et `Documents.Open` / `Workbooks.Open` / `Presentations.Open` acceptent le préfixe `\\?\` ; sinon noter l'application et le message |
| C16-9 | Office seul : laisser un Word et un Excel ouverts, convertir `cours.docx` (boîte : « Garder la page telle quelle ») et `notes.xlsx` | l'instance de l'utilisateur reste ouverte ; aucun `WINWORD.EXE` / `EXCEL.EXE` caché restant après la conversion |
```

  Puis, après la ligne C16-9 (même tableau) :

```md
| OH69-1 | LibreOffice installé : déposer `word.docx`, puis `word.doc`, puis `word.odt` | boîte « Comment importer ce document ? », « Pouvoir modifier le texte et les images » choisi ; « Importer » : onglet `word.roomboard` ; outil Texte puis toucher le titre : il se réécrit ; une image se déplace seule |
| OH69-2 | Office seul (Word, COM) : même geste avec `word.docx` | même boîte, même résultat ; aucune fenêtre Word visible |
| OH69-3 | sur une page de `word.roomboard` importé en modifiable : « Modifier dans l'application d'origine » | avis « cette page n'est pas liée à un fichier Word, Excel ou PowerPoint » ; rien ne s'ouvre |
| OH69-4 | déposer `word.docx`, choisir « Garder la page telle quelle », puis « Modifier dans l'application d'origine » | Word (ou Writer) ouvre la copie de `word.docx` |
```

  Et sous le paragraphe d'introduction du § 8 (après « Premier essai de compilation… ») :

```md
Gestes OH69 : `word.docx`, `word.doc`, `word.odt` fabriqués sur la VM par `python3 -I scripts/essais/fabriques/og58-corpus.py <dossier> <image.png>`
puis `soffice --headless --convert-to docx|doc|odt word.fodt`, joints à la fiche.
```

  `docs/essais/coque-macos.md`, § 8 : après la ligne C16-3 :

```md
| OH69-1 | `LibreOffice.app` dans `/Applications` : déposer `word.docx` (joint à la fiche) | boîte « Comment importer ce document ? » ; « Importer » : onglet `word.roomboard` aux textes et images modifiables ; le titre se réécrit |
```

- [ ] **6. Commit**

```bash
cd /home/adminjd/.cache/tmp/oh69-clone
git add apps/web/src/app/workspace.ts
git add apps/web/src/app/workspace.test.ts
git add docs/essais/coque-windows.md
git add docs/essais/coque-macos.md
git commit -m "feat(oh69): ask how to import a converted Word document, shell checklists updated

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

<a id="tache-t10"></a>
### Tâche T10 — CLI : `--pdf` dit pour le Word, `FORMAT_LOTS`, `cli-essai`

**Objectif :** la CLI dit que `--pdf editable | page` vaut aussi pour un document Word converti (D23) : usage de
`state`, `import`, `convert` ; ligne propre aux trois Word dans `FORMAT_LOTS` avec sa note ; commentaire de
`readPdfNoticed` corrigé ; cas neuf dans `cli-essai.mjs`. Aucun code neuf dans `session.ts` : le comportement vient de T7.

**Fichiers :**
- Modifier : `apps/cli/src/formats.ts:81` ; `apps/cli/src/main.ts:13`, `:38-47` ; `apps/cli/src/session.ts:189-190` (commentaire) ;
  `scripts/essais/cli-essai.mjs:455` (ajout après le cas `import cours.docx`)
- Test : `apps/cli/src/formats.test.ts` (ajout dans `describe("FORMAT_LOTS (D9)")`) ; `apps/cli/src/main.test.ts:38`, ajout dans `describe("main : commandes sans module (D9)")`

**Interfaces :**
- Consomme : T7 `openPdfDocument` (Word converti en modifiable sous `mode === "editable"`).
- Produit : `PDF_FLAG = "[--pdf editable | page (PDF, .docx .doc .odt)]"` (main.ts) dans les usages `state`, `import`,
  `convert` ; `FORMAT_LOTS[".docx" | ".doc" | ".odt"].notes` contient `--pdf editable`.
- Réutilise : `apps/cli/src/main.ts:53` — `pdfModeOf(p)` ; `apps/cli/src/session.ts:191` — `readPdfNoticed(name, blob, original)` (inchangés).
- Réutilise : `apps/cli/src/formats.ts:81` — `FORMAT_LOTS`, étendu : `each([".docx", ".doc", ".odt"], lot4("office", …))` à part.
- Rapport de la tâche : `Réutilisation : appelé pdfModeOf, readPdfNoticed, lot4, each` ou `Réutilisation : écart — <pourquoi>`.

**Test et commande bornée :**
- `cd /home/adminjd/.cache/tmp/oh69-clone/apps/cli && export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH && nice -n 19 npx vitest run src/formats.test.ts src/main.test.ts --reporter=verbose 2>&1 | grep -E "OH69|FAIL|Tests " | tail -12`
  → 2 lignes `✓ … OH69`, aucune `FAIL`.
- Essai de la CLI (construite, vrai LibreOffice), sous verrou :
  `cd /home/adminjd/.cache/tmp/oh69-clone && nice -n 19 pnpm --filter @roomboard/cli build 2>&1 | tail -3 && flock ~/.cache/tmp/roomboard-build-1.lock nice -n 19 node scripts/essais/cli-essai.mjs 2>&1 | grep -E "OH69|CLI :|Écart|ÉCART" | tail -8`
  → 3 lignes `ok — … OH69 …`, `CLI : OK`.
- Typage : `cd /home/adminjd/.cache/tmp/oh69-clone/apps/cli && nice -n 19 npx tsc --noEmit 2>&1 | tail -10` → aucune sortie.

**Preuve visuelle :** aucune (CLI).

**Contraintes (recopiées) :**
- GC1 — `export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH` avant toute commande.
- GC2 — tout en `nice -n 19`.
- GC3 — fichiers vitest isolés sans `suite-vm.cjs`.
- GC4 — `cli-essai.mjs` convertit par LibreOffice : sous `flock ~/.cache/tmp/roomboard-build-1.lock`.
- GC6 — aucun test désactivé.
- GC9 — `git add` fichier par fichier ; commit en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- GC12 — `session.ts` : le seul commentaire des lignes 189-190 (le reste du fichier est la zone d'OH29) ; `cli-essai.mjs` :
  le seul bloc Office (le reste est la zone d'OG91).

**Interdits :** changer le défaut `page` ; écrire sur un fichier de Jérôme ; changer les sorties sans `--pdf`.

**Terminé quand :** les trois commandes sont vertes, commit fait.

**Étapes :**

- [ ] **1. Écrire les tests qui échouent** — `formats.test.ts`, dans `describe("FORMAT_LOTS (D9)")` :

```ts
  it("OH69 (D23) : .docx, .doc, .odt : note `--pdf editable` ; les autres fichiers Office sans elle", () => {
    const notes = (ext: string): string => formatRows().find((r) => r.ext === ext)?.notes.join(" ") ?? "";
    for (const ext of [".docx", ".doc", ".odt"]) {
      expect(notes(ext), ext).toContain("--pdf editable");
      expect(notes(ext), ext).toContain("roomboard-office");
    }
    for (const ext of [".pptx", ".ppt", ".odp", ".ods", ".xls", ".xlsx", ".xlsm"]) expect(notes(ext), ext).not.toContain("--pdf editable");
  });
```

  `main.test.ts` : ligne 38, la chaîne attendue devient
  `"roomboard convert <source .roomboard | .pdf | tableau | Office> <sortie.roomboard | .iwb | .ubz | .pdf> [--pdf editable | page (PDF, .docx .doc .odt)]"`.
  Puis, dans `describe("main : commandes sans module (D9)")` :

```ts
  it("OH69 (D23) : l'usage de state, import et convert dit que --pdf vaut pour un PDF et un document Word converti", async () => {
    const io = memoryIO();
    expect(await main(["--help"], io)).toBe(0);
    const usage: string[] = io.json()[0].usage;
    for (const c of ["state", "import", "convert"]) expect(usage.find((u) => u.startsWith(`roomboard ${c} `)), c).toContain("[--pdf editable | page (PDF, .docx .doc .odt)]");
  });
```

- [ ] **2. Les voir échouer** — première commande → `FAIL` sur les deux tests `OH69` et sur l'aide (`:38`).

- [ ] **3. Écrire le code** — `formats.ts:81` est remplacée par :

```ts
  ...each([".docx", ".doc", ".odt"], lot4("office", "converti par roomboard-office et LibreOffice (code 3 sans eux) ; original gardé en asset", "OH69 : `--pdf editable` (state, import, convert) : textes, formes et images modifiables, sans original ; repli en fond `pdf-page` si la lecture échoue ; `--pdf page` par défaut", "lecture seule")),
  ...each([".ods", ".pptx", ".odp", ".xls", ".ppt"], lot4("office", "converti par roomboard-office et LibreOffice (code 3 sans eux) ; original gardé en asset", "lecture seule")),
```

  `main.ts` : ligne 13 devient
  ` * OG99 (D30) : \`--pdf editable | page\` sur \`state\`, \`import\` et \`convert\` (défaut \`page\`) ; OH69 (D23) : aussi pour un document Word converti.` ;
  avant `const USAGE = {` (ligne 38) :

```ts
/** OG99 (D30), OH69 (D23) : `--pdf editable | page` vaut pour un PDF et pour un document Word converti (défaut `page`). */
const PDF_FLAG = "[--pdf editable | page (PDF, .docx .doc .odt)]";
```

  et dans `USAGE`, les trois lignes deviennent :

```ts
  state: `state <fichier.roomboard | fichier.rbitem | fichier.pdf | fichier Office ${CONVERTED_OFFICE} | tableau .iwb .ubz .notebook .olf .flipchart> [--page <id>] [--points] ${PDF_FLAG}`,
  import: `import <fichier.roomboard> <source>… [--page <id>] [--at x,y] [--out <fichier>] ${PDF_FLAG}`,
  convert: `convert <source .roomboard | .pdf | tableau | Office> <sortie.roomboard | .iwb | .ubz | .pdf> ${PDF_FLAG}`,
```

  `session.ts:189-190` (commentaire seul) :

```ts
  /** Lit un PDF (D35, D40) ; avis d'ouverture (500 pages, scan, polices) dans les notices (D31). OG99, OH69 (D23) : mode de
   *  la session pour un PDF lu et pour un document Word converti (`original`, `.docx`, `.doc`, `.odt`) ; un autre fichier
   *  Office converti reste en mode page (`openPdfDocument`, `editableOffered`). */
```

  `cli-essai.mjs`, après la ligne 455 (`verifie("S1 : import cours.docx : ouvert", …)`) :

```js
    // OH69 (D23) : --pdf editable sur un document Word converti : éléments modifiables, aucun fond, aucun original.
    const ce = join(dir, "cours-modifiable.roomboard");
    const cde = cli(["convert", join(FIXO, "cours.docx"), ce, "--pdf", "editable"], undefined, envOffice);
    verifie("OH69 : convert cours.docx --pdf editable : code 0", cde.code === 0, cde.brut);
    const ee = etat(ce);
    verifie("OH69 : aucun fond pdf-page, un texte « RoomBoard cours »", ee.pages.every((p) => p.page.backdrop === null) && ee.pages.some((p) => p.elements.some((x) => x.kind === "text" && String(x.text.content).includes("RoomBoard cours"))), JSON.stringify(ee.pages.map((p) => p.elements.map((x) => x.kind))));
    verifie("OH69 : aucun original cours.docx en asset (mode modifiable, D9)", !ee.assets.some((x) => x.name === "cours.docx"), JSON.stringify(ee.assets));
```

- [ ] **4. Les voir passer** — les trois commandes de la section → vertes.

- [ ] **5. Commit**

```bash
cd /home/adminjd/.cache/tmp/oh69-clone
git add apps/cli/src/formats.ts
git add apps/cli/src/formats.test.ts
git add apps/cli/src/main.ts
git add apps/cli/src/main.test.ts
git add apps/cli/src/session.ts
git add scripts/essais/cli-essai.mjs
git commit -m "feat(oh69): CLI says --pdf applies to converted Word documents, essay case

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

<a id="tache-t11"></a>
### Tâche T11 — Mesure après et captures 2x

**Objectif :** sur la branche complète, la suite entière (`verifier.sh`), puis la mesure après sur les mêmes fichiers
que T5 (section `<!-- apres -->`, moyenne ≥ 0,76 par fichier du corpus, D27), S1 sur `word.docx` et les six captures
2x de D33 ; le mode par défaut de l'essai passe.

**Fichiers :**
- Modifier : `docs/essais/oh69-imports-word.md` (section `apres`, écrite par l'essai)
- Créer : `docs/design/captures/imports-word/boite-document.png`, `docx-page.png`, `docx-modifiable.png`,
  `doc-modifiable.png`, `odt-modifiable.png`, `texte-reecrit.png`

**Interfaces :**
- Consomme : T4 essai (`--libreoffice --rapport --captures`, mode par défaut) ; T5 section `avant` ; T6 à T10 (code du produit).
- Produit : section `apres` ; captures ; tailles `module Wasm : N octets`, `module formats : M octets` au rapport (lues par T13).
- Réutilise : `scripts/essais/oh69-imports-word-navigateur.mjs` — modes `--libreoffice --rapport --captures` et par défaut.
- Rapport de la tâche : `Réutilisation : appelé oh69-imports-word-navigateur.mjs` ou `Réutilisation : écart — <pourquoi>`.

**Test et commande bornée :** étapes 2 à 5. Motifs : `verifier.sh : OK` ; `ok — S2 : word.docx : moyenne … ≥ 0.76`
(trois lignes `S2 : word.* : moyenne`) ; `OH69 imports Word : OK` (deux fois : LibreOffice, défaut) ; six lignes `capture :`.
Tests à garder verts : toute la suite de `verifier.sh` (`pnpm -r test`, `cargo test`, `CLI : OK`).

**Preuve visuelle :** lectures d'abord (sortie de l'essai) : `ok — boîte « Comment importer ce document ? »`,
`ok — S1 : « Pouvoir modifier le texte et les images » choisi à l'ouverture`, `ok — S1 : cibles de 48 px au moins (…)`,
`ok — S1 : outil Texte puis clic : le titre s'ouvre (« La cellule… »)`. Puis les six captures, lues (outil Read) et
décrites au rapport, une ligne chacune : `boite-document.png` (titre, nom `word.docx`, deux cartes, choix 1 marqué,
« Annuler » et « Importer ») ; `docx-modifiable.png` (page 1, titre, image, colonnes, aucun fond gris) ; `texte-reecrit.png`
(titre suivi de « MODIFIE ») ; `docx-page.png` (page en fond figé) ; `doc-modifiable.png`, `odt-modifiable.png` (même
page lue depuis `.doc` et `.odt`). Largeur de chaque fichier : 2800 px (`file docs/design/captures/imports-word/*.png`).

**Contraintes (recopiées) :**
- GC1 — `export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH` avant toute commande.
- GC2 — `CARGO_BUILD_JOBS=2`, tout en `nice -n 19` ; `verifier.sh` avec le `target/` du clone.
- GC3 — `scripts/verifier.sh` passe par `node ~/.claude/scripts/vm/suite-vm.cjs -- <commande>`.
- GC4 — conversion LibreOffice en lot sous `flock ~/.cache/tmp/roomboard-build-1.lock`, charge sur 5 min sous 6.
- GC5 — aucun `tauri build`, aucun bundle.
- GC6 — aucun plafond Wasm changé, aucun seuil relevé (0,76).
- GC8 — aucun fichier téléchargé commité ; seules les six captures et le rapport le sont.
- GC9 — `git add` fichier par fichier ; commit en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- GC13 — aucun Chromium ni `soffice` laissé.
- GC14 — aucun changement Rust.

**Interdits :** changer le code ou l'essai dans cette tâche (un échec est rapporté tel quel) ; jouer la mesure sur
d'autres fichiers que T5 ; capturer par `verifier.sh`.

**Terminé quand :** les motifs sont observés, les six captures lues et décrites, commit fait — ou, à l'étape 1,
`D22 : base à rejouer` rapporté.

**Étapes :**

- [ ] **1. Garde D22 (base voisine fusionnée ?)** —

```bash
cd /home/adminjd/.cache/tmp/oh69-clone && git fetch origin main 2>&1 | tail -2
git log --oneline 5d664c32..origin/main -- apps/web/src/app/pdf-editable.ts apps/web/src/platform/pdf-board.ts apps/web/src/platform/board-list.ts crates/roomboard-core/src/document.rs crates/roomboard-shell/src/office.rs crates/roomboard-shell/src/bin/roomboard-office.rs | head
```

  Sortie vide : continuer. Sinon : arrêt, rapport `D22 : base à rejouer — <commits>` (l'orchestrateur rebase et rejoue
  T5 avec `--dist` sur la base rebasée avant cette tâche).

- [ ] **2. Suite complète** — `cd /home/adminjd/.cache/tmp/oh69-clone && export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH && node ~/.claude/scripts/vm/suite-vm.cjs -- nice -n 19 bash scripts/verifier.sh 2>&1 | tail -30`
  → `module Wasm : N octets`, `module formats : M octets`, `CLI : OK`, `verifier.sh : OK`. Recopier N et M au rapport.

- [ ] **3. Mesure après, S1 et captures** —

```bash
cd /home/adminjd/.cache/tmp/oh69-clone && export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH
timeout 3600 bash -c 'until [ "$(awk "{print int(\$2)}" /proc/loadavg)" -lt 6 ]; do sleep 30; done'
flock ~/.cache/tmp/roomboard-build-1.lock nice -n 19 node scripts/essais/oh69-imports-word-navigateur.mjs --libreoffice --rapport --captures \
  ~/telechargements-roomboard/docx/22EasyStepstoGetGoing-2.docx ~/telechargements-roomboard/docx/poi-bug65649.docx ~/telechargements-roomboard/docx/poi-chartex.docx 2>&1 | grep -E "^ok — (boîte|S1|S2)|capture :|rapport :|OH69 imports Word" | tail -40
pgrep -af "soffice|chrome-headless|chromium" || echo "aucun processus"
```

  → lignes `ok — S1 : …`, 6 lignes `ok — S2 : <fichier> : SSIM …`, 3 lignes `ok — S2 : word.* : moyenne … ≥ 0.76`,
  6 lignes `capture :`, `rapport : … (section apres)`, `OH69 imports Word : OK`, `aucun processus`. Une moyenne sous 0,76
  fait échouer l'essai : rapporter `critère non tenu — <fichier> <moyenne>` (D28), sans relever le seuil.

- [ ] **4. Mode par défaut (ligne e2e)** — `cd /home/adminjd/.cache/tmp/oh69-clone && nice -n 19 node scripts/essais/oh69-imports-word-navigateur.mjs 2>&1 | tail -16`
  → lignes `ok — S1 …`, `ok — S3 …`, `ok — S4 …`, `OH69 imports Word : OK`.

- [ ] **5. Lire les captures** — `file docs/design/captures/imports-word/*.png` → six fichiers, `2800 x` ; lire chacune
  (outil Read) et écrire au rapport la description d'une ligne prévue dans « Preuve visuelle ».

- [ ] **6. Commit**

```bash
cd /home/adminjd/.cache/tmp/oh69-clone
git add docs/essais/oh69-imports-word.md
git add docs/design/captures/imports-word/boite-document.png
git add docs/design/captures/imports-word/docx-page.png
git add docs/design/captures/imports-word/docx-modifiable.png
git add docs/design/captures/imports-word/doc-modifiable.png
git add docs/design/captures/imports-word/odt-modifiable.png
git add docs/design/captures/imports-word/texte-reecrit.png
git commit -m "docs(oh69): measure the Word import after the change, 2x captures

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

<a id="tache-t12"></a>
### Tâche T12 — Coque sous Broadway (orchestrateur)

**Objectif :** jouer S1 et S3 dans la vraie coque (D31) : binaire debug construit sans `tauri build`, lancé sous
Broadway, « Importer » → boîte GTK → `~/.cache/tmp/oh69-corpus/word.docx`, `.doc`, `.odt` → « Comment importer ce
document ? » → modifiable → titre réécrit ; « Garder la page telle quelle » → « Modifier dans l'application d'origine ».
Si le build ou Broadway échoue : la coque simulée (T11) reste la preuve, l'écart est écrit au rapport.

**Fichiers :**
- Modifier : `docs/essais/oh69-imports-word.md` (section `<!-- coque -->`, à la main)
- Créer : `docs/design/captures/imports-word/coque-boite-document.png`, `coque-docx-modifiable.png`

**Interfaces :**
- Consomme : T11 (`apps/web/dist` construit par `verifier.sh`, corpus dans `~/.cache/tmp/oh69-corpus/`).
- Produit : section `coque` (« joué dans la coque (Broadway) »), deux captures.
- Réutilise : `crates/roomboard-shell/src/office.rs:571` — `convert_granted(g, path, c, root, timeout)` par la commande
  `convert_office` de la coque et `convertOffice(ipc, path)` (`host-tauri.ts:143`), inchangés.
- Rapport : `Réutilisation : appelé convert_granted (coque réelle)` ou `Réutilisation : écart — <pourquoi>`.

**Test et commande bornée :** étapes 1 à 4. Motifs : `Finished` du build, `Maximum resident set size` relevé ; capture de
la boîte avec le titre lu ; titre réécrit vu.

**Preuve visuelle :** lectures d'abord (texte vu sur la capture du client Broadway : titre « Comment importer ce
document ? », nom `word.docx`) ; puis `coque-boite-document.png` et `coque-docx-modifiable.png`, à l'échelle de
Broadway (1x réel ; si la capture est agrandie à 2x par Chromium, le dire au rapport).

**Contraintes (recopiées) :**
- GC1 — `export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH` avant toute commande.
- GC2 — `CARGO_BUILD_JOBS=2`, `nice -n 19`, `CARGO_TARGET_DIR=$HOME/.cache/tmp/oh69-coque-target`.
- GC5 — aucun `tauri build`, aucun bundle (`cargo build --features tauri/custom-protocol`, debug, sans `--release`).
- GC9 — `git add` fichier par fichier ; commit en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- GC13 — `broadwayd`, le binaire de la coque et les `soffice` lancés par l'essai arrêtés à la fin, par PID seulement
  (fermer la fenêtre par son ✕ d'abord : `broadwayd` plante si on tue un client, `socle-etat.md:160`).
- GC14 — Aucun changement Rust (D4) : `git diff --stat 5d664c32 -- crates apps/desktop` vide (le build lit le code, il ne
  l'écrit pas).
- Un seul build Tauri à la fois (profil).

**Interdits :** `tauri build`, `--release`, bundle ; shim DPI dans le dépôt.

**Terminé quand :** section `coque` écrite (réussite ou écart), deux captures commitées ou leur absence expliquée.

**Étapes :**

- [ ] **1. Construire la coque (debug)** —

```bash
cd /home/adminjd/.cache/tmp/oh69-clone && export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH
source scripts/regle-charge.sh && regle_de_charge
CARGO_TARGET_DIR=$HOME/.cache/tmp/oh69-coque-target CARGO_BUILD_JOBS=2 nice -n 19 /usr/bin/time -v cargo build --manifest-path apps/desktop/src-tauri/Cargo.toml --features tauri/custom-protocol 2>&1 | grep -E "Finished|error\[|Maximum resident set size" | tail -5
regle_charge_rendre
```

  → `Finished`, `Maximum resident set size (kbytes): <n>` (recopié au rapport).

- [ ] **2. Shim DPI 96 et Broadway (hors dépôt)** —

```bash
mkdir -p $HOME/.cache/tmp/oh69-broadway && cd $HOME/.cache/tmp/oh69-broadway
printf '%s\n' '/* GDK Broadway rend -1 (socle-etat.md:99, :160) : DPI 96 forcé, hors dépôt. */' 'double gdk_screen_get_resolution(void *screen) { (void)screen; return 96.0; }' > dpi96.c
gcc -shared -fPIC -o dpi96.so dpi96.c
pgrep soffice > soffice-avant.pid || true   # soffice d'autres sessions : jamais arrêtés
broadwayd :5 > broadwayd.log 2>&1 & echo $! > broadwayd.pid
GDK_BACKEND=broadway BROADWAY_DISPLAY=:5 LD_PRELOAD=$HOME/.cache/tmp/oh69-broadway/dpi96.so \
  nice -n 19 $HOME/.cache/tmp/oh69-coque-target/debug/roomboard-desktop > coque.log 2>&1 & echo $! > coque.pid
```

  Client Broadway : `http://127.0.0.1:8085/`. Pilote de captures et de gestes (hors dépôt,
  `$HOME/.cache/tmp/oh69-broadway/pilote.mjs`) :

```js
// Pilote du client Broadway (hors dépôt) : node pilote.mjs capture <sortie.png> | clic <x> <y> | touches <combinaison> | texte <chaîne>
import { loadPlaywright } from "/home/adminjd/.cache/tmp/oh69-clone/scripts/essais/commun.mjs";
const [action, ...a] = process.argv.slice(2);
const pw = await loadPlaywright();
const browser = await pw.chromium.launch({ args: ["--no-sandbox"] });
try {
  const page = await (await browser.newContext({ viewport: { width: 1400, height: 1000 } })).newPage();
  await page.goto("http://127.0.0.1:8085/");
  await page.waitForTimeout(2000);
  if (action === "clic") await page.mouse.click(Number(a[0]), Number(a[1]));
  else if (action === "touches") await page.keyboard.press(a[0]);
  else if (action === "texte") await page.keyboard.type(a[0]);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: action === "capture" ? a[0] : "/home/adminjd/.cache/tmp/oh69-broadway/derniere.png" });
} finally {
  await browser.close();
}
```

  Au premier lancement : vérifier sur `derniere.png` que la page vient du `dist` embarqué (barre visible ; `coque.log`
  sans tentative vers une `devUrl`).

- [ ] **3. Jouer les gestes** (lire `derniere.png` après chaque geste pour trouver la cible suivante) — « Importer »
  → boîte GTK → `Control+l` → taper `~/.cache/tmp/oh69-corpus/word.docx` → Entrée → curseur d'attente → boîte
  « Comment importer ce document ? » (`node pilote.mjs capture <dépôt>/docs/design/captures/imports-word/coque-boite-document.png`)
  → « Importer » → onglet `word.roomboard` → outil Texte, toucher le titre, taper ` MODIFIE`, Échap
  (`capture …/coque-docx-modifiable.png`) ; recommencer avec `word.doc` et `word.odt` (boîte et onglet, sans capture) ;
  puis `word.docx` → « Garder la page telle quelle » → « Modifier dans l'application d'origine » → Writer s'ouvre (ou
  l'avis d'échec de l'ouverture, noté tel quel).

- [ ] **4. Écrire la section `coque` et arrêter** — remplacer le contenu entre `<!-- coque -->` et `<!-- /coque -->` par :
  `## Coque (Broadway)`, sha, durée et pic du build, puis une ligne par geste (`conforme` / `écart — …`), l'échelle des
  captures, et la phrase « Joué dans la coque (Broadway) ; S2 est joué par coque simulée ». Fermer la fenêtre par son ✕,
  puis arrêter par PID seulement ce que l'essai a lancé (jamais par nom : d'autres sessions tournent sur la VM) :

```bash
cd $HOME/.cache/tmp/oh69-broadway
kill "$(cat coque.pid)" 2>/dev/null; kill "$(cat broadwayd.pid)" 2>/dev/null
for p in $(pgrep soffice); do grep -qx "$p" soffice-avant.pid || kill "$p"; done   # soffice lancés pendant l'essai seulement
ps -p "$(cat coque.pid),$(cat broadwayd.pid)" >/dev/null 2>&1 && echo "encore vivant" || echo "aucun processus de l'essai"
for p in $(pgrep soffice); do grep -qx "$p" soffice-avant.pid || echo "soffice restant : $p"; done
```

  → `aucun processus de l'essai`, aucune ligne `soffice restant`. Commit :

```bash
cd /home/adminjd/.cache/tmp/oh69-clone
git add docs/essais/oh69-imports-word.md
git add docs/design/captures/imports-word/coque-boite-document.png
git add docs/design/captures/imports-word/coque-docx-modifiable.png
git commit -m "docs(oh69): Word import played in the real shell under Broadway

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

<a id="tache-t13"></a>
### Tâche T13 — Tailles Wasm avant et après (orchestrateur)

**Objectif :** prouver D4 : module principal et module `formats` identiques à l'octet avant et après.

**Fichiers :**
- Modifier : `docs/essais/oh69-imports-word.md` (section `<!-- wasm -->`, à la main)

**Interfaces :**
- Consomme : T3 (tailles de la base, rapport de T3), T5 (section `avant`, « Tailles »), T11 (`module Wasm : N octets`,
  `module formats : M octets`, section `apres`).
- Produit : section `wasm`.
- Réutilise : `scripts/verifier.sh:77-98` — lignes `module Wasm : … octets` et `module formats : … octets` (plafonds inchangés).
- Rapport : `Réutilisation : appelé verifier.sh (tailles)`.

**Test et commande bornée :**
`cd /home/adminjd/.cache/tmp/oh69-clone && grep -A3 "### Tailles" docs/essais/oh69-imports-word.md && git diff --stat 5d664c32 -- crates apps/desktop`
→ mêmes octets dans `avant` et `apres` (et égaux aux tailles de T3 et T11), `git diff` vide.

**Preuve visuelle :** aucune.

**Contraintes (recopiées) :**
- GC6 — aucun plafond Wasm changé.
- GC9 — `git add` fichier par fichier ; commit en anglais terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- GC14 — aucun changement Rust.

**Interdits :** reconstruire pour « faire égal » ; changer un plafond.

**Terminé quand :** section `wasm` écrite (`identiques` ou l'écart chiffré), commit fait.

**Étapes :**

- [ ] **1. Relever** — commande de la section.
- [ ] **2. Écrire** — entre `<!-- wasm -->` et `<!-- /wasm -->` :

```md
## Tailles Wasm

| module | avant (base 5d664c32) | après | plafond |
|---|---|---|---|
| principal (`roomboard_wasm_bg`) | <N avant> o | <N après> o | 1 572 864 o |
| `formats` | <M avant> o | <M après> o | 3 145 728 o |

Identiques à l'octet : aucun changement Rust ni Wasm (D4).
```

- [ ] **3. Commit** — `git add docs/essais/oh69-imports-word.md` puis
  `git commit -m "docs(oh69): Wasm sizes unchanged" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`.

---

<a id="tache-t14"></a>
### Tâche T14 — `verifier.sh --e2e` final (orchestrateur)

**Objectif :** la tête de la branche passe la suite complète avec les essais Chromium, dont OH69 (mode par défaut),
C16 (refus du web gardé, S5) et OG99 (titre « Comment importer ce PDF ? »).

**Fichiers :** aucun.

**Interfaces :**
- Consomme : T1 à T13.
- Produit : la preuve de S5 (`verifier.sh --e2e : OK`).
- Réutilise : `scripts/verifier.sh` — `--e2e`.
- Rapport : `Réutilisation : appelé verifier.sh --e2e`.

**Test et commande bornée :**
`cd /home/adminjd/.cache/tmp/oh69-clone && export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH && node ~/.claude/scripts/vm/suite-vm.cjs -- nice -n 19 bash scripts/verifier.sh --e2e 2>&1 | grep -E "OH69 imports Word|C16 Office|OG99 PDF modifiable|CLI : OK|verifier.sh : (e2e )?OK|ÉCHEC|FAIL" | tail -12`
→ `OG99 PDF modifiable : OK`, `C16 Office : OK`, `OH69 imports Word : OK`, `CLI : OK`, `verifier.sh : e2e OK`,
`verifier.sh : OK`, aucune ligne `ÉCHEC` ni `FAIL`.

**Preuve visuelle :** aucune (aucune capture par `verifier.sh`, D33).

**Contraintes (recopiées) :**
- GC1 — `export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH` avant toute commande.
- GC2 — `CARGO_BUILD_JOBS=2`, `nice -n 19` ; `target/` du clone.
- GC3 — `scripts/verifier.sh --e2e` passe par `node ~/.claude/scripts/vm/suite-vm.cjs -- <commande>`.
- GC6 — aucun délai relevé, aucun test désactivé.
- GC13 — aucun Chromium laissé.

**Interdits :** relancer avec une option de capture ; sauter un essai.

**Terminé quand :** la commande montre les six motifs, aucun échec.

**Étapes :**

- [ ] **1. Lancer** — commande de la section.
- [ ] **2. Recopier** les six lignes dans le fichier d'état (étage 4).
