# Cadrage — ot89-solides-relief

**Demande** : les solides de l'application ont la matière et la lumière des dés, et leurs arêtes et leurs faces se comptent toujours.
Jérôme, 26/12, devant les dés en 3D : « Le design des dés est magnifique, peux-tu utiliser ce style pour les autres outils ? », puis
« Go pour les sept outils », puis, images d'OT84 vues, « Go avec changements » (les deux changements visent d'autres outils).
**Gabarit** : courte. Base : `feat/ot88-roue-relief` @ `7a09e311` (PR 275, non fusionnée) + `origin/main` @ `381b52af`.

## Décisions

| # | point | décision | source | réversible ? |
|---|---|---|---|---|
| 1 | Matière et ombre | `PLASTIC`, soleil, sol et flou de `platform/relief-three.ts`, dans une scène de relief propre aux solides. Le solide tourne devant une caméra fixe : lumière et ombre restent celles des dés, quelle que soit la vue. | brief 1 ; `style.md` ; `sources/solides.ts` | oui |
| 2 | Teinte | Violet clair de la charte `#8B6FEF` au lieu de `#EDE8FD` ; « Couleur des faces » garde ses sept pastels. | maquette vue par Jérôme | oui |
| 3 | Force des lumières | Le soleil des dés ne porte que l'ombre. Une lampe du même côté (en haut à gauche), plus rasante, éclaire les faces, avec plus d'ambiance. Avec les valeurs des dés, une face tombe à 22 % de la plus claire et deux faces voisines ne diffèrent que de 6 % ; OJ8 exige 45 % et 8 %. | OJ8, `solid-light.test.ts` ; calcul du 26/12 | oui |
| 4 | Arêtes | Tracées, cachées en pointillés comme aujourd'hui. Leur largeur suit la boîte (4 px pour 480, 3 px pour les cachées) : l'image de la page et celle du geste ont le même trait. Avant : 2 px de l'image, soit moins d'un demi-pixel sur la page. Renverse « 2 px de l'image rendue » (OH49 #9, #12). | brief 1 ; captures d'OT84 | oui |
| 5 | Pièce choisie | Le violet `#6044EB` ne se voit pas sur `#8B6FEF` : trait blanc bordé de marine, plus large que les arêtes. | hypothèse H2 | oui |
| 6 | Boîte de l'ombre | L'élément garde sa boîte (place, taille, sélection, toucher). L'image déborde à droite et en bas de 30 % de la boîte. | brief 2 | oui |
| 7 | Marque de l'image | Le nom de l'instantané finit par `.ombre.png`. Aucun champ neuf, cœur intact. Un RoomBoard plus ancien montre l'image entière dans la boîte : solide plus petit, sans déformation (débord égal sur les deux côtés). | `api.ts` `AssetInfo.name` | A1 |
| 8 | Anciens fichiers | Ils gardent leur ancienne image, à la même place et à la même taille, jusqu'à ce qu'on tourne ou règle le solide. Refaire les images à l'ouverture chargerait la 3D, modifierait un fichier que personne n'a touché et ne marcherait pas sans carte graphique (OH49 #13). | brief 3 ; OH49 #13 | H1 |
| 9 | Taille de l'image | 2 048 px au total, débord compris : même mémoire qu'avant, 540 points par pouce pour un solide de 480 sur A4. | OH49 #12 | oui |
| 10 | Export USDZ, GLB | Même forme, teinte neuve. | brief 4 | oui |
| 11 | Vignettes de l'outil, icônes, dessins de l'Aide | À plat, inchangés : l'Aide montre des schémas, aucun geste ne change. | brief 5, interdits | oui |
| 12 | Vignettes de bibliothèque, PDF d'une page infinie | Le cadre s'élargit pour ne pas couper l'ombre. Une page à cadre fixe ne grandit pas pour une ombre. | brief 2 | oui |

## Carte d'impact

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `platform/model-view-three.ts`, `platform/relief-three.ts` | oui | rendu des solides, lumières réglables | V |
| `engine/maths/solids.ts` | oui | teinte, taille d'image, marque et débord de l'ombre | V |
| `engine/render/canvas2d.ts`, `model-frames.ts`, `platform/model-sessions.ts` | oui | image peinte avec son débord | V |
| `app/session-solids.ts`, `app/board-session.ts`, `platform/model3d-handlers.ts` | oui | nom de l'instantané (quatre écritures, import compris) | V |
| `app/thumbnail.ts`, `app/pdf-export.ts` | oui | cadre élargi | V |
| `engine/maths/usdz.ts`, `solidGlb` | non | suivent la teinte | V |
| `crates/`, `apps/cli` | non | la CLI écrit et relit le nom tel quel | S |
| `scripts/essais/solides-navigateur.mjs` | oui | scénarios neufs | V |
| `c15-3d`, `ot57`, `ot73`, `ot76` S5 | non | à garder verts | V |

**Effets de bord** : relief importé inchangé (`model-view-three.test.ts`, 35°, lumières 1,2 et 1,5) ; dés et roue inchangés
(`reliefScene` garde ses valeurs par défaut) ; USDZ (`usdz.test.ts`, couleur).
**Chantiers en cours** : PR 275 (OT88, base), OT87 (PR 272), OT90 (PR 273, `canvas2d.ts`), OT91.
**Termes cherchés** : `snapshot`, `SOLID_EDGE_PX`, `SOLID_FACE`, `solidFaceLight`, `assetName`, `paintModel3d`, `exportPainterOptions`, `pageExportRect`.
**Modules à réutiliser ou à étendre** :
- lumière, ombre, matière · `platform/relief-three.ts` `reliefScene`, `fitRelief`, `renderRelief`, `PLASTIC` · étendre
- cadrage, contour, arêtes · `orbitPose`, `solidSilhouette`, `solidRoot` · réutiliser
- débord et marque de l'image · nouveau module court `engine/render/solid-shadow.ts` ; rien trouvé pour `bleed`, `margin`, `shadow`

## Hypothèses à revoir
Visibles : H1 un ancien solide change d'aspect au premier geste, pas à l'ouverture ; H2 pièce choisie en blanc bordé de marine.

## Décisions d'architecture
**A1 — la marque est dans le nom de l'image.** Contexte : la page, le PDF et les vignettes doivent savoir, sans lire de fichier, si
l'image porte son ombre. Décision : suffixe `.ombre.png` du nom de l'asset, lu par `SceneSource.asset`. Écartés : un champ du cœur
(format, CLI, relecture par les anciennes versions), une mesure de l'image (le cache la réduit). Conséquence : tout écrivain d'un
instantané de solide passe par `snapshotName`.

## Scénarios d'acceptation
- S1 Poser les sept solides : violet, ombre en bas à droite, arêtes et arêtes cachées visibles ; la sélection garde sa boîte.
- S2 Tourner un solide au doigt, relâcher, cliquer à côté : l'image de la page est celle du geste, à la même place.
- S3 Ouvrir un fichier d'avant : même place, même taille, ancienne image ; le tourner donne la nouvelle, sans saut.
- S4 Exporter en PDF : les solides ont leur ombre entière.
- S5 Vue éclatée : la pièce choisie se voit ; dépliage inchangé ; USDZ et GLB valides.

## Hors périmètre
Vignettes de l'outil ; ombre d'un solide sur un autre objet.

## Portes immédiates
Aucune.
