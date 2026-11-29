# État — oh67-tableaux-pdf

Statut : en cours
Gabarit : chantier (provisoire)
Objectif : un tableau d'un PDF importé en éléments modifiables s'ouvre comme un tableau de RoomBoard, avec ses cases et leur texte, sans perte pour un tableau douteux.
Avancement : 11/11 tâches + T12, T13, deux relectures, simplify faits ; e2e de la tête finale et fusion à faire
Étage : 4 — depuis 2026-11-29 20:55 (arrêt de tour 22:40)
Lot : —
Tâche : —
Questions à Jérôme : —
Worktree : /Users/jeromedenis/.cache/tmp/oh67-clone (Mac, édition) · VM ~/.cache/tmp/oh67-clone (builds, tests, mesures)   Branche : feat/oh67-tableaux-pdf   Base : origin/main @ 466e7baf
Cadrage : docs/plans/oh67-tableaux-pdf-cadrage.md   Plan(s) : docs/plans/oh67-tableaux-pdf-PLAN.md

## Référence
Mesure avant (SSIM, éléments, temps) : à faire sur la VM, base 466e7baf.

## Compteurs
contre-relecture cadrage 1/2 · relecture plan 1/3 · vagues sans progrès 0/2 · correctifs de fin 0/2

## Tâches
Table : docs/plans/oh67-tableaux-pdf-PLAN.md (11 tâches, séquentielles, clone partagé). T1 : rouge cad964f6, vert 152617ad, preuve rejouée (4 fichiers, 59 tests, tsc 0) ; relecture : 3 défauts (alignement plein, coût quadratique, mineurs) renvoyés, même essai. Corrigé bd87961c (69 tests rejoués). T2 : 30c8a9a2 + 6c743b18, relu, 61 tests rejoués. T3 : 791f8002, 67 tests rejoués (6 OH67). T4 : 723e722b, 39 tests rejoués (6 OH67), suite web 6101 tests rapportée. T5 : 24d01324, 37 tests CLI + CLI : OK rejoués. T6 : 87424100, ssim.test 3/3, verifier-e2e.test OK rejoués. T7 : 30ae141a, corpus 6 PDF rejoué (grille-pleine 4x5, deux-pages 2, diapo 1, douteux/fusions/lignes-seules 0). T8 : b643c8cd, essai navigateur --corpus 26 ok, code 0 rejoué.

## Terminé quand
corpus ≥ 4 PDF à tableaux (grille pleine, lignes seules, cases fusionnées, deux pages) · chaque tableau à grille nette ouvert en élément tableau (C10) avec cases et texte · tableau douteux en traits et boîtes, sans perte · SSIM après ≥ SSIM avant · essai navigateur (case retapée, ligne ajoutée) · captures 2x · verifier.sh --e2e OK sur la tête intégrée · relecture adversariale sans bloquant · PR fusionnée dans main

## Portes
ouvertes : — · passées : porte humaine levée par le brief (go de Jérôme 29/11 08:35 « Go pour les gros chantier »)

## Choix tranchés seul
- Cadrage autonome (porte humaine levée par le brief).
- Clone simple sous ~/.cache/tmp/oh67-clone au lieu d'un worktree (brief) ; édition sur le Mac, synchronisation vers la VM par rsync pour builds et mesures.

## Pièges trouvés
- Le faux cœur (fake-core.ts) ne relit pas ha, va ni la bordure des cases après saveParts/loadParts (T3).
- pdf.js insère des tronçons blancs entre deux textes d’une ligne : blancs de bord retirés des cases (T1).
- Interligne Writer 1,15 : une case de 4 lignes ou plus peut devenir douteuse (garde par ligne, T1) : à surveiller en T7 et T11.

## Notes du coffre à poser
- …

## Cadrage (résumé)
34 décisions, 16 hypothèses (6 de niveau 1), 7 décisions d'architecture, 17 lignes « Modules à réutiliser ». Reconnaissance en TS (platform/pdf-tables.ts), aucun Rust : Wasm inchangé.
Scénarios : S1 grille 4×5 retapée, ligne ajoutée, rouverte, CLI · S2 fusions · S3 deux pages · S4 douteux sans perte · S5 SSIM après ≥ avant, une seule passe.
Prémisses démenties : aucun script SSIM de l'import PDF n'existait ; lignes seules sans colonnes déductibles ; ImportTable à largeur unique (SetTableLineSizes ensuite).
Chantiers voisins : PR 120 (OG91) board-list.ts, pdf-editable.ts, pdf-board.ts, fabriques/pdf.mjs ; PR 112 (OH1) fabriques/pdf.mjs, verifier.sh ; PR 119, 121, 115, 113 verifier.sh.

## Où j’en suis (29/11, 22:25, fin du tour Mac)
- Tête c73632f2 (code 687b566c) : intègre origin/main b8c6d6ae (OH69). Conflits : ssim.test.mjs (deux séries gardées), verifier-e2e.test.sh (deux lignes, notre contrôle ssim en double retiré), pdfMeasures en double dans commun.mjs (le nôtre retiré, identique).
- `verifier.sh : OK` sur c73632f2 (VM, clone ~/.cache/tmp/oh67-clone2, 22:05). e2e vert sur a144e95e (avant OH69), 21:44 → 22:22.
- Reste, sur la VM : e2e sur c73632f2 depuis ~/.cache/tmp/oh67-clone2 (contrôle charge 5 min < 6 et `pgrep -fxc "bash scripts/verifier.sh --e2e"` ≤ 1, recopiés dans la PR), puis `git fetch` (main a-t-il touché nos fichiers ?), PR prête, fusion locale `git merge --no-ff`, push ; ménage : ~/.cache/tmp/oh67-clone, oh67-clone2 et ~/.cache/tmp/oh67-* sur la VM (clone et temporaires du Mac déjà retirés).
