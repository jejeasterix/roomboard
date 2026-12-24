# Cadrage — OS5, résultats faux visibles

## 1. Demande et gabarit
Jérôme, 23/12/2026 : « Lance toutes les corrections, amélioration et suggestions que tu as proposées. » OS5 porte les calculs,
alignements, exports et imports de la revue OR90 qui rendent un résultat faux. Gabarit : chantier. Deux PR : calcul,
géométrie et tableaux blancs ; PDF (export et import modifiable).

## 2. Décisions

| # | Point | Décision | Source | Réversible |
|---|---|---|---|---|
| 1 | R2-1 | Dans une somme, un résultat non entier plus petit que 4 ε fois le plus grand terme vaut 0. Un résultat entier est exact et reste (« 10^15 + 1 − 10^15 » = 1) | note R2-1 ; `expr.rs` | oui |
| 2 | X1-3 | Résultat négatif repris devant ^ : « (−5)^ ». Les autres signes le reprennent tel quel | note X1-3 | oui |
| 3 | R3-4 | `Arrange` suit les flèches liées comme `Transform` et `Rotate`, même étape. Une forme sélectionnée déjà en place compte comme bougée : une flèche sélectionnée garde ses liaisons. Le plan d'OG33 laissait l'ancien comportement sans le décider | note R3-4 | oui |
| 4 | E2-3 | Page Infini : tableau posé au point cliqué. T4 de C10a ne parle que de la page à cadre | note E2-3 | oui |
| 5 | R4-4 | **Abandonné.** Q1, Q4 et Q35 de personnalisation-1b écrivent la grille du fond telle quelle ; un fond ne porte pas l'échelle de sa page d'origine (« Cette page » d'une fiche PDF serait convertie deux fois), et le pack est dessiné à 3,78 unités par mm, échelle d'aucune page | `personnalisation-1b-cadrage.md` ; coffre 0356, 0371 | — |
| 6 | R5-1 | Remplissage non compris : vide et un avis. Hachure SMART : couleur moyenne sur toute forme (OI79 étendu). 148 noms SVG, `rgba(…)`, `currentColor` lus. Ni fond ni contour, dits tous les deux : rien | note R5-1 | oui |
| 7 | R5-2 | Le `<br />` d'un `<p>` marqué `-qt-paragraph-type:empty` n'ajoute pas de ligne | `QTextDocument::toHtml` ; note R5-2 | oui |
| 8 | R5-3 | Opacité lue, code 19 du flux, posée par `SetStyle`. Une seule par objet : celle du fond, avis si un contour d'une autre couleur en avait une autre, ou si un texte ou un fond d'image perd la sienne. OpenBoard écrit bien `fill-opacity` sur `polygon` et `stroke-opacity` sur `polyline` et `line` | `UBSvgSubsetAdaptor.cpp` d'OpenBoard (lu) | oui |
| 9 | R5-3 | `opacity="0"` ignorée : SMART l'écrit sur du texte visible (256 fois dans les exemples de la VM) | exemples locaux | oui |

## 3. Carte d'impact
Touchés (V) : `expr.rs`, `arrange.rs`, `calc-state.ts`, `tools/table.ts`, `board.rs`, `board/read.rs`, `board/write.rs`,
`board/qt_html.rs`, `board-list.ts`, `board-io.ts`. La CLI passe par les mêmes modules.
- **Effets de bord** : traceur (même `Parser::expr`, tests d'`expr.rs`) ; dégradés et fonds SMART (tests d'OI9, OI63, OI74, OI79).
- **Chantiers en cours** : OS11 (latence), PR 133 (formule) ; aucun fichier commun au lancement.
- **Termes cherchés** : `fill_of`, `outline`, `BOARD_OP`, `linear::follow`, `ApplyBackground`, `per_mm`, `opacity`.
- **Modules réutilisés** : `linear::follow`, `hatch_color`, `SetStyle`, flux BoardList (étendu).

## 4. Hypothèses à revoir
- Un tableau blanc dont le fond de page est transparent devient sa couleur mêlée de blanc.

## 5. Décisions d'architecture
Code 19 du flux : préfixe `19, opacité` devant l'objet, pas un champ de plus dans chaque code : les flux d'avant se lisent
tels quels et l'export ne l'écrit jamais.

## 6. Scénarios
- S1 calculatrice : 0,1 + 0,2 − 0,3 = 0 ; 3 − 8 = puis ^ 2 = : 25.
- S2 aligner deux formes reliées : la flèche touche encore ses formes ; une annulation rend tout.
- S3 page Infini, tableau créé loin à droite : il naît sous le clic.
- S4 `.ubz` à surligneur et ligne vide : le texte se lit sous le surligneur, une seule ligne vide.

## 7. Hors périmètre
- `fill-opacity` d'une image : non lue.
- `Arrange` n'emporte pas les objets logés dans un tableau (défaut d'avant, vu en relecture).

## 8. Portes immédiates
Aucune.
