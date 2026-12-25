# État — ot74-taille-barre

Statut : en cours
Gabarit : courte
Objectif : Un enseignant règle au curseur la taille de sa barre d'outils et voit le résultat tout de suite.
Avancement : 5/5 tâches terminées
Étage : 4 — depuis 2026-12-26
Questions à Jérôme : —
Worktree : /home/adminjd/projets/roomboard-wt/ot74-taille-barre   Branche : feat/ot74-taille-barre   Base : origin/main @ 574807c3
Cadrage : docs/plans/ot74-taille-barre-cadrage.md   Plan(s) : docs/plans/ot74-taille-barre-PLAN.md

## Compteurs
vagues sans progrès 0/2 · correctifs de fin 2/2

## Pièges trouvés
- OT70 touche `toolbar.ts`, `Toolbar.tsx` et `verifier.sh` ; OT76 `App.tsx` et `verifier.sh` : garder les deux changements à l'intégration.
- `topBelowIslands` ignore un îlot plus haut qu'un tiers de la scène : une barre sur trois rangées ne réservait rien.

## Relecture unique (tour 1, tête 9d024393)
- Deux `major`, corrigés : rangée dans la barre quand elle est posée à un bord ; rangée du texte plus longue que la place gardée.
- `minor` corrigés : `--rb-low`, barre des pages dépliée, « x² » et « x₂ », cet état.
- Le premier essai ne jouait que le Stylo et la barre flottante : il joue maintenant neuf places et quatre outils.

## Relecture (tour 2, tête b3450eb0)
- Constats du tour 1 fermés. Un `major` créé par le correctif : à gauche, la rangée couvrait « Options de l'outil ». Corrigé ; l'essai contrôle maintenant chaque bouton de chaque barre.
- `minor` corrigé : une barre posée à un bord garde son rang devant la barre des pages.
- Laissé : à 960 × 540, barre des pages dépliée ou frappe dans une case de tableau, la rangée passe sur deux lignes et couvre 15 px de la page (40 px sans réglage dans le second cas).
