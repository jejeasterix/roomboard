# OT75 — Plan

> Exécution : étage 3 de nouvelle-feature — la session qui a cadré exécute.

Spec : `docs/plans/ot75-aide-illustree-cadrage.md`

| id | titre | dépend de | fichiers touchés | worktree | qui | preuve | scénario |
|----|-------|-----------|------------------|----------|-----|--------|----------|
| T1 | Pièces et dessins, table exhaustive | — | `ui/help/pieces.ts`, `ui/help/pictures.ts`, `ui/help/pictures.test.ts` | partagé | session | `pictures.test.ts` rouge puis vert | S1, S4 |
| T2 | Boutons et touches dessinés | — | `ui/help/buttons.ts`, `ui/help/HelpText.tsx`, `HelpText.test.tsx` | partagé | session | `HelpText.test.tsx` rouge puis vert | S1 |
| T3 | Panneau, icônes de section, styles | T1, T2 | `ui/HelpPanel.tsx`, `ui/help.css`, `ui/rb.css`, `HelpPanel.test.tsx` | partagé | session | `HelpPanel.test.tsx` rouge puis vert | S1 à S3 |
| T4 | Textes exacts, gestes de base | — | `ui/shortcuts.ts`, `grid-gestures.test.ts` | partagé | session | tests, mots cherchés inchangés | S2, S4 |
| T5 | Essai navigateur, captures, poids | T1 à T4 | `scripts/essais/ot75-aide-illustree-navigateur.mjs`, `scripts/verifier.sh` | partagé | session | essai vert, captures regardées | S1 à S4 |
