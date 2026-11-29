# État — oh69-imports-word

Statut : en cours
Gabarit : chantier (provisoire)
Objectif : Dans la coque, un document Word (DOCX, DOC, ODT) importé arrive en textes et images modifiables, avec le fond figé en repli, sans rien changer sur le web.
Avancement : —
Étage : 2 — depuis 2026-11-29 09:57
Lot : —
Tâche : —
Questions à Jérôme : —
Worktree : /home/adminjd/.cache/tmp/oh69-clone (clone, demandé par le brief)   Branche : feat/oh69-imports-word   Base : origin/main @ 5d664c32
Branche principale locale au lancement : 5d664c32
Cadrage : docs/plans/oh69-imports-word-cadrage.md   Plan(s) : docs/plans/oh69-imports-word-PLAN.md

## Référence
Rapide : non jouée à part (la mesure avant et `verifier.sh` de référence en tiennent lieu)
Complète (origin/main) : PR 109 fusionnée avec `verifier.sh --e2e` vert à 67b9d2af ; rejouée à la clôture si un rouge apparaît

## Compteurs
contre-relecture cadrage 1/2 · relecture plan 0/3 · vagues sans progrès 0/2 · correctifs de fin 0/2

## Terminé quand
coque : DOCX, DOC, ODT s'ouvrent en éléments modifiables · SSIM ≥ 0,76 sur le corpus Word, avant et après · web inchangé (refus gardé) · double relecture sans bloquant · `verifier.sh --e2e : OK` sur la tête intégrée · PR fusionnée dans main

## Portes
ouvertes : — · passées : porte humaine levée par le brief (go « Go pour les gros chantier », 29/11 08:35)

## Cadrage
34 décisions, 16 hypothèses (7 de niveau 1), DA1…DA6, 16 lignes de modules à réutiliser ou étendre (+ coque-simulee.mjs neuf, DA6).
S1 .docx modifiable (boîte, titre réécrit, image déplacée, enregistrer, rouvrir) · S2 trois formats mesurés (SSIM ≥ 0,76, éléments, temps, Wasm) · S3 garder la page ou annuler · S4 repli fond figé, .pptx inchangé, PDF nommé .docx garde le titre PDF · S5 web et CLI inchangés par défaut, e2e OK

## Pièges trouvés
- Prémisse démentie : un échec de LibreOffice ne donne aucun PDF, donc aucun fond figé ; le repli vaut pour PDF → éléments.
- Prémisse démentie : en mode modifiable, l'original Word n'est pas gardé (le cœur ne le porte que sur un fond pdf-page) ; « Modifier dans l'application d'origine » seulement en mode page.
- Prémisse démentie : la coque n'est pas lançable sans build ; build cargo debug (pas de tauri build) puis Broadway, sinon coque simulée.
- Chantiers sur les mêmes fichiers : PR #116 OH29 (session.ts, verifier.sh, document.rs, main.ts), PR #112 OH1 (open-export.ts, workspace.ts, office.rs, main.ts), worktree OG91 (pdf-board.ts, board-list.ts, cli-essai.mjs), PR #115 et #113 (verifier.sh).

## Hors périmètre
- lecteur Word pour le web (autre lot, décision de Jérôme)
