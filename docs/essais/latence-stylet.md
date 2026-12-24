# Latence du stylet (OJ81)

Constat de Jérôme (salon, ENI, RoomBoard 0.1.2, coque Windows) : « il y a un décalage entre le geste et l'affichage du
trait sur l'écran ». Cadrage et décisions : `docs/plans/oj81-latence-stylet-cadrage.md`.

## Ce qui change

1. **Un trait écrit ne repeint plus toute la scène.** Au relâché, seul le nouveau trait est peint sur la scène déjà
   peinte. Avant, le fond, le fond PDF, les photos et tous les traits étaient repeints : sur un tableau chargé et zoomé,
   l'image se figeait jusqu'à 150 ms, juste quand la lettre suivante commence. La scène entière revient dès que quoi que
   ce soit d'autre change (vue, page, fond, grille, sélection, taille, image ou tuile arrivée). Mêmes pixels.
2. **La pointe garde son avance même si le navigateur ne donne pas de points prédits.** Si `getPredictedEvents` existe
   mais rend des listes vides (possible dans WebView2, non vérifié), la prédiction de l'application prend le relais
   jusqu'au premier point prédit du navigateur.

À l'écran, seul le libellé du réglage « É2 prédiction » change : « auto (native bornée, sinon TS) ». Aucun texte ni bouton
neuf.

## Mesures (VM, Chromium headless, application construite)

Banc : `node scripts/essais/oj81-latence-stylet.mjs` (mesure, pas essai : aucun seuil, jamais joué par `verifier.sh`).
Stylet synthétique par le protocole (`Input.dispatchMouseEvent`, `pointerType: "pen"`, pression 0,5), 240 Hz, écran
1280 × 900 au dpr 2. Sondes posées sur le canvas d'interaction, sans toucher au code de l'application.
Trois tableaux : vide ; chargé (300 traits, une photo de 1600 × 1200, un PDF de 3 pages en fond) ; zoomé (le chargé, ×3,3).
Deux gestes : **ligne** (trait de 1 000 px à 1 000 px/s, 4 traits) et **écriture** (24 traits de 90 px à 600 px/s,
levers de 80 ms, comme les lettres d'un mot). Avant : `origin/main` @ 5bc79a69 ; après : cette branche. VM chargée
pendant les deux passes (charge 7 à 9 sur 5 min) : les images > 25 ms du tableau vide viennent de la VM (rendu logiciel),
pas de l'application.

### Écriture : le début de chaque lettre

Les passes de diagnostic du matin (même banc, autre charge de la VM) donnaient, avant, sur le zoomé : 36 % d'images
> 25 ms, pose → premier dessin max 56 ms, gels de 58 à 150 ms. Ordre de grandeur constant ; les chiffres ci-dessous
viennent d'une même paire de passes, avant puis après.

| tableau | mesure | avant | après |
|---|---|---|---|
| vide | pose → premier dessin, p50 / max | 9,6 / 17,8 ms | 7,8 / 17,8 ms |
| vide | images longues (> 50 ms de travail) | 0 | 0 |
| chargé | pose → premier dessin, p50 / max | 9,3 / 29 ms | 7,3 / 17,7 ms |
| chargé | images > 25 ms | 29,7 % | 12,1 % |
| chargé | images longues, plus longue | 23, 82 ms | 0 |
| zoomé | pose → premier dessin, p50 / p95 / max | 29,3 / 52,3 / 53,6 ms | 11,2 / 16,8 / 16,8 ms |
| zoomé | images > 25 ms, plus long intervalle | 39,9 %, 150 ms | 5,1 %, 50 ms |
| zoomé | images longues, plus longue | 23, 142 ms | 0 |
| tous | pixels de la scène = scène entière | oui | oui |

### Ligne : la pointe pendant le trait

Une passe de chaque côté, VM chargée : les écarts de ce tableau (sauf les images longues du zoomé) sont du même ordre
que la variation d'une passe à l'autre. Aucun des deux changements n'agit pendant un trait quand le navigateur donne
ses points prédits : ce tableau montre que le chemin pendant le trait était déjà court, pas un gain.

« Écart pointe » : position du stylet moins pointe dessinée, au moment du dessin, en ms (écart / vitesse) ; négatif =
la pointe dessinée est devant le stylet (points prédits).

| tableau | mesure | avant | après |
|---|---|---|---|
| vide | événement → dessin, p50 / p95 | 12 / 29,8 ms | 9,9 / 20,6 ms |
| vide | écart pointe, p50 | −19,2 ms | −18,2 ms |
| chargé | événement → dessin, p50 / p95 | 10,5 / 27 ms | 9,8 / 21,5 ms |
| chargé | images > 25 ms | 21,3 % | 17,2 % |
| zoomé | événement → dessin, p50 / p95 | 10,4 / 25,3 ms | 8,7 / 18,1 ms |
| zoomé | images > 25 ms, plus long intervalle | 19 %, 133 ms | 6,2 %, 50 ms |
| tous | cœur Wasm par image | 0,2 à 0,3 ms | 0,2 ms |
| tous | âge du dernier échantillon au dessin, p50 | 3,3 à 3,5 ms | 3 à 3,2 ms |

### Navigateur sans points prédits (`--sans-predits`, tableau vide, ligne)

| mesure | avant | après |
|---|---|---|
| écart pointe, p50 / p95 | +4,4 / +6,3 ms (derrière) | −10,6 / −7,8 ms (devant) |
| événement → dessin, p50 / p95 | 14,3 / 24,3 ms | 9,3 / 21,1 ms |

### Ce qui n'était pas la cause (mesuré)

- Cœur Wasm : 0,2 ms par image, ~10 ms par trait de 1 s. Aucun aller-retour par point : un appel par image.
- Lissage : streamline 0,3 de freedraw, soit un tiers d'échantillon de retard (~1,4 ms à 240 Hz et 1 000 px/s).
- Attente d'une image : au dessin, le dernier échantillon a 3 ms (p50). Dessiner dans `pointerrawupdate` gagnerait au
  plus ces 3 ms, pour 4 calculs de contour par image et sans points prédits : écarté.
- Prédiction éteinte, contexte sans `desynchronized` : non, les deux sont actifs par défaut.

### Captures 2x

`docs/design/captures/stylet-latence/{avant,apres}/<tableau>.png` (trait rapide à mi-course) et
`<tableau>-ecriture.png` (début de la 10e lettre). Cercle rouge : dernière position reçue du stylet. La queue colle à
la pointe dans les deux cas : une capture attend toujours la fin d'une image, elle ne montre donc pas un gel. Le gain
se lit dans les tableaux ci-dessus.

## Windows : ce que la VM ne mesure pas (hypothèses)

- **H1 — composition de WebView2.** Après le dessin, DirectComposition et le gestionnaire de fenêtres ajoutent
  probablement 2 à 3 images. Les points prédits n'en couvrent qu'une partie (bornés à 24 px depuis OF73).
- **H2 — chemin court du canvas.** Le canvas `desynchronized` ne prend le chemin court que si rien n'est posé au-dessus
  de lui (Chrome, « Low-latency rendering with the desynchronized hint ») ; les barres flottent au-dessus de la scène.
- **H3 — points prédits absents dans WebView2.** Couvert par le changement 2.
- **Échelon 5 (réglages de WebView2) : aucun drapeau posé.** Aucun drapeau documenté ne réduit la latence du stylet ;
  poser `additionalBrowserArgs` remplace les défauts de wry (`--disable-features=msWebOOUI,msPdfOOUI,
  msSmartScreenProtection`) ; rien ne se mesure ici. La coque ne touche pas aux événements de pointeur.
- **Échelon 3 (traînée `navigator.ink`) : laissé éteint.** C'est le levier le plus fort de Windows (le système dessine
  la pointe entre deux images). Il se juge sur l'ENI, ci-dessous.

## Protocole pour Jérôme, sur l'ENI

Coque reconstruite depuis `main` après la fusion d'OJ81 (`gh workflow run build-desktop.yml --ref main` ne fait que
Linux et macOS : la coque Windows vient de la prochaine release). Garder la 0.1.2 installée à côté pour l'« avant », ou
la noter avant de la remplacer.

1. Ouvrir un tableau chargé : un PDF de quelques pages importé, une photo, une page déjà bien écrite. Zoomer ×2 à ×3.
2. **Avant (0.1.2)** : écrire « Bonjour la classe » deux fois, vite, puis tracer trois longs traits rapides.
   Question : **le trait suit-il la pointe ?** Noter aussi : le début des lettres arrive-t-il en retard ?
3. **Après (coque reconstruite)** : mêmes gestes, même tableau. Même question.
4. Après seulement : « Réglages » → « Essais de fluidité » → « Pointe tracée par Windows » → allumée (la page se recharge). Mêmes gestes. Le trait colle-t-il
   mieux, ou une pointe fine différente se voit-elle devant l'encre ? Si « sans effet » : l'API manque dans WebView2.
5. Réponse attendue, une phrase par étape : « suit », « suit mieux », « toujours en retard au début des lettres »,
   « toujours en retard pendant le trait ». Le retard pendant le trait renvoie à H1-H2 et à l'échelon 3 ; le retard au
   début des lettres, au changement 1.
