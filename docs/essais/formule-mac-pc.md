# Essais à faire au Mac et au PC — outil « Formule » (OH46 M4)

Pour : Jérôme, avant le merge de la branche `feat/oh46-formule` (décision 2 : « Avant : un essai sur iPad et dans
l'application Windows (clavier de maths, polices locales) »). Durée : 20 min par appareil, plus le build.
La VM a prouvé Chromium sans fenêtre (pointeur touch, réseau coupé, CSP de la coque) : `scripts/essais/mathlive-essai.mjs`
et `scripts/essais/formule-navigateur.mjs`. Restent WebKit (iPad, Safari, coque macOS) et WebView2 (coque Windows).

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

**iPad (Safari)** : servir le build depuis le Mac, sur le même Wi-Fi :
```sh
pnpm --filter @roomboard/web exec vite preview --host --port 4173
```
Sur l'iPad, ouvrir `http://<adresse du Mac>:4173/` (l'adresse est écrite par vite, ligne `Network:`). L'application iOS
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
| 9 | Toucher « Terminé » | le cadre et le clavier se ferment ; la formule est sur la page, choisie, à la taille d'un texte |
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

## 4. Ce qu'on rapporte
Pour chaque geste : conforme / écart (une ligne). En plus :
- polices : venues de l'application et non du réseau (geste 1 et 4 : la formule s'affiche avec les polices de maths
  même en mode Avion) ;
- clavier de maths visible sans masquer le cadre (geste 3), en portrait et en paysage sur l'iPad ;
- rendu net en 2x (geste 10) ; aucun message d'erreur (gestes 3 à 17) ;
- Safari : version d'iPadOS ; Windows : version de WebView2 (`edge://version` dans Edge).
Captures : `formule-ipad-clavier.png` (geste 3), `formule-ipad-zoom.png` (geste 10), `formule-windows-coque.png` (geste 9).

## 5. Si un geste échoue
Risque connu (cadrage DA-3) : la formule figée passe par une image SVG `foreignObject` dessinée sur une toile. Si WebKit
refuse cette image (toile salie, formule vide ou absente après « Terminé »), écrire l'écart : la branche reste non
fusionnée et le rendu figé est à reprendre (aucune CSP ne doit changer, décision 32).
