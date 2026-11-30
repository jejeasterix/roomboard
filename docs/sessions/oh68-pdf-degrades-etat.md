# État — oh68-pdf-degrades

Statut : en cours
Gabarit : chantier (20 tâches, un lot, toutes partagées et séquentielles dans le clone)
Objectif : Un PDF importé en éléments modifiables garde ses dégradés, ses motifs et ses détourages, au lieu de les aplatir ou de les perdre.
Avancement : 12/18 (T12, T13 retirées) tâches terminées
Étage : 3 (vague 2) — depuis 2026-11-30 06:31
Questions à Jérôme : —
Worktree : /home/adminjd/.cache/tmp/oh68-clone   Branche : feat/oh68-pdf-degrades   Base : origin/main @ 4f597187
Branche principale locale au lancement : 4f597187
Cadrage : docs/plans/oh68-pdf-degrades-cadrage.md   Plan(s) : docs/plans/oh68-pdf-degrades-PLAN.md

## Référence
Complète (origin/main 4f597187, verifier.sh sans --e2e) : verifier.sh : OK — log ~/.cache/tmp/oh68-ref.log
Marge Wasm principal : 63 147 o (1 509 717 / 1 572 864), arrêt sous 40 960 o

## Compteurs
contre-relecture cadrage 1/2 · relecture plan 1/3 (3 bloquants corrigés) · vagues sans progrès 0/2 · correctifs de fin 0/2

## Terminé quand
corpus de 4 PDF au moins fidèle (SSIM ≥ avant) · dégradé linéaire et radial + détourage dans le cœur (Rust, TS, faux cœur), anciens fichiers identiques · motif non porté = image de repli · essai navigateur · captures · verifier.sh --e2e OK · PR mergée dans main

## Portes
ouvertes : — · passées : porte humaine levée par le brief (go « Go pour les gros chantier », 29/11)

## Cadrage
37 décisions, 23 hypothèses (8 de niveau 1). Scénarios S1 fond dégradé LibreOffice · S2 dégradés Chromium natifs · S3 couleur remplace dégradé + annuler · S4 image détourée cercle et logo à trou · S5 motif en image, CLI en couleur unie, ancien fichier identique.

## Pièges trouvés
- `apps/web/src/wasm-formats/` du clone date de 04:22 (avant la fusion d'OG92) : `container.contract.test.ts` « constat T13 » rouge en local seulement ; `verifier.sh` régénère le module.
- LibreOffice n'écrit aucun dégradé natif (128 bandes sous détourage) : reconnaissance des bandes (D17). Chromium (Playwright) fournit les formes natives.
- L'export PDF n'écrit aucun fond de page.
- Budget Wasm réel ≈ 7,5 Ko si OH46 (PR 128) et OH13 arrivent avant ; OG92 (PR 131) aussi sur cœur/pont/faux cœur. Ordre des coupes : linéaire, puis détourage passe en TS, puis radial en repli.

## Tâches
| id | état | commit vert | preuve rejouée |
|---|---|---|---|
| T1 | terminée | 5cee87b4 | fabrique-pdf.test.ts 8 tests verts, 8 PDF |
| T2 | terminée (T2b) | 5534f6dc | attente-pdf + ssim 14 tests verts rejoués ; SSIM avant sur les 9 PDF |
| T3 | terminée | 5bd0f95d | gradient.test.ts 8 tests verts rejoués |
| T4 | terminée | 3b5a8b0d | degrades.rs 10 tests ; core 788 ; clippy ; Wasm +3 688 o |
| T5 | terminée (relue) | 714e60c4 | contrat OH68 13 tests rejoués ; wasm.sh rejoué MARGE 42 187 o |
| T6 | terminée | 3ad7b752 | canvas2d + line-edit 189 tests rejoués |
| T7 | terminée (relue) | 6b3805d3 | formats gradient 4 tests + record-ctx 18 rejoués ; formats +2 052 o |
| T8 | terminée | 4ed9c0ab | pdf-objects/board/tables 95 tests rejoués |
| T9 | terminée | 77897aa4 | board-list + board-io 85 tests rejoués |
| T10 | terminée | 4741aa02 | 121 tests rejoués ; chrome/diapo SSIM 0,0607 → 0,9443 |
| T11 | terminée (relue, 2 corrections) | 71de9f2f | steps/board/tables rejoués ; lo/diapo SSIM 0,9644 → 0,9924, éléments 268 → 4 ; findSteppedGradients 203 → 42 ms |
| T12 | retirée (coupe 2 de D34) | — | budget Wasm : 1 227 o restants |
| T13 | sans objet (coupe 2 de D34) | — | — |
| T14 | terminée | 6364131d | clip-convex 9 tests rejoués |
| T15 | à faire | — | — |
| T16 | à faire | — | — |
| T17 | à faire | — | — |
| T18 | à faire | — | — |
| T19 | à faire | — | — |
| T20 | à faire | — | — |

## Point de reprise
- Tour 2 commencé 07:28 ; main fusionné (7e8fd6c8). Cause du blocage : 5 PDF image sans texte partaient en « scan » (D18 d'OG99, `pdf-editable.ts:127`) ; script corrigé (`attente-pdf.mjs`) et titre ajouté aux PDF du corpus (décision orchestrateur). Suite : T3.
- Consignes communes des tâches : `~/.cache/tmp/oh68-consignes.md`. Base avant : `~/.cache/tmp/oh68-dist-avant`.

## Constats d'architecture
couplage · core · apps/web/src/core/gradient.ts:7 · `core/gradient.ts` importe `rgbOf`/`hexOf` de `platform/board-list.ts` (seul import core → platform ; sans cycle à l'exécution, board-list n'importe que des types de core)

## Mineurs de relecture (non corrigés)
- T7 : matrice de dégradé non bornée (`gradient.ts:20`) : un fichier forgé à 1e39 fait échouer l'export entier (trou partagé avec la matrice d'une forme, pas une régression) ; opacité des arrêts sans test Rust ; offsets du flux non validés (`pdf.rs:309-317`, inatteignable).

## Hypothèses à revoir
- Coupe 2 de D34 appliquée par l'orchestrateur (marge 42 187 o après T5, T12 demandait 3 000 o, arrêt sous 40 960 o) : détourage appliqué aux pixels de l'image côté TS (T15, alpha 0 hors contour) ; « détourage enregistré dans le cœur » en reste. Réversible : un module Wasm plus léger ou un plafond relevé par Jérôme rouvrirait T12.
