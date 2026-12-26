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
vagues sans progrès 0/2 · correctifs de fin 1/2

## Décisions
1. Indication sur un fond violet clair, avec un doigt (Lucide `pointer`, nommé `pointer-finger` : le nom `pointer` était pris), 20 px au moins, 26 px à 1920 × 1080.
2. Bandeau : une quatrième taille, « Touchez pour relancer » sur la ligne du calcul. Sans elle, le bandeau plus haut ramenait le défaut d'OT79 quand
   l'ordinateur trop chargé ne trouve pas de jet qui garde sa place. Simulation de 1 200 jets de six dés sans place gardée (820 × 1180 et
   1280 × 800) : bandeau sur un dé 12 fois avant OU10, 69 fois avec trois tailles, 13 fois avec quatre (dés à nombres).
   Dés à mots ou à images : la quatrième taille réduit mots et images ; mesurée moins haute que la plus petite d'avant (1 ou 3 mots : 53 px au
   lieu de 74 ; 6 mots en portrait : 92 au lieu de 146). Constat majeur de la relecture, corrigé.
3. Anneau violet à filet blanc autour de chaque dé, deux battements (1,8 s), après un jet entier seulement ; jamais sous mouvement réduit.
4. Lecteur d'écran : la même phrase, dans une annonce à part (sinon ranger les dés ferait relire toutes les valeurs).
5. Après « Donner le résultat », le bandeau s'en va toujours (OT79, décision 6) : l'indication et son annonce partent avec lui.
6. Aide : le dessin de « Relancer un seul dé » montre un toucher, comme le bandeau (il montrait un lancer du doigt).

## Tâches
| id | dépend | fichiers touchés | qui | état | essais | preuve |
|----|--------|------------------|-----|------|--------|--------|
| T1 | — | ui/{DiceWindow.tsx,dice-table.ts,dice.css,icons.ts}, help/pictures.ts, tests, essai ot79 (S6) | session | terminée | 1/3 | 6 tests rouges puis verts ; S6 vert (33 contrôles) |

## Scénarios et captures
`~/rapports/ou10-oeil/{avant,apres}/` (VM) : 1920 × 1080, 1280 × 800, 820 × 1180 ; un, deux, six dés ; édition et présentation.

## Hors périmètre
- Ordinateur très chargé, six dés : environ 1 jet sur 100 sans place gardée laisse le bandeau sur un dé ; c'était déjà le cas avant.

## Portes
ouvertes : — · passées : —
