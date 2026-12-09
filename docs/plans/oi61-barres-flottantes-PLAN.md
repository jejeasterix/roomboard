# OI61 — Barres flottantes, déplaçables et repliables — plan d'exécution

> Exécution : étage 3 de nouvelle-feature — l'orchestrateur lit la table, une tâche = sa section.

**But :** toutes les barres montrées au tableau (outils, Pages et Calques, menu ☰, historique, barre de droite, barres en bande) et le panneau d'options deviennent des îlots qui se déplacent, s'aimantent et se replient au doigt, à la souris et au clavier, sans toucher au profil ni au fichier.

**Architecture :** un seul modèle, celui de L2 (`Island`, `IslandLayer`, `island-place.ts`, `device-settings.ts`). Le geste est extrait d'`Island.tsx` dans `ui/island-motion.ts` (DA-2), partagé par `Island` et `OptionsPanel`. Les bandes deviennent des îlots au tableau par `startOf(bar)` (DA-4) ; la remise passe par un compteur `epoch` ajouté à la clé de `IslandLayer` (DA-3).

**Pile :** TypeScript, SolidJS, Vitest, Playwright (Chromium), CSS de `rb.css`.

**Spec :** `docs/plans/oi61-barres-flottantes-cadrage.md`

**Dossier unique :** `/home/adminjd/.cache/tmp/oi61-clone`, branche `feat/oi61-barres-flottantes`. Les tâches s'exécutent l'une après l'autre dans ce dossier, dans l'ordre de la table.

**Budget :** environ 2 h 10 d'exécution (T1 15 min, T2 35, T3 25, T4 15, T5 15, T6 25).

## Table des tâches

| id | titre | dépend de | fichiers touchés | worktree | subagent | preuve | scénario | section |
|----|-------|-----------|------------------|----------|----------|--------|----------|---------|
| T1 | Calculs de place, d'aimantation et d'orientation ; champ `orient` | — | apps/web/src/ui/island-place.ts, apps/web/src/ui/island-place.test.ts, apps/web/src/device-settings.ts, apps/web/src/device-settings.test.ts, apps/web/src/app/island-watch.ts, apps/web/src/app/island-watch.test.ts | (partagé) | implementeur-tdd | vitest 3 fichiers verts, ≥ 1 test `snapIsland`, `orientAfterDrop`, `startOf`, `orient` ; tsc 0 erreur | S2, S4 | #tache-t1 |
| T2 | `island-motion.ts` et `Island`/`IslandLayer` généralisés | T1 | apps/web/src/ui/island-motion.ts (neuf), apps/web/src/ui/island-motion.test.ts (neuf), apps/web/src/ui/Island.tsx, apps/web/src/ui/Island.test.tsx, apps/web/src/ui/icons.ts, apps/web/src/ui/icons.test.ts, apps/web/src/ui/App.test.tsx (ligne du nombre de poignées seulement) | (partagé) | concepteur-critique | vitest `island-motion.test.ts`, `Island.test.tsx`, `App.test.tsx`, `icons.test.ts` verts, ≥ 1 test `Échap`, `chevron`, `epoch` ; tsc 0 erreur | S1, S2, S3 | #tache-t2 |
| T3 | Bandes converties, « Remettre les barres à leur place », Réglages, éditeur | T2 | apps/web/src/ui/App.tsx, apps/web/src/ui/App.test.tsx, apps/web/src/toolbar.ts, apps/web/src/toolbar.test.ts, apps/web/src/toolbar-profiles.ts, apps/web/src/toolbar-profiles.test.ts, apps/web/src/app/toolbar-host.ts, apps/web/src/app/toolbar-host.test.ts, apps/web/src/ui/SettingsPanel.tsx, apps/web/src/ui/SettingsPanel.test.tsx, apps/web/src/ui/ProfileEditor.tsx, apps/web/src/ui/ProfileEditor.test.tsx, apps/web/src/ui/icons.ts | (partagé) | implementeur-tdd | vitest 6 fichiers verts, ≥ 1 test `bars-reset`, `Barres`, `bande gauche devient un îlot`, `annotation reste en bande` ; tsc 0 erreur | S4, S5 | #tache-t3 |
| T4 | Panneau d'options mobile | T3 | apps/web/src/ui/OptionsPanel.tsx, apps/web/src/ui/OptionsPanel.test.tsx | (partagé) | implementeur-tdd | vitest `OptionsPanel.test.tsx`, `OptionsPanel.link.test.tsx` verts, ≥ 1 test `poignée des options` ; tsc 0 erreur | S1 | #tache-t4 |
| T5 | Design, rangement sans défilement, Aide « Barres » | T4 | apps/web/src/ui/rb.css, apps/web/src/ui/rb-css.test.ts, apps/web/src/ui/shortcuts.ts, apps/web/src/ui/shortcuts.test.ts, apps/web/src/ui/HelpPanel.tsx, apps/web/src/ui/HelpPanel.test.tsx | (partagé) | implementeur-tdd | vitest 3 fichiers verts, ≥ 1 test `BAR_GESTURES`, `coarse`, `data-orient` ; `rb-css.test.ts:257-273` verts sans retouche | S2, S3 | #tache-t5 |
| T6 | Essai navigateur OI61 et essais existants revus | T5 | scripts/essais/oi61-barres-navigateur.mjs (neuf), scripts/verifier.sh, scripts/essais/design-l2-navigateur.mjs, scripts/essais/restes-personnalisation-1-navigateur.mjs, scripts/essais/c1-profils-navigateur.mjs, scripts/essais/design-l1-navigateur.mjs, scripts/essais/design-l3-navigateur.mjs | (partagé) | implementeur-tdd | `node scripts/essais/oi61-barres-navigateur.mjs` affiche `OI61 : OK` et S1…S5 ; 5 essais revus verts ; captures 2x | S1, S2, S3, S4, S5 | #tache-t6 |

Ordre : T1 → T2 → T3 → T4 → T5 → T6. Aucune tâche en parallèle (un seul dossier).

## Carte des fichiers

| fichier | responsabilité | tâche |
|---|---|---|
| `apps/web/src/ui/island-place.ts` | calculs purs : `startOf`, `snapIsland`, `orientAfterDrop`, `Orient`, `SnapEdges`, `Corners.beside` | T1 |
| `apps/web/src/device-settings.ts` | `IslandState.orient` facultatif | T1 |
| `apps/web/src/app/island-watch.ts` | `MOVES` gagne `data-orient`, `data-moved` | T1 |
| `apps/web/src/ui/island-motion.ts` (neuf) | geste, clavier, repli, écriture, aimantation, orientation (DA-2) | T2 |
| `apps/web/src/ui/Island.tsx` | `Island` (toutes les barres mobiles, chevron, réouverture, `data-orient`, `data-moved`, `data-front`, `origin`), `IslandLayer` (`epoch`, voies partagées, origines de coin, `startOf`) | T2 |
| `apps/web/src/ui/icons.ts` | `grip-horizontal`, `chevron-right` (T2) ; `bars-reset` dans `ACTION_ICONS` (T3) | T2, T3 |
| `apps/web/src/ui/App.tsx` | bandes → îlots au tableau, `resetBars`, `epoch` | T3 |
| `apps/web/src/toolbar.ts`, `toolbar-profiles.ts`, `app/toolbar-host.ts` | action `bars-reset` | T3 |
| `apps/web/src/ui/SettingsPanel.tsx` | section « Barres » | T3 |
| `apps/web/src/ui/ProfileEditor.tsx` | titre « Place de départ : <barre> » | T3 |
| `apps/web/src/ui/OptionsPanel.tsx` | poignée, glisser, position gardée sous `options` | T4 |
| `apps/web/src/ui/rb.css` | `data-orient`, `data-moved`, `data-front`, poignée 48 px au doigt, rangement en colonnes/rangées, chevrons latéraux | T5 |
| `apps/web/src/ui/shortcuts.ts`, `HelpPanel.tsx` | `BAR_GESTURES`, section « Barres » | T5 |
| `scripts/essais/oi61-barres-navigateur.mjs` (neuf), `scripts/verifier.sh` | essai S1…S5, branché dans `--e2e` | T6 |

## Global Constraints

- G1 Vocabulaire à l'écran : aucun mot de `apps/web/vocabulaire-interdit.json` (« îlot » n'apparaît jamais à l'écran) ; rien n'est ajouté à `apps/web/vocabulaire-dette.json`.
- G2 Tactile d'abord : cibles ≥ 48 × 48 px au doigt (`(any-pointer: coarse)`), événements de pointeur seulement (`startPointerGesture`), jamais de glisser HTML5 (`draggable`, `dragstart`) ; tout geste a son équivalent clavier.
- G3 Aucun changement du cœur Rust (`crates/`), du format `.roomboard`, du format `.rbprofile` (`PROFILE_MINOR` inchangé, champ `dock` relu, jamais réécrit), ni du profil de chantier ; CLI non touchée.
- G4 Aucun seuil ni délai relevé, aucun test sauté (`.skip`, `.only`, `xit` interdits), aucun attendu affaibli hors de ceux que le cadrage nomme.
- G5 Fond des îlots `var(--rf-white)` opaque, aucun flou (`backdrop-filter` interdit) ; `rb-css.test.ts:257-259` et `:267-273` restent verts sans retouche.
- G6 Icônes Lucide, trait 1,5 ; jetons de la charte seulement (rayon 12, filet `--rf-gray-300`, ombre `--rf-shadow-hover`).
- G7 Commits en anglais, auteur `jejeasterix <jejeasterix@users.noreply.github.com>`, message terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; `git add` fichier par fichier (jamais `-A`, `--all`, `.`), jamais `commit -a`, jamais de push forcé.
- G8 Ne pas toucher aux boutons ni à la largeur de la barre Pages (OI60 en cours) : `SideBar.tsx` et `SideBar.test.tsx` ne changent pas.
- G9 Libellés exacts : « Déplacer la barre », « Replier la barre », « Déplier la barre », « Remettre les barres à leur place », section « Barres », « Déplacer les options ».

## Review Focus

1. Valeur d'appareil déjà écrite `{x, y, collapsed}` sans `orient`, ou `orient` illisible (« diag », nombre) : relue à l'identique, `orient` absent (D5). Test : T1, `parseIsland garde une valeur sans orient` et `orient illisible compte comme absent`.
2. Glisser interrompu par Échap ou `pointercancel` : l'îlot revient au départ, aucune écriture sur l'appareil (D7, S2). Test : T2, `Échap pendant le glisser rend la place de départ sans écrire`.
3. Fenêtre rétrécie puis rendue : position rebornée à l'affichage, jamais réécrite (D11, S4). Test : T2, `redimensionner reborne sans réécrire`.
4. « Remettre les barres à leur place » n'efface que le profil montré et `options`, pas les positions d'un autre profil (D6, D18, H7). Test : T3, `resetBars efface le profil montré seulement`.
5. Panneau des profils ouvert : la poignée de l'îlot d'outils ne bouge rien, les autres îlots restent mobiles (D19). Test : T2, `panneau des profils ouvert : outils figés, historique mobile`.

---

### Tâche T1 — Calculs de place, d'aimantation et d'orientation ; champ `orient`
<a id="tache-t1"></a>

**Objectif :** ajouter à `island-place.ts` les fonctions pures `startOf`, `snapIsland`, `orientAfterDrop`, le champ `Corners.beside` ; ajouter `orient` à `IslandState` ; réveiller `fitTop` sur `data-orient`, `data-moved`. Décisions : D3, D4, D5, D10, D12, D16 ; scénarios S2, S4.

**Fichiers :**
- Modifier : `apps/web/src/ui/island-place.ts` (`:36-73`, `:87-120` `laneOf`, `:143`)
- Modifier : `apps/web/src/device-settings.ts` (`:84-88` `IslandState`, `:119-145` `parseIsland`, `islandText`)
- Modifier : `apps/web/src/app/island-watch.ts` (`:9-16` `MOVES`)
- Tests : `apps/web/src/ui/island-place.test.ts`, `apps/web/src/device-settings.test.ts`, `apps/web/src/app/island-watch.test.ts`

**Interfaces :**
- Consomme : `anchorOf(bar: Toolbar): Anchor` (`island-place.ts:62`), `EDGE = 16`, `placeIsland`, `Toolbar` (`toolbar.ts`, champs `dock`, `role`).
- Produit :
  - `export type Orient = "h" | "v";`
  - `export interface SnapEdges { readonly x: "start" | "end" | null; readonly y: "start" | "end" | null }`
  - `export const SNAP_REACH = 24;`
  - `export function startOf(bar: Toolbar): { readonly anchor: Anchor; readonly orient: Orient }` — `floating` → `{ anchor: anchorOf(bar), orient: anchor.startsWith("side-") ? "v" : "h" }` ; `top` → `top-center`/`h` ; `bottom` → `bottom-center`/`h` ; `left` → `side-start`/`v` ; `right` → `side-end`/`v`.
  - `export function snapIsland(p: Point, size: Box, area: Box, reach = SNAP_REACH): { readonly at: Point; readonly edges: SnapEdges }` — chaque axe seul : si `p.x − EDGE ≤ reach` (et ≥ −reach), `x = EDGE`, `edges.x = "start"` ; si `area.w − EDGE − (p.x + size.w)` dans `[−reach, reach]`, `x = area.w − EDGE − size.w`, `edges.x = "end"` ; idem en y ; sinon inchangé, `null`.
  - `export function orientAfterDrop(cur: Orient, edges: SnapEdges): Orient` — `x` seul aimanté → `"v"` ; `y` seul aimanté → `"h"` ; les deux ou aucun → `cur`.
  - `Corners` gagne `readonly beside?: number` ; `laneOf` pour `side-start` ajoute `beside` à `x`, pour `side-end` le retranche ; pour `top-center`/`bottom-center`, `above` est lu comme voie déjà prise (le second passe dessous en haut, dessus en bas).
  - `IslandState` gagne `readonly orient?: Orient | null` (type `Orient` importé de `ui/island-place.ts` ou recopié comme union locale si l'import crée un cycle) ; `island()` et `setIsland()` gardent leur signature.
- Réutilise : `apps/web/src/ui/island-place.ts:62` — `anchorOf(bar: Toolbar): Anchor` (étendu par `startOf`).
- Réutilise : `apps/web/src/ui/island-place.ts:70`, `:126` — `sideCorners`, `belowAbove` ; `Corners` étendu de `beside?: number`.
- Réutilise : `apps/web/src/device-settings.ts:84`, `:156-158` — `IslandState`, `island(profileId, barId)`, `setIsland(profileId, barId, s)` (étendus de `orient`).
- Réutilise : `apps/web/src/app/island-watch.ts` — `MOVES` étendu, `watchIslands` inchangé.
- Rapport : une ligne `Réutilisation : appelé <module>` ou `Réutilisation : écart — <pourquoi>` par ligne ci-dessus.

**Tests rouges à écrire d'abord :**
- `island-place.test.ts` :
  - `startOf : bande left → side-start vertical` : `startOf({…bar, dock: "left"})` vaut `{ anchor: "side-start", orient: "v" }` ; idem `right` → `side-end`/`v`, `top` → `top-center`/`h`, `bottom` → `bottom-center`/`h`.
  - `startOf : flottante garde anchorOf` : barre `floating` rôle `history` → `anchor === anchorOf(bar)`, `orient: "h"` ; rôle `pages` → `side-start`/`v`.
  - `snapIsland : 14 px de la marge colle à 16` (S2) : `snapIsland({x: 30, y: 300}, {w: 200, h: 48}, {w: 1280, h: 800})` → `at.x === 16`, `edges.x === "start"`, `at.y === 300`, `edges.y === null`.
  - `snapIsland : au-delà de 24 px rien ne bouge` : `x: 16 + 25` → `at.x === 41`, `edges.x === null`.
  - `snapIsland : bord bas` : `{x: 600, y: 800 − 16 − 48 − 10}` → `at.y === 800 − 16 − 48`, `edges.y === "end"`.
  - `snapIsland : coin` : les deux axes collés, `edges` `{x: "start", y: "start"}`.
  - `orientAfterDrop : bord gauche seul → v ; bas seul → h ; coin ou libre → inchangé` (quatre assertions).
  - `laneOf : deux îlots side-start posés côte à côte` : `beside: 72` → `lane.x === EDGE + 72`.
  - `laneOf : second îlot top-center passe dans la voie suivante` (H13).
- `device-settings.test.ts` :
  - `setIsland puis island garde orient` : écrit `{at: {x: 10, y: 20}, collapsed: true, orient: "v"}`, relit l'identique.
  - `parseIsland garde une valeur sans orient` : `localStorage["roomboard.ilot.p.b"] = '{"x":10,"y":20,"collapsed":false}'` → `{at: {x:10,y:20}, collapsed: false}` et `orient` absent ou `null` (Review Focus 1).
  - `orient illisible compte comme absent` : `"orient":"diag"` → `orient` absent, `at` gardé.
- `island-watch.test.ts` : `MOVES contient data-orient et data-moved`.

**Commande bornée :**
```bash
cd /home/adminjd/.cache/tmp/oi61-clone/apps/web && npx vitest run src/ui/island-place.test.ts src/device-settings.test.ts src/app/island-watch.test.ts --reporter=verbose 2>&1 | grep -E "✓|×|FAIL|Tests " | tail -40
cd /home/adminjd/.cache/tmp/oi61-clone && npx tsc --noEmit -p apps/web 2>&1 | tail -20
```
Preuve : `Tests  N passed`, N ≥ 12, aucun `FAIL`, noms `snapIsland : 14 px de la marge colle à 16`, `parseIsland garde une valeur sans orient` présents ; tsc sans sortie. Tests à garder verts : `layout.test.ts`, `ProfileEditor.test.tsx` (`MOVABLE_ROLES` gardé) — à lancer aussi : `npx vitest run src/ui/layout.test.ts src/ui/ProfileEditor.test.tsx 2>&1 | tail -5`.

**Contraintes (recopiées) :**
- G3 Aucun changement du cœur Rust, du format `.roomboard`, du format `.rbprofile`, ni du profil ; clé `roomboard.ilot.<profil>.<barre>` inchangée (`islandKey`).
- G4 Aucun seuil ni délai relevé, aucun test sauté, aucun attendu affaibli.
- G7 Commits en anglais, auteur `jejeasterix <jejeasterix@users.noreply.github.com>`, fin `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, `git add` fichier par fichier.
- G8 `SideBar.tsx` et le champ `width` de `SidebarState` (OI60) ne changent pas.

**Interdits :** toucher `Island.tsx` (T2) ; renommer `MOVABLE_ROLES` (seul son commentaire change : « ne se pose pas dans un coin ») ; aimantation entre îlots.

**Terminé quand :** les tests ci-dessus passent, tsc est propre, un commit `feat(oi61): snap, orientation and start place for islands` est fait.

**Étapes :**
- [ ] Écrire les tests rouges des trois fichiers ; les lancer : échec attendu `startOf is not a function` / `snapIsland is not exported`.
- [ ] Ajouter `Orient`, `SnapEdges`, `SNAP_REACH`, `startOf`, `snapIsland`, `orientAfterDrop`, `Corners.beside` dans `island-place.ts` ; commentaire de `MOVABLE_ROLES` revu.
- [ ] Étendre `IslandState`, `parseIsland` (lit `orient` si `"h"` ou `"v"`, sinon l'ignore), `islandText` (écrit `orient` seulement s'il est défini).
- [ ] Ajouter `data-orient`, `data-moved` à `MOVES`.
- [ ] Lancer la commande bornée et tsc : verts.
- [ ] Commit (G7) : `git add` de chacun des 6 fichiers.

---

### Tâche T2 — `island-motion.ts` et `Island`/`IslandLayer` généralisés
<a id="tache-t2"></a>

**Objectif :** extraire le geste d'`Island.tsx:296-343` dans `ui/island-motion.ts` (DA-2) avec aimantation et orientation ; rendre toutes les barres mobiles (poignée, chevron selon D14, bouton de réouverture à l'icône de l'outil actif), îlots de coin hors du flux une fois déplacés (DA-1), avant-plan, remise par `epoch` (DA-3), voies partagées (D16), place de départ par `startOf` (D3). Décisions : D1, D3, D6, D7, D9, D9 bis, D10, D11, D12, D13, D14, D15, D16, D17, D19, D20 ; scénarios S1, S2, S3.

**Fichiers :**
- Créer : `apps/web/src/ui/island-motion.ts`, `apps/web/src/ui/island-motion.test.ts`
- Modifier : `apps/web/src/ui/Island.tsx` (`:26` `GRIP_LABEL`, `:83` `ChromeButton` exporté, `:119-380` `Island`, `:382-578` `IslandLayer`)
- Modifier : `apps/web/src/ui/icons.ts` (`:47`, `:77`, `:128`, `:141` : `grip-horizontal`, `chevron-right`, Lucide @7981a0798a, ISC, trait 1,5)
- Modifier : `apps/web/src/ui/icons.test.ts` (nouvelles icônes connues)
- Modifier : `apps/web/src/ui/Island.test.tsx` (`:60-68`, `:110-135`)
- Modifier : `apps/web/src/ui/App.test.tsx` — seulement `:1615` : `[data-island-grip]` passe de 2 à 5 (outils, pages, menu, panneaux, historique)

**Patron à ne pas reprendre (concepteur-critique) :**
- Ne pas recopier `startDrag`/`onGripKey`/`toggle`/`write` dans un second composant : référence `apps/web/src/ui/Island.tsx:296-343`. Le seul geste vit dans `island-motion.ts` ; `Island` et, en T4, `OptionsPanel` l'appellent.
- Ne pas lire `anchorOf(bar)` dans `Island`/`IslandLayer` : remplacer par `startOf(bar).anchor` à `Island.tsx:350` (`data-anchor`), `:449-456` (`free`, `byAnchor`, `sides`, `island()`) et `:529`. Sinon une bande `left` tombe en coin `top-end`.
- Ne pas remonter les îlots de coin pendant le geste : `data-moved="1"` les sort du flux (DA-1), posés en px de la case moins l'origine du groupe (`top-start {16,16}`, `top-end {area.w − 16 − endBox.w, 16}`, `bottom-start {16, area.h − 16 − bottomBox.h}`).
- `equals` du `<Show keyed>` (`Island.tsx:522`) compare `a[0]` **et** `a[1]` ; sinon `epoch` ne recrée rien.

**Interfaces :**
- Consomme (T1) : `Orient`, `SnapEdges`, `snapIsland(p, size, area, reach?)`, `orientAfterDrop(cur, edges)`, `startOf(bar)`, `Corners.beside`, `IslandState.orient`.
- Produit :
  - `ui/island-motion.ts` :
    ```ts
    export interface IslandMotionOptions {
      readonly store?: IslandStore; readonly profileId: string; readonly id: string;
      readonly start: { readonly collapsed: boolean; readonly orient: Orient };
      readonly shown: () => Point | null;          // position affichée (déplacée ou de départ)
      readonly place: (p: Point) => Point;         // borne à la case (placeIsland)
      readonly area: Accessor<Box>; readonly size: Accessor<Box>;
      readonly locked?: () => boolean;             // D19 : panneau des profils ouvert
      readonly reorients?: boolean;                // D12 (3) : barres de boutons seulement
      readonly onDone?: () => void;                // Entrée/Échap clavier : focus rendu à la scène
    }
    export interface IslandMotion {
      readonly at: Accessor<Point | null>; readonly drag: Accessor<Point | null>;
      readonly collapsed: Accessor<boolean>; readonly orient: Accessor<Orient>; readonly front: Accessor<boolean>;
      onGripDown(e: PointerEvent): void; onGripKey(e: KeyboardEvent): void;
      home(): void; toggle(): void; expand(): void; stop(): void;
    }
    export function createIslandMotion(o: IslandMotionOptions): IslandMotion;
    ```
    Glisser : `startPointerGesture(e, { move, finish })` ; `move` → `snapIsland(place(p0 + delta))` affiché dans `drag` ; lâcher → écrit `{at, collapsed, orient}` (orientation par `orientAfterDrop` si `reorients`) ; Échap pendant le glisser ou `pointercancel` → `drag` à `null`, aucune écriture. Clavier : `nudge` (16 / 64 px), borné par `place`, sans aimantation ; Début → `home()` (efface `at`) ; Entrée ou Échap → `onDone()`, position gardée. `front` passe à `true` au premier appui ou à la prise au clavier.
  - `Island.tsx` : `export function gripLabel(start: Anchor | "options"): string` remplace la constante (D9 bis : centré → « Déplacer la barre (flèches ; Maj : grand pas ; Début : recentrer) » ; coin ou côté → « Déplacer la barre (flèches ; Maj : grand pas ; Début : remettre à sa place) » ; `"options"` → « Déplacer les options (flèches ; Maj : grand pas ; Début : remettre à sa place) ») ; `GRIP_LABEL` garde la valeur centrée pour les appels existants.
  - `export function ChromeButton(...)` exporté tel quel.
  - `IslandProps` gagne `origin?: Accessor<Point>` ; l'îlot porte `data-orient="h|v"` (barres de boutons), `data-moved="1"` si déplacé ou en glisser, `data-front="1"` si dernier touché.
  - `IslandLayerProps` gagne `epoch?: Accessor<number>` ; clé `[profileId, epoch]`.
  - Chevron : dernier bouton, `chevron-up` (h), `chevron-left` (`side-start`), `chevron-right` (`side-end`) ; absent si moins de 3 boutons visibles (D14). Replié : poignée + bouton `data-island-collapse`, libellé « Déplier la barre », icône `iconFor(item, stateIcon)` de l'outil actif de la barre, sinon du premier élément visible (D13). Pages garde ses onglets repliés.
  - Poignée : icône `grip` en horizontal, `grip-horizontal` en vertical (D7).
- Réutilise : `apps/web/src/ui/pointer-gesture.ts:19` — `startPointerGesture(e, { move, finish })`.
- Réutilise : `apps/web/src/ui/island-place.ts:143` — `placeIsland(anchor, size, area, at, corners)`.
- Réutilise : `apps/web/src/ui/island-place.ts:165` — `nudge(at, key, big)`.
- Réutilise : `apps/web/src/ui/Island.tsx:296-343` — code extrait vers `ui/island-motion.ts` (nouveau module, extraction ; DA-2).
- Réutilise : `apps/web/src/ui/Island.tsx:83` — `ChromeButton`, exporté tel quel.
- Réutilise : `apps/web/src/ui/Island.tsx:487-504` (`sizes`, `track`) et `app/island-watch.ts` — inchangés.
- Réutilise : `apps/web/src/ui/Island.tsx:522` — `<Show keyed>` étendu, clé `[profileId, epoch]`, `IslandLayerProps.epoch?: Accessor<number>`.
- Réutilise : `apps/web/src/ui/icons.ts:363` — `iconFor(item, stateIcon)`.
- Réutilise : `apps/web/src/ui/icons.ts:47`, `:128`, `:141` — étendu de `grip-horizontal`, `chevron-right`.
- Rapport : une ligne `Réutilisation : appelé <module>` ou `Réutilisation : écart — <pourquoi>` par ligne ci-dessus.

**Tests rouges à écrire d'abord :**
- `island-motion.test.ts` (racine Solid `createRoot`, magasin factice `{island, setIsland}` qui compte les écritures) :
  - `glisser puis lâcher écrit la position aimantée` : appui à (100, 100), déplacement à (114 − 70, …) qui amène le bord gauche à 30 → au lâcher `setIsland` appelé une fois avec `at.x === 16`.
  - `Échap pendant le glisser rend la place de départ sans écrire` (Review Focus 2, S2) : `drag()` à `null`, `setIsland` jamais appelé ; même chose avec `pointercancel`.
  - `lâcher au bord gauche seul rend vertical` : `reorients: true`, `orient()` `"v"` et écrit `orient: "v"` ; avec `reorients: false`, `orient()` reste `"h"`.
  - `flèche gauche ×3 : −48 ; Maj+bas : +64 ; Début : place de départ` (S3) ; `Entrée appelle onDone et garde la position`.
  - `locked bloque le glisser et le clavier` (D19).
  - `redimensionner reborne sans réécrire` (Review Focus 3, S4) : `at` gardé (1200, 700), `area` passe à 800 × 600 → `shown` borné dans la case, `setIsland` non rappelé ; `area` revient à 1280 × 800 → (1200, 700).
- `Island.test.tsx` :
  - `chaque barre du profil par défaut a une poignée` : 5 `[data-island-grip]`.
  - `chevron : historique oui, menu et panneaux non` (D14).
  - `réouverture montre l'icône de l'outil actif` (D13, remplace l'attendu `down` de `:60-68`) : outil Stylo actif → le bouton `[data-island-collapse]` porte l'icône du Stylo, libellé « Déplier la barre ».
  - `bande left rangée en side-start` : barre `dock: "left"` → `data-anchor="side-start"`, `data-orient="v"`.
  - `îlot de coin déplacé sort du flux` : historique déplacé → `data-moved="1"`.
  - `deux îlots side-start côte à côte` : outils (bande left) puis Pages ne se recouvrent pas (D16).
  - `dernier touché passe devant` : `data-front="1"` sur le seul dernier.
  - `epoch recrée les îlots` : `epoch` 0 → 1 après effacement de l'appareil → l'îlot reprend sa place de départ.
  - `panneau des profils ouvert : outils figés, historique mobile` (Review Focus 5).
  - `libellé de poignée : coin dit remettre à sa place` (D9 bis).
- `App.test.tsx:1615` : attendu 5.
- `icons.test.ts` : `grip-horizontal` et `chevron-right` connues.

**Commande bornée :**
```bash
cd /home/adminjd/.cache/tmp/oi61-clone/apps/web && npx vitest run src/ui/island-motion.test.ts src/ui/Island.test.tsx src/ui/icons.test.ts src/ui/App.test.tsx src/ui/island-place.test.ts --reporter=verbose 2>&1 | grep -E "✓|×|FAIL|Tests " | tail -60
cd /home/adminjd/.cache/tmp/oi61-clone && npx tsc --noEmit -p apps/web 2>&1 | tail -20
```
Preuve : `Tests  N passed`, N ≥ 16 pour les deux nouveaux fichiers, aucun `FAIL` ; noms `Échap pendant le glisser rend la place de départ sans écrire`, `epoch recrée les îlots` présents ; tsc sans sortie. `App.test.tsx` : seuls les cas à bande (`:821-828`, `:1091-1220`, `:1324`, `:1604`, `:1687`) peuvent rester rouges ici, ils sont à T3 ; les noter dans le rapport. Tests à garder verts : `Island.test.tsx` (voies, compaction, `track`), `SideBar.test.tsx`, `island-watch.test.ts`.

**Contraintes (recopiées) :**
- G1 Aucun mot de `apps/web/vocabulaire-interdit.json` à l'écran (jamais « îlot ») ; rien dans `vocabulaire-dette.json`.
- G2 Cibles ≥ 48 × 48 px au doigt ; événements de pointeur seulement (`startPointerGesture`), jamais de glisser HTML5 ; tout geste a son équivalent clavier.
- G3 Aucun changement du cœur Rust, du format `.roomboard`, `.rbprofile`, ni du profil ; déplacer une barre ne modifie jamais le profil.
- G4 Aucun seuil ni délai relevé, aucun test sauté, aucun attendu affaibli hors ceux nommés ici.
- G6 Icônes Lucide trait 1,5.
- G7 Commits en anglais, auteur `jejeasterix <jejeasterix@users.noreply.github.com>`, fin `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, `git add` fichier par fichier.
- G8 `SideBar.tsx`, ses boutons, ses onglets et sa largeur ne changent pas ; la poignée de déplacement reste en haut de l'îlot Pages.
- G9 Libellés exacts : « Déplacer la barre », « Replier la barre », « Déplier la barre », « Déplacer les options ».

**Interdits :** toucher `App.tsx` (T3), `OptionsPanel.tsx` (T4), `rb.css` (T5) ; changer `topCorners`/`bottomCorners` ; aimantation entre îlots ; garder `data-front` sur l'appareil.

**Terminé quand :** tests verts, tsc propre, commit `feat(oi61): shared island motion for every bar`.

**Étapes :**
- [ ] Écrire `island-motion.test.ts` (rouge : module absent).
- [ ] Créer `island-motion.ts` en déplaçant `write`, `commit`, `startDrag`, `onGripKey`, `toggle` d'`Island.tsx:296-343`, plus `snapIsland`, `orientAfterDrop`, `front`, `onDone` ; tests verts.
- [ ] Écrire les nouveaux cas d'`Island.test.tsx` et revoir `:60-68`, `:110-135` (rouges).
- [ ] Brancher `Island` sur `createIslandMotion` ; `movable` vrai pour toute barre ; chevron (D13, D14), réouverture (`iconFor`), `data-orient`, `data-moved`, `data-front`, `origin`, `gripLabel`.
- [ ] `IslandLayer` : `startOf(bar).anchor` partout, `beside` pour `side-*`, origines des groupes de coin, clé `[profileId, epoch]` et `equals` sur les deux.
- [ ] Icônes `grip-horizontal`, `chevron-right` ; `icons.test.ts`.
- [ ] `App.test.tsx:1615` → 5.
- [ ] Commande bornée et tsc.
- [ ] Commit (G7), fichiers un par un.

---

### Tâche T3 — Bandes converties, « Remettre les barres à leur place », Réglages, éditeur
<a id="tache-t3"></a>

**Objectif :** au tableau, toutes les barres du profil passent par `IslandLayer` (DA-4) ; `resetBars()` efface l'appareil du profil montré et `options` puis incrémente `epoch` (DA-3) ; action `bars-reset` au menu ☰ (groupe `vue` du profil par défaut) et rangée dans Réglages → « Barres » ; titre de l'éditeur « Place de départ : <barre> » (D21 bis). Décisions : D2, D3, D4, D6, D18, D21 bis, D22, D24 ; scénarios S4, S5.

**Fichiers :**
- Modifier : `apps/web/src/ui/App.tsx` (`:844-857` `docked`, `shownDocked`, `grid` ; `:1004` `OptionsPanel` reçoit `epoch`)
- Modifier : `apps/web/src/toolbar.ts` (`:124` `ACTION_TABLE` : `bars-reset`, libellé « Remettre les barres à leur place »)
- Modifier : `apps/web/src/toolbar-profiles.ts` (`:69` menu `vue` du profil par défaut)
- Modifier : `apps/web/src/app/toolbar-host.ts` (`:50`, `:150` : `bars-reset` → `resetBars()`)
- Modifier : `apps/web/src/ui/SettingsPanel.tsx` (`:148-170`, section « Barres »)
- Modifier : `apps/web/src/ui/ProfileEditor.tsx` (`:329`, `Emplacement : ` → `Place de départ : `)
- Modifier : `apps/web/src/ui/icons.ts` (`:287` `ACTION_ICONS` : `bars-reset` → icône `reset` de `:98`)
- Tests : `apps/web/src/ui/App.test.tsx` (`:821-828`, `:1091-1220`, `:1324`, `:1604`, `:1687`), `apps/web/src/toolbar.test.ts`, `apps/web/src/toolbar-profiles.test.ts`, `apps/web/src/app/toolbar-host.test.ts`, `apps/web/src/ui/SettingsPanel.test.tsx`, `apps/web/src/ui/ProfileEditor.test.tsx`

**Interfaces :**
- Consomme (T2) : `IslandLayerProps.epoch?: Accessor<number>` ; (T1) `startOf(bar)`, `NO_ISLAND`, `setIsland(profileId, barId, s)`.
- Produit :
  - Dans `App` : `const [epoch, setEpoch] = createSignal(0);` et `function resetBars(): void` — pour chaque barre du profil montré et pour `"options"`, `settings.setIsland(profileId, id, NO_ISLAND)`, puis `setEpoch(e => e + 1)`.
  - Hôte : l'interface de l'hôte de `toolbar-host.ts` gagne `resetBars(): void` ; l'action `"bars-reset"` l'appelle.
  - `OptionsPanel` reçoit `epoch: Accessor<number>` (prop consommée en T4 ; ici seulement passée, typée facultative `epoch?: Accessor<number>` dans `OptionsPanelProps`).
  - `SettingsPanel` reçoit `onResetBars: () => void` ; section titrée « Barres », une rangée-bouton « Remettre les barres à leur place ».
  - `shownDocked` ne rend plus que la barre d'annotation ; `shownFloating` reçoit toutes les barres montrées du tableau.
- Réutilise : `apps/web/src/ui/Island.tsx:522` — clé `[profileId, epoch]` (étendue en T2), appelée ici par `epoch`.
- Réutilise : `apps/web/src/ui/layout.ts:9` — `layoutFor`, réutilisé tel quel pour l'annotation seulement.
- Réutilise : `apps/web/src/ui/icons.ts:98` — icône `reset` ; `ACTION_ICONS` (`:287`) étendu.
- Réutilise : `apps/web/src/device-settings.ts:156-158` — `setIsland`, `NO_ISLAND`.
- Rapport : une ligne `Réutilisation : appelé <module>` ou `Réutilisation : écart — <pourquoi>` par ligne ci-dessus.

**Tests rouges à écrire d'abord :**
- `App.test.tsx` :
  - `bande gauche devient un îlot` (S4) : profil simple au tableau → aucun `.rb-slot`, `[data-island="outils"]` avec `data-anchor="side-start"`, `data-orient="v"` ; Pages posée à sa droite sans recouvrement.
  - `annotation reste en bande` (S5, D22) : mode annotation → la barre d'annotation est dans `.rb-slot`.
  - `resetBars efface le profil montré seulement` (Review Focus 4, H7) : positions écrites pour `defaut.outils`, `defaut.options` et `simple.outils` ; action `bars-reset` → `localStorage` n'a plus `roomboard.ilot.defaut.*`, garde `roomboard.ilot.simple.outils` ; l'îlot d'outils revient à sa place de départ.
  - `profil changé puis revenu : positions revenues` (D18).
  - Revoir les attendus de place des cas `:821-828`, `:1091-1220`, `:1324`, `:1604`, `:1687` (bandes → îlots) ; les cas d'annotation gardent `.rb-slot`.
- `toolbar.test.ts` : `bars-reset est une action connue` (`isKnownAction("bars-reset")`, libellé exact).
- `toolbar-profiles.test.ts` : `menu vue du profil par défaut contient bars-reset`.
- `toolbar-host.test.ts` : `bars-reset appelle resetBars` (espion, 1 appel).
- `SettingsPanel.test.tsx` : `section Barres et rangée Remettre les barres à leur place` ; un clic appelle `onResetBars` une fois.
- `ProfileEditor.test.tsx` : `titre Place de départ` (`Place de départ : Outils` présent, `Emplacement :` absent) ; tous les autres cas inchangés.

**Commande bornée :**
```bash
cd /home/adminjd/.cache/tmp/oi61-clone/apps/web && npx vitest run src/ui/App.test.tsx src/toolbar.test.ts src/toolbar-profiles.test.ts src/app/toolbar-host.test.ts src/ui/SettingsPanel.test.tsx src/ui/ProfileEditor.test.tsx src/ui/Island.test.tsx src/ui/layout.test.ts --reporter=verbose 2>&1 | grep -E "×|FAIL|Tests |bande gauche|annotation reste|resetBars|bars-reset|Place de départ" | tail -40
cd /home/adminjd/.cache/tmp/oi61-clone && npx tsc --noEmit -p apps/web 2>&1 | tail -20
```
Preuve : `Tests  N passed`, aucun `FAIL` ni `×`, les 5 noms ci-dessus présents ; tsc sans sortie. Tests à garder verts : `layout.test.ts`, `Island.test.tsx`, `ProfileEditor.test.tsx` (hors titre).

**Contraintes (recopiées) :**
- G1 Aucun mot de `apps/web/vocabulaire-interdit.json` à l'écran ; rien dans `vocabulaire-dette.json`.
- G2 Rangée de Réglages ≥ 48 px de haut au doigt ; activable au clavier (bouton natif).
- G3 Aucun changement du cœur Rust, du format `.roomboard`, du format `.rbprofile` (`PROFILE_MINOR`, `BAR_KEYS`, `serializeProfile` inchangés ; `dock` relu, jamais réécrit), ni du profil de chantier ; CLI non touchée (`ACTION_TABLE` n'est pas lu par `apps/cli/src`).
- G4 Aucun seuil ni délai relevé, aucun test sauté, aucun attendu affaibli hors ceux nommés ici.
- G7 Commits en anglais, auteur `jejeasterix <jejeasterix@users.noreply.github.com>`, fin `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, `git add` fichier par fichier.
- G8 `SideBar.tsx` et les boutons de la barre Pages ne changent pas.
- G9 Libellés exacts : « Remettre les barres à leur place », section « Barres », « Place de départ : <barre> ».

**Interdits :** écrire une position dans le profil ; changer le mode Présentation (barres cachées) ; ajouter `options` à `RESERVED_BAR_IDS` (H11, non décidé).

**Terminé quand :** tests verts, tsc propre, commit `feat(oi61): bands become floating bars and bars reset`.

**Étapes :**
- [ ] Écrire les tests rouges (`App.test.tsx`, `toolbar*`, `toolbar-host`, `SettingsPanel`, `ProfileEditor`).
- [ ] `ACTION_TABLE`, `ACTION_ICONS`, menu `vue` du profil par défaut, hôte.
- [ ] `App.tsx` : `shownFloating`/`shownDocked` (DA-4), `epoch`, `resetBars`, props vers `IslandLayer`, `SettingsPanel`, `OptionsPanel`.
- [ ] `SettingsPanel` : section « Barres » ; `ProfileEditor:329`.
- [ ] Revoir les cas à bande de `App.test.tsx`.
- [ ] Commande bornée et tsc.
- [ ] Commit (G7), fichiers un par un.

---

### Tâche T4 — Panneau d'options mobile
<a id="tache-t4"></a>

**Objectif :** le panneau d'options gagne une poignée et se déplace comme les barres, par `createIslandMotion` (DA-2) ; position gardée sous la clé `roomboard.ilot.<profil>.options` (avec son repli déjà écrit, `OptionsPanel.tsx:217-223`) ; `placeOptions` ne sert plus qu'à la place de départ ; relu quand `epoch` change. Décisions : D2, D5, D6, D9 bis, D13 ; scénario S1.

**Fichiers :**
- Modifier : `apps/web/src/ui/OptionsPanel.tsx` (`:217-223`, `:351`, `:764-777`)
- Test : `apps/web/src/ui/OptionsPanel.test.tsx`

**Interfaces :**
- Consomme (T2) : `createIslandMotion(o: IslandMotionOptions): IslandMotion`, `ChromeButton`, `gripLabel("options")` ; (T3) prop `epoch?: Accessor<number>` déjà passée par `App`.
- Produit : `OptionsPanel` porte `[data-island-grip]` (libellé « Déplacer les options (flèches ; Maj : grand pas ; Début : remettre à sa place) ») ; replié, il garde son bouton `sliders-horizontal` ; `reorients: false` (pas d'orientation).
- Réutilise : `apps/web/src/ui/island-motion.ts` — `createIslandMotion({ store, profileId, id: "options", start: { collapsed, orient: "v" }, shown, place, area, size, reorients: false })`.
- Réutilise : `apps/web/src/ui/Island.tsx:83` — `ChromeButton` pour la poignée.
- Réutilise : `apps/web/src/ui/island-place.ts:274` — `placeOptions(...)`, place de départ seulement.
- Rapport : une ligne `Réutilisation : appelé <module>` ou `Réutilisation : écart — <pourquoi>` par ligne ci-dessus.

**Tests rouges à écrire d'abord :**
- `poignée des options : glisser écrit x, y sous options` : glisser de (+150, +200) → `localStorage["roomboard.ilot.defaut.options"]` contient `x`, `y` et `collapsed` d'avant inchangé.
- `poignée des options : libellé et cible` : `aria-label` exact de D9 bis.
- `options déplacé ne suit plus la barre latérale` : après déplacement, changer la largeur de la barre latérale ne change pas sa position.
- `epoch relit l'appareil` : effacer la clé puis `epoch` +1 → retour à `placeOptions`.
- `replié garde sliders-horizontal et la poignée`.

**Commande bornée :**
```bash
cd /home/adminjd/.cache/tmp/oi61-clone/apps/web && npx vitest run src/ui/OptionsPanel.test.tsx src/ui/OptionsPanel.link.test.tsx src/ui/island-motion.test.ts --reporter=verbose 2>&1 | grep -E "×|FAIL|Tests |poignée des options|epoch relit" | tail -30
cd /home/adminjd/.cache/tmp/oi61-clone && npx tsc --noEmit -p apps/web 2>&1 | tail -20
```
Preuve : `Tests  N passed`, ≥ 5 nouveaux cas, noms `poignée des options : glisser écrit x, y sous options` et `epoch relit l'appareil` présents ; tsc sans sortie. À garder vert : `OptionsPanel.link.test.tsx`.

**Contraintes (recopiées) :**
- G1 Aucun mot de `apps/web/vocabulaire-interdit.json` à l'écran ; rien dans `vocabulaire-dette.json`.
- G2 Poignée ≥ 48 × 48 px au doigt ; pointeur seulement, jamais de glisser HTML5 ; clavier : flèches, Maj, Début, Entrée/Échap.
- G3 Aucun changement du cœur Rust, des formats ni du profil.
- G4 Aucun seuil ni délai relevé, aucun test sauté.
- G7 Commits en anglais, auteur `jejeasterix <jejeasterix@users.noreply.github.com>`, fin `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, `git add` fichier par fichier.
- G9 Libellé exact « Déplacer les options (flèches ; Maj : grand pas ; Début : remettre à sa place) ».

**Interdits :** recopier un geste local dans `OptionsPanel` (tout passe par `island-motion.ts`) ; toucher les sections média, 3D, préréglages du panneau.

**Terminé quand :** tests verts, tsc propre, commit `feat(oi61): movable tool options panel`.

**Étapes :**
- [ ] Écrire les tests rouges.
- [ ] Brancher `createIslandMotion` dans `OptionsPanel`, poignée `ChromeButton`, position de départ par `placeOptions`, relecture sur `epoch`.
- [ ] Commande bornée et tsc.
- [ ] Commit (G7).

---

### Tâche T5 — Design, rangement sans défilement, Aide « Barres »
<a id="tache-t5"></a>

**Objectif :** styles des îlots à la Excalidraw avec les jetons de la charte (D21), poignée 24 px à la souris et 48 × 48 px au doigt (D8), îlots de coin déplacés hors du flux (`data-moved`), avant-plan (`data-front`), règles de bande verticale reprises sous `.rb-island[data-orient="v"]`, rangement en colonnes ou en rangées sans défilement (D12 bis), chevrons latéraux ; Aide : `BAR_GESTURES` et section « Barres » (D23). Scénarios S2, S3.

**Fichiers :**
- Modifier : `apps/web/src/ui/rb.css` (`:46-47`, `:66`, `:75-76`, `:87`, `:121-147`, `:277-282`, `:533`)
- Modifier : `apps/web/src/ui/rb-css.test.ts` (nouveaux cas seulement ; `:257-259`, `:267-273` intacts)
- Modifier : `apps/web/src/ui/shortcuts.ts` (`:159-250`), `apps/web/src/ui/shortcuts.test.ts`
- Modifier : `apps/web/src/ui/HelpPanel.tsx` (`:73-76`), `apps/web/src/ui/HelpPanel.test.tsx`

**Interfaces :**
- Consomme (T2) : attributs `data-orient`, `data-moved`, `data-front`, `[data-island-grip]`, `[data-island-collapse]`.
- Produit : `export const BAR_GESTURES: readonly GridGesture[]` — déplacer (doigt, souris : « Poignée », clavier : « Tab sur la poignée, flèches ; Maj : grand pas »), replier ou déplier (chevron, Entrée ou Espace), remettre une barre à sa place (Début ou double appui sur la poignée), remettre toutes les barres à leur place (menu ☰ ou Réglages → Barres), fin du déplacement (Entrée ou Échap).
- Réutilise : `apps/web/src/ui/rb.css:47`, `:533`, `:133` — règles de bande verticale en colonnes et `data-wrap`, reprises sous `.rb-island[data-orient]`.
- Réutilise : `apps/web/src/ui/shortcuts.ts:159-250`, `HelpPanel.tsx:73` — `GridGesture`, `GestureSection`, étendus de `BAR_GESTURES`.
- Rapport : une ligne `Réutilisation : appelé <module>` ou `Réutilisation : écart — <pourquoi>` par ligne ci-dessus.

**Tests rouges à écrire d'abord :**
- `rb-css.test.ts` :
  - `poignée 48 px sous coarse` : une règle `@media (any-pointer: coarse)` donne à `[data-island-grip]` et `[data-island-collapse]` `min-inline-size` et `min-block-size` ≥ 48px.
  - `data-orient v range en colonnes` : `.rb-island[data-orient="v"]` → `flex-wrap: wrap`, `max-block-size` calculé, aucun `overflow: auto|scroll` pour les barres de boutons.
  - `data-moved sort du flux` : `[data-moved="1"]` → `position: absolute`.
  - `data-front passe devant` : `z-index: 1`.
  - `aucun flou` : aucune occurrence de `backdrop-filter` (en plus de `:257-273`, inchangés).
- `shortcuts.test.ts` : `BAR_GESTURES` non vide, chaque entrée a un libellé et un clavier ; aucun mot de `vocabulaire-interdit.json`.
- `HelpPanel.test.tsx` : `section Barres` présente, contient « Remettre les barres à leur place ».

**Commande bornée :**
```bash
cd /home/adminjd/.cache/tmp/oi61-clone/apps/web && npx vitest run src/ui/rb-css.test.ts src/ui/shortcuts.test.ts src/ui/HelpPanel.test.tsx --reporter=verbose 2>&1 | grep -E "×|FAIL|Tests |coarse|data-orient|BAR_GESTURES|section Barres|fond|flou" | tail -30
cd /home/adminjd/.cache/tmp/oi61-clone && npx tsc --noEmit -p apps/web 2>&1 | tail -20
```
Preuve : `Tests  N passed`, aucun `FAIL`, noms `poignée 48 px sous coarse`, `section Barres` présents, cas existants de fond blanc (`:257-273`) verts ; tsc sans sortie. Puis la suite web entière, bornée : `cd /home/adminjd/.cache/tmp/oi61-clone/apps/web && npx vitest run 2>&1 | tail -15` → aucun `FAIL` (dont `zone-s6-banc.test.ts`, `SideBar.test.tsx`, `layout.test.ts`).

**Contraintes (recopiées) :**
- G1 Aucun mot de `apps/web/vocabulaire-interdit.json` dans l'Aide (jamais « îlot ») ; rien dans `vocabulaire-dette.json`.
- G2 Cibles ≥ 48 × 48 px au doigt ; chaque geste de l'Aide a son équivalent clavier écrit.
- G4 Aucun seuil ni délai relevé, aucun test sauté.
- G5 Fond `var(--rf-white)` opaque, aucun `backdrop-filter` ; `rb-css.test.ts:257-259`, `:267-273` verts sans retouche.
- G6 Jetons de la charte seulement : rayon 12, filet `0 0 0 1px var(--rf-gray-300)`, ombre `--rf-shadow-hover`, séparateurs 1 px `--rf-gray-300`, poignée `--rf-gray-500`, violet de la charte au survol et pendant la saisie ; aucune bordure épaisse.
- G7 Commits en anglais, auteur `jejeasterix <jejeasterix@users.noreply.github.com>`, fin `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, `git add` fichier par fichier.
- G8 Règles `rb-side-grip` et largeur de la barre Pages (OI60) intactes ; Pages garde son défilement vertical de miniatures (`rb.css:222`).
- G9 Libellés exacts de l'Aide : section « Barres », « Remettre les barres à leur place ».

**Interdits :** cacher un bouton ou faire défiler une barre de boutons ; couleur hors jetons.

**Terminé quand :** tests verts, suite web verte, commit `feat(oi61): floating bar styles and help section`.

**Étapes :**
- [ ] Écrire les tests rouges (`rb-css`, `shortcuts`, `HelpPanel`).
- [ ] `rb.css` : règles `data-orient`, `data-moved`, `data-front`, poignée, chevrons, rangement.
- [ ] `BAR_GESTURES` et section « Barres ».
- [ ] Commande bornée, suite web, tsc.
- [ ] Commit (G7).

---

### Tâche T6 — Essai navigateur OI61 et essais existants revus
<a id="tache-t6"></a>

**Objectif :** écrire `scripts/essais/oi61-barres-navigateur.mjs` (S1…S5, cadrage § 6), sur le patron de `scripts/essais/design-l2-navigateur.mjs` (même préparation et même serveur, Chromium de Playwright, `?fichiers=repli`, pointeur `touch` par `dispatchEvent` de `PointerEvent` `pointerType: "touch"`, souris, clavier) ; le brancher dans `scripts/verifier.sh --e2e` juste après la ligne `node scripts/essais/restes-personnalisation-1-navigateur.mjs` (`:224`), comme les autres ; revoir les essais que le chantier change. Décisions : D14 bis, D27 ; scénarios S1 à S5.

**Fichiers :**
- Créer : `scripts/essais/oi61-barres-navigateur.mjs`
- Modifier : `scripts/verifier.sh` (une ligne `node scripts/essais/oi61-barres-navigateur.mjs` après `:224`)
- Modifier : `scripts/essais/design-l2-navigateur.mjs` (`:38`, `:290` `MENU_ROWS` : `bars-reset` à sa place dans le groupe `vue` ; `:498-504` S6 768 : nouvel attendu « largeur ≤ 736 px, `scrollWidth === clientWidth`, deux rangées »)
- Modifier : `scripts/essais/restes-personnalisation-1-navigateur.mjs` (`:84-89`) — seulement si la mesure l'exige (D14 bis) : mesurer d'abord ; si l'îlot d'outils reste à y = 16 compacté à 1280 × 800, ne rien changer ; sinon attendu « y = 16 + bande + 8 », avec la mesure citée dans le commit.
- À vérifier, modifier seulement si un attendu de place de bande casse : `scripts/essais/c1-profils-navigateur.mjs` (`:124-247`), `scripts/essais/design-l1-navigateur.mjs` (`:162-171`), `scripts/essais/design-l3-navigateur.mjs` (`:202-220`).

**Interfaces :**
- Consomme : marques DOM de T2…T5 : `[data-island="<barre>"]`, `[data-island-grip]`, `[data-island-collapse]`, `data-orient`, `data-moved`, `data-anchor` ; action de menu « Remettre les barres à leur place » ; Réglages → « Barres » ; clés `roomboard.ilot.defaut.<barre>` et `roomboard.ilot.defaut.options`.
- Produit : sortie `OI61 : OK` et une ligne `S<n> : OK` par scénario ; code de sortie non nul au premier écart, avec la valeur lue et l'attendue.
- Réutilise : `scripts/essais/design-l2-navigateur.mjs` — patron (lancement, attente de la page, aides de pointeur tactile).
- Rapport : une ligne `Réutilisation : appelé <module>` ou `Réutilisation : écart — <pourquoi>`.

**Contenu de l'essai (assertions par valeurs lues) :**
- S1 : contexte `hasTouch`, Stylo choisi ; pour outils, pages, menu, historique, panneaux, options : glisser tactile (+150, +200) → l'îlot a bougé de ce delta (± aimantation), entier dans 1280 × 800 ; `getBoundingClientRect()` de la poignée ≥ 48 × 48. Replis : outils et historique → seuls poignée + `[data-island-collapse]` visibles, icône du Stylo / d'Annuler ; Pages → onglets ; options → `sliders-horizontal` ; menu et panneaux sans chevron. Recharger, Stylo : mêmes places et replis ; les 6 clés présentes. Captures 2x (`deviceScaleFactor: 2`) dans `/home/adminjd/.cache/tmp/oi61-captures/s1-*.png` ; lectures : `getComputedStyle(ilot).backgroundColor === "rgb(255, 255, 255)"`, `backdropFilter` `none`, `boxShadow` non vide.
- S2 : souris ; historique amené à `left = 30` → au lâcher `left === 16` ; barre de droite au bord gauche à y = 300 → `x === 16`, `data-orient === "v"`, hauteur > largeur, entière ; au bord bas à x = 600 → `data-orient === "h"`, `bottom === 784` ; glisser de 100 px puis Échap → retour au départ, valeur de `localStorage` identique ; profil simple → barre d'outils en ≥ 2 colonnes, `Profil` et `Réglages` visibles, `scrollHeight === clientHeight`.
- S3 : clavier seul ; barre de droite `(x0, 16)` ; Tab jusqu'à sa poignée, ← ×3 → `x0 − 48` ; Maj+↓ → `y === 80` ; recharger → `(x0 − 48, 80)` ; Entrée → focus à la scène, touche P → Stylo actif ; chevron de l'historique par Espace puis réouverture par Entrée ; Début → `(x0, 16)` ; `aria-label` contient « Début : remettre à sa place » ; `?` → section « Barres ».
- S4 : outils déplacés en bas à droite ; 800 × 600 → entier ; 1280 × 800 → place gardée identique ; profil simple → `data-anchor="side-start"`, aucun `.rb-slot`, Pages sans recouvrement, barre déplaçable ; retour au défaut → places gardées ; menu ☰ → « Remettre les barres à leur place » → places du profil, aucune clé `roomboard.ilot.defaut.*` ; même résultat par Réglages → Barres.
- S5 : après S1, enregistrer → `.roomboard` identique octet pour octet (hash SHA-256 avant/après les gestes) ; exporter le profil → texte sans `orient`, sans position, `collapsed` inchangés ; un fichier ancien s'ouvre ; boutons et onglets de Pages répondent, et (si `rb-side-grip` existe) les deux poignées ne se recouvrent pas ; annotation → `.rb-slot` présent pour la barre d'annotation. L'empreinte S6 est couverte par `zone-s6-banc.test.ts` (T5).

**Commandes bornées (preuve) :**
```bash
cd /home/adminjd/.cache/tmp/oi61-clone && node scripts/essais/oi61-barres-navigateur.mjs 2>&1 | tail -30
cd /home/adminjd/.cache/tmp/oi61-clone && for e in design-l2 restes-personnalisation-1 c1-profils design-l1 design-l3; do node scripts/essais/$e-navigateur.mjs 2>&1 | tail -3; done
cd /home/adminjd/.cache/tmp/oi61-clone && grep -n "oi61-barres-navigateur" scripts/verifier.sh
```
Préparation (build, serveur) : celle que l'en-tête de `design-l2-navigateur.mjs` demande. Preuve : `OI61 : OK` et `S1 : OK` … `S5 : OK` ; les 5 essais revus finissent sans erreur ; une ligne dans `verifier.sh`. `verifier.sh --e2e` complet n'est pas lancé ici (l'orchestrateur le lance ; « l'e2e attend seul sa place »).

**Preuve visuelle :** lectures d'abord (fond `rgb(255, 255, 255)`, `backdrop-filter: none`, `left === 16`, `data-orient`), puis captures 2x `/home/adminjd/.cache/tmp/oi61-captures/s1-deplie.png`, `s1-replie.png`, `s2-vertical.png`, `s4-simple.png` ; le rapport décrit chacune en une ligne (îlots blancs, ombre douce, séparateurs fins, poignée visible, aucun bouton caché).

**Contraintes (recopiées) :**
- G1 Les textes cherchés à l'écran sont ceux du cadrage ; aucun mot de `vocabulaire-interdit.json`.
- G2 Le doigt passe par `PointerEvent` `pointerType: "touch"`, jamais par un glisser HTML5.
- G3 Aucun changement du cœur Rust, des formats ni du profil ; l'essai écrit seulement dans des fichiers temporaires.
- G4 Aucun seuil ni délai relevé dans les essais existants, aucun essai sauté ou retiré de `verifier.sh` ; seuls les attendus nommés ici changent (`MENU_ROWS`, S6 768, et `restes-personnalisation-1:84-89` seulement sur mesure).
- G5 Le fond lu est `rgb(255, 255, 255)` sans flou.
- G7 Commits en anglais, auteur `jejeasterix <jejeasterix@users.noreply.github.com>`, fin `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, `git add` fichier par fichier.
- G8 Aucune assertion sur les boutons ni la largeur de la barre Pages au-delà de « ils répondent ».

**Interdits :** corriger le code de l'application dans cette tâche (un écart se rapporte, avec la valeur lue) ; lancer `verifier.sh --e2e` sous un verrou hérité.

**Terminé quand :** `OI61 : OK`, essais revus verts, ligne branchée, captures écrites et décrites, commit `test(oi61): browser trial for floating bars`.

**Étapes :**
- [ ] Lire l'en-tête et les aides de `design-l2-navigateur.mjs` ; écrire S1 puis le lancer (rouge si une marque manque, sinon vert).
- [ ] Écrire S2 à S5, lancer après chaque scénario.
- [ ] Brancher la ligne dans `verifier.sh` après `:224`.
- [ ] Revoir `design-l2` (`MENU_ROWS`, S6 768) ; mesurer `restes-personnalisation-1:84-89` et décider selon D14 bis ; lancer `c1-profils`, `design-l1`, `design-l3`.
- [ ] Captures et lectures.
- [ ] Commit (G7), fichiers un par un.

---

## Relecture du plan (faite)

- Couverture : D1…D27 et bis, DA-1…DA-4, S1…S5 ont chacun une tâche ; chaque entrée « oui » de la carte d'impact est dans les fichiers touchés d'une tâche ; chaque effet de bord a son test (profil simple : T3 `bande gauche devient un îlot` ; poignées du menu, historique, panneaux : T2 ; réouverture : T2 ; panneau d'options : T4 ; rangement : T5 et T6 S6 768 ; fond : G5 ; menu ☰ : T3 `toolbar-profiles.test.ts`).
- Noms : `startOf`, `snapIsland`, `orientAfterDrop`, `Orient`, `SnapEdges`, `createIslandMotion`, `IslandMotion`, `gripLabel`, `epoch`, `resetBars`, `bars-reset`, `BAR_GESTURES` identiques d'une tâche à l'autre.
- H1…H15 : hypothèses gardées telles que décidées ; leurs replis ne sont pas construits.
