# État — oh1-polices

Statut : en cours
Gabarit : chantier
Objectif : Un texte importé dont la police manque garde sa mise en page, grâce à des polices libres de même largeur que RoomBoard livre et substitue d'elles-mêmes, chargées à la demande.
Avancement : 12/13 tâches terminées
Étage : 3 (vague 6, T12 attend OG99) — depuis 2026-11-29 02:00
Questions à Jérôme : —
Worktree : /home/adminjd/projets/roomboard-wt/oh1-polices   Branche : feat/oh1-polices   Base : origin/main @ 7e37abf9
Branche principale locale au lancement : 6224b009
Cadrage : docs/plans/oh1-polices-cadrage.md   Plan(s) : docs/plans/oh1-polices-PLAN.md

## Référence
Rapide : —
Complète (origin/main @ 7e37abf9, verifier.sh --e2e) : Rust vert (fmt, clippy, cargo test) ; apps/cli 5 échecs sur délai sous charge 20 (model3d, pdf, main, pdf-node : zone OH38, fusionnée depuis en aba91e75) ; apps/web interrompu par pnpm (SIGTERM), non mesuré.

## Compteurs
contre-relecture cadrage 1/2 · relecture plan 1/3 · vagues sans progrès 0/2 · correctifs de fin 1/2

## Tâches
| id | dépend | état | essais | commit vert | preuve rejouée |
|----|--------|------|--------|-------------|----------------|
| T1 | — | terminée | 1/3 | 550f0792 | fonts-sources 6 tests ; hors ligne 32 cas |
| T2 | — | terminée | 1/3 | 1980200b | fonts+text-layout+text-editor 79 tests |
| T3 | T1,T2 | terminée | 1/3 | 3576e2f4 | fabrique-ttf + fonts-sources 10 tests |
| T4 | — | terminée | 1/3 | 6d70a9ea | fabrique-office 1 test ; H1-10 confirmée (+Carlito) |
| T5 | T2 | terminée | 1/3 | 72fc20c1 | font-loader 9 tests |
| T6 | T2 | terminée | 1/3 | adb13726 | canvas2d 141 tests ; relecture immédiate : 0 bloquant, 3 mineurs, 1 simplification |
| T7 | T2 | terminée | 1/3 | fc09a605 | 4 fichiers 30 tests |
| T8 | T1,T4 | terminée | 1/3 | 3024ad40 | office::tests 28, coque_c16 9, office-node 22 |
| T9 | T5,T6,T7 | terminée | 1/3 | da5bc29d | workspace + App 284 tests ; tsc muet |
| T10 | T3,T4,T8,T9 | terminée | 1/3 | 6cdc2eb0 | essai --office « OH1 polices : OK » rejoué ; fabrique-tableaux 4 tests |
| T11 | T10 | terminée | 1/3 | e4e1de1a | 3 PNG 2x (2560×1800, 1120×180) regardés |
| T13 | T1-T11 | terminée | 1/3 | 3258b240 | corrections de fin de lot ; 350 tests ciblés |
| T12 | T11 + OG99 dans main | à faire | 0/3 | — | — |

## Terminé quand
polices.pdf et un .pptx fabriqué en Calibri gardent leurs coupures de ligne après import (mesuré avant et après) · double relecture sans bloquant · verifier.sh --e2e : OK sur la tête intégrée · PR fusionnée dans main

## Portes
ouvertes : — · passées : —

## Pièges trouvés
- Prémisse démentie : la table de polices est créée par OG99 (core/fonts.ts, branche locale feat/og99-pdf-modifiable, non poussée). Décision : base = origin/main + commit OG99 T1 fe132635 ; partie PDF en dernière vague après fusion d'OG99.
- Le .pptx passe par LibreOffice (fond en lecture seule) ; LibreOffice de la VM n'a pas Carlito → profil jetable avec polices livrées (H1-8 à prouver en tête).
- Liberation de pdfjs-dist = 1.07.4 GPL ; on livre 2.1.5 OFL.
- Chantiers sur les mêmes fichiers : OG99 (fonts.ts, workspace.ts, main.ts, rb.css), PR #99 (canvas2d.ts, App.tsx), #102, #93, #90 (rb.css, THIRD_PARTY_NOTICES.md, verifier.sh), #92 (verifier.sh).

## Fin du lot (T1-T11, T13)
- Double relecture sur 3e3c0947 : conformité 0 bloquant (3 mineurs), qualité 0 bloquant (2 mineurs, 2 simplifications) ; relecture T2/T6 : 3 mineurs, 1 simplification. Tous corrigés en T13, sauf la ligne coque_c16 de la carte (consignée ici : T8 ajoute 2 tests à crates/roomboard-shell/tests/coque_c16.rs).
- Jugement impeccable du bandeau : orphelin « de / même largeur. » → text-wrap: balance ; 4 px entre avis.
- verifier.sh --e2e sur 3e3c0947 : Rust vert, CLI 300, web 5330, tailles 1 459 713 o / 2 807 294 o ; arrêt sur C8 pot zones (médiane 54 ms > 50, charge 16). C8 rejoué : tête 33 et 28 ms OK, main (dist-avant 2cad0259) 34 et 29 ms OK → charge, pas OH1. À rejouer en entier sur la tête finale.
- Coque Tauri non compilée sur la VM (H2-8) : à vérifier sur PC/Mac.
