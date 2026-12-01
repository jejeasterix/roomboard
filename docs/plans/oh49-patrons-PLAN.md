# Plan — M14 · Patrons du cube et du pavé (OH49, RoomBoard)

> Exécution : étage 3 de nouvelle-feature — l'orchestrateur lit la table, une tâche = sa section.

**Spec** : `~/.cache/tmp/oh49-notes/m14-cadrage.md` (décisions #1 à #10, DA-1, DA-2, S1 à S5). Branche `feat/oh49-patrons`,
partie de `feat/oh49-espace` (e22b918e). Durée visée : 1 h 15 (T1 25 min, puis T2 ∥ T3 35 min).

| id | titre | dépend de | fichiers touchés | worktree | subagent | preuve | scénario | section |
|----|-------|-----------|------------------|----------|----------|--------|----------|---------|
| T1 | Module pur : `unfold`, forme dépliée, `solidNet` | — | `apps/web/src/engine/maths/solids.ts`, `apps/web/src/engine/maths/solids.test.ts` | isolé | concepteur-critique (opus) | vitest `solids.test.ts` ≥ 8 tests `OH49 M14 …` verts + tsc 0 erreur | S1, S4, S5 | #tache-t1 |
| T2 | Vue three, séance, session (aperçu, écriture, page du patron) | T1 | `apps/web/src/platform/model-view.ts`, `apps/web/src/platform/model-view-three.ts`, `apps/web/src/platform/model-sessions.ts`, `apps/web/src/app/board-session.ts`, `apps/web/src/platform/model-view-three.test.ts`, `apps/web/src/platform/model-sessions.test.ts`, `apps/web/src/app/board-session.test.ts` | isolé | implementeur-tdd (sonnet) | vitest 3 fichiers ≥ 6 tests `OH49 M14 …` + tests M13 des interrupteurs verts + tsc | S1, S2, S4 | #tache-t2 |
| T3 | Panneau, App, Aide, essai navigateur | T1 (essai : T2 fusionnée) | `apps/web/src/ui/SolidBar.tsx`, `apps/web/src/ui/SolidBar.test.tsx`, `apps/web/src/ui/App.tsx`, `apps/web/src/ui/shortcuts.ts`, `apps/web/src/ui/rb.css`, `scripts/essais/solides-navigateur.mjs`, `docs/design/captures/espace/` | isolé | implementeur-tdd (sonnet) | vitest `SolidBar.test.tsx` ≥ 5 tests `OH49 M14 …` + `vocabulaire.test.ts` vert + essai `PATRON : OK` | S1, S2, S3, S4, S5 | #tache-t3 |

Vagues : **T1**, puis **T2 ∥ T3** (aucun fichier commun ; T3 ne voit la session que par `SolidControls`, figée ci-dessous).
L'essai navigateur de T3 (étape 5) se joue après la fusion de T2 et T3 dans la branche du lot.

## Carte des fichiers

| Fichier | Rôle dans M14 | Tâche |
|---|---|---|
| `engine/maths/solids.ts` | `unfold?`, `canUnfold`, `UNFOLD_STEP`, `NET_UNIT_CM`, forme dépliée dans `solidMesh`, GLB, `readSolid` tolérant, `solidNet` | T1 |
| `platform/model-view.ts` | `setUnfold?` facultatif | T2 |
| `platform/model-view-three.ts` | refait `solidRoot` à `t`, recentre, rayon | T2 |
| `platform/model-sessions.ts` | `unfold(id, t)` comme `look` | T2 |
| `app/board-session.ts` | `replaceSolid`, `setSolidUnfold`, `previewSolidUnfold`, `animateSolidUnfold`, `solidNetPage`, `UNITS_PER_CM` | T2 |
| `ui/SolidBar.tsx`, `ui/App.tsx`, `ui/shortcuts.ts`, `ui/rb.css` | boutons, réglette, Languettes, touches D ← →, Aide | T3 |
| `scripts/essais/solides-navigateur.mjs` | parties P1 à P4 (Patron) | T3 |

## Interfaces partagées (figées, recopiées dans chaque section)

```ts
// engine/maths/solids.ts (T1 produit ; T2, T3 consomment)
export interface SolidSpec { readonly v: 1; readonly kind: SolidKind; readonly size: readonly [number, number, number];
  readonly colored: boolean; readonly hidden: boolean; readonly unfold?: number }
export const canUnfold: (k: SolidKind) => boolean;          // cube, cuboid
export const UNFOLD_STEP = 0.25;
export const NET_UNIT_CM = 4;
export const UNFOLD_ONLY_NOTE = "Seuls le cube et le pavé se déplient.";
export type Seg = readonly [number, number, number, number]; // x1, y1, x2, y2 en cm, origine en haut à gauche
export interface SolidNet { readonly cut: readonly Seg[]; readonly fold: readonly Seg[]; readonly tabs: readonly Seg[];
  readonly w: number; readonly h: number; readonly label: string }
export function solidNet(s: SolidSpec, tabs: boolean): SolidNet | null;

// platform/model-view.ts (T2)
setUnfold?(m: LoadedModel, t: number): void;
// platform/model-sessions.ts (T2)
unfold(id: string, t: number): void;
// app/board-session.ts, BoardSession (T2 produit ; T3 consomme par App.tsx)
replaceSolid(next: SolidSpec): Promise<void>;     // interne
setSolidUnfold(t: number): Promise<void>;
previewSolidUnfold(t: number): Promise<void>;
animateSolidUnfold(to: 0 | 1): Promise<void>;
solidNetPage(tabs: boolean): boolean;

// ui/SolidBar.tsx (T3)
export interface SolidControls { toggleHidden(): void; toggleColored(): void; front(): void;
  unfold(to: 0 | 1): void; previewUnfold(t: number): void; commitUnfold(t: number): void;
  stepUnfold(d: -1 | 1): void; netPage(tabs: boolean): void }
```

Écart au cadrage, assumé : `SolidNet` porte un champ `tabs` à part (languettes en trait plein), pour que les tests
comptent 14 coupes, 5 plis et 7 languettes séparément ; le pied d'une languette passe de `cut` à `fold`. Le cadrage
(#9) dit « son pied devient un pli » : avec languettes, `cut` compte donc 7 bords de moins et `fold` 7 de plus.

## Global Constraints

- G1 · TDD : test rouge d'abord, vu rouge, puis vert. Noms de tests préfixés `OH49 M14 `.
- G2 · Commandes bornées, toujours depuis `<worktree>/apps/web` : `timeout 600 nice -n 19 npx vitest run <fichiers>` ;
  `timeout 600 nice -n 19 npx tsc --noEmit -p .`. Jamais `verifier.sh --e2e` dans une tâche.
- G3 · Rien dans `crates/` ni dans le cœur ; aucune commande ni format CLI neufs (D15 non déclenché, #10).
- G4 · Un solide replié (`unfold` absent ou 0) donne le GLB de M13 octet pour octet ; `v` reste 1.
- G5 · Chaque écriture = une étape d'annulation (`engine.replaceElement` ou `engine.insertPages`).
- G6 · Vocabulaire : Déplier, Replier, Patron, Languettes, page, taille réelle ; aucun mot de
  `apps/web/vocabulaire-interdit.json`, rien ajouté à `vocabulaire-dette.json` ; ni « 3D », « mesh », « rendu »,
  « caméra », « géométrie », « objet », « pixel », « pivot » à l'écran.
- G7 · Tactile d'abord : cibles ≥ 48 px, événements de pointeur ; chaque geste a sa touche, écrite dans l'Aide.
- G8 · Hors zone inchangé : relief importé, M13, empreinte S6 (`zone-s6-banc.test.ts`).
- G9 · Rapport en français, avec la ligne `Réutilisation : appelé <module>` ou `Réutilisation : écart — <pourquoi>`
  pour chaque module listé dans « Réutilise ».

---

### Tâche T1 — Module pur : `unfold`, forme dépliée, `solidNet`
<a id="tache-t1"></a>

**Objectif** : le réglage `unfold` du solide, sa forme dépliée (cube, pavé) et le patron 2D en cm, avec languettes.
Cadrage #1, #2, #3, #8, #9 ; DA-1.

**Fichiers** : `apps/web/src/engine/maths/solids.ts`, `apps/web/src/engine/maths/solids.test.ts`.

**Interfaces** (produit) : `SolidSpec.unfold?`, `canUnfold`, `UNFOLD_STEP`, `NET_UNIT_CM`, `UNFOLD_ONLY_NOTE`, `Seg`,
`SolidNet`, `solidNet` — signatures exactes au bloc « Interfaces partagées » ci-dessus, recopiées :
`export function solidNet(s: SolidSpec, tabs: boolean): SolidNet | null` (null hors cube et pavé).
- Réutilise : `engine/maths/solids.ts:190` — `solidMesh(s: SolidSpec): SolidMesh` (étendu, même signature).
- Réutilise : `engine/maths/solids.ts:232` — `solidGlb(s: SolidSpec): Uint8Array` (étendu : `unfold` écrit si > 0).
- Réutilise : `engine/maths/solids.ts:270` — `readSolid(bytes: Uint8Array): SolidSpec | null` (étendu, tolérant).

**Tests rouges d'abord** (`solids.test.ts`, nouveau `describe("OH49 M14 — patrons")`) :
1. `OH49 M14 GLB replié : solidGlb(defaultSolid("cube")) identique à M13` — empreinte (sha256 ou octets) relevée
   **avant toute modification** sur la tête de `feat/oh49-espace`, écrite en dur dans le test. Effet de bord « GLB d'un
   solide replié » (S5).
2. `OH49 M14 lecture : unfold 0,5 relu ; absent, −1, 2, NaN, "x" lus comme 0 (absent du spec)` (#1).
3. `OH49 M14 canUnfold : vrai pour cube et pavé seulement` (#3, S5).
4. `OH49 M14 forme à 1 : six faces dans le plan z = −côté/2, boîte 3 × 4 côtés (croix)` (S1, #2).
5. `OH49 M14 forme à 0,5 : face arrière fixe, faces voisines tournées de 45°, arêtes face par face` (S2, #2).
6. `OH49 M14 forme à 0 : solidMesh identique à celui sans unfold` (S5, chemin M13 inchangé).
7. `OH49 M14 patron du cube : 16 × 12 cm, 14 coupes, 5 plis, légende « Patron du cube · arête 4 cm »` — sans languettes (S4).
8. `OH49 M14 languettes du cube : 7 languettes de 0,8 cm à 45°, chaque pied devenu pli, tout dans 29,7 × 16,7 cm` (S4, #9).
9. `OH49 M14 patron du pavé : 14,4 × 12,8 cm, légende « Patron du pavé · 6,4 cm × 4 cm × 3,2 cm », grand côté horizontal` (S4, #8).
10. `OH49 M14 solidNet hors cube et pavé : null` (S5).

**Commande** : `cd <worktree>/apps/web && timeout 600 nice -n 19 npx vitest run src/engine/maths/solids.test.ts`
→ attendu : `Tests  N passed`, N ≥ 18 (M13 + M14), dont les 10 noms `OH49 M14` ; puis
`timeout 600 nice -n 19 npx tsc --noEmit -p .` → aucune ligne `error TS`.

**Contraintes** (recopiées) : G1, G2, G3, G4, G6 (légendes), G9.

**Patron à ne pas reprendre** : `polyhedron` (`solids.ts:153-168`) partage les sommets et tire les arêtes uniques du
solide ; dépliée, chaque face porte **ses** quatre sommets et **ses** quatre arêtes (une arête coupée apparaît deux fois,
#2). Ne pas non plus tirer `solidNet` d'un dessin à part : il projette la forme à `unfold = 1` (une source, DA-1),
puis tourne d'un quart pour mettre le grand côté à l'horizontale (H1-3). Référence : `solids.ts:190-226` (ordre des
faces du pavé `:196-209`), `solids.ts:270-288` (lecture tolérante actuelle).

**Pièges** :
- Croix : arrière fixe (z−) ; haut, bas, gauche, droite pendus à l'arrière ; avant pendu au haut. Rotation `unfold × 90°`
  autour de l'arête-charnière ; l'avant compose sa rotation à celle du haut.
- `solidGlb` n'écrit `unfold` que si > 0 (clé absente sinon) : ordre des clés des extras inchangé, sinon test 1 rouge.
- `readSolid` : valeur non finie ou hors [0, 1] → champ **absent** (pas `unfold: 0`), pour que l'aller-retour d'un M13 reste égal.
- Paires de languettes : même arête du solide replié, deux places sur le patron ; une seule languette par paire
  (7), toujours du même côté choisi de façon stable (premier rencontré), trapèze vers l'extérieur de la face.
- `solidSilhouette` (polyèdres : vide) n'est pas touché ; constat d'import `platform/model3d-import` non aggravé.

**Interdits** : aucun autre fichier ; pas de nouveau module ; ne pas renommer d'export M13.

**Terminé quand** : les 10 tests `OH49 M14` et les tests M13 du fichier passent, tsc propre, empreinte du test 1
relevée avant le premier changement (dire dans le rapport la valeur et le commit où elle a été prise).

**Étapes** :
1. Relever l'empreinte de `solidGlb(defaultSolid("cube"))` et du pavé ; écrire le test 1 (vert attendu), commit.
2. Écrire les tests 2 et 3, voir rouge ; ajouter `unfold?`, `canUnfold`, lecture tolérante, écriture si > 0 ; vert.
3. Écrire les tests 4 à 6, voir rouge ; forme dépliée face par face dans `solidMesh` (branche `unfold > 0` seulement) ; vert.
4. Écrire les tests 7 à 10, voir rouge ; `solidNet` (projection à 1, quart de tour, cm via `NET_UNIT_CM`, languettes) ; vert.
5. tsc ; commit `feat(oh49): M14 module pur des patrons`.

---

### Tâche T2 — Vue three, séance, session
<a id="tache-t2"></a>

**Objectif** : aperçu en direct du dépliage dans la séance three ouverte, écriture d'un état en une étape, animation
700 ms, page imprimable du patron en une étape. Cadrage #4, #5, #7, #8 ; DA-2.

**Fichiers** : `apps/web/src/platform/model-view.ts`, `apps/web/src/platform/model-view-three.ts`,
`apps/web/src/platform/model-sessions.ts`, `apps/web/src/app/board-session.ts`, et leurs tests
`platform/model-view-three.test.ts`, `platform/model-sessions.test.ts`, `app/board-session.test.ts`.

**Interfaces** :
- Consomme (T1) : `SolidSpec.unfold?`, `canUnfold(k)`, `solidNet(s, tabs): SolidNet | null`, `SolidNet { cut, fold, tabs, w, h, label }`, `SOLID_EDGE`.
- Produit : `ModelView.setUnfold?(m: LoadedModel, t: number): void` ; `ModelSessions.unfold(id: string, t: number): void` ;
  dans `BoardSession` : `setSolidUnfold(t: number): Promise<void>`, `previewSolidUnfold(t: number): Promise<void>`,
  `animateSolidUnfold(to: 0 | 1): Promise<void>`, `solidNetPage(tabs: boolean): boolean` ; interne
  `replaceSolid(next: SolidSpec): Promise<void>` ; constante `UNITS_PER_CM = PAGE_WIDTH / 29.7`.
- Réutilise : `platform/model-view-three.ts:179` — `solidRoot(spec)` (appelé avec `{ ...spec, unfold: t }`, ancien arbre libéré par `disposeTree`).
- Réutilise : `platform/model-sessions.ts:121` — `look(id, v)` (même patron pour `unfold`).
- Réutilise : `app/board-session.ts:873` — corps de `setSolidOption` déplacé dans `replaceSolid(next)` ; `setSolidOption` l'appelle.
- Réutilise : `app/board-session.ts:916-930` — patron `viewSolid` (dernier `t` demandé seul écrit).
- Réutilise : `core/api.ts:626` — `CoreDocument.extract` ; `engine.ts:2313` — `engine.insertPages` ; `engine.ts:2606` — `engine.showPage`.
- Réutilise : `engine/maths/kind.ts:120` — `addCenteredText(add, fp, cx, top, label, 24, SOLID_EDGE, measure)`.

**Tests rouges d'abord** :
1. `model-view-three.test.ts` — `OH49 M14 setUnfold refait la forme, la recentre et agrandit le rayon` (S1, S2).
2. `model-sessions.test.ts` — `OH49 M14 unfold redessine la séance ouverte, ignoré pour un autre id` (S2).
3. `board-session.test.ts` — `OH49 M14 setSolidUnfold : une étape, unfold 0,5 relu, même place, même vue, Ctrl+Z replié` (S1, S2).
4. `board-session.test.ts` — `OH49 M14 appuis rapides fusionnés : seul le dernier t s'écrit` (#5).
5. `board-session.test.ts` — `OH49 M14 animateSolidUnfold(1) : une seule étape ; reduced-motion sans aperçu intermédiaire` (S1).
6. `board-session.test.ts` — `OH49 M14 solidNetPage : page paysage après la courante, montrée, une étape, 14 + 5 + 7 lignes groupées avec la légende, arête = 4 × 1920 / 29,7 unités` (S4).
7. `board-session.test.ts` — `OH49 M14 solidNetPage sans languettes : 14 + 5 lignes ; prisme choisi : false, rien posé` (S4, S5).

**Commande** : `cd <worktree>/apps/web && timeout 600 nice -n 19 npx vitest run src/platform/model-view-three.test.ts src/platform/model-sessions.test.ts src/app/board-session.test.ts`
→ attendu : `Tests  N passed`, 0 failed, les 7 noms `OH49 M14` présents, et les tests M13 des interrupteurs
(`setSolidOption`, à garder verts : effet de bord « setSolidOption passe par replaceSolid ») inchangés ; puis
`timeout 600 nice -n 19 npx tsc --noEmit -p .` → aucune ligne `error TS`.

**Contraintes** (recopiées) : G1, G2, G3, G5, G8, G9.

**Pièges** :
- `setUnfold?` est **facultatif** : les fausses vues des tests existants restent valides ; l'appel se fait par `view.setUnfold?.(m, t)`.
- `previewSolidUnfold` n'écrit rien (aperçu à `input`) ; seule `setSolidUnfold` écrit (relâché, D, flèche, fin d'animation).
- `animateSolidUnfold` : `requestAnimationFrame` sur 700 ms puis **une** écriture ; `matchMedia("(prefers-reduced-motion: reduce)")` → écriture directe. Une animation lancée pendant une autre remplace la cible.
- `replaceSolid` garde la garde « changé d'ailleurs pendant l'attente » (`stateOf(sel.id) !== base`) et l'avis `SOLID_NO_WEBGL`.
- `solidNetPage` : un seul appel `engine.insertPages` (doc extrait → `SetPageMode` paysage → `AddShape` `line` par segment,
  plis et pieds de languette `look.strokeStyle: "dashed"`, navy `SOLID_EDGE`, épaisseur 2 → légende → `Group`) ; jamais
  deux étapes. Échelle : `UNITS_PER_CM` seule source (H1-2). Avis après pose : « Patron posé sur une page neuve :
  exportez en PDF et imprimez en taille réelle (100 %). »
- Ne pas toucher `pdf-export.ts`, `engine.ts`, `api.ts` (PR 155 les modifie).

**Interdits** : fichiers de `ui/` (T3) ; tout fichier hors liste.

**Terminé quand** : 7 tests `OH49 M14` verts, tests M13 des trois fichiers verts, tsc propre, rapport avec les lignes `Réutilisation`.

**Étapes** :
1. Test 1 rouge ; `setUnfold?` dans `model-view.ts`, mise en œuvre three ; vert.
2. Test 2 rouge ; `unfold` dans `model-sessions.ts` ; vert.
3. Déplacer le corps de `setSolidOption` dans `replaceSolid` ; tests M13 verts (refactor sans changement).
4. Tests 3 et 4 rouges ; `setSolidUnfold` avec fusion des appuis ; vert.
5. Test 5 rouge ; `previewSolidUnfold`, `animateSolidUnfold` ; vert.
6. Tests 6 et 7 rouges ; `UNITS_PER_CM`, `solidNetPage` ; vert. tsc ; commit `feat(oh49): M14 dépliage et page du patron`.

---

### Tâche T3 — Panneau, App, Aide, essai navigateur
<a id="tache-t3"></a>

**Objectif** : « Déplier » / « Replier », réglette 0 à 100 %, « Languettes », « Patron à imprimer » dans le panneau du
solide ; touches D, ← → dans le panneau ; lignes de l'Aide ; essai au doigt puis au clavier avec captures 2x.
Cadrage #3, #4, #6, #9, #10.

**Fichiers** : `apps/web/src/ui/SolidBar.tsx`, `apps/web/src/ui/SolidBar.test.tsx`, `apps/web/src/ui/App.tsx`,
`apps/web/src/ui/shortcuts.ts`, `apps/web/src/ui/rb.css`, `scripts/essais/solides-navigateur.mjs`,
captures dans `docs/design/captures/espace/`.

**Interfaces** :
- Consomme (T1) : `canUnfold`, `UNFOLD_STEP`, `UNFOLD_ONLY_NOTE`, `SolidSpec.unfold?`.
- Consomme (T2, par `App.tsx` seulement) : `board.animateSolidUnfold(to)`, `board.previewSolidUnfold(t)`,
  `board.setSolidUnfold(t)`, `board.solidNetPage(tabs)`. T3 peut compiler avant T2 : si tsc rouge sur ces seuls noms,
  le noter, ne rien bouchonner dans `board-session.ts`.
- Produit : `SolidControls` étendu (signature au bloc partagé) ; `stepUnfold(d)` = `setSolidUnfold(clamp(round4(unfold + d × UNFOLD_STEP)))`.
- Réutilise : `ui/panel-keys.ts:12` — `panelKeyDown({ d, arrowleft, arrowright })` sur la racine de `SolidBar`.
- Réutilise : `ui/IconButton.tsx` — `LabelButton` ; réglette d'opacité `ui/OptionsPanel.tsx:785-795` (même forme).

**Tests rouges d'abord** (`SolidBar.test.tsx`) :
1. Réécrire `:36-40` : `OH49 M14 Prisme : « Déplier » grisé, phrase « Seuls le cube et le pavé se déplient. »` (S5 ; effet de bord « Déplier n'est plus grisé »).
2. `OH49 M14 cube replié : « Déplier » actif appelle unfold(1) ; déplié (unfold 1) : « Replier » appelle unfold(0), réglette à 100` (S1).
3. `OH49 M14 réglette : input → previewUnfold(0,5), change → commitUnfold(0,5) une fois` (S2).
4. `OH49 M14 clavier dans le panneau : D → unfold(1) puis unfold(0) ; → → ← → stepUnfold(1, 1, −1) ; touches arrêtées (stopPropagation), réglette comprise` (S3 ; effet de bord « ← → et D dans le panneau »).
5. `OH49 M14 Languettes allumé par défaut ; « Patron à imprimer » appelle netPage(true), puis netPage(false) une fois éteint` (S4).
6. Flèches hors du panneau : aucune ligne neuve ; `engine.test.ts` (cas M13) à garder vert.

**Commande** : `cd <worktree>/apps/web && timeout 600 nice -n 19 npx vitest run src/ui/SolidBar.test.tsx src/vocabulaire.test.ts src/engine/zone-s6-banc.test.ts src/engine/engine.test.ts`
→ attendu : `Tests  N passed`, 0 failed, les 5 noms `OH49 M14` présents ; puis `timeout 600 nice -n 19 npx tsc --noEmit -p .`
(après la fusion de T2 : aucune ligne `error TS`).

**Preuve visuelle** (étape 5, après fusion de T2 et T3, build de `apps/web` fait par l'orchestrateur ou présent) :
`cd <worktree> && timeout 900 nice -n 19 node scripts/essais/solides-navigateur.mjs --seulement P1,P2,P3,P4 --captures docs/design/captures/espace`
→ attendu : dernière ligne `PATRON : OK`, 0 `ÉCHEC`. Lectures avant les images :
- P1 (doigt) : Déplier touché → `[data-solid="unfold"]` lit « Replier », réglette `value="100"` ; Ctrl+Z → `unfold` absent dans `roomboard state`.
- P2 (doigt) : réglette glissée à la moitié, relâchée → fichier enregistré relu `unfold 0.5`, une étape ; rouvert : réglette 50.
- P3 (clavier) : Tab jusqu'au panneau, D → 100, D → 0, → → → 50, ← → 25 ; Tab hors du panneau, → → solide tourné de 15°.
- P4 : « Patron à imprimer » → une page de plus, page courante = la neuve, 26 lignes (14 + 5 + 7) ; Languettes éteintes → 19.
Captures 2x à décrire dans le rapport : `m14-deplie-moitie.png`, `m14-croix.png`, `m14-page-patron.png` (bureau et iPad 820 px).

**Contraintes** (recopiées) : G1, G2, G6, G7 (réglette et boutons ≥ 48 px de haut, `rb.css`), G8, G9.
Lignes de `MATHS_GESTURES` (`shortcuts.ts:176`) : « Déplier, Replier » (bouton ; D dans le panneau du solide),
« Déplier pas à pas » (curseur ; ← → dans le panneau), « Patron à imprimer » (bouton ; Tab puis Entrée).

**Pièges** :
- `panelKeyDown` laisse passer une réglette (`inEditable` faux) : bien, les flèches de la réglette native sont prises et arrêtées par le panneau (#6) ; ne pas y ajouter d'exception.
- D sur la page reste au Losange : ne rien ajouter à `keys.ts` ni `TOOL_KEYS`.
- `UNFOLD_NOTE` remplacé par `UNFOLD_ONLY_NOTE` (T1), montré seulement hors cube et pavé.
- Languettes : signal local du panneau (réglage de séance, jamais dans le solide) ; il survit au remontage du panneau
  après une écriture (nouvel id) : le garder dans `App.tsx`, pas dans `SolidBar`.
- Focus clavier rendu après remontage : réutiliser `rememberKeyboardPress` / `data-solid` (ids `unfold`, `unfold-range`, `tabs`, `net`).
- Essai : parties nommées `P1` à `P4` pour ne pas heurter `S1` à `S5` de M13 ; lancé seul, pas pendant un e2e (charge).

**Interdits** : `app/`, `platform/`, `engine/maths/` (T1, T2) ; `vocabulaire-dette.json`.

**Terminé quand** : 5 tests `OH49 M14` verts, `vocabulaire.test.ts`, `zone-s6-banc.test.ts`, `engine.test.ts` verts,
tsc propre après fusion de T2, essai `PATRON : OK` avec ses lectures et 3 captures décrites.

**Étapes** :
1. Tests 1 et 2 rouges ; boutons Déplier/Replier, phrase ; vert.
2. Test 3 rouge ; réglette (pas 5 %, 48 px) ; vert.
3. Test 4 rouge ; `panelKeyDown` sur la racine ; vert. Test 5 rouge ; Languettes, Patron à imprimer ; vert.
4. `App.tsx` (contrôles neufs), `shortcuts.ts` (Aide), `rb.css` ; tsc ; commit `feat(oh49): M14 panneau du patron`.
5. Après fusion de T2 : parties P1 à P4 de l'essai, lancement, captures ; commit `test(oh49): M14 essai navigateur`.

## Couverture du cadrage

| Scénario | Tâches et tests |
|---|---|
| S1 Déplier au doigt | T1 test 4 ; T2 tests 1, 3, 5 ; T3 test 2, essai P1 |
| S2 Curseur | T1 test 5 ; T2 tests 2, 3 ; T3 test 3, essai P2 |
| S3 Clavier | T3 test 4, essai P3 |
| S4 Patron à imprimer | T1 tests 7 à 9 ; T2 tests 6, 7 ; T3 test 5, essai P4 |
| S5 Autres solides et existant | T1 tests 1, 3, 6, 10 ; T2 test 7 ; T3 tests 1, 6 |

Non couvert par un test automatique : la mesure dans le PDF exporté (page 842 × 473,6 pt, arête 113,4 pt ± 0,5, S4) ;
couverte par l'échelle `UNITS_PER_CM` (T2 test 6) et `pdf-export.ts:6-8` inchangé. L'orchestrateur peut l'ajouter à P4 s'il reste du temps.
