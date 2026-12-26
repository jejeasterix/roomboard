# État — ou10-relance-un-de

Statut : en cours
Gabarit : correctif
Objectif : Quand les dés sont posés, un enseignant qui ne connaît pas l'outil voit qu'il peut en relancer un seul, et comment.
Avancement : 1/1 tâches terminées
Étage : 3 — depuis 2026-12-26 13:55
Questions à Jérôme : —
Worktree : /home/adminjd/taches/ou10   Branche : feat/ou10-relance-un-de   Base : origin/main @ 77f67165
Branche principale locale au lancement : 77f67165

## Référence
Complète : passe `ci` de `main` 51940233363, verte (77f67165).

## Compteurs
vagues sans progrès 0/2 · correctifs de fin 2/2

## Décisions
1. Indication sur un fond violet clair, avec un doigt (Lucide `pointer`, nommé `pointer-finger` : le nom `pointer` était pris), 20 px au moins, 26 px à 1920 × 1080.
2. Bandeau : trois tailles, comme avant ; la plus petite est serrée (calcul à 0,5, « Touchez un dé pour le relancer » dessous), 412 × 74 px pour
   six dés à 820 × 1180 au lieu de 493 × 64. Une quatrième taille d'une ligne a été essayée puis retirée : elle passait à deux lignes avec une
   police plus large (e2e de la CI rouge, un dé couvert à 820 × 1180).
   Cause de fond corrigée dans `spotFor` : couvrir des barres coûtait plus que mordre un peu sur un dé, donc une place libre pouvait être
   écartée. Simulation de 2 800 jets de six dés sans place gardée (820 × 1180 et 1280 × 800, police normale et large) : une place libre de tout
   dé existe à chaque fois ; `spotFor` la prend désormais.
3. Anneau violet à filet blanc autour de chaque dé, deux battements (1,8 s), après un jet entier seulement ; jamais sous mouvement réduit.
4. Lecteur d'écran : la même phrase, dans une annonce à part (sinon ranger les dés ferait relire toutes les valeurs).
5. Après « Donner le résultat », le bandeau s'en va toujours (OT79, décision 6) : l'indication et son annonce partent avec lui.
6. Aide : le dessin de « Relancer un seul dé » montre un toucher, comme le bandeau (il montrait un lancer du doigt).

## Tâches
| id | dépend | fichiers touchés | qui | état | essais | preuve |
|----|--------|------------------|-----|------|--------|--------|
| T1 | — | ui/{DiceWindow.tsx,dice-table.ts,dice.css,icons.ts}, help/pictures.ts, tests, essai ot79 (S6) | session | terminée | 1/3 | 7 tests rouges puis verts (dont la règle de `spotFor`) ; S5 et S6 étendus |

## Scénarios et captures
`~/rapports/ou10-oeil/{avant,apres}/` (VM) : 1920 × 1080, 1280 × 800, 820 × 1180 ; un, deux, six dés ; édition et présentation.

## Hors périmètre
- Ordinateur très chargé, six dés : le dernier repli du jet n'évite que la fenêtre des dés, un dé peut s'arrêter sous le panneau d'options. D'avant OU10.
- `src/ui/App.test.tsx` dépasse les 2 Go de mémoire par défaut de Node sur la VM (`main` 77f67165 aussi, vérifié) : `verifier.sh` y échoue sans
  `NODE_OPTIONS=--max-old-space-size=4096`. La CI passe.

## Portes
ouvertes : — · passées : —
