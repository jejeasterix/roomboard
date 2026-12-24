# État — os14

Statut : clos
Gabarit : lots
Objectif : les défauts bas de la revue OR90 (cœur, formats, CLI) et les restes d'OS5 et d'OS9 sont corrigés ou écartés avec leur raison.
Avancement : 5/5 lots clos
Questions à Jérôme : —
PR : 235 (cœur) · 236 (formats) · 237 (pont, CLI) · 246 (restes d'OS5) · 245 (restes d'OS9), fusionnées dans cet ordre, empilées.

## Choix tranchés
- R7-4 abandonné : 0,56 ms à 1 681 points ; gain net seulement sur une grille très dense (mesure au corps de la PR 237).
- `.roomboard` déposé par glisser : « Enregistrer sous » gardé (CL5b-4, `docs/plans/socle-lot5b-PLAN.md`) ; la décision ne vise pas le double-clic.
- Fichier déjà ouvert rouvert : second onglet sans cible (suit OS15, W1-6).

## Cités, non corrigés
- Import PDF : opacité et mode de fusion des formes ; tableau à champs encadrés.
- R3-6 : deux traits de même `id` non vide partagent un contour. R4-6 : pas de borne pour les ressources.
- R5-7 : `group_top` quadratique et total de points non borné (fichier hostile). R6-6 : `.xls` accepté.
- R7-7 : d'autres champs numériques du pont passent sans contrôle (ligne brute de la CLI).
- « Modifier dans l'application d'origine » ouvre un `.doc` ou `.rtf` dans Word sans avertir ; Ctrl-C de la CLI n'arrête pas Word.

## Non vérifié
- Windows et Word réel (PR 245) : à essayer au PC avant une release.
