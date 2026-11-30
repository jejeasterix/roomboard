# État — oh68-pdf-degrades

Statut : en cours
Gabarit : chantier (provisoire)
Objectif : Un PDF importé en éléments modifiables garde ses dégradés, ses motifs et ses détourages, au lieu de les aplatir ou de les perdre.
Avancement : —
Étage : 2 — depuis 2026-11-30 04:31
Questions à Jérôme : —
Worktree : /home/adminjd/.cache/tmp/oh68-clone   Branche : feat/oh68-pdf-degrades   Base : origin/main @ 4f597187
Branche principale locale au lancement : 4f597187
Cadrage : docs/plans/oh68-pdf-degrades-cadrage.md   Plan(s) : docs/plans/oh68-pdf-degrades-PLAN.md

## Référence
Complète (origin/main 4f597187, verifier.sh sans --e2e) : verifier.sh : OK — log ~/.cache/tmp/oh68-ref.log
Marge Wasm principal : 63 147 o (1 509 717 / 1 572 864), arrêt sous 40 960 o

## Compteurs
contre-relecture cadrage 1/2 · relecture plan 0/3 · vagues sans progrès 0/2 · correctifs de fin 0/2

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
