# État — ot89-solides-relief

Statut : en attente — fusion après la version 0.1.5 et la PR 275
Gabarit : courte
Objectif : Les solides ont la matière et la lumière des dés, et leurs arêtes et leurs faces se comptent toujours.
Avancement : 3/3 tâches terminées
Étage : 4 — depuis 2026-12-26 18:15
Questions à Jérôme : —
Worktree : /home/adminjd/taches/ot89 (clone neuf, demandé par le brief)   Branche : feat/ot89-solides-relief   Base : PR 275 @ 7a09e311 + origin/main @ 381b52af
Cadrage : docs/plans/ot89-solides-relief-cadrage.md   Plan(s) : docs/plans/ot89-solides-relief-PLAN.md   PR : —

## Référence
Complète : CI de `main` et de la PR 275.

## Compteurs
vagues sans progrès 0/2 · correctifs de fin 1/2

## Relecture unique
Tour 1 : 1 `major` (solide importé en GLB, image avec ombre sans la marque), 3 `minor`. Tour 2 : `major` clos, aucun neuf.
Restent en `minor` : ombre coupée au bord de l'image quand une pièce éclatée est tirée à la limite ; le bout d'une pièce tirée très
en arrière peut passer derrière le sol ; la scène des solides reste en mémoire (coût fixe : la refaire à chaque solide choisi coûterait un
arrêt visible).

## Scénarios
S1 à S5 : `scripts/essais/solides-navigateur.mjs`, partie O1 et parties existantes. Captures : `~/rapports/ot89-oeil/` (VM), `avant` et `apres`.

## Pièges trouvés
- Deux lampes font deux reflets sur la sphère et le cône : une seule éclaire, le soleil ne porte que l'ombre.
- Le contour d'un rond est à moitié caché par sa propre surface : tracé sans test de profondeur, sauf en vue éclatée.
- PR 275 (OT88) est la base : fusionner celle-ci d'abord. PR 273 (OT90) touche aussi `canvas2d.ts`.

## Notes du coffre à poser

Chemin : `02_Decisions/2026-12-26-roomboard-solides-dans-le-style-des-des.md`

```markdown
---
id: 2026-12-26-roomboard-solides-dans-le-style-des-des
type: decision
summary: "RoomBoard OT89 : les solides ont la matière et l'ombre des dés, arêtes tracées ; l'ombre déborde de la boîte de l'élément (30 % à droite et en bas) et le nom de l'instantané (.ombre.png) le dit ; un ancien solide garde son image jusqu'au premier geste."
created: 2026-12-26
status: actif
evidence: "docs/plans/ot89-solides-relief-cadrage.md ; apps/web/src/platform/model-view-three.ts, apps/web/src/engine/render/solid-shadow.ts ; scripts/essais/solides-navigateur.mjs (O1)"
---

# RoomBoard : les solides dans le style des dés (OT89)

Demande de Jérôme, 26/12/2026 : le style des dés pour les autres outils, « Go avec changements ». Les choix ci-dessous sont pris par l'agent.

- L'élément garde sa boîte (place, taille, sélection). Seule l'image déborde. Tout écrivain d'un instantané de solide le nomme par `snapshotName`.
- Le solide tourne devant une caméra fixe : l'ombre et la lumière restent celles des dés à toute vue.
- Le soleil des dés ne porte que l'ombre. Une lampe plus rasante éclaire les faces : avec la lumière des dés, une face tombait à 22 % de la plus claire (seuil d'OJ8 : 45 %).
- Largeur des arêtes en proportion de la boîte (4 pour 480). Renverse « 2 px de l'image » (OH49).
- Faces en violet clair `#8B6FEF`. Renverse `#EDE8FD` (OH49).
- Un ancien fichier garde ses images : les refaire à l'ouverture chargerait la 3D et modifierait un fichier que personne n'a touché.
```

Chemin : `04_Pieges/three-ombre-vsm-traces-au-bord-de-la-carte.md`

```markdown
---
id: three-ombre-vsm-traces-au-bord-de-la-carte
type: piege
summary: "three.js, VSMShadowMap : le bord de la carte d'ombre laisse des points gris très pâles sur un sol transparent ; élargir la caméra d'ombre au-delà de l'image visible"
created: 2026-12-26
status: actif
evidence: "roomboard OT89, apps/web/src/platform/model-view-three.ts (`aimStage`, fitRelief à 3,4 rayons) ; 101 pixels parasites dans la capture à 2,6 rayons, 0 à 3,4"
---
# Des points pâles loin de l'objet

Avec une ombre VSM floue, le sol qui dépasse le champ de la caméra d'ombre reçoit une ligne de points gris (écart de 1 à 6 sur 255), invisible au premier regard.

Signe : des pixels non blancs, en diagonale, loin de l'objet.
Remède : un champ d'ombre plus large que l'image rendue.
```
