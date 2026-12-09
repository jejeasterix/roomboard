# oh48-nombres — plan d'exécution (lot C du chapitre 6 : M11, M8, M9, M10, M12)

> Exécution : étage 3 de nouvelle-feature — l'orchestrateur lit la table, une tâche = sa section.

| id | titre | dépend de | fichiers touchés | worktree | subagent | preuve | scénario | section |
|----|-------|-----------|------------------|----------|----------|--------|----------|---------|
| T1 | Socle : composer-insérer, contrat des sortes, outil Maths, câblage moteur | — | apps/web/src/engine/tools/compose.ts (nouveau), apps/web/src/engine/tools/compose.test.ts (nouveau), apps/web/src/engine/tools/closed-ring.ts, apps/web/src/engine/maths/kind.ts (nouveau), apps/web/src/engine/maths/kind.test.ts (nouveau), apps/web/src/engine/maths/registry.ts (nouveau), apps/web/src/engine/tools/maths.ts (nouveau), apps/web/src/engine/tools/maths.test.ts (nouveau), apps/web/src/engine/tools/tool.ts, apps/web/src/engine/engine.ts, apps/web/src/engine/engine.test.ts, apps/web/src/engine/input/gesture.ts, apps/web/src/engine/input/router.ts, apps/web/src/ui/stage-focus.ts, apps/web/src/app/board-session.ts | clone | concepteur-critique | web vitest ≥ 24 tests `OH48` (compose, kind, maths, engine) + closed-ring, trace, polygon, point verts + tsc 0 erreur + vocabulaire vert | S1-S5 (socle) | #tache-t1 |
| T2 | M11 Table de multiplication : sorte, pose, panneau, X, Aide, fichier, PDF | T1 | apps/web/src/engine/maths/times-table.ts (nouveau), apps/web/src/engine/maths/times-table.test.ts (nouveau), apps/web/src/engine/maths/registry.ts, apps/web/src/engine/engine.test.ts, apps/web/src/toolbar.ts, apps/web/src/toolbar.test.ts, apps/web/src/class-tools.ts, apps/web/src/class-tools.test.ts, apps/web/src/ui/ClassToolsSheet.test.tsx, apps/web/src/profile-edit.test.ts, apps/web/src/ui/icons.ts, apps/web/src/ui/icons.test.ts, THIRD_PARTY_NOTICES.md, apps/web/src/engine/input/keys.ts, apps/web/src/engine/input/keys.test.ts, apps/web/src/ui/shortcuts.ts, apps/web/src/ui/shortcuts.test.ts, apps/web/src/ui/tool-options.ts, apps/web/src/ui/tool-options.test.ts, apps/web/src/ui/OptionsPanel.tsx, apps/cli/src/export.test.ts | clone | implementeur-tdd | web vitest ≥ 10 tests `OH48 M11` + suite web complète verte + CLI ≥ 1 test `OH48 M11` (ROOMBOARD_WASM_REQUIRED=1) + tsc web et cli | S1 | #tache-t2 |
| T3 | M11 Tout cacher / Tout montrer et clavier du Tableau (DA-4) | T2 | apps/web/src/engine/tools/table.ts, apps/web/src/engine/tools/table.test.ts, apps/web/src/engine/tools/tool.ts, apps/web/src/engine/engine.ts, apps/web/src/engine/engine.test.ts, apps/web/src/ui/object-bar.ts, apps/web/src/ui/object-bar.test.ts, apps/web/src/ui/item-state.ts, apps/web/src/app/toolbar-host.ts, apps/web/src/app/workspace.ts, apps/web/src/ui/shortcuts.ts | clone | implementeur-tdd | web vitest ≥ 8 tests `OH48 M11` (table, engine, object-bar) + table, select, engine verts + tsc | S1 | #tache-t3 |
| T4 | M8 Droite graduée : dessin, réglages, lecture par la forme, fichier, PDF | T3 | apps/web/src/engine/maths/number-line.ts (nouveau), apps/web/src/engine/maths/number-line.test.ts (nouveau), apps/web/src/engine/maths/registry.ts, apps/web/src/toolbar.ts, apps/web/src/toolbar.test.ts, apps/web/src/class-tools.ts, apps/web/src/class-tools.test.ts, apps/web/src/ui/ClassToolsSheet.test.tsx, apps/web/src/profile-edit.test.ts, apps/web/src/ui/icons.ts, apps/web/src/ui/icons.test.ts, THIRD_PARTY_NOTICES.md, apps/web/src/ui/shortcuts.ts, apps/web/src/ui/tool-options.ts, apps/web/src/ui/tool-options.test.ts, apps/web/src/ui/OptionsPanel.tsx, apps/cli/src/export.test.ts | clone | concepteur-critique | web vitest ≥ 14 tests `OH48 M8` + CLI ≥ 1 test `OH48 M8` + tsc web et cli | S2 | #tache-t4 |
| T5 | M8 gestes : nombre montré, point, bond, curseur et B au clavier | T4 | apps/web/src/engine/maths/number-line.ts, apps/web/src/engine/maths/number-line.test.ts, apps/web/src/ui/shortcuts.ts | clone | implementeur-tdd | web vitest ≥ 10 tests `OH48 M8 gestes` + tsc | S2 | #tache-t5 |
| T6 | M9 Fractions : barre, disque, colorier, comparer, curseur | T5 | apps/web/src/engine/maths/fractions.ts (nouveau), apps/web/src/engine/maths/fractions.test.ts (nouveau), apps/web/src/engine/maths/registry.ts, apps/web/src/toolbar.ts, apps/web/src/toolbar.test.ts, apps/web/src/class-tools.ts, apps/web/src/class-tools.test.ts, apps/web/src/ui/ClassToolsSheet.test.tsx, apps/web/src/profile-edit.test.ts, apps/web/src/ui/icons.ts, apps/web/src/ui/icons.test.ts, THIRD_PARTY_NOTICES.md, apps/web/src/ui/shortcuts.ts, apps/web/src/ui/tool-options.ts, apps/web/src/ui/tool-options.test.ts, apps/web/src/ui/OptionsPanel.tsx, apps/cli/src/export.test.ts | clone | implementeur-tdd | web vitest ≥ 12 tests `OH48 M9` + CLI ≥ 1 test `OH48 M9` + tsc web et cli | S3 | #tache-t6 |
| T7 | M10 Blocs de base dix : pose, Casser, Faire une dizaine / centaine | T6 | apps/web/src/engine/maths/base-ten.ts (nouveau), apps/web/src/engine/maths/base-ten.test.ts (nouveau), apps/web/src/engine/maths/registry.ts, apps/web/src/engine/engine.ts, apps/web/src/engine/engine.test.ts, apps/web/src/ui/object-bar.ts, apps/web/src/ui/object-bar.test.ts, apps/web/src/ui/item-state.ts, apps/web/src/app/toolbar-host.ts, apps/web/src/app/workspace.ts, apps/web/src/toolbar.ts, apps/web/src/toolbar.test.ts, apps/web/src/class-tools.ts, apps/web/src/class-tools.test.ts, apps/web/src/ui/ClassToolsSheet.test.tsx, apps/web/src/profile-edit.test.ts, apps/web/src/ui/icons.ts, apps/web/src/ui/icons.test.ts, THIRD_PARTY_NOTICES.md, apps/web/src/ui/shortcuts.ts, apps/web/src/ui/tool-options.ts, apps/web/src/ui/tool-options.test.ts, apps/web/src/ui/OptionsPanel.tsx, apps/cli/src/export.test.ts | clone | concepteur-critique | web vitest ≥ 12 tests `OH48 M10` + CLI ≥ 1 test `OH48 M10` + tsc web et cli | S4 | #tache-t7 |
| T8 | M12 Monnaie : pièces et billets schématiques | T7 | apps/web/src/engine/maths/money.ts (nouveau), apps/web/src/engine/maths/money.test.ts (nouveau), apps/web/src/engine/maths/registry.ts, apps/web/src/toolbar.ts, apps/web/src/toolbar.test.ts, apps/web/src/class-tools.ts, apps/web/src/class-tools.test.ts, apps/web/src/ui/ClassToolsSheet.test.tsx, apps/web/src/profile-edit.test.ts, apps/web/src/ui/icons.ts, apps/web/src/ui/icons.test.ts, THIRD_PARTY_NOTICES.md, apps/web/src/ui/shortcuts.ts, apps/web/src/ui/tool-options.ts, apps/web/src/ui/tool-options.test.ts, apps/web/src/ui/OptionsPanel.tsx, apps/cli/src/export.test.ts | clone | implementeur-tdd | web vitest ≥ 8 tests `OH48 M12` + CLI ≥ 2 tests `OH48 M12` (dont les cinq objets) + tsc web et cli | S5 | #tache-t8 |
| T9 | Aide « Maths » consolidée, essai navigateur, captures 2x, verifier.sh | T8 | apps/web/src/ui/shortcuts.ts, apps/web/src/ui/shortcuts.test.ts, apps/web/src/ui/HelpPanel.test.tsx, scripts/essais/nombres-navigateur.mjs (nouveau), scripts/verifier.sh, scripts/tests/verifier-e2e.test.sh, docs/design/captures/nombres/ (nouveau) | clone | implementeur-tdd | web vitest complet vert + `nombres-navigateur : OK` + `bash scripts/tests/verifier-e2e.test.sh` vert + captures « avant » et « après » listées | S1-S5 | #tache-t9 |

**Goal :** livrer cinq outils de maths (Table de multiplication, Droite graduée, Fractions, Blocs de base dix, Monnaie),
jouables au doigt puis au clavier, faits d'éléments ordinaires, sans toucher au cœur Rust ni au format.

**Architecture :** une seule fabrique d'outil (`createMathsTool`, DA-1) lit l'outil courant et délègue à une sorte pure
(`engine/maths/<sorte>.ts`) : construire dans un extrait vide puis insérer en une étape (`composeInsert`, DA-3), relire
l'objet par sa forme (DA-2), jouer un toucher, un curseur clavier, un bond. Les gestes après la pose (Tout cacher, Casser,
Faire une dizaine) sont des actions de la barre de l'élément, chacune un `runAll` ou un `run` : une étape.

**Tech Stack :** TypeScript, Solid, vitest 4 (happy-dom), faux cœur `fakeCore` (tests web), vrai cœur Wasm (tests de la
CLI), Playwright (essai navigateur).

**Spec :** `/home/adminjd/.cache/tmp/oh48-cadrage.md` (les § 9 et § 10 l'emportent sur les décisions qu'ils corrigent ;
copié plus tard en `docs/plans/oh48-nombres-cadrage.md` par l'orchestrateur).

## Global Constraints

- G1 Dossier unique `/home/adminjd/.cache/tmp/oh48-clone`, branche `feat/oh48-nombres` ; tâches en série T1 → T9, sans worktree ; chaque commande commence par `cd /home/adminjd/.cache/tmp/oh48-clone &&`.
- G2 TDD : écrire le test, le voir rouge, écrire le code, le voir vert.
- G3 Preuve bornée : vitest ciblé + `tsc --noEmit` + `src/vocabulaire.test.ts` ; pas de `scripts/verifier.sh` par tâche (l'orchestrateur le joue en fin de lot) ; préfixe `nice -n 19` ; `CARGO_BUILD_JOBS=2` si un cargo devait tourner (aucun attendu : le cœur ne change pas).
- G4 Commits en anglais, fichiers ajoutés un par un (jamais `git add -A`, `git add .`, `git commit -a`), message terminé par la ligne `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; puis `git push` sans `--force` ; aucun tag.
- G5 Aucun changement de `crates/`, du module Wasm, du format `.roomboard`, de `core/fake-core.ts` ni de `core/wasm-core.ts` ; aucune marque enregistrée sur un élément (DA-2) : tout se reconnaît par la forme.
- G6 Tactile d'abord, clavier ensuite ; contrôles neufs du panneau à 48 px (classes `rb-polygon-step`, `rb-polygon-choice`, `RadioChoices` `look="segment"`) ; boutons neufs de la barre de l'élément au format OG41 (`a(...)` de `object-bar.ts`).
- G7 Vocabulaire : aucun mot de `apps/web/vocabulaire-interdit.json` (dont « objet », « pixel », « rendu ») dans une chaîne montrée ; rien ajouté à `apps/web/vocabulaire-dette.json`.
- G8 Aucun seuil ni délai de test relevé ; aucune dépendance nouvelle (`package.json` inchangés) ; `apps/web/src/ui/rb.css` inchangé.
- G9 Une pose, un toucher qui colorie ou cache, un point, un bond, Casser, Faire une dizaine, Tout cacher : une seule étape d'annulation.
- G10 Chaque outil est fini et poussable seul ; l'arrêt ferme fusionne dans l'ordre M11 (T2, T3), M8 (T4, T5), M9 (T6), M10 (T7), M12 (T8), toujours après T1.
- G11 Ne pas toucher aux chantiers ouverts (PR 133 `feat/oh46-formule`, PR 144) ni à `~/projets/roomboard-wt/` ; la CLI n'écrit que dans des dossiers temporaires.
- G12 Le rapport de chaque tâche porte, pour chaque ligne « Réutilise : » de sa section, `Réutilisation : appelé <module>` ou `Réutilisation : écart — <pourquoi>`.

Commandes de preuve (forme bornée, reprise dans chaque section) :

```bash
# W(fichiers) : tests web ciblés — motif : « Test Files  N passed », « Tests  N passed », aucune ligne « FAIL » ni « × »
cd /home/adminjd/.cache/tmp/oh48-clone && nice -n 19 pnpm --filter @roomboard/web exec vitest run <fichiers> --reporter=verbose 2>&1 | grep -E "OH48|FAIL|×|Test Files|Tests  " | tail -40
# TSC web — motif : aucune ligne « error TS », code 0
cd /home/adminjd/.cache/tmp/oh48-clone && nice -n 19 pnpm --filter @roomboard/web exec tsc --noEmit 2>&1 | tail -20
# VOC — motif : « Tests  N passed », aucune ligne « FAIL »
cd /home/adminjd/.cache/tmp/oh48-clone && nice -n 19 pnpm --filter @roomboard/web exec vitest run src/vocabulaire.test.ts 2>&1 | tail -6
# CLI(nom) : vrai cœur Wasm exigé — motif : « Tests  N passed | M skipped » avec N ≥ attendu, nom `OH48 …` présent
cd /home/adminjd/.cache/tmp/oh48-clone && ROOMBOARD_WASM_REQUIRED=1 nice -n 19 pnpm --filter @roomboard/cli exec vitest run src/export.test.ts -t "OH48" --reporter=verbose 2>&1 | grep -E "OH48|FAIL|×|Test Files|Tests  " | tail -20
# TSC cli — motif : aucune ligne « error TS »
cd /home/adminjd/.cache/tmp/oh48-clone && nice -n 19 pnpm --filter @roomboard/cli exec tsc --noEmit 2>&1 | tail -20
```

## Review Focus

1. Une centaine (100 rectangles, 11 groupes) posée, cassée ou refaite en **une** étape (cadrage #31, #32, G9) — test « OH48 M10 centaine : une étape » (T7).
2. Une droite enregistrée, rouverte puis déplacée se relit et ses bonds restent justes ; tournée, elle n'est plus reconnue (cadrage #21, R9) — tests « OH48 M8 lecture : déplacée / tournée » (T4) et « OH48 M8 gestes : bond après déplacement » (T5).
3. Petites graduations à la borne de 120 (R1, `MAX_INNER_POINTS` 512) : 0 à 12 pas 1 (108) dessinées, 0 à 40 pas 1 (360) refusées et l'interrupteur grisé — test « OH48 M8 petites graduations : borne 120 » (T4).
4. Le clavier neuf du Tableau ne casse rien : saisie ouverte, les flèches restent à la saisie ; Espace sur une case non ombrée garde le déplacement de la vue (effets de bord du cadrage § 3) — tests « OH48 M11 clavier : saisie ouverte » et « Espace sur case non ombrée » (T3).
5. Une fraction faite à la main (rectangles groupés et texte « 0/3 ») se colorie et son texte suit (DA-2, H1-1, #27) — test « OH48 M9 fraction faite à la main » (T6).

## Carte des fichiers

| Fichier | Rôle | Tâche |
|---|---|---|
| `apps/web/src/engine/tools/compose.ts` | `composeInsert`, `addClosedRing`, type `Add` (DA-3) | T1 |
| `apps/web/src/engine/tools/closed-ring.ts` | `writeClosedRing` = `composeInsert` + `addClosedRing` ; `ringBox` reste exporté | T1 |
| `apps/web/src/engine/maths/kind.ts` | `MathsToolId`, réglages (`MathsOpts`, `DEFAULT_MATHS`), `MathsKind`, `MathsWrite`, `MathsEnv`, aides pures (`unitsOf`, `addCenteredText`…) | T1 |
| `apps/web/src/engine/maths/registry.ts` | `MATHS_KINDS` (une ligne par sorte), `normalizeMaths` | T1, puis une ligne en T2, T4, T6, T7, T8 |
| `apps/web/src/engine/tools/maths.ts` | `createMathsTool` (DA-1) | T1 |
| `apps/web/src/engine/maths/times-table.ts` | M11 : construction, lecture, `shadeCounts` | T2 |
| `apps/web/src/engine/maths/number-line.ts` | M8 : dessin, réglages, lecture (T4) ; toucher, point, bond, curseur (T5) | T4, T5 |
| `apps/web/src/engine/maths/fractions.ts` | M9 | T6 |
| `apps/web/src/engine/maths/base-ten.ts` | M10 : construction, lecture, plans Casser / Faire | T7 |
| `apps/web/src/engine/maths/money.ts` | M12 | T8 |
| `apps/web/src/engine/tools/table.ts` | `TableTool.key`, `TableTool.activate` (DA-4) | T3 |
| `apps/web/src/engine/engine.ts` | câblage (T1), Tout cacher et clavier du Tableau (T3), Casser / Faire (T7) | T1, T3, T7 |
| `apps/web/src/ui/object-bar.ts`, `item-state.ts`, `app/toolbar-host.ts`, `app/workspace.ts` | quatre actions de la barre de l'élément | T3, T7 |
| `apps/web/src/ui/tool-options.ts`, `ui/OptionsPanel.tsx` | cinq sections du panneau | T2, T4, T6, T7, T8 |
| `apps/web/src/toolbar.ts`, `class-tools.ts`, `ui/icons.ts`, `THIRD_PARTY_NOTICES.md` | registre, onglet Maths, icônes Lucide | T2, T4, T6, T7, T8 |
| `apps/web/src/ui/shortcuts.ts` | X ; lignes de `MATHS_GESTURES` de chaque outil (T2 à T8), réserve et tests de l'Aide (T9) | T2-T9 |
| `apps/cli/src/export.test.ts` | un cas par outil : vrai cœur, une étape, fichier relu identique, reconnu, PDF lisible ; T8 : les cinq objets | T2, T4, T6, T7, T8 |
| `scripts/essais/nombres-navigateur.mjs`, `scripts/verifier.sh`, `scripts/tests/verifier-e2e.test.sh` | essai S1 à S5, doigt puis clavier, captures | T9 |

---

<a id="tache-t1"></a>
### Tâche T1 — Socle : composer-insérer, contrat des sortes, outil Maths, câblage moteur

**Objectif.** Poser l'infrastructure commune aux cinq outils sans rien montrer : `compose.ts` (DA-3, `writeClosedRing`
réécrit dessus), le contrat `MathsKind` et les réglages (`kind.ts`), le registre vide, la fabrique `createMathsTool`
(DA-1) et son câblage dans le moteur (cinq ids, une instance, `setMaths`, `selectPosed`, visée de la sélection au choix
de l'outil, − et +, touches avant l'espace de déplacement). Aucune entrée de `TOOL_TABLE` : l'outil n'est pas encore
choisissable (G10).

**Fichiers.**
- Créer : `apps/web/src/engine/tools/compose.ts`, `apps/web/src/engine/tools/compose.test.ts`, `apps/web/src/engine/maths/kind.ts`, `apps/web/src/engine/maths/kind.test.ts`, `apps/web/src/engine/maths/registry.ts`, `apps/web/src/engine/tools/maths.ts`, `apps/web/src/engine/tools/maths.test.ts`
- Modifier : `apps/web/src/engine/tools/closed-ring.ts`, `apps/web/src/engine/tools/tool.ts`, `apps/web/src/engine/engine.ts`, `apps/web/src/engine/engine.test.ts`, `apps/web/src/engine/input/gesture.ts`, `apps/web/src/engine/input/router.ts`, `apps/web/src/ui/stage-focus.ts`, `apps/web/src/app/board-session.ts`

**Interfaces.**
- Consomme : rien d'une autre tâche.
- Produit (noms exacts, repris par T2 à T9) :
  - `compose.ts` : `export type Add = (cmd: Command) => Change;` ; `export type Compose = (add: Add, fp: string, frag: CoreDocument) => readonly string[] | null;` ; `export function composeInsert(ctx: Pick<ToolContext, "doc" | "insert">, page: string, build: Compose): Change | null` ; `export function addClosedRing(add: Add, fp: string, ring: readonly Pt[], style: StrokeStyle, fill: string | null, look?: Look): string | null` ; `export function ringBox(ring: readonly Pt[]): readonly [number, number, number, number]`.
  - `kind.ts` : `MathsToolId = "times-table" | "number-line" | "fractions" | "base-ten" | "money"` ; `MATHS_TOOL_IDS` ; `isMathsTool(t: string): t is MathsToolId` ; `TimesTableOpts { n }`, `NumberLineOpts { start, end, step, minor, numbers }`, `FractionShape`, `FractionOpts { parts, shape, write }`, `BlockKind`, `BaseTenOpts { block }`, `MoneyOpts { cents }`, `MathsOpts`, `DEFAULT_MATHS` ; `MathsDoc` ; `MathsEnv { doc, page, opts, measure }` ; `MathsWrite = { run: readonly Command[] } | { compose: Compose }` ; `Stop { at: Pt; value: number }` ; `MathsKind` (voir le code) ; `unitsOf(doc, page): string[][]` ; `unitOf(doc, page, id): string[]` ; `viewsIn(doc, ids): ElementView[]` ; `addCenteredText(add, fp, cx, top, content, size, color, m, opacity = 100): string | null` ; `lineHeight(size): number` ; `centerOf(doc, ids): Pt | null` ; `INK = "#1e1e1e"` ; ré-export `type Add`.
  - `registry.ts` : `MATHS_KINDS: Readonly<Partial<Record<MathsToolId, MathsKind>>>` ; `normalizeMaths(o: MathsOpts): MathsOpts`.
  - `maths.ts` : `export type MathsKinds = Readonly<Partial<Record<MathsToolId, MathsKind>>>;` ; `createMathsTool(ctx: ToolContext, kindOf: () => MathsToolId, opts: () => MathsOpts, measure?: Measure, kinds: MathsKinds = MATHS_KINDS): MathsTool`.
  - `tool.ts` : `ToolContext.selectPosed?(ids: readonly string[]): void` ; `interface MathsTool extends GestureTool { key(e: KeyLike): boolean; aim(ids: readonly string[]): void }`.
  - `engine.ts` : `EngineState.maths?: MathsOpts` ; `ToolFactories.maths?(ctx: ToolContext, kind: () => MathsToolId, opts: () => MathsOpts): MathsTool` ; `Engine.setMaths(o: MathsOpts): void`.
- Réutilise : `apps/web/src/engine/tools/closed-ring.ts` — `writeClosedRing(ctx, page, ring, style, fill, look?)` (étendu : même suite de commandes, désormais `composeInsert` + `addClosedRing`).
- Réutilise : `apps/web/src/engine/engine.ts:1166` — `runAll(cmds: readonly Command[]): Change | null`, par `ctx.runAll` (un `MathsWrite` `run`).
- Réutilise : `apps/web/src/engine/tools/tool.ts:62` — `ctx.viewCenter?.() ?? screenToWorld(ctx.camera(), ...CURSOR_HOME_PX)`.
- Réutilise : `apps/web/src/engine/engine.ts:1965-1970` — `engine.select(ids)` (étendu en `ToolContext.selectPosed?(ids)`).
- Réutilise : `apps/web/src/engine/tools/polygon.ts:77-82` — `polygonSidesKey(e): -1 | 1 | null`.
- Réutilise : `apps/web/src/engine/groups.ts:14-55` — `viewsOf`, `outerGroup` (dans `unitsOf`).

**Contraintes (recopiées).** G1, G2, G3, G4, G5, G8, G9, G10, G11, G12 :
- Dossier unique `/home/adminjd/.cache/tmp/oh48-clone`, branche `feat/oh48-nombres`, sans worktree ; chaque commande commence par `cd /home/adminjd/.cache/tmp/oh48-clone &&`.
- TDD : test rouge d'abord.
- Preuve bornée (vitest ciblé, tsc, vocabulaire), pas de `scripts/verifier.sh` ; `nice -n 19` ; aucun cargo.
- Commits en anglais, fichiers un par un, ligne `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, `git push` sans `--force`, aucun tag.
- Aucun changement de `crates/`, du Wasm, du format, de `fake-core.ts`, `wasm-core.ts` ; aucune marque enregistrée.
- Aucune dépendance nouvelle, aucun seuil relevé, `rb.css` inchangé.
- Une pose = une étape d'annulation.
- Rien de choisissable à la fin de T1 (aucune entrée `TOOL_TABLE`) : le socle se fusionne seul.
- Ne pas toucher à PR 133, PR 144, `~/projets/roomboard-wt/`.
- Rapport : une ligne `Réutilisation : …` par ligne « Réutilise : ».
- Ne pas démarrer tant que la passe de référence de l'orchestrateur (`~/.cache/tmp/oh48-ref.log`) tourne dans le clone.

**Concepteur-critique — patron à ne pas reprendre.** Copier `createPolygonTool` cinq fois (une fabrique par outil,
`apps/web/src/engine/tools/polygon.ts:342-435`) ou recopier le patron extrait / `ctx.insert` / `free` du Point
(`apps/web/src/engine/tools/point.ts:505-536`) dans chaque sorte : le cadrage (DA-1, DA-3, référence anti-refactorisation)
exige une seule fabrique et une seule composition. Chemin de référence : `apps/web/src/engine/tools/closed-ring.ts:20-47`
(composition en une étape, extrait libéré dans tous les cas) et `apps/web/src/engine/engine.ts:2031-2039` (− et + puis
touches de l'outil, avant l'espace de déplacement).

**Interdits.** Toucher `toolbar.ts`, `class-tools.ts`, `tool-options.ts`, `shortcuts.ts` (rien de visible en T1) ;
modifier `point.ts` ; ajouter une sorte au registre.

**Test et commande bornée.**
- `W(src/engine/tools/compose.test.ts src/engine/maths/kind.test.ts src/engine/tools/maths.test.ts src/engine/engine.test.ts src/engine/tools/closed-ring.test.ts src/engine/tools/trace.test.ts src/engine/tools/polygon.test.ts src/engine/tools/point.test.ts)` — motif : `Tests  N passed` avec au moins 24 lignes `OH48` (`✓`), aucune ligne `FAIL` ni `×`.
- `TSC web`, `VOC`.

**Preuve visuelle.** Aucune (rien de visible).

**Critère « terminé ».** Les tests `OH48` de T1 et les tests gardés verts (closed-ring, trace, polygon, point, engine)
passent ; tsc sans erreur ; commit poussé ; `git -C /home/adminjd/.cache/tmp/oh48-clone status --short` vide hors
`apps/web/dist`.

**Étapes.**

- [ ] **Étape 0 : modules Wasm et construction « avant »** (une fois, avant toute édition).

```bash
cd /home/adminjd/.cache/tmp/oh48-clone && ls apps/web/src/wasm/roomboard_wasm_bg.wasm apps/web/src/wasm-formats/roomboard_formats_wasm_bg.wasm
```
Si l'un manque (sinon passer) :
```bash
cd /home/adminjd/.cache/tmp/oh48-clone && rm -rf apps/web/src/wasm apps/web/src/wasm-formats \
 && nice -n 19 wasm-bindgen --target web --remove-name-section --out-dir apps/web/src/wasm target/wasm32-unknown-unknown/release/roomboard_wasm.wasm \
 && nice -n 19 wasm-bindgen --target web --remove-name-section --out-dir apps/web/src/wasm-formats target/wasm32-unknown-unknown/release/roomboard_formats_wasm.wasm \
 && nice -n 19 pnpm exec wasm-opt -Oz apps/web/src/wasm-formats/roomboard_formats_wasm_bg.wasm -o apps/web/src/wasm-formats/roomboard_formats_wasm_bg.wasm \
 && nice -n 19 pnpm exec wasm-opt -Oz apps/web/src/wasm/roomboard_wasm_bg.wasm -o apps/web/src/wasm/roomboard_wasm_bg.wasm
```
Puis la construction « avant » (application d'avant le lot, servie par l'essai T9 en `--avant`) :
```bash
cd /home/adminjd/.cache/tmp/oh48-clone && test -z "$(git status --porcelain apps/web/src)" && nice -n 19 pnpm --filter @roomboard/web build 2>&1 | tail -5 && rm -rf /home/adminjd/.cache/tmp/oh48-dist-avant && cp -r apps/web/dist /home/adminjd/.cache/tmp/oh48-dist-avant && ls /home/adminjd/.cache/tmp/oh48-dist-avant/index.html
```
Attendu : `index.html` listé.

- [ ] **Étape 1 : test rouge de `compose.ts`** — créer `apps/web/src/engine/tools/compose.test.ts` :

```ts
import { describe, expect, it, vi } from "vitest";
import type { CoreDocument, ShapeElement } from "../../core/api";
import { fakeCore } from "../../core/fake-core";
import { writeClosedRing } from "./closed-ring";
import { addClosedRing, composeInsert } from "./compose";

const STYLE = { color: "#1e1e1e", width: 3 };
function setup() {
  const doc = fakeCore.blank();
  const page = doc.pageIds()[0]!;
  const ctx = { doc, insert: (src: CoreDocument) => doc.insertFragment(src, page, 0, 0) };
  return { doc, page, ctx };
}

describe("OH48 compose (DA-3)", () => {
  it("OH48 composeInsert : deux formes groupées posées en une étape ; le Change porte les ids de la page", () => {
    const { doc, page, ctx } = setup();
    const ch = composeInsert(ctx, page, (add, fp) => {
      const a = add({ type: "AddShape", page: fp, shape: "rect", x0: 0, y0: 0, x1: 10, y1: 10, style: STYLE, fill: null }).ids[0]!;
      const b = add({ type: "AddShape", page: fp, shape: "ellipse", x0: 20, y0: 0, x1: 30, y1: 10, style: STYLE, fill: null }).ids[0]!;
      add({ type: "Group", ids: [a, b] });
      return [a, b];
    });
    expect(ch?.ids).toHaveLength(2);
    expect(doc.elementIds(page)).toEqual(expect.arrayContaining([...ch!.ids]));
    expect(new Set(ch!.ids.map((id) => doc.element(id)?.group?.[0])).size).toBe(1);
    doc.undo();
    expect(doc.elementIds(page)).toHaveLength(0);
  });
  it("OH48 composeInsert : build null, build qui lève, contexte sans insert : rien d'écrit, null", () => {
    const { doc, page, ctx } = setup();
    const v = doc.version();
    expect(composeInsert(ctx, page, () => null)).toBeNull();
    expect(composeInsert(ctx, page, () => { throw new Error("refus"); })).toBeNull();
    expect(composeInsert({ doc }, page, () => ["x"])).toBeNull();
    expect(doc.version()).toBe(v);
    expect(doc.elementIds(page)).toHaveLength(0);
  });
  it("OH48 composeInsert : l'extrait est libéré même quand le constructeur lève", () => {
    const { doc, page, ctx } = setup();
    const made: CoreDocument[] = [];
    const extract = doc.extract.bind(doc);
    doc.extract = (p, ids) => {
      const f = extract(p, ids);
      vi.spyOn(f, "free");
      made.push(f);
      return f;
    };
    composeInsert(ctx, page, () => { throw new Error("refus"); });
    expect(made).toHaveLength(1);
    expect(made[0]!.free).toHaveBeenCalledTimes(1);
  });
  it("OH48 addClosedRing : même ligne fermée que writeClosedRing (sommets, fond, trait)", () => {
    const ring: [number, number][] = [[0, 0], [100, 0], [50, 80]];
    const a = setup();
    const b = setup();
    const viaWrite = writeClosedRing(a.ctx, a.page, ring, STYLE, "#ffffff")!.ids[0]!;
    const viaAdd = composeInsert(b.ctx, b.page, (add, fp) => {
      const id = addClosedRing(add, fp, ring, STYLE, "#ffffff");
      return id === null ? null : [id];
    })!.ids[0]!;
    const sa = a.doc.element(viaWrite) as ShapeElement;
    const sb = b.doc.element(viaAdd) as ShapeElement;
    expect(sb.shape).toEqual(sa.shape);
    expect(sb.transform).toEqual(sa.transform);
    expect(sb.style).toEqual(sa.style);
    expect(sb.shape.polygon).toBe(true);
  });
});
```
Lancer `W(src/engine/tools/compose.test.ts)` : rouge, « Failed to resolve import "./compose" ».

- [ ] **Étape 2 : écrire `apps/web/src/engine/tools/compose.ts`** :

```ts
/**
 * OH48 (DA-3) : composer plusieurs éléments dans un extrait vide, puis les insérer sur la page en une transaction (une
 * étape d'annulation), l'extrait libéré dans tous les cas. Sorti de `writeClosedRing` (OH47, DA-1) ; le Point
 * (`point.ts:505-536`) suit le même patron et n'est pas touché. Les cinq outils de maths du lot C passent par ici.
 */
import type { Change, Command, CoreDocument, StrokeStyle } from "../../core/api";
import type { Look } from "../../core/look";
import type { Pt } from "../../core/shapes";
import type { ToolContext } from "./tool";

/** Une commande dans l'extrait de composition. */
export type Add = (cmd: Command) => Change;
/** Construit dans l'extrait (`fp` : sa page ; `frag` : l'extrait, pour relire ce qui vient d'y être écrit) ; null : rien. */
export type Compose = (add: Add, fp: string, frag: CoreDocument) => readonly string[] | null;

/** Boîte `[x0, y0, x1, y1]` des sommets. */
export function ringBox(ring: readonly Pt[]): readonly [number, number, number, number] {
  const xs = ring.map((p) => p[0]);
  const ys = ring.map((p) => p[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

/** Change de l'insertion (ids : les éléments posés sur `page`), ou null : pas d'`insert`, constructeur vide ou qui lève,
 *  refus du cœur (rien d'écrit). */
export function composeInsert(ctx: Pick<ToolContext, "doc" | "insert">, page: string, build: Compose): Change | null {
  if (ctx.insert === undefined) return null;
  const frag = ctx.doc.extract(page, []);
  try {
    const fp = frag.pageIds()[0];
    if (fp === undefined) return null;
    const ids = build((cmd) => frag.apply(cmd), fp, frag);
    if (ids === null || ids.length === 0) return null;
    return ctx.insert(frag);
  } catch {
    return null;
  } finally {
    frag.free();
  }
}

/** Ligne fermée dans l'extrait (`AddShape rect` sur la boîte, `ShapeToPolygon`, `SetLinePoints`) ; id ou null. */
export function addClosedRing(add: Add, fp: string, ring: readonly Pt[], style: StrokeStyle, fill: string | null, look?: Look): string | null {
  const [x0, y0, x1, y1] = ringBox(ring);
  const id = add({ type: "AddShape", page: fp, shape: "rect", x0, y0, x1, y1, style, fill, ...(look ? { look } : {}) }).ids[0];
  if (id === undefined) return null;
  add({ type: "ShapeToPolygon", id });
  add({ type: "SetLinePoints", id, points: ring.flat(), start: null, end: null });
  return id;
}
```

- [ ] **Étape 3 : réécrire `apps/web/src/engine/tools/closed-ring.ts`** (corps entier remplacé ; mêmes exports) :

```ts
/**
 * OH47 (DA-1, #4) : ligne fermée écrite en une étape, sortie de `writeClosed` du Tracé (OG71 D4, DA-1). OH48 (DA-3) : la
 * composition (extrait vide, `ctx.insert`, libération) vit dans `compose.ts` ; ici, la ligne fermée seule. Appelée par le
 * Tracé (et l'Élastique) et par le Polygone.
 */
import type { Change, StrokeStyle } from "../../core/api";
import type { Look } from "../../core/look";
import type { Pt } from "../../core/shapes";
import { addClosedRing, composeInsert, ringBox } from "./compose";
import type { ToolContext } from "./tool";

export { ringBox };

/** Change de l'insertion (ids : la forme posée), ou null : pas d'`insert`, ou refus du cœur (rien d'écrit). */
export function writeClosedRing(
  ctx: Pick<ToolContext, "doc" | "insert">,
  page: string,
  ring: readonly Pt[],
  style: StrokeStyle,
  fill: string | null,
  look?: Look,
): Change | null {
  return composeInsert(ctx, page, (add, fp) => {
    const id = addClosedRing(add, fp, ring, style, fill, look);
    return id === null ? null : [id];
  });
}
```
Lancer `W(src/engine/tools/compose.test.ts src/engine/tools/closed-ring.test.ts src/engine/tools/trace.test.ts src/engine/tools/polygon.test.ts)` : vert.

- [ ] **Étape 4 : test rouge de `kind.ts`** — créer `apps/web/src/engine/maths/kind.test.ts` :

```ts
import { describe, expect, it } from "vitest";
import type { CoreDocument, TextElement } from "../../core/api";
import { fakeCore } from "../../core/fake-core";
import { composeInsert } from "../tools/compose";
import { addCenteredText, centerOf, DEFAULT_MATHS, isMathsTool, lineHeight, MATHS_TOOL_IDS, unitOf, unitsOf } from "./kind";
import { MATHS_KINDS, normalizeMaths } from "./registry";

const measure = (s: string, size: number): number => s.length * size * 0.6;
const STYLE = { color: "#1e1e1e", width: 2 };

describe("OH48 contrat des sortes (DA-1, #6)", () => {
  it("OH48 kind : cinq ids, dans l'ordre du cadrage ; isMathsTool les reconnaît seuls", () => {
    expect(MATHS_TOOL_IDS).toEqual(["times-table", "number-line", "fractions", "base-ten", "money"]);
    expect(MATHS_TOOL_IDS.every(isMathsTool)).toBe(true);
    expect(isMathsTool("polygon")).toBe(false);
  });
  it("OH48 kind : réglages de départ du #6", () => {
    expect(DEFAULT_MATHS).toEqual({
      timesTable: { n: 0 },
      numberLine: { start: 0, end: 10, step: 1, minor: false, numbers: true },
      fractions: { parts: 4, shape: "bar", write: false },
      baseTen: { block: "unit" },
      money: { cents: 100 },
    });
  });
  it("OH48 kind : unitsOf : un groupe extérieur (membres dans l'ordre de la page) et les éléments libres ; unitOf", () => {
    const doc = fakeCore.blank();
    const page = doc.pageIds()[0]!;
    const add = (x: number): string => doc.apply({ type: "AddShape", page, shape: "rect", x0: x, y0: 0, x1: x + 10, y1: 10, style: STYLE, fill: null }).ids[0]!;
    const a = add(0);
    const b = add(20);
    const c = add(40);
    doc.apply({ type: "Group", ids: [a, c] });
    const units = unitsOf(doc, page);
    expect(units).toHaveLength(2);
    expect(units.find((u) => u.length === 2)?.slice().sort()).toEqual([a, c].sort());
    expect(units.find((u) => u.length === 1)).toEqual([b]);
    expect(unitOf(doc, page, c).slice().sort()).toEqual([a, c].sort());
    expect(unitOf(doc, page, b)).toEqual([b]);
  });
  it("OH48 kind : addCenteredText : centré sur cx, boîte du Point, alignement centré ; opacité 0 écrite", () => {
    const doc = fakeCore.blank();
    const page = doc.pageIds()[0]!;
    const ctx = { doc, insert: (src: CoreDocument) => doc.insertFragment(src, page, 0, 0) };
    const ch = composeInsert(ctx, page, (add, fp) => {
      const a = addCenteredText(add, fp, 500, 100, "12", 32, "#1e1e1e", measure);
      const b = addCenteredText(add, fp, 700, 100, "13", 32, "#1e1e1e", measure, 0);
      return a === null || b === null ? null : [a, b];
    })!;
    const [ta, tb] = ch.ids.map((id) => doc.element(id) as TextElement);
    const w = Math.ceil(measure("12", 32) + 16);
    expect(ta!.text.boxWidth).toBe(w);
    expect(ta!.text.boxHeight).toBe(lineHeight(32));
    expect(ta!.transform[4] + w / 2).toBeCloseTo(500, 6);
    expect(ta!.transform[5]).toBeCloseTo(100, 6);
    expect(ta!.look?.textAlign).toBe("center");
    expect(ta!.look?.opacity).toBeUndefined();
    expect(tb!.look?.opacity).toBe(0);
    expect(centerOf(doc, [ta!.id])![0]).toBeCloseTo(500, 0);
  });
  it("OH48 registre : vide au socle ; normalizeMaths rend les mêmes réglages", () => {
    expect(Object.keys(MATHS_KINDS)).toEqual([]);
    expect(normalizeMaths(DEFAULT_MATHS)).toBe(DEFAULT_MATHS);
  });
});
```
Lancer `W(src/engine/maths/kind.test.ts)` : rouge (modules absents).

Note pour T2 à T8 : le test « registre : vide au socle » est adapté par chaque tâche qui ajoute une sorte (voir sa section).

- [ ] **Étape 5 : écrire `apps/web/src/engine/maths/kind.ts`** :

```ts
/**
 * OH48 (DA-1, DA-2) : contrat des cinq outils de maths du lot C (table de multiplication, droite graduée, fractions, blocs
 * de base dix, monnaie). Une sorte = un module pur, sans DOM (la CLI l'importe) : elle construit son objet dans un extrait
 * (`build`, inséré en une étape par `composeInsert`) et le relit par sa forme (`find`, `stops`), jamais par une marque
 * enregistrée. Réglages de séance (#6), jamais enregistrés.
 */
import type { Command, CoreDocument, ElementView } from "../../core/api";
import type { Pt } from "../../core/shapes";
import { outerGroup, viewsOf } from "../groups";
import type { ShapePreview } from "../render/overlay";
import { TEXT_LINE_HEIGHT, type Measure } from "../text-layout";
import type { Add, Compose } from "../tools/compose";

export type { Add, Compose };

export type MathsToolId = "times-table" | "number-line" | "fractions" | "base-ten" | "money";
export const MATHS_TOOL_IDS: readonly MathsToolId[] = Object.freeze(["times-table", "number-line", "fractions", "base-ten", "money"] as const);
export const isMathsTool = (t: string): t is MathsToolId => (MATHS_TOOL_IDS as readonly string[]).includes(t);

/** #16 : 0 = 10 × 10 ; 1 à 10 = table de n. */
export interface TimesTableOpts { readonly n: number }
/** #18 : début, fin, pas ; petites graduations ; nombres affichés. */
export interface NumberLineOpts { readonly start: number; readonly end: number; readonly step: number; readonly minor: boolean; readonly numbers: boolean }
export type FractionShape = "bar" | "disc";
/** #26 à #28 : parts (2 à 12), barre ou disque, fraction écrite. */
export interface FractionOpts { readonly parts: number; readonly shape: FractionShape; readonly write: boolean }
export type BlockKind = "unit" | "ten" | "hundred";
export interface BaseTenOpts { readonly block: BlockKind }
/** #36 : valeur en centimes (1 c à 100 €). */
export interface MoneyOpts { readonly cents: number }
export interface MathsOpts {
  readonly timesTable: TimesTableOpts;
  readonly numberLine: NumberLineOpts;
  readonly fractions: FractionOpts;
  readonly baseTen: BaseTenOpts;
  readonly money: MoneyOpts;
}
/** #6 : départ de chaque séance : 10 × 10 ; droite 0 à 10, pas 1, petites graduations éteintes, nombres affichés ;
 *  4 parts, barre, fraction non écrite ; unité ; 1 €. */
export const DEFAULT_MATHS: MathsOpts = Object.freeze({
  timesTable: Object.freeze({ n: 0 }),
  numberLine: Object.freeze({ start: 0, end: 10, step: 1, minor: false, numbers: true }),
  fractions: Object.freeze({ parts: 4, shape: "bar" as const, write: false }),
  baseTen: Object.freeze({ block: "unit" as const }),
  money: Object.freeze({ cents: 100 }),
});

/** Ce qu'une sorte lit du document. */
export type MathsDoc = Pick<CoreDocument, "element" | "elementIds" | "elementIdsOfKind" | "bounds" | "hitTest">;
export interface MathsEnv { readonly doc: MathsDoc; readonly page: string; readonly opts: MathsOpts; readonly measure: Measure }
/** Une étape : un lot de commandes (`ctx.runAll`) ou des éléments neufs composés puis insérés (`composeInsert`). */
export type MathsWrite = { readonly run: readonly Command[] } | { readonly compose: Compose };
/** Arrêt du curseur clavier : point de page, valeur lue (graduation, rang d'une part). */
export interface Stop { readonly at: Pt; readonly value: number }

/** DA-1 : une sorte. `build` pose l'objet centré sur `at` (unités de page) ; `selectAfterTap` : après une pose au doigt,
 *  la Sélection choisit le posé (#8) ; `tap` : null = poser au doigt, "ignore" = rien, sinon l'écriture du toucher ;
 *  `find` : objets reconnus de la page (ids de chaque groupe) ; `stops` et `act` : curseur clavier ; `bond` et `preview` :
 *  glisser d'un point à un autre (Droite graduée) ; `spaceActs` : Espace joue l'arrêt comme Entrée (Fractions). */
export interface MathsKind {
  readonly id: MathsToolId;
  readonly selectAfterTap: boolean;
  readonly spaceActs?: boolean;
  step(o: MathsOpts, d: -1 | 1): MathsOpts;
  normalize?(o: MathsOpts): MathsOpts;
  build(add: Add, fp: string, at: Pt, env: MathsEnv, frag: Pick<CoreDocument, "element">): readonly string[] | null;
  enterAt?(env: MathsEnv, center: Pt, last: readonly string[] | null): Pt;
  tap?(env: MathsEnv, at: Pt, tol: number): MathsWrite | "ignore" | null;
  find?(env: MathsEnv): readonly (readonly string[])[];
  stops?(env: MathsEnv, target: readonly string[]): readonly Stop[];
  act?(env: MathsEnv, target: readonly string[], i: number): MathsWrite | null;
  bond?(env: MathsEnv, from: Pt, to: Pt): MathsWrite | null;
  preview?(env: MathsEnv, from: Pt, to: Pt): ShapePreview | null;
}

/** Couleur du contenu (`OPEN_COLOR` de `ui/open-color.ts`, recopiée : le moteur n'importe pas l'interface). */
export const INK = "#1e1e1e";

/** Vues lisibles de `ids`, dans l'ordre donné. */
export const viewsIn = (doc: Pick<CoreDocument, "element">, ids: readonly string[]): ElementView[] =>
  ids.flatMap((id) => {
    const v = doc.element(id);
    return v === null ? [] : [v];
  });

/** Unités de la page : un groupe extérieur (ses membres, ordre de la page) ou un élément libre. */
export function unitsOf(doc: Pick<CoreDocument, "element" | "elementIds">, page: string): string[][] {
  const groups = new Map<string, string[]>();
  const out: string[][] = [];
  for (const v of viewsOf(doc, doc.elementIds(page))) {
    const g = outerGroup(v);
    if (g === null) {
      out.push([v.id]);
      continue;
    }
    let members = groups.get(g);
    if (members === undefined) {
      members = [];
      groups.set(g, members);
      out.push(members);
    }
    members.push(v.id);
  }
  return out;
}
/** Membres de l'unité de `id` : son groupe extérieur entier, sinon lui seul. */
export function unitOf(doc: Pick<CoreDocument, "element" | "elementIds">, page: string, id: string): string[] {
  return unitsOf(doc, page).find((u) => u.includes(id)) ?? [id];
}

/** Hauteur d'une ligne de texte de taille `size` (boîte du Point, `point.ts:526`). */
export const lineHeight = (size: number): number => Math.ceil(size * TEXT_LINE_HEIGHT);

/** Texte d'une ligne centré sur `cx`, haut en `top`, boîte mesurée comme le Point (`point.ts:523-527`), aligné au centre ;
 *  `opacity` 0 : écrit caché (règle de « Cacher », DA-6). */
export function addCenteredText(add: Add, fp: string, cx: number, top: number, content: string, size: number, color: string, m: Measure, opacity = 100): string | null {
  const w = Math.ceil(m(content, size) + size / 2);
  const look = { textAlign: "center" as const, ...(opacity < 100 ? { opacity } : {}) };
  return add({ type: "SetText", page: fp, id: null, x: cx - w / 2, y: top, content, color, size, boxWidth: w, boxHeight: lineHeight(size), look }).ids[0] ?? null;
}

/** Centre de la boîte de `ids`, ou null. */
export function centerOf(doc: Pick<CoreDocument, "bounds">, ids: readonly string[]): Pt | null {
  const b = doc.bounds(ids);
  return b === null ? null : [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2];
}
```

- [ ] **Étape 6 : écrire `apps/web/src/engine/maths/registry.ts`** :

```ts
/** OH48 (DA-1) : sortes branchées sur l'outil Maths ; une sorte de plus = une ligne (T2 à T8). */
import type { MathsKind, MathsOpts, MathsToolId } from "./kind";

export const MATHS_KINDS: Readonly<Partial<Record<MathsToolId, MathsKind>>> = Object.freeze({});

/** Réglages bornés par chaque sorte branchée (`normalize`) ; sans sorte, les mêmes réglages (même objet). */
export function normalizeMaths(o: MathsOpts): MathsOpts {
  let out = o;
  for (const k of Object.values(MATHS_KINDS)) if (k?.normalize !== undefined) out = k.normalize(out);
  return out;
}
```
Lancer `W(src/engine/maths/kind.test.ts)` : vert.

- [ ] **Étape 7 : `tool.ts`** — dans `interface ToolContext`, après `keepOriginal?(): boolean;`, ajouter :

```ts
  /** OH48 (#9) : la Sélection choisit `ids` (tout le groupe posé) ; absent : sans effet. */
  selectPosed?(ids: readonly string[]): void;
```
et après `interface PolygonTool { … }` :
```ts
/** OH48 (DA-1) : outil Maths, un pour les cinq sortes du lot C. Le moteur lui donne ses touches avant l'espace de
 *  déplacement ; `aim` reçoit la sélection lue au choix de l'outil (#30). */
export interface MathsTool extends GestureTool {
  /** Entrée (pose ou arrêt), flèches (curseur), Espace (si la sorte le veut), B (bond), Échap ; vrai si prise. */
  key(e: KeyLike): boolean;
  aim(ids: readonly string[]): void;
}
```

- [ ] **Étape 8 : test rouge de l'outil** — créer `apps/web/src/engine/tools/maths.test.ts` :

```ts
import { describe, expect, it } from "vitest";
import type { Change, CoreDocument, ShapeElement } from "../../core/api";
import { fakeCore } from "../../core/fake-core";
import type { Pt } from "../../core/shapes";
import type { InputSample } from "../input/sampler";
import type { KeyLike } from "../input/keys";
import { centerOf, DEFAULT_MATHS, unitsOf, type Add, type MathsKind, type MathsToolId } from "../maths/kind";
import { createMathsTool } from "./maths";
import { CURSOR_HOME_PX } from "./node-cursor";
import type { ToolContext } from "./tool";

const STYLE = { color: "#1e1e1e", width: 2 };
const square = (add: Add, fp: string, at: Pt): string | null =>
  add({ type: "AddShape", page: fp, shape: "rect", x0: at[0] - 20, y0: at[1] - 20, x1: at[0] + 20, y1: at[1] + 20, style: STYLE, fill: "#ffffff" }).ids[0] ?? null;
/** Sorte d'essai : deux carrés groupés ; arrêts : leurs centres ; act : remplir ; bond : un trait ; toucher sur un élément : rien. */
const pair = (over: Partial<MathsKind> = {}): MathsKind => ({
  id: "money",
  selectAfterTap: false,
  step: (o, d) => ({ ...o, money: { cents: o.money.cents + d } }),
  build: (add, fp, at) => {
    const a = square(add, fp, at);
    const b = square(add, fp, [at[0] + 60, at[1]]);
    if (a === null || b === null) return null;
    add({ type: "Group", ids: [a, b] });
    return [a, b];
  },
  tap: (env, at, tol) => (env.doc.hitTest(env.page, at[0], at[1], tol) === null ? null : "ignore"),
  find: (env) => unitsOf(env.doc, env.page).filter((u) => u.length === 2),
  stops: (env, target) => target.map((id, i) => ({ at: centerOf(env.doc, [id]) ?? [0, 0], value: i })),
  act: (env, target, i) => ({ run: [{ type: "Fill", page: env.page, target: { kind: "inside", id: target[i]! }, color: "#4dabf7" }] }),
  bond: (_env, from, to) => ({
    compose: (add, fp) => {
      const id = add({ type: "AddShape", page: fp, shape: "line", x0: from[0], y0: from[1], x1: to[0], y1: to[1], style: STYLE, fill: null }).ids[0];
      return id === undefined ? null : [id];
    },
  }),
  preview: (_env, from, to) => ({ shape: "line", x0: from[0], y0: from[1], x1: to[0], y1: to[1], style: STYLE, fill: null }),
  ...over,
});
let clock = 0;
const at = (x: number, y: number): InputSample => ({ x, y, pressure: 0.5, tiltX: 0, tiltY: 0, t: (clock += 16) });
const key = (k: string, mods: Partial<KeyLike> = {}): KeyLike => ({ key: k, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, isComposing: false, target: null, ...mods });

function setup(kind: MathsKind | null = pair(), o: { view?: readonly [number, number] | null; tool?: MathsToolId } = {}) {
  const doc: CoreDocument = fakeCore.blank();
  const page = doc.pageIds()[0]!;
  const chosen: (readonly string[])[] = [];
  const ctx: ToolContext = {
    doc,
    page: () => page,
    camera: () => ({ zoom: 1, tx: 0, ty: 0 }),
    run: (cmd) => { try { return doc.apply(cmd); } catch { return null; } },
    runAll: (cmds) => { let last: Change | null = null; for (const c of cmds) last = doc.apply(c); return last; },
    insert: (src) => doc.insertFragment(src, page, 0, 0),
    pointerType: () => "touch",
    selectPosed: (ids) => void chosen.push([...ids]),
    ...(o.view === null ? {} : { viewCenter: () => o.view ?? ([500, 400] as const) }),
  };
  const id = o.tool ?? "money";
  const tool = createMathsTool(ctx, () => id, () => DEFAULT_MATHS, (s, size) => s.length * size * 0.6, kind === null ? {} : { [id]: kind });
  const tap = (x: number, y: number): void => {
    tool.begin(1, [at(x, y)]);
    tool.close(1, "end");
  };
  const drag = (from: Pt, to: Pt): void => {
    tool.begin(1, [at(from[0], from[1])]);
    for (let i = 1; i <= 10; i++) tool.extend(1, [at(from[0] + ((to[0] - from[0]) * i) / 10, from[1] + ((to[1] - from[1]) * i) / 10)], []);
    tool.close(1, "end");
  };
  const shapes = (): ShapeElement[] => doc.elementIds(page).map((x) => doc.element(x)).filter((e): e is ShapeElement => e?.kind === "shape");
  return { doc, page, tool, chosen, tap, drag, shapes };
}

describe("OH48 outil Maths (DA-1)", () => {
  it("OH48 outil : un toucher sur le vide pose l'objet au doigt, une étape ; l'outil reste, rien n'est choisi", () => {
    const s = setup();
    s.tap(300, 200);
    expect(s.shapes()).toHaveLength(2);
    expect(centerOf(s.doc, [s.shapes()[0]!.id])).toEqual([300, 200]);
    expect(s.chosen).toEqual([]);
    s.doc.undo();
    expect(s.shapes()).toHaveLength(0);
  });
  it("OH48 outil : selectAfterTap (#8) : le toucher pose puis la Sélection choisit tout le groupe", () => {
    const s = setup(pair({ selectAfterTap: true }));
    s.tap(300, 200);
    expect(s.chosen).toHaveLength(1);
    expect([...s.chosen[0]!].sort()).toEqual(s.shapes().map((e) => e.id).sort());
  });
  it("OH48 outil : toucher « ignore » (un élément sous le doigt) : rien d'écrit", () => {
    const s = setup();
    s.tap(300, 200);
    const v = s.doc.version();
    s.tap(300, 200);
    expect(s.doc.version()).toBe(v);
    expect(s.shapes()).toHaveLength(2);
  });
  it("OH48 outil : Entrée (#9) pose au centre de la vue puis choisit le groupe ; Entrée tenue : rien ; sans viewCenter : CURSOR_HOME_PX", () => {
    const s = setup();
    expect(s.tool.key(key("Enter"))).toBe(true);
    expect(centerOf(s.doc, [s.shapes()[0]!.id])).toEqual([500, 400]);
    expect(s.chosen).toHaveLength(1);
    expect(s.tool.key(key("Enter", { repeat: true }))).toBe(true);
    expect(s.shapes()).toHaveLength(2);
    const t = setup(pair(), { view: null });
    t.tool.key(key("Enter"));
    expect(centerOf(t.doc, [t.shapes()[0]!.id])).toEqual([CURSOR_HOME_PX[0], CURSOR_HOME_PX[1]]);
  });
  it("OH48 outil : enterAt décide de la place d'Entrée et reçoit le dernier posé encore sur la page (#28)", () => {
    const seen: (readonly string[] | null)[] = [];
    const s = setup(pair({ enterAt: (_e, c, last) => (seen.push(last), [c[0], c[1] + 100]) }));
    s.tool.key(key("Enter"));
    s.tool.key(key("Enter"));
    expect(seen[0]).toBeNull();
    expect(seen[1]).toHaveLength(2);
    expect(centerOf(s.doc, [s.shapes()[2]!.id])).toEqual([500, 500]);
  });
  it("OH48 outil : flèches (#29, #30, R7, R9) : sans cible la touche passe ; cible : le dernier posé ; → montre au premier arrêt puis avance, borné", () => {
    const s = setup();
    expect(s.tool.key(key("ArrowRight"))).toBe(false);
    s.tap(300, 200);
    expect(s.tool.key(key("ArrowRight"))).toBe(true);
    expect(s.tool.live().overlay?.trace?.ring).toMatchObject({ x: 300, y: 200 });
    s.tool.key(key("ArrowRight"));
    expect(s.tool.live().overlay?.trace?.ring).toMatchObject({ x: 360, y: 200 });
    s.tool.key(key("ArrowRight"));
    expect(s.tool.live().overlay?.trace?.ring).toMatchObject({ x: 360, y: 200 });
    s.tool.key(key("ArrowLeft"));
    expect(s.tool.live().overlay?.trace?.ring).toMatchObject({ x: 300, y: 200 });
  });
  it("OH48 outil : #30 : la sélection lue au choix de l'outil (aim) l'emporte sur le dernier posé ; une pose efface la visée", () => {
    const s = setup();
    s.tap(300, 200);
    s.tap(300, 500);
    const first = s.shapes().filter((e) => centerOf(s.doc, [e.id])![1] === 200).map((e) => e.id);
    s.tool.aim([first[0]!]);
    s.tool.key(key("ArrowRight"));
    expect(s.tool.live().overlay?.trace?.ring).toMatchObject({ y: 200 });
    s.tool.key(key("Escape"));
    s.tap(300, 800);
    s.tool.key(key("ArrowRight"));
    expect(s.tool.live().overlay?.trace?.ring).toMatchObject({ y: 800 });
  });
  it("OH48 outil : Entrée avec le curseur joue l'arrêt (act), une étape ; Espace seulement si spaceActs", () => {
    const s = setup();
    s.tap(300, 200);
    s.tool.key(key("ArrowRight"));
    const v = s.doc.version();
    expect(s.tool.key(key(" "))).toBe(false);
    expect(s.doc.version()).toBe(v);
    expect(s.tool.key(key("Enter"))).toBe(true);
    expect(s.shapes().filter((e) => e.shape.fill === "#4dabf7")).toHaveLength(1);
    s.doc.undo();
    expect(s.shapes().filter((e) => e.shape.fill === "#4dabf7")).toHaveLength(0);
    const t = setup(pair({ spaceActs: true }));
    t.tap(300, 200);
    t.tool.key(key("ArrowRight"));
    expect(t.tool.key(key(" "))).toBe(true);
    expect(t.shapes().filter((e) => e.shape.fill === "#4dabf7")).toHaveLength(1);
  });
  it("OH48 outil : B marque le départ, B encore trace le bond jusqu'au curseur (une étape) ; aperçu entre les deux ; B sans curseur : passe", () => {
    const s = setup();
    expect(s.tool.key(key("b"))).toBe(false);
    s.tap(300, 200);
    s.tool.key(key("ArrowRight"));
    expect(s.tool.key(key("b"))).toBe(true);
    s.tool.key(key("ArrowRight"));
    expect(s.tool.live().overlay?.shapes).toHaveLength(1);
    expect(s.tool.key(key("B", { shiftKey: false }))).toBe(true);
    const lines = s.shapes().filter((e) => e.shape.shape === "line");
    expect(lines).toHaveLength(1);
    expect(s.tool.live().overlay?.shapes ?? []).toHaveLength(0);
    s.doc.undo();
    expect(s.shapes().filter((e) => e.shape.shape === "line")).toHaveLength(0);
  });
  it("OH48 outil : Échap retire le départ du bond, puis le curseur ; sans curseur, la touche passe", () => {
    const s = setup();
    s.tap(300, 200);
    s.tool.key(key("ArrowRight"));
    s.tool.key(key("b"));
    expect(s.tool.key(key("Escape"))).toBe(true);
    expect(s.tool.live().overlay?.trace).toBeDefined();
    expect(s.tool.key(key("Escape"))).toBe(true);
    expect(s.tool.live().overlay).toBeUndefined();
    expect(s.tool.key(key("Escape"))).toBe(false);
  });
  it("OH48 outil : un glisser trace un bond (une étape), avec un aperçu pendant le glisser ; sans bond : rien", () => {
    const s = setup();
    s.tool.begin(1, [at(100, 100)]);
    s.tool.extend(1, [at(200, 100)], []);
    expect(s.tool.live().overlay?.shapes).toHaveLength(1);
    s.tool.close(1, "end");
    expect(s.shapes().filter((e) => e.shape.shape === "line")).toHaveLength(1);
    const t = setup(pair({ bond: undefined, preview: undefined }));
    t.drag([100, 100], [200, 100]);
    expect(t.shapes()).toHaveLength(0);
  });
  it("OH48 outil : sorte absente du registre : outil inerte (touche passée, toucher sans effet)", () => {
    const s = setup(null);
    expect(s.tool.key(key("Enter"))).toBe(false);
    s.tap(300, 200);
    expect(s.shapes()).toHaveLength(0);
  });
  it("OH48 outil : leave retire le curseur ; un geste de pointeur aussi (patron D30)", () => {
    const s = setup();
    s.tap(300, 200);
    s.tool.key(key("ArrowRight"));
    s.tool.leave?.("tool");
    expect(s.tool.live().overlay).toBeUndefined();
    s.tool.key(key("ArrowRight"));
    s.tool.begin(2, [at(900, 900)]);
    expect(s.tool.live().overlay?.trace).toBeUndefined();
  });
});
```
Lancer `W(src/engine/tools/maths.test.ts)` : rouge (« ./maths » absent).

- [ ] **Étape 9 : écrire `apps/web/src/engine/tools/maths.ts`** :

```ts
/**
 * OH48 (DA-1) : outil Maths, un pour les cinq sortes du lot C. L'outil courant du moteur (`kindOf`) choisit la sorte
 * (`MATHS_KINDS`). Au doigt : un toucher joue la sorte (`tap`) ou pose l'objet au doigt (`build`, une étape) ; un glisser
 * trace un bond (`bond`, Droite graduée), avec son aperçu. Au clavier : Entrée pose (`enterAt`, sinon le centre de la vue)
 * puis la Sélection choisit le groupe posé (#9) ; les flèches montrent puis déplacent un curseur sur l'objet cible (#29,
 * #30, R7, R9) ; Entrée (et Espace si `spaceActs`) joue l'arrêt ; B marque le départ puis l'arrivée d'un bond ; Échap
 * retire le départ, puis le curseur. − et + : moteur (`polygonSidesKey`, `kind.step`). Patrons : `polygon.ts` (Entrée),
 * `point.ts` (toucher, curseur qui disparaît au premier geste).
 */
import type { Change } from "../../core/api";
import type { Pt } from "../../core/shapes";
import { screenToWorld } from "../camera";
import type { CloseReason } from "../input/gesture";
import { editAction, enterAction, inEditable, nudgeKey, type KeyLike } from "../input/keys";
import type { MathsEnv, MathsKind, MathsOpts, MathsToolId, MathsWrite } from "../maths/kind";
import { MATHS_KINDS } from "../maths/registry";
import { EMPTY_OVERLAY, type ShapePreview, type TraceOverlay } from "../render/overlay";
import { measureOrFallback, type Measure } from "../text-layout";
import { composeInsert } from "./compose";
import { CURSOR_HOME_PX } from "./node-cursor";
import { SELECT_TOL_PX } from "./select";
import { MIN_SHAPE_PX } from "./shape";
import { HOLD_SLOP } from "./table";
import { RING_PX } from "./trace";
import { NO_LIVE, type LivePart, type MathsTool, type ToolContext } from "./tool";

export type MathsKinds = Readonly<Partial<Record<MathsToolId, MathsKind>>>;

const NONE: ReadonlySet<string> = new Set<string>();
const plain = (e: KeyLike): boolean => !e.isComposing && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey && e.defaultPrevented !== true && !inEditable(e.target);
/** Espace seule, hors champ (le moteur donne la touche à l'outil avant l'espace de déplacement). */
const spaceKey = (e: KeyLike): boolean => e.key === " " && plain(e);
/** #10, #24 : B seule, hors champ ; lue seulement quand le curseur est montré. */
const bondKey = (e: KeyLike): boolean => e.key.toLowerCase() === "b" && plain(e);

interface Contact {
  readonly pointerId: number;
  readonly touch: boolean;
  readonly sx0: number;
  readonly sy0: number;
  readonly page: string;
  readonly from: Pt;
  at: Pt;
  moved: number;
}
interface Cursor {
  readonly tool: MathsToolId;
  readonly target: readonly string[];
  i: number;
  /** Départ d'un bond au clavier (rang d'arrêt), ou null. */
  from: number | null;
}

export function createMathsTool(ctx: ToolContext, kindOf: () => MathsToolId, opts: () => MathsOpts, measure?: Measure, kinds: MathsKinds = MATHS_KINDS): MathsTool {
  const m = measure ?? measureOrFallback(null);
  let contact: Contact | null = null;
  let cursor: Cursor | null = null;
  /** #30 : sélection lue par le moteur au choix de l'outil ; vidée à la pose suivante (l'objet neuf devient la cible). */
  let aimed: readonly string[] = [];
  /** Calque, relu après chaque touche ou mouvement, jamais par image : anneau du curseur, aperçu du bond. */
  let ring: Pt | null = null;
  let preview: ShapePreview | null = null;
  /** #28, #30 : dernier objet posé par chaque sorte pendant la séance. */
  const posed = new Map<MathsToolId, readonly string[]>();
  const kind = (): MathsKind | undefined => kinds[kindOf()];
  const env = (): MathsEnv => ({ doc: ctx.doc, page: ctx.page(), opts: opts(), measure: m });
  const changed = (): void => ctx.requestFrame?.();
  const slop = (c: Contact): number => (c.touch ? HOLD_SLOP : MIN_SHAPE_PX);
  const present = (ids: readonly string[]): boolean => {
    const on = new Set(ctx.doc.elementIds(ctx.page()));
    return ids.length > 0 && ids.every((id) => on.has(id));
  };
  /** G9 : une étape, un lot (`runAll`) ou un extrait composé puis inséré. */
  const write = (w: MathsWrite, page: string): Change | null => ("run" in w ? (ctx.runAll?.(w.run) ?? null) : composeInsert(ctx, page, w.compose));
  const pose = (k: MathsKind, at: Pt, page: string): readonly string[] | null => {
    const e = env();
    const ch = composeInsert(ctx, page, (add, fp, frag) => k.build(add, fp, at, e, frag));
    if (ch === null || ch.ids.length === 0) return null;
    posed.set(k.id, ch.ids);
    aimed = [];
    return ch.ids;
  };
  /** #30 (R9) : l'objet reconnu dans la sélection lue au choix de l'outil, sinon le dernier posé pendant la séance. */
  const target = (k: MathsKind): readonly string[] | null => {
    if (k.find === undefined) return null;
    const all = k.find(env());
    const hit = (ids: readonly string[]): readonly string[] | null => {
      const want = new Set(ids);
      return all.find((u) => u.some((id) => want.has(id))) ?? null;
    };
    return hit(aimed) ?? hit(posed.get(k.id) ?? []);
  };
  const hide = (): void => {
    cursor = null;
    ring = null;
    preview = null;
  };
  const refresh = (k: MathsKind): void => {
    const c = cursor;
    if (c === null || k.stops === undefined) {
      ring = null;
      preview = null;
      return;
    }
    const st = k.stops(env(), c.target);
    c.i = Math.max(0, Math.min(st.length - 1, c.i));
    ring = st[c.i]?.at ?? null;
    const from = c.from === null ? undefined : st[c.from];
    preview = from !== undefined && ring !== null ? (k.preview?.(env(), from.at, ring) ?? null) : null;
  };
  const act = (k: MathsKind, c: Cursor): void => {
    const w = k.act?.(env(), c.target, c.i) ?? null;
    if (w !== null) write(w, ctx.page());
  };

  const key = (e: KeyLike): boolean => {
    const k = kind();
    if (k === undefined) return false;
    if (cursor !== null && (cursor.tool !== k.id || !present(cursor.target))) hide();
    const nudge = nudgeKey(e);
    if (nudge !== null && k.stops !== undefined) {
      if (cursor === null) {
        const t = target(k);
        if (t === null || k.stops(env(), t).length === 0) return false;
        // R7 : le curseur part du premier arrêt.
        cursor = { tool: k.id, target: t, i: 0, from: null };
      } else {
        cursor.i += nudge.dx + nudge.dy > 0 ? 1 : -1;
      }
      refresh(k);
      changed();
      return true;
    }
    if (enterAction(e)) {
      if (e.repeat === true) return true;
      if (cursor !== null && k.act !== undefined) {
        act(k, cursor);
        refresh(k);
        changed();
        return true;
      }
      const page = ctx.page();
      const c = ctx.viewCenter?.() ?? screenToWorld(ctx.camera(), CURSOR_HOME_PX[0], CURSOR_HOME_PX[1]);
      const last = posed.get(k.id);
      const where: Pt = k.enterAt?.(env(), [c[0], c[1]], last !== undefined && present(last) ? last : null) ?? [c[0], c[1]];
      const ids = pose(k, where, page);
      if (ids !== null) ctx.selectPosed?.(ids);
      return true;
    }
    if (cursor !== null && k.spaceActs === true && k.act !== undefined && spaceKey(e)) {
      if (e.repeat !== true) act(k, cursor);
      refresh(k);
      changed();
      return true;
    }
    if (cursor !== null && k.bond !== undefined && bondKey(e)) {
      if (e.repeat === true) return true;
      if (cursor.from === null) cursor.from = cursor.i;
      else {
        const st = k.stops?.(env(), cursor.target) ?? [];
        const a = st[cursor.from];
        const b = st[cursor.i];
        cursor.from = null;
        if (a !== undefined && b !== undefined) {
          const w = k.bond(env(), a.at, b.at);
          if (w !== null) write(w, ctx.page());
        }
      }
      refresh(k);
      changed();
      return true;
    }
    if (cursor !== null && editAction(e) === "escape") {
      if (cursor.from !== null) cursor.from = null;
      else hide();
      refresh(k);
      changed();
      return true;
    }
    return false;
  };

  return {
    begin(pointerId, samples) {
      const s = samples[0];
      if (!s || contact !== null) return;
      const p = screenToWorld(ctx.camera(), s.x, s.y);
      contact = { pointerId, touch: ctx.pointerType?.() === "touch", sx0: s.x, sy0: s.y, page: ctx.page(), from: p, at: p, moved: 0 };
      hide(); // patron D30 : le curseur disparaît au premier geste de pointeur
      changed();
    },
    extend(pointerId, samples) {
      const c = contact;
      if (c === null || c.pointerId !== pointerId || samples.length === 0) return;
      for (const s of samples) c.moved = Math.max(c.moved, Math.hypot(s.x - c.sx0, s.y - c.sy0));
      const s = samples[samples.length - 1]!;
      c.at = screenToWorld(ctx.camera(), s.x, s.y);
      const k = kind();
      preview = k?.preview !== undefined && c.moved >= slop(c) ? k.preview(env(), c.from, c.at) : null;
      changed();
    },
    frame() {},
    close(pointerId, how: CloseReason) {
      const c = contact;
      if (c === null || c.pointerId !== pointerId) return;
      contact = null;
      preview = null;
      const k = kind();
      if (how === "end" && k !== undefined) {
        if (c.moved < slop(c)) {
          const hit = k.tap?.(env(), c.from, SELECT_TOL_PX / ctx.camera().zoom) ?? null;
          if (hit === null) {
            const ids = pose(k, c.from, c.page);
            if (ids !== null && k.selectAfterTap) ctx.selectPosed?.(ids);
          } else if (hit !== "ignore") write(hit, c.page);
        } else if (k.bond !== undefined) {
          const w = k.bond(env(), c.from, c.at);
          if (w !== null) write(w, c.page);
        }
      }
      changed();
    },
    live(): LivePart {
      const trace: TraceOverlay | null = ring === null ? null : { ring: { x: ring[0], y: ring[1], r: RING_PX }, witness: null, halo: null, elastic: null };
      if (trace === null && preview === null) return NO_LIVE;
      return { strokes: [], erasers: [], hidden: NONE, overlay: { ...EMPTY_OVERLAY, shapes: preview === null ? [] : [preview], ...(trace !== null ? { trace } : {}) } };
    },
    active: () => contact !== null,
    leave() {
      contact = null;
      hide();
    },
    key,
    aim(ids) {
      aimed = [...ids];
    },
  };
}
```
Lancer `W(src/engine/tools/maths.test.ts)` : vert (13 tests `OH48 outil`).

- [ ] **Étape 10 : listes d'outils** —
  - `apps/web/src/engine/input/gesture.ts` : ajouter en tête `import type { MathsToolId } from "../maths/kind";` et remplacer la ligne `export type DrawTool = …` par :
    ```ts
    export type DrawTool = "pen" | "eraser" | "select" | ShapeKind | "text" | "table" | "fill" | "trace" | "laser" | "point" | "polygon" | MathsToolId; // OH48 (DA-1) : cinq ids, une instance
    ```
  - `apps/web/src/engine/input/router.ts` : la ligne `SWITCHABLE` devient :
    ```ts
    const SWITCHABLE: ReadonlySet<ToolChoice> = new Set<ToolChoice>(["pen", "eraser", "rect", "diamond", "ellipse", "line", "arrow", "fill", "trace", "point", "polygon", "times-table", "number-line", "fractions", "base-ten", "money"]); // OG71 (H-10) : le Tracé sur grille bascule aussi à la paume ; OG73 : le Point aussi ; OH48 : les outils de maths, comme le Polygone
    ```
  - `apps/web/src/ui/stage-focus.ts` : `export const FOCUS_TOOLS: ReadonlySet<string> = new Set(["fill", "point", "polygon", "times-table", "number-line", "fractions", "base-ten", "money"]);`

- [ ] **Étape 11 : test rouge du moteur** — à la fin de `apps/web/src/engine/engine.test.ts`, ajouter (et en tête, si absents : `import { DEFAULT_MATHS, type MathsOpts, type MathsToolId } from "./maths/kind";` et `import type { MathsTool } from "./tools/tool";`) :

```ts
describe("OH48 outil Maths (moteur, DA-1)", () => {
  function mathsEngine() {
    const seen: { ctx?: ToolContext; kind?: () => MathsToolId; opts?: () => MathsOpts; aims: string[][]; keys: string[]; leaves: number } = { aims: [], keys: [], leaves: 0 };
    const doc = fakeCore.blank();
    const tools: ToolFactories = {
      pen: (ctx) => fakeTool("pen", [], ctx),
      eraser: (ctx) => fakeTool("eraser", [], ctx),
      select: (ctx) => createSelectTool(ctx),
      maths: (ctx, kind, opts) => {
        seen.ctx = ctx;
        seen.kind = kind;
        seen.opts = opts;
        const t: MathsTool = {
          begin() {}, extend() {}, frame() {}, close() {}, live: () => NO_LIVE, active: () => false,
          leave: () => void seen.leaves++,
          key: (e) => (seen.keys.push(e.key), e.key === "Enter"),
          aim: (ids) => void seen.aims.push([...ids]),
        };
        return t;
      },
    };
    const engine = createEngine({ doc, renderer: new FakeRenderer(), frames: new Frames(), tools });
    return { engine, seen, doc, page: doc.pageIds()[0]! };
  }
  it("OH48 moteur : les cinq ids pointent la même instance, quittée une seule fois par changement d'outil (R4)", () => {
    const { engine, seen } = mathsEngine();
    engine.setTool("number-line");
    expect(seen.leaves).toBe(1);
    expect(seen.kind?.()).toBe("number-line");
    engine.setTool("fractions");
    expect(seen.leaves).toBe(2);
    expect(seen.kind?.()).toBe("fractions");
  });
  it("OH48 moteur : #30 : la sélection est lue avant que la Sélection ne la vide, puis donnée à aim", () => {
    const { engine, seen, page } = mathsEngine();
    const id = engine.run({ type: "AddShape", page, shape: "rect", x0: 0, y0: 0, x1: 50, y1: 50, style: PEN, fill: null })!.ids[0]!;
    engine.select([id]);
    expect(engine.state().selection).toEqual([id]);
    engine.setTool("money");
    expect(seen.aims.at(-1)).toEqual([id]);
    expect(engine.state().selection).toEqual([]);
  });
  it("OH48 moteur : setMaths publie les réglages (normalizeMaths) ; opts() les lit", () => {
    const { engine, seen } = mathsEngine();
    expect(engine.state().maths).toEqual(DEFAULT_MATHS);
    engine.setMaths({ ...DEFAULT_MATHS, money: { cents: 200 } });
    expect(engine.state().maths?.money.cents).toBe(200);
    expect(seen.opts?.().money.cents).toBe(200);
  });
  it("OH48 moteur : Entrée et flèches vont à l'outil Maths avant l'espace de déplacement ; autre outil : non", () => {
    const { engine, seen } = mathsEngine();
    engine.setTool("money");
    expect(engine.key(key("Enter"))).toBe(true);
    engine.key(key("ArrowRight"));
    expect(seen.keys).toEqual(["Enter", "ArrowRight"]);
    engine.setTool("pen");
    engine.key(key("Enter"));
    expect(seen.keys).toHaveLength(2);
  });
  it("OH48 moteur : selectPosed choisit les ids et passe à la Sélection (#9)", () => {
    const { engine, seen, page } = mathsEngine();
    const id = engine.run({ type: "AddShape", page, shape: "rect", x0: 0, y0: 0, x1: 50, y1: 50, style: PEN, fill: null })!.ids[0]!;
    engine.setTool("money");
    seen.ctx?.selectPosed?.([id]);
    expect(engine.state().tool).toBe("select");
    expect(engine.state().selection).toEqual([id]);
  });
});
```
Lancer `W(src/engine/engine.test.ts)` : rouge (champ `maths` absent de `ToolFactories`, `setMaths` absent).

- [ ] **Étape 12 : câbler `apps/web/src/engine/engine.ts`** (repères par texte, les numéros de ligne bougent) :
  1. Imports : après la ligne `import { clampSides, DEFAULT_POLYGON, polygonSidesKey, stepSides, type PolygonOpts } from "./tools/polygon";` ajouter
     ```ts
     import { DEFAULT_MATHS, isMathsTool, type MathsOpts, type MathsToolId } from "./maths/kind";
     import { MATHS_KINDS, normalizeMaths } from "./maths/registry";
     ```
     et dans l'import de `./tools/tool`, ajouter `type MathsTool` à la liste.
  2. `EngineState`, après `readonly polygon?: PolygonOpts;` :
     ```ts
       /** OH48 (#6) : réglages de séance des cinq outils de maths ; facultatif comme fillColor (le moteur les publie). */
       readonly maths?: MathsOpts;
     ```
  3. `ToolFactories`, après la ligne `point?(…)` :
     ```ts
       /** OH48 (DA-1) : outil Maths, une instance pour les cinq ids ; `kind` : la sorte de l'outil courant ; absent : inerte. */
       maths?(ctx: ToolContext, kind: () => MathsToolId, opts: () => MathsOpts): MathsTool;
     ```
  4. Interface `Engine`, après `setPolygon(o: PolygonOpts): void;` :
     ```ts
       /** OH48 (#6, #11) : réglages des outils de maths, bornés par chaque sorte (`normalizeMaths`). */
       setMaths(o: MathsOpts): void;
     ```
  5. Après `function inertPolygon(): PolygonTool { … }` :
     ```ts
     function inertMaths(): MathsTool {
       return { ...inertTool(), key: () => false, aim() {} };
     }
     ```
  6. Après `let polygon: PolygonOpts = DEFAULT_POLYGON;` : `let maths: MathsOpts = DEFAULT_MATHS;`
  7. Dans `state()`, la ligne `      polygon,` devient `      polygon,\n      maths,`.
  8. Dans l'objet `ctx`, après le bloc `labelDone: (id) => { … },` ajouter :
     ```ts
         // OH48 (#9) : tout le groupe posé est choisi ; `labelDone` ne prend qu'un id.
         selectPosed: (ids) => engine.select(ids),
     ```
  9. Après `const polygonTool: PolygonTool = …;` :
     ```ts
       /** OH48 (DA-1) : une instance pour les cinq outils de maths ; la sorte suit l'outil courant. */
       const mathsTool: MathsTool = deps.tools.maths?.(ctx, () => (isMathsTool(tool) ? tool : "times-table"), () => maths) ?? inertMaths();
     ```
  10. Dans `const tools: Record<DrawTool, GestureTool> = { … }`, après `polygon: polygonTool,` :
      ```ts
          "times-table": mathsTool,
          "number-line": mathsTool,
          fractions: mathsTool,
          "base-ten": mathsTool,
          money: mathsTool,
      ```
  11. `const toolList: readonly GestureTool[] = Object.values(tools);` devient
      ```ts
        // OH48 (R4) : l'instance commune aux cinq ids n'est comptée qu'une fois (quittée une fois, peinte une fois).
        const toolList: readonly GestureTool[] = [...new Set(Object.values(tools))];
      ```
  12. Dans `liveTools()`, la ligne `const shown = tool === "point" ? toolList : toolList.filter((t) => t !== pointTool);` devient
      ```ts
          // OH48 (R4) : le curseur et l'aperçu de l'outil Maths ne se peignent qu'avec une de ses sortes.
          const shown = toolList.filter((t) => (t !== pointTool || tool === "point") && (t !== mathsTool || isMathsTool(tool)));
      ```
  13. `setTool(t)` : remplacer le bloc `if (t !== tool) { leaveAll("tool"); tool = t; requestScene(); }` par
      ```ts
            if (t !== tool) {
              // OH48 (#30) : la sélection, lue avant que la Sélection ne la vide, désigne l'objet du curseur de l'outil Maths.
              const aim = isMathsTool(t) ? [...selectTool.selection()] : [];
              leaveAll("tool");
              tool = t;
              if (isMathsTool(t)) mathsTool.aim(aim);
              requestScene();
            }
      ```
  14. Dans `key(e)`, juste après le bloc `if (tool === "polygon") { … }` :
      ```ts
            // OH48 (#11, DA-1) : − et + de la sorte, puis les touches de l'outil Maths, avant l'espace de déplacement.
            if (isMathsTool(tool)) {
              const d = polygonSidesKey(e);
              const k = MATHS_KINDS[tool];
              if (d !== null && k !== undefined) {
                engine.setMaths(k.step(maths, d));
                return true;
              }
              if (mathsTool.key(e)) return true;
            }
      ```
  15. Dans l'objet `engine`, après la méthode `setPolygon(o) { … },` :
      ```ts
          setMaths(o) {
            maths = normalizeMaths(o);
            emit();
          },
      ```
- `apps/web/src/app/board-session.ts` : ajouter `import { createMathsTool } from "../engine/tools/maths";` près de `createPolygonTool`, et après `polygon: (ctx, style, opts) => createPolygonTool(ctx, style, opts),` :
  ```ts
        // OH48 (DA-1) : une instance pour les cinq outils de maths, mesure des textes de la page.
        maths: (ctx, kind, opts) => createMathsTool(ctx, kind, opts, measure),
  ```

- [ ] **Étape 13 : vert et preuves** — `W(src/engine/tools/compose.test.ts src/engine/maths/kind.test.ts src/engine/tools/maths.test.ts src/engine/engine.test.ts src/engine/tools/closed-ring.test.ts src/engine/tools/trace.test.ts src/engine/tools/polygon.test.ts src/engine/tools/point.test.ts)`, `TSC web`, `VOC` : verts.

- [ ] **Étape 14 : commit et push**

```bash
cd /home/adminjd/.cache/tmp/oh48-clone && git add apps/web/src/engine/tools/compose.ts && git add apps/web/src/engine/tools/compose.test.ts && git add apps/web/src/engine/tools/closed-ring.ts && git add apps/web/src/engine/maths/kind.ts && git add apps/web/src/engine/maths/kind.test.ts && git add apps/web/src/engine/maths/registry.ts && git add apps/web/src/engine/tools/maths.ts && git add apps/web/src/engine/tools/maths.test.ts && git add apps/web/src/engine/tools/tool.ts && git add apps/web/src/engine/engine.ts && git add apps/web/src/engine/engine.test.ts && git add apps/web/src/engine/input/gesture.ts && git add apps/web/src/engine/input/router.ts && git add apps/web/src/ui/stage-focus.ts && git add apps/web/src/app/board-session.ts && git commit -m "feat(oh48): maths tool socle (compose, kinds, one tool for five)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" && git push -u origin feat/oh48-nombres 2>&1 | tail -3
```
Attendu : push accepté, la branche suit `origin/feat/oh48-nombres` (les tâches suivantes font `git push`).

---

<a id="tache-t2"></a>
### Tâche T2 — M11 Table de multiplication : sorte, pose, panneau, X, Aide, fichier, PDF

**Objectif.** Rendre la Table de multiplication choisissable et jouable : sorte `TIMES_TABLE` (10 × 10 ou table de n,
`ImportTable` + ombrage révélable ouvert, une étape), lecture par la forme, X, entrée de la boîte « Maths », icône
`grid-3x3`, section « Table » du panneau (« 10 × 10 », « Table de » − n +), ligne d'Aide, cas de la CLI (vrai cœur :
une étape, fichier relu identique, reconnu, PDF lisible). Après une pose au doigt, la Sélection choisit la table (#8) :
ses cases se touchent alors par le geste existant de C10b (#13).

**Fichiers.**
- Créer : `apps/web/src/engine/maths/times-table.ts`, `apps/web/src/engine/maths/times-table.test.ts`
- Modifier : `apps/web/src/engine/maths/registry.ts`, `apps/web/src/engine/maths/kind.test.ts`, `apps/web/src/engine/engine.test.ts`, `apps/web/src/toolbar.ts`, `apps/web/src/toolbar.test.ts`, `apps/web/src/class-tools.ts`, `apps/web/src/class-tools.test.ts`, `apps/web/src/ui/ClassToolsSheet.test.tsx`, `apps/web/src/profile-edit.test.ts`, `apps/web/src/ui/icons.ts`, `apps/web/src/ui/icons.test.ts`, `THIRD_PARTY_NOTICES.md`, `apps/web/src/engine/input/keys.ts`, `apps/web/src/engine/input/keys.test.ts`, `apps/web/src/ui/shortcuts.ts`, `apps/web/src/ui/shortcuts.test.ts`, `apps/web/src/ui/tool-options.ts`, `apps/web/src/ui/tool-options.test.ts`, `apps/web/src/ui/OptionsPanel.tsx`, `apps/cli/src/export.test.ts`

**Interfaces.**
- Consomme (T1) : `MathsKind`, `MathsEnv`, `DEFAULT_MATHS`, `INK` (`engine/maths/kind.ts`) ; `composeInsert(ctx, page, build)` (`engine/tools/compose.ts`) ; `createMathsTool(ctx, kindOf, opts, measure?, kinds?)` ; `MATHS_KINDS` ; `Engine.setMaths(o)`, `EngineState.maths`.
- Produit : `times-table.ts` : `TIMES_CELL = 90`, `TIMES_SIZE = 36`, `TIMES_ONE_WIDTHS = [200, 90]`, `TIMES_SIGN = "×"`, `timesLayout(n: number): TimesLayout`, `readTimesTable(t: TableData): { readonly n: number } | null`, `shadeCounts(t: TableData): { readonly open: number; readonly closed: number }`, `TIMES_TABLE: MathsKind` ; `tool-options.ts` : `OptionKey` `"timesTable"`, `TIMES_MODES` ; `OptionsPanel.tsx` : accesseurs `maths()`, `setMaths(o)` et fabrique `stepper(name, label, text, canDown, canUp, step)` (boutons `data-maths-step="<name>:-1|1"`, valeur `data-maths-value="<name>"`), réutilisés par T4, T6, T7, T8 ; `export.test.ts` : aide `mathsFile(kinds, opts)` réutilisée par T4, T6, T7, T8.
- Réutilise : `apps/web/src/core/api.ts:283-300` — commande `ImportTable` (`looks`, `colWidths`) telle quelle.
- Réutilise : `apps/web/src/core/api.ts:268` et `:455` — `SetTableShade { id, from, to, shade }` et `SetTableLook { id, from, to, look: { key: "open" | "va", value } }`.
- Réutilise : `apps/web/src/engine/tools/select.ts:742-746` — toucher d'une case ombrée (`tap-shade`), aucun changement.
- Réutilise : `apps/web/src/engine/table-geom.ts:23-33` — `TABLE_SHADE_COLOR`, `TABLE_HEADER_FILL`, `cellContent(t, rowId, colId)`, `cellLook(t, rowId, colId)`.
- Réutilise : `apps/web/src/class-tools.ts:20-44` — `CLASS_TOOLS` (étendu d'une ligne `tab: "maths"`).
- Réutilise : `apps/web/src/ui/tool-options.ts:12-60` et `apps/web/src/ui/OptionsPanel.tsx:349` — sections du panneau (étendus d'une `OptionKey`).
- Réutilise : `apps/web/src/ui/shortcuts.ts:115-121`, `:174-195` — `SHORTCUTS`, `MATHS_GESTURES` (étendus).
- Réutilise : `apps/cli/src/exporter.ts` — `exportPdfFile` par `main(["export", file, out])`.

**Contraintes (recopiées).**
- Dossier unique `/home/adminjd/.cache/tmp/oh48-clone`, branche `feat/oh48-nombres`, sans worktree ; chaque commande commence par `cd /home/adminjd/.cache/tmp/oh48-clone &&`.
- TDD : test rouge d'abord.
- Preuve bornée, pas de `scripts/verifier.sh` ; `nice -n 19` ; aucun cargo.
- Commits en anglais, fichiers un par un, ligne `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, `git push` sans `--force`, aucun tag.
- Aucun changement de `crates/`, du Wasm, du format, de `fake-core.ts`, `wasm-core.ts` ; aucune marque enregistrée : la table se reconnaît par ses textes.
- Tactile d'abord, clavier ensuite ; contrôles neufs du panneau à 48 px (`rb-polygon-step`, `RadioChoices` segment).
- Vocabulaire interdit absent des chaînes montrées ; rien ajouté à `vocabulaire-dette.json`.
- Aucune dépendance nouvelle, aucun seuil relevé, `rb.css` inchangé.
- Une pose = une étape.
- M11 doit être fusionnable seul après T3 (ordre de l'arrêt ferme : M11, M8, M9, M10, M12).
- Ne pas toucher à PR 133, PR 144, `~/projets/roomboard-wt/` ; la CLI n'écrit que dans des dossiers temporaires.
- Rapport : une ligne `Réutilisation : …` par ligne « Réutilise : ».

**Interdits.** Toute lettre autre que X ; toucher `select.ts`, `table.ts` (T3), `object-bar.ts` (T3) ; un champ neuf du cœur.

**Test et commande bornée.**
- `W(src/engine/maths/times-table.test.ts src/engine/maths/kind.test.ts src/engine/engine.test.ts src/class-tools.test.ts src/ui/ClassToolsSheet.test.tsx src/toolbar.test.ts src/profile-edit.test.ts src/ui/icons.test.ts src/engine/input/keys.test.ts src/ui/shortcuts.test.ts src/ui/tool-options.test.ts src/ui/HelpPanel.test.tsx src/ui/OptionsPanel.test.tsx)` — au moins 10 lignes `OH48 M11`, aucune `FAIL`.
- Suite web complète une fois (énumérations d'outils oubliées) : `cd /home/adminjd/.cache/tmp/oh48-clone && nice -n 19 pnpm --filter @roomboard/web exec vitest run 2>&1 | grep -E "FAIL|×|Test Files|Tests  " | tail -20` — motif : `Test Files  N passed`, aucune `FAIL`.
- `CLI` : `Tests  1 passed` au moins, nom `OH48 M11 — table 10 × 10` présent ; `TSC web`, `TSC cli`, `VOC`.

**Preuve visuelle.** Aucune dans la tâche (l'essai de T9 porte S1 au doigt, au clavier, et ses captures).

**Critère « terminé ».** Preuves vertes ; commit poussé ; `X` choisit l'outil, `+` sept fois donne 7 (test moteur).

**Étapes.**

- [ ] **Étape 1 : test rouge** — créer `apps/web/src/engine/maths/times-table.test.ts` :

```ts
import { describe, expect, it } from "vitest";
import type { CoreDocument, TableData } from "../../core/api";
import { fakeCore } from "../../core/fake-core";
import type { InputSample } from "../input/sampler";
import { cellContent, cellLook, TABLE_HEADER_FILL } from "../table-geom";
import { composeInsert } from "../tools/compose";
import { createMathsTool } from "../tools/maths";
import type { ToolContext } from "../tools/tool";
import { DEFAULT_MATHS, type MathsEnv } from "./kind";
import { MATHS_KINDS } from "./registry";
import { readTimesTable, shadeCounts, TIMES_CELL, TIMES_TABLE, timesLayout } from "./times-table";

const measure = (s: string, size: number): number => s.length * size * 0.6;
function pose(n: number, at: readonly [number, number] = [960, 540]) {
  const doc: CoreDocument = fakeCore.blank();
  const page = doc.pageIds()[0]!;
  const env: MathsEnv = { doc, page, opts: { ...DEFAULT_MATHS, timesTable: { n } }, measure };
  const ch = composeInsert({ doc, insert: (src) => doc.insertFragment(src, page, 0, 0) }, page, (add, fp, frag) => TIMES_TABLE.build(add, fp, [at[0], at[1]], env, frag));
  const el = doc.element(doc.elementIdsOfKind(page, "table")[0] ?? "");
  const table = el?.kind === "table" ? el : null;
  return { doc, page, env, ch, table };
}
const text = (t: TableData, r: number, c: number): string => cellContent(t, t.rows[r]!.id, t.cols[c]!.id).text;
const open = (t: TableData, r: number, c: number): boolean => cellLook(t, t.rows[r]!.id, t.cols[c]!.id).open;

describe("OH48 M11 table de multiplication (#12, #13, #16)", () => {
  it("OH48 M11 timesLayout : 10 × 10 : 11 × 11, coin « × », en-têtes, produits ; table de 7 : « 7 × 3 » | « 21 »", () => {
    const all = timesLayout(0);
    expect([all.rows, all.cols, all.cells.length]).toEqual([11, 11, 121]);
    expect(all.cells[0]).toBe("×");
    expect(all.cells[7 * 11 + 8]).toBe("56");
    expect(all.looks[3]).toEqual({ at: 3, fill: TABLE_HEADER_FILL.toLowerCase(), bold: true, ha: "center" });
    const seven = timesLayout(7);
    expect([seven.rows, seven.cols, seven.widths]).toEqual([10, 2, [200, 90]]);
    expect(seven.cells.slice(4, 6)).toEqual(["7 × 3", "21"]);
  });
  it("OH48 M11 pose 10 × 10 : centrée sur le point, cases de 90, produits ombrés et ouverts, en-têtes sans ombrage ; une étape", () => {
    const { doc, page, ch, table } = pose(0);
    expect(ch?.ids).toHaveLength(1);
    const t = table!.table;
    expect(t.cols.map((c) => c.width)).toEqual(Array.from({ length: 11 }, () => TIMES_CELL));
    expect(t.rows.every((r) => r.height === TIMES_CELL)).toBe(true);
    expect(table!.transform[4]).toBeCloseTo(960 - 495, 6);
    expect(table!.transform[5]).toBeCloseTo(540 - 495, 6);
    expect(text(t, 6, 9)).toBe("54");
    expect(shadeCounts(t)).toEqual({ open: 100, closed: 0 });
    expect(open(t, 7, 8)).toBe(true);
    expect(cellContent(t, t.rows[0]!.id, t.cols[3]!.id).shade).toBeNull();
    doc.undo();
    expect(doc.elementIdsOfKind(page, "table")).toHaveLength(0);
  });
  it("OH48 M11 pose table de 7 : 10 × 2, colonnes 200 et 90, produits seuls ombrés", () => {
    const t = pose(7).table!.table;
    expect(t.cols.map((c) => c.width)).toEqual([200, 90]);
    expect(text(t, 2, 0)).toBe("7 × 3");
    expect(text(t, 2, 1)).toBe("21");
    expect(shadeCounts(t)).toEqual({ open: 10, closed: 0 });
    expect(cellContent(t, t.rows[2]!.id, t.cols[0]!.id).shade).toBeNull();
  });
  it("OH48 M11 readTimesTable et find : 10 × 10 → 0 ; table de 7 → 7 ; tableau ordinaire → non reconnu", () => {
    expect(readTimesTable(pose(0).table!.table)).toEqual({ n: 0 });
    const s = pose(7);
    expect(readTimesTable(s.table!.table)).toEqual({ n: 7 });
    expect(TIMES_TABLE.find!(s.env)).toEqual([[s.table!.id]]);
    s.doc.apply({ type: "AddTable", page: s.page, x: 0, y: 0, cols: 3, rows: 3, colWidth: 100, rowHeight: 50, color: "#000000", size: 24 });
    expect(TIMES_TABLE.find!(s.env)).toHaveLength(1);
  });
  it("OH48 M11 #16 : − et + parcourent 10 × 10, 1 … 10, bornés ; normalize borne et arrondit", () => {
    const at = (n: number) => ({ ...DEFAULT_MATHS, timesTable: { n } });
    expect(TIMES_TABLE.step(at(0), 1).timesTable.n).toBe(1);
    expect(TIMES_TABLE.step(at(1), -1).timesTable.n).toBe(0);
    expect(TIMES_TABLE.step(at(0), -1).timesTable.n).toBe(0);
    expect(TIMES_TABLE.step(at(10), 1).timesTable.n).toBe(10);
    expect(TIMES_TABLE.normalize!(at(40)).timesTable.n).toBe(10);
    expect(TIMES_TABLE.normalize!(at(Number.NaN)).timesTable.n).toBe(0);
    expect(TIMES_TABLE.normalize!(DEFAULT_MATHS)).toBe(DEFAULT_MATHS);
    expect(MATHS_KINDS["times-table"]).toBe(TIMES_TABLE);
  });
  it("OH48 M11 outil (#8) : un toucher pose la table au doigt, puis la Sélection la choisit ; une étape", () => {
    const doc = fakeCore.blank();
    const page = doc.pageIds()[0]!;
    const chosen: string[][] = [];
    const ctx: ToolContext = {
      doc, page: () => page, camera: () => ({ zoom: 1, tx: 0, ty: 0 }), run: (c) => doc.apply(c),
      insert: (src) => doc.insertFragment(src, page, 0, 0), pointerType: () => "touch", selectPosed: (ids) => void chosen.push([...ids]),
    };
    const tool = createMathsTool(ctx, () => "times-table", () => ({ ...DEFAULT_MATHS, timesTable: { n: 7 } }), measure);
    const s: InputSample = { x: 600, y: 500, pressure: 0.5, tiltX: 0, tiltY: 0, t: 1 };
    tool.begin(1, [s]);
    tool.close(1, "end");
    const ids = doc.elementIdsOfKind(page, "table");
    expect(ids).toHaveLength(1);
    expect(chosen).toEqual([[ids[0]]]);
    doc.undo();
    expect(doc.elementIdsOfKind(page, "table")).toHaveLength(0);
  });
});
```
Lancer `W(src/engine/maths/times-table.test.ts)` : rouge (« ./times-table » absent).

- [ ] **Étape 2 : écrire `apps/web/src/engine/maths/times-table.ts`** :

```ts
/**
 * OH48 M11 (#12, #13, #16, DA-4) : table de multiplication. Un tableau ordinaire écrit par `ImportTable` (en-têtes en gras
 * sur `TABLE_HEADER_FILL`, produits centrés), puis l'ombrage révélable de C10b ouvert sur les produits (`SetTableShade`,
 * `SetTableLook open`) et le centrage vertical, dans l'extrait : une étape. Cacher une case = refermer son cache (toucher
 * de la Sélection, Espace du Tableau, « Tout cacher ») : rien de neuf n'est enregistré. Relue par sa forme
 * (`readTimesTable`) : case du coin « × » et en-têtes 1 à 10, ou « n × k » sur dix lignes.
 */
import type { CellIds, ImportedCellLook, TableData } from "../../core/api";
import { cellContent, TABLE_HEADER_FILL, TABLE_SHADE_COLOR } from "../table-geom";
import { INK, type MathsKind } from "./kind";

/** #12 : cases de 90 unités, texte de 36 ; 10 × 10 : 990 × 990 (tient dans 1 080). */
export const TIMES_CELL = 90;
export const TIMES_SIZE = 36;
/** R5 : table de n : colonne « n × k », colonne du produit. */
export const TIMES_ONE_WIDTHS: readonly number[] = Object.freeze([200, 90]);
export const TIMES_SIGN = "×";

interface Span { readonly r0: number; readonly c0: number; readonly r1: number; readonly c1: number }
/** Textes en rangées, styles de case, largeurs, plage des produits (rangs). */
export interface TimesLayout {
  readonly rows: number;
  readonly cols: number;
  readonly cells: readonly string[];
  readonly looks: readonly ImportedCellLook[];
  readonly widths: readonly number[];
  readonly products: Span;
}

/** #12, #16 : n = 0 : 10 × 10 (11 × 11 avec les en-têtes) ; n de 1 à 10 : la table de n (10 × 2). */
export function timesLayout(n: number): TimesLayout {
  const cells: string[] = [];
  const looks: ImportedCellLook[] = [];
  if (n === 0) {
    const header = TABLE_HEADER_FILL.toLowerCase();
    for (let r = 0; r <= 10; r++) {
      for (let c = 0; c <= 10; c++) {
        const at = r * 11 + c;
        cells.push(r === 0 && c === 0 ? TIMES_SIGN : r === 0 ? String(c) : c === 0 ? String(r) : String(r * c));
        looks.push(r === 0 || c === 0 ? { at, fill: header, bold: true, ha: "center" } : { at, ha: "center" });
      }
    }
    return { rows: 11, cols: 11, cells, looks, widths: Array.from({ length: 11 }, () => TIMES_CELL), products: { r0: 1, c0: 1, r1: 10, c1: 10 } };
  }
  for (let k = 1; k <= 10; k++) {
    cells.push(`${n} ${TIMES_SIGN} ${k}`, String(n * k));
    looks.push({ at: (k - 1) * 2 + 1, ha: "center" });
  }
  return { rows: 10, cols: 2, cells, looks, widths: [...TIMES_ONE_WIDTHS], products: { r0: 0, c0: 1, r1: 9, c1: 1 } };
}

const build: MathsKind["build"] = (add, fp, at, env, frag) => {
  const l = timesLayout(clampN(env.opts.timesTable.n));
  const w = l.widths.reduce((s, x) => s + x, 0);
  const h = l.rows * TIMES_CELL;
  const id = add({
    type: "ImportTable", page: fp, matrix: [1, 0, 0, 1, at[0] - w / 2, at[1] - h / 2], colWidth: TIMES_CELL,
    rowHeights: Array.from({ length: l.rows }, () => TIMES_CELL), cols: l.cols, cells: l.cells, merges: [], color: INK, size: TIMES_SIZE,
    colWidths: l.widths, looks: l.looks,
  }).ids[0];
  if (id === undefined) return null;
  const el = frag.element(id);
  if (el?.kind !== "table") return null;
  const t = el.table;
  const ids = (r: number, c: number): CellIds => ({ row: t.rows[r]!.id, col: t.cols[c]!.id });
  const p = l.products;
  add({ type: "SetTableLook", id, from: ids(0, 0), to: ids(l.rows - 1, l.cols - 1), look: { key: "va", value: "middle" } });
  add({ type: "SetTableShade", id, from: ids(p.r0, p.c0), to: ids(p.r1, p.c1), shade: TABLE_SHADE_COLOR });
  add({ type: "SetTableLook", id, from: ids(p.r0, p.c0), to: ids(p.r1, p.c1), look: { key: "open", value: true } });
  return [id];
};

const text = (t: TableData, r: number, c: number): string => {
  const row = t.rows[r];
  const col = t.cols[c];
  return row === undefined || col === undefined ? "" : cellContent(t, row.id, col.id).text;
};
/** DA-2 : 10 × 10 (n = 0) ou table de n, par ses textes ; null : autre tableau. */
export function readTimesTable(t: TableData): { readonly n: number } | null {
  if (t.rows.length === 11 && t.cols.length === 11 && text(t, 0, 0) === TIMES_SIGN) {
    for (let k = 1; k <= 10; k++) if (text(t, 0, k) !== String(k) || text(t, k, 0) !== String(k)) return null;
    return { n: 0 };
  }
  if (t.rows.length === 10 && t.cols.length === 2) {
    const m = /^(\d+) × 1$/.exec(text(t, 0, 0));
    const n = m === null ? Number.NaN : Number(m[1]);
    if (!(n >= 1 && n <= 10)) return null;
    for (let k = 1; k <= 10; k++) if (text(t, k - 1, 0) !== `${n} ${TIMES_SIGN} ${k}`) return null;
    return { n };
  }
  return null;
}

/** #14 : cases ombrées ouvertes (montrées) et fermées (cachées) d'un tableau, quel qu'il soit. */
export function shadeCounts(t: TableData): { readonly open: number; readonly closed: number } {
  let open = 0;
  let closed = 0;
  for (const c of t.cells) {
    if (c.shade === null) continue;
    if (c.open === true) open++;
    else closed++;
  }
  return { open, closed };
}

const clampN = (n: number): number => (Number.isFinite(n) ? Math.min(10, Math.max(0, Math.round(n))) : 0);

export const TIMES_TABLE: MathsKind = {
  id: "times-table",
  // #8 : la table posée passe à la Sélection, choisie : ses cases se touchent (C10b).
  selectAfterTap: true,
  step: (o, d) => ({ ...o, timesTable: { n: clampN(o.timesTable.n + d) } }),
  normalize: (o) => (clampN(o.timesTable.n) === o.timesTable.n ? o : { ...o, timesTable: { n: clampN(o.timesTable.n) } }),
  build,
  find: (env) =>
    env.doc.elementIdsOfKind(env.page, "table").flatMap((id) => {
      const e = env.doc.element(id);
      return e?.kind === "table" && readTimesTable(e.table) !== null ? [[id]] : [];
    }),
};
```
Note : `/^(\d+) × 1$/` contient le signe « × » (U+00D7), le même que `TIMES_SIGN`.

- [ ] **Étape 3 : registre** — `apps/web/src/engine/maths/registry.ts` : ajouter `import { TIMES_TABLE } from "./times-table";` et remplacer `Object.freeze({})` par `Object.freeze({ "times-table": TIMES_TABLE })`. Dans `apps/web/src/engine/maths/kind.test.ts`, le test « OH48 registre : vide au socle » devient :
```ts
  it("OH48 registre : une ligne par sorte branchée ; normalizeMaths rend les mêmes réglages", () => {
    expect(Object.keys(MATHS_KINDS)).toEqual(["times-table"]);
    expect(normalizeMaths(DEFAULT_MATHS)).toBe(DEFAULT_MATHS);
  });
```
Lancer `W(src/engine/maths/times-table.test.ts src/engine/maths/kind.test.ts)` : vert.

- [ ] **Étape 4 : X et moteur (tests rouges)** —
  - `apps/web/src/engine/engine.test.ts`, dans le bloc `describe("OH48 outil Maths (moteur, DA-1)")` (fonction `mathsEngine` de T1) :
    ```ts
      it("OH48 M11 moteur : X choisit la Table de multiplication ; + sept fois : table de 7 ; − ramène à 10 × 10 (#10, #11, #16)", () => {
        const { engine } = mathsEngine();
        expect(engine.key(key("x"))).toBe(true);
        expect(engine.state().tool).toBe("times-table");
        for (let i = 0; i < 7; i++) engine.key(key("+"));
        expect(engine.state().maths?.timesTable.n).toBe(7);
        for (let i = 0; i < 9; i++) engine.key(key("-"));
        expect(engine.state().maths?.timesTable.n).toBe(0);
        expect(engine.key(key("=", { ctrlKey: true }))).toBe(false);
      });
    ```
  - `apps/web/src/engine/input/keys.test.ts`, dans le même `describe` que le test « OH47 toolKey : F (et f) → polygon » (même aide `k`) :
    ```ts
      it("OH48 toolKey : X (et x) → times-table, seule ; M et B restent libres", () => {
        expect(toolKey(k("X"))).toBe("times-table");
        expect(toolKey(k("x"))).toBe("times-table");
        expect(toolKey(k("x", { ctrlKey: true }))).toBeNull();
        expect(toolKey(k("x", { shiftKey: true }))).toBeNull();
        expect(toolKey(k("m"))).toBeNull();
        expect(toolKey(k("b"))).toBeNull();
      });
    ```
  Lancer `W(src/engine/engine.test.ts src/engine/input/keys.test.ts)` : rouge.

- [ ] **Étape 5 : registre de l'outil, X, icône** —
  - `apps/web/src/toolbar.ts`, dans `TOOL_TABLE` après `polygon: { … },` :
    ```ts
      // OH48 (#1) : outils de maths du lot C (chapitre 6), onglet « Maths » de la boîte ; X choisit la Table de multiplication.
      "times-table": { label: "Table de multiplication", choice: "times-table" },
    ```
  - `apps/web/src/class-tools.ts`, après `{ item: action("geoboard"), tab: "maths" },` :
    ```ts
      // OH48 : nombres (chapitre 6, lot C).
      { item: tool("times-table"), tab: "maths" },
    ```
  - `apps/web/src/engine/input/keys.ts` : `ToolKeyChoice` reçoit `| "times-table"` ; dans `TOOL_KEYS`, après `f: "polygon",` ajouter `x: "times-table",` et compléter le commentaire de la ligne : `// OH47 (#10, H1-1) : F, « Figure » ; OH48 (#10) : X, « × » ; libres : J Q U C N, S G, M B réservées`.
  - `apps/web/src/ui/icons.ts` : dans `ICONS`, après la ligne `"grip-dots": …`, ajouter
    ```ts
      // OH48 (#1) : Lucide 7981a0798a, recopiée telle quelle (`gh api`).
      "grid-3x3": [["rect", { width: "18", height: "18", x: "3", y: "3", rx: "2" }], ["path", { d: "M3 9h18" }], ["path", { d: "M3 15h18" }], ["path", { d: "M9 3v18" }], ["path", { d: "M15 3v18" }]],
    ```
    et dans `TOOL_ICONS`, après `polygon: "pentagon", // OH47 (#1)` : `"times-table": "grid-3x3", // OH48 (#1)`.
  - `THIRD_PARTY_NOTICES.md`, après la ligne « - Barre de l'élément (OH47) : … » : `- Table de multiplication (OH48) : \`grid-3x3\`, lue au même commit \`7981a0798a\` par \`gh api\`, recopiée telle quelle.`

- [ ] **Étape 6 : Aide** — `apps/web/src/ui/shortcuts.ts` :
  - après `s("tool-polygon", "Outils", "Polygone", "F"),` :
    ```ts
      // OH48 (#10) : X, lettre seule hors champ (`toolKey`).
      s("tool-times-table", "Outils", "Table de multiplication", "X"),
    ```
  - à la fin de `MATHS_GESTURES`, après la ligne `elastic` :
    ```ts
      // OH48 (#38) : nombres (chapitre 6, lot C), doigt puis clavier.
      { id: "times-table", label: "Table de multiplication", touch: "Outils de classe, onglet Maths, « Table de multiplication », puis toucher la page : la table est posée et choisie ; « 10 × 10 » ou « Table de » dans le panneau de l'outil", keys: "X ; − et + : 10 × 10, puis la table de 1 à 10 ; Entrée pose au centre de la vue, puis les flèches la déplacent" },
    ```

- [ ] **Étape 7 : panneau** —
  - `apps/web/src/ui/tool-options.ts` : `OptionKey` commence par `| "timesTable" | "polygonSides" | …` ; dans `OPTION_ORDER`, avant `"polygonSides",` : `// OH48 (#7) : sections des outils de maths, en tête.` puis `"timesTable",` ; `OPEN_BY_DEFAULT` reçoit `"timesTable"` ; `BY_TOOL` reçoit `"times-table": ["timesTable"],` ; `DRAW` reçoit `"times-table"` ; à la fin du fichier :
    ```ts
    /** OH48 (#16) : « 10 × 10 » ou « Table de » (n de 1 à 10, − et + du panneau). */
    export const TIMES_MODES: readonly RadioOption<"all" | "one">[] = [
      { value: "all", label: "10 × 10" },
      { value: "one", label: "Table de" },
    ];
    ```
  - `apps/web/src/ui/OptionsPanel.tsx` : importer `import { DEFAULT_MATHS, type MathsOpts } from "../engine/maths/kind";` et ajouter `TIMES_MODES` à l'import de `./tool-options` ; dans `LABEL`, ajouter `timesTable: "Table",` ; après la ligne `const polygon = () => …;` :
    ```tsx
      /** OH48 (#6, #7) : réglages des outils de maths, écrits par le moteur (`setMaths` borne chaque sorte). */
      const maths = (): MathsOpts => props.state().maths ?? DEFAULT_MATHS;
      const setMaths = (o: MathsOpts): void => props.engine().setMaths(o);
      /** OH48 (#7, #37) : − valeur + de 48 px (classes du Polygone) ; `name` : sélecteur d'essai. */
      const stepper = (name: string, label: string, text: () => string, canDown: () => boolean, canUp: () => boolean, step: (d: -1 | 1) => void): JSX.Element => (
        <div class="rb-polygon-row" role="group" aria-label={label}>
          <button type="button" class="rb-polygon-step" data-maths-step={`${name}:-1`} aria-label={`${label} : moins`} disabled={!canDown()} onPointerDown={keep} onMouseDown={keep} onClick={() => step(-1)}>−</button>
          <span class="rb-polygon-count" data-maths-value={name} aria-live="polite">{text()}</span>
          <button type="button" class="rb-polygon-step" data-maths-step={`${name}:1`} aria-label={`${label} : plus`} disabled={!canUp()} onPointerDown={keep} onMouseDown={keep} onClick={() => step(1)}>+</button>
        </div>
      );
    ```
    puis dans `bodies`, avant `polygonSides: () => (` :
    ```tsx
        timesTable: () => (
          <div class="rb-polygon">
            <RadioChoices keepFocus name="timesTableMode" label={LABEL.timesTable} look="segment" options={TIMES_MODES} valueAttr="data-option-value"
              value={maths().timesTable.n === 0 ? "all" : "one"} choose={(v) => setMaths({ ...maths(), timesTable: { n: v === "all" ? 0 : Math.max(1, maths().timesTable.n) } })} />
            <Show when={maths().timesTable.n > 0}>
              {stepper("timesTable.n", "Table de", () => String(maths().timesTable.n), () => maths().timesTable.n > 1, () => maths().timesTable.n < 10, (d) => setMaths({ ...maths(), timesTable: { n: maths().timesTable.n + d } }))}
            </Show>
          </div>
        ),
    ```

- [ ] **Étape 8 : tests des énumérations** (rouges avant l'étape 5, verts après) —
  - `apps/web/src/class-tools.test.ts` : la liste attendue de `items("maths")` se termine par `["geoboard", "Géoplan"], ["times-table", "Table de multiplication"]]`.
  - `apps/web/src/ui/ClassToolsSheet.test.tsx` (test « toucher « Maths » ») : `[…, "polygon", "geoboard", "times-table"]` et `[…, "Polygone", "Géoplan", "Table de multiplication"]`.
  - `apps/web/src/toolbar.test.ts:185` : la liste triée devient `["arrow", "diamond", "ellipse", "eraser", "fill", "hand", "laser", "line", "pen", "point", "polygon", "rect", "select", "table", "text", "times-table", "trace"]`.
  - `apps/web/src/profile-edit.test.ts:94`, `:101`, `:103` : ajouter `"times-table"` juste après `"polygon"` dans les trois listes.
  - `apps/web/src/ui/icons.test.ts` : `toHaveLength(184)` → `185` ; `toHaveLength(16)` (TOOL_ICONS) → `17` ; après `const OH47_ICONS = […];` ajouter `const OH48_ICONS = ["grid-3x3"];` et `...OH48_ICONS` à la fin de l'ensemble `used` ; ajouter :
    ```ts
      it("OH48 : grid-3x3 recopiée de Lucide (7981a0798a), nommée dans la notice ; Table de multiplication → grid-3x3", () => {
        expect(TOOL_ICONS["times-table" as keyof typeof TOOL_ICONS]).toBe("grid-3x3");
        expect(ICONS["grid-3x3"]).toHaveLength(5);
        expect(NOTICE).toContain("`grid-3x3`");
      });
    ```
  - `apps/web/src/ui/tool-options.test.ts:164` : `[…, "tableAlign", "tableBorder", "timesTable"]` ; ajouter :
    ```ts
      it("OH48 M11 (#7) : l'outil Table de multiplication montre sa seule section « Table », ouverte par défaut, en tête", () => {
        expect(sectionsFor("times-table", [], false)).toEqual(["timesTable"]);
        expect(showsPanel("times-table", 0, false)).toBe(true);
        expect(OPTION_ORDER[0]).toBe("timesTable");
        expect(OPEN_BY_DEFAULT.has("timesTable")).toBe(true);
      });
    ```
  - `apps/web/src/ui/shortcuts.test.ts` : dans `EXPECT`, après `"tool-polygon": ["tool", "polygon"],` ajouter `"tool-times-table": ["tool", "times-table"],` ; dans le test « OH47 MATHS_GESTURES : neuf lignes… », `const rows = MATHS_GESTURES.slice(from);` devient `const rows = MATHS_GESTURES.slice(from, from + ids.length);` ; ajouter à la fin :
    ```ts
    describe("OH48 : aide des nombres", () => {
      it("OH48 M11 SHORTCUTS : Table de multiplication · X, groupe Outils, lu par toolKey ; X une seule fois", () => {
        expect(SHORTCUTS.find((x) => x.id === "tool-times-table")).toEqual({ id: "tool-times-table", group: "Outils", label: "Table de multiplication", keys: "X" });
        expect(toolKey(press("X"))).toBe("times-table");
        expect(SHORTCUTS.filter((x) => x.keys === "X")).toHaveLength(1);
      });
      it("OH48 M11 MATHS_GESTURES : la Table de multiplication, au doigt puis au clavier", () => {
        const g = MATHS_GESTURES.find((x) => x.id === "times-table")!;
        expect(g.touch).toContain("Table de multiplication");
        expect(g.keys).toContain("X");
      });
    });
    ```

- [ ] **Étape 9 : cas de la CLI (rouge puis vert)** — `apps/cli/src/export.test.ts` : l'import `node:fs` devient `import { readFileSync, writeFileSync } from "node:fs";` ; l'import de `./testing` reçoit `readPdfBack` et `WEB_SRC` ; ajouter :
```ts
import type { CoreDocument } from "../../web/src/core/api";
import { DEFAULT_MATHS, type MathsKind, type MathsOpts } from "../../web/src/engine/maths/kind";
import { shadeCounts, TIMES_TABLE } from "../../web/src/engine/maths/times-table";
import { composeInsert } from "../../web/src/engine/tools/compose";
import { loadPdfLib } from "../../web/src/platform/pdf-load";
import { loadNodePdfjs } from "./pdf-node";
import { loadCore } from "./wasm-node";
```
puis à la fin du fichier :
```ts
// ---- OH48 : nombres (lot C du chapitre 6) ------------------------------------------------------------------------------
// Objets de maths posés par leur constructeur pur, comme l'outil (une étape chacun), dans le vrai cœur ; enregistrés,
// relus (identiques, ids mis à part), reconnus par leur forme après réouverture (DA-2), exportés par `roomboard export`.
async function mathsFile(kinds: readonly { readonly kind: MathsKind; readonly at: readonly [number, number] }[], opts: MathsOpts) {
  const core = await loadCore(WEB_SRC);
  const doc = core.blank();
  const page = doc.pageIds()[0]!;
  const env = { doc, page, opts, measure: (s: string, size: number) => s.length * size * 0.6 };
  const changes = kinds.map(({ kind, at }) =>
    composeInsert({ doc, insert: (src) => doc.insertFragment(src, page, 0, 0) }, page, (add, fp, frag) => kind.build(add, fp, [at[0], at[1]], env, frag)),
  );
  const dir = tmpDir();
  const file = join(dir, "nombres.roomboard");
  writeFileSync(file, doc.save("2026-11-30T00:00:00Z", "0.1.1"));
  const back = core.load(readFileSync(file));
  const backPage = back.pageIds()[0]!;
  const views = (d: CoreDocument, p: string): unknown => normalizeIds(d.elementIds(p).map((id) => d.element(id)));
  const out = join(dir, "nombres.pdf");
  const code = await main(["export", file, out], memoryIO());
  const pdf = code === 0 ? await readPdfBack(out) : null;
  const same = JSON.stringify(views(back, backPage)) === JSON.stringify(views(doc, page));
  return { doc, page, back, backPage, changes, code, pdf, same, file, env: { ...env, doc: back, page: backPage } };
}
const flat = (s: string | undefined): string => (s ?? "").replace(/\s/g, "");

describeWasm("OH48 — nombres : pose en une étape, fichier, reconnaissance, PDF", () => {
  beforeAll(warmModules);
  beforeAll(async () => {
    await loadNodePdfjs();
  });
  beforeAll(async () => {
    await loadPdfLib();
  });
  it("OH48 M11 — table 10 × 10 : une étape ; enregistrée puis relue à l'identique ; reconnue ; PDF lisible (« 54 »)", async () => {
    const r = await mathsFile([{ kind: TIMES_TABLE, at: [960, 540] }], DEFAULT_MATHS);
    expect(r.changes[0]?.ids).toHaveLength(1);
    expect(r.same).toBe(true);
    expect(TIMES_TABLE.find!(r.env)).toHaveLength(1);
    const t = r.back.element(r.back.elementIdsOfKind(r.backPage, "table")[0]!);
    expect(t?.kind === "table" ? shadeCounts(t.table) : null).toEqual({ open: 100, closed: 0 });
    expect(r.code).toBe(0);
    expect(r.pdf?.pages).toBe(1);
    expect(flat(r.pdf?.texts[0])).toContain("54");
    r.doc.undo();
    expect(r.doc.elementIds(r.page)).toHaveLength(0);
  });
});
```
Lancer `CLI` (`OH48 M11 — table 10 × 10` passe) puis `TSC cli`.

- [ ] **Étape 10 : preuves** — `W(…)` de la section, suite web complète, `TSC web`, `VOC`, `CLI`, `TSC cli` : verts.

- [ ] **Étape 11 : commit et push**

```bash
cd /home/adminjd/.cache/tmp/oh48-clone && for f in apps/web/src/engine/maths/times-table.ts apps/web/src/engine/maths/times-table.test.ts apps/web/src/engine/maths/registry.ts apps/web/src/engine/maths/kind.test.ts apps/web/src/engine/engine.test.ts apps/web/src/toolbar.ts apps/web/src/toolbar.test.ts apps/web/src/class-tools.ts apps/web/src/class-tools.test.ts apps/web/src/ui/ClassToolsSheet.test.tsx apps/web/src/profile-edit.test.ts apps/web/src/ui/icons.ts apps/web/src/ui/icons.test.ts THIRD_PARTY_NOTICES.md apps/web/src/engine/input/keys.ts apps/web/src/engine/input/keys.test.ts apps/web/src/ui/shortcuts.ts apps/web/src/ui/shortcuts.test.ts apps/web/src/ui/tool-options.ts apps/web/src/ui/tool-options.test.ts apps/web/src/ui/OptionsPanel.tsx apps/cli/src/export.test.ts; do git add "$f"; done && git commit -m "feat(oh48): times table tool (M11), X key, panel section, help, CLI export case" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" && git push 2>&1 | tail -3
```

---

<a id="tache-t3"></a>
### Tâche T3 — M11 Tout cacher / Tout montrer et clavier du Tableau (DA-4)

**Objectif.** Finir M11 : « Tout cacher » et « Tout montrer » dans la barre de l'élément (un tableau seul choisi qui a
au moins une case ombrée ouverte, ou fermée), une `SetTableLook { open }` sur tout le tableau (une étape, le cœur ne
touche que les cases ombrées, #14) ; clavier du Tableau (#15, DA-4) : Entrée sur un tableau seul choisi passe à l'outil
Tableau avec la première case ombrée active (sinon la première), saisie fermée ; saisie fermée et case active : flèches
de case en case (`step`), Espace ouvre ou referme la case active ombrée (`shade-open-toggle`, une étape) ; Espace sur une
case non ombrée : déplacement de la vue, comme aujourd'hui. Alt+O, Alt+flèches et la saisie ouverte restent inchangés.

**Fichiers.**
- Modifier : `apps/web/src/engine/tools/table.ts`, `apps/web/src/engine/tools/table.test.ts`, `apps/web/src/engine/tools/tool.ts`, `apps/web/src/engine/engine.ts`, `apps/web/src/engine/engine.test.ts`, `apps/web/src/ui/object-bar.ts`, `apps/web/src/ui/object-bar.test.ts`, `apps/web/src/ui/item-state.ts`, `apps/web/src/app/toolbar-host.ts`, `apps/web/src/app/workspace.ts`, `apps/web/src/ui/shortcuts.ts`

**Interfaces.**
- Consomme (T2) : `shadeCounts(t: TableData): { open: number; closed: number }`, `TIMES_TABLE`, `DEFAULT_MATHS` ; (T1) `composeInsert`.
- Produit : `TableTool.key?(e: KeyLike): boolean` ; `TableTool.activate?(id: string): boolean` ; `EngineState.cellsToHide?: boolean`, `EngineState.cellsToShow?: boolean` ; `Engine.tableShadeAll(open: boolean): boolean` ; `ToolbarView.cellsToHide?`, `ToolbarView.cellsToShow?` ; `SelectionAction` + `"hide-cells" | "show-cells"` ; actions de barre `hide-cells` (« Tout cacher », icône `eye-off`), `show-cells` (« Tout montrer », icône `eye`).
- Réutilise : `apps/web/src/engine/tools/table.ts:796-803` — `api.act("shade-open-toggle")` (Espace).
- Réutilise : `apps/web/src/engine/table-geom.ts:252` — `step(t: TableData, c: Cell, move: NavMove): Cell | "add-row" | null`.
- Réutilise : `apps/web/src/core/api.ts:455` — `SetTableLook { key: "open", value }` de la première à la dernière case (le cœur ne change que les cases ombrées, `table_look.rs:198-201`).
- Réutilise : `apps/web/src/ui/object-bar.ts:18-84` — `OBJECT_ACTIONS`, `SHOWN`, `PLAY` (étendus de deux actions).

**Contraintes (recopiées).**
- Dossier unique `/home/adminjd/.cache/tmp/oh48-clone`, sans worktree ; chaque commande commence par `cd /home/adminjd/.cache/tmp/oh48-clone &&`.
- TDD : test rouge d'abord.
- Preuve bornée, pas de `scripts/verifier.sh` ; `nice -n 19` ; aucun cargo.
- Commits en anglais, fichiers un par un, ligne `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, `git push` sans `--force`.
- Aucun changement de `crates/`, du Wasm, du format, de `fake-core.ts`, `wasm-core.ts`.
- Tactile d'abord ; boutons neufs de la barre de l'élément au format OG41 (`a(...)`).
- Vocabulaire interdit absent ; rien ajouté à `vocabulaire-dette.json`.
- Aucune dépendance nouvelle, aucun seuil relevé, `rb.css` inchangé.
- Tout cacher, Tout montrer, Espace sur une case : une étape chacun.
- M11 fusionnable seul à la fin de T3.
- Ne pas toucher à PR 133, PR 144.
- Rapport : une ligne `Réutilisation : …` par ligne « Réutilise : ».

**Interdits.** Changer le toucher d'une case de la Sélection (`select.ts`), `navigate` (saisie ouverte), `tableKey`
(Alt+flèches, Alt+O) ; prendre Espace quand la case n'est pas ombrée.

**Test et commande bornée.**
- `W(src/engine/tools/table.test.ts src/engine/engine.test.ts src/ui/object-bar.test.ts src/engine/tools/select.test.ts src/ui/item-state.test.ts src/app/toolbar-host.test.ts)` — au moins 8 lignes `OH48 M11`, aucune `FAIL`.
- `TSC web`, `VOC`.

**Preuve visuelle.** Aucune dans la tâche (S1 de l'essai T9).

**Critère « terminé ».** Preuves vertes ; commit poussé.

**Étapes.**

- [ ] **Étape 1 : tests rouges de l'outil Tableau** — dans `apps/web/src/engine/tools/table.test.ts`, ajouter `import type { KeyLike } from "../input/keys";` et, à la fin :
```ts
describe("OH48 M11 clavier de l'outil Tableau (#15, DA-4)", () => {
  const k = (key: string, m: Partial<KeyLike> = {}): KeyLike => ({ key, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, isComposing: false, target: null, ...m });
  const shaded = () => {
    const s = setup();
    const id = s.create(100, 200, 3, 3);
    const t = s.table(id);
    s.doc.apply({ type: "SetTableShade", id, from: { row: t.rows[1]!.id, col: t.cols[1]!.id }, to: { row: t.rows[2]!.id, col: t.cols[2]!.id }, shade: TABLE_SHADE_COLOR });
    return { s, id, t };
  };
  it("OH48 M11 activate : première case ombrée active, saisie fermée ; sans ombrage : la première case ; autre chose : faux", () => {
    const { s, id, t } = shaded();
    expect(s.tool.activate!(id)).toBe(true);
    expect(s.tool.cell()).toEqual({ id, row: t.rows[1]!.id, col: t.cols[1]!.id });
    expect(s.tool.formatState()).toBeNull();
    const plain = s.create(100, 900, 2, 2);
    expect(s.tool.activate!(plain)).toBe(true);
    expect(s.tool.cell()).toEqual({ id: plain, row: s.table(plain).rows[0]!.id, col: s.table(plain).cols[0]!.id });
    expect(s.tool.activate!("absent")).toBe(false);
  });
  it("OH48 M11 flèches de case en case, Espace ouvre la case ombrée active (une SetTableLook) ; case non ombrée : Espace non pris", () => {
    const { s, id, t } = shaded();
    s.tool.activate!(id);
    expect(s.tool.key!(k("ArrowDown"))).toBe(true);
    expect(s.tool.cell()?.row).toBe(t.rows[2]!.id);
    expect(s.tool.key!(k(" "))).toBe(true);
    expect(s.last()).toMatchObject({ type: "SetTableLook", id, look: { key: "open", value: true } });
    s.tool.key!(k("ArrowLeft"));
    expect(s.tool.key!(k("ArrowLeft"))).toBe(true);
    expect(s.tool.cell()?.col).toBe(t.cols[0]!.id);
    expect(s.tool.key!(k(" "))).toBe(false);
  });
  it("OH48 M11 clavier : saisie ouverte, flèches et Espace non pris ; avec Alt ou Maj non plus (Review Focus 4)", () => {
    const s = setup();
    s.create(100, 200, 2, 2);
    expect(s.tool.key!(k("ArrowRight"))).toBe(false);
    expect(s.tool.key!(k(" "))).toBe(false);
    const { s: s2, id } = shaded();
    s2.tool.activate!(id);
    expect(s2.tool.key!(k("ArrowDown", { altKey: true }))).toBe(false);
    expect(s2.tool.key!(k("ArrowDown", { shiftKey: true }))).toBe(false);
  });
});
```
Lancer `W(src/engine/tools/table.test.ts)` : rouge (`activate` absent).

- [ ] **Étape 2 : `tool.ts`** — dans `interface TableTool`, après `navigate(move: NavMove): boolean;` :
```ts
  /** OH48 (#15, DA-4) : saisie fermée et case active : flèches de case en case, Espace ouvre ou referme la case ombrée
   *  active ; vrai si la touche est prise (Espace sur une case non ombrée : faux, la vue se déplace). */
  key?(e: KeyLike): boolean;
  /** OH48 (#15) : la première case ombrée du tableau `id` (sinon la première) devient active, saisie fermée ; faux si
   *  `id` n'est pas un tableau. */
  activate?(id: string): boolean;
```

- [ ] **Étape 3 : `table.ts`** — ajouter `type NavMove` à l'import de `../table-geom`, et `import { inEditable, type KeyLike } from "../input/keys";` ; avant `export function createTableTool` :
```ts
/** OH48 (#15) : flèche seule → pas de case (`step`). */
const ARROW_MOVES: Readonly<Record<string, NavMove>> = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down" };
```
puis dans l'objet `api`, après la méthode `navigate(move) { … },` :
```ts
    key(e: KeyLike) {
      if (opened !== null || active === null) return false;
      if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || e.defaultPrevented === true || inEditable(e.target)) return false;
      const at = locate(active);
      if (at === null) return false;
      const move = Object.hasOwn(ARROW_MOVES, e.key) ? ARROW_MOVES[e.key]! : null;
      if (move !== null) {
        const next = step(at.table, at.cell, move);
        // Au bord : la touche est prise, la case reste (pas de défilement de la page).
        if (next !== null && next !== "add-row") setActive(refAt(at.ref.id, at.table, next.row, next.col));
        return true;
      }
      if (e.key !== " ") return false;
      const r = at.table.rows[at.cell.row];
      const c = at.table.cols[at.cell.col];
      if (r === undefined || c === undefined || cellContent(at.table, r.id, c.id).shade === null) return false;
      api.act("shade-open-toggle");
      return true;
    },
    activate(id: string) {
      const el = ctx.doc.element(id);
      if (el?.kind !== "table") return false;
      if (opened !== null) commit();
      const t = el.table;
      let first = { row: 0, col: 0 };
      search: for (let r = 0; r < t.rows.length; r++) {
        for (let c = 0; c < t.cols.length; c++) {
          if (cellContent(t, t.rows[r]!.id, t.cols[c]!.id).shade !== null) {
            first = { row: r, col: c };
            break search;
          }
        }
      }
      setActive(refAt(id, t, first.row, first.col));
      return active !== null;
    },
```
(`api` est l'objet rendu par `createTableTool` : `const api = { … }; return api;`, déjà appelé par `act` à `table.ts:802`.) Lancer `W(src/engine/tools/table.test.ts)` : vert.

- [ ] **Étape 4 : tests rouges du moteur** — à la fin de `apps/web/src/engine/engine.test.ts` (ajouter en tête, s'ils manquent : `import { shadeCounts, TIMES_TABLE } from "./maths/times-table";`, `import { composeInsert } from "./tools/compose";`, `import { cellLook } from "./table-geom";` — `DEFAULT_MATHS` vient de T1) :
```ts
describe("OH48 M11 Tout cacher et clavier du Tableau (moteur, #14, #15, DA-4)", () => {
  function tableEngine() {
    const doc = fakeCore.blank();
    const page = doc.pageIds()[0]!;
    const host: TextEditorHost & { text: string } = {
      text: "", open(s: TextEditSession) { host.text = s.initial; }, close() {}, value: () => host.text, spans: () => plainSpans(host.text), format: () => undefined, formatState: () => null,
    };
    const picker: TablePicker = { open() {}, close() {}, isOpen: () => false };
    const tools: ToolFactories = {
      pen: (ctx) => fakeTool("pen", [], ctx),
      eraser: (ctx) => fakeTool("eraser", [], ctx),
      select: (ctx) => createSelectTool(ctx),
      table: (ctx, style) => createTableTool(ctx, host, picker, style, (s) => s.length * 10),
    };
    const engine = createEngine({ doc, renderer: new FakeRenderer(), frames: new Frames(), tools });
    const env = { doc, page, opts: { ...DEFAULT_MATHS, timesTable: { n: 7 } }, measure: (s: string, z: number) => s.length * z * 0.6 };
    // insertFragment du moteur : une étape, la table posée devient la sélection (outil Sélection).
    const id = composeInsert({ doc, insert: (src) => engine.insertFragment(src, 0, 0) }, page, (add, fp, frag) => TIMES_TABLE.build(add, fp, [600, 500], env, frag))!.ids[0]!;
    const table = () => {
      const e = doc.element(id);
      if (e?.kind !== "table") throw new Error("tableau");
      return e.table;
    };
    const open = (r: number, c: number): boolean => cellLook(table(), table().rows[r]!.id, table().cols[c]!.id).open;
    return { engine, doc, id, table, open };
  }
  it("OH48 M11 moteur : un tableau ombré choisi : « Tout cacher » ferme toutes les cases ombrées en une étape ; « Tout montrer » les rouvre", () => {
    const s = tableEngine();
    expect(s.engine.state().selection).toEqual([s.id]);
    expect(s.engine.state()).toMatchObject({ cellsToHide: true, cellsToShow: false });
    expect(s.engine.tableShadeAll(false)).toBe(true);
    expect(shadeCounts(s.table())).toEqual({ open: 0, closed: 10 });
    expect(s.engine.state()).toMatchObject({ cellsToHide: false, cellsToShow: true });
    s.engine.undo();
    expect(shadeCounts(s.table())).toEqual({ open: 10, closed: 0 });
    s.engine.tableShadeAll(false);
    expect(s.engine.tableShadeAll(true)).toBe(true);
    expect(shadeCounts(s.table())).toEqual({ open: 10, closed: 0 });
  });
  it("OH48 M11 moteur : rien de choisi : ni « Tout cacher » ni « Tout montrer »", () => {
    const s = tableEngine();
    s.engine.select([]);
    expect(s.engine.state()).toMatchObject({ cellsToHide: false, cellsToShow: false });
    expect(s.engine.tableShadeAll(false)).toBe(false);
  });
  it("OH48 M11 clavier : Entrée sur le tableau choisi : outil Tableau, première case ombrée, saisie fermée ; ↓ ↓ Espace : « 21 » caché, une étape", () => {
    const s = tableEngine();
    expect(s.engine.key(key("Enter"))).toBe(true);
    expect(s.engine.state().tool).toBe("table");
    expect(s.engine.state().tableCell).toMatchObject({ row: 0, col: 1 });
    expect(s.engine.state().textFormat).toBeNull();
    s.engine.key(key("ArrowDown"));
    s.engine.key(key("ArrowDown"));
    expect(s.engine.state().tableCell).toMatchObject({ row: 2, col: 1 });
    expect(s.engine.key(key(" "))).toBe(true);
    expect(s.open(2, 1)).toBe(false);
    expect(s.open(1, 1)).toBe(true);
    s.engine.undo();
    expect(s.open(2, 1)).toBe(true);
  });
  it("OH48 M11 clavier : Espace sur une case non ombrée garde le déplacement de la vue (Review Focus 4) ; Alt+→ élargit toujours", () => {
    const s = tableEngine();
    s.engine.key(key("Enter"));
    s.engine.key(key("ArrowLeft"));
    expect(s.engine.state().tableCell).toMatchObject({ row: 0, col: 0 });
    const v = s.doc.version();
    expect(s.engine.key(key(" "))).toBe(true);
    expect(s.doc.version()).toBe(v);
    s.engine.key(key("ArrowRight"));
    const w = s.table().cols[1]!.width;
    s.engine.key(key("ArrowRight", { altKey: true }));
    expect(s.table().cols[1]!.width).toBeGreaterThan(w);
  });
});
```
Lancer `W(src/engine/engine.test.ts)` : rouge.

- [ ] **Étape 5 : `engine.ts`** —
  1. Import : `import { shadeCounts } from "./maths/times-table";`
  2. `EngineState`, après `readonly maths?: MathsOpts;` :
     ```ts
       /** OH48 (#14) : un tableau seul choisi a au moins une case ombrée ouverte (« Tout cacher ») ou fermée (« Tout montrer »). */
       readonly cellsToHide?: boolean;
       readonly cellsToShow?: boolean;
     ```
  3. Interface `Engine`, après `setMaths(o: MathsOpts): void;` :
     ```ts
       /** OH48 (#14) : ouvre (vrai) ou ferme toutes les cases ombrées du tableau seul choisi, une étape ; faux sans tableau choisi. */
       tableShadeAll(open: boolean): boolean;
     ```
  4. Après `function centerState() { … }` :
     ```ts
       /** OH48 (#14) : « Tout cacher » et « Tout montrer » d'un tableau seul choisi. */
       function cellsState(sel: readonly string[]): { cellsToHide: boolean; cellsToShow: boolean } {
         const e = sel.length === 1 ? doc.element(sel[0]!) : null;
         if (e?.kind !== "table") return { cellsToHide: false, cellsToShow: false };
         const c = shadeCounts(e.table);
         return { cellsToHide: c.open > 0, cellsToShow: c.closed > 0 };
       }
     ```
     et dans `state()`, après `...centerState(),` : `...cellsState(sel),`.
  5. Dans `key(e)`, juste après le bloc OH48 de l'outil Maths (T1) :
     ```ts
           // OH48 (#15, DA-4) : flèches et Espace de l'outil Tableau, saisie fermée, avant l'espace de déplacement.
           if (tool === "table" && tableTool.key?.(e) === true) return true;
     ```
  6. Dans le bloc `if (enterAction(e) && lineEditor === null && tool === "select" && !imageBusy) { … }`, après la ligne `if (sel.length === 1 && (enterTextEdit(sel[0]!) || editShapeText(sel[0]!))) return true;` :
     ```ts
             // OH48 (#15, DA-4) : Entrée sur un tableau seul choisi : outil Tableau, première case ombrée active, saisie fermée.
             if (sel.length === 1 && doc.element(sel[0]!)?.kind === "table") {
               const id = sel[0]!;
               engine.setTool("table");
               tableTool.activate?.(id);
               return true;
             }
     ```
  7. Dans l'objet `engine`, après `setMaths(o) { … },` :
     ```ts
         tableShadeAll(open) {
           const sel = selectTool.selection();
           const e = sel.length === 1 ? doc.element(sel[0]!) : null;
           if (e?.kind !== "table" || e.table.rows.length === 0 || e.table.cols.length === 0) return false;
           const t = e.table;
           const from = { row: t.rows[0]!.id, col: t.cols[0]!.id };
           const to = { row: t.rows[t.rows.length - 1]!.id, col: t.cols[t.cols.length - 1]!.id };
           return run({ type: "SetTableLook", id: e.id, from, to, look: { key: "open", value: open } }) !== null;
         },
     ```
  Lancer `W(src/engine/engine.test.ts src/engine/tools/table.test.ts)` : vert.

- [ ] **Étape 6 : barre de l'élément (test rouge puis code)** —
  - `apps/web/src/ui/object-bar.test.ts` : dans les deux listes attendues de `:11` et `:38`, insérer `"hide-cells", "show-cells"` juste après `"hide"` ; ajouter :
    ```ts
      it("OH48 M11 (#14) : « Tout cacher » et « Tout montrer » suivent les cases ombrées du tableau choisi ; joués par selection", () => {
        const v = { tool: "select", canUndo: false, canRedo: false, pageIndex: 0, pageCount: 1, selection: ["t"] } as ToolbarView;
        expect(objectActionShown("hide-cells", { ...v, cellsToHide: true })).toBe(true);
        expect(objectActionShown("hide-cells", { ...v, cellsToHide: false })).toBe(false);
        expect(objectActionShown("show-cells", { ...v, cellsToShow: true })).toBe(true);
        expect(objectActionShown("show-cells", { ...v, selection: [], cellsToShow: true })).toBe(false);
        const selection = vi.fn();
        const host = { selection, runAction: vi.fn(), imagePanel: vi.fn() } as unknown as Pick<ToolbarHost, "selection" | "runAction" | "imagePanel">;
        playObjectAction("hide-cells", host);
        playObjectAction("show-cells", host);
        expect(selection.mock.calls).toEqual([["hide-cells"], ["show-cells"]]);
        expect(OBJECT_ACTIONS.filter((a) => a.id === "hide-cells" || a.id === "show-cells").map((a) => [a.label, a.icon, a.more])).toEqual([["Tout cacher", "eye-off", false], ["Tout montrer", "eye", false]]);
      });
    ```
  - `apps/web/src/app/toolbar-host.ts` : `SelectionAction` reçoit `| "hide-cells" | "show-cells"`.
  - `apps/web/src/ui/item-state.ts`, dans `ToolbarView` après `readonly keepOriginal?: boolean;` :
    ```ts
      /** OH48 (#14) : un tableau seul choisi a une case ombrée ouverte (« Tout cacher ») ; fermée (« Tout montrer »). */
      readonly cellsToHide?: boolean;
      readonly cellsToShow?: boolean;
    ```
  - `apps/web/src/ui/object-bar.ts` : dans `OBJECT_ACTIONS`, après `a("hide", "Cacher", "eye-off", null),` :
    ```ts
      // OH48 (#14) : cases ombrées d'un tableau seul choisi (table de multiplication ou tout tableau ombré).
      a("hide-cells", "Tout cacher", "eye-off", null),
      a("show-cells", "Tout montrer", "eye", null),
    ```
    dans `SHOWN` : `"hide-cells": (v) => some(v) && v.cellsToHide === true,` et `"show-cells": (v) => some(v) && v.cellsToShow === true,` ; dans `PLAY` : `"hide-cells": (h) => h.selection("hide-cells"),` et `"show-cells": (h) => h.selection("show-cells"),`.
  - `apps/web/src/app/workspace.ts`, dans `selection(a)`, l'objet `actions` reçoit :
    ```ts
            "hide-cells": () => void engine.tableShadeAll(false),
            "show-cells": () => void engine.tableShadeAll(true),
    ```
  - `apps/web/src/ui/shortcuts.ts`, à la suite de la ligne `times-table` de `MATHS_GESTURES` :
    ```ts
      { id: "times-table-cell", label: "Cacher ou montrer une case", touch: "Sélection : toucher une case ombrée ; « Tout cacher » ou « Tout montrer » dans la barre de l'élément", keys: "Entrée sur le tableau choisi, flèches de case en case, Espace ; Maj+F10 pour « Tout cacher »" },
    ```

- [ ] **Étape 7 : preuves** — `W(…)` de la section, `TSC web`, `VOC` : verts.

- [ ] **Étape 8 : commit et push**

```bash
cd /home/adminjd/.cache/tmp/oh48-clone && for f in apps/web/src/engine/tools/table.ts apps/web/src/engine/tools/table.test.ts apps/web/src/engine/tools/tool.ts apps/web/src/engine/engine.ts apps/web/src/engine/engine.test.ts apps/web/src/ui/object-bar.ts apps/web/src/ui/object-bar.test.ts apps/web/src/ui/item-state.ts apps/web/src/app/toolbar-host.ts apps/web/src/app/workspace.ts apps/web/src/ui/shortcuts.ts; do git add "$f"; done && git commit -m "feat(oh48): hide or show all shaded cells, table keyboard (M11, DA-4)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" && git push 2>&1 | tail -3
```

---

<a id="tache-t4"></a>
### Tâche T4 — M8 Droite graduée : dessin, réglages, lecture par la forme, fichier, PDF

**Objectif.** Rendre la Droite graduée choisissable et posable : dessin du #17 (flèche à dents ±14 = axe et grandes
graduations, ligne à dents ±7 = petites graduations, un texte par grande graduation, groupés, une étape), réglages du
#18 et de R1 (Début, Fin, Pas, Petites graduations bornées à 120, Nombres affichés ou masqués), écriture du #19,
nombres masqués à l'opacité 0 (#20, DA-6), lecture par la forme (#21, R9 : déplacée oui, tournée non), toucher du vide
qui pose et toucher d'un élément ou de la bande d'une droite qui ne fait rien (#25), entrée de la boîte, icône
`ruler-dimension-line`, section « Droite graduée », ligne d'Aide, cas de la CLI.

**Fichiers.**
- Créer : `apps/web/src/engine/maths/number-line.ts`, `apps/web/src/engine/maths/number-line.test.ts`
- Modifier : `apps/web/src/engine/maths/registry.ts`, `apps/web/src/engine/maths/kind.test.ts`, `apps/web/src/toolbar.ts`, `apps/web/src/toolbar.test.ts`, `apps/web/src/class-tools.ts`, `apps/web/src/class-tools.test.ts`, `apps/web/src/ui/ClassToolsSheet.test.tsx`, `apps/web/src/profile-edit.test.ts`, `apps/web/src/ui/icons.ts`, `apps/web/src/ui/icons.test.ts`, `THIRD_PARTY_NOTICES.md`, `apps/web/src/ui/shortcuts.ts`, `apps/web/src/ui/tool-options.ts`, `apps/web/src/ui/tool-options.test.ts`, `apps/web/src/ui/OptionsPanel.tsx`, `apps/cli/src/export.test.ts`

**Interfaces.**
- Consomme (T1) : `MathsKind`, `MathsEnv`, `NumberLineOpts`, `DEFAULT_MATHS`, `INK`, `addCenteredText`, `unitsOf`, `viewsIn` ; `composeInsert`. (T2) : `stepper(…)`, `maths()`, `setMaths(o)` de `OptionsPanel.tsx` ; `mathsFile(kinds, opts)`, `flat(s)` de `apps/cli/src/export.test.ts`.
- Produit (`number-line.ts`, repris par T5 et T9) : `STEPS`, `LINE_MIN = -1000`, `LINE_MAX = 1000`, `MAX_INTERVALS = 40`, `MAX_MINOR = 120`, `LINE_LENGTH = 1500`, `MAJOR_TOOTH = 14`, `MINOR_TOOTH = 7`, `ARROW_TAIL = 40`, `LINE_WIDTH = 3`, `NUMBER_GAP = 20`, `POINT_BAND = 32` ; `round6(v)`, `intervals(o)`, `normalizeLine(o: NumberLineOpts): NumberLineOpts`, `minorDivisions(step)`, `minorCount(o)`, `minorAllowed(o)`, `denomOf(step): number | null`, `valueText(v, denom)`, `stepLabel(step)`, `parseValue(s)`, `interface NumberLineRead { ids; y; majors; minors; v0; perUnit; denom; numbers: readonly { id; i }[] }`, `readNumberLine(doc, ids): NumberLineRead | null`, `readNumberLines(env): NumberLineRead[]`, `valueAt(l, x)`, `nearLine(l, at)`, `stepKind`, `normalizeKind`, `build` (exportés pour T5), `NUMBER_LINE: MathsKind`.
- Réutilise : `apps/web/src/engine/repere.ts:15-19` — `coordText(v: number): string`.
- Réutilise : `apps/web/src/engine/table-geom.ts:576-580` — `frenchNumber(s: string): number | null`.
- Réutilise : `apps/web/src/core/api.ts:128-146` — `AddShape { shape: "arrow" | "line", points }`.
- Réutilise : `apps/web/src/engine/groups.ts:14-55` — par `unitsOf` (T1).
- Réutilise : `apps/web/src/class-tools.ts:20-44`, `apps/web/src/ui/tool-options.ts:12-60`, `apps/web/src/ui/OptionsPanel.tsx:349`, `apps/web/src/ui/shortcuts.ts:174-195` (étendus).
- Réutilise : `apps/cli/src/exporter.ts` — `exportPdfFile` par `main(["export", file, out])`.

**Contraintes (recopiées).**
- Dossier unique `/home/adminjd/.cache/tmp/oh48-clone`, sans worktree ; chaque commande commence par `cd /home/adminjd/.cache/tmp/oh48-clone &&`.
- TDD : test rouge d'abord.
- Preuve bornée, pas de `scripts/verifier.sh` ; `nice -n 19` ; aucun cargo.
- Commits en anglais, fichiers un par un, ligne `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, `git push` sans `--force`.
- Aucun changement de `crates/`, du Wasm, du format, de `fake-core.ts`, `wasm-core.ts` ; aucune marque : la droite se relit par ses dents et ses nombres (DA-2).
- Tactile d'abord ; contrôles neufs du panneau à 48 px (`rb-polygon-step`, `rb-polygon-choice`, `RadioChoices` segment) ; « Pas » en − valeur + (dix valeurs ne tiennent pas dans un segment de 48 px, #37).
- Vocabulaire interdit absent ; rien ajouté à `vocabulaire-dette.json`.
- Aucune dépendance nouvelle, aucun seuil relevé, `rb.css` inchangé.
- Une pose = une étape.
- M8 fusionnable seul après T5.
- Ne pas toucher à PR 133, PR 144 ; la CLI n'écrit que dans des dossiers temporaires.
- Rapport : une ligne `Réutilisation : …` par ligne « Réutilise : ».

**Concepteur-critique — patron à ne pas reprendre.** Garder la droite « reconnaissable » par une marque enregistrée
(`look.link`, un texte caché portant des réglages, un champ du cœur) : le cadrage l'exclut (DA-2 ; `Look` n'admet que des
liens `http`, `https`, `mailto`, `apps/web/src/core/look.ts:12-37` ; aucun champ libre, `crates/roomboard-core/src/element.rs:35-39`).
Chemin de référence : la lecture par la géométrie de la sélection et des groupes, `apps/web/src/engine/groups.ts:14-55`,
et la relecture d'une ligne en monde `apps/web/src/engine/tools/line-points.ts:24-26` (même calcul, `linePath` +
`applyMatrix`, sans importer `line-points.ts` pour garder le module léger pour la CLI).

**Interdits.** Point, bond, toucher d'un nombre, curseur (T5) ; dessiner la droite en traits séparés (une flèche et une
ligne seulement : moins de 50 éléments à 40 graduations) ; toucher au fond « Droite graduée » (`backgrounds/svg.ts`).

**Test et commande bornée.**
- `W(src/engine/maths/number-line.test.ts src/engine/maths/kind.test.ts src/class-tools.test.ts src/ui/ClassToolsSheet.test.tsx src/toolbar.test.ts src/profile-edit.test.ts src/ui/icons.test.ts src/ui/tool-options.test.ts src/ui/OptionsPanel.test.tsx src/ui/HelpPanel.test.tsx src/ui/shortcuts.test.ts)` — au moins 14 lignes `OH48 M8`, aucune `FAIL`.
- `CLI` : nom `OH48 M8 — droite 0 à 20` présent ; `TSC web`, `TSC cli`, `VOC`.

**Preuve visuelle.** Aucune dans la tâche (S2 de l'essai T9).

**Critère « terminé ».** Preuves vertes ; commit poussé.

**Étapes.**

- [ ] **Étape 1 : test rouge** — créer `apps/web/src/engine/maths/number-line.test.ts` :

```ts
import { describe, expect, it } from "vitest";
import type { CoreDocument, ShapeElement, TextElement } from "../../core/api";
import { fakeCore } from "../../core/fake-core";
import { applyMatrix, linePath } from "../../core/shapes";
import { composeInsert } from "../tools/compose";
import { DEFAULT_MATHS, type MathsEnv, type NumberLineOpts } from "./kind";
import { MATHS_KINDS } from "./registry";
import { LINE_LENGTH, MAX_MINOR, minorAllowed, minorCount, minorDivisions, normalizeLine, NUMBER_LINE, parseValue, readNumberLine, valueAt, valueText } from "./number-line";

const measure = (s: string, size: number): number => s.length * size * 0.6;
const line = (p: Partial<NumberLineOpts>): NumberLineOpts => normalizeLine({ ...DEFAULT_MATHS.numberLine, ...p });
function pose(p: Partial<NumberLineOpts> = {}, at: readonly [number, number] = [960, 540]) {
  const doc: CoreDocument = fakeCore.blank();
  const page = doc.pageIds()[0]!;
  const env: MathsEnv = { doc, page, opts: { ...DEFAULT_MATHS, numberLine: line(p) }, measure };
  const ch = composeInsert({ doc, insert: (src) => doc.insertFragment(src, page, 0, 0) }, page, (add, fp, frag) => NUMBER_LINE.build(add, fp, [at[0], at[1]], env, frag));
  const views = (ch?.ids ?? []).map((id) => doc.element(id));
  const arrow = views.find((v): v is ShapeElement => v?.kind === "shape" && v.shape.shape === "arrow");
  const minor = views.find((v): v is ShapeElement => v?.kind === "shape" && v.shape.shape === "line");
  const texts = views.filter((v): v is TextElement => v?.kind === "text").sort((a, b) => a.transform[4] - b.transform[4]);
  return { doc, page, env, ch, arrow, minor, texts };
}
const pts = (e: ShapeElement): [number, number][] => linePath(e.shape.w, e.shape.h, e.shape.points ?? []).map(([x, y]) => applyMatrix(e.transform, x, y));

describe("OH48 M8 droite graduée : réglages, dessin, lecture (#17 à #21, #25, R1, R9)", () => {
  it("OH48 M8 normalizeLine (#18) : défaut gardé ; 0 à 20 au pas 2 ; au plus 40 intervalles ; Fin > Début ; bornes ±1 000 ; pas de la liste", () => {
    expect(normalizeLine(DEFAULT_MATHS.numberLine)).toEqual(DEFAULT_MATHS.numberLine);
    expect(line({ end: 20, step: 2 })).toMatchObject({ start: 0, end: 20, step: 2 });
    expect(line({ end: 100 })).toMatchObject({ start: 0, end: 40 });
    expect(line({ start: 10, end: 10 })).toMatchObject({ start: 10, end: 11 });
    expect(line({ start: -2000, end: -1990 })).toMatchObject({ start: -1000, end: -999 });
    expect(line({ start: 995, end: 1100 })).toMatchObject({ start: 995, end: 1000 });
    expect(line({ step: 0.3 }).step).toBe(0.25);
    expect(line({ start: Number.NaN, end: Number.NaN })).toMatchObject({ start: 0, end: 10 });
  });
  it("OH48 M8 petites graduations : borne 120 (R1, Review Focus 3) : 0 à 12 dessinées (108), 0 à 40 refusées", () => {
    expect([0.1, 0.25, 0.5, 1, 2, 5, 10, 25, 50, 100].map(minorDivisions)).toEqual([10, 0, 5, 10, 2, 5, 10, 10, 10, 10]);
    expect(minorCount(line({}))).toBe(90);
    expect(minorCount(line({ end: 12 }))).toBe(108);
    expect(minorAllowed(line({ end: 12 }))).toBe(true);
    expect(minorAllowed(line({ end: 40 }))).toBe(false);
    expect(minorAllowed(line({ step: 0.25, end: 2 }))).toBe(false);
    const ok = pose({ end: 12, minor: true });
    expect((ok.minor!.shape.points ?? []).length / 2).toBe(4 * 108);
    expect(pose({ end: 40, minor: true }).minor).toBeUndefined();
    expect(MAX_MINOR).toBe(120);
  });
  it("OH48 M8 valueText et parseValue (#19) : virgule, vrai moins, jamais −0 ; ¼ et ½ en fractions non simplifiées", () => {
    expect([valueText(0.25, 4), valueText(0.5, 4), valueText(1, 4), valueText(-0.25, 4)]).toEqual(["1/4", "2/4", "1", "−1/4"]);
    expect([valueText(1.5, null), valueText(-2, null), valueText(-0, null), valueText(0.3, null)]).toEqual(["1,5", "−2", "0", "0,3"]);
    expect([parseValue("1/4"), parseValue("−3/4"), parseValue("1,5"), parseValue("−2")]).toEqual([0.25, -0.75, 1.5, -2]);
    expect(parseValue("A")).toBeNull();
    expect(parseValue("1/0")).toBeNull();
  });
  it("OH48 M8 dessin (#17) : flèche et onze nombres groupés, une étape ; axe de 1 500 ; pointe 40 après ; dents ±14 ; nombres de 32", () => {
    const s = pose();
    expect(s.ch?.ids).toHaveLength(12);
    expect(s.minor).toBeUndefined();
    const p = pts(s.arrow!);
    expect(p[0]![0]).toBeCloseTo(960 - LINE_LENGTH / 2, 6);
    expect(p[0]![1]).toBeCloseTo(540, 6);
    expect(p.at(-1)![0]).toBeCloseTo(960 + LINE_LENGTH / 2 + 40, 6);
    expect(p.filter((q) => Math.abs(q[1] - 526) < 1e-6)).toHaveLength(11);
    expect(p.filter((q) => Math.abs(q[1] - 554) < 1e-6)).toHaveLength(11);
    expect(s.texts.map((t) => t.text.content)).toEqual(["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10"]);
    expect(s.texts[0]!.text.size).toBe(32);
    expect(s.texts[0]!.transform[5]).toBeCloseTo(560, 6);
    expect(new Set(s.ch!.ids.map((id) => s.doc.element(id)?.group?.[0])).size).toBe(1);
    expect(s.texts.every((t) => t.look?.opacity === undefined)).toBe(true);
    s.doc.undo();
    expect(s.doc.elementIds(s.page)).toHaveLength(0);
  });
  it("OH48 M8 nombres masqués (#20, DA-6) : écrits à l'opacité 0 et relus quand même", () => {
    const s = pose({ numbers: false });
    expect(s.texts.every((t) => t.look?.opacity === 0)).toBe(true);
    const l = readNumberLine(s.doc, s.ch!.ids)!;
    expect(valueAt(l, l.majors[3]!)).toBe(3);
  });
  it("OH48 M8 lecture (#21) : grandes graduations et valeurs ; pas ¼ : « 1/4 », « 2/4 »… relues, dénominateur 4", () => {
    const s = pose({ end: 20, step: 2 });
    const l = readNumberLine(s.doc, s.ch!.ids)!;
    expect(l.majors).toHaveLength(11);
    expect(l.y).toBeCloseTo(540, 6);
    expect(valueAt(l, l.majors[2]!)).toBe(4);
    expect(l.numbers).toHaveLength(11);
    const q = pose({ start: 0, end: 1, step: 0.25 });
    expect(q.texts.map((t) => t.text.content)).toEqual(["0", "1/4", "2/4", "3/4", "1"]);
    const lq = readNumberLine(q.doc, q.ch!.ids)!;
    expect(lq.denom).toBe(4);
    expect(valueAt(lq, lq.majors[3]!)).toBe(0.75);
  });
  it("OH48 M8 lecture : déplacée, la droite se relit (Review Focus 2, #21)", () => {
    const s = pose({ end: 20, step: 2 });
    s.doc.apply({ type: "Transform", ids: [...s.ch!.ids], matrix: [1, 0, 0, 1, 100, 50] });
    const l = readNumberLine(s.doc, s.ch!.ids)!;
    expect(l.y).toBeCloseTo(590, 6);
    expect(l.majors[0]).toBeCloseTo(310, 6);
    expect(valueAt(l, l.majors[5]!)).toBe(10);
  });
  it("OH48 M8 lecture : tournée, elle n'est plus reconnue (R9, Review Focus 2)", () => {
    const s = pose();
    s.doc.apply({ type: "Rotate", ids: [...s.ch!.ids], angle: 30 });
    expect(readNumberLine(s.doc, s.ch!.ids)).toBeNull();
    expect(NUMBER_LINE.find!(s.env)).toEqual([]);
  });
  it("OH48 M8 lecture : sans deux nombres lisibles, la droite n'est pas reconnue ; find la trouve sinon", () => {
    const s = pose({ end: 2 });
    expect(NUMBER_LINE.find!(s.env)).toHaveLength(1);
    for (const t of s.texts.slice(1)) {
      s.doc.apply({ type: "SetText", page: s.page, id: t.id, x: 0, y: 0, content: "A", color: "#1e1e1e", size: t.text.size, boxWidth: t.text.boxWidth, boxHeight: t.text.boxHeight });
    }
    expect(readNumberLine(s.doc, s.ch!.ids)).toBeNull();
  });
  it("OH48 M8 #11 : − et + changent le pas dans la liste, bornés ; normalize rend le même objet s'il ne change rien ; registre", () => {
    expect(NUMBER_LINE.step(DEFAULT_MATHS, 1).numberLine.step).toBe(2);
    expect(NUMBER_LINE.step(DEFAULT_MATHS, -1).numberLine.step).toBe(0.5);
    const top = { ...DEFAULT_MATHS, numberLine: line({ step: 100, end: 1000 }) };
    expect(NUMBER_LINE.step(top, 1).numberLine.step).toBe(100);
    expect(NUMBER_LINE.normalize!(DEFAULT_MATHS)).toBe(DEFAULT_MATHS);
    expect(MATHS_KINDS["number-line"]).toBe(NUMBER_LINE);
  });
  it("OH48 M8 #25 : toucher le vide pose ; sur un élément ou dans la bande d'une droite : rien", () => {
    const s = pose();
    expect(NUMBER_LINE.tap!(s.env, [960, 900], 6)).toBeNull();
    expect(NUMBER_LINE.tap!(s.env, [500, 530], 6)).toBe("ignore");
    expect(NUMBER_LINE.tap!(s.env, [360, 580], 6)).toBe("ignore");
  });
});
```
Lancer `W(src/engine/maths/number-line.test.ts)` : rouge (module absent).

- [ ] **Étape 2 : écrire `apps/web/src/engine/maths/number-line.ts`** :

```ts
/**
 * OH48 M8 (#17 à #21, #25, DA-2, DA-6) : droite graduée. Un groupe d'éléments ordinaires : une flèche ouverte (l'axe et les
 * grandes graduations d'un seul tracé, dents de ±14, pointe 40 unités après la dernière), une ligne à dents de ±7 (les
 * petites graduations, s'il y en a), un texte par grande graduation (opacité 0 quand les nombres sont masqués : règle de
 * « Cacher »). Relue par sa forme (`readNumberLine`) : une droite déplacée se relit ; tournée ou mise à l'échelle, elle n'est
 * plus reconnue (R9) et reste un dessin ordinaire. T5 y ajoute le toucher d'un nombre, le point, le bond et le curseur.
 */
import type { CoreDocument, Matrix, ShapeElement } from "../../core/api";
import { applyMatrix, linePath, type Pt } from "../../core/shapes";
import { coordText } from "../repere";
import { frenchNumber } from "../table-geom";
import { addCenteredText, INK, unitsOf, viewsIn, type MathsEnv, type MathsKind, type NumberLineOpts } from "./kind";

/** #18 : pas proposés. */
export const STEPS: readonly number[] = Object.freeze([0.1, 0.25, 0.5, 1, 2, 5, 10, 25, 50, 100]);
export const LINE_MIN = -1000;
export const LINE_MAX = 1000;
/** #18 : 1 à 40 intervalles (2 à 41 grandes graduations, moins de 50 éléments). */
export const MAX_INTERVALS = 40;
/** R1 : `MAX_INNER_POINTS` (512, `linear.rs:23`) borne la ligne des petites graduations (4 points par dent) : 120 au plus. */
export const MAX_MINOR = 120;
/** #17 : longueur de l'axe, dents, pointe, trait, écart des nombres sous l'axe (unités de page). */
export const LINE_LENGTH = 1500;
export const MAJOR_TOOTH = 14;
export const MINOR_TOOTH = 7;
export const ARROW_TAIL = 40;
export const LINE_WIDTH = 3;
export const NUMBER_GAP = 20;
/** R3 : bande d'une droite (unités de page) : aucune pose dedans ; au-dessus de l'axe, un point (T5). */
export const POINT_BAND = 32;
const EPS = 1e-6;

/** Arrondi au millionième : les valeurs d'une droite restent exactes (0,1 × 3 = 0,3). */
export const round6 = (v: number): number => Math.round(v * 1e6) / 1e6 + 0;
export const intervals = (o: NumberLineOpts): number => Math.round((o.end - o.start) / o.step);

/** #18 : pas de la liste (le plus proche), début borné et multiple du pas, 1 à 40 intervalles, fin recalculée. */
export function normalizeLine(o: NumberLineOpts): NumberLineOpts {
  const want = Number.isFinite(o.step) ? o.step : 1;
  const step = STEPS.reduce((b, s) => (Math.abs(s - want) < Math.abs(b - want) ? s : b), 1);
  const s0 = Number.isFinite(o.start) ? o.start : 0;
  const start = round6(Math.min(LINE_MAX - step, Math.max(LINE_MIN, Math.round(s0 / step) * step)));
  const e0 = Number.isFinite(o.end) ? o.end : start + 10 * step;
  const kMax = Math.max(1, Math.floor((LINE_MAX - start) / step + EPS));
  const k = Math.min(MAX_INTERVALS, kMax, Math.max(1, Math.round((e0 - start) / step)));
  return { start, end: round6(start + k * step), step, minor: o.minor === true, numbers: o.numbers !== false };
}
const sameLine = (a: NumberLineOpts, b: NumberLineOpts): boolean =>
  a.start === b.start && a.end === b.end && a.step === b.step && a.minor === b.minor && a.numbers === b.numbers;

/** #18 : subdivisions d'un pas : pas/10, sauf 2 → /2, 5 et ½ → /5, ¼ → aucune. */
export function minorDivisions(step: number): number {
  if (step === 0.25) return 0;
  if (step === 2) return 2;
  if (step === 5 || step === 0.5) return 5;
  return 10;
}
export const minorCount = (o: NumberLineOpts): number => {
  const d = minorDivisions(o.step);
  return d === 0 ? 0 : intervals(o) * (d - 1);
};
/** R1 : l'interrupteur se grise sans subdivision ou au-delà de 120 petites graduations. */
export const minorAllowed = (o: NumberLineOpts): boolean => minorCount(o) > 0 && minorCount(o) <= MAX_MINOR;
/** #19 : dénominateur des pas ¼ et ½, sinon null. */
export const denomOf = (step: number): number | null => (step === 0.25 ? 4 : step === 0.5 ? 2 : null);

/** #19 : écriture française (`coordText` : virgule, vrai moins, jamais « −0 ») ; ¼ et ½ : fraction non simplifiée de
 *  `denom` (« 2/4 »), entière quand elle tombe juste (« 1 »). */
export function valueText(v: number, denom: number | null): string {
  if (denom !== null) {
    const num = Math.round(v * denom);
    if (Math.abs(num / denom - v) < EPS && num % denom !== 0) return `${num < 0 ? "−" : ""}${Math.abs(num)}/${denom}`;
  }
  return coordText(v);
}
/** Libellé d'un pas dans le panneau : « 0,1 », « ¼ », « ½ », « 2 »… */
export const stepLabel = (step: number): string => (step === 0.25 ? "¼" : step === 0.5 ? "½" : coordText(step));
/** #19 : relecture : « a/b » ou nombre français ; null sinon. */
export function parseValue(s: string): number | null {
  const m = /^([-−]?)(\d+)\/(\d+)$/.exec(s.trim());
  if (m !== null) {
    const d = Number(m[3]);
    return d === 0 ? null : ((m[1] === "" ? 1 : -1) * Number(m[2])) / d;
  }
  return frenchNumber(s.trim());
}

/** #17 : taille des nombres : min(32, 0,6 × écart), au moins 16. */
const numberSize = (gap: number): number => Math.max(16, Math.min(32, 0.6 * gap));

export const build: MathsKind["build"] = (add, fp, at, env) => {
  const o = normalizeLine(env.opts.numberLine);
  const k = intervals(o);
  const gap = LINE_LENGTH / k;
  const y = at[1];
  const xs = Array.from({ length: k + 1 }, (_, i) => at[0] - LINE_LENGTH / 2 + i * gap);
  const teeth: number[] = [];
  xs.forEach((x, i) => {
    if (i > 0) teeth.push(x, y);
    teeth.push(x, y - MAJOR_TOOTH, x, y + MAJOR_TOOTH, x, y);
  });
  const axis = add({ type: "AddShape", page: fp, shape: "arrow", x0: xs[0]!, y0: y, x1: xs[k]! + ARROW_TAIL, y1: y, style: { color: INK, width: LINE_WIDTH }, fill: null, points: teeth }).ids[0];
  if (axis === undefined) return null;
  const ids = [axis];
  if (o.minor && minorAllowed(o)) {
    const div = minorDivisions(o.step);
    const small: number[] = [];
    for (let i = 0; i < k; i++) {
      for (let j = 1; j < div; j++) {
        const x = xs[i]! + (j * gap) / div;
        small.push(x, y, x, y - MINOR_TOOTH, x, y + MINOR_TOOTH, x, y);
      }
    }
    const minor = add({ type: "AddShape", page: fp, shape: "line", x0: xs[0]!, y0: y, x1: xs[k]!, y1: y, style: { color: INK, width: 2 }, fill: null, points: small }).ids[0];
    if (minor !== undefined) ids.push(minor);
  }
  const size = numberSize(gap);
  const denom = denomOf(o.step);
  xs.forEach((x, i) => {
    const t = addCenteredText(add, fp, x, y + NUMBER_GAP, valueText(round6(o.start + i * o.step), denom), size, INK, env.measure, o.numbers ? 100 : 0);
    if (t !== null) ids.push(t);
  });
  add({ type: "Group", ids });
  return ids;
};

/** Une droite relue : grandes et petites graduations (x de page), axe (y), valeur affine d'un x, nombres (id, rang). */
export interface NumberLineRead {
  readonly ids: readonly string[];
  readonly y: number;
  readonly majors: readonly number[];
  readonly minors: readonly number[];
  readonly v0: number;
  readonly perUnit: number;
  readonly denom: number | null;
  readonly numbers: readonly { readonly id: string; readonly i: number }[];
}
const plainMatrix = (m: Matrix): boolean => Math.abs(m[0] - 1) < EPS && Math.abs(m[1]) < EPS && Math.abs(m[2]) < EPS && Math.abs(m[3] - 1) < EPS;
/** Sommets hauts des dents de `tooth` d'une ligne ou flèche sans rotation ni échelle (x de page), et l'y de l'axe. */
function teethOf(e: ShapeElement, tooth: number): { readonly y: number; readonly xs: number[] } | null {
  if (!plainMatrix(e.transform)) return null;
  const p = linePath(e.shape.w, e.shape.h, e.shape.points ?? []).map(([x, y]) => applyMatrix(e.transform, x, y));
  const y = p[0]?.[1];
  if (y === undefined) return null;
  const xs: number[] = [];
  for (let i = 0; i + 1 < p.length; i++) {
    const a = p[i]!;
    const b = p[i + 1]!;
    if (Math.abs(a[0] - b[0]) < 0.5 && Math.abs(a[1] - (y - tooth)) < 0.5 && Math.abs(b[1] - (y + tooth)) < 0.5) xs.push(a[0]);
  }
  return xs.length === 0 ? null : { y, xs };
}

/** DA-2, #21 : la droite de l'unité `ids` (une flèche à dents ±14, au moins deux nombres lisibles), ou null. */
export function readNumberLine(doc: Pick<CoreDocument, "element">, ids: readonly string[]): NumberLineRead | null {
  const views = viewsIn(doc, ids);
  let axis: { readonly y: number; readonly xs: number[] } | null = null;
  let minors: number[] = [];
  for (const v of views) {
    if (v.kind !== "shape" || v.shape.polygon === true) continue;
    if (v.shape.shape === "arrow" && axis === null) axis = teethOf(v, MAJOR_TOOTH);
    else if (v.shape.shape === "line") minors = teethOf(v, MINOR_TOOTH)?.xs ?? minors;
  }
  if (axis === null || axis.xs.length < 2) return null;
  const xs = axis.xs;
  const gap = (xs[xs.length - 1]! - xs[0]!) / (xs.length - 1);
  const read: { readonly id: string; readonly i: number; readonly v: number }[] = [];
  let denom: number | null = null;
  for (const v of views) {
    if (v.kind !== "text" || !plainMatrix(v.transform)) continue;
    const cx = v.transform[4] + v.text.boxWidth / 2;
    const i = Math.round((cx - xs[0]!) / gap);
    if (i < 0 || i >= xs.length || Math.abs(xs[i]! - cx) > gap / 2) continue;
    const value = parseValue(v.text.content);
    if (value === null) continue;
    const slash = v.text.content.indexOf("/");
    if (slash >= 0) denom = Number(v.text.content.slice(slash + 1));
    read.push({ id: v.id, i, v: value });
  }
  if (read.length < 2) return null;
  const a = read.reduce((m, n) => (n.i < m.i ? n : m));
  const b = read.reduce((m, n) => (n.i > m.i ? n : m));
  if (a.i === b.i) return null;
  const perUnit = (b.v - a.v) / (xs[b.i]! - xs[a.i]!);
  return { ids, y: axis.y, majors: xs, minors, v0: a.v - perUnit * xs[a.i]!, perUnit, denom, numbers: read.map(({ id, i }) => ({ id, i })) };
}
export const readNumberLines = (env: Pick<MathsEnv, "doc" | "page">): NumberLineRead[] =>
  unitsOf(env.doc, env.page).flatMap((u) => {
    const l = readNumberLine(env.doc, u);
    return l === null ? [] : [l];
  });
/** Valeur d'un x de page sur la droite `l`. */
export const valueAt = (l: NumberLineRead, x: number): number => round6(l.v0 + l.perUnit * x);
/** R3 : `at` dans la bande de `l` (±`POINT_BAND` autour de l'axe), entre ses bouts (à `POINT_BAND` près). */
export function nearLine(l: NumberLineRead, at: Pt): boolean {
  const a = l.majors[0]!;
  const b = l.majors[l.majors.length - 1]!;
  return at[0] >= a - POINT_BAND && at[0] <= b + POINT_BAND && Math.abs(at[1] - l.y) <= POINT_BAND;
}

/** #11 : − et + : le pas suivant de la liste (le nombre d'intervalles reste borné). */
export const stepKind: MathsKind["step"] = (o, d) => {
  const i = STEPS.indexOf(o.numberLine.step);
  const s = STEPS[Math.min(STEPS.length - 1, Math.max(0, (i < 0 ? STEPS.indexOf(1) : i) + d))]!;
  return { ...o, numberLine: normalizeLine({ ...o.numberLine, step: s }) };
};
export const normalizeKind: NonNullable<MathsKind["normalize"]> = (o) => {
  const l = normalizeLine(o.numberLine);
  return sameLine(l, o.numberLine) ? o : { ...o, numberLine: l };
};

export const NUMBER_LINE: MathsKind = {
  id: "number-line",
  selectAfterTap: false,
  step: stepKind,
  normalize: normalizeKind,
  build,
  // #25 : le vide pose ; un élément ou la bande d'une droite : rien (T5 y joue le nombre et le point).
  tap: (env, at, tol) => (env.doc.hitTest(env.page, at[0], at[1], tol) !== null || readNumberLines(env).some((l) => nearLine(l, at)) ? "ignore" : null),
  find: (env) => readNumberLines(env).map((l) => l.ids),
};
```
Lancer `W(src/engine/maths/number-line.test.ts)` : rouge seulement sur « registre » (ligne absente).

- [ ] **Étape 3 : registre** — `registry.ts` : `import { NUMBER_LINE } from "./number-line";` et `Object.freeze({ "times-table": TIMES_TABLE, "number-line": NUMBER_LINE })` ; `kind.test.ts` : `toEqual(["times-table", "number-line"])`. `W(src/engine/maths/number-line.test.ts src/engine/maths/kind.test.ts)` : vert.

- [ ] **Étape 4 : registre de l'outil, icône, Aide** —
  - `toolbar.ts`, après la ligne `"times-table"` : `"number-line": { label: "Droite graduée", choice: "number-line" },`
  - `class-tools.ts`, après `{ item: tool("times-table"), tab: "maths" },` : `{ item: tool("number-line"), tab: "maths" },`
  - `ui/icons.ts`, après `"grid-3x3": …` :
    ```ts
      "ruler-dimension-line": [["path", { d: "M10 15v-3" }], ["path", { d: "M14 15v-3" }], ["path", { d: "M18 15v-3" }], ["path", { d: "M2 8V4" }], ["path", { d: "M22 6H2" }], ["path", { d: "M22 8V4" }], ["path", { d: "M6 15v-3" }], ["rect", { x: "2", y: "12", width: "20", height: "8", rx: "2" }]],
    ```
    et `TOOL_ICONS` : `"number-line": "ruler-dimension-line", // OH48 (#1)`.
  - `THIRD_PARTY_NOTICES.md`, après la ligne de la Table de multiplication : `- Droite graduée (OH48) : \`ruler-dimension-line\`, lue au même commit \`7981a0798a\` par \`gh api\`, recopiée telle quelle.`
  - `ui/shortcuts.ts`, `MATHS_GESTURES`, après la ligne `times-table-cell` :
    ```ts
      { id: "number-line", label: "Droite graduée", touch: "Onglet Maths, « Droite graduée », puis toucher une partie vide de la page ; Début, Fin, Pas, Petites graduations (120 au plus) et Nombres dans le panneau de l'outil", keys: "Entrée pose au centre de la vue ; − et + changent le pas" },
    ```

- [ ] **Étape 5 : panneau** —
  - `ui/tool-options.ts` : `OptionKey` reçoit `"numberLine"` (après `"timesTable"`) ; `OPTION_ORDER` : `"timesTable", "numberLine",` ; `OPEN_BY_DEFAULT` et `DRAW` reçoivent `"numberLine"` / `"number-line"` ; `BY_TOOL` : `"number-line": ["numberLine"],` ; à la fin :
    ```ts
    /** OH48 (#18) : nombres de la droite affichés ou masqués (opacité 0, DA-6). */
    export const NUMBER_CHOICES: readonly RadioOption<"shown" | "hidden">[] = [
      { value: "shown", label: "Affichés" },
      { value: "hidden", label: "Masqués" },
    ];
    ```
  - `ui/OptionsPanel.tsx` : importer `import { intervals, LINE_MAX, LINE_MIN, MAX_INTERVALS, minorAllowed, STEPS, stepLabel, valueText } from "../engine/maths/number-line";` et `type NumberLineOpts` depuis `../engine/maths/kind` ; ajouter `NUMBER_CHOICES` à l'import de `./tool-options` ; `LABEL` : `numberLine: "Droite graduée",` ; dans `bodies`, après `timesTable` :
    ```tsx
        numberLine: () => {
          const l = (): NumberLineOpts => maths().numberLine;
          const put = (p: Partial<NumberLineOpts>): void => setMaths({ ...maths(), numberLine: { ...l(), ...p } });
          const at = (): number => STEPS.indexOf(l().step);
          return (
            <div class="rb-polygon">
              <span class="rb-polygon-shape">Début</span>
              {stepper("numberLine.start", "Début", () => valueText(l().start, null), () => l().start - l().step >= LINE_MIN, () => l().start + l().step < LINE_MAX, (d) => put({ start: l().start + d * l().step }))}
              <span class="rb-polygon-shape">Fin</span>
              {stepper("numberLine.end", "Fin", () => valueText(l().end, null), () => intervals(l()) > 1, () => intervals(l()) < MAX_INTERVALS && l().end + l().step <= LINE_MAX, (d) => put({ end: l().end + d * l().step }))}
              <span class="rb-polygon-shape">Pas</span>
              {stepper("numberLine.step", "Pas", () => stepLabel(l().step), () => at() > 0, () => at() < STEPS.length - 1, (d) => put({ step: STEPS[at() + d]! }))}
              <button type="button" class="rb-polygon-choice" data-option-value="minor" aria-pressed={l().minor && minorAllowed(l())} disabled={!minorAllowed(l())}
                onPointerDown={keep} onMouseDown={keep} onClick={() => put({ minor: !l().minor })}>Petites graduations</button>
              <RadioChoices keepFocus name="numberLineNumbers" label="Nombres" look="segment" options={NUMBER_CHOICES} valueAttr="data-option-value"
                value={l().numbers ? "shown" : "hidden"} choose={(v) => put({ numbers: v === "shown" })} />
            </div>
          );
        },
    ```

- [ ] **Étape 6 : tests des énumérations** —
  - `class-tools.test.ts` : la liste de `items("maths")` se termine par `["times-table", "Table de multiplication"], ["number-line", "Droite graduée"]]`.
  - `ClassToolsSheet.test.tsx` : `[…, "times-table", "number-line"]` et `[…, "Table de multiplication", "Droite graduée"]`.
  - `toolbar.test.ts:185` : `"number-line"` entre `"line"` et `"pen"`.
  - `profile-edit.test.ts:94`, `:101`, `:103` : `"number-line"` juste après `"times-table"`.
  - `icons.test.ts` : `185` → `186` ; `17` → `18` ; `OH48_ICONS` reçoit `"ruler-dimension-line"` ; ajouter :
    ```ts
      it("OH48 : ruler-dimension-line recopiée de Lucide (7981a0798a), nommée dans la notice ; Droite graduée", () => {
        expect(TOOL_ICONS["number-line" as keyof typeof TOOL_ICONS]).toBe("ruler-dimension-line");
        expect(ICONS["ruler-dimension-line"]).toHaveLength(8);
        expect(NOTICE).toContain("`ruler-dimension-line`");
      });
    ```
  - `tool-options.test.ts:164` : `"numberLine"` entre `"model3d"` et `"polygonSides"` ; ajouter :
    ```ts
      it("OH48 M8 (#7) : l'outil Droite graduée montre sa seule section, ouverte, juste après la Table", () => {
        expect(sectionsFor("number-line", [], false)).toEqual(["numberLine"]);
        expect(OPTION_ORDER.indexOf("numberLine")).toBe(OPTION_ORDER.indexOf("timesTable") + 1);
        expect(OPEN_BY_DEFAULT.has("numberLine")).toBe(true);
      });
    ```

- [ ] **Étape 7 : cas de la CLI** — `apps/cli/src/export.test.ts` : importer `import { NUMBER_LINE, readNumberLines, valueAt } from "../../web/src/engine/maths/number-line";` et, dans le bloc `describeWasm("OH48 — nombres : …")` :
```ts
  it("OH48 M8 — droite 0 à 20 au pas 2, petites graduations : une étape ; relue à l'identique ; reconnue (10 au rang 5) ; PDF lisible (« 20 »)", async () => {
    const opts = { ...DEFAULT_MATHS, numberLine: { start: 0, end: 20, step: 2, minor: true, numbers: true } };
    const r = await mathsFile([{ kind: NUMBER_LINE, at: [960, 540] }], opts);
    expect(r.changes[0]?.ids).toHaveLength(13);
    expect(r.same).toBe(true);
    const lines = readNumberLines(r.env);
    expect(lines).toHaveLength(1);
    expect(valueAt(lines[0]!, lines[0]!.majors[5]!)).toBe(10);
    expect(r.code).toBe(0);
    expect(r.pdf?.pages).toBe(1);
    expect(flat(r.pdf?.texts[0])).toContain("20");
    r.doc.undo();
    expect(r.doc.elementIds(r.page)).toHaveLength(0);
  });
```

- [ ] **Étape 8 : preuves** — `W(…)` de la section, `CLI`, `TSC web`, `TSC cli`, `VOC` : verts.

- [ ] **Étape 9 : commit et push**

```bash
cd /home/adminjd/.cache/tmp/oh48-clone && for f in apps/web/src/engine/maths/number-line.ts apps/web/src/engine/maths/number-line.test.ts apps/web/src/engine/maths/registry.ts apps/web/src/engine/maths/kind.test.ts apps/web/src/toolbar.ts apps/web/src/toolbar.test.ts apps/web/src/class-tools.ts apps/web/src/class-tools.test.ts apps/web/src/ui/ClassToolsSheet.test.tsx apps/web/src/profile-edit.test.ts apps/web/src/ui/icons.ts apps/web/src/ui/icons.test.ts THIRD_PARTY_NOTICES.md apps/web/src/ui/shortcuts.ts apps/web/src/ui/tool-options.ts apps/web/src/ui/tool-options.test.ts apps/web/src/ui/OptionsPanel.tsx apps/cli/src/export.test.ts; do git add "$f"; done && git commit -m "feat(oh48): number line tool (M8): drawing, settings, shape reading, CLI export case" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" && git push 2>&1 | tail -3
```

---

<a id="tache-t5"></a>
### Tâche T5 — M8 gestes : nombre montré, point, bond, curseur et B au clavier

**Objectif.** Rendre la Droite graduée jouable après la pose, au doigt puis au clavier, dans l'ordre R3 des touchers :
1) un nombre sous le doigt (boîte du texte, opacité 0 comprise) se montre ou se cache (`SetStyle { opacity }`, une
étape, #20) ; 2) dans la bande au-dessus de l'axe (32 unités), un point nommé sur la graduation la plus proche (disque de
20, rouge `#e03131`, nom au-dessus, groupe à part, une étape, #22) ; 3) un glisser d'une graduation à une autre trace un
bond (flèche courbe au-dessus, `roundness: "round"`, hauteur min(0,4 × écart, 160), « +6 » ou « −2 », groupés, une étape,
aperçu pendant le glisser, #23) ; 4) le vide pose. Clavier (#24, R7) : ← → montrent le curseur sur la première grande
graduation puis vont de l'une à l'autre ; Entrée pose un point ; B marque le départ, B encore trace le bond ; Échap.

**Fichiers.**
- Modifier : `apps/web/src/engine/maths/number-line.ts`, `apps/web/src/engine/maths/number-line.test.ts`, `apps/web/src/ui/shortcuts.ts`

**Interfaces.**
- Consomme (T4) : `NumberLineRead`, `readNumberLine`, `readNumberLines`, `valueAt`, `valueText`, `nearLine`, `round6`, `build`, `stepKind`, `normalizeKind`, `POINT_BAND`, `LINE_WIDTH` ; (T1) `MathsWrite`, `addCenteredText`, `lineHeight`, `INK`, `createMathsTool` (curseur, B, Échap, aperçu déjà tenus par l'outil).
- Produit : `POINT_DISC = 20`, `POINT_COLOR = "#e03131"`, `POINT_NAME_SIZE = 28`, `BOND_LIFT = 16`, `BOND_MAX = 160`, `BOND_SIZE = 28`, `bondLabel(d: number, denom: number | null): string` ; `NUMBER_LINE` complété de `tap` (R3), `stops`, `act`, `bond`, `preview`.
- Réutilise : `apps/web/src/engine/repere.ts:29-41` — `nextPointName(texts: readonly string[]): string`.
- Réutilise : `apps/web/src/engine/engine.ts:1954-1957` — la commande `SetStyle { ids, patch: { opacity: 0 | 100 } }` de « Cacher ».
- Réutilise : `apps/web/src/core/shapes.ts:52-60` — flèche à point intérieur et `look: { roundness: "round" }`.
- Réutilise : `apps/web/src/engine/tools/point.ts:68-100` (`place`) — écart voulu (cadrage, module à réutiliser « pas net ») : autre place du nom (au-dessus, centré), autre taille, sans coordonnées du repère ; le point s'écrit ici, dans `pointWrite`.

**Contraintes (recopiées).**
- Dossier unique `/home/adminjd/.cache/tmp/oh48-clone`, sans worktree ; chaque commande commence par `cd /home/adminjd/.cache/tmp/oh48-clone &&`.
- TDD : test rouge d'abord.
- Preuve bornée, pas de `scripts/verifier.sh` ; `nice -n 19` ; aucun cargo.
- Commits en anglais, fichiers un par un, ligne `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, `git push` sans `--force`.
- Aucun changement de `crates/`, du Wasm, du format ; aucune marque : points et bonds sont des groupes ordinaires, à part de la droite (H1-10).
- Tactile d'abord, clavier ensuite ; B seulement quand le curseur est montré (#10).
- Vocabulaire interdit absent ; rien ajouté à `vocabulaire-dette.json`.
- Aucune dépendance nouvelle, aucun seuil relevé.
- Nombre montré, point, bond : une étape chacun.
- M8 fusionnable seul à la fin de T5.
- Rapport : une ligne `Réutilisation : …` par ligne « Réutilise : ».

**Interdits.** Toucher `point.ts`, `maths.ts` (le curseur, B et l'aperçu y sont déjà) ; une bande sous l'axe qui pose un point.

**Test et commande bornée.**
- `W(src/engine/maths/number-line.test.ts src/engine/tools/maths.test.ts src/engine/repere.test.ts)` — au moins 10 lignes `OH48 M8 gestes`, aucune `FAIL`.
- `TSC web`, `VOC`.

**Preuve visuelle.** Aucune dans la tâche (S2 de l'essai T9).

**Critère « terminé ».** Preuves vertes ; commit poussé.

**Étapes.**

- [ ] **Étape 1 : tests rouges** — dans `number-line.test.ts`, ajouter aux imports : `Change` à l'import de types de `../../core/api` ; `import type { Pt } from "../../core/shapes";` ; `import type { KeyLike } from "../input/keys";` ; `import type { InputSample } from "../input/sampler";` ; `import { createMathsTool } from "../tools/maths";` ; `import type { ToolContext } from "../tools/tool";` ; `centerOf` à l'import de `./kind` ; `readNumberLines` et `bondLabel` à l'import de `./number-line`. Puis ajouter à la fin du fichier :
```ts
function toolOn(p: Partial<NumberLineOpts>) {
  const doc: CoreDocument = fakeCore.blank();
  const page = doc.pageIds()[0]!;
  const opts = { ...DEFAULT_MATHS, numberLine: line(p) };
  const ctx: ToolContext = {
    doc, page: () => page, camera: () => ({ zoom: 1, tx: 0, ty: 0 }), run: (c) => doc.apply(c),
    runAll: (cmds) => { let last: Change | null = null; for (const c of cmds) last = doc.apply(c); return last; },
    insert: (src) => doc.insertFragment(src, page, 0, 0), pointerType: () => "touch", selectPosed: () => undefined, viewCenter: () => [960, 540],
  };
  const tool = createMathsTool(ctx, () => "number-line", () => opts, measure);
  let t = 0;
  const sample = (x: number, y: number): InputSample => ({ x, y, pressure: 0.5, tiltX: 0, tiltY: 0, t: (t += 16) });
  const tap = (x: number, y: number): void => { tool.begin(1, [sample(x, y)]); tool.close(1, "end"); };
  const drag = (a: Pt, b: Pt): void => {
    tool.begin(1, [sample(a[0], a[1])]);
    for (let i = 1; i <= 8; i++) tool.extend(1, [sample(a[0] + ((b[0] - a[0]) * i) / 8, a[1] + ((b[1] - a[1]) * i) / 8)], []);
    tool.close(1, "end");
  };
  const all = () => doc.elementIds(page).map((id) => doc.element(id));
  const named = (s: string): TextElement[] => all().filter((e): e is TextElement => e?.kind === "text" && e.text.content === s);
  const k = (key: string): KeyLike => ({ key, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, isComposing: false, target: null });
  const env: MathsEnv = { doc, page, opts, measure };
  return { doc, page, tool, tap, drag, all, named, k, env, sample };
}
const bonds = (all: () => (ReturnType<CoreDocument["element"]>)[]): ShapeElement[] =>
  all().filter((e): e is ShapeElement => e?.kind === "shape" && e.shape.shape === "arrow" && (e.shape.points?.length ?? 0) === 2);

describe("OH48 M8 gestes de la droite graduée (#20, #22 à #24, R3, R7)", () => {
  it("OH48 M8 gestes : toucher un nombre masqué le montre, encore : le cache ; une étape chacun", () => {
    const s = toolOn({ end: 20, step: 2, minor: true, numbers: false });
    s.tap(960, 200);
    const l = readNumberLines(s.env)[0]!;
    expect(s.named("4")[0]!.look?.opacity).toBe(0);
    s.tap(l.majors[2]!, l.y + 40);
    expect(s.named("4")[0]!.look?.opacity).toBeUndefined();
    s.tap(l.majors[2]!, l.y + 40);
    expect(s.named("4")[0]!.look?.opacity).toBe(0);
    s.doc.undo();
    expect(s.named("4")[0]!.look?.opacity).toBeUndefined();
  });
  it("OH48 M8 gestes : juste au-dessus de l'axe : point « A » sur la graduation la plus proche, rouge, nom au-dessus, groupe à part ; « B » ensuite", () => {
    const s = toolOn({ end: 20, step: 2 });
    s.tap(960, 200);
    const l = readNumberLines(s.env)[0]!;
    s.tap(l.majors[2]! + 20, l.y - 16);
    const a = s.named("A")[0]!;
    const disc = s.all().find((e): e is ShapeElement => e?.kind === "shape" && e.shape.shape === "ellipse")!;
    expect(disc.shape.fill).toBe("#e03131");
    expect(centerOf(s.doc, [disc.id])![0]).toBeCloseTo(l.majors[2]!, 0);
    expect(centerOf(s.doc, [disc.id])![1]).toBeCloseTo(l.y, 0);
    expect(a.transform[5] + a.text.boxHeight).toBeLessThan(l.y);
    expect(disc.group?.[0]).toBe(a.group?.[0]);
    expect(disc.group?.[0]).not.toBe(s.doc.element(l.ids[0]!)?.group?.[0]);
    s.tap(l.majors[2]!, l.y - 10);
    expect(s.named("B")).toHaveLength(1);
    s.doc.undo();
    s.doc.undo();
    expect(s.named("A")).toHaveLength(0);
  });
  it("OH48 M8 gestes : sous l'axe entre deux nombres : rien (bande, R3)", () => {
    const s = toolOn({ end: 20, step: 2 });
    s.tap(960, 200);
    const l = readNumberLines(s.env)[0]!;
    const n = s.all().length;
    s.tap(l.majors[2]! + 75, l.y + 10);
    expect(s.all()).toHaveLength(n);
  });
  it("OH48 M8 gestes : glisser de 4 à 10 : bond « +6 », flèche courbe au-dessus, une étape ; de 10 à 4 : « −6 »", () => {
    const s = toolOn({ end: 20, step: 2 });
    s.tap(960, 200);
    const l = readNumberLines(s.env)[0]!;
    s.drag([l.majors[2]!, l.y], [l.majors[5]! + 10, l.y + 5]);
    expect(s.named("+6")).toHaveLength(1);
    const bond = bonds(s.all)[0]!;
    expect(bond.look?.roundness).toBe("round");
    const bp = pts(bond);
    expect(bp[0]![0]).toBeCloseTo(l.majors[2]!, 6);
    expect(bp[2]![0]).toBeCloseTo(l.majors[5]!, 6);
    expect(bp[1]![1]).toBeCloseTo(l.y - 16 - 160, 6);
    expect(bond.group?.[0]).toBe(s.named("+6")[0]!.group?.[0]);
    s.drag([l.majors[5]!, l.y], [l.majors[2]!, l.y]);
    expect(s.named("−6")).toHaveLength(1);
    s.doc.undo();
    expect(s.named("−6")).toHaveLength(0);
  });
  it("OH48 M8 gestes : départ hors d'une droite, ou même graduation : rien", () => {
    const s = toolOn({ end: 20, step: 2 });
    s.tap(960, 200);
    const l = readNumberLines(s.env)[0]!;
    const n = s.all().length;
    s.drag([100, 900], [400, 900]);
    s.drag([l.majors[2]!, l.y], [l.majors[2]! + 20, l.y]);
    expect(s.all()).toHaveLength(n);
  });
  it("OH48 M8 gestes : aperçu du bond pendant le glisser (flèche ronde) ; abandonné : rien d'écrit", () => {
    const s = toolOn({ end: 20, step: 2 });
    s.tap(960, 200);
    const l = readNumberLines(s.env)[0]!;
    s.tool.begin(1, [s.sample(l.majors[2]!, l.y)]);
    s.tool.extend(1, [s.sample(l.majors[5]!, l.y)], []);
    const p = s.tool.live().overlay?.shapes[0];
    expect(p?.shape).toBe("arrow");
    expect(p?.look?.roundness).toBe("round");
    s.tool.close(1, "cancel");
    expect(s.named("+6")).toHaveLength(0);
  });
  it("OH48 M8 gestes : clavier (#24, R7) : → montre le curseur sur la première graduation ; → → Entrée : point sur 4 ; B, → → →, B : « +6 » ; Échap", () => {
    const s = toolOn({ end: 20, step: 2 });
    s.tool.key(s.k("Enter"));
    const l = readNumberLines(s.env)[0]!;
    expect(s.tool.key(s.k("ArrowRight"))).toBe(true);
    expect(s.tool.live().overlay?.trace?.ring).toMatchObject({ x: l.majors[0], y: l.y });
    s.tool.key(s.k("ArrowRight"));
    s.tool.key(s.k("ArrowRight"));
    s.tool.key(s.k("Enter"));
    const a = s.named("A")[0]!;
    expect(a.transform[4] + a.text.boxWidth / 2).toBeCloseTo(l.majors[2]!, 6);
    s.tool.key(s.k("b"));
    for (let i = 0; i < 3; i++) s.tool.key(s.k("ArrowRight"));
    expect(s.tool.live().overlay?.shapes).toHaveLength(1);
    s.tool.key(s.k("b"));
    expect(s.named("+6")).toHaveLength(1);
    expect(s.tool.key(s.k("Escape"))).toBe(true);
    expect(s.tool.key(s.k("Escape"))).toBe(false);
  });
  it("OH48 M8 gestes : bond après déplacement de la droite, relue par sa forme (Review Focus 2)", () => {
    const s = toolOn({ end: 20, step: 2 });
    s.tap(960, 200);
    s.doc.apply({ type: "Transform", ids: [...readNumberLines(s.env)[0]!.ids], matrix: [1, 0, 0, 1, 37, 120] });
    const l = readNumberLines(s.env)[0]!;
    s.drag([l.majors[1]!, l.y], [l.majors[4]!, l.y]);
    expect(s.named("+6")).toHaveLength(1);
  });
  it("OH48 M8 gestes : arrêts : grandes graduations seulement (R7), valeurs ; act hors bornes : null ; bondLabel", () => {
    const s = toolOn({ end: 20, step: 2, minor: true });
    s.tap(960, 200);
    const l = readNumberLines(s.env)[0]!;
    const st = NUMBER_LINE.stops!(s.env, l.ids);
    expect(st).toHaveLength(11);
    expect(st[5]!.value).toBe(10);
    expect(NUMBER_LINE.act!(s.env, l.ids, 40)).toBeNull();
    expect([bondLabel(6, null), bondLabel(-2, null), bondLabel(0.75, 4)]).toEqual(["+6", "−2", "+3/4"]);
  });
});
```
Lancer `W(src/engine/maths/number-line.test.ts)` : rouge (`bondLabel` absent, gestes inactifs).

- [ ] **Étape 2 : code** — dans `number-line.ts`, compléter les imports :
```ts
import { coordText, nextPointName } from "../repere";
import type { ShapePreview } from "../render/overlay";
import { addCenteredText, INK, lineHeight, unitsOf, viewsIn, type MathsEnv, type MathsKind, type MathsWrite, type NumberLineOpts } from "./kind";
```
ajouter avant `export const NUMBER_LINE` :
```ts
/** #22 : point d'une droite : disque de 20, rouge, nom de 28 au-dessus. */
export const POINT_DISC = 20;
export const POINT_COLOR = "#e03131";
export const POINT_NAME_SIZE = 28;
/** #23 : bond : bouts 16 au-dessus de l'axe, sommet min(0,4 × écart, 160) plus haut, étiquette de 28 au-dessus. */
export const BOND_LIFT = 16;
export const BOND_MAX = 160;
export const BOND_SIZE = 28;
const BOND_STYLE = { color: INK, width: LINE_WIDTH };

const ticksOf = (l: NumberLineRead): number[] => [...l.majors, ...l.minors].sort((a, b) => a - b);
const nearest = (xs: readonly number[], x: number): number => xs.reduce((b, v) => (Math.abs(v - x) < Math.abs(b - x) ? v : b), xs[0]!);
/** R3 (1) : le nombre d'une droite sous `at` (boîte du texte, opacité 0 comprise). */
function numberAt(env: MathsEnv, lines: readonly NumberLineRead[], at: Pt): { readonly id: string; readonly hidden: boolean } | null {
  for (const l of lines) {
    for (const n of l.numbers) {
      const b = env.doc.bounds([n.id]);
      if (b === null || at[0] < b.x0 || at[0] > b.x1 || at[1] < b.y0 || at[1] > b.y1) continue;
      return { id: n.id, hidden: (env.doc.element(n.id)?.look?.opacity ?? 100) === 0 };
    }
  }
  return null;
}
/** R3 (2) : droite dont la bande au-dessus de l'axe contient `at`, entre ses bouts. */
const lineAbove = (lines: readonly NumberLineRead[], at: Pt): NumberLineRead | null =>
  lines.find((l) => at[0] >= l.majors[0]! - 0.5 && at[0] <= l.majors[l.majors.length - 1]! + 0.5 && at[1] <= l.y + 0.5 && at[1] >= l.y - POINT_BAND) ?? null;

/** #22 : point nommé (« A », « B »… d'après les textes de la page) en (x, y) : disque et nom groupés, à part de la droite. */
function pointWrite(env: MathsEnv, x: number, y: number): MathsWrite {
  const names = env.doc.elementIdsOfKind(env.page, "text").flatMap((id) => {
    const e = env.doc.element(id);
    return e?.kind === "text" ? [e.text.content] : [];
  });
  const name = nextPointName(names);
  return {
    compose: (add, fp) => {
      const r = POINT_DISC / 2;
      const disc = add({ type: "AddShape", page: fp, shape: "ellipse", x0: x - r, y0: y - r, x1: x + r, y1: y + r, style: { color: POINT_COLOR, width: 1 }, fill: POINT_COLOR }).ids[0];
      const text = addCenteredText(add, fp, x, y - r - 6 - lineHeight(POINT_NAME_SIZE), name, POINT_NAME_SIZE, POINT_COLOR, env.measure);
      if (disc === undefined || text === null) return null;
      add({ type: "Group", ids: [disc, text] });
      return [disc, text];
    },
  };
}

interface Bond { readonly line: NumberLineRead; readonly xa: number; readonly xb: number }
/** #23 : départ dans la bande d'une droite (graduation la plus proche, grande ou petite), arrivée ramenée à la graduation
 *  la plus proche de la même droite ; null : départ hors d'une droite, ou même graduation. */
function bondOf(env: MathsEnv, from: Pt, to: Pt): Bond | null {
  const line = readNumberLines(env).find((l) => nearLine(l, from)) ?? null;
  if (line === null) return null;
  const ticks = ticksOf(line);
  const xa = nearest(ticks, from[0]);
  const xb = nearest(ticks, to[0]);
  return Math.abs(xb - xa) < 0.5 ? null : { line, xa, xb };
}
const bondShape = (b: Bond): { readonly y: number; readonly mid: Pt } => {
  const y = b.line.y - BOND_LIFT;
  return { y, mid: [(b.xa + b.xb) / 2, y - Math.min(0.4 * Math.abs(b.xb - b.xa), BOND_MAX)] };
};
/** #23 : « +6 » ou « −2 », écriture du #19. */
export const bondLabel = (d: number, denom: number | null): string => (d > 0 ? `+${valueText(d, denom)}` : valueText(d, denom));
function bondWrite(env: MathsEnv, b: Bond): MathsWrite {
  const g = bondShape(b);
  const label = bondLabel(round6(valueAt(b.line, b.xb) - valueAt(b.line, b.xa)), b.line.denom);
  return {
    compose: (add, fp) => {
      const arrow = add({ type: "AddShape", page: fp, shape: "arrow", x0: b.xa, y0: g.y, x1: b.xb, y1: g.y, style: BOND_STYLE, fill: null, points: [g.mid[0], g.mid[1]], look: { roundness: "round" } }).ids[0];
      const text = addCenteredText(add, fp, g.mid[0], g.mid[1] - 8 - lineHeight(BOND_SIZE), label, BOND_SIZE, INK, env.measure);
      if (arrow === undefined || text === null) return null;
      add({ type: "Group", ids: [arrow, text] });
      return [arrow, text];
    },
  };
}
```
puis remplacer tout le littéral `export const NUMBER_LINE: MathsKind = { … };` par :
```ts
export const NUMBER_LINE: MathsKind = {
  id: "number-line",
  selectAfterTap: false,
  step: stepKind,
  normalize: normalizeKind,
  build,
  // R3 : 1) un nombre → montré ou caché ; 2) bande au-dessus de l'axe → point ; 3) glisser → bond (`bond`) ; 4) vide → pose.
  // Un autre élément, ou la bande sous l'axe : rien.
  tap: (env, at, tol) => {
    const lines = readNumberLines(env);
    const n = numberAt(env, lines, at);
    if (n !== null) return { run: [{ type: "SetStyle", ids: [n.id], patch: { opacity: n.hidden ? 100 : 0 } }] };
    const l = lineAbove(lines, at);
    if (l !== null) return pointWrite(env, nearest(ticksOf(l), at[0]), l.y);
    return env.doc.hitTest(env.page, at[0], at[1], tol) !== null || lines.some((x) => nearLine(x, at)) ? "ignore" : null;
  },
  find: (env) => readNumberLines(env).map((l) => l.ids),
  // R7 : le curseur ne parcourt que les grandes graduations.
  stops: (env, target) => {
    const l = readNumberLine(env.doc, target);
    return l === null ? [] : l.majors.map((x) => ({ at: [x, l.y] as Pt, value: valueAt(l, x) }));
  },
  act: (env, target, i) => {
    const l = readNumberLine(env.doc, target);
    const x = l?.majors[i];
    return l === null || x === undefined ? null : pointWrite(env, x, l.y);
  },
  bond: (env, from, to) => {
    const b = bondOf(env, from, to);
    return b === null ? null : bondWrite(env, b);
  },
  preview: (env, from, to): ShapePreview | null => {
    const b = bondOf(env, from, to);
    if (b === null) return null;
    const g = bondShape(b);
    return { shape: "arrow", x0: b.xa, y0: g.y, x1: b.xb, y1: g.y, style: BOND_STYLE, fill: null, points: [g.mid[0], g.mid[1]], look: { roundness: "round" } };
  },
};
```
Ajouter aussi les lignes d'Aide dans `ui/shortcuts.ts`, `MATHS_GESTURES`, après la ligne `number-line` :
```ts
  { id: "number-line-point", label: "Point sur la droite", touch: "Outil Droite graduée : toucher juste au-dessus de l'axe : un point nommé sur la graduation la plus proche", keys: "← → montrent le curseur puis vont de graduation en graduation ; Entrée pose le point ; Échap cache le curseur" },
  { id: "number-line-bond", label: "Bond", touch: "Glisser d'une graduation à une autre : une flèche courbe et « +6 » ou « −2 »", keys: "B au départ, flèches, B à l'arrivée ; Échap retire le départ" },
  { id: "number-line-number", label: "Montrer un nombre", touch: "Outil Droite graduée : toucher un nombre masqué le montre, un nombre montré se cache", keys: "Sélection : Maj+F10, « Cacher » ou « Montrer »" },
```
Lancer `W(src/engine/maths/number-line.test.ts src/engine/tools/maths.test.ts src/engine/repere.test.ts)` : vert.

- [ ] **Étape 3 : preuves** — `W(…)`, `TSC web`, `VOC` : verts.

- [ ] **Étape 4 : commit et push**

```bash
cd /home/adminjd/.cache/tmp/oh48-clone && git add apps/web/src/engine/maths/number-line.ts && git add apps/web/src/engine/maths/number-line.test.ts && git add apps/web/src/ui/shortcuts.ts && git commit -m "feat(oh48): number line gestures: show a number, named point, bond, keyboard cursor and B (M8)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" && git push 2>&1 | tail -3
```

---

<a id="tache-t6"></a>
### Tâche T6 — M9 Fractions : barre, disque, colorier, comparer, curseur

**Objectif.** Livrer M9 : N parts blanches (barre 600/N × 80, ou disque de 300 en secteurs, un sommet tous les 6° au
plus, `addClosedRing`), trait 3 `#1e1e1e`, « 0/N » 16 unités dessous si « Écrire la fraction » est allumé, groupés, une
étape (#26) ; toucher une forme fermée : bleu `#4dabf7`, encore : blanc, et le texte « k/N » du groupe suit dans le même
lot (#27, une étape) ; Entrée pose la fraction sous la dernière posée pendant la séance, alignée à gauche, 24 plus bas
(#28) ; curseur de part au clavier (barre : de gauche à droite ; disque : sens des aiguilles depuis midi), Espace ou
Entrée colorie (#29). Entrée de la boîte, icône `chart-pie`, section « Fractions », Aide, cas de la CLI.

**Fichiers.**
- Créer : `apps/web/src/engine/maths/fractions.ts`, `apps/web/src/engine/maths/fractions.test.ts`
- Modifier : `apps/web/src/engine/maths/registry.ts`, `apps/web/src/engine/maths/kind.test.ts`, `apps/web/src/toolbar.ts`, `apps/web/src/toolbar.test.ts`, `apps/web/src/class-tools.ts`, `apps/web/src/class-tools.test.ts`, `apps/web/src/ui/ClassToolsSheet.test.tsx`, `apps/web/src/profile-edit.test.ts`, `apps/web/src/ui/icons.ts`, `apps/web/src/ui/icons.test.ts`, `THIRD_PARTY_NOTICES.md`, `apps/web/src/ui/shortcuts.ts`, `apps/web/src/ui/tool-options.ts`, `apps/web/src/ui/tool-options.test.ts`, `apps/web/src/ui/OptionsPanel.tsx`, `apps/cli/src/export.test.ts`

**Interfaces.**
- Consomme (T1) : `MathsKind`, `MathsEnv`, `MathsWrite`, `FractionOpts`, `FractionShape`, `DEFAULT_MATHS`, `INK`, `addCenteredText`, `centerOf`, `unitOf`, `unitsOf`, `viewsIn`, `addClosedRing`, `composeInsert`, `createMathsTool` ; (T2) `stepper`, `maths()`, `setMaths(o)` ; `mathsFile`, `flat`.
- Produit (`fractions.ts`) : `BAR_W = 600`, `BAR_H = 80`, `DISC_D = 300`, `ARC_STEP`, `PART_BLUE = "#4dabf7"`, `PART_WHITE = "#ffffff"`, `FRACTION_GAP = 16`, `FRACTION_SIZE = 32`, `STACK_GAP = 24`, `MIN_PARTS = 2`, `MAX_PARTS = 12`, `sectorRing(c: Pt, r: number, i: number, n: number): Pt[]`, `shapeSize(o: FractionOpts): readonly [number, number]`, `interface FractionRead { ids; parts; text }`, `readFraction(doc, ids): FractionRead | null`, `readFractions(env): FractionRead[]`, `FRACTIONS: MathsKind` ; `tool-options.ts` : `OptionKey` `"fractions"`, `FRACTION_SHAPES`.
- Réutilise : `apps/web/src/engine/tools/closed-ring.ts:20-47` (étendu en T1) — `addClosedRing(add, fp, ring, style, fill)` de `compose.ts`.
- Réutilise : `apps/web/src/core/api.ts:301` — `Fill { page, target: { kind: "inside", id }, color }`.
- Réutilise : `apps/web/src/engine/engine.ts:1166` — `runAll` (par `MathsWrite.run`) : couleur et texte dans le même lot.
- Réutilise : `apps/web/src/core/shapes.ts:71` — `isFillable(s: ShapeData): boolean`.
- Réutilise : `apps/web/src/ui/tool-options.ts:38` — `ALIGN_MIN_UNITS` (« Aligner à gauche » du panneau, inchangé, #28).
- Réutilise : `apps/web/src/class-tools.ts:20-44`, `apps/web/src/ui/tool-options.ts:12-60`, `apps/web/src/ui/OptionsPanel.tsx:349`, `apps/web/src/ui/shortcuts.ts:174-195` (étendus) ; `apps/cli/src/exporter.ts` (export).

**Contraintes (recopiées).**
- Dossier unique `/home/adminjd/.cache/tmp/oh48-clone`, sans worktree ; chaque commande commence par `cd /home/adminjd/.cache/tmp/oh48-clone &&`.
- TDD : test rouge d'abord.
- Preuve bornée, pas de `scripts/verifier.sh` ; `nice -n 19` ; aucun cargo.
- Commits en anglais, fichiers un par un, ligne `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, `git push` sans `--force`.
- Aucun changement de `crates/`, du Wasm, du format ; aucune marque : toute forme fermée se colorie, une fraction se reconnaît à ses parts et à son texte « k/N » (DA-2, H1-1).
- Tactile d'abord, clavier ensuite ; contrôles neufs du panneau à 48 px.
- Vocabulaire interdit absent ; rien ajouté à `vocabulaire-dette.json`.
- Aucune dépendance nouvelle, aucun seuil relevé, `rb.css` inchangé.
- Pose, coloriage (couleur et texte) : une étape chacun.
- M9 fusionnable seul.
- Ne pas toucher à PR 133, PR 144 ; la CLI n'écrit que dans des dossiers temporaires.
- Rapport : une ligne `Réutilisation : …` par ligne « Réutilise : ».

**Interdits.** Changer le nombre de parts d'une fraction posée (hors périmètre) ; un compteur ou un total (hors périmètre).

**Test et commande bornée.**
- `W(src/engine/maths/fractions.test.ts src/engine/maths/kind.test.ts src/class-tools.test.ts src/ui/ClassToolsSheet.test.tsx src/toolbar.test.ts src/profile-edit.test.ts src/ui/icons.test.ts src/ui/tool-options.test.ts src/ui/OptionsPanel.test.tsx src/ui/HelpPanel.test.tsx src/ui/shortcuts.test.ts src/engine/tools/closed-ring.test.ts)` — au moins 12 lignes `OH48 M9`, aucune `FAIL`.
- `CLI` : nom `OH48 M9 — barre de 4` présent ; `TSC web`, `TSC cli`, `VOC`.

**Preuve visuelle.** Aucune dans la tâche (S3 de l'essai T9).

**Critère « terminé ».** Preuves vertes ; commit poussé.

**Étapes.**

- [ ] **Étape 1 : test rouge** — créer `apps/web/src/engine/maths/fractions.test.ts` :

```ts
import { describe, expect, it } from "vitest";
import type { Change, CoreDocument, ShapeElement, TextElement } from "../../core/api";
import { fakeCore } from "../../core/fake-core";
import type { Pt } from "../../core/shapes";
import type { InputSample } from "../input/sampler";
import type { KeyLike } from "../input/keys";
import { composeInsert } from "../tools/compose";
import { createMathsTool } from "../tools/maths";
import type { ToolContext } from "../tools/tool";
import { ARC_STEP, FRACTIONS, PART_BLUE, readFraction, sectorRing } from "./fractions";
import { centerOf, DEFAULT_MATHS, type FractionOpts, type MathsEnv, type MathsOpts } from "./kind";
import { MATHS_KINDS } from "./registry";

const measure = (s: string, size: number): number => s.length * size * 0.6;
const STYLE = { color: "#1e1e1e", width: 3 };
const withFr = (p: Partial<FractionOpts>): MathsOpts => ({ ...DEFAULT_MATHS, fractions: { ...DEFAULT_MATHS.fractions, ...p } });
function setup(p: Partial<FractionOpts> = {}) {
  const doc: CoreDocument = fakeCore.blank();
  const page = doc.pageIds()[0]!;
  let opts = withFr(p);
  const ctx: ToolContext = {
    doc, page: () => page, camera: () => ({ zoom: 1, tx: 0, ty: 0 }), run: (c) => doc.apply(c),
    runAll: (cmds) => { let last: Change | null = null; for (const c of cmds) last = doc.apply(c); return last; },
    insert: (src) => doc.insertFragment(src, page, 0, 0), pointerType: () => "touch", selectPosed: () => undefined, viewCenter: () => [960, 400],
  };
  const tool = createMathsTool(ctx, () => "fractions", () => opts, measure);
  const env = (): MathsEnv => ({ doc, page, opts, measure });
  const pose = (at: Pt): readonly string[] => composeInsert(ctx, page, (add, fp, frag) => FRACTIONS.build(add, fp, at, env(), frag))!.ids;
  let t = 0;
  const tap = (x: number, y: number): void => {
    const s: InputSample = { x, y, pressure: 0.5, tiltX: 0, tiltY: 0, t: (t += 16) };
    tool.begin(1, [s]);
    tool.close(1, "end");
  };
  const k = (key: string): KeyLike => ({ key, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, isComposing: false, target: null });
  const parts = (ids: readonly string[]): ShapeElement[] => ids.map((id) => doc.element(id)).filter((e): e is ShapeElement => e?.kind === "shape");
  const textOf = (ids: readonly string[]): string | undefined => ids.map((id) => doc.element(id)).find((e): e is TextElement => e?.kind === "text")?.text.content;
  return { doc, page, tool, env, pose, tap, k, parts, textOf, set: (q: Partial<FractionOpts>) => { opts = withFr({ ...opts.fractions, ...q }); } };
}

describe("OH48 M9 fractions (#26 à #29, DA-2)", () => {
  it("OH48 M9 sectorRing : centre, puis l'arc de midi dans le sens des aiguilles, un sommet tous les 6° au plus", () => {
    const r = sectorRing([0, 0], 150, 0, 4);
    expect(r[0]).toEqual([0, 0]);
    expect(r[1]![0]).toBeCloseTo(0, 6);
    expect(r[1]![1]).toBeCloseTo(-150, 6);
    expect(r.at(-1)![0]).toBeCloseTo(150, 6);
    expect(r.at(-1)![1]).toBeCloseTo(0, 6);
    expect(r).toHaveLength(17);
    const angle = (p: Pt): number => Math.atan2(p[0], -p[1]);
    for (let i = 2; i < r.length; i++) expect(angle(r[i]!) - angle(r[i - 1]!)).toBeLessThanOrEqual(ARC_STEP + 1e-9);
  });
  it("OH48 M9 barre de 4, fraction écrite : quatre rectangles blancs de 150 × 80, « 0/4 » 16 dessous, groupés, une étape", () => {
    const s = setup({ write: true });
    const ids = s.pose([960, 400]);
    const ps = s.parts(ids).sort((a, b) => a.transform[4] - b.transform[4]);
    expect(ps).toHaveLength(4);
    expect(ps.map((p) => [p.shape.shape, p.shape.w, p.shape.h, p.shape.fill])).toEqual(Array.from({ length: 4 }, () => ["rect", 150, 80, "#ffffff"]));
    expect(ps[0]!.transform[4]).toBeCloseTo(660, 6);
    expect(s.textOf(ids)).toBe("0/4");
    const t = ids.map((id) => s.doc.element(id)).find((e): e is TextElement => e?.kind === "text")!;
    expect(t.transform[5]).toBeCloseTo(400 + 40 + 16, 6);
    expect(new Set(ids.map((id) => s.doc.element(id)?.group?.[0])).size).toBe(1);
    s.doc.undo();
    expect(s.doc.elementIds(s.page)).toHaveLength(0);
  });
  it("OH48 M9 disque de 8 : huit secteurs, lignes fermées blanches, sans texte", () => {
    const s = setup({ shape: "disc", parts: 8 });
    const ids = s.pose([960, 400]);
    const ps = s.parts(ids);
    expect(ps).toHaveLength(8);
    expect(ps.every((p) => p.shape.polygon === true && p.shape.fill === "#ffffff")).toBe(true);
    expect(s.textOf(ids)).toBeUndefined();
  });
  it("OH48 M9 colorier (#27) : trois touchers : « 3/4 », bleus ; encore un : blanc, « 2/4 » ; couleur et texte dans un seul lot (une étape)", () => {
    const s = setup({ write: true });
    const ids = s.pose([960, 400]);
    const ps = s.parts(ids).sort((a, b) => a.transform[4] - b.transform[4]);
    for (const p of ps.slice(0, 3)) s.tap(p.transform[4] + 75, 400);
    expect(s.textOf(ids)).toBe("3/4");
    expect(s.parts(ids).filter((p) => p.shape.fill === PART_BLUE)).toHaveLength(3);
    s.tap(ps[0]!.transform[4] + 75, 400);
    expect(s.textOf(ids)).toBe("2/4");
    expect(s.doc.element(ps[0]!.id)).toMatchObject({ shape: { fill: "#ffffff" } });
    // G9 : un seul `run` (Fill puis SetText), joué par `ctx.runAll` : une étape d'annulation dans le moteur (OG41 D5).
    const w = FRACTIONS.tap!(s.env(), [ps[3]!.transform[4] + 75, 400], 6);
    expect(w !== null && w !== "ignore" && "run" in w ? w.run.map((c) => c.type) : null).toEqual(["Fill", "SetText"]);
  });
  it("OH48 M9 fraction faite à la main (rectangles groupés, texte « 0/3 ») : coloriée, son texte suit (Review Focus 5, DA-2)", () => {
    const s = setup();
    const r = (x: number): string => s.doc.apply({ type: "AddShape", page: s.page, shape: "rect", x0: x, y0: 100, x1: x + 100, y1: 180, style: STYLE, fill: "#ffffff" }).ids[0]!;
    const a = r(100);
    const b = r(200);
    const c = r(300);
    const t = s.doc.apply({ type: "SetText", page: s.page, id: null, x: 200, y: 200, content: "0/3", color: "#1e1e1e", size: 32, boxWidth: 80, boxHeight: 40 }).ids[0]!;
    s.doc.apply({ type: "Group", ids: [a, b, c, t] });
    expect(readFraction(s.doc, [a, b, c, t])?.parts).toEqual([a, b, c]);
    s.tap(250, 140);
    expect(s.doc.element(b)).toMatchObject({ shape: { fill: PART_BLUE } });
    expect(s.textOf([t])).toBe("1/3");
  });
  it("OH48 M9 toucher le texte d'une fraction : rien ; toucher le vide : pose ; forme seule sans texte : couleur seule", () => {
    const s = setup({ write: true });
    const ids = s.pose([960, 400]);
    expect(FRACTIONS.tap!(s.env(), [960, 470], 6)).toBe("ignore");
    expect(FRACTIONS.tap!(s.env(), [200, 900], 6)).toBeNull();
    const lone = s.doc.apply({ type: "AddShape", page: s.page, shape: "ellipse", x0: 100, y0: 700, x1: 200, y1: 800, style: STYLE, fill: "#ffffff" }).ids[0]!;
    const w = FRACTIONS.tap!(s.env(), [150, 750], 6);
    expect(w).toEqual({ run: [{ type: "Fill", page: s.page, target: { kind: "inside", id: lone }, color: PART_BLUE }] });
    expect(ids.length).toBe(5);
  });
  it("OH48 M9 arrêts (#29) : barre de gauche à droite ; disque dans le sens des aiguilles depuis midi", () => {
    const s = setup();
    const bar = s.pose([960, 200]);
    const st = FRACTIONS.stops!(s.env(), bar);
    expect(st.map((x) => Math.round(x.at[0]))).toEqual([735, 885, 1035, 1185]);
    s.set({ shape: "disc", parts: 8 });
    const disc = s.pose([960, 600]);
    const ds = FRACTIONS.stops!(s.env(), disc);
    const angle = (p: Pt): number => { const a = Math.atan2(p[0] - 960, 600 - p[1]); return a < 0 ? a + 2 * Math.PI : a; };
    const as = ds.map((x) => angle(x.at));
    expect(as[0]).toBeGreaterThan(0);
    expect(as[0]).toBeLessThan(Math.PI / 4);
    for (let i = 1; i < as.length; i++) expect(as[i]!).toBeGreaterThan(as[i - 1]!);
  });
  it("OH48 M9 clavier (#29) : → → Espace colorie la 2ᵉ part de la dernière posée ; Entrée aussi", () => {
    const s = setup({ shape: "disc", parts: 8 });
    s.tap(960, 400);
    const ids = s.doc.elementIds(s.page);
    s.tool.key(s.k("ArrowRight"));
    s.tool.key(s.k("ArrowRight"));
    expect(s.tool.key(s.k(" "))).toBe(true);
    const second = readFraction(s.doc, ids)!.parts[1]!;
    expect(s.doc.element(second)).toMatchObject({ shape: { fill: PART_BLUE } });
    s.tool.key(s.k("Enter"));
    expect(s.doc.element(second)).toMatchObject({ shape: { fill: "#ffffff" } });
  });
  it("OH48 M9 comparer (#28) : Entrée pose la suivante sous la dernière, alignée à gauche, 24 plus bas ; même largeur", () => {
    const s = setup();
    s.tool.key(s.k("Enter"));
    const first = s.doc.elementIds(s.page);
    s.set({ parts: 3 });
    s.tool.key(s.k("Enter"));
    const second = s.doc.elementIds(s.page).filter((id) => !first.includes(id));
    const b1 = s.doc.bounds(first)!;
    const b2 = s.doc.bounds(second)!;
    expect(Math.abs(b2.x0 - b1.x0)).toBeLessThanOrEqual(2);
    expect(Math.abs(b2.x1 - b1.x1)).toBeLessThanOrEqual(2);
    expect(b2.y0 - b1.y1).toBeGreaterThanOrEqual(22);
    expect(b2.y0 - b1.y1).toBeLessThanOrEqual(30);
    expect(s.parts(second).every((p) => Math.abs(p.shape.w - 200) < 1e-6)).toBe(true);
  });
  it("OH48 M9 − et + : 2 à 12 parts ; normalize ; registre ; find", () => {
    expect(FRACTIONS.step(withFr({ parts: 2 }), -1).fractions.parts).toBe(2);
    expect(FRACTIONS.step(withFr({ parts: 12 }), 1).fractions.parts).toBe(12);
    expect(FRACTIONS.step(DEFAULT_MATHS, 1).fractions.parts).toBe(5);
    expect(FRACTIONS.normalize!(withFr({ parts: 40 })).fractions.parts).toBe(12);
    expect(FRACTIONS.normalize!(DEFAULT_MATHS)).toBe(DEFAULT_MATHS);
    expect(MATHS_KINDS["fractions"]).toBe(FRACTIONS);
    const s = setup();
    s.pose([960, 400]);
    expect(FRACTIONS.find!(s.env())).toHaveLength(1);
    expect(centerOf(s.doc, s.doc.elementIds(s.page))![0]).toBeCloseTo(960, 0);
  });
});
```
Lancer `W(src/engine/maths/fractions.test.ts)` : rouge (module absent).

- [ ] **Étape 2 : écrire `apps/web/src/engine/maths/fractions.ts`** :

```ts
/**
 * OH48 M9 (#26 à #29, DA-2) : fractions en barre ou en disque. N parts blanches (rectangles côte à côte, ou secteurs en
 * lignes fermées d'un sommet tous les 6° au plus, `addClosedRing`), un texte « 0/N » dessous si « Écrire la fraction » est
 * allumé, groupés : une étape. L'outil colorie toute forme fermée qu'on touche (bleu, encore : blanc ; H1-1) ; si son
 * groupe porte un seul texte « k/N », il suit dans le même lot. Relues par leur forme (`readFraction`), sans marque.
 */
import type { Command, CoreDocument, ElementView, ShapeElement, TextElement } from "../../core/api";
import { isFillable, type Pt } from "../../core/shapes";
import { addClosedRing } from "../tools/compose";
import { addCenteredText, centerOf, INK, unitOf, unitsOf, viewsIn, type FractionOpts, type FractionShape, type MathsEnv, type MathsKind, type MathsWrite } from "./kind";

/** #26 : barre de 600 × 80 quel que soit N (#28 : même largeur), disque de 300. */
export const BAR_W = 600;
export const BAR_H = 80;
export const DISC_D = 300;
export const ARC_STEP = (6 * Math.PI) / 180;
/** #26, #27 : fond blanc (un fond plein se touche à l'intérieur), part coloriée en bleu (`OPEN_COLOR` blue 400). */
export const PART_BLUE = "#4dabf7";
export const PART_WHITE = "#ffffff";
export const FRACTION_GAP = 16;
export const FRACTION_SIZE = 32;
export const STACK_GAP = 24;
export const MIN_PARTS = 2;
export const MAX_PARTS = 12;
const STYLE = { color: INK, width: 3 };
const FRACTION_TEXT = /^\d+\/\d+$/;

const clampParts = (n: number): number => (Number.isFinite(n) ? Math.min(MAX_PARTS, Math.max(MIN_PARTS, Math.round(n))) : 4);

/** Secteur `i` de `n` d'un disque de centre `c` et de rayon `r` : le centre, puis l'arc de midi dans le sens des aiguilles
 *  (y vers le bas), un sommet tous les 6° au plus. */
export function sectorRing(c: Pt, r: number, i: number, n: number): Pt[] {
  const a0 = (2 * Math.PI * i) / n;
  const a1 = (2 * Math.PI * (i + 1)) / n;
  const steps = Math.max(1, Math.ceil((a1 - a0) / ARC_STEP - 1e-9));
  const ring: Pt[] = [c];
  for (let s = 0; s <= steps; s++) {
    const a = a0 + ((a1 - a0) * s) / steps;
    ring.push([c[0] + r * Math.sin(a), c[1] - r * Math.cos(a)]);
  }
  return ring;
}
export const shapeSize = (o: FractionOpts): readonly [number, number] => (o.shape === "disc" ? [DISC_D, DISC_D] : [BAR_W, BAR_H]);

const build: MathsKind["build"] = (add, fp, at, env) => {
  const o = env.opts.fractions;
  const n = clampParts(o.parts);
  const [w, h] = shapeSize(o);
  const ids: string[] = [];
  if (o.shape === "disc") {
    for (let i = 0; i < n; i++) {
      const id = addClosedRing(add, fp, sectorRing(at, w / 2, i, n), STYLE, PART_WHITE);
      if (id !== null) ids.push(id);
    }
  } else {
    const x0 = at[0] - w / 2;
    const y0 = at[1] - h / 2;
    const pw = w / n;
    for (let i = 0; i < n; i++) {
      const id = add({ type: "AddShape", page: fp, shape: "rect", x0: x0 + i * pw, y0, x1: x0 + (i + 1) * pw, y1: y0 + h, style: STYLE, fill: PART_WHITE }).ids[0];
      if (id !== undefined) ids.push(id);
    }
  }
  if (ids.length !== n) return null;
  if (o.write) {
    const t = addCenteredText(add, fp, at[0], at[1] + h / 2 + FRACTION_GAP, `0/${n}`, FRACTION_SIZE, INK, env.measure);
    if (t !== null) ids.push(t);
  }
  add({ type: "Group", ids });
  return ids;
};

const isPart = (v: ElementView): v is ShapeElement => v.kind === "shape" && isFillable(v.shape);
const isBlue = (v: ShapeElement): boolean => (v.shape.fill ?? "").toLowerCase() === PART_BLUE;

/** Une fraction relue : ses parts dans l'ordre du curseur, son texte « k/N » (ou null). */
export interface FractionRead {
  readonly ids: readonly string[];
  readonly parts: readonly string[];
  readonly text: string | null;
}
/** #29 : rectangles : de gauche à droite (puis de haut en bas) ; autres formes : sens des aiguilles depuis midi autour du
 *  centre de l'ensemble. */
function orderParts(doc: Pick<CoreDocument, "bounds">, parts: readonly ShapeElement[]): string[] {
  const cs = parts.map((p) => ({ id: p.id, c: centerOf(doc, [p.id]) ?? ([0, 0] as Pt) }));
  if (parts.every((p) => p.shape.shape === "rect")) return cs.sort((a, b) => a.c[0] - b.c[0] || a.c[1] - b.c[1]).map((x) => x.id);
  const o = centerOf(doc, parts.map((p) => p.id)) ?? ([0, 0] as Pt);
  const angle = (p: Pt): number => {
    const a = Math.atan2(p[0] - o[0], o[1] - p[1]);
    return a < 0 ? a + 2 * Math.PI : a;
  };
  return cs.sort((a, b) => angle(a.c) - angle(b.c)).map((x) => x.id);
}
/** DA-2 : au moins deux formes fermées, au plus un texte « k/N », rien d'autre ; null sinon. */
export function readFraction(doc: Pick<CoreDocument, "element" | "bounds">, ids: readonly string[]): FractionRead | null {
  const views = viewsIn(doc, ids);
  const parts = views.filter(isPart);
  const texts = views.filter((v): v is TextElement => v.kind === "text");
  if (parts.length < 2 || texts.length > 1 || parts.length + texts.length !== views.length) return null;
  const t = texts[0];
  if (t !== undefined && !FRACTION_TEXT.test(t.text.content)) return null;
  return { ids, parts: orderParts(doc, parts), text: t?.id ?? null };
}
export const readFractions = (env: Pick<MathsEnv, "doc" | "page">): FractionRead[] =>
  unitsOf(env.doc, env.page).flatMap((u) => {
    const f = readFraction(env.doc, u);
    return f === null ? [] : [f];
  });

/** #27 : bleu ou blanc ; le texte « k/N » du groupe suit dans le même lot (k : parts bleues, N : formes fermées). */
function toggle(env: MathsEnv, id: string): MathsWrite | null {
  const v = env.doc.element(id);
  if (v === null || !isPart(v)) return null;
  const was = isBlue(v);
  const cmds: Command[] = [{ type: "Fill", page: env.page, target: { kind: "inside", id }, color: was ? PART_WHITE : PART_BLUE }];
  const fr = readFraction(env.doc, unitOf(env.doc, env.page, id));
  const t = fr === null || fr.text === null ? null : env.doc.element(fr.text);
  if (fr !== null && t?.kind === "text") {
    const parts = viewsIn(env.doc, fr.parts).filter(isPart);
    const k = parts.filter((p) => (p.id === id ? !was : isBlue(p))).length;
    const content = `${k}/${parts.length}`;
    const boxWidth = Math.max(t.text.boxWidth, Math.ceil(env.measure(content, t.text.size) + t.text.size / 2));
    cmds.push({ type: "SetText", page: env.page, id: t.id, x: t.transform[4], y: t.transform[5], content, color: t.style.color, size: t.text.size, boxWidth, boxHeight: t.text.boxHeight });
  }
  return { run: cmds };
}

export const FRACTIONS: MathsKind = {
  id: "fractions",
  selectAfterTap: false,
  spaceActs: true,
  step: (o, d) => ({ ...o, fractions: { ...o.fractions, parts: clampParts(o.fractions.parts + d) } }),
  normalize: (o) => {
    const parts = clampParts(o.fractions.parts);
    const shape: FractionShape = o.fractions.shape === "disc" ? "disc" : "bar";
    const write = o.fractions.write === true;
    return parts === o.fractions.parts && shape === o.fractions.shape && write === o.fractions.write ? o : { ...o, fractions: { parts, shape, write } };
  },
  build,
  // #28 : sous la dernière posée pendant la séance, alignée à gauche (bord du trait compris), 24 plus bas.
  enterAt: (env, center, last) => {
    const b = last === null ? null : env.doc.bounds(last);
    if (b === null) return center;
    const [w, h] = shapeSize(env.opts.fractions);
    return [b.x0 + STYLE.width / 2 + w / 2, b.y1 + STACK_GAP + h / 2];
  },
  tap: (env, at, tol) => {
    const hit = env.doc.hitTest(env.page, at[0], at[1], tol);
    return hit === null ? null : (toggle(env, hit) ?? "ignore");
  },
  find: (env) => readFractions(env).map((f) => f.ids),
  stops: (env, target) => {
    const f = readFraction(env.doc, target);
    return f === null ? [] : f.parts.map((id, i) => ({ at: centerOf(env.doc, [id]) ?? ([0, 0] as Pt), value: i }));
  },
  act: (env, target, i) => {
    const id = readFraction(env.doc, target)?.parts[i];
    return id === undefined ? null : toggle(env, id);
  },
};
```

- [ ] **Étape 3 : registre** — `registry.ts` : `import { FRACTIONS } from "./fractions";`, ligne `fractions: FRACTIONS` après `"number-line"` ; `kind.test.ts` : `toEqual(["times-table", "number-line", "fractions"])`. Lancer `W(src/engine/maths/fractions.test.ts src/engine/maths/kind.test.ts)` : vert.

- [ ] **Étape 4 : registre de l'outil, icône, Aide, panneau** —
  - `toolbar.ts`, après `"number-line"` : `fractions: { label: "Fractions", choice: "fractions" },`
  - `class-tools.ts`, après la ligne `number-line` : `{ item: tool("fractions"), tab: "maths" },`
  - `ui/icons.ts`, après `"ruler-dimension-line": …` :
    ```ts
      "chart-pie": [["path", { d: "M21 12c.552 0 1.005-.449.95-.998a10 10 0 0 0-8.953-8.951c-.55-.055-.998.398-.998.95v8a1 1 0 0 0 1 1z" }], ["path", { d: "M21.21 15.89A10 10 0 1 1 8 2.83" }]],
    ```
    `TOOL_ICONS` : `fractions: "chart-pie", // OH48 (#1)`.
  - `THIRD_PARTY_NOTICES.md`, après la ligne de la Droite graduée : `- Fractions (OH48) : \`chart-pie\`, lue au même commit \`7981a0798a\` par \`gh api\`, recopiée telle quelle.`
  - `ui/shortcuts.ts`, `MATHS_GESTURES`, après `number-line-number` :
    ```ts
      { id: "fractions", label: "Fractions", touch: "Onglet Maths, « Fractions » : nombre de parts, « Barre » ou « Disque », « Écrire la fraction », puis toucher la page", keys: "Entrée pose la fraction, sous la précédente ; − et + changent le nombre de parts" },
      { id: "fractions-color", label: "Colorier une part", touch: "Outil Fractions : toucher une part la colorie, encore : elle redevient blanche ; la fraction écrite suit", keys: "← → ↑ ↓ montrent puis déplacent le curseur de part ; Espace ou Entrée colorie ; Échap cache le curseur" },
    ```
  - `ui/tool-options.ts` : `OptionKey` reçoit `"fractions"` ; `OPTION_ORDER` : `"timesTable", "numberLine", "fractions",` ; `OPEN_BY_DEFAULT`, `DRAW` (`"fractions"`), `BY_TOOL` : `fractions: ["fractions"],` ; à la fin :
    ```ts
    /** OH48 (#26) : barre ou disque. */
    export const FRACTION_SHAPES: readonly RadioOption<"bar" | "disc">[] = [
      { value: "bar", label: "Barre" },
      { value: "disc", label: "Disque" },
    ];
    ```
  - `ui/OptionsPanel.tsx` : importer `import { MAX_PARTS, MIN_PARTS } from "../engine/maths/fractions";`, ajouter `FRACTION_SHAPES` à l'import de `./tool-options` ; `LABEL` : `fractions: "Fractions",` ; dans `bodies`, après `numberLine` :
    ```tsx
        fractions: () => {
          const f = () => maths().fractions;
          return (
            <div class="rb-polygon">
              {stepper("fractions.parts", "Nombre de parts", () => String(f().parts), () => f().parts > MIN_PARTS, () => f().parts < MAX_PARTS, (d) => setMaths({ ...maths(), fractions: { ...f(), parts: f().parts + d } }))}
              <RadioChoices keepFocus name="fractionShape" label="Forme" look="segment" options={FRACTION_SHAPES} valueAttr="data-option-value"
                value={f().shape} choose={(v) => setMaths({ ...maths(), fractions: { ...f(), shape: v } })} />
              <button type="button" class="rb-polygon-choice" data-option-value="write" aria-pressed={f().write}
                onPointerDown={keep} onMouseDown={keep} onClick={() => setMaths({ ...maths(), fractions: { ...f(), write: !f().write } })}>Écrire la fraction</button>
            </div>
          );
        },
    ```

- [ ] **Étape 5 : tests des énumérations** —
  - `class-tools.test.ts` : la liste se termine par `["number-line", "Droite graduée"], ["fractions", "Fractions"]]`.
  - `ClassToolsSheet.test.tsx` : `[…, "number-line", "fractions"]` et `[…, "Droite graduée", "Fractions"]`.
  - `toolbar.test.ts:185` : `"fractions"` entre `"fill"` et `"hand"`.
  - `profile-edit.test.ts:94`, `:101`, `:103` : `"fractions"` après `"number-line"`.
  - `icons.test.ts` : `186` → `187` ; `18` → `19` ; `OH48_ICONS` reçoit `"chart-pie"` ; ajouter :
    ```ts
      it("OH48 : chart-pie recopiée de Lucide (7981a0798a), nommée dans la notice ; Fractions", () => {
        expect(TOOL_ICONS["fractions" as keyof typeof TOOL_ICONS]).toBe("chart-pie");
        expect(ICONS["chart-pie"]).toHaveLength(2);
        expect(NOTICE).toContain("`chart-pie`");
      });
    ```
  - `tool-options.test.ts:164` : `"fractions"` entre `"elastic"` et `"image"` ; ajouter :
    ```ts
      it("OH48 M9 (#7) : l'outil Fractions montre sa seule section, ouverte, après la Droite graduée", () => {
        expect(sectionsFor("fractions", [], false)).toEqual(["fractions"]);
        expect(OPTION_ORDER.indexOf("fractions")).toBe(OPTION_ORDER.indexOf("numberLine") + 1);
        expect(OPEN_BY_DEFAULT.has("fractions")).toBe(true);
      });
    ```

- [ ] **Étape 6 : cas de la CLI** — `apps/cli/src/export.test.ts` : importer `import { FRACTIONS, PART_BLUE, readFractions } from "../../web/src/engine/maths/fractions";` et, dans le bloc OH48 :
```ts
  it("OH48 M9 — barre de 4 et disque de 8, fraction écrite : une étape chacun ; relus à l'identique ; reconnus ; PDF lisible (« 0/4 »)", async () => {
    const opts = { ...DEFAULT_MATHS, fractions: { parts: 4, shape: "bar" as const, write: true } };
    const disc = { ...FRACTIONS, build: (...a: Parameters<typeof FRACTIONS.build>) => FRACTIONS.build(a[0], a[1], a[2], { ...a[3], opts: { ...opts, fractions: { parts: 8, shape: "disc", write: false } } }, a[4]) };
    const r = await mathsFile([{ kind: FRACTIONS, at: [600, 300] }, { kind: disc, at: [1300, 600] }], opts);
    expect(r.changes.map((c) => c?.ids.length)).toEqual([5, 8]);
    expect(r.same).toBe(true);
    expect(readFractions(r.env).map((f) => f.parts.length).sort()).toEqual([4, 8]);
    expect(r.code).toBe(0);
    expect(r.pdf?.pages).toBe(1);
    expect(flat(r.pdf?.texts[0])).toContain("0/4");
    expect(PART_BLUE).toBe("#4dabf7");
  });
```

- [ ] **Étape 7 : preuves** — `W(…)` de la section, `CLI`, `TSC web`, `TSC cli`, `VOC` : verts.

- [ ] **Étape 8 : commit et push**

```bash
cd /home/adminjd/.cache/tmp/oh48-clone && for f in apps/web/src/engine/maths/fractions.ts apps/web/src/engine/maths/fractions.test.ts apps/web/src/engine/maths/registry.ts apps/web/src/engine/maths/kind.test.ts apps/web/src/toolbar.ts apps/web/src/toolbar.test.ts apps/web/src/class-tools.ts apps/web/src/class-tools.test.ts apps/web/src/ui/ClassToolsSheet.test.tsx apps/web/src/profile-edit.test.ts apps/web/src/ui/icons.ts apps/web/src/ui/icons.test.ts THIRD_PARTY_NOTICES.md apps/web/src/ui/shortcuts.ts apps/web/src/ui/tool-options.ts apps/web/src/ui/tool-options.test.ts apps/web/src/ui/OptionsPanel.tsx apps/cli/src/export.test.ts; do git add "$f"; done && git commit -m "feat(oh48): fractions tool (M9): bar and disc, colouring with written fraction, stacking, part cursor" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" && git push 2>&1 | tail -3
```

---

<a id="tache-t7"></a>
### Tâche T7 — M10 Blocs de base dix : pose, Casser, Faire une dizaine / centaine

**Objectif.** Livrer M10 : unité (carré de 48, trait 2, jaune `#ffd43b`), dizaine (groupe de 10 unités en colonne, bleue
`#4dabf7`), centaine (groupe de 10 dizaines côte à côte, groupes imbriqués, orange `#ffa94d`), une étape chacune (#31,
DA-5) ; reconnaissance par la forme (#33 : unité = rectangle 48 × 48 sans rotation ni échelle, la couleur ne compte pas) ;
barre de l'élément : « Casser » (une dizaine ou une centaine seule choisie : `Ungroup`, membres écartés d'U/4 en colonne
ou en rangée, recoloriés au rang du dessous) et « Faire une dizaine » / « Faire une centaine » (10 unités libres ou 10
dizaines : rangées depuis le coin haut gauche, recoloriées, `Group`), chaque fois un `runAll` : une étape (#32).
L'outil reste choisi après une pose (#8) ; aucune réserve posée (#34). Entrée de la boîte, icône `boxes`, section
« Bloc », Aide, cas de la CLI.

**Fichiers.**
- Créer : `apps/web/src/engine/maths/base-ten.ts`, `apps/web/src/engine/maths/base-ten.test.ts`
- Modifier : `apps/web/src/engine/maths/registry.ts`, `apps/web/src/engine/maths/kind.test.ts`, `apps/web/src/engine/engine.ts`, `apps/web/src/engine/engine.test.ts`, `apps/web/src/ui/object-bar.ts`, `apps/web/src/ui/object-bar.test.ts`, `apps/web/src/ui/item-state.ts`, `apps/web/src/app/toolbar-host.ts`, `apps/web/src/app/workspace.ts`, `apps/web/src/toolbar.ts`, `apps/web/src/toolbar.test.ts`, `apps/web/src/class-tools.ts`, `apps/web/src/class-tools.test.ts`, `apps/web/src/ui/ClassToolsSheet.test.tsx`, `apps/web/src/profile-edit.test.ts`, `apps/web/src/ui/icons.ts`, `apps/web/src/ui/icons.test.ts`, `THIRD_PARTY_NOTICES.md`, `apps/web/src/ui/shortcuts.ts`, `apps/web/src/ui/tool-options.ts`, `apps/web/src/ui/tool-options.test.ts`, `apps/web/src/ui/OptionsPanel.tsx`, `apps/cli/src/export.test.ts`

**Interfaces.**
- Consomme (T1) : `MathsKind`, `BlockKind`, `DEFAULT_MATHS`, `INK`, `unitsOf`, `viewsIn`, `Add`, `composeInsert` ; (T2) `stepper`, `maths()`, `setMaths(o)`, `mathsFile`, `flat` ; (T3) le patron des actions de barre (`SHOWN`, `PLAY`, `SelectionAction`, `workspace.selection`).
- Produit (`base-ten.ts`) : `UNIT = 48`, `BREAK_GAP = 12`, `BLOCK_COLORS: Readonly<Record<BlockKind, string>>`, `blockSize(k: BlockKind): readonly [number, number]`, `blockKind(doc, ids): BlockKind | null`, `interface BlocksView { breakable: boolean; make: "ten" | "hundred" | null }`, `blocksView(doc, sel): BlocksView`, `breakPlan(doc, sel): Command[] | null`, `groupPlan(doc, sel): { cmds: readonly Command[]; ids: readonly string[] } | null`, `BASE_TEN: MathsKind` ; moteur : `EngineState.blocksBreak?: boolean`, `EngineState.blocksGroup?: "ten" | "hundred" | null`, `Engine.breakBlocks(): boolean`, `Engine.groupBlocks(): boolean` ; barre : actions `break-blocks` (« Casser », icône `ungroup`), `group-blocks` (« Faire une dizaine » ou « Faire une centaine » selon `blocksGroup`, icône `group`) ; `ToolbarView.blocksBreak?`, `ToolbarView.blocksGroup?` ; `SelectionAction` + `"break-blocks" | "group-blocks"` ; `tool-options.ts` : `OptionKey` `"baseTen"`, `BLOCK_CHOICES`.
- Réutilise : `apps/web/src/engine/engine.ts:1166` — `runAll(cmds: readonly Command[]): Change | null` (Casser, Faire : une étape).
- Réutilise : `apps/web/src/core/api.ts:312-314` — `Group { ids }`, `Ungroup { ids }` ; `Transform { ids, matrix }` (déplacement composé) ; `SetStyle { ids, patch: { fill } }`.
- Réutilise : `apps/web/src/engine/groups.ts:14-55` — chemin `group` des vues (extérieur d'abord), par `viewsIn` et `unitsOf`.
- Réutilise : `apps/web/src/ui/object-bar.ts:18-84` — `OBJECT_ACTIONS`, `SHOWN`, `LOOK`, `PLAY` (étendus).
- Réutilise : `apps/web/src/class-tools.ts:20-44`, `apps/web/src/ui/tool-options.ts:12-60`, `apps/web/src/ui/OptionsPanel.tsx:349`, `apps/web/src/ui/shortcuts.ts:174-195` (étendus) ; `apps/cli/src/exporter.ts` (export).

**Contraintes (recopiées).**
- Dossier unique `/home/adminjd/.cache/tmp/oh48-clone`, sans worktree ; chaque commande commence par `cd /home/adminjd/.cache/tmp/oh48-clone &&`.
- TDD : test rouge d'abord.
- Preuve bornée, pas de `scripts/verifier.sh` ; `nice -n 19` ; aucun cargo.
- Commits en anglais, fichiers un par un, ligne `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, `git push` sans `--force`.
- Aucun changement de `crates/`, du Wasm, du format ; aucune marque : un bloc se reconnaît à ses carrés et à ses groupes (DA-2, DA-5).
- Tactile d'abord ; boutons neufs de la barre de l'élément au format OG41 ; contrôles neufs du panneau à 48 px.
- Vocabulaire interdit absent ; rien ajouté à `vocabulaire-dette.json`.
- Aucune dépendance nouvelle, aucun seuil relevé, `rb.css` inchangé.
- Pose (même une centaine), Casser, Faire une dizaine / centaine : une étape chacun.
- M10 fusionnable seul.
- Ne pas toucher à PR 133, PR 144 ; la CLI n'écrit que dans des dossiers temporaires.
- Rapport : une ligne `Réutilisation : …` par ligne « Réutilise : ».

**Concepteur-critique — patron à ne pas reprendre.** Enchaîner les commandes existantes du moteur (`engine.ungroup()`,
puis `nudge`, puis `group()`, `apps/web/src/engine/engine.ts:705-715`) : trois étapes d'annulation et des sélections
intermédiaires. Chemin de référence : un plan pur (`breakPlan`, `groupPlan`) joué par un seul `runAll`
(`apps/web/src/engine/engine.ts:1166-1182`), comme la gomme (OG41 D5) ; la sélection est posée une fois après.

**Interdits.** Un compteur « 2 centaines… = 234 » ou des cubes de mille (hors périmètre) ; une réserve posée ; toucher à
« Grouper » et « Dégrouper » ordinaires.

**Test et commande bornée.**
- `W(src/engine/maths/base-ten.test.ts src/engine/maths/kind.test.ts src/engine/engine.test.ts src/ui/object-bar.test.ts src/class-tools.test.ts src/ui/ClassToolsSheet.test.tsx src/toolbar.test.ts src/profile-edit.test.ts src/ui/icons.test.ts src/ui/tool-options.test.ts src/ui/OptionsPanel.test.tsx src/ui/HelpPanel.test.tsx src/ui/shortcuts.test.ts src/ui/item-state.test.ts)` — au moins 12 lignes `OH48 M10`, aucune `FAIL`.
- `CLI` : nom `OH48 M10 — centaine` présent ; `TSC web`, `TSC cli`, `VOC`.

**Preuve visuelle.** Aucune dans la tâche (S4 de l'essai T9).

**Critère « terminé ».** Preuves vertes ; commit poussé.

**Étapes.**

- [ ] **Étape 1 : test rouge** — créer `apps/web/src/engine/maths/base-ten.test.ts` :

```ts
import { describe, expect, it } from "vitest";
import type { Command, ShapeElement } from "../../core/api";
import { fakeCore } from "../../core/fake-core";
import { composeInsert } from "../tools/compose";
import { BASE_TEN, BLOCK_COLORS, blockKind, blocksView, breakPlan, groupPlan, UNIT } from "./base-ten";
import { DEFAULT_MATHS, unitsOf, type BlockKind, type MathsEnv } from "./kind";
import { MATHS_KINDS } from "./registry";

const measure = (s: string, size: number): number => s.length * size * 0.6;
function setup() {
  const doc = fakeCore.blank();
  const page = doc.pageIds()[0]!;
  const pose = (block: BlockKind, at: readonly [number, number]): string[] => {
    const env: MathsEnv = { doc, page, opts: { ...DEFAULT_MATHS, baseTen: { block } }, measure };
    return [...composeInsert({ doc, insert: (src) => doc.insertFragment(src, page, 0, 0) }, page, (add, fp, frag) => BASE_TEN.build(add, fp, [at[0], at[1]], env, frag))!.ids];
  };
  const play = (cmds: readonly Command[]): void => {
    for (const c of cmds) doc.apply(c);
  };
  const shape = (id: string): ShapeElement => doc.element(id) as ShapeElement;
  return { doc, page, pose, play, shape };
}

describe("OH48 M10 blocs de base dix (#31 à #34, DA-5)", () => {
  it("OH48 M10 pose : unité, dizaine : 1 et 10 carrés de 48, jaune puis bleue, dizaine en colonne groupée ; une étape", () => {
    const s = setup();
    const u = s.pose("unit", [100, 100]);
    expect(u).toHaveLength(1);
    expect(s.shape(u[0]!).shape).toMatchObject({ shape: "rect", w: UNIT, h: UNIT, fill: BLOCK_COLORS.unit });
    expect(s.shape(u[0]!).group).toBeUndefined();
    const t = s.pose("ten", [300, 400]);
    expect(t).toHaveLength(10);
    expect(t.every((id) => s.shape(id).shape.fill === BLOCK_COLORS.ten && s.shape(id).group?.length === 1)).toBe(true);
    const ys = t.map((id) => s.shape(id).transform[5]).sort((a, b) => a - b);
    expect(ys[1]! - ys[0]!).toBeCloseTo(UNIT, 6);
    expect(ys[0]).toBeCloseTo(400 - 5 * UNIT, 6);
    s.doc.undo();
    expect(s.doc.elementIds(s.page)).toHaveLength(1);
  });
  it("OH48 M10 centaine : 100 unités orange, 11 groupes imbriqués, une étape (Review Focus 1)", () => {
    const s = setup();
    const h = s.pose("hundred", [900, 500]);
    expect(h).toHaveLength(100);
    expect(h.every((id) => s.shape(id).group?.length === 2 && s.shape(id).shape.fill === BLOCK_COLORS.hundred)).toBe(true);
    expect(new Set(h.map((id) => s.shape(id).group![0])).size).toBe(1);
    expect(new Set(h.map((id) => s.shape(id).group![1])).size).toBe(10);
    expect(blockKind(s.doc, h)).toBe("hundred");
    s.doc.undo();
    expect(s.doc.elementIds(s.page)).toHaveLength(0);
  });
  it("OH48 M10 blockKind (#33) : unité libre, dizaine ; recoloriée : toujours un bloc ; agrandie, incomplète : non", () => {
    const s = setup();
    const u = s.pose("unit", [100, 100]);
    const t = s.pose("ten", [300, 400]);
    expect(blockKind(s.doc, u)).toBe("unit");
    expect(blockKind(s.doc, t)).toBe("ten");
    s.doc.apply({ type: "SetStyle", ids: t, patch: { fill: "#e03131" } });
    expect(blockKind(s.doc, t)).toBe("ten");
    s.doc.apply({ type: "Transform", ids: u, matrix: [2, 0, 0, 2, 0, 0] });
    expect(blockKind(s.doc, u)).toBeNull();
    expect(blockKind(s.doc, t.slice(0, 9))).toBeNull();
  });
  it("OH48 M10 blocksView : une dizaine seule : Casser ; dix unités libres : dizaine ; dix dizaines : centaine ; neuf ou mélange : rien", () => {
    const s = setup();
    const t = s.pose("ten", [300, 400]);
    expect(blocksView(s.doc, t)).toEqual({ breakable: true, make: null });
    const units = Array.from({ length: 10 }, (_, i) => s.pose("unit", [100 + 60 * i, 900])[0]!);
    expect(blocksView(s.doc, units)).toEqual({ breakable: false, make: "ten" });
    expect(blocksView(s.doc, units.slice(0, 9))).toEqual({ breakable: false, make: null });
    const tens = Array.from({ length: 10 }, (_, i) => s.pose("ten", [1000 + 60 * i, 400])).flat();
    expect(blocksView(s.doc, tens)).toEqual({ breakable: false, make: "hundred" });
    expect(blocksView(s.doc, [...units, ...t])).toEqual({ breakable: false, make: null });
  });
  it("OH48 M10 Casser une dizaine (#32) : dégroupée, colonne écartée d'U/4, jaune", () => {
    const s = setup();
    const t = s.pose("ten", [300, 400]);
    s.play(breakPlan(s.doc, t)!);
    expect(t.every((id) => s.shape(id).group === undefined && s.shape(id).shape.fill === BLOCK_COLORS.unit)).toBe(true);
    const ys = t.map((id) => s.shape(id).transform[5]).sort((a, b) => a - b);
    for (let j = 1; j < 10; j++) expect(ys[j]! - ys[j - 1]!).toBeCloseTo(UNIT + UNIT / 4, 6);
    expect(new Set(t.map((id) => s.shape(id).transform[4])).size).toBe(1);
  });
  it("OH48 M10 Casser une centaine : dix dizaines bleues en rangée, écartées d'U/4", () => {
    const s = setup();
    const h = s.pose("hundred", [900, 500]);
    s.play(breakPlan(s.doc, h)!);
    expect(h.every((id) => s.shape(id).group?.length === 1 && s.shape(id).shape.fill === BLOCK_COLORS.ten)).toBe(true);
    const xs = [...new Set(h.map((id) => s.shape(id).transform[4]))].sort((a, b) => a - b);
    expect(xs).toHaveLength(10);
    for (let j = 1; j < 10; j++) expect(xs[j]! - xs[j - 1]!).toBeCloseTo(UNIT + UNIT / 4, 6);
    expect(unitsOf(s.doc, s.page).filter((u) => blockKind(s.doc, u) === "ten")).toHaveLength(10);
  });
  it("OH48 M10 Faire une dizaine : dix unités éparses rangées en colonne depuis le coin haut gauche, bleues, groupées", () => {
    const s = setup();
    const units = Array.from({ length: 10 }, (_, i) => s.pose("unit", [100 + 70 * i, 300 + (i % 3) * 30])[0]!);
    const plan = groupPlan(s.doc, units)!;
    s.play(plan.cmds);
    expect(plan.ids).toHaveLength(10);
    expect(blockKind(s.doc, units)).toBe("ten");
    expect(units.every((id) => s.shape(id).shape.fill === BLOCK_COLORS.ten)).toBe(true);
    expect([...new Set(units.map((id) => s.shape(id).transform[4]))]).toEqual([76]);
    expect(Math.min(...units.map((id) => s.shape(id).transform[5]))).toBeCloseTo(276, 6);
  });
  it("OH48 M10 Faire une centaine : dix dizaines côte à côte, orange, groupes imbriqués", () => {
    const s = setup();
    const tens = Array.from({ length: 10 }, (_, i) => s.pose("ten", [100 + 80 * i, 400 + (i % 2) * 20])).flat();
    s.play(groupPlan(s.doc, tens)!.cmds);
    expect(blockKind(s.doc, tens)).toBe("hundred");
    expect(tens.every((id) => s.shape(id).shape.fill === BLOCK_COLORS.hundred)).toBe(true);
  });
  it("OH48 M10 − et + : unité, dizaine, centaine, bornés ; normalize ; registre ; find ; l'outil reste après une pose", () => {
    expect(BASE_TEN.step(DEFAULT_MATHS, 1).baseTen.block).toBe("ten");
    expect(BASE_TEN.step(DEFAULT_MATHS, -1).baseTen.block).toBe("unit");
    expect(BASE_TEN.step({ ...DEFAULT_MATHS, baseTen: { block: "hundred" } }, 1).baseTen.block).toBe("hundred");
    expect(BASE_TEN.normalize!({ ...DEFAULT_MATHS, baseTen: { block: "x" as BlockKind } }).baseTen.block).toBe("unit");
    expect(BASE_TEN.normalize!(DEFAULT_MATHS)).toBe(DEFAULT_MATHS);
    expect(MATHS_KINDS["base-ten"]).toBe(BASE_TEN);
    expect(BASE_TEN.selectAfterTap).toBe(false);
    const s = setup();
    s.pose("ten", [300, 400]);
    s.pose("unit", [600, 100]);
    expect(BASE_TEN.find!({ doc: s.doc, page: s.page, opts: DEFAULT_MATHS, measure })).toHaveLength(2);
  });
});
```
Lancer `W(src/engine/maths/base-ten.test.ts)` : rouge (module absent).

- [ ] **Étape 2 : écrire `apps/web/src/engine/maths/base-ten.ts`** :

```ts
/**
 * OH48 M10 (#31 à #34, DA-5) : blocs de base dix. Unité : carré de 48 (rectangle, trait 2) ; dizaine : groupe de 10 unités
 * en colonne ; centaine : groupe de 10 dizaines côte à côte (groupes imbriqués). Couleurs de contenu (`OPEN_COLOR` 400,
 * recopiées) : unité jaune, dizaine bleue, centaine orange ; la couleur ne compte pas pour reconnaître un bloc (#33).
 * « Casser » et « Faire une dizaine / centaine » : un plan de commandes pur, joué par le moteur en un `runAll` (une étape).
 * Aucune réserve posée : « Glisser une copie » en tient lieu (#34).
 */
import type { Command, CoreDocument, ElementView, Matrix } from "../../core/api";
import type { Pt } from "../../core/shapes";
import { INK, unitsOf, viewsIn, type Add, type BlockKind, type MathsKind } from "./kind";

export const UNIT = 48;
/** #32 : écart des membres d'un bloc cassé (U/4). */
export const BREAK_GAP = UNIT / 4;
export const BLOCK_COLORS: Readonly<Record<BlockKind, string>> = Object.freeze({ unit: "#ffd43b", ten: "#4dabf7", hundred: "#ffa94d" });
const STYLE = { color: INK, width: 2 };
const ORDER: readonly BlockKind[] = ["unit", "ten", "hundred"];
const EPS = 1e-6;

export const blockSize = (k: BlockKind): readonly [number, number] => (k === "unit" ? [UNIT, UNIT] : k === "ten" ? [UNIT, 10 * UNIT] : [10 * UNIT, 10 * UNIT]);
const addUnit = (add: Add, fp: string, x: number, y: number, fill: string): string | null =>
  add({ type: "AddShape", page: fp, shape: "rect", x0: x, y0: y, x1: x + UNIT, y1: y + UNIT, style: STYLE, fill }).ids[0] ?? null;
function addTen(add: Add, fp: string, x: number, y: number, fill: string): string[] | null {
  const ids: string[] = [];
  for (let j = 0; j < 10; j++) {
    const id = addUnit(add, fp, x, y + j * UNIT, fill);
    if (id === null) return null;
    ids.push(id);
  }
  add({ type: "Group", ids });
  return ids;
}

const build: MathsKind["build"] = (add, fp, at, env) => {
  const k = env.opts.baseTen.block;
  const [w, h] = blockSize(k);
  const x0 = at[0] - w / 2;
  const y0 = at[1] - h / 2;
  if (k === "unit") {
    const id = addUnit(add, fp, x0, y0, BLOCK_COLORS.unit);
    return id === null ? null : [id];
  }
  if (k === "ten") return addTen(add, fp, x0, y0, BLOCK_COLORS.ten);
  const all: string[] = [];
  for (let i = 0; i < 10; i++) {
    const ten = addTen(add, fp, x0 + i * UNIT, y0, BLOCK_COLORS.hundred);
    if (ten === null) return null;
    all.push(...ten);
  }
  // DA-5 : un id d'un groupe vaut tout son groupe extérieur : les dix dizaines deviennent un niveau de plus.
  add({ type: "Group", ids: all });
  return all;
};

const plain = (m: Matrix): boolean => Math.abs(m[0] - 1) < EPS && Math.abs(m[1]) < EPS && Math.abs(m[2]) < EPS && Math.abs(m[3] - 1) < EPS;
const isUnitShape = (v: ElementView): boolean =>
  v.kind === "shape" && v.shape.shape === "rect" && Math.abs(v.shape.w - UNIT) <= 0.5 && Math.abs(v.shape.h - UNIT) <= 0.5 && plain(v.transform);

/** #33 : sorte des éléments `ids` pris ensemble (une unité de sélection), ou null. */
export function blockKind(doc: Pick<CoreDocument, "element">, ids: readonly string[]): BlockKind | null {
  const vs = viewsIn(doc, ids);
  if (vs.length !== ids.length || vs.length === 0 || !vs.every(isUnitShape)) return null;
  if (vs.length === 1 && (vs[0]!.group?.length ?? 0) === 0) return "unit";
  const outer = new Set(vs.map((v) => v.group?.[0]));
  if (outer.size !== 1 || outer.has(undefined)) return null;
  if (vs.length === 10 && vs.every((v) => v.group?.length === 1)) return "ten";
  if (vs.length === 100 && vs.every((v) => v.group?.length === 2)) {
    const inner = new Map<string, number>();
    for (const v of vs) inner.set(v.group![1]!, (inner.get(v.group![1]!) ?? 0) + 1);
    return inner.size === 10 && [...inner.values()].every((n) => n === 10) ? "hundred" : null;
  }
  return null;
}

/** Unités de la sélection : un groupe extérieur (membres choisis) ou un élément libre. */
function selectionUnits(doc: Pick<CoreDocument, "element">, sel: readonly string[]): string[][] {
  const groups = new Map<string, string[]>();
  const out: string[][] = [];
  for (const v of viewsIn(doc, sel)) {
    const g = v.group?.[0];
    if (g === undefined) {
      out.push([v.id]);
      continue;
    }
    let members = groups.get(g);
    if (members === undefined) {
      members = [];
      groups.set(g, members);
      out.push(members);
    }
    members.push(v.id);
  }
  return out;
}

export interface BlocksView { readonly breakable: boolean; readonly make: "ten" | "hundred" | null }
/** #32 : « Casser » (une dizaine ou une centaine seule) ; « Faire une dizaine » (10 unités libres) ou « Faire une
 *  centaine » (10 dizaines), rien d'autre dans la sélection. */
export function blocksView(doc: Pick<CoreDocument, "element">, sel: readonly string[]): BlocksView {
  const us = selectionUnits(doc, sel);
  const kinds = us.map((u) => blockKind(doc, u));
  const breakable = us.length === 1 && (kinds[0] === "ten" || kinds[0] === "hundred");
  const make = us.length === 10 && kinds.every((k) => k === "unit") ? "ten" : us.length === 10 && kinds.every((k) => k === "ten") ? "hundred" : null;
  return { breakable, make };
}

const topLeft = (doc: Pick<CoreDocument, "element">, ids: readonly string[]): Pt => {
  const vs = viewsIn(doc, ids);
  return [Math.min(...vs.map((v) => v.transform[4])), Math.min(...vs.map((v) => v.transform[5]))];
};
const move = (ids: readonly string[], dx: number, dy: number): Command => ({ type: "Transform", ids: [...ids], matrix: [1, 0, 0, 1, dx, dy] });

/** #32 : « Casser » : `Ungroup` du niveau extérieur, membres écartés d'U/4 (colonne pour une dizaine, rangée pour une
 *  centaine), recoloriés au rang du dessous ; null si la sélection n'est pas une dizaine ou une centaine seule. */
export function breakPlan(doc: Pick<CoreDocument, "element">, sel: readonly string[]): Command[] | null {
  const us = selectionUnits(doc, sel);
  if (us.length !== 1) return null;
  const ids = us[0]!;
  const k = blockKind(doc, ids);
  if (k === "ten") {
    const ordered = [...ids].sort((a, b) => topLeft(doc, [a])[1] - topLeft(doc, [b])[1]);
    return [{ type: "Ungroup", ids: [...ids] }, ...ordered.slice(1).map((id, j) => move([id], 0, (j + 1) * BREAK_GAP)), { type: "SetStyle", ids: [...ids], patch: { fill: BLOCK_COLORS.unit } }];
  }
  if (k === "hundred") {
    const tens = new Map<string, string[]>();
    for (const v of viewsIn(doc, ids)) {
      const g = v.group![1]!;
      tens.set(g, [...(tens.get(g) ?? []), v.id]);
    }
    const ordered = [...tens.values()].sort((a, b) => topLeft(doc, a)[0] - topLeft(doc, b)[0]);
    return [{ type: "Ungroup", ids: [...ids] }, ...ordered.slice(1).map((t, j) => move(t, (j + 1) * BREAK_GAP, 0)), { type: "SetStyle", ids: [...ids], patch: { fill: BLOCK_COLORS.ten } }];
  }
  return null;
}

/** #32 : « Faire une dizaine » : 10 unités en colonne depuis le coin haut gauche de la sélection (ordre de lecture) ;
 *  « Faire une centaine » : 10 dizaines en rangée (de gauche à droite) ; recoloriées, puis `Group`. */
export function groupPlan(doc: Pick<CoreDocument, "element">, sel: readonly string[]): { readonly cmds: readonly Command[]; readonly ids: readonly string[] } | null {
  const v = blocksView(doc, sel);
  if (v.make === null) return null;
  const us = selectionUnits(doc, sel);
  const all = us.flat();
  const [bx, by] = topLeft(doc, all);
  const cmds: Command[] = [];
  if (v.make === "ten") {
    const ordered = us.map((u) => u[0]!).sort((a, b) => topLeft(doc, [a])[1] - topLeft(doc, [b])[1] || topLeft(doc, [a])[0] - topLeft(doc, [b])[0]);
    ordered.forEach((id, j) => {
      const [x, y] = topLeft(doc, [id]);
      if (Math.abs(bx - x) > EPS || Math.abs(by + j * UNIT - y) > EPS) cmds.push(move([id], bx - x, by + j * UNIT - y));
    });
  } else {
    const ordered = [...us].sort((a, b) => topLeft(doc, a)[0] - topLeft(doc, b)[0]);
    ordered.forEach((u, j) => {
      const [x, y] = topLeft(doc, u);
      if (Math.abs(bx + j * UNIT - x) > EPS || Math.abs(by - y) > EPS) cmds.push(move(u, bx + j * UNIT - x, by - y));
    });
  }
  cmds.push({ type: "SetStyle", ids: all, patch: { fill: BLOCK_COLORS[v.make] } }, { type: "Group", ids: all });
  return { cmds, ids: all };
}

const clampBlock = (b: BlockKind): BlockKind => (ORDER.includes(b) ? b : "unit");

export const BASE_TEN: MathsKind = {
  id: "base-ten",
  // #8 : l'outil reste choisi : un bloc de plus à chaque toucher.
  selectAfterTap: false,
  step: (o, d) => ({ ...o, baseTen: { block: ORDER[Math.min(ORDER.length - 1, Math.max(0, ORDER.indexOf(clampBlock(o.baseTen.block)) + d))]! } }),
  normalize: (o) => (clampBlock(o.baseTen.block) === o.baseTen.block ? o : { ...o, baseTen: { block: clampBlock(o.baseTen.block) } }),
  build,
  find: (env) => unitsOf(env.doc, env.page).filter((u) => blockKind(env.doc, u) !== null),
};
```

- [ ] **Étape 3 : registre** — `registry.ts` : `import { BASE_TEN } from "./base-ten";`, ligne `"base-ten": BASE_TEN` ; `kind.test.ts` : `toEqual(["times-table", "number-line", "fractions", "base-ten"])`. Lancer `W(src/engine/maths/base-ten.test.ts src/engine/maths/kind.test.ts)` : vert.

- [ ] **Étape 4 : moteur (tests rouges puis code)** — à la fin de `apps/web/src/engine/engine.test.ts` (imports à ajouter s'ils manquent : `import { BASE_TEN, BLOCK_COLORS, blockKind } from "./maths/base-ten";`, `import { unitsOf, type BlockKind } from "./maths/kind";`) :
```ts
describe("OH48 M10 Casser, Faire une dizaine (moteur, #32, DA-5)", () => {
  function blocksEngine() {
    const doc = fakeCore.blank();
    const page = doc.pageIds()[0]!;
    const tools: ToolFactories = { pen: (ctx) => fakeTool("pen", [], ctx), eraser: (ctx) => fakeTool("eraser", [], ctx), select: (ctx) => createSelectTool(ctx) };
    const engine = createEngine({ doc, renderer: new FakeRenderer(), frames: new Frames(), tools });
    const pose = (block: BlockKind, at: readonly [number, number]): string[] => {
      const env = { doc, page, opts: { ...DEFAULT_MATHS, baseTen: { block } }, measure: (s: string, z: number) => s.length * z * 0.6 };
      return [...composeInsert({ doc, insert: (src) => engine.insertFragment(src, 0, 0) }, page, (add, fp, frag) => BASE_TEN.build(add, fp, [at[0], at[1]], env, frag))!.ids];
    };
    return { engine, doc, page, pose };
  }
  it("OH48 M10 moteur : une dizaine choisie : Casser, dix unités jaunes, une étape ; la sélection les garde et propose Faire une dizaine", () => {
    const s = blocksEngine();
    const ten = s.pose("ten", [300, 400]);
    expect(s.engine.state()).toMatchObject({ blocksBreak: true, blocksGroup: null });
    expect(s.engine.breakBlocks()).toBe(true);
    expect(blockKind(s.doc, [ten[0]!])).toBe("unit");
    expect([...s.engine.state().selection].sort()).toEqual([...ten].sort());
    expect(s.engine.state()).toMatchObject({ blocksBreak: false, blocksGroup: "ten" });
    s.engine.undo();
    expect(blockKind(s.doc, ten)).toBe("ten");
    expect(s.doc.element(ten[0]!)).toMatchObject({ shape: { fill: BLOCK_COLORS.ten } });
  });
  it("OH48 M10 moteur : dix unités choisies : Faire une dizaine, une étape ; la sélection est la dizaine", () => {
    const s = blocksEngine();
    const units = Array.from({ length: 10 }, (_, i) => s.pose("unit", [100 + 70 * i, 300])[0]!);
    s.engine.select(units);
    expect(s.engine.state().blocksGroup).toBe("ten");
    expect(s.engine.groupBlocks()).toBe(true);
    expect(blockKind(s.doc, units)).toBe("ten");
    expect(s.engine.state()).toMatchObject({ blocksBreak: true, blocksGroup: null });
    s.engine.undo();
    expect(units.every((id) => blockKind(s.doc, [id]) === "unit")).toBe(true);
  });
  it("OH48 M10 centaine : posée, cassée, refaite : une étape chacune (Review Focus 1, G9)", () => {
    const s = blocksEngine();
    const h = s.pose("hundred", [900, 500]);
    expect(s.engine.state().blocksBreak).toBe(true);
    expect(s.engine.breakBlocks()).toBe(true);
    expect(s.engine.state().blocksGroup).toBe("hundred");
    expect(s.engine.groupBlocks()).toBe(true);
    expect(blockKind(s.doc, h)).toBe("hundred");
    s.engine.undo();
    expect(unitsOf(s.doc, s.page).filter((u) => blockKind(s.doc, u) === "ten")).toHaveLength(10);
    s.engine.undo();
    expect(blockKind(s.doc, h)).toBe("hundred");
    s.engine.undo();
    expect(s.doc.elementIds(s.page)).toHaveLength(0);
  });
});
```
Puis `engine.ts` :
1. Import : `import { blocksView, breakPlan, groupPlan } from "./maths/base-ten";`
2. `EngineState`, après `readonly cellsToShow?: boolean;` :
   ```ts
     /** OH48 (#32) : « Casser » permis (une dizaine ou une centaine seule choisie) ; « Faire une dizaine » ou « … centaine ». */
     readonly blocksBreak?: boolean;
     readonly blocksGroup?: "ten" | "hundred" | null;
   ```
3. Interface `Engine`, après `tableShadeAll(open: boolean): boolean;` :
   ```ts
     /** OH48 (#32) : casse la dizaine ou la centaine choisie (une étape) ; faux sinon. */
     breakBlocks(): boolean;
     /** OH48 (#32) : fait une dizaine de 10 unités ou une centaine de 10 dizaines choisies (une étape) ; faux sinon. */
     groupBlocks(): boolean;
   ```
4. Après `function cellsState(…) { … }` :
   ```ts
     /** OH48 (#32) : boutons des blocs ; au-delà d'une centaine choisie, rien n'est lu. */
     function blocksState(sel: readonly string[]): { blocksBreak: boolean; blocksGroup: "ten" | "hundred" | null } {
       if (sel.length === 0 || sel.length > 100) return { blocksBreak: false, blocksGroup: null };
       const v = blocksView(doc, sel);
       return { blocksBreak: v.breakable, blocksGroup: v.make };
     }
   ```
   et dans `state()`, après `...cellsState(sel),` : `...blocksState(sel),`.
5. Dans l'objet `engine`, après `tableShadeAll(open) { … },` :
   ```ts
       breakBlocks() {
         const sel = [...selectTool.selection()];
         const cmds = breakPlan(doc, sel);
         if (cmds === null || runAll(cmds) === null) return false;
         selectTool.setSelection(sel.filter((id) => doc.element(id) !== null));
         requestScene();
         emit();
         return true;
       },
       groupBlocks() {
         const plan = groupPlan(doc, [...selectTool.selection()]);
         if (plan === null || runAll(plan.cmds) === null) return false;
         selectTool.setSelection([...plan.ids]);
         requestScene();
         emit();
         return true;
       },
   ```
Lancer `W(src/engine/engine.test.ts)` : vert.

- [ ] **Étape 5 : barre de l'élément** —
  - `ui/object-bar.test.ts` : dans les listes attendues de `:11` et `:38`, insérer `"break-blocks", "group-blocks"` juste après `"show-cells"` ; ajouter :
    ```ts
      it("OH48 M10 (#32) : « Casser » et « Faire une dizaine / centaine » suivent les blocs choisis ; libellé selon la vue", () => {
        const v = { tool: "select", canUndo: false, canRedo: false, pageIndex: 0, pageCount: 1, selection: ["u"] } as ToolbarView;
        expect(objectActionShown("break-blocks", { ...v, blocksBreak: true })).toBe(true);
        expect(objectActionShown("break-blocks", v)).toBe(false);
        expect(objectActionShown("group-blocks", { ...v, blocksGroup: "ten" })).toBe(true);
        expect(objectActionShown("group-blocks", { ...v, blocksGroup: null })).toBe(false);
        const g = OBJECT_ACTIONS.find((a) => a.id === "group-blocks")!;
        expect(objectActionLook(g, { ...v, blocksGroup: "ten" }).label).toBe("Faire une dizaine");
        expect(objectActionLook(g, { ...v, blocksGroup: "hundred" }).label).toBe("Faire une centaine");
        expect(OBJECT_ACTIONS.find((a) => a.id === "break-blocks")!.label).toBe("Casser");
        const selection = vi.fn();
        const host = { selection, runAction: vi.fn(), imagePanel: vi.fn() } as unknown as Pick<ToolbarHost, "selection" | "runAction" | "imagePanel">;
        playObjectAction("break-blocks", host);
        playObjectAction("group-blocks", host);
        expect(selection.mock.calls).toEqual([["break-blocks"], ["group-blocks"]]);
      });
    ```
  - `app/toolbar-host.ts` : `SelectionAction` reçoit `| "break-blocks" | "group-blocks"`.
  - `ui/item-state.ts`, `ToolbarView`, après `readonly cellsToShow?: boolean;` :
    ```ts
      /** OH48 (#32) : « Casser » permis ; « Faire une dizaine » (ten) ou « Faire une centaine » (hundred), null sinon. */
      readonly blocksBreak?: boolean;
      readonly blocksGroup?: "ten" | "hundred" | null;
    ```
  - `ui/object-bar.ts` : dans `OBJECT_ACTIONS`, après `a("show-cells", …),` :
    ```ts
      // OH48 (#32) : blocs de base dix ; le libellé de « Faire » suit la sélection (`LOOK`).
      a("break-blocks", "Casser", "ungroup", null),
      a("group-blocks", "Faire une dizaine", "group", null),
    ```
    `SHOWN` : `"break-blocks": (v) => some(v) && v.blocksBreak === true,` et `"group-blocks": (v) => some(v) && (v.blocksGroup ?? null) !== null,` ; `LOOK` : `"group-blocks": (a, v) => ({ label: v.blocksGroup === "hundred" ? "Faire une centaine" : a.label, icon: a.icon, pressed: null }),` ; `PLAY` : `"break-blocks": (h) => h.selection("break-blocks"),` et `"group-blocks": (h) => h.selection("group-blocks"),`.
  - `app/workspace.ts`, objet `actions` de `selection(a)` : `"break-blocks": () => void engine.breakBlocks(),` et `"group-blocks": () => void engine.groupBlocks(),`.

- [ ] **Étape 6 : registre de l'outil, icône, Aide, panneau** —
  - `toolbar.ts`, après `fractions` : `"base-ten": { label: "Blocs de base dix", choice: "base-ten" },`
  - `class-tools.ts`, après la ligne `fractions` : `{ item: tool("base-ten"), tab: "maths" },`
  - `ui/icons.ts`, après `"chart-pie": …` :
    ```ts
      "boxes": [["path", { d: "M2.97 12.92A2 2 0 0 0 2 14.63v3.24a2 2 0 0 0 .97 1.71l3 1.8a2 2 0 0 0 2.06 0L12 19v-5.5l-5-3-4.03 2.42Z" }], ["path", { d: "m7 16.5-4.74-2.85" }], ["path", { d: "m7 16.5 5-3" }], ["path", { d: "M7 16.5v5.17" }], ["path", { d: "M12 13.5V19l3.97 2.38a2 2 0 0 0 2.06 0l3-1.8a2 2 0 0 0 .97-1.71v-3.24a2 2 0 0 0-.97-1.71L17 10.5l-5 3Z" }], ["path", { d: "m17 16.5-5-3" }], ["path", { d: "m17 16.5 4.74-2.85" }], ["path", { d: "M17 16.5v5.17" }], ["path", { d: "M7.97 4.42A2 2 0 0 0 7 6.13v4.37l5 3 5-3V6.13a2 2 0 0 0-.97-1.71l-3-1.8a2 2 0 0 0-2.06 0l-3 1.8Z" }], ["path", { d: "M12 8 7.26 5.15" }], ["path", { d: "m12 8 4.74-2.85" }], ["path", { d: "M12 13.5V8" }]],
    ```
    `TOOL_ICONS` : `"base-ten": "boxes", // OH48 (#1)`.
  - `THIRD_PARTY_NOTICES.md` : `- Blocs de base dix (OH48) : \`boxes\`, lue au même commit \`7981a0798a\` par \`gh api\`, recopiée telle quelle.`
  - `ui/shortcuts.ts`, `MATHS_GESTURES`, après `fractions-color` :
    ```ts
      { id: "base-ten", label: "Blocs de base dix", touch: "Onglet Maths, « Blocs de base dix » : « Unité », « Dizaine » ou « Centaine », puis toucher la page à chaque bloc", keys: "− et + changent le bloc ; Entrée pose au centre de la vue" },
      { id: "base-ten-break", label: "Casser, Faire une dizaine", touch: "Sélection : une dizaine ou une centaine, « Casser » ; dix unités ou dix dizaines, « Faire une dizaine » ou « Faire une centaine »", keys: "Maj+F10, flèches jusqu'au bouton, Entrée" },
    ```
  - `ui/tool-options.ts` : `OptionKey` reçoit `"baseTen"` ; `OPTION_ORDER` : `"timesTable", "numberLine", "fractions", "baseTen",` ; `OPEN_BY_DEFAULT`, `DRAW` (`"base-ten"`), `BY_TOOL` : `"base-ten": ["baseTen"],` ; à la fin :
    ```ts
    /** OH48 (#31) : bloc posé à chaque toucher. */
    export const BLOCK_CHOICES: readonly RadioOption<"unit" | "ten" | "hundred">[] = [
      { value: "unit", label: "Unité" },
      { value: "ten", label: "Dizaine" },
      { value: "hundred", label: "Centaine" },
    ];
    ```
  - `ui/OptionsPanel.tsx` : ajouter `BLOCK_CHOICES` à l'import de `./tool-options` ; `LABEL` : `baseTen: "Bloc",` ; dans `bodies`, après `fractions` :
    ```tsx
        baseTen: () => (
          <RadioChoices keepFocus name="baseTenBlock" label={LABEL.baseTen} look="segment" options={BLOCK_CHOICES} valueAttr="data-option-value"
            value={maths().baseTen.block} choose={(v) => setMaths({ ...maths(), baseTen: { block: v } })} />
        ),
    ```

- [ ] **Étape 7 : tests des énumérations** —
  - `class-tools.test.ts` : la liste se termine par `["fractions", "Fractions"], ["base-ten", "Blocs de base dix"]]`.
  - `ClassToolsSheet.test.tsx` : `[…, "fractions", "base-ten"]` et `[…, "Fractions", "Blocs de base dix"]`.
  - `toolbar.test.ts:185` : `"base-ten"` entre `"arrow"` et `"diamond"`.
  - `profile-edit.test.ts:94`, `:101`, `:103` : `"base-ten"` après `"fractions"`.
  - `icons.test.ts` : `187` → `188` ; `19` → `20` ; `OH48_ICONS` reçoit `"boxes"` ; ajouter :
    ```ts
      it("OH48 : boxes recopiée de Lucide (7981a0798a), nommée dans la notice ; Blocs de base dix", () => {
        expect(TOOL_ICONS["base-ten" as keyof typeof TOOL_ICONS]).toBe("boxes");
        expect(ICONS["boxes"]).toHaveLength(12);
        expect(NOTICE).toContain("`boxes`");
      });
    ```
  - `tool-options.test.ts:164` : `"baseTen"` entre `"background"` et `"elastic"` ; ajouter :
    ```ts
      it("OH48 M10 (#7) : l'outil Blocs de base dix montre sa seule section, ouverte, après les Fractions", () => {
        expect(sectionsFor("base-ten", [], false)).toEqual(["baseTen"]);
        expect(OPTION_ORDER.indexOf("baseTen")).toBe(OPTION_ORDER.indexOf("fractions") + 1);
        expect(OPEN_BY_DEFAULT.has("baseTen")).toBe(true);
      });
    ```

- [ ] **Étape 8 : cas de la CLI** — `apps/cli/src/export.test.ts` : importer `import { BASE_TEN, blockKind } from "../../web/src/engine/maths/base-ten";` et `unitsOf` depuis `../../web/src/engine/maths/kind` ; dans le bloc OH48 :
```ts
  it("OH48 M10 — centaine, dizaine, unité : une étape chacune ; relues à l'identique ; reconnues (groupes imbriqués) ; PDF d'une page", async () => {
    const at = (block: "unit" | "ten" | "hundred") => ({ ...BASE_TEN, build: (...a: Parameters<typeof BASE_TEN.build>) => BASE_TEN.build(a[0], a[1], a[2], { ...a[3], opts: { ...a[3].opts, baseTen: { block } } }, a[4]) });
    const r = await mathsFile([{ kind: at("hundred"), at: [600, 540] }, { kind: at("ten"), at: [1200, 540] }, { kind: at("unit"), at: [1400, 300] }], DEFAULT_MATHS);
    expect(r.changes.map((c) => c?.ids.length)).toEqual([100, 10, 1]);
    expect(r.same).toBe(true);
    expect(unitsOf(r.back, r.backPage).map((u) => blockKind(r.back, u)).sort()).toEqual(["hundred", "ten", "unit"]);
    expect(r.code).toBe(0);
    expect(r.pdf?.pages).toBe(1);
    expect(r.pdf?.overlays[0]?.length ?? 0).toBeGreaterThan(0);
  });
```

- [ ] **Étape 9 : preuves** — `W(…)` de la section, `CLI`, `TSC web`, `TSC cli`, `VOC` : verts.

- [ ] **Étape 10 : commit et push**

```bash
cd /home/adminjd/.cache/tmp/oh48-clone && for f in apps/web/src/engine/maths/base-ten.ts apps/web/src/engine/maths/base-ten.test.ts apps/web/src/engine/maths/registry.ts apps/web/src/engine/maths/kind.test.ts apps/web/src/engine/engine.ts apps/web/src/engine/engine.test.ts apps/web/src/ui/object-bar.ts apps/web/src/ui/object-bar.test.ts apps/web/src/ui/item-state.ts apps/web/src/app/toolbar-host.ts apps/web/src/app/workspace.ts apps/web/src/toolbar.ts apps/web/src/toolbar.test.ts apps/web/src/class-tools.ts apps/web/src/class-tools.test.ts apps/web/src/ui/ClassToolsSheet.test.tsx apps/web/src/profile-edit.test.ts apps/web/src/ui/icons.ts apps/web/src/ui/icons.test.ts THIRD_PARTY_NOTICES.md apps/web/src/ui/shortcuts.ts apps/web/src/ui/tool-options.ts apps/web/src/ui/tool-options.test.ts apps/web/src/ui/OptionsPanel.tsx apps/cli/src/export.test.ts; do git add "$f"; done && git commit -m "feat(oh48): base-ten blocks (M10): nested groups, break and make a ten or a hundred in one step" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" && git push 2>&1 | tail -3
```

---

<a id="tache-t8"></a>
### Tâche T8 — M12 Monnaie : pièces et billets schématiques

**Objectif.** Livrer M12 (#35, #36, § 9, R2) : pièce = ellipse pleine + valeur écrite (`SetShapeLabel`) ; 1 € et 2 € =
anneau et cœur de deux couleurs, groupés ; billet = rectangle à coins arrondis plein + valeur + « pour jouer » ; pièces à
4 unités par mm, billets à 2 ; une face ; aucun élément de dessin officiel. Treize valeurs, − et + ; l'outil reste
choisi (#8) ; relu par sa forme et sa valeur écrite ; entrée de la boîte, icône `euro`, section « Valeur » (− valeur +,
treize valeurs ne tiennent pas dans un segment de 48 px, #37), Aide ; CLI : monnaie seule, puis **les cinq objets dans un
fichier** (S5).

**Fichiers.**
- Créer : `apps/web/src/engine/maths/money.ts`, `apps/web/src/engine/maths/money.test.ts`
- Modifier : `apps/web/src/engine/maths/registry.ts`, `apps/web/src/engine/maths/kind.test.ts`, `apps/web/src/toolbar.ts`, `apps/web/src/toolbar.test.ts`, `apps/web/src/class-tools.ts`, `apps/web/src/class-tools.test.ts`, `apps/web/src/ui/ClassToolsSheet.test.tsx`, `apps/web/src/profile-edit.test.ts`, `apps/web/src/ui/icons.ts`, `apps/web/src/ui/icons.test.ts`, `THIRD_PARTY_NOTICES.md`, `apps/web/src/ui/shortcuts.ts`, `apps/web/src/ui/tool-options.ts`, `apps/web/src/ui/tool-options.test.ts`, `apps/web/src/ui/OptionsPanel.tsx`, `apps/cli/src/export.test.ts`

**Interfaces.**
- Consomme (T1) : `MathsKind`, `DEFAULT_MATHS`, `INK`, `unitsOf`, `viewsIn`, `composeInsert` ; (T2) `stepper`, `maths()`, `setMaths(o)`, `mathsFile`, `flat`, `TIMES_TABLE` ; (T4) `NUMBER_LINE`, `readNumberLines` ; (T6) `FRACTIONS`, `readFractions` ; (T7) `BASE_TEN`, `blockKind`.
- Produit (`money.ts`) : `COIN_MM = 4`, `NOTE_MM = 2`, `PLAY_NOTE = "pour jouer"`, `interface MoneyValue { cents; label; kind: "coin" | "note"; w; h; fill; core?: { d; fill } }`, `MONEY_VALUES: readonly MoneyValue[]` (13), `moneyIndex(cents: number): number`, `moneyOf(label: string | undefined): MoneyValue | null`, `readMoney(doc, ids): MoneyValue | null`, `MONEY: MathsKind` ; `tool-options.ts` : `OptionKey` `"money"`.
- Réutilise : `apps/web/src/core/api.ts:153` — `SetShapeLabel { id, label }` (valeur écrite, texte de forme).
- Réutilise : `apps/web/src/ui/open-color.ts:8-24` — couleurs recopiées (bronze `#a18072`, or `#fab005`, gris `#ced4da`, nuances 200 des billets).
- Réutilise : `apps/web/src/class-tools.ts:20-44`, `apps/web/src/ui/tool-options.ts:12-60`, `apps/web/src/ui/OptionsPanel.tsx:349`, `apps/web/src/ui/shortcuts.ts:174-195` (étendus) ; `apps/cli/src/exporter.ts` (export).

**Contraintes (recopiées).**
- Dossier unique `/home/adminjd/.cache/tmp/oh48-clone`, sans worktree ; chaque commande commence par `cd /home/adminjd/.cache/tmp/oh48-clone &&`.
- TDD : test rouge d'abord.
- Preuve bornée, pas de `scripts/verifier.sh` ; `nice -n 19` ; aucun cargo.
- Commits en anglais, fichiers un par un, ligne `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, `git push` sans `--force`.
- Aucun changement de `crates/`, du Wasm, du format ; aucune marque : la valeur écrite et la forme suffisent.
- § 9 : jamais carte, drapeau, étoiles, portes, fenêtres, ponts, sigles, signature, faces nationales, ni le mot de la monnaie écrit en toutes lettres ; billets marqués « pour jouer ».
- Tactile d'abord ; contrôles neufs du panneau à 48 px.
- Vocabulaire interdit absent ; rien ajouté à `vocabulaire-dette.json`.
- Aucune dépendance nouvelle, aucun seuil relevé, `rb.css` inchangé.
- Une pose = une étape.
- M12 fusionnable seul.
- Rapport : une ligne `Réutilisation : …` par ligne « Réutilise : » ; signaler que l'aspect des pièces reste un point de décision de Jérôme (H1-6).

**Interdits.** Un total « 7,50 € » (hors périmètre) ; une réserve posée ; une image de pièce ou de billet réel.

**Test et commande bornée.**
- `W(src/engine/maths/money.test.ts src/engine/maths/kind.test.ts src/class-tools.test.ts src/ui/ClassToolsSheet.test.tsx src/toolbar.test.ts src/profile-edit.test.ts src/ui/icons.test.ts src/ui/tool-options.test.ts src/ui/OptionsPanel.test.tsx src/ui/HelpPanel.test.tsx src/ui/shortcuts.test.ts)` — au moins 8 lignes `OH48 M12`, aucune `FAIL`.
- `CLI` : noms `OH48 M12 — monnaie` et `OH48 M12 — les cinq objets` présents ; `TSC web`, `TSC cli`, `VOC`.

**Preuve visuelle.** Aucune dans la tâche (S5 de l'essai T9).

**Critère « terminé ».** Preuves vertes ; commit poussé.

**Étapes.**

- [ ] **Étape 1 : test rouge** — créer `apps/web/src/engine/maths/money.test.ts` :

```ts
import { describe, expect, it } from "vitest";
import type { ShapeElement } from "../../core/api";
import { fakeCore } from "../../core/fake-core";
import { composeInsert } from "../tools/compose";
import { DEFAULT_MATHS, type MathsEnv } from "./kind";
import { MONEY, MONEY_VALUES, moneyOf, PLAY_NOTE, readMoney } from "./money";
import { MATHS_KINDS } from "./registry";

const measure = (s: string, size: number): number => s.length * size * 0.6;
function pose(cents: number) {
  const doc = fakeCore.blank();
  const page = doc.pageIds()[0]!;
  const env: MathsEnv = { doc, page, opts: { ...DEFAULT_MATHS, money: { cents } }, measure };
  const ids = composeInsert({ doc, insert: (src) => doc.insertFragment(src, page, 0, 0) }, page, (add, fp, frag) => MONEY.build(add, fp, [500, 400], env, frag))!.ids;
  const shapes = ids.map((id) => doc.element(id) as ShapeElement);
  return { doc, page, env, ids, shapes };
}

describe("OH48 M12 monnaie (#35, #36, § 9, R2)", () => {
  it("OH48 M12 valeurs : treize, dans l'ordre ; pièces à 4 unités par mm, billets à 2", () => {
    expect(MONEY_VALUES.map((v) => v.label)).toEqual(["1 c", "2 c", "5 c", "10 c", "20 c", "50 c", "1 €", "2 €", "5 €", "10 €", "20 €", "50 €", "100 €"]);
    expect(MONEY_VALUES[0]).toMatchObject({ kind: "coin", w: 65, fill: "#a18072" });
    expect(MONEY_VALUES[7]).toMatchObject({ kind: "coin", w: 103, fill: "#ced4da", core: { fill: "#fab005" } });
    expect(MONEY_VALUES[8]).toMatchObject({ kind: "note", w: 240, h: 124, fill: "#e9ecef" });
    expect(MONEY_VALUES[12]).toMatchObject({ kind: "note", w: 294, h: 154, fill: "#b2f2bb" });
  });
  it("OH48 M12 pose 50 c : une ellipse or, valeur écrite ; une étape", () => {
    const s = pose(50);
    expect(s.shapes).toHaveLength(1);
    expect(s.shapes[0]!.shape).toMatchObject({ shape: "ellipse", fill: "#fab005", label: "50 c" });
    s.doc.undo();
    expect(s.doc.elementIds(s.page)).toHaveLength(0);
  });
  it("OH48 M12 pose 2 € : anneau gris et cœur or groupés, valeur sur le cœur", () => {
    const s = pose(200);
    expect(s.shapes).toHaveLength(2);
    expect(new Set(s.shapes.map((e) => e.group?.[0])).size).toBe(1);
    const core = s.shapes.find((e) => e.shape.label === "2 €")!;
    expect(core.shape.fill).toBe("#fab005");
    expect(s.shapes.find((e) => e !== core)!.shape.fill).toBe("#ced4da");
  });
  it("OH48 M12 pose 5 € : rectangle à coins arrondis, « 5 € » et « pour jouer » (§ 9)", () => {
    const s = pose(500);
    expect(s.shapes[0]!.shape).toMatchObject({ shape: "rect", w: 240, h: 124, fill: "#e9ecef", label: `5 €\n${PLAY_NOTE}` });
    expect(s.shapes[0]!.look?.roundness).toBe("round");
  });
  it("OH48 M12 lecture : moneyOf, readMoney ; une ellipse marquée « 5 € » n'est pas un billet ; find", () => {
    expect(moneyOf("2 €")?.cents).toBe(200);
    expect(moneyOf("5 €\npour jouer")?.cents).toBe(500);
    expect(moneyOf("1 c")?.cents).toBe(1);
    expect(moneyOf("3 €")).toBeNull();
    const s = pose(200);
    expect(readMoney(s.doc, s.ids)?.cents).toBe(200);
    expect(MONEY.find!(s.env)).toHaveLength(1);
    const odd = s.doc.apply({ type: "AddShape", page: s.page, shape: "ellipse", x0: 0, y0: 0, x1: 90, y1: 90, style: { color: "#1e1e1e", width: 2 }, fill: "#ffffff" }).ids[0]!;
    s.doc.apply({ type: "SetShapeLabel", id: odd, label: "5 €" });
    expect(readMoney(s.doc, [odd])).toBeNull();
  });
  it("OH48 M12 − et + : de 1 c à 100 €, bornés ; normalize ; registre ; l'outil reste", () => {
    expect(MONEY.step(DEFAULT_MATHS, 1).money.cents).toBe(200);
    expect(MONEY.step({ ...DEFAULT_MATHS, money: { cents: 1 } }, -1).money.cents).toBe(1);
    expect(MONEY.step({ ...DEFAULT_MATHS, money: { cents: 10000 } }, 1).money.cents).toBe(10000);
    expect(MONEY.normalize!({ ...DEFAULT_MATHS, money: { cents: 3 } }).money.cents).toBe(100);
    expect(MONEY.normalize!(DEFAULT_MATHS)).toBe(DEFAULT_MATHS);
    expect(MATHS_KINDS["money"]).toBe(MONEY);
    expect(MONEY.selectAfterTap).toBe(false);
  });
});
```
Lancer `W(src/engine/maths/money.test.ts)` : rouge.

- [ ] **Étape 2 : écrire `apps/web/src/engine/maths/money.ts`** :

```ts
/**
 * OH48 M12 (#35, #36, § 9, R2) : monnaie en euros, dessins schématiques propres à RoomBoard (aucun élément de dessin
 * officiel). Pièce : ellipse pleine + valeur écrite (texte de forme) ; 1 € et 2 € : anneau et cœur de deux couleurs,
 * groupés ; billet : rectangle à coins arrondis plein + valeur + « pour jouer » (non confondable). Pièces à 4 unités par
 * mm, billets à 2 ; une face. Relue par sa forme et sa valeur écrite (`readMoney`). Point de décision de Jérôme : H1-6.
 */
import type { CoreDocument, ShapeElement } from "../../core/api";
import { INK, unitsOf, viewsIn, type MathsKind } from "./kind";

export const COIN_MM = 4;
export const NOTE_MM = 2;
export const PLAY_NOTE = "pour jouer";
export interface MoneyValue {
  readonly cents: number;
  readonly label: string;
  readonly kind: "coin" | "note";
  readonly w: number;
  readonly h: number;
  readonly fill: string;
  readonly core?: { readonly d: number; readonly fill: string };
}
/** `OPEN_COLOR` (`ui/open-color.ts`), recopiées : bronze, or (jaune 600), gris 400 ; billets en nuance 200. */
const BRONZE = "#a18072";
const GOLD = "#fab005";
const SILVER = "#ced4da";
const coin = (cents: number, label: string, mm: number, fill: string): MoneyValue => ({ cents, label, kind: "coin", w: Math.round(mm * COIN_MM), h: Math.round(mm * COIN_MM), fill });
const bimetal = (cents: number, label: string, mm: number, ring: string, core: string): MoneyValue => ({ ...coin(cents, label, mm, ring), core: { d: Math.round(mm * COIN_MM * 0.7), fill: core } });
const note = (cents: number, label: string, wmm: number, hmm: number, fill: string): MoneyValue => ({ cents, label, kind: "note", w: wmm * NOTE_MM, h: hmm * NOTE_MM, fill });
/** #36 : diamètres et tailles réels (mm) des pièces et billets en euros. */
export const MONEY_VALUES: readonly MoneyValue[] = Object.freeze([
  coin(1, "1 c", 16.25, BRONZE), coin(2, "2 c", 18.75, BRONZE), coin(5, "5 c", 21.25, BRONZE),
  coin(10, "10 c", 19.75, GOLD), coin(20, "20 c", 22.25, GOLD), coin(50, "50 c", 24.25, GOLD),
  bimetal(100, "1 €", 23.25, GOLD, SILVER), bimetal(200, "2 €", 25.75, SILVER, GOLD),
  note(500, "5 €", 120, 62, "#e9ecef"), note(1000, "10 €", 127, 67, "#ffc9c9"), note(2000, "20 €", 133, 72, "#a5d8ff"),
  note(5000, "50 €", 140, 77, "#ffd8a8"), note(10000, "100 €", 147, 77, "#b2f2bb"),
]);
/** Rang de `cents` dans `MONEY_VALUES` ; une valeur inconnue : 1 € (rang 6). */
export const moneyIndex = (cents: number): number => {
  const i = MONEY_VALUES.findIndex((v) => v.cents === cents);
  return i < 0 ? 6 : i;
};

const build: MathsKind["build"] = (add, fp, at, env) => {
  const v = MONEY_VALUES[moneyIndex(env.opts.money.cents)]!;
  const x0 = at[0] - v.w / 2;
  const y0 = at[1] - v.h / 2;
  const style = { color: INK, width: 2 };
  if (v.kind === "note") {
    const id = add({ type: "AddShape", page: fp, shape: "rect", x0, y0, x1: x0 + v.w, y1: y0 + v.h, style, fill: v.fill, look: { roundness: "round" } }).ids[0];
    if (id === undefined) return null;
    add({ type: "SetShapeLabel", id, label: `${v.label}\n${PLAY_NOTE}` });
    return [id];
  }
  const outer = add({ type: "AddShape", page: fp, shape: "ellipse", x0, y0, x1: x0 + v.w, y1: y0 + v.h, style, fill: v.fill }).ids[0];
  if (outer === undefined) return null;
  if (v.core === undefined) {
    add({ type: "SetShapeLabel", id: outer, label: v.label });
    return [outer];
  }
  const r = v.core.d / 2;
  const inner = add({ type: "AddShape", page: fp, shape: "ellipse", x0: at[0] - r, y0: at[1] - r, x1: at[0] + r, y1: at[1] + r, style, fill: v.core.fill }).ids[0];
  if (inner === undefined) return null;
  add({ type: "SetShapeLabel", id: inner, label: v.label });
  add({ type: "Group", ids: [outer, inner] });
  return [outer, inner];
};

const LABEL = /^(\d+) (c|€)(?:\n|$)/;
/** Valeur écrite (« 2 € », « 5 €\npour jouer », « 50 c ») ; null si elle n'en est pas une. */
export function moneyOf(label: string | undefined): MoneyValue | null {
  const m = LABEL.exec(label ?? "");
  if (m === null) return null;
  const cents = Number(m[1]) * (m[2] === "€" ? 100 : 1);
  return MONEY_VALUES.find((v) => v.cents === cents) ?? null;
}
/** DA-2 : une pièce (ellipse ; 1 € et 2 € : deux ellipses groupées) ou un billet (rectangle) portant sa valeur. */
export function readMoney(doc: Pick<CoreDocument, "element">, ids: readonly string[]): MoneyValue | null {
  const vs = viewsIn(doc, ids);
  const labelled = vs.filter((v): v is ShapeElement => v.kind === "shape" && moneyOf(v.shape.label) !== null);
  if (labelled.length !== 1) return null;
  const v = moneyOf(labelled[0]!.shape.label)!;
  if (labelled[0]!.shape.shape !== (v.kind === "note" ? "rect" : "ellipse")) return null;
  return vs.length === (v.core === undefined ? 1 : 2) ? v : null;
}

export const MONEY: MathsKind = {
  id: "money",
  selectAfterTap: false,
  step: (o, d) => ({ ...o, money: { cents: MONEY_VALUES[Math.min(MONEY_VALUES.length - 1, Math.max(0, moneyIndex(o.money.cents) + d))]!.cents } }),
  normalize: (o) => {
    const cents = MONEY_VALUES[moneyIndex(o.money.cents)]!.cents;
    return cents === o.money.cents ? o : { ...o, money: { cents } };
  },
  build,
  find: (env) => unitsOf(env.doc, env.page).filter((u) => readMoney(env.doc, u) !== null),
};
```

- [ ] **Étape 3 : registre** — `registry.ts` : `import { MONEY } from "./money";`, ligne `money: MONEY` ; `kind.test.ts` : `toEqual(["times-table", "number-line", "fractions", "base-ten", "money"])`. `W(src/engine/maths/money.test.ts src/engine/maths/kind.test.ts)` : vert.

- [ ] **Étape 4 : registre de l'outil, icône, Aide, panneau** —
  - `toolbar.ts`, après `"base-ten"` : `money: { label: "Monnaie", choice: "money" },`
  - `class-tools.ts`, après la ligne `base-ten` : `{ item: tool("money"), tab: "maths" },`
  - `ui/icons.ts`, après `"boxes": …` : `"euro": [["path", { d: "M4 10h12" }], ["path", { d: "M4 14h9" }], ["path", { d: "M19 6a7.7 7.7 0 0 0-5.2-2A7.9 7.9 0 0 0 6 12c0 4.4 3.5 8 7.8 8 2 0 3.8-.8 5.2-2" }]],` ; `TOOL_ICONS` : `money: "euro", // OH48 (#1)`.
  - `THIRD_PARTY_NOTICES.md` : `- Monnaie (OH48) : \`euro\`, lue au même commit \`7981a0798a\` par \`gh api\`, recopiée telle quelle.`
  - `ui/shortcuts.ts`, `MATHS_GESTURES`, après `base-ten-break` :
    ```ts
      { id: "money", label: "Monnaie", touch: "Onglet Maths, « Monnaie » : − et + jusqu'à la pièce ou au billet, puis toucher la page ; billets marqués « pour jouer »", keys: "− et + changent la valeur ; Entrée pose au centre de la vue" },
    ```
  - `ui/tool-options.ts` : `OptionKey` reçoit `"money"` ; `OPTION_ORDER` : `"timesTable", "numberLine", "fractions", "baseTen", "money",` ; `OPEN_BY_DEFAULT`, `DRAW` (`"money"`), `BY_TOOL` : `money: ["money"],`.
  - `ui/OptionsPanel.tsx` : `import { MONEY_VALUES, moneyIndex } from "../engine/maths/money";` ; `LABEL` : `money: "Valeur",` ; dans `bodies`, après `baseTen` :
    ```tsx
        money: () => {
          const i = (): number => moneyIndex(maths().money.cents);
          return stepper("money.cents", "Valeur", () => MONEY_VALUES[i()]!.label, () => i() > 0, () => i() < MONEY_VALUES.length - 1,
            (d) => setMaths({ ...maths(), money: { cents: MONEY_VALUES[i() + d]!.cents } }));
        },
    ```

- [ ] **Étape 5 : tests des énumérations** — `class-tools.test.ts` : `…, ["base-ten", "Blocs de base dix"], ["money", "Monnaie"]]` ; `ClassToolsSheet.test.tsx` : `"money"` et `"Monnaie"` en fin de listes ; `toolbar.test.ts:185` : `"money"` entre `"line"` et `"number-line"` ; `profile-edit.test.ts:94`, `:101`, `:103` : `"money"` après `"base-ten"` ; `icons.test.ts` : `188` → `189`, `20` → `21`, `OH48_ICONS` reçoit `"euro"`, test `OH48 : euro recopiée de Lucide (7981a0798a), nommée dans la notice ; Monnaie` (TOOL_ICONS money → `euro`, 3 nœuds, `NOTICE` contient `` `euro` ``) ; `tool-options.test.ts:164` : `"money"` entre `"model3d"` et `"numberLine"`, et un test `OH48 M12 (#7)` : `sectionsFor("money", [], false)` vaut `["money"]`, `OPTION_ORDER.indexOf("money")` = `indexOf("baseTen") + 1`.

- [ ] **Étape 6 : cas de la CLI** — `apps/cli/src/export.test.ts` : importer `import { MONEY, readMoney } from "../../web/src/engine/maths/money";` ; dans le bloc OH48 :
```ts
  it("OH48 M12 — monnaie : 2 €, 50 c, 5 € : une étape chacun ; relus à l'identique ; reconnus ; PDF lisible (« pour jouer »)", async () => {
    const at = (cents: number) => ({ ...MONEY, build: (...a: Parameters<typeof MONEY.build>) => MONEY.build(a[0], a[1], a[2], { ...a[3], opts: { ...a[3].opts, money: { cents } } }, a[4]) });
    const r = await mathsFile([{ kind: at(200), at: [400, 400] }, { kind: at(50), at: [700, 400] }, { kind: at(500), at: [1100, 400] }], DEFAULT_MATHS);
    expect(r.changes.map((c) => c?.ids.length)).toEqual([2, 1, 1]);
    expect(r.same).toBe(true);
    expect(MONEY.find!(r.env).map((u) => readMoney(r.back, u)?.cents).sort((a, b) => a! - b!)).toEqual([50, 200, 500]);
    expect(r.code).toBe(0);
    expect(flat(r.pdf?.texts[0])).toContain("pourjouer");
  });
  it("OH48 M12 — les cinq objets dans un fichier (S5) : relus à l'identique, chacun reconnu, PDF lisible", async () => {
    const opts = { ...DEFAULT_MATHS, timesTable: { n: 7 }, fractions: { parts: 4, shape: "bar" as const, write: true }, baseTen: { block: "ten" as const }, money: { cents: 500 } };
    const r = await mathsFile([
      { kind: TIMES_TABLE, at: [200, 520] }, { kind: NUMBER_LINE, at: [1100, 150] }, { kind: FRACTIONS, at: [1100, 420] },
      { kind: BASE_TEN, at: [700, 600] }, { kind: MONEY, at: [1300, 800] },
    ], opts);
    expect(r.same).toBe(true);
    expect([TIMES_TABLE, NUMBER_LINE, FRACTIONS, BASE_TEN, MONEY].map((k) => k.find!(r.env).length)).toEqual([1, 1, 1, 1, 1]);
    expect(r.code).toBe(0);
    expect(r.pdf?.pages).toBe(1);
    const text = flat(r.pdf?.texts[0]);
    for (const w of ["21", "0/4", "pourjouer"]) expect(text).toContain(w);
  });
```

- [ ] **Étape 7 : preuves** — `W(…)`, `CLI`, `TSC web`, `TSC cli`, `VOC` : verts.

- [ ] **Étape 8 : commit et push**

```bash
cd /home/adminjd/.cache/tmp/oh48-clone && for f in apps/web/src/engine/maths/money.ts apps/web/src/engine/maths/money.test.ts apps/web/src/engine/maths/registry.ts apps/web/src/engine/maths/kind.test.ts apps/web/src/toolbar.ts apps/web/src/toolbar.test.ts apps/web/src/class-tools.ts apps/web/src/class-tools.test.ts apps/web/src/ui/ClassToolsSheet.test.tsx apps/web/src/profile-edit.test.ts apps/web/src/ui/icons.ts apps/web/src/ui/icons.test.ts THIRD_PARTY_NOTICES.md apps/web/src/ui/shortcuts.ts apps/web/src/ui/tool-options.ts apps/web/src/ui/tool-options.test.ts apps/web/src/ui/OptionsPanel.tsx apps/cli/src/export.test.ts; do git add "$f"; done && git commit -m "feat(oh48): money tool (M12): schematic coins and play notes, five-object CLI export case" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" && git push 2>&1 | tail -3
```

---

<a id="tache-t9"></a>
### Tâche T9 — Aide « Maths » consolidée, essai navigateur, captures 2x, verifier.sh

**Objectif.** Clore le lot : ligne d'Aide de la réserve (« Glisser une copie » du panneau d'options, R6) et tests de
l'Aide ; essai navigateur `scripts/essais/nombres-navigateur.mjs` (patron `geometrie-navigateur.mjs`) jouant S1 à S5 au
doigt (CDP touch) puis au clavier, bureau 1 280 × 800 et iPad 820 × 1 180, aller-retour du fichier, export PDF de
l'application et de la CLI (fichier des cinq objets), fichier d'avant le lot, marge Wasm, vocabulaire à l'écran ;
captures 2x « avant » (application d'avant le lot, `~/.cache/tmp/oh48-dist-avant`, T1) et « après » dans
`docs/design/captures/nombres/` ; ligne dans le bloc `--e2e` de `verifier.sh` et sa garde.

**Fichiers.**
- Créer : `scripts/essais/nombres-navigateur.mjs`, `docs/design/captures/nombres/*.png`
- Modifier : `apps/web/src/ui/shortcuts.ts`, `apps/web/src/ui/shortcuts.test.ts`, `apps/web/src/ui/HelpPanel.test.tsx`, `scripts/verifier.sh`, `scripts/tests/verifier-e2e.test.sh`

**Interfaces.**
- Consomme : les cinq outils (T2 à T8) ; sélecteurs : `[data-class-tool="<id>"]`, `[data-maths-step="<nom>:±1"]`, `[data-maths-value="<nom>"]` (T2), `[data-options] [data-option="<clé>"] [data-option-value="<v>"]`, `[data-object-bar] [data-selection-action="hide-cells|break-blocks|group-blocks"]` (T3, T7), `#stage[data-tool|data-selection|data-elements|data-camera]`.
- Produit : `MATHS_GESTURES` ligne `maths-stock` ; essai `nombres-navigateur` (code 0 réussi, 1 échec, 2 outil absent ; `--dist`, `--captures`, `--avant`, `--seulement S1,…`).
- Réutilise : `scripts/essais/geometrie-navigateur.mjs` — en-tête, aides et scénarios (lignes citées à l'étape 2).
- Réutilise : `scripts/essais/commun.mjs:13-17`, `:44` — `ROOT`, `DIST`, `MARGE_MIN_PRINCIPAL`, `serve`, `frames`, `item`, `clickItem`, `dropFile`.
- Réutilise : `scripts/essais/gestes.mjs:9-36`, `:88-104`, `:119`, `:146-152` — `BIN`, `newPage`, `attr`, `waitAttr`, `marquee`, `tapAt`, `opt`, `saved`.
- Réutilise : `apps/web/src/core/look.ts:35`, `:160` et `apps/web/src/ui/OptionsPanel.tsx:517-533` — « Glisser une copie » (réserve, #34, R6), sans changement.

**Contraintes (recopiées).**
- Dossier unique `/home/adminjd/.cache/tmp/oh48-clone`, sans worktree ; chaque commande commence par `cd /home/adminjd/.cache/tmp/oh48-clone &&`.
- TDD pour l'Aide (test rouge d'abord) ; l'essai est lui-même la preuve.
- Preuve bornée ; `scripts/verifier.sh` n'est pas lancé ici (l'orchestrateur le joue) ; builds sous `nice -n 19` ; aucun cargo.
- Commits en anglais, fichiers un par un, ligne `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, `git push` sans `--force`.
- Tactile d'abord, clavier ensuite ; cibles de 48 px vérifiées par l'essai (tuiles, pastilles, − et +).
- Vocabulaire interdit absent de l'écran (vérifié par l'essai) ; rien ajouté à `vocabulaire-dette.json`.
- Aucun seuil ni délai relevé (l'essai n'a aucune mesure de temps) ; aucune dépendance nouvelle.
- La CLI n'écrit que dans le dossier temporaire de l'essai.
- Rapport : une ligne `Réutilisation : …` par ligne « Réutilise : ».

**Interdits.** Toucher le code de l'application (sauf `shortcuts.ts`) ; lancer l'essai sous un verrou de build hérité ; écrire les captures ailleurs que dans `docs/design/captures/nombres/`.

**Test et commande bornée.**
- `W(src/ui/shortcuts.test.ts src/ui/HelpPanel.test.tsx)` puis la suite web complète : `cd /home/adminjd/.cache/tmp/oh48-clone && nice -n 19 pnpm --filter @roomboard/web exec vitest run 2>&1 | grep -E "FAIL|×|Test Files|Tests  " | tail -20` (inclut `zone-s6-banc.test.ts`, témoin S6, et `vocabulaire.test.ts`).
- Construction : `cd /home/adminjd/.cache/tmp/oh48-clone && nice -n 19 pnpm --filter @roomboard/web build 2>&1 | tail -5 && nice -n 19 pnpm --filter @roomboard/cli build 2>&1 | tail -5`.
- Essai après : `cd /home/adminjd/.cache/tmp/oh48-clone && nice -n 19 node scripts/essais/nombres-navigateur.mjs --captures docs/design/captures/nombres 2>&1 | tail -60` — motif : dernière ligne `nombres-navigateur : OK`, aucune ligne `échec —`.
- Essai avant : `cd /home/adminjd/.cache/tmp/oh48-clone && nice -n 19 node scripts/essais/nombres-navigateur.mjs --avant --dist /home/adminjd/.cache/tmp/oh48-dist-avant --captures docs/design/captures/nombres 2>&1 | tail -10` — motif : `nombres-navigateur (avant) : OK`.
- Garde : `cd /home/adminjd/.cache/tmp/oh48-clone && bash scripts/tests/verifier-e2e.test.sh 2>&1 | tail -5` — code 0.

**Preuve visuelle.** Lectures d'abord (lignes `lu — …` de l'essai, valeurs attendues) : `tuiles-maths=12`,
`tuiles-maths-avant-bureau=7`, `table-cases=121`, `droite-graduations=11`, `fraction-texte=2/4`, `blocs-casses=10`,
`billet=5 € pour jouer`, `cli-pdf-pages=1` au moins (fichier à deux pages : 2), `wasm-principal=<n>` ≤ 1 540 096. Puis
décrire au rapport les captures (2x) : `boite-maths-avant-{bureau,ipad}` (7 tuiles) et `boite-maths-{bureau,ipad}`
(12 tuiles, la dernière visible) ; `table-multiplication-{bureau,ipad}`, `table-cachee-{bureau,ipad}` (H1-3 : liserés
des cases montrées) ; `droite-graduee-bureau`, `droite-graduee-bond-bureau`, `droite-graduee-ipad` ; `fractions-bureau`,
`fractions-disque-bureau`, `fractions-ipad` ; `blocs-{bureau,ipad}`, `blocs-casser-{bureau,ipad}` ; `monnaie-{bureau,ipad}`
(H1-6, H1-7 : point de décision de Jérôme) ; `aide-maths-bureau`.

**Critère « terminé ».** Essais « avant » et « après » OK, captures présentes, garde verte, suite web verte, commit poussé.

**Étapes.**

- [ ] **Étape 1 : Aide (test rouge puis code)** — `apps/web/src/ui/shortcuts.test.ts`, dans `describe("OH48 : aide des nombres")` :
```ts
  it("OH48 MATHS_GESTURES : les lignes des nombres après la géométrie, ids uniques, geste et touche non vides", () => {
    const ids = ["times-table", "times-table-cell", "number-line", "number-line-point", "number-line-bond", "number-line-number", "fractions", "fractions-color", "base-ten", "base-ten-break", "money", "maths-stock"];
    const from = MATHS_GESTURES.findIndex((g) => g.id === "elastic") + 1;
    expect(MATHS_GESTURES.slice(from).map((g) => g.id)).toEqual(ids);
    expect(MATHS_GESTURES.slice(from).every((g) => g.label !== "" && g.touch !== "" && g.keys !== "")).toBe(true);
    expect(new Set(MATHS_GESTURES.map((g) => g.id)).size).toBe(MATHS_GESTURES.length);
  });
  it("OH48 MATHS_GESTURES : réserve par « Glisser une copie » du panneau d'options (R6) ; petites graduations bornées à 120 (R1)", () => {
    expect(MATHS_GESTURES.find((g) => g.id === "maths-stock")!.touch).toContain("Glisser une copie");
    expect(MATHS_GESTURES.find((g) => g.id === "number-line")!.touch).toContain("120");
  });
```
`apps/web/src/ui/HelpPanel.test.tsx`, après le test « OH47 Aide » :
```tsx
  it("OH48 Aide : le groupe Maths montre les cinq outils des nombres et la réserve ; X dans Outils", () => {
    render(() => <HelpPanel close={() => undefined} />);
    const text = (id: string) => document.querySelector(`[data-group='Maths'] [data-gesture-id='${id}']`)!.textContent!;
    for (const [id, label] of [["times-table", "Table de multiplication"], ["number-line", "Droite graduée"], ["fractions", "Fractions"], ["base-ten", "Blocs de base dix"], ["money", "Monnaie"], ["maths-stock", "Glisser une copie"]] as const) expect(text(id), id).toContain(label);
    expect(document.querySelector("[data-shortcut-id='tool-times-table'] kbd")!.textContent).toBe("X");
  });
```
Rouge, puis dans `ui/shortcuts.ts`, `MATHS_GESTURES`, après la ligne `money` :
```ts
  { id: "maths-stock", label: "Réserve à copier", touch: "Choisir un bloc ou une pièce, puis « Glisser une copie » dans le panneau d'options : chaque glisser en pose une copie", keys: "Tab jusqu'au panneau, « Glisser une copie », Espace" },
```
Vert : `W(src/ui/shortcuts.test.ts src/ui/HelpPanel.test.tsx)`.

- [ ] **Étape 2 : écrire `scripts/essais/nombres-navigateur.mjs`** — en-tête :
```js
#!/usr/bin/env node
// OH48 : nombres (cadrage docs/plans/oh48-nombres-cadrage.md, § 6, S1 à S5). Application construite servie en local,
// Chromium sans tête, deviceScaleFactor 2 ; au doigt (CDP touch) d'abord, au clavier ensuite ; bureau 1 280 × 800 et iPad
// 820 × 1 180. Patron : geometrie-navigateur.mjs (aides recopiées). Lu dans le DOM (#stage[data-*]) et dans le fichier
// enregistré (`roomboard run … --ops -`, état complet).
// Usage : node scripts/essais/nombres-navigateur.mjs [--dist <build>] [--captures <dossier>] [--avant] [--seulement Boite,S1,S2,S3,S4,S5,Aide]
// Code de sortie : 0 réussi, 1 échec, 2 outil absent.
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DIST, Echec, MARGE_MIN_PRINCIPAL, ROOT, clickItem, dropFile, frames, item, loadPlaywright, serve } from "./commun.mjs";
import { BIN, attr, marquee, newPage, opt, saved, tapAt, waitAttr } from "./gestes.mjs";
import { readLibs, readPdf } from "./fabriques/pdf.mjs";
```
Puis recopier **tels quels** de `scripts/essais/geometrie-navigateur.mjs` : lignes 22-47 (arguments, serveur, tailles, `check`, `lire`, `r1`, `wanted` ; remplacer `"geometrie-navigateur"` par `"nombres-navigateur"` et le préfixe `"geometrie-"` par `"nombres-"`), 50-56 (`shot`), 58-76 (`P`, `line`, `touch`, `drag`), 86-90 (`center`, `tap`, `tapPt`, `boxOf`, `wait`), 93-96 (`camera`, `stageAt`, `toPage`), 103-111 (`verts`, `closedOf`), 127-132 (`fullState`, `snap`), 136-150 (`openBox`, `pickTool`, `undo`, `redo`, `blur`), 157-172 (`freeArea`, `barBtn`, `focusBar`), 189-201 (`words`, `readWords`, `scenario`). Ajouter ensuite :
```js
const pdfLibs = async () => readLibs(createRequire(join(ROOT, "apps", "web", "package.json")));
async function exportPdf(page, name) {
  const dl = page.waitForEvent("download");
  await clickItem(page, "export-pdf");
  const file = join(tmp, name);
  await (await dl).saveAs(file);
  return readPdf(readFileSync(file), await pdfLibs());
}
const sameEls = (a, b) => JSON.stringify(a.map((e) => ({ ...e, id: 0 }))) === JSON.stringify(b.map((e) => ({ ...e, id: 0 })));
async function reopen(file, size, then) {
  const s = await newPage(browser, base, { scale: 2, size });
  try {
    await dropFile(s.page, "#stage", "nombres.roomboard", readFileSync(file), "application/octet-stream");
    await s.page.waitForFunction(() => Number(document.querySelector("#stage")?.getAttribute("data-elements")) >= 1, null, { timeout: 30000 });
    await frames(s.page);
    return await then(s);
  } finally { await s.ctx.close(); }
}
const tables = (els) => els.filter((e) => e.kind === "table");
const cellAt = (t, r, c) => t.table.cells.find((x) => x.row === t.table.rows[r].id && x.col === t.table.cols[c].id);
const opened = (t) => t.table.cells.filter((c) => c.shade != null && c.open === true).length;
const closed = (t) => t.table.cells.filter((c) => c.shade != null && c.open !== true).length;
function cellCenter(t, r, c) {
  let x = t.transform[4]; for (let k = 0; k < c; k++) x += t.table.cols[k].width;
  let y = t.transform[5]; for (let k = 0; k < r; k++) y += t.table.rows[k].height;
  return [x + t.table.cols[c].width / 2, y + t.table.rows[r].height / 2];
}
const named = (els, s) => els.filter((e) => e.kind === "text" && e.text.content === s);
const rectsOf = (els) => els.filter((e) => e.shape?.shape === "rect");
const groupsOf = (els) => Object.values(Object.groupBy(els.filter((e) => e.group?.[0]), (e) => e.group[0]));
const labelOf = (e) => e.shape?.label ?? "";
/** Grandes graduations d'une droite posée : sommets hauts des dents de ±14 (flèche à plus de trois points). */
function majorsOf(els) {
  const a = els.find((e) => e.shape?.shape === "arrow" && (e.shape.points?.length ?? 0) > 6);
  if (!a) return null;
  const v = verts(a); const y = v[0][1]; const xs = [];
  for (let i = 0; i + 1 < v.length; i++) if (Math.abs(v[i][0] - v[i + 1][0]) < 0.5 && Math.abs(v[i][1] - (y - 14)) < 0.5 && Math.abs(v[i + 1][1] - (y + 14)) < 0.5) xs.push(v[i][0]);
  return { y, xs };
}
const step = (name, d) => `[data-maths-step="${name}:${d}"]`;
const valueOf = async (page, name) => ((await page.textContent(`[data-maths-value="${name}"]`)) ?? "").trim();
async function stepTo(page, name, want, d = 1) { for (let k = 0; k < 30 && (await valueOf(page, name)) !== want; k++) await tap(page, step(name, d)); return valueOf(page, name); }
const keys = async (page, list) => { for (const k of list) { await page.keyboard.press(k); await frames(page); } };
const at = (free, fx, fy) => [free.x0 + (free.x1 - free.x0) * fx, free.y0 + (free.y1 - free.y0) * fy];
```
Scénarios (chaque `check` nomme ce qu'il prouve ; `suffix` = `""` au bureau, `-ipad` sinon) :
```js
async function avantCaptures() {
  for (const [tag, size] of Object.entries(SIZES)) {
    const s = await newPage(browser, base, { scale: 2, size });
    try { await openBox(s.page); const n = await s.page.locator("[data-class-tool]").count(); lire(`tuiles-maths-avant-${tag}`, n); check(n === 7, `avant ${tag} : sept tuiles dans l'onglet Maths (${n})`); await shot(s.page, `boite-maths-avant-${tag}`); }
    finally { await s.ctx.close(); }
  }
}
async function boite(tag) {
  await scenario(`Boîte ${tag}`, SIZES[tag], async ({ page }) => {
    await openBox(page);
    const ids = await page.locator("[data-class-tool]").evaluateAll((ts) => ts.map((t) => t.dataset.classTool));
    lire(`tuiles-maths${tag === "bureau" ? "" : "-ipad"}`, ids.length);
    check(ids.slice(-5).join(",") === "times-table,number-line,fractions,base-ten,money", `Boîte ${tag} : les cinq outils des nombres en fin d'onglet Maths`);
    await page.locator('[data-class-tool="money"]').scrollIntoViewIfNeeded();
    const b = await boxOf(page, '[data-class-tool="money"]');
    check(b.width >= 48 && b.height >= 48, `Boîte ${tag} : « Monnaie » visible, ${Math.round(b.width)} × ${Math.round(b.height)} px`);
    await readWords(page, "[data-class-tools]");
    await shot(page, `boite-maths-${tag}`);
  });
}
async function s1Doigt(tag) {
  await scenario(`S1 ${tag}`, SIZES[tag], async ({ page }) => {
    await pickTool(page, "times-table");
    const free = await freeArea(page);
    await tapPt(page, at(free, 0.5, 0.5));
    await waitAttr(page, "data-tool", "select");
    let t = tables((await snap(page, `s1-${tag}`)).elements)[0];
    lire(`table-cases${tag === "bureau" ? "" : "-ipad"}`, t.table.rows.length * t.table.cols.length);
    check(opened(t) === 100, `S1 ${tag} : table 10 × 10 posée et choisie, 100 produits montrés`);
    await shot(page, `table-multiplication-${tag}`);
    await tapPt(page, await toPage(page, cellCenter(t, 7, 8)));
    t = tables((await snap(page, `s1-78-${tag}`)).elements)[0];
    check(cellAt(t, 7, 8).open !== true, `S1 ${tag} : toucher 7 × 8 : caché`);
    await tap(page, barBtn("hide-cells"));
    t = tables((await snap(page, `s1-tout-${tag}`)).elements)[0];
    check(closed(t) === 100, `S1 ${tag} : « Tout cacher » : 100 cases cachées`);
    await tapPt(page, await toPage(page, cellCenter(t, 6, 9)));
    t = tables((await snap(page, `s1-69-${tag}`)).elements)[0];
    check(cellAt(t, 6, 9).open === true, `S1 ${tag} : toucher 6 × 9 : « 54 » réapparaît`);
    await shot(page, `table-cachee-${tag}`);
    await undo(page);
    t = tables((await snap(page, `s1-z-${tag}`)).elements)[0];
    check(closed(t) === 100, `S1 ${tag} : Ctrl+Z : caché de nouveau (une étape)`);
    const bar = await boxOf(page, "[data-object-bar]");
    check(bar !== null && bar.x >= 0 && bar.x + bar.width <= SIZES[tag].width, `S1 ${tag} : la barre de l'élément tient dans la largeur`);
    await readWords(page, "[data-object-bar]", "[data-options]");
  });
}
async function s1Clavier() {
  await scenario("S1 clavier", DESK, async ({ page }) => {
    await blur(page);
    await keys(page, ["x"]);
    await waitAttr(page, "data-tool", "times-table");
    await keys(page, Array(7).fill("+"));
    check((await valueOf(page, "timesTable.n")) === "7", "S1 clavier : X, + sept fois : « Table de 7 »");
    await keys(page, ["Enter"]);
    await waitAttr(page, "data-tool", "select");
    let sv = await snap(page, "s1k");
    const x0 = tables(sv.elements)[0].transform[4];
    check(cellAt(tables(sv.elements)[0], 2, 0).text === "7 × 3", "S1 clavier : Entrée : la table de 7 posée au centre et choisie");
    await keys(page, ["ArrowLeft"]);
    check(tables((await snap(page, "s1k-g")).elements)[0].transform[4] < x0, "S1 clavier : ← la déplace");
    await keys(page, ["Enter"]);
    await waitAttr(page, "data-tool", "table");
    await keys(page, ["ArrowDown", "ArrowDown", "Space"]);
    sv = await snap(page, "s1k-21");
    const t = tables(sv.elements)[0];
    check(cellAt(t, 2, 1).open !== true && opened(t) === 9, "S1 clavier : Entrée (outil Tableau), ↓ ↓ Espace : « 21 » caché");
    check(await reopen(sv.file, DESK, async (s2) => sameEls((await snap(s2.page, "s1k-retour")).elements, sv.elements)), "S1 : enregistré puis rouvert : mêmes cases cachées");
    const pdf = await exportPdf(page, "s1.pdf");
    check(pdf.pages >= 1, `S1 : export PDF de l'application (${pdf.pages} page)`);
  });
}
```
S2 à S5, Aide et le bloc final, dans le même style (valeurs attendues du cadrage § 6) :
- `s2()` (bureau) : `pickTool("number-line")` ; `stepTo("numberLine.end", "20")`, `stepTo("numberLine.step", "2")` ; `check` Début `"0"` ; `tap(opt("numberLine", "minor"))` (`aria-pressed="true"`), `tap(opt("numberLine", "hidden"))` ; toucher `at(free, 0.5, 0.3)` ; `majorsOf` : 11 graduations (`lire("droite-graduations", …)`), 11 textes à `look.opacity === 0` ; capture `droite-graduee-bureau` ; toucher `toPage([xs[2], y + 40])` → `named("4")[0].look?.opacity === undefined` ; toucher `toPage([xs[2] + 4, y − 16])` → `named("A")` ; `drag(toPage([xs[2], y]), toPage([xs[5], y]))` → `named("+6")` ; capture `droite-graduee-bond-bureau` ; `reopen(file)` : `pickTool("number-line")`, `drag` de `xs[5]` à `xs[2]` relus dans le fichier rouvert → `named("−6")` ; retour à la première page : `blur`, `keys(["ArrowRight", "ArrowRight", "ArrowRight", "Enter"])` → `named("B")` ; `keys(["b", "ArrowRight", "ArrowRight", "ArrowRight", "b"])` → deux `"+6"`.
- `s3()` (bureau) : `pickTool("fractions")`, `valueOf("fractions.parts") === "4"`, `tap(opt("fractions", "write"))`, toucher `at(free, 0.45, 0.15)` → 4 rectangles et `"0/4"` ; toucher le centre de trois parts → `"3/4"`, trois `fill === "#4dabf7"` ; retoucher la première → `"2/4"` (`lire("fraction-texte", "2/4")`) ; capture `fractions-bureau` ; `keys(["-", "Enter"])` → trois rectangles de largeur 200, bord gauche à 2 près de la première barre, plus bas ; `pickTool("fractions")`, `tap(opt("fractions", "disc"))`, `stepTo("fractions.parts", "8")`, toucher `at(free, 0.8, 0.7)` → `closedOf` : 8 ; `blur`, `keys(["ArrowRight", "ArrowRight", "Space"])` → une part du disque bleue ; capture `fractions-disque-bureau` ; `exportPdf` : au moins une page.
- `s4(tag)` (bureau puis iPad) : `pickTool("base-ten")` ; `tap(opt("baseTen", "hundred"))` + toucher `at(0.25, 0.45)`, `"ten"` + `at(0.6, 0.45)`, `"unit"` + trois touchers `at(0.75|0.82|0.89, 0.15)` → 113 rectangles ; capture `blocs-<tag>` ; `tap(item("select"))`, toucher une unité de la dizaine (`groupsOf` de taille 10) → `data-selection="10"`, `tap(barBtn("break-blocks"))` → 13 rectangles libres jaunes (`lire("blocs-casses", 10)`) ; `undo` → 3 libres ; `redo` ; `marquee` (souris, coordonnées relatives à `#stage`) autour des dix unités libres de la colonne → `data-selection="10"`, le bouton `group-blocks` dit « Faire une dizaine » (`aria-label` ou texte) → `tap` → une dizaine bleue ; toucher une unité de la centaine → `data-selection="100"`, « Casser » → onze groupes de 10 ; capture `blocs-casser-<tag>` ; barre de l'élément dans la largeur.
- `s4Clavier()` : `pickTool("base-ten")`, `blur`, `keys(["+"])` → `opt("baseTen", "ten")` `aria-checked="true"` ; `keys(["Enter"])` → `data-selection="10"` ; `focusBar(page, "break-blocks")` vrai ; `keys(["Enter"])` → 10 rectangles libres de plus.
- `s5(tag)` : `pickTool("money")` ; `stepTo("money.cents", "2 €")`, touchers `at(0.2, 0.3)` et `at(0.35, 0.3)` ; `stepTo("money.cents", "50 c", -1)` + `at(0.5, 0.3)` ; `stepTo("money.cents", "5 €")` + `at(0.75, 0.3)` → deux `labelOf === "2 €"`, un `"50 c"`, un rectangle dont le libellé commence par `"5 €"` et contient `"pour jouer"` (`lire("billet", …)` avec le saut de ligne remplacé par une espace) ; capture `monnaie-<tag>` ; Sélection : `drag` de la pièce de 50 c (plus bas de 80 px) → déplacée ; toucher une pièce de 2 € (`data-selection="2"`), `tap('[data-options] [data-option-value="drag-copy"]')`, `drag` → trois pièces de 2 € ; `reopen` → `sameEls` ; `exportPdf` ≥ 1 page. Au bureau seulement : `clickItem(page, "page-add")`, puis sur la page vide `pickTool("times-table")` + `tap(opt("timesTable", "one"))` + `stepTo("timesTable.n", "7")` + toucher `at(0.1, 0.5)` ; `number-line` + `at(0.62, 0.12)` ; `fractions` + `at(0.62, 0.45)` ; `base-ten` (Dizaine) + `at(0.95, 0.75)` ; `money` (`stepTo` « 5 € ») + `at(0.62, 0.8)` ; `snap` → `spawnSync("node", [BIN, "export", file, out])` code 0, `readPdf` : `lire("cli-pdf-pages", pages)`, au moins une superposition ; puis le fichier `crates/roomboard-core/tests/fixtures/socle-v1.roomboard` ouvert et réenregistré à l'identique (recopier `geometrie-navigateur.mjs:724-735`).
- `ipadCaptures()` : iPad, `pickTool("number-line")` + toucher `at(0.5, 0.3)` → capture `droite-graduee-ipad` ; `pickTool("fractions")` + `at(0.5, 0.7)` → capture `fractions-ipad` ; le panneau `[data-options]` tient dans 820 px.
- `aide()` : recopier `geometrie-navigateur.mjs:790-802`, mots attendus `["Table de multiplication", "Droite graduée", "Fractions", "Blocs de base dix", "Monnaie", "Glisser une copie"]`, capture `aide-maths-bureau`.
- Bloc final : recopier `geometrie-navigateur.mjs:804-836` en remplaçant les appels par `avantCaptures()` (si `--avant`) sinon `boite("bureau")`, `boite("ipad")`, `s1Doigt("bureau")`, `s1Doigt("ipad")`, `s1Clavier()`, `s2()`, `s3()`, `s4("bureau")`, `s4("ipad")`, `s4Clavier()`, `s5("bureau")`, `s5("ipad")`, `ipadCaptures()`, `aide()` (chacun sous `wanted(...)`), puis marge Wasm (`lire("wasm-principal", …)`) et vocabulaire interdit à l'écran (avec `pivot`), tels quels.

- [ ] **Étape 3 : `verifier.sh` et sa garde** — `scripts/verifier.sh`, après `echo "OH47 géométrie : OK"` :
```bash
  node scripts/essais/nombres-navigateur.mjs
  echo "OH48 nombres : OK"
```
`scripts/tests/verifier-e2e.test.sh`, après la garde de `geometrie-navigateur.mjs` :
```bash
# OH48 (nombres) : ligne à part, à la suite de l'essai d'OH47.
grep -q "scripts/essais/nombres-navigateur.mjs" scripts/verifier.sh || ko "nombres-navigateur absent de verifier.sh"
```

- [ ] **Étape 4 : construire, jouer, capturer** — commandes « Construction », « Essai après », « Essai avant », « Garde » de la section ; puis `ls docs/design/captures/nombres | wc -l` (au moins 24 fichiers). Un échec de l'essai qui révèle un défaut d'un outil : le corriger dans le module de l'outil avec un test rouge d'abord, et le signaler au rapport (tâche et fichier).

- [ ] **Étape 5 : commit et push**

```bash
cd /home/adminjd/.cache/tmp/oh48-clone && for f in apps/web/src/ui/shortcuts.ts apps/web/src/ui/shortcuts.test.ts apps/web/src/ui/HelpPanel.test.tsx scripts/essais/nombres-navigateur.mjs scripts/verifier.sh scripts/tests/verifier-e2e.test.sh; do git add "$f"; done && for f in docs/design/captures/nombres/*.png; do git add "$f"; done && git commit -m "test(oh48): numbers browser trial (S1-S5, touch then keyboard), 2x captures, help rows" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" && git push 2>&1 | tail -3
```
