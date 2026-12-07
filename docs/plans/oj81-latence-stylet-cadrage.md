# OJ81 — latence du stylet : cadrage

Demande de Jérôme, 07/12, mot pour mot : « Sur la dernière release que j'ai testé cette semaine sur des ENI pendant le
salon, […] j'ai constaté de la latence sur l'outil stylet. En effet, il y un décalage entre le geste et l'affichage du
trait sur l'écran. Améliore ça. » Précision du 07/12 (canal) : « La latence existe sur la release 0.1.2 sous Windows.
C'est ce que j'ai testé » — la coque installée (WebView2), pas Edge.

Gabarit : courte (3 tâches). Cadrage autonome : aucune question pendant le tour (brief OJ81).

## Ce qui a été mesuré d'abord (VM, Chromium headless, application construite)

Banc : `scripts/essais/oj81-latence-stylet.mjs` (stylet synthétique par le protocole, 240 Hz, sondes sur le canvas
d'interaction, sans toucher au code). Chiffres complets : `docs/essais/latence-stylet.md`.

- Pendant un trait, le chemin de la page est court : 9 ms (p50) de l'échantillon au dessin ; au moment du dessin, la
  pointe est 5 ms derrière le stylet sans prédiction, et 15 à 20 ms **devant** avec les prédits natifs. Le cœur Wasm
  coûte 0,2 ms par image. Rien à gagner sur le lissage (streamline 0,3 : un tiers d'échantillon de retard).
- Au relâché d'un trait, la scène entière est repeinte (fond, fond PDF, photo, tous les traits). Tableau chargé : gel
  de 58 à 97 ms ; zoomé : jusqu'à 150 ms (passes de diagnostic ; la paire de passes avant/après de l'essai donne le
  même ordre de grandeur). En écriture (traits courts enchaînés), ce gel tombe sur le début du trait
  suivant : tableau zoomé, pose → premier dessin 30 ms (p50), 56 ms (max), 36 % des images au-delà de 25 ms.
  Le coût est sur la scène : 675 `drawImage` (photo, tuiles PDF) pour 24 relâchés, 1 434 ms.

## Décisions

- **D1 (cause prouvée, corrigée)** : un trait écrit au-dessus de la scène se peint seul sur la scène déjà peinte
  (`Canvas2DRenderer.appendStrokes`). Scène entière dès que quoi que ce soit d'autre a pu changer : vue, page, fond,
  grille, élément masqué, habillage, taille, aperçu, autre écriture, ou redessin demandé hors du document
  (`Renderer.repaint`, appelé par `engine.redraw` : bitmap, tuile, média). Même opérations que la scène entière pour ce
  trait (test), mêmes pixels (banc : empreinte de la scène comparée à une scène entière).
  Raison : seule cause côté page mesurée ; elle grandit avec le contenu du tableau, exactement ce qu'un tableau de salon
  porte (PDF, photo, zoom).
- **D2 (hypothèse WebView2, garde)** : la prédiction « auto » choisissait les prédits natifs dès que la méthode
  `getPredictedEvents` existe. Si WebView2 la fournit mais rend des listes vides, le trait n'a aucune avance. Désormais,
  tant qu'aucun prédit natif n'est arrivé, la prédiction linéaire (celle de WebKit, bornée à 48 px) prend le relais ; dès
  le premier prédit natif, natifs seulement. Suivi par type de pointeur (stylet, doigt) : des prédits reçus au doigt ne coupent pas le
  relais du stylet. Coût nul là où les natifs arrivent (Chromium : premiers échantillons d'un premier trait
  seulement). Le libellé du réglage le dit : « auto (native bornée, sinon TS) ». Pas de nouvel échelon allumé : c'est l'intention écrite de « auto » (settings.ts).
- **D3 (écarté, mesuré)** : dessiner dans le gestionnaire d'événement (`pointerrawupdate`) plutôt qu'à l'image. Au
  dessin, le dernier échantillon n'a que 3 ms (p50) ; gain ≤ 3 ms dans la page, au prix de 4 calculs de contour et 4
  remplissages par image à 240 Hz, et sans prédits natifs (Chromium n'en donne pas sous `pointerrawupdate`).
- **D4 (échelon 5, WebView2, non fait — raison écrite)** : aucun drapeau de WebView2 n'est posé. Aucun drapeau documenté
  ne réduit la latence du stylet ; poser `additionalBrowserArgs` efface les défauts de wry
  (`--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection`, docs.rs `WindowConfig`) ; rien ne se mesure sur la VM.
  La coque ne touche pas aux événements de pointeur (lu : `apps/desktop/src-tauri/src/main.rs`).
- **D5 (échelon 3, laissé éteint)** : la traînée `navigator.ink` est le levier le plus fort de la plateforme sous Windows
  (le système dessine la pointe entre deux images). Non mesurable sur la VM : le protocole ENI la compare (« Réglages »).

## Hypothèses Windows (non mesurables sur la VM)

- H1 : après le dessin, la composition de WebView2 (DirectComposition, DWM) ajoute 2 à 3 images. La prédiction n'en
  couvre qu'une partie (bornée à 24 px).
- H2 : le canvas `desynchronized` ne prend le chemin court que si rien n'est posé au-dessus de lui (Chrome, « Low-latency
  rendering with the desynchronized hint ») ; les îlots de barres flottent au-dessus de la scène.
- H3 : `getPredictedEvents` de WebView2 rend peut-être des listes vides (couvert par D2).

## Scénarios

- S1 : trait rapide sur tableau vide, chargé, zoomé — retard événement → dessin, écart pointe → stylet, images.
- S2 : écriture (24 traits courts, levers de 80 ms) — pose → premier dessin, images > 25 ms, gels.
- S3 : pixels de la scène peinte trait par trait = pixels de la scène entière.
- S4 : navigateur sans prédits (`--sans-predits`) — la pointe garde une avance.
