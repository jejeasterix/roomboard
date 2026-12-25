# État — ot74-taille-barre

Statut : en cours
Gabarit : courte
Objectif : Un enseignant règle au curseur la taille de sa barre d'outils et voit le résultat tout de suite.
Avancement : 0/5 tâches terminées
Étage : 3 — depuis 2026-12-25 23:59
Questions à Jérôme : —
Worktree : /home/adminjd/projets/roomboard-wt/ot74-taille-barre   Branche : feat/ot74-taille-barre   Base : origin/main @ 574807c3
Cadrage : docs/plans/ot74-taille-barre-cadrage.md   Plan(s) : docs/plans/ot74-taille-barre-PLAN.md

## Compteurs
vagues sans progrès 0/2 · correctifs de fin 0/2

## Pièges trouvés
- OT70 touche `toolbar.ts`, `Toolbar.tsx` et `verifier.sh` ; OT76 `App.tsx` et `verifier.sh` : garder les deux changements à l'intégration.
- `topBelowIslands` ignore un îlot plus haut qu'un tiers de la scène : une barre sur trois rangées ne réservait rien.
