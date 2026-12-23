# État — or91-latence

Statut : clos
Gabarit : courte
Objectif : Écrire, zoomer, glisser et gommer reste aussi rapide sur une page pleine que sur une page vide.
Avancement : 7/7 tâches terminées
Étage : 4 — depuis 2026-12-23 20:33
Questions à Jérôme : —
Worktree : /home/adminjd/projets/roomboard-wt/or91-latence-2   Branche : feat/or91-latence-2   Base : origin/main @ ee106cc7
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

## Notes du coffre à poser

Chemin : `04_Pieges/roomboard-page-relue-a-chaque-trait-relache.md`

```markdown
---
id: roomboard-page-relue-a-chaque-trait-relache
type: piege
summary: "RoomBoard : chaque trait relâché, cran de zoom ou pas de pincement relisait toute la page par le pont Wasm (coût en N²) ; vues et listes gardées par version, 141 → 11 ms à 1 500 traits."
created: 2026-12-23
evidence: "apps/web/src/core/wasm-core.ts (idsOf, element) ; scripts/essais/or91-releve-charge-navigateur.mjs ; PR #223 et #225"
---
# RoomBoard : la page entière relue à chaque trait relâché

**Symptôme** : le début de la lettre suivante attend, et le zoom saccade, d'autant plus que la page porte de traits.
**Cause** (mesurée) : des abonnés de l'état (cadres web, courbes, calques, vignette) relisaient chaque élément à chaque émission : 3 008 lectures par relâché à 1 500 traits. Chaque lecture coûtait son rang dans la page (tableau yrs parcouru) : voir [[roomboard-find-element-lineaire-glisser-quadratique]].
**Correction** : `elementIds`, `elementIdsOfKind` et `element` gardent leur résultat tant que `Document::version` ne change pas ; le cœur retrouve l'élément par son `Hook` yrs, pas par son rang.
**À retenir** : un abonné à l'état du moteur ne parcourt jamais la page ; il demande les ids d'un genre. L'essai de charge compte les appels au cœur, pas des durées : il reste juste sur une VM chargée. Une écriture du cœur qui n'appelle pas `bump` rendrait des vues périmées.
```

Chemin : `04_Pieges/roomboard-tuiles-pdf-couture-webkit.md`

```markdown
---
id: roomboard-tuiles-pdf-couture-webkit
type: piege
summary: "Deux drawImage voisins à cheval sur un pixel : Chromium le couvre en entier, WebKit lisse les bords et laisse voir le fond ; lire la couture avant d'omettre une couche du dessous."
created: 2026-12-23
evidence: "apps/web/src/engine/render/pdf-tiles.ts (tightSeams) ; mesure Playwright : Chromium 0/255, WebKit 64/255 ; PR #225"
---
# Tuiles de canvas : la couture se voit dans WebKit

**Symptôme évité** : sans palier grossier sous les tuiles nettes d'un PDF, de fines lignes claires paraîtraient entre les tuiles sur iPad et Mac.
**Cause** : WebKit lisse les bords d'un `drawImage` placé sur une coordonnée non entière ; Chromium non.
**Correction** : `tightSeams` dessine deux images sur un canvas de 4 px et lit le pixel commun, une fois. Couture pleine : les paliers recouverts ne se peignent pas (11,5 → 3,6 ms par cran de zoom). Sinon, dessin d'avant.
```

Chemin : `02_Decisions/2026-12-23-roomboard-vues-partagees-par-version.md`

```markdown
---
id: 2026-12-23-roomboard-vues-partagees-par-version
type: decision
summary: "RoomBoard : les vues d'éléments et listes d'ids rendues par le cœur TypeScript sont partagées par tous les appelants tant que la version du document ne change pas ; elles ne se modifient jamais."
created: 2026-12-23
status: actif
evidence: "docs/plans/or91-latence-cadrage.md (D1 à D3) ; suite web jouée avec des vues gelées en profondeur : aucune écriture ; PR #223"
---
# RoomBoard : vues partagées par version (prise par l'agent)

**Contexte** : relire la page à chaque événement coûtait le carré du nombre de traits.
**Décision** : `element(id)` rend le même objet pour une même version. Types en lecture seule, listes gelées, vues non gelées (coût à chaque lecture).
**Conséquences** : un appelant qui veut modifier copie d'abord ; un signal Solid qui dépend d'un objet neuf à chaque lecture ne se redéclenche plus sans écriture. Voir [[roomboard-page-relue-a-chaque-trait-relache]].
```

Chemin : `00_Journal/2026-12-23-or91-latence-stylet-tactile.md`

```markdown
---
id: 2026-12-23-or91-latence-stylet-tactile
type: journal
summary: "OR91 clos (PR #223 et #225) : relâché, zoom, pincement, glisser et gomme de RoomBoard presque indépendants du nombre de traits ; aucun écran interactif mesuré, essais du PC prêts."
created: 2026-12-23
---
# OR91 — latence du stylet et du tactile (clos)

À 1 500 traits, sur la VM : relâché 141 → 11 ms, cran de zoom 61 → 2,9 ms, relâché de la gomme 276 → 42 ms. Pixels identiques. Voir [[roomboard-page-relue-a-chaque-trait-relache]] et [[roomboard-tuiles-pdf-couture-webkit]].
Reste : `docs/essais/or91-latence-pc.md` (PC-1 à PC-5), qui décidera du groupe B d'OR90 ; une vidéo en lecture repeint toujours la scène à chaque image.
```
