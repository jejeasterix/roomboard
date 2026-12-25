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
| D5 | source unique | l'îlot calcule la taille montrée (`fitBarPx`) et la publie (`data-bar-px`, `Placed.px`) ; le placement des îlots, la réserve de la page et `--rb-low` la lisent là | brief, point 4 | oui |
| D6 | OT74 et le resserrement d'OT35 / OT37 (25/12) | un réglage choisi gagne : la barre réglée ne se compacte jamais (`data-compact`), elle passe sur plusieurs rangées | brief, point 4 | oui |
| D7 | petite fenêtre | une barre réglée descend par pas de 4 px, jamais sous 44, seulement si la page garderait moins d'un quart de la fenêtre (960 × 540 à 96 px). Sans cela, la barre et sa rangée couvrent toute la page. Le profil garde la valeur choisie | brief « la page reste prioritaire », « jamais un bouton hors d'atteinte » | oui, à revoir |
| D8 | éditeur ouvert | la barre se range à gauche du panneau tant qu'elle y tient à sa taille ; sinon elle garde sa place et sa taille sous le panneau (règle H13) : le curseur, dans le panneau, reste devant | `island-place.ts` (`sheetLane`) | oui |
| D9 | réserve de la page | `IslandBox.sized` : une barre réglée compte quelle que soit sa hauteur et réserve sa propre rangée. Seule retouche d'`engine/` (`camera.ts`, non touché par OT70) : la règle « moins d'un tiers de la hauteur » y est écrite | `engine/camera.ts` (`topBelowIslands`) | oui |
| D10 | Aide | aucune ligne : l'Aide ne parle pas de la taille des boutons | recherche texte ; brief, point 5 | oui |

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
| `ui/Toolbar.tsx`, `ui/OptionsPanel.tsx` | non | suivent les variables CSS et les îlots posés | V |
| CLI, cœur Rust, coque | non | ne lisent pas `interface` | V |

- **Effets de bord** : sans réglage, rien ne change (`toolbar.test.ts`, `Island.test.tsx`, `camera.test.ts`).
- **Chantiers en cours** : OT70 (`toolbar.ts`, `Toolbar.tsx`, `verifier.sh`), OT76 (`App.tsx`, `verifier.sh`).
- **Termes cherchés** : `buttonSize`, `BUTTON_PX`, `--rb-btn`, `data-size`, `data-compact`, `topBelowIslands`, `rowOf`, `type="range"`.
- **Modules à réutiliser ou à étendre** : taille d'un bouton · `island-place.ts` (`BUTTON_PX`) · étendre ; place de la page · `engine/camera.ts` (`topBelowIslands`, `freeRooms`) · étendre ; écriture du profil · `profile-edit.ts` · étendre ; essai navigateur · `scripts/essais/commun.mjs`, `gestes.mjs` · réutiliser.

## 4. Hypothèses à revoir
1. D7 : à 960 × 540, 96 px est montré plus petit.
2. D4 : l'annotation du bureau ne suit pas le curseur.

## 5. Décisions d'architecture
Aucune : D5 étend le placement existant.

## 6. Scénarios
- S1 Glisser le curseur : la barre change pendant le glisser, pas les autres ; enregistrer, recharger, exporter, réimporter : la taille est là.
- S2 Sans réglage : même aspect qu'avant, « Simple » et « Grands » compris ; « Rétablir les barres » retire le réglage.
- S3 1280 × 800, 1920 × 1080, 820 × 1180, 960 × 540, à 44, 48, 64 et 96 px, en haut, en bas, à gauche, à droite, déplacée : barre entière, aucun bouton hors d'atteinte, page hors de la barre.
- S4 Curseur au doigt, à la souris, au clavier ; nommé ; atteignable à 96 px.

## 7. Hors périmètre
Curseur pour les autres barres ; version publiée.

## 8. Portes immédiates
Aucune.
