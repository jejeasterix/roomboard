# État — or91-latence

Statut : en cours
Gabarit : courte
Objectif : Écrire, zoomer, glisser et gommer reste aussi rapide sur une page pleine que sur une page vide.
Avancement : 7/7 tâches terminées
Étage : 4 — depuis 2026-12-23 20:33
Questions à Jérôme : —
Worktree : /home/adminjd/projets/roomboard-wt/or91-latence-2   Branche : feat/or91-latence-2   Base : origin/main @ a822b372
Cadrage : docs/plans/or91-latence-cadrage.md   Plan(s) : docs/plans/or91-latence-PLAN.md

## Compteurs
vagues sans progrès 0/2 · correctifs de fin 1/2

## Tâches
| id | dépend | fichiers touchés | qui | worktree | état | essais | dernier commit vert | preuve |
|----|--------|------------------|-----|----------|------|--------|---------------------|--------|
| T1 à T4 | — | voir le plan | session | (partagé) | terminée | 1/3 | 913a2ffe | verifier.sh OK ; essai de charge rouge sur main, vert ici |
| T5 | T1 à T4 | document.rs, query.rs, roomboard-wasm | session | (partagé) | terminée | 1/3 | fa3ffcec | cœur : 552 tests, index = parcours complet |
| T6 | T5 | canvas2d.ts, media-players.ts, pdf-tiles.ts | session | (partagé) | terminée | 1/3 | fa3ffcec | scènes 12 → 1 (cadre), 197 → 23 (son) ; PDF 11,3 → 3,6 ms par cran |
| T7 | T4 | docs/essais/or91-latence-pc.md | session | (partagé) | terminée | 1/3 | 913a2ffe | banc joué sur la VM, mode --cdp compris |

## Relectures
- PR 1 : un majeur (calque lâché au mauvais rang), corrigé, revérifié ; aucun bloquant ni majeur ouvert.
- PR 2 : aucun bloquant ni majeur ; quatre mineurs corrigés. Le relecteur a comparé 1 392 traits peints seuls à la scène entière : 0 pixel différent.

## Hypothèses à revoir (niveau 1 d'abord)
- D7 : la liste des calques attend 700 ms après l'écriture (réversible).
- D14 : la barre d'un son avance quatre fois par seconde (réversible). Une vidéo repeint toujours la scène à chaque image.

## Pièges trouvés
- Test « OH49 M14 → → → → rapides » : sur `main` sans le diff, empreinte SHA-256 retardée de 0, 3 ou 10 ms : rouge les
  trois fois (0,25, 0,25, 0 au lieu de 1). Il comptait six tours de boucle ; il attend maintenant la fin des écritures.
- WebKit lisse les bords des tuiles PDF (couture lue à 64/255) ; Chromium non (0). D15 lit le navigateur avant d'omettre un palier.
- Construire `roomboard-wasm` et `roomboard-formats-wasm` dans une seule commande cargo grossit le module principal (1 579 264 octets
  contre 1 517 455) : les fonctionnalités s'unifient. Deux commandes, comme `verifier.sh`.
- Graphe absent : roomboard.

## Hors périmètre
- Groupe B d'OR90 ; vidéo en lecture ; essais du PC.
