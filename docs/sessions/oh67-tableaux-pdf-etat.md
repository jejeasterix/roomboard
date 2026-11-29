# État — oh67-tableaux-pdf

Statut : en cours
Gabarit : chantier (provisoire)
Objectif : un tableau d'un PDF importé en éléments modifiables s'ouvre comme un tableau de RoomBoard, avec ses cases et leur texte, sans perte pour un tableau douteux.
Avancement : —
Étage : 2 — depuis 2026-11-29 11:48
Lot : —
Tâche : —
Questions à Jérôme : —
Worktree : /Users/jeromedenis/.cache/tmp/oh67-clone (Mac, édition) · VM ~/.cache/tmp/oh67-clone (builds, tests, mesures)   Branche : feat/oh67-tableaux-pdf   Base : origin/main @ 466e7baf
Cadrage : docs/plans/oh67-tableaux-pdf-cadrage.md   Plan(s) : docs/plans/oh67-tableaux-pdf-PLAN.md

## Référence
Mesure avant (SSIM, éléments, temps) : à faire sur la VM, base 466e7baf.

## Compteurs
contre-relecture cadrage 1/2 · relecture plan 0/3 · vagues sans progrès 0/2 · correctifs de fin 0/2

## Tâches
(étage 2)

## Terminé quand
corpus ≥ 4 PDF à tableaux (grille pleine, lignes seules, cases fusionnées, deux pages) · chaque tableau à grille nette ouvert en élément tableau (C10) avec cases et texte · tableau douteux en traits et boîtes, sans perte · SSIM après ≥ SSIM avant · essai navigateur (case retapée, ligne ajoutée) · captures 2x · verifier.sh --e2e OK sur la tête intégrée · relecture adversariale sans bloquant · PR fusionnée dans main

## Portes
ouvertes : — · passées : porte humaine levée par le brief (go de Jérôme 29/11 08:35 « Go pour les gros chantier »)

## Choix tranchés seul
- Cadrage autonome (porte humaine levée par le brief).
- Clone simple sous ~/.cache/tmp/oh67-clone au lieu d'un worktree (brief) ; édition sur le Mac, synchronisation vers la VM par rsync pour builds et mesures.

## Pièges trouvés
- …

## Notes du coffre à poser
- …

## Cadrage (résumé)
34 décisions, 16 hypothèses (6 de niveau 1), 7 décisions d'architecture, 17 lignes « Modules à réutiliser ». Reconnaissance en TS (platform/pdf-tables.ts), aucun Rust : Wasm inchangé.
Scénarios : S1 grille 4×5 retapée, ligne ajoutée, rouverte, CLI · S2 fusions · S3 deux pages · S4 douteux sans perte · S5 SSIM après ≥ avant, une seule passe.
Prémisses démenties : aucun script SSIM de l'import PDF n'existait ; lignes seules sans colonnes déductibles ; ImportTable à largeur unique (SetTableLineSizes ensuite).
Chantiers voisins : PR 120 (OG91) board-list.ts, pdf-editable.ts, pdf-board.ts, fabriques/pdf.mjs ; PR 112 (OH1) fabriques/pdf.mjs, verifier.sh ; PR 119, 121, 115, 113 verifier.sh.
