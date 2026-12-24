# État — os11-latence-suite

Statut : clos
Gabarit : courte
Objectif : Sélectionner, survoler, écrire sur un PDF et utiliser la loupe reste fluide sur une page pleine.
Avancement : 5/5 tâches terminées
Étage : 4 — depuis 2026-12-24 02:05
Questions à Jérôme : —
Worktree : /home/adminjd/projets/roomboard-wt/os11-latence-suite   Branche : feat/os11-latence-suite   Base : origin/main @ 6bc925f2
Cadrage : docs/plans/os11-latence-suite-cadrage.md   Plan(s) : docs/plans/os11-latence-suite-PLAN.md

## Compteurs
correctifs de fin 1/2

## Tâches
| id | dépend | fichiers touchés | qui | worktree | état | essais | dernier commit vert | preuve |
|----|--------|------------------|-----|----------|------|--------|---------------------|--------|
| T1 | — | voir le plan | session | (partagé) | terminée | 1/3 | 03d49be1 | tests rouges sur main, verts ici ; essai de charge S4, S7 |
| T2 | T1 | voir le plan | session | (partagé) | terminée | 1/3 | 03d49be1 | survol : 60 scènes → 0 ; `leave` de chaque outil vérifié |
| T3 | T2 | voir le plan | session | (partagé) | terminée | 1/3 | 03d49be1 | aucun rendu pendant un contact ; fond final identique |
| T4 | T1 | voir le plan | session | (partagé) | terminée | 1/3 | 03d49be1 | loupe : 60 520 → 786 remplissages, mêmes pixels |
| T5 | — | voir le plan | session | (partagé) | terminée | 1/3 | 03d49be1 | graduations bornées par les pixels |
| T6 | T1 à T5 | canvas2d.ts | session | (à part) | abandonnée | 1/3 | — | cadrage, D13 |

## Relectures
- Un majeur (fond PDF retardé de 200 ms à chaque changement de page) et trois mineurs, corrigés et revérifiés ; aucun bloquant ni majeur ouvert.

## Hypothèses à revoir (niveau 1 d'abord)
- D10 : les tuiles PDF reprennent 200 ms après le dernier contact (réversible).
- D12 : 16 px au moins entre deux chiffres de la règle en cases (réversible).

## Pièges trouvés
- Copier la scène vers une autre toile bloque le fil principal le temps de la peindre, en rendu logiciel.
- Graphe absent : roomboard.

## Hors périmètre
- `CoverLayer` (`shownOf`) garde la page de l'onglet quitté : même défaut que celui corrigé dans `InstrumentLayer`, antérieur au lot.
- Une grande sélection relit encore une trentaine de fois chaque vue gardée par écriture (804 ms de script pour six flèches et 1 380 traits).

## Notes du coffre à poser

Chemin : `02_Decisions/2026-12-24-roomboard-apercus-restent-sur-la-scene.md`

```markdown
---
id: 2026-12-24-roomboard-apercus-restent-sur-la-scene
type: decision
summary: "RoomBoard : les aperçus d'édition restent peints sur la scène (CL4-1) ; garder une copie de la scène pendant le geste bloque 130 à 280 ms en rendu logiciel, à rejuger avec une carte graphique."
created: 2026-12-24
status: actif
evidence: "docs/plans/os11-latence-suite-cadrage.md (D13) ; ~/rapports/os11-apercus/ (diff et mesures, sur la VM)"
---
# RoomBoard : les aperçus d'édition restent sur la scène (prise par l'agent)

**Contexte** : glisser, bande de sélection et forme en cours repeignent toute la scène à chaque image.
**Essai** : une copie du contenu, prise à la deuxième image du geste, puis le calque par-dessus. Mêmes pixels sur 31 étapes. Travail par image : 7 → 0,6 ms à 1 500 traits, 21 → 0,6 ms à 5 000.
**Décision** : abandonné. La copie bloque le fil principal 130 à 280 ms une fois par geste en 3840 × 2160, et l'intervalle entre images ne baisse pas sur la VM (rendu logiciel).
**Conséquences** : à rejuger au PC avec une vraie carte graphique, où la copie devrait être presque gratuite ; le diff est gardé. Voir [[roomboard-page-relue-a-chaque-trait-relache]].
```

Chemin : `04_Pieges/roomboard-calque-solid-reabonne-a-chaque-etat.md`

```markdown
---
id: roomboard-calque-solid-reabonne-a-chaque-etat
type: piege
summary: "RoomBoard : passer `() => board().engine` à une couche Solid la réabonne et la recalcule à chaque état émis ; un mémo l'arrête, mais une couche sans abonnement à elle ne se remesure plus."
created: 2026-12-24
evidence: "apps/web/src/ui/App.tsx (engineOf, docOf, stageOf) ; PhotoLayer.tsx ; InstrumentLayer.tsx (shownPage) ; PR #226"
---
# Couche Solid réabonnée à chaque état émis

**Symptôme** : 376 lectures de mise en page pour huit traits, sans aucun instrument posé.
**Cause** : `board()` lit le signal d'état ; tout accesseur qui passe par lui se relance à chaque trait relâché.
**Correction** : `createMemo(() => board().engine)` ; 8 lectures pour huit traits.
**Piège du remède** : une couche qui comptait sur cette relance reste figée (`PhotoLayer`), et une valeur gardée par moteur se périme quand la couche se désabonne au changement d'onglet (`shownPage.delete(e)` à l'abonnement).
```

Chemin : `00_Journal/2026-12-24-os11-roomboard-latence-suite.md`

```markdown
---
id: 2026-12-24-os11-roomboard-latence-suite
type: journal
summary: "OS11 clos (PR #226) : appui, survol, loupe, grande sélection, page portrait et fond PDF de RoomBoard ne relisent plus la page ; aperçus hors de la scène essayés et abandonnés."
created: 2026-12-24
---
# OS11 — latence de RoomBoard, suite (clos)

À 1 500 traits, sur la VM : survol avec la Flèche 569 → 101 ms de script pour 60 pas, loupe déplacée 60 520 → 786 remplissages, 1 380 traits choisis et déplacés 2 585 → 804 ms. Pixels identiques sur 31 étapes. Aucun écran interactif mesuré.
Décision : [[2026-12-24-roomboard-apercus-restent-sur-la-scene]]. Piège : [[roomboard-calque-solid-reabonne-a-chaque-etat]].
```
