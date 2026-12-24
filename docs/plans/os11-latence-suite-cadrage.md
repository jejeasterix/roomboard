# OS11 — latence, suite : cadrage

**Demande** (Jérôme, 23/12) : « Lance toutes les corrections, amélioration et suggestions que tu as proposées. Travail en
autonomie total je regarde quand tu auras fini. » Objet : les ralentissements laissés par OR91, sans changer un pixel.
Gabarit : courte, une PR (T1 à T5) ; T6 abandonnée (D13). Sources : revue OR90 (notes de zone), OR91 (`or91-latence-cadrage.md`).

## Décisions

| # | point | décision | source | réversible |
|---|---|---|---|---|
| D1 | E1-2, L2-6 | le badge de lien se cherche parmi les éléments liés de la dernière scène peinte (ce que l'utilisateur voit) ; sans cette liste, l'ancien parcours | OR90 E1-2 | oui |
| D2 | L2-6 | la dernière collision est gardée par version, page, point et tolérance ; la page n'est relue à l'appui que si l'objet touché a un groupe ou est un tableau | OR90 L2-6, `groups.ts`, `cell-drop.ts` | oui |
| D3 | E1-3 | `scrollState` lit le haut gardé ; il est relu à la taille changée, à l'ajustement et à `topChanged` (îlots observés par `island-watch.ts`) | OR90 E1-3 | oui |
| D4 | E1-4 | un état par émission : `engine.state()` appelé par un abonné rend l'état émis, tant que ni version, ni page, ni outil, ni sélection n'ont changé | OR90 E1-4 | oui |
| D5 | U3-1, U3-2 | les calques reçoivent moteur, document et scène par des mémos ; la page de la couche des instruments vient de l'état émis ; `angleMarks` sort tout de suite sans angle | OR90 U3 | oui |
| D6 | E2-4, point 4 | `requestFrame` relance la boucle sans salir la scène : `frame()` compare déjà calque et masqués. Les aperçus tenus par le rendu (image, grille) salissent la scène là où ils se posent | OR90 E2, suggestions | oui |
| D7 | point 4 | un test du moteur, sur les vrais outils : outil quitté, calque vide et rien de masqué. Un geste en cours suit sa règle d'avant (`owner`) | OR90 E2, pistes écartées | oui |
| D8 | E2-5 | déjà corrigé par OR91 (`prune`, `select.ts`) : rien à faire | code | — |
| D9 | E2-6 | la boîte d'un tableau est lue avant sa vue : un trait posé ailleurs ne lit aucun tableau | OR90 E2-6 | oui |
| D10 | E3-4 | pendant un contact et 200 ms après, aucun rendu de tuile ne part, un rendu en cours s'arrête au prochain morceau (`onContinue` de pdf.js), une tuile arrivée attend pour repeindre | OR90 E3-4 ; durée : à revoir | oui |
| D11 | U3-3 | la loupe garde la boîte des traits (jetée par `invalidate`, comme les tracés) et saute ceux qui sont hors du disque ; ni flou ni copie d'écran. Les autres genres se peignent toujours | OR90 U3-3, seconde voie | oui |
| D12 | X1-5 | une graduation tous les n cases (1, 2, 5, 10…) pour garder 4 px entre deux traits et 16 px entre deux chiffres ; grille ordinaire : inchangée | OR90 X1-5 | oui |
| D13 | point 5 | **abandonné après mesure** : garder une copie de la scène d'avant le calque donne les mêmes pixels et divise le travail par image (7 → 0,6 ms à 1 500 traits), mais la copie bloque le fil principal 130 à 280 ms une fois par geste en 3840 × 2160 sans carte graphique, et l'intervalle entre images ne baisse pas. CL4-1 reste. Essai gardé hors du dépôt, à rejuger avec une vraie carte graphique | mesures OS11 | — |
| D14 | point 4 | quitter le texte d'une note pour un autre outil laissait la note choisie, avec son cadre, sous le Stylo : `setTool` vide la sélection sauf vers l'outil Sélection. Trouvé par le test de D7 | `engine-cout.test.ts` | oui |

## Carte d'impact

- Moteur : `engine/engine.ts` (D1, D3, D4, D6, D10) (V) ; tests `engine.test.ts`.
- Rendu : `engine/render/canvas2d.ts`, `webgl2.ts` (relais), `renderer.ts` (D1, D11, D13) (V).
- Outils : `select.ts`, `shape.ts`, `table-geom.ts` (V) ; tous les outils pour D6 (V, `grep requestFrame`).
- PDF : `pdf-tiles.ts`, `pdf-render.ts`, `pdf-port.ts`, `board-session.ts` (V). Miniatures et export : même `renderTile`, sans frein (V).
- Interface : `App.tsx`, `InstrumentLayer.tsx`, `AngleLayer.tsx` (V). Instruments : `units.ts`, `ruler.ts`, `set-square.ts` (V).
- Pont : `core/wasm-core.ts` (D2), partagé avec la CLI (V).
- Effets de bord : fond PDF net plus tard si l'on écrit sans pause (test `pdf-tiles`).
- Chantiers en cours : PR 133 (non touchée) ; d'autres lots d'OR90 peuvent toucher `App.tsx`, `select.ts`.
- Réutilisé : `overlayKey`, `sameSet`, `sceneKey`, `slideFrames`, patron de `CoverLayer` (page de l'état émis), banc et essai de charge d'OR91.
- Termes cherchés : requestFrame, requestScene, fitTop, topChanged, onCamera, ticksOf, tableAt, renderTile, setImagePreview, leave.

## Hypothèses à revoir

- D10 : 200 ms de repos avant de reprendre les tuiles. D12 : 16 px entre deux chiffres.

## Scénarios

- S1 : page de 1 500 traits, Sélection : l'appui ne relit pas la page.
- S2 : page portrait, défiler et pincer : aucune lecture de mise en page.
- S3 : outil Flèche, survoler la page : aucune scène repeinte sans cible nouvelle.
- S4 : fond PDF zoomé, écrire aussitôt : aucune tuile ne se rend pendant le trait ; le fond devient net après.
- S5 : loupe ouverte, écrire et la déplacer : seuls les traits sous le disque sont repeints ; mêmes pixels.
- S6 : règle sur une grille de 0,001 : elle se pose sans figer.
- S7 : note écrite, puis Stylo : le cadre de la note ne reste pas à l'écran.

## Hors périmètre

Groupe B d'OR90, autres défauts de la revue, latence d'un écran interactif (aucun n'a été mesuré).
