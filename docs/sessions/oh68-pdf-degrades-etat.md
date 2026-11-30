# État — oh68-pdf-degrades

Statut : en cours
Gabarit : chantier (20 tâches, un lot, toutes partagées et séquentielles dans le clone)
Objectif : Un PDF importé en éléments modifiables garde ses dégradés, ses motifs et ses détourages, au lieu de les aplatir ou de les perdre.
Avancement : 1/20 (T2 partielle) tâches terminées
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
- LibreOffice n'écrit aucun dégradé natif (128 bandes sous détourage) : reconnaissance des bandes (D17). Chromium (Playwright) fournit les formes natives.
- L'export PDF n'écrit aucun fond de page.
- Budget Wasm réel ≈ 7,5 Ko si OH46 (PR 128) et OH13 arrivent avant ; OG92 (PR 131) aussi sur cœur/pont/faux cœur. Ordre des coupes : linéaire, puis détourage passe en TS, puis radial en repli.

## Tâches
| id | état | commit vert | preuve rejouée |
|---|---|---|---|
| T1 | terminée | 5cee87b4 | fabrique-pdf.test.ts 8 tests verts, 8 PDF |
| T2 | partielle | 1c3c380f | ssim.test.mjs 8/8 rejoué ; SSIM avant sur 4 PDF sur 9, 5 « import bloqué » |
| T3 | à faire | — | — |
| T4 | à faire | — | — |
| T5 | à faire | — | — |
| T6 | à faire | — | — |
| T7 | à faire | — | — |
| T8 | à faire | — | — |
| T9 | à faire | — | — |
| T10 | à faire | — | — |
| T11 | à faire | — | — |
| T12 | à faire | — | — |
| T13 | à faire | — | — |
| T14 | à faire | — | — |
| T15 | à faire | — | — |
| T16 | à faire | — | — |
| T17 | à faire | — | — |
| T18 | à faire | — | — |
| T19 | à faire | — | — |
| T20 | à faire | — | — |

## Point de reprise (fin du tour 1, 2026-11-30 06:31)
- Fait : cadrage, plan relu (20 tâches), T1 (corpus : `~/.cache/tmp/oh68-corpus/lo` et `/chrome`, plus `degrades.pdf`), T2 partielle (tableau avant dans `docs/essais/oh68-pdf-degrades.md`, Wasm principal 1 509 717 o, `wasm.sh` après fusion de main : MARGE 54 660 o ; H19 tenue sur les 9 PDF).
- Bloquant de mesure : `scripts/essais/oh67-pdf-ssim.mjs` ne finit pas sur 5 PDF (lo/forme-motif, lo/image-cercle, lo/logo-detourage, chrome/image-cercle, chrome/logo-detourage). Cause probable non vérifiée : page sans élément extrait → pas de mesure `pdf-pose p<n>` → attente de 600 s. À faire en premier au tour 2 : tâche T2b (diagnostic systematic-debugging, correction du script de mesure seulement, mesure avant complète sur `~/.cache/tmp/oh68-dist-avant`), puis T3.
- Fait notable : chrome/diapo-fond-degrade SSIM avant 0,0607 (fond dégradé perdu).
- Agents : planificateur ab70a0a483836c357 ; consignes communes des tâches `~/.cache/tmp/oh68-consignes.md` (hors dépôt, à recréer si absent).
- Base « avant » : `~/.cache/tmp/oh68-dist-avant` (build de 4f597187) à garder pour T20.
