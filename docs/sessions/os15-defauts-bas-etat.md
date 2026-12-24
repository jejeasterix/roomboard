# État — os15-defauts-bas

Statut : en cours
Gabarit : lots
Objectif : Les défauts bas du web relevés par la revue OR90 sont corrigés ou écartés avec leur raison.
Avancement : 0/4 lots clos
Étage : 4 — depuis 2026-12-24 08:44
Questions à Jérôme : —
Worktree : /home/adminjd/projets/roomboard-wt/os15-w (W), ../os15-px, ../os15-e, ../os15-restes   Base : origin/main @ 338cbab3
Cadrage : docs/plans/os15-defauts-bas-cadrage.md   Plan(s) : docs/plans/os15-defauts-bas-PLAN.md

## Référence
Complète (origin/main @ 338cbab3) : CI run 51534397667 en cours au lancement ; verte sur la fusion précédente (PR 230).

## Compteurs
vagues sans progrès 0/2 · correctifs de fin 0/2

## Terminé quand
quatre PR fusionnées, chacune avec relecture sans blocker ni major et CI verte ; tableau par identifiant au rapport.

## Rapport
Quatre lots réunis dans la PR 244 (une seule CI) ; PR 240, 241, 243 marquées fusionnées avec elle. Relectures : deux passes par lot, aucun blocker ni major ouvert.
Abandonnés : P1-2, E1-5, W1-11 ; W1-6 réduit à un avis ; L2-7 et W2-8 déjà faits ; oi68 non cherché (aucun « REPOSÉ » en CI).

## Notes du coffre à poser
Chemin : 02_Decisions/2026-12-24-roomboard-fichier-deja-ouvert-avis-seul.md
---
id: 2026-12-24-roomboard-fichier-deja-ouvert-avis-seul
type: decision
summary: RoomBoard, rouvrir un fichier déjà ouvert crée un second onglet avec un avis, sans réutiliser ni recharger le premier (prise par l'agent).
created: 2026-12-24
status: actif
evidence: apps/web/src/app/workspace.ts (openFile), PR 243 de jejeasterix/roomboard, revue OR90 W1-6
---
Réactiver l'onglet montrait une version périmée ; le recharger perdait du travail ou l'historique d'annulation (deux relectures). Le second onglet montre la version du disque, l'avis dit que le dernier enregistré écrase l'autre.

Chemin : 04_Pieges/2026-12-24-essai-rouge-boucle-sans-fin-orpheline.md
---
id: 2026-12-24-essai-rouge-boucle-sans-fin-orpheline
type: piege
summary: L'essai rouge d'une boucle sans fin laisse un worker vitest orphelin que la garde d'arrêt refuse de tuer.
created: 2026-12-24
status: actif
evidence: vitest run charts/chart-paint.test.ts -t E3-8 sous timeout ; worker resté à 97 % d'un cœur plus de 4 h ; refus de la garde garde-arret
---
`timeout` tue le lanceur, pas le worker vitest, dont la boucle synchrone ignore le délai du test. Pour prouver un rouge de ce genre : `timeout -k`, ou lancer par `detache.cjs lancer --` pour pouvoir l'arrêter.
