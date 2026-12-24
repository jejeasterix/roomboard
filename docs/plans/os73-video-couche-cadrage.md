# OS73 — écrire pendant qu'une vidéo joue : cadrage

Demande (brief OS73) : « Pendant qu'une vidéo joue, écrire sur la page coûte à peu près ce que coûte la même page sans lecture, sans changer un pixel du résultat. » Gabarit : courte. Source : revue OR90 (H8, L1-9, A5).

## Décisions
| # | point | décision | source |
|---|---|---|---|
| D1 | raison d'OR91 D14 | elle vise la peinture de la vidéo **seule** (elle changerait l'empilement) ; repeindre sa boîte avec tout ce qui la recouvre ne change pas l'empilement : on continue | or91-latence-cadrage.md |
| D2 | voie | boîte du média repeinte par le code de la scène entière, découpé à des rectangles au pixel entier ; pas de couche ni de copie | brief ; décision roomboard-apercus-restent-sur-la-scene |
| D3 | coût | dans la boîte, un trait sans lien ni badge dont la boîte n'y touche pas n'est pas peint | loupe OS11 (`paintContent`, cull) |
| D4 | quand | mêmes conditions qu'un trait peint seul (`painted`) ; tout le reste : scène entière | OR91 |
| D7 | **pixels : écart au brief** | la découpe change le lissage des bords de traits qui traversent la boîte (Chromium, mesuré : quelques centaines de pixels). Aucune découpe essayée ne le supprime dans l'application. La lecture passe par la boîte ; quand aucun média ne joue, toute image arrêtée (pause, fin, position réglée) est une scène entière, identique à `main` ; un média arrêté à côté d'un autre qui joue passe par les boîtes | mesuré ; **à trancher par le canal** |
| D5 | sons | même chemin : leur barre est dans leur boîte | à revoir |
| D6 | grille au-dessus, objet masqué, geste d'édition | scène entière, comme avant | à revoir |

## Scénarios
- S1 vidéo en lecture, image suivante : seule sa boîte est peinte ; un trait loin n'est pas peint.
- S2 objet et trait au-dessus de la vidéo : repeints par-dessus, dans l'ordre.
- S3 vidéo tournée, coupée par un cadre de diapositive, deux vidéos qui se chevauchent.
- S4 zoom, défilement, changement de page : scène entière.
- S5 pause ou fin : scène entière, avec le badge.
- S6 trait relâché loin de la vidéo pendant la lecture : peint seul.
- S7 image arrêtée identique entre `main` et la branche (`scripts/essais/os73-video-pixels.mjs`).

## Hors périmètre
Autres défauts d'OR90, latence d'un écran interactif, PR 133.
