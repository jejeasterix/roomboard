# État — oh46-maths

Statut : en cours (lot 2 en attente des essais Mac et PC)
Gabarit : lots (lot 1 : M1 à M3 ; lot 2 : M4)
Objectif : Écrire les maths dans RoomBoard au doigt puis au clavier : exposants et indices, symboles, calculatrice posée sur la page, puis éditeur de formule à boutons (MathLive) après ses essais sur iPad et Windows.
Avancement : 1/2 lots clos
Étage : 4 — lot 1 fusionné (PR #128, main 537dee06) ; lot 2 M4 : PR #133 brouillon, non fusionnable avant les essais iPad et Windows — depuis 2026-11-30 05:35
Lot : 1 « M1 à M3 » — 9/9 tâches terminées — depuis 2026-11-29 17:20
Questions à Jérôme : —
Worktree : /home/adminjd/projets/roomboard-wt/oh46-maths   Branche : feat/oh46-maths   Base : origin/main @ dfff1df3
Cadrage : docs/plans/oh46-maths-cadrage.md   Plan(s) : docs/plans/oh46-maths-lot1-PLAN.md

## Référence
Complète (origin/main dfff1df3, verifier.sh sans --e2e) : OK · cargo 1920 passés (cumul des passes) · web 6343 · cli 304 · Wasm principal 1 481 302 o (plafond 1 572 864, marge 91 562) · formats 2 810 364 o

## Compteurs
contre-relecture cadrage 1/2 (4 bloquants corrigés) · relecture plan 0/3 (sautée : délai ; la double relecture de fin de lot la remplace) · vagues sans progrès 0/2 · correctifs de fin 0/2

## Terminé quand
M1 à M3 jouables au doigt puis au clavier (essai navigateur, captures 2x), PR fusionnée dans main avec verifier.sh --e2e : OK ; M4 fusionné, ou branche poussée + PR ouverte non fusionnée avec « Essais à faire au Mac et au PC ».

## Portes
ouvertes : — · passées : départ (PR 102 dd1d7125 et OH45 4aee3080 dans origin/main)

## Pièges trouvés
- verifier.sh lit target/ en dur : pas de CARGO_TARGET_DIR externe.
- Prémisse démentie : M, C, Q, U ne sont plus libres (OH45) ; calculatrice sur N (à revoir).
- Prémisse démentie : MathLive ne rend ni image ni SVG ; formule = PNG ×4 portant sa source, via SVG foreignObject (non essayé sur iPad).
- Chantiers sur les mêmes fichiers : PR 112 (oh1-polices : text-layout.ts, canvas2d.ts, rich-dom.ts), 126, 124, 122, 121, 113 (api.ts, fake-core.ts, roomboard-wasm lib.rs, verifier.sh, cli-essai.mjs).

## Cadrage
38 décisions · 17 hypothèses (8 de niveau 1) · 6 DA · scénarios S1 exposant doigt/PDF · S2 clavier H₂O, Ctrl+= seulement en écriture · S3 rangée de symboles · S4 calculatrice doigt · S5 calculatrice clavier · S6 fichier d'avant + CLI · S7 formule doigt hors réseau (lot 2) · S8 formule clavier + PDF (lot 2) · modules à réutiliser : 21 lignes.

## Tâches (lot 1, toutes dans le worktree partagé, l'une après l'autre)
| id | dépend | titre | subagent | état | essais | commit |
|----|--------|-------|----------|------|--------|--------|
| T1 | — | clé script cœur → liaison TS | concepteur-critique | terminée | 1/3 | 715adbf3 |
| T2 | T1 | dessin exposant/indice | concepteur-critique | terminée | 1/3 | 715adbf3 |
| T3 | T2 | boutons x² x₂, Ctrl+= / Ctrl+Maj+= | implementeur-tdd | terminée | 1/3 | 08283c59 |
| T4 | T3 | rangée de symboles | concepteur-critique | terminée | 1/3 | 194c3624 |
| T5 | T1 | lecteur d'expressions + Wasm | implementeur-tdd | terminée | 1/3 | 715adbf3 |
| T6 | T5 | calculatrice logique pure | implementeur-tdd | terminée | 1/3 | bb149415 |
| T7 | T4,T6 | calque calculatrice, rangement, pose | implementeur-tdd | terminée | 1/3 | 2326ea78 |
| T8 | T7 | Aide et CLI | implementeur-tdd | terminée | 1/3 | 2326ea78 |
| T9 | T8 | essai navigateur, captures | implementeur-tdd | terminée | 1/3 | 96ca82a2 |
- Wasm principal après T5 : 1 507 954 o (+26 652 depuis dfff1df3, dont T1 +1 165) ; marge 64 910 o.
- Relecture adverse lot 1 : aucun bloquant ; 6 points corrigés (81ebfb44). Passe simplify : d6ced271 (jeton --rb-key-l rétabli : ca394784).
- e2e 1 (19:11) : lancé à 3 e2e (OH69 parti à la même seconde ; arrêt refusé par garde-arret) ; rouge réel : apps/cli main.test.ts attendait 4 notes .roomboard (corrigé 9647a07f).
- Tour 2 (reprise 19:32) : lot 2 sauvé et poussé (11d5a4a8) ; origin/main 04914aab (OH1) intégré, conflit d'imports canvas2d.ts résolu par union (488d4248).
- Relecture finale lot 1 : aucun bloquant ; 4 points corrigés (88a3ed2a : focus rendu à la calculatrice, Ctrl+= toujours indice, Entrée désarme la rangée, « Maj : grand pas »). Simplify : aucun changement.
- e2e 3 (20:07, charge 2,67, 1 e2e, 88a3ed2a) : rouge réel personnalisation-1a S5 (Échap de la barre latérale) ; vert sur main ; cause : touches de la rangée en tabindex=-1 trouvées par `main.rb-stages [tabindex]` ; corrigé 44f3c2f0-ish (fix: symbols row keys carry no tabindex) ; essais seuls verts.
- Tour 3 : main 1a066003 puis 4f597187 (OH14) intégrés (14 puis 12 conflits, tout gardé, aucune touche en double, relu : aucun bloquant). Marge Wasm tombée à 36 491 o : lecteur de nombres écrit à la main (33293ca9), marge 54 660 o.
- e2e 6 (03:53, charge 2,28, 4e224b9e) vert ; e2e 7 (04:37, charge 3,58, 89d004d8, OH14 intégré) vert ; fusion du lot 1.

## Lot 2 (M4) au 30/11 05:35
- main 4f597187 (avec le lot 1) intégré (2ca81476) ; correctif polices de l'image figée (cfb56fdd) ; formule-navigateur : OK seul (38 ok) ; captures formule-*.png.
- Restes : essais iPad et application Windows (docs/essais/formule-mac-pc.md), puis verifier.sh --e2e et fusion ; taille de la formule posée à revoir ; vitest complet par suite-vm.
