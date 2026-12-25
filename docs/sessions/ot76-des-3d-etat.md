# État — ot76-des-3d

Statut : clos — fusion par la PR 266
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
vagues sans progrès 0/2 · correctifs de fin 2/2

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
barre) et 11 `minor`, tous corrigés. Tour de vérification : aucun `blocker` ni `major` ouvert ; 6 `minor` neufs ou restants, corrigés.

## Mesures (VM, sans carte graphique)
- Poids : +17 Ko au démarrage (+7 Ko compressés), +3 Ko de styles, et un morceau de 22 Ko (10 Ko compressés) chargé à l'ouverture des Dés ; `three` (672 Ko) y était déjà, chargé seulement au besoin.
- Calcul d'un jet : 4 ms (deux dés à 6 faces) à 100 ms (six à 20 faces) en médiane.
- Dessin par le processeur : environ 600 ms par image à 1920 × 1080 sous charge ; dit seulement que la vraie mesure est pour OT38.
- Dés posés : aucune image demandée en 0,5 s.
- Son : crête 0,69 à 0,82, aucun échantillon saturé, 73 chocs en moyenne pour six dés.

## Pièges trouvés
- Un bouton qui garde le pointeur reçoit un `click` après le lâcher (souris, stylet), jamais au doigt : un essai au doigt seul ne le voit pas.
- « Filmer le tableau » ne recopie que `#scene` et `#interaction` : les dés n'y sont pas, leur son non plus, sauf repris par le micro.

## Notes du coffre à poser

Chemin : `02_Decisions/2026-12-25-roomboard-des-3d-physique-maison.md`

```markdown
---
id: 2026-12-25-roomboard-des-3d-physique-maison
type: decision
summary: "RoomBoard OT76 : jet de dés en 3D calculé d'avance par une physique maison (3 Ko), numéros placés par les rotations propres à chaque dé, dessin par le seul rendu three de l'application ; valeur montrée à l'arrêt seulement."
created: 2026-12-25
status: actif
evidence: "docs/plans/ot76-des-3d-cadrage.md (comparaison des physiques) ; apps/web/src/chance/dice/ ; 7 000 jets dans mille-*.test.ts ; scripts/essais/ot76-des-3d-navigateur.mjs"
---

# RoomBoard : le jet de dés en 3D (OT76)

Demande de Jérôme, 25/12/2026 : « il faut être beaucoup plus ambitieux, avec une véritable animation de jet de dés en 3d », puis « Ajoute le son et les autres types de dés ». Les choix ci-dessous sont pris par l'agent.

- Hasard : la valeur est tirée avant. Le mouvement est calculé sans numéro, puis le dé est dessiné tourné d'une rotation qui le superpose à lui-même, pour que la face du dessus porte la valeur. Rien n'est corrigé en fin de jet.
- Un mouvement qui finit de travers, empilé, hors écran ou sous une fenêtre est jeté sans être vu.
- Physique maison plutôt que cannon-es (36 Ko, sans version depuis 2022) ou Rapier (1,65 Mo). Elle ne sait pas tenir un empilement : ne pas la réemployer pour cela.
- `three` est importé par deux modules, `model-view-three.ts` et `dice-three.ts`, avec un seul rendu WebGL (GC17 du plan C15, revue).
- Dé à quatre faces aux pointes coupées : un seul numéro visible d'en haut.
- OH15 #13 revue : le total n'est plus montré aussitôt, mais à l'arrêt du dernier dé.
- Une sorte de dé s'ajoute dans `kinds.ts`, `shapes.ts` et `look.ts` ; une face porte une marque à part de sa valeur (préparé pour OT79).
```

Chemin : `04_Pieges/roomboard-clic-apres-un-glisser-a-la-souris.md`

```markdown
---
id: roomboard-clic-apres-un-glisser-a-la-souris
type: piege
summary: "RoomBoard : un bouton qui garde le pointeur pendant un glisser reçoit un click après le lâcher à la souris, jamais au doigt ; un essai au doigt seul ne voit pas le défaut. Parade : avaler ce clic pendant 80 ms."
created: 2026-12-25
status: actif
evidence: "apps/web/src/ui/dice-table.ts (carry, swallow) ; relecture OT76 : pointerup, rolling à 9650 ms, click à 9651, jet fini ; essai S2 à la souris de ot76-des-3d-navigateur.mjs"
---

# Glisser depuis un bouton : un clic suit le lâcher

**Piège.** Avec `setPointerCapture` sur un bouton, le navigateur lui envoie un `click` après `pointerup`, même loin du bouton. À la souris, lâcher les dés les lançait puis finissait le jet dans la même milliseconde. Au doigt, un glisser ne donne aucun clic : l'essai tactile était vert.

**Parade.** À la fin d'un glisser, un écouteur `click` en capture, une seule fois, retiré après 80 ms. Tout geste qui part d'un bouton s'essaie à la souris et au doigt.

**Piège voisin.** `startPointerGesture` ne rappelle jamais `finish` pour un bouton de souris autre que le premier : filtrer `e.button > 0` avant de l'appeler.
```
