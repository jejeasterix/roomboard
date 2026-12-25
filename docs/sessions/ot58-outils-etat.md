# État — ot58-outils

Statut : en cours
Gabarit : courte
Objectif : Un enseignant trouve un outil sans connaître son nom, et tout ce qu'il lit lui parle.
Avancement : 4/4 tâches terminées
Étage : 4 — depuis 2026-12-25
Questions à Jérôme : —
Worktree : /home/adminjd/projets/roomboard-wt/ot58-outils   Branche : feat/ot58-outils   Base : origin/main @ de2531d7
Cadrage : docs/plans/ot58-outils-cadrage.md   Plan(s) : docs/plans/ot58-outils-PLAN.md

## Référence
Base = main fusionnée et verte en CI ; suite complète jouée à la clôture.

## Compteurs
vagues sans progrès 0/2 · correctifs de fin 1/2

## Terminé quand
4 tâches · relecture unique sans blocker ni major · verifier.sh complet · CI e2e verte + essais sautés un par un · PR mergée

## Rapport
Relecture unique (Opus) : 2 major trouvés (« Dés » + Entrée lançait le laser ; essai grille-classe lisant une section repliée), corrigés en 1 tour, clos.
`scripts/verifier.sh` complet : OK. Scénarios S1 à S4 : `scripts/essais/ot58-outils-navigateur.mjs` OK. Captures : ~/rapports/ot58-oeil/ (VM).
Restes faibles : la boîte remontée par une recherche ne redescend pas avant sa réouverture ; ouverte au clavier sans bouton visible, elle peut dépasser en bas
pendant la frappe (lu, non essayé) ; la table des familles (`import.ts`) n'a pas de test d'exhaustivité.
