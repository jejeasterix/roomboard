# Plan — OT37, trouver et comprendre

> Exécution : étage 3 de nouvelle-feature — la session qui a cadré exécute.

Spec : `docs/plans/ot37-trouver-comprendre-cadrage.md`. Toutes les tâches sont faites par la session, dans l'ordre, un test rouge puis vert chacune
(`npx vitest run <fichier>` dans `apps/web`).

| id | titre | dépend de | fichiers touchés (tests compris) | preuve | scénario |
|----|-------|-----------|------------------|--------|----------|
| T1 | Aimant et grille séparés | — | engine/engine.ts (`toggleMagnet`), ui/panel-hosts, GridPanel, item-state, Toolbar, App, toolbar, toolbar-profiles, icons | App.test, Toolbar.test, engine.test | S2 |
| T2 | Profil « Simple » et « Couleurs » | T1 | toolbar, toolbar-profiles, Toolbar, rb.css | toolbar-profiles.test, Toolbar.test | S1 |
| T3 | Menu : Exporter, Profil, hauteur | T2 | MenuBar, toolbar-profiles, rb.css | MenuBar.test | S3 |
| T4 | Texte à un seul endroit | — | FormatRow, OptionsPanel, tool-options | Toolbar.test, OptionsPanel.test | S4 |
| T5 | Symboles derrière « √ » | T4 | MathSymbolsRow, FormatRow, device-settings, App | MathSymbolsRow.test, device-settings.test | S4 |
| T6 | Outil Tableau | T4 | Toolbar, table-picker, rb.css | table-picker.test, Toolbar.test | S6 |
| T7 | Réglages et Diagnostic | — | SettingsPanel, engine/settings, settings.css, docs/essais/os17-essais-fluidite.md | SettingsPanel.test, settings.test | S5 |
| T8 | Petits écrans (820, 960 × 540) | T2 | rb.css, island-place | mesure au navigateur | S1 |
| T9 | Essai navigateur OT37 et essais anciens | T1 à T8 | scripts/essais | essai vert | S1 à S6 |
| T10 | « Bloc de code » hors de la boîte | OT58 | class-tools, tool-search | class-tools.test | — |
| T11 | Un mot par chose (C20) | OT58, tous | libellés, aide, notes | vocabulaire, essai de mots | — |
| T12 | États OT35 et OT36 à « terminé » | — | docs/sessions | — | — |
