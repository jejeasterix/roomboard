# OS17 — plan

| id | tâche | dépend | fichiers touchés |
|----|-------|--------|------------------|
| T1 | réglages neufs, adresse, section « Essais de fluidité » | — | engine/settings.ts, ui/SettingsPanel.tsx, leurs tests, scripts/essais/reglages-design-navigateur.mjs |
| T2 | rendu : effacement au trait, surligneur, scène opaque, aperçus de geste | T1 | engine/render/canvas2d.ts, tests |
| T3 | montage : options de rendu, surface réduite, plein écran | T1, T2 | app/board-session.ts, app/render-trials.ts, main.ts |
| T4 | banc `--essais`, fiche d'essai, essai navigateur | T3 | scripts/essais/, docs/essais/os17-essais-fluidite.md |
