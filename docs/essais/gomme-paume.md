# Essai OG25 — gomme automatique à la surface de contact

Essai : `node scripts/essais/gomme-paume-navigateur.mjs` (joué par `scripts/verifier.sh --e2e`), Chromium de Playwright
sur la VM, `deviceScaleFactor` 2, `PointerEvent` synthétiques sur `#stage` ; scénarios S1 à S8 du cadrage
(`docs/plans/gomme-surface-contact-cadrage.md`, § 6). Captures : `docs/design/captures/gomme-surface-contact/`.

## Témoin CDP (consigné, pas une porte)

Relevé le 2026-11-27 sur 6c9d4cea : `Input.dispatchTouchEvent` avec `radiusX` 40 et `radiusY` 40 donne un `pointerdown` de
`width` 80 et `height` 80.

Lecture : W = 80, Chromium rend le diamètre du contact (le double du rayon).

## Cible tactile du panneau Réglages

Les boutons du panneau Réglages mesuraient 21 px de haut. OG25 leur donne `min-block-size: 44px` (`rb.css`), la cible
tactile du cadrage design ; l'essai exige 44 px au moins pour le bouton `data-reglage="gomme-paume"`.

## Hors VM

Calibrage du seuil de 80 px (H2) et rejet de paume du pilote Windows (H15) : sur l'écran interactif, avec Jérôme.

### Scénario à jouer sur un vrai écran tactile (Jérôme)

Sur l'écran interactif (WebView2 sous Windows), puis sur un iPad si possible. Avant chaque point : outil Stylo, couleur
rouge, épaisseur moyenne ; quelques traits au tableau.

1. **Doigt** : tracer au doigt. Attendu : un trait rouge, aucun anneau.
2. **Stylet** : tracer au stylet, même en appuyant fort ou de biais. Attendu : un trait, jamais de gomme.
3. **Paume** : poser la paume à plat sur des traits, la glisser, la lever. Attendu : un anneau violet fin apparaît,
   de la taille de la paume ; les traits sous le passage sont coupés ; au lever, l'anneau disparaît et le doigt
   dessine de nouveau en rouge, même épaisseur. Ctrl+Z une fois : tous les traits gommés reviennent.
4. **Poing** : même geste, poing fermé. Attendu : comme la paume, anneau plus petit.
5. **Trois doigts serrés** : poser trois doigts collés et glisser. Attendu : gomme ; les mêmes trois doigts écartés
   d'une main ouverte ne gomment pas.
6. **Deux doigts** : pincer pour zoomer, glisser à deux doigts. Attendu : zoom et défilement comme avant, jamais de
   gomme ; une paume posée pendant un pincement déjà commencé ne gomme pas.
7. **Réglage** : Ctrl+Maj+H (ou Réglages, « Gomme automatique à la paume : coupée »), puis refaire le point 3.
   Attendu : la paume ne gomme plus ; le réglage reste coupé après rechargement.

À relever pour H2 : la taille lue pour un doigt, un pouce à plat, une paume et un poing (anneau visible ou non).

## OJ85 (07/12) — retour de Jérôme sur l'ENI et protocole court

Retour de Jérôme après la 0.1.2 sous Windows : « je n'ai pas vu que la paume était prise en compte ».

Ce qui change dans la version suivante :
- **Trois doigts serrés gomment même si l'écran ne donne pas la taille du toucher.** Avant, sur un écran qui ne la
  donne pas, ni la paume ni les trois doigts ne pouvaient gommer (déc. 11 d'OG25, renversée).
- **Relevé des touchers** : Réglages, section « Stylet et doigt », partie « Relevé des touchers ». Il montre les 5 derniers touchers : la taille
  lue en px, « gomme » si la gomme s'est ouverte, « annulé par l'écran » si Windows a annulé le toucher, ou pourquoi
  une grande surface n'a pas gommé (outil, taille atteinte trop tard, autre geste en cours, gomme coupée).
- **Gomme d'objet** et **Effacer toute la page** : dans la rangée qui apparaît sous la barre quand la Gomme est choisie.

Causes possibles, non vérifiées sans l'écran :
- l'écran ne donne pas la taille du toucher (le relevé dit alors « l'écran ne donne pas la taille ») ;
- Windows annule la paume (rejet de paume du pilote) : le relevé dit « annulé par l'écran » ;
- le seuil de 80 px ne convient pas à l'écran (H2) : le relevé donne la taille d'une paume ;
- les gestes tactiles de Windows à trois et quatre doigts prennent la main (Paramètres > Bluetooth et appareils >
  Toucher > « Gestes tactiles à trois et quatre doigts »).

### Protocole (10 minutes, sur l'ENI, dans RoomBoard installé)

1. **Paume.** Choisir le Stylo. Tracer trois traits au doigt. Poser la paume à plat sur un trait, la glisser, la lever.
   Attendu : un anneau violet, le trait coupé.
2. **Trois doigts.** Poser trois doigts serrés sur un trait et glisser. Attendu : le trait coupé. Si Windows change de
   fenêtre ou montre le bureau : couper « Gestes tactiles à trois et quatre doigts » dans les Paramètres, puis refaire.
3. **Relevé.** Ouvrir Réglages, section « Stylet et doigt », partie « Relevé des touchers ». Noter les lignes (photo de l'écran) : un doigt, un pouce
   à plat, une paume, un poing. Elles servent à caler le seuil de 80 px.
4. **Gomme d'objet.** Dessiner un trait et un rectangle. Choisir la Gomme : une rangée apparaît sous la barre. Toucher
   « Gommer en entier » (carré barré), puis passer sur le trait et le rectangle. Attendu : les deux disparaissent
   en entier. Ctrl+Z (ou Annuler) les rend. Au clavier : Maj+E passe de « une partie » à « en entier ».
5. **Effacer la page.** Dans la même rangée, toucher « Effacer toute la page » (corbeille). Attendu : la page est vide,
   l'avis « Page effacée. » avec un bouton « Annuler » qui rend tout. Au clavier : Ctrl+Maj+X.
6. **Annotation du bureau.** Refaire 4 et 5 en annotation du bureau. Attendu : même effet (l'avis n'y est pas montré ;
   Annuler de la barre rend tout).

Essai navigateur sur la VM : `node scripts/essais/oj85-gomme-navigateur.mjs` (joué par `scripts/verifier.sh --e2e`),
captures `docs/design/captures/gomme/` (avant : `avant-*.png`, après : `apres-*.png`).
