# OI82 — Créateur d'activités (chapitre 16) : socle, types A1-A3, Activités prêtes, « Voir et modifier le code » — plan

> Exécution : étage 3 de nouvelle-feature — l'orchestrateur lit la table, une tâche = sa section.

> Plan allégé (dérogation de l'orchestrateur, 2026-12-01) : pas de code complet. Chaque section donne le contrat
> (signatures, formes de données, messages, fichiers), les tests rouges à écrire d'abord, la preuve bornée et le critère
> « terminé ». Le détail (textes exacts, bornes, gestes) est dans le cadrage, cité par décision (Dn, DA-n) : le lire.

**But :** l'enseignant crée, pose et joue au doigt puis au clavier des Quiz, Vrai ou faux et Cartes à retourner, tournant
dans le bloc cloisonné du chapitre 9, trouve 12 activités prêtes dans la Bibliothèque et peut copier une activité en bloc
de code.

**Architecture :** une activité est une image PNG ordinaire (`activite.png`, `AddImage`) qui porte ses réglages dans un
bloc `iTXt` `roomboard-activite` (jamais de code) ; le code des types est livré dans `apps/web/public/activites/`, lu par
la page à son adresse (liste fermée) et envoyé au bloc du chapitre 9 par le message `code` ; un moteur commun tient les
règles du § 7, chaque type n'écrit que son plateau. L'index des cadres d'OI69 reconnaît `activite.png` ; `web-frames`
monte les activités en jeu par défaut ; un éditeur en quatre étapes pose et modifie.

**Pile :** TypeScript, Solid, Vitest (happy-dom), Playwright (essais), Rust seulement pour trois textes (T1).

**Spec :** `docs/plans/oi82-activites-socle-cadrage.md` (fait foi). Brief : `~/.cache/tmp/oi82-logs/brief-oi82.md`.
Profil : `.claude/chantier.md`. Essai jetable : branche `exp/oi82-essai-jetable`, lisible par
`git -C ~/.cache/tmp/oi82-wt/essai show HEAD:<chemin>`.

## Table des tâches

| id | titre | dépend de | vague | fichiers touchés | worktree | subagent | preuve | scénario | section |
|----|-------|-----------|-------|------------------|----------|----------|--------|----------|---------|
| T1 | L0 · Vocabulaire : six mots interdits, textes reformulés, dispenses | — | V1 | apps/web/vocabulaire-interdit.json, apps/web/src/vocabulaire.test.ts, apps/web/src/app/web-frames.ts, apps/web/src/app/web-frames.test.ts, apps/web/src/app/library.ts, apps/web/src/platform/olf-read.ts, apps/web/src/platform/olf-read.test.ts, apps/web/src/proto/stylet.ts, apps/web/proto-stylet.html, apps/web/src/app/text-editor.ts, apps/web/src/ui/CodeBlockEditor.tsx, apps/web/src/ui/CodeBlockEditor.test.tsx, apps/web/src/web/bloc-csp.ts, apps/web/src/app/board-files.ts, apps/web/src/app/mesure-outils.ts, apps/web/src/app/my-backgrounds.ts, apps/web/src/core/rich-text.ts, apps/web/src/platform/html-table.ts, apps/web/src/platform/paste.ts, apps/web/src/ui/shortcuts.ts, apps/web/src/ui/HelpPanel.test.tsx, apps/web/src/app/banc.ts, apps/web/src/app/workspace.ts, apps/web/src/app/workspace.test.ts, apps/web/src/backgrounds/catalog.ts, apps/web/src/core/fake-core.ts, apps/web/src/core/fake-core.test.ts, apps/web/src/core/wasm-core.ts, apps/web/src/core/wasm-core.contract.test.ts, apps/web/src/engine/rich-edit.ts, apps/web/src/platform/model3d-import.ts, apps/web/src/platform/profile-files.ts, apps/web/src/platform/rbpack.ts, apps/web/src/platform/zip-worker.ts, apps/web/src/platform/zip-worker.test.ts, apps/web/src/platform/zip-read.test.ts, apps/web/src/profile-file.ts, apps/web/src/ui/FormatRow.tsx, apps/web/src/web/web-file.ts, crates/roomboard-formats/src/board/read.rs, crates/roomboard-formats/src/board/qt_html.rs, crates/roomboard-formats/src/board/write.rs, crates/roomboard-core/src/commands.rs, crates/roomboard-core/src/rich_text.rs, crates/roomboard-core/src/format/mod.rs, crates/roomboard-shell/src/bloc.rs, crates/roomboard-wasm/src/lib.rs, apps/desktop/src-tauri/src/main.rs, scripts/essais/c13-tableaux-navigateur.mjs, scripts/essais/oi69-integration-navigateur.mjs, scripts/essais/fabriques/web.mjs | isolé | implementeur-tdd | `npx vitest run src/vocabulaire.test.ts` : N ≥ 290 passed, nom `fichiersJeu lit les .js du jeu des activités` présent ; `cargo test -p roomboard-formats -p roomboard-core` sans `FAILED` | S1 | #tache-t1 |
| T2 | L0 · Format de l'activité, liste fermée des types, Changer de type, types partagés | — | V1 | apps/web/src/activities/activity-file.ts, apps/web/src/activities/activity-file.test.ts, apps/web/src/activities/catalog.ts, apps/web/src/activities/catalog.test.ts, apps/web/src/activities/change-type.ts, apps/web/src/activities/change-type.test.ts, apps/web/src/web/web-index.ts, apps/web/src/engine/engine.ts, apps/web/src/ui/item-state.ts, apps/web/src/app/toolbar-host.ts | isolé | concepteur-critique | `npx vitest run src/activities/` : 3 fichiers, ≥ 27 tests, nom `version plus récente : inconnue, jamais illisible` présent ; `tsc --noEmit` muet | S6, S8 | #tache-t2 |
| T3 | L0 · Moteur commun du jeu et plateau Quiz | — | V1 | apps/web/public/activites/moteur/1/moteur.js, apps/web/public/activites/moteur/1/moteur.css, apps/web/public/activites/quiz/1/quiz.js, apps/web/src/test-support/activite-jeu.ts, apps/web/src/activities/moteur.test.ts, apps/web/src/activities/no-html.test.ts | isolé | implementeur-tdd | `moteur.test.ts` ≥ 15 et `no-html.test.ts` ≥ 2 tests verts, nom `deux doigts : aucun coup joué, un geste part au tableau` présent | S2, S3 | #tache-t3 |
| T4 | L0 · Pont du bloc : signaux d'activité, main, plein écran | — | V1 | apps/web/src/web/bloc-bridge.ts, apps/web/src/web/bloc-bridge.test.ts | isolé | concepteur-critique | `bloc-bridge.test.ts` : cas d'OI69 + ≥ 9 neufs verts, nom `signal d'une autre fenêtre : ignoré` présent | S2, S3, S8 | #tache-t4 |
| T5 | L0 · Vue imprimable, carte de l'activité, pose porteuse | T2 | V2 | apps/web/src/activities/printable.ts, apps/web/src/activities/printable.test.ts, apps/web/src/activities/activity-card.ts, apps/web/src/activities/activity-card.test.ts, apps/web/src/activities/activity-place.ts, apps/web/src/activities/activity-place.test.ts, apps/web/src/web/web-card.ts, apps/web/src/web/web-place.ts, apps/web/src/web/web-place.test.ts | isolé | implementeur-tdd | 4 fichiers de test verts dont `web-place.test.ts` (cas d'OI69 inchangés), nom `la bonne réponse n'est jamais en première place` présent | S1, S7 | #tache-t5 |
| T6 | L0 · Index des activités et code des types | T2 | V2 | apps/web/src/activities/model-code.ts, apps/web/src/activities/model-code.test.ts, apps/web/src/activities/activity-entry.ts, apps/web/src/activities/activity-entry.test.ts, apps/web/src/web/web-index.ts, apps/web/src/web/web-index.test.ts, apps/web/src/app/backgrounds-apply.ts, apps/web/src/app/backgrounds-apply.test.ts | isolé | implementeur-tdd | 4 fichiers de test verts, nom `activite.png sans bloc : image ordinaire` présent | S6, S8 | #tache-t6 |
| T7 | L0 · Cadres d'activité : en jeu, bande, Écrire dessus, plein écran, signaux | T1, T2, T4 | V2 | apps/web/src/app/web-frames.ts, apps/web/src/app/web-frames.test.ts, apps/web/src/ui/rb.css | isolé | concepteur-critique | `web-frames.test.ts` : cas d'OI69 + ≥ 12 neufs verts, noms `bloc ordinaire : signaux ignorés` et `plein écran levé quand l'onglet est masqué` présents | S2, S3, S8 | #tache-t7 |
| T8 | L0 · Éditeur d'activité en quatre étapes | T2 | V2 | apps/web/src/ui/ActivityEditor.tsx, apps/web/src/ui/ActivityEditor.test.tsx, apps/web/src/ui/activity.css, apps/web/src/activities/activity-edit.ts, apps/web/src/activities/activity-edit.test.ts, apps/web/src/activities/image-recode.ts | isolé | implementeur-tdd | `ActivityEditor.test.tsx` ≥ 10 et `activity-edit.test.ts` ≥ 8 tests verts, nom `collage de 15 lignes : 12 gardées et l'avis` présent | S1, S9 | #tache-t8 |
| T9 | L1 · Types A2 Vrai ou faux et A3 Cartes à retourner | T2, T3 | V2 | apps/web/public/activites/vrai-faux/1/vrai-faux.js, apps/web/public/activites/cartes/1/cartes.js, apps/web/public/activites/moteur/1/moteur.css, apps/web/src/activities/catalog.ts, apps/web/src/activities/catalog.test.ts, apps/web/src/activities/change-type.test.ts, apps/web/src/activities/plateaux.test.ts | isolé | implementeur-tdd | `plateaux.test.ts` ≥ 10 tests verts, nom `Cartes : Espace retourne, 1 range « Je savais »` présent ; `catalog.test.ts`, `change-type.test.ts` verts | S4 | #tache-t9 |
| T10 | L0 · Session et moteur : index branché, Entrée joue, deux doigts | T6, T7 | V3 | apps/web/src/app/board-session.ts, apps/web/src/engine/engine.ts, apps/web/src/engine/engine.test.ts | isolé | implementeur-tdd | `engine.test.ts` vert, noms `Entrée sur une activité seule choisie : play` et `selectionWeb d'une activité : type activite` présents ; `tsc` muet | S2, S3 | #tache-t10 |
| T11 | L0 · Éditeur branché, « Modifier l'activité », « Créer une activité », Aide | T5, T6, T8, T9 | V3 | apps/web/src/app/workspace.ts, apps/web/src/app/workspace.test.ts, apps/web/src/ui/object-bar.ts, apps/web/src/ui/object-bar.test.ts, apps/web/src/app/toolbar-host.ts, apps/web/src/ui/App.tsx, apps/web/src/ui/LibraryPanel.tsx, apps/web/src/ui/LibraryPanel.test.tsx, apps/web/src/ui/shortcuts.ts, apps/web/src/ui/shortcuts.test.ts, apps/web/src/ui/HelpPanel.tsx, apps/web/src/ui/HelpPanel.test.tsx, apps/web/src/ui/icons.ts | isolé | implementeur-tdd | 5 fichiers de test verts, noms `OI82 : placeActivity pose sans sélectionner` et `edit-activity : montrée pour une activité seule` présents | S1, S3, S5 | #tache-t11 |
| T12 | L0 · CLI : `state.activity`, `FORMAT_LOTS`, essai CLI, taille Wasm | T1, T2 | V3 | apps/cli/src/state.ts, apps/cli/src/state.test.ts, apps/cli/src/main.ts, apps/cli/src/session.ts, apps/cli/src/formats.ts, apps/cli/src/formats.test.ts, scripts/essais/cli-essai.mjs, docs/essais/taille-wasm.md | isolé | implementeur-tdd | `verifier.sh` (sans e2e) code 0 avec `CLI : OK` et ligne `module Wasm : N octets` ; `state.test.ts` nom `activity : connue, inconnue, illisible` présent | S7 | #tache-t12 |
| T13 | L2 · Racine « Activités prêtes » et les 12 activités | T2, T5, T9 | V3 | apps/web/src/platform/library-files.ts, apps/web/src/activities/ready-files.ts, apps/web/src/activities/ready-files.test.ts, apps/web/src/activities/ready/catalogue.ts, apps/web/src/activities/ready/catalogue.test.ts, apps/web/src/app/library.ts, apps/web/src/app/library.test.ts | isolé | implementeur-tdd | 3 fichiers de test verts, noms `12 activités, toutes lisibles` et `search(q, roots) : seulement les racines données` présents | S5 | #tache-t13 |
| T14 | L2+L3 · Onglets de la Bibliothèque, pose d'une activité prête, « Voir et modifier le code » | T11, T13 | V4 | apps/web/src/ui/LibraryPanel.tsx, apps/web/src/ui/LibraryPanel.test.tsx, apps/web/src/ui/App.tsx, apps/web/src/main.ts, apps/web/src/ui/rb.css, apps/web/src/app/workspace.ts, apps/web/src/app/workspace.test.ts | isolé | implementeur-tdd | `LibraryPanel.test.tsx` vert (comptes d'avant inchangés), nom `onglet Activités prêtes : recherche bornée à l'onglet` ; `workspace.test.ts` vert, nom `OI82 : copie en bloc de code, original intact` | S5, S10 | #tache-t14 |
| T15 | L0 · Essai de sécurité : fichier piégé | T10, T11, T12 | V4 | scripts/essais/fabriques/activite.mjs, scripts/essais/oi82-piege-navigateur.mjs | isolé | implementeur-tdd | `node scripts/essais/oi82-piege-navigateur.mjs` code 0, dernière ligne `OI82 piège : OK`, ≥ 12 lignes `· ok —` | S8 | #tache-t15 |
| T16 | Essai navigateur S1-S10, chrono, captures 2x, `verifier.sh --e2e`, coque | T14, T15 | V5 | scripts/essais/oi82-activites-navigateur.mjs, scripts/verifier.sh, scripts/tests/verifier-e2e.test.sh, docs/essais/oi82-coque.md, docs/design/captures/activites/ | isolé | implementeur-tdd | `verifier.sh --e2e` code 0 avec `OI82 activités : OK` et `OI82 piège : OK` ; ligne `S1 chrono : N s`, N < 120 ; ≥ 16 PNG dans `docs/design/captures/activites/` | S1, S2, S3, S4, S5, S6, S7, S9, S10 | #tache-t16 |

Vagues (aucun fichier partagé dans une vague) : **V1** T1, T2, T3, T4 · **V2** T5, T6, T7, T8, T9 · **V3** T10, T11, T12,
T13 · **V4** T14, T15 · **V5** T16.

Arrêt propre par priorité (brief) : fin de V3 = lot 0 (socle, Quiz) et lot 1 (Vrai ou faux, Cartes, Changer de type)
jouables ; T14 fait deux commits, onglets (lot 2) puis copie en bloc (lot 3), chacun vert seul ; V5 = preuve de bout en
bout. Dans une vague, l'orchestrateur fusionne dans l'ordre des ids. Un type n'entre dans `CATALOG.models` qu'avec son
plateau (T9) : jamais un type connu sans code.

## Global Constraints

- **GC1** Commits : auteur `jejeasterix <jejeasterix@users.noreply.github.com>` (`git -c user.name=jejeasterix -c user.email=jejeasterix@users.noreply.github.com commit …`), message en anglais, dernière ligne `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` pour `implementeur-tdd`, `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` pour `concepteur-critique`.
- **GC2** Jamais `git add -A`, `git add .`, `git commit -a`, `--force`, `rm -rf` sur un worktree : fichiers ajoutés un par un, par leur nom.
- **GC3** Aucun seuil, délai ou plafond touché (`CODE_MAX`, `SETTINGS_MAX`, `ITXT_MAX`, `MAX_LIVE`, `LOAD_TIMEOUT_MS`, `FIN_GAP_MS`, `MARGE_MIN_PRINCIPAL`, délais des essais) ; aucun test désactivé, sauté (`skip`, `only`) ou affaibli.
- **GC4** Aucune CSP ouverte : `BLOC_CSP` (`apps/web/src/web/bloc-csp.ts`), la CSP de `apps/desktop/src-tauri/tauri.conf.json`, la `<meta>` et le prélude de `apps/web/public/bloc-hote.html` restent inchangés (seules des dispenses `// vocabulaire :` en commentaire).
- **GC5** Aucun code d'activité dans le fichier du tableau : le bloc `iTXt` `roomboard-activite` ne porte que `{ v, type, modele, version, settings }`.
- **GC6** Vocabulaire (décision 0340, DA-10) : aucun texte montré ne contient un mot de `apps/web/vocabulaire-interdit.json` (après T1 : widget, template, HTML, script, JSON, builder en plus) ; à l'écran « activité », « type d'activité », jamais « modèle » ; rien dans `apps/web/vocabulaire-dette.json` ; une chaîne jamais montrée reçoit `// vocabulaire : <raison>` sur la ligne d'avant.
- **GC7** Build Rust seulement en `nice -n 19` sous `flock ~/.cache/tmp/roomboard-build-1.lock` (sans `-w`), après une charge sur 5 min < 16 (`cut -d' ' -f2 /proc/loadavg`), `-j 2` ; jamais `tauri build`, jamais de build Android. `scripts/verifier.sh` tient lui-même cette règle : ne jamais l'appeler sous un `flock`.
- **GC8** Tactile d'abord, clavier ensuite (DA-11) : cibles ≥ 48 px (64 px pour les réponses du jeu), aucun appui long obligatoire, glisser aux évènements de pointeur ; chaque geste a sa touche.
- **GC9** Textes de réglage affichés par `textContent` seulement ; jamais `innerHTML`, `outerHTML`, `insertAdjacentHTML` ni `document.write` dans `apps/web/public/activites/**`.
- **GC10** Aucune dépendance nouvelle ; ne toucher ni `roomboard-prive`, ni `~/RoomFlow`, ni `.github/workflows` ; aucun tag, aucune release, aucun push forcé.
- **GC11** Worktree neuf : `cd $WT && pnpm install --frozen-lockfile` avant tout test (`$WT` = `~/.cache/tmp/oi82-wt/socle--T<n>`).
- **GC12** Suites complètes par `node ~/.claude/scripts/vm/suite-vm.cjs -- <commande>` ; un test isolé (`npx vitest run <fichier>`) s'en passe. Temporaires sous `~/.cache/tmp/oi82-*`.
- **GC13** Rapport de tâche en français ; pour chaque ligne `Réutilise :` de la section, une ligne `Réutilisation : appelé <module>` ou `Réutilisation : écart — <pourquoi>`.
- **GC14** Ajouts en fin de tables (Aide, icônes, `FORMAT_LOTS`, étapes de `cli-essai.mjs`, `verifier.sh`) : les PR ouvertes 133, 159 et 160 touchent les mêmes tables.
- **GC15** Comportement inchangé hors de la zone : tests et essais existants verts sans réécriture sur le fond ; un fichier enregistré avant le lot s'ouvre à l'identique ; empreinte S6 (`zone-s6-banc.test.ts`) inchangée.

Chaque section recopie en une ligne « Contraintes » celles qui la touchent ; GC1, GC2, GC3, GC11, GC12, GC13 valent
pour toutes.

## Review Focus

1. **Version plus récente d'un type connu** (Quiz version 2, réglages d'une forme inconnue) : `inconnue` (carte et note
   de version), jamais `illisible` (D4). Test : T2, `version plus récente : inconnue, jamais illisible`.
2. **Deux doigts posés l'un après l'autre sur une réponse** : aucun coup joué, le geste part au tableau (D14, S2). Test :
   T3, `deux doigts : aucun coup joué, un geste part au tableau`.
3. **Entrée sur une activité dont le code n'est pas encore parti** (pont en `attente`) : `play` rend faux, le tableau
   garde la touche, rien n'est envoyé (D19, DA-4). Test : T7, `play avant la poignée de main : faux, aucun message`.
4. **Collage d'un tableur aux cellules trop longues** (question de 300 caractères) : cellule coupée à sa borne, ligne
   prise, aucun refus global (D23, DA-6). Test : T8, `collage : cellule trop longue coupée à sa borne`.
5. **Plein écran puis onglet masqué** (`hide`) : plein écran levé, bouton « Quitter le plein écran » caché, aucun cadre
   fixe laissé au-dessus des barres (D21). Test : T7, `plein écran levé quand l'onglet est masqué`.

## Écarts au cadrage (assumés, à relire)

- `replaceCarrier(d, id, make)` reçoit une fonction `(w, h) => Promise<Carrier>` : la carte se peint à la taille de la
  boîte d'origine, connue seulement dans `replaceCarrier` (comme `replaceWeb`).
- `ActivityRef` porte en plus `data` (l'activité lue) et `code` (code des types lu ou non) ; une activité connue dont le
  code manque (DA-2) montre sa carte et « Le type de cette activité n'a pas pu être lu. ».
- Le pont gagne `setFull(oui)` (tableau → jeu `{ rb: 1, type: "plein-ecran", oui }`), absent de DA-4.
- Les activités prêtes gardent `ResourceEntry.kind = null` et gagnent `ResourceEntry.model` (pas d'élargissement de
  `ResourceKind`, qui toucherait `.rbpack`).
- Texte Rust montré absent de DA-10 : « élément HTML non lu » / « éléments HTML non lus » (`read.rs:141-142`, test
  `:2750`) → « élément de page web non lu » / « éléments de page web non lus » (T1).
- `camera.ts` non touché : le geste passe par `engine.view.panBy` et `engine.view.zoomAt`.
- Essai de sécurité S8 dans un fichier à part (T15), inscrit dans `verifier.sh --e2e` par T16.
- Captures dans `docs/design/captures/activites/` (consigne de l'orchestrateur ; le cadrage disait `oi82/`).
- API `jeu` du moteur étendue (DA-3) : `repondre`, `precedent`, `position`, `deuxDoigts`, crochets `repondu`, `suivantAuto`.
- `rows` de `state.activity` = nombre de lignes enregistrées.
- L3 (« Voir et modifier le code ») fusionné dans T14 (deux commits) pour tenir 16 tâches.

---

<a id="tache-t1"></a>
### Tâche T1 — L0 · Vocabulaire : six mots interdits, textes reformulés, dispenses

**But.** Ajouter `widget`, `template`, `HTML`, `script`, `JSON`, `builder` à `apps/web/vocabulaire-interdit.json` (DA-10)
et rendre la suite verte : chaque texte montré qui les contient est reformulé, chaque chaîne jamais montrée reçoit
`// vocabulaire : <raison>` ; le test lit aussi les `.js` de `apps/web/public/activites/` (le jeu montre des textes).

**Fichiers.** Ceux de la table (ligne T1), dont trois fichiers Rust de textes montrés et trois essais `.mjs`.

**Contrat.**
- `export function fichiersJeu(dossier: string): string[]` dans `vocabulaire.test.ts` : `.js` sous `dossier`, triés ;
  dossier absent → `[]` (T1 passe avant T3).
- Textes du bloc d'OI69 que T7 garde : `NOTE.pause = "Programme en pause"`, `NOTE.arrete = "Programme arrêté"`,
  `TRUST_STEPS.bloc.ask = "Activer le programme de ce bloc"`, `TRUST_STEPS.bloc.yes = "Oui, activer le programme"`.
- Rust : « élément HTML non lu » / « éléments HTML non lus » → « élément de page web non lu » / « éléments de page web
  non lus » (`read.rs:141-142`, test `:2750`) ; reformulations de DA-10 pour le reste. Les essais `.mjs` qui cherchent
  l'ancien texte suivent.
- Réutilise : `apps/web/src/vocabulaire.test.ts:126` (`motEntier`), `:243` (`fichiersSource`), `:263` (`unitesDeLecture`) — `extraireTextes(source, fichier)` appelé sur chaque `.js` du jeu, une unité par fichier.

**Tests rouges d'abord.**
- Ajouter les six mots → `npx vitest run src/vocabulaire.test.ts` échoue en listant les textes fautifs (rouge vérifié).
- `fichiersJeu lit les .js du jeu des activités` : dossier temporaire avec `a/1/a.js` et `b.css` → `["…/a/1/a.js"]`.
- `lit les textes de apps/web/public/activites` : un `.js` temporaire contenant `"Un widget"` est signalé.

**Preuve bornée.**
- `cd $WT/apps/web && npx vitest run src/vocabulaire.test.ts 2>&1 | tail -15` → `Tests  N passed (N)`, N ≥ 290 ; échec : `FAIL `.
- `cd $WT/apps/web && npx vitest run src/vocabulaire.test.ts --reporter verbose 2>&1 | grep -c "fichiersJeu lit les .js du jeu des activités"` → 1.
- `cd $WT && node ~/.claude/scripts/vm/suite-vm.cjs -- pnpm --filter @roomboard/web test 2>&1 | tail -20` → aucun `FAIL `.
- `cd $WT && nice -n 19 flock ~/.cache/tmp/roomboard-build-1.lock cargo test -j 2 -p roomboard-formats -p roomboard-core 2>&1 | tail -15` (charge < 16 d'abord) → aucun `FAILED`.

**Contraintes.** GC1-GC3, GC6 (cœur de la tâche), GC7 (build Rust), GC4 : `bloc-csp.ts` ne reçoit que des commentaires
`// vocabulaire :`, aucune directive changée ; GC15 : aucun test réécrit sur le fond (un texte attendu qui change suit).

**Interdits.** Mot retiré de la liste ou ajouté à `vocabulaire-dette.json` ; dispense sur un texte montré.

**Terminé quand.** Les quatre preuves passent ; rapport : la liste des textes reformulés (avant → après).

<a id="tache-t2"></a>
### Tâche T2 — L0 · Format de l'activité, liste fermée des types, Changer de type, types partagés

**But.** Le format v1 (DA-6) et la règle de version (D4) : décodage en trois issues — `connue`, `inconnue`, illisible
(`null`) ; liste fermée des types ; conversions ; Changer de type Quiz ↔ Cartes (colonnes gardées de côté, D12) ;
élargir les types partagés pour T6, T7, T10, T11.

**Contrat — `apps/web/src/activities/catalog.ts`.**
`type ModelId = "quiz" | "vrai-faux" | "cartes"` · `interface ColumnSpec { name; kind: "texte" | "image" | "choix"; max: number; label: string; choices? }` ·
`interface ActivityModel { id: ModelId; version: number; label: string; sentence: string; icon: string; columns: readonly ColumnSpec[]; keptAside: readonly ColumnSpec[]; plateau: string; consigne: string; playable(row: Row): boolean }` ·
`type Upgrade = (s: Setting[]) => Setting[]` · `interface Catalog { models: readonly ActivityModel[]; upgrades: Readonly<Partial<Record<string, readonly Upgrade[]>>> }` ·
`ROWS_MAX = 12`, `COLUMNS_MAX = 8`, `TITLE_MAX = 120`, `CONSIGNE_MAX = 200`, `IMAGE_TEXT_MAX = 98_304`, `IMAGES_TEXT_MAX = 921_600`,
`MOTEUR = { js: "moteur/1/moteur.js", css: "moteur/1/moteur.css" }` · `QUIZ`, `VRAI_FAUX`, `CARTES` exportés ·
`CATALOG` avec **`models: [QUIZ]`** (T9 ajoute les deux autres) · `modelOf(id, cat?)` · `columnSpecs(m, names)` ·
`settingsFit(m, s)` · `upgradeSettings(m, from, s, cat?)` · `emptySettings(m)`.

**Contrat — `apps/web/src/activities/activity-file.ts`.**
`ACTIVITY_KEY = "roomboard-activite"`, `ACTIVITY_ASSET_NAME = "activite.png"`, `MODEL_NAME_MAX = 40`, `VERSION_MAX = 1000` ·
`type Activity = { v: 1; type: "activite"; modele: ModelId; version: number; settings: Setting[] }` ·
`type Decoded = { etat: "connue"; activity } | { etat: "inconnue"; modele: string; version: number }` ·
`type ActivityRef = { etat: "connue"; modele; version; titre; data: Activity; code: boolean } | { etat: "inconnue"; modele; version }` ·
`interface ReadyActivity { level; subject; slug; keywords; description; activity }` ·
`checkActivity(raw, cat?)`, `decodeActivity(text, cat?): Decoded | null`, `encodeActivity(a, cat?): string` (lève `Error("activite")`),
`readActivityAsset(png, name, cat?)`, aides `settingOf`, `activityValues`, `titleOf`, `textOf`, `numberOf`, `rowsOf`,
`withSetting`, `withRows`, `newActivity(modele, cat?)`, `playableRows(a, cat?)`.
`change-type.ts` : `changeTargets(a, cat?): ModelId[]` · `changeType(a, to, cat?): Activity | null`.
Types : `WebEntry.activity?: ActivityRef` (`web-index.ts`) ; `SelectionWeb.type: "page" | "code" | "activite"`,
`SelectionWeb.modele?: string` (même forme dans `engine.ts`, `item-state.ts`, `toolbar-host.ts`) — types seulement.
- Réutilise : `apps/web/src/platform/png-text.ts:5` — `readPngText(png, ACTIVITY_KEY)`, `ITXT_MAX`.
- Réutilise : `apps/web/src/web/web-file.ts:99` — `normalize({ v: 1, type: "code", html: "", css: "", js: "", settings })` (première passe, patron `CodeBlockEditor.tsx:37`).

**Patron à ne pas reprendre.** L'essai jetable confond « inconnue » et « illisible » et contrôle la version avant de
savoir si le type est connu (`git -C ~/.cache/tmp/oi82-wt/essai show HEAD:scripts/essais/oi82/activite.ts`, lignes 17-31).
Ordre ici : JSON → `type === "activite"` → nom et version lus sans lever → type et version dans la liste ? (sinon
`inconnue`) → contrôle complet (sinon `null`). Référence : `apps/web/src/web/web-file.ts:99-130`.

**Tests rouges d'abord** (≥ 27 au total) : `version plus récente : inconnue, jamais illisible` ; `type inconnu (bingo) :
inconnue` ; `JSON abîmé, clé manquante, champ en trop, v ≠ 1 : null` ; `encode puis decode : identique` ; `encodeActivity
refuse un code` (champ `js` → `Error`) ; `13 lignes : null` ; `upgradeSettings : version 1 → 1 identité` ;
`changeType quiz → cartes → quiz : colonnes gardées de côté rendues` ; `changeTargets : seulement les types connus`.

**Preuve bornée.** `cd $WT/apps/web && npx vitest run src/activities/ 2>&1 | tail -15` → `Test Files  3 passed (3)`, N ≥ 27 ;
`npx vitest run src/activities/activity-file.test.ts --reporter verbose 2>&1 | grep -c "version plus récente : inconnue, jamais illisible"` → 1 ;
`npx tsc --noEmit -p . 2>&1 | tail -5` → muet ; `npx vitest run src/engine/engine.test.ts src/ui/object-bar.test.ts src/app/web-frames.test.ts 2>&1 | tail -8` → `3 passed`.

**Contraintes.** GC1 (Opus), GC2, GC3, GC5 (cœur : jamais de code dans le bloc), GC6, GC15.
**Interdits.** `eval`, `Function`, tout champ de code dans `Activity` ; lever dans `decodeActivity`.
**Terminé quand.** Preuves vertes ; rapport : l'ordre de décodage et la liste des tests.

<a id="tache-t3"></a>
### Tâche T3 — L0 · Moteur commun du jeu et plateau Quiz

**But.** Le moteur commun du § 7 du cadrage (DA-3) et le plateau Quiz : réponse fixée, coche ou croix, « Vérifier »,
« Suivant », score, solution, plein écran, son, deux doigts (D14), clavier (1-4, flèches, Entrée, Échap ; DA-11).

**Contrat.**
- Consomme le prélude de `bloc-hote.html` inchangé : `window.roomboard.reglages`, `roomboard.surReglages(fn)`, `roomboard.finDePartie({ score, total })`.
- `window.rbActivite.plateau(def)`, `def = { type; elements(reglages): Element[]; dessiner(element, zone, jeu); touches?; solution?(element, zone, montrer); repondu?(element, zone, ok); suivantAuto? }`.
- `jeu = { el(tag, cls?, texte?), bouton(cls?, texte?, act?), melanger(liste), repondre(cible, ok, bonne?), juste(cible), faux(cible, bonne?), coup(annuler), suivant(), precedent(), fin(), estRepondu(), deuxDoigts(), position(): { i, n }, focusPremier() }`.
- Messages (DA-4) vers le tableau par `parent.postMessage(m, "*")` : `{ rb: 1, type: "rendre" }`, `{ rb: 1, type: "plein-ecran", oui }`,
  `{ rb: 1, type: "geste", dx, dy, echelle }` ; reçus seulement si `event.source === parent` : `{ rb: 1, type: "main" }`, `{ rb: 1, type: "plein-ecran", oui }`.
- DOM : `.rb-act`, `.rb-act-titre`, `.rb-act-consigne`, `.rb-act-plateau`, `.rb-act-retour`, `.rb-act-score`, boutons
  `[data-act="verifier|suivant|recommencer|solution|plein-ecran|son"]`, marques `.rb-act-juste`, `.rb-act-faux`,
  `.rb-act-solution`, `.rb-act-choisi` ; Quiz : `.rb-quiz-question`, `.rb-quiz-reponse` (`.rb-quiz-num`, `.rb-quiz-texte`).
- Banc happy-dom : `banc(plateau: string, reglages, opts?): Banc` et `lireJeu(chemin): string` dans `apps/web/src/test-support/activite-jeu.ts` (charge moteur puis plateau dans un `new Window()`).
- Réutilise : `apps/web/public/bloc-hote.html:31` — prélude `roomboard` inchangé, appelé par le moteur (`reglages`, `surReglages`, `finDePartie`) ; aucun appel neuf.
- Reprendre la logique de l'essai jetable (`git -C ~/.cache/tmp/oi82-wt/essai show HEAD:scripts/essais/oi82/quiz.js`) en la scindant moteur / plateau.

**Tests rouges d'abord** (`moteur.test.ts` ≥ 15) : `bonne réponse : coche, réponse fixée` ; `mauvaise : croix et bonne
montrée` ; `deux doigts : aucun coup joué, un geste part au tableau` ; `main : focus sur la première réponse` ;
`touche 2 choisit la deuxième réponse` ; `Échap : rendre` ; `finDePartie au dernier : score / total` ;
`message d'une autre fenêtre : ignoré` ; `texte à balises affiché brut`. `no-html.test.ts` (≥ 2) : aucun `innerHTML`,
`outerHTML`, `insertAdjacentHTML`, `document.write` dans `public/activites/**/*.js`.

**Preuve bornée.** `cd $WT/apps/web && npx vitest run src/activities/moteur.test.ts src/activities/no-html.test.ts 2>&1 | tail -15` → `Test Files  2 passed`, N ≥ 17 ;
`npx vitest run src/activities/moteur.test.ts --reporter verbose 2>&1 | grep -c "deux doigts : aucun coup joué, un geste part au tableau"` → 1.

**Contraintes.** GC1-GC3, GC4 (prélude inchangé), GC6 (textes du jeu lus par le test de T1), GC8 (réponses ≥ 64 px), GC9.
**Interdits.** Toute requête réseau depuis le jeu ; lire `event.origin` ; dépendance nouvelle.
**Terminé quand.** Preuves vertes.

<a id="tache-t4"></a>
### Tâche T4 — L0 · Pont du bloc : signaux d'activité, main, plein écran

**But.** Étendre le pont d'OI69 pour les signaux d'activité (DA-4, DA-13), sans affaiblir ses filtres.

**Contrat (`apps/web/src/web/bloc-bridge.ts`).**
`export type BlocSignal = { type: "rendre" } | { type: "plein-ecran"; oui: boolean } | { type: "geste"; dx: number; dy: number; echelle: number }` ·
`GESTE_MAX = 500`, `ECHELLE_MIN = 0.5`, `ECHELLE_MAX = 2` · `export function readSignal(data: unknown): BlocSignal | null`
(objet simple, `rb === 1`, clés exactes, nombres finis et bornés, objet neuf rendu) ·
`BlocBridgeOptions.onSignal?(s: BlocSignal): void` (seul un cadre d'activité connue la donne) ·
`BlocBridge.giveHand(): void` → `{ rb: 1, type: "main" }`, seulement en état `envoye` ·
`BlocBridge.setFull(oui: boolean): void` → `{ rb: 1, type: "plein-ecran", oui }`, seulement en état `envoye`.
- Réutilise : `apps/web/src/web/bloc-bridge.ts:62` — `createBlocBridge(frame, opts)` étendu (filtre `event.source === frame.contentWindow`, `state === "envoye"`, `active === true` gardés tels quels).

**Patron à ne pas reprendre.** Le banc de l'essai cherche la fenêtre émettrice dans tous les cadres et lit `data.type`
d'abord (`git -C ~/.cache/tmp/oi82-wt/essai show HEAD:scripts/essais/oi82/tableau.ts`, lignes 27-46). Ici : un pont par
cadre, fenêtre de ce cadre seulement, jamais `event.origin`, jamais `data.type` seul. Référence :
`apps/web/src/web/bloc-bridge.ts:13-33` (`readFin`) et `:121-140` (`onMessage`).

**Tests rouges d'abord** (11 neufs) : `signal d'une autre fenêtre : ignoré` ; `geste hors bornes : null` ; `clé en trop : null` ;
`échelle NaN : null` ; `rb absent : null` ; `sans onSignal : signaux ignorés` ; `avant envoi : signal ignoré` ;
`giveHand avant envoi : aucun message` ; `giveHand après envoi : main` ; `setFull(true) : plein-ecran oui` ; `readSignal rend un objet neuf`.

**Preuve bornée.** `cd $WT/apps/web && npx vitest run src/web/bloc-bridge.test.ts 2>&1 | tail -8` → N = (avant) + 11 ;
`… --reporter verbose 2>&1 | grep -c "signal d'une autre fenêtre : ignoré"` → 1 ;
`npx vitest run src/app/web-frames.test.ts src/ui/CodeBlockEditor.test.tsx 2>&1 | tail -6` → `2 passed`.

**Contraintes.** GC1 (Opus), GC2, GC3, GC4, GC15 (cas d'OI69 intacts).
**Interdits.** Relâcher un filtre existant ; accepter un signal avant `envoye`.
**Terminé quand.** Preuves vertes.

<a id="tache-t5"></a>
### Tâche T5 — L0 · Vue imprimable, carte de l'activité, pose porteuse

**But.** La vue imprimable pure (DA-7 : réponses triées, la bonne jamais en première place, cases à cocher, texte coupé
à la largeur, police ≥ 12), sa peinture en PNG, et la pose / le remplacement d'une activité comme image porteuse (DA-1).

**Contrat.**
- `printable.ts` : `type Trace = { k: "texte"; x; y; taille; texte; gras; ton: "titre" | "texte" | "doux" } | { k: "case"; x; y; cote } | { k: "ligne"; x1; x2; y }` ·
  `interface Vue { largeur; hauteur; traces }` · `MIN_FONT = 12`, `CHAR_W = 0.55`, `TWO_COLUMNS_FROM = 7` ·
  `orderedChoices(bonne, mauvaises): string[]` · `fitText(texte, largeur, taille): string` · `vueImprimable(a, largeur, hauteur, cat?): Vue`.
- `activity-card.ts` : `ACTIVITY_CARD_MAX_SIDE = 2048`, `ACTIVITY_CARD_SCALE = 2`, `CASE_COLOR = "#6044EB"` ·
  `cardSize(w, h)` · `paintVue(ctx, vue)` · `drawActivityCard(a, w, h): Promise<Uint8Array>` (PNG avec `iTXt` `roomboard-activite`).
- `web-place.ts` : `type CarrierDeps = Pick<WebPlaceDeps, "assets" | "runAll" | "element" | "rank">` · `interface Carrier { blob: Blob; name: string }` ·
  `placeCarrier(d, page, c, matrix, w, h, extra?)` · `replaceCarrier(d, id, make: (w, h) => Promise<Carrier>, extra?)` ; `placeWeb`/`replaceWeb` les appellent, commandes identiques.
- `activity-place.ts` : `ACTIVITY_W = 960`, `ACTIVITY_H = 600`, `VIEW_SHARE = 0.8` · `interface ActivityPlaceDeps extends CarrierDeps { card(a, w, h) }` ·
  `activityCarrier`, `placeActivity(d, page, a, matrix, w, h)`, `replaceActivity(d, id, a)`, `activityBox(center, view)` (vue de taille 0 → boîte pleine 960 × 600).
- Réutilise : `apps/web/src/web/web-place.ts:31-54` — `placeWeb`/`replaceWeb` étendus : extraction de `placeCarrier`/`replaceCarrier` qu'ils appellent, commandes identiques.
- Réutilise : `apps/web/src/platform/png-encode.ts:78` — `encodePng(pw, ph, 4, data)` pour le PNG de la carte.
- Réutilise : `apps/web/src/web/web-card.ts:13-16` — `CARD_STROKE`, `CARD_TEXT`, `CARD_HEADING` exportés ; `makeCanvas` exporté.
- Réutilise : `apps/web/src/platform/png-text.ts` — `withPngText(png, ACTIVITY_KEY, encodeActivity(a))`.

**Tests rouges d'abord** : `la bonne réponse n'est jamais en première place` ; `fitText("abcdefghij", 36, 12)` coupe avec
« … » ; `7 questions : deux colonnes` ; `police jamais sous 12` ; `Cartes : recto seul` ; `drawActivityCard : PNG lisible
par readActivityAsset` ; `placeActivity : AddImage d'activite.png` ; `replaceActivity : même boîte, même rang` ;
`activityBox : vue nulle → 960 × 600` ; cas d'OI69 de `web-place.test.ts` inchangés.

**Preuve bornée.** `cd $WT/apps/web && npx vitest run src/activities/printable.test.ts src/activities/activity-card.test.ts src/activities/activity-place.test.ts src/web/web-place.test.ts src/web/web-card.test.ts 2>&1 | tail -10` → `5 passed` ;
`… printable.test.ts --reporter verbose 2>&1 | grep -c "la bonne réponse n'est jamais en première place"` → 1.

**Contraintes.** GC1-GC3, GC5, GC6, GC15 (pose d'une page web et d'un bloc d'OI69 inchangée).
**Interdits.** pdf-lib ou toute dépendance ; texte peint sous 12.
**Terminé quand.** Preuves vertes.

<a id="tache-t6"></a>
### Tâche T6 — L0 · Index des activités et code des types

**But.** L'index des cadres reconnaît `activite.png` ; le code des types est lu à son adresse, gardé en mémoire, et
assemblé en bloc du chapitre 9 (DA-2).

**Contrat.**
- `model-code.ts` : `ACTIVITIES_BASE = "./activites/"` · `missingModelFile(file): string` (« type d'activité introuvable : <fichier> ») ·
  `interface ModelCode { css: string; js: string }` · `type ModelCodeLoader = (m: ActivityModel) => Promise<ModelCode>` ·
  `createModelCode(files: PackFiles): ModelCodeLoader` (en mémoire par type et version ; un échec n'est pas gardé) · `sharedModelCode(): ModelCodeLoader`.
- `activity-entry.ts` : `emptyBlock(): CodeBlock` · `activityBlock(a, c): CodeBlock` (`html: ""`, `css`, `js` = moteur puis plateau, `settings` de l'activité) ·
  `activityEntry(png, code): Promise<WebEntry | null>` (`activity: ActivityRef`, `code: false` si la lecture échoue).
- `web-index.ts` : `createWebIndex(deps: { blob; secret; activity?(png): Promise<WebEntry | null> })` ; `load(id, "activite.png")` lit l'image seulement si `deps.activity` est donné.
- `backgrounds-apply.ts` : `fetchPackFiles(fetchFn?, base?, missing?: (file: string) => string)` (défaut `missingPackFile`).
- Réutilise : `apps/web/src/app/backgrounds-apply.ts:24`, `:33` — `fetchPackFiles(fetch, "./activites/", missingModelFile)` étendu d'un troisième paramètre facultatif.
- Réutilise : `apps/web/src/web/web-index.ts:14` — `createWebIndex` étendu (`deps.activity`), lecture unique par asset gardée.

**Tests rouges d'abord** : `activite.png sans bloc : image ordinaire` ; `activité connue : entrée avec code` ; `type
inconnu : entrée inconnue, aucun code lu` ; `code introuvable : code false, message missingModelFile` ; `deux lectures
du même type : un seul fetch` ; `échec non gardé : deuxième essai relit` ; `fetchPackFiles sans missing : message d'avant`.

**Preuve bornée.** `cd $WT/apps/web && npx vitest run src/activities/model-code.test.ts src/activities/activity-entry.test.ts src/web/web-index.test.ts src/app/backgrounds-apply.test.ts 2>&1 | tail -10` → `4 passed` ;
`… web-index.test.ts --reporter verbose 2>&1 | grep -c "activite.png sans bloc : image ordinaire"` → 1.

**Contraintes.** GC1-GC3, GC4 (aucune CSP ouverte : le code passe par le message `code`), GC5, GC15.
**Interdits.** `srcdoc`, URL `blob:` ou `data:` pour le code ; lire une adresse hors de la liste fermée.
**Terminé quand.** Preuves vertes.

<a id="tache-t7"></a>
### Tâche T7 — L0 · Cadres d'activité : en jeu, bande, Écrire dessus, plein écran, signaux

**But.** Les activités sont en jeu par défaut, plusieurs ensemble (`MAX_LIVE` 6), bande « Écrire dessus » / « Jouer »,
plein écran avec bouton « Quitter le plein écran », signaux du jeu reçus seulement d'un cadre d'activité connue (DA-5, D19, D21).

**Contrat.**
- `WebFramesDeps.gesture?(dx, dy, scale, cx, cy): void` · `WebFrames.play(id): boolean` (faux avant la poignée de main,
  aucun message) · `WebFrames.fullscreen(): string | null`.
- `ACTIVITY_NOTE_NEWER = "Cette activité demande une version plus récente de RoomBoard."` ·
  `ACTIVITY_NOTE_NO_CODE = "Le type de cette activité n'a pas pu être lu."` · `FULL_QUIT_LABEL = "Quitter le plein écran"` · `FULL_Z = "100000"`.
- Bande `aria-label="Activité"`, boutons « Écrire dessus » (`pen-line`) et « Jouer » (`play`) ; bouton `.rb-act-quit` dans le
  calque (style dans `rb.css`) ; `#stage[data-web]` gagne `activity`, `known`, `play`, `full` pour une activité.
- Signaux : `rendre` → hors jeu, focus au tableau ; `plein-ecran` → plein écran ; `geste` → `deps.gesture`. Onglet masqué → plein écran levé.
- Réutilise : `apps/web/src/app/web-frames.ts:150` — `createWebFrames` étendu (cadres d'activité, `play`, `fullscreen`, `gesture`) ; `mountBloc`, `place`, `MAX_LIVE`, trou au repos (DA-8 d'OI69) réutilisés tels quels.

**Patron à ne pas reprendre.** OI69 n'a qu'un cadre actif : `activate`, la branche `pendingFresh` de `render`, `rest` et
`outside` mettent tous les autres au repos (`apps/web/src/app/web-frames.ts`, fonctions `render`, `rest`, `activate`,
`outside`). Ici : `active = frame !== null && play && (full || !choisie)` ; `rest`, `activate`, `outside`,
`pendingFresh` ne touchent jamais une activité. Référence : même fichier, `isLive` et `place`.

**Tests rouges d'abord** (≥ 12 neufs, 16 visés) : `bloc ordinaire : signaux ignorés` ; `play avant la poignée de main :
faux, aucun message` ; `plein écran levé quand l'onglet est masqué` ; `deux activités en jeu ensemble` ; `toucher hors
du calque : activités toujours en jeu` ; `Écrire dessus : hors jeu, Jouer : en jeu` ; `inconnue : aucun cadre, note de
version` ; `code manquant : note ACTIVITY_NOTE_NO_CODE` ; `geste : gesture appelé aux coordonnées de la scène` ; `rendre : focus au tableau`.

**Preuve bornée.** `cd $WT/apps/web && npx vitest run src/app/web-frames.test.ts 2>&1 | tail -8` → N = (avant) + ≥ 12 ;
`… --reporter verbose 2>&1 | grep -cE "bloc ordinaire : signaux ignorés|plein écran levé quand l'onglet est masqué"` → 2 ;
`npx vitest run src/app/board-session.test.ts src/ui/CodeBlockEditor.test.tsx 2>&1 | tail -6` → `2 passed`.

**Contraintes.** GC1 (Opus), GC2, GC3 (`MAX_LIVE`, `LOAD_TIMEOUT_MS` inchangés), GC4, GC6, GC8, GC15 (cas d'OI69 intacts).
**Interdits.** Un cadre fixe laissé au-dessus des barres ; un signal accepté d'un bloc ordinaire.
**Terminé quand.** Preuves vertes.

<a id="tache-t8"></a>
### Tâche T8 — L0 · Éditeur d'activité en quatre étapes

**But.** L'éditeur (DA-9) : type, contenu (table, collage d'un tableur, D23), réglages, aperçu jouable ; iPad 820 px :
aperçu sous la liste (S9).

**Contrat.**
- `activity-edit.ts` : `MSG_NO_ROW`, `MSG_TOO_BIG`, `MSG_IMAGE_TOO_BIG`, `MSG_INVALID` · `droppedMessage(n)` · `filled(r)` ·
  `pasteRows(m, rows, text): { rows; dropped } | null` · `cleanRows(a)` · `type Built = { ok: true; activity } | { ok: false; message }` ·
  `buildActivity(a, cat?): Built` · `imageFits(dataUrl): boolean`.
- `image-recode.ts` : `IMAGE_SIDE = 640`, `IMAGE_QUALITY = 0.8`, `recodeImage(file: Blob): Promise<string>`.
- `ActivityEditor.tsx` : `ACTIVITY_PREVIEW_DELAY_MS = 400`, `MSG_LEAVE = "Fermer sans garder les changements ?"` ·
  `interface ActivityEditorProps { initial: Activity | null; blocHostUrl; loadCode(m); catalog?; place(a); save(a); copyAsCode?(a); pickFile?; recode? }`.
- DOM (lu par T11, T16) : `[data-activity-editor]` (`role="dialog"`), `[data-activity-type="<id>"]`, `[data-act="titre"]`,
  `[data-act="consigne"]`, `[data-act="table"]`, `tr[data-act-row]` / `[data-act-cell]`, `[data-act="add-row"]`,
  `[data-act="remove-row"]`, `details[data-act="more"]`, `[data-act="verifier|melanger|son"]`,
  `[data-act="change-type"][data-to]`, `[data-act="copy-code"]` (seulement avec `copyAsCode`), `iframe.rb-activity-preview`,
  `[data-act="place"]` ou `[data-act="save"]`, `[data-act="cancel|close|message"]`.
- Réutilise : `apps/web/src/platform/html-table.ts:180` — `tsvGrid(text): TableGrid | null` pour le collage (D23).
- Réutilise : `apps/web/src/ui/CodeBlockEditor.tsx:105-110` — patron de l'aperçu par `createBlocBridge(frame, { block, active: true, win: window, onResult, onStopped })`, page hôte en `src`, jamais `srcdoc`.
- Réutilise : `apps/web/src/web/web-file.ts:139` — `settingValues(block)` pour `bridge.sendSettings` quand seuls les réglages changent.
- Réutilise : `apps/web/src/ui/IconButton.tsx:20` — `Icon` (icônes Lucide de `ICONS`).

**Tests rouges d'abord.** Les tests utilisent un catalogue `LOT0` explicite (pas `CATALOG`, que T9 change dans la même
vague). `collage de 15 lignes : 12 gardées et l'avis` ; `collage : cellule trop longue coupée à sa borne` ; `aucune
ligne jouable : MSG_NO_ROW` ; `image trop lourde : MSG_IMAGE_TOO_BIG` ; `Poser appelle place une fois` ; `Échap avec
changements : MSG_LEAVE` ; `copy-code absent sans copyAsCode` ; `aperçu : page hôte en src`.

**Preuve bornée.** `cd $WT/apps/web && npx vitest run src/activities/activity-edit.test.ts src/ui/ActivityEditor.test.tsx 2>&1 | tail -10` → `2 passed`, ≥ 18 tests ;
`… --reporter verbose 2>&1 | grep -c "collage de 15 lignes : 12 gardées et l'avis"` → 1.

**Contraintes.** GC1-GC3, GC4, GC5, GC6 (« type d'activité », jamais « modèle »), GC8 (cibles ≥ 48 px), GC15.
**Interdits.** `srcdoc` ; refus global d'un collage pour une cellule trop longue.
**Terminé quand.** Preuves vertes.

<a id="tache-t9"></a>
### Tâche T9 — L1 · Types A2 Vrai ou faux et A3 Cartes à retourner

**But.** Les deux plateaux sur le moteur de T3, puis leur entrée dans la liste fermée (S4, DA-3).

**Contrat.**
- `CATALOG.models = [QUIZ, VRAI_FAUX, CARTES]` (mettre à jour les premiers tests de `catalog.test.ts` et `change-type.test.ts` qui supposaient le seul Quiz).
- DOM : `.rb-vf-affirmation`, `[data-vf="vrai"|"faux"]` (`.rb-vf-bouton`), `.rb-vf-explication` ; `.rb-cartes-compteur`
  (« 2 / 3 »), `.rb-carte` (`.rb-carte-face`, `.rb-carte-verso` une fois retournée), `[data-cartes="savais"|"revoir"]` dans `.rb-cartes-rang`.
- Touches (DA-11) : V et F ; Espace retourne, 1 « Je savais », 2 « À revoir ».
- Réutilise : `apps/web/public/activites/moteur/1/moteur.js` (T3) — `rbActivite.plateau` et l'API `jeu` ; aucune règle du § 7 réécrite dans un plateau.

**Tests rouges d'abord** (`plateaux.test.ts` ≥ 10, banc de T3) : `Vrai ou faux : V juste, explication montrée` ;
`Vrai ou faux : F faux, croix` ; `Vrai ou faux : deux doigts, aucun coup` ; `Cartes : Espace retourne, 1 range « Je savais »` ;
`Cartes : 2 remet la carte en fin de paquet` ; `Cartes : compteur 2 / 3` ; `Cartes : fin de paquet, finDePartie` ;
`textes à balises affichés bruts` ; `catalog : trois types connus` ; `changeTargets(quiz) contient cartes`.

**Preuve bornée.** `cd $WT/apps/web && npx vitest run src/activities/plateaux.test.ts src/activities/catalog.test.ts src/activities/change-type.test.ts src/activities/moteur.test.ts src/activities/no-html.test.ts 2>&1 | tail -10` → `Test Files  5 passed (5)` ;
`… plateaux.test.ts --reporter verbose 2>&1 | grep -c "Cartes : Espace retourne, 1 range « Je savais »"` → 1.

**Contraintes.** GC1-GC3, GC6, GC8 (64 px), GC9, GC15.
**Interdits.** Toucher `moteur.js` (seul `moteur.css` est complété) ; un type au catalogue sans son plateau.
**Terminé quand.** Preuves vertes.

<a id="tache-t10"></a>
### Tâche T10 — L0 · Session et moteur : index branché, Entrée joue, deux doigts

**But.** Brancher l'index d'activités et les cadres dans la session, Entrée donne la main au jeu (S3, D19), le geste du
jeu bouge la caméra (D14).

**Contrat.**
- `board-session.ts` : `createWebIndex({ …, activity: (png) => activityEntry(png, sharedModelCode()) })` ;
  `createWebFrames({ …, gesture: (dx, dy, k, cx, cy) => { engine.view.panBy(dx, dy); engine.view.zoomAt(cx, cy, k) } })` ;
  `EngineDeps.play = (id) => frames.play(id)`.
- `engine.ts` : `EngineDeps.play?: (id: string) => boolean` ; `selectionWeb` d'une activité = `{ id, type: "activite", trusted, modele }`
  avec `trusted` = « connue de cette version » (faux pour une inconnue : pas de « Modifier l'activité », D11) ;
  Entrée sur une activité seule choisie, outil Sélection → `deps.play(id)` ; vrai → touche prise, faux → comportement d'avant.
- Réutilise : `apps/web/src/engine/engine.ts:1081` (`selectionWebOf`) et `:58` (`SelectionWeb`) — étendus (type `activite`, `modele`).
- Réutilise : `apps/web/src/engine/engine.ts:2739` et `apps/web/src/engine/input/keys.ts:170` (`enterAction`) — branche Entrée existante, port `deps.play` ajouté avant les autres cas.
- Réutilise : `apps/web/src/engine/engine.ts:2361-2369` — `engine.view.panBy(dx, dy)` et `engine.view.zoomAt(x, y, k)` (bornes du zoom de `camera.ts`), sans toucher `camera.ts`.

**Tests rouges d'abord** (`engine.test.ts`, 4 neufs) : `Entrée sur une activité seule choisie : play` ; `Entrée : play
rend faux → comportement d'avant` ; `selectionWeb d'une activité : type activite` ; `activité inconnue : trusted faux`.

**Preuve bornée.** `cd $WT/apps/web && npx vitest run src/engine/engine.test.ts 2>&1 | tail -8` → N = (avant) + 4 ;
`… --reporter verbose 2>&1 | grep -cE "Entrée sur une activité seule choisie : play|selectionWeb d'une activité : type activite"` → 2 ;
`npx tsc --noEmit -p . 2>&1 | tail -5` → muet ;
`cd $WT && node ~/.claude/scripts/vm/suite-vm.cjs -- pnpm --filter @roomboard/web test 2>&1 | tail -15` → aucun `FAIL ` (dont `board-session.test.ts`, `zone-s6-banc.test.ts`).

**Contraintes.** GC1-GC3, GC15 (empreinte S6 inchangée ; Entrée sur un bloc d'OI69 inchangée).
**Interdits.** Toucher `camera.ts` ; prendre Entrée quand `play` rend faux.
**Terminé quand.** Preuves vertes.

<a id="tache-t11"></a>
### Tâche T11 — L0 · Éditeur branché, « Modifier l'activité », « Créer une activité », Aide

**But.** Poser (S1), modifier (double toucher du titre ou « Modifier l'activité »), créer depuis la Bibliothèque, et
l'Aide `?` avec la table des gestes et touches (DA-11).

**Contrat.**
- `Workspace` : `placeActivity(a, at: Point | null): Promise<boolean>` (pose sans sélectionner) · `saveActivity(id, a): Promise<boolean>` ·
  `activityOf(id): Activity | null` · `onActivityEdit(cb): () => void` · `requestActivityEdit(id): void` ·
  `copyActivityAsCode?(a, from: string | null): Promise<boolean>` (déclaré facultatif, **réalisé par T14**) ;
  `codeBlockOf(id)` rend null pour une activité ; `requestBlockEdit(id)` d'une activité prévient les écouteurs d'activité.
- Barre : `SelectionAction` gagne `"edit-activity"` ; `OBJECT_ACTIONS` gagne `a("edit-activity", "Modifier l'activité", "pen-line", null)`
  juste après `edit-block` ; `SHOWN["edit-activity"] = (v) => some(v) && v.selectionWeb?.type === "activite" && v.selectionWeb.trusted`.
- `App.tsx` : monte `ActivityEditor` (`place` → `ws.placeActivity`, `save` → `ws.saveActivity`, `copyAsCode` seulement si `ws.copyActivityAsCode` existe).
- Aide : `export const ACTIVITY_GESTURES: readonly GridGesture[]` (16 lignes, ids `activity-*`, trois types), groupe `data-group="Activités"` dans `HelpPanel`, ajouté en fin.
- Panneau : `LibraryPanelProps.createActivity?: () => void` ; bouton `[data-lib="create-activity"]` « Créer une activité » (icône `square-plus`) avant la recherche.
- Icônes : `list-checks`, `square-check-big`, `gallery-horizontal-end`, `square-plus` (Lucide, trait 1,5), ajoutées en fin.
- Réutilise : `apps/web/src/ui/object-bar.ts:19`, `:59` — `OBJECT_ACTIONS`, `SHOWN`, `PLAY` étendus par les données (la mise en page des barres d'OI61 ne bouge pas).
- Réutilise : `apps/web/src/app/toolbar-host.ts:13` et `apps/web/src/app/workspace.ts:1142` — `SelectionAction` et la table des actions de sélection étendues de `edit-activity`.
- Réutilise : `apps/web/src/ui/shortcuts.ts:320` (`WEB_GESTURES`, `GridGesture`) et `apps/web/src/ui/HelpPanel.tsx:78` (`GestureSection`) — patron repris pour `ACTIVITY_GESTURES`.
- Réutilise : `apps/web/src/ui/LibraryPanel.tsx:87` — `LibraryPanel` étendu d'une prop `createActivity` (onglets : T14).
- Réutilise : `apps/web/src/app/workspace.ts:363` — `webDeps(t)` étendu en `activityDeps(t) = { ...webDeps(t), card: drawActivityCard }`.

**Tests rouges d'abord** : `OI82 : placeActivity pose sans sélectionner` ; `OI82 : saveActivity remplace à la même place` ;
`OI82 : double toucher du titre d'une activité → onActivityEdit` ; `edit-activity : montrée pour une activité seule` ;
`edit-activity : cachée pour une inconnue` ; `ACTIVITY_GESTURES : 16 lignes, ids uniques` ; `Aide : groupe Activités`
; `LibraryPanel : bouton Créer une activité appelle createActivity` ; `icônes : quatre neuves`.

**Preuve bornée.** `cd $WT/apps/web && npx vitest run src/app/workspace.test.ts src/ui/object-bar.test.ts src/ui/LibraryPanel.test.tsx src/ui/HelpPanel.test.tsx src/ui/shortcuts.test.ts src/ui/icons.test.ts 2>&1 | tail -10` → `6 passed` ;
`… --reporter verbose 2>&1 | grep -cE "OI82 : placeActivity pose sans sélectionner|edit-activity : montrée pour une activité seule"` → 2 ;
`cd $WT && node ~/.claude/scripts/vm/suite-vm.cjs -- pnpm --filter @roomboard/web test 2>&1 | tail -15` → aucun `FAIL ` (dont `vocabulaire.test.ts`).

**Contraintes.** GC1-GC3, GC6, GC8, GC14 (ajouts en fin de tables), GC15 (barres d'OI61 inchangées).
**Interdits.** Onglets de la Bibliothèque (T14) ; réaliser `copyActivityAsCode` (T14).
**Terminé quand.** Preuves vertes.

<a id="tache-t12"></a>
### Tâche T12 — L0 · CLI : `state.activity`, `FORMAT_LOTS`, essai CLI, taille Wasm

**But.** La CLI lit les activités sans jamais rendre de code (S7) ; l'essai CLI et la mesure de taille Wasm suivent.

**Contrat.**
- `apps/cli/src/state.ts` : `export type ActivityState = { model; version; title; rows; known: true } | { model; version; known: false }` ·
  `export async function activityStates(doc, assets): Promise<ReadonlyMap<string, ActivityState>>` · fonction `carriers` commune à `webStates` et `activityStates` ·
  `ElementState.activity?: ActivityState` · `stateOf(doc, file, { …, activity? })` ; illisible → pas de champ.
- `main.ts`, `session.ts` : passent `activity: await activityStates(doc, assets)` à côté de `web`.
- `formats.ts` : note de la ligne `.roomboard` de `FORMAT_LOTS` (« activités : réglages seulement, jamais de code »), ajoutée en fin.
- `scripts/essais/cli-essai.mjs` : `itxtPng(png, texte, cle = "roomboard-web")` sorti de son bloc ; étape `OI82` en fin
  (une activité connue, une inconnue, une illisible importées → `state` les montre ; aucun `"js"` dans la sortie).
- `docs/essais/taille-wasm.md` : section OI82 avec la mesure ; arrêt et rapport si la marge < 33 692 o.
- Réutilise : `apps/cli/src/state.ts:26` — `webStates` étendu : même parcours des images (fonction `carriers` commune), `activityStates` à côté ; `web` inchangé.
- Réutilise : `apps/cli/src/formats.ts:74` — ligne `.roomboard` de `FORMAT_LOTS` étendue d'une note.
- Réutilise : `scripts/essais/cli-essai.mjs:1057` — fabrique `iTXt` d'OI69 sortie de son bloc, clé passée en paramètre.

**Tests rouges d'abord** (`state.test.ts`, patron `fixture` du fichier) : `activity : connue, inconnue, illisible` ;
`activity : jamais de code ni de réglages dans l'état` ; `web inchangé` ; `formats.test.ts` : la note est présente.

**Preuve bornée.** `cd $WT/apps/cli && npx vitest run src/state.test.ts src/formats.test.ts 2>&1 | tail -8` → `Test Files  2 passed` ;
`… state.test.ts --reporter verbose 2>&1 | grep -c "activity : connue, inconnue, illisible"` → 1 ;
`cd $WT && node ~/.claude/scripts/vm/suite-vm.cjs -- bash scripts/verifier.sh 2>&1 | tail -40` → code 0, `CLI : OK`, ligne `module Wasm : N octets`.

**Contraintes.** GC1-GC3 (`MARGE_MIN_PRINCIPAL` inchangé), GC5, GC7 (`verifier.sh` jamais sous `flock`), GC14, GC15.
**Interdits.** Afficher le code ou les réglages dans `state`.
**Terminé quand.** Preuves vertes ; rapport : taille Wasm et marge.

<a id="tache-t13"></a>
### Tâche T13 — L2 · Racine « Activités prêtes » et les 12 activités

**But.** Une racine de Bibliothèque en lecture seule et les 12 activités de DA-8, écrites en entier (niveaux, matières,
mots-clés, descriptions).

**Contrat.**
- `library-files.ts` : `type LibraryRoot = "mine" | "shared" | "backgrounds" | "ready"`.
- `ready-files.ts` : `READY_EXT = ".rbactivite"` · `READY_READ_ONLY_MESSAGE` · `readyPath(r)` (`<niveau>/<matière>/<slug>.rbactivite`) ·
  `readyCompanion(r): { name; keywords; description; model }` · `createReadyLibraryFiles(load): LibraryFiles` (`write`, `mkdir`,
  `remove`, `clear` refusés avec `READY_READ_ONLY_MESSAGE` ; `read(p)` rend `encodeActivity`).
- `ready/catalogue.ts` : `export const READY_ACTIVITIES: readonly ReadyActivity[]` (12, DA-8 ; Quiz, Vrai ou faux, Cartes ; réponses par `orderedChoices` jamais en tête).
- `library.ts` : `ROOT_LABELS.ready = "Activités prêtes"` · `ResourceEntry.model?: string` (`kind` reste `null`) · `search(q, roots?)`.
- Réutilise : `apps/web/src/platform/library-files.ts:10`, `:15-24` — `LibraryRoot` étendu, interface `LibraryFiles` réalisée par `createReadyLibraryFiles`.
- Réutilise : `apps/web/src/app/library.ts:126`, `:223` — index et `search` étendus (extension par racine, racines en paramètre).

**Tests rouges d'abord** : `12 activités, toutes lisibles` (`decodeActivity(encodeActivity(a))` connue) ; `slugs uniques` ;
`trois types présents` ; `ready : write refusé avec READY_READ_ONLY_MESSAGE` ; `readyPath : niveau/matière/slug` ;
`search(q, roots) : seulement les racines données` ; `search(q) sans roots : comportement d'avant`.

**Preuve bornée.** `cd $WT/apps/web && npx vitest run src/activities/ready-files.test.ts src/activities/ready/catalogue.test.ts src/app/library.test.ts src/platform/library-files.test.ts 2>&1 | tail -10` → `4 passed` ;
`… --reporter verbose 2>&1 | grep -cE "12 activités, toutes lisibles|search\(q, roots\) : seulement les racines données"` → 2 ;
`npx vitest run src/vocabulaire.test.ts 2>&1 | tail -5` → vert.

**Contraintes.** GC1-GC3, GC5, GC6 (textes des 12 lus par le test), GC15 (racines existantes inchangées).
**Interdits.** Élargir `ResourceKind` ou `PackItemKind`.
**Terminé quand.** Preuves vertes.

<a id="tache-t14"></a>
### Tâche T14 — L2+L3 · Onglets de la Bibliothèque, pose d'une activité prête, « Voir et modifier le code »

**But.** Deux commits, chacun vert seul. (a) S5 : onglets « Mes ressources » / « Activités prêtes », recherche bornée à
l'onglet, pose d'une activité prête (toucher ou glisser). (b) S10 : « Voir et modifier le code » copie l'activité en bloc
de code du chapitre 9, l'original reste intact.

**Contrat (a).** DOM : `[role="tablist"].rb-library-tabs`, `button[role="tab"].rb-library-tab[data-lib-tab="mine"|"ready"]`
(`aria-selected`), jamais `data-tab` ni `.rb-tab` ; section `[data-root="ready"]` ; cartes de `ready` sans `[data-lib="remove"]`
(`Card readOnly`) ; pastille `.rb-badge` « Quiz », « Vrai ou faux », « Cartes » (`modelOf(id)?.label`). `main.ts` importe
`READY_ACTIVITIES` dynamiquement ; `App` place une entrée `ready` par `ws.placeActivity(decodeActivity(texte).activity, at)`.
- Réutilise : `apps/web/src/ui/LibraryPanel.tsx:87` — `LibraryPanel` étendu (onglets, recherche par onglet) ; `Card` réutilisée pour les activités prêtes.
- Réutilise : `apps/web/src/ui/resource-drag.ts` — `startResourceDrag(e, drop, { label, thumbnail })`, déjà appelé par `Card` : glisser une activité prête vers la page sans code neuf.
- Réutilise : `apps/web/src/app/library.ts:223` — `search(q, roots)` (T13) appelé avec `["ready"]` ou `["mine", "shared"]`.

**Contrat (b).** `workspace.copyActivityAsCode(a, from)` : `sharedModelCode()(modelOf(a.modele))` → `activityBlock(a, code)`
→ `placeWeb(webDeps(t), page, block, matrice décalée de +40, w, h)` ; boîte de l'élément `from` s'il existe, sinon
`activityBox` centrée ; échec de lecture du code → message `missingModelFile`, rend `false` ; `replaceActivity` jamais appelé.
- Réutilise : `apps/web/src/activities/model-code.ts` (T6) — `sharedModelCode(): ModelCodeLoader`.
- Réutilise : `apps/web/src/activities/activity-entry.ts` (T6) — `activityBlock(a, c): CodeBlock`.
- Réutilise : `apps/web/src/web/web-place.ts:31` — `placeWeb(d, page, block, matrix, w, h)` tel quel.

**Tests rouges d'abord.** (a) `onglet Activités prêtes : recherche bornée à l'onglet` ; `ready : pas de bouton Retirer` ;
`pastille du type` ; `toucher une activité prête : placeActivity` ; comptes d'avant de `LibraryPanel.test.tsx` inchangés.
(b) `OI82 : copie en bloc de code, original intact` (mock de `../activities/model-code`, `vi.mocked(placeWeb)` appelé
une fois avec un bloc `settings` = ceux de l'activité ; `replaceActivity` jamais appelé) ; `OI82 : code introuvable : faux et message`.

**Preuve bornée.** `cd $WT/apps/web && npx vitest run src/ui/LibraryPanel.test.tsx src/app/workspace.test.ts 2>&1 | tail -8` → `2 passed` ;
`… --reporter verbose 2>&1 | grep -cE "onglet Activités prêtes : recherche bornée à l'onglet|OI82 : copie en bloc de code, original intact"` → 2 ;
`cd $WT && node ~/.claude/scripts/vm/suite-vm.cjs -- pnpm --filter @roomboard/web test 2>&1 | tail -15` → aucun `FAIL `.

**Contraintes.** GC1-GC3, GC5, GC6, GC8, GC15 (Bibliothèque d'avant inchangée).
**Interdits.** Écrire dans la racine `ready` ; modifier l'activité d'origine à la copie.
**Terminé quand.** Deux commits verts (onglets, puis copie) ; preuves vertes.

<a id="tache-t15"></a>
### Tâche T15 — L0 · Essai de sécurité : fichier piégé

**But.** S8 au navigateur (DA-13) : un tableau piégé s'ouvre sans rien exécuter, sans requête, sans prise de la caméra,
du focus ni du plein écran par un bloc intrus.

**Contrat.**
- `scripts/essais/fabriques/activite.mjs` : `activitePng(contenu)` (clé `roomboard-activite`), `quiz(…)`, `vraiFaux(…)`,
  `cartes(…)` (`melanger` 0, `son` 0), `boardWithActivities(dir, nom, contenus)` par CLI `new` puis `import --at x,y`, un `activite.png` par sous-dossier.
- `scripts/essais/oi82-piege-navigateur.mjs` : quiz, Vrai ou faux et Cartes à balises (`<img src=x onerror=…>`, `<b>`),
  consigne de 5 000 caractères, 13 lignes, type `bingo`, version 99. Contrôles : `#stage[data-web]` (3 connues,
  2 inconnues, illisibles absentes) ; notes de version ; aucun cadre pour les inconnues ; textes bruts dans les cadres,
  aucun `img` ni `b` ; script d'init `window.__piege` posé sur un message `piege` ; aucune requête `/x`, aucune hors
  `127.0.0.1` ; bloc de code intrus (Outils de classe, `#rb-code-js`, `setInterval` qui poste `geste`, `rendre`,
  `plein-ecran`, `finDePartie` 99) et `window.postMessage` depuis la page : `data-camera`, focus et plein écran
  inchangés, résultat de l'activité non modifié. Une ligne `· ok — <contrôle>` par contrôle ; sortie `OI82 piège : OK` ;
  codes 0 (vert), 1 (contrôle faux), 2 (préparation impossible).
- Réutilise : `scripts/essais/commun.mjs` — serveur local, navigateur, `check`, `fin` (patron des essais).
- Réutilise : `scripts/essais/oi69-integration-navigateur.mjs` — `openPage`, `openFile`, `readyForShortcut`, `focusApp` recopiés.
- Réutilise : `scripts/essais/fabriques/web.mjs` — patron d'une fabrique `iTXt` par la CLI.

**Test rouge d'abord.** Lancer l'essai avant la fabrique → code 2 ; puis chaque contrôle échoue s'il est inversé (vérifier
un contrôle à la main en retirant temporairement le filtre de T4 dans un worktree jetable : code 1 attendu, puis rétablir).

**Preuve bornée.** `cd $WT && bash scripts/verifier.sh 2>&1 | tail -5` (construit `dist` et la CLI ; hors `flock`) puis
`node scripts/essais/oi82-piege-navigateur.mjs 2>&1 | tail -20` → code 0, dernière ligne `OI82 piège : OK`,
`… | grep -c "· ok —"` ≥ 12 ; échec : `· KO —`.

**Contraintes.** GC1-GC3 (délais des essais inchangés), GC4, GC5, GC7, GC10 (aucune requête hors 127.0.0.1).
**Interdits.** Toucher au code de l'app ; affaiblir un contrôle pour passer.
**Terminé quand.** Preuve verte.

<a id="tache-t16"></a>
### Tâche T16 — Essai navigateur S1-S10, chrono, captures 2x, `verifier.sh --e2e`, coque

**But.** La preuve de bout en bout au navigateur, doigt puis clavier, bureau puis iPad, et son inscription dans `--e2e`.

**Contrat.**
- `scripts/essais/oi82-activites-navigateur.mjs` : contextes 2x bureau 1280 × 900 et iPad 820 × 1180 (`isMobile`,
  `hasTouch`) ; S1 créer un quiz de 5 questions par l'éditeur (chronomètre : toucher = 1 s, texte = longueur / 4 s,
  lecture de l'aperçu 5 s ; ligne `S1 chrono : N s`, N < 120) ; S2 jouer au doigt ; S3 Entrée puis touches ; S4 Vrai ou
  faux, Cartes, Changer de type ; S5 onglet « Activités prêtes », pose ; S6 enregistrer, rouvrir à l'identique ; S7 PDF
  (`clickItem(page, "export-pdf")`, vue imprimable, sans trou) ; S9 iPad : aperçu sous la liste, cibles ≥ 48 px ;
  S10 copie en bloc de code. Barre de l'élément : `[data-object-bar] [data-selection-action="edit-activity"]`.
  Captures ≥ 16 PNG dans `docs/design/captures/activites/`. Sortie `OI82 activités : OK`.
- `scripts/verifier.sh --e2e` : après les lignes oi69, ajouter `node scripts/essais/oi82-activites-navigateur.mjs` /
  `echo "OI82 activités : OK"` / `node scripts/essais/oi82-piege-navigateur.mjs` / `echo "OI82 piège : OK"` ;
  `scripts/tests/verifier-e2e.test.sh` : une ligne `grep -q … || ko` par essai.
- `docs/essais/oi82-coque.md` : essai manuel Mac, PC, iPad WebKit (pas automatisable ici) ; ce qui reste à Jérôme.
- Réutilise : `scripts/essais/commun.mjs` — serveur, navigateur, `check`.
- Réutilise : `scripts/essais/oi69-integration-navigateur.mjs` — `openPage`, `openFile`, `readyForShortcut`, `focusApp`, `touchDrag`, `pinch`, `rasterPdf`, `checkPdf`.
- Réutilise : `scripts/essais/gestes.mjs` — `press`, `tapAt`, `saved`, `readState`.
- Réutilise : `scripts/essais/fabriques/activite.mjs` (T15) — `quiz`, `vraiFaux`, `cartes`, `boardWithActivities`.

**Test rouge d'abord.** `bash scripts/tests/verifier-e2e.test.sh` échoue avant l'inscription (ligne `OI82` absente).

**Preuve bornée.** `cd $WT && node ~/.claude/scripts/vm/suite-vm.cjs -- bash scripts/verifier.sh --e2e 2>&1 | tail -40`
(sans `flock`) → code 0, `OI82 activités : OK`, `OI82 piège : OK`, `S1 chrono : N s` avec N < 120 ;
`ls docs/design/captures/activites/*.png | wc -l` ≥ 16 ; `bash scripts/tests/verifier-e2e.test.sh 2>&1 | tail -3` → vert.

**Contraintes.** GC1-GC3 (délais inchangés), GC7 (jamais `verifier.sh` sous `flock`, jamais `tauri build`), GC8 (doigt
d'abord), GC14 (ajouts en fin de `verifier.sh`), GC15 (essais d'avant verts).
**Interdits.** Toucher au code de l'app ; décrire une capture sans lecture de valeur avant.
**Terminé quand.** Preuves vertes ; rapport : chrono, liste des captures, reste de la coque.
