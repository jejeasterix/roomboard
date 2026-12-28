# Plan — ot89-solides-relief

> Exécution : étage 3 de nouvelle-feature — la session qui a cadré exécute.

**Spec** : `docs/plans/ot89-solides-relief-cadrage.md`

| id | titre | dépend de | fichiers touchés | worktree | qui | preuve | scénario | section |
|----|-------|-----------|------------------|----------|-----|--------|----------|---------|
| T1 | Rendu en relief | — | `relief-three.ts`, `model-view-three.ts`, `model-view.ts`, `solids.ts`, tests | partagé | session | vitest `model-view-three`, `solid-light`, `usdz` | S1, S5 | #tache-t1 |
| T2 | Image et débord | T1 | `solid-shadow.ts`, `canvas2d.ts`, `model-frames.ts`, `model-sessions.ts`, écrivains, `thumbnail.ts`, `pdf-export.ts`, tests | partagé | session | vitest `canvas2d`, `model-sessions`, `thumbnail`, `pdf-export` | S2, S3, S4 | #tache-t2 |
| T3 | Essai navigateur, captures | T2 | `solides-navigateur.mjs`, réglages vus à l'œil | partagé | session | `Solides : OK` | S1 à S5 | #tache-t3 |

### Tâche T1 — Rendu en relief
Réutilise : `platform/relief-three.ts` — `reliefScene(blur, samples, light?)`, `fitRelief`, `renderRelief`, `PLASTIC`.
Tests : ombre portée et sol derrière le point le plus reculé ; toile = boîte × 1,3 ; trait proportionnel à la boîte ; matière `PLASTIC` ;
45 % et 8 % (`solid-light.test.ts`) ; relief importé inchangé.
### Tâche T2 — Image et débord
Interface : `SHADOW_MARGIN = 0.3`, `snapshotName(name, shadowed)`, `hasShadow(name)`, `paintedBounds(doc, ids)`.
Tests : ancien nom peint dans la boîte, nouveau dans la boîte × 1,3 ; image vivante et instantané au même rectangle ; export pareil.
### Tâche T3 — Essai navigateur, captures
Terminé quand : S1 à S5 joués sur la version construite, captures regardées à 1920 × 1080 et 1280 × 800.
