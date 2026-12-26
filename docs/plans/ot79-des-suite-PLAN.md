# Plan — ot79-des-suite

> Exécution : étage 3 de nouvelle-feature — la session qui a cadré exécute.

**Spec** : `docs/plans/ot79-des-suite-cadrage.md`. **But** : cent faces, mots, images, bonus, opérations, résultat par un bouton.
**Contraintes** : aucune dépendance ; aucun `Math.random` ; français simple ; couleurs de la charte ; cibles de 48 px.
**À surveiller** : touches « + » et « − » tapées dans un champ ; dé modifié pendant qu'il est choisi ; image illisible ; stockage plein ; onglet changé pendant la pose.

| id | titre | dépend de | fichiers touchés | worktree | qui | preuve | scénario | section |
|----|-------|-----------|------------------|----------|-----|--------|----------|---------|
| T1 | Dés, calcul, séance | — | chance/dice/kinds.ts, look.ts, reckon.ts, shapes.ts, chance/session.ts, tests | partagé | session | `reckon.test`, `kinds.test`, `session.test`, `mille-*.test` | S1, S2 | T1 |
| T2 | Dés de l'enseignant | T1 | app/my-dice.ts, app/face-image.ts, chance/dice/words.ts, platform/library-files.ts, app/library.ts, tests | partagé | session | `my-dice.test`, `words.test` | S4 | T2 |
| T3 | Rendu 3D par habillage | T1 | platform/dice-3d.ts, dice-three.ts, ui/DieFace.tsx | partagé | session | essai navigateur | S1, S4 | T3 |
| T4 | Pose du résultat | T1 | chance/place.ts, test | partagé | session | `place.test` | S3, S5 | T4 |
| T5 | Table et bandeau | T3 | ui/dice-table.ts, test-support | partagé | session | `DiceWindow.test` | S1 | T5 |
| T6 | Fenêtre et éditeur | T2, T4, T5 | ui/DiceWindow.tsx, MyDicePanel.tsx, dice.css, App.tsx, main.ts, workspace.ts, thumbnail.ts, shortcuts.ts, tests | partagé | session | `DiceWindow.test` (éditeur compris), `my-dice.test`, `face-image.test` | S1 à S5 | T6 |
| T7 | Essais navigateur, captures | T6 | scripts/essais/ot79-…, oh15, ot76, verifier.sh | partagé | session | essais verts, captures | S1 à S5 | T7 |

### Tâche T1 — Dés, calcul, séance
`Die { id; label; short; parts: DieSkin[]; numeric }`, `valueOf(r)`, `hundred(n)`, `reckon(values, op, bonus): Reckoning | null`, `opProblem(op, n)`.
Réutilise : `chance/random.ts` — `rollDice`.
### Tâche T2 — Dés de l'enseignant
`createMyDice(files, deps): MyDice` (`list`, `save`, `copy`, `remove`, `restore`, `onChange`). Réutilise : `platform/library-files.ts` — `createIdbLibraryFiles` ; `platform/image-import.ts` — `sniffImage`, `decodeImage`.
### Tâche T3 — Rendu 3D par habillage
`DrawnDie { skin; pose }` ; une image de numéros par `skin.key`.
### Tâche T4 — Pose du résultat
`placeResult(target, parts, avoid): Promise<readonly string[] | null>`, `freeSpot`. Réutilise : `Engine.runAll`, `layoutRich`.
### Tâche T5 — Table et bandeau
Relance par dé entier, taille du bandeau mesurée avant le jet. Réutilise : `chance/dice/throw.ts` — `throwTries`.
### Tâche T6 — Fenêtre et éditeur
Réutilise : `ui/ClassWindow.tsx` — `ClassWindow` ; `Workspace.pickFiles` ; `renderThumbnail` ; `showToast`.
### Tâche T7 — Essais navigateur
Réutilise : `scripts/essais/commun.mjs`, `gestes.mjs`.
