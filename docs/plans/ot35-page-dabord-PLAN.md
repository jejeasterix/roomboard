# OT35 — Plan
> Exécution : étage 3 de nouvelle-feature — la session qui a cadré exécute.

**Spec** : `docs/plans/ot35-page-dabord-cadrage.md`. Preuve de chaque tâche : ses tests vitest (`npx vitest run <fichier>`, N ≥ 1), rouges puis verts ; essai `scripts/essais/ot35-page-dabord-navigateur.mjs` pour S1 à S6.
Tout est fait par la session : `rb.css`, `App.tsx` et `Island.tsx` sont communs à presque toutes les tâches, le parallèle ne passe pas le critère.

| id | titre | dépend de | fichiers touchés | qui | preuve | scénario |
|----|-------|-----------|------------------|-----|--------|----------|
| T1 | Page entière entre les barres, second appui | — | camera, engine, board-session, toolbar-host | session | camera.test, engine.test | S1 |
| T2 | Panneau replié | — | OptionsPanel, tool-options | session | OptionsPanel.test | S2 |
| T3 | Surligneur | — | gesture, router, engine, item-style, toolbar, icons, item-state | session | engine.test, item-style.test, router.test | S3 |
| T4 | Rangée des couleurs et des épaisseurs, doublons retirés | T2, T3 | Toolbar, OptionsPanel, App, toolbar-host | session | Toolbar.test, OptionsPanel.test | S2 |
| T5 | Barre en bas | T1 | device-settings, toolbar, toolbar-profiles, App, Island, island-place | session | Island.test, profile-upgrade.test | S4 |
| T6 | Avis du doigt | — | router, board-session, App | session | router.test | S5 |
| T7 | Onglets | — | TabsBar, island-place, rb.css | session | TabsBar.test | S6 |
| T8 | Défilement fin, poignées | — | rb.css, Island | session | rb-css.test, Island.test | S6 |
| T9 | Restes d'OT34 | — | recovery, ot34-reprise-navigateur | session | recovery.test | — |
| T10 | Essai navigateur, essais existants, captures | T1 à T9 | scripts/essais | session | CI | S1 à S6 |

Interfaces — Réutilise : `createPenTool(ctx, style)` · `fitPage(viewW, viewH, w, h, margin)` · `createPageScrollbar` · `showToast({ text, action })` · `ColorPicker` · `createDeviceSettings` · `CATALOG_ADDITIONS`.
