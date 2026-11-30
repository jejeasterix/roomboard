# Essai navigateur OH47 (géométrie)

Essai : `node scripts/essais/geometrie-navigateur.mjs` (193 lignes `ok —`, S1 à S5 au doigt puis au clavier, bureau 1 280 × 800 et iPad 820 × 1 180, 2x). Version avant : `--avant --dist <construction de 9416d170>`. Captures : `--captures docs/design/captures/geometrie` (jamais par `--e2e`).

## Table « geste au doigt · touche » (à recopier dans la PR)

| Geste | Au doigt | Touche |
|---|---|---|
| Polygone | Outils de classe, onglet Maths, « Polygone », puis glisser le premier côté ; triangles isocèle et rectangle : glisser un cadre ; Maj : côté calé sur 15° | F ; Entrée pose la figure au centre de la vue, puis les flèches la déplacent |
| Nombre de côtés | − et + du panneau de l'outil, de 3 à 12 ; à 3 : triangle équilatéral, isocèle ou rectangle | − et + |
| Polygone posé | Il se modifie comme toute ligne fermée | Maj+F10 ouvre sa barre |
| Angle en tournant | Glisser la poignée de rotation : la bulle montre l'angle ; Maj : pas de 15° | Alt+T, Alt+Maj+T (15°) ; Maj+R, Alt+Maj+R (90°) |
| Angles | Toucher « Angles » dans la barre de l'élément ; encore : masqués | Maj+F10, flèches jusqu'à « Angles », Entrée |
| Centre de rotation | Appui long sur la page, « Centre de rotation » ; appui long sur la marque : « Retirer le centre » | Maj+F10, « Centre de rotation », Entrée, flèches, Entrée ; Échap retire le centre |
| Garder la figure de départ | Centre posé : toucher le bouton de la barre, puis tourner : copie tournée | Maj+F10, flèches jusqu'au bouton, Entrée |
| Géoplan | Outils de classe, onglet Maths, « Géoplan » | Ctrl+Maj+O, onglet Maths, « Géoplan », Entrée |
| Élastique | Toucher les clous un à un, puis le premier pour fermer | Flèches, Espace à chaque clou, Entrée ferme (voir écart ci-dessous) |
| Polygone · F | (voir Polygone) | F |

## Captures (docs/design/captures/geometrie/)

Avant : `avant-maths-{bureau,ipad}`, `avant-barre-{bureau,ipad}`. Après : `maths-*`, `polygone-hexagone-{apercu-,}{bureau,ipad}`, `polygone-triangle-rectangle-*`, `bulle-angle-ipad`, `angles-triangle-bureau`, `menu-centre-*`, `centre-pose-*`, `centre-garder-{bureau,ipad}`, `centre-garder-ipad-geste`, `geoplan-elastiques-{carre-,}{bureau,ipad}`, `aide-maths-bureau` (26 fichiers).

## Jugement sur les captures « après » (vues en Read)

- `geoplan-elastiques-ipad` : clous carrés nets en 2x, traits fins, triangle rouge oblique net, étiquette d'aire lisible (bulle sombre du Tracé). Conforme.
- `centre-garder-ipad` : barre de l'élément sur une ligne, cibles franches, marque à croix du centre visible, poignées nettes. Conforme.
- `bulle-angle-ipad` : « 30° » est lisible mais petit, sans fond ni liseré (style `rb-instrument-bubble` : texte seul) ; il chevauche le bord de la figure, et le panneau d'options de l'iPad masque la moitié gauche du pentagone (la figure posée au centre de la vue passe sous le panneau). À juger par le design : une pastille de fond ferait mieux ressortir l'angle.
- Les menus du centre font 48 px de haut (185 × 48).

## Tailles Wasm

Module principal 1 525 739 o (inchangé, plafond 1 572 864 − 46 101).

## Choix tranchés

F pour l'outil, 20 mm de pas du Géoplan, six couleurs d'élastique, premier côté glissé (GeoGebra), cadre pour les triangles isocèle et rectangle, 44 px de la barre de l'élément, centre non enregistré, élément logé dans un tableau qui suit son tableau sans tourner.

## Limites et écarts relevés par l'essai

- Appui long au doigt après le stylet : passer par le stylet ou le bouton (#21).
- Maj tactile : l'essai tient Maj au clavier (le Maj tactile est un doigt tardif ; les événements du protocole ne portent pas les modificateurs).
- Entrée pose le polygone avec son premier côté sous le centre de la vue : la boîte est centrée en x, plus haute que le centre (54 unités pour un pentagone), le centre de la vue est dans la boîte.
- Aide, ligne « Élastique » (`apps/web/src/ui/shortcuts.ts:190`) : « Entrée à chaque clou » ; au clavier réel, Espace pose chaque clou et Entrée ferme (essai rejoué ainsi).
- Le centre de rotation ne dépasse pas la page : au bord droit, la flèche gauche est jouée.

## À jouer par l'orchestrateur

CLI (S5) jouée ici, sur un fichier temporaire : `roomboard export` (code 0, au moins une page et une superposition) et `roomboard state --points` (code 0).
