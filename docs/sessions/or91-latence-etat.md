# État — or91-latence

Statut : en cours
Gabarit : courte
Objectif : Écrire, zoomer, glisser et gommer reste aussi rapide sur une page pleine que sur une page vide.
Avancement : 0/7 tâches terminées
Étage : 3 — depuis 2026-12-23 19:44
Questions à Jérôme : —
Worktree : /home/adminjd/projets/roomboard-wt/or91-latence   Branche : feat/or91-latence   Base : origin/main @ a822b372
Cadrage : docs/plans/or91-latence-cadrage.md   Plan(s) : docs/plans/or91-latence-PLAN.md

## Compteurs
vagues sans progrès 0/2 · correctifs de fin 0/2

## Pièges trouvés
- Test « OH49 M14 → → → → rapides » : sur `main` sans le diff, empreinte SHA-256 retardée de 0, 3 ou 10 ms : rouge les
  trois fois (0,25, 0,25, 0 au lieu de 1). Il comptait six tours de boucle ; il attend maintenant la fin des écritures.

## Hors périmètre
- (rien)
