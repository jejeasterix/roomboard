# État — oj85-gomme

Statut : en cours
Gabarit : courte
Objectif : Que la paume gomme vraiment sur l'écran interactif (ou qu'on sache pourquoi), qu'une gomme efface un objet entier en un appui, et qu'on puisse effacer toute la page depuis la gomme, avec Ctrl+Z qui rend tout.
Avancement : 0/5 tâches terminées
Étage : 3 (vague 1) — depuis 2026-12-07
Tâche : T1 — Paume : trois doigts sans taille — depuis 2026-12-07
Questions à Jérôme : —
Worktree : /home/adminjd/.cache/tmp/OJ85-gomme/repo   Branche : feat/oj85-gomme   Base : origin/main @ 3506e797
Cadrage : docs/plans/oj85-gomme-cadrage.md   Plan(s) : docs/plans/oj85-gomme-PLAN.md

## Référence
Rapide : verifier.sh court sur origin/main, en cours
Complète : CI de la PR (décision de Jérôme du 04/12)

## Compteurs
vagues sans progrès 0/2 · correctifs de fin 0/2

## Tâches
| id | dépend | fichiers touchés | qui | worktree | état | essais | dernier commit vert | preuve |
|----|--------|------------------|-----|----------|------|--------|---------------------|--------|
| T1 | — | contact.ts, router.test.ts, gomme-paume-navigateur.mjs | session | (partagé) | en cours | 0/3 | — | — |
| T2 | T1 | contact-log.ts, router.ts, board-session.ts, SettingsPanel.tsx, App.tsx | session | (partagé) | à faire | 0/3 | — | — |
| T3 | — | eraser.ts, engine.ts, annotation-page.ts, toolbar-host.ts, toolbar.ts | session | (partagé) | à faire | 0/3 | — | — |
| T4 | T3 | Toolbar.tsx, toast.ts, Toasts.tsx, keys.ts, App.tsx, rb.css, icons.ts | session | (partagé) | à faire | 0/3 | — | — |
| T5 | T1–T4 | oj85-gomme-navigateur.mjs, captures, gomme-paume.md | session | (partagé) | à faire | 0/3 | — | — |

## Terminé quand
toutes les tâches terminées · relecture unique sans blocker ni major ouvert · CI de la PR verte sur la tête intégrée · scénarios S1…S5 réussis · PR fusionnée

## Hypothèses à revoir (niveau 1 d'abord)
Voir § 4 du cadrage (H1 à H9).

## Hors périmètre
- Réglage du seuil de la paume par l'utilisateur ; repli Touch.radiusX ; mode de la gomme gardé sur l'appareil.

## Portes
ouvertes : — · passées : —

## Pièges trouvés
- La déc. 11 d'OG25 (trois doigts exigent une taille) rend la paume impossible sur un écran sans taille de toucher.
- ANNOTATION_REMOTE_ACTIONS ne relaie que undo/redo : toute action nouvelle de la barre doit y être ajoutée pour agir en annotation.
