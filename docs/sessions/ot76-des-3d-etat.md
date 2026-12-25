# État — ot76-des-3d

Statut : en cours
Gabarit : chantier
Objectif : L'enseignant lance de vrais dés en 3D sur tout le tableau et toute la classe lit le résultat.
Avancement : 7/7 tâches terminées
Étage : 4 — depuis 2026-12-25 23:25
Questions à Jérôme : —
Worktree : /home/adminjd/taches/ot76   Branche : feat/ot76-des-3d   Base : origin/main @ 574807c3
Cadrage : docs/plans/ot76-des-3d-cadrage.md   Plan(s) : docs/plans/ot76-des-3d-PLAN.md   PR : 266

## Référence
Complète : CI de `main` verte (run 51841341655, `7dd33b68`)

## Compteurs
vagues sans progrès 0/2 · correctifs de fin 1/2

## Tâches
| id | état | preuve |
|----|------|--------|
| T1 sortes, tirage, séance | terminée | `kinds.test`, `random.test`, `session.test` |
| T2 formes et rotations | terminée | `shapes.test` (20) |
| T3 physique et jet | terminée | `mille-*.test` : 7 × 1 000 jets ; `throw.test` |
| T4 rendu | terminée | `mesh.test` (12) ; essai navigateur S1, S5 |
| T5 son | terminée | `dice-sound.test`, `chime.test`, `device-settings.test` |
| T6 table et fenêtre | terminée | `DiceWindow.test` (29), vus rouges par mutation |
| T7 essai navigateur, captures | terminée | `ot76-des-3d-navigateur.mjs` S1 à S5 ; `~/rapports/ot76-oeil/` |

## Relecture unique
Deux zones. Tour 1 : 4 `major` (calcul du jet d'un seul trait, clic du lâcher à la souris, clic droit, essai S4 qui visait une
barre) et 11 `minor`, tous corrigés. Tour de vérification : zone A close, 2 `minor` neufs corrigés.

## Mesures (VM, sans carte graphique)
- Poids : +17 Ko au démarrage (+7 Ko compressés), +3 Ko de styles, et un morceau de 22 Ko (10 Ko compressés) chargé à l'ouverture des Dés ; `three` (672 Ko) y était déjà, chargé seulement au besoin.
- Calcul d'un jet : 4 ms (deux dés à 6 faces) à 100 ms (six à 20 faces) en médiane.
- Dessin par le processeur : environ 600 ms par image à 1920 × 1080 sous charge ; dit seulement que la vraie mesure est pour OT38.
- Dés posés : aucune image demandée en 0,5 s.
- Son : crête 0,69 à 0,82, aucun échantillon saturé, 73 chocs en moyenne pour six dés.

## Pièges trouvés
- Un bouton qui garde le pointeur reçoit un `click` après le lâcher (souris, stylet), jamais au doigt : un essai au doigt seul ne le voit pas.
- « Filmer le tableau » ne recopie que `#scene` et `#interaction` : les dés n'y sont pas, leur son non plus, sauf repris par le micro.
