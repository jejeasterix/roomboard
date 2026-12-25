# Cadrage — ot76-des-3d

**Demande** : l'enseignant lance de vrais dés en 3D (4, 6, 8, 10, 12, 20 faces) sur tout le tableau ; ils roulent, se
cognent, s'arrêtent, sonnent, et toute la classe lit le résultat. Jérôme, 25/12 : « il faut être beaucoup plus ambitieux,
avec une véritable animation de jet de dés en 3d », puis « Ajoute le son et les autres types de dés ». **Gabarit** : chantier.
Base : `origin/main` @ `7dd33b68`.

## Décisions

| # | point | décision | source | réversible ? |
|---|---|---|---|---|
| 1 | Où vit l'état | Le jet est tiré par `rollDice(faces, src)` avant tout calcul (OH15 #13 gardé). La valeur n'est montrée ni lue avant l'arrêt du dernier dé (**renverse** la moitié de #13 : « total aussitôt »). | brief 3, 5 | oui |
| 2 | Valeur juste | La trajectoire est calculée d'avance sans numéro. Chaque forme a un groupe de rotations qui la superpose à elle-même : on pose le dé dessiné tourné d'une de ces rotations, choisie pour que la face qui finit dessus porte la valeur tirée. Numérotation fixe, donc opposées = 7 toujours. | brief 3 | oui |
| 3 | Jets refusés | Une trajectoire qui finit de travers, empilée, hors écran, sous une fenêtre ou trop longue est jetée avant d'être vue, et une autre est calculée. Aucune valable : résultat tout de suite (repli). | brief 3 | oui |
| 4 | Physique | Calcul maison ou bibliothèque : voir « Choix de la physique » plus bas. | brief 2 | oui |
| 5 | Rendu | Un seul `WebGLRenderer`, celui de `model-view-three.ts`, prêté au module `dice-view-three.ts` ; l'image est recopiée dans une toile 2D posée sur le tableau. GC17 devient : `three` n'est importé que par les modules `platform/*-three.ts`, toujours par `import()`. | brief 7 ; GC17, X20 | oui |
| 6 | Vue | Caméra au-dessus, décentrée : le plan de la table se confond avec l'écran, une face posée n'est jamais déformée, et le bord avant des dés se voit. | brief 1 | oui |
| 7 | Dé à 4 faces | Un numéro par sommet, écrit autour de la pointe : vu de dessus, on lit un seul grand numéro, au centre. | brief 8 | H1 |
| 8 | Dé à 10 faces | Trapézoèdre pentagonal, 1 à 10, opposées = 11. | brief 8 | oui |
| 9 | Composer | Une case par sorte : toucher ajoute, « − » dessous retire ; 1 à 6 dés en tout ; départ deux dés à 6 faces ; gardé pour la séance. Clavier « + » et « − » : la dernière sorte touchée. | brief 8 | H2 |
| 10 | Lancer | Bouton ou dés de la fenêtre : tout le jet. Glisser depuis la fenêtre : tout le jet, sens et force du doigt. Sur la table : toucher ou lancer un dé ne relance que lui, les autres ne bougent pas. | brief 4 | H3 |
| 11 | Ranger | Dés posés : toucher ailleurs les range ; pendant le jet : toucher le termine. La page ne reçoit rien de ces touchers. | brief 4, 5 | H4 |
| 12 | Résultat | Bandeau sur le tableau, à une place sans dé : chaque valeur dans la silhouette de son dé, puis le total. La fenêtre garde le total. | brief 5 | oui |
| 13 | Plusieurs fenêtres | Permises ; un seul jet sur le tableau : jeter depuis l'une range les dés de l'autre, dont le résultat reste dans sa fenêtre. | brief 10 | oui |
| 14 | Repli | Sans WebGL ou mouvement réduit : résultat tout de suite, faces à plat, aucun son. Le tremblement de 600 ms disparaît. | brief 6 | oui |
| 15 | Son | Fabriqué par Web Audio (bruit filtré et résonances), déclenché par les chocs de la physique ; compresseur ; réglage d'appareil `roomboard.des.son`, allumé au départ. | brief 9 | oui |
| 16 | Vidéo | « Filmer le tableau » recopie `#scene` et `#interaction` et le micro seulement (`trace/recording.ts`) : ni les dés ni leur son n'entrent, sauf le son repris par le micro. Rien n'est ajouté. | brief 9 | oui |
| 17 | Suite OT79 | `DieKind` est une clé d'un registre ; une face porte une `FaceMark` (points ou texte), une valeur à part. | brief 8 | oui |
| 18 | Annotation | La fenêtre des dés n'y existe pas (`App.tsx`, `annotating()`) : rien à faire. | code | oui |

## Carte d'impact

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/ui/DiceWindow.tsx`, `.test.tsx` | oui | fenêtre refaite | V |
| `apps/web/src/chance/random.ts`, `session.ts`, tests | oui | tirage par sorte, composition | V |
| `apps/web/src/platform/model-view-three.ts`, `model-view.ts` | oui | prêt du rendu | V |
| `apps/web/src/platform/chime.ts` | oui | ouverture du contexte audio mise en commun | V |
| `apps/web/src/device-settings.ts` | oui | son des dés | V |
| `apps/web/src/ui/App.tsx`, `main.ts` | oui | montage | V |
| `apps/web/src/ui/shortcuts.ts` (lignes `chance-*`) | oui | aide | V |
| `apps/web/src/ui/chance.css` | oui | règles `.rb-dice-*` parties dans `dice.css` | V |
| `scripts/essais/oh15-le-hasard-navigateur.mjs`, `scripts/verifier.sh` | oui | S1, S2 ; essai neuf | V |
| `apps/cli`, format de fichier, `crates/` | non | aucun état enregistré | V |
| `ui/DrawWindow.tsx`, `ui/ClassWindow.tsx` | non | tests à garder verts | V |

**Effets de bord** : total muet pendant le jet (`DiceWindow.test.tsx`) ; solide sur la page inchangé après un jet (essai
navigateur) ; carillon du minuteur inchangé (`chime.test.ts`).
**Chantiers en cours** : OT37 (PR 265 : `App.tsx`, `device-settings.ts`, `shortcuts.ts`, `verifier.sh`, essai `oh15`), OT70, OT73, OT74.
**Termes cherchés** : `DiceWindow`, `rollDice`, `data-dice`, `rb-die`, `model-view-three`, `AudioContext`, `captureStream`,
`WebGLRenderer`, `dodecahedron`, `z-index`.
**Modules à réutiliser ou à étendre** :
- rendu 3D · `platform/model-view-three.ts` · `ModelView.shared()` neuf · étendre
- chargement à la demande · `platform/model-view.ts` `createModelViewLoader`, `drawSize` · réutiliser
- hasard · `chance/random.ts` `randomInt`, `rollDice` · étendre
- cadre de fenêtre · `ui/ClassWindow.tsx` · réutiliser
- contexte audio · `platform/chime.ts` · étendre (fonction commune)
- réglage d'appareil · `device-settings.ts` `readFlag`, `keepFlag` · étendre
- solides réguliers · `engine/maths/solids.ts` n'a ni octaèdre, ni dodécaèdre, ni icosaèdre, ni coins arrondis · nouveau module `chance/dice/shapes.ts`

## Hypothèses à revoir
Visibles : H1 lecture du dé à 4 faces ; H2 cases et « − » ; H3 un dé de la table se relance seul, tous depuis la fenêtre ;
H4 toucher ailleurs range. Autres : une couleur de la charte par sorte ; dés agrandis quand ils sont peu nombreux.

## Choix de la physique
**Retenu : calcul maison** (`chance/dice/physics.ts`, environ 400 lignes). Six dés, même table, mêmes départs, 60 jets par
sorte, réglages d'usine pour les deux bibliothèques (elles n'ont pas été réglées aussi finement que le calcul maison) :

| | maison | cannon-es 0.20.0 (MIT) | Rapier 0.21.0 (Apache-2.0) |
|---|---|---|---|
| poids réduit / compressé | 6 Ko / 3 Ko | 123 Ko / 36 Ko | 4,3 Mo / 1,65 Mo |
| dés mal posés, six à 6 faces | 1,4 % | 16,1 % | 4,7 % |
| dés mal posés, six à 10 faces | 3,1 % | 24,4 % | 18,6 % |
| dés mal posés, six à 20 faces | 9,4 % | 25,0 % | 16,9 % |
| temps d'un jet (VM), six à 20 faces | 47 ms | 87 ms | 39 ms |
| entretien | à nous, couvert par 7 000 jets d'essai | dernière version en août 2022 | actif, module Wasm de plus |

« Mal posé » : penché, ou sur un autre dé ; ces jets sont refusés avant d'être vus. Un petit calcul suffit parce que le besoin est étroit :
six dés convexes, une table plane, aucun empilement à tenir. Les arêtes arrondies comptent dans les chocs. Limite : un seul point
de contact entre deux dés ; il ne faudrait pas s'en servir pour empiler des solides.

## Scénarios d'acceptation
- S1 Ouvrir les Dés, jeter : deux dés traversent le tableau, s'arrêtent à plat ; le total n'apparaît qu'à l'arrêt et vaut la somme des faces.
- S2 Glisser depuis les dés de la fenêtre et lâcher : les dés partent dans le sens du doigt.
- S3 Composer deux dés à 6 faces et un à 20, jeter, toucher un seul dé : lui seul change.
- S4 Toucher pendant le jet : fini tout de suite, sans son ; toucher ailleurs : rangés ; aucun trait sur la page.
- S5 Couper le son, fermer, rouvrir : toujours coupé. Poser le total. Un solide de la page n'a pas changé d'un pixel.

## Hors périmètre
Dé à cent faces, images, mots, bonus, opérations, bouton de page (OT79). Aide illustrée (OT75).

## Portes immédiates
Aucune.
