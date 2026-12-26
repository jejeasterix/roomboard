# État — ou32-petits-defauts

Statut : en cours
Gabarit : courte
Objectif : Les petits défauts vus dans l'application Windows sont corrigés avant la version 0.1.5, sans en créer d'autre.
Avancement : 7/7 tâches terminées
Étage : 3 — depuis 2026-12-26 19:55
Questions à Jérôme : —
Worktree : /home/adminjd/taches/ou32   Branche : feat/ou32-petits-defauts   Base : origin/main @ 381b52af

## Référence
Complète : passe `ci` de `main` 51969554308, verte (381b52af).

## Compteurs
vagues sans progrès 0/2 · correctifs de fin 2/2

## Tâches
| id | cause trouvée | fait | preuve |
|----|---------------|------|--------|
| 1 grille | galerie de 4 × 88 px fixes, rétrécie de 8 px par la barre verticale ; seul panneau touché (11 balayés) | vignettes souples (86 px avec la barre) | essai `grille` : 408 pour 400, puis 400 pour 400 |
| 2 lancement | `openLaunched` ne passait pas par le retrait d'OT36 (C25) | l'onglet vide jamais touché s'en va | `workspace.test.ts`, « OU32 » |
| 3 fenêtres | chacune se rebornait sans voir les autres | `spreadWindows` | `tool-window.test.ts`, essai `fenetres` |
| 4 deux doigts | les doigts tombaient sur la barre d'actions de l'objet, qui gardait les touchers ; à droite, au coin, sans sélection, la page bougeait déjà | deux doigts dont le premier est sur la barre vont à la page ; un seul doigt : boutons inchangés | `ObjectBar.test.tsx`, essai `barre` (4 sortes, 3 distances, 3 rythmes) |
| 5 bandeau | la plus grande taille gagnait dès qu'aucun dé n'était caché, même sur une barre | la plus grande taille qui ne couvre rien, sinon comme avant | `DiceWindow.test.tsx`, essai `des` : 8 jets sur 8 sur une barre avant, 0 sur 8 après |
| 6 stylet | `e.button > 0` écrit pour la souris ; aucune décision écrite sur le stylet (docs, code, coffre) | bouton 2 du stylet accepté ; gomme du stylet et clic droit de la souris : rien, comme avant | `DiceWindow.test.tsx`, essai `stylet` |
| 7 relance | non reproduit : 0,9 s après un arrêt forcé, 0,8 s au repos ; notre code (purges, reprise, convertisseur) y compte pour 5 ms ; le temps passe dans la création de WebView2 | abandonné, rien à corriger chez nous | run 51993119414 (windows-latest), `~/rapports/ou32-oeil/7-relance-windows.txt` |

## Choix faits seul
- Point 2 : le fichier du lancement seulement ; Ctrl+O et le dépôt d'un `.roomboard` gardent l'onglet vide, comme avant.
- Point 3 : la fenêtre que le bord n'a pas poussée reste ; elle ne bouge que si l'autre n'a aucune place. Aucune fenêtre n'est rétrécie. La place prise est retenue ; agrandir de nouveau ne ramène pas les fenêtres.
- Point 4 : la barre d'actions seule ; les barres d'outils fixes gardent leurs touchers.

- Rouge passager d'`ot57-deux-doigts` (demande du canal, 20:40) : l'essai attendait que la page ait traité le premier doigt avant de poser le second ; plus de 500 ms, et c'était un appui long (menu de la case). Les appuis partent maintenant sans attendre (`ot57`, `ot73`). L'application tient : page figée 0,7 ou 1,5 s après le premier doigt, minuterie armée, 28 gestes sur 28 passent sur la construction d'avant (essai `fige`, gardé).

## Relectures
1 : 4 majeurs (infobulle restée armée, chevauchement ancien aggravé, trois fenêtres, place non retenue) et 1 mineur (menu du clic droit), tous corrigés.
2 (correctifs seulement) : 1 majeur (infobulle quand le doigt tombe sur l'icône du bouton), corrigé, test parti de l'icône rouge puis vert ; mineurs : coût au-delà de quatre fenêtres et marge des bords corrigés, deux laissés (hors périmètre).

## Hors périmètre
- Dés et Tirage ont une place par onglet : seul l'onglet montré pendant le redimensionnement est écarté.
- Quatre fenêtres d'outils ouvertes et une forte réduction d'un seul coup : un « Fermer » peut encore être couvert (la fenêtre du dessus se déplace) ; au-delà de quatre, seul l'écartement simple est tenté.

## Portes
ouvertes : — · passées : —

## Pièges trouvés
- Chromium sans tête cache les barres de défilement : `ignoreDefaultArgs: ["--hide-scrollbars"]` pour voir ce que montre WebView2.
- Les fenêtres du temps ne sont pas dans `.rb-stages`, mais dans `[data-time-host]`, sur la même case.
