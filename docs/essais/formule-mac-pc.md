# Essais à faire au Mac et au PC — outil « Formule » (OH46 M4)

Pour : Jérôme, avant le merge de la branche `feat/oh46-formule` (décision 2 : « Avant : un essai sur iPad et dans
l'application Windows (clavier de maths, polices locales) »). Durée : 20 min par appareil, plus le build.
La VM a prouvé Chromium sans fenêtre (pointeur touch, réseau coupé, CSP de la coque) : `scripts/essais/mathlive-essai.mjs`
et `scripts/essais/formule-navigateur.mjs`. Le WebKit de Playwright (Linux) pose aussi la formule :
`formule-clavier-accessible.mjs` et `os6-formule-robuste.mjs`, `--navigateur webkit` ; c'est un indice, pas une preuve pour
iPadOS. Restent WebKit (iPad, Safari, coque macOS) et WebView2 (coque Windows).

## iPad de Jérôme : les gestes qu'aucun essai automatique ne couvre

Servir la page en `https` (§ 1 et § 2, commandes à lancer sur le Mac), puis, sur l'iPad, dans cet ordre. Le reste de cette
fiche est joué par la VM, ou concerne le PC et le Mac.

| # | geste | ce qui doit se passer |
|---|---|---|
| 1 | Ouvrir l'adresse `https://…:4173/` dans Safari et accepter l'avertissement | RoomBoard s'ouvre |
| 2 | « Outils de classe », « Maths », « Formule », puis toucher la page | le cadre et le clavier de maths s'ouvrent ; le clavier de l'iPad (lettres) ne s'ouvre pas |
| 3 | Taper `1 2 3 4` très vite, à deux doigts | `1234` exact, aucun chiffre doublé ni perdu |
| 4 | Effacer. Onglet « Fractions et racines », « a/b » ; onglet « Nombres », 1 ; toucher la case du bas, 2 ; « Terminé » | la fraction est sur la page, avec les mêmes chiffres que dans le cadre (ni vide, ni en police ordinaire) |
| 5 | Pincer pour zoomer à 200 % | la formule reste nette |
| 6 | Double toucher la formule, au doigt puis à l'Apple Pencil | elle se rouvre les deux fois ; Safari ne zoome pas |
| 7 | Passer en mode Avion, puis poser neuf autres formules de suite | toutes s'affichent, sans message d'erreur |
| 8 | Si un clavier Bluetooth est là : `@`, `<`, `/`, `^` puis `2` dans le cadre | aucun texte commençant par `\` ; une fraction, un exposant |

Si « Terminé » échoue, la raison est écrite dans le cadre : la recopier telle quelle.

## 1. Construire la branche (Mac ou PC)
```sh
git fetch origin
git switch feat/oh46-formule
pnpm install --frozen-lockfile
cargo build -p roomboard-wasm --target wasm32-unknown-unknown --release
wasm-bindgen --target web --remove-name-section --out-dir apps/web/src/wasm target/wasm32-unknown-unknown/release/roomboard_wasm.wasm
cargo build -p roomboard-formats-wasm --target wasm32-unknown-unknown --release
wasm-bindgen --target web --remove-name-section --out-dir apps/web/src/wasm-formats target/wasm32-unknown-unknown/release/roomboard_formats_wasm.wasm
pnpm exec wasm-opt -Oz apps/web/src/wasm-formats/roomboard_formats_wasm_bg.wasm -o apps/web/src/wasm-formats/roomboard_formats_wasm_bg.wasm
pnpm exec wasm-opt -Oz apps/web/src/wasm/roomboard_wasm_bg.wasm -o apps/web/src/wasm/roomboard_wasm_bg.wasm
pnpm --filter @roomboard/web build
```
Contrôle : `apps/web/dist/mathlive/fonts/` contient 20 fichiers `KaTeX_*.woff2` et `apps/web/dist/assets/` un
`mathlive-*.js`.

## 2. Page à ouvrir

**iPad (Safari)** : servir le build depuis le Mac, sur le même Wi-Fi, **en `https`**. En `http` sur une adresse du réseau,
le navigateur retire `crypto.subtle`. Depuis OS6, RoomBoard s'en passe pour poser une image, mais l'essai doit se jouer dans
les conditions de la version en ligne. Sur le Mac :
```sh
IP=$(ipconfig getifaddr en0)
mkdir -p ~/roomboard-cert
openssl req -x509 -newkey rsa:2048 -nodes -days 7 -keyout ~/roomboard-cert/cle.pem -out ~/roomboard-cert/cert.pem \
  -subj "/CN=RoomBoard essai" -addext "subjectAltName=IP:$IP" -addext "extendedKeyUsage=serverAuth"
ROOMBOARD_CERT=~/roomboard-cert pnpm --filter @roomboard/web exec vite preview --host --port 4173
```
(`en0` est le Wi-Fi de la plupart des Mac ; si `$IP` est vide, prendre l'adresse dans Réglages ▸ Wi-Fi ▸ Détails.)
Sur l'iPad, ouvrir `https://<adresse du Mac>:4173/` (ligne `Network:` écrite par vite). Safari prévient que la connexion
n'est pas privée, car le certificat est fait maison : « Afficher les détails », puis « visiter ce site web ».
Contrôle avant tout geste, dans la console de l'Inspecteur web : `isSecureContext` doit rendre `true`. S'il rend `false`,
l'adresse est en `http` : la corriger. Après l'essai, supprimer le dossier `~/roomboard-cert`. L'application iOS
n'est pas construite par ce chantier : si une version de la branche est installée, même parcours.

**Mac (coque macOS) et PC (application Windows)** : la coque sert `apps/web/dist` avec sa CSP :
```sh
pnpm --filter @roomboard/desktop tauri dev
```
Sous Windows, construire l'installeur comme `docs/essais/coque-windows.md` § 2 si l'on veut l'application installée.

## 3. Gestes, dans l'ordre

| # | geste | ce qu'on regarde |
|---|---|---|
| 1 | Ouvrir RoomBoard (page vide) | rien ne se charge de MathLive : Safari, Réglages ▸ Safari ▸ Avancé ▸ Inspecteur web depuis le Mac, onglet Réseau : aucun `mathlive-*.js` ni `KaTeX_*.woff2` |
| 2 | Toucher « Outils de classe », onglet « Maths » | une vignette « Formule » (icône racine), à côté de « Calculatrice » |
| 3 | Toucher « Formule », puis toucher la page (PC à l'outil de gestes : § 3 bis) | un cadre au bord violet s'ouvre au point touché ; le clavier de maths monte en bas, avec trois onglets « Nombres », « Fractions et racines », « Symboles » ; le cadre reste visible au-dessus du clavier ; le clavier du système (lettres) ne s'ouvre pas |
| 4 | Couper le réseau : iPad en mode Avion (la page est déjà chargée) ; PC : Wi-Fi coupé, câble débranché ; Mac : Wi-Fi coupé | la suite marche sans réseau, aucun message d'erreur |
| 5 | Onglet « Fractions et racines », toucher « a/b » | une fraction avec deux cases ; la case du haut est violette |
| 6 | Onglet « Nombres », toucher 1, puis **toucher la case du bas** au doigt, toucher 2 | 1 en haut, 2 en bas |
| 7 | Toucher la flèche → du clavier de maths (sortir de la fraction), onglet « Fractions et racines », « √ », onglet « Nombres », 9 | une racine de 9 après la fraction |
| 8 | Onglet « Fractions et racines », « x² », « Nombres », 2 | un exposant 2 |
| 9 | Toucher « Terminé » | le cadre et le clavier se ferment ; la formule est sur la page, choisie, à la taille d'un texte. Si la pose échoue, le cadre reste ouvert avec la formule, il en donne la cause et « Abandonner » paraît : noter le texte exact de l'avis, puis toucher « Terminé » de nouveau |
| 10 | Pincer pour zoomer à 200 % | la formule reste nette (traits fins de la fraction et de la racine sans flou ni escalier) |
| 11 | Double toucher sur la formule | le cadre se rouvre avec la formule, prête à modifier |
| 12 | Au clavier (clavier Bluetooth de l'iPad, ou clavier du Mac et du PC) : `→` et `←` | le curseur passe d'une case à l'autre |
| 13 | Taper `+`, `1`, `/`, `2`, `→`, `^`, `3`, puis Échap | Échap termine : la formule modifiée remplace l'ancienne, à la même place |
| 14 | Ctrl+Z (⌘Z sur Mac) | la formule d'avant revient en une seule fois |
| 15 | Entrée (la formule choisie) | elle se rouvre ; Échap la ferme sans rien changer |
| 16 | Enregistrer (Ctrl+S), fermer, rouvrir le fichier | la formule s'affiche ; l'Inspecteur ou l'onglet Réseau ne montre aucun `mathlive-*.js` tant qu'on ne la rouvre pas |
| 17 | Exporter en PDF | la formule est dans le PDF, nette |
| 18 | Mac seulement (H11) : pendant l'écriture d'un **texte** (outil Texte), ⌘. | la rangée de symboles s'arme ; macOS n'annule rien et n'émet pas de bip |
| 19 | Coque seulement (H12) : pendant l'écriture d'un texte, Ctrl+. | la rangée de symboles s'arme ; aucun choix d'emoji du système ne s'ouvre |

### 3 bis. Ouvrir l'éditeur sans pointeur (PC, outil de gestes, UI Automation) — OL27

OK64 : sous WebView2, la vignette « Formule » était une bascule (rôle `switch`) qui ne s'activait pas, et la page, une
toile sans nom, ne se visait qu'au pointeur. Depuis OL27, chaque vignette est un bouton simple (motif Invoke) et choisir
« Formule » donne le focus à la page. Suite exacte, sans aucun clic au pointeur :

| # | geste (par nom et rôle) | ce qu'on regarde |
|---|---|---|
| a | Activer le bouton « Outils de classe » (rôle bouton, motif Invoke) | la planche « Outils de classe » s'ouvre (rôle dialogue) |
| b | Activer l'onglet « Maths » (rôle onglet ; ou focus dessus puis Entrée) | « Maths » sélectionné |
| c | Activer « Formule » (rôle **bouton**, pas `switch` : motif Invoke) | la planche se ferme ; l'outil Formule est choisi |
| c' | Repli au clavier, si c échoue : focus sur l'onglet « Maths », ↓, Fin, puis Entrée | après Fin, « Formule » a le focus et se voit entière dans la planche (qui défile) ; après Entrée, comme c |
| d | Touche Entrée (envoyée à la fenêtre, sans viser la toile) | l'éditeur de formule s'ouvre au centre de la vue, champ prêt, clavier de maths en bas : on reprend au geste 4 |

Si « Formule » sort encore en `switch`, ou si Entrée n'ouvre rien : noter l'écart (rôle lu, motifs exposés, élément qui
a le focus) ; ne pas cliquer au pointeur aux coordonnées supposées. Preuve VM : `scripts/essais/ol27-vignette-formule-accessible.mjs`
(Chromium et WebKit, fenêtre de 640 px de haut, sans aucun clic).

### 3 ter. Gestes ajoutés après la revue OR90 (OS6)

| # | appareil | geste | ce qu'on regarde |
|---|---|---|---|
| P1 | PC | Clavier AZERTY, dans le cadre : `<`, `>`, `/`, puis `^` et `2` | « < » et « > » s'écrivent ; `/` donne une fraction ; `^2` un exposant ; jamais de texte brut commençant par `\` |
| P2 | PC, iPad | Onglet « Symboles », toucher « < » puis « > » | chaque signe s'écrit une fois |
| P3 | PC, iPad | Taper vite « 1 2 3 4 » à deux doigts qui se chevauchent sur le clavier de maths | `1234` exact, aucun chiffre doublé |
| P4 | PC tactile, iPad | Toucher le champ, puis une touche du clavier de maths | le clavier du système ne s'ouvre jamais |
| P5 | PC, iPad | Toucher la page à côté du cadre, puis une touche du clavier de maths | la touche s'écrit une fois |
| P6 | PC | Dans le cadre : Ctrl+Z, Ctrl+Y (un trait tracé avant sur la page) | le champ annule et rétablit ; le trait ne bouge pas |
| P7 | PC, iPad | Ouvrir l'éditeur, écrire `x`, changer de page, « Terminé » | un avis dit que la formule est sur la page d'ouverture ; elle y est |
| P8 | PC, iPad | Même geste en changeant d'onglet | la formule est dans l'onglet d'origine |
| P9 | PC, iPad | Plume rouge, poser une formule ; Plume noire ; rouvrir la formule, ajouter un chiffre, « Terminé » | elle reste rouge |
| P10 | PC | Affichage de Windows à 150 %, zoom à 200 % | traits de fraction et de racine nets |
| P11 | iPad | Poser dix formules de suite, la première juste après le chargement | chaque formule a les mêmes lettres que dans le cadre ; aucun avis « polices de la formule non chargées » |
| P12 | iPad | Tourner l'iPad, éditeur ouvert | le cadre reste au-dessus du clavier de maths |
| P13 | iPad | Double toucher la formule au doigt, puis à l'Apple Pencil | elle se rouvre, sans zoom de Safari |
| P14 | Mac (coque) | Tracer un trait, poser une page web avec un champ, « Utiliser la page », taper, ⌘Z | le trait reste. L'annulation dans le champ de la page web n'agit pas : limite connue |

## 4. Ce qu'on rapporte
Pour chaque geste : conforme / écart (une ligne). En plus :
- polices : venues de l'application et non du réseau (geste 1 et 4 : la formule s'affiche avec les polices de maths
  même en mode Avion) ;
- clavier de maths visible sans masquer le cadre (geste 3), en portrait et en paysage sur l'iPad ;
- rendu net en 2x (geste 10) ; aucun message d'erreur (gestes 3 à 17) ;
- Safari : version d'iPadOS ; Windows : version de WebView2 (`edge://version` dans Edge).
Captures : `formule-ipad-clavier.png` (geste 3), `formule-ipad-zoom.png` (geste 10), `formule-windows-coque.png` (geste 9).

## 5. Si un geste échoue
D'abord, lire l'avis écrit dans le cadre : « La formule n'a pas pu être posée. » est suivi de la cause. Risque connu (cadrage DA-3) : la formule figée passe par une image SVG `foreignObject` dessinée sur une toile. Si WebKit
refuse cette image (toile salie, formule vide ou absente après « Terminé »), écrire l'écart : la branche reste non
fusionnée et le rendu figé est à reprendre (aucune CSP ne doit changer, décision 32).
