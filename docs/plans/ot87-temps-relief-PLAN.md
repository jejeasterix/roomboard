# OT87 — Plan

> Exécution : étage 3 de nouvelle-feature — la session qui a cadré exécute.

**Spec** : `docs/plans/ot87-temps-relief-cadrage.md`

| id | titre | dépend de | fichiers touchés | qui | preuve | scénario |
|----|-------|-----------|------------------|-----|--------|----------|
| T1 | Logique : tours, intervalles, séance, son, fichier | — | `time/*`, `app/time-session*`, `app/fenetres-file*`, `platform/chime*` | session | vitest de ces fichiers | S1 à S4 |
| T2 | Boîtier, chronomètre, intervalles | T1 | `ui/TimeWindow*`, `ui/TimeCoach.tsx`, `ui/TimeIntervals.tsx`, `ui/time.css`, `ui/App.tsx` | session | `TimeWindow.test.tsx` | S1, S2 |
| T3 | Horloge, minuteur, sablier | T1 | `ui/TimeDial.tsx`, `ui/Hourglass.tsx`, `ui/time.css` | session | `TimeDial.test.tsx`, captures | S5 |
| T4 | Aide, recherche | — | `ui/shortcuts.ts`, `ui/tool-search.ts` | session | `ClassToolsSheet.test.tsx` | S1 |
| T5 | Essais navigateur, 0.1.4, coût au stylet, captures | T1 à T4 | `scripts/essais/*`, `scripts/verifier.sh` | session | essais, mesures | S1 à S5 |
