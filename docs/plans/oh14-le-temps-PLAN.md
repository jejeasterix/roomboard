# Plan — oh14-le-temps (chapitre 5, lot C : O9 à O12)

> Exécution : étage 3 de nouvelle-feature — l'orchestrateur lit la table, une tâche = sa section.

**Spec** : `docs/plans/oh14-le-temps-cadrage.md` (source unique, déjà tranchée). Profil : `.claude/chantier.md`.
**But** : dans la boîte « Outils de classe », une fenêtre du temps à trois onglets — Minuteur (O9), Chronomètre (O10),
Horloge (O11) — avec trois cases de fin du minuteur (O12), jouable au doigt puis au clavier, dont le temps continue quand
on change de page.
**Architecture** : logique du temps pure dans `apps/web/src/time/` (DA-2), horloges injectées ; une séance par fenêtre de
l'application (`app/time-session.ts`, DA-3) ; touches lues par `timeKey` seulement fenêtre choisie (DA-4) ; son par Web
Audio (`platform/chime.ts`, DA-5) ; un cadre de fenêtre réutilisable (`ui/ToolWindow.tsx`, DA-1) ; la fenêtre du temps
montée par l'App hors des panneaux (DA-6).
**Pile** : TypeScript, Solid, Vitest (`happy-dom`), `@solidjs/testing-library`, Playwright (essai). Aucun Rust, aucun Wasm.

## Table des tâches

| id | titre | dépend de | fichiers touchés | worktree | subagent | preuve | scénario | section |
|----|-------|-----------|------------------|----------|----------|--------|----------|---------|
| T1 | Minuteur et chronomètre sans DOM | — | apps/web/src/time/countdown.ts, apps/web/src/time/countdown.test.ts, apps/web/src/time/stopwatch.ts, apps/web/src/time/stopwatch.test.ts | isolé | implementeur-tdd | vitest `countdown.test.ts` + `stopwatch.test.ts` : ≥ 22 tests, 0 échec, nom `01:59 après 1,5 s de marche` présent | S1, S2, S3 | #tache-t1 |
| T2 | Cadran de l'horloge et son de fin | — | apps/web/src/time/clock-face.ts, apps/web/src/time/clock-face.test.ts, apps/web/src/platform/chime.ts, apps/web/src/platform/chime.test.ts | isolé | implementeur-tdd | vitest `clock-face.test.ts` + `chime.test.ts` : ≥ 17 tests, 0 échec, nom `aiguille des minutes tirée du 12 au 3 : 3:15 depuis 3:25 (S4)` présent | S2, S4 | #tache-t2 |
| T3 | Cadre de fenêtre d'outil | — | apps/web/src/ui/tool-window.ts, apps/web/src/ui/tool-window.test.ts, apps/web/src/ui/ToolWindow.tsx, apps/web/src/ui/ToolWindow.test.tsx | isolé | implementeur-tdd | vitest `tool-window.test.ts` + `ToolWindow.test.tsx` : ≥ 17 tests, 0 échec, nom `glisser la poignée de 200 vers la gauche : la fenêtre suit (S1)` présent | S1 | #tache-t3 |
| T4 | Registre, icônes et touches gardées en présentation | — | apps/web/src/time/time-tab.ts, apps/web/src/class-tools.ts, apps/web/src/class-tools.test.ts, apps/web/src/toolbar.ts, apps/web/src/app/toolbar-host.ts, apps/web/src/ui/icons.ts, apps/web/src/ui/icons.test.ts, THIRD_PARTY_NOTICES.md, apps/web/src/ui/ClassToolsSheet.test.tsx, apps/web/src/profile-edit.test.ts, apps/web/src/app/present.ts, apps/web/src/app/present-keys.test.ts, apps/web/src/ui/PresentLayer.tsx, apps/web/src/ui/PresentLayer.test.tsx | isolé | implementeur-tdd | vitest des 13 fichiers de la section : 0 échec, noms `OH14 : Minuteur, Chronomètre, Horloge ouvrent la même fenêtre sur leur onglet` et `OH14 (#13) : fenêtre du temps : ses touches lui restent, Pg suiv tourne la page` présents | S1, S5 | #tache-t4 |
| T5 | Touches et séance du temps | T1, T2, T4 | apps/web/src/time/time-keys.ts, apps/web/src/time/time-keys.test.ts, apps/web/src/app/time-session.ts, apps/web/src/app/time-session.test.ts | isolé | concepteur-critique | vitest `time-keys.test.ts` + `time-session.test.ts` : ≥ 25 tests, 0 échec, nom `fin : son, clignotement, page suivante selon les cases, une seule fois par marche` présent | S2, S3, S4, S5 | #tache-t5 |
| T6 | Fenêtre du temps, montage dans l'App et styles | T3, T4, T5 | apps/web/src/ui/TimeWindow.tsx, apps/web/src/ui/TimeWindow.test.tsx, apps/web/src/ui/App.tsx, apps/web/src/ui/App.test.tsx, apps/web/src/ui/rb.css, apps/web/src/ui/rb-css.test.ts | isolé | concepteur-critique | vitest `TimeWindow.test.tsx` + `App.test.tsx` + `rb-css.test.ts` + `vocabulaire.test.ts` : 0 échec, nom `OH14 : la fin pendant l'annotation ne tourne pas la page` présent ; suite web complète (suite-vm) sans `FAIL ` ; `tsc --noEmit` : 0 `error TS` | S1, S2, S3, S4, S5 | #tache-t6 |
| T7 | Essai navigateur, Aide et essais de plateforme | T6 | scripts/essais/oh14-le-temps-navigateur.mjs, scripts/essais/oh12-outils-classe-navigateur.mjs, scripts/verifier.sh, scripts/tests/verifier-e2e.test.sh, apps/web/src/ui/shortcuts.ts, apps/web/src/ui/shortcuts.test.ts, apps/web/src/ui/HelpPanel.tsx, apps/web/src/ui/HelpPanel.test.tsx, docs/design/captures/outils-de-classe/le-temps/, docs/essais/le-temps-mac-pc.md | isolé | implementeur-tdd | `node scripts/essais/oh14-le-temps-navigateur.mjs` : dernière ligne `oh14-le-temps : OK`, ≥ 60 lignes `ok —`, 0 `échec —` ; `oh12-outils-classe : OK` ; `verifier-e2e.test.sh : OK` ; 8 captures PNG | S1, S2, S3, S4, S5 | #tache-t7 |

### Vagues

| vague | tâches | propriétaires des points chauds |
|---|---|---|
| 1 | T1, T2, T3, T4 (en parallèle) | `class-tools.ts`, `toolbar.ts`, `toolbar-host.ts`, `icons.ts`, `present.ts`, `PresentLayer.tsx`, `THIRD_PARTY_NOTICES.md` : T4 |
| 2 | T5 | — (fichiers neufs seulement) |
| 3 | T6 | `App.tsx`, `rb.css` : T6 |
| 4 | T7 | `shortcuts.ts`, `HelpPanel.tsx`, `verifier.sh`, `verifier-e2e.test.sh` : T7 |

Aucune paire d'une même vague ne partage un fichier (colonne « fichiers touchés » vérifiée ligne à ligne). Chaque fichier
partagé avec les autres chantiers (carte d'impact, « Chantiers en cours ») n'a qu'une tâche propriétaire.

## Carte des fichiers

| fichier | rôle | tâche |
|---|---|---|
| `apps/web/src/time/countdown.ts` (nouveau) | minuteur : états, durée, chiffres, `+`/`−`, marche, fin, `mm:ss` | T1 |
| `apps/web/src/time/stopwatch.ts` (nouveau) | chronomètre : marche, tours, `mm:ss,d` | T1 |
| `apps/web/src/time/clock-face.ts` (nouveau) | horloge : heure actuelle, exercice, flèches, hasard, aiguilles tirées, textes | T2 |
| `apps/web/src/platform/chime.ts` (nouveau) | son de fin par Web Audio (`ChimePort`, `webChime`) | T2 |
| `apps/web/src/ui/tool-window.ts` (nouveau) | géométrie d'une fenêtre d'outil (place, taille, bornes), sans DOM | T3 |
| `apps/web/src/ui/ToolWindow.tsx` (nouveau) | cadre : poignée, zone glissable, Fermer, coin ; gestes et flèches | T3 |
| `apps/web/src/time/time-tab.ts` (nouveau) | type `TimeTab`, `TIME_TABS` | T4 |
| `apps/web/src/class-tools.ts`, `toolbar.ts`, `app/toolbar-host.ts` | trois lignes du registre, trois libellés, `timeWindow?(tab)` et trois `ACTIONS` | T4 |
| `apps/web/src/ui/icons.ts`, `THIRD_PARTY_NOTICES.md` | six tracés Lucide, trois icônes d'action, notice | T4 |
| `apps/web/src/app/present.ts`, `ui/PresentLayer.tsx` | `KEEPS_OWN_KEYS` lu par `presentKey` et par le Tab de la petite barre | T4 |
| `apps/web/src/time/time-keys.ts` (nouveau) | `TimeCommand`, `timeKey`, `controlTakes` | T5 |
| `apps/web/src/app/time-session.ts` (nouveau) | séance : onglet, états, cases, fin planifiée et vérifiée, clignotement | T5 |
| `apps/web/src/ui/TimeWindow.tsx` (nouveau) | contenu de la fenêtre : onglets, trois volets, cadran, cases, touches | T6 |
| `apps/web/src/ui/App.tsx`, `ui/rb.css` | séance créée une fois, hôte `.rb-time-host`, montage après `PresentLayer` ; styles, plans, clignotement | T6 |
| `apps/web/src/ui/shortcuts.ts`, `ui/HelpPanel.tsx` | `TIME_GESTURES`, section « Minuteur, chronomètre et horloge » de l'Aide | T7 |
| `scripts/essais/oh14-le-temps-navigateur.mjs` (nouveau), `scripts/verifier.sh`, `scripts/tests/verifier-e2e.test.sh` | essai S1 à S5, ligne `--e2e` et sa garde | T7 |
| `scripts/essais/oh12-outils-classe-navigateur.mjs` | « trois premières vignettes » (#37) | T7 |
| `docs/design/captures/outils-de-classe/le-temps/`, `docs/essais/le-temps-mac-pc.md` (nouveaux) | captures 2x ; essais du PC et du Mac (#38) | T7 |

## Contraintes globales

Chaque section recopie celles qui la concernent.

- G1 TDD : le test d'abord, vu rouge (commande lancée, échec lu), puis le code, puis vert.
- G2 Logique du temps testée avec une horloge simulée (`now` et `schedule` faux, minuteurs factices de vitest) : aucune
  attente réelle dans un test unitaire (ni `setTimeout` réel, ni `sleep`, ni `waitFor` sur une durée).
- G3 Temps compté sur l'horloge réelle : `performance.now()` pour les durées, `new Date()` pour l'heure ; l'affichage
  relit l'horloge à chaque rafraîchissement ; jamais en additionnant des tics (aucun `reste -= 1000`).
- G4 Fenêtre non enregistrée avec la page : rien n'entre dans le document (ni fenêtre, ni réglage, ni temps), rien sur
  l'appareil (`device-settings.ts` non touché) ; aucun code Rust, aucun Wasm, aucune commande ni champ de la CLI.
- G5 Tactile d'abord : cibles ≥ 48 px par `var(--rb-btn-m)`, jamais `48px` en dur (constat `rb.css:203`) ; glisser aux
  événements de pointeur (`startPointerGesture`, `ui/pointer-gesture.ts:19`), jamais le glisser HTML5 ;
  `touch-action: none` sur les surfaces glissées (le `<svg>` racine du cadran, pas un chemin).
- G6 Aucun terme technique à l'écran : mots exacts du cadrage #29 ; aucun mot de `apps/web/vocabulaire-interdit.json`
  (« pixel », « rendu », « objet »…) dans une chaîne, un gabarit ou un texte JSX ; `vocabulaire.test.ts` vert.
- G7 Touches seulement quand la fenêtre est choisie (focus dedans) ; aucune touche globale neuve ; `SHORTCUTS` inchangé.
- G8 Icônes Lucide @`7981a0798a`, trait 1,5, grille 24, calage `ICON_VIEWBOX` ; tracés recopiés tels quels.
- G9 Aucun seuil relevé, aucun test désactivé ni sauté (`.skip`, `.only`, `.todo`, `it.fails`), aucun test réécrit sur le
  fond : seules bougent les données de liste nommées dans la section.
- G10 Essais existants gardés verts sans réécriture de fond : seul `oh12-outils-classe-navigateur.mjs:86` change (#37).
- G11 Git : `git add <fichier>` un par un ; jamais `git add -A`, `git add .`, `git commit -a` ; jamais `--force`, ni tag, ni
  release. Commits : auteur `jejeasterix <jejeasterix@users.noreply.github.com>`, message en anglais, dernière ligne
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Forme :
  `git -C <worktree> -c user.name=jejeasterix -c user.email=jejeasterix@users.noreply.github.com commit -m "<message>" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`.
- G12 Commandes bornées, depuis le worktree de la tâche. Test isolé :
  `cd <worktree> && pnpm --filter @roomboard/web exec vitest run <fichier…> 2>&1 | tail -15`. Suite complète :
  `cd <worktree> && node ~/.claude/scripts/vm/suite-vm.cjs -- <commande> 2>&1 | tail -20`. Jamais `scripts/verifier.sh`
  (l'orchestrateur le joue à la fin). Motif d'échec : `FAIL `, `error TS`, `échec —`, code de sortie non nul.
- G13 Modules Wasm avant une suite complète ou un build : si `apps/web/src/wasm/` ou `apps/web/src/wasm-formats/` manque
  dans le worktree, les copier du worktree principal du chantier (sorties ignorées par git, aucun Rust touché) :
  `cp -r /home/adminjd/projets/roomboard-wt/oh14-le-temps/apps/web/src/wasm /home/adminjd/projets/roomboard-wt/oh14-le-temps/apps/web/src/wasm-formats <worktree>/apps/web/src/` ;
  s'ils y manquent aussi :
  `cd <worktree> && node ~/.claude/scripts/vm/suite-vm.cjs -- bash -c 'cargo build -p roomboard-wasm --target wasm32-unknown-unknown --release && cargo build -p roomboard-formats-wasm --target wasm32-unknown-unknown --release && wasm-bindgen --target web --remove-name-section --out-dir apps/web/src/wasm target/wasm32-unknown-unknown/release/roomboard_wasm.wasm && wasm-bindgen --target web --remove-name-section --out-dir apps/web/src/wasm-formats target/wasm32-unknown-unknown/release/roomboard_formats_wasm.wasm' 2>&1 | tail -5`.
- G14 Chaque rapport de tâche porte une ligne `Réutilisation : appelé <module>` ou `Réutilisation : écart — <pourquoi>` par
  ligne `Réutilise :` de sa section.
- G15 Zone : `apps/web`, `scripts/essais`, `scripts/tests`, `scripts/verifier.sh`, `docs` ; ni lot D, ni lot G ; aucun
  fichier d'un autre chantier (`oh46-*`, `oh13-*`).

## Review Focus

Cinq entrées que le cadrage implique sans qu'un scénario ne les joue ; chacune a son test dans la tâche qui possède le code.

1. **Fenêtre de l'application rétrécie** (cadrage #9 : bornes « refaites au redimensionnement ») : la fenêtre rentre dans
   la case, place et taille rebornées. Test `fitWindow : case rétrécie, la fenêtre rentre (redimensionnement de
   l'application)` dans T3.
2. **Touche tenue** (effet de bord « Fenêtre choisie, les lettres… n'atteignent plus la page » ; #18) : Espace tenu ne
   fait pas clignoter la marche et la pause. Test `touche tenue : Espace répété ne bascule pas (une action par appui)`
   dans T6.
3. **Minuteur planifié en retard ou en avance** (#28, H2-9) : fin vue au rafraîchissement même sans déclenchement ; un
   déclenchement trop tôt replanifie sans fin avancée. Tests `fin vue au rafraîchissement même si le minuteur planifié
   ne s'est pas déclenché (onglet en arrière-plan)` et `minuteur planifié déclenché trop tôt : replanifié, pas de fin
   avancée` dans T5.
4. **Fermer pendant la marche** (#7) : aucune fin, aucun son plus tard. Test `Fermer arrête et remet à zéro minuteur et
   chronomètre ; aucune fin après` dans T5.
5. **Fin pendant l'annotation du bureau** (#26, H1-10) : pas de page tournée. Test `OH14 : la fin pendant l'annotation ne
   tourne pas la page` dans T6.

## Scénarios couverts

| scénario | tâches |
|---|---|
| S1 Le minuteur au doigt | T1, T3, T4, T6, T7 |
| S2 Le minuteur au clavier et sa fin | T1, T2, T5, T6, T7 |
| S3 Le chronomètre | T1, T5, T6, T7 |
| S4 L'horloge | T2, T5, T6, T7 |
| S5 Présenter, Aide et netteté | T4, T5, T6, T7 |

Écart de nom tranché par le brief de l'orchestrateur : l'essai s'appelle `scripts/essais/oh14-le-temps-navigateur.mjs`
(le cadrage #36 écrit `le-temps-navigateur.mjs`).

---

### Tâche T1 — Minuteur et chronomètre sans DOM
<a id="tache-t1"></a>

**Objectif.** Deux modules purs : le minuteur (`ready` → `running` → `paused` / `ended`, durée de 1 à 99 min, chiffres,
`+`/`−`, affichage `mm:ss` arrondi à la seconde supérieure) et le chronomètre (marche, tours, `mm:ss,d`).

**Fichiers.** Créer `apps/web/src/time/countdown.ts`, `apps/web/src/time/countdown.test.ts`,
`apps/web/src/time/stopwatch.ts`, `apps/web/src/time/stopwatch.test.ts`.

**Interfaces.**
- Consomme : rien.
- Produit (T5 et T6 importent `import * as cd from "../time/countdown"` et `import * as sw from "../time/stopwatch"`) :
```ts
// countdown.ts
export type CountdownPhase = "ready" | "running" | "paused" | "ended";
export interface Countdown { readonly durationMs: number; readonly phase: CountdownPhase; readonly endsAt: number | null; readonly leftMs: number; readonly typed: string; readonly typedAt: number | null }
export const MINUTE_MS = 60_000; export const MIN_MINUTES = 1; export const MAX_MINUTES = 99;
export const MAX_LEFT_MS: number;            // (99 * 60 + 59) * 1000
export const TYPE_GAP_MS = 1500; export const DEFAULT_MINUTES = 5;
export const PRESETS: readonly number[];     // [1, 3, 5, 10]
export function newCountdown(min?: number): Countdown;
export function remainingMs(c: Countdown, now: number): number;
export function preset(c: Countdown, min: number): Countdown;
export function typeDigit(c: Countdown, d: number, now: number): Countdown;
export function eraseDigit(c: Countdown): Countdown;
export function canStep(c: Countdown, by: 1 | -1, now: number): boolean;
export function step(c: Countdown, by: 1 | -1, now: number): Countdown;
export function start(c: Countdown, now: number): Countdown;
export function pause(c: Countdown, now: number): Countdown;
export function toggle(c: Countdown, now: number): Countdown;
export function reset(c: Countdown): Countdown;
export function settle(c: Countdown, now: number): { readonly c: Countdown; readonly ended: boolean };
export function formatCountdown(ms: number): string;
export function goLabel(phase: CountdownPhase): "Démarrer" | "Pause" | "Reprendre";
// stopwatch.ts
export interface Stopwatch { readonly startedAt: number | null; readonly carriedMs: number; readonly laps: readonly number[] }
export interface LapRow { readonly n: number; readonly lapMs: number; readonly totalMs: number }
export const MAX_ELAPSED_MS: number;         // (99 * 3600 + 59 * 60 + 59) * 1000 + 900
export const MAX_LAPS = 99;
export function newStopwatch(): Stopwatch;
export function isRunning(s: Stopwatch): boolean;
export function elapsedMs(s: Stopwatch, now: number): number;
export function toggle(s: Stopwatch, now: number): Stopwatch;
export function lap(s: Stopwatch, now: number): Stopwatch;
export function reset(): Stopwatch;
export function lapRows(s: Stopwatch): readonly LapRow[];   // le plus récent d'abord
export function lapText(r: LapRow): string;                // « Tour 3 · 00:12,4 · total 01:05,2 »
export function formatElapsed(ms: number): string;
export function goLabel(s: Stopwatch): "Démarrer" | "Pause" | "Reprendre";
```
- Réutilise : (nouveau module, aucun existant : `minuteur`, `chronom`, `countdown`, `stopwatch` absents du code) compter
  un minuteur et un chronomètre — `time/countdown.ts`, `time/stopwatch.ts`, DA-2.

**Test et commande bornée.**
`cd <worktree> && pnpm --filter @roomboard/web exec vitest run src/time/countdown.test.ts src/time/stopwatch.test.ts 2>&1 | tail -15`
Attendu : `Test Files  2 passed`, `Tests  N passed` avec N ≥ 22, aucune ligne `FAIL `, le nom
`01:59 après 1,5 s de marche` visible avec `--reporter=verbose` (ajouter l'option pour la preuve finale).

**Contraintes (recopiées).**
- G1 TDD : le test d'abord, vu rouge (commande lancée, échec lu), puis le code, puis vert.
- G2 Logique du temps testée avec une horloge simulée : `now` passé en paramètre ; aucune attente réelle.
- G3 Temps compté sur l'horloge : le reste et le temps écoulé se relisent à partir de `now` ; jamais en additionnant des tics.
- G6 Aucun terme technique à l'écran : textes exacts « Démarrer », « Pause », « Reprendre », « Tour », « total ».
- G9 Aucun seuil relevé, aucun test désactivé ni sauté.
- G11 Git : `git add <fichier>` un par un ; jamais `git add -A`, `git add .`, `git commit -a`, `--force`, tag, release ;
  auteur `jejeasterix <jejeasterix@users.noreply.github.com>`, message en anglais, dernière ligne
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- G12 Commande bornée ci-dessus ; jamais `scripts/verifier.sh`.
- G14 Rapport : une ligne `Réutilisation : …` par ligne `Réutilise :`.

**Interdits.** Toucher un autre fichier ; DOM, `performance.now()` ou `Date` dans ces modules (`now` arrive en paramètre) ;
un état mutable partagé (les fonctions rendent un nouvel état figé).

**Terminé quand.** Les deux fichiers de test passent (N ≥ 22), le typage de `apps/web` ne signale aucune erreur sur ces
fichiers, un commit.

**Étapes.**

- [ ] **1. Écrire `apps/web/src/time/countdown.test.ts`.**
```ts
import { describe, expect, it } from "vitest";
import { canStep, eraseDigit, formatCountdown, goLabel, MAX_LEFT_MS, newCountdown, pause, preset, remainingMs, reset, settle, start, step, toggle, typeDigit } from "./countdown";

const MIN = 60_000;
describe("minuteur (OH14, DA-2, #16 à #18)", () => {
  it("05:00 au départ, prêt, bouton « Démarrer »", () => {
    const c = newCountdown();
    expect(c.phase).toBe("ready");
    expect(formatCountdown(remainingMs(c, 0))).toBe("05:00");
    expect(goLabel(c.phase)).toBe("Démarrer");
  });
  it("« 3 min » : 03:00 ; « + » : 04:00 ; « − » deux fois : 02:00 (S1)", () => {
    let c = preset(newCountdown(), 3);
    expect(formatCountdown(remainingMs(c, 0))).toBe("03:00");
    c = step(c, 1, 0);
    expect(formatCountdown(remainingMs(c, 0))).toBe("04:00");
    c = step(step(c, -1, 0), -1, 0);
    expect(formatCountdown(remainingMs(c, 0))).toBe("02:00");
  });
  it("01:59 après 1,5 s de marche", () => {
    const c = start(preset(newCountdown(), 2), 10_000);
    expect(goLabel(c.phase)).toBe("Pause");
    expect(formatCountdown(remainingMs(c, 11_500))).toBe("01:59");
    expect(formatCountdown(remainingMs(c, 13_500))).toBe("01:57");
  });
  it("le reste se relit sur l'horloge : lire mille fois sans avancer ne change rien, un saut de 30 s se voit d'un coup", () => {
    const c = start(newCountdown(), 0);
    for (let i = 0; i < 1000; i++) expect(remainingMs(c, 0)).toBe(5 * MIN);
    expect(remainingMs(c, 30_000)).toBe(5 * MIN - 30_000);
  });
  it("« 00:01 » jusqu'à la fin, « 00:00 » à la fin ; settle : une seule fin", () => {
    const c = start(newCountdown(1), 0);
    expect(formatCountdown(remainingMs(c, MIN - 1))).toBe("00:01");
    expect(settle(c, MIN - 1).ended).toBe(false);
    const done = settle(c, MIN);
    expect(done.ended).toBe(true);
    expect(done.c.phase).toBe("ended");
    expect(formatCountdown(remainingMs(done.c, MIN + 5000))).toBe("00:00");
    expect(settle(done.c, MIN + 5000).ended).toBe(false);
  });
  it("pause fige le reste ; reprise repart du reste (« Reprendre »)", () => {
    const p = pause(start(newCountdown(1), 0), 20_000);
    expect(p.phase).toBe("paused");
    expect(goLabel(p.phase)).toBe("Reprendre");
    expect(remainingMs(p, 99_000)).toBe(40_000);
    const r = start(p, 100_000);
    expect(remainingMs(r, 110_000)).toBe(30_000);
    expect(toggle(r, 110_000).phase).toBe("paused");
  });
  it("Entrée (start) sans effet en marche", () => {
    const c = start(newCountdown(), 0);
    expect(start(c, 5000)).toBe(c);
  });
  it("chiffres : « 1 » puis « 0 » à moins de 1,5 s : 10 min ; « 0 » à 1,5 s ou plus : refusé seul", () => {
    const one = typeDigit(newCountdown(), 1, 0);
    expect(one.durationMs).toBe(MIN);
    expect(typeDigit(one, 0, 1499).durationMs).toBe(10 * MIN);
    expect(typeDigit(one, 0, 1500).durationMs).toBe(MIN);
  });
  it("« 0 » seul refusé ; « 0 » puis « 5 » : 5 min ; « 0 » « 0 » : refusé", () => {
    const zero = typeDigit(newCountdown(3), 0, 0);
    expect(zero.durationMs).toBe(3 * MIN);
    expect(typeDigit(zero, 5, 100).durationMs).toBe(5 * MIN);
    expect(typeDigit(zero, 0, 100).durationMs).toBe(3 * MIN);
  });
  it("deux chiffres au plus : le troisième recommence", () => {
    const c = typeDigit(typeDigit(typeDigit(newCountdown(), 1, 0), 2, 100), 3, 200);
    expect(c.durationMs).toBe(3 * MIN);
  });
  it("chiffres et Retour arrière sans effet en marche ou en pause", () => {
    const run = start(newCountdown(), 0);
    expect(typeDigit(run, 7, 10)).toBe(run);
    expect(eraseDigit(run)).toBe(run);
    const p = pause(run, 10);
    expect(typeDigit(p, 7, 20)).toBe(p);
  });
  it("Retour arrière efface le dernier chiffre : « 10 » → 1 min", () => {
    const ten = typeDigit(typeDigit(newCountdown(), 1, 0), 0, 100);
    const back = eraseDigit(ten);
    expect(back.durationMs).toBe(MIN);
    expect(back.typed).toBe("1");
  });
  it("1 à 99 min : « − » grisé à 1 min, « + » grisé à 99 min, bornes", () => {
    expect(canStep(newCountdown(1), -1, 0)).toBe(false);
    expect(step(newCountdown(1), -1, 0).durationMs).toBe(MIN);
    expect(canStep(newCountdown(99), 1, 0)).toBe(false);
    expect(newCountdown(150).durationMs).toBe(99 * MIN);
    expect(newCountdown(0).durationMs).toBe(MIN);
  });
  it("en marche : « − » grisé sous 1 min de reste ; « + » jusqu'à 99:59", () => {
    const c = start(newCountdown(1), 0);
    expect(canStep(c, -1, 1)).toBe(false);
    const big = step(start(newCountdown(99), 0), 1, 0);
    expect(remainingMs(big, 0)).toBe(MAX_LEFT_MS);
    expect(formatCountdown(MAX_LEFT_MS)).toBe("99:59");
    expect(canStep(big, 1, 0)).toBe(false);
    expect(remainingMs(step(start(newCountdown(5), 0), 1, 30_000), 30_000)).toBe(5 * MIN + 30_000);
  });
  it("durées toutes prêtes : sans effet en marche ; en pause, remettent à prêt avec la nouvelle durée", () => {
    const run = start(newCountdown(), 0);
    expect(preset(run, 3)).toBe(run);
    const p = preset(pause(run, 1000), 10);
    expect(p.phase).toBe("ready");
    expect(p.durationMs).toBe(10 * MIN);
  });
  it("R : retour à prêt, durée gardée ; Démarrer après la fin repart de la durée", () => {
    const c = start(newCountdown(3), 0);
    const r = reset(c);
    expect(r.phase).toBe("ready");
    expect(remainingMs(r, 50_000)).toBe(3 * MIN);
    const ended = settle(c, 3 * MIN).c;
    expect(goLabel(ended.phase)).toBe("Démarrer");
    expect(remainingMs(start(ended, 200_000), 200_000)).toBe(3 * MIN);
  });
});
```

- [ ] **2. Lancer, voir rouge.** Commande de la section, sur le seul `countdown.test.ts` : échec attendu
  `Failed to resolve import "./countdown"`.

- [ ] **3. Écrire `apps/web/src/time/countdown.ts`.**
```ts
// OH14 (DA-2, cadrage #16 à #18) : minuteur sans DOM. États figés, `now` toujours en paramètre (millisecondes d'une
// horloge monotone) : le reste se relit sur l'horloge, jamais en additionnant des tics.
export type CountdownPhase = "ready" | "running" | "paused" | "ended";
export interface Countdown {
  readonly durationMs: number;
  readonly phase: CountdownPhase;
  /** Fin prévue, en marche seulement. */
  readonly endsAt: number | null;
  /** Reste hors marche : la durée (`ready`), le reste figé (`paused`), 0 (`ended`). */
  readonly leftMs: number;
  /** Chiffres tapés au clavier (deux au plus) et heure du dernier. */
  readonly typed: string;
  readonly typedAt: number | null;
}
export const MINUTE_MS = 60_000;
export const MIN_MINUTES = 1;
export const MAX_MINUTES = 99;
/** « + » mène le reste jusqu'à 99:59. */
export const MAX_LEFT_MS = (99 * 60 + 59) * 1000;
/** Deux chiffres tapés à moins de 1,5 s l'un de l'autre font un nombre. */
export const TYPE_GAP_MS = 1500;
export const DEFAULT_MINUTES = 5;
export const PRESETS: readonly number[] = Object.freeze([1, 3, 5, 10]);

const clampMin = (m: number): number => Math.min(MAX_MINUTES, Math.max(MIN_MINUTES, Math.round(m)));
const pad2 = (n: number): string => String(n).padStart(2, "0");
const idle = (c: Countdown): boolean => c.phase === "ready" || c.phase === "ended";

export function newCountdown(min: number = DEFAULT_MINUTES): Countdown {
  const ms = clampMin(min) * MINUTE_MS;
  return { durationMs: ms, phase: "ready", endsAt: null, leftMs: ms, typed: "", typedAt: null };
}

export function remainingMs(c: Countdown, now: number): number {
  return c.phase === "running" && c.endsAt !== null ? Math.max(0, c.endsAt - now) : c.leftMs;
}

/** « 1 min » … « 10 min » : sans effet en marche ; en pause, remet à `ready` avec la nouvelle durée. */
export function preset(c: Countdown, min: number): Countdown {
  return c.phase === "running" ? c : newCountdown(min);
}

/** Chiffre tapé (0 à 9) : des minutes, deux au plus à moins de 1,5 s ; sans effet en marche ou en pause ; « 0 » seul refusé. */
export function typeDigit(c: Countdown, d: number, now: number): Countdown {
  if (!idle(c) || !Number.isInteger(d) || d < 0 || d > 9) return c;
  const joined = c.typed.length === 1 && c.typedAt !== null && now - c.typedAt < TYPE_GAP_MS;
  const typed = joined ? `${c.typed}${d}` : String(d);
  const min = Number(typed);
  if (min < MIN_MINUTES) return { ...c, typed: typed.length < 2 ? typed : "", typedAt: now };
  return { ...newCountdown(min), typed, typedAt: now };
}

/** Retour arrière : efface le dernier chiffre tapé ; sans effet en marche ou en pause. */
export function eraseDigit(c: Countdown): Countdown {
  if (!idle(c) || c.typed === "") return c;
  const typed = c.typed.slice(0, -1);
  const min = Number(typed);
  if (typed === "" || min < MIN_MINUTES) return { ...c, typed: "", typedAt: null };
  return { ...newCountdown(min), typed, typedAt: c.typedAt };
}

/** « + » et « − » : une minute ; prêt : sur la durée (1 à 99) ; en marche ou en pause : sur le reste. */
export function canStep(c: Countdown, by: 1 | -1, now: number): boolean {
  if (idle(c)) {
    const min = Math.round(c.durationMs / MINUTE_MS);
    return by > 0 ? min < MAX_MINUTES : min > MIN_MINUTES;
  }
  const left = remainingMs(c, now);
  return by > 0 ? left < MAX_LEFT_MS : left >= MINUTE_MS;
}

export function step(c: Countdown, by: 1 | -1, now: number): Countdown {
  if (!canStep(c, by, now)) return c;
  if (idle(c)) return newCountdown(Math.round(c.durationMs / MINUTE_MS) + by);
  const left = Math.min(MAX_LEFT_MS, remainingMs(c, now) + by * MINUTE_MS);
  return c.phase === "running" ? { ...c, endsAt: now + left } : { ...c, leftMs: left };
}

/** Démarrer (prêt ou fini : depuis la durée) ou Reprendre (en pause : depuis le reste) ; sans effet en marche. */
export function start(c: Countdown, now: number): Countdown {
  if (c.phase === "running") return c;
  const left = c.phase === "paused" ? c.leftMs : c.durationMs;
  return { ...c, phase: "running", endsAt: now + left, leftMs: left, typed: "", typedAt: null };
}

export function pause(c: Countdown, now: number): Countdown {
  if (c.phase !== "running") return c;
  return { ...c, phase: "paused", endsAt: null, leftMs: remainingMs(c, now) };
}

export function toggle(c: Countdown, now: number): Countdown {
  return c.phase === "running" ? pause(c, now) : start(c, now);
}

/** R : retour à `ready`, durée gardée. */
export function reset(c: Countdown): Countdown {
  return { ...c, phase: "ready", endsAt: null, leftMs: c.durationMs, typed: "", typedAt: null };
}

/** Passage de la marche à la fin, une seule fois : `ended` vrai seulement sur ce passage. */
export function settle(c: Countdown, now: number): { readonly c: Countdown; readonly ended: boolean } {
  if (c.phase !== "running" || c.endsAt === null || now < c.endsAt) return { c, ended: false };
  return { c: { ...c, phase: "ended", endsAt: null, leftMs: 0 }, ended: true };
}

/** Reste `mm:ss`, arrondi à la seconde supérieure : « 00:01 » jusqu'à la fin. */
export function formatCountdown(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${pad2(Math.floor(s / 60))}:${pad2(s % 60)}`;
}

export function goLabel(phase: CountdownPhase): "Démarrer" | "Pause" | "Reprendre" {
  return phase === "running" ? "Pause" : phase === "paused" ? "Reprendre" : "Démarrer";
}
```

- [ ] **4. Lancer, voir vert** (`countdown.test.ts` seul : 16 tests).

- [ ] **5. Écrire `apps/web/src/time/stopwatch.test.ts`.**
```ts
import { describe, expect, it } from "vitest";
import { elapsedMs, formatElapsed, goLabel, isRunning, lap, lapRows, lapText, MAX_ELAPSED_MS, MAX_LAPS, newStopwatch, reset, toggle } from "./stopwatch";

describe("chronomètre (OH14, DA-2, #19)", () => {
  it("à zéro : 00:00,0, « Démarrer »", () => {
    const s = newStopwatch();
    expect(formatElapsed(elapsedMs(s, 5000))).toBe("00:00,0");
    expect(goLabel(s)).toBe("Démarrer");
    expect(isRunning(s)).toBe(false);
  });
  it("Démarrer, 1,2 s, Tour, 0,5 s, Tour : deux tours, le plus récent en haut (S3)", () => {
    let s = toggle(newStopwatch(), 1000);
    s = lap(s, 2200);
    s = lap(s, 2700);
    expect(lapRows(s).map(lapText)).toEqual(["Tour 2 · 00:00,5 · total 00:01,7", "Tour 1 · 00:01,2 · total 00:01,2"]);
  });
  it("Pause : figé, « Reprendre » ; reprise : le temps s'ajoute", () => {
    const p = toggle(toggle(newStopwatch(), 0), 1500);
    expect(isRunning(p)).toBe(false);
    expect(elapsedMs(p, 99_000)).toBe(1500);
    expect(goLabel(p)).toBe("Reprendre");
    const r = toggle(p, 10_000);
    expect(elapsedMs(r, 10_400)).toBe(1900);
    expect(goLabel(r)).toBe("Pause");
  });
  it("Tour sans effet à l'arrêt ; 99 tours au plus", () => {
    const stopped = newStopwatch();
    expect(lap(stopped, 100)).toBe(stopped);
    let s = toggle(newStopwatch(), 0);
    for (let i = 1; i <= MAX_LAPS + 5; i++) s = lap(s, i * 10);
    expect(s.laps).toHaveLength(MAX_LAPS);
  });
  it("Remettre à zéro : 00:00,0, aucun tour", () => {
    const s = reset();
    expect(formatElapsed(elapsedMs(s, 10_000))).toBe("00:00,0");
    expect(lapRows(s)).toEqual([]);
  });
  it("dixièmes, puis h:mm:ss,d au-delà d'une heure ; plafond 99:59:59,9", () => {
    expect(formatElapsed(12_449)).toBe("00:12,4");
    expect(formatElapsed(3_600_000)).toBe("1:00:00,0");
    expect(formatElapsed(MAX_ELAPSED_MS + 50_000)).toBe("99:59:59,9");
    expect(elapsedMs(toggle(newStopwatch(), 0), 400 * 3_600_000)).toBe(MAX_ELAPSED_MS);
  });
  it("le temps se relit sur l'horloge : lire mille fois sans avancer ne change rien", () => {
    const s = toggle(newStopwatch(), 0);
    for (let i = 0; i < 1000; i++) expect(elapsedMs(s, 2000)).toBe(2000);
  });
});
```

- [ ] **6. Lancer, voir rouge** (`Failed to resolve import "./stopwatch"`).

- [ ] **7. Écrire `apps/web/src/time/stopwatch.ts`.**
```ts
// OH14 (DA-2, cadrage #19) : chronomètre sans DOM. Temps écoulé = reporté + (now − départ) : relu sur l'horloge.
export interface Stopwatch {
  /** Départ de la marche en cours ; null à l'arrêt. */
  readonly startedAt: number | null;
  /** Temps des marches finies. */
  readonly carriedMs: number;
  /** Total à chaque tour, du plus ancien au plus récent. */
  readonly laps: readonly number[];
}
export interface LapRow { readonly n: number; readonly lapMs: number; readonly totalMs: number }
/** Plafond 99:59:59,9. */
export const MAX_ELAPSED_MS = (99 * 3600 + 59 * 60 + 59) * 1000 + 900;
export const MAX_LAPS = 99;

const pad2 = (n: number): string => String(n).padStart(2, "0");

export const newStopwatch = (): Stopwatch => ({ startedAt: null, carriedMs: 0, laps: [] });
export const isRunning = (s: Stopwatch): boolean => s.startedAt !== null;

export function elapsedMs(s: Stopwatch, now: number): number {
  const run = s.startedAt === null ? 0 : Math.max(0, now - s.startedAt);
  return Math.min(MAX_ELAPSED_MS, s.carriedMs + run);
}

/** Démarrer, Pause, Reprendre : le même bouton. */
export function toggle(s: Stopwatch, now: number): Stopwatch {
  return s.startedAt === null ? { ...s, startedAt: now } : { ...s, startedAt: null, carriedMs: elapsedMs(s, now) };
}

/** Tour : en marche seulement, 99 au plus. */
export function lap(s: Stopwatch, now: number): Stopwatch {
  if (s.startedAt === null || s.laps.length >= MAX_LAPS) return s;
  return { ...s, laps: [...s.laps, elapsedMs(s, now)] };
}

export const reset = (): Stopwatch => newStopwatch();

/** Le tour le plus récent d'abord. */
export function lapRows(s: Stopwatch): readonly LapRow[] {
  return s.laps.map((total, i) => ({ n: i + 1, lapMs: total - (i === 0 ? 0 : s.laps[i - 1]!), totalMs: total })).reverse();
}

/** `mm:ss,d` (dixièmes), `h:mm:ss,d` au-delà d'une heure. */
export function formatElapsed(ms: number): string {
  const v = Math.max(0, Math.min(MAX_ELAPSED_MS, Math.floor(ms)));
  const tenths = Math.floor((v % 1000) / 100);
  const s = Math.floor(v / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return h > 0 ? `${h}:${pad2(m)}:${pad2(sec)},${tenths}` : `${pad2(m)}:${pad2(sec)},${tenths}`;
}

export const lapText = (r: LapRow): string => `Tour ${r.n} · ${formatElapsed(r.lapMs)} · total ${formatElapsed(r.totalMs)}`;

export function goLabel(s: Stopwatch): "Démarrer" | "Pause" | "Reprendre" {
  return s.startedAt !== null ? "Pause" : s.carriedMs > 0 ? "Reprendre" : "Démarrer";
}
```

- [ ] **8. Lancer les deux fichiers, voir vert** (commande de la section avec `--reporter=verbose` : N ≥ 22, nom
  `01:59 après 1,5 s de marche` présent). Typage :
  `cd <worktree>/apps/web && pnpm exec tsc --noEmit 2>&1 | grep "src/time/" | head -5` → aucune ligne.

- [ ] **9. Commit.**
  `git -C <worktree> add apps/web/src/time/countdown.ts apps/web/src/time/countdown.test.ts apps/web/src/time/stopwatch.ts apps/web/src/time/stopwatch.test.ts`
  puis le commit de G11, message `feat(time): countdown and stopwatch logic on an injected clock (OH14 DA-2)`.

---

### Tâche T2 — Cadran de l'horloge et son de fin
<a id="tache-t2"></a>

**Objectif.** Un module pur de l'horloge (heure actuelle 24 h, exercice 12 h, flèches de 5 min, heure au hasard, aiguilles
tirées, textes montrés et dits) et le port du son de fin par Web Audio (trois notes synthétisées, rien sans Web Audio).

**Fichiers.** Créer `apps/web/src/time/clock-face.ts`, `apps/web/src/time/clock-face.test.ts`,
`apps/web/src/platform/chime.ts`, `apps/web/src/platform/chime.test.ts`.

**Interfaces.**
- Consomme : rien.
- Produit (lu par T5 et T6) :
```ts
// clock-face.ts
export type ClockLook = "hands" | "digits" | "both";
export interface ClockState { readonly look: ClockLook; readonly exercise: boolean; readonly minutes: number } // minutes 0..719 (exercice)
export interface HandAngles { readonly hour: number; readonly minute: number; readonly second: number | null }
export const HALF_DAY = 720;
export const MINUTE_HAND_ZONE = 0.6;
export function newClock(): ClockState;                                   // { look: "hands", exercise: false, minutes: 0 }
export function realMinutes(d: Date): number;                             // 0..1439
export function exerciseStart(d: Date): number;                           // heure actuelle sur 12 h, arrondie aux 5 min inférieures
export function setExercise(s: ClockState, on: boolean, d: Date): ClockState;
export function stepClock(s: ClockState, by: 5 | -5, d: Date): ClockState;
export function randomClock(s: ClockState, rng: () => number, d: Date): ClockState;
export function handAngles(min: number, sec?: number): HandAngles;        // degrés, sens horaire depuis 12
export function angleOf(dx: number, dy: number): number;                  // 0 ≤ a < 360, 12 = 0, 3 = 90
export function handAt(r: number, radius: number): "minute" | "hour";
export function dragMinute(min: number, angleDeg: number): number;
export function dragHour(angleDeg: number): number;
export function formatClock(min: number, h24: boolean): string;           // « 15:25 » ; « 3:25 »
export function spokenTime(min: number, h24: boolean): string;           // « Il est 3 h 25 »
// chime.ts
export interface ChimePort { unlock(): void; play(): void }
export const CHIME_NOTES: readonly { readonly hz: number; readonly at: number }[]; // mi 659,25 à 0 ; do 523,25 à 0,35 ; mi à 0,7
export const CHIME_DECAY_S = 1.2;
export const CHIME_GAIN = 0.2;
export function webChime(win: Window): ChimePort | null;
```
- Écart assumé au cadrage DA-2 : `dragMinute(min, angleDeg)` prend l'angle visé (l'aiguille suit le doigt, l'heure suit
  au passage du 12) au lieu de `(min, from, to)` ; S4 (« du 12 au 3 : 3:15 » depuis 15 h 25) ne tient qu'ainsi.
- Réutilise : (nouveau module, aucun existant : `horloge` absent du code) lire l'horloge — `time/clock-face.ts`, DA-2.
- Réutilise : (nouveau module, aucun existant : `git grep AudioContext` vide) son de fin — `platform/chime.ts`, DA-5.

**Test et commande bornée.**
`cd <worktree> && pnpm --filter @roomboard/web exec vitest run src/time/clock-face.test.ts src/platform/chime.test.ts --reporter=verbose 2>&1 | tail -40`
Attendu : `Tests  N passed` avec N ≥ 17, aucune ligne `FAIL `, nom
`aiguille des minutes tirée du 12 au 3 : 3:15 depuis 3:25 (S4)` présent.

**Contraintes (recopiées).**
- G1 TDD : le test d'abord, vu rouge, puis le code, puis vert.
- G2 Horloge simulée : l'heure arrive en `Date` fixe dans les tests ; un faux `AudioContext` ; aucune attente réelle.
- G3 Heure lue sur `new Date()` par l'appelant (T5), jamais calculée par des tics.
- G4 Son synthétisé, aucun fichier, aucun téléchargement (`THIRD_PARTY_NOTICES` n'a rien à citer pour le son).
- G6 Textes exacts : « Il est 3 h 25 », « 15:25 », « 3:25 » ; aucun terme technique.
- G9 Aucun seuil relevé, aucun test désactivé ni sauté.
- G11 Git (forme de l'en-tête) : ajout fichier par fichier, auteur `jejeasterix`, message en anglais, `Co-Authored-By`.
- G12 Commande bornée ci-dessus ; jamais `scripts/verifier.sh`.
- G14 Rapport : une ligne `Réutilisation : …` par ligne `Réutilise :`.

**Interdits.** Toucher un autre fichier ; `new Date()` ou `Math.random()` appelés dans `clock-face.ts` (la date et le hasard
arrivent en paramètre) ; une erreur levée par `webChime` ou `play()` sans Web Audio.

**Terminé quand.** Les deux fichiers passent (N ≥ 17), aucune erreur de typage sur ces fichiers, un commit.

**Étapes.**

- [ ] **1. Écrire `apps/web/src/time/clock-face.test.ts`.**
```ts
import { describe, expect, it } from "vitest";
import { angleOf, dragHour, dragMinute, formatClock, handAngles, handAt, newClock, randomClock, realMinutes, setExercise, spokenTime, stepClock, type ClockState } from "./clock-face";

const at1525 = new Date(2026, 10, 30, 15, 25, 10);
describe("horloge (OH14, DA-2, #20 à #22)", () => {
  it("heure actuelle : 15:25 en 24 h ; « Il est 15 h 25 »", () => {
    expect(realMinutes(at1525)).toBe(925);
    expect(formatClock(925, true)).toBe("15:25");
    expect(spokenTime(925, true)).toBe("Il est 15 h 25");
  });
  it("exercice sur 12 h : 3:25, 12:05 ; « Il est 3 h 25 », « Il est 3 h », « Il est 3 h 05 »", () => {
    expect(formatClock(205, false)).toBe("3:25");
    expect(formatClock(5, false)).toBe("12:05");
    expect(spokenTime(205, false)).toBe("Il est 3 h 25");
    expect(spokenTime(180, false)).toBe("Il est 3 h");
    expect(spokenTime(185, false)).toBe("Il est 3 h 05");
  });
  it("aspect par défaut « Aiguilles », en heure actuelle", () => {
    expect(newClock()).toEqual({ look: "hands", exercise: false, minutes: 0 });
  });
  it("l'exercice part de l'heure actuelle arrondie aux 5 min inférieures", () => {
    expect(setExercise(newClock(), true, new Date(2026, 10, 30, 15, 27, 0))).toMatchObject({ exercise: true, minutes: 205 });
    const ex = setExercise(newClock(), true, at1525);
    expect(setExercise(ex, false, at1525).exercise).toBe(false);
  });
  it("→ et ↑ : +5 min, ← et ↓ : −5 min ; 12 h boucle ; une flèche en heure actuelle passe en exercice", () => {
    const ex: ClockState = { look: "both", exercise: true, minutes: 195 };
    expect(stepClock(ex, 5, at1525).minutes).toBe(200);
    expect(stepClock(stepClock(ex, -5, at1525), -5, at1525).minutes).toBe(185);
    expect(stepClock({ ...ex, minutes: 715 }, 5, at1525).minutes).toBe(0);
    expect(stepClock({ ...ex, minutes: 0 }, -5, at1525).minutes).toBe(715);
    expect(stepClock(newClock(), 5, at1525)).toMatchObject({ exercise: true, minutes: 210 });
  });
  it("H : un multiple de 5 min tiré au hasard, jamais l'heure montrée", () => {
    for (const r of [0, 0.25, 0.5, 0.999999]) {
      for (const m of [0, 205, 710, 715]) {
        const n = randomClock({ look: "both", exercise: true, minutes: m }, () => r, at1525).minutes;
        expect(n % 5, `${r} ${m}`).toBe(0);
        expect(n, `${r} ${m}`).not.toBe(m);
        expect(n >= 0 && n < 720, `${r} ${m}`).toBe(true);
      }
    }
    expect(randomClock(newClock(), () => 0.5, at1525).exercise).toBe(true);
  });
  it("aiguilles : heures, minutes, secondes (secondes en heure actuelle seulement)", () => {
    expect(handAngles(180)).toEqual({ hour: 90, minute: 0, second: null });
    const a = handAngles(925, 30);
    expect(a.hour).toBeCloseTo(102.5, 6);
    expect(a.minute).toBeCloseTo(153, 6);
    expect(a.second).toBe(180);
  });
  it("angleOf : 12 à 0°, 3 à 90°, 6 à 180°, 9 à 270°", () => {
    expect(angleOf(0, -10)).toBeCloseTo(0, 6);
    expect(angleOf(10, 0)).toBeCloseTo(90, 6);
    expect(angleOf(0, 10)).toBeCloseTo(180, 6);
    expect(angleOf(-10, 0)).toBeCloseTo(270, 6);
  });
  it("appui à plus de 60 % du rayon : aiguille des minutes ; sinon celle des heures", () => {
    expect(handAt(61, 100)).toBe("minute");
    expect(handAt(60, 100)).toBe("hour");
    expect(handAt(10, 100)).toBe("hour");
  });
  it("aiguille des minutes tirée du 12 au 3 : 3:15 depuis 3:25 (S4)", () => {
    let m = 205;
    for (const a of [0, 30, 60, 90]) m = dragMinute(m, a);
    expect(formatClock(m, false)).toBe("3:15");
  });
  it("passer le 12 change l'heure, comme une vraie horloge", () => {
    expect(dragMinute(235, 6)).toBe(241);
    expect(dragMinute(241, 354)).toBe(239);
  });
  it("aiguille des heures : l'angle donne l'heure, arrondie à 5 min", () => {
    expect(dragHour(90)).toBe(180);
    expect(dragHour(91)).toBe(180);
    expect(dragHour(93)).toBe(185);
    expect(dragHour(359)).toBe(0);
  });
});
```

- [ ] **2. Lancer, voir rouge** (`Failed to resolve import "./clock-face"`).

- [ ] **3. Écrire `apps/web/src/time/clock-face.ts`.**
```ts
// OH14 (DA-2, cadrage #20 à #22) : horloge sans DOM. Heure actuelle sur 24 h (lue par l'appelant sur `new Date()`),
// exercice sur 12 h comme le cadran ; la date et le hasard arrivent en paramètre.
export type ClockLook = "hands" | "digits" | "both";
export interface ClockState {
  readonly look: ClockLook;
  readonly exercise: boolean;
  /** Heure de l'exercice, minutes depuis 12 h (0 à 719) ; sans effet en heure actuelle. */
  readonly minutes: number;
}
export interface HandAngles { readonly hour: number; readonly minute: number; readonly second: number | null }
export const HALF_DAY = 720;
/** Un appui à plus de 60 % du rayon prend l'aiguille des minutes. */
export const MINUTE_HAND_ZONE = 0.6;

const mod = (v: number, n: number): number => ((v % n) + n) % n;
const pad2 = (n: number): string => String(n).padStart(2, "0");

export const newClock = (): ClockState => ({ look: "hands", exercise: false, minutes: 0 });
export const realMinutes = (d: Date): number => d.getHours() * 60 + d.getMinutes();
export const exerciseStart = (d: Date): number => Math.floor(mod(realMinutes(d), HALF_DAY) / 5) * 5;

export function setExercise(s: ClockState, on: boolean, d: Date): ClockState {
  if (on === s.exercise) return s;
  return on ? { ...s, exercise: true, minutes: exerciseStart(d) } : { ...s, exercise: false };
}

/** Flèches : 5 min ; en heure actuelle, passe en exercice depuis l'heure arrondie. */
export function stepClock(s: ClockState, by: 5 | -5, d: Date): ClockState {
  const base = s.exercise ? s.minutes : exerciseStart(d);
  return { ...s, exercise: true, minutes: mod(base + by, HALF_DAY) };
}

/** H : un multiple de 5 min tiré parmi les 143 autres que l'heure montrée. */
export function randomClock(s: ClockState, rng: () => number, d: Date): ClockState {
  const base = s.exercise ? s.minutes : exerciseStart(d);
  const slots = HALF_DAY / 5;
  let pick = Math.min(slots - 2, Math.floor(rng() * (slots - 1))) * 5;
  if (pick >= base) pick += 5;
  return { ...s, exercise: true, minutes: mod(pick, HALF_DAY) };
}

export function handAngles(min: number, sec?: number): HandAngles {
  const m = mod(min, HALF_DAY);
  return {
    hour: (m / HALF_DAY) * 360,
    minute: (mod(m, 60) / 60) * 360 + (sec === undefined ? 0 : sec / 10),
    second: sec === undefined ? null : sec * 6,
  };
}

/** Angle d'un point vu du centre, en degrés, sens horaire depuis 12 (y vers le bas). */
export const angleOf = (dx: number, dy: number): number => mod((Math.atan2(dx, -dy) * 180) / Math.PI, 360);

export const handAt = (r: number, radius: number): "minute" | "hour" => (r > MINUTE_HAND_ZONE * radius ? "minute" : "hour");

/** L'aiguille des minutes suit le doigt (arrondi à la minute) ; l'heure suit au passage du 12. */
export function dragMinute(min: number, angleDeg: number): number {
  const target = mod(Math.round(angleDeg / 6), 60);
  let d = target - mod(min, 60);
  if (d > 30) d -= 60;
  else if (d <= -30) d += 60;
  return mod(min + d, HALF_DAY);
}

/** L'aiguille des heures donne l'heure, arrondie à 5 min. */
export const dragHour = (angleDeg: number): number => mod(Math.round((mod(angleDeg, 360) * 2) / 5) * 5, HALF_DAY);

export function formatClock(min: number, h24: boolean): string {
  const m = mod(Math.floor(min), h24 ? 2 * HALF_DAY : HALF_DAY);
  const h = Math.floor(m / 60);
  return h24 ? `${pad2(h)}:${pad2(m % 60)}` : `${h === 0 ? 12 : h}:${pad2(m % 60)}`;
}

/** Nom du cadran pour les lecteurs d'écran. */
export function spokenTime(min: number, h24: boolean): string {
  const m = mod(Math.floor(min), h24 ? 2 * HALF_DAY : HALF_DAY);
  const h = Math.floor(m / 60);
  const hh = h24 ? h : h === 0 ? 12 : h;
  return m % 60 === 0 ? `Il est ${hh} h` : `Il est ${hh} h ${pad2(m % 60)}`;
}
```

- [ ] **4. Lancer, voir vert** (12 tests).

- [ ] **5. Écrire `apps/web/src/platform/chime.test.ts`.**
```ts
import { describe, expect, it, vi } from "vitest";
import { CHIME_DECAY_S, CHIME_GAIN, CHIME_NOTES, webChime } from "./chime";

let made = 0;
class FakeCtx {
  state = "suspended";
  currentTime = 10;
  destination = {};
  oscs: { type: string; hz: number; at: number; stop: number }[] = [];
  gains: { set: [number, number][]; ramp: [number, number][] }[] = [];
  resume = vi.fn(async () => { this.state = "running"; });
  constructor() { made += 1; }
  createOscillator() {
    const o = { type: "", hz: 0, at: -1, stop: -1 };
    this.oscs.push(o);
    return {
      set type(v: string) { o.type = v; },
      frequency: { setValueAtTime: (v: number) => { o.hz = v; } },
      connect: () => undefined,
      start: (t: number) => { o.at = t; },
      stop: (t: number) => { o.stop = t; },
    };
  }
  createGain() {
    const g = { set: [] as [number, number][], ramp: [] as [number, number][] };
    this.gains.push(g);
    return {
      gain: { setValueAtTime: (v: number, t: number) => g.set.push([v, t]), exponentialRampToValueAtTime: (v: number, t: number) => g.ramp.push([v, t]) },
      connect: () => undefined,
    };
  }
}
const winWith = (ctor: unknown, key = "AudioContext") => ({ [key]: ctor }) as unknown as Window;

describe("son de fin (OH14, DA-5, #24)", () => {
  it("sans Web Audio : null, sans erreur", () => {
    expect(webChime({} as Window)).toBeNull();
  });
  it("webkitAudioContext accepté", () => {
    expect(webChime(winWith(FakeCtx, "webkitAudioContext"))).not.toBeNull();
  });
  it("unlock crée et reprend le contexte, une seule fois", () => {
    made = 0;
    const port = webChime(winWith(FakeCtx))!;
    expect(made).toBe(0);
    port.unlock();
    port.unlock();
    expect(made).toBe(1);
  });
  it("play : trois notes mi, do, mi à 0, 0,35 et 0,7 s, sinus, gain 0,2, déclin 1,2 s", () => {
    let ctx: FakeCtx | null = null;
    class Spy extends FakeCtx { constructor() { super(); ctx = this; } }
    const port = webChime(winWith(Spy))!;
    port.unlock();
    port.play();
    expect(CHIME_NOTES.map((n) => [n.hz, n.at])).toEqual([[659.25, 0], [523.25, 0.35], [659.25, 0.7]]);
    expect(ctx!.oscs.map((o) => [o.type, o.hz, o.at, o.stop])).toEqual(CHIME_NOTES.map((n) => ["sine", n.hz, 10 + n.at, 10 + n.at + CHIME_DECAY_S]));
    expect(ctx!.gains.map((g) => g.set[0])).toEqual(CHIME_NOTES.map((n) => [CHIME_GAIN, 10 + n.at]));
    expect(ctx!.gains.every((g) => g.ramp.length === 1)).toBe(true);
  });
  it("play sans unlock crée le contexte", () => {
    made = 0;
    webChime(winWith(FakeCtx))!.play();
    expect(made).toBe(1);
  });
  it("contexte qui refuse de naître : play ne lève pas", () => {
    class Broken { constructor() { throw new Error("refusé"); } }
    const port = webChime(winWith(Broken))!;
    expect(() => { port.unlock(); port.play(); }).not.toThrow();
  });
});
```

- [ ] **6. Lancer, voir rouge** (`Failed to resolve import "./chime"`).

- [ ] **7. Écrire `apps/web/src/platform/chime.ts`.**
```ts
// OH14 (DA-5, cadrage #24) : son de fin synthétisé par Web Audio, aucun fichier. Le contexte naît au premier
// « Démarrer » (`unlock`, un geste de l'utilisateur : règle de lecture automatique des navigateurs). Sans Web Audio : rien.
export interface ChimePort {
  unlock(): void;
  play(): void;
}
/** Trois notes douces : mi, do, mi. */
export const CHIME_NOTES: readonly { readonly hz: number; readonly at: number }[] = Object.freeze([
  { hz: 659.25, at: 0 },
  { hz: 523.25, at: 0.35 },
  { hz: 659.25, at: 0.7 },
]);
export const CHIME_DECAY_S = 1.2;
export const CHIME_GAIN = 0.2;

type AudioCtor = new () => AudioContext;

export function webChime(win: Window): ChimePort | null {
  const w = win as Window & { AudioContext?: AudioCtor; webkitAudioContext?: AudioCtor };
  const Ctor = w.AudioContext ?? w.webkitAudioContext;
  if (Ctor === undefined) return null;
  let ctx: AudioContext | null = null;
  let broken = false;
  const ensure = (): AudioContext | null => {
    if (ctx === null && !broken) {
      try {
        ctx = new Ctor();
      } catch {
        broken = true;
        return null;
      }
    }
    if (ctx !== null && ctx.state === "suspended") void ctx.resume().catch(() => undefined);
    return ctx;
  };
  return {
    unlock() {
      ensure();
    },
    play() {
      const c = ensure();
      if (c === null) return;
      try {
        const t0 = c.currentTime;
        for (const n of CHIME_NOTES) {
          const o = c.createOscillator();
          const g = c.createGain();
          o.type = "sine";
          o.frequency.setValueAtTime(n.hz, t0 + n.at);
          g.gain.setValueAtTime(CHIME_GAIN, t0 + n.at);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + n.at + CHIME_DECAY_S);
          o.connect(g);
          g.connect(c.destination);
          o.start(t0 + n.at);
          o.stop(t0 + n.at + CHIME_DECAY_S);
        }
      } catch {
        // Son impossible : la fin reste montrée et annoncée.
      }
    },
  };
}
```

- [ ] **8. Lancer les deux fichiers, voir vert** (commande de la section : N ≥ 17, nom S4 présent). Typage :
  `cd <worktree>/apps/web && pnpm exec tsc --noEmit 2>&1 | grep -E "src/(time|platform)/(clock-face|chime)" | head -5` →
  aucune ligne.

- [ ] **9. Commit.** `git -C <worktree> add` des quatre fichiers un par un, puis le commit de G11, message
  `feat(time): clock face logic and Web Audio end chime (OH14 DA-2, DA-5)`.

---

### Tâche T3 — Cadre de fenêtre d'outil
<a id="tache-t3"></a>

**Objectif.** Un cadre réutilisable (DA-1) : géométrie pure (place, taille, bornes dans la case, points entiers) et
composant `ToolWindow` (rangée du haut : poignée « Déplacer la fenêtre » + zone libre glissable + « Fermer » ; coin bas droit
« Agrandir la fenêtre »), au doigt par les événements de pointeur, au clavier par les flèches.

**Fichiers.** Créer `apps/web/src/ui/tool-window.ts`, `apps/web/src/ui/tool-window.test.ts`,
`apps/web/src/ui/ToolWindow.tsx`, `apps/web/src/ui/ToolWindow.test.tsx`.

**Interfaces.**
- Consomme (existant) : voir les lignes `Réutilise :`.
- Produit (lu par T6) :
```ts
// tool-window.ts
export interface WindowRect { readonly x: number; readonly y: number; readonly w: number; readonly h: number }
export interface WindowLimits { readonly min: Box; readonly area: Box }   // Box de ./island-place
export const WINDOW_SLACK = 32;
export function moveWindow(r: WindowRect, at: Point, lim: WindowLimits): WindowRect;
export function resizeWindow(r: WindowRect, dw: number, dh: number, lim: WindowLimits): WindowRect;
export function fitWindow(r: WindowRect, lim: WindowLimits): WindowRect;
export function startRect(area: Box, top: number, size: Box): WindowRect;
// ToolWindow.tsx
export interface ToolWindowProps {
  readonly label: string;
  readonly rect: Accessor<WindowRect>;
  readonly limits: Accessor<WindowLimits>;
  readonly home: Accessor<WindowRect>;
  place(r: WindowRect): void;
  close(): void;
  readonly attrs?: Readonly<Record<string, string>>;
  onKey?(e: KeyboardEvent): void;      // keydown et keyup de la racine (délégués par Solid, après les contrôles intérieurs)
  onDown?(): void;                     // tout appui dans la fenêtre, après que la racine a pris le focus
  ref?(el: HTMLDivElement): void;
  readonly children: JSX.Element;
}
export const keepFocus: (e: Event) => void;   // patron `keep` de FormatRow.tsx:43, exporté pour T6
export function ToolWindow(props: ToolWindowProps): JSX.Element;
// Sélecteurs posés : racine role="dialog" aria-modal="false" tabIndex=-1 ; [data-window-head], [data-window-grip],
// [data-window-drag], [data-window-close], [data-window-corner] ; classes .rb-tool-window, -head, -grip, -drag, -body, -corner.
```
- Réutilise : `apps/web/src/ui/pointer-gesture.ts:19` — `startPointerGesture(e, { move, finish })` (seuil, capture, Échap
  qui annule : `finish(null, …)` rend la place d'avant).
- Réutilise : `apps/web/src/ui/island-place.ts:165` — `nudge(at, key, big)` (16, Maj : 64) ; pour le coin, le point rendu
  est lu comme un écart de taille.
- Réutilise : `apps/web/src/app/table-picker.ts:29` — `placeWithin(at, size, box)`.
- Réutilise : `apps/web/src/ui/island-place.ts:26` — `EDGE` (16) pour la place de départ ; types `Box`, `Point`.
- Réutilise : `apps/web/src/ui/IconButton.tsx:20`, `:110` — `Icon({ name })` (poignée `grip`, coin `move-diagonal-2`) et
  `IconButton` (`icon="close"`, `label="Fermer"`, `keepFocus`).
- Réutilise : `apps/web/src/ui/FormatRow.tsx:43` (patron, non exporté) — même `keep` : `preventDefault` sur `pointerdown`
  et `mousedown`, focus rendu à la racine ; exporté ici sous le nom `keepFocus`.
- Réutilise : (nouveau module, aucun existant : `Island.tsx:300-334` ancre des îlots par coins, `CalculatorLayer` de la
  PR 128 hors de `main`) cadre de fenêtre déplaçable et agrandissable — `ui/tool-window.ts`, `ui/ToolWindow.tsx`, DA-1.
- Note pour T4 : les icônes `grip` et `move-diagonal-2` sont lues par nom ; `move-diagonal-2` arrive avec T4 (même vague).
  Tant qu'elle manque, `Icon` rend un `<svg data-icon="move-diagonal-2">` vide : le test lit l'attribut `data-icon`, pas le
  tracé.

**Test et commande bornée.**
`cd <worktree> && pnpm --filter @roomboard/web exec vitest run src/ui/tool-window.test.ts src/ui/ToolWindow.test.tsx --reporter=verbose 2>&1 | tail -40`
Attendu : `Tests  N passed` avec N ≥ 17, aucune ligne `FAIL `, nom
`glisser la poignée de 200 vers la gauche : la fenêtre suit (S1)` présent. Garder verts (zone réutilisée) :
`cd <worktree> && pnpm --filter @roomboard/web exec vitest run src/ui/pointer-gesture.test.ts src/ui/island-place.test.ts 2>&1 | tail -8`
(si un de ces fichiers n'existe pas, le dire au rapport).

**Contraintes (recopiées).**
- G1 TDD : le test d'abord, vu rouge, puis le code, puis vert.
- G5 Tactile d'abord : cibles ≥ 48 px (classes posées ici, tailles par `var(--rb-btn-m)` dans `rb.css`, écrites par T6) ;
  glisser par `startPointerGesture`, jamais le glisser HTML5 ; `touch-action: none` sur la rangée du haut et le coin (T6).
- G6 Textes exacts : « Déplacer la fenêtre », « Agrandir la fenêtre », « Fermer » ; aucun terme technique.
- G7 Les flèches ne valent que sur la poignée ou le coin choisis ; aucune touche globale.
- G9 Aucun seuil relevé, aucun test désactivé ni sauté.
- G11 Git (forme de l'en-tête) : ajout fichier par fichier, auteur `jejeasterix`, message en anglais, `Co-Authored-By`.
- G12 Commandes bornées ci-dessus ; jamais `scripts/verifier.sh`.
- G14 Rapport : une ligne `Réutilisation : …` par ligne `Réutilise :`.

**Interdits.** Toute mention du temps dans ces deux modules (le lot D s'y branche) ; `draggable`, `dragstart` ; une
position ou une taille non entière ; écouter les touches sur `window` ou `document`.

**Terminé quand.** Les deux fichiers passent (N ≥ 17), aucune erreur de typage sur ces fichiers, un commit.

**Étapes.**

- [ ] **1. Écrire `apps/web/src/ui/tool-window.test.ts`.**
```ts
import { describe, expect, it } from "vitest";
import { fitWindow, moveWindow, resizeWindow, startRect, type WindowLimits } from "./tool-window";

const LIM: WindowLimits = { min: { w: 384, h: 520 }, area: { w: 1280, h: 800 } };
const R = { x: 848, y: 88, w: 416, h: 560 };
describe("géométrie d'une fenêtre d'outil (OH14, DA-1, #9)", () => {
  it("startRect : coin haut droit, à 16 du bord droit, haut donné", () => {
    expect(startRect({ w: 1280, h: 800 }, 88, { w: 416, h: 560 })).toEqual(R);
    expect(startRect({ w: 0, h: 0 }, 88, { w: 416, h: 560 }).x).toBe(0);
  });
  it("moveWindow : bornée dans la case (placeWithin)", () => {
    expect(moveWindow(R, { x: -50, y: 900 }, LIM)).toEqual({ x: 0, y: 240, w: 416, h: 560 });
  });
  it("moveWindow : points entiers", () => {
    expect(moveWindow(R, { x: 10.6, y: 20.2 }, LIM)).toEqual({ x: 11, y: 20, w: 416, h: 560 });
  });
  it("resizeWindow : jamais sous la plus petite (384 × 520)", () => {
    expect(resizeWindow(R, -100, -100, LIM)).toMatchObject({ w: 384, h: 520 });
  });
  it("resizeWindow : la plus grande laisse 32 de la case", () => {
    expect(resizeWindow({ ...R, x: 0, y: 0 }, 5000, 5000, LIM)).toEqual({ x: 0, y: 0, w: 1248, h: 768 });
  });
  it("resizeWindow qui déborde : la fenêtre recule dans la case", () => {
    expect(resizeWindow(R, 120, 0, LIM)).toEqual({ x: 744, y: 88, w: 536, h: 560 });
  });
  it("fitWindow : case rétrécie, la fenêtre rentre (redimensionnement de l'application)", () => {
    expect(fitWindow(R, { min: LIM.min, area: { w: 800, h: 600 } })).toEqual({ x: 384, y: 40, w: 416, h: 560 });
    expect(fitWindow({ ...R, w: 900, h: 700 }, { min: LIM.min, area: { w: 800, h: 600 } })).toMatchObject({ w: 768, h: 568 });
  });
  it("case sans mise en page (0 × 0) : rien à borner", () => {
    const free: WindowLimits = { min: LIM.min, area: { w: 0, h: 0 } };
    expect(moveWindow(R, { x: 5, y: 6 }, free)).toEqual({ x: 5, y: 6, w: 416, h: 560 });
    expect(resizeWindow(R, 100, 100, free)).toMatchObject({ w: 516, h: 660 });
  });
});
```

- [ ] **2. Lancer, voir rouge** (`Failed to resolve import "./tool-window"`).

- [ ] **3. Écrire `apps/web/src/ui/tool-window.ts`.**
```ts
// OH14 (DA-1, cadrage #9) : géométrie d'une fenêtre d'outil, sans DOM, en points entiers de la case de la scène.
// Réutilisée par la fenêtre du temps (OH14), puis par le lot D (le hasard).
import { placeWithin } from "../app/table-picker";
import { EDGE, type Box, type Point } from "./island-place";

export interface WindowRect { readonly x: number; readonly y: number; readonly w: number; readonly h: number }
/** `area` : taille de la case (0 × 0 : pas encore mesurée, rien à borner). */
export interface WindowLimits { readonly min: Box; readonly area: Box }
/** La plus grande fenêtre laisse 32 points de la case libres. */
export const WINDOW_SLACK = 32;

const unmeasured = (lim: WindowLimits): boolean => lim.area.w === 0 && lim.area.h === 0;

function sizeWithin(w: number, h: number, lim: WindowLimits): Box {
  const maxW = unmeasured(lim) ? Infinity : Math.max(lim.min.w, lim.area.w - WINDOW_SLACK);
  const maxH = unmeasured(lim) ? Infinity : Math.max(lim.min.h, lim.area.h - WINDOW_SLACK);
  return { w: Math.round(Math.min(maxW, Math.max(lim.min.w, w))), h: Math.round(Math.min(maxH, Math.max(lim.min.h, h))) };
}

export function moveWindow(r: WindowRect, at: Point, lim: WindowLimits): WindowRect {
  const p = placeWithin({ x: Math.round(at.x), y: Math.round(at.y) }, { w: r.w, h: r.h }, lim.area);
  return { x: Math.round(p.x), y: Math.round(p.y), w: r.w, h: r.h };
}

export function resizeWindow(r: WindowRect, dw: number, dh: number, lim: WindowLimits): WindowRect {
  const s = sizeWithin(r.w + dw, r.h + dh, lim);
  return moveWindow({ ...r, w: s.w, h: s.h }, r, lim);
}

/** Case changée (fenêtre de l'application redimensionnée, présentation) : taille puis place rebornées. */
export function fitWindow(r: WindowRect, lim: WindowLimits): WindowRect {
  const s = sizeWithin(r.w, r.h, lim);
  return moveWindow({ ...r, w: s.w, h: s.h }, r, lim);
}

/** Place de départ : coin haut droit de la case, à `EDGE` du bord droit, haut donné (sous les îlots). */
export function startRect(area: Box, top: number, size: Box): WindowRect {
  return { x: Math.max(0, Math.round(area.w - EDGE - size.w)), y: Math.max(0, Math.round(top)), w: Math.round(size.w), h: Math.round(size.h) };
}
```

- [ ] **4. Lancer, voir vert** (8 tests).

- [ ] **5. Écrire `apps/web/src/ui/ToolWindow.test.tsx`.**
```tsx
// @vitest-environment happy-dom
import { cleanup, render } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { WindowRect } from "./tool-window";
import { ToolWindow } from "./ToolWindow";

const LIMITS = { min: { w: 384, h: 520 }, area: { w: 1280, h: 800 } };
function setup() {
  const [rect, setRect] = createSignal<WindowRect>({ x: 600, y: 100, w: 416, h: 560 });
  const place = vi.fn((r: WindowRect) => setRect(r));
  const close = vi.fn();
  const onKey = vi.fn();
  const onDown = vi.fn();
  render(() => (
    <ToolWindow label="Fenêtre d'essai" rect={rect} limits={() => LIMITS} home={() => ({ x: 848, y: 88, w: 416, h: 560 })} place={place} close={close} attrs={{ "data-essai": "" }} onKey={onKey} onDown={onDown}>
      <p data-contenu>contenu</p>
    </ToolWindow>
  ));
  const root = document.querySelector<HTMLElement>("[data-essai]")!;
  const q = (s: string): HTMLElement => root.querySelector<HTMLElement>(s)!;
  return { rect, place, close, onKey, onDown, root, q };
}
const ptr = (type: string, x: number, y: number): PointerEvent =>
  new PointerEvent(type, { clientX: x, clientY: y, pointerId: 7, pointerType: "touch", bubbles: true, cancelable: true, isPrimary: true, button: 0, buttons: type === "pointerup" ? 0 : 1 });
const key = (k: string, init: KeyboardEventInit = {}): KeyboardEvent => new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, ...init });
const drag = (el: HTMLElement, from: [number, number], to: [number, number]): void => {
  el.dispatchEvent(ptr("pointerdown", ...from));
  el.dispatchEvent(ptr("pointermove", (from[0] + to[0]) / 2, (from[1] + to[1]) / 2));
  el.dispatchEvent(ptr("pointermove", ...to));
  el.dispatchEvent(ptr("pointerup", ...to));
};
afterEach(cleanup);

describe("ToolWindow (OH14, DA-1, #8, #11, #32)", () => {
  it("racine dialog non modale, nommée, hors tabulation ; poignée, Fermer, coin ; place et taille en points", () => {
    const { root, q } = setup();
    expect(root.getAttribute("role")).toBe("dialog");
    expect(root.getAttribute("aria-modal")).toBe("false");
    expect(root.getAttribute("aria-label")).toBe("Fenêtre d'essai");
    expect(root.tabIndex).toBe(-1);
    expect(q("[data-window-grip]").getAttribute("aria-label")).toBe("Déplacer la fenêtre");
    expect(q("[data-window-close]").getAttribute("aria-label")).toBe("Fermer");
    expect(q("[data-window-corner]").getAttribute("aria-label")).toBe("Agrandir la fenêtre");
    expect(q("[data-window-grip] svg").getAttribute("data-icon")).toBe("grip");
    expect(q("[data-window-corner] svg").getAttribute("data-icon")).toBe("move-diagonal-2");
    expect(q("[data-contenu]").textContent).toBe("contenu");
    expect([root.style.left, root.style.top, root.style.width, root.style.height]).toEqual(["600px", "100px", "416px", "560px"]);
  });
  it("glisser la poignée de 200 vers la gauche : la fenêtre suit (S1)", () => {
    const { root, q } = setup();
    drag(q("[data-window-grip]"), [300, 120], [100, 120]);
    expect([root.style.left, root.style.top]).toEqual(["400px", "100px"]);
  });
  it("la zone libre se glisse aussi ; « Fermer » ne glisse pas et ferme", () => {
    const { root, q, close } = setup();
    drag(q("[data-window-drag]"), [700, 120], [700, 220]);
    expect(root.style.top).toBe("200px");
    drag(q("[data-window-close]"), [900, 120], [600, 120]);
    expect(root.style.left).toBe("600px");
    q("[data-window-close]").dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(close).toHaveBeenCalledTimes(1);
  });
  it("Échap pendant le glisser : place d'avant", () => {
    const { root, q } = setup();
    const grip = q("[data-window-grip]");
    grip.dispatchEvent(ptr("pointerdown", 300, 120));
    grip.dispatchEvent(ptr("pointermove", 100, 120));
    expect(root.style.left).toBe("400px");
    root.dispatchEvent(key("Escape"));
    expect(root.style.left).toBe("600px");
  });
  it("glisser le coin de 120 : elle grandit ; jamais sous la plus petite", () => {
    const { root, q } = setup();
    drag(q("[data-window-corner]"), [1000, 640], [1120, 760]);
    expect([root.style.width, root.style.height]).toEqual(["536px", "680px"]);
    drag(q("[data-window-corner]"), [1120, 760], [500, 200]);
    expect([root.style.width, root.style.height]).toEqual(["384px", "520px"]);
  });
  it("flèches sur la poignée : 16, Maj : 64 ; Début : place de départ", () => {
    const { root, q } = setup();
    const grip = q("[data-window-grip]");
    grip.dispatchEvent(key("ArrowLeft"));
    expect(root.style.left).toBe("584px");
    grip.dispatchEvent(key("ArrowDown", { shiftKey: true }));
    expect(root.style.top).toBe("164px");
    grip.dispatchEvent(key("Home"));
    expect([root.style.left, root.style.top]).toEqual(["848px", "88px"]);
  });
  it("flèches sur le coin : la taille change du même pas", () => {
    const { root, q } = setup();
    const corner = q("[data-window-corner]");
    corner.dispatchEvent(key("ArrowRight"));
    expect(root.style.width).toBe("432px");
    corner.dispatchEvent(key("ArrowDown", { shiftKey: true }));
    expect(root.style.height).toBe("624px");
    for (let i = 0; i < 5; i++) corner.dispatchEvent(key("ArrowUp", { shiftKey: true }));
    expect(root.style.height).toBe("520px");
  });
  it("un toucher donne le focus à la racine ; poignée et Fermer ne le prennent pas", () => {
    const { root, q, onDown } = setup();
    const ev = ptr("pointerdown", 300, 120);
    q("[data-window-grip]").dispatchEvent(ev);
    q("[data-window-grip]").dispatchEvent(ptr("pointerup", 300, 120));
    expect(ev.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(root);
    expect(onDown).toHaveBeenCalled();
    const closeDown = ptr("pointerdown", 900, 120);
    q("[data-window-close]").dispatchEvent(closeDown);
    expect(closeDown.defaultPrevented).toBe(true);
  });
  it("appui long : aucun menu du navigateur", () => {
    const { q } = setup();
    const ev = new MouseEvent("contextmenu", { bubbles: true, cancelable: true });
    q("[data-contenu]").dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(true);
  });
  it("onKey : keydown et keyup de la racine, avant les écoutes de window", () => {
    const { onKey, q } = setup();
    onKey.mockImplementation((e: KeyboardEvent) => e.stopPropagation());
    const seen = vi.fn();
    window.addEventListener("keydown", seen);
    try {
      q("[data-contenu]").dispatchEvent(key("r"));
      q("[data-contenu]").dispatchEvent(new KeyboardEvent("keyup", { key: "r", bubbles: true }));
      expect(onKey.mock.calls.map(([e]) => (e as KeyboardEvent).type)).toEqual(["keydown", "keyup"]);
      expect(seen).not.toHaveBeenCalled();
    } finally {
      window.removeEventListener("keydown", seen);
    }
  });
});
```

- [ ] **6. Lancer, voir rouge** (`Failed to resolve import "./ToolWindow"`).

- [ ] **7. Écrire `apps/web/src/ui/ToolWindow.tsx`.** Les gestionnaires sont ceux de Solid (délégués au document) : ceux
  des contrôles intérieurs (poignée, coin, segments) passent avant `onKey` de la racine, qui peut alors arrêter la touche
  avant les écoutes de `window` (moteur `main.ts:473`, `App.tsx:672`).
```tsx
// OH14 (DA-1, cadrage #8, #11, #32) : cadre de fenêtre d'outil, déplaçable et agrandissable au doigt puis au clavier.
// Rangée du haut : poignée, zone libre glissable, « Fermer » ; coin bas droit pour agrandir. Glisser aux événements de
// pointeur (`startPointerGesture`), jamais le glisser HTML5. Sans rien du temps : le lot D s'y branche aussi.
import type { Accessor, JSX } from "solid-js";
import { Icon, IconButton } from "./IconButton";
import { nudge } from "./island-place";
import { startPointerGesture } from "./pointer-gesture";
import { moveWindow, resizeWindow, type WindowLimits, type WindowRect } from "./tool-window";

export interface ToolWindowProps {
  readonly label: string;
  readonly rect: Accessor<WindowRect>;
  readonly limits: Accessor<WindowLimits>;
  /** Place de départ : Début sur la poignée y ramène la fenêtre. */
  readonly home: Accessor<WindowRect>;
  place(r: WindowRect): void;
  close(): void;
  readonly attrs?: Readonly<Record<string, string>>;
  /** Touches de la racine (keydown et keyup), après celles des contrôles intérieurs. */
  onKey?(e: KeyboardEvent): void;
  /** Tout appui dans la fenêtre, après que la racine a pris le focus. */
  onDown?(): void;
  ref?(el: HTMLDivElement): void;
  readonly children: JSX.Element;
}

/** Un bouton de la fenêtre ne prend pas le focus au pointeur : la racine le garde (patron `keep` de FormatRow.tsx:43). */
export const keepFocus = (e: Event): void => e.preventDefault();

export function ToolWindow(props: ToolWindowProps): JSX.Element {
  let root: HTMLDivElement | undefined;
  const drag = (e: PointerEvent, how: "move" | "size"): void => {
    if (e.button > 0) return;
    const from = props.rect();
    const x0 = e.clientX;
    const y0 = e.clientY;
    startPointerGesture(e, {
      move(m) {
        const dx = m.clientX - x0;
        const dy = m.clientY - y0;
        props.place(how === "move" ? moveWindow(from, { x: from.x + dx, y: from.y + dy }, props.limits()) : resizeWindow(from, dx, dy, props.limits()));
      },
      finish(u) {
        if (u === null) props.place(from);
      },
    });
  };
  const onHeadDown = (e: PointerEvent): void => {
    if (e.target instanceof Element && e.target.closest("[data-window-close]") !== null) return;
    drag(e, "move");
  };
  const onGripKey = (e: KeyboardEvent): void => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const r = props.rect();
    if (e.key === "Home") {
      e.preventDefault();
      const h = props.home();
      props.place(moveWindow(r, { x: h.x, y: h.y }, props.limits()));
      return;
    }
    const p = nudge({ x: r.x, y: r.y }, e.key, e.shiftKey);
    if (p === null) return;
    e.preventDefault();
    props.place(moveWindow(r, p, props.limits()));
  };
  const onCornerKey = (e: KeyboardEvent): void => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const r = props.rect();
    const s = nudge({ x: r.w, y: r.h }, e.key, e.shiftKey);
    if (s === null) return;
    e.preventDefault();
    props.place(resizeWindow(r, s.x - r.w, s.y - r.h, props.limits()));
  };
  return (
    <div
      {...(props.attrs ?? {})}
      ref={(el) => {
        root = el;
        props.ref?.(el);
      }}
      class="rb-tool-window"
      role="dialog"
      aria-modal="false"
      aria-label={props.label}
      tabIndex={-1}
      style={{ left: `${props.rect().x}px`, top: `${props.rect().y}px`, width: `${props.rect().w}px`, height: `${props.rect().h}px` }}
      onPointerDown={() => {
        root?.focus({ preventScroll: true });
        props.onDown?.();
      }}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => props.onKey?.(e)}
      onKeyUp={(e) => props.onKey?.(e)}
    >
      <div class="rb-tool-window-head" data-window-head onPointerDown={onHeadDown}>
        <button type="button" class="rb-tool-window-grip" aria-label="Déplacer la fenêtre" data-window-grip onPointerDown={keepFocus} onMouseDown={keepFocus} onKeyDown={onGripKey}>
          <Icon name="grip" />
        </button>
        <span class="rb-tool-window-drag" data-window-drag />
        <IconButton icon="close" label="Fermer" keepFocus attrs={{ "data-window-close": "" }} onPress={() => props.close()} />
      </div>
      <div class="rb-tool-window-body">{props.children}</div>
      <button
        type="button"
        class="rb-tool-window-corner"
        aria-label="Agrandir la fenêtre"
        data-window-corner
        onPointerDown={(e) => {
          keepFocus(e);
          drag(e, "size");
        }}
        onMouseDown={keepFocus}
        onKeyDown={onCornerKey}
      >
        <Icon name="move-diagonal-2" />
      </button>
    </div>
  );
}
```

- [ ] **8. Lancer les deux fichiers, voir vert** (commande de la section : N ≥ 17, nom S1 présent). Si un test au pointeur
  échoue parce que `happy-dom` ne fournit pas `currentTarget` au délégué, lire `PresentLayer.test.tsx:16-17` (même forme
  d'événement) avant de toucher au code ; ne pas changer `pointer-gesture.ts`. Typage :
  `cd <worktree>/apps/web && pnpm exec tsc --noEmit 2>&1 | grep -E "src/ui/(tool-window|ToolWindow)" | head -5` → aucune ligne.

- [ ] **9. Commit.** `git -C <worktree> add` des quatre fichiers un par un, puis le commit de G11, message
  `feat(ui): reusable tool window frame, drag and keyboard move or resize (OH14 DA-1)`.

---

### Tâche T4 — Registre, icônes et touches gardées en présentation
<a id="tache-t4"></a>

**Objectif.** Trois outils « Minuteur », « Chronomètre », « Horloge » dans l'onglet « Classe » de la boîte (une entrée de
table, un gestionnaire `ACTIONS`, une icône, une ligne de `CLASS_TOOLS` chacun), qui ouvrent la même fenêtre sur leur onglet ;
six tracés Lucide et la notice ; le sélecteur commun `KEEPS_OWN_KEYS` lu par `presentKey` et par le Tab de la petite barre.

**Fichiers.** Créer `apps/web/src/time/time-tab.ts`. Modifier `apps/web/src/class-tools.ts:19-28`,
`apps/web/src/toolbar.ts:170-176` (`ACTION_TABLE`), `apps/web/src/app/toolbar-host.ts:33-55` (`HostTargets`), `:110-116`
(`ACTIONS`), `apps/web/src/ui/icons.ts:240-241` (`ICONS`), `:291-296` (`ACTION_ICONS`), `THIRD_PARTY_NOTICES.md:375-377`,
`apps/web/src/app/present.ts:35-48`, `apps/web/src/ui/PresentLayer.tsx:73-77`. Tests : `apps/web/src/class-tools.test.ts`,
`apps/web/src/ui/icons.test.ts`, `apps/web/src/ui/ClassToolsSheet.test.tsx`, `apps/web/src/profile-edit.test.ts`,
`apps/web/src/app/present-keys.test.ts`, `apps/web/src/ui/PresentLayer.test.tsx`.

**Interfaces.**
- Consomme : rien des autres tâches.
- Produit (lu par T5, T6, T7) :
```ts
// time/time-tab.ts
export type TimeTab = "timer" | "stopwatch" | "clock";
export const TIME_TABS: readonly TimeTab[];            // ["timer", "stopwatch", "clock"]
// app/toolbar-host.ts, HostTargets
timeWindow?(tab: TimeTab): void;
// ACTIONS.timer = (t) => t.timeWindow?.("timer") ; .stopwatch → "stopwatch" ; .clock → "clock"
// toolbar.ts : ACTION_TABLE.timer = { label: "Minuteur" }, .stopwatch = { label: "Chronomètre" }, .clock = { label: "Horloge" }
// ui/icons.ts : ICONS["hourglass" | "timer" | "clock" | "flag" | "shuffle" | "move-diagonal-2"] ;
//               ACTION_ICONS.timer = "hourglass", .stopwatch = "timer", .clock = "clock"
// app/present.ts
export const KEEPS_OWN_KEYS = "[data-instrument], [data-time-window]";
```
- Réutilise : `apps/web/src/class-tools.ts:19` — `CLASS_TOOLS` + `{ item: action("timer") }`, `{ item: action("stopwatch") }`,
  `{ item: action("clock") }` (onglet par défaut « Classe »), à étendre.
- Réutilise : `apps/web/src/toolbar.ts:122` — `ACTION_TABLE` (trois libellés ; schéma et `PROFILE_MINOR` inchangés), à étendre ;
  `apps/web/src/profile-edit.ts:189` — `catalog(p, barId)` inchangé (il propose les trois actions aux barres du tableau).
- Réutilise : `apps/web/src/app/toolbar-host.ts:33`, `:81` — `HostTargets.timeWindow?(tab: TimeTab): void` et trois entrées
  `ACTIONS`, à étendre.
- Réutilise : `apps/web/src/ui/ClassToolsSheet.tsx:33`, `apps/web/src/ui/item-state.ts:130`, `apps/web/src/ui/icons.ts:263` —
  `ClassToolsSheet` tel quel (deux rangées dans « Classe »), `itemState` et `iconFor` tels quels, `ACTION_ICONS` et `ICONS`
  à étendre.
- Réutilise : `apps/web/src/app/present.ts:35-39`, `:48` ; `apps/web/src/ui/PresentLayer.tsx:76` — `export const
  KEEPS_OWN_KEYS` lu par `presentKey` et par le Tab de `PresentLayer` (remplace les deux chaînes `"[data-instrument]"`),
  à étendre.

**Test et commande bornée.**
`cd <worktree> && pnpm --filter @roomboard/web exec vitest run src/class-tools.test.ts src/ui/icons.test.ts src/ui/ClassToolsSheet.test.tsx src/profile-edit.test.ts src/app/present-keys.test.ts src/ui/PresentLayer.test.tsx src/app/present.test.ts src/app/toolbar-host.test.ts src/toolbar.test.ts src/app/profile-actions.test.ts src/profile-file.test.ts src/ui/item-state.test.ts src/vocabulaire.test.ts --reporter=verbose 2>&1 | grep -E "OH14|Test Files|Tests |FAIL" | tail -20`
Attendu : `Test Files  13 passed`, aucune ligne `FAIL `, noms
`OH14 : Minuteur, Chronomètre, Horloge ouvrent la même fenêtre sur leur onglet` et
`OH14 (#13) : fenêtre du temps : ses touches lui restent, Pg suiv tourne la page` présents. Les fichiers non touchés de la
liste (`present.test.ts`, `toolbar-host.test.ts:90`, `toolbar.test.ts:320`, `profile-actions.test.ts:103`,
`profile-file.test.ts:45`, `item-state.test.ts`, `vocabulaire.test.ts`) sont les tests à garder verts de la zone (carte
d'impact 3.9) ; un fichier absent de la liste se signale au rapport, il ne se crée pas.

**Contraintes (recopiées).**
- G1 TDD : le test d'abord, vu rouge, puis le code, puis vert.
- G4 Rien dans le document : schéma des profils et `PROFILE_MINOR` inchangés ; aucun profil livré ne reçoit de bouton du
  temps (`toolbar-profiles.ts` non touché) ; jamais l'id `minuteur` (fixture `1.2-outil-inconnu.rbprofile:23`).
- G6 Libellés exacts : « Minuteur », « Chronomètre », « Horloge » ; aucun terme technique.
- G7 Aucune touche globale neuve : `SHORTCUTS`, `TOOL_KEYS`, `keys.ts` non touchés.
- G8 Icônes Lucide @`7981a0798a`, trait 1,5, grille 24 ; tracés recopiés tels quels (lus par `gh api`, donnés ci-dessous).
- G9 Aucun test désactivé ni réécrit sur le fond ; seules bougent ces données de liste : `class-tools.test.ts:10-12`,
  `icons.test.ts:101-104` (compte 169 → 175 et `OH14_ICONS`), `ClassToolsSheet.test.tsx:16-18`, `:40`, `:75-79`,
  `profile-edit.test.ts:101`.
- G11 Git (forme de l'en-tête) : ajout fichier par fichier, auteur `jejeasterix`, message en anglais, `Co-Authored-By`.
- G12 Commande bornée ci-dessus ; jamais `scripts/verifier.sh`.
- G14 Rapport : une ligne `Réutilisation : …` par ligne `Réutilise :`.
- G15 Aucun fichier d'un autre chantier.

**Interdits.** Toucher `App.tsx`, `rb.css`, `shortcuts.ts`, `HelpPanel.tsx` (T6, T7) ; ajouter un onglet « Temps » à la
boîte ; une entrée de `toolbar-profiles.ts` ; changer le comportement des instruments (`[data-instrument]` garde tout).

**Terminé quand.** Les 13 fichiers passent, noms OH14 présents, aucune erreur de typage
(`cd <worktree>/apps/web && pnpm exec tsc --noEmit 2>&1 | grep -c "error TS"` → `0`), un commit.

**Étapes.**

- [ ] **1. Tests du registre (rouges).** Dans `apps/web/src/class-tools.test.ts`, remplacer le premier cas (données) par :
```ts
  it("six outils, dans l'ordre de la planche", () => {
    expect(items("classe").map((i) => i.id)).toEqual(["laser", "ephemeral-pen", "present", "timer", "stopwatch", "clock"]);
    expect(items("classe").map((i) => i.label)).toEqual(["Pointeur laser", "Stylo éphémère", "Présenter", "Minuteur", "Chronomètre", "Horloge"]);
    expect(CLASS_TOOLS.find((c) => c.item.id === "ephemeral-pen")?.hint).toBe("l'encre qui s'efface seule");
  });
```
  et ajouter, avant `ephemeralFade` :
```ts
  it("OH14 : Minuteur, Chronomètre, Horloge ouvrent la même fenêtre sur leur onglet", () => {
    const timeWindow = vi.fn();
    const t = { timeWindow } as unknown as HostTargets;
    ACTIONS["timer"]!(t);
    ACTIONS["stopwatch"]!(t);
    ACTIONS["clock"]!(t);
    expect(timeWindow.mock.calls).toEqual([["timer"], ["stopwatch"], ["clock"]]);
    expect(() => ACTIONS["timer"]!({} as HostTargets)).not.toThrow();
    expect([ACTION_ICONS["timer"], ACTION_ICONS["stopwatch"], ACTION_ICONS["clock"]]).toEqual(["hourglass", "timer", "clock"]);
    expect(CLASS_TOOLS.some((c) => c.item.id === "minuteur")).toBe(false);
  });
```
  Dans `apps/web/src/ui/ClassToolsSheet.test.tsx` (données) : titre `:16` « six vignettes, libellés et sous-texte, focus
  sur la première », `:18` attendu `["laser", "ephemeral-pen", "present", "timer", "stopwatch", "clock"]` ; `:40` (Fin mène
  à la dernière) `expect(document.activeElement).toBe(tiles[5]);` ; titre `:75` « OH45 : onglets « Classe » et « Maths »,
  ouverture sur Classe, six vignettes », `:79` `expect(tiles()).toHaveLength(6);`. Dans `apps/web/src/profile-edit.test.ts:101`,
  ajouter `"timer", "stopwatch", "clock"` après `"compass"` dans la liste attendue et ` ; OH14 : trois outils du temps en
  fin` au commentaire de fin de ligne. Lancer les trois fichiers : rouges (`timer` absent).

- [ ] **2. Créer `apps/web/src/time/time-tab.ts`.**
```ts
// OH14 (DA-3) : onglets de la fenêtre du temps ; partagé par le registre (toolbar-host), la séance et la fenêtre.
export type TimeTab = "timer" | "stopwatch" | "clock";
export const TIME_TABS: readonly TimeTab[] = Object.freeze(["timer", "stopwatch", "clock"]);
```

- [ ] **3. Tables.** `apps/web/src/toolbar.ts`, dans `ACTION_TABLE` après `compass: { label: "Compas" },` :
```ts
  // OH14 (#3) : le temps, une seule fenêtre à trois onglets (boîte « Outils de classe », onglet « Classe »).
  timer: { label: "Minuteur" },
  stopwatch: { label: "Chronomètre" },
  clock: { label: "Horloge" },
```
  `apps/web/src/class-tools.ts`, dans `CLASS_TOOLS` après `{ item: action("present") },` :
```ts
  // OH14 (#3) : le temps (O9 à O11), même fenêtre, un onglet par outil.
  { item: action("timer") },
  { item: action("stopwatch") },
  { item: action("clock") },
```
  `apps/web/src/app/toolbar-host.ts` : `import type { TimeTab } from "../time/time-tab";` avec les imports de type ; dans
  `HostTargets`, après `instrument?(kind: InstrumentKind): void;` :
```ts
  /** OH14 (#3, #5) : ouvre la fenêtre du temps sur l'onglet, ou la montre et lui donne le focus ; absent : sans effet. */
  timeWindow?(tab: TimeTab): void;
```
  dans `ACTIONS`, après `compass: (t) => t.instrument?.("compass"),` :
```ts
  // OH14 (#3) : le temps.
  timer: (t) => t.timeWindow?.("timer"),
  stopwatch: (t) => t.timeWindow?.("stopwatch"),
  clock: (t) => t.timeWindow?.("clock"),
```

- [ ] **4. Test des icônes (rouge).** Dans `apps/web/src/ui/icons.test.ts` : après `const OH72_ICONS = ["monitor"];` (`:62`),
  ajouter `const OH14_ICONS = ["flag", "shuffle", "move-diagonal-2"];` ; dans le cas `:101` ajouter `...OH14_ICONS` à la fin
  de `used`, `169` → `175` dans `toHaveLength` et dans le titre (« ICONS : 175 icônes, … OH72 (écran 4:3), OH14 (le temps) ») ;
  puis ajouter après le cas OH72 :
```ts
  it("OH14 : hourglass, timer, clock, flag, shuffle, move-diagonal-2 recopiées de Lucide (7981a0798a), nommées dans la notice", () => {
    expect([ACTION_ICONS["timer"], ACTION_ICONS["stopwatch"], ACTION_ICONS["clock"]]).toEqual(["hourglass", "timer", "clock"]);
    expect(ICONS["clock"]).toEqual([["circle", { cx: "12", cy: "12", r: "10" }], ["path", { d: "M12 6v6l4 2" }]]);
    expect(ICONS["timer"]).toEqual([["line", { x1: "10", x2: "14", y1: "2", y2: "2" }], ["line", { x1: "12", x2: "15", y1: "14", y2: "11" }], ["circle", { cx: "12", cy: "14", r: "8" }]]);
    expect(ICONS["move-diagonal-2"]).toEqual([["path", { d: "M19 13v6h-6" }], ["path", { d: "M5 11V5h6" }], ["path", { d: "m5 5 14 14" }]]);
    for (const n of ["hourglass", "timer", "clock", "flag", "shuffle", "move-diagonal-2"]) {
      expect(Object.hasOwn(ICONS, n), n).toBe(true);
      expect(NOTICE).toContain(`\`${n}\``);
    }
  });
```
  Lancer `icons.test.ts` : rouge.

- [ ] **5. Icônes et notice.** `apps/web/src/ui/icons.ts`, dans `ICONS` après la ligne `"rotate-ccw"` (`:240`) :
```ts
  // OH14 (Lucide @7981a0798a, lus par gh api) : le temps. hourglass (Minuteur), timer (Chronomètre), clock (Horloge),
  // flag (Tour), shuffle (Heure au hasard), move-diagonal-2 (coin d'agrandissement de la fenêtre).
  "hourglass": [["path", { d: "M5 22h14" }], ["path", { d: "M5 2h14" }], ["path", { d: "M17 22v-4.172a2 2 0 0 0-.586-1.414L12 12l-4.414 4.414A2 2 0 0 0 7 17.828V22" }], ["path", { d: "M7 2v4.172a2 2 0 0 0 .586 1.414L12 12l4.414-4.414A2 2 0 0 0 17 6.172V2" }]],
  "timer": [["line", { x1: "10", x2: "14", y1: "2", y2: "2" }], ["line", { x1: "12", x2: "15", y1: "14", y2: "11" }], ["circle", { cx: "12", cy: "14", r: "8" }]],
  "clock": [["circle", { cx: "12", cy: "12", r: "10" }], ["path", { d: "M12 6v6l4 2" }]],
  "flag": [["path", { d: "M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 7.333 2q2 0 3.067-.8A1 1 0 0 1 20 4v10a1 1 0 0 1-.4.8A6 6 0 0 1 16 16c-3 0-5-2-8-2a6 6 0 0 0-4 1.528" }]],
  "shuffle": [["path", { d: "m18 14 4 4-4 4" }], ["path", { d: "m18 2 4 4-4 4" }], ["path", { d: "M2 18h1.973a4 4 0 0 0 3.3-1.7l5.454-8.6a4 4 0 0 1 3.3-1.7H22" }], ["path", { d: "M2 6h1.972a4 4 0 0 1 3.6 2.2" }], ["path", { d: "M22 18h-6.041a4 4 0 0 1-3.3-1.8l-.359-.45" }]],
  "move-diagonal-2": [["path", { d: "M19 13v6h-6" }], ["path", { d: "M5 11V5h6" }], ["path", { d: "m5 5 14 14" }]],
```
  dans `ACTION_ICONS`, après `compass: "drafting-compass",` :
```ts
  timer: "hourglass",
  stopwatch: "timer",
  clock: "clock",
```
  `THIRD_PARTY_NOTICES.md:375`, section « Icônes Lucide (ISC), OG12 » : remplacer
  `` OH12 : `toolbox`, `wand-sparkles`, `presentation` (Lucide, commit `7981a0798a`). `` par
  `` OH12 : `toolbox`, `wand-sparkles`, `presentation` ; OH14 : `hourglass`, `timer`, `clock`, `flag`, `shuffle`, `move-diagonal-2` (Lucide, commit `7981a0798a`). ``

- [ ] **6. Tests des touches gardées (rouges).** `apps/web/src/app/present-keys.test.ts` : ajouter
  `import type { KeyLike } from "../engine/input/keys";` et `KEEPS_OWN_KEYS` à l'import de `./present`, puis le cas :
```ts
  it("OH14 (#13) : fenêtre du temps : ses touches lui restent, Pg suiv tourne la page", () => {
    const w = document.createElement("div");
    w.setAttribute("data-time-window", "");
    const inner = document.createElement("p");
    w.append(inner);
    document.body.append(w);
    try {
      for (const k of [" ", "ArrowRight", "ArrowLeft", "ArrowDown", "Escape", "Enter"]) expect(presentKey(key(k, inner) as unknown as KeyLike, true, false), k).toBeNull();
      expect(presentKey(key("PageDown", inner) as unknown as KeyLike, true, false)).toBe("next");
      expect(presentKey(key("PageUp", inner) as unknown as KeyLike, true, false)).toBe("prev");
      expect(presentKey(key("ArrowRight", document.body) as unknown as KeyLike, true, false)).toBe("next");
      expect(KEEPS_OWN_KEYS).toBe("[data-instrument], [data-time-window]");
    } finally {
      w.remove();
    }
  });
```
  `apps/web/src/ui/PresentLayer.test.tsx`, après le cas OH45 `:113-123` :
```tsx
  it("OH14 (#13, #31) : Tab avec le focus dans la fenêtre du temps : natif, la petite barre ne s'ouvre pas", () => {
    setup();
    const w = document.createElement("div");
    w.setAttribute("data-time-window", "");
    w.tabIndex = -1;
    document.body.appendChild(w);
    w.focus();
    const ev = new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true });
    window.dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(false);
    expect(document.querySelector<HTMLElement>("[data-present-bar]")!.dataset["shown"]).toBe("0");
    w.remove();
  });
```
  Lancer les deux : rouges (`KEEPS_OWN_KEYS` absent ; Tab ouvre la barre).

- [ ] **7. `KEEPS_OWN_KEYS`.** `apps/web/src/app/present.ts` : remplacer `onInstrument` (`:35-39`) par
```ts
/** OH45 (#33), OH14 (#13) : focus sur un instrument posé ou dans la fenêtre du temps : leurs touches leur restent
 *  (flèches, Espace, Entrée, Échap…). Lu aussi par le Tab de la petite barre (PresentLayer). */
export const KEEPS_OWN_KEYS = "[data-instrument], [data-time-window]";
function keepsOwnKeys(t: unknown): boolean {
  const closest = (t as { closest?: unknown } | null)?.closest;
  return typeof closest === "function" && closest.call(t, KEEPS_OWN_KEYS) !== null;
}
```
  et, dans `presentKey` (`:47-48`), `// Pg suiv / Pg préc : l'instrument et la fenêtre du temps ne les prennent pas, la page tourne.`
  puis `if (keepsOwnKeys(e.target) && e.key !== "PageDown" && e.key !== "PageUp") return null;`.
  `apps/web/src/ui/PresentLayer.tsx` : `import { KEEPS_OWN_KEYS, swipeDir, type Presenter } from "../app/present";` ; lignes
  `:75-76` :
```ts
      // OH45 (#33), OH14 (#13) : Tab passe d'un instrument posé à l'autre, ou d'un bouton de la fenêtre du temps au suivant ;
      // la petite barre ne s'ouvre pas.
      if ((doc.activeElement as Element | null)?.closest?.(KEEPS_OWN_KEYS) != null) return;
```

- [ ] **8. Tout lancer, voir vert** (commande de la section : 13 fichiers, noms OH14 présents) ; typage `→ 0`.

- [ ] **9. Commit.** `git -C <worktree> add` un par un : `apps/web/src/time/time-tab.ts`, `apps/web/src/class-tools.ts`,
  `apps/web/src/class-tools.test.ts`, `apps/web/src/toolbar.ts`, `apps/web/src/app/toolbar-host.ts`, `apps/web/src/ui/icons.ts`,
  `apps/web/src/ui/icons.test.ts`, `THIRD_PARTY_NOTICES.md`, `apps/web/src/ui/ClassToolsSheet.test.tsx`,
  `apps/web/src/profile-edit.test.ts`, `apps/web/src/app/present.ts`, `apps/web/src/app/present-keys.test.ts`,
  `apps/web/src/ui/PresentLayer.tsx`, `apps/web/src/ui/PresentLayer.test.tsx` ; commit de G11, message
  `feat(class-tools): timer, stopwatch and clock entries, Lucide icons, keys kept by the time window (OH14)`.

---

### Tâche T5 — Touches et séance du temps
<a id="tache-t5"></a>

**Objectif.** (1) `timeKey` : ce que fait une touche quand la fenêtre est choisie — une commande, « rendre la main »,
« arrêter sans action » ou « laisser remonter » (DA-4, #12). (2) La séance du temps, une par fenêtre de l'application (DA-3) :
onglet montré, minuteur, chronomètre, horloge, cases de fin, fin planifiée par un seul minuteur vivant et vérifiée à chaque
rafraîchissement, son, clignotement, page suivante — une seule fois par marche.

**Patron à ne pas reprendre.** Compter le temps par tics : un `setInterval` qui retire 1 000 ms d'un reste, ou un
`setTimeout` par seconde (le temps dériverait, onglet en arrière-plan ou poste chargé). Et une fin déclenchée deux fois
(minuteur planifié **et** rafraîchissement). **Chemins de référence** : horloge injectée `apps/web/src/app/zone-marks.ts:29-31`
(`now: () => number = () => performance.now()`) ; contrôleur sans DOM avec abonnés `apps/web/src/app/present.ts:60-110`
(`createPresenter`, `onChange`) ; états figés et passage unique `settle` de T1 (`time/countdown.ts`).

**Fichiers.** Créer `apps/web/src/time/time-keys.ts`, `apps/web/src/time/time-keys.test.ts`,
`apps/web/src/app/time-session.ts`, `apps/web/src/app/time-session.test.ts`.

**Interfaces.**
- Consomme (T1, T2, T4) : `import * as cd from "../time/countdown"`, `import * as sw from "../time/stopwatch"` (signatures
  de T1) ; `newClock`, `setExercise`, `stepClock`, `randomClock`, `HALF_DAY`, `ClockState` de `../time/clock-face` (T2) ;
  `ChimePort` de `../platform/chime` (T2) ; `TimeTab` de `../time/time-tab` (T4).
- Produit (lu par T6) :
```ts
// time/time-keys.ts
export type TimeCommand =
  | { readonly type: "preset"; readonly min: number } | { readonly type: "digit"; readonly d: number } | { readonly type: "erase" }
  | { readonly type: "step"; readonly by: 1 | -1 } | { readonly type: "start" } | { readonly type: "toggle" } | { readonly type: "reset" }
  | { readonly type: "watch-toggle" } | { readonly type: "lap" } | { readonly type: "watch-reset" }
  | { readonly type: "clock-step"; readonly by: 5 | -5 } | { readonly type: "clock-random" }
  | { readonly type: "clock-look"; readonly look: "hands" | "digits" | "both" } | { readonly type: "clock-mode"; readonly exercise: boolean }
  | { readonly type: "clock-set"; readonly minutes: number };
export type TimeKeyResult = TimeCommand | "leave" | "swallow" | null;
export function controlTakes(key: string, target: KeyLike["target"]): boolean;
export function timeKey(e: KeyLike, tab: TimeTab, onControl: boolean): TimeKeyResult;
// app/time-session.ts
export interface EndOptions { readonly sound: boolean; readonly blink: boolean; readonly nextPage: boolean }
export const DEFAULT_ENDS: EndOptions;          // { sound: true, blink: true, nextPage: false }
export const BLINK_MAX_MS = 30_000;
export interface TimeSessionDeps { now(): number; wallClock(): Date; schedule(ms: number, fn: () => void): () => void; chime(): ChimePort | null; nextPage(): void; random?(): number }
export interface TimeSession {
  tab(): TimeTab | null; open(tab: TimeTab): void; close(): void;
  countdown(): cd.Countdown; stopwatch(): sw.Stopwatch; clock(): ClockState; ends(): EndOptions; blinking(): boolean;
  run(cmd: TimeCommand): void; setEnds(p: Partial<EndOptions>): void; ack(): void; refresh(): void;
  now(): number; wallClock(): Date; onChange(cb: () => void): () => void;
}
export function createTimeSession(deps: TimeSessionDeps): TimeSession;
```
  Ajouts au cadrage DA-3 : `refresh()` (le rafraîchissement de l'affichage vérifie la fin et l'échéance du clignotement),
  `now()` et `wallClock()` (l'affichage relit les mêmes horloges que la séance).
- Réutilise : `apps/web/src/engine/input/keys.ts:30`, `:44` — `inControl(t)`, type `KeyLike` (`inEditable` inutile : la
  fenêtre n'a aucun champ de saisie ; l'écrire en `écart` au rapport).
- Réutilise : (nouveau module, aucun existant : `TOOL_KEYS`, `INSTRUMENT_KEYS` visent d'autres portées) touches de la
  fenêtre — `time/time-keys.ts`, DA-4.
- Réutilise : (nouveau module, aucun existant : seuls des `setTimeout` locaux) état de la séance et fin du minuteur —
  `app/time-session.ts`, DA-3.

**Test et commande bornée.**
`cd <worktree> && pnpm --filter @roomboard/web exec vitest run src/time/time-keys.test.ts src/app/time-session.test.ts --reporter=verbose 2>&1 | tail -45`
Attendu : `Tests  N passed` avec N ≥ 25, aucune ligne `FAIL `, nom
`fin : son, clignotement, page suivante selon les cases, une seule fois par marche` présent. Garder verts (modules
consommés) : `pnpm --filter @roomboard/web exec vitest run src/time/ src/platform/chime.test.ts 2>&1 | tail -6`.

**Contraintes (recopiées).**
- G1 TDD : le test d'abord, vu rouge, puis le code, puis vert.
- G2 Horloge simulée : `now`, `wallClock` et `schedule` faux ; aucune attente réelle.
- G3 Temps compté sur l'horloge réelle (`deps.now()`), relu à chaque `refresh()` ; jamais en additionnant des tics ; un seul
  minuteur planifié vivant, remis à chaque changement.
- G4 Rien dans le document ni sur l'appareil : les cases vivent dans la séance seulement.
- G7 Touches seulement quand la fenêtre est choisie : `timeKey` ne voit que les touches de la fenêtre ; Tab, Pg préc,
  Pg suiv, « ? », F1 à F12 et tout raccourci avec Ctrl, ⌘ ou Alt remontent.
- G9 Aucun seuil relevé, aucun test désactivé ni sauté.
- G11 Git (forme de l'en-tête) : ajout fichier par fichier, auteur `jejeasterix`, message en anglais, `Co-Authored-By`.
- G12 Commandes bornées ci-dessus ; jamais `scripts/verifier.sh`.
- G14 Rapport : une ligne `Réutilisation : …` par ligne `Réutilise :`.

**Interdits.** Toucher `countdown.ts`, `stopwatch.ts`, `clock-face.ts`, `chime.ts` (un besoin neuf s'y écrit au rapport,
pas dans le code) ; `setInterval` dans la séance ; `performance.now()`, `Date` ou `setTimeout` appelés directement (tout
passe par `deps` ; seul `Math.random()` sert de repli quand `deps.random` manque) ; une exception qui sort de `run`, `refresh` ou du minuteur planifié quand le son manque.

**Terminé quand.** Les deux fichiers passent (N ≥ 25), aucune erreur de typage sur ces fichiers, un commit.

**Étapes.**

- [ ] **1. Écrire `apps/web/src/time/time-keys.test.ts`.**
```ts
// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import type { KeyLike } from "../engine/input/keys";
import { controlTakes, timeKey } from "./time-keys";

const k = (key: string, over: Partial<KeyLike> = {}): KeyLike => ({ key, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, isComposing: false, target: null, ...over });
describe("touches de la fenêtre du temps (OH14, DA-4, #12)", () => {
  it("minuteur : chiffres, Retour arrière, + = - −, Entrée, Espace, R", () => {
    expect(timeKey(k("7"), "timer", false)).toEqual({ type: "digit", d: 7 });
    expect(timeKey(k("Backspace"), "timer", false)).toEqual({ type: "erase" });
    for (const p of ["+", "="]) expect(timeKey(k(p), "timer", false)).toEqual({ type: "step", by: 1 });
    for (const m of ["-", "−"]) expect(timeKey(k(m), "timer", false)).toEqual({ type: "step", by: -1 });
    expect(timeKey(k("Enter"), "timer", false)).toEqual({ type: "start" });
    expect(timeKey(k(" "), "timer", false)).toEqual({ type: "toggle" });
    expect(timeKey(k("r"), "timer", false)).toEqual({ type: "reset" });
    expect(timeKey(k("R", { shiftKey: true }), "timer", false)).toEqual({ type: "reset" });
  });
  it("chiffre d'une rangée sans Maj (clavier français : « & » sur la touche 1) et pavé numérique : la touche compte", () => {
    expect(timeKey(k("&", { code: "Digit1" }), "timer", false)).toEqual({ type: "digit", d: 1 });
    expect(timeKey(k("1", { code: "Numpad1" }), "timer", false)).toEqual({ type: "digit", d: 1 });
    expect(timeKey(k("-", { code: "Digit6" }), "timer", false)).toEqual({ type: "step", by: -1 });
  });
  it("chronomètre : Espace, T, R", () => {
    expect(timeKey(k(" "), "stopwatch", false)).toEqual({ type: "watch-toggle" });
    expect(timeKey(k("t"), "stopwatch", false)).toEqual({ type: "lap" });
    expect(timeKey(k("r"), "stopwatch", false)).toEqual({ type: "watch-reset" });
    expect(timeKey(k("5"), "stopwatch", false)).toBe("swallow");
  });
  it("horloge : → et ↑ +5 min, ← et ↓ −5 min, H", () => {
    for (const a of ["ArrowRight", "ArrowUp"]) expect(timeKey(k(a), "clock", false)).toEqual({ type: "clock-step", by: 5 });
    for (const a of ["ArrowLeft", "ArrowDown"]) expect(timeKey(k(a), "clock", false)).toEqual({ type: "clock-step", by: -5 });
    expect(timeKey(k("h"), "clock", false)).toEqual({ type: "clock-random" });
  });
  it("Échap : rendre la main à la page", () => {
    for (const tab of ["timer", "stopwatch", "clock"] as const) expect(timeKey(k("Escape"), tab, false)).toBe("leave");
  });
  it("Tab, Pg préc, Pg suiv, ?, F1 à F12 remontent", () => {
    for (const key of ["Tab", "PageUp", "PageDown", "?", "F1", "F5", "F12"]) expect(timeKey(k(key), "timer", false), key).toBeNull();
  });
  it("Ctrl, ⌘, Alt : remontent (Ctrl+Z, Ctrl+S, Ctrl+Maj+O)", () => {
    expect(timeKey(k("z", { ctrlKey: true }), "timer", false)).toBeNull();
    expect(timeKey(k("s", { metaKey: true }), "timer", false)).toBeNull();
    expect(timeKey(k("r", { altKey: true }), "timer", false)).toBeNull();
  });
  it("toute autre touche sans Ctrl, ⌘ ni Alt est arrêtée sans action : la page ne la reçoit pas", () => {
    for (const key of ["p", "J", "Delete", "ArrowLeft", "Home", "Backspace"]) expect(timeKey(k(key), "stopwatch", false), key).toBe("swallow");
    expect(timeKey(k("ArrowRight"), "timer", false)).toBe("swallow");
    expect(timeKey(k("t"), "timer", false)).toBe("swallow");
  });
  it("sur un contrôle : Espace, Entrée et les flèches lui restent, arrêtés quand même", () => {
    for (const key of [" ", "Enter", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"]) expect(timeKey(k(key), "clock", true), key).toBe("swallow");
    expect(timeKey(k("r"), "timer", true)).toEqual({ type: "reset" });
  });
  it("controlTakes : bouton, segment et case gardent leurs touches ; Entrée sur une case revient au minuteur (S2)", () => {
    const button = document.createElement("button");
    const box = Object.assign(document.createElement("input"), { type: "checkbox" });
    const seg = document.createElement("div");
    seg.setAttribute("role", "radio");
    expect(controlTakes(" ", button)).toBe(true);
    expect(controlTakes("Enter", button)).toBe(true);
    expect(controlTakes("ArrowRight", seg)).toBe(true);
    expect(controlTakes(" ", box)).toBe(true);
    expect(controlTakes("Enter", box)).toBe(false);
    expect(controlTakes("r", button)).toBe(false);
    expect(controlTakes(" ", document.createElement("p"))).toBe(false);
  });
});
```

- [ ] **2. Lancer, voir rouge** (`Failed to resolve import "./time-keys"`).

- [ ] **3. Écrire `apps/web/src/time/time-keys.ts`.**
```ts
// OH14 (DA-4, cadrage #12) : touches de la fenêtre du temps, quand elle est choisie (focus dedans). Sans DOM.
// null : la touche remonte (page, Aide, raccourcis) ; "swallow" : arrêtée sans action ; "leave" : Échap.
import { inControl, type KeyLike } from "../engine/input/keys";
import type { TimeTab } from "./time-tab";

export type TimeCommand =
  | { readonly type: "preset"; readonly min: number }
  | { readonly type: "digit"; readonly d: number }
  | { readonly type: "erase" }
  | { readonly type: "step"; readonly by: 1 | -1 }
  | { readonly type: "start" }
  | { readonly type: "toggle" }
  | { readonly type: "reset" }
  | { readonly type: "watch-toggle" }
  | { readonly type: "lap" }
  | { readonly type: "watch-reset" }
  | { readonly type: "clock-step"; readonly by: 5 | -5 }
  | { readonly type: "clock-random" }
  | { readonly type: "clock-look"; readonly look: "hands" | "digits" | "both" }
  | { readonly type: "clock-mode"; readonly exercise: boolean }
  | { readonly type: "clock-set"; readonly minutes: number };
export type TimeKeyResult = TimeCommand | "leave" | "swallow" | null;

/** Touches qui remontent toujours : Tab (passer d'un bouton à l'autre), pages, Aide. */
const PASS: ReadonlySet<string> = new Set(["Tab", "PageUp", "PageDown", "?"]);
const FN = /^F([1-9]|1[0-2])$/;
/** Touches qu'un contrôle focalisé fait à sa façon (bouton, case, onglet, segment). */
const CONTROL_NATIVE: ReadonlySet<string> = new Set([" ", "Spacebar", "Enter", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"]);
const UP: ReadonlySet<string> = new Set(["ArrowRight", "ArrowUp"]);
const DOWN: ReadonlySet<string> = new Set(["ArrowLeft", "ArrowDown"]);
const SPACE: ReadonlySet<string> = new Set([" ", "Spacebar"]);

/** Le contrôle focalisé garde la touche ; Entrée sur une case n'a pas d'action propre : elle revient à la fenêtre. */
export function controlTakes(key: string, target: KeyLike["target"]): boolean {
  if (!CONTROL_NATIVE.has(key) || !inControl(target)) return false;
  const box = target?.tagName?.toUpperCase() === "INPUT" && target.type?.toLowerCase() === "checkbox";
  return !(box && key === "Enter");
}

/** Chiffre de la touche : le caractère, sinon la place sur la rangée des chiffres ou le pavé (clavier français sans Maj). */
function digitOf(e: KeyLike): number | null {
  if (/^[0-9]$/.test(e.key)) return Number(e.key);
  const m = /^(?:Digit|Numpad)([0-9])$/.exec(e.code ?? "");
  return m === null ? null : Number(m[1]);
}

export function timeKey(e: KeyLike, tab: TimeTab, onControl: boolean): TimeKeyResult {
  if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return null;
  const key = e.key;
  if (PASS.has(key) || FN.test(key)) return null;
  if (key === "Escape") return "leave";
  if (onControl && CONTROL_NATIVE.has(key)) return "swallow";
  const low = key.length === 1 ? key.toLowerCase() : key;
  if (tab === "timer") {
    if (key === "+" || key === "=") return { type: "step", by: 1 };
    if (key === "-" || key === "−") return { type: "step", by: -1 };
    const d = digitOf(e);
    if (d !== null) return { type: "digit", d };
    if (key === "Backspace") return { type: "erase" };
    if (key === "Enter") return { type: "start" };
    if (SPACE.has(key)) return { type: "toggle" };
    if (low === "r") return { type: "reset" };
  } else if (tab === "stopwatch") {
    if (SPACE.has(key)) return { type: "watch-toggle" };
    if (low === "t") return { type: "lap" };
    if (low === "r") return { type: "watch-reset" };
  } else {
    if (UP.has(key)) return { type: "clock-step", by: 5 };
    if (DOWN.has(key)) return { type: "clock-step", by: -5 };
    if (low === "h") return { type: "clock-random" };
  }
  return "swallow";
}
```

- [ ] **4. Lancer, voir vert** (10 tests).

- [ ] **5. Écrire `apps/web/src/app/time-session.test.ts`.**
```ts
import { describe, expect, it, vi } from "vitest";
import { BLINK_MAX_MS, createTimeSession, DEFAULT_ENDS, type TimeSessionDeps } from "./time-session";
import { remainingMs } from "../time/countdown";
import { elapsedMs } from "../time/stopwatch";

const MIN = 60_000;
function harness(over: Partial<TimeSessionDeps> = {}) {
  let t = 1000;
  const timers: { at: number; fn: () => void; live: boolean }[] = [];
  const chime = { unlock: vi.fn(), play: vi.fn() };
  const nextPage = vi.fn();
  const deps: TimeSessionDeps = {
    now: () => t,
    wallClock: () => new Date(2026, 10, 30, 15, 25, 10),
    schedule: (ms, fn) => {
      const h = { at: t + ms, fn, live: true };
      timers.push(h);
      return () => { h.live = false; };
    },
    chime: () => chime,
    nextPage,
    random: () => 0.5,
    ...over,
  };
  const s = createTimeSession(deps);
  const live = () => timers.filter((h) => h.live);
  /** Le temps avance et les minuteurs planifiés échus se déclenchent. */
  const advance = (ms: number): void => {
    t += ms;
    for (const h of [...timers]) if (h.live && h.at <= t) { h.live = false; h.fn(); }
  };
  /** Le temps avance sans qu'aucun minuteur planifié ne se déclenche (onglet du navigateur en arrière-plan). */
  const jump = (ms: number): void => { t += ms; };
  /** Déclenche le minuteur planifié vivant tout de suite, même avant son heure. */
  const fireEarly = (): void => { for (const h of live()) { h.live = false; h.fn(); } };
  return { s, chime, nextPage, live, advance, jump, fireEarly, now: () => t };
}

describe("séance du temps (OH14, DA-3)", () => {
  it("open : onglet montré ; relancer change d'onglet sans rien remettre à zéro (#5)", () => {
    const { s } = harness();
    expect(s.tab()).toBeNull();
    s.open("timer");
    s.run({ type: "preset", min: 3 });
    s.open("clock");
    expect(s.tab()).toBe("clock");
    expect(s.countdown().durationMs).toBe(3 * MIN);
  });
  it("changer d'onglet n'arrête ni le minuteur ni le chronomètre", () => {
    const { s, advance } = harness();
    s.open("timer");
    s.run({ type: "start" });
    s.open("stopwatch");
    s.run({ type: "watch-toggle" });
    s.open("clock");
    advance(10_000);
    expect(remainingMs(s.countdown(), s.now())).toBe(5 * MIN - 10_000);
    expect(elapsedMs(s.stopwatch(), s.now())).toBe(10_000);
  });
  it("cases par défaut : Son et Clignoter cochés, Passer à la page suivante décoché ; setEnds (#23)", () => {
    const { s } = harness();
    expect(s.ends()).toEqual({ sound: true, blink: true, nextPage: false });
    expect(DEFAULT_ENDS).toEqual({ sound: true, blink: true, nextPage: false });
    s.setEnds({ nextPage: true });
    expect(s.ends()).toEqual({ sound: true, blink: true, nextPage: true });
  });
  it("fin : son, clignotement, page suivante selon les cases, une seule fois par marche", () => {
    const { s, chime, nextPage, advance } = harness();
    s.open("timer");
    s.setEnds({ nextPage: true });
    s.run({ type: "preset", min: 1 });
    s.run({ type: "start" });
    advance(MIN);
    for (let i = 0; i < 20; i++) { s.refresh(); advance(100); }
    expect(s.countdown().phase).toBe("ended");
    expect(chime.play).toHaveBeenCalledTimes(1);
    expect(nextPage).toHaveBeenCalledTimes(1);
    expect(s.blinking()).toBe(true);
  });
  it("fin : cases décochées, ni son, ni clignotement, ni page", () => {
    const { s, chime, nextPage, advance } = harness();
    s.open("timer");
    s.setEnds({ sound: false, blink: false, nextPage: false });
    s.run({ type: "preset", min: 1 });
    s.run({ type: "start" });
    advance(MIN);
    expect(s.countdown().phase).toBe("ended");
    expect(chime.play).not.toHaveBeenCalled();
    expect(nextPage).not.toHaveBeenCalled();
    expect(s.blinking()).toBe(false);
  });
  it("fin : la fenêtre revient sur l'onglet Minuteur (#27)", () => {
    const { s, advance } = harness();
    s.open("timer");
    s.run({ type: "start" });
    s.open("stopwatch");
    advance(5 * MIN);
    expect(s.tab()).toBe("timer");
  });
  it("un seul minuteur planifié vivant, remis à chaque changement (#28)", () => {
    const { s, live } = harness();
    s.open("timer");
    s.run({ type: "start" });
    s.run({ type: "step", by: 1 });
    s.run({ type: "step", by: -1 });
    s.run({ type: "toggle" });
    expect(live()).toHaveLength(0);
    s.run({ type: "toggle" });
    expect(live()).toHaveLength(1);
  });
  it("fin vue au rafraîchissement même si le minuteur planifié ne s'est pas déclenché (onglet en arrière-plan)", () => {
    const { s, chime, jump } = harness();
    s.open("timer");
    s.run({ type: "start" });
    jump(5 * MIN + 400);
    s.refresh();
    expect(s.countdown().phase).toBe("ended");
    expect(chime.play).toHaveBeenCalledTimes(1);
  });
  it("minuteur planifié déclenché trop tôt : replanifié, pas de fin avancée", () => {
    const { s, chime, live, fireEarly } = harness();
    s.open("timer");
    s.run({ type: "start" });
    fireEarly();
    expect(s.countdown().phase).toBe("running");
    expect(chime.play).not.toHaveBeenCalled();
    expect(live()).toHaveLength(1);
  });
  it("le temps se lit sur l'horloge réelle : mille rafraîchissements sans avancer ne changent rien", () => {
    const { s, jump } = harness();
    s.open("timer");
    s.run({ type: "start" });
    for (let i = 0; i < 1000; i++) s.refresh();
    expect(remainingMs(s.countdown(), s.now())).toBe(5 * MIN);
    jump(1500);
    expect(remainingMs(s.countdown(), s.now())).toBe(5 * MIN - 1500);
  });
  it("Fermer arrête et remet à zéro minuteur et chronomètre ; aucune fin après", () => {
    const { s, chime, live, advance } = harness();
    s.open("timer");
    s.run({ type: "preset", min: 3 });
    s.run({ type: "start" });
    s.run({ type: "watch-toggle" });
    s.close();
    expect(s.tab()).toBeNull();
    expect(s.countdown()).toMatchObject({ phase: "ready", durationMs: 3 * MIN });
    expect(elapsedMs(s.stopwatch(), s.now())).toBe(0);
    expect(live()).toHaveLength(0);
    advance(10 * MIN);
    s.refresh();
    expect(chime.play).not.toHaveBeenCalled();
  });
  it("Fermer garde les cases pour la séance", () => {
    const { s } = harness();
    s.setEnds({ sound: false });
    s.close();
    expect(s.ends().sound).toBe(false);
  });
  it("Clignoter : 30 s au plus ; un toucher ou une touche (ack) l'arrête", () => {
    const { s, advance } = harness();
    s.open("timer");
    s.run({ type: "start" });
    advance(5 * MIN);
    expect(s.blinking()).toBe(true);
    advance(BLINK_MAX_MS);
    s.refresh();
    expect(s.blinking()).toBe(false);
    s.run({ type: "start" });
    advance(5 * MIN);
    s.ack();
    expect(s.blinking()).toBe(false);
  });
  it("Démarrer débloque le son (geste de l'utilisateur) ; sans Web Audio, fin sans erreur", () => {
    const { s, chime } = harness();
    s.run({ type: "start" });
    expect(chime.unlock).toHaveBeenCalledTimes(1);
    const silent = harness({ chime: () => null });
    silent.s.open("timer");
    silent.s.run({ type: "toggle" });
    expect(() => silent.advance(5 * MIN)).not.toThrow();
    expect(silent.s.countdown().phase).toBe("ended");
  });
  it("son qui lève : la fin reste montrée", () => {
    const { s, advance } = harness({ chime: () => ({ unlock: () => undefined, play: () => { throw new Error("muet"); } }) });
    s.open("timer");
    s.run({ type: "start" });
    expect(() => advance(5 * MIN)).not.toThrow();
    expect(s.countdown().phase).toBe("ended");
  });
  it("chronomètre : Espace, T, R par commandes", () => {
    const { s, advance } = harness();
    s.run({ type: "watch-toggle" });
    advance(1200);
    s.run({ type: "lap" });
    advance(500);
    s.run({ type: "lap" });
    expect(s.stopwatch().laps).toEqual([1200, 1700]);
    s.run({ type: "watch-reset" });
    expect(s.stopwatch().laps).toEqual([]);
  });
  it("horloge : une flèche en heure actuelle passe en exercice depuis l'heure arrondie aux 5 min ; H ; aspect ; aiguille tirée", () => {
    const { s } = harness();
    s.run({ type: "clock-step", by: 5 });
    expect(s.clock()).toMatchObject({ exercise: true, minutes: 210 });
    s.run({ type: "clock-random" });
    expect(s.clock().minutes % 5).toBe(0);
    expect(s.clock().minutes).not.toBe(210);
    s.run({ type: "clock-look", look: "both" });
    expect(s.clock().look).toBe("both");
    s.run({ type: "clock-mode", exercise: false });
    expect(s.clock().exercise).toBe(false);
    s.run({ type: "clock-set", minutes: 195 });
    expect(s.clock()).toMatchObject({ exercise: true, minutes: 195 });
  });
  it("onChange prévient à chaque commande et à la fin ; désabonnement", () => {
    const { s, advance } = harness();
    const cb = vi.fn();
    const off = s.onChange(cb);
    s.open("timer");
    s.run({ type: "start" });
    const before = cb.mock.calls.length;
    advance(5 * MIN);
    expect(cb.mock.calls.length).toBeGreaterThan(before);
    off();
    const n = cb.mock.calls.length;
    s.run({ type: "reset" });
    expect(cb.mock.calls.length).toBe(n);
  });
});
```

- [ ] **6. Lancer, voir rouge** (`Failed to resolve import "./time-session"`).

- [ ] **7. Écrire `apps/web/src/app/time-session.ts`.**
```ts
// OH14 (DA-3, cadrage #5, #7, #15, #23 à #28) : séance du temps, une par fenêtre de l'application, sans DOM. Horloges et
// planificateur injectés : un seul minuteur planifié vivant, remis à chaque changement ; la fin est aussi vérifiée à
// chaque rafraîchissement (`refresh`), et ne passe qu'une fois par marche (`settle` du minuteur).
import type { ChimePort } from "../platform/chime";
import { HALF_DAY, newClock, randomClock, setExercise, stepClock, type ClockState } from "../time/clock-face";
import * as cd from "../time/countdown";
import * as sw from "../time/stopwatch";
import type { TimeCommand } from "../time/time-keys";
import type { TimeTab } from "../time/time-tab";

export interface EndOptions { readonly sound: boolean; readonly blink: boolean; readonly nextPage: boolean }
export const DEFAULT_ENDS: EndOptions = Object.freeze({ sound: true, blink: true, nextPage: false });
/** La fenêtre clignote 30 s au plus. */
export const BLINK_MAX_MS = 30_000;

export interface TimeSessionDeps {
  /** Horloge monotone des durées (`performance.now()`). */
  now(): number;
  /** Heure de l'horloge (`new Date()`). */
  wallClock(): Date;
  /** Planifie `fn` dans `ms` ; rend l'annulation. */
  schedule(ms: number, fn: () => void): () => void;
  /** Son de fin ; null sans Web Audio. */
  chime(): ChimePort | null;
  /** « Passer à la page suivante » : l'App décide (présentation, tableau, annotation). */
  nextPage(): void;
  random?(): number;
}
export interface TimeSession {
  tab(): TimeTab | null;
  open(tab: TimeTab): void;
  close(): void;
  countdown(): cd.Countdown;
  stopwatch(): sw.Stopwatch;
  clock(): ClockState;
  ends(): EndOptions;
  blinking(): boolean;
  run(cmd: TimeCommand): void;
  setEnds(p: Partial<EndOptions>): void;
  ack(): void;
  refresh(): void;
  now(): number;
  wallClock(): Date;
  onChange(cb: () => void): () => void;
}

export function createTimeSession(deps: TimeSessionDeps): TimeSession {
  let tab: TimeTab | null = null;
  let c = cd.newCountdown();
  let w = sw.newStopwatch();
  let k = newClock();
  let ends: EndOptions = DEFAULT_ENDS;
  let blinkUntil: number | null = null;
  let cancel: (() => void) | null = null;
  const subs = new Set<() => void>();
  const tell = (): void => {
    for (const cb of [...subs]) cb();
  };
  const unlock = (): void => {
    try {
      deps.chime()?.unlock();
    } catch {
      // Sans son : le minuteur marche quand même.
    }
  };
  /** Un seul minuteur planifié vivant : l'ancien est annulé à chaque changement. */
  const arm = (): void => {
    cancel?.();
    cancel = null;
    if (c.phase !== "running" || c.endsAt === null) return;
    cancel = deps.schedule(Math.max(0, c.endsAt - deps.now()), () => {
      cancel = null;
      if (!settle()) arm();
    });
  };
  /** Passage de la marche à la fin, une seule fois : son, clignotement, page suivante, dans cet ordre ; onglet Minuteur. */
  const settle = (): boolean => {
    const r = cd.settle(c, deps.now());
    if (!r.ended) return false;
    c = r.c;
    cancel?.();
    cancel = null;
    if (ends.sound) {
      try {
        deps.chime()?.play();
      } catch {
        // Son impossible : la fin reste montrée et annoncée.
      }
    }
    if (ends.blink) blinkUntil = deps.now() + BLINK_MAX_MS;
    if (ends.nextPage) deps.nextPage();
    if (tab !== null) tab = "timer";
    tell();
    return true;
  };
  const mod720 = (m: number): number => ((Math.round(m) % HALF_DAY) + HALF_DAY) % HALF_DAY;
  return {
    tab: () => tab,
    open(t) {
      tab = t;
      tell();
    },
    close() {
      tab = null;
      c = cd.reset(c);
      w = sw.newStopwatch();
      blinkUntil = null;
      arm();
      tell();
    },
    countdown: () => c,
    stopwatch: () => w,
    clock: () => k,
    ends: () => ends,
    blinking: () => blinkUntil !== null && deps.now() < blinkUntil,
    run(cmd) {
      settle();
      const now = deps.now();
      switch (cmd.type) {
        case "preset": c = cd.preset(c, cmd.min); break;
        case "digit": c = cd.typeDigit(c, cmd.d, now); break;
        case "erase": c = cd.eraseDigit(c); break;
        case "step": c = cd.step(c, cmd.by, now); break;
        case "start":
        case "toggle":
          if (c.phase !== "running") {
            unlock();
            blinkUntil = null;
          }
          c = cmd.type === "start" ? cd.start(c, now) : cd.toggle(c, now);
          break;
        case "reset": c = cd.reset(c); blinkUntil = null; break;
        case "watch-toggle": w = sw.toggle(w, now); break;
        case "lap": w = sw.lap(w, now); break;
        case "watch-reset": w = sw.reset(); break;
        case "clock-step": k = stepClock(k, cmd.by, deps.wallClock()); break;
        case "clock-random": k = randomClock(k, () => (deps.random !== undefined ? deps.random() : Math.random()), deps.wallClock()); break;
        case "clock-look": k = { ...k, look: cmd.look }; break;
        case "clock-mode": k = setExercise(k, cmd.exercise, deps.wallClock()); break;
        case "clock-set": k = { ...k, exercise: true, minutes: mod720(cmd.minutes) }; break;
      }
      arm();
      tell();
    },
    setEnds(p) {
      ends = { ...ends, ...p };
      tell();
    },
    ack() {
      if (blinkUntil === null) return;
      blinkUntil = null;
      tell();
    },
    refresh() {
      settle();
      if (blinkUntil !== null && deps.now() >= blinkUntil) {
        blinkUntil = null;
        tell();
      }
    },
    now: () => deps.now(),
    wallClock: () => deps.wallClock(),
    onChange(cb) {
      subs.add(cb);
      return () => {
        subs.delete(cb);
      };
    },
  };
}
```
  Note : `deps.random()` est appelé sur `deps` (méthode), jamais détaché ; sans `random`, `Math.random()`.

- [ ] **8. Lancer les deux fichiers, voir vert** (commande de la section : N ≥ 25 ; nom présent). Si
  `un seul minuteur planifié vivant…` échoue, chercher un `deps.schedule` appelé hors de `arm` : il n'y en a qu'un.
  Typage :
  `cd <worktree>/apps/web && pnpm exec tsc --noEmit 2>&1 | grep -E "src/(time/time-keys|app/time-session)" | head -5` → aucune ligne.

- [ ] **9. Commit.** `git -C <worktree> add` des quatre fichiers un par un ; commit de G11, message
  `feat(time): window key scope and time session with one scheduled end (OH14 DA-3, DA-4)`.

---

### Tâche T6 — Fenêtre du temps, montage dans l'App et styles
<a id="tache-t6"></a>

**Objectif.** Le contenu de la fenêtre (`TimeWindow` : onglets, volets Minuteur, Chronomètre, Horloge, cadran, cases de
fin, touches fenêtre choisie, clignotement) posé dans `ToolWindow` ; la séance créée une fois par l'App ; la fenêtre montée
dans `.rb-layout` après `PresentLayer`, hors des panneaux, cachée pendant l'annotation ; ses styles, ses plans
(`z-index` 1 au tableau, 33 en présentation) et la règle des onglets cachés resserrée.

**Patron à ne pas reprendre.** (1) Faire de la fenêtre un `Panel` (`apps/web/src/ui/App.tsx:110`,
`<Show when={panel() === …}>`) : un panneau ouvert la fermerait, et la présentation ferme tous les panneaux
(`App.tsx:517-523`). (2) Écouter ses touches sur `window` ou `document` comme `ObjectBar.tsx:444` ou `OptionsPanel.tsx:416` :
elle verrait les touches de la page. (3) Reprendre `position: fixed; z-index: 40` de `.rb-class-tools` (`rb.css:725`) : la
fenêtre passerait devant les îlots et les menus. (4) Un `setInterval` qui retire du temps. **Chemins de référence** :
montage dans `.rb-layout` à côté de `ClassToolsSheet` et `PresentLayer` (`apps/web/src/ui/App.tsx:911-928`) ; contrôleur
créé une fois par l'App (`App.tsx:506-523`, `createPresenter`) ; Tab gardé (`apps/web/src/ui/PresentLayer.tsx:73-77`) ;
boutons qui ne prennent pas le focus (`apps/web/src/ui/FormatRow.tsx:43`).

**Fichiers.** Créer `apps/web/src/ui/TimeWindow.tsx`, `apps/web/src/ui/TimeWindow.test.tsx`. Modifier
`apps/web/src/ui/App.tsx` (imports `:7-70`, séance après `:523`, hôte local `:531-560`, mesure après `:629`, montage après
`:928`), `apps/web/src/ui/App.test.tsx` (un `describe` en fin de fichier), `apps/web/src/ui/rb.css` (`:746`, bloc OH14 après
`:755`), `apps/web/src/ui/rb-css.test.ts` (quatre cas).

**Interfaces.**
- Consomme : T3 (`ToolWindow`, `keepFocus`, `WindowRect`, `WindowLimits`, `fitWindow`, `startRect`) ; T4 (`TimeTab`,
  `TIME_TABS`, `HostTargets.timeWindow?`, `KEEPS_OWN_KEYS` déjà lu par la présentation) ; T5 (`createTimeSession`,
  `TimeSession`, `EndOptions`, `timeKey`, `controlTakes`, `TimeCommand`) ; T1 (`cd.*`, `sw.*`) ; T2 (`clock-face`,
  `webChime`, `ChimePort`).
- Produit (lu par T7, l'essai) :
```ts
export const TIME_WINDOW_SIZE: { w: 416; h: 560 }; export const TIME_WINDOW_MIN: { w: 384; h: 520 };
export const TIME_LABEL = "Minuteur, chronomètre et horloge"; export const REFRESH_MS = 100;
export function digitsPx(w: number, h: number, chars: number): number;      // 48 à 400, entier
export function dialPx(w: number, h: number, withDigits: boolean): number;  // ≥ 120, entier
export interface TimeWindowProps { readonly session: TimeSession; readonly stages: HTMLElement; readonly rect: Accessor<WindowRect>; readonly limits: Accessor<WindowLimits>; readonly home: Accessor<WindowRect>; place(r: WindowRect): void }
export function TimeWindow(props: TimeWindowProps): JSX.Element;
```
  Sélecteurs (essai T7) : racine `[data-time-window]` (`data-blink` "0"/"1") ; `[data-time-tabs]`,
  `[data-time-tab="timer|stopwatch|clock"]` (`aria-selected`) ; `[data-time-pane="…"]` ; `[data-time-digits]`
  (`data-ended`) ; `[data-time-step="1|-1"]`, `[data-time-preset="1|3|5|10"]`, `[data-time-go]`, `[data-time-reset]`,
  `[data-time-status]` (`role="status"`), `[data-time-end="sound|blink|nextPage"]` (cases) ; `[data-watch-go]`,
  `[data-watch-lap]`, `[data-watch-reset]`, `[data-time-laps] li` ; `[data-edit="time-look"]`, `[data-edit="time-mode"]`
  (`[data-choice=…]`), `[data-time-dial]` (`role="img"`), `[data-hand="hour|minute|second"]`, `[data-time-clock-digits]`,
  `[data-clock-random]` ; hôte `.rb-time-host[data-time-host]`.
- Réutilise : `apps/web/src/ui/RadioChoices.tsx:55` — `RadioChoices` (`look: "segment"`, `keepFocus`) pour l'aspect et le mode.
- Réutilise : `apps/web/src/ui/IconButton.tsx:20`, `:110` — `Icon({ name })` (`play`, `pause`, `rotate-ccw`, `flag`,
  `shuffle`) et `IconButton` (« Une minute de plus », « Une minute de moins », `keepFocus`).
- Réutilise : `apps/web/src/ui/pointer-gesture.ts:19` — `startPointerGesture(e, { move, finish })` pour tirer une aiguille.
- Réutilise : `apps/web/src/ui/stage-focus.ts:9`, `:16` — `focusStage(stages)` (Échap, Fermer) ; `watchStageFocus` inchangé
  (un toucher sur la page rend la main, la fenêtre étant hors de `.rb-stages`).
- Réutilise : `apps/web/src/engine/engine.ts:326` ; `apps/web/src/app/present.ts:110` — `engine.nextPage(): boolean` ;
  `presenter.swipe("next")` si `presenter.active()` ; jamais `nextOrAdd`.
- Réutilise : `apps/web/src/ui/island-place.ts:26` ; `apps/web/src/ui/App.tsx:821` — `EDGE` (par `startRect` de T3) ;
  `popTop()` pour le haut de départ.
- Réutilise : `apps/web/src/ui/FormatRow.tsx:43` (patron) — par `keepFocus` exporté de `ToolWindow.tsx` (T3), sur les
  boutons, onglets et étiquettes des cases.
- Réutilise : (nouveau module, aucun existant) contenu de la fenêtre — `ui/TimeWindow.tsx`, DA-6.

**Test et commande bornée.**
1. `cd <worktree> && pnpm --filter @roomboard/web exec vitest run src/ui/TimeWindow.test.tsx src/ui/App.test.tsx src/ui/rb-css.test.ts src/vocabulaire.test.ts --reporter=verbose 2>&1 | grep -E "OH14|Test Files|Tests |FAIL" | tail -40`
   Attendu : `Test Files  4 passed`, aucune ligne `FAIL `, nom `OH14 : la fin pendant l'annotation ne tourne pas la page`
   présent, ≥ 18 cas `TimeWindow`.
2. Modules Wasm (G13), puis suite web complète :
   `cd <worktree> && node ~/.claude/scripts/vm/suite-vm.cjs -- pnpm --filter @roomboard/web test 2>&1 | tail -20` →
   `Test Files  N passed`, aucune ligne `FAIL `. Elle couvre les tests à garder verts de la zone : `App.test.tsx`,
   `ClassToolsSheet.test.tsx`, `PresentLayer.test.tsx`, `present*.test.ts`, `vocabulaire.test.ts`, `rb-css.test.ts`.
3. Typage : `cd <worktree>/apps/web && pnpm exec tsc --noEmit 2>&1 | grep -c "error TS"` → `0`.

**Contraintes (recopiées).**
- G1 TDD : le test d'abord, vu rouge, puis le code, puis vert.
- G2 Tests avec horloge simulée : séance aux `now` et `schedule` faux, minuteurs factices de vitest
  (`vi.useFakeTimers`, avec `performance` dans `toFake` pour l'App) ; aucune attente réelle.
- G3 L'affichage relit `session.now()` et `session.wallClock()` toutes les `REFRESH_MS` ; jamais en additionnant des tics.
- G4 Fenêtre non enregistrée avec la page : rien dans le document, rien sur l'appareil ; place, taille, onglet, cases :
  pour la séance seulement (signaux de l'App).
- G5 Cibles ≥ 48 px par `var(--rb-btn-m)`, jamais `48px` en dur ; glisser aux événements de pointeur ;
  `touch-action: none` sur le `<svg>` racine du cadran, sur la rangée du haut et sur le coin ; `user-select: none`,
  `-webkit-touch-callout: none`, menu du navigateur empêché.
- G6 Aucun terme technique à l'écran : mots exacts du cadrage #29 (« Minuteur », « Chronomètre », « Horloge »,
  « Démarrer », « Pause », « Reprendre », « Remettre à zéro », « Tour », « 1 min »… « 10 min », « Temps écoulé », « Son »,
  « Clignoter », « Passer à la page suivante », « Aiguilles », « Chiffres », « Les deux », « Heure actuelle »,
  « Exercice », « Heure au hasard », « Déplacer la fenêtre », « Agrandir la fenêtre », « Fermer », « Une minute de plus »,
  « Une minute de moins ») ; `vocabulaire.test.ts` vert.
- G7 Touches seulement quand la fenêtre est choisie (focus dedans) ; aucune touche globale neuve ; `SHORTCUTS` inchangé.
- G8 Icônes de la table `ICONS` seulement (Lucide @`7981a0798a`, trait 1,5).
- G9 Aucun seuil relevé, aucun test désactivé ni sauté, aucun test existant réécrit (ce lot n'en change aucun).
- G11 Git (forme de l'en-tête) : ajout fichier par fichier, auteur `jejeasterix`, message en anglais, `Co-Authored-By`.
- G12 Commandes bornées ci-dessus ; suite complète par `suite-vm.cjs` ; jamais `scripts/verifier.sh`.
- G13 Modules Wasm copiés ou construits avant la suite complète (commande de l'en-tête, recopiée ici) :
  `cp -r /home/adminjd/projets/roomboard-wt/oh14-le-temps/apps/web/src/wasm /home/adminjd/projets/roomboard-wt/oh14-le-temps/apps/web/src/wasm-formats <worktree>/apps/web/src/`.
- G14 Rapport : une ligne `Réutilisation : …` par ligne `Réutilise :`.

**Interdits.** Ajouter `"time"` au type `Panel` ; toucher `main.ts`, `keys.ts`, `shortcuts.ts`, `HelpPanel.tsx` (T7),
`ToolWindow.tsx`, `tool-window.ts`, la séance ou les modules du temps (un besoin neuf s'écrit au rapport) ; monter la
fenêtre dans `.rb-stages` ; un `z-index` au-dessus de 33 ; un `48px` dans le bloc OH14 de `rb.css`.

**Terminé quand.** Les trois preuves passent ; un commit.

**Étapes.**

- [ ] **1. Écrire `apps/web/src/ui/TimeWindow.test.tsx`.**
```tsx
// @vitest-environment happy-dom
import { cleanup, render } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTimeSession } from "../app/time-session";
import type { TimeTab } from "../time/time-tab";
import type { WindowRect } from "./tool-window";
import { dialPx, digitsPx, TIME_WINDOW_MIN, TimeWindow } from "./TimeWindow";

/** Touches arrivées jusqu'à `window` (moteur, raccourcis de l'App) pendant le test. */
let seen: string[] = [];
const spy = (e: KeyboardEvent): void => void seen.push(e.key);
beforeEach(() => {
  seen = [];
  window.addEventListener("keydown", spy);
});
afterEach(() => {
  window.removeEventListener("keydown", spy);
  cleanup();
  vi.useRealTimers();
  document.body.innerHTML = "";
});

function setup(tab: TimeTab = "timer") {
  vi.useFakeTimers();
  let t = 0;
  const chime = { unlock: vi.fn(), play: vi.fn() };
  const nextPage = vi.fn();
  const session = createTimeSession({
    now: () => t,
    wallClock: () => new Date(2026, 10, 30, 15, 25, 10),
    schedule: (ms, fn) => {
      const id = setTimeout(fn, ms);
      return () => clearTimeout(id);
    },
    chime: () => chime,
    nextPage,
    random: () => 0.5,
  });
  const stages = document.createElement("main");
  stages.className = "rb-stages";
  document.body.append(stages);
  const [rect, setRect] = createSignal<WindowRect>({ x: 100, y: 80, w: 416, h: 560 });
  session.open(tab);
  render(() => (
    <TimeWindow session={session} stages={stages} rect={rect} limits={() => ({ min: TIME_WINDOW_MIN, area: { w: 1280, h: 800 } })} home={() => ({ x: 848, y: 88, w: 416, h: 560 })} place={setRect} />
  ));
  const root = document.querySelector<HTMLElement>("[data-time-window]")!;
  const q = <T extends Element = HTMLElement>(s: string): T => root.querySelector<T>(s)!;
  const clickOn = (s: string): void => void q(s).dispatchEvent(new MouseEvent("click", { bubbles: true }));
  const key = (k: string, init: KeyboardEventInit = {}, target: Element = root): KeyboardEvent => {
    const ev = new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, ...init });
    target.dispatchEvent(ev);
    return ev;
  };
  const advance = (ms: number): void => {
    t += ms;
    vi.advanceTimersByTime(ms);
  };
  const digits = (): string => q("[data-time-digits]").textContent ?? "";
  root.focus();
  return { session, chime, nextPage, stages, root, q, clickOn, key, advance, digits, seen, setRect };
}

describe("TimeWindow (OH14, DA-6)", () => {
  it("trois onglets Minuteur, Chronomètre, Horloge (data-time-tabs, jamais data-tab) ; 05:00 ; nommée", () => {
    const { root, q } = setup();
    expect([...root.querySelectorAll("[role='tab']")].map((b) => b.textContent)).toEqual(["Minuteur", "Chronomètre", "Horloge"]);
    expect(q("[role='tablist']").hasAttribute("data-time-tabs")).toBe(true);
    expect(root.querySelectorAll("[data-tab]")).toHaveLength(0);
    expect(root.getAttribute("aria-label")).toBe("Minuteur, chronomètre et horloge");
    expect(q("[data-time-digits]").textContent).toBe("05:00");
  });
  it("S1 : « 3 min », « + », « − » deux fois : 02:00 ; « Démarrer », 1,5 s : 01:59", () => {
    const { clickOn, advance, digits, q } = setup();
    clickOn('[data-time-preset="3"]');
    expect(digits()).toBe("03:00");
    clickOn('[data-time-step="1"]');
    expect(digits()).toBe("04:00");
    clickOn('[data-time-step="-1"]');
    clickOn('[data-time-step="-1"]');
    expect(digits()).toBe("02:00");
    clickOn("[data-time-go]");
    expect(q("[data-time-go]").textContent).toContain("Pause");
    expect(q<HTMLButtonElement>('[data-time-preset="3"]').disabled).toBe(true);
    advance(1500);
    expect(digits()).toBe("01:59");
  });
  it("S2 : fenêtre choisie : 1, Entrée, Espace, R ; aucune touche ne remonte à window", () => {
    const { key, advance, digits, q, seen } = setup();
    key("1");
    expect(digits()).toBe("01:00");
    key("Enter");
    advance(2000);
    expect(digits()).toBe("00:58");
    key(" ");
    advance(2000);
    expect(digits()).toBe("00:58");
    expect(q("[data-time-go]").textContent).toContain("Reprendre");
    key(" ");
    advance(1000);
    expect(digits()).toBe("00:57");
    key("r");
    expect(digits()).toBe("01:00");
    expect(q("[data-time-go]").textContent).toContain("Démarrer");
    expect(seen).toEqual([]);
  });
  it("touche tenue : Espace répété ne bascule pas (une action par appui)", () => {
    const { key, q } = setup();
    key(" ");
    key(" ", { repeat: true });
    key(" ", { repeat: true });
    expect(q("[data-time-go]").textContent).toContain("Pause");
  });
  it("Tab, Pg suiv, Ctrl+Z, ? et F5 remontent à la page", () => {
    const { key, seen } = setup();
    key("Tab");
    key("PageDown");
    key("z", { ctrlKey: true });
    key("?", { shiftKey: true });
    key("F5");
    expect(seen).toEqual(["Tab", "PageDown", "z", "?", "F5"]);
  });
  it("Échap : la main à la page ; la fenêtre reste, le temps continue (#14)", () => {
    const { key, advance, digits, stages, seen, root } = setup();
    key("Enter");
    key("Escape");
    expect(document.activeElement).toBe(stages);
    expect(root.isConnected).toBe(true);
    advance(3000);
    expect(digits()).toBe("04:57");
    expect(seen).toEqual([]);
  });
  it("sur un bouton choisi au clavier, Espace lui reste (action du bouton), arrêté quand même", () => {
    const { key, q, seen } = setup();
    const reset = q<HTMLButtonElement>("[data-time-reset]");
    reset.focus();
    const ev = key(" ", {}, reset);
    expect(ev.defaultPrevented).toBe(false);
    expect(seen).toEqual([]);
    expect(q("[data-time-go]").textContent).toContain("Démarrer");
  });
  it("fin : 00:00, « Temps écoulé » annoncé, data-blink=1, retour sur l'onglet Minuteur ; un toucher arrête le clignotement (#25, #27)", () => {
    const { clickOn, advance, digits, q, root, chime } = setup();
    clickOn('[data-time-preset="1"]');
    clickOn("[data-time-go]");
    clickOn('[data-time-tab="clock"]');
    advance(60_000);
    expect(q('[data-time-tab="timer"]').getAttribute("aria-selected")).toBe("true");
    expect(digits()).toBe("00:00");
    expect(q("[data-time-digits]").getAttribute("data-ended")).toBe("1");
    expect(q("[role='status']").textContent).toBe("Temps écoulé");
    expect(root.getAttribute("data-blink")).toBe("1");
    expect(chime.play).toHaveBeenCalledTimes(1);
    q("[data-time-digits]").dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerId: 1, button: 0 }));
    expect(root.getAttribute("data-blink")).toBe("0");
  });
  it("clignotement : 30 s au plus", () => {
    const { clickOn, advance, root } = setup();
    clickOn('[data-time-preset="1"]');
    clickOn("[data-time-go]");
    advance(60_000);
    expect(root.getAttribute("data-blink")).toBe("1");
    advance(30_000);
    expect(root.getAttribute("data-blink")).toBe("0");
  });
  it("l'onglet Minuteur porte le reste quand un autre est montré (S3)", () => {
    const { clickOn, advance, q } = setup();
    clickOn("[data-time-go]");
    advance(28_000);
    clickOn('[data-time-tab="stopwatch"]');
    expect(q('[data-time-tab="timer"]').textContent).toBe("Minuteur 04:32");
  });
  it("chronomètre : Démarrer, 1,2 s, Tour, 0,5 s, Tour : la plus récente en haut ; Pause figée ; Remettre à zéro : 00:00,0 (S3)", () => {
    const { clickOn, advance, digits, q, root } = setup("stopwatch");
    expect(digits()).toBe("00:00,0");
    expect(q<HTMLButtonElement>("[data-watch-lap]").disabled).toBe(true);
    clickOn("[data-watch-go]");
    advance(1200);
    clickOn("[data-watch-lap]");
    advance(500);
    clickOn("[data-watch-lap]");
    expect([...root.querySelectorAll("[data-time-laps] li")].map((li) => li.textContent)).toEqual(["Tour 2 · 00:00,5 · total 00:01,7", "Tour 1 · 00:01,2 · total 00:01,2"]);
    clickOn("[data-watch-go]");
    const frozen = digits();
    advance(1000);
    expect(digits()).toBe(frozen);
    clickOn("[data-watch-reset]");
    expect(digits()).toBe("00:00,0");
    expect(root.querySelectorAll("[data-time-laps] li")).toHaveLength(0);
  });
  it("chronomètre au clavier : Espace, T, T, Espace, R", () => {
    const { key, advance, digits, root } = setup("stopwatch");
    key(" ");
    advance(1000);
    key("t");
    advance(500);
    key("t");
    key(" ");
    expect(root.querySelectorAll("[data-time-laps] li")).toHaveLength(2);
    expect(digits()).toBe("00:01,5");
    key("r");
    expect(digits()).toBe("00:00,0");
  });
  it("horloge : aiguilles et secondes ; Chiffres : 15:25 ; Exercice et Les deux : 3:25, → 3:30, ← ← 3:20, H : une autre heure (S4)", () => {
    const { clickOn, key, q, root } = setup("clock");
    expect(q("[data-time-dial]").getAttribute("aria-label")).toBe("Il est 15 h 25");
    expect(root.querySelector('[data-hand="second"]')).not.toBeNull();
    clickOn('[data-edit="time-look"] [data-choice="digits"]');
    expect(root.querySelector("[data-time-dial]")).toBeNull();
    expect(q("[data-time-clock-digits]").textContent).toBe("15:25");
    clickOn('[data-edit="time-look"] [data-choice="both"]');
    clickOn('[data-edit="time-mode"] [data-choice="exercise"]');
    const text = (): string => q("[data-time-clock-digits]").textContent ?? "";
    expect(text()).toBe("3:25");
    expect(q("[data-time-clock-digits]").getAttribute("aria-live")).toBe("polite");
    expect(root.querySelector('[data-hand="second"]')).toBeNull();
    key("ArrowRight");
    expect(text()).toBe("3:30");
    key("ArrowLeft");
    key("ArrowLeft");
    expect(text()).toBe("3:20");
    key("h");
    expect(text()).not.toBe("3:20");
    expect(Number(text().split(":")[1]) % 5).toBe(0);
  });
  it("flèche sur un segment : l'aspect change (le segment garde sa touche), la page ne la reçoit pas", () => {
    const { key, q, seen } = setup("clock");
    const seg = q<HTMLElement>('[data-edit="time-look"] [data-choice="hands"]');
    seg.focus();
    key("ArrowRight", {}, seg);
    expect(q('[data-edit="time-look"] [data-choice="digits"]').getAttribute("aria-checked")).toBe("true");
    expect(seen).toEqual([]);
  });
  it("aiguille des minutes tirée du 12 au 3 : 3:15 (S4)", () => {
    const { clickOn, q } = setup("clock");
    clickOn('[data-edit="time-look"] [data-choice="both"]');
    clickOn('[data-edit="time-mode"] [data-choice="exercise"]');
    const dial = q<SVGSVGElement>("[data-time-dial]");
    dial.getBoundingClientRect = () => ({ left: 0, top: 0, width: 200, height: 200, right: 200, bottom: 200, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect;
    const p = (type: string, x: number, y: number): PointerEvent => new PointerEvent(type, { clientX: x, clientY: y, pointerId: 3, pointerType: "touch", bubbles: true, button: 0, buttons: 1 });
    dial.dispatchEvent(p("pointerdown", 100, 10));
    for (const [x, y] of [[145, 22], [178, 55], [190, 100]] as const) dial.dispatchEvent(p("pointermove", x, y));
    dial.dispatchEvent(p("pointerup", 190, 100));
    expect(q("[data-time-clock-digits]").textContent).toBe("3:15");
  });
  it("cases : Son et Clignoter cochés, Passer à la page suivante décoché ; un toucher ne leur donne pas le focus (#23)", () => {
    const { q, session } = setup();
    const boxes = ["sound", "blink", "nextPage"].map((id) => q<HTMLInputElement>(`[data-time-end="${id}"]`));
    expect(boxes.map((b) => b.checked)).toEqual([true, true, false]);
    expect(boxes.map((b) => b.closest("label")!.textContent)).toEqual(["Son", "Clignoter", "Passer à la page suivante"]);
    boxes[2]!.click();
    expect(session.ends().nextPage).toBe(true);
    const ev = new PointerEvent("pointerdown", { bubbles: true, cancelable: true, button: 0 });
    boxes[0]!.closest("label")!.dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(true);
  });
  it("Fermer : remet à zéro et rend la main à la page (#7)", () => {
    const { clickOn, session, stages } = setup();
    clickOn("[data-time-go]");
    clickOn("[data-window-close]");
    expect(session.tab()).toBeNull();
    expect(session.countdown().phase).toBe("ready");
    expect(document.activeElement).toBe(stages);
  });
  it("le temps occupe la place libre : 48 à 400 points, il grandit avec la fenêtre (#33)", () => {
    expect(digitsPx(416, 560, 5)).toBe(90);
    expect(digitsPx(536, 680, 5)).toBe(130);
    expect(digitsPx(100, 100, 5)).toBe(48);
    expect(digitsPx(5000, 5000, 5)).toBe(400);
    expect(dialPx(416, 560, false)).toBe(230);
    expect(dialPx(416, 560, true)).toBe(140);
    expect(dialPx(100, 100, true)).toBe(120);
    const { q, setRect } = setup();
    const before = parseFloat(q<HTMLElement>("[data-time-digits]").style.fontSize);
    setRect({ x: 100, y: 80, w: 536, h: 680 });
    expect(parseFloat(q<HTMLElement>("[data-time-digits]").style.fontSize)).toBeGreaterThan(before);
  });
});
```

- [ ] **2. Lancer, voir rouge** (`Failed to resolve import "./TimeWindow"`).

- [ ] **3. Écrire `apps/web/src/ui/TimeWindow.tsx`.**
```tsx
// OH14 (DA-6, cadrage #5 à #34) : fenêtre du temps. Trois onglets (Minuteur, Chronomètre, Horloge), trois cases de fin.
// Tout l'état vit dans la séance (`app/time-session.ts`) : la fenêtre relit l'horloge à chaque rafraîchissement, jamais un
// compte de tics. Ses touches ne valent que fenêtre choisie (focus dedans), par `timeKey` (DA-4), avant celles de la page.
import { createEffect, createSignal, For, onCleanup, onMount, Show, type Accessor, type JSX } from "solid-js";
import type { EndOptions, TimeSession } from "../app/time-session";
import type { KeyLike } from "../engine/input/keys";
import { angleOf, dragHour, dragMinute, formatClock, handAngles, handAt, realMinutes, spokenTime, type ClockLook, type ClockState } from "../time/clock-face";
import * as cd from "../time/countdown";
import * as sw from "../time/stopwatch";
import { controlTakes, timeKey, type TimeCommand } from "../time/time-keys";
import { TIME_TABS, type TimeTab } from "../time/time-tab";
import { Icon, IconButton } from "./IconButton";
import { startPointerGesture } from "./pointer-gesture";
import { RadioChoices, type RadioOption } from "./RadioChoices";
import { focusStage } from "./stage-focus";
import type { WindowLimits, WindowRect } from "./tool-window";
import { keepFocus, ToolWindow } from "./ToolWindow";

export const TIME_WINDOW_SIZE = Object.freeze({ w: 416, h: 560 } as const);
export const TIME_WINDOW_MIN = Object.freeze({ w: 384, h: 520 } as const);
export const TIME_LABEL = "Minuteur, chronomètre et horloge";
/** Rafraîchissement de l'affichage (dixièmes du chronomètre) : il relit l'horloge, il ne compte rien. */
export const REFRESH_MS = 100;
export const TAB_LABELS: Readonly<Record<TimeTab, string>> = Object.freeze({ timer: "Minuteur", stopwatch: "Chronomètre", clock: "Horloge" });

const ENDS: readonly { readonly id: keyof EndOptions; readonly label: string }[] = [
  { id: "sound", label: "Son" },
  { id: "blink", label: "Clignoter" },
  { id: "nextPage", label: "Passer à la page suivante" },
];
const LOOKS: readonly RadioOption<ClockLook>[] = [
  { value: "hands", label: "Aiguilles" },
  { value: "digits", label: "Chiffres" },
  { value: "both", label: "Les deux" },
];
const MODES: readonly RadioOption<"real" | "exercise">[] = [
  { value: "real", label: "Heure actuelle" },
  { value: "exercise", label: "Exercice" },
];
/** Touche tenue : une seule action par appui pour ces commandes. */
const ONCE: ReadonlySet<TimeCommand["type"]> = new Set(["start", "toggle", "reset", "watch-toggle", "lap", "watch-reset", "clock-random"]);
const NUMBERS: readonly number[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

/** Taille du temps (points de police, entiers) selon la place libre : 48 à 400. */
export function digitsPx(w: number, h: number, chars: number): number {
  const byWidth = (w - 144) / (chars * 0.6);
  const byHeight = h - 430;
  return Math.max(48, Math.min(400, Math.floor(Math.min(byWidth, byHeight))));
}
/** Côté du cadran (points entiers) ; plus petit quand les chiffres l'accompagnent. */
export function dialPx(w: number, h: number, withDigits: boolean): number {
  return Math.max(120, Math.floor(Math.min(w - 48, h - (withDigits ? 420 : 330))));
}

const keyOf = (e: KeyboardEvent): KeyLike => ({
  key: e.key,
  code: e.code,
  ctrlKey: e.ctrlKey,
  metaKey: e.metaKey,
  shiftKey: e.shiftKey,
  altKey: e.altKey,
  isComposing: e.isComposing,
  repeat: e.repeat,
  defaultPrevented: e.defaultPrevented,
  target: e.target instanceof Element ? (e.target as HTMLElement) : null,
});
const polar = (deg: number, r: number): { readonly x: number; readonly y: number } => ({ x: Math.sin((deg * Math.PI) / 180) * r, y: -Math.cos((deg * Math.PI) / 180) * r });
const fix = (v: number): string => v.toFixed(2);

function TimeButton(props: { readonly label: string; readonly icon?: string; readonly main?: boolean; readonly disabled?: boolean; readonly attrs: Readonly<Record<string, string>>; onPress(): void }): JSX.Element {
  return (
    <button
      {...props.attrs}
      type="button"
      class={props.main === true ? "rb-time-btn rb-time-main" : "rb-time-btn"}
      disabled={props.disabled === true}
      onPointerDown={keepFocus}
      onMouseDown={keepFocus}
      onClick={() => props.onPress()}
    >
      <Show when={props.icon}>{(name) => <Icon name={name()} />}</Show>
      <span>{props.label}</span>
    </button>
  );
}

/** Cadran SVG : tout le cadran est la cible ; à plus de 60 % du rayon, l'aiguille des minutes, sinon celle des heures. */
function ClockFace(props: { readonly minutes: number; readonly seconds: number | null; readonly size: number; readonly spoken: string; set(minutes: number): void }): JSX.Element {
  const a = () => handAngles(props.minutes, props.seconds ?? undefined);
  const onDown = (e: PointerEvent): void => {
    if (e.button > 0) return;
    const box = (e.currentTarget as Element).getBoundingClientRect();
    const at = (p: PointerEvent): { readonly r: number; readonly deg: number } => {
      const dx = p.clientX - (box.left + box.width / 2);
      const dy = p.clientY - (box.top + box.height / 2);
      return { r: Math.hypot(dx, dy), deg: angleOf(dx, dy) };
    };
    const hand = handAt(at(e).r, box.width / 2);
    let min = props.minutes;
    const apply = (p: PointerEvent): void => {
      min = hand === "minute" ? dragMinute(min, at(p).deg) : dragHour(at(p).deg);
      props.set(min);
    };
    startPointerGesture(e, { move: apply, finish() {} });
    apply(e);
  };
  return (
    <svg
      class="rb-time-dial"
      data-time-dial
      viewBox="-100 -100 200 200"
      width={props.size}
      height={props.size}
      role="img"
      aria-label={props.spoken}
      style={{ "touch-action": "none" }}
      onPointerDown={onDown}
    >
      <circle class="rb-time-dial-face" r="96" />
      <For each={NUMBERS}>
        {(n) => {
          const p = polar(n * 30, 78);
          return (
            <text class="rb-time-dial-num" x={fix(p.x)} y={fix(p.y + 7)} text-anchor="middle">
              {n}
            </text>
          );
        }}
      </For>
      <line class="rb-time-hand rb-time-hand-hour" data-hand="hour" x1="0" y1="0" x2={fix(polar(a().hour, 48).x)} y2={fix(polar(a().hour, 48).y)} />
      <line class="rb-time-hand rb-time-hand-minute" data-hand="minute" x1="0" y1="0" x2={fix(polar(a().minute, 72).x)} y2={fix(polar(a().minute, 72).y)} />
      <Show when={a().second !== null}>
        <line class="rb-time-hand rb-time-hand-second" data-hand="second" x1="0" y1="0" x2={fix(polar(a().second ?? 0, 80).x)} y2={fix(polar(a().second ?? 0, 80).y)} />
      </Show>
      <circle class="rb-time-dial-pin" r="5" />
    </svg>
  );
}

export interface TimeWindowProps {
  readonly session: TimeSession;
  /** La scène : Échap et Fermer lui rendent la main. */
  readonly stages: HTMLElement;
  readonly rect: Accessor<WindowRect>;
  readonly limits: Accessor<WindowLimits>;
  readonly home: Accessor<WindowRect>;
  place(r: WindowRect): void;
}

export function TimeWindow(props: TimeWindowProps): JSX.Element {
  const s = props.session;
  const [ver, bump] = createSignal(undefined, { equals: false });
  const [now, setNow] = createSignal(s.now());
  const [wall, setWall] = createSignal(s.wallClock());
  const sync = (): void => {
    setNow(s.now());
    setWall(s.wallClock());
    bump();
  };
  onCleanup(s.onChange(sync));
  onMount(() => {
    const id = setInterval(() => {
      s.refresh();
      sync();
    }, REFRESH_MS);
    onCleanup(() => clearInterval(id));
  });
  const tab = (): TimeTab => {
    ver();
    return s.tab() ?? "timer";
  };
  const c = (): cd.Countdown => {
    ver();
    return s.countdown();
  };
  const w = (): sw.Stopwatch => {
    ver();
    return s.stopwatch();
  };
  const k = (): ClockState => {
    ver();
    return s.clock();
  };
  const ends = (): EndOptions => {
    ver();
    return s.ends();
  };
  const blinking = (): boolean => {
    now();
    ver();
    return s.blinking();
  };
  const left = (): number => cd.remainingMs(c(), now());
  const run = (cmd: TimeCommand): void => s.run(cmd);
  const size = (): WindowRect => props.rect();
  const tabText = (id: TimeTab): string =>
    id === "timer" && tab() !== "timer" && c().phase === "running" ? `${TAB_LABELS.timer} ${cd.formatCountdown(left())}` : TAB_LABELS[id];

  const onKey = (e: KeyboardEvent): void => {
    if (e.type === "keydown" && s.blinking()) s.ack();
    // Déjà prise par un contrôle de la fenêtre (segment, poignée, coin, Échap d'un glisser) : elle ne va pas plus loin.
    if (e.defaultPrevented) {
      e.stopPropagation();
      return;
    }
    const t = s.tab();
    if (t === null) return;
    const kl = keyOf(e);
    const r = timeKey(kl, t, controlTakes(e.key, kl.target));
    if (r === null) return;
    e.stopPropagation();
    if (e.type !== "keydown" || r === "swallow") return;
    e.preventDefault();
    if (r === "leave") {
      focusStage(props.stages);
      return;
    }
    if (e.repeat && ONCE.has(r.type)) return;
    run(r);
  };

  const timerPane = (): JSX.Element => (
    <div class="rb-time-pane" data-time-pane="timer" role="tabpanel" aria-label={TAB_LABELS.timer}>
      <div class="rb-time-row">
        <IconButton icon="minus" label="Une minute de moins" keepFocus disabled={!cd.canStep(c(), -1, now())} attrs={{ "data-time-step": "-1", class: "rb-time-icon" }} onPress={() => run({ type: "step", by: -1 })} />
        <p class="rb-time-digits" data-time-digits data-ended={c().phase === "ended" ? "1" : "0"} style={{ "font-size": `${digitsPx(size().w, size().h, 5)}px` }}>
          {cd.formatCountdown(left())}
        </p>
        <IconButton icon="plus" label="Une minute de plus" keepFocus disabled={!cd.canStep(c(), 1, now())} attrs={{ "data-time-step": "1", class: "rb-time-icon" }} onPress={() => run({ type: "step", by: 1 })} />
      </div>
      <div class="rb-time-presets">
        <For each={cd.PRESETS}>
          {(m) => <TimeButton label={`${m} min`} disabled={c().phase === "running"} attrs={{ "data-time-preset": String(m) }} onPress={() => run({ type: "preset", min: m })} />}
        </For>
      </div>
      <div class="rb-time-actions">
        <TimeButton main label={cd.goLabel(c().phase)} icon={c().phase === "running" ? "pause" : "play"} attrs={{ "data-time-go": "" }} onPress={() => run({ type: "toggle" })} />
        <TimeButton label="Remettre à zéro" icon="rotate-ccw" attrs={{ "data-time-reset": "" }} onPress={() => run({ type: "reset" })} />
      </div>
      <p class="rb-time-status" role="status" data-time-status>
        {c().phase === "ended" ? "Temps écoulé" : ""}
      </p>
      <fieldset class="rb-time-ends">
        <legend>Fin du minuteur</legend>
        <For each={ENDS}>
          {(o) => (
            <label class="rb-time-end" onPointerDown={keepFocus} onMouseDown={keepFocus}>
              <input type="checkbox" data-time-end={o.id} checked={ends()[o.id]} onChange={(e) => s.setEnds({ [o.id]: e.currentTarget.checked })} />
              <span>{o.label}</span>
            </label>
          )}
        </For>
      </fieldset>
    </div>
  );

  const watchPane = (): JSX.Element => (
    <div class="rb-time-pane" data-time-pane="stopwatch" role="tabpanel" aria-label={TAB_LABELS.stopwatch}>
      <p class="rb-time-digits" data-time-digits style={{ "font-size": `${digitsPx(size().w, size().h, 7)}px` }}>
        {sw.formatElapsed(sw.elapsedMs(w(), now()))}
      </p>
      <div class="rb-time-actions">
        <TimeButton main label={sw.goLabel(w())} icon={sw.isRunning(w()) ? "pause" : "play"} attrs={{ "data-watch-go": "" }} onPress={() => run({ type: "watch-toggle" })} />
        <TimeButton label="Tour" icon="flag" disabled={!sw.isRunning(w())} attrs={{ "data-watch-lap": "" }} onPress={() => run({ type: "lap" })} />
        <TimeButton label="Remettre à zéro" icon="rotate-ccw" attrs={{ "data-watch-reset": "" }} onPress={() => run({ type: "watch-reset" })} />
      </div>
      <ol class="rb-time-laps" data-time-laps>
        <For each={sw.lapRows(w())}>{(r) => <li data-lap={String(r.n)}>{sw.lapText(r)}</li>}</For>
      </ol>
    </div>
  );

  const shownMin = (): number => (k().exercise ? k().minutes : realMinutes(wall()));
  const h24 = (): boolean => !k().exercise;
  const clockPane = (): JSX.Element => (
    <div class="rb-time-pane" data-time-pane="clock" role="tabpanel" aria-label={TAB_LABELS.clock}>
      <RadioChoices name="time-look" label="Aspect de l'horloge" look="segment" keepFocus options={LOOKS} value={k().look} choose={(look) => run({ type: "clock-look", look })} />
      <RadioChoices name="time-mode" label="Heure montrée" look="segment" keepFocus options={MODES} value={k().exercise ? "exercise" : "real"} choose={(v) => run({ type: "clock-mode", exercise: v === "exercise" })} />
      <Show when={k().look !== "digits"}>
        <ClockFace
          minutes={shownMin()}
          seconds={k().exercise ? null : wall().getSeconds()}
          size={dialPx(size().w, size().h, k().look === "both")}
          spoken={spokenTime(shownMin(), h24())}
          set={(m) => run({ type: "clock-set", minutes: m })}
        />
      </Show>
      <Show when={k().look !== "hands"}>
        <p class="rb-time-digits" data-time-clock-digits aria-live={k().exercise ? "polite" : "off"} style={{ "font-size": `${digitsPx(size().w, size().h, 5)}px` }}>
          {formatClock(shownMin(), h24())}
        </p>
      </Show>
      <TimeButton label="Heure au hasard" icon="shuffle" attrs={{ "data-clock-random": "" }} onPress={() => run({ type: "clock-random" })} />
    </div>
  );

  let root: HTMLDivElement | undefined;
  createEffect(() => root?.setAttribute("data-blink", blinking() ? "1" : "0"));
  return (
    <ToolWindow
      label={TIME_LABEL}
      rect={props.rect}
      limits={props.limits}
      home={props.home}
      place={(r) => props.place(r)}
      close={() => {
        s.close();
        focusStage(props.stages);
      }}
      attrs={{ "data-time-window": "" }}
      onKey={onKey}
      onDown={() => {
        if (s.blinking()) s.ack();
      }}
      ref={(el) => {
        root = el;
      }}
    >
      <div class="rb-time" data-time-shown={tab()}>
        <div class="rb-time-tabs" role="tablist" aria-label="Le temps" data-time-tabs>
          <For each={TIME_TABS}>
            {(id) => (
              <button type="button" class="rb-time-tab" role="tab" data-time-tab={id} aria-selected={tab() === id} onPointerDown={keepFocus} onMouseDown={keepFocus} onClick={() => s.open(id)}>
                {tabText(id)}
              </button>
            )}
          </For>
        </div>
        <Show when={tab() === "timer"}>{timerPane()}</Show>
        <Show when={tab() === "stopwatch"}>{watchPane()}</Show>
        <Show when={tab() === "clock"}>{clockPane()}</Show>
      </div>
    </ToolWindow>
  );
}
```

- [ ] **4. Lancer `TimeWindow.test.tsx`, voir vert** (19 cas). Si `data-blink` reste vide, vérifier que `ref` de
  `ToolWindow` est appelé avant le premier passage de `createEffect` (il l'est : le `ref` court à la création du JSX).

- [ ] **5. Tests de l'App (rouges).** Ajouter à la fin de `apps/web/src/ui/App.test.tsx` :
```tsx
describe("App — le temps (OH14)", () => {
  const presentOn: NonNullable<AppProps["present"]> = { fullscreen: { enter: async () => false, exit: async () => {}, onLeave: () => () => {} }, f5: false };
  const press = (init: KeyboardEventInit, target: EventTarget = window): KeyboardEvent => {
    const ev = new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init });
    target.dispatchEvent(ev);
    return ev;
  };
  async function openTool(id: "timer" | "stopwatch" | "clock"): Promise<HTMLElement> {
    press({ key: "O", code: "KeyO", ctrlKey: true, shiftKey: true });
    click(document.querySelector(`[data-class-tool="${id}"]`));
    await Promise.resolve();
    return document.querySelector<HTMLElement>("[data-time-window]")!;
  }
  afterEach(() => vi.useRealTimers());

  it("OH14 (#3, #5) : « Minuteur » de la boîte ouvre la fenêtre sur son onglet, avec le focus ; « Horloge » change d'onglet sans rien remettre à zéro", async () => {
    renderApp();
    const win = await openTool("timer");
    expect(win).not.toBeNull();
    expect(win.querySelector('[data-time-tab="timer"]')!.getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(win);
    click(win.querySelector('[data-time-preset="3"]'));
    await openTool("clock");
    expect(document.querySelectorAll("[data-time-window]")).toHaveLength(1);
    expect(win.querySelector('[data-time-tab="clock"]')!.getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(win);
    click(win.querySelector('[data-time-tab="timer"]'));
    expect(win.querySelector("[data-time-digits]")!.textContent).toBe("03:00");
  });
  it("OH14 (#6) : la fenêtre n'est pas un panneau : la boîte ou l'Aide ouvertes ne la ferment pas", async () => {
    renderApp();
    await openTool("stopwatch");
    press({ key: "O", code: "KeyO", ctrlKey: true, shiftKey: true });
    expect(document.querySelector("[data-class-tools]")).not.toBeNull();
    expect(document.querySelector("[data-time-window]")).not.toBeNull();
    press({ key: "?", code: "Slash", shiftKey: true }, document.body);
    expect(document.querySelector(".rb-help-panel")).not.toBeNull();
    expect(document.querySelector("[data-time-window]")).not.toBeNull();
  });
  it("OH14 (#6, #10) : la présentation garde la fenêtre et ses onglets ; la fenêtre vient après la petite barre", async () => {
    const { container } = renderApp({ profile: "simple", present: presentOn });
    await openTool("timer");
    press({ key: "Enter", code: "Enter", ctrlKey: true, shiftKey: true });
    expect(container.querySelector(".rb-layout")?.getAttribute("data-mode")).toBe("present");
    const win = document.querySelector("[data-time-window]")!;
    expect(win.querySelector("[data-time-tabs]")).not.toBeNull();
    const bar = document.querySelector("[data-present-bar]")!;
    expect(bar.compareDocumentPosition(win) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
  it("OH14 (#6, H1-10) : l'annotation du bureau cache la fenêtre, le temps continue ; elle revient à la sortie", async () => {
    const a = fakeAnnotationUi();
    renderApp({ caps: { ...CAPS, desktopAnnotation: true }, annotation: a.ui });
    const win = await openTool("timer");
    click(win.querySelector("[data-time-go]"));
    a.set({ active: true });
    expect(document.querySelector("[data-time-window]")).toBeNull();
    a.set({ active: false });
    expect(document.querySelector("[data-time-window] [data-time-go]")!.textContent).toContain("Pause");
  });
  it("OH14 (#12, #14) : fenêtre choisie, R et Espace ne remontent pas à la page ; Échap rend la main à la page", async () => {
    const { stages } = renderApp();
    const win = await openTool("timer");
    const seen: string[] = [];
    const spy = (e: KeyboardEvent): void => void seen.push(e.key);
    window.addEventListener("keydown", spy);
    try {
      press({ key: "r", code: "KeyR" }, win);
      press({ key: " ", code: "Space" }, win);
      expect(seen).toEqual([]);
      expect(win.querySelector("[data-time-go]")!.textContent).toContain("Pause");
      press({ key: "Escape", code: "Escape" }, win);
      expect(document.activeElement).toBe(stages);
      expect(document.querySelector("[data-time-window]")).not.toBeNull();
      press({ key: "r", code: "KeyR" }, stages);
      expect(seen).toEqual(["r"]);
    } finally {
      window.removeEventListener("keydown", spy);
    }
  });
  it("OH14 (#26) : fin avec « Passer à la page suivante » : la page suivante, jamais une page ajoutée", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date", "performance"] });
    const { tab } = renderApp();
    const win = await openTool("timer");
    win.querySelector<HTMLInputElement>('[data-time-end="nextPage"]')!.click();
    click(win.querySelector('[data-time-preset="1"]'));
    click(win.querySelector("[data-time-go]"));
    vi.advanceTimersByTime(60_000);
    expect(tab.engine.nextPage).toHaveBeenCalledTimes(1);
    expect(tab.engine.addPage).not.toHaveBeenCalled();
    expect(win.querySelector("[data-time-status]")!.textContent).toBe("Temps écoulé");
  });
  it("OH14 : la fin pendant l'annotation ne tourne pas la page", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date", "performance"] });
    const a = fakeAnnotationUi();
    const { tab } = renderApp({ caps: { ...CAPS, desktopAnnotation: true }, annotation: a.ui });
    const win = await openTool("timer");
    win.querySelector<HTMLInputElement>('[data-time-end="nextPage"]')!.click();
    click(win.querySelector('[data-time-preset="1"]'));
    click(win.querySelector("[data-time-go]"));
    a.set({ active: true });
    vi.advanceTimersByTime(60_000);
    expect(tab.engine.nextPage).not.toHaveBeenCalled();
  });
});
```
  Lancer `App.test.tsx` : les sept cas OH14 rouges (`[data-time-window]` absent), les autres verts.

- [ ] **6. Brancher l'App** (`apps/web/src/ui/App.tsx`).
  Imports : après `import { createPresenter } from "../app/present";` ajouter
```ts
import { createTimeSession } from "../app/time-session";
import { webChime, type ChimePort } from "../platform/chime";
import type { TimeTab } from "../time/time-tab";
import { TimeWindow, TIME_WINDOW_MIN, TIME_WINDOW_SIZE } from "./TimeWindow";
import { fitWindow, startRect, type WindowLimits, type WindowRect } from "./tool-window";
```
  et remplacer `import { POPOVER_OBSTACLES, visibleRects, type Rect } from "./island-place";` par
  `import { POPOVER_OBSTACLES, visibleRects, type Box, type Rect } from "./island-place";`.
  Séance, juste après l'effet `// T9 (M5) : pendant la présentation, aucun panneau…` (`:520-523`) :
```ts
  // OH14 (DA-3, DA-6) : séance du temps, une par fenêtre de l'application ; elle survit aux pages, aux onglets et à la
  // présentation. La fenêtre n'est pas un panneau (`Panel`) : un panneau ouvert ou la présentation ne la ferment pas.
  let chimePort: ChimePort | null | undefined;
  const time = createTimeSession({
    now: () => performance.now(),
    wallClock: () => new Date(),
    schedule: (ms, fn) => {
      const id = setTimeout(fn, ms);
      return () => clearTimeout(id);
    },
    chime: () => (chimePort === undefined ? (chimePort = webChime(props.stages.ownerDocument.defaultView ?? window)) : chimePort),
    // #26 : jamais `nextOrAdd` (aucune page ajoutée) ; en présentation, la page suivante ajustée ; en annotation, rien.
    nextPage: () => {
      if (annotating()) return;
      if (presenter.active()) presenter.swipe("next");
      else void ws.active().board.engine.nextPage();
    },
  });
  const [timeTab, setTimeTab] = createSignal<TimeTab | null>(null);
  onCleanup(time.onChange(() => setTimeTab(time.tab())));
  const [timeArea, setTimeArea] = createSignal<Box>({ w: 0, h: 0 });
  const [timeRect, setTimeRect] = createSignal<WindowRect | null>(null);
  const timeLimits = (): WindowLimits => ({ min: TIME_WINDOW_MIN, area: timeArea() });
  /** #9 : coin haut droit de la case, sous les îlots (`popTop`). */
  const timeHome = (): WindowRect => fitWindow(startRect(timeArea(), popTop(), TIME_WINDOW_SIZE), timeLimits());
  const timeShown = (): WindowRect => timeRect() ?? timeHome();
  /** #5 : ouvre sur l'onglet, ou montre l'onglet et donne le focus, sans rien remettre à zéro ; rien en annotation. */
  const openTime = (tab: TimeTab): void => {
    if (annotating()) return;
    time.open(tab);
    queueMicrotask(() => props.stages.ownerDocument.querySelector<HTMLElement>("[data-time-window]")?.focus({ preventScroll: true }));
  };
  let timeHost: HTMLDivElement | undefined;
  /** #9 : la case mesurée au montage et à chaque changement de taille ; une fenêtre déplacée est rebornée. */
  const measureTime = (): void => {
    if (timeHost === undefined) return;
    setTimeArea({ w: Math.round(timeHost.clientWidth), h: Math.round(timeHost.clientHeight) });
    const r = timeRect();
    if (r !== null) setTimeRect(fitWindow(r, timeLimits()));
  };
```
  Hôte local : dans l'objet passé à `createLocalToolbarHost`, après l'entrée `instrument: (kind) => { … },` ajouter
  `timeWindow: openTime,`.
  Mesure : après `onMount(() => onCleanup(watchStageFocus(props.stages)));` ajouter
```ts
  onMount(() => {
    measureTime();
    const win = props.stages.ownerDocument.defaultView;
    win?.addEventListener("resize", measureTime);
    const ro = typeof ResizeObserver === "function" && timeHost !== undefined ? new ResizeObserver(measureTime) : null;
    if (ro !== null && timeHost !== undefined) ro.observe(timeHost);
    onCleanup(() => {
      win?.removeEventListener("resize", measureTime);
      ro?.disconnect();
    });
  });
```
  Montage : juste après `<Show when={presenting()}> <PresentLayer … /> </Show>` (`:926-928`) :
```tsx
      {/* OH14 (DA-6) : fenêtre du temps, après la petite barre (Tab y entre en présentation) ; cachée en annotation, le temps continue. */}
      <div ref={timeHost} class="rb-time-host" data-time-host>
        <Show when={timeTab() !== null && !annotating()}>
          <TimeWindow session={time} stages={props.stages} rect={timeShown} limits={timeLimits} home={timeHome} place={(r) => setTimeRect(r)} />
        </Show>
      </div>
```
  `popTop` est déclaré plus bas (`:821`) : `timeHome` ne le lit qu'à l'affichage, après sa déclaration (aucune erreur de
  typage, une fonction fléchée n'est pas évaluée à sa création).

- [ ] **7. Lancer `App.test.tsx`, voir vert** (cas OH14 et anciens).

- [ ] **8. Tests de la feuille de style (rouges).** Ajouter à `apps/web/src/ui/rb-css.test.ts`, dans le `describe` :
```ts
  it("OH14 (#10) : en présentation, seuls les onglets de la fenêtre du temps restent montrés", () => {
    expect(CSS).toContain('.rb-layout[data-mode="present"] [role="tablist"]:not([data-time-tabs])');
    expect(CSS).not.toMatch(/\.rb-layout\[data-mode="present"\] \[role="tablist"\],/);
  });
  it("OH14 (#10) : fenêtre du temps sous les îlots au tableau (1), au-dessus de la petite barre en présentation (33)", () => {
    expect(rule(".rb-time-host")).toContain("z-index: 1;");
    expect(rule('.rb-layout[data-mode="present"] .rb-time-host')).toContain("z-index: 33;");
  });
  it("OH14 (#33, G5) : cibles de la fenêtre par --rb-btn-m, jamais 48px en dur ; surfaces glissées sans geste du navigateur", () => {
    for (const sel of [".rb-tool-window-grip, .rb-tool-window-corner", ".rb-time-tab", ".rb-time-btn", ".rb-time-end", ".rb-time-icon", ".rb-tool-window-head [data-window-close]"]) {
      expect(rule(sel), sel).toContain("var(--rb-btn-m)");
      expect(rule(sel), sel).not.toContain("48px");
    }
    expect(rule(".rb-tool-window-head")).toContain("touch-action: none;");
    expect(rule(".rb-time-dial")).toContain("touch-action: none;");
    expect(rule(".rb-tool-window")).toContain("user-select: none;");
    expect(rule(".rb-tool-window")).toContain("-webkit-touch-callout: none;");
  });
  it("OH14 (#25) : clignotement d'une fois par seconde ; fixe si le mouvement réduit est demandé", () => {
    expect(rule('.rb-tool-window[data-blink="1"]')).toContain("animation: rb-time-blink 1s steps(1, end) infinite;");
    expect(CSS).toMatch(/@media \(prefers-reduced-motion: reduce\) \{ \.rb-tool-window\[data-blink="1"\] \{ animation: none;/);
  });
```
  Lancer `rb-css.test.ts` : les quatre cas OH14 rouges.

- [ ] **9. Styles** (`apps/web/src/ui/rb.css`). Ligne `:746`, remplacer
  `.rb-layout[data-mode="present"] [role="tablist"],` par
  `.rb-layout[data-mode="present"] [role="tablist"]:not([data-time-tabs]),`. Puis, après la ligne
  `.rb-present-bar button { min-inline-size: var(--rb-btn-m); min-block-size: var(--rb-btn-m); }` (`:755`), ajouter :
```css
/* OH14 (DA-1, DA-6, #8 à #11, #25, #33) : fenêtre d'outil et fenêtre du temps. Hôte sur la case de la scène : sous les
   îlots au tableau (z 1 contre 2), au-dessus de la couche de balayage (30), de la bande (31) et de la petite barre (32) en
   présentation (z 33). Îlot de la boîte : fond blanc, filet gris, rayon 12, ombre modale. */
.rb-time-host { grid-area: stage; position: relative; z-index: 1; min-inline-size: 0; min-block-size: 0; pointer-events: none; }
.rb-layout[data-mode="present"] .rb-time-host { z-index: 33; }
.rb-tool-window { position: absolute; display: flex; flex-direction: column; box-sizing: border-box; pointer-events: auto; background: var(--rf-white); border: 1px solid var(--rf-gray-300); border-radius: 12px; box-shadow: var(--rf-shadow-modal); user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; overflow: hidden; outline: none; }
.rb-tool-window:focus-within { box-shadow: 0 0 0 2px var(--rf-violet-600), var(--rf-shadow-modal); }
.rb-tool-window-head { display: flex; align-items: center; gap: 4px; padding: 4px; touch-action: none; cursor: grab; }
.rb-tool-window-drag { flex: 1; align-self: stretch; }
.rb-tool-window-grip, .rb-tool-window-corner { display: grid; place-items: center; inline-size: var(--rb-btn-m); block-size: var(--rb-btn-m); padding: 0; border: 0; border-radius: 8px; background: transparent; color: var(--rf-gray-800); cursor: grab; touch-action: none; }
.rb-tool-window-head [data-window-close] { display: grid; place-items: center; inline-size: var(--rb-btn-m); block-size: var(--rb-btn-m); padding: 0; border: 0; border-radius: 8px; background: transparent; color: var(--rf-gray-800); cursor: pointer; }
.rb-tool-window-body { flex: 1; min-block-size: 0; display: flex; flex-direction: column; overflow: hidden; }
.rb-tool-window-corner { position: absolute; right: 0; bottom: 0; cursor: nwse-resize; }
.rb-tool-window :is(button, label):focus-visible { outline: 2px solid var(--rf-violet-600); outline-offset: 2px; }
.rb-tool-window[data-blink="1"] { animation: rb-time-blink 1s steps(1, end) infinite; }
@keyframes rb-time-blink { 0% { background: var(--rf-violet-100); box-shadow: 0 0 0 3px var(--rf-violet-600), var(--rf-shadow-modal); } 50% { background: var(--rf-white); box-shadow: var(--rf-shadow-modal); } }
@media (prefers-reduced-motion: reduce) { .rb-tool-window[data-blink="1"] { animation: none; background: var(--rf-violet-100); box-shadow: 0 0 0 3px var(--rf-violet-600), var(--rf-shadow-modal); } }
.rb-time { flex: 1; min-block-size: 0; display: flex; flex-direction: column; gap: 8px; padding: 0 16px 16px; }
.rb-time-tabs { display: flex; gap: 8px; }
.rb-time-tab { flex: 1; min-block-size: var(--rb-btn-m); padding: 0 8px; border: 0; border-radius: 8px; background: transparent; color: var(--rf-gray-800); font: inherit; font-size: 16px; font-variant-numeric: tabular-nums; cursor: pointer; touch-action: manipulation; }
.rb-time-tab:not([aria-selected="true"]):hover { background: var(--rf-gray-50); }
.rb-time-tab[aria-selected="true"] { background: var(--rf-violet-100); color: var(--rf-violet-700); }
.rb-time-pane { flex: 1; min-block-size: 0; display: flex; flex-direction: column; align-items: stretch; gap: 8px; }
.rb-time-row { display: flex; align-items: center; gap: 8px; }
.rb-time-digits { flex: 1; margin: 0; text-align: center; font-weight: 600; line-height: 1; font-variant-numeric: tabular-nums; color: var(--rf-navy-500); white-space: nowrap; }
.rb-time-digits[data-ended="1"] { color: var(--rf-violet-700); }
.rb-time-presets, .rb-time-actions { display: flex; gap: 8px; }
.rb-time-btn { flex: 1; display: inline-flex; align-items: center; justify-content: flex-start; gap: 8px; min-block-size: var(--rb-btn-m); min-inline-size: var(--rb-btn-m); padding: 0 12px; border: 1px solid var(--rf-gray-300); border-radius: 8px; background: var(--rf-white); color: var(--rf-navy-500); font: inherit; font-size: 16px; cursor: pointer; touch-action: manipulation; }
/* Netteté § 10 : l'icône d'un bouton à texte reste à 13 points de son bord (filet 1 + marge 12), jamais centrée avec un
   texte de largeur fractionnaire (essai S5 sur `rotate-ccw`) ; un bouton sans icône centre son texte. */
.rb-time-btn:not(:has(svg)) { justify-content: center; }
.rb-time-btn:disabled { opacity: 0.4; cursor: default; }
.rb-time-main { border-color: var(--rf-violet-600); background: var(--rf-violet-600); color: var(--rf-white); font-weight: 600; }
.rb-time-icon { display: grid; place-items: center; min-inline-size: var(--rb-btn-m); min-block-size: var(--rb-btn-m); padding: 0; border: 1px solid var(--rf-gray-300); border-radius: 8px; background: var(--rf-white); color: var(--rf-navy-500); cursor: pointer; touch-action: manipulation; }
.rb-time-icon:disabled { opacity: 0.4; cursor: default; }
.rb-time-status { margin: 0; min-block-size: 24px; text-align: center; font-weight: 600; color: var(--rf-violet-700); }
.rb-time-ends { display: grid; margin: 0; padding: 0; border: 0; }
.rb-time-ends legend { padding: 0; font-size: 14px; color: var(--rf-text-muted-aa); }
.rb-time-end { display: flex; align-items: center; gap: 12px; min-block-size: var(--rb-btn-m); font-size: 16px; color: var(--rf-gray-800); cursor: pointer; touch-action: manipulation; }
.rb-time-end input { inline-size: calc(var(--rb-btn-m) / 2); block-size: calc(var(--rb-btn-m) / 2); margin: 0; accent-color: var(--rf-violet-600); }
.rb-time-laps { flex: 1; min-block-size: 0; overflow-y: auto; margin: 0; padding: 0; list-style: none; font-variant-numeric: tabular-nums; color: var(--rf-gray-800); }
.rb-time-laps li { min-block-size: 32px; display: flex; align-items: center; border-block-end: 1px solid var(--rf-gray-300); }
.rb-time-dial { display: block; align-self: center; touch-action: none; }
.rb-time-dial-face { fill: var(--rf-white); stroke: var(--rf-gray-300); stroke-width: 2; }
.rb-time-dial-num { font-size: 20px; font-weight: 600; fill: var(--rf-navy-500); }
.rb-time-hand { stroke: var(--rf-navy-500); stroke-linecap: round; }
.rb-time-hand-hour { stroke-width: 6; }
.rb-time-hand-minute { stroke-width: 4; }
.rb-time-hand-second { stroke: var(--rf-violet-600); stroke-width: 2; }
.rb-time-dial-pin { fill: var(--rf-navy-500); }
```
  Le cas existant « toute var(--…) de rb.css est définie » doit rester vert : chaque variable ci-dessus existe déjà dans
  `rb.css` (vérifier par `grep -c -- "--rf-text-muted-aa:" apps/web/src/ui/rb.css` ≥ 1, de même pour `--rf-gray-50`,
  `--rf-violet-100`, `--rf-violet-700`, `--rf-shadow-modal`). Une variable absente se remplace par la plus proche de la
  charte, jamais par une couleur en dur, et s'écrit au rapport.

- [ ] **10. Lancer les trois preuves** de la section (fichiers ciblés, suite complète par `suite-vm`, typage).

- [ ] **11. Commit.** `git -C <worktree> add` un par un : `apps/web/src/ui/TimeWindow.tsx`,
  `apps/web/src/ui/TimeWindow.test.tsx`, `apps/web/src/ui/App.tsx`, `apps/web/src/ui/App.test.tsx`, `apps/web/src/ui/rb.css`,
  `apps/web/src/ui/rb-css.test.ts` ; commit de G11, message
  `feat(ui): time window with timer, stopwatch and clock, mounted outside panels (OH14 DA-6)`.

---

### Tâche T7 — Essai navigateur, Aide et essais de plateforme
<a id="tache-t7"></a>

**Objectif.** (1) La section « Minuteur, chronomètre et horloge » de l'Aide (`TIME_GESTURES`, quatorze gestes, doigt puis
clavier). (2) L'essai `scripts/essais/oh14-le-temps-navigateur.mjs` qui joue S1 à S5 dans Chromium, au doigt (`touch` par le
protocole) puis au clavier, avec l'horloge du navigateur installée, et écrit huit captures 2x ; sa ligne dans le bloc
`--e2e` de `verifier.sh` et sa garde. (3) L'essai OH12 rendu robuste aux vignettes de plus (#37). (4) La fiche des essais du
PC et du Mac (#38).

**Fichiers.** Créer `scripts/essais/oh14-le-temps-navigateur.mjs`, `docs/essais/le-temps-mac-pc.md`,
`docs/design/captures/outils-de-classe/le-temps/` (huit PNG). Modifier `apps/web/src/ui/shortcuts.ts:148-161` (après
`INSTRUMENT_GESTURES`), `apps/web/src/ui/shortcuts.test.ts:144-155`, `apps/web/src/ui/HelpPanel.tsx:2`, `:71`,
`apps/web/src/ui/HelpPanel.test.tsx:7`, `:25`, `scripts/essais/oh12-outils-classe-navigateur.mjs:86`,
`scripts/verifier.sh:215`, `scripts/tests/verifier-e2e.test.sh:96`.

**Interfaces.**
- Consomme : T6 (sélecteurs de la fenêtre, listés dans sa section ; `TIME_LABEL`) ; T4 (vignettes
  `[data-class-tool="timer|stopwatch|clock"]`).
- Produit :
```ts
// apps/web/src/ui/shortcuts.ts
export const TIME_GESTURES: readonly GridGesture[];   // 14 lignes, ids préfixés « time- »
// HelpPanel : <GestureSection title="Minuteur, chronomètre et horloge" rows={TIME_GESTURES} attrs={{ "data-group": "Le temps" }} />
```
  Essai : dernière ligne `oh14-le-temps : OK` (ou `oh14-le-temps : ÉCHEC`), code 0 / 1 / 2 comme les autres essais ;
  `--dist <build>`, `--captures <dossier>`.
- Réutilise : `apps/web/src/ui/shortcuts.ts:148` ; `apps/web/src/ui/HelpPanel.tsx:10`, `:71` — `export const
  TIME_GESTURES: readonly GridGesture[]` (même forme qu'`INSTRUMENT_GESTURES`) ; `<GestureSection title="Minuteur,
  chronomètre et horloge" rows={TIME_GESTURES} attrs={{ "data-group": "Le temps" }} />`.
- Réutilise : `scripts/essais/gestes.mjs:13` (`newPage`), `:46` (`touchDrag`), `:97` (`tapAt`), `:146` (`saved`), `:35`
  (`attr`), `:36` (`waitAttr`) ; `scripts/essais/commun.mjs:165` (`item`), `:186` (`clickItem`), `:194` (`pageTo`), `:221`
  (`stageBox`), `frames`, `serve`, `loadPlaywright`, `Echec` ; `scripts/essais/nettete.mjs:6` (`pixelsOf`), `:35` (`edgeRow`)
  — importés, jamais copiés (`readState` est lu par `saved`, `islandBoxes` n'est pas utile ici : l'écrire en `écart`).

**Test et commande bornée.**
1. Aide : `cd <worktree> && pnpm --filter @roomboard/web exec vitest run src/ui/shortcuts.test.ts src/ui/HelpPanel.test.tsx src/vocabulaire.test.ts --reporter=verbose 2>&1 | grep -E "OH14|Test Files|Tests |FAIL" | tail -10`
   → `Test Files  3 passed`, noms `OH14 (#30) : table des gestes du temps…` et `OH14 (#30) : section « Minuteur,
   chronomètre et horloge »…` présents, aucune ligne `FAIL `.
2. Garde : `cd <worktree> && bash scripts/tests/verifier-e2e.test.sh 2>&1 | tail -3` → `verifier-e2e.test.sh : OK`.
3. Construire (modules Wasm d'abord, G13) :
   `cd <worktree> && node ~/.claude/scripts/vm/suite-vm.cjs -- bash -c 'pnpm --filter @roomboard/web build && pnpm --filter @roomboard/cli build' 2>&1 | tail -8`
   → aucune ligne `error`.
4. Essai avec captures :
   `cd <worktree> && node ~/.claude/scripts/vm/suite-vm.cjs -- timeout 900 node scripts/essais/oh14-le-temps-navigateur.mjs --captures docs/design/captures/outils-de-classe/le-temps 2>&1 | tail -80`
   → dernière ligne `oh14-le-temps : OK`, ≥ 60 lignes `ok —` (`… | grep -c "^ok —"`), aucune `échec —`, huit fichiers
   `planche.png`, `minuteur.png`, `fin.png`, `chronometre.png`, `horloge-aiguilles.png`, `horloge-exercice.png`,
   `presentation.png`, `aide.png`. Puis la même commande sans `--captures` (forme de `verifier.sh`) : même dernière ligne.
5. Garder verts (essais de la zone touchée, carte d'impact 3.9) :
   `cd <worktree> && node ~/.claude/scripts/vm/suite-vm.cjs -- bash -c 'for e in oh12-outils-classe instruments design-l2 c1-profils; do timeout 900 node scripts/essais/$e-navigateur.mjs 2>&1 | tail -1; done; node scripts/essais/cli-essai.mjs 2>&1 | tail -1; bash scripts/tests/controle-hors-ligne.test.sh 2>&1 | tail -1' 2>&1 | tail -8`
   → `oh12-outils-classe : OK`, les trois autres lignes finales `… : OK` de leur essai, `CLI : OK`, et la ligne de réussite de
   `controle-hors-ligne.test.sh`.

**Preuve visuelle.** Lectures d'abord (lignes `lu —` de l'essai, à recopier au rapport) : `vignettes de Classe=laser,
ephemeral-pen,present,timer,stopwatch,clock`, `cibles de moins de 48=[]`, `1,5 s après Démarrer=01:59` (ou `01:58`),
`fenêtre=… → …` (x moins 200), `taille=416x560 → 536x680, police … → …`, `éléments relus par la CLI=0`,
`oscillateurs démarrés=3`, `tours=Tour 2 · … | Tour 1 · …`, `heure au hasard=…`, `lignes de la section=14`, rangées de gris
des deux icônes (aucun gris intermédiaire). Puis décrire les huit captures au rapport (planche : six vignettes sur deux
rangées ; minuteur : chiffres, durées, cases ; fin : « 00:00 », « Temps écoulé », fond violet ; chronomètre : deux tours ;
horloge : cadran, puis exercice « 3:15 » ; présentation : fenêtre au-dessus de la page ; Aide : la section du temps).

**Contraintes (recopiées).**
- G1 TDD : les tests de l'Aide et la garde de `verifier-e2e.test.sh` d'abord, vus rouges ; l'essai se joue d'abord contre
  l'application construite et chaque `check` lu.
- G2 Aucune attente réelle pour faire passer le temps : `page.clock.install()` puis `page.clock.fastForward(ms)` ;
  `page.clock.setFixedTime` pour l'heure de S4. Repli consigné (H2-10) seulement si l'horloge installée bloque la scène :
  le dire au rapport, sans relever aucun délai.
- G3 L'essai prouve que le temps se lit sur l'horloge : il avance l'horloge du navigateur, jamais le code de l'application.
- G4 S1 enregistre et relit le fichier par la CLI : aucun élément, rien du minuteur.
- G5 Gestes au doigt par `touchDrag` et `tapAt` (CDP), cibles ≥ 48 px mesurées ; aucun glisser HTML5.
- G6 Aucun terme technique à l'écran (l'Aide comprise) ; `vocabulaire.test.ts` vert.
- G7 Aucune ligne de `SHORTCUTS` : `TIME_GESTURES` seulement, touches valables fenêtre choisie.
- G9 Aucun seuil relevé, aucun test désactivé ni sauté ; seule donnée qui bouge : `HelpPanel.test.tsx:25` (groupe
  « Le temps » ajouté après « Instruments »).
- G10 Essais existants gardés verts sans réécriture de fond : seul `oh12-outils-classe-navigateur.mjs:86` change (#37).
- G11 Git (forme de l'en-tête) : ajout fichier par fichier (chaque PNG nommé), auteur `jejeasterix`, message en anglais,
  `Co-Authored-By`.
- G12 Commandes bornées ci-dessus, lourdes par `suite-vm.cjs` ; jamais `scripts/verifier.sh` (l'orchestrateur le joue à la
  fin, `--e2e` compris).
- G13 Modules Wasm copiés ou construits avant le build (commande de l'en-tête, recopiée) :
  `cp -r /home/adminjd/projets/roomboard-wt/oh14-le-temps/apps/web/src/wasm /home/adminjd/projets/roomboard-wt/oh14-le-temps/apps/web/src/wasm-formats <worktree>/apps/web/src/`.
- G14 Rapport : une ligne `Réutilisation : …` par ligne `Réutilise :`.
- G15 Aucun fichier d'un autre chantier ; aucun autre essai modifié.

**Interdits.** Copier une fonction de `gestes.mjs`, `commun.mjs` ou `nettete.mjs` ; une option de capture dans
`verifier.sh` ; `page.waitForTimeout` pour faire passer le temps du minuteur ; toucher le code de l'application (un écart
de l'application s'écrit au rapport avec la ligne `échec —` lue, il ne se corrige pas ici).

**Terminé quand.** Les cinq preuves passent, les huit captures existent et sont décrites, un commit.

**Étapes.**

- [ ] **1. Tests de l'Aide (rouges).** `apps/web/src/ui/shortcuts.test.ts` : ajouter `TIME_GESTURES` à l'import de
  `./shortcuts`, puis après le cas OH45 `:144-154` :
```ts
  it("OH14 (#30) : table des gestes du temps : chaque geste a son doigt et sa touche, aucune touche globale", () => {
    expect(TIME_GESTURES.map((g) => g.label)).toEqual(["Ouvrir", "Choisir la fenêtre", "Durée", "Démarrer", "Pause ou reprise", "Remettre à zéro", "Tour", "Avancer ou reculer l'horloge", "Heure au hasard", "Fin du minuteur", "Déplacer la fenêtre", "Agrandir la fenêtre", "Rendre la main à la page", "Fermer"]);
    expect(new Set(TIME_GESTURES.map((g) => g.id)).size).toBe(TIME_GESTURES.length);
    for (const g of TIME_GESTURES) {
      expect(g.touch.length, g.id).toBeGreaterThan(0);
      expect(g.keys.length, g.id).toBeGreaterThan(0);
    }
    const instrumentIds = new Set(INSTRUMENT_GESTURES.map((g) => g.id));
    expect(TIME_GESTURES.some((g) => instrumentIds.has(g.id))).toBe(false);
    expect(SHORTCUTS.some((s) => /minuteur|chronom|horloge/i.test(s.label))).toBe(false);
  });
```
  `apps/web/src/ui/HelpPanel.test.tsx` : `import { INSTRUMENT_GESTURES, SHORTCUTS, TIME_GESTURES } from "./shortcuts";` ;
  ligne `:25` (donnée) `expect(groups).toEqual([...new Set(SHORTCUTS.map((s) => s.group)), "Instruments", "Le temps"]);` avec
  le commentaire `// OH45 (#31), OH14 (#30) : les sections de gestes suivent les groupes de la table.` ; puis le cas :
```tsx
  it("OH14 (#30) : section « Minuteur, chronomètre et horloge » : une ligne par geste, doigt puis clavier", () => {
    render(() => <HelpPanel close={() => undefined} />);
    const group = document.querySelector("[data-group='Le temps']")!;
    expect(group.querySelector("h3")!.textContent).toBe("Minuteur, chronomètre et horloge");
    expect(group.querySelectorAll("[data-gesture-id]")).toHaveLength(TIME_GESTURES.length);
    const lap = group.querySelector("[data-gesture-id='time-lap']")!;
    expect(lap.textContent).toContain("Tour");
    expect(lap.querySelector("kbd")!.textContent).toBe("T");
    expect(group.querySelector("[data-gesture-id='time-leave'] kbd")!.textContent).toBe("Échap");
  });
```
  Lancer la preuve 1 : rouge (`TIME_GESTURES` absent).

- [ ] **2. Table et section.** `apps/web/src/ui/shortcuts.ts`, après `INSTRUMENT_GESTURES` :
```ts
/** OH14 (#30) : gestes de la fenêtre du temps, doigt puis clavier ; même forme que `INSTRUMENT_GESTURES`. Hors de
 *  `SHORTCUTS` : ces touches n'agissent que fenêtre choisie (doublons voulus avec les touches de la page). */
export const TIME_GESTURES: readonly GridGesture[] = Object.freeze([
  { id: "time-open", label: "Ouvrir", touch: "Outils de classe : Minuteur, Chronomètre ou Horloge", keys: "Ctrl+Maj+O, flèches, Entrée" },
  { id: "time-choose", label: "Choisir la fenêtre", touch: "Toucher la fenêtre", keys: "Ctrl+Maj+O puis Entrée sur son outil ; en présentation : Tab" },
  { id: "time-duration", label: "Durée", touch: "« 1 min » à « 10 min », « + » et « − »", keys: "Chiffres (minutes), + −, Retour arrière" },
  { id: "time-start", label: "Démarrer", touch: "« Démarrer »", keys: "Entrée" },
  { id: "time-pause", label: "Pause ou reprise", touch: "« Pause », « Reprendre »", keys: "Espace" },
  { id: "time-reset", label: "Remettre à zéro", touch: "« Remettre à zéro »", keys: "R" },
  { id: "time-lap", label: "Tour", touch: "« Tour » du chronomètre", keys: "T" },
  { id: "time-clock-step", label: "Avancer ou reculer l'horloge", touch: "Tirer une aiguille", keys: "→ ↑ : 5 min de plus ; ← ↓ : 5 min de moins" },
  { id: "time-clock-random", label: "Heure au hasard", touch: "« Heure au hasard »", keys: "H" },
  { id: "time-ends", label: "Fin du minuteur", touch: "Cocher Son, Clignoter, Passer à la page suivante", keys: "Tab, Espace" },
  { id: "time-move", label: "Déplacer la fenêtre", touch: "Glisser la rangée du haut", keys: "Flèches sur la poignée, Maj : plus loin ; Début : à sa place" },
  { id: "time-resize", label: "Agrandir la fenêtre", touch: "Glisser le coin du bas", keys: "Flèches sur le coin" },
  { id: "time-leave", label: "Rendre la main à la page", touch: "Toucher la page", keys: "Échap" },
  { id: "time-close", label: "Fermer", touch: "« Fermer »", keys: "Tab jusqu'à « Fermer », Entrée" },
]);
```
  `apps/web/src/ui/HelpPanel.tsx` : `TIME_GESTURES` ajouté à l'import de `./shortcuts` (`:2`) ; après la ligne
  `<GestureSection title="Instruments" … />` (`:71`) :
```tsx
      <GestureSection title="Minuteur, chronomètre et horloge" rows={TIME_GESTURES} attrs={{ "data-group": "Le temps" }} />
```
  Lancer la preuve 1 : verte.

- [ ] **3. Garde `--e2e` (rouge).** `scripts/tests/verifier-e2e.test.sh`, après la ligne OH45 (`:96`) :
```sh
# OH14 (le temps) : ligne à part, comme OH12 et OH45.
grep -q "scripts/essais/oh14-le-temps-navigateur.mjs" scripts/verifier.sh || ko "oh14-le-temps-navigateur absent de verifier.sh"
```
  Lancer la preuve 2 : rouge (`oh14-le-temps-navigateur absent de verifier.sh`).

- [ ] **4. Ligne `--e2e`.** `scripts/verifier.sh`, dans le bloc `if [ "$E2E" = 1 ]`, juste après
  `node scripts/essais/instruments-navigateur.mjs` (`:215`) :
```sh
  node scripts/essais/oh14-le-temps-navigateur.mjs
  echo "OH14 le temps : OK"
```
  Lancer la preuve 2 : `verifier-e2e.test.sh : OK`.

- [ ] **5. Essai OH12 rendu robuste (#37).** `scripts/essais/oh12-outils-classe-navigateur.mjs:86`, remplacer
  `check((await tiles.count()) === 3, "S1 : trois vignettes");` par
```js
    const firstThree = await tiles.evaluateAll((els) => els.slice(0, 3).map((e) => e.getAttribute("data-class-tool")));
    check(firstThree.join(",") === "laser,ephemeral-pen,present", "S1 : trois premières vignettes, dans l'ordre : laser, stylo éphémère, Présenter");
```
  Chercher d'autres comptes en dur de vignettes dans ce fichier (`grep -n "count()) === 3\|toHaveLength(3)" scripts/essais/oh12-outils-classe-navigateur.mjs`) :
  s'il y en a, les écrire au rapport sans les changer (G10).

- [ ] **6. Écrire `scripts/essais/oh14-le-temps-navigateur.mjs`.**
```js
#!/usr/bin/env node
// OH14 : le temps (cadrage docs/plans/oh14-le-temps-cadrage.md, § 6, S1 à S5). Application construite servie en local,
// Chromium sans tête, 1 280 × 900, `deviceScaleFactor` 2, document de 3 pages ; au doigt (CDP touch) d'abord, au clavier
// ensuite. Horloge du navigateur installée (`page.clock.install`, temps avancé par `fastForward`) ; heure fixée pour S4
// (`page.clock.setFixedTime`). Son prouvé par un espion sur `OscillatorNode.prototype.start`. Éléments relus par
// `roomboard state` (gestes.mjs, `saved`). `--captures <dossier>` : captures 2x.
// Code de sortie : 0 réussi, 1 échec, 2 outil absent.
// Usage : node scripts/essais/oh14-le-temps-navigateur.mjs [--dist <build>] [--captures <dossier>]
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { clickItem, Echec, frames, item, loadPlaywright, pageTo, serve, stageBox } from "./commun.mjs";
import { attr, newPage, saved, tapAt, touchDrag, waitAttr } from "./gestes.mjs";
import { edgeRow, pixelsOf } from "./nettete.mjs";

const argv = process.argv.slice(2);
const flag = (name) => { const i = argv.indexOf(name); return i < 0 ? undefined : argv[i + 1]; };
const dist = flag("--dist");
const captures = flag("--captures");
const pw = await loadPlaywright();
if (!pw) { console.error("Playwright absent (cache npx)"); process.exit(2); }
if (captures) mkdirSync(captures, { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), "oh14-"));
const server = await serve(dist ? { dist } : {});
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await pw.chromium.launch({ args: ["--no-sandbox", "--disable-lcd-text", "--force-color-profile=srgb"] });
let failed = false;

const WIN = "[data-time-window]";
const DIGITS = `${WIN} [data-time-digits]`;
const CLOCK = `${WIN} [data-time-clock-digits]`;
const check = (cond, msg) => { if (!cond) throw new Echec(`échec — ${msg}`); console.log(`ok — ${msg}`); };
const lire = (label, v) => console.log(`lu — ${label}=${v}`);
const center = async (page, sel) => {
  const b = await page.locator(sel).first().boundingBox();
  if (!b) throw new Echec(`échec — ${sel} absent`);
  return [b.x + b.width / 2, b.y + b.height / 2];
};
const tap = async (page, sel) => tapAt(page, ...(await center(page, sel)));
/** `touchDrag` (gestes.mjs) prend des points de la scène : conversion depuis la page. */
const dragPage = async (s, from, to, opts = {}) => {
  const b = await stageBox(s.page);
  await touchDrag(s.page, s.cdp, [from[0] - b.x, from[1] - b.y], [to[0] - b.x, to[1] - b.y], opts);
};
const text = async (page, sel) => ((await page.textContent(sel)) ?? "").trim();
const digits = (page) => text(page, DIGITS);
const secondsOf = (t) => { const [m, s] = t.split(":").map(Number); return m * 60 + s; };
const mmss = (n) => `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;
/** Le temps du navigateur avance aussi de lui-même entre deux gestes : la valeur lue vaut l'attendue ou une seconde de moins. */
const near = (t, expected) => { const s = secondsOf(t); const e = secondsOf(expected); return s === e || s === e - 1; };
const inWindow = (page) => page.evaluate(() => document.activeElement?.closest("[data-time-window]") != null);
const focusIs = (page, sel) => page.evaluate((q) => document.activeElement?.matches(q) === true, sel);
const pageNo = (page) => attr(page, "data-page");
const waitPage = (page, prefix) => page.waitForFunction((v) => document.querySelector("#stage")?.getAttribute("data-page")?.startsWith(v), prefix, { timeout: 15000 });
const mode = (page) => page.getAttribute(".rb-layout", "data-mode");
const blink = (page) => page.getAttribute(WIN, "data-blink");
/** Avance l'horloge installée du navigateur (minuteurs échus joués une fois), puis deux images. */
const forward = async (page, ms) => { await page.clock.fastForward(ms); await frames(page); };
const shot = async (page, sel, name) => {
  if (!captures) return;
  await page.locator(sel).first().screenshot({ path: join(captures, `${name}.png`), animations: "disabled", caret: "hide" });
  console.log(`capture : ${join(captures, `${name}.png`)}`);
};
const shotPage = async (page, name) => {
  if (!captures) return;
  await page.screenshot({ path: join(captures, `${name}.png`), animations: "disabled", caret: "hide" });
  console.log(`capture : ${join(captures, `${name}.png`)}`);
};
const openTool = async (page, id) => {
  await tap(page, item("class-tools"));
  await tap(page, `[data-class-tool="${id}"]`);
  await page.waitForSelector(WIN);
  await frames(page);
};
/** Netteté § 10 : rangée du milieu d'une icône, fond et encre lus à l'écran. */
async function sharp(page, sel, label, rowAt = 0.5) {
  const loc = page.locator(`${sel} svg.rb-icon`).first();
  await loc.scrollIntoViewIfNeeded();
  const b = await loc.boundingBox();
  const x = Math.floor(b.x);
  const y = Math.floor(b.y);
  const clip = { x, y, width: Math.ceil(b.x + b.width) - x, height: Math.ceil(b.y + b.height) - y };
  const px = await pixelsOf(page, clip);
  const ink = await loc.evaluate((e) => getComputedStyle(e).color.match(/\d+/g).slice(0, 3).map(Number));
  const bg = [px.data[0], px.data[1], px.data[2]];
  const r = edgeRow(px, Math.floor(px.height * rowAt), 0, px.width, bg, ink, 2);
  lire(`${label} (rangée, gris 2x)`, r.gray.join(" "));
  check(r.intermediate === 0, `${label} : bords en pixels pleins (0 pixel intermédiaire, ${r.runs.length} traits)`);
}

async function scenario(name, run, { fixed = null } = {}) {
  const s = await newPage(browser, base, { scale: 2 });
  try {
    await s.page.addInitScript(() => {
      window.__oscillators = 0;
      if (typeof OscillatorNode !== "function") return;
      const start = OscillatorNode.prototype.start;
      OscillatorNode.prototype.start = function (...a) {
        window.__oscillators += 1;
        return start.apply(this, a);
      };
    });
    if (fixed !== null) await s.page.clock.setFixedTime(fixed);
    else await s.page.clock.install();
    await s.page.reload();
    await s.page.waitForSelector('#stage[data-ready="1"]', { timeout: 30000 });
    await frames(s.page);
    for (let i = 0; i < 2; i++) {
      await s.page.keyboard.press("Control+m");
      await frames(s.page);
    }
    await pageTo(s.page, 1);
    check((await pageNo(s.page)).startsWith("1/3"), `${name} : document de 3 pages, page 1`);
    await run(s);
    check(s.errors.length === 0, `${name} : aucune erreur dans la page${s.errors.length ? ` (${s.errors.join(" | ")})` : ""}`);
  } finally {
    await s.ctx.close();
  }
}
/** Rejoue un scénario une fois s'il échoue (délai du navigateur), sans rien relever. */
async function once(name, run, opts) {
  try {
    await scenario(name, run, opts);
  } catch (e) {
    if (!(e instanceof Echec)) throw e;
    console.log(`rejeu — ${name} : ${e.message}`);
    await scenario(name, run, opts);
  }
}

try {
  await once("S1", async (s) => {
    const { page } = s;
    await tap(page, item("class-tools"));
    const ids = await page.locator("[data-class-tool]").evaluateAll((els) => els.map((e) => e.getAttribute("data-class-tool")));
    lire("vignettes de Classe", ids.join(","));
    check(ids.join(",") === "laser,ephemeral-pen,present,timer,stopwatch,clock", "S1 : six vignettes dans « Classe », le temps après Présenter");
    await shot(page, "[data-class-tools]", "planche");
    await sharp(page, '[data-class-tool="timer"]', "S5 : sablier de la vignette Minuteur");
    await tap(page, '[data-class-tool="timer"]');
    await page.waitForSelector(WIN);
    check((await page.getAttribute(`${WIN} [data-time-tab="timer"]`, "aria-selected")) === "true", "S1 : la fenêtre s'ouvre au doigt, sur l'onglet Minuteur");
    const small = await page.$$eval(`${WIN} button, ${WIN} label`, (els) =>
      els
        .map((e) => { const r = e.getBoundingClientRect(); return { n: e.getAttribute("aria-label") ?? (e.textContent ?? "").trim(), w: r.width, h: r.height }; })
        .filter((b) => b.w > 0 && (b.w < 47.5 || b.h < 47.5)),
    );
    lire("cibles de moins de 48", JSON.stringify(small));
    check(small.length === 0, "S1 : toutes les cibles de la fenêtre font au moins 48 px");
    await tap(page, `${WIN} [data-time-preset="3"]`);
    check((await digits(page)) === "03:00", "S1 : « 3 min » : 03:00");
    await tap(page, `${WIN} [data-time-step="1"]`);
    check((await digits(page)) === "04:00", "S1 : « + » : 04:00");
    await tap(page, `${WIN} [data-time-step="-1"]`);
    await tap(page, `${WIN} [data-time-step="-1"]`);
    check((await digits(page)) === "02:00", "S1 : « − » deux fois : 02:00");
    await tap(page, `${WIN} [data-time-go]`);
    await forward(page, 1500);
    const t1 = await digits(page);
    lire("1,5 s après Démarrer", t1);
    check(near(t1, "01:59"), "S1 : « Démarrer », 1,5 s plus tard : 01:59");
    const before = await page.locator(WIN).boundingBox();
    const grip = await center(page, `${WIN} [data-window-grip]`);
    await dragPage(s, grip, [grip[0] - 200, grip[1]]);
    const moved = await page.locator(WIN).boundingBox();
    lire("fenêtre", `${before.x},${before.y} → ${moved.x},${moved.y}`);
    check(Math.round(before.x - moved.x) === 200 && Math.round(moved.y) === Math.round(before.y), "S1 : poignée glissée de 200 vers la gauche : la fenêtre suit");
    const fontOf = () => page.$eval(DIGITS, (e) => parseFloat(getComputedStyle(e).fontSize));
    const font0 = await fontOf();
    const corner = await center(page, `${WIN} [data-window-corner]`);
    await dragPage(s, corner, [corner[0] + 120, corner[1] + 120]);
    const grown = await page.locator(WIN).boundingBox();
    const font1 = await fontOf();
    lire("taille", `${moved.width}x${moved.height} → ${grown.width}x${grown.height}, police ${font0} → ${font1}`);
    check(Math.round(grown.width - moved.width) === 120 && Math.round(grown.height - moved.height) === 120, "S1 : coin glissé de 120 : la fenêtre grandit");
    check(font1 > font0, "S1 : le temps grandit avec la fenêtre");
    await shot(page, WIN, "minuteur");
    const left0 = await digits(page);
    if (await page.locator(item("page-next")).first().isVisible()) await tap(page, item("page-next"));
    else await clickItem(page, "page-next");
    await waitPage(page, "2/");
    const after = await page.locator(WIN).boundingBox();
    check(Math.round(after.x) === Math.round(grown.x) && Math.round(after.y) === Math.round(grown.y), "S1 : « Page suivante » : page 2, la fenêtre au même endroit");
    await forward(page, 2000);
    const t2 = await digits(page);
    lire("2 s après la page suivante", `${left0} → ${t2}`);
    check(near(t2, mmss(secondsOf(left0) - 2)), "S1 : le minuteur a continué : 2 s de moins");
    const { file, elements } = await saved(page, tmp, "s1.roomboard");
    lire("éléments relus par la CLI", elements.length);
    check(elements.length === 0, "S1 : enregistré et relu par la CLI : aucun élément de plus");
    check(!/Minuteur|stopwatch|data-time/.test(readFileSync(file).toString("latin1")), "S1 : rien du minuteur dans le fichier");
  });

  await once("S2", async (s) => {
    const { page } = s;
    const viaBox = async () => {
      await page.keyboard.press("Control+Shift+O");
      await frames(page);
      await page.keyboard.press("ArrowDown");
      check(await focusIs(page, '[data-class-tool="timer"]'), "S2 : Ctrl+Maj+O puis ↓ : focus sur « Minuteur »");
      await page.keyboard.press("Enter");
      await page.waitForSelector(WIN);
      await frames(page);
      check(await inWindow(page), "S2 : Entrée : le focus est dans la fenêtre");
    };
    await viaBox();
    await page.keyboard.press("1");
    await frames(page);
    check((await digits(page)) === "01:00", "S2 : 1 : 01:00");
    await page.keyboard.press("Enter");
    await forward(page, 1000);
    check(secondsOf(await digits(page)) < 60, "S2 : Entrée : il tourne");
    await page.keyboard.press(" ");
    await frames(page);
    const paused = await digits(page);
    await forward(page, 2000);
    check((await digits(page)) === paused, "S2 : Espace : pause, inchangé après 2 s");
    await page.keyboard.press(" ");
    await forward(page, 1000);
    check(secondsOf(await digits(page)) < secondsOf(paused), "S2 : Espace : il reprend");
    await page.keyboard.press("r");
    await frames(page);
    check((await digits(page)) === "01:00" && (await text(page, `${WIN} [data-time-go]`)) === "Démarrer", "S2 : R : 01:00, arrêté");
    await page.keyboard.press("Escape");
    await frames(page);
    check(!(await inWindow(page)), "S2 : Échap : la main à la page");
    await page.keyboard.press("r");
    await waitAttr(page, "data-tool", "rect");
    check((await digits(page)) === "01:00", "S2 : R choisit le Rectangle, le minuteur ne bouge pas");
    await viaBox();
    for (let i = 0; i < 30 && !(await focusIs(page, '[data-time-end="nextPage"]')); i++) await page.keyboard.press("Tab");
    check(await focusIs(page, '[data-time-end="nextPage"]'), "S2 : Tab jusqu'à « Passer à la page suivante »");
    check((await page.isChecked(`${WIN} [data-time-end="sound"]`)) && (await page.isChecked(`${WIN} [data-time-end="blink"]`)), "S2 : Son et Clignoter déjà cochés");
    await page.keyboard.press(" ");
    await frames(page);
    check(await page.isChecked(`${WIN} [data-time-end="nextPage"]`), "S2 : Espace coche « Passer à la page suivante »");
    await page.keyboard.press("Enter");
    await forward(page, 61_000);
    await waitPage(page, "2/");
    check((await digits(page)) === "00:00", "S2 : 60 s plus tard : 00:00");
    check((await text(page, `${WIN} [data-time-status]`)) === "Temps écoulé", "S2 : « Temps écoulé » annoncé");
    check((await blink(page)) === "1", "S2 : la fenêtre clignote");
    check((await pageNo(page)).startsWith("2/"), "S2 : page 2");
    const osc = await page.evaluate(() => window.__oscillators);
    lire("oscillateurs démarrés", osc);
    check(osc === 3, "S2 : son : trois notes jouées");
    await shot(page, WIN, "fin");
    await tap(page, DIGITS);
    check((await blink(page)) === "0", "S2 : un toucher dans la fenêtre arrête le clignotement");
  });

  await once("S3", async (s) => {
    const { page } = s;
    await openTool(page, "timer");
    await tap(page, `${WIN} [data-time-go]`);
    await tap(page, `${WIN} [data-time-tab="stopwatch"]`);
    const label = await text(page, `${WIN} [data-time-tab="timer"]`);
    lire("onglet Minuteur", label);
    check(/^Minuteur \d\d:\d\d$/.test(label), "S3 : l'onglet Minuteur porte le reste");
    const timerLeft = secondsOf(label.slice("Minuteur ".length));
    await tap(page, `${WIN} [data-watch-go]`);
    await forward(page, 1200);
    await tap(page, `${WIN} [data-watch-lap]`);
    await forward(page, 500);
    await tap(page, `${WIN} [data-watch-lap]`);
    const rows = await page.$$eval(`${WIN} [data-time-laps] li`, (els) => els.map((e) => (e.textContent ?? "").trim()));
    lire("tours", rows.join(" | "));
    check(rows.length === 2 && rows[0].startsWith("Tour 2 ·") && rows[1].startsWith("Tour 1 ·"), "S3 : deux tours, le plus récent en haut");
    const lapSec = (r) => { const m = /· (\d\d):(\d\d),(\d) ·/.exec(r); return m ? Number(m[1]) * 60 + Number(m[2]) + Number(m[3]) / 10 : NaN; };
    check(lapSec(rows[1]) >= 1.2 && lapSec(rows[1]) < 2.2 && lapSec(rows[0]) >= 0.5 && lapSec(rows[0]) < 1.5, "S3 : tour 1 de 1,2 s, tour 2 de 0,5 s (plus le temps propre du navigateur)");
    await tap(page, `${WIN} [data-watch-go]`);
    const frozen = await digits(page);
    await forward(page, 1000);
    check((await digits(page)) === frozen, "S3 : « Pause » : figé");
    await shot(page, WIN, "chronometre");
    await tap(page, `${WIN} [data-watch-reset]`);
    check((await digits(page)) === "00:00,0", "S3 : « Remettre à zéro » : 00:00,0");
    await tap(page, DIGITS);
    check(await inWindow(page), "S3 : un toucher choisit la fenêtre");
    await page.keyboard.press(" ");
    await forward(page, 1000);
    await page.keyboard.press("t");
    await forward(page, 500);
    await page.keyboard.press("t");
    await page.keyboard.press(" ");
    await frames(page);
    const keyRows = await page.locator(`${WIN} [data-time-laps] li`).count();
    const frozenKeys = await digits(page);
    await forward(page, 1000);
    check(keyRows === 2 && (await digits(page)) === frozenKeys, "S3 : Espace, T, T, Espace : deux tours, figé");
    await page.keyboard.press("r");
    await frames(page);
    check((await digits(page)) === "00:00,0", "S3 : R : 00:00,0");
    await tap(page, `${WIN} [data-time-tab="timer"]`);
    const leftNow = secondsOf(await digits(page));
    lire("reste du minuteur", `${timerLeft} → ${leftNow}`);
    check(leftNow < timerLeft, "S3 : revenu au Minuteur : son reste a continué de baisser");
  });

  await once("S4", async (s) => {
    const { page } = s;
    const v0 = await attr(page, "data-version");
    await openTool(page, "clock");
    check((await page.getAttribute(`${WIN} [data-time-tab="clock"]`, "aria-selected")) === "true", "S4 : « Horloge » ouvre l'onglet Horloge");
    check((await page.getAttribute(`${WIN} [data-time-dial]`, "aria-label")) === "Il est 15 h 25", "S4 : l'heure actuelle du navigateur : « Il est 15 h 25 »");
    check((await page.locator(`${WIN} [data-hand="second"]`).count()) === 1, "S4 : aiguilles et secondes");
    await shot(page, WIN, "horloge-aiguilles");
    await tap(page, `${WIN} [data-edit="time-look"] [data-choice="digits"]`);
    check((await text(page, CLOCK)) === "15:25", "S4 : « Chiffres » : 15:25");
    await tap(page, `${WIN} [data-edit="time-look"] [data-choice="both"]`);
    await tap(page, `${WIN} [data-edit="time-mode"] [data-choice="exercise"]`);
    check((await text(page, CLOCK)) === "3:25", "S4 : « Exercice » : 3:25, l'heure actuelle arrondie aux 5 min");
    const dial = await page.locator(`${WIN} [data-time-dial]`).boundingBox();
    const cx = dial.x + dial.width / 2;
    const cy = dial.y + dial.height / 2;
    const r = dial.width / 2;
    await dragPage(s, [cx, cy - 0.85 * r], [cx + 0.85 * r, cy], { steps: 20 });
    check((await text(page, CLOCK)) === "3:15", "S4 : aiguille des minutes tirée du 12 au 3 au doigt : 3:15");
    await shot(page, WIN, "horloge-exercice");
    await tap(page, CLOCK);
    check(await inWindow(page), "S4 : un toucher choisit la fenêtre");
    await page.keyboard.press("ArrowRight");
    await frames(page);
    check((await text(page, CLOCK)) === "3:20", "S4 : → : 3:20");
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowLeft");
    await frames(page);
    check((await text(page, CLOCK)) === "3:10", "S4 : ← deux fois : 3:10");
    await page.keyboard.press("h");
    await frames(page);
    const h = await text(page, CLOCK);
    lire("heure au hasard", h);
    check(h !== "3:10" && Number(h.split(":")[1]) % 5 === 0, "S4 : H : une autre heure, multiple de 5 min");
    check((await page.getAttribute(CLOCK, "aria-live")) === "polite", "S4 : l'heure de l'exercice est annoncée");
    check((await attr(page, "data-version")) === v0, "S4 : le document n'a pas changé");
  }, { fixed: new Date(2026, 10, 30, 15, 25, 10) });

  await once("S5", async (s) => {
    const { page } = s;
    await openTool(page, "timer");
    await tap(page, `${WIN} [data-time-preset="1"]`);
    await tap(page, `${WIN} [data-time-go]`);
    await page.keyboard.press("Control+Shift+Enter");
    await page.waitForSelector('.rb-layout[data-mode="present"]');
    await frames(page);
    check(await page.locator(`${WIN} [data-time-tabs]`).isVisible(), "S5 : en présentation, la fenêtre et ses onglets restent visibles");
    const onTop = await page.evaluate(() => {
      const w = document.querySelector("[data-time-window]");
      const b = w.getBoundingClientRect();
      return w.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2));
    });
    check(onTop, "S5 : la fenêtre passe au-dessus de la couche de présentation");
    await shotPage(page, "presentation");
    await tap(page, DIGITS);
    await page.keyboard.press(" ");
    await frames(page);
    check((await text(page, `${WIN} [data-time-go]`)) === "Reprendre" && (await pageNo(page)).startsWith("1/"), "S5 : toucher la fenêtre, Espace : pause, toujours page 1");
    await page.keyboard.press("Escape");
    await frames(page);
    check(!(await inWindow(page)) && (await mode(page)) === "present", "S5 : Échap : la main à la page, la présentation continue");
    await page.keyboard.press("ArrowRight");
    await waitPage(page, "2/");
    check((await pageNo(page)).startsWith("2/"), "S5 : → : page 2");
    await tap(page, `${WIN} [data-time-go]`);
    const a = await digits(page);
    await forward(page, 2000);
    check(secondsOf(await digits(page)) < secondsOf(a), "S5 : après reprise, le temps continue");
    await tap(page, DIGITS);
    await page.keyboard.press("Escape");
    await frames(page);
    await page.keyboard.press("Escape");
    await frames(page);
    check((await mode(page)) === "board", "S5 : un second Échap quitte la présentation");
    // Fin en présentation avec « Passer à la page suivante » : la page suivante, jamais une page ajoutée.
    await page.keyboard.press("Control+Shift+Enter");
    await page.waitForSelector('.rb-layout[data-mode="present"]');
    await frames(page);
    await tap(page, `${WIN} [data-time-end="nextPage"]`);
    check(await page.isChecked(`${WIN} [data-time-end="nextPage"]`), "S5 : « Passer à la page suivante » coché au doigt");
    await tap(page, DIGITS);
    await page.keyboard.press("r");
    await frames(page);
    await tap(page, `${WIN} [data-time-go]`);
    await forward(page, 61_000);
    await waitPage(page, "3/");
    check((await pageNo(page)).startsWith("3/3"), "S5 : fin en présentation : la page suivante (3/3)");
    await tap(page, `${WIN} [data-time-go]`);
    await forward(page, 61_000);
    await frames(page);
    check((await pageNo(page)).startsWith("3/3"), "S5 : fin sur la dernière page : aucune page ajoutée");
    await tap(page, DIGITS);
    await page.keyboard.press("Escape");
    await frames(page);
    await page.keyboard.press("Escape");
    await frames(page);
    check((await mode(page)) === "board", "S5 : sortie de la présentation");
    await page.keyboard.press("?");
    await page.waitForSelector('[aria-label="Aide — raccourcis"]');
    await frames(page);
    const section = page.locator('.rb-help-panel [data-group="Le temps"]');
    check(((await section.locator("h3").textContent()) ?? "").trim() === "Minuteur, chronomètre et horloge", "S5 : « ? » ouvre l'Aide avec la section « Minuteur, chronomètre et horloge »");
    const helpRows = await section.locator("[data-gesture-id]").count();
    lire("lignes de la section", helpRows);
    check(helpRows === 14, "S5 : quatorze gestes, doigt puis clavier");
    await shotPage(page, "aide");
    await page.click("[data-help-close]");
    await frames(page);
    await sharp(page, `${WIN} [data-time-reset]`, "S5 : icône de « Remettre à zéro »");
  });
} catch (e) {
  failed = true;
  console.error(e instanceof Echec ? e.message : e);
} finally {
  await browser.close();
  server.close();
  rmSync(tmp, { recursive: true, force: true });
}
console.log(failed ? "oh14-le-temps : ÉCHEC" : "oh14-le-temps : OK");
process.exit(failed ? 1 : 0);
```
  Avant de jouer : lire `gestes.mjs:13-35`, `:46-68`, `:97-100`, `:146-158` et `commun.mjs:186-200`, `:221-226` pour
  confirmer les signatures (`touchDrag` en points de la scène, `pageTo` par la barre latérale, `saved` par Ctrl+S) ;
  adapter les appels, jamais les `check`. Si `page.clock.install()` empêche `#stage[data-ready="1"]` d'arriver après le
  rechargement (H2-10), le dire au rapport avec la sortie lue : c'est une décision de l'orchestrateur, pas un délai à
  relever.

- [ ] **7. Jouer l'essai** (preuves 3 et 4), puis les essais gardés verts (preuve 5). Une ligne `échec —` venue de
  l'application (et non de l'essai) : arrêter, recopier la ligne et la sortie au rapport.

- [ ] **8. Fiche des essais de plateforme.** Créer `docs/essais/le-temps-mac-pc.md` :
```md
# Essais de plateforme — le temps (OH14)

Joués à la main sur le PC (WebView2, Windows) et le Mac (WKWebView, macOS), hors des tests de la VM (profil ; cadrage #38).
Chaque ligne : le geste, l'attendu, puis le résultat lu et la date, à remplir pendant l'essai.

| # | essai | geste | attendu | PC | Mac |
|---|---|---|---|---|---|
| P1 | Son de fin | Minuteur « 1 min », « Son » coché, « Démarrer », attendre la fin | trois notes douces, environ 2 s, aucun message d'erreur | | |
| P2 | Son au clavier | Recharger, Ctrl+Maj+O, ↓, Entrée, 1, Entrée, attendre la fin | trois notes (Entrée compte comme un geste) | | |
| P3 | Mise en veille | Minuteur « 3 min », « Démarrer », mettre le poste en veille 1 min, le réveiller | le reste a baissé d'au moins 1 min, ou la fin est arrivée ; noter l'écart lu (H2-1) | | |
| P4 | Plein écran de présentation | Minuteur lancé, Ctrl+Maj+Entrée dans l'application | fenêtre visible au-dessus de la page, onglets montrés ; toucher la fenêtre, Espace : pause | | |
| P5 | Fin en présentation | « Passer à la page suivante » coché, fin du minuteur en plein écran | la page suivante ; sur la dernière page, aucune page ajoutée | | |
| P6 | Écran tactile | Glisser la poignée et le coin, tirer une aiguille de l'horloge en exercice | la fenêtre suit le doigt, la page ne défile pas, aucun menu du navigateur au doigt tenu | | |

Hypothèses vérifiées ici : H2-1 (le temps compté pendant une mise en veille), H2-11 (le son après « Démarrer » dans
WebView2 et WKWebView).
```

- [ ] **9. Commit.** `git -C <worktree> add` un par un : `apps/web/src/ui/shortcuts.ts`, `apps/web/src/ui/shortcuts.test.ts`,
  `apps/web/src/ui/HelpPanel.tsx`, `apps/web/src/ui/HelpPanel.test.tsx`, `scripts/essais/oh14-le-temps-navigateur.mjs`,
  `scripts/essais/oh12-outils-classe-navigateur.mjs`, `scripts/verifier.sh`, `scripts/tests/verifier-e2e.test.sh`,
  `docs/essais/le-temps-mac-pc.md`, puis chacun des huit PNG
  (`docs/design/captures/outils-de-classe/le-temps/planche.png`, `…/minuteur.png`, `…/fin.png`, `…/chronometre.png`,
  `…/horloge-aiguilles.png`, `…/horloge-exercice.png`, `…/presentation.png`, `…/aide.png`) ; commit de G11, message
  `test(e2e): time tools browser trial S1-S5 with 2x captures, help section, platform checklist (OH14)`.

---

## Relecture du plan (par l'auteur)

- **Couverture du cadrage.** #1 à #38 : #1, #2 (G4) ; #3, #4 (T4) ; #5 à #7 (T5, T6) ; #8, #9 (T3, T6) ; #10 (T6) ; #11,
  #12 (T3, T5, T6) ; #13 (T4) ; #14 (T6) ; #15 (T1, T5, T6) ; #16 à #18 (T1) ; #19 (T1) ; #20 à #22 (T2, T6) ; #23 (T5, T6) ;
  #24 (T2) ; #25 (T5, T6) ; #26 (T6) ; #27, #28 (T5) ; #29 (G6, toutes) ; #30, #31 (T7) ; #32 (T3, T6) ; #33 (T6) ; #34
  (T3, T6) ; #35 (G2) ; #36, #37, #38 (T7). Carte d'impact : chaque entrée « oui » est dans une colonne « fichiers touchés »
  (`scripts/essais/le-temps-navigateur.mjs` sous le nom `oh14-le-temps-navigateur.mjs`) ; `icons.test.ts` change aussi
  par donnée (compte 169 → 175), la carte le disait « non ; nouveau cas à côté ».
- **Effets de bord.** Six vignettes : T4 (`ClassToolsSheet.test.tsx`, `class-tools.test.ts`), T7 (essai OH12, S1).
  Catalogue : T4 (`profile-edit.test.ts:101`). Une seule liste d'onglets en présentation : T6 (`rb-css.test.ts`), T7 (S5).
  `presentKey` et Tab : T4 (`present-keys.test.ts`, `PresentLayer.test.tsx`). Touches de la page arrêtées fenêtre
  choisie : T6 (`TimeWindow.test.tsx`, `App.test.tsx`), T7 (S2). Aide : T7. Notice : T4 (`icons.test.ts`).
- **Noms d'une tâche à l'autre.** `TimeTab` (T4) ; `TimeCommand`, `timeKey`, `controlTakes` (T5) ; `TimeSession`,
  `createTimeSession`, `EndOptions` (T5) ; `WindowRect`, `WindowLimits`, `fitWindow`, `startRect`, `keepFocus` (T3) ;
  `TIME_WINDOW_SIZE`, `TIME_WINDOW_MIN`, `digitsPx`, `dialPx` (T6) ; `TIME_GESTURES` (T7) : mêmes orthographes partout.
