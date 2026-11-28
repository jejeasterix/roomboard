# État — oh1-polices

Statut : en cours
Gabarit : chantier
Objectif : Un texte importé dont la police manque garde sa mise en page, grâce à des polices libres de même largeur que RoomBoard livre et substitue d'elles-mêmes, chargées à la demande.
Étage : 1 — depuis 2026-11-28 23:35
Questions à Jérôme : —
Worktree : /home/adminjd/projets/roomboard-wt/oh1-polices   Branche : feat/oh1-polices   Base : origin/main @ 7e37abf9
Branche principale locale au lancement : 6224b009
Cadrage : docs/plans/oh1-polices-cadrage.md   Plan(s) : docs/plans/oh1-polices-PLAN.md

## Référence
Rapide : —
Complète (origin/main @ 7e37abf9, verifier.sh --e2e) : Rust vert (fmt, clippy, cargo test) ; apps/cli 5 échecs sur délai sous charge 20 (model3d, pdf, main, pdf-node : zone OH38, fusionnée depuis en aba91e75) ; apps/web interrompu par pnpm (SIGTERM), non mesuré.

## Compteurs
contre-relecture cadrage 1/2 · relecture plan 0/3 · vagues sans progrès 0/2 · correctifs de fin 0/2

## Terminé quand
polices.pdf et un .pptx fabriqué en Calibri gardent leurs coupures de ligne après import (mesuré avant et après) · double relecture sans bloquant · verifier.sh --e2e : OK sur la tête intégrée · PR fusionnée dans main

## Portes
ouvertes : — · passées : —

## Pièges trouvés
- Prémisse démentie : la table de polices est créée par OG99 (core/fonts.ts, branche locale feat/og99-pdf-modifiable, non poussée). Décision : base = origin/main + commit OG99 T1 fe132635 ; partie PDF en dernière vague après fusion d'OG99.
- Le .pptx passe par LibreOffice (fond en lecture seule) ; LibreOffice de la VM n'a pas Carlito → profil jetable avec polices livrées (H1-8 à prouver en tête).
- Liberation de pdfjs-dist = 1.07.4 GPL ; on livre 2.1.5 OFL.
- Chantiers sur les mêmes fichiers : OG99 (fonts.ts, workspace.ts, main.ts, rb.css), PR #99 (canvas2d.ts, App.tsx), #102, #93, #90 (rb.css, THIRD_PARTY_NOTICES.md, verifier.sh), #92 (verifier.sh).
