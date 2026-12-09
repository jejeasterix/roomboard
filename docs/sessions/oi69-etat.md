# État — oi69

Statut : en cours
Gabarit : chantier
Objectif : Poser dans le tableau une page web, un code d'intégration collé et un bloc de code HTML, CSS et JavaScript, cloisonnés, jouables au doigt, enregistrés et exportés sans trou.
Avancement : 13/14 tâches terminées (T14 en reste [moyen])
Étage : 4 (clôture, PR #158, e2e en cours) — depuis 2026-12-01 03:35
Questions à Jérôme : —
Worktree : /home/adminjd/.cache/tmp/oi69-clone   Branche : feat/oi69-integration-html   Base : origin/main @ 7c451a46
Branche principale locale au lancement : 7c451a46
Cadrage : docs/plans/oi69-cadrage.md   Plan(s) : docs/plans/oi69-PLAN.md
Borne du lanceur : 2026-12-01 04:09 (arrêt ferme ; pousser à 03:59)

## Référence
Complète (origin/main 7c451a46, verifier.sh sans e2e) : OK — web 7481 · cli 337 · cargo 2127 · CLI : OK
Wasm avant : principal 1 537 725 o (marge 35 139 o, plancher de ce lot 34 115 o) · formats 2 969 805 o

## Compteurs
contre-relecture cadrage 1/2 · relecture plan 1/3 · vagues sans progrès 0/2 · correctifs de fin 0/2

## Tâches
Table complète : docs/plans/oi69-PLAN.md. Exécution dans le clone partagé (worktree propre pour une tâche parallèle).
| id | attend | état | preuve rejouée |
|----|--------|------|----------------|
| T1 | — | terminée | vitest 9 fichiers, 536 tests |
| T2 | — | terminée | coque-csp OK ; controle-hors-ligne OK |
| T3 | T2 | terminée + revue (WebRTC, javascript: masqué) | cargo bloc 6 ; OI69 bloc-hote : OK |
| T4 | T1 | terminée | vitest ciblé 100 ; suite web 1 rouge corrigé |
| T5 | T4 | terminée | web-frames 24 |
| T6 | T2,T3,T5 | terminée | S1 : OK, S2 : OK (après correctifs) |
| T7 | T3,T5 | terminée + revue (départ, liens en pause, délai) | vitest 1726 (web, app, éditeur) |
| T8 | T4,T7 | terminée | CodeBlockEditor 14 |
| T9 | T6,T8 | terminée (+ correctifs pose active, Aide) | S1-S3 OK ; S4 OK seul, rejeu en cours |
| T10 | T1 | terminée | CLI : OK (ROOMBOARD_OFFICE) ; vitest 24 |
| T11 | T9,T10 | terminée (Aide, S5, captures integration-html et oi69) | S5 : OK ; 3 passes complètes |
| T12 | P4a | terminée | P4a : OK (rejoué) |
| T13 | P4b | terminée | P4b : OK |
| T14 | P4c | non faite → reste [moyen] | — |

## Hors périmètre
- Navigateur complet, connexion à un compte, extensions, barres (OI60, OI61), cadres (OI68), maths (OH48).

## Portes
ouvertes : — · passées : porte humaine levée par le brief (ouvrier CLI, aucune question à Jérôme)

## Pièges trouvés
- P1 : un srcdoc hérite de la CSP du parent (script-src 'self') : page hôte à part (rbbloc / bloc-hote.html).
- P2 : aucun nouveau type d'élément dans le cœur : PNG ordinaire + bloc iTXt (patron formule OH46).
- Chantiers sur les mêmes fichiers : PR 149 (OI61, barres) et PR 133 (OH46, formule).
- Relecture plan : meta refresh d'un bloc en pause (bloquant, corrigé au plan) ; url non https au décodage (T1).

## Relecture finale (01:10)
Aucun bloquant. Corrigés : I1 page reçue en deux temps, I2 éditeur en deux temps, I3 aperçu arrêté à la navigation, m3 classe. Écartés : m1 `frame-src 'self'` (nécessaire au banc qui sert la page hôte à la même origine ; limite écrite), m2 alpha de scène (mesuré par oh29-fluidite à l'e2e).
Suite web complète 01:10 : 349 fichiers, 7711 tests verts (référence 7481).

## Tour 2 (02:48 →)
- origin/main intégré deux fois : OI61 (7a1bfdfe, 5 conflits de listes), OI77 (8ad059b9, 6 conflits de listes) ; « Reconnaître le texte » masqué sur un élément web.
- Suite web 7 948 verts ; essais OI69 (S1-S5, P4a, P4b, bloc-hôte), OI61, OI77 verts seuls.
- Rouges intermittents : bloc-hôte 3c (cause : `depart` délivré sans source, 1/30 sous charge, limite réelle, 3 rejeux seuls verts ; essai absent de main) ; S4 filechooser (cause non trouvée, 3 passes vertes) ; S4 témoin (attente de condition ajoutée).
- Relecture du changé : 1 majeur (bande sur l'avertissement) corrigé, mineurs corrigés.
- PR #158 ouverte. e2e lancé 03:35 (charge 5,93, 2 autres e2e, 4 ouvriers), tête 48b0b273.

## Tour 3 (06:06 →)
- OH49 intégré (d30d8995 ; 5 conflits de listes et `engine.ts` : `runAll` d'OI69 et `replaceElement` d'OH49 gardés).
- Seize essais rejoués seuls sur d30d8995, tous verts (oh12, oh13, instruments, maths, géométrie, nombres, oh14, clic-fantôme, réglages-design, imports lot 5, oh15, solides, oi69 ×4).
- Comptes 11 → 13 dans oh12, oh14, oh15 : les deux vignettes ajoutées sont « Page web » et « Bloc de code » d'OI69 (`class-tools.ts`).
- Relecture du delta : majeur (double toucher sur « Activer » atteignant « Oui ») corrigé ; « Oui » armé par un appui reçu sur lui, ou activation sans pointeur ; lecture de page OI77 exclut les éléments web ; focus rendu après « Annuler ».
- e2e 3 lancé 06:22 (charge 1,40, 0 autre e2e, 1 ouvrier), tête eb610124.
