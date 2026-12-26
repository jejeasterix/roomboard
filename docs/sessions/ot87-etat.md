# État — ot87

Statut : en attente — PR prête, fusion après la version 0.1.5
Gabarit : courte
Objectif : Un enseignant lit l'heure et le temps restant dans le style des dés, et mène une séance de sport avec un vrai chronomètre de coach.
Avancement : 5/5 tâches terminées
Étage : 4 — depuis 2026-12-26 08:30
Questions à Jérôme : —
Worktree : /home/adminjd/taches/ot87   Branche : feat/ot87-temps-relief   Base : origin/main @ 41592c04
Cadrage : docs/plans/ot87-temps-relief-cadrage.md   Plan(s) : docs/plans/ot87-temps-relief-PLAN.md

## Référence
Complète : CI de `main` verte à c3f21614 (base de départ).

## Compteurs
vagues sans progrès 0/2 · correctifs de fin 1/2

## Relecture unique (tête fec6ec43)
Aucun `blocker`, aucun `major`. Neuf `minor`, tous corrigés : appui à cheval sur la fin d'une séance, case du son hors d'atteinte, mention coupée et cadran trop petit à 384 × 520, durée totale au-delà de 10 h, repos de 1 à 3 s, tours affichés égaux, accord au singulier, tests qui laissaient passer un code faux.

## Scénarios
S1 à S5 : `scripts/essais/ot87-coach-navigateur.mjs`, réussi ; S4 avec une vraie construction de la 0.1.4 (`--ancien`), hors CI.

## Pièges trouvés
- `:active` ne s'applique pas à un doigt posé (protocole tactile de Chromium) : l'enfoncement suit `pointerdown`.
- `page.clock.install()` arrête aussi `page.waitForFunction` : lire depuis Node pendant un contact tenu.
- `setAttribute` de Solid réécrit l'attribut même sans changement : passer par `createMemo` ce qui se relit à chaque rafraîchissement.

- La CI n'a pas les polices de la VM : DejaVu Sans, 20 % plus large, sortait le temps de son écran. Les tailles suivent la largeur mesurée (`ui/font-width.ts`) ; `--police "DejaVu Sans"` le rejoue ici.

## Hors périmètre
- Dessin de l'Aide pour ces outils : après la fusion d'OT75.

## Notes du coffre à poser
Voir la description de la PR 272.
