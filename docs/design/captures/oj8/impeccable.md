# OJ8 : critique impeccable du panneau « Vue éclatée » (solide éclaté)

Mode dégradé, comme pour OJ7 : le skill `impeccable critique` exige deux évaluateurs isolés et une cible unique ; la critique est faite en un seul contexte, sur les captures `eclatee-cube-{bureau,ipad}.png`, `eclatee-piece-deplacee-ipad.png`, `eclatee-sept-solides-bureau.png` (2x ; 1280x1000 et 820x1180) et `eclatee-avant-ipad.png` (main, 5a2e4760).

## Sortie brute utile

`impeccable detect apps/web/src/ui/SolidBar.tsx apps/web/src/ui/rb.css` : 2 constats, lignes 943 et 947 de `rb.css` : [overused-font] font-family: Inter (anciens, hors périmètre OJ8). Rien sur `SolidBar.tsx`.

Mesure de l'essai `solides-navigateur.mjs --seulement X1` (iPad 820 px, doigt) : réglette « Écartement » 48 px de haut ; « Vue éclatée », « Déplacer », « Tourner », « Pièce suivante », « Remettre en place » : 48 px de haut chacun (>= 48 vérifié). Icônes Lucide du jeu `ui/icons.ts` (boxes, move, rotate-3d, chevron-right, rotate-ccw), trait fin, nettes à 2x.

## Constats

Bloquant : aucun.

Majeur
- Bureau 1280x1000 : le panneau « Solide » est coupé en bas par la barre du bas ; « Pièce choisie : … » et « Remettre en place » ne se voient pas sans faire défiler (`eclatee-cube-bureau.png`, dernière ligne visible : « Pièce suivante »). Le panneau grossit de ~5 lignes avec la vue éclatée. Piste : ranger Déplacer / Tourner sur une même ligne (groupe à deux boutons), ou replier « Déplier » et son curseur quand la vue éclatée est allumée.
- Le panneau mélange deux fonctions exclusives (Déplier / Patron et Vue éclatée) en une colonne de 14 lignes ; la réglette « Dépliage » reste affichée, à 0, quand on éclate (`eclatee-cube-ipad.png`) alors que la contrainte (l'un exclut l'autre) n'est dite qu'en note. Piste : griser ou masquer le groupe Dépliage tant que la vue éclatée est allumée, avec une phrase courte.

Mineur
- Hiérarchie : « Vue éclatée » est un bouton à bascule au même poids que « Arêtes cachées » ; allumé, il est seulement teinté de lavande, difficile à distinguer de « Languettes » (aussi teinté, pour une autre raison : état par défaut). Piste : un état allumé plus net (fond plein ou coche).
- « Pièce choisie : Droite » est une note grise 13-14 px ; c'est la seule indication textuelle de la pièce surlignée. Sur iPad la pièce n'est surlignée que par un trait d'arête de 2 px (`eclatee-cube-ipad.png`) ; lisible mais fin pour un doigt qui cherche ce qu'il a pris. Piste : en plus, teinter légèrement la face choisie.
- Avant/après : avant (`eclatee-avant-ipad.png`), le panneau finit sur « Patron à imprimer » puis « Disposition » ; après, les ~5 lignes de la vue éclatée repoussent « Disposition », « Transformer » et « Actions » hors de l'écran sur iPad. Acceptable (le panneau défile) mais « Actions » devient une découverte au défilement.
- « Remettre en place » est grisé tant qu'aucune pièce n'est bougée (`eclatee-cube-ipad.png`) : correct, mais le gris à 40 % de contraste est à la limite.
- Vocabulaire : « Écartement », « Déplacer », « Tourner », « Pièce suivante » : mots de tous les jours, bons ; « Vue éclatée » est un terme de métier, il passe par l'icône `boxes` et l'infobulle, à confirmer avec des élèves.

## Limites

Contraste non calculé, pas de passe tactile réelle (doigt simulé par le protocole), un seul contexte au lieu de deux évaluateurs isolés. Les défauts de rendu des solides sont dans le rapport de la tâche, pas ici.
