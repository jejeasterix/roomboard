# OT74 — Taille de la barre d'outils au curseur, dans le profil

## 1. Demande et gabarit
Jérôme, 25/12 : « Dans les paramètre de profil, autorise le réglage du scale de la toolbar principal et les outils qui la compose, via un slider, si ça n'existe pas encore ». Gabarit : courte.

## 2. Décisions
| # | point | décision | source | réversible ? |
|---|---|---|---|---|
| D1 | donnée | `interface.toolbarPx`, entier de 44 à 96, absent = suit `buttonSize`. Absente, fausse ou hors bornes : lue absente, avec un avertissement si elle est écrite. `schema` et `minor` inchangés : la 0.1.4 garde la clé dans `interface.rest` | brief, points 2 et 3 ; `toolbar.ts` (`parseInterface`) | oui |
| D2 | pas du curseur | 4 px : l'icône (moitié du bouton) reste un nombre pair de px, donc nette | `docs/design/charte.md`, « Calage sur la grille » | oui |
| D3 | échelle | tout vient de `barMetrics(px)` : icône = px / 2, écart = px / 12, texte au prorata ; 48 px redonne exactement « Moyens » | brief, point 1 | oui |
| D4 | portée | la première barre de rôle `tools` du tableau, sa rangée de contexte, sa poignée et son chevron. La bande de l'annotation du bureau garde les trois tailles (sa hauteur est mesurée par la coque) | brief « ne règle que la barre d'outils principale » ; `main.ts` | oui, à revoir |
| D5 | source unique | l'îlot calcule la taille montrée (`fitBarPx`) et publie la place gardée pour sa rangée (`data-bar-row`, `Placed.row`) ; le placement des îlots, la réserve de la page et `--rb-low` la lisent là | brief, point 4 | oui |
| D6 | OT74 et le resserrement d'OT35 / OT37 (25/12) | un réglage choisi gagne : la barre réglée ne se compacte jamais (`data-compact`), elle passe sur plusieurs rangées | brief, point 4 | oui |
| D7 | petite fenêtre | une barre réglée descend par pas de 4 px, jamais sous 44, seulement si la page n'aurait plus sa place : un quart de la hauteur ; à côté d'une barre verticale, un cinquième de la largeur et 200 px au moins. Mesuré, profil par défaut : à 960 × 540, 96 px est montré à 64 ; à 820 × 1180, barre à gauche ou à droite, à 92 ; partout ailleurs, la taille choisie. Le profil garde la valeur choisie | brief « la page reste prioritaire », « jamais un bouton hors d'atteinte » | oui, à revoir |
| D8 | éditeur ouvert | la barre se range à gauche du panneau tant qu'elle y tient à sa taille ; sinon elle garde sa place et sa taille sous le panneau (règle H13) : le curseur, dans le panneau, reste devant | `island-place.ts` (`sheetLane`) | oui |
| D9 | réserve de la page | `IslandBox.sized` : une barre réglée compte quelle que soit sa hauteur et réserve sa propre rangée, sur deux lignes ou deux colonnes s'il le faut (`contextRowPx`). Seule retouche d'`engine/` (`camera.ts`, non touché par OT70) : la règle « moins d'un tiers de la hauteur » y est écrite | `engine/camera.ts` (`topBelowIslands`) | oui |
| D10 | Aide | aucune ligne : l'Aide ne parle pas de la taille des boutons | recherche texte ; brief, point 5 | oui |
| D12 | barre posée « En haut », « En bas », « À gauche », « À droite » | avec une taille choisie, elle garde son bord mais sa rangée s'ouvre à côté d'elle, comme pour une barre flottante (`rowApart`) ; dans la barre, la rangée la grossirait à chaque outil et prendrait la page ; à gauche, le panneau d'options se pose après cette rangée | relecture, majeur 1, puis majeur du tour 2 | oui |
| D13 | rangée longue (texte, tableau) | la place gardée est celle de la rangée des couleurs à la taille choisie, et au moins celle du texte à 44 px ; une rangée plus longue se resserre pour y tenir (texte à 60 px pour une barre de 96, à 1280 × 800). Réserver la plus longue à la taille choisie aurait pris un tiers de la page en permanence | relecture, majeur 2 | oui, à revoir |
| D11 | restes d'OT37 | « √ » repris par le panneau d'options quand la barre est repliée ; un menu trop long pour la place sous son bouton s'y arrête et défile (toutes les fenêtres basses, pas seulement la copie du profil dans la coque) ; la rangée masquée rend le focus au premier outil | brief, point 6 | oui |

**OT85 (26/12)** :
- D1, D12 : à gauche ou à droite, posée par le profil ou lâchée au bord, la barre d'outils suit la règle de cette page même sans taille choisie, à la taille des boutons du profil. En haut et en bas, rien ne change sans taille choisie.
- D7 : une barre verticale laisse aussi la largeur du panneau d'options ouvert : « Grands » à 960 × 540 est montré à 48 px.
- Une barre posée à un bord garde son `dock` et son rang ; seule sa rangée s'ouvre à côté (`Toolbar.apart`). La copie « flottante » de la barre (`rowApart`) est retirée.
- « Précédente », le compteur et « Suivante » passent ensemble à la rangée suivante.

## 3. Carte d'impact
| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `toolbar.ts` (`Profile.interface`, lecture, écriture) | oui | D1 | V |
| `profile-edit.ts` (`setToolbarPx`, `resetToolbars`) | oui | réglage et remise | V |
| `ui/island-place.ts` | oui | `barMetrics`, `fitBarPx`, `BUTTON_PX` | V |
| `ui/Island.tsx` | oui | variables CSS, compaction, `low`, voie du panneau | V |
| `ui/App.tsx` | oui | passe la valeur | V |
| `ui/ProfileEditor.tsx`, `ui/rb.css` | oui | curseur | V |
| `app/board-session.ts`, `engine/camera.ts` | oui | page | V |
| `ui/Toolbar.tsx` | non | suit les variables CSS | V |
| `ui/OptionsPanel.tsx`, `ui/MenuBar.tsx` | oui | D11 | V |
| CLI, cœur Rust, coque | non | ne lisent pas `interface` | V |

- **Effets de bord** : sans réglage, rien ne change (`toolbar.test.ts`, `Island.test.tsx`, `camera.test.ts`).
- **Chantiers en cours** : OT70 (`toolbar.ts`, `Toolbar.tsx`, `verifier.sh`), OT76 (`App.tsx`, `verifier.sh`).
- **Termes cherchés** : `buttonSize`, `BUTTON_PX`, `--rb-btn`, `data-size`, `data-compact`, `topBelowIslands`, `rowOf`, `type="range"`.
- **Modules à réutiliser ou à étendre** : taille d'un bouton · `island-place.ts` (`BUTTON_PX`) · étendre ; place de la page · `engine/camera.ts` (`topBelowIslands`, `freeRooms`) · étendre ; écriture du profil · `profile-edit.ts` · étendre ; essai navigateur · `scripts/essais/commun.mjs`, `gestes.mjs` · réutiliser.

## 4. Hypothèses à revoir
1. D7 : dans une petite fenêtre, une grande taille est montrée plus petite.
2. D13 : la rangée du texte est parfois plus petite que la barre.
3. D4 : l'annotation du bureau ne suit pas le curseur.

## 5. Décisions d'architecture
Aucune : D5 étend le placement existant.

## 6. Scénarios
- S1 Glisser le curseur : la barre change pendant le glisser, pas les autres ; enregistrer, recharger, exporter, réimporter : la taille est là.
- S2 Sans réglage : même aspect qu'avant, « Simple » et « Grands » compris ; « Rétablir les barres » retire le réglage.
- S3 1280 × 800, 1920 × 1080, 820 × 1180, 960 × 540, à 44, 48, 64 et 96 px, en haut, en bas, à gauche, à droite, déplacée : barre entière, aucun bouton hors d'atteinte, page hors de la barre.
- S4 Curseur au doigt, à la souris, au clavier ; nommé ; atteignable à 96 px.
- S5 Barre repliée : « √ » au panneau ; menu entier sous son bouton dans une fenêtre basse.

## 7. Hors périmètre
Curseur pour les autres barres ; version publiée.

## 8. Portes immédiates
Aucune.
