# OT74 — Plan
> Exécution : étage 3 de nouvelle-feature — la session qui a cadré exécute.

**Spec** : `docs/plans/ot74-taille-barre-cadrage.md`

| id | titre | dépend de | fichiers touchés | worktree | qui | preuve | scénario | section |
|----|-------|-----------|------------------|----------|-----|--------|----------|---------|
| T1 | donnée du profil | — | `toolbar.ts`, `profile-edit.ts`, leurs tests | partagé | session | vitest ≥ 1 test « OT74 » | S1, S2 | #t1 |
| T2 | mesures et place | T1 | `island-place.ts`, `Island.tsx`, `App.tsx`, `rb.css`, `camera.ts`, `board-session.ts`, leurs tests | partagé | session | vitest ≥ 1 test « OT74 » | S2, S3 | #t2 |
| T3 | curseur | T1 | `ProfileEditor.tsx`, `rb.css`, test | partagé | session | vitest ≥ 1 test « OT74 » | S1, S4 | #t3 |
| T4 | essai navigateur et captures | T2, T3 | `scripts/essais/ot74-taille-barre-navigateur.mjs`, `verifier.sh`, `charte.md` | partagé | session | « OT74 : OK » | S1 à S4 | #t4 |
| T5 | restes d'OT37 | T4 | selon reproduction | partagé | session | test par reste gardé | S3 | #t5 |

### Tâche T1 — donnée du profil
Produit `toolbarPx?: number`, `TOOLBAR_PX = { min: 44, max: 96, step: 4 }`, `setToolbarPx(p, px)`. Réutilise : `profile-edit.ts` — `resetToolbars`.
### Tâche T2 — mesures et place
Produit `barMetrics(px)`, `fitBarPx(want, bar, room)`, `Placed.px`, `IslandBox.sized`. Réutilise : `island-place.ts` — `BUTTON_PX` ; `camera.ts` — `topBelowIslands`.
### Tâche T3 — curseur
Consomme `setToolbarPx`. Curseur natif de 48 px de haut, nom lu, valeur en %.
### Tâche T4 — essai navigateur et captures
Réutilise : `commun.mjs` — `clashes`, `serve` ; `gestes.mjs` — `newPage`.
### Tâche T5 — restes d'OT37
Reproduire d'abord ; abandonner ce qui n'est pas court.
